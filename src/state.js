/**
 * Minimal observable store. Everything the UI filters on lives here so the
 * list, globe, timeline and URL stay in sync.
 */
const listeners = new Set();

export const YEAR_MIN = 1900;
export const YEAR_MAX = new Date().getUTCFullYear();

export const DEFAULT_LAYERS = {
  cases: true,
  official: true,
  bluebook: false,
  geipan: false,
  mufon: false,
  journals: false,
  nuforc: false,
  satellites: false,
  buildings: false, // OSM 3D buildings: off until asked for (MAP, the layer list, or ground view)
  launches: false,
  quakes: false,
  fireballs: false,
  airspace: false,
  drones: false,
  nuclear: false,
  bases: false,
  user: true,
};

// Cases the viewer starred, kept in this browser.
const STAR_KEY = 'gods-eye-uap:starred';
/** The saved stars as a Set of keys; a value that is not a list of keys (a damaged or hand-edited one) is no stars. */
export function parseStars(raw) {
  try {
    const list = JSON.parse(raw || '[]');
    return new Set(Array.isArray(list) ? list.filter((key) => typeof key === 'string') : []);
  } catch {
    return new Set();
  }
}
function loadStars() {
  try {
    return parseStars(localStorage.getItem(STAR_KEY));
  } catch {
    return new Set(); // storage itself is blocked
  }
}

export const state = {
  search: '',
  evidence: new Set(), // any-of
  status: new Set(), // any-of
  shape: new Set(), // any-of
  yearRange: null, // [from, to] or null for all
  sort: 'date-desc',
  layers: { ...DEFAULT_LAYERS },
  selected: null, // item key
  starred: loadStars(), // item keys
  starredOnly: false,
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function update(patch, reason = 'update') {
  Object.assign(state, patch);
  for (const fn of listeners) fn(state, reason);
}

export function toggleIn(setName, value) {
  const set = new Set(state[setName]);
  set.has(value) ? set.delete(value) : set.add(value);
  update({ [setName]: set }, setName);
}

export function setLayer(name, on) {
  update({ layers: { ...state.layers, [name]: on } }, 'layers');
}

export function inYearRange(year) {
  if (!state.yearRange || year == null) return true;
  const [a, b] = state.yearRange;
  const y = Math.max(YEAR_MIN, year);
  return y >= a && y <= b;
}

/** Any filter narrowing the records (search, year range, evidence, shape, status, starred)? */
export const filtersActive = () =>
  Boolean(state.search || state.yearRange || state.evidence.size || state.shape.size || state.status.size || state.starredOnly);

/** Clear every filter at once. */
export function resetFilters() {
  update({ search: '', yearRange: null, evidence: new Set(), shape: new Set(), status: new Set(), starredOnly: false }, 'reset');
}

/** Star or unstar a record (remembered in this browser). */
export function toggleStar(key) {
  const starred = new Set(state.starred);
  starred.has(key) ? starred.delete(key) : starred.add(key);
  try {
    localStorage.setItem(STAR_KEY, JSON.stringify([...starred]));
  } catch {}
  update({ starred }, 'starred');
}
