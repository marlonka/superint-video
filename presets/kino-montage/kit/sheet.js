/**
 * kino-montage medium: a photomontage pasted up on poster paper and filmed on a rostrum camera.
 *
 * The sheet is built the way a montage was built. The ground is poster paper (`begin`), warm and
 * fibrous. On it go the two inks: black for bars, rules and type, and the one red for bands,
 * discs and wedges (`band`, `disc`, `wedge`, `slab`). Both are printed solids: their density
 * varies a little across the sheet and the paper shows through in pinholes, and the red is
 * printed over everything else, so over a photograph it darkens with the picture (multiply).
 * Photographs (photo.js) are pasted on: footage in windows cut along the axis (`window`), and
 * figures cut out with scissors, a rim of the photo's paper left round them and a soft shadow
 * where the paper lifts (`cutout`).
 *
 * `print` then films the sheet in one WebGL2 pass: the frame weaves in the gate, the lens is a
 * little soft, light spreads a hair into dark edges (halation), the exposure flickers, the grain
 * of the stock sits in the middle tones, the corners fall off, and dust, a hair and the odd
 * scratch ride on the film. Grain, weave, flicker and dust change twelve times a second; the
 * sheet itself (paper, ink mottle, the photographs' own grain) stays put, because it is paper.
 * Everything is a pure function of the time and the seed.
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
  /** a slam: fast, then a hard stop with the smallest recoil */
  slam: t => { t = clamp(t); const a = 1 - (1 - Math.min(1, t * 1.25)) ** 4; return t < 0.8 ? a : 1 + Math.sin((t - 0.8) / 0.2 * Math.PI) * 0.012; },
};
/** The film's step: grain, weave and dust change twelve times a second. */
export const stepAt = time => Math.floor(time * 12 + 1e-6);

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
/** Smooth 1D value noise in [-1, 1] (for wind, drift, sway). */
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
/** A value built once per key (paper, ink tiles, photographs). Key it by size too. */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The sheet's colours (theme.css). */
export const INK = {
  paper: token('paper', '#ebe2cf'), ink: token('ink', '#17140f'), red: token('red', '#cf2a1d'),
};

/**
 * A tone of a photograph printed in the black ink on the paper: v 0 is the ink's black, 1 the
 * paper's white. Photographs are drawn in these tones only, so they sit in the sheet's print.
 */
const P0 = rgb('#17140f'), P1 = rgb('#e9e0cc');
export function tone(v, a = 1) {
  v = clamp(v);
  const c = P0.map((k, i) => Math.round(k + (P1[i] - k) * v));
  return a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// ---------------------------------------------------------------- paper and ink

/** Poster paper: warm ground, broad cloudiness, fibres, a fine tooth. Built once per size. */
export function paper(W, H, seed = 'paper') {
  return cached(`paper:${W}x${H}:${seed}`, () => {
    const c = canvas(W, H), g = c.getContext('2d'), R = rng(seed), u = Math.min(W, H) / 100;
    g.fillStyle = INK.paper; g.fillRect(0, 0, W, H);
    // cloudiness of the pulp
    g.filter = `blur(${(6 * u).toFixed(1)}px)`;
    for (let i = 0; i < 46; i++) {
      const x = R() * W, y = R() * H, r = (6 + R() * 16) * u, dark = R() < 0.55;
      g.fillStyle = dark ? 'rgba(120,96,60,0.045)' : 'rgba(255,252,240,0.06)';
      g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.6), R() * TAU, 0, TAU); g.fill();
    }
    g.filter = 'none';
    // fibres: short curved hairs, a little darker or lighter than the ground
    for (let i = 0; i < Math.round(W * H / 2600); i++) {
      const x = R() * W, y = R() * H, l = (0.3 + R() * 1.1) * u, a = R() * TAU, bend = (R() - 0.5) * 0.8;
      g.strokeStyle = R() < 0.7 ? `rgba(110,88,55,${0.05 + R() * 0.08})` : `rgba(255,253,245,${0.1 + R() * 0.12})`;
      g.lineWidth = 0.35 + R() * 0.5;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + bend) * l * 0.5, y + Math.sin(a + bend) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    // the tooth: a fine speckle
    const d = g.getImageData(0, 0, W, H), p = d.data;
    let s = (Math.floor(R() * 2 ** 31) >>> 0) || 7;
    for (let i = 0; i < p.length; i += 4) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      const n = (((s >>> 0) % 1000) / 1000 - 0.5) * 9;
      p[i] += n; p[i + 1] += n; p[i + 2] += n * 0.9;
    }
    g.putImageData(d, 0, 0);
    return c;
  });
}

