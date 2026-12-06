/**
 * iso-infographic: the things of the world as an isometric infographic draws them. Every motif
 * queues itself into an `Iso` (kit/iso.js) at a world position in metres and takes the time it
 * lives at, so trucks drive, people walk, cranes swing and smoke rises as pure functions of time.
 *
 * Scale: one unit is a metre. A storey is 3 m, a person 1.75 m, a car 4.4 m, a container 6 m. At
 * the usual k of 6–14 px a metre a person is 10–25 px tall: draw people and vehicles with their
 * tell-tale parts (a cab, a roof rack, a hat), never as bare boxes.
 *
 * Grounds: `tile()` is a plinth of land with strata in its cut faces; flat things on it (roads,
 * fields, water, paths, plazas, route lines) are its decals, and solids that stand on it pass it
 * as `on` so their flat shadows fall on it, clipped to its top.
 */
import { Parts, C30, TAU, clamp, lerp, hash, hash2, mix, tones, toneOf, rgb, css, along, pathLength, back, inOut } from './iso.js';

// ---------------------------------------------------------------- palette

export const PAL = {
  ground: '#e6ebee',   // the page under the world
  lattice: '#cdd5db',  // its dot lattice
  ink: '#1d2836',      // type, leaders, pins
  signal: '#ff5a2c',   // the flow and the one thing that matters
  signalDeep: '#d9411a',
  grass: '#a9c98c', meadow: '#bcd69c', hedge: '#7fa86e', leaf: '#8dbb6e', leafDeep: '#5f9a5a', pine: '#4f8a63',
  soil: '#9a7656', earth: '#76604d', rock: '#8c837b', sandbank: '#e8d8b4',
  field: '#e2c77c', wheat: '#e9cf86', furrow: '#b99566', crop: '#93b86b',
  water: '#7ab0dc', waterDeep: '#5b95c9', foam: '#e6f1fa',
  plaza: '#edf0f1', paving: '#dfe4e7', concrete: '#d6dbdf', asphalt: '#606b78', lane: '#f3f5f6', curb: '#c5ccd2', gravel: '#b5b0a8',
  white: '#f4f2ee', cream: '#ece3d2', sand: '#e0c59a', stone: '#c9c2b6', slate: '#768aa0', navy: '#34445e', teal: '#3a8582',
  sage: '#93b294', mustard: '#e2b24e', brick: '#c0705a', rose: '#d98f86', lilac: '#a59cc9',
  roof: '#5c6672', roofRed: '#c1664f', roofTeal: '#4f8f8b',
  glass: '#9cc0dd', glassDeep: '#5f7f9e', lit: '#ffd36b', metal: '#aab4bd', steel: '#7f8b96', rubber: '#2b333d',
  skin: ['#f2c7a5', '#d9a47e', '#b77b55', '#8d5a3b', '#f6d5bd'],
  hair: ['#2b2420', '#5a3b28', '#9a6a3c', '#d8b56a', '#3c3c44', '#b8b2aa'],
  shirts: ['#d98f86', '#3a8582', '#34445e', '#e2b24e', '#f4f2ee', '#768aa0', '#c0705a', '#93b294', '#a59cc9'],
};

const pick = (list, seed) => list[Math.floor(hash(seed) * list.length) % list.length];

// ---------------------------------------------------------------- face decals

/** World point on a face of the box b: face 'L' is its +y wall (u along x), 'R' its +x wall (u from y1 back to y0). */
function onFace(b, face, u, v, out = .03) {
  return face === 'L' ? [b[0] + u, b[4] + out, b[2] + v] : [b[3] + out, b[4] - u, b[2] + v];
}
/** A rectangle on a face (u0..u1 along it, v0..v1 up it), filled flat. */
export function frect(iso, b, face, u0, v0, u1, v1, c, a = 1) {
  iso.face([onFace(b, face, u0, v0), onFace(b, face, u1, v0), onFace(b, face, u1, v1), onFace(b, face, u0, v1)], c, a, .5);
}
const faceWidth = (b, face) => face === 'L' ? b[3] - b[0] : b[4] - b[1];

/**
 * Windows on both visible walls of a box: `rows` storeys from `z0` (metres above the box's foot)
 * every `storey` metres, windows `w` wide and `h` high every `pitch` metres, glass in the wall's
 * shade, a light sill under each. `lit` (0–1) lights a seeded share of them warm.
 */
export function windows(iso, b, { z0 = 1, storey = 3, rows = 1, w = 1.2, h = 1.5, pitch = 3, faces = 'LR', lit = 0, seed = 1, glass = PAL.glass, sill = true, skip = null } = {}) {
  for (const face of faces) {
    const W = faceWidth(b, face), n = Math.max(1, Math.floor((W - .6) / pitch));
    const pad = (W - n * pitch) / 2 + (pitch - w) / 2;
    const gl = tones(glass), shade = face === 'L' ? gl.left : gl.right;
    for (let r = 0; r < rows; r++) {
      const v0 = z0 + r * storey;
      if (v0 + h > b[5] - b[2] + .01) break;
      for (let i = 0; i < n; i++) {
        if (skip && skip(face, r, i)) continue;
        const u0 = pad + i * pitch;
        const on = lit > 0 && hash2(seed + r * 7.1 + (face === 'L' ? 0 : 31), i) < lit;
        frect(iso, b, face, u0, v0, u0 + w, v0 + h, on ? mix(PAL.lit, '#fff4cf', face === 'L' ? .25 : 0) : shade);
        if (!on) frect(iso, b, face, u0, v0 + h * .55, u0 + w * .45, v0 + h, mix(shade, '#ffffff', .22));
        if (sill) frect(iso, b, face, u0 - .12, v0 - .14, u0 + w + .12, v0, face === 'L' ? '#ffffff' : mix(tones(PAL.white).right, '#ffffff', .2), .75);
      }
    }
  }
}
/** A door on a face at u (centre), w wide, h high, in colour c; with a small step. */
export function door(iso, b, face, u, { w = 1.1, h = 2.2, c = PAL.navy } = {}) {
  frect(iso, b, face, u - w / 2, 0, u + w / 2, h, face === 'L' ? tones(c).left : tones(c).right);
  frect(iso, b, face, u - w / 2 - .15, h, u + w / 2 + .15, h + .18, '#ffffff', .6);
}
/** Stripes of an awning or a sign band along a face. */
export function band(iso, b, face, v0, v1, c, { u0 = 0, u1 = null, stripes = 0, c2 = '#ffffff' } = {}) {
  const W = u1 ?? faceWidth(b, face);
  const t = tones(c);
  frect(iso, b, face, u0, v0, W, v1, face === 'L' ? t.left : t.right);
  if (stripes) {
    const n = Math.round((W - u0) / stripes);
    for (let i = 0; i < n; i += 2) frect(iso, b, face, u0 + i * stripes, v0, Math.min(W, u0 + (i + 1) * stripes), v1, face === 'L' ? tones(c2).left : tones(c2).right);
  }
}

// ---------------------------------------------------------------- ground: tiles and their decals

/**
 * A tile: a plinth of land from (x0, y0) to (x1, y1), its top at z, `depth` metres of strata in its
 * cut faces (a green lip, soil with stones, rock). Returns its handle: queue decals with
 * `G.decal(fn(iso))` (flat things on the top, drawn in order), `G.water(x0, y0, x1, y1)`,
 * `G.road(path, w)`, `G.field(…)` and the like; solids standing on it give `on: G` so their
 * shadows fall on it. `rise` grows it out of the page, `dz` drops it in.
 */
export function tile(iso, { x0, y0, x1, y1, z = 0, depth = 3.2, surface = PAL.grass, lip = .45, strata = null, rise = 1, dz = 0, seed = 1, dim, float = true, sides = true } = {}) {
  const G = { x0, y0, x1, y1, z: z + dz, depth, decals: [], shades: [], waters: [], surface };
  const zt = z + dz, zb = zt - depth * rise;
  const layers = strata || [[surface, lip], [PAL.soil, .45], [PAL.earth, .55]];
  G.decal = fn => { G.decals.push(fn); return G; };
  G.shade = (pts, h) => { G.shades.push([pts, h]); return G; };
  iso.add([x0, y0, zb, x1, y1, zt], (g, I) => {
    // a soft shadow on the page under a floating tile
    if (float && rise > .05) {
      const off = (depth * .6 + 2) * I.k;
      const p = [I.P(x0, y0, zb), I.P(x1, y0, zb), I.P(x1, y1, zb), I.P(x0, y1, zb)];
      g.save();
      g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0] + off * .35, q[1] + off) : g.moveTo(q[0] + off * .35, q[1] + off)); g.closePath();
      g.shadowColor = 'rgba(40,58,80,.22)'; g.shadowBlur = Math.max(8, 4 * I.k); g.shadowOffsetY = 0;
      g.fillStyle = 'rgba(40,58,80,.08)'; g.fill();
      g.restore();
    }
    if (sides) {
      // the cut faces, band by band from the top
      let zz = zt;
      const total = layers.reduce((s, l) => s + l[1], 0);
      layers.forEach(([c, part], li) => {
        const h = (part / total) * (zt - zb), za = zz - h;
        const t = tones(c);
        I.face([[x0, y1, za], [x1, y1, za], [x1, y1, zz], [x0, y1, zz]], t.left);
        I.face([[x1, y0, za], [x1, y1, za], [x1, y1, zz], [x1, y0, zz]], t.right);
        // stones in the soil and the rock
        if (li > 0 && I.k * h > 6) {
          const n = Math.round(((x1 - x0) + (y1 - y0)) / 3.2);
          for (let i = 0; i < n; i++) {
            const r = .18 + hash2(seed + li, i) * .3, onL = i % 2 === 0;
            const u = hash2(seed + li * 3, i + .5), v = za + .15 * h + hash2(seed + li * 5, i) * .7 * h;
            const p = onL ? [x0 + u * (x1 - x0), y1 + .02, v] : [x1 + .02, y0 + u * (y1 - y0), v];
            const [sx, sy] = I.P(...p);
            g.beginPath(); g.ellipse(sx, sy, r * I.k * 1.25, r * I.k * .8, 0, 0, TAU);
            g.fillStyle = I.paint(mix(onL ? t.left : t.right, li > 1 ? '#3b3530' : '#e9dcc8', .22)); g.fill();
          }
        }
        zz = za;
      });
      // water reaching a front edge shows its depth in the cut
      for (const w of G.waters) {
        const wz = zt - w.sink;
        if (w.y1 >= y1 - .01) {
          I.face([[w.x0, y1, wz - w.depth], [w.x1, y1, wz - w.depth], [w.x1, y1, wz], [w.x0, y1, wz]], tones(PAL.waterDeep).left);
          I.face([[w.x0, y1 + .01, zt], [w.x1, y1 + .01, zt], [w.x1, y1 + .01, wz], [w.x0, y1 + .01, wz]], tones(PAL.water).left);
        }
        if (w.x1 >= x1 - .01) {
          I.face([[x1, w.y0, wz - w.depth], [x1, w.y1, wz - w.depth], [x1, w.y1, wz], [x1, w.y0, wz]], tones(PAL.waterDeep).right);
        }
      }
      // a fine light edge along the front of the top
      I.line([[x0, y1, zt], [x1, y1, zt], [x1, y0, zt]], mix(tones(surface).top, '#ffffff', .5), Math.max(.8, I.k * .09), { a: .7, cap: 'butt' });
    }
    // the top
    I.face([[x0, y0, zt], [x1, y0, zt], [x1, y1, zt], [x0, y1, zt]], tones(surface).top);
    for (const fn of G.decals) { g.save(); fn(I, g); g.restore(); }
    // flat shadows of the solids on it, clipped to the top
    if (G.shades.length && I.shadow.len > 0) {
      const top = [I.P(x0, y0, zt), I.P(x1, y0, zt), I.P(x1, y1, zt), I.P(x0, y1, zt)];
      g.save();
      g.beginPath(); top.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.clip();
      g.beginPath();
      for (const [pts, h] of G.shades) shadowPath(g, I, pts, zt, h);
      const sc = I.shadow.color;
      g.fillStyle = I.paint(sc, I.shadow.alpha); g.fill('nonzero');
      g.restore();
    }
  }, { dim });
  return G;
}

/** Adds the flat shadow of a footprint (world [x, y] points) of height h to the current path. */
function shadowPath(g, I, pts, z, h) {
  const L = I.shadow.len * h;
  // sweep the footprint along the light: the hull of the footprint and its copy moved to +x, -y
  const all = [];
  for (const p of pts) { all.push(I.P(p[0], p[1], z)); all.push(I.P(p[0] + L, p[1] - L, z)); }
  const hull = convexHull(all);
  hull.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
  g.closePath();
}
function convexHull(P) {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop();
  return lo.concat(up);
}
const rectPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const circlePts = (x, y, r, n = 10) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);

