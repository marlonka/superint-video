// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * halftone-dossier press: the medium in code. A frame is drawn as tone: the density of up to three
 * inks (key black, a spot colour, an ochre tint) in the colour channels of one canvas, with soft
 * shading wherever a photograph needs it. A WebGL2 shader screens every ink into dots on its own
 * angle, the way a newspaper reproduces a photograph: a fine screen for pictures, coarse dots
 * for the flat tints of folders, tape and charts. Dots are ragged at the edge and gain a little
 * in the middle tones, every ink sits a pixel off the key, and the inks multiply on newsprint.
 * A magnifier (`loupe`) shows the dots at many times their size.
 *
 * Inks (channel): key (r), spot (g), tint (b). A fill is a recipe [key, spot, tint] of densities
 * 0..1 (`ink()`), or a gradient between recipes for shading.
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards prints the
 * same sheet.
 */
import { random, reportMissing } from '/runtime/scene.js';

// ---------------------------------------------------------------- inks

/** The inks in channel order. */
export const INKS = ['key', 'spot', 'tint'];

/** Ink densities [key, spot, tint] (0 = paper, 1 = solid) as a fill for the tone canvas. */
export function ink(key = 0, spot = 0, tint = 0) {
  const c = v => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${c(key)}, ${c(spot)}, ${c(tint)})`;
}
const inkOf = recipe => Array.isArray(recipe) ? ink(...recipe) : recipe;

/** Recipes for the things a dossier is made of. Use them, or tints of them with `tint()`. */
export const R = {
  paper: [0, 0, 0],
  key: [1, 0, 0],
  spot: [0, 1, 0],
  tint: [0, 0, 1],
  /** Manila: the folders, tags and envelopes. */
  manila: [0, 0, 0.5],
  /** The desk under the lamp, and in the dark corners. */
  desk: [0.8, 0, 0.5],
  deskDark: [0.95, 0, 0.62],
  /** Kraft card and cork. */
  kraft: [0.24, 0.04, 0.62],
  /** Shadows of paper on the desk and on paper. */
  shadow: [0.35, 0, 0],
};
/** A recipe scaled toward paper: `tint(R.key, 0.4)` is a 40 % grey. */
export const tint = (recipe, k) => recipe.map(v => v * k);
/** Mixes two recipes. */
export const mixInk = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Named ink sets: paper and the three inks. One set per film; the tokens in theme.css are the
 * set in use (default `akte`).
 */
export const INK_SETS = {
  akte: { paper: '#efe7d3', key: '#1f1c1a', spot: '#cc3527', tint: '#e2a836' },
  marine: { paper: '#ede9dd', key: '#1a1d24', spot: '#2d5ea8', tint: '#dcb25a' },
  sepia: { paper: '#f0e3c8', key: '#35271f', spot: '#b5302a', tint: '#d99a42' },
  gruen: { paper: '#ebe7d6', key: '#1c201d', spot: '#2c7a4b', tint: '#e0b44a' },
};

const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
};

/** The ink set from the theme's tokens (--paper, --ink-key, --ink-spot, --ink-tint). */
export function themeInks() {
  const css = getComputedStyle(document.documentElement);
  const base = INK_SETS.akte;
  const out = { paper: css.getPropertyValue('--paper').trim() || base.paper };
  for (const name of INKS) out[name] = css.getPropertyValue(`--ink-${name}`).trim() || base[name];
  return out;
}

// ---------------------------------------------------------------- print shader

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTone;   // ink densities: r key, g spot, b tint
uniform sampler2D uMode;   // r: screen (0 = the fine screen of photographs, 1 = coarse dots)
uniform vec2 uRes;
uniform float uScale;      // min(width, height) / 1080
uniform vec2 uOff[3];      // registration per ink (px)
uniform float uAng[3];     // screen angle per ink (rad)
uniform vec3 uInk[3];
uniform vec3 uPaper;
uniform float uFine;       // period of the fine screen (px at 1080p)
uniform float uCoarse;     // period of the coarse dots
uniform float uGain;       // dot gain in the middle tones
uniform float uSeed;       // the sheet of this frame: changes 12 times a second
uniform float uSheet;      // the scene's paper and ink: fixed
uniform vec4 uLoupe;       // magnifier: centre (px), radius (px), power (<= 1: none)
uniform float uReveal;     // dots grow behind a front, 0..1 (1: everything printed)
uniform vec2 uRevealDir;
uniform float uFade;       // all ink, 1 = full (dots shrink as it falls)
out vec4 o;

float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hs(vec2 p, float s){ return h21(p + s * 17.31); }
float vn(vec2 p, float s){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hs(i, s), hs(i + vec2(1, 0), s), u.x), mix(hs(i + vec2(0, 1), s), hs(i + vec2(1, 1), s), u.x), u.y);
}
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  // The magnifier: inside its lens the sheet is seen many times larger, dots and fibres too,
  // with a little barrel toward the rim.
  vec2 view = px;
  float lens = -1.;
  if (uLoupe.w > 1.) {
    vec2 d = px - uLoupe.xy;
    lens = length(d) / uLoupe.z;
    if (lens < 1.) view = uLoupe.xy + d / uLoupe.w * (1. + .22 * lens * lens);
  }
  vec2 sp = view / uScale;
  // Newsprint: cream, fibrous, a little cloudy.
  float fibre = vn(sp * vec2(1.3, .32), 7.) * .55 + vn(sp * .09, 9.) * .45;
  float cloud = vn(sp * .0035, 2. + uSheet);
  vec3 col = uPaper * (.962 + .03 * fibre + .02 * cloud);
  // The front behind which dots grow in.
  vec2 rd = normalize(uRevealDir);
  float span = abs(rd.x) * uRes.x + abs(rd.y) * uRes.y;
  float s = (dot(px - uRes * .5, rd) / span + .5);
  float grow = smoothstep(0., 1., clamp((uReveal * 1.5 - s) / .5, 0., 1.));
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = view - uOff[i];
    float d = texture(uTone, q / uRes)[i] * grow * uFade;
    if (d < .004) continue;
    float coarse = texture(uMode, q / uRes).r;
    float period = mix(uFine, uCoarse, coarse) * uScale;
    vec2 g = rot(q, uAng[i]) / period;
    // Round dots that join at half tone and leave round holes of paper in the shadows.
    float spot = (2. - cos(6.2831853 * g.x) - cos(6.2831853 * g.y)) * .25;
    float dd = clamp(d + uGain * d * (1. - d), 0., 1.);
    // Ragged dots: the threshold wanders with the fibre and the ink, a little per frame.
    vec2 qs = q / uScale;
    float rag = (vn(qs * 1.1, uSheet + fi * 3.) - .5) * .12 + (hs(floor(qs * 1.4), uSeed + fi * 5.) - .5) * .05;
    // Analytic footprint instead of derivatives inside an ink-dependent
    // branch. The lens enlarges both the dot and the paper fibres beneath it.
    float spread = lens >= 0. && lens < 1. ? (1. + .44 * lens * lens) / uLoupe.w : 1.;
    vec2 grad = rot(sin(6.2831853 * g), -uAng[i]) * (1.5707963 * spread / period);
    float w = min(.43, .58 * (abs(grad.x) + abs(grad.y)) + .028);
    float cov = smoothstep(spot + rag - w, spot + rag + w, dd);
    // Resolve subpixel screens to their area coverage before they alias.
    cov = mix(cov, dd, 1. - smoothstep(1.7, 3.9, period / spread));
    cov = max(cov, smoothstep(.965, 1., d));
    // Ink lays a little unevenly; solids show a rare void.
    float mottle = vn(qs * .025, 21. + fi + uSheet);
    float voids = step(.9965, hs(floor(qs * .8), uSheet * 1.7 + fi)) * smoothstep(.9, 1., d);
    float k = (.88 + .08 * mottle + .04 * fibre) * (1. - voids * .7);
    col *= mix(vec3(1.), uInk[i], clamp(cov * k, 0., 1.));
  }
  if (lens >= 0. && lens < 1.) {
    // the glass: a soft darkening at the rim and a crisp overhead desk-lamp reflection
    col *= 1. - .30 * smoothstep(.76, 1., lens);
    col += vec3(.075, .072, .065) * (1. - smoothstep(.0, .48, length((px - uLoupe.xy) / uLoupe.z - vec2(-.42, -.42))));
  }
  // Desk lamp falloff + subtle warm rag-paper / cool halftone ink contrast.
  vec2 uv2 = px / uRes;
  vec2 kd = (uv2 - vec2(.36, .34)) * vec2(uRes.x / uRes.y, 1.);
  col *= mix(.90, 1.05, exp(-dot(kd, kd) * .60));
  vec2 v = uv2 - .5;
  col *= 1. - .15 * dot(v, v) * 2.;
  col += (hs(floor(px), uSeed + 11.) + hs(floor(px), uSeed + 29.) - 1.) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

function printer(canvas, width, height) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`halftone press: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`halftone press: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const texture = unit => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const tTone = texture(0), tMode = texture(1);
  const U = {};
  for (const name of ['uTone', 'uMode', 'uRes', 'uScale', 'uOff', 'uAng', 'uInk', 'uPaper', 'uFine', 'uCoarse', 'uGain', 'uSeed', 'uSheet', 'uLoupe', 'uReveal', 'uRevealDir', 'uFade']) U[name] = gl.getUniformLocation(program, name);
  gl.uniform1i(U.uTone, 0);
  gl.uniform1i(U.uMode, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.viewport(0, 0, width, height);
  return (tone, mode, o) => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tTone);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tone);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tMode);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mode);
    gl.uniform2f(U.uRes, width, height);
    gl.uniform1f(U.uScale, o.scale);
    gl.uniform2fv(U.uOff, o.offsets.flat());
    gl.uniform1fv(U.uAng, o.angles);
    gl.uniform3fv(U.uInk, o.inks.flat());
    gl.uniform3fv(U.uPaper, o.paper);
    gl.uniform1f(U.uFine, o.fine);
    gl.uniform1f(U.uCoarse, o.coarse);
    gl.uniform1f(U.uGain, o.gain);
    gl.uniform1f(U.uSeed, o.seed);
    gl.uniform1f(U.uSheet, o.sheet);
    gl.uniform4fv(U.uLoupe, o.loupe);
    gl.uniform1f(U.uReveal, o.reveal);
    gl.uniform2fv(U.uRevealDir, o.revealDir);
    gl.uniform1f(U.uFade, o.fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Wait for the sheet: drawn in software, it can still be on its way when the frame is
    // captured, and the capture then shows the frame before. Reading one pixel back waits for it.
  };
}

// ---------------------------------------------------------------- time

/** Stepped time: hands, markers and typebars act on twos (12 drawings a second). */
export const twos = (time, fps = 12) => Math.floor(time * fps + 1e-6) / fps;

/** A registration jolt: 1 at `at`, gone within a third of a second (a stamp hitting the desk). */
export function kickAt(time, at) {
  const t = time - at;
  if (t < 0 || t > 0.34) return 0;
  return Math.exp(-t * 14) * Math.cos(t * 46);
}

// ---------------------------------------------------------------- the press

const READS = new Set(['getTransform', 'measureText', 'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'getImageData', 'isPointInPath', 'isPointInStroke', 'getLineDash', 'getContextAttributes', 'createImageData', 'isContextLost']);
const STYLES = new Set(['fillStyle', 'strokeStyle', 'shadowColor']);

/**
 * One context that draws the tone canvas and, in step, the screen map: every shape drawn also
 * paints the map with the screen it asks for, so a shape drawn later takes over both its ink and
 * its screen from what lies beneath.
 */
function toneContext(tone, map, state) {
  return new Proxy(tone, {
    get(t, key) {
      const value = t[key];
      if (typeof value !== 'function') return value;
      if (READS.has(key)) return value.bind(t);
      return (...args) => {
        map.fillStyle = map.strokeStyle = `rgb(${Math.round(state.coarse * 255)}, 0, 0)`;
        map[key](...args);
        return value.apply(t, args);
      };
    },
    set(t, key, value) {
      if (STYLES.has(key)) { t[key] = inkOf(value); return true; }
      t[key] = value;
      try { map[key] = value; } catch { /* a property the map does not take */ }
      return true;
    },
  });
}

/**
 * Sets up a press for one scene; call once from the first render. Options: width, height, seed
 * (the scene's registration and paper), inks (an INK_SETS entry; default the theme's tokens),
 * register (misregistration in px at 1080p, 1.4), fine and coarse (screen periods in px at
 * 1080p, 5.4 and 13), gain (dot gain, 0.16).
 */
export function press(canvas, { width, height, seed = 'dossier', inks, register = 1.4, fine = 5.4, coarse = 13, gain = 0.16 } = {}) {
  canvas.width = width; canvas.height = height;
  inks = inks || themeInks();
  const scale = Math.min(width, height) / 1080;
  const sheet = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const T = sheet(), M = sheet();
  const t = T.getContext('2d', { alpha: false }), m = M.getContext('2d', { alpha: false });
  const state = { coarse: 0 };
  const g = toneContext(t, m, state);
  const print = printer(canvas, width, height);
  if (!print) reportMissing('The halftone style prints its frames through WebGL2, which this browser does not offer.');

  // The key is the plate the others are laid to; spot and tint sit a little off it.
  const base = INKS.map((name, i) => i === 0 ? [0, 0] : [(random(seed, i * 2) - 0.5) * 2 * register * scale, (random(seed, i * 2 + 1) - 0.5) * 2 * register * scale]);
  const kickDir = INKS.map((_, i) => { const a = random(seed, 20 + i) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const sheetSeed = random(seed, 40) * 50;
  const angles = [45, 15, 75].map(a => (a * Math.PI) / 180);

  const S = {
    width, height, scale, inks, g,
    /** 1 vmin in px. */
    u: Math.min(width, height) / 100,
    /** Registration offset per ink (px), after print(). */
    offsets: base.map(o => [...o]),
    /** Starts a sheet: bare paper, fine screen, identity transform. */
    begin() {
      for (const c of [t, m]) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.filter = 'none';
        c.fillStyle = '#000';
        c.fillRect(0, 0, width, height);
      }
      state.coarse = 0;
      return g;
    },
    /** Coarse dots: what `draw` paints prints as a flat tint in big dots (folders, tape, charts). */
    benday(draw, coarse = 1) {
      const was = state.coarse;
      state.coarse = coarse;
      try { draw(g); } finally { state.coarse = was; }
    },
    /**
     * Camera: the world point (x, y) lands in the frame centre at `zoom`, turned by `turn`
     * (rad). Applies to everything drawn after it.
     */
    camera({ x = width / 2, y = height / 2, zoom = 1, turn = 0 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.translate(width / 2, height / 2);
      g.rotate(turn);
      g.scale(zoom, zoom);
      g.translate(-x, -y);
    },
    /**
     * Prints the sheet. Options: time (s); reveal (0..1: dots grow in behind a front moving
     * along revealDir; 1 = all printed); fade (all ink, 1 = full; dots shrink as it falls);
     * loupe ({x, y, r, power}: a magnifier over the sheet); kicks (times of stamp hits), kick
     * (px at 1080p, 6).
     */
    print({ time = 0, reveal = 1, revealDir = [0.6, 0.8], fade = 1, loupe = null, kicks = [], kick = 6 } = {}) {
      let shake = 0;
      for (const at of kicks) shake += kickAt(time, at);
      const step = Math.floor(time * 12 + 1e-6);
      S.offsets = base.map((o, i) => i === 0 ? [0, 0] : [o[0] + kickDir[i][0] * shake * kick * scale, o[1] + kickDir[i][1] * shake * kick * scale]);
      if (!print) { canvas.getContext('2d')?.drawImage(T, 0, 0); return; }
      print(T, M, {
        scale,
        offsets: S.offsets,
        angles,
        inks: INKS.map(n => hexRgb(inks[n])),
        paper: hexRgb(inks.paper),
        fine, coarse, gain,
        seed: step % 997,
        sheet: sheetSeed,
        loupe: loupe ? [loupe.x, loupe.y, loupe.r, loupe.power ?? 4] : [0, 0, 0, 0],
        reveal: Math.max(0, Math.min(1, reveal)),
        revealDir,
        fade: Math.max(0, Math.min(1, fade)),
      });
    },
    /**
     * Type on the sheet: moves `el` with the registration of its ink and lets it print in
     * through growing dots while `k` < 1 (0 = not yet printed).
     */
    typeOn(el, name = 'key', k = 1) {
      const i = Math.max(0, INKS.indexOf(name));
      const [dx, dy] = S.offsets[i];
      el.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
      el.style.visibility = k <= 0.001 ? 'hidden' : 'visible';
      el.style.setProperty('--dots', k >= 0.999 ? 'linear-gradient(#000, #000)' : dotMask(k, 9 * scale));
    },
  };
  return S;
}

/**
 * A mask of dots on a 45° lattice of `period` px whose radius grows with `k` (0..1): type and
 * stamps print in through it the way a tint grows from highlight to solid.
 */
export function dotMask(k, period = 9) {
  const P = +(period * Math.SQRT2).toFixed(2), r = +(Math.max(0, Math.min(1, k)) * P * 0.52).toFixed(2), h = P / 2;
  const dots = [[0, 0], [P, 0], [0, P], [P, P], [h, h]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${r}'/>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${P}' height='${P}'>${dots}</svg>`)}")`;
}

