#!/usr/bin/env node
/**
 * Sync the official U.S. government UAP footage catalogue from DVIDS.
 *
 * The Department of War publishes every PURSUE / AARO release (war.gov/UFO)
 * through DVIDS, the Defense Visual Information Distribution Service. This
 * script walks DVIDS search results for UAP-related assets, reads each asset
 * page (title, date taken, description, thumbnail, duration) and writes a
 * compact catalogue to public/data/official-uap-media.json.
 *
 * Locations in official releases are usually given only at region level
 * ("Gulf of Oman", "Eastern United States"). Those are placed at a region
 * centroid and flagged `precision: "region"` so the UI never implies a pin
 * is an exact position.
 *
 * Since November 2026 DVIDS refuses scripted search pages (an empty 202), while
 * single asset pages still answer. So the sync also reads every asset listed in
 * scripts/dvids-extra-ids.json, whether or not the search answers, and keeps the
 * earlier items whenever the search could not be read.
 *
 *   node scripts/sync-dvids.mjs            # full sync (search + the listed assets)
 *   node scripts/sync-dvids.mjs --max 20   # quick partial run
 *   node scripts/sync-dvids.mjs --ids video:1030270,image:7201780
 *                                          # read only these assets, keep the rest of the catalogue
 */
import { writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { resolveRegion } from '../src/data/regions.js';
import { isMain } from './lib/is-main.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public/data/official-uap-media.json');
const KNOWN = path.join(ROOT, 'scripts/dvids-extra-ids.json');
const UA =
  'GodsEyeUAP/0.1 (+https://github.com/domw99/Gods-Eye-UAPs) catalogue sync';
const QUERIES = [
  'UAP',
  'Unresolved UAP Report',
  'Resolved UAP',
  'DOW-UAP',
  'FBI-UAP',
  'LLE-UAP',
  'NASA-UAP',
  'AARO',
  'All-domain Anomaly Resolution Office',
  'unidentified anomalous phenomena',
];
const TYPES = ['video', 'image'];
const RELEVANT =
  /\b(UAP|UAPs|AARO|UFO|UFOs|anomalous|PURSUE|Puerto Rico object|satellite flaring|Tremonton)\b/i;
// Search hits are pre-filtered on the URL slug (derived from the title) so
// unrelated assets that merely mention a query word are never downloaded.
const RELEVANT_SLUG =
  /(^|-)(uap|uaps|ufo|ufos|aaro|anomal\w*|pursue|tremonton)(-|$)|puerto-rico-object|satellite-flaring/i;
