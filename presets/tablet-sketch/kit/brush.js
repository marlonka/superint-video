/**
 * tablet-sketch medium: a drawing made on a tablet, layer by layer, on a cream canvas.
 *
 * A scene is one canvas in the scene's own pixels (1 vmin = `u`). A stylus (a plain one, no
 * hand and no app around it) draws on four layers that are always stacked in the same order,
 * whenever they were drawn: the sketch (light blue pencil, grainy, faded once the ink is on),
 * the paint (flat colour fills that drop in one at a time from where the stylus taps, a little
 * off the line; highlighter bands; shadows multiplied over the fills; white highlights), the
 * ink (a pressure brush: thin where it lands and lifts, full in the middle) and, in HTML over
 * them, the lettering, revealed at the stylus's front so Studio can edit it. The canvas turns
 * and zooms under the stylus as an artist turns it (`camera()` keys carry a rotation); a scene
 * leaves when its drawing is selected and dragged off (`select`).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame. Nothing is accumulated between frames; textures are made once, seeded.
 *
 * Adapted from Lemo-Opuscar, styles/whiteboard/demo/engine/wb.js (MIT, Copyright (c) 2026
 * SecondFirst Pty Ltd, trading as LemoLab): resampling and Chaikin smoothing of a stroke, its
 * hand wobble along the normal, the ribbon with its pressure profile, the tool's hops between
 * strokes and its trips to a parking place off the frame, and the camera that zooms on a log
 * scale.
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
    paper: v('paper', '#f4ede0'), paperShade: v('paper-shade', '#e6dccb'), sketch: v('sketch', '#6d9ccf'),
    ink: v('ink', '#2b2420'), accent: v('accent', '#d6553a'), marker: v('marker', '#f3cf5f'),
    wheat: v('wheat', '#e8bb62'), crust: v('crust', '#b9763f'), dough: v('dough', '#f2e0b8'),
    leaf: v('leaf', '#7fa55b'), sky: v('sky', '#93c0cb'), plum: v('plum', '#8b5c7d'),
    shade: v('shade', '#6a5040'), light: v('light', '#fffaf0'),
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
/** Sets the unit (1 vmin in px) the shape builders measure in. `page()` calls it. */
export const setUnit = u => { UNIT = u; };
/** The unit (1 vmin in px) the shape builders measure in. */
export const unit = () => UNIT;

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
 * One stroke of the stylus: a polyline (points as [[x, y], …] or flat) that the hand follows.
 * Options: `color` (a token value; else the pen's), `w` (nib width in px; else the pen's),
 * `jitter` (hand wobble, 1 = normal), `smooth` (Chaikin passes), `over` (overshoot at the end,
 * px), `key` (seed), `speed` (px/s; else the lesson's), `kind` ('line', 'dash', 'fill').
 */
export class Stroke {
  constructor(pts, o = {}) {
    const flat = Array.isArray(pts[0]) ? pts.flat() : Array.from(pts);
    this.color = o.color ?? null; this.w = o.w ?? null; this.alpha = o.alpha ?? null;
    this.kind = o.kind || 'line'; this.speed = o.speed;
    this.key = o.key ?? `s${AUTO++}`;
    const seed = random(this.key, 0) * 1000;
    this.seed = seed; this.layer = o.layer ?? null; this.mode = o.mode ?? null;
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
 * The pressure of a stroke at arc length D (0–1 of its width). A brush lands thin, swells and
 * lifts thin, with a slow swell along the way; the pencil only wavers; a band (highlighter)
 * keeps its width.
 */
function pressure(s, D, w, mode) {
  if (mode === 'pencil') return 0.7 + 0.3 * vnoise(D / (3 * w) + s.seed);
  if (mode === 'band') return 0.94 + 0.06 * vnoise(D / (2 * w) + s.seed);
  const a = clamp(D / (2.6 * w)), b = clamp((s.len - D) / (3.4 * w));
  return (0.08 + 0.92 * Math.pow(a, 0.6)) * (0.08 + 0.92 * Math.pow(b, 0.75)) * (0.8 + 0.2 * vnoise(D / (10 * w) + s.seed));
}

/**
 * Adds the first L px of a stroke to the current path as a ribbon of width `w` shaped by the
 * tool's pressure (`mode`: 'brush', 'pencil', 'band'). Returns false when nothing is drawn yet.
 */
function ribbon(g, s, L, w, mode = 'brush') {
  const p = s.pts, c = s.cum, n = c.length;
  if (L <= 0) return false;
  if (s.len < w * 1.2 || n < 2) {
    const r = w * (mode === 'brush' ? 0.42 : 0.5);
    g.moveTo(p[0] + r, p[1]); g.arc(p[0], p[1], r, 0, TAU);
    return true;
  }
  let m = n;
  for (let i = 1; i < n; i++) if (c[i] > L) { m = i + 1; break; }
  const X = new Float32Array(m), Y = new Float32Array(m), H = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    let D;
    if (i === m - 1 && c[Math.min(i, n - 1)] > L) { const q = s.at(L); X[i] = q[0]; Y[i] = q[1]; D = L; }
    else { X[i] = p[2 * i]; Y[i] = p[2 * i + 1]; D = c[i]; }
    H[i] = w * 0.5 * pressure(s, D, w, mode);
  }
  const nx = new Float32Array(m), ny = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
    const tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
    nx[i] = -ty / tl; ny[i] = tx / tl;
    if (mode === 'brush') {
      // The flexible brush bends under a pull and recovers after a corner.
      // Measure on the untrimmed trace so the deposited edge stays still.
      const prev = 2 * Math.max(0, i - 3), next = 2 * Math.min(n - 1, i + 3);
      const ax = p[2 * i] - p[prev], ay = p[2 * i + 1] - p[prev + 1];
      const bx = p[next] - p[2 * i], by = p[next + 1] - p[2 * i + 1];
      const bend = (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
      const drag = .17 * H[i] * bend;
      H[i] *= 1 + .14 * ty / tl + .2 * Math.abs(bend);
      X[i] -= nx[i] * drag; Y[i] -= ny[i] * drag;
    }
  }
  g.moveTo(X[0] + nx[0] * H[0], Y[0] + ny[0] * H[0]);
  for (let i = 1; i < m; i++) g.lineTo(X[i] + nx[i] * H[i], Y[i] + ny[i] * H[i]);
  if (mode === 'band') {
    // a highlighter's chisel: square ends, cut a little on the slant
    const j = m - 1;
    g.lineTo(X[j] + (.35 * ny[j] - nx[j]) * H[j], Y[j] - (.35 * nx[j] + ny[j]) * H[j]);
    for (let i = m - 2; i >= 0; i--) g.lineTo(X[i] - nx[i] * H[i], Y[i] - ny[i] * H[i]);
    g.lineTo(X[0] + (nx[0] - .35 * ny[0]) * H[0], Y[0] + (ny[0] + .35 * nx[0]) * H[0]);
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

/** A closed outline resampled every `step` px and its edge moved in and out a little by noise. */
function roughen(P, amp, seed, step = 0.7 * UNIT) {
  const flat = [...P.flat(), P[0][0], P[0][1]];
  const q = resample(flat, Math.max(1.5, step));
  const out = [];
  let s = 0;
  for (let i = 0; i < q.length - 2; i += 2) {
    const j = Math.min(i + 2, q.length - 2), tx = q[j] - q[Math.max(0, i - 2)], ty = q[j + 1] - q[Math.max(1, i - 1)], tl = Math.hypot(tx, ty) || 1;
    if (i) s += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
    const d = amp * ((vnoise(s / (3 * UNIT) + seed) - 0.5) * 1.6 + (vnoise(s / (0.8 * UNIT) + seed * 2.3) - 0.5) * 0.6);
    out.push([q[i] - ty / tl * d, q[i + 1] + tx / tl * d]);
  }
  return out;
}

/**
 * A flat colour fill of the outline `poly` ([[x, y], …]) on the paint layer, dropped in from
 * the point the stylus taps (`at`, else the middle) over `dur` seconds: its edge a little
 * rough and the whole fill set `offset` px off the ink line, as a quick fill on a layer under
 * the ink is. `layer` 'shade' multiplies it over the fills (with the shadow tool's colour and
 * `alpha`, else 0.3).
 */
export function fill(poly, o = {}) {
  const P = Array.isArray(poly[0]) ? poly : Array.from({ length: poly.length / 2 }, (_, i) => [poly[2 * i], poly[2 * i + 1]]);
  let cx = 0, cy = 0;
  for (const [x, y] of P) { cx += x / P.length; cy += y / P.length; }
  const tap = o.at ?? [cx, cy];
  const s = new Stroke([tap, [tap[0] + 0.01, tap[1] + 0.01]], { jitter: 0, key: o.key, kind: 'fill' });
  s.layer = o.layer ?? 'flat'; s.color = o.color ?? null; s.alpha = o.alpha ?? (s.layer === 'shade' ? 0.3 : 1); s.dur = o.dur;
  const off = o.offset ?? [0.32 * UNIT, 0.26 * UNIT];
  s.rough = roughen(P, o.rough ?? 0.14 * UNIT, s.seed).map(([x, y]) => [x + off[0], y + off[1]]);
  s.tap = tap;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, R = 0;
  for (const [x, y] of s.rough) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); R = Math.max(R, Math.hypot(x - tap[0], y - tap[1])); }
  s.box = [x0, y0, x1, y1]; s.R = R * 1.02;
  return s;
}
/** A shadow over the fills: `fill()` on the shadow layer. */
export const shade = (poly, o = {}) => fill(poly, { layer: 'shade', rough: 0.1 * UNIT, ...o });
/** A highlighter band behind a word: from x0 to x1 at height y, `h` px thick. */
export const band = (x0, x1, y, h, o = {}) => {
  const s = new Stroke([[x0, y + h * 0.04], [lerp(x0, x1, 0.5), y - h * 0.03], [x1, y + h * 0.02]], { jitter: 0.25, smooth: 2, ...o });
  s.layer = 'band'; s.mode = 'band'; s.w = h; s.alpha = o.alpha ?? 0.88;
  return s;
};
/** A white highlight stroke on the paint layer. */
export const light = (pts, o = {}) => { const s = new Stroke(flatOf(pts), { smooth: 2, jitter: 0.4, ...o }); s.layer = 'light'; return s; };
/** A sketch-layer stroke (light blue pencil). */
export const sketch = (pts, o = {}) => { const s = new Stroke(flatOf(pts), { jitter: 1.4, ...o }); s.layer = 'sketch'; return s; };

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
 * A zig-zag fill inside a polygon, the way a pen colours in: one stroke, back and forth at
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
 * A camera over the canvas from keys [t, x, y, zoom, ease?, turn?]: (x, y) is the canvas point
 * at the frame's centre; zoom 1 shows the scene at its own size; `turn` (radians) turns the
 * canvas as an artist turns it under the stylus. Zoom moves on a log scale and the position
 * follows it so a push feels like a dolly. Eases: 'io' (default), 'i', 'o', 'l', 's'. `creep`
 * [px/s, px/s] keeps the camera moving slowly after its last key; `exit` {at, dx, dy, dur}
 * moves it away from `at` (0 = never): the way a dragged drawing leaves.
 */
export function camera(keys, { creep = [0, 0], exit = null } = {}) {
  const K = keys.map(k => ({ t: k[0], x: k[1], y: k[2], z: k[3], e: k[4] || 'io', r: k[5] ?? 0 }));
  const EZ = { io: E.smoother, i: E.inCubic, o: E.outCubic, l: E.linear, s: E.smooth };
  const last = K[K.length - 1];
  return {
    keys: K,
    at(t) {
      let c;
      if (t <= K[0].t) c = { x: K[0].x, y: K[0].y, z: K[0].z, r: K[0].r };
      else if (t >= last.t) c = { x: last.x, y: last.y, z: last.z, r: last.r };
      else {
        let i = 0;
        while (t > K[i + 1].t) i++;
        const a = K[i], b = K[i + 1], e = (EZ[b.e] || E.smoother)((t - a.t) / (b.t - a.t));
        const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e));
        const wgt = Math.abs(b.z - a.z) > 1e-4 ? (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z) : e;
        c = { x: lerp(a.x, b.x, wgt), y: lerp(a.y, b.y, wgt), z, r: lerp(a.r, b.r, e) };
      }
      // the creep eases in over a second after the last key, so the landing stays soft
      const held = Math.max(0, t - last.t), hold = held < 1 ? held * held / 2 : held - 0.5;
      c.x += creep[0] * hold; c.y += creep[1] * hold;
      if (exit && exit.at > 0) {
        const k = ramp(t, exit.at, exit.dur ?? 0.55, E.inCubic);
        c.x += (exit.dx ?? 0) * k; c.y += (exit.dy ?? 0) * k;
      }
      return c;
    },
  };
}
const camMatrix = (c, F) => {
  const a = Math.cos(c.r || 0) * c.z, b = Math.sin(c.r || 0) * c.z;
  return [a, b, -b, a, F.cx - (a * c.x - b * c.y), F.cy - (b * c.x + a * c.y)];
};
/** Canvas point → frame pixel. */
export const toScreen = (c, F, x, y) => { const [a, b, , , e, f] = camMatrix(c, F); return [a * x - b * y + e, b * x + a * y + f]; };
/** Frame pixel → canvas point. */
export const toBoard = (c, F, sx, sy) => {
  const cs = Math.cos(c.r || 0), sn = Math.sin(c.r || 0), dx = sx - F.cx, dy = sy - F.cy;
  return [c.x + (dx * cs + dy * sn) / c.z, c.y + (-dx * sn + dy * cs) / c.z];
};
/** Puts a canvas context into canvas coordinates. */
export const applyCamera = (g, c, F) => g.setTransform(...camMatrix(c, F));
/** The same transform for the HTML lettering layer. */
export const cssCamera = (c, F) => `matrix(${camMatrix(c, F).map((v, i) => v.toFixed(i < 4 ? 5 : 2)).join(', ')})`;

