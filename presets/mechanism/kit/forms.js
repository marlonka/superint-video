// The parts of a mechanism, as closed meshes in the studio renderer's layout: boxes with eased edges,
// turned parts (about y, or about z through the transform), prisms from an outline with holes, rings
// between a polar outline and a circle (the rims of gears), tubes, pins, coil springs, flaps and drums,
// and the paper sweep. Every shell is closed, because a section plane shows a cut part from the inside.
// Units are millimetres. Materials are named (MATERIALS in shaders.js) with a finish (FINISH).
// Geo, box, lathe and sweep are this project's data-sculpture forms (presets/data-sculpture/kit/forms.js);
// the transform stack, prisms, polar rings, springs, flaps and drums are new.
import { STRIDE } from './engine.js';
import { M, v3, clamp, lin } from './m.js';
import { MATERIALS, FINISH } from './shaders.js';

const WHITE = [1, 1, 1];
export const TAU = Math.PI * 2;

// mat: {kind, rough, finish ('x' | 'y' | 'z' | 'turned'), flags (2 unlit, 4 no room shade)}
export class Geo {
  constructor() { this.data = []; this.idx = []; this.stack = [M.id()]; }
  get m() { return this.stack[this.stack.length - 1]; }
  /** Builds inside a transform (rigid, or scaled evenly): g.with(M.T(0, 10, 0), () => ...). */
  with(m, fn) { this.stack.push(M.mul(this.m, m)); fn(this); this.stack.pop(); return this; }
  v(p, n, c, ao, mat) {
    const q = M.point(this.m, p), d = v3.norm(M.dir(this.m, n));
    this.data.push(q[0], q[1], q[2], d[0], d[1], d[2], c[0], c[1], c[2], ao,
      mat.rough ?? .4, (MATERIALS[mat.kind] ?? 0) + (FINISH[mat.finish || 'x'] ?? 0), 0, mat.flags || 0);
    return this.data.length / STRIDE - 1;
  }
  P(i) { return [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]]; }
  // a triangle turned to face its intended normal (given in local space), so culling and lighting agree
  tri(a, b, c, n) {
    const g = v3.cross(v3.sub(this.P(b), this.P(a)), v3.sub(this.P(c), this.P(a)));
    if (v3.dot(g, M.dir(this.m, n)) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  poly(pts, n, c, mat, aoAt) {
    const ids = pts.map(p => this.v(p, n, c, aoAt ? aoAt(p) : 1, mat));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1], n);
  }
}

/** A colour for vertices: '#rrggbb' (sRGB) to linear, or a linear triple as it is. */
export const col = c => (Array.isArray(c) ? c : lin(c));

// A box with eased edges (a chamfer that catches a thin line of light).
export function box(g, [x0, y0, z0], [x1, y1, z1], mat, { ch = .6, col: c = WHITE, aoFoot = 1, footH = 1 } = {}) {
  ch = Math.min(ch, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
  c = col(c);
  const lo = [x0, y0, z0], hi = [x1, y1, z1];
  const aoAt = p => aoFoot + (1 - aoFoot) * clamp((p[1] - y0) / Math.min(footH, (y1 - y0) * .9));
  const pt = (a, sa, b, sb, k, kv) => { const p = [0, 0, 0]; p[a] = sa > 0 ? hi[a] : lo[a]; p[b] = sb > 0 ? hi[b] - ch : lo[b] + ch; p[k] = kv; return p; };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, k = (a + 2) % 3, n = [0, 0, 0]; n[a] = s;
    const Q = (bs, ks) => { const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[b] = bs > 0 ? hi[b] - ch : lo[b] + ch; p[k] = ks > 0 ? hi[k] - ch : lo[k] + ch; return p; };
    g.poly([Q(-1, -1), Q(1, -1), Q(1, 1), Q(-1, 1)], n, c, mat, aoAt);
  }
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const k = 3 - a - b, n = [0, 0, 0]; n[a] = sa * .7071; n[b] = sb * .7071;
    const k0 = lo[k] + ch, k1 = hi[k] - ch;
    g.poly([pt(a, sa, b, sb, k, k0), pt(b, sb, a, sa, k, k0), pt(b, sb, a, sa, k, k1), pt(a, sa, b, sb, k, k1)], n, c, mat, aoAt);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const X = sx > 0 ? x1 : x0, Y = sy > 0 ? y1 : y0, Z = sz > 0 ? z1 : z0;
    g.poly([[X, Y - sy * ch, Z - sz * ch], [X - sx * ch, Y, Z - sz * ch], [X - sx * ch, Y - sy * ch, Z]], v3.norm([sx, sy, sz]), c, mat, aoAt);
  }
  return g;
}

