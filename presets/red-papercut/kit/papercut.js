/**
 * red-papercut medium: one sheet of thin red paper cut like lace, lying on a pale card in soft
 * daylight from the upper left. Everything red is paper: solid parts (bodies) and the holes cut
 * through them, in order, so a body covers the holes cut before it and a hole goes through all
 * the paper under it. The sheet lies a hair above the card: it throws a small warm shadow down
 * and to the right, its cut edges catch the light on the upper left and darken on the lower
 * right, and the paper has the fibres and the uneven dye of real red paper.
 *
 *   const st = table(canvas, { width, height, seed });
 *   const P = compile(build);                 // a design in its own units, cut once
 *   st.begin(time);                           // the card
 *   st.sheet(P, { x, y, k, cut, fold, lift }); // the paper: cut over time, unfolded, lifted
 *   st.end();                                 // the daylight over all
 *
 * Designs: `compile(D => { D.body(pts); D.hole(pts); D.radial(4, W => …); D.mirror(W => …) })`.
 * Cutting: holes open one after another (a kerf runs round each, then the piece lifts out and
 * is gone). Folding: `fold: { spec: radialFolds(3), u }` shows the sheet folded (u = 0) and
 * unfolding flap by flap (u = number of folds when flat). Every function is a pure function of
 * its arguments and of time: no state is carried from frame to frame.
 */
import { fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** Easings. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: t => Math.sin((t * Math.PI) / 2),
  outQuad: t => 1 - (1 - t) * (1 - t),
  inQuad: t => t * t,
  outBack: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
};

/** 0 before `at`, 1 after `at + dur`, eased between. */
export function ramp(time, at, dur = 0.6, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const TAU = Math.PI * 2;

// ---------------------------------------------------------------- noise

/** A fast integer hash of (a, b) in [0, 1). */
export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A number from a string, for seeds. */
export function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Smooth 1D value noise in [0, 1). */
export function noise1(x, sd = 0) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return lerp(hash(i, sd), hash(i + 1, sd), s);
}

/** A seeded generator of numbers in [0, 1): the same seed gives the same sequence. */
export function lcg(seed) {
  let s = (typeof seed === 'string' ? seedOf(seed) : seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The format: `u` is 1 vmin in px. */
export function frame(width, height) {
  const r = width / height;
  return { w: width, h: height, u: Math.min(width, height) / 100, wide: r > 1.2, tall: r < 0.83, square: r >= 0.83 && r <= 1.2 };
}

// ---------------------------------------------------------------- geometry (design units)

/** A smooth curve through `pts` (Catmull-Rom), as dense points. */
export function spline(pts, closed = false, step = 3) {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const out = [];
  const P = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const m = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

/** Points every `gap` along a polyline, with the direction there: [[x, y, angle], …]. */
export function along(pts, gap, offset = 0) {
  const out = [];
  let need = offset;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    const ang = Math.atan2(by - ay, bx - ax);
    let d = need;
    while (d <= len) {
      out.push([ax + ((bx - ax) * d) / len, ay + ((by - ay) * d) / len, ang]);
      d += gap;
    }
    need = d - len;
  }
  return out;
}

/** Length of a polyline. */
export function lengthOf(pts, closed = false) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (closed && pts.length > 2) s += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
  return s;
}

/** A circle as a polygon. */
export function circle(x, y, r, n = 0) {
  n = n || Math.max(12, Math.min(96, Math.round(r * 2.2)));
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
}

/** An ellipse as a polygon, turned by `rot`. */
export function ellipse(x, y, rx, ry, rot = 0, n = 0) {
  n = n || Math.max(14, Math.min(96, Math.round((rx + ry) * 1.2)));
  const c = Math.cos(rot), s = Math.sin(rot), out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, px = Math.cos(a) * rx, py = Math.sin(a) * ry;
    out.push([x + px * c - py * s, y + px * s + py * c]);
  }
  return out;
}

export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/**
 * A crescent ("moon tooth"): a disc of radius r with a second disc of the same size taken out
 * of it, `thick` × r off the centre toward `turn`; its horns point toward `turn`.
 */
export function crescent(x, y, r, turn = -Math.PI / 2, thick = 0.42) {
  const d = Math.max(0.05, thick) * r, b = Math.acos(clamp(d / (2 * r), -1, 1));
  const n = Math.max(10, Math.round(r * 3));
  const cx2 = x + Math.cos(turn) * d, cy2 = y + Math.sin(turn) * d;
  const out = [];
  for (let i = 0; i <= n; i++) { const a = turn + b + ((TAU - 2 * b) * i) / n; out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  for (let i = 0; i <= n; i++) { const a = turn + Math.PI + b - (2 * b * i) / n; out.push([cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r]); }
  return out;
}

/** A leaf or a slit between two points, `w` wide at its widest; `bulge` > 1 makes it fuller. */
export function lens(x0, y0, x1, y1, w, bulge = 1) {
  const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  const n = Math.max(8, Math.round(len * 0.8)), side = [], back = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, h = (Math.pow(Math.sin(Math.PI * t), 1 / bulge) * w) / 2;
    const px = lerp(x0, x1, t), py = lerp(y0, y1, t);
    side.push([px + nx * h, py + ny * h]);
    back.push([px - nx * h, py - ny * h]);
  }
  return [...side, ...back.reverse().slice(1, -1)];
}

/** A teardrop: round at (x, y), pointed `len` away toward `angle`. */
export function drop(x, y, len, w, angle) {
  const out = [], n = 28;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = Math.PI * t;
    // round end of radius w/2 at the base, tapering to the tip
    const along = -Math.cos(a) * (w / 2) * 0.9 + Math.pow(Math.sin(a / 2), 2) * 0;
    const r = (w / 2) * Math.sin(a);
    out.push([along + (len - w / 2) * Math.pow(t, 1.6), r]);
  }
  const pts = [...out, ...out.slice(1, -1).reverse().map(([px, py]) => [px, -py])];
  const c = Math.cos(angle), s = Math.sin(angle);
  return pts.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]);
}

