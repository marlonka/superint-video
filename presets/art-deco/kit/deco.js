// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * art-deco: the medium in code. A panel in a lobby of the machine age: black lacquer, deep green
 * marble and ivory, with gold, brass and chrome laid in as bevelled bands, inlaid lines, rays and
 * letters; lit by one lamp, while a band of reflected light runs across every polished surface.
 *
 * A scene draws into three canvases with one camera (world units, y down):
 *   A  colour: lacquer, marble, ivory as they look in plain light; for metal, its tint
 *   M  material: red = metal, green = height (bevels, raised letters, engraved grooves),
 *      blue = finish (metal: 1 polished, 0.5 satin, 0 matt; elsewhere: the gloss of the lacquer)
 *   E  light given off: lamps, lit windows, searchlight beams (added on top)
 * One WebGL2 pipeline lights them: the height is softened a little and turned into normals; every
 * surface takes the lamp, raised work throws a short shadow; metal mirrors a dim room with a band
 * of light in it that the scene moves (`sweep`), so flat gold shades from one side of the frame
 * to the other and every bevel and ray flashes as the band crosses it; lacquer and marble show
 * the same band faintly in their clear coat; the brightest light blooms.
 *
 * Every function is a pure function of time and arguments; textures are seeded.
 *
 * The Catmull-Rom path through a shape's points and the separable blur come by way of this
 * project's stained-glass kit (presets/stained-glass/kit/glass.js), which adapts them from
 * Lemo-Opuscar, styles/stained-glass/demo/comp.js and styles/stained-glass/demo/glass.js
 * (MIT, Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab). Rewritten for Superint Video.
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
/** Time held in steps of 1/fps: what a machine's indicator does moves in steps. */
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
/** The grounds: lacquer, marble, ivory, and the ink of small print on ivory. */
export const DECO = {
  lacquer: token('lacquer', '#0c0b0d'), onyx: token('onyx', '#1b1a1f'), emerald: token('emerald', '#0e3a2d'),
  jade: token('jade', '#2b7a5c'), night: token('night', '#0b1626'), ivory: token('ivory', '#eee4cc'),
  cinnabar: token('cinnabar', '#9e2a1d'), ink: token('ink', '#1b1712'),
};
/** The metals, as tints: how they look comes from the light. */
export const METAL = { gold: token('gold', '#e2b04a'), brass: token('brass', '#c79a52'), chrome: token('chrome', '#d7dde5'), copper: token('copper', '#c9784a') };
/** Light colours: warm lamps and a cool skylight. */
export const LIGHT = { lamp: token('lamp', '#ffd99a'), sky: token('sky', '#a9c8ff') };
/** Mix two hex colours (k = 0 → a). */
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('')}`;
}
export const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
/** One area's colour: no two sheets of lacquer or marble are quite the same. Stable for `id`. */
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
/** Green marble: deep clouds of colour, a web of pale veins and a few gold-brown ones. Tiles. */
const marbleTex = (base, vein) => texture(`marble:${base}:${vein}`, 768, (g, n) => {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const blot = (i, r, col, a) => {
    const x = hash('mx', base, i) * n, y = hash('my', base, i) * n;
    for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n], [-n, -n], [n, n], [-n, n], [n, -n]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 30; i++) blot(i, 80 + hash('mr', i) * 220, hash('mc', i) > 0.5 ? '#000000' : mix(base, '#ffffff', 0.25), 0.18 + hash('ma', i) * 0.2);
  // veins: wandering lines that branch, drawn twice (wide and faint, then fine)
  const veinPath = (i, k) => {
    let x = hash('vx', i) * n, y = hash('vy', i) * n, a = hash('va', i) * TAU;
    const pts = [[x, y]];
    for (let s = 0; s < 60; s++) {
      a += (hash('vt', i, s) - 0.5) * 0.7; x += Math.cos(a) * 14 * k; y += Math.sin(a) * 9 * k;
      pts.push([x, y]);
    }
    return pts;
  };
  for (let i = 0; i < 16; i++) {
    const pts = veinPath(i, 1 + hash('vk', i)), col = i % 5 === 0 ? '#c99a52' : vein;
    for (const [w, a] of [[5, 0.06], [1.6, 0.28], [0.7, 0.55]]) {
      g.strokeStyle = rgba(col, a * (0.6 + hash('vw', i) * 0.6)); g.lineWidth = w;
      for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n]]) {
        g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy))); g.stroke();
      }
    }
  }
});
/** Lacquer is never quite flat: a faint, slow ripple of tone. */
const lacquerTex = () => texture('lacquer', 512, (g, n) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) {
    const x = hash('lx', i) * n, y = hash('ly', i) * n, r = 60 + hash('lr', i) * 160;
    for (const [ox, oy] of [[0, 0], [-n, 0], [n, 0], [0, -n], [0, n]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      const c = hash('lc', i) > 0.5 ? 255 : 0;
      gr.addColorStop(0, `rgba(${c},${c},${c},.07)`); gr.addColorStop(1, `rgba(${c},${c},${c},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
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
export function setText(ctx, text, { x = 0, y = 0, size, min = size * 0.6, width = 1e9, lines = 3, weight = 700, align = 'left', track = 0.01, caps = false, gap = 1.16, family = '"Superint Deco Sans", sans-serif' } = {}) {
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
uniform sampler2D A, M, Hb, Em;
uniform vec2 res;
uniform vec3 camw;      // world x, y of the frame's top-left; pixels per world unit
uniform vec3 lp;        // the lamp: screen px (y down), height in px
uniform vec3 lc, amb;   // its colour x strength; the room's ambient
uniform vec4 sw;        // the band of reflected light: direction (xy), place along it, width
uniform vec3 swc;       // its colour x strength
uniform float falloff, relief, fine, hpx, exposure, eye;
in vec2 uv; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
vec2 suv(vec2 px) { return vec2(px.x / res.x, 1.0 - px.y / res.y); }
// the room the metal mirrors: dark, a little lighter towards the ceiling, with a band of light
vec3 room(vec3 r, float wid) {
  float up = clamp(-r.y * 0.9 + 0.35, 0.0, 1.0);
  vec3 c = vec3(0.10, 0.085, 0.07) * (0.35 + 1.3 * up * up);
  float t = dot(r.xy, sw.xy) - sw.z;
  // Three panes of a tall transom reflect across a moving bevel. Blurred
  // edges retain the separation of the panes without hard specular seams.
  float p = (r.x - .27 * r.y) * 2.45;
  float pane = 1. - smoothstep(.30, .45, abs(fract(p + .5) - .5));
  float transom = pane * (1. - smoothstep(.94, 1.47, abs(p)));
  transom *= 1. - smoothstep(.14, .33, abs(r.y + .24));
  c += vec3(.38, .36, .34) * transom;
  c += swc * exp(-t * t / (wid * wid));
  c += swc * 0.22 * exp(-(t + 0.42) * (t + 0.42) / (wid * wid * 9.0));
  return c;
}
void main() {
  vec2 px = vec2(uv.x * res.x, (1.0 - uv.y) * res.y);
  vec2 w = camw.xy + px / camw.z;
  vec2 tb = 1.0 / res, hb = 1.5 / res;
  vec4 m = texture(M, uv);
  float hc = texture(Hb, uv).g;
  vec2 g = vec2(texture(Hb, uv + vec2(hb.x, 0)).g - texture(Hb, uv - vec2(hb.x, 0)).g,
                texture(Hb, uv - vec2(0, hb.y)).g - texture(Hb, uv + vec2(0, hb.y)).g) * relief;
  g += vec2(texture(M, uv + vec2(tb.x, 0)).g - texture(M, uv - vec2(tb.x, 0)).g,
            texture(M, uv - vec2(0, tb.y)).g - texture(M, uv + vec2(0, tb.y)).g) * fine;
  vec3 n = normalize(vec3(-g, 1.0));
  vec3 a = pow(texture(A, uv).rgb, vec3(2.2));
  // the lamp
  vec3 L = lp - vec3(px, hc * hpx);
  float dist = length(L); L /= dist;
  float att = 1.0 / (1.0 + (dist / falloff) * (dist / falloff));
  float diff = max(dot(n, L), 0.0);
  vec2 d2 = normalize(L.xy + vec2(1e-5));
  float tanE = L.z / max(length(L.xy), 1e-3), sh = 1.0;
  for (int i = 1; i <= 6; i++) {
    float d = float(i) * 2.0;
    float hq = texture(Hb, suv(px + d2 * d)).g;
    sh -= 0.16 * smoothstep(0.0, 0.8, (hq - hc) * hpx - d * tanE);
  }
  sh = clamp(sh, 0.35, 1.0);
  vec3 Li = lc * att * sh;
  // the eye above the middle of the frame: flat metal mirrors a different part of the room at
  // every point, so it shades across the frame like a real panel
  vec3 V = normalize(vec3(res * 0.5, eye) - vec3(px, 0.0));
  vec3 R = reflect(-V, n);
  float metal = m.r, fin = m.b;
  vec3 col;
  if (metal > 0.02) {
    float wid = mix(sw.w * 3.2, sw.w, smoothstep(0.35, 0.9, fin));
    // satin metal: fine streaks along the grain
    float streak = mix(0.78 + 0.44 * vn(vec2(w.x * 0.012, w.y * 1.4)), 1.0, smoothstep(0.5, 0.95, fin));
    // Hairline brushing runs with the panel. A broader reflection at right
    // angles to the grain spreads the sweep on satin and narrows on chrome.
    float brush = (1.0 - fin) * .12;
    vec3 skew = vec3(0., brush, 0.);
    vec3 reflected = .5 * room(R, wid) + .25 * (room(R + skew, wid) + room(R - skew, wid));
    vec3 env = reflected * mix(0.55, 1.0, fin) * streak;
    float rl = max(dot(R, L), 0.0);
    float spec = pow(rl, mix(14.0, 160.0, fin)) * mix(0.7, 2.6, fin);
    vec3 mc = a * (env * 1.6 + amb * 1.4 + Li * (diff * 0.32 + spec));
    mc += vec3(1.0, 0.95, 0.85) * Li * pow(rl, 600.0) * fin * 1.5;
    // Edge reflections lose the colour of the underlying metal.
    float rim = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 3.0);
    mc = mix(mc, env + Li * spec, rim * .77);
    col = mix(a * (amb + Li * diff), mc, metal);
  } else {
    col = a * (amb + Li * diff);
    // clear coat: lacquer, marble and enamel mirror the room faintly
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    col += room(R, sw.w) * 0.7 * fr * fin;
  }
  // Raised trim casts a narrow contact shadow into the recesses.
  col *= 1.0 - .41 * clamp((hc - m.g) * 2.8, 0., 1.);
  col += pow(texture(Em, uv).rgb, vec3(2.2)) * 1.8;
  col *= exposure;
  col = 1.0 - exp(-col * 1.5);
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
    s += max(c - vec3(0.58), vec3(0.0));
  }
  o = vec4(s / 9.0 * 2.4, 1.0);
}`;

const FINAL = `#version 300 es
precision highp float;
uniform sampler2D S, B; uniform vec2 res; uniform float bloom, vig, fade; uniform vec3 grade;
in vec2 uv; out vec4 o;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 base = pow(texture(S, uv).rgb, vec3(2.2));
  vec3 bl = texture(B, uv).rgb;
  // Anamorphic champagne-gold flare streak + warm theatrical halation on deco brass.
  vec3 streak = (texture(B, uv + vec2(-0.032, 0.0)).rgb + texture(B, uv + vec2(0.032, 0.0)).rgb) * 0.22;
  vec3 c = base + (bl * 1.35 + streak) * bloom * vec3(1.06, 0.88, 0.58);
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(vec3(0.94, 0.96, 1.06), vec3(1.07, 1.02, 0.92), smoothstep(0.14, 0.85, luma));
  vec2 q = (uv - 0.5) * vec2(res.x / res.y, 1.0);
  c *= 1.0 - (vig * 1.15) * smoothstep(0.30, 1.18, length(q) * 1.2);
  c *= grade * (1.0 - fade);
  vec3 srgb = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  srgb = clamp((srgb - 0.5) * 1.06 + 0.5, 0.0, 1.0);
  srgb += (h12(gl_FragCoord.xy) + h12(gl_FragCoord.xy + 17.3) - 1.0) / 255.0;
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
    tA: tex(W, Hh), tM: tex(W, Hh), tE: tex(W, Hh),
    h1: target(hw, hh), h2: target(hw, hh), shade: target(W, Hh), b1: target(qw, qh), b2: target(qw, qh),
  };
  const P = {
    blur: program(BLUR, ['T', 'dir']),
    shade: program(SHADE, ['A', 'M', 'Hb', 'Em', 'res', 'camw', 'lp', 'lc', 'amb', 'sw', 'swc', 'falloff', 'relief', 'fine', 'hpx', 'exposure', 'eye']),
    bright: program(BRIGHT, ['S', 'tx']),
    final: program(FINAL, ['S', 'B', 'res', 'bloom', 'vig', 'fade', 'grade']),
  };
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const into = tgt => { gl.bindFramebuffer(gl.FRAMEBUFFER, tgt ? tgt.f : null); gl.viewport(0, 0, tgt ? tgt.w : W, tgt ? tgt.h : Hh); };
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const sync = new Uint8Array(4);
  return (cA, cM, cE, o) => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    bind(0, R.tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cA);
    bind(0, R.tM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cM);
    bind(0, R.tE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cE);
    // the height, softened at half size: the round of a bevel's edge
    const r = o.soften;
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.T, 0);
    into(R.h1); bind(0, R.tM); gl.uniform2f(P.blur.U.dir, r / W, 0); draw();
    into(R.h2); bind(0, R.h1.t); gl.uniform2f(P.blur.U.dir, 0, r / Hh); draw();
    gl.useProgram(P.shade.p);
    const U = P.shade.U;
    gl.uniform1i(U.A, 0); gl.uniform1i(U.M, 1); gl.uniform1i(U.Hb, 2); gl.uniform1i(U.Em, 3);
    bind(0, R.tA); bind(1, R.tM); bind(2, R.h2.t); bind(3, R.tE);
    gl.uniform2f(U.res, W, Hh); gl.uniform3fv(U.camw, o.camw); gl.uniform3fv(U.lp, o.lp); gl.uniform3fv(U.lc, o.lc); gl.uniform3fv(U.amb, o.amb);
    gl.uniform4fv(U.sw, o.sw); gl.uniform3fv(U.swc, o.swc);
    gl.uniform1f(U.falloff, o.falloff); gl.uniform1f(U.relief, o.relief); gl.uniform1f(U.fine, o.fine); gl.uniform1f(U.hpx, o.hpx);
    gl.uniform1f(U.exposure, o.exposure); gl.uniform1f(U.eye, o.eye);
    into(R.shade); draw();
    gl.useProgram(P.bright.p); gl.uniform1i(P.bright.U.S, 0); gl.uniform2f(P.bright.U.tx, 1.5 / W, 1.5 / Hh);
    into(R.b1); bind(0, R.shade.t); draw();
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.T, 0);
    into(R.b2); bind(0, R.b1.t); gl.uniform2f(P.blur.U.dir, 1.8 / qw, 0); draw();
    into(R.b1); bind(0, R.b2.t); gl.uniform2f(P.blur.U.dir, 0, 1.8 / qh); draw();
    gl.useProgram(P.final.p);
    gl.uniform1i(P.final.U.S, 0); gl.uniform1i(P.final.U.B, 1);
    bind(0, R.shade.t); bind(1, R.b1.t);
    gl.uniform2f(P.final.U.res, W, Hh); gl.uniform1f(P.final.U.bloom, o.bloom); gl.uniform1f(P.final.U.vig, o.vignette); gl.uniform1f(P.final.U.fade, o.fade); gl.uniform3fv(P.final.U.grade, o.grade);
    into(null); draw();
    // Software GL can still be drawing when the frame is captured: reading a pixel waits for it.
  };
}