// A turned part about the y axis from a closed profile of [r, y, smooth?] points, bottom centre to top
// centre (r = 0 at both ends). Smooth points share their normal with both bands; others make an edge.
export function lathe(g, prof, mat, { seg = 48, col: c = WHITE, a0 = 0 } = {}) {
  c = col(c);
  const segN = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
    segN.push([dy / l, -dr / l]);
  }
  for (let i = 0; i < segN.length; i++) {
    const ends = [i, i + 1].map((j, e) => {
      let n = segN[i];
      if (prof[j][2] && segN[e ? i + 1 : i - 1]) { const m = segN[e ? i + 1 : i - 1]; n = [n[0] + m[0], n[1] + m[1]]; const l = Math.hypot(n[0], n[1]); n = [n[0] / l, n[1] / l]; }
      return { r: prof[j][0], y: prof[j][1], n };
    });
    const rings = ends.map(e => {
      const ids = [];
      for (let k = 0; k <= seg; k++) {
        const a = a0 + k / seg * TAU, ca = Math.cos(a), sa = Math.sin(a);
        ids.push(g.v([ca * e.r, e.y, sa * e.r], [ca * e.n[0], e.n[1], sa * e.n[0]], c, 1, mat));
      }
      return ids;
    });
    for (let k = 0; k < seg; k++) {
      const a = a0 + (k + .5) / seg * TAU, n = [Math.cos(a) * segN[i][0], segN[i][1], Math.sin(a) * segN[i][0]];
      const [A, B] = rings;
      if (ends[1].r > 1e-6) g.tri(A[k], B[k], B[k + 1], n);
      if (ends[0].r > 1e-6) g.tri(A[k], B[k + 1], A[k + 1], n);
    }
  }
  return g;
}
/** The same, turned about z (for shafts, pins and wheels, which are built about z). */
export const latheZ = (g, prof, mat, o) => g.with(M.RX(Math.PI / 2), () => lathe(g, prof, mat, o));

// Profiles: a pin or shaft with eased ends, a tube, a disc.
export const rodProfile = (r, z0, z1, e = .4) => { e = Math.min(e, r / 3, (z1 - z0) / 4); return [[0, z0], [r - e, z0], [r, z0 + e], [r, z1 - e], [r - e, z1], [0, z1]]; };

/**
 * A ring between a closed outline (counter-clockwise points [x, y], each seen once round the centre:
 * the outline of a gear) and a circle of radius ri, from z0 to z1. inner: the outline is inside the
 * circle instead (an internal gear: the circle is the outside). The outline's wall is smooth where it
 * turns by less than `crease` radians, and gets an edge elsewhere.
 */
export function polarRing(g, outline, ri, z0, z1, mat, { col: c = WHITE, inner = false, crease = .5 } = {}) {
  c = col(c);
  const n = outline.length;
  const ang = outline.map(p => Math.atan2(p[1], p[0]));
  const circ = ang.map(a => [Math.cos(a) * ri, Math.sin(a) * ri]);
  // faces: quads between the outline and the circle at the same angles
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    const N = [0, 0, s];
    const A = outline.map(p => g.v([p[0], p[1], z], N, c, 1, mat)), B = circ.map(p => g.v([p[0], p[1], z], N, c, 1, mat));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(A[i], A[j], B[j], N); g.tri(A[i], B[j], B[i], N); }
  }
  // the outline's wall, normals from the outline (outwards for a gear, inwards for an internal one)
  const side = inner ? -1 : 1;
  const segN = [];
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    segN.push([dy / l * side, -dx / l * side]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, nn = segN[i];
    const vn = k => { // the normal at point k for segment i: shared if the corner is gentle
      const o = k === i ? segN[(i + n - 1) % n] : segN[j];
      const turn = Math.acos(clamp(nn[0] * o[0] + nn[1] * o[1], -1, 1));
      if (turn > crease) return nn;
      const s2 = [nn[0] + o[0], nn[1] + o[1]], l = Math.hypot(s2[0], s2[1]) || 1;
      return [s2[0] / l, s2[1] / l];
    };
    const na = vn(i), nb = vn(j), pa = outline[i], pb = outline[j];
    const a0 = g.v([pa[0], pa[1], z0], [na[0], na[1], 0], c, 1, mat), a1 = g.v([pa[0], pa[1], z1], [na[0], na[1], 0], c, 1, mat);
    const b0 = g.v([pb[0], pb[1], z0], [nb[0], nb[1], 0], c, 1, mat), b1 = g.v([pb[0], pb[1], z1], [nb[0], nb[1], 0], c, 1, mat);
    const N = [nn[0], nn[1], 0];
    g.tri(a0, b0, b1, N); g.tri(a0, b1, a1, N);
  }
  // the circle's wall: inwards (a bore) for a gear, outwards for an internal gear
  const segs = n;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs, pa = circ[i], pb = circ[j];
    const na = [-pa[0] / ri * side, -pa[1] / ri * side, 0], nb = [-pb[0] / ri * side, -pb[1] / ri * side, 0];
    const a0 = g.v([pa[0], pa[1], z0], na, c, 1, mat), a1 = g.v([pa[0], pa[1], z1], na, c, 1, mat);
    const b0 = g.v([pb[0], pb[1], z0], nb, c, 1, mat), b1 = g.v([pb[0], pb[1], z1], nb, c, 1, mat);
    const N = v3.norm(v3.add(na, nb));
    g.tri(a0, b0, b1, N); g.tri(a0, b1, a1, N);
  }
  return g;
}