/**
 * A tile of printed ink: the solid's density wanders a little, and a few pinholes let the paper
 * through. Used as a pattern, so every band and disc of one colour shares the same mottle.
 */
function inkTile(hex, seed) {
  return cached(`ink:${hex}:${seed}`, () => {
    const S = 384, c = canvas(S, S), g = c.getContext('2d'), R = rng(seed);
    g.fillStyle = hex; g.fillRect(0, 0, S, S);
    const wrap = (fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(dx, dy); };
    // the ink lies a little heavier here, thinner there: a fine, low mottle, never spots
    for (const [n, r0, r1, a, b] of [[34, 30, 70, 0.035, 22], [140, 4, 14, 0.04, 3]]) {
      g.filter = `blur(${b}px)`;
      for (let i = 0; i < n; i++) {
        const x = R() * S, y = R() * S, r = r0 + R() * (r1 - r0), k = R();
        g.fillStyle = k < 0.5 ? `rgba(255,250,235,${a})` : `rgba(0,0,0,${a})`;
        // The clipped parts of a grain on opposite edges must meet exactly.
        const ry = r * (0.5 + R() * 0.5), angle = R() * TAU, support = r + b * 3;
        wrap((dx, dy) => {
          const cx = x + dx, cy = y + dy;
          if (cx < -support || cy < -support || cx > S + support || cy > S + support) return;
          g.beginPath(); g.ellipse(cx, cy, r, ry, angle, 0, TAU); g.fill();
        });
      }
    }
    g.filter = 'none';
    const d = g.getImageData(0, 0, S, S), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const n = (R() - 0.5) * 10;
      p[i] += n; p[i + 1] += n; p[i + 2] += n;
    }
    g.putImageData(d, 0, 0);
    // Fine dry fibres break up the roller film at a shallow angle.
    g.lineCap = 'round';
    g.strokeStyle = INK.paper;
    for (let i = 0; i < 330; i++) {
      const x = R() * S, y = R() * S, span = 2 + 19 * R() ** 3;
      const rise = span * (R() - .5) * .44;
      g.lineWidth = .4 + .95 * R();
      g.globalAlpha = .06 + .18 * R();
      for (const ox of [0, -S]) {
        g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + span * .4, y - .7, x + ox + span, y + rise); g.stroke();
      }
    }
    g.globalAlpha = 1;
    // pinholes and a few hairline voids, where the ink did not take
    const [pr, pg, pb] = rgb(INK.paper);
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, r = 0.4 + R() ** 3 * 1.4;
      g.fillStyle = `rgba(${pr},${pg},${pb},${0.25 + R() * 0.5})`;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    return c;
  });
}
const patterns = new WeakMap();
/** The fill style of a printed solid of colour `hex` ('red', 'ink', 'paper' or a hex value). */
export function inkStyle(g, which) {
  const hex = which === 'red' ? INK.red : which === 'ink' ? INK.ink : which === 'paper' ? INK.paper : which;
  if (which === 'paper') return hex;
  let m = patterns.get(g); if (!m) patterns.set(g, m = new Map());
  if (!m.has(hex)) m.set(hex, g.createPattern(inkTile(hex, `tile:${hex}`), 'repeat'));
  return m.get(hex);
}

