/**
 * pop-art: the medium in code. A comic panel blown up to the size of a gallery wall: flat
 * primaries inside thick black brush outlines, tints printed as fields of big Ben-Day dots, white
 * highlights, bursts, balloons and caption boxes, on a white canvas with a faint weave.
 *
 * A scene draws into one canvas with one camera (world units, y down, origin at the centre of the
 * frame). Colour goes down first and the black line last, so the outline always sits on top, the
 * way a painter inks over the flats. Dots are printed in a staggered grid at a fixed size, like
 * the screen of a cheap comic seen through a magnifier, never as a fine photographic halftone.
 *
 * Every function is a pure function of time and its arguments; textures and jitter are seeded.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- numbers and time

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Easings. `outBack` overshoots a little: the pop of a sticker slapped on. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: t => { const c = 2.2; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
/** 0 → 1 from `at` over `dur` seconds. */
export const ramp = (time, at, dur, ease = E.outCubic) => ease(clamp((time - at) / Math.max(1e-6, dur)));
/** 1 until `out`, then down to 0 (0 = never leave). */
export const leave = (time, out, dur = 0.4, ease = E.inOutCubic) => (out > 0 ? 1 - ease(clamp((time - out) / dur)) : 1);
/** Time held in steps, for things that should move like drawn frames. */
export const stepped = (time, fps = 8) => Math.floor(time * fps + 1e-6) / fps;
/** The scale of a thing slapped on at `at`: 0, overshoot, settle. */
export const pop = (time, at, dur = 0.3) => (time < at ? 0 : E.outBack(clamp((time - at) / dur)));
/** A seeded number 0–1 for any keys. */
export const hash = (...k) => random(k.join(':'), 0);

// ---------------------------------------------------------------- colour

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The inks of the style (from theme.css). */
export const POP = {
  paper: token('paper', '#fbf8ef'), ink: token('ink', '#121014'), white: '#ffffff',
  yellow: token('yellow', '#ffd51e'), red: token('red', '#e5262d'), blue: token('blue', '#1d5fd0'),
  sky: token('sky', '#76c7f2'), pink: token('pink', '#ff9ab8'),
  green: token('green', '#25b45c'), orange: token('orange', '#ff7b1c'), violet: token('violet', '#7b45c9'), teal: token('teal', '#14b3b0'),
};
/**
 * Palettes for a picture printed again and again in shifted colours: `ground` behind it, `a` its
 * main colour, `b` the second, `c` the accent. The first is the plain primary print.
 */
