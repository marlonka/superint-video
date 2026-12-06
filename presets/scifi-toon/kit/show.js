/**
 * What every scifi-toon block shares: the stage (picture and lettering), the props every block
 * takes (the exit), the cast's names, the way things pop in with a boing or drop in and land
 * with a squash, the way words are fitted into the screen or sign drawn for them and typed onto a
 * screen, and the portal that closes over the picture at the exit.
 */
import { stage, wipeOf, at, clamp, held, E } from './toon.js';
import { setLines, setDisplay } from './letter.js';
import { CAST, buildOf } from './cast.js';
import { perform } from './rig.js';

/** The stage of a block: `cv` the picture, `type` the lettering. */
export function filmOf($, { width: W, height: H }, seed) {
  return stage($('cv'), { width: W, height: H, seed, type: $('type') });
}

export const OUT = { type: 'number', default: 0, min: 0, label: 'Exit at (s, 0 = hold to the cut): a portal closes over the picture' };

/** A cast name from a prop ('' or unknown = the fallback; `none` allows nobody). */
export function whoOf(v, fallback = 'orla', none = false) {
  const s = String(v ?? '').trim().toLowerCase();
  if (CAST[s]) return s;
  return none && !s ? '' : fallback;
}
/** Acts a script (see perform() in rig.js) for a member of the cast, in their build and resting pose. */
export const act = (who, script, time) => perform({ ...script, pose: { ...(CAST[who]?.pose || {}), ...(script.pose || {}) } }, time, buildOf(who));
/** Up to `n` cast names from a comma list. */
export const castList = (v, n = 2) => String(v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(s => CAST[s]).slice(0, n);

/**
 * A drop from above that lands at `at` and bounces, held on twos: { y } (0 landed … -1 a full
 * fall above), { sq } the squash when it lands (1 = none), { on } once it has started.
 */
export function drop(time, at, { fall = 0.28 } = {}) {
  const t = held(time, 12) - (at - fall);
  if (t < 0) return { y: -1, sq: 1, on: false };
  if (t < fall) { const p = t / fall; return { y: -(1 - p * p), sq: 1 + 0.08 * p, on: true }; }
  const d = t - fall;
  if (d < 0.08) return { y: 0, sq: 0.84, on: true };
  if (d < 0.25) return { y: -0.06 * Math.sin(Math.PI * (d - 0.08) / 0.17), sq: 1.05, on: true };
  if (d < 0.33) return { y: 0, sq: 0.96, on: true };
  return { y: 0, sq: 1, on: true };
}
/** A pop out of nothing at `at` with a boing: a scale that overshoots and wobbles, on twos. */
export function popIn(time, at, dur = 0.32) {
  const t = held(time, 12) - at;
  if (t < 0) return 0;
  if (t < dur) return E.outBack(t / dur);
  const w = t - dur;
  return 1 + 0.05 * Math.exp(-w * 7) * Math.sin(w * 30);
}

/**
 * Fits `text` into a box [x, y, w, h] (px) in `el`: the largest size up to `size` at which it
 * fits in at most `lines` lines and the box's height. Centred, or from the top left with `left`.
 * Returns the text's box [x, y, w, h, size].
 */
export function fitBox(el, text, [x, y, w, h], { size, lines = 3, weight = 520, lh = 1.1, display = false, min = size * 0.42, upper = false, spans = false, left = false }) {
  let s = size, r;
  for (let i = 0; i < 12; i++) {
    r = display ? setDisplay(el, text, { size: s, width: w, lines, lh, min: Math.min(min, s), upper, weight, spans }) : setLines(el, text, { size: s, width: w, lines, lh, weight, min: Math.min(min, s), upper, spans });
    if (r.h <= h || s <= min) break;
    s = Math.max(min, s * Math.min(0.95, Math.sqrt(h / r.h)));
  }
  const tw = Math.min(w, r.w * 1.03);
  const bx = left ? x : x + (w - tw) / 2, by = left ? y : y + (h - r.h) / 2;
  at(el, bx, by, tw);
  el.style.height = '';
  return [bx, by, tw, r.h, r.size];
}

/** Moves and squashes a lettering element with what it is printed on (about its base point). */
export function ride(el, dx, dy, sq = 1, ox = '50%', oy = '100%', rot = 0) {
  el.style.transformOrigin = `${ox} ${oy}`;
  el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(1 / Math.sqrt(sq)).toFixed(3)}, ${sq.toFixed(3)})${rot ? ` rotate(${rot.toFixed(3)}rad)` : ''}`;
}
/** Scales a lettering element about a point (px inside it) for a pop. */
export function popEl(el, k, ox = '50%', oy = '50%') {
  el.style.transformOrigin = `${ox} ${oy}`;
  el.style.transform = `scale(${Math.max(0, k).toFixed(3)})`;
  el.style.visibility = k > 0.02 ? 'visible' : 'hidden';
}

/**
 * Types the lines set in `el` onto a screen: from `at`, `cps` letters a second, each line
 * uncovered from the left as its letters come. Returns 1 when all is typed.
 */
export function typeOn(el, time, at0, cps = 40) {
  const lines = [...el.querySelectorAll('.ln')];
  const n = lines.reduce((a, l) => a + l.textContent.length, 0) || 1;
  let k = (held(time, 24) - at0) * cps;
  for (const l of lines) {
    const len = l.textContent.length || 1, f = clamp(k / len);
    l.style.clipPath = f >= 1 ? 'none' : `inset(-0.3em ${((1 - f) * 100).toFixed(1)}% -0.3em -0.2em)`;
    k -= len;
  }
  return clamp(((held(time, 24) - at0) * cps) / n);
}

/**
 * The exit: the portal closes on (cx, cy) from `out`; null while open. The lettering is clipped
 * to the same circle, so no word is left floating in space while it closes.
 */
export function exitWipe(S, time, out, cx = S.W / 2, cy = S.H / 2) {
  const w = wipeOf(S, time, { out, cx, cy });
  if (S.type) S.type.style.clipPath = w ? `circle(${w.r.toFixed(1)}px at ${w.x.toFixed(1)}px ${w.y.toFixed(1)}px)` : 'none';
  return w;
}
/** Hides the lettering once the portal has closed. */
export function lettering($, time, out) { $('type').style.visibility = out > 0 && time >= out + 0.6 ? 'hidden' : 'visible'; }

/**
 * Where a walker is: from `a` to `b` (px) starting at `t0` at `speed` px a second; the feet's x
 * and whether it is still walking.
 */
export function walkTo(time, t0, a, b, speed) {
  const t = held(time, 12) - t0, d = Math.abs(b - a), dur = d / Math.max(1e-6, speed);
  if (t <= 0) return { x: a, walking: false, done: false };
  if (t >= dur) return { x: b, walking: false, done: true };
  return { x: a + Math.sign(b - a) * speed * t, walking: true, done: false };
}
