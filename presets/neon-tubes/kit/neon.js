// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * neon-tubes night: the medium in code. A frame is a wall at night with signs of bent glass on
 * it, lit by the gas glowing inside the tubes.
 *
 * A scene draws into four canvases at the output size: `base` holds the surfaces as they would
 * look in daylight (bricks, boards, the unlit glass, people), `light` holds what gives light
 * (the gas columns of the tubes, lit windows, lamps) in linear light at half scale, `relief`
 * holds the height of the wall in red and how much the ground mirrors in blue, and `rain` holds
 * the streaks of falling rain. One WebGL2 pass (`end()`) then makes the night: the light is
 * blurred into a pyramid, the wide levels light the surfaces in the colour of the signs (and
 * catch on every brick edge that faces them), the narrow levels bloom round the tubes, the wet
 * ground mirrors the signs in rippled streaks, the rain lights up where it falls through the
 * glow, and a tone curve lets the cores of the tubes burn white while their edges keep the
 * colour of the gas. Film grain steps twelve times a second.
 *
 * Tubes are drawn by `tube()` (any path of points, with electrodes, clips and a painted-out
 * back) and `neonText()` (lettering bent from Tilt Neon, one tube per letter, each with its
 * own power so letters can ignite, flicker and fail one by one). Everything is a pure function
 * of time and arguments.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- gases

/**
 * The gases and coatings, as they look lit (`tube`, the column; `core`, its hottest middle) and
 * unlit (`glass`). Coated tubes (pink, gold, white, green, violet, orange) are milky when off;
 * clear tubes (red neon, blue argon) are tinted glass.
 */
export const GAS = {
  pink: { tube: '#ff2a8a', core: '#ffd0e8', glass: '#d8c4d0' },
  red: { tube: '#ff3418', core: '#ffd2c0', glass: '#b0645a' },
  orange: { tube: '#ff6410', core: '#ffdcbc', glass: '#d8bba6' },
  gold: { tube: '#ffb21a', core: '#fff0c0', glass: '#dcd2b6' },
  white: { tube: '#ffd8ae', core: '#fff6ea', glass: '#dddad4', k: 0.62 },
  green: { tube: '#24ff5e', core: '#d8ffe2', glass: '#a2c8a8' },
  cyan: { tube: '#12e6ff', core: '#dcfcff', glass: '#bdd6da' },
  blue: { tube: '#2c56ff', core: '#d0dcff', glass: '#8c98b8' },
  violet: { tube: '#9440ff', core: '#ecd8ff', glass: '#c2b4d8' },
};
const gasOf = g => (typeof g === 'string' ? GAS[g] || GAS.pink : g || GAS.pink);

