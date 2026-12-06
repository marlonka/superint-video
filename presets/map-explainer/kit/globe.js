// The globe: the sea as a sphere that reads the coast maps, the land as tiles cut along the coasts and
// borders (raised a little, the countries that matter higher), borders, rivers, lakes and cities, light
// drawn on its surface or arcing over it, and the camera that flies from space down to a place. Units:
// the globe's radius is 100 (1 unit = 63.7 km); points are [lon, lat]. Builders return meshes for the
// renderer in engine.js; everything that moves is set per frame from time alone.
import { Engine, STRIDE } from './engine.js';
import { KINDS } from './shaders.js';
import { M, v3, lin, clamp, mix, smooth } from './m.js';
import * as G from './geo.js';
import { mainBox } from './geo.js';

export const R = 100, KM = G.EARTH_KM / R;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ geometry

// mat: {kind, rough, across, flags}; flags: 1 no shadow, 2 unlit, 4 no haze, 8 lifted with the tile
export class Geo {
  constructor() { this.data = []; this.idx = []; }
  v(p, n, c, a, mat) {
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], a, mat.rough ?? .6, KINDS[mat.kind] ?? 0, mat.across ?? 0, mat.flags || 0);
    return this.data.length / STRIDE - 1;
  }
  P(i) { return [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]]; }
  tri(a, b, c, n) {
    const g = v3.cross(v3.sub(this.P(b), this.P(a)), v3.sub(this.P(c), this.P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
}

/** A point of the globe h units above the sea. */
export const xyz = (lon, lat, h = 0) => v3.mul(G.unit(lon, lat), R + h);
/** The local frame at a point: up, east, north. */
export function frameAt(lon, lat) {
  const a = lon * D2R, b = lat * D2R;
  return { up: G.unit(lon, lat), east: [Math.cos(a), 0, -Math.sin(a)], north: [-Math.sin(b) * Math.sin(a), Math.cos(b), -Math.sin(b) * Math.cos(a)] };
}

/** The sea: a sphere of seg × seg/2 quads. */
export function seaGeo(seg = 256) {
  const g = new Geo(), mat = { kind: 'sea', rough: .2 }, rows = seg / 2;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
    const lon = -180 + 360 * i / seg, lat = 90 - 180 * j / rows, n = G.unit(lon, lat);
    g.v(v3.mul(n, R), n, [1, 1, 1], 1, mat);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    g.idx.push(a, c, b, b, c, d);
  }
  return g;
}

// ------------------------------------------------------------------ rasters

// Draw polygons (rings of [lon, lat]) into a canvas that covers box [lon0, lat0, lon1, lat1] with w × h
// pixels; copies at ±360 degrees cover rings that run over the date line.
function drawRings(g, box, w, h, polys) {
  const sx = w / (box[2] - box[0]), sy = h / (box[3] - box[1]);
  for (const rings of polys) for (const off of [-360, 0, 360]) {
    let x0 = 1e9, x1 = -1e9; for (const [x] of rings[0]) { x0 = Math.min(x0, x + off); x1 = Math.max(x1, x + off); }
    if (x1 < box[0] - 1 || x0 > box[2] + 1) continue;
    g.beginPath();
    for (const ring of rings) ring.forEach(([lo, la], q) => { const X = (lo + off - box[0]) * sx, Y = (box[3] - la) * sy; if (q) g.lineTo(X, Y); else g.moveTo(X, Y); });
    g.fill('evenodd');
  }
}
const canvas2d = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d', { willReadFrequently: true })]; };

/**
 * Land cover over box at the nodes of an nx × ny grid (node i at lon0 + i * dlon): Float32Array 0..1.
 * pick(country) chooses the countries; lakes are cut out; blur in pixels.
 */
export function cover(box, nx, ny, pick, { blur = .7, lakes = true, polys = null } = {}) {
  const w = nx + 1, h = ny + 1, [cv, g] = canvas2d(w, h);
  const bx = [box[0] - (box[2] - box[0]) / nx / 2, box[1] - (box[3] - box[1]) / ny / 2, box[2] + (box[2] - box[0]) / nx / 2, box[3] + (box[3] - box[1]) / ny / 2];
  g.filter = blur > 0 ? `blur(${blur}px)` : 'none';
  g.fillStyle = '#fff';
  for (const c of G.countries()) {
    if (!pick(c)) continue;
    if (!c.boxes.some(b => b[2] > box[0] - 2 && b[0] < box[2] + 2 && b[3] > box[1] - 2 && b[1] < box[3] + 2) && box[2] - box[0] < 359) continue;
    drawRings(g, bx, w, h, polys || c.polys);
  }
  if (lakes) { g.globalCompositeOperation = 'destination-out'; drawRings(g, bx, w, h, G.lakes().map(l => [l.ring])); g.globalCompositeOperation = 'source-over'; }
  const px = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = px[i * 4 + 3] / 255;
  return out;
}

/**
 * The coast map over box at w × h pixels, RGBA: r land cover (0..255), g the square root of the distance
 * to the nearest land over 1600 km (a chamfer distance with weights in km for each row), b the distance
 * inside a mountain range (km / 2) and a deserts (a soft mask); the regions are Natural Earth's.
 */
export function coastMap(box, w, h) {
  const [cv, g] = canvas2d(w, h);
  g.fillStyle = '#fff';
  for (const c of G.countries()) drawRings(g, box, w, h, c.polys);
  g.globalCompositeOperation = 'destination-out'; drawRings(g, box, w, h, G.lakes().map(l => [l.ring])); g.globalCompositeOperation = 'source-over';
  const px = g.getImageData(0, 0, w, h).data, N = w * h, d = new Float32Array(N), INF = 1e9;
  for (let i = 0; i < N; i++) d[i] = px[i * 4 + 3] > 127 ? 0 : INF;
  const dy = (box[3] - box[1]) / h * 111.2, dxAt = j => Math.max(.5, (box[2] - box[0]) / w * 111.2 * Math.cos((box[3] - (j + .5) * (box[3] - box[1]) / h) * D2R));
  const wrap = box[2] - box[0] >= 359;
  for (let pass = 0; pass < 2; pass++) {
    for (let jj = 0; jj < h; jj++) {
      const j = pass ? h - 1 - jj : jj, dx = dxAt(j), dd = Math.hypot(dx, dy), sj = pass ? 1 : -1;
      for (let ii = 0; ii < w; ii++) {
        const i = pass ? w - 1 - ii : ii, k = j * w + i;
        let v = d[k];
        const si = pass ? 1 : -1;
        const ni = wrap ? (i + si + w) % w : i + si;
        if (ni >= 0 && ni < w) v = Math.min(v, d[j * w + ni] + dx);
        const nj = j + sj;
        if (nj >= 0 && nj < h) {
          v = Math.min(v, d[nj * w + i] + dy);
          const a = wrap ? (i - 1 + w) % w : i - 1, b = wrap ? (i + 1) % w : i + 1;
          if (a >= 0 && a < w) v = Math.min(v, d[nj * w + a] + dd);
          if (b >= 0 && b < w) v = Math.min(v, d[nj * w + b] + dd);
        }
        d[k] = v;
      }
    }
  }
  // the mountain ranges as the distance inside them (km / 2, so up to 510 km), the deserts as a soft mask
  const pxKm = (box[2] - box[0]) / w * 111.2;
  const draw = (kind, blur) => {
    const [c2, g2] = canvas2d(w, h);
    g2.filter = blur > 0 ? `blur(${blur.toFixed(2)}px)` : 'none'; g2.fillStyle = '#fff';
    drawRings(g2, box, w, h, G.regions().filter(r => r.kind === kind).map(r => r.rings));
    return g2.getImageData(0, 0, w, h).data;
  };
  const mt = draw('m', 0), de = draw('d', Math.max(.6, 25 / pxKm));
  const din = new Float32Array(N);
  for (let i = 0; i < N; i++) din[i] = mt[i * 4 + 3] > 127 ? INF : 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let jj = 0; jj < h; jj++) {
      const j = pass ? h - 1 - jj : jj, dx = dxAt(j), dd = Math.hypot(dx, dy), sj = pass ? 1 : -1;
      for (let ii = 0; ii < w; ii++) {
        const i = pass ? w - 1 - ii : ii, k = j * w + i;
        let v = din[k];
        if (!v) continue;
        const ni = wrap ? (i + (pass ? 1 : -1) + w) % w : i + (pass ? 1 : -1);
        if (ni >= 0 && ni < w) v = Math.min(v, din[j * w + ni] + dx);
        const nj = j + sj;
        if (nj >= 0 && nj < h) {
          v = Math.min(v, din[nj * w + i] + dy);
          const a = wrap ? (i - 1 + w) % w : i - 1, b = wrap ? (i + 1) % w : i + 1;
          if (a >= 0 && a < w) v = Math.min(v, din[nj * w + a] + dd);
          if (b >= 0 && b < w) v = Math.min(v, din[nj * w + b] + dd);
        }
        din[k] = v;
      }
    }
  }
  const out = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    out[i * 4] = px[i * 4 + 3]; out[i * 4 + 1] = Math.round(Math.sqrt(Math.min(1, d[i] / 1600)) * 255);
    out[i * 4 + 2] = din[i] >= INF ? 255 : Math.min(255, Math.round(din[i] / 2)); out[i * 4 + 3] = de[i * 4 + 3];
  }
  return out;
}

