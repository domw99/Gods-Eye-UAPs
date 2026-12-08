import { html, mount, raw, remount } from '../util/dom.js';
import { t, plural, translateDom } from '../i18n/index.js';
import { glyphSvg } from '../layers/glyphs.js';
import { EVIDENCE, STATUS, SHAPES, evidenceScore } from '../data/taxonomy.js';
import { state, update, toggleIn, setLayer, filtersActive, resetFilters, DEFAULT_LAYERS } from '../state.js';
import { itemColor } from '../layers/items.js';
import { rove, bindListbox, revealRow } from '../app/listbox.js';

/** Left rail: search, layer toggles, evidence/status filters and results. */
export const LAYER_DEFS = [
  { id: 'cases', name: 'Case files', sub: 'Curated encounters with reconstructed paths', color: '#00d4ff' },
  { id: 'official', name: 'Official U.S. footage', sub: 'PURSUE / AARO releases via DVIDS', color: '#ff5ce1' },
  // `placed`: the count is of the files with a place to draw, fewer than the archive holds (the Files and Stats totals).
  { id: 'bluebook', name: 'Project Blue Book', sub: 'USAF case files 1947–1969 (scans)', color: '#ffb547', placed: true },
  { id: 'geipan', name: 'GEIPAN (France)', sub: 'French space agency files 1937–2018 · A–D findings', color: '#5f8bff', placed: true },
  { id: 'mufon', name: 'MUFON files', sub: 'MUFON UFO Journal 1967–2008 · places named', color: '#b58cff' },
  { id: 'journals', name: 'Research archives', sub: 'APRO, NICAP & CUFOS journals, MUFON chapters · places named', color: '#3fd4b0' },
  { id: 'nuforc', name: 'Civilian reports', sub: 'NUFORC, ~80k unverified reports', color: '#ff7a45' },
  { id: 'satellites', name: 'Live satellites', sub: 'Starlink, ISS & bright satellites now', color: '#7dd3ff' },
  { id: 'launches', name: 'Rocket launches', sub: 'Last 14 days and next 30 · Launch Library 2', color: '#ffcf5c' },
  { id: 'quakes', name: 'Earthquakes', sub: 'USGS, the last 24 hours · live', color: '#e6c37a' },
  { id: 'fireballs', name: 'Fireballs', sub: 'NASA, bright meteors since 1988 · bundled', color: '#fff3b0' },
  { id: 'airspace', name: 'Military airspace', sub: 'U.S. restricted, warning & training areas (FAA)', color: '#ff9f1c' },
  { id: 'drones', name: 'Drone restrictions', sub: 'FAA no-drone zones over U.S. bases and federal sites, today', color: '#ff5c7a' },
  { id: 'nuclear', name: 'Nuclear sites', sub: 'Power plants, reactors, weapons & test sites · Wikidata', color: '#5cffa1' },
  { id: 'bases', name: 'Military bases', sub: 'Air, naval & missile bases as listed today · Wikidata', color: '#c9d16a' },
  { id: 'buildings', name: '3D buildings', sub: 'OpenStreetMap, no key needed · zoom into a city', color: '#b7c2ce' },
  { id: 'user', name: 'My sightings', sub: 'Stored only in this browser', color: '#c6ff5c' },
];

const EVIDENCE_FILTERS = [
  'video', 'photo', 'radar', 'sensor-data', 'official-document', 'military-witness',
  'pilot-witness', 'police-witness', 'multiple-witnesses', 'physical-trace', 'medical', 'audio', 'em-effects',
];

const layersAreDefault = () => Object.entries(DEFAULT_LAYERS).every(([k, v]) => Boolean(state.layers[k]) === v);

/**
 * The layer switches filled a short panel (fourteen rows: no case was in sight on a laptop or a phone), so they fold
 * away like the filters. Folded, the heading still names the layers that are on, so none is on unseen. Open by
 * default only where there is room for them and the list below; the choice is remembered.
 */