/** A polyline thickened to a band `w` wide (a stem, a slit along a curve); `taper` thins its end. */
export function band(pts, w, taper = 0) {
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const hw = (w / 2) * (1 - taper * (i / (n - 1)));
    L.push([pts[i][0] - (dy / len) * hw, pts[i][1] + (dx / len) * hw]);
    R.push([pts[i][0] + (dy / len) * hw, pts[i][1] - (dx / len) * hw]);
  }
  return [...L, ...R.reverse()];
}

/** A star of `n` points between radii r1 (points) and r2 (between them). */
export function star(x, y, r1, r2, n = 5, turn = -Math.PI / 2) {
  const out = [];
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = turn + (i * Math.PI) / n; out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
}

/** A disc whose rim is scalloped: `n` lobes `depth` × r deep. */
export function scallop(x, y, r, n = 16, depth = 0.06, turn = 0) {
  const out = [], m = n * 10;
  for (let i = 0; i < m; i++) {
    const a = turn + (i / m) * TAU, rr = r * (1 - depth + depth * Math.abs(Math.cos((a - turn) * n / 2)));
    out.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return out;
}

/** A spiral slit from radius r0 out to r1 in `turns`, `w` wide. */
export function spiral(x, y, r0, r1, turns = 1.4, w = 1, turn = 0, dir = 1) {
  const pts = [], n = Math.max(16, Math.round(turns * 40));
  for (let i = 0; i <= n; i++) { const t = i / n, a = turn + dir * t * turns * TAU, r = lerp(r0, r1, t); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return band(pts, w, 0.55);
}

/** A sector (pie slice) from angle a0 to a1, radius r: used for fold regions. */
export function sector(a0, a1, r = 1e4, x = 0, y = 0) {
  const out = [[x, y]], n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.05));
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
}

/** True if (x, y) lies inside the polygon. */
export function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** The polygon with points added so no edge is longer than `step` (for bending). */
function densify(pts, step = 2) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let j = 0; j < n; j++) out.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
  }
  return out;
}

const area = pts => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return s / 2; };

// ---------------------------------------------------------------- designs

const xf = (m, pts) => pts.map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const rotAbout = (a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]; };
const mirrorAcross = (a, cx, cy) => { const c = Math.cos(2 * a), s = Math.sin(2 * a); return [c, s, s, -c, cx - c * cx - s * cy, cy - s * cx + c * cy]; };

/**
 * Collects a design's operations. `D.body(pts)` lays paper, `D.hole(pts)` cuts through what
 * is laid; later bodies cover earlier holes. `D.text(str, {x, y, size, font, hole})` sets
 * letters as paper or cuts them out. `D.radial(n, build)` repeats what `build` adds n times
 * round (cx, cy), mirrored as well unless `mirror: false` (the fundamental part lies between
 * angle 0 and π/n); `D.mirror(build)` repeats it mirrored across the vertical line x = `at`.
 * `order` (0–1) on a hole sets when it is cut relative to the others.
 */
function writer(ops, m = [1, 0, 0, 1, 0, 0], copy = 0) {
  const W = {
    body(pts, o = {}) { ops.push({ kind: 'body', pts: xf(m, pts), copy, ...o }); return W; },
    hole(pts, o = {}) { ops.push({ kind: 'hole', pts: xf(m, pts), copy, ...o }); return W; },
    text(str, o = {}) { ops.push({ kind: 'text', str, copy, m: mul(m, [1, 0, 0, 1, o.x || 0, o.y || 0]), ...o }); return W; },
    radial(n, build, { cx = 0, cy = 0, mirror = true } = {}) {
      const local = [];
      build(writer(local));
      for (let k = 0; k < n; k++) {
        const r = rotAbout((k * TAU) / n, cx, cy);
        const variants = mirror ? [r, mul(r, mirrorAcross(0, cx, cy))] : [r];
        variants.forEach((v, j) => {
          const mm = mul(m, v);
          for (const op of local) ops.push(op.kind === 'text' ? { ...op, m: mul(mm, op.m), copy: copy * 64 + k * 2 + j } : { ...op, pts: xf(mm, op.pts), copy: copy * 64 + k * 2 + j });
        });
      }
      return W;
    },
    mirror(build, { at = 0 } = {}) {
      const local = [];
      build(writer(local));
      [[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, 2 * at, 0]].forEach((v, j) => {
        const mm = mul(m, v);
        for (const op of local) ops.push(op.kind === 'text' ? { ...op, m: mul(mm, op.m), copy: copy * 64 + j } : { ...op, pts: xf(mm, op.pts), copy: copy * 64 + j });
      });
      return W;
    },
    /** Adds what `build` adds moved, turned and scaled: `at` [x, y], `angle`, `scale` (a number or [sx, sy]), `flip`. */
    place(build, { at = [0, 0], angle = 0, scale = 1, flip = 1 } = {}) {
      const [kx, ky] = Array.isArray(scale) ? scale : [scale, scale];
      const c = Math.cos(angle), s = Math.sin(angle);
      build(writer(ops, mul(m, [c * kx * flip, s * kx * flip, -s * ky, c * ky, at[0], at[1]]), copy));
      return W;
    },
    /** Adds what `build` adds bent through `fn` ([x, y] → [x, y]), e.g. round a ring. Text is not bent. */
    warp(fn, build) {
      const local = [];
      build(writer(local));
      for (const op of local) {
        if (op.kind === 'text') continue;
        ops.push({ ...op, pts: xf(m, densify(op.pts).map(fn)), copy: copy * 64 + op.copy });
      }
      return W;
    },
  };
  return W;
}

/**
 * Builds a design once: Path2D for every operation, its box, the centre and length of every
 * hole. Returns { ops, box, holes }.
 */
