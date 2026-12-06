/**
 * manga-panels page: how a block lays its panels out and lets them go. A page has an outer
 * margin and gutters of paper between its panels; panels arrive one after another in reading
 * order (left to right, top to bottom), each on a drawing; at the exit the whole page turns
 * away like a leaf of the book and leaves clean paper for the next.
 */
import { clamp, E, at, balloon, drawingAt } from './ink.js';
import { setLines } from './letter.js';

/** The page's margin and gutter in px for a stage. */
export function pageOf(S) {
  const m = 2.2 * S.u, gut = 1.4 * S.u;
  return { m, gut, x: m, y: m, w: S.W - 2 * m, h: S.H - 2 * m };
}

/**
 * A panel as a polygon: the rectangle r = [x, y, w, h] with its corners moved by [dx, dy]
 * (tl, tr, br, bl), for the slanted cuts of an action page. Pass the result to S.panel().
 */
export function quad([x, y, w, h], { tl = [0, 0], tr = [0, 0], br = [0, 0], bl = [0, 0] } = {}) {
  return [[x + tl[0], y + tl[1]], [x + w + tr[0], y + tr[1]], [x + w + br[0], y + h + br[1]], [x + bl[0], y + h + bl[1]]];
}

/**
 * A panel arriving at `at` s: before it nothing; on its first drawing the picture lands 7 %
 * large, on the second 2.5 %, then it sits. Returns { on, k }.
 */
export function landing(time, at0) {
  if (time < at0) return { on: false, k: 1 };
  const d = Math.floor((time - at0) * 12 + 1e-6);
  return { on: true, k: d === 0 ? 1.07 : d === 1 ? 1.025 : 1 };
}

/**
 * The exit: from `out` s the page swings away over 0.5 s, hinged on its left edge like a leaf
 * of the book, darkening as it turns, and clean paper is left. Call after S.end(); `els` are the HTML layers to turn with the canvas.
 */
export function turnPage(S, time, out, els = []) {
  if (!(out > 0) || time < out) return 0;
  const p = clamp((time - out) / 0.5), a = E.inCubic(p) * 96;
  const tf = `perspective(${(S.W * 1.6).toFixed(0)}px) rotateY(${a.toFixed(2)}deg)`;
  for (const el of [S.cv, ...els]) {
    el.style.transformOrigin = '0 50%';
    el.style.transform = tf;
    el.style.filter = p > 0 ? `brightness(${(1 - 0.22 * p).toFixed(3)})` : '';
    el.style.visibility = a >= 90 ? 'hidden' : 'visible';
  }
  return p;
}

/**
 * A balloon with lettering: sets `text` into `el` (a .say), centred on (cx, cy), at most
 * `width` px wide and `size` px, then draws the balloon round it on the page. `kind`, `tail`
 * as balloon() in ink.js (`short`: px the tail stops before `tail`); it lands on a drawing at
 * `at`. Returns the balloon's
 * box [x, y, w, h] (null while hidden).
 */
export function speak(S, el, text, { cx, cy, width, size, lines = 4, kind = 'speech', tail = null, short = 0, time = 0, at: at0 = 0, lw = 0.34 * S.u, align = 'center', seed = 'b' }) {
  const m = setLines(el, text, { size, width, lines });
  if (tail && short > 0) {
    // the tail points at the speaker's mouth but stops short of the face
    const dx = cx - tail[0], dy = cy - tail[1], d = Math.hypot(dx, dy) || 1, s = Math.min(short, d * 0.6);
    tail = [tail[0] + (dx / d) * s, tail[1] + (dy / d) * s];
  }
  const x = cx - m.w / 2, y = cy - m.h / 2;
  at(el, x, y, m.w + 2);
  el.style.textAlign = align;
  const L = landing(time, at0);
  el.style.visibility = L.on ? 'visible' : 'hidden';
  if (!L.on) return null;
  el.style.transformOrigin = `${(m.w / 2).toFixed(1)}px ${(m.h / 2).toFixed(1)}px`;
  el.style.transform = L.k !== 1 ? `scale(${L.k})` : '';
  let box = null;
  S.draw(g => {
    g.translate(cx, cy); g.scale(L.k, L.k); g.translate(-cx, -cy);
    box = balloon(g, { x, y, w: m.w, h: m.h }, { kind, tail, lw, seed });
  });
  return box;
}

/** True on the drawings an effect should hold (on twos at 12 drawings a second). */
export const onTwos = time => drawingAt(time, 12);
