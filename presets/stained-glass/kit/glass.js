/**
 * stained-glass: the medium in code. A window of cut glass in lead came, set in a stone wall and
 * seen from inside the hall, where the only light is the light that comes through.
 *
 * A scene draws into three layers with one camera (world units, y down):
 *   G  the glass: each piece's colour as it looks against full daylight (its transmittance),
 *      painted with grisaille (trace lines, washes, scraped lights) that holds the light back;
 *   S  the surfaces: lead came, iron bars, stone tracery and wall, carved letters (albedo);
 *   L  the backlight: where the sun, the sky or a lamp stands behind the glass (half size).
 * One WebGL2 pass turns them into light: glass = colour x backlight x the sheet's own texture
 * (streaks, thickness, seeds), milky where it is unlit; stone and lead lit by the room and by
 * the coloured spill of the lit glass; bright glass that eats into the lead (irradiation); the
 * window thrown onto the floor as a soft coloured patch that moves and lengthens with the hour;
 * shafts with dust between window and floor; a tone map that keeps cobalt and ruby deep.
 *
 * Every function is a pure function of time and arguments; textures are seeded.
 *
 * Adapted from Lemo-Opuscar, styles/stained-glass/demo/comp.js and styles/stained-glass/demo/glass.js
 * (MIT, Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab): the split into a glass and
 * a surface layer lit by one compositor, the hue-preserving tone map, the separable bloom, the
 * Catmull-Rom cut and the tapered grisaille stroke. Rewritten for Superint Video.
 */