// ---------------------------------------------------------------- drawing

export function fill(g, recipe) { g.fillStyle = recipe; g.fill(); }
export function rect(g, x, y, w, h, recipe) { g.fillStyle = recipe; g.fillRect(x, y, w, h); }
export function rrect(g, x, y, w, h, r, recipe) { g.beginPath(); g.roundRect(x, y, w, h, r); fill(g, recipe); }
export function circle(g, x, y, r, recipe) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); fill(g, recipe); }
export function ellipse(g, x, y, rx, ry, rot, recipe) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); fill(g, recipe); }
export function poly(g, pts, recipe) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  fill(g, recipe);
}
export function line(g, pts, width, recipe, cap = 'round') {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = width; g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = recipe; g.stroke();
}
/** A linear gradient between recipes: stops [[t, recipe], …] from (x0, y0) to (x1, y1). */
export function linear(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [k, recipe] of stops) gr.addColorStop(k, inkOf(recipe));
  return gr;
}
/** A radial gradient between recipes: stops [[t, recipe], …] from r0 to r1 around (x, y). */
export function radial(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, Math.max(0, r0), x, y, Math.max(0.01, r1));
  for (const [k, recipe] of stops) gr.addColorStop(k, inkOf(recipe));
  return gr;
}
/** A soft shadow: the shape `path` filled with `recipe` and blurred by `blur` px. */
export function softShadow(g, path, recipe, blur) {
  g.save();
  g.filter = `blur(${Math.max(0, blur).toFixed(1)}px)`;
  g.fillStyle = recipe;
  g.fill(path);
  g.restore();
}
/** A seeded random number generator: rng('seed')() in 0..1, the same sequence every frame. */
export function rng(seed) {
  let i = 0;
  return () => random(String(seed), i++);
}
/** The point at share `t` along a polyline, and the part of it up to there. */
export function reach(pts, t) {
  const seg = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
  let d = total * Math.max(0, Math.min(1, t));
  const out = [pts[0]];
  for (let i = 0; i < seg.length; i++) {
    if (d >= seg[i]) { out.push(pts[i + 1]); d -= seg[i]; continue; }
    const k = seg[i] ? d / seg[i] : 0, a = pts[i], b = pts[i + 1];
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    break;
  }
  return { pts: out, end: out[out.length - 1], total };
}

