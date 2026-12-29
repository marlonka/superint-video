// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * gilded-illumination: the medium in code. A page of an illuminated book lying open on a walnut
 * desk, lit by one light that moves (daylight from a window, or a candle): vellum, iron-gall ink,
 * tempera, and gold leaf laid on raised gesso, which is dark where it mirrors the dim room and
 * flares where it faces the light.
 *
 * A scene draws into two canvases with one camera (world units, y down):
 *   A  albedo: the desk, the vellum, ink and paint as they look in plain light
 *   M  material: red = gold leaf, green = height (raised gesso 1, gold text 0.5, paint 0.12,
 *      ink 0.04), blue = burnish (1 burnished leaf, 0.3 shell gold); blue without red = a flame
 * One WebGL2 pipeline lights them: the height is blurred into a gesso pillow and turned into
 * normals; vellum and paint take the light with a soft shadow from raised work, the skin's
 * cockle and the curve of the pages into the spine; every leaf of gold lies at its own small
 * tilt and throws its own glint; the brightest glints bloom.
 *
 * Every function is a pure function of time and arguments; textures are seeded.
 *
 * The Catmull-Rom path through a shape's points, the tapered pen stroke and the separable blur
 * come by way of this project's stained-glass kit (presets/stained-glass/kit/glass.js), which
 * adapts them from Lemo-Opuscar, styles/stained-glass/demo/comp.js and
 * styles/stained-glass/demo/glass.js (MIT, Copyright (c) 2026 SecondFirst Pty Ltd, trading as
 * LemoLab). Rewritten for Superint Video.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- numbers and time

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Easings. */
export const E = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outQuint: t => 1 - (1 - t) ** 5,
};
/** 0 → 1 from `at` over `dur` seconds. */
export const ramp = (time, at, dur, ease = E.outCubic) => ease(clamp((time - at) / Math.max(1e-6, dur)));
/** 1 → 0 from `out` (0 = never leaves). */
export const leave = (time, out, dur = 0.6, ease = E.inOutCubic) => (out > 0 ? 1 - ease(clamp((time - out) / dur)) : 1);
/** Time held in steps of 1/fps: what the illuminator's hand does moves in steps. */
export const stepped = (time, fps = 8) => Math.floor(time * fps + 1e-6) / fps;
/** A stable random number in [0, 1) for any keys. */
export const hash = (...k) => random(k.join(':'), 0);

// ---------------------------------------------------------------- colours

