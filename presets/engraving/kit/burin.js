/**
 * engraving medium, the burin: lines cut into a copper plate, as geometry.
 *
 * An engraver models a form with lines alone. Each line is a groove pushed into the copper with
 * a lozenge-shaped burin: it enters as a hair, swells where the tool is pressed deeper and lifts
 * out to a point, so a line's width is its tone. Lines run along the form (round a shell, down a
 * feather's barbs, along a slope), a second set crosses the first in the half-shadows and a
 * third in the deepest darks, so the shadows turn to lozenges; soft passages (a stem, a cheek,
 * a mist) are laid in dots, larger and closer where the tone is darker. A contour is cut in a
 * few runs, heavier on the side turned from the light.
 *
 * This file builds those lines once, from shapes and tone fields:
 * - `Region`: a shape rasterised to a grid with its distance field (inside, outline, gradient).
 * - `TONE`: tone fields (x, y) → 0 (bare paper) … 1 (the deepest dark), lit from the upper left.
 * - `rule` (parallel lines, straight or bent), `flow` (evenly spaced lines along a direction
 *   field), `contour` (lines parallel to a shape's edge), `cross` (the engraver's two or three
 *   passes), `stipple`, `outline`, `stroke`: each returns a list of lines (or dots).
 * - `Plate`: the lines in the engraver's cutting order. Every group gets a time window; at time
 *   t the lines cut so far are drawn as filled ribbons onto a 2D context (finished runs of lines
 *   are cached as Path2D chunks), the ones being cut grow from their start.
 *
 * Coordinates are sheet pixels (the frame's pixels at rest); every function is pure, seeded
 * from string keys, so the same plate comes out of every render.
 */
