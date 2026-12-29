// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * silkscreen press: the medium in code. A frame is drawn as up to six opaque inks, each on its own
 * screen, in painter's order: whatever is drawn later knocks the screens beneath out, the way a
 * printer cuts separations. A WebGL2 shader then prints the screens onto paper one after another:
 * each ink flat and opaque, laid with a little mottle and squeegee drag, slightly rough at the
 * edge, with the odd pinhole, and each screen a pixel or two out of register, so thin gaps of
 * paper and overlaps show where two inks meet. A pull reveals an ink behind a ragged squeegee
 * front with a wet bead; a last pull of paper-white ink clears the sheet; a re-ink sweeps the same
 * screens into another set of inks.
 *
 * Screens (print order): 0 sky, 1 haze, 2 far, 3 mid, 4 accent, 5 near. Draw with those names as
 * fill and stroke styles, or 'paper' to knock out.
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards prints the
 * same sheet.
 *
 * Parts adapt Lemo-Opuscar, styles/silkscreen-poster/demo/engine/silk.js (MIT, Copyright (c) 2026
 * SecondFirst Pty Ltd, trading as LemoLab): the ragged squeegee front with its drag tail, and the
 * stepped colour bands that stand in for a gradient. The screen separation, the print shader,
 * the pulls, the flood and the re-ink are new.
 */
import { random, reportMissing } from '/runtime/scene.js';

// ---------------------------------------------------------------- inks

/** The six screens in print order. */
export const SCREENS = ['sky', 'haze', 'far', 'mid', 'accent', 'near'];
const INDEX = Object.fromEntries(SCREENS.map((name, i) => [name, i]));

/**
 * Named ink sets: paper and six inks by role. One set per film; `reink` blocks print the same
 * screens in a second set. Values step from the light sky to the darkest near ink; the accent is
 * the one bright colour.
 */
export const INK_SETS = {
  bergsee: { paper: '#f2e9d6', sky: '#a8cdd6', haze: '#f2d39b', far: '#7f9db3', mid: '#3e7a6c', accent: '#df5236', near: '#1d3437' },
  coast: { paper: '#f3ebd8', sky: '#9fd0de', haze: '#f2dfae', far: '#5e9cb6', mid: '#2b6a8c', accent: '#ef6a3c', near: '#16304a' },
  dusk: { paper: '#f1e6d2', sky: '#efae78', haze: '#e3786a', far: '#8a6a9c', mid: '#4b4d7c', accent: '#ffd35a', near: '#222441' },
  winter: { paper: '#f4efe6', sky: '#cbd9e2', haze: '#ead8c8', far: '#91a6bd', mid: '#536f8e', accent: '#e39f38', near: '#212f47' },
  desert: { paper: '#f3e8d2', sky: '#f1c68c', haze: '#f6e1b4', far: '#d4885a', mid: '#a4503b', accent: '#2c8c86', near: '#46262f' },
  night: { paper: '#efe6cf', sky: '#36436e', haze: '#55628f', far: '#2a345b', mid: '#1c2647', accent: '#ffc65a', near: '#10172f' },
};

const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
};

/** The film's inks from theme.css (`--paper`, `--ink-sky` … `--ink-near`). */
export function themeInks() {
  const css = getComputedStyle(document.documentElement);
  const base = INK_SETS.bergsee;
  const out = { paper: css.getPropertyValue('--paper').trim() || base.paper };
  for (const name of SCREENS) out[name] = css.getPropertyValue(`--ink-${name}`).trim() || base[name];
  return out;
}