import { random, reportMissing, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- numbers and time

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Easings (0 → 1). */
export const E = {
  linear: k => k,
  inCubic: k => k * k * k,
  outCubic: k => 1 - (1 - k) ** 3,
  inOutCubic: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  outQuint: k => 1 - (1 - k) ** 5,
  inOutSine: k => -(Math.cos(Math.PI * k) - 1) / 2,
  outBack: k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2,
};
/** 0 → 1 between `at` and `at + dur`, eased (outCubic by default). */
export const ramp = (time, at, dur, ease = E.outCubic) => ease(clamp((time - at) / Math.max(1e-6, dur)));
/** 1 while on, eased out to 0 over `dur` after `out` (0 = never). */
export const leave = (time, out, dur = 0.5, ease = E.inOutCubic) => (out > 0 ? 1 - ease(clamp((time - out) / dur)) : 1);
/**
 * Stepped time. Glass does not bend: what moves in the glass (a figure's pose, a wheel, a bird)
 * moves piece by piece, 8 times a second by default; light, camera and dust move smoothly.
 */
export const stepped = (time, fps = 8) => Math.floor(time * fps + 1e-6) / fps;
/** A stable hash in [0, 1) of numbers and strings (seeded layout, never per frame noise). */
export const hash = (...k) => random(k.join(':'), 0);

// ---------------------------------------------------------------- colour

export const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const css = getComputedStyle(document.documentElement);
const token = (name, fallback) => css.getPropertyValue(`--${name}`).trim() || fallback;
/**
 * The pot-metal glass colours (theme tokens), as they look with full daylight behind them, and
 * the room's colours. Read once.
 */
export const GLASS = {
  cobalt: token('cobalt', '#2448b8'), deep: token('deep', '#18297a'), ruby: token('ruby', '#b5121e'),
  gold: token('gold', '#eaa526'), leaf: token('leaf', '#2f8b45'), olive: token('olive', '#7d8a2a'),
  murrey: token('murrey', '#7c2c6c'), white: token('white', '#dbe3cf'), flesh: token('flesh', '#e3b597'),
  sky: token('sky', '#8db3e2'), amber: token('amber', '#dc7a2a'), umber: token('umber', '#8a5a2e'),
};
export const ROOM = {
  lead: token('lead', '#16171a'), paint: token('paint', '#2a190c'), stone: token('stone', '#a1957f'), hall: token('hall', '#0c0a09'),
};
/** Mix two hex colours (k = 0 → a). */
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('')}`;
}
/** A hex colour with alpha as rgba(). */
export const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
/**
 * One sheet's colour: pot-metal glass varies from sheet to sheet, thicker glass darker and a
 * little more saturated. Stable for a piece's `id`.
 */
export function vary(hex, id, amount = 0.1) {
  const [r, g, b] = hexRgb(hex);
  const v = 1 + (hash('v', id) - 0.5) * 2 * amount;
  const w = (hash('w', id) - 0.5) * amount * 0.7;
  const f = x => Math.max(0, Math.min(255, Math.round(x)));
  return `rgb(${f(r * v * (1 + w))},${f(g * v)},${f(b * v * (1 - w))})`;
}

// ---------------------------------------------------------------- geometry

/** A closed (or open) Catmull-Rom curve through points as a Path2D. A point [x, y, 1] is a hard corner. */
export function smooth(pts, closed = true, k = 0.5) {
  const p = new Path2D(), n = pts.length;
  if (n < 2) return p;
  const P = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(pts[0][0], pts[0][1]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = P(i), b = P(i + 1), a0 = P(i - 1), b1 = P(i + 2);
    const ka = a[2] ? 0 : k / 3, kb = b[2] ? 0 : k / 3;
    p.bezierCurveTo(a[0] + (b[0] - a0[0]) * ka, a[1] + (b[1] - a0[1]) * ka, b[0] - (b1[0] - a[0]) * kb, b[1] - (b1[1] - a[1]) * kb, b[0], b[1]);
  }
  if (closed) p.closePath();
  return p;
}
/** A polygon as a Path2D (straight cuts). */
export function poly(pts) {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
export function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); return p; }
export function ellipse(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); return p; }
export function rectPath(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
/** An annulus (ring) between two radii, as one piece. */
export function ring(x, y, r0, r1) {
  const p = new Path2D(); p.arc(x, y, r1, 0, Math.PI * 2); p.moveTo(x + r0, y); p.arc(x, y, r0, 0, Math.PI * 2, true); return p;
}
/** Samples an open Catmull-Rom curve into dense points. */
export function sampleCurve(pts, per = 8) {
  const out = [], n = pts.length;
  if (n < 2) return pts.map(p => [p[0], p[1]]);
  const P = i => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
/** Points moved and turned: [x, y] → about (ox, oy) by angle a, scaled by s, then moved by (dx, dy). */
export function place(pts, { dx = 0, dy = 0, a = 0, s = 1, sx = s, sy = s, ox = 0, oy = 0 } = {}) {
  const c = Math.cos(a), si = Math.sin(a);
  return pts.map(([x, y, h]) => {
    const X = (x - ox) * sx, Y = (y - oy) * sy;
    return h ? [ox + X * c - Y * si + dx, oy + X * si + Y * c + dy, h] : [ox + X * c - Y * si + dx, oy + X * si + Y * c + dy];
  });
}
/** The points of a pointed (two-centred) arch over the span x0..x1 springing at y, `steep` 1 = equilateral. */
export function archPts(x0, x1, y, steep = 1, n = 10) {
  const w = x1 - x0, R = w * steep, pts = [];
  const th = Math.acos(Math.min(1, w / 2 / R));
  for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * th; pts.push([x1 + Math.cos(a) * R, y + Math.sin(a) * R]); }
  for (let i = 1; i <= n; i++) { const a = -th + (i / n) * th; pts.push([x0 + Math.cos(a) * R, y + Math.sin(a) * R]); }
  return pts;
}

// ---------------------------------------------------------------- the hour

const KEYS = [
  // hour, sun colour, sun strength, sky colour, sky strength, sun height (rise per unit of depth)
  [0, [0.42, 0.52, 0.95], 0.32, [0.30, 0.36, 0.62], 0.05, 0.55],
  [4.5, [0.46, 0.55, 0.95], 0.36, [0.32, 0.38, 0.66], 0.06, 0.5],
  [6, [0.74, 0.84, 1.0], 1.7, [0.62, 0.72, 0.98], 0.2, 0.42],
  [8, [0.96, 0.95, 0.98], 2.4, [0.72, 0.8, 0.98], 0.3, 0.9],
  [12, [1.0, 0.97, 0.9], 2.9, [0.8, 0.85, 0.96], 0.36, 2.0],
  [15.5, [1.0, 0.86, 0.64], 2.6, [0.86, 0.82, 0.8], 0.32, 1.1],
  [18.5, [1.0, 0.6, 0.32], 2.5, [0.88, 0.64, 0.5], 0.24, 0.45],
  [20, [0.62, 0.5, 0.78], 0.9, [0.46, 0.42, 0.7], 0.1, 0.4],
  [22, [0.42, 0.52, 0.95], 0.34, [0.3, 0.36, 0.62], 0.05, 0.55],
  [24, [0.42, 0.52, 0.95], 0.32, [0.3, 0.36, 0.62], 0.05, 0.55],
];
/**
 * The light of an hour (0–24): the sun's colour and strength behind the glass, the sky's light
 * through every pane, the room's ambient light, and the sun's height and side (for the patch on
 * the floor and the angle of the shafts). Dawn is blue-white and low, noon near white and high,
 * afternoon gold, dusk deep orange (stronger rather than redder), night a weak moon blue.
 */
export function hourLight(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = E.inOutSine(clamp((h - a[0]) / (b[0] - a[0])));
  const l3 = (p, q) => p.map((v, j) => lerp(v, q[j], k));
  const sky = l3(a[3], b[3]), skyI = lerp(a[4], b[4], k);
  return {
    hour: h,
    sun: l3(a[1], b[1]), sunI: lerp(a[2], b[2], k),
    sky: sky.map(v => v * skyI),
    amb: sky.map(v => v * (0.07 + skyI * 0.36)),
    rise: lerp(a[5], b[5], k),
    // morning light comes from the left (east), evening from the right
    side: clamp((12.5 - h) / 6.5, -1, 1),
  };
}
/** An `[r, g, b]` light as a css colour at strength `I` (for the backlight layer, 1 = full). */
const lightCss = (rgb, I) => `rgb(${rgb.map(v => Math.round(clamp(v * I) * 255)).join(',')})`;

// ---------------------------------------------------------------- noise texture

/** A tileable 256 x 256 RGBA noise texture (value-noise fbm in R, G, B; fine noise in A). */
function noiseTexture(seed) {
  const N = 256, data = new Uint8Array(N * N * 4);
  const lattice = (period, salt) => {
    const g = new Float32Array(period * period);
    for (let i = 0; i < g.length; i++) g[i] = random(`${seed}-${salt}-${period}`, i);
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      const s = t => t * t * (3 - 2 * t);
      const at = (a, b) => g[(((b % period) + period) % period) * period + (((a % period) + period) % period)];
      return lerp(lerp(at(i, j), at(i + 1, j), s(u)), lerp(at(i, j + 1), at(i + 1, j + 1), s(u)), s(v));
    };
  };
  const fbm = (salt, base) => {
    const octs = [base, base * 2, base * 4, base * 8].map(p => lattice(p, salt));
    return (x, y) => octs.reduce((sum, f, o) => sum + f((x / N) * base * 2 ** o, (y / N) * base * 2 ** o) * 0.5 ** (o + 1), 0) / 0.9375;
  };
  const R = fbm('r', 4), G = fbm('g', 8), B = fbm('b', 4), A = lattice(128, 'a');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4;
    data[k] = Math.round(R(x, y) * 255);
    data[k + 1] = Math.round(G(x, y) * 255);
    data[k + 2] = Math.round(B(x, y) * 255);
    data[k + 3] = Math.round(A(x / 2, y / 2) * 255);
  }
  return data;
}

// ---------------------------------------------------------------- the compositor

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// light that comes through the glass, at a quarter of the size: colour x backlight, blocked by
// the lead; alpha holds how much lead and stone there is (for the matt edge of every piece)
const PASS_W = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D G, S, L; uniform vec2 px; uniform vec3 sky; uniform float Lk, enc;
vec4 one(vec2 q){ vec4 g = texture(G, q), s = texture(S, q); vec3 l = sky + texture(L, q).rgb * Lk; return vec4(g.rgb * l * (1. - s.a), s.a); }
void main(){
  vec4 c = (one(uv + px * vec2(-1., -1.)) + one(uv + px * vec2(1., -1.)) + one(uv + px * vec2(-1., 1.)) + one(uv + px * vec2(1., 1.))) * .25;
  o = vec4(c.rgb * enc, c.a);
}`;

const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 px;
void main(){ o = (texture(src, uv + px * vec2(-.5, -.5)) + texture(src, uv + px * vec2(.5, -.5)) + texture(src, uv + px * vec2(-.5, .5)) + texture(src, uv + px * vec2(.5, .5))) * .25; }`;

const BLUR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 dir;
void main(){
  float w[5] = float[](.2270270270, .1945945946, .1216216216, .0540540541, .0162162162);
  vec4 c = texture(src, uv) * w[0];
  for (int i = 1; i < 5; i++) c += (texture(src, uv + dir * float(i) * 1.4) + texture(src, uv - dir * float(i) * 1.4)) * w[i];
  o = c;
}`;