import { random } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Smoothstep with edges: 0 below a, 1 above b. */
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A seeded generator (mulberry32) from any key. */
export function rng(key) {
  let s = Math.floor(random(`burin-${key}`, 0) * 4294967296) | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Integer hash → 0…1. */
export const ih = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise in 2D (smooth, 0…1). */
export function vn(x, y = 0, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = ih(i, j, s), b = ih(i + 1, j, s), c = ih(i, j + 1, s), d = ih(i + 1, j + 1, s);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}
const keyOf = k => { let h = 0; for (const ch of String(k)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761); return h >>> 0; };

// ---------------------------------------------------------------- polylines

/** Catmull-Rom through control points → a dense polyline, a point every ~`step` px. */
export function spline(cp, step = 4, closed = false) {
  if (cp.length < 3) return cp.map(q => q.slice());
  const P = closed ? [cp[cp.length - 1], ...cp, cp[0], cp[1]] : [cp[0], ...cp, cp[cp.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const k = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, e) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(cp[cp.length - 1].slice());
  return out;
}
/** Points on an ellipse (closed ring). */
export function ellipsePts(cx, cy, rx, ry = rx, rot = 0, n = 0, a0 = 0, a1 = TAU) {
  const k = n || Math.max(24, Math.ceil(Math.max(rx, ry) * 0.5)), c = Math.cos(rot), s = Math.sin(rot), full = Math.abs(a1 - a0 - TAU) < 1e-6;
  const out = [];
  for (let i = 0; i < (full ? k : k + 1); i++) { const a = a0 + ((a1 - a0) * i) / k, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + c * x - s * y, cy + s * x + c * y]); }
  return out;
}
/** A polyline resampled to points `step` px apart along its length. */
export function resample(pts, step = 2) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0].slice()];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    if (d < 1e-9) continue;
    let t0 = 0;
    while (acc + d * (1 - t0) >= step) { const t = t0 + (step - acc) / d; out.push([ax + (bx - ax) * t, ay + (by - ay) * t]); t0 = t; acc = 0; }
    acc += d * (1 - t0);
  }
  const last = pts[pts.length - 1], o = out[out.length - 1];
  if (Math.hypot(o[0] - last[0], o[1] - last[1]) > step * 0.3) out.push(last.slice());
  return out;
}
/** Bounding box [x0, y0, x1, y1] of rings (arrays of points). */
export function bbox(rings, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
/** Traces rings onto a 2D path (closed). */
export function tracePath(g, rings, close = true) {
  for (const r of rings) { r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); }
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

// ---------------------------------------------------------------- regions

// squared Euclidean distance transform in 1D (Felzenszwalb & Huttenlocher)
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

/**
 * A shape as a region: `rings` filled (nonzero, or 'evenodd' with `rule`), minus `holes`,
 * rasterised at `cell` px per cell. `inside(x, y)`, `d(x, y)` (distance to the edge inside, px),
 * `grad(x, y)` (its gradient, pointing inward), `box`, `deep` (the innermost point).
 * `draw(g)` may be given instead of rings (any 2D drawing in sheet px, white = inside).
 */
export class Region {
  constructor(rings, { cell = 2, pad = 6, holes = [], rule = 'nonzero', draw = null, box = null } = {}) {
    const bb = box || bbox(rings.length ? rings : [[[0, 0]]], pad);
    const c = cell, x0 = bb[0] - 2 * c, y0 = bb[1] - 2 * c;
    const nx = Math.ceil((bb[2] - bb[0]) / c) + 5, ny = Math.ceil((bb[3] - bb[1]) / c) + 5;
    const cv = mkCanvas(nx, ny), g = cv.getContext('2d', { willReadFrequently: true });
    g.setTransform(1 / c, 0, 0, 1 / c, -x0 / c, -y0 / c);
    g.fillStyle = '#fff';
    if (draw) draw(g);
    else { g.beginPath(); tracePath(g, rings); g.fill(rule); }
    if (holes.length) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); tracePath(g, holes); g.fill(); g.globalCompositeOperation = 'source-over'; }
    const px = g.getImageData(0, 0, nx, ny).data, M = new Uint8Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) M[i] = px[i * 4 + 3] > 127 && px[i * 4] > 127 ? 1 : 0;
    // distance from every inside cell to the nearest outside cell
    const n = Math.max(nx, ny), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), zz = new Float64Array(n + 1);
    const D = new Float32Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) D[i] = M[i] ? 1e20 : 0;
    for (let x = 0; x < nx; x++) { for (let y = 0; y < ny; y++) f[y] = D[y * nx + x]; edt1(f, ny, d, v, zz); for (let y = 0; y < ny; y++) D[y * nx + x] = d[y]; }
    for (let y = 0; y < ny; y++) { for (let x = 0; x < nx; x++) f[x] = D[y * nx + x]; edt1(f, nx, d, v, zz); for (let x = 0; x < nx; x++) D[y * nx + x] = d[x]; }
    let best = -1, bi = 0;
    for (let i = 0; i < nx * ny; i++) { const s = M[i] ? Math.max(0, Math.sqrt(D[i]) - 0.5) * c : 0; D[i] = s; if (s > best) { best = s; bi = i; } }
    Object.assign(this, { x0, y0, c, nx, ny, M, D, box: [bb[0], bb[1], bb[2], bb[3]], rings, max: best });
    this.deep = [x0 + (bi % nx) * c, y0 + Math.floor(bi / nx) * c];
  }
  inside(x, y) {
    const i = Math.round((x - this.x0) / this.c), j = Math.round((y - this.y0) / this.c);
    return i >= 0 && j >= 0 && i < this.nx && j < this.ny && this.M[j * this.nx + i] === 1;
  }
  d(x, y) {
    const fx = (x - this.x0) / this.c, fy = (y - this.y0) / this.c, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.ny - 1) return 0;
    const u = fx - i, w = fy - j, k = j * this.nx + i, D = this.D;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - w) + (D[k + this.nx] * (1 - u) + D[k + this.nx + 1] * u) * w;
  }
  grad(x, y) {
    const h = this.c;
    return [(this.d(x + h, y) - this.d(x - h, y)) / (2 * h), (this.d(x, y + h) - this.d(x, y - h)) / (2 * h)];
  }
}
/** A region from rings (or {draw}) — shorthand. */
export const region = (rings, opts) => new Region(rings, opts);

// ---------------------------------------------------------------- tone

const norm3 = v => { const l = Math.hypot(...v); return v.map(k => k / l); };
/** The light: from the upper left, a little in front. */
export const LIGHT = norm3([-0.55, -0.62, 0.56]);
const shade = (nx, ny, nz, { k = 1.05, amb = 0, rim = 0.3, L = LIGHT } = {}) => {
  const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
  // reflected light: the far rim of the shadow side lifts a little, as on any round thing
  const back = Math.max(0, -(nx * L[0] + ny * L[1])) * (1 - nz) * (1 - nz) * rim;
  return clamp(k * (1 - lam) - amb - back);
};
/**
 * Tone fields (x, y) → 0 … 1. `flat(v)`, `lin(x0, y0, x1, y1, t0, t1)`, `radial(cx, cy, r, t0, t1)`,
 * `sphere(cx, cy, r, o)`, `ellipsoid(cx, cy, rx, ry, rot, o)`, `cyl(ax, ay, bx, by, r, o)`,
 * `form(R, {radius, ...o})` (any region blown up like a cushion and lit), `hollow(R, {depth})`
 * (a region sunk like a bowl, shaded under the rim toward the light), and combinators
 * `add`, `max`, `min`, `scale(f, k, b)`, `mix(f, g, k)`, `noisy(f, amp, scale, seed)`.
 * Options o: k (contrast), amb (lift), rim (reflected light), L (light).
 */
