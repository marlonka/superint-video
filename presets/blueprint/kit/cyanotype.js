// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * blueprint medium: a cyanotype print of an engineering drawing.
 *
 * A scene is one sheet of blueprint paper, measured in millimetres, seen through a camera. The
 * drawing is made on an exposure canvas (Canvas2D): every line drawn there in red is a line that
 * stayed white when the sheet was printed; black is paper. A WebGL2 compositor (`sheet()`) then
 * prints it: Prussian blue coating mottled by the brush, paper fibre, the creases of a sheet
 * folded to file size with the coating worn along them, a sun-bleached border and pin holes,
 * white specks; the lines take the paper's own white with a soft bleed into the blue and a
 * faint breakup from the coating's grain. The green channel of the exposure is red stamp ink.
 * Everything lies in sheet coordinates, so the camera can travel and zoom over the print and
 * the paper stays sharp and still under the lines.
 *
 * Type that can be edited is HTML in a layer over the print that follows the same camera
 * (`S.place()`, `S.mm()`), lettered on line by line from the left (`letterLines()`,
 * `letterOn()`) and exposed away at the exit like the lines (`S.end({fade})`, `exposeType()`).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** One beat at 100 BPM, in seconds: drafting layers start on beats. */
export const BEAT = 0.6;

/** Easings. `back` lands with a small overshoot, `click` with a short hard settle. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  back: t => { const c1 = 1.3, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  click: t => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 9)),
};

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.5, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Stagger: the progress of item i of n inside an overall progress p (each takes `span` of it). */
export const stagger = (p, i, n, span = 0.5) => clamp((p - (n > 1 ? (i / (n - 1)) * (1 - span) : 0)) / span);

// ---------------------------------------------------------------- tokens and format

/** The theme's colours. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return {
    deep: v('deep', '#12306a'), blue: v('blue', '#1b4283'), light: v('light', '#2b5ea6'),
    line: v('line', '#e4eef9'), table: v('table', '#0c1119'), stamp: v('stamp', '#c4412f'),
  };
}

const rgb = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb01 = hex => rgb(hex).map(v => v / 255);

/** The format's measures: `u` is 1 vmin; `wide` (16:9), `tall` (9:16), else square. */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, cx: width / 2, cy: height / 2 };
}

/** A small seeded generator for textures made once (not per frame). */
export function lcg(seed) {
  let s = Math.floor(random(seed, 0) * 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------- the print (WebGL2)

const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uInk;
uniform vec2 uRes;
uniform vec3 uCam;
uniform vec2 uSheet;
uniform float uSeed, uFade, uFolds, uWear;
uniform vec3 uDeep, uMid, uLight, uLine, uStamp, uTable;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + uSeed * .0137); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), w = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), w.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), w.x), w.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.31; a *= .5; } return s / .97; }
// band limit: 1 while a feature of 'size' mm spans a few pixels, 0 when it would alias
float bl(float size) { return smoothstep(1.3, 3.6, size * uCam.z); }
float ridge(float d, float w) { float x = d / w; return x * exp(-x * x); }

vec3 coat(vec2 p) {
  float big = fbm(p / 150. + 3.1), mid = fbm(p / 34. + 11.7), brush = fbm(vec2(p.x / 230., p.y / 5.2) + 23.9);
  float m = .5 + .95 * (big - .5) + .4 * (mid - .5) + .3 * (brush - .5) * bl(5.);
  vec3 c = m < .5 ? mix(uDeep, uMid, smoothstep(.0, .5, m)) : mix(uMid, uLight, smoothstep(.5, 1., m));
  c *= 1. + .07 * (noise(p * .85 + 3.) - .5) * bl(1.2) + .06 * (noise(p * 2.3 + 9.) - .5) * bl(.45);
  return c;
}