const css = getComputedStyle(document.documentElement);
const token = (name, fallback) => css.getPropertyValue(`--${name}`).trim() || fallback;
export const hexRgb = hex => {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** The book's inks and its gold, and the desk. */
export const INK = { ink: token('ink', '#26170d'), red: token('red', '#b5321b'), blue: token('blue', '#2a4c9c') };
export const ROOM = { vellum: token('vellum', '#eedfbf'), gold: token('gold', '#b8913f'), desk: token('desk', '#2a1a10'), paint: token('ink', '#26170d') };
/** The illuminator's pigments. */
export const PAINT = {
  azure: token('azure', '#2c53a6'), deep: token('deep', '#1b2c66'), vermilion: token('vermilion', '#c0391d'),
  lake: token('lake', '#8c2232'), rose: token('rose', '#c66d7c'), verdigris: token('verdigris', '#3b7c55'),
  olive: token('olive', '#7b7a36'), ochre: token('ochre', '#c8953d'), flesh: token('flesh', '#ebc7a8'),
  white: token('white', '#f5efe0'), umber: token('umber', '#7a4f31'), purple: token('purple', '#6d3a6b'),
  sky: token('sky', '#90afd6'), orange: token('orange', '#d2732f'),
};
/**
 * The names world.js paints with. `gold` is the gold leaf itself: a piece of that colour is laid
 * in gold (and shines), every other name is a pigment.
 */
export const PIG = {
  cobalt: PAINT.azure, deep: PAINT.deep, ruby: PAINT.vermilion, gold: ROOM.gold, leaf: PAINT.verdigris,
  olive: PAINT.olive, murrey: PAINT.purple, white: PAINT.white, flesh: PAINT.flesh, sky: PAINT.sky,
  amber: PAINT.orange, umber: PAINT.umber, rose: PAINT.rose, lake: PAINT.lake,
};
/** Mix two hex colours (k = 0 → a). */
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('')}`;
}
export const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
/** One area's colour: hand-mixed paint is never quite the same twice. Stable for `id`. */
export function vary(hex, id, amount = 0.06) {
  const [r, g, b] = hexRgb(hex);
  const v = 1 + (hash('pv', id) - 0.5) * 2 * amount, w = (hash('pw', id) - 0.5) * amount;
  const f = x => Math.max(0, Math.min(255, Math.round(x)));
  return `rgb(${f(r * v * (1 + w))},${f(g * v)},${f(b * v * (1 - w))})`;
}

// ---------------------------------------------------------------- geometry

/**
 * A smooth curve through points as a Path2D (cubic pieces with tangents from the neighbours,
 * `k` their length). A point [x, y, 1] is a corner.
 */
export function smooth(pts, closed = true, k = 0.5) {
  const path = new Path2D(), n = pts.length;
  if (n < 2) return path;
  const segs = bez(pts, closed, k);
  path.moveTo(pts[0][0], pts[0][1]);
  for (const s of segs) path.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
  if (closed) path.closePath();
  return path;
}
/** The cubic pieces of `smooth` as [p0, c1, c2, p1]. */
function bez(pts, closed, k) {
  const n = pts.length, out = [];
  const at = i => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const tangent = i => {
    const q = at(i);
    if (q[2]) return [0, 0];
    const a = at(i - 1), b = at(i + 1);
    return [(b[0] - a[0]) * k * 0.5, (b[1] - a[1]) * k * 0.5];
  };
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = at(i), b = at(i + 1), ta = tangent(i), tb = tangent(i + 1);
    out.push([a, [a[0] + (ta[0] * 2) / 3, a[1] + (ta[1] * 2) / 3], [b[0] - (tb[0] * 2) / 3, b[1] - (tb[1] * 2) / 3], b]);
  }
  return out;
}
/** Dense points along the open curve `smooth(pts, false)` would draw. */
export function sampleCurve(pts, per = 8) {
  if (pts.length < 2) return pts.map(p => [p[0], p[1]]);
  const out = [];
  for (const [p0, c1, c2, p1] of bez(pts, false, 0.5)) {
    for (let j = 0; j < per; j++) {
      const t = j / per, u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      out.push([w0 * p0[0] + w1 * c1[0] + w2 * c2[0] + w3 * p1[0], w0 * p0[1] + w1 * c1[1] + w2 * c2[1] + w3 * p1[1]]);
    }
  }
  const last = pts[pts.length - 1];
  out.push([last[0], last[1]]);
  return out;
}
/** A polygon as a Path2D. */
export function poly(pts) {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
export function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; }
export function ellipse(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); return p; }
export function rectPath(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
/** A ring between two radii. */
export function ring(x, y, r0, r1) {
  const p = new Path2D(); p.arc(x, y, r1, 0, TAU); p.moveTo(x + r0, y); p.arc(x, y, r0, 0, TAU, true); return p;
}
/** Points moved and turned: about (ox, oy) by `a`, scaled, then moved by (dx, dy). Corner flags kept. */
export function place(pts, { dx = 0, dy = 0, a = 0, s = 1, sx = s, sy = s, ox = 0, oy = 0 } = {}) {
  const c = Math.cos(a), si = Math.sin(a);
  return pts.map(([x, y, h]) => {
    const X = (x - ox) * sx, Y = (y - oy) * sy;
    const q = [ox + X * c - Y * si + dx, oy + X * si + Y * c + dy];
    if (h) q.push(h);
    return q;
  });
}

// ---------------------------------------------------------------- textures (seeded, made once)

const textures = new Map();
function texture(key, size, paint) {
  if (!textures.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size);
    textures.set(key, c);
  }
  return textures.get(key);
}
/** The skin: warm cream with clouds of tone, the follicles of the hair side, faint veins. */
const vellumTex = () => texture('vellum', 512, (g, n) => {
  g.fillStyle = ROOM.vellum; g.fillRect(0, 0, n, n);
  const blot = (i, k, r, col, a) => {
    const x = hash('vx', k, i) * n, y = hash('vy', k, i) * n;
    for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 26; i++) blot(i, 'd', 40 + hash('vr', i) * 120, '#c9ae7f', 0.12 + hash('va', i) * 0.12);
  for (let i = 0; i < 18; i++) blot(i, 'l', 30 + hash('vl', i) * 90, '#fbf3e0', 0.18);
  for (let i = 0; i < 9; i++) blot(i, 'v', 60 + hash('vv', i) * 60, '#d9bfa3', 0.1);
  for (let i = 0; i < 1400; i++) {
    const x = hash('fx', i) * n, y = hash('fy', i) * n, r = 0.35 + hash('fr', i) * 0.7;
    g.fillStyle = `rgba(105,78,45,${0.1 + hash('fa', i) * 0.22})`;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(150,115,75,.07)'; g.lineWidth = 0.8;
  for (let i = 0; i < 70; i++) {
    const x = hash('sx', i) * n, y = hash('sy', i) * n, a = hash('sa', i) * TAU, l = 10 + hash('sl', i) * 40;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
});
/** Walnut: long grain, darker rings, pores. */
const woodTex = () => texture('wood', 512, (g, n) => {
  g.fillStyle = ROOM.desk; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 140; i++) {
    const y = hash('wy', i) * n, a = 0.05 + hash('wa', i) * 0.16, w = 0.6 + hash('ww', i) * 2.6;
    g.strokeStyle = hash('wc', i) > 0.5 ? `rgba(12,7,4,${a})` : `rgba(96,62,36,${a * 0.8})`;
    g.lineWidth = w; g.beginPath();
    for (let x = -8; x <= n + 8; x += 16) {
      const yy = y + Math.sin(x / n * TAU * 2 + i) * (3 + hash('wb', i) * 6) + Math.sin(x / n * TAU * 5 + i * 3) * 1.2;
      if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(8,5,3,${0.15 + hash('pa', i) * 0.2})`;
    g.fillRect(hash('px', i) * n, hash('py', i) * n, 1 + hash('pl', i) * 4, 0.7);
  }
});

// ---------------------------------------------------------------- letters

/** Splits text with *accents* into words: [{w, em}]; punctuation after an accent stays plain. */
export function words(text) {
  const out = [];
  String(text).split(/(\*[^*]+\*)/).forEach(part => {
    const em = part.startsWith('*') && part.endsWith('*') && part.length > 2;
    let body = em ? part.slice(1, -1) : part;
    const lead = !em && out.length && /^[^\s\p{L}\p{N}*]+/u.exec(body);
    if (lead) { const last = out[out.length - 1]; last.tail = (last.tail || '') + lead[0]; body = body.slice(lead[0].length); }
    body.split(/\s+/).filter(Boolean).forEach(w => out.push({ w, em }));
  });
  return out;
}
const full = w => w.w + (w.tail || '');
export const plainText = text => String(text).replace(/\*/g, '');

