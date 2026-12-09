/**
 * colored-pencil subjects: what a natural-history plate shows. The ground cut open with its
 * horizons, stones, roots and a worm in its burrow; the plants over it (grasses, a dandelion in
 * flower and in seed, a poppy, leaves, a seedling, a bean); a landscape for a place; the
 * pencils themselves. Every function returns items for plate() (lists of strokes in the order
 * they are drawn) and is built once per size; only what moves (seeds in the wind, a worm) is
 * made per frame. Light comes from the upper left; a hand hatches from lower left to upper
 * right, so the first coat of every area runs at about −60°.
 */
import { random } from '/runtime/scene.js';
import { TAU, clamp, lerp, R, fbm1, line, hatch, flow, tube, outline, blob, spline, roundTone, inside, bounds, curl } from './pencil.js';

export const LIGHT = [-0.62, -0.78];
const item = (strokes, tag = '') => ({ strokes: strokes.filter(Boolean), tag });
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 2D value noise in about −1..1 from two 1D ones (enough for pressure lanes and patches). */
export const n2 = (seed, x, y) => fbm1(seed, x + fbm1(`${seed}y`, y) * 2.3);

// ---------------------------------------------------------------- the ground, cut open

/**
 * A cut through the ground from x0 to x1: the surface near y (gently uneven) and horizons under
 * it, depths[i] px deep. The cut fades out raggedly toward the sides (fadeL, fadeR) and its
 * foot. Returns {surf(x), bound(i, x), within(i), vig(x, y), x0, x1, y, yb, n}.
 */
export function ground({ x0, x1, y, depths, u, seed = 'g', fadeL = true, fadeR = true, foot = 12 }) {
  const surf = x => y + fbm1(`${seed}s`, x / (26 * u)) * 0.9 * u;
  const cum = [0];
  depths.forEach(d => cum.push(cum[cum.length - 1] + d));
  const bound = (i, x) => (i === 0 ? surf(x) : surf(x) + cum[i] + fbm1(`${seed}b${i}`, x / (17 * u)) * 1.8 * u + fbm1(`${seed}c${i}`, x / (4.5 * u)) * 0.35 * u);
  const yb = y + cum[cum.length - 1];
  const vig = (x, yy) => {
    const e = fbm1(`${seed}v`, yy / (6 * u)) * 2.5 * u, f = fbm1(`${seed}w`, x / (8 * u)) * 3 * u;
    const dl = fadeL ? (x - x0 - e) / (8 * u) : 9, dr = fadeR ? (x1 - x + e) / (8 * u) : 9, db = (yb - yy + f) / (foot * u);
    return clamp(Math.min(dl, dr, db));
  };
  const within = i => (x, yy) => x >= x0 && x <= x1 && yy >= bound(i, x) && (i >= depths.length - 1 ? yy < yb + 4 * u : yy < bound(i + 1, x));
  return { surf, bound, vig, within, x0, x1, y, yb, n: depths.length, depths, u, seed };
}

/** The soils: coats of hatching [pencil, angle, gap (u), pressure] and what lies in them. */
export const SOILS = {
  humus: { coats: [['umber', -1.05, 0.3, 1.05], ['sepia', -0.38, 0.46, 0.75], ['violet', -1.3, 0.8, 0.25]], crumbs: 0.9, darkTop: 0.4 },
  loam: { coats: [['sienna', -1.05, 0.32, 1.0], ['umber', -0.45, 0.58, 0.5], ['ochre', -1.25, 0.8, 0.35]], crumbs: 0.35, pebbles: 0.5 },
  clay: { coats: [['ochre', -1.05, 0.32, 1.05], ['orange', -0.5, 0.55, 0.5], ['sienna', -1.3, 0.85, 0.35]], mottle: 0.6, pebbles: 0.25 },
  sand: { coats: [['ochre', -1.0, 0.55, 0.62], ['lemon', -0.4, 0.8, 0.4], ['umber', -1.3, 1.3, 0.18]], dots: 1, pebbles: 0.15 },
  rock: { coats: [['sepia', -1.05, 0.3, 0.95], ['graphite', -0.42, 0.5, 0.6], ['umber', -1.3, 0.8, 0.35]], stones: 1 },
};

/**
 * Stones placed in a band of the ground (packed for the rock horizon, sparse as pebbles):
 * [{cx, cy, rx, ry, rot, poly}]. `avoid(x, y)` keeps them off roots and burrows.
 */
export function stonesIn(G, i, { u, density = 1, rmin = 1.3, rmax = 3.6, seed = 'st', avoid = null, tries = 900 }) {
  const out = [];
  for (let k = 0; k < tries && out.length < 400; k++) {
    const x = R(seed, k * 3, G.x0, G.x1);
    const y0 = G.bound(i, x), y1 = i + 1 < G.n ? G.bound(i + 1, x) : G.yb;
    const y = R(seed, k * 3 + 1, y0, y1);
    const r = lerp(rmin, rmax, random(seed, k * 3 + 2) ** 1.6) * u;
    if (random(`${seed}d`, k) > density) continue;
    if (G.vig(x, y) < 0.25) continue;
    if (avoid && avoid(x, y)) continue;
    if (out.some(s => Math.hypot(s.cx - x, (s.cy - y) * 1.25) < (s.rx + r) * 0.98 + 0.25 * u)) continue;
    const rx = r * R(seed, k + 50, 1.0, 1.35), ry = r * R(seed, k + 70, 0.62, 0.88), rot = R(seed, k + 90, -0.4, 0.4);
    out.push({ cx: x, cy: y, rx, ry, rot, poly: pebble(x, y, rx, ry, { rot, seed: `${seed}${k}`, step: 0.5 * u }) });
  }
  return out;
}

/** A pebble's outline: a few flat faces with rounded corners, never quite an egg. */
export function pebble(cx, cy, rx, ry, { rot = 0, seed = 'pe', step = 4, n = 0 } = {}) {
  const k = n || 6 + Math.floor(random(seed, 1) * 4), pts = [], a0 = R(seed, 2, 0, TAU);
  for (let i = 0; i < k; i++) {
    const a = a0 + (i / k) * TAU + R(seed, i + 10, -0.25, 0.25) * (TAU / k), r = R(seed, i + 30, 0.82, 1.12);
    const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  // corners rounded: cut each corner (Chaikin) twice, then smooth
  let q = pts;
  for (let it = 0; it < 2; it++) {
    const nq = [];
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; nq.push([lerp(a[0], b[0], 0.22), lerp(a[1], b[1], 0.22)], [lerp(a[0], b[0], 0.78), lerp(a[1], b[1], 0.78)]); }
    q = nq;
  }
  return spline(q, step, true);
}

/** A stone drawn in pencil: an outline lighter on the lit side, hatching rounded by the light. */
export function stone(S, { u, seed = 'stone', pig = 'slate', warm = 0.25 }) {
  const { cx, cy, rx, ry, poly } = S;
  const tone = roundTone(cx, cy, rx, ry, { lo: 0.3, hi: 1.35 });
  return item([
    ...hatch(poly, { angle: -0.95, gap: 0.27 * u, pig, p: 0.95, w: 0.21 * u, run: 4 * u, tone, seed: `${seed}a` }),
    ...hatch(poly, { angle: -0.3, gap: 0.42 * u, pig: 'ultramarine', p: 0.45, w: 0.2 * u, run: 4 * u, tone: (x, y) => Math.max(0, tone(x, y) - 0.35), seed: `${seed}b` }),
    ...hatch(poly, { angle: -1.4, gap: 0.5 * u, pig: 'graphite', p: 0.6, w: 0.2 * u, run: 4 * u, tone: (x, y) => Math.max(0, tone(x, y) - 0.75) * 2, seed: `${seed}d` }),
    ...(warm ? hatch(poly, { angle: -1.3, gap: 0.6 * u, pig: 'umber', p: warm, w: 0.2 * u, run: 4 * u, seed: `${seed}c` }) : []),
    ...outline(poly, { pig: 'graphite', p: 1.3, w: 0.19 * u, run: 6 * u, seed: `${seed}o`, gaps: 0.03 }),
  ], 'stone');
}

/**
 * The horizons hatched in, each with its coats: pressure in lanes and patches, darker under the
 * turf, fading at the cut's edges; areas in `M` (a mask) stay white. Returns one item per coat
 * and one for the crumbs and mottles of each horizon.
 */
export function horizons(G, kinds, { u, M = null, seed = 'hz', scale = 1 }) {
  const items = [];
  kinds.forEach((kind, i) => {
    const S = SOILS[kind], within = G.within(i);
    const top = i === 0 ? G.y - 2 * u : Math.min(G.bound(i, G.x0), G.bound(i, G.x1)) - 3 * u;
    const bot = i + 1 < G.n ? Math.max(G.bound(i + 1, G.x0), G.bound(i + 1, G.x1)) + 3 * u : G.yb + 4 * u;
    const rect = [[G.x0, top - 3 * u], [G.x1, top - 3 * u], [G.x1, bot + 3 * u], [G.x0, bot + 3 * u]];
    const ragged = (x, y) => G.vig(x, y) > 0.1 + 0.6 * random(`${seed}r`, Math.floor(x / (2.2 * u)) * 7919 + Math.floor(y / (2.2 * u)));
    const keep = (x, y) => (!M || !M.has(x, y)) && ragged(x, y);
    S.coats.forEach(([pig, angle, gap, p], c) => {
      const tone = (x, y) => {
        const lane = 0.8 + 0.3 * n2(`${seed}${i}${c}`, (x * 0.8 + y * 0.6) / (7 * u), (y - x * 0.3) / (5 * u));
        const dt = S.darkTop ? 1 + S.darkTop * clamp(1 - (y - G.bound(i, x)) / (3 * u)) : 1;
        return lane * dt * (0.35 + 0.65 * G.vig(x, y));
      };
      items.push(item(hatch(rect, { angle, gap: gap * u * scale, run: 6 * u, pig, p, w: 0.21 * u * scale, tone, within, keep, step: 0.2 * u, seed: `${seed}${i}c${c}`, jitter: 0.35 }), `soil-${kind}`));
    });
    // what lies in it: crumbs of humus, mottles of iron in the clay, grains of sand
    const bits = [];
    const [x0, , x1] = [G.x0, 0, G.x1];
    const area = (x1 - x0) * (bot - top);
    if (S.crumbs) {
      const n = Math.round((area / (u * u)) * 0.05 * S.crumbs);
      for (let k = 0; k < n; k++) {
        const x = R(`${seed}cr${i}`, k * 2, x0, x1), y = R(`${seed}cr${i}`, k * 2 + 1, top, bot);
        if (!within(x, y) || !keep(x, y)) continue;
        bits.push(curl(x, y, R(`${seed}cs`, k, 0.25, 0.6) * u, { pig: kind === 'humus' ? 'sepia' : 'umber', p: 0.75 * G.vig(x, y), w: 0.16 * u, seed: `${seed}c${i}${k}`, turns: R(`${seed}ct`, k, 0.8, 1.8) }));
      }
    }
    if (S.mottle) {
      const n = Math.round((area / (u * u)) * 0.012 * S.mottle);
      for (let k = 0; k < n; k++) {
        const x = R(`${seed}mo${i}`, k * 2, x0, x1), y = R(`${seed}mo${i}`, k * 2 + 1, top, bot);
        if (!within(x, y) || !keep(x, y)) continue;
        const b = blob(x, y, R(`${seed}mr`, k, 0.6, 1.6) * u, R(`${seed}mq`, k, 0.4, 0.9) * u, { amp: 0.3, seed: `${seed}mb${k}`, n: 18 });
        bits.push(...hatch(b, { angle: -1.05, gap: 0.3 * u, pig: 'sienna', p: 0.55 * G.vig(x, y), w: 0.2 * u, run: 3 * u, seed: `${seed}mh${k}`, keep }));
      }
    }
    if (S.dots) {
      const n = Math.round((area / (u * u)) * 0.12 * S.dots);
      for (let k = 0; k < n; k++) {
        const x = R(`${seed}dt${i}`, k * 2, x0, x1), y = R(`${seed}dt${i}`, k * 2 + 1, top, bot);
        if (!within(x, y) || !keep(x, y)) continue;
        bits.push(line([[x, y], [x + 0.12 * u, y - 0.08 * u]], { pig: random(`${seed}dp`, k) < 0.5 ? 'umber' : 'graphite', p: 0.9 * G.vig(x, y), w: 0.2 * u }));
      }
    }
    if (bits.length) items.push(item(bits, `soil-${kind}`));
  });
  return items;
}

/** The turf at the cut's top edge: a dark mat of short strokes just under the surface. */
export function turf(G, { u, seed = 'tf', M = null, from = G.x0, to = G.x1 }) {
  const out = [];
  let k = 0;
  for (let x = from; x < to; x += 0.28 * u, k++) {
    const y = G.surf(x), d = R(seed, k, 0.6, 1.9) * u, v = G.vig(x, y + 1);
    if (v < 0.15 || (M && M.has(x, y + d * 0.5))) continue;
    const a = Math.PI / 2 + R(seed, k + 99, -0.5, 0.5);
    out.push(line([[x, y - 0.1 * u], [x + Math.cos(a) * d, y + Math.sin(a) * d]], { pig: random(seed, k + 7) < 0.6 ? 'sepia' : 'pine', p: 1.0 * v, w: 0.2 * u }));
  }
  // the cut's top edge itself
  const edge = [];
  for (let x = from; x <= to; x += u) edge.push([x, G.surf(x) + 0.15 * u]);
  for (let a = 0; a < edge.length - 1; a += 12) {
    const seg = edge.slice(a, a + 13), m = seg[Math.floor(seg.length / 2)];
    out.push(line(seg, { pig: 'sepia', p: 1.1 * G.vig(m[0], m[1] + u), w: 0.2 * u }));
  }
  return item(out, 'turf');
}

// ---------------------------------------------------------------- roots

/**
 * A root system from (x, y): 'tap' (one root down with side roots: a dandelion, a carrot),
 * 'fibrous' (many fine roots fanning: grasses) or 'spread' (strong roots running out and down:
 * a shrub, a tree). Returns segments [{pts, ws, lvl}], main root first.
 */
