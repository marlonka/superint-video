/**
 * thermal-camera: the camera.
 *
 * A scene paints its world once per frame through one painter, `D`, and every call writes two
 * pictures at once: the temperature of each surface in °C into a half-float field (a 2D canvas of
 * colorType float16, at half the frame's size), and, when the scene asks for it, the same world
 * as the eye sees it into a colour canvas. One WebGL2 pass then does what a microbolometer camera
 * does: it integrates the field into a coarse sensor grid (270 readings on the short side) through
 * a soft lens, adds temporal noise, column stripes and lens shading, sends the readings back up
 * with a Catmull-Rom filter and a mild detail enhancement, and maps them through a false-colour
 * palette between a level and a span. An isotherm paints everything above a threshold green; a
 * scan line or a split shows the eye's picture on one side and heat on the other.
 *
 * Readings come from the same field the picture is made of (`C.read`, `C.stats`), so a number on
 * screen always matches its colour. Everything is a pure function of the arguments and `time`.
 */
import { fontFamily, random } from '/runtime/scene.js';

// ---------------------------------------------------------------- palettes

/** False-colour palettes, cold to hot: stops of [position, hex]. Brighter always means warmer. */
export const PALETTES = {
  iron: [[0, '#02010a'], [0.1, '#170559'], [0.24, '#46108f'], [0.37, '#80168e'], [0.5, '#b92468'], [0.62, '#e24f2f'], [0.74, '#f88914'], [0.85, '#fdbf2b'], [0.94, '#ffe97c'], [1, '#fffcf0']],
  whitehot: [[0, '#060607'], [0.5, '#7c7d7f'], [1, '#f7f7f2']],
  blackhot: [[0, '#f4f4f0'], [0.5, '#7a7b7d'], [1, '#060607']],
  rainbow: [[0, '#05030f'], [0.12, '#1c1a8c'], [0.26, '#0b6fe8'], [0.4, '#06c2c9'], [0.52, '#2fd65a'], [0.64, '#c8e01c'], [0.76, '#ffb000'], [0.88, '#ff3d12'], [1, '#fff2f0']],
  arctic: [[0, '#02040c'], [0.2, '#0b2357'], [0.4, '#1667a8'], [0.55, '#4db6d6'], [0.62, '#b9a38a'], [0.75, '#e2762e'], [0.88, '#f7b733'], [1, '#fff7dc']],
};
export const PALETTE_NAMES = Object.keys(PALETTES);
const PAL_ROW = Object.fromEntries(PALETTE_NAMES.map((n, i) => [n, i]));

const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** The palette's colour at v (0 cold … 1 hot) as [r, g, b] 0–255. */
export function paletteAt(name, v) {
  const S = PALETTES[name] || PALETTES.iron;
  const x = Math.max(0, Math.min(1, v));
  for (let i = 1; i < S.length; i++) {
    if (x <= S[i][0]) {
      const [p0, c0] = S[i - 1], [p1, c1] = S[i];
      const k = (x - p0) / Math.max(1e-6, p1 - p0);
      const a = hexRgb(c0), b = hexRgb(c1);
      return a.map((c, j) => Math.round(c + (b[j] - c) * k));
    }
  }
  return hexRgb(S[S.length - 1][1]);
}
/** A CSS colour of the palette at v. */
export const paletteCss = (name, v) => `rgb(${paletteAt(name, v).join(' ')})`;
/** The palette as SVG gradient stops [{offset, color}], cold first. */
export const paletteStops = name => (PALETTES[name] || PALETTES.iron).map(([p, c]) => ({ offset: p, color: c }));

// ---------------------------------------------------------------- shaders

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// an integer hash (pcg3d, Jarzynski and Olano 2020): stable noise per sensor pixel and step
const HASH = `
uint hashu(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v.x;
}
float hash(vec2 p, float s) { return float(hashu(uvec3(uvec2(ivec2(p) + 4096), uint(int(s) + 8192)))) / 4294967295.0; }
`;