// ---------------------------------------------------------------- type

let metricsCache = null;
/** The lettering's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `700 1000px ${getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif'}`;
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

/** The weight for lettering of a given size (px): bold for titles and figures, medium for labels. `u` = vmin. */
export function inkWeight(size, u) {
  return size / u >= 5.2 ? 700 : 500;
}

/** Positions an absolutely placed element in canvas px. */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
}

/** Places set text so that the top of its first capitals is at (x, y) canvas px. */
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
 * Sets `text` into `el` (*words* in the accent colour, _words_ marked as `.given` for a
 * highlighter band), fits it if `fit` is given (fitText options, sizes in vmin) and groups the
 * words into lines (`.ln > .li`), each written on by the pen in turn. A last line of one word
 * takes the word before along where that adds no line and leaves no lone word before it. An
 * element with `width: max-content` stays on one line; one with `text-wrap: balance` gets
 * even lines. Rebuilt only when text, width, size or fit change. Returns the lines (`.li`).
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
    // a mark may end inside a word's punctuation (_backen_!): compare letters and figures only
    const bare = s => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    for (const w of words) if (k < want.length && bare(w.textContent) === bare(want[k])) { w.classList.add('given'); k++; }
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
    // kept only where it adds no line and leaves no lone word on the line before
    const lone = again.length > 1 && again[again.length - 2].length === 1 && lines[lines.length - 2].length > 1;
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length || lone) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln"><span class="li">${l.map(p => p.outerHTML).join(' ')}</span></span>`).join('');
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * The marked (_word_) runs of set text in canvas px (call with the type layer untransformed):
 * for each, the left and right of its letters, its baseline and the font size; a highlighter
 * band is laid from these.
 */