// shafts: march from each pixel towards the sun's vanishing point and gather the window's light
const SHAFT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D W; uniform vec2 vp, res; uniform float reach, thr;
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
void main(){
  vec2 p = uv * res, d = vp * res - p; float L = length(d); d /= max(L, 1e-3);
  float span = min(L, reach * res.y);
  float j = h2(p) / 36.;
  vec3 acc = vec3(0.);
  for (int i = 0; i < 36; i++) {
    float t = float(i) / 36. + j;
    vec2 q = (p + d * span * t) / res;
    float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
    // only the brighter glass throws a beam that shows in the air
    acc += max(texture(W, q).rgb - thr, 0.) * inside * (1. - t * .6);
  }
  // beams are streaked: dust and the window's own pattern
  float a = atan(d.y, d.x);
  float streak = .45 + 1.1 * vn(a * 140.) * vn(a * 37. + 4.);
  o = vec4(acc / 36. * streak, 1.);
}`;

// light around the glass, at a quarter of the size: bloom and shafts to add (o0.rgb), the matt
// along the lead (o0.a), the coloured spill that lights stone and lead (o1.rgb), the strength of
// the shafts for the dust (o1.a)
const AROUND = `#version 300 es
precision highp float; in vec2 uv;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
uniform sampler2D Wq, Wb, W8, W16, R, G;
uniform vec2 res; uniform vec3 cam; uniform vec4 floorP; uniform float floorOn, glassTop, bloom, shaft, spill, dec, eye;
void main(){
  vec4 b = texture(Wb, uv);
  vec3 q = texture(Wq, uv).rgb, w8 = texture(W8, uv).rgb, w16 = texture(W16, uv).rgb;
  // beams show in the air in front of the room, hardly over the glass they come from
  vec3 sh = texture(R, uv).rgb * (1. - .82 * texture(G, uv).a);
  vec2 px = vec2(uv.x, 1. - uv.y) * res;
  float yb = (floorP.x - cam.y) * cam.z + res.y * .5;
  if (floorOn > .5 && px.y > yb) {
    float F = cam.z * floorP.y, hy = (eye - cam.y) * cam.z + res.y * .5;
    float dz = F * (floorP.x - eye) / max(px.y - hy, 1.);
    float wy = floorP.x - floorP.w * (floorP.y - dz);
    sh *= smoothstep(glassTop - 40., glassTop + 80., wy);
  }
  vec3 bl = (q * .14 + b.rgb * .26 + w8 * .4 + w16 * .5) * bloom;
  o0 = vec4((bl + sh * shaft) * dec, b.a);
  o1 = vec4((w16 * 1.2 + w8 * .55) * spill * dec, dot(sh * dec, vec3(.3, .55, .15)) * shaft);
}`;

const MAIN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D G, S, L, P, A1, A2, Wq, W8, N;
uniform vec2 res; uniform vec3 cam;
uniform vec3 sky, amb, hazeCol; uniform float Lk, dec, haze, spill, dust, expo, sat, contrast, vign, fade, time, texK;
uniform vec4 floorP; uniform float floorOn, patchK, eye; uniform vec3 floorTint;
uniform vec3 grade;
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// the sheet: long streaks of hand-blown glass, thickness clouds, seed bubbles
float glassTex(vec2 w, out float cl){
  vec2 r = vec2(w.x * .96 + w.y * .28, w.y * .96 - w.x * .28);
  // Fold a ribbon of denser glass into the gather. Long streaks bend with
  // the fold and concentrate a narrow caustic along its shoulder.
  vec2 bend = texture(N, r / 580.).gb - .5;
  r.y += 52. * bend.x + 19. * bend.y;
  vec4 a = texture(N, vec2(r.x / 760., r.y / 30.));
  vec4 b = texture(N, w / 400.);
  cl = b.r;
  float cord = texture(N, r / vec2(335., 98.)).g;
  float t = 1. + (a.g - .5) * .47 + (a.a - .5) * .11 + (b.r - .5) * .63;
  t += .27 * smoothstep(.56, .8, cord) - .16 * smoothstep(.5, .76, 1. - cord);
  vec2 cc = floor(w / 18.), f = w - cc * 18.;
  float hb = h2(cc);
  if (hb > .8) {
    vec2 bp = vec2(h2(cc + 3.1), h2(cc + 7.7)) * 13. + 2.5; float br = .7 + 1.6 * h2(cc + 1.3);
    // The gather stretches trapped air into a lens, with a bright lip on
    // the opposite side to its shadow. Ease the lip out at low resolution.
    vec2 d = (f - bp) / br;
    d = vec2(.89 * d.x + .26 * d.y, 1.12 * d.y - .33 * d.x);
    float q = length(d), vis = smoothstep(.6, 2.2, cam.z * br);
    float lip = smoothstep(.38, .77, q) * (1. - smoothstep(.77, 1.06, q));
    t *= 1. + vis * (.21 * (1. - smoothstep(.2, .78, q)) + lip * (.55 * d.y - .18));
  }
  return mix(1., t, texK);
}
float flag(vec2 f, out float tone){
  float row = floor(f.y / 120.); float off = h2(vec2(row, 3.7)) * 200.;
  float wd = 170. + 70. * h2(vec2(row, 9.1));
  float col = floor((f.x + off) / wd);
  vec2 id = vec2(col, row);
  float fx = fract((f.x + off) / wd) * wd, fy = fract(f.y / 120.) * 120.;
  float e = min(min(fx, wd - fx), min(fy, 120. - fy));
  vec4 n = texture(N, f / 260. + id * .37);
  tone = .72 + .36 * h2(id) + (n.r - .5) * .3;
  return smoothstep(1.5, 5., e + (n.a - .5) * 6.);
}
vec3 tone(vec3 h){
  vec3 pc = 1. - exp(-h);
  float m = max(max(h.r, h.g), h.b);
  vec3 hp = h * (1. - exp(-m)) / max(m, 1e-4);
  return mix(hp, pc, smoothstep(2.2, 5., m) * .7);
}
void main(){
  vec2 px = vec2(uv.x, 1. - uv.y) * res;
  vec2 w = cam.xy + (px - res * .5) / cam.z;
  vec4 g = texture(G, uv), s = texture(S, uv), a1 = texture(A1, uv), a2 = texture(A2, uv);
  vec3 pl = texture(P, uv).rgb * 3.;
  vec3 c = vec3(.012, .01, .009);
  // the floor, seen from eye height in front of the wall, with the window thrown onto it
  float yb = (floorP.x - cam.y) * cam.z + res.y * .5;
  if (floorOn > .5 && px.y > yb + .5) {
    float F = cam.z * floorP.y, hy = (eye - cam.y) * cam.z + res.y * .5;
    float dz = F * (floorP.x - eye) / max(px.y - hy, 1.);
    float fz = floorP.y - dz;
    float fx = cam.x + (px.x - res.x * .5) * dz / F;
    float tn; float m = flag(vec2(fx, fz * 1.15), tn);
    vec3 alb = floorTint * tn * mix(.42, 1., m);
    vec2 wp = vec2(fx - floorP.z * fz, floorP.x - floorP.w * fz);
    vec2 sp = (wp - cam.xy) * cam.z + res * .5;
    vec2 su = vec2(sp.x / res.x, 1. - sp.y / res.y);
    float inside = step(0., su.x) * step(su.x, 1.) * step(0., su.y) * step(su.y, 1.);
    // Close to the jambs the pattern of the cames is sharp. The coloured
    // patch softens with distance and loses contrast in the mortar joints.
    float spread = .23 + .74 * smoothstep(0., 760., fz);
    vec3 pj = mix(texture(Wq, su).rgb, texture(W8, su).rgb, spread) * dec * inside;
    float luma = dot(pj, vec3(.3, .55, .15));
    pj = mix(vec3(luma), pj, .63 + .29 * m) * (1. + .45 * m);
    float near = 1. - smoothstep(0., floorP.y * .9, fz);
    c = alb * (amb * (.55 + .45 * near) + a2.rgb * .3 * near + pj * patchK + pl);
  }
  // glass
  if (g.a > 0.) {
    vec3 T = g.rgb / g.a;
    vec3 Lt = sky + texture(L, uv).rgb * Lk;
    float cl; float tx = glassTex(w, cl);
    // A lead flange shades the edge of each pane. The thicker interior
    // absorbs complementary colours most strongly.
    vec2 radius = vec2(clamp(cam.z * 3.6, 1., 5.)) / res;
    float flange = max(max(texture(S, uv + vec2(radius.x, 0.)).a, texture(S, uv - vec2(radius.x, 0.)).a),
                       max(texture(S, uv + vec2(0., radius.y)).a, texture(S, uv - vec2(0., radius.y)).a));
    float thickness = 1. + texK * (.37 * (.5 - cl) + .09 * flange);
    vec3 gc = pow(max(T, vec3(.0001)), vec3(thickness)) * Lt * tx * (1. - .32 * flange);
    float lum = dot(gc, vec3(.3, .55, .15)); gc = max(mix(vec3(lum), gc, 1. + (1. - tx) * .9), 0.);
    gc *= 1. - .5 * smoothstep(.04, .55, a1.a);
    vec3 hz = hazeCol * haze * (.45 + cl) * (amb + sky * .2);
    c = mix(c, gc + hz, g.a);
  }
  // stone, lead and iron: lit by the room and by the coloured spill of the lit glass
  if (s.a > 0.) {
    vec3 A = s.rgb / s.a;
    vec4 n = texture(N, w / 260.), n2 = texture(N, w / 23.);
    float grain = (.8 + .4 * n.r) * (.86 + .28 * n.b) * (.9 + .2 * n2.a);
    // A convex edge to the lead: a thin reflection facing into the light,
    // a darker bevel on the opposite side. Stone away from glass stays matt.
    vec2 bevel = vec2(.75, -1.) * clamp(cam.z * 1.9, .8, 3.5) / res;
    vec3 bright = texture(G, uv - bevel).rgb * (1. - texture(S, uv - bevel).a);
    float shadow = texture(G, uv + bevel).a * (1. - texture(S, uv + bevel).a);
    vec3 rim = bright * (.09 + .14 * n2.a) * (sky + a2.rgb);
    vec3 metal = A * grain * (amb + a2.rgb + pl) * (1. - .29 * shadow) + rim;
    c = mix(c, metal, s.a);
  }
  // bloom and shafts, and the dust that drifts in the shafts
  c += a1.rgb;
  if (dust > 0. && a2.a > .002) {
    vec2 cell = floor(px / 26.); vec2 f = px - cell * 26.;
    float hd = h2(cell + 17.);
    if (hd > .55) {
      vec2 at = vec2(h2(cell + 1.7), h2(cell + 5.3)) * 14. + 6. + vec2(sin(time * (.25 + hd * .3) + hd * 40.), cos(time * (.2 + hd * .25) + hd * 13.)) * 4.;
      float r = .7 + 1.3 * h2(cell + 9.1);
      float k = 1. - smoothstep(r - .4, r + .8, length(f - at));
      float tw = .55 + .45 * sin(time * (1.3 + hd) + hd * 30.);
      c += k * tw * dust * a2.a * 2.4 * (.6 + hd);
    }
  }
  c *= expo;
  c = tone(c);
  float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, sat);
  c = mix(c, c * c * (3. - 2. * c), contrast);
  c *= grade;
  vec2 d = uv - .5; c *= 1. - vign * smoothstep(.15, .9, dot(d * vec2(res.x / res.y, 1.), d * vec2(res.x / res.y, 1.)) * 1.3);
  c *= 1. - fade;
  c += (h2(px * .731 + 3.1) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

function compositor(canvas, W, H, noise) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return null;
  const half = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`glass: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const prog = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`glass: ${gl.getProgramInfoLog(p)}`);
    const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); U[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, U };
  };
  const P = { w: prog(PASS_W), down: prog(DOWN), blur: prog(BLUR), shaft: prog(SHAFT), around: prog(AROUND), main: prog(MAIN) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const params = (wrap = gl.CLAMP_TO_EDGE) => {
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); params(); return t; };
  const fbo = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    params();
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const T = { G: tex(), S: tex(), L: tex(), P: tex() };
  const tN = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tN);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  params(gl.REPEAT);
  const q = (k) => [Math.max(1, Math.round(W / k)), Math.max(1, Math.round(H / k))];
  const Wq = fbo(...q(4)), Wq2 = fbo(...q(4)), Wb = fbo(...q(4));
  const W8 = fbo(...q(8)), W8b = fbo(...q(8)), W16 = fbo(...q(16)), W16b = fbo(...q(16)), R = fbo(...q(4));
  // the light around the glass: two targets written by one pass
  const A = (() => {
    const [w, h] = q(4), mk = () => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      params(); return t;
    };
    const t1 = mk(), t2 = mk(), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t1, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t2, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { t1, t2, f, w, h };
  })();
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const up = (t, c, premul) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };
  const pass = target => {
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const enc = half ? 1 : 0.25;
  const blur2 = (a, b) => {
    const { p, U } = P.blur; gl.useProgram(p); gl.uniform1i(U.src, 0);
    bind(0, a.t); gl.uniform2f(U.dir, 1 / a.w, 0); pass(b);
    bind(0, b.t); gl.uniform2f(U.dir, 0, 1 / a.h); pass(a);
  };
  const down = (a, b) => {
    const { p, U } = P.down; gl.useProgram(p); gl.uniform1i(U.src, 0); bind(0, a.t);
    gl.uniform2f(U.px, 1 / a.w, 1 / a.h); pass(b);
  };
  return (layers, o) => {
    up(T.G, layers.G, true); up(T.S, layers.S, true); up(T.L, layers.L, false); up(T.P, layers.P, false);
    // light through the glass, a quarter size, then blurred twice more
    let { p, U } = P.w; gl.useProgram(p);
    bind(0, T.G); bind(1, T.S); bind(2, T.L);
    gl.uniform1i(U.G, 0); gl.uniform1i(U.S, 1); gl.uniform1i(U.L, 2);
    gl.uniform2f(U.px, 1 / W, 1 / H); gl.uniform3fv(U.sky, o.sky); gl.uniform1f(U.Lk, o.Lk); gl.uniform1f(U.enc, enc);
    pass(Wq);
    // Wb: Wq blurred a little (soft edges, the matt along the lead); W8, W16: wide spill
    ({ p, U } = P.down); gl.useProgram(p); gl.uniform1i(U.src, 0); bind(0, Wq.t); gl.uniform2f(U.px, 0, 0); pass(Wb);
    blur2(Wb, Wq2);
    down(Wb, W8); blur2(W8, W8b); blur2(W8, W8b);
    down(W8, W16); blur2(W16, W16b); blur2(W16, W16b);
    // shafts
    ({ p, U } = P.shaft); gl.useProgram(p); bind(0, Wb.t); gl.uniform1i(U.W, 0);
    gl.uniform2f(U.vp, o.vp[0], o.vp[1]); gl.uniform2f(U.res, Wq.w, Wq.h); gl.uniform1f(U.reach, o.reach); gl.uniform1f(U.thr, o.thr * enc);
    pass(R);
    // bloom, shafts, spill: one pass into two targets
    ({ p, U } = P.around); gl.useProgram(p);
    [Wq.t, Wb.t, W8.t, W16.t, R.t, T.G].forEach((t, i) => bind(i, t));
    ['Wq', 'Wb', 'W8', 'W16', 'R', 'G'].forEach((n, i) => gl.uniform1i(U[n], i));
    gl.uniform2f(U.res, W, H); gl.uniform3fv(U.cam, o.cam); gl.uniform4fv(U.floorP, o.floorP);
    for (const k of ['floorOn', 'glassTop', 'bloom', 'shaft', 'spill', 'eye']) gl.uniform1f(U[k], o[k]);
    gl.uniform1f(U.dec, 1 / enc);
    pass(A);
    // the picture
    ({ p, U } = P.main); gl.useProgram(p);
    [T.G, T.S, T.L, T.P, A.t1, A.t2, Wq.t, W8.t, tN].forEach((t, i) => bind(i, t));
    ['G', 'S', 'L', 'P', 'A1', 'A2', 'Wq', 'W8', 'N'].forEach((n, i) => gl.uniform1i(U[n], i));
    gl.uniform2f(U.res, W, H); gl.uniform3fv(U.cam, o.cam);
    for (const k of ['sky', 'amb', 'hazeCol', 'floorTint', 'grade']) gl.uniform3fv(U[k], o[k]);
    for (const k of ['Lk', 'haze', 'dust', 'expo', 'sat', 'contrast', 'vign', 'fade', 'time', 'texK', 'floorOn', 'patchK', 'eye']) {
      if (!Number.isFinite(o[k])) throw new Error(`glass: ${k} is not a number`);
      gl.uniform1f(U[k], o[k]);
    }
    gl.uniform1f(U.dec, 1 / enc);
    gl.uniform4fv(U.floorP, o.floorP);
    pass(null);
    // Software GL can still be drawing when the frame is captured: reading a pixel waits for it.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
  };
}

