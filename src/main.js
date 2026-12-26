import * as Cesium from 'cesium';
import { createViewer, createPhotoreal, saveGoogleKey, storedGoogleKey, hasEnvGoogleKey, hasIonToken, loadStarSky } from './app/viewer.js';
import { createEffects, MODE_LABELS } from './app/effects.js';
import { createRenderLoop, deviceProfile, lessMotion } from './app/quality.js';
import { createInstall, installSteps } from './app/install.js';
import { keepFieldAboveKeyboard } from './app/keyboard.js';
import { watchContextLoss, showContextLost } from './app/glloss.js';
import { LANGUAGES, initLanguage, setLanguage, language, onLanguageChange, t, plural, locale, upper } from './i18n/index.js';
import { fmtDate } from './util/when.js';
import { state, subscribe, update, setLayer, inYearRange, YEAR_MIN, YEAR_MAX } from './state.js';
import { CASES } from './data/cases/index.js';
import { CASE_ITEMS, loadOfficial, userToItem, isLogEntry, currentLog } from './data/items.js';
import { onThisDay } from './data/onthisday.js';
import { createItemLayer } from './layers/items.js';
import { createTrackLayer } from './layers/tracks.js';
import { createPointLayer, townJitter } from './layers/points.js';
import { createSatelliteLayer } from './layers/satellites.js';
import { createBuildingLayer } from './layers/buildings.js';
import { createLaunchLayer, relativeTime } from './layers/launches.js';
import { createAirspaceLayer } from './layers/airspace.js';
import { loadAirspace, areasAt, AIRSPACE_TYPES, formatFt } from './services/airspace.js';
import { createDroneLayer } from './layers/drones.js';
import { loadDrones, restrictionsAt, nearestRestriction, DRONE_KINDS } from './services/drones.js';
import { launchesAroundNow, launchesNear, RateLimitError } from './services/launches.js';
import { renderLayers, renderFilters, renderActiveFilters, renderList, bindList, markSelected, sortedItems } from './ui/list.js';
import { listRecord, listCsv, listGeoJson, describeFilters, exportName } from './data/listexport.js';
import { createTimeline, countByYear } from './ui/timeline.js';
import {
  renderCase, renderOfficial, renderBlueBook, renderNuforc, renderUser, renderSatellite,
  renderSkyCheck, renderPasses, redrawDossier, closeDossier, bindDossierActions, showOcr, renderLaunchPad, renderQuake, renderFireball, renderSite, siteLine, fireballEnergy, renderAirspace, renderDroneZone, renderMufon, showMufonText, renderGeipan, renderNearby,
} from './ui/dossier.js';
import { loadMufon, issueDate, pageNumber } from './services/mufon.js';
import { loadQuakes, quakeSize, quakeColor } from './services/quakes.js';
import { loadGeipan, classInfo, geipanDate, fold, CLASS_COLORS, GEIPAN_COLOR } from './services/geipan.js';
import { loadJournals, JOURNALS_COLOR, SERIES_SHORT } from './services/journals.js';
import { searchJournals, searchGovFiles, govMeta, govPages } from './services/textsearch.js';
import { snapshotGlobe, drawCard, cardBlob, shareCardNatively, downloadBlob } from './ui/sharecard.js';
import { shareLink, decodeHashPart, parseNearHash, parseView, embedUrl, embedSnippet, withoutEmbed } from './app/links.js';
import { parseCoordinates, formatCoordinates } from './app/coords.js';
import { createMeasure } from './ui/measure.js';
import { toMgrs } from './util/mgrs.js';
import { createZoomOut, LEVEL_FROM } from './app/zoom.js';
import { createFlycam } from './app/flycam.js';
import { createBasemap, BASEMAPS } from './app/basemap.js';
import { dropCaches } from './util/storage.js';
import { openStats, openJournalSearch, openGovFiles, openAbout, openLogForm, openLightbox, openMapSettings, openExplain, openCompare, openInstallHelp, openShare, backModal, dialogHistoryPop } from './ui/modals.js';
import { skyAt, sunAltitude, nightDim } from './services/sky.js';
import { weatherAt } from './services/weather.js';
import { searchPlaces } from './services/places.js';
import { loadKp, kpThirds, auroraChance } from './services/geomagnetic.js';
import { loadAirfields, nearestAirfields } from './services/airfields.js';
import { loadFireballs, fireballRows, fireballsNear, fireballSize, fireballsCover, SIGHT_KM } from './services/fireballs.js';
import { loadSites, siteRows, siteInYears } from './services/sites.js';
import { rankCandidates, describeChecks, confidenceLabel, HEIGHTS, MOTIONS } from './services/explain.js';
import { createStory } from './ui/story.js';
import { toast, esc, html, mount } from './util/dom.js';
import { formatDMS, haversineKm, bearingDeg } from './util/geo.js';
import { shapeClasses, evidenceScore, STATUS, EVIDENCE } from './data/taxonomy.js';
import { RELEASE } from './config.js';

const BASE = import.meta.env.BASE_URL;

/**
 * A screen most visits never open, loaded the first time it is asked for rather than with the app
 * (the Space & Moon dialog, the Moon map). Says so if it cannot be fetched (offline before it was ever opened).
 */
function lazyScreen(load, name) {
  let pending = null;
  return () =>
    (pending ||= load().catch((error) => {
      pending = null;
      console.warn(error);
      toast(t('Could not load {file}', { file: t(name) }));
      throw error;
    }));
}
const loadSpace = lazyScreen(() => import('./ui/space.js'), 'Space & Moon');
const loadMoon = lazyScreen(() => import('./ui/moonview.js'), 'Moon');
// The Moon map's controls; until it has been loaded it is not open, and there is nothing to close or restyle.
let moonUi = null;
// Asked for and still being fetched: the Moon counts as showing (U again, EARTH or Back leaves it), and opens when it arrives
// only if no one has left it meanwhile.
let moonLoading = false;
const isMoonOpen = () => moonLoading || (moonUi?.isMoonOpen() ?? false);
const moonGlobe = () => moonUi?.moonGlobe() ?? null;
const setMoonMode = (mode) => moonUi?.setMoonMode(mode);
const setMoonLighting = (mode) => moonUi?.setMoonLighting(mode);
let cancelMoonLoad = null;
function closeMoon(options) {
  if (moonLoading) return void cancelMoonLoad?.(options);
  moonUi?.closeMoon(options);
}
function openMoon(options) {
  if (moonUi) return Promise.resolve(moonUi.openMoon(options));
  if (moonLoading) return Promise.resolve(); // already on its way (a second U or MOON)
  moonLoading = true;
  let cancelled = null;
  cancelMoonLoad = (closeOptions = {}) => {
    cancelled = closeOptions;
    moonLoading = false;
    markWorld();
  };
  return loadMoon()
    .finally(() => {
      moonLoading = false;
      cancelMoonLoad = null;
    })
    .then((m) => {
      moonUi = m;
      // Left before it arrived: close as the Moon itself would have (onClose puts the Earth and the address back).
      if (cancelled) return void options.onClose?.({ silent: Boolean(cancelled.silent) });
      const opened = m.openMoon(options); // open from here on (the globe itself follows)
      markWorld();
      return opened;
    });
}
// ?embed=1: shown inside another page (an <iframe>), with the globe and the case file and a way out to the full app.
const EMBED = new URLSearchParams(location.search).get('embed') === '1';
document.body.classList.toggle('embed', EMBED);
const LOG_KEY = 'gods-eye-uap:log';
const GROUP_KEY = 'gods-eye-uap:group';

/* ── Boot ──────────────────────────────────────────────── */
await initLanguage(); // the saved language, else the browser's, before anything is drawn
const loadingStep = (text, pct) => {
  document.getElementById('loading-step').textContent = text;
  document.getElementById('loading-fill').style.width = `${pct}%`;
  document.getElementById('loading').setAttribute('aria-valuenow', String(pct));
};
loadingStep(t('STARTING GLOBE…'), 25);
// The catalogue downloads while the globe starts.
const officialPromise = loadOfficial(BASE).catch((e) => e);
const viewer = await createViewer(document.getElementById('globe')).catch((error) => {
  // Without WebGL there is no globe: say so, instead of leaving the loading ring turning for ever.
  const step = document.getElementById('loading-step');
  if (step) step.textContent = t('The globe needs WebGL, which this browser or device has turned off or does not support. Try another browser, or turn on hardware acceleration.');
  document.getElementById('loading')?.setAttribute('role', 'alert');
  document.querySelector('#loading .loading-ring')?.remove();
  throw error;
});
const render = createRenderLoop(viewer);
watchContextLoss(viewer.scene.canvas, () => showContextLost());
// For visitors who ask for less motion, camera flights become cuts
// (flyToBoundingSphere goes through flyTo too).
{
  const flyTo = viewer.camera.flyTo.bind(viewer.camera);
  viewer.camera.flyTo = (options) => flyTo(lessMotion() ? { ...options, duration: 0 } : options);
}
const basemap = createBasemap(viewer, { onChange: () => render.request() }); // map style and place names
const effects = createEffects(viewer);
const itemLayer = createItemLayer(viewer);
const trackLayer = createTrackLayer(viewer);
const bluebookLayer = createPointLayer(viewer, { name: 'bluebook', color: '#ffb547', size: 18 });
const mufonLayer = createPointLayer(viewer, { name: 'mufon', color: '#b58cff', size: 17 });
const journalsLayer = createPointLayer(viewer, { name: 'journals', color: JOURNALS_COLOR, size: 18 });
const geipanLayer = createPointLayer(viewer, { name: 'geipan', color: GEIPAN_COLOR, size: 18, alpha: 0.95 });
const quakeLayer = createPointLayer(viewer, { name: 'quakes', color: '#e6c37a', size: 16, alpha: 0.92, near: 1.35, far: 0.7 });
const fireballLayer = createPointLayer(viewer, { name: 'fireballs', color: '#fff3b0', size: 16, alpha: 0.95, near: 1.35, far: 0.7 });
// Context, not records: the nuclear sites and military bases many famous cases happened near.
const siteLayers = {
  nuclear: createPointLayer(viewer, { name: 'nuclear', color: '#5cffa1', size: 15, alpha: 0.92, near: 1.35, far: 0.6 }),
  bases: createPointLayer(viewer, { name: 'bases', color: '#c9d16a', size: 13, alpha: 0.88, near: 1.35, far: 0.55 }),
};
const siteRowsBy = { nuclear: [], bases: [] }; // filled the first time each layer is shown
const sitesLoading = {}; // the request in flight per layer, so toggling quickly asks once
const nuforcLayer = createPointLayer(viewer, { name: 'nuforc', color: '#ff7a45', size: 8, alpha: 0.5, near: 1.4, far: 0.8, underneath: true });
const satLayer = createSatelliteLayer(viewer, (msg) => renderLayersNow({ satellites: msg.replace(/ \(CelesTrak, live\)/, '') }));
const buildingLayer = createBuildingLayer(viewer, { onStatus: (s) => renderLayersNow({ buildings: s }) });
const photoreal = createPhotoreal(viewer, { onChange: ({ active }) => buildingLayer.suspend(active) });
const launchLayer = createLaunchLayer(viewer);
const airspaceLayer = createAirspaceLayer(viewer);
const droneLayer = createDroneLayer(viewer);
const story = createStory({ viewer, trackLayer });
// Things that animate without moving the camera keep frames coming while they run.
render.pulseWhile(() => effects.mode !== 'normal' && !lessMotion(), 66); // sensor grain, ~15 fps, at full sharpness
render.keepAliveWhile(() => story.active);
render.keepAliveWhile(() => itemLayer.animating); // selection ping
window.addEventListener('resize', () => render.request());
keepFieldAboveKeyboard();

let officialMeta = null;
let officialItems = [];
let officialById = new Map();
let userItems = loadUserLog().map(userToItem);
let bluebook = null; // { meta, records }
let nuforc = null;
let mufon = null; // { issues, records, byIssueId, cases, chapters }
let shareImage = ''; // the card last shown in the share dialog, released when the next is made
let geipan = null; // { meta, records, byId }
let journals = null; // { series, issues, records, byIssueId, cases }
const layerCounts = { cases: CASE_ITEMS.length, official: '…', bluebook: '10k', geipan: '2.8k', mufon: '2.5k', journals: '2.5k', nuforc: '80k', satellites: 'live', launches: 'live', quakes: 'live', fireballs: '0.9k', airspace: '1.5k', drones: '2.3k', nuclear: '0.5k', bases: '5.7k', buildings: 'zoom in', user: userItems.length };

loadingStep(t('LOADING CASE FILES…'), 45);
try {
  const o = await officialPromise;
  if (o instanceof Error) throw o;
  officialMeta = o.meta;
  officialItems = o.items;
  officialById = new Map(o.meta.items.map((i) => [i.dvidsId, i]));
  layerCounts.official = officialItems.length;
} catch (e) {
  console.warn(e);
  toast('Official footage catalogue unavailable');
}

const allItems = () => [...CASE_ITEMS, ...officialItems, ...userItems];
itemLayer.setItems(allItems());
buildingLayer.show = state.layers.buildings;
if (photoreal.configured)
  photoreal.load().then((r) => {
    if (!r.ok && storedGoogleKey()) toast('Your Google key did not load 3D tiles — check Map settings');
  });

/* ── Filtering ─────────────────────────────────────────── */
function passesNonYear(it) {
  if (!state.layers[{ case: 'cases', official: 'official', user: 'user' }[it.kind]]) return false;
  if (state.starredOnly && !state.starred.has(it.key)) return false;
  if (state.search && !it.search.includes(state.search)) return false;
  if (state.evidence.size && !it.evidence.some((e) => state.evidence.has(e))) return false;
  if (state.shape.size && !it.shapes?.some((s) => state.shape.has(s))) return false;
  if (state.status.size) {
    const s = it.status === 'identified' ? 'identified' : it.status;
    if (!state.status.has(s)) return false;
  }
  return true;
}

/** Blue Book files are official documents with no per-file assessment. */
function bluebookPasses(r) {
  if (state.starredOnly) return false; // only cases and releases can be starred
  if (state.evidence.size && !state.evidence.has('official-document')) return false;
  if (state.status.size && !state.status.has('unassessed')) return false;
  if (state.shape.size) return false; // file names carry no shape
  if (state.search && !r.place.toLowerCase().includes(state.search) && !r.id.toLowerCase().includes(state.search)) return false;
  return inYearRange(r.year);
}

/** Places named in the MUFON journal and the research archives: civilian investigations with no per-report assessment or shape. */
function journalPagePasses(r) {
  if (state.starredOnly) return false;
  if (state.evidence.size) return false;
  if (state.status.size && !state.status.has('unassessed')) return false;
  if (state.shape.size) return false;
  if (state.search && !r.place.toLowerCase().includes(state.search) && !r.quote.toLowerCase().includes(state.search)) return false;
  return inYearRange(r.year);
}

/** GEIPAN files: official French documents, filtered by GEIPAN's own classification. */
let foldedSearch = ['', ''];
function geipanPasses(r) {
  if (state.starredOnly) return false;
  if (state.evidence.size && !state.evidence.has('official-document') && !(r.witnesses > 1 && state.evidence.has('multiple-witnesses'))) return false;
  if (state.status.size && !state.status.has(r.status)) return false;
  if (state.shape.size) return false; // the files carry no shape field
  if (state.search) {
    if (foldedSearch[0] !== state.search) foldedSearch = [state.search, fold(state.search)];
    if (!r.search.includes(foldedSearch[1])) return false;
  }
  return inYearRange(r.year);
}

const timeline = createTimeline({ onPlayToggle: toggleHistorySweep });

/* The years bar can be hidden (Y, or HIDE on the bar); a small tab brings it back. The choice is remembered. */
const TIMELINE_KEY = 'gods-eye-uap:timeline-hidden';
function setTimelineHidden(on) {
  document.body.classList.toggle('tl-hidden', on);
  try {
    localStorage.setItem(TIMELINE_KEY, on ? '1' : '0');
  } catch {}
  render.request();
}
try {
  if (localStorage.getItem(TIMELINE_KEY) === '1') document.body.classList.add('tl-hidden');
} catch {}
document.getElementById('tl-hide').addEventListener('click', () => setTimelineHidden(true));
document.getElementById('tl-show').addEventListener('click', () => setTimelineHidden(false));

