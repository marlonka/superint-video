// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * microscope: the microscope. One WebGL2 renderer for every scene of the preset. A specimen is
 * a set of soft shapes in micrometres (ellipses, rods, rounded boxes, each with an outline that
 * may waver), lying at a depth in the mount, each made of a material that absorbs some colours
 * of the light, slows it (its phase) or glows in one of three fluorescence channels. Every frame
 * the shapes are drawn into two float targets, each one blurred by its own distance from the
 * focal plane, so a focus pull sharpens one thing as it softens another. Then the optics turn
 * the sums into the picture through one of six ways of lighting it: brightfield (the light
 * through the stain), darkfield (only what scatters, bright on black), phase contrast (the
 * invisible made dark with a bright halo), differential interference (relief), fluorescence
 * (coloured light on black) and polarised light (crystals in interference colours between
 * crossed polars, grown in the shader). Last come the field stop that makes the round view, the
 * field iris, the eyepiece's dust, the vignette and the grain.
 *
 *   const S = stage(canvas, { width, height });              // in once()
 *   const slide = S.slide(build);                              // from slide.js, uploaded once
 *   const v = S.view({ at: [x, y], fov, circle, focus });      // µm across the round field
 *   S.render(v, { slides: [slide], look: { … } });
 *   S.project(v, [x, y]) → [px, py]                            // for the instruments
 *
 * Every frame is a pure function of its arguments: no state is carried from frame to frame.
 */
import { clamp, lin } from './m.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/** Floats per shape in a slide's buffer. */
export const STRIDE = 28;

const NOISE = `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 17.17)); }
float sq(float x) { return x * x; }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

// One instance per shape. Slide coordinates are µm, x to the right and y down the screen.
const VS_PRIM = HEAD + `
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iA;   // x, y, turn, shape (0 ellipse, 1 rod, 2 rounded box)
layout(location=2) in vec4 iB;   // half sizes (rod: half length, radius), edge radius, corner radius
layout(location=3) in vec4 iC;   // fill, rim, rim width, depth z
layout(location=4) in vec4 iD;   // absorbance r g b, phase
layout(location=5) in vec4 iE;   // fluorescence blue green red, -
layout(location=6) in vec4 iF;   // texture, its period, its amount, outline waver
layout(location=7) in vec4 iG;   // waver frequency, seed, item, -
uniform vec2 uRes;
uniform vec4 uView;    // at x, y (µm); px per µm; turn
uniform vec2 uCentre;  // the view's centre on screen (px, top-left origin)
uniform vec4 uDof;     // focal plane z, blur µm per µm out of focus, least blur µm, -
out vec2 vL;
flat out vec4 vA, vB, vC, vD, vE, vF, vG;
flat out float vBlur;
void main() {
  float px = 1.0 / uView.z;
  float bu = abs(iC.w - uDof.x) * uDof.y + uDof.z;
  vBlur = bu;
  int shape = int(iA.w + 0.5);
  vec2 s = iB.xy;
  vec2 ext = shape == 1 ? vec2(s.x + s.y, s.y) : s;
  ext += abs(iF.w) + iC.z * 3.0 + 2.0 * bu + 2.5 * px;
  vec2 l = (aC * 2.0 - 1.0) * ext;
  vL = l;
  float ca = cos(iA.z), sa = sin(iA.z);
  vec2 p = iA.xy + vec2(ca * l.x - sa * l.y, sa * l.x + ca * l.y);
  float cv = cos(uView.w), sv = sin(uView.w);
  vec2 d = (p - uView.xy) * uView.z;
  vec2 sp = uCentre + vec2(cv * d.x - sv * d.y, sv * d.x + cv * d.y);
  gl_Position = vec4(sp.x / uRes.x * 2.0 - 1.0, 1.0 - sp.y / uRes.y * 2.0, 0.0, 1.0);
  vA = iA; vB = iB; vC = iC; vD = iD; vE = iE; vF = iF; vG = iG;
}
`;

const FS_PRIM = HEAD + NOISE + `
in vec2 vL;
flat in vec4 vA, vB, vC, vD, vE, vF, vG;
flat in float vBlur;
uniform vec4 uView;
uniform vec4 uDof;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;