const hexRgb = hex => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** A display colour as a linear-light CSS colour (the light canvas holds linear values). */
const LIN = new Map();
export function linear(hex) {
  let c = LIN.get(hex);
  if (!c) {
    const [r, g, b] = hexRgb(hex).map(v => Math.round(255 * (v / 255) ** 2.2));
    c = `rgb(${r},${g},${b})`;
    LIN.set(hex, c);
  }
  return c;
}
/** Mixes two hex colours (k of b into a). */
export function mixHex(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- time

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const prog = (time, at, dur) => clamp((time - at) / Math.max(1e-6, dur));
export const ease = {
  out: k => 1 - (1 - k) ** 3,
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
};
/** Stepped time: what jumps (flicker, sign frames, grain) changes `fps` times a second. */
export const step = (time, fps = 12) => Math.floor(time * fps + 1e-6);

/**
 * A tube switched on at `at`: dark before, then a seeded stutter of flashes on a 24/s step for
 * `dur` seconds, dim at first, then steady at 1. The same seed always stutters the same way.
 */
export function ignite(time, at, seed = 'ig', { dur = 0.5 } = {}) {
  if (time < at) return 0;
  const t = time - at;
  if (t >= dur) return 1;
  const k = step(t, 24), f = t / dur;
  const on = random(seed, k) < 0.3 + 0.7 * f;
  return on ? 0.45 + 0.55 * f * (0.7 + 0.3 * random(seed, k + 50)) : 0.04 * random(seed, k + 90);
}
/** A tube switched off at `at`: the gas goes out in a few frames, with one last flicker. */
export function douse(time, at, seed = 'off') {
  if (time < at) return 1;
  const t = time - at;
  if (t > 0.3) return 0;
  const k = step(t, 24);
  return (random(seed, k) < 0.5 ? 0.6 : 0.1) * (1 - t / 0.3);
}
/**
 * A tired tube: steady most of the time, but every few seconds (seeded) it stutters for a
 * moment. `rate` is the share of time spent stuttering (0.08 by default).
 */
export function buzz(time, seed = 'bz', { rate = 0.08, period = 3.2 } = {}) {
  const i = Math.floor(time / period), t = time - i * period;
  const start = random(seed, i) * period * (1 - rate * 2), len = period * rate * (0.5 + random(seed, i + 40));
  if (t < start || t > start + len) return 1;
  const k = step(t, 20);
  return random(seed, k + i * 31) < 0.45 ? 0.08 : 0.85;
}

// ---------------------------------------------------------------- paths

/** Points along a straight line from a to b, every `d` px. */
export function seg(a, b, d = 6) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d));
  const out = [];
  for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  return out;
}
/** Points along an arc (angles in radians, clockwise on screen from a0 to a1). */
export function arc(cx, cy, r, a0, a1, d = 5) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / d));
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}
/** Points along a quadratic or cubic Bézier (3 or 4 control points). */
export function bez(...P) {
  const n = 24, out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    if (P.length === 3) out.push([u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0], u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1]]);
    else out.push([u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0], u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1]]);
  }
  return out;
}
/** Joins point lists into one path (drops repeated joints). */
export function join(...parts) {
  const out = [];
  for (const p of parts) for (const q of p) { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.01) out.push(q); }
  return out;
}
/** A rounded rectangle as one closed path, starting at the middle of its bottom edge. */
export function rrect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const H = Math.PI / 2;
  return join(seg([x + w / 2, y + h], [x + r, y + h]), arc(x + r, y + h - r, r, H, 2 * H), seg([x, y + h - r], [x, y + r]), arc(x + r, y + r, r, 2 * H, 3 * H),
    seg([x + r, y], [x + w - r, y]), arc(x + w - r, y + r, r, 3 * H, 4 * H), seg([x + w, y + r], [x + w, y + h - r]), arc(x + w - r, y + h - r, r, 0, H), seg([x + w - r, y + h], [x + w / 2 + 0.01, y + h]));
}
/** Maps a path through a box: points in 0..1 (or any unit) scaled by s and moved to (x, y). */
export const place = (pts, x, y, s, sy = s) => pts.map(([px, py]) => [x + px * s, y + py * sy]);
/** Length of a path and the point and direction at a distance along it. */
export function measurePath(pts) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1];
  const at = s => {
    s = clamp(s, 0, total);
    let i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    const a = pts[i - 1], b = pts[i], k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [a[0] + dx * k, a[1] + dy * k, dx / d, dy / d];
  };
  const cut = (s0, s1) => {
    const out = [at(s0).slice(0, 2)];
    for (let i = 1; i < pts.length - 1; i++) if (L[i] > s0 && L[i] < s1) out.push(pts[i]);
    out.push(at(s1).slice(0, 2));
    return out;
  };
  return { total, at, cut };
}
function strokePts(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
}

// ---------------------------------------------------------------- the night

