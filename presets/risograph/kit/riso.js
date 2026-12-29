// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * risograph press: the medium in code. A frame is drawn as ink densities on up to three plates
 * (one canvas, one colour channel per plate), then printed by a WebGL2 shader onto warm paper:
 * each plate in its own translucent spot ink, with halftone dots on its own screen angle, ink
 * grain, pinholes, feed streaks, uneven density and a few pixels of misregistration. Inks
 * multiply, so two plates make a third colour where they overlap.
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards prints the
 * same sheet.
 *
 * Adapted from Lemo-Opuscar, styles/risograph/demo/riso.js and draw.js (MIT, Copyright (c) 2026
 * SecondFirst Pty Ltd, trading as LemoLab): the plate-channel separation, the overprint and
 * paper-halo drawing, and the print shader (halftone, grain, pinholes, streaks, sweeps,
 * reflection). Rewritten as a reusable press with resolution-independent sizes, a camera,
 * registration kicks and plate-synchronised HTML text.
 */
import { random, reportMissing } from '/runtime/scene.js';

// ---------------------------------------------------------------- inks

/** Ink densities on plates 1, 2, 3 (0 = paper, 1 = solid) as a fill colour for the plate canvas. */
export function ink(a = 0, b = 0, c = 0) {
  const v = x => Math.round(Math.max(0, Math.min(1, x)) * 255);
  return `rgb(${v(a)},${v(b)},${v(c)})`;
}
const inkOf = recipe => Array.isArray(recipe) ? ink(...recipe) : recipe;

/** Zero ink: draws paper, knocking out every plate beneath. */
export const PAPER = [0, 0, 0];

/**
 * Recipes by role, as [key, accent, light] densities: one ink, or two or three overprinted.
 * With the default inks: key = blue, accent = fluorescent pink, light = yellow, keyAccent =
 * violet, keyLight = green, accentLight = orange-red, all = near-black.
 */
export const R = {
  paper: [0, 0, 0], key: [1, 0, 0], accent: [0, 1, 0], light: [0, 0, 1],
  keyAccent: [1, 1, 0], keyLight: [1, 0, 1], accentLight: [0, 1, 1], all: [1, 1, 1],
};
/** A tint: every plate of `recipe` at `k` (0..1). */
export const tint = (recipe, k) => recipe.map(v => v * k);
/** Riso shading: the same colour with more of the key plate on top (a shadow side). */
export const shadeInk = (recipe, k = 0.35) => [Math.min(1, recipe[0] + k), recipe[1], recipe[2]];

/**
 * Stepped tints, for a sky or a shadow in a few flat halftone bands (the other way is a grain
 * gradient, motifs.js sky()). `steps(4, [1, 0, 0])` → about [[.18,0,0], [.41,0,0], [.69,0,0],
 * [1,0,0]], from light to solid.
 */
export function steps(count, recipe, from = 0.18) {
  return Array.from({ length: count }, (_, i) => {
    const k = count === 1 ? 1 : from + (1 - from) * (i / (count - 1)) ** 1.15;
    return recipe.map(v => v * k);
  });
}

/** Mixes two recipes (0 → a, 1 → b). */
export const mixInk = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Named ink sets: [plate 1, plate 2, plate 3] in hex. Plate 1 must carry a silhouette alone. */
export const INK_SETS = {
  classic: ['#0078bf', '#ff48b0', '#ffe800'],        // blue, fluorescent pink, yellow
  harbour: ['#3d5588', '#ff665e', '#ffb511'],        // federal blue, red, sunflower
  orchard: ['#00838a', '#ff7477', '#ffe800'],        // teal, fluorescent orange, yellow
  meadow: ['#3255a4', '#00a95c', '#ffb511'],         // medium blue, green, sunflower
  dusk: ['#765ba7', '#ff48b0', '#ffb511'],           // purple, fluorescent pink, sunflower
};

const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
};

