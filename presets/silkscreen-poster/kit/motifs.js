/**
 * Places, people and things as a screen-printed travel poster draws them: flat opaque shapes with
 * a lit face and a shade face, stepped skies, rimmed silhouettes. Every builder draws into a
 * press's screens (`S` from silk.js) with ink names, in painter's order, and returns its box
 * {x, y, w, h} for actors. Sizes are px; pass multiples of `S.u` (1 vmin).
 *
 * The light comes from one side for the whole picture: `light` -1 = from the left, 1 = from the
 * right. A rimmed shape is printed in its lit ink and then again in its body ink, nudged away
 * from the light, so a crescent of the lit ink stays on the side facing it.
 */
import { rect, circle, ellipse, poly, blob, line, bands, reach, rng, fill } from './silk.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** Prints `path` in `lit`, then in `body` nudged by (dx, dy) inside it: a lit rim. */
export function rim(g, path, body, lit, dx, dy) {
  g.fillStyle = lit; g.fill(path);
  g.save(); g.clip(path); g.translate(dx, dy); g.fillStyle = body; g.fill(path); g.restore();
}

/** Path2D from points. */
export function pathOf(pts, close = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
  if (close) p.closePath();
  return p;
}

// ---------------------------------------------------------------- sky

/** A stepped sky: `top` ink above, thinning in stripes into `bottom` toward the horizon. */
export function sky(S, { x = 0, y = 0, w = S.width, h, top = 'sky', bottom = 'haze', count = 6, from = 0.38 } = {}) {
  rect(S.g, x, y, w, h * from, top);
  bands(S.g, x, y + h * from, w, y + h, top, bottom, { count });
  return { x, y, w, h };
}

/**
 * The sun: a disc in `ink`, with `rays` wedges of `rayInk` behind it out to `reach` x r, or
 * printed rings around it (`rings`: inks from outside in).
 */
export function sun(S, { x, y, r, ink = 'paper', rays = 0, rayInk = 'haze', reach: far = 4, turn = 0, rings: halo = null } = {}) {
  const g = S.g;
  if (rays) {
    g.beginPath();
    for (let i = 0; i < rays; i++) {
      const a0 = turn + (i / rays) * TAU, a1 = a0 + (TAU / rays) * 0.42;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a0) * r * far, y + Math.sin(a0) * r * far);
      g.lineTo(x + Math.cos(a1) * r * far, y + Math.sin(a1) * r * far);
      g.closePath();
    }
    fill(g, rayInk);
  }
  if (halo) halo.forEach((inkName, i) => circle(g, x, y, r * (1 + (halo.length - i) * 0.32), inkName));
  circle(g, x, y, r, ink);
  return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
}

/** A flat-bottomed cloud: lobes on a level base, a band of `shade` along the underside. */
export function cloud(S, { x, y, w, ink = 'paper', shade = 'haze', seed = 'cloud', lobes = 4 } = {}) {
  const g = S.g, R = rng(seed), h = w * 0.36;
  const parts = [];
  for (let i = 0; i < lobes; i++) {
    const t = (i + 0.5) / lobes, cx = x - w / 2 + w * t;
    const r = h * (0.42 + 0.58 * Math.sin(Math.PI * t) * (0.75 + 0.35 * R()));
    parts.push([cx, y - r * 0.55, r]);
  }
  const path = new Path2D();
  for (const [cx, cy, r] of parts) { path.moveTo(cx + r, cy); path.arc(cx, cy, r, 0, TAU); }
  g.save();
  g.beginPath(); g.rect(x - w, y - w, w * 2, w); g.clip();
  g.fillStyle = shade; g.fill(path);
  g.translate(0, -h * 0.16); g.fillStyle = ink; g.fill(path);
  g.restore();
  return { x: x - w / 2, y: y - h * 1.1, w, h: h * 1.1 };
}

/** Birds as printed ticks, flapping on twos. */
export function birds(S, { x, y, n = 3, size, time = 0, ink = 'near', seed = 'birds', spread = 6 } = {}) {
  const g = S.g, R = rng(seed);
  for (let i = 0; i < n; i++) {
    const bx = x + (R() - 0.3) * size * spread, by = y + (R() - 0.5) * size * spread * 0.4;
    const flap = Math.sin(Math.floor(time * 12) * 1.9 + i * 2.3);
    const lift = size * (0.15 + 0.45 * flap), s = size * (0.8 + 0.4 * R());
    g.beginPath();
    g.moveTo(bx - s, by - lift);
    g.quadraticCurveTo(bx - s * 0.4, by - lift * 0.4 - s * 0.12, bx, by + s * 0.12);
    g.quadraticCurveTo(bx + s * 0.4, by - lift * 0.4 - s * 0.12, bx + s, by - lift);
    g.quadraticCurveTo(bx + s * 0.4, by - lift * 0.1 + s * 0.08, bx, by + s * 0.3);
    g.quadraticCurveTo(bx - s * 0.4, by - lift * 0.1 + s * 0.08, bx - s, by - lift);
    fill(g, ink);
  }
  return { x: x - size * 3, y: y - size * 2, w: size * spread * 1.4, h: size * 4 };
}

// ---------------------------------------------------------------- land

/**
 * A mountain range: one massif per peak, tallest at the back. `peaks`: [[x, height, width?], …]
 * standing on `base` (width = the foot's half-width, default 1.5 x height). Each peak has a lit
 * face (`lit`) on the light's side split from its shade face by a jagged line from the summit,
 * and above `snow` (share of its height from the top, 0 = none) a paper cap whose shade side is
 * `snowShade`.
 */