const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
// halves a level: four bilinear taps cover a 4 x 4 block of the finer level
const DOWN = HEAD + `uniform sampler2D src; uniform vec2 px; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv + vec2(-px.x, -px.y)).rgb + texture(src, uv + vec2(px.x, -px.y)).rgb
         + texture(src, uv + vec2(-px.x, px.y)).rgb + texture(src, uv + vec2(px.x, px.y)).rgb;
  o = vec4(c * .25, 1.);
}`;
// a 9-tap Gaussian along one axis, in five bilinear fetches
const BLUR = HEAD + `uniform sampler2D src; uniform vec2 dir; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv).rgb * .2270270;
  c += (texture(src, uv + dir * 1.3846154).rgb + texture(src, uv - dir * 1.3846154).rgb) * .3162162;
  c += (texture(src, uv + dir * 3.2307692).rgb + texture(src, uv - dir * 3.2307692).rgb) * .0702703;
  o = vec4(c, 1.);
}`;
const COMP = HEAD + `uniform sampler2D tBase, tLight, tRelief, tRain, L1, L2, L3, L4, L5, L6;
uniform vec2 res; uniform float t, expo, bloom, glow, spill, haze, bump, street, mirror, ripple, rainK, grain, vign, scale;
uniform vec3 amb;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), u.x), u.y); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 E(sampler2D s, vec2 uv) { return texture(s, uv).rgb * 2.; }
vec3 near(vec2 uv) { return E(L1, uv) * .5 + E(L2, uv) * .35 + E(L3, uv) * .15; }
vec3 mid(vec2 uv) { return E(L3, uv) * .4 + E(L4, uv) * .35 + E(L5, uv) * .25; }
vec3 far(vec2 uv) { return E(L4, uv) * .2 + E(L5, uv) * .35 + E(L6, uv) * .45; }
float lum(vec3 c) { return dot(c, vec3(.3, .55, .15)); }
// a surface point lit by the night and by the signs; its relief catches the light that falls across it
vec3 surface(vec2 uv) {
  vec3 alb = lin(texture(tBase, uv).rgb);
  vec3 L = far(uv) + mid(uv) * .5;
  vec2 e = 1. / res;
  float hx = texture(tRelief, uv + vec2(e.x, 0.)).r - texture(tRelief, uv - vec2(e.x, 0.)).r;
  float hy = texture(tRelief, uv + vec2(0., e.y)).r - texture(tRelief, uv - vec2(0., e.y)).r;
  vec2 d = 6. / res;
  vec2 gl = vec2(lum(E(L5, uv + vec2(d.x, 0.))) - lum(E(L5, uv - vec2(d.x, 0.))), lum(E(L5, uv + vec2(0., d.y))) - lum(E(L5, uv - vec2(0., d.y))));
  vec3 n = normalize(vec3(-hx * bump, -hy * bump, 1.));
  vec3 l = normalize(vec3(gl * 40., .55));
  float sh = clamp(dot(n, l) / l.z, 0., 1.6);
  float flt = 1. - clamp(length(vec2(hx, hy)) * 4., 0., 1.);
  // Wet mortar and bevels catch narrow highlights from the nearest sign.
  vec3 h = normalize(l + vec3(0., 0., 1.));
  float wet = (1. - flt) * pow(max(dot(n, h), 0.), 18.);
  return alb * (amb * (.75 + .25 * flt + .3 * (n.z - 1.)) + L * spill * sh)
       + L * (.027 + .36 * wet);
}
void main() {
  vec2 fc = gl_FragCoord.xy, uv = fc / res;
  vec3 col = surface(uv) + E(tLight, uv) + near(uv) * bloom + mid(uv) * glow + far(uv) * haze;
  // the wet ground mirrors what stands over it, broken up by ripples and drawn out in streaks
  float m = texture(tRelief, uv).b;
  if (m > .003 && uv.y < street) {
    float dy = street - uv.y;
    vec2 q = vec2(uv.x, street + dy * mirror);
    float w = (vn(vec2(fc.x * .035 / scale, fc.y * .22 / scale + t * 3.)) - .5) * ripple * (.4 + dy * 3.);
    // Broad waves displace the reflection vertically. The short ripples
    // ride their slope and stretch a separate strip of the sign on each crest.
    float crest = vn(vec2(fc.x * .012 / scale, fc.y * .086 / scale - t * 1.15)) - .5;
    float tilt = (crest + w) * ripple;
    q.x += w / res.x * 18. * scale;
    q.y += tilt * (4. + dy * 68.) * scale / res.y;
    vec3 r = vec3(0.);
    for (int i = 0; i < 5; i++) {
      float tap = float(i) - 2.;
      vec2 qi = q + vec2(tap * tilt * .9, tap * (4. + dy * 138.)) * scale / res;
      // Preserve a sharp central return inside the broader wet sheen.
      float weight = 1. - .32 * abs(tap);
      r += weight * (E(L2, qi) * .95 + near(qi) * .5 + mid(qi) * .4 + surface(qi) * .35);
    }
    float fres = .55 + .45 * clamp(1. - dy * 2.2, 0., 1.);
    col = mix(col, col * .4, m) + r * .325 * m * fres * (1. + .25 * crest);
  }
  // rain lights up where it falls through the glow
  float rn = texture(tRain, uv).r;
  col += rn * rainK * (amb * .5 + far(uv) * 2.8 + mid(uv) * 1.7 + near(uv) * .5);
  // Anamorphic horizontal cinema lens flare across hot neon gas tubes + warm 35mm halation.
  vec3 streak = (mid(uv + vec2(-.035, 0.)) + mid(uv + vec2(.035, 0.)) + far(uv + vec2(-.07, 0.)) * .6 + far(uv + vec2(.07, 0.)) * .6) * .16;
  col += streak * vec3(1.05, .86, .95) * glow + far(uv) * vec3(1.0, .28, .10) * haze * .28;
  // Troy Sobotka AgX highlight rolloff blended with exponential curve: cores burn hot white-gold while gas keeps vivid chroma!
  vec3 expC = 1. - exp(-col * expo);
  const mat3 ins = mat3(.842479,.042328,.042376, .078434,.878469,.078434, .079224,.079166,.879143);
  const mat3 outm = mat3(1.196879,-.052897,-.052972, -.098021,1.151903,-.098043, -.099030,-.098961,1.151074);
  vec3 x = max(ins * max(col * expo, 0.), vec3(1e-6));
  x = clamp((log2(x) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = x * x, x4 = x2 * x2;
  vec3 agxC = clamp(outm * (15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232), 0., 1.);
  vec2 v = uv - .5; v.x *= res.x / res.y;
  float vigK = 1. - (vign * 1.1) * smoothstep(.32, 1.15, length(v));
  col = mix(pow(clamp(expC * vigK, 0., 1.), vec3(1. / 2.2)), agxC * vigK, .65);
  col = clamp((col - .5) * 1.06 + .5, 0., 1.);
  float gr = h12(fc + vec2(floor(t * 12.) * 37.1, floor(t * 12.) * 11.7)) + h12(fc + vec2(floor(t * 12.) * 13.7, 7.3)) - 1.;
  col += gr * (grain * .75 * (1.2 - col) + .45 / 255.);
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

function lightPass(canvas, W, H) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('neon: WebGL2 is not available');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`neon: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const prog = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`neon: ${gl.getProgramInfoLog(p)}`);
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  const P = { down: prog(DOWN), blur: prog(BLUR), comp: prog(COMP) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const fbo = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const T = { base: tex(W, H), light: tex(W, H), relief: tex(W, H), rain: tex(W, H) };
  const levels = [2, 4, 8, 16, 32, 64].map(k => ({ a: fbo(Math.max(1, Math.ceil(W / k)), Math.max(1, Math.ceil(H / k))), b: fbo(Math.max(1, Math.ceil(W / k)), Math.max(1, Math.ceil(H / k))) }));
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = target => {
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const upload = (t, c) => { bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); };
  const sync = new Uint8Array(4);
  return (layers, o) => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    upload(T.base, layers.base); upload(T.light, layers.light); upload(T.relief, layers.relief); upload(T.rain, layers.rain);
    let src = { t: T.light, w: W, h: H };
    for (const lv of levels) {
      gl.useProgram(P.down.p); bind(0, src.t);
      gl.uniform1i(P.down.U.src, 0); gl.uniform2f(P.down.U.px, 1 / src.w, 1 / src.h); gl.uniform2f(P.down.U.dst, lv.a.w, lv.a.h);
      pass(lv.a);
      gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.src, 0); gl.uniform2f(P.blur.U.dst, lv.a.w, lv.a.h);
      bind(0, lv.a.t); gl.uniform2f(P.blur.U.dir, 1 / lv.a.w, 0); pass(lv.b);
      bind(0, lv.b.t); gl.uniform2f(P.blur.U.dir, 0, 1 / lv.a.h); pass(lv.a);
      src = lv.a;
    }
    const { p, U } = P.comp; gl.useProgram(p);
    bind(0, T.base); bind(1, T.light); bind(2, T.relief); bind(3, T.rain);
    levels.forEach((lv, i) => bind(4 + i, lv.a.t));
    ['tBase', 'tLight', 'tRelief', 'tRain', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6'].forEach((n, i) => gl.uniform1i(U[n], i));
    gl.uniform2f(U.res, W, H);
    for (const k of ['t', 'expo', 'bloom', 'glow', 'spill', 'haze', 'bump', 'street', 'mirror', 'ripple', 'rainK', 'grain', 'vign', 'scale']) {
      if (!Number.isFinite(o[k])) throw new Error(`neon: ${k} is not a number`);
      gl.uniform1f(U[k], o[k]);
    }
    gl.uniform3fv(U.amb, o.amb);
    pass(null);
    // drawn in software, the picture can still be on its way when the frame is captured:
    // reading one pixel back waits for it
  };
}

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  return { c, g };
}

