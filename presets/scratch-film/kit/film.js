/**
 * scratch-film medium: pictures made straight on film, without a camera, and projected.
 *
 * The film is black stock: exposed and developed, so its emulsion is dense black. The picture
 * is made by taking emulsion away with a needle or a blade (a scratch lets the projector's
 * light through) and by painting transparent dyes into the scraped parts (scratch.js). Every
 * frame is made by hand, so nothing stands still: the drawings change twelve times a second
 * (on twos), and each new drawing is a little different from the last, so the lines boil.
 *
 * `Film` holds one scene's frame. `begin(time)` lays the black stock with its emulsion mottle;
 * the scene draws on `g`; `print({...})` projects it: the strip runs through the gate with its
 * perforations at both sides (the light shines through them), a frame may slip so the frame
 * line rolls through the picture (`roll`), light leaks in at the edges (`leak`), and the print
 * pass adds the gate weave, halation that blooms red-orange round every bright line, the
 * projector's hot centre, flicker, grain in the dyes, pinholes, dust and a scratch from the
 * projector. Everything is a pure function of the time and the seed.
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
  /** a hop: up fast, a short hang, down */
  pop: t => { t = clamp(t); return t < 0.7 ? 1 - (1 - t / 0.7) ** 3 : 1 + Math.sin((t - 0.7) / 0.3 * Math.PI) * 0.05; },
};
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));
/** The drawing on screen: twelve drawings a second. */
export const stepAt = time => Math.floor(time * 12 + 1e-6);
/** The clip time of the drawing on screen (on twos): use it for everything that is drawn. */
export const twos = time => stepAt(time) / 12;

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
/** Smooth 1D value noise in [-1, 1]. */
export function wobble(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  const a = random(String(seed), i) * 2 - 1, b = random(String(seed), i + 1) * 2 - 1;
  return a + (b - a) * s;
}
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
const store = new Map();
/** Builds once per key (setups, tiles). */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

/** The colours: the stock, the light through a scratch, and the dyes painted into the film. */
export const DYE = {
  stock: '#0d0a09',
  light: '#f7efdf',
  amber: '#f4ae3c',
  rose: '#e5487e',
  teal: '#36c1cf',
  leaf: '#93cf4e',
  flame: '#ef6a3a',
  violet: '#8e6cf0',
};

// ---------------------------------------------------------------- the stock

/** Low emulsion mottle on the black: a few variants, one per drawing, so the black crawls a little. */
function mottle(W, H, k) {
  return cached(`mottle:${W}x${H}:${k}`, () => {
    const w = Math.ceil(W / 8), h = Math.ceil(H / 8), c = canvas(w, h), g = c.getContext('2d');
    const d = g.createImageData(w, h), p = d.data, R = rng(`mottle:${k}`);
    const ox = R() * 100, oy = R() * 100;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = wobble(`m${k}a`, x * 0.09 + ox + wobble(`m${k}b`, y * 0.07 + oy) * 1.5) * 0.6 + wobble(`m${k}c`, y * 0.11 + oy + x * 0.03) * 0.4;
      const i = (y * w + x) * 4, v = Math.max(0, n);
      p[i] = 8 + v * 6; p[i + 1] = 6 + v * 4; p[i + 2] = 5 + v * 3; p[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  });
}

// ---------------------------------------------------------------- edge print

// a tiny 3×5 dot font for the edge code (invented key numbers, no maker's name)
const DOTS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
  S: '111100111001111', K: '101101110101101', X: '101101010101101', '-': '000000111000000', ' ': '000000000000000', '.': '000000000000010',
};
function edgeText(g, s, x, y, d) {
  let cx = x;
  for (const ch of s) {
    const m = DOTS[ch] || DOTS[' '];
    for (let i = 0; i < 15; i++) if (m[i] === '1') { g.beginPath(); g.arc(cx + (i % 3) * d, y + Math.floor(i / 3) * d, d * 0.38, 0, TAU); g.fill(); }
    cx += d * 4;
  }
  return cx - x;
}

// ---------------------------------------------------------------- the projector

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D C;
uniform vec2 R;
uniform vec3 wv;
uniform float fr, grain, hal, flick, vig, fadeK, fadeW, leak, leakSide, gpx;
out vec4 o;

uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd(uvec3 p){ return float(pcg(p.x + pcg(p.y + pcg(p.z)))) / 4294967295.; }
float cell(vec2 c, uint f, uint ch){ uvec2 ci = uvec2(ivec2(c) + 8192); return rnd(uvec3(ci, f * 3u + ch)) - .5; }
float noiseAt(vec2 q, uint f, uint ch){
  vec2 i = floor(q), t = fract(q); t = t * t * (3. - 2. * t);
  return mix(mix(cell(i, f, ch), cell(i + vec2(1, 0), f, ch), t.x), mix(cell(i + vec2(0, 1), f, ch), cell(i + vec2(1, 1), f, ch), t.x), t.y);
}
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
// a smooth blur from a coarse mip: a 3×3 tent, so bright lines bloom without blocks
vec3 tent(vec2 uv, float lod){
  vec2 ts = exp2(lod) / R;
  vec3 s = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float w = float((2 - abs(i)) * (2 - abs(j)));
    s += textureLod(C, uv + vec2(i, j) * ts, lod).rgb * w;
  }
  return s / 16.;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec2 c = R * .5, d = px - c;
  float cs = cos(wv.z), sn = sin(wv.z);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + c - wv.xy;
  vec2 uv = q / R;
  vec3 col = texture(C, uv).rgb;
  // halation: the light of every scratch spreads into the black round it, red-orange as in the
  // deepest layer of a colour print
  vec3 hb = tent(uv, 2.5) * .45 + tent(uv, 4.) * .35 + tent(uv, 5.5) * .2;
  float L = lum(col), Lh = lum(hb);
  col += hal * max(Lh - L * .6, 0.) * vec3(1., .48, .24) * 1.1;
  col += hal * hb * vec3(.05, .02, .01);
  // light leaking in at an edge, where the film was struck by light
  if (leak > 0.) {
    float e = leakSide > 0. ? 1. - uv.x : uv.x;
    float n = noiseAt(vec2(uv.y * 2.2, fr * .37), uint(fr * .25), 5u) + .5;
    float m = leak * exp(-e * (5.5 - 2.5 * n)) * (.65 + .55 * n);
    vec3 lc = mix(vec3(.75, .12, .04), vec3(1., .58, .2), smoothstep(.15, .6, m));
    lc = mix(lc, vec3(1., .93, .78), smoothstep(.7, 1.1, m));
    col = 1. - (1. - col) * (1. - clamp(lc * min(m, 1.2), 0., 1.));
  }
  // the projector: a hot centre, the corners falling off, the lamp flickering
  vec2 v = (px / R - .5) * vec2(R.x / R.y, 1.);
  float r = length(v);
  col *= (1.05 - .05 * r) * (1. - vig * smoothstep(.35, 1.15, r));
  col *= flick;
  col = clamp(col, 0., 1.);
  // grain: the dyes clump, a little differently in each layer
  float p = lum(col);
  vec2 gq = px / gpx;
  float gl = noiseAt(gq, uint(fr), 0u) * 1.2 + (rnd(uvec3(uvec2(px), uint(fr) + 7919u)) - .5) * .5;
  vec3 gc = vec3(noiseAt(gq * .8 + 17., uint(fr), 1u), noiseAt(gq * .8 + 41., uint(fr), 2u), noiseAt(gq * .8 + 73., uint(fr), 3u));
  col += grain * (gl * (.02 + .14 * p * (1. - p)) + gc * .05 * p);
  // the black of the stock is never quite black: a warm, deep brown
  col = vec3(.022, .016, .013) + col * .978;
  col = mix(col, vec3(1., .96, .88), fadeW);
  col *= 1. - fadeK;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

/**
 * One scene's film. The scene draws each frame's picture on `g` (a 2D canvas the size of the
 * frame) between `begin(time)` and `print({...})`. `F` tells the format (wide, tall, square),
 * `u` is 1 vmin in px, `t` the time of the drawing on screen (on twos), `step` its number, and
 * `safe` the box inside the perforations where words may stand.
 */