const args = process.argv.slice(2);
const MAX = Number(args[args.indexOf('--max') + 1]) || Infinity;
const DELAY_MS = 350;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The page's text and the address it was finally served from (an asset link without its slug redirects to the full one). */
async function fetchPage(url, attempt = 0) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (res.status === 429 || res.status >= 500) {
    if (attempt > 4) throw new Error(`${res.status} ${url}`);
    await sleep(2000 * (attempt + 1));
    return fetchPage(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const text = await res.text();
  // Since November 2026 DVIDS answers scripted searches with an empty 202 (a bot check) instead of the page.
  if (res.status === 202 || !text.trim()) throw new Error(`${res.status} (empty answer: DVIDS refused the request) ${url}`);
  return { text, url: res.url || url };
}

const fetchText = async (url) => (await fetchPage(url)).text;

/** `video:1030270`, `image:7201780` or a DVIDS asset link, as { type, id, slug }; null for anything else. */
export function parseAssetRef(ref) {
  const s = String(ref ?? '').trim();
  const m =
    s.match(/^(video|image):(\d{4,9})$/i) ||
    s.match(/^https:\/\/www\.dvidshub\.net\/(video|image)\/(\d{4,9})(?:\/([a-z0-9-]+))?\/?$/i);
  return m ? { type: m[1].toLowerCase(), id: m[2], slug: m[3] || null } : null;
}

/** The --ids argument: refs separated by commas or spaces. A ref it cannot read stops the run, so a typo is never skipped quietly. */
export function parseIdList(text) {
  const refs = String(text ?? '').split(/[\s,]+/).filter(Boolean);
  if (!refs.length) throw new Error('--ids needs a list such as video:1030270,image:7201780');
  return refs.map((r) => parseAssetRef(r) || fail(`not a DVIDS asset: ${r}`));
}

/** The committed list (scripts/dvids-extra-ids.json): `{ assets: [{ asset: 'video:1030270', note }] }`. */
export function readKnownList(json) {
  const list = json?.assets;
  if (!Array.isArray(list)) throw new Error('dvids-extra-ids.json: "assets" must be a list');
  return list.map((e, i) => parseAssetRef(e?.asset) || fail(`dvids-extra-ids.json: entry ${i + 1} is not a DVIDS asset: ${JSON.stringify(e?.asset)}`));
}

function fail(message) {
  throw new Error(message);
}

/** The search results, then each listed asset the search did not return, once. */
export function withKnown(found, known) {
  const seen = new Set(found.map((a) => `${a.type}:${a.id}`));
  const extra = known.filter((a) => {
    const key = `${a.type}:${a.id}`;
    return !seen.has(key) && seen.add(key);
  });
  return [...found, ...extra];
}

const decode = (s) =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

function meta(html, key) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)="${key}"[^>]+content="([^"]*)"`,
    'i',
  );
  return decode(html.match(re)?.[1] || '');
}

function infoRow(html, label) {
  const re = new RegExp(`<td>${label}:</td>\\s*<td>([\\s\\S]*?)</td>`, 'i');
  return decode(html.match(re)?.[1] || '');
}

/** Assets found by the search, and how many search pages could not be read (a missing page is just the end of the results). */
async function discover() {
  const found = new Map();
  let failed = 0;
  for (const type of TYPES) {
    for (const q of QUERIES) {
      let idle = 0;
      for (let page = 1; page <= 40; page++) {
        const url = `https://www.dvidshub.net/search/?q=${encodeURIComponent(q)}&filter%5Btype%5D=${type}&sort=date&page=${page}`;
        let html;
        try {
          html = await fetchText(url);
        } catch (e) {
          console.warn('search failed', url, e.message);
          if (!/^404\b/.test(e.message)) failed++;
          break;
        }
        const re = new RegExp(`href="/${type}/(\\d+)/([^"#?]+)"`, 'g');
        let added = 0;
        for (const m of html.matchAll(re)) {
          const key = `${type}:${m[1]}`;
          if (!RELEVANT_SLUG.test(m[2])) continue;
          if (!found.has(key)) {
            found.set(key, { type, id: m[1], slug: m[2] });
            added++;
          }
        }
        await sleep(DELAY_MS);
        // Stop once a page has no results at all, or several pages in a row
        // add nothing new (DVIDS keeps paging loosely related hits).
        if (!new RegExp(`href="/${type}/\\d+/`).test(html)) break;
        idle = added ? 0 : idle + 1;
        if (idle >= 2) break;
      }
    }
  }
  return { assets: [...found.values()], failed };
}

/**
 * Newest first; on the same date the newer DVIDS id first, so the order does not depend on the order the
 * assets were read in (a run that only re-reads some ids must not reshuffle the file).
 */
export function byDate(a, b) {
  return (
    String(b.dateTaken || b.year || '').localeCompare(String(a.dateTaken || a.year || '')) ||
    a.type.localeCompare(b.type) ||
    Number(b.dvidsId) - Number(a.dvidsId)
  );
}

/**
 * The new items, plus every earlier item they do not include. Used when some search pages could not
 * be read: the assets on them were never looked at, so they are not gone.
 */
export function keepUnseen(items, previous) {
  const seen = new Set(items.map((i) => `${i.type}:${i.dvidsId}`));
  return [...items, ...previous.filter((p) => !seen.has(`${p.type}:${p.dvidsId}`))];
}