/**
 * The night for one scene; call once (in `once()`). Returns N with W, H, u (1 vmin in px), F
 * (format: wide, tall, square), the four layers' 2D contexts (`base`, `light`, `relief`,
 * `rain`), begin(), end(time, opts) and box(x, y, w, h) for actors.
 */
export function night(canvas, { width: W, height: H, seed = 'night' } = {}) {
  canvas.width = W; canvas.height = H;
  const run = lightPass(canvas, W, H);
  const L = { base: canvas2d(W, H), light: canvas2d(W, H), relief: canvas2d(W, H), rain: canvas2d(W, H) };
  const aspect = W / H;
  const N = {
    W, H, seed, u: Math.min(W, H) / 100,
    F: { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 },
    base: L.base.g, light: L.light.g, relief: L.relief.g, rain: L.rain.g,
    canvases: L,
    begin({ ground = '#0b0a10' } = {}) {
      for (const k of ['base', 'light', 'relief', 'rain']) {
        const g = L[k].g;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
        g.fillStyle = k === 'base' ? ground : '#000';
        g.fillRect(0, 0, W, H);
      }
      L.light.g.globalCompositeOperation = 'lighter';
      L.rain.g.globalCompositeOperation = 'lighter';
    },
    /**
     * The light pass. amb: the night's own light on surfaces (linear rgb); expo: exposure;
     * bloom: the halo round the tubes; spill: how strongly signs light the surfaces; haze: the
     * glow in the wet air; bump: how much the wall's relief shows; street: the line (px from the
     * top) the wet ground mirrors about, mirror: how far reflections are drawn out (1 = a true
     * mirror), ripple: rain on puddles; rain: how much rain shows; grain; vign (vignette).
     */
    end(time, { amb = [0.06, 0.064, 0.095], expo = 1.35, bloom = 1.9, glow = 0.7, spill = 9, haze = 0.08, bump = 5, street = null, mirror = 2.6, ripple = 1, rain = 0.8, grain = 0.05, vign = 0.55 } = {}) {
      run({ base: L.base.c, light: L.light.c, relief: L.relief.c, rain: L.rain.c }, {
        t: time, amb, expo, bloom, glow, spill, haze, bump, street: street == null ? -1 : 1 - street / H, mirror, ripple, rainK: rain, grain, vign, scale: H / 1080,
      });
    },
    box(x, y, w, h) { return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; },
  };
  return N;
}