/** A flat polygon of world [x, y] points on the tile's top, in colour c. */
export function flat(G, pts, c, { a = 1, lift = .01 } = {}) {
  G.decal(I => I.face(pts.map(p => [p[0], p[1], G.z + lift]), c, a, .6));
  return G;
}
/** The polygon around a ground path (world [x, y] points) w metres wide, with square ends. */
export function ribbon(path, w) {
  const L = [], R = [], h = w / 2;
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[i], c = path[Math.min(path.length - 1, i + 1)];
    let d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
    const n1 = Math.hypot(...d1) || 1, n2 = Math.hypot(...d2) || 1;
    d1 = [d1[0] / n1, d1[1] / n1]; d2 = [d2[0] / n2, d2[1] / n2];
    if (i === 0) d1 = d2; if (i === path.length - 1) d2 = d1;
    let nx = -(d1[1] + d2[1]), ny = d1[0] + d2[0];
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const m = h / Math.max(.35, nx * -d1[1] + ny * d1[0]);
    L.push([b[0] + nx * m, b[1] + ny * m]); R.push([b[0] - nx * m, b[1] - ny * m]);
  }
  return L.concat(R.reverse());
}

/** Water sunk into the tile: a pool or river (rect), with its banks and slow ripples. */
export function water(G, x0, y0, x1, y1, { t = 0, sink = .7, depth = 1.6, ripples = true } = {}) {
  G.waters.push({ x0, y0, x1, y1, sink, depth });
  G.decal((I, g) => {
    const z = G.z, wz = z - sink;
    // the far banks inside the pool, then the surface
    I.face([[x0, y0, wz], [x1, y0, wz], [x1, y1, wz], [x0, y1, wz]], tones(PAL.water).left);
    if (x0 > G.x0 + .01) I.face([[x0, y0, wz], [x0, y1, wz], [x0, y1, z], [x0, y0, z]], tones(G.surface === PAL.plaza ? PAL.concrete : PAL.soil).right);
    if (y0 > G.y0 + .01) I.face([[x0, y0, wz], [x1, y0, wz], [x1, y0, z], [x0, y0, z]], tones(G.surface === PAL.plaza ? PAL.concrete : PAL.soil).left);
    // light on the water: short strokes along x that drift
    if (ripples) {
      const n = Math.round((x1 - x0) * (y1 - y0) / 26);
      g.save();
      g.beginPath(); [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => I.P(p[0], p[1], wz)).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.clip();
      for (let i = 0; i < n; i++) {
        const fx = (hash2(i, 3) + t * .012 * (.6 + hash(i) * .8)) % 1, fy = hash2(i, 7);
        const px = x0 + fx * (x1 - x0), py = y0 + fy * (y1 - y0), l = 1.2 + hash2(i, 9) * 2.4;
        const flick = .5 + .5 * Math.sin(t * 1.3 + i * 1.7);
        I.line([[px, py, wz], [px + l, py, wz]], PAL.foam, Math.max(1, I.k * .13), { a: .35 + .45 * flick });
      }
      g.restore();
    }
  });
  return G;
}

/** A road along a path of world [x, y] points (best at right angles): asphalt, kerbs and a dashed middle line. */
export function road(G, path, { w = 7, t = 0, lines = true, curb = true, color = PAL.asphalt } = {}) {
  if (curb) flat(G, ribbon(path, w + 1.2), PAL.curb);
  flat(G, ribbon(path, w), color);
  if (lines) G.decal(I => I.line(path.map(p => [p[0], p[1], G.z + .02]), PAL.lane, Math.max(1, I.k * .16), { dash: [2.2 * I.k, 2.2 * I.k], cap: 'butt', a: .85 }));
  return G;
}
/** A zebra crossing across a road at (x, y), along 'x' or 'y' (the direction people walk). */
export function crossing(G, x, y, along = 'x', { w = 7, len = 4 } = {}) {
  G.decal(I => {
    for (let i = 0; i < 6; i++) {
      const o = -w / 2 + .5 + i * (w - 1) / 5.5;
      const p = along === 'x' ? [[x - len / 2, y + o], [x + len / 2, y + o], [x + len / 2, y + o + .55], [x - len / 2, y + o + .55]]
        : [[x + o, y - len / 2], [x + o + .55, y - len / 2], [x + o + .55, y + len / 2], [x + o, y + len / 2]];
      I.face(p.map(q => [q[0], q[1], G.z + .03]), PAL.lane, .9, .4);
    }
  });
  return G;
}
/** A railway along a straight or right-angled path: ballast, sleepers, two rails. */
export function rail(G, path, { gauge = 1.5 } = {}) {
  flat(G, ribbon(path, gauge + 1.6), PAL.gravel);
  G.decal(I => {
    const L = pathLength(path);
    for (let s = .4; s < L; s += .9) {
      const { p, d } = along(path, s), n = [-d[1], d[0]];
      const a = [p[0] + n[0] * (gauge / 2 + .45), p[1] + n[1] * (gauge / 2 + .45)], b = [p[0] - n[0] * (gauge / 2 + .45), p[1] - n[1] * (gauge / 2 + .45)];
      I.line([[a[0], a[1], G.z + .03], [b[0], b[1], G.z + .03]], '#8a7560', Math.max(1, I.k * .28), { cap: 'butt' });
    }
    for (const side of [-1, 1]) {
      const off = path.map((p, i) => {
        const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(0, i - 1)];
        const d = [q[0] - o[0], q[1] - o[1]], l = Math.hypot(...d) || 1;
        return [p[0] - d[1] / l * side * gauge / 2, p[1] + d[0] / l * side * gauge / 2, G.z + .08];
      });
      I.line(off, '#59616b', Math.max(1, I.k * .14));
    }
  });
  return G;
}
/** A field of crop rows along 'x' or 'y' (ripening from green to gold with `ripe`). */
export function field(G, x0, y0, x1, y1, { rows = 'x', ripe = 0, c0 = PAL.crop, c1 = PAL.wheat, soil = PAL.furrow, pitch = 1.6 } = {}) {
  flat(G, rectPts(x0, y0, x1, y1), soil);
  G.decal(I => {
    const c = mix(c0, c1, clamp(ripe));
    const n = Math.floor(((rows === 'x' ? y1 - y0 : x1 - x0) - .4) / pitch);
    for (let i = 0; i < n; i++) {
      const o = .5 + i * pitch;
      const p = rows === 'x' ? [[x0 + .3, y0 + o, G.z + .05], [x1 - .3, y0 + o, G.z + .05]] : [[x0 + o, y0 + .3, G.z + .05], [x0 + o, y1 - .3, G.z + .05]];
      I.line(p, tones(c).top, Math.max(1.2, I.k * pitch * .55), { cap: 'butt' });
    }
  });
  return G;
}
/** Paving on a plaza: a fine grid of joints. */
export function paving(G, x0, y0, x1, y1, { pitch = 2, c = PAL.paving } = {}) {
  flat(G, rectPts(x0, y0, x1, y1), PAL.plaza);
  G.decal(I => {
    for (let x = x0 + pitch; x < x1 - .1; x += pitch) I.line([[x, y0, G.z + .02], [x, y1, G.z + .02]], c, Math.max(.6, I.k * .05), { cap: 'butt' });
    for (let y = y0 + pitch; y < y1 - .1; y += pitch) I.line([[x0, y, G.z + .02], [x1, y, G.z + .02]], c, Math.max(.6, I.k * .05), { cap: 'butt' });
  });
  return G;
}
/** A footpath along a (curving) path of world points. */
export function footpath(G, path, { w = 1.8, c = PAL.sandbank } = {}) { return flat(G, ribbon(path, w), c); }

// ---------------------------------------------------------------- buildings

/**
 * A house: walls w × d × h at (x, y) on z, a gable roof along `ridge` ('x' or 'y') with eaves, a
 * door and windows, an optional chimney. `rise` grows it from its footprint.
 */
export function house(iso, { x, y, z = 0, w = 8, d = 7, h = 5.6, ridge = 'x', pitch = .62, wall = PAL.white, roof = PAL.roofRed, door: doorC = PAL.navy, chimney = true, lit = 0, seed = 1, rise = 1, dz = 0, on = null, dim } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const b = [x, y, z, x + w, y + d, z + h];
  P.box(...b, wall, { edge: 1 });
  P.part(P.bx(...b), I => {
    const B = P.bx(...b);
    windows(I, B, { z0: 1, rows: Math.floor(h / 2.8), storey: 2.8, pitch: 2.6, w: 1.1, h: 1.3, lit, seed, skip: (f, r, i) => r === 0 && f === 'L' && i === 1 });
    door(I, B, 'L', Math.min(w / 2, 4.2), { c: doorC });
  });
  // the roof: two slopes with eaves and the gable ends
  const e = .45, r = (ridge === 'x' ? d : w) / 2 * pitch * 1.1;
  const zt = z + h;
  if (ridge === 'x') {
    const ym = y + d / 2;
    P.faces([{ c: wall, pts: [[x + w, y, zt], [x + w, y + d, zt], [x + w, ym, zt + r]] }], { shade: true });
    P.faces([
      { c: roof, pts: [[x - e, y - e, zt - e * pitch], [x + w + e, y - e, zt - e * pitch], [x + w + e, ym, zt + r], [x - e, ym, zt + r]] },
      { c: roof, pts: [[x - e, ym, zt + r], [x + w + e, ym, zt + r], [x + w + e, y + d + e, zt - e * pitch], [x - e, y + d + e, zt - e * pitch]] },
    ], { shade: true });
    if (chimney) P.box(x + w * .22, y + d * .18, zt, x + w * .22 + .9, y + d * .18 + .9, zt + r + 1.1, PAL.brick);
  } else {
    const xm = x + w / 2;
    P.faces([{ c: wall, pts: [[x, y + d, zt], [x + w, y + d, zt], [xm, y + d, zt + r]] }], { shade: true });
    P.faces([
      { c: roof, pts: [[x - e, y - e, zt - e * pitch], [xm, y - e, zt + r], [xm, y + d + e, zt + r], [x - e, y + d + e, zt - e * pitch]] },
      { c: roof, pts: [[xm, y - e, zt + r], [x + w + e, y - e, zt - e * pitch], [x + w + e, y + d + e, zt - e * pitch], [xm, y + d + e, zt + r]] },
    ], { shade: true });
    if (chimney) P.box(x + w * .2, y + d * .25, zt, x + w * .2 + .9, y + d * .25 + .9, zt + r + 1.1, PAL.brick);
  }
  if (on) on.shade(rectPts(x, y, x + w, y + d), (h + r * .6) * rise);
  P.add();
  return { top: [x + w / 2, y + d / 2, z + (h + r) * rise], box: [x, y, z, x + w, y + d, z + h + r] };
}

/**
 * A block of flats, offices or a shop house: `floors` storeys of 3 m on a w × d footprint, window
 * rows, a ground floor with shop windows and an awning (`shop` colour), a flat roof with a parapet
 * and rooftop plant. `glass` makes an office front of bands of glass.
 */
export function block(iso, { x, y, z = 0, w = 12, d = 10, floors = 4, wall = PAL.cream, trim = null, shop = null, glass = false, lit = 0, seed = 1, rise = 1, dz = 0, on = null, plant = true, dim, sign = null } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const h = floors * 3 + .4;
  const b = [x, y, z, x + w, y + d, z + h];
  P.box(...b, wall, { edge: 1 });
  P.part(P.bx(...b), I => {
    const B = P.bx(...b);
    if (glass) {
      for (let f = 0; f < floors; f++) {
        const v0 = 3 * f + .9;
        if (v0 + 1.6 > (B[5] - B[2])) break;
        for (const face of 'LR') frect(I, B, face, .5, v0, faceWidth(B, face) - .5, v0 + 1.7, face === 'L' ? tones(PAL.glass).left : tones(PAL.glass).right);
        for (const face of 'LR') { const W = faceWidth(B, face); for (let u = 1.6; u < W - .6; u += 1.6) frect(I, B, face, u, v0, u + .12, v0 + 1.7, mix(face === 'L' ? tones(wall).left : tones(wall).right, '#ffffff', .1)); }
      }
    } else {
      windows(I, B, { z0: shop ? 3.9 : 1, rows: floors - (shop ? 1 : 0), storey: 3, lit, seed });
    }
    if (shop) {
      for (const face of 'LR') {
        const W = faceWidth(B, face);
        frect(I, B, face, .6, .2, W - .6, 2.5, face === 'L' ? tones(PAL.glassDeep).left : tones(PAL.glassDeep).right);
        frect(I, B, face, .6, 1.9, W * .45, 2.5, mix(face === 'L' ? tones(PAL.glassDeep).left : tones(PAL.glassDeep).right, '#ffffff', .25));
        band(I, B, face, 2.6, 3.3, shop, { stripes: .8, c2: '#ffffff' });
      }
    }
    if (trim) for (const face of 'LR') band(I, B, face, h - .9, h - .3, trim);
  });
  // parapet and roof plant
  const zt = z + h;
  P.box(x, y, zt, x + w, y + .35, zt + .6, wall);
  P.box(x, y, zt, x + .35, y + d, zt + .6, wall);
  P.box(x + w - .35, y, zt, x + w, y + d, zt + .6, wall);
  P.box(x, y + d - .35, zt, x + w, y + d, zt + .6, wall);
  if (plant) {
    P.box(x + w * .2, y + d * .25, zt, x + w * .2 + 2.4, y + d * .25 + 1.8, zt + 1.4, PAL.metal);
    P.box(x + w * .62, y + d * .5, zt, x + w * .62 + 1.6, y + d * .5 + 1.6, zt + 2.2, PAL.concrete);
    if (w > 9) P.cyl(x + w * .7, y + d * .22, zt, zt + .5, .55, PAL.steel);
  }
  if (sign) P.part(P.bx(...b), I => signBoard(I, P.bx(...b), sign));
  if (on) on.shade(rectPts(x, y, x + w, y + d), h * rise);
  P.add();
  return { top: [x + w / 2, y + d / 2, z + (h + .6) * rise], box: [x, y, z, x + w, y + d, z + h], front: [x + w / 2, y + d, z + h * .5 * rise] };
}

