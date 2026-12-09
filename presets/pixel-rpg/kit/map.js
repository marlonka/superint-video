/**
 * pixel-rpg map: the overworld, seen from straight above, for routes, journeys and anything in
 * stages. The land grows around the route as an island: sand on its shore, grass in two greens,
 * forests and ranges of mountains away from the road, the sea in bands from shallows to deep
 * water. Every boundary is dithered on the Bayer grid, the way an overworld blends its tiles.
 * The stops are landmarks: a village, a tower, a cave, a castle.
 *
 * `overworld()` paints the still map once into a layer; `glitter()` puts the moving light on
 * the sea; `route()` is the road as a smooth curve with a point at any distance along it.
 */
import { random } from '/runtime/scene.js';
import { PAL, layer, rect, dot, oval, poly, line, step, bayer, clamp, text, measure } from './px.js';
import { castle } from './world.js';

// ---------------------------------------------------------------- noise

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function lattice(seed, cell, w, h) {
  const nx = Math.ceil(w / cell) + 2, ny = Math.ceil(h / cell) + 2, v = new Float32Array(nx * ny);
  for (let i = 0; i < v.length; i++) v[i] = random(seed, i);
  return { cell, nx, v };
}
function sample(L, x, y) {
  const gx = x / L.cell, gy = y / L.cell, ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const i = iy * L.nx + ix, a = L.v[i], b = L.v[i + 1], c = L.v[i + L.nx], d = L.v[i + L.nx + 1];
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
/** Smooth seeded noise over [0, w) × [0, h), about 0.5 on average, in three octaves from `base` px. */
function fbm(seed, w, h, base) {
  const o = [lattice(`${seed}a`, base, w, h), lattice(`${seed}b`, base / 2, w, h), lattice(`${seed}c`, base / 4, w, h)];
  return (x, y) => sample(o[0], x, y) * 0.55 + sample(o[1], x, y) * 0.3 + sample(o[2], x, y) * 0.15;
}
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py);
}

// ---------------------------------------------------------------- the road

/**
 * The road through `stops` ([[x, y]…]) as a smooth curve: {total, at(s) → [x, y, dx, dy],
 * stopLen[i]} where s is the distance along it in pixels.
 */
export function route(stops, n = 24) {
  const P = [stops[0], ...stops, stops[stops.length - 1]];
  const pts = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      pts.push([0, 1].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  pts.push(stops[stops.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const at = s => {
    s = clamp(s, 0, total);
    let i = 1;
    while (i < len.length - 1 && len[i] < s) i++;
    const k = (s - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]);
    const a = pts[i - 1], b = pts[i];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0], b[1] - a[1]];
  };
  return { total, at, stopLen: stops.map((_, i) => len[Math.min(len.length - 1, i * n)]) };
}

/** The road drawn as dashes: walked to `upTo` px in gold, the rest in cream; an ink shadow under both. */
export function road(g, R, upTo) {
  for (let s = 2; s < R.total - 2; s += 5) {
    const [x, y] = R.at(s);
    const walked = s <= upTo;
    rect(g, Math.round(x), Math.round(y) + 1, 2, 2, PAL.ink);
    rect(g, Math.round(x), Math.round(y), 2, 2, walked ? PAL.gold : PAL.cream);
    if (walked) dot(g, Math.round(x), Math.round(y), PAL.lemon);
  }
}

// ---------------------------------------------------------------- the map

/** A tree top on the map: a small round crown on a stub. */
export function mapTree(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  rect(g, x - 1, y - 2, 3, 3, PAL.ink); dot(g, x, y - 1, PAL.bark);
  oval(g, x, y - 6, 5, 5, PAL.ink); oval(g, x, y - 6, 4, 4, PAL.forest);
  oval(g, x - 1, y - 7, 2, 2, PAL.leaf); dot(g, x - 2, y - 8, PAL.grass);
}
/** A mountain on the map: lit on the left, snow on the top, `s` px high. */
export function mapMountain(g, x, y, s = 10) {
  x = Math.round(x); y = Math.round(y);
  const w = Math.round(s * 1.2);
  poly(g, [[x - w - 1, y + 1], [x + 0.5, y - s - 1], [x + w + 2, y + 1]], PAL.ink);
  poly(g, [[x - w, y], [x + 0.5, y - s], [x + 0.5, y]], PAL.pebble);
  poly(g, [[x + 0.5, y - s], [x + w + 1, y], [x + 0.5, y]], PAL.stone);
  const sn = Math.round(s * 0.38);
  poly(g, [[x - Math.round(w * 0.38), y - s + sn], [x + 0.5, y - s], [x + Math.round(w * 0.38) + 1, y - s + sn], [x + 0.5, y - s + sn - 2]], PAL.snow);
  line(g, x, y - s + 2, x - 2, y - 2, PAL.mist);
}

