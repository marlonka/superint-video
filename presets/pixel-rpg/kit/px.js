/**
 * pixel-rpg screen: the medium in code. A frame is a small picture of 384 × 216 pixels (216 ×
 * 384 at 9:16, 216 × 216 at 1:1), drawn in a fixed palette and blown up five times with hard
 * edges, the way a 16-bit console's picture fills a television.
 *
 * Everything lands on whole pixels: rectangles, spans, sprites from strings of palette keys,
 * text from a pixel font drawn at its design size and cut to hard edges, windows, bars and the
 * cursor. Shading is ordered dither (a 4 × 4 Bayer matrix as canvas patterns, so the dots stay
 * fixed to the screen), never a smooth gradient. Things move by whole pixels; sprite frames
 * change on a step. Every function is a pure function of its arguments and `time`.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- palette

/**
 * The palette: 45 colours, nothing else on screen. Ramps run dark to light within a hue, so a
 * shape takes three or four neighbours from one ramp and the outline `ink`.
 */
export const PAL = {
  ink: '#18121f', coal: '#2a2235', slate: '#3d3a52', stone: '#5f6078', pebble: '#8d8fa6', mist: '#c2c6d6', snow: '#f4f2ea', white: '#ffffff',
  umber: '#3b2420', bark: '#5e3a2a', wood: '#8a5a36', oak: '#b98049', straw: '#e0b66a', sand: '#ecd59a', cream: '#fbefc9',
  skinD: '#b86b4b', skin: '#e6a07a', skinL: '#f8cfa6',
  wine: '#6b1f35', red: '#b8323f', coral: '#e8625a', rose: '#f29a8f',
  rust: '#a8481f', orange: '#e8802f', amber: '#f6b23e', gold: '#ffd75e', lemon: '#fff2a0',
  pine: '#14382f', forest: '#1f5a3a', leaf: '#2f8a41', grass: '#5cb84a', lime: '#a5dc5a', mint: '#d5f29a',
  abyss: '#10213f', navy: '#1a3a6e', sea: '#23629e', sky: '#3c96d6', ice: '#7fd0f0', foam: '#d3f4ff',
  teal: '#1b6e72', aqua: '#33b3a6', spring: '#7ee6c8',
  grape: '#3c2552', violet: '#6a3d8a', lilac: '#a275c4',
};

// ---------------------------------------------------------------- time

/** Stepped time: what is animated frame by frame changes `fps` times a second (12 by default). */
export const step = (time, fps = 12) => Math.floor(time * fps + 1e-6);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** 0 → 1 between `at` and `at + dur`, linear. */
export const prog = (time, at, dur) => clamp((time - at) / Math.max(1e-6, dur));
export const ease = {
  out: k => 1 - (1 - k) ** 3,
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  back: k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
};
/** A blink: on for `duty` of every period of 1/`rate` s, from `from` on. */
export const blinkOn = (time, { rate = 2, duty = 0.6, from = 0 } = {}) => time >= from && ((time - from) * rate) % 1 < duty;

// ---------------------------------------------------------------- the screen

/**
 * The screen for one scene; call once (in `once()`). `scale` is the size of a pixel on the
 * output (5: 1920 × 1080 → 384 × 216). Returns S with W, H (pixels), F (format: wide, tall,
 * square), g (the 2D context to draw in), begin() (clears to `ink`) and end() (blows the picture
 * up onto the output canvas, hard edged).
 */
export function screen(canvas, { width, height, scale = 5 } = {}) {
  canvas.width = width; canvas.height = height;
  const W = Math.round(width / scale), H = Math.round(height / scale);
  const low = document.createElement('canvas');
  low.width = W; low.height = H;
  const g = low.getContext('2d');
  const out = canvas.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  return {
    W, H, scale, F, g, canvas: low,
    begin(colour = PAL.ink) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.imageSmoothingEnabled = false;
      g.fillStyle = colour; g.fillRect(0, 0, W, H);
      return g;
    },
    end() {
      out.setTransform(1, 0, 0, 1, 0, 0);
      out.imageSmoothingEnabled = false;
      out.drawImage(low, 0, 0, W * scale, H * scale);
    },
    /** A pixel rectangle in output pixels, for actors. */
    box(x, y, w, h) { return { x: x * scale, y: y * scale, w: w * scale, h: h * scale }; },
  };
}