// ---------------------------------------------------------------- tubes

/**
 * A tube along a path of points. gas: a GAS name or object; power 0..1 (0 = unlit glass,
 * values from ignite/buzz/douse); w: the tube's width in px. ends: electrodes at both ends,
 * painted black for `endLen` px with a metal cap; dark: [s0, s1] stretches (distance along the
 * path) painted out black, the back runs between letters; clips: distances along the path where
 * a clip holds the tube to its standoff. shadow: the tube's shadow on the wall.
 */
export function tube(N, pts, { gas = 'pink', power = 1, w = 12, ends = true, endLen = null, dark = [], clips = [], shadow = true, closed = false } = {}) {
  if (!pts || pts.length < 2) return;
  const G = gasOf(gas), M = measurePath(pts), b = N.base, l = N.light;
  const eL = ends && !closed ? (endLen ?? w * 1.5) : 0;
  b.save(); l.save();
  for (const g of [b, l]) { g.lineCap = 'round'; g.lineJoin = 'round'; }
  // the shadow on the wall and the glass
  if (shadow) {
    b.strokeStyle = 'rgba(0,0,0,0.55)'; b.lineWidth = w * 1.25;
    b.save(); b.translate(w * 0.45, w * 0.7); strokePts(b, pts); if (closed) b.closePath(); b.stroke(); b.restore();
  }
  b.strokeStyle = mixHex(G.glass, '#101014', 0.45); b.lineWidth = w; strokePts(b, pts); if (closed) b.closePath(); b.stroke();
  b.strokeStyle = G.glass; b.lineWidth = w * 0.6; strokePts(b, pts); if (closed) b.closePath(); b.stroke();
  if (power < 0.99) {
    l.strokeStyle = linear('#ffffff'); l.globalAlpha = 0.05 * (1 - clamp(power)); l.lineWidth = Math.max(1, w * 0.22);
    l.save(); l.translate(-w * 0.18, -w * 0.18); strokePts(l, pts); if (closed) l.closePath(); l.stroke(); l.restore(); l.globalAlpha = 1;
  }
  // painted-out stretches and the electrodes at the ends
  const blacks = [...dark];
  if (eL) { blacks.push([0, eL]); blacks.push([M.total - eL, M.total]); }
  b.strokeStyle = '#120f14'; b.lineWidth = w * 1.02;
  for (const [s0, s1] of blacks) { strokePts(b, M.cut(s0, s1)); b.stroke(); }
  if (eL) for (const s of [0, M.total]) {
    const [x, y] = M.at(s);
    b.fillStyle = '#3a3a40'; b.beginPath(); b.arc(x, y, w * 0.62, 0, Math.PI * 2); b.fill();
    b.fillStyle = '#7d7f88'; b.beginPath(); b.arc(x - w * 0.15, y - w * 0.15, w * 0.25, 0, Math.PI * 2); b.fill();
  }
  // the gas: the column in the gas's colour, brighter toward the middle, a near-white core
  power *= G.k ?? 1;
  if (power > 0.003) {
    const lit = [];
    let s = eL;
    const cuts = blacks.filter(d => d[1] > eL && d[0] < M.total - eL).sort((p, q) => p[0] - q[0]);
    for (const [s0, s1] of cuts) { if (s0 > s) lit.push([s, s0]); s = Math.max(s, s1); }
    if (M.total - eL > s) lit.push([s, M.total - eL]);
    const layers = [[1, 0.5, G.tube], [0.62, 0.55, mixHex(G.tube, G.core, 0.45)], [0.3, 0.8, G.core]];
    for (const [k, a, c] of layers) {
      l.strokeStyle = linear(c); l.globalAlpha = clamp(a * power); l.lineWidth = Math.max(1, w * k);
      for (const [s0, s1] of lit) { strokePts(l, closed && !cuts.length && !eL ? pts : M.cut(s0, s1)); if (closed && !cuts.length && !eL) l.closePath(); l.stroke(); }
    }
    l.globalAlpha = 1;
  }
  // clips: a wire across the tube to the standoff behind it
  for (const s of clips) {
    const [x, y, dx, dy] = M.at(s), nx = -dy, ny = dx;
    l.globalCompositeOperation = 'destination-out';
    l.strokeStyle = '#000'; l.lineWidth = w * 0.3; l.lineCap = 'butt';
    l.beginPath(); l.moveTo(x - nx * w * 0.7, y - ny * w * 0.7); l.lineTo(x + nx * w * 0.7, y + ny * w * 0.7); l.stroke();
    l.globalCompositeOperation = 'lighter';
    b.strokeStyle = '#26262c'; b.lineWidth = w * 0.3; b.lineCap = 'butt';
    b.beginPath(); b.moveTo(x - nx * w * 0.75, y - ny * w * 0.75); b.lineTo(x + nx * w * 0.75, y + ny * w * 0.75); b.stroke();
    b.fillStyle = '#18171c'; b.beginPath(); b.arc(x + w * 0.5, y + w * 0.9, w * 0.42, 0, Math.PI * 2); b.fill();
  }
  b.restore(); l.restore();
}

