/**
 * iso-infographic: the medium. A true isometric projection (the three axes 120° apart, the ground
 * axes at 30° to the horizontal, no perspective), drawn flat in Canvas 2D: every face of a solid
 * gets one of three tones of its colour (top light, left face mid, right face dark) from one light
 * at the upper left, there are no outlines and no gradients, and flat shadows fall to the right on
 * the ground. Things are queued with their world boxes and drawn back to front by a depth sort that
 * compares the boxes, so a town of a few hundred pieces stays in order while the camera moves.
 *
 * World: metres. x runs to the lower right of the frame, y to the lower left, z up. A camera
 * `{x, y, z, k}` puts the world point (x, y, z) at the anchor of the frame (its centre unless
 * `at` says otherwise), `k` pixels to the metre.
 */

export const C30 = Math.cos(Math.PI / 6);
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0→1 between two values, clamped. */
export const seg = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
export const inOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
/** Overshooting 0→1 (a solid landing). */
export const back = (t, s = 1.6) => { t = clamp(t) - 1; return 1 + t * t * ((s + 1) * t + s); };
/** Stable hash of a number to [0, 1). */
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const hash2 = (a, b) => hash(a * 57.31 + b * 113.17);

// ---------------------------------------------------------------- colour

const RGB = new Map();
export function rgb(c) {
  if (typeof c !== 'string') return c;
  let v = RGB.get(c);
  if (!v) {
    let h = c.replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    RGB.set(c, v);
  }
  return v;
}
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const css = (r, a = 1) => a >= 1 ? `rgb(${r[0] | 0},${r[1] | 0},${r[2] | 0})` : `rgba(${r[0] | 0},${r[1] | 0},${r[2] | 0},${+a.toFixed(3)})`;
export const hex = r => '#' + rgb(r).map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');

/** The light and the two ends of every colour's tone ladder. */
export const LIGHT = (() => { const l = [-0.45, 0.45, 0.85], n = Math.hypot(...l); return l.map(v => v / n); })();
const WARM = '#fffaf0';   // where tops lighten to
const COOL = '#1c2638';   // where the shaded side darkens to
const B_TOP = LIGHT[2], B_LEFT = LIGHT[1], B_RIGHT = LIGHT[0]; // brightness of the top, left (+y) and right (+x) faces

/**
 * The three tones of a colour: the top (lit), the left face (the colour itself) and the right face
 * (in shade, cooler). `lift` and `drop` set how far they move from the colour.
 */
const TONES = new Map();
export function tones(c, lift = .36, drop = .3) {
  const key = `${c}|${lift}|${drop}`;
  let t = TONES.get(key);
  if (!t) {
    const base = rgb(c);
    t = { top: mix(base, WARM, lift), left: base, right: mix(base, COOL, drop), c };
    TONES.set(key, t);
  }
  return t;
}

/** The tone of a face with the outward normal n, for colour c: interpolated along the ladder. */
export function toneOf(c, n) {
  const t = tones(c);
  const b = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
  if (b >= B_TOP) return mix(t.top, WARM, clamp((b - B_TOP) * 1.5) * .3);
  if (b >= B_LEFT) return mix(t.left, t.top, (b - B_LEFT) / (B_TOP - B_LEFT));
  if (b >= B_RIGHT) return mix(t.right, t.left, (b - B_RIGHT) / (B_LEFT - B_RIGHT));
  return t.right;
}

// ---------------------------------------------------------------- the engine

export class Iso {
  /** One per canvas. `g` is its 2D context. */
  constructor(g, width, height) {
    this.g = g; this.W = width; this.H = height;
    this.cam = { x: 0, y: 0, z: 0, k: 10 };
    this.ax = width / 2; this.ay = height / 2;
    this.items = []; this.seq = 0;
    this.dim = 0; this.dimTo = rgb('#e3e8eb');
    this.ground = rgb('#e6ebee');
    this.shadow = { len: .55, color: [44, 62, 86], alpha: .13 };
  }

  /** Sets the camera. `at` is the frame point the camera's world point lands on (pixels). */
  camera(cam, at = null) {
    this.cam = { x: cam.x || 0, y: cam.y || 0, z: cam.z || 0, k: cam.k || 10 };
    this.ax = at ? at[0] : this.W / 2; this.ay = at ? at[1] : this.H / 2;
    return this;
  }

