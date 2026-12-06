// The documentary's lettering and the shots of the station: layout per format, words that fade up
// one by one (no bounce: this is a quiet film), a lower third with live readouts, and camera rigs
// for the station that place the dish in the room the words leave.
import { clamp01, splitWords, fitText, between, ease } from './kit.js';
import { v3 } from './m.js';

/** wide / tall / square, the vmin unit and the frame size. */
export function frameOf(width, height) {
  const a = width / height;
  return { wide: a > 1.2, tall: a < .8, square: a >= .8 && a <= 1.2, u: Math.min(width, height) / 100, W: width, H: height };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** Sets an element's text once per distinct value. */
export function text(el, value) {
  if (el.dataset.t !== value) { el.textContent = value; el.dataset.t = value; }
}

/**
 * A headline in `el` fitted to (w px, lines) with words that fade up from a soft blur, `gap` apart
 * from `at`; `out` (0..1) takes them away again. Returns the words.
 */
export function headline(el, value, { time, at = 0, gap = .09, size, min, width, lines = 3, out = 0, key = '' }) {
  const words = splitWords(el, value);
  const k = value + '|' + width + '|' + size + '|' + lines + key;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`;
    fitText(el, { max: size, min: min ?? size * .55, width, lines });
    el.dataset.fit = k;
  }
  words.forEach((w, i) => {
    const p = between(time, at + i * gap, at + i * gap + .9, ease.outCubic);
    w.style.opacity = clamp01(p) * (1 - out);
    w.style.filter = p < .999 ? `blur(${(1 - p) * .12}em)` : '';
    w.style.transform = `translateY(${(1 - p) * .12 + out * -.06}em)`;
  });
  return words;
}

/** Fade an element up (and away on out). */
export function fade(el, time, at, { dur = .8, out = 0, rise = .5 } = {}) {
  const p = between(time, at, at + dur, ease.outCubic);
  el.style.opacity = clamp01(p) * (1 - out);
  el.style.transform = `translateY(${(1 - p) * rise}em)`;
  return p;
}

/** Monospaced text that prints itself at `cps` characters a second from `at`. */
export function typed(value, time, at, cps = 38) {
  const n = Math.max(0, Math.floor((time - at) * cps));
  return value.slice(0, Math.min(value.length, n));
}

/** German-style number with a decimal comma. */
export const num = (v, d = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const deg = r => ((r * 180 / Math.PI) % 360 + 360) % 360;

/** An actor box from an element. */
export function actor(id, el) {
  const b = el.getBoundingClientRect();
  return { id, x: b.left, y: b.top, w: b.width, h: b.height };
}

/** A point far off in the sky at an azimuth offset (radians, + is right) from where the camera looks. */
export function skyPoint(cam, off, dist, height) {
  const f = v3.norm([cam.at[0] - cam.eye[0], 0, cam.at[2] - cam.eye[2]]);
  const c = Math.cos(off), s = Math.sin(off);
  // turning right is towards -cross(up, f) in this right-handed frame
  const r = [-f[2], 0, f[0]];
  const d = [f[0] * c + r[0] * s, 0, f[2] * c + r[2] * s];
  return [cam.eye[0] + d[0] * dist, height, cam.eye[2] + d[2] * dist];
}

/** Times from a list like '0.6, 5.2' (seconds). */
export function times(value) {
  return String(value ?? '').split(/;|,\s+|\s+/).map(s => parseFloat(s.replace(',', '.'))).filter(Number.isFinite);
}