// ---------------------------------------------------------------- print shader

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uA;      // screens 0-2 in r, g, b
uniform sampler2D uB;      // screens 3-5 in r, g, b
uniform vec2 uRes;
uniform float uScale;      // min(width, height) / 1080
uniform vec2 uOff[6];      // registration per screen (px)
uniform vec3 uInk[6];
uniform vec3 uInk2[6];     // the re-ink set
uniform vec3 uPaper;
uniform vec3 uPaper2;
uniform float uPull[6];    // pull progress per screen (0 = not yet, 1 = front off the sheet)
uniform vec2 uDir[6];      // pull direction per screen
uniform float uFlood;      // paper-white flood pull progress
uniform vec2 uFloodDir;
uniform float uReink;      // re-ink sweep progress
uniform vec2 uReinkDir;
uniform float uBead;       // re-ink bead radius (px), 0 = none
uniform float uProf[64];   // ragged front profile (0..1)
uniform float uTail;       // depth of the ragged front (px)
uniform float uSeed;       // the printed sheet: changes 12 times a second
uniform float uSheet;      // the scene's stack of paper
uniform float uTex;        // texture strength
out vec4 o;

float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p, float s){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  float a = h21(i + s * 17.13), b = h21(i + vec2(1, 0) + s * 17.13), c = h21(i + vec2(0, 1) + s * 17.13), d = h21(i + vec2(1, 1) + s * 17.13);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float prof(float t, float shift){
  float x = fract(t + shift) * 63.;
  int i = int(floor(x));
  return mix(uProf[i], uProf[min(i + 1, 63)], fract(x));
}
// How far behind a front moving along dir (progress p) the point lies, in px (> 0: printed).
float behind(vec2 q, vec2 dir, float p, float shift){
  if (p <= 0.) return -1e6;
  if (p >= 3.) return 1e6;
  vec2 perp = vec2(-dir.y, dir.x);
  float L = abs(dir.x) * uRes.x + abs(dir.y) * uRes.y;
  float A = abs(perp.x) * uRes.x + abs(perp.y) * uRes.y;
  float s0 = min(0., dir.x * uRes.x) + min(0., dir.y * uRes.y);
  float a0 = min(0., perp.x * uRes.x) + min(0., perp.y * uRes.y);
  float s = dot(q, dir) - s0, a = (dot(q, perp) - a0) / A;
  float f = -uTail + p * (L + 2. * uTail);
  return f - uTail * prof(a, shift) - s;
}
float edgeAA(float d){ return clamp(d / (1.1 * uScale) + .5, 0., 1.); }

float cover(int i, vec2 q){
  // the mesh: edges a touch rough, never ruler-straight
  vec2 j = vec2(vn(q / (1.3 * uScale), uSheet + 3.1), vn(q / (1.3 * uScale), uSheet + 8.7)) - .5;
  vec2 at = (q - uOff[i] + j * 1.15 * uScale) / uRes;
  vec4 t = i < 3 ? texture(uA, at) : texture(uB, at);
  int c = i < 3 ? i : i - 3;
  return t[c];
}

void main(){
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float re = uReink > 0. ? edgeAA(behind(q, uReinkDir, uReink, .41)) : 0.;
  // paper: tooth and fibre, fixed for the scene
  float fib = vn(q / (2.6 * uScale), uSheet + 1.) * .55 + vn(vec2(q.x / (46. * uScale), q.y / (1.7 * uScale)), uSheet + 2.) * .45;
  vec3 paper = mix(uPaper, uPaper2, re) * (1. + (fib - .5) * .04 * uTex);
  vec3 col = paper;
  float covered = 0.;
  for (int i = 0; i < 6; i++) {
    float c = cover(i, q);
    if (c <= .002) continue;
    float fi = float(i);
    float d = behind(q, uDir[i], uPull[i], fi * .173);
    float a = c * edgeAA(d);
    if (a <= 0.) continue;
    vec3 ink = mix(uInk[i], uInk2[i], re);
    // laydown: a soft mottle, a finer one that changes with every print, and squeegee drag
    float m = vn(q / (180. * uScale), uSheet + fi * 7.3) * .6 + vn(q / (38. * uScale), uSheet + fi * 2.9 + uSeed * .37) * .4;
    vec2 dir = uDir[i], perp = vec2(-dir.y, dir.x);
    float st = vn(vec2(dot(q, dir) / (900. * uScale), dot(q, perp) / (6.5 * uScale)), uSheet + fi * 5.1);
    // Each screen leaves its woven tooth in the deposit. Offset the threads
    // per separation, then fade them out below the sampling limit.
    vec2 weave = vec2(dot(q, dir), dot(q, perp)) / (3.85 * uScale);
    vec2 threads = cos((weave + fi * .27) * 6.2831853);
    float mesh = (threads.x + threads.y) * smoothstep(.57, 1., uScale);
    float drag = max(0., .48 - st) * (.8 + m);
    ink *= 1. + ((m - .5) * .096 + (st - .5) * .036 + mesh * .018) * uTex;
    // Ridges remain along the edge where the blade ran into the stencil.
    float dam = max(c - cover(i, q + 1.45 * uScale * dir), 0.);
    ink *= 1. - .135 * dam * uTex;
    a *= 1. - clamp(drag * (.055 + .035 * mesh) * uTex, 0., .09);
    // a wet bead just behind a pull front, and a sheen that dries off within a hand's width
    if (d < 1e5) {
      float bead = (1. - smoothstep(2.5 * uScale, 9. * uScale, d)) * step(0., d);
      float wet = exp(-max(d, 0.) / (240. * uScale));
      ink = mix(ink, ink * .84, bead);
      ink = mix(ink, min(vec3(1.), ink * 1.07 + .03), wet * st);
    }
    // pinholes: a few specks of paper, gathered in patches
    float clump = smoothstep(.6, .92, vn(q / (240. * uScale), uSheet + fi * 4.4));
    float pin = step(1. - (.00005 + .0008 * clump) * uTex, h21(floor(q / (1.7 * uScale)) + fi * 91.7 + uSheet * 3.));
    // an ink that lands on another ink lets a little of it through: thin dark overlaps
    // Overprinted pigments absorb part of the underlying colour.
    vec3 print = mix(ink, ink * col, .19 * covered);
    col = mix(col, print, a * (1. - pin));
    covered = max(covered, a);
  }
  // the re-ink bead: a roll of the new inks riding ahead of the blade
  if (uBead > 0. && uReink > 0. && uReink < 1.5) {
    vec2 dir = uReinkDir, perp = vec2(-dir.y, dir.x);
    float L = abs(dir.x) * uRes.x + abs(dir.y) * uRes.y;
    float s0 = min(0., dir.x * uRes.x) + min(0., dir.y * uRes.y);
    float a0 = min(0., perp.x * uRes.x) + min(0., perp.y * uRes.y);
    float A = abs(perp.x) * uRes.x + abs(perp.y) * uRes.y;
    float s = dot(q, dir) - s0, a = dot(q, perp) - a0;
    float f = -uTail + uReink * (L + 2. * uTail) + uBead * .35;
    float blade = 1. - smoothstep(uBead * .22, uBead * .32, abs(s - f));
    float r = (s - f - uBead * 1.25) / uBead;
    float wobble = .12 * sin(a / (uBead * 2.3) + uSeed * .7);
    float tube = 1. - smoothstep(.9, 1., abs(r + wobble));
    int k = int(mod(floor(a / (A / 6.)), 6.));
    vec3 beadInk = uInk2[k] * (1. + .22 * (-r) - .3 * max(r, 0.) * max(r, 0.));
    beadInk = mix(beadInk, vec3(1.), .5 * (1. - smoothstep(.02, .2, abs(r + .45))) * step(.6, fract(a / (uBead * 3.1) + uSeed * .05)));
    col = mix(col, vec3(.16, .15, .15), blade * .92);
    col = mix(col, beadInk, tube);
  }
  // a last pull of paper-white ink clears the sheet
  if (uFlood > 0.) col = mix(col, paper, edgeAA(behind(q, uFloodDir, uFlood, .61)));
  // Directional studio key-light across thick silkscreen poster stock + crisp ink contrast + dither.
  vec2 uv2 = gl_FragCoord.xy / uRes;
  vec2 kd = (uv2 - vec2(.34, .70)) * vec2(uRes.x / uRes.y, 1.);
  col *= mix(.92, 1.05, exp(-dot(kd, kd) * .55));
  col = clamp((col - .5) * 1.05 + .5, 0., 1.);
  vec2 v2 = uv2 - .5;
  col *= 1. - .12 * dot(v2, v2) * 2.;
  col += (h21(floor(gl_FragCoord.xy) + uSeed * 13.7) + h21(floor(gl_FragCoord.xy) + uSeed * 29.3 + 7.1) - 1.) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

function printer(canvas, width, height) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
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
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return texture;
  });
  const names = ['uA', 'uB', 'uRes', 'uScale', 'uOff', 'uInk', 'uInk2', 'uPaper', 'uPaper2', 'uPull', 'uDir', 'uFlood', 'uFloodDir', 'uReink', 'uReinkDir', 'uBead', 'uProf', 'uTail', 'uSeed', 'uSheet', 'uTex'];
  const U = Object.fromEntries(names.map(n => [n, gl.getUniformLocation(program, n)]));
  gl.viewport(0, 0, width, height);
  return (a, b, o) => {
    [a, b].forEach((source, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    });
    gl.uniform1i(U.uA, 0);
    gl.uniform1i(U.uB, 1);
    gl.uniform2f(U.uRes, width, height);
    gl.uniform1f(U.uScale, o.scale);
    gl.uniform2fv(U.uOff, o.offsets.flat());
    gl.uniform3fv(U.uInk, o.inks.flat());
    gl.uniform3fv(U.uInk2, o.inks2.flat());
    gl.uniform3fv(U.uPaper, o.paper);
    gl.uniform3fv(U.uPaper2, o.paper2);
    gl.uniform1fv(U.uPull, o.pulls);
    gl.uniform2fv(U.uDir, o.dirs.flat());
    gl.uniform1f(U.uFlood, o.flood);
    gl.uniform2fv(U.uFloodDir, o.floodDir);
    gl.uniform1f(U.uReink, o.reink);
    gl.uniform2fv(U.uReinkDir, o.reinkDir);
    gl.uniform1f(U.uBead, o.bead);
    gl.uniform1fv(U.uProf, o.profile);
    gl.uniform1f(U.uTail, o.tail);
    gl.uniform1f(U.uSeed, o.seed);
    gl.uniform1f(U.uSheet, o.sheet);
    gl.uniform1f(U.uTex, o.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Wait for the sheet: drawn in software, it can still be on its way when the frame is
    // captured, and the capture then shows the frame before. Reading one pixel back waits for it.
  };
}

