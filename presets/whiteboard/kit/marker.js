/**
 * whiteboard medium: dry-erase marker on a glossy white board, filmed by a camera that
 * travels along it.
 *
 * A scene is one board in the scene's own pixels (1 vmin = `u`). Lines are drawn on it stroke
 * by stroke by a floating marker (no hand), each stroke at a hand's pace: slow to land, fast in
 * the middle, slow to lift (`lesson().draw()`). A stroke is a ribbon of translucent ink: a
 * bullet or chisel nib, a touch of pooled ink where the nib lands, streaks where the felt runs
 * dry, darker where two lines cross; it wobbles a little along its length, as a hand does, and
 * never moves again once drawn. Writing is HTML in a marker print hand, revealed letter by
 * letter at the pen's front (`lesson().write()`), so Studio can edit it. The board carries the
 * ghosts of earlier lessons, the gloss of the room's lights, and in a wide shot its aluminium
 * frame, its tray and the wall (`board()`). The camera (`camera()`) is the only other thing
 * that moves, besides the pen, magnets, sticky notes, the eraser and drawings that are wiped
 * and drawn again a little further on (`stopMotion()`).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame. Nothing is accumulated between frames; textures are made once, seeded.
 *
 * Adapted from Lemo-Opuscar, styles/whiteboard/demo/engine/wb.js (MIT, Copyright (c) 2026
 * SecondFirst Pty Ltd, trading as LemoLab): resampling and Chaikin smoothing of a stroke, its
 * hand wobble along the normal, the chisel ribbon with its pressure ramp, the pen's hops
 * between strokes and its trips to a parking place off the frame, and the camera that zooms
 * on a log scale.
 */
import { random } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

export const TAU = Math.PI * 2;

// ---------------------------------------------------------------- time

/** Easings. `hand` is a stroke's pace: slow landing, fast middle, slow lift. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  smooth: t => t * t * (3 - 2 * t),
  smoother: t => t * t * t * (t * (t * 6 - 15) + 10),
  back: t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  hand: t => t - Math.sin(TAU * t) / TAU * 0.8,
};

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.4, easing = E.outCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** In at `at`, out at `out` (0 = stays): 0→1, then 1→0. */
export function life(time, at, out = 0, { dur = 0.4, outDur = 0.35, easeIn = E.outCubic, easeOut = E.inCubic } = {}) {
  const k = ramp(time, at, dur, easeIn);
  return out > 0 ? Math.min(k, 1 - ramp(time, out, outDur, easeOut)) : k;
}

/** Time held on the exposures of a stop-motion step (`fps` steps a second). */
export const onSteps = (time, fps = 8) => Math.floor(time * fps + 1e-6) / fps;

// ---------------------------------------------------------------- the frame

/** The format's measures: `u` is 1 vmin, `m` the margin; `wide` (16:9), `tall` (9:16), else square. */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, m: 7 * u, cx: width / 2, cy: height / 2 };
}