// ---------------------------------------------------------------- the hall

/**
 * Sets up the hall for one scene; call once (in `once()`). Returns H:
 *   H.u (1 vmin in px), H.F ({wide, tall, square}), H.W, H.H
 *   H.G, H.S, H.L       the 2D contexts of the glass, surface and backlight layers
 *   H.begin(cam, hour)  clears the layers and sets the camera {x, y, z} (world point at the
 *                       frame centre, pixels per world unit); hour sets the light (hourLight)
 *   H.piece(path, colour, opts), H.lead(path, w), H.leadLine(pts, w), H.solder(x, y, r),
 *   H.surf(path, fill)  glass pieces, came, and opaque stone or iron
 *   H.trace(pts, w, opts), H.wash(path, a), H.scrape(pts, w, colour)   grisaille paint
 *   H.glow(path, I, opts), H.band(opts), H.lamp(x, y, r, I, rgb), H.all(I)   backlight
 *   H.end(time, opts)   lights the frame (see the options of end below)
 */
export function hall(canvas, { width: W, height: Hh, seed = 'glass' } = {}) {
  canvas.width = W; canvas.height = Hh;
  const u = Math.min(W, Hh) / 100;
  const aspect = W / Hh;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const layer = (w, h, alpha = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    return c.getContext('2d', { alpha, willReadFrequently: false });
  };
  const G = layer(W, Hh), S = layer(W, Hh);
  const LW = Math.round(W / 2), LH = Math.round(Hh / 2);
  const L = layer(LW, LH, false), P = layer(LW, LH, false);
  const draw = compositor(canvas, W, Hh, noiseTexture(seed));
  if (!draw) reportMissing('The stained-glass style lights its windows through WebGL2, which this browser does not offer.');
  const H = {
    W, H: Hh, u, F, G, S, L, P, seed,
    cam: { x: 0, y: 0, z: 1 },
    light: hourLight(12),
    id: 0,
  };
  /** World → screen pixels. */
  H.toScreen = (x, y) => [(x - H.cam.x) * H.cam.z + W / 2, (y - H.cam.y) * H.cam.z + Hh / 2];
  /** Screen pixels → world. */
  H.toWorld = (sx, sy) => [(sx - W / 2) / H.cam.z + H.cam.x, (sy - Hh / 2) / H.cam.z + H.cam.y];
  /** The world rectangle on screen: {x0, y0, x1, y1}. */
  H.view = () => {
    const [x0, y0] = H.toWorld(0, 0), [x1, y1] = H.toWorld(W, Hh);
    return { x0, y0, x1, y1 };
  };
  const setCam = () => {
    const { x, y, z } = H.cam;
    const m = [z, 0, 0, z, W / 2 - x * z, Hh / 2 - y * z];
    G.setTransform(...m); S.setTransform(...m);
    L.setTransform(m[0] / 2, 0, 0, m[3] / 2, m[4] / 2, m[5] / 2);
    P.setTransform(m[0] / 2, 0, 0, m[3] / 2, m[4] / 2, m[5] / 2);
  };

  H.begin = (cam, hour = 12) => {
    H.cam = { x: cam.x, y: cam.y, z: cam.z };
    H.light = typeof hour === 'number' ? hourLight(hour) : hour;
    H.id = 0;
    for (const c of [G, S]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.clearRect(0, 0, W, Hh); }
    for (const c of [L, P]) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
      c.fillStyle = '#000'; c.fillRect(0, 0, LW, LH);
      c.globalCompositeOperation = 'lighter';
    }
    setCam();
  };
  /** Runs `fn` with the camera's transform composed with a local one (a moving group of pieces). */
  H.group = (m, fn) => {
    for (const c of [G, S, L, P]) { c.save(); c.translate(m.x || 0, m.y || 0); if (m.a) c.rotate(m.a); if (m.s) c.scale(m.s, m.s); if (m.sx) c.scale(m.sx, 1); }
    try { fn(); } finally { for (const c of [G, S, L, P]) c.restore(); }
  };
  /** Runs `fn` with the glass and surface layers clipped to a path (pieces cut to a field). */
  H.clip = (path, fn) => {
    G.save(); S.save(); G.clip(path); S.clip(path);
    try { fn(); } finally { G.restore(); S.restore(); }
  };

  // ------------------------------------------------ glass, lead, stone

  /**
   * One cut piece of glass: filled with its colour (varied like a real sheet), painted, leaded.
   * Options: id (stable variation; default the order of drawing), vary (0.1), lead (came width
   * in world units, 6; 0 = none), erase (true: hides the leads of pieces it covers), paint
   * (a function of the glass context, drawn clipped to the piece), alpha (1).
   */
  H.piece = (path, color, o = {}) => {
    const id = o.id ?? `${H.seed}-${H.id++}`;
    G.globalAlpha = o.alpha ?? 1;
    G.fillStyle = o.flat ? color : vary(color, id, o.vary ?? 0.1);
    G.fill(path);
    G.globalAlpha = 1;
    if (o.paint) { G.save(); G.clip(path); o.paint(G, color); G.restore(); }
    if (o.erase !== false) { S.save(); S.globalCompositeOperation = 'destination-out'; S.fillStyle = '#000'; S.fill(path); S.restore(); }
    if (o.lead !== 0) H.lead(path, o.lead ?? 6);
  };
  /** Lead came along a path: near black, with the faint grey of its flange. */
  H.lead = (path, w = 6) => {
    S.lineJoin = 'round'; S.lineCap = 'round';
    S.strokeStyle = ROOM.lead; S.lineWidth = w; S.stroke(path);
    if (w * H.cam.z >= 3) { S.strokeStyle = 'rgba(122,128,138,.28)'; S.lineWidth = w * 0.24; S.stroke(path); }
  };
  /** Lead along points (a Catmull-Rom line). */
  H.leadLine = (pts, w = 6, closed = false) => H.lead(smooth(pts, closed), w);
  /** A solder blob where cames meet. */
  H.solder = (x, y, r = 4.5) => {
    S.fillStyle = '#25272b'; S.beginPath(); S.ellipse(x, y, r * 1.15, r, 0.4, 0, Math.PI * 2); S.fill();
    S.fillStyle = 'rgba(150,158,168,.3)'; S.beginPath(); S.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2); S.fill();
  };
  /** Opaque stone, iron or wood: a filled path on the surface layer, lit by the room. */
  H.surf = (path, fill) => { S.fillStyle = fill; S.fill(path); };
  /** A straight iron saddle bar across the window. */
  H.bar = (x0, y, x1, w = 7) => {
    S.fillStyle = '#1d1e21'; S.fillRect(x0, y - w / 2, x1 - x0, w);
    S.fillStyle = 'rgba(160,160,165,.22)'; S.fillRect(x0, y - w / 2, x1 - x0, w * 0.22);
  };

  // ------------------------------------------------ grisaille paint (on the glass)

  /**
   * A tapered trace line: the painter's brush stroke, swelling in the middle. pts in world
   * units; w the full width. Options: w0, w1 (end widths as a fraction), color, alpha, per.
   */
  H.trace = (pts, w, { w0 = 0.25, w1 = 0.25, color = ROOM.paint, alpha = 0.9, per = 8, ctx = G } = {}) => {
    const s = sampleCurve(pts, per), n = s.length;
    if (n < 2) return;
    const Lp = [], Rp = [];
    for (let i = 0; i < n; i++) {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const t = i / (n - 1);
      const prof = t < 0.5 ? w0 + (1 - w0) * Math.sin(t * Math.PI) : w1 + (1 - w1) * Math.sin(t * Math.PI);
      const hw = w * prof * 0.5;
      Lp.push([s[i][0] - dy * hw, s[i][1] + dx * hw]); Rp.push([s[i][0] + dy * hw, s[i][1] - dx * hw]);
    }
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
    for (const q of Lp) ctx.lineTo(q[0], q[1]);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  };
  /** A wash of matting over a path (soft shade on the glass), alpha 0–1. */
  H.wash = (path, alpha = 0.3, color = ROOM.paint) => { G.globalAlpha = alpha; G.fillStyle = color; G.fill(path); G.globalAlpha = 1; };
  /**
   * A graded matt across a piece: dark at (x0, y0), clear at (x1, y1). Modelling for folds,
   * faces and round things.
   */
  H.shade = (path, x0, y0, x1, y1, alpha = 0.45, color = ROOM.paint) => {
    const gr = G.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgba(color, alpha)); gr.addColorStop(0.6, rgba(color, alpha * 0.3)); gr.addColorStop(1, rgba(color, 0));
    G.fillStyle = gr; G.fill(path);
  };
  /** A scraped highlight: a line of clear glass taken out of the matt (the piece's own colour). */
  H.scrape = (pts, w, color, alpha = 0.85) => H.trace(pts, w, { color, alpha, w0: 0.1, w1: 0.1 });
  /** A painted dot (eyes, pearls, rivets). */
  H.dot = (x, y, r, color = ROOM.paint, alpha = 0.9) => { G.globalAlpha = alpha; G.fillStyle = color; G.beginPath(); G.arc(x, y, r, 0, Math.PI * 2); G.fill(); G.globalAlpha = 1; };

  // ------------------------------------------------ backlight

  /** Daylight behind a path: I 0–1 (1 = full sun), rgb (default the hour's sun), blur (world units). */
  H.glow = (path, I = 1, { rgb = H.light.sun, blur = 0, k = H.light.sunI / 3 } = {}) => {
    if (I <= 0) return;
    L.fillStyle = lightCss(rgb, I * k);
    if (blur > 0) L.filter = `blur(${Math.max(0.5, blur * H.cam.z * 0.5)}px)`;
    L.fill(path);
    L.filter = 'none';
  };
  /** Light over the whole layer (every pane at once). */
  H.all = (I = 1, { rgb = H.light.sun, k = H.light.sunI / 3 } = {}) => {
    if (I <= 0) return;
    L.save(); L.setTransform(1, 0, 0, 1, 0, 0); L.fillStyle = lightCss(rgb, I * k); L.fillRect(0, 0, LW, LH); L.restore();
  };
  /**
   * The band of sunlight that crosses the window as the hour turns: centred on world x `at`,
   * `width` wide, edges `soft`, leaning by `lean` (x per unit of y), between y0 and y1.
   */
  H.band = ({ at, width, soft = 60, lean = 0.18, y0 = -5000, y1 = 5000, I = 1, rgb = H.light.sun, k = H.light.sunI / 3 }) => {
    if (I <= 0) return;
    const half = width / 2;
    const gr = L.createLinearGradient(at - half - soft, 0, at + half + soft, 0);
    const c = lightCss(rgb, I * k);
    const e = soft / (width + 2 * soft);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(e, c); gr.addColorStop(1 - e, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
    L.save(); L.transform(1, 0, -lean, 1, lean * (y0 + y1) / 2, 0);
    L.fillStyle = gr; L.fillRect(at - half - soft, y0, width + 2 * soft, y1 - y0);
    L.restore();
  };
  /** A lamp or candle behind the glass: a warm pool of light. */
  H.lamp = (x, y, r, I = 1, rgb = [1, 0.62, 0.28]) => {
    const gr = L.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, lightCss(rgb, I)); gr.addColorStop(0.35, lightCss(rgb, I * 0.55)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = gr; L.beginPath(); L.arc(x, y, r, 0, Math.PI * 2); L.fill();
  };

  /**
   * Light that falls on the stone (and the floor): a raking sweep, a lamp's pool on the wall, a
   * coloured patch thrown by another window. I 0–1, rgb, blur in world units.
   */
  H.shine = (path, I = 1, { rgb = H.light.sun, blur = 30, k = H.light.sunI / 3 } = {}) => {
    if (I <= 0) return;
    P.fillStyle = lightCss(rgb, I * k);
    if (blur > 0) P.filter = `blur(${Math.max(0.5, blur * H.cam.z * 0.5)}px)`;
    P.fill(path);
    P.filter = 'none';
  };
  /** A soft pool of light on the stone around a point. */
  H.pool = (x, y, r, I = 1, rgb = [1, 0.62, 0.28]) => {
    const gr = P.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, lightCss(rgb, I)); gr.addColorStop(0.4, lightCss(rgb, I * 0.45)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    P.fillStyle = gr; P.beginPath(); P.arc(x, y, r, 0, Math.PI * 2); P.fill();
  };

  // ------------------------------------------------ the frame

  /**
   * Lights the frame. Options:
   *   exposure (1), bloom (0.45), haze (unlit glass's milky skin, 0.5), spill (stone lit by the
   *   glass, 1.3), texture (the sheet's streaks and seeds, 1), sat (1.06), contrast (0.12),
   *   vignette (0.35), fade (0 → black at 1), grade ([r, g, b] multiplier)
   *   floor: {y: world y where wall meets floor, depth: camera distance in world units,
   *          top: world y of the window's top, eye: world y of the eye (the horizon; default
   *          the camera's centre: lower it towards the floor to see more of the floor)} turns on
   *          the floor with the window thrown onto it
   *   patch (strength of that patch, 1), shafts (0.6), threshold (how bright glass must be to
   *   throw a beam that shows in the air, 0.3), dust (0.6), reach (shaft length in frame
   *   heights, 0.9), sky (override the hour's sky light through the glass, [r, g, b]),
   *   rise and side (override the sun's height and side for the patch and the shafts)
   */
  H.end = (time, o = {}) => {
    const lt = H.light;
    const fl = o.floor;
    const rise = o.rise ?? lt.rise, side = o.side ?? lt.side;
    const ax = side * 0.55, by = rise;
    const vp = [0.5 - (H.cam.z * (fl ? fl.depth : 2000) * ax) / W, 0.5 + (H.cam.z * (fl ? fl.depth : 2000) * by) / Hh];
    draw({ G: G.canvas, S: S.canvas, L: L.canvas, P: P.canvas }, {
      cam: [H.cam.x, H.cam.y, H.cam.z],
      sky: o.sky ?? lt.sky, amb: o.amb ?? lt.amb, Lk: 3,
      hazeCol: [0.55, 0.58, 0.63], haze: o.haze ?? 0.5,
      spill: o.spill ?? 1.3, bloom: o.bloom ?? 0.45, shaft: o.shafts ?? 0.6, dust: o.dust ?? 0.6,
      expo: o.exposure ?? 1, sat: o.sat ?? 1.06, contrast: o.contrast ?? 0.12, vign: o.vignette ?? 0.35,
      fade: o.fade ?? 0, time, texK: o.texture ?? 1,
      floorOn: fl ? 1 : 0, floorP: fl ? [fl.y, fl.depth, ax, by] : [1e6, 1, 0, 1], patchK: o.patch ?? 1,
      eye: fl && Number.isFinite(fl.eye) ? fl.eye : H.cam.y,
      glassTop: fl ? fl.top : 0, floorTint: o.floorTint ?? [0.62, 0.57, 0.5],
      grade: o.grade ?? [1, 1, 1], vp, reach: o.reach ?? 0.9, thr: o.threshold ?? 0.3,
    });
  };
  return H;
}