// the sensor: the lens integrates the field into the grid, then the detector adds its own noise
const SENSOR = `#version 300 es
precision highp float;
uniform sampler2D F;
uniform vec2 sres;
uniform float lo0, span0, stp, noise, fpn, shade, blurK;
in vec2 uv; out vec4 o;
${HASH}
void main() {
  vec2 sp = floor(uv * sres);
  vec2 c = (sp + 0.5) / sres, d = 1.0 / sres;
  float v = 0.0, w = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 q = vec2(float(i), float(j));
    float k = exp(-dot(q, q) * blurK);
    v += texture(F, c + q * d * 0.5).r * k; w += k;
  }
  float T = lo0 + v / w * span0;
  // temporal noise (two hashes: a soft, triangular grain), column stripes fixed to the detector,
  // a faint row flicker per exposure, and corners that read a little cold
  float n = hash(sp, stp) + hash(sp + vec2(173.0, 61.0), stp + 977.0) - 1.0;
  float col = hash(vec2(sp.x, 11.0), 3.0) - 0.5 + 0.5 * (hash(vec2(floor(sp.x / 7.0), 5.0), 9.0) - 0.5);
  float row = hash(vec2(19.0, sp.y), stp + 41.0) - 0.5;
  vec2 q = (c - 0.5) * vec2(sres.x / max(sres.x, sres.y), sres.y / max(sres.x, sres.y));
  T += noise * 1.7 * n + fpn * col + noise * 0.35 * row - shade * dot(q, q) * 4.0;
  o = vec4(T, 0.0, 0.0, 1.0);
}`;

