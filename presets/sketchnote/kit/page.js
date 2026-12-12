/**
 * sketchnote medium: notes taken on a dotted notebook page with a black fineliner, a
 * cool grey marker for shadows and one or two colour markers.
 *
 * A scene is one page in page units (1 unit = 1 px of the frame when the camera is at zoom 1;
 * `u` is 1 vmin). Everything on it is laid down in order by a sequencer (`seq()`): pen strokes
 * grow along their length at a hand's pace, marker fills are laid pass by pass in a zigzag that
 * never lifts, paper knockouts let a banner or a bubble sit on top of a line. A camera (`cam()`)
 * looks at the page: it rides from note to note and pulls back to the whole page.
 *
 * - The fineliner (`line()`, `ribbon()`): a path resampled and pushed off its course by a slow
 *   drift and a fine tremor, drawn as a ribbon whose width breathes a little with the pressure
 *   and tapers where the pen lifts; closed shapes start anywhere and overshoot their start.
 * - The marker (`marker()`, `swash()`): a chisel nib laid in translucent passes that overlap
 *   (multiply), so a fill is streaky and darker where passes cross and where the nib turns; the
 *   passes stop short of the line here and run over it there, leaving white at the edges.
 * - The paper (`page()`): warm white with a printed dot grid and a tooth that sits on the page,
 *   not on the screen, so it travels with the camera.
 *
 * Every function is a pure function of its arguments and `time`: nothing is kept between
 * frames except geometry built once per layout.
 */
import { random } from '/runtime/scene.js';
import { hash } from './hand.js';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Easings. `hand` is a stroke's pace: slow to land, fast in the middle, slow to lift. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outQuint: t => 1 - Math.pow(1 - t, 5),
  inOutQuint: t => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  hand: t => t - Math.sin(TAU * t) / TAU * 0.7,
};

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.5, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

// ---------------------------------------------------------------- frame and colours

/** The format's measures: `u` is 1 vmin; `wide` (16:9), `tall` (9:16), else square. */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { W: width, H: height, u, wide: a > 1.2, tall: a < 0.8, square: a >= 0.8 && a <= 1.2, cx: width / 2, cy: height / 2 };
}

const css = () => getComputedStyle(document.documentElement);
/** The theme's colours (kit/theme.css). Markers are pigments laid with multiply. */
export function tokens() {
  const s = css(), v = (n, d) => s.getPropertyValue(`--${n}`).trim() || d;
  return {
    paper: v('paper', '#fbfaf5'), dot: v('dot', '#cdc8bb'), ink: v('ink', '#17171a'), note: v('note', '#4a4843'),
    grey: v('grey', '#8b919c'), accent: v('accent', '#ffb21c'), accent2: v('accent2', '#14a29b'), tooth: v('tooth', '#e9e4d8'),
  };
}

/** The marker colours: pigment and how much one pass lays (0…1). */
export const MARKERS = {
  grey: { strength: 0.42 },
  accent: { strength: 0.62 },
  accent2: { strength: 0.56 },
  pale: { strength: 0.22, base: 'grey' },
};

// ---------------------------------------------------------------- geometry

/** Resamples a polyline to points `step` apart (keeps the ends). */
export function resample(pts, step) {
  if (pts.length < 2) return pts.map(p => p.slice());
  const out = [pts[0].slice()];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = step - carry;
    while (s <= d) { out.push([a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d]); s += step; }
    carry = d - (s - step);
  }
  const e = pts[pts.length - 1], l = out[out.length - 1];
  if (Math.hypot(e[0] - l[0], e[1] - l[1]) > step * 0.2) out.push(e.slice());
  return out;
}

export function length(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/** Smooth 1D noise in −1…1 at position x (period-free), seeded. */
export function noise1(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return lerp(hash(seed, i) * 2 - 1, hash(seed, i + 1) * 2 - 1, s);
}
const fbm = (seed, x) => noise1(seed, x) * 0.7 + noise1(`${seed}b`, x * 2.3) * 0.3;

export function bbox(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, x1, y1 };
}

export const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export function pathOf(pts, close = true) {
  const p = new Path2D();
  if (!pts.length) return p;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
  return p;
}

// ---------------------------------------------------------------- the fineliner

/**
 * One stroke of the fineliner along `pts` (page units). Options: w (width), wob (hand wobble,
 * 1 = normal), closed (a loop: starts at `start` 0…1 round it and runs `lap` past its start),
 * bow (a slight belly, in units), taper (thinner where the pen lifts), seed, u (1 vmin; sets
 * the wobble's scale). Returns {p, cum, len, w} ready for ribbon().
 */
