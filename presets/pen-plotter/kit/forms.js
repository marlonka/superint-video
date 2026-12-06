// The machine's parts as meshes in the renderer's layout: boxes with eased edges and turned shapes,
// adapted from data-sculpture's kit/forms.js. Units are centimetres; materials are named (see
// MATERIALS in shaders.js) and their grain runs along the axis given.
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
