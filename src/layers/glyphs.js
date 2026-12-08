/**
 * Map symbols for the archive layers. Case files are rings, official releases
 * diamonds and your own sightings triangles (layers/items.js); each archive
 * gets a shape of its own in the same style (a dark disc behind a glowing
 * outline and a bright centre):
 *
 *   Blue Book        a file with a folded corner
 *   GEIPAN           a shield
 *   MUFON files      a hexagon
 *   Research archives  an open book
 *   Civilian reports a four-point spark
 *   Earthquakes      a pentagon with a seismograph trace
 *   Fireballs        a comet: a bright head with its tail
 *   Drone restrictions  a quadcopter: a body and four rotors
 *   Nuclear sites    a cooling tower
 *   Military bases   a five-point star
 *
 * The outlines are SVG paths in a 16 × 16 box, so the same shapes draw on the
 * map (canvas) and in the layer list (inline SVG).
 */
export const GLYPHS = {
  bluebook: { path: 'M4.3 1.8h5.3l2.9 2.9v9.5H4.3z', detail: 'M9.6 1.8v2.9h2.9', dot: [8.4, 9.4] },
  geipan: { path: 'M8 1.6l5.2 1.9v4.6c0 3-2.2 5.1-5.2 6.4-3-1.3-5.2-3.4-5.2-6.4V3.5z', detail: null, dot: [8, 7.7] },
  mufon: { path: 'M8 1.7l5.4 3.15v6.3L8 14.3l-5.4-3.15v-6.3z', detail: null, dot: [8, 8] },
  journals: { path: 'M1.8 4c2-.8 4.2-.8 6.2.7 2-1.5 4.2-1.5 6.2-.7v8.1c-2-.8-4.2-.8-6.2.7-2-1.5-4.2-1.5-6.2-.7z', detail: 'M8 4.7v8.1', dot: null },
  quakes: { path: 'M8 1.7l5.8 4.2-2.2 6.8H4.4L2.2 5.9z', detail: 'M4.7 8.7h1.4l1-2.6 1.7 4 1-1.4h1.6', dot: null },
  fireballs: { path: 'M13.4 2.6c-3.7.1-6.7 1.6-8.7 4.3L2.2 13.8l6.9-2.5c2.7-2 4.2-5 4.3-8.7z', detail: 'M6.6 9.6 3.9 12.1', dot: [10.2, 5.8] },
  nuclear: { path: 'M3.4 14.2C4.8 11 5 7.2 4.4 3h7.2c-.6 4.2-.4 8 1 11.2z', detail: 'M4.8 6h6.4', dot: [8, 10.2] },
  bases: { path: 'M8 2l1.6 4.4 4.7.2-3.7 2.8 1.3 4.5L8 11.3l-3.9 2.6 1.3-4.5-3.7-2.8 4.7-.2z', detail: null, dot: [8, 8.6] },
  nuforc: { path: 'M8 1.4L9.7 6.3 14.6 8 9.7 9.7 8 14.6 6.3 9.7 1.4 8 6.3 6.3z', detail: null, dot: [8, 8] },
  drones: {
    path: 'M6.3 6.3h3.4v3.4H6.3zM3.9 1.7a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM12.1 1.7a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM3.9 9.9a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM12.1 9.9a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z',
    detail: 'M5.4 5.4l.9.9M10.6 5.4l-.9.9M5.4 10.6l.9-.9M10.6 10.6l-.9-.9',
    dot: [8, 8],
  },
};

/**
 * The Moon's places, in the same style: a flag where people landed, a lander
 * for the robotic landings, a burst for an impact, waves for a sea, rings for
 * a basin, a rim with its central peak for a crater, and peaks for mountains
 * and valleys. A lunar report is a numbered ring (drawn in app/moonglobe.js);
 * its symbol here is for the layer list.
 */
export const MOON_GLYPHS = {
  'moon-flag': { path: 'M5.2 2.4h7.4v5.2H5.2z', detail: 'M5.2 2.4v11.8M3.2 14.2h4', dot: [8.9, 5] },
  'moon-lander': { path: 'M5.4 4.4h5.2l1.3 4.3H4.1z', detail: 'M4.7 8.7 2.6 12.9M11.3 8.7l2.1 4.2M1.6 12.9h2M12.4 12.9h2M8 8.7v3.4M8 4.4V2.4', dot: null },
  'moon-impact': { path: 'M8 1.6l1.3 3.8 3.9-1.3-2.4 3.3 3.6 1.8-4 .6.6 4L8 11.2l-3 2.6.6-4-4-.6 3.6-1.8-2.4-3.3 3.9 1.3z', detail: null, dot: [8, 8.2] },
  'moon-sea': { path: 'M2.4 8.2c0-3.2 2.6-5.6 5.8-5.6s5.4 2.2 5.4 5.2-2.4 5.6-5.6 5.6-5.6-2.2-5.6-5.2z', detail: 'M4.4 7.4c1.2-1 2.4 1 3.6 0s2.4 1 3.6 0M4.8 10c1-.8 2 .8 3 0s2 .8 3 0', dot: null },
  'moon-basin': { path: 'M8 1.8a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 8 1.8z', detail: 'M8 4.2a3.8 3.8 0 1 1 0 7.6A3.8 3.8 0 0 1 8 4.2z', dot: [8, 8] },
  'moon-crater': { path: 'M8 2.2a5.8 5.8 0 1 1 0 11.6A5.8 5.8 0 0 1 8 2.2z', detail: 'M4.5 6.4a4 4 0 0 1 7 0', dot: [8, 9] },
  'moon-range': { path: 'M1.6 13.2 6 5.4l2.8 4.6 1.9-2.9 3.7 6.1z', detail: 'M4.6 7.9 6 8.9l1.2-1', dot: null },
  'moon-report': { path: 'M8 1.8a6.2 6.2 0 1 1 0 12.4A6.2 6.2 0 0 1 8 1.8z', detail: 'M6.7 5.6 8.3 4.7v6.6M6.6 11.3h3.4', dot: null },
};

