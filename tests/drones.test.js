import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseFeet, simplifyRing, packGeometry, packFeature, deltaEncode, toleranceFor, OUT_FIELDS, zoneName } from '../scripts/build-drones.mjs';
import { decodeRing, toRestriction, restrictionsAt, nearestRestriction, ringDistanceKm, parseFacilityMap, facilityMapAt, DRONE_KINDS, UASFM_URL } from '../src/services/drones.js';
import { hasContact } from '../scripts/lib/redact.mjs';
import { CASES } from '../src/data/cases/index.js';

// A square site 0.01° across (about 1 km) with a square hole in the middle, as the FAA sends it.
const square = (w, s, size) => [[w, s], [w + size, s], [w + size, s + size], [w, s + size], [w, s]];
const site = (props = {}, geometry = { type: 'Polygon', coordinates: [square(-76.4, 37.0, 0.01), square(-76.396, 37.004, 0.002)] }) => ({
  type: 'Feature',
  properties: { Facility: 'Test Site 1', Base: 'Test Base', Proponent: 'DOD', Branch: 'USAF', State: 'VA', Airspace: 'Class D', Floor: 'Surface', Ceiling: "400' AGL", POC: 'Duty officer (555) 867-5309', ...props },
  geometry,
});

describe('building the drone restrictions', () => {
  it('reads the FAA’s floor and ceiling text, and refuses what it cannot read', () => {
    expect(parseFeet('Surface')).toBe(0);
    expect(parseFeet("400' AGL")).toBe(400);
    expect(parseFeet('1,200 ft AGL')).toBe(1200);
    expect(parseFeet('400')).toBe(400);
    expect(parseFeet('FL180')).toBeNull();
    expect(parseFeet('')).toBeNull();
    expect(parseFeet(null)).toBeNull();
  });

  it('simplifies a ring: drops points that stay within the tolerance, keeps corners and the closing point', () => {
    // A square whose bottom edge has a wobble of 0.00001° (about 1 m) and a real 0.001° notch.
    const ring = [0, 0, 0.0025, 0.00001, 0.005, 0, 0.006, 0.001, 0.007, 0, 0.01, 0, 0.01, 0.01, 0, 0.01, 0, 0];
    const out = simplifyRing(ring, 0.0001);
    expect(out.slice(0, 2)).toEqual([0, 0]);
    expect(out.slice(-2)).toEqual([0, 0]);
    expect(out).not.toContain(0.0025); // the wobble is gone
    expect(out).toEqual(expect.arrayContaining([0.006, 0.001])); // the notch stays
    expect(out.length).toBeLessThan(ring.length);
  });

  it('never simplifies a ring below a triangle', () => {
    const thin = [0, 0, 1, 0.00001, 2, 0, 1, -0.00001, 0, 0];
    expect(simplifyRing(thin, 0.1)).toEqual(thin);
    const triangle = [0, 0, 1, 0, 0, 1, 0, 0];
    expect(simplifyRing(triangle, 10)).toEqual(triangle);
  });

  it('scales the tolerance with the size of a shape, within limits', () => {
    const small = toleranceFor([[square(0, 0, 0.003)]]);
    const coast = toleranceFor([[square(0, 0, 5)]]);
    expect(small).toBe(0.00005);
    expect(coast).toBe(0.003);
    expect(toleranceFor([])).toBe(0.00005);
  });

  it('packs a feature as one compact row, without the FAA’s phone numbers, and keeps the hole', () => {
    const row = packFeature(site(), 0);
    expect(row).toHaveLength(OUT_FIELDS.length);
    expect(row.slice(0, 8)).toEqual(['Test Site 1', 'Test Base', 'DOD', 'USAF', 'VA', 0, 0, 400]);
    expect(JSON.stringify(row)).not.toContain('867');
    expect(row[8][0]).toHaveLength(2); // outer ring and hole
    // MultiPolygons keep every part; a point or a missing shape gives nothing.
    expect(packGeometry({ type: 'MultiPolygon', coordinates: [[square(0, 0, 1)], [square(5, 5, 1)]] })).toHaveLength(2);
    expect(packFeature(site({}, { type: 'Point', coordinates: [0, 0] }))).toBeNull();
    expect(packFeature(site({ Ceiling: 'by NOTAM' }))).toBeNull();
  });

  it('marks the coastal bands, where drones keep away from Navy vessels, as their own kind', () => {
    const band = packFeature(site({ Facility: 'US Territorial Waters Boundaries-3', Base: '', Airspace: 'Airspace over waters from US shore to line (12NM)' }), 0);
    expect(band[5]).toBe(2);
    expect(packFeature(site(), 1)[5]).toBe(1);
  });

  it('stores rings as steps that decode back to the same places, to about a metre', () => {
    const ring = square(-76.36123, 37.08456, 0.00321).flat();
    const back = decodeRing(deltaEncode(ring));
    back.forEach((v, i) => expect(v).toBeCloseTo(ring[i], 5));
  });
});

