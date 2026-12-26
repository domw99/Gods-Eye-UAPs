import { html, raw, esc, th, mount, safeUrl, toast, focusPosition, restoreFocus } from '../util/dom.js';
import { t, plural, locale, upper } from '../i18n/index.js';
import { GOV_FILES } from '../data/govFiles.js';
import { shareRow } from './sharelinks.js';
import { commonsPage } from '../services/wiki.js';
import { STATUS, CATEGORY, EVIDENCE, SHAPES, evidenceScore, shapeClasses } from '../data/taxonomy.js';
import { trackStats } from '../layers/tracks.js';
import { skyAt } from '../services/sky.js';
import { formatDuration } from '../util/geo.js';
import { issueDate, issueLabel, pageNumber, readerUrl } from '../services/mufon.js';
import { SERIES_SHORT } from '../services/journals.js';
import { snippet } from '../services/textsearch.js';
import { tiles, yearMultiples, barList, makeTooltip, dataTable } from './stats.js';
import { AUTHOR, AUTHOR_URL, REPO_URL } from '../config.js';

/** Modal dialogs: government files library, sighting log, about, lightbox. */
const root = () => document.getElementById('modal-root');
let lastFocus = null;
// Dialogs opened from another dialog (files → journal search) keep the one
// beneath, whole, so Back returns to it as it was.
const stack = [];

/**
 * While a dialog is open the page behind it can be neither tabbed into nor read
 * by a screen reader. The toast stays live so messages are still announced.
 */
function setBackgroundInert(on) {
  for (const el of document.body.children) {
    if (el.id === 'modal-root' || el.id === 'toast' || el.tagName === 'SCRIPT') continue;
    el.toggleAttribute('inert', on);
  }
}

/*
 * The browser's Back button (a phone's back gesture) steps out of a dialog, as Esc does. An open dialog adds one
 * history entry with the same address; without it, Back closed the case behind the dialog, or left the site.
 * Closed some other way (✕, Esc), the entry is taken back off, unless something opened since then (a link in the
 * dialog, a record chosen in it) has moved on past it.
 */
let historyEntry = 0; // the open dialog's entry, by a number kept in its state
/** The Back that takes a closed dialog's entry off, until it lands: the address it was made at, and what has come between. */
let closing = null;
function pushHistoryEntry() {
  if (historyEntry || typeof history === 'undefined') return;
  historyEntry = Date.now();
  history.pushState({ ...history.state, dialog: historyEntry }, '');
}
function dropHistoryEntry() {
  if (!historyEntry) return;
  const entry = historyEntry;
  historyEntry = 0;
  // Later, so that a link or a record opened from the dialog has made its own entry first, and is not undone.
  setTimeout(() => {
    if (history.state?.dialog !== entry) return;
    closing = { hash: location.hash, moved: null };
    history.back();
  });
}
/** For the page's popstate handler: true when this Back belonged to a dialog (it is then handled here). */
export function dialogHistoryPop() {
  if (closing) {
    // A link followed straight after Esc gets in before that Back lands: it is a real move, to be routed …
    if (location.hash !== closing.hash) {
      closing.moved = location.hash;
      return false;
    }
    // … and the Back then lands on the old address, with the link's record showing: put the link's address there.
    if (closing.moved) history.replaceState(history.state, '', closing.moved);
    closing = null;
    return true;
  }
  if (!historyEntry) return false;
  historyEntry = 0;
  backModal();
  if (root().children.length) pushHistoryEntry(); // a dialog beneath is still open: the next Back closes it
  return true;
}

/** Close every dialog. */
export function closeModal() {
  stack.length = 0;
  mount(root(), html``);
  setBackgroundInert(false);
  dropHistoryEntry();
  lastFocus?.focus?.();
}

/** Back to the dialog this one was opened from, or close it. */
export function backModal() {
  const prev = stack.pop();
  if (!prev) return closeModal();
  root().replaceChildren(prev);
  prev.querySelector('.modal button, .modal input, .modal a')?.focus();
}

export function openModal(title, content, opts) {
  return modal(title, content, opts);
}

function modal(title, content, { wide = true } = {}) {
  const current = root().querySelector('.modal-backdrop');
  // A dialog re-rendering itself replaces itself; a different one stacks.
  if (current && current.dataset.title !== title) stack.push(current);
  else if (!current) lastFocus = document.activeElement;
  // Redrawing itself (a choice in the map settings), it keeps the focus on the control that was used.
  const position = current && current.dataset.title === title ? focusPosition(current) : -1;
  mount(
    root(),
    html`<div class="modal-backdrop" data-close data-title="${title}">
      <div class="modal glass" role="dialog" aria-modal="true" aria-label="${title}" style="${wide ? '' : 'width:min(620px,100%)'}">
        <div class="panel-head">${stack.length ? html`<button class="icon-btn" data-back aria-label="Back to the previous dialog" title="Back (Esc)">‹</button>` : ''}<span class="panel-title">${title}</span><span class="muted"></span><button class="icon-btn" data-close aria-label="Close">✕</button></div>
        <div class="panel-body">${content}</div>
      </div>
    </div>`,
  );
  const backdrop = root().querySelector('.modal-backdrop');
  backdrop.addEventListener('click', (e) => {
    if (e.target.closest('button[data-back]')) backModal();
    else if (e.target.hasAttribute('data-close') || e.target.closest('button[data-close]')) closeModal();
    // In-app links (#/case/…, #/mufon/…) open a record behind the dialog, so close it.
    else if (e.target.closest('a[href^="#/"]')) closeModal();
  });
  setBackgroundInert(true);
  pushHistoryEntry();
  if (position >= 0) restoreFocus(backdrop, position);
  else backdrop.querySelector('.modal button, .modal input, .modal a')?.focus();
  return backdrop;
}

/** Under an archive's total, how many of its files the map layer shows: the layer counts only those with a place. */
export const placedNote = (n) => (n == null ? '' : html`<div class="n">${t('{n} on the map', { n: n.toLocaleString() })}</div>`);