/** An offscreen pixel canvas of w × h with its context. */
export function layer(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g, w: c.width, h: c.height };
}

// ---------------------------------------------------------------- pixels

export const rect = (g, x, y, w, h, c) => { if (w <= 0 || h <= 0) return; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export const dot = (g, x, y, c) => rect(g, x, y, 1, 1, c);

/** A line of pixels (Bresenham). */
export function line(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  g.fillStyle = c;
  for (let i = 0; i < 2000; i++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

/** A filled ellipse of pixels centred on (cx, cy) with radii rx, ry (a disc when ry is left out). */
export function oval(g, cx, cy, rx, ry = rx, c) {
  if (typeof ry === 'string') { c = ry; ry = rx; }
  g.fillStyle = c;
  const R = Math.max(0, Math.round(ry));
  for (let dy = -R; dy <= R; dy++) {
    const k = R ? dy / (ry + 0.5) : 0;
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - k * k)) + 0.5);
    g.fillRect(Math.round(cx) - dx, Math.round(cy) + dy, 2 * dx + 1, 1);
  }
}

/** Fills columns x0..x1 from top(x) down to bottom(x) (a skyline, a hill, a mountain range). */
export function spans(g, x0, x1, top, bottom, c) {
  g.fillStyle = c;
  for (let x = Math.floor(x0); x <= x1; x++) {
    const t = Math.round(top(x)), b = Math.round(typeof bottom === 'function' ? bottom(x) : bottom);
    if (b > t) g.fillRect(x, t, 1, b - t);
  }
}

/** A filled polygon [[x, y]…], scanline by scanline on pixel centres. */
export function poly(g, pts, c) {
  const ys = pts.map(p => p[1]);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  g.fillStyle = c;
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]), b = Math.round(xs[i + 1]);
      if (b > a) g.fillRect(a, y, b - a, 1);
    }
  }
}

// ---------------------------------------------------------------- dither

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** The Bayer threshold (0..15) of a screen pixel. */
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const PATS = new Map();
/**
 * A fill style that mixes colour `b` into `a` at `level` sixteenths with ordered dither. The
 * pattern is anchored to the screen, so neighbouring areas dither in step.
 */
export function mix(g, a, b, level) {
  const L = Math.max(0, Math.min(16, Math.round(level)));
  if (L === 0) return a;
  if (L === 16) return b;
  const key = `${a}${b}${L}`;
  let p = PATS.get(key);
  if (!p) {
    const t = layer(4, 4);
    for (let i = 0; i < 16; i++) { t.g.fillStyle = BAYER[i] < L ? b : a; t.g.fillRect(i % 4, i >> 2, 1, 1); }
    p = g.createPattern(t.c, 'repeat');
    PATS.set(key, p);
  }
  return p;
}
/** A rectangle in a dithered mix (k 0..1 of b into a). */
export function drect(g, x, y, w, h, a, b, k) {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = mix(g, a, b, k * 16);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/**
 * A vertical gradient in palette bands: `stops` are colours from top to bottom. Each band is
 * solid in its middle and dithers into the next through 25, 50 and 75 % (`soft` px of each).
 */
export function bands(g, x, y, w, h, stops, { soft = 0.5 } = {}) {
  const n = stops.length - 1;
  for (let r = 0; r < h; r++) {
    const t = (r / Math.max(1, h - 1)) * n;
    const i = Math.min(n - 1, Math.floor(t)), f = t - i;
    // inside a band: solid until its last `soft` part, then 4 dither steps into the next
    const k = f < 1 - soft ? 0 : (f - (1 - soft)) / soft;
    const L = Math.min(16, Math.floor(k * 5) * 4);
    g.fillStyle = mix(g, stops[i], stops[i + 1], L);
    g.fillRect(x, y + r, w, 1);
  }
}

// ---------------------------------------------------------------- bitmaps

const BMPS = new WeakMap();
/**
 * A bitmap from rows of characters, each a key into `keys` (a palette colour, or null / absent
 * for transparent; '.' and ' ' are always transparent). Cached by the rows and keys objects.
 */
export function bitmap(rows, keys) {
  let byKeys = BMPS.get(rows);
  if (!byKeys) { byKeys = new WeakMap(); BMPS.set(rows, byKeys); }
  let b = byKeys.get(keys);
  if (b) return b;
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  b = layer(w, h);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const k = row[x];
      if (k === '.' || k === ' ') continue;
      const c = keys[k];
      if (!c) continue;
      b.g.fillStyle = c; b.g.fillRect(x, y, 1, 1);
    }
  });
  byKeys.set(keys, b);
  return b;
}
/** Draws a bitmap (or layer) with its top-left at (x, y), mirrored with `flip`. */
export function blit(g, b, x, y, { flip = false, alpha = 1 } = {}) {
  if (!b) return;
  x = Math.round(x); y = Math.round(y);
  if (alpha <= 0) return;
  const a0 = g.globalAlpha;
  if (alpha < 1) g.globalAlpha = a0 * alpha;
  if (flip) { g.save(); g.translate(x + b.w, y); g.scale(-1, 1); g.drawImage(b.c, 0, 0); g.restore(); }
  else g.drawImage(b.c, x, y);
  if (alpha < 1) g.globalAlpha = a0;
}
/** A copy of a bitmap with a 1-pixel outline around its shape (for things lying on a busy ground). */
export function outlined(b, colour = PAL.ink) {
  const o = layer(b.w + 2, b.h + 2);
  const t = layer(b.w, b.h);
  t.g.drawImage(b.c, 0, 0);
  t.g.globalCompositeOperation = 'source-in'; t.g.fillStyle = colour; t.g.fillRect(0, 0, b.w, b.h);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) o.g.drawImage(t.c, dx, dy);
  o.g.drawImage(b.c, 1, 1);
  return o;
}
/** A bitmap recoloured: every pixel of colour `from` becomes `to` (pairs in `swaps`). */
export function recolour(b, swaps) {
  const o = layer(b.w, b.h);
  o.g.drawImage(b.c, 0, 0);
  const d = o.g.getImageData(0, 0, o.w, o.h), p = d.data;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const pairs = Object.entries(swaps).map(([a, z]) => [hex(a), hex(z)]);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    for (const [a, z] of pairs) if (p[i] === a[0] && p[i + 1] === a[1] && p[i + 2] === a[2]) { p[i] = z[0]; p[i + 1] = z[1]; p[i + 2] = z[2]; break; }
  }
  o.g.putImageData(d, 0, 0);
  return o;
}

