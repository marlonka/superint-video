/**
 * double-exposure medium: two exposures on one black-and-white negative, and the print made from it.
 *
 * A frame is built the way the camera built it. The first exposure is a subject against a bright
 * sky: a dark silhouette on a pale ground (`first`). The film is wound back and a second picture,
 * a place, is exposed onto the same frame (`second`). On the negative the two exposures add up:
 * where the first left the film clear (the dark silhouette), the second picture prints at full
 * strength; where the first already burnt the film dense (the bright sky), the second can only
 * add a faint ghost. In the positive that is a screen blend, 1 - (1 - a)(1 - b): the place shows
 * inside the figure, and the place's own bright sky dissolves the figure's edge where they meet.
 *
 * `print` then makes the positive in one WebGL2 pass: the frame weaves in the gate, the lens is a
 * little soft, highlights spread into the darks around them (halation, the light wrap that eats
 * the silhouette's edge), the exposure flickers, the print's curve rolls the highlights off to
 * the paper's warm white and keeps a cool, lifted black, and the grain sits in the middle tones.
 * One warm colour survives the black and white: light from a lamp, a window or the low sun.
 * Dust specks, a gate hair and now and then a scratch are drawn onto the frame before it is printed.
 *
 * Grain, weave, flicker and dust change twelve times a second (`exposure index`); everything is a
 * pure function of the time and the seed.
 */
import { random } from '/runtime/scene.js';

export { random };

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
  outQuint: t => 1 - (1 - t) ** 5,
};
/** The exposure index: the film's grain, weave and dust change twelve times a second. */
export const exposureAt = time => Math.floor(time * 12 + 1e-6);