// ---------------------------------------------------------------- the hall

const mat = (metal, height, finish) => `rgb(${Math.round(clamp(metal) * 255)},${Math.round(clamp(height) * 255)},${Math.round(clamp(finish) * 255)})`;
const isPath = p => p instanceof Path2D;

/**
 * Sets up the panel for one scene; call once (in `once()`). Returns H:
 *   H.F ({wide, tall, square}), H.W, H.H, H.fw, H.fh (the frame in world units at zoom 1:
 *   1920 x 1080, 1080 x 1920 or 1080 x 1080), H.A, H.M, H.E (the three layers' contexts)
 *   H.begin(cam, light)   clears, sets the camera {x, y, z} (world point at the frame centre;
 *                         z = 1 shows H.fw x H.fh) and the lamp {x, y, h, I, rgb, amb, falloff}
 *   H.ground(colour, opts), H.fill(path, colour, opts), H.marble(path, opts)   lacquer, enamel,
 *                         ivory and marble, each with its gloss
 *   H.metal(path, opts), H.line(pts, w, opts)   gold, brass, chrome or copper, bevelled
 *   H.groove(pts, w, opts)   an engraved line; H.glow(path, colour), H.beam(...)   light given off
 *   H.write(T, opts)      set text as raised metal, inlay or print, revealed as it is told
 *   H.end(time, {sweep, exposure, bloom, vignette, fade, ...})   lights the frame
 */