export class Film {
  constructor(canvasEl, { width: W, height: H, seed = 'film' } = {}) {
    this.W = W; this.H = H; this.seed = seed;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.u = Math.min(W, H) / 100;
    const u = this.u;
    // the perforation lanes at both sides, and the safe box inside them
    this.lane = 5.4 * u;
    const m = this.lane + (this.F.tall ? 3.4 : 4.2) * u;
    this.safe = [m, (this.F.tall ? 5 : 6.5) * u, W - 2 * m, H - (this.F.tall ? 10 : 13) * u];
    this.el = canvasEl;
    canvasEl.width = W; canvasEl.height = H;
    this.pic = canvas(W, H); this.g = this.pic.getContext('2d');
    this.out = canvas(W, H); this.o = this.out.getContext('2d');
    this.time = 0; this.step = 0; this.t = 0;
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

  /** Starts the frame at clip time `time`: the black stock with its emulsion mottle. */
  begin(time) {
    this.time = time; this.step = stepAt(time); this.t = this.step / 12;
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.imageSmoothingEnabled = true;
    g.drawImage(mottle(this.W, this.H, this.step % 5), 0, 0, this.W, this.H);
    return this;
  }

  /** A generator for this drawing (changes twelve times a second). */
  R(key) { return rng(`${this.seed}:${key}:${this.step}`); }

  /** The perforation lanes, the edge code, pinholes, dust and the projector's scratch, over the composed frame. */
  _strip(o, roll, perfs, sparkle) {
    const W = this.W, H = this.H, u = this.u, lane = this.lane, step = this.step;
    const P = H + 3.2 * u, n = Math.max(3, Math.round(P / (9.4 * u))), pitch = P / n;
    if (perfs) {
      o.save();
      // the lanes are black stock, a hair denser than the picture
      o.fillStyle = 'rgba(8,6,5,0.9)';
      o.fillRect(0, 0, lane, H); o.fillRect(W - lane, 0, lane, H);
      const pw = 2.5 * u, ph = 3.35 * u, rr = 0.6 * u;
      const hole = (x, y) => { o.beginPath(); o.roundRect(x - pw / 2, y - ph / 2, pw, ph, rr); o.fill(); };
      for (let k = 0; k < n; k++) {
        const y0 = ((roll + (k + 0.5) * pitch) % P + P) % P;
        for (const y of [y0 - P, y0]) {
          if (y < -ph || y > H + ph) continue;
          // the light through the hole, its edge a little darker where the punch left a burr
          o.fillStyle = 'rgba(236,214,178,0.72)'; hole(lane * 0.46, y); hole(W - lane * 0.46, y);
          o.strokeStyle = 'rgba(70,40,25,0.5)'; o.lineWidth = 0.18 * u;
          o.beginPath(); o.roundRect(lane * 0.46 - pw / 2, y - ph / 2, pw, ph, rr); o.stroke();
          o.beginPath(); o.roundRect(W - lane * 0.46 - pw / 2, y - ph / 2, pw, ph, rr); o.stroke();
        }
      }
      // the edge code along the left lane: an invented key number that counts on every foot
      o.fillStyle = 'rgba(244,174,60,0.5)';
      o.save(); o.translate(lane * 0.93, 0); o.rotate(Math.PI / 2);
      const foot = Math.floor(step / 16), d = 0.26 * u;
      for (let k = -1; k < 3; k++) {
        const y0 = ((roll + k * P * 0.5) % P + P) % P;
        edgeText(o, `SK ${String(4100 + foot + k).padStart(4, '0')} - 12`, y0 + 2 * u, 0, d);
      }
      o.restore();
      o.restore();
    }
    // pinholes and fresh nicks in the emulsion: light through them, a few in the dyes' colours
    const R = rng(`${this.seed}:pin:${step}`), cols = ['247,239,223', '247,239,223', '247,239,223', '244,174,60', '54,193,207', '229,72,126'];
    const N = Math.round((14 + R() * 18) * sparkle);
    o.save();
    for (let i = 0; i < N; i++) {
      const x = R() * W, y = R() * H, s = (0.05 + R() ** 3 * 0.32) * u, c = cols[Math.floor(R() * cols.length)];
      o.fillStyle = `rgba(${c},${0.45 + R() * 0.5})`;
      if (R() < 0.75) { o.beginPath(); o.arc(x, y, s, 0, TAU); o.fill(); } else {
        const a = R() * TAU, l = (0.4 + R() * 1.6) * u;
        o.strokeStyle = o.fillStyle; o.lineWidth = Math.max(1, s * 0.8); o.lineCap = 'round';
        o.beginPath(); o.moveTo(x, y); o.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); o.stroke();
      }
    }
    // dust on the print: dark specks and now and then a hair (they only show against the light)
    for (let i = 0, m = Math.floor(R() * 5 * sparkle); i < m; i++) {
      o.fillStyle = 'rgba(12,8,6,0.8)'; o.beginPath(); o.arc(R() * W, R() * H, (0.08 + R() * 0.25) * u, 0, TAU); o.fill();
    }
    const Rh = rng(`${this.seed}:hair:${Math.floor(this.time / 1.1)}`);
    if (Rh() < 0.3 * sparkle) {
      const x0 = (0.15 + Rh() * 0.7) * W, y0 = (0.15 + Rh() * 0.7) * H, l = (5 + Rh() * 8) * u, a = Rh() * TAU;
      o.strokeStyle = 'rgba(10,7,5,0.75)'; o.lineWidth = Math.max(1, 0.1 * u);
      o.beginPath(); o.moveTo(x0, y0);
      o.bezierCurveTo(x0 + Math.cos(a) * l * 0.5, y0 + Math.sin(a) * l * 0.5, x0 + Math.cos(a + 2) * l * 0.6, y0 + Math.sin(a + 1.4) * l * 0.7, x0 + Math.cos(a + 0.8) * l, y0 + Math.sin(a + 0.9) * l);
      o.stroke();
    }
    // a scratch from the projector, running down the reel for a few seconds
    const Rs = rng(`${this.seed}:run:${Math.floor(this.time / 3.2)}`);
    if (Rs() < 0.55 * sparkle) {
      const x = (0.12 + Rs() * 0.76) * W + wobble(`${this.seed}:runx`, this.time * 1.3) * 0.004 * W;
      o.strokeStyle = 'rgba(247,239,223,0.22)'; o.lineWidth = Math.max(1, 0.09 * u);
      o.beginPath(); o.moveTo(x, -2); o.lineTo(x + (R() - 0.5) * 2, H + 2); o.stroke();
    }
    o.restore();
  }