// ---------------------------------------------------------------- print shader

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTex;    // plate densities: r = plate 1, g = plate 2, b = plate 3
uniform sampler2D uMap;    // screen map: r > .5 prints stochastic grain instead of dots
uniform vec2 uRes;
uniform float uScale;      // min(width, height) / 1080
uniform vec2 uOff[3];      // registration offset per plate (px)
uniform float uRot[3];     // registration rotation per plate (rad, about the centre)
uniform float uAng[3];     // screen angle per plate
uniform vec3 uInk[3];
uniform vec3 uPaper;
uniform float uSeed;       // the printed sheet: changes 12 times a second (grain boil)
uniform float uBoil;       // share of the grain that boils
uniform float uSheet;      // the stack: streaks and blots, fixed for a scene
uniform float uPeriod;     // halftone period in px
uniform float uGate[3];    // plate on the press (0..1)
uniform float uSweep[3];   // roller: x up to which a plate is inked (px)
uniform float uGrain;
uniform float uWaterY;     // reflection: water line in px (< 0: none)
uniform float uWaterB;
uniform float uWaterT;
uniform float uWaterAmp;
uniform float uWaterSep;
uniform float uRefl;
out vec4 o;

float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float h21s(vec2 p, float s){ return h21(p + s * 17.13); }
float vn(vec2 p, float s){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  float a = h21s(i, s), b = h21s(i + vec2(1, 0), s), c = h21s(i + vec2(0, 1), s), d = h21s(i + vec2(1, 1), s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

float plateAt(int i, vec2 q){ return texture(uTex, q / uRes)[i]; }

float density(int i, vec2 q){
  float d = plateAt(i, q);
  if (uWaterY > 0. && q.y > uWaterY && q.y < uWaterB) {
    // A reflection: the plates above the water line, mirrored, each swaying on its own phase.
    float fi = float(i), depth = q.y - uWaterY;
    float w = sin(q.y * .09 / uScale + uWaterT * 2.3 + fi * 2.1) * (1. + depth * .012 / uScale) + sin(q.y * .031 / uScale - uWaterT * 1.3 + fi) * .6;
    vec2 r = vec2(q.x + w * uWaterAmp + uWaterSep * (fi - 1.) * 14. * uScale, 2. * uWaterY - q.y);
    float m = r.y > 0. ? plateAt(i, r) : 0.;
    float gap = step(.72, vn(vec2(q.x * .012, q.y * .35) / uScale + uWaterT * vec2(.8, 0), 3.));
    m *= uRefl * (1. - gap * .85);
    d = 1. - (1. - d) * (1. - m);
  }
  return d;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 sp = px / uScale;
  // Uncoated paper: warm, a little uneven, with fibres and the odd inclusion.
  float fibre = vn(sp * vec2(.9, .25), 7.) * .5 + vn(sp * .05, 9.) * .5;
  float cloud = vn(sp * .006, 2.);
  vec3 col = uPaper * (.968 + .03 * fibre + .012 * cloud);
  col *= 1. - step(.9992, h21s(floor(sp * .7), 4.)) * .18;
  float pressure = 0.;
  for (int i = 0; i < 3; i++) {
    if (uGate[i] <= .001) continue;
    vec2 q = rot(px - uRes * .5, uRot[i]) + uRes * .5 - uOff[i];
    // A feed roller cannot keep a sheet perfectly straight. Low-frequency
    // error is fixed to each plate, shared by its screen and the image.
    vec2 feed = vec2(q.y * .004 / uScale, uSheet + float(i));
    q.x += (vn(feed, 17.) - .5) * 2.2 * uScale;
    // The ink drags along the fibres past the trailing edge of a solid.
    float d = density(i, q);
    float drag = plateAt(i, q - vec2(.31, 1.65) * uScale);
    d += max(0., drag - d) * (.045 + .21 * fibre);
    float reveal = 1. - smoothstep(-5. * uScale, 5. * uScale, px.x - uSweep[i]);
    float band = exp(-pow((px.x - uSweep[i]) / (22. * uScale), 2.));
    if (d < .002 && band < .01) continue;
    float fi = float(i);
    vec2 qs = q / uScale;
    float fm = step(.5, texture(uMap, q / uRes).r);
    // Grain on the threshold: a share fixed for the scene, a share that boils with every sheet.
    float n1 = mix(h21s(floor(qs * .9), uSheet + fi * 3.1), h21s(floor(qs * .9), uSeed + fi * 3.1), uBoil);
    float n2 = vn(qs * .33, uSheet * .7 + fi);
    // Halftone dots on this plate's screen angle (they ride with its misregistration).
    vec2 g = rot(q, uAng[i]) / uPeriod;
    float spot = 1. - (cos(6.2831853 * g.x) + cos(6.2831853 * g.y) + 2.) * .25;
    float thr = spot + (n1 - .5) * .16 * uGrain + (n2 - .5) * .12;
    float aa = clamp(length(sin(6.2831853 * g)) * .72 / uPeriod, .06, .27);
    float am = smoothstep(thr - aa, thr + aa, d * 1.06);
    am = mix(d, am, smoothstep(1.8, 3.8, uPeriod));
    // Stochastic grain: the drum's dither, about 2 px at 1080p. The plates share most of one
    // dither (their masters come from one picture), so a mixed tint prints as specks of the
    // mixed colour, not as confetti of every ink.
    vec2 cell = floor(qs * .5);
    float shared = mix(h21s(cell, uSheet * 2.3), h21s(cell, uSeed * 1.7), uBoil * .6);
    float own = h21s(cell, uSheet * 2.3 + fi * 5.7 + 1.);
    float n3 = mix(shared, own, .22);
    float fmc = smoothstep(n3 - .05, n3 + .05, d * 1.04);
    float cov = mix(am, fmc, fm);
    cov = max(cov, smoothstep(.9, 1., d) * .97);
    // Ink gain: solids carry a little more ink along their edges.
    float r = 2.5 * uScale;
    float around = (plateAt(i, q + vec2(r, 0)) + plateAt(i, q - vec2(r, 0)) + plateAt(i, q + vec2(0, r)) + plateAt(i, q - vec2(0, r))) * .25;
    float gain = clamp((d - around) * 2.2, 0., 1.) * smoothstep(.6, 1., d);
    // Starved ink: pale clusters where the drum ran thin, never an even salt of specks.
    float starve = smoothstep(.55, .85, vn(qs * .018, 13. + fi * 4. + uSheet * .21));
    float pin = h21s(floor(qs * .7), uSheet * 1.3 + fi * 7.7);
    cov *= 1. - step(.985 - .05 * starve * uGrain, pin) * (.45 + .35 * starve) * smoothstep(.4, 1., d);
    // Uneven ink: streaks along the feed, slow blots, a density for the whole sheet.
    float streak = vn(vec2(qs.x * .03, qs.y * .0025), 11. + fi + uSheet * .37);
    float blot = vn(qs * .0045, 5. + fi * 2. + uSheet * .13);
    float mottle = vn(qs * .045, 21. + fi * 3. + uSheet * .5);
    float k = clamp(.78 + .12 * streak + .07 * blot + .05 * mottle + .1 * gain - .06 * starve, 0., 1.);
    float c = clamp(cov * k * reveal + band * .45 * smoothstep(0., .25, d), 0., 1.) * uGate[i];
    // A second pass wets the same fibres. Coated flecks take less fresh
    // ink while rough fibres hold a denser overlap of the two colours.
    float pickup = pressure * (fibre - .46) * .32;
    col *= mix(vec3(1.), uInk[i], clamp(c + pickup * c, 0., 1.));
    pressure += (1. - pressure) * c;
  }
  // Directional gallery key-light across uncoated riso cotton stock + crisp fluorescent ink punch.
  vec2 uv2 = px / uRes;
  vec2 kd = (uv2 - vec2(.34, .32)) * vec2(uRes.x / uRes.y, 1.);
  col *= mix(.93, 1.045, exp(-dot(kd, kd) * .55));
  col = clamp((col - .5) * 1.05 + .5, 0., 1.);
  vec2 v2 = uv2 - .5;
  col *= 1. - .12 * dot(v2, v2) * 2.;
  col += (h21s(floor(px), uSeed + 19.) + h21s(floor(px), uSeed + 41.) - 1.) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

function printer(canvas, width, height) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const textures = [0, 1].map(unit => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const filter = unit ? gl.NEAREST : gl.LINEAR;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return texture;
  });
  const names = ['uTex', 'uMap', 'uRes', 'uScale', 'uOff', 'uRot', 'uAng', 'uInk', 'uPaper', 'uSeed', 'uBoil', 'uSheet', 'uPeriod', 'uGate', 'uSweep', 'uGrain', 'uWaterY', 'uWaterB', 'uWaterT', 'uWaterAmp', 'uWaterSep', 'uRefl'];
  const U = Object.fromEntries(names.map(n => [n, gl.getUniformLocation(program, n)]));
  gl.viewport(0, 0, width, height);
  let mapCleared = false;
  return (plate, map, mapUsed, o) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[0]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[1]);
    // An unused map is uploaded once as a single empty pixel, not a full sheet every frame.
    if (mapUsed) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map); mapCleared = false; }
    else if (!mapCleared) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); mapCleared = true; }
    gl.uniform1i(U.uTex, 0);
    gl.uniform1i(U.uMap, 1);
    gl.uniform2f(U.uRes, width, height);
    gl.uniform1f(U.uScale, o.scale);
    gl.uniform2fv(U.uOff, o.offsets.flat());
    gl.uniform1fv(U.uRot, o.rotations);
    gl.uniform1fv(U.uAng, o.angles);
    gl.uniform3fv(U.uInk, o.inks.flat());
    gl.uniform3fv(U.uPaper, o.paper);
    gl.uniform1f(U.uSeed, o.seed);
    gl.uniform1f(U.uBoil, o.boil);
    gl.uniform1f(U.uSheet, o.sheet);
    gl.uniform1f(U.uPeriod, o.period);
    gl.uniform1fv(U.uGate, o.gate);
    gl.uniform1fv(U.uSweep, o.sweep);
    gl.uniform1f(U.uGrain, o.grain);
    const w = o.water;
    gl.uniform1f(U.uWaterY, w ? w.y : -1);
    gl.uniform1f(U.uWaterB, w ? (w.bottom ?? 1e6) : 0);
    gl.uniform1f(U.uWaterT, w ? w.t ?? 0 : 0);
    gl.uniform1f(U.uWaterAmp, w ? (w.amp ?? 7) * o.scale : 0);
    gl.uniform1f(U.uWaterSep, w ? w.sep ?? 0.35 : 0);
    gl.uniform1f(U.uRefl, w ? w.strength ?? 0.6 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Wait for the sheet: drawn in software, it can still be on its way when the frame is
    // captured, and the capture then shows the frame before. Reading one pixel back waits for it.
  };
}