export function rootSystem(x, y, { u, kind = 'tap', depth = 30, w = 1.4, seed = 'rt', spread = 1, levels = 3, rate = 0.1, limit = null, lean = 0 }) {
  const segs = [];
  const step = 0.45 * u;
  const grow = (x, y, a, len, w0, lvl, sd) => {
    const pts = [[x, y]], ws = [w0];
    const n = Math.max(3, Math.round(len / step));
    const grav = [0.05, 0.022, 0.012, 0.008][lvl] ?? 0.008;
    for (let i = 1; i <= n; i++) {
      a += (Math.PI / 2 - a) * grav + fbm1(sd, i * 0.08) * 0.06 + (random(sd, i + 7000) - 0.5) * 0.06;
      x += Math.cos(a) * step; y += Math.sin(a) * step;
      if (limit && !limit(x, y)) break;
      const t = i / n;
      pts.push([x, y]); ws.push(w0 * lerp(1, 0.1, t ** 0.85));
      if (lvl < levels && i > 3 && i < n - 3 && random(sd, i) < rate * (lvl === 0 ? 1 : 0.75)) {
        const side = random(sd, i + 300) < 0.5 ? -1 : 1;
        const ca = a + side * R(sd, i + 600, 0.6, 1.3);
        grow(x, y, ca, (n - i) * step * R(sd, i + 900, 0.35, 0.8), Math.max(0.12 * u, ws[ws.length - 1] * R(sd, i + 1200, 0.3, 0.55)), lvl + 1, `${sd}.${i}`);
      }
    }
    segs.push({ pts, ws, lvl });
  };
  if (kind === 'tap') grow(x, y, Math.PI / 2 + lean, depth, w * u, 0, seed);
  else if (kind === 'fibrous') {
    const n = Math.round(9 * spread);
    for (let k = 0; k < n; k++) {
      const a = Math.PI / 2 + (k / Math.max(1, n - 1) - 0.5) * 2.1 + R(seed, k, -0.15, 0.15);
      grow(x + R(seed, k + 40, -0.4, 0.4) * u, y, a, depth * R(seed, k + 80, 0.45, 1), w * u * R(seed, k + 120, 0.25, 0.4), 1, `${seed}f${k}`);
    }
  } else {
    const n = Math.round(5 * spread);
    for (let k = 0; k < n; k++) {
      const a = Math.PI / 2 + (k / Math.max(1, n - 1) - 0.5) * 2.4 + R(seed, k, -0.1, 0.1);
      grow(x + (k / Math.max(1, n - 1) - 0.5) * w * u, y, a, depth * R(seed, k + 80, 0.6, 1), w * u * R(seed, k + 120, 0.45, 0.8), 0, `${seed}s${k}`);
    }
  }
  segs.sort((a, b) => a.lvl - b.lvl);
  return segs;
}

/** Keeps a root system's pale bodies out of the soil's hatching. */
export function reserveRoots(M, segs, u) {
  for (const s of segs) {
    if (s.ws[0] >= 0.6 * u) M.poly(tube(s.pts, 0, 0, { ws: s.ws }).poly, 0.22 * u);
    else for (let i = 1; i < s.pts.length; i++) M.line([s.pts[i - 1], s.pts[i]], s.ws[i] + 0.5 * u);
  }
}

/**
 * Roots drawn: strong ones as pale bodies with a sharp edge, cross strokes on the shadow side and
 * a light coat of ochre; fine ones as a single line on their shadow side. One item per root,
 * main roots first, each drawn from its base to its tip. fade(x, y) thins them out with the cut.
 */
export function drawRoots(segs, { u, seed = 'rd', fade = () => 1, pig = 'sepia', body = 'ochre' }) {
  return segs.map((s, k) => {
    const out = [];
    const sd = `${seed}${k}`;
    const n = s.pts.length;
    if (s.ws[0] >= 0.6 * u) {
      const T = tube(s.pts, 0, 0, { ws: s.ws });
      // the two edges, a little apart in time as a hand draws them, the tip closed
      for (const side of [T.left, T.right]) {
        for (let a = 0; a < n - 1; a += 14) {
          const seg = side.slice(a, Math.min(n, a + 15)), m = seg[Math.floor(seg.length / 2)];
          const f = fade(m[0], m[1]);
          if (f > 0.05) out.push(line(seg, { pig, p: 1.15 * f, w: 0.17 * u }));
        }
      }
      // cross strokes on the side away from the light, and a coat of colour along the body
      for (let i = 1; i < n - 1; i += 1) {
        const [nx, ny] = T.normals[i], wv = T.widths[i];
        if (wv < 0.18 * u) continue;
        const sgn = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1;
        const [cx, cy] = T.spine[i], f = fade(cx, cy);
        if (f < 0.05) continue;
        const a0 = R(sd, i, -0.1, 0.25), len = R(sd, i + 500, 0.55, 0.95);
        out.push(line([[cx + sgn * nx * wv * a0, cy + sgn * ny * wv * a0 - 0.15 * u], [cx + sgn * nx * wv * len, cy + sgn * ny * wv * len + 0.1 * u]], { pig: 'umber', p: 0.6 * f, w: 0.16 * u }));
      }
      // the body: strokes along its length, light on the lit side, fuller toward the shadow,
      // sienna at that edge
      const away = T.normals.map(([nx, ny]) => (nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1));
      for (let k = 0; k < 9; k++) {
        const o = -0.62 + k * 0.17, pg = o > 0.55 ? 'sienna' : body, pp = 0.28 + 0.62 * clamp((o + 0.62) / 1.2);
        const pts = T.spine.map(([x, y], i) => [x + T.normals[i][0] * T.widths[i] * o * away[i], y + T.normals[i][1] * T.widths[i] * o * away[i]]);
        for (let a = 0; a < n - 1; a += 20) {
          const seg = pts.slice(a, Math.min(n, a + 21)), m = seg[Math.floor(seg.length / 2)];
          out.push(line(seg, { pig: pg, p: pp * fade(m[0], m[1]), w: 0.3 * u }));
        }
      }
    } else {
      // a fine root: one line on its shadow side
      const pts = s.pts.map(([x, y], i) => {
        const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(n - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const sgn = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1;
        return [x + sgn * nx * (s.ws[i] * 0.5 + 0.12 * u), y + sgn * ny * (s.ws[i] * 0.5 + 0.12 * u)];
      });
      for (let a = 0; a < n - 1; a += 16) {
        const seg = pts.slice(a, Math.min(n, a + 17)), m = seg[Math.floor(seg.length / 2)], t = a / n;
        const f = fade(m[0], m[1]);
        if (f > 0.05) out.push(line(seg, { pig: 'umber', p: (1.05 - 0.4 * t) * f, w: Math.max(0.12 * u, s.ws[a] * 0.35) }));
      }
    }
    return item(out, `root-${s.lvl}`);
  });
}

// ---------------------------------------------------------------- a worm in its burrow

/** A burrow: a winding path (control points) with the tunnel kept pale; returns {path, w, strokes}. */
export function burrow(cp, { u, w = 1.5, seed = 'bw', M = null }) {
  const path = spline(cp, 0.4 * u);
  if (M) M.line(path, w * u);
  const out = [];
  const T = tube(path, w * u, w * u);
  for (const side of [T.left, T.right]) {
    for (let a = 0; a < side.length - 1; a += 18) out.push(line(side.slice(a, a + 19), { pig: 'umber', p: 0.7, w: 0.16 * u }));
  }
  return { path, w: w * u, item: item(out, 'burrow') };
}

/**
 * A worm lying along a path from arc length s0, `len` u long: a pink-brown body hatched along its
 * length, darker on the shadow side, ringed, the paler saddle a third of the way from the head.
 */
export function worm(path, s0, { u, len = 11, w = 1.05, seed = 'wm' }) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const at = d => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const t = clamp((d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]));
    return [lerp(path[i - 1][0], path[i][0], t), lerp(path[i - 1][1], path[i][1], t)];
  };
  const L = len * u, n = Math.max(8, Math.round(L / (0.3 * u)));
  const spine = [], ws = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    spine.push(at(clamp(s0 + t * L, 0, cum[cum.length - 1])));
    // the head (t = 0) pointed, the tail blunt, the saddle a little thicker
    ws.push(w * u * (Math.min(1, (t / 0.12) ** 0.6) * Math.min(1, ((1 - t) / 0.06) ** 0.4) * (1 + 0.18 * Math.exp(-(((t - 0.3) / 0.06) ** 2)))));
  }
  const T = tube(spine, 0, 0, { ws });
  const out = [];
  for (const o of [-0.55, -0.2, 0.2, 0.55]) {
    const pts = spine.map(([x, y], i) => [x + T.normals[i][0] * T.widths[i] * o, y + T.normals[i][1] * T.widths[i] * o]);
    const lit = (T.normals[Math.floor(n / 2)][0] * LIGHT[0] + T.normals[Math.floor(n / 2)][1] * LIGHT[1]) * o;
    out.push(line(pts, { pig: 'rose', p: 0.85 - lit * 0.5, w: 0.36 * u }), line(pts, { pig: 'sienna', p: 0.34, w: 0.3 * u }));
    if (lit < 0) out.push(line(pts, { pig: 'crimson', p: 0.4, w: 0.3 * u }));
  }
  // the rings, and the saddle
  for (let i = 1; i < n; i++) {
    const [cx, cy] = spine[i], [nx, ny] = T.normals[i], wv = T.widths[i] * 0.9, t = i / n;
    const sad = Math.abs(t - 0.3) < 0.06;
    out.push(line([[cx + nx * wv, cy + ny * wv], [cx - nx * wv, cy - ny * wv]], { pig: sad ? 'sienna' : 'rose', p: sad ? 1.0 : 0.55, w: (sad ? 0.3 : 0.12) * u }));
  }
  out.push(...outline(T.poly, { pig: 'crimson', p: 1.0, w: 0.15 * u, run: 5 * u, seed: `${seed}o`, gaps: 0 }));
  return item(out, 'worm');
}

// ---------------------------------------------------------------- grasses

const GREENS = ['leaf', 'moss', 'olive', 'sap', 'leaf', 'pine'];

/**
 * Grass along the cut's surface from xa to xb: blades flicked up from the ground, heavy at the
 * foot and light at the tip, in clumps; a few stems in seed. h in u.
 */
export function grass(G, xa, xb, { u, seed = 'gr', h = 5, density = 1, seeds = 0.018, skip = null }) {
  const out = [], heads = [];
  let k = 0;
  for (let x = xa; x < xb; k++) {
    x += R(seed, k, 0.12, 0.42) * u / density;
    const clump = 0.5 + 0.5 * fbm1(`${seed}c`, x / (5 * u));
    if (random(`${seed}k`, k) > 0.35 + clump * 0.75) continue;
    if (skip && skip(x)) continue;
    const y = G.surf(x) + 0.2 * u, v = G.vig(x, y + u);
    if (v < 0.2) continue;
    const hh = h * u * R(seed, k + 3, 0.35, 1.15) * (0.55 + 0.6 * clump) * (0.5 + 0.5 * v);
    const lean = R(seed, k + 5, -0.45, 0.45) + fbm1(`${seed}w`, x / (12 * u)) * 0.25;
    const a = -Math.PI / 2 + lean;
    const tip = [x + Math.cos(a) * hh + lean * hh * 0.4, y + Math.sin(a) * hh];
    const mid = [x + Math.cos(a) * hh * 0.5, y + Math.sin(a) * hh * 0.55];
    const pig = GREENS[Math.floor(random(seed, k + 9) * GREENS.length)];
    out.push(line(spline([[x, y], mid, tip], 0.6 * u), { pig, p: 1.15 * v, w: R(seed, k + 11, 0.2, 0.32) * u, ramp: [1.25, 0.3], taper: 0.05 }));
    if (random(seed, k + 13) < seeds) heads.push([x, y, hh * 1.7, lean]);
  }
  // stems in seed: a thin stalk and a nodding head of spikelets
  heads.forEach(([x, y, hh, lean], j) => {
    const a = -Math.PI / 2 + lean * 0.5;
    const top = [x + Math.cos(a) * hh + hh * 0.12, y + Math.sin(a) * hh];
    out.push(line(spline([[x, y], [x + Math.cos(a) * hh * 0.5, y + Math.sin(a) * hh * 0.5], top], 0.6 * u), { pig: 'olive', p: 0.9, w: 0.16 * u, ramp: [1.2, 0.6] }));
    for (let i = 0; i < 9; i++) {
      const t = i / 8, px = top[0] + t * 1.2 * u, py = top[1] + t * 2.8 * u;
      const side = i % 2 ? 1 : -1, ex = px + side * R(`${seed}h${j}`, i, 0.5, 1.0) * u, ey = py + R(`${seed}h${j}`, i + 20, 0.3, 0.9) * u;
      out.push(line([[px, py], [lerp(px, ex, 0.5) + side * 0.1 * u, lerp(py, ey, 0.4)], [ex, ey]], { pig: i % 3 ? 'olive' : 'ochre', p: 0.85, w: 0.24 * u, ramp: [0.7, 1.1] }));
    }
  });
  return item(out, 'grass');
}

// ---------------------------------------------------------------- leaves

/**
 * A leaf's shape from its base along `ang`: 'ovate', 'lance' or 'runcinate' (a dandelion's,
 * its lobes pointing back), with fine teeth. Returns {poly, mid, veins, angleAt(x, y), len}.
 */