export function openGovFiles(stats, officialUnplaced = [], mufonPromise = null, onJournalSearch = null) {
  const groups = [...new Set(GOV_FILES.map((f) => f.group))];
  const content = html`
    <h2>UFO / UAP files</h2>
    <p class="lead">Primary sources from the U.S. government, other governments and MUFON. Official videos are on the globe (magenta); Project Blue Book (amber), France’s GEIPAN files (blue), the MUFON files (violet) and the research archives (teal) are map layers, and every link below opens the original archive.</p>
    <div class="stat-row">
      <div class="stat"><div class="v">${stats.cases}</div><div class="k">CURATED CASE FILES</div></div>
      <div class="stat"><div class="v">${stats.official}</div><div class="k">OFFICIAL U.S. RELEASES</div></div>
      <div class="stat"><div class="v">${stats.bluebook}</div><div class="k">BLUE BOOK FILES</div>${placedNote(stats.bluebookPlaced)}</div>
      <div class="stat"><div class="v">${stats.geipan}</div><div class="k">GEIPAN FILES (FRANCE)</div>${placedNote(stats.geipanPlaced)}</div>
      <div class="stat"><div class="v">${stats.mufon}</div><div class="k">MUFON JOURNAL ISSUES</div></div>
      <div class="stat"><div class="v">${stats.nuforc}</div><div class="k">CIVILIAN REPORTS</div></div>
    </div>
    ${onJournalSearch
      ? html`<form class="js-form files-search" id="files-js" role="search"><input name="q" type="search" minlength="4" required placeholder="Search inside the journals and the war.gov files…" aria-label="Search inside the journals and government files" /><button class="chip on" type="submit">SEARCH</button></form>`
      : ''}
    ${groups.map(
      (group) => html`<div class="section-label" style="margin-top:16px">${group.toUpperCase()}</div>
      <div class="files-grid">${GOV_FILES.filter((f) => f.group === group).map(
        (f) => html`<article class="file-card">
          <h3>${f.title}</h3>
          <div class="meta">${f.agency} · ${f.years}</div>
          <p>${f.text}</p>
          <div class="links">
            ${(f.links || []).map((l) => html`<a class="chip small" href="${safeUrl(l.url)}" target="_blank" rel="noopener">${l.label} ↗</a>`)}
            ${(f.commons || []).map((d) => html`<a class="chip small" href="${commonsPage(d.file)}" target="_blank" rel="noopener">📄 ${d.label}</a>`)}
          </div>
        </article>`,
      )}</div>${group === 'The MUFON files' ? html`<div id="mufon-browse" class="mufon-browse"><div class="loading-line">Loading the journal index…</div></div>` : ''}`,
    )}
    ${officialUnplaced.length
      ? html`<div class="section-label" style="margin-top:18px">${t('OFFICIAL RECORDS WITHOUT A LOCATION ({n})', { n: officialUnplaced.length })}</div>
        <ul class="source-list">${officialUnplaced.map(
          (o) => html`<li><span class="badge official">${o.type === 'video' ? 'VIDEO' : 'IMAGE'}</span><a href="#/official/${o.dvidsId}">${o.title}</a></li>`,
        )}</ul>`
      : ''}`;
  const root = modal('FILES', content);
  if (mufonPromise) fillMufonBrowse(mufonPromise);
  root.querySelector('#files-js')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = e.target.q.value.trim();
    if (q) onJournalSearch(q);
  });
}

/** Every journal issue by year, and the chapter newsletters by chapter. */
async function fillMufonBrowse(promise) {
  const el = document.getElementById('mufon-browse');
  try {
    const m = await promise;
    if (!document.body.contains(el)) return;
    const years = [...new Set(m.issues.map((is) => is.year))];
    const first = (is) => (is.cover ? 1 : 0);
    mount(
      el,
      html`<div class="section-label" style="margin-top:12px">${t('MUFON UFO JOURNAL — EVERY ISSUE ({n})', { n: m.issues.length })}</div>
      <div class="mufon-years">${years.map(
        (y) => html`<details><summary>${y}</summary><div class="links">${m.issues
          .filter((is) => is.year === y)
          .map((is) => html`<a class="chip small" href="#/mufon/${encodeURIComponent(is.id)}/${first(is)}">${issueDate(is).replace(` ${y}`, '')}${is.number ? ` · No. ${is.number}` : ''}</a>`)}</div></details>`,
      )}</div>
      ${m.chapters.length
        ? html`<div class="section-label" style="margin-top:12px">${t('CHAPTER NEWSLETTERS ({n})', { n: m.chapters.reduce((n, c) => n + c.items.length, 0) })}</div>
          <div class="mufon-years">${m.chapters.map(
            (c) => html`<details><summary>${c.name} <span class="dim">· ${c.items.length}</span></summary><div class="links">${c.items.map(
              ([id, title, date]) => html`<a class="chip small" href="https://archive.org/details/${encodeURIComponent(id)}" target="_blank" rel="noopener">${date ? date.slice(0, 7) : title} ↗</a>`,
            )}</div></details>`,
          )}</div>`
        : ''}`,
    );
  } catch {
    if (document.body.contains(el)) mount(el, html`<div class="loading-line">The journal index could not be loaded.</div>`);
  }
}

const quoted = (words) => `“${words.join('”, “')}”`;
/** "N pages mention a + b", with `extra` after it. */
const hitSummary = (cls, r, extra = '') =>
  html`<p class="d-text ${cls}"><b>${r.hits.length.toLocaleString(locale())}</b> ${plural(r.hits.length, 'page', 'pages', { n: '' }).trim()}${r.terms.length ? html` ${t('mention')} <b>${r.terms.join(' + ')}</b>` : ''}${extra}</p>`;
const commonNote = (r) =>
  r.common.length ? t(r.common.length > 1 ? '{words} are on too many pages to narrow the search.' : '{words} is on too many pages to narrow the search.', { words: quoted(r.common) }) : '';
const shortNote = (r) => (!r.terms.length && !r.missing.length ? t('Add a less common word of four letters or more.') : '');

/** The journal half of a search: pages in date order, each opening in the reader. */
function journalResults(r) {
  const notes = [
    commonNote(r),
    r.missing.length ? t(r.missing.length > 1 ? '{words} are on fewer than three pages or nowhere, so nothing matches every word.' : '{words} is on fewer than three pages or nowhere, so nothing matches every word.', { words: quoted(r.missing) }) : '',
    shortNote(r),
  ].filter(Boolean);
  const shown = r.hits.slice(0, 250);
  const q1 = r.terms[0] || '';
  return html`${hitSummary('js-summary', r, r.hits.length > shown.length ? ` · ${t('first {n} shown', { n: shown.length })}` : '')}
    ${notes.map((n) => html`<p class="caveat">${n}</p>`)}
    <ul class="source-list js-hits">${shown.map(
      ({ is, leaf }) => html`<li><span class="badge ${is.series ? 'journal' : 'mufon'}">${is.series ? SERIES_SHORT[is.series] : 'MUFON'}</span><span><a href="${is.series ? `#/journal/${encodeURIComponent(is.id)}/${leaf}` : `#/mufon/${encodeURIComponent(is.id)}/${leaf}`}">${issueLabel(is)} · p. ${pageNumber(is, leaf)}</a>
        <a class="dim" href="${readerUrl(is, leaf)}${q1 ? `?q=${encodeURIComponent(q1)}` : ''}" target="_blank" rel="noopener">reader ↗</a></span></li>`,
    )}</ul>
    ${r.hits.length ? html`<p class="caveat">Found in machine OCR of the scans, so some pages are missed and a few matches are misreadings. Open a page to read it.</p>` : ''}`;
}

const GOV_BADGE = { 'Department of War': 'DOW', 'Department of State': 'STATE', FBI: 'FBI', NASA: 'NASA', CIA: 'CIA' };
const GOV_BATCH = 12; // documents shown at a time: each one shown fetches its text for the passages
const GOV_PAGES = 3; // pages per document shown with a passage; the others are listed as links
/** A released PDF, opened at a page when one is given (browsers' PDF viewers follow #page=). Some file names have spaces. */
const pdfAt = (url, page) => `${safeUrl(encodeURI(url))}${page ? `#page=${page}` : ''}`;
/** A passage, the search words marked. It is the document's own text, not interface text, so the translation pass leaves it alone. */
const passageHtml = (parts) => html`<span class="gov-snip" translate="no">${parts.map((p) => (p.mark ? html`<mark>${p.text}</mark>` : p.text))}</span>`;

/** One document among the government results: its first few pages with a passage around the words, then links to the rest. */
function govDocItem(g) {
  const d = g.doc;
  const rest = g.pages.slice(GOV_PAGES);
  return html`<li data-gov-doc="${g.index}"><span class="badge official">${GOV_BADGE[d.agency] || 'GOV'}</span><div>
    <a class="gov-title" href="${pdfAt(d.pdf)}" target="_blank" rel="noopener" translate="no">${d.title} ↗</a>
    ${d.archived ? html`<a class="dim" href="${safeUrl(encodeURI(d.archived))}" target="_blank" rel="noopener">${t('archived copy ↗')}</a>` : ''}
    <ul class="gov-pages">${g.pages.slice(0, GOV_PAGES).map(
      (leaf) => html`<li><a href="${pdfAt(d.pdf, leaf + 1)}" target="_blank" rel="noopener">${t('p. {n}', { n: leaf + 1 })}</a> <span class="gov-snip-slot" data-leaf="${leaf}"></span></li>`,
    )}</ul>
    ${rest.length ? html`<div class="gov-more"><span class="dim">${t('More pages:')}</span> ${rest.map((leaf) => html`<a href="${pdfAt(d.pdf, leaf + 1)}" target="_blank" rel="noopener">${leaf + 1}</a> `)}</div>` : ''}
  </div></li>`;
}