export function mountains(S, { base, peaks, ink = 'far', lit = 'haze', snow = 0, snowShade = 'sky', light = -1, seed = 'range', rough = 1 } = {}) {
  const g = S.g, side = light < 0 ? -1 : 1;
  const order = peaks.map(([px, ph, pw], i) => ({ px, ph, pw, i })).sort((a, b) => b.ph - a.ph);
  let top = base, x0 = Infinity, x1 = -Infinity;
  for (const { px, ph, pw, i } of order) {
    const R = rng(`${seed}${i}`), half = pw ?? ph * 1.5;
    const wl = half * (0.85 + R() * 0.3), wr = half * (0.85 + R() * 0.3);
    const summit = [px, base - ph];
    // a ridge from the summit to the foot, broken into teeth and shoulders
    const ridgeTo = (fx, n) => {
      const pts = [];
      for (let k = 1; k < n; k++) {
        const t = k / n, bend = Math.pow(t, 0.8);
        pts.push([lerp(px, fx, t) + (R() - 0.5) * half * 0.07, lerp(base - ph, base, bend) + (R() - 0.35) * ph * 0.1 * rough]);
      }
      pts.push([fx, base + 2]);
      return pts;
    };
    const left = ridgeTo(px - wl, 5), right = ridgeTo(px + wr, 5);
    const outline = [...left.slice().reverse(), summit, ...right];
    g.fillStyle = ink; g.fill(pathOf(outline));
    // the lit face: down the ridge on the light's side, along the foot, up the facet line
    const litRidge = side > 0 ? right : left;
    const foot = [px + side * half * (0.08 + R() * 0.1), base + 2];
    const facet = [[lerp(foot[0], px, 0.35) - side * ph * 0.05, lerp(base, base - ph, 0.35)], [lerp(foot[0], px, 0.72) + side * ph * 0.03, lerp(base, base - ph, 0.72)]];
    g.fillStyle = lit;
    g.fill(pathOf([summit, ...litRidge, foot, ...facet]));
    // Narrow shards of the opposite ink break up the two flat faces. Clip
    // them at the actual silhouette so neighbouring peaks may overlap.
    g.save(); g.clip(pathOf(outline));
    const facets = rng(seed + '-facet' + i);
    const count = 2 + Math.floor(facets() * 2);
    for (let j = 0; j < count; j++) {
      const v = 0.25 + j * 0.16 + facets() * 0.15, y = summit[1] + ph * v;
      const x = px + side * half * v * (0.25 + facets() * 0.3);
      const run = 0.085 + facets() * 0.19, shift = 0.04 * ph * facets();
      poly(g, [[x, y], [x + side * half * run, y + ph * run * 1.53], [x + side * half * 0.04, y + ph * 0.11 + shift]], ink);
      if (j === 0 || facets() < 0.38) {
        const cut = px - side * half * v * 0.42;
        poly(g, [[cut, y], [cut - side * half * 0.20, y + ph * 0.28], [cut - side * half * 0.058, y + ph * 0.119]], lit);
      }
    }
    g.restore();
    if (snow > 0) {
      const lineY = base - ph + ph * snow;
      const cut = pts => {
        const chain = [summit, ...pts];
        for (let k = 1; k < chain.length; k++) {
          if (chain[k][1] >= lineY) {
            const a = chain[k - 1], b = chain[k], t = (lineY - a[1]) / ((b[1] - a[1]) || 1);
            return [...chain.slice(1, k), [lerp(a[0], b[0], t), lineY]];
          }
        }
        return pts;
      };
      const capL = cut(left), capR = cut(right);
      const a = capL[capL.length - 1], b = capR[capR.length - 1];
      const edge = [];
      const n = 5 + Math.floor(R() * 3);
      for (let e = 1; e < n; e++) edge.push([lerp(b[0], a[0], e / n), lineY + (e % 2 ? ph * (0.05 + R() * 0.1) : -ph * (0.01 + R() * 0.03))]);
      const cap = pathOf([...capL.slice().reverse(), summit, ...capR, ...edge]);
      g.fillStyle = 'paper'; g.fill(cap);
      g.save(); g.clip(cap);
      g.fillStyle = snowShade;
      g.fill(pathOf([[px, base - ph - 4], ...facet.slice().reverse().map(([fx, fy]) => [fx, fy]), [foot[0] - side * 1e3, base], [px - side * 1e3, base - ph - 4]]));
      g.restore();
    }
    top = Math.min(top, base - ph); x0 = Math.min(x0, px - wl); x1 = Math.max(x1, px + wr);
  }
  return { x: x0, y: top, w: x1 - x0, h: base - top };
}

/** Rolling hills along `y` (their tops), filled down to `bottom`, rimmed on the light side. */
export function hills(S, { x0, x1, y, bottom, amp, ink = 'mid', lit = 'haze', seed = 'hills', waves = 3, light = -1, rimWidth } = {}) {
  const R = rng(seed), n = 48, pts = [];
  const phase = [R() * TAU, R() * TAU];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t);
    const yy = y - amp * (0.55 + 0.3 * Math.sin(t * waves * TAU * 0.5 + phase[0]) + 0.15 * Math.sin(t * waves * TAU * 1.3 + phase[1]));
    pts.push([x, yy]);
  }
  const path = pathOf([[x0, bottom], ...pts, [x1, bottom]]);
  const k = rimWidth ?? amp * 0.16;
  rim(S.g, path, ink, lit, -light * k * 0.8, k);
  return { x: x0, y: y - amp, w: x1 - x0, h: bottom - y + amp, top: pts };
}

/** A conifer: drooping tiers on a short trunk, rimmed on the light side. */
export function pine(S, { x, y, h, ink = 'near', lit = 'mid', light = -1, tiers = 5, lean = 0, seed = 'pine' } = {}) {
  const R = rng(seed), w = h * 0.36, path = new Path2D();
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const top = y - h + h * t0 * 0.82, bot = y - h * 0.12 - (h * 0.88) * (1 - (i + 1) / tiers) * 0.92;
    const half = w * (0.32 + 0.68 * ((i + 1) / tiers)) * (0.94 + R() * 0.12);
    const cx = x + lean * (1 - t0) * h * 0.04;
    path.moveTo(cx, top);
    path.quadraticCurveTo(cx + half * 0.35, lerp(top, bot, 0.55), cx + half, bot + h * 0.03);
    path.quadraticCurveTo(cx + half * 0.5, bot - h * 0.025, cx, bot + h * 0.015);
    path.quadraticCurveTo(cx - half * 0.5, bot - h * 0.025, cx - half, bot + h * 0.03);
    path.quadraticCurveTo(cx - half * 0.35, lerp(top, bot, 0.55), cx, top);
    path.closePath();
  }
  path.rect(x - h * 0.03, y - h * 0.16, h * 0.06, h * 0.16);
  rim(S.g, path, ink, lit, -light * h * 0.045, h * 0.012);
  return { x: x - w, y: y - h, w: 2 * w, h };
}

/** A band of forest: pines of mixed height along `y` over a solid foot down to `bottom`. */
export function forest(S, { x0, x1, y, bottom, h, ink = 'near', lit = 'mid', light = -1, seed = 'forest', density = 1.25 } = {}) {
  const R = rng(seed), g = S.g;
  rect(g, x0, y - h * 0.18, x1 - x0, bottom - y + h * 0.18, ink);
  const step = h * 0.36 / density;
  for (let x = x0 - step * 0.5, i = 0; x < x1 + step; x += step * (0.7 + R() * 0.6), i++) {
    const hh = h * (0.62 + R() * 0.45);
    pine(S, { x, y: y + h * 0.05 + R() * h * 0.1, h: hh, ink, lit, light, tiers: 4 + Math.floor(R() * 2), seed: `${seed}${i}` });
  }
  return { x: x0, y: y - h * 1.1, w: x1 - x0, h: bottom - y + h * 1.1 };
}

/** A broadleaf tree: a crown of lobes on a trunk, rimmed on the light side. */
export function tree(S, { x, y, h, ink = 'mid', lit = 'haze', trunk = 'near', light = -1, seed = 'tree' } = {}) {
  const R = rng(seed), g = S.g;
  const cw = h * 0.34, cy = y - h * 0.62;
  rect(g, x - h * 0.035, y - h * 0.45, h * 0.07, h * 0.45, trunk);
  const crown = new Path2D();
  const lobes = 6;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU + R() * 0.4, r = cw * (0.5 + R() * 0.18);
    const lx = x + Math.cos(a) * cw * 0.55, ly = cy + Math.sin(a) * cw * 0.5;
    crown.moveTo(lx + r, ly); crown.arc(lx, ly, r, 0, TAU);
  }
  crown.moveTo(x + cw * 0.7, cy); crown.arc(x, cy, cw * 0.7, 0, TAU);
  rim(g, crown, ink, lit, -light * h * 0.06, h * 0.04);
  return { x: x - cw * 1.2, y: y - h, w: cw * 2.4, h };
}

