/**
 * archive-lighttable type: the words on the table.
 *
 * - The film's words are printed in black toner on clear acetate sheets laid on the table
 *   (`setType` + `printType`): Geist, set tight. They lie on the table, so they go with the camera,
 *   fall softer in the out-of-focus band, and swell under the loupe. The *accent* is not a colour
 *   but a mark: a researcher rings it (or, when it is long, underlines it) in red grease pencil.
 * - Catalogue numbers, captions and small facts are typed on labels and tape (`label` +
 *   `printLabel`): Courier Prime, each letter struck a little harder or softer, typed in letter by
 *   letter when they arrive.
 * - Notes are written in grease pencil (`setHand` + table.js `hand`): Caveat.
 *
 * Every set of words gets a transparent HTML stand-in (`ghost`) at its place on screen, so Studio
 * can find and edit it (`data-prop`); `typeBox` gives its box for actors.
 */
import { fontFamily } from '/runtime/scene.js';
import { INK, rng, clamp, ramp, E, grease, curve, typed, hand } from './table.js';

/** The face printed on acetate (follows the film's font choice in Studio). */
export const DISPLAY = () => fontFamily("'Geist', sans-serif");
export const MONO = "'Courier Prime', monospace";
export const HAND = "'Caveat', cursive";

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
  // a word that is a whole accent on its own (the words either side are not marked)
  out.forEach((w, i) => { w.solo = w.parts.every(([, e]) => e) && !(out[i - 1]?.parts.at(-1)[1]) && !(out[i + 1]?.parts[0][1]); });
  return out;
}
function measure(s, size, T) {
  M.font = fontOf(size, T.weight, T.family); M.letterSpacing = `${T.track}em`;
  return M.measureText(s).width;
}
const partW = (parts, size, T) => parts.reduce((s, [p]) => s + measure(p, size, T), 0);
// a short accent is ringed (see printType): a word ringed on its own gets a little more room on
// each side, so the grease ring does not run into its neighbours
const RING = 3.6, ROOM = 0.08;
const ringed = (word, size, T) => word.solo && partW(word.parts, size, T) < size * RING;
const gap = (a, b, size, T) => (ringed(a, size, T) || ringed(b, size, T) ? ROOM * size : 0);
function metrics(weight, family) {
  M.font = fontOf(100, weight, family); M.letterSpacing = '0em';
  const H = M.measureText('H'), g = M.measureText('gjpy');
  return { cap: H.actualBoundingBoxAscent / 100, desc: g.actualBoundingBoxDescent / 100, asc: M.measureText('ÄÖÜ').actualBoundingBoxAscent / 100 };
}
function wrap(ws, size, w, T) {
  const space = measure(' ', size, T);
  const lines = []; let cur = [], cw = 0;
  for (const word of ws) {
    const ww = partW(word.parts, size, T), sp = cur.length ? space + gap(cur[cur.length - 1], word, size, T) : 0;
    if (cur.length && cw + sp + ww > w) { lines.push(cur); cur = [word]; cw = ww; } else { cw += sp + ww; cur.push(word); }
  }
  if (cur.length) lines.push(cur);
  return lines;
}
const lineW = (line, size, T) => line.reduce((s, word, k) => s + (k ? measure(' ', size, T) + gap(line[k - 1], word, size, T) : 0) + partW(word.parts, size, T), 0);

/**
 * Sets text in a box on the table: left edge (or centre, or right edge) `x`, top of the capitals
 * `top`, width `w`, size `max` px shrinking to `min` until it fits in `lines`. Returns `{ size,
 * pitch, rows: [{ y (baseline), x, w, runs: [[s, em, x, w]] }], box: [x, y, w, h] }`.
 */