/** The government half of a search: the documents with the most matching pages first. */
function govResults(r) {
  const notes = [
    commonNote(r),
    r.missing.length ? t(r.missing.length > 1 ? '{words} are in none of these documents, so nothing matches every word.' : '{words} is in none of these documents, so nothing matches every word.', { words: quoted(r.missing) }) : '',
    shortNote(r),
  ].filter(Boolean);
  return html`${hitSummary('gov-summary', r, r.groups.length ? ` · ${plural(r.groups.length, 'in {n} document', 'in {n} documents')}` : '')}
    ${notes.map((n) => html`<p class="caveat">${n}</p>`)}
    <ul class="source-list gov-hits"></ul>
    <div class="btn-row gov-more-docs" hidden><button type="button" class="chip">${t('SHOW MORE DOCUMENTS')}</button></div>
    ${r.hits.length ? html`<p class="caveat">${t('Text read by machine from the released PDFs: redacted, handwritten and faint passages can be missing or misread. Open the PDF at the page to check.')}</p>` : ''}`;
}

/** Put the passages under the documents just listed, from each document's text (fetched once). */
async function fillPassages(list, groups, terms, pages) {
  for (const g of groups) {
    let text;
    try {
      text = await pages(g.index);
    } catch {
      continue; // the page links work without it
    }
    const item = list.querySelector(`[data-gov-doc="${g.index}"]`);
    if (!item || !document.body.contains(item)) return;
    for (const slot of item.querySelectorAll('.gov-snip-slot')) {
      const parts = snippet(text[Number(slot.dataset.leaf)], terms);
      if (parts) mount(slot, passageHtml(parts));
    }
  }
}

/** What the government half covers, and the credit its two CC BY datasets ask for. */
function govAbout(meta) {
  const c = meta.credit;
  const dates = [...new Set(meta.docs.map((d) => d[4]).filter(Boolean))].sort();
  const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const when = dates.length > 1 ? `${day(dates[0])} – ${day(dates.at(-1))}` : dates.length ? day(dates[0]) : '';
  const link = (href, label) => raw(`<a href="${esc(safeUrl(href))}" target="_blank" rel="noopener">${esc(label)}</a>`);
  return html`<p class="d-text">${t('Government files: the text of {docs} documents released on war.gov/UFO ({when}), {pages} pages in all.', { docs: meta.docs.length, when, pages: meta.pages.toLocaleString(locale()) })}</p>
    <p class="caveat gov-credit">${th('Text: {ufocr}, the PDFs read by Reducto. Titles and links: {list}, by ALIENS magazine. Both CC BY 4.0. Records: U.S. Department of War, war.gov/UFO.', { ufocr: link(c.text.dataset, c.text.name), list: link(c.list.dataset, c.list.name) })}</p>`;
}

/**
 * Search inside every journal page and the government files. `run(query)`
 * resolves to { terms, common, missing, hits: [{ is, leaf }] } with hits in
 * date order; `gov` = { run(query), meta(), pages(docIndex) } searches the
 * documents released on war.gov/UFO (see searchGovFiles in services/textsearch.js).
 */
export function openJournalSearch({ query = '', run, gov = null }) {
  const content = html`
    <h2>Search inside the journals and government files</h2>
    <p class="lead">Every page of the MUFON UFO Journal, the APRO Bulletin, NICAP’s U.F.O. Investigator, CUFOS’s International UFO Reporter and MUFON’s chapter newsletters: about 22,000 pages of OCR text. Words need four letters or more, and a page must contain all of them.</p>
    ${gov ? html`<div id="gov-about"></div>` : ''}
    <form id="js-form" class="js-form" role="search">
      <input name="q" type="search" required minlength="4" value="${query}" placeholder="e.g. Delphos ring · Kecksburg acorn · Hynek Socorro" aria-label="Words to find" autocomplete="off" />
      <button class="chip on" type="submit">SEARCH</button>
    </form>
    ${gov
      ? html`<fieldset class="js-scope"><legend>${t('Search in')}</legend>
        <label><input type="checkbox" name="journals" checked /> ${t('Journals')}</label>
        <label><input type="checkbox" name="gov" checked /> ${t('Government files')}</label></fieldset>`
      : ''}
    <div id="js-results" aria-live="polite"></div>`;
  const root = modal('TEXT SEARCH', content);
  const form = root.querySelector('#js-form');
  const out = root.querySelector('#js-results');
  const scope = root.querySelector('.js-scope');
  gov
    ?.meta()
    .then((meta) => {
      const about = root.querySelector('#gov-about');
      if (document.body.contains(about)) mount(about, govAbout(meta));
    })
    .catch(() => {}); // the search says so if the index cannot be loaded
  let seq = 0;
  const go = async (q) => {
    const my = ++seq;
    const wantJournals = !scope || scope.elements.journals.checked;
    const wantGov = Boolean(scope?.elements.gov.checked);
    mount(out, html`<div class="loading-line">Searching…</div>`);
    const [j, g] = await Promise.all([wantJournals && run(q).catch(() => null), wantGov && gov.run(q).catch(() => null)]);
    if (my !== seq) return;
    const failed = (key) => html`<div class="loading-line">${t(key)}</div>`;
    // With both halves, each gets a heading; alone, it needs none.
    const part = (on, label, body) => (on ? html`${wantJournals && wantGov ? html`<div class="section-label">${label}</div>` : ''}${body}` : '');
    mount(
      out,
      html`${part(wantJournals, t('JOURNALS'), j ? journalResults(j) : failed('The search index could not be loaded.'))}
      ${part(wantGov, t('GOVERNMENT FILES'), g ? govResults(g) : failed('The government files index could not be loaded.'))}`,
    );
    if (!g?.groups.length) return;
    const list = out.querySelector('.gov-hits');
    const more = out.querySelector('.gov-more-docs');
    let shown = 0;
    const showNext = () => {
      const batch = g.groups.slice(shown, shown + GOV_BATCH);
      const tmp = mount(document.createElement('ul'), html`${batch.map(govDocItem)}`);
      list.append(...tmp.children);
      shown += batch.length;
      more.hidden = shown >= g.groups.length;
      fillPassages(list, batch, g.terms, gov.pages);
      return batch[0];
    };
    more.querySelector('button').addEventListener('click', () => {
      const first = showNext(); // the focus goes to the first new document, not back to the top
      list.querySelector(`[data-gov-doc="${first.index}"] a`)?.focus();
    });
    showNext();
  };
  // At least one half is always searched: unticking the last box ticks it again.
  scope?.addEventListener('change', (e) => {
    if (!scope.querySelector('input:checked')) e.target.checked = true;
    const q = form.q.value.trim();
    if (q.length >= 4 && out.childElementCount) go(q);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = form.q.value.trim();
    if (q) go(q);
  });
  form.q.focus();
  if (query) go(query);
}