/** Fills a path (a Path2D or a function that traces one on g) with printed ink. */
export function inkFill(g, path, which = 'ink', { alpha = 1, over = which === 'red' } = {}) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  if (over) g.globalCompositeOperation = 'multiply';
  g.fillStyle = inkStyle(g, which);
  if (typeof path === 'function') { g.beginPath(); path(g); g.fill(); } else g.fill(path);
  g.restore();
}

/**
 * A band along the axis: centre line from (x, y) at `angle` (radians, 0 = to the right,
 * negative = rising), length `len` and thickness `thick` px. `from`/`to` (0–1) print only part
 * of it, which is how a band slides in. `skew` cuts its ends parallel to a second direction.
 */
export function bandPath(x, y, len, thick, angle, { from = 0, to = 1, anchor = 0.5 } = {}) {
  const cx = Math.cos(angle), sy = Math.sin(angle), nx = -sy, ny = cx, h = thick / 2;
  const a = (from - anchor) * len, b = (to - anchor) * len;
  const p = new Path2D();
  p.moveTo(x + cx * a + nx * h, y + sy * a + ny * h);
  p.lineTo(x + cx * b + nx * h, y + sy * b + ny * h);
  p.lineTo(x + cx * b - nx * h, y + sy * b - ny * h);
  p.lineTo(x + cx * a - nx * h, y + sy * a - ny * h);
  p.closePath();
  return p;
}
export function band(g, o, which = 'red', alpha = 1) {
  if ((o.to ?? 1) <= (o.from ?? 0)) return;
  inkFill(g, bandPath(o.x, o.y, o.len, o.thick, o.angle, o), which, { alpha });
}
/**
 * A disc (wheel, sun, target) of ink; `sweep` 0–1 prints it as a growing sector, `ring` px as a
 * ring; `over` false prints red opaque instead of overprinting (multiply).
 */
export function disc(g, x, y, r, which = 'red', { sweep = 1, start = -Math.PI / 2, alpha = 1, ring = 0, over = which === 'red' } = {}) {
  if (r <= 0 || sweep <= 0) return;
  const p = new Path2D();
  if (sweep >= 1) { p.arc(x, y, r, 0, TAU); if (ring > 0) { p.moveTo(x + r - ring, y); p.arc(x, y, r - ring, 0, TAU, true); } }
  else if (ring > 0) { p.arc(x, y, r, start, start + sweep * TAU); p.arc(x, y, r - ring, start + sweep * TAU, start, true); p.closePath(); }
  else { p.moveTo(x, y); p.arc(x, y, r, start, start + sweep * TAU); p.closePath(); }
  inkFill(g, p, which, { alpha, over });
}
/** A wedge: a long triangle from a point to a base of width `w` (a classic montage arrowhead). */
export function wedge(g, x0, y0, x1, y1, w, which = 'red', alpha = 1) {
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
  const p = new Path2D(); p.moveTo(x0, y0); p.lineTo(x1 + nx, y1 + ny); p.lineTo(x1 - nx, y1 - ny); p.closePath();
  inkFill(g, p, which, { alpha });
}

// ---------------------------------------------------------------- pasted photographs

/**
 * A photograph cut out along `path` (a Path2D in the photo's own pixels): the photo's paper is
 * left as a rim of `rim` px round it, and the cut-out lies on the sheet with a soft shadow.
 * Returns a canvas (cached by the caller) whose origin is offset by `pad` px.
 */
export function cutout(photo, path, { rim = 6, shadow = 1, pad = null } = {}) {
  const P = pad ?? Math.ceil(rim * 3 + 10);
  const c = canvas(photo.width + P * 2, photo.height + P * 2), g = c.getContext('2d');
  g.translate(P, P);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // the rim: the photo's own paper, a shade warmer than the poster
  g.strokeStyle = '#efe6d2'; g.lineWidth = rim * 2; g.stroke(path);
  g.fillStyle = '#efe6d2'; g.fill(path);
  g.save(); g.clip(path); g.drawImage(photo, 0, 0); g.restore();
  c.pad = P; c.shadow = shadow; c.path = path; c.rim = rim;
  return c;
}