// ---------------------------------------------------------------- type

/**
 * The ink lay of printed type, typewriter strikes and stamps, as `--ink-lay` (type) and
 * `--stamp-lay` (rubber stamps) on the document: type nearly solid with rare starved specks;
 * stamps patchy, with worn rims and gaps the way a rubber stamp prints. Deterministic.
 */
export function inkLay(seed = 'type') {
  const root = document.documentElement;
  if (root.style.getPropertyValue('--ink-lay')) return;
  const make = (size, paint) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), img = x.createImageData(size, size);
    paint(img.data, size);
    x.putImageData(img, 0, 0);
    return `url(${c.toDataURL('image/png')})`;
  };
  const noise = (sx, sy, s) => {
    const xi = Math.floor(sx), yi = Math.floor(sy), fx = sx - xi, fy = sy - yi;
    const h = (a, b) => random(`${seed}${s}`, ((a % 64) + 64) % 64 * 977 + ((b % 64) + 64) % 64);
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
  root.style.setProperty('--ink-lay', make(256, (d, n) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const m = noise((x / n) * 16, (y / n) * 16, 'm');
      const speck = random(`${seed}s`, y * n + x) > 0.9975 ? 0.25 : 0;
      d[(y * n + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, 0.9 + 0.1 * m - speck)));
    }
  }));
  root.style.setProperty('--stamp-lay', make(256, (d, n) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const big = noise((x / n) * 5, (y / n) * 5, 'b'), fine = noise((x / n) * 40, (y / n) * 40, 'f');
      const v = big * 0.55 + fine * 0.45;
      const gap = v < 0.3 ? 0 : v < 0.38 ? (v - 0.3) / 0.08 : 1;
      d[(y * n + x) * 4 + 3] = Math.round(255 * gap * (0.82 + 0.18 * fine));
    }
  }));
}