/** A circle as an outline (counter-clockwise), n points. */
export const circle = (r, n = 48, cx = 0, cy = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/** A tube about z (r0 inside, r1 outside) from z0 to z1. */
export const tube = (g, r0, r1, z0, z1, mat, o = {}) => polarRing(g, circle(r1, o.seg ?? 48), r0, z0, z1, mat, { ...o, crease: 1 });

/**
 * A prism from a polygon outline (counter-clockwise) with holes (clockwise), from z0 to z1, walls
 * smooth where the outline turns gently. For small outlines (levers, links, frames): the faces are
 * triangulated by ear clipping.
 */
export function prism(g, outer, holes, z0, z1, mat, { col: c = WHITE, crease = .5 } = {}) {
  c = col(c);
  // a point that repeats the one before it leaves the ear clipping without ears: drop it
  const dedupe = L => L.filter((p, i) => { const q = L[(i + L.length - 1) % L.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7; });
  outer = dedupe(outer); holes = holes.map(dedupe);
  const loops = [outer, ...holes];
  const pts = loops.flat();
  const tris = triangulate(outer, holes);
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    const N = [0, 0, s], ids = pts.map(p => g.v([p[0], p[1], z], N, c, 1, mat));
    for (let i = 0; i < tris.length; i += 3) g.tri(ids[tris[i]], ids[tris[i + 1]], ids[tris[i + 2]], N);
  }
  for (const L of loops) {
    const n = L.length, segN = [];
    // outwards from the solid: right of the direction of travel for both (outer ccw, holes cw)
    for (let i = 0; i < n; i++) {
      const a = L[i], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      segN.push([dy / l, -dx / l]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, nn = segN[i];
      const vn = k => {
        const o = k === i ? segN[(i + n - 1) % n] : segN[j];
        const turn = Math.acos(clamp(nn[0] * o[0] + nn[1] * o[1], -1, 1));
        if (turn > crease) return nn;
        const s2 = [nn[0] + o[0], nn[1] + o[1]], l = Math.hypot(s2[0], s2[1]) || 1;
        return [s2[0] / l, s2[1] / l];
      };
      const na = vn(i), nb = vn(j), pa = L[i], pb = L[j];
      const a0 = g.v([pa[0], pa[1], z0], [na[0], na[1], 0], c, 1, mat), a1 = g.v([pa[0], pa[1], z1], [na[0], na[1], 0], c, 1, mat);
      const b0 = g.v([pb[0], pb[1], z0], [nb[0], nb[1], 0], c, 1, mat), b1 = g.v([pb[0], pb[1], z1], [nb[0], nb[1], 0], c, 1, mat);
      const N = [nn[0], nn[1], 0];
      g.tri(a0, b0, b1, N); g.tri(a0, b1, a1, N);
    }
  }
  return g;
}

/** A link: two round bosses (radius r) joined by a web, holes of radius h at both ends; along +x by len. */
export function linkOutline(len, r, rEnd = r, n = 28) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; out.push([len + Math.cos(a) * rEnd, Math.sin(a) * rEnd]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; out.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return out;
}
/** The outline turned counter-clockwise if it runs the other way (for prism()). */
export const ccw = pts => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? pts.slice().reverse() : pts;
};
/** A hole (clockwise) for prism(). */
export const hole = (r, cx = 0, cy = 0, n = 24) => circle(r, n, cx, cy).reverse();
/** A rounded rectangle (counter-clockwise) centred at cx, cy. */
export function rrect(w, h, r, cx = 0, cy = 0, steps = 5) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3);
  const out = [], C = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [x, y, q] of C) for (let i = 0; i <= steps; i++) { const a = (q + i / steps) * Math.PI / 2; out.push([cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r]); }
  return out;
}

/**
 * A coil spring about y from y0 to y1: wire radius rw, coil radius R, `turns` active turns and a
 * closed, ground turn at each end. Rebuilt when it compresses (mesh.update).
 */