/**
 * Sets text in world units: wraps it into lines no wider than `width`, shrinking from `size` to
 * `min` until it fits `lines` lines. Returns {lines: [{words, x, y, w}], size, cap, width, height,
 * ...}: y is the top of the first line's capitals; x the anchor by `align`.
 */
export function setText(ctx, text, { x = 0, y = 0, size, min = size * 0.6, width = 1e9, lines = 3, weight = 700, align = 'left', track = 0.01, caps = false, gap = 1.16, family = '"Grenze Gotisch", serif' } = {}) {
  const fam = fontFamily(family);
  const ws = words(caps ? String(text).toUpperCase() : text);
  let s = size, out = null;
  for (; s >= min - 1e-6; s -= size * 0.04) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `${weight} ${s}px ${fam}`;
    ctx.letterSpacing = `${track * s}px`;
    const space = ctx.measureText(' ').width;
    const rows = [[]]; let lw = 0;
    for (const w of ws) {
      const ww = ctx.measureText(full(w)).width;
      const row = rows[rows.length - 1];
      if (row.length && lw + space + ww > width) { rows.push([w]); lw = ww; }
      else { row.push(w); lw += (row.length > 1 ? space : 0) + ww; }
    }
    const last = rows[rows.length - 1], prev = rows[rows.length - 2];
    if (rows.length > 1 && last.length === 1 && prev.length > 2) {
      const moved = [prev[prev.length - 1], ...last];
      if (ctx.measureText(moved.map(full).join(' ')).width <= width) { prev.pop(); rows[rows.length - 1] = moved; }
    }
    const m = ctx.measureText('HÄg'), cap = ctx.measureText('H').actualBoundingBoxAscent;
    const res = rows.map((row, i) => ({ words: row, w: ctx.measureText(row.map(full).join(' ')).width - track * s, y: y + i * s * gap }));
    ctx.restore();
    out = { lines: res, size: s, gap, cap, asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent, weight, track, family: fam, align, x, y, space };
    if (rows.length <= lines && res.every(r => r.w <= width + 0.5)) break;
  }
  out.width = Math.max(...out.lines.map(l => l.w));
  out.height = (out.lines.length - 1) * out.size * out.gap + out.cap;
  out.lines.forEach(l => { l.x = align === 'left' ? x : align === 'right' ? x - l.w : x - l.w / 2; });
  return out;
}