export function setType({ text, x, top, w, max, min = max * 0.5, lines: most = 2, align = 'left', leading = 1.02, weight = 600, family = DISPLAY(), track = -0.018, balance = true }) {
  const T = { weight, family, track };
  const ws = words(text);
  let size = max, L;
  for (;;) {
    L = wrap(ws, size, w, T);
    const widest = Math.max(0, ...L.map(l => lineW(l, size, T)));
    if ((L.length <= most && widest <= w) || size <= min) break;
    size *= 0.965;
  }
  size = Math.round(size * 10) / 10;
  if (balance && L.length > 1) {
    let lo = w * 0.35, hi = w;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (wrap(ws, size, mid, T).length <= L.length) hi = mid; else lo = mid; }
    L = wrap(ws, size, hi + 0.5, T);
  }
  const mt = metrics(weight, family), pitch = size * leading, space = measure(' ', size, T);
  const rows = L.map((line, i) => {
    const lw = lineW(line, size, T);
    const rx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    let lx = rx;
    const rr = [];
    line.forEach((word, k) => {
      if (k) { lx += space + gap(line[k - 1], word, size, T); if (rr.length) rr[rr.length - 1][0] += ' ', rr[rr.length - 1][3] += space; }
      for (const [s, em] of word.parts) {
        const pw = measure(s, size, T), last = rr[rr.length - 1];
        // runs of one kind join up across spaces, so an accent of several words is one mark
        if (last && last[1] === em && last[2] + last[3] >= lx - 0.5) { last[0] += s; last[3] = lx + pw - last[2]; } else rr.push([s, em, lx, pw]);
        lx += pw;
      }
    });
    for (const r of rr) if (r[0].endsWith(' ')) { r[0] = r[0].trimEnd(); r[3] -= space; }
    return { y: top + size * mt.cap + i * pitch, x: rx, w: lw, runs: rr, text: line.map(word => word.parts.map(([p]) => p).join('')).join(' ') };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, size, pitch, weight, family, track, align, x, top, mt, rows, lines: L.length, box: [left, top, tw, rows.length ? (rows.length - 1) * pitch + size * mt.cap : 0] };
}

/**
 * Prints type T on the table in toner (opaque black), and marks its *accent* in grease pencil
 * from `at` (s) at the scene time `time`: `accent` 'ring' (round the words), 'under' (a line
 * beneath), or 'auto' (a ring for a short accent, a line for a long one). `ink` the toner.
 */
export function printType(Tb, T, { time = 0, at = 0.5, accent = 'auto', ink = INK.ink, mark = INK.grease, alpha = 1, dur = 0.55 } = {}) {
  const g = Tb.g;
  g.save(); g.globalAlpha = alpha; g.fillStyle = ink; g.textBaseline = 'alphabetic';
  g.font = fontOf(T.size, T.weight, T.family); g.letterSpacing = `${T.track}em`;
  for (const r of T.rows) for (const [s, , rx] of r.runs) g.fillText(s, rx, r.y);
  g.letterSpacing = '0em';
  g.restore();
  // the marks, in the order the accents come; an accent that runs on to the next line is one
  // group, underlined line by line
  const groups = [];
  T.rows.forEach((r, i) => r.runs.forEach(([, em, rx, rw], j) => {
    if (!em) return;
    const last = groups[groups.length - 1], prev = last && last[last.length - 1];
    if (prev && prev.row === i - 1 && prev.end && j === 0) last.push({ row: i, rx, rw, y: r.y, end: j === r.runs.length - 1 });
    else groups.push([{ row: i, rx, rw, y: r.y, end: j === r.runs.length - 1 }]);
  }));
  let k = 0;
  for (const gr of groups) {
    const kind = accent === 'auto' ? (gr.length === 1 && gr[0].rw < T.size * RING ? 'ring' : 'under') : accent;
    for (const { rx, rw, y } of gr) {
      const seed = `${T.text}:${k}`, t0 = at + k * dur * 0.8;
      if (kind === 'ring') ringAround(Tb, rx, y, rw, T, { time, at: t0, dur, seed, color: mark, alpha });
      else underline(Tb, rx, y, rw, T, { time, at: t0, dur, seed, color: mark, alpha });
      k++;
    }
  }
}