  /**
   * Projects the frame. `perfs` the perforation lanes (true), `roll` px the frame has slipped
   * (the frame line shows), `leak` 0–1 light leaking in from `leakSide` (1 right, -1 left),
   * `grain`, `hal` (halation), `flicker`, `weave`, `vig`, `sparkle` (pinholes, dust, scratch),
   * `black` and `white` fades.
   */
  print({ perfs = true, roll = 0, leak = 0, leakSide = 1, grain = 1, hal = 0.85, flicker = 1, weave = 1, vig = 0.35, sparkle = 1, black = 0, white = 0 } = {}) {
    const W = this.W, H = this.H, u = this.u, o = this.o;
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
    const P = H + 3.2 * u, r = ((roll % P) + P) % P;
    if (r > 0.5) {
      // the frame has slipped: the picture, the frame line, and the next frame's top
      o.fillStyle = '#060404'; o.fillRect(0, 0, W, H);
      o.drawImage(this.pic, 0, r);
      o.drawImage(this.pic, 0, r - P);
    } else o.drawImage(this.pic, 0, 0);
    this._strip(o, r, perfs, sparkle);

    const gl = this.gl, U = this.U, R = rng(`${this.seed}:gate:${this.step}`);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.out);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.C, 0);
    gl.uniform2f(U.R, W, H);
    const t = this.time, k = u / 10.8;
    // hand-made frames never quite register: the picture jumps a little from frame to frame
    const dx = (wobble(`${this.seed}:wx`, t * 0.8) * 1.2 + (R() - 0.5) * 1.8) * weave * k;
    const dy = (wobble(`${this.seed}:wy`, t * 0.6) * 1.6 + (R() - 0.5) * 2.6) * weave * k;
    gl.uniform3f(U.wv, dx, dy, (R() - 0.5) * 0.0012 * weave);
    gl.uniform1f(U.fr, this.step % 4096);
    gl.uniform1f(U.grain, grain);
    gl.uniform1f(U.gpx, 1.7 * k);
    gl.uniform1f(U.hal, hal);
    gl.uniform1f(U.flick, 1 + (R() - 0.5) * 0.09 * flicker + wobble(`${this.seed}:fl`, t * 2.1) * 0.025 * flicker);
    gl.uniform1f(U.vig, vig);
    gl.uniform1f(U.leak, clamp(leak, 0, 1.5));
    gl.uniform1f(U.leakSide, leakSide);
    gl.uniform1f(U.fadeW, clamp(white));
    gl.uniform1f(U.fadeK, clamp(black));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return this;
  }
}