// the screen: readings back up to the frame, palette, isotherm, and the eye's picture beside it
const DISPLAY = `#version 300 es
precision highp float;
uniform sampler2D S, V, LUT;
uniform vec2 sres, res;
uniform float lo, hi, pal, npal, dde, iso, isoOn, vis, vstep, vnoise, fade, flatK, flatT;
uniform vec4 scan;   // x of the line at mid height (px), tilt (px per px of height), side (+1: heat left of the line), glow
uniform vec4 split;  // a fixed divider: x (px, < 0 = none), heat side (+1 left), 0, 0
in vec2 uv; out vec4 o;
${HASH}
float tex(vec2 p) { return texture(S, p).r; }
// Catmull-Rom from nine bilinear taps
float sensorAt(vec2 u) {
  vec2 p = u * sres - 0.5, i = floor(p), f = p - i;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, o12 = w2 / w12;
  vec2 t0 = (i - 0.5) / sres, t3 = (i + 2.5) / sres, t12 = (i + 0.5 + o12) / sres;
  return tex(vec2(t0.x, t0.y)) * w0.x * w0.y + tex(vec2(t12.x, t0.y)) * w12.x * w0.y + tex(vec2(t3.x, t0.y)) * w3.x * w0.y
       + tex(vec2(t0.x, t12.y)) * w0.x * w12.y + tex(vec2(t12.x, t12.y)) * w12.x * w12.y + tex(vec2(t3.x, t12.y)) * w3.x * w12.y
       + tex(vec2(t0.x, t3.y)) * w0.x * w3.y + tex(vec2(t12.x, t3.y)) * w12.x * w3.y + tex(vec2(t3.x, t3.y)) * w3.x * w3.y;
}
vec3 palette(float v) { return texture(LUT, vec2(clamp(v, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, (pal + 0.5) / npal)).rgb; }
vec3 heat(vec2 u) {
  float T = sensorAt(u);
  // detail enhancement: lift what differs from its neighbourhood, a little
  vec2 d = 1.6 / sres;
  float b = (tex(u + vec2(d.x, d.y)) + tex(u + vec2(-d.x, d.y)) + tex(u + vec2(d.x, -d.y)) + tex(u + vec2(-d.x, -d.y))) * 0.25;
  float span = max(0.05, hi - lo);
  T += clamp((T - b) * dde, -0.09 * span, 0.09 * span);
  T = mix(T, flatT, flatK);
  float v = (T - lo) / span;
  vec3 c = palette(v);
  if (isoOn > 0.5 && T > iso) {
    float k = clamp((T - iso) / (0.3 * span), 0.0, 1.0);
    c = mix(vec3(0.06, 0.62, 0.22), vec3(0.62, 1.0, 0.55), k) * (0.78 + 0.22 * clamp(v, 0.0, 1.0));
  }
  vec2 q = u - 0.5;
  c *= 1.0 - 0.18 * dot(q, q) * 2.0;
  return c;
}
// the eye's picture as a low-light camera takes it: soft, grainy, lights that bloom
vec3 eye(vec2 u) {
  vec3 c = textureLod(V, u, 0.6).rgb;
  vec3 b1 = textureLod(V, u, 3.0).rgb, b2 = textureLod(V, u, 5.0).rgb;
  c += max(b1 - 0.42, 0.0) * 0.9 + max(b2 - 0.3, 0.0) * 0.8;
  float g = hash(floor(u * res / 2.0), vstep) + hash(floor(u * res / 2.0) + vec2(31.0, 7.0), vstep + 5.0) - 1.0;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 0.8) + g * vnoise * (0.45 + l);
  vec2 q = u - 0.5;
  return c * (1.0 - 0.5 * dot(q, q) * 2.0);
}
void main() {
  vec2 px = uv * res;
  float y = res.y - px.y;            // from the top, as the scene draws
  float m = 1.0;                     // 1 = heat, 0 = the eye
  float line = 0.0, glow = 0.0;
  if (vis > 0.5) {
    float sx = scan.x + scan.y * (y - res.y * 0.5);
    float side = (px.x - sx) * scan.z;     // < 0 on the heat side
    m = smoothstep(0.8, -0.8, side);
    line = 1.0 - smoothstep(0.7, 2.2, abs(side));
    glow = scan.w * exp(min(side, 0.0) / (0.012 * res.x)) * step(side, 0.0);
    if (split.x >= 0.0) {
      float s2 = (px.x - split.x) * split.y;
      m = smoothstep(0.8, -0.8, s2);
      line = max(line, 1.0 - smoothstep(0.7, 2.2, abs(s2)));
    }
  }
  vec3 c = vec3(0.0);
  if (m > 0.001) c = heat(uv);
  if (m < 0.999) c = mix(eye(uv), c, m);
  c += vec3(1.0, 0.88, 0.75) * glow * 0.1 * m;
  c = mix(c, vec3(1.0), line * 0.92);
  c *= 1.0 - fade;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// ---------------------------------------------------------------- GL

function glPass(canvas, W, H) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('thermal: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('thermal: EXT_color_buffer_float is not available');
  gl.getExtension('OES_texture_float_linear');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`thermal: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const prog = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`thermal: ${gl.getProgramInfoLog(p)}`);
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  const P = { sensor: prog(SENSOR), display: prog(DISPLAY) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const T = { field: tex(), eye: tex(), lut: tex(), sensor: tex() };
  // the palettes, one row each
  const lut = new Uint8Array(256 * PALETTE_NAMES.length * 4);
  PALETTE_NAMES.forEach((name, r) => {
    for (let i = 0; i < 256; i++) { const c = paletteAt(name, i / 255); lut.set([c[0], c[1], c[2], 255], (r * 256 + i) * 4); }
  });
  gl.bindTexture(gl.TEXTURE_2D, T.lut);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, PALETTE_NAMES.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);
  let sensorFbo = null, sw = 0, sh2 = 0;
  const sync = new Uint8Array(4);
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  return (field, eye, o) => {
    if (o.sw !== sw || o.sh !== sh2) {
      sw = o.sw; sh2 = o.sh;
      gl.bindTexture(gl.TEXTURE_2D, T.sensor);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, sw, sh2, 0, gl.RED, gl.HALF_FLOAT, null);
      sensorFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, sensorFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.sensor, 0);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    bind(0, T.field);
    gl.texImage2D(gl.TEXTURE_2D, 0, o.half ? gl.RGBA16F : gl.RGBA8, gl.RGBA, o.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, field);
    if (o.vis) {
      bind(1, T.eye); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, eye);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    // the sensor
    let { p, U } = P.sensor; gl.useProgram(p);
    bind(0, T.field); gl.uniform1i(U.F, 0);
    gl.uniform2f(U.sres, sw, sh2);
    for (const k of ['lo0', 'span0', 'stp', 'noise', 'fpn', 'shade', 'blurK']) gl.uniform1f(U[k], o[k]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sensorFbo); gl.viewport(0, 0, sw, sh2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the screen
    ({ p, U } = P.display); gl.useProgram(p);
    bind(0, T.sensor); bind(1, T.eye); bind(2, T.lut);
    gl.uniform1i(U.S, 0); gl.uniform1i(U.V, 1); gl.uniform1i(U.LUT, 2);
    gl.uniform2f(U.sres, sw, sh2); gl.uniform2f(U.res, W, H);
    for (const k of ['lo', 'hi', 'pal', 'npal', 'dde', 'iso', 'isoOn', 'vis', 'vstep', 'vnoise', 'fade', 'flatK', 'flatT']) {
      if (!Number.isFinite(o[k])) throw new Error(`thermal: ${k} is not a number`);
      gl.uniform1f(U[k], o[k]);
    }
    gl.uniform4fv(U.scan, o.scan); gl.uniform4fv(U.split, o.split);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // drawn in software, the picture can still be on its way when the frame is captured
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
  };
}

// ---------------------------------------------------------------- the camera

