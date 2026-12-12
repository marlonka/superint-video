/**
 * kino-montage type: heavy condensed capitals set like a montage poster's, by hand on the sheet.
 * Words are printed in the sheet's inks (black, the red, or reversed out in paper on a band),
 * set horizontal or along the composition's axis, and they arrive the way montage type does: a
 * line slams in along its own baseline in a few frames and stops dead. A transparent HTML
 * stand-in (`ghost`) lies over each set of words at the same place, size and angle, so Studio
 * can find and edit them (`data-prop`).
 *
 * `setType({text, x, top, w, max, lines, …})` sets *accent* words apart and returns rows of runs
 * with their positions (in the type's own frame, turned by `angle` about (x, top));
 * `printType(g, T, t, {at, …})` prints them at clip time t.
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, lerp, E, ramp, INK, inkStyle } from './sheet.js';

/** The display face (follows the film's font choice in Studio) and the label face. */
export const DISPLAY = () => fontFamily("'Anton', Impact, sans-serif");
export const LABEL = () => "'Jost', 'Geist', sans-serif";

const M = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, family) => `${weight} ${size}px ${family}`;

/** [[text, accent]] runs of a string with *accent* marks. */
export function runs(text) {
  const out = []; let em = false;
  for (const part of String(text).split('*')) { if (part) out.push([part, em]); em = !em; }
  return out;
}
export const plain = text => String(text).replace(/\*/g, '');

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
const caps = (s, upper) => (upper ? s.toLocaleUpperCase('de').replace(/ß/g, 'SS') : s);
function measureParts(parts, size, weight, family, track, upper) {
  let w = 0;
  M.font = fontOf(size, weight, family); M.letterSpacing = `${track}em`;
  for (const [s] of parts) w += M.measureText(caps(s, upper)).width;
  return w;
}
function metrics(weight, family) {
  M.font = fontOf(100, weight, family); M.letterSpacing = '0em';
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
function measureLine(line, size, weight, family, track, upper) {
  const space = measureParts([[' ', false]], size, weight, family, track, upper);
  return line.reduce((s, word, k) => s + (k ? space : 0) + measureParts(word.parts, size, weight, family, track, upper), 0);
}

/**
 * Sets text in a box: left edge (or centre, or right edge) `x`, top of the capitals `top`, width
 * `w`, size `max` px shrinking to `min` until it fits in `lines`; `angle` turns the whole block
 * about (x, top). Returns `{ size, pitch, rows: [{ y (baseline), x, w, runs: [[s, em, x, w]] }],
 * box: [x, y, w, h] (in the block's own frame), angle }`.
 */
export function setType({ text, x, top, w, max, min = max * 0.5, lines: most = 2, align = 'left', leading = 0.98, weight = 400, family = DISPLAY(), track = 0.01, upper = true, balance = true, angle = 0 }) {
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
    const last = L[L.length - 1], prev = L[L.length - 2];
    if (last.length === 1 && prev?.length > 2 &&
        measureLine([prev[prev.length - 1], ...last], size, weight, family, track, upper) <= w) {
      last.unshift(prev.pop());
    }
  }
  const mt = metrics(weight, family), pitch = size * (upper ? leading : leading + 0.14);
  const space = measureParts([[' ', false]], size, weight, family, track, upper);
  const rows = L.map((line, i) => {
    const lw = measureLine(line, size, weight, family, track, upper);
    let lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    const rr = [];
    line.forEach((word, k) => {
      if (k) lx += space;
      for (const [s, em] of word.parts) { const pw = measureParts([[s, em]], size, weight, family, track, upper); rr.push([caps(s, upper), em, lx, pw]); lx += pw; }
    });
    return { y: top + size * mt.cap + i * pitch, x: rr.length ? rr[0][2] : x, w: lw, runs: rr };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, size, pitch, weight, family, track, upper, align, x, top, mt, rows, lines: L.length, angle, box: [left, top, tw, rows.length ? (rows.length - 1) * pitch + size * mt.cap : 0] };
}

/**
 * Prints type T at clip time t. Each line slams in along its baseline from `from` ('left',
 * 'right', 'none'), `stagger` s apart, over `dur`; `color` the ink ('ink', 'red', 'paper'),
 * `accent` the ink of *accent* words, or 'band' to reverse them out of a red band. `out` an exit
 * time (the lines slide away the way they came). `alpha` overall.
 */
export function printType(g, T, t, { at = 0, dur = 0.32, stagger = 0.12, from = 'left', dist = null, color = 'ink', accent = 'red', alpha = 1, out = 0, outDur = 0.3, bandPad = 0.14 } = {}) {
  if (alpha <= 0) return;
  g.save();
  g.translate(T.x, T.top); g.rotate(T.angle || 0); g.translate(-T.x, -T.top);
  g.textBaseline = 'alphabetic';
  const D = dist ?? T.size * 6;
  T.rows.forEach((row, i) => {
    const k = from === 'none' ? (t >= at + i * stagger ? 1 : 0) : E.slam(clamp((t - at - i * stagger) / dur));
    const x = out > 0 ? E.in(clamp((t - out - i * stagger * 0.5) / outDur)) : 0;
    if (k <= 0 || x >= 1) return;
    const sign = from === 'right' ? 1 : -1;
    const dx = sign * D * (1 - k) - sign * D * x * 1.5;
    const blurOn = (1 - k) > 0.02 || x > 0.02;
    for (const [s, em, rx, rw] of row.runs) {
      g.font = fontOf(T.size, T.weight, T.family);
      g.letterSpacing = `${T.track}em`;
      if (em && accent === 'band') {
        // the accent reversed out of a red band that runs a little past the word
        const p = T.size * bandPad, top = row.y - T.size * T.mt.cap - p, h = T.size * T.mt.cap + p * 2;
        g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = 'multiply'; g.fillStyle = inkStyle(g, 'red'); g.fillRect(rx + dx - p, top, rw + p * 2, h); g.restore();
        g.save(); g.globalAlpha = alpha; g.fillStyle = INK.paper; g.fillText(s, rx + dx, row.y); g.restore();
        continue;
      }
      const ink = em ? accent : color;
      g.save();
      g.globalAlpha = alpha;
      if (ink === 'red') g.globalCompositeOperation = 'multiply';
      g.fillStyle = ink === 'paper' ? INK.paper : inkStyle(g, ink);
      if (blurOn) {
        // a slam smears a little along its way
        for (let j = 3; j >= 1; j--) { g.globalAlpha = alpha * 0.18; g.fillText(s, rx + dx + sign * j * T.size * 0.12 * (1 - k + x), row.y); }
        g.globalAlpha = alpha;
      }
      g.fillText(s, rx + dx, row.y);
      g.restore();
    }
  });
  g.restore();
}

/** A transparent HTML stand-in for printed type T at the same place, size and angle. */
export function ghost(el, T) {
  if (!el) return;
  const lead = (T.pitch - (T.mt.asc + T.mt.desc) * T.size) / 2 + T.mt.asc * T.size;
  el.style.fontSize = `${T.size}px`;
  el.style.lineHeight = `${T.pitch}px`;
  el.style.fontFamily = T.family;
  el.style.fontWeight = T.weight;
  el.style.letterSpacing = `${T.track}em`;
  el.style.textTransform = T.upper ? 'uppercase' : 'none';
  const left = T.box[0], top = T.rows[0] ? T.rows[0].y - lead : T.top;
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
  el.style.textAlign = T.align;
  el.style.width = `${Math.ceil(T.box[2] + 2)}px`;
  el.style.transformOrigin = `${Math.round(T.x - left)}px ${Math.round(T.top - top)}px`;
  el.style.transform = T.angle ? `rotate(${T.angle}rad)` : '';
  const text = T.rows.map(r => r.runs.map(([s]) => s).join(' ')).join('\n');
  if (el.textContent !== text) el.textContent = text;
}

/** The screen box of type T (for actors): the bounds of its turned block. */
export function typeBox(id, T) {
  const [bx, by, bw, bh0] = T.box, bh = bh0 + T.size * T.mt.desc * 0.5, a = T.angle || 0, c = Math.cos(a), s = Math.sin(a);
  const pts = [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]].map(([x, y]) => [T.x + (x - T.x) * c - (y - T.top) * s, T.top + (x - T.x) * s + (y - T.top) * c]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { id, x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...xs) - x), h: Math.round(Math.max(...ys) - y) };
}

