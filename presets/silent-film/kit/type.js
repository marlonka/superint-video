/**
 * silent-film lettering: the cards and captions are set in Sorts Mill Goudy (an old-style roman
 * with its italic, the type of a title card) and the headlines, map names and figures in League
 * Gothic (a condensed sans of the period's posters and newspapers). Text is drawn into the frame
 * before it is printed, so it takes the grain, the weave and the glow of the print. `*word*`
 * sets a word in italic.
 *
 * A text prop's words also stand over the picture in transparent HTML (`proxy()`), at the same
 * place and size, so Studio can find them.
 */
import { fontFamily } from '/runtime/scene.js';
import { canvas } from './film.js';

/** The card's roman (the film's main font: a font chosen for the film replaces it). */
export const SERIF = () => fontFamily("'Sorts Mill Goudy', Georgia, serif");
/** The condensed sans of headlines, maps and figures. */
export const GOTHIC = "'League Gothic', 'Arial Narrow', sans-serif";
/** Vertical metrics as shares of the size (from the fonts' tables). */
export const METRIC = { serif: { asc: 0.96, desc: 0.478, cap: 0.68 }, gothic: { asc: 0.9675, desc: 0.2325, cap: 0.735 } };

export const fontOf = (size, { face = 'serif', italic = false } = {}) => `${italic ? 'italic ' : ''}${size}px ${face === 'gothic' ? GOTHIC : SERIF()}`;

/** `*word*` marks: the text as runs of roman and italic. */
export function runs(str) {
  const out = [];
  let it = false, cur = '';
  for (const ch of String(str ?? '')) {
    if (ch === '*') { if (cur) out.push({ t: cur, it }); cur = ''; it = !it; } else cur += ch;
  }
  if (cur) out.push({ t: cur, it });
  return out;
}
export const plain = str => String(str ?? '').replace(/\*/g, '');

let MEAS = null;
function ctx() { if (!MEAS) MEAS = canvas(4, 4).getContext('2d'); return MEAS; }
/** Sets font and tracking on a context (`track` in em). */
function setFont(g, size, face, italic, track) {
  g.font = fontOf(size, { face, italic });
  if ('letterSpacing' in g) g.letterSpacing = `${(track || 0) * size}px`;
}
/** Width of a string (with `*italic*` runs) at `size`. */
export function measure(str, size, { face = 'serif', track = 0, italic = false } = {}) {
  const g = ctx();
  let w = 0;
  for (const r of runs(str)) { setFont(g, size, face, italic || r.it, track); w += g.measureText(r.t).width; }
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}

/** Breaks text into lines no wider than maxW; a marked passage keeps its marks per line. */
export function wrap(str, size, maxW, opts = {}) {
  const words = [];
  let em = false, word = '', seg = '';
  const flushSeg = () => { if (seg) { word += em ? `*${seg}*` : seg; seg = ''; } };
  const flushWord = () => { flushSeg(); if (word) { words.push(word); word = ''; } };
  for (const ch of String(str ?? '')) {
    if (ch === '*') { flushSeg(); em = !em; } else if (ch === '\n') { flushWord(); words.push('\n'); } else if (/\s/.test(ch)) flushWord(); else seg += ch;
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
 * Letters one line into the frame at baseline y. `align` left, center or right of x; `fill` the
 * grey (a CSS colour); `track` the tracking in em. Returns [x0, x1] of the line.
 */
export function letter(g, str, x, y, size, { face = 'serif', align = 'left', fill = '#eee', track = 0, italic = false, stroke = null, strokeW = 0 } = {}) {
  const w = measure(str, size, { face, track, italic });
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const x0 = cx;
  g.save();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = fill;
  for (const r of runs(str)) {
    setFont(g, size, face, italic || r.it, track);
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = strokeW; g.lineJoin = 'round'; g.strokeText(r.t, cx, y); }
    g.fillText(r.t, cx, y);
    cx += g.measureText(r.t).width;
  }
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.restore();
  return [x0, x0 + w];
}

/** Several lines, centred or aligned on x, the first baseline at y. Returns the box. */
export function block(g, lines, x, y, size, { pitch = size * 1.25, ...opts } = {}) {
  let x0 = Infinity, x1 = -Infinity;
  lines.forEach((l, i) => { const [a, b] = letter(g, l, x, y + i * pitch, size, opts); x0 = Math.min(x0, a); x1 = Math.max(x1, b); });
  const m = METRIC[opts.face === 'gothic' ? 'gothic' : 'serif'];
  return { x: x0, y: y - size * m.cap, w: x1 - x0, h: (lines.length - 1) * pitch + size * (m.cap + 0.25) };
}

/**
 * Puts a text prop's words over the picture in transparent HTML: same place, size and lines as
 * the lettering, so Studio can find and select them.
 */
export function proxy(el, x, y, lines, { size = 40, pitch = null, align = 'left', face = 'serif', track = 0, upper = false } = {}) {
  if (!el) return;
  const m = METRIC[face === 'gothic' ? 'gothic' : 'serif'];
  const Pt = pitch || size * 1.25;
  const content = (m.asc + m.desc) * size;
  el.style.fontFamily = face === 'gothic' ? GOTHIC : SERIF();
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${Pt}px`;
  el.style.letterSpacing = track ? `${track}em` : '';
  el.style.textTransform = upper ? 'uppercase' : '';
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - ((Pt - content) / 2 + m.asc * size))}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}
/** Hides a proxy (its prop is empty or its words are not shown yet). */
export const hide = el => { if (el) el.textContent = ''; };
