/**
 * ukiyoe motifs: what the blocks are cut into. Every motif adds its shapes to a frame's plates
 * (`plates()` in woodblock.js): colour areas with `pl.add(colour, path, opts)`, carved lines to
 * `pl.key`, white pigment to `pl.white`. Sizes are frame pixels; most motifs take a height or
 * size and a seed, and those that move take `time`. Closed shapes are clockwise (a hole is
 * counter-clockwise) because a block is filled nonzero.
 */
import { random } from '/runtime/scene.js';
import { spline, shape, carve, lcg, lerp, clamp, PAL, sway } from './woodblock.js';

const TAU = Math.PI * 2;

const reversed = pts => pts.slice().reverse();
/** A polygon (no smoothing) added to Path2D p, turned clockwise (use `hole` for a cut-out). */
export function poly(p, pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) pts = pts.slice().reverse();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}
/** A polygon added to Path2D p counter-clockwise: a hole in a clockwise shape filled nonzero. */
export function hole(p, pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const q = area > 0 ? pts.slice().reverse() : pts;
  p.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) p.lineTo(q[i][0], q[i][1]);
  p.closePath();
  return p;
}
/** An ellipse added to Path2D p, clockwise. */
export function oval(p, x, y, rx, ry, rot = 0) { p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; }
/** A rectangle added to Path2D p, clockwise. */
export function box(p, x, y, w, h) { p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h); p.lineTo(x, y + h); p.closePath(); return p; }
/** The outline of a rectangle as a carved line. */
export function boxLine(p, x, y, w, h, lw, seed = 'box') { return carve(p, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw, { closed: true, smooth: false, jitter: 0.12, seed }); }
/** A straight carved line from (x0, y0) to (x1, y1), tapered. */
export function stroke(p, x0, y0, x1, y1, w, { taper = [0.2, 0.2], seed = 's' } = {}) {
  return carve(p, [[x0, y0], [lerp(x0, x1, 0.5), lerp(y0, y1, 0.5)], [x1, y1]], w, { taper, seed, smooth: false });
}

// ---------------------------------------------------------------- land and water

/**
 * A line of hills or mountains from x0 to x1 at base `y`: `peaks` summits up to `h` high with
 * slopes that sweep down concave, as a carver cuts them. Returns {pts, y(x)}.
 */
export function ridgeLine({ x0, x1, y, h, peaks = 3, seed = 'ridge', sharp = 1.35, step = 8, peakAt = null, rough = 0 }) {
  const rnd = lcg(`${seed}-ridge`);
  const span = x1 - x0;
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const P = [];
  for (let i = 0; i < peaks; i++) {
    const px = peakAt ? x0 + peakAt[i] * span : x0 + span * ((i + 0.5) / peaks + (rnd() - 0.5) * 0.5 / peaks);
    P.push({ x: px, h: h * (i === 0 && peakAt ? 1 : 0.55 + rnd() * 0.45), w: (span / peaks) * (0.75 + rnd() * 0.6) });
  }
  const yOf = x => {
    let best = 0;
    for (const q of P) {
      const t = Math.abs(x - q.x) / q.w;
      if (t < 1) {
        const f = Math.pow(1 - t, sharp) * (1 - 0.1 * Math.exp(-Math.pow(t / 0.08, 2)));
        best = Math.max(best, q.h * f);
      }
    }
    if (rough > 0 && best > 0) {
      // crags along the ridge, stronger the higher it stands
      const s = (x - x0) / span;
      const b = 0.5 * (0.5 + 0.5 * Math.sin(s * 140 + ph[0])) + 0.3 * (0.5 + 0.5 * Math.sin(s * 310 + ph[1])) + 0.2 * Math.abs(Math.sin(s * 590 + ph[2]));
      best -= rough * h * b * Math.pow(best / h, 0.7) * 0.5;
    }
    return y - best;
  };
  const pts = [];
  for (let x = x0; x <= x1 + step; x += step) pts.push([Math.min(x, x1), yOf(Math.min(x, x1))]);
  return { pts, y: yOf, peaks: P };
}

/**
 * A mountain range on the plates: `colour` laid flat and wiped dark at the crest, the crest
 * carved in the keyblock; with `snow`, each summit higher than `snowMin` of `h` keeps a cap of
 * bare paper down to a ragged snow line. Returns the ridge, with `caps` (a Path2D of the snow, to
 * keep a sky's colour off it).
 */
export function mountains(pl, { x0, x1, y, h, bottom, colour = PAL.bero, seed = 'mtn', peaks = 3, snow = 0, snowMin = 0.7, crest = 0.95, body = 0.35, line = 0.3, sharp, peakAt, rough = 0, keyline = true, u = 10, clip = null, clipRule = 'nonzero', front = false }) {
  const r = ridgeLine({ x0, x1, y, h, peaks, seed, sharp, peakAt, rough });
  const pts = r.pts;
  const top = Math.min(...pts.map(p => p[1]));
  const path = new Path2D(), caps = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) path.lineTo(p[0], p[1]);
  path.lineTo(x1, bottom); path.lineTo(x0, bottom); path.closePath();
  if (snow > 0) {
    const summits = [];
    for (let i = 1; i < pts.length - 1; i++) if (pts[i][1] <= pts[i - 1][1] && pts[i][1] < pts[i + 1][1]) summits.push(i);
    summits.sort((i, j) => pts[i][1] - pts[j][1]);
    const taken = [];
    for (const i of summits) {
      const s0 = pts[i][1];
      // the highest summits keep snow; a lower crag inside a cap is part of it
      if (y - s0 < h * snowMin || taken.some(([l, r]) => pts[i][0] >= l && pts[i][0] <= r)) continue;
      const sl = s0 + (y - s0) * snow;
      let a = i, b = i, ok = true;
      while (a > 0 && pts[a - 1][1] < sl) { a--; if (pts[a][1] < s0) { ok = false; break; } }
      while (ok && b < pts.length - 1 && pts[b + 1][1] < sl) { b++; if (pts[b][1] < s0) { ok = false; break; } }
      if (!ok || a === 0 || b === pts.length - 1) continue;
      const cross = (p, q) => p[0] + (q[0] - p[0]) * (sl - p[1]) / ((q[1] - p[1]) || 1);
      const xl = cross(pts[a], pts[a - 1]), xr = cross(pts[b], pts[b + 1]);
      if (xr - xl < 6) continue;
      taken.push([xl, xr]);
      const rnd = lcg(`${seed}-snow-${i}`);
      const teeth = Math.max(4, Math.round((xr - xl) / (2.4 * u)) * 2);
      const edge = [];
      for (let k = teeth; k >= 0; k--) {
        const x = lerp(xl, xr, k / teeth);
        const d = k === 0 || k === teeth ? 0 : (k % 2 ? 1 : 0.12) * (0.55 + rnd() * 0.7) * (sl - s0) * 0.5;
        edge.push([x, sl + d]);
      }
      const cap = [[xl, sl], ...pts.slice(a, b + 1), [xr, sl], ...edge.slice(1, -1)];
      hole(path, cap);
      poly(caps, cap);
      if (keyline) carve(pl.key, edge, 0.15 * u, { seed: `${seed}-sl${i}`, taper: [0.25, 0.25], smooth: false });
    }
  }
  if (front) pl.front(path);
  pl.add(colour, path, { alpha: body, clip, clipRule });
  pl.add(colour, path, { fade: [0, top, 0, top + (y - top) * 0.75], a: [crest, 0], clip, clipRule });
  if (keyline) carve(pl.key, pts, line * u, { seed: `${seed}-crest`, taper: [0.02, 0.02] });
  return { ...r, caps };
}

/**
 * A headland coming in from the frame's edge: a grassy top along `top` (points from the far edge
 * to the lip), a face of rock falling from the lip to the water at `foot` [x, y], cut into planes
 * and cracks; `rocks` ([x, y, size] each) stand in the water in a ring of white foam. It stands
 * in front of everything added before it. Returns {y(x) along its top, land}.
 */
