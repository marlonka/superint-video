// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * hologram-hud: the projector. One WebGL2 renderer for every scene of the preset: a hologram is
 * light without a surface, so nothing here hides anything else. Every object is drawn as glowing
 * edges, a thin film that lights up where it turns away from the eye (and in fine horizontal
 * slices, as if the light were stacked in layers) and sparks; all of it adds up in a float
 * buffer, so where light crosses light it burns towards white. A round emitter on a dark glossy
 * floor throws a cone of light; the floor mirrors what stands on it. Then the optics: a wide
 * bloom, a fringe of colour towards the edges, scan lines, grain, a vignette, and now and then a
 * torn row of the picture (a glitch at a fixed moment, never by chance).
 *
 *   const S = stage(canvas, { width, height });          // in once()
 *   const globe = S.model(models.globe());               // geometry, uploaded once
 *   const cam = S.camera({ at: [0, 1, 0], az, el, radius: 1.1 });
 *   S.render(cam, { items: [{ model: globe, time }], emitters: [{}] , look: {…} });
 *   S.project(cam, [x, y, z]) → [px, py, w]               // for the HUD
 *
 * Every frame is a pure function of its arguments: no state is carried from frame to frame.
 */
import { M, v3, clamp, hash, hash2, lin, TAU } from './m.js';

// ---------------------------------------------------------------- shaders

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const COMMON = `
uniform sampler2D uParts;
uniform mat4 uVP;
uniform vec3 uEye;
uniform vec3 uTint, uAccent, uHotC;
uniform vec4 uBuild;   // plane y, hot band, ghost level, direction (1 up, -1 down, 0 off)
uniform vec4 uFade;    // depth near, depth far, far brightness, mirror
uniform vec4 uSlice;   // slices per unit, strength, speed, time
uniform float uGain;
mat4 partM(int i) { return mat4(texelFetch(uParts, ivec2(0, i), 0), texelFetch(uParts, ivec2(1, i), 0), texelFetch(uParts, ivec2(2, i), 0), texelFetch(uParts, ivec2(3, i), 0)); }
vec4 partQ(int i) { return texelFetch(uParts, ivec2(4, i), 0); }
float built(vec3 w, out float edge) {
  edge = 0.0;
  if (uBuild.w == 0.0) return 1.0;
  float d = (uBuild.x - w.y) * uBuild.w;
  edge = d >= 0.0 ? exp(-d / max(uBuild.y, 1e-4)) : 0.0;
  return d >= 0.0 ? 1.0 : uBuild.z;
}
float depthK(vec3 w) { return mix(1.0, uFade.z, smoothstep(uFade.x, uFade.y, distance(w, uEye))); }
float mirrorK(vec3 w) { return uFade.w > 0.5 ? exp(w.y * 3.0) : 1.0; }
`;

const VS_LINE = HEAD + COMMON + `
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aA;
layout(location = 2) in vec3 aB;
layout(location = 3) in vec2 aPW;
uniform vec2 uRes;
uniform float uWidth;
out vec3 vW; out float vX; out float vHw; out float vWt;
flat out int vPart;
void main() {
  int id = int(aPW.x + 0.5);
  mat4 Mp = partM(id);
  vec3 wa = (Mp * vec4(aA, 1.0)).xyz, wb = (Mp * vec4(aB, 1.0)).xyz;
  if (uFade.w > 0.5) { wa.y = -wa.y; wb.y = -wb.y; }
  vec4 ca = uVP * vec4(wa, 1.0), cb = uVP * vec4(wb, 1.0);
  const float nearW = 0.02;
  if (ca.w < nearW && cb.w < nearW) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (ca.w < nearW) { float t = (nearW - ca.w) / (cb.w - ca.w); ca = mix(ca, cb, t); wa = mix(wa, wb, t); }
  if (cb.w < nearW) { float t = (nearW - cb.w) / (ca.w - cb.w); cb = mix(cb, ca, t); wb = mix(wb, wa, t); }
  vec2 sa = ca.xy / ca.w * uRes * 0.5, sb = cb.xy / cb.w * uRes * 0.5;
  vec2 d = sb - sa; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  vec4 q = partQ(id);
  float hw = uWidth * 0.5 * (1.0 + q.y * 0.6);
  float ext = hw + 1.0;
  vec2 s = mix(sa, sb, aCorner.x) + n * aCorner.y * ext + d * (aCorner.x * 2.0 - 1.0) * 0.35;
  vec4 c = mix(ca, cb, aCorner.x);
  gl_Position = vec4(s / (uRes * 0.5) * c.w, c.z, c.w);
  vW = mix(wa, wb, aCorner.x); vX = aCorner.y * ext; vHw = hw; vWt = aPW.y; vPart = id;
}`;
const FS_LINE = HEAD + COMMON + `
in vec3 vW; in float vX; in float vHw; in float vWt;
flat in int vPart;
uniform float uLineK;
out vec4 o;
void main() {
  vec4 q = partQ(vPart);
  float hw = max(vHw, 0.5);
  float a = 1.0 - smoothstep(hw - 0.5, hw + 0.75, abs(vX));
  a *= min(1.0, vHw / 0.5);
  float edge; float b = built(vW, edge);
  float m = mirrorK(vW);
  vec3 col = mix(uTint, uAccent, q.z);
  float k = vWt * q.x * b * depthK(vW) * m * uGain;
  vec3 c = col * k * (1.0 + q.y * 1.6) + uHotC * edge * 1.6 * q.x * m;
  o = vec4(c * a * uLineK, 0.0);
}`;

