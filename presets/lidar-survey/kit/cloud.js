// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * lidar-survey: the viewer. One WebGL2 renderer for every scene of the preset. A survey is a
 * cloud of measured points and nothing else: no surfaces, no textures, only where the laser came
 * back from. Each point is a small round bead coloured by one of the survey's colourings
 * (height, class, intensity, return number, hillshade of the bare ground, canopy height, change
 * between two flights), blended so one colouring can turn into another. Depth comes from
 * eye-dome shading: a point is darkened where its neighbours on screen lie nearer to the eye, so
 * edges and steps read without any light in the scene. Points that were measured a moment ago
 * glow; a cut plane can sweep through the cloud and switch it from one state to another (show
 * other classes, another colouring, the other flight); a slab can be lifted out and drawn again
 * side-on in a profile window.
 *
 *   const S = stage(canvas, { width, height });          // in once()
 *   const C = S.cloud(points);                            // from land.js, uploaded once
 *   const cam = S.camera({ at, az, el, dist, fov });
 *   S.render(cam, { clouds: [{ cloud: C, scan: {…}, a: {…}, b: {…}, cut: {…} }], look: {…} });
 *   S.project(cam, [x, y, z]) → [px, py, w]               // for the instruments
 *
 * Every frame is a pure function of its arguments: no state is carried from frame to frame.
 */
import { M, clamp, lin } from './m.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

// The colourings a point can take, in this order in the mode weights:
// a = [height, class, intensity, returns], b = [hillshade, change, canopy, plain]
const VS_PTS = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aA;   // class, intensity, return code, scan time
layout(location=2) in vec4 aB;   // hillshade, change (m), random, height above ground
uniform mat4 uVP;
uniform float uPx;               // px per metre at depth 1
uniform vec3 uSize;              // bead size (m), min px, max px
uniform vec2 uSizeK;             // bead size factor in state 0 and state 1
uniform vec4 uScan;              // now, glow length, on, reverse
uniform vec4 uA0, uB0, uA1, uB1; // colouring weights in state 0 and state 1
uniform float uClsA[8];
uniform float uClsB[8];
uniform vec3 uClsCol[8];
uniform vec3 uRetCol[4];
uniform vec3 uIntCol, uShadeLo, uShadeHi, uPlain, uHotCol, uFogCol;
uniform vec4 uCut;               // nx, nz, d, band   (state 1 where dot(n, xz) > d)
uniform float uCutGlow;
uniform float uMorph;            // 1: state 0 shows the earlier flight (y - change)
uniform vec4 uSlab;              // ax, az, bx, bz
uniform vec3 uSlabW;             // half width, highlight, dim others
uniform vec4 uRamp;              // height lo, hi, canopy hi, change span
uniform vec4 uFog;               // near, far, amount, texture
uniform float uGain;
uniform int uProfile;            // 1: the profile view: only the slab, side-on
uniform mat4 uProfVP;
uniform float uProfPx;
uniform sampler2D uRampTex;      // rows: height, canopy, change
out vec3 vCol; out float vHot; out float vDepth;

void hide() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vCol = vec3(0); vHot = 0.0; vDepth = 0.0; }