/** Statistics: `load(withNuforc)` resolves to the numbers (see main.js statsData). */
export function openStats({ load }) {
  const root = modal(
    'STATISTICS',
    html`<h2>What the archives hold</h2>
    ${globalThis.matchMedia?.('(hover: none)').matches // a phone or tablet has nothing to hover with
      ? html`<p class="lead">Every layer in the app, counted: the curated cases, the official files and the civilian archives. Tap the charts for exact numbers.</p>`
      : html`<p class="lead">Every layer in the app, counted: the curated cases, the official files and the civilian archives. Hover the charts for exact numbers.</p>`}
    <div id="st-body" class="stats-body"><div class="loading-line">Loading the archives…</div></div>`,
  );
  const body = root.querySelector('#st-body');
  const tip = makeTooltip(root.querySelector('.modal .panel-body'));
  const draw = async (withNuforc) => {
    let d;
    try {
      d = await load(withNuforc);
    } catch {
      if (document.body.contains(body)) mount(body, html`<div class="loading-line">Some archives could not be loaded.</div>`);
      return;
    }
    if (!document.body.contains(body)) return;
    const years = yearMultiples(d.years, d.from, d.to, { narrow: matchMedia('(max-width: 720px)').matches });
    mount(
      body,
      html`${tiles(d.tiles)}
      <div class="section-label" style="margin-top:18px">RECORDS PER YEAR, EACH ARCHIVE ON ITS OWN SCALE</div>
      ${years.svg}
      <p class="caveat">Each row has its own vertical scale, because the archives differ a hundredfold in size; compare shapes, not heights. Report places in the journals count by issue date.${d.nuforcLoaded ? '' : ' '}</p>
      ${d.nuforcLoaded ? '' : html`<div class="btn-row"><button class="chip" data-stats-nuforc>ADD THE ~80,000 CIVILIAN REPORTS (NUFORC)</button></div>`}
      ${dataTable('Records per decade', ['Decade', ...d.years.map((r) => r.label)], d.decades)}
      <div class="stats-grid">
        <section><div class="section-label">CURATED CASES BY STATUS</div>${barList(d.status, { color: '#00d4ff' })}</section>
        <section><div class="section-label">GEIPAN’S FINDINGS (FRANCE)</div>${barList(d.geipan, { color: '#5f8bff', emphasis: true })}
          <p class="caveat">Highlighted: cases GEIPAN could not explain after investigation.</p></section>
        <section><div class="section-label">EVIDENCE IN CURATED CASES</div>${barList(d.evidence, { color: '#00d4ff' })}
          <p class="caveat">Cases with each kind of evidence; most cases have several.</p></section>
        <section><div class="section-label">CURATED CASES BY COUNTRY (TOP 10)</div>${barList(d.countries, { color: '#00d4ff' })}</section>
      </div>
      <p class="made-by stats-by">God’s Eye // UAP · <span>made by</span> <a href="${AUTHOR_URL}" target="_blank" rel="noopener">${AUTHOR}</a></p>`,
    );
    years.bind(body, tip);
    body.querySelector('[data-stats-nuforc]')?.addEventListener('click', (e) => {
      e.target.disabled = true;
      e.target.textContent = t('LOADING…');
      draw(true);
    });
  };
  draw(false);
}

/** A layer's name in its own colour, translated like the layer list's. */
const aboutName = (color, name) => raw(`<b style="color:${color}">${esc(t(name))}</b>`);
/** One paragraph of "what you are looking at". The name goes in as a value, so a language can put it where its sentence reads best. */
const aboutLine = (key, vars) => html`<p>${th(key, vars)}</p>`;

