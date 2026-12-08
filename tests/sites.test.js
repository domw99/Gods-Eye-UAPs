import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { siteRows, nearestSite, siteAt, siteInYears, siteYears, countryName, wikidataUrl, SITE_KINDS, SITE_STATUS } from '../src/services/sites.js';
import { sitesFrom, parsePoint, yearOf, queryFor, itemsQuery, premodern, NUCLEAR, MILITARY } from '../scripts/build-sites.mjs';
import { CASES } from '../src/data/cases/index.js';

const nuclear = JSON.parse(readFileSync('public/data/nuclear-sites.json', 'utf8'));
const bases = JSON.parse(readFileSync('public/data/military-bases.json', 'utf8'));
const caseById = (id) => CASES.find((c) => c.id === id);

describe('the bundled nuclear sites and military bases', () => {
  it('are packed rows sorted by latitude, with the kinds the interface names', () => {
    for (const [data, layer, min] of [[nuclear, 'nuclear', 300], [bases, 'bases', 3000]]) {
      expect(data.sites.length).toBeGreaterThan(min);
      expect(data.license).toMatch(/CC0/);
      expect(data.kinds).toEqual(SITE_KINDS[layer]);
      expect(data.fields).toEqual(['name', 'lat', 'lon', 'country', 'kind', 'status', 'from', 'to', 'qid']);
      const lats = data.sites.map((s) => s[1]);
      expect(lats).toEqual([...lats].sort((a, b) => a - b));
      for (const s of data.sites) {
        expect(s).toHaveLength(9);
        expect(Math.abs(s[1]) <= 90 && Math.abs(s[2]) <= 180, s[0]).toBe(true);
        expect(s[4] >= 0 && s[4] < data.kinds.length, s[0]).toBe(true);
        expect(SITE_STATUS[layer][s[5]], s[0]).toBeDefined();
        if (s[6] && s[7]) expect(s[7], s[0]).toBeGreaterThanOrEqual(s[6]);
      }
    }
  });

  it('stay small enough to load on demand', () => {
    expect(readFileSync('public/data/nuclear-sites.json').length).toBeLessThan(150_000);
    expect(readFileSync('public/data/military-bases.json').length).toBeLessThan(700_000);
  });

  it('list the sites the famous cases are about', () => {
    const named = (data, name) => siteRows(data).find((s) => s.name === name);
    expect(named(bases, 'Malmstrom Air Force Base')).toMatchObject({ country: 'US', kind: 0 });
    expect(named(bases, 'RAF Bentwaters')).toMatchObject({ country: 'GB', status: 2, from: 1944, to: 1993 });
    expect(named(nuclear, 'Genkai Nuclear Power Plant')).toMatchObject({ country: 'JP', kind: 0 });
    expect(named(nuclear, 'Kirtland Underground Munitions Maintenance and Storage Complex')).toMatchObject({ kind: 2 });
  });
});