function canvas2d(w, h, half) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  let g = null, isHalf = false;
  if (half) {
    try { g = c.getContext('2d', { colorType: 'float16' }); isHalf = !!g && g.getContextAttributes?.().colorType === 'float16'; } catch { g = null; }
  }
  if (!g) g = c.getContext('2d');
  return { c, g, half: isHalf };
}

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 0→1 from `at` over `dur` seconds. */
export const prog = (time, at, dur) => clamp((time - at) / Math.max(1e-6, dur));
export const ease = {
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outQuart: t => 1 - (1 - t) ** 4,
};
/** A step of a slow clock: grain and readouts change on these, not every frame. */
export const step = (time, fps = 12) => Math.floor(time * fps + 1e-6);

/**
 * The camera for one scene; make it in `once()`. Options: `range` [lo, hi] in °C that the field
 * can hold (readings outside it clip; narrow it for scenes of small differences), `sensor` (the
 * number of readings on the short side, 270), `seed`.
 *
 * Returns C with W, H, u (1 vmin in px), F ({wide, tall, square}), the painter `C.D`,
 * `C.begin({eye})` (pass eye: true in frames that show the eye's picture), `C.end(time, view)`,
 * `C.read(x, y, r)`, `C.stats(x, y, w, h)`, `C.box(x, y, w, h)` (an actor box) and `C.t(T)`, the
 * field value of a temperature.
 */