// ---------------------------------------------------------------- time

/** Stepped time: the characters hold each drawing for two frames (12 a second) while the camera moves every frame. */
export const twos = (time, fps = 12) => Math.floor(time * fps + 1e-6) / fps;

/**
 * The pulls of a scene, for print({pulls}). The screens are pulled one after another from `at`
 * in print order (or `order`, a list of screen names), each in `each` seconds, `gap` apart; a
 * squeegee does not ease, so the front moves at an even speed. Returns progress per screen
 * (0..3; past 1 the wet sheen dries off) and `done(name)`, 0..1 how far that screen is printed.
 */
export function pulls(time, { at = 0, each = 0.42, gap = 0.3, order = SCREENS } = {}) {
  const progress = SCREENS.map(() => 3);
  order.forEach((name, i) => {
    const t = (time - at - i * gap) / each;
    progress[INDEX[name]] = t >= 3 ? 3 : Math.max(0, t);
  });
  return progress;
}

/** The paper-white flood that clears the sheet from `out` (0 = never), `length` seconds long. */
export const flood = (time, out, length = 0.55) => out > 0 ? Math.max(0, Math.min(3, (time - out) / length)) : 0;

/**
 * A registration snap: the screens jump apart on an accent and settle within half a second.
 * Returns its strength at `time` (1 at the hit).
 */