export function headland(pl, { top, foot, bottom, u = 10, seed = 'head', grass = PAL.kusa, rock = PAL.odo, shade = PAL.cha, stone = PAL.nezumi, rocks = [], time = 0 }) {
  const rnd = lcg(`${seed}-hl`);
  const lip = top[top.length - 1];
  const face = [lip];
  const n = 8;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    face.push([lerp(lip[0], foot[0], Math.pow(t, 0.75)) + (i < n ? (rnd() - 0.5) * 2.2 * u : 0), lerp(lip[1], foot[1], t)]);
  }
  const far = top[0];
  const outline = [...top, ...face.slice(1), [foot[0], bottom], [far[0], bottom]];
  const land = poly(new Path2D(), outline);
  pl.front(land);
  pl.add(rock, land, { alpha: 0.6 });
  // the face in shadow, deepest at its edge
  pl.add(shade, land, { fade: [foot[0] - 1 * u, 0, foot[0] + 16 * u, 0], a: [0.9, 0], ease: 1.2 });
  // the grass along the top, wiped out downwards
  const yTop = through(reversed(top));
  const gp = [];
  for (let x = lip[0]; x <= far[0]; x += 6) gp.push([x, yTop(x)]);
  const gb = gp.map(([x, yy]) => [x, yy + (4 + 2.5 * Math.sin(x * 0.013 + rnd() * 0.2)) * u]);
  const gpath = poly(new Path2D(), [...gp, ...reversed(gb)]);
  pl.add(grass, gpath, { fade: [0, lip[1] - 6 * u, 0, lip[1] + 5 * u], a: [1, 0.35], ease: 1 });
  // the face in planes: the face's line repeated inwards, each plane shaded from its outer edge
  const dir = [foot[0] - lip[0], foot[1] - lip[1]], dl = Math.hypot(...dir), perp = [-dir[1] / dl, dir[0] / dl];
  if (perp[0] < 0) { perp[0] *= -1; perp[1] *= -1; }
  const step = 4.4 * u;
  for (let k = 0; k < 4; k++) {
    const edge = face.map(([x, yy], i) => [x + perp[0] * step * k + (k && i ? (rnd() - 0.5) * 0.9 * u : 0), yy + perp[1] * step * k + k * 0.5 * u]);
    edge.push([edge[edge.length - 1][0], bottom]);
    const inner = edge.map(([x, yy]) => [x + perp[0] * step, yy + perp[1] * step]);
    const band = poly(new Path2D(), [...edge, ...reversed(inner)]);
    const mid = edge[Math.floor(edge.length / 2)];
    pl.add(shade, band, { fade: [mid[0], mid[1], mid[0] + perp[0] * step, mid[1] + perp[1] * step], a: [0.7 - k * 0.12, 0], ease: 1.3, clip: land });
    if (k) {
      const a0 = Math.floor((0.1 + rnd() * 0.2) * n), a1 = Math.ceil((0.65 + rnd() * 0.35) * n);
      carve(pl.key, edge.slice(a0, a1 + 1), 0.15 * u, { seed: `${seed}-pl${k}`, taper: [0.3, 0.4] });
    }
  }
  // keylines: the top and the face, cracks across the planes
  carve(pl.key, gp, 0.3 * u, { seed: `${seed}-top`, taper: [0.02, 0] });
  carve(pl.key, face, 0.3 * u, { seed: `${seed}-face`, taper: [0, 0.05], smooth: false });
  for (let i = 1; i < n; i++) {
    if (rnd() < 0.35) continue;
    const [fx, fy] = face[i], l = (2 + rnd() * 5) * u;
    carve(pl.key, [[fx + 0.4 * u, fy], [fx + l * 0.5, fy + 0.5 * u], [fx + l, fy + 0.3 * u]], 0.13 * u, { seed: `${seed}-cr${i}`, taper: [0.1, 0.6] });
  }
  // tufts of grass along the top
  for (let x = lip[0] + 1.5 * u; x < far[0]; x += (2.2 + rnd() * 2.4) * u) {
    const yy = yTop(x) + 0.1 * u;
    for (let j = -1; j <= 1; j++) stroke(pl.key, x + j * 0.35 * u, yy, x + j * 0.6 * u + 0.15 * u, yy - (0.7 + rnd() * 0.6) * u, 0.1 * u, { seed: `${seed}-g${Math.round(x)}${j}`, taper: [0, 0.8] });
  }
  // rocks at the foot, and the foam about them
  for (const [i, [rx, ry, rw]] of rocks.entries()) {
    const rh = rw * (0.65 + rnd() * 0.3);
    const rp = [[rx - rw, ry], [rx - rw * 0.7, ry - rh * 0.7], [rx - rw * 0.1, ry - rh], [rx + rw * 0.6, ry - rh * 0.75], [rx + rw, ry]];
    const stoneP = shape(new Path2D(), rp, { smooth: false });
    pl.front(stoneP);
    pl.add(stone, stoneP, { fade: [0, ry - rh, 0, ry], a: [0.4, 0.95], ease: 1 });
    carve(pl.key, rp, 0.2 * u, { seed: `${seed}-rk${i}`, smooth: false, taper: [0.05, 0.05] });
    // the foam: small curls of white about the rock's foot, rising and falling with the swell
    const surge = 0.5 + 0.5 * Math.sin(time * 1.6 + i * 2.1);
    const m = 5 + Math.round(rw / u);
    for (let j = 0; j < m; j++) {
      const t = j / (m - 1), fx = rx + (t - 0.5) * rw * 2.5, fr = rw * (0.14 + 0.1 * Math.abs(Math.sin(j * 2.3 + i))) * (1 - 0.4 * Math.abs(t - 0.5));
      const fy = ry + 0.1 * rw - surge * 0.12 * rw - Math.sin(t * Math.PI) * 0.12 * rw;
      oval(pl.white, fx, fy, fr, fr * 0.55);
      carve(pl.key, [[fx - fr, fy + fr * 0.15], [fx - fr * 0.5, fy - fr * 0.5], [fx + fr * 0.3, fy - fr * 0.55], [fx + fr * 0.85, fy - fr * 0.1]], 0.08 * u, { seed: `${seed}-fm${i}${j}`, taper: [0.3, 0.5] });
    }
    for (let j = 0; j < 6; j++) oval(pl.white, rx + (random(`${seed}-sp${i}`, j) - 0.5) * rw * 2.2, ry - (0.3 + random(`${seed}-sq${i}`, j) * 0.6) * rh * surge, 0.12 * u, 0.12 * u);
  }
  return { y: yTop, land };
}

/** A smooth line through [x, y] points as a function y(x). */
export function through(pts) {
  return x => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], t = (x - ax) / (bx - ax);
      return lerp(ay, by, t * t * (3 - 2 * t));
    }
    return pts[pts.length - 1][1];
  };
}

/**
 * Water from `y` (its far edge) down to `bottom`: `colour` deep at the far edge and paler towards
 * the shore, with rows of small carved ripples that run along it (`time`), farther apart the
 * nearer they are. `rows` and `density` set how busy it is.
 */
export function water(pl, { x0, x1, y, bottom, colour = PAL.bero, time = 0, seed = 'sea', rows = 9, density = 1, drift = 1, deep = 1, pale = 0.18, u = 10, lines = true, clip = null }) {
  const p = box(new Path2D(), x0, y, x1 - x0, bottom - y);
  pl.add(colour, p, { fade: [0, y, 0, bottom], a: [deep, pale], ease: 1.2, clip });
  if (!lines) return;
  const rnd = lcg(`${seed}-rip`);
  for (let r = 0; r < rows; r++) {
    const t = (r + 0.5) / rows;
    const ry = y + (bottom - y) * Math.pow(t, 1.6);
    const len = lerp(1.6, 5.5, t) * u, gap = lerp(2.2, 6.5, t) * u / density;
    const speed = lerp(0.6, 2.2, t) * u * drift * (r % 2 ? 1 : -0.6);
    const off = (rnd() * gap + time * speed) % gap;
    for (let x = x0 - gap + off; x < x1 + gap; x += gap) {
      const k = random(`${seed}-r${r}`, Math.round((x - off) / gap));
      if (k < 0.35) continue;
      const xx = x + (k - 0.5) * gap * 0.6, yy = ry + (random(`${seed}-q${r}`, Math.round((x - off) / gap)) - 0.5) * 0.8 * u + Math.sin(time * 1.5 + x * 0.01) * 0.12 * u;
      const l = len * (0.6 + k * 0.6), sag = l * 0.12;
      carve(pl.key, [[xx - l / 2, yy], [xx, yy - sag], [xx + l / 2, yy]], lerp(0.11, 0.2, t) * u, { taper: [0.45, 0.45], seed: `${seed}${r}`, jitter: 0.1 });
    }
  }
}

