/**
 * double-exposure type: words set with canvas metrics and printed into the film, so they take its
 * weave, softness, halation and grain like everything else. Titles develop: they arrive soft and
 * pale and sharpen, a line at a time. A transparent HTML stand-in (`ghost`) lies over each set
 * of words at the same place and size, so Studio can find and edit them (`data-prop`).
 *
 * `setType({text, x, top, w, max, lines, …})` sets *accent* words in italic and returns rows of
 * runs with their positions; `printType(g, T, t, {at, …})` draws them at clip time t.
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, lerp, E, ramp, TONE } from './film.js';

/** The main face (follows the film's font choice in Studio) and the label face. */
export const SERIF = () => fontFamily("'Cormorant Garamond', Georgia, serif");
export const LABEL = () => "'Jost', 'Geist', sans-serif";
/** The face for big numbers: Cormorant's lining figures (its default figures are old style). */
export const FIGURES = () => { const s = SERIF(); return s.includes('Cormorant Garamond') ? `'Cormorant Figures', ${s}` : s; };

const M = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, italic, family) => `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;

/** [[text, accent]] runs of a string with *accent* marks. */
export function runs(text) {
  const out = []; let em = false;
  for (const part of String(text).split('*')) { if (part) out.push([part, em]); em = !em; }
  return out;
}
export const plain = text => String(text).replace(/\*/g, '');

/** Words with their accent flag; pieces with no space between them (an accent and its comma) stay one word. */
function words(text) {
  const out = []; let cur = null;
  for (const [s, em] of runs(text)) {
    for (const bit of s.split(/(\s+)/)) {
      if (!bit) continue;
      if (/^\s+$/.test(bit)) { if (cur) out.push(cur); cur = null; continue; }
      if (!cur) cur = { parts: [] };
      cur.parts.push([bit, em]);
    }
  }
  if (cur) out.push(cur);
  return out;
}

function measureParts(parts, size, weight, family, track, upper) {
  let w = 0;
  for (const [s, em] of parts) { M.font = fontOf(size, weight, em, family); M.letterSpacing = `${track}em`; w += M.measureText(upper ? s.toUpperCase() : s).width; }
  return w;
}

/** Ascent of capitals and descent, as fractions of the size. */
function metrics(weight, family) {
  M.font = fontOf(100, weight, false, family); M.letterSpacing = '0em';
  const H = M.measureText('H'), g = M.measureText('gjpy');
  return { cap: H.actualBoundingBoxAscent / 100, desc: g.actualBoundingBoxDescent / 100, asc: M.measureText('ÄÖÜ').actualBoundingBoxAscent / 100 };
}

function wrap(ws, size, w, weight, family, track, upper) {
  const space = measureParts([[' ', false]], size, weight, family, track, upper);
  const lines = []; let cur = [], cw = 0;
  for (const word of ws) {
    const ww = measureParts(word.parts, size, weight, family, track, upper);
    if (cur.length && cw + space + ww > w) { lines.push(cur); cur = [word]; cw = ww; } else { cw += (cur.length ? space : 0) + ww; cur.push(word); }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

/**
 * Sets text in a box: left edge (or centre, or right edge) `x`, top of the capitals `top`, width
 * `w`, size `max` px shrinking to `min` until it fits in `lines`. Returns
 * `{ size, pitch, rows: [{ y (baseline), x, w, runs: [[s, em, x, w]] }], box: [x, y, w, h] }`.
 */
export function setType({ text, x, top, w, max, min = max * 0.5, lines: most = 2, align = 'left', leading = 1.06, weight = 500, family = SERIF(), track = 0, upper = false, balance = true }) {
  const ws = words(text);
  let size = max, L;
  for (;;) {
    L = wrap(ws, size, w, weight, family, track, upper);
    const widest = Math.max(0, ...L.map(l => measureLine(l, size, weight, family, track, upper)));
    if ((L.length <= most && widest <= w) || size <= min) break;
    size *= 0.965;
  }
  size = Math.round(size * 10) / 10;
  if (balance && L.length > 1) {
    let lo = w * 0.35, hi = w;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (wrap(ws, size, mid, weight, family, track, upper).length <= L.length) hi = mid; else lo = mid; }
    L = wrap(ws, size, hi + 0.5, weight, family, track, upper);
    // never one word alone on the last line when the line above can spare one
    const last = L[L.length - 1], prev = L[L.length - 2];
    if (last.length === 1 && prev?.length > 2 &&
        measureLine([prev[prev.length - 1], ...last], size, weight, family, track, upper) <= w) {
      last.unshift(prev.pop());
    }
  }
  const mt = metrics(weight, family), pitch = size * leading;
  const space = measureParts([[' ', false]], size, weight, family, track, upper);
  const rows = L.map((line, i) => {
    const lw = measureLine(line, size, weight, family, track, upper);
    let lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    const rr = [];
    line.forEach((word, k) => {
      if (k) lx += space;
      for (const [s, em] of word.parts) { const pw = measureParts([[s, em]], size, weight, family, track, upper); rr.push([upper ? s.toUpperCase() : s, em, lx, pw]); lx += pw; }
    });
    return { y: top + size * mt.cap + i * pitch, x: rr.length ? rr[0][2] : x, w: lw, runs: rr };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, size, pitch, weight, family, track, upper, align, x, top, mt, rows, lines: L.length, box: [left, top, tw, rows.length ? (rows.length - 1) * pitch + size * mt.cap : 0] };
}
function measureLine(line, size, weight, family, track, upper) {
  const space = measureParts([[' ', false]], size, weight, family, track, upper);
  return line.reduce((s, word, k) => s + (k ? space : 0) + measureParts(word.parts, size, weight, family, track, upper), 0);
}

/**
 * Prints type T at clip time t. Each line develops from `at`, `stagger` apart, over `dur`: it
 * arrives soft and pale and sharpens. `color` the ink (a grey of the print), `accent` the colour
 * of *accent* words (default: the same ink, in italic), `alpha` overall, `out` an exit time
 * (the lines fade back into the paper from there).
 */
export function printType(g, T, t, { at = 0, dur = 0.9, stagger = 0.16, color = TONE.ink, accent = null, alpha = 1, out = 0, outDur = 0.6, blur = 1, glow = 0 } = {}) {
  if (alpha <= 0 || t < at) return;
  g.save();
  g.textBaseline = 'alphabetic';
  T.rows.forEach((row, i) => {
    const k = ramp(t, at + i * stagger, dur, E.out);
    const x = out > 0 ? ramp(t, out + i * stagger * 0.4, outDur, E.in) : 0;
    const a = alpha * k * (1 - x);
    if (a <= 0.003) return;
    const b = blur * ((1 - k) * T.size * 0.09 + x * T.size * 0.06);
    g.filter = b > 0.3 ? `blur(${b.toFixed(2)}px)` : 'none';
    g.globalAlpha = a;
    for (const [s, em, rx] of row.runs) {
      g.font = fontOf(T.size, T.weight, em && !T.upper, T.family);
      g.letterSpacing = `${T.track}em`;
      if (glow > 0) { g.save(); g.shadowColor = 'rgba(255,250,240,0.9)'; g.shadowBlur = glow; g.fillStyle = em && accent ? accent : color; g.fillText(s, rx, row.y); g.restore(); }
      g.fillStyle = em && accent ? accent : color;
      g.fillText(s, rx, row.y);
    }
  });
  g.restore();
}

/** A transparent HTML stand-in for printed type T at the same place and size. */
export function ghost(el, T) {
  if (!el) return;
  const lead = (T.pitch - (T.mt.asc + T.mt.desc) * T.size) / 2 + T.mt.asc * T.size;
  el.style.fontSize = `${T.size}px`;
  el.style.lineHeight = `${T.pitch}px`;
  el.style.fontWeight = T.weight;
  el.style.letterSpacing = `${T.track}em`;
  el.style.left = `${Math.round(T.align === 'center' ? T.x : T.align === 'right' ? T.x : T.x)}px`;
  el.style.top = `${Math.round(T.rows[0] ? T.rows[0].y - lead : T.top)}px`;
  el.style.textAlign = T.align;
  el.style.transform = T.align === 'center' ? 'translateX(-50%)' : T.align === 'right' ? 'translateX(-100%)' : '';
  const text = T.rows.map(r => r.runs.map(([s]) => s).join(' ')).join('\n');
  if (el.textContent !== text) el.textContent = text;
}

/** The screen box of type T (for actors). */
export const typeBox = (id, T) => ({ id, x: Math.round(T.box[0]), y: Math.round(T.box[1]), w: Math.round(T.box[2]), h: Math.round(T.box[3] + T.size * T.mt.desc) });

/** A thin rule (a printed hairline) from (x0, y) over width w, drawn to `p` (0–1). */
export function rule(g, x0, y, w, p, { color = TONE.ink, lw = 1.5, alpha = 0.8 } = {}) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = lw;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w * clamp(p), y); g.stroke(); g.restore();
}

export { lerp };

/**
 * Sets a number for counting: every digit in a slot as wide as the widest digit, so the figure
 * does not jump while it counts. `str` is the final text (its length fixes the slots); `show`
 * the text of this frame, right-aligned into the same slots. Returns glyphs [{ ch, x, w }] and
 * the box, at baseline `y`, `align` the whole figure about `x`.
 */
export function setNumber(str, show, { x, y, size, weight = 600, family = FIGURES(), align = 'left' }) {
  M.font = fontOf(size, weight, false, family); M.letterSpacing = '0em';
  const dw = Math.max(...'0123456789'.split('').map(d => M.measureText(d).width));
  const slots = [...str].map(ch => (/\d/.test(ch) ? dw : M.measureText(ch).width));
  const total = slots.reduce((a, b) => a + b, 0);
  let lx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const chars = [...show.padStart(str.length, ' ')].slice(-str.length);
  const glyphs = chars.map((ch, i) => { const w = slots[i], cw = M.measureText(ch).width; const gx = lx + (w - cw) / 2; lx += w; return { ch, x: gx, w: cw }; });
  const cap = M.measureText('0').actualBoundingBoxAscent;
  const left = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  return { glyphs, size, weight, family, y, box: [left, y - cap, total, cap], font: fontOf(size, weight, false, family) };
}
