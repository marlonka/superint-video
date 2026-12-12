// The diorama: ground on a grid of one-unit tiles at any height, houses and walls built from boxes and
// gables in pixel textures, sprites standing on it, lamps and fires, motes in the air, and the light of
// the hour. `makeDiorama()` builds it once and renders any moment of it; `orbit()` and `fit()` place the
// camera. One unit is 16 texels; a person is two units tall.
import { Engine, STRIDE } from './engine.js';
import { tiles, TILE, layer, atlas, SHEET, SPR, frameOf } from './pixels.js';
import { M, v3, lin, clamp, mix, smooth, hash, hash2, fbm } from './m.js';

const TX = 1 / 16; // a texel in units

// ------------------------------------------------------------------ geometry
class Geo {
  constructor() { this.data = []; this.idx = []; this.n = 0; }
  // a quad p0..p3 (counter-clockwise seen from the front) with uvs, layer, ao per corner, tint, emission, flags
  quad(P, N, UV, lay, ao = [1, 1, 1, 1], tint = [1, 1, 1], emit = 0, flags = 0) {
    for (let i = 0; i < 4; i++) this.data.push(P[i][0], P[i][1], P[i][2], N[0], N[1], N[2], UV[i][0], UV[i][1], lay, ao[i], tint[0], tint[1], tint[2], emit, flags, 0, 0, 0);
    const b = this.n; this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n += 4;
  }
}
const U = 1 / 4; // world units to texture repeats (a tile covers 4 units)

// The six faces of a box (bottom left out), textures aligned to the world so they join across boxes.
// sides: one tile name for all four, or {n, s, e, w}; vTop: measure the sides' v from the top edge.
function box(g, [x0, y0, z0], [x1, y1, z1], o = {}) {
  const top = o.top, side = o.side ?? o.top, t = o.tint || [1, 1, 1], em = o.emit ?? 0, fl = o.flags ?? 0;
  const S = k => typeof side === 'string' ? side : side[k];
  const vOf = y => o.vTop === false ? -y * U : (y1 - y) * U;
  if (top) g.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0 * U, z1 * U], [x1 * U, z1 * U], [x1 * U, z0 * U], [x0 * U, z0 * U]], layer(top), o.aoTop, t, em, fl);
  const ab = o.aoBottom ?? .78, A = [ab, ab, 1, 1];
  if (S('s')) g.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0 * U, vOf(y0)], [x1 * U, vOf(y0)], [x1 * U, vOf(y1)], [x0 * U, vOf(y1)]], layer(S('s')), A, t, em, fl);
  if (S('n')) g.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[-x1 * U, vOf(y0)], [-x0 * U, vOf(y0)], [-x0 * U, vOf(y1)], [-x1 * U, vOf(y1)]], layer(S('n')), A, t, em, fl);
  if (S('e')) g.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[-z1 * U, vOf(y0)], [-z0 * U, vOf(y0)], [-z0 * U, vOf(y1)], [-z1 * U, vOf(y1)]], layer(S('e')), A, t, em, fl);
  if (S('w')) g.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[z0 * U, vOf(y0)], [z1 * U, vOf(y0)], [z1 * U, vOf(y1)], [z0 * U, vOf(y1)]], layer(S('w')), A, t, em, fl);
}