/** The About dialog. `keys`: opened with the ? key, which the welcome card offers "for all shortcuts", so it opens at them. */
export function openAbout(meta, { keys = false } = {}) {
  const content = html`
    <h2>About God’s Eye // UAP</h2>
    <p class="lead">A UAP-only edition of the God’s Eye View globe: documented encounters, reconstructed flight paths, the official U.S. government footage and files, and reference imagery of each place.</p>
    <p class="made-by">made by <a href="${AUTHOR_URL}" target="_blank" rel="noopener">${AUTHOR}</a> · <a href="${REPO_URL}" target="_blank" rel="noopener">source on GitHub</a> · <a href="./case/">All case files</a> · <a href="./open-data/">Open data</a></p>
    <div class="section-label">SHARE GOD’S EYE // UAP</div>
    ${shareRow({ url: new URL(import.meta.env.BASE_URL, location.origin).href, title: "God's Eye // UAP", text: t('Every well-documented UFO/UAP case on a 3D globe, with the evidence and the best explanation') })}
    <div class="section-label">WHAT YOU ARE LOOKING AT</div>
    <div class="d-text">
      ${aboutLine('{name} — curated encounters with evidence (radar, sensor video, photos, official documents, physical traces or many credible witnesses). Each lists the official or best-supported explanation, including when a case has been solved. Flight paths are reconstructions from the reports; every track states its basis (radar, official report, witness reports, flight plan, or approximate).', { name: aboutName('#00d4ff', 'Case files') })}
      ${aboutLine('{name} — every UAP video and image the Department of War / AARO has published on DVIDS (PURSUE, war.gov/UFO). Most releases give only a region, shown as a ring.', { name: aboutName('#ff5ce1', 'Official U.S. footage') })}
      ${aboutLine('{name} — scanned U.S. Air Force case files (1947–1969), geocoded from their file names.', { name: aboutName('#ffb547', 'Project Blue Book') })}
      ${aboutLine('{name} — every case in the published files of GEIPAN, the French space agency’s UAP office (1937–2018), placed at its commune, with GEIPAN’s A–D finding and its French summary. Unexplained (D) cases are brightest.', { name: aboutName('#5f8bff', 'GEIPAN (France)') })}
      ${aboutLine('{name} — the Mutual UFO Network’s journal (Skylook and the MUFON UFO Journal, 1967–2008), released free by MUFON and The Black Vault. Towns named in its sighting reports are on the map, found automatically in the OCR text, and each links to its page. Case dossiers list the journal pages that discuss them.', { name: aboutName('#b58cff', 'MUFON files') })}
      ${aboutLine('{name} — the journals of the other big civilian UFO groups: the APRO Bulletin (1952–1988), NICAP’s U.F.O. Investigator, CUFOS’s International UFO Reporter and MUFON’s chapter newsletters, read from their scans on the Internet Archive. Places named in their reports are on the map, and case dossiers list the pages about each case.', { name: aboutName('#3fd4b0', 'Research archives') })}
      ${aboutLine('{name} — ~80,000 NUFORC reports (1906–2014), unverified, narratives removed.', { name: aboutName('#ff7a45', 'Civilian reports') })}
      ${aboutLine('{name} and {name2} — context layers from Launch Library 2 and the FAA. Every case also shows the sky, the weather and any military areas at that time and place.', { name: aboutName('#ffcf5c', 'Rocket launches'), name2: aboutName('#ff9f1c', 'military airspace') })}
      ${aboutLine('{name} — current Starlink, ISS and bright-satellite positions from CelesTrak, to check what is overhead now.', { name: aboutName('#7dd3ff', 'Live satellites') })}
      ${aboutLine('{name} — the last 24 hours from the USGS, sized by magnitude. Strong quakes are sometimes reported as booms or odd lights.', { name: aboutName('#e6c37a', 'Earthquakes') })}
      ${aboutLine('{name} — the ~900 bright meteors that U.S. government sensors have recorded since 1988 (NASA CNEOS), sized by energy. A fireball outshines the Moon for a few seconds and is often reported as a light that streaked across the sky; cases and the sighting checker look for one close in time and place.', { name: aboutName('#fff3b0', 'Fireballs') })}
      ${aboutLine('{name} and {name2} — context layers from Wikidata (CC0): about 530 nuclear power plants, reactors, weapons and test sites, and about 5,700 air, naval and missile bases, as listed today, so a site may have opened or closed after a case. Each case file names the nearest of each.', { name: aboutName('#5cffa1', 'Nuclear sites'), name2: aboutName('#c9d16a', 'military bases') })}
      ${aboutLine('{name} — reports from beyond the atmosphere: what astronauts saw from orbit, what astronomers have seen on the Moon, and a few distant objects, each with its explanation and sources. The NASA files that were part of the 2026 PURSUE releases are linked from it. Press <b>K</b>. {worlds} in the top bar (or <b>U</b>) switches to the Moon itself: a globe of the Moon laid out like the Earth, with the craters and seas named, every landing site from Luna 2 to Chandrayaan-3, and the lunar reports as pins, lit as the Sun stood at the landing or the report.', { name: aboutName('#8fd3ff', 'Space & Moon'), worlds: raw(`<b>${esc(t('EARTH'))} | ${esc(t('MOON'))}</b>`) })}
    </div>
    <div class="section-label">DATA SNAPSHOT</div>
    <div class="d-text"><p>${t('Official catalogue synced {date}', { date: meta.officialGenerated?.slice(0, 10) || '—' })} · ${t('Blue Book layer built {date}', { date: meta.bluebookGenerated?.slice(0, 10) || t('(loads on demand)') })}. ${th('Refresh with {a}, {b}, {c} and {d}.', {
      a: raw('<code>npm run sync:official</code>'), b: raw('<code>npm run build:bluebook</code>'), c: raw('<code>npm run build:geipan</code>'), d: raw('<code>npm run build:nuforc</code>'),
    })}</p></div>
    <div class="section-label" id="about-keys">KEYBOARD</div>
    <dl class="d-kv"><dt>1 – 7</dt><dd>Sensor modes: Normal, NVG, FLIR, Ironbow, CRT, Noir, Snow</dd><dt>/</dt><dd>Search</dd><dt>[ ]</dt><dd>Previous / next case</dd><dt>↑ ↓ HOME END</dt><dd>In a list: move between the rows; Enter opens one</dd><dt>SPACE</dt><dd>Play / pause flight path</dd><dt>T</dt><dd>Guided tour</dd><dt>G</dt><dd>Files library (government + MUFON)</dd><dt>E</dt><dd>What did I see? (sighting checker)</dd><dt>L</dt><dd>Log a sighting</dd><dt>M</dt><dd>3D map settings (OSM buildings, your Google key)</dd><dt>V</dt><dd>Witness view during playback</dd><dt>S</dt><dd>Statistics</dd><dt>K</dt><dd>Space and Moon: reports from orbit, the Moon and deep space</dd><dt>U</dt><dd>Switch between the Earth and the Moon</dd><dt>N</dt><dd>Near me: what has been reported around you</dd><dt>B</dt><dd>North up: turn the view so north is at the top</dd><dt>P</dt><dd>Tilt the view, or look straight down again</dd><dt>X</dt><dd>Measure the distance, direction and height between two places</dd><dt>C</dt><dd>Group nearby markers on / off</dd><dt>D</dt><dd>Lighting: auto (case time) → day → night → off</dd><dt>F</dt><dd>Clean view: hide every panel</dd><dt>Y</dt><dd>Hide or show the years bar</dd><dt>O</dt><dd>Orbit slowly around the middle of the screen; from far out, turn the Earth</dd><dt>← ↑ → ↓</dt><dd>Fly the camera; with Shift, turn and tilt</dd><dt>R</dt><dd>Reset view: whole globe, north up</dd><dt>+ −</dt><dd>Zoom toward the centre of the screen</dd><dt>H</dt><dd>Hide HUD</dd><dt>&#96;</dt><dd>Show the frame rate</dd><dt>ESC</dt><dd>Close, or back to the previous dialog</dd><dt>BROWSER BACK</dt><dd>The record you had open before</dd></dl>
    <div class="section-label">CREDITS</div>
    <div class="d-text"><p>${th('Visual language after {link} by Bilawal Sidhu (MIT).', { link: raw('<a href="https://github.com/bilawalsidhu/gods-eye-view" target="_blank" rel="noopener">God’s Eye View</a>') })}
      ${t('Globe: CesiumJS. Imagery: Esri World Imagery (Powered by Esri). Night-side city lights: NASA Black Marble (VIIRS, 2016 — today’s lights, not those of the case year). Stars: NASA Deep Star Maps 2020 (NASA/Goddard SVS; Hipparcos-2, Tycho-2, Gaia DR2). Map styles and place names: Esri. Terrain: Re:Earth / Mapterhorn (CC BY 4.0). Geocoding: GeoNames (CC BY 4.0). Media: Wikimedia Commons (licences shown per file), DVIDS (public domain), Internet Archive. Summaries: Wikipedia (CC BY-SA). Satellites: CelesTrak.')}</p>
    <p class="caveat">This console presents evidence and official assessments; it does not claim any case is extraterrestrial. Many famous cases have mundane explanations, and those are shown alongside the reports.</p>
    <p class="made-by">God’s Eye // UAP · <span>made by</span> <a href="${AUTHOR_URL}" target="_blank" rel="noopener">${AUTHOR}</a></p></div>`;
  const backdrop = modal('ABOUT', content, { wide: false });
  if (keys) backdrop.querySelector('#about-keys')?.scrollIntoView({ block: 'start' });
}

export function openLogForm({ lat, lon, onSave, prefill = {} }) {
  const now = prefill.date ? new Date(prefill.date) : new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const content = html`
    <h2>Log a sighting</h2>
    <p class="lead">Saved only in this browser (you can export it as GeoJSON). The location defaults to the centre of the current view — use your device location for accuracy.</p>
    <form id="log-form" class="form-grid">
      <label class="full">TITLE<input name="title" required maxlength="120" placeholder="e.g. Three silent orange lights" /></label>
      <label>DATE & TIME<input name="date" type="datetime-local" required value="${local}" /></label>
      <label>SHAPE<select name="shape"><option value="">—</option>${['light', 'orb/sphere', 'disc', 'triangle', 'cigar/cylinder', 'tic tac', 'formation', 'fireball', 'other'].map((s) => html`<option>${s}</option>`)}</select></label>
      <label>LATITUDE<input name="lat" type="number" step="any" min="-90" max="90" required value="${lat.toFixed(5)}" /></label>
      <label>LONGITUDE<input name="lon" type="number" step="any" min="-180" max="180" required value="${lon.toFixed(5)}" /></label>
      <label>DURATION<input name="duration" maxlength="60" placeholder="e.g. 2 minutes" /></label>
      <label>WITNESSES<input name="witnesses" maxlength="60" placeholder="e.g. 3" /></label>
      <label class="full">WHAT HAPPENED<textarea name="description" maxlength="4000" placeholder="Direction of travel, altitude/angle, sound, colour, how it left…">${prefill.description || ''}</textarea></label>
      <label class="full">PHOTO / VIDEO LINK (optional)<input name="media" type="url" placeholder="https://…" /></label>
      <div class="full btn-row"><button type="button" class="chip" id="log-geo">⌖ USE MY LOCATION</button><button type="submit" class="chip on">SAVE SIGHTING</button></div>
    </form>`;
  const el = modal('LOG SIGHTING', content, { wide: false });
  const form = el.querySelector('#log-form');
  // Start typing at once, instead of on the close button. Later than the keypress that opened this, or the L would land in the field.
  setTimeout(() => form.elements.title?.focus(), 0);
  el.querySelector('#log-geo').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Geolocation unavailable');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        form.lat.value = pos.coords.latitude.toFixed(5);
        form.lon.value = pos.coords.longitude.toFixed(5);
        toast('Location set');
      },
      () => toast('Location permission denied'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const when = new Date(f.get('date'));
    if (Number.isNaN(when.getTime())) return toast('Check the date and time');
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title: f.get('title').trim(),
      date: when.toISOString(),
      lat: Number(f.get('lat')),
      lon: Number(f.get('lon')),
      shape: f.get('shape'),
      duration: f.get('duration').trim(),
      witnesses: f.get('witnesses').trim(),
      description: f.get('description').trim(),
      media: f.get('media').trim(),
    };
    if (!entry.title) return toast('Give the sighting a title'); // the field is required, but spaces alone pass that
    if (!Number.isFinite(entry.lat) || !Number.isFinite(entry.lon)) return toast('Check the coordinates');
    closeModal();
    onSave(entry);
  });
}