export const TONE = {
  flat: v => () => v,
  lin: (x0, y0, x1, y1, t0 = 0, t1 = 1) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; return (x, y) => lerp(t0, t1, clamp(((x - x0) * dx + (y - y0) * dy) / l2)); },
  radial: (cx, cy, r, t0 = 0, t1 = 1) => (x, y) => lerp(t0, t1, clamp(Math.hypot(x - cx, y - cy) / r)),
  sphere: (cx, cy, r, o) => (x, y) => { const nx = (x - cx) / r, ny = (y - cy) / r, d2 = nx * nx + ny * ny; return d2 >= 1 ? 0.9 : shade(nx, ny, Math.sqrt(1 - d2), o); },
  ellipsoid: (cx, cy, rx, ry, rot = 0, o) => { const c = Math.cos(-rot), s = Math.sin(-rot); return (x, y) => { const dx = x - cx, dy = y - cy, u = (dx * c - dy * s) / rx, v = (dx * s + dy * c) / ry, d2 = u * u + v * v; if (d2 >= 1) return 0.9; const nz = Math.sqrt(1 - d2), cr = Math.cos(rot), sr = Math.sin(rot); return shade(u * cr - v * sr, u * sr + v * cr, nz, o); }; },
  cyl: (ax, ay, bx, by, r, o) => { const l = Math.hypot(bx - ax, by - ay) || 1, vx = -(by - ay) / l, vy = (bx - ax) / l; return (x, y) => { const n = clamp(((x - ax) * vx + (y - ay) * vy) / r, -1, 1); return shade(vx * n, vy * n, Math.sqrt(1 - n * n), o); }; },
  form: (R, { radius = null, ...o } = {}) => {
    const rad = radius || R.max || 1;
    return (x, y) => {
      const d = R.d(x, y); if (d <= 0) return 0.9;
      const u = Math.min(1, d / rad), slope = u < 1 ? (1 - u) / Math.sqrt(Math.max(1e-4, 1 - (1 - u) * (1 - u))) : 0;
      const [gx, gy] = R.grad(x, y), gl = Math.hypot(gx, gy) || 1;
      // the cushion's surface rises from the edge: its normal leans outward by the slope
      const nx = -gx / gl * slope, ny = -gy / gl * slope, l = Math.hypot(nx, ny, 1);
      return shade(nx / l, ny / l, 1 / l, o);
    };
  },
  // a hollow (a chamber, a bowl seen from above): the rim toward the light shades the floor
  // under it for `depth` px; `ao` darkens it a little all round the edge; `base` its floor
  hollow: (R, { depth = 20, k = 0.8, ao = 0.18, base = 0.1, L = LIGHT } = {}) => {
    const l = Math.hypot(L[0], L[1]) || 1, dx = L[0] / l, dy = L[1] / l, h = Math.max(0.6, R.c * 0.7), aoR = depth * 0.5;
    return (x, y) => {
      if (!R.inside(x, y)) return 0.9;
      let s = h; while (s < depth && R.inside(x + dx * s, y + dy * s)) s += h;
      return clamp(base + k * (1 - smooth(0, depth, s)) + ao * (1 - smooth(0, aoR, R.d(x, y))));
    };
  },
  add: (...fs) => (x, y) => clamp(fs.reduce((s, f) => s + (typeof f === 'number' ? f : f(x, y)), 0)),
  max: (...fs) => (x, y) => Math.max(...fs.map(f => (typeof f === 'number' ? f : f(x, y)))),
  min: (...fs) => (x, y) => Math.min(...fs.map(f => (typeof f === 'number' ? f : f(x, y)))),
  scale: (f, k, b = 0) => (x, y) => clamp(f(x, y) * k + b),
  mix: (f, g, k) => (x, y) => lerp(f(x, y), g(x, y), typeof k === 'function' ? k(x, y) : k),
  noisy: (f, amp = 0.1, scale = 0.02, seed = 1) => (x, y) => clamp(f(x, y) + (vn(x * scale, y * scale, seed) - 0.5) * 2 * amp),
};
const toneOf = t => (typeof t === 'function' ? t : () => t);

