#!/usr/bin/env node
/**
 * Build public/data/drones.json: the FAA's National Security UAS Flight
 * Restrictions, the no-drone zones over military bases, national labs, prisons,
 * dams and other federal sites (14 CFR 99.7 special security instructions,
 * NOTAM FDC 7/7282 and its successors), from the FAA's open ArcGIS services.
 * U.S. government data, public domain.
 *
 *   node scripts/build-drones.mjs
 *
 * Output: { generated, source, license, fields, kinds, features } where each
 * feature is [facility, base, agency, branch, state, kind, floorFt, ceilingFt,
 * polygons]. kind is 0 for a site restricted at all times, 1 for one restricted
 * only when activated, and 2 for the territorial-waters bands, where drones must
 * keep away from Navy and Coast Guard vessels rather than out of the whole band.
 * polygons is an array of polygons, each an array of rings; a ring is closed and
 * stored as whole units of 0.00001° (about 1 m), the first point absolute and
 * each next one as the step from the one before: [lon0, lat0, dLon, dLat, …].
 * Heights are above ground level. The points of contact the FAA lists (phone
 * numbers) are left out.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/is-main.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services';
// The full-time restrictions live in a service named after the date it started (13 March 2017).
export const SERVICES = [
  { url: `${BASE}/DoD_Mar_13/FeatureServer/0/query`, kind: 0 },
  { url: `${BASE}/Part_Time_National_Security_UAS_Flight_Restrictions/FeatureServer/0/query`, kind: 1 },
];
const FIELDS = 'Facility,Base,Proponent,Branch,State,Airspace,Floor,Ceiling';
export const OUT_FIELDS = ['facility', 'base', 'agency', 'branch', 'state', 'kind', 'floorFt', 'ceilingFt', 'polygons'];
export const KINDS = { 0: 'full time', 1: 'part time (when activated)', 2: 'territorial waters: keep away from Navy and Coast Guard vessels' };
const PAGE = 1000; // the services' maxRecordCount
// Simplification tolerance in degrees: about 5 m for a site a few hundred metres across, growing with the
// size of a shape up to about 300 m for the coastal bands, whose coastline detail cannot be seen at 12 NM.
export const TOLERANCE = { min: 0.00005, max: 0.003, share: 0.003 };
export const SCALE = 1e5;

/** Feet above ground from the FAA's text: "Surface" is 0, "400' AGL" is 400. Null for anything else, so the build stops rather than guess. */
export function parseFeet(text) {
  const s = String(text ?? '').trim();
  if (/^(surface|sfc)$/i.test(s)) return 0;
  const m = /^(\d[\d,]*)\s*(?:'|ft|feet)?\s*(?:AGL)?$/i.exec(s);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}

/** Distance from (px, py) to the segment (ax, ay)–(bx, by), in degrees (flat: the sites are small). */
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const k = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + k * dx), py - (ay + k * dy));
}

/**
 * Douglas–Peucker on a closed flat ring [lon, lat, …, lon0, lat0]. Keeps the
 * first and last point; a ring that would fall below a triangle is kept as it was.
 */
export function simplifyRing(ring, tolerance = TOLERANCE) {
  const n = ring.length / 2;
  if (n <= 4) return ring.slice();
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = segmentDistance(ring[2 * i], ring[2 * i + 1], ring[2 * a], ring[2 * a + 1], ring[2 * b], ring[2 * b + 1]);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(ring[2 * i], ring[2 * i + 1]);
  return out.length >= 8 ? out : ring.slice();
}

/** The tolerance for a shape: a share of its size, within the limits. */
export function toleranceFor(polys, { min, max, share } = TOLERANCE) {
  let w = Infinity, e = -Infinity, so = Infinity, n = -Infinity;
  for (const rings of polys)
    for (const [lon, lat] of rings[0] || []) {
      w = Math.min(w, lon);
      e = Math.max(e, lon);
      so = Math.min(so, lat);
      n = Math.max(n, lat);
    }
  return Number.isFinite(w) ? Math.min(max, Math.max(min, Math.hypot(e - w, n - so) * share)) : min;
}