// ------------------------------------------------------------------ cut tiles

// One tile sheet over a cover grid on the sphere (marching squares at `level`): flat top at h1 (its
// vertices flagged to lift with the tile), a wall down to h0. skip(i, j) leaves cells out.
function cutSheet(g, cov, box, nx, ny, h0, h1, mat, colour, { level = .5, skip = null, lift = true, range = null } = {}) {
  const N = nx + 1, dlon = (box[2] - box[0]) / nx, dlat = (box[3] - box[1]) / ny;
  const [i0, i1, j0, j1] = range || [0, nx, 0, ny];
  const LL = (i, j) => [box[0] + i * dlon, box[3] - j * dlat];
  const topMat = { ...mat, flags: (mat.flags || 0) | (lift ? 8 : 0) };
  const tops = new Map(), segs = [], ends = new Map();
  const top = (key, p) => { let id = tops.get(key); if (id === undefined) { const n = G.unit(p[0], p[1]); id = g.v(v3.mul(n, R + h1), n, colour, 1, topMat); tops.set(key, id); } return id; };
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const id = [j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i];
    const v = id.map(k => cov[k] - level), inn = v.map(x => x > 0), nIn = inn.filter(Boolean).length;
    if (!nIn || (skip && skip(i, j))) continue;
    const P = [LL(i, j), LL(i + 1, j), LL(i + 1, j + 1), LL(i, j + 1)];
    if (nIn === 4) {
      const a = top('c' + id[0], P[0]), b = top('c' + id[1], P[1]), c = top('c' + id[2], P[2]), d = top('c' + id[3], P[3]);
      const n = G.unit(P[0][0], P[0][1]);
      g.tri(a, b, c, n); g.tri(a, c, d, n);
      continue;
    }
    const ek = k => k === 0 ? 'h' + id[0] : k === 1 ? 'v' + id[1] : k === 2 ? 'h' + id[3] : 'v' + id[0];
    const at = k => { const b = (k + 1) % 4, t = v[k] / (v[k] - v[b]); return [P[k][0] + (P[b][0] - P[k][0]) * t, P[k][1] + (P[b][1] - P[k][1]) * t]; };
    const pt = q => q.c !== undefined ? { key: 'c' + id[q.c], p: P[q.c] } : { key: ek(q.e), p: at(q.e), cut: true };
    let polys;
    if (nIn === 2 && inn[0] === inn[2] && v[0] + v[1] + v[2] + v[3] <= 0) polys = [0, 1, 2, 3].filter(k => inn[k]).map(k => [{ e: (k + 3) % 4 }, { c: k }, { e: k }]);
    else { const poly = []; for (let k = 0; k < 4; k++) { if (inn[k]) poly.push({ c: k }); if (inn[k] !== inn[(k + 1) % 4]) poly.push({ e: k }); } polys = [poly]; }
    // the outward direction in the cell, as east and north parts (j runs south)
    const gu = (v[1] - v[0]) + (v[2] - v[3]), gv = -((v[3] - v[0]) + (v[2] - v[1]));
    for (const poly of polys) {
      const q = poly.map(pt), ids = q.map(x => top(x.key, x.p)), n = G.unit(q[0].p[0], q[0].p[1]);
      for (let k = 1; k < ids.length - 1; k++) g.tri(ids[0], ids[k], ids[k + 1], n);
      for (let k = 0; k < q.length; k++) {
        const a = q[k], b = q[(k + 1) % q.length];
        if (!a.cut || !b.cut) continue;
        const ma = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2], c = Math.cos(ma[1] * D2R);
        const de = (b.p[0] - a.p[0]) * c, dn = b.p[1] - a.p[1], len = Math.hypot(de, dn);
        if (len < 1e-7) continue;
        let ne = dn / len, nn = -de / len;
        if (ne * gu + nn * gv > 0) { ne = -ne; nn = -nn; }
        const s = { a, b, ne, nn, len, i: segs.length };
        segs.push(s);
        for (const e of [a.key, b.key]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(s); }
      }
    }
  }
  const walls = new Map(), wallMat = { ...mat, flags: mat.flags || 0 };
  const wall = (s, e) => {
    const o = ends.get(e.key).find(x => x !== s);
    const bend = o && s.ne * o.ne + s.nn * o.nn > .64;
    const key = bend ? e.key : e.key + '#' + s.i;
    let w = walls.get(key);
    if (!w) {
      let ne = s.ne, nn = s.nn;
      if (bend) { const me = s.ne * s.len + o.ne * o.len, mn = s.nn * s.len + o.nn * o.len, l = Math.hypot(me, mn) || 1; ne = me / l; nn = mn / l; }
      const F = frameAt(e.p[0], e.p[1]), n = v3.add(v3.mul(F.east, ne), v3.mul(F.north, nn));
      w = [g.v(v3.mul(F.up, R + h0), n, colour, .6, wallMat), g.v(v3.mul(F.up, R + h1), n, colour, 1, topMat)];
      walls.set(key, w);
    }
    return w;
  };
  for (const s of segs) {
    const [a0, a1] = wall(s, s.a), [b0, b1] = wall(s, s.b);
    const F = frameAt(s.a.p[0], s.a.p[1]), n = v3.add(v3.mul(F.east, s.ne), v3.mul(F.north, s.nn));
    g.tri(a0, b0, b1, n); g.tri(a0, b1, a1, n);
  }
  return g;
}