// ------------------------------------------------------------------ the builder
// Everything a scene puts into its world before the first frame.
export class Diorama {
  constructor(nx, nz, { x0 = -nx / 2, z0 = -nz / 2, base = -4 } = {}) {
    this.nx = nx; this.nz = nz; this.x0 = x0; this.z0 = z0; this.base = base;
    this.h = new Float32Array(nx * nz); this.top = new Array(nx * nz).fill('grass'); this.side = new Array(nx * nz).fill(null);
    this.water = new Uint8Array(nx * nz); this.level = 0;
    this.geo = { main: new Geo() }; this.cur = 'main';
    this.sprites = []; this.lights = []; this.motes = []; this.smokes = []; this.shafts = []; this.fires = [];
  }
  // --- ground
  idx(i, j) { return i >= 0 && j >= 0 && i < this.nx && j < this.nz ? j * this.nx + i : -1; }
  cellOf(x, z) { return [Math.floor(x - this.x0), Math.floor(z - this.z0)]; }
  // fill a rectangle of cells (world coordinates, inclusive of x0/z0, exclusive of x1/z1)
  fill(x0, z0, x1, z1, { h, top, side } = {}) {
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const [i, j] = this.cellOf(x + .5, z + .5), k = this.idx(i, j); if (k < 0) continue;
      if (h !== undefined) this.h[k] = h; if (top) this.top[k] = top; if (side !== undefined) this.side[k] = side;
    }
    return this;
  }
  // paint cells within `w` of a polyline (a road, a path, a stream)
  path(pts, w, top, { h, side } = {}) {
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.x0 + i + .5, z = this.z0 + j + .5;
      let best = 1e9;
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], dx = bx - ax, dz = bz - az;
        const u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
        best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
      }
      const wob = (hash2(i, j) - .5) * .5;
      if (best < w + wob) { const k = this.idx(i, j); this.top[k] = top; if (h !== undefined) this.h[k] = h; if (side !== undefined) this.side[k] = side; }
    }
    return this;
  }
  // water over the cells in a rectangle: the bed sinks below the level
  pond(x0, z0, x1, z1, level = 0, depth = .6) {
    this.level = level;
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const [i, j] = this.cellOf(x + .5, z + .5), k = this.idx(i, j); if (k < 0) continue;
      this.water[k] = 1; this.h[k] = level - depth; this.top[k] = 'sand'; this.side[k] = 'dirt';
    }
    return this;
  }
  heightAt(x, z) { const [i, j] = this.cellOf(x, z), k = this.idx(i, j); return k < 0 ? 0 : this.h[k]; }
  // --- structures (into the current group: 'main' unless a scene moves a group)
  group(name) { this.cur = name; if (!this.geo[name]) this.geo[name] = new Geo(); return this; }
  box(a, b, o) { box(this.geo[this.cur], a, b, o); return this; }
  // A gable roof over [x0, x1] × [z0, z1] from eave height y, rising h; ridge along x ('x') or z ('z').
  gable(x0, z0, x1, z1, y, h, { axis = 'x', roof = 'roof', wall = 'plaster', over = .4, edge = 'timber' } = {}) {
    const g = this.geo[this.cur], L = layer(roof), W = layer(wall), E = layer(edge), th = .18;
    if (axis === 'x') {
      const zm = (z0 + z1) / 2, a = x0 - over * .6, b = x1 + over * .6, zs = z1 + over, zn = z0 - over, slope = h / ((z1 - z0) / 2), ys = y - over * slope;
      const run = Math.hypot(zs - zm, y + h - ys);
      // south and north slopes (v down from the ridge)
      g.quad([[a, ys, zs], [b, ys, zs], [b, y + h, zm], [a, y + h, zm]], v3.norm([0, zs - zm, h + over * slope]), [[a * U, run * U], [b * U, run * U], [b * U, 0], [a * U, 0]], L);
      g.quad([[b, ys, zn], [a, ys, zn], [a, y + h, zm], [b, y + h, zm]], v3.norm([0, zm - zn, -(h + over * slope)]), [[-b * U, run * U], [-a * U, run * U], [-a * U, 0], [-b * U, 0]], L);
      // eaves boards: the thickness of the roof
      g.quad([[a, ys - th, zs], [b, ys - th, zs], [b, ys, zs], [a, ys, zs]], [0, 0, 1], [[a * U, 0], [b * U, 0], [b * U, th * U], [a * U, th * U]], E, [.8, .8, 1, 1]);
      g.quad([[b, ys - th, zn], [a, ys - th, zn], [a, ys, zn], [b, ys, zn]], [0, 0, -1], [[a * U, 0], [b * U, 0], [b * U, th * U], [a * U, th * U]], E, [.8, .8, 1, 1]);
      // gable ends: wall triangles, and the roof's edge along them
      for (const [x, s] of [[x0, -1], [x1, 1]]) {
        const p = s > 0 ? [[x, y, z1], [x, y, z0], [x, y + h, zm], [x, y + h, zm]] : [[x, y, z0], [x, y, z1], [x, y + h, zm], [x, y + h, zm]];
        g.quad(p, [s, 0, 0], p.map(q => [(s > 0 ? -q[2] : q[2]) * U, (y + h - q[1]) * U]), W, [.9, .9, 1, 1]);
        const xe = s > 0 ? b : a;
        for (const [zA, zB] of [[zs, zm], [zm, zn]]) {
          const yA = zA === zm ? y + h : ys, yB = zB === zm ? y + h : ys;
          const P = s > 0 ? [[xe, yA - th, zA], [xe, yB - th, zB], [xe, yB, zB], [xe, yA, zA]] : [[xe, yB - th, zB], [xe, yA - th, zA], [xe, yA, zA], [xe, yB, zB]];
          g.quad(P, [s, 0, 0], [[0, 0], [1, 0], [1, th * U], [0, th * U]], E);
        }
      }
    } else {
      const xm = (x0 + x1) / 2, a = z0 - over * .6, b = z1 + over * .6, xe = x1 + over, xw = x0 - over, slope = h / ((x1 - x0) / 2), ye = y - over * slope;
      const run = Math.hypot(xe - xm, y + h - ye);
      g.quad([[xe, ye, b], [xe, ye, a], [xm, y + h, a], [xm, y + h, b]], v3.norm([h + over * slope, xe - xm, 0]), [[-b * U, run * U], [-a * U, run * U], [-a * U, 0], [-b * U, 0]], L);
      g.quad([[xw, ye, a], [xw, ye, b], [xm, y + h, b], [xm, y + h, a]], v3.norm([-(h + over * slope), xm - xw, 0]), [[a * U, run * U], [b * U, run * U], [b * U, 0], [a * U, 0]], L);
      g.quad([[xe, ye - th, b], [xe, ye - th, a], [xe, ye, a], [xe, ye, b]], [1, 0, 0], [[0, 0], [1, 0], [1, th * U], [0, th * U]], E, [.8, .8, 1, 1]);
      g.quad([[xw, ye - th, a], [xw, ye - th, b], [xw, ye, b], [xw, ye, a]], [-1, 0, 0], [[0, 0], [1, 0], [1, th * U], [0, th * U]], E, [.8, .8, 1, 1]);
      for (const [z, s] of [[z0, -1], [z1, 1]]) {
        const p = s > 0 ? [[x0, y, z], [x1, y, z], [xm, y + h, z], [xm, y + h, z]] : [[x1, y, z], [x0, y, z], [xm, y + h, z], [xm, y + h, z]];
        g.quad(p, [0, 0, s], p.map(q => [(s > 0 ? q[0] : -q[0]) * U, (y + h - q[1]) * U]), W, [.9, .9, 1, 1]);
        const ze = s > 0 ? b : a;
        for (const [xA, xB] of [[xw, xm], [xm, xe]]) {
          const yA = xA === xm ? y + h : ye, yB = xB === xm ? y + h : ye;
          const P = s > 0 ? [[xA, yA - th, ze], [xB, yB - th, ze], [xB, yB, ze], [xA, yA, ze]] : [[xB, yB - th, ze], [xA, yA - th, ze], [xA, yA, ze], [xB, yB, ze]];
          g.quad(P, [0, 0, s], [[0, 0], [1, 0], [1, th * U], [0, th * U]], E);
        }
      }
    }
    return this;
  }
  // A flat picture on a wall (window, door): centre x, bottom y, z of the wall, size in units, facing
  // 's' | 'n' | 'e' | 'w'; tex is the tile and rect [x, y, w, h] the texels used. glow: windows light at night.
  decal(x, y, z, w, h, face, tex, rect, { glow = 0 } = {}) {
    const g = this.geo[this.cur], L = layer(tex), [tx, ty, tw, th] = rect, e = .025;
    const u0 = tx / TILE, u1 = (tx + tw) / TILE, v0 = ty / TILE, v1 = (ty + th) / TILE;
    const UV = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], fl = glow ? 1 + 4 * Math.floor(16 * hash2(x + z * 7, y)) : 0;
    if (face === 's') g.quad([[x - w / 2, y, z + e], [x + w / 2, y, z + e], [x + w / 2, y + h, z + e], [x - w / 2, y + h, z + e]], [0, 0, 1], UV, L, undefined, undefined, glow, fl);
    if (face === 'n') g.quad([[x + w / 2, y, z - e], [x - w / 2, y, z - e], [x - w / 2, y + h, z - e], [x + w / 2, y + h, z - e]], [0, 0, -1], UV, L, undefined, undefined, glow, fl);
    if (face === 'e') g.quad([[x + e, y, z + w / 2], [x + e, y, z - w / 2], [x + e, y + h, z - w / 2], [x + e, y + h, z + w / 2]], [1, 0, 0], UV, L, undefined, undefined, glow, fl);
    if (face === 'w') g.quad([[x - e, y, z - w / 2], [x - e, y, z + w / 2], [x - e, y + h, z + w / 2], [x - e, y + h, z - w / 2]], [-1, 0, 0], UV, L, undefined, undefined, glow, fl);
    return this;
  }
  // --- things standing on it
  // a sprite: name of a sprite in pixels.js, foot at (x, y, z); y defaults to the ground there
  sprite(name, x, z, o = {}) {
    const y = o.y ?? this.heightAt(x, z);
    this.sprites.push({ name, x, y, z, ...o });
    return this;
  }
  // lamps glow by night (lamp: true) and fires burn always; both light what is near them
  // foot + up: a light carried by a sprite stays on it when sprites lean toward the camera
  light(pos, color, radius = 6, o = {}) {
    this.lights.push({ pos, color: v3.mul(lin(color), o.power ?? 1), radius, lamp: o.lamp ?? true, flicker: o.flicker ?? 0, k: o.k ?? .5, halo: o.halo ?? .8, phase: o.phase ?? pos[0] * 3.1 + pos[2], up: o.up ?? 0 });
    return this;
  }
  // drifting motes in a box: 'firefly', 'dust', 'ember' (rises from a point), 'leaf', 'petal' (fall)
  mote(kind, [x0, y0, z0, x1, y1, z1], n, seed = 1) { this.motes.push({ kind, box: [x0, y0, z0, x1, y1, z1], n, seed }); return this; }
  smoke(pos, o = {}) { this.smokes.push({ pos, n: o.n ?? 7, rate: o.rate ?? .5, phase: o.phase ?? pos[0] }); return this; }
  // a shaft of light from a gap in the canopy or a window high up
  shaft(at, w = 1.2, strength = 1) { this.shafts.push({ at, w, strength }); return this; }

  // --- meshes
  _ground() {
    const g = new Geo(), { nx, nz, x0, z0 } = this;
    const H = (i, j) => { const k = this.idx(i, j); return k < 0 ? null : this.h[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = this.idx(i, j), h = this.h[k], top = this.top[k];
      if (!top || top === 'none') continue;
      const X0 = x0 + i, X1 = X0 + 1, Z0 = z0 + j, Z1 = Z0 + 1;
      // corner shade from higher neighbours
      const hi = (di, dj) => { const q = H(i + di, j + dj); return q !== null && q > h + .3 ? 1 : 0; };
      const ao = (a, b, c) => 1 - .14 * (hi(...a) + hi(...b)) - .08 * hi(...c);
      const AO = [ao([-1, 0], [0, 1], [-1, 1]), ao([1, 0], [0, 1], [1, 1]), ao([1, 0], [0, -1], [1, -1]), ao([-1, 0], [0, -1], [-1, -1])];
      const n = fbm(X0 * .13, Z0 * .13, 2), tint = [.93 + n * .14, .93 + n * .14, .93 + n * .12];
      g.quad([[X0, h, Z1], [X1, h, Z1], [X1, h, Z0], [X0, h, Z0]], [0, 1, 0], [[X0 * U, Z1 * U], [X1 * U, Z1 * U], [X1 * U, Z0 * U], [X0 * U, Z0 * U]], layer(top), AO, tint);
      // sides down to lower neighbours (or to the base at the edge of the world)
      const sideOf = () => this.side[k] || (top === 'grass' || top === 'meadow' || top === 'farmland' ? 'grassSide' : top === 'cobble' || top === 'flags' ? 'brick' : top === 'sand' ? 'sand' : 'dirt');
      const sd = sideOf();
      for (const [di, dj, face] of [[0, 1, 's'], [0, -1, 'n'], [1, 0, 'e'], [-1, 0, 'w']]) {
        const q = H(i + di, j + dj), lo = q === null ? this.base : q;
        if (lo >= h - 1e-3) continue;
        const ground = q !== null;
        // a bank down to water is wet earth (a lit grass fringe there reads as a glowing line)
        const wet = ground && this.water[this.idx(i + di, j + dj)];
        // the top band takes the side texture; deeper than four units the plain one below it
        const cut = sd === 'grassSide' && !wet ? Math.max(lo, h - 4) : lo;
        const segs = [[cut, h, wet ? 'dirt' : sd]];
        if (cut > lo) segs.push([lo, cut, 'dirt']);
        for (const [ya, yb, tex] of segs) {
          const bx0 = face === 'e' ? X1 : X0, bx1 = face === 'w' ? X0 : X1, bz0 = face === 's' ? Z1 : Z0, bz1 = face === 'n' ? Z0 : Z1;
          // v runs from the top of each band, so the grass fringe sits at the edge
          box(g, [bx0, ya, bz0], [bx1, yb, bz1], { side: { [face]: tex }, aoBottom: ground && ya === lo ? .62 : 1, tint: wet ? v3.mul(tint, .62) : tint });
        }
      }
    }
    // beyond the edge to the south, east and west the meadow goes on at the height of the edge, plain:
    // a far camera (a tall frame fitted round the whole village) then never looks into the void
    const L = 160, skirt = (P, tint) => g.quad(P, [0, 1, 0], P.map(([x, , z]) => [x * U, z * U]), layer('grass'), undefined, tint);
    const tintAt = (x, z) => { const n = fbm(x * .13, z * .13, 2); return [.86 + n * .1, .86 + n * .1, .86 + n * .08]; };
    for (let i = 0; i < nx; i++) {
      const X0 = x0 + i, X1 = X0 + 1, Z1 = z0 + nz, h = this.h[this.idx(i, nz - 1)];
      skirt([[X0, h, Z1 + L], [X1, h, Z1 + L], [X1, h, Z1], [X0, h, Z1]], tintAt(X0, Z1));
    }
    for (let j = 0; j < nz; j++) {
      const Z0 = z0 + j, Z1 = Z0 + 1;
      const he = this.h[this.idx(nx - 1, j)], hw = this.h[this.idx(0, j)], XE = x0 + nx, XW = x0;
      skirt([[XE, he, Z1], [XE + L, he, Z1], [XE + L, he, Z0], [XE, he, Z0]], tintAt(XE, Z0));
      skirt([[XW - L, hw, Z1], [XW, hw, Z1], [XW, hw, Z0], [XW - L, hw, Z0]], tintAt(XW, Z0));
    }
    {
      const Z1 = z0 + nz, XE = x0 + nx, XW = x0, he = this.h[this.idx(nx - 1, nz - 1)], hw = this.h[this.idx(0, nz - 1)];
      skirt([[XE, he, Z1 + L], [XE + L, he, Z1 + L], [XE + L, he, Z1], [XE, he, Z1]], tintAt(XE, Z1));
      skirt([[XW - L, hw, Z1 + L], [XW, hw, Z1 + L], [XW, hw, Z1], [XW - L, hw, Z1]], tintAt(XW, Z1));
    }
    // water
    const w = new Geo();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = this.idx(i, j); if (!this.water[k]) continue;
      const X0 = x0 + i, X1 = X0 + 1, Z0 = z0 + j, Z1 = Z0 + 1, y = this.level;
      w.quad([[X0, y, Z1], [X1, y, Z1], [X1, y, Z0], [X0, y, Z0]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], 0);
    }
    return { g, w };
  }
}

