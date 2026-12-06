// The pieces of a data sculpture, as meshes in the studio renderer's layout: blocks and tiles with eased
// edges, turned discs, balls and peg figures, grooved base-ten blocks, plinths, and the paper sweep they
// stand on. Units are centimetres; a piece's origin is the middle of its footprint, on the floor, so a
// stack is a list of heights. Materials are named (see MATERIALS in shaders.js); the grain runs along
// the axis given, and every instance moves it by its seed.
import { STRIDE } from './engine.js';
import { v3, clamp } from './m.js';
import { MATERIALS, AXIS } from './shaders.js';

const WHITE = [1, 1, 1];

// mat: {kind, rough, axis ('x' | 'y' | 'z'), cell (groove spacing, cm), flags (2 unlit, 4 no room shade)}
export class Geo {
  constructor() { this.data = []; this.idx = []; }
  v(p, n, c, ao, mat) {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao,
      mat.rough ?? .6, (MATERIALS[mat.kind] ?? 0) + (AXIS[mat.axis || 'x'] ?? 0), mat.cell || 0, mat.flags || 0);
    return this.data.length / STRIDE - 1;
  }
  P(i) { return [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]]; }
  // a triangle turned to face its intended normal, so culling and lighting agree
  tri(a, b, c, n) {
    const g = v3.cross(v3.sub(this.P(b), this.P(a)), v3.sub(this.P(c), this.P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  // a flat convex polygon with one normal; ao per point from aoAt(p)
  poly(pts, n, c, mat, aoAt) {
    const ids = pts.map(p => this.v(p, n, c, aoAt ? aoAt(p) : 1, mat));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1], n);
  }
}

// A box with eased edges (a chamfer that catches a thin line of light), darker towards its foot so a
// stack reads as pieces laid on each other.
export function box(g, [x0, y0, z0], [x1, y1, z1], mat, { ch = .08, col = WHITE, aoFoot = .72, footH = .5 } = {}) {
  ch = Math.min(ch, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
  const lo = [x0, y0, z0], hi = [x1, y1, z1];
  const aoAt = p => aoFoot + (1 - aoFoot) * clamp((p[1] - y0) / Math.min(footH, (y1 - y0) * .9));
  const pt = (a, sa, b, sb, k, kv) => { const p = [0, 0, 0]; p[a] = sa > 0 ? hi[a] : lo[a]; p[b] = sb > 0 ? hi[b] - ch : lo[b] + ch; p[k] = kv; return p; };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, k = (a + 2) % 3, n = [0, 0, 0]; n[a] = s;
    const Q = (bs, ks) => { const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[b] = bs > 0 ? hi[b] - ch : lo[b] + ch; p[k] = ks > 0 ? hi[k] - ch : lo[k] + ch; return p; };
    g.poly([Q(-1, -1), Q(1, -1), Q(1, 1), Q(-1, 1)], n, col, mat, aoAt);
  }
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const k = 3 - a - b, n = [0, 0, 0]; n[a] = sa * .7071; n[b] = sb * .7071;
    const k0 = lo[k] + ch, k1 = hi[k] - ch;
    g.poly([pt(a, sa, b, sb, k, k0), pt(b, sb, a, sa, k, k0), pt(b, sb, a, sa, k, k1), pt(a, sa, b, sb, k, k1)], n, col, mat, aoAt);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const X = sx > 0 ? x1 : x0, Y = sy > 0 ? y1 : y0, Z = sz > 0 ? z1 : z0;
    g.poly([[X, Y - sy * ch, Z - sz * ch], [X - sx * ch, Y, Z - sz * ch], [X - sx * ch, Y - sy * ch, Z]], v3.norm([sx, sy, sz]), col, mat, aoAt);
  }
  return g;
}