export function camera(canvas, { width: W, height: H, range = [-40, 160], sensor = 270, seed = 'cam' } = {}) {
  canvas.width = W; canvas.height = H;
  const run = glPass(canvas, W, H);
  const k = 0.5;
  const fw = Math.round(W * k), fh = Math.round(H * k);
  const field = canvas2d(fw, fh, true);
  const eye = canvas2d(fw, fh, false);
  const bleedC = canvas2d(Math.round(fw / 2), Math.round(fh / 2), true);
  const u = Math.min(W, H) / 100;
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const [lo0, hi0] = range;
  const span0 = hi0 - lo0;
  const sres = W >= H ? [Math.round(sensor * W / H), sensor] : [sensor, Math.round(sensor * H / W)];

  const tv = T => clamp((T - lo0) / span0);
  const tcol = T => { const v = tv(T).toFixed(5); return `color(srgb ${v} ${v} ${v})`; };
  const dcol = (dT, a = 1) => { const v = Math.max(0, dT / span0).toFixed(5); return `color(srgb ${v} ${v} ${v} / ${a})`; };
  const tcolA = (T, a) => { const v = tv(T).toFixed(5); return `color(srgb ${v} ${v} ${v} / ${a})`; };

  let eyeOn = false;
  const ctxs = () => (eyeOn ? [field.g, eye.g] : [field.g]);

  // heat styles: a number (°C) or a factory (g, mode) → CanvasGradient made by D.lin / D.rad
  const heatStyle = (g, T, a = 1) => (typeof T === 'function' ? T(g, 'T', a) : a < 1 ? tcolA(T, a) : tcol(T));
  const eyeStyle = (g, c) => (typeof c === 'function' ? c(g, 'eye') : c);
  const withPath = (g, path) => { if (typeof path === 'function') { g.beginPath(); path(g); return null; } return path; };

  /** The painter. Coordinates are scene pixels; every call writes heat and, when on, the eye. */
  const D = {
    get eye() { return eyeOn; },
    W, H, u, F,
    save() { for (const g of ctxs()) g.save(); },
    restore() { for (const g of ctxs()) g.restore(); },
    translate(x, y) { for (const g of ctxs()) g.translate(x, y); },
    rotate(a) { for (const g of ctxs()) g.rotate(a); },
    scale(x, y = x) { for (const g of ctxs()) g.scale(x, y); },
    transform(a, b, c, d, e, f) { for (const g of ctxs()) g.transform(a, b, c, d, e, f); },
    clip(path, rule = 'nonzero') { for (const g of ctxs()) { const p = withPath(g, path); if (p) g.clip(p, rule); else g.clip(rule); } },
    /** Fill a path (Path2D or (g) => {…} that traces it) at temperature T, and in the eye's colour. */
    fill(path, T, look = null, { alpha = 1, rule = 'nonzero' } = {}) {
      const g = field.g, p = withPath(g, path);
      g.fillStyle = heatStyle(g, T, alpha);
      if (p) g.fill(p, rule); else g.fill(rule);
      if (eyeOn && look) {
        const e = eye.g, q = withPath(e, path);
        e.globalAlpha = alpha; e.fillStyle = eyeStyle(e, look);
        if (q) e.fill(q, rule); else e.fill(rule);
        e.globalAlpha = 1;
      }
    },
    /** Stroke a path at temperature T (width in px), and in the eye's colour. */
    stroke(path, T, look = null, width = 2, { alpha = 1, cap = 'round', join = 'round', dash = null } = {}) {
      for (const g of eyeOn && look ? [field.g, eye.g] : [field.g]) {
        const p = withPath(g, path);
        g.lineWidth = width; g.lineCap = cap; g.lineJoin = join; g.setLineDash(dash || []);
        if (g === field.g) g.strokeStyle = heatStyle(g, T, alpha); else { g.globalAlpha = alpha; g.strokeStyle = eyeStyle(g, look); }
        if (p) g.stroke(p); else g.stroke();
        g.globalAlpha = 1; g.setLineDash([]);
      }
    },
    /** Heat only: blend toward T with alpha (breath, steam, a cold draught, a warm haze). */
    haze(path, T, alpha = 0.5) { D.fill(path, T, null, { alpha }); },
    /** Heat only: add dT °C inside the path (a heat source under a surface). */
    add(path, dT, alpha = 1) {
      const g = field.g, p = withPath(g, path);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = typeof dT === 'function' ? dT(g, 'dT', alpha) : dcol(dT, alpha);
      if (p) g.fill(p); else g.fill();
      g.restore();
    },
    /** Heat only: a soft spot that adds up to dT °C at (x, y), fading out by radius r (ry for an oval). */
    glow(x, y, r, dT, ry = r) {
      const g = field.g;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.translate(x, y); g.scale(1, ry / r);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      [[0, 1], [0.2, 0.86], [0.42, 0.55], [0.65, 0.24], [0.85, 0.06], [1, 0]].forEach(([o, a]) => gr.addColorStop(o, dcol(dT * a)));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.restore();
    },
    /** Eye only: a soft light (a lamp, a lit window's spill) in the eye's picture. */
    light(x, y, r, [cr, cg, cb] = [255, 200, 140], alpha = 1) {
      if (!eyeOn) return;
      const g = eye.g;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgb(${cr} ${cg} ${cb})`); gr.addColorStop(0.3, `rgb(${cr} ${cg} ${cb} / 40%)`); gr.addColorStop(1, `rgb(${cr} ${cg} ${cb} / 0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.restore();
    },
    /** A linear heat gradient: stops are [offset, °C]. Use as T in fill/stroke. */
    lin(x0, y0, x1, y1, ...stops) {
      return (g, mode, a = 1) => {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        for (const [o, T] of stops) gr.addColorStop(clamp(o), mode === 'dT' ? dcol(T, a) : a < 1 ? tcolA(T, a) : tcol(T));
        return gr;
      };
    },
    /** A radial heat gradient from (x, y), radius r (stops [offset, °C]). */
    rad(x, y, r, ...stops) {
      return (g, mode, a = 1) => {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        for (const [o, T] of stops) gr.addColorStop(clamp(o), mode === 'dT' ? dcol(T, a) : a < 1 ? tcolA(T, a) : tcol(T));
        return gr;
      };
    },
    /** A linear gradient for the eye's picture: stops are [offset, css colour]. */
    vlin(x0, y0, x1, y1, ...stops) {
      return g => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) gr.addColorStop(clamp(o), c); return gr; };
    },
    vrad(x, y, r, ...stops) {
      return g => { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) gr.addColorStop(clamp(o), c); return gr; };
    },
    /**
     * Heat that has travelled through a solid: `draw(B)` paints sources as added °C with a
     * heat-only painter (B.add, B.glow, B.fill with dT values), the result is blurred by `blur`
     * px (conduction spreads it) and added to the field, inside `within` (a Path2D) if given.
     */
    bleed(draw, blur = 8 * u, within = null) {
      const b = bleedC.g, q = bleedC.c.width / fw;
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over';
      b.clearRect(0, 0, bleedC.c.width, bleedC.c.height);
      // the sources are drawn in the painter's current transform
      const M = field.g.getTransform();
      b.setTransform(M.a * q, M.b * q, M.c * q, M.d * q, M.e * q, M.f * q);
      draw(bleedPainter);
      const g = field.g;
      g.save();
      if (within) g.clip(within);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'lighter';
      g.filter = `blur(${Math.max(0.5, blur * k).toFixed(2)}px)`;
      g.drawImage(bleedC.c, 0, 0, fw, fh);
      g.restore();
    },
    /** Text into the picture: lines from (x, y) (first baseline), size px, at T and in the eye's colour. */
    text(lines, x, y, { size = 100, weight = 800, lh = 1.08, align = 'left', T = 30, look = null, face = null, track = 0 } = {}) {
      const font = `${weight} ${size}px ${face || fontFamily('"Geist", sans-serif')}`;
      for (const g of eyeOn && look ? [field.g, eye.g] : [field.g]) {
        g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic';
        if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`;
        g.fillStyle = g === field.g ? heatStyle(g, T) : eyeStyle(g, look);
        lines.forEach((l, i) => g.fillText(l, x, y + i * size * lh));
        g.restore();
      }
    },
    /** Raw access for custom drawing: fn(g, tcol) on the heat canvas (in scene pixels). */
    heat(fn) { field.g.save(); fn(field.g, tcol, dcol, tcolA); field.g.restore(); },
    /** Raw access to the eye's canvas (skipped when the eye is off). */
    look(fn) { if (!eyeOn) return; eye.g.save(); fn(eye.g); eye.g.restore(); },
    t: tcol,
    dt: dcol,
    /** The field colour of T at alpha a (for gradients you build yourself). */
    ta: tcolA,
  };

  // the bleed painter: adds heat into the bleed canvas (no eye)
  const bleedPainter = {
    W, H, u, F,
    save() { bleedC.g.save(); }, restore() { bleedC.g.restore(); },
    translate(x, y) { bleedC.g.translate(x, y); }, rotate(a) { bleedC.g.rotate(a); }, scale(x, y = x) { bleedC.g.scale(x, y); },
    add(path, dT, alpha = 1) {
      const g = bleedC.g, p = withPath(g, path);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = typeof dT === 'function' ? dT(g, 'dT', alpha) : dcol(dT, alpha);
      if (p) g.fill(p); else g.fill();
      g.restore();
    },
    line(path, dT, width) {
      const g = bleedC.g, p = withPath(g, path);
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = dcol(dT); g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
      if (p) g.stroke(p); else g.stroke();
      g.restore();
    },
    glow(x, y, r, dT, ry = r) {
      const g = bleedC.g;
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.scale(1, ry / r);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      [[0, 1], [0.3, 0.7], [0.6, 0.3], [1, 0]].forEach(([o, a]) => gr.addColorStop(o, dcol(dT * a)));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.restore();
    },
    text(lines, x, y, { size = 100, weight = 800, lh = 1.08, align = 'left', dT = 8, face = null, track = 0 } = {}) {
      const g = bleedC.g;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.font = `${weight} ${size}px ${face || fontFamily('"Geist", sans-serif')}`; g.textAlign = align; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`;
      g.fillStyle = dcol(dT);
      lines.forEach((l, i) => g.fillText(l, x, y + i * size * lh));
      g.restore();
    },
    lin: D.lin, rad: D.rad,
  };

  const readBuf = (x, y, w, h) => {
    const fx = Math.max(0, Math.min(fw - 1, Math.floor(x * k))), fy = Math.max(0, Math.min(fh - 1, Math.floor(y * k)));
    const ww = Math.max(1, Math.min(fw - fx, Math.round(w * k))), hh = Math.max(1, Math.min(fh - fy, Math.round(h * k)));
    const d = field.half ? field.g.getImageData(fx, fy, ww, hh, { pixelFormat: 'rgba-float16' }) : field.g.getImageData(fx, fy, ww, hh);
    const sc = field.half ? 1 : 1 / 255;
    return { d: d.data, ww, hh, fx, fy, sc };
  };

  const C = {
    W, H, u, F, D, k, sres, range,
    /** The field value of T (for custom canvas work). */
    t: tcol,
    /** Start a frame. eye: also paint the eye's picture (needed when a scan or split shows it). */
    begin({ eye: withEye = false, ground = range[0] } = {}) {
      eyeOn = withEye;
      const g = field.g;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
      g.fillStyle = tcol(ground); g.fillRect(0, 0, fw, fh);
      g.setTransform(k, 0, 0, k, 0, 0);
      if (eyeOn) {
        const e = eye.g;
        e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'source-over'; e.globalAlpha = 1; e.filter = 'none';
        e.fillStyle = '#000'; e.fillRect(0, 0, fw, fh);
        e.setTransform(k, 0, 0, k, 0, 0);
      }
      return D;
    },
    /**
     * Show the frame. view: palette ('iron', 'whitehot', 'blackhot', 'rainbow', 'arctic'), lo and
     * hi (the level and span in °C), iso (°C, isotherm above it; null = off), scan ({x, tilt,
     * side, glow}: the eye's picture on the far side of a line at x px), split (x px of a fixed
     * divider), noise (°C, 0.07), dde (detail, 0.6), fade (to black), flat (0–1: the shutter's
     * flat field), freeze (a time whose grain holds still).
     */
    end(time, view = {}) {
      const o = {
        lo: 0, hi: 40, palette: 'iron', iso: null, scan: null, split: null, noise: 0.07, fpn: 0.05, shade: 0.35,
        dde: 0.6, fade: 0, flat: 0, freeze: null, ...view,
      };
      const st = step(o.freeze ?? time, 12);
      const showEye = eyeOn && (o.scan || o.split != null);
      const scan = o.scan ? [o.scan.x, o.scan.tilt || 0, o.scan.side || 1, o.scan.glow ?? 1] : [-1e6, 0, 1, 0];
      const split = o.split != null ? [o.split, o.splitSide || 1, 0, 0] : [-1, 1, 0, 0];
      run(field.c, eye.c, {
        half: field.half, vis: showEye ? 1 : 0, sw: sres[0], sh: sres[1],
        lo0, span0, stp: st, noise: o.noise, fpn: o.fpn, shade: o.shade, blurK: 0.55,
        lo: o.lo, hi: o.hi, pal: PAL_ROW[o.palette] ?? 0, npal: PALETTE_NAMES.length, dde: o.dde,
        iso: o.iso ?? 1e4, isoOn: o.iso == null ? 0 : 1, vstep: st, vnoise: 0.05,
        fade: o.fade, flatK: o.flat, flatT: (o.lo + o.hi) / 2, scan, split,
      });
    },
    /** The temperature at (x, y) in scene px, averaged over a square of radius r px. */
    read(x, y, r = 4) {
      const { d, ww, hh, sc } = readBuf(x - r, y - r, 2 * r + 1, 2 * r + 1);
      let s = 0;
      for (let i = 0; i < ww * hh; i++) s += d[i * 4] * sc;
      return lo0 + (s / (ww * hh)) * span0;
    },
    /** min, max, avg (°C) and where max and min are, inside a box in scene px. */
    stats(x, y, w, h) {
      const { d, ww, hh, fx, fy, sc } = readBuf(x, y, w, h);
      let mn = Infinity, mx = -Infinity, s = 0, imx = 0, imn = 0;
      for (let i = 0; i < ww * hh; i++) {
        const v = d[i * 4] * sc;
        s += v;
        if (v > mx) { mx = v; imx = i; }
        if (v < mn) { mn = v; imn = i; }
      }
      const at = i => ({ x: (fx + (i % ww) + 0.5) / k, y: (fy + Math.floor(i / ww) + 0.5) / k });
      return { min: lo0 + mn * span0, max: lo0 + mx * span0, avg: lo0 + (s / (ww * hh)) * span0, maxAt: at(imx), minAt: at(imn) };
    },
    /** An actor box in scene px. */
    box(x, y, w, h) { return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; },
    /** A deterministic value for this camera's seed. */
    rnd: (key, i = 0) => random(`${seed}:${key}`, i),
  };
  return C;
}