// ------------------------------------------------------------------ the hour
// Keyframes of light from dawn (0) over noon (.3), the golden hour (.6) and dusk (.8) to night (1).
// az: the sun's angle from the camera's view (degrees, negative from the left); el: its height.
const HOURS = [
  { t: 0, az: -78, el: 9, sun: ['#ffc9a0', 2.2], zen: '#4b6aa8', hor: '#f5b48e', low: '#6a5a6a', glow: ['#ffb080', .5], fog: ['#c9a6a8', .014],
    up: ['#a8b4e0', .42], dn: ['#8a6a5a', .2], lamps: .25, stars: 0, moon: 0, bloom: .14, exp: 1.05, sat: 1.08, lift: [.02, .0, .04], gain: [1.02, .97, .98] },
  { t: .3, az: -48, el: 52, sun: ['#fff1dc', 3.1], zen: '#3a7fd6', hor: '#bfe1f2', low: '#7a8a8a', glow: ['#fff0d0', .3], fog: ['#b4cfe2', .012],
    up: ['#9cc2ec', .55], dn: ['#8a7a58', .26], lamps: 0, stars: 0, moon: 0, bloom: .08, exp: 1, sat: 1.03, lift: [.0, .01, .03], gain: [1.01, 1, .98] },
  { t: .6, az: 58, el: 13, sun: ['#ffb566', 3.4], zen: '#4f79bf', hor: '#ffd08e', low: '#8a6a5a', glow: ['#ffb060', .9], fog: ['#d8a878', .016],
    up: ['#9fb0d8', .42], dn: ['#9a6a4a', .22], lamps: .15, stars: 0, moon: 0, bloom: .16, exp: 1.02, sat: 1.14, lift: [.03, .0, .04], gain: [1.05, .98, .9] },
  { t: .8, az: 70, el: -3, sun: ['#ff8a5a', .6], zen: '#1b2558', hor: '#f08a58', low: '#2a2440', glow: ['#ff7a4a', 1.1], fog: ['#3c3a66', .02],
    up: ['#4c5aa0', .36], dn: ['#30283e', .14], lamps: .85, stars: .3, moon: .3, bloom: .24, exp: 1.08, sat: 1.1, lift: [.03, .01, .07], gain: [1.03, .96, .97] },
  { t: 1, az: -35, el: 38, sun: ['#9fb6ff', .55], zen: '#070d22', hor: '#1d2950', low: '#0c1020', glow: ['#5a70b0', .25], fog: ['#141d3a', .02],
    up: ['#3a4c8a', .3], dn: ['#1a1a2a', .12], lamps: 1, stars: 1, moon: 1, bloom: .3, exp: 1.12, sat: 1.06, lift: [.01, .02, .06], gain: [.95, .98, 1.06] },
];
function hourAt(t) {
  t = clamp(t);
  let i = 0; while (i < HOURS.length - 2 && t > HOURS[i + 1].t) i++;
  const a = HOURS[i], b = HOURS[i + 1], u = smooth(a.t, b.t, t);
  const c = (x, y) => v3.mix(lin(x), lin(y), u), n = (x, y) => mix(x, y, u);
  const cc = (x, y) => v3.mul(c(x[0], y[0]), n(x[1], y[1]));
  return {
    az: n(a.az, b.az), el: n(a.el, b.el), sun: cc(a.sun, b.sun), zen: c(a.zen, b.zen), hor: c(a.hor, b.hor), low: c(a.low, b.low), glow: cc(a.glow, b.glow),
    fogCol: c(a.fog[0], b.fog[0]), fogDen: n(a.fog[1], b.fog[1]), up: cc(a.up, b.up), dn: cc(a.dn, b.dn), lamps: n(a.lamps, b.lamps), stars: n(a.stars, b.stars), moon: n(a.moon, b.moon),
    bloom: n(a.bloom, b.bloom), exp: n(a.exp, b.exp), sat: n(a.sat, b.sat), lift: v3.mix(a.lift, b.lift, u), gain: v3.mix(a.gain, b.gain, u), night: smooth(.8, .95, t),
  };
}
export const LAMP = '#ffb45e';

