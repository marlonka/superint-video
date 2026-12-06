/**
 * transit-map scene kit: the helpers every block shares. The map itself is in net.js (routes,
 * stations, names, drawing), the invented city in city.js, the lettering in type.js and the
 * figures built from lines in digits.js. Every function is a pure function of time and its
 * arguments, so seeking backwards or jumping gives the same picture as playback.
 */
import { random } from '/runtime/scene.js';

export { random };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all([
  document.fonts.load("500 64px 'Red Hat Text'", 'Aa Ää Öß 0123'),
  document.fonts.load("700 64px 'Red Hat Text'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 64px 'Red Hat Text'", 'ő'),
  document.fonts.load("800 64px 'Red Hat Display'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 64px 'Red Hat Display'", 'Aa Ää Öß 0123'),
  document.fonts.load("800 64px 'Red Hat Display'", 'ő'),
]).then(() => document.fonts.ready);

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const clamp01 = v => clamp(v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
  back: t => { const c = 1.7; t = clamp(t); return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));
/** Seeded value in [a, b). */
export const R = (seed, i, a = 0, b = 1) => a + (b - a) * random(String(seed), i);

/** A canvas (offscreen when available). */
export function canvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))) : Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
  return c;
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

/** Locale-formatted number. */
export function count(p, from, to, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  const value = from + (to - from) * clamp01(p);
  return value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** A list prop: items split on semicolons or new lines, trimmed, empty ones dropped. */
export const list = v => String(v ?? '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);
/** A list of numbers ("4, 15,5; 40" → [4, 15.5, 40]; a comma between digits is a decimal comma only inside a `;` list). */
export function numbers(v) {
  const s = String(v ?? '');
  const parts = s.includes(';') || s.includes('\n') ? s.split(/[;\n]/) : s.split(/,\s+|\s+/);
  return parts.map(p => parseFloat(p.trim().replace(',', '.'))).filter(n => Number.isFinite(n));
}

/** Mixes two '#rrggbb' colours (t = 0 gives a, 1 gives b). */
export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('')}`;
}
/** A colour prop's value as '#rrggbb' (falls back to `def`). */
export const hex = (v, def) => (/^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : def);