// ---------------------------------------------------------------- lettering

/** The face for lettering in tube: Tilt Neon, or the film's own font when it has one. */
export const FACE = () => fontFamily("'Tilt Neon', sans-serif");
const font = size => `400 ${size}px ${FACE()}`;
const STROKE = 0.09; // Tilt Neon's stroke, as a share of the size
let MEAS = null;
/** The width of a string set at `size` px. */
export function measure(str, size) {
  if (!MEAS) MEAS = canvas2d(4, 4).g;
  MEAS.font = font(size);
  return MEAS.measureText(String(str)).width;
}
/** `*word*` runs: [{t, em}]. */
export function runs(str) {
  const out = [];
  String(str).split('*').forEach((t, i) => { if (t) out.push({ t, em: i % 2 === 1 }); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');
/**
 * Breaks marked text into lines no wider than maxW at `size`; a marked word never breaks. Lines
 * keep their marks.
 */
export function wrap(str, size, maxW) {
  const words = [];
  for (const r of runs(str)) for (const w of r.t.split(/\s+/).filter(Boolean)) words.push(r.em ? `*${w}*` : w);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(plain(next), size) > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.map(l => l.replace(/\* \*/g, ' '));
}

/**
 * As wrap(), but the lines are evened out: the narrowest width that still gives the same number
 * of lines, so no word is left alone on the last line.
 */
export function wrapEven(str, size, maxW) {
  const lines = wrap(str, size, maxW);
  if (lines.length < 2) return lines;
  let lo = maxW * 0.4, hi = maxW;
  for (let k = 0; k < 12; k++) {
    const mid = (lo + hi) / 2;
    if (wrap(str, size, mid).length > lines.length) lo = mid; else hi = mid;
  }
  return wrap(str, size, hi);
}

const GLYPHS = new Map();
/** A glyph as a mask canvas, eroded by `e` px on every side (0 = the full tube). */
function glyph(ch, size, e) {
  const key = `${FACE()}|${ch}|${size}|${e}`;
  let G = GLYPHS.get(key);
  if (G) return G;
  if (!MEAS) MEAS = canvas2d(4, 4).g;
  MEAS.font = font(size);
  const m = MEAS.measureText(ch);
  const pad = Math.ceil(size * 0.12);
  const left = Math.ceil(m.actualBoundingBoxLeft || 0) + pad, asc = Math.ceil(m.actualBoundingBoxAscent || size) + pad;
  const w = Math.ceil(left + (m.actualBoundingBoxRight || m.width) + pad), h = Math.ceil(asc + (m.actualBoundingBoxDescent || 0) + pad);
  const c = canvas2d(Math.max(1, w), Math.max(1, h));
  const g = c.g;
  g.font = font(size); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.fillText(ch, left, asc);
  if (ch === 'B' && FACE().startsWith("'Tilt Neon'")) {
    // Tilt Neon's B leaves its foot open and reads as ß; close it with a short tube
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = size * STROKE;
    g.beginPath(); g.moveTo(left + size * 0.125, asc - size * 0.045); g.lineTo(left + size * 0.25, asc - size * 0.045); g.stroke();
  }
  if (e > 0) {
    // erode: wipe a band of width e along every edge of the glyph
    const d = g.getImageData(0, 0, c.c.width, c.c.height);
    const src = new Uint8ClampedArray(d.data.length / 4);
    for (let i = 0; i < src.length; i++) src[i] = d.data[i * 4 + 3];
    const W = c.c.width, H = c.c.height, r = e;
    const out = new Uint8ClampedArray(src.length);
    // distance to the nearest outside pixel, approximated by a two-pass chamfer transform
    const D = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) D[i] = src[i] > 127 ? 1e6 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!D[i]) continue;
      if (x > 0) D[i] = Math.min(D[i], D[i - 1] + 1);
      if (y > 0) D[i] = Math.min(D[i], D[i - W] + 1);
      if (x > 0 && y > 0) D[i] = Math.min(D[i], D[i - W - 1] + 1.4142);
      if (x < W - 1 && y > 0) D[i] = Math.min(D[i], D[i - W + 1] + 1.4142);
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!D[i]) continue;
      if (x < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1);
      if (y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1);
      if (x < W - 1 && y < H - 1) D[i] = Math.min(D[i], D[i + W + 1] + 1.4142);
      if (x > 0 && y < H - 1) D[i] = Math.min(D[i], D[i + W - 1] + 1.4142);
    }
    for (let i = 0; i < src.length; i++) out[i] = Math.round(255 * clamp(D[i] - r + 0.5));
    for (let i = 0; i < src.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = out[i]; }
    g.putImageData(d, 0, 0);
  }
  G = { c: c.c, left, asc };
  GLYPHS.set(key, G);
  return G;
}
const TINTS = new Map();
/** A glyph mask in a colour (cached). */
function tinted(ch, size, e, colour) {
  const key = `${FACE()}|${ch}|${size}|${e}|${colour}`;
  let T = TINTS.get(key);
  if (T) return T;
  const G = glyph(ch, size, e);
  const c = canvas2d(G.c.width, G.c.height);
  c.g.drawImage(G.c, 0, 0);
  c.g.globalCompositeOperation = 'source-in'; c.g.fillStyle = colour; c.g.fillRect(0, 0, G.c.width, G.c.height);
  T = { c: c.c, left: G.left, asc: G.asc };
  TINTS.set(key, T);
  return T;
}