export function markedWords(el) {
  const base = el.offsetParent ? el.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
  const size = parseFloat(getComputedStyle(el).fontSize), lh = parseFloat(getComputedStyle(el).lineHeight) / size || 1.14;
  const range = document.createRange(), out = [];
  for (const w of el.querySelectorAll('.given')) {
    let x0 = Infinity, x1 = -Infinity, top = Infinity;
    const walker = document.createTreeWalker(w, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const t = node.textContent;
      for (let i = 0; i < t.length; i++) {
        if (/[\s.,:;!?…"“”„'‚‘’»«()]/.test(t[i])) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        x0 = Math.min(x0, r.left - base.left); x1 = Math.max(x1, r.right - base.left); top = Math.min(top, r.top - base.top);
      }
    }
    if (x1 < x0) continue;
    // a glyph's box is the font's line box: its baseline sits where the line box puts it
    const { ascent, descent } = metrics(), boxTop = top;
    out.push({ x0, x1, base: boxTop + size * ascent, size, el: w, lh });
    void descent;
  }
  // words next to each other on one line make one run
  const runs = [];
  for (const m of out) {
    const last = runs[runs.length - 1];
    if (last && Math.abs(last.base - m.base) < 2 && m.x0 - last.x1 < m.size * 0.45) last.x1 = m.x1;
    else runs.push({ ...m });
  }
  return runs;
}

/**
 * The ink of set text in canvas px (call with the type layer untransformed): left and right of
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
 * Measures the lines of a written element in canvas px: for each line its box, baseline,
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
 * The timeline of one scene: tools on one stylus draw shapes, drop fills and letter lines.
 * Build it once per set of props (it measures text), then hand it to `page().render()` every
 * frame.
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
    strokes: [], texts: [], speed: 110 * u, travel: 170 * u,
    /** The one stylus every tool is held in: its jobs, in time. */
    stylus: { id: 'stylus', segs: [], park: [1.12, 1.15] },
    /**
     * A tool on the stylus: `colour` (a token value), width `w` (px), the `layer` it draws on
     * ('sketch', 'ink', 'flat', 'shade', 'light', 'band') and its pressure `mode` ('brush',
     * 'pencil', 'band'). All tools share the stylus, so their jobs follow one another.
     */
    pen(id, colour, o = {}) {
      const layer = o.layer ?? 'ink';
      return {
        id, colour, layer, segs: T.stylus.segs,
        w: o.w ?? (layer === 'sketch' ? 0.26 * u : layer === 'light' ? 0.5 * u : 0.62 * u),
        mode: o.mode ?? (layer === 'sketch' ? 'pencil' : layer === 'band' ? 'band' : 'brush'),
        alpha: o.alpha ?? (layer === 'sketch' ? 0.8 : layer === 'shade' ? 0.3 : layer === 'light' ? 0.9 : 1),
      };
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
      const busy = pen.segs.reduce((m, s) => Math.max(m, s.t1), -Infinity);
      if (busy > t - 0.02) t = busy + 0.05;
      const fixed = s => s.kind === 'fill';
      const gaps = list.map((s, i) => (i ? clamp(Math.hypot(s.start[0] - list[i - 1].end[0], s.start[1] - list[i - 1].end[1]) / T.travel, o.minGap ?? 0.04, o.maxGap ?? 0.22) : 0));
      let durs;
      if (o.by) {
        const win = Math.max(0.1, o.by - t), G = gaps.reduce((a, b) => a + b, 0);
        const gs = G > win * 0.35 ? (win * 0.35) / G : 1;
        for (let i = 0; i < gaps.length; i++) gaps[i] *= gs;
        let avail = win - G * gs;
        // a fill drops in at its own pace; the lines share what is left
        const nf = list.filter(fixed).length, fd = nf ? Math.min(0.22, avail * (nf === list.length ? 1 : 0.4) / nf) : 0;
        avail -= fd * nf;
        const len = list.reduce((a, s) => a + (fixed(s) ? 0 : s.len), 0) || 1;
        durs = list.map(s => (fixed(s) ? fd : s.len / len * avail));
      } else {
        const v = (o.speed ?? T.speed) / (o.slow ?? 1);
        durs = list.map(s => (fixed(s) ? s.dur ?? 0.22 : Math.max(s.kind === 'dash' ? 0.03 : 0.06, s.len / (s.speed ?? v))));
      }
      list.forEach((s, i) => {
        s.color = s.color ?? o.color ?? pen.colour;
        s.w = s.w ?? pen.w; s.alpha = s.alpha ?? pen.alpha; s.layer = s.layer ?? pen.layer; s.mode = s.mode ?? pen.mode;
        t += gaps[i];
        s.t0 = t; s.t1 = t + durs[i];
        const seg = fixed(s)
          ? { kind: 'tap', s, t0: s.t0, t1: s.t1, start: s.tap, end: s.tap, pos: () => s.tap }
          : { kind: 'stroke', s, t0: s.t0, t1: s.t1, start: s.start, end: s.end, pos: tt => s.at(s.prog(tt) * s.len) };
        pen.segs.push(seg);
        T.stylus.sorted = false;
        T.strokes.push(s);
        t = s.t1;
      });
      return t;
    },
    /**
     * Writes the lines of `el` (set with setLines) from `at`, letter by letter at a hand's pace
     * (`speed` scales it; `by` fits it). `pens` is one pen, or {ink, red, blue}: then *red*
     * words are lettered with the red tool and _blue_ ones with the blue, each taking over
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
      const busy = T.stylus.segs.reduce((m, s) => Math.max(m, s.t1), -Infinity);
      if (busy > t - 0.02) t = busy + 0.05;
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
          T.stylus.sorted = false;
        }
      });
      return t;
    },
    /** The time the stylus is done. */
    get end() { return Math.max(0, ...T.stylus.segs.map(s => s.t1)); },
  };
  return T;
}

