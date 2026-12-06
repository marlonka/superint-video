// Geometry from code for the stage: lathed bodies, rounded boxes, rings and spheres with smooth
// normals, and hard creases where a profile turns sharply (a chamfer, a lip, a cut edge). Every
// product in products.js is built from these few shapes.
// Structure after this project's miniature renderer (presets/miniature-3d/scenes/geo.js); the smooth
// lathe, the rounded box and the vertex layout are new.
import { M, TAU, PI, v3, lin } from './m.js';

// pos 3, normal 3, colour 4 (linear rgb, ao), material 4 (rough, metal, emit, kind)
export const STRIDE = 14;
// Surface kinds the solid shader knows (material w).
export const KIND = {
  PLAIN: 0,    // paint, ceramic, rubber, plastic, anodised or polished metal
  LIQUID: 1,   // lit from within by light passing through it (perfume, oil); emit = how strongly
  SPUN: 2,     // machined in rings around the part's own axis (caps, dials, bases)
  BRUSHED: 3,  // fine lines along the part's height (sleeves, bands)
  KNURL: 4,    // a fine knurled grip around the axis
  GAUGE: 5,    // light drawn around the axis up to a fraction of a turn (mesh.gauge)
};
const DEFAULT = { c: '#ffffff', ao: 1, r: .4, m: 0, e: 0, k: 0 };