export const SETS = [
  { ground: POP.yellow, a: POP.red, b: POP.blue, c: POP.white },
  { ground: POP.pink, a: POP.yellow, b: POP.green, c: POP.white },
  { ground: POP.blue, a: POP.orange, b: POP.yellow, c: POP.pink },
  { ground: POP.green, a: POP.pink, b: POP.violet, c: POP.yellow },
  { ground: POP.red, a: POP.sky, b: POP.yellow, c: POP.white },
  { ground: POP.violet, a: POP.yellow, b: POP.orange, c: POP.sky },
  { ground: POP.orange, a: POP.blue, b: POP.pink, c: POP.white },
  { ground: POP.teal, a: POP.red, b: POP.yellow, c: POP.pink },
  { ground: POP.sky, a: POP.red, b: POP.violet, c: POP.yellow },
];
export const hexRgb = hex => {
  const h = String(hex).replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) || 0);
};
/** Mix two hex colours (k = 0 → a). */
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('')}`;
}

// ---------------------------------------------------------------- geometry

export function poly(pts, closed = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
/** A smooth path through points: quadratic curves from midpoint to midpoint (corners rounded). */
export function curve(pts, closed = true) {
  const n = pts.length;
  if (n < 3) return poly(pts, closed);
  const p = new Path2D();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const s = mid(pts[n - 1], pts[0]);
    p.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const q = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
    p.closePath();
  } else {
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) { const q = mid(pts[i], pts[i + 1]); p.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
    p.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
  return p;
}
export function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; }
export function ellipse(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); return p; }
export function rectPath(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
export function roundRect(x, y, w, h, r) { const p = new Path2D(); p.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); return p; }
/** Points of a star with n points round (x, y), first point up. */
export function starPts(x, y, r0, r1, n = 5, rot = 0) {
  const out = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r0 : r1;
    out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return out;
}
/** Points of a jagged burst: n spikes between r0 and r1, each a little different (seeded). */
export function jagPts(x, y, r0, r1, n = 14, seed = 'b', rot = 0, sx = 1, sy = 1) {
  const out = [];
  for (let i = 0; i < n * 2; i++) {
    const spike = i % 2 === 0;
    const a = rot - Math.PI / 2 + ((i + (hash(seed, 'a', i) - 0.5) * 0.5) * Math.PI) / n;
    const r = spike ? r1 * (0.8 + hash(seed, 'r', i) * 0.32) : r0 * (0.9 + hash(seed, 'q', i) * 0.16);
    out.push([x + Math.cos(a) * r * sx, y + Math.sin(a) * r * sy]);
  }
  return out;
}
/** Moves, turns and scales points: `dx, dy` after turning by `a` and scaling by `sx, sy`. */
export function place(pts, { dx = 0, dy = 0, a = 0, s = 1, sx = s, sy = s } = {}) {
  const c = Math.cos(a), si = Math.sin(a);
  return pts.map(([x, y]) => [dx + (x * sx) * c - (y * sy) * si, dy + (x * sx) * si + (y * sy) * c]);
}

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
export function setText(ctx, text, { x = 0, y = 0, size, min = size * 0.6, width = 1e9, lines = 3, weight = 700, align = 'left', track = 0.01, caps = false, gap = 1.16, family = '"Comic Neue", sans-serif' } = {}) {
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
/** Moves set text so its block is centred on (x, y) (or its top at y with `top`). */
export function centre(T, x, y, { top = false } = {}) {
  const dy = (top ? y : y - T.height / 2) - T.y;
  const dx = x - T.x;
  T.lines.forEach(l => { l.y += dy; l.x += dx; });
  T.y += dy; T.x += dx;
  return T;
}

/** Draws set text word by word; fill(word) gives each word's colour, stroke(word) its outline (null: none). */
export function drawText(ctx, T, { fill = () => '#000', stroke = null, lineWidth = 0, dx = 0, dy = 0, upto = Infinity } = {}) {
  ctx.save();
  ctx.font = `${T.weight} ${T.size}px ${T.family}`;
  ctx.letterSpacing = `${T.track * T.size}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  let k = 0;
  for (const l of T.lines) {
    let x = l.x + dx;
    for (const w of l.words) {
      if (k++ >= upto) { ctx.restore(); return; }
      const ww = ctx.measureText(full(w)).width, wl = ctx.measureText(w.w).width;
      const base = l.y + T.cap + dy;
      const sc = stroke && stroke(w);
      if (sc) { ctx.lineWidth = lineWidth; ctx.strokeStyle = sc; ctx.strokeText(full(w), x, base); }
      const f = fill && fill(w);
      if (f) { ctx.fillStyle = f; ctx.fillText(w.w, x, base); }
      const g = w.tail && fill && fill({ ...w, em: false });
      if (g) { ctx.fillStyle = g; ctx.fillText(w.tail, x + wl, base); }
      x += ww + T.space;
    }
  }
  ctx.restore();
}
const countWords = T => T.lines.reduce((n, l) => n + l.words.length, 0);