export function leafShape(bx, by, ang, len, wid, { shape = 'ovate', lobes = 4, teeth = 0, bend = 0.12, seed = 'lf', droop = 0 }) {
  const n = 60, mid = [], nrm = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = ang + bend * Math.sin(t * Math.PI * 0.9) + droop * t * t;
    const prev = mid[i - 1] || [bx, by];
    const st = len / n;
    mid.push(i === 0 ? [bx, by] : [prev[0] + Math.cos(a) * st, prev[1] + Math.sin(a) * st]);
    nrm.push([-Math.sin(a), Math.cos(a)]);
  }
  // leaf coordinates (along the midrib, across it, both in leaf lengths) to the page
  const toPage = (lx, ly) => {
    const i = clamp(Math.round(lx * n), 0, n), [x, y] = mid[i], [nx, ny] = nrm[i];
    const ex = lx < 0 ? lx * len : (lx - i / n) * len;
    return [x + ny * ex + nx * ly * len, y - nx * ex + ny * ly * len];
  };
  const env = t => {
    if (shape === 'lance') return Math.sin(Math.PI * t ** 0.9) ** 1.1;
    if (shape === 'runcinate') return Math.sin(Math.PI * t ** 0.75) ** 0.7 * (0.6 + 0.4 * t);
    return Math.sin(Math.PI * t ** 0.72) ** 0.85;
  };
  const wt = { 1: new Float64Array(n + 1), [-1]: new Float64Array(n + 1) };
  const sides = { 1: [], [-1]: [] };
  if (shape === 'cordate') {
    // a heart: the lobes reach back past the stalk's insertion, the tip drawn out; one lobe larger
    const k = wid / len / 0.92;
    const cp = s2 => [[0, 0], [-0.05, 0.07 * s2], [-0.075, 0.19 * s2], [-0.02, 0.31 * s2], [0.12, 0.42 * s2], [0.3, 0.46 * s2], [0.48, 0.42 * s2], [0.64, 0.32 * s2], [0.78, 0.2 * s2], [0.89, 0.09 * s2], [0.955, 0.035 * s2], [1, 0]].map(([x, y]) => [x * (s2 > 0.97 ? 1 : 0.94) + (x > 0.5 ? x * 0.06 * (1 - s2) : 0), y * k]);
    for (const side of [1, -1]) {
      const pts = spline(cp(side > 0 ? 1 : 0.93), 0.004);
      // fine teeth pointing to the tip
      let acc = 0;
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const f = teeth ? (acc * teeth) % 1 : 0, saw = f < 0.72 ? f / 0.72 : (1 - f) / 0.28;
        const dep = teeth ? 0.0075 * saw * clamp(pts[i][0] * 8) * clamp((1 - pts[i][0]) * 12) : 0;
        out.push([pts[i][0] + (dy / l) * dep, pts[i][1] - (dx / l) * dep]);
      }
      sides[side] = out.map(([x, y]) => [x, side * y]);
      for (const [x, y] of out) { const i = clamp(Math.round(x * n), 0, n); wt[side][i] = Math.max(wt[side][i], Math.abs(y) * len); }
    }
    for (const side of [1, -1]) for (let i = 1; i <= n; i++) if (!wt[side][i]) wt[side][i] = wt[side][i - 1];
  } else {
    for (const side of [1, -1]) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        let w = (env(t) * wid) / 2;
        if (shape === 'runcinate') {
          const ph = side > 0 ? 0 : 0.5, f = (t * lobes + ph) % 1;
          w *= 0.32 + 0.68 * (1 - f) ** 1.4 * sm(0, 0.12, f) + 0.12 * sm(0.8, 1, t);
        }
        if (teeth) w *= 1 + 0.05 * (1 - ((t * teeth + (side > 0 ? 0 : 0.5)) % 1));
        w *= 1 + 0.04 * fbm1(`${seed}${side}`, t * 9);
        wt[side][i] = w;
        sides[side].push([t, (side * w) / len]);
      }
    }
  }
  const width = (t, side) => wt[side][clamp(Math.round(t * n), 0, n)];
  const Lp = sides[1].map(([x, y]) => toPage(x, y)), Rp = sides[-1].map(([x, y]) => toPage(x, y));
  const poly = [...Lp, ...Rp.slice(1, -1).reverse()];
  // the side veins: from the midrib forward and out to the margin
  const veins = [];
  const origins = shape === 'cordate' ? [0.015, 0.1, 0.22, 0.36, 0.5, 0.64, 0.77] : Array.from({ length: (shape === 'runcinate' ? lobes * 2 : 7) - 1 }, (_, k) => ((k + 1) / (shape === 'runcinate' ? lobes * 2 : 7)) * 0.9);
  const reach = shape === 'cordate' ? 0.19 : 0.13;
  for (const side of [1, -1]) {
    origins.forEach((o, k) => {
      const t0 = o + (side > 0 ? 0 : 0.025);
      let e;
      if (shape === 'cordate' && k === 0) e = toPage(-0.02, side * width(0.12, side) / len * 0.72);
      else { const t1 = Math.min(0.97, t0 + reach); e = toPage(t1, (side * width(t1, side) * 0.88) / len); }
      const s0 = toPage(t0, 0);
      const mdl = [lerp(s0[0], e[0], 0.45), lerp(s0[1], e[1], 0.45)];
      const bow = toPage(t0 + reach * 0.2, 0);
      veins.push({ pts: spline([s0, [mdl[0] + (bow[0] - s0[0]) * 0.6, mdl[1] + (bow[1] - s0[1]) * 0.6], e], 3), side, t: t0 });
    });
  }
  // the hatching runs along the side veins: forward and out from the midrib
  const near = (x, y) => {
    let bi = 0, bd = Infinity;
    for (let i = 0; i <= n; i += 2) { const d = (mid[i][0] - x) ** 2 + (mid[i][1] - y) ** 2; if (d < bd) { bd = d; bi = i; } }
    const [nx, ny] = nrm[bi];
    return { bi, d: Math.sqrt(bd), side: (x - mid[bi][0]) * nx + (y - mid[bi][1]) * ny > 0 ? 1 : -1 };
  };
  const angleAt = (x, y) => {
    const { bi, side } = near(x, y);
    const a = Math.atan2(mid[Math.min(n, bi + 1)][1] - mid[Math.max(0, bi - 1)][1], mid[Math.min(n, bi + 1)][0] - mid[Math.max(0, bi - 1)][0]);
    return a + side * (shape === 'cordate' ? 0.95 - 0.35 * (bi / n) : 0.78);
  };
  const sideOf = (x, y) => {
    const { bi, d, side } = near(x, y);
    const t = bi / n, hw = Math.max(1, width(t, side)), r = clamp(d / hw);
    // follow the side veins back to the midrib: where between two of them is this point?
    const t0 = t - reach * r;
    const os = origins.map(o => o + (side > 0 ? 0 : 0.025));
    let q = 0;
    for (let k = 0; k < os.length; k++) {
      const a = os[k], b = k + 1 < os.length ? os[k + 1] : 1.02;
      if (t0 >= a && t0 < b) { q = (t0 - a) / (b - a); break; }
    }
    return { side, d, t, q, r };
  };
  return { poly, mid, nrm, veins, angleAt, sideOf, len, wid };
}

/**
 * A leaf drawn: a coat along the veins in its green, a darker one near the midrib on the shadow
 * half, a warm light coat on the lit half, the veins kept pale with a fine line, the margin sharp.
 * Returns items: [outline, coats…, veins].
 */
export function leaf(Ls, { u, seed = 'leaf', pig = 'leaf', dark = 'pine', light = 'lime', M = null, autumn = 0, gap = 0.36 }) {
  const { poly, mid, veins, angleAt, sideOf } = Ls;
  if (M) { M.line(mid, 0.42 * u); for (const v of veins) M.line(v.pts, 0.26 * u); }
  const keep = M ? (x, y) => !M.has(x, y) : null;
  // which half faces away from the light
  const [nx, ny] = Ls.nrm[Math.floor(Ls.nrm.length / 2)];
  const shadeSide = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1;
  // each field between two side veins bulges a little: dark along the veins, light in its middle;
  // the half away from the light and the fold along the midrib are darker
  const quilt = (x, y) => {
    const s = sideOf(x, y), bulge = Math.sin(Math.PI * clamp(s.q * 1.05)) ** 0.8;
    const half = s.side === shadeSide ? 1.18 : 0.82;
    return { s, v: (0.5 + 0.75 * (1 - bulge) + 0.35 * s.q * s.q) * half * (1.08 - 0.3 * s.r) * (0.9 + 0.2 * n2(`${seed}t`, x / (4 * u), y / (4 * u))) };
  };
  const items = [item(outline(poly, { pig: dark, p: 1.05, w: 0.17 * u, run: 7 * u, seed: `${seed}o` }), 'leaf-line')];
  items.push(item(flow(poly, angleAt, { gap: gap * 0.85 * u, pig, p: 1.0, w: 0.23 * u, tone: (x, y) => 0.5 + 0.5 * quilt(x, y).v, run: 5 * u, seed: `${seed}a`, keep }), 'leaf'));
  items.push(item(flow(poly, (x, y) => angleAt(x, y) + 0.12, { gap: gap * 1.15 * u, pig: dark, p: 0.85, w: 0.21 * u, run: 4 * u, keep, seed: `${seed}b`, tone: (x, y) => clamp(quilt(x, y).v - 0.62) * 1.5 }), 'leaf'));
  items.push(item([
    ...hatch(poly, { angle: -0.6, gap: 0.42 * u, pig: light, p: 0.7, w: 0.22 * u, run: 5 * u, keep, seed: `${seed}c`, tone: (x, y) => clamp(1.3 - quilt(x, y).v) }),
    ...hatch(poly, { angle: -1.25, gap: 0.62 * u, pig: 'olive', p: 0.4, w: 0.21 * u, run: 5 * u, keep, seed: `${seed}e` }),
  ], 'leaf'));
  if (autumn) items.push(item(hatch(poly, { angle: -1.2, gap: 0.42 * u, pig: 'orange', p: 0.75 * autumn, w: 0.22 * u, run: 4 * u, keep, seed: `${seed}d`, tone: (x, y) => { const s = sideOf(x, y); return clamp((s.r - 0.62) * 3) * (0.6 + 0.8 * clamp(s.t * 1.4 - 0.2)) * (0.7 + 0.5 * n2(`${seed}au`, x / (6 * u), y / (6 * u))); } }), 'leaf'));
  // the veins: kept pale, a fine line along their shadow side
  const vs = [line(mid.map(([x, y]) => [x + 0.14 * u, y + 0.12 * u]), { pig: dark, p: 0.6, w: 0.12 * u }), line(mid, { pig: light, p: 0.35, w: 0.22 * u })];
  for (const v of veins) vs.push(line(v.pts.map(([x, y]) => [x + 0.09 * u, y + 0.1 * u]), { pig: dark, p: 0.45, w: 0.1 * u }));
  items.push(item(vs, 'veins'));
  return items;
}

// ---------------------------------------------------------------- the dandelion

/** A stalk from the ground to a head: a pale tube, two edges and a light coat. Returns {pts, item}. */
export function stalk(x0, y0, x1, y1, { u, w = 0.55, seed = 'sk', pig = 'sap', edge = 'leaf', bow = 0.08, hairs = 0 }) {
  const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
  const b = bow * L * (R(seed, 1) < 0.5 ? -1 : 1);
  const pts = spline([[x0, y0], [lerp(x0, x1, 0.5) + nx * b, lerp(y0, y1, 0.5) + ny * b], [x1, y1]], 0.5 * u);
  const T = tube(pts, w * u, w * u * 0.8);
  const out = [];
  for (const [side, p] of [[T.left, 0.9], [T.right, 1.1]]) for (let a = 0; a < side.length - 1; a += 20) out.push(line(side.slice(a, a + 21), { pig: edge, p, w: 0.14 * u }));
  for (let a = 0; a < pts.length - 1; a += 24) out.push(line(T.right.slice(a, a + 25).map((q, i) => [lerp(q[0], pts[a + i][0], 0.45), lerp(q[1], pts[a + i][1], 0.45)]), { pig, p: 0.7, w: w * u * 0.5 }));
  if (hairs) {
    for (let i = 2; i < pts.length - 2; i += 2) {
      for (const [side, sg] of [[T.left, 1], [T.right, -1]]) {
        if (random(seed, i * 2 + (sg > 0 ? 0 : 1)) > hairs) continue;
        const [hx, hy] = side[i], [nx2, ny2] = T.normals[i];
        out.push(line([[hx, hy], [hx + sg * nx2 * 0.45 * u - 0.15 * u, hy + sg * ny2 * 0.45 * u - 0.2 * u]], { pig: 'graphite', p: 0.5, w: 0.08 * u }));
      }
    }
  }
  return { pts, item: item(out, 'stalk') };
}

/** A dandelion head in flower at (cx, cy), r in u, tilted toward the viewer: ray florets in rings. */
export function dandelionFlower(cx, cy, { u, r = 2.4, seed = 'df', tilt = 0.42 }) {
  const out = [], R0 = r * u;
  // the bracts under the head, the outer ones bent back
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + (i / 8 - 0.5) * 2.2, back = i % 2 === 0;
    const bx = cx + Math.cos(a) * R0 * 0.35, by = cy + R0 * 0.18;
    const e = back ? [bx + Math.cos(a) * R0 * 0.55, by + R0 * 0.75] : [bx + Math.cos(a) * R0 * 0.3, by - R0 * 0.12];
    out.push(line(spline([[bx, by], [lerp(bx, e[0], 0.5) + Math.cos(a) * 0.2 * u, lerp(by, e[1], 0.5)], e], 0.4 * u), { pig: back ? 'moss' : 'leaf', p: 1.0, w: 0.3 * u }));
  }
  // rays: outer ring first, then inward and more upright, the back ones lighter
  const rings = [[1, 28, 'lemon', 1.05], [0.8, 24, 'lemon', 1.15], [0.6, 18, 'orange', 0.75], [0.38, 12, 'orange', 0.95], [0.18, 7, 'ochre', 0.9]];
  rings.forEach(([rk, n, pig, p], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + j * 0.37 + R(seed, j * 40 + i, -0.08, 0.08);
      const dx = Math.cos(a), dy = Math.sin(a) * tilt, front = Math.sin(a) > 0;
      const lift = (1 - rk) * R0 * 0.55;
      const b = [cx + dx * R0 * 0.12, cy + dy * R0 * 0.12 - lift * 0.3];
      const e = [cx + dx * R0 * rk, cy + dy * R0 * rk - lift];
      const w = (0.46 - 0.12 * (1 - rk)) * u;
      out.push(line([b, [lerp(b[0], e[0], 0.55), lerp(b[1], e[1], 0.55) - 0.12 * u], e], { pig, p: p * (front ? 1 : 0.72), w, ramp: [0.75, 1.2] }));
      if (front && rk > 0.7 && random(seed, j * 60 + i) < 0.6) {
        const o = [-dy * 0.22 * u, dx * 0.22 * u];
        out.push(line([[b[0] + o[0], b[1] + o[1]], [e[0] + o[0], e[1] + o[1]]], { pig: 'ochre', p: 0.8, w: 0.1 * u }));
      }
    }
  });
  return item(out, 'flower');
}

