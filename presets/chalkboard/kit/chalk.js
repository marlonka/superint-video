// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * chalkboard medium: chalk on a slate board.
 *
 * A scene is a big board measured in board units (about a millimetre each), seen through a
 * camera. Chalk is drawn as pressure, not as colour: every stroke lays down several lanes side
 * by side (the worn tip of the stick), each with its own pressure along the stroke, into the
 * channels of two canvases (white, yellow and pink in one, blue, the board's haze and the
 * sponge's damp in the other). A WebGL2 compositor (`board()`) then puts that pressure on the
 * slate: the chalk only catches on the high points of the board's tooth, so light pressure
 * breaks up into grains and a firm stroke fills; streaks run along the stroke because the
 * lanes do. Under it lies the haze of earlier lessons, ground into the paint, which a felt
 * eraser smears and a wet sponge clears, leaving a dark damp band that dries from its edges.
 *
 * Writing is a sequence (`seq()`): text from hand.js and lines are given times in the order a
 * teacher draws them, at a teacher's pace. Figures that move are redrawn on eights and each
 * old position is wiped, leaving a ghost (`B.pose()`), the way chalk is animated by hand.
 * The physical things on and around the board (tray, chalk, sponge, felt eraser, ruler) are
 * painted into a layer above (`B.p`). Text a user may edit is HTML with `data-prop` laid over
 * its chalk in transparent ink (`B.proxy()`): the canvas is the picture, Studio finds the words.
 *
 * Every function is a pure function of its arguments and `time`.
 */
import { random } from '/runtime/scene.js';
import { hash, setText, fit } from './hand.js';

// ---------------------------------------------------------------- time

/** Easings. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outQuint: t => 1 - Math.pow(1 - t, 5),
  back: t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.5, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Hand animation on eights: the pose index at `time`. */
export const eights = (time, rate = 8) => Math.floor(time * rate + 1e-6);

/** The format's measures: `u` is 1 vmin; `wide` (16:9), `tall` (9:16), else square. */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, cx: width / 2, cy: height / 2 };
}

/** The theme's colours. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return {
    slate: v('slate', '#1e2924'), wet: v('wet', '#19221e'), wall: v('wall', '#d6cfbf'),
    white: v('chalk', '#ece9df'), yellow: v('yellow', '#f0d36c'), pink: v('pink', '#ef948f'),
    blue: v('blue', '#93c5e8'), frame: v('frame', '#a7acae'),
  };
}

const rgb = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb01 = hex => rgb(hex).map(v => v / 255);

// a smooth 1D noise from the hand's hash: same arguments, same value
const n1 = (x, seed) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(seed, i), hash(seed, i + 1), u);
};

// ---------------------------------------------------------------- strokes

const CH = { white: [0, 0], yellow: [0, 1], pink: [0, 2], blue: [1, 0], haze: [1, 1], damp: [1, 2] };

function resample(p, step) {
  const out = [p[0].slice()];
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], d = Math.hypot(bx - ax, by - ay);
    let s = step - carry;
    while (s <= d) { out.push([ax + (bx - ax) * s / d, ay + (by - ay) * s / d]); s += step; }
    carry = d - (s - step);
  }
  const L = p[p.length - 1], e = out[out.length - 1];
  if (Math.hypot(L[0] - e[0], L[1] - e[1]) > step * 0.25) out.push(L.slice());
  if (out.length < 2) out.push([out[0][0] + 0.01, out[0][1]]);
  return out;
}

// An SVG colour matrix that sums the three chalk channels of a canvas into its green channel
// (the haze), for the felt eraser's smear. Created once per document.
let HAZE_FILTER = null;
function toHaze() {
  if (HAZE_FILTER) return HAZE_FILTER;
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = '<filter id="chalk-to-haze" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values="0 0 0 0 0  2.2 2.2 2.2 0 0  0 0 0 0 0  0 0 0 1 0"/></filter>';
  document.body.appendChild(svg);
  HAZE_FILTER = 'url(#chalk-to-haze)';
  return HAZE_FILTER;
}

const PREP = new WeakMap();

// Samples straddling a corner have a shorter chord than the sampling step.
// Resolve the chalk and its dust against the actual length, including the last tip.
function segmentAt(S, d) {
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= d) lo = mid; else hi = mid;
  }
  return lo;
}

// One stroke made ready to draw: resampled points, normals, and the pressure of every lane
// along it (the stick lands firm, lightens in the run, lifts at the end and skips on bumps).
function prep(st) {
  let P = PREP.get(st);
  if (P) return P;
  const w = st.w, kind = st.kind || 'write';
  const step = Math.max(0.7, w * 0.34);
  const pts = resample(st.pts, step), n = pts.length;
  const X = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), NX = new Float32Array(n), NY = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    X[i] = pts[i][0]; Y[i] = pts[i][1];
    if (i) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  }
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    NX[i] = -dy / l; NY[i] = dx / l;
  }
  const len = S[n - 1] || 0.01, seed = st.seed ?? hash(X[0], Y[0], len);
  const lanes = kind === 'side' ? Math.max(6, Math.min(22, Math.round(w / 2.4))) : Math.max(3, Math.min(5, Math.round(w / 1.5)));
  const press = st.press ?? 1;
  const PR = new Float32Array(n * lanes);
  const off = new Float32Array(lanes), lw = (w / lanes) * (kind === 'side' ? 1.05 : 1.55);
  for (let j = 0; j < lanes; j++) off[j] = ((j + 0.5) / lanes - 0.5) * w * 0.9;
  const sk = st.skip ?? (kind === 'ruler' ? 0.25 : kind === 'side' ? 0.3 : 0.4);
  for (let i = 0; i < n; i++) {
    const s = S[i];
    let p = press;
    // The wrist slows in a tight turn. Chalk gathers along the inside edge
    // and the worn tip lays a wider mark on a downstroke than on a return.
    let turn = 0;
    if (kind === 'write') {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
      turn = NX[a] * NY[b] - NY[a] * NX[b];
      p *= 1 + .21 * Math.abs(turn) - .105 * NX[i];
    }
    if (kind !== 'side') {
      p *= 1 + 0.16 * Math.exp(-s / (w * 1.4));                                // landing
      p *= 1 - (kind === 'write' ? 0.42 : 0.25) * clamp((s - (len - w * 2.2)) / (w * 2.2));   // lifting
    }
    p *= 0.8 + 0.26 * n1(s / (w * 3.5), seed + 1);                              // grip
    const bump = n1(s / (w * 5.5), seed + 2);
    p *= 1 - sk * clamp((bump - 0.66) / 0.24);                                  // skips
    for (let j = 0; j < lanes; j++) {
      const edge = Math.abs(2 * (j + 0.5) / lanes - 1);
      let f = 0.58 + 0.5 * n1(s / (w * 6) + j * 3.7, seed + 3 + j);            // the tip's grooves
      f *= 1 - (kind === 'side' ? 0.15 : 0.42) * edge * edge;                     // a round tip
      if (kind === 'write') {
        const angle = NX[i] * .86 + NY[i] * .51;
        const across = (j + .5) / lanes - .5;
        f *= 1 + across * (.4 * turn + .34 * angle);
        f *= 1 - edge * edge * .53 * clamp((s - len + 3 * w) / (3 * w));
      }
      // the side of a stick: some lanes bite and streak, some barely touch, and each lane
      // lands and lifts at its own place, so a row of shading has ragged ends
      if (kind === 'side') {
        const a = w * 0.5 * hash(seed, 'la', j), b = w * 0.5 * hash(seed, 'lb', j);
        f *= (0.3 + 0.95 * hash(seed, 'lane', j)) * (0.6 + 0.55 * n1(j * 1.3 + s / (w * 3), seed + 9));
        f *= clamp((s - a) / (w * 0.5)) * (1 - 0.7 * clamp((s - (len - b - w * 0.5)) / (w * 0.5)));
      }
      PR[i * lanes + j] = p * f;
    }
  }
  // loose grains that fall off the stick beside the line, more below it
  const specks = [];
  const count = st.specks ?? (kind === 'side' ? 0 : Math.min(14, Math.floor(len / (w * 3.2))));
  for (let k = 0; k < count; k++) {
    const s = hash(seed, 'sp', k) * len, i = segmentAt(S, s);
    const side = hash(seed, 'sd', k) < 0.38 ? -1 : 1, d = w * (0.75 + 1.4 * Math.pow(hash(seed, 'dd', k), 2));
    const x = X[i] + NX[i] * d * side, y = Y[i] + NY[i] * d * side + w * .5 * hash(seed, 'dy', k);
    const r = .35 + .5 * hash(seed, 'r', k) * Math.min(1.6, w / 4);
    specks.push({ s, x, y, r, p: .55 + .4 * hash(seed, 'p', k) });
    // Broken grains leave a tight cluster of finer powder on the low side.
    if (r > .72) for (let j = 0; j < 3; j++) {
      specks.push({ s, x: x + (hash(seed, k, j, 1) - .5) * r * 7,
        y: y + r * (1.3 + hash(seed, k, j, 2) * 3), r: r * .42, p: .48 });
    }
  }
  P = { X, Y, S, NX, NY, PR, n, lanes, off, lw, len, specks };
  PREP.set(st, P);
  return P;
}

/** How far along a stroke (0…1 of its length) the chalk is at `time`: slow landing and lift. */
export function progress(st, time) {
  if (time <= st.t0) return 0;
  if (time >= st.t1) return 1;
  const u = (time - st.t0) / (st.t1 - st.t0);
  return u - (Math.sin(2 * Math.PI * u) / (2 * Math.PI)) * 0.75;
}