const LAYERS_OPEN_KEY = 'gods-eye-uap:layers-open';
const roomForLayers = () => window.innerHeight >= 1100 && window.innerWidth > 720;
function layersOpenAtStart() {
  try {
    const saved = localStorage.getItem(LAYERS_OPEN_KEY);
    if (saved === '1' || saved === '0') return saved === '1';
  } catch {}
  return roomForLayers();
}
function setLayersOpen(open, { remember = true } = {}) {
  document.getElementById('layers-toggle')?.setAttribute('aria-expanded', String(open));
  document.getElementById('layers')?.toggleAttribute('hidden', !open);
  if (remember)
    try {
      localStorage.setItem(LAYERS_OPEN_KEY, open ? '1' : '0');
    } catch {}
}

/** A layer's count, saying what it counts where that is not the whole archive (some files have no place to show). */
function layerState(l, counts) {
  const n = counts[l.id] ?? '';
  return l.placed && /^\d/.test(String(n)) ? t('{n} on the map', { n }) : n;
}

export function renderLayers(counts) {
  document.getElementById('layers-reset')?.classList.toggle('hidden', layersAreDefault());
  // The folded heading: how many layers are on, and which (the names are translated by mount's pass).
  const on = LAYER_DEFS.filter((l) => state.layers[l.id]);
  const onCount = document.getElementById('layers-on');
  if (onCount) onCount.textContent = t('· {n} ON', { n: on.length });
  const summary = document.getElementById('layers-summary');
  if (summary) mount(summary, html`${on.map((l) => html`<span class="layer-chip" style="--c:${l.color}">${l.name}</span>`)}`);
  remount(
    document.getElementById('layers'),
    html`${LAYER_DEFS.map(
      (l) => html`<button class="layer" data-layer="${l.id}" aria-pressed="${state.layers[l.id] ? 'true' : 'false'}" style="color:${l.color}">
        ${glyphSvg(l.id) ? raw(glyphSvg(l.id)) : html`<span class="swatch"></span>`}
        <span style="color:var(--text-primary)"><span class="name">${l.name}</span><span class="sub">${l.sub}</span></span>
        <span class="state">${layerState(l, counts)}</span>
      </button>`,
    )}`,
  );
}

/** The filters in force, each removable, with one button to clear them all. */
export function renderActiveFilters() {
  const el = document.getElementById('active-filters');
  if (!el) return;
  const chips = [];
  if (state.search) chips.push(html`<button class="chip small on" data-clear="search" title="Clear the search">“${state.search}” ✕</button>`);
  if (state.yearRange) chips.push(html`<button class="chip small on" data-clear="years" title="${t('All years')}">${state.yearRange[0]}–${state.yearRange[1]} ✕</button>`);
  for (const e of state.evidence) chips.push(html`<button class="chip small on" data-clear-evidence="${e}">${t(EVIDENCE[e]?.label || e)} ✕</button>`);
  for (const k of state.shape) chips.push(html`<button class="chip small on" data-clear-shape="${k}">${t(SHAPES[k]?.label || k)} ✕</button>`);
  for (const k of state.status) chips.push(html`<button class="chip small on" data-clear-status="${k}">${t(STATUS[k]?.label || k)} ✕</button>`);
  if (state.starredOnly) chips.push(html`<button class="chip small on" data-clear="starred">${t('★ STARRED')} ✕</button>`);
  el.classList.toggle('hidden', !chips.length);
  remount(el, chips.length ? html`<span class="af-label">FILTERED BY</span>${chips}<button class="chip small af-reset" data-clear="all">RESET ALL</button>` : html``);
}

export function renderFilters() {
  const n = state.evidence.size + state.status.size + state.shape.size + (state.starredOnly ? 1 : 0);
  const stars = state.starred.size;
  remount(
    document.getElementById('starred-filter'),
    html`<button class="chip small ${state.starredOnly ? 'on' : ''}" data-starred-only aria-pressed="${state.starredOnly ? 'true' : 'false'}" ${stars || state.starredOnly ? '' : 'disabled'} title="${stars ? 'Show only the cases you starred' : 'Star a case (☆ in its file) to save it here'}">${t('★ STARRED ONLY · {n}', { n: stars })}</button>`,
  );
  document.getElementById('filter-count').textContent = n ? t('· {n} ACTIVE', { n }) : '';
  remount(
    document.getElementById('evidence-filters'),
    html`${EVIDENCE_FILTERS.map(
      (e) => html`<button class="chip small ${state.evidence.has(e) ? 'on' : ''}" data-evidence="${e}" title="${EVIDENCE[e].long}">${EVIDENCE[e].label}</button>`,
    )}`,
  );
  remount(
    document.getElementById('shape-filters'),
    html`${Object.entries(SHAPES).map(
      ([k, s]) => html`<button class="chip small ${state.shape.has(k) ? 'on' : ''}" data-shape="${k}">${s.label}</button>`,
    )}`,
  );
  remount(
    document.getElementById('status-filters'),
    html`${Object.entries(STATUS).map(
      ([k, s]) => html`<button class="chip small ${state.status.has(k) ? 'on' : ''}" data-status="${k}" title="${s.long}">${s.label}</button>`,
    )}`,
  );
}

