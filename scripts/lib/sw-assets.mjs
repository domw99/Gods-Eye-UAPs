/**
 * Writes the build's hashed file list into the service worker (public/sw.js), which
 * then drops the files of earlier builds from its cache when it takes over. Without
 * the list the cache grew by every release's bundle (about 1.5 MB each), and the
 * worker's bytes never changed between releases, so it was not even re-activated.
 */
export const PLACEHOLDER = 'const BUILD_ASSETS = null;';

/** The worker's source with `files` (paths under the site, e.g. "assets/main-abc.js") in place of the placeholder. */
export function withBuildAssets(source, files) {
  if (!source.includes(PLACEHOLDER)) throw new Error(`sw.js: "${PLACEHOLDER}" not found; old builds' files would never be removed`);
  return source.replace(PLACEHOLDER, `const BUILD_ASSETS = ${JSON.stringify([...files].sort())};`);
}