/* ── Export the list as it stands (CSV for a spreadsheet, GeoJSON for a map) ── */
let listShown = [];
const exportBtn = document.getElementById('btn-export');
const exportRow = document.getElementById('export-row');
function describeExport() {
  if (exportRow.classList.contains('hidden')) return;
  document.getElementById('export-what').textContent = listShown.length
    ? plural(listShown.length, 'Download the {n} record shown, with the filters in force:', 'Download the {n} records shown, with the filters in force:')
    : t('No records match these filters.');
  for (const b of exportRow.querySelectorAll('[data-export]')) b.disabled = !listShown.length;
}
function setExportOpen(on) {
  exportRow.classList.toggle('hidden', !on);
  exportBtn.setAttribute('aria-expanded', String(on));
  describeExport();
}
exportBtn.addEventListener('click', () => setExportOpen(exportRow.classList.contains('hidden')));
exportRow.addEventListener('click', (e) => {
  const kind = e.target.closest('[data-export]')?.dataset.export;
  if (!kind || !listShown.length) return;
  const records = sortedItems(listShown).map((it) => listRecord(it));
  const blob =
    kind === 'csv'
      ? new Blob(['\uFEFF', listCsv(records)], { type: 'text/csv;charset=utf-8' }) // the mark tells Excel it is UTF-8 (titles have curly quotes)
      : new Blob([JSON.stringify(listGeoJson(records, { filters: describeFilters(state) }))], { type: 'application/geo+json' });
  downloadBlob(blob, exportName(kind));
});
for (const el of [exportBtn, exportRow])
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || exportRow.classList.contains('hidden')) return;
    e.stopPropagation(); // close this, not the case file beside it
    setExportOpen(false);
    exportBtn.focus();
  });

let nuforcShapeClasses = null;
function refresh() {
  const base = allItems().filter(passesNonYear);
  const visible = base.filter((it) => inYearRange(it.year));
  renderList(visible);
  listShown = visible;
  describeExport();
  itemLayer.setVisible(new Set(visible.map((i) => i.key)));
  timeline.setItems(base);
  // Point layers follow the same year/search filters.
  if (bluebook && state.layers.bluebook) {
    const n = bluebookLayer.filter((i) => bluebookPasses(bluebook.records[i]));
    layerCounts.bluebook = n.toLocaleString();
  }
  if (mufon && state.layers.mufon) {
    const n = mufonLayer.filter((i) => journalPagePasses(mufon.records[i]));
    layerCounts.mufon = n.toLocaleString();
  }
  if (journals && state.layers.journals) {
    const n = journalsLayer.filter((i) => journalPagePasses(journals.records[i]));
    layerCounts.journals = n.toLocaleString();
  }
  if (geipan && state.layers.geipan) {
    const n = geipanLayer.filter((i) => geipanPasses(geipan.records[i]));
    layerCounts.geipan = n.toLocaleString();
  }
  if (nuforc && state.layers.nuforc) {
    const evOk = !state.starredOnly && !state.evidence.size && (!state.status.size || state.status.has('unassessed'));
    nuforcShapeClasses ||= nuforc.shapes.map((s) => shapeClasses(s));
    const shapeOk = (i) => !state.shape.size || nuforcShapeClasses[nuforc.shape[i]].some((s) => state.shape.has(s));
    const n = nuforcLayer.filter((i) => evOk && shapeOk(i) && inYearRange(Math.floor(nuforc.date[i] / 10000)) && (!state.search || nuforc.places[nuforc.place[i]].toLowerCase().includes(state.search) || nuforc.shapes[nuforc.shape[i]] === state.search));
    layerCounts.nuforc = n.toLocaleString();
  }
  if (fireballRowsList.length && state.layers.fireballs) layerCounts.fireballs = fireballLayer.filter((i, year) => inYearRange(year)).toLocaleString();
  for (const layer of ['nuclear', 'bases']) if (siteRowsBy[layer].length && state.layers[layer]) layerCounts[layer] = filterSites(layer);
  layerCounts.user = userItems.length;
  renderLayersNow();
  renderActiveFilters();
  markSelected(state.selected, { scroll: false });
  render.request();
}

function renderLayersNow(extra = {}) {
  Object.assign(layerCounts, extra);
  renderLayers(layerCounts);
}

subscribe((s, reason) => {
  if (reason === 'layers') applyLayers();
  if (reason === 'reset') {
    document.getElementById('search').value = '';
    mount(document.getElementById('place-results'), html``);
    timeline.draw();
  }
  if (['search', 'evidence', 'status', 'shape', 'yearRange', 'sort', 'layers', 'reset', 'starred', 'starredOnly'].includes(reason)) {
    if (['evidence', 'status', 'shape', 'reset', 'starred', 'starredOnly'].includes(reason)) renderFilters();
    refresh();
  }
});

async function applyLayers() {
  const L = state.layers;
  bluebookLayer.show = L.bluebook;
  mufonLayer.show = L.mufon;
  journalsLayer.show = L.journals;
  geipanLayer.show = L.geipan;
  nuforcLayer.show = L.nuforc;
  satLayer.show = L.satellites;
  buildingLayer.show = L.buildings;
  launchLayer.show = L.launches;
  quakeLayer.show = L.quakes;
  if (L.quakes) ensureQuakes();
  fireballLayer.show = L.fireballs;
  if (L.fireballs) ensureFireballs();
  for (const layer of ['nuclear', 'bases']) {
    siteLayers[layer].show = L[layer];
    if (L[layer]) ensureSites(layer);
  }
  if (L.launches) ensureLaunches();
  airspaceLayer.show = L.airspace;
  if (L.airspace && !airspaceLayer.count) ensureAirspaceLayer();
  droneLayer.show = L.drones;
  if (L.drones && !droneLayer.count) ensureDroneLayer();
  // Each says so itself when it can't load; the others still load, and the counts still refresh.
  // The layers may be switched again while a file loads, so each step reads what is on now, not what was on at the start.
  const quiet = () => {};
  if (state.layers.bluebook && !bluebook) await ensureBlueBook().catch(quiet);
  if (state.layers.mufon && !mufon) await ensureMufon().catch(quiet);
  if (state.layers.journals && !journals) await ensureJournals().catch(quiet);
  if (state.layers.geipan && !geipan) await ensureGeipan().catch(quiet);
  if (state.layers.nuforc && !nuforc) await ensureNuforc().catch(quiet);
  const now = state.layers;
  timeline.setBlueBook(now.bluebook && bluebook ? countByYear(bluebook.records.map((r) => r.year)) : null);
  timeline.setMufon(now.mufon && mufon ? countByYear(mufon.records.map((r) => r.year)) : null);
  timeline.setJournals(now.journals && journals ? countByYear(journals.records.map((r) => r.year)) : null);
  timeline.setGeipan(now.geipan && geipan ? countByYear(geipan.records.map((r) => r.year)) : null);
  timeline.setNuforc(now.nuforc && nuforc ? countByYear(Array.from(nuforc.date, (d) => Math.floor(d / 10000))) : null);
  refresh();
}

/* ── Lazy data layers ──────────────────────────────────── */
async function ensureAirspaceLayer() {
  renderLayersNow({ airspace: 'loading…' });
  try {
    const { areas } = await loadAirspace(BASE);
    airspaceLayer.setAreas(areas);
    renderLayersNow({ airspace: areas.length.toLocaleString() });
  } catch (error) {
    console.warn(error);
    renderLayersNow({ airspace: 'offline' });
  }
}

let droneMeta = null; // { generated, source } once the restrictions are loaded
let droneLoading = null; // the load in flight: turning another layer on meanwhile must not build the zones twice
function ensureDroneLayer() {
  droneLoading ||= loadDroneLayer().finally(() => (droneLoading = null));
  return droneLoading;
}
async function loadDroneLayer() {
  renderLayersNow({ drones: 'loading…' });
  try {
    const { restrictions, ...meta } = await loadDrones(BASE);
    droneMeta = meta;
    droneLayer.setRestrictions(restrictions);
    renderLayersNow({ drones: restrictions.length.toLocaleString() });
  } catch (error) {
    console.warn(error);
    renderLayersNow({ drones: 'offline' });
  }
}

/** The FAA no-drone zones a case lies in (today's), the coastal stand-off band, and the nearest site when it is in none. */
async function dronesFor(c) {
  const { restrictions, generated } = await loadDrones(BASE);
  const hits = restrictionsAt(restrictions, c.lon, c.lat);
  const inside = hits.filter((r) => r.kind !== 2);
  return { inside, waters: hits.some((r) => r.kind === 2), nearest: inside.length ? null : nearestRestriction(restrictions, c.lon, c.lat, 25), generated };
}

/** Which military areas contain the case location or any track point (at its altitude)? */
async function airspaceFor(c) {
  const { areas } = await loadAirspace(BASE);
  const hits = new Map();
  for (const a of areasAt(areas, c.lon, c.lat)) hits.set(a.index, { area: a, why: 'location' });
  for (const t of c.tracks || [])
    for (const [lon, lat, altM] of t.points)
      for (const a of areasAt(areas, lon, lat, altM / 0.3048))
        if (!hits.has(a.index)) hits.set(a.index, { area: a, why: t.label });
  return [...hits.values()];
}

let fireballRowsList = [];
let fireballsLoading = null;
/** The bundled NASA fireballs: one request, no refresh (the file changes with a release). */
function ensureFireballs() {
  if (fireballRowsList.length) return Promise.resolve();
  fireballsLoading ||= (async () => {
    renderLayersNow({ fireballs: 'loading…' });
    try {
      fireballRowsList = fireballRows(await loadFireballs(BASE));
      const years = fireballRowsList.map((f) => new Date(f.time).getUTCFullYear());
      fireballLayer.setData(fireballRowsList, { lat: (f) => f.lat, lon: (f) => f.lon, year: (f, i) => years[i], size: (f) => fireballSize(f.impactKt) });
      renderLayersNow({ fireballs: fireballLayer.filter((i, year) => inYearRange(year)).toLocaleString() });
    } catch (e) {
      console.warn('[fireballs]', e);
      renderLayersNow({ fireballs: 'offline' });
      toast('Fireball record unavailable');
    } finally {
      fireballsLoading = null;
    }
  })();
  return fireballsLoading;
}

/** Show the sites that existed in the chosen years (a site with no dates always shows); the count shown, formatted. */
function filterSites(layer) {
  const rows = siteRowsBy[layer];
  const [y0, y1] = state.yearRange || [-Infinity, Infinity];
  return siteLayers[layer].filter((i) => siteInYears(rows[i], y0, y1)).toLocaleString();
}
/** The bundled nuclear sites or military bases (Wikidata): one request each, the first time the layer is shown. */
function ensureSites(layer) {
  if (siteRowsBy[layer].length) return Promise.resolve();
  sitesLoading[layer] ||= (async () => {
    renderLayersNow({ [layer]: 'loading…' });
    try {
      siteRowsBy[layer] = siteRows(await loadSites(layer, BASE));
      siteLayers[layer].setData(siteRowsBy[layer], { lat: (s) => s.lat, lon: (s) => s.lon, year: () => YEAR_MAX });
      renderLayersNow({ [layer]: filterSites(layer) });
    } catch (e) {
      console.warn(`[${layer}]`, e);
      renderLayersNow({ [layer]: 'offline' });
      if (layer === 'nuclear') toast('Nuclear sites unavailable');
      else toast('Military bases unavailable');
    } finally {
      delete sitesLoading[layer];
    }
  })();
  return sitesLoading[layer];
}

let quakeRows = [];
let quakesLoaded = 0;
let quakesLoading = null; // the request in flight, so toggling the layer quickly asks once
function ensureQuakes() {
  if (quakeRows.length && Date.now() - quakesLoaded < 10 * 60e3) return Promise.resolve();
  quakesLoading ||= (async () => {
    renderLayersNow({ quakes: 'loading…' });
    try {
      quakeRows = await loadQuakes();
      quakesLoaded = Date.now();
      quakeLayer.setData(quakeRows, { lat: (q) => q.lat, lon: (q) => q.lon, year: () => YEAR_MAX, size: (q) => quakeSize(q.mag), color: (q) => quakeColor(q.mag) });
      renderLayersNow({ quakes: quakeRows.length.toLocaleString() });
    } catch (error) {
      console.warn(error);
      renderLayersNow({ quakes: 'offline' });
      toast('Earthquake feed unavailable');
    } finally {
      quakesLoading = null;
    }
  })();
  return quakesLoading;
}

let launchesLoaded = 0;
async function ensureLaunches() {
  if (Date.now() - launchesLoaded < 30 * 60e3) return;
  launchesLoaded = Date.now();
  renderLayersNow({ launches: 'loading…' });
  try {
    launchLayer.setLaunches(await launchesAroundNow(14, 30));
    renderLayersNow({ launches: launchLayer.count });
  } catch (error) {
    launchesLoaded = Date.now() - 25 * 60e3; // retry in about five minutes, not on every toggle
    console.warn(error);
    renderLayersNow({ launches: 'offline' });
    toast(error instanceof RateLimitError ? 'Launch Library limit reached (about 15 look-ups an hour). Try again later.' : 'Launch Library unavailable');
  }
}

/** Files with a place on the map: the Blue Book and GEIPAN layers draw (and count) only these. */
const placedCount = (records) => records.reduce((n, r) => n + (r.lat != null), 0);

let bluebookPromise = null;
function ensureBlueBook() {
  bluebookPromise ||= (async () => {
    renderLayersNow({ bluebook: 'loading…' });
    const res = await fetch(`${BASE}data/bluebook.json`);
    if (!res.ok) throw new Error(`bluebook.json ${res.status}`); // a 404 page is not a JSON error
    const data = await res.json();
    const records = data.records.map(([id, lat, lon, prec, place]) => {
      const m = id.match(/^(\d{4})-(\d{1,2})?/);
      const naid = id.split('-')[2];
      return { id, lat, lon, prec, place, year: +m[1], month: m[2] ? +m[2] : null, naid };
    });
    bluebook = { meta: data, records, byId: new Map(records.map((r) => [r.id, r])) };
    bluebookLayer.setData(records, {
      lat: (r) => r.lat,
      lon: (r) => r.lon,
      year: (r) => r.year,
      jitter: (r, i, la, lo) => (r.prec === 3 ? [la, lo] : townJitter(r.id, la, lo, r.prec === 1 ? 25 : 2.5)),
    });
    layerCounts.bluebook = placedCount(records).toLocaleString();
    renderLayersNow(); // a case file loads this too, with no refresh after it to replace "loading…"
    return bluebook;
  })().catch((e) => {
    bluebookPromise = null;
    renderLayersNow({ bluebook: 'offline' }); // not "loading…" for good
    toast('Could not load Blue Book layer');
    throw e;
  });
  return bluebookPromise;
}

let mufonPromise = null;
function ensureMufon() {
  mufonPromise ||= (async () => {
    renderLayersNow({ mufon: 'loading…' });
    mufon = await loadMufon(BASE);
    mufonLayer.setData(mufon.records, {
      lat: (r) => r.lat,
      lon: (r) => r.lon,
      year: (r) => r.year,
      jitter: (r, i, la, lo) => townJitter(`m${i}`, la, lo, 2.5),
    });
    layerCounts.mufon = mufon.records.length.toLocaleString();
    renderLayersNow();
    return mufon;
  })().catch((e) => {
    mufonPromise = null;
    renderLayersNow({ mufon: 'offline' }); // not "loading…" for good
    toast('Could not load the MUFON files');
    throw e;
  });
  return mufonPromise;
}

let geipanPromise = null;
function ensureGeipan() {
  geipanPromise ||= (async () => {
    renderLayersNow({ geipan: 'loading…' });
    geipan = await loadGeipan(BASE);
    geipanLayer.setData(geipan.records, {
      lat: (r) => r.lat,
      lon: (r) => r.lon,
      year: (r) => r.year,
      color: (r) => CLASS_COLORS[r.cls] || GEIPAN_COLOR,
      // Many cases share a commune; department-level cases spread wider.
      jitter: (r, i, la, lo) => townJitter(`g${r.id}`, la, lo, r.prec === 1 ? 20 : 2),
    });
    layerCounts.geipan = placedCount(geipan.records).toLocaleString();
    renderLayersNow();
    return geipan;
  })().catch((e) => {
    geipanPromise = null;
    renderLayersNow({ geipan: 'offline' }); // not "loading…" for good
    toast('Could not load the GEIPAN files');
    throw e;
  });
  return geipanPromise;
}

/** GEIPAN files within 40 km and three days of a curated French case. */
async function geipanFor(c) {
  const g = await ensureGeipan();
  const t = Date.parse(c.date);
  const out = [];
  for (const r of g.records) {
    if (r.lat == null || !r.month || !r.day) continue;
    const rt = r.utc ? Date.parse(r.utc) : Date.UTC(r.year, r.month - 1, r.day, 12);
    if (Math.abs(rt - t) > 3 * 86400e3) continue;
    const distKm = haversineKm(c.lat, c.lon, r.lat, r.lon);
    if (distKm <= 40) out.push({ ...r, distKm });
  }
  return out.sort((a, b) => a.distKm - b.distKm).slice(0, 8);
}