float sdf(vec2 p, int shape, vec2 s, float rr) {
  if (shape == 0) {
    vec2 q = p / s; float l = length(q); float g = length(p / (s * s));
    return g < 1e-6 ? -min(s.x, s.y) : (l - 1.0) * l / g;
  }
  if (shape == 1) return length(vec2(p.x - clamp(p.x, -s.x, s.x), p.y)) - s.y;
  vec2 q = abs(p) - s + rr;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
}
// what the inside of a shape is like: 1 granular, 2 striae across, 3 pores, 4 rings and rays, 5 grains
float tex(vec2 p, int type, float per, float amt, float seed, float soft) {
  if (type == 0 || amt == 0.0) return 1.0;
  float k = amt * exp(-4.0 * soft * soft / (per * per));
  if (type == 1) {
    float n = vnoise(p / per + seed) * 0.6 + vnoise(p / per * 2.3 + seed * 1.3) * 0.4;
    return max(0.0, 1.0 + k * (n - 0.5) * 2.4);
  }
  if (type == 2) return 1.0 - k + k * (0.5 + 0.5 * cos(6.2831853 * p.x / per));
  if (type == 3) {
    vec2 q = p / per; q.x += 0.5 * mod(floor(q.y), 2.0);
    return 1.0 - k * smoothstep(0.34, 0.16, length(fract(q) - 0.5));
  }
  if (type == 4) {
    float r = length(p), a = atan(p.y, p.x), n = max(8.0, floor(6.2831853 * r / per));
    return 1.0 - k + k * (0.5 + 0.5 * cos(6.2831853 * r / per)) * (0.55 + 0.45 * cos(a * n));
  }
  vec2 q = p / per, c = floor(q), f = fract(q); float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    best = min(best, length(o + 0.15 + 0.7 * h22(c + o + seed) - f));
  }
  return mix(1.0, 1.7 * smoothstep(0.42, 0.22, best), k);
}
void main() {
  int shape = int(vA.w + 0.5);
  vec2 s = vB.xy, p = vL;
  float px = 1.0 / uView.z;
  float d = sdf(p, shape, s, vB.w);
  if (vF.w != 0.0) {
    float t = shape == 1 ? p.x / max(s.x + s.y, 1e-3) * 3.14159 : atan(p.y * s.x, p.x * s.y);
    d += vF.w * (0.6 * sin(t * vG.x + vG.y) + 0.4 * sin(t * (vG.x * 2.3 + 1.0) + vG.y * 1.7));
  }
  // out of focus, every edge widens by the blur; in focus by a pixel
  float w = sqrt(vBlur * vBlur + px * px);
  float R = max(vB.z, px);
  float e = clamp((w * 0.7 - d) / (R + w * 1.4), 0.0, 1.0);
  float q = clamp(vBlur / (vBlur + 0.5 * R + px), 0.0, 1.0);
  float body = mix(sqrt(e * (2.0 - e)), e * e * (3.0 - 2.0 * e), q);
  float fill = vC.x * body * tex(p, int(vF.x + 0.5), vF.y, vF.z, vG.y, vBlur + 0.5 * px);
  float rw = sqrt(vC.z * vC.z + w * w * 0.8);
  float rim = vC.y * (vC.z / rw) * exp(-sq((d + 0.5 * vC.z) / rw));
  float v = fill + rim;
  if (abs(v) < 1e-5) discard;
  o0 = vec4(vD.rgb, vD.a) * v;
  // the phase once more, signed by which side of focus it lies (what defocus shows in brightfield),
  // with a little left over in focus, as a refracting edge always shows
  o1 = vec4(vE.rgb * v, vD.a * v * (clamp((vC.w - uDof.x) / 6.0, -1.0, 1.0) + 0.3));
}
`;

const VS_FULL = HEAD + `
layout(location=0) in vec2 aP;
void main() { gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }
`;

// the optics: lighting, the field stop, the eyepiece
const FS_FINAL = HEAD + NOISE + `
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform vec4 uView;
uniform vec2 uCentre;
uniform vec4 uStop;    // round field: centre x, y, radius (px, top-left origin); w 1 for a rectangle
uniform vec4 uRect;    // rectangular field x, y, w, h (px)
uniform vec4 uIris;    // field iris: blades, opening (of the field's radius), turn, -
uniform vec4 uM0;      // brightfield, darkfield, phase contrast, interference
uniform vec4 uM1;      // fluorescence, polarised, -, -
uniform vec4 uK;       // strengths: defocus in brightfield, phase contrast, interference, darkfield
uniform vec4 uLook;    // exposure, grain, lamp, time
uniform vec4 uLook2;   // vignette, dust, glow, seed
uniform vec3 uLampC, uSurr, uF0, uF1, uF2;
uniform vec4 uPol;     // nuclei, polariser turn, time (s), retardation (nm)
uniform vec4 uPolB;    // band period (µm), band depth, grain (µm), front (µm)
uniform vec4 uPolN[24];
out vec4 oC;