/**
 * Share something: the card image (when there is one), links that start a
 * post on X, Reddit, Bluesky and the rest, the link to copy, and the image to
 * save. Used where the browser can't hand the card to the phone's own share sheet.
 */
export function openShare({ title, url, text, image, onSaveImage, embed }) {
  const backdrop = modal(
    'SHARE',
    html`<h2>${title}</h2>
      ${image ? html`<img class="share-card-img" src="${image}" alt="${t('The share card for {title}', { title })}" width="1200" height="630" />` : ''}
      <div class="section-label">${t('POST IT')}</div>
      ${shareRow({ url, text, title })}
      <div class="section-label">${t('OR COPY THE LINK')}</div>
      <div class="share-link"><input type="text" readonly value="${url}" aria-label="${t('The link')}" /><button type="button" class="chip" data-share="copy">⧉ COPY LINK</button>${image ? html`<button type="button" class="chip" data-share="save">⤓ SAVE IMAGE</button>` : ''}</div>
      ${embed ? html`<div class="section-label">${t('EMBED IT ON YOUR SITE')}</div>
      <div class="share-embed"><textarea readonly rows="3" aria-label="${t('The embed code')}">${embed}</textarea><button type="button" class="chip" data-share="copy-embed">⧉ COPY CODE</button></div>` : ''}`,
    { wide: false },
  );
  const input = backdrop.querySelector('.share-link input');
  input.addEventListener('focus', () => input.select());
  backdrop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    if (b.dataset.share === 'save') return onSaveImage?.();
    // Clipboard access needs a secure context; otherwise select the text for copying by hand.
    const code = b.dataset.share === 'copy-embed';
    const field = code ? backdrop.querySelector('.share-embed textarea') : input;
    field.select();
    if (!navigator.clipboard?.writeText) return toast(t('Press Ctrl+C (⌘C) to copy the link'), 3500);
    navigator.clipboard.writeText(code ? embed : url).then(
      () => toast(code ? 'Embed code copied' : 'Link copied'),
      () => toast(t('Press Ctrl+C (⌘C) to copy the link'), 3500),
    );
  });
  return backdrop;
}

/** How to save the app on this device, for browsers that can't do it with one tap. */
export function openInstallHelp(steps) {
  modal(
    'SAVE AS AN APP',
    html`<h2>Keep it on your home screen</h2>
      <p class="lead">God’s Eye runs in the browser, and can also sit on your phone’s home screen and open full screen like any app. It needs no account and nothing from an app store, and it reopens quickly and keeps working offline for what you have already looked at.</p>
      <ol class="install-steps">${steps.map((step) => html`<li>${t(step)}</li>`)}</ol>`,
    { wide: false },
  );
}

export function openLightbox({ lightbox, caption, credit, href }) {
  lastFocus = document.activeElement;
  mount(
    root(),
    html`<div class="lightbox" data-close role="dialog" aria-modal="true" aria-label="${caption || t('Image')}">
      <img src="${safeUrl(lightbox)}" alt="${caption || ''}" />
      <div class="cap">${caption || ''}${credit ? html`<br /><span class="dim">${credit}</span>` : ''}${href && href !== '#' ? html` · <a href="${safeUrl(href)}" target="_blank" rel="noopener">source ↗</a>` : ''}</div>
      <button class="icon-btn" data-close aria-label="Close">✕</button>
    </div>`,
  );
  const lb = root().querySelector('.lightbox');
  lb.addEventListener('click', (e) => {
    if (e.target === lb || e.target.closest('button[data-close]')) closeModal();
  });
  setBackgroundInert(true);
  pushHistoryEntry();
  lb.querySelector('button').focus();
}

/**
 * 3D map settings: the free OpenStreetMap buildings, and Google Photorealistic
 * 3D Tiles with the user's own API key (kept in this browser only).
 */
