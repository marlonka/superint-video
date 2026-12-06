/**
 * woodcut medium, the carver's bench: cuts and how they are laid.
 *
 * A cut is one pass of a carving tool through the plank: a centre line, a width at each point, a
 * tool, and a time, so the cut can be made while you watch (the tool travels from the first
 * point to the last). Cuts are drawn onto the block's mask: white is wood cut away (paper or a
 * colour block shows in the print), black is wood left standing (it takes the ink).
 *
 *   cut = { p: Float32Array [x0, y0, x1, y1, …], w: Float32Array [w0, w1, …], kind, seed, t0, dur, chip }
 *
 * The tools: 'v' the V-tool (a fairly blunt entry, a long pointed exit: lines), 'u' the U-gouge
 * (round at both ends: scoops that clear ground), 'k' the knife (a slim taper at both ends:
 * outlines and nicks) and 'stab' (a short dig: stars, specks, texture).
 *
 * A Region is a rasterised shape with its exact distance to the edge, so a tone can be read off
 * it as a rounded relief lit from one side, and lines can wrap around its form. `hatch()` lays
 * evenly spaced streamlines along a direction field inside a region and turns them into cuts
 * whose width follows the tone: light is a wide cut, dark no cut at all (solid ink). `scoops()`
 * clears a region with overlapping gouge strokes, leaving the ridges a carver leaves.
 *
 * Adapted in part from Lemo-Opuscar (https://github.com/lemomo-ai/lemo-opuscar), files
 * `styles/woodcut/demo/engine/knife.js` and `styles/woodcut/demo/engine/hatch.js` (MIT License,
 * Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md): the
 * cut as a centre line with a width per point and a tool profile, the profiles of the V-tool,
 * U-gouge, knife and stab, the live tip, the region with its Felzenszwalb distance transform and
 * inflated relief normal, the direction fields and the evenly spaced streamline hatching. Seeds
 * are deterministic here, the hatching queue is linear, and the widths swell along a cut; the
 * scoops, the ridges they leave and the timing keys are written for this preset.
 */
import { random } from '/runtime/scene.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A seeded generator (mulberry32) from any key: the same key gives the same numbers. */
export function rng(key) {
  let s = Math.floor(random(`gouge-${key}`, 0) * 4294967296) | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const h1 = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
/** Smooth 1-D value noise in 0…1 with a seed. */
export const vn = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); const a = h1(i * 1.37 + s * 17.1), b = h1((i + 1) * 1.37 + s * 17.1); return a + (b - a) * u; };

// ---------------------------------------------------------------- cuts

/** A cut along `pts` ([[x, y], …] or flat), `w` a width or one per point. */
export function mkCut(pts, w, o = {}) {
  const p = pts.length && Array.isArray(pts[0]) ? Float32Array.from(pts.flat()) : Float32Array.from(pts);
  const n = p.length / 2;
  const ws = typeof w === 'number' ? new Float32Array(n).fill(w) : Float32Array.from(w);
  return { p, w: ws, kind: o.kind || 'v', seed: o.seed ?? 1, t0: o.t0 ?? -1e9, dur: o.dur ?? 0.2, chip: o.chip ?? 0.16 };
}

