/**
 * editorial-data scene kit: the helpers every block shares. Charts are in chart.js (scales,
 * axes, lines, notes), the map in map.js, the lettering in type.js. Every function is a pure
 * function of time and its arguments, so seeking backwards or jumping gives the same picture as
 * playback.
 */
import { random } from '/runtime/scene.js';

export { random };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all([
  document.fonts.load("600 64px 'Newsreader'", 'Aa Ää Öß 0123'),
  document.fonts.load("400 64px 'Newsreader'", 'Aa Ää Öß 0123'),
  document.fonts.load("400 64px 'Newsreader'", 'ő'),
  document.fonts.load("italic 400 64px 'Newsreader'", 'Aa Ää Öß 0123'),
  document.fonts.load("400 64px 'Instrument Sans'", 'Aa Ää Öß 0123'),
  document.fonts.load("600 64px 'Instrument Sans'", 'Aa Ää Öß 0123'),
  document.fonts.load("400 64px 'Instrument Sans'", 'ő'),
]).then(() => document.fonts.ready);

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
};
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));
/** Seeded value in [a, b). */
export const R = (seed, i, a = 0, b = 1) => a + (b - a) * random(String(seed), i);

/** A canvas (offscreen when available). */
export function canvas(w, h) {
  const W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h));
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
}

/**
 * Builds once per frame size (and per `extra` key, for props that change the layout): a layout
 * made at one size is wrong at another.
 */
export function bySize(build, extra = () => '') {
  let built = null, key = '';
  return context => {
    const k = `${context.width}x${context.height}/${extra(context)}`;
    if (k !== key) { built = build(context); key = k; }
    return built;
  };
}

/** The format of a frame: wide (16:9), tall (9:16) or square, and `u` = 1 vmin in px. */
export function formatOf(W, H) {
  const a = W / H;
  return { wide: a > 1.2, tall: a < 0.8, square: a >= 0.8 && a <= 1.2, u: Math.min(W, H) / 100 };
}

const LANG = () => document.documentElement.lang || 'de';
/** A number in the page's language: 124.500 or 124,500; `sign` adds + to positive values. */
export function fmt(v, { decimals = 0, sign = false } = {}) {
  const d = Math.max(0, Math.round(decimals || 0));
  const s = Number(v).toLocaleString(LANG(), { minimumFractionDigits: d, maximumFractionDigits: d });
  return sign && v > 0 ? `+${s}` : s.replace('-', '−');
}

/** A list prop: items split on semicolons or new lines, trimmed, empty ones dropped. */
export const list = v => String(v ?? '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);
/** A list of numbers: "6 6,5 7" or "6; 6.5; 7" (split on spaces or semicolons; a comma is a decimal comma). */
export function numbers(v) {
  return String(v ?? '').split(/[;\s]+/).map(p => parseFloat(p.trim().replace(/,$/, '').replace(',', '.').replace('−', '-'))).filter(n => Number.isFinite(n));
}
/**
 * Series: items split on semicolons or new lines, each "name: 6 6,5 7" (the name is optional;
 * values split on spaces, a comma is a decimal comma). Items without a number are dropped.
 */
export function seriesOf(v) {
  return list(v).map(s => {
    const i = s.search(/:(\s|$)/);
    return { name: i < 0 ? '' : s.slice(0, i).trim(), values: numbers(i < 0 ? s : s.slice(i + 1)) };
  }).filter(s => s.values.length);
}
/** "label: text" pairs ("2009: Erste Fahrradstraße; 2020: …"); an item without a colon has an empty label. */
export function pairs(v) {
  return list(v).map(s => { const i = s.indexOf(':'); return i < 0 ? { key: '', text: s } : { key: s.slice(0, i).trim(), text: s.slice(i + 1).trim() }; });
}

/** A name made comparable: lower case, trimmed, umlauts spelt out, accents gone. */
export const norm = s => String(s ?? '').trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.]/g, '').replace(/\s+/g, ' ');

/** Mixes two '#rrggbb' colours (t = 0 gives a, 1 gives b). */
export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('')}`;
}
/** A colour prop's value as '#rrggbb' (falls back to `def`). */
export const hex = (v, def) => (/^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : def);

/** The page's colours (as in theme.css). */
export const C = {
  paper: '#f7f5f0', ink: '#161513', text: '#4a4843', mute: '#87847c', grid: '#dedad1', axis: '#2b2a27',
  context: '#b9b5ab', land: '#e6e2d8', highlight: '#d9481c', contrast: '#2f5d8a',
  seq: ['#f2e4d6', '#eebd9c', '#e5875f', '#d9481c', '#8f2a0c'],
};