export function openMapSettings(o) {
  const google = o.photoreal.active
    ? t('ON — {source}', { source: o.photoreal.source })
    : o.hasStoredKey
      ? t('OFF — your key is saved in this browser')
      : o.envKey || o.ionToken
        ? t('OFF — this site has a key configured')
        : t('OFF — no key yet');
  const content = html`
    <h2>Map</h2>
    <p class="lead">Pick the map under the markers, add place names, and see cities in 3D: OpenStreetMap buildings are free; Google's photorealistic 3D tiles need your own API key.</p>

    <div class="section-label">MAP STYLE</div>
    <div class="btn-row" id="ms-style" role="radiogroup" aria-label="Map style">${o.styles.map(
      ([id, label]) => html`<button type="button" role="radio" class="chip ${id === o.style ? 'on' : ''}" data-style="${id}" aria-checked="${id === o.style ? 'true' : 'false'}">${upper(t(label))}</button>`,
    )}</div>
    <div class="btn-row">${o.style === 'satellite'
      ? html`<button type="button" class="chip ${o.names ? 'on' : ''}" id="ms-names" aria-pressed="${o.names ? 'true' : 'false'}">${o.names ? t('✓ PLACE NAMES & BORDERS') : t('PLACE NAMES & BORDERS OFF')}</button>`
      : html`<span class="muted mono">Place names and borders are part of this map.</span>`}</div>

    <div class="section-label">LIGHTING<span class="tips-mouse"> · D</span></div>
    <div class="btn-row" id="ms-light" role="radiogroup" aria-label="Lighting">${o.lightModes.map(
      ([id, label]) => html`<button type="button" role="radio" class="chip ${id === o.lighting ? 'on' : ''}" data-light="${id}" aria-checked="${id === o.lighting ? 'true' : 'false'}">${upper(t(label))}</button>`,
    )}</div>
    <p class="muted" style="margin:6px 0 12px;font-size:12px;line-height:1.5">Auto lights an open case by the sun at the time it happened, with city lights on the night side. Day and Night hold that look everywhere; Off keeps the globe evenly lit.</p>

    <div class="section-label">FREE — OPENSTREETMAP 3D BUILDINGS</div>
    <div class="d-text"><p>Building footprints and heights from OpenStreetMap, served keyless by OpenFreeMap and raised on the terrain. They appear when you zoom into a town (below about 9 km altitude). Detail depends on how well the area is mapped. "Fly to ground view" turns them on.</p></div>
    <div class="btn-row"><button type="button" class="chip ${o.buildingsOn ? 'on' : ''}" id="ms-osm" aria-pressed="${o.buildingsOn ? 'true' : 'false'}">${o.buildingsOn ? t('✓ OSM BUILDINGS ON') : t('OSM BUILDINGS OFF')}</button></div>

    <div class="section-label">GOOGLE PHOTOREALISTIC 3D — YOUR OWN KEY</div>
    <div class="d-text"><p>${th('Paste a Google Maps Platform API key with the <b>Map Tiles API</b> enabled, and the globe switches to Google’s photorealistic 3D cities and terrain. OSM buildings are hidden while it is on.')}</p></div>
    <form id="ms-form" class="form-grid" autocomplete="off">
      <label class="full">GOOGLE MAPS API KEY
        <input name="key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="${o.hasStoredKey ? 'Saved in this browser — paste a new key to replace it' : 'AIza…'}" />
      </label>
      <div class="full btn-row">
        <button type="submit" class="chip on" id="ms-save">SAVE &amp; LOAD 3D TILES</button>
        ${o.photoreal.active
          ? html`<button type="button" class="chip" id="ms-off">TURN GOOGLE 3D OFF</button>`
          : o.hasStoredKey || o.envKey || o.ionToken
            ? html`<button type="button" class="chip" id="ms-on">TURN GOOGLE 3D ON</button>`
            : ''}
        ${o.hasStoredKey ? html`<button type="button" class="chip" id="ms-remove">REMOVE MY KEY</button>` : ''}
      </div>
      <div class="full muted" id="ms-status" role="status">${t('STATUS: {status}', { status: google })}</div>
    </form>

    <div class="section-label">GETTING A KEY</div>
    <ol class="d-text steps">
      <li>${th('Open the {console} and create or pick a project. Google asks for a billing account.', { console: raw('<a href="https://console.cloud.google.com/google/maps-apis/" target="_blank" rel="noopener">Google Maps Platform console</a>') })}</li>
      <li>${th('Enable the {api}.', { api: raw('<a href="https://console.cloud.google.com/apis/library/tile.googleapis.com" target="_blank" rel="noopener">Map Tiles API</a>') })}</li>
      <li>${th('Create an API key under <b>Keys &amp; Credentials</b>. Restrict it to the Map Tiles API and to this site’s address (HTTP referrer).')}</li>
      <li>${th('Paste it above. Check Google’s {pricing}.', { pricing: raw(`<a href="https://developers.google.com/maps/documentation/tile/usage-and-billing" target="_blank" rel="noopener">${esc(t('current pricing and free usage limits'))}</a>`) })}</li>
    </ol>
    <p class="caveat">${th('Your key is stored only in this browser (localStorage) and sent only to Google’s tile server (tile.googleapis.com). It is never uploaded anywhere else. Anyone who uses this browser profile could read it, so remove it on shared computers. If you host your own copy, you can set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env</code> instead.')}</p>`;
  const el = modal('MAP', content, { wide: false });
  // Redraw after a change, unless the dialog was closed while a slow map or key request ran:
  // it would come back on its own over whatever the person went on to do.
  const again = () => {
    if (el.isConnected) o.reopen();
  };
  const status = el.querySelector('#ms-status');
  const busy = (msg) => {
    status.textContent = t('STATUS: {status}', { status: t(msg) });
    for (const b of el.querySelectorAll('#ms-form button')) b.disabled = true;
  };
  const failMessage = (error) => {
    const m = String(error?.message || error || '');
    if (/40[013]/.test(m)) return 'Google refused the key (check that the Map Tiles API is enabled and the key restrictions allow this site).';
    if (/429/.test(m)) return 'Google says the key is over its quota.';
    return 'Could not load Google 3D tiles with this key.';
  };

  el.querySelector('#ms-style').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-style]');
    if (!b || b.classList.contains('on')) return;
    for (const x of el.querySelectorAll('#ms-style [data-style]')) x.disabled = true;
    await o.onStyle(b.dataset.style);
    again();
  });
  el.querySelector('#ms-light').addEventListener('click', (e) => {
    const b = e.target.closest('[data-light]');
    if (!b || b.classList.contains('on')) return;
    o.onLighting(b.dataset.light);
    again();
  });
  el.querySelector('#ms-names')?.addEventListener('click', async () => {
    await o.onNames(!o.names);
    again();
  });
  el.querySelector('#ms-osm').addEventListener('click', () => {
    o.onBuildings(!o.buildingsOn);
    again();
  });
  el.querySelector('#ms-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = e.target.key.value.trim();
    if (!key) return toast('Paste a key first');
    if (!/^[\w-]{20,60}$/.test(key)) return toast("That doesn't look like a Google API key");
    busy('Loading Google 3D tiles…');
    const r = await o.onSaveKey(key);
    toast(r.ok ? 'Google photorealistic 3D is on — zoom into a city' : failMessage(r.error), r.ok ? 2600 : 6000);
    again();
  });
  el.querySelector('#ms-remove')?.addEventListener('click', async () => {
    busy('Removing key…');
    await o.onRemoveKey();
    toast('Key removed from this browser');
    again();
  });
  el.querySelector('#ms-on')?.addEventListener('click', async () => {
    busy('Loading Google 3D tiles…');
    const r = await o.onPhotoreal(true);
    if (!r.ok) toast(failMessage(r.error), 6000);
    again();
  });
  el.querySelector('#ms-off')?.addEventListener('click', async () => {
    await o.onPhotoreal(false);
    again();
  });
}

/* ── "What did I see?" checker ───────────────────────────── */
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compassOptions = (selected) =>
  POINTS.map((p, i) => html`<option value="${i * 22.5}" ${selected === i * 22.5 ? 'selected' : ''}>${p}</option>`);