/**
 * The overworld for a screen of w × h with the road through `stops`: returns a layer with the
 * still picture and `water`, a list of sea points for `glitter()`.
 */
export function overworld(w, h, stops, { seed = 'map', R = 40 } = {}) {
  const M = layer(w, h), img = M.g.createImageData(w, h), d = img.data;
  const E = fbm(`${seed}e`, w, h, 52), F = fbm(`${seed}f`, w, h, 30), Mt = fbm(`${seed}m`, w, h, 40), G = fbm(`${seed}g`, w, h, 14);
  const segs = stops.length > 1 ? stops.slice(1).map((b, i) => [stops[i], b]) : [[stops[0], stops[0]]];
  const C = {};
  for (const k of Object.keys(PAL)) C[k] = hex(PAL[k]);
  const kind = new Uint8Array(w * h);
  const water = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let dr = Infinity;
      for (const [a, b] of segs) dr = Math.min(dr, segDist(x, y, a, b));
      const e = 1 - dr / R + (E(x, y) - 0.5) * 1.3;
      const t = (bayer(x, y) / 16 - 0.5) * 0.08;
      let c, k = 0;
      if (e + t < -0.55) c = C.abyss;
      else if (e + t < -0.25) c = C.navy;
      else if (e + t < -0.08) c = C.sea;
      else if (e < -0.022) c = C.sky;
      else if (e < 0) c = C.foam;
      else if (e + t < 0.1) { c = C.sand; k = 1; }
      else {
        k = 2;
        const gv = G(x, y) + t;
        c = gv > 0.6 ? C.leaf : gv < 0.36 ? C.lime : C.grass;
        if (Mt(x, y) + t > 0.6 && e > 0.32 && dr > 15) { c = gv > 0.5 ? C.stone : C.pebble; k = 3; }
        else if (F(x, y) + t > 0.56 && e > 0.16 && dr > 9) { c = gv > 0.5 ? C.pine : C.forest; k = 4; }
      }
      if (e < -0.12 && (x * 7 + y * 13) % 241 === 0) water.push([x, y]);
      kind[y * w + x] = k;
      const i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  M.g.putImageData(img, 0, 0);
  // mountains and trees on their ground, back to front
  const things = [];
  for (let y = 6; y < h + 8; y += 7) for (let x = 4; x < w; x += 10) {
    const jx = x + Math.round((random(seed, x * 31 + y) - 0.5) * 6) + (Math.floor(y / 7) % 2 ? 5 : 0), jy = y + Math.round((random(seed, x * 17 + y * 3) - 0.5) * 3);
    if (jx < 0 || jx >= w || jy < 0 || jy >= h) continue;
    if (kind[jy * w + jx] === 3) things.push([jy, 'm', jx, 8 + Math.floor(random(seed, x + y * 7) * 5)]);
  }
  for (let y = 4; y < h + 6; y += 6) for (let x = 2; x < w; x += 7) {
    const jx = x + (Math.floor(y / 6) % 2 ? 3 : 0) + Math.round((random(seed, x * 13 + y * 5) - 0.5) * 3), jy = y;
    if (jx < 0 || jx >= w || jy >= h) continue;
    if (kind[jy * w + jx] === 4) things.push([jy, 't', jx]);
  }
  things.sort((a, b) => a[0] - b[0]);
  for (const th of things) th[1] === 'm' ? mapMountain(M.g, th[2], th[0], th[3]) : mapTree(M.g, th[2], th[0]);
  M.water = water;
  return M;
}