/** The theme's colours. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return {
    board: v('board', '#e9eceb'), boardLight: v('board-light', '#f5f7f6'), boardShade: v('board-shade', '#d9dddc'),
    wall: v('wall', '#d6d0c6'), frame: v('frame', '#c3c8cd'), ink: v('ink', '#23262b'), blue: v('blue', '#1f56b3'),
    red: v('red', '#d0322c'), green: v('green', '#1a8048'), ghost: v('ghost', '#8f99a3'), note: v('note', '#f4dc6a'),
    paper: v('paper', '#fbfaf6'),
  };
}

const rgbOf = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mixes two hex colours (t = 0 → a, 1 → b). */
export function mix(a, b, t) {
  const A = rgbOf(a), B = rgbOf(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(', ')})`;
}
const rgba = (hex, a) => { const [r, g, b] = rgbOf(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };

/** A small seeded generator for textures and layouts made once (not per frame). */
export function rng(seed) {
  let s = Math.floor(random(String(seed), 0) * 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = x => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), k); };

// The scene's vmin in pixels: strokes size their wobble and resampling by it.
let UNIT = 10.8;
/** Sets the unit (1 vmin in px) the shape builders measure in. `board()` calls it. */
export const setUnit = u => { UNIT = u; };

// ---------------------------------------------------------------- strokes

function resample(p, step) {
  const o = [p[0], p[1]];
  let carry = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1], d = Math.hypot(bx - ax, by - ay);
    let s = step - carry;
    while (s <= d) { o.push(ax + (bx - ax) * s / d, ay + (by - ay) * s / d); s += step; }
    carry = d - (s - step);
  }
  const n = p.length;
  if (Math.hypot(o[o.length - 2] - p[n - 2], o[o.length - 1] - p[n - 1]) > step * 0.25) o.push(p[n - 2], p[n - 1]);
  return o;
}

function chaikin(p, it = 1) {
  for (let k = 0; k < it; k++) {
    const o = [p[0], p[1]];
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      o.push(ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25, ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75);
    }
    o.push(p[p.length - 2], p[p.length - 1]);
    p = o;
  }
  return p;
}

let AUTO = 0;
/**
 * One stroke of the marker: a polyline (points as [[x, y], …] or flat) that the hand follows.
 * Options: `color` (a token value; else the pen's), `w` (nib width in px; else the pen's),
 * `jitter` (hand wobble, 1 = normal), `smooth` (Chaikin passes), `over` (overshoot at the end,
 * px), `key` (seed), `speed` (px/s; else the lesson's), `kind` ('line', 'dash', 'fill').
 */
export class Stroke {
  constructor(pts, o = {}) {
    const flat = Array.isArray(pts[0]) ? pts.flat() : Array.from(pts);
    this.color = o.color ?? null; this.w = o.w ?? null; this.alpha = o.alpha ?? null;
    this.kind = o.kind || 'line'; this.speed = o.speed; this.dry = o.dry;
    this.key = o.key ?? `s${AUTO++}`;
    const seed = random(this.key, 0) * 1000;
    let p = o.smooth ? chaikin(flat, o.smooth) : flat;
    p = p.length >= 4 ? resample(p, Math.max(1.5, 0.28 * UNIT)) : p;
    const J = o.jitter ?? 1;
    if (J > 0 && p.length > 4) {
      // the hand wobbles: a slow drift along the normal and a finer tremor on top
      const q = p.slice(), wav = (o.wave ?? 16) * UNIT;
      let s = 0;
      for (let i = 0; i < p.length; i += 2) {
        const j = Math.min(i, p.length - 4), tx = p[j + 2] - p[j], ty = p[j + 3] - p[j + 1], tl = Math.hypot(tx, ty) || 1;
        if (i) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        const off = J * UNIT * (0.2 * (vnoise(s / wav + seed) - 0.5) * 2 + 0.05 * (vnoise(s / (2.4 * UNIT) + seed * 1.7) - 0.5) * 2);
        q[i] = p[i] - ty / tl * off; q[i + 1] = p[i + 1] + tx / tl * off;
      }
      p = q;
    }
    if (o.over && p.length > 4) {
      // the hand runs on past the end, with a small hook
      const n = p.length, tx = p[n - 2] - p[n - 4], ty = p[n - 1] - p[n - 3], tl = Math.hypot(tx, ty) || 1;
      const hook = (random(this.key, 3) - 0.5) * 0.6;
      for (let k = 1; k <= 4; k++) {
        const f = o.over * k / 4, a = hook * k / 4;
        p.push(p[n - 2] + (tx / tl * Math.cos(a) - ty / tl * Math.sin(a)) * f, p[n - 1] + (ty / tl * Math.cos(a) + tx / tl * Math.sin(a)) * f);
      }
    }
    if (p.length === 2) p = [p[0], p[1], p[0] + 0.01, p[1] + 0.01];
    this.pts = Float32Array.from(p);
    const n = p.length / 2;
    this.cum = new Float32Array(n);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      if (i) this.cum[i] = this.cum[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
      x0 = Math.min(x0, p[2 * i]); x1 = Math.max(x1, p[2 * i]); y0 = Math.min(y0, p[2 * i + 1]); y1 = Math.max(y1, p[2 * i + 1]);
    }
    this.len = this.cum[n - 1] || 0.01;
    this.box = [x0, y0, x1, y1];
    this.t0 = Infinity; this.t1 = Infinity;
  }
  /** The point at arc length L. */
  at(L) {
    const c = this.cum, p = this.pts;
    L = clamp(L, 0, this.len);
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] < L) lo = m; else hi = m; }
    const k = (L - c[lo]) / ((c[hi] - c[lo]) || 1);
    return [lerp(p[2 * lo], p[2 * hi], k), lerp(p[2 * lo + 1], p[2 * hi + 1], k)];
  }
  get start() { return [this.pts[0], this.pts[1]]; }
  get end() { const n = this.pts.length; return [this.pts[n - 2], this.pts[n - 1]]; }
  /** How much of the stroke is drawn at `t` (0→1), at a hand's pace. */
  prog(t) {
    if (t <= this.t0) return 0;
    if (t >= this.t1) return 1;
    return E.hand((t - this.t0) / (this.t1 - this.t0));
  }
}

/**
 * Adds the first L px of a stroke to the current path as a ribbon: the nib's width `w`, a
 * pressure ramp where it lands and a slight lift at its end; a chisel nib is wider across
 * than along its 45° edge. Returns false when nothing is drawn yet.
 */
function ribbon(g, s, L, w, chisel = false) {
  const p = s.pts, c = s.cum, n = c.length;
  if (L <= 0) return false;
  if (s.len < w * 0.9 || n < 2) {
    const r = w * 0.52;
    g.moveTo(p[0] + r, p[1]); g.arc(p[0], p[1], r, 0, TAU);
    return true;
  }
  let m = n;
  for (let i = 1; i < n; i++) if (c[i] > L) { m = i + 1; break; }
  const X = new Float32Array(m), Y = new Float32Array(m), D = new Float32Array(m), H = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    if (i === m - 1 && c[Math.min(i, n - 1)] > L) { const q = s.at(L); X[i] = q[0]; Y[i] = q[1]; D[i] = L; }
    else { X[i] = p[2 * i]; Y[i] = p[2 * i + 1]; D[i] = c[i]; }
  }
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
    const th = Math.atan2(Y[b] - Y[a], X[b] - X[a]);
    const press = Math.min(1, 0.84 + 0.16 * D[i] / (w * 1.6)) * (1 - 0.1 * clamp((D[i] - (s.len - w * 1.6)) / (w * 1.6)));
    H[i] = w * 0.5 * press * (chisel ? 0.42 + 0.58 * Math.abs(Math.sin(th - 0.78)) : 1);
  }
  const nx = new Float32Array(m), ny = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
    const tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
    nx[i] = -ty / tl; ny[i] = tx / tl;
  }
  g.moveTo(X[0] + nx[0] * H[0], Y[0] + ny[0] * H[0]);
  for (let i = 1; i < m; i++) g.lineTo(X[i] + nx[i] * H[i], Y[i] + ny[i] * H[i]);
  // A broad felt leaves bevelled ends. Turn the bevel with the stroke;
  // preserve the round nib on fine lines.
  if (chisel) {
    const j = m - 1;
    const bevel = i => .48 * Math.sin(2 * (Math.atan2(-nx[i], ny[i]) - .78));
    const a = bevel(0), b = bevel(j);
    g.lineTo(X[j] + H[j] * (b * ny[j] - nx[j]), Y[j] - H[j] * (b * nx[j] + ny[j]));
    for (let i = j - 1; i >= 0; i--) g.lineTo(X[i] - nx[i] * H[i], Y[i] - ny[i] * H[i]);
    g.lineTo(X[0] + H[0] * (nx[0] - a * ny[0]), Y[0] + H[0] * (ny[0] + a * nx[0]));
    g.closePath();
    return true;
  }
  const ae = Math.atan2(ny[m - 1], nx[m - 1]);
  g.arc(X[m - 1], Y[m - 1], H[m - 1], ae, ae - Math.PI, true);
  for (let i = m - 2; i >= 0; i--) g.lineTo(X[i] - nx[i] * H[i], Y[i] - ny[i] * H[i]);
  const as = Math.atan2(-ny[0], -nx[0]);
  g.arc(X[0], Y[0], H[0], as, as - Math.PI, true);
  g.closePath();
  return true;
}

/** The streaks of a drying nib along the first L px of a stroke (a path of thin lines). */
function streaks(g, s, L, w) {
  const p = s.pts, c = s.cum, n = c.length;
  if (s.len < w * 4 || L < w * 3) return;
  const lanes = [-0.26, 0.05, 0.3];
  for (let k = 0; k < lanes.length; k++) {
    const off = lanes[k] * w;
    let open = false;
    for (let i = 1; i < n - 1; i++) {
      const d = c[i];
      if (d > L - w * 0.6) break;
      // dry patches start after the nib has landed and come and go along the stroke
      const dry = d > w * 2 && vnoise(d / (w * (5 + 3 * k)) + random(s.key, 10 + k) * 100) > 0.62;
      const tx = p[2 * i + 2] - p[2 * i - 2], ty = p[2 * i + 3] - p[2 * i - 1], tl = Math.hypot(tx, ty) || 1;
      const x = p[2 * i] - ty / tl * off, y = p[2 * i + 1] + tx / tl * off;
      if (dry) { if (!open) { g.moveTo(x, y); open = true; } else g.lineTo(x, y); }
      else open = false;
    }
  }
}

// ---------------------------------------------------------------- shapes

const flatOf = pts => (Array.isArray(pts[0]) ? pts.flat() : pts);

/** A straight line drawn by hand: a slight bow, a hint of overshoot. */
export function line(x0, y0, x1, y1, o = {}) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, key = o.key ?? `s${AUTO++}`;
  const bow = (o.bow ?? 0.012) * d * (random(key, 1) - 0.5) * 2;
  const mx = (x0 + x1) / 2 - (y1 - y0) / d * bow, my = (y0 + y1) / 2 + (x1 - x0) / d * bow;
  return new Stroke([x0, y0, mx, my, x1, y1], { smooth: 2, ...o, key });
}
/** A polyline (corners kept). */
export const poly = (pts, o = {}) => new Stroke(flatOf(pts), o);
/** A smooth curve through control points (Chaikin). */
export const curve = (pts, o = {}) => new Stroke(flatOf(pts), { smooth: 3, ...o });
/** An arc; `ry` makes it elliptical, `rot` turns it. */
export function arc(cx, cy, r, a0, a1, o = {}) {
  const ry = o.ry ?? r, rot = o.rot ?? 0, n = Math.max(10, Math.ceil(Math.abs(a1 - a0) * Math.max(r, ry) / (0.8 * UNIT)));
  const p = [], cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n), x = Math.cos(a) * r, y = Math.sin(a) * ry;
    p.push(cx + x * cr - y * sr, cy + x * sr + y * cr);
  }
  return new Stroke(p, { wave: 24, ...o });
}
/** A circle as a hand draws it: it starts at an angle and runs past its start (`lap`). */
export const circle = (cx, cy, r, o = {}) => {
  const a0 = o.a0 ?? -2.3, dir = o.dir ?? -1;
  return arc(cx, cy, r, a0, a0 + dir * (TAU + (o.lap ?? 0.3)), o);
};
/** A box of four strokes whose corners cross a little. */
export function rect(x, y, w, h, o = {}) {
  const e = o.over ?? 0.5 * UNIT, k = o.key ?? `r${AUTO++}`;
  return [
    line(x - e, y, x + w + e * 0.4, y, { ...o, key: `${k}-t` }),
    line(x + w, y - e * 0.4, x + w, y + h + e, { ...o, key: `${k}-r` }),
    line(x + w + e * 0.3, y + h, x - e, y + h, { ...o, key: `${k}-b` }),
    line(x, y + h + e * 0.3, x, y - e, { ...o, key: `${k}-l` }),
  ];
}
/** A rounded box in one stroke, its end running past its start. */
export function roundRect(x, y, w, h, r, o = {}) {
  const p = [], seg = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } };
  seg(x + r, y + r, Math.PI); seg(x + w - r, y + r, -Math.PI / 2); seg(x + w - r, y + h - r, 0); seg(x + r, y + h - r, Math.PI / 2);
  p.push(x, y + r * 0.4, x + r * 0.3, y - r * 0.05 + 0.2 * UNIT);
  return new Stroke(p, { wave: 30, ...o });
}
/**
 * An arrow from (x0, y0) to (x1, y1): the shaft (bent by `bend`, a fraction of its length),
 * then the head in one stroke. Returns [shaft, head].
 */
export function arrow(x0, y0, x1, y1, o = {}) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, bend = (o.bend ?? 0) * d;
  const mx = (x0 + x1) / 2 - (y1 - y0) / d * bend, my = (y0 + y1) / 2 + (x1 - x0) / d * bend;
  const shaft = bend ? curve([[x0, y0], [mx, my], [x1, y1]], o) : line(x0, y0, x1, y1, o);
  const [ex, ey] = shaft.end, [px, py] = shaft.at(shaft.len - Math.min(shaft.len * 0.3, 3 * UNIT));
  const a = Math.atan2(ey - py, ex - px), hl = o.head ?? Math.min(3.2 * UNIT, d * 0.35);
  const head = poly([[ex + Math.cos(a + 2.55) * hl, ey + Math.sin(a + 2.55) * hl], [ex, ey], [ex + Math.cos(a - 2.55) * hl, ey + Math.sin(a - 2.55) * hl]],
    { ...o, key: o.key ? `${o.key}-h` : undefined, jitter: 0.4 });
  return [shaft, head];
}
/** A dashed line along points: one stroke per dash. */
export function dashed(pts, o = {}) {
  const base = new Stroke(flatOf(pts), { jitter: 0, smooth: o.smooth ?? 0 });
  const dash = o.dash ?? 2.4 * UNIT, gap = o.gap ?? 1.6 * UNIT, out = [];
  for (let s = 0; s < base.len - 0.5 * UNIT; s += dash + gap) {
    const e = Math.min(base.len, s + dash), q = [];
    for (let v = s; v < e; v += 0.6 * UNIT) q.push(...base.at(v));
    q.push(...base.at(e));
    out.push(new Stroke(q, { jitter: 0.3, kind: 'dash', ...o, key: o.key ? `${o.key}-${out.length}` : undefined }));
  }
  return out;
}
/**
 * A zig-zag fill inside a polygon, the way a marker colours in: one stroke, back and forth at
 * `angle`, `spacing` px apart.
 */
export function hatch(polygon, o = {}) {
  const ang = o.angle ?? -0.9, sp = o.spacing ?? 1.4 * UNIT, ca = Math.cos(ang), sa = Math.sin(ang);
  const P = polygon.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
  const v0 = Math.min(...P.map(p => p[1])), v1 = Math.max(...P.map(p => p[1])), pts = [];
  let flip = 0;
  for (let v = v0 + sp * 0.5; v < v1; v += sp) {
    const xs = [];
    for (let i = 0; i < P.length; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
      if ((ay - v) * (by - v) < 0) xs.push(ax + (v - ay) / (by - ay) * (bx - ax));
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    const inset = (o.inset ?? 0.3) * sp, a = xs[0] + inset, b = xs[xs.length - 1] - inset;
    if (b <= a) continue;
    const seg = flip ? [b, a] : [a, b];
    flip ^= 1;
    for (const q of seg) pts.push([q * ca - v * sa, q * sa + v * ca]);
  }
  if (pts.length < 2) return [];
  if (o.reverse) pts.reverse();
  return new Stroke(pts.flat(), { jitter: 0.5, kind: 'fill', ...o, smooth: 0 });
}
/** A scribble that crosses something out: quick strokes back and forth over a box. */
export function scribble(x, y, w, h, o = {}) {
  const n = o.turns ?? Math.max(4, Math.round(w / (1.6 * UNIT))), pts = [], key = o.key ?? `x${AUTO++}`;
  for (let i = 0; i <= n; i++) {
    const t = i / n, jy = (random(key, i) - 0.5) * 0.25 * h;
    pts.push([x + t * w, i % 2 ? y + h + jy * 0.4 : y + jy * 0.4]);
  }
  return new Stroke(pts.flat(), { jitter: 0.6, ...o, key });
}
/** A wavy line from (x0, y) to (x1, y): water, hair, a signal. */
export function wave(x0, y, x1, o = {}) {
  const amp = o.amp ?? 0.7 * UNIT, len = o.len ?? 4 * UNIT, p = [];
  const n = Math.max(8, Math.ceil(Math.abs(x1 - x0) / (0.6 * UNIT)));
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); p.push(x, y + Math.sin((x - x0) / len * TAU + (o.phase ?? 0)) * amp); }
  return new Stroke(p, { wave: 40, ...o });
}
/** A tick (✓) in one stroke. */
export const tick = (x, y, s, o = {}) => poly([[x - 0.45 * s, y], [x - 0.12 * s, y + 0.32 * s], [x + 0.5 * s, y - 0.42 * s]], { jitter: 0.5, ...o });
/** A cross (×) in two strokes. */
export const cross = (x, y, s, o = {}) => [line(x - s / 2, y - s / 2, x + s / 2, y + s / 2, o), line(x + s / 2, y - s / 2, x - s / 2, y + s / 2, o)];
/** An underline swoosh from x0 to x1 under `y`; `double` adds a second, shorter one. */
export function underline(x0, x1, y, o = {}) {
  const d = x1 - x0, k = o.key ?? `u${AUTO++}`;
  const a = curve([[x0 - 0.01 * d, y + 0.1 * UNIT], [x0 + 0.5 * d, y - 0.35 * UNIT], [x1 + 0.03 * d, y + 0.15 * UNIT]], { ...o, key: `${k}-1` });
  if (!o.double) return [a];
  const b = curve([[x0 + 0.06 * d, y + 1.2 * UNIT], [x0 + 0.55 * d, y + 0.9 * UNIT], [x1 - 0.02 * d, y + 1.25 * UNIT]], { ...o, key: `${k}-2` });
  return [a, b];
}
/** A loop around a box (cx, cy, w, h), drawn like a hand rings a word: oval, overlapping. */
export const ring = (cx, cy, w, h, o = {}) => circle(cx, cy, w / 2, { ry: h / 2, rot: o.rot ?? -0.05, lap: 0.45, a0: -2.6, ...o });
/** A cloud outline of bumps over a flat base (x, y = bottom left). */
export function cloud(x, y, w, h, o = {}) {
  const key = o.key ?? `c${AUTO++}`, n = Math.max(3, Math.round(w / h * 1.6)), p = [[x + w, y]];
  // bumps from right to left over the top, then the flat base back
  for (let i = 0; i <= n * 8; i++) {
    const t = i / (n * 8), bump = Math.abs(Math.sin(t * n * Math.PI));
    const ax = x + w - t * w, ay = y - h * (0.35 + 0.65 * Math.sin(t * Math.PI)) * (0.55 + 0.45 * bump) - (random(key, Math.floor(t * n)) - 0.5) * 0.12 * h;
    p.push([ax, Math.min(y, ay)]);
  }
  p.push([x - 0.02 * w, y], [x + w * 1.02, y + 0.02 * h]);
  return curve(p, { ...o, key, smooth: 1 });
}

// ---------------------------------------------------------------- the camera

/**
 * A camera over the board from keys [t, x, y, zoom, ease?]: (x, y) is the board point at the
 * frame's centre; zoom 1 shows the scene at its own size. Zoom moves on a log scale and the
 * position follows it so a push feels like a dolly. Eases: 'io' (default), 'i', 'o', 'l', 's'.
 * `creep` [px/s, px/s] keeps the camera moving slowly after its last key; `exit` {at, dx, dy,
 * dur} travels on along the board from `at` (0 = never): the way a scene leaves.
 */
export function camera(keys, { creep = [0, 0], exit = null } = {}) {
  const K = keys.map(k => ({ t: k[0], x: k[1], y: k[2], z: k[3], e: k[4] || 'io' }));
  const EZ = { io: E.smoother, i: E.inCubic, o: E.outCubic, l: E.linear, s: E.smooth };
  const last = K[K.length - 1];
  return {
    keys: K,
    at(t) {
      let c;
      if (t <= K[0].t) c = { x: K[0].x, y: K[0].y, z: K[0].z };
      else if (t >= last.t) c = { x: last.x, y: last.y, z: last.z };
      else {
        let i = 0;
        while (t > K[i + 1].t) i++;
        const a = K[i], b = K[i + 1], e = (EZ[b.e] || E.smoother)((t - a.t) / (b.t - a.t));
        const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e));
        const wgt = Math.abs(b.z - a.z) > 1e-4 ? (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z) : e;
        c = { x: lerp(a.x, b.x, wgt), y: lerp(a.y, b.y, wgt), z };
      }
      // the creep eases in over a second after the last key, so the landing stays soft
      const held = Math.max(0, t - last.t), hold = held < 1 ? held * held / 2 : held - 0.5;
      c.x += creep[0] * hold; c.y += creep[1] * hold;
      if (exit && exit.at > 0) {
        const k = ramp(t, exit.at, exit.dur ?? 0.6, E.inCubic);
        c.x += (exit.dx ?? 0) * k; c.y += (exit.dy ?? 0) * k;
      }
      return c;
    },
  };
}
/** Board point → frame pixel. */
export const toScreen = (c, F, x, y) => [F.cx + (x - c.x) * c.z, F.cy + (y - c.y) * c.z];
/** Frame pixel → board point. */
export const toBoard = (c, F, sx, sy) => [c.x + (sx - F.cx) / c.z, c.y + (sy - F.cy) / c.z];
/** Puts a canvas context into board coordinates. */
export const applyCamera = (g, c, F) => g.setTransform(c.z, 0, 0, c.z, F.cx - c.x * c.z, F.cy - c.y * c.z);
/** The same transform for the HTML writing layer. */
export const cssCamera = (c, F) => `matrix(${c.z.toFixed(5)}, 0, 0, ${c.z.toFixed(5)}, ${(F.cx - c.x * c.z).toFixed(2)}, ${(F.cy - c.y * c.z).toFixed(2)})`;

// ---------------------------------------------------------------- type

let metricsCache = null;
/** The hand's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `600 1000px "Shantell Sans", sans-serif`;
  const m = c.measureText('HÄxg');
  metricsCache = {
    ascent: (m.fontBoundingBoxAscent || 1000) / 1000,
    descent: (m.fontBoundingBoxDescent || 300) / 1000,
    cap: (c.measureText('H').actualBoundingBoxAscent || 700) / 1000,
    x: (c.measureText('x').actualBoundingBoxAscent || 500) / 1000,
  };
  return metricsCache;
}
/** From the top of a line box to its baseline, in px, for a font size and line-height (em). */
export function baselineIn(size, lineHeight) {
  const { ascent, descent } = metrics();
  return size * ((lineHeight - ascent - descent) / 2 + ascent);
}
/** From the top of a line box to the top of its capitals, in px. */
export const capTopIn = (size, lineHeight) => baselineIn(size, lineHeight) - size * metrics().cap;

/**
 * The weight that makes writing of a given size (px) as thick as the marker's line: one marker
 * writes small and large, so large writing is drawn with relatively finer letters. `u` = vmin.
 */
export function inkWeight(size, u, nib = 1) {
  const em = size / u;               // size in vmin
  return Math.round(clamp(800 - (em - 2.6) * 38 * (1 / nib), 380, 780));
}

/** Positions an absolutely placed element in board px. */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
}

/** Places set text so that the top of its first capitals is at (x, y) board px. */
export function atCap(el, x, y) {
  const cs = getComputedStyle(el), size = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) / size || 1.16;
  at(el, x, y - capTopIn(size, lh));
}

function lineGroups(el) {
  const lines = [];
  let top = null;
  for (const p of el.children) {
    const t = p.offsetTop;
    if (top === null || t > top + 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* in red, _words_ in blue), fits it if `fit` is given (fitText
 * options, sizes in vmin) and groups the words into lines (`.ln > .li`), each written on by
 * the pen in turn. A last line of one word takes the word before along where that adds no
 * line. Rebuilt only when text, width, size or fit change. Returns the lines (`.li`).
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}\u0001${el.style.fontWeight}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.li')];
  delete el.dataset.source;
  el.classList.remove('set');
  // _word_ → blue: splitWords knows *…* only, so blue words are marked after the split
  const blue = [];
  // givens (_10 m_), a number and its unit, and the groups of a long number never break apart
  const plain = String(text ?? '')
    .replace(/_([^_]+)_/g, (_, w) => { blue.push(w); return w.replace(/ +/g, '\u00a0'); })
    .replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u202f')
    .replace(/(\d) (?=(?:[a-zA-Zµ°%²³]{1,3}|Liter|Prozent|Grad|Meter|Jahre?)(?![\wäöüß]))/g, '$1\u00a0');
  const words = splitWords(el, plain);
  if (blue.length) {
    const want = blue.map(w => w.trim().replace(/ +/g, '\u00a0')).join(' ').split(/ +/);
    let k = 0;
    // a mark may end inside a word's punctuation (_Fluss_!): compare letters and figures only
    const bare = s => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    for (const w of words) if (k < want.length && bare(w.textContent) === bare(want[k])) { w.classList.add('given'); w.style.color = 'var(--blue)'; k++; }
  }
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln"><span class="li">${l.map(p => p.outerHTML).join(' ')}</span></span>`).join('');
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * The ink of set text in board px (call with the type layer untransformed): left and right of
 * its longest line, the top of its first capitals, the last baseline, its size and lines.
 */
