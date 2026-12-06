/**
 * iso-infographic: stations, the whole places of a process. Each is a tile S metres square with a
 * road through its middle (the spine) along x or y, dressed on both sides: the tall things behind
 * the road facing it, low things in front so they never hide it. Stations chain into a flow:
 * `spine` gives the road's two ends, `bridge()` joins two tiles across their gap, `corner()` is a
 * small island where the flow turns. `pins` are good world points for labels.
 *
 *   const A = station(iso, 'farm', { x: 0, y: 0, axis: 'x', t });
 *   const B = station(iso, 'factory', { x: 56, y: 0, axis: 'x', t });
 *   bridge(iso, A.spine[1], B.spine[0]);
 *
 * Kinds: farm, factory, depot, town, harbour, energy, data, homes, shop, park.
 */
import { clamp, lerp, hash, hash2, back, seg, pathLength } from './iso.js';
import * as M from './motifs.js';
import { PAL } from './motifs.js';

/** How high each kind of station reaches (metres over its tile), for fitting and keeping type clear. */
export const HEIGHT = { farm: 14, factory: 18, depot: 10, town: 36, harbour: 20, energy: 37, data: 7, homes: 9, shop: 9, park: 6 };

const SURFACE = {
  farm: PAL.meadow, factory: PAL.concrete, depot: PAL.concrete, town: PAL.grass, harbour: PAL.concrete,
  energy: PAL.meadow, data: PAL.concrete, homes: PAL.grass, shop: PAL.paving, park: PAL.grass,
};

/**
 * A station tile of `kind` with its corner at (x, y). `axis` is the road's direction. `rise`
 * (0–1) grows the tile out of the page and then its buildings one after another; `dim` greys it
 * (focus on another station); `t` drives what moves; `road` false leaves the spine bare.
 */