// ---------------------------------------------------------------- type

/**
 * The pixel font: Jersey 10, drawn only at its design size (one design pixel = one screen
 * pixel; capitals 10 px, lower case 8 px), every pixel cut to full ink or none. `LINE` is the
 * line pitch for running text. Big type is the same letters blown up by whole numbers (`logo`).
 * When the user gives the film another font, that font is drawn instead, sized so its capitals
 * are 10 px tall and cut to hard pixels the same way, the way a console shows a converted font.
 */
export const FONT = { family: "'Jersey 10'", size: 56 / 3, asc: 15, desc: 5, cap: 10, x: 8 };
export const LINE = 14;
let FACE = null;
function face() {
  const family = fontFamily(`${FONT.family}, monospace`);
  if (FACE && FACE.family === family) return FACE;
  let size = FONT.size;
  if (!family.startsWith(FONT.family)) {
    const t = layer(4, 4).g;
    t.font = `100px ${family}`;
    const cap = t.measureText('H').actualBoundingBoxAscent || 70;
    size = Math.round((FONT.cap / cap) * 100 * 4) / 4;
  }
  FACE = { family, size, css: `${size}px ${family}` };
  return FACE;
}
const fontCss = () => face().css;
let MEAS = null;
/** Advance width of a string in pixels. */
export function measure(str) {
  if (!MEAS) MEAS = layer(4, 4).g;
  MEAS.font = fontCss();
  return Math.round(MEAS.measureText(String(str)).width);
}
const MASKS = new Map();
/** The string as a hard-edged white mask: {c, g, w, h}, with the baseline at FONT.asc. */
function mask(str) {
  const key = `${fontCss()}\u0000${str}`;
  let m = MASKS.get(key);
  if (m) return m;
  const w = measure(str) + 2, h = FONT.asc + FONT.desc + 1;
  m = layer(w, h);
  m.g.font = fontCss(); m.g.textBaseline = 'alphabetic'; m.g.fillStyle = '#fff';
  m.g.fillText(str, 0, FONT.asc);
  const d = m.g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 3; i < p.length; i += 4) { const on = p[i] >= 110; p[i] = on ? 255 : 0; p[i - 1] = p[i - 2] = p[i - 3] = 255; }
  m.g.putImageData(d, 0, 0);
  MASKS.set(key, m);
  return m;
}
const INKED = new Map();
function inked(str, colour) {
  const key = `${colour}\u0000${fontCss()}\u0000${str}`;
  let t = INKED.get(key);
  if (t) return t;
  const m = mask(str);
  t = layer(m.w, m.h);
  t.g.drawImage(m.c, 0, 0);
  t.g.globalCompositeOperation = 'source-in'; t.g.fillStyle = colour; t.g.fillRect(0, 0, m.w, m.h);
  INKED.set(key, t);
  return t;
}
/**
 * Text with its baseline at y, from x: `colour`, a drop `shadow` colour one pixel down and
 * right (null for none), or an `outline` colour all round. `n` shows only the first n
 * characters (typing). Returns the advance width.
 */