  /** World → frame pixels. */
  P(x, y, z = 0) {
    const c = this.cam, X = x - c.x, Y = y - c.y;
    return [this.ax + (X - Y) * C30 * c.k, this.ay + ((X + Y) * .5 - (z - c.z)) * c.k];
  }
  /** Frame pixels → the world point on the plane at height z. */
  unP(sx, sy, z = 0) {
    const c = this.cam, u = (sx - this.ax) / (C30 * c.k), v = (sy - this.ay) / c.k + (z - c.z);
    return [c.x + v + u / 2, c.y + v - u / 2];
  }
  /** Pixels per metre. */
  get k() { return this.cam.k; }

  // ---------------------------------------------------------------- colour with focus

  /** The colour as drawn: pulled toward the pale ground while the item is dimmed (focus + context). */
  paint(c, a = 1) {
    let r = rgb(c);
    if (this.dim > 0) {
      // grey of the same lightness, pulled toward the pale ground
      const l = r[0] * .3 + r[1] * .55 + r[2] * .15;
      r = mix(r, mix([l, l, l], this.dimTo, .62), this.dim);
    }
    return css(r, a);
  }

  // ---------------------------------------------------------------- the queue

  /**
   * Queues a solid: `b` is its world box [x0, y0, z0, x1, y1, z1], `draw(g, iso)` paints it.
   * `layer` 0 is the ground under everything (drawn in order), 1 the sorted world, 2 on top.
   */
  add(b, draw, { layer = 1, dim = this.dim } = {}) {
    const [x0, y0, z0, x1, y1, z1] = b;
    const c = this.cam, k = c.k;
    // the frame box of the world box (the projection of its eight corners)
    const sx0 = this.ax + ((x0 - c.x) - (y1 - c.y)) * C30 * k, sx1 = this.ax + ((x1 - c.x) - (y0 - c.y)) * C30 * k;
    const sy0 = this.ay + (((x0 - c.x) + (y0 - c.y)) * .5 - (z1 - c.z)) * k, sy1 = this.ay + (((x1 - c.x) + (y1 - c.y)) * .5 - (z0 - c.z)) * k;
    if (layer === 1 && (sx1 < -40 || sx0 > this.W + 40 || sy1 < -40 || sy0 > this.H + 40)) return;
    this.items.push({ b, draw, layer, dim, sx0, sx1, sy0, sy1, s: this.seq++ });
  }

  /** Draws everything queued, back to front, and empties the queue. */
  flush() {
    const items = this.items; this.items = [];
    const by = [[], [], []];
    for (const it of items) by[it.layer].push(it);
    const order = [...by[0], ...sortSolids(by[1]), ...by[2]];
    const g = this.g, dim0 = this.dim;
    for (const it of order) { this.dim = it.dim; g.save(); it.draw(g, this); g.restore(); }
    this.dim = dim0;
  }

  // ---------------------------------------------------------------- drawing now (inside draw)

  /** Fills a polygon of frame points in colour c (and strokes it in the same colour, so the faces of one solid meet without a seam). */
  poly(pts, c, a = 1, seam = .9) {
    const g = this.g;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = this.paint(c, a); g.fill();
    if (seam > 0 && a >= 1) { g.lineJoin = 'round'; g.lineWidth = seam; g.strokeStyle = g.fillStyle; g.stroke(); }
  }
  /** A polygon of world points, filled flat. */
  face(pts3, c, a = 1, seam = .9) { this.poly(pts3.map(p => this.P(p[0], p[1], p[2])), c, a, seam); }
  /** A polygon of world points, shaded by its normal (skipped when it faces away, unless `both`). */
  shaded(pts3, c, { both = false, a = 1, seam = .9 } = {}) {
    const n = normal(pts3);
    if (n[0] + n[1] + n[2] <= 1e-6) { if (!both) return false; n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
    this.face(pts3, toneOf(c, n), a, seam);
    return true;
  }
  /** A line of world points. */
  line(pts3, c, w = 1.5, { a = 1, dash = null, cap = 'round', offset = 0 } = {}) {
    const g = this.g;
    g.beginPath();
    pts3.forEach((p, i) => { const s = this.P(p[0], p[1], p[2]); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); });
    g.strokeStyle = this.paint(c, a); g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round';
    if (dash) { g.setLineDash(dash); g.lineDashOffset = offset; }
    g.stroke();
    if (dash) g.setLineDash([]);
  }
  /** A flat ellipse on the ground plane (a circle of radius r metres at height z). */
  disc(x, y, z, r, c, a = 1) {
    const g = this.g, [sx, sy] = this.P(x, y, z), k = this.cam.k;
    g.beginPath(); g.ellipse(sx, sy, r * k * C30 * Math.SQRT2, r * k * .5 * Math.SQRT2, 0, 0, TAU);
    g.fillStyle = this.paint(c, a); g.fill();
  }