export function parseTitle(title) {
  // e.g. `DOW-UAP-PR117, Unresolved UAP Report, Gulf of Oman, 2021`
  //      `PR-017, Unresolved UAP Report, Europe 2024`
  //      `FBI-UAP-PR003, Orbs Over Pond, 2024`
  // The id may carry a letter (`DOW-UAP-PR057a`) or run into the rest with an underscore (`FBI-UAP-PR001_Triangle-Orbs_2021`).
  const idMatch = title.match(
    /^((?:[A-Z]{2,5}-)?UAP-(?:PR|D|IMG|A)-?\d+[A-Z]?|PR-\d+)(?![A-Z0-9])/i,
  );
  const releaseId = idMatch ? idMatch[1].toUpperCase() : null;
  const agency = releaseId?.startsWith('FBI')
    ? 'FBI'
    : releaseId?.startsWith('LLE')
      ? 'Local law enforcement'
      : releaseId?.startsWith('NASA')
        ? 'NASA'
        : releaseId?.startsWith('DOW')
          ? 'Department of War'
          : 'AARO';
  const status = /\bresolved\b/i.test(title) && !/unresolved/i.test(title)
    ? 'resolved'
    : /unresolved/i.test(title)
      ? 'unresolved'
      : 'unknown';
  // An optional month before the year (`Colorado, October 2023`). Named, as under the i flag a bare
  // capitalised word also matched the end of the region ("Europe 2024" gave the region "E").
  const report = title.match(
    /(?:Unresolved|Resolved)[^,]*UAP Report[,:]?\s*([^,]+?)(?:,?\s*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\s)?(\d{4}))?\s*$/i,
  );
  const region = report ? report[1].replace(/\s+\d{4}$/, '').trim() : null;
  // The last year in the title; digits-only bounds, as `_2021` has no word boundary before the year.
  const year = Number(title.match(/(?<!\d)(19[4-9]\d|20[0-3]\d)(?!\d)(?!.*(?<!\d)(19|20)\d{2}(?!\d))/)?.[1]) || null;
  return { releaseId, agency, status, region, year };
}

function parseDate(s) {
  const m = s.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
}

/**
 * The date the footage was taken, or null. A numbered release names the year of the event in its title; when
 * DVIDS's "Date Taken" falls in another year it is the upload date (DOW-UAP-PR169 of 2023 says 2026-11-18),
 * and the app would put the video on the wrong date. The title's year is then all that is known.
 */
export function takenDate({ releaseId, year }, dateTaken) {
  if (releaseId && year && dateTaken && Number(dateTaken.slice(0, 4)) !== year) return null;
  return dateTaken;
}

async function readAsset({ type, id, slug }) {
  const asked = `https://www.dvidshub.net/${type}/${id}${slug ? `/${slug}` : ''}`;
  const { text: html, url } = await fetchPage(asked);
  // A listed id that DVIDS no longer has may land on another page; never file that page under this id.
  if (!new RegExp(`^https://www\\.dvidshub\\.net/${type}/${id}(/|$)`).test(url)) throw new Error(`${asked} led to ${url}`);
  const title = meta(html, 'og:title');
  if (!RELEVANT.test(title) && !RELEVANT.test(meta(html, 'og:description')))
    return null;
  // Full description paragraph sits after the share buttons block.
  const descBlock =
    html.match(
      /sharethis-inline-share-buttons[\s\S]*?<p>([\s\S]*?)<\/p>/i,
    )?.[1] || '';
  const description = decode(descBlock) || meta(html, 'og:description');
  const parsed = parseTitle(title);
  const regionText = parsed.region || '';
  const place = resolveRegion(`${title} ${regionText}`, description);
  return {
    source: 'DVIDS',
    type,
    dvidsId: id,
    title,
    ...parsed,
    dateTaken: takenDate(parsed, parseDate(infoRow(html, 'Date Taken'))),
    datePosted: parseDate(infoRow(html, 'Date Posted')),
    duration: infoRow(html, 'Length') || null,
    countryCode: infoRow(html, 'Location') || null,
    description,
    page: url,
    embed: type === 'video' ? `https://www.dvidshub.net/video/embed/${id}` : null,
    thumbnail: meta(html, 'og:image') || null,
    location: place,
  };
}

