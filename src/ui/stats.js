import { html, raw, mount, esc } from '../util/dom.js';
import { t } from '../i18n/index.js';

/**
 * The statistics view: what the archives hold, charted. Every chart is one
 * series, so identity never rests on colour: the archive rows are small
 * multiples with their names beside them, and the bar lists carry labels.
 */
const WIDE_W = 640; // SVG user units; the SVG scales to its box
const NARROW_W = 340;

/** Row of stat tiles. */
export const tiles = (items) =>
  html`<div class="stat-row stats-tiles">${items.map(
    (tile) => html`<div class="stat"><div class="v">${tile.value}</div><div class="k">${tile.label}</div>${tile.note ? html`<div class="n">${tile.note}</div>` : ''}</div>`,
  )}</div>`;

const compact = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : n.toLocaleString());

const LABEL_W = 144; // user units between the row names and the plot
/** Rough width of a 12px label: Chinese, Japanese and Korean letters are square, the rest about half that. */
const labelWidth = (s) => [...s].reduce((w, c) => w + (c.charCodeAt(0) >= 0x2e80 ? 12 : 5.8), 0);
/**
 * An SVG label does not wrap and a translated name can be twice the English
 * length: break one that is too wide at the space nearest its middle.
 */
function labelLines(text) {
  if (labelWidth(text) <= LABEL_W) return [text];
  let cut = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (cut < 0 || Math.abs(i - text.length / 2) < Math.abs(cut - text.length / 2))) cut = i;
  return cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
}

/**
 * Records per year, one small multiple per archive, each on its own scale
 * (their sizes differ a hundredfold). `rows`: [{ label, color, counts, from }]
 * where counts[i] is the count for year from + i.
 */