const VS_SKIN = HEAD + COMMON + `
layout(location = 0) in vec3 aP;
layout(location = 1) in vec3 aN;
layout(location = 2) in float aPart;
out vec3 vW; out vec3 vN;
flat out int vPart;
void main() {
  int id = int(aPart + 0.5);
  mat4 Mp = partM(id);
  vec4 w = Mp * vec4(aP, 1.0);
  vec3 n = mat3(Mp) * aN;
  if (uFade.w > 0.5) { w.y = -w.y; n.y = -n.y; }
  vW = w.xyz; vN = n; vPart = id;
  gl_Position = uVP * w;
}`;
const FS_SKIN = HEAD + COMMON + `
in vec3 vW; in vec3 vN;
flat in int vPart;
uniform vec4 uSkin;    // rim, slices, flat, hot band
out vec4 o;
void main() {
  vec4 q = partQ(vPart);
  vec3 N = normalize(vN), V = normalize(uEye - vW);
  float f = 1.0 - abs(dot(N, V));
  float rim = f * f * (0.35 + 0.65 * f);
  float s = vW.y * uSlice.x - uSlice.z * uSlice.w;
  float fw = max(fwidth(s), 1e-4);
  float dd = abs(fract(s + 0.5) - 0.5) / fw;
  float ln = 1.0 - smoothstep(0.35, 1.25, dd);
  ln = mix(ln, 0.3, smoothstep(0.18, 0.5, fw));
  float edge; float b = built(vW, edge);
  float m = mirrorK(vW);
  float k = (uSkin.x * rim + uSkin.y * uSlice.y * ln * (0.3 + 0.7 * rim) + uSkin.z) * q.x * b * depthK(vW) * m * uGain;
  vec3 col = mix(uTint, uAccent, q.z) * k * (1.0 + q.y * 1.4) + uHotC * edge * uSkin.w * q.x * m;
  o = vec4(col, 0.0);
}`;

const VS_DOT = HEAD + COMMON + `
layout(location = 0) in vec3 aP;
layout(location = 1) in vec2 aPS;
uniform float uPt;
uniform float uRefW;
out vec3 vW;
flat out int vPart;
void main() {
  int id = int(aPS.x + 0.5);
  vec4 w = partM(id) * vec4(aP, 1.0);
  if (uFade.w > 0.5) w.y = -w.y;
  vW = w.xyz; vPart = id;
  vec4 c = uVP * w;
  gl_Position = c;
  gl_PointSize = clamp(aPS.y * uPt * uRefW / max(c.w, 0.05), 1.0, 48.0);
}`;
const FS_DOT = HEAD + COMMON + `
in vec3 vW;
flat in int vPart;
uniform float uDotK;
out vec4 o;
void main() {
  vec4 q = partQ(vPart);
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.2) - 0.04;
  float edge; float b = built(vW, edge);
  float m = mirrorK(vW);
  vec3 col = mix(uTint, uAccent, q.z) * (1.0 + q.y) * q.x * b * depthK(vW) * m * uGain + uHotC * edge * q.x * m;
  o = vec4(col * max(a, 0.0) * uDotK * 2.2, 0.0);
}`;

// Words as a hologram: the same flat picture of the words in several layers one behind the
// other. The front layer shows the letters filled in fine slices, the rest only their outlines,
// so from the side the letters have walls of stacked light.
const VS_WORDS = HEAD + COMMON + `
layout(location = 0) in vec2 aQ;
uniform mat4 uM;
uniform vec2 uSize;
uniform float uDepth;
uniform int uLayers;
out vec2 vUV; out vec3 vW;
flat out int vI;
void main() {
  int i = gl_InstanceID;
  float z = uDepth * (0.5 - float(i) / float(max(uLayers - 1, 1)));
  vec4 w = uM * vec4((aQ.x - 0.5) * uSize.x, (aQ.y - 0.5) * uSize.y, z, 1.0);
  if (uFade.w > 0.5) w.y = -w.y;
  vUV = vec2(aQ.x, 1.0 - aQ.y); vW = w.xyz; vI = i;
  gl_Position = uVP * w;
}`;
const FS_WORDS = HEAD + COMMON + `
in vec2 vUV; in vec3 vW;
flat in int vI;
uniform sampler2D uTex;
uniform int uLayers;
uniform vec4 uWordK;   // front fill, front line, back line, inner line
uniform float uAlpha;
out vec4 o;
void main() {
  vec4 t = texture(uTex, vUV);
  float fill = t.r, ln = t.g, em = t.b;
  float s = vW.y * uSlice.x * 1.6 - uSlice.z * uSlice.w;
  float fw = max(fwidth(s), 1e-4);
  float dd = abs(fract(s + 0.5) - 0.5) / fw;
  float sl = 1.0 - smoothstep(0.35, 1.25, dd);
  sl = mix(sl, 0.3, smoothstep(0.18, 0.5, fw));
  float k;
  if (vI == 0) k = uWordK.x * fill * (0.35 + 0.65 * sl) + uWordK.y * ln;
  else if (vI == uLayers - 1) k = uWordK.z * ln;
  else k = uWordK.w * ln;
  float edge; float b = built(vW, edge);
  float m = mirrorK(vW);
  vec3 col = mix(uTint, uAccent, em) * k * b * uAlpha * m * uGain + uHotC * edge * (fill * 0.2 + ln * 0.6) * uAlpha * m;
  o = vec4(col, 0.0);
}`;