// ------------------------------------------------------------------ making and rendering
// build(D) fills a Diorama; frame(t, {cam, hour, sprites, groups, lamps}) renders one moment.
export function makeDiorama(canvas, w, h, { size = [48, 36], build, origin, base } = {}) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048, soft: 1.5 });
  E.setTiles(tiles(), TILE);
  E.setAtlas(atlas(), SHEET, SHEET);
  const D = new Diorama(size[0], size[1], { ...(origin || {}), base });
  build?.(D);
  const { g, w: wg } = D._ground();
  E.mesh(g);
  if (wg.idx.length) E.mesh(wg, { kind: 'water', cast: false });
  const meshes = {};
  for (const [name, geo] of Object.entries(D.geo)) meshes[name] = E.mesh(geo);
  const lampCol = lin(LAMP);
  return {
    E, D, meshes,
    // hour: 0 dawn … .3 noon … .6 golden … .8 dusk … 1 night. sprites: extra sprites for this frame
    // ({name, at, fps, flip, phase}). groups: {name: matrix} moves a group made with D.group(name).
    // see: {at, r} keeps the line of sight to a point open: what stands in that cone dissolves in pixels.
    // near: how far round the lens (a share of the distance to the target) things dissolve.
    frame(t, { cam, hour = .3, sprites = [], groups = {}, lamps = null, glows = [], shafts = 1, lights = [], see = null, near = .42 } = {}) {
      const H = hourAt(hour), e = E.env;
      Object.assign(E.camera, { tilt: .5 }, cam);
      const d = v3.sub(cam.eye, cam.at), caz = Math.atan2(d[0], d[2]);
      // the up of a sprite: leaning back toward the camera by its tilt
      const fw = v3.norm(v3.mul(d, -1)), rt = v3.norm(v3.cross(fw, [0, 1, 0])), cu = v3.cross(rt, fw);
      const upT = v3.norm(v3.mix([0, 1, 0], cu, E.camera.tilt));
      const posOf = l => l.up ? [l.pos[0] + upT[0] * l.up, l.pos[1] + upT[1] * l.up, l.pos[2] + upT[2] * l.up] : l.pos;
      const az = caz + H.az * Math.PI / 180, el = H.el * Math.PI / 180;
      const night = H.night;
      // by night the moon lights the world from high up; the sun's direction rules otherwise
      const sdir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      const maz = caz - 35 * Math.PI / 180, mel = 38 * Math.PI / 180;
      const mdir = [Math.sin(maz) * Math.cos(mel), Math.sin(mel), Math.cos(maz) * Math.cos(mel)];
      const useMoon = H.el < 2;
      E.sun.dir = useMoon ? mdir : sdir;
      // There is one shadow map. Let the outgoing key fade completely
      // before swinging the light round, so shadows cannot flip at twilight.
      E.sun.color = useMoon
        ? v3.mul(lin('#9fb6ff'), .55 * Math.max(night, .25) * (1 - smooth(-4, 2, H.el)))
        : v3.mul(H.sun, smooth(2, 6, H.el));
      E.sun.on = 1;
      E.sun.center = cam.at.slice(); E.sun.radius = Math.max(12, v3.len(d) * .9);
      Object.assign(e, {
        zen: H.zen, hor: H.hor, low: H.low, sunGlow: useMoon ? [0, 0, 0] : H.glow, fogCol: H.fogCol, fogDen: H.fogDen, fogH: .16, fogStart: v3.len(d) * .75,
        ambUp: H.up, ambDn: H.dn, lamps: lamps ?? H.lamps, stars: H.stars, moon: H.moon, moonDir: mdir,
        deep: v3.mul(lin('#0b2a3a'), .6 + .4 * (1 - night)), shallow: v3.mul(lin('#2e7a86'), .7 - .5 * night),
      });
      E.env.lampCol = lampCol;
      E.grade = { exp: H.exp, bloom: H.bloom, thresh: .9, knee: .6, sat: H.sat, contrast: 1.06, vig: .34, fade: 1, lift: H.lift, gain: H.gain };
      const L = e.lamps;
      // lamps and fires, flickering
      // A fire's halo, nearby surfaces and reflections follow the same flame.
      const power = l => {
        if (!l.flicker) return l.lamp ? L : 1;
        const flame = Math.sin(t * 11 + l.phase) * Math.sin(t * 6.3 + l.phase * 1.7);
        return (l.lamp ? L : 1) * (1 - l.flicker * (.5 + .5 * flame));
      };
      const candidates = D.lights.map(l => {
        const k = power(l);
        return { pos: posOf(l), color: v3.mul(l.color, k), radius: l.radius, k: l.k };
      }).concat(lights.map(l => ({ pos: l.pos, color: v3.mul(lin(l.color), l.power ?? 1), radius: l.radius ?? 6, k: l.k ?? .5 })))
        .filter(l => l.color[0] + l.color[1] + l.color[2] > .01)
        .map(l => ({ ...l, distance: v3.len(v3.sub(l.pos, cam.at)) }))
        .sort((p, q) => p.distance - q.distance);
      // A light entering or leaving the eight slots should have zero
      // influence at the handover, even during a backwards camera move.
      const cutoff = candidates[8]?.distance;
      E.lights = candidates.slice(0, 8).map(l => {
        if (cutoff === undefined) return l;
        const reach = Math.min(l.radius * .32, 2.5);
        const fade = smooth(0, Math.max(.001, reach), cutoff - l.distance);
        return { ...l, color: v3.mul(l.color, fade) };
      });
      // sprites: the world's own, then this frame's
      const list = [];
      const add = (s, x, y, z) => {
        const sp = SPR[s.name]; if (!sp) return;
        const rect = sp.frames.length > 1 ? frameOf(s.name, t, s.fps ?? 8, s.phase ?? (x * 1.3 + z * .7)) : sp.frames[0];
        const sc = s.scale ?? 1;
        list.push({ at: [x, y - TX * sc, z], w: sp.w * TX * sc, h: sp.h * TX * sc, rect, flip: s.flip, phase: s.swayPhase ?? x * 1.7 + z, sway: s.sway ?? 0,
          glow: s.glow ?? 1, fade: s.fade ?? 1, unlit: s.unlit, tint: s.tint, lampGlow: s.lamp, cast: s.cast });
      };
      // what stands right in front of the lens, or between the lens and what the shot is about, dissolves
      // (in pixels, not a fade) as a game clears its view, rather than fill the frame
      const camD = v3.len(d), near2 = (camD * near) ** 2, [ex0, ey0, ez0] = cam.eye;
      const sv = see && v3.sub(see.at, cam.eye), sL = sv ? v3.len(sv) : 1, sr = see?.r ?? 2.5;
      const sight = (s, x, y, z) => {
        if (!sv) return 1;
        const sp = SPR[s.name]; if (!sp) return 1;
        const sc = s.scale ?? 1, h = sp.h * TX * sc, px = x - ex0, py = y + h * .5 - ey0, pz = z - ez0;
        const u = (px * sv[0] + py * sv[1] + pz * sv[2]) / (sL * sL);
        if (u <= 0 || u > .9) return 1;
        const off = Math.hypot(px - sv[0] * u, pz - sv[2] * u, Math.max(0, Math.abs(py - sv[1] * u) - h * .5));
        return smooth(.7, 1, off / (sr * u + sp.w * TX * sc * .5));
      };
      for (const s of D.sprites) {
        const q2 = (s.x - ex0) ** 2 + (s.z - ez0) ** 2;
        // (a short band: half-dissolved pixels under the depth of field and the bloom read as whole again)
        const f = Math.min(q2 < near2 ? smooth(.8, 1, Math.sqrt(q2 / near2)) : 1, sight(s, s.x, s.y, s.z));
        if (f <= 0) continue;
        add(f < 1 ? { ...s, fade: f * (s.fade ?? 1) } : s, s.x, s.y, s.z);
      }
      for (const s of sprites) add(s, s.at[0], s.at[1] ?? D.heightAt(s.at[0], s.at[2]), s.at[2]);
      // glows: halos round the lamps, motes, embers, and what the scene adds
      const G = [];
      for (const l of D.lights) {
        const p = posOf(l), q2 = (p[0] - ex0) ** 2 + (p[2] - ez0) ** 2;
        // a lamp that dissolved in front of the lens takes its halo along
        const k = power(l) * l.halo * Math.min(q2 < near2 ? smooth(.8, 1, Math.sqrt(q2 / near2)) : 1, sight({ name: 'lantern' }, p[0], p[1] - .3, p[2]));
        if (k > .01) G.push([p[0], p[1], p[2], l.radius * .1, l.color[0] * k * .35, l.color[1] * k * .35, l.color[2] * k * .35, 2]);
      }
      for (const m of D.motes) motes(m, t, G, list, night);
      for (const s of D.smokes) smoke(s, t, list);
      for (const g2 of glows) G.push(g2);
      E.glows = G;
      // nearest first: what stands behind is then rejected by the depth test before it is shaded
      const ex = cam.eye[0], ey = cam.eye[1], ez = cam.eye[2];
      for (const s of list) s.d2 = (s.at[0] - ex) ** 2 + (s.at[1] + s.h * .5 - ey) ** 2 + (s.at[2] - ez) ** 2;
      list.sort((p, q) => p.d2 - q.d2);
      E.setSprites(list);
      // shafts of light when the sun is low: from high up along the sun's direction down to their spot
      const low = (1 - night) * smooth(0, 8, H.el) * (1 - smooth(22, 45, H.el)) * shafts;
      const sd = v3.norm(sdir), sc = v3.mul(H.sun, .05 * low);
      E.beams = low > .01 ? D.shafts.map((s, i) => [s.at[0] + sd[0] * 14, s.at[1] + sd[1] * 14, s.at[2] + sd[2] * 14, s.w, s.at[0], s.at[1], s.at[2], s.w * 1.3, sc[0] * s.strength, sc[1] * s.strength, sc[2] * s.strength, i * 1.7]) : [];
      for (const [name, m] of Object.entries(groups)) if (meshes[name]) meshes[name].model = m;
      E.render(t);
    },
  };
}