/** Direction fields (x, y) → angle. `angle(a)`, `radial(cx, cy)`, `ring(cx, cy)`, `contour(R)`, `slope(R)`. */
export const FIELD = {
  angle: a => () => a,
  radial: (cx, cy) => (x, y) => Math.atan2(y - cy, x - cx),
  ring: (cx, cy) => (x, y) => Math.atan2(y - cy, x - cx) + Math.PI / 2,
  // along the region's edge (iso-distance), and across it (down its slope)
  contour: R => (x, y) => { const [gx, gy] = R.grad(x, y); return Math.atan2(gx, -gy); },
  slope: R => (x, y) => { const [gx, gy] = R.grad(x, y); return Math.atan2(gy, gx); },
};

// ---------------------------------------------------------------- lines

/** A line from points and half-widths: arrays → typed arrays with normals and arc length. */
export function mkLine(pts, hw) {
  const n = pts.length, p = new Float32Array(n * 2), w = new Float32Array(n), cum = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
  let len = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]; p[2 * i] = x; p[2 * i + 1] = y; w[i] = hw[i];
    if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    cum[i] = len;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / l; ny[i] = dx / l;
  }
  return { p, w, n, len, cum, nx, ny, bb: [x0, y0, x1, y1], s0: 0, s1: 0 };
}
/** A dot (stipple): an ellipse rx × ry turned by a. */
export const mkDot = (x, y, rx, ry = rx, a = 0) => ({ dot: true, x, y, rx, ry, a, len: (rx + ry) * 2, bb: [x - rx, y - rx, x + rx, y + rx], s0: 0, s1: 0 });

/**
 * Splits sampled points with full widths `ws` (0 = no line) into runs, tapers each run into a
 * point at both ends (over `taper` px, never more than a third of the run), adds the burin's
 * swell (`swell`: 0 none … 1 strong) and pushes them onto `out`.
 */
export function runsOf(pts, ws, out, { minW = 0.12, taper = 8, swell = 0.2, minLen = 2 } = {}) {
  let a = -1;
  const flush = b => {
    if (a < 0 || b - a < 2) { a = -1; return; }
    const P = pts.slice(a, b), W = Array.prototype.slice.call(ws, a, b);
    // Two samples would both taper to zero. Retain the little lozenge cut
    // where a hatch touches a contour, with the widest part just off centre.
    if (P.length === 2 && taper > 0) {
      P.splice(1, 0, [lerp(P[0][0], P[1][0], 0.56), lerp(P[0][1], P[1][1], 0.56)]);
      W.splice(1, 0, (W[0] + W[1]) * 0.5);
    }
    let L = 0; const cum = [0];
    for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); cum.push(L); }
    if (L < minLen) { a = -1; return; }
    const tp = Math.min(taper, L / 3);
    const hw = W.map((w, i) => {
      // The point enters slowly. Where the cutter lifts, the groove closes
      // over a shorter distance. Ease local changes of pressure in the steel.
      const e = Math.min(cum[i] * 0.9, (L - cum[i]) * 1.3);
      let k = e < tp ? Math.pow(e / tp, 0.73) : 1;
      if (i > 0 && i < W.length - 1) w += 0.14 * (W[i - 1] + W[i + 1] - 2 * w);
      k *= 1 - swell + swell * Math.pow(Math.sin((Math.PI * cum[i]) / L), 0.6);
      return (w * k) / 2;
    });
    out.push(mkLine(P, hw));
    a = -1;
  };
  for (let i = 0; i < pts.length; i++) {
    if (ws[i] > minW) { if (a < 0) a = i; } else flush(i);
  }
  flush(pts.length);
  return out;
}

/** Width of a line at tone t: none at or below thr, from wMin to wMax above it, eased in. */
export function widthAt(t, { thr = 0.06, wMin = 0.3, wMax = 1.8, gamma = 1 } = {}) {
  if (!(t > thr)) return 0;
  const v = clamp((t - thr) / (1 - thr));
  return (wMin + (wMax - wMin) * Math.pow(v, gamma)) * smooth(0, 0.12, v);
}

/**
 * Parallel lines across region R at `angle`, `spacing` px apart, their width following `tone`.
 * `bend(u, o)` offsets a line across its direction (u along it, o across, from the region's
 * centre or `at`) so the lines wrap round a form; `wobble` (px) lets the hand show; `keep(x, y)`
 * may veto points (a gap for type). Returns lines.
 */