export function compile(build) {
  const ops = [];
  build(writer(ops));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const holes = [];
  for (const op of ops) {
    if (op.kind === 'text') continue;
    const p = new Path2D();
    const pts = op.pts;
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    p.closePath();
    op.path = p;
    let cx = 0, cy = 0, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const [x, y] of pts) { cx += x; cy += y; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
    op.cx = cx / pts.length; op.cy = cy / pts.length;
    op.box = [bx0, by0, bx1, by1];
    if (op.kind === 'body') { x0 = Math.min(x0, bx0); y0 = Math.min(y0, by0); x1 = Math.max(x1, bx1); y1 = Math.max(y1, by1); }
    else { op.len = lengthOf(pts, true); op.area = Math.abs(area(pts)); holes.push(op); }
  }
  return { ops, box: [x0, y0, x1, y1], holes, keys: new Map() };
}

/**
 * The order in which the holes of a design are cut, 0–1 per hole: `by` 'radius' (from the
 * centre out), 'out' (from the rim in), 'x', 'y', 'angle', or 'order' (each hole's own
 * `order`). Holes of the same size and place in symmetric copies are cut together. Cached.
 */
function cutKeys(P, by = 'radius', cx = 0, cy = 0, turn = 0) {
  const key = `${by}|${cx}|${cy}|${turn}`;
  if (P.keys.has(key)) return P.keys.get(key);
  const raw = P.holes.map(h => {
    if (h.order !== undefined) return h.order;
    if (by === 'x') return h.cx;
    if (by === 'y') return h.cy;
    if (by === 'angle') { const a = (Math.atan2(h.cy - cy, h.cx - cx) - turn) % TAU; return a < 0 ? a + TAU : a; }
    const r = Math.hypot(h.cx - cx, h.cy - cy);
    return by === 'out' ? -r : r;
  });
  let lo = Math.min(...raw), hi = Math.max(...raw);
  if (!(hi > lo)) hi = lo + 1;
  const map = new Map(P.holes.map((h, i) => [h, (raw[i] - lo) / (hi - lo)]));
  P.keys.set(key, map);
  return map;
}

/**
 * The state of a hole at `time` under a cut plan { t0, t1, by, dur, fly }: before its turn it
 * is whole (p = 0), then a kerf runs round it (0 < p < 1), then it is cut (done) and the
 * piece lifts out for `fly` seconds (f, 0–1).
 */
function holeState(op, plan, keys, time) {
  if (!plan) return { p: 1, done: true, f: 1 };
  const dur = plan.dur ?? 0.22, fly = plan.fly ?? 0.45;
  const k = keys.get(op) ?? 0;
  const start = plan.t0 + k * Math.max(0, plan.t1 - plan.t0 - dur);
  if (time <= start) return { p: 0, done: false, f: 0 };
  if (time < start + dur) return { p: (time - start) / dur, done: false, f: 0 };
  return { p: 1, done: true, f: clamp((time - start - dur) / fly) };
}

// ---------------------------------------------------------------- folds

/**
 * Folds through the centre of a radial design, unfolded in `steps`: the folded packet is the
 * wedge from angle 0 to 2π / 2^steps; each step opens a flap across the next fold line. For a
 * square window flower folded on its diagonals and middles, steps = 3.
 */
export function radialFolds(steps = 3, { cx = 0, cy = 0, turn = 0 } = {}) {
  const a0 = TAU / Math.pow(2, steps), out = [];
  for (let k = 0; k < steps; k++) {
    const a = a0 * Math.pow(2, k);
    out.push({ c: [cx, cy], dir: [Math.cos(turn + a), Math.sin(turn + a)], n: [-Math.sin(turn + a), Math.cos(turn + a)], base: sector(turn, turn + a, 1e4, cx, cy), flap: sector(turn + a, turn + 2 * a, 1e4, cx, cy) });
  }
  return out;
}

/** One fold down the vertical line x = `at`: the left half stays, the right half opens. */
export function mirrorFold({ at = 0 } = {}) {
  return [{ c: [at, 0], dir: [0, 1], n: [1, 0], base: rect(at - 1e4, -1e4, at, 1e4), flap: rect(at, -1e4, at + 1e4, 1e4) }];
}

// ---------------------------------------------------------------- colours

/**
 * The paper and the card. `red` is the face of the sheet, `back` its paler back (seen on a
 * flap still folded over), `card` the ground it lies on; the shadow is warm.
 */
export const PAPER = {
  card: '#f3ece0',
  red: '#c2161f',
  back: '#cc3530',
  shadow: [74, 22, 12],
  light: '#ff9c86',
  dark: '#4f080b',
};