void main() {
  float st = aA.w;
  float acquired = uScan.z < 0.5 ? 1.0 : (uScan.w > 0.5 ? step(uScan.x, st) : step(st, uScan.x));
  if (acquired < 0.5) { hide(); return; }
  float s = dot(uCut.xy, aPos.xz) - uCut.z;
  float k = s > 0.0 ? 1.0 : 0.0;
  int cls = int(aA.x + 0.5);
  float vis = mix(uClsA[cls], uClsB[cls], k);
  if (aB.z >= vis) { hide(); return; }
  vec3 p = aPos;
  p.y -= aB.y * uMorph * (1.0 - k);

  // the slab
  vec2 ab = uSlab.zw - uSlab.xy;
  float L2 = max(dot(ab, ab), 1e-4);
  float t = dot(p.xz - uSlab.xy, ab) / L2;
  vec2 q = uSlab.xy + ab * clamp(t, 0.0, 1.0);
  float inSlab = step(length(p.xz - q), uSlabW.x) * step(0.0, t) * step(t, 1.0);
  if (uProfile == 1 && inSlab < 0.5) { hide(); return; }

  // colourings
  float h = clamp((p.y - uRamp.x) / max(uRamp.y - uRamp.x, 1e-3), 0.0, 1.0);
  vec3 cE = texture(uRampTex, vec2(0.002 + h * 0.996, 0.125)).rgb;
  vec3 cC = uClsCol[cls];
  vec3 cI = uIntCol * (0.18 + 0.95 * aA.y);
  vec3 cR = uRetCol[int(aA.z + 0.5)];
  vec3 cS = mix(uShadeLo, uShadeHi, aB.x);
  // the difference of two flights is laid over the relief: where nothing moved, the hillshade
  float dz = aB.y / uRamp.w;
  vec3 cD = texture(uRampTex, vec2(clamp(0.5 + 0.5 * dz, 0.002, 0.998), 0.625)).rgb;
  cD = mix(cS * 0.8, cD, smoothstep(0.05, 0.4, abs(dz)));
  vec3 cH = texture(uRampTex, vec2(clamp(aB.w / uRamp.z, 0.002, 0.998), 0.375)).rgb;
  vec4 wa = mix(uA0, uA1, k), wb = mix(uB0, uB1, k);
  float wsum = max(dot(wa, vec4(1)) + dot(wb, vec4(1)), 1e-3);
  vec3 col = (cE * wa.x + cC * wa.y + cI * wa.z + cR * wa.w + cS * wb.x + cD * wb.y + cH * wb.z + uPlain * wb.w) / wsum;
  // intensity gives every colouring its grain
  col *= mix(1.0, 0.56 + 0.75 * aA.y, uFog.w * (1.0 - wa.z / wsum));
  col *= uGain;

  // a moment after it is measured a point glows; so does the cut as it passes
  float age = uScan.w > 0.5 ? st - uScan.x : uScan.x - st;
  float hot = uScan.z * exp(-max(age, 0.0) / max(uScan.y, 1e-4));
  hot = max(hot, uCutGlow * exp(-abs(s) / max(uCut.w, 1e-3)));
  col = mix(col, uHotCol, clamp(hot * 0.85, 0.0, 1.0));
  col = mix(col * (1.0 - uSlabW.z), col * 1.35 + 0.06, inSlab * uSlabW.y);

  if (uProfile == 1) {
    float along = t * sqrt(L2);
    gl_Position = uProfVP * vec4(along, p.y, 0.0, 1.0);
    gl_PointSize = uProfPx;
    vCol = col; vHot = hot * 0.5; vDepth = 21.0;
    return;
  }
  vec4 c = uVP * vec4(p, 1.0);
  gl_Position = c;
  float w = max(c.w, 1e-3);
  float sk = mix(uSizeK.x, uSizeK.y, k);
  gl_PointSize = clamp(uSize.x * sk * uPx / w, uSize.y, uSize.z * sk) * (1.0 + 0.7 * hot);
  float f = smoothstep(uFog.x, uFog.y, w) * uFog.z;
  vCol = mix(col, uFogCol, f);
  vHot = hot;
  vDepth = log2(w) + 20.0;
}
`;

const FS_PTS = HEAD + `
in vec3 vCol; in float vHot; in float vDepth;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  o0 = vec4(vCol * (1.0 - 0.22 * r2), 1.0);
  o1 = vec4(vDepth, vHot, 0.0, 1.0);
}
`;

const VS_FULL = HEAD + `
layout(location=0) in vec2 aP;
void main() { gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }
`;

// eye-dome shading, the background, the glow of fresh points, the lens
const FS_FINAL = HEAD + `
uniform sampler2D uC, uD;
uniform vec2 uRes;
uniform int uSS;
uniform vec2 uEdl;               // strength, radius (px of the output)
uniform vec3 uBgTop, uBgBot, uBgGlow, uHotCol, uPanelCol;
uniform vec4 uLook;              // vignette, grain, fade, glow
uniform vec4 uPanel;             // x, y, w, h of the profile window in output px (GL y up)
uniform float uSeed;
out vec4 o;
float hsh(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
vec3 edl(ivec2 px, vec3 bg) {
  vec4 c = texelFetch(uC, px, 0);
  if (c.a < 0.5) return bg;
  float d = texelFetch(uD, px, 0).r;
  float r = uEdl.y * float(uSS);
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    ivec2 o = ivec2(round(vec2(cos(a), sin(a)) * r));
    vec4 n = texelFetch(uD, px + o, 0);
    if (n.r > 0.0) sum += max(0.0, d - n.r);
  }
  float shade = exp(-sum / 8.0 * 300.0 * uEdl.x);
  return c.rgb * shade;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 cuv = uv - 0.5;
  vec3 bg = mix(uBgBot, uBgTop, smoothstep(0.0, 1.0, uv.y));
  bg += uBgGlow * exp(-dot(cuv * vec2(1.0, 1.6), cuv * vec2(1.0, 1.6)) * 3.0);
  vec2 pp = gl_FragCoord.xy - uPanel.xy;
  float inPanel = step(0.0, pp.x) * step(0.0, pp.y) * step(pp.x, uPanel.z) * step(pp.y, uPanel.w);
  bg = mix(bg, uPanelCol, inPanel);
  vec3 col = vec3(0);
  ivec2 base = ivec2(gl_FragCoord.xy) * uSS;
  for (int y = 0; y < 4; y++) {
    if (y >= uSS) break;
    for (int x = 0; x < 4; x++) {
      if (x >= uSS) break;
      col += edl(base + ivec2(x, y), bg);
    }
  }
  col /= float(uSS * uSS);
  // the glow of what was just measured
  if (uLook.w > 0.0) {
    vec2 hs = vec2(textureSize(uD, 0));
    vec2 tuv = (gl_FragCoord.xy * float(uSS)) / hs;
    float g = 0.0;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 0.5236 + 0.26;
      float rr = (i % 2 == 0 ? 3.0 : 7.5) * float(uSS);
      g += texture(uD, tuv + vec2(cos(a), sin(a)) * rr / hs).g;
    }
    col += uHotCol * (g / 12.0) * uLook.w;
  }
  float v = 1.0 - uLook.x * smoothstep(0.35, 0.95, length(cuv * vec2(1.0, 0.85)) * 1.25);
  col *= v;
  col = mix(col, uBgBot * 0.6, uLook.z);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  col += (hsh(gl_FragCoord.xy + uSeed) - 0.5) * uLook.y;
  o = vec4(col, 1.0);
}
`;

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('lidar: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('lidar: EXT_color_buffer_float is not available');
  gl.getExtension('OES_texture_float_linear');
  return gl;
}
function program(gl, vs, fs, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`lidar ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`lidar ${name}: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}
function tex(gl, w, h, fmt) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

// ---------------------------------------------------------------- colourings

/** The survey's colour ramps, as stops [position, '#hex']. */
export const RAMPS = {
  // height: from the valley floor in deep teal through green to the warm white of the summits
  height: [[0, '#1a3f66'], [0.18, '#1d6b8a'], [0.4, '#2f9e8a'], [0.6, '#9fcb8c'], [0.8, '#ecd9a6'], [1, '#fffaf1']],
  // canopy height above the ground: dark moss to bright lime
  canopy: [[0, '#2a3b2c'], [0.25, '#2f6b45'], [0.55, '#4fa55c'], [0.8, '#a6d65b'], [1, '#f4f1a1']],
  // change between two flights: red where ground was lost, blue where it grew; where nothing
  // moved the points show the hillshade (the legend's grey middle)
  change: [[0, '#ff4d3d'], [0.3, '#f08a5d'], [0.47, '#9aa3a6'], [0.53, '#9aa3a6'], [0.7, '#5fa8e8'], [1, '#3d7bff']],
  // for legends only: the echo's strength and the hillshade, both in grey
  intensity: [[0, '#2b2a27'], [1, '#ece6da']],
  shade: [[0, '#1b2023'], [1, '#f3eee4']],
};
/** The class colours (ASPRS order is not kept; this is the preset's own): */
export const CLASS = { ground: 0, low: 1, high: 2, building: 3, water: 4, wire: 5, road: 6, other: 7 };
const CLASS_COL = ['#cfb68e', '#b5dd76', '#46a866', '#ec6f5a', '#4a9cf0', '#fff07a', '#868b90', '#e9e4da'];
const RET_COL = ['#c9ccd0', '#ff9a4d', '#ffd166', '#47b5ff'];
/** The colours of the classes and of the return numbers, for legends. */
export const CLASS_HEX = CLASS_COL, RETURN_HEX = RET_COL;

function sampleRamp(stops, t) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, ca] = stops[i], [b, cb] = stops[i + 1];
  const k = clamp((t - a) / Math.max(b - a, 1e-6));
  const A = lin(ca), B = lin(cb);
  return A.map((v, j) => v + (B[j] - v) * k);
}
/** A ramp as a CSS gradient (for the legend). */
export const rampCss = (name, dir = 'to top') => `linear-gradient(${dir}, ${RAMPS[name].map(([p, c]) => `${c} ${Math.round(p * 100)}%`).join(', ')})`;

// ---------------------------------------------------------------- the stage

const DEFAULT_LOOK = {
  bgTop: '#020405', bgBot: '#0a1114', bgGlow: '#06100f', hot: '#ffd2a8', fog: '#05090b', panel: '#060b0d',
  vignette: 0.5, grain: 0.018, fade: 0, glow: 0.9, edl: 0.55, edlR: 1.4, gain: 1,
};
const MODES = {
  height: [[1, 0, 0, 0], [0, 0, 0, 0]], class: [[0, 1, 0, 0], [0, 0, 0, 0]], intensity: [[0, 0, 1, 0], [0, 0, 0, 0]],
  returns: [[0, 0, 0, 1], [0, 0, 0, 0]], shade: [[0, 0, 0, 0], [1, 0, 0, 0]], change: [[0, 0, 0, 0], [0, 1, 0, 0]],
  canopy: [[0, 0, 0, 0], [0, 0, 1, 0]], plain: [[0, 0, 0, 0], [0, 0, 0, 1]],
};
/**
 * Colouring weights: a name ('height', 'class', 'intensity', 'returns', 'shade', 'change',
 * 'canopy', 'plain') or an object of names to weights, e.g. { height: 0.6, intensity: 0.4 },
 * so a colouring can cross-fade into the next.
 */
export function mode(m) {
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
  const add = (name, w) => { const [ma, mb] = MODES[name]; for (let i = 0; i < 4; i++) { a[i] += ma[i] * w; b[i] += mb[i] * w; } };
  if (typeof m === 'string') add(m, 1); else for (const [k, w] of Object.entries(m || { height: 1 })) add(k, w);
  return [a, b];
}
const CLS_NAMES = Object.keys(CLASS);
/** Class visibility: an object of class names to 0–1 (missing = 1), e.g. { high: 0, low: 0 }. */
export function classes(o = {}) { return CLS_NAMES.map(n => clamp(o[n] ?? o.all ?? 1)); }

/**
 * The renderer for one scene; make it in `once()`. `ss` renders that many samples per pixel
 * along each axis (2 = four), so the small beads stay round.
 */
export function stage(canvas, { width: W, height: H, seed = 'lidar', ss = 2 } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const u = Math.min(W, H) / 100;
  const F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
  const P = { pts: program(gl, VS_PTS, FS_PTS, 'points'), final: program(gl, VS_FULL, FS_FINAL, 'final') };
  const seedN = [...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000;
  const SW = W * ss, SH = H * ss;

  const unitBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // the point buffer: colour, and depth + glow
  const tC = tex(gl, SW, SH, gl.RGBA16F), tD = tex(gl, SW, SH, gl.RG32F);
  const depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, SW, SH);
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tC, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tD, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // the ramps, one row each
  const rampTex = (() => {
    const N = 256, rows = ['height', 'canopy', 'change', 'height'];
    const data = new Uint8Array(N * 4 * 4);
    rows.forEach((name, r) => {
      for (let i = 0; i < N; i++) {
        const c = sampleRamp(RAMPS[name], i / (N - 1)).map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
        data.set([c[0], c[1], c[2], 255], (r * N + i) * 4);
      }
    });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, N, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  })();
  const clsCol = new Float32Array(CLASS_COL.flatMap(lin)), retCol = new Float32Array(RET_COL.flatMap(lin));

  const S = { W, H, u, F, gl, ss };

  /** Upload a cloud from land.js ({ pos, a, b, n, … }); returns it with its GPU buffers. */
  S.cloud = (pc) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = (arr, loc, size) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, pc.n * size), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    buf(pc.pos, 0, 3); buf(pc.a, 1, 4); buf(pc.b, 2, 4);
    gl.bindVertexArray(null);
    return { ...pc, vao };
  };

  /**
   * The camera: orbits `at` at azimuth `az` and elevation `el` (radians), `dist` metres away.
   * `fov` in degrees (vertical); `shift` moves the picture in the frame ([x, y] in half-frames)
   * without turning the camera.
   */
  S.camera = ({ at = [0, 0, 0], az = 0, el = 0.5, dist = 100, fov = 35, shift = [0, 0], near = 0, far = 0 } = {}) => {
    const fy = fov * Math.PI / 180, aspect = W / H;
    const eye = [at[0] + dist * Math.sin(az) * Math.cos(el), at[1] + dist * Math.sin(el), at[2] + dist * Math.cos(az) * Math.cos(el)];
    const view = M.lookAt(eye, at, [0, 1, 0]);
    const proj = M.persp(fy, aspect, near || dist * 0.02, far || dist * 8);
    proj[8] = -shift[0]; proj[9] = -shift[1];
    const vp = M.mul(proj, view);
    return { eye, at, view, proj, vp, dist, az, el, fov, px: proj[5] * H / 2 };
  };

  /** A world point on screen: [x, y, w] in px (w > 0 when in front of the camera). */
  S.project = (cam, p) => {
    const m = cam.vp;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / w * 0.5 + 0.5) * W, (0.5 - y / w * 0.5) * H, w];
  };
  /** Metres per pixel at a world point (for the scale bar). */
  S.metresPerPx = (cam, p) => {
    const a = S.project(cam, p);
    return a[2] / cam.px;
  };
  /** An actor box for the review, clipped to the frame. */
  S.box = (x, y, w, h) => {
    const x0 = clamp(x, 0, W), y0 = clamp(y, 0, H), x1 = clamp(x + w, 0, W), y1 = clamp(y + h, 0, H);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.round(Math.max(1, x1 - x0)), h: Math.round(Math.max(1, y1 - y0)) };
  };
  /** The screen box of a set of world points. */
  S.bounds = (cam, pts) => {
    const s = pts.map(p => S.project(cam, p)).filter(p => p[2] > 0);
    if (!s.length) return { x: 0, y: 0, w: 1, h: 1 };
    const x = Math.min(...s.map(p => p[0])), y = Math.min(...s.map(p => p[1]));
    return { x, y, w: Math.max(...s.map(p => p[0])) - x, h: Math.max(...s.map(p => p[1])) - y };
  };

  const setCloud = (U, cam, c, L) => {
    const sc = c.scan || {};
    gl.uniform4f(U.uScan, sc.t ?? 1, sc.glow ?? 0.02, sc.on === false || sc.t === undefined ? 0 : 1, sc.reverse ? 1 : 0);
    const A = mode(c.a?.mode ?? c.mode ?? 'height'), B = mode(c.b?.mode ?? c.a?.mode ?? c.mode ?? 'height');
    gl.uniform4fv(U.uA0, A[0]); gl.uniform4fv(U.uB0, A[1]); gl.uniform4fv(U.uA1, B[0]); gl.uniform4fv(U.uB1, B[1]);
    const ca = classes(c.a?.classes ?? c.classes), cb = classes(c.b?.classes ?? c.a?.classes ?? c.classes);
    gl.uniform1fv(U.uClsA, ca); gl.uniform1fv(U.uClsB, cb);
    const cut = c.cut;
    if (cut) {
      const n = cut.normal || [1, 0], l = Math.hypot(n[0], n[1]) || 1;
      gl.uniform4f(U.uCut, n[0] / l, n[1] / l, cut.d ?? 0, cut.band ?? 2);
      gl.uniform1f(U.uCutGlow, cut.glow ?? 0.8);
    } else { gl.uniform4f(U.uCut, 1, 0, 1e9, 1); gl.uniform1f(U.uCutGlow, 0); }
    gl.uniform1f(U.uMorph, c.morph ? 1 : 0);
    const sl = c.slab;
    if (sl) { gl.uniform4f(U.uSlab, sl.a[0], sl.a[1], sl.b[0], sl.b[1]); gl.uniform3f(U.uSlabW, sl.half ?? 2, sl.highlight ?? 0, sl.dim ?? 0); } else { gl.uniform4f(U.uSlab, 0, 0, 1, 0); gl.uniform3f(U.uSlabW, -1, 0, 0); }
    const r = c.ramp || c.cloud.ramp || {};
    gl.uniform4f(U.uRamp, r.lo ?? 0, r.hi ?? 100, r.canopy ?? 35, r.change ?? 5);
    const fg = c.fog || [cam.dist * 0.9, cam.dist * 3.0, 0.75];
    gl.uniform4f(U.uFog, fg[0], fg[1], fg[2], c.texture ?? 0.7);
    gl.uniform1f(U.uGain, (c.gain ?? 1) * L.gain);
    const size = c.size ?? c.cloud.spacing ?? 0.5;
    gl.uniform3f(U.uSize, size, (c.minPx ?? 1.1) * ss, (c.maxPx ?? 7) * ss);
    gl.uniform2f(U.uSizeK, c.a?.size ?? 1, c.b?.size ?? c.a?.size ?? 1);
    gl.uniform3fv(U.uPlain, lin(c.plain || '#dfe6e8'));
  };

  /**
   * Draw a frame. `clouds`: [{ cloud, scan: { t, glow, reverse }, a: { mode, classes },
   * b: { mode, classes }, cut: { normal: [nx, nz], d, band, glow }, morph, slab: { a: [x, z],
   * b: [x, z], half, highlight, dim }, ramp: { lo, hi, canopy, change }, size, minPx, maxPx,
   * fog: [near, far, amount], gain }]. `profile`: { rect: [x, y, w, h] in px (top-left origin),
   * cloud index, s: [from, to] metres along the slab, y: [lo, hi] metres, px }. `look`: see
   * DEFAULT_LOOK.
   */
  S.render = (cam, { clouds = [], profile = null, look = {}, time = 0 } = {}) => {
    const L = { ...DEFAULT_LOOK, ...look };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, SW, SH);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    const U = P.pts.U;
    gl.useProgram(P.pts.p);
    gl.uniformMatrix4fv(U.uVP, false, cam.vp);
    gl.uniform1f(U.uPx, cam.px * ss);
    gl.uniform3fv(U.uClsCol, clsCol); gl.uniform3fv(U.uRetCol, retCol);
    gl.uniform3fv(U.uIntCol, lin('#ece6da')); gl.uniform3fv(U.uShadeLo, lin('#1b2023')); gl.uniform3fv(U.uShadeHi, lin('#f3eee4'));
    gl.uniform3fv(U.uHotCol, lin(L.hot)); gl.uniform3fv(U.uFogCol, lin(L.fog));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rampTex); gl.uniform1i(U.uRampTex, 0);
    gl.uniform1i(U.uProfile, 0);
    for (const c of clouds) {
      if (!c || !c.cloud || c.alpha === 0) continue;
      setCloud(U, cam, c, L);
      gl.bindVertexArray(c.cloud.vao);
      gl.drawArrays(gl.POINTS, 0, c.cloud.n);
    }
    // the profile window: cleared, then the slab drawn side-on
    let panel = [0, 0, 0, 0];
    if (profile && profile.show !== 0) {
      const c = clouds[profile.cloud ?? 0];
      const [px, py, pw, ph] = profile.rect;
      const gx = Math.round(px * ss), gy = Math.round((H - py - ph) * ss), gw = Math.round(pw * ss), gh = Math.round(ph * ss);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(gx, gy, gw, gh);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.viewport(gx, gy, gw, gh);
      const [s0, s1] = profile.s, [y0, y1] = profile.y;
      const o = M.id();
      o[0] = 2 / (s1 - s0); o[12] = -(s1 + s0) / (s1 - s0);
      o[5] = 2 / (y1 - y0); o[13] = -(y1 + y0) / (y1 - y0);
      o[10] = 1;
      setCloud(U, cam, { ...c, fog: [1e9, 2e9, 0] }, L);
      gl.uniform1i(U.uProfile, 1);
      gl.uniformMatrix4fv(U.uProfVP, false, o);
      gl.uniform1f(U.uProfPx, (profile.px ?? 2.0) * ss);
      gl.bindVertexArray(c.cloud.vao);
      gl.drawArrays(gl.POINTS, 0, c.cloud.n);
      gl.disable(gl.SCISSOR_TEST);
      gl.uniform1i(U.uProfile, 0);
      panel = [px, H - py - ph, pw, ph];
    }
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);

    // to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const F2 = P.final, V = F2.U;
    gl.useProgram(F2.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tC); gl.uniform1i(V.uC, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tD); gl.uniform1i(V.uD, 1);
    gl.uniform2f(V.uRes, W, H);
    gl.uniform1i(V.uSS, ss);
    gl.uniform2f(V.uEdl, L.edl, L.edlR);
    gl.uniform3fv(V.uBgTop, lin(L.bgTop)); gl.uniform3fv(V.uBgBot, lin(L.bgBot)); gl.uniform3fv(V.uBgGlow, lin(L.bgGlow));
    gl.uniform3fv(V.uHotCol, lin(L.hot)); gl.uniform3fv(V.uPanelCol, lin(L.panel));
    gl.uniform4f(V.uLook, L.vignette, L.grain, clamp(L.fade), L.glow);
    gl.uniform4fv(V.uPanel, panel);
    gl.uniform1f(V.uSeed, seedN + Math.floor(time * 30) * 7.31);
    gl.bindVertexArray(fullVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };

  return S;
}