/**
 * A dandelion clock (the seed head) at (cx, cy), r in u: seeds on long beaks round a small
 * head, each with its parachute; the ones at the back lighter. `gone` seeds are missing (blown).
 */
export function dandelionClock(cx, cy, { u, r = 4.2, seed = 'dc', n = 110, gone = 0 }) {
  const out = [], R0 = r * u;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    if (random(`${seed}g`, i) < gone) continue;
    const z = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - z * z), a = i * ga + R(seed, i, -0.1, 0.1);
    const dx = Math.cos(a) * rr, dy = Math.sin(a) * rr * 0.98;
    const front = z, p = 0.35 + 0.45 * (front + 1) / 2;
    const b = [cx + dx * R0 * 0.2, cy + dy * R0 * 0.2], e = [cx + dx * R0 * 0.82, cy + dy * R0 * 0.82];
    out.push(line([b, e], { pig: 'graphite', p: p * 0.7, w: 0.07 * u }));
    // the seed at the foot of its beak: a small brown spindle
    out.push(line([[cx + dx * R0 * 0.08, cy + dy * R0 * 0.08], [cx + dx * R0 * 0.2, cy + dy * R0 * 0.2]], { pig: front > 0 ? 'umber' : 'ochre', p: p * 1.2, w: 0.16 * u }));
    // the parachute: fine hairs fanning out from the beak's tip, a little bluish grey
    const ang = Math.atan2(dy, dx);
    for (let k = 0; k < 8; k++) {
      const h = ang + (k / 7 - 0.5) * 2.6, l = R0 * R(seed, i * 10 + k, 0.13, 0.19);
      out.push(line([e, [e[0] + Math.cos(h) * l, e[1] + Math.sin(h) * l * 0.9]], { pig: k % 2 ? 'graphite' : 'slate', p: p * 0.5, w: 0.06 * u }));
    }
  }
  // the head the seeds sit on
  const head = blob(cx, cy, R0 * 0.09, R0 * 0.08, { amp: 0.06, seed: `${seed}h`, n: 20 });
  out.push(...hatch(head, { angle: -1, gap: 0.16 * u, pig: 'olive', p: 1.0, w: 0.15 * u, run: 2 * u, seed: `${seed}hh` }));
  return item(out, 'clock');
}

/** One dandelion seed in the air at (x, y), turned by `a` (0 = parachute up), size in u. */
export function seedAloft(x, y, a, { u, size = 1, p = 0.9 }) {
  const out = [], L = size * 1.6 * u;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const e = [x + dx * L, y + dy * L];
  out.push(line([[x, y], e], { pig: 'graphite', p: p * 0.8, w: 0.08 * u }));
  out.push(line([[x - dx * 0.45 * u, y - dy * 0.45 * u], [x, y]], { pig: 'umber', p, w: 0.2 * u }));
  for (let k = 0; k < 9; k++) {
    const h = Math.atan2(dy, dx) + (k / 8 - 0.5) * 2.6, l = size * u * (0.62 + 0.1 * Math.cos(k * 1.7));
    out.push(line([e, [e[0] + Math.cos(h) * l, e[1] + Math.sin(h) * l]], { pig: 'graphite', p: p * 0.55, w: 0.07 * u }));
  }
  return out;
}

// ---------------------------------------------------------------- the poppy

/** A petal fanning out from (bx, by) toward angle d: a crumpled edge, ±span wide, len px long. */
function petal(bx, by, d, len, span, { seed = 'pt', squash = 0.8 }) {
  const pts = [[bx, by]];
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = d - span + 2 * span * t;
    const r = len * (0.82 + 0.18 * Math.sin(t * Math.PI)) * (1 + 0.07 * fbm1(seed, t * 9) + 0.05 * Math.sin(t * 31 + R(seed, 2) * 6));
    pts.push([bx + Math.cos(a) * r, by + Math.sin(a) * r * squash]);
  }
  // the sides curve in toward the base
  const out = [pts[0]];
  const side = (p0, p1, k) => { for (let j = 1; j < 5; j++) { const t = j / 5; out.push([lerp(p0[0], p1[0], t) + k * Math.sin(t * Math.PI), lerp(p0[1], p1[1], t)]); } };
  side(pts[0], pts[1], -len * 0.05);
  out.push(...pts.slice(1));
  return out;
}

/** A poppy in flower at (cx, cy): four papery petals, the dark blotches, the seed capsule, stamens. */
export function poppyFlower(cx, cy, { u, r = 3.4, seed = 'pf', M = null }) {
  const R0 = r * u, items = [];
  const petals = [
    { b: [cx - 0.2 * u, cy], d: -Math.PI / 2 - 0.62, len: R0 * 1.05, span: 0.95 },
    { b: [cx + 0.2 * u, cy], d: -Math.PI / 2 + 0.62, len: R0 * 1.08, span: 0.95 },
    { b: [cx - 0.25 * u, cy + 0.35 * u], d: -Math.PI / 2 - 1.25, len: R0 * 0.92, span: 0.8 },
    { b: [cx + 0.25 * u, cy + 0.35 * u], d: -Math.PI / 2 + 1.2, len: R0 * 0.95, span: 0.85 },
  ];
  petals.forEach((pt, k) => {
    const poly = petal(pt.b[0], pt.b[1], pt.d, pt.len, pt.span, { seed: `${seed}${k}`, squash: k < 2 ? 0.85 : 0.7 });
    const [bx, by] = pt.b;
    const dist = (x, y) => Math.hypot(x - bx, y - by) / pt.len;
    const radial = (x, y) => Math.atan2(y - by, x - bx);
    const sd = `${seed}p${k}`;
    items.push(item([
      ...outline(poly, { pig: 'crimson', p: 1.0, w: 0.15 * u, run: 6 * u, seed: `${sd}o`, gaps: 0.02 }),
      ...flow(poly, radial, { gap: 0.24 * u, pig: 'vermilion', p: 1.25, w: 0.24 * u, run: 6 * u, seed: `${sd}a`, tone: (x, y) => 0.8 + 0.35 * n2(`${sd}t`, x / (2 * u), y / (2 * u)) + (k >= 2 ? 0.15 : 0) }),
      ...hatch(poly, { angle: -1.0, gap: 0.3 * u, pig: 'vermilion', p: 0.7, w: 0.22 * u, run: 4 * u, seed: `${sd}e` }),
      ...flow(poly, (x, y) => radial(x, y) + 0.25, { gap: 0.36 * u, pig: 'crimson', p: 0.8, w: 0.22 * u, run: 5 * u, seed: `${sd}b`, tone: (x, y) => clamp(1 - dist(x, y) * 1.1) + (k >= 2 ? 0.3 : 0) }),
      ...hatch(poly, { angle: -0.7, gap: 0.5 * u, pig: 'orange', p: 0.5, w: 0.22 * u, run: 4 * u, seed: `${sd}c`, tone: (x, y) => clamp(dist(x, y) * 1.4 - 0.4) * (k < 2 ? 1 : 0.5) }),
      ...hatch(poly, { angle: -1.1, gap: 0.2 * u, pig: 'ink', p: 1.1, w: 0.2 * u, run: 2 * u, seed: `${sd}d`, keep: (x, y) => dist(x, y) < 0.24 + 0.05 * fbm1(sd, x / u) }),
    ], 'petal'));
  });
  // the capsule between the back petals, its rayed lid, and a ring of dark stamens
  const cap = blob(cx, cy - 0.9 * u, 0.62 * u, 0.78 * u, { amp: 0.05, seed: `${seed}c`, n: 24 });
  const st = [];
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI + R(seed, i, -0.05, 0.05), rr = R(seed, i + 40, 0.9, 1.5) * u;
    st.push(line([[cx + Math.cos(a) * 0.4 * u, cy - 0.5 * u], [cx + Math.cos(a) * rr, cy - 0.5 * u + Math.sin(a) * rr * 0.75]], { pig: 'ink', p: 1.0, w: 0.12 * u }));
    st.push(line([[cx + Math.cos(a) * rr - 0.08 * u, cy - 0.5 * u + Math.sin(a) * rr * 0.75], [cx + Math.cos(a) * rr + 0.08 * u, cy - 0.5 * u + Math.sin(a) * rr * 0.75 - 0.1 * u]], { pig: 'violet', p: 1.6, w: 0.28 * u }));
  }
  items.push(item([
    ...hatch(cap, { angle: -1.0, gap: 0.2 * u, pig: 'olive', p: 1.0, w: 0.18 * u, run: 2 * u, seed: `${seed}ch`, tone: roundTone(cx, cy - 0.9 * u, 0.62 * u, 0.78 * u, { lo: 0.3 }) }),
    ...outline(cap, { pig: 'pine', p: 1.0, w: 0.14 * u, run: 3 * u, seed: `${seed}co` }),
    ...Array.from({ length: 7 }, (_, i) => { const a = Math.PI + (i / 6) * Math.PI; return line([[cx, cy - 1.62 * u], [cx + Math.cos(a) * 0.75 * u, cy - 1.62 * u + Math.sin(a) * 0.3 * u]], { pig: 'violet', p: 1.2, w: 0.12 * u }); }),
    ...st,
  ], 'capsule'));
  return items;
}

/** A poppy bud nodding at (cx, cy) on its hooked stalk's end: hairy, green. */
export function poppyBud(cx, cy, { u: u0, seed = 'pb', rot = 0.2, size = 1 }) {
  const u = u0 * size;
  const b = blob(cx, cy, 0.75 * u, 1.15 * u, { amp: 0.04, seed, n: 26, rot });
  const out = [
    ...hatch(b, { angle: -1.0, gap: 0.22 * u, pig: 'sap', p: 1.0, w: 0.2 * u, run: 2 * u, seed: `${seed}a`, tone: roundTone(cx, cy, 0.75 * u, 1.15 * u, { lo: 0.25 }) }),
    ...hatch(b, { angle: -0.4, gap: 0.35 * u, pig: 'moss', p: 0.6, w: 0.18 * u, run: 2 * u, seed: `${seed}b`, tone: (x, y) => Math.max(0, roundTone(cx, cy, 0.75 * u, 1.15 * u)(x, y) - 0.5) }),
    ...outline(b, { pig: 'pine', p: 1.0, w: 0.14 * u, run: 3 * u, seed: `${seed}o` }),
  ];
  for (let i = 0; i < b.length; i += 2) {
    const [x, y] = b[i], dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy);
    out.push(line([[x, y], [x + (dx / l) * 0.35 * u, y + (dy / l) * 0.35 * u]], { pig: 'graphite', p: 0.45, w: 0.07 * u }));
  }
  return item(out, 'bud');
}

// ---------------------------------------------------------------- clover and cornflower

/**
 * A red clover at (x, y) on the ground: stems with round pink heads and leaves of three. With
 * `alfalfa`, lucerne instead: violet heads drawn out upward, narrower leaflets without the chevron.
 */
export function clover(x, y, { u, h = 9, seed = 'cv', heads = 2, alfalfa = false }) {
  const items = [], st = [];
  const [hue, deep] = alfalfa ? ['violet', 'ultramarine'] : ['rose', 'crimson'], el = alfalfa ? 1.45 : 1, nar = alfalfa ? 0.72 : 1;
  for (let k = 0; k < heads; k++) {
    const lean = (k - (heads - 1) / 2) * 0.5 + R(seed, k, -0.15, 0.15);
    const hh = h * u * R(seed, k + 5, 0.75, 1.05);
    const top = [x + Math.sin(lean) * hh, y - Math.cos(lean) * hh];
    const S = stalk(x + (k - 0.5) * 0.4 * u, y, top[0], top[1] + 1.2 * u, { u, w: 0.3, seed: `${seed}s${k}`, pig: 'leaf', edge: 'moss', bow: 0.1 });
    st.push(S.item);
    // the head: florets fanning up and out from its foot, darker toward the foot
    const out = [], r = 1.55 * u, hx = top[0], hy = top[1];
    for (let i = 0; i < 46; i++) {
      const a = -Math.PI / 2 + (random(`${seed}f${k}`, i) - 0.5) * 3.3, rr = r * R(`${seed}g${k}`, i, 0.75, 1.05);
      const b = [hx + Math.cos(a) * r * 0.15, hy + r * 0.35], e = [hx + Math.cos(a) * rr * nar, hy + Math.sin(a) * rr * 0.95 * (Math.sin(a) < 0 ? el : 1)];
      const lowish = clamp((e[1] - hy) / r + 0.5);
      out.push(line([b, [lerp(b[0], e[0], 0.6), lerp(b[1], e[1], 0.6) - 0.1 * u], e], { pig: lowish > 0.6 ? deep : hue, p: 0.9 + 0.5 * lowish, w: 0.26 * u, ramp: [1.2, 0.7] }));
    }
    out.push(...outline(blob(hx, hy - (el - 1) * r * 0.45, r * nar, r * 0.95 * (1 + (el - 1) * 0.55), { amp: 0.06, seed: `${seed}o${k}`, n: 30 }), { pig: deep, p: 0.55, w: 0.12 * u, run: 3 * u, seed: `${seed}ol${k}`, gaps: 0.3 }));
    items.push(item(out, 'clover-head'));
    // a leaf of three under the head
    const ly = lerp(y, hy, 0.45), lx = lerp(x, hx, 0.45);
    const lf = [];
    [-Math.PI / 2, -Math.PI / 2 - 1.15, -Math.PI / 2 + 1.15].forEach((a, j) => {
      const c = [lx + Math.cos(a) * 1.15 * u + (k ? 2.2 : -2.2) * u * 0.3, ly + Math.sin(a) * 0.95 * u];
      const b = blob(c[0], c[1], 1.1 * u, 0.7 * u * nar, { amp: 0.05, seed: `${seed}l${k}${j}`, n: 24, rot: a + Math.PI / 2 });
      lf.push(...hatch(b, { angle: -1.0, gap: 0.24 * u, pig: 'leaf', p: 1.0, w: 0.2 * u, run: 2 * u, seed: `${seed}lh${k}${j}`, tone: roundTone(c[0], c[1], 1.1 * u, 0.7 * u, { lo: 0.4 }) }));
      lf.push(...hatch(b, { angle: -0.3, gap: 0.4 * u, pig: 'pine', p: 0.5, w: 0.18 * u, run: 2 * u, seed: `${seed}lk${k}${j}` }));
      lf.push(...outline(b, { pig: 'pine', p: 0.9, w: 0.13 * u, run: 3 * u, seed: `${seed}lo${k}${j}` }));
      // the pale chevron (red clover only)
      const ca = a + Math.PI / 2, cl = 0.55 * u;
      if (!alfalfa) lf.push(line([[c[0] + Math.cos(ca) * cl, c[1] + Math.sin(ca) * cl], [c[0] + Math.cos(a) * 0.25 * u, c[1] + Math.sin(a) * 0.25 * u], [c[0] - Math.cos(ca) * cl, c[1] - Math.sin(ca) * cl]], { pig: 'lime', p: 1.1, w: 0.22 * u }));
    });
    lf.push(line([[lerp(x, hx, 0.3), lerp(y, hy, 0.3)], [lx, ly]], { pig: 'moss', p: 0.9, w: 0.14 * u }));
    items.push(item(lf, 'clover-leaf'));
  }
  return [...st, ...items];
}