// ---------------------------------------------------------------- textures (cached)

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Value noise at a few scales over a w × h grid, as alpha speckle: shared by card and paper. */
function mottle(w, h, seed, scales, alpha, colourFn) {
  const c = mk(w, h), x = c.getContext('2d');
  const img = x.createImageData(c.width, c.height), d = img.data;
  const sd = seedOf(seed);
  const grids = scales.map(([s, a], i) => {
    const gw = Math.ceil(c.width / s) + 2, gh = Math.ceil(c.height / s) + 2, g = new Float32Array(gw * gh);
    for (let j = 0; j < g.length; j++) g[j] = hash(j, sd + i * 7919) - 0.5;
    return { s, a, gw, g };
  });
  for (let y = 0; y < c.height; y++) {
    for (let X = 0; X < c.width; X++) {
      let v = 0;
      for (const { s, a, gw, g } of grids) {
        const fx = X / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const v0 = lerp(g[iy * gw + ix], g[iy * gw + ix + 1], sx), v1 = lerp(g[(iy + 1) * gw + ix], g[(iy + 1) * gw + ix + 1], sx);
        v += lerp(v0, v1, sy) * a;
      }
      const [r, gg, b, aa] = colourFn(v, alpha);
      const o = (y * c.width + X) * 4;
      d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = aa;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** The card: warm white with faint pulp clouds and a few fibres. Cached per size and seed. */
function cardCanvas(W, H, seed) {
  return cached(`card|${W}|${H}|${seed}`, () => {
    const c = mk(W, H), x = c.getContext('2d');
    x.fillStyle = PAPER.card;
    x.fillRect(0, 0, W, H);
    // clouds of the pulp, at a quarter of the size and scaled up
    const m = mottle(Math.ceil(W / 3), Math.ceil(H / 3), `${seed}-card`, [[70, 0.35], [14, 0.5], [3, 0.6]], 1, (v) => v > 0 ? [255, 253, 248, Math.min(255, v * 90)] : [160, 130, 100, Math.min(255, -v * 34)]);
    x.imageSmoothingEnabled = true;
    x.drawImage(m, 0, 0, W, H);
    // fibres
    const r = lcg(`${seed}-fibres`), u = Math.min(W, H) / 100;
    x.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const px = r() * W, py = r() * H, a = r() * TAU, l = (0.4 + r() * 1.6) * u;
      x.strokeStyle = r() < 0.7 ? `rgba(255,255,250,${0.25 + r() * 0.3})` : `rgba(140,110,80,${0.06 + r() * 0.08})`;
      x.lineWidth = 0.08 * u + r() * 0.06 * u;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a + 0.6) * l * 0.5, py + Math.sin(a + 0.6) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    return c;
  });
}

/** The red paper's grain: uneven dye in soft clouds, fibres and specks, as a see-through layer. */
function grainCanvas(W, H, seed) {
  return cached(`grain|${W}|${H}|${seed}`, () => {
    const c = mk(W, H), x = c.getContext('2d');
    const m = mottle(Math.ceil(W / 3), Math.ceil(H / 3), `${seed}-dye`, [[60, 0.45], [16, 0.5], [4, 0.45]], 1, (v) => v > 0 ? [255, 120, 100, Math.min(255, v * 70)] : [70, 0, 10, Math.min(255, -v * 80)]);
    x.imageSmoothingEnabled = true;
    x.drawImage(m, 0, 0, W, H);
    const r = lcg(`${seed}-pfibres`), u = Math.min(W, H) / 100;
    // The drying screen leaves paired relief lines in the red paper. Break
    // each impression into short runs so the surface keeps a soft nap.
    for (let y = .4 * u; y < H; y += (.42 + r() * .095) * u) {
      const px = r() * W, bend = (r() - .5) * u;
      const length = (.18 + .52 * r()) * W;
      for (const x0 of [px, px - W]) {
        x.lineWidth = .117 * u;
        for (const [dy, ink] of [[0, 'rgba(95,4,0,.053)'], [-.1 * u, 'rgba(255,188,144,.052)']]) {
          x.strokeStyle = ink;
          x.beginPath(); x.moveTo(x0, y + dy);
          x.quadraticCurveTo(x0 + length / 2, y + dy + bend, x0 + length, y + dy);
          x.stroke();
        }
      }
    }
    x.lineCap = 'round';
    for (let i = 0; i < 1400; i++) {
      const px = r() * W, py = r() * H, a = r() * TAU, l = (0.3 + r() * 1.2) * u;
      x.strokeStyle = r() < 0.6 ? `rgba(255,150,130,${0.10 + r() * 0.14})` : `rgba(80,0,10,${0.08 + r() * 0.1})`;
      x.lineWidth = 0.06 * u + r() * 0.05 * u;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a + 0.5) * l * 0.5, py + Math.sin(a + 0.5) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    return c;
  });
}

/** Daylight from the upper left over everything: a little brighter there, a little dimmer opposite. */
function lightCanvas(W, H) {
  return cached(`light|${W}|${H}`, () => {
    const c = mk(W, H), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#fbf8f3');
    g.addColorStop(1, '#ebe3d6');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    const v = x.createRadialGradient(W * 0.42, H * 0.4, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(1, 'rgba(225,212,195,0.55)');
    x.fillStyle = v;
    x.fillRect(0, 0, W, H);
    return c;
  });
}

// ---------------------------------------------------------------- the table

/**
 * The card on the table and the light on it. `begin` lays the card, `sheet` puts a design on
 * it (cut, folded or lifted as asked), `end` lays the daylight over all. `F` is the format, `u`
 * 1 vmin in px, `matrix(x, y, k, angle)` the transform a sheet is laid with.
 */
export function table(canvas, { width, height, seed = 'table' } = {}) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const F = frame(width, height), W = width, H = height, u = F.u;
  const L = mk(W, H), lx = L.getContext('2d');           // the paper of one sheet
  const G = mk(W, H), gx = G.getContext('2d');           // a scratch layer (edges, flaps)
  const S = mk(W / 2, H / 2), sx = S.getContext('2d');   // shadows, at half size
  const S2 = mk(W / 2, H / 2), s2 = S2.getContext('2d');
  const grain = lx.createPattern(grainCanvas(W, H, seed), 'repeat');
  const rgb = PAPER.shadow.join(', ');

  const reset = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.filter = 'none'; x.setLineDash([]); };
  // clears a box of a working layer and a margin round it: shadows and edges read a pixel or two
  // past the box, and what an earlier sheet or frame left there must not leak into this one
  const wipe = (x, x0, y0, x1, y1, m = 4) => x.clearRect(x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m);
  const boxOf = (P, m, pad) => {
    const [a, b, c, d] = P.box;
    const pts = [[a, b], [c, b], [a, d], [c, d]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const x0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) - pad)), y0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) - pad));
    const x1 = Math.min(W, Math.ceil(Math.max(...pts.map(p => p[0])) + pad)), y1 = Math.min(H, Math.ceil(Math.max(...pts.map(p => p[1])) + pad));
    return [x0, y0, x1, y1];
  };

  /** Paints the paper of design P into x with matrix m (DOMMatrix), at `time` under `plan`. */
  function paint(x, P, m, { time = Infinity, plan = null, colour = PAPER.red, clip = null, kerf = 0.16, folded = false } = {}) {
    const keys = plan ? cutKeys(P, plan.by, plan.cx, plan.cy, plan.turn) : null;
    x.save();
    x.setTransform(m);
    if (clip) {
      x.beginPath();
      x.moveTo(clip[0][0], clip[0][1]);
      for (let i = 1; i < clip.length; i++) x.lineTo(clip[i][0], clip[i][1]);
      x.closePath();
      x.clip();
    }
    const scale = Math.hypot(m.a, m.b) || 1;
    for (const op of P.ops) {
      if (op.kind === 'body') {
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = colour;
        x.fill(op.path);
      } else if (op.kind === 'hole') {
        const s = holeState(op, plan, keys, time);
        if (s.done) {
          x.globalCompositeOperation = 'destination-out';
          x.fillStyle = '#000';
          x.fill(op.path);
        } else if (s.p > 0) {
          x.globalCompositeOperation = 'destination-out';
          x.strokeStyle = '#000';
          x.lineWidth = (kerf * u) / scale;
          x.setLineDash([op.len * s.p, op.len * 2]);
          x.stroke(op.path);
          x.setLineDash([]);
        }
      } else if (op.kind === 'text') {
        // letters set as paper, or cut out; `stroke` sets or cuts a band round their outline.
        // A cut is wiped on from the left over the first half of the plan. Letters marked
        // `flat` are cut once the sheet is open, so they never show folded or mirrored.
        if (folded && op.flat) continue;
        let wipe = 1;
        if (op.hole && plan && op.box) {
          wipe = clamp((time - plan.t0) / Math.max(0.01, 0.5 * (plan.t1 - plan.t0)));
          if (wipe <= 0) continue;
        }
        x.save();
        x.transform(op.m[0], op.m[1], op.m[2], op.m[3], op.m[4], op.m[5]);
        if (wipe < 1) {
          const [b0, b1, b2, b3] = op.box;
          x.beginPath();
          x.rect(b0, b1, (b2 - b0) * wipe, b3 - b1);
          x.clip();
        }
        x.font = op.font || `400 ${op.size || 20}px ${fontFamily("'Rakkas', Georgia, serif")}`;
        x.textAlign = op.align || 'center';
        x.textBaseline = op.baseline || 'alphabetic';
        x.globalCompositeOperation = op.hole ? 'destination-out' : 'source-over';
        if (op.stroke) {
          x.lineJoin = 'round';
          x.lineWidth = op.stroke;
          x.strokeStyle = op.hole ? '#000' : colour;
          x.strokeText(op.str, 0, 0);
        } else {
          x.fillStyle = op.hole ? '#000' : colour;
          x.fillText(op.str, 0, 0);
        }
        x.restore();
      }
    }
    x.restore();
  }

  /**
   * Turns the flat paper in L (inside box b) into a sheet on the card: grain, the shadow (soft,
   * plus a tight one at the edge), the paper, the lit and the shaded cut edges. `lift` raises
   * it (a longer, softer, paler shadow); `shade` darkens it (a flap turned from the light);
   * `shadow: false` leaves the shadow to the caller.
   */
  function finish(b, grainMatrix, { lift = 0, shade = 1, alpha = 1, shadow = true, layer = L } = {}) {
    const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    const lc = layer.getContext('2d');
    reset(lc);
    // the grain of the paper (it belongs to the sheet: it moves with it)
    lc.globalCompositeOperation = 'source-atop';
    // Map fibres in sheet space. A flap turning edge-on compresses, then
    // mirrors, the same fibres on its reverse. Avoid a singular pattern.
    if (Math.abs(grainMatrix.a * grainMatrix.d - grainMatrix.b * grainMatrix.c) > 1e-5) {
      grain.setTransform(grainMatrix);
      lc.fillStyle = grain;
      lc.fillRect(x0, y0, w, h);
    }
    if (shade < 1) { lc.fillStyle = `rgba(30, 4, 6, ${clamp(1 - shade)})`; lc.fillRect(x0, y0, w, h); }
    lc.globalCompositeOperation = 'source-over';
    reset(ctx);
    if (shadow) {
      // the soft shadow, made at half size (only the sheet's box is touched)
      const sb = [Math.floor(x0 / 2), Math.floor(y0 / 2), Math.ceil(x1 / 2), Math.ceil(y1 / 2)];
      const sw = sb[2] - sb[0], sh = sb[3] - sb[1];
      reset(sx); reset(s2);
      wipe(sx, sb[0], sb[1], sb[2], sb[3]);
      sx.drawImage(layer, sb[0] * 2, sb[1] * 2, sw * 2, sh * 2, sb[0], sb[1], sw, sh);
      sx.globalCompositeOperation = 'source-in';
      sx.fillStyle = `rgb(${rgb})`;
      sx.fillRect(sb[0], sb[1], sw, sh);
      const blur = ((0.26 + 1.5 * lift) * u) / 2;
      wipe(s2, sb[0], sb[1], sb[2], sb[3], Math.ceil(3 * blur) + 4);
      s2.filter = `blur(${blur.toFixed(2)}px)`;
      s2.drawImage(S, sb[0], sb[1], sw, sh, sb[0], sb[1], sw, sh);
      s2.filter = 'none';
      ctx.globalAlpha = (0.42 - 0.14 * lift) * alpha;
      ctx.drawImage(S2, sb[0], sb[1], sw, sh, sb[0] * 2 + (0.17 + 1.1 * lift) * u, sb[1] * 2 + (0.29 + 1.7 * lift) * u, sw * 2, sh * 2);
      // the tight shadow right at the cut edge, only when lying on the card
      if (lift < 0.5) {
        reset(gx);
        wipe(gx, x0, y0, x1, y1);
        gx.drawImage(layer, x0, y0, w, h, x0, y0, w, h);
        gx.globalCompositeOperation = 'source-in';
        gx.fillStyle = `rgb(${rgb})`;
        gx.fillRect(x0, y0, w, h);
        ctx.globalAlpha = 0.42 * (1 - 2 * lift) * alpha;
        ctx.filter = `blur(${(0.05 * u).toFixed(2)}px)`;
        ctx.drawImage(G, x0, y0, w, h, x0 + 0.05 * u, y0 + 0.08 * u, w, h);
        ctx.filter = 'none';
      }
    }
    // A one-sided lip below the top sheet gives even a tiny hole a cut wall.
    // Reuse the silhouette already punched for the contact shadow.
    if (shadow && lift < 0.5) {
      ctx.globalAlpha = 0.72 * (1 - 2 * lift) * alpha;
      ctx.drawImage(G, x0, y0, w, h, x0 + u * 0.065, y0 + u * 0.115, w, h);
    }
    // the paper
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer, x0, y0, w, h, x0, y0, w, h);
    // cut edges: lit where they face the upper left, shaded where they face away
    const d = Math.max(1, 0.103 * u);
    for (const [dx, colour, a] of [[d, PAPER.light, 0.65], [-d, PAPER.dark, 0.53]]) {
      reset(gx);
      wipe(gx, x0, y0, x1, y1);
      gx.drawImage(layer, x0, y0, w, h, x0, y0, w, h);
      gx.globalCompositeOperation = 'destination-out';
      gx.drawImage(layer, x0, y0, w, h, x0 + dx, y0 + dx, w, h);
      gx.globalCompositeOperation = 'source-in';
      gx.fillStyle = colour;
      gx.fillRect(x0, y0, w, h);
      ctx.globalAlpha = a * alpha;
      ctx.drawImage(G, x0, y0, w, h, x0, y0, w, h);
    }
    reset(ctx);
  }

  /** Light and dark creases along fold lines, on the paper only. */
  function creases(P, m, lines, b) {
    if (!lines.length) return;
    reset(lx);
    lx.save();
    lx.globalCompositeOperation = 'source-atop';
    for (const f of lines) {
      const [cx, cy] = f.c, [dx, dy] = f.dir;
      const p0 = m.transformPoint(new DOMPoint(cx - dx * 1e3, cy - dy * 1e3)), p1 = m.transformPoint(new DOMPoint(cx + dx * 1e3, cy + dy * 1e3));
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y), nx = -(p1.y - p0.y) / len, ny = (p1.x - p0.x) / len;
      // Broad shoulders either side of the fine crease carry the grazing light.
      const reach = 1.55 * u, sign = nx + ny > 0 ? 1 : -1;
      const ridge = lx.createLinearGradient(p0.x - nx * reach * sign, p0.y - ny * reach * sign,
        p0.x + nx * reach * sign, p0.y + ny * reach * sign);
      ridge.addColorStop(0, 'rgba(255,191,156,0)');
      ridge.addColorStop(0.45, 'rgba(255,191,156,0.12)');
      ridge.addColorStop(0.54, 'rgba(69,6,9,0.21)');
      ridge.addColorStop(1, 'rgba(69,6,9,0)');
      lx.strokeStyle = ridge; lx.lineWidth = reach * 2;
      lx.beginPath(); lx.moveTo(p0.x, p0.y); lx.lineTo(p1.x, p1.y); lx.stroke();
      for (const [off, colour] of [[-0.5, 'rgba(255, 170, 150, 0.5)'], [0.7, 'rgba(70, 5, 8, 0.4)']]) {
        lx.strokeStyle = colour;
        lx.lineWidth = Math.max(1, 0.09 * u);
        lx.beginPath();
        lx.moveTo(p0.x + nx * off, p0.y + ny * off);
        lx.lineTo(p1.x + nx * off, p1.y + ny * off);
        lx.stroke();
      }
    }
    lx.restore();
  }

  /** Lays loose pieces (cut-outs lifting away) with their own small shadows. */
  function flying(P, m, plan, time, colour, onlyCopy = -1) {
    if (!plan) return;
    const keys = cutKeys(P, plan.by, plan.cx, plan.cy, plan.turn);
    const scale = Math.hypot(m.a, m.b);
    for (const op of P.holes) {
      if (onlyCopy >= 0 && op.copy !== onlyCopy) continue;
      const s = holeState(op, plan, keys, time);
      if (!s.done || s.f >= 1) continue;
      // slits and hairlines just drop away; only pieces with some body lift out
      if (((2 * op.area) / op.len) * scale < 0.5 * u) continue;
      const f = E.outQuad(s.f);
      const c = m.transformPoint(new DOMPoint(op.cx, op.cy));
      const turn = (hash(Math.round(op.cx * 7), Math.round(op.cy * 7)) - 0.5) * 0.9 * f;
      ctx.save();
      ctx.translate(c.x - (0.5 * u + scale * 0.2) * f, c.y - (0.9 * u + scale * 0.3) * f);
      ctx.rotate(turn);
      ctx.scale(1 + 0.12 * f, 1 + 0.12 * f);
      ctx.translate(-c.x, -c.y);
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      ctx.globalAlpha = 1 - E.inCubic(s.f);
      ctx.shadowColor = `rgba(${rgb}, ${0.35 - 0.2 * f})`;
      ctx.shadowBlur = (0.2 + 1.2 * f) * u;
      ctx.shadowOffsetX = (0.1 + 0.8 * f) * u;
      ctx.shadowOffsetY = (0.16 + 1.3 * f) * u;
      ctx.fillStyle = colour;
      ctx.fill(op.path);
      ctx.restore();
    }
    reset(ctx);
  }

  const matrix = (x, y, k, angle = 0) => new DOMMatrix().translate(x, y).rotate((angle * 180) / Math.PI).scale(k, k);

  return {
    ctx, F, W, H, u,
    matrix,
    /** Starts a frame: the card. */
    begin() {
      reset(ctx);
      ctx.drawImage(cardCanvas(W, H, seed), 0, 0);
    },
    /**
     * Puts design P on the card at (x, y), `k` px per unit, turned by `angle`. `cut` { t0, t1,
     * by, dur, fly } opens its holes one after another between t0 and t1 (else all are cut);
     * `fold` { spec, u, creases } shows it folded and unfolding (u from 0, folded, to
     * spec.length, flat); `lift` 0–1 raises it off the card (bigger, softer shadow, a little
     * larger); `alpha` fades it; `colour` overrides the red.
     */
    sheet(P, { x, y, k, angle = 0, time = 0, cut = null, fold = null, lift = 0, alpha = 1, colour = PAPER.red, crease = true, crop = null } = {}) {
      if (alpha <= 0.002) return;
      const grow = 1 + 0.03 * lift;
      const m = matrix(x, y, k * grow, angle);
      // A tiny ornament still uses the same stock as a full sheet.
      const grainScale = 1 / Math.max(.001, Math.abs(k));
      const pad = (2.2 + 3.5 * lift) * u;
      const b = boxOf(P, m, pad);
      if (b[2] <= b[0] || b[3] <= b[1]) return;
      reset(lx);
      wipe(lx, b[0], b[1], b[2], b[3]);
      // `crop` [x0, y0, x1, y1] in the frame: the part of the sheet outside it is tucked away
      // (behind a band, under the edge of the card) and casts no shadow
      const tuck = () => {
        if (!crop) return;
        const [c0, c1, c2, c3] = crop;
        reset(lx);
        lx.clearRect(b[0], b[1], b[2] - b[0], Math.max(0, c1 - b[1]));
        lx.clearRect(b[0], c3, b[2] - b[0], Math.max(0, b[3] - c3));
        lx.clearRect(b[0], b[1], Math.max(0, c0 - b[0]), b[3] - b[1]);
        lx.clearRect(c2, b[1], Math.max(0, b[2] - c2), b[3] - b[1]);
      };
      if (!fold || fold.u >= fold.spec.length - 1e-4) {
        paint(lx, P, m, { time, plan: cut, colour });
        tuck();
        if (fold && crease && fold.creases !== false) creases(P, m, fold.spec, b);
        finish(b, m.scale(grainScale), { lift, alpha });
        flying(P, m, cut, time, colour);
        return;
      }
      // folded: the part already open lies flat, the next flap turns over its fold line
      const spec = fold.spec, uu = clamp(fold.u, 0, spec.length);
      const kk = Math.min(spec.length - 1, Math.floor(uu)), f = spec[kk];
      const s = -Math.cos(Math.PI * (uu - kk)); // -1 folded over … 1 open
      const sin = Math.sqrt(Math.max(0, 1 - s * s));
      paint(lx, P, m, { time, plan: cut, colour, clip: f.base, folded: true });
      if (crease && fold.creases !== false) creases(P, m, spec.slice(0, kk), b);
      finish(b, m.scale(grainScale), { lift, alpha });
      // the flap: scaled toward its fold line by s, its back up while s < 0
      const [cx, cy] = f.c, [nx, ny] = f.n, nc = nx * cx + ny * cy;
      const flapM = v => new DOMMatrix([1 + v[0] * nx, v[1] * nx, v[0] * ny, 1 + v[1] * ny, -v[0] * nc, -v[1] * nc]);
      const flat = flapM([(s - 1) * nx, (s - 1) * ny]);
      // its shadow, thrown down and to the right as it rises
      const lightDir = [0.5, 0.85];
      const shadowM = flapM([(s - 1) * nx + 0.55 * sin * lightDir[0], (s - 1) * ny + 0.55 * sin * lightDir[1]]);
      const fb = boxOf(P, m, pad + 2 * u);
      reset(gx);
      wipe(gx, fb[0], fb[1], fb[2], fb[3]);
      paint(gx, P, m.multiply(shadowM), { time, plan: cut, colour: `rgb(${rgb})`, clip: f.flap, folded: true });
      reset(ctx);
      ctx.globalAlpha = (0.16 + 0.22 * sin) * alpha;
      ctx.filter = `blur(${((0.15 + 1.2 * sin) * u).toFixed(2)}px)`;
      ctx.drawImage(G, fb[0], fb[1], fb[2] - fb[0], fb[3] - fb[1], fb[0] + 0.1 * u, fb[1] + 0.16 * u, fb[2] - fb[0], fb[3] - fb[1]);
      reset(ctx);
      // the flap itself, shaded as it turns from the light
      reset(lx);
      wipe(lx, fb[0], fb[1], fb[2], fb[3]);
      paint(lx, P, m.multiply(flat), { time, plan: cut, colour: s < 0 ? PAPER.back : colour, clip: f.flap, folded: true });
      finish(fb, m.multiply(flat).scale(grainScale), { shade: 0.74 + 0.26 * Math.abs(s), alpha, shadow: false });
      flying(P, m, cut, time, PAPER.back, 0);
    },
    /** Lays the daylight over the frame. */
    end() {
      reset(ctx);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(lightCanvas(W, H), 0, 0);
      reset(ctx);
    },
  };
}

