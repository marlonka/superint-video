/**
 * ink-wash medium: sumi ink on xuan paper, laid with a brush.
 *
 * A frame is one sheet of xuan under a camera. Everything on it is ink, put down the way a
 * painter puts it down: strokes (`stroke()`), washes (`wash()`) and dots (`dots()`), one after
 * another in time. Xuan is thin and drinks: a wet stroke bleeds a hair into the fibres round it;
 * a brush running dry breaks into streaks of bare paper (flying white); a loaded brush is darker
 * where it lands and paler where its ink is spent; a brush loaded dark at the tip and pale at the
 * belly lays both tones side by side. Washes soak in with soft edges and the mottle of the pulp.
 * Mist is bare paper, and drifting mist is paper laid back over the ink (`S.mist()`). Cinnabar
 * seal paste is the one colour (`S.seal()`).
 *
 * Marks are collected on passes (`S.pass()`), each with its time (`pass.paint(at, dur, build)`
 * lays the marks `build` adds one after another, as a painter's hand moves). `S.draw(pass, time)`
 * draws what is painted by `time`: finished marks from a cache that is a pure function of how
 * many are finished (all marks of a pass are the same ink, so their order does not change the
 * picture), and the marks still under the brush as far as the brush has got. Moving things are
 * painted on a `S.live()` pass, rebuilt every frame. A blot of wet ink (`bloom()`) spreads while it
 * is painted, for splashed ink.
 *
 * Coordinates are frame pixels at rest. `S.begin(time, {zoom, pan})` lays the paper under the
 * camera (zoom ≥ 1, so the sheet always fills the frame). Every function is a pure function of
 * its arguments and `time`: seeking gives the same frame.
 */
import { random } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** Easings. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: t => Math.sin((t * Math.PI) / 2),
  outQuad: t => 1 - (1 - t) * (1 - t),
  inQuad: t => t * t,
};