  /**
   * A box from (x0, y0, z0) to (x1, y1, z1) in colour c: its top, left (+y) and right (+x) faces.
   * Options: `top`, `left`, `right` replace a face's colour (a tone list or a colour), `edge` draws
   * the light edge along the front of the top and down the near corner.
   */
  box(x0, y0, z0, x1, y1, z1, c, o = {}) {
    if (z1 - z0 <= 1e-4 && o.flat !== true) z1 = z0 + 1e-4;
    const t = tones(c, o.lift, o.drop);
    const top = o.top ?? t.top, left = o.left ?? t.left, right = o.right ?? t.right;
    if (o.sides !== false) {
      this.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], left);
      this.face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], right);
    }
    if (o.lid !== false) this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top);
    if (o.edge) this.edge(x0, y0, x1, y1, z0, z1, c, o.edge);
  }
  /** The light edge of a box: along the front of its top and down its near corner. */
  edge(x0, y0, x1, y1, z0, z1, c, strength = 1) {
    const t = tones(c), e = mix(t.top, WARM, .55), w = Math.max(.6, Math.min(1.4, this.cam.k * .06));
    this.line([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1]], e, w, { a: .55 * strength, cap: 'butt' });
    this.line([[x1, y1, z1], [x1, y1, z0]], e, w, { a: .4 * strength, cap: 'butt' });
  }

  /**
   * A prism: the footprint polygon `pts` ([x, y] pairs, any winding) extruded from z0 to z1. Its
   * visible sides are shaded by their normals, back to front; `top` replaces the lid's colour.
   */
  prism(pts, z0, z1, c, o = {}) {
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const sg = area >= 0 ? 1 : -1;
    const sides = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const nx = (b[1] - a[1]) * sg, ny = -(b[0] - a[0]) * sg, l = Math.hypot(nx, ny) || 1;
      if (nx + ny <= 1e-6) continue; // faces away
      sides.push({ d: (a[0] + b[0]) / 2 + (a[1] + b[1]) / 2, f: [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], n: [nx / l, ny / l, 0] });
    }
    sides.sort((p, q) => p.d - q.d);
    if (z1 > z0) for (const s of sides) this.face(s.f, o.side ? o.side : toneOf(c, s.n));
    if (o.lid !== false) this.face(pts.map(p => [p[0], p[1], z1]), o.top ?? tones(c).top);
  }

  /** A vertical cylinder at (x, y) from z0 to z1, radius r, faceted finely; `top` replaces the lid. */
  cyl(x, y, z0, z1, r, c, o = {}) {
    const n = o.n || Math.max(12, Math.min(40, Math.round(r * this.cam.k * .5)));
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    this.prism(pts, z0, z1, c, o);
  }
  /** A cylinder lying along the x axis (axis 'x') or the y axis (axis 'y'): pipes, rollers, tanks on a truck. */
  tube(axis, x, y, z, len, r, c, o = {}) {
    const n = o.n || Math.max(10, Math.min(32, Math.round(r * this.cam.k * .5)));
    const ring = [];
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; ring.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const quads = [];
    for (let i = 0; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n];
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = Math.hypot(m[0], m[1]);
      // p[0] across, p[1] up
      if (axis === 'x') {
        const nrm = [0, m[0] / l, m[1] / l];
        if (nrm[1] + nrm[2] <= 0) continue;
        quads.push({ d: m[0] + m[1], f: [[x, y + p[0], z + p[1]], [x, y + q[0], z + q[1]], [x + len, y + q[0], z + q[1]], [x + len, y + p[0], z + p[1]]], n: nrm });
      } else {
        const nrm = [m[0] / l, 0, m[1] / l];
        if (nrm[0] + nrm[2] <= 0) continue;
        quads.push({ d: m[0] + m[1], f: [[x + p[0], y, z + p[1]], [x + q[0], y, z + q[1]], [x + q[0], y + len, z + q[1]], [x + p[0], y + len, z + p[1]]], n: nrm });
      }
    }
    quads.sort((a, b) => a.d - b.d);
    for (const q of quads) this.face(q.f, toneOf(c, q.n));
    if (o.cap !== false) {
      const end = ring.map(p => axis === 'x' ? [x + len, y + p[0], z + p[1]] : [x + p[0], y + len, z + p[1]]);
      this.face(end, o.capColor ?? (axis === 'x' ? tones(c).right : tones(c).left));
    }
  }
  /** A cone or a pyramid of n sides (n small: a spire; large: a cone), from z0 to the apex at z1. */
  cone(x, y, z0, z1, r, c, o = {}) {
    const n = o.n || 18, rot = o.rot || 0, faces = [];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + rot, a1 = ((i + 1) / n) * TAU + rot;
      const p = [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z0], q = [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z0];
      const f = [p, q, [x, y, z1]];
      const nr = normal(f);
      if (nr[0] + nr[1] + nr[2] <= 0) continue;
      faces.push({ d: (p[0] + q[0] + p[1] + q[1]) / 2, f, nr });
    }
    faces.sort((a, b) => a.d - b.d);
    for (const f of faces) this.face(f.f, toneOf(c, f.nr));
  }
  /**
   * A ball as an isometric illustrator draws one: a disc in the colour, a lit cap at the upper left
   * and a shaded crescent at the lower right (tree crowns, bushes, domes, tokens).
   */
  ball(x, y, z, r, c, o = {}) {
    const g = this.g, [sx, sy] = this.P(x, y, z), R = r * this.cam.k;
    const t = tones(c);
    g.beginPath(); g.arc(sx, sy, R, 0, TAU); g.fillStyle = this.paint(t.left); g.fill();
    g.save(); g.clip();
    g.beginPath(); g.arc(sx + R * .42, sy + R * .38, R * 1.02, 0, TAU); g.fillStyle = this.paint(t.right); g.fill();
    g.beginPath(); g.arc(sx - R * .5, sy - R * .55, R * .98, 0, TAU); g.fillStyle = this.paint(o.top ?? t.top); g.fill();
    g.restore();
  }

  /** The frame points of a box's outline (its hexagon), for clips and shadows. */
  hull(x0, y0, z0, x1, y1, z1) {
    return [this.P(x0, y0, z1), this.P(x1, y0, z1), this.P(x1, y0, z0), this.P(x1, y1, z0), this.P(x0, y1, z0), this.P(x0, y1, z1)];
  }
}