/** A cornflower head at (cx, cy): a scaly cup and a ring of blue funnel florets with toothed mouths. */
export function cornflower(cx, cy, { u, r = 3.2, seed = 'cf' }) {
  const out = [], R0 = r * u;
  // the cup of bracts, each edged dark
  const cup = blob(cx, cy + R0 * 0.32, R0 * 0.3, R0 * 0.38, { amp: 0.04, seed: `${seed}c`, n: 26 });
  out.push(...hatch(cup, { angle: -1.0, gap: 0.22 * u, pig: 'olive', p: 0.95, w: 0.18 * u, run: 2 * u, seed: `${seed}ch`, tone: roundTone(cx, cy + R0 * 0.32, R0 * 0.3, R0 * 0.38, { lo: 0.35 }) }));
  for (let i = 0; i < 9; i++) {
    const bx = cx + ((i % 3) - 1) * R0 * 0.18, by = cy + R0 * (0.12 + 0.17 * Math.floor(i / 3));
    out.push(line(spline([[bx - R0 * 0.1, by], [bx, by + R0 * 0.07], [bx + R0 * 0.1, by]], 2), { pig: 'sepia', p: 0.9, w: 0.1 * u }));
  }
  out.push(...outline(cup, { pig: 'pine', p: 0.9, w: 0.13 * u, run: 3 * u, seed: `${seed}co` }));
  // the funnels, fanning from the cup's rim
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 3.0 + R(seed, i, -0.08, 0.08);
    const b = [cx + Math.cos(a) * R0 * 0.1, cy + R0 * 0.05], d = [Math.cos(a), Math.sin(a) * 0.82];
    const L = R0 * R(seed, i + 20, 0.85, 1.05), nx = -d[1], ny = d[0];
    const tip = [b[0] + d[0] * L, b[1] + d[1] * L];
    const poly = [[b[0] + nx * 0.1 * u, b[1] + ny * 0.1 * u]];
    // the toothed mouth
    for (let k = 0; k <= 8; k++) {
      const o = (k / 8 - 0.5) * L * 0.62, dep = k % 2 ? -0.18 * L : 0;
      poly.push([tip[0] + nx * o + d[0] * dep, tip[1] + ny * o + d[1] * dep]);
    }
    poly.push([b[0] - nx * 0.1 * u, b[1] - ny * 0.1 * u]);
    const dist = (x, y) => Math.hypot(x - b[0], y - b[1]) / L;
    out.push(...hatch(poly, { angle: Math.atan2(d[1], d[0]), gap: 0.2 * u, pig: 'ultramarine', p: 1.15, w: 0.2 * u, run: 2 * u, seed: `${seed}f${i}`, jitter: 0.15 }));
    out.push(...hatch(poly, { angle: Math.atan2(d[1], d[0]) + 0.6, gap: 0.32 * u, pig: 'violet', p: 0.75, w: 0.18 * u, run: 2 * u, seed: `${seed}g${i}`, tone: (x, y) => clamp(1.1 - dist(x, y) * 1.4) }));
    out.push(...outline(poly, { pig: 'ultramarine', p: 1.1, w: 0.11 * u, run: 2 * u, seed: `${seed}o${i}`, gaps: 0 }));
  }
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 11 - 0.5) * 1.6;
    out.push(line([[cx, cy], [cx + Math.cos(a) * R0 * 0.3, cy + Math.sin(a) * R0 * 0.3]], { pig: 'violet', p: 1.4, w: 0.16 * u }));
  }
  return item(out, 'cornflower');
}

/** Narrow leaves along a stalk's points (a cornflower's, a grass's). */
export function slimLeaves(pts, { u, n = 3, len = 5, seed = 'sl', pig = 'olive', dark = 'pine' }) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const i = Math.floor(lerp(0.15, 0.7, k / Math.max(1, n - 1)) * (pts.length - 1)), side = k % 2 ? 1 : -1;
    const [x, y] = pts[i], a = -Math.PI / 2 + side * R(seed, k, 0.45, 0.8);
    const Ls = leafShape(x, y, a, len * u * R(seed, k + 9, 0.8, 1.2), 0.75 * u, { shape: 'lance', seed: `${seed}${k}`, bend: 0.25 * side, droop: 0.3 * side });
    out.push(...hatch(Ls.poly, { angle: a, gap: 0.2 * u, pig, p: 1.0, w: 0.18 * u, run: 3 * u, seed: `${seed}h${k}` }));
    out.push(...outline(Ls.poly, { pig: dark, p: 0.9, w: 0.12 * u, run: 4 * u, seed: `${seed}o${k}` }));
  }
  return item(out, 'leaves');
}

// ---------------------------------------------------------------- a grub in its chamber

/** A beetle's grub curled in a chamber at (cx, cy): a cream C, ringed, its brown head and legs. */
export function grub(cx, cy, { u, size = 1, rot = 0, seed = 'gb', M = null }) {
  const r = 2.1 * u * size, out = [];
  const chamber = blob(cx, cy, r * 1.75, r * 1.5, { amp: 0.06, seed: `${seed}ch`, n: 36, rot });
  if (M) M.poly(chamber, 0.1 * u);
  const spine = [], ws = [];
  const n = 34, a0 = rot - 0.2, a1 = rot + 4.6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = lerp(a0, a1, t), rr = r * (1 - 0.12 * t);
    spine.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    ws.push(u * size * (1.05 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.35 * t));
  }
  const T = tube(spine, 0, 0, { ws });
  out.push(...hatch(T.poly, { angle: -1.0, gap: 0.3 * u, pig: 'ochre', p: 0.38, w: 0.2 * u, run: 2 * u, seed: `${seed}a` }));
  out.push(...hatch(T.poly, { angle: -0.4, gap: 0.3 * u, pig: 'slate', p: 0.75, w: 0.2 * u, run: 2 * u, seed: `${seed}b`, keep: (x, y) => Math.hypot(x - spine[3][0], y - spine[3][1]) < 1.4 * u * size }));
  for (let i = 1; i < n; i++) {
    const [x, y] = spine[i], [nx, ny] = T.normals[i], w = T.widths[i];
    const sg = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1;
    out.push(line([[x + nx * w * 0.9, y + ny * w * 0.9], [x - nx * w * 0.9, y - ny * w * 0.9]], { pig: 'umber', p: 0.45, w: 0.1 * u }));
    out.push(line([[x + sg * nx * w * 0.3, y + sg * ny * w * 0.3], [x + sg * nx * w * 0.9, y + sg * ny * w * 0.9]], { pig: 'umber', p: 0.5, w: 0.2 * u }));
  }
  out.push(...outline(T.poly, { pig: 'umber', p: 1.0, w: 0.15 * u, run: 4 * u, seed: `${seed}o`, gaps: 0 }));
  // the head and the legs near it
  const [hx, hy] = spine[n], hd = blob(hx, hy, 0.85 * u * size, 0.75 * u * size, { amp: 0.04, seed: `${seed}h`, n: 22 });
  out.push(...hatch(hd, { angle: -1.0, gap: 0.18 * u, pig: 'sienna', p: 1.3, w: 0.18 * u, run: 2 * u, seed: `${seed}hh`, tone: roundTone(hx, hy, 0.85 * u * size, 0.75 * u * size, { lo: 0.4 }) }));
  out.push(...outline(hd, { pig: 'sepia', p: 1.2, w: 0.14 * u, run: 2 * u, seed: `${seed}ho` }));
  for (let k = 0; k < 3; k++) {
    const i = n - 3 - k * 2, [x, y] = spine[i], [nx, ny] = T.normals[i], w = T.widths[i];
    const sg = (x - cx) * nx + (y - cy) * ny > 0 ? -1 : 1;
    const b = [x + sg * nx * w * 0.8, y + sg * ny * w * 0.8];
    out.push(line([b, [b[0] + sg * nx * 0.9 * u * size + 0.2 * u, b[1] + sg * ny * 0.9 * u * size], [b[0] + sg * nx * 1.2 * u * size + 0.6 * u, b[1] + sg * ny * 1.2 * u * size + 0.3 * u]], { pig: 'sienna', p: 1.1, w: 0.14 * u }));
  }
  out.push(...outline(chamber, { pig: 'umber', p: 0.65, w: 0.15 * u, run: 4 * u, seed: `${seed}co`, gaps: 0.1 }));
  return item(out, 'grub');
}

// ---------------------------------------------------------------- a ladybird

/**
 * A ladybird at (x, y) heading `ang` (radians), size in u: red wing cases with black spots and a
 * glint, the black shield with its pale patches, the head, six legs that step with `step`.
 * Returns strokes (it walks, so it is made per frame).
 */
export function ladybird(x, y, ang, { u, size = 1, step = 0, seed = 'lb' }) {
  const out = [], s = size * u, c = Math.cos(ang), sn = Math.sin(ang);
  const P = (fx, fy) => [x + c * fx * s - sn * fy * s, y + sn * fx * s + c * fy * s];
  const ell = (fx, fy, rx, ry, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return P(fx + Math.cos(a) * rx, fy + Math.sin(a) * ry); });
  // legs first, under the body
  for (let k = 0; k < 3; k++) {
    for (const side of [-1, 1]) {
      const ph = Math.sin(step * TAU + k * 2.1 + (side > 0 ? Math.PI : 0)) * 0.25;
      const b = P(0.35 - k * 0.45, side * 0.6), m = P(0.45 - k * 0.5 + ph, side * 1.05), e = P(0.3 - k * 0.55 + ph, side * 1.22);
      out.push(line([b, m, e], { pig: 'ink', p: 1.3, w: 0.07 * s }));
    }
  }
  const body = ell(-0.15, 0, 1.15, 1.0);
  const tone = (px, py) => {
    const fx = ((px - x) * c + (py - y) * sn) / s, fy = (-(px - x) * sn + (py - y) * c) / s;
    const lit = Math.hypot(fx - 0.25 + 0.45 * c, fy + 0.45 + 0.4 * sn);
    return clamp(0.3 + lit * 0.7, 0.2, 1.4);
  };
  const glint = (px, py) => { const [gx, gy] = P(0.15, -0.45); return Math.hypot(px - gx, py - gy) > 0.22 * s; };
  out.push(...hatch(body, { angle: ang - 1.1, gap: 0.075 * s, pig: 'vermilion', p: 1.6, w: 0.08 * s, run: 1.2 * s, seed: `${seed}a`, keep: glint, tone }));
  out.push(...hatch(body, { angle: ang - 0.4, gap: 0.14 * s, pig: 'crimson', p: 0.8, w: 0.07 * s, run: 1.2 * s, seed: `${seed}b`, keep: glint, tone: (px, py) => Math.max(0, tone(px, py) - 0.6) * 1.8 }));
  // the spots
  for (const [fx, fy, r] of [[0.25, 0, 0.26], [-0.25, -0.55, 0.2], [-0.25, 0.55, 0.2], [-0.85, -0.38, 0.17], [-0.85, 0.38, 0.17], [0.3, -0.62, 0.15], [0.3, 0.62, 0.15]]) {
    out.push(...hatch(ell(fx, fy, r, r * 0.92, 14), { angle: ang - 1.0, gap: 0.05 * s, pig: 'ink', p: 1.9, w: 0.07 * s, run: s, seed: `${seed}s${fx}${fy}` }));
  }
  out.push(line([P(0.55, 0), P(-1.25, 0)], { pig: 'ink', p: 1.5, w: 0.06 * s }));
  out.push(line([...body, body[0]], { pig: 'sepia', p: 1.3, w: 0.07 * s }));
  // the shield: black with two pale patches, and the head
  const shield = ell(0.85, 0, 0.34, 0.72, 22);
  out.push(...hatch(shield, { angle: ang - 1.0, gap: 0.05 * s, pig: 'ink', p: 1.8, w: 0.07 * s, run: s, seed: `${seed}p`, keep: (px, py) => { const [ax, ay] = P(0.95, -0.42), [bx, by] = P(0.95, 0.42); return Math.hypot(px - ax, py - ay) > 0.17 * s && Math.hypot(px - bx, py - by) > 0.17 * s; } }));
  out.push(...hatch(ell(1.2, 0, 0.2, 0.36, 16), { angle: ang - 1.0, gap: 0.05 * s, pig: 'ink', p: 1.9, w: 0.07 * s, run: s, seed: `${seed}h` }));
  for (const side of [-1, 1]) out.push(line([P(1.32, side * 0.15), P(1.6, side * 0.3), P(1.72, side * 0.38)], { pig: 'ink', p: 1.2, w: 0.05 * s }));
  // the beetle's outline, for a reserve under it (pencil.erase)
  out.under = ell(0.05, 0, 1.42, 1.1, 30);
  return out;
}

// ---------------------------------------------------------------- a sunflower

