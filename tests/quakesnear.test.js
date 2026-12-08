import { describe, it, expect } from 'vitest';
import {
  quakeWindow,
  quakeQueryUrl,
  quakesNear,
  quakesCover,
  quakesThin,
  loadQuakesNear,
  cachedQuakes,
  QUAKE_QUERY,
  QUAKE_RADIUS_KM,
  REGION_RADIUS_KM,
  QUAKE_MIN_MAG,
} from '../src/services/quakesnear.js';

const DAY = 86400e3;
// A case at 12:00 UTC on 1 June 1990 near Tokyo.
const CASE = '1990-06-01T21:00:00+09:00';
const AT = Date.UTC(1990, 5, 1, 12);
const LAT = 35.68;
const LON = 139.77;

// What the USGS answers, trimmed: one quake far outside the radius (the service measures a little differently), one with a foreign link, one without a magnitude.
const answer = {
  type: 'FeatureCollection',
  features: [
    { id: 'us1', geometry: { coordinates: [139.9, 35.5, 40] }, properties: { mag: 4.6, place: 'near the coast of Honshu, Japan', time: AT - 30 * 3600e3, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us1' } },
    { id: 'us2', geometry: { coordinates: [140.5, 36.2, 60.4] }, properties: { mag: 6.1, place: 'eastern Honshu, Japan', time: AT + 2 * 3600e3, url: 'https://evil.example/us2' } },
    { id: 'us3', geometry: { coordinates: [139.7, 35.6, 10] }, properties: { mag: 4.2, place: 'Tokyo Bay', time: AT - 2 * 3600e3, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us3' } },
    { id: 'far', geometry: { coordinates: [141.5, 38.5, 10] }, properties: { mag: 7, place: 'off Miyagi, about 350 km away', time: AT, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/far' } },
    { id: 'bad id!', geometry: { coordinates: [139.8, 35.7, null] }, properties: { mag: null, place: 'Somewhere', time: AT + 3 * DAY } },
  ],
};

describe('the search around a case', () => {
  it('looks two days either side of the moment, within 300 km', () => {
    const w = quakeWindow(CASE, { now: Date.UTC(2026, 0, 1) });
    expect(w).toEqual({ start: AT - 2 * DAY, end: AT + 2 * DAY, days: 2, radiusKm: QUAKE_RADIUS_KM });
  });

  it('runs from before the start to after the end of a case that lasts', () => {
    const w = quakeWindow(CASE, { end: '1990-06-03T00:00:00Z', now: Date.UTC(2026, 0, 1) });
    expect(w.start).toBe(AT - 2 * DAY);
    expect(w.end).toBe(Date.UTC(1990, 5, 3) + 2 * DAY);
    // An end before the start, or one that cannot be read, is ignored.
    expect(quakeWindow(CASE, { end: '1990-05-01T00:00:00Z' }).end).toBe(AT + 2 * DAY);
    expect(quakeWindow(CASE, { end: 'soon' }).end).toBe(AT + 2 * DAY);
  });

  it('widens the window when the time of day is unknown, and the radius when only the region is', () => {
    const w = quakeWindow(CASE, { timeApprox: true, precision: 'region' });
    expect(w.days).toBe(3);
    expect(w.start).toBe(AT - 3 * DAY);
    expect(w.radiusKm).toBe(REGION_RADIUS_KM);
    expect(quakeWindow(CASE, { precision: 'city' }).radiusKm).toBe(QUAKE_RADIUS_KM);
  });

  it('asks no further than the next whole hour, so a recent case keeps one search for the hour, and gives up on a date it cannot read', () => {
    const now = AT + DAY + 25 * 60e3; // 12:25 the next day
    expect(quakeWindow(CASE, { now }).end).toBe(AT + DAY + 3600e3);
    expect(quakeWindow(CASE, { now: now + 20 * 60e3 }).end).toBe(quakeWindow(CASE, { now }).end);
    expect(quakeWindow('not a date')).toBeNull();
  });

  it('covers 1900 to now, and calls the record thin before 1970', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(quakesCover('1899-12-31T12:00:00Z', now)).toBe(false);
    expect(quakesCover('1900-01-01T12:00:00Z', now)).toBe(true);
    expect(quakesCover('2027-01-01T00:00:00Z', now)).toBe(false);
    expect(quakesCover('nonsense', now)).toBe(false);
    expect(quakesThin('1969-12-31T00:00:00Z')).toBe(true);
    expect(quakesThin('1970-01-01T00:00:00Z')).toBe(false);
  });
});

describe('the query', () => {
  it('asks the FDSN service for strong earthquakes in the window, oldest first', () => {
    const url = new URL(quakeQueryUrl(LAT, LON, quakeWindow(CASE)));
    expect(`${url.origin}${url.pathname}`).toBe(QUAKE_QUERY);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      format: 'geojson',
      starttime: '1990-05-30T12:00:00',
      endtime: '1990-06-03T12:00:00',
      latitude: '35.680',
      longitude: '139.770',
      maxradiuskm: '300',
      minmagnitude: String(QUAKE_MIN_MAG),
      eventtype: 'earthquake',
      orderby: 'magnitude',
      limit: '100',
    });
  });
});

describe('the answer', () => {
  it('measures each quake from the case, closest in time first, and drops ones beyond the radius', () => {
    const rows = quakesNear(answer, LAT, LON, CASE);
    expect(rows.map((r) => r.id)).toEqual(['us2', 'us3', 'us1', 'bad id!']);
    const [first] = rows;
    expect(first.gapMs).toBe(2 * 3600e3);
    expect(first.km).toBeGreaterThan(70);
    expect(first.km).toBeLessThan(100);
    expect(first.bearing).toBeGreaterThan(0);
    expect(first.bearing).toBeLessThan(90); // north-east of Tokyo
    expect(rows[1].gapMs).toBeLessThan(0); // it came first
  });

  it('links only to the USGS, rebuilding the event page from a plain id', () => {
    const rows = quakesNear(answer, LAT, LON, CASE);
    expect(rows.find((r) => r.id === 'us2').url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/us2');
    expect(rows.find((r) => r.id === 'us3').url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/us3');
    expect(rows.find((r) => r.id === 'bad id!')).toMatchObject({ url: null, mag: null, depthKm: null });
  });

  it('puts the stronger first of two at the same time', () => {
    const same = { features: [answer.features[2], { ...answer.features[2], id: 'big', properties: { ...answer.features[2].properties, mag: 5.5 } }] };
    expect(quakesNear(same, LAT, LON, CASE).map((r) => r.id)).toEqual(['big', 'us3']);
  });

  it('copes with an empty or broken answer', () => {
    expect(quakesNear({ features: [] }, LAT, LON, CASE)).toEqual([]);
    expect(quakesNear(null, LAT, LON, CASE)).toEqual([]);
  });

  it('widens the radius it keeps for a region-only case', () => {
    expect(quakesNear(answer, LAT, LON, CASE, REGION_RADIUS_KM).map((r) => r.id)).toContain('far');
  });
});

describe('loading', () => {
  it('asks once per search and keeps the answer for the visit', async () => {
    const win = quakeWindow('1995-01-16T20:46:00Z', { now: Date.UTC(2026, 0, 1) });
    const url = quakeQueryUrl(34.6, 135.0, win);
    expect(cachedQuakes(url)).toBeNull();
    let calls = 0;
    const fetchImpl = async (asked) => {
      calls++;
      expect(asked).toBe(url);
      return { ok: true, json: async () => answer };
    };
    expect(await loadQuakesNear(34.6, 135.0, win, fetchImpl)).toBe(answer);
    await loadQuakesNear(34.6, 135.0, win, fetchImpl);
    expect(calls).toBe(1);
    expect(cachedQuakes(url)).toBe(answer);
  });

  it('fails on an error from the service, and keeps nothing', async () => {
    const win = quakeWindow('1996-01-16T20:46:00Z', { now: Date.UTC(2026, 0, 1) });
    await expect(loadQuakesNear(10, 10, win, async () => ({ ok: false, status: 503 }))).rejects.toThrow('503');
    expect(cachedQuakes(quakeQueryUrl(10, 10, win))).toBeNull();
  });
});