// ---------------------------------------------------------------- letters cut from the sheet

const glyphCache = new Map();
/**
 * Figures or short words cut from red paper: a slit runs round inside each letter a little in
 * from its edge (`inline`: [rim, slit] in em, or null), and a lace pattern (`pattern`: 'moons',
 * 'scales', 'dots', 'flowers') is cut through what is left of the thick strokes. Returns a
 * design (compile result) in px at `size` px, its origin on the baseline at the left, and `w`
 * its advance.
 */
export function glyphs(text, { size = 200, font = null, pattern = 'moons', gap = 0.085, r = 0.026, margin = 0.014, inline = [0.024, 0.013] } = {}) {
  font = font || `400 ${size.toFixed(1)}px ${fontFamily("'Rakkas', Georgia, serif")}`;
  const key = [text, font, pattern, gap, r, margin, inline].join('|');
  if (glyphCache.has(key)) return glyphCache.get(key);
  const probe = mk(4, 4).getContext('2d');
  probe.font = font;
  const mt = probe.measureText(text);
  const pad = Math.ceil(size * 0.1);
  const asc = Math.ceil(mt.actualBoundingBoxAscent), desc = Math.ceil(Math.max(0, mt.actualBoundingBoxDescent));
  const left = Math.ceil(Math.max(0, mt.actualBoundingBoxLeft));
  const cw = Math.ceil(Math.max(mt.width, mt.actualBoundingBoxRight) + left + pad * 2), ch = asc + desc + pad * 2;
  const ox = pad + left, oy = pad + asc;
  const [rim, slit] = inline || [0, 0];
  const box = [-ox, -oy, cw - ox, ch - oy];
  // where the pattern may go: the letters shrunk past the slit by the margin
  const mask = mk(cw, ch), mx = mask.getContext('2d');
  mx.font = font;
  mx.fillStyle = '#fff';
  mx.fillText(text, ox, oy);
  mx.globalCompositeOperation = 'destination-out';
  mx.lineJoin = 'round';
  mx.lineWidth = size * (rim + slit + margin) * 2;
  mx.strokeStyle = '#000';
  mx.strokeText(text, ox, oy);
  const md = mx.getImageData(0, 0, cw, ch).data;
  const ok = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X >= 0 && Y >= 0 && X < cw && Y < ch && md[(Y * cw + X) * 4 + 3] > 200; };
  const design = compile(D => {
    D.text(text, { x: 0, y: 0, font, align: 'left' });
    if (inline) {
      // the slit: cut a band round the outline, then lay the rim back (the letters grow by the rim)
      D.text(text, { x: 0, y: 0, font, align: 'left', hole: true, stroke: size * (rim + slit) * 2, box });
      D.text(text, { x: 0, y: 0, font, align: 'left', stroke: size * rim * 2 });
    }
    const step = size * gap, rr = size * r;
    for (let gy = pad; gy < ch; gy += step * 0.86) {
      const row = Math.round(gy / (step * 0.86));
      for (let gx = pad + (row % 2) * step * 0.5; gx < cw; gx += step) {
        const fit = [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr], [rr * 0.7, rr * 0.7], [-rr * 0.7, rr * 0.7], [rr * 0.7, -rr * 0.7], [-rr * 0.7, -rr * 0.7]].every(([a, b]) => ok(gx + a * 1.15, gy + b * 1.15));
        if (!fit) continue;
        const X = gx - ox, Y = gy - oy;
        if (pattern === 'dots') D.hole(circle(X, Y, rr));
        else if (pattern === 'scales') D.hole(crescent(X, Y, rr * 1.25, Math.PI / 2, 0.38));
        else if (pattern === 'flowers') { for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU - Math.PI / 2; D.hole(ellipse(X + Math.cos(a) * rr * 0.8, Y + Math.sin(a) * rr * 0.8, rr * 0.62, rr * 0.36, a)); } }
        else D.hole(crescent(X, Y, rr * 1.15, -Math.PI / 2, 0.42));
      }
    }
  });
  design.box = box;
  design.w = mt.width;
  glyphCache.set(key, design);
  return design;
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Rakkas's vertical metrics in em (ascent, descent, cap height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = "400 100px 'Rakkas'";
  const m = c.measureText('H'), a = c.measureText('Ag');
  c.font = "500 100px 'Alegreya'";
  const t = c.measureText('H'), ta = c.measureText('Ag');
  metricsCache = {
    ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100,
    text: { ascent: ta.fontBoundingBoxAscent / 100, descent: ta.fontBoundingBoxDescent / 100, cap: t.actualBoundingBoxAscent / 100 },
  };
  return metricsCache;
}