vec3 paper(vec2 p) {
  vec3 c = coat(p);
  vec3 worn = mix(uLight, uLine, .38);
  float wearAll = 0.;
  // the folds: three across and one along, as a sheet folded to file size. Each crease is a
  // soft valley or ridge (shade on one side, light on the other) with a fine crack in the
  // coating along it that wanders in strength but never breaks into dashes.
  for (int i = 1; i <= 4; i++) {
    bool across = i < 4;
    float pos = across ? uSheet.x * float(i) / 4. : uSheet.y * .5;
    float along = across ? p.y : p.x;
    float d = (across ? p.x : p.y) - pos - 1.8 * (noise(vec2(along / 70., float(i) * 5.3)) - .5);
    float side = (i == 2) ? -1. : 1.;
    c *= 1. + uFolds * side * (.075 * ridge(d, 3.4) + .05 * ridge(d, .75) * bl(.75));
    float crack = exp(-(d * d) / .2) * (.25 + .5 * fbm(vec2(along / 16., float(i) * 3.7))) * bl(.5);
    float band = exp(-(d * d) / 26.) * .26 * fbm(vec2(along / 34., float(i) * 1.9));
    wearAll = max(wearAll, max(crack, band));
  }
  c = mix(c, worn, clamp(wearAll * uWear * .55, 0., .6));
  // a sun-bleached, worn border and a ragged cut edge
  float e = min(min(p.x, uSheet.x - p.x), min(p.y, uSheet.y - p.y));
  float bleach = smoothstep(26., 0., e + 14. * (fbm(p / 22. + 41.) - .5));
  c = mix(c, mix(uLight, worn, .35), bleach * .5);
  c = mix(c, worn * 1.06, smoothstep(1.3, .3, e + .6 * (noise(p / .8) - .5)) * .8);
  // pin holes at the corners where the sheet was pinned to the board
  for (int i = 0; i < 4; i++) {
    vec2 h = vec2(i == 0 || i == 3 ? 9. : uSheet.x - 9., i < 2 ? 9. : uSheet.y - 9.);
    float r = length(p - h + .3 * vec2(noise(p * 3.) - .5, noise(p * 3. + 4.) - .5));
    c = mix(c, worn * 1.1, smoothstep(1.9, 1., r) * .55);
    c = mix(c, uTable, smoothstep(.75, .55, r));
  }
  // white specks and darker spots in the coating
  c = mix(c, uLine * .9, smoothstep(.986, .997, noise(p / .7 + 41.)) * bl(.7) * .55);
  c *= 1. - .22 * smoothstep(.978, .995, noise(p / 2.6 + 77.));
  return c;
}

