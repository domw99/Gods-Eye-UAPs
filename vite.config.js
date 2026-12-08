import { defineConfig } from 'vite';
import cesium from 'vite-plugin-cesium';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CASES } from './src/data/cases/index.js';
import { casePage, caseIndex, sitemap, siteStructuredData, ldJson, caseUpdated } from './scripts/lib/case-pages.mjs';
import { openData } from './scripts/lib/open-data.mjs';
import { browseGroups, browseIndex, groupPage, groupPath, groupsOf } from './scripts/lib/browse-pages.mjs';
import { robotsTxt, llmsTxt, llmsFullTxt } from './scripts/lib/llms.mjs';
import { notFoundPage } from './scripts/lib/page-shell.mjs';
import { siteUrl } from './scripts/lib/site.mjs';
import { withBuildAssets } from './scripts/lib/sw-assets.mjs';
import { similarCases } from './src/data/similar.js';
import { RELEASE, SITE_URL } from './src/config.js';

// The public address, for link previews (they need absolute URLs).
const SITE = siteUrl();

// `base` lets the same build run at a domain root or under a GitHub Pages
// project path (set BASE_PATH=/Gods-Eye-UAPs/ in CI).
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    cesium(),
    // Cesium.js is 6 MB: load it without blocking the page, so the loading
    // screen paints at once. Deferred scripts still run before the app module.
    {
      name: 'defer-cesium',
      enforce: 'post',
      transformIndexHtml: {
        order: 'post',
        handler: (html) => html.replace(/<script src="([^"]*Cesium\.js)"><\/script>/, '<script defer src="$1"></script>'),
      },
    },
    // The front page's address for search and link previews (this build's, so a copy on another host
    // points at itself), and its structured data (the site, the app and the open data) with the current counts.
    {
      name: 'structured-data',
      transformIndexHtml: (html) =>
        html
          .replaceAll(SITE_URL, SITE)
          .replace(
            '</head>',
            `  <link rel="canonical" href="${SITE}" />\n  <link rel="sitemap" type="application/xml" href="${SITE}sitemap.xml" />\n  <script type="application/ld+json">${ldJson(siteStructuredData(CASES, { site: SITE }))}</script>\n</head>`,
          ),
    },
    // A page per case (case/<id>/) so a shared case link previews that case and
    // search engines can index it, an index of them all (case/), the case files
    // as open data (open-data/), a sitemap listing the pages, and the not-found page GitHub Pages serves (404.html).
    {
      name: 'case-pages',
      apply: 'build',
      generateBundle() {
        const today = new Date().toISOString().slice(0, 10);
        const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
        const groups = browseGroups(CASES);
        for (const c of CASES)
          emit(`case/${c.id}/index.html`, casePage(c, { site: SITE, card: existsSync(`public/cards/${c.id}.jpg`), similar: similarCases(c, CASES), groups: groupsOf(c, groups) }));
        emit('case/index.html', caseIndex(CASES, { site: SITE }));
        emit('browse/index.html', browseIndex(CASES, { site: SITE, groups }));
        for (const g of groups) emit(`${groupPath(g)}index.html`, groupPage(g, { site: SITE, groups }));
        const data = openData(CASES, { site: SITE, version: RELEASE, date: today });
        emit('open-data/index.html', data.page);
        emit('open-data/cases.json', data.json);
        emit('open-data/cases.csv', `\uFEFF${data.csv}`); // the byte-order mark tells Excel the file is UTF-8
        emit('open-data/cases.geojson', data.geojson);
        emit('404.html', notFoundPage({ site: SITE }));
        const lastmod = Object.fromEntries(CASES.filter(caseUpdated).map((c) => [c.id, caseUpdated(c)]));
        emit('sitemap.xml', sitemap(SITE, CASES.map((c) => c.id), { extra: groups.map(groupPath), lastmod }));
        emit('robots.txt', robotsTxt(SITE));
        emit('llms.txt', llmsTxt(CASES, { site: SITE }));
        emit('llms-full.txt', llmsFullTxt(CASES, { site: SITE }));
      },
    },
    // The service worker learns this build's hashed files, so it can drop earlier builds' from its cache.
    (() => {
      let assets = [];
      return {
        name: 'sw-build-assets',
        apply: 'build',
        generateBundle(_, bundle) {
          assets = Object.keys(bundle).filter((f) => f.startsWith('assets/'));
        },
        writeBundle({ dir }) {
          const file = path.join(dir, 'sw.js'); // copied from public/ before the bundle is written
          writeFileSync(file, withBuildAssets(readFileSync(file, 'utf8'), assets));
        },
      };
    })(),
  ],
  server: { port: 5173, host: true },
  preview: { port: 4173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 5000 },
  esbuild: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // The tests that import the 15 dictionaries or all the case files take several seconds when the machine is busy
    // (a second suite running, a small CI runner), and failed on the default 5 s with nothing wrong.
    testTimeout: 20_000,
  },
});
