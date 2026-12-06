/**
 * What every midcentury-toon block shares: the stage (picture and lettering), the props every
 * block takes (the exit), the cast's names and their acting on threes, the way a thing snaps
 * into place (limited animation: a drawing before, one past, then the hold), the way words are
 * fitted into the board, card or sign drawn for them and written on as they are said, the hopping
 * capitals of a title, and the colour fields that wipe the picture away at the exit.
 */
import { stage, wipeOf, uncovered, at, clamp, held, E, hash } from './paper.js';
import { setLines, setDisplay } from './letter.js';
import { CAST, buildOf } from './cast.js';
import { perform } from './rig.js';

/** The stage of a block: `cv` the picture, `type` the lettering. */
export function filmOf($, { width: W, height: H }, seed) {
  return stage($('cv'), { width: W, height: H, seed, type: $('type') });
}

export const OUT = { type: 'number', default: 0, min: 0, label: 'Exit at (s, 0 = hold to the cut): colour fields wipe the picture away' };

/** A cast name from a prop ('' or unknown = the fallback; `none` allows nobody). */
export function whoOf(v, fallback = 'vera', none = false) {
  const s = String(v ?? '').trim().toLowerCase();
  if (CAST[s]) return s;
  return none && !s ? '' : fallback;
}
/**
 * Acts a script (see perform() in rig.js) for a member of the cast, in their build and resting
 * pose, on threes: 8 drawings a second, every beat blending in over one drawing, so a figure
 * snaps from pose to pose and holds, as the limited animation of the 1950s did.
 */