/** Journal pages about a curated case, plus reports from nearby places in the years after it. */
async function mufonFor(c) {
  return pagesAbout(c, await ensureMufon());
}

function pagesAbout(c, m) {
  const found = m.cases[c.id];
  const hits = (found?.hits || []).map(([ii, leaf, quote]) => ({ is: m.issues[ii], leaf, quote }));
  const seen = new Set(hits.map((h) => `${h.is.id}/${h.leaf}`));
  const year = new Date(c.date).getUTCFullYear();
  const near = [];
  if (c.precision !== 'region')
    for (const r of m.records) {
      if (r.year < year || r.year > year + 3) continue;
      const d = haversineKm(c.lat, c.lon, r.lat, r.lon);
      const is = m.issues[r.issue];
      if (d <= 40 && !seen.has(`${is.id}/${r.leaf}`)) near.push({ is, leaf: r.leaf, place: r.place, quote: r.quote, distKm: d });
    }
  near.sort((a, b) => a.is.index - b.is.index);
  return { term: found?.term, total: found?.total || 0, hits, near: near.slice(0, 6), issues: m.issues.length };
}

let journalsPromise = null;
function ensureJournals() {
  journalsPromise ||= (async () => {
    renderLayersNow({ journals: 'loading…' });
    journals = await loadJournals(BASE);
    journalsLayer.setData(journals.records, {
      lat: (r) => r.lat,
      lon: (r) => r.lon,
      year: (r) => r.year,
      jitter: (r, i, la, lo) => townJitter(`j${i}`, la, lo, 2.5),
    });
    layerCounts.journals = journals.records.length.toLocaleString();
    renderLayersNow();
    return journals;
  })().catch((e) => {
    journalsPromise = null;
    renderLayersNow({ journals: 'offline' }); // not "loading…" for good
    toast('Could not load the research archives');
    throw e;
  });
  return journalsPromise;
}

/** Research-archive pages about a curated case, plus nearby reports in the years after it. */
async function journalsFor(c) {
  const j = await ensureJournals();
  return pagesAbout(c, j);
}

let nuforcPromise = null;
function ensureNuforc() {
  nuforcPromise ||= (async () => {
    renderLayersNow({ nuforc: 'loading…' });
    const res = await fetch(`${BASE}data/nuforc.json`);
    if (!res.ok) throw new Error(`nuforc.json ${res.status}`);
    nuforc = await res.json();
    nuforcLayer.setData(nuforc.lat, {
      lat: (_, i) => nuforc.lat[i],
      lon: (_, i) => nuforc.lon[i],
      year: (_, i) => Math.floor(nuforc.date[i] / 10000),
      jitter: (_, i, la, lo) => townJitter(String(i), la, lo, 4),
    });
    layerCounts.nuforc = nuforc.lat.length.toLocaleString();
    renderLayersNow();
    return nuforc;
  })().catch((e) => {
    nuforcPromise = null;
    renderLayersNow({ nuforc: 'offline' }); // not "loading…" for good
    toast('Could not load civilian reports');
    throw e;
  });
  return nuforcPromise;
}

async function bluebookNear(c, radiusKm) {
  const bb = await ensureBlueBook();
  const d = new Date(c.date);
  const ym = d.getUTCFullYear() * 12 + d.getUTCMonth();
  const linked = new Set(c.bluebook || []);
  const out = [];
  for (const r of bb.records) {
    if (linked.has(r.id)) {
      out.push({ ...r, distKm: r.lat != null ? haversineKm(c.lat, c.lon, r.lat, r.lon) : null, linked: true });
      continue;
    }
    if (r.lat == null || !r.month || r.prec < 2) continue;
    if (Math.abs(r.year * 12 + (r.month - 1) - ym) > 1) continue;
    const dist = haversineKm(c.lat, c.lon, r.lat, r.lon);
    if (dist <= radiusKm) out.push({ ...r, distKm: dist });
  }
  return out.sort((a, b) => (b.linked ? 1 : 0) - (a.linked ? 1 : 0) || a.distKm - b.distKm).slice(0, 20);
}

/* ── Day and night at the moment of a case ─────────────── */
// With a case open, the globe is lit by the sun at that moment: the day/night
// line shows from high up, and close up the ground dims to dusk or night.
let sceneMoment = null; // { lat, lon, approx } while a record's time drives the lighting

// City lights on the night side while the globe is lit for a moment (NASA Black
// Marble, public domain). Loaded the first time it is needed.
let nightLights = null;
function showNightLights(on) {
  if (on && !nightLights) {
    nightLights = viewer.imageryLayers.addImageryProvider(
      new Cesium.UrlTemplateImageryProvider({
        url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',
        maximumLevel: 8,
        credit: 'City lights: NASA Earth Observatory Black Marble (VIIRS 2016)',
      }),
    );
    basemap.keepNamesOnTop();
    nightLights.dayAlpha = 0;
    nightLights.nightAlpha = 1;
    nightLights.brightness = 2.2; // moonlit coastlines, cities that glow
    nightLights.contrast = 1.3;
    nightLights.gamma = 1.35;
  }
  if (nightLights) nightLights.show = on;
}

function setSceneMoment(rec) {
  if (!rec || rec.lat == null || !rec.date) {
    sceneMoment = null;
    if (!trackLayer.current) viewer.clock.currentTime = Cesium.JulianDate.now();
  } else {
    sceneMoment = { lat: rec.lat, lon: rec.lon, approx: Boolean(rec.approx), dim: 1 };
    if (!trackLayer.current) viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date(rec.date));
  }
  applyLighting();
}

/* Lighting, chosen in the Map panel (or D): AUTO lights an open case by the
   sun at its moment and leaves the globe flat otherwise; DAY keeps the view
   in daylight; NIGHT turns the side you look at to night, with city lights;
   OFF never shades, and is where a first visit starts: an evenly lit globe reads best. */
const LIGHT_MODES = { auto: 'Auto (case time)', day: 'Day', night: 'Night', off: 'Off' };
const LIGHT_KEY = 'gods-eye-uap:lighting';
let lightMode = (() => {
  try {
    const m = localStorage.getItem(LIGHT_KEY);
    return Object.hasOwn(LIGHT_MODES, m) ? m : 'off';
  } catch {
    return 'off';
  }
})();
const sunLight = viewer.scene.light;
const viewLight = new Cesium.DirectionalLight({ direction: new Cesium.Cartesian3(1, 0, 0) });
const NIGHT_DIM = 0.4; // how dark the ground gets close in, in night mode
let lighting = null; // { mode, dim } while the globe is shaded

function applyLighting() {
  const globe = viewer.scene.globe;
  const imagery = viewer.imageryLayers.get(0);
  const mode = lightMode === 'auto' ? (sceneMoment ? 'moment' : 'off') : lightMode;
  viewer.scene.light = mode === 'day' || mode === 'night' ? viewLight : sunLight;
  globe.enableLighting = mode !== 'off';
  showNightLights(mode === 'moment' || mode === 'night');
  if (mode === 'off') {
    lighting = null;
    if (imagery) imagery.brightness = 1;
  } else {
    lighting = { mode, dim: mode === 'night' ? NIGHT_DIM : 1 };
    // From high up, Cesium shades the night side (the terminator shows from
    // 1,500 km). Closer in, the ground is dimmed gently instead, so a night
    // view still reads; the two hand over between 1,500 and 4,000 km.
    // Cesium measures these fade distances from the Earth's centre.
    globe.lightingFadeOutDistance = EARTH_RADIUS + LIGHT_NEAR;
    globe.lightingFadeInDistance = EARTH_RADIUS + LIGHT_FAR;
    if (mode === 'moment') updateNightDim();
  }
  document.body.dataset.lighting = lightMode;
  for (const b of document.querySelectorAll('#light-switch [data-light]')) b.setAttribute('aria-checked', String(b.dataset.light === lightMode));
  render.request();
}

function setLighting(mode) {
  if (!Object.hasOwn(LIGHT_MODES, mode)) return;
  lightMode = mode;
  try {
    localStorage.setItem(LIGHT_KEY, mode);
  } catch {}
  applyLighting();
  setMoonLighting(mode); // the switch lights whichever world is showing
}
document.getElementById('light-switch').addEventListener('click', (e) => {
  const b = e.target.closest('[data-light]');
  if (b) setLighting(b.dataset.light);
});
const nextLighting = () => {
  const modes = Object.keys(LIGHT_MODES);
  setLighting(modes[(modes.indexOf(lightMode) + 1) % modes.length]);
  toast(t('Lighting: {mode}', { mode: t(LIGHT_MODES[lightMode]) }), 1600);
};
const LIGHT_NEAR = 1.5e6; // camera heights above the ground
const LIGHT_FAR = 4e6;
const EARTH_RADIUS = 6_371_000;

/* NASA's true-colour picture of the Earth on a case's day: MODIS on the Terra
   satellite, served keyless by NASA GIBS (250 m pixels, so it fades out close in). */
let orbitDay = null; // { day, layer }
function setOrbitDay(day) {
  if (orbitDay) {
    viewer.imageryLayers.remove(orbitDay.layer, true);
    orbitDay = null;
  }
  if (day) {
    const layer = viewer.imageryLayers.addImageryProvider(
      new Cesium.UrlTemplateImageryProvider({
        url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${day}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
        maximumLevel: 9,
        credit: `The Earth on ${day}: NASA EOSDIS GIBS, MODIS Terra corrected reflectance`,
      }),
      1, // just above the base map, under city lights and place names
    );
    orbitDay = { day, layer };
  }
  render.request();
}
viewer.scene.preRender.addEventListener(() => {
  if (!orbitDay) return;
  const h = viewer.camera.positionCartographic.height;
  orbitDay.layer.alpha = 0.95 * Math.min(1, Math.max(0, (h - 40e3) / (220e3 - 40e3)));
});

/** Recompute the sun at the site for the current clock time. */
function updateNightDim() {
  if (!sceneMoment) return;
  try {
    const when = Cesium.JulianDate.toDate(viewer.clock.currentTime);
    sceneMoment.dim = nightDim(sunAltitude(sceneMoment.lat, sceneMoment.lon, when));
  } catch {
    sceneMoment.dim = 1;
  }
}
viewer.scene.preRender.addEventListener(() => {
  const imagery = viewer.imageryLayers.get(0);
  if (!lighting || !imagery) return;
  if (lighting.mode === 'day' || lighting.mode === 'night') {
    // Day: the light shines the way the camera looks. Night: it comes from behind the Earth.
    Cesium.Cartesian3.clone(viewer.camera.directionWC, viewLight.direction);
    if (lighting.mode === 'night') Cesium.Cartesian3.negate(viewLight.direction, viewLight.direction);
  }
  const dim = lighting.mode === 'moment' ? sceneMoment?.dim ?? 1 : lighting.dim;
  const h = viewer.camera.positionCartographic.height;
  const t = Math.min(1, Math.max(0, (h - LIGHT_NEAR) / (LIGHT_FAR - LIGHT_NEAR)));
  imagery.brightness = dim + (1 - dim) * t;
  // City lights belong to the view from space; close in they would cover the ground.
  if (nightLights) nightLights.alpha = t;
});
let lastDim = 0;
trackLayer.onTick(() => {
  if (performance.now() - lastDim < 400) return;
  lastDim = performance.now();
  updateNightDim();
});
applyLighting(); // the lighting chosen last time


/** The share card for an item: the globe as it is now, with the case's details and link. */
async function makeCard(item, url) {
  const ref = item.ref || {};
  return drawCard(
    {
      title: item.title,
      when: String(item.year),
      place: item.place || '',
      status: STATUS[item.status]?.label || item.status,
      statusColor: STATUS[item.status]?.color || '#00d4ff',
      score: item.kind === 'case' ? evidenceScore(ref.evidence || [], Boolean(ref.tracks?.length)) : null,
      summary: ref.summary || ref.description || item.description || '',
      url,
      kind: item.kind === 'official' ? 'OFFICIAL U.S. RELEASE' : item.kind === 'user' ? 'MY SIGHTING' : 'CASE FILE',
    },
    await snapshotGlobe(viewer, (() => {
      const at = itemLayer.positionOf(item.key);
      return at ? Cesium.Cartesian3.fromDegrees(at.lon, at.lat) : null;
    })()),
  );
}

/* ── Selection & camera ────────────────────────────────── */
const itemByKey = (key) => allItems().find((i) => i.key === key);

function flyToItem(item, { tracks } = {}) {
  if (tracks) return trackLayer.fit(2.2);
  const pos = itemLayer.positionOf(item.key) || (item.lat != null ? { lat: item.lat, lon: item.lon } : null);
  if (!pos) return;
  const range = item.radiusKm
    ? Math.max(800e3, item.radiusKm * 3500)
    : { site: 14e3, city: 45e3, area: 260e3, region: 1500e3 }[item.precision] || 60e3;
  viewer.camera.flyToBoundingSphere(
    new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(pos.lon, pos.lat), 10),
    { duration: 2.2, offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(item.radiusKm ? -80 : -50), range) },
  );
}

/**
 * The HUD's target line. A phrase ("NONE", "NEAR PARIS") is given as a function, so that it is written again
 * when the interface language changes; a record's name is the same in every language.
 */
let targetPhrase = null;
/** A record's name for the readout, cut at 40 characters with an ellipsis. */
const clip = (name) => (name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name).toUpperCase();
function setTarget(text) {
  targetPhrase = typeof text === 'function' ? text : null;
  document.getElementById('hud-tgt').textContent = targetPhrase ? targetPhrase() : text;
}

// Blue Book and MUFON selections wait for their data; a newer selection wins.
let selectToken = 0;

function select(key, source = 'api') {
  const item = itemByKey(key);
  if (!item) return false;
  setOrbitDay(null);
  focusRecord();
  if (!document.getElementById('welcome').hidden) closeWelcome(); // they found their way in
  selectToken++;
  hideHover();
  if (source !== 'tour') stopTour();
  story.stop(true);
  state.selected = key;
  markSelected(key);
  itemLayer.setSelected(key);
  render.request(); // runs the selection ping
  itemLayer.showRegion(item.kind === 'official' ? item : null);
  trackLayer.clear();
  hidePlayback();
  if (item.kind === 'case') {
    renderCase(item, { officialById, bluebookNear, airspaceFor, dronesFor, mufonFor, journalsFor, geipanFor });
    const loaded = trackLayer.load(item.ref);
    if (loaded) showPlayback();
    setSceneMoment({ lat: item.ref.lat, lon: item.ref.lon, date: item.ref.date, approx: item.ref.timeApprox });
    flyToItem(item, { tracks: !!loaded });
  } else if (item.kind === 'official') {
    renderOfficial(item, { officialById });
    setSceneMoment(null);
    flyToItem(item);
  } else if (item.kind === 'user') {
    renderUser(item, { onDelete: deleteUser });
    setSceneMoment({ lat: item.ref.lat, lon: item.ref.lon, date: item.ref.date });
    flyToItem(item);
  }
  setHash(`#/${item.kind}/${encodeURIComponent(item.id)}`, { replace: source === 'tour' || source === 'hash' });
  setTarget(clip(item.title));
  return true;
}

/** fromRoute: opened from the address (a link, Back / Forward), so the entry is replaced, not added. */
async function selectBlueBook(id, { fromRoute = false } = {}) {
  focusRecord();
  stopTour();
  story.stop(true);
  const token = ++selectToken;
  hideHover();
  const bb = await ensureBlueBook().catch(() => null); // it has already said it could not load
  if (!bb || token !== selectToken) return;
  const rec = bb.byId.get(id);
  if (!rec) return toast('Blue Book file not found');
  if (!state.layers.bluebook) setLayer('bluebook', true);
  setOrbitDay(null);
  state.selected = null;
  markSelected(null);
  itemLayer.setSelected(null);
  trackLayer.clear();
  setSceneMoment(null);
  hidePlayback();
  itemLayer.showRegion(null);
  renderBlueBook(rec);
  if (rec.lat != null)
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(rec.lon, rec.lat), 10), {
      duration: 2,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-55), rec.prec === 1 ? 900e3 : 60e3),
    });
  // The await above outlasts the routing flag; replacing keeps Back from landing
  // on a differently encoded address that routes here and pushes again.
  setHash(`#/bluebook/${encodeURIComponent(id)}`, { replace: fromRoute });
  setTarget(clip(`BLUE BOOK ${rec.place}`));
}

