// The solids of the diorama and what is painted on them. A Geo collects vertices in the engine's layout;
// every solid takes a material {c, p, pc, s, f, v, ao, t0, mode, anchor, sway, phase}: its colour, its
// pattern and the pattern's ink, the pattern's scale in world units, flags (leaves, ground, water...),
// the leaf variant, how dark its foot is, and when and how it grows in. Surfaces carry their own (u, v)
// in world units, so a pattern keeps its size on every solid and runs on round the curves.
import { v3, lin, clamp, TAU } from './m.js';
import { STRIDE } from './engine.js';

export const PAT = { none: 0, dots: 1, stripes: 2, bands: 3, grid: 4, checker: 5, squiggle: 6, terrazzo: 7, zigzag: 8, sprinkles: 9, waves: 10 };
export const F = { leaf: 1, ground: 2, water: 4, nosnow: 8, field: 16, unlit: 64 };

const mat = (m = {}) => ({
  c: lin(m.c || '#ffffff'), pc: m.v !== undefined ? [m.v / 2, 0, 0] : lin(m.pc || '#231d2e'),
  id: typeof m.p === 'number' ? m.p : PAT[m.p || 'none'], s: m.s || .5, f: (m.f || 0) | (m.v !== undefined ? F.leaf : 0),
  ao: m.ao ?? .72, anchor: m.anchor || null, t0: m.t0 ?? -1, t1: m.t1 ?? -1, mode: m.mode || 0, sway: m.sway || 0, phase: m.phase || 0,
});

export class Geo {
  constructor() { this.data = []; this.idx = []; }
  get n() { return this.data.length / STRIDE; }
  // one vertex; ao is 1 in the open and lower where the solid meets the ground
  v(m, p, n, u, v, ao = 1) {
    const a = m.anchor || p;
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], m.c[0], m.c[1], m.c[2], ao, m.pc[0], m.pc[1], m.pc[2], m.id,
      u, v, m.s, m.f, a[0], a[1], a[2], m.t0, m.t1, m.mode, m.sway, m.phase);
    return this.n - 1;
  }
  // a triangle turned to face its intended normal, so culling and lighting agree
  tri(a, b, c, n) {
    const P = i => [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]];
    const g = v3.cross(v3.sub(P(b), P(a)), v3.sub(P(c), P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a, b, c, d, n) { this.tri(a, b, c, n); this.tri(a, c, d, n); }
}

// how dark a corner is: m.ao at the solid's foot (y0), 1 from 0.7 units up
const aoAt = (m, y, y0) => m.ao >= 1 ? 1 : m.ao + (1 - m.ao) * clamp((y - y0) / .7);

// A box from lo to hi. o.top / o.side: other materials for the top face and the four sides.
export function box(g, lo, hi, m0, o = {}) {
  const m = mat(m0), mt = o.top ? mat({ ...m0, ...o.top }) : m, ms = o.side ? mat({ ...m0, ...o.side }) : m;
  const y0 = o.foot ?? lo[1];
  // Mould the exposed upper edge of substantial solids. Keep small inlays
  // flush, and allow adjoining modules to opt out with bevel: 0.
  const extent = Math.min(...hi.map((x, i) => x - lo[i]));
  const bevel = Math.max(0, Math.min(extent * .18, o.bevel ?? (extent > .36 ? .042 : 0)));
  const shoulder = hi[1] - bevel;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    if (a === 1 && s < 0 && !o.bottom) continue;
    const mm = a === 1 ? (s > 0 ? mt : m) : ms;
    const b = (a + 1) % 3, k = (a + 2) % 3, n = [0, 0, 0]; n[a] = s;
    const ids = [];
    for (const [sb, sk] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[b] = sb > 0 ? hi[b] : lo[b]; p[k] = sk > 0 ? hi[k] : lo[k];
      if (bevel && p[1] === hi[1]) {
        if (a === 1) {
          p[0] += p[0] === hi[0] ? -bevel : bevel;
          p[2] += p[2] === hi[2] ? -bevel : bevel;
        } else p[1] = shoulder;
      }
      // u runs along the face's horizontal, v up the side (or along z on top)
      const u = a === 1 ? p[0] : a === 0 ? p[2] * -s : p[0] * s, v = a === 1 ? p[2] : p[1];
      ids.push(g.v(mm, p, n, u, v, a === 1 && s > 0 ? aoAt(mm, p[1], y0) * .5 + .5 : aoAt(mm, p[1], y0)));
    }
    g.quad(ids[0], ids[1], ids[2], ids[3], n);
    if (bevel && a !== 1) {
      const along = 2 - a, bn = [0, Math.SQRT1_2, 0];
      bn[a] = s * Math.SQRT1_2;
      const lip = [];
      for (const [end, inset] of [[0, 0], [1, 0], [1, bevel], [0, bevel]]) {
        const p = [0, shoulder + inset, 0];
        p[a] = s > 0 ? hi[a] - inset : lo[a] + inset;
        p[along] = end ? hi[along] - inset : lo[along] + inset;
        lip.push(g.v(mt, p, bn, p[0], p[2], 1));
      }
      g.quad(...lip, bn);
    }
  }
}