export function textBox(el) {
  const lis = [...el.querySelectorAll('.li')];
  const size = parseFloat(getComputedStyle(el).fontSize), lh = parseFloat(getComputedStyle(el).lineHeight) / size || 1.16;
  const base = el.offsetParent ? el.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
  let x0 = Infinity, x1 = -Infinity;
  const rows = lis.map(li => {
    const r = li.getBoundingClientRect(), cs = getComputedStyle(li);
    const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight), pt = parseFloat(cs.paddingTop);
    x0 = Math.min(x0, r.left - base.left + pl); x1 = Math.max(x1, r.right - base.left - pr);
    return { top: r.top - base.top + pt, left: r.left - base.left + pl, right: r.right - base.left - pr };
  });
  if (!rows.length) return { x0: 0, x1: 0, top: 0, base: 0, size, lines: 0, rows };
  return { x0, x1, top: rows[0].top + capTopIn(size, lh), base: rows[rows.length - 1].top + baselineIn(size, lh), size, lines: rows.length, rows: rows.map(r => ({ ...r, base: r.top + baselineIn(size, lh) })) };
}

/**
 * Measures the lines of a written element in board px: for each line its box, baseline,
 * x-height and the left and right edge of every letter (spaces marked). Call with the type
 * layer untransformed (`lesson().write()` does).
 */