export function line(pts, { w = 2.4, wob = 1, closed = false, lap = 0.06, start = null, bow = 0, taper = 1, seed = 'l', u = 10.8, dash = null } = {}) {
  if (!pts || !pts.length) pts = [[0, 0]];
  if (pts.length < 2) pts = [pts[0], [pts[0][0] + 0.01, pts[0][1] + 0.01]];
  let q = resample(closed ? [...pts, pts[0]] : pts, Math.max(0.9, Math.min(0.32 * u, w * 0.8)));
  if (closed && q.length > 3) {
    // a loop drawn by hand starts somewhere and runs on a little past its start
    const n = q.length - 1, st = Math.floor((start ?? hash(seed, 'st')) * n) % n;
    const ring = q.slice(0, n);
    const ordered = [...ring.slice(st), ...ring.slice(0, st)];
    const over = Math.max(1, Math.floor(n * lap * (0.6 + 0.8 * hash(seed, 'lap'))));
    q = [...ordered, ...ordered.slice(0, over + 1)];
  }
  const n = q.length;
  const L = length(q) || 1;
  if (n > 2 && (wob > 0 || bow)) {
    let s = 0;
    const b = bow * (hash(seed, 'bow') < 0.5 ? -1 : 1);
    const lap0 = closed ? L * 0.04 : 0;
    q = q.map((p, i) => {
      const a = q[Math.max(0, i - 1)], c = q[Math.min(n - 1, i + 1)];
      const tx = c[0] - a[0], ty = c[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      if (i) s += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]);
      // a slow drift, a fine tremor; on a loop the overshoot wanders a little outward
      let off = wob * u * (0.11 * fbm(seed, s / (9 * u)) + 0.022 * noise1(`${seed}t`, s / (0.9 * u))) + b * Math.sin(Math.PI * s / L);
      if (closed && s > L - lap0) off += wob * u * 0.25 * ((s - (L - lap0)) / lap0);
      return [p[0] - ty / tl * off, p[1] + tx / tl * off];
    });
  }
  const p = new Float32Array(q.length * 2), cum = new Float32Array(q.length);
  q.forEach((v, i) => { p[2 * i] = v[0]; p[2 * i + 1] = v[1]; if (i) cum[i] = cum[i - 1] + Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]); });
  return { p, cum, len: cum[q.length - 1] || 0.01, w, taper, seed, dash };
}

/** Adds the first `L` units of a stroke to the current path as a ribbon of fineliner ink. */
export function ribbon(g, s, L) {
  const { p, cum } = s, n = cum.length;
  if (L <= 0) return;
  const w = s.w;
  if (s.len < w * 1.1 || n < 2) { g.moveTo(p[0] + w * 0.55, p[1]); g.arc(p[0], p[1], w * 0.55, 0, TAU); return; }
  if (s.dash) { dashes(g, s, L); return; }
  let m = n;
  for (let i = 1; i < n; i++) if (cum[i] >= L) { m = i + 1; break; }
  const X = [], Y = [], H = [];
  for (let i = 0; i < m; i++) {
    let x = p[2 * i], y = p[2 * i + 1], d = cum[i];
    if (i === m - 1 && cum[i] > L) {
      const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      x = lerp(p[2 * i - 2], x, k); y = lerp(p[2 * i - 1], y, k); d = L;
    }
    X.push(x); Y.push(y);
    // pressure breathes along the line; the pen lands a touch heavy and lifts thin
    const press = 1 + 0.13 * noise1(`${s.seed}w`, d / (w * 9));
    const land = 1 + 0.18 * Math.max(0, 1 - d / (w * 1.6));
    const lift = 1 - 0.42 * s.taper * clamp((d - (s.len - w * 4)) / (w * 4));
    // A fineliner pressed into a bend leaves a bead on the inside. Use
    // neighbours from the full stroke so earlier points hold as the pen moves.
    const a = 2 * Math.max(0, i - 2), b = 2 * Math.min(n - 1, i + 2);
    const dx = p[2 * i] - p[a], dy = p[2 * i + 1] - p[a + 1];
    const ex = p[b] - p[2 * i], ey = p[b + 1] - p[2 * i + 1];
    const turn = (dx * ey - dy * ex) / (Math.hypot(dx, dy) * Math.hypot(ex, ey) || 1);
    const r = w * .5 * press * land * lift;
    const pull = .16 * r * turn / (Math.hypot(dx + ex, dy + ey) || 1);
    X[i] -= (dy + ey) * pull; Y[i] += (dx + ex) * pull;
    H.push(r * (1 + .2 * Math.abs(turn)));
  }
  const N = X.length, nx = new Array(N), ny = new Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    const tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
    nx[i] = -ty / tl; ny[i] = tx / tl;
  }
  g.moveTo(X[0] + nx[0] * H[0], Y[0] + ny[0] * H[0]);
  for (let i = 1; i < N; i++) g.lineTo(X[i] + nx[i] * H[i], Y[i] + ny[i] * H[i]);
  const ae = Math.atan2(ny[N - 1], nx[N - 1]);
  g.arc(X[N - 1], Y[N - 1], H[N - 1], ae, ae - Math.PI, true);
  for (let i = N - 2; i >= 0; i--) g.lineTo(X[i] - nx[i] * H[i], Y[i] - ny[i] * H[i]);
  const as = Math.atan2(-ny[0], -nx[0]);
  g.arc(X[0], Y[0], H[0], as, as - Math.PI, true);
  g.closePath();
}