/**
 * A band of mist (kasumi) about (x, y), `w` long and `h` thick, its ends rounded and its edges
 * wiped soft; `colour` its tint (paper white is no print at all: use it to cut across other
 * blocks with `hide`). Returns the band's path.
 */
export function mist(pl, { x, y, w, h, colour = PAL.usubeni, a = 0.85, seed = 'mist' }) {
  const rnd = lcg(`${seed}-mist`);
  const top = [], bot = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, xx = x - w / 2 + t * w;
    const e = Math.sin(t * Math.PI);
    top.push([xx, y - (h / 2) * Math.pow(e, 0.35) * (0.85 + rnd() * 0.3)]);
    bot.push([xx, y + (h / 2) * Math.pow(e, 0.35) * (0.85 + rnd() * 0.3)]);
  }
  const p = shape(new Path2D(), [...top, ...reversed(bot).slice(1, -1)]);
  pl.add(colour, p, { fade: [0, y - h / 2, 0, y], a: [0, a], ease: 0.8 });
  pl.add(colour, p, { fade: [0, y, 0, y + h / 2], a: [a, 0], ease: 2.2 });
  return p;
}

// ---------------------------------------------------------------- trees

/**
 * A pine as the print shops cut it: a leaning, twisting trunk, a few limbs, and on each limb's
 * end a flat cushion of needles, scalloped on top and flat beneath, dark below and lighter above,
 * its top combed with needles. `lean` bends it (−1…1), `time` stirs the cushions a little.
 * Returns the cushions ({x, y, w}).
 */
export function pine(pl, x, y, h, { seed = 'pine', lean = 0.25, clumps = 5, spread = 1, colour = PAL.matsu, bark = PAL.cha, time = 0, u = 10, needles = 1 }) {
  const rnd = lcg(`${seed}-pine`);
  const tw = h * 0.05;
  // the trunk: an S along its height, leaning
  const spine = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    spine.push([x + lean * h * 0.5 * Math.pow(t, 1.3) + Math.sin(t * 3.4 + rnd() * 0.4) * h * 0.04, y - h * t * (1 - 0.15 * Math.abs(lean))]);
  }
  const widthAt = t => tw * (1 - 0.6 * t);
  // limbs, each ending under a cushion
  const cushions = [];
  const crown = spine[8];
  cushions.push({ x: crown[0], y: crown[1], w: h * 0.36 * spread, top: true });
  const limbs = [];
  for (let i = 0; i < clumps - 1; i++) {
    const t = 0.42 + (i / Math.max(1, clumps - 2)) * 0.46 + (rnd() - 0.5) * 0.06;
    const side = (i % 2 ? 1 : -1) * (rnd() < 0.15 ? -1 : 1);
    const k = Math.min(8, Math.max(1, Math.round(t * 8))), [bx, by] = spine[k];
    const len = h * (0.22 + rnd() * 0.16) * spread * (1.15 - t * 0.5) * (side === Math.sign(lean || 1) ? 1.25 : 0.85);
    const ex = bx + side * len, ey = by - h * (0.03 + rnd() * 0.06);
    limbs.push({ pts: [[bx, by], [lerp(bx, ex, 0.45), lerp(by, ey, 0.2) + h * 0.03], [ex, ey]], w: h * 0.022 * (1.1 - t * 0.5) });
    cushions.push({ x: ex + side * h * 0.03, y: ey, w: h * (0.24 + rnd() * 0.1) * spread * (1.1 - t * 0.35) });
    if (rnd() < 0.6) cushions.push({ x: lerp(bx, ex, 0.55), y: lerp(by, ey, 0.55) + h * 0.015, w: h * (0.15 + rnd() * 0.06) * spread });
  }
  // bark: the trunk and the limbs
  const left = spine.map(([sx, sy], i) => [sx - widthAt(i / 8), sy]);
  const right = spine.map(([sx, sy], i) => [sx + widthAt(i / 8), sy]);
  const tp = new Path2D();
  poly(tp, [...spline(left, false, 6), ...reversed(spline(right, false, 6))]);
  pl.add(bark, tp, { fade: [x - tw, 0, x + tw, 0], a: [1, 0.55], ease: 1 });
  carve(pl.key, left, 0.24 * u, { seed: `${seed}-tl`, taper: [0, 0.2] });
  carve(pl.key, right, 0.24 * u, { seed: `${seed}-tr`, taper: [0, 0.2] });
  for (let i = 1; i < 7; i++) {
    const [sx, sy] = spine[i], w = widthAt(i / 8);
    if (rnd() < 0.7) carve(pl.key, [[sx - w * 0.7, sy + w * 0.4], [sx, sy - w * 0.1], [sx + w * 0.5, sy - w * 0.6]], 0.13 * u, { seed: `${seed}b${i}`, taper: [0.4, 0.4] });
  }
  for (const [i, l] of limbs.entries()) {
    const lp = new Path2D();
    carve(lp, l.pts, l.w * 2, { taper: [0, 0.35], seed: `${seed}l${i}`, jitter: 0.12 });
    pl.add(bark, lp, { alpha: 0.85 });
    const sp = spline(l.pts, false, 4);
    const edge = (sgn) => sp.map(([a, b], j) => { const t = j / (sp.length - 1); return [a, b + sgn * l.w * (1 - 0.6 * t)]; });
    carve(pl.key, edge(-1).slice(0, Math.floor(sp.length * 0.85)), 0.14 * u, { seed: `${seed}lk${i}`, taper: [0.05, 0.3] });
    carve(pl.key, edge(1).slice(0, Math.floor(sp.length * 0.85)), 0.12 * u, { seed: `${seed}lj${i}`, taper: [0.05, 0.3] });
  }
  // the cushions, lowest first
  cushions.sort((a, b) => b.y - a.y);
  for (const [i, c] of cushions.entries()) {
    const cw = c.w, ch = cw * 0.3, cx = c.x + sway(`${seed}c${i}`, time, 0.7) * 0.005 * h, base = c.y;
    const bumps = Math.max(3, Math.round(cw / (h * 0.07)));
    const pts = [];
    const n = bumps * 6;
    for (let j = 0; j <= n; j++) {
      const t = j / n, xx = cx - cw / 2 + t * cw;
      const dome = Math.pow(Math.sin(t * Math.PI), 0.55);
      const scal = 0.82 + 0.18 * Math.abs(Math.sin(t * bumps * Math.PI));
      pts.push([xx, base - ch * dome * scal]);
    }
    const under = [];
    for (let j = 5; j >= 1; j--) under.push([cx - cw / 2 + (j / 6) * cw, base + ch * 0.12 * Math.sin((j / 6) * Math.PI)]);
    const all = [...pts, ...under];
    const p = shape(new Path2D(), all, { smooth: false });
    pl.add(colour, p, { fade: [0, base - ch, 0, base + ch * 0.1], a: [0.5, 1], ease: 1 });
    carve(pl.key, all, 0.18 * u, { closed: true, smooth: false, seed: `${seed}ck${i}`, jitter: 0.2 });
    // needles: fine strokes fanning up to the scalloped top
    const m = Math.round(bumps * 5 * needles);
    for (let j = 1; j < m; j++) {
      const t = j / m, xx = cx - cw / 2 + t * cw;
      const dome = Math.pow(Math.sin(t * Math.PI), 0.55), scal = 0.82 + 0.18 * Math.abs(Math.sin(t * bumps * Math.PI));
      const ty = base - ch * dome * scal;
      const fx = cx + (xx - cx) * 0.7, fy = base - ch * 0.15;
      const len = 0.55;
      stroke(pl.key, lerp(fx, xx, 1 - len), lerp(fy, ty, 1 - len), lerp(fx, xx, 0.96), lerp(fy, ty, 0.96), 0.09 * u, { seed: `${seed}n${i}${j}`, taper: [0.5, 0.15] });
    }
  }
  return { top: crown, cushions };
}