/** Outward normal of a planar polygon of world points (Newell), normalised. */
export function normal(p) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/**
 * Depth order of solids by their world boxes. For two boxes whose frame boxes overlap, the one
 * that lies wholly on the far side of the other along x, y or z is drawn first; boxes that
 * interpenetrate fall back to the depth of their centres. A depth-first walk of that relation
 * gives the order; the queue order breaks ties.
 */
function sortSolids(items) {
  const n = items.length;
  if (n < 2) return items;
  // sweep by frame x to find overlapping pairs cheaply
  const idx = items.map((_, i) => i).sort((a, b) => items[a].sx0 - items[b].sx0);
  const before = Array.from({ length: n }, () => []);
  const E = 1e-3;
  for (let ii = 0; ii < n; ii++) {
    const i = idx[ii], a = items[i];
    for (let jj = ii + 1; jj < n; jj++) {
      const j = idx[jj], b = items[j];
      if (b.sx0 >= a.sx1) break;
      if (b.sy0 >= a.sy1 || a.sy0 >= b.sy1) continue;
      const A = a.b, B = b.b;
      let r = 0;
      if (A[3] <= B[0] + E) r = -1; else if (B[3] <= A[0] + E) r = 1;
      else if (A[4] <= B[1] + E) r = -1; else if (B[4] <= A[1] + E) r = 1;
      else if (A[5] <= B[2] + E) r = -1; else if (B[5] <= A[2] + E) r = 1;
      else {
        const da = A[0] + A[3] + A[1] + A[4] + A[2] + A[5], db = B[0] + B[3] + B[1] + B[4] + B[2] + B[5];
        r = da < db ? -1 : da > db ? 1 : (a.s < b.s ? -1 : 1);
      }
      if (r < 0) before[j].push(i); else before[i].push(j);
    }
  }
  const out = [], mark = new Uint8Array(n);
  // visit in queue order so unrelated items keep it
  const order = items.map((_, i) => i).sort((a, b) => {
    const A = items[a].b, B = items[b].b;
    return (A[0] + A[1] + A[2] + A[3] + A[4] + A[5]) - (B[0] + B[1] + B[2] + B[3] + B[4] + B[5]) || items[a].s - items[b].s;
  });
  const visit = i => {
    if (mark[i]) return;
    mark[i] = 1;
    for (const j of before[i]) visit(j);
    out.push(items[i]);
  };
  for (const i of order) visit(i);
  return out;
}