/** Catmull-Rom through control points → a dense polyline, a point every ~`step` px. */
export function spline(cp, step = 3, closed = false) {
  if (cp.length < 3) return cp.map(q => q.slice());
  const P = closed ? [cp[cp.length - 1], ...cp, cp[0], cp[1]] : [cp[0], ...cp, cp[cp.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(d / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, e) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push((closed ? P[P.length - 2] : cp[cp.length - 1]).slice());
  return out;
}

/** The tool's width along the cut: s the distance from the start, L the length, w the width. */
function prof(kind, s, L, w) {
  if (kind === 'u') {
    const a = clamp(s / (0.55 * w + 0.5)), b = clamp((L - s) / (0.7 * w + 0.5));
    return Math.sqrt(1 - (1 - a) * (1 - a)) * Math.sqrt(1 - (1 - b) * (1 - b));
  }
  if (kind === 'k') return clamp(s / (1.5 * w + 1)) ** 0.5 * clamp((L - s) / (3 * w + 2)) ** 0.6;
  if (kind === 'stab') { const u = clamp(s / Math.max(L, 0.01)); return Math.sin(Math.PI * Math.min(1, u * 1.35)) ** 0.6 * (1 - 0.35 * u); }
  // the V-tool: a fairly blunt entry, a long pointed exit
  const a = clamp(s / (0.9 * w + 1)), b = clamp((L - s) / (2.6 * w + 2));
  return (0.35 + 0.65 * a * (2 - a)) * Math.pow(b, 0.75);
}

let CUM = new Float32Array(4096);
const LEFT = [], RIGHT = [];
/** Adds the outline of cut `s`, carved to progress `pr` (0…1), to the current path of `g`. */
export function cutPath(g, s, pr = 1) {
  const p = s.p, n = p.length / 2;
  if (n < 2 || pr <= 0) return 0;
  if (CUM.length < n) CUM = new Float32Array(n * 2);
  let L = 0; CUM[0] = 0;
  for (let i = 1; i < n; i++) { L += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]); CUM[i] = L; }
  if (L < 0.5) return 0;
  const Lv = L * clamp(pr), live = pr < 1, tipL = 6;
  LEFT.length = 0; RIGHT.length = 0;
  const ch = s.chip, sd = s.seed;
  for (let i = 0; i < n; i++) {
    let si = CUM[i], x = p[2 * i], y = p[2 * i + 1];
    if (si > Lv) {
      const f = (Lv - CUM[i - 1]) / Math.max(1e-6, si - CUM[i - 1]);
      x = p[2 * i - 2] + (x - p[2 * i - 2]) * f; y = p[2 * i - 1] + (y - p[2 * i - 1]) * f; si = Lv;
    }
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
    let tx = p[2 * i1] - p[2 * i0], ty = p[2 * i1 + 1] - p[2 * i0 + 1];
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const wi = s.w[i] ?? s.w[0];
    let hw = 0.5 * wi * prof(s.kind, si, live ? Math.max(Lv, Math.min(L, Lv + tipL)) : L, wi);
    if (live) hw *= Math.pow(clamp((Lv - si) / tipL + 0.15), 0.5);
    // the wood tears a little differently on each side of the tool
    const el = 1 + ch * (vn(si * 0.21, sd) - 0.5) * 2 + ch * 0.8 * (vn(si * 0.9, sd + 3) - 0.5);
    const er = 1 + ch * (vn(si * 0.21, sd + 7) - 0.5) * 2 + ch * 0.8 * (vn(si * 0.9, sd + 11) - 0.5);
    LEFT.push(x - ty * hw * el, y + tx * hw * el); RIGHT.push(x + ty * hw * er, y - tx * hw * er);
    if (si >= Lv) break;
  }
  const m = LEFT.length / 2;
  if (m < 2) return 0;
  g.moveTo(LEFT[0], LEFT[1]);
  for (let i = 1; i < m; i++) g.lineTo(LEFT[2 * i], LEFT[2 * i + 1]);
  for (let i = m - 1; i >= 0; i--) g.lineTo(RIGHT[2 * i], RIGHT[2 * i + 1]);
  g.closePath();
  return Lv;
}

/** How far cut `s` is carved at time `t` (the tool starts a little slowly). */
export const progOf = (s, t) => { const u = clamp((t - s.t0) / s.dur); return u < 1 ? u * (0.55 + 0.45 * u) : 1; };

/**
 * Draws the cuts of `list` as they are at time `t` in one fill of `color`. Pushes the live tips
 * {x, y, a, w, kind} onto `tips` (for chips of wood).
 */
export function drawCuts(g, list, { t = 1e9, color = '#fff', tips = null } = {}) {
  g.fillStyle = color; g.beginPath();
  for (const s of list) {
    const pr = progOf(s, t);
    if (pr <= 0) continue;
    const Lv = cutPath(g, s, pr);
    if (tips && pr < 1 && Lv > 0) tips.push(tipOf(s, Lv));
  }
  g.fill('nonzero');
}