// ---------------------------------------------------------------- sequence

/**
 * A teacher's order and pace. `seq(at)` starts a cursor at `at` seconds; `write()` and
 * `stroke()` give strokes their times one after the other and return them. `q.strokes` holds
 * everything in order, `q.time` is the cursor.
 */
export function seq(at = 0) {
  const q = {
    time: at, strokes: [],
    wait(s) { q.time += s; return q; },
    at(t) { q.time = t; return q; },
    /**
     * Writes a set text (hand.js `setText()`) at `lps` letters a second, faster where that
     * would take longer than `most` seconds (so a long text keeps the block's timing). `colour`
     * for the letters, `accent` the colour of *accent* words (or null for the same), `w` the
     * chalk width (default from the size). Returns {strokes, start, end}.
     */
    write(T, { lps = 9, most = Infinity, colour = 'white', accent = 'yellow', w = null, press = 1, kind = 'write' } = {}) {
      const start = q.time, out = [];
      const width = w ?? clamp(T.size * 0.155, 3.4, 9.5);
      // relative weights: stroke lengths, and pauses inside a letter, between letters and words
      let units = 0, prev = null;
      const plan = T.strokes.map(s => {
        let len = 0;
        for (let i = 1; i < s.pts.length; i++) len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
        const dur = 0.35 + Math.pow(len / T.size, 0.85);
        let gap = 0;
        if (prev) gap = s.line !== prev.line ? 3 : s.word !== prev.word ? 1.3 : s.letter !== prev.letter ? 0.45 : 0.22;
        units += dur + gap; prev = s;
        return { s, dur, gap };
      });
      const letters = new Set(T.strokes.map(s => s.letter)).size || 1;
      const k = Math.min(letters / lps, most) / (units || 1);
      for (const { s, dur, gap } of plan) {
        q.time += gap * k;
        const st = { pts: s.pts, w: s.dot ? width * 1.05 : width, ch: s.accent && accent ? accent : colour, t0: q.time, t1: q.time + dur * k, kind, press: press * (s.dot ? 1.1 : 1), seed: hash('w', s.pts[0][0], s.pts[0][1], s.letter) };
        q.time = st.t1;
        out.push(st); q.strokes.push(st);
      }
      return { strokes: out, start, end: q.time };
    },
    /**
     * Fits `str` (hand.js `fit()`: size, width, lines, min), sets it at (x, y) (`align`) and
     * writes it. Returns the set text with `start` and `end` times.
     */
    text(str, x, y, { size = 40, width = 1200, lines = 1, min = size * 0.6, align = 'left', seed = str, lps = 10, most = Infinity, colour = 'white', accent = 'yellow', w = null, press = 1 } = {}) {
      const T = setText(fit(str, { size, width, lines, min }), x, y, { align, seed: String(seed).slice(0, 24) });
      const r = q.write(T, { lps, most, colour, accent, w, press });
      return Object.assign(T, { start: r.start, end: r.end, strokes: T.strokes, chalk: r.strokes });
    },
    /** One stroke through `pts` (board units), at `speed` units a second or in `dur` seconds. */
    stroke(pts, { w = 4.2, colour = 'white', dur = null, speed = 900, kind = 'line', press = 0.95, gap = 0.06, skip, specks } = {}) {
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      q.time += gap;
      const st = { pts, w, ch: colour, t0: q.time, t1: q.time + (dur ?? Math.max(0.035, len / speed)), kind, press, skip, specks, seed: hash('s', pts[0][0], pts[0][1], len) };
      q.time = st.t1;
      q.strokes.push(st);
      return st;
    },
  };
  return q;
}