/**
 * Pastes a cut-out (or any canvas) on the sheet: its anchor (ax, ay in the photo's pixels) at
 * (x, y), turned by `rot`, scaled by `scale`, mirrored with `flip`. The shadow falls down and to
 * the right.
 */
export function paste(g, img, { x, y, ax = 0, ay = 0, rot = 0, scale = 1, flip = false, alpha = 1, shadow = img.shadow ?? 1, u = 10 } = {}) {
  if (alpha <= 0 || scale <= 0) return;
  const P = img.pad || 0;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y); g.rotate(rot); g.scale(flip ? -scale : scale, scale); g.translate(-ax - P, -ay - P);
  if (shadow > 0) {
    g.save();
    g.shadowColor = `rgba(40,28,12,${0.42 * shadow})`;
    g.shadowBlur = 1.1 * u * scale; g.shadowOffsetX = 0.35 * u * scale; g.shadowOffsetY = 0.5 * u * scale;
    g.drawImage(img, 0, 0);
    g.restore();
  } else g.drawImage(img, 0, 0);
  g.restore();
}

/**
 * A window: footage seen through a quadrilateral `quad` ([[x,y]×4], clockwise) cut in the sheet,
 * with an ink frame `frame` px wide. `draw(g)` paints the footage in sheet pixels.
 */