function measureLines(el, layer) {
  const base = layer.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(el).fontSize);
  const lh = parseFloat(getComputedStyle(el).lineHeight) / size || 1.16;
  const out = [];
  for (const li of el.querySelectorAll('.li')) {
    const box = li.getBoundingClientRect();
    const ln = li.parentElement.getBoundingClientRect();
    const chars = [];
    const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const t = node.textContent;
      for (let i = 0; i < t.length; i++) {
        const cp = t.codePointAt(i), n = cp > 0xffff ? 2 : 1;
        range.setStart(node, i); range.setEnd(node, i + n);
        const r = range.getBoundingClientRect();
        const host = node.parentElement;
        const ink = host.closest('em') ? 'red' : host.closest('.given') ? 'blue' : 'ink';
        if (r.width > 0) chars.push({ x0: r.left - base.left, x1: r.right - base.left, space: /\s/.test(t[i]), ink });
        i += n - 1;
      }
    }
    out.push({
      li, chars, left: box.left - base.left, top: ln.top - base.top,
      baseline: ln.top - base.top + baselineIn(size, lh), xh: metrics().x * size, size,
    });
  }
  return out;
}

// ---------------------------------------------------------------- the lesson: what is drawn when

const flatten = a => (Array.isArray(a) ? a.flatMap(flatten) : a ? [a] : []);

/**
 * The timeline of one scene: pens draw shapes and write lines, an eraser wipes. Build it once
 * per set of props (it measures text), then hand it to `board().render()` every frame.
 *
 *   const T = lesson(F, layer);
 *   const black = T.pen('black', C.ink);
 *   let t = T.write(black, titleEl, 0.4);           // returns when the pen is done
 *   t = T.draw(black, underline(…), t + 0.1);
 *
 * Pens hop from stroke to stroke, lifting more for longer hops; between jobs more than 0.8 s
 * apart they fly off the frame to a parking place and come back just before the next stroke.
 */
export function lesson(F, layer) {
  const u = F.u;
  const T = {
    strokes: [], texts: [], wipes: [], pens: [], speed: 90 * u, travel: 160 * u,
    /** A marker: `colour` (a token value), nib width `w` (px), 'bullet' or 'chisel' nib, how dry it runs. */
    pen(id, colour, o = {}) {
      const p = { id, colour, w: o.w ?? 0.62 * u, chisel: o.nib === 'chisel', dry: o.dry ?? 0.35, alpha: o.alpha ?? 0.92, segs: [], park: o.park ?? [1.1, 1.15] };
      T.pens.push(p);
      return p;
    },
    /**
     * Draws `shapes` (strokes, or arrays of them) with `pen` from time `at`; `by` fits the whole
     * job into the time up to `by`; `speed` (px/s) or `slow` (a factor) changes the pace.
     * Returns the time the pen is done.
     */
    draw(pen, shapes, at, o = {}) {
      const list = flatten(shapes);
      if (!list.length) return at;
      let t = at;
      const last = pen.segs[pen.segs.length - 1];
      if (last && last.t1 > t - 0.02) t = last.t1 + 0.04;
      const gaps = list.map((s, i) => (i ? clamp(Math.hypot(s.start[0] - list[i - 1].end[0], s.start[1] - list[i - 1].end[1]) / T.travel, o.minGap ?? 0.04, o.maxGap ?? 0.22) : 0));
      let durs;
      if (o.by) {
        const win = Math.max(0.1, o.by - t), len = list.reduce((a, s) => a + s.len, 0), G = gaps.reduce((a, b) => a + b, 0);
        const gs = G > win * 0.35 ? (win * 0.35) / G : 1;
        for (let i = 0; i < gaps.length; i++) gaps[i] *= gs;
        const avail = win - G * gs;
        durs = list.map(s => s.len / len * avail);
      } else {
        const v = (o.speed ?? T.speed) / (o.slow ?? 1);
        durs = list.map(s => Math.max(s.kind === 'dash' ? 0.03 : 0.07, s.len / (s.speed ?? (s.kind === 'fill' ? v * 2.2 : v))));
      }
      list.forEach((s, i) => {
        s.color = s.color ?? o.color ?? pen.colour;
        s.w = s.w ?? pen.w; s.alpha = s.alpha ?? pen.alpha; s.chisel = pen.chisel; s.dry = s.dry ?? pen.dry;
        t += gaps[i];
        s.t0 = t; s.t1 = t + durs[i];
        const seg = { kind: 'stroke', s, t0: s.t0, t1: s.t1, start: s.start, end: s.end, pos: tt => s.at(s.prog(tt) * s.len) };
        pen.segs.push(seg);
        pen.sorted = false;
        T.strokes.push(s);
        t = s.t1;
      });
      return t;
    },
    /**
     * Writes the lines of `el` (set with setLines) from `at`, letter by letter at a hand's pace
     * (`speed` scales it; `by` fits it). `pens` is one pen, or {ink, red, blue}: then *red*
     * words are written with the red marker and _blue_ ones with the blue, each taking over
     * from the other in turn. Returns the time the last pen is done.
     */
    write(pens, el, at, o = {}) {
      const one = pens.segs ? pens : null;
      const pick = ink => one ?? pens[ink] ?? pens.ink;
      const saved = layer.style.transform;
      layer.style.transform = 'none';
      const lines = measureLines(el, layer);
      layer.style.transform = saved;
      let t = at;
      for (const p of one ? [one] : Object.values(pens)) {
        const last = p.segs[p.segs.length - 1];
        if (last && last.t1 > t - 0.02 && (one || p === pens.ink)) t = Math.max(t, last.t1 + 0.04);
      }
      // a letter takes its width at the hand's writing speed, plus a moment for the lift; the
      // hand moves faster through big letters
      const lift = 0.014 / (o.speed ?? 1);
      const plan = lines.map(L => {
        const v = 130 * u * (o.speed ?? 1) * Math.sqrt(Math.max(1, L.size / (5 * u)));
        const durs = L.chars.map(c => (c.space ? 0.05 : (c.x1 - c.x0) / v + lift));
        return { L, durs, total: durs.reduce((a, b) => a + b, 0) };
      });
      let scale = 1;
      if (o.by) {
        const hops = 0.12 * Math.max(0, plan.length - 1), sum = plan.reduce((a, p) => a + p.total, 0);
        scale = Math.max(0.05, (o.by - t - hops) / Math.max(0.01, sum));
      }
      plan.forEach((P, i) => {
        if (!P.L.chars.length) return;
        if (i) t += 0.12;
        const t0 = t, times = [];
        for (const d of P.durs) { times.push(t); t += d * scale; }
        const L = P.L, lastc = L.chars[L.chars.length - 1];
        const y = L.baseline - L.xh * 0.5;
        const item = {
          kind: 'text', li: L.li, L, times, durs: P.durs.map(d => d * scale), t0, t1: t,
          // the front of the writing at time tt: x within the current letter
          front(tt) {
            if (tt <= t0) return { x: L.chars[0].x0, i: 0, k: 0 };
            let i = 0;
            while (i < times.length - 1 && tt >= times[i + 1]) i++;
            const c = L.chars[i], k = clamp((tt - times[i]) / (this.durs[i] || 1e-3));
            return { x: tt >= this.t1 ? lastc.x1 : lerp(c.x0, c.x1, E.inOutSine(k)), i, k };
          },
          // the pen's tip: at the front, bobbing up and down through the letter
          pos(tt) {
            const f = this.front(tt), c = L.chars[f.i];
            const bob = c && !c.space ? Math.sin(f.k * TAU * 1.5 + f.i * 1.7) * L.xh * 0.38 : 0;
            return [f.x, y + bob];
          },
        };
        T.texts.push(item);
        // each run of letters in one colour is a job for that colour's pen
        const runs = [];
        let ink = null, r0 = 0;
        L.chars.forEach((c, k) => {
          if (c.space) return;
          if (ink === null) { ink = c.ink; r0 = k; return; }
          if (c.ink !== ink) { runs.push([r0, k, ink]); ink = c.ink; r0 = k; }
        });
        if (ink !== null) runs.push([r0, L.chars.length, ink]);
        for (const [a0, a1, which] of runs) {
          const pen = pick(which), a = L.chars[a0], b = L.chars[a1 - 1];
          pen.segs.push({ kind: 'text', t0: times[a0], t1: a1 < L.chars.length ? times[a1] : t, start: [a.x0, y], end: [b.x1, y], pos: tt => item.pos(tt) });
          pen.sorted = false;
        }
      });
      return t;
    },
    /** The eraser wipes along `path` from `at` over `dur` seconds, a band `width` px wide; a ghost stays. */
    wipe(path, at, dur, o = {}) {
      const P = new Stroke(flatOf(path), { jitter: 0, smooth: 1 });
      T.wipes.push({ path: P, t0: at, t1: at + dur, width: o.width ?? 14 * u, strength: o.strength ?? 0.9 });
      return at + dur;
    },
    /** The time the last pen is done. */
    get end() { return Math.max(0, ...T.pens.flatMap(p => p.segs.map(s => s.t1))); },
  };
  return T;
}