async function selectGeipan(id, { fromRoute = false } = {}) {
  focusRecord();
  stopTour();
  story.stop(true);
  const token = ++selectToken;
  hideHover();
  const g = await ensureGeipan().catch(() => null);
  if (!g || token !== selectToken) return;
  const rec = g.byId.get(id);
  if (!rec) return toast('GEIPAN file not found');
  if (!state.layers.geipan) setLayer('geipan', true);
  setOrbitDay(null);
  state.selected = null;
  markSelected(null);
  itemLayer.setSelected(null);
  trackLayer.clear();
  hidePlayback();
  itemLayer.showRegion(null);
  // With an observation time, light the globe for that moment as for a case.
  setSceneMoment(rec.utc && rec.lat != null ? { lat: rec.lat, lon: rec.lon, date: rec.utc } : null);
  renderGeipan(rec);
  if (rec.lat != null)
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(rec.lon, rec.lat), 10), {
      duration: 2,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-55), rec.prec === 1 ? 400e3 : 45e3),
    });
  setHash(`#/geipan/${encodeURIComponent(id)}`, { replace: fromRoute });
  setTarget(clip(`GEIPAN ${rec.place}`));
}

const selectMufonPage = (issueId, leaf, recordIndex = null, opts) => selectArchivePage('mufon', issueId, leaf, recordIndex, opts);
const selectJournalPage = (issueId, leaf, recordIndex = null, opts) => selectArchivePage('journals', issueId, leaf, recordIndex, opts);

/** Open a page of the MUFON Journal ('mufon') or of the research archives ('journals'). */
async function selectArchivePage(layer, issueId, leaf, recordIndex = null, { fromRoute = false } = {}) {
  focusRecord();
  stopTour();
  story.stop(true);
  const token = ++selectToken;
  hideHover();
  const m = await (layer === 'mufon' ? ensureMufon() : ensureJournals()).catch(() => null);
  if (!m || token !== selectToken) return;
  const is = m.byIssueId.get(issueId);
  if (!is || !(leaf >= 0 && leaf < is.pages)) return toast('That journal page was not found');
  const inIssue = m.records.filter((r) => r.issue === is.index).sort((a, b) => a.leaf - b.leaf);
  const onPage = inIssue.filter((r) => r.leaf === leaf);
  const record = recordIndex != null && m.records[recordIndex]?.issue === is.index ? m.records[recordIndex] : onPage[0] || null;
  if (record && !state.layers[layer]) setLayer(layer, true);
  setOrbitDay(null);
  state.selected = null;
  markSelected(null);
  itemLayer.setSelected(null);
  trackLayer.clear();
  setSceneMoment(null);
  hidePlayback();
  itemLayer.showRegion(null);
  renderMufon({ is, leaf, record, onPage, inIssue, org: is.series ? m.series[is.series]?.org : null });
  if (record)
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(record.lon, record.lat), 10), {
      duration: 2,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-55), 60e3),
    });
  // #/mufon/x/007 normalises to …/7 here; from a route that replaces the entry (see selectBlueBook).
  setHash(`#/${layer === 'mufon' ? 'mufon' : 'journal'}/${encodeURIComponent(is.id)}/${leaf}`, { replace: fromRoute });
  const tag = layer === 'mufon' ? 'MUFON' : SERIES_SHORT[is.series] || 'ARCHIVE';
  setTarget(clip(`${tag} ${record ? record.place : issueDate(is)}`));
}

function deselect({ keepHash = false } = {}) {
  // Closing a case file from inside it hands the focus back to its row in the list.
  const closed = state.selected;
  const hadFocus = document.getElementById('dossier').contains(document.activeElement);
  selectToken++;
  setOrbitDay(null);
  nearPoint = null;
  hideHover();
  story.stop(true);
  state.selected = null;
  markSelected(null);
  itemLayer.setSelected(null);
  closeDossier();
  if (hadFocus && closed) document.querySelector(`#case-list [data-key="${CSS.escape(closed)}"]`)?.focus({ preventScroll: true });
  trackLayer.clear();
  setSceneMoment(null);
  hidePlayback();
  itemLayer.showRegion(null);
  if (!keepHash) setHash('');
  setTarget(() => t('NONE'));
}

/*
 * Each record opened is a browser history entry, so Back and Forward (and
 * the dossier's ‹ button) step through what the user looked at. Routing from
 * history and the guided tour replace the entry instead of adding one.
 */
let routing = false; // true while following Back / Forward
let navDepth = history.state?.depth || 0;
function setHash(h, { replace = false } = {}) {
  if (location.hash === h || (!h && !location.hash)) return;
  const url = `${location.pathname}${location.search}${h}`;
  if (replace || routing) history.replaceState({ ...history.state, depth: navDepth }, '', url);
  else history.pushState({ depth: ++navDepth }, '', url);
  updateBackButton();
}
function updateBackButton() {
  document.getElementById('dossier-back')?.classList.toggle('hidden', navDepth <= 0);
}

function routeFromHash() {
  const near = parseNearHash(location.hash);
  if (near) {
    if (!near.ok) {
      toast(t('Nothing found for “{id}”', { id: near.text }));
      return false;
    }
    showNearby(near.lat, near.lon, near.label);
    return true;
  }
  const mj = location.hash.match(/^#\/(mufon|journal)\/([^/]+)\/(\d+)$/);
  if (mj) {
    (mj[1] === 'mufon' ? selectMufonPage : selectJournalPage)(decodeHashPart(mj[2]), +mj[3], null, { fromRoute: true });
    return true;
  }
  const m = location.hash.match(/^#\/(case|official|user|bluebook|geipan)\/(.+)$/);
  if (!m) return false;
  const [, kind, raw] = m;
  const id = decodeHashPart(raw);
  if (kind === 'bluebook') selectBlueBook(id, { fromRoute: true });
  else if (kind === 'geipan') selectGeipan(id, { fromRoute: true });
  else if (!select(`${kind}:${id}`, 'hash')) {
    toast(kind === 'user' ? 'That sighting is not in this browser’s log' : t('Nothing found for “{id}”', { id }));
    return false;
  }
  return true;
}
// #/space and #/space/<report or tab>: the Space & Moon dialog, which isn't a record on the globe.
const SPACE_ROUTE = /^#\/space(?:\/([\w-]+))?$/;
function routeToSpace() {
  const m = SPACE_ROUTE.exec(location.hash);
  if (m) openSpaceNow(m[1]);
  return Boolean(m);
}
// #/moon and #/moon/<place or report>: the Moon map.
const MOON_ROUTE = /^#\/moon(?:\/([^/]+))?$/;
function routeToMoon() {
  const m = MOON_ROUTE.exec(location.hash);
  if (m) openMoonNow(m[1] && decodeHashPart(m[1]));
  return Boolean(m);
}
// Back / Forward, or a link to #/…: show that record (or close the dossier).
window.addEventListener('popstate', (e) => {
  if (dialogHistoryPop()) return;
  navDepth = e.state?.depth || 0;
  updateBackButton();
  routing = true;
  try {
    if (isMoonOpen() && !MOON_ROUTE.test(location.hash)) closeMoon({ silent: true });
    if (!routeFromHash()) {
      deselect({ keepHash: SPACE_ROUTE.test(location.hash) || MOON_ROUTE.test(location.hash) });
      if (!routeToMoon()) routeToSpace();
    }
  } finally {
    routing = false;
  }
});
window.addEventListener('hashchange', () => {
  // In-app links change the hash without a popstate in some browsers.
  if (history.state?.depth == null) {
    history.replaceState({ depth: ++navDepth }, '');
    updateBackButton();
  }
});
document.getElementById('dossier-back')?.addEventListener('click', () => history.back());

/* ── Search inside the journals and the war.gov files ──── */
async function runJournalSearch(q) {
  const [r, m, j] = await Promise.all([searchJournals(BASE, q), ensureMufon(), ensureJournals()]);
  const hits = r.hits
    .map((h) => ({ is: (h.archive === 'mufon' ? m : j).issues[h.issue], leaf: h.leaf }))
    .filter((h) => h.is)
    .sort((a, b) => a.is.year - b.is.year || (a.is.month || 0) - (b.is.month || 0) || a.leaf - b.leaf);
  return { ...r, hits };
}
const GOV_SEARCH = { run: (q) => searchGovFiles(BASE, q), meta: () => govMeta(BASE), pages: (i) => govPages(BASE, i) };
const openSearchJournals = (q = '') => openJournalSearch({ query: q, run: runJournalSearch, gov: GOV_SEARCH });

/* ── Statistics ────────────────────────────────────────── */
const EVIDENCE_NAMES = {
  video: 'Video', film: 'Film', photo: 'Photographs', radar: 'Radar', 'sensor-data': 'Infrared / sensor',
  'official-document': 'Government files', 'military-witness': 'Military witnesses', 'pilot-witness': 'Pilot witnesses',
  'police-witness': 'Police witnesses', 'multiple-witnesses': 'Many witnesses', 'physical-trace': 'Physical traces',
  medical: 'Medical effects', audio: 'Audio', 'em-effects': 'EM effects',
};
async function statsData(withNuforc) {
  const [bb, g, m, j] = await Promise.all([ensureBlueBook(), ensureGeipan(), ensureMufon(), ensureJournals()]);
  if (withNuforc) await ensureNuforc();
  const from = 1940;
  const to = YEAR_MAX;
  const row = (label, color, years) => {
    const counts = countByYear(years);
    return { label, color, counts, from: YEAR_MIN, total: years.filter((y) => y != null).length };
  };
  const years = [
    row('Curated cases', '#00d4ff', CASE_ITEMS.map((i) => i.year)),
    row('Official U.S. releases', '#ff5ce1', officialItems.map((i) => i.year)),
    row('Project Blue Book', '#ffb547', bb.records.map((r) => r.year)),
    row('GEIPAN (France)', '#5f8bff', g.records.map((r) => r.year)),
    row('MUFON Journal places', '#b58cff', m.records.map((r) => r.year)),
    row('Research archive places', '#3fd4b0', j.records.map((r) => r.year)),
  ];
  if (nuforc) years.push(row('Civilian reports (NUFORC)', '#ff7a45', Array.from(nuforc.date, (d) => Math.floor(d / 10000))));
  const decades = [];
  for (let d = 1940; d <= to; d += 10)
    decades.push([`${d}s`, ...years.map((r) => r.counts.slice(d - r.from, d - r.from + 10).reduce((a, b) => a + b, 0))]);
  const tally = (list) => [...list.reduce((mp, k) => mp.set(k, (mp.get(k) || 0) + 1), new Map())];
  const cases = CASE_ITEMS.map((i) => i.ref);
  const geipanOrder = ['A', 'B', 'C', 'D', 'D1', 'D2'];
  return {
    from,
    to,
    years,
    decades,
    nuforcLoaded: Boolean(nuforc),
    tiles: [
      { value: CASE_ITEMS.length, label: 'CURATED CASES' },
      { value: cases.filter((c) => c.tracks?.length).length, label: 'WITH FLIGHT PATHS' },
      { value: officialItems.length, label: 'OFFICIAL U.S. RELEASES' },
      // The whole archive; the note is the part the map layer shows (and counts), the files with a place.
      { value: bb.records.length.toLocaleString(), label: 'BLUE BOOK FILES', note: t('{n} on the map', { n: placedCount(bb.records).toLocaleString() }) },
      { value: g.records.length.toLocaleString(), label: 'GEIPAN FILES', note: t('{n} on the map', { n: placedCount(g.records).toLocaleString() }) },
      { value: (m.issues.length + j.issues.length).toLocaleString(), label: 'JOURNAL ISSUES' },
    ],
    status: ['unresolved', 'disputed', 'explained', 'identified', 'unassessed']
      .map((k) => ({ label: STATUS[k].label.toLowerCase().replace(/^./, (c) => c.toUpperCase()), value: cases.filter((c) => c.status === k).length, hint: STATUS[k].long }))
      .filter((x) => x.value),
    geipan: tally(g.records.map((r) => r.cls))
      .sort((a, b) => geipanOrder.indexOf(a[0]) - geipanOrder.indexOf(b[0]))
      .map(([cls, n]) => ({ label: classInfo(cls).label, value: n, strong: cls.startsWith('D'), hint: classInfo(cls).long })),
    evidence: tally(cases.flatMap((c) => c.evidence || []))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([k, n]) => ({ label: EVIDENCE_NAMES[k] || EVIDENCE[k]?.long || k, value: n, hint: EVIDENCE[k]?.long })),
    countries: tally(cases.map((c) => c.country))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([k, n]) => ({ label: k, value: n })),
  };
}
const openStatsNow = () => openStats({ load: statsData });

/* ── Near me / near a place ───────────────────────────── */
let nearPoint = null; // { lat, lon, label } while the nearby dossier is open

/** Everything reported near a point, filled in as each archive loads. */
async function showNearby(lat, lon, label, { fly = true } = {}) {
  focusRecord();
  deselect({ keepHash: true });
  const token = selectToken;
  nearPoint = { lat, lon, label };
  if (fly)
    viewer.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(lon, lat, 420_000), duration: 2 });
  const within = (list, r, pos = (x) => x) =>
    list
      .map((x) => ({ x, p: pos(x) }))
      .filter(({ p }) => p && p.lat != null)
      .map(({ x, p }) => ({ ...x, distKm: haversineKm(lat, lon, p.lat, p.lon), bearing: bearingDeg(lat, lon, p.lat, p.lon) }))
      .filter((x) => x.distKm <= r)
      .sort((a, b) => a.distKm - b.distKm);
  const pagesNear = (m) =>
    within(m.records, 60)
      .slice(0, 25)
      .map((r) => ({ is: m.issues[r.issue], leaf: r.leaf, place: r.place, quote: r.quote, distKm: r.distKm, bearing: r.bearing }));
  // GEIPAN only covers France and its territories: mainland by its box, the overseas ones by a loaded record nearby.
  const inFrance = (lat > 41 && lat < 51.5 && lon > -5.5 && lon < 10) || !!geipan?.records?.some((r) => r.lat != null && Math.abs(r.lat - lat) < 1 && haversineKm(lat, lon, r.lat, r.lon) <= 50);
  const data = {
    cases: within(allItems().filter((i) => i.kind !== 'official' || i.precision !== 'region'), 250).slice(0, 25),
    bluebook: null,
    geipan: inFrance ? null : undefined,
    mufon: null,
    journals: null,
    nuforc: nuforc ? countNuforc(lat, lon) : null,
  };
  const draw = () => {
    if (token !== selectToken) return;
    data.done = ['bluebook', 'mufon', 'journals'].every((k) => data[k] != null) && data.geipan !== null;
    renderNearby({ label, lat, lon, data });
  };
  draw();
  setHash(`#/near/${lat.toFixed(4)},${lon.toFixed(4)}/${encodeURIComponent(label)}`);
  setTarget(() => upper((label === 'you' ? t('NEAR YOU') : t('NEAR {place}', { place: label })).slice(0, 40)));
  const fill = (key, promise, pick) =>
    promise.then(
      (d) => ((data[key] = pick(d)), draw()),
      () => ((data[key] = []), draw()),
    );
  await Promise.all([
    fill('bluebook', ensureBlueBook(), (bb) => within(bb.records.filter((r) => r.prec >= 2), 100).slice(0, 25)),
    fill('mufon', ensureMufon(), pagesNear),
    fill('journals', ensureJournals(), pagesNear),
    inFrance ? fill('geipan', ensureGeipan(), (g) => within(g.records, 50).slice(0, 25)) : null,
  ]);
}

function countNuforc(lat, lon) {
  let n = 0;
  for (let i = 0; i < nuforc.lat.length; i++) if (Math.abs(nuforc.lat[i] - lat) < 0.5 && haversineKm(lat, lon, nuforc.lat[i], nuforc.lon[i]) <= 50) n++;
  return n;
}

function nearMe() {
  if (!navigator.geolocation) return toast('Location isn’t available in this browser. Search a place instead.', 4000);
  toast('Finding your location…', 2500);
  // The answer can take seconds (a permission prompt, a slow fix): a record opened meanwhile, or the Moon, wins.
  const token = selectToken;
  const current = () => token === selectToken && !isMoonOpen();
  navigator.geolocation.getCurrentPosition(
    (pos) => current() && showNearby(pos.coords.latitude, pos.coords.longitude, 'you'),
    (err) => {
      if (!current()) return;
      toast(err.code === 1 ? 'Location permission was declined. Search a place instead.' : 'Could not get your location. Search a place instead.', 4500);
      document.getElementById('search').focus();
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60e3 },
  );
}

/* ── Globe picking & hover ─────────────────────────────── */
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
const hoverEl = document.createElement('div');
hoverEl.className = 'hover-label hidden';
document.body.appendChild(hoverEl);

function describePick(picked) {
  if (!picked) return null;
  const id = picked.id;
  if (id instanceof Cesium.Entity && id.__item) return { type: 'item', item: id.__item };
  if (id && typeof id === 'object' && id.layer) return { type: id.layer, index: id.index };
  return null;
}