/** Where the cap height sits inside a block of `size` px and `lh` line height (px from its top). */
export function capTopIn(size, lh, face = 'display') {
  const mt = metrics(), f = face === 'display' ? mt : mt.text;
  return (lh * size - (f.ascent + f.descent) * size) / 2 + f.ascent * size - f.cap * size;
}

/** Puts an absolutely placed element at (x, y) in its layer's px, optionally `w` wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(2)}px`;
  el.style.top = `${y.toFixed(2)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(2)}px`;
}

function lineGroups(el) {
  // by the middle of each piece: a *word* is an inline block whose top is not the line's top
  const lines = [], tol = (parseFloat(getComputedStyle(el).fontSize) || 20) * 0.45;
  let mid = null;
  for (const p of el.children) {
    const m = p.offsetTop + p.offsetHeight / 2;
    if (mid === null || m > mid + tol) { lines.push([]); mid = m; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* cut out of a red tab), fits it if `fit` is given (fitText
 * options: `max`, `min` in vmin, `width` px, `lines`), then groups the words into lines (`.ln`).
 * Returns the lines.
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.ln')];
  delete el.dataset.source;
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln">${l.map(p => p.outerHTML).join(' ')}</span>`).join('');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.ln')];
}

/**
 * Lays type on the card the way a cut piece is laid down: each line comes from a little above
 * and up-left, its shadow long and soft, and settles flat with the tight shadow of paper on
 * card (from `at` over `dur`, lines `gap` apart); at `out` it is lifted off again, the last line
 * first. Returns how present it is (0–1).
 */