/** A zig-zag path that wipes the box (x, y, w, h) in `n` passes. */
export function zigzag(x, y, w, h, n = 4) {
  const p = [];
  for (let i = 0; i <= n; i++) { const yy = y + h * i / n; p.push(i % 2 ? [x + w, yy] : [x, yy]); }
  return p;
}

/** Where a pen is at `t` in board px, how high it is lifted (0–1), and whether it touches. */
function penPose(pen, t, c, F, leave = 0) {
  const H = pen.home;
  if (H && t > H.at) {
    // put away: the pen flies to its place in the tray and lies down there
    const parked = toBoard(c, F, F.w * pen.park[0], F.h * pen.park[1]);
    const p = penPose({ ...pen, home: null }, H.at, c, F) ?? { x: parked[0], y: parked[1], lift: 1 };
    const k = clamp((t - H.at) / (H.dur ?? 0.7)), e = E.inOutCubic(k);
    return { x: lerp(p.x, H.x, e), y: lerp(p.y, H.y, e) - Math.sin(Math.PI * k) * 6 * F.u, lift: k < 1 ? Math.max(0.3, Math.sin(Math.PI * k)) : 0, on: false, ang: lerp(-1.02, H.ang ?? Math.PI, E.smooth(k)), lying: k >= 1 };
  }
  if (leave > 0 && t > leave) {
    // the scene is leaving: the pen flies off to its parking place from wherever it was
    const p = penPose(pen, leave, c, F);
    if (!p) return null;
    const k = (t - leave) / 0.45;
    if (k >= 1) return null;
    const [px, py] = toBoard(c, F, F.w * pen.park[0], F.h * pen.park[1]), e = k * k;
    return { x: lerp(p.x, px, e), y: lerp(p.y, py, e), lift: Math.max(p.lift, Math.min(1, k * 3)), on: false };
  }
  const S = pen.segs;
  if (!S.length) return null;
  if (!pen.sorted) { S.sort((a, b) => a.t0 - b.t0); pen.sorted = true; }
  let i = S.findIndex(s => s.t1 >= t);
  if (i >= 0 && t >= S[i].t0) { const [x, y] = S[i].pos(t); return { x, y, lift: 0, on: true, writing: S[i].kind === 'text' }; }
  const a = i < 0 ? S[S.length - 1] : i > 0 ? S[i - 1] : null, b = i < 0 ? null : S[i];
  const park = () => toBoard(c, F, F.w * pen.park[0], F.h * pen.park[1]);
  const IN = 0.42, OUT = 0.4, gap = a && b ? b.t0 - a.t1 : Infinity;
  if (a && b && gap < 0.8) {
    const k = clamp((t - a.t1) / gap), e = E.smooth(k), [ax, ay] = a.end, [bx, by] = b.start;
    const hop = Math.min(1, Math.hypot(bx - ax, by - ay) / (25 * F.u) + 0.25);
    // a longer wait (another pen is writing) is spent up and out of the way
    const away = clamp((gap - 0.25) / 0.3) * Math.sin(Math.PI * k);
    return { x: lerp(ax, bx, e) + away * 9 * F.u, y: lerp(ay, by, e) - away * 11 * F.u, lift: Math.max(Math.sin(Math.PI * k) * hop, away), on: false };
  }
  if (a && t - a.t1 < OUT) {
    const k = (t - a.t1) / OUT, e = k * k, [ax, ay] = a.end, [px, py] = park();
    return { x: lerp(ax, px, e), y: lerp(ay, py, e), lift: Math.min(1, k * 3), on: false };
  }
  if (b && b.t0 - t < IN) {
    const k = 1 - (b.t0 - t) / IN, e = 1 - Math.pow(1 - k, 3), [bx, by] = b.start, [px, py] = park();
    return { x: lerp(px, bx, e), y: lerp(py, by, e), lift: Math.min(1, (1 - k) * 2.4), on: false };
  }
  return null;
}

// ---------------------------------------------------------------- textures

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

/** Faint scuffs and micro-scratches of a board that has been wiped a thousand times (a tile). */
function scuffTile(seed, u) {
  const n = 768, c = canvas2d(n, n), g = c.getContext('2d'), R = rng(`${seed}-scuff`);
  const wrap = (x, y, r, draw) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      draw(x + dx, y + dy);
    }
  };
  g.lineCap = 'round';
  // a few long, soft smears where the board was wiped
  for (let i = 0; i < 14; i++) {
    const x = R() * n, y = R() * n, a = (R() - 0.5) * 0.5, l = (20 + R() * 40) * u, al = 0.006 + R() * 0.008;
    g.strokeStyle = `rgba(70, 80, 90, ${al})`; g.lineWidth = (3 + R() * 5) * u;
    wrap(x, y, l, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5 + (R() - 0.5) * 4 * u, px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); });
  }
  // hairline scratches, seen only close up
  for (let i = 0; i < 60; i++) {
    const x = R() * n, y = R() * n, a = R() * Math.PI, l = (1 + R() * 5) * u;
    g.strokeStyle = `rgba(60, 70, 80, ${0.018 + R() * 0.025})`; g.lineWidth = 0.6;
    wrap(x, y, l, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); });
  }
  for (let i = 0; i < 220; i++) {
    const x = R() * n, y = R() * n, r = 0.4 + R() * 1;
    g.fillStyle = `rgba(80, 90, 100, ${0.015 + R() * 0.03})`;
    wrap(x, y, r, (px, py) => { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); });
  }
  return c;
}

