/**
 * city-symphony type: a modern grotesque printed into the film as white light, the way titles
 * are printed in on an optical printer. Light and bold are the only contrast (*accent* words in
 * the bold), kickers are small spaced capitals, times of day are set in even figures. Words do
 * not slide or fade: they cut in on the beat, one after the other, each with a flare of light
 * on its first frames, and cut out the same way. A transparent HTML stand-in (`ghost`) lies over
 * each set of words at the same place and size, so Studio can find and edit them (`data-prop`).
 *
 * `setType({text, x, top, w, max, lines, …})` sets the words and returns rows of runs with
 * their positions; `printType(g, T, t, {at, beat, …})` prints them into the overlay at clip
 * time t.
 */
import { fontFamily } from '/runtime/scene.js';

/** The display face (follows the film's font choice in Studio). */
export const DISPLAY = () => fontFamily("'Space Grotesk', 'Jost', sans-serif");

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * t),
};
/** Eased 0→1 from `at` over `dur` seconds. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / dur));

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
function measure(s, size, weight, family, track, upper) {
  M.font = fontOf(size, weight, family); M.letterSpacing = `${track}em`;
  return M.measureText(caps(s, upper)).width;
}
const partW = (parts, size, T) => parts.reduce((s, [p, em]) => s + measure(p, size, em ? T.bold : T.weight, T.family, T.track, T.upper), 0);
function metrics(weight, family) {
  M.font = fontOf(100, weight, family); M.letterSpacing = '0em';
  const H = M.measureText('H'), g = M.measureText('gjpy');
  return { cap: H.actualBoundingBoxAscent / 100, desc: g.actualBoundingBoxDescent / 100, asc: M.measureText('ÄÖÜ').actualBoundingBoxAscent / 100 };
}
function wrap(ws, size, w, T) {
  const space = measure(' ', size, T.weight, T.family, T.track, T.upper);
  const lines = []; let cur = [], cw = 0;
  for (const word of ws) {
    const ww = partW(word.parts, size, T);
    if (cur.length && cw + space + ww > w) { lines.push(cur); cur = [word]; cw = ww; } else { cw += (cur.length ? space : 0) + ww; cur.push(word); }
  }
  if (cur.length) lines.push(cur);
  return lines;
}
const lineW = (line, size, T) => line.reduce((s, word, k) => s + (k ? measure(' ', size, T.weight, T.family, T.track, T.upper) : 0) + partW(word.parts, size, T), 0);

/**
 * Sets text in a box: left edge (or centre, or right edge) `x`, top of the capitals `top`, width
 * `w`, size `max` px shrinking to `min` until it fits in `lines`. `weight` for plain words,
 * `bold` for *accent* words. Returns `{ size, pitch, rows: [{ y (baseline), x, w, words: [{ i,
 * runs: [[s, em, x, w]] }] }], box: [x, y, w, h], n (words) }`.
 */