// ---------------------------------------------------------------- shapes (board units)

/** Points of an ellipse arc (radians, y down: positive angles turn clockwise on screen). */
export function arcPts(cx, cy, rx, ry, a0, a1, step = 0.12) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  return out;
}

/** A hand-drawn line: a slight bow and a wobble, the same every frame. */
export function handLine(a, b, { bow = 0.012, wob = 0.6, seed = 'l' } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const n = Math.max(2, Math.ceil(L / 24)), sb = (hash(seed, a[0], b[1]) - 0.5) * 2 * bow * L, out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, o = Math.sin(Math.PI * t) * sb + (n1(t * L / 90, hash(seed, a[1])) - 0.5) * 2 * wob * Math.min(1, t * 6, (1 - t) * 6);
    out.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]);
  }
  return out;
}

/** A smooth curve through points (Catmull-Rom). */
export function curve(p, sub = 8) {
  if (p.length < 3) return p.map(q => q.slice());
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(p[p.length - 1].slice());
  return out;
}

/** A loose hand-drawn loop around a box: starts top left, overshoots where it closes. */
export function loop(x, y, w, h, { seed = 'loop', pad = 0.12 } = {}) {
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + Math.max(10, w * pad), ry = h / 2 + Math.max(10, h * pad * 1.6);
  const a0 = Math.PI * 1.05 + (hash(seed) - 0.5) * 0.3, out = [];
  for (let i = 0; i <= 44; i++) {
    const a = a0 + (i / 44) * Math.PI * 2.14, wob = 1 + (n1(i / 7, hash(seed, 1)) - 0.5) * 0.06 + (i / 44) * 0.04;
    out.push([cx + rx * wob * Math.cos(a), cy + ry * wob * Math.sin(a)]);
  }
  return out;
}

/** The two barbs of an arrow head at `tip`, pointing along `dir` (radians). */
export function head(tip, dir, size = 22, spread = 0.5) {
  const a = dir + Math.PI - spread, b = dir + Math.PI + spread;
  return [[tip[0] + Math.cos(a) * size, tip[1] + Math.sin(a) * size], tip.slice(), [tip[0] + Math.cos(b) * size, tip[1] + Math.sin(b) * size]];
}

// ---------------------------------------------------------------- the board (WebGL2)

const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec4 uSlateBox;
uniform float uSeed;
uniform vec3 uSlate, uWet, uWall, uWhite, uYellow, uPink, uBlue;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + uSeed * .0137); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), w = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), w.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), w.x), w.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.31; a *= .5; } return s / .97; }
// band limit: 1 while a feature of 'size' units spans a few pixels, 0 when it would alias
float bl(float size) { return smoothstep(.9, 2.6, size * uCam.z); }

vec3 chalk(vec3 col, float P, float halo, vec3 C, float tooth, float grain) {
  if (P < .004 && halo < .004) return col;
  float D = smoothstep(1. - P - .09, 1. - P + .09, tooth);
  float haze = P * .26 + halo * .2;
  return mix(col, C * (.9 + .16 * grain), clamp(D * .97 + haze * (1. - D), 0., 1.));
}

void main() {
  vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (s - uRes * .5) / uCam.z + uCam.xy;
  vec2 uv = s / uRes;
  vec3 col;
  bool slate = p.x >= uSlateBox.x && p.y >= uSlateBox.y && p.x <= uSlateBox.z && p.y <= uSlateBox.w;
  if (slate) {
    vec4 A = texture(uA, uv), B = texture(uB, uv);
    vec4 Ah = textureLod(uA, uv, 2.2), Bh = textureLod(uB, uv, 1.5);
    // the paint: an even matt green-black, slowly mottled, its tooth fine as sandpaper
    float m = fbm(p / 420. + 3.) - .5, m2 = fbm(p / 75. + 9.) - .5;
    col = uSlate * (1. + .11 * m + .05 * m2 * bl(8.));
    float g0 = noise(p * .16 + 3.), g1 = noise(p * .55 + 11.), g2 = noise(p * 1.4 + 5.), g3 = hash(floor(p * 2.6) + 7.);
    float tooth = mix(.5, g0, bl(6.)) * .22 + mix(.5, g1, bl(1.8)) * .36 + mix(.5, g2, bl(.7)) * .24 + mix(.5, g3, bl(.38)) * .18;
    tooth = clamp((tooth - .5) * 2.5 + .5, 0., 1.);
    col *= 1. + .045 * (tooth - .5) * bl(.6);
    // the haze of earlier lessons and of every wipe, ground into the paint
    float gh = B.g * (.55 + .45 * tooth) + Bh.g * .25;
    col = mix(col, mix(uSlate, uWhite, .45), clamp(gh, 0., 1.) * .62);
    // a wet band: darker and cooler, a soft sheen at its drying edge
    float wet = B.b * (.82 + .3 * noise(vec2(p.x / 140., p.y / 3.2) + 17.));
    col = mix(col, uWet, clamp(wet, 0., 1.) * .6);
    col += vec3(.01, .014, .018) * smoothstep(.04, .2, wet) * (1. - smoothstep(.2, .5, wet));
    float grain = noise(p * .5 + 31.);
    col = chalk(col, A.r, Ah.r, uWhite, tooth, grain);
    col = chalk(col, B.r, Bh.r, uBlue, tooth, grain);
    col = chalk(col, A.b, Ah.b, uPink, tooth, grain);
    col = chalk(col, A.g, Ah.g, uYellow, tooth, grain);
  } else {
    col = uWall * (.9 + .12 * fbm(p / 60. + 5.));
    vec2 q = p - vec2(0., 12.);
    vec2 d = max(uSlateBox.xy - q, q - uSlateBox.zw);
    float out_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
    col *= 1. - .35 * (1. - smoothstep(0., 60., out_));
  }
  // directional warm window daylight from the left, deep velvet-slate shadows on the right
  vec2 kd = (uv - vec2(.24, .32)) * vec2(uRes.x / uRes.y, 1.);
  col *= mix(.90, 1.09, exp(-dot(kd, kd) * .65));
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.93, .97, 1.04), vec3(1.04, 1.02, .96), smoothstep(.12, .75, luma));
  vec2 v = uv - .5;
  col *= 1. - .26 * dot(v, v) * 1.6;
  col += (hash(floor(s)) + hash(floor(s) + 17.3) - 1.) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