// The room: a dark, glossy floor with a fine grid, pools of light under the emitters and the
// beams themselves, integrated along each ray through a cone that widens upwards.
const VS_FULL = HEAD + `
layout(location = 0) in vec2 aQ;
void main() { gl_Position = vec4(aQ * 2.0 - 1.0, 0.0, 1.0); }`;
const FS_ROOM = HEAD + `
uniform mat4 uInvVP;
uniform vec3 uEye, uTint;
uniform vec2 uRes;
uniform vec4 uEmA[3];   // x, z, r0, power
uniform vec4 uEmB[3];   // r1, height, floor light, seed
uniform int uEmN;
uniform vec4 uFloor;    // cell, grid, reach, time
out vec4 o;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float beam(vec3 ro, vec3 rd, vec4 A, vec4 B) {
  vec3 p0 = ro - vec3(A.x, 0.0, A.y);
  float r0 = A.z, r1 = B.x, h = B.y, k = (r1 - r0) / h;
  float R = max(r0, r1) * 1.03;
  float a = rd.x * rd.x + rd.z * rd.z;
  if (a < 1e-6) return 0.0;
  float b = 2.0 * (p0.x * rd.x + p0.z * rd.z), c = p0.x * p0.x + p0.z * p0.z - R * R;
  float disc = b * b - 4.0 * a * c;
  if (disc <= 0.0) return 0.0;
  float sq = sqrt(disc);
  float t0 = (-b - sq) / (2.0 * a), t1 = (-b + sq) / (2.0 * a);
  if (abs(rd.y) > 1e-5) {
    float ya = -p0.y / rd.y, yb = (h - p0.y) / rd.y;
    t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb));
  } else if (p0.y < 0.0 || p0.y > h) return 0.0;
  t0 = max(t0, 0.0);
  if (t1 <= t0) return 0.0;
  const int N = 14;
  float dt = (t1 - t0) / float(N);
  float j = hash12(gl_FragCoord.xy);
  float acc = 0.0;
  for (int i = 0; i < N; i++) {
    vec3 p = p0 + rd * (t0 + (float(i) + j) * dt);
    float rad = r0 + k * p.y;
    float rr = length(p.xz) / rad;
    float inside = 1.0 - smoothstep(0.93, 1.02, rr);
    float wall = smoothstep(0.45, 1.0, rr);
    float yy = p.y / h;
    float fall = exp(-yy * 2.6) * (1.0 - smoothstep(0.45, 1.0, yy));
    float ang = atan(p.z, p.x);
    float streak = 0.6 + 0.4 * sin(ang * 9.0 + B.w + p.y * 1.7) * sin(ang * 5.0 - B.w * 1.7 - p.y * 0.9 + uFloor.w * 0.35);
    acc += inside * (0.42 + 0.58 * wall * wall) * fall * streak;
  }
  return acc * dt * A.w;
}
void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec4 pa = uInvVP * vec4(ndc, -1.0, 1.0), pb = uInvVP * vec4(ndc, 1.0, 1.0);
  pa /= pa.w; pb /= pb.w;
  vec3 ro = uEye, rd = normalize(pb.xyz - pa.xyz);
  vec3 c = vec3(0.0);
  if (rd.y < 0.0) {
    float t = -ro.y / rd.y;
    vec3 p = ro + rd * t;
    vec2 g = p.xz / uFloor.x;
    vec2 fw = max(fwidth(g), vec2(1e-4));
    vec2 gd = abs(fract(g + 0.5) - 0.5) / fw;
    float ln = 1.0 - min(1.0, min(gd.x, gd.y) * 0.85);
    ln *= 1.0 - smoothstep(0.12, 0.45, max(fw.x, fw.y));
    float reach = exp(-dot(p.xz, p.xz) / (uFloor.z * uFloor.z));
    c += uTint * ln * uFloor.y * reach;
    for (int i = 0; i < 3; i++) {
      if (i >= uEmN) break;
      vec2 d = p.xz - uEmA[i].xy;
      float r2 = dot(d, d) / (uEmA[i].z * uEmA[i].z);
      c += uTint * uEmB[i].z * uEmA[i].w * (exp(-r2 * 0.55) * 0.5 + exp(-r2 * 0.12) * 0.18);
    }
  }
  for (int i = 0; i < 3; i++) {
    if (i >= uEmN) break;
    c += uTint * beam(ro, rd, uEmA[i], uEmB[i]);
  }
  o = vec4(c, 0.0);
}`;