/** Specks where the dry felt skipped, for the ink (used with destination-out; a tile). */
function speckTile(seed) {
  const n = 512, c = canvas2d(n, n), g = c.getContext('2d'), R = rng(`${seed}-speck`);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(0, 0, 0, ${0.05 + R() * 0.3})`;
    const r = 0.3 + R() * 1.1;
    g.beginPath(); g.arc(R() * n, R() * n, r, 0, TAU); g.fill();
  }
  return c;
}

/**
 * The ghosts of earlier lessons over the board's area: words, sums, arrows and boxes that were
 * wiped, the wipe's bands still faintly visible. Drawn once at half size.
 */
function ghostLayer(area, seed, u, C) {
  const k = 0.5, c = canvas2d(area.w * k, area.h * k), g = c.getContext('2d'), R = rng(`${seed}-ghost`);
  g.scale(k, k);
  g.translate(-area.x, -area.y);
  const bits = ['x² + y²', '= 42', 'Δt', 'f(x)', '½', 'ok?', 'A → B', '3 · 4', 'π r²', 'Mo', 'v = s/t', '%', '?', 'n + 1', '1, 2, 3', 'Kap. 2', 'ja / nein', '∑'];
  const count = Math.round(area.w * area.h / (40 * u * 40 * u));
  g.filter = `blur(${(0.3 * u).toFixed(1)}px)`;
  const blueGhost = mix(C.blue, '#7d8792', 0.55), redGhost = mix(C.red, '#7d8792', 0.6);
  for (let i = 0; i < count; i++) {
    const x = area.x + R() * area.w, y = area.y + R() * area.h, tint = R();
    const col = tint < 0.75 ? '#5b636c' : tint < 0.9 ? blueGhost : redGhost;
    g.globalAlpha = 0.05 + R() * 0.045;
    if (R() < 0.6) {
      g.fillStyle = col;
      g.font = `600 ${((3 + R() * 5) * u).toFixed(0)}px "Shantell Sans", sans-serif`;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.08);
      g.fillText(bits[Math.floor(R() * bits.length)], 0, 0);
      g.restore();
    } else {
      g.strokeStyle = col; g.lineWidth = 0.6 * u; g.lineCap = 'round';
      const s = (4 + R() * 12) * u;
      g.beginPath();
      const kind = R();
      if (kind < 0.3) g.ellipse(x, y, s, s * (0.5 + R() * 0.5), 0, 0, TAU);
      else if (kind < 0.7) { g.moveTo(x, y); g.lineTo(x + s * 1.6, y + (R() - 0.5) * s); g.moveTo(x + s * 1.6 - s * 0.35, y - s * 0.2); g.lineTo(x + s * 1.6, y); }
      else { g.moveTo(x, y + s); g.lineTo(x, y); g.lineTo(x + s * 1.8, y); }
      g.stroke();
    }
  }
  g.filter = 'none';
  g.globalAlpha = 1;
  // the eraser went over them: bands of the ghosts are fainter still
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.lineCap = 'round';
  for (let i = 0; i < Math.round(count / 2) + 3; i++) {
    const x = area.x + R() * area.w, y = area.y + R() * area.h, w = (25 + R() * 50) * u;
    g.strokeStyle = `rgba(0, 0, 0, ${0.35 + R() * 0.4})`; g.lineWidth = (6 + R() * 8) * u;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 1; k <= 4; k++) g.lineTo(x + w * (k % 2 ? 1 : 0) + (R() - 0.5) * 4 * u, y + k * (5 + R() * 3) * u);
    g.stroke();
  }
  g.restore();
  // the bands of earlier wipes: a long, very faint smear
  g.globalAlpha = 1;
  for (let i = 0; i < Math.round(count / 5) + 2; i++) {
    const x = area.x + R() * area.w, y = area.y + R() * area.h, w = (30 + R() * 60) * u, h = (8 + R() * 10) * u;
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, 'rgba(90, 100, 110, 0)');
    gr.addColorStop(0.5, `rgba(90, 100, 110, ${0.018 + R() * 0.02})`);
    gr.addColorStop(1, 'rgba(90, 100, 110, 0)');
    g.fillStyle = gr;
    g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3);
    g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.fill();
    g.restore();
  }
  return c;
}

// ---------------------------------------------------------------- the board

/**
 * Sets up the board of one scene; call once from the first render.
 *   canvas, top: the board canvas and the canvas over the writing; type: the HTML type layer;
 *   area: {x, y, w, h} the board's surface in scene px (it may run far past the frame; its
 *   frame, tray and the wall show only when the camera sees its edge); seed.
 * Returns {F, C, u, area, render(time, {cam, T, under, over})}: `under(g, c)` draws on the
 * board before the ink (sticky notes, paper), `over(g, c)` on top of everything in frame
 * pixels (magnets, cards); both get the camera at `time`.
 */
export function board({ canvas, top, type, width, height, area, seed = 'board', ghosts = 1, tray = true }) {
  canvas.width = width; canvas.height = height; top.width = width; top.height = height;
  const F = frame(width, height), u = F.u, C = tokens();
  setUnit(u);
  const g = canvas.getContext('2d'), tg = top.getContext('2d');
  const ink = canvas2d(width, height), ig = ink.getContext('2d');
  const A = area ?? { x: -0.4 * width, y: -0.15 * height, w: 2.6 * width, h: 1.3 * height };
  const scuff = g.createPattern(scuffTile(seed, u), 'repeat');
  const speck = ig.createPattern(speckTile(seed), 'repeat');
  const ghost = ghosts > 0 ? ghostLayer(A, seed, u, C) : null;
  const B = { F, C, u, area: A, g, tg, seed };

  function wall(c) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const wg = g.createLinearGradient(0, 0, width * 0.3, height);
    wg.addColorStop(0, mix(C.wall, '#ffffff', 0.12)); wg.addColorStop(1, mix(C.wall, '#000000', 0.08));
    g.fillStyle = wg; g.fillRect(0, 0, width, height);
    applyCamera(g, c, F);
    // the board's shadow on the wall, then the frame and the tray
    const f = 2.2 * u;
    g.save();
    g.filter = `blur(${Math.max(2, 3 * u * c.z).toFixed(1)}px)`;
    g.fillStyle = 'rgba(60, 50, 40, 0.28)';
    g.fillRect(A.x - f + 0.6 * u, A.y - f + 1.4 * u, A.w + 2 * f, A.h + 2 * f + (tray ? 3 * u : 0));
    g.restore();
    const fg = g.createLinearGradient(0, A.y - f, 0, A.y + A.h + f);
    fg.addColorStop(0, '#eef0f2'); fg.addColorStop(0.08, C.frame); fg.addColorStop(0.92, mix(C.frame, '#000000', 0.12)); fg.addColorStop(1, mix(C.frame, '#000000', 0.25));
    g.fillStyle = fg;
    g.beginPath(); g.roundRect(A.x - f, A.y - f, A.w + 2 * f, A.h + 2 * f, 1.2 * u); g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.7)'; g.lineWidth = 0.18 * u;
    g.beginPath(); g.roundRect(A.x - f + 0.3 * u, A.y - f + 0.3 * u, A.w + 2 * f - 0.6 * u, A.h + 2 * f - 0.6 * u, 1 * u); g.stroke();
    g.fillStyle = 'rgba(40, 45, 50, 0.45)';
    g.fillRect(A.x - 0.25 * u, A.y - 0.25 * u, A.w + 0.5 * u, A.h + 0.5 * u);
    // grey plastic caps on the corners
    g.fillStyle = '#8d9297';
    for (const [cx, cy] of [[A.x - f, A.y - f], [A.x + A.w + f, A.y - f], [A.x - f, A.y + A.h + f], [A.x + A.w + f, A.y + A.h + f]]) {
      g.beginPath(); g.arc(cx + Math.sign(A.x + A.w / 2 - cx) * 1.1 * u, cy + Math.sign(A.y + A.h / 2 - cy) * 1.1 * u, 1.5 * u, 0, TAU); g.fill();
    }
    if (tray) {
      const ty = A.y + A.h + f, tx = A.x + A.w * 0.12, tw = A.w * 0.76;
      const tgd = g.createLinearGradient(0, ty - 0.4 * u, 0, ty + 3.4 * u);
      tgd.addColorStop(0, '#f4f5f6'); tgd.addColorStop(0.25, '#c9ced3'); tgd.addColorStop(1, '#878c92');
      g.fillStyle = tgd;
      g.beginPath(); g.roundRect(tx, ty - 0.6 * u, tw, 3.6 * u, 0.6 * u); g.fill();
      g.fillStyle = 'rgba(0, 0, 0, 0.18)'; g.fillRect(tx + 0.5 * u, ty + 0.4 * u, tw - u, 0.5 * u);
    }
  }

  function surface(c) {
    const sg = g.createLinearGradient(A.x, A.y, A.x + A.w * 0.35, A.y + A.h);
    sg.addColorStop(0, C.boardLight); sg.addColorStop(0.45, C.board); sg.addColorStop(1, C.boardShade);
    g.fillStyle = sg;
    g.fillRect(A.x, A.y, A.w, A.h);
    g.save();
    g.beginPath(); g.rect(A.x, A.y, A.w, A.h); g.clip();
    g.fillStyle = scuff; g.fillRect(A.x, A.y, A.w, A.h);
    if (ghost) g.drawImage(ghost, A.x, A.y, A.w, A.h);
    g.restore();
  }

  /** The tray's markers and eraser, lying in it (seen only in a wide shot). */
  function trayProps(c, lying, eraserAt) {
    if (!tray || !lying) return;
    const f = 2.2 * u, ty = A.y + A.h + f, tx = A.x + A.w * 0.12, tw = A.w * 0.76;
    for (const [k, it] of lying.entries()) {
      // a colour (spaced along the tray from its left end) or {colour, x} at a board x
      const col = it.colour ?? it, x0 = it.x ?? tx + tw * (0.08 + 0.09 * k), L = 30 * u, r = 1.5 * u, y0 = ty - 0.6 * u;
      g.fillStyle = 'rgba(0, 0, 0, 0.25)';
      g.beginPath(); g.roundRect(x0 + 0.3 * u, y0 + 0.4 * u, L, 2 * r, r); g.fill();
      const bg = g.createLinearGradient(0, y0, 0, y0 + 2 * r);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, '#f1f2f3'); bg.addColorStop(1, '#a9adb2');
      g.fillStyle = bg; g.beginPath(); g.roundRect(x0 + 0.18 * L, y0, 0.62 * L, 2 * r, 0.3 * r); g.fill();
      g.fillStyle = col; g.beginPath(); g.roundRect(x0 + 0.78 * L, y0 - 0.1 * r, 0.22 * L, 2.2 * r, 0.5 * r); g.fill();
      g.fillStyle = '#9ca1a6'; g.beginPath(); g.moveTo(x0 + 0.18 * L, y0); g.lineTo(x0 + 0.05 * L, y0 + 0.6 * r); g.lineTo(x0 + 0.05 * L, y0 + 1.4 * r); g.lineTo(x0 + 0.18 * L, y0 + 2 * r); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(x0 + 0.04 * L, y0 + r, 0.4 * r, 0, TAU); g.fill();
    }
    const ex = eraserAt ?? tx + tw * 0.66, ey = ty - 2.6 * u, ew = 15 * u;
    g.fillStyle = 'rgba(0, 0, 0, 0.25)'; g.beginPath(); g.roundRect(ex + 0.4 * u, ey + 0.8 * u, ew, 4.4 * u, 0.8 * u); g.fill();
    g.fillStyle = '#b9b2a6'; g.beginPath(); g.roundRect(ex, ey + 3.1 * u, ew, 1.3 * u, 0.3 * u); g.fill();
    const eg = g.createLinearGradient(0, ey, 0, ey + 3.3 * u);
    eg.addColorStop(0, '#666d77'); eg.addColorStop(0.4, '#3d424a'); eg.addColorStop(1, '#25292e');
    g.fillStyle = eg; g.beginPath(); g.roundRect(ex, ey, ew, 3.3 * u, 1 * u); g.fill();
  }

  function inkLayer(c, T, time) {
    ig.setTransform(1, 0, 0, 1, 0, 0);
    ig.globalCompositeOperation = 'source-over'; ig.globalAlpha = 1;
    ig.clearRect(0, 0, width, height);
    applyCamera(ig, c, F);
    const [vx0, vy0] = toBoard(c, F, -40, -40), [vx1, vy1] = toBoard(c, F, width + 40, height + 40);
    const wipes = T.wipes.filter(w => time > w.t0).sort((a, b) => a.t0 - b.t0);
    let wi = 0;
    const flush = until => {
      while (wi < wipes.length && wipes[wi].t0 <= until) {
        const w = wipes[wi++], L = w.path.len * clamp((time - w.t0) / (w.t1 - w.t0));
        ig.save();
        ig.globalCompositeOperation = 'destination-out'; ig.globalAlpha = w.strength;
        ig.lineCap = 'round'; ig.lineJoin = 'round'; ig.lineWidth = w.width;
        ig.beginPath();
        const p = w.path.pts;
        ig.moveTo(p[0], p[1]);
        for (let i = 1; i < w.path.cum.length && w.path.cum[i] <= L; i++) ig.lineTo(p[2 * i], p[2 * i + 1]);
        const q = w.path.at(L); ig.lineTo(q[0], q[1]);
        ig.stroke();
        ig.restore();
      }
    };
    const live = T.strokes.filter(s => s.t0 < time && !(s.box[2] + s.w < vx0 || s.box[0] - s.w > vx1 || s.box[3] + s.w < vy0 || s.box[1] - s.w > vy1));
    live.sort((a, b) => a.t0 - b.t0);
    for (const s of live) {
      flush(s.t0);
      // a stop-motion drawing shows on its own step and fades as a ghost after it
      const ghost = s.ghostAt ? s.ghostAt(time) : 0;
      if (ghost < 0) continue;
      const L = s.prog(time) * s.len;
      ig.globalAlpha = ghost > 0 ? ghost : s.alpha;
      ig.fillStyle = s.color;
      ig.beginPath();
      if (!ribbon(ig, s, L, s.w, s.chisel)) continue;
      ig.fill();
      if (ghost > 0 || s.len <= s.w * 3) continue;
      ig.save(); ig.clip();
      // Ink pools where the nib lands. Keep dry streaks inside this mark.
      ig.globalAlpha *= .28;
      const [x, y] = s.at(Math.min(L, s.w * .45));
      ig.beginPath(); ig.arc(x, y, s.w * .3, 0, TAU); ig.fill();
      if (s.dry > 0 && s.w * c.z > 3) {
        ig.globalCompositeOperation = 'destination-out';
        ig.globalAlpha = 0.5 * s.dry;
        ig.lineWidth = s.w * 0.11; ig.lineCap = 'round';
        ig.beginPath(); streaks(ig, s, L, s.w); ig.stroke();
      }
      ig.restore();
    }
    flush(Infinity);
    // where the felt skipped: specks locked to the board
    ig.save();
    ig.globalCompositeOperation = 'destination-out'; ig.globalAlpha = 0.55;
    speck.setTransform(new DOMMatrix().scale(Math.max(0.5, 0.11 * u)));
    ig.fillStyle = speck; ig.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
    ig.restore();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(ink, 0, 0);
    g.restore();
  }

  /** The gloss: a window's reflection and two ceiling lights, sliding slower than the board. */
  function sheen(c) {
    const [sx0, sy0] = toScreen(c, F, A.x, A.y), [sx1, sy1] = toScreen(c, F, A.x + A.w, A.y + A.h);
    tg.save();
    tg.beginPath(); tg.rect(sx0, sy0, sx1 - sx0, sy1 - sy0); tg.clip();
    const px = -(c.x - A.x) * c.z * 0.35, py = -(c.y - A.y) * c.z * 0.2, s = Math.min(width, height);
    // a window: two tall panes, skewed, very soft
    for (const [ox, wpane] of [[0.62, 0.11], [0.75, 0.09]]) {
      const x = ((ox * width + px) % (width * 1.8) + width * 1.8) % (width * 1.8) - width * 0.3;
      const gr = tg.createLinearGradient(x - wpane * s, 0, x + wpane * s, 0);
      gr.addColorStop(0, 'rgba(255, 255, 255, 0)'); gr.addColorStop(0.3, 'rgba(255, 255, 255, 0.11)');
      gr.addColorStop(0.7, 'rgba(255, 255, 255, 0.11)'); gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      tg.fillStyle = gr;
      tg.beginPath();
      const sk = 0.28 * height;
      tg.moveTo(x - wpane * s + sk, py - 0.1 * height); tg.lineTo(x + wpane * s + sk, py - 0.1 * height);
      tg.lineTo(x + wpane * s - sk, py + 1.2 * height); tg.lineTo(x - wpane * s - sk, py + 1.2 * height);
      tg.fill();
    }
    // ceiling lights: soft bright streaks near the top of the board
    for (const [ox, oy, l] of [[0.22, 0.06, 0.2], [0.68, 0.035, 0.16]]) {
      const x = ((ox * width + px * 1.3) % (width * 1.6) + width * 1.6) % (width * 1.6) - width * 0.3, y = sy0 + oy * height * c.z + py * 0.3;
      tg.save(); tg.translate(x, y); tg.scale(l * width, 0.018 * height * Math.max(0.6, c.z));
      const rg = tg.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, 'rgba(255, 255, 255, 0.7)'); rg.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)'); rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      tg.fillStyle = rg; tg.beginPath(); tg.arc(0, 0, 1, 0, TAU); tg.fill();
      tg.restore();
    }
    tg.restore();
  }

  B.render = (time, { cam, T, under, over, lying = null, eraserAt, type: typeLayer = type } = {}) => {
    const c = cam.at(time);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
    wall(c);
    surface(c);
    trayProps(c, lying, eraserAt);
    if (under) { g.save(); under(g, c); g.restore(); applyCamera(g, c, F); }
    if (T) inkLayer(c, T, time);
    if (typeLayer) typeLayer.style.transform = cssCamera(c, F);
    if (T) writeText(T, time);
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1; tg.filter = 'none';
    tg.clearRect(0, 0, width, height);
    sheen(c);
    if (over) { tg.save(); over(tg, c); tg.restore(); }
    if (T) for (const w of T.wipes) { const p = eraserPose(w, time, F); if (p) eraser(tg, c, F, p.x, p.y, { lift: p.lift }); }
    if (T) for (const p of T.pens) { const pose = penPose(p, time, c, F, T.leave ?? 0); if (pose) marker(tg, c, F, pose, p, time); }
    return c;
  };
  return B;
}

/** Reveals every written line up to the pen's front at `time` (a soft-edged mask per line). */
function writeText(T, time) {
  for (const it of T.texts) {
    const li = it.li;
    if (time <= it.t0) { li.style.visibility = 'hidden'; continue; }
    li.style.visibility = '';
    if (time >= it.t1) { li.style.webkitMaskImage = li.style.maskImage = ''; continue; }
    const f = it.front(time), x = f.x - it.L.left, soft = it.L.size * 0.14;
    const m = `linear-gradient(90deg, #000 0px, #000 ${Math.max(0, x - soft).toFixed(1)}px, transparent ${x.toFixed(1)}px)`;
    li.style.webkitMaskImage = m; li.style.maskImage = m;
  }
}