export function kickAt(time, at) {
  const t = time - at;
  if (t < 0 || t > 0.9) return 0;
  return Math.exp(-t * 8) * Math.cos(t * 22);
}

// ---------------------------------------------------------------- the press

const READS = new Set(['getTransform', 'measureText', 'createPattern', 'getImageData', 'isPointInPath', 'isPointInStroke', 'getLineDash', 'getContextAttributes', 'createImageData', 'isContextLost', 'createLinearGradient', 'createRadialGradient', 'createConicGradient']);
const ONE = ['rgb(255,0,0)', 'rgb(0,255,0)', 'rgb(0,0,255)'];

/** Ink name (or screen index, or 'paper') → the fill for screen canvas A and B. */
function styles(value) {
  const i = typeof value === 'number' ? value : INDEX[value] ?? -1;
  if (i < 0 && value !== 'paper' && typeof value === 'string' && !(value in INDEX)) throw new Error(`Unknown ink "${value}". Use ${SCREENS.join(', ')} or paper.`);
  return [i >= 0 && i < 3 ? ONE[i] : '#000', i >= 3 ? ONE[i - 3] : '#000'];
}

/** One context that draws into both screen canvases, with ink names as styles. */
function screenContext(a, b) {
  const mirror = { fillStyle: 'paper', strokeStyle: 'paper' };
  return new Proxy(a, {
    get(t, key) {
      if (key === 'fillStyle' || key === 'strokeStyle') return mirror[key];
      const value = t[key];
      if (typeof value !== 'function') return value;
      if (READS.has(key)) return value.bind(t);
      return (...args) => { b[key](...args); return value.apply(t, args); };
    },
    set(t, key, value) {
      if (key === 'fillStyle' || key === 'strokeStyle') {
        const [x, y] = styles(value);
        t[key] = x; b[key] = y; mirror[key] = value;
        return true;
      }
      t[key] = value; b[key] = value;
      return true;
    },
  });
}