/**
 * A sunflower head seen from the front at (cx, cy), the disc r u across: the seeds set on the
 * golden angle so the spirals show (green at the heart, then florets in bloom, then ripe seeds),
 * and two rings of yellow rays. Returns {disc, seeds (in order from the heart out), rays: [back, front]}.
 */
export function sunflower(cx, cy, { u, r = 13, seed = 'sf' }) {
  const R0 = r * u, GA = Math.PI * (3 - Math.sqrt(5));
  const c = 0.62 * u, n = Math.floor((R0 / c) ** 2 * 0.98);
  const disc = blob(cx, cy, R0 * 1.02, R0 * 1.0, { amp: 0.015, seed: `${seed}d`, n: 64 });
  const base = item([
    ...hatch(disc, { angle: -1.0, gap: 0.3 * u, pig: 'umber', p: 0.9, w: 0.22 * u, run: 5 * u, seed: `${seed}b` }),
    ...hatch(disc, { angle: -0.4, gap: 0.45 * u, pig: 'sepia', p: 0.7, w: 0.2 * u, run: 5 * u, seed: `${seed}c`, tone: (x, y) => 0.4 + 0.8 * clamp(Math.hypot(x - cx, y - cy) / R0) }),
  ], 'disc');
  const seeds = [];
  for (let i = 1; i < n; i++) {
    const rr = c * Math.sqrt(i), a = i * GA, k = rr / R0;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.98, dx = Math.cos(a), dy = Math.sin(a);
    // each seed a little cell: its edges, drawn dark, make the spirals show
    const cs = c * (0.85 + 0.3 * k), hl = cs * 0.92, hw = cs * 0.78;
    const cell = [[x + dx * hl, y + dy * hl], [x - dy * hw, y + dx * hw], [x - dx * hl, y - dy * hl], [x + dy * hw, y - dx * hw]];
    const pig = k < 0.2 ? 'olive' : k < 0.48 ? (random(seed, i) < 0.5 ? 'ochre' : 'orange') : random(seed, i) < 0.75 ? 'sepia' : 'umber';
    seeds.push(line([[x - dx * hl * 0.6, y - dy * hl * 0.6], [x + dx * hl * 0.6, y + dy * hl * 0.6]], { pig, p: k < 0.2 ? 0.9 : k < 0.48 ? 1.2 : 1.35, w: hw * 1.1 }));
    seeds.push(line([...cell, cell[0]], { pig: k < 0.2 ? 'moss' : 'sepia', p: k < 0.48 ? 0.9 : 1.4, w: 0.11 * u }));
    if (k >= 0.48) seeds.push(line([[x - dy * hw * 0.35, y + dx * hw * 0.35], [x - dy * hw * 0.35 + dx * hl * 0.5, y + dx * hw * 0.35 + dy * hl * 0.5]], { pig: 'ochre', p: 0.8, w: 0.16 * u }));
    else if (k >= 0.2) seeds.push(line([[x, y], [x + 0.1 * u, y - 0.1 * u]], { pig: 'lemon', p: 1.6, w: hw * 0.7 }));
  }
  // the rays: a back ring in shadow, a front ring in the light
  const rays = [[], []];
  [[34, 0.0, 1, 0], [21, 0.5, 0.88, 1]].forEach(([m, off, scale, layer]) => {
    for (let j = 0; j < m; j++) {
      const a = ((j + off) / m) * TAU + R(seed, j + layer * 100, -0.04, 0.04);
      const len = R0 * R(seed, j + 300 + layer * 100, 0.75, 0.92) * scale, wmax = R0 * 0.19 * scale;
      const bend = R(seed, j + 500 + layer * 100, -0.15, 0.15);
      const pts = [], left = [], right = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, aa = a + bend * t * t, rr = R0 * 0.92 + t * len;
        const px = cx + Math.cos(aa) * rr, py = cy + Math.sin(aa) * rr;
        const w = (Math.sin(Math.PI * t ** 0.62) ** 0.75 * wmax) / 2;
        pts.push([px, py]); left.push([px - Math.sin(aa) * w, py + Math.cos(aa) * w]); right.push([px + Math.sin(aa) * w, py - Math.cos(aa) * w]);
      }
      const poly = [...left, ...right.slice().reverse()];
      const sd = `${seed}r${layer}${j}`;
      const shade = layer === 0 ? 1 : 0.55;
      rays[layer].push(item([
        ...hatch(poly, { angle: a + 0.05, gap: 0.24 * u, pig: 'lemon', p: 1.2, w: 0.24 * u, run: 4 * u, seed: `${sd}a`, jitter: 0.15 }),
        ...hatch(poly, { angle: a - 0.25, gap: 0.36 * u, pig: 'orange', p: 0.55 * shade + 0.15, w: 0.22 * u, run: 3 * u, seed: `${sd}b`, tone: (x, y) => clamp(1.25 - Math.hypot(x - cx, y - cy) / (R0 + len * 0.7)) }),
        ...hatch(poly, { angle: a + 0.3, gap: 0.42 * u, pig: 'ochre', p: 0.8 * shade, w: 0.2 * u, run: 3 * u, seed: `${sd}c`, keep: (x, y) => { const [px, py] = pts[Math.min(pts.length - 1, Math.round(clamp((Math.hypot(x - cx, y - cy) - R0 * 0.92) / len) * 20))]; return (x - px) * Math.sin(a) - (y - py) * Math.cos(a) > 0; } }),
        line(pts.slice(2, -2), { pig: 'ochre', p: 0.5, w: 0.12 * u }),
        ...outline(poly, { pig: 'ochre', p: 1.0, w: 0.13 * u, run: 4 * u, seed: `${sd}o`, gaps: 0.05 }),
      ], 'ray'));
    }
  });
  return { disc: base, seeds: item(seeds, 'seeds'), rays };
}

// ---------------------------------------------------------------- seeds and seedlings

/** A bean seed at (cx, cy), size in u: kidney-shaped, mottled, its scar (hilum) on the inner curve. */
export function bean(cx, cy, { u, size = 3, rot = 0, seed = 'bn', split = 0 }) {
  const n = 40, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = 1 - 0.16 * Math.exp(-(((a - Math.PI / 2 + TAU) % TAU - Math.PI) ** 2) / 0.25);
    const x = Math.cos(a) * size * u * 0.62 * k, y = Math.sin(a) * size * u * 0.4 * (Math.sin(a) > 0 ? k * 0.92 : 1);
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  const rx = size * u * 0.62, ry = size * u * 0.4;
  const tone = roundTone(cx, cy, rx, ry, { lo: 0.15, hi: 1.2 });
  const out = [
    ...hatch(pts, { angle: -1.0, gap: 0.24 * u, pig: 'ochre', p: 1.1, w: 0.2 * u, run: 3 * u, seed: `${seed}a`, tone }),
    ...hatch(pts, { angle: -0.35, gap: 0.32 * u, pig: 'sienna', p: 0.8, w: 0.2 * u, run: 3 * u, seed: `${seed}b`, tone: (x, y) => Math.max(0, tone(x, y) - 0.3) }),
    ...hatch(pts, { angle: -1.2, gap: 0.5 * u, pig: 'crimson', p: 0.3, w: 0.2 * u, run: 2 * u, seed: `${seed}c`, tone: (x, y) => 0.5 + 0.5 * n2(`${seed}m`, x / u, y / u) }),
    ...outline(pts, { pig: 'sepia', p: 1.15, w: 0.17 * u, run: 4 * u, seed: `${seed}o` }),
  ];
  // the scar
  const hx = cx - Math.sin(rot) * ry * 0.7, hy = cy + Math.cos(rot) * ry * 0.7;
  out.push(line([[hx - Math.cos(rot) * 0.42 * u, hy - Math.sin(rot) * 0.42 * u], [hx + Math.cos(rot) * 0.42 * u, hy + Math.sin(rot) * 0.42 * u]], { pig: 'sepia', p: 1.3, w: 0.22 * u }));
  if (split) out.push(line(spline([[cx - rx * 0.6, cy + ry * 0.1], [cx, cy - ry * 0.15], [cx + rx * 0.5, cy + ry * 0.05]], 3).map(([x, y]) => [x, y]), { pig: 'sepia', p: 1.0 * split, w: 0.14 * u }));
  return { ...item(out, 'bean'), poly: pts, hilum: [hx, hy] };
}

/** A pale tube (a young root, a shoot) along a centre line: two edges, a coat on its shadow side. */
function paleTube(pts, ws, { u, edge = 'sepia', body = 'ochre', p = 1.0, seed = 'pt', fill = 0, cross = true }) {
  const T = tube(pts, 0, 0, { ws });
  const out = [];
  if (fill) for (let a = 0; a < pts.length - 1; a += 10) out.push(line(pts.slice(a, a + 11), { pig: body, p: fill, w: Math.max(0.2 * u, ws[a] * 0.7) }));
  for (const side of [T.left, T.right]) for (let a = 0; a < side.length - 1; a += 12) out.push(line(side.slice(a, a + 13), { pig: edge, p, w: 0.14 * u }));
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = T.normals[i], w = T.widths[i];
    const sg = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? -1 : 1;
    if (cross && i % 2 === 0) out.push(line([[x + sg * nx * w * 0.15, y + sg * ny * w * 0.15], [x + sg * nx * w * 0.85, y + sg * ny * w * 0.85]], { pig: body, p: 0.75, w: 0.18 * u }));
  }
  return { T, strokes: out };
}

/**
 * A bean germinating at x, its seed lying under the surface gy, at stage p (0 a swollen seed,
 * 0.4 its first root, 0.7 the shoot's hook pushing up, 1 a seedling with its seed leaves open
 * and the first true leaves). Returns {seed, root, shoot, leaves (items), reserve(M), top}.
 */
export function seedling(x, gy, p, { u, seed = 'sd', depth = 20 }) {
  const sy = gy + 4.5 * u, size = 3.4 * (1 + 0.12 * clamp(p / 0.25));
  const up = clamp((p - 0.82) / 0.12);
  const by = lerp(sy, gy - 9 * u, ease3(up));
  const res = { seed: null, root: null, shoot: null, leaves: null, polys: [], lines: [] };
  // the root, from the scar downward
  const rl = (clamp((p - 0.2) / 0.3) * 0.5 + clamp((p - 0.5) / 0.5) * 0.5) * (depth - 6.5) * u;
  const rootTop = [x + 0.2 * u, sy + 1.1 * u];
  const roots = [];
  if (rl > 0.5 * u) {
    const pts = [];
    for (let d = 0; d <= rl; d += 0.4 * u) pts.push([rootTop[0] + fbm1(`${seed}r`, d / (6 * u)) * 1.2 * u, rootTop[1] + d]);
    const ws = pts.map((_, i) => lerp(1.0, 0.32, i / Math.max(1, pts.length - 1)) * u);
    const R1 = paleTube(pts, ws, { u, seed: `${seed}rt` });
    roots.push(...R1.strokes);
    res.polys.push(R1.T.poly);
    // root hairs on the part behind the tip, side roots later
    for (let i = Math.floor(pts.length * 0.45); i < pts.length - 3; i++) {
      for (const sg of [-1, 1]) {
        if (random(`${seed}h`, i * 2 + (sg > 0 ? 1 : 0)) < 0.35) continue;
        const [px, py] = pts[i], l = R(`${seed}hl`, i + (sg > 0 ? 50 : 0), 0.5, 1.0) * u;
        roots.push(line([[px + sg * ws[i] * 0.5, py], [px + sg * (ws[i] * 0.5 + l), py + l * 0.35]], { pig: 'umber', p: 0.5, w: 0.07 * u }));
      }
    }
    const nl = Math.floor(clamp((p - 0.62) / 0.38) * 5);
    for (let k = 0; k < nl; k++) {
      const i = Math.floor(lerp(0.12, 0.6, k / 4) * (pts.length - 1)), sg = k % 2 ? 1 : -1;
      const [px, py] = pts[i], len = (5 - k * 0.6) * u * clamp((p - 0.62) / 0.38 * 1.5 - k * 0.15);
      if (len < u) continue;
      const lp = spline([[px, py], [px + sg * len * 0.55, py + len * 0.25], [px + sg * len, py + len * 0.6]], 0.4 * u);
      roots.push(line(lp.map(([a, b]) => [a + 0.1 * u, b + 0.1 * u]), { pig: 'umber', p: 0.9, w: 0.14 * u }));
      res.lines.push([lp, 0.45 * u]);
    }
  }
  res.root = item(roots, 'root');
  // the shoot: a hook while it pushes up through the soil, then a stem with the seed leaves on top
  const shoot = [];
  if (p > 0.45 && up <= 0) {
    // the hook: up from the seed, arched over just above the surface, its end bent back down
    const k = clamp((p - 0.45) / 0.3);
    const pts = spline([[x + 1.3 * u, sy - 0.9 * u], [x + 1.9 * u, lerp(sy, gy, 0.55 * k + 0.2)], [x + 1.3 * u, lerp(sy - 1.5 * u, gy - 1.0 * u, k)], [x - 0.1 * u, lerp(sy - 2 * u, gy - 1.4 * u, k)], [x - 1.3 * u, lerp(sy - 1.4 * u, gy + 0.2 * u, k)]], 0.35 * u);
    const S1 = paleTube(pts, pts.map(() => 0.85 * u), { u, edge: 'moss', body: 'sap', seed: `${seed}hk`, fill: 0.6, cross: false });
    shoot.push(...S1.strokes);
    res.polys.push(S1.T.poly);
  } else if (up > 0) {
    const pts = spline([[x + 0.2 * u, sy + 0.8 * u], [x + 0.6 * u, lerp(sy, by, 0.5)], [x, by + 1.2 * u]], 0.35 * u);
    const S1 = paleTube(pts, pts.map((_, i) => lerp(0.9, 0.7, i / pts.length) * u), { u, edge: 'moss', body: 'sap', seed: `${seed}st`, fill: 0.6, cross: false });
    shoot.push(...S1.strokes);
    res.polys.push(S1.T.poly.filter(([, yy]) => yy > gy));
  }
  res.shoot = item(shoot, 'shoot');
  // the seed: under the soil it is the bean, split as it swells; above, two thick seed leaves open
  if (up <= 0) {
    const b = bean(x, sy, { u, size, rot: 0.25 + 0.3 * clamp((p - 0.45) / 0.37), seed: `${seed}b`, split: clamp((p - 0.12) / 0.15) });
    res.seed = b;
    res.polys.push(b.poly);
  } else {
    const open = ease3(clamp((p - 0.88) / 0.1));
    const out = [];
    for (const sg of [-1, 1]) {
      const a = -Math.PI / 2 + sg * lerp(0.25, 1.25, open);
      const c = [x + Math.cos(a) * 1.9 * u, by + Math.sin(a) * 1.9 * u + 0.8 * u];
      const b = blob(c[0], c[1], 1.75 * u, 1.05 * u, { amp: 0.05, seed: `${seed}c${sg}`, n: 24, rot: a + Math.PI / 2 });
      const tone = roundTone(c[0], c[1], 1.75 * u, 1.05 * u, { lo: 0.25 });
      out.push(...hatch(b, { angle: -1.0, gap: 0.24 * u, pig: 'ochre', p: 0.8, w: 0.2 * u, run: 2 * u, seed: `${seed}ca${sg}`, tone }));
      out.push(...hatch(b, { angle: -0.4, gap: 0.3 * u, pig: 'sap', p: 0.8, w: 0.2 * u, run: 2 * u, seed: `${seed}cb${sg}`, tone }));
      out.push(...outline(b, { pig: 'olive', p: 1.1, w: 0.14 * u, run: 3 * u, seed: `${seed}co${sg}` }));
    }
    res.seed = item(out, 'seed-leaves');
  }
  // the first true leaves, unfolding between the seed leaves
  const lv = clamp((p - 0.9) / 0.1);
  if (lv > 0) {
    const out = [];
    for (const sg of [-1, 1]) {
      const Ls = leafShape(x, by - 0.2 * u, -Math.PI / 2 + sg * lerp(0.2, 0.75, lv), lerp(2, 6.2, lv) * u, lerp(1.2, 4.6, lv) * u, { shape: 'cordate', seed: `${seed}l${sg}`, bend: 0.12 * sg });
      for (const it of leaf(Ls, { u, seed: `${seed}lf${sg}`, gap: 0.26 })) out.push(...it.strokes);
    }
    res.leaves = item(out, 'leaves');
  }
  // water drawn in round the swelling seed
  if (p < 0.35) {
    const out = [];
    for (let k = 0; k < 5; k++) {
      const a = R(`${seed}w`, k, 0, TAU), d = R(`${seed}wd`, k, 2.6, 3.6) * u;
      const cx = x + Math.cos(a) * d * 1.2, cy = sy + Math.sin(a) * d * 0.8, r = R(`${seed}wr`, k, 0.3, 0.55) * u;
      const b = blob(cx, cy, r, r * 1.15, { amp: 0.05, seed: `${seed}wb${k}`, n: 14 });
      out.push(...hatch(b, { angle: -1, gap: 0.14 * u, pig: 'sky', p: 1.1, w: 0.13 * u, run: u, seed: `${seed}wh${k}` }));
      out.push(line([...b, b[0]], { pig: 'ultramarine', p: 0.9, w: 0.08 * u }));
      res.polys.push(b);
    }
    res.water = item(out, 'water');
  }
  res.top = up > 0 ? by - (lv > 0 ? 6.5 * u : 2.5 * u) : gy - 1 * u;
  res.reserve = M => { for (const q of res.polys) if (q.length > 2) M.poly(q, 0.2 * u); for (const [q, w] of res.lines) M.line(q, w); };
  return res;
}
const ease3 = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