export function station(iso, kind, { x = 0, y = 0, z = 0, S = 44, axis = 'x', t = 0, rise = 1, dim = 0, seed = 1, depth = 3.6, lit = 0, road = true, people = true, ripe = .85 } = {}) {
  const prevDim = iso.dim;
  iso.dim = dim;
  const tileRise = back(seg(rise, 0, .35), 1.2), grow = i => back(seg(rise, .3 + i * .07, .62 + i * .07), 1.3);
  const G = M.tile(iso, { x0: x, y0: y, x1: x + S, y1: y + S, z, depth, surface: SURFACE[kind] || PAL.grass, rise: Math.max(.02, tileRise), dz: (1 - tileRise) * -6, seed, dim });
  const zt = G.z;
  // local (a along the road, b across it) → world
  const P = (a, b) => axis === 'x' ? [x + a, y + b] : [x + b, y + a];
  const R = (a0, b0, a1, b1) => { const p = P(a0, b0), q = P(a1, b1); return { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(q[0] - p[0]), d: Math.abs(q[1] - p[1]) }; };
  const FACE = axis === 'x' ? 'L' : 'R';                     // the face of a building behind the road that looks at it
  const RIDGE = r => axis === 'x' ? r : (r === 'x' ? 'y' : 'x');
  const DIR = (along) => axis === 'x' ? (along ? 0 : 1) : (along ? 1 : 0); // heading along the road / across it toward the viewer
  const c = S / 2, rw = 7;
  const spine = [[...P(0, c), zt], [...P(S, c), zt]];
  if (road && tileRise > .5) {
    if (kind === 'farm' || kind === 'energy' || kind === 'park') M.road(G, [P(0, c), P(S, c)], { w: 5.5, color: '#8e8576', lines: false, curb: false });
    else M.road(G, [P(0, c), P(S, c)], { w: rw });
  }
  const out = { G, spine, pins: {}, kind, axis, box: [x, y, zt - depth, x + S, y + S, zt + (HEIGHT[kind] ?? 12)], P, z: zt };
  const on = G;
  const g = grow;
  const walkers = (n, b0, b1, a0 = 4, a1 = S - 4, sd = seed) => {
    if (!people || rise < .95) return;
    for (let i = 0; i < n; i++) {
      const bb = lerp(b0, b1, hash2(sd, i)), dirSign = i % 2 ? 1 : -1;
      const path = dirSign > 0 ? [[...P(a0, bb), zt], [...P(a1, bb), zt]] : [[...P(a1, bb), zt], [...P(a0, bb), zt]];
      M.walker(iso, path, t, { speed: .9 + hash(sd + i) * .5, s0: hash2(sd + 3, i) * 40, seed: sd * 7 + i, on, dim, loop: true });
    }
  };
  const trees = (list, kindT = 'round', r = 1.8, h = 4.4) => list.forEach(([a, b], i) => M.tree(iso, { x: P(a, b)[0], y: P(a, b)[1], z: zt, h, r, on, seed: seed + i, pop: g(2 + i * .15), kind: kindT, dim }));

  switch (kind) {
    case 'farm': {
      const B = R(3, 3, 15, 13); M.barn(iso, { ...B, z: zt, rise: g(0), on, dim, ...(axis === 'y' ? { } : {}) });
      const s1 = P(18.5, 7); M.silo(iso, { x: s1[0], y: s1[1], z: zt, r: 2.4, h: 11, rise: g(1), on, dim, fill: .7 });
      const s2 = P(18.5, 13.4); M.silo(iso, { x: s2[0], y: s2[1], z: zt, r: 1.9, h: 8, rise: g(1.3), on, dim, cap: 'dome', c: PAL.white });
      const F1 = R(23, 2, 42, 16.5); M.field(G, F1.x, F1.y, F1.x + F1.w, F1.y + F1.d, { rows: axis === 'x' ? 'y' : 'x', ripe });
      const F2 = R(2, 27, 21, 42); M.field(G, F2.x, F2.y, F2.x + F2.w, F2.y + F2.d, { rows: axis === 'x' ? 'x' : 'y', ripe: ripe * .6 });
      const gh = R(25, 28, 39, 35); M.greenhouse(iso, { ...gh, z: zt, rise: g(2), on, dim });
      trees([[22.5, 39], [26, 40], [41, 39.5], [42, 30]], 'round', 1.6, 4);
      walkers(2, c + 4.2, c + 4.6, 3, 20);
      out.pins.main = [...s1, zt + 14];
      out.pins.ground = [...P(31, 10), zt];
      break;
    }
    case 'factory': {
      const B = R(3, 2.5, 31, 16.5);
      const f = M.factory(iso, { ...B, w: B.w, d: B.d, z: zt, t, rise: g(0), on, dim, face: FACE, teeth: axis === 'x' ? 6 : 6 });
      for (let i = 0; i < 2; i++) { const s = P(35.5 + i * 0, 5 + i * 7.5); M.silo(iso, { x: s[0], y: s[1], z: zt, r: 2.1, h: 9, rise: g(1 + i * .3), on, dim, cap: 'dome', c: PAL.white, bands: 3 }); }
      // parking in front
      for (let i = 0; i < 4; i++) { const p = P(5 + i * 3.4, 33); M.car(iso, { x: p[0], y: p[1], z: zt, dir: DIR(false), color: [PAL.teal, PAL.white, PAL.navy, PAL.mustard][(i + seed) % 4], on, dim }); }
      const pk = R(2.5, 29.5, 17, 37); M.flat(G, [[pk.x, pk.y], [pk.x + pk.w, pk.y], [pk.x + pk.w, pk.y + pk.d], [pk.x, pk.y + pk.d]], PAL.paving);
      trees([[22, 31], [26.5, 31.5], [31, 31], [24, 38.5], [36, 37]], 'round', 1.7, 4.2);
      walkers(3, c + 4.2, c + 4.8, 4, 40);
      out.pins.main = f.stack ? [f.stack[0], f.stack[1], f.stack[2]] : [...P(17, 9), zt + 10];
      out.pins.door = [...P(19, 16.5), zt + 2];
      break;
    }
    case 'depot': {
      const B = R(3, 2, 33, 15.5);
      const w = M.warehouse(iso, { ...B, z: zt, rise: g(0), on, dim, face: FACE, docks: 5, open: Math.floor(t / 3) % 5, h: 8.5 });
      for (let i = 0; i < 2; i++) { const d = P(9 + i * 12, 18.6); M.truck(iso, { x: d[0], y: d[1], z: zt, dir: DIR(false) + 2, body: i ? PAL.teal : PAL.signal, len: 8, on, dim }); }
      M.containers(iso, { ...(() => { const q = R(25, 27.5, 38, 32.5); return { x: q.x, y: q.y }; })(), z: zt, rows: 2, cols: 2, tiers: 2, axis: axis === 'x' ? 'x' : 'y', on, dim, rise: g(1), seed: seed + 2 });
      const fk = P(8 + ((t * 2.2) % 12), 30); M.forklift(iso, { x: fk[0], y: fk[1], z: zt, dir: DIR(true), dim });
      trees([[3, 38], [8, 40], [14, 38.5], [41, 40]], 'round', 1.6, 4);
      walkers(2, c + 4.2, c + 4.6, 4, 40);
      out.pins.main = [...P(18, 9), zt + 10];
      out.pins.dock = [...P(20, 17.2), zt + 1];
      break;
    }
    case 'town': {
      const b1 = R(2.5, 3, 14.5, 15); M.block(iso, { ...b1, z: zt, floors: 4, shop: PAL.signal, rise: g(0), on, dim, seed, lit });
      const h1 = R(17, 4, 24, 11); M.house(iso, { ...h1, z: zt, ridge: RIDGE('a'), rise: g(1), on, dim, seed: seed + 1, lit });
      const h2 = R(17, 11.5, 24, 16); M.house(iso, { ...h2, z: zt, ridge: RIDGE('a'), roof: PAL.roofTeal, h: 4.5, rise: g(1.3), on, dim, chimney: false, lit });
      const tw = R(28, 2.5, 40, 14.5); M.tower(iso, { ...tw, z: zt, floors: 11, rise: g(2), on, dim, lit });
      const pz = R(3, 27, 26, 41); M.paving(G, pz.x, pz.y, pz.x + pz.w, pz.y + pz.d);
      const st = P(10, 32); M.stall(iso, { x: st[0], y: st[1], z: zt, on, dim, c: axis === 'x' ? PAL.signal : PAL.teal });
      const st2 = P(16, 32); M.stall(iso, { x: st2[0], y: st2[1], z: zt, on, dim, c: PAL.teal });
      const pd = R(30, 28, 40, 38); M.water(G, pd.x, pd.y, pd.x + pd.w, pd.y + pd.d, { t, sink: .5 });
      trees([[28, 39.5], [41.5, 27], [27.5, 26], [42, 41]], 'round', 1.8, 4.6);
      const bn = P(20, 38.5); M.bench(iso, { x: bn[0], y: bn[1], z: zt, along: axis === 'x' ? 'x' : 'y', dim });
      const l1 = P(26.5, c + 4.4); M.lamp(iso, { x: l1[0], y: l1[1], z: zt, on, dim });
      walkers(5, c + 6, c + 18, 3, 26, seed + 4);
      out.pins.main = [...P(8.5, 9), zt + 14];
      out.pins.shop = [...P(8.5, 15), zt + 3];
      break;
    }
    case 'harbour': {
      // water in front of the quay, the ship along it, cranes on the quay reaching over it, boxes behind
      const wq = R(0, c + 5, S, S); M.water(G, wq.x, wq.y, wq.x + wq.w, wq.y + wq.d, { t, sink: 1.1 });
      const sh = P(4, c + 7.5);
      M.ship(iso, { x: sh[0], y: sh[1], z: zt - 1.1, len: 38, beam: 9, t, fill: clamp(rise * 1.2 - .2), seed, dim, axis });
      for (let i = 0; i < 2; i++) { const cp = P(10 + i * 16, c - 4); M.gantryCrane(iso, { x: cp[0], y: cp[1], z: zt, h: 17, span: 8, legs: 7, axis, reach: .45 + .4 * Math.sin(t * .4 + i * 2), lift: 2 + 2 * Math.sin(t * .6 + i), dim, rise: g(1 + i * .3), load: i ? PAL.teal : PAL.signal }); }
      const cs = R(2, 2, 36, 11); M.containers(iso, { x: cs.x, y: cs.y, z: zt, rows: axis === 'x' ? 3 : 5, cols: axis === 'x' ? 5 : 3, tiers: 2, axis: axis === 'x' ? 'x' : 'y', on, dim, rise: g(0), seed });
      trees([[40, 4], [41.5, 9]], 'round', 1.5, 4);
      out.pins.main = [...P(22, c + 12), zt + 6];
      break;
    }
    case 'energy': {
      for (let i = 0; i < 3; i++) { const p = P(6 + i * 13, 7 + (i % 2) * 4); M.windTurbine(iso, { x: p[0], y: p[1], z: zt, h: 24, t, phase: i * 1.3, speed: .3 + i * .03, rise: g(i * .5), on, dim }); }
      const so = R(3, 28, 30, 40); M.solar(iso, { x: so.x, y: so.y, z: zt, rows: 3, cols: axis === 'x' ? 7 : 3, rise: g(2), dim, on });
      const sub = R(33, 28, 41, 36); M.containers(iso, { x: sub.x, y: sub.y, z: zt, rows: 1, cols: 1, tiers: 1, axis: axis === 'x' ? 'x' : 'y', colors: [PAL.white], on, dim, rise: g(2.5) });
      trees([[41, 40], [36, 41]], 'pine', 1.3, 4.5);
      out.pins.main = [...P(19, 15), zt + 26];
      break;
    }
    case 'data': {
      const hall = R(3, 2.5, 34, 16.5);
      dataHall(iso, { ...hall, z: zt, t, rise: g(0), dim, on, seed });
      for (let i = 0; i < 3; i++) { const p = P(37.5, 5 + i * 4.5); coolingUnit(iso, { x: p[0], y: p[1], z: zt, t, dim, on, rise: g(1 + i * .2), axis }); }
      trees([[4, 34], [10, 36], [30, 38], [40, 32]], 'round', 1.7, 4.2);
      walkers(2, c + 4.2, c + 4.6);
      out.pins.main = [...P(18, 9), zt + 6];
      break;
    }
    case 'homes': {
      const hs = [[3, 3, 11, 10], [14, 3.5, 21, 10], [24, 3, 32, 10], [35, 3.5, 42, 10]];
      hs.forEach(([a0, b0, a1, b1], i) => { const r = R(a0, b0, a1, b1); M.house(iso, { ...r, z: zt, ridge: RIDGE('a'), roof: [PAL.roofRed, PAL.roofTeal, PAL.roof, PAL.roofRed][i], wall: [PAL.white, PAL.cream, PAL.white, PAL.sand][i], rise: g(i * .3), on, dim, seed: seed + i, lit }); });
      const hs2 = [[4, 29, 12, 36], [16, 29, 23, 35], [28, 29, 36, 36]];
      hs2.forEach(([a0, b0, a1, b1], i) => { const r = R(a0, b0, a1, b1); M.house(iso, { ...r, z: zt, h: 4.6, ridge: RIDGE('a'), roof: [PAL.roof, PAL.roofRed, PAL.roofTeal][i], rise: g(1 + i * .3), on, dim, seed: seed + 9 + i, lit }); });
      trees([[13, 13], [23, 14], [34, 13.5], [26, 39], [39, 38], [14, 40]], 'round', 1.6, 4.2);
      const cr = P(30, c + 1.8); M.car(iso, { x: cr[0], y: cr[1], z: zt, dir: DIR(true), color: PAL.signal, on, dim });
      walkers(2, c + 4.2, c + 4.8);
      out.pins.main = [...P(18, 6.5), zt + 9];
      break;
    }
    case 'shop': {
      const B = R(3, 2.5, 30, 15.5);
      M.block(iso, { ...B, z: zt, floors: 2, wall: PAL.white, shop: PAL.signal, rise: g(0), on, dim, glass: true, plant: true });
      const pk = R(3, 27, 30, 41); M.flat(G, [[pk.x, pk.y], [pk.x + pk.w, pk.y], [pk.x + pk.w, pk.y + pk.d], [pk.x, pk.y + pk.d]], PAL.asphalt);
      for (let i = 0; i < 7; i++) { const p = P(5 + i * 3.6, 34); M.car(iso, { x: p[0], y: p[1], z: zt, dir: DIR(false), color: [PAL.teal, PAL.white, PAL.navy, PAL.mustard, PAL.slate, PAL.white, PAL.brick][(i + seed) % 7], on, dim }); }
      trees([[34, 28], [38, 33], [34.5, 39], [41, 29]], 'round', 1.7, 4.4);
      walkers(4, c + 4.5, c + 5.5, 4, 30, seed + 2);
      out.pins.main = [...P(16, 9), zt + 9];
      break;
    }
    case 'park': default: {
      const pd = R(6, 4, 22, 14); M.water(G, pd.x, pd.y, pd.x + pd.w, pd.y + pd.d, { t, sink: .5 });
      trees([[26, 5], [31, 8], [37, 4.5], [40, 12], [28, 13], [4, 30], [10, 36], [36, 34], [41, 40], [20, 40]], 'round', 1.9, 4.6);
      trees([[34, 14], [3, 39]], 'pine', 1.3, 5);
      const pth = [P(2, 32), P(14, 31), P(22, 35), P(32, 30), P(42, 33)]; M.footpath(G, pth);
      walkers(3, c + 8, c + 12, 4, 40, seed + 5);
      out.pins.main = [...P(14, 9), zt + 1];
    }
  }
  iso.dim = prevDim;
  return out;
}