// a dashed stroke: short ribbons, each a little uneven
function dashes(g, s, L) {
  const [on, off] = s.dash;
  let a = 0, k = 0;
  while (a < L) {
    const len = on * (0.85 + 0.3 * hash(s.seed, 'd', k));
    const b = Math.min(L, a + len);
    if (b - a > 0.3) ribbon(g, sub(s, a, b), b - a);
    a = b + off; k++;
  }
}

/** A piece of a stroke between arc lengths a and b, as a stroke of its own. */
export function sub(s, a, b) {
  const pts = [];
  pts.push(pointAt(s, a));
  for (let i = 0; i < s.cum.length; i++) if (s.cum[i] > a && s.cum[i] < b) pts.push([s.p[2 * i], s.p[2 * i + 1]]);
  pts.push(pointAt(s, b));
  const p = new Float32Array(pts.length * 2), cum = new Float32Array(pts.length);
  pts.forEach((v, i) => { p[2 * i] = v[0]; p[2 * i + 1] = v[1]; if (i) cum[i] = cum[i - 1] + Math.hypot(v[0] - pts[i - 1][0], v[1] - pts[i - 1][1]); });
  return { p, cum, len: cum[pts.length - 1] || 0.01, w: s.w, taper: 0.4, seed: `${s.seed}${a.toFixed(1)}` };
}

/** The point at arc length L along a stroke. */
export function pointAt(s, L) {
  const { p, cum } = s, n = cum.length;
  L = clamp(L, 0, s.len);
  let i = 1;
  while (i < n - 1 && cum[i] < L) i++;
  const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
  return [lerp(p[2 * i - 2], p[2 * i], k), lerp(p[2 * i - 1], p[2 * i + 1], k)];
}

// ---------------------------------------------------------------- the marker

/** Where a line at height y (in the rotated frame) crosses a polygon: sorted x values. */
function crossings(rp, y) {
  const xs = [];
  for (let i = 0, j = rp.length - 1; i < rp.length; j = i++) {
    const a = rp[i], b = rp[j];
    if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
  }
  return xs.sort((p, q) => p - q);
}

/**
 * A marker fill of the polygon `poly` (page units): passes of a chisel nib `w` wide at `angle`
 * (radians), laid back and forth without lifting, each pass a little short of the outline or a
 * little over it (`loose`, 0…1), so white shows at the edges. `colour` is a marker name
 * (`grey`, `accent`, `accent2`, `pale`), `clip` an optional list of polygons: [keep, cut…] (the
 * fill only lands inside the first and outside the others: crescents and shadows), `seed`.
 * Returns a fill ready for drawFill(): {passes, len, colour, w}.
 */
export function marker(poly, { colour = 'accent', w = 16, angle = -0.6, loose = 1, gap = 0.82, seed = 'm', clip = null, strength = 1, inset = 0.1 } = {}) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const rot = ([x, y]) => [x * c + y * s, -x * s + y * c];
  const back = ([x, y]) => [x * c - y * s, x * s + y * c];
  const rp = poly.map(rot);
  const ys = rp.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const step = w * gap, count = Math.max(1, Math.round((y1 - y0 - w * 0.3) / step));
  const pitch = (y1 - y0 - w * 0.3) / count;
  const passes = [], rows = [];
  let dir = 1;
  for (let i = 0; i <= count; i++) {
    // the hand does not space its passes evenly: some overlap more, a few leave a hairline
    const y = y0 + w * 0.15 + pitch * i + (hash(seed, 'py', i) - 0.5) * w * 0.3;
    const xs = crossings(rp, y);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      let a = xs[k], b = xs[k + 1];
      const span = b - a;
      if (span < w * 0.25) continue;
      // the nib stops short (white at the edge) or runs a little over the line
      const ia = (hash(seed, 'a', i, k) - 0.4) * w * 0.4 * loose + w * inset;
      const ib = (hash(seed, 'b', i, k) - 0.4) * w * 0.4 * loose + w * inset;
      a += Math.min(ia, span * 0.3); b -= Math.min(ib, span * 0.3);
      if (b - a < w * 0.2) continue;
      const tilt = (hash(seed, 't', i) - 0.5) * w * 0.18;
      const A = back([a, y - tilt]), B = back([b, y + tilt]);
      passes.push(dir > 0 ? [A, B] : [B, A]);
      rows.push(i);
      dir = -dir;
    }
  }
  let len = 0;
  const cum = [];
  passes.forEach((ps, i) => {
    if (i) len += Math.hypot(ps[0][0] - passes[i - 1][1][0], ps[0][1] - passes[i - 1][1][1]) * 0.6;
    const l = Math.hypot(ps[1][0] - ps[0][0], ps[1][1] - ps[0][1]);
    cum.push([len, len + l]);
    len += l;
  });
  return { kind: 'marker', passes, rows, cum, len: len || 1, colour, w, angle, clip, strength, seed };
}