/** A sign on a building's face: {face, text: short caps (drawn small), color, at: [u, v]}. */
function signBoard(I, B, { face = 'L', color = PAL.signal, u = 1, v = null, w = 3, h = 1 } = {}) {
  const V = v ?? (B[5] - B[2]) - 1.6;
  frect(I, B, face, u, V, u + w, V + h, face === 'L' ? tones(color).left : tones(color).right);
}

/**
 * An office tower: a glass shaft of `floors` storeys with fine mullions and a reflection band, a
 * lobby at its foot and a crown; `setback` adds a narrower upper part.
 */
export function tower(iso, { x, y, z = 0, w = 12, d = 12, floors = 14, glass = PAL.glass, frame = PAL.white, setback = true, lit = 0, seed = 3, rise = 1, dz = 0, on = null, dim } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const lower = setback ? Math.round(floors * .62) : floors;
  const h1 = lower * 3.4 + 4;
  const shaft = (bx, f0, nf) => {
    P.box(...bx, glass, { lift: .25, drop: .32, edge: .6 });
    P.part(P.bx(...bx), I => {
      const B = P.bx(...bx), H = B[5] - B[2];
      for (const face of 'LR') {
        const W = faceWidth(B, face), fc = face === 'L' ? tones(frame).left : tones(frame).right;
        for (let u = 0; u <= W + .01; u += 1.5) frect(I, B, face, u - .07, 0, u + .07, H, fc, .85);
        for (let f = 0; f <= nf; f++) frect(I, B, face, 0, f0 + f * 3.4 - .12, W, f0 + f * 3.4 + .12, fc, .9);
        // a sky reflection: a lighter diagonal band
        const g0 = face === 'L' ? tones(glass).left : tones(glass).right;
        const bandC = mix(g0, '#ffffff', .28);
        I.face([onFace(B, face, W * .15, H * .1), onFace(B, face, W * .45, H * .1), onFace(B, face, W * .85, H * .9), onFace(B, face, W * .55, H * .9)], bandC, .45, 0);
        if (lit > 0) for (let f = 0; f < nf; f++) for (let u = .2; u < W - 1; u += 1.5) if (hash2(seed + f, u + (face === 'L' ? 0 : 50)) < lit) frect(I, B, face, u + .15, f0 + f * 3.4 + .4, u + 1.35, f0 + f * 3.4 + 2.6, PAL.lit, .9);
      }
    });
  };
  // lobby
  P.box(x - .3, y - .3, z, x + w + .3, y + d + .3, z + 4, frame, { edge: 1 });
  P.part(P.bx(x - .3, y - .3, z, x + w + .3, y + d + .3, z + 4), I => {
    const B = P.bx(x - .3, y - .3, z, x + w + .3, y + d + .3, z + 4);
    for (const face of 'LR') frect(I, B, face, 1, .2, faceWidth(B, face) - 1, 3.2, face === 'L' ? tones(PAL.glassDeep).left : tones(PAL.glassDeep).right);
    door(I, B, 'L', (w + .6) / 2, { w: 2.4, h: 2.9, c: PAL.navy });
  });
  shaft([x, y, z + 4, x + w, y + d, z + h1], 0, lower);
  let top = z + h1;
  if (setback) {
    const s = Math.min(w, d) * .18, n = floors - lower;
    const h2 = n * 3.4;
    P.box(x, y, top, x + w, y + d, top + .6, frame);
    shaft([x + s, y + s, top + .6, x + w - s, y + d - s, top + .6 + h2], 0, n);
    top += .6 + h2;
    P.box(x + s, y + s, top, x + w - s, y + d - s, top + .8, frame);
    P.box(x + w * .4, y + d * .4, top + .8, x + w * .6, y + d * .6, top + 3.4, PAL.steel);
    P.box(x + w * .48, y + d * .48, top + 3.4, x + w * .52, y + d * .52, top + 7, PAL.steel);
    top += 7;
  }
  if (on) on.shade(rectPts(x, y, x + w, y + d), (top - z) * rise);
  P.add();
  return { top: [x + w / 2, y + d / 2, z + (top - z) * rise], box: [x, y, z, x + w, y + d, top] };
}

/**
 * A factory hall with a sawtooth roof of north lights (teeth along x), a loading door, a chimney
 * that smokes (`t`) and a pipe bridge; `color` the walls.
 */
export function factory(iso, { x, y, z = 0, w = 26, d = 16, h = 7, teeth = 5, wall = PAL.stone, roof = PAL.slate, t = 0, smoke = true, stack = true, rise = 1, dz = 0, on = null, dim, lit = 0, seed = 5, face = 'L' } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const b = [x, y, z, x + w, y + d, z + h];
  P.box(...b, wall, { edge: 1 });
  P.part(P.bx(...b), I => {
    const B = P.bx(...b);
    // a band of high windows and a roller door on the long face
    for (let u = 1.2; u < w - 2; u += 3) frect(I, B, 'L', u, h - 2.6, u + 2.2, h - 1.1, tones(PAL.glass).left);
    for (let u = 1.2; u < d - 2; u += 3) frect(I, B, 'R', u, h - 2.6, u + 2.2, h - 1.1, tones(PAL.glass).right);
    const F = face, W0 = F === 'L' ? w : d, ST = F === 'L' ? tones(PAL.steel).left : tones(PAL.steel).right;
    frect(I, B, F, W0 * .58, 0, W0 * .58 + 4.2, 4.4, ST);
    for (let v = .5; v < 4.4; v += .55) frect(I, B, F, W0 * .58, v, W0 * .58 + 4.2, v + .08, mix(ST, '#ffffff', .2));
    frect(I, B, F, W0 * .58 - .2, 4.4, W0 * .58 + 4.4, 4.75, PAL.signal);
    door(I, B, F === 'L' ? 'R' : 'L', (F === 'L' ? d : w) * .3, { w: 1.1, h: 2.3, c: PAL.navy });
    if (lit) windows(I, B, { faces: 'R', z0: 1, rows: 1, w: 1.4, h: 1.2, pitch: 3, lit, seed });
  });
  // sawtooth roof: teeth along x, glazing faces +y? (north lights face the far side; we see their backs)
  const tw = w / teeth, rh = 2.6, zt = z + h;
  for (let i = 0; i < teeth; i++) {
    const x0 = x + i * tw, x1 = x0 + tw;
    P.faces([
      { c: roof, pts: [[x0, y, zt], [x1, y, zt + rh], [x1, y + d, zt + rh], [x0, y + d, zt]] },
      { c: wall, pts: [[x0, y + d, zt], [x1, y + d, zt + rh], [x1, y + d, zt]] },
      { c: PAL.glass, pts: [[x1, y, zt], [x1, y + d, zt], [x1, y + d, zt + rh], [x1, y, zt + rh]] },
    ], { shade: true });
  }
  let chimneyTop = null;
  if (stack) {
    const cx = x + w * .82, cy = y + d * .2;
    P.cyl(cx, cy, zt, zt + 13, 1.1, PAL.brick, { n: 16 });
    P.cyl(cx, cy, zt + 11.8, zt + 12.6, 1.25, PAL.white, { n: 16 });
    chimneyTop = [cx, cy, zt + 13];
  }
  if (on) on.shade(rectPts(x, y, x + w, y + d), (h + rh) * rise);
  P.add();
  if (smoke && chimneyTop && rise > .98) puffs(iso, chimneyTop, t, { seed, dim });
  return { top: [x + w / 2, y + d / 2, z + (h + rh) * rise], box: [x, y, z, x + w, y + d, z + h + rh], stack: chimneyTop };
}

/** Smoke or steam from a point: puffs that rise, drift right and fade. */
export function puffs(iso, at, t, { seed = 1, n = 6, rate = .55, color = '#ffffff', size = 1.3, drift = 1.2, dim } = {}) {
  for (let i = 0; i < n; i++) {
    const age = ((t * rate + i / n + hash(seed + i) * .1) % 1);
    const r = size * (.55 + age * 1.5);
    const x = at[0] + age * 3.5 * drift + Math.sin(age * 5 + i) * .4, y = at[1] - age * 3.5 * drift, z = at[2] + age * 9 + r * .3;
    const a = (1 - age) * Math.min(1, age * 8);
    if (a <= .02) continue;
    iso.add([x - r, y - r, z - r, x + r, y + r, z + r], (g, I) => {
      const [sx, sy] = I.P(x, y, z), R = r * I.k;
      g.globalAlpha = a * .9;
      g.beginPath(); g.arc(sx, sy, R, 0, TAU); g.fillStyle = I.paint(mix(color, '#d9e1e8', .35)); g.fill();
      g.beginPath(); g.arc(sx - R * .25, sy - R * .25, R * .78, 0, TAU); g.fillStyle = I.paint(color); g.fill();
      g.globalAlpha = 1;
    }, { dim });
  }
}

/**
 * A warehouse: a long hall with a low-pitched roof and loading docks with roller doors on the face
 * `face` ('L' its +y side, 'R' its +x side), a concrete apron in front of them; `open` opens one dock.
 */
export function warehouse(iso, { x, y, z = 0, w = 30, d = 18, h = 8, wall = PAL.white, roof = PAL.concrete, docks = 4, accent = PAL.teal, rise = 1, dz = 0, on = null, dim, open = -1, face = 'L' } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const b = [x, y, z, x + w, y + d, z + h];
  const long = face === 'L' ? w : d;
  P.box(...b, wall, { edge: 1 });
  P.part(P.bx(...b), I => {
    const B = P.bx(...b);
    // cladding ribs and the stripe of the firm's colour
    for (let u = 1; u < w; u += 1) frect(I, B, 'L', u - .04, .4, u + .04, h, mix(tones(wall).left, '#000000', .05));
    for (let u = 1; u < d; u += 1) frect(I, B, 'R', u - .04, .4, u + .04, h, mix(tones(wall).right, '#000000', .05));
    band(I, B, 'L', h - 1.4, h - .6, accent); band(I, B, 'R', h - 1.4, h - .6, accent);
    const pitch = (long - 4) / docks, T = face === 'L' ? tones(PAL.steel).left : tones(PAL.steel).right;
    for (let i = 0; i < docks; i++) {
      const u = 2 + i * pitch + pitch / 2 - 1.6;
      const op = i === open;
      frect(I, B, face, u, .9, u + 3.2, 4.5, op ? '#2b333d' : T);
      if (!op) for (let v = 1.2; v < 4.5; v += .45) frect(I, B, face, u, v, u + 3.2, v + .07, mix(T, '#ffffff', .18));
      frect(I, B, face, u - .3, 4.5, u + 3.5, 4.8, face === 'L' ? tones(accent).left : tones(accent).right);
    }
  });
  // dock apron
  if (face === 'L') P.box(x, y + d, z, x + w, y + d + 1.2, z + .9, PAL.concrete);
  else P.box(x + w, y, z, x + w + 1.2, y + d, z + .9, PAL.concrete);
  // a low ridge roof along the docks
  const zt = z + h, r = 1.2;
  if (face === 'L') {
    const ym = y + d / 2;
    P.faces([
      { c: roof, pts: [[x - .2, y - .2, zt], [x + w + .2, y - .2, zt], [x + w + .2, ym, zt + r], [x - .2, ym, zt + r]] },
      { c: roof, pts: [[x - .2, ym, zt + r], [x + w + .2, ym, zt + r], [x + w + .2, y + d + .2, zt], [x - .2, y + d + .2, zt]] },
      { c: wall, pts: [[x + w, y, zt], [x + w, y + d, zt], [x + w, ym, zt + r]] },
    ], { shade: true });
  } else {
    const xm = x + w / 2;
    P.faces([
      { c: roof, pts: [[x - .2, y - .2, zt], [xm, y - .2, zt + r], [xm, y + d + .2, zt + r], [x - .2, y + d + .2, zt]] },
      { c: roof, pts: [[xm, y - .2, zt + r], [x + w + .2, y - .2, zt], [x + w + .2, y + d + .2, zt], [xm, y + d + .2, zt + r]] },
      { c: wall, pts: [[x, y + d, zt], [x + w, y + d, zt], [xm, y + d, zt + r]] },
    ], { shade: true });
  }
  if (on) on.shade(rectPts(x, y, x + w, y + d), (h + r) * rise);
  P.add();
  const dock = i => face === 'L' ? [x + 2 + (i + .5) * ((w - 4) / docks), y + d + 1.2, z] : [x + w + 1.2, y + d - 2 - (i + .5) * ((d - 4) / docks), z];
  return { top: [x + w / 2, y + d / 2, z + (h + r) * rise], box: [x, y, z, x + w + (face === 'R' ? 1.2 : 0), y + d + (face === 'L' ? 1.2 : 0), z + h + r], dock };
}