const cache = new Map();
const PX = 2; // drawn at twice the size so the symbols stay sharp on high-DPI screens

/**
 * The symbol for a layer as a data URL, drawn in white so a billboard can tint
 * it with its own colour (the dark backdrop stays dark). Returned as a URL so
 * Cesium keeps one texture for every marker that uses it.
 */
export function glyphUrl(layer) {
  if (cache.has(layer)) return cache.get(layer);
  const shape = GLYPHS[layer] || MOON_GLYPHS[layer];
  const size = 24;
  const c = document.createElement('canvas');
  c.width = c.height = size * PX;
  const g = c.getContext('2d', { willReadFrequently: true }); // read back at once: drawn on the CPU (see items.js)
  g.scale((size * PX) / 16, (size * PX) / 16);
  const path = new Path2D(shape.path);
  // A dark backdrop keeps the symbol readable over snow, desert and cloud.
  g.fillStyle = 'rgba(4, 8, 14, 0.6)';
  g.fill(path);
  g.globalAlpha = 0.22;
  g.fillStyle = '#fff';
  g.fill(path);
  g.globalAlpha = 1;
  g.shadowColor = '#fff';
  g.shadowBlur = 5 * PX;
  g.strokeStyle = '#fff';
  g.lineWidth = 1.3;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke(path);
  g.shadowBlur = 0;
  if (shape.detail) g.stroke(new Path2D(shape.detail));
  if (shape.dot) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(shape.dot[0], shape.dot[1], 1.2, 0, Math.PI * 2);
    g.fill();
  }
  const url = c.toDataURL();
  cache.set(layer, url);
  return url;
}

// Symbols used only in the layer list: the markers drawn in layers/items.js, and the live layers.
const LIST_ONLY = {
  cases: { path: 'M8 2.4a5.6 5.6 0 1 1 0 11.2A5.6 5.6 0 0 1 8 2.4z', detail: null, dot: [8, 8] },
  official: { path: 'M8 1.8l6.2 6.2L8 14.2 1.8 8z', detail: null, dot: [8, 8] },
  user: { path: 'M8 2l6 11H2z', detail: null, dot: [8, 9.6] },
  // The live layers: a satellite with its solar panels, a rocket, an airspace volume (a cylinder) and a tower.
  satellites: { path: 'M6 6.2h4v3.6H6z', detail: 'M1.4 6.4h3.2v3.2H1.4zM11.4 6.4h3.2v3.2h-3.2zM4.6 8H6M10 8h1.4M8 6.2V3.4', dot: [8, 8] },
  launches: { path: 'M8 1.5c2 2 2.6 4.6 2.2 7.6H5.8C5.4 6.1 6 3.5 8 1.5z', detail: 'M5.8 9.1L4 12.4l2.4-1M10.2 9.1l1.8 3.3-2.4-1M8 12v2.6', dot: [8, 5.4] },
  airspace: { path: 'M2.6 5.2c0-1.2 2.4-2.1 5.4-2.1s5.4.9 5.4 2.1v5.6c0 1.2-2.4 2.1-5.4 2.1s-5.4-.9-5.4-2.1z', detail: 'M2.6 5.2c0 1.2 2.4 2.1 5.4 2.1s5.4-.9 5.4-2.1', dot: null },
  buildings: { path: 'M7 14.2V2.2h5.6v12z', detail: 'M3.2 14.2V7.2H7M1.8 14.2h12.4M9 5h1.6M9 7.4h1.6M9 9.8h1.6', dot: null },
};

/** The symbol for a layer as an inline SVG string (outline in the current colour), for the layer list and list rows; null when it has none. */
export function glyphSvg(layer, className = 'swatch') {
  const shape = GLYPHS[layer] || LIST_ONLY[layer] || MOON_GLYPHS[layer];
  if (!shape) return null;
  return `<svg class="${className}" viewBox="0 0 16 16" aria-hidden="true"><path d="${shape.path}" class="body" />${
    shape.detail ? `<path d="${shape.detail}" class="line" />` : ''
  }${shape.dot ? `<circle cx="${shape.dot[0]}" cy="${shape.dot[1]}" r="1.1" class="dot" />` : ''}</svg>`;
}