// A cylinder (or a cone with r2 = 0, or a frustum) standing on [cx, cy, cz]; arc for a part of one.
// o: {seg, r2, top, bottom, a0, arc, topM, sideM}
export function cyl(g, [cx, cy, cz], r, h, m0, o = {}) {
  const m = mat(m0), mt = o.topM ? mat({ ...m0, ...o.topM }) : m;
  const r2 = o.r2 ?? r, seg = o.seg ?? Math.max(12, Math.round(28 * Math.sqrt(Math.max(r, r2)))), a0 = o.a0 ?? 0, arc = o.arc ?? TAU;
  const full = arc >= TAU - 1e-6, sl = Math.hypot(h, r - r2) || 1, ny = (r - r2) / sl, nr = h / sl;
  const ring = (rr, y, isTop) => {
    const ids = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + i / seg * arc, ca = Math.cos(a), sa = Math.sin(a);
      ids.push(g.v(m, [cx + ca * rr, y, cz + sa * rr], [ca * nr, ny, sa * nr], a * (r + r2) / 2, y - cy, isTop ? 1 : aoAt(m, y, cy)));
    }
    return ids;
  };
  const A = ring(r, cy, false), B = ring(r2, cy + h, true);
  for (let i = 0; i < seg; i++) { const a = a0 + (i + .5) / seg * arc; g.quad(A[i], A[i + 1], B[i + 1], B[i], [Math.cos(a), 0, Math.sin(a)]); }
  const cap = (y, rr, up, mm) => {
    if (rr <= 1e-4) return;
    const n = [0, up, 0], c = g.v(mm, [cx, y, cz], n, cx, cz, up > 0 ? 1 : aoAt(mm, y, cy));
    const ids = [];
    for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * arc, p = [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]; ids.push(g.v(mm, p, n, p[0], p[2], up > 0 ? 1 : aoAt(mm, y, cy))); }
    for (let i = 0; i < seg; i++) g.tri(c, ids[i], ids[i + 1], n);
  };
  if (o.top !== false) cap(cy + h, r2, 1, mt);
  if (o.bottom) cap(cy, r, -1, m);
  if (!full) for (const a of [a0, a0 + arc]) {
    const ca = Math.cos(a), sa = Math.sin(a), side = a === a0 ? -1 : 1, n = [-sa * side, 0, ca * side];
    const ids = [[0, cy], [r, cy], [r2, cy + h], [0, cy + h]].map(([rr, y]) => g.v(m, [cx + ca * rr, y, cz + sa * rr], n, rr, y - cy, aoAt(m, y, cy)));
    g.quad(ids[0], ids[1], ids[2], ids[3], n);
  }
}