/**
 * Lettering in tube: `str` (with `*marked*` words in `emGas`) on baseline y from x (align
 * 'left', 'center' or 'right'), at `size` px. power: a number or a function (i, ch) → power for
 * letter i, so letters ignite and fail one by one. Unlit letters show as glass. Returns
 * {x, w, letters: [{x, w, ch}]}.
 */
export function neonText(N, str, x, y, { size = 120, gas = 'pink', emGas = 'cyan', power = 1, align = 'left', shadow = true, backs = true } = {}) {
  const text = plain(str), R = runs(str);
  const total = measure(text, size);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const letters = [];
  let i = 0, prefix = '';
  for (const r of R) for (const ch of r.t) {
    const lx = x0 + measure(prefix, size);
    prefix += ch;
    letters.push({ ch, x: lx, w: measure(ch, size), i: i++, gas: r.em ? emGas : gas });
  }
  const b = N.base, l = N.light, w = size * STROKE;
  // the shadow of the whole line on the wall, then the back runs between letters
  if (shadow) {
    b.save(); b.globalAlpha = 0.5; b.filter = `blur(${Math.max(1, w * 0.45)}px)`;
    for (const L of letters) if (L.ch.trim()) { const G = tinted(L.ch, size, 0, '#000000'); b.drawImage(G.c, Math.round(L.x - G.left + w * 0.45), Math.round(y - G.asc + w * 0.7)); }
    b.restore();
  }
  if (backs) {
    b.save(); b.strokeStyle = '#141116'; b.lineWidth = w * 0.7; b.lineCap = 'round';
    for (let k = 0; k + 1 < letters.length; k++) {
      const a = letters[k], c = letters[k + 1];
      if (!a.ch.trim() || !c.ch.trim()) continue;
      b.beginPath(); b.moveTo(a.x + a.w * 0.62, y - w * 0.15); b.lineTo(c.x + c.w * 0.35, y - w * 0.15); b.stroke();
    }
    b.restore();
  }
  for (const L of letters) {
    if (!L.ch.trim()) continue;
    const G = gasOf(L.gas);
    const p = (typeof power === 'function' ? power(L.i, L.ch) : power) * (G.k ?? 1);
    const gx = Math.round(L.x), gy = Math.round(y);
    const glass = tinted(L.ch, size, 0, mixHex(G.glass, '#101014', 0.45));
    b.drawImage(glass.c, gx - glass.left, gy - glass.asc);
    const body = tinted(L.ch, size, Math.max(1, Math.round(w * 0.2)), G.glass);
    b.drawImage(body.c, gx - body.left, gy - body.asc);
    // the glass catches the street's light along its upper edge
    const hi = tinted(L.ch, size, Math.max(1, Math.round(w * 0.38)), linear('#ffffff'));
    l.globalAlpha = 0.05 * (1 - clamp(p)); l.drawImage(hi.c, gx - hi.left - Math.round(w * 0.16), gy - hi.asc - Math.round(w * 0.16)); l.globalAlpha = 1;
    if (p > 0.003) {
      const layers = [[0, 0.5, G.tube], [Math.max(1, Math.round(w * 0.19)), 0.55, mixHex(G.tube, G.core, 0.45)], [Math.max(1, Math.round(w * 0.35)), 0.8, G.core]];
      for (const [e, a, c] of layers) {
        const T = tinted(L.ch, size, e, linear(c));
        l.globalAlpha = clamp(a * p);
        l.drawImage(T.c, gx - T.left, gy - T.asc);
      }
      l.globalAlpha = 1;
    }
  }
  return { x: x0, w: total, letters, size };
}