// ------------------------------------------------------------------ the world

// The stone tones of the land (by the atlas's map colouring, so neighbours differ a hair), the sea.
export const LAND = ['#d6c6a6', '#ccbb9a', '#dbccad', '#d1c09f', '#c8b694'].map(lin);

/**
 * The world for one scene. box: [lon0, lat0, lon1, lat1] where the land is cut finely (each country its
 * own tile, so borders show as joints and a tile can rise); cell: its grid in degrees; land: how far the
 * tiles stand above the sea (units). tint(c): a colour for a country (sRGB hex) or null.
 * Returns { tiles (by country index), heightAt(lon, lat), lift(i, h), ... }.
 */
export function world(E, { box = null, cell = .05, tint = () => null, land = .09, rivers = true, borders = true, coast = true, split = new Set() } = {}) {
  const sea = E.mesh(seaGeo(256), { pass: 'main', cull: true });
  const atm = E.mesh(atmGeo(), { pass: 'add', cull: true });
  const sky = E.mesh(skyGeo(), { pass: 'sky', cull: false });
  if (coast) {
    const GW = 2048, GH = 1024, gm = coastMap([-180, -90, 180, 90], GW, GH);
    if (box) {
      const aspect = (box[2] - box[0]) * Math.cos((box[1] + box[3]) / 2 * D2R) / (box[3] - box[1]);
      const rw = Math.round(Math.min(1600, 1600 * Math.min(1, aspect))), rh = Math.round(Math.min(1600, 1600 / Math.max(1, aspect)));
      E.coastMaps(gm, GW, GH, coastMap(box, rw, rh), rw, rh, box);
    } else E.coastMaps(gm, GW, GH);
  }
  // the land beyond the box: one sheet on a half-degree grid, each node coloured by its country; it
  // stops a little inside the box, where the box's own tiles (a hair higher) lie over it
  const gx = 720, gy = 360, gbox = [-180, -90, 180, 90], list = G.countries();
  const gcov = cover(gbox, gx, gy, () => true, { blur: .6 });
  const ids = idGrid(gbox, gx, gy);
  const inner = box ? [box[0] + .75, box[1] + .75, box[2] - .75, box[3] - .75] : null;
  const inBox = inner ? (i, j) => { const lon = -180 + (i + .5) * .5, lat = 90 - (j + .5) * .5; return lon > inner[0] && lon < inner[2] && lat > inner[1] && lat < inner[3]; } : null;
  const gl = new Geo();
  cutSheetColoured(gl, gcov, gbox, gx, gy, 0, land, { kind: 'land', rough: .9 }, ids, list, tint, inBox);
  const globalSheet = E.mesh(gl, { pass: 'main', cast: true });
  // the box: one tile per country, cut on the fine grid over the part of the box the country covers
  const tiles = new Map(), covs = [];
  let nx = 0, ny = 0;
  if (box) {
    nx = Math.round((box[2] - box[0]) / cell); ny = Math.round((box[3] - box[1]) / cell);
    const top = land * 1.006;
    for (const c of list) {
      // a country that should stand on its own (split) is cut in two: its main land, and the islands
      // and pieces far from it, which stay down
      const near = split.has(c.i) ? (() => { const m = mainBox(c); return b => b[2] > m[0] - 1.5 && b[0] < m[2] + 1.5 && b[3] > m[1] - 1.5 && b[1] < m[3] + 1.5; })() : null;
      for (const part of near ? ['main', 'rest'] : ['all']) {
        const polys = c.polys.filter((p, k) => part === 'all' || (part === 'main') === near(c.boxes[k]));
        const bs = c.boxes.filter((b, k) => (part === 'all' || (part === 'main') === near(b)) && b[2] > box[0] && b[0] < box[2] && b[3] > box[1] && b[1] < box[3]);
        if (!bs.length) continue;
        const i0 = Math.max(0, Math.floor((Math.min(...bs.map(b => b[0])) - box[0]) / cell) - 2), i1 = Math.min(nx, Math.ceil((Math.max(...bs.map(b => b[2])) - box[0]) / cell) + 2);
        const j0 = Math.max(0, Math.floor((box[3] - Math.max(...bs.map(b => b[3]))) / cell) - 2), j1 = Math.min(ny, Math.ceil((box[3] - Math.min(...bs.map(b => b[1]))) / cell) + 2);
        if (i1 <= i0 || j1 <= j0) continue;
        const cv = cover(box, nx, ny, x => x === c, { blur: .8, polys: part === 'all' ? null : polys });
        let any = false; for (let i = 0; i < cv.length; i++) if (cv[i] > .56) { any = true; break; }
        if (!any) continue;
        const t = tint(c), col = t ? lin(t) : LAND[c.col % LAND.length];
        const g = cutSheet(new Geo(), cv, box, nx, ny, 0, top, { kind: 'land', rough: .9 }, col, { level: .56, range: [i0, i1, j0, j1] });
        const m = E.mesh(g, { pass: 'main', cast: true, seed: c.i * .37 });
        m.lift = 0;
        if (part !== 'rest') tiles.set(c.i, { c, mesh: m, cov: cv });
        covs.push({ c, cv, mesh: m });
      }
    }
  }
  const heightAt = (lon, lat) => {
    if (box && lon > box[0] && lon < box[2] && lat > box[1] && lat < box[3]) {
      const fi = (lon - box[0]) / (box[2] - box[0]) * nx, fj = (box[3] - lat) / (box[3] - box[1]) * ny;
      const i = Math.min(nx, Math.max(0, Math.round(fi))), j = Math.min(ny, Math.max(0, Math.round(fj)));
      for (const { cv, mesh } of covs) if (cv[j * (nx + 1) + i] > .56) return land + (mesh.lift || 0);
      return 0;
    }
    const i = Math.round((lon + 180) * 2), j = Math.round((90 - lat) * 2);
    return gcov[Math.max(0, Math.min(gy, j)) * (gx + 1) + ((i % (gx + 1)) + gx + 1) % (gx + 1)] > .5 ? land : 0;
  };
  const bordersFar = borders ? E.mesh(borderGeo(box, land, 9, list), { pass: 'add' }) : null;
  const riversBox = rivers && box ? E.mesh(riverGeo(box, heightAt), { pass: 'main' }) : null;
  return { sea, atm, sky, globalSheet, tiles, heightAt, land, box, bordersFar, riversBox, lift: (i, h) => { const t = tiles.get(i); if (t) t.mesh.lift = h; } };
}

