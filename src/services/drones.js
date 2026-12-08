import { areaContains } from './airspace.js';
import { fetchWithTimeout } from '../util/net.js';

/**
 * The FAA's National Security UAS Flight Restrictions (no-drone zones over
 * federal sites), bundled by scripts/build-drones.mjs and loaded on first use,
 * and the FAA UAS Facility Map ceiling at a point, asked live.
 *
 * Both are today's rules. The site restrictions began in 2017 (the vessel
 * stand-off in 2019); the facility maps date from 2017 too.
 */
export const DRONE_KINDS = {
  0: { label: 'No-drone zone', color: '#ff5c7a' },
  1: { label: 'Part-time no-drone zone', color: '#ffa94d' },
  2: { label: 'Navy vessel stand-off waters', color: '#6ea8ff' },
};

/** A ring stored as steps of 1/scale degree back to plain [lon, lat, …] degrees. */
export function decodeRing(ring, scale = 1e5) {
  const out = new Array(ring.length);
  let lon = 0;
  let lat = 0;
  for (let i = 0; i < ring.length; i += 2) {
    lon += ring[i];
    lat += ring[i + 1];
    out[i] = lon / scale;
    out[i + 1] = lat / scale;
  }
  return out;
}

/** One row of the file as a restriction with plain polygons, a box around it and a centre for its marker. */
export function toRestriction([facility, base, agency, branch, state, kind, floorFt, ceilingFt, packed], index, scale = 1e5) {
  const polygons = packed.map((rings) => rings.map((r) => decodeRing(r, scale)));
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const poly of polygons)
    for (let i = 0; i < poly[0].length; i += 2) {
      west = Math.min(west, poly[0][i]);
      east = Math.max(east, poly[0][i]);
      south = Math.min(south, poly[0][i + 1]);
      north = Math.max(north, poly[0][i + 1]);
    }
  return { index, facility, base, agency, branch, state, kind, floorFt, ceilingFt, polygons, bbox: [west, south, east, north], center: [(west + east) / 2, (south + north) / 2] };
}

export const restrictionsAt = (list, lon, lat) => list.filter((r) => areaContains(r, lon, lat));

/**
 * The closest no-drone site (not the coastal bands) within maxKm, measured to
 * the nearest edge of its outline: { restriction, km } or null.
 */
export function nearestRestriction(list, lon, lat, maxKm = 25) {
  const pad = maxKm / 111 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  let best = null;
  for (const r of list) {
    if (r.kind === 2) continue;
    const [w, s, e, n] = r.bbox;
    if (lon < w - pad || lon > e + pad || lat < s - maxKm / 111 || lat > n + maxKm / 111) continue;
    for (const rings of r.polygons) {
      const d = ringDistanceKm(rings[0], lon, lat);
      if (d <= maxKm && (!best || d < best.km)) best = { restriction: r, km: d };
    }
  }
  return best;
}

/**
 * Distance (km) from a point to a ring's edges, not only its corners: a simplified zone can have edges tens of km
 * long, and a place beside the middle of one is near the zone though far from every corner. Flat-earth over the
 * short distances that matter here (≤ 25 km), around the point.
 */
export function ringDistanceKm(ring, lon, lat) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.57;
  let best = Infinity;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = (ring[2 * i] - lon) * kx, ay = (ring[2 * i + 1] - lat) * ky;
    const bx = (ring[2 * j] - lon) * kx, by = (ring[2 * j + 1] - lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

let cache = null;
export function loadDrones(base = '/') {
  cache ||= fetch(`${base}data/drones.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`drones HTTP ${r.status}`);
      return r.json();
    })
    .then((d) => ({ generated: d.generated, source: d.source, restrictions: d.features.map((f, i) => toRestriction(f, i, d.scale || 1e5)) }))
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

export const UASFM_URL = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/FAA_UAS_FacilityMap_Data/FeatureServer/0/query';

/** The FAA's answer about one grid cell as { ceilingFt, airport, effective }, or null outside the maps. */
export function parseFacilityMap(json) {
  if (json?.error) throw new Error(json.error.message || 'FAA facility map error');
  const a = json?.features?.[0]?.attributes;
  if (!a || !Number.isFinite(a.CEILING)) return null;
  const airport = [a.APT1_ICAO || a.APT1_FAAID, a.APT1_NAME].filter(Boolean).join(' · ');
  return { ceilingFt: a.CEILING, airport, effective: a.MAP_EFF || '' };
}

/**
 * The UAS Facility Map grid ceiling at a point: the height up to which the
 * FAA may approve drone flights there (0 = none without special review).
 * Rejects when the service cannot be reached.
 */
export async function facilityMapAt(lat, lon, fetcher = fetchWithTimeout) {
  const q = new URLSearchParams({
    geometry: `${lon.toFixed(5)},${lat.toFixed(5)}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'CEILING,APT1_ICAO,APT1_FAAID,APT1_NAME,MAP_EFF',
    returnGeometry: 'false',
    f: 'json',
  });
  const res = await fetcher(`${UASFM_URL}?${q}`, {}, 12000);
  if (!res.ok) throw new Error(`FAA facility map HTTP ${res.status}`);
  return parseFacilityMap(await res.json());
}