/** A round broadleaf tree: a lumpy crown on a short trunk, the crown wiped dark beneath. */
export function tree(pl, x, y, h, { seed = 'tree', colour = PAL.kusa, bark = PAL.cha, u = 10, lumps = 7 } = {}) {
  const rnd = lcg(`${seed}-tree`);
  const cr = h * 0.42, cy = y - h + cr;
  const pts = [];
  for (let i = 0; i < lumps * 6; i++) {
    const a = -Math.PI / 2 + (i / (lumps * 6)) * TAU;
    const bump = Math.pow(Math.abs(Math.sin((i / 6) * Math.PI)), 0.6);
    const r = cr * (0.86 + 0.14 * bump) * (i % 6 === 0 ? 1 : 1) * (1 + (rnd() - 0.5) * 0.05);
    pts.push([x + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 0.92]);
  }
  const tw = h * 0.05;
  const tp = box(new Path2D(), x - tw / 2, cy + cr * 0.5, tw, y - cy - cr * 0.5);
  pl.add(bark, tp, { alpha: 0.85 });
  carve(pl.key, [[x - tw / 2, cy + cr * 0.6], [x - tw / 2, y]], 0.14 * u, { seed: `${seed}t1`, taper: [0, 0], smooth: false });
  carve(pl.key, [[x + tw / 2, cy + cr * 0.6], [x + tw / 2, y]], 0.14 * u, { seed: `${seed}t2`, taper: [0, 0], smooth: false });
  const p = shape(new Path2D(), pts);
  pl.front(p);
  pl.add(colour, p, { fade: [0, cy - cr, 0, cy + cr], a: [0.6, 1], ease: 1 });
  carve(pl.key, pts, 0.16 * u, { closed: true, seed: `${seed}k` });
  return { cx: x, cy, r: cr };
}

/** A row of far trees along y(x): small dark dabs, no keyline, the way far woods are printed. */
export function treeRow(pl, yOf, x0, x1, h, { seed = 'row', colour = PAL.matsu, a = 0.75, gap = 1 } = {}) {
  const rnd = lcg(`${seed}-row`);
  const p = new Path2D();
  for (let x = x0; x < x1; x += h * (0.7 + rnd() * 0.6) * gap) {
    const th = h * (0.6 + rnd() * 0.6), w = th * (0.35 + rnd() * 0.25), yy = yOf(x) + th * 0.1;
    if (rnd() < 0.5) poly(p, [[x - w * 0.5, yy], [x, yy - th], [x + w * 0.5, yy]]);
    else oval(p, x, yy - th * 0.45, w * 0.55, th * 0.5);
  }
  pl.add(colour, p, { alpha: a });
}

/**
 * A blossoming branch along `pts` (from its root at the frame's edge to its tip), `w` thick at the
 * root: dark bark that grows in short straight runs with a kink at each node, side twigs, and at
 * the nodes clusters of five-petalled blossoms, pale with a deep heart, in front of the wood, and
 * a few buds. The branch sways a little from its root (`time`).
 */
export function blossom(pl, pts, w, { seed = 'sakura', u = 10, time = 0, flowers = 34, size = 1, petal = PAL.usubeni, heart = PAL.beni, bark = '#4a3128', twigs = 9 } = {}) {
  const rnd = lcg(`${seed}-bl`);
  const [rx, ry] = pts[0];
  const sw = sway(`${seed}-sw`, time, 0.35) * 0.012;
  const bend = ([x, y]) => { const d = Math.hypot(x - rx, y - ry), a = sw * Math.min(1, d / (30 * u)); return [rx + (x - rx) * Math.cos(a) - (y - ry) * Math.sin(a), ry + (x - rx) * Math.sin(a) + (y - ry) * Math.cos(a)]; };
  const main = spline(pts, false, 6);
  const limbs = [{ q: main, w, taper: [0, 0.85] }];
  const nodes = [];
  for (let i = 0; i < twigs; i++) {
    const k = Math.floor((0.16 + (i / twigs) * 0.8 + (rnd() - 0.5) * 0.04) * (main.length - 1));
    const [bx, by] = main[k], [nx, ny] = main[Math.min(main.length - 1, k + 2)];
    let ang = Math.atan2(ny - by, nx - bx) + (i % 2 ? 1 : -1) * (0.45 + rnd() * 0.55);
    const len = w * (4 + rnd() * 6) * (1.15 - (i / twigs) * 0.55);
    const q = [[bx, by]];
    let x = bx, y = by;
    const runs = 2 + Math.floor(rnd() * 2);
    for (let r = 0; r < runs; r++) {
      x += (Math.cos(ang) * len) / runs; y += (Math.sin(ang) * len) / runs;
      q.push([x, y]);
      nodes.push([x, y]);
      ang += (rnd() - 0.5) * 0.9;
    }
    limbs.push({ q, w: w * (0.3 + rnd() * 0.14), taper: [0, 0.7] });
  }
  for (let j = Math.floor(main.length * 0.35); j < main.length; j += Math.max(1, Math.floor(main.length / 7))) nodes.push(main[j]);
  nodes.push(main[main.length - 1]);
  // the wood, dark
  const wood = new Path2D();
  for (const [i, l] of limbs.entries()) carve(wood, l.q.map(bend), l.w * 2, { taper: l.taper, seed: `${seed}lb${i}`, jitter: 0.35, smooth: i === 0 });
  pl.add(bark, wood, { alpha: 0.95 });
  // the blossoms, in clusters at the nodes, in front of the wood
  const blooms = [], flowersPath = new Path2D();
  for (let i = 0; i < flowers; i++) {
    const [nx, ny] = nodes[(i * 7 + Math.floor(rnd() * 3)) % nodes.length];
    const r = (1.5 + rnd() * 0.9) * u * size;
    const [fx, fy] = bend([nx + (rnd() - 0.5) * 3.4 * u * size, ny + (rnd() - 0.5) * 2.6 * u * size]);
    blooms.push({ fx, fy, r, rot: rnd() * TAU, pale: rnd() < 0.35 });
  }
  const petalsOf = (b, scale = 1) => {
    const p = new Path2D();
    for (let j = 0; j < 5; j++) {
      const a = b.rot + (j / 5) * TAU;
      oval(p, b.fx + Math.cos(a) * b.r * 0.52, b.fy + Math.sin(a) * b.r * 0.52, b.r * 0.52 * scale, b.r * 0.4 * scale, a);
    }
    return p;
  };
  for (const b of blooms) flowersPath.addPath(petalsOf(b, 1.06));
  pl.front(flowersPath);
  for (const [k, b] of blooms.entries()) {
    pl.add(petal, petalsOf(b), { alpha: b.pale ? 0.45 : 0.9 });
    pl.add(heart, oval(new Path2D(), b.fx, b.fy, b.r * 0.55, b.r * 0.55), { round: [b.fx, b.fy, b.r * 0.55], a: [0.95, 0] });
    carve(pl.key, Array.from({ length: 40 }, (_, i) => {
      const a = b.rot + (i / 40) * TAU, t = ((a - b.rot) * 5) / TAU, f = t - Math.floor(t);
      const lobe = Math.sin(f * Math.PI), notch = 1 - 0.12 * Math.exp(-Math.pow((f - 0.5) / 0.07, 2));
      return [b.fx + Math.cos(a) * b.r * (0.5 + 0.55 * lobe) * notch, b.fy + Math.sin(a) * b.r * (0.5 + 0.55 * lobe) * notch];
    }), 0.08 * u, { closed: true, seed: `${seed}f${k}`, jitter: 0.1 });
    // stamens: a few short strokes from the heart
    for (let j = 0; j < 5; j++) {
      const a = b.rot + (j / 5 + 0.1) * TAU;
      stroke(pl.key, b.fx, b.fy, b.fx + Math.cos(a) * b.r * 0.42, b.fy + Math.sin(a) * b.r * 0.42, 0.05 * u, { seed: `${seed}s${k}${j}`, taper: [0, 0.3] });
    }
  }
  for (let i = 0; i < Math.round(flowers / 3); i++) {
    const [nx, ny] = nodes[(i * 5 + 2) % nodes.length];
    const [bx, by] = bend([nx + (rnd() - 0.5) * 3 * u, ny + (rnd() - 0.5) * 2 * u]);
    pl.add(heart, oval(new Path2D(), bx, by, 0.45 * u * size, 0.65 * u * size, rnd() * 3), { alpha: 0.85 });
  }
}