function compositor(canvas, width, height) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('chalkboard: WebGL2 is not available');
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`chalkboard board: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`chalkboard board: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const texs = [0, 1].map(i => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const U = {};
  for (const n of ['uA', 'uB', 'uRes', 'uCam', 'uSlateBox', 'uSeed', 'uSlate', 'uWet', 'uWall', 'uWhite', 'uYellow', 'uPink', 'uBlue']) U[n] = gl.getUniformLocation(program, n);
  gl.uniform1i(U.uA, 0);
  gl.uniform1i(U.uB, 1);
  gl.viewport(0, 0, width, height);
  return (A, B, o) => {
    [A, B].forEach((src, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texs[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    gl.uniform2f(U.uRes, width, height);
    gl.uniform3f(U.uCam, o.cam.x, o.cam.y, o.cam.k);
    gl.uniform4f(U.uSlateBox, ...o.slate);
    gl.uniform1f(U.uSeed, o.seed);
    for (const [u, c] of [['uSlate', o.C.slate], ['uWet', o.C.wet], ['uWall', o.C.wall], ['uWhite', o.C.white], ['uYellow', o.C.yellow], ['uPink', o.C.pink], ['uBlue', o.C.blue]]) gl.uniform3fv(U[u], rgb01(c));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Wait for the board: drawn in software, it can still be on its way when the frame is
    // captured, and the capture then shows the frame before. Reading one pixel back waits.
  };
}

// ---------------------------------------------------------------- the haze of earlier lessons

const OLD = [
  'a² + b² = c²', 'Hausaufgabe: S. 48, Nr. 3', 'Merke:', '7 · 8 = 56', 'x = 12', 'Vokabeln', 'Datum',
  'Gruppe A', 'Wiederholung', '1 m = 100 cm', 'Seite 112', 'Test am Freitag', 'f(x) = 2x + 1', 'Fotosynthese',
];

function bakeHaze(box, seed) {
  const r = 0.3, W = Math.ceil((box[2] - box[0]) * r), H = Math.ceil((box[3] - box[1]) * r);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.setTransform(r, 0, 0, r, -box[0] * r, -box[1] * r);
  const R = k => hash(seed, 'haze', k);
  // clouds of dust where the board is used most, and long sweeps of old wipes
  for (let i = 0; i < 26; i++) {
    const x = lerp(box[0], box[2], R(i * 5)), y = lerp(box[1], box[3], R(i * 5 + 1)), rad = 160 + 420 * R(i * 5 + 2);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.05 + 0.08 * R(i * 5 + 3);
    gr.addColorStop(0, `rgba(0,255,0,${a})`); gr.addColorStop(1, 'rgba(0,255,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const y = lerp(box[1], box[3], R(300 + i)), x = lerp(box[0], box[2], R(400 + i)), len = 400 + 900 * R(500 + i);
    const bend = (R(600 + i) - 0.5) * 160, th = 50 + 120 * R(700 + i);
    g.strokeStyle = `rgba(0,255,0,${0.03 + 0.05 * R(800 + i)})`;
    g.lineWidth = th;
    g.beginPath(); g.moveTo(x - len / 2, y); g.quadraticCurveTo(x, y + bend, x + len / 2, y + bend * 0.3); g.stroke();
  }
  // ghosts of old writing, smeared by a felt eraser
  const used = [];
  for (let i = 0; i < 22; i++) {
    const text = OLD[Math.floor(R(900 + i) * OLD.length)];
    const size = 26 + 26 * R(950 + i), x = lerp(box[0] + 60, box[2] - 500, R(1000 + i)), y = lerp(box[1] + 60, box[3] - 120, R(1100 + i));
    if (used.some(([ux, uy]) => Math.abs(ux - x) < 420 && Math.abs(uy - y) < 120)) continue;
    used.push([x, y]);
    const T = setText(fit(text, { size, width: 2000, lines: 1 }), x, y, { seed: `old${i}` });
    g.strokeStyle = `rgba(0,255,0,${0.13 + 0.11 * R(1200 + i)})`;
    g.lineWidth = Math.max(4, size * 0.16); g.lineJoin = 'round';
    for (const st of T.strokes) { g.beginPath(); st.pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); }
  }
  // the smear: blur, and a second pass dragged sideways like a felt eraser
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const o = out.getContext('2d');
  o.fillStyle = '#000'; o.fillRect(0, 0, W, H);
  o.filter = 'blur(1.7px)';
  o.globalAlpha = 0.26; o.drawImage(c, 0, 0);
  o.globalCompositeOperation = 'lighter';
  for (let k = -7; k <= 7; k++) {
    if (!k) continue;
    o.globalAlpha = 0.12 * (1 - Math.abs(k) / 8);
    o.drawImage(c, k * 6, (k % 3) * 0.9);
  }
  o.filter = 'none';
  return { canvas: out, r, box };
}

// ---------------------------------------------------------------- the board object

/**
 * Sets up one board for a scene; call once from the first render. `canvas` is the visible
 * board, `props` a canvas for things in front of it, `type` the HTML layer for proxies.
 * Returns `B`:
 *
 * - `B.begin(time, {x, y, zoom, out})` points the camera at board point (x, y); after `out`
 *   (seconds, 0 = never) the board panel slides up and a clean one comes from below.
 * - `B.draw(strokes, time, {press, upTo})` chalk; `B.pose(strokes, {press})` chalk drawn whole.
 * - `B.wipe(time, W)` a felt eraser or wet sponge pass (see `wipePath()`).
 * - `B.p` the props context in board units; `B.tray()`, `B.sponge()`, `B.eraser()`, `B.ruler()`.
 * - `B.end()` puts it all on the slate.
 * - `B.k` px per unit now; `B.screen(x, y)`; `B.proxy(el, box, text)`.
 */
export function board(canvas, { width, height, seed = 'chalk', props = null, scale = 0.111, slate = [-1700, -1000, 1700, 3000], trayY = 1000, haze: withHaze = true } = {}) {
  canvas.width = width; canvas.height = height;
  const mk = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const A = mk(), Bc = mk(), T1 = mk(), T2 = mk();
  const a = A.getContext('2d'), b = Bc.getContext('2d'), t1 = T1.getContext('2d'), t2 = T2.getContext('2d');
  if (props) { props.width = width; props.height = height; }
  const p = props ? props.getContext('2d') : null;
  const C = tokens(), F = frame(width, height);
  const draw = compositor(canvas, width, height);
  const k0 = scale * F.u;
  const haze = withHaze ? bakeHaze([slate[0], slate[1], slate[2], Math.min(slate[3], trayY + 1400)], seed) : null;
  const shade = (v) => Math.round(255 * clamp(v));
  const fill = (ch, v) => (ch[1] === 0 ? `rgb(${v},0,0)` : ch[1] === 1 ? `rgb(0,${v},0)` : `rgb(0,0,${v})`);

  const B = {
    C, F, u: F.u, w: width, h: height, k0, k: k0, cam: { x: 0, y: 0, k: k0 }, time: 0, seed, slate, trayY, a, b, p,
    begin(time, { x = 0, y = 0, zoom = 1, out = 0, slide = 0.8 } = {}) {
      B.time = time;
      B.k = k0 * zoom;
      let cy = y;
      B.slid = 0;
      if (out > 0 && time > out) {
        B.slid = ramp(time, out, slide, E.inOutCubic);
        B.seam = y + height / 2 / B.k + 16;
        cy = y + B.slid * (height / B.k + 50);
      }
      B.cam = { x, y: cy, k: B.k };
      for (const g of [a, b]) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
        g.fillStyle = '#000'; g.fillRect(0, 0, width, height);
      }
      if (haze) {
        b.setTransform(B.k / haze.r, 0, 0, B.k / haze.r, width / 2 - (B.cam.x - haze.box[0]) * B.k, height / 2 - (B.cam.y - haze.box[1]) * B.k);
        b.imageSmoothingQuality = 'high';
        b.drawImage(haze.canvas, 0, 0);
      }
      if (p) { p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, width, height); }
      B.toBoard();
      return B;
    },
    toBoard() {
      const k = B.k, m = [k, 0, 0, k, width / 2 - B.cam.x * k, height / 2 - B.cam.y * k];
      a.setTransform(...m); b.setTransform(...m);
      if (p) p.setTransform(...m);
    },
    screen: (x, y) => [(x - B.cam.x) * B.k + width / 2, (y - B.cam.y) * B.k + height / 2],
    at: (px, py) => [(px - width / 2) / B.k + B.cam.x, (py - height / 2) / B.k + B.cam.y],
    /** The board rectangle in view now: [x0, y0, x1, y1]. */
    view: () => [B.cam.x - width / 2 / B.k, B.cam.y - height / 2 / B.k, B.cam.x + width / 2 / B.k, B.cam.y + height / 2 / B.k],

    /**
     * Chalk: every stroke as far as it has got at `time`. `press` scales the pressure (ghosts
     * of earlier poses are drawn light), `fade` 0→1 lifts it away.
     */
    draw(strokes, time, { press = 1, specks = true } = {}) {
      const groups = new Map();
      const path = (st, lw) => {
        const ch = CH[st.ch] || CH.white, key = `${ch[0]}|${ch[1]}|${lw.toFixed(2)}`;
        let gp = groups.get(key);
        if (!gp) { gp = { ch, lw, levels: Array.from({ length: 16 }, () => null), dots: Array.from({ length: 16 }, () => null) }; groups.set(key, gp); }
        return gp;
      };
      for (const st of strokes) {
        const u = progress(st, time);
        if (u <= 0) continue;
        const P = prep(st), sNow = u * P.len, gp = path(st, P.lw);
        const mul = press * (st.mul ?? 1);
        const last = segmentAt(P.S, sNow);
        for (let j = 0; j < P.lanes; j++) {
          const o = P.off[j];
          for (let i = 0; i <= last && i < P.n - 1; i++) {
            let x1 = P.X[i + 1] + P.NX[i + 1] * o, y1 = P.Y[i + 1] + P.NY[i + 1] * o;
            if (i === last) {
              const f = (sNow - P.S[i]) / ((P.S[i + 1] - P.S[i]) || 1);
              if (f <= 0.02) break;
              x1 = lerp(P.X[i] + P.NX[i] * o, x1, f); y1 = lerp(P.Y[i] + P.NY[i] * o, y1, f);
            }
            const lv = Math.round(clamp(P.PR[i * P.lanes + j] * mul) * 15);
            if (lv <= 0) continue;
            const pp = gp.levels[lv] ??= new Path2D();
            pp.moveTo(P.X[i] + P.NX[i] * o, P.Y[i] + P.NY[i] * o);
            pp.lineTo(x1, y1);
          }
        }
        if (specks) for (const sp of P.specks) {
          if (sp.s > sNow) continue;
          const lv = Math.round(clamp(sp.p * mul) * 15);
          if (lv <= 0) continue;
          const pp = gp.dots[lv] ??= new Path2D();
          pp.rect(sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
        }
      }
      for (const gp of groups.values()) {
        const g = gp.ch[0] ? b : a;
        g.globalCompositeOperation = 'lighten';
        g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = gp.lw;
        for (let lv = 1; lv < 16; lv++) {
          if (gp.levels[lv]) { g.strokeStyle = fill(gp.ch, shade(lv / 15)); g.stroke(gp.levels[lv]); }
          if (gp.dots[lv]) { g.fillStyle = fill(gp.ch, shade(lv / 15)); g.fill(gp.dots[lv]); }
        }
        g.globalCompositeOperation = 'source-over';
      }
    },
    /**
     * A figure animated by hand on eights: `poseAt(i)` gives the strokes of pose i (drawn
     * whole); the poses before it are wiped and stay as fading ghosts (`trail` of them).
     */
    animate(time, poseAt, { rate = 8, from = 0, trail = 4, press = 1, ghost = 0.2 } = {}) {
      if (time < from) return -1;
      const i = Math.floor((time - from) * rate + 1e-6);
      for (let k = Math.min(trail, i); k >= 1; k--) B.pose(poseAt(i - k), { press: press * ghost * Math.pow(0.68, k - 1) });
      B.pose(poseAt(i), { press });
      return i;
    },
    /** Strokes drawn whole at once (a pose of a figure animated on eights). */
    pose(strokes, { press = 1 } = {}) {
      B.draw(strokes.map(s => (s.t0 === -1 ? s : Object.assign(s, { t0: -1, t1: -0.5 }))), 0, { press, specks: false });
    },
    /**
     * A wipe. `W` from `wipePath()`: {pts: [[x, y, t]], width, kind: 'felt' | 'sponge'}. The
     * felt eraser takes most chalk off and smears the rest along its path; the sponge takes
     * chalk and haze off and leaves a wet band that dries from its edges.
     */
    wipe(time, W) {
      const pts = W.pts;
      if (!pts.length || time <= pts[0][2]) return null;
      const k = B.k, m = [k, 0, 0, k, width / 2 - B.cam.x * k, height / 2 - B.cam.y * k];
      // the swept band up to now, pass by pass
      const band = (g, style, widthScale = 1) => {
        g.setTransform(...m);
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.lineWidth = W.width * widthScale;
        g.strokeStyle = style;
        g.beginPath();
        let started = false;
        for (let i = 0; i < pts.length; i++) {
          const [x, y, t] = pts[i];
          if (t > time) {
            if (i > 0) {
              const [px, py, pt] = pts[i - 1], f = (time - pt) / ((t - pt) || 1);
              g.lineTo(lerp(px, x, f), lerp(py, y, f));
            }
            break;
          }
          if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
        }
        g.stroke();
      };
      const dir = W.dir ?? 0;
      if (W.kind === 'sponge') {
        // the mask of what is cleared (white = cleared)
        t1.setTransform(1, 0, 0, 1, 0, 0); t1.globalCompositeOperation = 'source-over'; t1.filter = 'none';
        t1.fillStyle = '#fff'; t1.fillRect(0, 0, width, height);
        t1.filter = `blur(${(W.width * 0.06 * k).toFixed(1)}px)`;
        band(t1, '#000');
        t1.filter = 'none';
        for (const g of [a, b]) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalCompositeOperation = 'multiply';
          g.drawImage(T1, 0, 0);
          g.globalCompositeOperation = 'source-over';
        }
        // wet: each stretch of the band dries from its edges some seconds after the sponge passed
        b.setTransform(...m);
        b.globalCompositeOperation = 'lighten';
        b.lineCap = 'round'; b.lineJoin = 'round';
        b.filter = `blur(${(W.width * 0.05 * k).toFixed(1)}px)`;
        for (let i = 1; i < pts.length; i++) {
          const [x0, y0, ta] = pts[i - 1], [x1, y1, tb] = pts[i];
          if (ta > time) break;
          const f = tb > time ? (time - ta) / ((tb - ta) || 1) : 1;
          const age = time - (ta + tb) / 2, dry = clamp((age - (W.dryAfter ?? 1.2)) / (W.dryFor ?? 3.5));
          const wet = 1 - dry;
          if (wet <= 0.01) continue;
          b.lineWidth = W.width * (0.92 * Math.pow(wet, 0.6) + 0.05);
          b.strokeStyle = `rgb(0,0,${shade(0.9 * Math.pow(wet, 0.7))})`;
          b.beginPath(); b.moveTo(x0, y0); b.lineTo(lerp(x0, x1, f), lerp(y0, y1, f)); b.stroke();
        }
        b.filter = 'none';
        b.globalCompositeOperation = 'source-over';
      } else {
        // felt: a smeared copy of the chalk along the path, then most of it taken off
        t2.setTransform(1, 0, 0, 1, 0, 0); t2.globalCompositeOperation = 'source-over'; t2.filter = 'none';
        t2.fillStyle = '#000'; t2.fillRect(0, 0, width, height);
        t2.filter = `blur(${Math.max(1, W.width * 0.06 * k).toFixed(1)}px)`;
        t2.globalCompositeOperation = 'lighter';
        const n = 8, reach = W.width * 0.75 * k;
        t2.globalAlpha = 1 / n * 1.4;
        for (let i = 0; i < n; i++) {
          const d = (i / (n - 1) - 0.5) * reach;
          t2.drawImage(A, Math.cos(dir) * d, Math.sin(dir) * d);
        }
        t2.globalAlpha = 1; t2.filter = 'none';
        // keep: the residue only where the eraser went
        t1.setTransform(1, 0, 0, 1, 0, 0); t1.globalCompositeOperation = 'source-over'; t1.filter = 'none';
        t1.fillStyle = '#000'; t1.fillRect(0, 0, width, height);
        t1.filter = `blur(${(W.width * 0.08 * k).toFixed(1)}px)`;
        band(t1, `rgb(${shade(W.residue ?? 0.22)},${shade(W.residue ?? 0.22)},${shade(W.residue ?? 0.22)})`);
        t1.filter = 'none';
        t2.globalCompositeOperation = 'multiply';
        t2.setTransform(1, 0, 0, 1, 0, 0);
        t2.drawImage(T1, 0, 0);
        // the smear is mostly dust ground into the paint: the haze channel takes it as a soft
        // grey veil (all chalk colours summed into green by an SVG colour matrix); a little
        // stays as chalk grains
        b.setTransform(1, 0, 0, 1, 0, 0);
        b.globalCompositeOperation = 'lighter';
        b.filter = toHaze();
        b.globalAlpha = W.smudge ?? 0.85;
        b.drawImage(T2, 0, 0);
        b.filter = 'none'; b.globalAlpha = 1;
        b.globalCompositeOperation = 'source-over';
        t2.globalCompositeOperation = 'source-over';
        t2.fillStyle = `rgb(${shade(W.grains ?? 0.45)},${shade(W.grains ?? 0.45)},${shade(W.grains ?? 0.45)})`;
        t2.globalCompositeOperation = 'multiply';
        t2.fillRect(0, 0, width, height);
        // cleared: chalk × (1 − band)
        t1.setTransform(1, 0, 0, 1, 0, 0); t1.globalCompositeOperation = 'source-over';
        t1.fillStyle = '#fff'; t1.fillRect(0, 0, width, height);
        t1.filter = `blur(${(W.width * 0.08 * k).toFixed(1)}px)`;
        band(t1, `rgb(${shade(1 - (W.strength ?? 0.94))},${shade(1 - (W.strength ?? 0.94))},${shade(1 - (W.strength ?? 0.94))})`);
        t1.filter = 'none';
        a.setTransform(1, 0, 0, 1, 0, 0);
        a.globalCompositeOperation = 'multiply'; a.drawImage(T1, 0, 0);
        a.globalCompositeOperation = 'lighter'; a.drawImage(T2, 0, 0);
        a.globalCompositeOperation = 'source-over';
        // blue chalk is taken off the same way; the haze in the same canvas stays
        const keep = shade(1 - (W.strength ?? 0.94));
        t1.setTransform(1, 0, 0, 1, 0, 0); t1.globalCompositeOperation = 'source-over';
        t1.fillStyle = '#fff'; t1.fillRect(0, 0, width, height);
        t1.filter = `blur(${(W.width * 0.08 * k).toFixed(1)}px)`;
        band(t1, `rgb(${keep},255,255)`);
        t1.filter = 'none';
        b.setTransform(1, 0, 0, 1, 0, 0);
        b.globalCompositeOperation = 'multiply'; b.drawImage(T1, 0, 0);
        b.globalCompositeOperation = 'source-over';
      }
      B.toBoard();
      return wipeAt(W, time);
    },

    // ------------------------------------------------------------ things in front of the board

    /** The aluminium chalk tray along the slate's lower edge, with chalk, a sponge and an eraser. */
    tray({ chalk = true, sponge = true, eraser = true, without = [] } = {}) {
      if (!p) return;
      const y = trayY, x0 = slate[0] - 40, x1 = slate[2] + 40;
      p.save();
      // the frame's lower rail and the tray below it
      p.fillStyle = 'rgba(0,0,0,0.28)';
      p.fillRect(x0, y + 40, x1 - x0, 46);
      const gr = p.createLinearGradient(0, y - 6, 0, y + 44);
      gr.addColorStop(0, '#d6d9da'); gr.addColorStop(0.25, '#aeb3b5'); gr.addColorStop(0.55, '#8d9396'); gr.addColorStop(1, '#5f6467');
      p.fillStyle = gr; p.fillRect(x0, y - 6, x1 - x0, 50);
      p.fillStyle = 'rgba(255,255,255,0.5)'; p.fillRect(x0, y - 6, x1 - x0, 2.5);
      p.fillStyle = 'rgba(30,34,36,0.55)'; p.fillRect(x0, y + 14, x1 - x0, 3);
      // chalk dust on the tray
      for (let i = 0; i < 160; i++) {
        const x = lerp(x0, x1, hash(seed, 'td', i)), yy = y + 2 + 11 * hash(seed, 'ty', i);
        p.fillStyle = `rgba(235,233,224,${0.1 + 0.25 * hash(seed, 'ta', i)})`;
        p.fillRect(x, yy, 2 + 7 * hash(seed, 'tw', i), 1.6);
      }
      if (chalk) {
        const sticks = [['white', -420, 120, -0.03], ['white', -270, 80, 0.05], ['yellow', -160, 64, -0.08], ['pink', 520, 56, 0.06], ['blue', 610, 70, -0.04], ['white', 720, 40, 0.1]];
        for (const [c, x, len, rot] of sticks) if (!without.includes(c)) B.stick(x, y + 4, len, rot, c);
      }
      if (sponge && !without.includes('sponge')) B.sponge(160, y - 26, 0.02, { wet: 0.2, lying: true });
      if (eraser && !without.includes('eraser')) B.eraser(-40, y - 24, -0.02, { lying: true });
      p.restore();
    },
    /** A stick of chalk lying at (x, y). */
    stick(x, y, len, rot = 0, colour = 'white') {
      if (!p) return;
      const c = { white: C.white, yellow: C.yellow, pink: C.pink, blue: C.blue }[colour] || colour, r = 6.5;
      p.save(); p.translate(x, y); p.rotate(rot);
      p.fillStyle = 'rgba(0,0,0,0.3)'; p.beginPath(); p.ellipse(3, r * 0.9, len / 2, r * 0.5, 0, 0, Math.PI * 2); p.fill();
      const g = p.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, shadeHex(c, -0.35));
      p.fillStyle = g; p.beginPath(); p.roundRect(-len / 2, -r, len, 2 * r, r * 0.6); p.fill();
      p.fillStyle = shadeHex(c, -0.15); p.beginPath(); p.ellipse(len / 2 - 2, 0, 2.5, r * 0.95, 0, 0, Math.PI * 2); p.fill();
      p.restore();
    },
    /** A board sponge at (x, y), turned by `rot`; `wet` darkens it; `scale` 1 is 150 units long. */
    sponge(x, y, rot = 0, { wet = 0.5, lying = false, scale = 1 } = {}) {
      if (!p) return;
      const w = 150, h = lying ? 46 : 92;
      p.save(); p.translate(x, y); p.rotate(rot); p.scale(scale, scale);
      p.fillStyle = 'rgba(0,0,0,0.32)'; p.beginPath(); p.roundRect(-w / 2 + 6, -h / 2 + 10, w, h, 18); p.fill();
      const base = mixHex('#d9b94e', '#9c8326', wet);
      const g = p.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, shadeHex(base, 0.18)); g.addColorStop(1, shadeHex(base, -0.22));
      p.fillStyle = g; p.beginPath(); p.roundRect(-w / 2, -h / 2, w, h, 18); p.fill();
      if (!lying) { p.fillStyle = shadeHex('#3f7d5a', -wet * 0.3); p.beginPath(); p.roundRect(-w / 2, h / 2 - 22, w, 22, [0, 0, 18, 18]); p.fill(); }
      for (let i = 0; i < 60; i++) {
        const px = (hash(seed, 'sx', i) - 0.5) * (w - 16), py = (hash(seed, 'sy', i) - 0.5) * (h - (lying ? 10 : 34)) - (lying ? 0 : 10), r = 1.2 + 2.6 * hash(seed, 'sr', i);
        p.fillStyle = `rgba(80,60,10,${0.25 + 0.2 * hash(seed, 'sa', i)})`; p.beginPath(); p.arc(px, py, r, 0, Math.PI * 2); p.fill();
      }
      p.restore();
    },
    /** A felt board eraser: a beech back on a grey felt pad; `scale` 1 is 170 units long. */
    eraser(x, y, rot = 0, { lying = false, scale = 1 } = {}) {
      if (!p) return;
      const w = 170, h = lying ? 40 : 62;
      p.save(); p.translate(x, y); p.rotate(rot); p.scale(scale, scale);
      p.fillStyle = 'rgba(0,0,0,0.32)'; p.beginPath(); p.roundRect(-w / 2 + 6, -h / 2 + 10, w, h, 10); p.fill();
      const g = p.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, '#e2c595'); g.addColorStop(0.6, '#c8a56c'); g.addColorStop(1, '#9d7b48');
      p.fillStyle = g; p.beginPath(); p.roundRect(-w / 2, -h / 2, w, h * 0.72, 10); p.fill();
      p.strokeStyle = 'rgba(110,80,40,0.35)'; p.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const yy = -h / 2 + 6 + i * h * 0.12; p.beginPath(); p.moveTo(-w / 2 + 8, yy); p.bezierCurveTo(-20, yy + 3, 20, yy - 3, w / 2 - 8, yy + 1); p.stroke(); }
      p.fillStyle = '#6c6f70'; p.beginPath(); p.roundRect(-w / 2 + 2, h / 2 - h * 0.3, w - 4, h * 0.3, [0, 0, 8, 8]); p.fill();
      p.fillStyle = 'rgba(235,233,224,0.35)'; p.fillRect(-w / 2 + 4, h / 2 - 5, w - 8, 3);
      p.restore();
    },
    /** A board ruler from a to b (a long wooden rule with a handle), `alpha` for its coming and going. */
    ruler(a0, b0, { alpha = 1, side = 1 } = {}) {
      if (!p || alpha <= 0) return;
      const dx = b0[0] - a0[0], dy = b0[1] - a0[1], L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), w = 46;
      p.save(); p.globalAlpha = alpha; p.translate(a0[0], a0[1]); p.rotate(ang);
      const y0 = side > 0 ? 3 : -w - 3;
      p.fillStyle = 'rgba(0,0,0,0.3)'; p.fillRect(-30 + 8, y0 + 10, L + 60, w);
      const g = p.createLinearGradient(0, y0, 0, y0 + w);
      g.addColorStop(0, '#f0d9a6'); g.addColorStop(1, '#c9a66a');
      p.fillStyle = g; p.fillRect(-30, y0, L + 60, w);
      p.strokeStyle = 'rgba(60,40,20,0.7)'; p.lineWidth = 2;
      const edge = side > 0 ? y0 : y0 + w, dirn = side > 0 ? 1 : -1;
      for (let x = 0; x <= L + 20; x += 25) { const big = Math.round(x) % 100 === 0; p.beginPath(); p.moveTo(x, edge); p.lineTo(x, edge + dirn * (big ? 16 : 8)); p.stroke(); }
      p.fillStyle = '#6b4a2b'; p.beginPath(); p.ellipse(L / 2, y0 + w / 2, 34, 12, 0, 0, Math.PI * 2); p.fill();
      p.restore();
    },
    /** The seam where the next board panel comes up from below (drawn by end() while sliding). */
    seamBar() {
      if (!p || !B.slid) return;
      const y = B.seam, x0 = B.cam.x - width / B.k, x1 = B.cam.x + width / B.k;
      const gr = p.createLinearGradient(0, y - 22, 0, y + 22);
      gr.addColorStop(0, '#5d6366'); gr.addColorStop(0.3, '#c9cdcf'); gr.addColorStop(0.55, '#9ba1a4'); gr.addColorStop(1, '#4e5457');
      p.fillStyle = 'rgba(0,0,0,0.35)'; p.fillRect(x0, y + 18, x1 - x0, 26);
      p.fillStyle = gr; p.fillRect(x0, y - 22, x1 - x0, 44);
    },

    /** Lays an HTML element with `data-prop` over its chalk: transparent ink, the box of the text. */
    proxy(el, box, text) {
      if (!el) return;
      if (text !== undefined && el.dataset.text !== text) { el.textContent = text; el.dataset.text = text; }
      const [x, y] = B.screen(box.x, box.y);
      el.style.left = `${x.toFixed(1)}px`; el.style.top = `${y.toFixed(1)}px`;
      el.style.width = `${Math.max(4, box.w * B.k).toFixed(1)}px`;
      el.style.height = `${Math.max(4, box.h * B.k).toFixed(1)}px`;
      el.style.fontSize = `${Math.max(6, (box.size ?? box.h * 0.5) * B.k * 1.25).toFixed(1)}px`;
    },

    end() {
      B.seamBar();
      draw(A, Bc, { cam: B.cam, slate, seed: (random(seed, 7) * 97) % 97, C });
      B.toBoard();
    },
  };
  return B;
}