function tipOf(s, Lv) {
  const p = s.p, n = p.length / 2;
  let L = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
    if (L + d >= Lv) {
      const f = (Lv - L) / (d || 1);
      return { x: p[2 * i - 2] + (p[2 * i] - p[2 * i - 2]) * f, y: p[2 * i - 1] + (p[2 * i + 1] - p[2 * i - 1]) * f, a: Math.atan2(p[2 * i + 1] - p[2 * i - 1], p[2 * i] - p[2 * i - 2]), w: s.w[i] ?? s.w[0], kind: s.kind };
    }
    L += d;
  }
  return { x: p[2 * n - 2], y: p[2 * n - 1], a: 0, w: s.w[0], kind: s.kind };
}

/** A curl of wood lifting at the tool's tip, drawn on `g` in `col` (the block, not the print). */
export function chip(g, tip, k = 1, col = '#e9d2a8', shade = '#9c7448') {
  const { x, y, a, w } = tip, r = Math.max(2.5, w * 0.9) * k;
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath();
  g.moveTo(0, -r * 0.5);
  g.bezierCurveTo(r * 1.6, -r * 1.2, r * 2.2, r * 0.2, r * 1.2, r * 0.9);
  g.bezierCurveTo(r * 1.5, r * 0.1, r * 1.1, -r * 0.5, 0, r * 0.3);
  g.closePath();
  g.fillStyle = col; g.fill();
  g.lineWidth = Math.max(1, r * 0.12); g.strokeStyle = shade; g.stroke();
  g.restore();
}

/** Moves and scales cuts by the affine [a, b, c, d, e, f] (widths by the square root of the area change). */
export function xform(list, m) {
  const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  return list.map(s => {
    const p = new Float32Array(s.p.length);
    for (let i = 0; i < p.length; i += 2) { const x = s.p[i], y = s.p[i + 1]; p[i] = m[0] * x + m[2] * y + m[4]; p[i + 1] = m[1] * x + m[3] * y + m[5]; }
    return { ...s, p, w: s.w.map(v => v * k) };
  });
}

// ---------------------------------------------------------------- regions

/** Exact squared Euclidean distance transform, one row or column (Felzenszwalb and Huttenlocher). */
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt(grid, W, H) {
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = grid[y * W + x]; edt1(f, H, d, v, z); for (let y = 0; y < H; y++) grid[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = grid[y * W + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x++) grid[y * W + x] = d[x]; }
}
function blur(A, W, H, r) {
  const B = new Float32Array(W * H), C = new Float32Array(W * H), k = 2 * r + 1;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += A[y * W + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { B[y * W + x] = s / k; s += A[y * W + Math.min(W - 1, x + r + 1)] - A[y * W + Math.max(0, x - r)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += B[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { C[y * W + x] = s / k; s += B[Math.min(H - 1, y + r + 1) * W + x] - B[Math.max(0, y - r) * W + x]; } }
  return C;
}

let SCRATCH = null;
function scratch(w, h) {
  if (!SCRATCH) SCRATCH = document.createElement('canvas');
  if (SCRATCH.width < w || SCRATCH.height < h) { SCRATCH.width = Math.max(w, SCRATCH.width); SCRATCH.height = Math.max(h, SCRATCH.height); }
  const q = SCRATCH.getContext('2d', { willReadFrequently: true });
  q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, SCRATCH.width, SCRATCH.height);
  return q;
}

/** The box [x0, y0, x1, y1] of polygons [[x, y], …]. */
const boxOf = polys => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of polys) for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };

/**
 * A shape to carve in: `shape` is a Path2D (with `bbox` [x0, y0, x1, y1]), a list of polygons
 * (even-odd, so holes work) or a function(g) that adds a path to g (with `bbox`). Rasterised at
 * `res` px per cell with its distance to the edge.
 */
