/**
 * scratch-film type: letters scratched into the black with a needle, one frame at a time. The
 * face is a tall, narrow hand-drawn capital (Amatic SC); every drawing scratches it again, so
 * each letter sits a hair differently from frame to frame (it boils with the pictures), shows
 * the colour layers of the stock at its edges, and is crossed by the fine striations a needle
 * leaves. A word is scratched in letter by letter, the newest letters brightest; the *accent*
 * word is painted in amber dye and underlined with a scratch. A transparent HTML stand-in
 * (`ghost`) lies over each set of words at the same place and size, so Studio can find and
 * edit them (`data-prop`).
 *
 * `setType({text, x, top, w, max, lines, …})` sets the words and returns rows of runs with
 * their letters' positions; `printType(g, T, d, {at, beat, …})` scratches them in at the pen's
 * time `d.t`.
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, rng, canvas, DYE } from './film.js';
import { scratch, curve } from './scratch.js';

/** The display face (follows the film's font choice in Studio). */
export const DISPLAY = () => fontFamily("'Amatic SC', 'Jost', sans-serif");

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
function measure(s, size, T) {
  M.font = fontOf(size, T.weight, T.family); M.letterSpacing = `${T.track}em`;
  return M.measureText(s).width;
}
const partW = (parts, size, T) => parts.reduce((s, [p]) => s + measure(p, size, T), 0);
function metrics(weight, family) {
  M.font = fontOf(100, weight, family); M.letterSpacing = '0em';
  const H = M.measureText('H'), g = M.measureText('gjpy');
  return { cap: H.actualBoundingBoxAscent / 100, desc: g.actualBoundingBoxDescent / 100, asc: M.measureText('ÄÖÜ').actualBoundingBoxAscent / 100 };
}
function wrap(ws, size, w, T) {
  const space = measure(' ', size, T);
  const lines = []; let cur = [], cw = 0;
  for (const word of ws) {
    const ww = partW(word.parts, size, T);
    if (cur.length && cw + space + ww > w) { lines.push(cur); cur = [word]; cw = ww; } else { cw += (cur.length ? space : 0) + ww; cur.push(word); }
  }
  if (cur.length) lines.push(cur);
  return lines;
}
const lineW = (line, size, T) => line.reduce((s, word, k) => s + (k ? measure(' ', size, T) : 0) + partW(word.parts, size, T), 0);

/**
 * Sets text in a box: left edge (or centre, or right edge) `x`, top of the capitals `top`, width
 * `w`, size `max` px shrinking to `min` until it fits in `lines`. Returns `{ size, pitch, rows:
 * [{ y (baseline), x, w, words: [{ i, runs: [[s, em, x, w, chars: [[ch, x]]]] }] }], box: [x, y,
 * w, h], n (words) }`.
 */