/** A flat ring as whole units of 1/SCALE degree, the first point absolute and each next one as a step. */
export function deltaEncode(ring) {
  const q = ring.map((v) => Math.round(v * SCALE));
  const out = q.slice(0, 2);
  for (let i = 2; i < q.length; i++) out.push(q[i] - q[i - 2]);
  return out;
}

/** A GeoJSON geometry as simplified, delta-encoded polygons; empty for anything that is not a polygon. */
export function packGeometry(geometry, tolerance = null) {
  const polys = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
  const tol = tolerance ?? toleranceFor(polys);
  return polys
    .map((rings) => rings.map((ring) => simplifyRing(ring.flat(), tol)).filter((r) => r.length >= 8).map(deltaEncode))
    .filter((rings) => rings.length);
}

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const WATERS = /territorial waters/i;

/** One GeoJSON feature from the FAA as a compact row, or null when it has no shape or limits we can read. */
/**
 * The zone's name. The FAA's Facility field is sometimes only a placeholder ("Installation", "1", "BOX 2") for the
 * base named beside it: then the base leads, with the placeholder kept after it to tell its zones apart.
 */
export function zoneName(a) {
  const facility = clean(a.Facility);
  const base = clean(a.Base);
  if (!facility) return base;
  if (base && /^(installation|box|area|site|zone)?\s*\d*[a-z]?$/i.test(facility)) return `${base} · ${facility}`;
  return facility;
}

export function packFeature(f, kind = 0) {
  const a = f?.properties || {};
  const polygons = packGeometry(f?.geometry);
  const floorFt = parseFeet(a.Floor);
  const ceilingFt = parseFeet(a.Ceiling);
  if (!polygons.length || floorFt == null || ceilingFt == null) return null;
  // The coastal bands are where the stand-off from Navy and Coast Guard vessels applies (since May 2019), not a closed area.
  const k = WATERS.test(`${a.Facility} ${a.Airspace}`) ? 2 : kind;
  return [zoneName(a), clean(a.Base), clean(a.Proponent), clean(a.Branch), clean(a.State), k, floorFt, ceilingFt, polygons];
}

async function page(url, offset) {
  const params = new URLSearchParams({
    where: '1=1',
    outFields: FIELDS,
    outSR: '4326',
    f: 'geojson',
    geometryPrecision: '6',
    resultOffset: String(offset),
    resultRecordCount: String(PAGE),
    orderByFields: 'OBJECTID',
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${url}?${params}`);
    if (res.ok) {
      const json = await res.json();
      if (!json.error) return json;
    }
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
  throw new Error(`FAA service failed at offset ${offset}: ${url}`);
}

async function main() {
  const features = [];
  let skipped = 0;
  for (const { url, kind } of SERVICES) {
    for (let offset = 0; ; offset += PAGE) {
      const batch = (await page(url, offset)).features || [];
      for (const f of batch) {
        const row = packFeature(f, kind);
        if (row) features.push(row);
        else skipped++;
      }
      process.stdout.write(`\r${features.length} restrictions`);
      if (batch.length < PAGE) break;
    }
  }
  // An empty answer (an error page) must not replace the file.
  if (features.length < 100) throw new Error(`Only ${features.length} restrictions: the FAA service did not answer as expected`);
  const out = {
    generated: new Date().toISOString().slice(0, 10),
    source: 'FAA, National Security UAS Flight Restrictions (14 CFR 99.7), ArcGIS open data',
    license: 'U.S. government data (FAA), public domain',
    fields: OUT_FIELDS,
    kinds: KINDS,
    scale: SCALE,
    features,
  };
  await mkdir(path.join(ROOT, 'public/data'), { recursive: true });
  const file = path.join(ROOT, 'public/data/drones.json');
  await writeFile(file, JSON.stringify(out));
  console.log(`\nWrote ${features.length} restrictions to ${path.relative(ROOT, file)}${skipped ? ` (${skipped} without a shape or limits skipped)` : ''}`);
}

if (isMain(import.meta.url)) main().catch((e) => {
  console.error(e);
  process.exit(1);
});