/** A barn: a tall gable on red walls with white trim and a big door. */
export function barn(iso, { x, y, z = 0, w = 12, d = 9, h = 5, wall = PAL.brick, roof = PAL.roof, rise = 1, dz = 0, on = null, dim } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const b = [x, y, z, x + w, y + d, z + h];
  P.box(...b, wall, { edge: 1 });
  P.part(P.bx(...b), I => {
    const B = P.bx(...b);
    frect(I, B, 'R', d / 2 - 2, 0, d / 2 + 2, 4.2, tones('#8f4a3a').right);
    for (const [a, c] of [[[d / 2 - 2, 0], [d / 2 + 2, 4.2]], [[d / 2 + 2, 0], [d / 2 - 2, 4.2]]]) {
      I.line([onFace(B, 'R', a[0], a[1], .05), onFace(B, 'R', c[0], c[1], .05)], '#ffffff', Math.max(1, I.k * .15), { a: .85, cap: 'butt' });
    }
    I.line([onFace(B, 'R', d / 2 - 2, 4.2, .05), onFace(B, 'R', d / 2 + 2, 4.2, .05), onFace(B, 'R', d / 2 + 2, 0, .05), onFace(B, 'R', d / 2 - 2, 0, .05), onFace(B, 'R', d / 2 - 2, 4.2, .05)], '#ffffff', Math.max(1, I.k * .15), { a: .85 });
    windows(I, B, { faces: 'L', z0: 1.4, rows: 1, w: 1, h: 1, pitch: 3.2 });
  });
  const zt = z + h, r = d * .55, ym = y + d / 2;
  P.faces([{ c: wall, pts: [[x + w, y, zt], [x + w, y + d, zt], [x + w, ym, zt + r]] }], { shade: true });
  P.faces([
    { c: roof, pts: [[x - .4, y - .4, zt - .2], [x + w + .4, y - .4, zt - .2], [x + w + .4, ym, zt + r], [x - .4, ym, zt + r]] },
    { c: roof, pts: [[x - .4, ym, zt + r], [x + w + .4, ym, zt + r], [x + w + .4, y + d + .4, zt - .2], [x - .4, y + d + .4, zt - .2]] },
  ], { shade: true });
  if (on) on.shade(rectPts(x, y, x + w, y + d), (h + r * .6) * rise);
  P.add();
  return { top: [x + w / 2, ym, z + (h + r) * rise], box: [x, y, z, x + w, y + d, z + h + r] };
}

/** A silo or a tank: a cylinder with a cone or dome top and bands. */
export function silo(iso, { x, y, z = 0, r = 2.6, h = 12, c = PAL.metal, cap = 'cone', bands = 4, rise = 1, dz = 0, on = null, dim, fill = -1, fillColor = PAL.wheat } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  P.cyl(x, y, z, z + h, r, c);
  P.part(P.bx(x - r, y - r, z, x + r, y + r, z + h), I => {
    for (let i = 1; i <= bands; i++) {
      const zz = P.T(x, y, z + h * i / (bands + 1))[2];
      const pts = [];
      for (let a = -.25; a <= 1.25; a += .05) pts.push([x + Math.cos(a * Math.PI) * r * 1.01, y + Math.sin(a * Math.PI) * r * 1.01, zz]);
      I.line(pts, tones(c).right, Math.max(.8, I.k * .12), { a: .5 });
    }
    if (fill >= 0) {
      // a gauge on the front: a slot showing the level
      const pts = (f0, f1, rr) => [[x + r * .72 * 1.01, y + r * .72, z + h * f0], [x + r * .72 * 1.01, y + r * .72, z + h * f1]];
      I.line(pts(.08, .92).map(p => P.T(...p)), tones(PAL.rubber).left, Math.max(2, I.k * .55), { cap: 'butt' });
      I.line(pts(.08, .08 + .84 * clamp(fill)).map(p => P.T(...p)), fillColor, Math.max(1.5, I.k * .42), { cap: 'butt' });
    }
  });
  if (cap === 'cone') P.cone(x, y, z + h, z + h + r * .7, r * 1.04, c);
  else if (cap === 'dome') P.ball(x, y, z + h, r, c);
  if (on) on.shade(circlePts(x, y, r), (h + r * .6) * rise);
  P.add();
  return { top: [x, y, z + (h + r * .7) * rise], box: [x - r, y - r, z, x + r, y + r, z + h + r] };
}

/** A greenhouse: a glazed gable with a white frame and plants inside. */
export function greenhouse(iso, { x, y, z = 0, w = 14, d = 7, h = 3.2, rise = 1, dz = 0, on = null, dim } = {}) {
  const P = new Parts(iso, { rise, base: z, dz, dim });
  const zt = z + h, r = 2.2, ym = y + d / 2;
  // plants behind the glass
  for (let i = 0; i < 6; i++) P.ball(x + 1.5 + i * (w - 3) / 5, y + d * .55, z + .8, .8, PAL.leaf);
  const glassC = mix(PAL.glass, '#ffffff', .35);
  P.part(P.bx(x, y, z, x + w, y + d, zt + r), I => {
    const T = (a, b, c) => P.T(a, b, c);
    I.face([T(x, y + d, z), T(x + w, y + d, z), T(x + w, y + d, zt), T(x, y + d, zt)], tones(glassC).left, .55, 0);
    I.face([T(x + w, y, z), T(x + w, y + d, z), T(x + w, y + d, zt), T(x + w, ym, zt + r), T(x + w, y, zt)], tones(glassC).right, .55, 0);
    I.face([T(x, ym, zt + r), T(x + w, ym, zt + r), T(x + w, y + d, zt), T(x, y + d, zt)], tones(glassC).top, .6, 0);
    const lw = Math.max(.8, I.k * .1);
    for (let u = 0; u <= w + .01; u += w / 7) {
      I.line([T(x + u, y + d, z), T(x + u, y + d, zt), T(x + u, ym, zt + r)], '#ffffff', lw);
    }
    for (let u = 0; u <= d + .01; u += d / 3) I.line([T(x + w, y + u, z), T(x + w, y + u, zt)], '#ffffff', lw);
    I.line([T(x + w, y, zt), T(x + w, ym, zt + r), T(x + w, y + d, zt)], '#ffffff', lw);
    I.line([T(x, ym, zt + r), T(x + w, ym, zt + r)], '#ffffff', lw);
    I.line([T(x, y + d, zt), T(x + w, y + d, zt)], '#ffffff', lw);
  });
  if (on) on.shade(rectPts(x, y, x + w, y + d), (h + r * .5) * rise * .5);
  P.add();
  return { top: [x + w / 2, ym, z + (h + r) * rise], box: [x, y, z, x + w, y + d, zt + r] };
}

// ---------------------------------------------------------------- energy and machines

/** A wind turbine: a tapered mast, a nacelle and three blades turning with t. */
export function windTurbine(iso, { x, y, z = 0, h = 26, t = 0, speed = .35, phase = 0, rise = 1, on = null, dim } = {}) {
  const P = new Parts(iso, { rise, base: z, dim });
  P.cyl(x, y, z, z + h, .65, PAL.white, { n: 12 });
  P.box(x - .8, y - 1.6, z + h - .2, x + .8, y + 1.4, z + h + 1.1, PAL.white, { edge: 1 });
  if (rise > .98) {
    // blades in the plane facing +x (seen at an angle), turning
    const hub = [x - .1, y + 1.6, z + h + .45], L = h * .52;
    P.part([hub[0] - L, hub[1] - .3, hub[2] - L, hub[0] + L, hub[1] + .3, hub[2] + L], I => {
      const a0 = t * speed * TAU + phase;
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * TAU / 3, ca = Math.cos(a), sa = Math.sin(a);
        const tip = [hub[0] + ca * L, hub[1], hub[2] + sa * L];
        const side = [-sa, ca];
        const root = (w) => [hub[0] + ca * 1.4 + side[0] * w, hub[1], hub[2] + sa * 1.4 + side[1] * w];
        const near = (w) => [hub[0] + ca * L * .35 + side[0] * w, hub[1], hub[2] + sa * L * .35 + side[1] * w];
        I.face([[hub[0], hub[1], hub[2]], root(.55), near(.7), [tip[0] + side[0] * .1, tip[1], tip[2] + side[1] * .1], tip, near(-.2), root(-.3)], i === 0 ? '#ffffff' : '#eef1f4', 1, .6);
      }
      I.ball(hub[0] + .1, hub[1], hub[2], .5, PAL.white);
    });
  }
  if (on) on.shade(circlePts(x, y, .6, 6), h * rise);
  P.add();
  return { top: [x, y, z + h * rise] };
}

/** A row of solar panels tilted toward the light, on small frames. */
export function solar(iso, { x, y, z = 0, rows = 3, cols = 4, pw = 3.2, pd = 1.8, gap = 1.6, rise = 1, dim, on = null } = {}) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = x + c * (pw + .5), y0 = y + r * (pd + gap);
    const P = new Parts(iso, { rise, base: z, dim });
    const lo = z + .5, hi = z + 1.5;
    P.box(x0 + .3, y0 + pd * .5, z, x0 + .45, y0 + pd * .5 + .15, lo + .5, PAL.steel);
    P.box(x0 + pw - .45, y0 + pd * .5, z, x0 + pw - .3, y0 + pd * .5 + .15, lo + .5, PAL.steel);
    P.faces([{ c: '#3d5a86', pts: [[x0, y0 + pd, lo], [x0 + pw, y0 + pd, lo], [x0 + pw, y0, hi], [x0, y0, hi]] }], { shade: true });
    P.part(P.bx(x0, y0, lo, x0 + pw, y0 + pd, hi), I => {
      for (let i = 1; i < 4; i++) I.line([P.T(x0 + i * pw / 4, y0 + pd, lo), P.T(x0 + i * pw / 4, y0, hi)], '#9fb9dd', Math.max(.6, I.k * .05), { a: .8 });
      I.line([P.T(x0, y0 + pd / 2, (lo + hi) / 2), P.T(x0 + pw, y0 + pd / 2, (lo + hi) / 2)], '#9fb9dd', Math.max(.6, I.k * .05), { a: .8 });
      I.line([P.T(x0, y0 + pd, lo), P.T(x0 + pw, y0 + pd, lo)], '#ffffff', Math.max(.6, I.k * .07), { a: .7 });
    });
    if (on) on.shade(rectPts(x0, y0, x0 + pw, y0 + pd), 1.2 * rise);
    P.add();
  }
}

/**
 * A gantry crane on a quay: two leg frames `legs` metres apart straddling the quay, a boom along b
 * (across the rails, `axis` 'x' means the rails run along x) reaching `out` metres over the water
 * at +b, a trolley at `reach` (0 over the quay, 1 at the boom's tip), a hook `lift` metres down
 * with a container.
 */
export function gantryCrane(iso, { x, y, z = 0, h = 22, span = 10, legs = 8, out = 16, reach = .5, lift = 0, color = PAL.mustard, load = PAL.signal, dim, rise = 1, on = null, axis = 'x' } = {}) {
  const P = new Parts(iso, { rise, base: z, dim });
  // local (a along the rails, b across) → world
  const W = (a, b) => axis === 'x' ? [x + a, y + b] : [x + b, y + a];
  const B = (a0, b0, z0, a1, b1, z1, c) => { const p = W(a0, b0), q = W(a1, b1); P.box(Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0, Math.max(p[0], q[0]), Math.max(p[1], q[1]), z1, c, { edge: .6 }); };
  const lw = .9;
  for (const da of [0, span - lw]) for (const db of [0, legs]) B(da, db, z, da + lw, db + lw, z + h, color);
  for (const db of [0, legs]) B(0, db, z + h - 3.2, span, db + lw, z + h - 2.4, color);
  B(-.2, -5, z + h, span + .2, legs + out, z + h + 1.6, color);
  B(span * .25, -4.6, z + h + 1.6, span * .75, -.4, z + h + 4, PAL.white);
  const tb = lerp(legs * .5, legs + out - 1.5, reach);
  B(span * .3, tb - 1, z + h - .9, span * .7, tb + 1, z + h, PAL.steel);
  const hookZ = z + h - 2.2 - lift;
  const hp = W(span / 2, tb);
  P.part([hp[0] - .1, hp[1] - .1, hookZ, hp[0] + .1, hp[1] + .1, z + h], I => I.line([[hp[0], hp[1], z + h - .9], [hp[0], hp[1], hookZ]].map(p => P.T(...p)), '#333a42', Math.max(.8, I.k * .08)));
  if (load) { const cp = W(span / 2 - 3, tb - 1.2); container(P, cp[0] - (axis === 'x' ? 0 : 0), cp[1], hookZ - 2.6, axis, load); }
  if (on) { const p = W(0, 0), q = W(span, legs + lw); on.shade([[p[0], p[1]], [q[0], p[1]], [q[0], q[1]], [p[0], q[1]]], h * rise * .2); }
  P.add();
  return { top: [...W(span / 2, legs / 2), z + h + 4] };
}

/** A shipping container in a Parts (6 × 2.4 × 2.6 m) along 'x' or 'y', with ribs and doors. */
export function container(P, x, y, z, axis = 'x', c = PAL.teal, len = 6) {
  const w = axis === 'x' ? len : 2.4, d = axis === 'x' ? 2.4 : len;
  P.box(x, y, z, x + w, y + d, z + 2.6, c, { edge: .7 });
  P.part(P.bx(x, y, z, x + w, y + d, z + 2.6), I => {
    const B = P.bx(x, y, z, x + w, y + d, z + 2.6);
    for (const face of 'LR') {
      const W = faceWidth(B, face), dark = face === 'L' ? tones(c).left : tones(c).right;
      if ((face === 'L' && axis === 'x') || (face === 'R' && axis === 'y')) for (let u = .4; u < W; u += .5) frect(I, B, face, u - .06, .1, u + .06, 2.5, mix(dark, '#000000', .12));
      else { frect(I, B, face, W / 2 - .04, .1, W / 2 + .04, 2.5, mix(dark, '#000000', .2)); for (const u of [.6, W - .6]) frect(I, B, face, u - .04, .2, u + .04, 2.4, mix(dark, '#ffffff', .2)); }
    }
  });
}