// ---------------------------------------------------------------- letters

/** Splits text with *accents* into words: [{w, em}]. */
export function words(text) {
  const out = [];
  String(text).split(/(\*[^*]+\*)/).forEach(part => {
    const em = part.startsWith('*') && part.endsWith('*') && part.length > 2;
    let body = em ? part.slice(1, -1) : part;
    // punctuation right after an accent belongs to that word (drawn in the plain colour)
    const lead = !em && out.length && /^[^\s\p{L}\p{N}*]+/u.exec(body);
    if (lead) { const last = out[out.length - 1]; last.tail = (last.tail || '') + lead[0]; body = body.slice(lead[0].length); }
    body.split(/\s+/).filter(Boolean).forEach(w => out.push({ w, em }));
  });
  return out;
}
/** A word as set: its letters and any punctuation that follows an accent. */
const full = w => w.w + (w.tail || '');
const plainText = text => String(text).replace(/\*/g, '');

/**
 * Sets text in world units: wraps it into lines no wider than `width`, shrinking from `size`
 * down to `min` until it fits `lines` lines. Returns {lines: [{words, x, y, w}], size, gap, font,
 * width, height, x, y, align}: x, y is the top of the first line's capitals at the anchor (left,
 * centre or right edge by `align`). Options: font (the family, default the film's), weight,
 * track (letter spacing in em), caps (upper-case the text), gap (line pitch in sizes).
 */