/**
 * Wipes written HTML with a wipe of the lesson (`T.wipe`): the element fades to a ghost from
 * the left as the eraser passes over its box. Call after `render()`.
 */
export function wipeText(el, w, time, ghost = 0.06) {
  if (time <= w.t0) { el.style.webkitMaskImage = el.style.maskImage = el.style.filter = ''; return; }
  const k = clamp((time - w.t0) / (w.t1 - w.t0)), x = (k * 112 - 6).toFixed(1);
  const m = time >= w.t1 ? `linear-gradient(rgba(0,0,0,${ghost}), rgba(0,0,0,${ghost}))` : `linear-gradient(90deg, rgba(0,0,0,${ghost}) ${x}%, #000 ${(+x + 6).toFixed(1)}%)`;
  el.style.webkitMaskImage = el.style.maskImage = m;
  // what is left is a smudge, not letters: it softens once the eraser has passed
  const soft = ramp(time, w.t1, 0.2);
  el.style.filter = soft > 0 ? `blur(${(soft * 0.07).toFixed(3)}em)` : '';
}

// ---------------------------------------------------------------- the marker, the eraser, magnets, notes

/**
 * The floating marker at a pose (board px), drawn in frame pixels: a white barrel with its cap
 * posted on the end in the ink's colour, a grey cone and the felt nib. It leans up and to the
 * right, lifts towards the viewer between strokes (its shadow sliding away and softening) and
 * never has a hand.
 */
function marker(g, c, F, pose, pen, time) {
  const [sx, sy] = toScreen(c, F, pose.x, pose.y);
  const z = pose.ang != null ? c.z : clamp(c.z, 0.45, 1.5), L = 30 * F.u * z, lift = pose.lift;
  const sway = Math.sin(time * 2.1 + pen.id.length) * 0.03 + (pose.writing ? Math.sin(time * 13) * 0.015 : 0);
  const ang = pose.ang ?? -1.02 + sway - lift * 0.08;
  const up = lift * 2.6 * F.u * z;
  const r = 0.055 * L;
  // the shadow on the board: down and to the right of the lamp, softer the higher it is
  g.save();
  g.filter = `blur(${((0.35 + lift * 1.1) * F.u * z).toFixed(1)}px)`;
  g.fillStyle = `rgba(30, 36, 44, ${0.24 - lift * 0.08})`;
  g.translate(sx + (0.5 + 1.6 * lift) * F.u * z, sy + (0.7 + 2.2 * lift) * F.u * z);
  g.rotate(ang + 0.07);
  g.beginPath(); g.roundRect(0.02 * L, -r * 0.95, 0.98 * L, r * 1.9, r * 0.9); g.fill();
  g.restore();
  g.save();
  g.translate(sx - up * 0.2, sy - up);
  g.rotate(ang);
  const cyl = (x0, x1, rr, light, dark) => {
    const gr = g.createLinearGradient(0, -rr, 0, rr);
    gr.addColorStop(0, dark); gr.addColorStop(0.18, light); gr.addColorStop(0.32, '#ffffff');
    gr.addColorStop(0.5, light); gr.addColorStop(1, dark);
    g.fillStyle = gr;
    g.beginPath(); g.roundRect(x0, -rr, x1 - x0, 2 * rr, rr * 0.35); g.fill();
  };
  const [cr, cgc, cb] = rgbOf(pen.colour);
  const deep = `rgb(${cr * 0.55 | 0}, ${cgc * 0.55 | 0}, ${cb * 0.55 | 0})`;
  const lit = `rgb(${Math.min(255, cr * 1.25 + 30) | 0}, ${Math.min(255, cgc * 1.25 + 30) | 0}, ${Math.min(255, cb * 1.25 + 30) | 0})`;
  // the felt nib and the cone
  g.fillStyle = deep;
  g.beginPath(); g.moveTo(-0.004 * L, -r * 0.26); g.quadraticCurveTo(-0.03 * L, 0, -0.004 * L, r * 0.26); g.lineTo(0.05 * L, r * 0.36); g.lineTo(0.05 * L, -r * 0.36); g.closePath(); g.fill();
  const cone = g.createLinearGradient(0, -r, 0, r);
  cone.addColorStop(0, '#6f757b'); cone.addColorStop(0.3, '#c5cacf'); cone.addColorStop(1, '#5c6167');
  g.fillStyle = cone;
  g.beginPath(); g.moveTo(0.045 * L, -r * 0.4); g.lineTo(0.15 * L, -r * 0.92); g.lineTo(0.15 * L, r * 0.92); g.lineTo(0.045 * L, r * 0.4); g.closePath(); g.fill();
  // the barrel, a coloured ring and the posted cap
  cyl(0.145 * L, 0.8 * L, r, '#eceef0', '#9aa0a6');
  g.fillStyle = pen.colour; g.fillRect(0.2 * L, -r, 0.035 * L, 2 * r);
  g.fillStyle = 'rgba(255, 255, 255, 0.35)'; g.fillRect(0.2 * L, -r * 0.62, 0.035 * L, r * 0.18);
  cyl(0.74 * L, 1.0 * L, r * 1.14, lit, deep);
  g.fillStyle = 'rgba(0, 0, 0, 0.22)'; g.fillRect(0.74 * L, -r * 1.14, 0.012 * L, r * 2.28);
  // the cap's clip
  g.fillStyle = deep;
  g.beginPath(); g.roundRect(0.8 * L, -r * 1.42, 0.17 * L, r * 0.34, r * 0.15); g.fill();
  g.restore();
}

