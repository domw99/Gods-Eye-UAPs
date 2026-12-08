import { CASES } from './cases/index.js';
import { shapeClasses } from './taxonomy.js';

/**
 * Normalise curated cases, official releases and the user's own log into one
 * "item" shape for the list, globe and timeline.
 */
const OFFICIAL_STATUS = { unresolved: 'unresolved', resolved: 'explained', unknown: 'unassessed' };

export function caseToItem(c) {
  const date = new Date(c.date);
  return {
    key: `case:${c.id}`,
    kind: 'case',
    id: c.id,
    title: c.title,
    date,
    year: date.getUTCFullYear(),
    lat: c.lat,
    lon: c.lon,
    precision: c.precision,
    radiusKm: null,
    status: c.status,
    evidence: c.evidence,
    place: c.place,
    country: c.country,
    category: c.category,
    hasTrack: (c.tracks || []).length > 0,
    shapes: shapeClasses(c.shape),
    search: [c.title, c.place, c.country, c.summary, c.shape, c.category, c.status, ...(c.evidence || [])]
      .join(' ')
      .toLowerCase(),
    ref: c,
  };
}

export function officialToItem(o) {
  const date = new Date(`${o.dateTaken || `${o.year || 2000}-01-01`}T12:00:00Z`);
  const evidence = ['official-document'];
  if (o.type === 'video') evidence.push('video');
  if (o.type === 'image') evidence.push('photo');
  if (/infrared|sensor/i.test(o.description)) evidence.push('sensor-data');
  if (/audio/i.test(o.title)) evidence.push('audio');
  if (/law enforcement|police|officer/i.test(o.description)) evidence.push('police-witness');
  return {
    shapes: shapeClasses(`${o.title} ${o.description || ''}`),
    key: `official:${o.dvidsId}`,
    kind: 'official',
    id: o.dvidsId,
    title: o.title,
    date,
    year: o.year || date.getUTCFullYear(),
    lat: o.location?.lat ?? null,
    lon: o.location?.lon ?? null,
    precision: o.location?.precision || null,
    radiusKm: o.location?.radiusKm || null,
    status: OFFICIAL_STATUS[o.status] || 'unassessed',
    evidence,
    place: o.location?.name || 'Location not released',
    country: o.countryCode || '',
    category: 'photo-video',
    hasTrack: false,
    search: [o.title, o.releaseId, o.agency, o.location?.name, o.description].join(' ').toLowerCase(),
    ref: o,
  };
}

/**
 * Is this stored log entry one the app could have written? An entry with no date or id (an older or
 * hand-edited log) would put NaN in the years bar and stop the app from starting, so it is left out.
 */
// The optional text a log entry may carry; the dossier and the search call string methods on them.
const TEXT_FIELDS = ['title', 'place', 'shape', 'description', 'duration', 'media'];
export function isLogEntry(u) {
  return Boolean(
    u && typeof u === 'object' && typeof u.id === 'string' && typeof u.date === 'string' && !Number.isNaN(Date.parse(u.date)) &&
      Number.isFinite(u.lat) && Number.isFinite(u.lon) && Math.abs(u.lat) <= 90 && Math.abs(u.lon) <= 180 &&
      // A field that is not text (hand-edited storage, an imported file) would stop the app when the entry is opened.
      TEXT_FIELDS.every((k) => u[k] == null || typeof u[k] === 'string') &&
      (u.witnesses == null || typeof u.witnesses === 'string' || Number.isFinite(u.witnesses)),
  );
}

/**
 * The log as it should be saved: what the browser holds now (another tab may have added or deleted entries since this one loaded),
 * plus the entries this tab could not store (`unsavedIds`), which are in no one's copy but this tab's memory.
 */
export function currentLog(stored, memory, unsavedIds) {
  const have = new Set(stored.map((u) => u.id));
  return [...stored, ...memory.filter((u) => unsavedIds.has(u.id) && !have.has(u.id))];
}

export function userToItem(u) {
  const date = new Date(u.date);
  return {
    key: `user:${u.id}`,
    kind: 'user',
    id: u.id,
    title: u.title || 'My sighting',
    date,
    year: date.getUTCFullYear(),
    lat: u.lat,
    lon: u.lon,
    precision: 'site',
    radiusKm: null,
    status: 'unassessed',
    evidence: u.media ? ['photo'] : [],
    place: u.place || `${u.lat.toFixed(3)}, ${u.lon.toFixed(3)}`,
    country: '',
    category: 'close-encounter',
    hasTrack: false,
    shapes: shapeClasses(`${u.shape || ''} ${u.title || ''}`),
    search: [u.title, u.place, u.shape, u.description].join(' ').toLowerCase(),
    ref: u,
  };
}

export const CASE_ITEMS = CASES.map(caseToItem);

export async function loadOfficial(base) {
  const res = await fetch(`${base}data/official-uap-media.json`);
  if (!res.ok) throw new Error(`official catalogue ${res.status}`);
  const data = await res.json();
  return { meta: data, items: data.items.map(officialToItem) };
}