/** A data hall: a long low building cut open at the front (no near walls), rows of racks with blinking lights inside. */
export function dataHall(iso, { x, y, z = 0, w = 30, d = 14, h = 6, t = 0, rise = 1, dim, on, seed = 1, open = 1 } = {}) {
  const hh = h * rise;
  // floor and the two far walls, inside faces
  iso.add([x, y, z, x + w, y + d, z + .3], (g, I) => {
    I.box(x, y, z, x + w, y + d, z + .3, PAL.concrete);
    I.face([[x, y, z + .3], [x + w, y, z + .3], [x + w, y, z + hh], [x, y, z + hh]], '#e6e3dc');
    I.face([[x, y, z + .3], [x, y + d, z + .3], [x, y + d, z + hh], [x, y, z + hh]], '#d4d1c9');
  }, { dim });
  if (rise > .9) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < Math.floor((w - 4) / 1.1); i++) {
      M.rack(iso, { x: x + 2 + i * 1.1, y: y + 2 + r * 4, z: z + .3, w: .9, d: 1.6, h: 2.4, t, seed: seed + r * 31 + i, dim });
    }
  }
  // the cut edge: hatched section rim along the open sides
  iso.add([x + w - .4, y, z, x + w, y + d, z + hh], (g, I) => {
    I.box(x + w - .4, y, z, x + w, y + d, z + hh, PAL.white, { edge: 1 });
  }, { dim });
  iso.add([x, y + d - .4, z, x + w - .4, y + d, z + hh * .35], (g, I) => {
    I.box(x, y + d - .4, z, x + w - .4, y + d, z + hh * .35, PAL.white, { edge: 1 });
  }, { dim });
  if (on) on.shade([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], hh);
}