// ---------------------------------------------------------------- registration

/** Stepped time: the characters hold each drawing for two frames (12 a second) while the camera moves every frame. */
export const twos = (time, fps = 12) => Math.floor(time * fps + 1e-6) / fps;

/**
 * A registration kick: the plates jump apart on an accent and settle in about a quarter second,
 * with a little ringing. Returns the kick's strength at `time` (1 at the hit).
 */
export function kickAt(time, at) {
  const t = time - at;
  if (t < 0 || t > 0.9) return 0;
  return Math.exp(-t * 9) * Math.cos(t * 26);
}

// ---------------------------------------------------------------- the press

const DRAWS = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage']);
const READS = new Set(['getTransform', 'measureText', 'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'getImageData', 'isPointInPath', 'isPointInStroke', 'getLineDash', 'getContextAttributes', 'createImageData', 'isContextLost']);
const MIRRORED = new Set(['lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'font', 'textAlign', 'textBaseline', 'letterSpacing', 'wordSpacing', 'direction', 'fontKerning', 'fontStretch', 'imageSmoothingEnabled']);

/**
 * A plate context: every call draws ink densities into its sheet and keeps the sheet's screen
 * map in step, so a shape drawn later knocks out the grain screen of what lies beneath, like the
 * ink. `sheet.used` says whether the map holds any grain.
 */
function plateContext(target, m, state, sheet) {
  return new Proxy(target, {
    get(t, key) {
      const value = t[key];
      if (typeof value !== 'function') return value;
      if (READS.has(key)) return value.bind(t);
      if (!DRAWS.has(key)) return (...args) => { m[key](...args); return value.apply(t, args); };
      return (...args) => {
        const result = value.apply(t, args);
        if (state.grain) {
          m.globalCompositeOperation = 'source-over';
          m.fillStyle = m.strokeStyle = '#fff';
          m.globalAlpha = 1;
          m[key](...args);
          sheet.used = true;
        } else if (sheet.used && t.globalCompositeOperation !== 'lighter') {
          m.globalCompositeOperation = 'destination-out';
          m.fillStyle = m.strokeStyle = '#000';
          m.globalAlpha = t.globalAlpha;
          m[key](...args);
          m.globalCompositeOperation = 'source-over';
        }
        return result;
      };
    },
    set(t, key, value) {
      t[key] = value;
      if (MIRRORED.has(key)) m[key] = value;
      return true;
    },
  });
}

/**
 * Sets up a press for one scene. `canvas` is the visible output canvas (full frame); the plates
 * are an offscreen canvas of the same size. Call once from the first render, with the context's
 * width and height. Options:
 *   inks: three hex colours (default: the theme's --ink-key/accent/light), paper: hex (--paper),
 *   seed: the scene's registration and sheet (a string), register: base misregistration in px
 *   at 1080p (2.5), period: halftone period in px at 1080p (6.5), grain (1), boil (0.3).
 */
export function press(canvas, { width, height, inks, paper, seed = 'riso', register = 2.5, period = 6.5, grain = 1, boil = 0.3 } = {}) {
  canvas.width = width; canvas.height = height;
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) => css.getPropertyValue(`--${name}`).trim() || fallback;
  inks = inks || [token('ink-key', INK_SETS.classic[0]), token('ink-accent', INK_SETS.classic[1]), token('ink-light', INK_SETS.classic[2])];
  paper = paper || token('paper', '#f4eee2');
  const scale = Math.min(width, height) / 1080;
  const sheet = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const plate = sheet(), map = sheet(), spare = sheet(), spareMap = sheet();
  const raw = plate.getContext('2d', { alpha: false });
  const m = map.getContext('2d');
  const sg = spare.getContext('2d');
  const sm = spareMap.getContext('2d');
  const state = { grain: false };
  const main = { used: false }, side = { used: false };
  const mainG = plateContext(raw, m, state, main);
  const sideG = plateContext(sg, sm, state, side);
  let current = mainG, currentRaw = raw;
  const print = printer(canvas, width, height);
  if (!print) reportMissing('The risograph style prints its frames through WebGL2, which this browser does not offer.');

  // Fixed misregistration for the scene: each plate a little off, never the same twice.
  const base = [0, 1, 2].map(i => i === 0 ? [0, 0] : [(random(seed, i * 2) - 0.5) * 2 * register * scale, (random(seed, i * 2 + 1) - 0.5) * 2 * register * scale]);
  const baseRot = [0, 1, 2].map(i => (random(seed, 10 + i) - 0.5) * 0.0012);
  const kickDir = [0, 1, 2].map(i => { const a = random(seed, 20 + i) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });

  const P = {
    width, height, scale, plate, inks, paper,
    /** The context to draw with now: the sheet, or the figure inside `layer`. */
    get g() { return current; },
    /** 1 vmin in px. */
    u: Math.min(width, height) / 100,
    offsets: base.map(o => [...o]),

    /** Starts a sheet: all paper (or `recipe`), identity transform, dot screen everywhere. */
    begin(recipe = PAPER) {
      current = mainG; currentRaw = raw;
      raw.setTransform(1, 0, 0, 1, 0, 0);
      m.setTransform(1, 0, 0, 1, 0, 0);
      raw.globalCompositeOperation = 'source-over';
      raw.globalAlpha = 1;
      raw.filter = 'none';
      raw.fillStyle = inkOf(recipe);
      raw.fillRect(0, 0, width, height);
      if (main.used) m.clearRect(0, 0, width, height);
      main.used = false;
      state.grain = false;
      return mainG;
    },
    /**
     * Camera: world point (x, y) lands in the frame centre at `zoom`; `depth` < 1 moves a far
     * layer less (parallax). Applies to everything drawn after it.
     */
    camera({ x = width / 2, y = height / 2, zoom = 1, depth = 1 } = {}) {
      const z = 1 + (zoom - 1) * depth;
      const cx = width / 2 + (x - width / 2) * depth, cy = height / 2 + (y - height / 2) * depth;
      current.setTransform(z, 0, 0, z, width / 2 - cx * z, height / 2 - cy * z);
    },
    /** Overprint: what `draw` paints adds ink to the plates it names and knocks nothing out. */
    over(draw) {
      const r = currentRaw, op = r.globalCompositeOperation;
      r.globalCompositeOperation = 'lighter';
      try { draw(current); } finally { r.globalCompositeOperation = op; }
    },
    /**
     * Grain screen: what `draw` paints prints as stochastic grain instead of dots. Use it for
     * gradients (a canvas gradient of densities), soft light (a glow, a sky, a shadow) and skin.
     */
    grain(draw) {
      const was = state.grain;
      state.grain = true;
      try { draw(current); } finally { state.grain = was; }
    },
    /**
     * A figure on its own: `draw(ctx)` paints into a spare sheet, a paper-white halo of `halo`
     * px (at 1080p) is knocked out of the plates around it, then the figure is stamped on top.
     * The halo catches the misregistration like a real trap. Inside, `P.g`, `P.over` and
     * `P.grain` work on the figure.
     */
    layer(draw, halo = 2.5) {
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.globalCompositeOperation = 'source-over';
      sg.globalAlpha = 1;
      sg.clearRect(0, 0, width, height);
      if (side.used) { sm.setTransform(1, 0, 0, 1, 0, 0); sm.clearRect(0, 0, width, height); }
      side.used = false;
      const transform = raw.getTransform();
      sideG.setTransform(transform);
      current = sideG; currentRaw = sg;
      try { draw(sideG); } finally { current = mainG; currentRaw = raw; }
      raw.save();
      raw.setTransform(1, 0, 0, 1, 0, 0);
      const r = halo * scale;
      const ring = halo > 0 ? Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * r, Math.sin((i / 12) * Math.PI * 2) * r]) : [];
      if (ring.length) {
        raw.filter = 'brightness(0)';
        for (const [dx, dy] of ring) raw.drawImage(spare, dx, dy);
        raw.filter = 'none';
      }
      raw.drawImage(spare, 0, 0);
      raw.restore();
      if (main.used || side.used) {
        m.save();
        m.setTransform(1, 0, 0, 1, 0, 0);
        m.globalCompositeOperation = 'destination-out';
        for (const [dx, dy] of ring.length ? ring : [[0, 0]]) m.drawImage(spare, dx, dy);
        m.drawImage(spare, 0, 0);
        m.globalCompositeOperation = 'source-over';
        if (side.used) { m.drawImage(spareMap, 0, 0); main.used = true; }
        m.restore();
      }
    },
    /**
     * Prints the plates onto the output canvas. Options:
     *   time (s), kicks: times of registration kicks, kick: kick size in px at 1080p (11),
     *   drift: 0..1 extra wander of the plates for a held moment,
     *   gate: [p1, p2, p3] plates on the press (0..1), sweep: [p1, p2, p3] roller progress
     *   0..1 per plate (1 = fully inked), water: {y, bottom, t, amp, sep, strength} in px.
     */
    print({ time = 0, kicks = [], kick = 11, drift = 0, gate = [1, 1, 1], sweep = [1, 1, 1], water = null, sheet: stack = seed } = {}) {
      let shake = 0;
      for (const at of kicks) shake += kickAt(time, at);
      P.offsets = base.map((o, i) => {
        if (i === 0) return [0, 0];
        const wander = drift * 24 * scale;
        const wx = Math.sin(time * 0.9 + i * 2.1) * wander, wy = Math.cos(time * 0.7 + i * 1.3) * wander * 0.6;
        return [o[0] + kickDir[i][0] * shake * kick * scale + wx, o[1] + kickDir[i][1] * shake * kick * scale + wy];
      });
      if (!print) {
        // Without WebGL2 the preview shows the plates' densities; snapshots and renders stop.
        canvas.getContext('2d')?.drawImage(plate, 0, 0);
        return;
      }
      const margin = 40 * scale;
      print(plate, map, main.used, {
        scale,
        offsets: P.offsets,
        rotations: baseRot.map((r, i) => r + (i ? Math.sin(time * 0.5 + i) * drift * 0.002 : 0)),
        angles: [15, 75, 0].map(a => a * Math.PI / 180),
        inks: inks.map(hexRgb),
        paper: hexRgb(paper),
        seed: Math.floor(time * 12 + 1e-6) % 997,
        boil,
        sheet: random(stack, 99) * 50,
        period: period * scale,
        gate,
        sweep: sweep.map(s => s >= 1 ? 1e6 : -margin + (width + 2 * margin) * Math.max(0, s)),
        grain,
        water,
      });
    },
    /** Moves an HTML element with its plate's registration (text printed on plate `i`, 0-based). */
    register(el, i) {
      const [x, y] = P.offsets[i] || [0, 0];
      el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    },
  };
  return P;
}

// ---------------------------------------------------------------- drawing

/** Fills the current path in a recipe. */
export function fill(g, recipe) { g.fillStyle = inkOf(recipe); g.fill(); }

export function rect(g, x, y, w, h, recipe) { g.fillStyle = inkOf(recipe); g.fillRect(x, y, w, h); }
export function rrect(g, x, y, w, h, r, recipe) { g.beginPath(); g.roundRect(x, y, w, h, r); fill(g, recipe); }
export function circle(g, x, y, r, recipe) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); fill(g, recipe); }
export function ellipse(g, x, y, rx, ry, rot, recipe) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); fill(g, recipe); }
export function poly(g, pts, recipe) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); fill(g, recipe);
}
/** A smooth closed shape through the midpoints of `pts`. */
export function blob(g, pts, recipe) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.beginPath();
  const s = mid(pts[n - 1], pts[0]); g.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = mid(p, pts[(i + 1) % n]); g.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
  g.closePath(); fill(g, recipe);
}
/** A stroke along points (round caps). */
export function line(g, pts, width, recipe, cap = 'round') {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.lineWidth = width; g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = inkOf(recipe); g.stroke();
}
/** A smooth open stroke through `pts`. */
export function curve(g, pts, width, recipe) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) { const q = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; g.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
  const last = pts[pts.length - 1]; g.lineTo(last[0], last[1]);
  g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = inkOf(recipe); g.stroke();
}
/** Horizontal bands from y0 (top) to y1, lightest first: a riso sky. */
export function bands(g, x, y0, w, y1, recipes) {
  const h = (y1 - y0) / recipes.length;
  recipes.forEach((r, i) => rect(g, x, y0 + i * h - 1, w, h + 2, r));
}
/** Two-bone reach: joint and end for a limb from `a` toward `t` with lengths l1, l2. */
export function reach(a, t, l1, l2, bend = 1) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1)))) * bend;
  return [[a[0] + Math.cos(base + A) * l1, a[1] + Math.sin(base + A) * l1], [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d]];
}