let hoverTimer = 0; // the hover label waiting for the pointer to rest
function hideHover() {
  clearTimeout(hoverTimer); // a label still waiting for the pointer to rest would show again after this
  hoverEl.classList.add('hidden');
  viewer.scene.canvas.style.cursor = '';
}
// Touch has no hover, and a tap would otherwise leave the label stuck on screen.
let pointerIsTouch = false;
viewer.scene.canvas.addEventListener('pointerdown', (e) => (pointerIsTouch = e.pointerType !== 'mouse'), true);
viewer.scene.canvas.addEventListener('pointermove', (e) => (pointerIsTouch = e.pointerType !== 'mouse'), true);
viewer.scene.canvas.addEventListener('wheel', hideHover, { passive: true });
// When the camera moves under a still pointer, the label would describe the wrong spot.
let cameraMoving = false;
viewer.camera.moveStart.addEventListener(() => {
  cameraMoving = true;
  hideHover();
});
viewer.camera.moveEnd.addEventListener(() => (cameraMoving = false));

const measureButton = document.querySelector('#map-controls [data-view="measure"]');
const measuring = createMeasure(viewer, {
  render: () => render.request(),
  onChange: (on) => {
    measureButton.setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('measuring', on);
  },
});

handler.setInputAction((click) => {
  stopTour();
  hideHover();
  if (measuring.on) return measuring.click(click.position); // a click marks a place instead of opening what is there
  const hit = describePick(viewer.scene.pick(click.position));
  if (!hit) return;
  if (hit.type === 'item') select(hit.item.key, 'globe');
  else if (hit.type === 'cluster') itemLayer.zoomToCluster(hit.index);
  else if (hit.type === 'bluebook') selectBlueBook(bluebook.records[hit.index].id);
  else if (hit.type === 'geipan') selectGeipan(geipan.records[hit.index].id);
  else if (hit.type === 'mufon') {
    const r = mufon.records[hit.index];
    selectMufonPage(mufon.issues[r.issue].id, r.leaf, r.index);
  } else if (hit.type === 'journals') {
    const r = journals.records[hit.index];
    selectJournalPage(journals.issues[r.issue].id, r.leaf, r.index);
  }
  else if (hit.type === 'nuforc') {
    const i = hit.index;
    const d = String(nuforc.date[i]);
    deselect();
    renderNuforc({
      place: nuforc.places[nuforc.place[i]],
      date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
      lat: nuforc.lat[i],
      lon: nuforc.lon[i],
      shape: nuforc.shapes[nuforc.shape[i]],
      dur: nuforc.dur[i],
    });
  } else if (hit.type === 'satellite') {
    const info = satLayer.info(hit.index);
    if (info) {
      deselect();
      renderSatellite(info);
    }
  } else if (hit.type === 'airspace') {
    const a = airspaceLayer.info(hit.index);
    if (a) {
      deselect();
      renderAirspace(a);
    }
  } else if (hit.type === 'drones') {
    const r = droneLayer.info(hit.index);
    if (r) {
      deselect();
      renderDroneZone(r, droneMeta?.generated);
    }
  } else if (hit.type === 'launch') {
    const pad = launchLayer.info(hit.index);
    if (pad) {
      deselect();
      renderLaunchPad(pad);
    }
  } else if (hit.type === 'quakes') {
    const q = quakeRows[hit.index];
    if (q) {
      deselect();
      renderQuake(q);
    }
  } else if (hit.type === 'fireballs') {
    const f = fireballRowsList[hit.index];
    if (f) {
      deselect();
      renderFireball(f);
    }
  } else if (hit.type === 'nuclear' || hit.type === 'bases') {
    const site = siteRowsBy[hit.type][hit.index];
    if (site) {
      deselect();
      renderSite(hit.type, site);
    }
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);

// Hover: picking renders the scene again and reads it back from the GPU, so it
// waits until the pointer pauses, and never runs mid-drag.
let pointerHeld = false;
viewer.canvas.addEventListener('pointerdown', () => (pointerHeld = true));
window.addEventListener('pointerup', () => (pointerHeld = false));
handler.setInputAction((move) => {
  clearTimeout(hoverTimer);
  if (pointerIsTouch || cameraMoving || pointerHeld) return hideHover();
  const at = Cesium.Cartesian2.clone(move.endPosition);
  hoverTimer = setTimeout(() => {
    if (cameraMoving || pointerHeld) return;
    const hit = describePick(viewer.scene.pick(at));
    let lines = null; // [title, detail] — escaped below, data is external
    if (hit?.type === 'item') lines = [hit.item.title, `${hit.item.year} · ${hit.item.place}`];
    else if (hit?.type === 'cluster') {
      const c = itemLayer.cluster(hit.index);
      if (c) {
        const official = c.members.filter((m) => m.kind === 'official').length;
        const cases = c.members.length - official;
        const parts = [cases && plural(cases, '{n} case file', '{n} case files'), official && plural(official, '{n} official release', '{n} official releases')].filter(Boolean);
        lines = [t('{n} records here · click to zoom in', { n: c.members.length }), `${parts.join(' · ')} — ${c.members.slice(0, 2).map((m) => m.title.slice(0, 28)).join('; ')}${c.members.length > 2 ? '…' : ''}`];
      }
    }
    else if (hit?.type === 'bluebook') {
      const r = bluebook.records[hit.index];
      lines = [`Blue Book · ${r.place}`, `${r.year}${r.month ? `-${String(r.month).padStart(2, '0')}` : ''} · ${t('USAF case file')}`];
    } else if (hit?.type === 'geipan') {
      const r = geipan.records[hit.index];
      lines = [`GEIPAN · ${r.place}`, `${geipanDate(r)} · ${t('class {cls}', { cls: r.cls })} — ${t(classInfo(r.cls).label).replace(/^\w+ · /, '').toLowerCase()}`];
    } else if (hit?.type === 'mufon') {
      const r = mufon.records[hit.index];
      const is = mufon.issues[r.issue];
      lines = [`MUFON · ${r.place}`, `${issueDate(is)} · ${t('journal p. {n}', { n: pageNumber(is, r.leaf) })}`];
    } else if (hit?.type === 'journals') {
      const r = journals.records[hit.index];
      const is = journals.issues[r.issue];
      lines = [`${SERIES_SHORT[is.series]} · ${r.place}`, `${is.title} · ${issueDate(is)} · p. ${pageNumber(is, r.leaf)}`];
    } else if (hit?.type === 'nuforc')
      lines = [nuforc.places[nuforc.place[hit.index]], `${String(nuforc.date[hit.index]).slice(0, 4)} · ${nuforc.shapes[nuforc.shape[hit.index]]}`];
    else if (hit?.type === 'satellite') lines = [satLayer.info(hit.index)?.name || t('Satellite'), t('live position')];
    else if (hit?.type === 'airspace') {
      const a = airspaceLayer.info(hit.index);
      if (a) lines = [a.name, `${t(AIRSPACE_TYPES[a.type]?.label || a.type)} · ${t('{from} to {to}', { from: formatFt(a.lowerFt), to: formatFt(a.upperFt) })}`];
    } else if (hit?.type === 'drones') {
      const r = droneLayer.info(hit.index);
      if (r) lines = [r.facility, `${t(DRONE_KINDS[r.kind]?.label || '')} · ${t('{from} to {to} above ground', { from: formatFt(r.floorFt), to: formatFt(r.ceilingFt) })}`];
    } else if (hit?.type === 'quakes') {
      const q = quakeRows[hit.index];
      if (q) lines = [`${q.mag != null ? `M ${q.mag.toFixed(1)}` : t('Earthquake')} · ${q.place}`, relativeTime(new Date(q.time).toISOString())];
    } else if (hit?.type === 'fireballs') {
      const f = fireballRowsList[hit.index];
      if (f) lines = [t('Fireball · {when}', { when: `${fmtDate(new Date(f.time), { timeZone: 'UTC' })} UTC` }), fireballEnergy(f.impactKt) || ''];
    } else if (hit?.type === 'nuclear' || hit?.type === 'bases') {
      const site = siteRowsBy[hit.type][hit.index];
      if (site) lines = [site.name, siteLine(hit.type, site)];
    } else if (hit?.type === 'launch') {
      const p = launchLayer.info(hit.index);
      const l = p?.next || p?.last;
      if (p) lines = [p.location || p.pad, l ? t(p.next ? 'Next: {name}' : 'Last: {name}', { name: l.name }) : plural(p.launches.length, '{n} launch', '{n} launches')];
    }
    if (lines) {
      hoverEl.innerHTML = `${esc(lines[0])}<br><span class="dim">${esc(lines[1])}</span>`;
      hoverEl.style.left = `${at.x}px`;
      hoverEl.style.top = `${at.y}px`;
      hoverEl.classList.remove('hidden');
      viewer.scene.canvas.style.cursor = 'pointer';
    } else hideHover();
  }, 90);
}, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
viewer.scene.canvas.addEventListener('pointerdown', () => stopTour());
viewer.scene.canvas.addEventListener('pointerleave', hideHover);

/* The witness view's badge over the globe, in the interface language. */
const labelWitnessView = () => {
  document.getElementById('globe').dataset.povLabel = matchMedia('(pointer: coarse)').matches ? t('◉ WITNESS VIEW') : t('◉ WITNESS VIEW — V / ESC TO LEAVE');
};
labelWitnessView();

/* ── Playback bar ──────────────────────────────────────── */
const pb = {
  bar: document.getElementById('playback'),
  play: document.getElementById('pb-play'),
  scrub: document.getElementById('pb-scrub'),
  time: document.getElementById('pb-time'),
  speed: document.getElementById('pb-speed'),
  follow: document.getElementById('pb-follow'),
  pov: document.getElementById('pb-pov'),
};
function showPlayback() {
  pb.bar.classList.remove('hidden');
  pb.follow.setAttribute('aria-pressed', 'false');
  pb.pov.setAttribute('aria-pressed', 'false');
  pb.pov.classList.toggle('hidden', !trackLayer.witnessLabel);
  setPovTitle();
  pb.speed.value = '1';
  updatePlaybackUi();
}
function setPovTitle() {
  const who = trackLayer.witnessLabel;
  pb.pov.title = who ? t('See it from: {who} (V)', { who }) : '';
}
function hidePlayback() {
  pb.bar.classList.add('hidden');
  setWatchMode(false);
  if (trackLayer.witnessOn) trackLayer.witnessView(false);
  document.body.classList.remove('pov');
}
/*
 * Watch mode, on a phone: while a flight path plays, everything but a slim playback bar steps aside, so the path
 * can be seen. DETAILS brings the panels back without stopping it; it starts again each time playback starts.
 */
const PHONE = '(max-width: 720px), (max-height: 580px)';
const pbPanels = document.getElementById('pb-panels');
function setWatchMode(on) {
  document.body.classList.toggle('pb-focus', on);
  pbPanels.setAttribute('aria-pressed', String(!on));
  pbPanels.title = on ? t('Show the case file and the panels') : t('Hide the panels to watch the path');
  render.request();
}
pbPanels.addEventListener('click', () => {
  const back = document.body.classList.contains('pb-focus');
  setWatchMode(!back);
  // The case file comes back folded down (peek), so the playback bar above it, and DETAILS on it, stay in reach.
  const d = document.getElementById('dossier');
  if (back && !d.classList.contains('hidden') && !d.classList.contains('peek')) document.getElementById('dossier-peek').click();
});
let wasPlaying = false;
function updatePlaybackUi() {
  const cur = trackLayer.current;
  if (!cur) return;
  if (trackLayer.playing && !wasPlaying && matchMedia(PHONE).matches) setWatchMode(true);
  wasPlaying = Boolean(trackLayer.playing);
  pb.play.textContent = trackLayer.playing ? '❚❚' : '▶';
  pb.play.setAttribute('aria-pressed', String(Boolean(trackLayer.playing))); // the label says "Play" either way; this says which it is now
  pb.scrub.value = String(Math.round(trackLayer.progress() * 1000));
  const t = Cesium.JulianDate.toDate(viewer.clock.currentTime);
  pb.time.textContent = `${t.toISOString().slice(0, 16).replace('T', ' ')}Z`;
}
trackLayer.onTick(() => updatePlaybackUi());
pb.play.addEventListener('click', () => {
  trackLayer.playing ? trackLayer.pause() : trackLayer.play();
  updatePlaybackUi();
});
document.getElementById('pb-restart').addEventListener('click', () => trackLayer.restart());
pb.scrub.addEventListener('input', () => {
  trackLayer.seek(Number(pb.scrub.value) / 1000);
  updatePlaybackUi();
});
pb.speed.addEventListener('change', () => trackLayer.setSpeed(Number(pb.speed.value)));
pb.follow.addEventListener('click', () => {
  const on = pb.follow.getAttribute('aria-pressed') !== 'true';
  pb.follow.setAttribute('aria-pressed', String(on));
  pb.pov.setAttribute('aria-pressed', 'false');
  document.body.classList.remove('pov');
  trackLayer.follow(on);
  if (on && !trackLayer.playing) trackLayer.play();
});
function toggleWitnessView(force) {
  const on = force ?? pb.pov.getAttribute('aria-pressed') !== 'true';
  const who = trackLayer.witnessView(on);
  pb.pov.setAttribute('aria-pressed', String(Boolean(on && who)));
  if (on && who) {
    pb.follow.setAttribute('aria-pressed', 'false');
    document.body.classList.add('pov');
    // A phone has no V or Esc to press: the lit button is the way out there.
    const touch = matchMedia('(pointer: coarse)').matches;
    toast(touch ? t('Witness view: {who}. Tap WITNESS VIEW again to leave.', { who }) : t('Witness view: {who}. Press V or Esc to leave.', { who }), 3500);
    if (!trackLayer.playing) trackLayer.play();
  } else {
    document.body.classList.remove('pov');
  }
}
pb.pov.addEventListener('click', () => toggleWitnessView());
document.getElementById('pb-close').addEventListener('click', () => {
  // During the tour this is the way out on a phone: watch mode hides the top bar and its STOP, and the tour
  // would otherwise open its next case a few seconds later.
  stopTour();
  trackLayer.pause();
  toggleWitnessView(false);
  trackLayer.follow(false);
  hidePlayback();
});

/* ── Dossier actions ───────────────────────────────────── */
bindDossierActions({
  lightbox: (d) => openLightbox(d),
  'orbit-day': (btn) => {
    const on = orbitDay?.day !== btn.dataset.day;
    setOrbitDay(on ? btn.dataset.day : null);
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('on', on);
    btn.textContent = on ? t('✓ THAT DAY FROM ORBIT') : t('🛰 THAT DAY FROM ORBIT');
    // Rise high enough to see the weather systems around the site.
    const item = itemByKey(state.selected);
    if (on && item && viewer.camera.positionCartographic.height < 900e3)
      viewer.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(item.lon, item.lat, 1_600_000), duration: 1.6 });
  },
  play: () => {
    trackLayer.fit(1.2);
    trackLayer.restart();
    updatePlaybackUi();
  },
  chase: () => pb.follow.click(),
  fit: () => trackLayer.fit(1.5),
  ground: () => {
    const item = itemByKey(state.selected);
    if (!item || item.lat == null) return;
    if (!state.layers.buildings && !photoreal.active) setLayer('buildings', true);
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(item.lon, item.lat), 10), {
      duration: 2.5,
      offset: new Cesium.HeadingPitchRange(Cesium.Math.toRadians(20), Cesium.Math.toRadians(-12), 2500),
    });
  },
  ocr: (btn) => showOcr(btn.dataset.id),
  'mufon-text': (btn) => mufon && showMufonText(mufon.byIssueId.get(btn.dataset.issue), +btn.dataset.leaf),
  'journal-text': (btn) => journals && showMufonText(journals.byIssueId.get(btn.dataset.issue), +btn.dataset.leaf),
  skycheck: () => {
    const item = itemByKey(state.selected) || nearPoint;
    if (!item) return;
    if (!state.layers.satellites) setLayer('satellites', true);
    const box = document.getElementById('d-sky'); // the answer belongs in this record's box, even if another is open by then
    renderSkyCheck('loading', box);
    satLayer.ensureLoaded().then(() => renderSkyCheck(satLayer.count ? satLayer.overhead(item.lat, item.lon) : null, box));
  },
  passes: (btn) => {
    const at = nearPoint;
    if (!at || btn.disabled) return;
    const box = document.getElementById('d-passes'); // the answer belongs in this place's box, even if another is open by then
    btn.disabled = true;
    renderPasses('loading', box);
    satLayer
      .ensureLoaded()
      // The pass maths (with satellite.js) loads on first use, like the satellite layer's own orbits.
      .then(() => (satLayer.count ? import('./services/passes.js') : null))
      .then((P) => (P ? P.predictPasses(P.passCandidates(satLayer.elementSets()), { lat: at.lat, lon: at.lon }).then(P.groupTrains) : null))
      .then((passes) => renderPasses(passes, box))
      .catch((error) => {
        console.warn('[passes]', error);
        renderPasses(null, box);
      })
      .finally(() => {
        btn.disabled = false;
      });
  },
  'export-user': exportUserLog,
  compare: () => {
    const item = itemByKey(state.selected);
    if (item?.kind === 'case') openCompare({ a: item.ref, cases: CASES, onOpen: (id) => select(`case:${id}`, 'compare') });
  },
  story: () => {
    const item = itemByKey(state.selected);
    if (item?.kind === 'case') {
      stopTour();
      toggleWitnessView(false);
      pb.follow.setAttribute('aria-pressed', 'false');
      trackLayer.follow(false);
      story.start(item.ref);
      render.request();
    }
  },
  'share-card': async (btn) => {
    const item = itemByKey(state.selected);
    if (!item || btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = t('MAKING CARD…');
    try {
      const url = shareLink(`${location.origin}${location.pathname}#/${item.kind}/${encodeURIComponent(item.id)}`);
      const blob = await cardBlob(await makeCard(item, url));
      const filename = `gods-eye-uap-${item.id}.png`;
      const title = item.year ? `${item.title} (${item.year})` : item.title;
      const text = t('{title}, on a 3D globe with the evidence and the best explanation', { title });
      // A phone's own share sheet first; elsewhere the app's share dialog, with links to post it.
      if ((await shareCardNatively(blob, { title, text, url, filename })) === 'unsupported') {
        URL.revokeObjectURL(shareImage);
        shareImage = URL.createObjectURL(blob);
        const embed = embedSnippet(embedUrl(`${location.origin}${location.pathname}#/${item.kind}/${encodeURIComponent(item.id)}`), title);
        openShare({ title, url, text, image: shareImage, onSaveImage: () => downloadBlob(blob, filename), embed });
      }
    } catch (e) {
      console.warn('[share card]', e);
      toast('Could not make the card');
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  },
  'journal-search': (btn) => openSearchJournals(btn.dataset.q || ''),
  'explain-here': () => nearPoint && openExplainNow({ lat: nearPoint.lat, lon: nearPoint.lon }),
  'near-nuforc': async () => {
    if (!nearPoint) return;
    const at = nearPoint;
    const token = selectToken; // opening a record meanwhile (which leaves nearPoint as it was) takes over
    if (!(await ensureNuforc().catch(() => null))) return; // it says so itself when it can't load
    if (nearPoint !== at || token !== selectToken) return;
    toast(t('{n} civilian reports within 50 km', { n: countNuforc(at.lat, at.lon).toLocaleString(locale()) }), 4000);
    showNearby(at.lat, at.lon, at.label, { fly: false });
  },
  'explain-user': () => {
    const item = itemByKey(state.selected);
    if (item?.ref) openExplainNow({ date: item.ref.date, lat: item.ref.lat, lon: item.ref.lon });
  },
});
document.getElementById('dossier-close').addEventListener('click', deselect);
document.getElementById('dossier-peek').addEventListener('click', () => {
  const d = document.getElementById('dossier');
  d.classList.toggle('peek');
  document.body.classList.toggle('dossier-peek', d.classList.contains('peek'));
});

// The body class that moves the map controls and HUD clear of the dossier follows the
// panel's real visibility, so it can't be left behind by whichever path showed or hid it.
{
  const dossier = document.getElementById('dossier');
  new MutationObserver(() => document.body.classList.toggle('dossier-open', !dossier.classList.contains('hidden'))).observe(dossier, {
    attributes: true,
    attributeFilter: ['class'],
  });
}

// The top bar wraps on small screens; keep panels and HUD clear of it.
// It is also measured when the panels first show (see 'booting'): the observer's first answer comes a frame
// later, and moved the map controls on a phone (layout shift).
const topbarEl = document.querySelector('.topbar');
const setTopH = () => document.documentElement.style.setProperty('--top-h', `${Math.ceil(topbarEl.getBoundingClientRect().height)}px`);
new ResizeObserver(setTopH).observe(topbarEl);

/* ── User sighting log ─────────────────────────────────── */
function loadUserLog() {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) || '[]').filter(isLogEntry);
  } catch {
    return [];
  }
}
function saveUserLog(list) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(list));
    return true;
  } catch {
    dropCaches(); // cached weather and launch look-ups can be fetched again; the log cannot
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }
}
// Entries this tab could not store (a full or blocked browser store): only the page's memory has them.
const unsavedLog = new Set();
/** The log now: what the browser holds (other tabs write to it too), and this tab's unsaved entries. */
const freshLog = () => currentLog(loadUserLog(), userItems.map((u) => u.ref), unsavedLog);
function addUser(entry) {
  const list = [...freshLog(), entry];
  const stored = saveUserLog(list);
  for (const u of list) stored ? unsavedLog.delete(u.id) : unsavedLog.add(u.id);
  userItems = list.map(userToItem);
  itemLayer.setItems(allItems());
  if (!state.layers.user) setLayer('user', true);
  refresh();
  select(`user:${entry.id}`);
  toast(stored ? 'Sighting saved in this browser' : 'Sighting added, but this browser could not store it: it will be gone when you close the page', stored ? 2600 : 7000);
}
function deleteUser(id) {
  const list = freshLog().filter((u) => u.id !== id);
  unsavedLog.delete(id);
  if (!saveUserLog(list)) toast('Could not update the saved log in this browser');
  userItems = list.map(userToItem);
  itemLayer.setItems(allItems());
  deselect();
  refresh();
}
// Another tab changed the log: show its version.
window.addEventListener('storage', (e) => {
  if (e.key !== LOG_KEY && e.key !== null) return;
  userItems = freshLog().map(userToItem);
  itemLayer.setItems(allItems());
  if (state.selected?.startsWith('user:') && !userItems.some((u) => u.key === state.selected)) deselect();
  refresh();
});
function exportUserLog() {
  const fc = {
    type: 'FeatureCollection',
    features: userItems.map(({ ref: u }) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [u.lon, u.lat] },
      properties: { ...u },
    })),
  };
  const blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'my-uap-sightings.geojson' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function viewCenter() {
  const c = viewer.camera.pickEllipsoid(
    new Cesium.Cartesian2(viewer.scene.canvas.clientWidth / 2, viewer.scene.canvas.clientHeight / 2),
  );
  // Looking past the globe's edge: use the point under the camera instead of 0°, 0°.
  const carto = c ? Cesium.Cartographic.fromCartesian(c) : viewer.camera.positionCartographic;
  return { lat: Cesium.Math.toDegrees(carto.latitude), lon: Cesium.Math.toDegrees(carto.longitude) };
}
const openLog = () => openLogForm({ ...viewCenter(), onSave: addUser });