/** A cooling unit: a box with a fan on top that turns. */
function coolingUnit(iso, { x, y, z, t, dim, on, rise = 1, axis = 'x' }) {
  const h = 2.6 * rise;
  iso.add([x - 1.6, y - 1.6, z, x + 1.6, y + 1.6, z + h + .1], (g, I) => {
    I.box(x - 1.6, y - 1.6, z, x + 1.6, y + 1.6, z + h, PAL.metal, { edge: 1 });
    if (rise > .95) {
      I.disc(x, y, z + h + .02, 1.15, '#4b5561');
      const a0 = t * 7;
      for (let i = 0; i < 4; i++) {
        const a = a0 + i * Math.PI / 2;
        I.face([[x, y, z + h + .05], [x + Math.cos(a) * 1.05, y + Math.sin(a) * 1.05, z + h + .05], [x + Math.cos(a + .5) * 1.05, y + Math.sin(a + .5) * 1.05, z + h + .05]], PAL.steel, 1, .4);
      }
    }
  }, { dim });
  if (on) on.shade([[x - 1.6, y - 1.6], [x + 1.6, y - 1.6], [x + 1.6, y + 1.6], [x - 1.6, y + 1.6]], h);
}

/**
 * A bridge between two tiles: a deck from world point a to b (same height, along x or y), `w`
 * wide, with railings; `p` (0–1) builds it out from a.
 */
