/**
 * Nuclear sites and military bases, as Wikidata lists them today (CC0),
 * bundled by scripts/build-sites.mjs and sorted by latitude. Many famous cases
 * happened at or near one (Malmstrom, Minot, Rendlesham, Loring, Kirtland,
 * Genkai), so the globe shows them for context and a case file names the
 * nearest. A base may have opened or closed after a case, so the years are
 * shown wherever Wikidata has them.
 */
import { haversineKm, bearingDeg } from '../util/geo.js';

export const SITE_FILES = { nuclear: 'data/nuclear-sites.json', bases: 'data/military-bases.json' };

/** What a site is, per layer, in the order of the file's `kinds` (the file has the same list). */
export const SITE_KINDS = {
  nuclear: ['nuclear power plant', 'research reactor or laboratory', 'nuclear weapons site', 'nuclear test site', 'other nuclear facility'],
  bases: ['air base', 'naval base', 'missile base', 'radar or listening station', 'military base'],
};
/** Status 0 is "not recorded": Wikidata says nothing, so neither do we. */
export const SITE_STATUS = {
  nuclear: ['', 'operating', 'shut down', 'under construction'],
  bases: ['', 'in use', 'closed', 'under construction'],
};

const loading = {};
/** One layer's bundled sites ('nuclear' or 'bases'), fetched once. */
export function loadSites(layer, base = './') {
  loading[layer] ||= fetch(`${base}${SITE_FILES[layer]}`).then((res) => {
    if (!res.ok) throw new Error(`Sites ${res.status}`);
    return res.json();
  });
  loading[layer].catch(() => delete loading[layer]); // a failed fetch can be tried again
  return loading[layer];
}

/** The packed sites as rows: { name, lat, lon, country, kind, status, from, to, qid }, with 0 years as null. */
export function siteRows(data) {
  return (data?.sites || []).map(([name, lat, lon, country, kind, status, from, to, qid]) => ({ name, lat, lon, country, kind, status, from: from || null, to: to || null, qid }));
}

/**
 * The site nearest a point within maxKm, with its distance (km) and bearing (degrees), or null.
 * With `year`, only a site whose dates do not rule it out for that year (see siteAt).
 */
export function nearestSite(rows, lat, lon, { maxKm = 500, year = null } = {}) {
  let best = null;
  let bestKm = maxKm;
  for (const s of rows || []) {
    // A cheap latitude test first: a degree of latitude is ~111 km everywhere.
    if (Math.abs(s.lat - lat) * 111 > bestKm) continue;
    if (year != null && siteAt(s, year)) continue;
    const km = haversineKm(lat, lon, s.lat, s.lon);
    if (km <= bestKm) {
      bestKm = km;
      best = s;
    }
  }
  return best && { ...best, km: bestKm, bearing: bearingDeg(lat, lon, best.lat, best.lon) };
}

/** Whether a site existed in a year, as far as its dates say: 'later' (opened after), 'gone' (closed before), or null (it did, or the dates do not say). */
export function siteAt(site, year) {
  if (!Number.isFinite(year)) return null;
  if (site.from && site.from > year) return 'later';
  if (site.to && site.to < year) return 'gone';
  return null;
}

/** Does a site's span of years meet the range [y0, y1]? Unknown years never hide a site. */
export const siteInYears = (site, y0, y1) => (!site.from || site.from <= y1) && (!site.to || site.to >= y0);

/** "1957–1993", "1957–" (still open, or no closing year recorded), "–1993", or an empty string when Wikidata gives no years. */
export function siteYears(site) {
  if (site.from && site.to) return `${site.from}–${site.to}`;
  if (site.from) return `${site.from}–`;
  if (site.to) return `–${site.to}`;
  return '';
}

/** The country's name in the interface language from its ISO code; a name (a former state) as it is. */
export function countryName(code, lang = 'en') {
  if (!code || code.length !== 2) return code || '';
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

/** The site's page on Wikidata. */
export const wikidataUrl = (qid) => `https://www.wikidata.org/wiki/Q${qid}`;
