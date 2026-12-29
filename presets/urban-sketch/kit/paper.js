// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * urban-sketch paper: the medium in code. A frame is a page of a cream sketchbook with a pen
 * drawing on it, pencil under the ink, and loose washes of transparent watercolour over both.
 *
 * Built on the watercolour paint kit of this project (presets/watercolor/kit/paint.js): a scene
 * paints into canvases at the output size that hold absorbance (what the pigment takes out of
 * the red, green and blue light, divided by AMAX) and are added up ('lighter'): `dry` holds
 * washes that have dried, `wet` washes still wet, `gran` the part of every wash that
 * granulates, `ink` the pen line and `lead` the pencil under it. One WebGL2 pass (`end()`)
 * makes the page: the paper's tooth computed and lit from the upper left; wet washes blurred
 * and feathered; dried washes with the dark rim a wash leaves where it stopped; granulating
 * pigment settled into the hollows; the ink crisp and waterproof (washes run over it and never
 * move it), broken a little where the nib skipped over the tooth; graphite caught on the tops
 * of the grain; the gutter of the book; a page that turns. The light is the paper seen through
 * all of it (Beer-Lambert), so the lightest thing in a frame is the paper left bare.
 *
 * Washes are painted once into sprites (`wash()`, cached) and laid every frame (`lay()`), the
 * pen's strokes are drawn every frame up to where the nib has got (pen.js), words are written
 * with the pen in Bad Script (`write()`). Everything is a pure function of time and arguments.
 */
import { random, fontFamily } from '/runtime/scene.js';

/** Absorbance a pigment stores per unit of density is divided by this to fit 8 bits. */
export const AMAX = 4;

// ---------------------------------------------------------------- pigments

/**
 * The pigments: k, absorbance per unit density in linear red, green and blue (what the pigment
 * takes out of the light); gran, how much it granulates (earths and ultramarine settle into the
 * paper, dye colours stay smooth). A density of 1 is a middle wash, 2.5 a strong one.
 */
export const PIG = {
  // the pen: a waterproof brown-black (carbon with a little sepia), and graphite for the pencil
  ink: { k: [3.0, 3.15, 3.35], gran: 0 },
  graphite: { k: [0.62, 0.6, 0.56], gran: 0 },
  ultramarine: { k: [0.9, 1.0, 0.16], gran: 0.95 },
  cerulean: { k: [1.1, 0.42, 0.15], gran: 0.35 },
  indigo: { k: [1.25, 1.05, 0.55], gran: 0.2 },
  payne: { k: [1.0, 0.9, 0.72], gran: 0.3 },
  sap: { k: [0.9, 0.28, 1.0], gran: 0.12 },
  olive: { k: [0.62, 0.42, 1.0], gran: 0.3 },
  viridian: { k: [1.1, 0.3, 0.6], gran: 0.2 },
  ochre: { k: [0.08, 0.3, 0.9], gran: 0.45 },
  gamboge: { k: [0.02, 0.15, 1.1], gran: 0 },
  sienna: { k: [0.2, 0.8, 1.15], gran: 0.6 },
  umber: { k: [0.6, 0.8, 1.05], gran: 0.7 },
  rose: { k: [0.08, 1.0, 0.45], gran: 0 },
  crimson: { k: [0.1, 1.15, 0.8], gran: 0 },
  vermilion: { k: [0.03, 1.2, 1.7], gran: 0.1 },
  violet: { k: [0.5, 1.0, 0.3], gran: 0.5 },
  sepia: { k: [0.8, 0.95, 1.15], gran: 0.25 },
};
const pigOf = p => (typeof p === 'string' ? PIG[p] || PIG.indigo : p || PIG.indigo);
/** Mixes pigments: [[name, share], ...] → a pigment (absorbances add, as in the palette). */
export function mix(...parts) {
  const k = [0, 0, 0];
  let g = 0, t = 0;
  for (const [name, s] of parts) { const P = pigOf(name); for (let i = 0; i < 3; i++) k[i] += P.k[i] * s; g += P.gran * s; t += s; }
  return { k: k.map(v => v / t), gran: g / t };
}
/** The CSS colour that stores `d` of a pigment's absorbance in a canvas. */
export const absorb = (pig, d) => {
  const P = pigOf(pig);
  const c = P.k.map(v => Math.max(0, Math.min(255, Math.round((v * d * 255) / AMAX))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

// ---------------------------------------------------------------- time and chance

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const prog = (time, at, dur) => clamp((time - at) / Math.max(1e-6, dur));
export const ease = {
  out: k => 1 - (1 - k) ** 3,
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
};
export const R = (seed, i, a = 0, b = 1) => a + (b - a) * random(seed, i);

// ---------------------------------------------------------------- shapes

/** Smooth 1D noise in -1..1 (seeded), for edges and fronts. */
export function wave(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return (random(seed, i) * 2 - 1) * (1 - s) + (random(seed, i + 1) * 2 - 1) * s;
}
/** Fractal 1D noise: three octaves of wave(). */
export const fbm1 = (seed, x) => wave(seed, x) * 0.6 + wave(`${seed}b`, x * 2.3) * 0.28 + wave(`${seed}c`, x * 5.1) * 0.12;

/**
 * A closed outline with the ragged edge of a wash: points of a polygon (or a closed list) are
 * resampled every `step` px and pushed in and out along the normal by fractal noise of `amp` px.
 */
export function rough(pts, { amp = 6, step = 6, seed = 'rg', closed = true } = {}) {
  const out = [];
  const n = pts.length, m = closed ? n : n - 1;
  let s = 0;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / step));
    const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
    for (let j = 0; j < k; j++) {
      const t = j / k, d = fbm1(seed, (s + len * t) / (step * 7)) * amp;
      out.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d]);
    }
    s += len;
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** A ragged ellipse (a blot, a tree crown, a cloud) as a closed outline. */
export function blot(cx, cy, rx, ry, { amp = 0.12, lobes = 0, seed = 'bl', n = 64 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + fbm1(seed, i / 5) * amp + (lobes ? Math.abs(Math.sin(a * lobes * 0.5 + random(seed, 99) * 6)) * amp * 0.8 : 0);
    out.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return out;
}
/** Fills an outline (a closed list of points, or a list of them) in a context. */
export function fillPts(g, pts) {
  const polys = Array.isArray(pts[0][0]) ? pts : [pts];
  g.beginPath();
  for (const q of polys) {
    g.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length; i++) g.lineTo(q[i][0], q[i][1]);
    g.closePath();
  }
  g.fill();
}
/**
 * A brush stroke along a path: a ribbon whose width swells from the tip to `w` and tapers at
 * the end, its edges a little ragged. Fills it in g.
 */