export function setType({ text, x, top, w, max, min = max * 0.5, lines: most = 2, align = 'left', leading = 0.96, weight = 700, family = DISPLAY(), track = 0.03, balance = true }) {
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
  const mt = metrics(weight, family), pitch = size * leading;
  const space = measure(' ', size, T);
  let n = 0;
  const rows = L.map((line, i) => {
    const lw = lineW(line, size, T);
    let lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
    const wordsOut = [];
    line.forEach((word, k) => {
      if (k) lx += space;
      const rr = [];
      for (const [s, em] of word.parts) {
        const pw = measure(s, size, T), chars = [];
        let pre = '';
        for (const ch of s) { chars.push([ch, lx + (pre ? measure(pre, size, T) : 0)]); pre += ch; }
        rr.push([s, em, lx, pw, chars]); lx += pw;
      }
      wordsOut.push({ i: n++, runs: rr });
    });
    return { y: top + size * mt.cap + i * pitch, x: align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x, w: lw, words: wordsOut };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, size, pitch, weight, family, track, align, x, top, mt, rows, n, lines: L.length, box: [left, top, tw, rows.length ? (rows.length - 1) * pitch + size * mt.cap : 0] };
}

// the layer the letters are scratched on before they go into the frame
let layer = null;
function layerFor(g) {
  const W = g.canvas.width, H = g.canvas.height;
  if (!layer || layer.width !== W || layer.height !== H) layer = canvas(W, H);
  return layer.getContext('2d');
}

/** Scratches one letter at (x, baseline y): its fringe, its light, a little off from the last drawing. */
function letter(c, ch, x, y, size, font, R, { color, fringe, fresh }) {
  const dx = (R() - 0.5) * 0.035 * size, dy = (R() - 0.5) * 0.04 * size, rot = (R() - 0.5) * 0.06, sc = (1 + (R() - 0.5) * 0.05) * (fresh ? 1.06 : 1);
  c.save();
  c.translate(x + dx, y + dy - size * 0.3); c.rotate(rot); c.scale(sc, sc); c.translate(0, size * 0.3);
  c.font = font;
  if (fringe) {
    c.globalAlpha = 0.55; c.fillStyle = fringe[1]; c.fillText(ch, size * 0.03, size * 0.018);
    c.globalAlpha = 0.9; c.fillStyle = fringe[0]; c.fillText(ch, -size * 0.014, -size * 0.008);
  }
  c.globalAlpha = 1; c.fillStyle = fresh ? '#fffaf0' : color; c.fillText(ch, 0, 0);
  c.restore();
}
const FR = { warm: ['#ffd27a', '#e3532f'], cool: ['#9fe6ec', '#5f5bea'], rose: ['#ffb0c8', '#c0306a'], none: null };

/** Fine striations a needle leaves: short thin gaps across the letters in the box, never quite parallel. */
function striate(c, box, size, R) {
  const [x, y, w, h] = box;
  c.save(); c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#000'; c.lineCap = 'round';
  const n = Math.round((w * h) / (size * size) * 9);
  for (let k = 0; k < n; k++) {
    const px = x + R() * w, py = y + R() * h, a = -0.35 + (R() - 0.5) * 0.6, l = size * (0.05 + R() * 0.2);
    c.globalAlpha = 0.3 + R() * 0.45; c.lineWidth = Math.max(1, size * (0.006 + R() * 0.01));
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke();
  }
  c.restore();
}

/**
 * Scratches type T into the frame `g` with the pen `d` (its time `d.t` on twos): word i is
 * scratched in from `at + i * beat`, letter by letter (`write` s apart); with `out`, the words
 * go again in the same order, `outBeat` apart. `color` the light, `accent` the dye of *accent*
 * words (underlined), `fringe` the colour layers at the edges.
 */
export function printType(g, T, d, { at = 0, beat = 0, out = 0, outBeat = 0.05, color = DYE.light, accent = DYE.amber, fringe = 'warm', alpha = 1, write = 0.035, underline = true } = {}) {
  if (alpha <= 0) return;
  const t = d.t, c = layerFor(g), [bx, by, bw, bh] = T.box, pad = T.size * 0.6;
  const box = [Math.floor(bx - pad), Math.floor(by - pad), Math.ceil(bw + 2 * pad), Math.ceil(bh + T.size * T.mt.desc + 2 * pad)];
  c.clearRect(...box);
  c.textBaseline = 'alphabetic'; c.letterSpacing = '0em';
  const font = fontOf(T.size, T.weight, T.family), unders = [];
  let any = false;
  for (const r of T.rows) for (const wd of r.words) {
    const start = at + wd.i * beat;
    if (t < start - 1e-6 || (out > 0 && t >= out + wd.i * outBeat)) continue;
    let j = 0;
    for (const [s, em, rx, rw, chars] of wd.runs) {
      let shown = 0;
      for (const [ch, cx] of chars) {
        const appear = start + j * write; j++;
        if (t < appear - 1e-6) continue;
        shown++;
        if (ch === ' ') continue;
        const R = rng(`${T.text}:${wd.i}:${j}:${d.step}`);
        letter(c, ch, cx, r.y, T.size, font, R, { color: em ? accent : color, fringe: FR[em ? 'warm' : fringe], fresh: t - appear < 0.12 });
        any = true;
      }
      if (em && underline && shown === chars.length) unders.push([rx, r.y + T.size * 0.12, rw]);
    }
  }
  if (!any) return;
  striate(c, box, T.size, rng(`${T.text}:st:${d.step}`));
  g.save(); g.globalAlpha = alpha; g.drawImage(layer, box[0], box[1], box[2], box[3], box[0], box[1], box[2], box[3]); g.restore();
  for (const [ux, uy, uw] of unders) {
    scratch(g, curve([[ux - T.size * 0.05, uy + T.size * 0.02], [ux + uw * 0.5, uy - T.size * 0.03], [ux + uw + T.size * 0.08, uy + T.size * 0.01]], { every: Math.max(3, T.size * 0.05) }), d, { w: Math.max(1.2, T.size * 0.045), fringe: 'warm', light: accent, alpha, key: `ul${ux | 0}`, gaps: 0.1 });
  }
}

/** A transparent HTML stand-in for scratched type T at the same place and size. */
export function ghost(el, T) {
  if (!el) return;
  const lead = (T.pitch - (T.mt.asc + T.mt.desc) * T.size) / 2 + T.mt.asc * T.size;
  el.style.fontSize = `${T.size}px`;
  el.style.lineHeight = `${T.pitch}px`;
  el.style.fontFamily = T.family;
  el.style.fontWeight = T.weight;
  el.style.letterSpacing = `${T.track}em`;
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

/** A small line (kickers, labels, the thanks): one line, spaced a little wider. */
export const label = o => setType({ track: 0.1, balance: false, lines: 1, ...o });

/**
 * Sets a number for counting: every digit in a slot as wide as the widest digit, so the figure
 * does not jump while it counts. `str` is the final text (its length fixes the slots); `show`
 * the text of this frame, right-aligned into the same slots.
 */
export function setNumber(str, show, { x, y, size, weight = 700, family = DISPLAY(), align = 'left', track = 0.02 }) {
  M.font = fontOf(size, weight, family); M.letterSpacing = `${track}em`;
  const dw = Math.max(...'0123456789'.split('').map(ch => M.measureText(ch).width));
  const slots = [...str].map(ch => (/\d/.test(ch) ? dw : M.measureText(ch).width));
  const total = slots.reduce((a, b) => a + b, 0);
  let lx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const chars = [...show.padStart(str.length, ' ')].slice(-str.length);
  const glyphs = chars.map((ch, i) => { const w = slots[i], cw = M.measureText(ch).width; const gx = lx + (w - cw) / 2; lx += w; return { ch, x: gx, w: cw }; });
  const cap = M.measureText('0').actualBoundingBoxAscent;
  const left = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  return { glyphs, size, weight, family, y, box: [left, y - cap, total, cap], font: fontOf(size, weight, family) };
}
/** Scratches a number set with setNumber; digits that just changed are fresh and bright. */
export function printNumber(g, N, d, { color = DYE.light, fringe = 'warm', alpha = 1, fresh = [] } = {}) {
  const c = layerFor(g), [bx, by, bw, bh] = N.box, pad = N.size * 0.4;
  const box = [Math.floor(bx - pad), Math.floor(by - pad), Math.ceil(bw + 2 * pad), Math.ceil(bh + 2 * pad)];
  c.clearRect(...box); c.textBaseline = 'alphabetic'; c.letterSpacing = '0em';
  N.glyphs.forEach((gl, i) => {
    if (gl.ch === ' ') return;
    letter(c, gl.ch, gl.x, N.y, N.size, N.font, rng(`num:${i}:${gl.ch}:${d.step}`), { color, fringe: FR[fringe], fresh: fresh.includes(i) });
  });
  striate(c, box, N.size, rng(`num:st:${d.step}`));
  g.save(); g.globalAlpha = alpha; g.drawImage(layer, box[0], box[1], box[2], box[3], box[0], box[1], box[2], box[3]); g.restore();
}