export class Region {
  constructor(shape, { res = 2, pad = 6, bbox = null, rule = 'evenodd' } = {}) {
    let [x0, y0, x1, y1] = bbox || boxOf(shape);
    x0 -= pad * res; y0 -= pad * res; x1 += pad * res; y1 += pad * res;
    const W = Math.max(2, Math.ceil((x1 - x0) / res)), H = Math.max(2, Math.ceil((y1 - y0) / res));
    Object.assign(this, { x0, y0, res, W, H, bbox: [x0, y0, x1, y1] });
    const q = scratch(W, H);
    q.setTransform(1 / res, 0, 0, 1 / res, -x0 / res, -y0 / res);
    q.fillStyle = '#fff';
    if (shape instanceof Path2D) q.fill(shape, rule);
    else {
      q.beginPath();
      if (typeof shape === 'function') shape(q);
      else for (const P of shape) { q.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) q.lineTo(P[i][0], P[i][1]); q.closePath(); }
      q.fill(rule);
    }
    const id = q.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) m[i] = id[i * 4 + 3] > 127 ? 1 : 0;
    this.m = m;
    const g = new Float64Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = m[i] ? 1e20 : 0;
    edt(g, W, H);
    const D = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) D[i] = Math.sqrt(g[i]) * res;
    this.D = blur(D, W, H, 2);
  }
  inside(x, y) { const i = Math.floor((x - this.x0) / this.res), j = Math.floor((y - this.y0) / this.res); return i >= 0 && j >= 0 && i < this.W && j < this.H && this.m[j * this.W + i] === 1; }
  /** Distance to the edge inside the shape (px), 0 outside. */
  dist(x, y) {
    const u = clamp((x - this.x0) / this.res - 0.5, 0, this.W - 1.001), v = clamp((y - this.y0) / this.res - 0.5, 0, this.H - 1.001);
    const i = Math.floor(u), j = Math.floor(v), f = u - i, e = v - j, W = this.W, D = this.D;
    return (D[j * W + i] * (1 - f) + D[j * W + i + 1] * f) * (1 - e) + (D[(j + 1) * W + i] * (1 - f) + D[(j + 1) * W + i + 1] * f) * e;
  }
  /** Unit gradient of the distance (pointing inwards) and its length. */
  grad(x, y) { const h = this.res * 1.5; const gx = this.dist(x + h, y) - this.dist(x - h, y), gy = this.dist(x, y + h) - this.dist(x, y - h); const l = Math.hypot(gx, gy); return l < 1e-5 ? [0, 0, 0] : [gx / l, gy / l, l / (2 * h)]; }
  /** The shape read as a soft cushion R px high at the middle: round at the edge, flat on top. */
  normal(x, y, R = 60) {
    const d = this.dist(x, y), [gx, gy, gl] = this.grad(x, y);
    const u = clamp(d / R), s = Math.max(0.08, Math.sqrt(1 - (1 - u) * (1 - u))), dh = clamp((1 - u) / s, 0, 6) * clamp(gl);
    const nx = -gx * dh, ny = -gy * dh, nz = 1, l = Math.hypot(nx, ny, nz);
    return [nx / l, ny / l, nz / l];
  }
}

// ---------------------------------------------------------------- tone and direction

/** A unit light vector. */
export const light = (lx, ly, lz) => { const l = Math.hypot(lx, ly, lz); return [lx / l, ly / l, lz / l]; };
/** Lambert tone on a region's cushion: 0 dark … 1 light. */
export function reliefTone(reg, L, { R = 60, amb = 0.1, k = 1, rim = 0 } = {}) {
  return (x, y) => { const n = reg.normal(x, y, R); const d = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]; return clamp(amb + k * Math.max(0, d) + rim * (1 - n[2])); };
}
export const dirAngle = a => () => a;
export const dirRadial = (cx, cy) => (x, y) => Math.atan2(y - cy, x - cx);
export const dirRing = (cx, cy, sy = 1) => (x, y) => Math.atan2((y - cy) / sy, x - cx) + Math.PI / 2;
/** Lines along the region's outline; deeper than `depth` px inside they turn towards `a0`. */
export const dirContour = (reg, a0 = 0, depth = 40) => (x, y) => {
  const [gx, gy, gl] = reg.grad(x, y), w = clamp(1 - reg.dist(x, y) / depth) * clamp(gl * 3);
  const cx = -gy, cy = gx, ax = Math.cos(a0), ay = Math.sin(a0);
  const sgn = cx * ax + cy * ay < 0 ? -1 : 1;
  return Math.atan2(w * cy * sgn + (1 - w) * ay, w * cx * sgn + (1 - w) * ax);
};
/** Lines across a slope: along `a0`, bent by a gentle swell (amplitude `amp` rad, wavelength `wl` px). */
export const dirSwell = (a0 = 0, amp = 0.12, wl = 300, seed = 1) => (x, y) =>
  a0 + amp * Math.sin(x / wl * 6.283 + seed * 2.1 + Math.sin(y / (wl * 0.7) + seed)) ;

