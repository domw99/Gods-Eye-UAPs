#!/usr/bin/env node
/**
 * Build public/data/nuclear-sites.json and public/data/military-bases.json:
 * the nuclear sites and the military bases that Wikidata (CC0) lists with a
 * position. Many famous cases happened at or near one (Malmstrom, Minot,
 * Rendlesham/Bentwaters, Loring, Kirtland, Genkai), so the globe can show
 * them for context.
 *
 *   node scripts/build-sites.mjs [--cache]
 *
 * --cache keeps the query results in .cache/ and reuses them on the next run.
 *
 * Output: { generated, source, license, fields, kinds, sites } where each site
 * is [name, lat, lon, country, kind, status, from, to, qid], sorted by
 * latitude. country is an ISO 3166 code (or the country's name when it has
 * none, e.g. the Soviet Union); kind indexes `kinds`; status is 0 not recorded,
 * 1 in use, 2 closed or shut down, 3 under construction; from and to are years
 * (0 when Wikidata has none); qid is the Wikidata item number. Sites that were
 * only proposed or were cancelled are left out, and so are castles and forts
 * (see premodern()). The data says what is listed
 * today: a base may have opened or closed after a case, and a site Wikidata
 * does not list is simply not here.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/is-main.mjs';
import { UA } from './lib/geonames.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ENDPOINT = 'https://query.wikidata.org/sparql';
const LANGS = 'en,mul,fr,de,es,it,pt,nl,pl,sv,no,da,fi,cs,ru,uk,tr,ja,ko,zh,ar,he,fa,hi,id';

/**
 * Nuclear sites, by kind. Each kind lists Wikidata classes an item can be an
 * instance of; the first kind that matches wins, so a weapons laboratory that
 * is also listed as a waste repository counts as a weapons site.
 */
export const NUCLEAR = {
  kinds: ['nuclear power plant', 'research reactor or laboratory', 'nuclear weapons site', 'nuclear test site', 'other nuclear facility'],
  classes: [
    // Power plants, and the floating and combined heat-and-power kinds.
    ['Q134447', 'Q97377955', 'Q4072211'],
    // Research reactors, their subclasses (resolved in the query), and atomic piles and zero-power assemblies.
    ['Q1438105', 'Q3388395', 'Q2004696'],
    // Nuclear weapons depots.
    ['Q142100407'],
    ['Q53732481'],
    // Fuel cycle and waste: nuclear facility, enrichment, reprocessing, repositories, French basic nuclear installation.
    ['Q1739545', 'Q54360657', 'Q64785417', 'Q21493801', 'Q244990', 'Q2407597'],
  ],
  /** Subclasses of these are taken too (all of them are kinds of research reactor). */
  withSubclasses: ['Q1438105'],
  /**
   * The public parts of the nuclear weapons complexes, which Wikidata files
   * under laboratory, factory or agency rather than a nuclear class. Each
   * item was opened on Wikidata; its position and dates come from there.
   */
  items: {
    Q1284526: 2, // Hanford Site
    Q379848: 2, // Los Alamos National Laboratory
    Q2049862: 2, // Pantex Plant
    Q2061309: 2, // Y-12 National Security Complex
    Q3214504: 2, // Rocky Flats Plant
    Q1736748: 2, // Sandia National Laboratories
    Q519826: 2, // Lawrence Livermore National Laboratory
    Q6919121: 2, // Mound Laboratories
    Q6364819: 2, // Kansas City National Security Campus
    Q119518061: 2, // Kirtland Underground Munitions Maintenance and Storage Complex
    Q757609: 2, // Atomic Weapons Establishment, Aldermaston
    Q3152467: 2, // Russian Federal Nuclear Center (VNIIEF), Sarov
    Q19842077: 3, // Trinity Site
    Q714439: 1, // Oak Ridge National Laboratory
    Q1314158: 1, // Idaho National Laboratory
    Q1059760: 1, // Chalk River Laboratories
  },
};

/**
 * Military bases, by kind. Barracks, garrisons, cantonments and police posts
 * are left out: there are thousands and they are not what a case is near.
 */
export const MILITARY = {
  kinds: ['air base', 'naval base', 'missile base', 'radar or listening station', 'military base'],
  classes: [
    // Air bases with their subclasses (RAF stations, naval air stations, Fliegerhorste…), and RAF aerodromes.
    ['Q695850', 'Q130008763'],
    // Naval bases with their subclasses (submarine bases, dockyards…), and naval shore establishments.
    ['Q1324633', 'Q7619063'],
    ['Q21193688'],
    ['Q133288241', 'Q6646468'],
    // Military bases and installations, Canadian Forces bases, U.S. bases on Okinawa, PLA bases, army bases, forward operating bases.
    ['Q245016', 'Q18691599', 'Q2886620', 'Q85881832', 'Q136644356', 'Q136558797', 'Q2604714'],
  ],
  withSubclasses: ['Q695850', 'Q1324633'],
  items: {},
};

