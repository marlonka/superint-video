/**
 * Superint Video Shared Cinema HDR Compositor & Physical Medium Engine (WebGL2).
 *
 * Gives any 2D Canvas, SVG, HTML-in-Canvas, or WebGL scene a calibrated cinema finishing pipeline:
 *   - Linear-light HDR (RGBA16F) accumulation for true shutter-angle temporal motion blur
 *   - Energy-conserving Dual-Kawase optical bloom + authentic 35mm red-orange film halation
 *   - Troy Sobotka AgX filmic tone mapping (saturated highlights roll off naturally without clipping)
 *   - Calibrated physical surface profiles: paper tooth with raking micro-light, silver-halide
 *     luminance-weighted film grain, anti-banding micro-dithering, optical vignette & edge dispersion
 *   - Native HTML-in-Canvas bridge (Chrome 157+) so DOM typography/UI sits inside the medium & light
 *   - Automatic registration with the zero-PNG GPU YUV420p capture pipeline
 */
import { previewing } from './scene.js';

export const CINEMA_PROFILES = Object.freeze({
  /** Clean studio motion graphics: crisp AgX rolloff, subtle highlight lift, anti-banding grain. */
  'editorial-clean': {
    bloom: 0.09, threshold: 0.88, halation: 0.0, grain: 0.012,
    paper: 0.0, paperScale: 1.0, vignette: 0.14, chroma: 0.0,
    exposure: 1.02, contrast: 1.04, saturation: 1.04, warmth: 0.02, agx: 0.45,
  },
  /** 1980s theatrical 35mm cel animation: warm red-orange emulsion halation, optical bloom, fine grain. */
  'cel-film': {
    bloom: 0.22, threshold: 0.72, halation: 0.28, grain: 0.028,
    paper: 0.0, paperScale: 1.0, vignette: 0.22, chroma: 0.55,
    exposure: 1.04, contrast: 1.05, saturation: 1.08, warmth: 0.04, agx: 0.65,
  },
  /** Cold-pressed / washi / cotton paper: directional raking micro-tooth and soft organic grain. */
  'paper-pigment': {
    bloom: 0.04, threshold: 0.94, halation: 0.0, grain: 0.016,
    paper: 0.22, paperScale: 1.0, vignette: 0.12, chroma: 0.0,
    exposure: 1.0, contrast: 1.03, saturation: 1.05, warmth: 0.03, agx: 0.35,
  },
  /** Risograph / woodblock / silkscreen / ink print stock: tactile fiber tooth, rich ink contrast. */
  'print-press': {
    bloom: 0.03, threshold: 0.96, halation: 0.0, grain: 0.022,
    paper: 0.30, paperScale: 0.85, vignette: 0.14, chroma: 0.15,
    exposure: 1.01, contrast: 1.07, saturation: 1.05, warmth: 0.03, agx: 0.30,
  },
  /** Tactile cut paper / chalkboard / collage: directional key gradient, velvet shadows, fine tooth. */
  'tactile-depth': {
    bloom: 0.07, threshold: 0.86, halation: 0.04, grain: 0.020,
    paper: 0.20, paperScale: 1.1, vignette: 0.24, chroma: 0.0,
    exposure: 1.02, contrast: 1.06, saturation: 1.04, warmth: 0.02, agx: 0.45,
  },
  /** Miniature / diorama / neon / stained-glass optics: specular bloom, lens edge softness, filmic grade. */
  'diorama-lens': {
    bloom: 0.20, threshold: 0.78, halation: 0.10, grain: 0.018,
    paper: 0.0, paperScale: 1.0, vignette: 0.22, chroma: 0.40,
    exposure: 1.03, contrast: 1.05, saturation: 1.06, warmth: 0.02, agx: 0.70,
  },
});

const VS = `#version 300 es
out vec2 vUV;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0., 1.);
}`;