/**
 * The felt eraser at (x, y) board px, turned by `rot`, lifted by `lift` (0–1); drawn in frame
 * pixels with its shadow.
 */
export function eraser(g, c, F, x, y, { rot = -0.06, lift = 0 } = {}) {
  const [sx, sy] = toScreen(c, F, x, y), z = c.z, w = 15 * F.u * z, h = 6.5 * F.u * z, up = lift * 2.5 * F.u * z;
  g.save();
  g.filter = `blur(${((0.6 + lift * 1.2) * F.u * z).toFixed(1)}px)`;
  g.fillStyle = `rgba(30, 36, 44, ${0.3 - lift * 0.1})`;
  g.beginPath(); g.roundRect(sx - w / 2 + (0.6 + up * 0.04) * F.u, sy - h / 2 + (1 + up * 0.05) * F.u, w, h, 1.2 * F.u * z); g.fill();
  g.restore();
  g.save();
  g.translate(sx, sy - up); g.rotate(rot);
  g.fillStyle = '#c3bcae'; g.beginPath(); g.roundRect(-w / 2, h * 0.18, w, h * 0.32, 0.4 * F.u * z); g.fill();
  const eg = g.createLinearGradient(0, -h / 2, 0, h * 0.25);
  eg.addColorStop(0, '#666d77'); eg.addColorStop(0.4, '#3d424a'); eg.addColorStop(1, '#25292e');
  g.fillStyle = eg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h * 0.74, 1.2 * F.u * z); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.16)'; g.beginPath(); g.roundRect(-w / 2 + 0.8 * F.u * z, -h / 2 + 0.5 * F.u * z, w - 1.6 * F.u * z, h * 0.14, 0.5 * F.u * z); g.fill();
  g.restore();
}

/** Where the eraser is on a wipe at `time` ({x, y, lift} or null), coming in and leaving by the right. */
export function eraserPose(w, time, F) {
  const IN = 0.35;
  if (time < w.t0 - IN || time > w.t1 + IN) return null;
  const P0 = w.path.start, P1 = w.path.end;
  if (time < w.t0) { const k = (time - w.t0 + IN) / IN; return { x: P0[0] + 40 * F.u * (1 - k), y: P0[1] + 30 * F.u * (1 - k) * (1 - k), lift: 1 - k }; }
  if (time > w.t1) { const k = (time - w.t1) / IN; return { x: P1[0] + 40 * F.u * k, y: P1[1] + 30 * F.u * k * k, lift: k }; }
  const [x, y] = w.path.at(w.path.len * (time - w.t0) / (w.t1 - w.t0));
  return { x, y, lift: 0 };
}

/**
 * A round magnet at (x, y) board px, radius r (px at zoom 1), in a colour; `lift` (0–1) holds
 * it above the board as it comes down. Drawn in frame pixels.
 */
export function magnet(g, c, F, x, y, r, colour, { lift = 0 } = {}) {
  const [sx, sy] = toScreen(c, F, x, y), z = c.z, R = r * z * (1 + lift * 0.12), up = lift * 3 * F.u * z;
  g.save();
  g.filter = `blur(${((0.35 + lift * 1.4) * F.u * z).toFixed(1)}px)`;
  g.fillStyle = `rgba(30, 30, 40, ${0.38 - lift * 0.18})`;
  g.beginPath(); g.ellipse(sx + (0.35 + lift * 1.5) * F.u * z, sy + (0.55 + lift * 2) * F.u * z, R * 1.02, R * 0.98, 0, 0, TAU); g.fill();
  g.restore();
  const [r0, g0, b0] = rgbOf(colour);
  const dark = `rgb(${r0 * 0.5 | 0}, ${g0 * 0.5 | 0}, ${b0 * 0.5 | 0})`;
  // the rim, then the flat top, lit from the top left, and its gloss
  g.fillStyle = dark;
  g.beginPath(); g.arc(sx, sy - up, R, 0, TAU); g.fill();
  const gr = g.createLinearGradient(sx - R, sy - up - R, sx + R, sy - up + R);
  gr.addColorStop(0, `rgb(${Math.min(255, r0 + 70)}, ${Math.min(255, g0 + 70)}, ${Math.min(255, b0 + 70)})`);
  gr.addColorStop(0.5, colour);
  gr.addColorStop(1, `rgb(${r0 * 0.75 | 0}, ${g0 * 0.75 | 0}, ${b0 * 0.75 | 0})`);
  g.fillStyle = gr;
  g.beginPath(); g.arc(sx - R * 0.04, sy - up - R * 0.06, R * 0.86, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.5)';
  g.beginPath(); g.ellipse(sx - R * 0.34, sy - up - R * 0.4, R * 0.3, R * 0.13, -0.6, 0, TAU); g.fill();
}

/**
 * A sticky note on the board, drawn in board px under the ink: a square of paper `s` wide,
 * turned by `rot`, its lower edge curling away from the board. `lift` (0–1) as it is pressed on.
 */
export function note(g, c, F, x, y, s, { rot = 0, colour, lift = 0, C } = {}) {
  const col = colour ?? (C ? C.note : '#f4dc6a');
  applyCamera(g, c, F);
  g.save();
  g.translate(x, y); g.rotate(rot);
  const k = 1 + lift * 0.08;
  g.scale(k, k);
  g.save();
  g.filter = `blur(${((0.5 + lift * 1.6) * F.u).toFixed(1)}px)`;
  g.fillStyle = `rgba(40, 40, 30, ${0.26 - lift * 0.1})`;
  g.beginPath(); g.moveTo(-s / 2 + 0.3 * F.u, -s / 2 + 0.5 * F.u); g.lineTo(s / 2 + 0.3 * F.u, -s / 2 + 0.5 * F.u);
  g.lineTo(s / 2 + 0.9 * F.u + lift * F.u, s / 2 + 1.4 * F.u + lift * 2 * F.u); g.lineTo(-s / 2 + 0.2 * F.u, s / 2 + 1.1 * F.u + lift * 2 * F.u); g.fill();
  g.restore();
  const ng = g.createLinearGradient(0, -s / 2, 0, s / 2);
  ng.addColorStop(0, mix(col, '#000000', 0.04)); ng.addColorStop(0.12, col); ng.addColorStop(0.8, mix(col, '#ffffff', 0.12)); ng.addColorStop(1, mix(col, '#ffffff', 0.22));
  g.fillStyle = ng;
  g.beginPath(); g.moveTo(-s / 2, -s / 2); g.lineTo(s / 2, -s / 2); g.lineTo(s / 2 + 0.15 * F.u, s / 2 - 0.2 * F.u);
  g.quadraticCurveTo(0, s / 2 + 0.25 * F.u, -s / 2, s / 2); g.closePath(); g.fill();
  g.restore();
}

/**
 * A sheet of flip-chart paper held to the board by magnets, in board px under the ink: matte,
 * a little warm, its corners not quite flat.
 */
export function paperSheet(g, c, F, x, y, w, h, { rot = 0, C, lift = 0 } = {}) {
  applyCamera(g, c, F);
  g.save();
  g.translate(x + w / 2, y + h / 2); g.rotate(rot);
  const k = 1 + lift * 0.03;
  g.scale(k, k);
  g.save();
  g.filter = `blur(${((0.6 + lift * 1.5) * F.u).toFixed(1)}px)`;
  g.fillStyle = `rgba(40, 40, 30, ${0.22 - lift * 0.08})`;
  g.fillRect(-w / 2 + (0.4 + lift) * F.u, -h / 2 + (0.6 + lift * 1.5) * F.u, w + 0.3 * F.u, h + 0.5 * F.u);
  g.restore();
  const pg = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  pg.addColorStop(0, C ? C.paper : '#fbfaf6'); pg.addColorStop(1, mix(C ? C.paper : '#fbfaf6', '#d8d2c4', 0.35));
  g.fillStyle = pg;
  g.fillRect(-w / 2, -h / 2, w, h);
  // the paper's tooth, faint, and a fold across the middle where it was folded once
  g.globalAlpha = 0.5;
  g.fillStyle = 'rgba(120, 110, 90, 0.05)';
  g.fillRect(-w / 2, -0.004 * h, w, 0.008 * h);
  g.globalAlpha = 1;
  g.restore();
}

/**
 * Stop motion on the board: a drawing that is wiped and drawn again a little further on, a few
 * times a second, each earlier position leaving a fading ghost. `make(k, n)` returns the strokes
 * of step k of n; the result goes into the lesson's ink with `T.strokes.push(...)`: each step
 * shows from its own exposure until the next and then as a ghost for `trail` exposures.
 */
export function stopMotion(make, { from = 0, to = 4, fps = 6, trail = 3, ghost = 0.07, colour, w, alpha = 0.92 } = {}) {
  const out = [];
  const n = Math.max(1, Math.round((to - from) * fps));
  for (let k = 0; k <= n; k++) {
    const t0 = from + k / fps, t1 = from + (k + 1) / fps;
    for (const s of flatten(make(k, n))) {
      s.color = s.color ?? colour; s.w = s.w ?? w ?? 0.6 * UNIT; s.alpha = alpha; s.dry = 0;
      s.t0 = t0 - 1e-4; s.t1 = t0;
      s.ghostAt = time => {
        if (time < t0) return -1;
        if (time < t1 || k === n) return 0;
        const age = Math.floor((time - t1) * fps + 1e-6) + 1;
        return age <= trail ? ghost * (1 - (age - 1) / trail) : -1;
      };
      out.push(s);
    }
  }
  return out;
}