export function setType({ text, x, top, w, max, min = max * 0.5, lines: most = 2, align = 'left', leading = 1.02, weight = 300, bold = 700, family = DISPLAY(), track = -0.02, upper = false, balance = true }) {
  const T = { weight, bold, family, track, upper };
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
  const mt = metrics(weight, family), pitch = size * (upper ? leading : leading + 0.06);
  const space = measure(' ', size, weight, family, track, upper);
  let n = 0;
  const rows = L.map((line, i) => {
    const lw = lineW(line, size, T);
    let lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    const wordsOut = [];
    line.forEach((word, k) => {
      if (k) lx += space;
      const rr = [];
      for (const [s, em] of word.parts) { const pw = measure(s, size, em ? bold : weight, family, track, upper); rr.push([caps(s, upper), em, lx, pw]); lx += pw; }
      wordsOut.push({ i: n++, runs: rr });
    });
    return { y: top + size * mt.cap + i * pitch, x: align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x, w: lw, words: wordsOut };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, size, pitch, weight, bold, family, track, upper, align, x, top, mt, rows, n, lines: L.length, box: [left, top, tw, rows.length ? (rows.length - 1) * pitch + size * mt.cap : 0] };
}

/**
 * Prints type T into the overlay `g` at clip time t: word i cuts in at `at + i * beat` (all at
 * once when beat is 0) with a flare of light over its first `flare` s; `out` cuts the words out
 * again in the same order, `outBeat` apart. `color` the light (default the print's white),
 * `alpha` overall, `burn` darkens the picture softly round the words so they read on a bright
 * sky (0–1).
 */
export function printType(g, T, t, { at = 0, beat = 0, out = 0, outBeat = 0.06, color = '#f4f2ec', alpha = 1, flare = 0.25, burn = 0.35, burnColor = null } = {}) {
  if (alpha <= 0) return;
  const shown = i => t >= at + i * beat && !(out > 0 && t >= out + i * outBeat);
  if (burn > 0) {
    // a soft shadow printed in under the words, as an optical printer's matte would
    const k = T.rows.reduce((s, r) => s + r.words.filter(wd => shown(wd.i)).length, 0) / Math.max(1, T.n);
    if (k > 0) {
      // dark type (over a bright sky or water) gets a soft light behind it instead
      const dark = (parseInt(color.slice(1, 3), 16) || 0) < 128;
      g.save(); g.globalAlpha = burn * alpha * Math.min(1, k * 1.5); g.filter = `blur(${T.size * 0.45}px)`; g.fillStyle = burnColor || (dark ? '#fff' : '#000');
      for (const r of T.rows) { const vis = r.words.filter(wd => shown(wd.i)); if (!vis.length) continue; const a = vis[0].runs[0][2], b = vis[vis.length - 1].runs.at(-1); g.fillRect(a - T.size * 0.2, r.y - T.size * T.mt.cap * 1.05, b[2] + b[3] - a + T.size * 0.4, T.size * T.mt.cap * 1.35); }
      g.restore();
    }
  }
  g.save(); g.textBaseline = 'alphabetic'; g.fillStyle = color; g.letterSpacing = `${T.track}em`;
  for (const r of T.rows) for (const wd of r.words) {
    if (!shown(wd.i)) continue;
    const age = t - (at + wd.i * beat), f = flare > 0 ? clamp(1 - age / flare) : 0;
    for (const [s, em, rx] of wd.runs) {
      g.font = fontOf(T.size, em ? T.bold : T.weight, T.family);
      if (f > 0) {
        // the flare: the first frames of a word printed over-exposed, light spilling round it
        g.save(); g.globalAlpha = alpha * f * 0.9; g.shadowColor = color; g.shadowBlur = T.size * 0.35 * f; g.fillText(s, rx, r.y); g.restore();
      }
      g.globalAlpha = alpha; g.fillText(s, rx, r.y);
    }
  }
  g.restore();
}

/** A transparent HTML stand-in for printed type T at the same place and size. */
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
  const text = T.rows.map(r => r.words.map(wd => wd.runs.map(([s]) => s).join('')).join(' ')).join('\n');
  if (el.textContent !== text) el.textContent = text;
}

/** The screen box of type T (for actors). */
export function typeBox(id, T) {
  const [bx, by, bw, bh] = T.box;
  return { id, x: Math.round(bx), y: Math.round(by), w: Math.round(bw), h: Math.round(bh + T.size * T.mt.desc * 0.5) };
}

/** A small spaced label in capitals (kickers, captions, times): set with setType's defaults for labels. */
export const label = (o) => setType({ weight: 500, bold: 700, track: 0.24, upper: true, balance: false, leading: 1.3, lines: 1, ...o });

/** A time of day as "05:52" from hours (5.87 → 05:52). */
export function clock(hour) {
  const m = Math.floor((((hour % 24) + 24) % 24) * 60 + 1e-6);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Sets a number for counting: every digit in a slot as wide as the widest digit, so the figure
 * does not jump while it counts. `str` is the final text (its length fixes the slots); `show`
 * the text of this frame, right-aligned into the same slots. Returns glyphs [{ ch, x, w }] and
 * the box, at baseline `y`, `align` the whole figure about `x`.
 */
export function setNumber(str, show, { x, y, size, weight = 300, family = DISPLAY(), align = 'left', track = -0.03 }) {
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
/** Draws a number set with setNumber in light. */
export function printNumber(g, N, { alpha = 1, color = '#f4f2ec', burn = 0.3 } = {}) {
  g.save();
  if (burn > 0) { const [x, y, w, h] = N.box; g.globalAlpha = burn * alpha; g.filter = `blur(${N.size * 0.3}px)`; g.fillStyle = '#000'; g.fillRect(x, y - h * 0.1, w, h * 1.2); g.filter = 'none'; }
  g.globalAlpha = alpha; g.font = N.font; g.letterSpacing = `${N.track || 0}em`; g.textBaseline = 'alphabetic'; g.fillStyle = color;
  for (const gl of N.glyphs) if (gl.ch !== ' ') g.fillText(gl.ch, gl.x, N.y);
  g.restore();
}
