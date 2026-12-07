/**
 * ornament-gold scene kit: time, text and layout helpers. Every function is a pure function of
 * time/frame and its arguments, so seeking backwards or jumping gives the same picture as
 * playback. The picture itself is painted with kit/gild.js, kit/ornament.js and kit/forms.js.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = document.fonts.load('400 1em Federo').then(() => document.fonts.ready);

const tokens = new Map();
/** A colour of theme.css as hex, e.g. color('vermilion'). Anything else passes through. */
export function color(name) {
  if (!tokens.has(name)) tokens.set(name, getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || name);
  return tokens.get(name);
}

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const lerp = (a, b, t) => a + (b - a) * t;

const rgb = hex => { const n = parseInt(hex.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const hex = c => `#${c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
/** Mixes two hex colours: mix('#000000', '#ffffff', 0.5). Tints exist only as mixes of two tokens. */
export const mix = (a, b, t) => { const x = rgb(color(a)), y = rgb(color(b)); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
/** Mixes a hex colour toward black (amount<0) or white (amount>0). */
export const shade = (c, amount) => mix(c, amount < 0 ? '#000000' : '#ffffff', Math.abs(amount));
/** A hex colour with alpha, for the soft passes of modelled forms only. */
export const alpha = (c, a) => { const [r, g, b] = rgb(color(c)); return `rgba(${r},${g},${b},${a})`; };

// ---------------------------------------------------------------- review

/**
 * Check camera for close-ups with `superint-video review --camera x,y,zoom`. Spread into the
 * scene's props; `checkCamera(props)` is null for the film camera, else {x, y, z}: the scene
 * point that lands in the frame centre, and the magnification.
 */
export const checkCameraProps = {
  camX: { type: 'number', default: 0, label: 'Check camera x' },
  camY: { type: 'number', default: 0, label: 'Check camera y' },
  camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
};
export const checkCamera = props => props.camZ > 0 ? { x: props.camX, y: props.camY, z: props.camZ } : null;

/** The camera of a block: the check camera while it is set, else the slow push. */
export const camera = (P, time, props, options) => checkCamera(props) ?? push(P, time, options);

// ---------------------------------------------------------------- motion

/** Spring progress 0→1 starting `at` seconds. Overshoots slightly; use clamp01 for opacity. */
export const enter = (time, at = 0, { stiffness = 120, damping = 16 } = {}) =>
  spring(time - at, { stiffness, damping });

/** Smooth 0→1 between two times (seconds), eased. */
export const between = (time, from, to, easing = ease.inOutCubic) =>
  interpolate(time, [from, to], [0, 1], { ease: easing });

/** Fade in after `inAt`, out before `outAt` (seconds). Omit outAt to stay visible. */
export const visible = (time, inAt, outAt = Infinity, length = 0.35) =>
  Math.min(between(time, inAt, inAt + length, ease.outCubic),
    outAt === Infinity ? 1 : 1 - between(time, outAt - length, outAt, ease.inCubic));

/** 1 until `out` seconds, then down to 0 within `length`. `out` of 0 never leaves. */
export const leave = (time, out, length = 0.5) => out > 0 ? 1 - between(time, out, out + length, ease.inCubic) : 1;

/** Rise into place: sets opacity and a vertical offset (in vmin) from a 0→1 progress. */
export function rise(el, p, distance = 2.4) {
  el.style.opacity = clamp01(p);
  el.style.transform = `translateY(${(1 - p) * distance}vmin)`;
}

/**
 * The slow push every held frame gets: the picture is one flat plane, so the camera only
 * moves over it and towards it, never round it. Returns a camera for panel.begin().
 */
export function push(P, time, { from = 1, zoom = 0.006, x = 0, y = 0, cx = P.w / 2, cy = P.h / 2 } = {}) {
  return { x: cx + x * P.u * time, y: cy + y * P.u * time, z: from + zoom * time };
}

/**
 * The light of a scene: it enters at the upper left and crosses the picture once in `seconds`,
 * a little above the middle, so every leaf has its moment. Returns a light for panel.end().
 */
export function sweep(P, time, { seconds = 9, from = -0.15, to = 1.15, y = 0.22, height = 0.62, strength = 1 } = {}) {
  const t = from + (to - from) * (time / seconds);
  return { x: t * P.w, y: (y + 0.05 * Math.sin(time * 0.6)) * P.h, h: height * Math.max(P.w, P.h), strength };
}

/** Tells the gilt lettering where the light stands, so its glint crosses with the light. */
export function sheen(P, light) {
  document.documentElement.style.setProperty('--sheen', clamp01(light.x / P.w).toFixed(4));
}

// ---------------------------------------------------------------- text

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Text with *emphasis* → HTML with <em>. Everything else is escaped. */
export const markup = text => escapeHtml(text).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/**
 * Renders text into `el` as per-word spans (once per distinct text) and returns them.
 * Emphasized words keep their <em>.
 */
export function splitWords(el, text) {
  if (el.dataset.source === text) return [...el.querySelectorAll('.word')];
  el.dataset.source = text;
  el.innerHTML = markup(text)
    .split(/(<em>.*?<\/em>)/)
    .map(part => part.startsWith('<em>')
      ? part.slice(4, -5).split(/(\s+)/).filter(Boolean).map(w => /^\s+$/.test(w) ? w : `<em class="word">${w}</em>`).join('')
      : part.split(/(\s+)/).filter(Boolean).map(w => /^\s+$/.test(w) ? w : `<span class="word">${w}</span>`).join(''))
    .join('');
  return [...el.querySelectorAll('.word')];
}

/** Staggered word reveal starting at `at` seconds, `gap` seconds apart. */
export function revealWords(words, time, at = 0, gap = 0.07, distance = 1.6) {
  words.forEach((word, i) => rise(word, enter(time, at + i * gap, { stiffness: 150, damping: 20 }), distance));
}

/** Shrinks font-size until `el` fits `width` px and `lines` lines (call after setting text). */
export function fitText(el, { max, min = max * 0.5, width = el.parentElement.clientWidth * 0.92, lines = 3 } = {}) {
  let size = max;
  el.style.fontSize = `${size}vmin`;
  const lineHeight = () => parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
  // scrollWidth is rounded to whole pixels: allow it one pixel, or a text that wraps exactly at
  // `width` never fits and shrinks to its minimum.
  while (size > min && (el.scrollWidth > width + 1 || el.offsetHeight > lineHeight() * lines + 1)) {
    size -= 0.25;
    el.style.fontSize = `${size}vmin`;
  }
  return size;
}

/**
 * Sets a line of text: splits it into words (once per text) and fits it (once per text, font
 * and frame size). Returns the word spans for revealWords().
 */
export function setWords(el, text, context, fit) {
  const words = splitWords(el, text);
  const key = `${text}|${context.font}|${context.width}x${context.height}`;
  if (fit && el.dataset.fitted !== key) { fitText(el, fit); el.dataset.fitted = key; }
  return words;
}

/** `A | B | C` → ['A', 'B', 'C']. */
export const parts = (text, separator = '|') => String(text).split(separator).map(part => part.trim()).filter(Boolean);

/** `Name: 12,5` → {label: 'Name', value: 12.5}; a part without a number has value null. */
export function pairs(text) {
  return parts(text).map(part => {
    const at = part.lastIndexOf(':'), label = at < 0 ? part : part.slice(0, at).trim(), raw = at < 0 ? '' : part.slice(at + 1).trim();
    const value = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    return { label, value: Number.isFinite(value) ? value : null };
  });
}

/** Locale-formatted count from `from` to `to` driven by progress p. */
export function count(p, from, to, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  const value = from + (to - from) * clamp01(p);
  return value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * Builds a scene's layout once, on the first frame, from the composition size:
 * `const layout = once(ctx => {...})` then `const L = layout(context)` in render.
 */
export function once(build) {
  let built = null;
  return context => (built ??= build(context));
}

/** Builds something once per distinct key (a text, a list of values) and keeps the last. */
export function cached(build) {
  let key = null, value = null;
  return (k, ...rest) => { if (k !== key) { key = k; value = build(k, ...rest); } return value; };
}