/** 0 before `at`, 1 after `at + dur`, eased between. */
export function ramp(time, at, dur = 0.6, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const TAU = Math.PI * 2;

/** A slow, seeded wander in -1..1: wind in leaves, a boat on a swell. */
export function sway(seed, time, rate = 1) {
  const a = random(`${seed}-a`, 0) * TAU, b = random(`${seed}-b`, 0) * TAU;
  return 0.62 * Math.sin(time * 0.9 * rate + a) + 0.38 * Math.sin(time * 1.7 * rate + b);
}

// ---------------------------------------------------------------- noise

/** A fast integer hash of (a, b) in [0, 1). */
export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A seed number for a string. */
export function seedOf(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Smooth 1D value noise in [0, 1). */
export function noise1(x, sd = 0) {
  const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
  const a = hash(i, sd), b = hash(i + 1, sd);
  return a + (b - a) * t;
}

/** Two octaves of noise1, in [0, 1). */
export function fbm1(x, sd = 0) {
  return noise1(x, sd) * 0.67 + noise1(x * 2.3 + 17.1, sd + 1) * 0.33;
}

/** A seeded generator of numbers in [0, 1). */
export function lcg(seed) {
  let s = seedOf(seed) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- ink

/** The ink and the paper. Washes lean a little cool, strokes a little warm, as pine-soot ink does. */
export const INK = {
  paper: '#ece5d3',
  sumi: '#1c1917',
  wash: '#262a2f',
  shu: '#b33a2b',
};

// ---------------------------------------------------------------- frame

/** The format's measures: `u` is 1 vmin; `wide` (16:9, a handscroll's view), `tall` (9:16, a hanging scroll), else square (an album leaf). */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, cx: width / 2, cy: height / 2 };
}

// ---------------------------------------------------------------- geometry

/** Catmull-Rom through `pts` ([x, y, ...] lists; every channel is interpolated), sampled every ~`step` px. */
export function spline(pts, closed = false, step = 4) {
  const n = pts.length;
  if (n < 2) return pts.map(p => p.slice());
  const P = i => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out = [], segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const k = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

/** A Path2D through `pts`, smoothed unless `smooth` is false, closed. */
export function shape(pts, { smooth = true, step = 5 } = {}) {
  const q = smooth ? spline(pts, true, step) : pts;
  const p = new Path2D();
  q.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// ---------------------------------------------------------------- marks

/**
 * A brush stroke along `pts` ([x, y, pressure?] in pass px; pressure 0–1, default 1), added to
 * `target` (a pass). `w`: its width at full pressure. `tone`: how dark (0–1). `wet`: how far it
 * bleeds into the paper. `dry`: where along it the brush starts to run dry (1: never), `hair`:
 * how broken the dry part goes (flying white). `spent`: how much paler its end is than its start.
 * `belly` and `side`: a brush loaded dark at its tip and pale at its belly lays a stroke dark
 * along one edge (`side` 1 left, -1 right of the way it travels, 0 both edges pale). `taper`
 * [start, end] as fractions of its length: a pointed end, and a start that is `blunt` (0–1) wide
 * where the brush lands. `rough`: how ragged its edges are. `streak`: faint hair lines in the wet
 * ink. `colour` defaults to the sumi.
 */
export function stroke(target, pts, {
  w = 10, tone = 0.9, wet = 0.35, dry = 0.8, hair = 0.85, spent = 0.25, belly = 0, side = 0, streak = 0.3,
  taper = [0.12, 0.3], blunt = 0.55, rough = 0.12, wobble = 0.25, grain = 0.5, seed = 's', colour = INK.sumi, step = null,
} = {}) {
  const sd = seedOf(seed);
  const raw = pts.map(p => [p[0], p[1], p[2] ?? 1]);
  const q = spline(raw, false, step ?? clamp(w / 5, 0.7, 3.2));
  const n = q.length;
  if (n < 2) return null;
  // the hand's tremor: the line wanders a little off its course
  if (wobble > 0) {
    let acc = 0;
    const amp = wobble * (0.35 * w + 1.1), sc = Math.max(10, 6 * w);
    for (let i = 1; i < n; i++) {
      acc += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
      const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const off = (fbm1(acc / sc, sd + 21) - 0.5) * 2 * amp;
      q[i][0] += (-dy / d) * off; q[i][1] += (dx / d) * off;
    }
  }
  const s = new Float32Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  const L = s[n - 1] || 1;
  const xs = new Float32Array(n), ys = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n), hl = new Float32Array(n), hr = new Float32Array(n);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, maxH = 0;
  for (let i = 0; i < n; i++) {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    xs[i] = q[i][0]; ys[i] = q[i][1]; nx[i] = -dy; ny[i] = dx;
    const f = s[i] / L;
    let k = clamp(q[i][2], 0.02, 2);
    if (taper[0] > 0 && f < taper[0]) k *= blunt + (1 - blunt) * Math.sin((f / taper[0]) * Math.PI / 2);
    if (taper[1] > 0 && f > 1 - taper[1]) k *= 0.04 + 0.96 * Math.sin(((1 - f) / taper[1]) * Math.PI / 2);
    const half = (w / 2) * k, rs = Math.max(1.2 * w, 3), rf = Math.max(0.22 * w, 1.6);
    hl[i] = half * (1 + rough * ((fbm1(s[i] / rs, sd) - 0.5) * 2 + (fbm1(s[i] / rf, sd + 31) - 0.5) * 0.5));
    hr[i] = half * (1 + rough * ((fbm1(s[i] / rs, sd + 7) - 0.5) * 2 + (fbm1(s[i] / rf, sd + 37) - 0.5) * 0.5));
    maxH = Math.max(maxH, hl[i], hr[i]);
    x0 = Math.min(x0, xs[i]); y0 = Math.min(y0, ys[i]); x1 = Math.max(x1, xs[i]); y1 = Math.max(y1, ys[i]);
  }
  // the bristles, and where each one runs dry: runs of samples [i0, i1] that leave bare paper
  const NB = Math.round(clamp(w / 1.5, 5, 30));
  const bristles = [];
  const gl = Math.max(2.5, 0.9 * w);
  for (let j = 0; j < NB; j++) {
    const o = -1 + (2 * (j + 0.5)) / NB + (hash(j, sd + 3) - 0.5) * (1.2 / NB);
    const load = dry + (hash(j, sd + 4) - 0.5) * 0.28 - Math.abs(o) * 0.12;
    const runs = [], hairs = [];
    let r0 = -1, h0 = -1;
    for (let i = 0; i < n; i++) {
      const f = s[i] / L;
      const d = clamp((f - load) / 0.24);
      const nz = noise1(s[i] / gl + j * 7.31, sd + 11 + j);
      const gap = d > 0 && nz < d * hair * 1.08;
      if (gap && r0 < 0) r0 = i;
      if ((!gap || i === n - 1) && r0 >= 0) { if (i - r0 > 1) runs.push([r0, i]); r0 = -1; }
      const hz = streak > 0 && noise1(s[i] / (gl * 2.2) + j * 3.7, sd + 97 + j) < streak * 0.3;
      if (hz && h0 < 0) h0 = i;
      if ((!hz || i === n - 1) && h0 >= 0) { if (i - h0 > 2) hairs.push([h0, i]); h0 = -1; }
    }
    bristles.push({ o, half: (0.45 + 1.1 * Math.pow(hash(j, sd + 5), 1.6)) / NB, runs, hairs });
  }
  const pad = maxH + 3 + wet * 1.2 * w + 6;
  const straight = Math.hypot(xs[n - 1] - xs[0], ys[n - 1] - ys[0]) > 0.8 * L;
  const m = {
    kind: 'stroke', n, s, L, xs, ys, nx, ny, hl, hr, bristles, w, tone, wet, spent, belly, side, grain, colour, sd, straight,
    bbox: [x0 - pad, y0 - pad, x1 + pad, y1 + pad], cost: L + 2 * w,
  };
  return target ? target.add(m) : m;
}

/**
 * A wash: diluted ink laid flat or wiped along `fade` [x0, y0, x1, y1] (or round about `round`
 * [cx, cy, r0, r1]) from alpha `a[0]` to `a[1]`, inside `shape` (a Path2D) or the polygon `pts`. `soft` blurs its edge in px (wet into
 * wet); `mottle` (0–1) lets the pulp show in it; `rim` darkens its edge where the water dried
 * last. It soaks in from `from` [x, y] (default its centre) while it is painted.
 */
export function wash(target, shapeOrPts, {
  tone = 0.35, fade = null, round = null, a = [1, 0], soft = 4, mottle = 0.35, rim = mottle * clamp(soft / 5) * 0.48, rimW = 3, colour = INK.wash, from = null, bbox = null, smooth = true,
} = {}) {
  const isPath = shapeOrPts instanceof Path2D;
  const path = isPath ? shapeOrPts : shape(shapeOrPts, { smooth });
  let bb = bbox;
  if (!bb && !isPath) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of shapeOrPts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    bb = [x0, y0, x1, y1];
  }
  if (!bb) throw new Error('wash: a Path2D needs a bbox');
  const pad = soft * 3 + rimW + 4;
  const origin = from || [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
  const m = {
    kind: 'wash', path, tone, fade, round, a, soft, mottle, rim, rimW, colour,
    from: origin,
    reach: Math.hypot(Math.max(Math.abs(bb[0] - origin[0]), Math.abs(bb[2] - origin[0])),
      Math.max(Math.abs(bb[1] - origin[1]), Math.abs(bb[3] - origin[1]))) + pad,
    bbox: [bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad], cost: Math.sqrt((bb[2] - bb[0]) * (bb[3] - bb[1])) * 0.8,
  };
  return target ? target.add(m) : m;
}

/**
 * Dots: moss on a ridge, leaves on a tree, buds on a branch. `list` holds [x, y, r, tone?,
 * squash?, angle?]; each dot is a ragged blob that bleeds like a stroke. Painted one by one.
 */
export function dots(target, list, { tone = 0.9, wet = 0.4, colour = INK.sumi, seed = 'dots', rough = 0.22 } = {}) {
  const sd = seedOf(seed);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, rMax = 0;
  const blobs = list.map(([x, y, r, t = 1, sq = 0.8, ang = 0], k) => {
    let pts = [];
    const N = r > 5 ? 9 : 6;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, rr = r * (1 + rough * (hash(k * 31 + i, sd) - 0.5) * 2);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * sq;
      pts.push([x + px * Math.cos(ang) - py * Math.sin(ang), y + px * Math.sin(ang) + py * Math.cos(ang)]);
    }
    pts = spline(pts, true, Math.max(0.8, r / 4));
    x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); rMax = Math.max(rMax, r);
    return { pts, t: clamp(t) };
  });
  if (!blobs.length) return null;
  const pad = rMax * (1 + wet * 1.5) + 6;
  const m = { kind: 'dots', blobs, tone, wet, colour, bbox: [x0 - pad, y0 - pad, x1 + pad, y1 + pad], cost: list.length * 3 + rMax };
  return target ? target.add(m) : m;
}

/**
 * A blot of wet ink dropped on the sheet: it spreads out from (x, y) to its full ragged size `r`
 * (or to `outline`, points in px about x, y) while it is painted, soft-edged, darker at the rim
 * where the ink gathers as it dries. `fade` [y0, y1, a]: thinning from y0 down to alpha `a` at y1,
 * as a blot laid wetter at its top runs pale into the mist below.
 */