/* ── "What did I see?" checker ─────────────────────────── */
async function explainSighting({ date, lat, lon, report }) {
  const when = new Date(date);
  const checked = [t('sky (planets, bright stars, Moon)')];
  const notes = [];
  const sky = skyAt(lat, lon, when, { minAlt: 0 });
  const recent = Math.abs(Date.now() - when.getTime()) < 21 * 86400e3;
  const [satellites, launches, weather, airfields, aurora, fireballs] = await Promise.all([
    recent
      ? satLayer
          .ensureLoaded()
          .then(() => (satLayer.count ? satLayer.visibleAt(lat, lon, when, 10) : null))
          .catch(() => null)
      : Promise.resolve(null),
    when.getUTCFullYear() >= 1957
      ? launchesNear(when, 12)
          .then((list) =>
            list.map((l) => ({
              ...l,
              gapMin: (Date.parse(l.net) - when.getTime()) / 60000,
              km: l.lat != null ? haversineKm(lat, lon, l.lat, l.lon) : null,
            })),
          )
          .catch((e) => {
            notes.push(t(e instanceof RateLimitError ? 'Launch Library limit reached, so launches were skipped.' : 'Launch Library was unreachable.'));
            return null;
          })
      : Promise.resolve(null),
    weatherAt(lat, lon, when).catch(() => null),
    // Both are bundled with the app, so they work offline once loaded.
    loadAirfields(BASE).then((data) => nearestAirfields(data, lat, lon, { maxKm: 80 })).catch(() => null),
    loadKp(BASE)
      .then((data) => {
        const thirds = kpThirds(data, when);
        return thirds == null ? null : { thirds, ...auroraChance(thirds, lat, lon), south: lat < 0 };
      })
      .catch(() => null),
    fireballsCover(when)
      ? loadFireballs(BASE).then((data) => fireballsNear(fireballRows(data), when, lat, lon, { hours: 3, maxKm: SIGHT_KM, limit: 1 })).catch(() => null)
      : Promise.resolve(null),
  ]);
  describeChecks({ checked, notes, year: when.getUTCFullYear(), recent, satellites, launches, weather, airfields, aurora, fireballs });
  return { candidates: rankCandidates({ report, sky, satellites, launches, weather, airfields, aurora, fireballs }), checked, notes };
}

function openExplainNow(prefill) {
  const at = prefill?.lat != null ? { lat: prefill.lat, lon: prefill.lon } : viewCenter();
  openExplain({
    ...at,
    prefill,
    heights: HEIGHTS,
    motions: MOTIONS,
    label: confidenceLabel,
    run: explainSighting,
    onLog: (input, best) =>
      openLogForm({
        lat: input.lat,
        lon: input.lon,
        onSave: addUser,
        prefill: {
          date: input.date,
          description: best ? t("Checker's top match: {name} ({confidence}). {reason}", { name: best.name, confidence: t(confidenceLabel(best.score)).toLowerCase(), reason: best.reason }) : '',
        },
      }),
  });
}

/* ── Sensor modes ──────────────────────────────────────── */
function setMode(mode) {
  const m = effects.set(mode);
  setMoonMode(m);
  render.request(); // keeps rendering while a sensor effect animates
  for (const b of document.querySelectorAll('.modes button')) b.setAttribute('aria-checked', String(b.dataset.mode === m));
  document.getElementById('hud-mode').textContent = MODE_LABELS[m];
  const url = new URL(location.href);
  m === 'normal' ? url.searchParams.delete('mode') : url.searchParams.set('mode', m);
  history.replaceState(history.state, '', url);
}
document.querySelector('.modes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]');
  if (b) setMode(b.dataset.mode);
});

/* ── History sweep (timeline ▶) ────────────────────────── */
let sweepTimer = null;
let sweeping = false; // true while the sweep itself is moving the range
function stopHistorySweep() {
  if (!sweepTimer) return;
  clearInterval(sweepTimer);
  sweepTimer = null;
  timeline.setPlaying(false);
}
function sweepTo(yearRange) {
  sweeping = true;
  try {
    update({ yearRange }, 'yearRange');
  } finally {
    sweeping = false;
  }
}
// Anything else that sets the years (a chip's ✕, RESET ALL) takes over from the sweep, or it would put its range back.
subscribe((s, reason) => {
  if (!sweeping && (reason === 'yearRange' || reason === 'reset')) stopHistorySweep();
});
function toggleHistorySweep() {
  if (sweepTimer) return stopHistorySweep();
  if (document.body.classList.contains('tl-hidden')) setTimelineHidden(false); // the sweep shows on the bar
  let y = 1940;
  timeline.setPlaying(true);
  sweepTimer = setInterval(() => {
    if (y > YEAR_MAX) {
      stopHistorySweep();
      sweepTo(null);
      return;
    }
    sweepTo([Math.max(YEAR_MIN, y), Math.min(YEAR_MAX, y + 4)]);
    y += 1;
  }, 450);
}

// Brushing the histogram by hand takes over from the automatic sweep.
document.getElementById('tl-canvas').addEventListener('pointerdown', stopHistorySweep);

/* ── Guided tour ───────────────────────────────────────── */
const TOUR = [
  'kenneth-arnold-1947', 'washington-dc-1952', 'kinross-moncla-1953', 'rb-47-1957', 'hill-abduction-1961',
  'portage-county-1966', 'minot-afb-1968', 'tehran-1976', 'rendlesham-1980', 'jal-1628-1986', 'belgian-wave-1990',
  'phoenix-lights-1997', 'nimitz-tic-tac-2004',
  'aguadilla-2013', 'gimbal-gofast-2015', 'north-american-shootdowns-2023',
].filter((id) => CASES.some((c) => c.id === id));
let tourTimer = null;
let tourPlayTimer = null;
let tourIndex = 0;
function tourStep() {
  const id = TOUR[tourIndex % TOUR.length];
  select(`case:${id}`, 'tour');
  clearTimeout(tourPlayTimer);
  tourPlayTimer = setTimeout(() => {
    if (tourTimer && trackLayer.current) trackLayer.play();
  }, 2600);
  toast(t('TOUR {i}/{n} — {title}', { i: tourIndex + 1, n: TOUR.length, title: CASES.find((c) => c.id === id).title }), 3500);
  tourIndex++;
  if (tourIndex >= TOUR.length) {
    tourTimer = setTimeout(stopTour, 18000);
    return;
  }
  tourTimer = setTimeout(tourStep, 18000);
}
function startTour() {
  if (flycam.orbiting) setOrbit(false);
  if (tourTimer) return stopTour();
  tourIndex = 0;
  tourTimer = true;
  document.body.classList.add('touring');
  document.getElementById('btn-tour').textContent = t('■ STOP');
  tourStep();
}
function stopTour() {
  if (!tourTimer) return;
  clearTimeout(tourTimer);
  clearTimeout(tourPlayTimer);
  tourTimer = null;
  document.body.classList.remove('touring');
  document.getElementById('btn-tour').textContent = t('▶ TOUR');
}

/* ── Map view: zoom about the screen centre, reset ─────── */
// Wheel and pinch zoom head for the point under the pointer, so the globe
// drifts off centre; these controls zoom along the view axis and reset.
const HOME_VIEW = { lon: -45, lat: 28, height: 17_500_000 };

function flyHome(duration = 1.8) {
  hideHover();
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(HOME_VIEW.lon, HOME_VIEW.lat, HOME_VIEW.height),
    orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
    duration,
  });
}

function resetView() {
  if (flycam.orbiting) setOrbit(false);
  stopTour();
  if (story.active) story.stop(true);
  if (trackLayer.witnessOn) toggleWitnessView(false);
  if (pb.follow.getAttribute('aria-pressed') === 'true') {
    pb.follow.setAttribute('aria-pressed', 'false');
    trackLayer.follow(false);
  }
  viewer.trackedEntity = undefined;
  zoomTarget = null;
  viewer.camera.cancelFlight();
  viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
  flyHome();
}

let zoomTarget = null; // where a running zoom is heading, so quick clicks add up

/* Grouping nearby markers into clusters: on by default, remembered per browser. */
function setGrouping(on, { save = true } = {}) {
  itemLayer.setGrouping(on);
  const b = document.querySelector('#map-controls [data-view="group"]');
  b?.setAttribute('aria-pressed', String(on));
  if (b) b.title = on ? t('Grouping nearby markers: on (C)') : t('Grouping nearby markers: off, every marker shown (C)');
  if (save)
    try {
      localStorage.setItem(GROUP_KEY, on ? '1' : '0');
    } catch {}
}
{
  let saved = null;
  try {
    saved = localStorage.getItem(GROUP_KEY);
  } catch {}
  setGrouping(saved !== '0', { save: false });
}

// Zooming out stays centred and levels the view as it rises (see app/zoom.js).
// Zooming in with the wheel is Cesium's own, toward the cursor.
const zoomer = createZoomOut(viewer, {
  blocked: () =>
    Boolean(viewer.trackedEntity) || !Cesium.Matrix4.equals(viewer.camera.transform, Cesium.Matrix4.IDENTITY) || story.active || trackLayer.witnessOn,
});
viewer.container.addEventListener(
  'wheel',
  (e) => {
    if (e.deltaY <= 0) return zoomer.cancel();
    const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    const factor = 1.35 ** Math.min(4, Math.max(0.05, px / 100)); // one wheel notch ≈ ×1.35
    hideHover();
    zoomTarget = null;
    if (zoomer.zoomOut(factor)) {
      e.preventDefault();
      e.stopPropagation(); // keep it from Cesium's zoom, which backs away from the cursor
    }
  },
  { capture: true, passive: false },
);
viewer.container.addEventListener(
  'pointerdown',
  () => {
    zoomer.cancel();
    if (flycam.orbiting) setOrbit(false);
  },
  { capture: true },
);