/** Petals on the wind: each a small pale oval drifting down and turning, from a seeded start. */
export function petals(pl, { x0, x1, y0, y1, n = 30, time = 0, seed = 'petals', u = 10, colour = PAL.usubeni }) {
  const p = new Path2D();
  for (let i = 0; i < n; i++) {
    const r = k => random(`${seed}-p${i}`, k);
    const life = (y1 - y0) / ((0.8 + r(0) * 0.6) * 6 * u);
    const t = ((time / life + r(1)) % 1 + 1) % 1;
    const x = lerp(x0, x1, r(2)) - t * (x1 - x0) * 0.25 + Math.sin(time * 1.6 + r(3) * 9) * 2 * u;
    const y = lerp(y0, y1, t);
    oval(p, x, y, 0.75 * u, 0.45 * u * Math.abs(Math.cos(time * 3 + r(4) * 9)) + 0.1 * u, time * 2 + r(5) * 9);
  }
  pl.add(colour, p, { alpha: 0.9 });
}

// ---------------------------------------------------------------- weather

/** Rain: thin carved lines, all at one slant, falling (`time`). */
export function rain(p, { x0, x1, y0, y1, time = 0, n = 120, slant = 0.18, len = 9, w = 0.1, speed = 1, seed = 'rain', u = 10 }) {
  for (let i = 0; i < n; i++) {
    const r = k => random(`${seed}-d${i}`, k);
    const L = len * u * (0.6 + r(0) * 0.8);
    const span = y1 - y0 + L;
    const t = ((time * speed * 1.4 * u * 40) / span + r(1)) % 1;
    const y = y0 - L + t * span, x = lerp(x0, x1, r(2)) + (y - y0) * slant;
    const a = [x, y], b = [x + L * slant, y + L];
    const ww = w * u * (0.7 + r(3) * 0.6);
    p.moveTo(a[0] - ww / 2, a[1]); p.lineTo(a[0] + ww / 2, a[1]); p.lineTo(b[0] + ww / 2, b[1]); p.lineTo(b[0] - ww / 2, b[1]); p.closePath();
  }
  return p;
}

/** Snow: round white flakes, falling and drifting (`time`). */
export function snow(p, { x0, x1, y0, y1, time = 0, n = 90, size = 0.35, speed = 1, seed = 'snow', u = 10 }) {
  for (let i = 0; i < n; i++) {
    const r = k => random(`${seed}-f${i}`, k);
    const span = y1 - y0;
    const t = ((time * speed * (0.5 + r(0) * 0.5) * 5 * u) / span + r(1)) % 1;
    const y = y0 + t * span, x = lerp(x0, x1, r(2)) + Math.sin(time * 0.9 + r(3) * 9) * 1.5 * u;
    const s = size * u * (0.6 + r(4) * 0.8);
    oval(p, x, y, s, s);
  }
  return p;
}

// ---------------------------------------------------------------- people and things

/**
 * A small figure of the road, side on: a wide straw hat (or an umbrella), a robe of `robe`, legs
 * that walk with `step` (a phase in radians, 0 = standing), a staff or a pole on the shoulder.
 * `dir` 1 faces right. Returns the head's position.
 */
export function figure(pl, x, y, h, { robe = PAL.ai, hat = 'kasa', step = 0, dir = 1, staff = true, load = false, umbrella = null, u = 10, seed = 'fig' } = {}) {
  const d = dir;
  const hem = y - h * 0.22, sh = y - h * 0.78, head = [x + d * h * 0.02, y - h * 0.86];
  const s1 = Math.sin(step), s2 = Math.sin(step + Math.PI);
  // legs (gaiters), drawn first so the robe overlaps them
  for (const [k, sw] of [[0, s1], [1, s2]]) {
    const fx = x + sw * h * 0.12 * d, kx = x + sw * h * 0.06 * d + d * h * 0.02;
    carve(pl.key, [[x + (k ? 0.03 : -0.03) * h, hem], [kx, y - h * 0.11], [fx, y - Math.max(0, -sw) * h * 0.03]], 0.055 * h, { taper: [0, 0], seed: `${seed}lg${k}`, jitter: 0 });
  }
  // robe: a sloping trapezoid, the hem flaring with the stride
  const flare = Math.abs(s1) * 0.04 * h;
  const robeP = shape(new Path2D(), [[x - 0.09 * h, sh], [x + 0.1 * h, sh], [x + (0.15 * h + flare) * 1, hem], [x - (0.14 * h + flare), hem]], { smooth: false });
  pl.add(robe, robeP, { alpha: 1 });
  carve(pl.key, [[x - 0.09 * h, sh], [x + 0.1 * h, sh], [x + 0.15 * h + flare, hem], [x - 0.14 * h - flare, hem]], 0.13 * u, { closed: true, smooth: false, seed: `${seed}rb` });
  // the sash
  carve(pl.key, [[x - 0.11 * h, y - h * 0.55], [x + 0.13 * h, y - h * 0.55]], 0.03 * h, { taper: [0, 0], smooth: false, seed: `${seed}sa` });
  // head
  pl.add(PAL.odo, oval(new Path2D(), head[0], head[1], 0.055 * h, 0.06 * h), { alpha: 0.35 });
  carve(pl.key, Array.from({ length: 16 }, (_, i) => [head[0] + Math.cos((i / 16) * TAU) * 0.055 * h, head[1] + Math.sin((i / 16) * TAU) * 0.06 * h]), 0.1 * u, { closed: true, seed: `${seed}hd` });
  if (umbrella) {
    const ux = x + d * 0.03 * h, uy = y - h * 1.12, ur = 0.32 * h;
    const up = new Path2D();
    up.moveTo(ux - ur, uy + ur * 0.22); up.quadraticCurveTo(ux, uy - ur * 0.55, ux + ur, uy + ur * 0.22);
    up.quadraticCurveTo(ux, uy + ur * 0.05, ux - ur, uy + ur * 0.22); up.closePath();
    pl.add(umbrella, up, { alpha: 0.95 });
    carve(pl.key, [[ux - ur, uy + ur * 0.22], [ux, uy - ur * 0.33], [ux + ur, uy + ur * 0.22]], 0.13 * u, { seed: `${seed}um` });
    for (let i = -3; i <= 3; i++) stroke(pl.key, ux, uy - ur * 0.3, ux + (i / 3.3) * ur, uy + ur * 0.16, 0.06 * u, { seed: `${seed}r${i}` });
    stroke(pl.key, ux, uy - ur * 0.3, ux - d * 0.02 * h, y - h * 0.6, 0.09 * u, { seed: `${seed}uh` });
  } else if (hat === 'kasa') {
    const hp = new Path2D(), hw = 0.2 * h, hy = head[1] - 0.03 * h;
    hp.moveTo(head[0] - hw, hy + 0.03 * h); hp.quadraticCurveTo(head[0] - hw * 0.3, hy - 0.1 * h, head[0], hy - 0.12 * h);
    hp.quadraticCurveTo(head[0] + hw * 0.3, hy - 0.1 * h, head[0] + hw, hy + 0.03 * h); hp.closePath();
    pl.add(PAL.odo, hp, { alpha: 0.95 });
    carve(pl.key, [[head[0] - hw, hy + 0.03 * h], [head[0] - hw * 0.35, hy - 0.08 * h], [head[0], hy - 0.12 * h], [head[0] + hw * 0.35, hy - 0.08 * h], [head[0] + hw, hy + 0.03 * h]], 0.12 * u, { seed: `${seed}kh` });
    carve(pl.key, [[head[0] - hw, hy + 0.03 * h], [head[0] + hw, hy + 0.03 * h]], 0.1 * u, { seed: `${seed}kb`, smooth: false });
  }
  if (staff) stroke(pl.key, x + d * 0.16 * h, y - h * 0.72, x + d * 0.26 * h, y, 0.035 * h, { taper: [0.05, 0.05], seed: `${seed}st` });
  if (load) {
    const lp = shape(new Path2D(), [[x - d * 0.16 * h, sh - 0.02 * h], [x - d * 0.02 * h, sh - 0.04 * h], [x - d * 0.02 * h, y - h * 0.42], [x - d * 0.2 * h, y - h * 0.45]].map(p => p), { smooth: false });
    pl.add(PAL.cha, lp, { alpha: 0.7 });
  }
  return head;
}

/**
 * A boat on the water, side on: a long low hull with an upturned bow, a mast and a bellied
 * square sail of cloth panels (`sail`), a boatman at the stern with his pole (`man`). `rock`
 * tilts it (radians), `dir` 1 sails right. Returns its waterline (`at`) and its silhouette
 * (`sil`), to cut the water's block back from it.
 */