/** Light on the sea: short dashes that come and go on a step. */
export function glitter(g, water, time) {
  const s = step(time, 5);
  water.forEach(([x, y], i) => {
    const k = (s + i * 3) % 7;
    if (k > 2) return;
    rect(g, x - (k === 1 ? 1 : 0), y, k === 1 ? 4 : 2, 1, k === 1 ? PAL.ice : PAL.sky);
  });
}

// ---------------------------------------------------------------- landmarks

const ROOFS = [[PAL.red, PAL.coral], [PAL.navy, PAL.sea]];
function hut(g, x, y, w, roof) {
  const hgt = Math.round(w * 0.55);
  rect(g, x - 1, y - hgt - 1, w + 2, hgt + 2, PAL.ink); rect(g, x, y - hgt, w, hgt, PAL.cream); rect(g, x + w - 2, y - hgt, 2, hgt, PAL.sand);
  rect(g, x + Math.round(w / 2) - 1, y - 4, 3, 4, PAL.bark);
  poly(g, [[x - 3, y - hgt + 1], [x + w / 2, y - hgt - Math.round(w * 0.55)], [x + w + 3, y - hgt + 1]], PAL.ink);
  poly(g, [[x - 2, y - hgt], [x + w / 2, y - hgt - Math.round(w * 0.55) + 1], [x + w + 2, y - hgt]], roof[0]);
  poly(g, [[x - 1, y - hgt], [x + w / 2 - 0.5, y - hgt - Math.round(w * 0.55) + 3], [x + w / 2 - 0.5, y - hgt]], roof[1]);
}
/**
 * A landmark standing on (x, y): 'village', 'tower', 'cave' or 'castle'. Returns its height, for
 * the badge above it.
 */
export function landmark(g, kind, x, y, time = 0) {
  x = Math.round(x); y = Math.round(y);
  if (kind === 'village') {
    hut(g, x - 13, y - 2, 12, ROOFS[0]); hut(g, x + 2, y + 2, 11, ROOFS[1]); hut(g, x - 5, y + 6, 9, ROOFS[0]);
    return 22;
  }
  if (kind === 'tower') {
    rect(g, x - 5, y - 22, 11, 23, PAL.ink); rect(g, x - 4, y - 21, 9, 21, PAL.mist); rect(g, x + 2, y - 21, 3, 21, PAL.pebble);
    for (let i = -4; i <= 4; i += 3) rect(g, x + i, y - 25, 2, 3, PAL.ink);
    rect(g, x - 1, y - 16, 2, 4, PAL.ink); dot(g, x - 1, y - 15, step(time, 2) % 2 ? PAL.gold : PAL.amber);
    rect(g, x - 1, y - 5, 3, 5, PAL.ink);
    poly(g, [[x - 7, y - 23], [x + 0.5, y - 36], [x + 8, y - 23]], PAL.ink); poly(g, [[x - 6, y - 24], [x + 0.5, y - 35], [x + 7, y - 24]], PAL.wine); poly(g, [[x - 5, y - 24], [x, y - 33], [x, y - 24]], PAL.red);
    return 36;
  }
  if (kind === 'cave') {
    oval(g, x, y - 6, 15, 10, PAL.ink); oval(g, x, y - 6, 14, 9, PAL.stone); oval(g, x - 3, y - 9, 9, 5, PAL.pebble); dot(g, x - 6, y - 12, PAL.mist);
    rect(g, x - 15, y - 1, 31, 3, PAL.ink);
    oval(g, x + 1, y - 3, 5, 6, PAL.ink); rect(g, x - 4, y - 3, 11, 3, PAL.ink);
    return 18;
  }
  castle(g, x, y, 30, { time, roof: PAL.navy, roofL: PAL.sea });
  return 34;
}

/** A round badge with a number, its middle at (x, y): ink rim, filled `fill`. */
export function badge(g, x, y, n, { fill = PAL.navy, ink = PAL.snow } = {}) {
  x = Math.round(x); y = Math.round(y);
  oval(g, x, y, 7, 7, PAL.ink); oval(g, x, y, 6, 6, PAL.snow); oval(g, x, y, 5, 5, fill);
  const s = String(n);
  text(g, s, x - Math.floor(measure(s) / 2) + 1, y + 5, { colour: ink, shadow: null });
}