/** A stack of containers: rows × cols × tiers in seeded colours. */
export function containers(iso, { x, y, z = 0, rows = 2, cols = 3, tiers = 2, axis = 'x', seed = 4, colors = [PAL.teal, PAL.signal, PAL.navy, PAL.mustard, PAL.slate, PAL.brick], rise = 1, dim, on = null, fill = 1 } = {}) {
  const w = axis === 'x' ? 6.1 : 2.5, d = axis === 'x' ? 2.5 : 6.1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = Math.max(0, Math.min(tiers, Math.round(tiers * clamp(fill * (rows * cols) - (r * cols + c)) + (hash2(seed + r, c) > .7 ? 0 : 0))));
    const P = new Parts(iso, { rise, base: z, dim });
    for (let k = 0; k < n; k++) container(P, x + c * w, y + r * d, z + k * 2.62, axis, pick(colors, seed * 13 + r * 7 + c * 3 + k));
    if (n && on) on.shade(rectPts(x + c * w, y + r * d, x + c * w + w - .1, y + r * d + d - .1), n * 2.6 * rise);
    P.add();
  }
}

/**
 * A container ship: hull, deck, containers by `fill`, the bridge at the stern; `axis` 'x' or 'y' is
 * the direction its bow points to (+x or +y); it bobs with t.
 */
export function ship(iso, { x, y, z = -.7, len = 56, beam = 11, t = 0, fill = 1, seed = 7, hull = PAL.navy, dim, axis = 'x' } = {}) {
  const P = new Parts(iso, { base: z, dz: Math.sin(t * 1.1) * .12, dim });
  const W = (a, b) => axis === 'x' ? [x + a, y + b] : [x + b, y + a];
  const B = (a0, b0, z0, a1, b1, z1, c, o) => { const p = W(a0, b0), q = W(a1, b1); P.box(Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0, Math.max(p[0], q[0]), Math.max(p[1], q[1]), z1, c, o); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0, Math.max(p[0], q[0]), Math.max(p[1], q[1]), z1]; };
  const fz = z + 3.2;
  const hullPts = [[0, 0], [len - 7, 0], [len, beam / 2], [len - 7, beam], [0, beam]].map(([a, b]) => W(a, b));
  P.prism(hullPts, z - 1.6, fz, hull, { top: tones(PAL.concrete).top });
  P.prism(hullPts, z - 1.6, z + .3, PAL.brick, { lid: false });
  const bb = B(1.5, 1.5, fz, 7.5, beam - 1.5, fz + 7, PAL.white, { edge: 1 });
  P.part(P.bx(...bb), I => {
    const Bx = P.bx(...bb), F = axis === 'x' ? 'L' : 'R', G2 = axis === 'x' ? 'R' : 'L';
    frect(I, Bx, F, .4, 5.2, 5.6, 6.3, F === 'L' ? tones(PAL.glassDeep).left : tones(PAL.glassDeep).right);
    frect(I, Bx, G2, .4, 5.2, beam - 3.4, 6.3, G2 === 'L' ? tones(PAL.glassDeep).left : tones(PAL.glassDeep).right);
    for (let v = 1; v < 4.6; v += 1.3) frect(I, Bx, F, .3, v, 5.7, v + .12, tones(PAL.white).right);
  });
  const fn = W(4, beam / 2); P.cyl(fn[0], fn[1], fz + 7, fz + 9.2, .9, PAL.signal);
  const bays = Math.floor((len - 18) / 6.2);
  for (let bi = 0; bi < bays; bi++) for (let r = 0; r < 3; r++) {
    const tiers = 1 + Math.floor(hash2(seed + bi, r) * 3);
    const shown = clamp(fill * bays * 1.2 - bi) > hash2(seed + 9, bi * 4 + r) * .9 ? tiers : 0;
    const cpt = W(9 + bi * 6.2, 1 + r * 2.4 + (beam - 9) / 2);
    const ax = axis;
    for (let k = 0; k < shown; k++) container(P, ax === 'x' ? cpt[0] : cpt[0], ax === 'x' ? cpt[1] : cpt[1], fz + k * 2.62, ax, pick([PAL.teal, PAL.signal, PAL.navy, PAL.mustard, PAL.slate, PAL.brick, PAL.white], seed * 11 + bi * 5 + r * 3 + k));
  }
  P.add();
  return { top: [...W(len / 2, beam / 2), fz + 6], bow: [...W(len, beam / 2), fz] };
}

/** A conveyor belt along a path segment axis ('x' or 'y') with rollers turning and its frame. */
export function conveyor(iso, { x, y, z = 0, len = 12, axis = 'x', h = 1.1, w = 1.4, t = 0, speed = 1, dim, color = PAL.steel } = {}) {
  const P = new Parts(iso, { base: z, dim });
  const [x1, y1] = axis === 'x' ? [x + len, y + w] : [x + w, y + len];
  // legs
  for (let s = .5; s < len; s += 3) {
    const lx = axis === 'x' ? x + s : x, ly = axis === 'x' ? y : y + s;
    P.box(lx, ly, z, lx + .2, ly + .2, z + h - .2, color);
    P.box(axis === 'x' ? lx : x1 - .2, axis === 'x' ? y1 - .2 : ly, z, (axis === 'x' ? lx : x1 - .2) + .2, (axis === 'x' ? y1 - .2 : ly) + .2, z + h - .2, color);
  }
  P.box(x, y, z + h - .25, x1, y1, z + h, '#3a434e');
  P.part([x, y, z + h, x1, y1, z + h + .01], I => {
    // belt joints that move
    const off = (t * speed) % 1;
    for (let s = off; s < len; s += 1) {
      const p = axis === 'x' ? [[x + s, y, z + h + .01], [x + s, y1, z + h + .01]] : [[x, y + s, z + h + .01], [x1, y + s, z + h + .01]];
      I.line(p.map(q => P.T(...q)), '#56616d', Math.max(.6, I.k * .06));
    }
  });
  // side rails
  P.box(x, y, z + h, axis === 'x' ? x1 : x + .12, axis === 'x' ? y + .12 : y1, z + h + .25, PAL.mustard);
  P.box(axis === 'x' ? x : x1 - .12, axis === 'x' ? y1 - .12 : y, z + h, x1, y1, z + h + .25, PAL.mustard);
  P.add();
  return { surface: z + h, from: axis === 'x' ? [x, y + w / 2, z + h] : [x + w / 2, y, z + h], to: axis === 'x' ? [x1, y + w / 2, z + h] : [x + w / 2, y1, z + h] };
}

/** A pipe run along an axis-aligned path of world points at height z, with flanges and supports. */
export function pipe(iso, path, { r = .45, c = PAL.slate, supports = true, z0 = 0, dim, flow = null, t = 0 } = {}) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const P = new Parts(iso, { dim });
    const z = a[2];
    if (Math.abs(b[0] - a[0]) > .01) {
      const x0 = Math.min(a[0], b[0]), L = Math.abs(b[0] - a[0]);
      P.tube('x', x0, a[1], z, L, r, c, { cap: false });
      if (supports && z - r > z0 + .2) for (let s = 2; s < L - 1; s += 5) P.box(x0 + s - .15, a[1] - .15, z0, x0 + s + .15, a[1] + .15, z - r, PAL.steel);
      if (flow) P.part([x0, a[1] - r, z - r, x0 + L, a[1] + r, z + r + .01], I => dashes(I, [[x0, a[1] + r * .7, z + r * .7], [x0 + L, a[1] + r * .7, z + r * .7]], b[0] > a[0], flow, t, I.k * r * .5));
    } else if (Math.abs(b[1] - a[1]) > .01) {
      const y0 = Math.min(a[1], b[1]), L = Math.abs(b[1] - a[1]);
      P.tube('y', a[0], y0, z, L, r, c, { cap: false });
      if (supports && z - r > z0 + .2) for (let s = 2; s < L - 1; s += 5) P.box(a[0] - .15, y0 + s - .15, z0, a[0] + .15, y0 + s + .15, z - r, PAL.steel);
      if (flow) P.part([a[0] - r, y0, z - r, a[0] + r, y0 + L, z + r + .01], I => dashes(I, [[a[0] + r * .7, y0, z + r * .7], [a[0] + r * .7, y0 + L, z + r * .7]], b[1] > a[1], flow, t, I.k * r * .5));
    } else {
      const z0b = Math.min(a[2], b[2]), z1b = Math.max(a[2], b[2]);
      P.cyl(a[0], a[1], z0b, z1b, r, c, { n: 14 });
    }
    // a joint at the corner
    P.ball(b[0], b[1], b[2], r * 1.12, c);
    P.add();
  }
}
function dashes(I, seg, forward, color, t, w) {
  const off = ((forward ? -1 : 1) * t * 2.2 * I.k) % (2 * I.k);
  I.line(seg, color, Math.max(1, w), { dash: [.8 * I.k, 1.2 * I.k], offset: off, cap: 'round' });
}

/**
 * A machine on a line along x, straddling a conveyor whose belt is at height `belt`: 'hopper' (a
 * bin with a funnel the goods drop out of), 'oven' (a tunnel with a glowing mouth and a stack),
 * 'press' (a frame whose ram stamps every `beat` seconds), 'packer' (a cabinet with a chute and a
 * stack of cartons). (x, y) is its near-left corner; `w` along the line, `d` across it.
 */
export function machine(iso, { kind = 'press', x, y, z = 0, w = 6, d = 4.4, belt = 1.1, t = 0, color = PAL.teal, dim, on = null, rise = 1, beat = 1.4 } = {}) {
  const P = new Parts(iso, { rise, base: z, dim });
  const h = { hopper: 4.2, oven: 3.4, press: 4.6, packer: 3.6 }[kind] ?? 4;
  if (kind === 'hopper') {
    P.box(x, y, z, x + w, y + .6, z + belt + .6, PAL.steel, { edge: 1 });
    P.box(x, y + d - .6, z, x + w, y + d, z + belt + .6, PAL.steel, { edge: 1 });
    const zb = z + belt + 1.1, zt = z + h + 1.4, m = .9;
    P.box(x + .4, y + .2, z + belt + .6, x + w - .4, y + d - .2, zb, color, { edge: 1 });
    // the funnel: four sloped faces widening upward
    const lo = [[x + 1.2, y + .6], [x + w - 1.2, y + .6], [x + w - 1.2, y + d - .6], [x + 1.2, y + d - .6]];
    const hi = [[x - m + .4, y - m + .2], [x + w + m - .4, y - m + .2], [x + w + m - .4, y + d + m - .2], [x - m + .4, y + d + m - .2]];
    const f = (a, b) => ({ c: color, pts: [[...lo[a], zb], [...lo[b], zb], [...hi[b], zt], [...hi[a], zt]] });
    P.faces([f(0, 1), f(1, 2), f(2, 3), f(3, 0)].reverse(), { shade: true });
    P.faces([{ c: PAL.wheat, pts: hi.map(q => [q[0], q[1], zt - .5]) }]);
  } else if (kind === 'oven') {
    P.box(x, y, z, x + w, y + .5, z + h, color, { edge: 1 });
    P.box(x, y + d - .5, z, x + w, y + d, z + h, color, { edge: 1 });
    P.box(x, y, z + belt + 1.5, x + w, y + d, z + h, color, { edge: 1 });
    P.part(P.bx(x, y, z, x + w, y + d, z + h), I => {
      // the glowing mouths at both ends
      I.face([P.T(x - .02, y + .5, z + belt + .1), P.T(x - .02, y + d - .5, z + belt + .1), P.T(x - .02, y + d - .5, z + belt + 1.5), P.T(x - .02, y + .5, z + belt + 1.5)], '#2b2f36');
      const glow = .75 + .25 * Math.sin(t * 5.3);
      I.face([P.T(x + w + .02, y + .5, z + belt + .1), P.T(x + w + .02, y + d - .5, z + belt + .1), P.T(x + w + .02, y + d - .5, z + belt + 1.5), P.T(x + w + .02, y + .5, z + belt + 1.5)], mix('#ffb347', '#ff7a2c', 1 - glow));
      // a dial and a vent on the front face
      I.face([P.T(x + w * .2, y + d + .02, z + h - 1.3), P.T(x + w * .55, y + d + .02, z + h - 1.3), P.T(x + w * .55, y + d + .02, z + h - .5), P.T(x + w * .2, y + d + .02, z + h - .5)], '#2b2f36');
      for (let i = 0; i < 5; i++) I.face([P.T(x + w * .65 + i * .35, y + d + .02, z + 1.4), P.T(x + w * .65 + i * .35 + .16, y + d + .02, z + 1.4), P.T(x + w * .65 + i * .35 + .16, y + d + .02, z + belt + 1.2), P.T(x + w * .65 + i * .35, y + d + .02, z + belt + 1.2)], tones(color).right);
    });
    P.cyl(x + w * .75, y + d * .3, z + h, z + h + 2.4, .35, PAL.steel);
  } else if (kind === 'press') {
    P.box(x + .3, y, z, x + 1.1, y + d, z + h, color, { edge: 1 });
    P.box(x + w - 1.1, y, z, x + w - .3, y + d, z + h, color, { edge: 1 });
    P.box(x, y, z + h, x + w, y + d, z + h + 1, color, { edge: 1 });
    const ph = ((t % beat) + beat) % beat / beat, stamp = ph < .25 ? Math.sin(ph / .25 * Math.PI) : 0;
    const ramZ = z + h - .1 - stamp * (h - belt - 1.6);
    P.box(x + w / 2 - .25, y + d / 2 - .25, ramZ - .2, x + w / 2 + .25, y + d / 2 + .25, z + h, PAL.metal);
    P.box(x + 1.4, y + .9, ramZ - .7, x + w - 1.4, y + d - .9, ramZ - .2, PAL.steel, { edge: 1 });
  } else if (kind === 'packer') {
    P.box(x + .4, y - 1.6, z, x + w - .4, y + .4, z + h, color, { edge: 1 });
    P.box(x, y + .4, z + belt + 1.2, x + w, y + d - .4, z + belt + 1.6, color, { edge: 1 });
    P.box(x + .3, y + d - .6, z, x + 1, y + d, z + belt + 1.6, color);
    P.box(x + w - 1, y + d - .6, z, x + w - .3, y + d, z + belt + 1.6, color);
    P.part(P.bx(x + .4, y - 1.6, z, x + w - .4, y + .4, z + h), I => {
      I.face([P.T(x + 1, y + .42, z + h - 1.6), P.T(x + w - 1, y + .42, z + h - 1.6), P.T(x + w - 1, y + .42, z + h - .6), P.T(x + 1, y + .42, z + h - .6)], '#2b2f36');
      I.face([P.T(x + 1.2, y + .43, z + h - 1.4), P.T(x + 1.2 + (w - 2.4) * (.3 + .3 * Math.sin(t * 2)), y + .43, z + h - 1.4), P.T(x + 1.2 + (w - 2.4) * (.3 + .3 * Math.sin(t * 2)), y + .43, z + h - 1.2), P.T(x + 1.2, y + .43, z + h - 1.2)], '#6fe3a8');
    });
  }
  if (on) on.shade([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], h * rise);
  P.add();
  return { top: [x + w / 2, y + d / 2, z + h * rise], h };
}