export function rule(R, { angle = 0, spacing = 5, tone = 0.5, thr = 0.06, wMin = 0.3, wMax = 1.8, gamma = 1, step = 2, taper = 8, swell = 0.2, jitter = 0.1, wobble = 0.25, bend = null, at = null, keep = null, seed = 'rule', minLen = 3 } = {}) {
  const tf = toneOf(tone), c = Math.cos(angle), s = Math.sin(angle), [x0, y0, x1, y1] = R.box;
  const O = at || [(x0 + x1) / 2, (y0 + y1) / 2], r = rng(seed), sk = keyOf(seed) % 997;
  let u0 = Infinity, u1 = -Infinity, o0 = Infinity, o1 = -Infinity;
  for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    const u = (px - O[0]) * c + (py - O[1]) * s, o = -(px - O[0]) * s + (py - O[1]) * c;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); o0 = Math.min(o0, o); o1 = Math.max(o1, o);
  }
  const pad = bend ? (o1 - o0) * 0.6 : spacing;
  const out = [];
  let k = 0;
  for (let o = o0 - pad + spacing * r(); o <= o1 + pad; o += spacing * (1 + (r() - 0.5) * jitter), k++) {
    const pts = [], ws = [];
    for (let u = u0 - step; u <= u1 + step; u += step) {
      const off = o + (bend ? bend(u, o) : 0) + (vn(u * 0.018, k * 3.7, sk) - 0.5) * 2 * wobble;
      const x = O[0] + c * u - s * off, y = O[1] + s * u + c * off;
      const ok = R.inside(x, y) && (!keep || keep(x, y));
      pts.push([x, y]); ws.push(ok ? widthAt(tf(x, y), { thr, wMin, wMax, gamma }) : 0);
    }
    runsOf(pts, ws, out, { taper, swell, minLen });
  }
  return out;
}

/**
 * Evenly spaced lines along a direction field (angle = field(x, y)) inside R: streamlines started
 * from seeds and from points `spacing` beside every line already laid, stopped where they come
 * closer than `dtest`·spacing to another line or turn too sharply. Their width follows `tone`.
 */
export function flow(R, field, { spacing = 5, tone = 0.5, thr = 0.06, wMin = 0.3, wMax = 1.8, gamma = 1, step = null, taper = 8, swell = 0.15, dtest = 0.6, dsep = 1, seeds = null, keep = null, minLen = null, maxLen = 1e5, maxTurn = 0.5, seed = 'flow', wobble = 0.2 } = {}) {
  const tf = toneOf(tone), h = step || Math.max(1, spacing * 0.4), cs = spacing, sk = keyOf(seed) % 991;
  const [bx0, by0, bx1, by1] = R.box, gx = Math.ceil((bx1 - bx0) / cs) + 3, gy = Math.ceil((by1 - by0) / cs) + 3;
  const grid = new Map();
  const cell = (x, y) => (Math.floor((y - by0) / cs) + 1) * gx + Math.floor((x - bx0) / cs) + 1;
  const near = (x, y, d, id) => {
    const ci = Math.floor((x - bx0) / cs) + 1, cj = Math.floor((y - by0) / cs) + 1, d2 = d * d, rr = Math.ceil(d / cs);
    for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
      const L = grid.get(j * gx + i); if (!L) continue;
      for (let k = 0; k < L.length; k += 3) if (L[k + 2] !== id && (L[k] - x) ** 2 + (L[k + 1] - y) ** 2 < d2) return true;
    }
    return false;
  };
  const ok = (x, y) => R.inside(x, y) && (!keep || keep(x, y));
  const dir = (x, y, px, py) => { const a = field(x, y); let dx = Math.cos(a), dy = Math.sin(a); if (dx * px + dy * py < 0) { dx = -dx; dy = -dy; } return [dx, dy]; };
  const trace = (x, y, sx, sy, id) => {
    const pts = []; let px = sx, py = sy, L = 0;
    for (let n = 0; n < maxLen / h; n++) {
      const [dx, dy] = dir(x, y, px, py), [mx, my] = dir(x + (dx * h) / 2, y + (dy * h) / 2, dx, dy);
      if (dx * px + dy * py < Math.cos(maxTurn) && n) break;
      const nx = x + mx * h, ny = y + my * h;
      if (!ok(nx, ny) || near(nx, ny, cs * dtest, id)) break;
      pts.push([nx, ny]); x = nx; y = ny; px = mx; py = my; L += h;
    }
    return pts;
  };
  const lines = [], out = [], queue = [];
  const start = seeds ? seeds.slice() : [R.deep];
  let id = 0, guard = 0;
  const tryLine = (x, y) => {
    if (!ok(x, y) || near(x, y, cs * dsep * 0.98, -1)) return false;
    const a = field(x, y), dx = Math.cos(a), dy = Math.sin(a);
    const fw = trace(x, y, dx, dy, id), bw = trace(x, y, -dx, -dy, id);
    const pts = [...bw.reverse(), [x, y], ...fw];
    if (pts.length < 3 || (pts.length - 1) * h < (minLen ?? cs * 1.5)) return false;
    for (const [px, py] of pts) { const c = cell(px, py); let L = grid.get(c); if (!L) grid.set(c, (L = [])); L.push(px, py, id); }
    lines.push(pts); id++;
    // seeds beside this line, on both sides, every few points
    for (let i = 0; i < pts.length; i += 3) {
      const a0 = pts[Math.max(0, i - 1)], a1 = pts[Math.min(pts.length - 1, i + 1)], tx = a1[0] - a0[0], ty = a1[1] - a0[1], l = Math.hypot(tx, ty) || 1;
      queue.push([pts[i][0] - (ty / l) * cs * dsep, pts[i][1] + (tx / l) * cs * dsep], [pts[i][0] + (ty / l) * cs * dsep, pts[i][1] - (tx / l) * cs * dsep]);
    }
    return true;
  };
  for (const s of start) tryLine(s[0], s[1]);
  for (let qi = 0; qi < queue.length && guard++ < 400000; qi++) tryLine(queue[qi][0], queue[qi][1]);
  for (const [k, pts] of lines.entries()) {
    const P = pts.map(([x, y], i) => { const wb = (vn(i * 0.05, k * 2.3, sk) - 0.5) * 2 * wobble; return [x, y + wb]; });
    runsOf(P, P.map(([x, y]) => widthAt(tf(x, y), { thr, wMin, wMax, gamma })), out, { taper, swell, minLen: 3 });
  }
  return out;
}