/** A single marker stroke along a path (a swash under a word, a ray, a loop round a number). */
export function swash(pts, { colour = 'accent', w = 14, seed = 'sw', strength = 1, u = 10.8 } = {}) {
  const s = line(pts, { w, wob: 0.5, seed, u, taper: 0 });
  return { kind: 'swash', s, len: s.len, colour, w, strength, seed };
}

/**
 * Draws a marker fill (or swash) as far as `k` (0…1) of its passes. `g` has the page transform
 * set. The passes are laid with multiply, so overlaps and turns come out darker.
 */
export function drawFill(g, f, k, C, { alpha = 1 } = {}) {
  if (k <= 0) return;
  const M = MARKERS[f.colour] ?? MARKERS.accent;
  const hex = C[M.base ?? f.colour] ?? f.colour;
  const a = clamp(M.strength * f.strength * alpha, 0, 1);
  g.save();
  if (f.clip) {
    g.clip(pathOf(f.clip[0]));
    if (f.clip.length > 1) {
      // the cuts as holes in a sheet far larger than the page: the edge of the first outline is
      // not part of this path, so no seam of half-covered pixels runs along it inside a cut
      const p = new Path2D();
      p.rect(-1e6, -1e6, 2e6, 2e6);
      for (let i = 1; i < f.clip.length; i++) p.addPath(pathOf(f.clip[i]));
      g.clip(p, 'evenodd');
    }
  }
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = hex;
  g.strokeStyle = hex;
  if (f.kind === 'swash') {
    g.globalAlpha = a;
    g.beginPath(); ribbonFlat(g, f.s, f.len * k); g.fill();
    // a faint darker trace along one edge, where the felt pressed hardest
    g.globalAlpha = a * 0.35;
    g.beginPath(); ribbonFlat(g, f.s, f.len * k, 0.18, 0.42); g.fill();
    g.restore();
    return;
  }
  const L = f.len * k, w = f.w;
  // one coat: the passes as one shape, so the colour is even where the nib went once; the
  // darker streaks are laid on purpose: the turns at the edges, a felt line along some
  // passes, a second touch on a few
  const body = new Path2D(), turns = new Path2D(), streak = new Path2D(), coat = new Path2D();
  for (let i = 0; i < f.passes.length; i++) {
    const [c0, c1] = f.cum[i];
    if (c0 >= L) break;
    const [A, B0] = f.passes[i];
    const t = clamp((L - c0) / (c1 - c0 || 1));
    const B = [lerp(A[0], B0[0], t), lerp(A[1], B0[1], t)];
    const h = hash(f.seed, 'band', i);
    band(body, A, B, w * (0.94 + 0.12 * hash(f.seed, 'bw', i)), h);
    if (h < 0.55) band(streak, ...offsetPass(A, B, w * (h - 0.27) * 1.2), w * 0.07, 0.5);
    if (hash(f.seed, 'coat', i) < 0.22) band(coat, ...offsetPass(A, B, w * 0.18 * (h - 0.5)), w * 0.55, h);
    // the turn to the next pass: the nib does not lift, a narrow trace along the edge
    if (i + 1 < f.passes.length && L > c1) {
      const N = f.passes[i + 1][0], tt = clamp((L - c1) / ((f.cum[i + 1][0] - c1) || 1));
      const T = [lerp(B0[0], N[0], tt), lerp(B0[1], N[1], tt)];
      // Lift over concavities. A continuous turn across a cut would paint a
      // stripe through the gap between two arms of the same symbol.
      if ((!f.rows || f.rows[i] !== f.rows[i + 1]) && Math.hypot(N[0] - B0[0], N[1] - B0[1]) < 1.65 * w) {
        band(turns, B0, T, w * .42, h);
      }
    }
  }
  g.globalAlpha = a; g.fill(body);
  g.globalAlpha = a * 0.5; g.fill(turns);
  g.globalAlpha = a * 0.42; g.fill(coat);
  g.globalAlpha = a * 0.3; g.fill(streak);
  g.restore();
}

function offsetPass(A, B, o) {
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * o, ny = dx / l * o;
  return [[A[0] + nx, A[1] + ny], [B[0] + nx, B[1] + ny]];
}

// a band of the chisel nib from A to B, added to path `g`: the ends a little rounded, one corner
// further on than the other
function band(g, A, B, w, h) {
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy);
  if (l < 0.5) return;
  const ux = dx / l, uy = dy / l, nx = -uy * w / 2, ny = ux * w / 2;
  const cut = w * 0.16 * (h - 0.5), r = Math.min(w * 0.32, l * 0.3);
  const a0 = [A[0] + nx + ux * cut, A[1] + ny + uy * cut], b0 = [B[0] + nx + ux * cut, B[1] + ny + uy * cut];
  const b1 = [B[0] - nx - ux * cut, B[1] - ny - uy * cut], a1 = [A[0] - nx - ux * cut, A[1] - ny - uy * cut];
  g.moveTo(a0[0] + ux * r, a0[1] + uy * r);
  g.lineTo(b0[0] - ux * r, b0[1] - uy * r);
  g.quadraticCurveTo(b0[0], b0[1], B[0] + ux * r * 0.5, B[1] + uy * r * 0.5);
  g.quadraticCurveTo(b1[0], b1[1], b1[0] - ux * r, b1[1] - uy * r);
  g.lineTo(a1[0] + ux * r, a1[1] + uy * r);
  g.quadraticCurveTo(a1[0], a1[1], A[0] - ux * r * 0.5, A[1] - uy * r * 0.5);
  g.quadraticCurveTo(a0[0], a0[1], a0[0] + ux * r, a0[1] + uy * r);
  g.closePath();
}