// ---------------------------------------------------------------- water

/**
 * A lake or sea from `y` (far shore) to `bottom`: flat `ink`, stepped bands of `band` toward the
 * far shore, and glints of paper that shimmer on twos.
 */
export function water(S, { x = 0, y, w = S.width, bottom, ink = 'far', band = 'sky', glint = 'paper', time = 0, seed = 'water', glints = 14 } = {}) {
  const g = S.g, R = rng(seed), h = bottom - y;
  rect(g, x, y, w, h, ink);
  // reflected sky near the far shore, in stripes that thin toward us
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const top = y + h * (0.02 + i * 0.075 + i * i * 0.012), th = h * 0.05 * (1 - i / 5.5);
    g.rect(x, top, w, th);
  }
  fill(g, band);
  const step = Math.floor(time * 6);
  for (let i = 0; i < glints; i++) {
    const t = R(), gy = y + h * (0.14 + 0.8 * Math.pow(R(), 1.3)), gl = S.u * (1.5 + R() * 5) * (0.5 + (gy - y) / h);
    const flick = 0.5 + 0.5 * Math.sin(step * 1.7 + i * 2.9);
    const gx = x + w * t + Math.sin(step * 0.9 + i) * S.u * 0.4;
    rect(g, gx, gy, gl * (0.45 + 0.55 * flick), Math.max(1.2 * S.scale, S.u * 0.32 * (0.6 + (gy - y) / h)), glint);
  }
  return { x, y, w, h };
}

/**
 * A reflection: `draw` mirrored about the waterline `y`, squashed, and broken into stripes that
 * thin out toward `bottom`, the way a printed lake shows its far shore.
 */
export function reflect(S, { y, bottom, squash = 0.6, stripes = 7, time = 0 }, draw) {
  const g = S.g, h = bottom - y, clip = new Path2D();
  const step = Math.floor(time * 6);
  for (let i = 0; i < stripes; i++) {
    const t0 = Math.pow(i / stripes, 1.2), t1 = Math.pow((i + 0.62 - 0.32 * (i / stripes)) / stripes, 1.2);
    const wob = Math.sin(step * 0.8 + i * 1.7) * S.u * 0.4;
    clip.rect(-1e4 + wob, y + h * t0, 3e4, Math.max(1, h * (t1 - t0)));
  }
  g.save();
  g.clip(clip);
  g.translate(0, y); g.scale(1, -squash); g.translate(0, -y);
  draw();
  g.restore();
}

// ---------------------------------------------------------------- buildings

/**
 * A gabled house seen corner-on: a front with its gable in `wall`, the side in `shade`, the roof
 * in two planes (`roof`, `roofShade`), windows in `glass`. `light` -1 puts the side on the right.
 */
export function house(S, { x, y, w, h, side, roofH, wall = 'paper', shade = 'haze', roof = 'accent', roofShade = 'near', glass = 'near', light = -1, windows = 2, door = true, balcony = false } = {}) {
  const g = S.g;
  side = side ?? w * 0.55; roofH = roofH ?? w * 0.42;
  const dir = light < 0 ? 1 : -1;               // the side wall lies away from the light
  const fx0 = x, fx1 = x + w, mid = x + w / 2;
  const sx = dir > 0 ? fx1 : fx0, sx2 = sx + dir * side, lift = side * 0.18;
  // side wall
  poly(g, [[sx, y], [sx2, y - lift], [sx2, y - h - lift], [sx, y - h]], shade);
  // front with gable
  poly(g, [[fx0, y], [fx1, y], [fx1, y - h], [mid, y - h - roofH], [fx0, y - h]], wall);
  // roof: the plane over the side wall, and the eave edge
  const eave = w * 0.08;
  poly(g, [[mid, y - h - roofH - eave * 0.3], [sx + dir * eave, y - h + eave * 0.4], [sx2 + dir * eave, y - h - lift + eave * 0.4], [mid + dir * side, y - h - roofH - lift - eave * 0.3]], roofShade);
  poly(g, [[mid, y - h - roofH - eave * 0.3], [sx + dir * eave, y - h + eave * 0.4], [sx + dir * eave * 0.2, y - h + eave * 0.8], [mid, y - h - roofH + eave * 0.5], [x + w / 2 - dir * (w / 2 + eave), y - h + eave * 0.8], [x + w / 2 - dir * (w / 2 + eave * 0.6), y - h + eave * 0.2]], roof);
  // windows on the front, a door, and side windows
  const ww = w * 0.16, wh = h * 0.24;
  for (let i = 0; i < windows; i++) {
    const wx = x + w * ((i + 1) / (windows + 1)) - ww / 2;
    rect(g, wx, y - h * 0.78, ww, wh, glass);
    if (ww > 6) {
      rect(g, wx - ww * 0.16, y - h * 0.78 + wh, ww * 1.32, wh * 0.16, roof);
      rect(g, wx + ww * 0.42, y - h * 0.78, ww * 0.14, wh, wall);
    }
  }
  rect(g, mid - ww * 0.5, y - h - roofH * 0.55, ww, roofH * 0.32, glass);
  if (door) rect(g, mid - w * 0.09, y - h * 0.36, w * 0.18, h * 0.36, glass);
  for (let i = 0; i < 2; i++) {
    const t = 0.3 + i * 0.4, px = lerp(sx, sx2, t);
    poly(g, [[px - dir * side * 0.08, y - h * 0.78 - lift * t], [px + dir * side * 0.08, y - h * 0.78 - lift * (t + 0.08)], [px + dir * side * 0.08, y - h * 0.52 - lift * (t + 0.08)], [px - dir * side * 0.08, y - h * 0.52 - lift * t]], glass);
  }
  if (balcony) {
    rect(g, x - w * 0.04, y - h * 0.5, w * 1.08, h * 0.05, roofShade);
    for (let i = 0; i <= 6; i++) rect(g, x + (w * i) / 6 - w * 0.012, y - h * 0.5, w * 0.024, h * 0.14, roofShade);
  }
  return { x: Math.min(fx0, sx2) - eave, y: y - h - roofH - lift, w: w + side + eave * 2, h: h + roofH + lift };
}

