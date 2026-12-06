// Geometry from code: the dish, the station and the land are built from the shapes in this file.
// Copied from this project's lowpoly-island kit (after the miniature renderer's geo.js); the night
// renderer reads the same vertex layout and ignores the grow anchors.
import { M, TAU, PI, v3, lin, hash3 } from './m.js';

// Material flags (bits of the 4th material value; the shader reads them).
export const F = {
  LAMP: 1,     // a lit window or lamp glass: emission × the station's power (it can go out)
  TINT: 2,     // takes the instance's tint colour
  UNLIT: 4,    // colour as it is (bolt, sky things)
  WET: 8,      // rain on a flat surface: mirrors the lamps and the sky (puddles by noise)
  GRASS: 16,   // turf: rough, lit through from behind by the lamps
};
// Grow modes: how a thing appears at its time t0 (and leaves at t1).
export const GROW = { SCALE: 0, RISE: 1, DROP: 2, UP: 3 };

// pos 3, normal 3, colour 4 (linear rgb, ao), material 4 (rough, metal, emit, flags),
// grow 4 (anchor xyz, t0), grow2 4 (t1, mode, sway, phase)
export const STRIDE = 22;
const DEFAULT = { c: '#ffffff', r: .85, m: 0, e: 0, f: 0, ao: 1, flat: true, jit: 0, seed: 0 };
const NOGROW = { at: [0, 0, 0], t0: -1, t1: -1, mode: 0, sway: 0, phase: 0 };