export class Geo {
  constructor() {
    this.data = []; this.idx = [];
    this.stack = [M.id()]; this.st = { ...DEFAULT, _c: lin(DEFAULT.c) };
  }
  get m() { return this.stack[this.stack.length - 1]; }
  get count() { return this.data.length / STRIDE; }
  // Material for everything that follows: c colour, r roughness, m metal 0/1, e emission, k kind, ao.
  s(o) { Object.assign(this.st, o); if (o.c !== undefined) this.st._c = lin(o.c); return this; }
  with(o, fn) { const old = { ...this.st }; this.s(o); fn(this); this.st = old; return this; }
  at(p, r, fn, s) {
    if (typeof r === 'function') { fn = r; r = undefined; }
    this.stack.push(M.mul(this.m, M.trs(p, r || [0, 0, 0], s === undefined ? [1, 1, 1] : s)));
    fn(this); this.stack.pop(); return this;
  }
  v(p, n) {
    const s = this.st, q = M.point(this.m, p), d = v3.norm(M.dir(this.m, n));
    this.data.push(q[0], q[1], q[2], d[0], d[1], d[2], s._c[0], s._c[1], s._c[2], s.ao, s.r, s.m, s.e, s.k);
    return this.count - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); return this; }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); return this; }

  // A body of revolution around +y. prof: [[r, y], …] from the axis at the bottom, out, up and back
  // in at the top (outward normals). Neighbouring segments share a smooth normal unless they meet at
  // more than `crease` degrees; repeat a point to force a hard edge.
  lathe(prof, n = 96, { crease = 32, a0 = 0, a1 = TAU } = {}) {
    const seg = [];
    for (let i = 0; i < prof.length - 1; i++) {
      const p = prof[i], q = prof[i + 1], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy);
      seg.push(l < 1e-6 ? null : { p, q, n: [dy / l, -dr / l] });
    }
    const cosC = Math.cos(crease * PI / 180);
    const blend = (a, b) => (b && a.n[0] * b.n[0] + a.n[1] * b.n[1] > cosC) ? v3.norm([a.n[0] + b.n[0], a.n[1] + b.n[1], 0]) : [a.n[0], a.n[1], 0];
    const full = Math.abs(a1 - a0 - TAU) < 1e-6;
    seg.forEach((s, i) => {
      if (!s) return;
      // a repeated point (null segment) is a crease: no smoothing across it
      const prev = seg[i - 1] ? seg[i - 1] : null, next = seg[i + 1] ? seg[i + 1] : null;
      const n0 = blend(s, prev), n1 = blend(s, next);
      const base = this.count;
      for (let j = 0; j <= n; j++) {
        const a = a0 + (a1 - a0) * (full && j === n ? 0 : j / n), ca = Math.cos(a), sa = Math.sin(a);
        this.v([s.p[0] * ca, s.p[1], s.p[0] * sa], [n0[0] * ca, n0[1], n0[0] * sa]);
        this.v([s.q[0] * ca, s.q[1], s.q[0] * sa], [n1[0] * ca, n1[1], n1[0] * sa]);
      }
      for (let j = 0; j < n; j++) { const k = base + j * 2; this.tri(k, k + 1, k + 2); this.tri(k + 1, k + 3, k + 2); }
    });
    return this;
  }
  // A cylinder with optional chamfers (bevel) at the bottom and top edges, closed at both ends.
  cyl(r, h, { n = 96, bevel = 0, top = true, bottom = true } = {}) {
    const b = Math.min(bevel, r * .5, h * .5), P = [];
    if (bottom) P.push([0, 0]);
    if (b > 0) P.push([r - b, 0], [r - b, 0], [r, b], [r, b], [r, h - b], [r, h - b], [r - b, h], [r - b, h]);
    else P.push([r, 0], [r, 0], [r, h], [r, h]);
    if (top) P.push([0, h]);
    return this.lathe(P, n);
  }
  // Points on a quarter (or any) arc for profiles: centre (cx, cy), radius, angles in degrees.
  static arc(cx, cy, r, d0, d1, steps = 8) {
    const out = [];
    for (let i = 0; i <= steps; i++) { const a = (d0 + (d1 - d0) * i / steps) * PI / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
  }
  sphere(r, n = 64, m = 32) {
    const P = []; for (let i = 0; i <= m; i++) { const a = -PI / 2 + PI * i / m; P.push([Math.cos(a) * r, Math.sin(a) * r]); }
    P[0][0] = 0; P[m][0] = 0;
    return this.lathe(P, n, { crease: 90 });
  }
  torus(R, r, n = 96, m = 24) {
    const P = []; for (let i = 0; i <= m; i++) { const a = -PI + TAU * i / m; P.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
    return this.lathe(P, n, { crease: 90 });
  }
  // A box with every edge and corner rounded by radius r, centred on the origin. The face grids
  // crowd toward the edges so the rounds stay smooth.
  rbox(w, h, d, r, m = 6) {
    const H = [w / 2, h / 2, d / 2];
    r = Math.max(1e-4, Math.min(r, H[0], H[1], H[2]) * .999);
    const axis = half => {
      const inner = half - r, pts = [];
      for (let k = m; k >= 1; k--) pts.push(-inner - r * Math.tan(k / m * PI / 4));
      const nIn = 2 * Math.max(1, Math.ceil(inner / Math.max(r, .05)));
      if (inner > 1e-5) for (let i = 0; i <= nIn; i++) pts.push(-inner + 2 * inner * i / nIn);
      else pts.push(0);
      for (let k = 1; k <= m; k++) pts.push(inner + r * Math.tan(k / m * PI / 4));
      return pts;
    };
    const A = [axis(H[0]), axis(H[1]), axis(H[2])];
    // face normal axis, sign, U axis, V axis (U × V = normal)
    const faces = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]];
    for (const [na, sg, ua, va] of faces) {
      const U = A[ua], Vv = A[va], base = this.count;
      for (let j = 0; j < Vv.length; j++) for (let i = 0; i < U.length; i++) {
        const p = [0, 0, 0]; p[na] = sg * H[na]; p[ua] = U[i]; p[va] = Vv[j];
        const c = p.map((x, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, x)));
        const nn = v3.norm(v3.sub(p, c));
        this.v(v3.add(c, v3.mul(nn, r)), nn);
      }
      const W = U.length;
      for (let j = 0; j < Vv.length - 1; j++) for (let i = 0; i < W - 1; i++) {
        const a = base + j * W + i;
        this.quad(a, a + 1, a + W + 1, a + W);
      }
    }
    return this;
  }
  // A flat quad facing +y.
  plane(w, d) {
    const a = this.v([-w / 2, 0, -d / 2], [0, 1, 0]), b = this.v([w / 2, 0, -d / 2], [0, 1, 0]);
    const c = this.v([w / 2, 0, d / 2], [0, 1, 0]), e = this.v([-w / 2, 0, d / 2], [0, 1, 0]);
    return this.quad(a, e, c, b);
  }
}
export { PI, TAU };