/** A church: nave with a tower and a pointed spire. */
export function church(S, { x, y, w, h, wall = 'paper', shade = 'haze', roof = 'near', light = -1 } = {}) {
  const g = S.g, dir = light < 0 ? 1 : -1;
  house(S, { x, y, w, h: h * 0.42, side: w * 0.9, roofH: w * 0.36, wall, shade, roof: shade, roofShade: roof, light, windows: 1, door: false });
  const tw = w * 0.42, tx = x - tw * 0.2;
  rect(g, tx, y - h * 0.86, tw, h * 0.86, wall);
  rect(g, dir > 0 ? tx + tw * 0.62 : tx, y - h * 0.86, tw * 0.38, h * 0.86, shade);
  poly(g, [[tx - tw * 0.08, y - h * 0.86], [tx + tw * 1.08, y - h * 0.86], [tx + tw / 2, y - h * 1.45]], roof);
  rect(g, tx + tw * 0.32, y - h * 0.74, tw * 0.36, tw * 0.36, roof);
  circle(g, tx + tw / 2, y - h * 0.74 + tw * 0.18, tw * 0.12, wall);
  return { x: tx - tw * 0.1, y: y - h * 1.45, w: w * 1.9 + tw, h: h * 1.45 };
}

/**
 * A stone viaduct on `y` (rail level) between x0 and x1, `h` tall, with `arches` openings that
 * show what lies behind. `shade` prints the piers' shadow side.
 */
export function viaduct(S, { x0, x1, y, h, arches = 5, ink = 'haze', shade = 'far', deck = 'near', light = -1 } = {}) {
  const g = S.g, span = (x1 - x0) / arches, pier = span * 0.2, dir = light < 0 ? 1 : -1;
  const body = new Path2D();
  body.rect(x0, y, x1 - x0, h);
  for (let i = 0; i < arches; i++) {
    const ax = x0 + span * i + pier / 2, aw = span - pier, top = y + h * 0.22;
    body.moveTo(ax, y + h + 2);
    body.lineTo(ax, top + aw / 2);
    body.arc(ax + aw / 2, top + aw / 2, aw / 2, Math.PI, 0);
    body.lineTo(ax + aw, y + h + 2);
    body.closePath();
  }
  g.fillStyle = ink; g.fill(body, 'evenodd');
  // shadow side of each pier and under the deck
  g.save(); g.clip(body, 'evenodd');
  for (let i = 0; i <= arches; i++) {
    const px = x0 + span * i + (dir > 0 ? pier * 0.1 : -pier * 0.55);
    rect(g, px, y + h * 0.18, pier * 0.45, h, shade);
  }
  rect(g, x0, y, x1 - x0, h * 0.1, shade);
  g.restore();
  rect(g, x0 - span * 0.05, y - h * 0.045, x1 - x0 + span * 0.1, h * 0.06, deck);
  return { x: x0, y, w: x1 - x0, h };
}

/**
 * A regional train of `cars` cars from x (its nose, heading right if `dir` 1) on rails at y:
 * a rounded nose, a window band of paper with dark frames, a stripe and a pantograph.
 */
export function train(S, { x, y, len, h, cars = 3, dir = 1, body = 'accent', stripe = 'paper', glass = 'near', roof = 'near' } = {}) {
  const g = S.g, gap = h * 0.08, carLen = (len - gap * (cars - 1)) / cars;
  for (let c = 0; c < cars; c++) {
    const end = x - dir * c * (carLen + gap);          // the leading end of this car
    const back = end - dir * carLen;
    const left = Math.min(end, back), right = Math.max(end, back);
    const nose = c === 0;
    g.beginPath();
    if (nose && dir > 0) {
      g.moveTo(left, y); g.lineTo(right - h * 0.5, y); g.quadraticCurveTo(right + h * 0.05, y, right, y - h * 0.45);
      g.quadraticCurveTo(right - h * 0.1, y - h, right - h * 0.75, y - h); g.lineTo(left, y - h);
    } else if (nose) {
      g.moveTo(right, y); g.lineTo(left + h * 0.5, y); g.quadraticCurveTo(left - h * 0.05, y, left, y - h * 0.45);
      g.quadraticCurveTo(left + h * 0.1, y - h, left + h * 0.75, y - h); g.lineTo(right, y - h);
    } else {
      g.roundRect(left, y - h, right - left, h, h * 0.08);
    }
    g.closePath(); fill(g, body);
    rect(g, left + (nose && dir < 0 ? h * 0.3 : 0), y - h * 0.3, right - left - (nose ? h * 0.3 : 0), h * 0.08, stripe);
    const winY = y - h * 0.78, winH = h * 0.3, n = Math.max(3, Math.round((right - left) / (h * 0.62)));
    const usable = right - left - (nose ? h * 0.8 : h * 0.3), start = left + (nose && dir < 0 ? h * 0.8 : h * 0.15);
    rect(g, start, winY, usable, winH, stripe);
    for (let i = 0; i <= n; i++) rect(g, start + (usable * i) / n - h * 0.035, winY, h * 0.07, winH, glass);
    if (nose) {
      const fx = dir > 0 ? right - h * 0.42 : left + h * 0.1;
      poly(g, [[fx, winY], [fx + h * 0.32, winY], [fx + h * 0.32 * (dir > 0 ? 1.05 : 0.9), winY + winH]].map(([px, py], k) => k === 2 ? [dir > 0 ? fx + h * 0.36 : fx, py] : [px, py]).concat([[dir > 0 ? fx : fx + h * 0.05, winY + winH]]), glass);
    }
    rect(g, left + h * 0.1, y - h * 1.06, right - left - h * 0.2, h * 0.07, roof);
    if (c === 0) {
      const px = (left + right) / 2;
      line(g, [[px - h * 0.3, y - h * 1.05], [px, y - h * 1.45], [px + h * 0.35, y - h * 1.22]], Math.max(1.2, h * 0.045), roof, 'butt');
    }
  }
  return { x: Math.min(x, x - dir * len), y: y - h * 1.45, w: len, h: h * 1.45 };
}

/** A sailing boat: hull, mast, two sails; its sails lit on one side. */
export function boat(S, { x, y, size, hull = 'near', sail = 'paper', sailShade = 'haze', mast = 'near', tilt = 0 } = {}) {
  const g = S.g, s = size;
  g.save(); g.translate(x, y); g.rotate(tilt);
  poly(g, [[-s * 0.55, -s * 0.12], [s * 0.6, -s * 0.12], [s * 0.42, s * 0.08], [-s * 0.4, s * 0.08]], hull);
  line(g, [[0, -s * 0.12], [0, -s * 1.15]], s * 0.035, mast, 'butt');
  poly(g, [[s * 0.03, -s * 1.1], [s * 0.03, -s * 0.2], [s * 0.5, -s * 0.2]], sail);
  poly(g, [[-s * 0.03, -s * 0.98], [-s * 0.03, -s * 0.2], [-s * 0.42, -s * 0.2]], sailShade);
  g.restore();
  return { x: x - s * 0.6, y: y - s * 1.15, w: s * 1.2, h: s * 1.25 };
}

/** Steam or smoke: a column of puffs that grow and drift as they rise (on twos). */
export function puffs(S, { x, y, size, time = 0, ink = 'paper', shade = 'haze', n = 5, wind = 1 } = {}) {
  const g = S.g, t = Math.floor(time * 12) / 12;
  for (let i = n - 1; i >= 0; i--) {
    const k = ((t * 0.5 + i / n) % 1);
    const px = x + wind * k * size * 3.2 + Math.sin(i * 2.1 + t) * size * 0.15, py = y - k * size * 3.4;
    const r = size * (0.35 + k * 0.75);
    circle(g, px + size * 0.08, py + size * 0.1, r, shade);
    circle(g, px, py, r, ink);
  }
  return { x: x - size, y: y - size * 4.2, w: size * 4.5, h: size * 4.5 };
}