export function boat(pl, x, y, s, { dir = 1, sail = true, man = true, rock = 0, hull = PAL.cha, cloth = PAL.usubeni, u = 10, seed = 'boat', time = 0 } = {}) {
  const d = dir, c = Math.cos(rock), n = Math.sin(rock);
  const T = (px, py) => [x + (px * d) * c - py * n, y + (px * d) * n + py * c];
  const hullPts = [[-0.5 * s, -0.07 * s], [0.4 * s, -0.07 * s], [0.56 * s, -0.16 * s], [0.5 * s, -0.04 * s], [0.38 * s, 0.03 * s], [-0.42 * s, 0.03 * s], [-0.52 * s, -0.02 * s]].map(([a, b]) => T(a, b));
  const hp = shape(new Path2D(), d > 0 ? hullPts : reversed(hullPts), { smooth: false });
  const sil = new Path2D(); sil.addPath(hp);
  pl.add(hull, hp, { alpha: 0.9 });
  carve(pl.key, hullPts, 0.16 * u, { closed: true, smooth: false, seed: `${seed}h` });
  carve(pl.key, [T(-0.48 * s, -0.035 * s), T(0.45 * s, -0.035 * s)], 0.08 * u, { smooth: false, seed: `${seed}w` });
  if (sail) {
    const mx = 0.02 * s, top = -0.78 * s, bot = -0.14 * s, sw = 0.34 * s;
    const belly = 0.05 * s * (1 + 0.2 * Math.sin(time * 1.3));
    const sp = [T(mx - sw / 2, top), T(mx + sw / 2, top), T(mx + sw / 2 + belly, (top + bot) / 2), T(mx + sw / 2, bot), T(mx - sw / 2, bot), T(mx - sw / 2 + belly * 0.6, (top + bot) / 2)];
    const sailP = shape(new Path2D(), d > 0 ? sp : reversed(sp));
    sil.addPath(sailP);
    pl.add(cloth, sailP, { fade: [0, T(0, top)[1], 0, T(0, bot)[1]], a: [0.35, 0.8], ease: 1 });
    carve(pl.key, sp, 0.13 * u, { closed: true, seed: `${seed}s` });
    for (let i = 1; i < 4; i++) {
      const fx = mx - sw / 2 + (i / 4) * sw;
      carve(pl.key, [T(fx, top), T(fx + belly * 0.8, (top + bot) / 2), T(fx, bot)], 0.06 * u, { seed: `${seed}p${i}`, taper: [0.05, 0.05] });
    }
    // The clews pull against the two gunwales as the canvas bellies out.
    for (const side of [-1, 1]) {
      carve(pl.key, [T(mx + side * sw * 0.5, top), T(side * 0.255 * s, -0.37 * s), T(side * 0.34 * s, -0.07 * s)],
        0.081 * u, { seed: seed + 'stay' + side, taper: [0.1, 0.08] });
    }
    stroke(pl.key, ...T(mx, top - 0.06 * s), ...T(mx, -0.07 * s), 0.12 * u, { seed: `${seed}m`, taper: [0.1, 0] });
    carve(pl.key, [T(mx - sw / 2 - 0.02 * s, top), T(mx + sw / 2 + 0.02 * s, top)], 0.16 * u, { smooth: false, seed: `${seed}y` });
  }
  if (man) {
    const [fx, fy] = T(-0.38 * s, -0.07 * s);
    figure(pl, fx, fy, 0.3 * s, { robe: PAL.ai, staff: false, u, seed: `${seed}man`, dir: d });
    const [px, py] = T(-0.3 * s, -0.27 * s);
    stroke(pl.key, px, py, px - d * 0.18 * s, fy + 0.3 * s, 0.1 * u, { seed: `${seed}pole` });
  }
  // Alternate long and broken knife cuts. Their ends lag behind the stern.
  for (let i = 0; i < 4; i++) {
    const y0 = (0.058 + i * 0.031) * s;
    const dx = (0.03 * Math.sin(time * 2 + i) - 0.17 * i) * s;
    carve(pl.key, [T(dx - 0.55 * s, y0), T(dx - 0.21 * s, y0 - 0.009 * s), T(dx + 0.37 * s, y0)],
      (0.15 - i * 0.023) * u, { seed: seed + 'wake' + i, taper: [0.32, 0.41] });
  }
  return { at: T(0, 0), sil };
}

/** Wild geese in a long V across the sky, flapping (`time`); `dir` 1 flies right. */
export function geese(pl, { x, y, n = 7, s, time = 0, dir = 1, seed = 'geese', u = 10, colour = PAL.sumi }) {
  const p = new Path2D();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
    const bx = x - dir * rank * s * 1.6 + Math.sin(time * 0.7 + i) * 0.15 * s, by = y + side * rank * s * 0.55 + Math.sin(time * 1.1 + i * 2) * 0.1 * s;
    const f = Math.sin(time * 6 + i * 1.3);
    const wing = s * (0.55 + 0.1 * f), lift = s * 0.35 * f;
    const pts = [[bx - dir * s * 0.25, by], [bx - dir * wing * 0.2, by - lift - s * 0.1], [bx - dir * wing * 0.15, by - lift * 0.6 - s * 0.55], [bx + dir * s * 0.05, by - s * 0.05], [bx + dir * s * 0.35, by - s * 0.02], [bx + dir * s * 0.05, by + s * 0.06]];
    poly(p, dir > 0 ? pts : reversed(pts));
  }
  pl.add(colour, p, { alpha: 0.8 });
}

/**
 * A house of the town, front on: walls of plaster (paper) with a lattice window, a tiled roof
 * of `roof` wiped dark at its ridge, eaves. `lit` warms the window. It stands in front of what was
 * added before it. Returns its window rect.
 */
export function house(pl, x, y, w, h, { roof = PAL.nezumi, gable = false, lit = 0, u = 10, seed = 'house', plaster = PAL.odo } = {}) {
  const wallH = h * 0.58, rh = h - wallH;
  const ov0 = w * 0.1, sil = box(new Path2D(), x, y - wallH, w, wallH);
  poly(sil, gable ? [[x - ov0, y - wallH], [x + w / 2, y - h], [x + w + ov0, y - wallH]] : [[x - ov0, y - wallH], [x + w * 0.18, y - h], [x + w * 0.82, y - h], [x + w + ov0, y - wallH]]);
  pl.front(sil);
  pl.add(plaster, box(new Path2D(), x, y - wallH, w, wallH), { alpha: 0.18 });
  boxLine(pl.key, x, y - wallH, w, wallH, 0.13 * u, `${seed}w`);
  const ov = w * 0.1;
  const rp = gable
    ? [[x - ov, y - wallH], [x + w / 2, y - h], [x + w + ov, y - wallH]]
    : [[x - ov, y - wallH], [x + w * 0.18, y - h], [x + w * 0.82, y - h], [x + w + ov, y - wallH]];
  const roofP = poly(new Path2D(), rp);
  pl.add(roof, roofP, { fade: [0, y - h, 0, y - wallH], a: [1, 0.55], ease: 1 });
  carve(pl.key, rp.concat([rp[0]]), 0.14 * u, { smooth: false, seed: `${seed}r`, closed: true });
  // tiles: lines down the roof
  const nT = Math.max(3, Math.round(w / (1.4 * u)));
  for (let i = 1; i < nT; i++) {
    const t = i / nT, bx = lerp(x - ov, x + w + ov, t);
    const tx = gable ? lerp(x - ov, x + w + ov, 0.5 + (t - 0.5) * 0.05) : lerp(x + w * 0.18, x + w * 0.82, t);
    const ty = gable ? y - h + Math.abs(t - 0.5) * 2 * rh : y - h;
    stroke(pl.key, lerp(tx, bx, 0.15), lerp(ty, y - wallH, 0.15), bx, y - wallH, 0.06 * u, { seed: `${seed}t${i}`, taper: [0.3, 0.05] });
  }
  // a lattice window
  const ww = w * 0.36, wh = wallH * 0.42, wx = x + w * 0.14, wy = y - wallH * 0.78;
  if (lit > 0) pl.add(PAL.kihada, box(new Path2D(), wx, wy, ww, wh), { alpha: lit });
  boxLine(pl.key, wx, wy, ww, wh, 0.09 * u, `${seed}win`);
  for (let i = 1; i < 4; i++) stroke(pl.key, wx + (i / 4) * ww, wy, wx + (i / 4) * ww, wy + wh, 0.05 * u, { seed: `${seed}lv${i}`, taper: [0, 0] });
  stroke(pl.key, wx, wy + wh / 2, wx + ww, wy + wh / 2, 0.05 * u, { seed: `${seed}lh`, taper: [0, 0] });
  // the door, dark
  const dx = x + w * 0.62, dw = w * 0.24, dh = wallH * 0.7;
  pl.add(PAL.ai, box(new Path2D(), dx, y - dh, dw, dh), { alpha: 0.55 });
  boxLine(pl.key, dx, y - dh, dw, dh, 0.09 * u, `${seed}d`);
  return { x: wx, y: wy, w: ww, h: wh };
}