const FS_ACCUM = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform float uWeight;
out vec4 oCol;
vec3 srgbToLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
void main() {
  vec4 s = texture(uSrc, vec2(vUV.x, 1.0 - vUV.y));
  oCol = vec4(srgbToLin(clamp(s.rgb, 0.0, 1.0)) * uWeight, s.a * uWeight);
}`;

const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform float uThreshold;
uniform vec2 uTexel;
out vec4 oCol;
void main() {
  vec3 c = 0.25 * (
    texture(uSrc, vUV + vec2(-uTexel.x, -uTexel.y)).rgb +
    texture(uSrc, vUV + vec2( uTexel.x, -uTexel.y)).rgb +
    texture(uSrc, vUV + vec2(-uTexel.x,  uTexel.y)).rgb +
    texture(uSrc, vUV + vec2( uTexel.x,  uTexel.y)).rgb
  );
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = 0.25;
  float soft = clamp((lum - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(lum - uThreshold, 0.0) + soft * soft * knee * 0.5;
  oCol = vec4(c * (contrib / max(lum, 1e-4)), 1.0);
}`;

const FS_DOWN = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uTexel;
out vec4 oCol;
void main() {
  vec3 c = texture(uSrc, vUV).rgb * 4.0;
  c += texture(uSrc, vUV + vec2(-uTexel.x, -uTexel.y)).rgb;
  c += texture(uSrc, vUV + vec2( uTexel.x, -uTexel.y)).rgb;
  c += texture(uSrc, vUV + vec2(-uTexel.x,  uTexel.y)).rgb;
  c += texture(uSrc, vUV + vec2( uTexel.x,  uTexel.y)).rgb;
  oCol = vec4(c * 0.125, 1.0);
}`;

const FS_UP = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uTexel;
out vec4 oCol;
void main() {
  vec3 c = texture(uSrc, vUV + vec2(-uTexel.x * 2.0, 0.0)).rgb;
  c += texture(uSrc, vUV + vec2( uTexel.x * 2.0, 0.0)).rgb;
  c += texture(uSrc, vUV + vec2(0.0, -uTexel.y * 2.0)).rgb;
  c += texture(uSrc, vUV + vec2(0.0,  uTexel.y * 2.0)).rgb;
  c += texture(uSrc, vUV + vec2(-uTexel.x, -uTexel.y)).rgb * 2.0;
  c += texture(uSrc, vUV + vec2( uTexel.x, -uTexel.y)).rgb * 2.0;
  c += texture(uSrc, vUV + vec2(-uTexel.x,  uTexel.y)).rgb * 2.0;
  c += texture(uSrc, vUV + vec2( uTexel.x,  uTexel.y)).rgb * 2.0;
  oCol = vec4(c / 12.0, 1.0);
}`;

const FS_FINISH = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uHalo;
uniform vec2 uRes;
uniform float uTime;
uniform float uBloomK, uHalation, uGrain, uPaper, uPaperScale, uVig, uChroma;
uniform float uExposure, uContrast, uSat, uWarmth, uAgx;
out vec4 oCol;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float paperHeight(vec2 fc) {
  vec2 p = fc / max(0.25, uPaperScale);
  return vnoise(p * 0.36) * 0.44 + vnoise(p * 0.14 + 19.7) * 0.36 + vnoise(p * 0.055 + 47.3) * 0.20;
}

// Troy Sobotka AgX approximation (natural highlight desaturation, deep shadows).
vec3 agxCurve(vec3 v) {
  const mat3 inset = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104
  );
  const mat3 outset = mat3(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116
  );
  vec3 x = max(inset * max(v, 0.0), vec3(1e-6));
  x = clamp((log2(x) - (-12.47393)) / (4.026069 - (-12.47393)), 0.0, 1.0);
  vec3 x2 = x * x, x4 = x2 * x2;
  vec3 y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  return clamp(outset * y, 0.0, 1.0);
}

vec3 linToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