export { lerp, ramp };

/**
 * Sets a number for counting: every digit in a slot as wide as the widest digit, so the figure
 * does not jump while it counts. `str` is the final text (its length fixes the slots); `show`
 * the text of this frame, right-aligned into the same slots. Returns glyphs [{ ch, x, w }] and
 * the box, at baseline `y`, `align` the whole figure about `x`.
 */
export function setNumber(str, show, { x, y, size, weight = 400, family = DISPLAY(), align = 'left', track = 0 }) {
  M.font = fontOf(size, weight, family); M.letterSpacing = `${track}em`;
  const dw = Math.max(...'0123456789'.split('').map(d => M.measureText(d).width));
  const slots = [...str].map(ch => (/\d/.test(ch) ? dw : M.measureText(ch).width));
  const total = slots.reduce((a, b) => a + b, 0);
  let lx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const chars = [...show.padStart(str.length, ' ')].slice(-str.length);
  const glyphs = chars.map((ch, i) => { const w = slots[i], cw = M.measureText(ch).width; const gx = lx + (w - cw) / 2; lx += w; return { ch, x: gx, w: cw }; });
  const cap = M.measureText('0').actualBoundingBoxAscent;
  const left = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  return { glyphs, size, weight, family, y, box: [left, y - cap, total, cap], font: fontOf(size, weight, family), track };
}
/** Draws a number set with setNumber in ink `which`. */
export function printNumber(g, N, which = 'ink', { alpha = 1, dx = 0 } = {}) {
  g.save(); g.globalAlpha = alpha; g.font = N.font; g.letterSpacing = `${N.track || 0}em`; g.textBaseline = 'alphabetic';
  if (which === 'red') g.globalCompositeOperation = 'multiply';
  g.fillStyle = which === 'paper' ? INK.paper : inkStyle(g, which);
  for (const gl of N.glyphs) if (gl.ch !== ' ') g.fillText(gl.ch, gl.x + dx, N.y);
  g.restore();
}

/**
 * The kicker's black band: a bar under type K (set in the label face) that shoots out from its
 * left end at `at` and carries the words in paper; `pad` px round the words.
 */
export function kickerBand(g, K, t, { at = -0.4, pad = null, which = 'ink', out = 0 } = {}) {
  const kb = K.box, p = pad ?? K.size * 0.5, kin = E.slam(clamp((t - at) / 0.3));
  const gone = out > 0 ? E.in(clamp((t - out) / 0.3)) : 0;
  if (kin <= 0 || gone >= 1) return;
  g.save(); g.translate(K.x, K.top); g.rotate(K.angle || 0); g.translate(-K.x, -K.top);
  const x0 = kb[0] - p * 1.3, w = (kb[2] + p * 2.6);
  g.fillStyle = inkStyle(g, which); g.fillRect(x0 + w * gone, kb[1] - p, w * (kin - gone), kb[3] + p * 2);
  g.restore();
  printType(g, K, t, { at: at + 0.06, dur: 0.3, color: 'paper', out });
}