/** A robot arm on a pedestal: base, two links and a gripper; `a` (0–1) swings it between two poses. */
export function robotArm(iso, { x, y, z = 0, a = 0, color = PAL.mustard, dim, scale = 1 } = {}) {
  const P = new Parts(iso, { dim, s: scale, at: [x, y, z] });
  P.cyl(x, y, z, z + .6, 1, PAL.steel);
  P.cyl(x, y, z + .6, z + 1.4, .7, color);
  const yaw = lerp(-.6, .9, a), up = lerp(.9, .35, a);
  const j1 = [x, y, z + 1.4], L1 = 2.6, L2 = 2.3;
  const j2 = [j1[0] + Math.cos(yaw) * Math.cos(up) * L1, j1[1] + Math.sin(yaw) * Math.cos(up) * L1, j1[2] + Math.sin(up) * L1];
  const down = lerp(-.4, -1.1, a);
  const j3 = [j2[0] + Math.cos(yaw) * Math.cos(down) * L2, j2[1] + Math.sin(yaw) * Math.cos(down) * L2, j2[2] + Math.sin(down) * L2];
  P.part(P.bx(Math.min(j1[0], j3[0]) - .5, Math.min(j1[1], j3[1]) - .5, z, Math.max(j1[0], j3[0]) + .5, Math.max(j1[1], j3[1]) + .5, Math.max(j2[2], j3[2]) + .5), I => {
    const T = p => P.T(...p);
    const k = I.k * scale;
    I.line([T(j1), T(j2)], tones(color).right, .9 * k, { cap: 'round' });
    I.line([T(j1), T(j2)], tones(color).left, .62 * k, { cap: 'round' });
    I.line([T(j2), T(j3)], tones(color).right, .7 * k, { cap: 'round' });
    I.line([T(j2), T(j3)], tones(color).top, .46 * k, { cap: 'round' });
    I.ball(...T(j2), .42 * scale, PAL.steel);
    I.ball(...T(j3), .3 * scale, PAL.steel);
    const g1 = T([j3[0], j3[1] - .25, j3[2] - .5]), g2 = T([j3[0], j3[1] + .25, j3[2] - .5]);
    I.line([T(j3), g1], PAL.rubber, .15 * k); I.line([T(j3), g2], PAL.rubber, .15 * k);
  });
  P.add();
  return { tip: [j3[0], j3[1], j3[2] - .6] };
}

/** A server rack: a dark cabinet with rows of blinking lights (t). */
export function rack(iso, { x, y, z = 0, w = .8, d = 1.2, h = 2.2, t = 0, seed = 1, dim, led = '#6fe3a8' } = {}) {
  const P = new Parts(iso, { dim });
  P.box(x, y, z, x + w, y + d, z + h, '#3b4452');
  P.part(P.bx(x, y, z, x + w, y + d, z + h), I => {
    const B = P.bx(x, y, z, x + w, y + d, z + h);
    for (let r = 0; r < 9; r++) {
      frect(I, B, 'L', .08, .2 + r * .22, w - .08, .34 + r * .22, '#2a313b');
      const on = hash2(seed + r, Math.floor(t * 6 + hash(seed * 3 + r) * 9)) > .35;
      frect(I, B, 'L', w - .2, .24 + r * .22, w - .12, .3 + r * .22, on ? led : '#46505d');
    }
  });
  P.add();
}

// ---------------------------------------------------------------- vehicles

/** Heading of a direction: 0 → +x, 1 → +y, 2 → −x, 3 → −y, or a unit vector [dx, dy]. */
function heading(dir) {
  if (Array.isArray(dir)) { const l = Math.hypot(dir[0], dir[1]) || 1; return [dir[0] / l, dir[1] / l]; }
  return [[1, 0], [0, 1], [-1, 0], [0, -1]][((dir % 4) + 4) % 4];
}
/** Local vehicle frame: f forward along the heading, s to the side; returns a world box mapper. */
function frame(x, y, dir) {
  const [hx, hy] = heading(dir);
  // snap to the nearest axis so boxes stay boxes
  const ax = Math.abs(hx) >= Math.abs(hy) ? [Math.sign(hx) || 1, 0] : [0, Math.sign(hy) || 1];
  const W = (f, s) => [x + f * ax[0] - s * ax[1], y + f * ax[1] + s * ax[0]];
  return {
    ax,
    box: (P, f0, s0, z0, f1, s1, z1, c, o) => {
      const a = W(f0, s0), b = W(f1, s1);
      P.box(Math.min(a[0], b[0]), Math.min(a[1], b[1]), z0, Math.max(a[0], b[0]), Math.max(a[1], b[1]), z1, c, o);
    },
    W,
  };
}
/** Wheels as dark discs on the visible side faces. */
function wheels(P, F, list, r, z, halfW) {
  const fs = list.map(f => f), a = F.W(Math.min(...fs) - r, -halfW - .05), b = F.W(Math.max(...fs) + r, halfW + .05);
  P.part(P.bx(Math.min(a[0], b[0]), Math.min(a[1], b[1]), z, Math.max(a[0], b[0]), Math.max(a[1], b[1]), z + 2 * r), I => {
    for (const f of list) for (const side of [-1, 1]) {
      const c = F.W(f, side * (halfW + .02));
      // only the wheels on the sides the viewer sees
      const n = [-(F.ax[1]) * side, F.ax[0] * side];
      if (n[0] + n[1] <= 0) continue;
      const axisAlongX = Math.abs(F.ax[0]) > .5;
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU, du = Math.cos(a) * r, dv = Math.sin(a) * r;
        pts.push(axisAlongX ? [c[0] + du, c[1], z + r + dv] : [c[0], c[1] + du, z + r + dv]);
      }
      I.face(pts.map(p => P.T(...p)), PAL.rubber, 1, .5);
      const hub = pts.map(p => [lerp(axisAlongX ? c[0] : p[0], p[0], .45), lerp(axisAlongX ? p[1] : c[1], p[1], .45), lerp(z + r, p[2], .45)]);
      I.face(hub.map(p => P.T(...p)), '#aeb6bf', 1, .3);
    }
  });
}

/**
 * A lorry: a cab and a box body (or a tank or a flatbed with a load), facing `dir`, at (x, y) (the
 * middle of its rear axle line). `body` colours the box, `cab` the cab.
 */
export function truck(iso, { x, y, z = 0, dir = 0, cab = PAL.white, body = PAL.signal, kind = 'box', len = 9, dim, load = null, on = null } = {}) {
  const P = new Parts(iso, { dim });
  const F = frame(x, y, dir), hw = 1.25;
  F.box(P, -len / 2, -hw, z + .5, len / 2 - 2.4, hw, z + .9, '#4a535e');
  if (kind === 'box') F.box(P, -len / 2, -hw, z + .9, len / 2 - 2.6, hw, z + 3.8, body);
  else if (kind === 'tank') {
    const a = F.W(-len / 2 + .3, 0), L = len - 3.1;
    if (Math.abs(F.ax[0]) > .5) P.tube('x', F.ax[0] > 0 ? a[0] : a[0] - L, a[1], z + 2.05, L, 1.12, body);
    else P.tube('y', a[0], F.ax[1] > 0 ? a[1] : a[1] - L, z + 2.05, L, 1.12, body);
  }
  else if (kind === 'flat' && load) load(P, F, z + .9);
  // cab
  F.box(P, len / 2 - 2.4, -hw, z + .5, len / 2, hw, z + 2.2, cab);
  F.box(P, len / 2 - 2.4, -hw, z + 2.2, len / 2 - .5, hw, z + 3.3, cab);
  P.part(P.bx(...F.W(len / 2 - 2.4, -hw), z + 2.2, ...F.W(len / 2, hw), z + 3.3), I => {
    // windscreen and side window on the visible faces
    const fa = F.W(len / 2 - .48, -hw * .85), fb = F.W(len / 2 - .48, hw * .85);
    const toFront = F.ax[0] + F.ax[1] > 0;
    if (toFront) I.face([[fa[0], fa[1], z + 2.3], [fb[0], fb[1], z + 2.3], [fb[0], fb[1], z + 3.15], [fa[0], fa[1], z + 3.15]].map(p => P.T(...p)), PAL.glassDeep);
    for (const side of [-1, 1]) {
      const n = [-(F.ax[1]) * side, F.ax[0] * side];
      if (n[0] + n[1] <= 0) continue;
      const a = F.W(len / 2 - 2.1, side * (hw + .02)), b = F.W(len / 2 - .9, side * (hw + .02));
      I.face([[a[0], a[1], z + 2.3], [b[0], b[1], z + 2.3], [b[0], b[1], z + 3.1], [a[0], a[1], z + 3.1]].map(p => P.T(...p)), Math.abs(n[0]) > .5 ? tones(PAL.glassDeep).right : tones(PAL.glassDeep).left);
    }
  });
  wheels(P, F, [-len / 2 + 1.2, -len / 2 + 2.4, len / 2 - 1.3], .5, z, hw);
  if (on) on.shade(P.list.length ? [F.W(-len / 2, -hw), F.W(len / 2, -hw), F.W(len / 2, hw), F.W(-len / 2, hw)] : [], 3.2);
  P.add();
  return { top: [x, y, z + 3.8] };
}

/** A car: body, cabin with glass, wheels; facing `dir`. */
export function car(iso, { x, y, z = 0, dir = 0, color = PAL.teal, dim, on = null, kind = 'car' } = {}) {
  const P = new Parts(iso, { dim });
  const F = frame(x, y, dir), hw = .85, L = kind === 'van' ? 2.6 : 2.2;
  F.box(P, -L, -hw, z + .35, L, hw, z + 1.05, color);
  if (kind === 'van') F.box(P, -L, -hw, z + 1.05, L - 1, hw, z + 2.1, color);
  else F.box(P, -L * .55, -hw * .92, z + 1.05, L * .45, hw * .92, z + 1.55, mix(color, '#ffffff', .1));
  P.part(P.bx(...F.W(-L, -hw), z + 1, ...F.W(L, hw), z + 2.2), I => {
    for (const side of [-1, 1]) {
      const n = [-(F.ax[1]) * side, F.ax[0] * side];
      if (n[0] + n[1] <= 0) continue;
      const g = Math.abs(n[0]) > .5 ? tones(PAL.glassDeep).right : tones(PAL.glassDeep).left;
      const a = F.W(kind === 'van' ? L - 1.9 : -L * .45, side * (hw * (kind === 'van' ? 1 : .92) + .02)), b = F.W(kind === 'van' ? L - 1.1 : L * .35, side * (hw * (kind === 'van' ? 1 : .92) + .02));
      I.face([[a[0], a[1], z + 1.12], [b[0], b[1], z + 1.12], [b[0], b[1], z + (kind === 'van' ? 1.9 : 1.48)], [a[0], a[1], z + (kind === 'van' ? 1.9 : 1.48)]].map(p => P.T(...p)), g);
    }
    if (F.ax[0] + F.ax[1] > 0) {
      const f0 = kind === 'van' ? L - 1 : L * .45, s = hw * .85;
      const a = F.W(f0 + .02, -s), b = F.W(f0 + .02, s);
      I.face([[a[0], a[1], z + 1.08], [b[0], b[1], z + 1.08], [b[0], b[1], z + (kind === 'van' ? 2 : 1.5)], [a[0], a[1], z + (kind === 'van' ? 2 : 1.5)]].map(p => P.T(...p)), PAL.glassDeep);
    }
  });
  wheels(P, F, [-L * .62, L * .62], .36, z, hw);
  if (on) on.shade([F.W(-L, -hw), F.W(L, -hw), F.W(L, hw), F.W(-L, hw)], 1.5);
  P.add();
}