async function main() {
  let previous = [];
  try {
    previous = JSON.parse(await readFile(OUT, 'utf8')).items || [];
  } catch {}
  if (args.includes('--relocate')) {
    // Re-run only the offline location step (after editing regions.js).
    for (const item of previous)
      item.location = resolveRegion(
        `${item.title} ${item.region || ''}`,
        item.description,
      );
    const payload = JSON.parse(await readFile(OUT, 'utf8'));
    payload.items = previous;
    await writeFile(OUT, JSON.stringify(payload, null, 1) + '\n');
    console.log(`Relocated ${previous.length} items`);
    return;
  }
  const ids = args.includes('--ids') ? parseIdList(args[args.indexOf('--ids') + 1]) : null;
  let found;
  let searchFound = 0; // assets the search itself found (the listed ones are added to these)
  if (ids) found = { assets: ids, failed: 0 };
  else {
    const known = readKnownList(JSON.parse(await readFile(KNOWN, 'utf8')));
    console.log('Discovering DVIDS UAP assets…');
    found = await discover();
    searchFound = found.assets.length;
    console.log(`The search found ${found.assets.length}; ${known.length} more are listed in ${path.relative(ROOT, KNOWN)}`);
    // Say on the run (a warning annotation) that only the listed assets could be looked at; the earlier items are kept below.
    if (!found.assets.length && found.failed)
      console.log(`::warning::The DVIDS search found no assets (${found.failed} search pages failed or were refused); reading only the ${known.length} listed assets`);
    found.assets = withKnown(found.assets, known);
  }
  const assets = found.assets.slice(0, MAX);
  console.log(`Reading ${assets.length} candidate assets`);
  // DVIDS down or refusing us finds nothing; that must not replace the catalogue with an empty one.
  if (!assets.length) {
    // Nothing to sync is not a broken build: leave the file alone, so the workflow's other steps (the Kp index,
    // the fireball record) still run.
    console.log('Nothing to read; the catalogue is unchanged');
    return;
  }
  let items = [];
  for (const [i, a] of assets.entries()) {
    try {
      const item = await readAsset(a);
      if (item) items.push(item);
      process.stdout.write(`\r${i + 1}/${assets.length} kept ${items.length}`);
    } catch (e) {
      console.warn(`\n${a.type}/${a.id}: ${e.message}`);
      const old = previous.find((p) => p.dvidsId === a.id && p.type === a.type);
      if (old) items.push(old);
    }
    await sleep(DELAY_MS);
  }
  // The search was partly or wholly unread, found nothing at all (a changed page or a quiet bot check reads as empty,
  // not as failed), or was skipped with --ids: the earlier items it would have held are not gone.
  if (found.failed || ids || !searchFound) {
    console.warn(ids ? '\nRead only the given ids; keeping the other earlier items' : `\nThe search found ${searchFound} assets (${found.failed} pages failed); keeping the earlier items it may have missed`);
    items = keepUnseen(items, previous);
  }
  items.sort(byDate);
  const payload = {
    generated: new Date().toISOString(),
    source:
      'DVIDS (dvidshub.net) — official U.S. Department of War / AARO / PURSUE releases, public domain',
    count: items.length,
    items,
  };
  await writeFile(OUT, JSON.stringify(payload, null, 1) + '\n');
  console.log(`\nWrote ${items.length} items to ${path.relative(ROOT, OUT)}`);
}

if (isMain(import.meta.url))
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
