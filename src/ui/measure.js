/**
 * The measuring tool: click two places on the globe (or mark the middle of the
 * view from the keyboard) for the distance and direction between them, and
 * enter the angles a witness gave for the height and size they stand for.
 */
import * as Cesium from 'cesium';
import { html, mount } from '../util/dom.js';
import { t, locale } from '../i18n/index.js';
import { compass } from '../services/sky.js';
import { measure, heightAt, widthAt } from '../services/measure.js';

const COLOR = Cesium.Color.fromCssColorString('#ffd166');
const num = (v, digits) => v.toLocaleString(locale(), { maximumFractionDigits: digits });

/** "350 m (1,148 ft)" below a kilometre, "12.4 km (7.7 mi)" above. */
export function formatLength(km) {
  if (km < 1) return `${num(km * 1000, km < 0.01 ? 1 : 0)} m (${num(km * 3280.84, 0)} ft)`;
  const digits = km < 100 ? 1 : 0;
  return `${num(km, digits)} km (${num(km * 0.621371, digits)} mi)`;
}

/** Heights are quoted in feet however large they are. */
export const formatHeight = (km) => (km < 1 ? formatLength(km) : `${num(km, km < 100 ? 1 : 0)} km (${num(km * 3280.84, 0)} ft)`);

/** An angle typed into a field; a decimal comma is accepted. */
const angle = (text) => (String(text).trim() === '' ? NaN : Number(String(text).trim().replace(',', '.')));

export function createMeasure(viewer, { onChange = () => {}, render = () => {} } = {}) {
  const panel = document.createElement('section');
  panel.id = 'measure';
  panel.className = 'measure glass hidden';
  panel.setAttribute('role', 'region');
  document.body.appendChild(panel);

  const source = new Cesium.CustomDataSource('uap-measure');
  viewer.dataSources.add(source);
  let points = [];
  let on = false;
  let lastFocus = null;
  let settling = 0; // the timer that redraws while the line is being worked out

  function draw() {
    source.entities.removeAll();
    points.forEach((p, i) =>
      source.entities.add({
        position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat),
        point: { pixelSize: 11, color: COLOR, outlineColor: Cesium.Color.BLACK, outlineWidth: 2, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND },
        label: {
          text: i ? 'B' : 'A',
          font: '700 14px "JetBrains Mono", monospace',
          fillColor: COLOR,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 4,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -20),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      }),
    );
    if (points.length === 2)
      source.entities.add({
        polyline: { positions: points.map((p) => Cesium.Cartesian3.fromDegrees(p.lon, p.lat)), width: 3, material: COLOR, clampToGround: true, arcType: Cesium.ArcType.GEODESIC },
      });
    render();
    // The line lies on the ground, and its shape is worked out in the background: draw again once it is ready.
    clearInterval(settling);
    if (points.length < 2) return;
    let left = 100; // ten seconds at most
    settling = setInterval(() => {
      render();
      if (viewer.dataSourceDisplay.ready && left < 97) left = 0;
      if (--left <= 0) clearInterval(settling);
    }, 100);
  }

  function results() {
    const out = panel.querySelector('.measure-out');
    if (points.length < 2) {
      out.textContent = points.length ? t('Now click the second place (B): where the object was.') : t('Click the first place (A): where the witness stood.');
      panel.querySelector('.measure-angles').hidden = true;
      return;
    }
    const m = measure(points[0], points[1]);
    const dir = (deg) => (deg == null ? '—' : `${compass(deg)} ${Math.round(deg) % 360}°`);
    mount(out, html`<b>${formatLength(m.km)}</b> <span>A → B ${dir(m.bearing)}</span> <span>B → A ${dir(m.back)}</span>`);
    panel.querySelector('.measure-angles').hidden = false;
    sums(m.km);
  }

  function sums(km = measure(points[0], points[1]).km) {
    const up = angle(panel.querySelector('[name="up"]').value);
    const wide = angle(panel.querySelector('[name="wide"]').value);
    const h = heightAt(km, up);
    const w = widthAt(km, up, wide);
    panel.querySelector('.measure-height').textContent = h == null ? '—' : formatHeight(h);
    panel.querySelector('.measure-width').textContent = w == null ? '—' : formatLength(w);
  }

  function open() {
    mount(
      panel,
      html`<div class="measure-head"><span class="panel-title">${t('MEASURE')}</span>
        <button class="chip small" type="button" data-measure="centre" title="${t('Use the place in the middle of the screen')}">${t('MARK CENTRE')}</button>
        <button class="chip small" type="button" data-measure="clear">${t('CLEAR')}</button>
        <button class="icon-btn" type="button" data-measure="close" aria-label="${t('Stop measuring')}" title="${t('Stop measuring')}">✕</button></div>
      <div class="measure-out" role="status"></div>
      <div class="measure-angles" hidden>
        <label>${t('Angle above the horizon (°)')} <input name="up" type="text" inputmode="decimal" value="30" autocomplete="off" /></label>
        <span>${t('height over B')} <b class="measure-height"></b></span>
        <label>${t('Apparent width (°; the Moon is 0.5)')} <input name="wide" type="text" inputmode="decimal" value="0.5" autocomplete="off" /></label>
        <span>${t('true width')} <b class="measure-width"></b></span>
      </div>`,
    );
    panel.setAttribute('aria-label', t('Measure'));
    results();
  }

  panel.addEventListener('click', (e) => {
    const what = e.target.closest('[data-measure]')?.dataset.measure;
    if (what === 'close') api.stop();
    else if (what === 'clear') {
      points = [];
      draw();
      results();
    } else if (what === 'centre') {
      const c = viewer.scene.canvas;
      api.click(new Cesium.Cartesian2(c.clientWidth / 2, c.clientHeight / 2));
    }
  });
  panel.addEventListener('input', () => points.length === 2 && sums());

  const api = {
    get on() {
      return on;
    },
    get points() {
      return points;
    },
    start() {
      if (on) return;
      on = true;
      lastFocus = document.activeElement;
      points = [];
      open();
      panel.classList.remove('hidden');
      onChange(true);
    },
    stop() {
      if (!on) return;
      on = false;
      const inside = panel.contains(document.activeElement);
      points = [];
      draw();
      panel.classList.add('hidden');
      if (inside) lastFocus?.focus?.();
      onChange(false);
    },
    toggle() {
      if (on) api.stop();
      else api.start();
    },
    /** A click on the globe (window position). A third click starts a new measurement. */
    click(position) {
      const ray = viewer.camera.getPickRay(position);
      const hit = (ray && viewer.scene.globe.pick(ray, viewer.scene)) || viewer.camera.pickEllipsoid(position);
      if (!hit) return;
      const c = Cesium.Cartographic.fromCartesian(hit);
      if (points.length === 2) points = [];
      points.push({ lat: Cesium.Math.toDegrees(c.latitude), lon: Cesium.Math.toDegrees(c.longitude) });
      draw();
      results();
    },
  };
  return api;
}