/** Lays a transparent HTML element with the words over where the kit wrote them (for Studio). */
export function proxy(el, S, T) {
  const shown = T.lines.map(l => l.words.map(full).join(' ')).join('\n');
  if (el.dataset.text !== shown) { el.textContent = shown; el.dataset.text = shown; }
  const z = S.cam.z;
  const [sx, sy] = S.toScreen(Math.min(...T.lines.map(l => l.x)), T.y + T.cap - T.asc);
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

// ---------------------------------------------------------------- textures

const textures = new Map();
const texture = (key, n, draw) => {
  if (!textures.has(key)) {
    const c = document.createElement('canvas'); c.width = n; c.height = n;
    draw(c.getContext('2d'), n);
    textures.set(key, c);
  }
  return textures.get(key);
};
/** The canvas the picture is painted on: a faint weave and a few specks, for multiplying over. */
const weave = () => texture('weave', 384, (g, n) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < n; i += 3) {
    g.fillStyle = `rgba(90,80,60,${0.025 + hash('wv', i) * 0.03})`; g.fillRect(0, i, n, 1);
    g.fillStyle = `rgba(90,80,60,${0.02 + hash('wh', i) * 0.03})`; g.fillRect(i, 0, 1, n);
  }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(60,50,40,${0.05 + hash('sa', i) * 0.08})`;
    g.fillRect(hash('sx', i) * n, hash('sy', i) * n, 1 + hash('sw', i) * 1.5, 1 + hash('sh', i) * 1.5);
  }
});
/** A screen of staggered Ben-Day dots. The impression spreads slightly along the feed. */
const DT = 144, DOT_CELLS = 4;
const dotTile = (color, ground, r) => texture(`dot:${color}:${ground}:${r}`, DT, (g, n) => {
  if (ground) { g.fillStyle = ground; g.fillRect(0, 0, n, n); }
  g.fillStyle = color;
  const cells = DOT_CELLS, pitch = n / cells, rr = r * pitch / Math.SQRT2;
  for (let i = 0; i <= cells * 2; i++) {
    for (let j = i % 2; j <= cells * 2; j += 2) {
      // Wrap the pressure field at the edge so the texture tiles cleanly.
      const k = (i % (cells * 2)) * cells * 2 + j % (cells * 2);
      const pressure = 0.93 + hash('roll', k) * 0.15;
      const x = j * pitch / 2, y = i * pitch / 2;
      g.beginPath(); g.ellipse(x, y, rr * pressure, rr * pressure * 0.96, 0.15, 0, TAU); g.fill();
    }
  }
});

// ---------------------------------------------------------------- the sheet

/**
 * The painting. `sheet(canvas, {width, height, seed})` → S with:
 *   S.F {wide, tall, square}, S.fw × S.fh the frame in world units (1920 × 1080, 1080 × 1920,
 *   1080 × 1080), S.c the 2D context in world units after `begin`.
 *   begin(camera)             clear to the canvas and set the camera {x, y, z}
 *   fill(path, colour)        a flat area
 *   ink(path, w)              the black brush line over it (w in world units)
 *   shape(path, colour, o)    fill + dots + ink in one: {w, dots: {colour, step, r}}
 *   dots(path, o)             Ben-Day dots over a path: {color, ground, step, r}
 *   dotRamp(box, path, o)     dots that grow along a direction, for skies and shading
 *   rays(x, y, o)             a ground of stripes from one point
 *   speed(x, y, o)            action lines rushing in towards a point
 *   burst(x, y, r0, r1, o)    an explosion shape; returns its path
 *   balloon(x, y, rx, ry, o)  a speech, shout or thought balloon with its tail
 *   box(x0, y0, x1, y1, o)    a caption box with a hard shadow
 *   write(T, o)               comic lettering: outline, fill, extruded block, shadow
 *   clip(path, fn), group({x, y, a, s}, fn), end(time, o)
 */
export function sheet(canvas, { width: W, height: Hh, seed = 'pop' } = {}) {
  canvas.width = W; canvas.height = Hh;
  const c = canvas.getContext('2d');
  const aspect = W / Hh;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8 };
  F.square = !F.wide && !F.tall;
  const z0 = Math.min(W, Hh) / 1080;
  const S = { W, H: Hh, fw: W / z0, fh: Hh / z0, F, c, seed, z0, cam: { x: 0, y: 0, z: z0 } };

  S.toScreen = (x, y) => [W / 2 + (x - S.cam.x) * S.cam.z, Hh / 2 + (y - S.cam.y) * S.cam.z];
  S.toWorld = (sx, sy) => [S.cam.x + (sx - W / 2) / S.cam.z, S.cam.y + (sy - Hh / 2) / S.cam.z];
  S.view = () => { const [x0, y0] = S.toWorld(0, 0), [x1, y1] = S.toWorld(W, Hh); return { x0, y0, x1, y1 }; };
  S.begin = (cam = {}, ground = POP.paper) => {
    S.cam = { x: cam.x || 0, y: cam.y || 0, z: z0 * (cam.z || 1) };
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
    c.fillStyle = ground; c.fillRect(0, 0, W, Hh);
    c.setTransform(S.cam.z, 0, 0, S.cam.z, W / 2 - S.cam.x * S.cam.z, Hh / 2 - S.cam.y * S.cam.z);
    c.lineJoin = 'round'; c.lineCap = 'round';
  };
  S.clip = (path, fn) => { c.save(); c.clip(path); try { fn(); } finally { c.restore(); } };
  S.group = (m, fn) => {
    c.save(); c.translate(m.x || 0, m.y || 0); if (m.a) c.rotate(m.a);
    if (m.s !== undefined || m.sx !== undefined) c.scale(m.sx ?? m.s ?? 1, m.sy ?? m.s ?? 1);
    if (m.alpha !== undefined) c.globalAlpha *= m.alpha;
    try { fn(); } finally { c.restore(); }
  };

  S.fill = (path, color) => { c.fillStyle = color; c.fill(path); };
  /** The black line: round joins, a little heavier than it looks on screen. */
  S.ink = (path, w = 9, color = POP.ink) => { if (!(w > 0)) return; c.lineWidth = w; c.strokeStyle = color; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(path); };
  S.dots = (path, { color = POP.red, ground = null, step = 22, r = 0.34, ox = 0, oy = 0 } = {}) => {
    const p = c.createPattern(dotTile(color, ground, r), 'repeat');
    p.setTransform(new DOMMatrix().translate(ox, oy).scale((step * Math.SQRT2 * DOT_CELLS) / DT));
    c.fillStyle = p; c.fill(path);
  };
  S.shape = (path, color, { w = 9, dots = null, line = POP.ink } = {}) => {
    if (color) S.fill(path, color);
    if (dots) {
      S.dots(path, dots);
      // The solid plate traps the colour plate against the inner keyline.
      if (w >= 6) {
        c.save(); c.clip(path); c.globalAlpha *= 0.18;
        S.ink(path, w * 1.8, line); c.restore();
      }
    }
    if (w > 0) S.ink(path, w, line);
  };
  /**
   * Dots in a box that grow from `r0` to `r1` (fractions of the step) between the points `from`
   * and `to`: a sky that deepens, a shadow under a shape. Clipped to `path` if given.
   */
  S.dotRamp = ([x0, y0, x1, y1], { path = null, color = POP.sky, step = 26, r0 = 0.06, r1 = 0.48, from = [0, y0], to = [0, y1], ease = t => t } = {}) => {
    const dx = to[0] - from[0], dy = to[1] - from[1], dd = dx * dx + dy * dy || 1;
    const h = step * Math.SQRT2;
    c.save(); if (path) c.clip(path);
    c.fillStyle = color;
    c.beginPath();
    let row = 0;
    for (let y = Math.floor(y0 / (h / 2)) * (h / 2); y <= y1 + h; y += h / 2, row++) {
      const off = (Math.round(y / (h / 2)) % 2) ? h / 2 : 0;
      for (let x = Math.floor(x0 / h) * h + off; x <= x1 + h; x += h) {
        const k = clamp(((x - from[0]) * dx + (y - from[1]) * dy) / dd);
        const r = lerp(r0, r1, ease(k)) * step;
        if (r < 0.4) continue;
        c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
      }
    }
    c.fill();
    c.restore();
  };
  /** A ground of stripes radiating from (x, y): `n` wedges of `a` on `b`. */
  S.rays = (x, y, { n = 24, r = 4000, a = POP.yellow, b = POP.red, rot = 0, open = 1 } = {}) => {
    c.fillStyle = b; c.fill(circle(x, y, r));
    const p = new Path2D();
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i / n) * TAU, a1 = a0 + (TAU / n) * 0.5 * clamp(open);
      p.moveTo(x, y); p.arc(x, y, r, a0, a1); p.closePath();
    }
    c.fillStyle = a; c.fill(p);
  };
  /** Action lines rushing in towards (x, y): tapered black wedges between r0 and r1. */
  S.speed = (x, y, { n = 64, r0 = 380, r1 = 2400, w = 16, seed = 'sp', color = POP.ink, shown = 1, sx = 1, sy = 1 } = {}) => {
    const p = new Path2D();
    for (let i = 0; i < n; i++) {
      if (hash(seed, 'k', i) > shown) continue;
      const a = (i / n) * TAU + (hash(seed, 'a', i) - 0.5) * (TAU / n) * 0.8;
      const ri = r0 * (1 + hash(seed, 'r', i) * 0.6), wo = w * (0.4 + hash(seed, 'w', i) * 1.2);
      const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
      p.moveTo(x + ca * ri * sx, y + sa * ri * sy);
      p.lineTo(x + (ca * r1 + px * wo) * sx, y + (sa * r1 + py * wo) * sy);
      p.lineTo(x + (ca * r1 - px * wo) * sx, y + (sa * r1 - py * wo) * sy);
      p.closePath();
    }
    c.fillStyle = color; c.fill(p);
  };
  /** An explosion: a jagged star of `n` spikes. Returns its path. */
  S.burst = (x, y, r0, r1, { n = 14, seed = 'b', fill = POP.yellow, w = 10, rot = 0, dots = null, sx = 1, sy = 1 } = {}) => {
    const path = poly(jagPts(x, y, r0, r1, n, seed, rot, sx, sy));
    S.shape(path, fill, { w, dots });
    return path;
  };
  /**
   * A balloon round (x, y) with radii rx × ry and its tail ending at `tail` [x, y]: `kind` is
   * 'speech' (a smooth oval), 'shout' (jagged) or 'thought' (a cloud with bubbles). Returns its path.
   */
  S.balloon = (x, y, rx, ry, { tail = null, fill = POP.white, w = 9, kind = 'speech', seed = 'bl', spread = 0.17 } = {}) => {
    const N = kind === 'shout' ? 44 : 96, pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      let r = 1;
      if (kind === 'shout') r = i % 2 ? 0.93 : 1.1 + hash(seed, i) * 0.08;
      if (kind === 'thought') r = 1 + 0.07 * Math.abs(Math.sin(a * 6));
      pts.push({ a, p: [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r] });
    }
    let outline = pts.map(q => q.p);
    const ta = tail ? Math.atan2((tail[1] - y) / ry, (tail[0] - x) / rx) : 0;
    if (tail && kind !== 'thought') {
      // leave a gap in the outline where the tail leaves it, and close the gap through the tip
      const far = q => Math.abs(((q.a - ta + Math.PI * 3) % TAU) - Math.PI) > spread;
      const keep = pts.map(far);
      let start = 0;
      for (let i = 0; i < N; i++) if (!keep[i] && keep[(i - 1 + N) % N]) { start = i; break; }
      outline = [];
      for (let k = 0; k < N; k++) { const i = (start + k) % N; if (keep[i]) outline.push(pts[i].p); }
      outline.push(tail);
    }
    const path = poly(outline);
    S.shape(path, fill, { w });
    if (tail && kind === 'thought') {
      for (let k = 0; k < 3; k++) {
        const f = 0.25 + k * 0.3, bx = lerp(x + Math.cos(ta) * rx, tail[0], f), by = lerp(y + Math.sin(ta) * ry, tail[1], f);
        S.shape(ellipse(bx, by, 26 - k * 7, 20 - k * 5), fill, { w: w * 0.8 });
      }
    }
    return path;
  };
  /** A caption box: a flat rectangle with a black line and a hard black shadow down-right. */
  S.box = (x0, y0, x1, y1, { fill = POP.yellow, w = 8, shadow = 14, dots = null } = {}) => {
    const p = rectPath(x0, y0, x1 - x0, y1 - y0);
    if (shadow) S.fill(rectPath(x0 + shadow, y0 + shadow, x1 - x0, y1 - y0), POP.ink);
    S.shape(p, fill, { w, dots });
    return p;
  };
  /**
   * Comic lettering. `fill` the letters, `em` the marked word, `outline` a black line round each
   * letter (`ow` wide), `extrude` {dx, dy, n, color} a solid block behind it, `shadow` [dx, dy] a
   * flat black copy; `upto` how many words are lettered yet.
   */
  S.write = (T, { fill = POP.ink, em = POP.red, outline = null, ow = 10, extrude = null, shadow = null, upto = Infinity } = {}) => {
    const col = w => (w.em ? em : fill);
    if (shadow) drawText(c, T, { fill: () => POP.ink, stroke: outline ? () => POP.ink : null, lineWidth: ow, dx: shadow[0], dy: shadow[1], upto });
    if (extrude) {
      const { dx = 10, dy = 10, n = 8, color = POP.red } = extrude;
      for (let i = n; i >= 1; i--) drawText(c, T, { fill: () => color, stroke: () => POP.ink, lineWidth: ow, dx: (dx * i) / n, dy: (dy * i) / n, upto });
      for (let i = n; i >= 1; i--) drawText(c, T, { fill: () => color, dx: (dx * i) / n, dy: (dy * i) / n, upto });
    }
    drawText(c, T, { fill: col, stroke: outline ? () => outline : null, lineWidth: ow, upto });
    if (outline) drawText(c, T, { fill: col, upto });
  };
  S.words = T => countWords(T);
  /**
   * Views of the sheet for printing a picture in separations, the way a screen print is pulled:
   * `S.colours` draws only the flat colours (no black, no line), `S.key` only the black (lines,
   * black areas, black dots and the white shine). Pass one to `thing()` instead of S.
   */
  const isInk = col => String(col).toLowerCase() === String(POP.ink).toLowerCase();
  S.colours = { ...S,
    ink: () => {},
    fill: (path, col) => { if (!isInk(col)) S.fill(path, col); },
    dots: (path, o = {}) => { if (!isInk(o.color ?? POP.red)) S.dots(path, o); },
    shape: (path, col, o = {}) => { if (col && !isInk(col)) S.fill(path, col); if (o.dots && !isInk(o.dots.color)) S.dots(path, o.dots); },
  };
  S.key = { ...S,
    fill: (path, col) => { if (isInk(col)) S.fill(path, col); },
    dots: (path, o = {}) => { if (isInk(o.color ?? POP.red)) S.dots(path, o); },
    shape: (path, col, o = {}) => { if (col && isInk(col)) S.fill(path, col); if (o.dots && isInk(o.dots.color)) S.dots(path, o.dots); S.ink(path, o.w ?? 9, o.line ?? POP.ink); },
  };
  /** Finish the frame: the canvas weave over everything, and the fade (to the canvas, or to `to`). */
  S.end = (time, { fade = 0, to = POP.paper, weave: wv = 1 } = {}) => {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (wv > 0) {
      const p = c.createPattern(weave(), 'repeat');
      p.setTransform(new DOMMatrix().scale(Math.max(1, z0 * 1.4)));
      c.globalCompositeOperation = 'multiply'; c.globalAlpha = wv; c.fillStyle = p; c.fillRect(0, 0, W, Hh);
    }
    if (fade > 0) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = clamp(fade); c.fillStyle = to; c.fillRect(0, 0, W, Hh); }
    c.restore();
  };
  return S;
}