/** Where the stylus is at `t` in canvas px, how high it is lifted (0–1), and whether it touches. */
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

/** Specks of grain, tiling, seeded: dark specks for the paper, holes for pencil and paint. */
function grainTile(seed, N = 160, density = 0.5, colour = [110, 84, 58], max = 255) {
  const cv = canvas2d(N, N), g = cv.getContext('2d'), R = rng(seed), img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = R();
    const a = v < density ? Math.pow(R(), 2.2) * max : 0;
    img.data[4 * i] = colour[0]; img.data[4 * i + 1] = colour[1]; img.data[4 * i + 2] = colour[2]; img.data[4 * i + 3] = a;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

/** The canvas's paper: soft clouds of tone and a few fibres over the grain, tiling. */
function paperTile(seed, u) {
  const N = 512, cv = canvas2d(N, N), g = cv.getContext('2d'), R = rng(`${seed}-paper`);
  for (let i = 0; i < 26; i++) {
    const x = R() * N, y = R() * N, r = (0.1 + R() * 0.22) * N;
    for (const [dx, dy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, `rgba(150, 120, 80, ${(0.018 + R() * 0.02).toFixed(3)})`); gr.addColorStop(1, 'rgba(150, 120, 80, 0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
  g.strokeStyle = 'rgba(120, 95, 65, 0.07)'; g.lineWidth = 0.8;
  for (let i = 0; i < 60; i++) {
    const x = R() * N, y = R() * N, a = R() * TAU, l = 6 + R() * 18;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (R() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.drawImage(grainTile(`${seed}-pg`, 256, 0.3, [120, 92, 60], 70), 0, 0, N, N);
  return cv;
}

// ---------------------------------------------------------------- the page

/**
 * Sets up the canvas of one scene; call once from the first render.
 *   canvas, top: the layers' canvas and the canvas over the lettering; type: the HTML
 *   lettering layer; seed.
 * Returns {F, C, u, render(time, {cam, T, sketch, over, select})}: `sketch` is the sketch
 * layer's opacity at `time` (it is faded once the ink is on), `over(g, c)` draws on top in
 * frame pixels, `select` {box: [x0, y0, x1, y1], at} shows the drawing selected with a dashed
 * frame from `at`, before it is dragged off by the camera's exit.
 */
export function page({ canvas, top, type, width, height, seed = 'page' }) {
  canvas.width = width; canvas.height = height; top.width = width; top.height = height;
  const F = frame(width, height), u = F.u, C = tokens();
  setUnit(u);
  const g = canvas.getContext('2d'), tg = top.getContext('2d');
  const sk = canvas2d(width, height), sg = sk.getContext('2d');
  const pt = canvas2d(width, height), pg = pt.getContext('2d');
  const ik = canvas2d(width, height), ig = ik.getContext('2d');
  const paperPat = g.createPattern(paperTile(seed, u), 'repeat');
  const tile = grainTile(`${seed}-grain`);
  const grainS = sg.createPattern(tile, 'repeat'), grainP = pg.createPattern(tile, 'repeat'), grainI = ig.createPattern(tile, 'repeat');
  const B = { F, C, u, g, tg, seed };

  const viewBox = c => {
    const P = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => toBoard(c, F, x, y));
    return [Math.min(...P.map(p => p[0])) - 40, Math.min(...P.map(p => p[1])) - 40, Math.max(...P.map(p => p[0])) + 40, Math.max(...P.map(p => p[1])) + 40];
  };

  function paper(c, view) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
    g.fillStyle = C.paper; g.fillRect(0, 0, width, height);
    applyCamera(g, c, F);
    paperPat.setTransform(new DOMMatrix().scale(Math.max(0.5, 0.075 * u)));
    g.fillStyle = paperPat; g.fillRect(view[0], view[1], view[2] - view[0], view[3] - view[1]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const vg = g.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.4, width / 2, height / 2, Math.hypot(width, height) * 0.62);
    vg.addColorStop(0, 'rgba(120, 90, 50, 0)'); vg.addColorStop(1, 'rgba(120, 90, 50, 0.09)');
    g.fillStyle = vg; g.fillRect(0, 0, width, height);
  }

  function stroke(cx, s, time, mode, op) {
    const ghost = s.ghostAt ? s.ghostAt(time) : 0;
    if (ghost < 0) return;
    const L = s.prog(time) * s.len;
    cx.globalCompositeOperation = op;
    cx.globalAlpha = ghost > 0 ? ghost : s.alpha ?? 1;
    cx.fillStyle = s.color;
    cx.beginPath();
    if (ribbon(cx, s, L, s.w, mode)) cx.fill();
  }

  function fillShape(cx, s, time, op) {
    const k = clamp((time - s.t0) / Math.max(1e-3, s.t1 - s.t0));
    if (k <= 0 || (s.ghostAt && s.ghostAt(time) < 0)) return;
    cx.save();
    if (k < 1) { cx.beginPath(); cx.arc(s.tap[0], s.tap[1], Math.max(0.5, s.R * E.outCubic(k)), 0, TAU); cx.clip(); }
    // fills lie on their own; shadows and highlights only where there is paint
    cx.globalCompositeOperation = op ?? (s.layer === 'flat' ? 'source-over' : 'source-atop');
    cx.globalAlpha = s.alpha ?? 1;
    cx.fillStyle = s.color;
    cx.beginPath();
    const P = s.rough;
    cx.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) cx.lineTo(P[i][0], P[i][1]);
    cx.closePath();
    cx.fill();
    cx.restore();
  }

  function grain(cx, pat, view, alpha, scale = 0.1) {
    cx.save();
    cx.globalCompositeOperation = 'destination-out'; cx.globalAlpha = alpha;
    pat.setTransform(new DOMMatrix().scale(Math.max(0.5, scale * u)));
    cx.fillStyle = pat; cx.fillRect(view[0], view[1], view[2] - view[0], view[3] - view[1]);
    cx.restore();
  }

  function layers(c, T, time, sketchAlpha, view, skip) {
    const live = T.strokes.filter(s => s.t0 < time && !(skip && skip(s)) && !(s.box[2] + (s.w || 0) < view[0] || s.box[0] - (s.w || 0) > view[2] || s.box[3] + (s.w || 0) < view[1] || s.box[1] - (s.w || 0) > view[3]));
    live.sort((a, b) => a.t0 - b.t0);
    for (const cx of [sg, pg, ig]) {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
      cx.clearRect(0, 0, width, height);
      applyCamera(cx, c, F);
    }
    // the sketch: light blue pencil, broken by the grain
    let any = false;
    for (const s of live) if (s.layer === 'sketch') { stroke(sg, s, time, 'pencil', 'source-over'); any = true; }
    if (any) grain(sg, grainS, view, 0.6, 0.08);
    // the paint: fills, highlighter bands, shadows, highlights, in that order
    for (const s of live) if (s.layer === 'flat') { if (s.kind === 'fill') fillShape(pg, s, time); else stroke(pg, s, time, s.mode ?? 'brush', 'source-over'); }
    for (const s of live) if (s.layer === 'band') stroke(pg, s, time, 'band', 'multiply');
    for (const s of live) if (s.layer === 'shade') { if (s.kind === 'fill') fillShape(pg, s, time); else stroke(pg, s, time, s.mode ?? 'brush', 'source-atop'); }
    for (const s of live) if (s.layer === 'light') stroke(pg, s, time, s.mode ?? 'brush', 'source-atop');
    grain(pg, grainP, view, 0.16, 0.12);
    // the ink: a pressure brush
    for (const s of live) if (!s.layer || s.layer === 'ink') stroke(ig, s, time, s.mode ?? 'brush', 'source-over');
    grain(ig, grainI, view, 0.12, 0.06);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    if (any && sketchAlpha > 0) { g.globalAlpha = sketchAlpha; g.drawImage(sk, 0, 0); }
    g.globalAlpha = 1;
    g.drawImage(pt, 0, 0);
    g.drawImage(ik, 0, 0);
  }

  /** The drawing selected: a dashed frame with handles at the corners, moving with the canvas. */
  function selection(c, S, time) {
    if (!S || !(S.at > 0) || time < S.at) return;
    const k = ramp(time, S.at, 0.15), [x0, y0, x1, y1] = S.box;
    const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => toScreen(c, F, x, y));
    tg.save();
    tg.globalAlpha = k;
    tg.lineWidth = Math.max(1.5, 0.2 * u);
    const path = () => { tg.beginPath(); tg.moveTo(P[0][0], P[0][1]); for (let i = 1; i < 4; i++) tg.lineTo(P[i][0], P[i][1]); tg.closePath(); };
    tg.setLineDash([]); tg.strokeStyle = 'rgba(255, 255, 255, 0.9)'; path(); tg.stroke();
    tg.setLineDash([1.1 * u, 0.8 * u]); tg.lineDashOffset = -onSteps(time, 12) * 9 * u; tg.strokeStyle = 'rgba(43, 36, 32, 0.85)'; path(); tg.stroke();
    tg.setLineDash([]);
    for (const [x, y] of P) {
      tg.fillStyle = '#ffffff'; tg.strokeStyle = 'rgba(43, 36, 32, 0.7)'; tg.lineWidth = Math.max(1, 0.15 * u);
      tg.beginPath(); tg.arc(x, y, 0.75 * u, 0, TAU); tg.fill(); tg.stroke();
    }
    tg.restore();
  }

  B.render = (time, { cam, T, sketch: sketchAlpha = 1, over, select, type: typeLayer = type, skip } = {}) => {
    const c = cam.at(time), view = viewBox(c);
    paper(c, view);
    if (T) layers(c, T, time, sketchAlpha, view, skip);
    if (typeLayer) typeLayer.style.transform = cssCamera(c, F);
    if (T) writeText(T, time);
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1; tg.filter = 'none';
    tg.clearRect(0, 0, width, height);
    if (over) { tg.save(); over(tg, c); tg.restore(); }
    selection(c, select, time);
    if (T) { const pose = penPose(T.stylus, time, c, F, T.leave ?? 0); if (pose) stylus(tg, c, F, pose, time); }
    return c;
  };
  /**
   * The layers of a drawing as separate sheets at `time`, in canvas px without the camera: the
   * strokes for which `pick(s)` holds, as {sketch, flat, shade, light, ink} canvases (the
   * shadows and lights only where there is colour). Drawn over each other in that order they
   * give the page as `render` paints it; apart, they show how it was made.
   */
  let SH = null;
  B.sheets = (T, time, pick = () => true) => {
    if (!SH) SH = Object.fromEntries(['sketch', 'flat', 'shade', 'light', 'ink'].map(k => {
      const cv = canvas2d(width, height), cx = cv.getContext('2d');
      return [k, { cv, cx, pat: cx.createPattern(tile, 'repeat') }];
    }));
    const view = [-40, -40, width + 40, height + 40];
    for (const { cx } of Object.values(SH)) {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
      cx.clearRect(0, 0, width, height);
    }
    const live = T.strokes.filter(s => s.t0 < time && pick(s)).sort((a, b) => a.t0 - b.t0);
    const on = (name, test, draw, g, scale) => {
      let any = false;
      for (const s of live) if (test(s)) { draw(SH[name].cx, s); any = true; }
      if (any) grain(SH[name].cx, SH[name].pat, view, g, scale);
    };
    const any = (cx, s, mode) => (s.kind === 'fill' ? fillShape(cx, s, time, 'source-over') : stroke(cx, s, time, s.mode ?? mode, 'source-over'));
    on('sketch', s => s.layer === 'sketch', (cx, s) => stroke(cx, s, time, 'pencil', 'source-over'), 0.6, 0.08);
    on('flat', s => s.layer === 'flat' || s.layer === 'band', (cx, s) => any(cx, s, s.layer === 'band' ? 'band' : 'brush'), 0.16, 0.12);
    on('shade', s => s.layer === 'shade', (cx, s) => any(cx, s, 'brush'), 0.16, 0.12);
    on('light', s => s.layer === 'light', (cx, s) => any(cx, s, 'brush'), 0.16, 0.12);
    on('ink', s => !s.layer || s.layer === 'ink', (cx, s) => stroke(cx, s, time, s.mode ?? 'brush', 'source-over'), 0.12, 0.06);
    // shadows and lights only where there is colour
    for (const k of ['shade', 'light']) {
      const cx = SH[k].cx;
      cx.globalCompositeOperation = 'destination-in'; cx.drawImage(SH.flat.cv, 0, 0); cx.globalCompositeOperation = 'source-over';
    }
    return Object.fromEntries(Object.entries(SH).map(([k, v]) => [k, v.cv]));
  };
  return B;
}

/** Reveals every lettered line up to the stylus's front at `time` (a soft-edged mask per line). */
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

// ---------------------------------------------------------------- the stylus

/**
 * The stylus at a pose (canvas px), drawn in frame pixels: a slim graphite body, a light cone
 * and a fine tip, no marks or buttons. It leans up and to the right, lifts towards the viewer
 * between strokes (its shadow sliding away and softening) and never has a hand.
 */
function stylus(g, c, F, pose, time) {
  const [sx, sy] = toScreen(c, F, pose.x, pose.y);
  const z = clamp(c.z, 0.6, 1.4), L = 42 * F.u * z, lift = pose.lift;
  const ang = -1.1 + Math.sin(time * 1.7) * 0.025 - lift * 0.07 + (pose.writing ? Math.sin(time * 11) * 0.012 : 0);
  const up = lift * 2.4 * F.u * z, r = 0.04 * L;
  g.save();
  g.filter = `blur(${((0.4 + lift * 1.2) * F.u * z).toFixed(1)}px)`;
  g.fillStyle = `rgba(70, 50, 30, ${(0.22 - lift * 0.08).toFixed(3)})`;
  g.translate(sx + (0.6 + 1.8 * lift) * F.u * z, sy + (0.8 + 2.4 * lift) * F.u * z);
  g.rotate(ang + 0.06);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0.1 * L, -r); g.lineTo(L, -r); g.lineTo(L, r); g.lineTo(0.1 * L, r); g.closePath(); g.fill();
  g.restore();
  g.save();
  g.translate(sx - up * 0.2, sy - up);
  g.rotate(ang);
  const across = (stops, rr) => { const gr = g.createLinearGradient(0, -rr, 0, rr); stops.forEach(([k, col]) => gr.addColorStop(k, col)); return gr; };
  // the tip and its cone
  g.fillStyle = '#3a3633';
  g.beginPath(); g.arc(0.004 * L, 0, r * 0.16, 0, TAU); g.fill();
  g.fillStyle = across([[0, '#a9a49b'], [0.35, '#f1ede6'], [1, '#8f8a82']], r);
  g.beginPath(); g.moveTo(0.004 * L, -r * 0.14); g.lineTo(0.1 * L, -r); g.lineTo(0.1 * L, r); g.lineTo(0.004 * L, r * 0.14); g.closePath(); g.fill();
  // the body
  g.fillStyle = across([[0, '#24272c'], [0.22, '#5d636c'], [0.36, '#8a919a'], [0.55, '#474c54'], [1, '#1d2024']], r);
  g.beginPath(); g.roundRect(0.1 * L, -r, 0.9 * L, 2 * r, [0, r * 0.9, r * 0.9, 0]); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.12)'; g.fillRect(0.1 * L, -r, 0.006 * L, 2 * r);
  g.restore();
}