describe('the nearest site to a case', () => {
  const rows = [
    { name: 'A', lat: 10, lon: 10 },
    { name: 'B', lat: 10.5, lon: 10 },
    { name: 'C', lat: -40, lon: 100 },
  ];

  it('finds the closest site, its distance and its bearing', () => {
    const n = nearestSite(rows, 10.4, 10);
    expect(n.name).toBe('B');
    expect(n.km).toBeCloseTo(11.1, 1); // a tenth of a degree of latitude
    expect(n.bearing).toBeCloseTo(0, 0); // due north
    const s = nearestSite(rows, 10, 9.9);
    expect(s.name).toBe('A');
    expect(s.bearing).toBeCloseTo(90, 0); // due east
  });

  it('gives nothing beyond the distance asked for, or with no sites', () => {
    expect(nearestSite(rows, 50, 50, { maxKm: 300 })).toBeNull();
    expect(nearestSite([], 10, 10)).toBeNull();
    expect(nearestSite(null, 10, 10)).toBeNull();
  });

  it('can look only at the sites that were there in a given year', () => {
    const dated = [
      { name: 'closed early', lat: 10, lon: 10, from: 1940, to: 1950 },
      { name: 'opened late', lat: 10.1, lon: 10, from: 1990, to: null },
      { name: 'undated', lat: 10.3, lon: 10, from: null, to: null },
    ];
    expect(nearestSite(dated, 10, 10).name).toBe('closed early');
    expect(nearestSite(dated, 10, 10, { year: 1945 }).name).toBe('closed early');
    expect(nearestSite(dated, 10, 10, { year: 1970 }).name).toBe('undated');
    expect(nearestSite(dated, 10, 10, { year: 2000 }).name).toBe('opened late');
  });

  it('crosses the date line', () => {
    const n = nearestSite([{ name: 'east', lat: 0, lon: 179.9 }, { name: 'far', lat: 0, lon: 170 }], 0, -179.9);
    expect(n.name).toBe('east');
    expect(n.km).toBeLessThan(25);
  });

  it('puts RAF Woodbridge or Bentwaters beside Rendlesham Forest, and Genkai beside its lights', () => {
    const rendlesham = caseById('rendlesham-1980');
    const base = nearestSite(siteRows(bases), rendlesham.lat, rendlesham.lon, { maxKm: 300 });
    expect(base.name).toMatch(/Woodbridge|Bentwaters/);
    expect(base.km).toBeLessThan(10);
    const genkai = caseById('genkai-lights-2025');
    const plant = nearestSite(siteRows(nuclear), genkai.lat, genkai.lon, { maxKm: 300 });
    expect(plant.name).toMatch(/Genkai/);
  });

  it('says when a site opened after a case or closed before it, and only when the dates say so', () => {
    const site = { from: 1957, to: 1993 };
    expect(siteAt(site, 1952)).toBe('later');
    expect(siteAt(site, 1968)).toBeNull();
    expect(siteAt(site, 2004)).toBe('gone');
    expect(siteAt({ from: null, to: null }, 1800)).toBeNull();
    expect(siteAt(site, NaN)).toBeNull();
  });

  it('shows a site in a range of years when its span meets the range, and always when it has no dates', () => {
    expect(siteInYears({ from: 1957, to: 1993 }, 1940, 1950)).toBe(false);
    expect(siteInYears({ from: 1957, to: 1993 }, 1950, 1960)).toBe(true);
    expect(siteInYears({ from: 1957, to: 1993 }, 1995, 2000)).toBe(false);
    expect(siteInYears({ from: null, to: null }, 1900, 1901)).toBe(true);
    expect(siteInYears({ from: 1957, to: null }, 2020, 2026)).toBe(true);
  });

  it('writes the years, the country and the link', () => {
    expect(siteYears({ from: 1944, to: 1993 })).toBe('1944–1993');
    expect(siteYears({ from: 1957, to: null })).toBe('1957–');
    expect(siteYears({ from: null, to: 1993 })).toBe('–1993');
    expect(siteYears({ from: null, to: null })).toBe('');
    expect(countryName('GB', 'en')).toBe('United Kingdom');
    expect(countryName('DE', 'de')).toBe('Deutschland');
    expect(countryName('Soviet Union', 'en')).toBe('Soviet Union');
    expect(countryName('', 'en')).toBe('');
    expect(wikidataUrl(388822)).toBe('https://www.wikidata.org/wiki/Q388822');
  });
});