vec3 interference(float D) {
  vec3 s = vec3(0.0), n = vec3(0.0);
  const float L[7] = float[7](420.0, 460.0, 500.0, 540.0, 580.0, 620.0, 660.0);
  const vec3 C[7] = vec3[7](vec3(0.14, 0.0, 0.75), vec3(0.04, 0.12, 1.0), vec3(0.0, 0.55, 0.55), vec3(0.12, 1.0, 0.1), vec3(0.75, 0.85, 0.0), vec3(1.0, 0.35, 0.0), vec3(0.6, 0.04, 0.0));
  for (int i = 0; i < 7; i++) { float t = sin(3.14159265 * D / L[i]); s += C[i] * t * t; n += C[i]; }
  vec3 c = s / n * 2.0;
  return max(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.3), 0.0);
}
// crystals that grow from nuclei, seen between crossed polars
vec3 polarised(vec2 p) {
  int n = int(uPol.x + 0.5);
  float best = 1e9, second = 1e9; int bi = -1;
  for (int i = 0; i < 24; i++) {
    if (i >= n) break;
    vec4 N = uPolN[i];
    float T = N.z + length(p - N.xy) / N.w;
    if (T < best) { second = best; best = T; bi = i; } else if (T < second) second = T;
  }
  float time = uPol.z;
  float g0 = vnoise(p / (uPolB.z * 3.0));
  if (bi < 0 || best > time) return vec3(0.0022 + 0.002 * g0);
  vec4 N = uPolN[0];
  for (int i = 0; i < 24; i++) if (i == bi) N = uPolN[i];
  vec2 q = p - N.xy; float r = length(q);
  float age = (time - best) * N.w;
  float th = smoothstep(0.0, uPolB.w, age);
  float gn = vnoise(p / uPolB.z) * 0.6 + vnoise(p / uPolB.z * 2.7 + 3.1) * 0.4;
  float a = atan(q.y, q.x) + (gn - 0.5) * 0.6 + sin(r / (uPolB.x * 2.3)) * 0.15;
  float band = 1.0 + uPolB.y * cos(6.2831853 * r / uPolB.x + gn * 2.5);
  // fans: the thickness changes more from one sector to the next than along a fibre
  float fan = vnoise(vec2(cos(a), sin(a)) * 1.7 + vec2(float(bi) * 7.31, r / (uPolB.z * 2.4)));
  float D = uPol.w * (0.25 + 0.75 * th) * (0.55 + 0.9 * mix(gn, fan, 0.6)) * band * (0.85 + 0.3 * g0);
  float ext = sq(sin(2.0 * (a - uPol.y)));
  float seam = smoothstep(0.0, 2.0, (second - best) * N.w);
  float fibre = 0.88 + 0.12 * sin(a * 90.0 + gn * 2.0);
  return interference(D) * mix(0.06, 1.0, ext) * mix(0.25, 1.0, seam) * fibre;
}
vec3 encode(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

void main() {
  vec2 fc = gl_FragCoord.xy, sp = vec2(fc.x, uRes.y - fc.y);
  float edge, rr;
  if (uStop.w < 0.5) { edge = length(sp - uStop.xy) - uStop.z; rr = length(sp - uStop.xy) / uStop.z; }
  else {
    vec2 c = uRect.xy + uRect.zw * 0.5, q = abs(sp - c) - uRect.zw * 0.5 + 10.0;
    edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 10.0;
    rr = length((sp - c) / (uRect.zw * 0.5)) * 0.72;
  }
  if (uIris.y < 0.999) {
    float seg = 6.2831853 / uIris.x;
    vec2 q = sp - uStop.xy; float a = atan(q.y, q.x) + uIris.z;
    float b = mod(a, seg) - seg * 0.5;
    edge = max(edge, length(q) * cos(b) - uIris.y * uStop.z * cos(seg * 0.5));
  }
  float inside = clamp(0.5 - edge / 1.4, 0.0, 1.0);
  float wsum = max(uM0.x + uM0.y + uM0.z + uM0.w + uM1.x + uM1.y, 1e-3);
  float lit = (uM0.x + uM0.z + uM0.w) / wsum;
  vec3 col = vec3(0.0);
  if (inside > 0.0) {
    vec2 uv = fc / uRes, e = 1.0 / uRes;
    vec4 a = texture(uA, uv), b = texture(uB, uv);
    float pE = texture(uA, uv + vec2(e.x, 0.0)).a, pW = texture(uA, uv - vec2(e.x, 0.0)).a;
    float pN = texture(uA, uv + vec2(0.0, e.y)).a, pS = texture(uA, uv - vec2(0.0, e.y)).a;
    vec2 g = vec2(pE - pW, pN - pS) * 0.5;
    vec2 f = e * 1.6;
    float lap = (texture(uB, uv + vec2(f.x, 0.0)).a + texture(uB, uv - vec2(f.x, 0.0)).a + texture(uB, uv + vec2(0.0, f.y)).a + texture(uB, uv - vec2(0.0, f.y)).a - 4.0 * b.a) / 2.56;
    vec3 T = exp(-a.rgb);
    vec3 c = vec3(0.0);
    if (uM0.x > 0.0) c += uM0.x * uLampC * T * clamp(1.0 - uK.x * lap, 0.3, 1.7);
    if (uM0.y > 0.0) c += uM0.y * uLampC * (0.008 + (uK.w * length(g) + 0.03 * a.a) * (0.3 + 0.7 * T));
    if (uM0.z > 0.0) {
      float big = textureLod(uA, uv, 3.6).a;
      c += uM0.z * uLampC * vec3(0.82, 0.9, 0.84) * 0.58 * sqrt(T) * clamp(1.0 - uK.y * (a.a - big), 0.07, 2.2);
    }
    if (uM0.w > 0.0) c += uM0.w * uLampC * vec3(0.8, 0.78, 0.74) * 0.66 * pow(T, vec3(0.6)) * clamp(1.0 + uK.z * dot(g, vec2(0.7071, -0.7071)), 0.0, 2.6);
    if (uM1.x > 0.0) {
      vec3 glw = textureLod(uB, uv, 2.6).rgb;
      vec3 em = b.r * uF0 + b.g * uF1 + b.b * uF2, eg = glw.r * uF0 + glw.g * uF1 + glw.b * uF2;
      c += uM1.x * (1.0 - exp(-(em + eg * uLook2.z)) + 0.004);
    }
    if (uM1.y > 0.0) {
      float cv = cos(uView.w), sv = sin(uView.w);
      vec2 d = sp - uCentre;
      vec2 p = uView.xy + vec2(cv * d.x + sv * d.y, -sv * d.x + cv * d.y) / uView.z;
      c += uM1.y * polarised(p);
    }
    col = c / wsum;
    col *= 1.0 - uLook2.x * pow(min(rr, 1.0), 4.0);
    // the field stop's edge, and dust in the eyepiece that stays where it is
    col *= 1.0 - 0.28 * lit * exp(-sq((edge + 4.0) / 4.0));
    for (int i = 0; i < 7; i++) {
      vec2 h = h22(vec2(float(i) * 7.13 + 0.5, uLook2.w));
      vec2 cc = (uStop.w < 0.5 ? uStop.xy : uRect.xy + uRect.zw * 0.5) + (h - 0.5) * 1.3 * (uStop.w < 0.5 ? vec2(uStop.z) : uRect.zw * 0.5);
      float rad = (uStop.w < 0.5 ? uStop.z : min(uRect.z, uRect.w) * 0.5) * (0.012 + 0.035 * h21(h + 3.3));
      float dd = length(sp - cc) / rad;
      col *= 1.0 - lit * uLook2.y * (0.4 + 0.6 * h.x) * exp(-dd * dd * 1.4) * (0.55 + 0.45 * smoothstep(0.2, 1.0, dd));
    }
  }
  col = max(col * uLook.z * uLook.x, uSurr);
  // outside the field: the eyepiece's dark, with a little of the light that strays past the stop
  float stray = lit * 0.05 * exp(-max(edge, 0.0) / (0.05 * (uStop.w < 0.5 ? uStop.z : uRect.w))) * uLook.z;
  vec3 outside = uSurr + uLampC * stray;
  col = mix(outside, col, inside);
  float n = h21(fc * 0.731 + fract(uLook.w * 7.31) * 431.0) - 0.5;
  col += n * uLook.y * (0.004 + 0.5 * sqrt(max(col, 0.0)) * 0.12) * inside;
  vec3 o = encode(col) + (h21(fc + 17.0) - 0.5) / 255.0;
  oC = vec4(o, 1.0);
}
`;

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('microscope: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('microscope: EXT_color_buffer_float is not available');
  gl.getExtension('OES_texture_float_linear');
  return gl;
}
function program(gl, vs, fs, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`microscope ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`microscope ${name}: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}

// ---------------------------------------------------------------- lighting

const MODES = { bright: 0, dark: 1, phase: 2, dic: 3, fluo: 4, pol: 5 };
/**
 * How the specimen is lit: a mode's name or an object of names to weights, so one can turn into
 * another ({ bright: 0.5, phase: 0.5 }). bright, dark, phase, dic, fluo, pol.
 */
export function display(m) {
  const w = [0, 0, 0, 0, 0, 0];
  if (typeof m === 'string') w[MODES[m]] = 1; else for (const [k, v] of Object.entries(m || { bright: 1 })) w[MODES[k]] += v;
  return w;
}
/** The colours of the three fluorescence channels: blue (nuclei), green, red. */
export const FLUO = { blue: '#3f6dff', green: '#38ff6a', red: '#ff3a5c' };

const DEFAULT_LOOK = {
  exposure: 1, grain: 0.05, lamp: 1, vignette: 0.2, dust: 0.07, glow: 0.45,
  lampColour: '#fbf5e8', surround: '#060606', k: [1.0, 1.6, 2.4, 2.6],
  fluo: [FLUO.blue, FLUO.green, FLUO.red], pol: null,
};

// ---------------------------------------------------------------- the microscope

/** The renderer for one scene; make it in `once()`. */
export function stage(canvas, { width: W, height: H, seed = 'scope' } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const u = Math.min(W, H) / 100;
  const F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
  const P = { prim: program(gl, VS_PRIM, FS_PRIM, 'specimen'), final: program(gl, VS_FULL, FS_FINAL, 'optics') };
  const seedN = [...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000;

  const unitBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // the two sums: absorbance and phase; fluorescence and the phase signed by defocus
  const levels = 6;
  const target = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, W, H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const tA = target(), tB = target();
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tA, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tB, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('microscope: the float targets cannot be drawn into');
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const S = { W, H, u, F, gl };

  /** Upload a specimen from slide.js ({ data, n, items }); `update(build)` replaces it (moving things). */
  S.slide = (b) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, Math.max(b.n, 1) * STRIDE), gl.DYNAMIC_DRAW);
    for (let i = 0; i < 7; i++) {
      gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    const h = { ...b, vao, buf, cap: Math.max(b.n, 1) };
    h.update = (nb) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (nb.n > h.cap) { gl.bufferData(gl.ARRAY_BUFFER, nb.data.subarray(0, nb.n * STRIDE), gl.DYNAMIC_DRAW); h.cap = nb.n; }
      else if (nb.n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, nb.data.subarray(0, nb.n * STRIDE));
      Object.assign(h, { data: nb.data, n: nb.n, items: nb.items, index: nb.index });
      return h;
    };
    return h;
  };

  /**
   * The round field of view (or, with `rect`, a camera's frame). `at` [x, y] the slide point in
   * the middle, `fov` the µm across the field, `circle` [x, y, r] in px, `turn` the stage's turn,
   * `focus` the focal plane (µm), `aperture` the blur in µm per µm out of focus (about the
   * objective's NA), `mode` how it is lit (see display()), `iris` the field iris's opening
   * (1 open), `blades` its blades.
   */
  S.view = ({ at = [0, 0], fov = 500, circle = null, rect = null, turn = 0, focus = 0, aperture = 0.35, base = 0, mode = 'bright', iris = 1, blades = 9, irisTurn = 0, look = null, slides = null } = {}) => {
    const c = circle || [W / 2, H / 2, Math.min(W, H) * 0.45];
    const span = rect ? Math.min(rect[2], rect[3]) : 2 * c[2];
    const centre = rect ? [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2] : [c[0], c[1]];
    return { at, fov, circle: c, rect, turn, focus, aperture, base, mode, iris, blades, irisTurn, look, slides, px: span / fov, centre };
  };
  /** A slide point on screen, px. */
  S.project = (v, p) => {
    const dx = (p[0] - v.at[0]) * v.px, dy = (p[1] - v.at[1]) * v.px, c = Math.cos(v.turn), s = Math.sin(v.turn);
    return [v.centre[0] + c * dx - s * dy, v.centre[1] + s * dx + c * dy];
  };
  /** The slide point under a screen point. */
  S.toSlide = (v, x, y) => {
    const dx = (x - v.centre[0]) / v.px, dy = (y - v.centre[1]) / v.px, c = Math.cos(v.turn), s = Math.sin(v.turn);
    return [v.at[0] + c * dx + s * dy, v.at[1] - s * dx + c * dy];
  };
  /** The box on screen around one item of a slide (by name or index). */
  S.itemBox = (v, slide, id) => {
    const k = typeof id === 'number' ? id : slide.index[id];
    const it = slide.items[k]; if (!it) return null;
    const [x0, y0, x1, y1] = it.box;
    let a = [1e9, 1e9, -1e9, -1e9];
    for (const p of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      const s = S.project(v, p);
      a = [Math.min(a[0], s[0]), Math.min(a[1], s[1]), Math.max(a[2], s[0]), Math.max(a[3], s[1])];
    }
    return { x: a[0], y: a[1], w: a[2] - a[0], h: a[3] - a[1], cx: (a[0] + a[2]) / 2, cy: (a[1] + a[3]) / 2 };
  };
  /** Whether a screen point lies in a view's field. */
  S.inField = (v, x, y, margin = 0) => v.rect
    ? x > v.rect[0] + margin && x < v.rect[0] + v.rect[2] - margin && y > v.rect[1] + margin && y < v.rect[1] + v.rect[3] - margin
    : Math.hypot(x - v.circle[0], y - v.circle[1]) < v.circle[2] - margin;
  S.box = (x, y, w, h) => {
    const x0 = clamp(x, 0, W), y0 = clamp(y, 0, H), x1 = clamp(x + w, 0, W), y1 = clamp(y + h, 0, H);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.max(1, Math.round(x1 - x0)), h: Math.max(1, Math.round(y1 - y0)) };
  };
  /** The usual place of the round field and of the words, per format. */
  S.field = () => F.wide
    ? { circle: [0.655 * W, 0.5 * H, 0.455 * H], text: { x: 0.06 * W, y: 0.1 * H, w: 0.33 * W } }
    : F.tall
      ? { circle: [0.5 * W, 0.635 * H, 0.455 * W], text: { x: 0.08 * W, y: 0.075 * H, w: 0.84 * W } }
      : { circle: [0.585 * W, 0.6 * H, 0.37 * H], text: { x: 0.07 * W, y: 0.065 * H, w: 0.86 * W } };

  const bounds = (v, m) => {
    if (v.rect) return [v.rect[0] - m, v.rect[1] - m, v.rect[2] + 2 * m, v.rect[3] + 2 * m];
    const [x, y, r] = v.circle;
    return [x - r - m, y - r - m, 2 * (r + m), 2 * (r + m)];
  };
  const scissor = (b) => {
    const x0 = clamp(Math.floor(b[0]), 0, W), y0 = clamp(Math.floor(b[1]), 0, H), x1 = clamp(Math.ceil(b[0] + b[2]), 0, W), y1 = clamp(Math.ceil(b[1] + b[3]), 0, H);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  };

  /**
   * Draw a frame through one view or a list of them. `slides` the uploaded specimens (a view's
   * own `slides` win), `look` { exposure, grain, lamp (0 dark – 1), vignette, dust, glow,
   * lampColour, surround, k: [defocus, phase, interference, darkfield], fluo: [3 colours],
   * pol: { nuclei: [[x, y, t0, speed]…], turn, time, ret (nm), band: [period, depth], grain,
   * front } }, merged with a view's own `look`.
   */
  S.render = (views, { slides = [], look = {}, time = 0 } = {}) => {
    const list = Array.isArray(views) ? views : [views];
    // 1. the specimen, every shape blurred by its own distance from the focal plane
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    const U = P.prim.U;
    gl.useProgram(P.prim.p);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
    for (const v of list) {
      const sl = v.slides || slides;
      if (!sl.length) continue;
      if (list.length > 1) scissor(bounds(v, 2)); else gl.disable(gl.SCISSOR_TEST);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform4f(U.uView, v.at[0], v.at[1], v.px, v.turn);
      gl.uniform2f(U.uCentre, v.centre[0], v.centre[1]);
      gl.uniform4f(U.uDof, v.focus, v.aperture, v.base, 0);
      for (const s of sl) { if (!s || !s.n) continue; gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n); }
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    for (const t of [tA, tB]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }

    // 2. the optics
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const V = P.final.U;
    gl.useProgram(P.final.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.uniform1i(V.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.uniform1i(V.uB, 1);
    gl.uniform2f(V.uRes, W, H);
    gl.bindVertexArray(fullVao);
    list.forEach((v, i) => {
      const L = { ...DEFAULT_LOOK, ...look, ...(v.look || {}) };
      // a second field and the light round it go over the first by the brighter of the two
      if (i > 0) { scissor(bounds(v, 0.06 * Math.min(W, H))); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); } else gl.disable(gl.SCISSOR_TEST);
      gl.uniform4f(V.uView, v.at[0], v.at[1], v.px, v.turn);
      gl.uniform2f(V.uCentre, v.centre[0], v.centre[1]);
      if (v.rect) { gl.uniform4f(V.uStop, v.centre[0], v.centre[1], Math.min(v.rect[2], v.rect[3]) / 2, 1); gl.uniform4f(V.uRect, ...v.rect); }
      else { gl.uniform4f(V.uStop, v.circle[0], v.circle[1], v.circle[2], 0); gl.uniform4f(V.uRect, 0, 0, 1, 1); }
      gl.uniform4f(V.uIris, v.blades, clamp(v.iris, 0, 1), v.irisTurn, 0);
      const m = display(v.mode);
      gl.uniform4f(V.uM0, m[0], m[1], m[2], m[3]); gl.uniform4f(V.uM1, m[4], m[5], 0, 0);
      gl.uniform4f(V.uK, ...L.k);
      gl.uniform4f(V.uLook, L.exposure, L.grain, clamp(L.lamp, 0, 2), time);
      gl.uniform4f(V.uLook2, L.vignette, L.dust, L.glow, seedN);
      gl.uniform3fv(V.uLampC, lin(L.lampColour)); gl.uniform3fv(V.uSurr, lin(L.surround));
      gl.uniform3fv(V.uF0, lin(L.fluo[0])); gl.uniform3fv(V.uF1, lin(L.fluo[1])); gl.uniform3fv(V.uF2, lin(L.fluo[2]));
      const po = L.pol;
      if (po && m[5] > 0) {
        const N = new Float32Array(96), n = Math.min(24, po.nuclei.length);
        for (let k = 0; k < n; k++) N.set(po.nuclei[k], k * 4);
        gl.uniform4f(V.uPol, n, po.turn || 0, po.time ?? time, po.ret ?? 900);
        gl.uniform4f(V.uPolB, ...(po.band || [9, 0.25]), po.grain ?? 14, po.front ?? 6);
        gl.uniform4fv(V.uPolN, N);
      } else gl.uniform4f(V.uPol, 0, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.bindVertexArray(null);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };

  return S;
}

/**
 * Nuclei for the polarised view: `n` crystals that start within `region` [x0, y0, x1, y1] (µm)
 * between `t0` and `t1` seconds and grow at `speed` µm/s (each a little different).
 */
export function crystals({ n = 12, region = [-300, -300, 300, 300], t0 = -8, t1 = 2, speed = 22, seed = 3 } = {}) {
  let a = (seed * 2654435761) >>> 0;
  const R = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([region[0] + R() * (region[2] - region[0]), region[1] + R() * (region[3] - region[1]), t0 + (t1 - t0) * (i / Math.max(1, n - 1)) * (0.7 + 0.3 * R()), speed * (0.75 + 0.5 * R())]);
  }
  return out;
}