/** Draws set text word by word; fill(word) gives each word's colour, stroke(word) its outline drawn over it (null: none). */
export function drawText(ctx, T, { fill = () => '#000', stroke = null, lineWidth = 0, dx = 0, dy = 0, each = null } = {}) {
  ctx.save();
  ctx.font = `${T.weight} ${T.size}px ${T.family}`;
  ctx.letterSpacing = `${T.track * T.size}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  for (const l of T.lines) {
    let x = l.x + dx;
    for (const w of l.words) {
      const ww = ctx.measureText(full(w)).width, wl = ctx.measureText(w.w).width;
      const base = l.y + T.cap + dy;
      const plain = w.tail ? { ...w, em: false } : null;
      const f = fill && fill(w);
      if (f) { ctx.fillStyle = f; ctx.fillText(w.w, x, base); }
      const g = plain && fill && fill(plain);
      if (g) { ctx.fillStyle = g; ctx.fillText(w.tail, x + wl, base); }
      const sc = stroke && stroke(w);
      if (sc) { ctx.lineJoin = 'round'; ctx.lineWidth = lineWidth; ctx.strokeStyle = sc; ctx.strokeText(w.w, x, base); }
      if (each) each(w, x, base, ww);
      x += ww + T.space;
    }
  }
  ctx.restore();
}

/** Lays a transparent HTML element with the words over where the kit wrote them (for Studio). */
export function proxy(el, P, T) {
  const shown = T.lines.map(l => l.words.map(full).join(' ')).join('\n');
  if (el.dataset.text !== shown) { el.textContent = shown; el.dataset.text = shown; }
  const z = P.cam.z;
  const [sx, sy] = P.toScreen(Math.min(...T.lines.map(l => l.x)), T.y + T.cap - T.asc);
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.style.fontFamily = T.family;
  el.style.fontSize = `${T.size * z}px`;
  el.style.fontWeight = T.weight;
  el.style.lineHeight = `${T.size * T.gap * z}px`;
  el.style.letterSpacing = `${T.track}em`;
  el.style.textAlign = T.align;
  el.style.width = `${T.width * z + 2}px`;
}

// ---------------------------------------------------------------- the light pipeline

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D T; uniform vec2 dir;
in vec2 uv; out vec4 o;
void main() {
  float w[5] = float[5](0.2270270, 0.1945946, 0.1216216, 0.0540540, 0.0162162);
  vec4 s = texture(T, uv) * w[0];
  for (int i = 1; i < 5; i++) { s += texture(T, uv + dir * float(i)) * w[i]; s += texture(T, uv - dir * float(i)) * w[i]; }
  o = s;
}`;

const SHADE = `#version 300 es
precision highp float;
uniform sampler2D A, M, Hb;
uniform vec2 res;
uniform vec3 camw;      // world x, y of the frame's top-left; pixels per world unit
uniform vec3 lp;        // the light: screen px (y down), height in px
uniform vec3 lc, amb;   // its colour x strength; the room's ambient
uniform float falloff, relief, fine, hpx, cockle, leaf, gut, gutW, exposure;
in vec2 uv; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
vec2 suv(vec2 px) { return vec2(px.x / res.x, 1.0 - px.y / res.y); }
void main() {
  vec2 px = vec2(uv.x * res.x, (1.0 - uv.y) * res.y);
  vec2 w = camw.xy + px / camw.z;
  vec2 tb = 1.0 / res, hb = 2.0 / res;
  vec4 m = texture(M, uv);
  float hc = texture(Hb, uv).g;
  // slopes: the gesso pillow (blurred), the sharp edges of paint, ink and punches
  vec2 g = vec2(texture(Hb, uv + vec2(hb.x, 0)).g - texture(Hb, uv - vec2(hb.x, 0)).g,
                texture(Hb, uv - vec2(0, hb.y)).g - texture(Hb, uv + vec2(0, hb.y)).g) * relief;
  g += vec2(texture(M, uv + vec2(tb.x, 0)).g - texture(M, uv - vec2(tb.x, 0)).g,
            texture(M, uv - vec2(0, tb.y)).g - texture(M, uv + vec2(0, tb.y)).g) * fine;
  // the skin's cockle, anchored to the page
  vec2 cw = w / 230.0;
  float c0 = vn(cw);
  g += vec2(vn(cw + vec2(0.06, 0.0)) - c0, vn(cw + vec2(0.0, 0.06)) - c0) * cockle;
  // Finer puckering runs across the direction of the stretched hide. Keep
  // this in the normal so the raised lines catch a moving reading lamp.
  vec2 hide = vec2(w.x + .21 * w.y, w.y - .21 * w.x);
  float crease = vn(hide * vec2(.011, .12) + c0 * 2.);
  g += vec2(-.21, 1.) * (crease - .5) * .083 * cockle;
  // the pages curve down into the spine
  float foldShadow = 0.;
  if (gutW > 0.0) {
    float d = (px.x - gut) / gutW;
    float fold = 1. - smoothstep(0., 1., abs(d));
    g.x += sign(d) * (.59 * fold - .09 * exp(-2. * (abs(d) - 1.) * (abs(d) - 1.)));
    foldShadow = .18 * fold * fold + .31 * exp(-abs(d) * 21.);
  }
  vec3 n = normalize(vec3(-g, 1.0));
  vec3 L = lp - vec3(px, hc * hpx);
  float dist = length(L); L /= dist;
  float att = 1.0 / (1.0 + (dist / falloff) * (dist / falloff));
  float diff = max(dot(n, L), 0.0);
  // raised work throws a short soft shadow away from the light
  vec2 d2 = normalize(L.xy + vec2(1e-5));
  float tanE = L.z / max(length(L.xy), 1e-3), sh = 1.0;
  for (int i = 1; i <= 6; i++) {
    float d = float(i) * 2.2;
    float hq = texture(Hb, suv(px + d2 * d)).g;
    sh -= 0.17 * smoothstep(0.0, 0.8, (hq - hc) * hpx - d * tanE);
  }
  sh = clamp(sh, 0.3, 1.0);
  vec3 a = pow(texture(A, uv).rgb, vec3(2.2));
  vec3 Li = lc * att * sh;
  // The absorbent vellum mottles broad paint more than the bare margin.
  float pigment = clamp(length(a - vec3(dot(a, vec3(.33)))) * 1.25, 0., 1.);
  float grain = vn(w * .47) + vn(w / 28.) * .62 - .81;
  // Short lightly loaded strokes of egg tempera leave the absorbent ground
  // showing in streaks. Bare margins keep their own lower contrast.
  float brush = vn(hide * vec2(.036, .31) + .93 * c0);
  float veil = smoothstep(.69, .94, brush + .36 * grain) * pigment;
  vec3 col = mix(a, vec3(.91, .78, .53), .046 * veil) *
    (amb + Li * diff) * (1. + grain * (.038 + .22 * pigment));
  float gl = m.r, bur = m.b;
  if (gl > 0.004) {
    // each leaf lies at its own small tilt and flashes on its own
    vec2 cell = floor(w / leaf);
    vec2 tilt = (vec2(h1(cell + 3.1), h1(cell + 11.7)) - 0.5) * (0.1 + 0.14 * bur);
    // Each square of leaf wrinkles along the join. A moving source catches
    // these folds before the polished centre flares.
    vec2 fold = fract(w / leaf);
    vec2 seam = 1. - smoothstep(vec2(0.), vec2(.085), min(fold, 1. - fold));
    tilt += (fold - .5) * seam * .16;
    tilt += (vec2(vn(w * vec2(.033, .16)), vn(w * vec2(.12, .029))) - .5) * .10;
    vec3 ng = normalize(vec3(-g * 1.15 - tilt, 1.0));
    vec3 hv = normalize(L + vec3(0.0, 0.0, 1.0));
    float nh = max(dot(ng, hv), 0.0), dg = max(dot(ng, L), 0.0);
    vec3 gold = vec3(1.0, 0.6, 0.16);
    float spec = 0.5 * pow(nh, 12.0) + (0.3 + 2.4 * bur) * pow(nh, 50.0 + 90.0 * bur);
    vec3 gc = gold * 0.03 + gold * (amb * 0.9 + Li * dg * 0.28 * (1.3 - 0.6 * bur))
            + gold * Li * spec * 2.2 + vec3(1.0, 0.92, 0.72) * Li * pow(nh, 300.0) * (0.3 + bur) * 2.0;
    gc *= 0.85 + 0.3 * vn(w / 9.0);
    // At seams a few missing flakes expose the warm red bole under the
    // leaf. The exposed ground takes diffuse light but no metallic flare.
    float defect = vn(w * .51) + .27 * max(seam.x, seam.y) + .15 * crease;
    vec3 bole = vec3(.42, .075, .029) * (amb + Li * diff);
    gc = mix(gc, bole, smoothstep(1., 1.17, defect) * (.93 - .38 * bur));
    col = mix(col, gc, gl);
  } else if (m.b > 0.5) {
    col = a * 2.6;   // a flame gives light, it does not take it
  }
  // The gutter occludes the illustration as well as the vellum below it.
  col *= exposure * (1. - foldShadow);
  col = 1.0 - exp(-col * 1.55);
  o = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

const BRIGHT = `#version 300 es
precision highp float;
uniform sampler2D S; uniform vec2 tx;
in vec2 uv; out vec4 o;
void main() {
  vec3 s = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 c = pow(texture(S, uv + vec2(float(i), float(j)) * tx).rgb, vec3(2.2));
    s += max(c - vec3(0.62), vec3(0.0));
  }
  o = vec4(s / 9.0 * 2.2, 1.0);
}`;

const FINAL = `#version 300 es
precision highp float;
uniform sampler2D S, B; uniform vec2 res; uniform float bloom, vig, fade; uniform vec3 grade;
in vec2 uv; out vec4 o;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 base = pow(texture(S, uv).rgb, vec3(2.2));
  vec3 bl = texture(B, uv).rgb;
  // Candlelit burnished-gold halo + subtle warm scriptorium lamp falloff.
  vec3 c = base + bl * bloom * 1.35 * vec3(1.08, 0.86, 0.52);
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(0.95, 0.94, 1.03), vec3(1.06, 1.01, 0.92), smoothstep(0.15, 0.85, luma));
  vec2 q = (uv - 0.5) * vec2(res.x / res.y, 1.0);
  c *= 1.0 - (vig * 1.12) * smoothstep(0.32, 1.15, length(q) * 1.25);
  c *= grade * (1.0 - fade);
  vec3 srgb = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  srgb = clamp((srgb - 0.5) * 1.05 + 0.5, 0.0, 1.0);
  srgb += (h12(gl_FragCoord.xy) + h12(gl_FragCoord.xy + 19.7) - 1.0) / 255.0;
  o = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}`;

function pipeline(canvas, W, Hh) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VS);
  const program = (src, names) => {
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {};
    for (const n of names) U[n] = gl.getUniformLocation(p, n);
    return { p, U };
  };
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (w, h) => {
    const t = tex(w, h), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const hw = Math.max(1, Math.round(W / 2)), hh = Math.max(1, Math.round(Hh / 2));
  const qw = Math.max(1, Math.round(W / 4)), qh = Math.max(1, Math.round(Hh / 4));
  const R = {
    tA: tex(W, Hh), tM: tex(W, Hh),
    h1: target(hw, hh), h2: target(hw, hh), shade: target(W, Hh), b1: target(qw, qh), b2: target(qw, qh),
  };
  const P = {
    blur: program(BLUR, ['T', 'dir']),
    shade: program(SHADE, ['A', 'M', 'Hb', 'res', 'camw', 'lp', 'lc', 'amb', 'falloff', 'relief', 'fine', 'hpx', 'cockle', 'leaf', 'gut', 'gutW', 'exposure']),
    bright: program(BRIGHT, ['S', 'tx']),
    final: program(FINAL, ['S', 'B', 'res', 'bloom', 'vig', 'fade', 'grade']),
  };
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const into = tgt => { gl.bindFramebuffer(gl.FRAMEBUFFER, tgt ? tgt.f : null); gl.viewport(0, 0, tgt ? tgt.w : W, tgt ? tgt.h : Hh); };
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const sync = new Uint8Array(4);
  return (cA, cM, o) => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    bind(0, R.tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cA);
    bind(0, R.tM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cM);
    // the gesso pillow: the height blurred at half size
    const r = o.pillow;
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.T, 0);
    into(R.h1); bind(0, R.tM); gl.uniform2f(P.blur.U.dir, r / W, 0); draw();
    into(R.h2); bind(0, R.h1.t); gl.uniform2f(P.blur.U.dir, 0, r / Hh); draw();
    // light
    gl.useProgram(P.shade.p);
    const U = P.shade.U;
    gl.uniform1i(U.A, 0); gl.uniform1i(U.M, 1); gl.uniform1i(U.Hb, 2);
    bind(0, R.tA); bind(1, R.tM); bind(2, R.h2.t);
    gl.uniform2f(U.res, W, Hh); gl.uniform3fv(U.camw, o.camw); gl.uniform3fv(U.lp, o.lp); gl.uniform3fv(U.lc, o.lc); gl.uniform3fv(U.amb, o.amb);
    gl.uniform1f(U.falloff, o.falloff); gl.uniform1f(U.relief, o.relief); gl.uniform1f(U.fine, o.fine); gl.uniform1f(U.hpx, o.hpx);
    gl.uniform1f(U.cockle, o.cockle); gl.uniform1f(U.leaf, o.leaf); gl.uniform1f(U.gut, o.gut); gl.uniform1f(U.gutW, o.gutW); gl.uniform1f(U.exposure, o.exposure);
    into(R.shade); draw();
    // the glints bloom
    gl.useProgram(P.bright.p); gl.uniform1i(P.bright.U.S, 0); gl.uniform2f(P.bright.U.tx, 1.5 / W, 1.5 / Hh);
    into(R.b1); bind(0, R.shade.t); draw();
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.T, 0);
    into(R.b2); bind(0, R.b1.t); gl.uniform2f(P.blur.U.dir, 1.6 / qw, 0); draw();
    into(R.b1); bind(0, R.b2.t); gl.uniform2f(P.blur.U.dir, 0, 1.6 / qh); draw();
    gl.useProgram(P.final.p);
    gl.uniform1i(P.final.U.S, 0); gl.uniform1i(P.final.U.B, 1);
    bind(0, R.shade.t); bind(1, R.b1.t);
    gl.uniform2f(P.final.U.res, W, Hh); gl.uniform1f(P.final.U.bloom, o.bloom); gl.uniform1f(P.final.U.vig, o.vignette); gl.uniform1f(P.final.U.fade, o.fade); gl.uniform3fv(P.final.U.grade, o.grade);
    into(null); draw();
    // Software GL can still be drawing when the frame is captured: reading a pixel waits for it.
  };
}

// ---------------------------------------------------------------- the page

const mat = (gold, height, burnish) => `rgb(${Math.round(clamp(gold) * 255)},${Math.round(clamp(height) * 255)},${Math.round(clamp(burnish) * 255)})`;
const MAT_PAINT = mat(0, 0.12, 0), MAT_INK = mat(0, 0.04, 0), MAT_FLAME = mat(0, 0, 1);

/**
 * Sets up the page for one scene; call once (in `once()`). Returns P:
 *   P.u (1 vmin in px), P.F ({wide, tall, square}), P.W, P.H, P.A, P.M (the two layers' contexts)
 *   P.begin(cam, light)   clears, sets the camera {x, y, z} (world point at the frame centre,
 *                         pixels per world unit) and the light {x, y, h (height above the page),
 *                         I, rgb, amb, falloff, flicker}, all in world units
 *   P.desk(), P.sheet(x0, y0, x1, y1, {gutter})   the desk and the vellum
 *   P.piece(path, colour, opts)   an area of paint (or of gold, if the colour is PIG.gold)
 *   P.gold(path, {raise, burnish, punch})   gold leaf on gesso; punch: {d, r} a field of punches
 *   P.lead(path, w), P.leadLine(pts, w), P.trace(pts, w, opts), P.dot, P.wash, P.shade, P.scrape
 *   P.write(T, {color, em, gold, reveal})   ink (and gold) letters, written left to right;
 *                         returns the pen's place {x, y, done}
 *   P.flame(path)   something that gives light (a candle flame)
 *   P.end(time, {exposure, bloom, vignette, fade, relief, cockle, grade})
 */
export function page(canvas, { width: W, height: Hh, seed = 'page' } = {}) {
  canvas.width = W; canvas.height = Hh;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return c; };
  const cA = mk(), cM = mk();
  const A = cA.getContext('2d'), M = cM.getContext('2d');
  const aspect = W / Hh;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8 };
  F.square = !F.wide && !F.tall;
  const P = { W, H: Hh, u: Math.min(W, Hh) / 100, F, A, M, G: A, seed, id: 0, cam: { x: 0, y: 0, z: 1 }, gutter: null };
  let run = null;
  try { run = pipeline(canvas, W, Hh); } catch (e) { console.error(e); run = null; }
  const flat = run ? null : canvas.getContext('2d');

  P.toScreen = (x, y) => [W / 2 + (x - P.cam.x) * P.cam.z, Hh / 2 + (y - P.cam.y) * P.cam.z];
  P.toWorld = (sx, sy) => [P.cam.x + (sx - W / 2) / P.cam.z, P.cam.y + (sy - Hh / 2) / P.cam.z];
  P.view = () => { const [x0, y0] = P.toWorld(0, 0), [x1, y1] = P.toWorld(W, Hh); return { x0, y0, x1, y1 }; };
  P.begin = (cam, light = {}) => {
    P.cam = { x: cam.x || 0, y: cam.y || 0, z: cam.z || 1 }; P.id = 0; P.gutter = null;
    for (const c of [A, M]) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
      c.fillStyle = '#000'; c.fillRect(0, 0, W, Hh);
      c.setTransform(P.cam.z, 0, 0, P.cam.z, W / 2 - P.cam.x * P.cam.z, Hh / 2 - P.cam.y * P.cam.z);
    }
    P.light = { x: -700, y: -500, h: 900, I: 1, rgb: [1, 0.87, 0.68], amb: [0.08, 0.07, 0.065], falloff: 2400, flicker: 0, ...light };
  };
  const both = fn => { fn(A); fn(M); };
  P.clip = (path, fn) => { both(c => { c.save(); c.clip(path); }); try { fn(); } finally { both(c => c.restore()); } };
  P.group = (m, fn) => {
    both(c => { c.save(); c.translate(m.x || 0, m.y || 0); if (m.a) c.rotate(m.a); if (m.s) c.scale(m.s, m.s); if (m.sx) c.scale(m.sx, 1); });
    try { fn(); } finally { both(c => c.restore()); }
  };

  // ------------------------------------------------ desk and vellum
  const pattern = (tex, scale) => {
    const p = A.createPattern(tex(), 'repeat');
    p.setTransform(new DOMMatrix().scale(scale));
    return p;
  };
  /** The walnut desk under everything in view. */
  P.desk = () => {
    const v = P.view();
    A.fillStyle = pattern(woodTex, 2.2); A.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  };
  /**
   * A leaf of vellum (or an open spread, with `gutter` the x of the spine): its shadow on the desk,
   * the edges of the pages under it, the skin, its edges darkened by handling.
   */
  P.sheet = (x0, y0, x1, y1, { gutter = null } = {}) => {
    const w = x1 - x0, h = y1 - y0;
    A.save(); A.filter = `blur(${Math.max(1, 22 * P.cam.z)}px)`; A.fillStyle = 'rgba(0,0,0,.6)'; A.fillRect(x0 + 10, y0 + 26, w + 8, h + 6); A.restore();
    for (let i = 4; i >= 1; i--) {
      A.fillStyle = mix(ROOM.vellum, '#5c4428', 0.22 + i * 0.09);
      A.fillRect(x0 - i * 2.5, y0 + i * 3.5, w + i * 5, h);
    }
    A.fillStyle = pattern(vellumTex, 1.6); A.fillRect(x0, y0, w, h);
    const e = Math.min(w, h) * 0.07;
    const side = (gx0, gy0, gx1, gy1, rx, ry, rw, rh, a = 0.2) => {
      const gr = A.createLinearGradient(gx0, gy0, gx1, gy1);
      gr.addColorStop(0, `rgba(120,86,44,${a})`); gr.addColorStop(1, 'rgba(120,86,44,0)');
      A.fillStyle = gr; A.fillRect(rx, ry, rw, rh);
    };
    side(x0, 0, x0 + e, 0, x0, y0, e, h); side(x1, 0, x1 - e, 0, x1 - e, y0, e, h);
    side(0, y0, 0, y0 + e, x0, y0, w, e); side(0, y1, 0, y1 - e * 1.4, x0, y1 - e * 1.4, w, e * 1.4, 0.26);
    if (gutter != null) {
      const gw = Math.min(w * 0.06, 110);
      const gr = A.createLinearGradient(gutter - gw, 0, gutter + gw, 0);
      gr.addColorStop(0, 'rgba(90,62,32,0)'); gr.addColorStop(0.42, 'rgba(90,62,32,.22)'); gr.addColorStop(0.5, 'rgba(60,40,20,.5)');
      gr.addColorStop(0.58, 'rgba(90,62,32,.22)'); gr.addColorStop(1, 'rgba(90,62,32,0)');
      A.fillStyle = gr; A.fillRect(gutter - gw, y0, gw * 2, h);
      P.gutter = gutter;
    }
  };

  // ------------------------------------------------ paint, ink and gold
  /** Gold leaf on a path: raised on gesso (`raise` 0–1), burnished (1) or shell gold (0.3). */
  P.gold = (path, { raise = 1, burnish = 1, punch = null } = {}) => {
    A.fillStyle = ROOM.gold; A.fill(path);
    M.fillStyle = mat(1, raise, burnish); M.fill(path);
    if (punch) {
      // a field of punched dots: each catches the light on its own rim
      const { d = 16, r = 2.4, box } = punch;
      A.save(); M.save(); A.clip(path); M.clip(path);
      M.fillStyle = mat(1, raise * 0.45, burnish); A.fillStyle = 'rgba(70,46,12,.35)';
      for (let y = box.y0 + d / 2, j = 0; y < box.y1; y += d * 0.866, j++) {
        for (let x = box.x0 + (j % 2 ? d / 2 : 0); x < box.x1; x += d) {
          M.beginPath(); M.arc(x, y, r, 0, TAU); M.fill();
          A.beginPath(); A.arc(x, y, r * 0.7, 0, TAU); A.fill();
        }
      }
      A.restore(); M.restore();
    }
  };
  /** An area of tempera (or of gold, for PIG.gold): opts id, vary, paint(ctx), lead (outline), alpha, flat. */
  P.piece = (path, color, o = {}) => {
    const id = o.id ?? `${P.seed}-${P.id++}`;
    if (color === ROOM.gold) P.gold(path, { raise: o.raise ?? 0.6, burnish: o.burnish ?? 0.85 });
    else {
      A.globalAlpha = o.alpha ?? 1;
      A.fillStyle = o.flat ? color : vary(color, id, o.vary ?? 0.06);
      A.fill(path);
      A.globalAlpha = 1;
      M.fillStyle = MAT_PAINT; M.fill(path);
    }
    if (o.paint) { A.save(); A.clip(path); o.paint(A, color); A.restore(); }
    if (o.lead !== 0) P.lead(path, o.lead ?? 6);
  };
  /** The ink outline of a painted area (`w` in the glazier's came widths: 6 is a normal line). */
  P.lead = (path, w = 6) => {
    const lw = Math.max(0.9 / P.cam.z, w * 0.34);
    A.lineJoin = 'round'; A.lineCap = 'round'; A.strokeStyle = INK.ink; A.lineWidth = lw; A.globalAlpha = 0.9; A.stroke(path); A.globalAlpha = 1;
    M.lineJoin = 'round'; M.strokeStyle = MAT_INK; M.lineWidth = lw; M.stroke(path);
  };
  P.leadLine = (pts, w = 6, closed = false) => P.lead(smooth(pts, closed), w);
  /**
   * A pen or brush stroke along points that swells in the middle: w its full width, w0 and w1 its
   * ends as a fraction. Options: color, alpha, per (samples per point), ctx.
   */
  P.trace = (pts, w, { w0 = 0.25, w1 = 0.25, color = INK.ink, alpha = 0.9, per = 8, ctx = A } = {}) => {
    const s = sampleCurve(pts, per), n = s.length;
    if (n < 2) return;
    const left = [], right = [];
    s.forEach((q, i) => {
      const prev = s[Math.max(0, i - 1)], next = s[Math.min(n - 1, i + 1)];
      const tx = next[0] - prev[0], ty = next[1] - prev[1], len = Math.hypot(tx, ty) || 1;
      const t = i / (n - 1), end = t < 0.5 ? w0 : w1;
      const half = (w * (end + (1 - end) * Math.sin(Math.PI * t))) / 2;
      left.push([q[0] - (ty / len) * half, q[1] + (tx / len) * half]);
      right.unshift([q[0] + (ty / len) * half, q[1] - (tx / len) * half]);
    });
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.fill(poly([...left, ...right]));
    ctx.globalAlpha = 1;
  };
  /** A painted dot. */
  P.dot = (x, y, r, color = INK.ink, alpha = 0.9) => { A.globalAlpha = alpha; A.fillStyle = color; A.beginPath(); A.arc(x, y, Math.max(0, r), 0, TAU); A.fill(); A.globalAlpha = 1; };
  /** A thin wash of ink over a path. */
  P.wash = (path, alpha = 0.3, color = INK.ink) => { A.globalAlpha = alpha; A.fillStyle = color; A.fill(path); A.globalAlpha = 1; };
  /** Modelling: a darker tone graded across an area, dark at (x0, y0), clear at (x1, y1). */
  P.shade = (path, x0, y0, x1, y1, alpha = 0.45, color = '#2c1a10') => {
    const gr = A.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgba(color, alpha * 0.75)); gr.addColorStop(0.6, rgba(color, alpha * 0.22)); gr.addColorStop(1, rgba(color, 0));
    A.fillStyle = gr; A.fill(path);
  };
  /** A white highlight: lead white laid over the colour in a fine stroke. */
  P.scrape = (pts, w, color = PAINT.white, alpha = 0.85) => P.trace(pts, w * 0.8, { color: mix(color, PAINT.white, 0.7), alpha, w0: 0.1, w1: 0.1 });
  /** No backlight in a book: kept so shared motifs can call them. */
  P.glow = () => {}; P.lamp = () => {};
  /** Something that gives its own light. */
  P.flame = (path, color = '#ffd27a') => { A.fillStyle = color; A.fill(path); M.fillStyle = MAT_FLAME; M.fill(path); };
  /**
   * Writes set text: ink words, *accents* in `em` (or in raised gold with gold: true), revealed
   * left to right line by line as `reveal` goes 0 → 1 (a pen's pace, not a wipe of the block).
   */
  P.write = (T, { color = INK.ink, em = INK.red, gold = false, reveal = 1, raise = 0.5 } = {}) => {
    const total = T.lines.reduce((n, l) => n + l.w, 0);
    let left = clamp(reveal) * total;
    let pen = { x: T.lines[0].x, y: T.lines[0].y + T.cap, done: reveal >= 1 };
    for (const l of T.lines) {
      const vis = Math.min(left, l.w); left -= l.w;
      if (vis <= 0) break;
      pen = { x: l.x + vis, y: l.y + T.cap * 0.8, done: reveal >= 1 };
      const one = { ...T, lines: [l] };
      const r = rectPath(l.x - T.size, l.y - T.size, (vis >= l.w ? l.w + T.size * 2 : vis + T.size), T.size * 2.4);
      P.clip(r, () => {
        drawText(A, one, { fill: w => (w.em ? (gold ? ROOM.gold : em) : color), stroke: w => (w.em && gold ? INK.ink : null), lineWidth: Math.max(1, T.size * 0.022) });
        drawText(M, one, { fill: w => (w.em && gold ? mat(1, raise, 0.9) : MAT_INK) });
      });
    }
    return pen;
  };

  /** Lights the page. Options: exposure, bloom, vignette, fade, relief, fine, cockle, pillow, leaf, grade. */
  P.end = (time, o = {}) => {
    const z = P.cam.z, Lt = P.light;
    const fl = Lt.flicker ? 1 + Lt.flicker * (0.05 * Math.sin(time * 17.3) + 0.035 * Math.sin(time * 7.7 + 1.3) + 0.025 * Math.sin(time * 29.1 + 0.4)) : 1;
    const [lx, ly] = P.toScreen(Lt.x, Lt.y);
    const I = Lt.I * fl;
    const opts = {
      camw: [P.cam.x - W / 2 / z, P.cam.y - Hh / 2 / z, z],
      lp: [lx, ly, Lt.h * z], lc: Lt.rgb.map(c => c * I * 1.25), amb: Lt.amb, falloff: Lt.falloff * z,
      relief: (o.relief ?? 1) * 7, fine: (o.fine ?? 1) * 1.6, hpx: 6 * Math.max(0.6, z), cockle: o.cockle ?? 0.9,
      leaf: o.leaf ?? 46, pillow: Math.max(1.2, 2.6 * z), gut: P.gutter == null ? -1 : P.toScreen(P.gutter, 0)[0], gutW: P.gutter == null ? 0 : 110 * z,
      exposure: o.exposure ?? 1, bloom: o.bloom ?? 0.55, vignette: o.vignette ?? 0.42, fade: o.fade ?? 0, grade: o.grade ?? [1, 1, 1],
    };
    if (run) run(cA, cM, opts);
    else { flat.drawImage(cA, 0, 0); if (opts.fade) { flat.fillStyle = `rgba(0,0,0,${opts.fade})`; flat.fillRect(0, 0, W, Hh); } }
  };
  return P;
}