const FS_DOWN = HEAD + `
uniform sampler2D uT;
uniform vec2 uOut, uTexel;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 c = texture(uT, uv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uT, uv + uTexel * vec2(1.0, -1.0)).rgb
         + texture(uT, uv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uT, uv + uTexel * vec2(1.0, 1.0)).rgb;
  c = c * 0.18 + texture(uT, uv).rgb * 0.28;
  o = vec4(c, 1.0);
}`;
const FS_UP = HEAD + `
uniform sampler2D uSmall, uCur;
uniform vec2 uOut, uTexel;
uniform float uK;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 s = texture(uSmall, uv).rgb * 4.0;
  s += (texture(uSmall, uv + vec2(uTexel.x, 0.0)).rgb + texture(uSmall, uv - vec2(uTexel.x, 0.0)).rgb + texture(uSmall, uv + vec2(0.0, uTexel.y)).rgb + texture(uSmall, uv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  s += texture(uSmall, uv + uTexel).rgb + texture(uSmall, uv - uTexel).rgb + texture(uSmall, uv + vec2(uTexel.x, -uTexel.y)).rgb + texture(uSmall, uv + vec2(-uTexel.x, uTexel.y)).rgb;
  o = vec4(texture(uCur, uv).rgb + s / 16.0 * uK, 1.0);
}`;
const FS_FINAL = HEAD + `
uniform sampler2D uHdr, uBloom;
uniform vec2 uRes;
uniform float uBloomK, uExp, uCA, uScan, uGrain, uVig, uFadeOut, uStep, uRoll;
uniform vec4 uGlitch;   // y0, y1 (0..1 from the top), shift (uv), strength
uniform vec3 uBgTop, uBgBot, uTint;
out vec4 o;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 at(vec2 uv) { return texture(uHdr, uv).rgb + texture(uBloom, uv).rgb * uBloomK; }
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = fc / uRes;
  float yTop = 1.0 - uv.y;
  float g = 0.0;
  if (uGlitch.w > 0.0 && yTop > uGlitch.x && yTop < uGlitch.y) {
    g = uGlitch.w;
    float row = floor(yTop * uRes.y / 6.0);
    uv.x += uGlitch.z * (0.6 + 0.8 * hash12(vec2(row, uStep)));
  }
  vec2 d = uv - 0.5;
  float aspect = uRes.x / uRes.y;
  float ca = uCA * (1.0 + g * 6.0) / uRes.x;
  vec2 off = d * vec2(1.0, aspect) * ca * 2.2 + vec2(ca * g * 3.0, 0.0);
  vec3 c = vec3(at(uv + off).r, at(uv).g, at(uv - off).b);
  // the room behind: a deep blue-green, lighter towards the floor's horizon
  c += mix(uBgBot, uBgTop, smoothstep(0.0, 1.0, uv.y));
  // a slow brighter band rolling down the picture, as on a projected image
  float roll = fract(yTop * 0.9 - uRoll);
  c *= 1.0 + 0.05 * smoothstep(0.0, 0.08, roll) * (1.0 - smoothstep(0.08, 0.3, roll));
  c = 1.0 - exp(-c * uExp);
  c *= 1.0 - uScan * (0.5 + 0.5 * cos(fc.y * 2.0943951));
  float r = length(d * vec2(aspect, 1.0)) / length(vec2(aspect, 1.0) * 0.5);
  c *= 1.0 - uVig * smoothstep(0.35, 1.05, r);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (hash12(fc + uStep * 17.31) - 0.5) * uGrain;
  c *= 1.0 - uFadeOut;
  o = vec4(c, 1.0);
}`;

// ---------------------------------------------------------------- GL helpers

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('hologram: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('hologram: EXT_color_buffer_float is not available');
  gl.getExtension('OES_texture_float_linear');
  return gl;
}
function program(gl, vs, fs, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`hologram ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`hologram ${name}: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}
function target(gl, w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}

// ---------------------------------------------------------------- the stage

const DEFAULT_LOOK = {
  tint: '#56dcff', accent: '#ffbf4d', hot: '#dffcff',
  exposure: 1.15, bloom: 1.1, ca: 1.6, scan: 0.07, grain: 0.022, vignette: 0.55,
  bgTop: '#03090d', bgBot: '#061218', fade: 0, gain: 1, glitch: null,
  linesK: 1, skinK: 1, dotsK: 1, width: 1.5, skinLook: [0.55, 0.24, 0.012, 1.2], slices: 26, sliceSpeed: 0.12,
  floor: { cell: 0.25, grid: 0.05, reach: 3.2 },
};

/**
 * The renderer for one scene; make it in `once()`. Returns S with W, H, u (1 vmin in px), F
 * ({wide, tall, square}), model(), words(), camera(), render(), project(), partBox(), box().
 */