/** Lines parallel to region R's edge (contour hatching), `spacing` apart, width by tone. */
export function contour(R, o = {}) {
  const sp = o.spacing || 5;
  // seed near the rim so the first line hugs the outline and the rest step inward
  const seeds = [];
  const rg = (R.rings && R.rings[0]) || null;
  if (rg) { const P = resample(rg, sp * 6); for (const [x, y] of P) { const [gx, gy] = R.grad(x, y), l = Math.hypot(gx, gy) || 1; seeds.push([x + (gx / l) * sp * 0.6, y + (gy / l) * sp * 0.6]); } }
  seeds.push(R.deep);
  return flow(R, FIELD.contour(R), { seeds, maxTurn: 0.7, ...o });
}

/**
 * The engraver's passes over a form: a first set of lines where the tone asks for any, a second
 * crossing it (turned by `cross`) from tone `t2`, a third (turned by `third`) from `t3`. Each set
 * is thinner than the one before. `kind` 'rule' or a direction field for the first set (flow).
 * Returns {a, b, c} (three lists) so a film can cut them one after another.
 */
export function cross(R, { kind = 'rule', angle = -0.6, cross: ca = 1.05, third = -0.55, t2 = 0.45, t3 = 0.74, spacing = 5, wMax = 1.8, seed = 'x', ...o } = {}) {
  const base = { spacing, wMax, ...o };
  const a = typeof kind === 'function' ? flow(R, kind, { ...base, seed: `${seed}a` }) : rule(R, { ...base, angle, seed: `${seed}a` });
  const b = t2 < 1 ? rule(R, { ...base, angle: angle + ca, spacing: spacing * 1.12, thr: t2, wMax: wMax * 0.72, wMin: 0.25, seed: `${seed}b`, bend: null }) : [];
  const c = t3 < 1 ? rule(R, { ...base, angle: angle + third, spacing: spacing * 1.25, thr: t3, wMax: wMax * 0.55, wMin: 0.22, seed: `${seed}c`, bend: null }) : [];
  return { a, b, c };
}

/**
 * Stipple: dots inside R on a jittered grid `spacing` apart, kept with a likelihood that grows
 * with the tone, larger where it is darker (`r` [min, max] radius px). `elong` stretches them
 * along `field` into short flicks (the engraver's dot-and-lozenge).
 */
export function stipple(R, { spacing = 4, tone = 0.5, thr = 0.08, r = [0.35, 1.0], gamma = 1, elong = 1, field = null, keep = null, seed = 'dots' } = {}) {
  const tf = toneOf(tone), rr = rng(seed), [x0, y0, x1, y1] = R.box, out = [];
  for (let y = y0; y <= y1; y += spacing * 0.866) {
    const odd = Math.round((y - y0) / (spacing * 0.866)) % 2;
    for (let x = x0 + (odd ? spacing / 2 : 0); x <= x1; x += spacing) {
      const px = x + (rr() - 0.5) * spacing * 0.8, py = y + (rr() - 0.5) * spacing * 0.8, ch = rr(), rs = rr();
      if (!R.inside(px, py) || (keep && !keep(px, py))) continue;
      const t = tf(px, py); if (!(t > thr)) continue;
      const v = Math.pow(clamp((t - thr) / (1 - thr)), gamma);
      if (ch > 0.25 + 0.75 * v) continue;
      const rad = lerp(r[0], r[1], v) * (0.8 + 0.4 * rs);
      out.push(mkDot(px, py, rad * elong, rad, field ? field(px, py) : rs * Math.PI));
    }
  }
  return out;
}

