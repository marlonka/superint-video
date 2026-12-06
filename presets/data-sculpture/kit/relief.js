// A map you could lift off the table: the country laser-cut from birch plywood, the land around it from
// a thin sheet of cork, both laid on a board covered in wool felt (the sea). The outlines (Natural
// Earth, see land.js) are drawn into a canvas a hair soft; each sheet is cut along that drawing's middle
// line (marching squares), so its top is flat, its edge is a straight wall and the cut follows the
// coast smoothly between the cells. The laser leaves the plywood's cut edge burnt dark. North is away
// from the camera.
import { Geo, box } from './forms.js';
import { countries, find, mainBox } from './land.js';
import { lin } from './m.js';

const RAD = Math.PI / 180;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The board's thickness (cm): it stands on the paper, so its felt top is never in the paper's plane.
export const BOARD = 1.5;

// One cut sheet over a coverage grid (values 0..1 at the nodes, nx+1 by nz+1, cell cm apart, the grid
// centred on the origin): flat top at y1, wall down to y0. skip(i, j): leave a whole cell out (one that
// nothing will ever see). Corners sharper than about 50 degrees keep a crisp edge.
function cutSheet(g, cov, nx, nz, cell, y0, y1, mat, skip) {
  const N = nx + 1, BW = nx * cell, BD = nz * cell;
  const X = i => -BW / 2 + i * cell, Z = j => -BD / 2 + j * cell, UP = [0, 1, 0];
  const tops = new Map(), segs = [], ends = new Map();
  const top = (key, p) => { let id = tops.get(key); if (id === undefined) { id = g.v([p[0], y1, p[1]], UP, [1, 1, 1], 1, mat); tops.set(key, id); } return id; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const id = [j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i];
    const v = id.map(k => cov[k] - .5), inn = v.map(x => x > 0), nIn = inn.filter(Boolean).length;
    if (!nIn || (skip && skip(i, j))) continue;
    const P = [[X(i), Z(j)], [X(i + 1), Z(j)], [X(i + 1), Z(j + 1)], [X(i), Z(j + 1)]];
    if (nIn === 4) {
      const a = top('c' + id[0], P[0]), b = top('c' + id[1], P[1]), c = top('c' + id[2], P[2]), d = top('c' + id[3], P[3]);
      g.tri(a, b, c, UP); g.tri(a, c, d, UP);
      continue;
    }
    // the cell's grid edges: 0 bottom, 1 right, 2 top, 3 left, each keyed so neighbours share its point
    const ek = k => k === 0 ? 'h' + id[0] : k === 1 ? 'v' + id[1] : k === 2 ? 'h' + id[3] : 'v' + id[0];
    const at = k => { const b = (k + 1) % 4, t = v[k] / (v[k] - v[b]); return [P[k][0] + (P[b][0] - P[k][0]) * t, P[k][1] + (P[b][1] - P[k][1]) * t]; };
    const pt = q => q.c !== undefined ? { key: 'c' + id[q.c], p: P[q.c] } : { key: ek(q.e), p: at(q.e), cut: true };
    let polys;
    if (nIn === 2 && inn[0] === inn[2] && v[0] + v[1] + v[2] + v[3] <= 0) polys = [0, 1, 2, 3].filter(k => inn[k]).map(k => [{ e: (k + 3) % 4 }, { c: k }, { e: k }]);
    else { const poly = []; for (let k = 0; k < 4; k++) { if (inn[k]) poly.push({ c: k }); if (inn[k] !== inn[(k + 1) % 4]) poly.push({ e: k }); } polys = [poly]; }
    // the outward direction: down the coverage's slope in this cell
    const gu = (v[1] - v[0]) + (v[2] - v[3]), gv = (v[3] - v[0]) + (v[2] - v[1]);
    for (const poly of polys) {
      const q = poly.map(pt), ids = q.map(x => top(x.key, x.p));
      for (let k = 1; k < ids.length - 1; k++) g.tri(ids[0], ids[k], ids[k + 1], UP);
      for (let k = 0; k < q.length; k++) {
        const a = q[k], b = q[(k + 1) % q.length];
        if (!a.cut || !b.cut) continue;
        const dx = b.p[0] - a.p[0], dz = b.p[1] - a.p[1], len = Math.hypot(dx, dz);
        if (len < 1e-5) continue;
        let n = [dz / len, 0, -dx / len];
        if (n[0] * gu + n[2] * gv > 0) n = [-n[0], 0, -n[2]];
        const s = { a, b, n, len, i: segs.length };
        segs.push(s);
        for (const e of [a.key, b.key]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(s); }
      }
    }
  }
  // the wall: each cut segment a band from y0 to y1, normals shared along gentle bends
  const walls = new Map();
  const wall = (s, e) => {
    const o = ends.get(e.key).find(x => x !== s);
    const bend = o && s.n[0] * o.n[0] + s.n[2] * o.n[2] > .64;
    const key = bend ? e.key : e.key + '#' + s.i;
    let w = walls.get(key);
    if (!w) {
      let n = s.n;
      if (bend) { const m = [s.n[0] * s.len + o.n[0] * o.len, 0, s.n[2] * s.len + o.n[2] * o.len], l = Math.hypot(m[0], m[2]) || 1; n = [m[0] / l, 0, m[2] / l]; }
      w = [g.v([e.p[0], y0, e.p[1]], n, [1, 1, 1], .55, mat), g.v([e.p[0], y1, e.p[1]], n, [1, 1, 1], 1, mat)];
      walls.set(key, w);
    }
    return w;
  };
  for (const s of segs) {
    const [a0, a1] = wall(s, s.a), [b0, b1] = wall(s, s.b);
    g.tri(a0, b0, b1, s.n); g.tri(a0, b1, a1, s.n);
  }
  return g;
}