export function text(g, str, x, y, { colour = PAL.snow, shadow = PAL.ink, outline = null, n = Infinity } = {}) {
  let s = String(str);
  if (n < s.length) s = s.slice(0, Math.max(0, Math.floor(n)));
  if (!s) return 0;
  x = Math.round(x); y = Math.round(y) - FONT.asc;
  if (outline) { const o = inked(s, outline); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) g.drawImage(o.c, x + dx, y + dy); }
  else if (shadow) g.drawImage(inked(s, shadow).c, x + 1, y + 1);
  g.drawImage(inked(s, colour).c, x, y);
  return measure(s);
}
/**
 * Marked text: `*word*` runs in `em` colour. Draws runs one after another from x on baseline y,
 * `n` characters at most (marks not counted). Returns the width.
 */
export function rich(g, str, x, y, { colour = PAL.snow, em = PAL.gold, shadow = PAL.ink, n = Infinity } = {}) {
  let cx = x, left = n;
  for (const r of runs(str)) {
    if (left <= 0) break;
    const s = r.t.slice(0, Math.max(0, Math.min(r.t.length, left)));
    text(g, s, cx, y, { colour: r.em ? em : colour, shadow });
    cx += measure(r.t);
    left -= r.t.length;
  }
  return cx - x;
}
/** Splits `*marked*` text into runs [{t, em}]. */
export function runs(str) {
  const out = [];
  String(str).split('*').forEach((t, i) => { if (t) out.push({ t, em: i % 2 === 1 }); });
  return out;
}
/** The text without its marks. */
export const plain = str => String(str).replace(/\*/g, '');
/**
 * Word-wraps marked text to `width` pixels. Returns lines of marked text (marks re-opened per
 * line). A last line of one short word takes the word before it when the line count stays.
 */