export function bridge(iso, a, b, { w = 6, p = 1, dim, color = PAL.white } = {}) {
  const ax = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 'x' : 'y';
  const z = a[2];
  const e = [lerp(a[0], b[0], clamp(p)), lerp(a[1], b[1], clamp(p))];
  const [x0, x1] = ax === 'x' ? [Math.min(a[0], e[0]), Math.max(a[0], e[0])] : [a[0] - w / 2, a[0] + w / 2];
  const [y0, y1] = ax === 'x' ? [a[1] - w / 2, a[1] + w / 2] : [Math.min(a[1], e[1]), Math.max(a[1], e[1])];
  // a surface like a tile's: decals (the flow's route) are painted on the deck
  const B = { z, rect: [x0, y0, x1, y1], decals: [], decal(fn) { this.decals.push(fn); return this; }, shade() { return this; } };
  if (clamp(p) <= 0) return B;
  iso.add([x0, y0, z - 1.4, x1, y1, z + 1.1], (g, I) => {
    I.box(x0, y0, z - 1.4, x1, y1, z, color, { edge: 1 });
    I.face([[x0, y0, z + .01], [x1, y0, z + .01], [x1, y1, z + .01], [x0, y1, z + .01]], '#8e97a2');
    for (const fn of B.decals) { g.save(); fn(I, g); g.restore(); }
    // railings
    const rl = (p0, p1) => { I.line([[...p0, z + 1], [...p1, z + 1]], PAL.steel, Math.max(1, I.k * .1)); };
    if (ax === 'x') { rl([x0, y0 + .2], [x1, y0 + .2]); rl([x0, y1 - .2], [x1, y1 - .2]); for (let s = x0 + 1; s < x1; s += 2) { I.line([[s, y1 - .2, z], [s, y1 - .2, z + 1]], PAL.steel, Math.max(.8, I.k * .07)); I.line([[s, y0 + .2, z], [s, y0 + .2, z + 1]], PAL.steel, Math.max(.8, I.k * .07)); } }
    else { rl([x0 + .2, y0], [x0 + .2, y1]); rl([x1 - .2, y0], [x1 - .2, y1]); for (let s = y0 + 1; s < y1; s += 2) { I.line([[x1 - .2, s, z], [x1 - .2, s, z + 1]], PAL.steel, Math.max(.8, I.k * .07)); I.line([[x0 + .2, s, z], [x0 + .2, s, z + 1]], PAL.steel, Math.max(.8, I.k * .07)); } }
  }, { dim });
  return B;
}