// ---------------------------------------------------------------- people

/**
 * A figure in two inks: `ink` body, `lit` rim on the light side, `cloth` for the jacket,
 * `pack` (ink name or null) for a backpack. Poses: walk, stand, point, wave, sit, row.
 * `phase` 0..1 drives the walk; `facing` 1 = right, -1 = left. Stands on (x, y), `h` tall.
 */
export function person(S, { x, y, h, pose = 'walk', phase = 0, facing = 1, ink = 'near', lit = 'haze', cloth = null, pack = null, hat = false, stick = false } = {}) {
  const g = S.g, f = facing, u = h / 10;
  const hip = [x, y - u * 4.6], neck = [x + f * u * 0.35, y - u * 8.1], head = [x + f * u * 0.5, y - u * 9.15];
  const swing = Math.sin(phase * TAU);
  const parts = new Path2D(), coat = new Path2D();
  const limb = (path, pts, w0, w1) => {
    // a tapered limb through 3 points
    const [a, b, c] = pts;
    const n1 = norm(a, b), n2 = norm(b, c);
    path.moveTo(a[0] + n1[0] * w0, a[1] + n1[1] * w0);
    path.lineTo(b[0] + n1[0] * (w0 + w1) / 2, b[1] + n1[1] * (w0 + w1) / 2);
    path.lineTo(c[0] + n2[0] * w1, c[1] + n2[1] * w1);
    path.lineTo(c[0] - n2[0] * w1, c[1] - n2[1] * w1);
    path.lineTo(b[0] - n1[0] * (w0 + w1) / 2, b[1] - n1[1] * (w0 + w1) / 2);
    path.lineTo(a[0] - n1[0] * w0, a[1] - n1[1] * w0);
    path.closePath();
    path.moveTo(c[0] + w1, c[1]); path.arc(c[0], c[1], w1, 0, TAU);
  };
  // legs
  const legs = [];
  if (pose === 'sit' || pose === 'row') {
    legs.push([hip, [x + f * u * 2.6, y - u * 4.3], [x + f * u * 2.9, y - u * 1.4]], [hip, [x + f * u * 2.3, y - u * 4.1], [x + f * u * 2.4, y - u * 1.3]]);
  } else {
    const stride = pose === 'walk' ? swing * u * 1.9 : u * 0.5;
    for (const s of [1, -1]) {
      const foot = [x + f * stride * s, y - u * 0.3];
      const knee = reach(hip, foot, u * 2.2, u * 2.2, f * (pose === 'walk' ? 1 : -0.2))[0];
      legs.push([hip, knee, foot]);
    }
  }
  legs.forEach(l => limb(parts, l, u * 0.55, u * 0.42));
  // feet
  legs.forEach(([, , foot]) => { parts.moveTo(foot[0], foot[1]); parts.ellipse(foot[0] + f * u * 0.4, foot[1] + u * 0.15, u * 0.75, u * 0.35, 0, 0, TAU); });
  // torso (a coat when `cloth` is given)
  const torso = new Path2D();
  torso.moveTo(hip[0] - u * 1.05, hip[1] + u * 0.5);
  torso.lineTo(hip[0] + u * 1.05, hip[1] + u * 0.5);
  torso.lineTo(neck[0] + f * u * 0.35 + u * 0.95, neck[1] + u * 0.35);
  torso.quadraticCurveTo(neck[0], neck[1] - u * 0.45, neck[0] - u * 1.1, neck[1] + u * 0.4);
  torso.closePath();
  // arms
  const shoulder = [neck[0] - f * u * 0.2, neck[1] + u * 0.6];
  let hand;
  if (pose === 'point') hand = [shoulder[0] + f * u * 4, shoulder[1] - u * 1.2];
  else if (pose === 'wave') hand = [shoulder[0] + f * u * 1.4, shoulder[1] - u * 3 - Math.sin(phase * TAU * 2) * u * 0.4];
  else if (pose === 'row') hand = [shoulder[0] + f * u * (2.6 + swing * 0.8), shoulder[1] + u * 1.6];
  else if (pose === 'sit') hand = [shoulder[0] + f * u * 1.8, shoulder[1] + u * 2.3];
  else hand = [shoulder[0] - f * swing * u * 1.7, shoulder[1] + u * 3.3];
  const elbow = reach(shoulder, hand, u * 1.8, u * 1.8, -f)[0];
  const back = [shoulder[0] + f * swing * u * 1.5, shoulder[1] + u * 3.3];
  const elbow2 = reach(shoulder, back, u * 1.8, u * 1.8, -f)[0];
  limb(parts, [shoulder, elbow2, back], u * 0.42, u * 0.32);
  limb(parts, [shoulder, elbow, hand], u * 0.42, u * 0.32);
  // head and neck
  parts.moveTo(head[0] + u * 0.95, head[1]); parts.arc(head[0], head[1], u * 0.95, 0, TAU);
  parts.rect(neck[0] - u * 0.3, neck[1] - u * 0.6, u * 0.6, u * 0.8);
  const all = new Path2D();
  all.addPath(parts); all.addPath(torso);
  if (pack) { all.roundRect(neck[0] - f * u * 2.4 - (f < 0 ? -u * 0.2 : u * 0.2), neck[1] + u * 0.3, f * u * 1.7, u * 3.4, u * 0.5); }
  rim(g, all, ink, lit, -f * u * 0.3, u * 0.16);
  if (cloth) {
    g.save(); g.clip(torso); g.translate(-f * u * 0.3, u * 0.16); g.fillStyle = cloth; g.fill(torso); g.restore();
  }
  if (pack) {
    const p = new Path2D();
    p.roundRect(neck[0] - f * u * 2.4 - (f < 0 ? -u * 0.2 : u * 0.2), neck[1] + u * 0.3, f * u * 1.7, u * 3.4, u * 0.5);
    g.save(); g.clip(p); g.translate(-f * u * 0.3, u * 0.16); g.fillStyle = pack; g.fill(p); g.restore();
  }
  if (hat) {
    poly(g, [[head[0] - u * 1.5, head[1] - u * 0.35], [head[0] + u * 1.5, head[1] - u * 0.35], [head[0] + u * 0.8, head[1] - u * 0.75], [head[0] + u * 0.6, head[1] - u * 1.6], [head[0] - u * 0.6, head[1] - u * 1.6], [head[0] - u * 0.8, head[1] - u * 0.75]], hat === true ? ink : hat);
  }
  if (stick) line(g, [[hand[0], hand[1]], [hand[0] + f * u * 1.2, y]], u * 0.22, ink, 'round');
  return { x: x - u * 3, y: y - h, w: u * 6, h };
}
const norm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };

// ---------------------------------------------------------------- information