/**
 * Types `text` into `el` as a typewriter strikes it: every character its own span, a hair off
 * the line and lighter or darker as the typebar hit it, and only the first `shown` characters
 * printed (the rest keep their place, so lines never jump). `*word*` underlines a word in the
 * spot ink, the way a typist marks it afterwards.
 */
export function typeText(el, text, shown = Infinity, seed = 'typed') {
  const source = String(text ?? '');
  if (el.dataset.source !== source) {
    el.dataset.source = source;
    el.innerHTML = '';
    let mark = false, i = 0;
    for (const word of source.split(/(\s+)/)) {
      if (!word) continue;
      if (/^\s+$/.test(word)) { el.append(document.createTextNode(' ')); continue; }
      const w = document.createElement('span');
      w.className = 'tw';
      for (const ch of word) {
        if (ch === '*') { mark = !mark; continue; }
        const c = document.createElement('span');
        c.className = mark ? 'tc mark' : 'tc';
        c.textContent = ch;
        const j = random(seed, i * 3), k = random(seed, i * 3 + 1), l = random(seed, i * 3 + 2);
        c.style.translate = `${((l - 0.5) * 0.04).toFixed(3)}em ${((j - 0.5) * 0.07).toFixed(3)}em`;
        c.style.opacity = (0.8 + k * 0.2).toFixed(3);
        w.append(c);
        i++;
      }
      el.append(w);
    }
  }
  const chars = el.querySelectorAll('.tc');
  chars.forEach((c, i) => { c.style.visibility = i < shown ? 'visible' : 'hidden'; });
  return chars.length;
}

/**
 * A rubber stamp's motion: hidden before `at`, then hitting the paper over three frames (a
 * little large and turned, then flat) and staying. Returns the hit's strength for `kicks`.
 */
export function stamp(el, time, at, { turn = -7 } = {}) {
  const t = time - at;
  if (t < 0) { el.style.visibility = 'hidden'; return 0; }
  const k = Math.min(1, t / 0.1);
  const s = 1 + (1 - k) * 0.22, r = turn + (1 - k) * 4;
  el.style.visibility = 'visible';
  el.style.transform = `rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
  return k;
}