// ---------------------------------------------------------------- hatching

/**
 * Evenly spaced streamlines (Jobard and Lefer) along `dir(x, y)` inside `reg`, cut with widths
 * from `tone(x, y)`: below `lo` no cut, at `hi` the full `wmax`. Options:
 * sp (spacing px), step, dtest (share of sp), wmax, wmin, lo, hi, gamma, seg [min, max] cut
 * length, gap [min, max] between cuts on one line, kind, minLen, maxLen, jit (wobble of the
 * direction), swell (how much a cut's width breathes along it), seed, seedAt [[x, y], …],
 * reveal {t0, t1, key(x, y) 0…1, speed px/s, jit, keepDir}.
 */
export function hatch(reg, o = {}) {
  const sp = o.sp ?? 9, h = o.step ?? Math.max(1.5, sp * 0.28), dtest = sp * (o.dtest ?? 0.6);
  const dir = o.dir || dirAngle(0), tone = o.tone || (() => 0.5);
  const wmax = o.wmax ?? sp * 0.95, lo = o.lo ?? 0.18, hi = o.hi ?? 0.95, gam = o.gamma ?? 1, wmin = o.wmin ?? Math.max(0.8, sp * 0.08);
  const rnd = rng(o.seed ?? 7), minLen = o.minLen ?? sp * 1.2, maxLen = o.maxLen ?? 4000;
  const seg = o.seg || [sp * 4, sp * 16], gap = o.gap || [1.5, sp * 0.5];
  const swell = o.swell ?? 0.18;
  const [bx0, by0, bx1, by1] = reg.bbox, cs = dtest, GW = Math.ceil((bx1 - bx0) / cs) + 1, GH = Math.ceil((by1 - by0) / cs) + 1;
  const grid = new Array(GW * GH);
  const lines = [];
  const near = (x, y, dd, id) => {
    const gi = Math.floor((x - bx0) / cs), gj = Math.floor((y - by0) / cs), r = Math.ceil(dd / cs), d2 = dd * dd;
    for (let j = gj - r; j <= gj + r; j++) {
      if (j < 0 || j >= GH) continue;
      for (let i = gi - r; i <= gi + r; i++) {
        if (i < 0 || i >= GW) continue;
        const c = grid[j * GW + i];
        if (!c) continue;
        for (let k = 0; k < c.length; k += 3) { if (c[k + 2] === id) continue; const dx = c[k] - x, dy = c[k + 1] - y; if (dx * dx + dy * dy < d2) return true; }
      }
    }
    return false;
  };
  const addPt = (x, y, id) => { const gi = Math.floor((x - bx0) / cs), gj = Math.floor((y - by0) / cs); if (gi < 0 || gj < 0 || gi >= GW || gj >= GH) return; const k = gj * GW + gi; (grid[k] || (grid[k] = [])).push(x, y, id); };
  const jit = o.jit ?? 0;
  const dirAt = (x, y) => dir(x, y) + (jit ? jit * (Math.sin(x * 0.031 + y * 0.017) + Math.sin(x * 0.013 - y * 0.027)) * 0.5 : 0);
  const trace = (sx, sy, id) => {
    const half = sgn => {
      const out = [];
      let x = sx, y = sy, a = dirAt(x, y), px = Math.cos(a) * sgn, py = Math.sin(a) * sgn, len = 0;
      for (let it = 0; it < 20000; it++) {
        const a1 = dirAt(x, y);
        let vx = Math.cos(a1), vy = Math.sin(a1);
        if (vx * px + vy * py < 0) { vx = -vx; vy = -vy; }
        const a2 = dirAt(x + vx * h * 0.5, y + vy * h * 0.5);
        let wx = Math.cos(a2), wy = Math.sin(a2);
        if (wx * vx + wy * vy < 0) { wx = -wx; wy = -wy; }
        const nx = x + wx * h, ny = y + wy * h;
        if (!reg.inside(nx, ny) || near(nx, ny, dtest, id)) break;
        if (len > 30 && Math.hypot(nx - sx, ny - sy) < h * 1.5) break;
        x = nx; y = ny; px = wx; py = wy; len += h; out.push([x, y]);
        if (len > maxLen * 0.5) break;
      }
      return out;
    };
    const f = half(1), b = half(-1);
    return [...b.reverse(), [sx, sy], ...f];
  };
  const queue = [];
  let qi = 0;
  const tryLine = (sx, sy) => {
    if (!reg.inside(sx, sy) || near(sx, sy, sp * 0.92, -1)) return;
    const id = lines.length, L = trace(sx, sy, id);
    if (L.length * h < minLen) return;
    lines.push(L);
    for (const [x, y] of L) addPt(x, y, id);
    for (let k = 0; k < L.length; k += 3) {
      const i0 = Math.max(0, k - 1), i1 = Math.min(L.length - 1, k + 1);
      let tx = L[i1][0] - L[i0][0], ty = L[i1][1] - L[i0][1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      queue.push([L[k][0] - ty * sp, L[k][1] + tx * sp], [L[k][0] + ty * sp, L[k][1] - tx * sp]);
    }
  };
  const seeds = [];
  for (let y = by0 + sp * 0.5; y < by1; y += sp * 2.2) for (let x = bx0 + sp * 0.5; x < bx1; x += sp * 2.2) seeds.push([x + (rnd() - 0.5) * sp, y + (rnd() - 0.5) * sp]);
  for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
  if (o.seedAt) seeds.unshift(...o.seedAt);
  for (const s of seeds) { tryLine(s[0], s[1]); while (qi < queue.length) { const q = queue[qi++]; tryLine(q[0], q[1]); } }

  // lines → cuts: width from the tone, broken into cut lengths
  const out = [], rv = o.reveal, kind = o.kind || 'v';
  for (const L of lines) {
    let cur = [], cw = [], acc = 0, target = seg[0] + rnd() * (seg[1] - seg[0]), skip = 0;
    const ph = rnd() * 100, wl = sp * (3 + rnd() * 4);
    const flush = () => {
      if (cur.length >= 3) {
        const s = mkCut(cur, cw, { kind, seed: rnd() * 1000, chip: o.chip ?? 0.16 });
        if (rv) {
          const a = cur[0], b = cur[cur.length - 1], ka = rv.key(a[0], a[1]), kb = rv.key(b[0], b[1]);
          if (kb < ka && !rv.keepDir) { s.p = Float32Array.from(cur.slice().reverse().flat()); s.w = Float32Array.from(cw.slice().reverse()); }
          const k0 = Math.min(ka, kb);
          s.t0 = rv.t0 + clamp(k0 + (rnd() - 0.5) * (rv.jit ?? 0.08)) * (rv.t1 - rv.t0);
          s.dur = Math.max(0.04, acc / (rv.speed ?? 900));
        }
        out.push(s);
      }
      cur = []; cw = []; acc = 0; target = seg[0] + rnd() * (seg[1] - seg[0]);
    };
    for (let i = 0; i < L.length; i++) {
      const [x, y] = L[i];
      if (skip > 0) { skip -= h; continue; }
      const t = tone(x, y), u = clamp((t - lo) / (hi - lo));
      const w = wmax * Math.pow(u, gam) * (1 + swell * (vn(i * h / wl + ph, 3) - 0.5) * 2);
      if (w < wmin) { flush(); continue; }
      cur.push([x, y]); cw.push(w);
      if (cur.length > 1) acc += h;
      if (acc > target) { flush(); skip = gap[0] + rnd() * (gap[1] - gap[0]); }
    }
    flush();
  }
  return out;
}

/**
 * Clears `reg` with overlapping gouge scoops along `dir` (U-gouge, `sp` apart, each `w` wide, a
 * little wider than the spacing so they merge). The ends of the scoops leave the ridges and
 * islands of wood a carver leaves in cleared ground: they catch a little ink in the print.
 */
export function scoops(reg, { sp = 14, w = null, dir = dirAngle(0), seg = null, gap = null, seed = 's', reveal = null, jit = 0.15, kind = 'u' } = {}) {
  return hatch(reg, { sp, dir, tone: () => 1, lo: 0, hi: 1, wmax: w ?? sp * 1.5, wmin: 0.5, seg: seg || [sp * 5, sp * 14], gap: gap || [0, sp * 0.12], kind, seed, reveal, jit, swell: 0.12, minLen: sp * 0.8, dtest: 0.55 });
}