/** A dashed route through `pts` (a smooth path), stamped dash by dash up to `progress` 0..1. */
export function route(S, pts, { progress = 1, ink = 'accent', width, dash, gap } = {}) {
  const g = S.g, u = S.u;
  width = width ?? u * 0.75; dash = dash ?? u * 2.2; gap = gap ?? u * 1.3;
  // sample the smooth path
  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 20; k++) {
      const t = k / 20, t2 = t * t, t3 = t2 * t;
      samples.push([0, 1].map(c => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  samples.push(pts[pts.length - 1]);
  const lengths = [0];
  for (let i = 1; i < samples.length; i++) lengths.push(lengths[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const at = d => {
    let i = lengths.findIndex(l => l >= d); if (i <= 0) return samples[Math.max(0, i)];
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [lerp(samples[i - 1][0], samples[i][0], t), lerp(samples[i - 1][1], samples[i][1], t)];
  };
  const shown = total * Math.max(0, Math.min(1, progress));
  g.lineWidth = width; g.lineCap = 'butt'; g.strokeStyle = ink;
  for (let d = 0; d + dash <= shown + 1e-6; d += dash + gap) {
    g.beginPath();
    const a = at(d), b = at(d + dash * 0.5), c = at(d + dash);
    g.moveTo(a[0], a[1]); g.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    g.stroke();
  }
  const nearest = p => {
    let best = 0, bd = Infinity;
    samples.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = lengths[i]; } });
    return best;
  };
  return { at, total, shown, nearest };
}

/** A stop on a route: a disc of `ink` with a paper ring and a dot of `core`. */
export function pin(S, { x, y, r, ink = 'near', ring = 'paper', core = 'accent' } = {}) {
  const g = S.g;
  circle(g, x, y, r * 1.32, ring);
  circle(g, x, y, r, ink);
  circle(g, x, y, r * 0.42, core);
  return { x: x - r * 1.32, y: y - r * 1.32, w: r * 2.64, h: r * 2.64 };
}

/**
 * A slab for a chart: a bar with its top and its side face drawn in another ink, standing on y.
 * `depth` is the side face's width.
 */
export function slab(S, { x, y, w, h, depth, face = 'mid', side = 'near', top = 'haze' } = {}) {
  const g = S.g, d = depth ?? w * 0.32, lift = d * 0.55;
  poly(g, [[x + w, y], [x + w + d, y - lift], [x + w + d, y - h - lift], [x + w, y - h]], side);
  poly(g, [[x, y - h], [x + w, y - h], [x + w + d, y - h - lift], [x + d, y - h - lift]], top);
  rect(g, x, y - h, w, h, face);
  return { x, y: y - h - lift, w: w + d, h: h + lift };
}

/** Registration marks for the sheet's margin: a ring and a cross, in `ink`. */
export function regMark(S, { x, y, r, ink = 'near' } = {}) {
  const g = S.g;
  g.lineWidth = Math.max(1, r * 0.14); g.strokeStyle = ink;
  g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); g.stroke();
  line(g, [[x - r, y], [x + r, y]], Math.max(1, r * 0.12), ink, 'butt');
  line(g, [[x, y - r], [x, y + r]], Math.max(1, r * 0.12), ink, 'butt');
  return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
}

/** A strip of the six inks as printed swatches: the press check every printer leaves in the margin. */
export function swatches(S, { x, y, size, inks = ['sky', 'haze', 'far', 'mid', 'accent', 'near'], vertical = false } = {}) {
  inks.forEach((name, i) => rect(S.g, x + (vertical ? 0 : i * size * 1.25), y + (vertical ? i * size * 1.25 : 0), size, size, name));
  return { x, y, w: vertical ? size : size * 1.25 * inks.length, h: vertical ? size * 1.25 * inks.length : size };
}

// ---------------------------------------------------------------- town and travel

/**
 * A town house seen straight on: a wall with rows of windows, a gable, stepped gable or flat
 * cornice, a door, a narrow strip of its side in `shade`, and an optional shop awning striped in
 * `awning`. `lit` paints the windows as lit glass (night) instead of `glass`.
 */
export function townhouse(S, { x, y, w, h, wall = 'paper', shade = 'haze', roof = 'near', glass = 'near', lit = null, roofType = 'gable', floors = 3, cols = 3, awning = null, light = -1 } = {}) {
  const g = S.g, dir = light < 0 ? 1 : -1;
  rect(g, x, y - h, w, h, wall);
  rect(g, dir > 0 ? x + w - w * 0.07 : x, y - h, w * 0.07, h, shade);
  const rh = w * 0.42;
  if (roofType === 'gable') poly(g, [[x - w * 0.05, y - h], [x + w * 1.05, y - h], [x + w / 2, y - h - rh]], roof);
  else if (roofType === 'step') {
    const pts = [[x, y - h]];
    for (let k = 0; k < 4; k++) { const sx = x + (w / 2) * (k / 4), sy = y - h - (rh * 1.1 * k) / 4; pts.push([sx, sy - rh * 0.28], [sx + w / 8, sy - rh * 0.28]); }
    pts.push([x + w / 2 - w * 0.06, y - h - rh * 1.25], [x + w / 2 + w * 0.06, y - h - rh * 1.25]);
    for (let k = 3; k >= 0; k--) { const sx = x + w - (w / 2) * (k / 4), sy = y - h - (rh * 1.1 * k) / 4; pts.push([sx - w / 8, sy - rh * 0.28], [sx, sy - rh * 0.28]); }
    pts.push([x + w, y - h]);
    poly(g, pts, wall);
    rect(g, x + w / 2 - w * 0.08, y - h - rh * 0.75, w * 0.16, rh * 0.32, lit || glass);
  } else rect(g, x - w * 0.03, y - h - w * 0.06, w * 1.06, w * 0.08, roof);
  // the ground floor keeps a person's scale however tall and narrow the house is drawn
  const top = y - h + h * 0.08, ground = Math.min(h * (awning ? 0.3 : 0.24), w * (awning ? 0.5 : 0.42)), rowH = (h - ground - h * 0.08) / floors;
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + w * ((c + 0.5) / cols), ww = (w / cols) * 0.46, wy = top + rowH * f + rowH * 0.18;
      rect(g, cx - ww / 2, wy, ww, rowH * 0.58, lit || glass);
      rect(g, cx - ww / 2 - ww * 0.12, wy + rowH * 0.58, ww * 1.24, rowH * 0.06, shade);
    }
  }
  rect(g, x + w * 0.38, y - ground * 0.8, w * 0.24, ground * 0.8, lit ? 'near' : glass);
  if (awning) {
    const ay = y - ground, n = 6;
    rect(g, x - w * 0.02, ay - h * 0.01, w * 1.04, ground * 0.22, awning);
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const ax = x - w * 0.02 + (w * 1.04 * k) / n;
      g.moveTo(ax, ay + ground * 0.2);
      g.arc(ax + (w * 1.04) / n / 2, ay + ground * 0.2, (w * 1.04) / n / 2, 0, Math.PI);
    }
    fill(g, awning);
    if (lit) rect(g, x + w * 0.08, y - ground * 0.62, w * 0.22, ground * 0.5, lit);
  }
  return { x, y: y - h - rh * 1.2, w, h: h + rh * 1.2 };
}

