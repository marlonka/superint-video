// Words in the app: a prop's words with their accent marks, set in a box at the largest size that
// fits, drawn whole, word by word or letter by letter as they are typed, with the accent in the
// app's iris and a sweep of the highlighter under it. Nunito for every word (from the tool's own
// library). Canvas2D in window units.
import { clamp01 } from './kit.js';

export const FONT = "'Nunito', system-ui, sans-serif";
export const font = (px, weight = 700) => `${weight} ${px}px ${FONT}`;
export const INK = '#1d1b2e', IRIS = '#5b4cf0', MARK = 'rgba(255,197,61,.55)';

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

/** A prop's words with their accent marks: "the *red* word" → [{ t, accent }]. */
export function words(value) {
  const out = []; let on = false;
  for (const raw of String(value ?? '').split(/\s+/).filter(Boolean)) {
    // an accent opens at a leading * and closes at a * before trailing punctuation ("*Klick*,")
    let t = raw, a = on;
    if (/^[^\p{L}\p{N}]*\*/u.test(t)) { a = true; on = true; }
    if (/\*[^\p{L}\p{N}]*$/u.test(t) && (t.indexOf('*') !== t.lastIndexOf('*') || !/^[^\p{L}\p{N}]*\*/u.test(t))) on = false;
    t = t.replace(/\*/g, '');
    if (t) out.push({ t, accent: a });
  }
  return out;
}
export const plain = value => String(value ?? '').replace(/\*/g, '');

/**
 * Sets a prop's words in a box: the largest size from `size` down to `min` at which they fit in
 * `lines` lines of width `w`, the lines balanced. Returns { size, lead, lines: [{ words: [{ t,
 * accent, x, w }], w }], w, h, chars }; positions are relative to the box's top-left.
 */
export function setText(g, value, { w, size, min = size * .45, lines = 3, weight = 800, lead = 1.1, balance = true }) {
  const W = words(value);
  const wrap = (px, width) => {
    g.font = font(px, weight);
    const sp = g.measureText(' ').width, out = [];
    let cur = [], x = 0;
    for (const wd of W) {
      const ww = g.measureText(wd.t).width;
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
  const ls = L.map(l => ({ words: l, w: l.length ? l[l.length - 1].x + l[l.length - 1].w : 0 }));
  const chars = W.reduce((a, wd) => a + wd.t.length + 1, 0) - (W.length ? 1 : 0);
  return { size: px, lead, weight, lines: ls, w: Math.max(0, ...ls.map(l => l.w)), h: px * lead * (ls.length - 1) + px * 1.05, chars, n: W.length };
}

/**
 * Draws set text with its box's top-left at (x, y). `chars` shows the first characters (typing),
 * `upto` the first words (the last fades in); `accent` colours accent words and `mark` (0..1)
 * sweeps the highlighter under them. Returns the words' boxes, with `.caret` where typing stands.
 */
export function drawText(g, T, x, y, { color = INK, accent = IRIS, mark = 0, markColor = MARK, align = 'left', upto = Infinity, chars = Infinity, width = T.w } = {}) {
  g.font = font(T.size, T.weight); g.textBaseline = 'alphabetic';
  const boxes = []; let k = 0, c = 0, caret = null;
  T.lines.forEach((l, j) => {
    const ox = align === 'center' ? (width - l.w) / 2 : align === 'right' ? width - l.w : 0;
    const top = y + j * T.size * T.lead, by = top + T.size * .82;
    for (const wd of l.words) {
      const bx = x + ox + wd.x, a = clamp01(upto - k), n = Math.max(0, Math.min(wd.t.length, Math.floor(chars - c)));
      boxes.push({ x: bx, y: top, w: wd.w, h: T.size * 1.05, accent: wd.accent });
      if (a > 0 && n > 0) {
        const s = n < wd.t.length ? wd.t.slice(0, n) : wd.t, sw = n < wd.t.length ? g.measureText(s).width : wd.w;
        if (wd.accent && mark > 0) {
          g.fillStyle = markColor;
          rr(g, bx - T.size * .07, by - T.size * .5, (sw + T.size * .14) * clamp01(mark), T.size * .62, T.size * .12); g.fill();
        }
        g.globalAlpha *= a; g.fillStyle = wd.accent ? accent : color; g.fillText(s, bx, by); g.globalAlpha /= a;
        caret = { x: bx + sw, y: top, h: T.size * 1.05 };
      }
      c += wd.t.length + 1; k++;
    }
  });
  const l0 = T.lines[0], x0 = !l0 ? x : align === 'center' ? x + (width - l0.w) / 2 : align === 'right' ? x + width - l0.w : x;
  boxes.caret = caret ?? { x: x0, y, h: T.size * 1.05 };
  return boxes;
}
/** The bounds of a run of word boxes. */
export function boundsOf(boxes) {
  if (!boxes.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
  const x1 = Math.max(...boxes.map(b => b.x + b.w)), y1 = Math.max(...boxes.map(b => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** One line of text fitted to a width (shrinks, never wraps), top-left at (x, y). Returns its box. */
export function line(g, text, x, y, { size, w = Infinity, weight = 700, color = INK, align = 'left', track = 0, chars = Infinity }) {
  let px = size; g.font = font(px, weight);
  const measure = s => g.measureText(s).width + track * px * Math.max(0, s.length - 1);
  while (measure(text) > w && px > size * .4) { px *= .95; g.font = font(px, weight); }
  const tw = measure(text), ox = align === 'center' ? -tw / 2 : align === 'right' ? -tw : 0, shown = text.slice(0, Math.max(0, Math.floor(chars)));
  g.fillStyle = color; g.textBaseline = 'alphabetic';
  if (track) { let cx = x + ox; for (const ch of shown) { g.fillText(ch, cx, y + px * .82); cx += g.measureText(ch).width + track * px; } }
  else g.fillText(shown, x + ox, y + px * .82);
  return { x: x + ox, y, w: tw, h: px * 1.05, size: px, end: x + ox + measure(shown) };
}

/** A number as written in a prop ("4,2", "12.500"): its value and decimals, or null. */
export function parseNumber(text) {
  const t = String(text ?? '').trim().replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(t)) return null;
  const [int, dec = ''] = t.split(',');
  const v = parseFloat(int.replace(/\./g, '') + (dec ? '.' + dec : ''));
  return Number.isFinite(v) ? { value: v, decimals: dec.length } : null;
}
/** A value written the way the prop wrote it (decimal comma, groups of three). */
export const formatNumber = (v, decimals = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
/** A colour between two hex colours, t 0..1. */
export function mixColor(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b), k = clamp01(t);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