export function openExplain(o) {
  const p = o.prefill || {};
  const when = p.date ? new Date(p.date) : new Date();
  const local = new Date(when.getTime() - when.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const content = html`
    <h2>What did I see?</h2>
    <p class="lead">Describe the sighting and the app checks the ordinary explanations it can: planets, bright stars and the Moon, satellites (for the last three weeks), rocket launches, and the wind for lanterns and balloons.</p>
    <p class="lead">It also looks for airfields near you, where aircraft are a common cause, and for geomagnetic activity that could have lit an aurora.</p>
    <form id="ex-form" class="form-grid">
      <label>DATE &amp; TIME <span class="dim">(your time zone)</span><input name="date" type="datetime-local" required value="${local}" /></label>
      <label>WHAT IT DID<select name="motion">${Object.entries(o.motions).map(([k, v]) => html`<option value="${k}" ${p.motion === k ? 'selected' : ''}>${v}</option>`)}</select></label>
      <label>LATITUDE<input name="lat" type="number" step="any" min="-90" max="90" required value="${o.lat.toFixed(4)}" /></label>
      <label>LONGITUDE<input name="lon" type="number" step="any" min="-180" max="180" required value="${o.lon.toFixed(4)}" /></label>
      <label>DIRECTION YOU LOOKED<select name="az"><option value="">Not sure</option>${compassOptions(p.az)}</select></label>
      <label>HEIGHT IN THE SKY<select name="alt"><option value="">Not sure</option>${Object.entries(o.heights).map(([k, v]) => html`<option value="${v.alt}">${v.label}</option>`)}</select></label>
      <label>IT WAS MOVING TOWARD<select name="toward"><option value="">Not sure / didn't move</option>${compassOptions(null)}</select></label>
      <fieldset class="full ex-looks"><legend>HOW IT LOOKED</legend>
        <label><input type="checkbox" name="bright" /> Very bright</label>
        <label><input type="checkbox" name="blinking" /> Blinking or flashing</label>
        <label><input type="checkbox" name="colours" /> Changing colours</label>
        <label><input type="checkbox" name="orange" /> Orange, flickering</label>
      </fieldset>
      <div class="full btn-row">
        <button type="button" class="chip" id="ex-geo">⌖ USE MY LOCATION</button>
        <button type="submit" class="chip on">CHECK IT</button>
      </div>
    </form>
    <div id="ex-results" aria-live="polite"></div>`;
  const el = modal('WHAT DID I SEE?', content, { wide: false });
  const form = el.querySelector('#ex-form');
  el.querySelector('#ex-geo').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Geolocation unavailable');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        form.lat.value = pos.coords.latitude.toFixed(4);
        form.lon.value = pos.coords.longitude.toFixed(4);
        toast('Location set');
      },
      () => toast('Location permission denied'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
  const results = el.querySelector('#ex-results');
  let runId = 0;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const when = new Date(f.get('date'));
    if (Number.isNaN(when.getTime())) return toast('Check the date and time');
    const num = (k) => (f.get(k) === '' || f.get(k) == null ? null : Number(f.get(k)));
    const input = {
      date: when.toISOString(),
      lat: Number(f.get('lat')),
      lon: Number(f.get('lon')),
      report: {
        az: num('az'),
        alt: num('alt'),
        towardAz: num('toward'),
        motion: f.get('motion'),
        bright: f.get('bright') === 'on',
        blinking: f.get('blinking') === 'on',
        colours: f.get('colours') === 'on',
        orange: f.get('orange') === 'on',
      },
    };
    if (!Number.isFinite(input.lat) || !Number.isFinite(input.lon)) return toast('Check the coordinates');
    mount(results, html`<div class="loading-line">Checking the sky, satellites, launches and wind…</div>`);
    // A second press starts a new check; only the latest one may show its results.
    const id = ++runId;
    let r;
    try {
      r = await o.run(input);
    } catch (error) {
      if (id !== runId) return;
      console.warn('[explain]', error);
      mount(results, html`<p class="caveat">${t('The check failed: {error}. Please try again.', { error: String(error?.message || error) })}</p>`);
      return;
    }
    if (id !== runId) return;
    const top = r.candidates.slice(0, 6);
    mount(
      results,
      html`<div class="section-label" style="margin-top:14px">MOST LIKELY</div>
        <ol class="ex-list">${top.map(
          (c) => html`<li class="ex-${c.score >= 0.6 ? 'strong' : c.score >= 0.35 ? 'possible' : 'weak'}">
            <div class="ex-head"><b>${c.name}</b><span class="badge">${o.label(c.score)}</span></div>
            <div class="ex-bar"><i style="width:${Math.round(c.score * 100)}%"></i></div>
            <p>${c.reason}</p></li>`,
        )}</ol>
        <p class="caveat">${t('Checked: {list}.', { list: r.checked.join(' · ') })}${r.notes.length ? ` ${r.notes.join(' ')}` : ''} ${t("A match means an ordinary object was in the right place at the right time; it doesn't prove that's what you saw.")}</p>
        <div class="btn-row"><button type="button" class="chip on" id="ex-log">+ LOG THIS SIGHTING</button></div>`,
    );
    results.querySelector('#ex-log').addEventListener('click', () => o.onLog(input, top[0]));
    results.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}

/* ── Compare two cases ───────────────────────────────────── */
function caseFacts(c) {
  const uap = (c.tracks || []).find((tr) => tr.kind === 'uap');
  const st = uap ? trackStats(uap) : null;
  let light = '—';
  try {
    light = skyAt(c.lat, c.lon, c.date).light + (c.timeApprox ? ' (time approx.)' : '');
  } catch {
    /* ignore */
  }
  return {
    c,
    year: new Date(c.date).getUTCFullYear(),
    score: evidenceScore(c.evidence, (c.tracks || []).length > 0),
    shapes: shapeClasses(c.shape).map((k) => SHAPES[k].label),
    light,
    length: st?.length ?? null,
    speed: st?.avgSpeedKmh ?? null,
    alt: st ? st.maxAlt * 3.281 : null,
    duration: st?.duration ?? null,
  };
}

function bar(value, max, fmt) {
  if (value == null) return html`<span class="dim">no path</span>`;
  const w = max ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return html`<div class="cmp-bar"><i style="width:${w}%"></i></div><span class="cmp-val">${fmt(value)}</span>`;
}

export function openCompare({ a, cases, onOpen }) {
  const others = cases.filter((c) => c.id !== a.id).sort((x, y) => x.title.localeCompare(y.title));
  const preferred = others.find((c) => c.category === a.category && (c.tracks || []).length) || others[0];
  const render = (b) => {
    const A = caseFacts(a);
    const B = caseFacts(b);
    const max = (k) => Math.max(A[k] ?? 0, B[k] ?? 0);
    const row = (label, fa, fb) => html`<tr><th>${label}</th><td>${fa}</td><td>${fb}</td></tr>`;
    const evidence = (F) => html`${F.c.evidence.map((e) => html`<span class="badge">${EVIDENCE[e]?.label || e}</span>`)}`;
    return html`
      <table class="cmp-table">
        <thead><tr><th></th><th><a href="#/case/${A.c.id}" data-open="${A.c.id}">${A.c.title}</a></th><th><a href="#/case/${B.c.id}" data-open="${B.c.id}">${B.c.title}</a></th></tr></thead>
        <tbody>
          ${row('WHEN', `${A.year} · ${A.light}`, `${B.year} · ${B.light}`)}
          ${row('WHERE', A.c.place, B.c.place)}
          ${row('STATUS', STATUS[A.c.status]?.label, STATUS[B.c.status]?.label)}
          ${row('TYPE', CATEGORY[A.c.category] || A.c.category, CATEGORY[B.c.category] || B.c.category)}
          ${row('SHAPE', A.c.shape || '—', B.c.shape || '—')}
          ${row('WITNESSES', A.c.witnesses || '—', B.c.witnesses || '—')}
          ${row('DURATION', A.c.duration || '—', B.c.duration || '—')}
          ${row('EVIDENCE', html`<b>${A.score}/10</b> ${evidence(A)}`, html`<b>${B.score}/10</b> ${evidence(B)}`)}
          ${row('PATH LENGTH', bar(A.length, max('length'), (v) => `${v.toFixed(v < 10 ? 1 : 0)} km`), bar(B.length, max('length'), (v) => `${v.toFixed(v < 10 ? 1 : 0)} km`))}
          ${row('AVG SPEED', bar(A.speed, max('speed'), (v) => `${Math.round(v).toLocaleString()} km/h`), bar(B.speed, max('speed'), (v) => `${Math.round(v).toLocaleString()} km/h`))}
          ${row('MAX ALTITUDE', bar(A.alt, max('alt'), (v) => `${Math.round(v).toLocaleString()} ft`), bar(B.alt, max('alt'), (v) => `${Math.round(v).toLocaleString()} ft`))}
          ${row('PATH TIME', A.duration != null ? formatDuration(A.duration) : '—', B.duration != null ? formatDuration(B.duration) : '—')}
          ${row('EXPLANATION', A.c.explanation || STATUS[A.c.status]?.long, B.c.explanation || STATUS[B.c.status]?.long)}
        </tbody>
      </table>
      <p class="caveat">Speeds and altitudes come from the reconstructed UAP paths and are only as good as the reports behind them.</p>`;
  };
  const content = html`
    <h2>Compare cases</h2>
    <label class="cmp-pick">COMPARE WITH
      <select id="cmp-select">${others.map((c) => html`<option value="${c.id}" ${c.id === preferred.id ? 'selected' : ''}>${c.title} (${new Date(c.date).getUTCFullYear()})</option>`)}</select>
    </label>
    <div id="cmp-body">${render(preferred)}</div>`;
  const el = modal('COMPARE', content);
  const body = el.querySelector('#cmp-body');
  el.querySelector('#cmp-select').addEventListener('change', (e) => mount(body, render(cases.find((c) => c.id === e.target.value))));
  body.addEventListener('click', (e) => {
    const link = e.target.closest('[data-open]');
    if (!link) return;
    e.preventDefault();
    closeModal();
    onOpen(link.dataset.open);
  });
}
