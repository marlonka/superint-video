// Shapes as meshes in the renderer's vertex layout: boxes, gabled roofs, cylinders, cones, spheres
// and quads. Units are metres; y is up. Every shape takes a colour (hex or linear), a material kind
// (shaders.js KIND), a roughness, two material parameters and an ambient occlusion at its foot.
import { STRIDE } from './engine.js';
import { KIND } from './shaders.js';
import { v3, lin, TAU } from './m.js';

export class Geo {
  constructor() { this.data = []; this.idx = []; }
  get n() { return this.data.length / STRIDE; }
  v(p, n, c, ao, m) {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao, m.rough ?? .7, KIND[m.kind || 'plain'] ?? m.kind ?? 0, m.p1 ?? 0, m.p2 ?? 0);
    return this.n - 1;
  }
  P(i) { return [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]]; }
  tri(a, b, c, n) {
    const g = v3.cross(v3.sub(this.P(b), this.P(a)), v3.sub(this.P(c), this.P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  /** A flat convex polygon facing n. `aoAt(p)` gives the occlusion per corner. */
  poly(pts, n, col, m = {}, aoAt) {
    const c = lin(col), ids = pts.map(p => this.v(p, n, c, aoAt ? aoAt(p) : 1, m));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1], n);
    return this;
  }
  /**
   * A box from its foot centre [x, y, z] with size [w, h, d], turned by yaw about y. The faces
   * darken towards the ground (ao at the foot); `top: false` leaves the lid off; `bottom` adds one.
   */
  box(at, size, col, m = {}, { yaw = 0, ao = .6, top = true, bottom = false, aoH = 1.2, colTop } = {}) {
    const [x, y, z] = at, [w, h, d] = size, c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
    const R = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
    const hw = w / 2, hd = d / 2;
    const aoAt = p => ao + (1 - ao) * Math.min(1, (p[1] - y) / aoH);
    const faces = [
      [[hw, 0, -hd], [hw, 0, hd], [hw, h, hd], [hw, h, -hd], [1, 0, 0]],
      [[-hw, 0, hd], [-hw, 0, -hd], [-hw, h, -hd], [-hw, h, hd], [-1, 0, 0]],
      [[hw, 0, hd], [-hw, 0, hd], [-hw, h, hd], [hw, h, hd], [0, 0, 1]],
      [[-hw, 0, -hd], [hw, 0, -hd], [hw, h, -hd], [-hw, h, -hd], [0, 0, -1]],
    ];
    if (top) faces.push([[-hw, h, -hd], [hw, h, -hd], [hw, h, hd], [-hw, h, hd], [0, 1, 0]]);
    if (bottom) faces.push([[-hw, 0, -hd], [-hw, 0, hd], [hw, 0, hd], [hw, 0, -hd], [0, -1, 0]]);
    for (const f of faces) {
      const n = R(f[4]);
      this.poly(f.slice(0, 4).map(q => P(...q)), n, f[4][1] > 0 && colTop ? colTop : col, m, f[4][1] > 0 ? () => 1 : aoAt);
    }
    return this;
  }
  /** A gabled roof over a w × d footprint at height y, ridge along the longer side, rise r. */
  gable(at, size, rise, col, m = {}, { yaw = 0, over = .35, gableCol } = {}) {
    const [x, y, z] = at, [w0, d0] = size, c = Math.cos(yaw), s = Math.sin(yaw);
    const along = w0 >= d0, w = (along ? w0 : d0) + over * 2, d = (along ? d0 : w0) + over * 2, a = along ? 0 : Math.PI / 2;
    const cc = Math.cos(yaw + a), ss = Math.sin(yaw + a);
    const P = (u, h, e) => [x + u * cc + e * ss, y + h, z - u * ss + e * cc];
    const R = n => [n[0] * cc + n[2] * ss, n[1], -n[0] * ss + n[2] * cc];
    const hw = w / 2, hd = d / 2;
    const n1 = v3.norm([0, hd, rise]), n2 = v3.norm([0, hd, -rise]);
    this.poly([P(-hw, -.2, hd), P(hw, -.2, hd), P(hw, rise, 0), P(-hw, rise, 0)], R(n1), col, m);
    this.poly([P(hw, -.2, -hd), P(-hw, -.2, -hd), P(-hw, rise, 0), P(hw, rise, 0)], R(n2), col, m);
    const gc = gableCol || col, gm = { ...m, kind: 'plain' };
    const hw2 = hw - over, hd2 = hd - over;
    this.poly([P(hw2, 0, hd2), P(hw2, 0, -hd2), P(hw2, rise * (hd2 / hd), 0)], R([1, 0, 0]), gc, gm);
    this.poly([P(-hw2, 0, -hd2), P(-hw2, 0, hd2), P(-hw2, rise * (hd2 / hd), 0)], R([-1, 0, 0]), gc, gm);
    return this;
  }
  /** A cylinder (or a cone when r1 differs) standing at its foot centre, `seg` sides. */
  cylinder(at, r0, r1, h, col, m = {}, { seg = 12, top = true, bottom = false, ao = .7 } = {}) {
    const c = lin(col), [x, y, z] = at, ring = [];
    const slope = (r0 - r1) / h;
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), n = v3.norm([ca, slope, sa]);
      ring.push([this.v([x + ca * r0, y, z + sa * r0], n, c, ao, m), this.v([x + ca * r1, y + h, z + sa * r1], n, c, 1, m)]);
    }
    for (let k = 0; k < seg; k++) {
      const a = (k + .5) / seg * TAU, n = [Math.cos(a), slope, Math.sin(a)];
      this.tri(ring[k][0], ring[k + 1][0], ring[k + 1][1], n); this.tri(ring[k][0], ring[k + 1][1], ring[k][1], n);
    }
    const cap = (yy, r, n) => {
      if (r <= 1e-4) return;
      const pts = []; for (let k = 0; k < seg; k++) { const a = k / seg * TAU; pts.push([x + Math.cos(a) * r, yy, z + Math.sin(a) * r]); }
      this.poly(pts, n, col, m);
    };
    if (top) cap(y + h, r1, [0, 1, 0]);
    if (bottom) cap(y, r0, [0, -1, 0]);
    return this;
  }
  /** An ellipsoid with radii r about its centre. */
  sphere(c0, r, col, m = {}, { seg = 14, rings = 8, ao = 1, aoFoot = 1 } = {}) {
    const c = lin(col), grid = [];
    for (let i = 0; i <= rings; i++) {
      const f = -Math.PI / 2 + Math.PI * i / rings, cf = Math.cos(f), sf = Math.sin(f), row = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const n = v3.norm([cf * ca / r[0], sf / r[1], cf * sa / r[2]]);
        row.push(this.v([c0[0] + r[0] * cf * ca, c0[1] + r[1] * sf, c0[2] + r[2] * cf * sa], n, c, ao * (aoFoot + (1 - aoFoot) * (sf * .5 + .5)), m));
      }
      grid.push(row);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) {
      const A = grid[i][k], B = grid[i][k + 1], C = grid[i + 1][k + 1], D = grid[i + 1][k];
      const p = this.P(A), n = v3.norm(v3.sub(p, c0));
      if (i > 0) this.tri(A, B, C, n);
      if (i < rings - 1) this.tri(A, C, D, n);
    }
    return this;
  }
  /** A quad from four corners (counter-clockwise seen from where it faces). */
  quad(a, b, c, d, col, m = {}) {
    const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a)));
    return this.poly([a, b, c, d], n, col, m);
  }
  /** Appends another Geo. */
  add(g) {
    const off = this.n;
    for (let i = 0; i < g.data.length; i++) this.data.push(g.data[i]);
    for (const i of g.idx) this.idx.push(i + off);
    return this;
  }
}