// The country index at each node of a grid (nearest country whose drawing covers it): Int16Array, -1 sea.
function idGrid(box, nx, ny) {
  const w = nx + 1, h = ny + 1, [cv, g] = canvas2d(w, h), list = G.countries();
  const bx = [box[0] - (box[2] - box[0]) / nx / 2, box[1] - (box[3] - box[1]) / ny / 2, box[2] + (box[2] - box[0]) / nx / 2, box[3] + (box[3] - box[1]) / ny / 2];
  // larger countries first, so small ones stay on top; each colour codes its index
  const order = list.slice().sort((a, b) => b.area - a.area);
  for (const c of order) { const k = c.i + 1; g.fillStyle = `rgb(${k & 255},${k >> 8},0)`; drawRings(g, bx, w, h, c.polys); }
  const px = g.getImageData(0, 0, w, h).data, out = new Int16Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 200) { const k = px[i * 4] + (px[i * 4 + 1] << 8) - 1; if (k >= 0 && k < list.length) out[i] = k; }
  return out;
}
// Like cutSheet, but every vertex takes the colour of the country under its node.
function cutSheetColoured(g, cov, box, nx, ny, h0, h1, mat, ids, list, tint, skip) {
  const cols = list.map(c => { const t = tint(c); return t ? lin(t) : LAND[c.col % 5]; });
  const near = (lon, lat) => {
    const i = Math.round((lon - box[0]) / (box[2] - box[0]) * nx), j = Math.round((box[3] - lat) / (box[3] - box[1]) * ny);
    for (let r = 0; r < 3; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const ii = ((i + di) % (nx + 1) + nx + 1) % (nx + 1), jj = Math.max(0, Math.min(ny, j + dj)), k = ids[jj * (nx + 1) + ii];
      if (k >= 0) return cols[k];
    }
    return LAND[0];
  };
  const sub = new Geo();
  cutSheet(sub, cov, box, nx, ny, h0, h1, mat, [1, 1, 1], { skip, lift: false });
  // recolour by position
  for (let v = 0; v < sub.data.length / STRIDE; v++) {
    const o = v * STRIDE, [lon, lat] = G.lonLat([sub.data[o], sub.data[o + 1], sub.data[o + 2]]), c = near(lon, lat);
    sub.data[o + 6] = c[0]; sub.data[o + 7] = c[1]; sub.data[o + 8] = c[2];
  }
  g.data = sub.data; g.idx = sub.idx;
  return g;
}

