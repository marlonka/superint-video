// The apps on the screens, all of our own design: warm paper-white surfaces, rounded cards with
// soft shadows, five accent colours, Geist for every word, our own little glyphs (drawn from
// circles, bars and strokes), photos as flat illustrations, and greeked lines where a real app
// would have text nobody needs to read. No real app, system or icon. Everything is drawn on a
// Canvas2D in screen pixels; `s` is one hundredth of the screen's shorter side.
import { clamp01 } from './kit.js';

export const C = {
  paper: '#fbf8f2', paper2: '#f3eee5', paper3: '#e9e2d6', ink: '#1f2328', ink2: '#5b6168', ink3: '#9aa0a6', line: '#e4ddd2',
  tomato: '#e8553d', ocean: '#2f6fdb', moss: '#3e9b6a', saffron: '#f2b035', plum: '#8a5cc7', night: '#171a20', night2: '#232831',
};
export const ACCENTS = [C.tomato, C.ocean, C.moss, C.saffron, C.plum];
export const FONT = "'Geist', system-ui, sans-serif";
export const font = (px, weight = 600, family = FONT) => `${weight} ${px}px ${family}`;

/** A number as written in a prop ("4,2", "12.500"): its value and decimals, or null. */
export function parseNumber(text) {
  const t = String(text ?? '').trim().replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(t)) return null;
  const [int, dec = ''] = t.split(',');
  const v = parseFloat(int.replace(/\./g, '') + (dec ? '.' + dec : ''));
  return Number.isFinite(v) ? { value: v, decimals: dec.length } : null;
}
/** A value written the way the prop wrote it (decimal comma, thin groups of three). */
export const formatNumber = (v, decimals = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** A seeded generator (the same screen every time). */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A prop's words with their accent marks: "the *red* word" → [{ t, accent }]. */
export function words(value) {
  const out = []; let on = false;
  for (const raw of String(value ?? '').split(/\s+/).filter(Boolean)) {
    // an accent opens at a leading * and closes at a * before trailing punctuation ("*Sekunden*,")
    let t = raw, a = on;
    if (/^[^\p{L}\p{N}]*\*/u.test(t)) { a = true; on = true; }
    if (/\*[^\p{L}\p{N}]*$/u.test(t) && (t.indexOf('*') !== t.lastIndexOf('*') || !/^[^\p{L}\p{N}]*\*/u.test(t))) on = false;
    t = t.replace(/\*/g, '');
    if (t) out.push({ t, accent: a });
  }
  return out;
}
export const plain = value => String(value ?? '').replace(/\*/g, '');

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
export function shadowed(g, blur, dy, alpha, draw) {
  g.save(); g.shadowColor = `rgba(60,40,20,${alpha})`; g.shadowBlur = blur; g.shadowOffsetY = dy; draw(); g.restore();
}

/**
 * Sets a prop's words in a box: the largest size from `size` down to `min` at which they fit in
 * `lines` lines of width `w`, the lines balanced. Returns { size, lead, lines: [{ words: [{ t,
 * accent, x, w }], w }], w, h }; positions are relative to the box's top-left.
 */
export function setText(g, value, { w, size, min = size * .45, lines = 3, weight = 700, lead = 1.08, balance = true, family = FONT, track = 0 }) {
  const W = words(value);
  const wrap = (px, width) => {
    g.font = font(px, weight, family);
    const sp = g.measureText(' ').width, out = [];
    let cur = [], x = 0;
    for (const wd of W) {
      const ww = g.measureText(wd.t).width + track * px * wd.t.length;
      if (cur.length && x + sp + ww > width) { out.push(cur); cur = []; x = 0; }
      cur.push({ ...wd, x: cur.length ? x + sp : 0, w: ww }); x = (cur.length > 1 ? x + sp : 0) + ww;
    }
    if (cur.length) out.push(cur);
    return out;
  };
  let px = size, L = wrap(px, w);
  while (px > min && (L.length > lines || L.some(l => l[l.length - 1].x + l[l.length - 1].w > w + .5))) { px *= .96; L = wrap(px, w); }
  if (balance && L.length > 1) {
    let lo = w * .4, hi = w;
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (wrap(px, m).length > L.length) lo = m; else hi = m; }
    L = wrap(px, hi);
  }
  const lines2 = L.map(l => ({ words: l, w: l.length ? l[l.length - 1].x + l[l.length - 1].w : 0 }));
  return { size: px, lead, weight, family, lines: lines2, w: Math.max(0, ...lines2.map(l => l.w)), h: px * lead * (lines2.length - 1) + px * 1.02 };
}