export function bloom(target, x, y, r, { tone = 0.7, squash = 0.8, seed = 'bloom', colour = INK.wash, rough = 0.28, rim = 0.35, soft = 5, mottle = 0.3, outline = null, fade = null } = {}) {
  const sd = seedOf(seed);
  let pts = [];
  if (outline) {
    // a given shape (px about x, y), roughened along its rays
    pts = outline.map(([px2, py2], i) => { const k = 1 + rough * 0.35 * ((fbm1(i * 0.7, sd) - 0.5) * 2); return [px2 * k, py2 * k]; });
    r = Math.max(...pts.map(([a, b2]) => Math.hypot(a, b2)));
  } else {
    const N = 22;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const k = 1 + rough * ((fbm1(i * 0.9, sd) - 0.5) * 2 + (hash(i, sd + 1) - 0.5) * 0.5);
      pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k * squash]);
    }
  }
  const pad = r * (1 + rough) + soft * 3 + 6;
  const m = { kind: 'bloom', x, y, pts: spline(pts, true, Math.max(2, r / 14)), tone, colour, rim, soft, mottle, fade, sd, bbox: [x - pad, y - pad, x + pad, y + pad], cost: r };
  return target ? target.add(m) : m;
}

// ---------------------------------------------------------------- textures

function paperCanvas(w, h, seed, u) {
  const c = mk(w, h), g = c.getContext('2d');
  const R = lcg(`${seed}-paper`);
  g.fillStyle = INK.paper; g.fillRect(0, 0, w, h);
  // the pulp's clouds: a sheet is never even
  const area = (w * h) / (1920 * 1080);
  for (let i = 0; i < 110 * area; i++) {
    const x = R() * w, y = R() * h, r = (4 + R() * 16) * u, light = R() < 0.55;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, light ? 'rgba(250, 247, 238, 0.05)' : 'rgba(196, 182, 150, 0.03)');
    gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // fibres: short, curling, mostly lighter than the sheet, a few darker; and long bark fibres
  g.lineCap = 'round';
  const fibre = (len, lw, col) => {
    let x = R() * w, y = R() * h, a = R() * TAU;
    g.strokeStyle = col; g.lineWidth = lw;
    g.beginPath(); g.moveTo(x, y);
    const k = 5;
    for (let i = 0; i < k; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * len / k; y += Math.sin(a) * len / k; g.lineTo(x, y); }
    g.stroke();
  };
  for (let i = 0; i < 2000 * area; i++) fibre((0.3 + Math.pow(R(), 2) * 2.4) * u, (0.04 + R() * 0.07) * u, R() < 0.72 ? `rgba(252, 249, 241, ${(0.18 + R() * 0.2).toFixed(3)})` : `rgba(150, 134, 104, ${(0.06 + R() * 0.1).toFixed(3)})`);
  for (let i = 0; i < 120 * area; i++) fibre((2 + R() * 6) * u, (0.03 + R() * 0.04) * u, 'rgba(140, 122, 92, 0.1)');
  // specks of bark in the pulp
  for (let i = 0; i < 90 * area; i++) {
    g.fillStyle = `rgba(110, 92, 66, ${0.12 + R() * 0.2})`;
    g.beginPath(); g.ellipse(R() * w, R() * h, (0.05 + R() * 0.12) * u, (0.03 + R() * 0.06) * u, R() * 3, 0, TAU); g.fill();
  }
  // its age: a little warmer and darker towards the edges
  const v = g.createRadialGradient(w / 2, h / 2, 0.3 * Math.hypot(w, h) / 2, w / 2, h / 2, 0.72 * Math.hypot(w, h));
  v.addColorStop(0, 'rgba(255, 255, 255, 0)'); v.addColorStop(1, 'rgba(160, 128, 84, 0.3)');
  g.globalCompositeOperation = 'multiply'; g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  return c;
}

// where wet ink runs: along the fibres, as a mask for the bleed
function fibreTile(seed) {
  const S = 256, c = mk(S, S), g = c.getContext('2d');
  const R = lcg(`${seed}-fibre`);
  g.fillStyle = 'rgba(0, 0, 0, 0.2)'; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    let x = R() * S, y = R() * S, a = R() * TAU;
    const len = 5 + R() * 26, k = 4;
    g.strokeStyle = `rgba(0, 0, 0, ${0.55 + R() * 0.45})`; g.lineWidth = 0.5 + R() * 1.1;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      let xx = x + ox, yy = y + oy, aa = a;
      g.beginPath(); g.moveTo(xx, yy);
      const rr = lcg(`${seed}-f${i}`);
      for (let j = 0; j < k; j++) { aa += (rr() - 0.5) * 0.8; xx += Math.cos(aa) * len / k; yy += Math.sin(aa) * len / k; g.lineTo(xx, yy); }
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 160; i++) {
    const x = R() * S, y = R() * S, r = 2 + R() * 7;
    g.fillStyle = `rgba(0, 0, 0, ${0.25 + R() * 0.35})`;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  return c;
}