// Wikidata's "state of use" (P5817) values.
const IN_USE = new Set(['Q55654238', 'Q109551035', 'Q125517441', 'Q29415466']); // in use, in partial operation, starting up, active
const CLOSED = new Set(['Q11639308', 'Q1938123', 'Q63065035', 'Q104664889', 'Q56651571', 'Q56556915', 'Q111802839']); // decommissioned, nuclear decommissioning, abandoned, permanently closed, out of service, demolished, not in operation
const BUILDING = new Set(['Q12377751']); // under construction
const NEVER_BUILT = new Set(['Q30108381', 'Q811683', 'Q87772960', 'Q170584']); // cancelled, proposed, postponed, project

/** The SPARQL query for one group of classes (and, for the nuclear layer, the listed items). */
export function queryFor(spec, group) {
  const classes = spec.classes[group];
  const sub = classes.filter((c) => spec.withSubclasses.includes(c));
  const direct = classes.filter((c) => !sub.includes(c));
  const parts = [];
  if (direct.length) parts.push(`{ VALUES ?t { ${direct.map((c) => `wd:${c}`).join(' ')} } ?i wdt:P31 ?t . }`);
  if (sub.length) parts.push(`{ VALUES ?root { ${sub.map((c) => `wd:${c}`).join(' ')} } ?i wdt:P31 ?t . ?t wdt:P279* ?root . }`);
  return `SELECT ?i ?iLabel ?t ?coord ?cc ?countryLabel ?state ?start ?end WHERE {
  ${parts.join(' UNION ')}
  ?i wdt:P625 ?coord .
  OPTIONAL { ?i wdt:P17 ?country . OPTIONAL { ?country wdt:P297 ?cc } }
  OPTIONAL { ?i wdt:P5817 ?state }
  OPTIONAL { ?i wdt:P729|wdt:P1619|wdt:P571 ?start }
  OPTIONAL { ?i wdt:P730|wdt:P576|wdt:P3999 ?end }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "${LANGS}". }
}`;
}

/** The query for items listed by number (the weapons complexes). */
export function itemsQuery(ids) {
  return `SELECT ?i ?iLabel ?coord ?cc ?countryLabel ?state ?start ?end WHERE {
  VALUES ?i { ${ids.map((q) => `wd:${q}`).join(' ')} }
  ?i wdt:P625 ?coord .
  OPTIONAL { ?i wdt:P17 ?country . OPTIONAL { ?country wdt:P297 ?cc } }
  OPTIONAL { ?i wdt:P5817 ?state }
  OPTIONAL { ?i wdt:P729|wdt:P1619|wdt:P571 ?start }
  OPTIONAL { ?i wdt:P730|wdt:P576|wdt:P3999 ?end }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "${LANGS}". }
}`;
}