export function lay(el, time, { at = 0, dur = 0.55, out = 0, outDur = 0.45, gap = 0.12, u = 10, size = 1 } = {}) {
  let parts = [...el.querySelectorAll(':scope > .ln')];
  if (!parts.length) {
    let run = el.querySelector(':scope > .run');
    if (!run) { run = document.createElement('span'); run.className = 'run'; run.append(...el.childNodes); el.append(run); }
    parts = [run];
  }
  const n = parts.length;
  let sum = 0;
  parts.forEach((p, i) => {
    const pin = ramp(time, at + i * gap, dur, E.outCubic);
    const pout = out > 0 ? ramp(time, out + (n - 1 - i) * gap * 0.6, outDur, E.inCubic) : 0;
    const lift = Math.max(1 - pin, pout);
    const shown = Math.min(clamp(pin * 2.2), 1 - pout);
    const d = u * size;
    p.style.opacity = shown.toFixed(3);
    p.style.transform = lift > 0.001 ? `translate(${(-0.35 * lift * d).toFixed(2)}px, ${(-0.6 * lift * d).toFixed(2)}px) scale(${(1 + 0.03 * lift).toFixed(4)})` : '';
    const ox = (0.05 + 0.6 * lift) * d, oy = (0.08 + 0.9 * lift) * d, bl = (0.05 + 0.8 * lift) * d;
    p.style.filter = `drop-shadow(${ox.toFixed(2)}px ${oy.toFixed(2)}px ${bl.toFixed(2)}px rgba(74, 22, 12, ${(0.42 - 0.22 * lift).toFixed(3)}))`;
    sum += shown;
  });
  return sum / n;
}