/**
 * Draws set text at (x, y) (its box's top-left). `upto` shows only the first words (fractional:
 * the last fades in), `accent` colours accent words, `mark` (0..1) sweeps a marker under them.
 * Returns the boxes of the words (screen px) in order.
 */
export function drawText(g, T, x, y, { color = C.ink, accent = C.tomato, mark = 0, markColor = 'rgba(242,176,53,.42)', align = 'left', upto = Infinity, width = T.w } = {}) {
  g.font = font(T.size, T.weight, T.family); g.textBaseline = 'alphabetic';
  const boxes = []; let k = 0;
  T.lines.forEach((l, j) => {
    const ox = align === 'center' ? (width - l.w) / 2 : align === 'right' ? width - l.w : 0;
    const by = y + j * T.size * T.lead + T.size * .8;
    for (const wd of l.words) {
      const bx = x + ox + wd.x, a = clamp01(upto - k);
      boxes.push({ x: bx, y: by - T.size * .8, w: wd.w, h: T.size * 1.02, accent: wd.accent, a });
      if (a > 0) {
        if (wd.accent && mark > 0) {
          g.fillStyle = markColor;
          const mw = (wd.w + T.size * .16) * clamp01(mark);
          rr(g, bx - T.size * .08, by - T.size * .42, mw, T.size * .5, T.size * .08); g.fill();
        }
        g.globalAlpha = a; g.fillStyle = wd.accent ? accent : color; g.fillText(wd.t, bx, by); g.globalAlpha = 1;
      }
      k++;
    }
  });
  return boxes;
}
/** The bounds of a run of word boxes. */
export function boundsOf(boxes) {
  if (!boxes.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
  const x1 = Math.max(...boxes.map(b => b.x + b.w)), y1 = Math.max(...boxes.map(b => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** One line of text fitted to a width (shrinks, never wraps). Returns its box. */
export function line(g, text, x, y, { size, w = Infinity, weight = 600, color = C.ink, align = 'left', family = FONT, track = 0 }) {
  let px = size; g.font = font(px, weight, family);
  const measure = () => g.measureText(text).width + track * px * Math.max(0, text.length - 1);
  while (measure() > w && px > size * .4) { px *= .95; g.font = font(px, weight, family); }
  const tw = measure(), ox = align === 'center' ? -tw / 2 : align === 'right' ? -tw : 0;
  g.fillStyle = color; g.textBaseline = 'alphabetic';
  if (track) { let cx = x + ox; for (const ch of text) { g.fillText(ch, cx, y + px * .8); cx += g.measureText(ch).width + track * px; } }
  else g.fillText(text, x + ox, y + px * .8);
  return { x: x + ox, y, w: tw, h: px * 1.02, size: px };
}

/** Greeked lines: rounded bars where an app would have text nobody needs to read. */
export function greek(g, x, y, w, n, { h = 10, gap = 1.9, color = C.line, seed = 1, last = .55 } = {}) {
  const r = rng(seed); g.fillStyle = color;
  for (let i = 0; i < n; i++) { const lw = w * (i === n - 1 ? last + r() * .2 : .78 + r() * .22); rr(g, x, y + i * h * gap, lw, h, h / 2); g.fill(); }
  return y + n * h * gap;
}

/** Our own glyphs: small pictures from circles, bars and strokes, in a rounded tile or bare. */
export function glyph(g, kind, cx, cy, r, color = C.ink, { tile = null, stroke = r * .16 } = {}) {
  g.save(); g.translate(cx, cy);
  if (tile) { g.fillStyle = tile; rr(g, -r, -r, r * 2, r * 2, r * .46); g.fill(); r *= .62; stroke *= .62; }
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = stroke; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = () => g.beginPath();
  switch (kind) {
    case 'note': P(); g.moveTo(-r * .6, -r * .45); g.lineTo(r * .6, -r * .45); g.moveTo(-r * .6, 0); g.lineTo(r * .6, 0); g.moveTo(-r * .6, r * .45); g.lineTo(r * .15, r * .45); g.stroke(); break;
    case 'photo': P(); g.arc(r * .35, -r * .35, r * .22, 0, 7); g.fill(); P(); g.moveTo(-r * .8, r * .62); g.lineTo(-r * .2, -r * .05); g.lineTo(r * .2, r * .3); g.lineTo(r * .42, r * .1); g.lineTo(r * .8, r * .62); g.closePath(); g.fill(); break;
    case 'chat': P(); g.ellipse(0, -r * .1, r * .78, r * .58, 0, 0, 7); g.stroke(); P(); g.moveTo(-r * .42, r * .38); g.lineTo(-r * .62, r * .8); g.lineTo(-r * .08, r * .46); g.stroke(); break;
    case 'pin': P(); g.arc(0, -r * .25, r * .5, Math.PI * .8, Math.PI * 2.2); g.lineTo(0, r * .8); g.closePath(); g.stroke(); P(); g.arc(0, -r * .25, r * .16, 0, 7); g.fill(); break;
    case 'chart': for (const [x, h] of [[-.5, .5], [0, 1], [.5, .72]]) { P(); g.moveTo(x * r, r * .7); g.lineTo(x * r, r * .7 - h * r * 1.3); g.stroke(); } break;
    case 'check': P(); g.arc(0, 0, r * .8, 0, 7); g.stroke(); P(); g.moveTo(-r * .38, 0); g.lineTo(-r * .08, r * .3); g.lineTo(r * .42, -r * .28); g.stroke(); break;
    case 'coin': P(); g.arc(0, 0, r * .8, 0, 7); g.stroke(); P(); g.arc(0, 0, r * .42, 0, 7); g.stroke(); break;
    case 'clock': P(); g.arc(0, 0, r * .8, 0, 7); g.stroke(); P(); g.moveTo(0, -r * .45); g.lineTo(0, 0); g.lineTo(r * .32, r * .18); g.stroke(); break;
    case 'mail': P(); g.rect(-r * .78, -r * .52, r * 1.56, r * 1.04); g.stroke(); P(); g.moveTo(-r * .78, -r * .52); g.lineTo(0, r * .1); g.lineTo(r * .78, -r * .52); g.stroke(); break;
    case 'box': P(); g.moveTo(0, -r * .8); g.lineTo(r * .72, -r * .42); g.lineTo(r * .72, r * .42); g.lineTo(0, r * .8); g.lineTo(-r * .72, r * .42); g.lineTo(-r * .72, -r * .42); g.closePath(); g.stroke(); P(); g.moveTo(-r * .72, -r * .42); g.lineTo(0, 0); g.lineTo(r * .72, -r * .42); g.moveTo(0, 0); g.lineTo(0, r * .8); g.stroke(); break;
    case 'plan': P(); g.rect(-r * .75, -r * .65, r * 1.5, r * 1.4); g.stroke(); P(); g.moveTo(-r * .75, -r * .25); g.lineTo(r * .75, -r * .25); g.stroke(); for (const [x, y] of [[-.35, .15], [.05, .15], [.4, .15], [-.35, .45], [.05, .45]]) { P(); g.arc(x * r, y * r, r * .07, 0, 7); g.fill(); } break;
    case 'spark': P(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.moveTo(Math.cos(a) * r * .25, Math.sin(a) * r * .25); g.lineTo(Math.cos(a) * r * .8, Math.sin(a) * r * .8); } g.stroke(); break;
    case 'heart': P(); g.moveTo(0, r * .7); g.bezierCurveTo(-r * 1.1, -r * .1, -r * .5, -r * .95, 0, -r * .35); g.bezierCurveTo(r * .5, -r * .95, r * 1.1, -r * .1, 0, r * .7); g.fill(); break;
    case 'plus': P(); g.moveTo(-r * .5, 0); g.lineTo(r * .5, 0); g.moveTo(0, -r * .5); g.lineTo(0, r * .5); g.stroke(); break;
    case 'dots': for (const x of [-.45, 0, .45]) { P(); g.arc(x * r, 0, r * .11, 0, 7); g.fill(); } break;
    default: P(); g.arc(0, 0, r * .6, 0, 7); g.fill();
  }
  g.restore();
}

/** A round avatar: a soft colour, a head and shoulders in a lighter tone. */
export function avatar(g, cx, cy, r, seed = 1) {
  const R = rng(seed), bg = ['#f3c5b5', '#c9dbf5', '#cfe8d6', '#f7e1a8', '#e2d3f3'][Math.floor(R() * 5)];
  const fg = ['#c8644c', '#3d6fc1', '#3f8a5f', '#c0901f', '#7a55b0'][Math.floor(R() * 5)];
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  g.fillStyle = bg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.fillStyle = fg; g.globalAlpha = .75;
  g.beginPath(); g.arc(cx, cy - r * .12, r * .36, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx, cy + r * .82, r * .7, r * .52, 0, 0, 7); g.fill();
  g.restore();
}

/** A photo as a flat illustration: sky, a sun, hills in layers, a lake or a field. */
export function scenery(g, x, y, w, h, seed = 1, { r = 0 } = {}) {
  const R = rng(seed);
  const pals = [
    ['#f9d9b8', '#f4b68c', '#e8553d', '#c9764f', '#8f5a3c', '#5d3b2b'],
    ['#cfe3f7', '#a9c9ee', '#f2b035', '#6fae8a', '#3e7f5e', '#285640'],
    ['#efe1f6', '#d6c1ee', '#ffd27a', '#9a86c9', '#6b5aa0', '#40366a'],
    ['#fde9c7', '#f6cf8f', '#ffffff', '#86b6a8', '#4f8a7b', '#2f5b52'],
  ];
  const p = pals[Math.floor(R() * pals.length)];
  g.save(); rr(g, x, y, w, h, r); g.clip();
  const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, p[0]); sky.addColorStop(.7, p[1]);
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  g.fillStyle = p[2]; g.globalAlpha = .9; g.beginPath(); g.arc(x + w * (.25 + R() * .5), y + h * (.25 + R() * .15), Math.min(w, h) * .12, 0, 7); g.fill(); g.globalAlpha = 1;
  for (let k = 0; k < 3; k++) {
    const base = y + h * (.5 + k * .14), amp = h * (.12 - k * .025), ph = R() * 6, f = 1.5 + R() * 2;
    g.fillStyle = p[3 + k]; g.beginPath(); g.moveTo(x, y + h);
    for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(x + u * w, base - Math.sin(u * f * 3.1 + ph) * amp - Math.sin(u * 9 + ph * 2) * amp * .2); }
    g.lineTo(x + w, y + h); g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * Our own map: warm land, blocks between streets, a river, a park, a few labels as greeked bars.
 * `seed` changes the town. Returns a function (u, v) → screen px for placing a pin.
 */
export function mapArt(g, x, y, w, h, seed = 3, { r = 0, river = true } = {}) {
  const R = rng(seed);
  g.save(); rr(g, x, y, w, h, r); g.clip();
  g.fillStyle = '#f1ece1'; g.fillRect(x, y, w, h);
  const s = Math.min(w, h) / 100;
  // blocks between streets, a grid turned a little
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-.18 + R() * .1);
  const cell = 15 * s, n = Math.ceil(Math.max(w, h) / cell) + 3;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const bx = i * cell, by = j * cell, q = R();
    g.fillStyle = q < .12 ? '#d7e8c9' : q < .2 ? '#ece3d1' : '#e7e0d2';
    rr(g, bx + s * 1.6, by + s * 1.6, cell - s * 3.2, cell - s * 3.2, s * 1.2); g.fill();
  }
  // main roads
  g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = s * 3.2;
  g.beginPath(); g.moveTo(-n * cell, cell * .5 - s * 0); g.lineTo(n * cell, cell * .5); g.stroke();
  g.beginPath(); g.moveTo(cell * -1.5, -n * cell); g.lineTo(cell * -1.5, n * cell); g.stroke();
  g.strokeStyle = '#f7d98c'; g.lineWidth = s * 2.2;
  g.beginPath(); g.moveTo(-n * cell, -n * cell * .6); g.quadraticCurveTo(0, cell * 2, n * cell, -n * cell * .2); g.stroke();
  g.restore();
  // a park
  g.fillStyle = '#c6e0b4';
  g.beginPath(); g.ellipse(x + w * .24, y + h * .3, w * .13, h * .11, .4, 0, 7); g.fill();
  g.fillStyle = '#b3d59f';
  for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(x + w * (.17 + R() * .14), y + h * (.24 + R() * .12), s * 1.3, 0, 7); g.fill(); }
  // the river
  if (river) {
    g.strokeStyle = '#a9cdf0'; g.lineWidth = s * 6.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s * 5, y + h * .82);
    g.bezierCurveTo(x + w * .3, y + h * .62, x + w * .55, y + h * 1.02, x + w + s * 5, y + h * .7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = s * 1.1;
    g.beginPath(); g.moveTo(x - s * 5, y + h * .82);
    g.bezierCurveTo(x + w * .3, y + h * .62, x + w * .55, y + h * 1.02, x + w + s * 5, y + h * .7); g.stroke();
  }
  // greeked labels
  g.fillStyle = 'rgba(91,97,104,.35)';
  for (let k = 0; k < 6; k++) { rr(g, x + w * (.08 + R() * .8), y + h * (.08 + R() * .84), s * (7 + R() * 9), s * 1.5, s * .75); g.fill(); }
  g.restore();
  return (u, v) => [x + u * w, y + v * h];
}

/**
 * The app frame: the paper ground, a slim top row with the app's own tab (its glyph in its colour)
 * at the left and an avatar with two round controls at the right, and optionally a side column of
 * glyphs. Returns the content rect { x, y, w, h } and the unit s.
 */
export function chrome(g, W, H, { glyph: gl = 'note', accent = C.tomato, dark = false, side = false, seed = 1, tab = true } = {}) {
  const s = Math.min(W, H) / 100;
  const bg = dark ? C.night : C.paper, fg = dark ? '#e9e4da' : C.ink;
  const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, dark ? '#1c2027' : '#fdfbf7'); grd.addColorStop(1, bg);
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const top = s * 13;
  if (tab) {
    // the tab: the glyph on its colour, a short bar (the app's name, greeked) beside
    glyph(g, gl, s * 9, top / 2 + s * .6, s * 4, '#fff', { tile: accent });
    g.fillStyle = dark ? 'rgba(233,228,218,.22)' : 'rgba(31,35,40,.12)';
    rr(g, s * 15.5, top / 2 - s * .6, s * 13, s * 2.4, s * 1.2); g.fill();
    // at the right: two round controls and an avatar
    g.fillStyle = dark ? C.night2 : C.paper2;
    for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(W - s * (19 + k * 8.5), top / 2 + s * .6, s * 3.2, 0, 7); g.fill(); }
    glyph(g, 'plus', W - s * 27.5, top / 2 + s * .6, s * 2.6, dark ? '#bfc4cc' : C.ink2, { stroke: s * .55 });
    glyph(g, 'dots', W - s * 19, top / 2 + s * .6, s * 2.6, dark ? '#bfc4cc' : C.ink2);
    avatar(g, W - s * 8.5, top / 2 + s * .6, s * 3.6, seed);
    g.fillStyle = dark ? 'rgba(255,255,255,.06)' : C.line; g.fillRect(0, top, W, Math.max(1, s * .25));
  }
  let x = 0;
  if (side) {
    const sw = s * 16;
    g.fillStyle = dark ? C.night2 : C.paper2; g.fillRect(0, top, sw, H - top);
    const kinds = ['note', 'photo', 'chat', 'plan', 'chart'];
    kinds.forEach((k, i) => {
      const cy = top + s * (9 + i * 10.5), on = i === 0;
      if (on) { g.fillStyle = dark ? 'rgba(255,255,255,.08)' : '#fff'; rr(g, s * 2.5, cy - s * 4.2, sw - s * 5, s * 8.4, s * 2.4); g.fill(); }
      glyph(g, k, sw / 2, cy, s * 3, on ? accent : (dark ? '#8b919a' : C.ink3), { stroke: s * .55 });
    });
    x = sw;
  }
  void fg;
  return { x: x + s * 6, y: top + s * 6, w: W - x - s * 12, h: H - top - s * 12, s, top, dark };
}