/** A small island where a flow turns: a round plaza with a tree, `S` metres square at (x, y). */
export function corner(iso, { x, y, z = 0, S = 14, rise = 1, dim, t = 0, seed = 3 } = {}) {
  const r = back(seg(rise, 0, .5), 1.2);
  const G = M.tile(iso, { x0: x, y0: y, x1: x + S, y1: y + S, z, depth: 3.6, surface: PAL.grass, rise: Math.max(.02, r), dz: (1 - r) * -6, seed, dim });
  M.paving(G, x + 1.5, y + 1.5, x + S - 1.5, y + S - 1.5, { pitch: 1.5 });
  M.tree(iso, { x: x + S * .3, y: y + S * .3, z: G.z, on: G, pop: back(seg(rise, .4, .8)), seed, dim });
  return { G, mid: [x + S / 2, y + S / 2, G.z], z: G.z };
}

/** The flow's path through a chain of stations, bridges and corners: give the spines' and corners' points in order. */
export function chainPath(...pts) {
  const out = [];
  for (const p of pts) {
    const q = [p[0], p[1], p[2] ?? 0];
    const last = out[out.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]) > 1e-6) out.push(q);
  }
  return out;
}

/**
 * A chain of stations along `axis` joined by bridges: `kinds` in order, tiles S metres square,
 * `gap` metres apart, from (x, y). `rise(i)` and `dim(i)` give each station its build and its
 * focus. Returns the stations, the bridges, the flow's path through all their roads and its length
 * `L`, `at[i]` (where station i's road starts along the path), `stage(s)` (the station a distance
 * along the path belongs to), `surfaces` (every tile and deck, to paint the route on) and `box`.
 */
