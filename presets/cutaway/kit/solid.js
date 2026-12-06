/**
 * cutaway solids: closed triangle meshes built in code, for the line renderer in draft.js.
 *
 * A Solid gathers closed shells (lathes, extrusions, boxes, tubes along a path, spheres, tori,
 * gears) through a transform stack. Every shell is closed and wound outwards (checked by its
 * signed volume), because the renderer finds the cut faces of a section from the inside of a
 * shell. Each triangle carries flags: SMOOTH (part of a curved surface: no flat tone, shaded by
 * lines instead) and a weight class (0 main, 1 detail, 2 fine) for its creases. Lathes also keep
 * their profile, so the renderer can draw the shade lines of a turned part in the light's frame.
 *
 *   const s = new Solid();
 *   s.lathe([[0, 0], [40, 0], [40, 6], [12, 6], [12, 30], [0, 30]], { seg: 96 });
 *   s.with(M.T(0, 30, 0), () => s.box(20, 4, 20));
 *
 * Units are millimetres; y is up.
 */
import { M, v3, TAU } from './m.js';

export const SMOOTH = 1;
const W_SHIFT = 1;

export class Solid {
  constructor() {
    this.P = []; this.T = []; this.F = [];
    this.lathes = []; this.marks = [];
    this.stack = [M.id()];
    this.cls = 0;
  }
  get m() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(M.mul(this.m, m)); return this; }
  pop() { this.stack.pop(); return this; }
  /** Builds inside a transform: s.with(M.T(0, 10, 0), () => ...). */
  with(m, fn) { this.push(m); fn(this); this.pop(); return this; }
  /** Builds with a crease weight class: 0 main edges, 1 details, 2 fine. */
  weight(cls, fn) { const k = this.cls; this.cls = cls; fn(this); this.cls = k; return this; }

  v(p) { const q = M.point(this.m, p); this.P.push(q[0], q[1], q[2]); return this.P.length / 3 - 1; }
  t(a, b, c, smooth = false) { this.T.push(a, b, c); this.F.push((smooth ? SMOOTH : 0) | (this.cls << W_SHIFT)); return this; }

  _open() { return this.T.length / 3; }
  /** Winds a closed shell outwards: flips it when its signed volume is negative. */
  _close(t0) {
    const P = this.P, T = this.T;
    let vol = 0;
    for (let i = t0 * 3; i < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
      vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
    }
    if (vol < 0) for (let i = t0 * 3; i < T.length; i += 3) { const k = T[i + 1]; T[i + 1] = T[i + 2]; T[i + 2] = k; }
    return this;
  }

  // ------------------------------------------------------------ shells

  /**
   * A turned part: the closed profile [[r, y], ...] (r ≥ 0) turned about the y axis. Points on the
   * axis become poles. `seg` sets the steps round; `shade: false` keeps its surfaces out of the
   * shade lines (small parts, threads).
   */
  lathe(profile, { seg = 96, shade = true, a0 = 0 } = {}) {
    const pr = [];
    for (const p of profile) {
      const q = [Math.max(0, p[0]), p[1]];
      const l = pr[pr.length - 1];
      if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-6) pr.push(q);
    }
    if (pr.length > 2 && Math.hypot(pr[0][0] - pr[pr.length - 1][0], pr[0][1] - pr[pr.length - 1][1]) < 1e-6) pr.pop();
    const t0 = this._open(), n = pr.length;
    const ring = pr.map(([r, y]) => {
      if (r < 1e-6) return this.v([0, y, 0]);
      const idx = [];
      for (let j = 0; j < seg; j++) { const a = a0 + (j / seg) * TAU; idx.push(this.v([r * Math.cos(a), y, r * Math.sin(a)])); }
      return idx;
    });
    const smooth = [];
    for (let i = 0; i < n; i++) {
      const A = ring[i], B = ring[(i + 1) % n], pa = pr[i], pb = pr[(i + 1) % n];
      const flat = Math.abs(pa[1] - pb[1]) < 1e-6;
      smooth.push(!flat);
      if (!Array.isArray(A) && !Array.isArray(B)) continue;
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        if (!Array.isArray(A)) this.t(A, B[j1], B[j], !flat);
        else if (!Array.isArray(B)) this.t(A[j], A[j1], B, !flat);
        else { this.t(A[j], A[j1], B[j1], !flat); this.t(A[j], B[j1], B[j], !flat); }
      }
    }
    this._close(t0);
    if (shade) this.lathes.push({ prof: pr, smooth, m: this.m.slice(), flip: area(pr) < 0 });
    return this;
  }

  /** A cylinder of radius r from y = 0 to y = h (about the y axis). */
  cyl(r, h, o = {}) { return this.lathe([[0, 0], [r, 0], [r, h], [0, h]], o); }
  /** A tube (inner radius r0, outer r1) from y = 0 to y = h. */
  tube(r0, r1, h, o = {}) { return this.lathe([[r0, 0], [r1, 0], [r1, h], [r0, h]], o); }
  /** A sphere of radius r at the origin. */
  sphere(r, { seg = 32, rings = 16, ...o } = {}) {
    const p = [];
    for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + (i / rings) * Math.PI; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return this.lathe(p, { seg, ...o });
  }
  /** A torus: a ring of radius R (to the tube's centre) and tube radius r about the y axis. */
  torus(R, r, { seg = 64, sides = 16, ...o } = {}) {
    const p = [];
    for (let i = 0; i < sides; i++) { const a = (i / sides) * TAU; p.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
    return this.lathe(p, { seg, ...o });
  }

  /**
   * A prism: the outline (and holes) in the x-y plane, extruded along z from z0 to z1. Outlines
   * are lists of [x, y]; `smooth` marks the walls as a curved surface.
   */
  extrude(outer, { holes = [], z0 = 0, z1 = 10, smooth = false } = {}) {
    const ccw = pts => area(pts) >= 0 ? pts : pts.slice().reverse();
    const cw = pts => area(pts) < 0 ? pts : pts.slice().reverse();
    const O = ccw(outer), H = holes.map(cw);
    const rings = [O, ...H];
    const t0 = this._open();
    const lo = [], hi = [];
    for (const r of rings) { lo.push(r.map(([x, y]) => this.v([x, y, z0]))); hi.push(r.map(([x, y]) => this.v([x, y, z1]))); }
    const tris = triangulate(O, H);
    const flat = rings.flat();
    const at = (k, side) => { let i = k; for (let r = 0; r < rings.length; r++) { if (i < rings[r].length) return side[r][i]; i -= rings[r].length; } return -1; };
    for (let i = 0; i < tris.length; i += 3) {
      this.t(at(tris[i], hi), at(tris[i + 1], hi), at(tris[i + 2], hi));
      this.t(at(tris[i], lo), at(tris[i + 2], lo), at(tris[i + 1], lo));
    }
    void flat;
    rings.forEach((r, k) => {
      const n = r.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.t(lo[k][i], lo[k][j], hi[k][j], smooth); this.t(lo[k][i], hi[k][j], hi[k][i], smooth);
      }
    });
    return this._close(t0);
  }

  /** A box w × h × d with its centre at the origin. */
  box(w, h, d) { return this.with(M.T(0, 0, -d / 2), () => this.extrude(rect(w, h), { z0: 0, z1: d })); }
  /** A box with its edges along z rounded (r) and its centre at the origin. */
  rbox(w, h, d, r, steps = 4) { return this.with(M.T(0, 0, -d / 2), () => this.extrude(rrect(w, h, r, steps), { z0: 0, z1: d })); }

  /**
   * A tube of radius r along a path of points (a cable, a wire, a spring), with flat ends.
   * `sides` sets the steps round.
   */
  pipe(path, r, { sides = 12, closed = false } = {}) {
    const n = path.length;
    if (n < 2) return this;
    const t0 = this._open();
    const tan = path.map((p, i) => v3.norm(v3.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])));
    let nrm = v3.norm(v3.cross(tan[0], Math.abs(tan[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const rings = [];
    for (let i = 0; i < n; i++) {
      if (i) { const b = v3.cross(tan[i], nrm); nrm = v3.norm(v3.cross(b, tan[i])); }
      const bi = v3.cross(tan[i], nrm), ring = [];
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r;
        ring.push(this.v([path[i][0] + nrm[0] * c + bi[0] * s, path[i][1] + nrm[1] * c + bi[1] * s, path[i][2] + nrm[2] * c + bi[2] * s]));
      }
      rings.push(ring);
    }
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const A = rings[i], B = rings[(i + 1) % n];
      for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; this.t(A[j], A[j1], B[j1], true); this.t(A[j], B[j1], B[j], true); }
    }
    if (!closed) {
      const a = this.v(path[0]), b = this.v(path[n - 1]);
      for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; this.t(a, rings[0][j1], rings[0][j]); this.t(b, rings[n - 1][j], rings[n - 1][j1]); }
    }
    return this._close(t0);
  }

  /** A coil spring about the y axis: coil radius R, wire radius r, from y = 0 to h with `turns`. */
  spring(R, r, h, turns, { steps = 28, sides = 10 } = {}) {
    const path = [], N = Math.ceil(turns * steps);
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = u * turns * TAU;
      // closed ends: the first and last turn lie flat
      const e = 1 / turns, y = u < e ? r : u > 1 - e ? h - r : r + ((u - e) / (1 - 2 * e)) * (h - 2 * r);
      path.push([R * Math.cos(a), y, R * Math.sin(a)]);
    }
    return this.pipe(path, r, { sides });
  }

  /** A spur gear in the x-y plane: `teeth`, module `mod`, face width w (along z), bore radius. */
  gear(teeth, mod, w, { bore = 0, z0 = 0, steps = 6 } = {}) {
    const outline = gearOutline(teeth, mod, steps);
    return this.extrude(outline, { holes: bore > 0 ? [circle(bore, Math.max(24, teeth * 2))] : [], z0, z1: z0 + w });
  }

  /**
   * A line drawn on the part's surface (a seam, a lamination, a panel line, the rules of a plate):
   * points in the current transform. `cls` 1 detail, 2 fine. It is seen where the part is.
   */
  mark(points, { cls = 2, closed = false } = {}) {
    const q = points.map(p => M.point(this.m, p));
    if (closed) q.push(q[0]);
    this.marks.push({ pts: q, cls });
    return this;
  }
  /** A circle marked on a surface: centre and radius in the plane of the current x-y axes. */
  ring(r, { n = 64, cls = 2, cx = 0, cy = 0, z = 0 } = {}) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); }
    return this.mark(p, { cls, closed: true });
  }

  // ------------------------------------------------------------ results

  /** The mesh as typed arrays with feature edges, ready for the renderer. Cached. */
  build() {
    if (this._built) return this._built;
    const pos = new Float32Array(this.P), tri = new Uint32Array(this.T), flag = new Uint8Array(this.F);
    const nt = tri.length / 3, fn = new Float32Array(nt * 3);
    for (let i = 0; i < nt; i++) {
      const a = tri[i * 3] * 3, b = tri[i * 3 + 1] * 3, c = tri[i * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1;
      fn[i * 3] = nx / l; fn[i * 3 + 1] = ny / l; fn[i * 3 + 2] = nz / l;
    }
    // edges: each pair of vertices with the triangles on either side
    const map = new Map(), E = [];
    for (let i = 0; i < nt; i++) for (let k = 0; k < 3; k++) {
      const a = tri[i * 3 + k], b = tri[i * 3 + (k + 1) % 3];
      const key = a < b ? a * 2097152 + b : b * 2097152 + a;
      const e = map.get(key);
      if (e === undefined) { map.set(key, E.length / 4); E.push(Math.min(a, b), Math.max(a, b), i, -1); }
      else if (E[e * 4 + 3] < 0) E[e * 4 + 3] = i;
    }
    const ne = E.length / 4, edge = new Int32Array(E), kind = new Uint8Array(ne), wcls = new Uint8Array(ne);
    const cos = Math.cos((26 * Math.PI) / 180);
    for (let e = 0; e < ne; e++) {
      const t0 = edge[e * 4 + 2], t1 = edge[e * 4 + 3];
      if (t1 < 0) { kind[e] = 2; wcls[e] = flag[t0] >> W_SHIFT; continue; }
      const d = fn[t0 * 3] * fn[t1 * 3] + fn[t0 * 3 + 1] * fn[t1 * 3 + 1] + fn[t0 * 3 + 2] * fn[t1 * 3 + 2];
      kind[e] = d < cos ? 1 : 0;
      wcls[e] = Math.min(flag[t0] >> W_SHIFT, flag[t1] >> W_SHIFT);
    }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      x0 = Math.min(x0, pos[i]); y0 = Math.min(y0, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]);
      x1 = Math.max(x1, pos[i]); y1 = Math.max(y1, pos[i + 1]); z1 = Math.max(z1, pos[i + 2]);
    }
    this._built = { pos, tri, flag, fn, edge, kind, wcls, lathes: this.lathes, marks: this.marks, box: [x0, y0, z0, x1, y1, z1] };
    return this._built;
  }
}