// a flat ribbon of constant width (the marker's swash), or a strip of it between two edge
// fractions (−0.5…0.5 across)
function ribbonFlat(g, s, L, e0 = -0.5, e1 = 0.5) {
  const { p, cum } = s, n = cum.length;
  if (L <= 0 || n < 2) return;
  const X = [], Y = [];
  for (let i = 0; i < n; i++) {
    if (cum[i] > L) {
      const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      X.push(lerp(p[2 * i - 2], p[2 * i], k)); Y.push(lerp(p[2 * i - 1], p[2 * i + 1], k));
      break;
    }
    X.push(p[2 * i]); Y.push(p[2 * i + 1]);
  }
  const N = X.length, w = s.w;
  if (N < 2) return;
  const nrm = i => {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    const tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
    return [-ty / tl, tx / tl];
  };
  for (let i = 0; i < N; i++) { const [nx, ny] = nrm(i); g[i ? 'lineTo' : 'moveTo'](X[i] + nx * w * e1, Y[i] + ny * w * e1); }
  for (let i = N - 1; i >= 0; i--) { const [nx, ny] = nrm(i); g.lineTo(X[i] + nx * w * e0, Y[i] + ny * w * e0); }
  g.closePath();
}

// ---------------------------------------------------------------- the page

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

// the paper's tooth: fine fibres and a soft mottle, near white, laid with multiply
function toothTile(seed, size = 384) {
  const c = canvas2d(size, size), g = c.getContext('2d');
  const img = g.createImageData(size, size), d = img.data;
  const R = (i) => random(seed, i);
  // value noise at two scales, wrapped so the tile repeats without a seam
  const grid = (n, k) => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = R(k * 100000 + i); return a; };
  const g1 = grid(12, 1), g2 = grid(48, 2);
  const smp = (gr, n, x, y) => {
    const fx = x * n / size, fy = y * n / size, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (i, j) => gr[((iy + j) % n) * n + ((ix + i) % n)];
    return lerp(lerp(v(0, 0), v(1, 0), sx), lerp(v(0, 1), v(1, 1), sx), sy);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const v = 255 - 7 * smp(g1, 12, x, y) - 7 * smp(g2, 48, x, y) - 5 * R(3e6 + y * size + x);
    d[i] = v; d[i + 1] = v; d[i + 2] = v - 1; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // a few long fibres
  g.lineCap = 'round';
  for (let k = 0; k < 90; k++) {
    const x = R(5e6 + k) * size, y = R(6e6 + k) * size, a = R(7e6 + k) * TAU, l = 6 + 22 * R(8e6 + k);
    g.strokeStyle = `rgba(150,140,120,${0.05 + 0.06 * R(9e6 + k)})`;
    g.lineWidth = 0.6;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + 3, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
    }
  }
  return c;
}

const TILES = new Map();

/**
 * The page: a canvas of the frame's size, a camera and the paper. `begin(time, cam)` lays the
 * paper under the camera (`cam` {x, y, z}: the page point in the frame's centre and the zoom),
 * `draw(items, time)` the notes, `end()` the paper's tooth over everything.
 * `P.g` is the 2D context with the page transform set; `P.screen(x, y)` maps a page point to
 * the frame, `P.box(x, y, w, h)` a page box to a frame box, `P.proxy(el, box, text)` lays a
 * transparent text over its written words for Studio.
 */