// motes: deterministic paths through their box
function motes(m, t, G, S, night) {
  const [x0, y0, z0, x1, y1, z1] = m.box;
  for (let i = 0; i < m.n; i++) {
    const a = hash(i * 7.1 + m.seed), b = hash(i * 3.7 + m.seed * 2), c = hash(i * 5.3 + m.seed * 3), p = hash(i * 9.9 + m.seed);
    if (m.kind === 'firefly') {
      const x = mix(x0, x1, a) + Math.sin(t * (.3 + p * .3) + i) * .9, y = mix(y0, y1, b) + Math.sin(t * (.5 + c * .4) + i * 2) * .35, z = mix(z0, z1, c) + Math.cos(t * (.27 + a * .3) + i) * .9;
      const blink = smooth(.25, .85, .5 + .5 * Math.sin(t * (1.1 + p) + i * 4.1)) * night;
      if (blink > .02) G.push([x, y, z, .22, 1.6 * blink * 3, 2.6 * blink * 3, .8 * blink * 3, 1]);
    } else if (m.kind === 'dust') {
      const x = mix(x0, x1, a) + Math.sin(t * .2 + i) * .4, y = mix(y0, y1, (b + t * .02 * (.5 + c)) % 1), z = mix(z0, z1, c) + Math.cos(t * .17 + i) * .4;
      const k = .5 + .5 * Math.sin(t * .8 + i * 3.3);
      G.push([x, y, z, .09, 1.2 * k, 1.05 * k, .8 * k, 1]);
    } else if (m.kind === 'ember') {
      const u = (t * (.35 + p * .3) + a) % 1;
      const x = mix(x0, x1, .5) + (b - .5) * (x1 - x0) + Math.sin(t * 2 + i) * .15 * u, y = y0 + u * (y1 - y0), z = mix(z0, z1, .5) + (c - .5) * (z1 - z0);
      const k = (1 - u) * (1 - u) * 6;
      G.push([x, y, z, .08 + .04 * (1 - u), 2.4 * k, .9 * k, .25 * k, 1]);
    } else if (m.kind === 'leaf' || m.kind === 'petal') {
      const u = (t * (.08 + p * .05) + a) % 1;
      const x = mix(x0, x1, b) + Math.sin(t * 1.3 + i) * .6 + u * 1.5, y = y1 - u * (y1 - y0), z = mix(z0, z1, c) + Math.cos(t * .9 + i) * .4;
      S.push({ at: [x, y, z], w: .25, h: .2, rect: frameOf(m.kind, t, 3, i), cast: false, flip: Math.sin(t * 2 + i) > 0, fade: smooth(0, .08, u) * (1 - smooth(.9, 1, u)) });
    } else if (m.kind === 'bird') {
      const u = (t * (.04 + p * .02) + a) % 1;
      const x = mix(x0, x1, u), y = mix(y0, y1, b) + Math.sin(t * .7 + i) * .4, z = mix(z0, z1, c);
      S.push({ at: [x, y, z], w: .56, h: .38, rect: frameOf('bird', t, 4 + p * 2, i), cast: false, unlit: false });
    } else if (m.kind === 'butterfly') {
      const x = mix(x0, x1, a) + Math.sin(t * .6 + i) * 1.2, y = mix(y0, y1, b) + Math.abs(Math.sin(t * 1.7 + i)) * .5, z = mix(z0, z1, c) + Math.cos(t * .5 + i) * 1.2;
      S.push({ at: [x, y, z], w: .44, h: .38, rect: frameOf('butterfly', t, 7, i), cast: false });
    }
  }
}
// smoke from a chimney: puffs rise, drift with the wind, grow and fade in dither
function smoke(s, t, S) {
  for (let i = 0; i < s.n; i++) {
    const u = (t * s.rate * .25 + i / s.n + s.phase) % 1;
    const sc = .6 + u * 1.3;
    S.push({ at: [s.pos[0] + u * 1.4 + Math.sin(t + i) * .1, s.pos[1] + u * 3.2, s.pos[2] - u * .3], w: .75 * sc, h: .75 * sc, rect: SPR[i % 2 ? 'puff' : 'puff2'].frames[0], cast: false, fade: (1 - u) * .9 });
  }
}