// ------------------------------------------------------------ outlines

export const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
/** A circle's points. */
export function circle(r, n = 48, cx = 0, cy = 0, a0 = 0) { const p = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }
/** A rectangle w × h centred on (cx, cy). */
export const rect = (w, h, cx = 0, cy = 0) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
/** A rectangle with rounded corners. */
export function rrect(w, h, r, steps = 4, cx = 0, cy = 0) {
  r = Math.min(r, w / 2, h / 2);
  const p = [], cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [x, y, k] of cs) for (let i = 0; i <= steps; i++) { const a = (k + i / steps) * (Math.PI / 2); p.push([cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r]); }
  return p;
}
/** A slot (a rectangle with round ends) of length l and width w along x. */
export function slot(l, w, steps = 10, cx = 0, cy = 0) {
  const r = w / 2, p = [];
  for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + (i / steps) * Math.PI; p.push([cx + l / 2 - r + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  for (let i = 0; i <= steps; i++) { const a = Math.PI / 2 + (i / steps) * Math.PI; p.push([cx - l / 2 + r + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return p;
}

/** The outline of an involute spur gear (counter-clockwise), pitch radius = teeth · mod / 2. */
export function gearOutline(teeth, mod, steps = 6) {
  const rp = (teeth * mod) / 2, ra = rp + mod, rf = Math.max(rp - 1.25 * mod, mod), rb = rp * Math.cos((20 * Math.PI) / 180);
  const inv = a => Math.tan(a) - a;
  const ap = Math.acos(rb / rp), half = Math.PI / (2 * teeth) + inv(ap);
  const pts = [];
  const r0 = Math.max(rb, rf);
  for (let k = 0; k < teeth; k++) {
    const c = (k / teeth) * TAU;
    const flank = [];
    for (let i = 0; i <= steps; i++) {
      const r = r0 + ((ra - r0) * i) / steps, a = Math.acos(Math.min(1, rb / r));
      flank.push([r, half - inv(a)]);
    }
    pts.push([rf * Math.cos(c - half - 0.6 / teeth), rf * Math.sin(c - half - 0.6 / teeth)]);
    for (const [r, a] of flank) pts.push([r * Math.cos(c - a), r * Math.sin(c - a)]);
    for (let i = flank.length - 1; i >= 0; i--) { const [r, a] = flank[i]; pts.push([r * Math.cos(c + a), r * Math.sin(c + a)]); }
    pts.push([rf * Math.cos(c + half + 0.6 / teeth), rf * Math.sin(c + half + 0.6 / teeth)]);
  }
  return pts;
}

// ------------------------------------------------------------ triangulation

/**
 * Triangulates a polygon (counter-clockwise) with holes (clockwise) by ear clipping, after
 * bridging every hole into the outline. Returns indices into [outer, ...holes] flattened.
 */
export function triangulate(outer, holes = []) {
  const pts = [...outer, ...holes.flat()];
  let ring = outer.map((_, i) => i);
  let base = outer.length;
  const hs = holes.map(h => { const idx = h.map((_, i) => base + i); base += h.length; return idx; });
  hs.sort((a, b) => Math.max(...b.map(i => pts[i][0])) - Math.max(...a.map(i => pts[i][0])));
  for (const h of hs) ring = bridge(pts, ring, h);
  return clip(pts, ring);
}

function segX(a, b, c, d) {
  const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  const d3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]);
  const d4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function bridge(pts, ring, hole) {
  // the hole's rightmost point, joined to the nearest outline point the join can see
  let hi = 0;
  hole.forEach((v, i) => { if (pts[v][0] > pts[hole[hi]][0]) hi = i; });
  const M0 = pts[hole[hi]];
  const cand = ring.map((v, i) => [i, (pts[v][0] - M0[0]) ** 2 + (pts[v][1] - M0[1]) ** 2]).sort((a, b) => a[1] - b[1]);
  let best = cand[0][0];
  const edges = [];
  for (let i = 0; i < ring.length; i++) edges.push([ring[i], ring[(i + 1) % ring.length]]);
  for (let i = 0; i < hole.length; i++) edges.push([hole[i], hole[(i + 1) % hole.length]]);
  for (const [i] of cand) {
    const P = pts[ring[i]];
    if (!edges.some(([a, b]) => a !== ring[i] && b !== ring[i] && a !== hole[hi] && b !== hole[hi] && segX(M0, P, pts[a], pts[b]))) { best = i; break; }
  }
  const h = [...hole.slice(hi), ...hole.slice(0, hi + 1)];
  return [...ring.slice(0, best + 1), ...h, ...ring.slice(best)];
}

function clip(pts, ring) {
  const out = [], V = ring.slice();
  const cross = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
  const inside = (p, a, b, c) => {
    const P = pts[p];
    const s1 = (pts[b][0] - pts[a][0]) * (P[1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (P[0] - pts[a][0]);
    const s2 = (pts[c][0] - pts[b][0]) * (P[1] - pts[b][1]) - (pts[c][1] - pts[b][1]) * (P[0] - pts[b][0]);
    const s3 = (pts[a][0] - pts[c][0]) * (P[1] - pts[c][1]) - (pts[a][1] - pts[c][1]) * (P[0] - pts[c][0]);
    return s1 >= 0 && s2 >= 0 && s3 >= 0;
  };
  let guard = 0;
  while (V.length > 3 && guard++ < 100000) {
    let cut = false;
    for (let i = 0; i < V.length; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cross(a, b, c) <= 1e-12) continue;
      let ear = true;
      for (const p of V) {
        if (p === a || p === b || p === c) continue;
        if ((pts[p][0] === pts[a][0] && pts[p][1] === pts[a][1]) || (pts[p][0] === pts[c][0] && pts[p][1] === pts[c][1]) || (pts[p][0] === pts[b][0] && pts[p][1] === pts[b][1])) continue;
        if (inside(p, a, b, c)) { ear = false; break; }
      }
      if (!ear) continue;
      out.push(a, b, c); V.splice(i, 1); cut = true; break;
    }
    if (!cut) { // degenerate rest: fan it
      for (let i = 1; i < V.length - 1; i++) out.push(V[0], V[i], V[i + 1]);
      return out;
    }
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  return out;
}