// ---------------------------------------------------------------- printed type (HTML)

/** A fast seeded generator for textures built once. */
function generator(seed) {
  let a = Math.floor(random(seed, 0) * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The ink of printed type: a tile of uneven density with clusters of starved specks, set once as
 * `--ink-grain` on the document and used by `.printed` as a mask. Deterministic.
 */
export function inkGrain(seed = 'type') {
  const root = document.documentElement;
  if (root.style.getPropertyValue('--ink-grain')) return;
  const size = 384, rnd = generator(seed);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  // Value noise on a coarse lattice for clusters and mottling.
  const lattice = (n) => { const v = Array.from({ length: n * n }, rnd); return (u, w) => {
    const fx = (u / size) * n, fy = (w / size) * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const at = (i, j) => v[((j % n + n) % n) * n + ((i % n + n) % n)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
  }; };
  const clusters = lattice(9), mottle = lattice(23);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const starve = Math.max(0, (clusters(i, j) - 0.55) / 0.35);
      let a = 0.9 + 0.1 * mottle(i, j) - 0.08 * starve;
      const r = rnd();
      if (r < 0.004 + 0.05 * starve) a *= 0.15 + 0.4 * rnd();
      const k = (j * size + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 0;
      img.data[k + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }
  x.putImageData(img, 0, 0);
  root.style.setProperty('--ink-grain', `url(${c.toDataURL('image/png')})`);
}

/**
 * The roller: reveals an element from the left as its plate is inked, p 0..1 (the plate's
 * `inked` value from inking()). With the press `P` the edge is the plate's own roller crossing
 * the frame, so type and picture on one plate are inked by the same stroke. Set it every frame.
 */
export function roll(el, p, P = null) {
  const v = Math.max(0, Math.min(1, p));
  if (v >= 1) { el.style.clipPath = ''; return; }
  if (!P) { el.style.clipPath = `inset(-20% ${((1 - v) * 120).toFixed(2)}% -20% -20%)`; return; }
  const margin = 40 * P.scale, edge = -margin + (P.width + 2 * margin) * v;
  const r = el.getBoundingClientRect();
  el.style.clipPath = `inset(-20% ${Math.max(0, r.right - edge).toFixed(1)}px -20% -20%)`;
}

/**
 * Knocks paper out of the plates behind an HTML element (its box plus `pad` px at 1080p), so
 * type printed over a picture sits on paper, like a caption strip. Call between drawing and
 * printing; `recipe` paints the strip in an ink tint instead of paper.
 */
export function knockout(P, el, { pad = 14, radius = 6, recipe = PAPER } = {}) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const p = pad * P.scale;
  P.g.save();
  P.g.setTransform(1, 0, 0, 1, 0, 0);
  rrect(P.g, r.left - p, r.top - p * 0.7, r.width + 2 * p, r.height + 1.4 * p, radius * P.scale, recipe);
  P.g.restore();
  return { x: r.left - p, y: r.top - p * 0.7, w: r.width + 2 * p, h: r.height + 1.4 * p };
}

// ---------------------------------------------------------------- entrances and exits

const smooth = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

/**
 * The plates of a scene arriving and leaving, for P.print({sweep, gate}). They roll in one after
 * another from `at` (light, accent, key: the order a printer runs them), each in `roll` seconds,
 * `stagger` apart. From `out` (0 = never) they lift off again in reverse, the key plate first,
 * each fading over `lift` seconds. Returns {sweep, gate, inked, lifted}: `inked` and `lifted`
 * per plate (0..1) for HTML type printed on that plate (roll() and opacity).
 */
export function inking(time, { at = 0, roll = 0.6, stagger = 0.22, out = 0, lift = 0.32, order = [2, 1, 0] } = {}) {
  const sweep = [1, 1, 1], gate = [1, 1, 1];
  order.forEach((plate, i) => { sweep[plate] = smooth((time - at - i * stagger) / roll); });
  if (out > 0) [...order].reverse().forEach((plate, i) => { gate[plate] = 1 - smooth((time - out - i * lift * 0.55) / lift); });
  return { sweep, gate, inked: sweep, lifted: gate };
}

/**
 * Type printed twice, out of register: the riso double hit. `a` is the main print (marked with
 * data-prop), `b` its second hit on another plate. Fills both with the same words (with *accent*
 * runs as <em>) once per text and returns their words.
 */
export function doubleHit(a, b, text, split) {
  const words = split(a, text);
  if (b.dataset.source !== text) { b.innerHTML = a.innerHTML; b.dataset.source = text; }
  return words;
}

/**
 * Type printed on plate `plate` (0 key, 1 accent, 2 light): rolls in with that plate, lifts off
 * with it and moves with its registration. `ink` is the frame's inking() result.
 */
export function typeOn(P, ink, el, plate = 0, extra = [0, 0]) {
  roll(el, ink.inked[plate], P);
  el.style.opacity = ink.lifted[plate];
  const [x, y] = P.offsets[plate] || [0, 0];
  el.style.translate = `${(x + extra[0]).toFixed(2)}px ${(y + extra[1]).toFixed(2)}px`;
}