/**
 * A pagoda of `tiers` storeys standing at (x, y), `h` high to the tip of its spire: each storey a
 * little narrower, under a wide roof whose eaves turn up at the corners, a spire of rings on top.
 */
export function pagoda(pl, x, y, h, { tiers = 5, roof = PAL.ai, wall = PAL.cha, u = 10, seed = 'pagoda', lit = 0 } = {}) {
  const spire = h * 0.2, body = h - spire, th = body / tiers, w0 = h * 0.2;
  const shapes = new Path2D();
  for (let i = 0; i < tiers; i++) {
    const yb = y - i * th, w = w0 * (1 - i * 0.09), ww = w * 0.62, rw = w * 1.18;
    const wallP = box(new Path2D(), x - ww / 2, yb - th * 0.62, ww, th * 0.62);
    pl.add(wall, wallP, { alpha: 0.8 });
    if (lit > 0) pl.add(PAL.kihada, box(new Path2D(), x - ww * 0.18, yb - th * 0.5, ww * 0.36, th * 0.36), { alpha: lit });
    boxLine(pl.key, x - ww / 2, yb - th * 0.62, ww, th * 0.62, 0.1 * u, `${seed}w${i}`);
    const ry = yb - th * 0.62, rt = ry - th * 0.3;
    const rp = [[x - rw / 2, ry - th * 0.06], [x - rw * 0.36, ry + th * 0.02], [x - rw * 0.16, rt], [x + rw * 0.16, rt], [x + rw * 0.36, ry + th * 0.02], [x + rw / 2, ry - th * 0.06], [x + rw * 0.42, ry + th * 0.08], [x - rw * 0.42, ry + th * 0.08]];
    const roofP = poly(new Path2D(), rp);
    shapes.addPath(roofP);
    pl.add(roof, roofP, { fade: [0, rt, 0, ry + th * 0.08], a: [1, 0.7], ease: 1 });
    carve(pl.key, rp, 0.12 * u, { closed: true, smooth: false, seed: `${seed}r${i}` });
  }
  const top = y - body;
  stroke(pl.key, x, top + 0.2 * u, x, y - h, 0.22 * u, { seed: `${seed}sp`, taper: [0, 0.5] });
  for (let k = 0; k < 6; k++) { const yy = top - spire * (0.15 + k * 0.12), rw = 0.9 * u * (1 - k * 0.08); carve(pl.key, [[x - rw, yy], [x + rw, yy]], 0.12 * u, { smooth: false, seed: `${seed}ring${k}`, taper: [0.2, 0.2] }); }
  return shapes;
}

/**
 * A storehouse (kura) front on: white plaster walls left as paper, a band of dark tiles set in
 * a lattice at its foot, a small window with an iron shutter, a heavy gabled roof of `roof`.
 */
export function kura(pl, x, y, w, h, { roof = PAL.nezumi, u = 10, seed = 'kura' } = {}) {
  const wallH = h * 0.66, base = wallH * 0.28;
  const ov0 = w * 0.12, sil = box(new Path2D(), x, y - wallH, w, wallH);
  poly(sil, [[x - ov0, y - wallH], [x + w / 2, y - h], [x + w + ov0, y - wallH], [x + w + ov0 * 0.6, y - wallH + 0.8 * u], [x - ov0 * 0.6, y - wallH + 0.8 * u]]);
  pl.front(sil);
  boxLine(pl.key, x, y - wallH, w, wallH, 0.13 * u, `${seed}w`);
  // the tile band: dark squares set on the diagonal, white joints
  pl.add(PAL.nezumi, box(new Path2D(), x, y - base, w, base), { alpha: 0.85 });
  const d = base / 2, joints = new Path2D();
  for (let i = -1; i <= Math.ceil(w / d) + 1; i++) {
    const cx = x + i * d;
    carve(joints, [[cx, y - base], [cx + base, y]], 0.08 * u, { smooth: false, seed: `${seed}j${i}`, taper: [0, 0] });
    carve(joints, [[cx + base, y - base], [cx, y]], 0.08 * u, { smooth: false, seed: `${seed}k${i}`, taper: [0, 0] });
  }
  const band = box(new Path2D(), x, y - base, w, base);
  pl.within(band, q => q.white.addPath(joints));
  carve(pl.key, [[x, y - base], [x + w, y - base]], 0.1 * u, { smooth: false, seed: `${seed}b`, taper: [0, 0] });
  // the window
  const ww = w * 0.22, wx = x + w * 0.39, wy = y - wallH * 0.78;
  pl.add(PAL.sumi, box(new Path2D(), wx, wy, ww, ww * 0.9), { alpha: 0.75 });
  boxLine(pl.key, wx - 0.3 * u, wy - 0.3 * u, ww + 0.6 * u, ww * 0.9 + 0.6 * u, 0.12 * u, `${seed}win`);
  // the roof
  const ov = w * 0.12, rp = [[x - ov, y - wallH], [x + w / 2, y - h], [x + w + ov, y - wallH], [x + w + ov * 0.6, y - wallH + 0.8 * u], [x - ov * 0.6, y - wallH + 0.8 * u]];
  const roofP = poly(new Path2D(), rp);
  pl.add(roof, roofP, { fade: [0, y - h, 0, y - wallH], a: [1, 0.6], ease: 1 });
  carve(pl.key, rp, 0.15 * u, { closed: true, smooth: false, seed: `${seed}r` });
  return { x, y: y - h, w, h };
}

/**
 * A tall festival banner (nobori) on its pole from the ground at (x, y), `h` high: the cloth
 * hangs from a crossbar beside the pole, `colour` with a white ring near its top, its free edge
 * rippling in the wind (`time`, `wind` 0–1). It stands in front of what was added before it.
 * Returns the top of its crossbar.
 */
export function banner(pl, x, y, h, { w = h * 0.16, colour = PAL.beni, time = 0, wind = 0.6, seed = 'nobori', u = 10, mark = true, top = 0.08, len = 0.66 } = {}) {
  const pole = box(new Path2D(), x - 0.25 * u, y - h, 0.5 * u, h);
  carve(pl.key, [[x - 0.25 * u, y - h], [x - 0.25 * u, y]], 0.1 * u, { smooth: false, taper: [0, 0], seed: `${seed}p1` });
  carve(pl.key, [[x + 0.25 * u, y - h], [x + 0.25 * u, y]], 0.1 * u, { smooth: false, taper: [0, 0], seed: `${seed}p2` });
  const ty = y - h * (1 - top), by = ty + h * len;
  const ripple = v => Math.sin(time * 3.1 - v * 7 + random(seed, 0) * 6) * wind * 0.035 * h * v + Math.sin(time * 1.7 - v * 3) * wind * 0.02 * h * v;
  const right = [], left = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const v = i / n, yy = lerp(ty, by, v);
    right.push([x + 0.3 * u + w + ripple(v), yy + Math.sin(time * 2.3 + v * 4) * wind * 0.004 * h]);
    left.push([x + 0.3 * u, yy]);
  }
  const bottom = [];
  for (let i = 0; i <= 6; i++) { const v = i / 6; bottom.push([lerp(right[n][0], left[n][0], v), by + Math.sin(time * 3 + v * 3) * wind * 0.012 * h * (1 - v)]); }
  const cloth = shape(new Path2D(), [...left.slice(0, 1), ...right, ...bottom.slice(1)], { smooth: false });
  const sil = new Path2D(); sil.addPath(pole); sil.addPath(cloth); sil.addPath(box(new Path2D(), x - 0.6 * u, ty - 0.6 * u, w + 2 * u, 0.7 * u));
  pl.front(sil);
  pl.add(PAL.cha, pole, { alpha: 0.85 });
  pl.add(colour, cloth, { fade: [0, ty, 0, by], a: [1, 0.78], ease: 1 });
  carve(pl.key, [...left.slice(0, 1), ...right, ...bottom.slice(1)], 0.13 * u, { closed: true, smooth: false, seed: `${seed}c` });
  // crossbar
  carve(pl.key, [[x - 0.4 * u, ty - 0.3 * u], [x + w + 1.2 * u, ty - 0.3 * u]], 0.38 * u, { smooth: false, taper: [0.02, 0.1], seed: `${seed}x` });
  if (mark) {
    // a plain ring, left white
    const mx = x + 0.3 * u + w * 0.5 + ripple(0.18) * 0.5, my = ty + w * 0.62, r = w * 0.3;
    carve(pl.white, Array.from({ length: 32 }, (_, i) => [mx + Math.cos((i / 32) * TAU) * r * 0.8, my + Math.sin((i / 32) * TAU) * r * 0.8]), r * 0.36, { closed: true, seed: `${seed}m`, jitter: 0.05 });
  }
  return { x: x + 0.3 * u, y: ty, w, cloth: [ty, by] };
}