/** A seeded generator of numbers in [0, 1). */
export function rng(seed) {
  let a = (Math.floor(random(String(seed), 0) * 2 ** 32) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth 1D value noise in [-1, 1] (for wind, breathing, drift). */
export function wobble(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  const a = random(String(seed), i) * 2 - 1, b = random(String(seed), i + 1) * 2 - 1;
  return a + (b - a) * s;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
const store = new Map();
/** A value built once per key (plates, layers, shapes). Key it by size too. */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
/** A grey of the print at value v (0 black … 1 white), as the scene draws it before printing. */
export const grey = (v, a = 1) => { const k = Math.round(clamp(v) * 255); return a >= 1 ? `rgb(${k},${k},${k})` : `rgba(${k},${k},${k},${a})`; };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The print's tones (theme.css). */
export const TONE = {
  paper: token('paper', '#f2ebde'), haze: token('haze', '#d9d3c8'), silver: token('silver', '#9a9890'),
  slate: token('slate', '#4b5058'), ink: token('ink', '#15181d'), lamp: token('lamp', '#f0a04b'), core: token('lamp-core', '#ffe2b0'),
};

// ---------------------------------------------------------------- the print (WebGL2)

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D C;
uniform vec2 R;
uniform vec3 wv;          // weave: dx, dy (px), rotation (rad)
uniform float fr;         // exposure index (grain pattern)
uniform float grain, hal, halT, soft, flick, vig, con, gam, sat, fadeW, fadeK, grainPx;
uniform vec3 shad, mid, high, halC;
out vec4 o;

uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(uvec3 p){ return float(ihash(p.x + ihash(p.y + ihash(p.z)))) / 4294967295.; }
float cell(vec2 c, uint f){ uvec2 ci = uvec2(ivec2(c) + 8192); return rnd(uvec3(ci, f)) + rnd(uvec3(ci + 3331u, f)) - 1.; }
// film grain: clumps a little larger than a pixel, plus a fine tooth
float grainAt(vec2 px, uint f){
  vec2 q = px / grainPx; vec2 i = floor(q), t = fract(q); t = t * t * (3. - 2. * t);
  float v = mix(mix(cell(i, f), cell(i + vec2(1, 0), f), t.x), mix(cell(i + vec2(0, 1), f), cell(i + vec2(1, 1), f), t.x), t.y);
  return v * 1.35 + .45 * (rnd(uvec3(uvec2(px), f + 7919u)) - .5);
}
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  // the gate weave: the whole frame shifts and turns a hair
  vec2 c = R * .5, d = px - c;
  float cs = cos(wv.z), sn = sin(wv.z);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + c - wv.xy;
  vec2 uv = q / R;
  // a lens that is not quite sharp
  vec3 s0 = texture(C, uv).rgb, s1 = textureLod(C, uv, 1.).rgb;
  vec3 col = mix(s0, s1, soft);
  // halation: bright areas spread into the dark around them
  vec3 h1 = textureLod(C, uv, 3.).rgb, h2 = textureLod(C, uv, 4.5).rgb, h3 = textureLod(C, uv, 6.).rgb;
  vec3 hb = h1 * .45 + h2 * .35 + h3 * .2;
  float hl = max(lum(hb) - halT, 0.) / (1. - halT);
  float L = lum(col);
  vec3 chroma = col - L;
  // exposure into the print
  // A local edge overshoot in the emulsion separates two nearly equal
  // exposures. Suppress it at high-contrast cutouts and on black type.
  float edge = L - lum(h1);
  float separation = edge * (1. - smoothstep(.045, .21, abs(edge))) * 4. * L * (1. - L);
  float e = L * flick + .41 * separation + hal * hl * (1. - L) * .83;
  float p = pow(clamp(e, 0., 1.), gam);
  // The toe holds detail in the silhouette. Compress only the shoulder
  // below paper white so the second image survives a screen exposure.
  float density = p * (1. - .32 * p * (1. - p));
  p = mix(density, density * density * (3. - 2. * density), con);
  // grain lives in the middle tones
  float g = grainAt(px, uint(fr));
  p += grain * g * (.012 + .09 * p * (1. - p) + .025 * (1. - p));
  // vignette of the lens
  vec2 v = (px / R - .5) * vec2(R.x / R.y, 1.);
  p *= 1. - vig * smoothstep(.35, 1.15, length(v) * 1.15);
  // fades: to the paper's white (developing) or to black
  p = mix(p, 1.02, fadeW);
  p *= 1. - fadeK;
  p = clamp(p, 0., 1.);
  // split tone: cool lifted shadows, neutral middle, warm paper highlights
  vec3 t = p < .5 ? mix(shad, mid, p * 2.) : mix(mid, high, p * 2. - 1.);
  // the one colour that survives: warm light, with its own glow
  float warm = max(chroma.r - chroma.b, 0.);
  t += chroma * sat * (1. - fadeW) * (1. - fadeK);
  vec3 hw = hb - lum(hb);
  // The warm layer scatters farther than the silver image. Keep the
  // neutral stock neutral outside highlights and both fades neutral.
  vec3 scatter = h3 - vec3(lum(h3));
  vec3 fringe = halC * (max(hw.r - hw.b, 0.) * 1.65 + max(scatter.r - scatter.b, 0.) * .75);
  t += hal * fringe * (1. - fadeW) * (1. - fadeK);
  // Subtle micro-dither to eliminate dark-shadow posterization on long double-exposure fades.
  t += (rnd(uvec3(uvec2(px), uint(fr) + 19u)) + rnd(uvec3(uvec2(px), uint(fr) + 53u)) - 1.) / 255.;
  o = vec4(clamp(t, 0., 1.), 1.);
}`;

const hex3 = hex => rgb(hex).map(v => v / 255);

/**
 * The stage of one scene. `canvasEl` is the visible canvas (WebGL2); the scene draws onto `g`
 * (the frame, a 2D canvas the size of the film) and `b` (scratch for the second exposure).
 * `F` tells the format (wide, tall, square), `u` is 1 vmin in px.
 */
export class Film {
  constructor(canvasEl, { width: W, height: H, seed = 'film' } = {}) {
    this.W = W; this.H = H; this.seed = seed;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.u = Math.min(W, H) / 100;
    this.el = canvasEl;
    canvasEl.width = W; canvasEl.height = H;
    this.frame = canvas(W, H); this.g = this.frame.getContext('2d');
    this.second2 = canvas(W, H); this.b = this.second2.getContext('2d');
    this.time = 0; this.ex = 0;
    const gl = this.gl = canvasEl.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is missing');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = this.prog = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.U = {};
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i); this.U[a.name] = gl.getUniformLocation(pr, a.name); }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Starts a frame at clip time `time` on a clear (black) frame. */
  begin(time) {
    this.time = time; this.ex = exposureAt(time);
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = '#000'; g.fillRect(0, 0, this.W, this.H);
    return this;
  }

  /** The first exposure: `fn(g)` draws the subject and its bright ground onto the frame. */
  first(fn) { const g = this.g; g.save(); fn(g); g.restore(); return this; }

  /**
   * The second exposure: `fn(b)` draws the place onto a clear frame, which is then exposed onto
   * the first with strength `weight` (0–1). Mode 'screen' adds the light as on the negative;
   * 'matte' prints it only inside `mask(g)` (a path filled by the caller), as a printer's matte
   * does, for night pictures where the ground of the first exposure is dark.
   */
  second(fn, { weight = 1, mode = 'screen', mask = null, soft = 0 } = {}) {
    if (weight <= 0) return this;
    const b = this.b, W = this.W, H = this.H;
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.filter = 'none';
    b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
    b.save(); fn(b); b.restore();
    if (mode === 'matte' && mask) {
      b.save(); b.globalCompositeOperation = 'destination-in';
      if (soft > 0) b.filter = `blur(${soft}px)`;
      b.fillStyle = '#fff'; mask(b); b.restore();
    }
    const g = this.g;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = clamp(weight);
    g.globalCompositeOperation = mode === 'matte' ? 'source-over' : 'screen';
    g.drawImage(this.second2, 0, 0);
    g.restore();
    return this;
  }

  /** Draws onto the frame after the exposures (type, the lamp's glow, a printed title). */
  over(fn) { const g = this.g; g.save(); fn(g); g.restore(); return this; }

  /** Dust on the negative (white specks) and a few dark ones, a gate hair, now and then a scratch. */
  dust(amount = 1) {
    if (amount <= 0) return;
    const g = this.g, W = this.W, H = this.H, u = this.u, R = rng(`${this.seed}:dust:${this.ex}`);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    const n = Math.floor(R() * 5 * amount + (R() < 0.3 ? 2 : 0));
    for (let i = 0; i < n; i++) {
      const x = R() * W, y = R() * H, s = (0.06 + R() ** 2 * 0.3) * u, light = R() < 0.78;
      g.fillStyle = light ? 'rgba(255,253,246,0.86)' : 'rgba(8,9,11,0.7)';
      g.beginPath();
      const k = 5 + Math.floor(R() * 3);
      for (let j = 0; j < k; j++) { const a = (j / k) * TAU, r = s * (0.55 + R() * 0.7); j ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    // a hair caught in the gate stays for about a second, trembling, near an edge
    const span = Math.floor(this.time / 1.1), Rh = rng(`${this.seed}:hair:${span}`);
    if (Rh() < 0.28 * amount) {
      const edge = Rh() < 0.5, x0 = edge ? Rh() * 0.12 * W : W - Rh() * 0.12 * W, y0 = (0.15 + Rh() * 0.7) * H;
      const l = (5 + Rh() * 7) * u, a0 = Rh() * TAU, j = R() - 0.5;
      g.strokeStyle = 'rgba(10,10,12,0.55)'; g.lineWidth = Math.max(1, 0.09 * u); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + Math.cos(a0) * l * 0.4 + j * u, y0 + Math.sin(a0) * l * 0.4, x0 + Math.cos(a0 + 1.6) * l * 0.7, y0 + Math.sin(a0 + 1.2) * l * 0.8 + j * u, x0 + Math.cos(a0 + 0.6) * l, y0 + Math.sin(a0 + 0.9) * l);
      g.stroke();
    }
    // a fine scratch running down the reel for a few seconds
    const ss = Math.floor(this.time / 3.4), Rs = rng(`${this.seed}:scratch:${ss}`);
    if (Rs() < 0.35 * amount) {
      const x = (0.08 + Rs() * 0.84) * W + Math.sin(this.time * 1.3 + Rs() * 9) * 0.004 * W;
      g.strokeStyle = 'rgba(255,252,244,0.22)'; g.lineWidth = Math.max(1, 0.08 * u);
      g.beginPath(); g.moveTo(x, -2); g.lineTo(x + (R() - 0.5) * 1.5, H + 2); g.stroke();
    }
    g.restore();
  }

  /**
   * Prints the frame. Options (0–1 unless said): grain, halation (`hal`), lens softness (`soft`),
   * weave (px scale), flicker, vignette (`vig`), contrast (`con`), gamma (`gam`, print curve),
   * colour (`sat`, how much of the warm light survives), `dust`, `white` (fade to the paper's
   * white, as when a picture develops) and `black` (fade to black).
   */
  print({ grain = 1, hal = 0.55, halT = 0.6, soft = 0.35, weave = 1, flicker = 1, vig = 0.32, con = 0.32, gam = 1.08, sat = 0.9, dust = 0.6, white = 0, black = 0, grainPx = 1.4 } = {}) {
    this.dust(dust);
    const gl = this.gl, U = this.U, W = this.W, H = this.H, R = rng(`${this.seed}:gate:${this.ex}`);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.frame);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.C, 0);
    gl.uniform2f(U.R, W, H);
    // weave: a slow drift plus the frame-to-frame jolt of the claw
    const t = this.time, k = this.u / 10.8;
    const dx = (wobble(`${this.seed}:wx`, t * 0.9) * 0.9 + (R() - 0.5) * 0.7) * weave * k;
    const dy = (wobble(`${this.seed}:wy`, t * 0.7) * 1.2 + (R() - 0.5) * 1.1) * weave * k;
    gl.uniform3f(U.wv, dx, dy, (R() - 0.5) * 0.0006 * weave);
    gl.uniform1f(U.fr, this.ex % 4096);
    gl.uniform1f(U.grain, grain);
    gl.uniform1f(U.grainPx, grainPx * k);
    gl.uniform1f(U.hal, hal);
    gl.uniform1f(U.halT, halT);
    gl.uniform1f(U.soft, soft);
    gl.uniform1f(U.flick, 1 + (R() - 0.5) * 0.045 * flicker + wobble(`${this.seed}:fl`, t * 2.3) * 0.012 * flicker);
    gl.uniform1f(U.vig, vig);
    gl.uniform1f(U.con, con);
    gl.uniform1f(U.gam, gam);
    gl.uniform1f(U.sat, sat);
    gl.uniform1f(U.fadeW, clamp(white));
    gl.uniform1f(U.fadeK, clamp(black));
    gl.uniform3fv(U.shad, hex3('#121519'));
    gl.uniform3fv(U.mid, hex3('#7f7f7b'));
    gl.uniform3fv(U.high, hex3(TONE.paper));
    gl.uniform3fv(U.halC, hex3('#ff9a4a'));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // read one pixel back so the frame is finished before it is captured
    return this;
  }
}

/**
 * The bright ground of the first exposure: a sky from value `top` to `bottom` (0 black … 1
 * white), lightest where the sun stands (`glow` [x, y, r] px). Keep it light: what is bright here
 * burns the second picture out.
 */
export function firstSky(g, W, H, { top = 0.86, bottom = 0.95, glow = null } = {}) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, grey(top)); gr.addColorStop(1, grey(bottom));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (glow) {
    const [x, y, r] = glow, c = g.createRadialGradient(x, y, 0, x, y, r);
    c.addColorStop(0, grey(1, 0.6)); c.addColorStop(1, grey(1, 0));
    g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