export function strokePts(g, pts, { w = 10, seed = 'st', taper = 0.35, tip0 = null, tip1 = null, wobble = 0.15 } = {}) {
  const t0 = tip0 ?? taper, t1 = tip1 ?? taper * 0.7;
  if (pts.length < 2) return;
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1] || 1, left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const t = L[i] / tot, sw = Math.min(1, t / Math.max(1e-3, t0), (1 - t) / Math.max(1e-3, t1)) ** 0.6;
    const hw = (w / 2) * Math.max(0.12, sw) * (1 + fbm1(seed, L[i] / (w * 2)) * wobble);
    left.push([pts[i][0] - (dy / len) * hw, pts[i][1] + (dx / len) * hw]);
    right.push([pts[i][0] + (dy / len) * hw, pts[i][1] - (dx / len) * hw]);
  }
  fillPts(g, [...left, ...right.reverse()]);
}

// ---------------------------------------------------------------- the sheet

const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
const DOWN = HEAD + `uniform sampler2D src; uniform vec2 px; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv + vec2(-px.x, -px.y)).rgb + texture(src, uv + vec2(px.x, -px.y)).rgb
         + texture(src, uv + vec2(-px.x, px.y)).rgb + texture(src, uv + vec2(px.x, px.y)).rgb;
  o = vec4(c * .25, 1.);
}`;
const BLUR = HEAD + `uniform sampler2D src; uniform vec2 dir; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv).rgb * .2270270;
  c += (texture(src, uv + dir * 1.3846154).rgb + texture(src, uv - dir * 1.3846154).rgb) * .3162162;
  c += (texture(src, uv + dir * 3.2307692).rgb + texture(src, uv - dir * 3.2307692).rgb) * .0702703;
  o = vec4(c, 1.);
}`;
const COMP = HEAD + `uniform sampler2D tDry, tWet, tGran, tInk, tLead, D1, D2, W1, W2, W3;
uniform vec2 res; uniform float scale, edgeK, granK, tooth, feather, amax, fade, gutter, turn, skip;
uniform vec3 paper;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1., 0.)), u.x), mix(h12(i + vec2(0., 1.)), h12(i + vec2(1., 1.)), u.x), u.y); }
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// the tooth of a sketchbook's watercolour paper: finer than a full sheet, a little felt
float height(vec2 fc) {
  vec2 p = fc / scale;
  return vn(p / 2.2) * .44 + vn(p / 5.5 + 17.3) * .34 + vn(p / 15. + 41.7) * .22;
}
void main() {
  vec2 fc = gl_FragCoord.xy, uv = fc / res;
  float h = height(fc);
  float hx = height(fc + vec2(1., 0.)) - height(fc - vec2(1., 0.));
  float hy = height(fc + vec2(0., 1.)) - height(fc - vec2(0., 1.));
  vec3 n = normalize(vec3(-hx * tooth, -hy * tooth, 1.));
  vec3 L = normalize(vec3(-.55, .55, .62));
  float shade = 1. + .5 * (dot(n, L) - L.z) + .03 * (vn(fc / (260. * scale)) - .5);
  // the book: the gutter where two pages meet, a shadow down its middle and the pages rising
  if (gutter > 0.) {
    float d = (fc.x - gutter) / res.x;
    shade *= 1. - .2 * exp(-d * d / .00012) - .07 * exp(-abs(d) / .05) + .025 * exp(-pow(abs(abs(d) - .045) / .03, 2.));
  }
  // a page turning over from the lower right: the fold runs up the page, the bare next page
  // shows beyond it, the back of the turning leaf before it, each casting a little shadow
  float A0 = 1.;
  if (turn > 0.) {
    float fold = res.x * (1.04 - 1.25 * turn) + (fc.y / res.y) * res.x * .16 * (1. - turn);
    float leaf = min(res.x - fold, res.x * .34) * .62;
    if (fc.x > fold) { A0 = 0.; shade *= 1. - .3 * exp(-(fc.x - fold) / (.035 * res.x)); }
    else if (fc.x > fold - leaf) { A0 = 0.; shade *= .93 + .09 * (fc.x - fold + leaf) / max(leaf, 1.); }
    else shade *= 1. - .22 * exp(-(fold - leaf - fc.x) / (.018 * res.x));
  }
  // dried washes and the dark rim each leaves where it stopped
  vec3 dry = texture(tDry, uv).rgb * amax;
  vec3 dryB = (texture(D1, uv).rgb * .45 + texture(D2, uv).rgb * .55) * amax;
  vec3 edge = max(dry - dryB, 0.) * edgeK;
  // wet washes: soft, their edges feathered by sampling the blur a little off its place
  vec2 wob = (vec2(vn(fc / (21. * scale)), vn(fc / (21. * scale) + 9.1)) - .5) * feather * scale / res;
  vec3 wet = (texture(W1, uv + wob * .5).rgb * .3 + texture(W2, uv + wob).rgb * .45 + texture(W3, uv + wob * 1.4).rgb * .25) * amax;
  vec3 g = texture(tGran, uv).rgb * amax;
  vec3 A = dry + edge + wet;
  // every pigment sinks a little into the hollows; granulating ones settle there and clump
  A *= 1. + .16 * (.5 - h);
  A += g * granK * ((.56 - h) * 2.4 + (h12(floor(fc / (1.6 * scale))) - .5) * .5);
  // the pen: crisp, waterproof; a thin or fast line skips over the tops of the tooth
  vec3 ink = texture(tInk, uv).rgb * amax;
  ink *= 1. - skip * ss(.56, .8, h) * (1. - .7 * ss(1.4, 3., ink.g));
  // In the absorbent valleys a little waterproof ink follows a fibre past
  // the contour. Keep graphite and broad wet washes independent of this.
  vec2 fibre = vec2(1.05, -.46) * scale / res;
  vec3 wick = max(texture(tInk, uv + fibre).rgb, texture(tInk, uv - fibre).rgb) * amax;
  ink += max(wick - ink, 0.) * .19 * ss(.55, .24, h);
  // the pencil: graphite catches on the tops of the grain
  vec3 lead = texture(tLead, uv).rgb * amax * (.3 + 1.15 * ss(.34, .74, h));
  A = (max(A, 0.) + ink + lead) * fade * A0;
  // Directional sunlight across sketchbook page + warm paper highlights / cool ink-wash shadows.
  vec2 kd = (uv - vec2(.34, .68)) * vec2(res.x / res.y, 1.);
  float sunKey = mix(.93, 1.045, exp(-dot(kd, kd) * .55));
  vec3 col = paper * shade * sunKey * exp(-A * 1.05);
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.95, .97, 1.04), vec3(1.04, 1.01, .96), smoothstep(.16, .85, luma));
  vec3 srgb = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  srgb = clamp((srgb - .5) * 1.04 + .5, 0., 1.);
  srgb += (h12(fc) + h12(fc + 17.3) - 1.) / 255.;
  o = vec4(clamp(srgb, 0., 1.), 1.);
}`;

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return { c, g: c.getContext('2d') };
}

