/**
 * editorial-data lettering: headlines, figures and quotes in Newsreader (an editorial serif, its
 * figures all one width, so a counting number does not jitter), labels, notes, scales and
 * sources in Instrument Sans. Words are drawn into the canvas; `*word*` marks a passage, drawn
 * in the mark colour the block gives (the highlight).
 *
 * A text prop's words also stand over the picture in transparent HTML (`proxy()`), at the same
 * place and size, so Studio can find them.
 */
import { fontFamily } from '/runtime/scene.js';
import { canvas } from './kit.js';

/** The sans of labels and notes (the film's main font: a font chosen for the film replaces it). */
export const SANS = () => fontFamily("'Instrument Sans', 'Segoe UI', sans-serif");
/** The serif of headlines, figures and quotes. */
export const SERIF = "'Newsreader', Georgia, serif";
/** Vertical metrics as shares of the size, from the fonts' tables. */
export const METRICS = {
  serif: { asc: 0.735, desc: 0.265, cap: 0.67, x: 0.426 },
  sans: { asc: 0.97, desc: 0.25, cap: 0.72, x: 0.51 },
};
export const capOf = face => METRICS[face === 'serif' ? 'serif' : 'sans'].cap;

export const fontOf = (size, { face = 'sans', weight = 400, italic = false } = {}) => `${italic ? 'italic ' : ''}${weight} ${size}px ${face === 'serif' ? SERIF : SANS()}`;

/** `*word*` marks: the text as runs, plain and marked. */
export function runs(str) {
  const out = [];
  let mk = false, cur = '';
  for (const ch of String(str ?? '')) {
    if (ch === '*') { if (cur) out.push({ t: cur, mk }); cur = ''; mk = !mk; } else cur += ch;
  }
  if (cur) out.push({ t: cur, mk });
  return out;
}
export const plain = str => String(str ?? '').replace(/\*/g, '');

let MEAS = null;
function ctx() { if (!MEAS) MEAS = canvas(4, 4).getContext('2d'); return MEAS; }
function setFont(g, size, o, mk) {
  g.font = fontOf(size, { face: o.face, weight: mk && o.markWeight ? o.markWeight : o.weight, italic: mk && o.markItalic != null ? o.markItalic : o.italic });
  if ('letterSpacing' in g) g.letterSpacing = `${(o.track || 0) * size}px`;
}
const norm = o => ({ face: 'sans', weight: 400, italic: false, markWeight: null, markItalic: null, track: 0, ...o });
/** Width of a string (with `*marked*` runs, set in `markWeight` / `markItalic`) at `size`. */
export function measure(str, size, opts = {}) {
  const o = norm(opts), g = ctx();
  let w = 0;
  for (const r of runs(str)) { setFont(g, size, o, r.mk); w += g.measureText(r.t).width; }
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}

/** Breaks text into lines no wider than maxW; a marked passage keeps its marks per line. */
export function wrap(str, size, maxW, opts = {}) {
  const words = [];
  let mk = false, word = '', seg = '';
  const flushSeg = () => { if (seg) { word += mk ? `*${seg}*` : seg; seg = ''; } };
  const flushWord = () => { flushSeg(); if (word) { words.push(word); word = ''; } };
  for (const ch of String(str ?? '')) {
    if (ch === '*') { flushSeg(); mk = !mk; } else if (ch === '\n') { flushWord(); words.push('\n'); } else if (/\s/.test(ch)) flushWord(); else seg += ch;
  }
  flushWord();
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (w === '\n') { lines.push(cur); cur = ''; continue; }
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(next, size, opts) > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.map(l => l.replace(/\* \*/g, ' ')).filter((l, i, a) => l || (i > 0 && i < a.length - 1));
}
/** Like wrap(), with the lines evened out (the narrowest width that keeps the line count). */
export function wrapEven(str, size, maxW, opts = {}) {
  const lines = wrap(str, size, maxW, opts);
  if (lines.length < 2 || String(str).includes('\n')) return lines;
  let lo = maxW * 0.4, hi = maxW;
  for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(str, size, mid, opts).length > lines.length) lo = mid; else hi = mid; }
  return wrap(str, size, hi, opts);
}
/** The largest size up to `size` at which the text fits `lines` lines of maxW. */
export function fit(str, size, maxW, { lines = 2, min = size * 0.55, even = true, ...opts } = {}) {
  const br = even ? wrapEven : wrap;
  let s = size, L = br(str, s, maxW, opts);
  while ((L.length > lines || Math.max(0, ...L.map(l => measure(l, s, opts))) > maxW) && s > min) { s *= 0.95; L = br(str, s, maxW, opts); }
  return { size: s, lines: L, width: Math.max(0, ...L.map(l => measure(l, s, opts))) };
}