const SORTERS = {
  'date-desc': (a, b) => b.date - a.date,
  'date-asc': (a, b) => a.date - b.date,
  evidence: (a, b) => evidenceScore(b.evidence, b.hasTrack) - evidenceScore(a.evidence, a.hasTrack) || b.date - a.date,
  name: (a, b) => a.title.localeCompare(b.title),
};

/** The items in the order the list shows them (and an export writes them). */
export const sortedItems = (items) => [...items].sort(SORTERS[state.sort] || SORTERS['date-desc']);

export function renderList(items) {
  const sorted = sortedItems(items);
  const list = document.getElementById('case-list');
  // Records, not cases: the list holds the official releases and your own sightings too, so it outnumbers the Case files layer.
  document.getElementById('case-count').textContent = plural(items.length, '{n} record shown', '{n} records shown');
  if (!sorted.length) {
    mount(
      list,
      html`<li class="case-empty">No records match these filters.${filtersActive() ? html`<br /><button class="chip small on" data-clear="all" style="margin-top:10px">RESET FILTERS</button>` : ''}</li>`,
    );
    return;
  }
  mount(
    list,
    html`${sorted.map((it) => {
      const y = it.date.getUTCFullYear();
      const badges = [];
      if (it.kind === 'official') badges.push(html`<span class="badge official">OFFICIAL</span>`);
      if (it.kind === 'user') badges.push(html`<span class="badge" style="color:#c6ff5c">MINE</span>`);
      badges.push(html`<span class="badge status-${it.status}">${STATUS[it.status]?.label || ''}</span>`);
      if (it.hasTrack) badges.push(html`<span class="badge path">FLIGHT PATH</span>`);
      if (it.kind === 'case' && it.evidence.some((e) => e === 'video' || e === 'film')) badges.push(html`<span class="badge">VIDEO</span>`);
      if (it.lat == null) badges.push(html`<span class="badge">NO LOCATION</span>`);
      return html`<li class="case-item" role="option" tabindex="-1" data-key="${it.key}" aria-selected="${state.selected === it.key ? 'true' : 'false'}">
        <span class="dot" style="background:${itemColor(it)};box-shadow:0 0 8px ${itemColor(it)}"></span>
        <div><div class="t">${state.starred.has(it.key) ? html`<span class="star" title="${t('Starred')}">★</span> ` : ''}${it.title}</div><div class="m">${y} · ${it.place}</div><div class="b">${badges}</div></div>
      </li>`;
    })}`,
  );
  rove(list);
}

/** Mark the open record's row. `scroll` brings it into view: wanted when a record is opened, not when the list is only redrawn (a layer or filter changed) and the panel would jump away from the control just used. */
export function markSelected(key, { scroll = true } = {}) {
  for (const li of document.querySelectorAll('#case-list .case-item'))
    li.setAttribute('aria-selected', li.dataset.key === key ? 'true' : 'false');
  rove(document.getElementById('case-list'));
  const el = scroll && key ? document.querySelector(`#case-list [data-key="${CSS.escape(key)}"]`) : null;
  if (el) revealRow(el);
}

// Say which way the panel button goes, as the Moon's panel does. The label is written in English and
// translated in place, so it follows a later change of language too.
function setCollapseLabel(button, collapsed) {
  button.setAttribute('aria-expanded', String(!collapsed));
  button.setAttribute('aria-label', collapsed ? 'Expand panel' : 'Collapse panel');
  button.setAttribute('title', collapsed ? 'Expand' : 'Collapse');
  translateDom(button);
}