export function chain(iso, kinds, { axis = 'x', S = 44, gap = 12, x = 0, y = 0, t = 0, rise = () => 1, dim = () => 0, seed = 1, lit = 0, people = true } = {}) {
  const pitch = S + gap;
  const st = kinds.map((k, i) => station(iso, k, { x: axis === 'x' ? x + i * pitch : x, y: axis === 'x' ? y : y + i * pitch, S, axis, t, seed: seed + i, rise: rise(i), dim: dim(i), lit, people }));
  const br = [];
  for (let i = 1; i < st.length; i++) {
    const r = Math.min(rise(i - 1), rise(i));
    br.push(bridge(iso, st[i - 1].spine[1], st[i].spine[0], { p: seg(r, .25, .55), dim: Math.max(dim(i - 1), dim(i)) * .9 }));
  }
  const path = chainPath(...st.flatMap(s => s.spine));
  const n = kinds.length, len = n * S + (n - 1) * gap, top = Math.max(...st.map(s => s.box[5]));
  return {
    st, br, path, L: pathLength(path), S, gap, pitch,
    at: st.map((s, i) => i * pitch),
    stage: s => clamp(Math.floor((s - S / 2) / pitch) + 1, 0, n - 1),
    surfaces: [...st.map(s => s.G), ...br],
    box: axis === 'x' ? [x, y, -4, x + len, y + S, top] : [x, y, -4, x + S, y + len, top],
  };
}

/** What a token looks like in each stage of a chain: raw goods first, then crates, then the finished thing in the signal colour. */
export const STAGES = [
  { type: 'ball', color: PAL.leaf, size: 1.5 },
  { type: 'parcel', color: PAL.sand, size: 1.5 },
  { type: 'parcel', color: PAL.teal, size: 1.5 },
  { type: 'parcel', color: PAL.signal, size: 1.5 },
  { type: 'parcel', color: PAL.mustard, size: 1.5 },
  { type: 'parcel', color: PAL.navy, size: 1.5 },
];

/**
 * A chain that snakes: stations in a column straight down the frame (`dir` 'down') or in a row
 * across it ('right'), their roads turning on small islands between them, so a long flow fits a
 * tall or a wide frame. The roads alternate: along +x, then along +y ('down') or −y ('right').
 * Returns what chain() returns, plus `islands` and `turns` (the turning points).
 */