/** A card with a soft shadow. */
export function card(g, x, y, w, h, { r, fill = '#fff', shadow = .14, blur, dy } = {}) {
  const s = Math.min(w, h) / 20;
  shadowed(g, blur ?? s * 2.2, dy ?? s * .6, shadow, () => { g.fillStyle = fill; rr(g, x, y, w, h, r ?? s * 1.6); g.fill(); });
}

/** A check box at (cx, cy): empty, then ticked as p goes 0..1 (a pop and the stroke drawn). */
export function tick(g, cx, cy, r, p, color = C.moss, empty = C.ink3) {
  const k = clamp01(p), pop = k > 0 ? 1 + Math.sin(Math.min(1, k * 1.6) * Math.PI) * .18 : 1;
  g.save(); g.translate(cx, cy); g.scale(pop, pop);
  if (k <= 0) { g.strokeStyle = empty; g.lineWidth = r * .16; g.beginPath(); g.arc(0, 0, r * .88, 0, 7); g.stroke(); g.restore(); return; }
  g.fillStyle = color; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  const d = clamp01((k - .15) / .6);
  g.strokeStyle = '#fff'; g.lineWidth = r * .22; g.lineCap = 'round'; g.lineJoin = 'round';
  const pts = [[-r * .42, 0], [-r * .1, r * .32], [r * .46, -r * .3]], l1 = .4;
  g.beginPath(); g.moveTo(...pts[0]);
  if (d < l1) g.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * d / l1, pts[0][1] + (pts[1][1] - pts[0][1]) * d / l1);
  else { g.lineTo(...pts[1]); const e = (d - l1) / (1 - l1); g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * e, pts[1][1] + (pts[2][1] - pts[1][1]) * e); }
  g.stroke(); g.restore();
}