export class Geo {
  constructor() {
    this.data = []; this.idx = [];
    this.stack = [M.id()]; this.st = { ...DEFAULT, _c: lin(DEFAULT.c), g: NOGROW };
    this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9];
    this.protos = [];
  }
  get m() { return this.stack[this.stack.length - 1]; }
  get count() { return this.data.length / STRIDE; }
  // State for everything that follows.
  s(o) {
    Object.assign(this.st, o);
    if (o.c !== undefined) this.st._c = lin(o.c);
    return this;
  }
  with(o, fn) { const old = { ...this.st }; this.s(o); fn(this); this.st = old; return this; }
  at(p, r, fn, s) {
    if (typeof r === 'function') { fn = r; r = undefined; }
    this.stack.push(M.mul(this.m, M.trs(p, r || [0, 0, 0], s === undefined ? [1, 1, 1] : s)));
    fn(this); this.stack.pop(); return this;
  }
  // Appear at t0 (seconds, clip time) around the current origin or `at` (in the current space).
  grow(t0, fn, o = {}) {
    const at = M.point(this.m, o.at || [0, 0, 0]);
    const g = { at, t0, t1: o.t1 ?? -1, mode: o.mode ?? GROW.SCALE, sway: o.sway ?? 0, phase: o.phase ?? 0 };
    const old = this.st.g; this.st.g = g; fn(this); this.st.g = old; return this;
  }
  // One corner. In flat mode it is a prototype: tri() makes the real corners with the face normal.
  v(p, n = [0, 1, 0], ao = 1) {
    const s = this.st;
    let q = M.point(this.m, p);
    if (s.jit) {
      const k = [Math.round(q[0] * 512), Math.round(q[1] * 512), Math.round(q[2] * 512)];
      q = [q[0] + (hash3(k[0], k[1], k[2] + s.seed) - .5) * s.jit, q[1] + (hash3(k[1] + 7, k[2], k[0] + s.seed) - .5) * s.jit, q[2] + (hash3(k[2] + 3, k[0], k[1] + s.seed) - .5) * s.jit];
    }
    const rec = [q, s.flat ? null : v3.norm(M.dir(this.m, n)), s._c, s.ao * ao, s.r, s.m, s.e, s.f, s.g];
    if (s.flat) { this.protos.push(rec); return -this.protos.length; }
    return this._push(rec, rec[1]);
  }
  _push(rec, n) {
    const [q, , c, ao, r, m, e, f, g] = rec;
    this.data.push(q[0], q[1], q[2], n[0], n[1], n[2], c[0], c[1], c[2], ao, r, m, e, f, g.at[0], g.at[1], g.at[2], g.t0, g.t1, g.mode, g.sway, g.phase);
    for (let i = 0; i < 3; i++) { if (q[i] < this.min[i]) this.min[i] = q[i]; if (q[i] > this.max[i]) this.max[i] = q[i]; }
    return this.count - 1;
  }
  tri(a, b, c) {
    if (a < 0 || b < 0 || c < 0) {
      const A = a < 0 ? this.protos[-a - 1] : null, B = b < 0 ? this.protos[-b - 1] : null, C = c < 0 ? this.protos[-c - 1] : null;
      const pa = A ? A[0] : this._pos(a), pb = B ? B[0] : this._pos(b), pc = C ? C[0] : this._pos(c);
      const n = v3.norm(v3.cross(v3.sub(pb, pa), v3.sub(pc, pa)));
      if (!isFinite(n[0])) return this;
      this.idx.push(A ? this._push(A, n) : a, B ? this._push(B, n) : b, C ? this._push(C, n) : c);
      return this;
    }
    this.idx.push(a, b, c); return this;
  }
  _pos(i) { const d = this.data, o = i * STRIDE; return [d[o], d[o + 1], d[o + 2]]; }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); return this; }
  // A polygon of points in the current space, counter-clockwise seen from its front.
  poly(pts) {
    const ids = pts.map(p => this.v(p));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1]);
    return this;
  }
  rect(a, b, c, d) { return this.quad(this.v(a), this.v(b), this.v(c), this.v(d)); }
  box(w, h, d, faces = 63) {
    const x = w / 2, y = h / 2, z = d / 2;
    if (faces & 1) this.rect([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
    if (faces & 2) this.rect([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
    if (faces & 4) this.rect([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]);
    if (faces & 8) this.rect([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
    if (faces & 16) this.rect([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);
    if (faces & 32) this.rect([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
    return this;
  }
  // A box standing on y = 0.
  block(w, h, d, faces = 55) { return this.at([0, h / 2, 0], () => this.box(w, h, d, faces)); }
  // A body of revolution from [radius, y] points around Y, n sides (low n = faceted).
  lathe(prof, n = 8, a0 = 0) {
    const rows = prof.map(([r, y]) => { const row = []; for (let j = 0; j < n; j++) { const a = a0 + j / n * TAU; row.push(r < 1e-6 ? null : [Math.sin(a) * r, y, Math.cos(a) * r]); } return row; });
    for (let i = 0; i < prof.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const j2 = (j + 1) % n;
        const A = rows[i][j], B = rows[i][j2], C = rows[i + 1][j2], D = rows[i + 1][j];
        const ca = [0, prof[i][1], 0], cb = [0, prof[i + 1][1], 0];
        if (!A && !B) this.tri(this.v(ca), this.v(C), this.v(D));
        else if (!C && !D) this.tri(this.v(A), this.v(B), this.v(cb));
        else this.quad(this.v(A), this.v(B), this.v(C), this.v(D));
      }
    }
    return this;
  }
  cyl(r, h, n = 8, r2 = r) { return this.lathe([[0, 0], [r, 0], [r2, h], [0, h]], n); }
  cone(r, h, n = 7) { return this.lathe([[0, 0], [r, 0], [0, h]], n); }
  // A faceted ball: an icosahedron, subdivided `detail` times.
  ico(r = 1, detail = 0, squash = [1, 1, 1]) {
    const t = (1 + Math.sqrt(5)) / 2;
    let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v3.norm);
    let T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let d = 0; d < detail; d++) {
      const cache = new Map(), mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!cache.has(k)) { cache.set(k, V.length); V.push(v3.norm(v3.mix(V[a], V[b], .5))); } return cache.get(k); };
      const T2 = []; for (const [a, b, c] of T) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); T2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } T = T2;
    }
    const P = V.map(p => [p[0] * r * squash[0], p[1] * r * squash[1], p[2] * r * squash[2]]);
    for (const [a, b, c] of T) this.tri(this.v(P[a]), this.v(P[b]), this.v(P[c]));
    return this;
  }
  // An upright prism from a counter-clockwise outline in XZ (seen from above), from y0 to y1.
  prism(outline, y0, y1, caps = 3) {
    const n = outline.length, tris = earcut(outline.map(p => [p[0], -p[1]]));
    if (caps & 1) for (const [a, b, c] of tris) this.tri(this.v([outline[a][0], y1, outline[a][1]]), this.v([outline[b][0], y1, outline[b][1]]), this.v([outline[c][0], y1, outline[c][1]]));
    if (caps & 2) for (const [a, b, c] of tris) this.tri(this.v([outline[a][0], y0, outline[a][1]]), this.v([outline[c][0], y0, outline[c][1]]), this.v([outline[b][0], y0, outline[b][1]]));
    for (let i = 0; i < n; i++) {
      const a = outline[i], b = outline[(i + 1) % n];
      this.rect([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
    }
    return this;
  }
  // A gable roof along X: w wide (eaves to eaves along Z is d), ridge height h, overhang o.
  gable(w, d, h, o = .08) {
    const x = w / 2 + o, z = d / 2 + o;
    this.rect([-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0]);
    this.rect([x, 0, -z], [-x, 0, -z], [-x, h, 0], [x, h, 0]);
    const xe = w / 2, ze = d / 2;
    this.poly([[xe, 0, ze], [xe, 0, -ze], [xe, h * (ze / z), 0]]);
    this.poly([[-xe, 0, -ze], [-xe, 0, ze], [-xe, h * (ze / z), 0]]);
    this.rect([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]);
    return this;
  }
  // A hip roof (four slopes) over w × d, ridge height h.
  hip(w, d, h, o = .08) {
    const x = w / 2 + o, z = d / 2 + o, r = Math.max(0, x - z);
    this.poly([[-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0]]);
    this.poly([[x, 0, -z], [-x, 0, -z], [-r, h, 0], [r, h, 0]]);
    this.poly([[x, 0, z], [x, 0, -z], [r, h, 0]]);
    this.poly([[-x, 0, -z], [-x, 0, z], [-r, h, 0]]);
    return this;
  }
  // A tube along points (pipes, ropes, masts), n sides.
  tube(pts, r = .02, n = 6) {
    const N = pts.length, rings = [];
    let up = [0, 1, 0];
    const tan = i => v3.norm(v3.sub(pts[Math.min(i + 1, N - 1)], pts[Math.max(i - 1, 0)]));
    if (Math.abs(v3.dot(tan(0), up)) > .95) up = [1, 0, 0];
    let nx = v3.norm(v3.cross(up, tan(0)));
    for (let i = 0; i < N; i++) {
      const t = tan(i); nx = v3.norm(v3.sub(nx, v3.mul(t, v3.dot(nx, t))));
      const by = v3.cross(t, nx), rad = Array.isArray(r) ? r[i] : r, ring = [];
      for (let j = 0; j < n; j++) { const a = j / n * TAU, c = Math.cos(a), s = Math.sin(a); ring.push([pts[i][0] + (nx[0] * c + by[0] * s) * rad, pts[i][1] + (nx[1] * c + by[1] * s) * rad, pts[i][2] + (nx[2] * c + by[2] * s) * rad]); }
      rings.push(ring);
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; this.rect(rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]); }
    return this;
  }
}

// Ear clipping for simple counter-clockwise polygons (no holes).
export function earcut(poly) {
  const ind = poly.map((_, i) => i), out = [];
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0;
  let guard = 0;
  while (ind.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let i = 0; i < ind.length; i++) {
      const i0 = ind[(i + ind.length - 1) % ind.length], i1 = ind[i], i2 = ind[(i + 1) % ind.length];
      const a = poly[i0], b = poly[i1], c = poly[i2];
      if (area(a, b, c) <= 0) continue;
      let ok = true;
      for (const j of ind) { if (j === i0 || j === i1 || j === i2) continue; if (inside(poly[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      out.push([i0, i1, i2]); ind.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (ind.length === 3) out.push([ind[0], ind[1], ind[2]]);
  return out;
}

export { PI };