// ------------------------------------------------------------------ people on the move
// Where someone walking a path at `speed` units a second is at time t (from `start`): foot point, whether
// to mirror the sprite (it faces right; it walks left on screen when mirrored) and whether it moves.
export function pathAt(path, s) {
  let i = 0, l = 0;
  for (; i < path.length - 2; i++) { l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); if (s <= l) break; s -= l; }
  const a = path[i], b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = clamp(s / len, 0, 1.5);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  return { x: a[0] + dx * len * u, z: a[1] + dz * len * u, dx, dz };
}
export const pathLength = path => path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
export function walker(path, t, { speed = 1.5, start = 0, right = [1, 0, 0] } = {}) {
  const segs = []; let total = 0;
  for (let i = 0; i < path.length - 1; i++) { const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); segs.push(l); total += l; }
  let s = clamp((t - start) * speed, 0, total), i = 0;
  while (i < segs.length - 1 && s > segs[i]) { s -= segs[i]; i++; }
  const a = path[i], b = path[i + 1], u = segs[i] ? clamp(s / segs[i]) : 0;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const moving = t > start && (t - start) * speed < total;
  return { at: [a[0] + dx * u, undefined, a[1] + dz * u], flip: dx * right[0] + dz * right[2] < 0, moving, done: (t - start) * speed >= total, along: clamp((t - start) * speed / total) };
}
// The screen-right of a camera, flat on the ground (for walker()'s mirroring).
export const rightOf = cam => { const d = v3.sub(cam.at, cam.eye); return v3.norm([-d[2], 0, d[0]]); };