/** A bus or a tram car: long body, a band of windows, a coloured skirt; facing `dir`. */
export function bus(iso, { x, y, z = 0, dir = 0, color = PAL.mustard, len = 12, dim, on = null, tram = false } = {}) {
  const P = new Parts(iso, { dim });
  const F = frame(x, y, dir), hw = 1.25;
  F.box(P, -len / 2, -hw, z + .35, len / 2, hw, z + 3.1, PAL.white);
  F.box(P, -len / 2 + .3, -hw * .8, z + 3.1, len / 2 - .3, hw * .8, z + 3.5, PAL.concrete);
  if (tram) {
    P.part(P.bx(...F.W(-1, -.1), z + 3.5, ...F.W(1, .1), z + 5.2), I => {
      const a = F.W(-1.4, 0), b = F.W(0, 0), c = F.W(1.4, 0);
      I.line([[a[0], a[1], z + 3.5], [b[0], b[1], z + 4.9], [c[0], c[1], z + 3.5]].map(p => P.T(...p)), '#3a434e', Math.max(1, I.k * .12));
    });
  }
  P.part(P.bx(...F.W(-len / 2, -hw), z + .35, ...F.W(len / 2, hw), z + 3.1), I => {
    for (const side of [-1, 1]) {
      const n = [-(F.ax[1]) * side, F.ax[0] * side];
      if (n[0] + n[1] <= 0) continue;
      const dark = Math.abs(n[0]) > .5;
      const sk = [F.W(-len / 2, side * (hw + .02)), F.W(len / 2, side * (hw + .02))];
      I.face([[sk[0][0], sk[0][1], z + .4], [sk[1][0], sk[1][1], z + .4], [sk[1][0], sk[1][1], z + 1.3], [sk[0][0], sk[0][1], z + 1.3]].map(p => P.T(...p)), dark ? tones(color).right : tones(color).left);
      for (let f = -len / 2 + .5; f < len / 2 - 1; f += 1.55) {
        const a = F.W(f, side * (hw + .03)), b = F.W(f + 1.3, side * (hw + .03));
        I.face([[a[0], a[1], z + 1.65], [b[0], b[1], z + 1.65], [b[0], b[1], z + 2.75], [a[0], a[1], z + 2.75]].map(p => P.T(...p)), dark ? tones(PAL.glassDeep).right : tones(PAL.glassDeep).left);
      }
    }
    if (F.ax[0] + F.ax[1] > 0) {
      const a = F.W(len / 2 + .02, -hw * .8), b = F.W(len / 2 + .02, hw * .8);
      I.face([[a[0], a[1], z + 1.5], [b[0], b[1], z + 1.5], [b[0], b[1], z + 2.8], [a[0], a[1], z + 2.8]].map(p => P.T(...p)), PAL.glassDeep);
    }
  });
  if (!tram) wheels(P, F, [-len / 2 + 2, len / 2 - 2.2], .5, z, hw);
  if (on) on.shade([F.W(-len / 2, -hw), F.W(len / 2, -hw), F.W(len / 2, hw), F.W(-len / 2, hw)], 3.3);
  P.add();
}

/** A train of `cars` wagons along a straight track, moving with the head at distance s along `path`. */
export function train(iso, { path, s, cars = 4, len = 14, gap = .8, color = PAL.signal, z = 0, dim, on = null } = {}) {
  for (let i = 0; i < cars; i++) {
    const at = along(path, s - i * (len + gap) - len / 2);
    const dir = [at.d[0], at.d[1]];
    bus(iso, { x: at.p[0], y: at.p[1], z: z + .25, dir, color: i === 0 ? color : mix(color, '#ffffff', .15), len, dim, on, tram: false });
  }
}

/** A forklift carrying a pallet (with `load` boxes), facing `dir`. */
export function forklift(iso, { x, y, z = 0, dir = 0, color = PAL.mustard, lift = .5, load = true, dim } = {}) {
  const P = new Parts(iso, { dim });
  const F = frame(x, y, dir);
  F.box(P, -1.2, -.6, z + .3, .6, .6, z + 1.2, color);
  F.box(P, -1.1, -.55, z + 1.2, .1, .55, z + 1.3, '#3a434e');
  for (const s of [-.5, .5]) F.box(P, -.9, s - .05, z + 1.3, -.8, s + .05, z + 2.3, '#3a434e');
  F.box(P, -1.1, -.55, z + 2.3, .1, .55, z + 2.4, '#3a434e');
  F.box(P, .6, -.55, z + .2, .75, .55, z + 2.4, '#59616b');
  const lz = z + .25 + lift * 1.2;
  F.box(P, .75, -.5, lz, 1.95, .5, lz + .12, '#59616b');
  if (load) { F.box(P, .8, -.55, lz + .12, 1.95, .55, lz + .3, '#c9a66b'); F.box(P, .85, -.5, lz + .3, 1.9, .5, lz + 1.1, PAL.sand); }
  wheels(P, F, [-.8, .3], .28, z, .6);
  P.add();
}

// ---------------------------------------------------------------- nature and street furniture

/** A round tree: trunk and a crown of one to three balls; `pop` (0–1) grows it. */
export function tree(iso, { x, y, z = 0, h = 4.2, r = 2, c = PAL.leaf, seed = 1, pop = 1, dim, on = null, kind = 'round' } = {}) {
  if (pop <= 0) return;
  const P = new Parts(iso, { s: back(pop), at: [x, y, z], dim });
  P.box(x - .22, y - .22, z, x + .22, y + .22, z + h * (kind === 'pine' ? .3 : .5), '#8a6a52');
  if (kind === 'pine') {
    P.cone(x, y, z + h * .22, z + h * 1.05, r * .95, PAL.pine, { n: 14 });
    P.cone(x, y, z + h * .55, z + h * 1.38, r * .74, PAL.pine, { n: 14 });
    P.cone(x, y, z + h * .9, z + h * 1.72, r * .52, PAL.pine, { n: 14 });
  } else if (kind === 'poplar') {
    P.part([x - r * .6, y - r * .6, z + h * .4, x + r * .6, y + r * .6, z + h * 1.5], I => {
      const [sx, sy] = I.P(...P.T(x, y, z + h * .95)), s = I.k * P.s;
      const t = tones(c);
      I.g.beginPath(); I.g.ellipse(sx, sy, r * .62 * s, h * .62 * s, 0, 0, TAU); I.g.fillStyle = I.paint(t.left); I.g.fill();
      I.g.save(); I.g.clip();
      I.g.beginPath(); I.g.ellipse(sx + r * .35 * s, sy + r * .2 * s, r * .62 * s, h * .62 * s, 0, 0, TAU); I.g.fillStyle = I.paint(t.right); I.g.fill();
      I.g.beginPath(); I.g.ellipse(sx - r * .35 * s, sy - r * .4 * s, r * .5 * s, h * .55 * s, 0, 0, TAU); I.g.fillStyle = I.paint(t.top); I.g.fill();
      I.g.restore();
    });
  } else {
    const n = 1 + Math.floor(hash(seed) * 2.2), zc = z + h * .5 + r * .72;
    P.ball(x, y, zc, r, c);
    if (n > 1) P.ball(x + r * .4, y - r * .4, zc + r * .5, r * .74, c);
    if (n > 2) P.ball(x - r * .5, y + r * .25, zc + r * .42, r * .62, c);
  }
  if (on) on.shade(circlePts(x, y, r * .8 * back(pop), 14), (h * (kind === 'pine' ? 1.5 : 1.05)) * back(pop));
  P.add();
}
/** A low bush or a hedge ball. */
export function bush(iso, { x, y, z = 0, r = .9, c = PAL.hedge, pop = 1, dim, on = null } = {}) {
  if (pop <= 0) return;
  const P = new Parts(iso, { s: back(pop), at: [x, y, z], dim });
  P.ball(x, y, z + r * .7, r, c);
  if (on) on.shade(circlePts(x, y, r * .8, 6), r * 1.2);
  P.add();
}
/** A street lamp. */
export function lamp(iso, { x, y, z = 0, h = 4.5, on: G = null, lit = 0, dim } = {}) {
  const P = new Parts(iso, { dim });
  P.box(x - .08, y - .08, z, x + .08, y + .08, z + h, '#4b5561');
  P.box(x - .1, y - .9, z + h - .12, x + .1, y + .1, z + h, '#4b5561');
  P.box(x - .2, y - 1.1, z + h - .3, x + .2, y - .6, z + h - .05, lit ? PAL.lit : PAL.concrete);
  if (G) G.shade(circlePts(x, y, .1, 4), h);
  P.add();
}
/** A bench. */
export function bench(iso, { x, y, z = 0, along = 'x', dim, c = '#a7744f' } = {}) {
  const P = new Parts(iso, { dim });
  const [w, d] = along === 'x' ? [1.8, .5] : [.5, 1.8];
  P.box(x, y, z + .45, x + w, y + d, z + .55, c);
  P.box(x + (along === 'x' ? 0 : 0), y, z + .55, x + (along === 'x' ? w : .1), y + (along === 'x' ? .1 : d), z + 1, c);
  P.box(x + .1, y + .1, z, x + .2, y + .2, z + .45, '#4b5561');
  P.box(x + w - .2, y + d - .2, z, x + w - .1, y + d - .1, z + .45, '#4b5561');
  P.add();
}
/** A fence of posts and rails along a straight path. */
export function fence(iso, path, { z = 0, h = 1.1, c = PAL.white, dim } = {}) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const P = new Parts(iso, { dim });
    const n = Math.max(1, Math.round(L / 2));
    for (let j = 0; j <= n; j++) {
      const t = j / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t);
      P.box(x - .08, y - .08, z, x + .08, y + .08, z + h, c);
    }
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (const hz of [h * .45, h * .85]) P.box(x0 - .04, y0 - .04, z + hz, x1 + .04, y1 + .04, z + hz + .1, c);
    P.add();
  }
}
/** A market stall with a striped awning and goods. */
export function stall(iso, { x, y, z = 0, c = PAL.signal, goods = [PAL.mustard, PAL.leaf, PAL.brick], dim, on = null } = {}) {
  const P = new Parts(iso, { dim });
  P.box(x, y, z, x + 3, y + 1.6, z + .95, '#b88a5e');
  for (let i = 0; i < 6; i++) P.ball(x + .35 + (i % 3) * .95, y + .4 + Math.floor(i / 3) * .7, z + 1.1, .26, goods[i % goods.length]);
  for (const [px, py] of [[x, y], [x + 2.9, y], [x, y + 1.5], [x + 2.9, y + 1.5]]) P.box(px, py, z + .95, px + .1, py + .1, z + 2.4, '#4b5561');
  P.faces([{ c, pts: [[x - .2, y - .3, z + 2.9], [x + 3.2, y - .3, z + 2.9], [x + 3.2, y + 1.9, z + 2.3], [x - .2, y + 1.9, z + 2.3]] }], { shade: true });
  P.part(P.bx(x - .2, y - .3, z + 2.3, x + 3.2, y + 1.9, z + 2.9), I => {
    for (let i = 0; i < 4; i++) {
      const a = x - .2 + i * .85 + .42, b = a + .42;
      I.face([P.T(a, y - .3, z + 2.9), P.T(b, y - .3, z + 2.9), P.T(b, y + 1.9, z + 2.3), P.T(a, y + 1.9, z + 2.3)], tones('#ffffff').top, .95, .3);
    }
  });
  if (on) on.shade(rectPts(x, y, x + 3, y + 1.6), 2.4);
  P.add();
}

/**
 * A cloud drifting over the world at height z: a flat-bottomed cluster of white puffs (lit top,
 * a cooler underside), its shadow a soft patch on whatever lies below it (drawn over the world,
 * as a real cloud's would be). `s` is its length in metres; `t` drifts it along +x at `speed`.
 */
