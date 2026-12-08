/**
 * Strong earthquakes near a case around its date, from the USGS earthquake
 * catalogue (FDSN event web service: no key, open to browsers). A strong quake
 * is sometimes reported with booms, a shaking ground or lights in the sky, so
 * the dossier lists the ones close in place and time as context. A quake on the
 * same day is never an explanation by itself.
 */
import { fetchWithTimeout } from '../util/net.js';
import { haversineKm, bearingDeg } from '../util/geo.js';
import { parseQuakes } from './quakes.js';

export const QUAKE_QUERY = 'https://earthquake.usgs.gov/fdsnws/event/1/query';
/** How far from the case to look (km): about as far as a strong quake is felt or heard of the same day. */
export const QUAKE_RADIUS_KM = 300;
/** A case known only to the region may be a long way from its marker, so the search reaches further. */
export const REGION_RADIUS_KM = 500;
/** Smaller quakes are rarely felt widely, and are missing from the old catalogue anyway. */
export const QUAKE_MIN_MAG = 4;
/** Days searched on each side of the case; wider when its time of day is not known. */
export const QUAKE_DAYS = 2;
export const QUAKE_DAYS_APPROX = 3;
/** The instrumental record begins about 1900; earlier entries are a scattered handful (one M4+ in all of 1850). */
export const QUAKES_FROM = 1900;
/** Before about 1970 the catalogue is thin outside the United States: few stations recorded the smaller quakes. */
export const QUAKES_THIN_BEFORE = 1970;
/** The most the service is asked for; a window this small around one place rarely comes near it. */
export const QUAKE_LIMIT = 100;

const DAY = 86400e3;
const HOUR = 3600e3;

/** Is there a catalogue to search for this moment (from 1900 to now)? */
export function quakesCover(when, now = Date.now()) {
  const t = new Date(when).getTime();
  return Number.isFinite(t) && new Date(t).getUTCFullYear() >= QUAKES_FROM && t <= now;
}

/** Is the catalogue thin at this moment, so a missing quake proves little? */
export const quakesThin = (when) => new Date(when).getUTCFullYear() < QUAKES_THIN_BEFORE;

/**
 * The search for a case: from `days` before it starts to `days` after it ends
 * (a case can run over several hours or nights), and how far from it.
 * Returns { start, end, days, radiusKm } with times in ms, the end never later than the next whole hour: a recent
 * case's search stays the same for the hour, so its answer is found again when the case is reopened.
 */
export function quakeWindow(when, { end = null, timeApprox = false, precision = null, now = Date.now() } = {}) {
  const from = new Date(when).getTime();
  if (!Number.isFinite(from)) return null;
  const until = end ? new Date(end).getTime() : NaN;
  const last = Number.isFinite(until) && until > from ? until : from;
  const days = timeApprox ? QUAKE_DAYS_APPROX : QUAKE_DAYS;
  return {
    start: from - days * DAY,
    end: Math.min(last + days * DAY, Math.ceil(now / HOUR) * HOUR),
    days,
    radiusKm: precision === 'region' ? REGION_RADIUS_KM : QUAKE_RADIUS_KM,
  };
}

/** The service's time format: UTC, to the second, without the zone letter. */
const fdsnTime = (ms) => new Date(ms).toISOString().slice(0, 19);

/** The query for quakes of at least `minMag` within the window around a place, strongest first. */
export function quakeQueryUrl(lat, lon, win, minMag = QUAKE_MIN_MAG) {
  const q = new URLSearchParams({
    format: 'geojson',
    starttime: fdsnTime(win.start),
    endtime: fdsnTime(win.end),
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    maxradiuskm: String(win.radiusKm),
    minmagnitude: String(minMag),
    eventtype: 'earthquake', // not quarry blasts or explosions, which the catalogue also holds
    // Strongest first: in an aftershock sequence more than the limit can fall in the window, and the strong ones
    // must not be the ones cut. The rows are then put in time order around the case.
    orderby: 'magnitude',
    limit: String(QUAKE_LIMIT),
  });
  return `${QUAKE_QUERY}?${q}`;
}

/**
 * The answer as rows measured from the case: each quake plus km, bearing (from
 * the case to the quake) and gapMs (negative when it came first). Closest in
 * time first; of two at the same time, the stronger first. Rows outside the
 * radius (the service measures a little differently) are dropped.
 */
export function quakesNear(geojson, lat, lon, when, radiusKm = QUAKE_RADIUS_KM) {
  const at = new Date(when).getTime();
  return parseQuakes(geojson)
    .map((q) => ({
      ...q,
      url: q.url || (/^[a-z0-9]+$/i.test(q.id || '') ? `https://earthquake.usgs.gov/earthquakes/eventpage/${q.id}` : null),
      km: haversineKm(lat, lon, q.lat, q.lon),
      bearing: bearingDeg(lat, lon, q.lat, q.lon),
      gapMs: q.time - at,
    }))
    .filter((q) => q.km <= radiusKm + 1)
    .sort((a, b) => Math.abs(a.gapMs) - Math.abs(b.gapMs) || (b.mag ?? -9) - (a.mag ?? -9));
}

const answers = new Map();
/** The answer to a query asked before in this visit, if any (so a case opened again needs no new request). */
export const cachedQuakes = (url) => answers.get(url) || null;

/** Ask the USGS for the quakes in a window around a place. Throws when the service cannot be reached. */
export async function loadQuakesNear(lat, lon, win, fetchImpl = fetchWithTimeout) {
  const url = quakeQueryUrl(lat, lon, win);
  if (answers.has(url)) return answers.get(url);
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const json = await res.json();
  answers.set(url, json);
  return json;
}
