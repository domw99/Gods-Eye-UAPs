/**
 * Service worker: makes the app installable and quick to reopen.
 * - Pages: network first, so a new deploy shows at once; the cached copy
 *   is used offline, or when the network hasn't answered within a few
 *   seconds (a poor connection shouldn't leave the app waiting). The request
 *   is sent while the worker itself starts (navigation preload), rather than
 *   after: on a phone starting the worker can take a few hundred ms.
 * - Hashed build files (assets/): cache first, they never change.
 * - Everything else from this site (Cesium, data, icons): served from the
 *   cache and refreshed in the background.
 * Other sites (map tiles, APIs, archive.org) are left to the network.
 */
const PAGES = 'gods-eye-pages-v1';
const FILES = 'gods-eye-files-v1';
const PATIENCE = 5000; // ms to wait for the network before showing a saved page
// This build's hashed files (assets/…). The build writes the list in (scripts/lib/sw-assets.mjs);
// null in development, where nothing is pruned.
const BUILD_ASSETS = ["assets/ar-DqqmdljL.js","assets/de-Ck-p5O3R.js","assets/es-kDcDWjRS.js","assets/fr-BZM16bfI.js","assets/hi-DI85kmWw.js","assets/id-ChtN0Dl_.js","assets/index-Ctwu9laA.css","assets/index-SoPWlyPX.js","assets/it-Twyi_bCa.js","assets/ja-TkyU6ZFe.js","assets/ko-WwAsCFtB.js","assets/listbox-CkS9CcDD.js","assets/modals-2aQ9Vgy7.js","assets/moonglobe-CbpUyBrX.js","assets/moonview-DMhBmb8j.js","assets/nl-o6B7vIVA.js","assets/orbits-Akx8eX74.js","assets/passes-CVvthf4J.js","assets/pl-Cpin65lA.js","assets/pt-BybnsXkz.js","assets/ru-CcIyuwLB.js","assets/satellites-gi_7uyhw.js","assets/sky-CdFAQ28J.js","assets/space-BxVSCWx-.js","assets/tr-CgdL_yud.js","assets/zh-DwRiShYn.js"];

/** Store a copy. Clone now: the page reads the original's body straight away. */
function keep(cache, req, res) {
  const copy = res.clone();
  caches.open(cache).then((c) => c.put(req, copy)).catch(() => {});
}

/**
 * True when a fresh answer is the same file as the saved copy (same ETag, or
 * same Last-Modified date). Every visit refreshes Cesium (6 MB) and the data
 * files in the background; storing an unchanged copy again only rewrote
 * megabytes on the device while the globe was loading.
 */
function unchanged(saved, res) {
  if (!saved) return false;
  const tag = res.headers.get('etag');
  if (tag) return tag === saved.headers.get('etag');
  const modified = res.headers.get('last-modified');
  return Boolean(modified) && modified === saved.headers.get('last-modified');
}

self.addEventListener('install', () => self.skipWaiting());

/**
 * Drop the saved hashed files of builds before the last one. The previous build's are kept one more release: a tab
 * still running it when this worker takes over can yet load the parts it opens on demand (the Moon, a dialog) from
 * here, offline or after the deploy removed them from the server.
 */
const ASSET_LIST = '__build-assets.json';
function pruneAssets() {
  if (!Array.isArray(BUILD_ASSETS)) return Promise.resolve();
  const paths = (list) => list.map((f) => new URL(f, self.location.href).pathname);
  const current = paths(BUILD_ASSETS);
  const listKey = new URL(ASSET_LIST, self.location.href).href;
  return caches
    .open(FILES)
    .then(async (cache) => {
      const saved = await cache.match(listKey).catch(() => null);
      const previous = saved ? await saved.json().catch(() => []) : [];
      const keep = new Set([...current, ...(Array.isArray(previous) ? previous : [])]);
      const reqs = await cache.keys();
      await Promise.all(
        reqs
          .filter((req) => {
            const path = new URL(req.url).pathname;
            return path.includes('/assets/') && !keep.has(path);
          })
          .map((req) => cache.delete(req)),
      );
      await cache.put(listKey, new Response(JSON.stringify(current), { headers: { 'content-type': 'application/json' } }));
    })
    .catch(() => {});
}


self.addEventListener('activate', (event) => {
  // Only this worker's own caches: the satellite element sets (gods-eye-uap-tle) are kept for two hours so CelesTrak is not asked again.
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((k) => /^gods-eye-(pages|files)-/.test(k) && k !== PAGES && k !== FILES).map((k) => caches.delete(k)))),
      pruneAssets(),
      self.registration?.navigationPreload?.enable().catch(() => {}),
    ]).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // The preloaded answer when there is one (the browser started it with the worker); otherwise ask now.
    const preloaded = Promise.resolve(event.preloadResponse).catch(() => undefined);
    const network = preloaded.then((early) => early || fetch(req)).then((res) => {
      if (res.ok) keep(PAGES, req, res);
      return res;
    });
    event.waitUntil(network.catch(() => {})); // a late answer is still saved for next time
    // Only the app itself falls back to the saved app; a case page or the open data waits for its own copy.
    const isApp = url.pathname === new URL('./', self.location.href).pathname;
    const saved = () => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (isApp ? caches.match('./', { ignoreSearch: true }) : undefined));
    const tooSlow = new Promise((resolve) => setTimeout(resolve, PATIENCE, null));
    event.respondWith(
      Promise.race([network, tooSlow]).then(
        (res) => res || saved().then((hit) => hit || network), // nothing saved: keep waiting
        () => saved().then((hit) => hit || network),
      ),
    );
    return;
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) keep(FILES, req, res);
            return res;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok && !unchanged(hit, res)) keep(FILES, req, res);
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    }),
  );
});