// The atmosphere: a shell a little larger than the globe; its rim glows (shaders.js).
export function atmGeo(seg = 128) {
  const g = new Geo(), mat = { kind: 'atmosphere' }, rows = seg / 2, r = R * 1.022;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
    const n = G.unit(-180 + 360 * i / seg, 90 - 180 * j / rows);
    g.v(v3.mul(n, r), n, [1, 1, 1], 1, mat);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; g.idx.push(a, c, b, b, c, d); }
  return g;
}
// The sky: a sphere round the eye (scenes move it there), drawn first.
export function skyGeo(seg = 48) {
  const g = new Geo(), mat = { kind: 'sky' }, rows = seg / 2;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const n = G.unit(-180 + 360 * i / seg, 90 - 180 * j / rows); g.v(n, v3.mul(n, -1), [1, 1, 1], 1, mat); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; g.idx.push(a, b, c, b, d, c); }
  return g;
}

// ------------------------------------------------------------------ lines on the land

// A flat ribbon along points [lon, lat] at height h(lon, lat) (units), w km wide. mat.kind 'glow'
// ribbons carry their length so far (thousands of km) in rough and -1 .. 1 across.
export function ribbon(g, pts, wKm, h, col, mat, alpha = 1) {
  const L = G.lengths(pts), w = wKm / KM / 2, out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const F = frameAt(pts[i][0], pts[i][1]), c = Math.cos(pts[i][1] * D2R);
    let de = (b[0] - a[0]) * c, dn = b[1] - a[1]; const l = Math.hypot(de, dn) || 1; de /= l; dn /= l;
    const side = v3.add(v3.mul(F.east, dn), v3.mul(F.north, -de));
    const H = typeof h === 'function' ? h(pts[i][0], pts[i][1]) : h;
    const p = v3.mul(F.up, R + H);
    const m1 = { ...mat, rough: L[i] / 1000, across: -1 }, m2 = { ...mat, rough: L[i] / 1000, across: 1 };
    out.push([g.v(v3.add(p, v3.mul(side, -w)), F.up, col, alpha, m1), g.v(v3.add(p, v3.mul(side, w)), F.up, col, alpha, m2), F.up]);
  }
  for (let i = 0; i + 1 < out.length; i++) { const [a0, a1, n] = out[i], [b0, b1] = out[i + 1]; g.tri(a0, a1, b1, n); g.tri(a0, b1, b0, n); }
  return { g, length: L[L.length - 1] };
}