// ---------------------------------------------------------------- paths

/** Length of a polyline of world points. */
export function pathLength(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], (path[i][2] || 0) - (path[i - 1][2] || 0));
  return L;
}
/**
 * The point at distance s along a polyline of world points [x, y, z?], with its direction
 * (unit [dx, dy, dz]) and the segment index. s is clamped to the path.
 */
export function along(path, s) {
  let rest = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = (b[2] || 0) - (a[2] || 0), l = Math.hypot(dx, dy, dz);
    if (rest <= l || i === path.length - 1) {
      const t = l ? Math.min(1, rest / l) : 0;
      return { p: [a[0] + dx * t, a[1] + dy * t, (a[2] || 0) + dz * t], d: l ? [dx / l, dy / l, dz / l] : [1, 0, 0], i: i - 1 };
    }
    rest -= l;
  }
  const p = path[0];
  return { p: [p[0], p[1], p[2] || 0], d: [1, 0, 0], i: 0 };
}
/** The part of a polyline from distance s0 to s1. */
export function subpath(path, s0, s1) {
  const out = [], a = along(path, s0);
  out.push(a.p);
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1], q = path[i], l = Math.hypot(q[0] - p[0], q[1] - p[1], (q[2] || 0) - (p[2] || 0));
    acc += l;
    if (acc > s0 && acc < s1) out.push([q[0], q[1], q[2] || 0]);
  }
  out.push(along(path, s1).p);
  return out;
}

// ---------------------------------------------------------------- compound solids

/**
 * A compound solid built from parts (boxes, prisms, cylinders, balls, custom faces), each with its
 * own world box, sorted among themselves when drawn: a house with its roof and chimney, a truck
 * with its cab and wheels. `xf` moves the whole thing: `rise` scales heights up from `base` (a
 * building growing out of its footprint), `dz` lifts it (a piece dropping in), `s` scales it about
 * `at` (a tree popping up). `add()` queues it as one item of the world.
 */