describe('the sites builder', () => {
  const row = (id, name, { kind, coord = 'Point(1.43505 52.1278)', cc = 'GB', country, state, start, end } = {}) => ({
    i: { value: `http://www.wikidata.org/entity/${id}` },
    iLabel: { value: name },
    coord: { value: coord },
    ...(cc ? { cc: { value: cc } } : {}),
    ...(country ? { countryLabel: { value: country } } : {}),
    ...(state ? { state: { value: `http://www.wikidata.org/entity/${state}` } } : {}),
    ...(start ? { start: { value: start } } : {}),
    ...(end ? { end: { value: end } } : {}),
    kind,
  });

  it('reads Wikidata points and times', () => {
    expect(parsePoint('Point(1.43505 52.1278)')).toEqual([52.1278, 1.43505]);
    expect(parsePoint('Point(-111.20556 47.50833)')).toEqual([47.50833, -111.20556]);
    expect(parsePoint('Point(1 95)')).toBeNull();
    expect(parsePoint('<http://www.wikidata.org/entity/Q405> Point(1 2)')).toBeNull(); // a point on the Moon is not on this globe
    expect(parsePoint(undefined)).toBeNull();
    expect(yearOf('1957-01-10T00:00:00Z')).toBe(1957);
    expect(yearOf('-0100-01-01T00:00:00Z')).toBe(-100);
    expect(yearOf('')).toBe(0);
  });

  it('makes one site per item, from every row the query gives for it, rounded and sorted by latitude', () => {
    const sites = sitesFrom([
      [
        row('Q388822', 'RAF Bentwaters', { start: '1944-01-01T00:00:00Z' }),
        row('Q388822', 'RAF Bentwaters', { end: '1993-01-01T00:00:00Z', state: 'Q11639308' }),
        row('Q956022', 'Malmstrom Air Force Base', { coord: 'Point(-111.20556 47.50833)', cc: 'US' }),
      ],
    ]);
    expect(sites).toEqual([
      ['Malmstrom Air Force Base', 47.508, -111.206, 'US', 0, 0, 0, 0, 956022],
      ['RAF Bentwaters', 52.128, 1.435, 'GB', 0, 2, 1944, 1993, 388822],
    ]);
  });

  it('puts an item in the first kind that lists it, unless it is named with a kind of its own', () => {
    const rows = [[row('Q1', 'Naval Air Station X')], [row('Q1', 'Naval Air Station X'), row('Q2', 'Lab')], [], [], [row('Q3', 'Weapons lab')]];
    const sites = sitesFrom(rows, { Q3: 2 });
    expect(sites.find((s) => s[0] === 'Naval Air Station X')[4]).toBe(0);
    expect(sites.find((s) => s[0] === 'Lab')[4]).toBe(1);
    expect(sites.find((s) => s[0] === 'Weapons lab')[4]).toBe(2);
  });

  it('reads the state of use: in use, closed, under construction, and leaves out what was never built', () => {
    const one = (opts) => sitesFrom([[row('Q9', 'Plant', opts)]])[0];
    expect(one({ state: 'Q55654238', end: '1990-01-01T00:00:00Z' })).toMatchObject({ 5: 1, 7: 0 }); // in use: a closing year is not shown
    expect(one({ state: 'Q11639308' })[5]).toBe(2);
    expect(one({ end: '1990-01-01T00:00:00Z' })[5]).toBe(2); // a closing year alone means closed
    expect(one({ state: 'Q12377751' })[5]).toBe(3);
    expect(one({})[5]).toBe(0); // nothing recorded: nothing claimed
    expect(one({ state: 'Q30108381' })).toBeUndefined(); // cancelled
    expect(one({ state: 'Q811683' })).toBeUndefined(); // only proposed
  });

  it('drops a closing year that comes before the opening one, and castles and forts', () => {
    expect(sitesFrom([[row('Q9', 'Base', { start: '1950-01-01T00:00:00Z', end: '1940-01-01T00:00:00Z' })]])[0]).toMatchObject({ 6: 1950, 7: 0 });
    expect(sitesFrom([[row('Q9', 'Castle', { start: '1350-01-01T00:00:00Z' })]])).toEqual([]);
    expect(sitesFrom([[row('Q9', 'Fort', { start: '1820-01-01T00:00:00Z', end: '1870-01-01T00:00:00Z' })]])).toEqual([]);
    expect(premodern(1790, 0, 1)).toBe(false); // an old base still in use stays
    expect(premodern(1941, 0, 0)).toBe(false);
  });

  it('prefers an ISO code to a former country’s name, and leaves out an item with no name or no place', () => {
    const sites = sitesFrom([
      [
        row('Q5', 'Fliegerhorst', { cc: '', country: 'Nazi Germany' }),
        row('Q5', 'Fliegerhorst', { cc: 'DE' }),
        row('Q6', 'Soviet base', { cc: '', country: 'Soviet Union' }),
        row('Q7', 'Q7'),
        row('Q8', 'Nowhere', { coord: 'not a point' }),
      ],
    ]);
    expect(sites.map((s) => [s[0], s[3]])).toEqual([['Fliegerhorst', 'DE'], ['Soviet base', 'Soviet Union']]);
  });

  it('asks for the classes of each kind, with their subclasses where they are all of that kind', () => {
    const air = queryFor(MILITARY, 0);
    expect(air).toContain('wd:Q695850');
    expect(air).toMatch(/wdt:P279\* \?root/);
    expect(air).toContain('wdt:P625');
    const tests = queryFor(NUCLEAR, 3);
    expect(tests).toContain('wd:Q53732481');
    expect(tests).not.toContain('P279*');
    expect(itemsQuery(['Q1284526', 'Q379848'])).toContain('VALUES ?i { wd:Q1284526 wd:Q379848 }');
    expect(NUCLEAR.kinds).toEqual(SITE_KINDS.nuclear);
    expect(MILITARY.kinds).toEqual(SITE_KINDS.bases);
    expect(NUCLEAR.classes).toHaveLength(NUCLEAR.kinds.length);
    expect(MILITARY.classes).toHaveLength(MILITARY.kinds.length);
    for (const [id, kind] of Object.entries(NUCLEAR.items)) expect(kind >= 0 && kind < NUCLEAR.kinds.length, id).toBe(true);
  });
});