function borderGeo(box, land, wKm, list) {
  const g = new Geo(), col = lin('#f4ead2'), mat = { kind: 'glow', flags: 4 };
  const out = ([lon, lat]) => !box || !(lon > box[0] && lon < box[2] && lat > box[1] && lat < box[3]);
  for (const b of G.lines().borders) {
    // the runs of the border outside the box (inside it, the joints between the tiles show the border)
    let run = [];
    for (const p of b.pts.concat([null])) {
      if (p && out(p)) { run.push(p); continue; }
      if (run.length > 1) ribbon(g, run, wKm, land + .012, col, mat, .1);
      run = [];
    }
  }
  return g;
}
function riverGeo(box, heightAt) {
  const g = new Geo(), col = lin("#7fa4a6"), mat = { kind: "line", rough: .5 };
  for (const r of G.rivers()) for (const line of r.lines) {
    const pts = line.filter(([lon, lat]) => lon > box[0] && lon < box[2] && lat > box[1] && lat < box[3]);
    if (pts.length < 2) continue;
    const fine = [];
    for (let i = 0; i + 1 < pts.length; i++) { const n = Math.max(1, Math.ceil(G.km(pts[i], pts[i + 1]) / 8)); for (let k = 0; k < n; k++) fine.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); }
    fine.push(pts[pts.length - 1]);
    ribbon(g, fine, r.rank <= 2 ? 3.2 : 2.2, (lon, lat) => Math.max(.001, heightAt(lon, lat)) + .006, col, mat, 1);
  }
  return g;
}

// ------------------------------------------------------------------ light over the globe

/** Points typed as "lon lat, lon lat, ..." (one line of a lane or route); bad pairs are left out. */
export const parsePts = s => String(s ?? '').split(',').map(x => x.trim().split(/\s+/).map(Number)).filter(p => p.length === 2 && p.every(Number.isFinite));

/**
 * A lane of light on the sea along points [lon, lat] (followed along great circles): a soft band wKm
 * wide and a bright line in it, `core` (a part of the width). Returns { band, line, pts, L, length }
 * (meshes in the 'add' pass; the head of the light rides on line).
 */
export function lane(E, pts, { wKm = 6, h = .004, col = '#f4a53c', core = '#ffe2b0', band = .22, line = 1, coreW = .16 } = {}) {
  const r = G.route(pts, 2.5), L = G.lengths(r);
  const gb = new Geo(), gl = new Geo();
  ribbon(gb, r, wKm, h, lin(col), { kind: 'glow', flags: 4 }, band);
  ribbon(gl, r, wKm * coreW, h + .001, lin(core), { kind: 'glow', flags: 4 }, line);
  return { band: E.mesh(gb, { pass: 'add', cull: false }), line: E.mesh(gl, { pass: 'add', cull: false }), pts: r, L, length: L[L.length - 1] };
}

/** A ship's wake behind a point at fraction t of a lane: a fading trail lenKm long. */
export function wake(g, ln, t, lenKm, wKm, h, col, alpha = 1, n = 10) {
  const d = t * ln.length;
  for (let k = 0; k <= n; k++) {
    const dk = d - lenKm * k / n;
    if (dk < 0) break;
    const a = G.along(ln.pts, ln.L, dk / ln.length), F = frameAt(a.p[0], a.p[1]), hd = a.heading * D2R;
    const side = v3.add(v3.mul(F.east, Math.cos(hd)), v3.mul(F.north, -Math.sin(hd)));
    const w = wKm / KM / 2 * (.35 + .65 * k / n), p = v3.mul(F.up, R + h), fade = alpha * (1 - k / n) * (1 - k / n);
    const i0 = g.v(v3.add(p, v3.mul(side, -w)), F.up, col, fade, { kind: 'glow', across: -1, flags: 4 });
    const i1 = g.v(v3.add(p, v3.mul(side, w)), F.up, col, fade, { kind: 'glow', across: 1, flags: 4 });
    if (k) g.idx.push(i0 - 2, i1 - 2, i1, i0 - 2, i1, i0);
  }
}

/** A great circle from a to b lifted into an arch `top` km high in its middle, as 3D points. */
export function archPoints(a, b, top, n = 64, h0 = .1) {
  return G.arc(a, b, n).map(([lon, lat], i) => { const t = i / n; return xyz(lon, lat, h0 + 4 * t * (1 - t) * top / KM); });
}
/** A ribbon along 3D points that faces the eye: w units wide; across -1 .. 1, length so far in rough. */
export function faceRibbon(g, P, w, eye, col, alpha = 1, from = 0, to = 1) {
  const n = P.length, L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + v3.len(v3.sub(P[i], P[i - 1])));
  const total = L[n - 1] || 1, ids = [];
  for (let i = 0; i < n; i++) {
    const t = L[i] / total;
    if (t < from - 1e-6 || t > to + 1e-6) { ids.push(null); continue; }
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], d = v3.norm(v3.sub(b, a)), view = v3.norm(v3.sub(eye, P[i]));
    const side = v3.norm(v3.cross(d, view)), mat = { kind: 'glow', rough: L[i] * KM / 1000, flags: 4 };
    ids.push([g.v(v3.add(P[i], v3.mul(side, -w / 2)), view, col, alpha, { ...mat, across: -1 }), g.v(v3.add(P[i], v3.mul(side, w / 2)), view, col, alpha, { ...mat, across: 1 })]);
  }
  for (let i = 0; i + 1 < n; i++) { if (!ids[i] || !ids[i + 1]) continue; const [a0, a1] = ids[i], [b0, b1] = ids[i + 1]; g.idx.push(a0, a1, b1, a0, b1, b0); }
  return total;
}
/** A soft disc of light lying on the surface at a point (for markers and city lights): r km. */
export function spot(g, lon, lat, rKm, h, col, alpha = 1, kind = 'glow', seg = 20) {
  const F = frameAt(lon, lat), p = v3.mul(F.up, R + h), r = rKm / KM;
  const c = g.v(p, F.up, col, alpha, { kind, across: 0, flags: 4 });
  const ring = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; ring.push(g.v(v3.add(p, v3.add(v3.mul(F.east, Math.cos(a) * r), v3.mul(F.north, Math.sin(a) * r))), F.up, col, alpha, { kind, across: 1, flags: 4 })); }
  for (let i = 0; i < seg; i++) g.idx.push(c, ring[i], ring[i + 1]);
}

