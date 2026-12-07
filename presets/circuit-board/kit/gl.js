// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The lens and the grade for the board: WebGL2 helpers, a multisampled target that also keeps each
// pixel's distance (for the depth of field), a depth-of-field gather, and one post chain (bloom, a
// filmic roll-off, grade, grain and vignette). Light is linear until the last pass; every frame is
// a pure function of what the caller set, nothing is carried over.
// Bloom chain and the neutral roll-off after this project's lowpoly-island renderer (kit/shaders.js).

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

/** A WebGL2 context with float targets, or an error that says what is missing. */
export function context(canvas, w, h) {
  canvas.width = w; canvas.height = h;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is missing');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
  gl.getExtension('OES_texture_float_linear');
  return gl;
}

/** Compiles a program; `p.u` holds every active uniform's location by name. */
export function program(gl, vs, fs, name) {
  const p = gl.createProgram();
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program ${name}: ${gl.getProgramInfoLog(p)}`);
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); }
  p.u = u;
  return p;
}

export function texture(gl, ifmt, w, h, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter ?? gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter ?? gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function framebuffer(gl, color, depth, rb) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (rb) {
    if (color) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  } else {
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  }
  if (!color) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer ' + s);
  return f;
}

/** A multisampled HDR target with depth (resolve it into Post.scene with Post.resolve). */
export function msaaTarget(gl, w, h, samples = 4) {
  const n = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
  const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.R11F_G11F_B10F, w, h);
  const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
  return framebuffer(gl, c, d, true);
}

/**
 * A multisampled target with two colours: linear light (0) and the distance from the eye in mm (1),
 * plus depth. Resolve both with Post.resolve2().
 */
export function msaaTarget2(gl, w, h, samples = 4) {
  const n = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
  const rb = fmt => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); return r; };
  const c = rb(gl.R11F_G11F_B10F), z = rb(gl.R16F), d = rb(gl.DEPTH_COMPONENT24);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, z);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer ' + s);
  return f;
}

// Depth of field: each pixel gathers a disc as wide as its own blur, taking only samples whose own
// blur reaches it (so a sharp thing in front does not smear into the background behind it).
const FS_DOF = HEAD + `
in vec2 vUv; uniform sampler2D uSrc, uDist; uniform vec2 uRes; uniform float uFocus, uAperture, uMaxR;
out vec4 o;
float coc(vec2 uv) { float z = max(texture(uDist, uv).r, 1.); return min(uMaxR, abs(z - uFocus) / z * uAperture); }
void main() {
  float c0 = coc(vUv);
  vec3 sum = texture(uSrc, vUv).rgb; float ws = 1.;
  if (c0 > .5) {
    for (int i = 0; i < 48; i++) {
      float r = sqrt((float(i) + .5) / 48.), a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * c0 / uRes;
      float w = clamp(coc(uv) - r * c0 + 1., 0., 1.);
      sum += texture(uSrc, uv).rgb * w; ws += w;
    }
  }
  o = vec4(sum / ws, 1.);
}`;

const FS_PRE = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uKnee, uThresh; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb
         + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  c *= .25;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThresh + uKnee, 0., 2. * uKnee); soft = soft * soft / (4. * uKnee + 1e-4);
  o = vec4(c * max(soft, br - uThresh) / max(br, 1e-4), 1.);
}`;
const FS_DOWN = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * .25;
  c += (texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb
      + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb) * .1875;
  o = vec4(c, 1.);
}`;
const FS_UP = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 4.;
  c += (texture(uSrc, vUv + uPx * vec2(-1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(0, -1)).rgb + texture(uSrc, vUv + uPx * vec2(0, 1)).rgb) * 2.;
  c += texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  o = vec4(c / 16., 1.);
}`;
// The grade: neutral roll-off, a lift in the shadows, grain that lives in the mid-tones
// (seeded by the frame, so a still is the same on every render), a vignette and an optional fade.
const FS_FINAL = HEAD + `
in vec2 vUv; uniform sampler2D uSrc, uBloom; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uFade, uGrain, uSeed, uHaze;
uniform vec3 uLift, uGain;
out vec4 o;
vec3 neutral(vec3 c) {
  const float start = .76, desat = .15;
  float x = min(c.r, min(c.g, c.b)); float off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
  float d = 1. - start, np = 1. - d * d / (peak + d - start); c *= np / peak;
  float g = 1. - 1. / (desat * (peak - np) + 1.); return mix(c, vec3(np), g);
}
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 bl = texture(uBloom, vUv).rgb;
  vec3 c = texture(uSrc, vUv).rgb + bl * uBloomK + bl * uHaze;
  c *= uExp;
  c = neutral(c);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  c = (c - .5) * uContrast + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - uVig * smoothstep(.3, 1.3, length(q) / max(1., uRes.x / uRes.y) * 1.3);
  // grain: two scales, strongest in the mid-tones, none in pure black
  vec2 g = gl_FragCoord.xy + uSeed * vec2(113.7, 71.3);
  float n = (h12(g) + h12(floor(g * .5) + 17.) - 1.) * .7;
  float m = clamp(l * 3.2, 0., 1.) * (1. - l * .6);
  c += n * uGrain * m;
  c *= uFade;
  c += (ign(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

/**
 * The post chain. Draw linear light into `scene` (or blit a multisampled target into it with
 * resolve()), then finish(grade) puts the graded frame on the canvas and waits for it.
 */
export class Post {
  constructor(gl, w, h, { levels = 6 } = {}) {
    this.gl = gl; this.w = w; this.h = h;
    this.vao = gl.createVertexArray();
    this.P = {
      pre: program(gl, VS_FULL, FS_PRE, 'pre'), down: program(gl, VS_FULL, FS_DOWN, 'down'),
      up: program(gl, VS_FULL, FS_UP, 'up'), final: program(gl, VS_FULL, FS_FINAL, 'final'),
      dof: program(gl, VS_FULL, FS_DOF, 'dof'),
    };
    this.scene = texture(gl, gl.R11F_G11F_B10F, w, h);
    this.sceneFbo = framebuffer(gl, this.scene, null);
    this.scene2 = texture(gl, gl.R11F_G11F_B10F, w, h);
    this.scene2Fbo = framebuffer(gl, this.scene2, null);
    this.dist = texture(gl, gl.R16F, w, h, gl.NEAREST);
    this.distFbo = framebuffer(gl, this.dist, null);
    this.levels = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < levels && bw > 8 && bh > 8; i++) {
      const t = texture(gl, gl.R11F_G11F_B10F, bw, bh);
      this.levels.push({ t, f: framebuffer(gl, t, null), w: bw, h: bh });
      bw >>= 1; bh >>= 1;
    }
    this.grade = { exp: 1, bloom: .5, thresh: .9, knee: .5, haze: 0, sat: 1, contrast: 1.04, vig: .35, fade: 1, grain: .025, seed: 0, lift: [.004, .006, .006], gain: [1, 1, 1] };
  }
  full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  resolve(msFbo) {
    const gl = this.gl, w = this.w, h = this.h;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }
  /** Resolves a msaaTarget2: light into scene, distance into dist. */
  resolve2(msFbo) {
    const gl = this.gl, w = this.w, h = this.h;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFbo);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.distFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }
  /** Depth of field over the resolved scene: focus distance and aperture (blur px per unit of defocus). */
  dof({ focus, aperture, maxR = 18 }) {
    const gl = this.gl, p = this.P.dof;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.dist); gl.uniform1i(p.u.uDist, 1);
    gl.uniform2f(p.u.uRes, this.w, this.h); gl.uniform1f(p.u.uFocus, focus); const k = Math.min(this.w, this.h) / 1080;
    gl.uniform1f(p.u.uAperture, aperture * k); gl.uniform1f(p.u.uMaxR, maxR * k);
    this.full(p, this.scene2Fbo, this.w, this.h);
    gl.activeTexture(gl.TEXTURE0);
    [this.scene, this.scene2] = [this.scene2, this.scene];
    [this.sceneFbo, this.scene2Fbo] = [this.scene2Fbo, this.sceneFbo];
  }
  finish(grade = {}) {
    const gl = this.gl, g = { ...this.grade, ...grade }, B = this.levels;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    { const p = this.P.pre; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, .5 / this.w, .5 / this.h); gl.uniform1f(p.u.uKnee, g.knee); gl.uniform1f(p.u.uThresh, g.thresh); this.full(p, B[0].f, B[0].w, B[0].h); }
    for (let i = 1; i < B.length; i++) { const p = this.P.down; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i - 1].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i - 1].w, 1 / B[i - 1].h); this.full(p, B[i].f, B[i].w, B[i].h); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = B.length - 1; i > 0; i--) { const p = this.P.up; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i].w, 1 / B[i].h); this.full(p, B[i - 1].f, B[i - 1].w, B[i - 1].h); }
    gl.disable(gl.BLEND);
    const p = this.P.final; gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.uniform1i(p.u.uBloom, 1);
    gl.uniform2f(p.u.uRes, this.w, this.h); gl.uniform1f(p.u.uExp, g.exp);
    gl.uniform1f(p.u.uBloomK, g.bloom / Math.max(1, B.length - 1) * 2); gl.uniform1f(p.u.uHaze, g.haze);
    gl.uniform1f(p.u.uSat, g.sat); gl.uniform1f(p.u.uContrast, g.contrast); gl.uniform1f(p.u.uVig, g.vig); gl.uniform1f(p.u.uFade, g.fade);
    gl.uniform1f(p.u.uGrain, g.grain); gl.uniform1f(p.u.uSeed, g.seed % 97);
    gl.uniform3fv(p.u.uLift, g.lift); gl.uniform3fv(p.u.uGain, g.gain);
    this.full(p, null, this.w, this.h);
    gl.activeTexture(gl.TEXTURE0);
    // the frame is done when a pixel can be read back (a stale frame was captured otherwise)
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
}