export function setText(ctx, text, { x = 0, y = 0, size, min = size * 0.6, width = 1e9, lines = 3, weight = 700, align = 'center', track = 0.04, caps = false, gap = 1.18, family = '"Cinzel", serif' } = {}) {
  const fam = fontFamily(family);
  const ws = words(caps ? String(text).toUpperCase() : text);
  let s = size, out = null;
  for (; s >= min - 1e-6; s -= size * 0.04) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `${weight} ${s}px ${fam}`;
    ctx.letterSpacing = `${track * s}px`;
    const space = ctx.measureText(' ').width;
    const rows = [[]]; let lw = 0;
    for (const w of ws) {
      const ww = ctx.measureText(full(w)).width;
      const row = rows[rows.length - 1];
      if (row.length && lw + space + ww > width) { rows.push([w]); lw = ww; }
      else { row.push(w); lw += (row.length > 1 ? space : 0) + ww; }
    }
    // a last line of one word: take one more from the line above when it keeps two
    const last = rows[rows.length - 1], prev = rows[rows.length - 2];
    if (rows.length > 1 && last.length === 1 && prev.length > 2) {
      const moved = [prev[prev.length - 1], ...last];
      const mw = ctx.measureText(moved.map(full).join(' ')).width;
      if (mw <= width) { prev.pop(); rows[rows.length - 1] = moved; }
    }
    const m = ctx.measureText('HÄg');
    const cap = ctx.measureText('H').actualBoundingBoxAscent;
    const res = rows.map((row, i) => {
      const w = ctx.measureText(row.map(full).join(' ')).width - track * s;
      return { words: row, w, y: y + i * s * gap };
    });
    ctx.restore();
    out = { lines: res, size: s, gap, cap, asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent, weight, track, family: fam, align, x, y, space };
    if (rows.length <= lines && res.every(r => r.w <= width + 0.5)) break;
  }
  out.width = Math.max(...out.lines.map(l => l.w));
  out.height = (out.lines.length - 1) * out.size * out.gap + out.cap;
  out.lines.forEach(l => { l.x = align === 'left' ? x : align === 'right' ? x - l.w : x - l.w / 2; });
  return out;
}