// A sphere (sy squashes it; half: only the upper half, sitting on its centre).
export function sphere(g, [cx, cy, cz], r, m0, o = {}) {
  const m = mat(m0), sy = o.sy ?? 1, seg = o.seg ?? Math.max(14, Math.round(26 * Math.sqrt(r))), rings = o.rings ?? Math.max(8, seg >> 1);
  const lat0 = o.half ? 0 : -Math.PI / 2, ids = [];
  for (let j = 0; j <= rings; j++) {
    const lat = lat0 + (Math.PI / 2 - lat0) * j / rings, cl = Math.cos(lat), sl = Math.sin(lat), row = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, n = v3.norm([Math.cos(a) * cl, sl / sy, Math.sin(a) * cl]);
      const p = [cx + Math.cos(a) * cl * r, cy + sl * r * sy, cz + Math.sin(a) * cl * r];
      row.push(g.v(m, p, n, a * r, lat * r, o.ground !== undefined ? aoAt(m, p[1], o.ground) : 1));
    }
    ids.push(row);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = (i + .5) / seg * TAU, lat = lat0 + (Math.PI / 2 - lat0) * (j + .5) / rings;
    g.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i], [Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat)]);
  }
}

// A torus about the axis through c: 'y' lies flat, 'z' stands facing +z, 'x' stands facing +x. arc from a0.
export function torus(g, c, R, r, m0, o = {}) {
  const m = mat(m0), axis = o.axis || 'y', seg = o.seg ?? 44, rs = o.rs ?? 14, a0 = o.a0 ?? 0, arc = o.arc ?? TAU;
  const place = (x, y, z) => axis === 'y' ? [x, y, z] : axis === 'z' ? [x, z, -y] : [-y, z, x];
  const ids = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + i / seg * arc, ca = Math.cos(a), sa = Math.sin(a), row = [];
    for (let j = 0; j <= rs; j++) {
      const b = j / rs * TAU, cb = Math.cos(b), sb = Math.sin(b);
      const n = place(ca * cb, sb, sa * cb), p = place(ca * (R + r * cb), r * sb, sa * (R + r * cb));
      row.push(g.v(m, v3.add(c, p), n, a * R, b * r, 1));
    }
    ids.push(row);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) {
    const a = a0 + (i + .5) / seg * arc, b = (j + .5) / rs * TAU;
    g.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1], place(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)));
  }
}

// A gable roof: a triangular prism over [x0, x1] × [z0, z1] from y0 to the ridge at y1, the ridge along x
// (or along z with o.alongZ). o.gable: material for the two triangles.
export function roof(g, x0, x1, z0, z1, y0, y1, m0, o = {}) {
  const m = mat(m0), mg = o.gable ? mat({ ...m0, ...o.gable }) : m;
  const Z = o.alongZ;
  const P = (a, b, y) => Z ? [b, y, a] : [a, y, b];
  const [a0, a1, b0, b1] = Z ? [z0, z1, x0, x1] : [x0, x1, z0, z1], bm = (b0 + b1) / 2, h = y1 - y0, half = (b1 - b0) / 2;
  for (const s of [-1, 1]) {
    const be = s < 0 ? b0 : b1, n0 = v3.norm([0, half, s * h]), n = Z ? [n0[2], n0[1], n0[0]] : n0;
    const sl = Math.hypot(half, h);
    const ids = [[a0, be, y0, 0], [a1, be, y0, 0], [a1, bm, y1, sl], [a0, bm, y1, sl]].map(([a, b, y, v]) => g.v(m, P(a, b, y), n, a * (Z ? -s : s), v, 1));
    g.quad(ids[0], ids[1], ids[2], ids[3], n);
  }
  for (const s of [-1, 1]) {
    const ae = s < 0 ? a0 : a1, n = Z ? [0, 0, s] : [s, 0, 0];
    const ids = [[b0, y0], [b1, y0], [bm, y1]].map(([b, y]) => g.v(mg, P(ae, b, y), n, b * (Z ? s : -s), y, 1));
    g.tri(ids[0], ids[1], ids[2], n);
  }
}