export function snake(iso, kinds, { dir = 'down', S = 44, gap = 8, island = 12, x = 0, y = 0, t = 0, rise = () => 1, dim = () => 0, seed = 1, lit = 0, people = true } = {}) {
  const P = S + gap, c = S / 2, n = kinds.length, sy = dir === 'down' ? 1 : -1;
  const st = [], islands = [], br = [], pts = [], turns = [];
  const at = [];
  for (let i = 0; i < n; i++) {
    const xi = x + i * P, yi = y + sy * i * P, axis = i % 2 ? 'y' : 'x';
    const s0 = station(iso, kinds[i], { x: xi, y: yi, S, axis, t, seed: seed + i, rise: rise(i), dim: dim(i), lit, people });
    st.push(s0);
    const [e0, e1] = axis === 'y' && sy < 0 ? [s0.spine[1], s0.spine[0]] : s0.spine;
    s0.entry = e0; s0.exit = e1;
    pts.push(e0, e1);
  }
  for (let i = 0; i + 1 < n; i++) {
    const A = st[i], B = st[i + 1], z = A.z;
    // the turn: straight on out of A until level with B's road, then into B
    const T = i % 2 === 0 ? [B.entry[0], A.exit[1], z] : [A.exit[0], B.entry[1], z];
    turns.push(T);
    const r = Math.min(rise(i), rise(i + 1)), d = Math.max(dim(i), dim(i + 1)) * .9;
    const I = corner(iso, { x: T[0] - island / 2, y: T[1] - island / 2, S: island, rise: seg(r, .2, .6), dim: d, seed: seed + 40 + i });
    islands.push(I);
    const h = island / 2, toward = (a, b) => [a[0] + Math.sign(b[0] - a[0]) * h, a[1] + Math.sign(b[1] - a[1]) * h, z];
    br.push(bridge(iso, A.exit, toward(T, A.exit), { p: seg(r, .3, .6), dim: d }));
    br.push(bridge(iso, toward(T, B.entry), B.entry, { p: seg(r, .45, .75), dim: d }));
  }
  // the path: through each station's road and round each turn
  const path = [];
  for (let i = 0; i < n; i++) { path.push(st[i].entry, st[i].exit); if (turns[i]) path.push(turns[i]); }
  const flow = chainPath(...path);
  let acc = 0;
  for (let i = 0; i < n; i++) { at.push(acc); acc += S; if (turns[i]) acc += Math.abs(turns[i][0] - st[i].exit[0]) + Math.abs(turns[i][1] - st[i].exit[1]) + Math.abs(st[i + 1].entry[0] - turns[i][0]) + Math.abs(st[i + 1].entry[1] - turns[i][1]); }
  const xs = st.flatMap(s0 => [s0.box[0], s0.box[3]]).concat(turns.flatMap(T => [T[0] - island / 2, T[0] + island / 2]));
  const ys = st.flatMap(s0 => [s0.box[1], s0.box[4]]).concat(turns.flatMap(T => [T[1] - island / 2, T[1] + island / 2]));
  const top = Math.max(...st.map(s0 => s0.box[5]));
  return {
    st, islands, br, turns, path: flow, L: pathLength(flow), S, at,
    stage: s => { let k = 0; for (let i = 1; i < n; i++) if (s >= at[i] + S / 2) k = i; return k; },
    surfaces: [...st.map(s0 => s0.G), ...islands.map(I => I.G), ...br],
    box: [Math.min(...xs), Math.min(...ys), -4, Math.max(...xs), Math.max(...ys), top],
  };
}

/**
 * The world boxes a snake (or, with `dir` 'x' or 'y', a straight chain) of these stations will
 * take, before it is built: one per tile (as high as its station reaches) and one per island.
 * For fitting the camera and keeping type clear of the world.
 */
export function layoutBoxes(kinds, { dir = 'down', S = 44, gap = 8, island = 12, x = 0, y = 0 } = {}) {
  const P = S + gap, c = S / 2, n = kinds.length, out = [];
  const hi = k => HEIGHT[k] ?? 12;
  if (dir === 'x' || dir === 'y') {
    kinds.forEach((k, i) => out.push(dir === 'x' ? [x + i * P, y, -4, x + i * P + S, y + S, hi(k)] : [x, y + i * P, -4, x + S, y + i * P + S, hi(k)]));
    return out;
  }
  const sy = dir === 'down' ? 1 : -1;
  kinds.forEach((k, i) => out.push([x + i * P, y + sy * i * P, -4, x + i * P + S, y + sy * i * P + S, hi(k)]));
  for (let i = 0; i + 1 < n; i++) {
    const T = dir === 'down'
      ? (i % 2 === 0 ? [x + (i + 1) * P + c, y + i * P + c] : [x + i * P + c, y + (i + 1) * P + c])
      : (i % 2 === 0 ? [x + (i + 1) * P + c, y - i * P + c] : [x + i * P + c, y - (i + 1) * P + c]);
    out.push([T[0] - island / 2, T[1] - island / 2, -4, T[0] + island / 2, T[1] + island / 2, 5]);
  }
  return out;
}