// ------------------------------------------------------------------ the camera
// The camera on an orbit: target, distance, elevation and azimuth (radians), vertical fov; blur is the
// depth of field (px at 1080p for things far behind the focus), focus defaults to the target.
export function orbit(target, dist, el, az, fov = .5, { blur = 9, focus = null, shift = null } = {}) {
  const eye = [target[0] + Math.cos(el) * Math.sin(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.cos(az) * dist];
  return { eye, at: target.slice(), fov, shift, near: Math.max(.2, dist * .03), far: 600, blur, focus };
}
// Move a camera along its view and shift its lens so the points land in the frame rectangle
// [x0, y0, x1, y1] (fractions, y down). The focus follows the target.
export function fit(E, cam, pts, [x0, y0, x1, y1]) {
  const box = c => {
    Object.assign(E.camera, c);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / E.w); b[1] = Math.min(b[1], y / E.h); b[2] = Math.max(b[2], x / E.w); b[3] = Math.max(b[3], y / E.h); }
    return b;
  };
  let c = { ...cam, shift: [0, 0] };
  for (let i = 0; i < 2; i++) {
    const b = box(c), f = Math.max((b[2] - b[0]) / (x1 - x0), (b[3] - b[1]) / (y1 - y0));
    c = { ...c, eye: v3.add(c.at, v3.mul(v3.sub(c.eye, c.at), f)) };
  }
  const b = box(c);
  c.shift = [(x0 + x1) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (y0 + y1) / 2];
  c.near = Math.max(.2, v3.len(v3.sub(c.eye, c.at)) * .03);
  Object.assign(E.camera, c);
  return c;
}
export const corners = ([x0, y0, z0], [x1, y1, z1]) => { const P = []; for (const X of [x0, x1]) for (const Y of [y0, y1]) for (const Z of [z0, z1]) P.push([X, Y, Z]); return P; };