// ---------------------------------------------------------------- landscape (a place)

/**
 * A landscape vignette in the box [x, y, w, h], as at the head of a chapter in a nature book: a
 * sky with clouds left white, hills behind hills going blue with distance, a wood along the
 * nearest ridge, fields in perspective with hedges between them, a river winding in from the
 * front, trees standing in the meadows and grass and reeds on the near bank. All of it fades
 * raggedly into the paper. Returns {items (tagged sky, hill, wood, field, river, trees, bank), pin, vig}.
 */
export function landscape([bx, by, bw, bh], { u, seed = 'ls', pin = [0.58, 0.62] }) {
  const items = [];
  const cx = bx + bw / 2, cy = by + bh / 2;
  // the vignette: an irregular oval, a little flatter at the foot
  const vig = (x, y) => {
    const a = Math.atan2(y - cy, x - cx), wob = 1 + 0.12 * fbm1(`${seed}e`, a * 1.6) + 0.05 * fbm1(`${seed}f`, a * 5);
    const d = Math.hypot((x - cx) / (bw * 0.5), (y - cy) / (bh * (y > cy ? 0.46 : 0.5))) / wob;
    return clamp((1 - d) * 4.2 + n2(`${seed}v`, x / (5 * u), y / (5 * u)) * 0.3);
  };
  const ragged = (x, y) => vig(x, y) > 0.1 + 0.6 * random(`${seed}r`, Math.floor(x / (1.8 * u)) * 7919 + Math.floor(y / (1.8 * u)));
  const tone = base => (x, y) => base(x, y) * (0.4 + 0.6 * vig(x, y));
  const rect = (y0, y1) => [[bx, y0], [bx + bw, y0], [bx + bw, y1], [bx, y1]];
  const hz = by + bh * 0.42;
  // sky, clouds kept white with a little shade under them
  const clouds = [[0.3, 0.16, 0.13, 0.05], [0.62, 0.1, 0.16, 0.06], [0.78, 0.24, 0.1, 0.035], [0.18, 0.3, 0.08, 0.03]];
  const cloud = (x, y) => clouds.some(([fx, fy, rx, ry], k) => {
    const dx = (x - (bx + bw * fx)) / (bw * rx), dy = (y - (by + bh * fy)) / (bh * ry);
    return dx * dx + dy * dy * (dy > 0 ? 2.2 : 1) < 1 + 0.25 * n2(`${seed}c${k}`, x / (3 * u), y / (2 * u));
  });
  const under = (x, y) => clouds.some(([fx, fy, rx, ry]) => { const dx = (x - (bx + bw * fx)) / (bw * rx), dy = (y - (by + bh * fy)) / (bh * ry); return dy > 0.2 && dy < 1.4 && Math.abs(dx) < 0.9; });
  items.push({ strokes: [
    ...hatch(rect(by, hz + 2 * u), { angle: -1.1, gap: 0.38 * u, pig: 'sky', p: 0.85, w: 0.22 * u, run: 6 * u, seed: `${seed}s`, keep: (x, y) => ragged(x, y) && !cloud(x, y), tone: tone((x, y) => 0.45 + 0.75 * clamp((hz - y) / (bh * 0.42))) }),
    ...hatch(rect(by, hz), { angle: -0.45, gap: 0.6 * u, pig: 'ultramarine', p: 0.38, w: 0.2 * u, run: 6 * u, seed: `${seed}s2`, keep: (x, y) => ragged(x, y) && !cloud(x, y), tone: tone((x, y) => clamp((hz - y) / (bh * 0.42) - 0.2) * 1.3) }),
    ...hatch(rect(by, hz), { angle: -0.2, gap: 0.45 * u, pig: 'violet', p: 0.35, w: 0.2 * u, run: 4 * u, seed: `${seed}s3`, keep: (x, y) => ragged(x, y) && cloud(x, y) && under(x, y), tone: tone(() => 1) }),
  ], tag: 'sky' });
  // the hills: far, middle, near; each a silhouette, hatched along its slope, bluer when farther
  const ranges = [
    { base: hz - bh * 0.02, amp: 0.13, f: 1.3, ph: 0.4, f2: 4.3, a2: 0.4, coats: [['violet', 0.4], ['sky', 0.42]], line: 'violet', mist: true },
    { base: hz + bh * 0.03, amp: 0.08, f: 1.9, ph: 2.1, f2: 5.1, a2: 0.25, coats: [['ultramarine', 0.38], ['olive', 0.6]], line: 'slate', mist: true },
    { base: hz + bh * 0.09, amp: 0.06, f: 2.6, ph: 4.2, f2: 6.3, a2: 0.15, coats: [['moss', 0.75], ['lime', 0.45]], line: 'moss' },
  ];
  // a ridge: a long swell, a shorter one riding on it (peaks and saddles), a little noise
  const ridge = (r, x) => {
    const q = ((x - bx) / bw) * Math.PI;
    return r.base - bh * r.amp * (0.55 + 0.45 * Math.sin(q * r.f + r.ph) + r.a2 * Math.max(0, Math.sin(q * r.f2 + r.ph * 1.7)) ** 1.5) + fbm1(`${seed}${r.ph}`, x / (7 * u)) * 0.7 * u;
  };
  const fieldsTop = hz + bh * 0.12;
  ranges.forEach((r, k) => {
    const next = ranges[k + 1];
    const within = (x, y) => y >= ridge(r, x) && (next ? y < ridge(next, x) + 2 * u : y < fieldsTop + 3 * u);
    const slope = x => Math.atan2(ridge(r, x + u) - ridge(r, x - u), 2 * u);
    const strokes = [];
    r.coats.forEach(([pig, p], c) => strokes.push(...hatch(rect(r.base - bh * r.amp * 1.2 - 2 * u, fieldsTop + 3 * u), { angle: c ? -0.9 : -0.22, gap: (c ? 0.55 : 0.38) * u, pig, p, w: 0.22 * u, run: 6 * u, seed: `${seed}h${k}${c}`, within, keep: ragged, tone: tone((x, y) => (r.mist ? 1.05 - 0.55 * clamp((y - ridge(r, x)) / (bh * 0.09)) : 0.75 + 0.45 * clamp((y - ridge(r, x)) / (5 * u))) + 0.25 * Math.sin(slope(x) * 3)) })));
    const pts = [];
    for (let x = bx; x <= bx + bw; x += 0.8 * u) pts.push([x, ridge(r, x)]);
    for (let a = 0; a < pts.length - 1; a += 10) { const seg = pts.slice(a, a + 11), m = seg[5] || seg[0]; if (ragged(m[0], m[1]) && vig(m[0], m[1]) > 0.3) strokes.push(line(seg, { pig: r.line, p: 0.7, w: 0.14 * u })); }
    items.push({ strokes, tag: 'hill' });
  });
  // a wood along the nearest ridge: a bumpy line of crowns, dark beneath
  const near = ranges[2], wood = [];
  for (let x = bx + bw * 0.08; x < bx + bw * 0.92; x += R(`${seed}w`, Math.round(x), 1.2, 2.2) * u) {
    const y = ridge(near, x) + 0.6 * u, r = R(`${seed}wr`, Math.round(x), 1.1, 2.0) * u;
    if (vig(x, y) < 0.35 || random(`${seed}wk`, Math.round(x)) < 0.3) continue;
    const cr = blob(x, y - r * 0.6, r, r * 0.9, { amp: 0.15, seed: `${seed}wc${Math.round(x)}`, n: 16 });
    wood.push(...hatch(cr, { angle: -1.0, gap: 0.26 * u, pig: 'pine', p: 0.95, w: 0.2 * u, run: 2 * u, seed: `${seed}wh${Math.round(x)}`, tone: roundTone(x, y - r * 0.6, r, r * 0.9, { lo: 0.4 }) }));
    wood.push(...hatch(cr, { angle: -0.4, gap: 0.4 * u, pig: 'leaf', p: 0.6, w: 0.2 * u, run: 2 * u, seed: `${seed}wi${Math.round(x)}` }));
  }
  items.push({ strokes: wood, tag: 'wood' });
  // fields in perspective: strips toward a point on the horizon, rows across, hedges between
  const vx = bx + bw * 0.55, vy = hz - bh * 0.06;
  const rows = [0, 0.1, 0.24, 0.44, 0.7, 1.0].map(t => lerp(fieldsTop, by + bh, t));
  const cols = [-1.6, -0.9, -0.45, -0.1, 0.3, 0.75, 1.3, 2.1];
  const palette = [['lemon', 'ochre'], ['lime', 'leaf'], ['ochre', 'sienna'], ['leaf', 'moss'], ['lime', 'lemon'], ['sienna', 'umber'], ['leaf', 'lime']];
  const xAt = (c, y) => vx + cols[c] * bw * 0.5 * ((y - vy) / (by + bh - vy));
  const riverAt = y => { const t = clamp((y - fieldsTop) / (by + bh - fieldsTop)); return bx + bw * (0.5 + 0.13 * Math.sin(t * 3.4 + 0.9) * (0.35 + t) - 0.06 * t); };
  const rw = y => (0.4 + 5.2 * clamp((y - fieldsTop) / (by + bh - fieldsTop)) ** 1.3) * u;
  const inRiver = (x, y) => y > fieldsTop - 0.5 * u && Math.abs(x - riverAt(y)) < rw(y) + 0.4 * u;
  const fstrokes = [], hedges = [];
  for (let j = 0; j < rows.length - 1; j++) {
    for (let c = 0; c < cols.length - 1; c++) {
      const y0 = rows[j], y1 = rows[j + 1];
      const poly = [[xAt(c, y0), y0], [xAt(c + 1, y0), y0], [xAt(c + 1, y1), y1], [xAt(c, y1), y1]];
      const [pa, pb] = palette[(j * 3 + c * 2) % palette.length];
      const near2 = (j + 1) / rows.length, sd = `${seed}f${j}${c}`;
      const keep = (x, y) => ragged(x, y) && !inRiver(x, y);
      const plough = pa === 'sienna' || pb === 'umber';
      // a ploughed field: furrows toward the vanishing point; others: coats at their own angle
      if (plough) {
        for (let k = 0; k <= 10; k++) {
          const t = k / 10, xa = lerp(poly[0][0], poly[1][0], t), xb = lerp(poly[3][0], poly[2][0], t);
          const pts = [];
          for (let q = 0; q <= 8; q++) pts.push([lerp(xa, xb, q / 8), lerp(y0, y1, q / 8)]);
          const ok = pts.filter(([x, y]) => keep(x, y));
          if (ok.length > 2) fstrokes.push(line(ok, { pig: 'umber', p: 0.8 * near2 + 0.3, w: 0.2 * u }));
        }
      }
      fstrokes.push(...hatch(poly, { angle: (c + j) % 2 ? -0.2 : -1.2, gap: lerp(0.5, 0.34, near2) * u, pig: pa, p: 0.85, w: 0.22 * u, run: 5 * u, seed: `${sd}a`, keep, tone: tone((x, y) => 0.8 + 0.3 * n2(`${sd}t`, x / (4 * u), y / (3 * u))) }));
      fstrokes.push(...hatch(poly, { angle: (c + j) % 2 ? -1.0 : -0.45, gap: lerp(0.8, 0.5, near2) * u, pig: pb, p: 0.5, w: 0.2 * u, run: 4 * u, seed: `${sd}b`, keep, tone: tone(() => 1) }));
      // hedges along some of the borders: small dark crowns in a row
      if (random(`${seed}hg`, j * 13 + c) < 0.45 && j < rows.length - 2) {
        for (let t = 0; t <= 1; t += 0.06) {
          const x = lerp(poly[3][0], poly[2][0], t), y = y1 + fbm1(`${seed}hy`, t * 9 + j) * 0.3 * u, r = (0.35 + 0.5 * near2) * u;
          if (!ragged(x, y) || inRiver(x, y)) continue;
          hedges.push(line([[x - r, y], [x - r * 0.3, y - r * 1.1], [x + r * 0.4, y - r * 0.9], [x + r, y]], { pig: 'pine', p: 1.0, w: r * 0.6 }));
        }
      }
    }
  }
  items.push({ strokes: fstrokes, tag: 'field' }, { strokes: hedges, tag: 'field' });
  // the river, wide at the front, narrowing into the distance, light glinting on it
  const banks = [[], []];
  for (let y = fieldsTop; y < by + bh; y += 0.4 * u) { banks[0].push([riverAt(y) - rw(y), y]); banks[1].push([riverAt(y) + rw(y), y]); }
  const rpoly = [...banks[0], ...banks[1].slice().reverse()];
  const glint = (x, y) => n2(`${seed}gl`, x / (1.5 * u), y / (0.6 * u)) > 0.45;
  const rv = [
    ...hatch(rpoly, { angle: -0.08, gap: 0.3 * u, pig: 'sky', p: 1.0, w: 0.22 * u, run: 3 * u, seed: `${seed}rv`, keep: (x, y) => ragged(x, y) && !glint(x, y) }),
    ...hatch(rpoly, { angle: 0.05, gap: 0.55 * u, pig: 'ultramarine', p: 0.55, w: 0.2 * u, run: 3 * u, seed: `${seed}rv2`, keep: ragged, tone: (x, y) => 0.4 + 0.8 * clamp(Math.abs(x - riverAt(y)) / rw(y)) }),
  ];
  for (const b of banks) for (let a = 0; a < b.length - 1; a += 8) { const seg = b.slice(a, a + 9); if (ragged(seg[0][0], seg[0][1])) rv.push(line(seg, { pig: 'pine', p: 0.9, w: 0.18 * u })); }
  items.push({ strokes: rv, tag: 'river' });
  // trees standing in the meadows: crowns of a few clumps, a trunk, a shadow on the grass
  const trees = [];
  const spots = [[0.24, 0.62], [0.33, 0.55], [0.7, 0.6], [0.78, 0.72], [0.15, 0.74], [0.62, 0.5]];
  spots.forEach(([fx, fy], k) => {
    const x = bx + bw * fx, y = by + bh * fy;
    if (vig(x, y) < 0.45 || inRiver(x, y)) return;
    const s = (0.9 + 2.4 * clamp((y - fieldsTop) / (by + bh - fieldsTop))) * u;
    trees.push(line([[x - s * 0.9, y + 0.15 * s], [x + s * 1.6, y + 0.25 * s]], { pig: 'pine', p: 0.9, w: 0.35 * s }));
    trees.push(line([[x, y], [x + 0.08 * s, y - s * 1.1]], { pig: 'sepia', p: 1.3, w: 0.22 * s }));
    for (let c = 0; c < 4; c++) {
      const ox = [-0.5, 0.5, 0, 0.1][c] * s, oy = [-1.5, -1.6, -2.3, -1.2][c] * s, rr = [0.75, 0.8, 0.8, 0.7][c] * s;
      const cr = blob(x + ox, y + oy, rr, rr * 0.92, { amp: 0.14, seed: `${seed}t${k}${c}`, n: 18 });
      const tn = roundTone(x, y - 1.7 * s, s * 1.4, s * 1.4, { lo: 0.3, hi: 1.35 });
      trees.push(...hatch(cr, { angle: -1.0, gap: 0.24 * u, pig: 'leaf', p: 1.0, w: 0.2 * u, run: 2 * u, seed: `${seed}ta${k}${c}`, tone: tn }));
      trees.push(...hatch(cr, { angle: -0.35, gap: 0.32 * u, pig: 'pine', p: 0.9, w: 0.2 * u, run: 2 * u, seed: `${seed}tb${k}${c}`, tone: (x2, y2) => Math.max(0, tn(x2, y2) - 0.55) * 1.8 }));
    }
  });
  items.push({ strokes: trees, tag: 'trees' });
  // the near bank: grass and reeds flicked up, a few red flowers
  const bank = [];
  for (let k = 0; k < 260; k++) {
    const x = R(`${seed}bk`, k, bx + bw * 0.12, bx + bw * 0.88), y = by + bh * R(`${seed}bky`, k, 0.84, 0.98);
    if (vig(x, y) < 0.25 || inRiver(x, y)) continue;
    const h = R(`${seed}bh`, k, 1.2, 3.4) * u * (0.5 + vig(x, y)), lean = R(`${seed}bl`, k, -0.4, 0.4);
    const reed = random(`${seed}rd`, k) < 0.15;
    bank.push(line(spline([[x, y], [x + lean * h * 0.3, y - h * 0.55], [x + lean * h, y - h * (reed ? 1.6 : 1)]], 0.5 * u), { pig: reed ? 'olive' : ['leaf', 'moss', 'olive', 'sap'][k % 4], p: 1.1, w: 0.2 * u, ramp: [1.2, 0.35] }));
    if (reed) bank.push(line([[x + lean * h * 0.95, y - h * 1.5], [x + lean * h * 1.02, y - h * 1.75]], { pig: 'umber', p: 1.4, w: 0.42 * u }));
    if (random(`${seed}fl`, k) < 0.05) bank.push(line([[x + lean * h, y - h], [x + lean * h + 0.2 * u, y - h - 0.1 * u]], { pig: 'vermilion', p: 1.8, w: 0.6 * u }));
  }
  items.push({ strokes: bank, tag: 'bank' });
  return { items, pin: [bx + bw * pin[0], by + bh * pin[1]], vig };
}