export class Parts {
  constructor(iso, { rise = 1, base = 0, dz = 0, s = 1, at = [0, 0, 0], dim } = {}) {
    this.iso = iso; this.list = []; this.rise = rise; this.base = base; this.dz = dz; this.s = s; this.at = at;
    this.dim = dim;
  }
  /** World point after the move. */
  T(x, y, z) {
    const a = this.at, s = this.s;
    if (s !== 1) { x = a[0] + (x - a[0]) * s; y = a[1] + (y - a[1]) * s; z = a[2] + (z - a[2]) * s; }
    z = this.base + (z - this.base) * this.rise + this.dz;
    return [x, y, z];
  }
  bx(x0, y0, z0, x1, y1, z1) {
    const a = this.T(x0, y0, z0), b = this.T(x1, y1, z1);
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])];
  }
  part(b, draw) { this.list.push({ b, draw }); return this; }
  box(x0, y0, z0, x1, y1, z1, c, o) {
    const b = this.bx(x0, y0, z0, x1, y1, z1);
    if (b[5] - b[2] < 1e-3 && !(o && o.flat)) return this;
    return this.part(b, iso => iso.box(b[0], b[1], b[2], b[3], b[4], b[5], c, o || {}));
  }
  prism(pts, z0, z1, c, o) {
    const P = pts.map(p => this.T(p[0], p[1], z0)), za = P[0][2], zb = this.T(pts[0][0], pts[0][1], z1)[2];
    if (zb - za < 1e-3) return this;
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    return this.part([Math.min(...xs), Math.min(...ys), za, Math.max(...xs), Math.max(...ys), zb], iso => iso.prism(P.map(p => [p[0], p[1]]), za, zb, c, o || {}));
  }
  cyl(x, y, z0, z1, r, c, o) {
    const a = this.T(x, y, z0), b = this.T(x, y, z1), R = r * this.s;
    if (b[2] - a[2] < 1e-3) return this;
    return this.part([a[0] - R, a[1] - R, a[2], a[0] + R, a[1] + R, b[2]], iso => iso.cyl(a[0], a[1], a[2], b[2], R, c, o || {}));
  }
  cone(x, y, z0, z1, r, c, o) {
    const a = this.T(x, y, z0), b = this.T(x, y, z1), R = r * this.s;
    if (b[2] - a[2] < 1e-3) return this;
    return this.part([a[0] - R, a[1] - R, a[2], a[0] + R, a[1] + R, b[2]], iso => iso.cone(a[0], a[1], a[2], b[2], R, c, o || {}));
  }
  tube(axis, x, y, z, len, r, c, o) {
    const a = this.T(x, y, z), R = r * this.s, L = len * this.s, zr = R * (this.rise < 1 ? this.rise : 1);
    if (zr < 1e-3) return this;
    const b = axis === 'x' ? [a[0], a[1] - R, a[2] - zr, a[0] + L, a[1] + R, a[2] + zr] : [a[0] - R, a[1], a[2] - zr, a[0] + R, a[1] + L, a[2] + zr];
    return this.part(b, iso => iso.tube(axis, a[0], a[1], a[2], L, zr, c, o || {}));
  }
  ball(x, y, z, r, c, o) {
    const a = this.T(x, y, z), R = r * this.s * Math.min(1, this.rise * 1.6);
    if (R < 1e-3) return this;
    return this.part([a[0] - R * .7, a[1] - R * .7, a[2] - R, a[0] + R * .7, a[1] + R * .7, a[2] + R], iso => iso.ball(a[0], a[1], a[2], R, c, o || {}));
  }
  /** Faces of world points drawn as they are (already shaded colours or shaded by normal with `shade`). */
  faces(list, { shade = false } = {}) {
    const P = list.map(f => ({ c: f.c, pts: f.pts.map(p => this.T(p[0], p[1], p[2])) }));
    const all = P.flatMap(f => f.pts);
    if (!all.length) return this;
    const xs = all.map(p => p[0]), ys = all.map(p => p[1]), zs = all.map(p => p[2]);
    return this.part([Math.min(...xs), Math.min(...ys), Math.min(...zs), Math.max(...xs), Math.max(...ys), Math.max(...zs)],
      iso => { for (const f of P) shade ? iso.shaded(f.pts, f.c) : iso.face(f.pts, f.c); });
  }
  /** Something drawn in frame space at a world point (a sign, a figure), with a world box `r` around it. */
  sprite(x, y, z, size, draw) {
    const a = this.T(x, y, z), s = size;
    return this.part([a[0] - s[0] / 2, a[1] - s[1] / 2, a[2], a[0] + s[0] / 2, a[1] + s[1] / 2, a[2] + s[2]], iso => draw(iso, a));
  }
  bounds() {
    if (!this.list.length) return null;
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of this.list) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p.b[i]); b[i + 3] = Math.max(b[i + 3], p.b[i + 3]); }
    return b;
  }
  /** Queues the compound as one item; its parts are sorted when it is drawn. */
  add(o = {}) {
    const b = this.bounds();
    if (!b) return null;
    const list = this.list, iso = this.iso;
    const draw = (g, I) => {
      if (list.length === 1) { list[0].draw(I); return; }
      const c = I.cam, k = c.k;
      const items = list.map((p, s) => {
        const [x0, y0, z0, x1, y1, z1] = p.b;
        return { b: p.b, draw: p.draw, s, sx0: I.ax + ((x0 - c.x) - (y1 - c.y)) * C30 * k, sx1: I.ax + ((x1 - c.x) - (y0 - c.y)) * C30 * k,
          sy0: I.ay + (((x0 - c.x) + (y0 - c.y)) * .5 - (z1 - c.z)) * k, sy1: I.ay + (((x1 - c.x) + (y1 - c.y)) * .5 - (z0 - c.z)) * k };
      });
      for (const it of sortSolids(items)) it.draw(I);
    };
    iso.add(b, draw, { layer: o.layer ?? 1, dim: this.dim ?? iso.dim });
    return b;
  }
}