// ---------------------------------------------------------------- scene helpers

/** The tools a scene works with, all on the lesson's one stylus. */
export function tools(T, C) {
  return {
    sketch: T.pen('sketch', C.sketch, { layer: 'sketch' }), ink: T.pen('ink', C.ink), paint: T.pen('paint', C.wheat, { layer: 'flat' }),
    shade: T.pen('shade', C.shade, { layer: 'shade' }), light: T.pen('light', C.light, { layer: 'light' }),
    band: T.pen('band', C.marker, { layer: 'band' }), accent: T.pen('accent', C.accent),
  };
}
/** The lettering pens for `T.write`: ink, *words* in the accent colour, _words_ in ink. */
export const letters = K => ({ ink: K.ink, red: K.accent, blue: K.ink });
/** Highlighter bands behind the _marked_ words of set text (type layer untransformed). */
export const bandsFor = (el, key) => markedWords(el).map((w, i) => band(w.x0 - 0.05 * w.size, w.x1 + 0.05 * w.size, w.base - 0.22 * w.size, 0.44 * w.size, { key: `${key}-${i}` }));
/** The camera's way in: the canvas turns and settles into place under the stylus. */
export const arrive = (W, H) => [[0, W / 2 - 0.03 * W, H / 2 + 0.03 * H, 1.07, 'o', -0.05], [1, W / 2, H / 2, 1, 'o', 0]];
/** The sketch layer's opacity: up while the drawing is sketched and inked, faded after `at`. */
export const sketchFade = (time, at) => 0.85 - 0.65 * ramp(time, at, 0.7);
/** The way out at `out` (0 = hold): selected, then dragged off to the left. */
export const leave = (W, out) => ({ at: out > 0 ? out + 0.3 : 0, dx: 1.35 * W });