export function stage(canvas, { width: W, height: H, seed = 'holo' } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const u = Math.min(W, H) / 100;
  const F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
  const P = {
    line: program(gl, VS_LINE, FS_LINE, 'line'), skin: program(gl, VS_SKIN, FS_SKIN, 'skin'), dot: program(gl, VS_DOT, FS_DOT, 'dot'),
    words: program(gl, VS_WORDS, FS_WORDS, 'words'), room: program(gl, VS_FULL, FS_ROOM, 'room'),
    down: program(gl, VS_FULL, FS_DOWN, 'down'), up: program(gl, VS_FULL, FS_UP, 'up'), final: program(gl, VS_FULL, FS_FINAL, 'final'),
  };
  const seedN = [...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000;

  // a unit quad (two triangles as a strip) for lines, words and full-screen passes
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const unitBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  // the part table: 5 texels a part (matrix columns, then alpha, hot, accent, spare)
  const partTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, partTex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const hdr = target(gl, W, H);
  const levels = [];
  for (let w = W >> 1, h = H >> 1, i = 0; i < 6 && w >= 8 && h >= 8; i++, w >>= 1, h >>= 1) levels.push({ down: target(gl, w, h), up: target(gl, w, h) });
  const sync = new Uint8Array(4);

  const S = { W, H, u, F, gl };

  /** Uploads a model (from models.js) once; returns a handle for items. */
  S.model = def => {
    const d = def.data;
    const h = { def, parts: d.parts, index: d.index, anchors: d.anchors, n: d.parts.length };
    if (d.seg.length) {
      h.lineVao = gl.createVertexArray(); gl.bindVertexArray(h.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.seg, gl.STATIC_DRAW);
      [[1, 3, 0], [2, 3, 12], [3, 2, 24]].forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(loc, 1); });
      h.lines = d.seg.length / 8;
    }
    if (d.tri.length) {
      h.skinVao = gl.createVertexArray(); gl.bindVertexArray(h.skinVao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.tri, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, off); });
      h.tris = d.tri.length / 7;
    }
    if (d.pts.length) {
      h.dotVao = gl.createVertexArray(); gl.bindVertexArray(h.dotVao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.pts, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 2, 12]].forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 20, off); });
      h.dots = d.pts.length / 5;
    }
    gl.bindVertexArray(null);
    return h;
  };

  // a buffer for sparks that move every frame (dust in the beams)
  const dynBuf = gl.createBuffer();
  const dynVao = gl.createVertexArray(); gl.bindVertexArray(dynVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);

  const wordsVao = gl.createVertexArray(); gl.bindVertexArray(wordsVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  /**
   * Words as a hologram plate: `lines` ([{text, em}] runs per line, or plain strings) set in
   * `font` (CSS, px) on a canvas `w` × `h` px, centred. Red is the fill, green the outline, blue
   * marks emphasized runs. Cached by its key; returns {tex, w, h, aspect}.
   */
  const wordCache = new Map();
  S.words = (key, draw, w, h) => {
    if (wordCache.has(key)) return wordCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    draw(g, w, h);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const it = { tex, w, h, aspect: w / h };
    wordCache.set(key, it);
    return it;
  };

  /**
   * Words as a hologram plate (for S.render's `words`): `text` with *emphasis*, set in Geist in
   * capitals, wrapped into at most `maxLines` balanced lines that fit a box `aspect` times as
   * wide as high, on a texture `px` wide. Returns {words, size: [w, h] for a plate 1 wide,
   * lines}; scale size by the plate's width in the world.
   */
  S.plate = (text, { maxLines = 3, aspect = 3, weight = 700, upper = true, track = 0.04, lh = 1.02, px = 2048, family = "'Geist', sans-serif" } = {}) => {
    const key = `${text}|${maxLines}|${aspect}|${weight}|${upper}|${track}|${px}|${family}`;
    if (plates.has(key)) return plates.get(key);
    const src = String(text || ' ');
    const cased = upper ? src.toLocaleUpperCase(document.documentElement.lang || 'de') : src;
    // runs of [word, emphasized]
    const words = [];
    cased.split(/(\*[^*]+\*)/).forEach(part => {
      const em = /^\*[^*]+\*$/.test(part);
      (em ? part.slice(1, -1) : part).split(/\s+/).forEach(w => { if (w) words.push({ w, em }); });
    });
    if (!words.length) words.push({ w: ' ', em: false });
    const g = document.createElement('canvas').getContext('2d');
    const fontAt = fs => `${weight} ${fs}px ${family}`;
    const width = (list, fs) => { g.font = fontAt(fs); g.letterSpacing = `${track * fs}px`; return g.measureText(list.map(x => x.w).join(' ')).width; };
    // greedy wrap at width limit
    const wrap = (fs, limit) => {
      const lines = [[]];
      for (const w of words) {
        const cur = lines[lines.length - 1];
        if (cur.length && width([...cur, w], fs) > limit) lines.push([w]); else cur.push(w);
      }
      return lines;
    };
    const TW = px, boxH = px / aspect;
    let fs = px * 0.3, lines = wrap(fs, TW * 0.94);
    for (let i = 0; i < 80; i++) {
      lines = wrap(fs, TW * 0.94);
      const wide = Math.max(...lines.map(l => width(l, fs)));
      if (lines.length <= maxLines && wide <= TW * 0.94 && lines.length * fs * lh <= boxH) break;
      fs *= 0.95;
    }
    // balance: the narrowest limit that keeps the same number of lines
    let lo = 0, hi = TW * 0.94;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (wrap(fs, mid).length <= lines.length) hi = mid; else lo = mid; }
    lines = wrap(fs, hi + 1);
    const TH = Math.ceil(lines.length * fs * lh + fs * 0.5);
    const it = S.words(key, (c, w, h) => {
      c.font = fontAt(fs); c.letterSpacing = `${track * fs}px`; c.textBaseline = 'alphabetic';
      c.globalCompositeOperation = 'lighter';
      const asc = fs * 0.72;
      lines.forEach((line, li) => {
        const lw = width(line, fs);
        let x = (w - lw) / 2;
        const y = fs * 0.25 + li * fs * lh + (fs * lh - asc) / 2 + asc;
        line.forEach((wd, wi) => {
          const str = wd.w + (wi < line.length - 1 ? ' ' : '');
          c.font = fontAt(fs);
          c.fillStyle = wd.em ? 'rgb(255 0 255)' : 'rgb(255 0 0)';
          c.fillText(wd.w, x, y);
          c.lineWidth = Math.max(2, fs * 0.04); c.lineJoin = 'round';
          c.strokeStyle = wd.em ? 'rgb(0 255 255)' : 'rgb(0 255 0)';
          c.strokeText(wd.w, x, y);
          x += width([{ w: str }], fs) + (wi < line.length - 1 ? 0 : 0);
        });
      });
    }, TW, TH);
    const res = { words: it, size: [1, TH / TW], lines: lines.map(l => l.map(x => x.w).join(' ')), fs, TW, TH };
    plates.set(key, res);
    return res;
  };
  const plates = new Map();

  /**
   * The camera: orbits `at` at azimuth `az` and elevation `el` (radians), `dist` away or far
   * enough that a ball of `radius` fills `fill` of the frame's short side. `fov` in degrees
   * (vertical), `shift` moves the picture in the frame ([x, y] in half-frames, + right/up)
   * without turning the camera, so a hologram can stand left or right of centre unbent.
   */
  S.camera = ({ at = [0, 1, 0], az = 0, el = 0.2, dist = 0, radius = 1, fill = 0.8, fov = 30, shift = [0, 0], roll = 0 } = {}) => {
    const fy = fov * Math.PI / 180, aspect = W / H;
    const fx = 2 * Math.atan(Math.tan(fy / 2) * aspect);
    const d = dist || radius / Math.sin(Math.min(fy, fx) / 2 * fill);
    const eye = [at[0] + d * Math.sin(az) * Math.cos(el), at[1] + d * Math.sin(el), at[2] + d * Math.cos(az) * Math.cos(el)];
    const up = roll ? [Math.sin(roll), Math.cos(roll), 0] : [0, 1, 0];
    const view = M.lookAt(eye, at, up);
    const proj = M.persp(fy, aspect, 0.05, 60);
    proj[8] = -shift[0]; proj[9] = -shift[1];
    const vp = M.mul(proj, view);
    return { eye, at, view, proj, vp, inv: M.invert(vp), dist: d, az, el, fov };
  };

  /** A world point on screen: [x, y, w] in px (w > 0 when in front of the camera). */
  S.project = (cam, p) => {
    const m = cam.vp;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / w * 0.5 + 0.5) * W, (0.5 - y / w * 0.5) * H, w];
  };

  // The world matrix of every part of an item, and its parameters (alpha, hot, accent).
  function resolve(it) {
    const h = it.model, n = h.n;
    const rig = h.def.rig ? h.def.rig(it.time ?? 0, it) : {};
    const base = it.matrix || M.id();
    const e = it.explode || 0;
    const mats = new Array(n), q = new Array(n);
    for (let i = 0; i < n; i++) {
      const part = h.parts[i], o = it.parts?.[part.name] || {};
      let m = rig[part.name] || null;
      if (o.m) m = m ? M.mul(o.m, m) : o.m;
      const ex = (o.explode ?? e);
      if (ex) { const v = part.explode; const t = M.T(v[0] * ex, v[1] * ex, v[2] * ex); m = m ? M.mul(t, m) : t; }
      mats[i] = m ? M.mul(base, m) : base;
      q[i] = [(o.alpha ?? 1) * (it.alpha ?? 1), o.hot ?? 0, o.accent ?? 0, 0];
    }
    return { mats, q };
  }
  S.resolve = resolve;

  /**
   * The screen box of a part (or of several, or the whole item with no name) for a lock-on:
   * {x, y, w, h, cx, cy} in px, from its 3D box under the item's current transforms.
   */
  S.partBox = (cam, it, names = null) => {
    const { mats } = resolve(it);
    const h = it.model;
    const list = names == null ? h.parts.map((_, i) => i) : (Array.isArray(names) ? names : [names]).map(nm => h.index.get(nm)).filter(i => i != null);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of list) {
      const p = h.parts[i];
      if (!(p.max[0] >= p.min[0])) continue;
      for (let k = 0; k < 8; k++) {
        const c = [k & 1 ? p.max[0] : p.min[0], k & 2 ? p.max[1] : p.min[1], k & 4 ? p.max[2] : p.min[2]];
        const s = S.project(cam, M.point(mats[i], c));
        if (s[2] <= 0) continue;
        x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]);
      }
    }
    if (x0 === Infinity) return { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  /** A named anchor of an item on screen (follows its part's transform). */
  S.anchor = (cam, it, name) => {
    const a = it.model.anchors[name];
    if (!a) return null;
    const { mats } = resolve(it);
    const i = it.model.index.get(a.part);
    const w = M.point(mats[i], a.p);
    const s = S.project(cam, w);
    return { x: s[0], y: s[1], w: s[2], world: w };
  };
  /** An actor box for the review, clipped to the frame. */
  S.box = (x, y, w, h) => {
    const x0 = clamp(x, 0, W), y0 = clamp(y, 0, H), x1 = clamp(x + w, 0, W), y1 = clamp(y + h, 0, H);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.round(Math.max(1, x1 - x0)), h: Math.round(Math.max(1, y1 - y0)) };
  };

  // ------------------------------------------------------------ drawing

  const setCommon = (U, cam, L, it, mirror) => {
    gl.uniformMatrix4fv(U.uVP, false, cam.vp);
    gl.uniform3fv(U.uEye, cam.eye);
    gl.uniform3fv(U.uTint, L.tintL); gl.uniform3fv(U.uAccent, L.accentL); gl.uniform3fv(U.uHotC, L.hotL);
    const b = it.build;
    gl.uniform4f(U.uBuild, b ? b.y : 0, b ? (b.band ?? 0.06) : 0.06, b ? (b.ghost ?? 0) : 0, b ? (b.dir ?? 1) : 0);
    const df = it.depth || [cam.dist * 0.75, cam.dist * 1.35, 0.4];
    gl.uniform4f(U.uFade, df[0], df[1], df[2], mirror ? 1 : 0);
    gl.uniform4f(U.uSlice, it.slices ?? L.slices, it.sliceK ?? 1, L.sliceSpeed, L.time);
    gl.uniform1f(U.uGain, L.gainNow * (mirror ? (it.reflect ?? 0.16) : 1));
  };
  const uploadParts = (it) => {
    const { mats, q } = resolve(it);
    const n = mats.length, data = new Float32Array(n * 20);
    for (let i = 0; i < n; i++) { data.set(mats[i], i * 20); data.set(q[i], i * 20 + 16); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, partTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 5, n, 0, gl.RGBA, gl.FLOAT, data);
  };

  function drawItem(cam, L, it, mirror) {
    const h = it.model;
    uploadParts(it);
    const show = k => (it[k] ?? 1) * (L[k + 'K'] ?? 1);
    if (h.skinVao && show('skin') > 0) {
      const { p, U } = P.skin; gl.useProgram(p); setCommon(U, cam, L, it, mirror);
      gl.uniform1i(U.uParts, 0);
      const s = it.skinLook || L.skinLook;
      gl.uniform4f(U.uSkin, s[0] * show('skin'), s[1] * show('skin'), s[2] * show('skin'), s[3]);
      gl.bindVertexArray(h.skinVao); gl.drawArrays(gl.TRIANGLES, 0, h.tris);
    }
    if (h.lineVao && show('lines') > 0) {
      const { p, U } = P.line; gl.useProgram(p); setCommon(U, cam, L, it, mirror);
      gl.uniform1i(U.uParts, 0);
      gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uWidth, (it.width ?? L.width) * u / 10.8);
      gl.uniform1f(U.uLineK, show('lines'));
      gl.bindVertexArray(h.lineVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, h.lines);
    }
    if (h.dotVao && show('dots') > 0) {
      const { p, U } = P.dot; gl.useProgram(p); setCommon(U, cam, L, it, mirror);
      gl.uniform1i(U.uParts, 0);
      gl.uniform1f(U.uPt, 3.2 * u / 10.8); gl.uniform1f(U.uRefW, cam.dist); gl.uniform1f(U.uDotK, show('dots'));
      gl.bindVertexArray(h.dotVao); gl.drawArrays(gl.POINTS, 0, h.dots);
    }
  }
  function drawWords(cam, L, it, mirror) {
    const { p, U } = P.words; gl.useProgram(p);
    // the plate has no parts: an identity part table keeps the shared uniforms happy
    setCommon(U, cam, L, it, mirror);
    gl.uniformMatrix4fv(U.uM, false, it.matrix || M.id());
    gl.uniform2f(U.uSize, it.size[0], it.size[1]);
    gl.uniform1f(U.uDepth, it.depth3 ?? 0.08);
    const layers = it.layers ?? 9;
    gl.uniform1i(U.uLayers, layers);
    const k = it.wordK || [0.8, 0.85, 0.4, 0.07];
    gl.uniform4f(U.uWordK, k[0], k[1], k[2], k[3]);
    gl.uniform1f(U.uAlpha, it.alpha ?? 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, it.words.tex); gl.uniform1i(U.uTex, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(wordsVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, layers);
  }
  function drawDust(cam, L, emitters) {
    const all = [];
    emitters.forEach((e, ei) => {
      const n = e.dust ?? 160, x = e.x ?? 0, z = e.z ?? 0, r0 = (e.r0 ?? 0.9), r1 = e.r1 ?? 1.15, hh = e.height ?? 2.2;
      for (let i = 0; i < n; i++) {
        const s1 = hash(i * 3.1 + ei * 17 + seedN), s2 = hash(i * 7.7 + 1.3 + ei * 5), s3 = hash(i * 1.9 + 4.1 + ei * 3), s4 = hash(i * 5.3 + 9.2);
        const sp = 0.05 + 0.1 * s3;
        const y = ((s1 + L.time * sp / hh) % 1) * hh;
        const a = s2 * TAU + L.time * (0.1 + 0.2 * s4) * (s4 > 0.5 ? 1 : -1);
        const rr = (r0 + (r1 - r0) * y / hh) * Math.sqrt(s3) * 0.95;
        const tw = 0.5 + 0.5 * Math.sin(L.time * (2 + 3 * s4) + s1 * 40);
        const life = Math.sin(Math.PI * y / hh);
        all.push(x + rr * Math.cos(a), y, z + rr * Math.sin(a), 0, (0.35 + 0.65 * s4) * tw * life * (e.power ?? 1) * (e.dustK ?? 1));
      }
    });
    if (!all.length) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW);
    // one part: identity
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, partTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 5, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([...M.id(), 0.8, 0, 0, 0]));
    const { p, U } = P.dot; gl.useProgram(p); setCommon(U, cam, L, {}, false);
    gl.uniform1i(U.uParts, 0);
    gl.uniform1f(U.uPt, 2.4 * u / 10.8); gl.uniform1f(U.uRefW, cam.dist); gl.uniform1f(U.uDotK, 1);
    gl.bindVertexArray(dynVao); gl.drawArrays(gl.POINTS, 0, all.length / 5);
  }

  /**
   * Draws one frame. `items`: [{model, matrix, time, parts: {name: {m, alpha, hot, accent,
   * explode}}, alpha, explode, build: {y, band, ghost, dir}, lines, skin, dots, reflect, width}],
   * `words`: [{words, matrix, size: [w, h], depth3, layers, alpha, build}], `emitters`: [{x, z,
   * r0, r1, height, power, floor, dust}], `look`: overrides of the defaults above, `time`.
   */
  S.render = (cam, { items = [], words = [], emitters = [], look = {}, time = 0 } = {}) => {
    const L = { ...DEFAULT_LOOK, ...look, floor: { ...DEFAULT_LOOK.floor, ...(look.floor || {}) } };
    L.tintL = lin(L.tint); L.accentL = lin(L.accent); L.hotL = lin(L.hot);
    L.time = time;
    // the projection breathes a little (12 steps a second)
    const st = Math.floor(time * 12 + 1e-6);
    L.gainNow = L.gain * (1 + 0.035 * (hash2(st, seedN) - 0.5) + 0.02 * Math.sin(time * 7.3));

    gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.f); gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);

    // the room: floor and beams
    {
      const { p, U } = P.room; gl.useProgram(p);
      gl.uniformMatrix4fv(U.uInvVP, false, cam.inv); gl.uniform3fv(U.uEye, cam.eye); gl.uniform3fv(U.uTint, L.tintL);
      gl.uniform2f(U.uRes, W, H);
      const A = new Float32Array(12), B = new Float32Array(12);
      emitters.slice(0, 3).forEach((e, i) => {
        A.set([e.x ?? 0, e.z ?? 0, e.r0 ?? 0.9, (e.power ?? 1) * (e.beam ?? 1) * 0.36], i * 4);
        B.set([e.r1 ?? 1.15, e.height ?? 2.2, (e.floor ?? 1) * 0.5, i * 2.3 + seedN * 0.01], i * 4);
      });
      gl.uniform4fv(U.uEmA, A); gl.uniform4fv(U.uEmB, B); gl.uniform1i(U.uEmN, Math.min(3, emitters.length));
      gl.uniform4f(U.uFloor, L.floor.cell, L.floor.grid, L.floor.reach, time);
      gl.bindVertexArray(fullVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // reflections first (they are faint), then the light itself
    for (const it of items) if ((it.reflect ?? 0.16) > 0 && it.model) drawItem(cam, L, it, true);
    for (const it of words) if ((it.reflect ?? 0.16) > 0) drawWords(cam, L, it, true);
    for (const it of items) if (it.model) drawItem(cam, L, it, false);
    for (const it of words) drawWords(cam, L, it, false);
    if (emitters.length) drawDust(cam, L, emitters);
    gl.disable(gl.BLEND);

    // bloom: down the chain, then up again, each level adding the one below it
    const full = (prog, out) => { gl.bindFramebuffer(gl.FRAMEBUFFER, out.f); gl.viewport(0, 0, out.w, out.h); gl.bindVertexArray(fullVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    let src = hdr;
    for (const lv of levels) {
      const { p, U } = P.down; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(U.uT, 0);
      gl.uniform2f(U.uOut, lv.down.w, lv.down.h); gl.uniform2f(U.uTexel, 1 / src.w, 1 / src.h);
      full(p, lv.down); src = lv.down;
    }
    for (let i = levels.length - 2; i >= 0; i--) {
      const small = i === levels.length - 2 ? levels[i + 1].down : levels[i + 1].up;
      const { p, U } = P.up; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small.t); gl.uniform1i(U.uSmall, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, levels[i].down.t); gl.uniform1i(U.uCur, 1);
      gl.uniform2f(U.uOut, levels[i].up.w, levels[i].up.h); gl.uniform2f(U.uTexel, 1 / small.w, 1 / small.h);
      gl.uniform1f(U.uK, 1.0);
      full(p, levels[i].up);
    }
    // the picture
    {
      const { p, U } = P.final; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hdr.t); gl.uniform1i(U.uHdr, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, levels[0].up.t); gl.uniform1i(U.uBloom, 1);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform1f(U.uBloomK, L.bloom / levels.length);
      gl.uniform1f(U.uExp, L.exposure); gl.uniform1f(U.uCA, L.ca); gl.uniform1f(U.uScan, L.scan);
      gl.uniform1f(U.uGrain, L.grain); gl.uniform1f(U.uVig, L.vignette); gl.uniform1f(U.uFadeOut, clamp(L.fade));
      gl.uniform1f(U.uStep, st % 997); gl.uniform1f(U.uRoll, time * 0.11);
      const g = L.glitch;
      gl.uniform4f(U.uGlitch, g ? g.y0 : 0, g ? g.y1 : 0, g ? g.dx : 0, g ? g.k : 0);
      gl.uniform3fv(U.uBgTop, lin(L.bgTop)); gl.uniform3fv(U.uBgBot, lin(L.bgBot)); gl.uniform3fv(U.uTint, L.tintL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      gl.bindVertexArray(fullVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
    // drawn in software, the picture can still be on its way when the frame is captured
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
  };

  return S;
}

/**
 * A glitch at fixed moments: pass the times (s) the picture should tear; each lasts `len` s and
 * tears a band chosen from the moment, never by chance. Returns null or {y0, y1, dx, k}.
 */
export function glitchAt(time, moments, { len = 0.12, seed = 1 } = {}) {
  for (const t0 of moments) {
    if (time >= t0 && time < t0 + len) {
      const st = Math.floor((time - t0) * 24);
      const y = 0.15 + 0.7 * hash2(t0 * 13.1 + st, seed);
      const hgt = 0.025 + 0.06 * hash2(st + 5, t0 + seed);
      return { y0: y, y1: y + hgt, dx: (hash2(st, t0 * 7 + seed) - 0.5) * 0.05, k: 1 };
    }
  }
  return null;
}

/** World units: the beam's radius at a height (for scan rings and fits). */
export const beamRadius = (y, { r0 = 0.9, r1 = 1.15, height = 2.2 } = {}) => r0 + (r1 - r0) * y / height;

/**
 * The scan plane of a build: it climbs from `from` to `to` (m) between `at` and `at + dur` (s),
 * and at `out` (s) comes down again over `down` s, taking the hologram with it. Returns {y, dir,
 * on, down}: pass y and dir as an item's build, `on` (0–1) shows the scan ring.
 */
export function materialize(time, { from = 0, to = 2, at = 0, dur = 1.2, out = Infinity, down = 0.8 } = {}) {
  const ease = t => 1 - (1 - t) ** 2, inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const k = clamp((time - at) / dur);
  const d = inOut(clamp((time - (out - down)) / down));
  if (d > 0) return { y: to - (to - from) * d, dir: 1, on: d < 1 ? 1 : 0, down: d };
  const y = from + (to - from) * ease(k);
  return { y, dir: 1, on: clamp((to - y) / Math.max(0.05, (to - from) * 0.12)), down: 0 };
}