/** The lights of the towns, seen on the night side: one soft spot each, larger for larger towns. */
export function townLights(E, { most = 3, scale = 1, h = .15 } = {}) {
  const g = new Geo(), col = lin('#ffc27a');
  for (const p of G.places()) {
    if (p.size > most) continue;
    const r = [42, 30, 21, 15][p.size] * scale;
    // (above the land tiles, so the land does not cut the lights)
    spot(g, p.lon, p.lat, r, h, col, [1, .7, .5, .35][p.size], 'lights', 12);
  }
  return E.mesh(g, { pass: 'add', cull: false });
}

/** A solid pin, a pillar or a ship's hull: simple shapes for instanced groups (unit size, +y up). */
export function cylinderGeo(seg = 24, mat = { kind: 'plain', rough: .35 }, col = [1, 1, 1]) {
  const g = new Geo();
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p = (a, y) => [Math.cos(a), y, Math.sin(a)], n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
    const v00 = g.v(p(a0, 0), n0, col, 1, mat), v01 = g.v(p(a0, 1), n0, col, 1, mat), v10 = g.v(p(a1, 0), n1, col, 1, mat), v11 = g.v(p(a1, 1), n1, col, 1, mat);
    g.tri(v00, v10, v11, v3.norm(v3.add(n0, n1))); g.tri(v00, v11, v01, v3.norm(v3.add(n0, n1)));
    const c = g.v([0, 1, 0], [0, 1, 0], col, 1, mat), t0 = g.v(p(a0, 1), [0, 1, 0], col, 1, mat), t1 = g.v(p(a1, 1), [0, 1, 0], col, 1, mat);
    g.tri(c, t0, t1, [0, 1, 0]);
  }
  return g;
}
export function hullGeo(mat = { kind: 'plain', rough: .4 }, col = [1, 1, 1]) {
  // a ship seen from above: a long hull, pointed bow toward +z, a low deckhouse at the stern
  const g = new Geo();
  const outline = [[0, 1], [.32, .62], [.34, -.86], [.26, -1], [-.26, -1], [-.34, -.86], [-.32, .62]];
  const box = (pts, y0, y1) => {
    const top = pts.map(([x, z]) => g.v([x, y1, z], [0, 1, 0], col, 1, mat));
    for (let i = 1; i < top.length - 1; i++) g.tri(top[0], top[i], top[i + 1], [0, 1, 0]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = v3.norm([b[1] - a[1], 0, -(b[0] - a[0])]);
      const nn = v3.dot(n, [a[0], 0, a[1]]) < 0 ? v3.mul(n, -1) : n;
      const p0 = g.v([a[0], y0, a[1]], nn, col, .6, mat), p1 = g.v([b[0], y0, b[1]], nn, col, .6, mat), p2 = g.v([b[0], y1, b[1]], nn, col, 1, mat), p3 = g.v([a[0], y1, a[1]], nn, col, 1, mat);
      g.tri(p0, p1, p2, nn); g.tri(p0, p2, p3, nn);
    }
  };
  box(outline, 0, .16);
  box([[.2, -.55], [.2, -.92], [-.2, -.92], [-.2, -.55]], .16, .36);
  return g;
}
/** The model matrix that stands a unit shape at a point: scale s (units), turned to heading (deg). */
export function standAt(lon, lat, h, s, heading = 0, sy = s) {
  const F = frameAt(lon, lat), a = heading * D2R;
  const fwd = v3.add(v3.mul(F.north, Math.cos(a)), v3.mul(F.east, Math.sin(a))), side = v3.cross(F.up, fwd);
  const p = v3.mul(F.up, R + h);
  return [side[0] * s, side[1] * s, side[2] * s, 0, F.up[0] * sy, F.up[1] * sy, F.up[2] * sy, 0, fwd[0] * s, fwd[1] * s, fwd[2] * s, 0, p[0], p[1], p[2], 1];
}

// ------------------------------------------------------------------ camera and light

/**
 * A view of a place: the camera looks at [lon, lat] from `range` km away, tilted `tilt` degrees from
 * straight down, facing `heading` (0 north, 90 east). fov: vertical, radians.
 */