function sheetPass(canvas, W, H) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('urban-sketch: WebGL2 is not available');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`urban-sketch: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`urban-sketch: ${gl.getProgramInfoLog(p)}`);
    const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  const P = { down: program(DOWN), blur: program(BLUR), comp: program(COMP) };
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
  const T = { dry: tex(W, H), wet: tex(W, H), gran: tex(W, H), ink: tex(W, H), lead: tex(W, H) };
  const pyramid = ks => ks.map(k => ({ a: fbo(Math.ceil(W / k), Math.ceil(H / k)), b: fbo(Math.ceil(W / k), Math.ceil(H / k)) }));
  const DL = pyramid([2, 4]), WL = pyramid([2, 4, 8]);
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = target => {
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const upload = (t, c) => { bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); };
  const build = (src, levels) => {
    let s = src, sw = W, shh = H;
    for (const L of levels) {
      gl.useProgram(P.down.p); bind(0, s); gl.uniform1i(P.down.U.src, 0);
      gl.uniform2f(P.down.U.px, 0.5 / sw, 0.5 / shh); gl.uniform2f(P.down.U.dst, L.a.w, L.a.h); pass(L.a);
      gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.src, 0); gl.uniform2f(P.blur.U.dst, L.a.w, L.a.h);
      bind(0, L.a.t); gl.uniform2f(P.blur.U.dir, 1 / L.a.w, 0); pass(L.b);
      bind(0, L.b.t); gl.uniform2f(P.blur.U.dir, 0, 1 / L.a.h); pass(L.a);
      s = L.a.t; sw = L.a.w; shh = L.a.h;
    }
  };
  const sync = new Uint8Array(4);
  return (layers, o) => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    upload(T.dry, layers.dry); upload(T.wet, layers.wet); upload(T.gran, layers.gran); upload(T.ink, layers.ink); upload(T.lead, layers.lead);
    build(T.dry, DL); build(T.wet, WL);
    const C = P.comp;
    gl.useProgram(C.p);
    const units = [['tDry', T.dry], ['tWet', T.wet], ['tGran', T.gran], ['tInk', T.ink], ['tLead', T.lead], ['D1', DL[0].a.t], ['D2', DL[1].a.t], ['W1', WL[0].a.t], ['W2', WL[1].a.t], ['W3', WL[2].a.t]];
    units.forEach(([name, t], i) => { bind(i, t); gl.uniform1i(C.U[name], i); });
    gl.uniform2f(C.U.res, W, H);
    for (const k of ['scale', 'edgeK', 'granK', 'tooth', 'feather', 'amax', 'fade', 'gutter', 'turn', 'skip']) gl.uniform1f(C.U[k], o[k]);
    gl.uniform3fv(C.U.paper, o.paper);
    pass(null);
  };
}

const lin = hex => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255) ** 2.2); };

/** The layers a scene paints into: the three of the washes, the pen and the pencil. */
export const LAYERS = ['dry', 'wet', 'gran', 'ink', 'lead'];
const WASHES = ['dry', 'wet', 'gran'];

/**
 * The page for one scene; make it with `bySize()` (kit.js) so a new frame size gets a new page.
 * Returns P with W, H, u (1 vmin in px), F (format: wide, tall, square), the layers' 2D contexts
 * (`dry`, `wet`, `gran`, `ink`, `lead`), begin(), end(time, opts), camera() and box(x, y, w, h)
 * for actors.
 */
export function sheet(canvas, { width: W, height: H, seed = 'sheet' } = {}) {
  canvas.width = W; canvas.height = H;
  const run = sheetPass(canvas, W, H);
  const L = Object.fromEntries(LAYERS.map(k => [k, canvas2d(W, H)]));
  const aspect = W / H;
  return {
    W, H, seed, u: Math.min(W, H) / 100,
    F: { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 },
    ...Object.fromEntries(LAYERS.map(k => [k, L[k].g])), canvases: L,
    begin() {
      for (const k of LAYERS) {
        const g = L[k].g;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'lighter';
      }
    },
    /**
     * The paper pass. paper: the paper's colour; edgeK: how dark the rim of a dried wash is;
     * granK: how strongly pigment settles into the paper; tooth: how much the paper's grain
     * shows; feather: how far wet edges wander (px at 1080p); skip: how much a pen line breaks
     * on the tooth; gutter: x of the book's gutter in px (0 = a single page); turn: 0..1, the
     * page turning over (the exit); fade: 1 = all the paint and ink, 0 = bare paper.
     */
    end(time, { paper = PAPER, edgeK = 0.7, granK = 0.6, tooth = 0.75, feather = 14, skip = 0.4, gutter = 0, turn = 0, fade = 1 } = {}) {
      run(Object.fromEntries(LAYERS.map(k => [k, L[k].c])), { paper: lin(paper), edgeK, granK, tooth, feather, skip, gutter, turn, fade, amax: AMAX, scale: Math.min(W, H) / 1080 });
    },
    box(x, y, w, h) { return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; },
    /** Looks at the page from (x, y) at zoom z for what is drawn next (a pan over a long page); no arguments resets. */
    camera(x = 0, y = 0, z = 1) { for (const k of LAYERS) L[k].g.setTransform(z, 0, 0, z, -x * z, -y * z); },
  };
}

/** The sketchbook's paper: a warm cream, the ground of every frame. */
export const PAPER = '#f2e9d6';

/**
 * Takes ink and pencil away inside an outline (the place a nearer thing stands, so lines behind
 * it stop at its edge, as a sketcher leaves them out). Layers hold absorbance on an opaque black
 * ground: taking away multiplies toward black.
 */
export function knock(P, pts, { layers = ['ink'], k = 1 } = {}) {
  for (const name of layers) {
    const g = P[name];
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = clamp(k); g.fillStyle = '#000';
    fillPts(g, pts); g.restore();
  }
}

/**
 * Where the colour stops: every wash laid so far is wiped outside a ragged cloud round the
 * subject (blot() points, or any closed outline), so the colour ends in a dried edge while the
 * pen drawing runs on into bare paper, the way a sketch fades out at its edges.
 */
export function vignette(P, pts) {
  for (const name of WASHES) {
    const g = P[name];
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#000';
    g.beginPath(); g.rect(-1e5, -1e5, 2e5, 2e5);
    g.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) g.lineTo(q[0], q[1]); g.closePath();
    g.fill('evenodd'); g.restore();
  }
}

// ---------------------------------------------------------------- washes

const SPRITES = new Map();
/**
 * A wash, painted once into a sprite over the box (x, y, w, h) and cached by `key`, the box
 * and the sheet's size (a key must name the shape: two shapes in one box need two keys). shape(g) fills the wash's outline (in sheet coordinates) in any colour; the kit
 * fills it with `pig` at density `d` and then works it as a painter would:
 * - mottle: how unevenly the pigment lies (0..1), in soft blotches;
 * - grade / gradeX: [start, end] multipliers, a wash that thins toward one side;
 * - charge: other pigments dropped into it while wet, [[pig, density, how many, radius vmin,
 *   area]] (area [x0, y0, x1, y1] as shares of the box, where the drops land; default all of it);
 * - drybrush: 0..1, the brush skipping over the paper's grain, leaving specks of white;
 * - soft: vmin, an edge that ran into wet paper and stays soft (no rim then);
 * - rim: how much pigment the drying water carries to the edge (the dark line a dried wash
 *   has), rimW its width in vmin, bead how much more of it pools along the lower edge.
 * Returns the sprite {c, rim, x, y, w, h, pig, seed}; `rim` is laid only once the wash dries.
 */
export function wash(P, key, box, shape, { pig = 'ultramarine', d = 1, mottle = 0.35, grade = null, gradeX = null, charge = [], drybrush = 0, soft = 0, rim = 0.8, rimW = 0.3, bead = 0.8, reserve = null, reserveDry = 0, seed = key } = {}) {
  // the box and the colours are part of the key, so a wash that moves, grows or changes colour
  // with a prop (in Studio) is painted again
  const k = `${key}|${P.W}x${P.H}|${box.map(Math.round).join(',')}|${JSON.stringify([pig, d, mottle, grade, gradeX, charge, drybrush, soft, rim, rimW, bead, reserveDry])}`;
  let S = SPRITES.get(k);
  if (S) return S;
  const [x, y, w, h] = box.map(Math.round);
  const M = canvas2d(w, h);
  M.g.translate(-x, -y); M.g.fillStyle = '#fff'; shape(M.g); M.g.setTransform(1, 0, 0, 1, 0, 0);
  if (reserve) {
    // paper kept bare (glints, a white sail): drawn by reserve(g), broken by the grain when
    // the brush was dry (reserveDry 0..1)
    const Rv = canvas2d(w, h);
    Rv.g.translate(-x, -y); Rv.g.fillStyle = '#fff'; reserve(Rv.g); Rv.g.setTransform(1, 0, 0, 1, 0, 0);
    if (reserveDry > 0) { Rv.g.globalCompositeOperation = 'destination-in'; Rv.g.drawImage(toothMap(w, h, `${seed}-rv`, reserveDry, P.u), 0, 0); }
    M.g.globalCompositeOperation = 'destination-out'; M.g.drawImage(Rv.c, 0, 0); M.g.globalCompositeOperation = 'source-over';
  }
  let mask = M.c;
  if (soft > 0) {
    const B = canvas2d(w, h);
    B.g.filter = `blur(${Math.max(0.5, soft * P.u)}px)`; B.g.drawImage(M.c, 0, 0);
    mask = B.c;
  }
  const C = canvas2d(w, h), g = C.g;
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = absorb(pig, d); g.fillRect(0, 0, w, h);
  if (charge.length) {
    g.globalCompositeOperation = 'lighter';
    charge.forEach(([cp, cd, n, r, area = [0, 0, 1, 1]], j) => {
      const sd = `${seed}-ch${j}`;
      g.save(); g.filter = `blur(${Math.max(1, r * P.u * 0.35)}px)`; g.fillStyle = absorb(cp, cd);
      for (let i = 0; i < n; i++) {
        const cx = R(sd, i, area[0], area[2]) * w, cy = R(sd, i + 500, area[1], area[3]) * h, rr = r * P.u * R(sd, i + 900, 0.5, 1.2);
        fillPts(g, blot(cx, cy, rr, rr * R(sd, i + 1300, 0.5, 1), { amp: 0.25, seed: `${sd}-${i}`, n: 28 }));
      }
      g.restore();
    });
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
  }
  const shapeAlpha = c => {
    const q = c.getContext('2d');
    if (mottle > 0) { q.globalCompositeOperation = 'destination-in'; q.drawImage(mottleMap(w, h, seed, mottle, P.u), 0, 0); }
    if (drybrush > 0) { q.globalCompositeOperation = 'destination-in'; q.drawImage(toothMap(w, h, seed, drybrush, P.u), 0, 0); }
    for (const [gd, horiz] of [[grade, false], [gradeX, true]]) {
      if (!gd) continue;
      q.globalCompositeOperation = 'destination-in';
      const gr = horiz ? q.createLinearGradient(0, 0, w, 0) : q.createLinearGradient(0, 0, 0, h);
      gd.forEach((v, i) => gr.addColorStop(i / (gd.length - 1), `rgba(0,0,0,${clamp(v)})`));
      q.fillStyle = gr; q.fillRect(0, 0, w, h);
    }
  };
  shapeAlpha(C.c);
  let rimC = null;
  if (rim > 0 && soft <= 0) {
    // the water at the edge of a drying wash keeps flowing outward and leaves its pigment there:
    // inside the outline, fading inward over rimW, heavier along the lower edge (the bead)
    const r = Math.max(1, rimW * P.u), Rm = canvas2d(w, h), B = canvas2d(w, h);
    B.g.filter = `blur(${r}px)`; B.g.drawImage(M.c, 0, -bead * r);
    Rm.g.drawImage(M.c, 0, 0);
    Rm.g.globalCompositeOperation = 'destination-out'; Rm.g.drawImage(B.c, 0, 0);
    Rm.g.globalCompositeOperation = 'destination-in'; Rm.g.drawImage(mottleMap(w, h, `${seed}-rim`, 0.75, P.u * 0.3), 0, 0);
    Rm.g.globalCompositeOperation = 'source-in'; Rm.g.fillStyle = absorb(pig, Math.min(AMAX * 0.95, d * rim * 2)); Rm.g.fillRect(0, 0, w, h);
    if (drybrush > 0) { Rm.g.globalCompositeOperation = 'destination-in'; Rm.g.drawImage(toothMap(w, h, seed, drybrush, P.u), 0, 0); }
    for (const [gd, horiz] of [[grade, false], [gradeX, true]]) {
      if (!gd) continue;
      Rm.g.globalCompositeOperation = 'destination-in';
      const gr = horiz ? Rm.g.createLinearGradient(0, 0, w, 0) : Rm.g.createLinearGradient(0, 0, 0, h);
      gd.forEach((v, i) => gr.addColorStop(i / (gd.length - 1), `rgba(0,0,0,${clamp(v)})`));
      Rm.g.fillStyle = gr; Rm.g.fillRect(0, 0, w, h);
    }
    rimC = Rm.c;
  }
  S = { c: C.c, rim: rimC, x, y, w, h, pig: pigOf(pig), seed };
  if (SPRITES.size > 400) SPRITES.clear(); // props edited many times in Studio: start afresh
  SPRITES.set(k, S);
  return S;
}

// a field of alpha from 1 - m to 1 in soft blotches, so a wash lies unevenly
function mottleMap(w, h, seed, m, u) {
  const c = canvas2d(w, h), g = c.g, img = g.createImageData(c.c.width, c.c.height), D = img.data;
  const cell = Math.max(6, 9 * u), nx = Math.ceil(c.c.width / cell) + 2, ny = Math.ceil(c.c.height / cell) + 2;
  const v = new Float32Array(nx * ny);
  for (let i = 0; i < v.length; i++) v[i] = random(`${seed}-m`, i);
  const v2 = new Float32Array(nx * 3 * ny * 3);
  for (let i = 0; i < v2.length; i++) v2[i] = random(`${seed}-m2`, i);
  for (let yy = 0; yy < c.c.height; yy++) for (let xx = 0; xx < c.c.width; xx++) {
    const fx = xx / cell, fy = yy / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), i = iy * nx + ix;
    const a = v[i] + (v[i + 1] - v[i]) * sx, b = v[i + nx] + (v[i + nx + 1] - v[i + nx]) * sx;
    const f2x = fx * 3, f2y = fy * 3, jx = Math.floor(f2x), jy = Math.floor(f2y), ux = f2x - jx, uy = f2y - jy, j = jy * nx * 3 + jx;
    const a2 = v2[j] + (v2[j + 1] - v2[j]) * ux, b2 = v2[j + nx * 3] + (v2[j + nx * 3 + 1] - v2[j + nx * 3]) * ux;
    const n = (a + (b - a) * sy) * 0.7 + (a2 + (b2 - a2) * uy) * 0.3;
    D[(yy * c.c.width + xx) * 4 + 3] = Math.round(255 * (1 - m * n));
  }
  g.putImageData(img, 0, 0);
  return c.c;
}

// the paper's tooth for dry brush: a fast stroke with little water skips the tops of the grain,
// so the wash breaks into specks and gaps (more of them where `k` is higher)
function toothMap(w, h, seed, k, u) {
  const c = canvas2d(w, h), g = c.g, img = g.createImageData(c.c.width, c.c.height), D = img.data;
  const cell = Math.max(1.5, 0.32 * u), nx = Math.ceil(c.c.width / cell) + 2, ny = Math.ceil(c.c.height / cell) + 2;
  const v = new Float32Array(nx * ny);
  for (let i = 0; i < v.length; i++) v[i] = random(`${seed}-tooth`, i);
  for (let yy = 0; yy < c.c.height; yy++) for (let xx = 0; xx < c.c.width; xx++) {
    const fx = xx / cell, fy = yy / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const i = iy * nx + ix, a = v[i] + (v[i + 1] - v[i]) * tx, b = v[i + nx] + (v[i + nx + 1] - v[i + nx]) * tx, n = a + (b - a) * ty;
    D[(yy * c.c.width + xx) * 4 + 3] = Math.round(255 * clamp((n - k * 0.75) * 4 + 0.5));
  }
  g.putImageData(img, 0, 0);
  return c.c;
}

/**
 * Leaves a margin of bare paper round the picture: everything painted so far is wiped outside
 * a ragged rectangle inset by `inset` vmin, so the washes stop at a hard edge with a dark rim,
 * as a painting does that stops short of the edge of its sheet.
 */
export function margin(P, { inset = 3.5, seed = 'margin', amp = 1.2 } = {}) {
  const { W, H, u } = P, m = inset * u;
  const inner = rough([[m, m], [W - m, m], [W - m, H - m], [m, H - m]], { amp: amp * u, step: 2.2 * u, seed });
  for (const name of WASHES) {
    const g = P[name];
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#000';
    g.beginPath(); g.rect(0, 0, W, H);
    g.moveTo(inner[0][0], inner[0][1]); for (const q of inner.slice(1)) g.lineTo(q[0], q[1]); g.closePath();
    g.fill('evenodd'); g.restore();
  }
}

/**
 * The path the brush has covered of a sprite at progress p: from a side ('left', 'right',
 * 'top', 'bottom') with a ragged front, or out from a point [x, y] as a growing blot.
 */
function cover(g, S, p, from, seed) {
  const m = 6 * (S.h + S.w) / 200 + 4;
  g.beginPath();
  if (from && from.sweep) {
    // round a centre, from angle a0 (a ring, a stroke round a stop)
    const [cx, cy] = from.sweep, a0 = from.a0 ?? -Math.PI / 2, R0 = Math.hypot(S.w, S.h);
    g.moveTo(cx, cy);
    for (let i = 0; i <= 48; i++) { const a = a0 + p * Math.PI * 2.06 * (i / 48); g.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); }
  } else if (Array.isArray(from)) {
    const [cx, cy] = from, rmax = Math.hypot(Math.max(cx - S.x, S.x + S.w - cx), Math.max(cy - S.y, S.y + S.h - cy)) * 1.15;
    const r = rmax * p, n = 48;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, rr = r * (1 + 0.14 * fbm1(seed, i / 4));
      i ? g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
  } else {
    const horiz = from === 'left' || from === 'right';
    const span = horiz ? S.w : S.h, across = horiz ? S.h : S.w, front = -m + p * (span + 2 * m), n = 24;
    const at = k => front + fbm1(seed, k * 3) * m;
    const pts = [];
    for (let i = 0; i <= n; i++) { const q = -m + (i / n) * (across + 2 * m); pts.push([at(i / n), q]); }
    const map = ([s, q]) => {
      if (from === 'left') return [S.x + s, S.y + q];
      if (from === 'right') return [S.x + S.w - s, S.y + q];
      if (from === 'top') return [S.x + q, S.y + s];
      return [S.x + q, S.y + S.h - s];
    };
    const back = from === 'left' || from === 'top' ? -m * 2 : -m * 2;
    const poly = [map([back, -m]), ...pts.map(map), map([back, across + m])];
    g.moveTo(poly[0][0], poly[0][1]);
    for (const q of poly.slice(1)) g.lineTo(q[0], q[1]);
  }
  g.closePath();
}

/**
 * Lays a wash at `time`: the brush covers it from `at` for `dur` seconds (from a side or a
 * point), it stays wet and then dries over `dry` seconds, its edge hardening and darkening.
 * wet: false lays it dry at once (for small, crisp marks). k scales its density (a glaze that
 * fades in, a wash that is lifted again).
 */
export function lay(P, S, time, { at = 0, dur = 0.8, dry = 1.2, from = 'left', wet = true, k = 1 } = {}) {
  const p = ease.out(prog(time, at, dur));
  if (p <= 0 || k <= 0) return;
  // wet: true, false or how wet (0..1; words stay legible while they dry at 0.3 or so)
  const w = wet ? (wet === true ? 1 : wet) * (1 - prog(time, at + dur * 0.6, dry)) : 0;
  const parts = [[P.wet, w, S.c], [P.dry, 1 - w, S.c], [P.gran, S.pig.gran, S.c], [P.dry, S.rim ? (1 - w) ** 2 : 0, S.rim]];
  for (const [g, a, c] of parts) {
    if (a * k <= 0.003) continue;
    g.save();
    if (p < 1) { cover(g, S, p, from, `${S.seed}-f`); g.clip(); }
    g.globalAlpha = clamp(a * k); g.drawImage(c, S.x, S.y);
    g.restore();
  }
}

/**
 * A bloom (a back-run): water creeping back into a drying wash pushes the pigment outward into
 * a cauliflower edge. Inside a lobed blot at (x, y) that grows to radius r from `at`, k of the
 * paint is lifted; the pigment it carried is left as a dark ragged ring of `pig` at `d`.
 */
export function bloom(P, x, y, r, time, { at = 0, grow = 0.9, k = 0.5, pig = null, d = 0.9, seed = 'bloom' } = {}) {
  const p = ease.out(prog(time, at, grow));
  if (p <= 0) return;
  // the edge: small lobes on larger ones, as the water front breaks up while it creeps
  const n = 160, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const q = 1 + fbm1(seed, i / 9) * 0.22 + Math.abs(Math.sin(a * 5.5 + random(seed, 1) * 6)) * 0.1 + Math.abs(Math.sin(a * 17 + random(seed, 2) * 6)) * 0.05;
    pts.push([x + Math.cos(a) * r * q * (0.35 + 0.65 * p), y + Math.sin(a) * r * q * (0.3 + 0.62 * p)]);
  }
  lift(P, pts, { k: k * p, soft: 0.5 * P.u, layers: ['wet', 'dry'] });
  if (!pig) return;
  const g = P.dry;
  g.save(); g.globalAlpha = clamp(p) * 0.8; g.fillStyle = absorb(pig, d); g.filter = `blur(${0.12 * P.u}px)`;
  strokePts(g, [...pts, pts[0]], { w: Math.max(1.2, 0.22 * P.u), seed: `${seed}-ring`, taper: 0.02, wobble: 0.9 });
  g.restore();
}

/**
 * Lifts paint back toward the paper inside an outline (a sponge, a tissue): k of the pigment
 * goes, softly at the edge when `soft` px > 0. The layers hold absorbance in their colour on an
 * opaque ground, so lifting multiplies the colour down (destination-out would only touch alpha,
 * which the paper pass never reads).
 */
export function lift(P, pts, { k = 0.8, soft = 0, layers = ['wet', 'dry', 'gran'] } = {}) {
  for (const name of layers) {
    const g = P[name];
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = clamp(k); g.fillStyle = '#000';
    if (soft > 0) g.filter = `blur(${soft}px)`;
    fillPts(g, pts); g.restore();
  }
}

// ---------------------------------------------------------------- lettering

/** The hand: Bad Script, a quick fountain-pen script, or the film's own font when it has one. */
export const FACE = () => fontFamily("'Bad Script', cursive");
/** Bad Script's vertical metrics (em): ascent and descent of its line box, x-height, capitals. */
export const METRIC = { asc: 1.324, desc: 0.648, x: 0.505, cap: 0.96 };
const font = size => `400 ${size}px ${FACE()}`;
let MEAS = null;
/** The width of a string written at `size` px. */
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
/** Breaks marked text into lines no wider than maxW; a marked word never breaks. */
export function wrap(str, size, maxW) {
  // words with their marks; a mark may end inside a word ("*Tag*.")
  const words = [];
  let em = false, word = '', seg = '';
  const flushSeg = () => { if (seg) { word += em ? `*${seg}*` : seg; seg = ''; } };
  const flushWord = () => { flushSeg(); if (word) { words.push(word); word = ''; } };
  for (const ch of String(str)) {
    if (ch === '*') { flushSeg(); em = !em; } else if (/\s/.test(ch)) flushWord(); else seg += ch;
  }
  flushWord();
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(plain(next), size) > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.map(l => l.replace(/\* \*/g, ' '));
}
/** As wrap(), with the lines evened out so no word is left alone on the last line. */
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
/**
 * Sets text into at most `lines` lines no wider than maxW, shrinking from `size` down to `min`
 * px: {size, lines}.
 */
export function fit(str, size, maxW, { lines = 2, min = size * 0.6 } = {}) {
  let s = size, L = wrapEven(str, s, maxW);
  while ((L.length > lines || Math.max(...L.map(l => measure(plain(l), s))) > maxW) && s > min) { s *= 0.94; L = wrapEven(str, s, maxW); }
  return { size: s, lines: L };
}

/**
 * Words written with the pen: one line of marked text on baseline y from x (align 'left',
 * 'center', 'right') at `size` px, in the pen's ink at density `d`. The nib writes it from left
 * to right from `at` over `dur` seconds (the line shows up to the pen's front, which leans like
 * the hand). bold: a broader nib for titles, as a share of the size (0.03 to 0.05). Marked words
 * (`*word*`) get a loose stroke of wash in `mark` laid under them as soon as they are written.
 * Returns {x, w, end} (end: when the pen lifts).
 */
export function write(P, str, x, y, time, { size = 60, d = 1, bold = 0, align = 'left', at = 0, dur = null, mark = 'vermilion', markD = 0.95, key = '', lead = false } = {}) {
  const text = plain(str), total = measure(text, size);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const dd = dur ?? clamp(text.length * 0.045, 0.3, 1.8);
  const p = prog(time, at, dd);
  if (p > 0) {
    // in pen, or (lead: true) a note in pencil
    const g = lead ? P.lead : P.ink, pig = lead ? 'graphite' : 'ink', lean = size * 0.32, fx = x0 - size * 0.4 + p * (total + size * 0.9);
    g.save();
    if (p < 1) {
      g.beginPath();
      g.moveTo(x0 - size, y - size * 2); g.lineTo(fx + lean, y - size * 2); g.lineTo(fx - lean * 0.6, y + size); g.lineTo(x0 - size, y + size);
      g.closePath(); g.clip();
    }
    g.globalCompositeOperation = 'source-over';
    g.font = font(size); g.textBaseline = 'alphabetic';
    g.fillStyle = absorb(pig, d); g.fillText(text, x0, y);
    if (bold > 0) { g.lineWidth = bold * size; g.lineJoin = 'round'; g.strokeStyle = absorb(pig, d); g.strokeText(text, x0, y); }
    g.restore();
  }
  // the marked words: a quick stroke of colour under each, laid once the pen is past it
  let pre = '';
  for (const r of runs(str)) {
    if (r.em) {
      const a = x0 + measure(pre, size), b = a + measure(r.t, size);
      const done = at + dd * clamp((b - x0) / Math.max(1, total)) + 0.05;
      // under the line, rising a little to the right as a quick brush does
      const pts = [[a - size * 0.1, y + size * 0.17], [(a + b) / 2, y + size * 0.13], [b + size * 0.14, y + size * 0.06]];
      const S = wash(P, `mk|${key}|${r.t}|${Math.round(a)}|${Math.round(y)}|${Math.round(size)}`, [a - size * 0.5, y - size * 0.3, b - a + size * 1.1, size * 0.8],
        g => strokePts(g, pts, { w: size * 0.17, seed: `mk-${r.t}`, taper: 0.25, wobble: 0.25 }), { pig: mark, d: markD * 1.15, mottle: 0.35, rim: 0.9, drybrush: 0.18 });
      lay(P, S, time, { at: done, dur: 0.3, dry: 0.8, from: 'left' });
    }
    pre += r.t;
  }
  return { x: x0, w: total, end: at + dd };
}

// ---------------------------------------------------------------- Studio

/**
 * Lays an HTML element (with data-prop) over written words: same face and size, transparent
 * ink (theme.css `.words`). (x, y) is the first baseline; lines are strings; pitch the line step.
 */
export function proxy(el, x, y, lines, { size = 60, pitch = null, align = 'left' } = {}) {
  if (!el) return;
  const Pt = pitch || size * 1.2;
  const content = (METRIC.asc + METRIC.desc) * size;
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${Pt}px`;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - ((Pt - content) / 2 + METRIC.asc * size))}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}