/**
 * A contour cut with the burin: `w` px wide, heavier on the side turned from the light (`vary`),
 * cut in runs of about `run` px that thin where the next one takes over; open lines taper.
 */
export function outline(pts, { w = 1.4, closed = true, vary = 0.7, run = 120, pinch = 0.45, taper = 10, step = 2, light = [-0.62, -0.78], seed = 'line', keep = null, w0 = 1, w1 = 1 } = {}) {
  const P = resample(closed ? [...pts, pts[0]] : pts, step), n = P.length;
  if (n < 2) return [];
  let area = 0; if (closed) for (let i = 0; i < n - 1; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
  const sg = area > 0 ? 1 : -1, sk = keyOf(seed) % 983;
  const ws = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let k = w * lerp(w0, w1, i / (n - 1));
    if (closed) {
      // outward normal (screen y down): (dy, -dx)·sg; heavier where it faces away from the light
      const ox = (dy / l) * sg, oy = (-dx / l) * sg, f = -(ox * light[0] + oy * light[1]);
      k *= 1 - vary * 0.5 + vary * clamp(f * 0.5 + 0.5);
      const ph = (i * step) / run + vn((i * step) / run, 1, sk) * 0.8;
      k *= 1 - pinch + pinch * Math.pow(Math.abs(Math.sin(Math.PI * ph)), 0.5);
    }
    k *= 0.88 + 0.24 * vn(i * step * 0.04, 2, sk);
    if (keep && !keep(p[0], p[1])) k = 0;
    return k;
  });
  return runsOf(P, ws, [], { taper: closed ? 2 : taper, swell: closed ? 0 : 0.25, minLen: 2 });
}
/** A single tapered line through points: width from w·w0 to w·w1 along it (a vein, a hair, a stem). */
export const stroke = (pts, { w = 1.2, w0 = 1, w1 = 0.3, taper = 6, step = 2, swell = 0.3 } = {}) => {
  const P = resample(pts, step), n = P.length;
  return runsOf(P, P.map((_, i) => w * lerp(w0, w1, i / Math.max(1, n - 1))), [], { taper, swell, minLen: 1 });
};
/** Cuts lines where keep(x, y) is false (and re-tapers the pieces). */
export function clipLines(lines, keep, { taper = 4 } = {}) {
  const out = [];
  for (const L of lines) {
    if (L.dot) { if (keep(L.x, L.y)) out.push(L); continue; }
    const pts = [], ws = [];
    for (let i = 0; i < L.n; i++) { const x = L.p[2 * i], y = L.p[2 * i + 1]; pts.push([x, y]); ws.push(keep(x, y) ? L.w[i] * 2 : 0); }
    runsOf(pts, ws, out, { taper, swell: 0, minLen: 1.5, minW: 0.02 });
  }
  return out;
}

// ---------------------------------------------------------------- the plate

/** Adds line L to path g, cut up to arc length `upto` (the whole line when omitted). */
function ribbon(g, L, upto = Infinity) {
  if (L.dot) { const { x, y, rx, ry, a } = L; g.moveTo(x + rx * Math.cos(a), y + rx * Math.sin(a)); g.ellipse(x, y, rx, ry, a, 0, TAU); return null; }
  const { p, w, n, cum, nx, ny } = L;
  let m = n - 1, ex = 0, ey = 0, ew = 0, part = false;
  if (upto < L.len) {
    m = 0; while (m < n - 1 && cum[m + 1] <= upto) m++;
    if (m >= n - 1) m = n - 1; else { const f = (upto - cum[m]) / Math.max(1e-6, cum[m + 1] - cum[m]); ex = p[2 * m] + (p[2 * m + 2] - p[2 * m]) * f; ey = p[2 * m + 1] + (p[2 * m + 3] - p[2 * m + 1]) * f; ew = w[m] + (w[m + 1] - w[m]) * f; part = true; }
  }
  g.moveTo(p[0] + nx[0] * w[0], p[1] + ny[0] * w[0]);
  for (let i = 1; i <= m; i++) g.lineTo(p[2 * i] + nx[i] * w[i], p[2 * i + 1] + ny[i] * w[i]);
  if (part) { g.lineTo(ex + nx[m] * ew, ey + ny[m] * ew); g.lineTo(ex - nx[m] * ew, ey - ny[m] * ew); }
  for (let i = m; i >= 0; i--) g.lineTo(p[2 * i] - nx[i] * w[i], p[2 * i + 1] - ny[i] * w[i]);
  g.closePath();
  return part ? [ex, ey, ew] : null;
}

