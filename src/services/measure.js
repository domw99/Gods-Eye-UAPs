/**
 * The sums behind the measuring tool: how far apart two places are and in what
 * direction, and what an angle in the sky means at that distance: how high the
 * object was if it stood over the second place, and how wide.
 *
 * A witness can say "a hand's width above the trees" and "as wide as the
 * Moon"; without a distance that gives neither height nor size. This shows how
 * much both depend on the distance.
 */
import { haversineKm, bearingDeg } from '../util/geo.js';

const EARTH_KM = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;

/** Distance in km and the direction each way (degrees from true north) between two places; no direction when they are the same. */
export function measure(a, b) {
  const km = haversineKm(a.lat, a.lon, b.lat, b.lon);
  const same = km < 1e-4;
  return {
    km,
    bearing: same ? null : bearingDeg(a.lat, a.lon, b.lat, b.lon),
    back: same ? null : bearingDeg(b.lat, b.lon, a.lat, a.lon),
  };
}

/**
 * Height in km over a place `km` away for something seen `elevation` degrees above the level horizon, on a round
 * Earth with both places at the same height (bending of light by the air is left out: it matters only within a
 * degree or so of the horizon). Null when no height fits: straight up, or a line of sight that never crosses it.
 */
export function heightAt(km, elevation) {
  if (!(km > 0) || !(elevation >= 0) || elevation >= 90) return null;
  const turn = km / EARTH_KM;
  const e = rad(elevation);
  if (e + turn >= Math.PI / 2 - 1e-6) return null;
  return EARTH_KM * (Math.cos(e) / Math.cos(e + turn) - 1);
}

/** Straight-line distance in km from the eye to that object. */
export function slantKm(km, elevation) {
  const h = heightAt(km, elevation);
  if (h == null) return null;
  const r = EARTH_KM + h;
  return Math.sqrt(EARTH_KM ** 2 + r ** 2 - 2 * EARTH_KM * r * Math.cos(km / EARTH_KM));
}

/** Width in km of something that looks `width` degrees across at that distance. */
export function widthAt(km, elevation, width) {
  const d = slantKm(km, elevation);
  if (d == null || !(width > 0) || width > 90) return null;
  return 2 * d * Math.tan(rad(width) / 2);
}
