/**
 * silent-film medium: a black-and-white print of a film shot around 1925, projected.
 *
 * A scene draws its frame in greys onto a 2D canvas (`g`): sets, figures, cards, maps, words.
 * `print()` then makes the positive in one WebGL2 pass, the way the lab and the projector made
 * it: the frame weaves in the gate and the projector's aperture rounds its corners; the lens is
 * a little soft; bright parts spread into the dark around them (halation, the glow round a lamp
 * or a white letter); the exposure breathes and flickers a little from frame to frame; the
 * print's curve keeps a deep but not empty black and rolls the whites off to warm silver; the
 * grain is heavy and lives in the middle tones; the reel is worn: specks of dust, a hair in the
 * gate, a scratch running down for a few seconds. A print can be tinted the way the release
 * prints were dyed (amber for day and lamplight, blue for night, rose, green) or toned sepia.
 *
 * The camera ran at sixteen frames a second: `FPS` and `filmTime()` step every movement, the
 * grain, the weave and the dust to that rate, so motion has the jerk of the hand-cranked camera.
 * The print pass follows the one in this project's `double-exposure` preset. Everything is a
 * pure function of the time and the seed.
 */
import { random } from '/runtime/scene.js';

export { random };

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
};
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));

/** The camera's speed: sixteen frames a second. */
export const FPS = 16;
/** The film frame a moment falls in, and its time: every movement steps at the camera's rate. */
export const frameOf = time => Math.floor(time * FPS + 1e-6);
export const filmTime = time => frameOf(time) / FPS;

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
/** Seeded value in [a, b). */
export const R = (seed, i, a = 0, b = 1) => a + (b - a) * random(String(seed), i);
/** Smooth 1D value noise in [-1, 1]. */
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
/** A grey of the picture at value v (0 black … 1 white), as the scene draws it before printing. */
export const grey = (v, a = 1) => { const k = Math.round(clamp(v) * 255); return a >= 1 ? `rgb(${k},${k},${k})` : `rgba(${k},${k},${k},${a})`; };

/** The dyes of a tinted print (multiplied into the positive) and the sepia toner. */
export const TINTS = {
  none: [1, 1, 1],
  amber: [1.0, 0.8, 0.5],
  blue: [0.56, 0.72, 1.0],
  rose: [1.0, 0.74, 0.72],
  green: [0.74, 0.95, 0.7],
  sepia: [1, 1, 1],
};
const TONES = {
  silver: [[0.06, 0.058, 0.055], [0.53, 0.52, 0.5], [0.93, 0.905, 0.86]],
  sepia: [[0.1, 0.065, 0.04], [0.56, 0.44, 0.32], [0.94, 0.89, 0.8]],
};

// ---------------------------------------------------------------- the print (WebGL2)

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D C;
uniform vec2 R;
uniform vec3 wv;          // weave: dx, dy (px), rotation (rad)
uniform float fr;         // frame index (grain pattern)
uniform float grain, hal, halT, soft, flick, vig, con, gam, fadeW, fadeK, grainPx, gate, edge;
uniform vec3 shad, mid, high, tint;
out vec4 o;

uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(uvec3 p){ return float(ihash(p.x + ihash(p.y + ihash(p.z)))) / 4294967295.; }
float cell(vec2 c, uint f){ uvec2 ci = uvec2(ivec2(c) + 8192); return rnd(uvec3(ci, f)) + rnd(uvec3(ci + 3331u, f)) - 1.; }
// silver grain: clumps a little larger than a pixel, and a fine tooth under them
float grainAt(vec2 px, uint f){
  vec2 q = px / grainPx; vec2 i = floor(q), t = fract(q); t = t * t * (3. - 2. * t);
  float v = mix(mix(cell(i, f), cell(i + vec2(1, 0), f), t.x), mix(cell(i + vec2(0, 1), f), cell(i + vec2(1, 1), f), t.x), t.y);
  return v * 1.3 + .5 * (rnd(uvec3(uvec2(px), f + 7919u)) - .5);
}
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  // the gate weave: the picture shifts and turns a hair, frame to frame
  vec2 c = R * .5, d = px - c;
  float cs = cos(wv.z), sn = sin(wv.z);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + c - wv.xy;
  vec2 uv = q / R;
  vec3 s0 = texture(C, uv).rgb, s1 = textureLod(C, uv, 1.).rgb;
  // A bowed strip leaves the centre in focus. Near the gate, softness
  // follows the curvature of the emulsion and a trace of focus breathing.
  float radius = dot(uv - .5, uv - .5);
  float curve = smoothstep(.08, .47, radius) * (.54 + .08 * sin(fr * .23));
  float L = lum(mix(s0, s1, clamp(soft * (1. + curve) + .17 * curve, 0., 1.)));
  // halation: light spreads into the dark round it
  float h = lum(textureLod(C, uv, 3.).rgb) * .45 + lum(textureLod(C, uv, 4.5).rgb) * .35 + lum(textureLod(C, uv, 6.).rgb) * .2;
  float hl = max(h - halT, 0.) / (1. - halT);
  // A small silver halo around fine lights and a wider bloom around
  // windows. Thin highlights survive even when the broad average is dark.
  float local = lum(textureLod(C, uv, 2.).rgb);
  float spill = max(local - L, 0.) * smoothstep(.21, .71, local);
  float e = L * flick + hal * (hl * (1. - L) * .96 + .38 * spill);
  float p = pow(clamp(e, 0., 1.), gam);
  p = mix(p, p * p * (3. - 2. * p), clamp(con * 1.10, 0., 1.));
  // the grain, strongest in the middle tones + anti-banding dither
  float g = grainAt(px, uint(fr));
  p += grain * g * (.016 + .11 * p * (1. - p) + .03 * (1. - p)) + (rnd(uvec3(uvec2(px), uint(fr) + 17u)) - .5) / 255.;
  // the lens darkens its edge
  vec2 v = (px / R - .5) * vec2(R.x / R.y, 1.);
  p *= 1. - vig * smoothstep(.3, 1.2, length(v) * 1.1);
  p = mix(p, 1.02, fadeW);
  p *= 1. - fadeK;
  p = clamp(p, 0., 1.);
  vec3 t = p < .5 ? mix(shad, mid, p * 2.) : mix(mid, high, p * 2. - 1.);
  t *= mix(vec3(1.), tint, smoothstep(.0, .6, p));
  // the projector's aperture: rounded corners and a soft, darker edge just inside
  float m = gate * min(R.x, R.y);
  float dd = box(d - wv.xy, c - edge, m);
  t *= 1. - smoothstep(-1.2, 1.2, dd);
  t *= .84 + .16 * smoothstep(0., max(1., m * .86), -dd);
  o = vec4(clamp(t, 0., 1.), 1.);
}`;

/**
 * The film of one scene. `canvasEl` is the visible canvas (WebGL2); the scene draws onto `g`
 * (the frame, a 2D canvas the size of the picture) in greys. `F` tells the format (wide, tall,
 * square), `u` is 1 vmin in px.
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
    this.time = 0; this.fi = 0;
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

  /** Starts a frame at clip time `time` on black. Returns the film frame's own time (stepped). */
  begin(time, fill = '#000') {
    this.time = time; this.fi = frameOf(time); this.ft = this.fi / FPS;
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = fill; g.fillRect(0, 0, this.W, this.H);
    return this.ft;
  }

  /**
   * The iris: black outside a circle round (cx, cy) of radius r, with the soft edge an iris
   * diaphragm in front of the lens gives. r >= the frame's diagonal leaves the picture open.
   */
  iris(cx, cy, r, soft = 0.12) {
    const g = this.g, W = this.W, H = this.H;
    if (r >= Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.02) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const rr = Math.max(0, r), s = Math.max(2, rr * soft);
    const gr = g.createRadialGradient(cx, cy, Math.max(0, rr - s), cx, cy, rr + s * 0.3);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = gr; g.beginPath(); g.rect(0, 0, W, H); g.fill();
    g.restore();
  }

  /** Dust on the print (pale specks, some dark), a hair in the gate, scratches down the reel. */
  dust(amount = 1, scratches = 1) {
    if (amount <= 0 && scratches <= 0) return;
    const g = this.g, W = this.W, H = this.H, u = this.u, R2 = rng(`${this.seed}:dust:${this.fi}`);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    const n = Math.floor(R2() * 7 * amount + (R2() < 0.35 * amount ? 3 : 0));
    for (let i = 0; i < n; i++) {
      const x = R2() * W, y = R2() * H, s = (0.07 + R2() ** 2 * 0.38) * u, light = R2() < 0.7;
      g.fillStyle = light ? 'rgba(255,253,246,0.9)' : 'rgba(6,6,6,0.75)';
      g.beginPath();
      const k = 5 + Math.floor(R2() * 3);
      for (let j = 0; j < k; j++) { const a = (j / k) * TAU, r = s * (0.5 + R2() * 0.8); j ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.fill();
      // now and then a fibre instead of a speck
      if (R2() < 0.12 * amount) {
        g.strokeStyle = light ? 'rgba(255,253,246,0.6)' : 'rgba(6,6,6,0.55)'; g.lineWidth = Math.max(1, 0.07 * u);
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (R2() - 0.5) * 4 * u, y + (R2() - 0.5) * 4 * u, x + (R2() - 0.5) * 6 * u, y + (R2() - 0.5) * 6 * u); g.stroke();
      }
    }
    // a hair caught in the gate stays for about a second, trembling, near an edge
    const span = Math.floor(this.time / 1.3), Rh = rng(`${this.seed}:hair:${span}`);
    if (Rh() < 0.3 * amount) {
      const left = Rh() < 0.5, x0 = left ? Rh() * 0.1 * W : W - Rh() * 0.1 * W, y0 = (0.1 + Rh() * 0.8) * H;
      const l = (5 + Rh() * 8) * u, a0 = Rh() * TAU, j = R2() - 0.5;
      g.strokeStyle = 'rgba(8,8,8,0.6)'; g.lineWidth = Math.max(1, 0.1 * u); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + Math.cos(a0) * l * 0.4 + j * u, y0 + Math.sin(a0) * l * 0.4, x0 + Math.cos(a0 + 1.6) * l * 0.7, y0 + Math.sin(a0 + 1.2) * l * 0.8 + j * u, x0 + Math.cos(a0 + 0.6) * l, y0 + Math.sin(a0 + 0.9) * l);
      g.stroke();
    }
    // scratches in the emulsion run down the reel for a few seconds each, wandering a little
    for (let k = 0; k < 2; k++) {
      const ss = Math.floor((this.time + k * 1.7) / 3.1), Rs = rng(`${this.seed}:scratch:${k}:${ss}`);
      if (Rs() > 0.42 * scratches) continue;
      const x = (0.06 + Rs() * 0.88) * W + Math.sin(this.time * 1.7 + Rs() * 9) * 0.003 * W + (R2() - 0.5) * 0.15 * u;
      const a = 0.12 + Rs() * 0.2;
      g.strokeStyle = Rs() < 0.75 ? `rgba(255,252,244,${a})` : `rgba(0,0,0,${a * 1.4})`; g.lineWidth = Math.max(1, (0.06 + Rs() * 0.08) * u);
      const y0 = Rs() < 0.4 ? Rs() * H * 0.6 : -2, y1 = Rs() < 0.4 ? H * (0.4 + Rs() * 0.6) : H + 2;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (R2() - 0.5) * 1.2, y1); g.stroke();
    }
    g.restore();
  }

  /**
   * Prints the frame. Options (0–1 unless said): `tint` ('none', 'amber', 'blue', 'rose',
   * 'green' or 'sepia'), grain, halation (`hal`, from value `halT` up), lens softness (`soft`),
   * weave (px scale), flicker, vignette (`vig`), contrast (`con`), gamma (`gam`), `dust`,
   * `scratches`, `gate` (corner radius of the aperture, share of the short side), `white` (a
   * fade to white) and `black` (a fade to black).
   */
  print({ tint = 'none', grain = 1, hal = 0.6, halT = 0.55, soft = 0.4, weave = 1, flicker = 1, vig = 0.42, con = 0.3, gam = 1.05, dust = 0.7, scratches = 0.8, gate = 0.035, white = 0, black = 0, grainPx = 1.6 } = {}) {
    this.dust(dust, scratches);
    const gl = this.gl, U = this.U, W = this.W, H = this.H, Rg = rng(`${this.seed}:gate:${this.fi}`);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.frame);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.C, 0);
    gl.uniform2f(U.R, W, H);
    // the weave: a slow drift plus the jolt of the claw pulling each frame down
    const t = this.time, k = this.u / 10.8;
    const dx = (wobble(`${this.seed}:wx`, t * 0.8) * 1.1 + (Rg() - 0.5) * 0.9) * weave * k;
    const dy = (wobble(`${this.seed}:wy`, t * 0.6) * 1.6 + (Rg() - 0.5) * 1.6) * weave * k;
    gl.uniform3f(U.wv, dx, dy, (Rg() - 0.5) * 0.0007 * weave);
    gl.uniform1f(U.fr, this.fi % 4096);
    gl.uniform1f(U.grain, grain);
    gl.uniform1f(U.grainPx, grainPx * k);
    gl.uniform1f(U.hal, hal);
    gl.uniform1f(U.halT, halT);
    gl.uniform1f(U.soft, soft);
    // the exposure breathes and flickers a little; never a strobe
    gl.uniform1f(U.flick, 1 + (Rg() - 0.5) * 0.05 * flicker + wobble(`${this.seed}:fl`, t * 1.9) * 0.025 * flicker);
    gl.uniform1f(U.vig, vig);
    gl.uniform1f(U.con, con);
    gl.uniform1f(U.gam, gam);
    gl.uniform1f(U.fadeW, clamp(white));
    gl.uniform1f(U.fadeK, clamp(black));
    gl.uniform1f(U.gate, gate);
    gl.uniform1f(U.edge, 0);
    const tone = TONES[tint === 'sepia' ? 'sepia' : 'silver'];
    gl.uniform3fv(U.shad, tone[0]); gl.uniform3fv(U.mid, tone[1]); gl.uniform3fv(U.high, tone[2]);
    gl.uniform3fv(U.tint, TINTS[tint] || TINTS.none);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // read one pixel back so the frame is finished before it is captured
    return this;
  }
}

/** The tints a block offers as a prop. */
export const tintProp = (def = 'none') => ({ type: 'text', default: def, label: 'Tint of the print: none, amber, blue, sepia, rose or green' });
/** A tint prop's value as a key of TINTS. */
export const tintOf = v => { const k = String(v || '').trim().toLowerCase(); return TINTS[k] ? k : 'none'; };