// A turned shape around the y axis from a profile of [r, y, smooth?] points, bottom centre to top
// centre. Smooth points share their normal with both neighbouring bands; others make a crisp edge.
export function lathe(g, prof, mat, { seg = 40, col = WHITE, x = 0, y = 0, z = 0, aoFoot = .72, footH = .4 } = {}) {
  const segN = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
    segN.push([dy / l, -dr / l]); // outward normal in (r, y)
  }
  const y0 = prof[0][1];
  const aoAt = yy => aoFoot + (1 - aoFoot) * clamp((yy - y0) / footH);
  for (let i = 0; i < segN.length; i++) {
    const ends = [i, i + 1].map((j, e) => {
      let n = segN[i];
      if (prof[j][2] && segN[e ? i + 1 : i - 1]) { const m = segN[e ? i + 1 : i - 1]; n = [n[0] + m[0], n[1] + m[1]]; const l = Math.hypot(n[0], n[1]); n = [n[0] / l, n[1] / l]; }
      return { r: prof[j][0], y: prof[j][1], n };
    });
    const rings = ends.map(e => {
      const ids = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        ids.push(g.v([x + ca * e.r, y + e.y, z + sa * e.r], [ca * e.n[0], e.n[1], sa * e.n[0]], col, aoAt(e.y), mat));
      }
      return ids;
    });
    for (let k = 0; k < seg; k++) {
      const a = (k + .5) / seg * Math.PI * 2, n = [Math.cos(a) * segN[i][0], segN[i][1], Math.sin(a) * segN[i][0]];
      const [A, B] = rings;
      if (ends[1].r > 1e-6) g.tri(A[k], B[k], B[k + 1], n);
      if (ends[0].r > 1e-6) g.tri(A[k], B[k + 1], A[k + 1], n);
    }
  }
  return g;
}

// A disc (a coin, a tree slice, a counter) with eased rims.
export const discProfile = (r, h, e = .12) => {
  e = Math.min(e, h / 3, r / 3);
  return [[0, 0], [r - e, 0], [r, e], [r, h - e], [r - e, h], [0, h]];
};
// A ball resting on the floor.
export const ballProfile = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI; return [Math.cos(a) * r, r + Math.sin(a) * r, i > 0 && i < n]; });
// A turned figure, our own: a round head on a slim neck, sloping shoulders, a long body that widens a
// little to a flat foot. h is its height.
export const figureProfile = (h = 4) => {
  const s = h / 4, hr = .5 * s, hc = 3.45 * s, nr = .2 * s, t0 = -Math.acos(nr / hr);
  const P = [[0, 0], [.62 * s, 0], [.66 * s, .08 * s], [.6 * s, .5 * s, true], [.5 * s, 1.6 * s, true], [.45 * s, 2.3 * s, true],
    [.5 * s, 2.58 * s, true], [.32 * s, 2.78 * s, true], [nr, hc + Math.sin(t0) * hr - .02 * s, true]];
  for (let i = 0; i <= 12; i++) { const t = t0 + (Math.PI / 2 - t0) * i / 12; P.push([Math.cos(t) * hr, hc + Math.sin(t) * hr, i < 12]); }
  return P;
};

// The paper sweep: floor, a long cove and the wall behind, one sheet.
export function sweep(g, { width = 3000, front = 900, back = -60, cove = 60, height = 1200, mat = { kind: 'paper', rough: .9, flags: 0 }, col = WHITE } = {}) {
  const X = width / 2, rows = [];
  const pts = [[front, 0], [back, 0]];
  for (let i = 1; i <= 16; i++) { const a = i / 16 * Math.PI / 2; pts.push([back - Math.sin(a) * cove, cove - Math.cos(a) * cove]); }
  pts.push([back - cove, height]);
  // the sheet's normal faces the room: up on the floor, forward on the wall
  const nAt = i => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
    return [0, -dz / l, dy / l];
  };
  for (let i = 0; i < pts.length; i++) {
    const [zz, yy] = pts[i], n = nAt(i);
    rows.push([g.v([-X, yy, zz], n, col, 1, mat), g.v([X, yy, zz], n, col, 1, mat), n]);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const [a0, a1, n] = rows[i], [b0, b1] = rows[i + 1];
    g.tri(a0, a1, b1, n); g.tri(a0, b1, b0, n);
  }
  return g;
}

// A plinth: a block with a crisp top edge and a thin shadow gap at its foot.
export function plinth(g, w, d, h, mat, o = {}) {
  box(g, [-w / 2, .25, -d / 2], [w / 2, h, d / 2], mat, { ch: o.ch ?? .15, aoFoot: .8, footH: 2, col: o.col });
  box(g, [-w / 2 + .6, 0, -d / 2 + .6], [w / 2 - .6, .3, d / 2 - .6], { kind: 'plain', rough: .9 }, { ch: .05, col: [.03, .03, .03] });
  return g;
}

export const geoBox = (size, mat, o) => box(new Geo(), [-size[0] / 2, 0, -size[2] / 2], [size[0] / 2, size[1], size[2] / 2], mat, o);
export const geoLathe = (prof, mat, o) => lathe(new Geo(), prof, mat, o);