// the pulp's mottle in a wash
function mottleTile(seed, u) {
  // the pulp's uneven take-up: soft clouds of value noise at three scales (wrapping, so the tile
  // repeats without seams), and fine specks
  const S = 512, c = mk(S, S), g = c.getContext('2d');
  const R = lcg(`${seed}-mottle`);
  const octaves = [[6, 0.5], [14, 0.32], [40, 0.18]];
  const lat = octaves.map(([n]) => Float32Array.from({ length: n * n }, () => R()));
  const sm = t => t * t * (3 - 2 * t);
  const img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let v = 0;
      for (let k = 0; k < octaves.length; k++) {
        const [n, wt] = octaves[k], L = lat[k];
        const fx = (x / S) * n, fy = (y / S) * n, ix = Math.floor(fx), iy = Math.floor(fy), ax = sm(fx - ix), ay = sm(fy - iy);
        const x0 = ix % n, x1 = (ix + 1) % n, y0 = (iy % n) * n, y1 = ((iy + 1) % n) * n;
        const a = L[y0 + x0], b = L[y0 + x1], c2 = L[y1 + x0], e = L[y1 + x1];
        v += wt * (a + (b - a) * ax + (c2 - a) * ay + (a - b - c2 + e) * ax * ay);
      }
      d[(y * S + x) * 4 + 3] = Math.round(clamp((v - 0.4) * 2.4) * 0.8 * 255);
    }
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0, 0, 0, ${0.2 + R() * 0.4})`;
    g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2);
  }
  void u;
  return c;
}

// ---------------------------------------------------------------- the sheet

/**
 * One sheet of xuan on `canvas` (sized `width` × `height`), seeded.
 * - `S.begin(time, {zoom, pan})` lays the paper under the camera.
 * - `S.pass({w, h, x, y, colour, mode})` starts a pass of marks (a pass may be larger than the
 *   frame and sit at x, y: a scroll); `pass.paint(at, dur, build, {together})` times what `build`
 *   adds; `pass.within(path, build)` keeps what `build` adds inside `path`; `S.live()` is a pass
 *   rebuilt every frame.
 * - `S.cover(path)` lays paper back inside `path`: what stands in front hides what is behind.
 * - `S.draw(pass, time, {alpha, blur})` draws what is painted by `time`.
 * - `S.mist(blobs)` lays paper back over the ink: [x, y, rx, ry, a] soft ellipses, sheet px.
 * - `S.seal(x, y, size, {kind, seed, k, alpha})` stamps the seal (`k` 0–1: how far down it is).
 * - `S.matrix()`, `S.toScreen()`, `S.boxToScreen()`, `S.attach(el)` for the type.
 */
export function sheet(canvas, { width, height, seed = 'sheet' } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const F = frame(width, height), u = F.u;
  const paper = paperCanvas(width, height, seed, u);
  let T = mk(width, height), tx = T.getContext('2d');
  let H = mk(width, height), hx = H.getContext('2d');
  let live = mk(width, height);
  const mistC = mk(width / 4, height / 4), mx = mistC.getContext('2d');
  const fibreC = fibreTile(seed);
  const fibrePat = hx.createPattern(fibreC, 'repeat');
  // the fibre tile in each ink's colour, for the fringe a wet mark bleeds into the paper
  const fringes = new Map();
  const fringe = colour => {
    if (!fringes.has(colour)) {
      const c = mk(256, 256), t = c.getContext('2d');
      t.drawImage(fibreC, 0, 0);
      t.globalCompositeOperation = 'source-in'; t.fillStyle = colour; t.fillRect(0, 0, 256, 256);
      fringes.set(colour, g.createPattern(c, 'repeat'));
    }
    return fringes.get(colour);
  };
  let fibreOut = tx.createPattern(fibreC, 'repeat');
  const mottleTileC = mottleTile(seed, u);
  let mottlePat = tx.createPattern(mottleTileC, 'repeat');
  const seals = new Map();
  // a tile of the paper's fibres as a CSS mask for the written type: the fibres show through the ink
  const typeMask = (() => {
    const c = mk(256, 256), t = c.getContext('2d');
    t.fillStyle = '#000'; t.fillRect(0, 0, 256, 256);
    t.globalCompositeOperation = 'destination-out';
    t.globalAlpha = 0.3; t.drawImage(fibreC, 0, 0);
    t.globalAlpha = 0.14; t.drawImage(mottleTileC, 0, 0, 512, 512);
    return c.toDataURL('image/png');
  })();

  const grow = (w, h) => {
    if (T.width >= w && T.height >= h) return;
    T = mk(Math.max(T.width, w), Math.max(T.height, h)); tx = T.getContext('2d');
    H = mk(T.width, T.height); hx = H.getContext('2d');
    mottlePat = tx.createPattern(mottleTileC, 'repeat');
    fibreOut = tx.createPattern(fibreC, 'repeat');
  };

  // ---- drawing one mark onto context `c` (pass px), `p` (0–1) of it
  const box = (m, W, Hh) => {
    const [a, b, c2, d] = m.bbox;
    const x = Math.max(0, Math.floor(a)), y = Math.max(0, Math.floor(b));
    return [x, y, Math.min(W, Math.ceil(c2)) - x, Math.min(Hh, Math.ceil(d)) - y];
  };
  // the bleed: the mark's outline stroked wide and then narrow with the fibres in its ink, so the
  // ink runs out along the fibres, thickest at the edge
  const halo = (c, path, colour, r, alpha) => {
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = fringe(colour);
    c.globalAlpha = alpha * 0.55; c.lineWidth = 2 * r; c.stroke(path);
    c.globalAlpha = alpha * 0.7; c.lineWidth = r; c.stroke(path);
    c.restore();
  };
  const ribbon = (path, m, i0, i1, oA, oB, w0 = 0, w1 = 0) => {
    // a band between offsets oA > oB (fractions of the half-widths), samples i0..i1
    const pt = (i, o, k = 1) => {
      const h = (o >= 0 ? m.hl[i] : m.hr[i]) * o * k;
      return [m.xs[i] + m.nx[i] * h, m.ys[i] + m.ny[i] * h];
    };
    const span = Math.max(1, i1 - i0);
    const shrink = i => Math.min(w0 > 0 ? clamp((i - i0) / (span * w0)) : 1, w1 > 0 ? clamp((i1 - i) / (span * w1)) : 1);
    const mid = (oA + oB) / 2;
    for (let i = i0; i <= i1; i++) {
      const k = shrink(i), a = mid + (oA - mid) * k;
      const [x, y] = pt(i, a);
      if (i === i0) path.moveTo(x, y); else path.lineTo(x, y);
    }
    for (let i = i1; i >= i0; i--) {
      const k = shrink(i), b = mid + (oB - mid) * k;
      const [x, y] = pt(i, b);
      path.lineTo(x, y);
    }
    path.closePath();
  };
  const drawStroke = (c, m, p, W, Hh) => {
    // Arc length keeps the tip moving at the intended speed when a long
    // stroke switches from widely spaced control points to fine detail.
    let last = m.n - 1;
    if (p < 1) {
      let lo = 1;
      while (lo < last) {
        const mid = (lo + last) >> 1;
        if (m.s[mid] < p * m.L) lo = mid + 1; else last = mid;
      }
    }
    const [bx, by, bw, bh] = box(m, W, Hh);
    if (bw <= 0 || bh <= 0) return;
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    tx.clearRect(bx, by, bw, bh);
    // the body, with a round cap where the brush landed and where it is now
    const env = new Path2D();
    for (let i = 0; i <= last; i++) {
      const x = m.xs[i] + m.nx[i] * m.hl[i], y = m.ys[i] + m.ny[i] * m.hl[i];
      if (i === 0) env.moveTo(x, y); else env.lineTo(x, y);
    }
    const capAt = (i, from, dir) => {
      const r = (m.hl[i] + m.hr[i]) / 2, a0 = Math.atan2(m.ny[i], m.nx[i]);
      if (r < 0.3) return;
      for (let k = 1; k < 8; k++) {
        const a = a0 + dir * (Math.PI * k) / 8 * from;
        env.lineTo(m.xs[i] + Math.cos(a) * r, m.ys[i] + Math.sin(a) * r);
      }
    };
    capAt(last, 1, -1);
    for (let i = last; i >= 0; i--) env.lineTo(m.xs[i] - m.nx[i] * m.hr[i], m.ys[i] - m.ny[i] * m.hr[i]);
    // back round the start
    {
      const r = (m.hl[0] + m.hr[0]) / 2, a0 = Math.atan2(-m.ny[0], -m.nx[0]);
      for (let k = 1; k < 8; k++) { const a = a0 - (Math.PI * k) / 8; env.lineTo(m.xs[0] + Math.cos(a) * r, m.ys[0] + Math.sin(a) * r); }
    }
    env.closePath();
    tx.fillStyle = m.colour; tx.fill(env);
    tx.globalCompositeOperation = 'destination-out';
    // flying white where bristles ran dry, faint hairs in the wet ink
    const gaps = new Path2D(), hairs = new Path2D();
    let anyGap = false, anyHair = false;
    for (const b of m.bristles) {
      for (const [i0, i1] of b.runs) { if (i0 >= last) continue; ribbon(gaps, m, i0, Math.min(i1, last), b.o + b.half, b.o - b.half, 0.2, 0.2); anyGap = true; }
      for (const [i0, i1] of b.hairs) { if (i0 >= last) continue; ribbon(hairs, m, i0, Math.min(i1, last), b.o + b.half * 0.45, b.o - b.half * 0.45, 0.3, 0.3); anyHair = true; }
    }
    if (anyGap) tx.fill(gaps);
    if (anyHair) { tx.globalAlpha = 0.32 + .28 * (1 - m.wet); tx.fill(hairs); }
    // the belly's paler ink: along one edge (`side` ±1), or down the middle (0)
    if (m.belly > 0) {
      if (m.straight) {
        // across the stroke's chord: one gradient over the body
        const i1 = last, dx = m.xs[i1] - m.xs[0], dy = m.ys[i1] - m.ys[0], d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d, ny = dx / d, cx = (m.xs[0] + m.xs[i1]) / 2, cy = (m.ys[0] + m.ys[i1]) / 2, hw = m.w * 0.62;
        const gr = tx.createLinearGradient(cx + nx * hw, cy + ny * hw, cx - nx * hw, cy - ny * hw);
        const b = m.belly * 0.75;
        if (m.side > 0) { gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, `rgba(0,0,0,${(b * 0.2).toFixed(3)})`); gr.addColorStop(1, `rgba(0,0,0,${b.toFixed(3)})`); }
        else if (m.side < 0) { gr.addColorStop(0, `rgba(0,0,0,${b.toFixed(3)})`); gr.addColorStop(0.65, `rgba(0,0,0,${(b * 0.2).toFixed(3)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
        else { gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(0,0,0,${b.toFixed(3)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
        tx.globalAlpha = 1; tx.fillStyle = gr; tx.fill(env);
      } else {
        // along a curve: bands of the ribbon, soft enough at this alpha
        tx.globalAlpha = m.belly * 0.16;
        const bands = m.side === 0 ? [[0.5, -0.5], [0.35, -0.35], [0.2, -0.2]] : m.side > 0 ? [[-0.05, -1.2], [-0.3, -1.2], [-0.55, -1.2], [-0.8, -1.2]] : [[1.2, 0.05], [1.2, 0.3], [1.2, 0.55], [1.2, 0.8]];
        for (const [a, b2] of bands) { const bp = new Path2D(); ribbon(bp, m, 0, last, a, b2, 0.05, 0.05); tx.fill(bp); }
      }
    }
    // the ink spent along the way: paler towards the end
    if (m.spent > 0) {
      tx.globalAlpha = m.spent * 0.22;
      for (const f of [0.18, 0.38, 0.58, 0.78]) {
        const i0 = Math.round(f * (m.n - 1));
        if (i0 >= last - 1) continue;
        const sp = new Path2D(); ribbon(sp, m, i0, last, 1.1, -1.1, 0.35, 0); tx.fill(sp);
      }
    }
    // the paper's fibres and the pulp show through the ink
    if (m.grain > 0) {
      tx.globalAlpha = m.grain * 0.22;
      fibreOut.setTransform(new DOMMatrix([1, 0, 0, 1, (m.sd % 256), ((m.sd >> 8) % 256)]));
      tx.fillStyle = fibreOut; tx.fillRect(bx, by, bw, bh);
      tx.globalAlpha = m.grain * 0.16;
      mottlePat.setTransform(new DOMMatrix([1, 0, 0, 1, (m.sd >> 4) % 512, (m.sd >> 12) % 512]));
      tx.fillStyle = mottlePat; tx.fillRect(bx, by, bw, bh);
    }
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    if (m.wet > 0) halo(c, env, m.colour, 0.8 + m.wet * Math.min(1.3 * u, 0.45 * m.w + 0.35 * u), m.tone * m.wet * 0.75);
    c.globalAlpha = m.tone;
    c.drawImage(T, bx, by, bw, bh, bx, by, bw, bh);
    c.globalAlpha = 1;
  };
  const drawWash = (c, m, p, W, Hh) => {
    const [bx, by, bw, bh] = box(m, W, Hh);
    if (bw <= 0 || bh <= 0) return;
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    tx.clearRect(bx, by, bw, bh);
    if (m.fade || m.round) {
      const gr = m.fade ? tx.createLinearGradient(...m.fade) : tx.createRadialGradient(m.round[0], m.round[1], m.round[2], m.round[0], m.round[1], m.round[3]);
      const [r, g2, b] = hexRgb(m.colour);
      for (let k = 0; k <= 6; k++) { const t = k / 6; gr.addColorStop(t, `rgba(${r}, ${g2}, ${b}, ${lerp(m.a[0], m.a[1], Math.pow(t, 1.25)).toFixed(4)})`); }
      tx.fillStyle = gr;
    } else tx.fillStyle = m.colour;
    const ink = tx.fillStyle;
    tx.fill(m.path);
    if (m.mottle > 0) {
      tx.globalCompositeOperation = 'destination-out'; tx.globalAlpha = m.mottle * .95;
      mottlePat.setTransform(new DOMMatrix([1, 0, 0, 1, (m.from[0] * 0.37) % 512, (m.from[1] * 0.53) % 512]));
      tx.fillStyle = mottlePat; tx.fillRect(bx, by, bw, bh);
      // A second pass runs along the pulp in broad irregular streaks. It
      // follows the page rather than the centre of each cloud.
      mottlePat.setTransform(new DOMMatrix([2.8, .14, -.08, .58, 0, 0]));
      tx.globalAlpha = m.mottle * .53;
      tx.fillRect(bx, by, bw, bh);
    }
    // Pigment rides to the drying edge. Lay it over the broken wash so
    // even an opaque wash has a rim, fading with the original ink gradient.
    if (m.rim > 0) {
      tx.save(); tx.clip(m.path); tx.globalCompositeOperation = 'source-over';
      tx.globalAlpha = m.rim; tx.lineWidth = m.rimW * 2 + m.soft; tx.strokeStyle = ink; tx.stroke(m.path);
      tx.restore();
    }
    if (p < 1) {
      // The soft front reaches even the far corner before the pass is cached.
      const [fx, fy] = m.from, r = m.reach * (0.06 + 1.24 * p);
      const gr = tx.createRadialGradient(fx, fy, r * (0.52 + 0.28 * p), fx, fy, r);
      gr.addColorStop(0.25, 'rgba(0, 0, 0, 0.93)');
      gr.addColorStop(0.8, 'rgba(0, 0, 0, 0.13)');
      gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      tx.globalCompositeOperation = 'destination-in'; tx.globalAlpha = 1;
      tx.fillStyle = gr; tx.fillRect(bx, by, bw, bh);
    }
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    c.globalAlpha = m.tone * (p < 1 ? 0.35 + 0.65 * p : 1);
    if (m.soft > 0.2) c.filter = `blur(${m.soft.toFixed(2)}px)`;
    c.drawImage(T, bx, by, bw, bh, bx, by, bw, bh);
    c.filter = 'none'; c.globalAlpha = 1;
  };
  const drawDots = (c, m, p, W, Hh) => {
    const k = p >= 1 ? m.blobs.length : Math.floor(p * m.blobs.length + 0.0001);
    if (k <= 0) return;
    const [bx, by, bw, bh] = box(m, W, Hh);
    if (bw <= 0 || bh <= 0) return;
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    tx.clearRect(bx, by, bw, bh);
    tx.fillStyle = m.colour;
    const all = new Path2D();
    // by tone, in four levels
    for (let lv = 1; lv <= 4; lv++) {
      const path = new Path2D();
      let any = false;
      for (let i = 0; i < k; i++) {
        const b = m.blobs[i];
        if (Math.min(4, Math.max(1, Math.ceil(b.t * 4))) !== lv) continue;
        b.pts.forEach(([x, y], j) => (j ? path.lineTo(x, y) : path.moveTo(x, y)));
        path.closePath(); any = true;
      }
      if (!any) continue;
      if (lv >= 3 && m.wet > 0) all.addPath(path);
      tx.globalAlpha = lv / 4; tx.fill(path);
    }
    tx.globalAlpha = 1;
    if (m.wet > 0) halo(c, all, m.colour, 0.6 + m.wet * 0.6 * u, m.tone * m.wet * 0.8);
    c.globalAlpha = m.tone;
    c.drawImage(T, bx, by, bw, bh, bx, by, bw, bh);
    c.globalAlpha = 1;
  };
  const drawBloom = (c, m, p, W, Hh) => {
    const [bx, by, bw, bh] = box(m, W, Hh);
    if (bw <= 0 || bh <= 0) return;
    // it spreads fast, then slows, as ink does in wet paper
    const gr = p >= 1 ? 1 : 0.12 + 0.88 * (1 - Math.pow(1 - p, 2.6));
    const path = new Path2D();
    m.pts.forEach(([px2, py2], i) => (i ? path.lineTo(m.x + px2 * gr, m.y + py2 * gr) : path.moveTo(m.x + px2 * gr, m.y + py2 * gr)));
    path.closePath();
    tx.setTransform(1, 0, 0, 1, 0, 0);
    tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    tx.clearRect(bx, by, bw, bh);
    const rr = Math.max(...m.pts.map(([a, b2]) => Math.hypot(a, b2))) * gr;
    const rg = tx.createRadialGradient(m.x, m.y, 0, m.x, m.y, rr);
    const [r0, g0, b0] = hexRgb(m.colour);
    rg.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, 0.95)`); rg.addColorStop(0.7, `rgba(${r0}, ${g0}, ${b0}, 0.7)`); rg.addColorStop(1, `rgba(${r0}, ${g0}, ${b0}, 0.85)`);
    tx.fillStyle = rg; tx.fill(path);
    if (m.rim > 0) { tx.save(); tx.clip(path); tx.globalAlpha = m.rim; tx.lineWidth = Math.max(2, rr * 0.06); tx.strokeStyle = m.colour; tx.stroke(path); tx.restore(); }
    if (m.mottle > 0) {
      // the pulp shows through in broad, soft clouds
      tx.globalCompositeOperation = 'destination-out'; tx.globalAlpha = m.mottle;
      mottlePat.setTransform(new DOMMatrix([2.4, 0, 0, 2.4, m.sd % 512, (m.sd >> 9) % 512]));
      tx.fillStyle = mottlePat; tx.fillRect(bx, by, bw, bh);
      tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1;
    }
    if (m.fade) {
      const [f0, f1, fa] = m.fade, fg = tx.createLinearGradient(0, f0, 0, f1);
      fg.addColorStop(0, '#000'); fg.addColorStop(1, `rgba(0, 0, 0, ${fa})`);
      tx.globalCompositeOperation = 'destination-in'; tx.globalAlpha = 1; tx.fillStyle = fg; tx.fillRect(bx, by, bw, bh);
      tx.globalCompositeOperation = 'source-over';
    }
    tx.globalAlpha = 1;
    if (!m.fade) halo(c, path, m.colour, 0.8 * u, m.tone * 0.5);
    c.globalAlpha = m.tone;
    c.filter = `blur(${(m.soft * (1.6 - 0.6 * gr)).toFixed(2)}px)`;
    c.drawImage(T, bx, by, bw, bh, bx, by, bw, bh);
    c.filter = 'none'; c.globalAlpha = 1;
  };
  const drawMark = (c, m, p, W, Hh) => {
    if (m.clip) { c.save(); c.clip(m.clip); }
    if (m.kind === 'bloom') drawBloom(c, m, p, W, Hh);
    else if (m.kind === 'stroke') drawStroke(c, m, p, W, Hh);
    else if (m.kind === 'wash') drawWash(c, m, p, W, Hh);
    else if (m.kind === 'dots') drawDots(c, m, p, W, Hh);
    if (m.clip) c.restore();
  };

  const S = {
    g, canvas, F, u, seed, w: width, h: height, cam: { zoom: 1, pan: [0, 0] }, time: 0, paper,

    matrix() {
      const z = S.cam.zoom, cx = width / 2, cy = height / 2;
      return new DOMMatrix([z, 0, 0, z, cx - z * (cx + S.cam.pan[0]), cy - z * (cy + S.cam.pan[1])]);
    },
    toScreen(px, py) { const m = S.matrix(); return [m.a * px + m.e, m.d * py + m.f]; },
    boxToScreen(bx, by, bw, bh) { const m = S.matrix(); return { x: m.a * bx + m.e, y: m.d * by + m.f, w: bw * m.a, h: bh * m.d }; },
    /** Fixes an HTML layer to the sheet: lay its children out in sheet px. */
    attach(el, dx = 0, dy = 0) {
      const m = S.matrix().multiply(new DOMMatrix([1, 0, 0, 1, dx, dy]));
      el.style.transformOrigin = '0 0';
      el.style.transform = `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(5)).join(', ')})`;
      if (!el.dataset.masked) {
        el.style.webkitMaskImage = el.style.maskImage = `url(${typeMask})`;
        el.style.webkitMaskSize = el.style.maskSize = `${(24 * u).toFixed(1)}px`;
        el.dataset.masked = '1';
      }
    },

    begin(time, { zoom = 1, pan = [0, 0], paperAlpha = 1 } = {}) {
      S.time = time;
      const z = Math.max(1, zoom);
      const lim = [(width / 2) * (1 - 1 / z), (height / 2) * (1 - 1 / z)];
      S.cam = { zoom: z, pan: [clamp(pan[0], -lim[0], lim[0]), clamp(pan[1], -lim[1], lim[1])] };
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
      g.fillStyle = INK.paper; g.fillRect(0, 0, width, height);
      g.setTransform(S.matrix());
      g.globalAlpha = paperAlpha;
      g.drawImage(paper, 0, 0);
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      return S;
    },

    /** A pass of marks, `w` × `h` (default the frame) at `x`, `y` on the sheet. */
    pass({ w = width, h = height, x = 0, y = 0, colour = INK.sumi, mode = 'multiply', live: isLive = false } = {}) {
      grow(w, h);
      const pass = {
        marks: [], w, h, x, y, colour, mode, live: isLive, memo: null, memoK: 0, sorted: null, clock: null,
        add(m) { if (m) { m.at ??= pass.clock?.at ?? 0; m.dur ??= pass.clock?.dur ?? 0; if (pass.clipNow && !m.clip) m.clip = pass.clipNow; pass.marks.push(m); pass.sorted = null; } return m; },
        /** The marks `build` adds stay inside `path` (pass px): the texture of a rock stays on the rock. */
        within(path, build) { const prev = pass.clipNow; pass.clipNow = path; build(pass); pass.clipNow = prev; return pass; },
        /** Times the marks `build` adds: one after another across [at, at + dur] by their size, or `together`. */
        paint(at, dur, build, { together = false, gap = 0.12 } = {}) {
          const k0 = pass.marks.length;
          const prev = pass.clock;
          pass.clock = { at, dur };
          build(pass);
          pass.clock = prev;
          const ms = pass.marks.slice(k0);
          if (!ms.length) return pass;
          if (together) { for (const m of ms) { m.at = at; m.dur = dur; } return pass; }
          const total = ms.reduce((a, m) => a + m.cost, 0) || 1;
          const busy = dur * (1 - gap);
          const pause = ms.length > 1 ? (dur * gap) / (ms.length - 1) : 0;
          let t = at;
          for (const m of ms) { m.at = t; m.dur = (busy * m.cost) / total; t += m.dur + pause; }
          return pass;
        },
        /** When the last mark is finished. */
        get end() { return pass.marks.reduce((a, m) => Math.max(a, m.at + m.dur), 0); },
      };
      return pass;
    },
    /** A pass rebuilt every frame, for what moves. */
    live(opts = {}) { return S.pass({ ...opts, live: true }); },

    /** Draws what `pass` has painted by `time`, with the camera. */
    draw(pass, time, { alpha = 1, blur = 0 } = {}) {
      if (alpha <= 0.002 || !pass.marks.length) return S;
      const W = pass.w, Hh = pass.h;
      const done = [], going = [];
      if (!pass.sorted) pass.sorted = pass.marks.map((m, i) => [m, i]).sort((a, b) => (a[0].at + a[0].dur) - (b[0].at + b[0].dur) || a[1] - b[1]).map(a => a[0]);
      for (const m of pass.sorted) {
        if (time >= m.at + m.dur) done.push(m);
        else if (time > m.at) going.push(m);
      }
      const ctxs = [];
      if (!pass.live) {
        if (!pass.memo) { pass.memo = mk(W, Hh); pass.mctx = pass.memo.getContext('2d'); }
        const k = done.length;
        if (pass.memoK > k) { pass.mctx.setTransform(1, 0, 0, 1, 0, 0); pass.mctx.clearRect(0, 0, W, Hh); pass.memoK = 0; }
        for (let i = pass.memoK; i < k; i++) drawMark(pass.mctx, pass.sorted[i], 1, W, Hh);
        pass.memoK = k;
        if (k) ctxs.push(pass.memo);
      }
      const todo = pass.live ? [...done.map(m => [m, 1]), ...going.map(m => [m, (time - m.at) / m.dur])] : going.map(m => [m, (time - m.at) / m.dur]);
      if (todo.length) {
        if (pass.w > live.width || pass.h > live.height) live = mk(Math.max(live.width, pass.w), Math.max(live.height, pass.h));
        const lc = live, l = lc.getContext('2d');
        l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, W, Hh);
        for (const [m, p] of todo) drawMark(l, m, p, W, Hh);
        ctxs.push(lc);
      }
      if (!ctxs.length) return S;
      g.setTransform(S.matrix().multiply(new DOMMatrix([1, 0, 0, 1, pass.x, pass.y])));
      g.globalCompositeOperation = pass.mode; g.globalAlpha = clamp(alpha);
      if (blur > 0.2) g.filter = `blur(${blur.toFixed(2)}px)`;
      for (const c of ctxs) g.drawImage(c, 0, 0, W, Hh, 0, 0, W, Hh);
      g.filter = 'none'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0);
      return S;
    },

    /** Paper laid back over what is painted inside `path` (sheet px): what stands in front hides what is behind. */
    cover(path, { alpha = 1 } = {}) {
      if (alpha <= 0.002) return S;
      g.save();
      g.setTransform(S.matrix());
      g.clip(path);
      g.globalAlpha = clamp(alpha);
      g.drawImage(paper, 0, 0);
      g.restore();
      return S;
    },

    /** Paper laid back over the ink: drifting mist. `blobs` [x, y, rx, ry, a] in sheet px. */
    mist(blobs, { alpha = 1 } = {}) {
      if (!blobs.length || alpha <= 0.002) return S;
      mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, mistC.width, mistC.height);
      const m = S.matrix();
      for (const [x, y, rx, ry, a] of blobs) {
        mx.setTransform(m.a / 4 * rx, 0, 0, m.d / 4 * ry, (m.a * x + m.e) / 4, (m.d * y + m.f) / 4);
        const gr = mx.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, `rgba(0, 0, 0, ${clamp(a)})`); gr.addColorStop(0.5, `rgba(0, 0, 0, ${clamp(a) * 0.75})`); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
        mx.fillStyle = gr; mx.fillRect(-1, -1, 2, 2);
      }
      tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over';
      tx.imageSmoothingQuality = 'high';
      tx.clearRect(0, 0, width, height);
      tx.setTransform(m); tx.drawImage(paper, 0, 0); tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'destination-in';
      tx.drawImage(mistC, 0, 0, width, height);
      tx.globalCompositeOperation = 'source-over';
      // no state leaks into the next frame: seeking must give the same picture as playing
      tx.imageSmoothingQuality = 'low';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = clamp(alpha);
      g.drawImage(T, 0, 0, width, height, 0, 0, width, height);
      g.globalAlpha = 1;
      return S;
    },

    /** The seal, stamped at (x, y) (its centre), `size` px: `k` 0–1 how far it has come down. */
    seal(x, y, size, { kind = 'square', seed: ss = 'seal', k = 1, alpha = 1, rot = 0, text = '' } = {}) {
      if (k <= 0 || alpha <= 0.002) return S;
      const key = `${kind}|${ss}|${Math.round(size)}|${text}`;
      if (!seals.has(key)) seals.set(key, sealCanvas(size, kind, ss, text));
      const c = seals.get(key);
      const sc = lerp(1.16, 1, E.outCubic(clamp(k * 1.25))), a = clamp(k * 2.2) * alpha;
      g.setTransform(S.matrix().multiply(new DOMMatrix().translate(x, y).rotate(rot).scale(sc)));
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = a;
      g.drawImage(c, -c.width / 2, -c.height / 2);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      return S;
    },
  };
  return S;
}

export const hexRgb = hex => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
export const rgba = (hex, a = 1) => { const [r, g, b] = hexRgb(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };

// ---------------------------------------------------------------- the seal

/**
 * The house's seals, in cinnabar paste: `square` carves a sun and two peaks over a cloud's curl
 * out of the red (white lines); `oval`, a small one, a wave and a moon; `num` carves a figure
 * (`text`) for a numbered step. No characters: the seal is the painter's mark, not a word.
 */
function sealCanvas(size, kind, seed, text = '') {
  const pad = Math.ceil(size * 0.12), c = mk(size + 2 * pad, size * (kind === 'oval' ? 1.45 : 1) + 2 * pad), g = c.getContext('2d');
  const R = lcg(`${seed}-${kind}`);
  const W = size, Hs = kind === 'oval' ? size * 1.45 : size;
  g.translate(pad, pad);
  const jag = (pts, j) => pts.map(([x, y]) => [x + (R() - 0.5) * j, y + (R() - 0.5) * j]);
  let body;
  if (kind === 'oval') {
    const pts = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; pts.push([W / 2 + Math.cos(a) * W * 0.47, Hs / 2 + Math.sin(a) * Hs * 0.47]); }
    body = shape(jag(pts, size * 0.025), { smooth: false });
  } else {
    const pts = [], r = size * 0.06, e = size * 0.03;
    const side = (x0, y0, x1, y1) => { for (let i = 0; i < 10; i++) pts.push([lerp(x0, x1, i / 10), lerp(y0, y1, i / 10)]); };
    side(e + r, e, W - e - r, e); side(W - e, e + r, W - e, Hs - e - r); side(W - e - r, Hs - e, e + r, Hs - e); side(e, Hs - e - r, e, e + r);
    body = shape(jag(pts, size * 0.022), { smooth: false });
  }
  g.fillStyle = INK.shu; g.fill(body);
  g.globalCompositeOperation = 'destination-out';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cut = (pts, lw) => {
    g.lineWidth = lw; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * Hs) : g.moveTo(x * W, y * Hs)));
    g.stroke();
  };
  if (kind === 'num') {
    // a figure carved out of the red, for a numbered step
    g.globalAlpha = 1;
    g.font = `400 ${(size * 0.74).toFixed(1)}px 'Yuji Syuku'`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, W / 2, Hs * 0.53);
    g.lineWidth = size * 0.04; g.strokeText(text, W / 2, Hs * 0.53);
  } else if (kind === 'oval') {
    const lw = size * 0.075;
    g.lineWidth = lw; g.beginPath(); g.arc(W * 0.5, Hs * 0.3, W * 0.14, 0, TAU); g.stroke();
    cut([[0.2, 0.62], [0.32, 0.55], [0.44, 0.62], [0.56, 0.69], [0.68, 0.62], [0.8, 0.55]], lw);
    cut([[0.26, 0.77], [0.38, 0.71], [0.5, 0.77], [0.62, 0.83], [0.74, 0.77]], lw);
  } else {
    const lw = size * 0.072;
    // a frame line inside the edge
    cut([[0.13, 0.13], [0.87, 0.13], [0.87, 0.87], [0.13, 0.87], [0.13, 0.13]], size * 0.045);
    // the sun
    g.lineWidth = lw; g.beginPath(); g.arc(W * 0.67, Hs * 0.33, W * 0.1, 0, TAU); g.stroke();
    // two peaks
    cut([[0.22, 0.74], [0.36, 0.42], [0.47, 0.62], [0.6, 0.5], [0.78, 0.74]], lw);
    // a cloud's curl
    cut([[0.24, 0.3], [0.33, 0.24], [0.42, 0.29], [0.37, 0.36], [0.3, 0.33]], lw * 0.8);
    cut([[0.22, 0.83], [0.78, 0.83]], lw * 0.7);
  }
  // the paste: uneven, with specks where it did not take
  for (let i = 0; i < size * 1.6; i++) {
    g.globalAlpha = 0.25 + R() * 0.6;
    g.beginPath(); g.arc(R() * W, R() * Hs, size * (0.004 + R() * 0.014), 0, TAU); g.fill();
  }
  for (let i = 0; i < 9; i++) {
    const x = R() * W, y = R() * Hs, r = size * (0.08 + R() * 0.16);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0, 0, 0, 0.22)'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  return c;
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Yuji Syuku's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = "400 100px 'Yuji Syuku'";
  const m = c.measureText('H'), x = c.measureText('x'), a = c.measureText('Ag');
  metricsCache = { ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100, xh: x.actualBoundingBoxAscent / 100 };
  return metricsCache;
}

/** Where the first baseline sits inside a block of `size` px and `lh` line height (px from its top). */
export function baselineIn(size, lh) {
  const mt = metrics();
  return (lh * size - (mt.ascent + mt.descent) * size) / 2 + mt.ascent * size;
}

/** Where the cap height sits inside a block of `size` px and `lh` line height (px from its top). */
export function capTopIn(size, lh) {
  return baselineIn(size, lh) - metrics().cap * size;
}

/** Puts an absolutely placed element at (x, y) in its layer's px, optionally `w` wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(2)}px`;
  el.style.top = `${y.toFixed(2)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(2)}px`;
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
 * Sets `text` into `el` (*words* in cinnabar), fits it if `fit` is given (fitText options: `max`,
 * `min` in vmin, `width` px, `lines`), then groups the words into lines, each in its own mask
 * (`.ln > .li`). A last line of one word takes the word before it along where that adds no line.
 * Returns the lines (`.li`).
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.li')];
  delete el.dataset.source;
  el.classList.remove('set');
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2 && pieces.length > 2) {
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
 * Writes type the way the brush writes: each line comes from the left behind a soft edge, from
 * `at` over `dur` (lines one after another), and at `out` sinks back into the paper (fading,
 * last line first). Returns how written it is (0–1).
 */
export function write(el, time, { at = 0, dur = 0.8, out = 0, outDur = 0.45, soft = 0.2 } = {}) {
  let parts = [...el.querySelectorAll(':scope > .ln')];
  if (!parts.length) {
    let run = el.querySelector(':scope > .run');
    if (!run) { run = document.createElement('span'); run.className = 'run'; run.append(...el.childNodes); el.append(run); }
    parts = [run];
  }
  const n = parts.length, each = dur / (n * 0.75 + 0.25);
  let sum = 0;
  parts.forEach((p, i) => {
    const k = ramp(time, at + i * each * 0.75, each, E.inOutSine);
    const o = out > 0 ? ramp(time, out + (n - 1 - i) * 0.06, outDur, E.inOutSine) : 0;
    let mask = '';
    if (k < 1) {
      const q = -soft + k * (1 + 2 * soft);
      mask = `linear-gradient(90deg, #000 ${(q * 100).toFixed(2)}%, transparent ${((q + soft) * 100).toFixed(2)}%)`;
    }
    p.style.webkitMaskImage = p.style.maskImage = mask;
    p.style.opacity = o > 0 ? (1 - o).toFixed(3) : '';
    sum += k * (1 - o);
  });
  return sum / n;
}