// S: the studio. Returns {country, BW, BD, top, at(lon, lat) -> [x, y, z] on the sheet there, xz(lon, lat)}.
export function relief(S, { country = 'Deutschland', long = 56, cell = .2, margin = .12, ply = 1.55, cork = .45, felt = '#3d4a57' } = {}) {
  const c = find(country) || find('Deutschland');
  const [lon0, lat0, lon1, lat1] = mainBox(c);
  const latC = (lat0 + lat1) / 2, lonC = (lon0 + lon1) / 2, k = Math.cos(latC * RAD);
  let w = (lon1 - lon0) * k, h = lat1 - lat0;
  const m = Math.max(w, h) * margin; w += 2 * m; h += 2 * m;
  // a board no flatter than 1.4 to 1 either way, the country in its middle
  if (w / h > 1.4) h = w / 1.4; else if (h / w > 1.4) w = h / 1.4;
  const scale = long / Math.max(w, h);
  const nx = Math.ceil(w * scale / cell), nz = Math.ceil(h * scale / cell), BW = nx * cell, BD = nz * cell;
  const xz = (lon, lat) => [(lon - lonC) * k * scale, -(lat - latC) * scale];
  const view = [lonC - w / 2 / k, latC - h / 2, lonC + w / 2 / k, latC + h / 2];
  const near = cc => cc.boxes.some(b => b[2] > view[0] - 1 && b[0] < view[2] + 1 && b[3] > view[1] - 1 && b[1] < view[3] + 1);

  // coverage of the drawn outlines at the grid's nodes, 0..1
  const cover = pick => {
    const cv = new OffscreenCanvas(nx + 1, nz + 1), g = cv.getContext('2d', { willReadFrequently: true });
    g.filter = 'blur(.8px)';
    g.setTransform(1 / cell, 0, 0, 1 / cell, BW / 2 / cell + .5, BD / 2 / cell + .5);
    g.fillStyle = '#fff';
    for (const cc of countries()) {
      if (!pick(cc) || !near(cc)) continue;
      for (const poly of cc.polys) {
        g.beginPath();
        for (const ring of poly) { ring.forEach(([lo, la], q) => { const [x, z] = xz(lo, la); if (q) g.lineTo(x, z); else g.moveTo(x, z); }); g.closePath(); }
        g.fill('evenodd');
      }
    }
    // the sheets stop a little inside the board's edge, with a clean cut
    const px = g.getImageData(0, 0, nx + 1, nz + 1).data, out = new Float32Array((nx + 1) * (nz + 1)), e = .9 / cell;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const edge = Math.min(i, j, nx - i, nz - j);
      out[j * (nx + 1) + i] = px[(j * (nx + 1) + i) * 4 + 3] / 255 * smooth(e - 1, e + 1, edge);
    }
    return out;
  };
  const own = cover(cc => cc === c), land = cover(() => true), N = nx + 1;
  const deep = (i, j) => own[j * N + i] > .97 && own[j * N + i + 1] > .97 && own[(j + 1) * N + i] > .97 && own[(j + 1) * N + i + 1] > .97;

  // the cork on the felt, the plywood on the cork (the cork under the plywood's middle is left out)
  const y0 = BOARD, y1 = BOARD + cork, y2 = y1 + ply;
  S.mesh(cutSheet(new Geo(), land, nx, nz, cell, y0, y1, { kind: 'cork', rough: .9 }, deep), { seed: 3.7 });
  S.mesh(cutSheet(new Geo(), own, nx, nz, cell, y1, y2, { kind: 'ply', rough: .62, axis: 'z' }), { seed: 2.7 });
  // the board under it, covered in felt
  S.mesh(box(new Geo(), [-BW / 2 - 1.2, 0, -BD / 2 - 1.2], [BW / 2 + 1.2, BOARD, BD / 2 + 1.2], { kind: 'felt', rough: 1 }, { ch: .25, footH: .5, aoFoot: .85, col: lin(felt) }), { cast: true });

  const sample = (a, x, z) => {
    const fi = Math.max(0, Math.min(nx - 1e-6, (x + BW / 2) / cell)), fj = Math.max(0, Math.min(nz - 1e-6, (z + BD / 2) / cell));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    return (a[j * N + i] * (1 - u) + a[j * N + i + 1] * u) * (1 - v) + (a[(j + 1) * N + i] * (1 - u) + a[(j + 1) * N + i + 1] * u) * v;
  };
  const height = (x, z) => sample(own, x, z) > .5 ? y2 : sample(land, x, z) > .5 ? y1 : y0;
  return { country: c, BW, BD, top: BOARD, xz, at: (lon, lat) => { const [x, z] = xz(lon, lat); return [x, height(x, z), z]; } };
}