export function hall(canvas, { width: W, height: Hh, seed = 'deco' } = {}) {
  canvas.width = W; canvas.height = Hh;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return c; };
  const cA = mk(), cM = mk(), cE = mk();
  const A = cA.getContext('2d'), M = cM.getContext('2d'), E = cE.getContext('2d');
  const aspect = W / Hh;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8 };
  F.square = !F.wide && !F.tall;
  const z0 = Math.min(W, Hh) / 1080;
  const H = { W, H: Hh, fw: W / z0, fh: Hh / z0, F, A, M, E, seed, id: 0, cam: { x: 0, y: 0, z: z0 } };
  let run = null;
  try { run = pipeline(canvas, W, Hh); } catch (e) { console.error(e); run = null; }
  const flat = run ? null : canvas.getContext('2d');
  const all = fn => { fn(A); fn(M); fn(E); };

  H.toScreen = (x, y) => [W / 2 + (x - H.cam.x) * H.cam.z, Hh / 2 + (y - H.cam.y) * H.cam.z];
  H.toWorld = (sx, sy) => [H.cam.x + (sx - W / 2) / H.cam.z, H.cam.y + (sy - Hh / 2) / H.cam.z];
  H.view = () => { const [x0, y0] = H.toWorld(0, 0), [x1, y1] = H.toWorld(W, Hh); return { x0, y0, x1, y1 }; };
  H.begin = (cam = {}, light = {}) => {
    H.cam = { x: cam.x || 0, y: cam.y || 0, z: z0 * (cam.z || 1) }; H.id = 0;
    all(c => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
      c.fillStyle = '#000'; c.fillRect(0, 0, W, Hh);
      c.setTransform(H.cam.z, 0, 0, H.cam.z, W / 2 - H.cam.x * H.cam.z, Hh / 2 - H.cam.y * H.cam.z);
    });
    H.light = { x: -600, y: -700, h: 900, I: 1.1, rgb: [1, 0.9, 0.76], amb: [0.05, 0.05, 0.06], falloff: 2600, ...light };
  };
  H.clip = (path, fn) => { all(c => { c.save(); c.clip(path); }); try { fn(); } finally { all(c => c.restore()); } };
  H.group = (m, fn) => {
    all(c => { c.save(); c.translate(m.x || 0, m.y || 0); if (m.a) c.rotate(m.a); if (m.s) c.scale(m.s, m.s); });
    try { fn(); } finally { all(c => c.restore()); }
  };

  // ------------------------------------------------ grounds
  const pattern = (tex, scale) => {
    const p = A.createPattern(tex, 'repeat');
    p.setTransform(new DOMMatrix().scale(scale));
    return p;
  };
  /** Lacquer, enamel or ivory over a path: `gloss` 0–1 (its clear coat), `height` its level. */
  H.fill = (path, color, { gloss = 0.7, height = 0, grain = true, id = null, vary: v = 0.03 } = {}) => {
    const key = id ?? `${H.seed}-${H.id++}`;
    A.fillStyle = v ? vary(color, key, v) : color; A.fill(path);
    if (grain) { A.save(); A.globalCompositeOperation = 'overlay'; A.globalAlpha = 0.5; A.fillStyle = pattern(lacquerTex(), 2); A.fill(path); A.restore(); }
    M.fillStyle = mat(0, height, gloss); M.fill(path);
  };
  /** The whole view in one ground. */
  H.ground = (color, o = {}) => { const v = H.view(); H.fill(rectPath(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20), color, o); };
  /** Polished marble: `base` and `vein` colours, `scale` of the pattern. */
  H.marble = (path, { base = DECO.emerald, vein = '#cfe3d6', gloss = 0.9, height = 0, scale = 1 } = {}) => {
    A.fillStyle = pattern(marbleTex(base, vein), scale); A.fill(path);
    M.fillStyle = mat(0, height, gloss); M.fill(path);
  };

  // ------------------------------------------------ metal
  /**
   * Metal over a path: tint (METAL.gold, brass, chrome, copper), finish (1 polished, 0.5 satin),
   * raise (its height, 0–1), bevel (world units over which the edge rises from `base` to `raise`).
   */
  H.metal = (path, { tint = METAL.gold, finish = 1, raise = 0.5, bevel = 8, base = 0 } = {}) => {
    A.fillStyle = tint; A.fill(path);
    M.fillStyle = mat(1, raise, finish); M.fill(path);
    if (bevel > 0) {
      M.save(); M.clip(path); M.lineJoin = 'miter';
      const n = 6;
      for (let i = 0; i < n; i++) {
        M.lineWidth = 2 * bevel * (1 - i / n);
        M.strokeStyle = mat(1, lerp(base, raise, 1 - (i + 0.5) / n), finish);
        M.stroke(path);
      }
      M.restore();
    }
  };
  /** A metal line (an inlay, a rule, a ray): w its width; `closed` for a loop. */
  H.line = (pts, w, { tint = METAL.gold, finish = 1, raise = 0.35, closed = false, cap = 'butt' } = {}) => {
    const path = isPath(pts) ? pts : smooth(pts, closed, 0);
    for (const [c, s] of [[A, tint], [M, mat(1, raise, finish)]]) { c.lineCap = cap; c.lineJoin = 'miter'; c.lineWidth = w; c.strokeStyle = s; c.stroke(path); }
  };
  /** An engraved line, cut into a surface of height `base` (metal: true if the surface is metal). */
  H.groove = (pts, w, { base = 0.5, depth = 0.22, metal = true, finish = 0.6, color = 'rgba(20,10,0,.45)' } = {}) => {
    const path = isPath(pts) ? pts : smooth(pts, false, 0);
    A.lineCap = M.lineCap = 'round'; A.lineWidth = M.lineWidth = w;
    A.strokeStyle = color; A.stroke(path);
    M.strokeStyle = mat(metal ? 1 : 0, base - depth, finish); M.stroke(path);
  };

  // ------------------------------------------------ light given off
  /** A shape that gives light (a lamp, a lit window); `alpha` its strength. */
  H.glow = (path, color = LIGHT.lamp, alpha = 1, blur = 0) => {
    E.save(); E.globalAlpha = alpha; if (blur) E.filter = `blur(${blur * H.cam.z}px)`; E.globalCompositeOperation = 'lighter';
    E.fillStyle = color; E.fill(path); E.restore();
  };
  /** A searchlight beam from (x, y) at angle `a` (0 = up), `len` long, widening from w0 to w1. */
  H.beam = (x, y, a, len, w0, w1, color = LIGHT.sky, alpha = 0.5) => {
    const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx;
    const p = poly([[x - nx * w0 / 2, y - ny * w0 / 2], [x + dx * len - nx * w1 / 2, y + dy * len - ny * w1 / 2], [x + dx * len + nx * w1 / 2, y + dy * len + ny * w1 / 2], [x + nx * w0 / 2, y + ny * w0 / 2]]);
    const gr = E.createLinearGradient(x, y, x + dx * len, y + dy * len);
    gr.addColorStop(0, rgba(color, alpha)); gr.addColorStop(0.55, rgba(color, alpha * 0.35)); gr.addColorStop(1, rgba(color, 0));
    E.save(); E.filter = `blur(${Math.max(1, w0 * 0.25 * H.cam.z)}px)`; E.globalCompositeOperation = 'lighter'; E.fillStyle = gr; E.fill(p); E.restore();
  };

  // ------------------------------------------------ letters
  /**
   * Writes set text. Every word is either metal ({tint, finish, raise}) or printed (a colour):
   * `metal` for plain words (null: printed in `color`), `emMetal` for *accents* (null: printed in
   * `em`). `reveal` 0 → 1 shows the words left to right, line by line; `wipe` reveals each line
   * from the left as a bar runs over it (returns the bar's place).
   */
  H.write = (T, { color = DECO.ivory, em = METAL.gold, metal = null, emMetal = null, reveal = 1, gloss = 0.3, base = 0 } = {}) => {
    const total = T.lines.reduce((n, l) => n + l.w, 0);
    let left = clamp(reveal) * total;
    let pen = { x: T.lines[0].x, y: T.lines[0].y + T.cap * 0.5, done: reveal >= 1 };
    const look = w => (w.em ? (emMetal ? { a: emMetal.tint, m: mat(1, emMetal.raise ?? 0.45, emMetal.finish ?? 1) } : { a: em, m: mat(0, base + 0.02, gloss) })
      : (metal ? { a: metal.tint, m: mat(1, metal.raise ?? 0.45, metal.finish ?? 1) } : { a: color, m: mat(0, base + 0.02, gloss) }));
    for (const l of T.lines) {
      const vis = Math.min(left, l.w); left -= l.w;
      if (vis <= 0) break;
      pen = { x: l.x + vis, y: l.y + T.cap * 0.5, done: reveal >= 1 };
      const one = { ...T, lines: [l] };
      const r = rectPath(l.x - T.size, l.y - T.size, (vis >= l.w ? l.w + T.size * 2 : vis + T.size), T.size * 2.4);
      H.clip(r, () => {
        drawText(A, one, { fill: w => look(w).a });
        drawText(M, one, { fill: w => look(w).m });
      });
    }
    return pen;
  };

  /**
   * Lights the frame. sweep: the band of reflection's place (about -1.2 → 1.2 crosses the frame),
   * sweepDir [x, y], sweepWidth, sweepI; exposure, bloom, vignette, fade, relief, fine, soften, grade.
   */
  H.end = (time, o = {}) => {
    const z = H.cam.z, Lt = H.light;
    const [lx, ly] = H.toScreen(Lt.x, Lt.y);
    const d = o.sweepDir ?? [0.86, -0.5], dl = Math.hypot(d[0], d[1]) || 1;
    const opts = {
      camw: [H.cam.x - W / 2 / z, H.cam.y - Hh / 2 / z, z],
      lp: [lx, ly, Lt.h * z], lc: Lt.rgb.map(c => c * Lt.I * 1.2), amb: Lt.amb, falloff: Lt.falloff * z,
      sw: [d[0] / dl, d[1] / dl, o.sweep ?? 0, o.sweepWidth ?? 0.09], swc: [1, 0.93, 0.8].map(c => c * (o.sweepI ?? 1.6)),
      relief: (o.relief ?? 1) * 5, fine: (o.fine ?? 1) * 1.4, hpx: 7 * Math.max(0.6, z), eye: 1.0 * Math.max(W, Hh),
      soften: o.soften ?? Math.max(1, 1.6 * z), exposure: o.exposure ?? 1, bloom: o.bloom ?? 0.6, vignette: o.vignette ?? 0.5,
      fade: o.fade ?? 0, grade: o.grade ?? [1, 1, 1],
    };
    if (run) run(cA, cM, cE, opts);
    else { flat.drawImage(cA, 0, 0); if (opts.fade) { flat.fillStyle = `rgba(0,0,0,${opts.fade})`; flat.fillRect(0, 0, W, Hh); } }
  };
  return H;
}