/**
 * Draws set text into a context, word by word: fill(word) decides each word's colour (null: not
 * filled), stroke(word) its outline; each(word, x, baseline, width, last) is called after a word.
 */
export function drawText(ctx, T, { fill = () => '#000', stroke = null, lineWidth = 0, reveal = 1, dx = 0, dy = 0, each = null } = {}) {
  ctx.save();
  ctx.font = `${T.weight} ${T.size}px ${T.family}`;
  ctx.letterSpacing = `${T.track * T.size}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const total = T.lines.reduce((n, l) => n + l.words.length, 0);
  let k = 0;
  for (const l of T.lines) {
    let x = l.x + dx;
    for (const w of l.words) {
      const ww = ctx.measureText(full(w)).width, wl = ctx.measureText(w.w).width;
      if (k / total < reveal) {
        const base = l.y + T.cap + dy;
        const plain = w.tail ? { ...w, em: false } : null;
        if (stroke) {
          ctx.lineJoin = 'round'; ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke(w); ctx.strokeText(w.w, x, base);
          if (plain) { ctx.strokeStyle = stroke(plain); ctx.strokeText(w.tail, x + wl, base); }
        }
        const f = fill && fill(w);
        if (f) { ctx.fillStyle = f; ctx.fillText(w.w, x, base); }
        const g = plain && fill && fill(plain);
        if (g) { ctx.fillStyle = g; ctx.fillText(w.tail, x + wl, base); }
        if (each) each(w, x, base, ww, w === l.words[l.words.length - 1]);
      }
      x += ww + T.space;
      k++;
    }
  }
  ctx.restore();
}

/**
 * Lays a transparent HTML element with the text prop over where the kit drew it, so Studio
 * finds the words: T from setText (world units), H the hall (its camera).
 */
export function proxy(el, H, T, text) {
  const shown = T.lines.map(l => l.words.map(full).join(' ')).join('\n');
  if (el.dataset.text !== shown) { el.textContent = shown; el.dataset.text = shown; }
  const z = H.cam.z;
  const [sx, sy] = H.toScreen(Math.min(...T.lines.map(l => l.x)), T.y + T.cap - T.asc);
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.style.fontSize = `${T.size * z}px`;
  el.style.fontWeight = T.weight;
  el.style.lineHeight = `${T.size * T.gap * z}px`;
  el.style.letterSpacing = `${T.track}em`;
  el.style.textAlign = T.align;
  el.style.width = `${T.width * z + 2}px`;
  void text;
}
export { plainText };