export function spring(g, R, rw, y0, y1, turns, mat, { col: c = WHITE, steps = 20, sides = 8, ends = .9 } = {}) {
  c = col(c);
  const total = turns + 2 * ends, N = Math.max(8, Math.round(total * steps));
  // closed end turns lie wire on wire; the active turns share what is left of the length
  const yc0 = y0 + rw, yc1 = y1 - rw, he = ends * 2 * rw, ha = Math.max(0, yc1 - yc0 - 2 * he);
  const yAt = k => k < ends ? yc0 + k * 2 * rw : k > ends + turns ? yc1 - (total - k) * 2 * rw : yc0 + he + (k - ends) / turns * ha;
  const path = [];
  for (let i = 0; i <= N; i++) { const k = i / N * total, a = k * TAU; path.push([Math.cos(a) * R, yAt(k), Math.sin(a) * R]); }
  return tubePath(g, path, rw, mat, { col: c, sides });
}

/** A round wire along a path of points, with closed ends. */
export function tubePath(g, path, r, mat, { col: c = WHITE, sides = 8 } = {}) {
  c = col(c);
  const n = path.length;
  const tan = path.map((p, i) => v3.norm(v3.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])));
  let nrm = v3.norm(v3.cross(tan[0], Math.abs(tan[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
  const rings = [];
  for (let i = 0; i < n; i++) {
    if (i) { const b = v3.cross(tan[i], nrm); nrm = v3.norm(v3.cross(b, tan[i])); }
    const bi = v3.cross(tan[i], nrm), ring = [];
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const d = [nrm[0] * ca + bi[0] * sa, nrm[1] * ca + bi[1] * sa, nrm[2] * ca + bi[2] * sa];
      ring.push(g.v(v3.add(path[i], v3.mul(d, r)), d, c, 1, mat));
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
    const a = rings[i][j], b = rings[i][j + 1], d = rings[i + 1][j], e = rings[i + 1][j + 1];
    const N = v3.sub(g.P(a), path[i]);
    g.tri(a, d, e, N); g.tri(a, e, b, N);
  }
  for (const [k, s] of [[0, -1], [n - 1, 1]]) {
    const N = v3.mul(tan[k], s), ctr = g.v(path[k], N, c, 1, mat);
    const ring = rings[k].map((_, j) => { const p = g.P(rings[k][j]); return g.v(p, N, c, 1, mat); });
    for (let j = 0; j < sides; j++) g.tri(ctr, ring[j], ring[j + 1], N);
  }
  return g;
}

/** A flap of a split-flap board: x from -.5 to .5, y from 0 (the hinge) to .5, thickness t (scaled by its instance). */
export function flap(g, t, mat, { col: c = WHITE } = {}) {
  return box(g, [-.5, 0, -t / 2], [.5, .5, t / 2], mat, { ch: .006, col: c });
}
/** A drum of a counter: about x from -.5 to .5, radius 1 (scaled by its instance), eased rims. */
export function drum(g, mat, { col: c = WHITE, seg = 60 } = {}) {
  return g.with(M.RZ(-Math.PI / 2), () => lathe(g, [[0, -.5], [.94, -.5], [1, -.46, true], [1, .46, true], [.94, .5], [0, .5]], mat, { col: c, seg }));
}

// The paper sweep: floor, a long cove and the wall behind, one sheet (mm).
export function sweep(g, { width = 30000, front = 9000, back = -600, cove = 900, height = 12000, mat = { kind: 'sweep', rough: .95, flags: 0 }, col: c = WHITE } = {}) {
  c = col(c);
  const X = width / 2, rows = [];
  const pts = [[front, 0], [back, 0]];
  for (let i = 1; i <= 20; i++) { const a = i / 20 * Math.PI / 2; pts.push([back - Math.sin(a) * cove, cove - Math.cos(a) * cove]); }
  pts.push([back - cove, height]);
  const nAt = i => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
    return [0, -dz / l, dy / l];
  };
  for (let i = 0; i < pts.length; i++) {
    const [zz, yy] = pts[i], n = nAt(i);
    rows.push([g.v([-X, yy, zz], n, c, 1, mat), g.v([X, yy, zz], n, c, 1, mat), n]);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const [a0, a1, n] = rows[i], [b0, b1] = rows[i + 1];
    g.tri(a0, a1, b1, n); g.tri(a0, b1, b0, n);
  }
  return g;
}

// ------------------------------------------------------------ triangulation (from this project's cutaway kit)

/** Ear clipping of a polygon (counter-clockwise) with holes (clockwise), holes bridged in first. */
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
    if (!cut) { for (let i = 1; i < V.length - 1; i++) out.push(V[0], V[i], V[i + 1]); return out; }
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  return out;
}