/** A frame of tube round a sign: a rounded rectangle, lit like any tube. */
export function frame(N, x, y, w, h, { gas = 'cyan', power = 1, tw = null, r = null, chase = null } = {}) {
  const t = tw ?? N.u * 0.75;
  // A separate bank of short tubes keeps the name lit between pulses.
  if (chase != null && w > 16 * t) {
    const count = Math.max(3, Math.min(15, Math.round(w / (10 * t))));
    const pitch = w / count;
    for (let i = 0; i < count; i++) {
      const a = x + i * pitch + 0.5 * t, b = a + pitch - t;
      const wave = ((chase * 4.5) % (count + 3)) - i;
      const brightness = power * (0.23 + 0.77 * Math.exp(-wave * wave));
      for (const cy of [y - 2.8 * t, y + h + 2.8 * t]) {
        tube(N, [[a, cy], [b, cy]], { gas, power: brightness, w: 0.65 * t });
      }
    }
  }
  tube(N, rrect(x, y, w, h, r ?? Math.min(w, h) * 0.18), { gas, power, w: t, closed: true, ends: false, clips: [w * 0.2, w * 0.8, w + h * 0.5, w * 1.5 + h, w * 2.2 + h] });
}

/**
 * Painted lettering (a plaque, a price card, a source line): text in the base layer, lit only
 * by what falls on it. colour is the paint; align as neonText. Returns the width.
 */
export function paint(N, str, x, y, { size = 30, colour = '#d8d0c0', align = 'left', alpha = 1 } = {}) {
  const b = N.base;
  b.save(); b.font = font(size); b.textAlign = align; b.textBaseline = 'alphabetic'; b.globalAlpha = alpha;
  b.fillStyle = colour; b.fillText(plain(str), x, y);
  b.restore();
  return measure(plain(str), size);
}

// ---------------------------------------------------------------- other light

/** A soft spot of light (a lamp's glow on a wall, a lit window's spill), in linear light. */
export function glow(N, x, y, r, colour, k = 1) {
  const l = N.light;
  const gr = l.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, linear(colour)); gr.addColorStop(1, 'rgba(0,0,0,0)');
  l.save(); l.globalAlpha = clamp(k * 0.5); l.fillStyle = gr; l.fillRect(x - r, y - r, r * 2, r * 2); l.restore();
}
/** A flat area that gives light (a lit window, a light box), k as for tubes. */
export function lamp(N, x, y, w, h, colour, k = 1) {
  const l = N.light;
  l.save(); l.globalAlpha = clamp(k * 0.5); l.fillStyle = linear(colour); l.fillRect(x, y, w, h); l.restore();
}

/**
 * The raceway under a line of lettering: the narrow metal box that hides the wiring and holds
 * the letters off the wall, from x0 to x1 with its middle at y (the line's baseline less a
 * little), h px tall, painted `colour`.
 */
export function raceway(N, x0, x1, y, h, { colour = '#55505a' } = {}) {
  const b = N.base, r = h * 0.25;
  b.save();
  b.fillStyle = 'rgba(0,0,0,0.55)'; b.beginPath(); b.roundRect(x0 + h * 0.3, y - h / 2 + h * 0.45, x1 - x0, h, r); b.fill();
  b.fillStyle = colour; b.beginPath(); b.roundRect(x0, y - h / 2, x1 - x0, h, r); b.fill();
  b.fillStyle = mixHex(colour, '#ffffff', 0.18); b.fillRect(x0 + r, y - h / 2, x1 - x0 - 2 * r, Math.max(1, h * 0.12));
  b.fillStyle = mixHex(colour, '#000000', 0.5); b.fillRect(x0 + r, y + h / 2 - Math.max(1, h * 0.14), x1 - x0 - 2 * r, Math.max(1, h * 0.14));
  b.restore();
  N.relief.fillStyle = '#e8e8e8'; N.relief.fillRect(x0, y - h / 2, x1 - x0, h);
}

// ---------------------------------------------------------------- Studio

/**
 * Lays an HTML element (with data-prop) over lettering: same face and size, transparent ink
 * (theme.css `.words`). (x, y) is the first baseline; lines are strings; pitch the line step.
 */
export function proxy(el, x, y, lines, { size = 120, pitch = null, align = 'left' } = {}) {
  if (!el) return;
  const P = pitch || size * 1.2;
  const content = 1.262 * size; // Tilt Neon: ascent 0.99, descent 0.272
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${P}px`;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - ((P - content) / 2 + 0.99 * size))}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}