export function windowQuad(g, quad, draw, { frame = 0, which = 'ink' } = {}) {
  const p = new Path2D(); quad.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath();
  g.save(); g.clip(p); draw(g);
  if (frame > 0) {
    // The footage sits below the cut sheet. Light from upper left puts a
    // soft inset shadow just inside the two near lips of the aperture.
    g.shadowColor = 'rgba(24,16,8,.68)';
    g.shadowOffsetX = frame * .85; g.shadowOffsetY = frame;
    g.shadowBlur = frame * 1.6;
    g.strokeStyle = INK.ink; g.lineWidth = frame; g.stroke(p);
  }
  g.restore();
  if (frame > 0) {
    g.save(); g.lineJoin = 'miter';
    g.strokeStyle = inkStyle(g, which); g.lineWidth = frame; g.stroke(p); g.restore();
  }
  return p;
}
/** The bounding box [x, y, w, h] of a list of points. */
export function bounds(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}
/** The corners of a parallelogram window: centre, width, height, the axis angle and a shear. */
export function slantQuad(cx, cy, w, h, angle = 0, shear = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const pts = [[-w / 2 - shear * h / 2, -h / 2], [w / 2 - shear * h / 2, -h / 2], [w / 2 + shear * h / 2, h / 2], [-w / 2 + shear * h / 2, h / 2]];
  return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

/** A cached photographic grain tile (the photograph's own, printed grain: it does not move). */
export function grainTile(seed = 'grain', S = 256, amp = 34) {
  return cached(`grain:${seed}:${S}:${amp}`, () => {
    const c = canvas(S, S), g = c.getContext('2d'), d = g.createImageData(S, S), p = d.data, R = rng(seed);
    for (let i = 0; i < p.length; i += 4) {
      const n = 128 + (R() + R() - 1) * amp;
      p[i] = p[i + 1] = p[i + 2] = n; p[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  });
}

// ---------------------------------------------------------------- the stage and the film print

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D C;
uniform vec2 R;
uniform vec3 wv;          // weave: dx, dy (px), rotation (rad)
uniform float fr;         // step index (grain pattern)
uniform float grain, hal, soft, flick, vig, con, fadeW, fadeK, grainPx, lift;
uniform vec3 inkC, paperC, fadeC;
out vec4 o;

uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(uvec3 p){ return float(ihash(p.x + ihash(p.y + ihash(p.z)))) / 4294967295.; }
float cell(vec2 c, uint f){ uvec2 ci = uvec2(ivec2(c) + 8192); return rnd(uvec3(ci, f)) + rnd(uvec3(ci + 3331u, f)) - 1.; }
float grainAt(vec2 px, uint f){
  vec2 q = px / grainPx; vec2 i = floor(q), t = fract(q); t = t * t * (3. - 2. * t);
  float v = mix(mix(cell(i, f), cell(i + vec2(1, 0), f), t.x), mix(cell(i + vec2(0, 1), f), cell(i + vec2(1, 1), f), t.x), t.y);
  return v * 1.3 + .5 * (rnd(uvec3(uvec2(px), f + 7919u)) - .5);
}
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec2 c = R * .5, d = px - c;
  float cs = cos(wv.z), sn = sin(wv.z);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + c - wv.xy;
  vec2 uv = q / R;
  vec3 s0 = texture(C, uv).rgb, s1 = textureLod(C, uv, 1.).rgb;
  vec3 col = mix(s0, s1, soft);
  // halation: warm 35mm emulsion light creeping into the shadows beside bright areas
  vec3 hb = textureLod(C, uv, 3.).rgb * .58 + textureLod(C, uv, 4.5).rgb * .42;
  float L = lum(col);
  col += hal * max(lum(hb) - L, 0.) * vec3(1., .74, .52) * .48;
  // exposure flicker, then the print's S-curve contrast
  col *= flick;
  col = clamp(col, 0., 1.);
  col = mix(col, col * col * (3. - 2. * col), clamp(con * 1.12, 0., 1.));
  // grain of the stock, strongest in the middle tones + anti-banding dither
  float p = lum(col);
  float g = grainAt(px, uint(fr));
  col += grain * g * (.014 + .1 * p * (1. - p)) + (rnd(uvec3(uvec2(px), uint(fr) + 17u)) - .5) / 255.;
  // the black of the print never quite black, a touch of the ink's brown
  col = mix(col, inkC + col * (1. - inkC), lift);
  vec2 v = (px / R - .5) * vec2(R.x / R.y, 1.);
  col *= 1. - (vig * 1.12) * smoothstep(.38, 1.2, length(v) * 1.1);
  col = mix(col, fadeC, fadeW);
  col *= 1. - fadeK;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const hex3 = hex => rgb(hex).map(v => v / 255);

/**
 * The stage of one scene. The scene composes the sheet on `g` (a 2D canvas the size of the film)
 * and `print` films it onto the visible WebGL2 canvas. `F` tells the format (wide, tall,
 * square), `u` is 1 vmin in px.
 */
export class Sheet {
  constructor(canvasEl, { width: W, height: H, seed = 'sheet' } = {}) {
    this.W = W; this.H = H; this.seed = seed;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.u = Math.min(W, H) / 100;
    this.el = canvasEl;
    canvasEl.width = W; canvasEl.height = H;
    this.frame = canvas(W, H); this.g = this.frame.getContext('2d');
    this.time = 0; this.step = 0;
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

  /** Starts a frame at clip time `time` on the paper ('paper'), or on a solid of ink ('ink', 'red'). */
  begin(time, ground = 'paper') {
    this.time = time; this.step = stepAt(time);
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.drawImage(paper(this.W, this.H), 0, 0);
    if (ground !== 'paper') { g.fillStyle = inkStyle(g, ground); g.fillRect(0, 0, this.W, this.H); }
    return this;
  }

  /** Dust on the film (light specks and dark ones), a hair in the gate, the odd scratch. */
  dust(amount = 1) {
    if (amount <= 0) return;
    const g = this.g, W = this.W, H = this.H, u = this.u, R = rng(`${this.seed}:dust:${this.step}`);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.globalAlpha = 1;
    const n = Math.floor(R() * 5 * amount + (R() < 0.3 ? 2 : 0));
    for (let i = 0; i < n; i++) {
      const x = R() * W, y = R() * H, s = (0.05 + R() ** 2 * 0.28) * u, light = R() < 0.6;
      g.fillStyle = light ? 'rgba(250,246,236,0.85)' : 'rgba(14,11,8,0.75)';
      g.beginPath();
      const k = 5 + Math.floor(R() * 3);
      for (let j = 0; j < k; j++) { const a = (j / k) * TAU, r = s * (0.55 + R() * 0.7); j ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    const span = Math.floor(this.time / 1.3), Rh = rng(`${this.seed}:hair:${span}`);
    if (Rh() < 0.26 * amount) {
      const edge = Rh() < 0.5, x0 = edge ? Rh() * 0.1 * W : W - Rh() * 0.1 * W, y0 = (0.12 + Rh() * 0.76) * H;
      const l = (4 + Rh() * 7) * u, a0 = Rh() * TAU, j = R() - 0.5;
      g.strokeStyle = 'rgba(12,10,8,0.6)'; g.lineWidth = Math.max(1, 0.09 * u); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + Math.cos(a0) * l * 0.4 + j * u, y0 + Math.sin(a0) * l * 0.4, x0 + Math.cos(a0 + 1.6) * l * 0.7, y0 + Math.sin(a0 + 1.2) * l * 0.8 + j * u, x0 + Math.cos(a0 + 0.6) * l, y0 + Math.sin(a0 + 0.9) * l);
      g.stroke();
    }
    const ss = Math.floor(this.time / 2.9), Rs = rng(`${this.seed}:scratch:${ss}`);
    if (Rs() < 0.4 * amount) {
      const x = (0.06 + Rs() * 0.88) * W + Math.sin(this.time * 1.7 + Rs() * 9) * 0.003 * W, light = Rs() < 0.7;
      g.strokeStyle = light ? 'rgba(255,250,240,0.3)' : 'rgba(20,14,10,0.25)'; g.lineWidth = Math.max(1, 0.07 * u);
      g.beginPath(); g.moveTo(x, -2); g.lineTo(x + (R() - 0.5) * 2, H + 2); g.stroke();
    }
    g.restore();
  }

  /**
   * Films the sheet. Options (0–1 unless said): grain, halation (`hal`), lens softness (`soft`),
   * weave (px scale), flicker, vignette (`vig`), contrast (`con`), `lift` (how far the blacks
   * stay brown), `dust`, `white` (fade to the paper) and `black` (fade to black).
   */
  print({ grain = 1, hal = 0.6, soft = 0.3, weave = 1, flicker = 1, vig = 0.3, con = 0.12, lift = 0.35, dust = 0.7, white = 0, black = 0, grainPx = 1.5 } = {}) {
    this.dust(dust);
    const gl = this.gl, U = this.U, W = this.W, H = this.H, R = rng(`${this.seed}:gate:${this.step}`);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.frame);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.C, 0);
    gl.uniform2f(U.R, W, H);
    const t = this.time, k = this.u / 10.8;
    const dx = (wobble(`${this.seed}:wx`, t * 0.9) * 0.9 + (R() - 0.5) * 0.8) * weave * k;
    const dy = (wobble(`${this.seed}:wy`, t * 0.7) * 1.3 + (R() - 0.5) * 1.2) * weave * k;
    gl.uniform3f(U.wv, dx, dy, (R() - 0.5) * 0.0006 * weave);
    gl.uniform1f(U.fr, this.step % 4096);
    gl.uniform1f(U.grain, grain);
    gl.uniform1f(U.grainPx, grainPx * k);
    gl.uniform1f(U.hal, hal);
    gl.uniform1f(U.soft, soft);
    gl.uniform1f(U.flick, 1 + (R() - 0.5) * 0.04 * flicker + wobble(`${this.seed}:fl`, t * 2.3) * 0.012 * flicker);
    gl.uniform1f(U.vig, vig);
    gl.uniform1f(U.con, con);
    gl.uniform1f(U.lift, lift);
    gl.uniform1f(U.fadeW, clamp(white));
    gl.uniform1f(U.fadeK, clamp(black));
    gl.uniform3fv(U.inkC, hex3('#1c1712'));
    gl.uniform3fv(U.paperC, hex3(INK.paper));
    gl.uniform3fv(U.fadeC, hex3(INK.paper));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this;
  }
}