export function bindList({ onSelect }) {
  const search = document.getElementById('search');
  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => update({ search: search.value.trim().toLowerCase() }, 'search'), 120);
  });
  // Places are reachable from the keyboard: Down from the box enters the rows, Up and Down move between them
  // (Up from the first goes back to the box, as Esc does), and Enter in the box goes to the first place.
  const places = document.getElementById('place-results');
  const rows = () => [...places.querySelectorAll('button')];
  search.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // Enter that confirms Japanese, Chinese or Korean input is not a search
    if (e.key === 'ArrowDown' && rows().length) {
      e.preventDefault();
      rows()[0].focus();
    } else if (e.key === 'Enter') places.querySelector('[data-coords], [data-place]')?.click();
  });
  places.addEventListener('keydown', (e) => {
    const list = rows();
    const at = list.indexOf(document.activeElement);
    if (at < 0) return;
    if (e.key === 'ArrowDown') list[Math.min(list.length - 1, at + 1)].focus();
    else if (e.key === 'ArrowUp') (at ? list[at - 1] : search).focus();
    else if (e.key === 'Escape') search.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  document.getElementById('sort').addEventListener('change', (e) => update({ sort: e.target.value }, 'sort'));
  setLayersOpen(layersOpenAtStart(), { remember: false });
  document.getElementById('layers-toggle')?.addEventListener('click', (e) => setLayersOpen(e.currentTarget.getAttribute('aria-expanded') !== 'true'));
  document.getElementById('layers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-layer]');
    if (b) setLayer(b.dataset.layer, !state.layers[b.dataset.layer]);
  });
  document.getElementById('evidence-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-evidence]');
    if (b) toggleIn('evidence', b.dataset.evidence);
  });
  document.getElementById('shape-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shape]');
    if (b) toggleIn('shape', b.dataset.shape);
  });
  document.getElementById('status-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-status]');
    if (b) toggleIn('status', b.dataset.status);
  });
  document.getElementById('starred-filter').addEventListener('click', (e) => {
    if (e.target.closest('[data-starred-only]')) update({ starredOnly: !state.starredOnly }, 'starredOnly');
  });
  // Removing filters: the chips above the results, and the reset in an empty list.
  const clear = (e) => {
    const b = e.target.closest('[data-clear], [data-clear-evidence], [data-clear-shape], [data-clear-status]');
    if (!b) return false;
    if (b.dataset.clear === 'all') resetFilters();
    else if (b.dataset.clear === 'search') {
      search.value = '';
      update({ search: '' }, 'search');
    } else if (b.dataset.clear === 'years') update({ yearRange: null }, 'yearRange');
    else if (b.dataset.clear === 'starred') update({ starredOnly: false }, 'starredOnly');
    else if (b.dataset.clearEvidence) toggleIn('evidence', b.dataset.clearEvidence);
    else if (b.dataset.clearShape) toggleIn('shape', b.dataset.clearShape);
    else if (b.dataset.clearStatus) toggleIn('status', b.dataset.clearStatus);
    return true;
  };
  document.getElementById('active-filters')?.addEventListener('click', clear);
  document.getElementById('layers-reset')?.addEventListener('click', () => update({ layers: { ...DEFAULT_LAYERS } }, 'layers'));
  const list = document.getElementById('case-list');
  const listKey = bindListbox(list);
  list.addEventListener('click', (e) => {
    if (clear(e)) return;
    const li = e.target.closest('[data-key]');
    if (li) onSelect(li.dataset.key, 'list');
  });
  list.addEventListener('keydown', (e) => {
    const li = e.target.closest('[data-key]');
    if (!li) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(li.dataset.key, 'list');
      // From the keyboard, carry on in the case file instead of leaving the focus in the list.
      const d = document.getElementById('dossier');
      if (d && !d.classList.contains('hidden')) d.focus({ preventScroll: true });
    } else listKey(e);
  });
  document.getElementById('skip-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (document.body.classList.contains('moon-open')) return void document.getElementById('moon-search')?.focus(); // the Moon's list
    document.getElementById('left').classList.remove('collapsed');
    document.body.classList.remove('left-collapsed');
    setCollapseLabel(document.getElementById('left-collapse'), false);
    search.focus();
  });
  document.getElementById('left-collapse').addEventListener('click', (e) => {
    const left = document.getElementById('left');
    const collapsed = left.classList.toggle('collapsed');
    document.body.classList.toggle('left-collapsed', collapsed);
    setCollapseLabel(e.currentTarget, collapsed);
  });
}