export function look({ lon, lat, range, tilt = 0, heading = 0, fov = .55, h = 0 }) {
  const F = frameAt(lon, lat), a = heading * D2R, t = tilt * D2R;
  const fwd = v3.add(v3.mul(F.north, Math.cos(a)), v3.mul(F.east, Math.sin(a)));
  const at = v3.mul(F.up, R + h), r = range / KM;
  const eye = v3.add(at, v3.add(v3.mul(F.up, Math.cos(t) * r), v3.mul(fwd, -Math.sin(t) * r)));
  const up = v3.add(v3.mul(F.up, Math.sin(t)), v3.mul(fwd, Math.cos(t)));
  const alt = v3.len(eye) - R;
  const near = Math.max(.02, Math.min(alt * .3, r * .2)), far = Math.sqrt(Math.max(0, v3.dot(eye, eye) - R * R)) + R * 1.2 + r;
  return { eye, at, up, fov, near, far, range, lon, lat, tilt, heading, alt };
}
/** Between two views: the place along the great circle, the range on a log scale. */
export function between(a, b, t) {
  const k = clamp(t), p = G.arc([a.lon, a.lat], [b.lon, b.lat], 1);
  const mid = G.arc([a.lon, a.lat], [b.lon, b.lat], 64)[Math.round(k * 64)];
  let dh = b.heading - a.heading; while (dh > 180) dh -= 360; while (dh < -180) dh += 360;
  return look({ lon: mid[0], lat: mid[1], range: Math.exp(mix(Math.log(a.range), Math.log(b.range), k)), tilt: mix(a.tilt, b.tilt, k), heading: a.heading + dh * k, fov: mix(a.fov, b.fov, k) });
}
/** Shift the lens so the point the camera looks at lands at [fx, fy] of the frame (0..1, y down). */
export const aim = (cam, fx, fy) => ({ ...cam, shift: [fx - .5, .5 - fy] });

/**
 * Light and air for a view. The sun stands `az` degrees from north and `el` above the horizon at the
 * place `at` ([lon, lat]; the place looked at if not given), so it stays put while the camera moves.
 * Space shows above the horizon once the eye is high; haze grows with the distance from the eye.
 */
export function light(E, cam, { at = null, az = 235, el = 18, sun = 1, haze = 1, shadow = true, warm = 1 } = {}) {
  const [lon, lat] = at || [cam.lon, cam.lat];
  const F = frameAt(lon, lat), a = az * D2R, e = el * D2R;
  const dir = v3.norm(v3.add(v3.mul(F.up, Math.sin(e)), v3.mul(v3.add(v3.mul(F.north, Math.cos(a)), v3.mul(F.east, Math.sin(a))), Math.cos(e))));
  const low = 1 - smooth(8, 40, el);
  E.sun.dir = dir; E.sun.on = sun > .001 ? 1 : 0;
  E.sun.color = v3.mul(v3.mix([2.05, 1.92, 1.72], [2.3, 1.78, 1.22], low * warm), sun);
  const space = smooth(.6, 5, cam.alt);
  E.env.space = space; E.env.up = frameAt(cam.lon, cam.lat).up;
  E.env.haze = haze * .2 / Math.max(.3, cam.range / KM);
  E.env.horizon = v3.mix(lin('#b9c3c4'), lin('#d9b48d'), low * warm);
  E.env.zenith = v3.mix(lin('#2c5470'), lin('#1d3a52'), low);
  E.sun.center = cam.at; E.sun.radius = Math.max(1.5, cam.range / KM * 1.2);
  E.sun.shadow = shadow && cam.range < 4000;
  E.sun.tan = .012;
}
/** The smallest cap round points [lon, lat] (near enough): { lon, lat, km } (its centre and radius). */
export function capOf(pts) {
  let c = v3.norm(pts.reduce((m, p) => v3.add(m, G.unit(p[0], p[1])), [0, 0, 0]));
  for (let i = 0; i < 60; i++) {
    let far = null, d = -1;
    for (const p of pts) { const q = G.unit(p[0], p[1]), a = Math.acos(clamp(v3.dot(c, q), -1, 1)); if (a > d) { d = a; far = q; } }
    c = v3.norm(v3.add(c, v3.mul(v3.sub(far, c), 1 / (i + 2))));
  }
  const [lon, lat] = G.lonLat(c);
  return { lon, lat, km: Math.max(...pts.map(p => G.km([lon, lat], p))) };
}

/** Put the camera into the engine (and the sky round it). */
export function shoot(E, W, cam) {
  Object.assign(E.camera, cam);
  if (W && W.sky) W.sky.model = M.mul(M.T(cam.eye[0], cam.eye[1], cam.eye[2]), M.S((cam.near + cam.far) * .5));
}
/** Is a point (above the globe or on it) in sight from the eye, not hidden behind the globe? */
export function inSight(p, eye) {
  const d = v3.sub(p, eye), a = v3.dot(d, d), b = 2 * v3.dot(eye, d), c = v3.dot(eye, eye) - R * R, disc = b * b - 4 * a * c;
  if (disc <= 0) return true;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return !(t > 1e-4 && t < .999);
}
/** Is a point on the near side of the globe (not hidden behind it) from the eye? */
export const facing = (p, eye) => v3.dot(v3.norm(p), v3.sub(eye, p)) > -.02 * R;