// ---------------------------------------------------------------- painting a drawing

const merge = ds => {
  const o = {};
  for (const d of ds) for (const [k, v] of Object.entries(d)) (o[k] ??= []).push(...flatten(v));
  return o;
};

/**
 * Schedules a layered drawing (`{sketch, ink, flat, shade, light}`: the shapes of each layer,
 * or an array of such drawings, painted together) on the stylus with the tools `K` ({sketch,
 * ink, paint, shade, light}) from `at`, layer after layer as an artist works: the sketch, the
 * ink, the fills one by one, the shadows, the highlights. `by` fits it all in (each layer gets
 * its share, `parts`); without it every layer goes at its tool's pace. Returns the end time.
 */
export function paint(T, K, d, at, o = {}) {
  const D = Array.isArray(d) ? merge(d) : merge([d]);
  const share = { sketch: 0.2, ink: 0.44, flat: 0.2, shade: 0.08, light: 0.08, ...(o.parts || {}) };
  const order = ['sketch', 'ink', 'flat', 'shade', 'light'].filter(k => D[k] && D[k].length);
  const sum = order.reduce((a, k) => a + share[k], 0) || 1;
  let t = at;
  for (const k of order) {
    const tool = K[k === 'flat' ? 'paint' : k];
    t = o.by ? T.draw(tool, D[k], t + 0.02, { by: t + 0.02 + (o.by - at) * share[k] / sum }) : T.draw(tool, D[k], t + 0.02, o[k] || {});
  }
  return t;
}

/**
 * Stop motion on the canvas: a drawing that is cleared and drawn again a little further on, a few
 * times a second, each earlier position leaving a fading ghost. `make(k, n)` returns the strokes
 * of step k of n; the result goes into the lesson with `T.strokes.push(...)`: each step
 * shows from its own exposure until the next and then as a ghost for `trail` exposures.
 */
export function stopMotion(make, { from = 0, to = 4, fps = 6, trail = 3, ghost = 0.07, colour, w, alpha = 0.92 } = {}) {
  const out = [];
  const n = Math.max(1, Math.round((to - from) * fps));
  for (let k = 0; k <= n; k++) {
    const t0 = from + k / fps, t1 = from + (k + 1) / fps;
    for (const s of flatten(make(k, n))) {
      s.color = s.color ?? colour; s.w = s.w ?? w ?? 0.6 * UNIT; s.alpha = alpha;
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