export function wrap(str, width) {
  const words = [];
  let em = false;
  for (const raw of String(str).split(/\s+/).filter(Boolean)) {
    const opens = (raw.match(/\*/g) || []).length;
    words.push({ w: raw.replace(/\*/g, ''), em, raw });
    if (opens % 2) em = !em;
  }
  const lines = [];
  let cur = [];
  const widthOf = ws => measure(ws.map(w => w.w).join(' '));
  for (const w of words) {
    if (cur.length && widthOf([...cur, w]) > width) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  if (lines.length > 1) {
    const last = lines[lines.length - 1], prev = lines[lines.length - 2];
    if (last.length === 1 && prev.length > 2 && widthOf([prev[prev.length - 1], ...last]) <= width) last.unshift(prev.pop());
  }
  // rebuild marked strings with balanced marks per line
  return lines.map(ws => {
    let s = '', open = ws[0].em;
    if (open) s += '*';
    ws.forEach((w, i) => {
      let r = w.raw;
      if (i === 0 && w.em && r.startsWith('*')) r = r.slice(1);
      s += (i ? ' ' : '') + r;
      const marks = (w.raw.match(/\*/g) || []).length;
      if (marks % 2) open = !open;
    });
    if (open) s += '*';
    return s.replace(/\*\*/g, '');
  });
}

/**
 * Big letters for titles: the font blown up `k` times, filled top to bottom with `fill` colours
 * in dithered bands, a `rim` colour around and a `shadow` below. Returns a layer (cached).
 */
const LOGOS = new Map();
export function logo(str, { k = 3, fill = [PAL.lemon, PAL.gold, PAL.amber, PAL.orange], rim = PAL.ink, shadow = PAL.wine, glint = PAL.white } = {}) {
  const key = [str, k, fill.join(), rim, shadow, fontCss()].join('|');
  let L = LOGOS.get(key);
  if (L) return L;
  const m = mask(str);
  // ink rows of the mask, for the fill bands (cap top to baseline)
  const big = layer(m.w * k, m.h * k);
  big.g.imageSmoothingEnabled = false;
  big.g.drawImage(m.c, 0, 0, m.w * k, m.h * k);
  const top = (FONT.asc - FONT.cap) * k, base = FONT.asc * k;
  const painted = layer(big.w, big.h);
  bands(painted.g, 0, top, big.w, base - top, fill, { soft: 0.6 });
  rect(painted.g, 0, 0, big.w, top, fill[0]);
  rect(painted.g, 0, base, big.w, big.h - base, fill[fill.length - 1]);
  // a light line along the top of every stroke
  painted.g.globalCompositeOperation = 'destination-in';
  painted.g.drawImage(big.c, 0, 0);
  painted.g.globalCompositeOperation = 'source-over';
  const hi = layer(big.w, big.h);
  hi.g.drawImage(big.c, 0, 0);
  hi.g.globalCompositeOperation = 'destination-out';
  hi.g.drawImage(big.c, 0, 1);
  hi.g.globalCompositeOperation = 'source-in';
  hi.g.fillStyle = glint; hi.g.fillRect(0, 0, big.w, big.h);
  const solid = c => { const t = layer(big.w, big.h); t.g.drawImage(big.c, 0, 0); t.g.globalCompositeOperation = 'source-in'; t.g.fillStyle = c; t.g.fillRect(0, 0, big.w, big.h); return t; };
  const r = solid(rim), s = solid(shadow);
  const o = Math.max(1, Math.round(k / 2));
  L = layer(big.w + 2 * o + o + 1, big.h + 2 * o + o + 1);
  for (let dy = -o; dy <= o + o; dy++) for (let dx = -o; dx <= o; dx++) if (dy > o) L.g.drawImage(s.c, o + dx, o + dy);
  for (let dy = -o; dy <= o; dy++) for (let dx = -o; dx <= o; dx++) L.g.drawImage(r.c, o + dx, o + dy);
  L.g.drawImage(painted.c, o, o);
  L.g.drawImage(hi.c, o, o);
  L.top = o + top; L.base = o + base; L.pad = o;
  LOGOS.set(key, L);
  return L;
}

// ---------------------------------------------------------------- typing

const TT = new Map();
/** When each character of `str` appears, typed from `at` at `cps`, with pauses after punctuation. */
export function typeTimes(str, { at = 0, cps = 30 } = {}) {
  const s = plain(str), key = `${s}|${at}|${cps}`;
  let t = TT.get(key);
  if (t) return t;
  t = [];
  let now = at;
  for (let i = 0; i < s.length; i++) {
    t.push(now);
    now += 1 / cps;
    if (/[.!?:;]/.test(s[i])) now += 0.18;
    else if (s[i] === ',') now += 0.09;
  }
  t.end = now;
  TT.set(key, t);
  return t;
}
/** How many characters of `str` show at `time`. */
export function typed(str, time, opts) {
  const t = typeTimes(str, opts);
  let n = 0;
  while (n < t.length && t[n] <= time) n++;
  return n;
}
export const typedEnd = (str, opts) => typeTimes(str, opts).end;

// ---------------------------------------------------------------- interface

/** Window styles: the frame's light and dark rims and the fill's bands from top to bottom. */
export const WINDOWS = {
  blue: { rim: PAL.snow, rim2: PAL.pebble, fill: [PAL.sea, PAL.navy, PAL.navy, PAL.abyss] },
  night: { rim: PAL.mist, rim2: PAL.stone, fill: [PAL.slate, PAL.coal, PAL.coal, PAL.ink] },
  paper: { rim: PAL.oak, rim2: PAL.bark, fill: [PAL.cream, PAL.cream, PAL.sand, PAL.straw], dark: true },
};
/**
 * A window: an ink outline with cut corners, a light rim and a darker rim inside it, a banded
 * fill. `open` (0..1) opens it from its middle row outwards. Returns the inner box {x, y, w, h}.
 */
export function win(g, x, y, w, h, { style = 'blue', open = 1 } = {}) {
  const S = WINDOWS[style] || WINDOWS.blue;
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (open <= 0) return { x: x + 4, y: y + 4, w: w - 8, h: h - 8 };
  const hh = open >= 1 ? h : Math.max(6, Math.round(h * ease.out(open)));
  const yy = y + Math.round((h - hh) / 2);
  rect(g, x + 2, yy, w - 4, hh, PAL.ink); rect(g, x, yy + 2, w, hh - 4, PAL.ink); rect(g, x + 1, yy + 1, w - 2, hh - 2, PAL.ink);
  rect(g, x + 2, yy + 1, w - 4, hh - 2, S.rim); rect(g, x + 1, yy + 2, w - 2, hh - 4, S.rim);
  rect(g, x + 2, yy + 2, w - 4, hh - 4, S.rim2);
  bands(g, x + 3, yy + 3, w - 6, hh - 6, S.fill, { soft: 0.6 });
  return { x: x + 6, y: yy + 5, w: w - 12, h: hh - 10 };
}
/**
 * A name plate: a tab with a word on it (who speaks, what kind of foe), its top-left at (x, y),
 * to sit on a window's top rim. Returns its box {x, y, w, h}.
 */
export function plate(g, x, y, str, { colour = PAL.gold, fill = PAL.wine, rim = PAL.red } = {}) {
  x = Math.round(x); y = Math.round(y);
  const w = measure(str) + 11, h = 16;
  rect(g, x + 1, y, w - 2, h, PAL.ink); rect(g, x, y + 1, w, h - 2, PAL.ink);
  rect(g, x + 1, y + 1, w - 2, h - 2, rim);
  rect(g, x + 2, y + 2, w - 4, h - 4, fill);
  rect(g, x + 2, y + 2, w - 4, 1, rim);
  text(g, str, x + 6, y + 13, { colour, shadow: PAL.ink });
  return { x, y, w, h };
}
/** The little arrow at the end of a page of dialogue: bobs a pixel on a step. */
export function more(g, x, y, time) {
  const b = step(time, 4) % 2;
  const shape = ['xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
  shape.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'x') { dot(g, x + i + 1, y + j + b + 1, PAL.ink); } });
  shape.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'x') dot(g, x + i, y + j + b, j === 0 ? PAL.white : PAL.gold); });
}
const HAND = [
  '..kkkk.....',
  '.kwwwwkkkk.',
  'kwwwwwwwwwk',
  'kmwwwwkkkk.',
  'kmwwwwwk...',
  'kmmwwwwk...',
  '.kmmmmk....',
  '..kkkk.....',
];
/** The pointing hand that chooses in menus; it nudges a pixel left and right on a step. */
export function hand(g, x, y, time) {
  const b = bitmap(HAND, { k: PAL.ink, w: PAL.snow, m: PAL.mist });
  blit(g, b, x - (step(time, 3) % 2), y);
}
/**
 * A stat bar: an ink frame, a dark track and a fill of k (0..1) in `colour` with a light line
 * along its top and a dark one along its bottom. Bars of 4 px and more get the rim lines.
 */
