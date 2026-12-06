// The model as meshes in the renderer's layout: prisms (a footprint lifted to a height: buildings,
// the base plate, bridges, a country cut from board) and balls (trees). Units are centimetres; a
// building's number rides in every vertex, so the projector can give it a colour of its own.
// From this project's simulation kit (presets/simulation/kit/forms.js), reduced to these shapes.
import { STRIDE } from './engine.js';
import { v3, clamp } from './m.js';
import { MATERIALS } from './shaders.js';
import { area, triangulate } from './geom.js';

const WHITE = [1, 1, 1];

// mat: {kind, rough, flags (2: the projector does not reach it, 4: no shade from the height map)};
// id: the building's number (0: none)
export class Geo {
  constructor() { this.data = []; this.idx = []; }
  v(p, n, c, ao, mat, id = 0) {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao,
      mat.rough ?? .8, MATERIALS[mat.kind] ?? 0, id, mat.flags || 0);
    return this.data.length / STRIDE - 1;
  }
  P(i) { return [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]]; }
  // a triangle turned to face its intended normal, so culling and lighting agree
  tri(a, b, c, n) {
    const g = v3.cross(v3.sub(this.P(b), this.P(a)), v3.sub(this.P(c), this.P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
}

/**
 * A footprint (points [x, z]) lifted from y0 to y1: its top, its walls and, with `bottom`, its
 * underside. round: the walls are smooth (a round tower). The walls darken towards their foot.
 */
export function prism(g, poly, y0, y1, mat, { col = WHITE, id = 0, round = false, bottom = false, aoFoot = .62, footH = .7 } = {}) {
  const n = poly.length;
  if (n < 3 || y1 <= y0) return g;
  const s = Math.sign(area(poly)) || 1;
  const up = [0, 1, 0], top = poly.map(p => g.v([p[0], y1, p[1]], up, col, 1, mat, id));
  for (const [a, b, c] of triangulate(poly)) g.tri(top[a], top[b], top[c], up);
  if (bottom) {
    const dn = [0, -1, 0], bot = poly.map(p => g.v([p[0], y0, p[1]], dn, col, aoFoot, mat, id));
    for (const [a, b, c] of triangulate(poly)) g.tri(bot[a], bot[b], bot[c], dn);
  }
  const aoAt = y => aoFoot + (1 - aoFoot) * clamp((y - y0) / footH);
  // outward normal of the side from a to b
  const out = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l * s, 0, -dx / l * s]; };
  let cx = 0, cz = 0; poly.forEach(p => { cx += p[0] / n; cz += p[1] / n; });
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-5) continue;
    const nf = out(a, b);
    const na = round ? v3.norm([a[0] - cx, 0, a[1] - cz]) : nf, nb = round ? v3.norm([b[0] - cx, 0, b[1] - cz]) : nf;
    const A = g.v([a[0], y0, a[1]], na, col, aoAt(y0), mat, id), B = g.v([b[0], y0, b[1]], nb, col, aoAt(y0), mat, id);
    const C = g.v([b[0], y1, b[1]], nb, col, aoAt(y1), mat, id), D = g.v([a[0], y1, a[1]], na, col, aoAt(y1), mat, id);
    g.tri(A, B, C, nf); g.tri(A, C, D, nf);
  }
  return g;
}

/** A ball of radius r round c (a tree's crown), a little darker underneath. */
export function ball(g, c, r, mat, { seg = 12, rings = 7, col = WHITE, id = 0 } = {}) {
  const grid = [];
  for (let i = 0; i <= rings; i++) {
    const f = -Math.PI / 2 + Math.PI * i / rings, cf = Math.cos(f), sf = Math.sin(f), row = [];
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, n = [cf * Math.cos(a), sf, cf * Math.sin(a)];
      row.push(g.v(v3.add(c, v3.mul(n, r)), n, col, .7 + .3 * (sf * .5 + .5), mat, id));
    }
    grid.push(row);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) {
    const A = grid[i][k], B = grid[i][k + 1], C = grid[i + 1][k + 1], D = grid[i + 1][k];
    const n = v3.norm(v3.sub(g.P(A), c));
    if (i > 0) g.tri(A, B, C, n);
    if (i < rings - 1) g.tri(A, C, D, n);
  }
  return g;
}