// Arrow keys fly the camera, O orbits the middle of the screen or, from far out, turns the Earth (see app/flycam.js).
const flycam = createFlycam(viewer, {
  blocked: () => Boolean(viewer.trackedEntity) || story.active || trackLayer.witnessOn,
  onMove: () => {
    hideHover();
    render.request();
  },
});
render.keepAliveWhile(() => flycam.orbiting || flycam.moving);
function setOrbit(on) {
  const now = on ? flycam.toggleOrbit() || flycam.orbiting : (flycam.stopOrbit(), false);
  document.body.classList.toggle('orbiting', Boolean(now));
  if (on && !now) toast('Nothing to orbit here', 1500);
  else if (on && flycam.spinning) toast('Turning the Earth — press O or touch the globe to stop', 2200);
  else if (on) toast('Orbiting — press O or touch the globe to stop', 2200);
}
window.addEventListener('keyup', (e) => flycam.key(e, false));
window.addEventListener('blur', () => flycam.release());

/* A random case with something to see: a flight path or strong evidence. */
function surpriseMe() {
  const pool = CASE_ITEMS.filter((i) => i.hasTrack || evidenceScore(i.evidence, i.hasTrack) >= 6);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick) select(pick.key, 'list');
}
document.getElementById('btn-random').addEventListener('click', surpriseMe);

/* First visit: a small card with places to start. Shown once per browser. */
const WELCOME_KEY = 'gods-eye-uap:welcomed';
const welcome = document.getElementById('welcome');
function closeWelcome() {
  if (welcome.hidden) return;
  welcome.hidden = true;
  try {
    localStorage.setItem(WELCOME_KEY, '1');
  } catch {}
}
// Returning visitors hear once about what changed since they were here.
const RELEASE_KEY = 'gods-eye-uap:release';
function maybeWelcome() {
  let seen = false;
  let release = null;
  try {
    seen = Boolean(localStorage.getItem(WELCOME_KEY));
    release = localStorage.getItem(RELEASE_KEY);
    localStorage.setItem(RELEASE_KEY, RELEASE);
  } catch {}
  if (navigator.webdriver || EMBED) return;
  if (!seen && !location.hash && !state.selected && !params.get('open')) welcome.hidden = false;
  else if (seen && release !== RELEASE)
    toast('New in 3.2: 20 more cases, from 1886 to this month, and a measuring tool for distance, direction and height (X)', 7000);
}
/* On a phone, once: the app is roomier on a computer. It sits over the welcome card, which is there when it is closed. */
const PHONE_NOTE_KEY = 'gods-eye-uap:phone-note';
const phoneNote = document.getElementById('phone-note');
function maybePhoneNote() {
  if (navigator.webdriver || EMBED || !matchMedia(PHONE).matches) return;
  try {
    if (localStorage.getItem(PHONE_NOTE_KEY)) return;
  } catch {}
  phoneNote.hidden = false;
  phoneNote.querySelector('button').focus();
}
function closePhoneNote() {
  phoneNote.hidden = true;
  try {
    localStorage.setItem(PHONE_NOTE_KEY, '1');
  } catch {}
}
phoneNote.addEventListener('click', (e) => {
  if (e.target === phoneNote || e.target.closest('[data-phone-note]')) closePhoneNote();
});
phoneNote.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Tab') {
    e.preventDefault(); // one button: Tab stays on it, Esc closes
    e.stopPropagation();
    if (e.key === 'Escape') closePhoneNote();
  }
});
welcome.addEventListener('click', (e) => {
  const b = e.target.closest('[data-welcome]');
  if (!b) return;
  if (b.dataset.welcome !== 'install') closeWelcome();
  const go = { install: () => document.getElementById('btn-install').click(), tour: startTour, nimitz: () => select('case:nimitz-tic-tac-2004', 'list'), random: surpriseMe, explain: () => openExplainNow() }[b.dataset.welcome];
  go?.();
});

/* Clean view: every panel out of the way, only the globe (F). */
function setCleanView(on = !document.body.classList.contains('clean')) {
  document.body.classList.toggle('clean', on);
  document.getElementById('clean-exit').hidden = !on;
  render.request();
}
document.getElementById('clean-exit').addEventListener('click', () => setCleanView(false));

/** Opening a record takes the camera: back to the Earth, stop orbiting, and bring the panels back to show it. */
function focusRecord() {
  leaveMoon();
  if (flycam.orbiting) setOrbit(false);
  if (document.body.classList.contains('clean')) setCleanView(false);
}
// Level the view after a zoom-out gesture Cesium handles itself (a pinch, a
// right-button drag), but leave a deliberate tilt from high up alone.
let zoomGestureAt = -1e9;
const markZoomGesture = () => (zoomGestureAt = performance.now());
viewer.container.addEventListener('touchmove', (e) => e.touches.length >= 2 && markZoomGesture(), { capture: true, passive: true });
viewer.container.addEventListener('pointerup', (e) => e.button === 2 && markZoomGesture(), { capture: true });
viewer.camera.moveEnd.addEventListener(() => {
  if (performance.now() - zoomGestureAt < 2500) zoomer.levelIfHigh();
});

/* ── Compass and tilt: the needle follows the heading, and the buttons turn or tilt the view about the middle of the screen ── */
const TILT_PITCH = Cesium.Math.toRadians(-45);
const compassButton = document.querySelector('#map-controls [data-view="north"]');
const tiltButton = document.querySelector('#map-controls [data-view="tilt"]');
const isTilted = () => viewer.camera.pitch > Cesium.Math.toRadians(-80);
const cameraBusy = () => toast('Not while the camera follows something', 2200);

function northUp() {
  hideHover();
  if (!zoomer.orient({ heading: 0 })) cameraBusy();
}

function toggleTilt() {
  hideHover();
  if (!isTilted() && viewer.camera.positionCartographic.height > LEVEL_FROM) return toast('Zoom in closer to tilt the view', 2200);
  if (!zoomer.orient({ pitch: isTilted() ? -Math.PI / 2 : TILT_PITCH })) cameraBusy();
}

let shownHeading = null;
let shownTilt = null;
viewer.scene.postRender.addEventListener(() => {
  const heading = Math.round(Cesium.Math.toDegrees(viewer.camera.heading) * 2) / 2;
  if (heading !== shownHeading) {
    shownHeading = heading;
    compassButton.firstElementChild.style.transform = `rotate(${-heading}deg)`;
    compassButton.classList.toggle('level', Math.min(heading, 360 - heading) < 1);
  }
  const tilted = isTilted();
  if (tilted !== shownTilt) {
    shownTilt = tilted;
    tiltButton.setAttribute('aria-pressed', String(tilted));
    tiltButton.title = tilted ? t('Tilted: look straight down again (P)') : t('Tilt the view: look at the ground from an angle (P)');
  }
});

function zoomView(dir) {
  hideHover();
  const cam = viewer.camera;
  if (dir < 0 && zoomer.zoomOut(2)) {
    zoomTarget = null;
    return;
  }
  // Chase cam and story orbits look at a target: zoom toward it.
  if (viewer.trackedEntity || !Cesium.Matrix4.equals(cam.transform, Cesium.Matrix4.IDENTITY)) {
    const d = Cesium.Cartesian3.magnitude(cam.position);
    return dir > 0 ? cam.zoomIn(d * 0.4) : cam.zoomOut(d * 0.6);
  }
  const from = zoomTarget || cam.positionWC.clone();
  const orientation = { heading: cam.heading, pitch: cam.pitch, roll: cam.roll };
  const direction = cam.directionWC.clone();
  cam.cancelFlight();
  const carto = Cesium.Cartographic.fromCartesian(from);
  const ground = viewer.scene.globe.getHeight(carto) ?? 0;
  const h = Math.max(1, carto.height - Math.max(0, ground));
  if ((dir < 0 && carto.height > 40e6) || (dir > 0 && h < 150)) return;
  const move = dir > 0 ? h * 0.5 : -h;
  const target = Cesium.Cartesian3.add(from, Cesium.Cartesian3.multiplyByScalar(direction, move, new Cesium.Cartesian3()), new Cesium.Cartesian3());
  zoomTarget = target;
  const done = () => {
    if (zoomTarget === target) zoomTarget = null;
  };
  cam.flyTo({ destination: target, orientation, duration: 0.45, easingFunction: Cesium.EasingFunction.QUADRATIC_OUT, complete: done, cancel: done });
}

document.getElementById('map-controls').addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]');
  if (!b) return;
  if (b.dataset.view === 'home') resetView();
  else if (b.dataset.view === 'near') nearMe();
  else if (b.dataset.view === 'north') northUp();
  else if (b.dataset.view === 'tilt') toggleTilt();
  else if (b.dataset.view === 'measure') measuring.toggle();
  else if (b.dataset.view === 'group') {
    setGrouping(!itemLayer.grouping);
    toast(itemLayer.grouping ? 'Grouping nearby markers' : 'Showing every marker', 1800);
  }
  else zoomView(b.dataset.view === 'in' ? 1 : -1);
});

/* ── Top bar & keyboard ────────────────────────────────── */
document.getElementById('btn-tour').addEventListener('click', () => {
  leaveMoon(); // the tour is of the Earth
  startTour();
});
const openFiles = () =>
  openGovFiles(
    {
      cases: CASE_ITEMS.length,
      official: officialItems.length,
      bluebook: bluebook ? bluebook.records.length.toLocaleString() : '10,515',
      geipan: geipan ? geipan.records.length.toLocaleString() : '2,768',
      bluebookPlaced: bluebook ? placedCount(bluebook.records) : null, // once loaded, as the layer counts them
      geipanPlaced: geipan ? placedCount(geipan.records) : null,
      mufon: mufon ? mufon.issues.length : 485,
      nuforc: nuforc ? nuforc.count.toLocaleString() : '80,332',
    },
    officialMeta ? officialMeta.items.filter((o) => !o.location) : [],
    ensureMufon(),
    openSearchJournals,
  );
document.getElementById('btn-files').addEventListener('click', openFiles);
document.getElementById('btn-stats').addEventListener('click', () => openStatsNow());
/** Space & Moon: reports from orbit, from the Moon and from deep space. */
function openSpaceNow(focus) {
  hideHover();
  loadSpace().then(({ openSpace }) => openSpace({
    base: BASE,
    officialById,
    focus,
    onMoonGlobe: () => openMoonNow(),
    onFly: ({ lat, lon }) => {
      leaveMoon();
      deselect();
      viewer.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(lon, lat, 2_800_000), duration: 2.5 });
    },
  }), () => {});
}

/**
 * The Moon map: a full-screen globe of the Moon. The Earth globe stops
 * drawing while it is open, and the address follows it (#/moon, #/moon/<id>)
 * so Back closes it and a link opens it.
 */
let moonPushed = false; // this visit added a history entry for the map
function openMoonNow(focus) {
  if (isMoonOpen()) return void openMoon({ focus });
  hideHover();
  stopTour();
  if (flycam.orbiting) setOrbit(false);
  stopHistorySweep(); // the sweep through the years is the Earth's
  deselect({ keepHash: true });
  viewer.useDefaultRenderLoop = false;
  if (!MOON_ROUTE.test(location.hash)) {
    setHash(`#/moon${focus ? `/${encodeURIComponent(focus)}` : ''}`);
    moonPushed = true;
  }
  openMoon({
    base: BASE,
    officialById,
    focus,
    profile: deviceProfile(),
    mode: effects.mode,
    lighting: lightMode,
    onRoute: (id) => history.replaceState(history.state, '', `${location.pathname}${location.search}#/moon${id ? `/${encodeURIComponent(id)}` : ''}`),
    onFly: ({ lat, lon }) => {
      leaveMoon();
      viewer.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(lon, lat, 2_800_000), duration: 2.5 });
    },
    onClose: () => {
      viewer.useDefaultRenderLoop = true;
      markWorld();
      render.request();
      // Leave the address as it was: step back over the entry the map added, or clear it.
      if (MOON_ROUTE.test(location.hash)) {
        if (moonPushed) history.back();
        else history.replaceState(history.state, '', `${location.pathname}${location.search}`);
      }
      moonPushed = false;
    },
  }).catch(() => {
    // The map could not be fetched (it has said so): stay on the Earth.
    viewer.useDefaultRenderLoop = true;
    render.request();
    if (MOON_ROUTE.test(location.hash)) {
      if (moonPushed) history.back();
      else history.replaceState(history.state, '', `${location.pathname}${location.search}`);
    }
    moonPushed = false;
  });
  markWorld();
}
/** Back to the Earth because something there was asked for: the Moon's address is replaced rather than stepped back over. */
function leaveMoon() {
  if (!isMoonOpen()) return;
  moonPushed = false;
  closeMoon({ silent: true });
}
/** EARTH | MOON in the top bar (and U): which world is showing. */
function markWorld() {
  const moon = isMoonOpen();
  for (const b of document.querySelectorAll('#world-switch [data-world]')) b.setAttribute('aria-checked', String((b.dataset.world === 'moon') === moon));
}
function showWorld(world) {
  measuring.stop(); // its marks are on the Earth
  if (world === 'moon') openMoonNow();
  else closeMoon();
}
document.getElementById('world-switch').addEventListener('click', (e) => {
  const b = e.target.closest('[data-world]');
  if (b) showWorld(b.dataset.world);
});
document.getElementById('btn-space').addEventListener('click', () => openSpaceNow());
document.getElementById('btn-log').addEventListener('click', openLog);
document.getElementById('btn-explain').addEventListener('click', () => openExplainNow());
const openAboutModal = (options) =>
  openAbout({ officialGenerated: officialMeta?.generated, bluebookGenerated: bluebook?.meta?.generated }, options);
document.getElementById('btn-about').addEventListener('click', () => openAboutModal());
// In an embed, the way out: the full app at the same place, in a new tab.
{
  const open = document.getElementById('embed-open');
  // Set when the link is reached (pointer, focus, press), so a middle click or "open in a new tab" carries the place too.
  const aim = () => (open.href = withoutEmbed(location.href));
  for (const type of ['pointerenter', 'pointerdown', 'focus', 'contextmenu', 'click']) open.addEventListener(type, aim);
}

/* ── Map settings: OSM buildings and the user's own Google key ── */
function openMapSettingsNow() {
  openMapSettings({
    styles: Object.entries(BASEMAPS).map(([id, m]) => [id, m.label]),
    lightModes: Object.entries(LIGHT_MODES),
    lighting: lightMode,
    onLighting: (m) => setLighting(m),
    style: basemap.style,
    names: basemap.names,
    onStyle: async (s) => {
      await basemap.setStyle(s);
      if (basemap.style !== s) toast('That map could not be loaded right now', 3000);
    },
    onNames: (on) => basemap.setNames(on),
    buildingsOn: state.layers.buildings,
    photoreal: { active: photoreal.active, source: photoreal.source },
    hasStoredKey: Boolean(storedGoogleKey()),
    envKey: hasEnvGoogleKey(),
    ionToken: hasIonToken(),
    onBuildings: (on) => setLayer('buildings', on),
    onSaveKey: async (key) => {
      const r = await photoreal.load({ key });
      if (r.ok) saveGoogleKey(key);
      else if (photoreal.configured) await photoreal.load();
      return r;
    },
    onRemoveKey: async () => {
      saveGoogleKey('');
      photoreal.unload();
      if (photoreal.configured) await photoreal.load();
    },
    onPhotoreal: async (on) => (on ? photoreal.load() : (photoreal.unload(), { ok: true })),
    reopen: openMapSettingsNow,
  });
}
document.getElementById('btn-map').addEventListener('click', () => {
  leaveMoon(); // the Earth's map settings
  openMapSettingsNow();
});

/* Language: the picker in the top bar; what the pages translate on their own stays, what was built in code is redrawn. */
{
  const pick = document.getElementById('lang');
  pick.replaceChildren(...LANGUAGES.map((l) => Object.assign(document.createElement('option'), { value: l.code, textContent: l.name, lang: l.code })));
  pick.value = language();
  pick.addEventListener('change', () => setLanguage(pick.value));
  onLanguageChange((code) => {
    pick.value = code;
    renderLayersNow();
    renderFilters();
    renderActiveFilters();
    refresh();
    setGrouping(itemLayer.grouping, { save: false });
    if (targetPhrase) setTarget(targetPhrase);
    if (!pb.bar.classList.contains('hidden')) setPovTitle();
    render.request();
    document.getElementById('btn-tour').textContent = tourTimer ? t('■ STOP') : t('▶ TOUR');
    redrawDossier(); // the open record's text was written in the old language
    shownTilt = null; // the tilt button's title was written in code, so write it again
    labelWitnessView();
    viewer.scene.requestRender();
  });
}

/* Save to the home screen: one tap where the browser allows it, otherwise the steps. */
createInstall({
  button: document.getElementById('btn-install'),
  onHelp: (platform) => openInstallHelp(installSteps(platform)),
  onInstalled: () => toast('Installed. Open God’s Eye from your home screen.', 4500),
});

