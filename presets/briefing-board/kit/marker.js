/**
 * briefing-board marker: what is written and drawn on the wall by hand, in dry-erase marker.
 *
 * Strokes are polylines in wall millimetres with a hand's wobble along them; each is drawn on at a
 * hand's pace (slow to land, quick in the middle, slow to lift) and never moves again. Ink is a
 * round 2.6 mm bullet nib, slightly translucent and multiplied, so a stroke that crosses another is
 * darker where they cross. Shapes are what a person makes in a meeting: a ring round what wins (its
 * ends overlap), a tick, a cross, an underline, an arrow with a two-stroke head, a bracket. Writing
 * is Caveat, revealed letter by letter from the left at writing speed.
 *
 * `plan(list, at)` times a list of strokes one after the other from `at`; `ink(g, plan, t)` draws
 * what the hand has drawn by time t. Everything is a pure function of time.
 */
import { clamp, E, FONT } from './kit.js';

export const INK = { red: '#d3261e', blue: '#1f4fb8', black: '#24262a', green: '#1f8a4f' };
const TAU = Math.PI * 2;

/** A hand's pace through one stroke: slow to land, quick in the middle, slow to lift. */
const hand = t => t - Math.sin(TAU * t) / TAU * 0.8;

const rnd = seed => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Resamples a polyline every `step` mm and lays a hand's wobble (amplitude `amp` mm) across it. */
export function handLine(pts, { step = 3, amp = 0.55, seed = 1 } = {}) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / step));
    for (let j = 0; j < n; j++) out.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]);
  }
  out.push(pts[pts.length - 1]);
  const r = rnd(seed), f1 = 0.02 + r() * 0.02, f2 = 0.07 + r() * 0.05, p1 = r() * TAU, p2 = r() * TAU;
  let s = 0;
  return out.map((p, i) => {
    if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]);
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const o = amp * (0.7 * Math.sin(s * f1 + p1) + 0.3 * Math.sin(s * f2 + p2));
    return [p[0] - dy / l * o, p[1] + dx / l * o];
  });
}

const lengthOf = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };

// ---------------------------------------------------------------- shapes (point lists in mm)

/** A ring round (cx, cy), radii rx, ry: begun at the upper left, its end running past its start. */
export function ring(cx, cy, rx, ry, { lap = 0.16, rot = -0.06, seed = 1, a0 = -2.4 } = {}) {
  const r = rnd(seed), n = 72, pts = [];
  const k = 1 + lap, wob = 0.03 + r() * 0.02;
  for (let i = 0; i <= n * k; i++) {
    const a = a0 + (i / n) * TAU, grow = 1 + wob * Math.sin(a * 2 + seed) + (i / n) * 0.05;
    const x = Math.cos(a) * rx * grow, y = Math.sin(a) * ry * grow;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return [pts];
}

/** A tick of size s with its foot at the lower middle. */
export const tick = (x, y, s) => [[[x - 0.45 * s, y - 0.05 * s], [x - 0.12 * s, y + 0.3 * s], [x + 0.55 * s, y - 0.5 * s]]];

/** A cross of size s. */
export const cross = (x, y, s) => [[[x - s / 2, y - s / 2], [x + s / 2, y + s / 2]], [[x + s / 2, y - s / 2], [x - s / 2, y + s / 2]]];

/** An underline from x0 to x1 at y, sagging a little. */
export const underline = (x0, x1, y, sag = 1.5) => [[[x0, y], [(x0 + x1) / 2, y + sag], [x1, y - sag * 0.6]]];

/** A strike-through. */
export const strike = (x0, x1, y) => [[[x0, y + 1], [x1, y - 1.5]]];

/** An arrow from a to b, bent by `bend` (mm, to the left of its way), with a two-stroke head. */
export function arrow([x0, y0], [x1, y1], { bend = 0, head = 14 } = {}) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const cx = mx - dy / l * bend, cy = my + dx / l * bend, shaft = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; shaft.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]); }
  const [ax, ay] = shaft[shaft.length - 3], a = Math.atan2(y1 - ay, x1 - ax);
  return [shaft, [[x1 + Math.cos(a + 2.6) * head, y1 + Math.sin(a + 2.6) * head], [x1, y1], [x1 + Math.cos(a - 2.6) * head, y1 + Math.sin(a - 2.6) * head]]];
}