/** A street lamp: post, arm and lantern; `glow` (an ink) prints rings of light around it. */
export function lamp(S, { x, y, h, ink = 'near', glow = null, lantern = 'paper' } = {}) {
  const g = S.g, u = h / 10;
  if (glow) circle(g, x, y - h + u * 0.8, u * 2.8, glow);
  rect(g, x - u * 0.18, y - h, u * 0.36, h, ink);
  rect(g, x - u * 0.45, y - u * 1.2, u * 0.9, u * 1.2, ink);
  poly(g, [[x - u * 0.75, y - h + u * 0.2], [x + u * 0.75, y - h + u * 0.2], [x + u * 0.5, y - h + u * 1.6], [x - u * 0.5, y - h + u * 1.6]], glow ? lantern : ink);
  poly(g, [[x - u * 0.9, y - h + u * 0.25], [x + u * 0.9, y - h + u * 0.25], [x, y - h - u * 0.6]], ink);
  return { x: x - u * 3, y: y - h - u * 3, w: u * 6, h: h + u * 3 };
}

/** A poplar: a tall narrow crown on a short trunk, rimmed on the light side. */
export function poplar(S, { x, y, h, ink = 'mid', lit = 'haze', trunk = 'near', light = -1 } = {}) {
  const g = S.g;
  rect(g, x - h * 0.02, y - h * 0.16, h * 0.04, h * 0.16, trunk);
  const crown = new Path2D();
  crown.ellipse(x, y - h * 0.56, h * 0.12, h * 0.44, 0, 0, TAU);
  rim(g, crown, ink, lit, -light * h * 0.035, h * 0.02);
  return { x: x - h * 0.13, y: y - h, w: h * 0.26, h };
}

/**
 * Fields in perspective between y0 (far, the horizon) and y1 (near): a patchwork of `inks` in
 * rows that widen toward us, divided by lines that run to a vanishing point above `vx`; some
 * fields ploughed in stripes of `furrow`, some lanes of `lane` between them.
 */
export function fields(S, { x0, x1, y0, y1, vx, inks = ['haze', 'mid'], furrow = 'far', lane = 'paper', rows = 6, cols = 7, seed = 'fields', plough = 0.38 } = {}) {
  const g = S.g, R = rng(seed), h = y1 - y0, w = x1 - x0;
  vx = vx ?? (x0 + x1) / 2;
  const vy = y0 - h * 0.9;
  const at = (xb, y) => vx + (xb - vx) * (y - vy) / (y1 - vy);
  const rowY = r => y0 + h * Math.pow(r / rows, 1.65);
  const bases = Array.from({ length: cols + 1 }, (_, c) => x0 - w * 0.9 + (w * 2.8 * c) / cols + (c && c < cols ? (R() - 0.5) * w * 0.18 : 0));
  for (let r = 0; r < rows; r++) {
    const ya = rowY(r), yb = rowY(r + 1) + 1;
    for (let c = 0; c < cols; c++) {
      const quad = [[at(bases[c], ya), ya], [at(bases[c + 1], ya), ya], [at(bases[c + 1], yb), yb], [at(bases[c], yb), yb]];
      const k = Math.floor(R() * inks.length);
      poly(g, quad, inks[k]);
      if (furrow && R() < plough) {
        // ploughed: stripes running toward the vanishing point
        g.save(); g.clip(pathOf(quad));
        const n = 5 + Math.floor(R() * 4);
        for (let i = 0; i < n; i++) {
          const xb = bases[c] + ((bases[c + 1] - bases[c]) * (i + 0.5)) / n;
          line(g, [[at(xb, ya), ya], [at(xb, yb), yb]], Math.max(1, (yb - y0) / h * S.u * 0.55), furrow, 'butt');
        }
        g.restore();
      }
    }
    if (lane && r > 0 && R() < 0.5) rect(g, x0 - w, ya - S.u * 0.12 * (ya - y0) / h, w * 3, Math.max(1, S.u * 0.3 * (ya - y0) / h), lane);
  }
  if (lane) {
    for (let c = 1; c < cols; c++) {
      if (R() < 0.45) continue;
      const lw = S.u * 0.35;
      poly(g, [[at(bases[c], y0), y0], [at(bases[c], y0) + 1, y0], [at(bases[c], y1) + lw, y1], [at(bases[c], y1) - lw, y1]], lane);
    }
  }
  return { x: x0, y: y0, w, h, at, vy };
}

/** A road along `pts` (polyline), `width` wide, with a dashed centre line of `mark`. */
export function road(S, pts, { width, ink = 'near', mark = 'paper' } = {}) {
  const g = S.g;
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke();
  if (mark) {
    g.setLineDash([width * 0.9, width * 0.9]);
    g.lineWidth = Math.max(1, width * 0.1); g.strokeStyle = mark; g.stroke();
    g.setLineDash([]);
  }
  return { x: Math.min(...pts.map(p => p[0])), y: Math.min(...pts.map(p => p[1])), w: 1, h: 1 };
}

/** A coach: a rounded body, a band of windows, wheels; heading right when `dir` is 1. */
export function bus(S, { x, y, len, h, dir = 1, body = 'haze', stripe = 'accent', glass = 'near', wheel = 'near' } = {}) {
  const g = S.g, left = dir > 0 ? x - len : x, wr = h * 0.17;
  g.beginPath(); g.roundRect(left, y - h, len, h * 0.86, [h * 0.3, h * 0.3, h * 0.08, h * 0.08]); fill(g, body);
  rect(g, left, y - h * 0.38, len, h * 0.12, stripe);
  rect(g, left + len * 0.06, y - h * 0.78, len * 0.88, h * 0.28, glass);
  for (let i = 1; i < 6; i++) rect(g, left + len * 0.06 + (len * 0.88 * i) / 6 - h * 0.025, y - h * 0.78, h * 0.05, h * 0.28, body);
  for (const t of [0.2, 0.8]) { circle(g, left + len * t, y - wr * 0.6, wr, wheel); circle(g, left + len * t, y - wr * 0.6, wr * 0.4, 'paper'); }
  return { x: left, y: y - h, w: len, h };
}

/** A jetty: a deck of planks on posts standing in the water. */
export function jetty(S, { x0, x1, y, h, ink = 'near', deck = 'haze', posts = 6 } = {}) {
  const g = S.g;
  for (let i = 0; i <= posts; i++) rect(g, lerp(x0, x1, i / posts) - h * 0.12, y, h * 0.24, h * 1.2, ink);
  rect(g, x0, y - h * 0.3, x1 - x0, h * 0.42, deck);
  rect(g, x0, y + h * 0.08, x1 - x0, h * 0.12, ink);
  return { x: x0, y: y - h * 0.3, w: x1 - x0, h: h * 1.5 };
}