export function yearMultiples(rows, from, to, { narrow = false } = {}) {
  // On a phone the names and peaks sit above each plot, so the whole span of years fits the screen without scrolling.
  const W = narrow ? NARROW_W : WIDE_W;
  const H = 38;
  const head = narrow ? 24 : 0;
  const gap = narrow ? 14 : 12;
  const left = narrow ? 6 : 150;
  const right = narrow ? 6 : 70;
  const labelMax = narrow ? 180 : LABEL_W;
  const plotW = W - left - right;
  const x = (y) => left + ((y - from) / (to - from)) * plotW;
  const height = rows.length * (head + H + gap) + 22;
  const parts = [];
  rows.forEach((r, i) => {
    const top = i * (head + H + gap) + head;
    const vals = r.counts.slice(from - r.from, to - r.from + 1);
    const max = Math.max(1, ...vals);
    const peak = vals.indexOf(max);
    const y = (v) => top + H - (v / max) * H;
    const pts = vals.map((v, k) => `${x(from + k).toFixed(1)},${y(v).toFixed(1)}`);
    const lines = labelLines(t(r.label));
    const nameText = lines.map((line, k) => `<text x="0" y="${top + (lines.length > 1 ? 9 + k * 12 : H / 2 - 2)}" class="sv-label">${esc(line)}</text>`);
    if (narrow)
      parts.push(
        `<text x="0" y="${top - 9}" class="sv-label">${esc(t(r.label))}</text>`,
        `<text x="${W}" y="${top - 9}" class="sv-sub" text-anchor="end">${esc(`${t('peak {n}', { n: compact(max) })} · ${from + peak}`)}</text>`,
      );
    else
      parts.push(
        ...nameText,
        `<text x="0" y="${top + (lines.length > 1 ? 34 : H / 2 + 12)}" class="sv-sub">${esc(t('{n} total', { n: r.total.toLocaleString() }))}</text>`,
        `<text x="${W - right + 8}" y="${top + 12}" class="sv-sub">${esc(t('peak {n}', { n: compact(max) }))}</text>`,
        `<text x="${W - right + 8}" y="${top + 25}" class="sv-sub">${from + peak}</text>`,
      );
    parts.push(
      `<line x1="${left}" x2="${W - right}" y1="${top + H}" y2="${top + H}" class="sv-base"/>`,
      `<path d="M${x(from)},${top + H} L${pts.join(' L')} L${x(to)},${top + H} Z" fill="${r.color}" fill-opacity="0.12"/>`,
      `<polyline points="${pts.join(' ')}" fill="none" stroke="${r.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
      `<circle cx="${x(from + peak)}" cy="${y(max)}" r="4" fill="${r.color}" stroke="#0a0f17" stroke-width="2"/>`,
    );
  });
  const axisY = rows.length * (head + H + gap) + 4;
  for (let yr = Math.ceil(from / 20) * 20; yr <= to; yr += 20)
    parts.push(`<text x="${x(yr)}" y="${axisY + 12}" class="sv-sub" text-anchor="${x(yr) < 14 ? 'start' : 'middle'}">${yr}</text>`);
  // Hover: a vertical rule and the value in every row for the year under the pointer.
  parts.push(`<line class="sv-rule" x1="0" x2="0" y1="0" y2="${axisY}" visibility="hidden"/>`);
  parts.push(`<rect class="sv-hit" x="${left}" y="0" width="${plotW}" height="${axisY}" fill="transparent"/>`);
  return {
    svg: html`<div class="stats-chart"><svg class="stats-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${t('Records per year in each archive, {from} to {to}', { from, to })}">${raw(parts.join(''))}</svg></div>`,
    bind(root, tooltip) {
      const svg = root.querySelector('.stats-svg');
      // A name that is still wider than the gap after breaking (a Japanese one has no space to break at) is squeezed to fit; measured, because textLength also stretches a shorter one.
      for (const label of svg.querySelectorAll('.sv-label'))
        if (label.getComputedTextLength?.() > labelMax) {
          label.setAttribute('textLength', labelMax);
          label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
      const rule = svg.querySelector('.sv-rule');
      const hit = svg.querySelector('.sv-hit');
      const showAt = (e) => {
        const box = svg.getBoundingClientRect();
        const ux = ((e.clientX - box.left) / box.width) * W;
        const year = Math.round(from + ((ux - left) / plotW) * (to - from));
        if (year < from || year > to) return;
        rule.setAttribute('x1', x(year));
        rule.setAttribute('x2', x(year));
        rule.setAttribute('visibility', 'visible');
        tooltip.show(
          e,
          `<b>${year}</b>${rows.map((r) => `<br><i style="background:${r.color}"></i>${esc(t(r.label))}: ${(r.counts[year - r.from] || 0).toLocaleString()}`).join('')}`,
        );
      };
      const hide = () => {
        rule.setAttribute('visibility', 'hidden');
        tooltip.hide();
      };
      hit.addEventListener('pointermove', showAt);
      // A tap has no hover: it shows the year where the finger lands, and the numbers stay up after the finger lifts
      // (a touch "leaves" as it ends). Sliding the chart sideways cancels the touch and takes them down.
      hit.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && showAt(e));
      hit.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && hide());
      hit.addEventListener('pointercancel', hide);
    },
  };
}

/**
 * Horizontal bars with the value at the tip. `items`: [{ label, value, hint?, strong? }].
 * `color` fills every bar; `strong` bars stay full colour when `emphasis` is on,
 * and the rest are muted.
 */
export function barList(items, { color, emphasis = false, unit = '' } = {}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const total = items.reduce((n, i) => n + i.value, 0);
  return html`<div class="bar-list" role="list">${items.map((i) => {
    const pct = (i.value / max) * 100;
    const share = total ? Math.round((i.value / total) * 100) : 0;
    const fill = emphasis && !i.strong ? 'rgba(232,234,237,0.22)' : color;
    return html`<div class="bar-row" role="listitem" title="${t(i.hint || i.label)}: ${i.value.toLocaleString()}${unit} (${share}%)">
      <span class="bar-label">${i.label}</span>
      <span class="bar-track"><i style="width:${pct.toFixed(1)}%;background:${fill}"></i></span>
      <span class="bar-value">${i.value.toLocaleString()}${emphasis ? html` <span class="dim">${share}%</span>` : ''}</span>
    </div>`;
  })}</div>`;
}

/** A small floating tooltip for the charts. */
export function makeTooltip(root) {
  const el = document.createElement('div');
  el.className = 'stats-tip hidden';
  root.appendChild(el);
  return {
    show(e, htmlText) {
      el.innerHTML = htmlText;
      el.classList.remove('hidden');
      const box = root.getBoundingClientRect();
      const x = Math.min(e.clientX - box.left + 14, box.width - el.offsetWidth - 8);
      el.style.left = `${Math.max(8, x)}px`;
      el.style.top = `${e.clientY - box.top + root.scrollTop + 14}px`;
    },
    hide() {
      el.classList.add('hidden');
    },
  };
}

/** A plain table of the same numbers, for screen readers and copying. */
export const dataTable = (caption, head, rows) =>
  html`<details class="stats-table"><summary>Show as a table</summary><table><caption>${caption}</caption><thead><tr>${head.map((h) => html`<th>${h}</th>`)}</tr></thead><tbody>${rows.map(
    (r) => html`<tr>${r.map((c) => html`<td>${typeof c === 'number' ? c.toLocaleString() : c}</td>`)}</tr>`,
  )}</tbody></table></details>`;

export { mount };