const qid = (uri) => String(uri || '').replace(/^.*\/entity\//, '');
/** "Point(lon lat)" as [lat, lon], or null. */
export function parsePoint(wkt) {
  const m = /^Point\(\s*(-?[\d.]+(?:e-?\d+)?)\s+(-?[\d.]+(?:e-?\d+)?)\s*\)$/i.exec(String(wkt || '').trim());
  if (!m) return null;
  const lon = Number(m[1]);
  const lat = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}
/** The year of a Wikidata time ("1957-01-10T00:00:00Z", "-0100-…"), or 0. */
export function yearOf(time) {
  const m = /^(-?\d{1,4})-/.exec(String(time || ''));
  return m ? Number(m[1]) : 0;
}
const round = (x) => Math.round(x * 1000) / 1000; // ~100 m: plenty for a site, and a smaller file

/**
 * A castle or fort rather than a base: closed before 1900, or built before
 * 1800 and not recorded as in use. Wikidata files some of them as military
 * installations, and none of them is what a case is near.
 */
export const premodern = (from, to, status) => Boolean((to && to < 1900) || (from && from < 1800 && status !== 1));

/**
 * Fold SPARQL result rows (one per item × class × value) into one site per
 * item. `groups` gives, for each item, the kind its classes put it in (the
 * lowest index wins); `forced` maps item numbers to a kind that overrides it.
 */
export function sitesFrom(rowsByKind, forced = {}) {
  const byId = new Map();
  const take = (b, kind) => {
    const id = qid(b.i?.value);
    if (!/^Q\d+$/.test(id)) return;
    const name = String(b.iLabel?.value || '').trim();
    if (!name || name === id) return; // no label in any language we ask for: nothing to call it
    const point = parsePoint(b.coord?.value);
    if (!point) return;
    let s = byId.get(id);
    if (!s) {
      s = { id, name, point, kind, cc: '', states: new Set(), starts: [], ends: [] };
      byId.set(id, s);
    }
    s.kind = Math.min(s.kind, kind);
    // An ISO code beats a country's name (the "Nazi Germany" of a wartime airfield that is in Germany today).
    if (b.cc?.value && s.cc.length !== 2) s.cc = b.cc.value;
    else if (!s.cc) s.cc = b.countryLabel?.value || '';
    if (b.state) s.states.add(qid(b.state.value));
    const y0 = yearOf(b.start?.value);
    const y1 = yearOf(b.end?.value);
    if (y0) s.starts.push(y0);
    if (y1) s.ends.push(y1);
  };
  rowsByKind.forEach((rows, kind) => rows.forEach((b) => take(b, kind)));
  for (const [id, kind] of Object.entries(forced)) if (byId.has(id)) byId.get(id).kind = kind;
  const out = [];
  for (const s of byId.values()) {
    const states = [...s.states];
    if (states.some((x) => NEVER_BUILT.has(x)) && !states.some((x) => IN_USE.has(x) || CLOSED.has(x) || BUILDING.has(x))) continue;
    const from = s.starts.length ? Math.min(...s.starts) : 0;
    let to = s.ends.length ? Math.max(...s.ends) : 0;
    if (to && from && to < from) to = 0; // a closing year before the opening one is a data slip; keep neither guess
    let status = 0;
    if (states.some((x) => IN_USE.has(x))) status = 1;
    else if (states.some((x) => BUILDING.has(x))) status = 3;
    else if (states.some((x) => CLOSED.has(x)) || to) status = 2;
    if (premodern(from, to, status)) continue;
    out.push([s.name, round(s.point[0]), round(s.point[1]), s.cc, s.kind, status, from, status === 1 ? 0 : to, Number(s.id.slice(1))]);
  }
  return out.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[8] - b[8]);
}

async function sparql(query, cacheName) {
  const file = path.join(ROOT, '.cache', cacheName);
  if (process.argv.includes('--cache')) {
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch {}
  }
  let res;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query }),
    }).catch((e) => ({ ok: false, status: e.message }));
    // The query service asks for a pause when it is busy (429) and times out under load (5xx): wait and try again.
    if (res.ok || attempt >= 3 || !(res.status >= 500 || res.status === 429 || typeof res.status === 'string')) break;
    await new Promise((r) => setTimeout(r, 5000 * 2 ** attempt));
  }
  if (!res.ok) throw new Error(`Wikidata query service: ${res.status}`);
  const rows = (await res.json()).results?.bindings;
  if (!Array.isArray(rows)) throw new Error('Wikidata query service: no results in the reply');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(rows));
  return rows;
}

async function build(spec, name, file, min) {
  const rowsByKind = [];
  for (let k = 0; k < spec.classes.length; k++) {
    console.log(`${name}: ${spec.kinds[k]}…`);
    rowsByKind[k] = await sparql(queryFor(spec, k), `sites-${name}-${k}.json`);
  }
  const listed = Object.keys(spec.items);
  if (listed.length) {
    const rows = await sparql(itemsQuery(listed), `sites-${name}-items.json`);
    rowsByKind.push(rows); // a kind past the end, so a listed item never wins over a class; `forced` sets its kind
  }
  const sites = sitesFrom(rowsByKind, spec.items);
  // An error page or a changed query would otherwise be written as "almost no sites".
  if (sites.length < min) throw new Error(`Only ${sites.length} ${name}; ${file} is unchanged`);
  const json = {
    generated: new Date().toISOString().slice(0, 10),
    source: 'https://query.wikidata.org/',
    license: 'CC0 1.0 (Wikidata)',
    fields: ['name', 'lat', 'lon', 'country', 'kind', 'status', 'from', 'to', 'qid'],
    kinds: spec.kinds,
    sites,
  };
  await writeFile(path.join(ROOT, 'public/data', file), `${JSON.stringify(json)}\n`);
  console.log(`public/data/${file}: ${sites.length} sites`);
}

async function main() {
  await build(NUCLEAR, 'nuclear', 'nuclear-sites.json', 300);
  await build(MILITARY, 'military', 'military-bases.json', 3000);
}

if (isMain(import.meta.url)) await main();