/** A ring gauge: the track and the arc to p (0..1), starting at the top, clockwise. */
export function ring(g, cx, cy, r, w, p, color, track = 'rgba(255,255,255,.1)') {
  g.lineCap = 'round'; g.lineWidth = w;
  g.strokeStyle = track; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  if (p <= 0) return;
  g.strokeStyle = color; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(p)); g.stroke();
}

/**
 * A token's face in the atlas at (x, y), size S: a rounded tile in a colour with a glyph, a little
 * photo, or a number. kinds: { glyph, color } | { photo: seed } | { text, color }.
 */
export function tokenFace(g, x, y, S, face) {
  g.save();
  g.fillStyle = '#ffffff'; g.fillRect(x, y, S, S);
  const pad = S * .07, r = S * .2;
  if (face.photo != null) { scenery(g, x + pad, y + pad, S - pad * 2, S - pad * 2, face.photo, { r }); }
  else {
    g.fillStyle = face.color ?? C.tomato; rr(g, x + pad, y + pad, S - pad * 2, S - pad * 2, r); g.fill();
    if (face.text) { g.fillStyle = '#fff'; g.font = font(S * .36, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(face.text, x + S / 2, y + S / 2 + S * .02); g.textAlign = 'left'; }
    else glyph(g, face.glyph ?? 'note', x + S / 2, y + S / 2, S * .3, '#fff', { stroke: S * .05 });
  }
  g.restore();
}