export function cloud(iso, { x, y, z = 30, s = 12, t = 0, speed = .6, seed = 1, shadow = true, on = null } = {}) {
  const cx = x + t * speed;
  iso.add([cx - s / 2, y - s / 4, z, cx + s / 2, y + s / 4, z + s * .4], (g, I) => {
    if (shadow) {
      // the shadow falls on the tile `on` (clipped to its top), or on the ground plane
      const gz = on ? on.z : 0;
      g.save();
      if (on) { g.beginPath(); [[on.x0, on.y0], [on.x1, on.y0], [on.x1, on.y1], [on.x0, on.y1]].map(q => I.P(q[0], q[1], gz)).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.clip(); }
      const [gx, gy] = I.P(cx + s * .15, y + s * .1, gz);
      g.beginPath(); g.ellipse(gx, gy, s * .55 * I.k, s * .26 * I.k, 0, 0, TAU);
      g.fillStyle = 'rgba(44,62,86,.08)'; g.fill();
      g.restore();
    }
    const [bx, by] = I.P(cx, y, z), k = I.k;
    const puffs = [[-.32, .2, .2], [-.1, .32, .27], [.16, .3, .23], [.34, .16, .17], [0, .12, .2]];
    // the underside, then the lit puffs, all cut flat at the bottom
    g.save();
    g.beginPath(); g.rect(bx - s * k, by - s * k, 2 * s * k, s * k + s * .06 * k); g.clip();
    g.beginPath(); puffs.forEach(([px, py, pr], i) => { const r = pr * s * k * (.9 + hash2(seed, i) * .2); g.moveTo(bx + px * s * k + r, by - py * s * k * .55 + s * .05 * k); g.arc(bx + px * s * k, by - py * s * k * .55 + s * .05 * k, r, 0, TAU); });
    g.fillStyle = I.paint('#dfe7ee'); g.fill();
    g.beginPath(); puffs.forEach(([px, py, pr], i) => { const r = pr * s * k * (.9 + hash2(seed, i) * .2); g.moveTo(bx + px * s * k + r, by - py * s * k * .55 - s * .02 * k); g.arc(bx + px * s * k, by - py * s * k * .55 - s * .02 * k, r, 0, TAU); });
    g.fillStyle = I.paint('#ffffff'); g.fill();
    g.restore();
  }, { layer: 2 });
}

// ---------------------------------------------------------------- people

/**
 * A person standing or walking at (x, y, z), facing `dir` (0 +x, 1 +y, 2 −x, 3 −y, or a vector).
 * `walk` is the stride phase in steps (advance it with distance: about 1.4 steps a metre), `t`
 * the time for small idle motion. Clothes and hair are seeded by `seed` unless given. `carry`
 * puts a parcel in the arms, `wave` raises an arm, `point` points ahead, `sit` seats the figure.
 * People are drawn at 1.3 times life size by default (`scale`), as isometric infographics do, so
 * they read beside buildings.
 */
export function person(iso, { x, y, z = 0, dir = 1, walk = null, t = 0, seed = 1, shirt = null, pants = null, skin = null, hair = null, hat = null, carry = null, wave = false, sit = false, point = false, scale = 1.3, dim, on = null, long = null } = {}) {
  const S = {
    shirt: shirt ?? pick(PAL.shirts, seed * 3.1), pants: pants ?? pick(['#34445e', '#3b4048', '#6f7b88', '#8a6f55', '#2f5d5b'], seed * 5.3),
    skin: skin ?? pick(PAL.skin, seed * 7.7), hair: hair ?? pick(PAL.hair, seed * 2.9), long: long ?? hash(seed * 9.1) > .62,
  };
  const [hx, hy] = heading(dir);
  const H = 1.8 * scale;
  iso.add([x - .3, y - .3, z, x + .3, y + .3, z + H], (g, I) => {
    const [sx, sy] = I.P(x, y, z), k = I.k * scale;
    const facing = (hx - hy) >= 0 ? 1 : -1;       // toward screen right or left
    const front = (hx + hy) > -.01;                // toward the viewer
    if (k * 1.75 < 10) { tiny(g, I, sx, sy, k, S); return; }
    const ph = walk == null ? 0 : Math.sin(walk * Math.PI);
    const bob = walk == null ? 0 : Math.abs(Math.cos(walk * Math.PI)) * .025;
    const hip = sy - (sit ? .5 : .86 + bob) * k, sh = sy - (sit ? 1.02 : 1.38 + bob) * k, head = sh - .2 * k;
    const legW = .17 * k, armW = .125 * k, swK = walk == null ? 0 : .2;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const leg = (sgn, near) => {
      const foot = sit ? [sx + (.36 * facing + sgn * .07) * k, sy - .06 * k] : [sx + sgn * .075 * k + ph * sgn * swK * k * facing, sy - .07 * k];
      g.beginPath(); g.moveTo(sx + sgn * .075 * k, hip);
      if (sit) g.lineTo(sx + (.34 * facing + sgn * .07) * k, hip + .02 * k);
      g.lineTo(foot[0], foot[1]);
      g.strokeStyle = I.paint(near ? tones(S.pants).left : tones(S.pants).right); g.lineWidth = legW; g.stroke();
      g.beginPath(); g.ellipse(foot[0] + facing * .05 * k, sy - .045 * k, .12 * k, .06 * k, 0, 0, TAU); g.fillStyle = I.paint('#2a2e35'); g.fill();
    };
    leg(-facing, false); leg(facing, true);
    // the torso: a rounded block in two tones, the shaded half away from the light
    const tw = .215 * k, ww = .17 * k;
    const torso = () => {
      g.beginPath();
      g.moveTo(sx - tw, sh + .08 * k); g.quadraticCurveTo(sx - tw, sh - .03 * k, sx - tw + .09 * k, sh - .03 * k);
      g.lineTo(sx + tw - .09 * k, sh - .03 * k); g.quadraticCurveTo(sx + tw, sh - .03 * k, sx + tw, sh + .08 * k);
      g.lineTo(sx + ww, hip + .05 * k); g.lineTo(sx - ww, hip + .05 * k); g.closePath();
    };
    torso(); g.fillStyle = I.paint(tones(S.shirt).left); g.fill();
    g.save(); torso(); g.clip(); g.fillStyle = I.paint(tones(S.shirt).right); g.fillRect(sx + .045 * k, sh - .1 * k, tw * 2, hip - sh + .3 * k); g.restore();
    const arm = (sgn, near) => {
      const ax0 = sx + sgn * (tw - .05 * k), ay0 = sh + .06 * k;
      let ex, ey;
      if (carry) { ex = sx + facing * .26 * k + sgn * .06 * k; ey = sh + .3 * k; }
      else if (wave && sgn === facing) { ex = ax0 + facing * .2 * k + Math.sin(t * 7) * .06 * k; ey = sh - .46 * k; }
      else if (point && sgn === facing) { ex = ax0 + facing * .56 * k; ey = sh - .02 * k; }
      else if (sit) { ex = sx + facing * .32 * k; ey = hip - .06 * k; }
      else { ex = ax0 - ph * sgn * swK * .8 * k * facing + sgn * .03 * k; ey = hip + .06 * k; }
      g.beginPath(); g.moveTo(ax0, ay0); g.lineTo(ex, ey);
      g.strokeStyle = I.paint(near ? tones(S.shirt).left : tones(S.shirt).right); g.lineWidth = armW; g.stroke();
      g.beginPath(); g.arc(ex, ey, .07 * k, 0, TAU); g.fillStyle = I.paint(S.skin); g.fill();
    };
    if (!carry) arm(-facing, false);
    if (carry) parcelAt(g, I, sx + facing * .24 * k, sh + .22 * k, .42 * k, typeof carry === 'string' ? carry : PAL.sand);
    arm(facing, true);
    if (carry) arm(-facing, false);
    // neck, head and hair
    g.fillStyle = I.paint(tones(S.skin).right); g.fillRect(sx - .05 * k, head + .08 * k, .1 * k, .12 * k);
    const hr = .16 * k;
    if (S.long) { g.beginPath(); g.ellipse(sx - facing * .04 * k, head + .1 * k, hr * .95, hr * 1.25, 0, 0, TAU); g.fillStyle = I.paint(S.hair); g.fill(); }
    g.beginPath(); g.arc(sx, head, hr, 0, TAU); g.fillStyle = I.paint(S.skin); g.fill();
    g.beginPath();
    if (front) g.arc(sx - facing * .02 * k, head - .015 * k, hr * 1.05, facing > 0 ? Math.PI * .92 : Math.PI * .98, facing > 0 ? Math.PI * 2.02 : Math.PI * 2.08);
    else g.arc(sx, head, hr * 1.05, 0, TAU);
    g.closePath(); g.fillStyle = I.paint(S.hair); g.fill();
    if (front) { g.beginPath(); g.arc(sx + facing * .07 * k, head + .01 * k, hr * .62, 0, TAU); g.fillStyle = I.paint(S.skin); g.fill(); }
    if (hat) {
      g.fillStyle = I.paint(hat);
      g.beginPath(); g.ellipse(sx, head - hr * .45, hr * 1.4, hr * .34, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(sx, head - hr * .38, hr * 1.02, Math.PI, 0); g.fill();
    }
  }, { dim });
  if (on) on.shade(circlePts(x, y, .25 * scale, 8), (sit ? 1.1 : 1.75) * scale);
}
function tiny(g, I, sx, sy, k, S) {
  const h = 1.75 * k;
  g.beginPath(); g.moveTo(sx - .16 * k, sy); g.lineTo(sx - .2 * k, sy - h * .72); g.lineTo(sx + .2 * k, sy - h * .72); g.lineTo(sx + .16 * k, sy); g.closePath();
  g.fillStyle = I.paint(S.shirt); g.fill();
  g.beginPath(); g.arc(sx, sy - h * .86, .17 * k, 0, TAU); g.fillStyle = I.paint(S.skin); g.fill();
}
/** A parcel drawn in frame space at (bx, by), s pixels across. */
function parcelAt(g, I, bx, by, s, c) {
  const t = tones(c);
  const top = [[bx, by - s * .55], [bx + s * .5, by - s * .3], [bx, by - s * .05], [bx - s * .5, by - s * .3]];
  const poly = (p, col) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fillStyle = I.paint(col); g.fill(); };
  poly([[bx - s * .5, by - s * .3], [bx, by - s * .05], [bx, by + s * .45], [bx - s * .5, by + s * .2]], t.left);
  poly([[bx + s * .5, by - s * .3], [bx, by - s * .05], [bx, by + s * .45], [bx + s * .5, by + s * .2]], t.right);
  poly(top, t.top);
}

/** A walker along a path at time t: speed m/s, start offset s0; loops when `loop`. Returns where it is. */
export function walker(iso, path, t, { speed = 1.3, s0 = 0, loop = true, ...o } = {}) {
  const L = pathLength(path);
  let s = s0 + t * speed;
  if (loop) s = ((s % L) + L) % L; else s = clamp(s, 0, L);
  const a = along(path, s);
  person(iso, { x: a.p[0], y: a.p[1], z: a.p[2], dir: [a.d[0], a.d[1]], walk: s * 1.45, t, ...o });
  return a;
}

/**
 * A queue of people standing along `path`, its head (the door) first, `gap` metres apart, facing
 * the head. Every `cycle` seconds the line moves up one place in `step` seconds (they walk, the
 * first steps in through the door), and someone new joins at the back, so it never runs dry.
 * Person i of the line (counted from the first who ever stood in it) is seeded by i; `mark` wears
 * the signal colour; every `carry`-th one holds a parcel.
 */
export function queue(iso, path, t, { n = 12, gap = 1.2, cycle = 2.8, step = .9, seed = 1, on = null, dim, mark = -1, carry = 4 } = {}) {
  const ph = ((t % cycle) + cycle) % cycle, k = Math.floor(t / cycle) + inOut(clamp(ph / step));
  const moving = ph < step, L = pathLength(path);
  for (let i = Math.floor(k); i <= Math.floor(k) + n; i++) {
    const s = (i - k) * gap;
    if (s < -gap * .45 || s > L) continue;
    const a = along(path, Math.max(0, s));
    person(iso, { x: a.p[0] + a.d[0] * Math.min(0, s), y: a.p[1] + a.d[1] * Math.min(0, s), z: a.p[2], dir: [-a.d[0], -a.d[1]], walk: moving ? ph / step * 2 : null, t, seed: seed * 31 + i, on, dim, shirt: i === mark ? PAL.signal : null, carry: carry > 0 && i % carry === 2 ? PAL.sand : null });
  }
}

// ---------------------------------------------------------------- tokens of a flow

/** A parcel (a small box) at a world point: the token of a supply chain. */
export function parcel(iso, { x, y, z = 0, s = 1, c = PAL.sand, tape = true, dim } = {}) {
  const P = new Parts(iso, { dim });
  P.box(x - s / 2, y - s / 2, z, x + s / 2, y + s / 2, z + s * .8, c);
  if (tape) P.part(P.bx(x - s / 2, y - s / 2, z, x + s / 2, y + s / 2, z + s * .8), I => {
    I.line([[x - s / 2, y, z + s * .8 + .005], [x + s / 2, y, z + s * .8 + .005]], mix(c, '#ffffff', .45), Math.max(.8, I.k * s * .12), { cap: 'butt' });
    I.line([[x + s / 2 + .005, y, z], [x + s / 2 + .005, y, z + s * .8]], mix(c, '#ffffff', .3), Math.max(.8, I.k * s * .12), { cap: 'butt' });
  });
  P.add();
}
/** A token ball (a drop, a coin seen at an angle, a data packet). */
export function token(iso, { x, y, z = 0, r = .5, c = PAL.signal, dim, ring = false }) {
  iso.add([x - r, y - r, z, x + r, y + r, z + 2 * r], (g, I) => {
    I.ball(x, y, z + r, r, c);
    if (ring) { const [sx, sy] = I.P(x, y, z + r); g.beginPath(); g.arc(sx, sy, r * I.k * 1.7, 0, TAU); g.strokeStyle = I.paint(c, .5); g.lineWidth = Math.max(1, I.k * .1); g.stroke(); }
  }, { dim });
}