// ---------------------------------------------------------------- the readout's noise

/**
 * A reading as the camera shows it: the measured value plus the meter's own flicker in the last
 * digit, refreshed `hz` times a second. Pure in time.
 */
export function flicker(value, time, seed = 'm', { hz = 4, amp = 0.06 } = {}) {
  const s = step(time, hz);
  return value + (random(`flk:${seed}`, s) - 0.5) * 2 * amp;
}

/** Formats a temperature with one decimal and a real minus sign. */
export const fmtT = (T, dec = 1) => (T < 0 && Math.abs(T) >= 0.05 ? '−' : '') + Math.abs(T).toFixed(dec);

// ---------------------------------------------------------------- text helpers

let MEAS = null;
/** The width of a string in px at the given CSS font. */
export function measure(str, font) {
  if (!MEAS) MEAS = document.createElement('canvas').getContext('2d');
  MEAS.font = font;
  return MEAS.measureText(String(str)).width;
}
/** Ink extent of a string: {w, asc, desc}. */
export function ink(str, font) {
  if (!MEAS) MEAS = document.createElement('canvas').getContext('2d');
  MEAS.font = font;
  const m = MEAS.measureText(String(str));
  return { w: m.width, asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent };
}
/** `*word*` runs: [{t, em}]. */
export function runs(str) {
  const out = [];
  String(str).split('*').forEach((t, i) => { if (t) out.push({ t, em: i % 2 === 1 }); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');
/**
 * Breaks marked text into lines no wider than maxW at the font; a marked word keeps its marks.
 * Punctuation that touches a marked word ("*Wärme*.") stays on its line, without a space.
 */
export function wrap(str, font, maxW) {
  const words = [];
  let glue = false;
  for (const r of runs(str)) {
    const parts = r.t.split(/(\s+)/);
    parts.forEach((w, i) => {
      if (!w) return;
      if (/^\s+$/.test(w)) { glue = false; return; }
      const tok = r.em ? `*${w}*` : w;
      if (glue && words.length && i === 0) words[words.length - 1] += tok; else words.push(tok);
      glue = true;
    });
    glue = !/\s$/.test(r.t);
  }
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(plain(next), font) > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.map(l => l.replace(/\* \*/g, ' '));
}
/** As wrap(), with lines evened out so no word is left alone on the last line. */
export function wrapEven(str, font, maxW) {
  const lines = wrap(str, font, maxW);
  if (lines.length < 2) return lines;
  let lo = maxW * 0.4, hi = maxW;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (wrap(str, font, mid).length > lines.length) lo = mid; else hi = mid;
  }
  return wrap(str, font, hi);
}
/** Marked text to HTML (escaped, *word* → <em>). */
export const markup = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// ---------------------------------------------------------------- words written in heat

/** The face for words written in heat: Geist, or the film's own font when it has one. */
export const FACE = () => fontFamily('"Geist", sans-serif');
export const font = (size, weight = 800) => `${weight} ${size}px ${FACE()}`;

/**
 * Lays out marked lines: for each line its x (by align), and for each `*run*` its box. Returns
 * {lines: [{text, x, y, w, runs: [{t, em, x, w}]}], em: box of the first marked run or null}.
 */
export function setLines(lines, x, y, { size, weight = 800, lh = 1.06, align = 'left', track = 0 } = {}) {
  const f = font(size, weight);
  const out = [];
  let em = null;
  lines.forEach((ln, i) => {
    const rs = runs(ln);
    const widths = rs.map(r => measure(r.t, f) + track * size * r.t.length);
    const w = widths.reduce((a, b) => a + b, 0);
    let lx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const ly = y + i * size * lh;
    const rr = [];
    rs.forEach((r, j) => {
      rr.push({ t: r.t, em: r.em, x: lx, w: widths[j] });
      if (r.em && !em) {
        const m = ink(r.t.trim(), f);
        em = { x: lx, y: ly - m.asc, w: widths[j], h: m.asc + m.desc, line: i };
      }
      lx += widths[j];
    });
    out.push({ text: plain(ln), x: align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y: ly, w, runs: rr });
  });
  return { lines: out, em };
}

/**
 * Words as heat left on a surface: a crisp core of dT °C (emDT for marked runs) and a glow that
 * has crept into the surface around it (blurred by `blur` px). `cool` 0…1 lets it cool and spread.
 */
export function heatWords(D, set, { size, weight = 800, dT = 7, emDT = 11, blur = null, cool = 0, track = 0, within = null } = {}) {
  const k = 1 - cool;
  const f = font(size, weight);
  const b = (blur ?? size * 0.09) * (1 + cool * 3);
  D.bleed(B => {
    for (const l of set.lines) for (const r of l.runs) B.text([r.t], r.x, l.y, { size, weight, dT: (r.em ? emDT : dT) * 0.52 * k, track });
  }, b, within);
  D.heat((g, tc, dc) => {
    if (within) g.clip(within);
    g.globalCompositeOperation = 'lighter';
    g.font = f; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`;
    if (cool > 0) g.filter = `blur(${(cool * size * 0.08 * 0.5).toFixed(2)}px)`;
    for (const l of set.lines) for (const r of l.runs) { g.fillStyle = dc((r.em ? emDT : dT) * 0.7 * k * (1 - cool * 0.5)); g.fillText(r.t, r.x, l.y); }
  });
}

/**
 * Lays a transparent HTML element (with data-prop) over words painted in the picture, at the same
 * face, size and place, so Studio can find and retype them. (x, y) is the first baseline.
 */
export function ghost(el, set, { size, weight = 800, lh = 1.06, align = 'left' } = {}) {
  if (!el) return;
  const f = font(size, weight);
  if (!MEAS) MEAS = document.createElement('canvas').getContext('2d');
  MEAS.font = f;
  const m = MEAS.measureText('Hg');
  const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
  const L = size * lh;
  const first = set.lines[0];
  if (!first) { el.textContent = ''; return; }
  el.style.font = f;
  el.style.lineHeight = `${L}px`;
  el.style.textAlign = align;
  const x = align === 'center' ? first.x + first.w / 2 : align === 'right' ? first.x + first.w : first.x;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(first.y - ((L - (asc + desc)) / 2 + asc))}px`;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  const txt = set.lines.map(l => l.text).join('\n');
  if (el.textContent !== txt) el.textContent = txt;
}