/** A rowing boat with its rower, stroking on twos. */
export function rowboat(S, { x, y, size, hull = 'accent', inside = 'haze', ink = 'near', lit = 'haze', time = 0, facing = -1 } = {}) {
  const g = S.g, s = size, phase = (Math.floor(time * 12) / 12) * 0.45;
  person(S, { x: x + facing * s * 0.05, y: y - s * 0.1, h: s * 0.9, pose: 'row', phase, facing, ink, lit });
  g.beginPath();
  g.moveTo(x - s * 0.7, y - s * 0.16);
  g.quadraticCurveTo(x, y - s * 0.1, x + s * 0.7, y - s * 0.2);
  g.quadraticCurveTo(x + s * 0.5, y + s * 0.12, x, y + s * 0.12);
  g.quadraticCurveTo(x - s * 0.5, y + s * 0.12, x - s * 0.7, y - s * 0.16);
  fill(g, hull);
  rect(g, x - s * 0.55, y - s * 0.17, s * 1.1, s * 0.05, inside);
  const oar = Math.sin(phase * TAU) * s * 0.25;
  line(g, [[x + facing * s * 0.3, y - s * 0.3], [x - facing * s * 0.1 + oar, y + s * 0.22]], s * 0.04, ink);
  return { x: x - s * 0.7, y: y - s, w: s * 1.4, h: s * 1.15 };
}

/** A lake steamer: hull, deck house with windows, a funnel with smoke, a paddle box. */
export function steamer(S, { x, y, len, h, dir = 1, hull = 'near', house: deckHouse = 'paper', glass = 'near', funnel = 'accent', smoke = 'paper', time = 0 } = {}) {
  const g = S.g, left = x - len / 2;
  g.beginPath();
  g.moveTo(left, y - h * 0.45); g.lineTo(left + len, y - h * 0.45);
  g.lineTo(left + len - (dir > 0 ? -h * 0.1 : h * 0.5), y); g.lineTo(left + (dir > 0 ? h * 0.5 : -h * 0.1), y);
  g.closePath(); fill(g, hull);
  rect(g, left + len * 0.02, y - h * 0.52, len * 0.96, h * 0.1, 'paper');
  rect(g, left + len * 0.18, y - h * 0.95, len * 0.62, h * 0.45, deckHouse);
  for (let i = 0; i < 9; i++) rect(g, left + len * 0.21 + (len * 0.56 * i) / 9, y - h * 0.86, len * 0.035, h * 0.18, glass);
  rect(g, left + len * 0.14, y - h * 1.0, len * 0.7, h * 0.06, hull);
  const fx = left + len * (dir > 0 ? 0.46 : 0.5);
  puffs(S, { x: fx + h * 0.15, y: y - h * 1.75, size: h * 0.32, time, ink: smoke, shade: 'sky', n: 5, wind: -dir });
  rect(g, fx, y - h * 1.75, h * 0.3, h * 0.78, funnel);
  rect(g, fx, y - h * 1.75, h * 0.3, h * 0.12, hull);
  g.beginPath(); g.arc(left + len * 0.5, y - h * 0.45, h * 0.42, Math.PI, 0); fill(g, deckHouse);
  rect(g, left + len * 0.5 - h * 0.42, y - h * 0.5, h * 0.84, h * 0.06, hull);
  return { x: left, y: y - h * 1.9, w: len, h: h * 1.9 };
}

/** A park bench. */
export function bench(S, { x, y, w, ink = 'near', seat = 'accent' } = {}) {
  const g = S.g, h = w * 0.42;
  rect(g, x, y - h * 0.62, w, h * 0.14, seat);
  rect(g, x, y - h, w, h * 0.12, seat);
  rect(g, x, y - h * 0.82, w, h * 0.12, seat);
  for (const t of [0.08, 0.86]) rect(g, x + w * t, y - h, w * 0.06, h, ink);
  return { x, y: y - h, w, h };
}

/** A signpost with boards pointing left and right. */
export function signpost(S, { x, y, h, ink = 'near', boards = ['accent', 'paper'] } = {}) {
  const g = S.g, u = h / 10;
  rect(g, x - u * 0.3, y - h, u * 0.6, h, ink);
  boards.forEach((b, i) => {
    const by = y - h + u * (0.8 + i * 2.2), d = i % 2 ? -1 : 1;
    poly(g, [[x, by], [x + d * u * 4.2, by], [x + d * u * 5, by + u * 0.8], [x + d * u * 4.2, by + u * 1.6], [x, by + u * 1.6]], b);
  });
  return { x: x - u * 5, y: y - h, w: u * 10, h };
}

/** Stars: specks of paper on a night sky, a few twinkling on twos. */
export function stars(S, { x, y, w, h, n = 40, seed = 'stars', time = 0, ink = 'paper' } = {}) {
  const g = S.g, R = rng(seed), step = Math.floor(time * 8);
  for (let i = 0; i < n; i++) {
    const sx = x + R() * w, sy = y + Math.pow(R(), 1.4) * h, big = R() < 0.18;
    const tw = 0.6 + 0.4 * Math.sin(step * 1.3 + i * 2.7);
    const r = S.u * (big ? 0.32 : 0.16) * (big ? tw : 1);
    if (big) poly(g, [[sx, sy - r * 2.2], [sx + r * 0.5, sy - r * 0.5], [sx + r * 2.2, sy], [sx + r * 0.5, sy + r * 0.5], [sx, sy + r * 2.2], [sx - r * 0.5, sy + r * 0.5], [sx - r * 2.2, sy], [sx - r * 0.5, sy - r * 0.5]], ink);
    else circle(g, sx, sy, r, ink);
  }
  return { x, y, w, h };
}

/** A crescent moon of paper on a sky of `skyInk`. */
export function moon(S, { x, y, r, ink = 'paper', skyInk = 'sky' } = {}) {
  circle(S.g, x, y, r, ink);
  circle(S.g, x + r * 0.42, y - r * 0.22, r * 0.86, skyInk);
  return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
}

// ---------------------------------------------------------------- the sheet

/**
 * The poster's layout for a frame: a paper border `m`, the art box inside it, and an information
 * band of `band` vmin at the foot of the art (0 = none). Sizes follow the format.
 */
export function sheetFrame(S, { border, band = 0 } = {}) {
  const { width: w, height: h, u } = S;
  const wide = w > h * 1.2, tall = h > w * 1.2;
  const m = (border ?? (wide ? 2.4 : 2.8)) * u;
  const art = { x: m, y: m, w: w - 2 * m, h: h - 2 * m };
  const bh = band * u;
  return { w, h, u, wide, tall, m, art, band: bh ? { x: art.x, y: art.y + art.h - bh, w: art.w, h: bh } : null };
}

/** Knocks the paper border back out around the art box, after drawing. */
export function border(S, art) {
  const g = S.g, { width: w, height: h } = S;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  rect(g, 0, 0, w, art.y, 'paper');
  rect(g, 0, art.y + art.h, w, h - art.y - art.h, 'paper');
  rect(g, 0, 0, art.x, h, 'paper');
  rect(g, art.x + art.w, 0, w - art.x - art.w, h, 'paper');
  g.restore();
}