void main() {
  vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (s - uRes * .5) / uCam.z + uCam.xy;
  vec2 uv = s / uRes;
  vec3 col;
  bool inside = p.x >= 0. && p.y >= 0. && p.x <= uSheet.x && p.y <= uSheet.y;
  if (inside) {
    col = paper(p);
    vec4 e0 = texture(uInk, uv);
    vec4 e1 = textureLod(uInk, uv, 1.5);
    vec4 e2 = textureLod(uInk, uv, 3.);
    float grain = mix(.93, .76 + .26 * noise(p * 1.9 + 5.), bl(.55)) * (.9 + .1 * noise(p * .4 + 13.));
    float gone = smoothstep(uFade - .2, uFade, fbm(p / 4. + 31.) * .92 + .04);
    float L = e0.r * grain * gone;
    float halo = (e1.r * .32 + e2.r * .17) * gone;
    col = mix(col, uLine, clamp(L * .97 + halo * (1. - L), 0., 1.));
    float st = e0.g;
    if (st > .002) {
      float voids = smoothstep(.3, .62, fbm(p / 1.4 + 61.) * .72 + noise(p * 1.2) * .42);
      col = mix(col, uStamp * (.88 + .18 * noise(p / 5.)), clamp(st * voids * .9, 0., .9));
    }
  } else {
    col = uTable * (.86 + .22 * fbm(p / 18. + 5.));
    vec2 q = p - vec2(2.2, 3.6);
    vec2 d = max(vec2(0.) - q, q - uSheet);
    float out_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
    col *= 1. - .6 * smoothstep(5., -1., out_);
  }
  vec2 v = uv - .5;
  col *= 1. - .2 * dot(v, v) * 1.6;
  o = vec4(col, 1.);
}`;

function compositor(canvas, width, height) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('blueprint: WebGL2 is not available');
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`blueprint print: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`blueprint print: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const U = {};
  for (const n of ['uInk', 'uRes', 'uCam', 'uSheet', 'uSeed', 'uFade', 'uFolds', 'uWear', 'uDeep', 'uMid', 'uLight', 'uLine', 'uStamp', 'uTable']) U[n] = gl.getUniformLocation(program, n);
  gl.uniform1i(U.uInk, 0);
  gl.viewport(0, 0, width, height);
  return (ink, o) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform2f(U.uRes, width, height);
    gl.uniform3f(U.uCam, o.cam.x, o.cam.y, o.cam.k);
    gl.uniform2f(U.uSheet, o.size[0], o.size[1]);
    gl.uniform1f(U.uSeed, o.seed);
    gl.uniform1f(U.uFade, o.fade);
    gl.uniform1f(U.uFolds, o.folds);
    gl.uniform1f(U.uWear, o.wear);
    for (const [u, c] of [['uDeep', o.C.deep], ['uMid', o.C.blue], ['uLight', o.C.light], ['uLine', o.C.line], ['uStamp', o.C.stamp], ['uTable', o.C.table]]) gl.uniform3fv(U[u], rgb01(c));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Wait for the print: drawn in software, it can still be on its way when the frame is
    // captured, and the capture then shows the frame before. Reading one pixel back waits.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
  };
}

/** The coating's grain as a CSS mask for the lettering (made once per document). */
let grainUrl = null;
function grainMask(seed) {
  if (grainUrl) return grainUrl;
  const n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n), rnd = lcg(`${seed}-letter-grain`);
  // soft value noise: specks of a few pixels between 84 % and 100 % opacity
  const cell = 4, grid = [];
  for (let i = 0; i < (n / cell + 1) ** 2; i++) grid.push(rnd());
  const at = (x, y) => grid[(y % (n / cell)) * (n / cell + 1) + (x % (n / cell))];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    const a = 0.88 + 0.12 * Math.min(1, Math.max(0, (v - 0.2) / 0.6)) - (rnd() < 0.005 ? 0.2 : 0);
    const i = (y * n + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(255 * a);
  }
  g.putImageData(img, 0, 0);
  grainUrl = `url(${c.toDataURL('image/png')})`;
  return grainUrl;
}

/**
 * Sets up one sheet for a scene; call once from the first render. `canvas` is the visible
 * print, `type` the HTML type layer, `size` the sheet in millimetres (an A1 sheet by default),
 * `scale` the standard view in vmin per millimetre. Returns the sheet object `S`:
 *
 * - `S.g` the exposure context, drawing in sheet millimetres (red = line, green = stamp ink,
 *   black = paper); `S.C` the colours, `S.F` the format, `S.u` 1 vmin in px.
 * - `S.begin(time, {x, y, zoom})` clears the exposure and points the camera at sheet point
 *   (x, y) mm, `zoom` times the standard view; `S.end({fade, folds})` prints the frame.
 * - `S.k` px per mm now, `S.k0` at the standard view; `S.lw(px)` a pen width given in px at the
 *   standard view, in sheet units, thickening less than the zoom so wides keep their lines.
 * - `S.screen(x, y)` sheet → frame px; `S.sheetAt(px, py)` frame px → sheet.
 * - `S.mm(v)` v millimetres in the type layer's px; `S.place(el, x, y, w)` puts an element at
 *   sheet (x, y), w mm wide.
 * - `S.text(str, x, y, {size, weight, align, alpha, u})` decorative lettering into the exposure
 *   (figures and field names a viewer never edits); `S.nib(x, y)` marks a pen head this frame.
 */
export function sheet(canvas, { width, height, seed = 'blueprint', size = [841, 594], type = null, scale = 0.56 } = {}) {
  canvas.width = width; canvas.height = height;
  const ink = document.createElement('canvas');
  ink.width = width; ink.height = height;
  const g = ink.getContext('2d');
  const C = tokens(), F = frame(width, height);
  const print = compositor(canvas, width, height);
  const k0 = scale * F.u;
  const nibs = [];
  if (type) document.documentElement.style.setProperty('--grain', grainMask(seed));
  const S = {
    g, C, F, u: F.u, w: width, h: height, size, seed, k0, k: k0, cam: { x: size[0] / 2, y: size[1] / 2, k: k0 }, time: 0, ink,
    family: () => fontFamily('"Barlow Semi Condensed", sans-serif'),
    begin(time, { x = size[0] / 2, y = size[1] / 2, zoom = 1 } = {}) {
      S.time = time;
      S.k = k0 * zoom;
      S.cam = { x, y, k: S.k };
      nibs.length = 0;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.setLineDash([]);
      g.fillStyle = '#000'; g.fillRect(0, 0, width, height);
      S.toSheet();
      if (type) {
        const s = S.k / k0, tx = width / 2 - x * S.k, ty = height / 2 - y * S.k;
        type.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`;
      }
      return g;
    },
    /** Sets the exposure's transform to sheet millimetres (after drawing in px). */
    toSheet() {
      const k = S.k;
      g.setTransform(k, 0, 0, k, width / 2 - S.cam.x * k, height / 2 - S.cam.y * k);
    },
    lw: px => (px * Math.pow(S.k / k0, 0.6)) / S.k,
    screen: (x, y) => [(x - S.cam.x) * S.k + width / 2, (y - S.cam.y) * S.k + height / 2],
    sheetAt: (px, py) => [(px - width / 2) / S.k + S.cam.x, (py - height / 2) / S.k + S.cam.y],
    mm: v => v * k0,
    place(el, x, y, w) {
      el.style.left = `${(x * k0).toFixed(2)}px`;
      el.style.top = `${(y * k0).toFixed(2)}px`;
      if (w !== undefined) el.style.width = `${(w * k0).toFixed(2)}px`;
    },
    nib(x, y, strength = 1) { nibs.push(S.xf ? [...S.xf(x, y), strength] : [x, y, strength]); },
    xf: null,
    /** Runs `fn` with the origin at sheet (ox, oy), turned by `angle`: parts drawn in a local frame. */
    within(ox, oy, angle, fn) {
      const c = Math.cos(angle), sn = Math.sin(angle), prev = S.xf;
      const map = (x, y) => [ox + c * x - sn * y, oy + sn * x + c * y];
      S.xf = prev ? (x, y) => prev(...map(x, y)) : map;
      g.save(); g.translate(ox, oy); g.rotate(angle);
      try { fn(map); } finally { g.restore(); S.xf = prev; }
    },
    text(str, x, y, { size: sz = 3.5, weight = 500, align = 'left', alpha = 1, u = 1, spacing = 0.06, rot = 0, caps = true } = {}) {
      if (!str || u <= 0) return 0;
      const s = caps ? String(str).toUpperCase() : String(str);
      const [px, py] = S.screen(x, y), fs = sz * S.k;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.translate(px, py);
      if (rot) g.rotate(rot);
      g.font = `${weight} ${fs.toFixed(2)}px ${S.family()}`;
      g.letterSpacing = `${(spacing * fs).toFixed(2)}px`;
      g.textAlign = align; g.textBaseline = 'alphabetic';
      const tw = g.measureText(s).width;
      g.fillStyle = `rgba(255, 0, 0, ${alpha})`;
      if (u < 1) {
        const x0 = align === 'center' ? -tw / 2 : align === 'right' ? -tw : 0;
        g.beginPath(); g.rect(x0 - fs * 0.2, -fs * 1.3, (tw + fs * 0.2) * u + fs * 0.1, fs * 1.8); g.clip();
        const hx = x0 + tw * u, hy = -fs * 0.36, c = Math.cos(rot), sn = Math.sin(rot);
        nibs.push(S.sheetAt(px + c * hx - sn * hy, py + sn * hx + c * hy).concat(0.7));
      }
      g.fillText(s, 0, 0);
      g.restore();
      return tw / S.k;
    },
    textWidth(str, { size: sz = 3.5, weight = 500, spacing = 0.06, caps = true } = {}) {
      const s = caps ? String(str).toUpperCase() : String(str), fs = sz * S.k;
      g.save();
      g.font = `${weight} ${fs.toFixed(2)}px ${S.family()}`;
      g.letterSpacing = `${(spacing * fs).toFixed(2)}px`;
      const w = g.measureText(s).width;
      g.restore();
      return w / S.k;
    },
    /** Prints the frame. `fade` 0→1 exposes the lines away (the exit), `folds` and `wear` the creases. */
    end({ fade = 0, folds = 1, wear = 1 } = {}) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, k] of nibs) {
        const [px, py] = S.screen(x, y), r = (0.9 + 0.5 * Math.pow(S.k / k0, 0.6)) * F.u * 0.42;
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, `rgba(255, 0, 0, ${0.85 * k})`);
        gr.addColorStop(0.3, `rgba(255, 0, 0, ${0.35 * k})`);
        gr.addColorStop(1, 'rgba(255, 0, 0, 0)');
        g.fillStyle = gr;
        g.fillRect(px - r, py - r, 2 * r, 2 * r);
      }
      g.restore();
      print(ink, { cam: S.cam, size, seed: (random(seed, 7) * 97) % 97, fade: fade * 1.12, folds, wear, C });
      S.toSheet();
    },
  };
  return S;
}