export function page(canvas, { width, height, seed = 'page', pitch = 3, grid = 'dots' } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const F = frame(width, height), C = tokens(), u = F.u;
  const key = `${seed}`;
  if (!TILES.has(key)) TILES.set(key, toothTile(seed));
  const tooth = g.createPattern(TILES.get(key), 'repeat');
  const scratch = [canvas2d(width, height), canvas2d(width, height), canvas2d(width, height)];
  const P = {
    F, C, u, g, W: width, H: height, cam: { x: width / 2, y: height / 2, z: 1 }, z: 1, ox: 0, oy: 0, seed, pitch: pitch * u, grid, scratch,
    /** Sets the camera and lays the paper. */
    begin(time, cam = null) {
      P.time = time;
      P.cam = cam ?? { x: width / 2, y: height / 2, z: 1 };
      P.z = P.cam.z; P.ox = width / 2 - P.cam.x * P.z; P.oy = height / 2 - P.cam.y * P.z;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = C.paper; g.fillRect(0, 0, width, height);
      P.world();
      P.dots(P.view());
    },
    /** The page transform on the context. */
    world() { g.setTransform(P.z, 0, 0, P.z, P.ox, P.oy); },
    /** The page area in view: {x0, y0, x1, y1}. */
    view() { return { x0: -P.ox / P.z, y0: -P.oy / P.z, x1: (width - P.ox) / P.z, y1: (height - P.oy) / P.z }; },
    /** The printed dot grid (or a plain page) inside a page box. */
    dots(v) {
      if (P.grid !== 'dots') return;
      const p = P.pitch, r = Math.max(0.55 / P.z, 0.12 * u);
      g.fillStyle = C.dot;
      g.beginPath();
      const i0 = Math.floor(v.x0 / p), i1 = Math.ceil(v.x1 / p), j0 = Math.floor(v.y0 / p), j1 = Math.ceil(v.y1 / p);
      if ((i1 - i0) * (j1 - j0) > 40000) return;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * p, y = (j + 0.5) * p;
        g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
      }
      g.fill();
    },
    /** Paper over a polygon: what sits on top hides the lines under it; the dots stay. */
    knock(poly) {
      const b = bbox(poly);
      g.save();
      g.clip(pathOf(poly));
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = C.paper;
      g.fill(pathOf(poly));
      P.dots({ x0: b.x - P.pitch, y0: b.y - P.pitch, x1: b.x1 + P.pitch, y1: b.y1 + P.pitch });
      g.restore();
    },
    screen(x, y) { return [x * P.z + P.ox, y * P.z + P.oy]; },
    box(x, y, w, h) { const [sx, sy] = P.screen(x, y); return { x: sx, y: sy, w: w * P.z, h: h * P.z }; },
    /** The tooth of the paper over everything, anchored to the page; `smear` (px) blurs a whip. */
    end({ vignette = 0.05, smear = P.smear ?? 0 } = {}) {
      if (Math.abs(smear) > 0.5) {
        // a fast pan: the picture laid half over itself, shifted by half the smear, then a quarter,
        // and so on; six passes give a blur of 64 steps along the way the page moves
        const c = scratch[2], sg = c.getContext('2d');
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        for (let d = smear / 2, i = 0; i < 6 && Math.abs(d) >= 0.5; i++, d /= 2) {
          sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'copy'; sg.globalAlpha = 1;
          sg.drawImage(canvas, 0, 0);
          g.globalAlpha = 0.5;
          g.drawImage(c, d, 0);
        }
        g.restore();
      }
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'multiply';
      tooth.setTransform(new DOMMatrix([P.z, 0, 0, P.z, P.ox, P.oy]));
      g.fillStyle = tooth;
      g.globalAlpha = 0.9;
      g.fillRect(0, 0, width, height);
      if (vignette > 0) {
        // the light on a desk: a touch darker toward the corners
        const rg = g.createRadialGradient(width * 0.42, height * 0.38, Math.min(width, height) * 0.2, width / 2, height / 2, Math.hypot(width, height) * 0.62);
        rg.addColorStop(0, 'rgba(255,255,255,1)');
        rg.addColorStop(1, `rgba(${Math.round(255 * (1 - vignette))},${Math.round(255 * (1 - vignette))},${Math.round(255 * (1 - vignette * 1.15))},1)`);
        g.globalAlpha = 1;
        g.fillStyle = rg;
        g.fillRect(0, 0, width, height);
      }
      g.restore();
    },
    /** Lays a transparent HTML text over its written words (Studio finds and edits them). */
    proxy(el, box, text) {
      if (!el) return;
      if (text !== undefined && el.dataset.text !== text) { el.textContent = text; el.dataset.text = text; }
      if (!box) { el.style.display = 'none'; return; }
      el.style.display = '';
      const [x, y] = P.screen(box.x, box.y);
      el.style.left = `${x.toFixed(1)}px`; el.style.top = `${y.toFixed(1)}px`;
      el.style.width = `${Math.max(4, box.w * P.z).toFixed(1)}px`;
      el.style.height = `${Math.max(4, box.h * P.z).toFixed(1)}px`;
      el.style.fontSize = `${Math.max(6, (box.size ?? box.h * 0.5) * P.z).toFixed(1)}px`;
    },
  };
  return P;
}

const PAGES = new WeakMap();
/** page() kept per canvas and frame size (Studio may switch formats on the same document). */
export function pageFor(canvas, opts) {
  const k = `${opts.width}x${opts.height}/${opts.seed}/${opts.grid ?? 'dots'}`;
  const old = PAGES.get(canvas);
  if (old && old.k === k) return old.P;
  const P = page(canvas, opts);
  PAGES.set(canvas, { k, P });
  return P;
}

// ---------------------------------------------------------------- camera

/**
 * A camera from keys [{t, x, y, z}] (seconds, page point at the centre, zoom): eased between
 * keys, zoom on a log scale. A key with the time of the one before it jumps (a hard cut).
 */