// A tube along a path of points (squiggles, zigzags, rails), round ends. o: {rs, ends}
export function tube(g, pts, r, m0, o = {}) {
  const m = mat(m0), rs = o.rs ?? 14, n = pts.length;
  const T = pts.map((p, i) => v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = v3.norm(v3.cross(T[0], Math.abs(T[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
  let len = 0;
  const rows = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      len += v3.len(v3.sub(pts[i], pts[i - 1]));
      // parallel transport: keep the frame from twisting
      const b = v3.cross(T[i - 1], T[i]), bl = v3.len(b);
      if (bl > 1e-6) {
        const ax = v3.mul(b, 1 / bl), ang = Math.acos(clamp(v3.dot(T[i - 1], T[i]), -1, 1));
        const c = Math.cos(ang), s = Math.sin(ang);
        N = v3.add(v3.add(v3.mul(N, c), v3.mul(v3.cross(ax, N), s)), v3.mul(ax, v3.dot(ax, N) * (1 - c)));
      }
    }
    const B = v3.cross(T[i], N), row = [];
    for (let j = 0; j <= rs; j++) {
      const a = j / rs * TAU, d = v3.add(v3.mul(N, Math.cos(a)), v3.mul(B, Math.sin(a)));
      row.push(g.v(m, v3.add(pts[i], v3.mul(d, r)), d, len, a * r, 1));
    }
    rows.push(row);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < rs; j++) {
    const P = k => [g.data[k * STRIDE + 3], g.data[k * STRIDE + 4], g.data[k * STRIDE + 5]];
    const nn = v3.norm(v3.add(P(rows[i][j]), P(rows[i + 1][j + 1])));
    g.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], nn);
  }
  if (o.ends !== false) { sphere(g, pts[0], r, m0, { seg: rs, rings: rs >> 1 }); sphere(g, pts[n - 1], r, m0, { seg: rs, rings: rs >> 1 }); }
}

// A flat disc facing up (a pond's water, a plaza's floor).
export function disc(g, [cx, cy, cz], r, m0, o = {}) {
  const m = mat(m0), seg = o.seg ?? Math.max(16, Math.round(30 * Math.sqrt(r))), n = [0, 1, 0];
  const c = g.v(m, [cx, cy, cz], n, cx, cz, 1), ids = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, p = [cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]; ids.push(g.v(m, p, n, p[0], p[2], 1)); }
  for (let i = 0; i < seg; i++) g.tri(c, ids[i], ids[i + 1], n);
}

// A flat two-sided shape in the xy plane (petals, leaves, wings), for instancing; pts in order round it.
export function flat(g, pts, m0) {
  const m = mat({ ao: 1, ...m0 }), n = [0, 0, 1];
  const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  const ci = g.v(m, [c[0], c[1], 0], n, c[0], c[1], 1), ids = pts.map(p => g.v(m, [p[0], p[1], 0], n, p[0], p[1], 1));
  for (let i = 0; i < ids.length; i++) g.tri(ci, ids[i], ids[(i + 1) % ids.length], n);
}

// A flat polygon in world coordinates, seen from both sides (a pennant, a sign).
export function panel(g, pts, m0) {
  const m = mat(m0), n = v3.norm(v3.cross(v3.sub(pts[1], pts[0]), v3.sub(pts[2], pts[0])));
  for (const s of [1, -1]) {
    const nn = v3.mul(n, s), ids = pts.map(p => g.v(m, p, nn, p[0] + p[2], p[1], 1));
    for (let i = 1; i < ids.length - 1; i++) g.tri(ids[0], ids[i], ids[i + 1], nn);
  }
}

// A convex polygon in the xy plane pushed out along z from z0 to z1: a closed solid with flat faces
// (the floating triangle). o.cap: another material for the two ends.
export function prism(g, pts, z0, z1, m0, o = {}) {
  const m = mat({ ao: 1, ...m0 }), mc = o.cap ? mat({ ao: 1, ...m0, ...o.cap }) : m, n = pts.length;
  const c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nn = v3.norm([b[1] - a[1], a[0] - b[0], 0]);
    if (nn[0] * ((a[0] + b[0]) / 2 - c[0]) + nn[1] * ((a[1] + b[1]) / 2 - c[1]) < 0) nn = v3.mul(nn, -1);
    const ids = [[a, z0, 0], [b, z0, len], [b, z1, len], [a, z1, 0]].map(([p, z, du]) => g.v(m, [p[0], p[1], z], nn, u + du, z, 1));
    g.quad(ids[0], ids[1], ids[2], ids[3], nn);
    u += len;
  }
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    const nn = [0, 0, s], ci = g.v(mc, [c[0], c[1], z], nn, c[0], c[1], 1), ids = pts.map(p => g.v(mc, [p[0], p[1], z], nn, p[0], p[1], 1));
    for (let i = 0; i < n; i++) g.tri(ci, ids[i], ids[(i + 1) % n], nn);
  }
}