/**
 * Sets up a press for one scene; call once from the first render. `canvas` is the visible output
 * canvas (full frame). Options: width, height, seed (the scene's registration and paper, a
 * string), inks (an INK_SETS entry; default: the theme's tokens), register (base misregistration
 * in px at 1080p, 2.1), texture (strength of mottle, drag, fibre and pinholes, 1).
 */
export function press(canvas, { width, height, seed = 'silk', inks, register = 2.1, texture = 1 } = {}) {
  canvas.width = width; canvas.height = height;
  inks = inks || themeInks();
  const scale = Math.min(width, height) / 1080;
  const sheet = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const A = sheet(), B = sheet();
  const a = A.getContext('2d', { alpha: false }), b = B.getContext('2d', { alpha: false });
  const g = screenContext(a, b);
  const print = printer(canvas, width, height);
  if (!print) reportMissing('The silkscreen style prints its frames through WebGL2, which this browser does not offer.');

  // Fixed misregistration for the scene; the near screen is the one the others are laid to.
  const base = SCREENS.map((name, i) => name === 'near' ? [0, 0] : [(random(seed, i * 2) - 0.5) * 2 * register * scale, (random(seed, i * 2 + 1) - 0.5) * 2 * register * scale]);
  const kickDir = SCREENS.map((_, i) => { const t = random(seed, 30 + i) * Math.PI * 2; return [Math.cos(t), Math.sin(t)]; });
  // The squeegee's ragged front: fine teeth on a slow swell, the same for picture and type.
  const profile = Array.from({ length: 64 }, (_, i) => 0.62 * random(seed, 100 + i) + 0.38 * (0.5 + 0.5 * Math.sin(i * 0.55 + random(seed, 99) * 6)));
  const sheetSeed = random(seed, 98) * 40;

  const S = {
    width, height, scale, inks, g,
    /** 1 vmin in px. */
    u: Math.min(width, height) / 100,
    /** Registration offset per screen (px), after print(). */
    offsets: base.map(o => [...o]),
    tail: 26 * scale,
    /** Starts a sheet: bare paper, identity transform. */
    begin() {
      for (const c of [a, b]) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.fillStyle = '#000';
        c.fillRect(0, 0, width, height);
      }
      return g;
    },
    /**
     * Camera: world point (x, y) lands in the frame centre at `zoom`; `depth` < 1 moves a far
     * plane less (parallax). Applies to everything drawn after it.
     */
    camera({ x = width / 2, y = height / 2, zoom = 1, depth = 1 } = {}) {
      const z = 1 + (zoom - 1) * depth;
      const cx = width / 2 + (x - width / 2) * depth, cy = height / 2 + (y - height / 2) * depth;
      g.setTransform(z, 0, 0, z, width / 2 - cx * z, height / 2 - cy * z);
    },
    /**
     * Prints the screens. Options: time (s); pulls (from pulls(), default all printed); dirs
     * (pull direction per screen as [x, y], or one for all: default left to right); flood
     * progress (from flood()) and floodDir; reink progress 0..1, reinkDir, reinkInks (an
     * INK_SETS entry) and bead (vmin, 0 = no squeegee shown); kicks (times of
     * registration snaps), kick (px at 1080p, 7); breathe (0..1, the screens wander a hair
     * between prints, 1).
     */
    print({ time = 0, pulls: p = SCREENS.map(() => 3), dirs = [1, 0], flood: fl = 0, floodDir = [1, 0], reink = 0, reinkDir = [0.8, 0.6], reinkInks = inks, bead = 0, kicks = [], kick = 7, breathe = 1 } = {}) {
      let shake = 0;
      for (const at of kicks) shake += kickAt(time, at);
      const step = Math.floor(time * 12 + 1e-6);
      S.offsets = base.map((o, i) => {
        const w = SCREENS[i] === 'near' ? 0 : breathe * 0.22 * scale;
        return [o[0] + kickDir[i][0] * shake * kick * scale + (random(seed, step * 13 + i) - 0.5) * w,
          o[1] + kickDir[i][1] * shake * kick * scale + (random(seed, step * 17 + i) - 0.5) * w];
      });
      S.state = { pulls: p, dirs: Array.isArray(dirs[0]) ? dirs : SCREENS.map(() => dirs), flood: fl, floodDir, reink, reinkDir };
      if (!print) { canvas.getContext('2d')?.drawImage(A, 0, 0); return; }
      const norm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
      print(A, B, {
        scale,
        offsets: S.offsets,
        inks: SCREENS.map(n => hexRgb(inks[n])),
        inks2: SCREENS.map(n => hexRgb(reinkInks[n])),
        paper: hexRgb(inks.paper),
        paper2: hexRgb(reinkInks.paper),
        pulls: p,
        dirs: S.state.dirs.map(norm),
        flood: fl,
        floodDir: norm(floodDir),
        reink,
        reinkDir: norm(reinkDir),
        bead: bead * Math.min(width, height) / 100,
        profile,
        tail: S.tail,
        seed: step % 997,
        sheet: sheetSeed,
        texture,
      });
    },
    /**
     * The ragged front of a pull as a polygon in frame px, covering the side the front has
     * passed (`keep` 'behind') or not yet reached ('ahead'), traced over the box `area` {left,
     * top, right, bottom} (default the frame). `progress` 0..3 along `dir`; `shift` picks the
     * stretch of the front's profile (the shader uses screen index x 0.173, flood 0.61, re-ink
     * 0.41). Null when the whole area is on the kept side.
     */
    frontPolygon(progress, dir, shift = 0, keep = 'behind', area = { left: 0, top: 0, right: width, bottom: height }) {
      const l = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / l, dy = dir[1] / l, px = -dy, py = dx;
      const L = Math.abs(dx) * width + Math.abs(dy) * height, Aw = Math.abs(px) * width + Math.abs(py) * height;
      const s0 = Math.min(0, dx * width) + Math.min(0, dy * height), a0 = Math.min(0, px * width) + Math.min(0, py * height);
      const f = -S.tail + progress * (L + 2 * S.tail);
      const corners = [[area.left, area.top], [area.right, area.top], [area.right, area.bottom], [area.left, area.bottom]].map(([x, y]) => [x * dx + y * dy - s0, x * px + y * py - a0]);
      const aMin = Math.min(...corners.map(c => c[1])) - 4, aMax = Math.max(...corners.map(c => c[1])) + 4;
      const prof = t => { const x = ((((t + shift) % 1) + 1) % 1) * 63, i = Math.floor(x); return profile[i] + (profile[Math.min(i + 1, 63)] - profile[i]) * (x - i); };
      const toXY = (s, aa) => [(s + s0) * dx + (aa + a0) * px, (s + s0) * dy + (aa + a0) * py];
      const n = Math.max(24, Math.ceil((aMax - aMin) / (6 * scale))), pts = [];
      for (let k = 0; k <= n; k++) {
        const aa = aMin + (aMax - aMin) * (k / n);
        pts.push(toXY(f - S.tail * prof(aa / Aw), aa));
      }
      const far = keep === 'behind' ? -1e5 : 1e5;
      pts.push(toXY(far, aMax), toXY(far, aMin));
      return pts;
    },
    /** frontPolygon() as a Path2D, to clip what one side of a re-ink or pull shows. */
    frontPath(progress, dir, shift = 0, keep = 'behind') {
      const p = new Path2D();
      if ((keep === 'behind' && progress >= 3) || (keep === 'ahead' && progress <= 0)) { p.rect(-1e5, -1e5, 2e5, 2e5); return p; }
      if ((keep === 'behind' && progress <= 0) || (keep === 'ahead' && progress >= 3)) return p;
      S.frontPolygon(progress, dir, shift, keep).forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
      p.closePath();
      return p;
    },
    /** The printed part of a pull as a CSS clip-path for an element (see frontPolygon). */
    clipFor(el, progress, dir, shift = 0, keep = 'behind') {
      if (progress >= 3) return keep === 'behind' ? 'none' : 'polygon(0 0, 0 0, 0 0)';
      if (progress <= 0) return keep === 'behind' ? 'polygon(0 0, 0 0, 0 0)' : 'none';
      const r = el.getBoundingClientRect();
      const pts = S.frontPolygon(progress, dir, shift, keep, r);
      return `polygon(${pts.map(([x, y]) => `${(x - r.left).toFixed(1)}px ${(y - r.top).toFixed(1)}px`).join(', ')})`;
    },
    /**
     * A small pull across one element only (a label printed on its own), progress `k` 0..1 from
     * its left edge to its right: a CSS clip-path with the same ragged front.
     */
    clipBox(el, k, shift = 0) {
      if (k >= 1) return '';
      if (k <= 0) return 'polygon(0 0, 0 0, 0 0)';
      const r = el.getBoundingClientRect(), t = S.tail * 0.6, f = -t + k * (r.width + 2 * t + 8);
      const n = 12, pts = [];
      for (let i = 0; i <= n; i++) {
        const y = -4 + ((r.height + 8) * i) / n, x = (((shift + i / (n * 3)) % 1) + 1) % 1 * 63;
        pts.push(`${(f - t * profile[Math.floor(x)]).toFixed(1)}px ${y.toFixed(1)}px`);
      }
      return `polygon(-20px ${(r.height + 4).toFixed(1)}px, -20px -4px, ${pts.join(', ')})`;
    },
    /**
     * HTML type printed with screen `name`: pulled in with it, cleared by the flood and moved by
     * its registration (plus `extra` px). Call after print().
     */
    typeOn(el, name, extra = [0, 0]) {
      const i = INDEX[name];
      const st = S.state || { pulls: SCREENS.map(() => 3), dirs: SCREENS.map(() => [1, 0]), flood: 0, floodDir: [1, 0] };
      const [x, y] = S.offsets[i] || [0, 0];
      el.style.translate = `${(x + extra[0]).toFixed(2)}px ${(y + extra[1]).toFixed(2)}px`;
      const pull = st.pulls[i];
      el.style.visibility = pull <= 0 ? 'hidden' : '';
      let clip = 'none';
      if (st.flood > 0) clip = S.clipFor(el, st.flood, st.floodDir, 0.61, 'ahead');
      else if (pull < 3) clip = S.clipFor(el, pull, st.dirs[i], i * 0.173, 'behind');
      el.style.clipPath = clip === 'none' ? '' : clip;
    },
  };
  return S;
}