export function cam(keys, time, easing = E.inOutSine) {
  if (!keys.length) return null;
  if (time <= keys[0].t) return { ...keys[0] };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (time < b.t) {
      const k = (b.ease ?? easing)(clamp((time - a.t) / ((b.t - a.t) || 1)));
      const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), k));
      // the centre moves in step with the zoom, so a pull-back does not swing
      const kz = Math.abs(Math.log(b.z / a.z)) > 0.05 ? (1 / z - 1 / a.z) / ((1 / b.z - 1 / a.z) || 1) : k;
      const kk = clamp(lerp(k, kz, 0.6));
      return { x: lerp(a.x, b.x, kk), y: lerp(a.y, b.y, kk), z };
    }
  }
  return { ...keys[keys.length - 1] };
}

/**
 * The exit: from `out` seconds the camera whips sideways off the notes onto clean paper in
 * 0.6 s (0 = no exit). Returns the camera; sets P.smear for end().
 */
export function whip(P, c, time, out) {
  P.smear = 0;
  if (!(out > 0) || time <= out) return c;
  const k = clamp((time - out) / 0.6);
  const e = E.inCubic(k), v = 3 * k * k;           // position and speed of the whip
  P.smear = v * P.W * 0.05 * (1 - k * 0.3);    // the trail is behind, to the right
  return { ...c, x: c.x + e * (P.W / c.z) * 1.4 };
}

// ---------------------------------------------------------------- sequence

/**
 * The note-taker's order and pace. `seq(at)` starts a cursor at `at` seconds; every call lays
 * marks one after the other and gives them their times. Marks draw in the order they are laid
 * (a later knockout hides what is under it), unless a `z` puts them above.
 *
 * - `q.pen(strokes, {speed, dur, gap})` fineliner strokes (from line()),
 * - `q.fill(fills, {dur, gap})` marker fills and swashes,
 * - `q.knock(poly)` paper over a polygon,
 * - `q.write(T, {lps, most, w})` a set text (hand.js `setText()`), at a hand's pace,
 * - `q.custom(draw, {dur})` anything else: draw(P, k) with k 0…1,
 * - `q.wait(s)`, `q.at(t)`, `q.time`.
 */
export function seq(at = 0, { u = 10.8 } = {}) {
  const q = {
    time: at, items: [], u, z: 0,
    /** The hand's speed: every duration laid from now on is multiplied by it (2 = half as fast). */
    pace: 0.62,
    wait(s) { q.time += s * q.pace; return q; },
    at(t) { q.time = t; return q; },
    push(it) { it.z = it.z ?? q.z; it.n = q.items.length; q.items.push(it); return it; },
    pen(strokes, { speed = 95 * u, dur = null, gap = 0.035, lift = 0.05, z, spread = false } = {}) {
      const list = [strokes].flat().filter(Boolean);
      const total = list.reduce((a, s) => a + s.len, 0) || 1;
      const k = (dur ? dur / (total / speed + lift * list.length) : 1) * q.pace;
      const start = q.time;
      q.time += gap * q.pace;
      if (spread && list.length > 1) {
        // many small marks at once (a field of dots, a hundred circles): they overlap in time
        const T = (dur ?? total / speed) * q.pace, each = Math.min(T * 0.5, Math.max(0.06, T * 4 / list.length));
        list.forEach((s, i) => q.push({ kind: 'ink', s, t0: q.time + (T - each) * i / (list.length - 1), t1: q.time + (T - each) * i / (list.length - 1) + each, z }));
        q.time += T;
        return { start, end: q.time };
      }
      for (const s of list) {
        const d = Math.max(0.012, (s.len / speed) * k);
        q.push({ kind: 'ink', s, t0: q.time, t1: q.time + d, z });
        q.time += d + lift * k;
      }
      return { start, end: q.time };
    },
    fill(fills, { dur = null, speed = 1500 * u, gap = 0.04, z, spread = false } = {}) {
      const list = [fills].flat().filter(Boolean);
      const start = q.time;
      q.time += gap * q.pace;
      const total = list.reduce((a, f) => a + f.len, 0) || 1;
      const T = (dur ?? Math.min(0.85, Math.max(0.12, total / speed))) * q.pace;
      if (spread && list.length > 1) {
        const each = Math.min(T * 0.5, Math.max(0.05, T * 4 / list.length));
        list.forEach((f, i) => q.push({ kind: 'fill', f, t0: q.time + (T - each) * i / (list.length - 1), t1: q.time + (T - each) * i / (list.length - 1) + each, z }));
        q.time += T;
        return { start, end: q.time };
      }
      for (const f of list) {
        const d = Math.max(0.03 * q.pace, T * f.len / total);
        q.push({ kind: 'fill', f, t0: q.time, t1: q.time + d, z });
        q.time += d;
      }
      return { start, end: q.time };
    },
    knock(poly, { z } = {}) { q.push({ kind: 'knock', poly, t0: q.time, t1: q.time, z }); return q; },
    /** Stretches (k > 1) or hurries (k < 1) everything laid so far, from time `from` on. */
    scale(k, from = 0) {
      const f = t => (t <= from ? t : from + (t - from) * k);
      for (const it of q.items) { it.t0 = f(it.t0); it.t1 = f(it.t1); }
      q.time = f(q.time);
      return f;
    },
    custom(draw, { dur = 0.5, gap = 0, z } = {}) {
      q.time += gap * q.pace;
      const it = q.push({ kind: 'custom', draw, t0: q.time, t1: q.time + dur * q.pace, z });
      q.time += dur * q.pace;
      return it;
    },
    /** Writes a set text at `lps` letters a second, never longer than `most` seconds. */
    write(T, { lps = 16, most = Infinity, w = null, gap = 0.05, z, wob = 0.35 } = {}) {
      const start = q.time + gap * q.pace;
      q.time = start;
      const width = w ?? Math.max(1.4, T.size * 0.13);
      let units = 0, prev = null;
      const plan = T.strokes.map(s => {
        const len = length(s.pts);
        const dur = 0.3 + Math.pow(len / T.size, 0.85);
        let pause = 0;
        if (prev) pause = s.line !== prev.line ? 2.4 : s.word !== prev.word ? 1.1 : s.letter !== prev.letter ? 0.4 : 0.18;
        units += dur + pause; prev = s;
        return { s, dur, pause };
      });
      const letters = new Set(T.strokes.map(s => s.letter)).size || 1;
      const k = Math.min(letters / lps, most) / (units || 1) * q.pace;
      const out = [];
      for (const { s, dur, pause } of plan) {
        q.time += pause * k;
        const st = line(s.pts, { w: s.dot ? width * 1.25 : width, wob, seed: `w${s.letter}.${s.pts[0][0].toFixed(1)}`, u: q.u * 0.6, taper: 0.7 });
        const it = q.push({ kind: 'ink', s: st, t0: q.time, t1: q.time + Math.max(0.006, dur * k), z, accent: s.accent, word: s.word });
        out.push(it);
        q.time = it.t1;
      }
      return { start, end: q.time, items: out };
    },
  };
  return q;
}