function ringAround(Tb, x, y, w, T, { time, at, dur, seed, color, alpha }) {
  const R = rng(seed), cx = x + w / 2, cy = y - T.size * T.mt.cap * 0.5;
  // a squarish oval (a superellipse) hugs a word's corners without swinging far past its ends or
  // into the lines above and below
  const rx = w / 2 + T.size * 0.13, ry = T.size * (0.6 + 0.03 * R()), sq = 2 / 2.6;
  const a0 = -2.5 + R() * 0.5, pts = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = a0 + t * Math.PI * 2 * 1.1, k = (R() - 0.5) * 0.025 + 0.04 * Math.sin(t * 4.2 + R()) + 0.03 * t;
    const c = Math.cos(a), s = Math.sin(a), ex = Math.sign(c) * Math.abs(c) ** sq, ey = Math.sign(s) * Math.abs(s) ** sq;
    // the hand's wobble is the same size all round
    pts.push([cx + ex * rx + c * k * ry * 1.4, cy + ey * ry * (1 - 0.05 * t) + s * k * ry * 0.5 + t * T.size * 0.03]);
  }
  grease(Tb, curve(pts, { every: 3 }), { w: Math.max(0.5 * Tb.u, T.size * 0.075), progress: ramp(time, at, dur, E.inOut), seed, color, alpha: 0.95 * alpha });
}

function underline(Tb, x, y, w, T, { time, at, dur, seed, color, alpha }) {
  const R = rng(seed), yy = y + T.size * 0.16, s = T.size;
  const pts = [[x - s * 0.08, yy + (R() - 0.5) * s * 0.04], [x + w * 0.35, yy + s * 0.03 + (R() - 0.5) * s * 0.03], [x + w * 0.7, yy - s * 0.01], [x + w + s * 0.12, yy + s * 0.04 - R() * s * 0.05]];
  grease(Tb, curve(pts, { every: 3 }), { w: Math.max(0.5 * Tb.u, s * 0.07), progress: ramp(time, at, dur, E.inOut), seed, color, alpha: 0.95 * alpha });
}

/** A typed line (labels, captions, catalogue numbers): Courier Prime, one line, shrinking to fit `w`. */
export const label = ({ text, x, top, w, size, weight = 700, align = 'left' }) =>
  setType({ text: plain(text), x, top, w, max: size, min: size * 0.55, lines: 1, align, leading: 1, weight, family: MONO, track: 0, balance: false });

/**
 * Types label L on the table, letter by letter from `at` (`rate` letters a second; at -1 it is
 * there from the start).
 */
export function printLabel(Tb, L, { time = 0, at = -1, rate = 28, color = INK.ink, seed = null } = {}) {
  const shown = at <= -1 ? Infinity : Math.floor((time - at) * rate);
  if (shown <= 0) return;
  for (const r of L.rows) {
    const s = r.runs.map(([t]) => t).join('');
    typed(Tb.g, s, r.x, r.y, { size: L.size, color, seed: seed || `lab:${L.text}`, shown, weight: L.weight });
  }
}

/** Handwriting measured for its ghost: Caveat at `size`, left (or centre, right) `x`, baseline `y`. */
export function setHand({ text, x, y, size, maxW = Infinity, align = 'left' }) {
  M.font = fontOf(size, 700, HAND); M.letterSpacing = '0em';
  let s = size, w = M.measureText(text).width;
  if (w > maxW) { s = size * maxW / w; w = maxW; }
  const mt = metrics(700, HAND), left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  return { text, size: s, x, y, align, maxW, pitch: s, weight: 700, family: HAND, track: 0, mt, rows: [{ y, x: left, w, runs: [[text, false, left, w]] }], box: [left, y - s * mt.cap, w, s * mt.cap] };
}

/** Writes handwriting set with setHand, from `at` over `dur` s. */
export function printHand(Tb, Hd, { time = 0, at = -1, dur = 0.8, color = INK.grease, wax = true, seed = null, alpha = null } = {}) {
  const p = at < 0 ? 1 : ramp(time, at, dur, E.linear);
  hand(Tb, Hd.text, Hd.x, Hd.y, { size: Hd.size, color, progress: p, seed: seed || `hand:${Hd.text}`, wax, maxW: Hd.maxW, align: Hd.align, alpha });
}