/**
 * The board of a scene's canvas for this frame size: built on first use and built again when
 * the size changes (a format switch), the same board otherwise.
 */
export function boardFor(canvas, options) {
  const key = `${options.width}x${options.height}`;
  if (!canvas.chalkboard || canvas.chalkboard.key !== key) canvas.chalkboard = { key, B: board(canvas, options) };
  return canvas.chalkboard.B;
}

/** Where the wipe tool is at `time`: {x, y, angle, on} (on: it is touching the board). */
export function wipeAt(W, time) {
  const pts = W.pts;
  if (time <= pts[0][2]) return { x: pts[0][0], y: pts[0][1], angle: 0, on: false, before: true };
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1, tb] = pts[i];
    if (time <= tb) {
      const [x0, y0, ta] = pts[i - 1], f = (time - ta) / ((tb - ta) || 1);
      return { x: lerp(x0, x1, f), y: lerp(y0, y1, f), angle: Math.atan2(y1 - y0, x1 - x0), on: true };
    }
  }
  const L = pts[pts.length - 1];
  return { x: L[0], y: L[1], angle: 0, on: false, after: true };
}

/**
 * A wipe over a box: back-and-forth passes (`passes`), from `at` taking `dur` seconds.
 * `kind` 'felt' (smears) or 'sponge' (clears and wets). Returns the wipe for `B.wipe()`.
 */