// ---------------------------------------------------------------- drawing

/** Fills the current path in an ink. */
export function fill(g, ink, rule = 'nonzero') { g.fillStyle = ink; g.fill(rule); }
export function rect(g, x, y, w, h, ink) { g.fillStyle = ink; g.fillRect(x, y, w, h); }
export function circle(g, x, y, r, ink) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); fill(g, ink); }
export function ellipse(g, x, y, rx, ry, rot, ink) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); fill(g, ink); }
export function poly(g, pts, ink) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); fill(g, ink);
}
/** A smooth closed shape through the midpoints of `pts`. */
export function blob(g, pts, ink) {
  const n = pts.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  g.beginPath();
  const s = mid(pts[n - 1], pts[0]); g.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = mid(p, pts[(i + 1) % n]); g.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
  g.closePath(); fill(g, ink);
}
/** A stroke along points. Lines exist only as things: a rope, a rail, a mast. */
export function line(g, pts, width, ink, cap = 'round') {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.lineWidth = width; g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = ink; g.stroke();
}

/**
 * Stepped bands, the screen printer's gradient: `from` on top thinning in stripes into `to`
 * below, between y0 and y1. `count` stripes; `bow` curves them (px at the middle).
 */
export function bands(g, x, y0, w, y1, from, to, { count = 5, bow = 0 } = {}) {
  const h = y1 - y0;
  rect(g, x, y0, w, h, to);
  const cell = h / count;
  g.beginPath();
  for (let i = 0; i < count; i++) {
    const top = y0 + cell * i, th = cell * Math.pow(1 - (i + 0.35) / count, 1.25) + (i === 0 ? cell * 0.2 : 0);
    const arc = k => bow * Math.sin((k / 16) * Math.PI);
    g.moveTo(x, top + arc(0));
    for (let k = 1; k <= 16; k++) g.lineTo(x + (w * k) / 16, top + arc(k));
    for (let k = 16; k >= 0; k--) g.lineTo(x + (w * k) / 16, top + th + arc(k));
    g.closePath();
  }
  fill(g, from);
}