/**
 * A transparent HTML stand-in for type T at its place on screen (through the table's camera):
 * same size and line pitch, so Studio's text tools sit on the printed words.
 */
export function ghost(el, T, Tb) {
  if (!el) return;
  const c = Tb.cam, z = c.z;
  const lead = (T.pitch - (T.mt.asc + T.mt.desc) * T.size) / 2 + T.mt.asc * T.size;
  const left = T.box[0], top = T.rows[0] ? T.rows[0].y - lead : T.top;
  const [sx, sy] = Tb.S(left, top);
  el.style.fontSize = `${T.size}px`;
  el.style.lineHeight = `${T.pitch}px`;
  el.style.fontFamily = T.family;
  el.style.fontWeight = T.weight;
  el.style.letterSpacing = `${T.track}em`;
  el.style.left = `${Math.round(sx)}px`;
  el.style.top = `${Math.round(sy)}px`;
  el.style.transform = Math.abs(z - 1) > 1e-3 ? `scale(${z.toFixed(4)})` : '';
  el.style.textAlign = T.align;
  el.style.width = `${Math.ceil(T.box[2] + 2)}px`;
  const text = T.rows.map(r => r.text ?? r.runs.map(([s]) => s).join('')).join('\n');
  if (el.textContent !== text) el.textContent = text;
}

/** The screen box of type T (for actors), through the table's camera. */
export function typeBox(id, T, Tb) {
  const [bx, by, bw, bh] = T.box, z = Tb.cam.z, [sx, sy] = Tb.S(bx, by);
  return { id, x: Math.round(sx), y: Math.round(sy), w: Math.round(bw * z), h: Math.round((bh + T.size * T.mt.desc * 0.5) * z) };
}

/** The screen box of a table rectangle [x, y, w, h] (for actors). */
export function tableBox(id, [x, y, w, h], Tb) {
  const z = Tb.cam.z, [sx, sy] = Tb.S(x, y);
  return { id, x: Math.round(sx), y: Math.round(sy), w: Math.round(w * z), h: Math.round(h * z) };
}

/**
 * Sets a number for counting: every digit in a slot as wide as the widest digit, so the figure
 * does not jump while it counts. `str` the final text; `show` this frame's text, right-aligned
 * into the same slots. Print it with `printNumber`.
 */
export function setNumber(str, show, { x, y, size, weight = 600, family = DISPLAY(), align = 'left' }) {
  M.font = fontOf(size, weight, family); M.letterSpacing = '0em';
  const dw = Math.max(...'0123456789'.split('').map(ch => M.measureText(ch).width));
  const slots = [...str].map(ch => (/\d/.test(ch) ? dw : M.measureText(ch).width));
  const total = slots.reduce((a, b) => a + b, 0);
  let lx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const chars = [...show.padStart(str.length, ' ')].slice(-str.length);
  const glyphs = chars.map((ch, i) => { const w = slots[i], cw = M.measureText(ch).width; const gx = lx + (w - cw) / 2; lx += w; return { ch, x: gx, w: cw }; });
  const cap = M.measureText('0').actualBoundingBoxAscent;
  const left = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const mt = metrics(weight, family);
  return { text: str, glyphs, size, weight, family, track: 0, align: 'left', y, mt, pitch: size, rows: [{ y, x: left, w: total, runs: [[str, false, left, total]] }], box: [left, y - cap, total, cap], font: fontOf(size, weight, family) };
}

/** Prints a number set with setNumber in toner. */
export function printNumber(Tb, N, { ink = INK.ink, alpha = 1 } = {}) {
  const g = Tb.g;
  g.save(); g.globalAlpha = alpha; g.fillStyle = ink; g.font = N.font; g.textBaseline = 'alphabetic';
  for (const gl of N.glyphs) if (gl.ch !== ' ') g.fillText(gl.ch, gl.x, N.y);
  g.restore();
}

export { clamp };