/**
 * Sets one line at baseline y: `align` left, center or right of x; marked runs in `mark` (a
 * colour), `markWeight` and `markItalic`; `halo` a paper-coloured outline of `haloW` px under
 * the letters; `under` draws a rule of that colour under the marked runs. Returns [x0, x1].
 */
export function letter(g, str, x, y, size, opts = {}) {
  const o = norm(opts), { align = 'left', fill = '#161513', mark = null, halo = null, haloW = 0, under = null, underP = 1 } = opts;
  const w = measure(str, size, o);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const x0 = cx;
  g.save();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const R = runs(str);
  if (halo) {
    let hx = cx;
    g.strokeStyle = halo; g.lineWidth = haloW; g.lineJoin = 'round';
    for (const r of R) { setFont(g, size, o, r.mk); g.strokeText(r.t, hx, y); hx += g.measureText(r.t).width; }
  }
  for (const r of R) {
    setFont(g, size, o, r.mk);
    const rw = g.measureText(r.t).width;
    if (r.mk && under && underP > 0) {
      // a highlighter's band under the marked words, drawn left to right
      g.fillStyle = under;
      g.fillRect(cx - size * 0.04, y - size * 0.3, (rw + size * 0.08) * Math.min(1, underP), size * 0.38);
    }
    g.fillStyle = r.mk && mark ? mark : fill;
    g.fillText(r.t, cx, y);
    cx += rw;
  }
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.restore();
  return [x0, x0 + w];
}

/** Several lines aligned on x, the first baseline at y. Returns the box (cap top to descender). */
export function block(g, lines, x, y, size, { pitch = size * 1.2, ...opts } = {}) {
  let x0 = Infinity, x1 = -Infinity;
  lines.forEach((l, i) => { const [a, b] = letter(g, l, x, y + i * pitch, size, opts); x0 = Math.min(x0, a); x1 = Math.max(x1, b); });
  const cap = capOf(opts.face);
  return { x: x0, y: y - size * cap, w: x1 - x0, h: (lines.length - 1) * pitch + size * (cap + 0.25) };
}

/**
 * Puts a text prop's words over the picture in transparent HTML: same place, size and lines as
 * the drawn words, so Studio can find and select them. (x, y) is the first baseline in px.
 */
export function proxy(el, x, y, lines, { size = 40, pitch = null, align = 'left', face = 'sans', weight = 400, italic = false, track = 0, upper = false } = {}) {
  if (!el) return;
  const M = METRICS[face === 'serif' ? 'serif' : 'sans'];
  const Pt = pitch || size * 1.2;
  const content = (M.asc + M.desc) * size;
  el.style.fontFamily = face === 'serif' ? SERIF : SANS();
  el.style.fontWeight = String(weight);
  el.style.fontStyle = italic ? 'italic' : 'normal';
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${Pt}px`;
  el.style.letterSpacing = track ? `${track}em` : '';
  el.style.textTransform = upper ? 'uppercase' : '';
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - ((Pt - content) / 2 + M.asc * size))}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}
/** Hides a proxy (its prop is empty or its words are not shown yet). */
export const hide = el => { if (el) el.textContent = ''; };