export const act = (who, script, time) => perform({
  ...script,
  pose: { ...(CAST[who]?.pose || {}), ...(script.pose || {}) },
  beats: (script.beats || []).map(b => ({ in: 0.1, out: 0.12, ...(b.do === 'point' ? { tip: tipLength(who) } : {}), ...b })),
}, time, buildOf(who), { fps: 8 });
/** How far a pointing tip reaches past the wrist (units): Vera's pointer, Wendell's finger. */
export const tipLength = who => CAST[who]?.stick || (CAST[who]?.build.hand || 5.6) * 1.25;
/** Up to `n` cast names from a comma list. */
export const castList = (v, n = 2) => String(v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(s => CAST[s]).slice(0, n);

/**
 * A snap into place at `at`, the way limited animation does it, on threes: nothing, one drawing
 * that overshoots (`over`), one that settles back a little, then the hold. Returns the scale
 * (0 before) and `k` the progress 0..1 for anything else that should follow.
 */
export function snap(time, at, { over = 1.14, back = 0.97 } = {}) {
  const t = held(time, 8) - at;
  if (t < 0) return { s: 0, k: 0 };
  if (t < 0.125) return { s: over, k: 0.85 };
  if (t < 0.25) return { s: back, k: 1 };
  return { s: 1, k: 1 };
}
/** A slide into place from `from` (px offset) at `at` over `dur`, on threes, with one overshoot drawing. */
export function slide(time, at, dur = 0.375) {
  const t = held(time, 8) - at;
  if (t < 0) return 1;
  if (t >= dur + 0.125) return 0;
  if (t >= dur) return -0.06;
  return 1 - E.outCubic(t / dur);
}

/**
 * Fits `text` into a box [x, y, w, h] (px) in `el`: the largest size up to `size` at which it
 * fits in at most `lines` lines and the box's height. Centred, or from the top left with `left`.
 * Returns the text's box [x, y, w, h, size].
 */
export function fitBox(el, text, [x, y, w, h], { size, lines = 3, weight = 500, lh = 1.1, display = false, min = size * 0.42, upper = false, spans = false, letters = false, left = false }) {
  let s = size, r;
  for (let i = 0; i < 12; i++) {
    r = display ? setDisplay(el, text, { size: s, width: w, lines, lh, min: Math.min(min, s), upper, weight, spans, letters }) : setLines(el, text, { size: s, width: w, lines, lh, weight, min: Math.min(min, s), upper, spans });
    if (r.h <= h || s <= min) break;
    s = Math.max(min, s * Math.min(0.95, Math.sqrt(h / r.h)));
  }
  const tw = Math.min(w, r.w * 1.03);
  const bx = left ? x : x + (w - tw) / 2, by = left ? y : y + (h - r.h) / 2;
  at(el, bx, by, tw);
  el.style.height = '';
  return [bx, by, tw, r.h, r.size];
}

/** Moves, turns and scales a lettering element with what it is printed on (about a point inside it). */
export function ride(el, dx, dy, k = 1, rot = 0, ox = '50%', oy = '50%') {
  el.style.transformOrigin = `${ox} ${oy}`;
  el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(4)}rad) scale(${Math.max(0, k).toFixed(3)})`;
  el.style.visibility = k > 0.02 ? 'visible' : 'hidden';
}

/**
 * Writes the words set in `el` on as they are said: from `at`, `cps` letters a second, each word
 * there once its first letter is due (chalk, a sign painter's brush). Returns 1 when all is there.
 */
export function writeOn(el, time, at0, cps = 15) {
  const words = [...el.querySelectorAll('.word')];
  const t = (held(time, 8) - at0) * cps;
  let n = 0, total = 0;
  for (const w of words) total += w.textContent.length + 1;
  for (const w of words) {
    w.style.visibility = t >= n ? 'visible' : 'hidden';
    n += w.textContent.length + 1;
  }
  return clamp(t / Math.max(1, total));
}

/** The colours a title's letters take in turn. */
export const LETTER_COLS = ['var(--tomato)', 'var(--teal)', 'var(--mustard)', 'var(--ink)'];
/**
 * The hopping capitals of a title: every letter (`.ch`, from setDisplay with `letters`) sits a
 * little off the line and turned, in its own colour, and hops in turn from `at`, one letter
 * every `gap` seconds, on threes. Frame 0 shows every letter in place.
 */
export function hopLetters(el, time, { at: a0 = 0.3, gap = 0.06, seed = 'title', cols = LETTER_COLS, hop = 0.22, again = 0 } = {}) {
  const t = held(time, 8);
  for (const c of el.querySelectorAll('.ch')) {
    const i = Number(c.dataset.i) || 0, r = hash(seed, i);
    const base = (r - 0.5) * 0.09, rot = (hash(seed, 'r', i) - 0.5) * 9;
    let dy = 0, dr = 0;
    for (const start of again > 0 ? [a0, a0 + again] : [a0]) {
      const lt = t - start - i * gap;
      if (lt >= 0 && lt < 0.375) { const k = Math.sin(Math.PI * lt / 0.375); dy -= hop * k; dr += (i % 2 ? 6 : -6) * k; }
    }
    c.style.color = c.classList.contains('acc') ? 'var(--tomato)' : cols[i % cols.length];
    c.style.transform = `translateY(${(base + dy).toFixed(3)}em) rotate(${(rot + dr).toFixed(2)}deg)`;
  }
}

/**
 * The exit: colour fields slide over the picture from `out`; null before. The lettering is
 * clipped to what is still uncovered, so no word floats over the fields.
 */
export function exitWipe(S, time, out, cols = null) {
  const w = wipeOf(S, time, { out, cols });
  if (S.type) S.type.style.clipPath = w ? uncovered(S, w) : 'none';
  return w;
}
/** Hides the lettering once the wipe has covered the picture. */
export function lettering($, time, out) { $('type').style.visibility = out > 0 && time >= out + 0.6 ? 'hidden' : 'visible'; }

/**
 * Where a walker is: from `a` to `b` (px) starting at `t0` at `speed` px a second, on threes; the
 * feet's x and whether it is still walking.
 */
export function walkTo(time, t0, a, b, speed) {
  const t = held(time, 8) - t0, d = Math.abs(b - a), dur = d / Math.max(1e-6, speed);
  if (t <= 0) return { x: a, walking: false, done: false };
  if (t >= dur) return { x: b, walking: false, done: true };
  return { x: a + Math.sign(b - a) * speed * t, walking: true, done: false };
}
