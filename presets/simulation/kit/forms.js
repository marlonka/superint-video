// The set and the creatures as meshes in the renderer's layout: turned shapes (the board, its rim),
// cut ellipsoids (shells, heads, grains) and tapered tubes (legs, feelers). Units are centimetres;
// materials are named (see MATERIALS in shaders.js). From this project's pen-plotter kit
// (presets/pen-plotter/kit/forms.js), itself adapted from data-sculpture's.
import { STRIDE } from './engine.js';
import { v3, clamp } from './m.js';
import { MATERIALS } from './shaders.js';

const WHITE = [1, 1, 1];

// mat: {kind, rough, flags (2 unlit, 4 no room shade, 8 not tinted by the instance)}
export class Geo {
  constructor() { this.data = []; this.idx = []; }
  v(p, n, c, ao, mat) {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao,
      mat.rough ?? .6, MATERIALS[mat.kind] ?? 0, mat.cell || 0, mat.flags || 0);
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

// An ellipsoid with radii r around c, from the latitude `cut` (sine, -1 is the bottom pole) to the
// top, closed below by a flat cap; darker towards its foot. For shells, heads and grains.
export function ellipsoid(g, c, r, mat, { seg = 24, rings = 10, col = WHITE, cut = -1, aoFoot = .55 } = {}) {
  const f0 = Math.asin(Math.max(-1, Math.min(1, cut))), grid = [];
  for (let i = 0; i <= rings; i++) {
    const f = f0 + (Math.PI / 2 - f0) * i / rings, cf = Math.cos(f), sf = Math.sin(f), row = [];
    const ao = aoFoot + (1 - aoFoot) * clamp((sf - cut) / Math.max(.2, 1 - cut) * 1.6);
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const n = v3.norm([cf * ca / r[0], sf / r[1], cf * sa / r[2]]);
      row.push(g.v([c[0] + r[0] * cf * ca, c[1] + r[1] * sf, c[2] + r[2] * cf * sa], n, col, ao, mat));
    }
    grid.push(row);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) {
    const A = grid[i][k], B = grid[i][k + 1], C = grid[i + 1][k + 1], D = grid[i + 1][k];
    const p = g.P(A), n = v3.norm([(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]]);
    g.tri(A, B, C, n); if (i < rings - 1) g.tri(A, C, D, n);
  }
  if (cut > -1) {
    const y = c[1] + r[1] * Math.sin(f0), rc = Math.cos(f0), pts = [];
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; pts.push([c[0] + r[0] * rc * Math.cos(a), y, c[2] + r[2] * rc * Math.sin(a)]); }
    g.poly(pts, [0, -1, 0], col, mat, () => aoFoot);
  }
  return g;
}

// A tube along a polyline of points, its radius going from r0 to r1, with a round end. For legs
// and feelers.
export function tube(g, pts, r0, r1, mat, { seg = 6, col = WHITE, ao = 1 } = {}) {
  const n = pts.length, frames = [];
  for (let i = 0; i < n; i++) {
    const d = v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    const up = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const u = v3.norm(v3.cross(d, up)), w = v3.cross(u, d);
    frames.push([u, w]);
  }
  const rings = pts.map((p, i) => {
    const r = r0 + (r1 - r0) * i / (n - 1), [u, w] = frames[i], ids = [];
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, nn = v3.add(v3.mul(u, Math.cos(a)), v3.mul(w, Math.sin(a)));
      ids.push(g.v(v3.add(p, v3.mul(nn, r)), nn, col, ao, mat));
    }
    return ids;
  });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const A = rings[i][k], B = rings[i][k + 1], C = rings[i + 1][k + 1], D = rings[i + 1][k];
    const nn = v3.norm(v3.sub(g.P(A), pts[i]));
    g.tri(A, B, C, nn); g.tri(A, C, D, nn);
  }
  // the far end: a small cone closing the tube
  const e = pts[n - 1], d = v3.norm(v3.sub(e, pts[n - 2])), tip = g.v(v3.add(e, v3.mul(d, r1)), d, col, ao, mat);
  for (let k = 0; k < seg; k++) g.tri(rings[n - 1][k], rings[n - 1][k + 1], tip, d);
  return g;
}