void main() {
  vec2 centered = vUV - 0.5;
  float r2 = dot(centered, centered);

  // Subtle optical edge chromatic dispersion (only where uChroma > 0).
  vec3 col;
  if (uChroma > 0.001) {
    vec2 shift = centered * r2 * uChroma * 2.4 / uRes;
    col = vec3(
      texture(uScene, vUV + shift).r,
      texture(uScene, vUV).g,
      texture(uScene, vUV - shift).b
    );
  } else {
    col = texture(uScene, vUV).rgb;
  }

  // Energy-conserving optical bloom + authentic 35mm red-orange emulsion halation.
  if (uBloomK > 0.001) col += texture(uBloom, vUV).rgb * uBloomK;
  if (uHalation > 0.001) {
    vec3 halo = texture(uHalo, vUV).rgb;
    col += halo * vec3(1.0, 0.34, 0.12) * uHalation;
  }

  // Physical tactile paper tooth lit softly from the upper-left.
  if (uPaper > 0.001) {
    vec2 fc = vUV * uRes;
    float sc = min(uRes.x, uRes.y) / 1080.0;
    vec2 p = fc / max(0.5, sc);
    float hx = paperHeight(p + vec2(1.0, 0.0)) - paperHeight(p - vec2(1.0, 0.0));
    float hy = paperHeight(p + vec2(0.0, 1.0)) - paperHeight(p - vec2(0.0, 1.0));
    vec3 n = normalize(vec3(-hx * 1.8, -hy * 1.8, 1.0));
    vec3 L = normalize(vec3(-0.55, 0.55, 0.63));
    float tooth = 1.0 + uPaper * 0.42 * (dot(n, L) - L.z);
    float fibre = 1.0 + uPaper * 0.045 * (vnoise(p * vec2(0.08, 0.42)) - 0.5);
    col *= tooth * fibre;
  }

  // Optical vignette (gentle corner falloff, preserves centre brightness).
  if (uVig > 0.001) {
    col *= 1.0 - smoothstep(0.16, 0.82, r2 * 2.0) * uVig;
  }

  // Exposure, subtle warmth balance, saturation, and AgX filmic rolloff.
  col *= uExposure;
  col *= vec3(1.0 + uWarmth * 0.35, 1.0 + uWarmth * 0.05, 1.0 - uWarmth * 0.32);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSat);
  if (uAgx > 0.001) {
    vec3 mapped = agxCurve(col);
    col = mix(linToSrgb(col), mapped, uAgx);
  } else {
    col = linToSrgb(col);
  }
  col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

  // Luminance-weighted organic film grain + sub-LSB dither (kills 8-bit sky banding).
  float seed = floor(uTime * 24.0 + 0.5);
  float g1 = hash12(gl_FragCoord.xy + vec2(seed * 17.3, seed * 31.7));
  float g2 = hash12(gl_FragCoord.xy + vec2(seed * 43.1 + 7.0, seed * 11.9));
  float tri = (g1 + g2 - 1.0);
  float midWeight = 4.0 * luma * (1.0 - clamp(luma, 0.0, 1.0)) * 0.65 + 0.35;
  col += tri * (uGrain * midWeight + (0.45 / 255.0));

  oCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compileProgram(gl, vsSrc, fsSrc) {
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`cinema shader: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`cinema link: ${gl.getProgramInfoLog(p)}`);
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

/**
 * Create a cinema HDR finishing stage attached to `outputCanvas`.
 * Registers `outputCanvas` as the scene's direct GPU capture surface.
 */
export function createCinema(outputCanvas, width, height, { profile = 'editorial-clean', ...overrides } = {}) {
  outputCanvas.width = width;
  outputCanvas.height = height;
  const gl = outputCanvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('cinema: WebGL2 is required');
  const hasFloat = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const hasFloatBlend = !!gl.getExtension('EXT_float_blend');
  const hdrFormat = hasFloat ? gl.RGBA16F : gl.RGBA8;
  const hdrType = hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  const base = { ...(CINEMA_PROFILES[profile] || CINEMA_PROFILES['editorial-clean']), ...overrides };
  const P = {
    accum: compileProgram(gl, VS, FS_ACCUM),
    bright: compileProgram(gl, VS, FS_BRIGHT),
    down: compileProgram(gl, VS, FS_DOWN),
    up: compileProgram(gl, VS, FS_UP),
    finish: compileProgram(gl, VS, FS_FINISH),
  };

  const makeTex = (w, h, ifmt = hdrFormat, type = hdrType) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const makeFbo = (w, h) => {
    const t = makeTex(w, h);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };

  const srcTex = makeTex(width, height, gl.RGBA8, gl.UNSIGNED_BYTE);
  const acc = makeFbo(width, height);
  const b1 = makeFbo(Math.max(1, width >> 1), Math.max(1, height >> 1));
  const b2 = makeFbo(Math.max(1, width >> 2), Math.max(1, height >> 2));
  const b3 = makeFbo(Math.max(1, width >> 3), Math.max(1, height >> 3));
  const u2 = makeFbo(b2.w, b2.h);
  const u1 = makeFbo(b1.w, b1.h);
  const vao = gl.createVertexArray();

  const drawPass = (target, prog) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
    gl.viewport(0, 0, target ? target.w : width, target ? target.h : height);
    gl.useProgram(prog.p);
    gl.bindVertexArray(vao);
  };

  if (typeof window !== 'undefined') window.__superintDirectCanvas = outputCanvas;

  return {
    gl,
    width,
    height,
    settings: base,
    /** Begin a linear-light accumulation frame (call once before adding 1..N sub-frame samples). */
    beginFrame() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /** Accumulate one rendered source canvas (2D, WebGL, or ImageBitmap) with weight `1 / samples`. */
    addSample(sourceCanvas, weight = 1, { nearest = false } = {}) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f);
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      const filt = nearest ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
      if (weight < 0.999 && hasFloatBlend) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
      } else {
        gl.disable(gl.BLEND);
      }
      drawPass(acc, P.accum);
      gl.uniform1i(P.accum.u.uSrc, 0);
      gl.uniform1f(P.accum.u.uWeight, weight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    },
    /** Run bloom, halation, physical medium tooth, AgX tone mapping, and film grain to the screen. */
    finish(time = 0, overridesThisFrame = null) {
      const cfg = overridesThisFrame ? { ...base, ...overridesThisFrame } : base;
      const needBloom = cfg.bloom > 0.001 || cfg.halation > 0.001;
      if (needBloom) {
        drawPass(b1, P.bright);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, acc.t);
        gl.uniform1i(P.bright.u.uSrc, 0);
        gl.uniform1f(P.bright.u.uThreshold, cfg.threshold);
        gl.uniform2f(P.bright.u.uTexel, 0.5 / width, 0.5 / height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        drawPass(b2, P.down);
        gl.bindTexture(gl.TEXTURE_2D, b1.t);
        gl.uniform1i(P.down.u.uSrc, 0);
        gl.uniform2f(P.down.u.uTexel, 1 / b1.w, 1 / b1.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        drawPass(b3, P.down);
        gl.bindTexture(gl.TEXTURE_2D, b2.t);
        gl.uniform1i(P.down.u.uSrc, 0);
        gl.uniform2f(P.down.u.uTexel, 1 / b2.w, 1 / b2.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        drawPass(u2, P.up);
        gl.bindTexture(gl.TEXTURE_2D, b3.t);
        gl.uniform1i(P.up.u.uSrc, 0);
        gl.uniform2f(P.up.u.uTexel, 1 / b3.w, 1 / b3.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        drawPass(u1, P.up);
        gl.bindTexture(gl.TEXTURE_2D, u2.t);
        gl.uniform1i(P.up.u.uSrc, 0);
        gl.uniform2f(P.up.u.uTexel, 1 / u2.w, 1 / u2.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      drawPass(null, P.finish);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, acc.t);
      gl.uniform1i(P.finish.u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, u1.t);
      gl.uniform1i(P.finish.u.uBloom, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, u2.t);
      gl.uniform1i(P.finish.u.uHalo, 2);
      gl.uniform2f(P.finish.u.uRes, width, height);
      gl.uniform1f(P.finish.u.uTime, time);
      gl.uniform1f(P.finish.u.uBloomK, cfg.bloom);
      gl.uniform1f(P.finish.u.uHalation, cfg.halation);
      gl.uniform1f(P.finish.u.uGrain, cfg.grain);
      gl.uniform1f(P.finish.u.uPaper, cfg.paper);
      gl.uniform1f(P.finish.u.uPaperScale, cfg.paperScale);
      gl.uniform1f(P.finish.u.uVig, cfg.vignette);
      gl.uniform1f(P.finish.u.uChroma, cfg.chroma);
      gl.uniform1f(P.finish.u.uExposure, cfg.exposure);
      gl.uniform1f(P.finish.u.uContrast, cfg.contrast);
      gl.uniform1f(P.finish.u.uSat, cfg.saturation);
      gl.uniform1f(P.finish.u.uWarmth, cfg.warmth);
      gl.uniform1f(P.finish.u.uAgx, cfg.agx);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /**
     * Convenience: evaluate `drawAt(sampleTime)` with true 180-degree shutter motion blur
     * (`samples` in capture, 1 sample in real-time preview) and run the cinema finishing pass.
     */
    renderMotion(sourceCanvas, time, fps, drawAt, { samples = 5, shutter = 0.5, overrides: ov = null } = {}) {
      const n = (!previewing() && hasFloatBlend && samples > 1) ? samples : 1;
      const dt = shutter / Math.max(1, fps);
      this.beginFrame();
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : ((i + 0.5) / n - 0.5);
        drawAt(Math.max(0, time + u * dt));
        this.addSample(sourceCanvas, 1 / n);
      }
      this.finish(time, ov);
    },
  };
}

/**
 * Declaratively attaches a calibrated linear-HDR WebGL2 cinema finishing pass to any 2D-canvas
 * scene. Call once at module top level (e.g. from a preset's `kit/kit.js`). After each `render()`
 * completes, `runtime/scene.js` automatically runs the GPU pass into an overlay WebGL2 canvas
 * and registers it for zero-copy `gpu-webcodecs` capture.
 */
export function enableCinema(profile = 'editorial-clean', overrides = {}) {
  if (typeof window === 'undefined') return;
  window.__superintCinemaConfig = { profile, overrides };
}

let autoState = null;

/** Internal hook invoked by `runtime/scene.js` right after `definition.render()` completes. */
export function applyAutoCinema(width, height, time) {
  if (typeof window === 'undefined' || !window.__superintCinemaConfig) return false;
  const cfg = window.__superintCinemaConfig;
  let src = autoState?.src?.isConnected ? autoState.src : null;
  if (!src) {
    src = [...document.querySelectorAll('canvas')].find(c => {
      if (c.dataset.superintCinema === '1') return false;
      const s = getComputedStyle(c);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) <= 0.001) return false;
      return c.width > 0 && c.height > 0;
    }) || null;
  }
  if (!src) return false;
  // Don't double-process non-full-stage canvases unless explicitly forced.
  if (!cfg.overrides?.forceWebGL && !autoState) {
    const r = src.getBoundingClientRect();
    if (r.width < width * 0.95 || r.height < height * 0.95) return false;
  }
  if (!autoState || autoState.src !== src || autoState.w !== width || autoState.h !== height) {
    if (autoState?.out) autoState.out.remove();
    const out = document.createElement('canvas');
    out.dataset.superintCinema = '1';
    const srcZ = getComputedStyle(src).zIndex;
    const z = srcZ && srcZ !== 'auto' ? srcZ : '0';
    out.style.cssText = `position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:${z}`;
    src.dataset.superintCinemaSrc = '1';
    src.style.visibility = 'hidden';
    src.after(out);
    const engine = createCinema(out, width, height, { profile: cfg.profile, ...cfg.overrides });
    const nearest = getComputedStyle(src).imageRendering === 'pixelated' || src.width < width * 0.6;
    autoState = { src, out, engine, w: width, h: height, nearest };
  }
  // Mirror any gate-weave / CSS transform applied to the source canvas onto the output canvas.
  const tf = src.style.transform || '';
  if (autoState.out.style.transform !== tf) autoState.out.style.transform = tf;
  autoState.engine.beginFrame();
  autoState.engine.addSample(src, 1, { nearest: autoState.nearest });
  autoState.engine.finish(time);
  return true;
}
