/**
 * What every rubber-hose block shares: the film (picture, lettering, print), the props every block
 * takes (the tempo, the exit), the cast's names, the way things drop in on the beat and land with
 * a squash, the way words are fitted into the card or board drawn for them, and the iris that
 * closes on the exit.
 */
import { stage, irisOf, at, clamp, held, E } from './film.js';
import { setLines, setDisplay } from './letter.js';
import { CAST } from './toon.js';

/** The film of a block: `cv` picture, `type` lettering, `fx` print. */
export function filmOf($, { width: W, height: H }, seed) {
  return stage($('cv'), { width: W, height: H, seed, type: $('type'), fx: $('fx') });
}

export const BPM = { type: 'number', default: 120, min: 60, max: 200, label: 'Tempo of the music (beats a minute; everything bounces on it)' };
export const OUT = { type: 'number', default: 0, min: 0, label: 'Exit at (s, 0 = hold to the cut): the iris closes' };

/** A cast name from a prop ('' or unknown = the fallback; `none` allows nobody). */
export function whoOf(v, fallback = 'lumi', none = false) {
  const s = String(v ?? '').trim().toLowerCase();
  if (CAST[s]) return s;
  return none && !s ? '' : fallback;
}
/** Up to `n` cast names from a comma list. */
export const castList = (v, n = 2) => String(v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(s => CAST[s]).slice(0, n);

/** The time of the `k`-th beat at or after `t0`. */
export const onBeat = (t0, bpm, k = 0) => (Math.ceil((t0 * bpm) / 60 - 1e-6) + k) * 60 / bpm;

/**
 * A drop from above that lands at `at` and bounces twice, held on twos: { y } (0 landed … -1 a
 * full fall above), { sq } the squash when it lands (1 = none), { on } once it has started.
 */
export function drop(time, at, { fall = 0.3 } = {}) {
  const t = held(time, 12) - (at - fall);
  if (t < 0) return { y: -1, sq: 1, on: false };
  if (t < fall) { const p = t / fall; return { y: -(1 - p * p), sq: 1 + 0.08 * p, on: true }; }
  const d = t - fall;
  if (d < 0.08) return { y: 0, sq: 0.86, on: true };
  if (d < 0.25) return { y: -0.07 * Math.sin(Math.PI * (d - 0.08) / 0.17), sq: 1.03, on: true };
  if (d < 0.33) return { y: 0, sq: 0.95, on: true };
  if (d < 0.45) return { y: -0.02 * Math.sin(Math.PI * (d - 0.33) / 0.12), sq: 1, on: true };
  return { y: 0, sq: 1, on: true };
}
/** A pop out of nothing at `at`: a scale that overshoots and settles, held on twos. */
export function popIn(time, at, dur = 0.3) {
  const t = held(time, 12) - at;
  if (t < 0) return 0;
  return E.outBack(clamp(t / dur));
}

/**
 * Fits `text` into a box [x, y, w, h] (px) in `el`: the largest size up to `size` at which it
 * fits in at most `lines` lines and the box's height, centred. Returns the text's box.
 */
export function fitBox(el, text, [x, y, w, h], { size, lines = 3, weight = 640, lh = 1.1, display = false, min = size * 0.42, upper = false, spans = false }) {
  let s = size, r;
  for (let i = 0; i < 12; i++) {
    r = display ? setDisplay(el, text, { size: s, width: w, lines, lh, min: Math.min(min, s), upper, weight, spans }) : setLines(el, text, { size: s, width: w, lines, lh, weight, min: Math.min(min, s), upper, spans });
    if (r.h <= h || s <= min) break;
    s = Math.max(min, s * Math.min(0.95, Math.sqrt(h / r.h)));
  }
  const tw = Math.min(w, r.w * 1.02);
  at(el, x + (w - tw) / 2, y + (h - r.h) / 2, tw);
  el.style.height = '';
  return [x + (w - tw) / 2, y + (h - r.h) / 2, tw, r.h, r.size];
}

/** Moves and squashes a lettering element with what it is printed on (about its base point). */
export function ride(el, dx, dy, sq = 1, ox = '50%', oy = '100%', rot = 0) {
  el.style.transformOrigin = `${ox} ${oy}`;
  el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(1 / Math.sqrt(sq)).toFixed(3)}, ${sq.toFixed(3)})${rot ? ` rotate(${rot.toFixed(3)}rad)` : ''}`;
}

/** The exit: the iris closes on (cx, cy) from `out`; null while open. */
export const exitIris = (S, time, out, cx = S.W / 2, cy = S.H / 2, open = 0) => irisOf(S, time, { out, open, cx, cy });
/** Hides the lettering once the iris has closed. */
export function lettering($, time, out) { $('type').style.visibility = out > 0 && time >= out + 0.5 ? 'hidden' : 'visible'; }

/**
 * A hop from `a` to `b` (feet points in px) that leaves the ground at `t0` + 0.08 s (after the
 * crouch) and lands `air` s later, `h` px over the higher of the two: the feet's point at `time`.
 */
export function hopAt(time, t0, a, b, { air = 0.4, h = 0 } = {}) {
  const t = held(time, 12) - t0 - 0.08;
  if (t <= 0) return a;
  if (t >= air) return b;
  const p = t / air, top = Math.min(a[1], b[1]) - h;
  const y = (1 - p) * (1 - p) * a[1] + 2 * (1 - p) * p * (2 * top - (a[1] + b[1]) / 2) + p * p * b[1];
  return [a[0] + (b[0] - a[0]) * p, y];
}