export function bar(g, x, y, w, h, k, { colour = PAL.grass, light = PAL.lime, dark = PAL.forest, track = PAL.coal, ticks = 0 } = {}) {
  rect(g, x, y, w, h, PAL.ink);
  rect(g, x + 1, y + 1, w - 2, h - 2, track);
  const f = Math.round((w - 2) * clamp(k));
  if (f > 0) {
    rect(g, x + 1, y + 1, f, h - 2, colour);
    if (h >= 4) { rect(g, x + 1, y + 1, f, 1, light); rect(g, x + 1, y + h - 2, f, 1, dark); }
  }
  // a gauge in segments: a dark notch every `ticks` px
  if (ticks > 0) for (let t = x + ticks; t < x + w - 2; t += ticks) rect(g, t, y + 1, 1, h - 2, t < x + 1 + f ? dark : PAL.ink);
}

// ---------------------------------------------------------------- Studio

/**
 * Lays an HTML element (with data-prop) over the screen where text is drawn: same font, scaled
 * to the output, transparent ink (theme.css `.words`). Studio finds and clicks it; the picture
 * is the canvas. `lines` are strings; (x, y) is the first baseline in screen pixels.
 */
export function proxy(el, S, x, y, lines, { pitch = LINE } = {}) {
  if (!el) return;
  const k = S.scale;
  el.style.left = `${x * k}px`;
  el.style.top = `${(y - FONT.asc) * k}px`;
  el.style.fontSize = `${FONT.size * k}px`;
  el.style.lineHeight = `${pitch * k}px`;
  el.textContent = lines.map(plain).join('\n');
}