/** Rings of `inks` around (x, y), widest outside, each a little thinner: a sun's glow in print. */
export function rings(g, x, y, r0, r1, inks) {
  const n = inks.length;
  for (let i = 0; i < n; i++) circle(g, x, y, r1 - (r1 - r0) * Math.pow(i / n, 0.85), inks[i]);
}

/** Two-bone reach: joint and end for a limb from `a` toward `t` with lengths l1, l2. */
export function reach(a, t, l1, l2, bend = 1) {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1)))) * bend;
  return [[a[0] + Math.cos(base + A) * l1, a[1] + Math.sin(base + A) * l1], [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d]];
}

/** A seeded generator for shapes built from a seed. */
export function rng(seed) {
  let i = 0;
  return () => random(seed, i++);
}

// ---------------------------------------------------------------- printed type (HTML)

/**
 * Lay-down of printed type: a tile of slightly uneven ink with a few pinholes, set once as
 * `--ink-lay` on the document and used by `.printed` as a mask. Deterministic.
 */
export function inkLay(seed = 'type') {
  const root = document.documentElement;
  if (root.style.getPropertyValue('--ink-lay')) return;
  const size = 320, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), img = x.createImageData(size, size);
  const lattice = n => {
    const v = Array.from({ length: n * n }, (_, i) => random(seed, i + n * 1000));
    return (u, w) => {
      const fx = (u / size) * n, fy = (w / size) * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const at = (i, j) => v[((j % n + n) % n) * n + ((i % n + n) % n)];
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    };
  };
  const mottle = lattice(7), drag = lattice(40);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      // opaque ink: a breath of mottle and the odd pinhole, never see-through
      let alpha = 0.985 + 0.015 * mottle(i, j) - 0.01 * drag(i * 0.05, j);
      if (random(seed, j * size + i + 7) < 0.0012) alpha = 0.1;
      const k = (j * size + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 0;
      img.data[k + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }
  x.putImageData(img, 0, 0);
  root.style.setProperty('--ink-lay', `url(${c.toDataURL('image/png')})`);
}