// ---------------------------------------------------------------- lettering (HTML)

function lineGroups(el) {
  const lines = [];
  let top = null;
  for (const p of el.children) {
    const t = p.offsetTop;
    if (top === null || t > top + 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* stay plain: the drawing has no accent colour, the kit marks
 * them by other means), fits it if `fit` is given (fitText options, sizes in vmin), then groups
 * the words into lines (`.ln > .li`). A last line of one word takes the word before it along
 * where that adds no line. Rebuilt only when text, width, size or fit change. Returns the lines.
 */
export function letterLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.li')];
  delete el.dataset.source;
  el.classList.remove('set');
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln"><span class="li">${l.map(p => p.outerHTML).join(' ')}</span></span>`).join('');
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * Letters `el` on from `at`: line after line, each wiped on from the left at `speed` letters a
 * second with the pen's head glowing at the front (pass the sheet `S` for the head). Returns
 * the second the last line is done. Lines must be set with `letterLines()` (or plain text: one
 * line). From `out` the type is exposed away with the lines (`exposeType`).
 */
export function letterOn(el, time, { S = null, at = 0, speed = 34, gap = 0.12, out = 0 } = {}) {
  const lines = el.querySelectorAll('.li').length ? [...el.querySelectorAll('.li')] : [el];
  let t0 = at;
  for (const li of lines) {
    const n = Math.max(3, (li.textContent || '').length), dur = n / speed;
    const p = clamp((time - t0) / dur);
    li.style.clipPath = p >= 1 ? '' : `inset(-30% ${((1 - p) * 100).toFixed(2)}% -30% -4%)`;
    if (S && p > 0 && p < 1) {
      const r = li.getBoundingClientRect();
      // the head of the pen, in sheet millimetres (the type layer's own transform included)
      const hx = r.left + r.width * p, hy = r.top + r.height * 0.58;
      S.nib(...S.sheetAt(hx, hy), 0.8);
    }
    t0 += dur + gap;
  }
  exposeType(el, time, out);
  return t0 - gap;
}

/** The exit of lettering: it sinks into the blue as the light develops it away (0.45 s from `out`). */
export function exposeType(el, time, out = 0, dur = 0.45) {
  const k = out > 0 ? ramp(time, out, dur, E.inCubic) : 0;
  el.style.opacity = k > 0 ? (1 - k).toFixed(3) : '';
  el.style.filter = k > 0 ? `blur(${(k * 0.25).toFixed(3)}vmin)` : '';
}

/** Positions an absolutely placed element in frame px (for type that does not lie on the sheet). */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
}

let metricsCache = null;
/** The lettering face's vertical metrics in em (ascent, descent, cap height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `600 1000px ${fontFamily('"Barlow Semi Condensed", sans-serif')}`;
  const m = c.measureText('HÄxg');
  metricsCache = {
    ascent: (m.fontBoundingBoxAscent || 1000) / 1000,
    descent: (m.fontBoundingBoxDescent || 250) / 1000,
    cap: (c.measureText('H').actualBoundingBoxAscent || 700) / 1000,
  };
  return metricsCache;
}
/** From the top of a line box to its baseline, for a font size and line height (em). */
export function baselineIn(size, lineHeight) {
  const { ascent, descent } = metrics();
  return size * ((lineHeight - ascent - descent) / 2 + ascent);
}
/** From the top of a line box to the top of its capitals. */
export function capTopIn(size, lineHeight) {
  return baselineIn(size, lineHeight) - size * metrics().cap;
}