export function wipePath(box, { at, dur = 1.2, passes = 3, kind = 'felt', width = null, slope = 0.06, residue, strength, dryAfter, dryFor } = {}) {
  const wdt = width ?? Math.max(60, box.h / Math.max(1, passes - 0.6));
  const pts = [], n = Math.max(1, passes);
  const x0 = box.x - wdt * 0.2, x1 = box.x + box.w + wdt * 0.2;
  for (let i = 0; i < n; i++) {
    const y = box.y + wdt * 0.42 + (n > 1 ? (i / (n - 1)) * Math.max(0, box.h - wdt * 0.84) : box.h / 2 - wdt * 0.42);
    const ltr = i % 2 === 0, xa = ltr ? x0 : x1, xb = ltr ? x1 : x0;
    const steps = 10;
    for (let k = 0; k <= steps; k++) {
      if (i > 0 && k === 0) continue;
      const f = k / steps;
      pts.push([lerp(xa, xb, f), y + Math.sin(f * Math.PI) * wdt * slope * (ltr ? 1 : -1), 0]);
    }
  }
  // times by distance travelled, slower at the turns
  let total = 0;
  const d = [0];
  for (let i = 1; i < pts.length; i++) { total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); d.push(total); }
  pts.forEach((q, i) => { const u = d[i] / (total || 1); q[2] = at + dur * (u - Math.sin(2 * Math.PI * u * n) / (2 * Math.PI * n) * 0.6); });
  return { pts, width: wdt, kind, dir: 0, residue, strength, dryAfter, dryFor, at, end: at + dur };
}

// ---------------------------------------------------------------- colour helpers (props)

export function shadeHex(hex, amount) {
  const [r, g, b] = rgb(hex), t = Math.abs(amount), target = amount < 0 ? 0 : 255;
  return `rgb(${[r, g, b].map(v => Math.round(v * (1 - t) + target * t)).join(',')})`;
}
export function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join('')}`;
}