// ---------------------------------------------------------------- seeded helpers

/** A seeded integer in [a, b]. */
export const irand = (seed, i, a, b) => a + Math.floor(random(seed, i) * (b - a + 1));

// ---------------------------------------------------------------- transitions

const CLEAR = 'rgba(0,0,0,0)';
/** Fades the screen toward black in four dithered steps (k 0..1). */
export function fade(S, k, colour = PAL.ink) {
  if (k <= 0) return;
  const L = Math.min(16, Math.ceil(clamp(k) * 4) * 4);
  S.g.fillStyle = mix(S.g, CLEAR, colour, L);
  S.g.fillRect(0, 0, S.W, S.H);
}
let MOS = null;
/** The console's mosaic: the screen in blocks of n × n pixels (each block takes its top-left pixel). */
export function mosaic(S, n) {
  n = Math.round(n);
  if (n <= 1) return;
  const w = Math.ceil(S.W / n), h = Math.ceil(S.H / n);
  if (!MOS || MOS.w < S.W || MOS.h < S.H) MOS = layer(S.W, S.H);
  MOS.g.imageSmoothingEnabled = false;
  MOS.g.clearRect(0, 0, MOS.w, MOS.h);
  MOS.g.drawImage(S.canvas, 0, 0, w * n, h * n, 0, 0, w, h);
  S.g.imageSmoothingEnabled = false;
  S.g.drawImage(MOS.c, 0, 0, w, h, 0, 0, w * n, h * n);
}
/**
 * The usual way in and out of a scene: the mosaic coarsens and the picture fades to black at
 * `out` (0 = holds), and resolves from blocks over the first `inDur` seconds.
 */
export function transition(S, time, { out = 0, inDur = 0.35, outDur = 0.45, fadeIn = false } = {}) {
  if (time < inDur) {
    mosaic(S, 1 + Math.round((1 - time / inDur) * 11));
    if (fadeIn) fade(S, 1 - time / inDur);
  }
  if (out > 0 && time > out) {
    const k = clamp((time - out) / outDur);
    mosaic(S, 1 + Math.round(k * 11));
    fade(S, k);
  }
}

/**
 * A line of big letters (logo) with `*marked*` runs in a second fill, its left edge at x and
 * its cap top at y. Returns its width.
 */
export function logoLine(g, str, x, y, { k = 3, fill, emFill = [PAL.ice, PAL.sky, PAL.sea, PAL.navy], rim = PAL.ink, shadow = PAL.wine } = {}) {
  let cx = x;
  for (const r of runs(str)) {
    const L = logo(r.t, { k, fill: r.em ? emFill : fill, rim, shadow });
    blit(g, L, cx - L.pad, y - L.top + (FONT.asc - FONT.cap) * 0);
    cx += measure(r.t) * k;
  }
  return cx - x;
}
/**
 * Figures in big letters, for a number that counts: every digit sits in a cell as wide as the
 * widest digit, so the figure does not shiver while it counts; separators keep their own width.
 * Left edge at x, cap top at y. Returns the width.
 */
export function figures(g, str, x, y, { k = 3, fill, rim = PAL.ink, shadow = PAL.wine } = {}) {
  const cell = digitCell(k);
  let cx = Math.round(x);
  for (const ch of String(str)) {
    const digit = ch >= '0' && ch <= '9', w = digit ? cell : measure(ch) * k;
    if (ch !== ' ') {
      const L = logo(ch, { k, fill, rim, shadow });
      blit(g, L, cx + (digit ? Math.floor((cell - measure(ch) * k) / 2) : 0) - L.pad, y - L.top);
    }
    cx += w;
  }
  return cx - x;
}
const digitCell = k => Math.max(...'0123456789'.split('').map(d => measure(d))) * k;
/** Width of `figures(str)` at k. */
export const figuresWidth = (str, k = 3) => [...String(str)].reduce((a, ch) => a + (ch >= '0' && ch <= '9' ? digitCell(k) : measure(ch) * k), 0);
/** Width of a logo line in pixels. */
export const logoWidth = (str, k) => measure(plain(str)) * k;