/** How far a mark has got at `time` (0…1): a pen stroke at a hand's pace, a fill evenly. */
export function progressOf(it, time) {
  if (time <= it.t0) return it.t1 === it.t0 && time >= it.t0 ? 1 : 0;
  if (time >= it.t1) return 1;
  const k = (time - it.t0) / (it.t1 - it.t0);
  return it.kind === 'ink' ? E.hand(k) : it.kind === 'fill' ? E.inOutSine(k) * 0.15 + k * 0.85 : k;
}

/**
 * Draws every mark of a sequence as far as it has got at `time`, in order (by `z`, then as
 * laid). Consecutive pen strokes share one fill. `fade` (0…1) lifts the whole drawing off for
 * an exit; `upTo` stops at a time (marks after it are not drawn: an exit that erases in
 * reverse).
 */
export function drawItems(P, items, time, { alpha = 1 } = {}) {
  const g = P.g, C = P.C;
  const list = items.filter(it => time >= it.t0);
  list.sort((a, b) => (a.z - b.z) || (a.n - b.n));
  P.world();
  let inkOpen = null;
  const flushInk = () => {
    if (!inkOpen) return;
    g.fill();
    inkOpen = null;
  };
  for (const it of list) {
    const k = progressOf(it, time);
    if (it.kind === 'ink') {
      const col = it.colour ? (C[it.colour] ?? it.colour) : C.ink;
      if (inkOpen !== col) {
        flushInk();
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = alpha;
        g.fillStyle = col;
        g.beginPath();
        inkOpen = col;
      }
      ribbon(g, it.s, it.s.len * k);
      continue;
    }
    flushInk();
    if (it.kind === 'fill') drawFill(g, it.f, k, C, { alpha });
    else if (it.kind === 'knock') { if (alpha > 0.99) P.knock(it.poly); }
    else if (it.kind === 'custom') { g.save(); g.globalAlpha = alpha; it.draw(P, k, time); g.restore(); P.world(); }
  }
  flushInk();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/**
 * Actors for `review` from page boxes [{id, x, y, w, h, always?}]: mapped to the frame, and
 * left out while the camera has them mostly out of view (a neighbour at the edge of a close-up
 * is not a cut-off actor), unless `always`.
 */
export function actorsOf(P, list) {
  const out = [];
  for (const a of list) {
    if (!a || !(a.w > 0) || !(a.h > 0)) continue;
    const b = P.box(a.x, a.y, a.w, a.h);
    const vx = Math.max(0, Math.min(b.x + b.w, P.W) - Math.max(b.x, 0)), vy = Math.max(0, Math.min(b.y + b.h, P.H) - Math.max(b.y, 0));
    const seen = (vx * vy) / (b.w * b.h);
    if (seen < 0.5 && !a.always) continue;
    if (seen <= 0) continue;
    out.push({ id: a.id, x: b.x, y: b.y, w: b.w, h: b.h });
  }
  return out;
}