/** A paper lantern (chōchin): an oval of `colour` with ribs, dark caps, hanging from (x, y). */
export function lantern(pl, x, y, r, { colour = PAL.beni, u = 10, seed = 'lantern', swing = 0 } = {}) {
  const cy = y + r * 1.45, cx = x + Math.sin(swing) * r * 0.6;
  stroke(pl.key, x, y, cx, cy - r * 1.05, 0.07 * u, { seed: `${seed}c`, taper: [0, 0] });
  const body = oval(new Path2D(), cx, cy, r * 0.8, r);
  pl.add(colour, body, { round: [cx, cy, r], a: [0.65, 1] });
  for (let i = -3; i <= 3; i++) {
    const yy = cy + (i / 4) * r, half = 0.8 * r * Math.sqrt(1 - Math.pow(i / 4, 2));
    carve(pl.key, [[cx - half, yy], [cx, yy + r * 0.06], [cx + half, yy]], 0.06 * u, { seed: `${seed}r${i}`, taper: [0.2, 0.2] });
  }
  pl.add(PAL.sumi, box(new Path2D(), cx - r * 0.42, cy - r * 1.08, r * 0.84, r * 0.16), { alpha: 0.9 });
  pl.add(PAL.sumi, box(new Path2D(), cx - r * 0.42, cy + r * 0.92, r * 0.84, r * 0.16), { alpha: 0.9 });
  carve(pl.key, Array.from({ length: 24 }, (_, i) => [cx + Math.cos((i / 24) * TAU) * r * 0.8, cy + Math.sin((i / 24) * TAU) * r]), 0.1 * u, { closed: true, seed: `${seed}o` });
}

/** An arched wooden bridge (taiko-bashi) from x0 to x1 over water at y, `rise` high, in front of what was added before it. Returns its deck's y(x). */
export function bridge(pl, x0, x1, y, rise, { u = 10, seed = 'bridge', wood = PAL.cha } = {}) {
  const deck = x => y - rise * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
  const top = [], bot = [];
  for (let i = 0; i <= 24; i++) { const x = lerp(x0, x1, i / 24); top.push([x, deck(x) - 0.9 * u]); bot.push([x, deck(x) + 0.6 * u]); }
  const p = poly(new Path2D(), [...top, ...reversed(bot)]);
  const sil = new Path2D(); sil.addPath(p);
  for (let i = 1; i < 5; i++) { const x = lerp(x0, x1, i / 5); box(sil, x - 0.4 * u, deck(x) + 0.6 * u, 0.8 * u, y + 2 * u - deck(x)); }
  pl.front(sil);
  pl.add(wood, p, { alpha: 0.9 });
  carve(pl.key, top, 0.15 * u, { seed: `${seed}t`, smooth: false, taper: [0, 0] });
  carve(pl.key, bot, 0.15 * u, { seed: `${seed}b`, smooth: false, taper: [0, 0] });
  // the rail
  const rail = top.map(([x, yy]) => [x, yy - 2.6 * u]);
  carve(pl.key, rail, 0.22 * u, { seed: `${seed}r`, smooth: false, taper: [0, 0] });
  for (let i = 0; i <= 8; i++) { const x = lerp(x0 + 1 * u, x1 - 1 * u, i / 8); stroke(pl.key, x, deck(x) - 0.9 * u, x, deck(x) - 3.4 * u, 0.2 * u, { seed: `${seed}p${i}`, taper: [0, 0] }); }
  // the piers
  for (let i = 1; i < 5; i++) { const x = lerp(x0, x1, i / 5); const pp = box(new Path2D(), x - 0.4 * u, deck(x) + 0.6 * u, 0.8 * u, y + 2 * u - deck(x)); pl.add(wood, pp, { alpha: 0.75 }); boxLine(pl.key, x - 0.4 * u, deck(x) + 0.6 * u, 0.8 * u, y + 2 * u - deck(x), 0.1 * u, `${seed}pi${i}`); }
  return deck;
}

// ---------------------------------------------------------------- the sheet's furniture

/**
 * A cartouche for a title: a box of `colour` with a heavy and a fine rule, and an optional band
 * along its top (`band` px) in `bandColour` patterned with small diamonds. Returns the text area.
 */
export function cartouche(pl, { x, y, w, h, colour = PAL.kihada, a = 0.7, band = 0, bandColour = PAL.beni, u = 10, seed = 'cart', double = true, skip = 0 }) {
  pl.add(colour, box(new Path2D(), x, y, w, h), { fade: [0, y, 0, y + h], a: [a, a * 0.6], ease: 1 });
  boxLine(pl.key, x, y, w, h, 0.32 * u, `${seed}o`);
  const g = 0.55 * u;
  if (double) boxLine(pl.key, x + g, y + g, w - 2 * g, h - 2 * g, 0.12 * u, `${seed}i`);
  let ty = y + g;
  if (band > 0) {
    pl.add(bandColour, box(new Path2D(), x + g, y + g, w - 2 * g, band), { alpha: 0.85 });
    carve(pl.key, [[x + g, y + g + band], [x + w - g, y + g + band]], 0.12 * u, { smooth: false, seed: `${seed}bl`, taper: [0, 0] });
    const step = band * 0.9, n = Math.floor((w - 2 * g) / step);
    const x0 = x + g + ((w - 2 * g) - n * step) / 2;
    for (let i = 0; i < n; i++) {
      const cx = x0 + (i + 0.5) * step, cy = y + g + band / 2, r = band * 0.28;
      if (Math.abs(cx - (x + w / 2)) < skip / 2 + step * 0.6) continue;
      poly(pl.white, [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
    }
    ty += band;
  }
  return { x: x + g, y: ty, w: w - 2 * g, h: y + h - g - ty };
}

/**
 * A printer's seal: a rounded square of `colour` at (x, y), `s` across, with the house's own mark
 * left white: a sun over three waves inside a fine frame (no real seal's text).
 */
export function seal(pl, x, y, s, { colour = PAL.beni, u = 10, seed = 'seal' } = {}) {
  const r = s * 0.18, p = new Path2D();
  p.moveTo(x + r, y); p.lineTo(x + s - r, y); p.quadraticCurveTo(x + s, y, x + s, y + r); p.lineTo(x + s, y + s - r);
  p.quadraticCurveTo(x + s, y + s, x + s - r, y + s); p.lineTo(x + r, y + s); p.quadraticCurveTo(x, y + s, x, y + s - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
  pl.add(colour, p, { alpha: 0.95 });
  const f = s * 0.11, w = s * 0.065;
  carve(pl.white, [[x + f, y + f], [x + s - f, y + f], [x + s - f, y + s - f], [x + f, y + s - f]], w * 0.8, { closed: true, smooth: false, seed: `${seed}f`, jitter: 0.25 });
  oval(pl.white, x + s * 0.5, y + s * 0.37, s * 0.12, s * 0.12);
  for (let k = 0; k < 3; k++) {
    const yy = y + s * (0.6 + k * 0.105);
    carve(pl.white, [[x + s * 0.25, yy], [x + s * 0.375, yy - s * 0.045], [x + s * 0.5, yy], [x + s * 0.625, yy - s * 0.045], [x + s * 0.75, yy]], w, { seed: `${seed}w${k}`, taper: [0.2, 0.2] });
  }
  return p;
}