/** A bracket down the left of a column of rows, from y0 to y1 at x. */
export const bracket = (x, y0, y1, d = 8) => [[[x + d, y0], [x, y0 + d], [x, y1 - d], [x + d, y1]]];

// ---------------------------------------------------------------- timing and ink

/**
 * Times strokes one after the other from `at` (s): each takes its length at the hand's speed
 * (mm/s, between 0.12 and 0.9 s), with a short lift between. Items: {pts | text, ...style}.
 */
export function plan(list, at, { speed = 1100, gap = 0.08 } = {}) {
  let t = at;
  return list.map(s => {
    const pts = s.text ? null : handLine(s.pts, { seed: s.seed || 1, amp: s.amp ?? 0.55 });
    const dur = s.dur ?? (s.text ? Math.max(0.25, [...s.text].length * (s.pace ?? 0.055)) : clamp(lengthOf(pts) / speed, 0.12, 0.9));
    const p = { ...s, pts, t0: t, t1: t + dur, len: pts ? lengthOf(pts) : 0 };
    t += dur + (s.gap ?? gap);
    return p;
  });
}

/** When a plan is done (s). */
export const doneAt = P => (P.length ? P[P.length - 1].t1 : 0);

/** Shapes → plan items with one style: shapes(list of point lists, style). */
export const shapes = (list, style = {}) => list.map((pts, i) => ({ pts, ...style, seed: (style.seed || 1) + i * 7 }));

/**
 * Draws what the hand has drawn of a plan by time t on g (in wall mm), multiplied so crossings
 * darken. `fade` (0–1) for the exit.
 */
export function ink(g, P, t, { fade = 1 } = {}) {
  if (fade <= 0) return;
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of P) {
    if (t <= s.t0) continue;
    const k = hand(clamp((t - s.t0) / (s.t1 - s.t0)));
    const color = INK[s.color] || s.color || INK.red;
    g.globalAlpha = fade * (s.alpha ?? 0.9);
    if (s.text) { write(g, s, k, color); continue; }
    const want = s.len * k;
    g.strokeStyle = color; g.lineWidth = s.width ?? 2.6;
    g.beginPath(); g.moveTo(s.pts[0][0], s.pts[0][1]);
    let d = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const [x0, y0] = s.pts[i - 1], [x1, y1] = s.pts[i], l = Math.hypot(x1 - x0, y1 - y0);
      if (d + l >= want) { const f = (want - d) / (l || 1); g.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); break; }
      g.lineTo(x1, y1); d += l;
    }
    g.stroke();
  }
  g.restore();
}

/**
 * Handwriting: the text in Caveat at (x, y) (its baseline), size in mm, turned by `rot` (rad) about
 * the start of its baseline, revealed to k from the left.
 */
function write(g, s, k, color) {
  const size = s.size || 20;
  g.save();
  g.font = `700 ${size}px ${FONT.hand}`;
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const w = g.measureText(s.text).width, x = s.align === 'center' ? s.x - w / 2 : s.align === 'right' ? s.x - w : s.x;
  g.translate(x, s.y);
  if (s.rot) g.rotate(s.rot);
  g.beginPath(); g.rect(-size * 0.2, -size * 1.2, (w + size * 0.4) * k, size * 1.8); g.clip();
  g.fillStyle = color;
  g.fillText(s.text, 0, 0);
  g.restore();
}

/** The width of a handwritten text in mm (for layout). */
export function handWidth(g, text, size) {
  g.save(); g.font = `700 ${size}px ${FONT.hand}`; const w = g.measureText(text).width; g.restore();
  return w;
}

/**
 * Reveals a one-line handwritten DOM element (Caveat, a prop Studio can edit) to k from the left,
 * the way ink() writes on a canvas.
 */
export function writeEl(el, k) {
  el.style.clipPath = k >= 1 ? 'none' : `inset(-30% ${((1 - clamp(k)) * 100).toFixed(2)}% -30% -8%)`;
  el.style.visibility = k <= 0 ? 'hidden' : 'visible';
}

export { E };