// ---------------------------------------------------------------- the pencils

/**
 * A coloured pencil lying from (x0, y0) to its point at (x1, y1): a hexagonal body in its colour
 * (three faces, the top one lit), the bare wood cone and the lead. Returns an item.
 */
export function pencil(x0, y0, x1, y1, { u, pig = 'vermilion', w = 1.6, seed = 'pc', worn = 0 }) {
  const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy, ny = dx;
  const W = w * u, cone = W * 2.4, out = [];
  const P = (s, o) => [x0 + dx * s + nx * o, y0 + dy * s + ny * o];
  const body = L - cone, ang = Math.atan2(dy, dx);
  // three faces of the hexagon along the body: the lit one with a pale stripe, the shadowed one dark
  const faces = [[-0.5, -0.18, 0.75], [-0.18, 0.16, 1.15], [0.16, 0.5, 1.6]];
  faces.forEach(([a, b, p], k) => {
    const poly = [P(0, a * W), P(body, a * W), P(body, b * W), P(0, b * W)];
    const keep = k === 0 ? (x, y) => { const o = (x - x0) * nx + (y - y0) * ny; return Math.abs(o + 0.36 * W) > 0.07 * W; } : null;
    out.push(...hatch(poly, { angle: ang + (k === 1 ? 0.04 : -0.04), gap: 0.2 * u, pig, p, w: 0.24 * u, run: 7 * u, seed: `${seed}f${k}`, jitter: 0.1, keep }));
    if (k === 2) out.push(...hatch(poly, { angle: ang, gap: 0.32 * u, pig: 'sepia', p: 0.45, w: 0.2 * u, run: 7 * u, seed: `${seed}s` }));
  });
  for (const o of [-0.5, -0.18, 0.16, 0.5]) out.push(line([P(0, o * W), P(body, o * W)], { pig: o === 0.5 ? 'sepia' : pig, p: o === 0.5 ? 1.2 : 0.8, w: 0.12 * u }));
  // the back end: the cut hexagon, the lead's dot in the middle
  const hex = Array.from({ length: 7 }, (_, k) => { const a = (k / 6) * TAU; return P(-Math.cos(a) * 0.12 * W, Math.sin(a) * 0.5 * W); });
  out.push(...hatch(hex, { angle: ang + 1.2, gap: 0.16 * u, pig: 'ochre', p: 0.7, w: 0.16 * u, run: u, seed: `${seed}e` }));
  out.push(line(hex, { pig: 'sepia', p: 1.1, w: 0.12 * u }), line([P(-0.06 * W, -0.06 * W), P(-0.06 * W, 0.08 * W)], { pig, p: 2.2, w: 0.32 * W }));
  // the cone of bare wood with its scalloped edge, then the coloured point
  const tipS = L - worn * u, leadS = tipS - W * 0.75;
  const wood = [P(body, -0.5 * W), P(leadS, -0.16 * W), P(leadS, 0.16 * W), P(body, 0.5 * W)];
  out.push(...hatch(wood, { angle: ang + 0.25, gap: 0.22 * u, pig: 'ochre', p: 0.55, w: 0.2 * u, run: 2 * u, seed: `${seed}w` }));
  out.push(...hatch(wood, { angle: ang - 0.25, gap: 0.3 * u, pig: 'umber', p: 0.45, w: 0.2 * u, run: 2 * u, seed: `${seed}w2`, keep: (x, y) => (x - x0) * nx + (y - y0) * ny > 0 }));
  out.push(line([P(body, -0.5 * W), P(leadS, -0.16 * W)], { pig: 'umber', p: 0.9, w: 0.12 * u }), line([P(body, 0.5 * W), P(leadS, 0.16 * W)], { pig: 'umber', p: 1.1, w: 0.12 * u }));
  const sc = [];
  for (let k = 0; k <= 12; k++) { const o = (k / 12 - 0.5) * W; sc.push(P(body + Math.abs(Math.sin((k / 12) * Math.PI * 3)) * 0.35 * u - (1 - Math.abs(o) / (W / 2)) * 0.25 * u, o)); }
  out.push(line(sc, { pig, p: 1.3, w: 0.18 * u }));
  const lead = [P(leadS, -0.16 * W), P(tipS, 0), P(leadS, 0.16 * W)];
  out.push(...hatch(lead, { angle: ang, gap: 0.1 * u, pig, p: 1.9, w: 0.14 * u, run: 2 * u, seed: `${seed}l` }));
  out.push(line(lead, { pig, p: 1.5, w: 0.12 * u }));
  return item(out, `pencil-${typeof pig === 'string' ? pig : 'mix'}`);
}

/** A curl of shaving from a sharpener: an open spiral fan, finely pleated, pale wood with a hole where the point was, the colour round its rim. */
export function shaving(cx, cy, r, { u, pig = 'vermilion', seed = 'sh', rot = 0 }) {
  const out = [], n = 90, pleats = 17, outer = [], band = [], inner = [];
  // an open spiral fan: it starts small and opens out, finely pleated, a hole where the point was
  const span = TAU * 0.8, sq = 0.74;
  const at = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sq];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = rot + t * span, grow = 0.58 + 0.42 * t;
    const ruffle = 1 + 0.045 * Math.cos(t * TAU * pleats) + 0.04 * fbm1(seed, t * 6);
    outer.push(at(a, r * grow * ruffle));
    band.push(at(a, r * grow * (ruffle - 0.15)));
    inner.push(at(a, r * (0.2 + 0.08 * t)));
  }
  const wood = [...band, ...inner.slice().reverse()], rim = [...outer, ...band.slice().reverse()];
  // the wood, pale, darker in the pleats' folds and toward the hole
  const fold = (x, y) => {
    const a = Math.atan2((y - cy) / sq, x - cx) - rot, t = (((a % TAU) + TAU) % TAU) / span;
    return 0.55 + 0.45 * Math.max(0, Math.cos(t * TAU * pleats + Math.PI)) + 0.4 * clamp(1 - Math.hypot(x - cx, (y - cy) / sq) / (r * 0.55));
  };
  out.push(...hatch(wood, { angle: rot + 0.6, gap: 0.2 * u, pig: 'ochre', p: 0.6, w: 0.18 * u, run: 2 * u, seed: `${seed}w`, tone: fold }));
  out.push(...hatch(wood, { angle: rot - 0.5, gap: 0.32 * u, pig: 'umber', p: 0.35, w: 0.16 * u, run: 2 * u, seed: `${seed}w2`, tone: (x, y) => clamp(fold(x, y) - 0.6) * 2 }));
  // pleat lines fanning out from the hole
  for (let k = 0; k <= pleats; k++) {
    const i = Math.round(((k + 0.5) / pleats) * n);
    if (i > n) break;
    out.push(line([inner[i], [lerp(inner[i][0], band[i][0], 0.97), lerp(inner[i][1], band[i][1], 0.97)]], { pig: 'umber', p: 0.6, w: 0.09 * u }));
  }
  // the lacquer: a band of the pencil's colour round the rim, a dark hairline at its edge
  out.push(...hatch(rim, { angle: rot - 1.0, gap: 0.12 * u, pig, p: 1.6, w: 0.2 * u, run: 1.5 * u, seed: `${seed}r` }));
  out.push(line(outer, { pig: 'sepia', p: 0.9, w: 0.1 * u }), line(band, { pig, p: 1.2, w: 0.1 * u }));
  // the two cut ends and the hole's lip
  out.push(line([inner[0], outer[0]], { pig: 'sepia', p: 0.9, w: 0.1 * u }), line([inner[n], outer[n]], { pig: 'sepia', p: 0.9, w: 0.1 * u }));
  out.push(line(inner, { pig: 'umber', p: 0.9, w: 0.11 * u }));
  return item(out, 'shaving');
}

export { inside, bounds };