/**
 * The plate: groups of lines in cutting order. `add(name, lines, {ink})` (ink 0 = black, 1 =
 * the accent ink), `cut(name, t0, t1, {order, conc})` gives each line its moment (order 'as'
 * added, 'x', '-x', 'y', '-y', [cx, cy] outward from a point, or a function of the line), `at(name,
 * t)` shows a group whole from t. `draw(g, t, {only, skip, tips})` fills the lines cut by t.
 */
export class Plate {
  constructor() { this.groups = []; this.by = new Map(); }
  add(name, lines, { ink = 0 } = {}) {
    let G = this.by.get(name);
    if (!G) { G = { name, lines: [], ink, t0: 0, t1: 0, chunks: null, all: null }; this.groups.push(G); this.by.set(name, G); }
    for (const L of lines) G.lines.push(L);
    G.chunks = null; G.all = null;
    return this;
  }
  has(name) { return this.by.has(name); }
  cut(name, t0, t1, { order = 'as', conc = 10, minDur = 0.05 } = {}) {
    const G = this.by.get(name); if (!G) return this;
    const mid = L => (L.dot ? [L.x, L.y] : [(L.bb[0] + L.bb[2]) / 2, (L.bb[1] + L.bb[3]) / 2]);
    const keyF = order === 'x' ? L => mid(L)[0] : order === '-x' ? L => -mid(L)[0] : order === 'y' ? L => mid(L)[1] : order === '-y' ? L => -mid(L)[1]
      : Array.isArray(order) ? L => { const [x, y] = mid(L); return Math.hypot(x - order[0], y - order[1]); } : typeof order === 'function' ? order : null;
    const list = keyF ? G.lines.map((L, i) => [keyF(L), i, L]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(e => e[2]) : G.lines.slice();
    const tot = list.reduce((s, L) => s + L.len, 0) || 1, T = Math.max(0.01, t1 - t0);
    let acc = 0;
    for (const L of list) {
      const d = Math.min(T, Math.max(minDur, (L.len / tot) * T * conc));
      const st = t0 + (acc / tot) * Math.max(0, T - d);
      L.s0 = st; L.s1 = Math.min(t1, st + d); if (L.s1 - L.s0 < minDur * 0.5) L.s0 = L.s1 - minDur * 0.5;
      acc += L.len;
    }
    G.t0 = t0; G.t1 = t1; G.chunks = null; G.all = null;
    return this;
  }
  at(name, t = -1) { const G = this.by.get(name); if (!G) return this; for (const L of G.lines) { L.s0 = t - 1e-3; L.s1 = t; } G.t0 = t - 1e-3; G.t1 = t; G.chunks = null; G.all = null; return this; }
  span(name) { const G = this.by.get(name); return G ? [G.t0, G.t1] : [0, 0]; }
  build(G) {
    const S = G.lines.slice().sort((a, b) => a.s1 - b.s1);
    G.sorted = S; G.chunks = [];
    for (let a = 0; a < S.length; a += 64) { const b = Math.min(S.length, a + 64); G.chunks.push({ a, b, end: S[b - 1].s1, path: null }); }
    G.maxDur = S.reduce((m, L) => Math.max(m, L.s1 - L.s0), 0);
  }
  draw(g, time, { only = null, skip = null, tips = null } = {}) {
    for (const G of this.groups) {
      if ((only && !only.includes(G.name)) || (skip && skip.includes(G.name)) || !G.lines.length) continue;
      if (time < G.t0) continue;
      if (!G.chunks) this.build(G);
      g.fillStyle = G.ink ? '#00ff00' : '#ff0000';
      if (time >= G.t1) {
        if (!G.all) { G.all = new Path2D(); for (const L of G.lines) ribbon(G.all, L); }
        g.fill(G.all); continue;
      }
      let k = 0;
      for (; k < G.chunks.length; k++) {
        const C = G.chunks[k]; if (C.end > time) break;
        if (!C.path) { C.path = new Path2D(); for (let i = C.a; i < C.b; i++) ribbon(C.path, G.sorted[i]); }
        g.fill(C.path);
      }
      if (k < G.chunks.length) {
        const live = new Path2D();
        for (let i = G.chunks[k].a; i < G.sorted.length; i++) {
          const L = G.sorted[i]; if (L.s0 >= time) continue;
          const tip = ribbon(live, L, L.s1 <= time ? Infinity : (L.len * (time - L.s0)) / Math.max(1e-6, L.s1 - L.s0));
          if (tip && tips) tips.push(tip);
        }
        g.fill(live);
      }
    }
  }
}