function neighbour(delta) {
  const keys = [...document.querySelectorAll('#case-list [data-key]')].map((li) => li.dataset.key);
  if (!keys.length) return;
  const i = keys.indexOf(state.selected);
  const next = i < 0 ? (delta > 0 ? 0 : keys.length - 1) : (i + delta + keys.length) % keys.length;
  select(keys[next], 'list');
}

const MODES = ['normal', 'nvg', 'flir', 'ironbow', 'crt', 'noir', 'snow'];
// An embed hides the years bar and the clean view's way out (see the CSS), so their keys would change the page
// with nothing on screen to say so or to undo it.
const hiddenInEmbed = (e) => EMBED && ['y', 'f'].includes(e.key.toLowerCase());
/** A held letter, digit or Space repeats the key: for a toggle (T, H, O, C, D, Space…) that flickers it on and off. Arrows, Shift and [ ] keep repeating. */
const repeatedToggle = (e) => e.repeat && /^[a-z0-9? /`]$/i.test(e.key);
/** Keys on the Moon: it has its own for turning, zooming and its list (ui/moonview.js); these are the ones the two worlds share. */
function moonKey(e, typing) {
  const dialog = document.getElementById('modal-root').children.length;
  if (e.key === 'Escape') {
    if (dialog) return backModal();
    if (document.body.classList.contains('clean')) return setCleanView(false);
    return showWorld('earth');
  }
  if (typing || dialog || e.metaKey || e.ctrlKey || e.altKey || hiddenInEmbed(e) || repeatedToggle(e)) return;
  const k = e.key.toLowerCase();
  if (/^[1-7]$/.test(e.key)) setMode(MODES[Number(e.key) - 1]);
  else if (k === 'u') showWorld('earth');
  else if (k === 't') {
    leaveMoon();
    startTour();
  } else if (k === 'd') nextLighting();
  else if (k === 'h') document.body.classList.toggle('hud-off');
  else if (k === 'f') setCleanView();
  else if (e.key === '?') openAboutModal({ keys: true }); // "? for all shortcuts": open at them
  else if (k === 'g') openFiles();
  else if (k === 's') openStatsNow();
  else if (k === 'k') openSpaceNow();
  else if (k === 'l') openLog();
  else if (k === 'e') openExplainNow();
  else if (k === 'm') {
    leaveMoon(); // the Earth's map settings, as the MAP button does
    openMapSettingsNow();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.isComposing) return; // Esc or Enter inside an input method's composition belongs to it, not to the app
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (isMoonOpen()) return moonKey(e, typing);
  if (e.key === 'Escape') {
    if (document.getElementById('modal-root').children.length) return backModal();
    // In the search box Esc clears the words first (as on the Moon), and does not close the case file beside it.
    const box = document.getElementById('search');
    if (e.target === box && box.value) {
      box.value = '';
      return update({ search: '' }, 'search');
    }
    if (measuring.on) return measuring.stop();
    if (story.active) return story.stop();
    if (trackLayer.witnessOn) return toggleWitnessView(false);
    if (tourTimer) return stopTour();
    if (!welcome.hidden) return closeWelcome();
    if (flycam.orbiting) return setOrbit(false);
    if (document.body.classList.contains('clean')) return setCleanView(false);
    return deselect();
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.getElementById('modal-root').children.length) return; // a dialog is open
  if (hiddenInEmbed(e) || repeatedToggle(e)) return;
  // Arrow keys fly the camera unless a list or control has the focus.
  const onGlobe = e.target === document.body || e.target.closest?.('#globe');
  if (onGlobe && flycam.key(e, true)) {
    e.preventDefault();
    return;
  }
  if (e.key === 'Shift') return flycam.key(e, true);
  if (e.key === ' ' && e.target.closest?.('button, a, summary, [role="option"], [tabindex]:not(body)')) return;
  if (/^[1-7]$/.test(e.key)) setMode(MODES[Number(e.key) - 1]);
  else if (e.key === '/') {
    e.preventDefault();
    document.getElementById('search').focus();
  } else if (e.key === '[') neighbour(-1);
  else if (e.key === ']') neighbour(1);
  else if (e.key === ' ') {
    e.preventDefault();
    if (trackLayer.current) pb.play.click();
    else if (!EMBED) toggleHistorySweep(); // the years bar it plays on is hidden in an embed
  } else if (e.key.toLowerCase() === 't') startTour();
  else if (e.key.toLowerCase() === 'g') openFiles();
  else if (e.key.toLowerCase() === 'l') openLog();
  else if (e.key.toLowerCase() === 'e') openExplainNow();
  else if (e.key.toLowerCase() === 'h') document.body.classList.toggle('hud-off');
  else if (e.key === '?') openAboutModal({ keys: true }); // "? for all shortcuts": open at them
  else if (e.key.toLowerCase() === 'm') openMapSettingsNow();
  else if (e.key.toLowerCase() === 'v' && trackLayer.current && trackLayer.witnessLabel) toggleWitnessView();
  else if (e.key.toLowerCase() === 'r') resetView();
  else if (e.key.toLowerCase() === 'n') nearMe();
  else if (e.key.toLowerCase() === 'b') northUp();
  else if (e.key.toLowerCase() === 'p') toggleTilt();
  else if (e.key.toLowerCase() === 'x') measuring.toggle();
  else if (e.key.toLowerCase() === 's') openStatsNow();
  else if (e.key.toLowerCase() === 'k') openSpaceNow();
  else if (e.key.toLowerCase() === 'u') openMoonNow();
  else if (e.key.toLowerCase() === 'c') setGrouping(!itemLayer.grouping);
  else if (e.key.toLowerCase() === 'o') setOrbit(!flycam.orbiting);
  else if (e.key.toLowerCase() === 'd') nextLighting();
  else if (e.key.toLowerCase() === 'f') setCleanView();
  else if (e.key === '`') {
    viewer.scene.debugShowFramesPerSecond = !viewer.scene.debugShowFramesPerSecond;
    render.request();
  }
  else if (e.key.toLowerCase() === 'y') setTimelineHidden(!document.body.classList.contains('tl-hidden'));
  else if (e.key === '+' || e.key === '=') zoomView(1);
  else if (e.key === '-' || e.key === '_') zoomView(-1);
});

/* ── HUD ───────────────────────────────────────────────── */
const hud = {
  utc: document.getElementById('hud-utc'),
  cam: document.getElementById('hud-cam'),
  mgrs: document.getElementById('hud-mgrs'),
  alt: document.getElementById('hud-alt'),
  map: document.getElementById('hud-map'),
};
setInterval(() => {
  const playing = trackLayer.current && (trackLayer.playing || trackLayer.progress() > 0);
  const clockText = () => Cesium.JulianDate.toDate(viewer.clock.currentTime).toISOString().slice(0, 19).replace('T', ' ');
  hud.utc.textContent = playing
    ? `▶ ${clockText()}`
    : sceneMoment
      ? `◷ ${clockText()}${sceneMoment.approx ? ' ≈' : ''}`
      : new Date().toISOString().slice(0, 19).replace('T', ' ');
  const c = viewer.camera.positionCartographic;
  hud.cam.textContent = formatDMS(Cesium.Math.toDegrees(c.latitude), Cesium.Math.toDegrees(c.longitude));
  // The military grid under the camera, as fine as the height makes sense: the square from far out, the metre from close in.
  const digits = c.height > 2e6 ? 0 : c.height > 3e5 ? 1 : c.height > 3e4 ? 2 : c.height > 3e3 ? 3 : c.height > 300 ? 4 : 5;
  hud.mgrs.textContent = toMgrs(Cesium.Math.toDegrees(c.latitude), Cesium.Math.toDegrees(c.longitude), digits) || '—';
  hud.alt.textContent = c.height > 1e4 ? `${(c.height / 1000).toFixed(0)} KM` : `${Math.round(c.height)} M`;
  hud.map.textContent = `${viewer.__mapName || ''}${lightMode !== 'off' ? ` · ${lightMode.toUpperCase()}` : ''}`; // off is the usual state, so only a chosen lighting is named
}, 250);

/* ── Start ─────────────────────────────────────────────── */
bindList({ onSelect: (key) => select(key, 'list') });
renderFilters();
renderLayersNow();
refresh();

/* On this day: the cases that happened on today's date, above the list. */
{
  const el = document.getElementById('on-this-day');
  const today = new Date();
  const cases = onThisDay(CASE_ITEMS.map((i) => i.ref), today);
  if (cases.length) {
    // The date is written in the interface language, so it is drawn again when that changes.
    const draw = () => {
      const day = upper(today.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }));
      mount(el, html`<div class="otd-head"><span class="section-label">ON THIS DAY</span><span class="mono dim">${day}</span></div><ul>${cases.slice(0, 4).map((c) => html`<li><button type="button" class="link-btn" data-otd="${c.id}"><span class="mono">${c.date.slice(0, 4)}</span> ${c.title}</button></li>`)}</ul>`);
    };
    draw();
    onLanguageChange(draw);
    el.classList.remove('hidden');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-otd]');
      if (b) select(`case:${b.dataset.otd}`, 'list');
    });
  }
}

/* ── Place search (Photon, keyless) ────────────────────── */
const placeList = document.getElementById('place-results');
// The "search inside the journals" row works whether or not place search answered.
placeList.addEventListener('click', (e) => {
  if (e.target.closest('[data-journals]')) openSearchJournals(document.getElementById('search').value.trim());
});
let placeTimer = null;
let placeAbort = null;
subscribe((s, reason) => {
  // 'reset' clears the search too: a lookup still waiting or in flight must not answer for the old words.
  if (reason !== 'search' && reason !== 'reset') return;
  clearTimeout(placeTimer);
  placeAbort?.abort();
  const q = s.search;
  if (!q || q.length < 3 || q.startsWith('#')) return mount(placeList, html``);
  // Typed or pasted coordinates are a place already: no lookup, and the row works offline.
  const where = parseCoordinates(q);
  if (where) {
    const coords = formatCoordinates(where.lat, where.lon);
    mount(placeList, html`<li><button type="button" data-coords><span aria-hidden="true">⌖</span> <span>${coords} <span class="dim">· ${t('Everything reported near here')}</span></span><span class="go">FLY</span></button></li>`);
    placeList.onclick = (e) => {
      if (!e.target.closest('[data-coords]')) return;
      hideHover();
      document.getElementById('search').value = '';
      update({ search: '' }, 'search');
      showNearby(where.lat, where.lon, coords);
    };
    return;
  }
  // Searching the journals' full text is always offered for a real word.
  const journalRow = q.length >= 4 ? html`<li><button type="button" data-journals>⌕ <span>${t('Search the journals and government files for “{q}”', { q })}</span><span class="go">TEXT</span></button></li>` : '';
  mount(placeList, journalRow);
  placeTimer = setTimeout(async () => {
    placeAbort = new AbortController();
    try {
      const places = await searchPlaces(q, { signal: placeAbort.signal });
      mount(
        placeList,
        html`${journalRow}${places.map(
          (p, i) => html`<li><button type="button" data-place="${i}">⌖ <span>${p.name}${p.detail ? html` <span class="dim">· ${p.detail}</span>` : ''}</span><span class="go">FLY</span></button></li>`,
        )}`,
      );
      placeList.onclick = (e) => {
        const b = e.target.closest('[data-place]');
        if (!b) return;
        const p = places[Number(b.dataset.place)];
        const [w, n, east, sth] = p.extent || [];
        hideHover();
        viewer.camera.flyTo({
          destination: p.extent
            ? Cesium.Rectangle.fromDegrees(w, sth, east, n)
            : Cesium.Cartesian3.fromDegrees(p.lon, p.lat, 40000),
          duration: 2.5,
        });
        const input = document.getElementById('search');
        input.value = '';
        update({ search: '' }, 'search');
        showNearby(p.lat, p.lon, p.name, { fly: false });
      };
    } catch (error) {
      if (error.name === 'AbortError') return; // a newer search took over
      console.warn('[places]', error);
      // Say so, rather than an empty list that reads as "no such place".
      mount(placeList, html`${journalRow}<li class="offline" role="status">${t('Place search could not be reached; coordinates typed here still work.')}</li>`);
    }
  }, 450);
});

/* ── Shareable camera view: ?view=lon,lat,height,heading,pitch ── */
let viewTimer = null;
viewer.camera.moveEnd.addEventListener(() => {
  clearTimeout(viewTimer);
  viewTimer = setTimeout(() => {
    const c = viewer.camera.positionCartographic;
    const deg = Cesium.Math.toDegrees;
    const v = [deg(c.longitude).toFixed(4), deg(c.latitude).toFixed(4), Math.round(c.height), Math.round(deg(viewer.camera.heading)) % 360, Math.round(deg(viewer.camera.pitch))].join(',');
    const u = new URL(location.href);
    u.searchParams.set('view', v);
    history.replaceState(history.state, '', u);
  }, 700);
});
function viewFromParam(value) {
  const v = parseView(value);
  if (!v) return false;
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(v.lon, v.lat, v.h),
    orientation: { heading: Cesium.Math.toRadians(v.heading), pitch: Cesium.Math.toRadians(v.pitch), roll: 0 },
  });
  return true;
}

const params = new URLSearchParams(location.search);
/**
 * ?open=<what> opens one of the app's screens on load: the targets of the
 * installed app's shortcuts and of links that say "check your sighting here".
 */
const OPEN_TARGETS = {
  explain: () => openExplainNow(),
  stats: () => openStatsNow(),
  files: () => openFiles(),
  space: () => openSpaceNow(),
  log: () => openLog(),
  about: () => openAboutModal(),
  tour: () => startTour(),
  random: () => surpriseMe(),
  surprise: () => surpriseMe(),
};
const openTarget = Object.keys(OPEN_TARGETS).includes(params.get('open')) ? OPEN_TARGETS[params.get('open')] : null;
if (params.get('mode')) setMode(params.get('mode'));
if (params.get('layers'))
  for (const l of params.get('layers').split(',')) if (Object.hasOwn(state.layers, l)) setLayer(l, true);

routing = true;
const routed = routeFromHash();
routing = false;
updateBackButton();
if (!routed && !viewFromParam(params.get('view'))) flyHome(2.5);
// The loading screen follows the first imagery tiles, then gets out of the way.
{
  const loading = document.getElementById('loading');
  let peak = 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    loadingStep(t('READY'), 100);
    loadStarSky(viewer, BASE, { small: deviceProfile().low }); // the first tiles are in: the sky no longer competes with them
    setTimeout(() => {
      loading.classList.add('done');
      if (!routeToMoon()) routeToSpace();
      maybeWelcome();
      maybePhoneNote();
      openTarget?.();
      // Compile the picking shaders while idle, so the first hover doesn't stall.
      const warm = () => viewer.scene.pick(new Cesium.Cartesian2(viewer.canvas.clientWidth / 2, viewer.canvas.clientHeight / 2));
      (window.requestIdleCallback || setTimeout)(warm, { timeout: 3000 });
    }, 250);
    removeProgress();
  };
  loadingStep(t('ACQUIRING IMAGERY…'), 60);
  const removeProgress = viewer.scene.globe.tileLoadProgressEvent.addEventListener((pending) => {
    peak = Math.max(peak, pending);
    if (peak) loadingStep(t('ACQUIRING IMAGERY…'), Math.round(60 + 40 * (1 - pending / peak)));
    if (peak && pending === 0) finish();
  });
  setTimeout(finish, 6000); // never hold the page for slow tiles
}

// Installable app: cache the app shell and data for quick reopening and offline use.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const registerSw = () => navigator.serviceWorker.register(`${BASE}sw.js`).catch((e) => console.warn('[sw]', e));
  // The app gets here after the globe starts, usually after the page's load event.
  if (document.readyState === 'complete') registerSw();
  else window.addEventListener('load', registerSw, { once: true });
}

setTopH();
document.body.classList.remove('booting'); // the panels are filled: show them (under the loading screen until it fades)

// Expose for debugging and automated screenshots.
window.__uap = { viewer, moonGlobe, showNearby, setGrouping, select, selectBlueBook, selectGeipan, selectMufonPage, selectJournalPage, resetView, zoomView, northUp, toggleTilt, setMode, setLayer, state, startTour, trackLayer, showLaunchPad: (i) => renderLaunchPad(launchLayer.info(i)),
  // Used by scripts/build-cards.mjs to render the case pages' preview images.
  zoomer: () => zoomer,
  // Used by the demo and README capture scripts.
  basemap, setLighting, setOrbitDay, setCleanView,
  Cesium,
  cardFor: async (key, url) => (await makeCard(itemByKey(key), url)).toDataURL('image/jpeg', 0.84) };