describe('drone restrictions in the app', () => {
  const restriction = toRestriction(packFeature(site(), 0), 0);

  it('builds plain polygons, a box and a centre from a stored row', () => {
    expect(restriction.bbox.map((v) => +v.toFixed(5))).toEqual([-76.4, 37, -76.39, 37.01]);
    expect(restriction.center.map((v) => +v.toFixed(3))).toEqual([-76.395, 37.005]);
    expect(restriction).toMatchObject({ facility: 'Test Site 1', kind: 0, floorFt: 0, ceilingFt: 400 });
  });

  it('says whether a point lies inside, leaving out the hole and the outside', () => {
    expect(restrictionsAt([restriction], -76.398, 37.002)).toHaveLength(1);
    expect(restrictionsAt([restriction], -76.395, 37.005)).toHaveLength(0); // in the hole
    expect(restrictionsAt([restriction], -76.3, 37.005)).toHaveLength(0);
  });

  it('finds the nearest site within a distance, and not the coastal bands', () => {
    const near = nearestRestriction([restriction], -76.38, 37.005, 25);
    expect(near.restriction).toBe(restriction);
    expect(near.km).toBeGreaterThan(0.8);
    expect(near.km).toBeLessThan(1.2);
    expect(nearestRestriction([restriction], -75, 37.005, 25)).toBeNull();
    const band = { ...restriction, kind: 2 };
    expect(nearestRestriction([band], -76.38, 37.005, 25)).toBeNull();
  });

  it('reads the FAA UAS facility map’s answer for a grid cell', () => {
    const json = { features: [{ attributes: { CEILING: 0, APT1_ICAO: 'KLFI', APT1_NAME: 'Langley AFB', MAP_EFF: '11/26/2026' } }] };
    expect(parseFacilityMap(json)).toEqual({ ceilingFt: 0, airport: 'KLFI · Langley AFB', effective: '11/26/2026' });
    expect(parseFacilityMap({ features: [] })).toBeNull();
    expect(() => parseFacilityMap({ error: { message: 'Invalid query' } })).toThrow('Invalid query');
  });

  it('asks the facility map for one point, without a key, and fails loudly when it cannot', async () => {
    let asked = '';
    const ok = async (url) => {
      asked = url;
      return { ok: true, json: async () => ({ features: [{ attributes: { CEILING: 200, APT1_FAAID: 'XYZ', APT1_NAME: 'Field' } }] }) };
    };
    expect(await facilityMapAt(37.08, -76.36, ok)).toEqual({ ceilingFt: 200, airport: 'XYZ · Field', effective: '' });
    expect(asked.startsWith(UASFM_URL)).toBe(true);
    expect(asked).toContain('geometry=-76.36000%2C37.08000');
    expect(asked).not.toMatch(/token|key=/i);
    await expect(facilityMapAt(1, 1, async () => ({ ok: false, status: 503 }))).rejects.toThrow('503');
  });
});

describe('the bundled drone restrictions', () => {
  const data = JSON.parse(readFileSync('public/data/drones.json', 'utf8'));
  const list = data.features.map((f, i) => toRestriction(f, i, data.scale));

  it('holds the FAA’s list in the expected shape, small enough to load on demand', () => {
    expect(data.fields).toEqual(OUT_FIELDS);
    expect(data.license).toMatch(/public domain/);
    expect(list.length).toBeGreaterThan(2000);
    expect(readFileSync('public/data/drones.json').length).toBeLessThan(1_200_000);
    for (const r of list) {
      expect(Object.keys(DRONE_KINDS), r.facility).toContain(String(r.kind));
      expect(r.ceilingFt).toBeGreaterThan(r.floorFt);
      const [w, s, e, n] = r.bbox;
      expect(w >= -180 && e <= 180 && s >= -90 && n <= 90 && w <= e && s <= n, r.facility).toBe(true);
    }
    expect(list.filter((r) => r.kind === 2).length).toBeGreaterThan(10);
  });

  it('carries no phone numbers or e-mail addresses (the FAA lists points of contact)', () => {
    const text = data.features.map((f) => f.slice(0, 5).join(' | ')).join('\n');
    expect(hasContact(text)).toBe(false);
  });

  it('puts the 2023 Langley drone case inside the base’s no-drone zone', () => {
    const c = CASES.find((x) => x.id === 'langley-drones-2023');
    const hits = restrictionsAt(list, c.lon, c.lat).filter((r) => r.kind !== 2);
    expect(hits.map((r) => r.base).join(' ')).toMatch(/Langley/i);
  });

  it('measures to the edge, not only the corners, so a place beside a long edge is near the zone', () => {
    // A 1° × 1° square (about 90 km a side at 37°N): a point 1 km south of the middle of its bottom edge.
    const ring = [-77, 37, -76, 37, -76, 38, -77, 38];
    expect(ringDistanceKm(ring, -76.5, 37 - 1 / 110.57)).toBeCloseTo(1, 1);
    // Further out it is the distance to that edge, not to a corner (each about 71 km away).
    expect(ringDistanceKm(ring, -76.5, 36.5)).toBeCloseTo(55.3, 0);
  });

  it('names a zone after its base when the FAA facility is only a placeholder', () => {
    expect(zoneName({ Facility: 'Installation', Base: 'Malmstrom AFB' })).toBe('Malmstrom AFB · Installation');
    expect(zoneName({ Facility: 'Installation 2', Base: 'Langley' })).toBe('Langley · Installation 2');
    expect(zoneName({ Facility: 'BOX 2', Base: 'NTTR' })).toBe('NTTR · BOX 2');
    expect(zoneName({ Facility: 'Minot C-7', Base: 'Minot' })).toBe('Minot C-7');
    expect(zoneName({ Facility: '', Base: 'Pantex' })).toBe('Pantex');
  });
});
