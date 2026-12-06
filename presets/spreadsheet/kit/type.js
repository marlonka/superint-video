// Words in the sheet: a prop's words with their accent marks, set in a cell or a merged block at
// the largest size that fits, drawn whole or letter by letter as they are typed, the accent in
// vermilion over a tinted fill. Geist for words, JetBrains Mono for numbers, addresses and
// formulas (both from the tool's own library). Canvas2D in sheet units.
import { clamp01 } from './kit.js';

export const FONT = "'Geist', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace";
export const font = (px, weight = 600, mono = false) => `${weight} ${px}px ${mono ? MONO : FONT}`;
export const INK = '#1b1f24', ACCENT = '#f0441b', MARK = 'rgba(255,214,196,.95)';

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
export function setText(g, value, { w, size, min = size * .45, lines = 3, weight = 700, lead = 1.1, balance = true, mono = false }) {
  const W = words(value);
  const wrap = (px, width) => {
    g.font = font(px, weight, mono);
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
  return { size: px, lead, weight, mono, lines: ls, w: Math.max(0, ...ls.map(l => l.w)), h: px * lead * (ls.length - 1) + px * 1.05, chars, n: W.length };
}

/**
 * Draws set text with its box's top-left at (x, y). `chars` shows the first characters (typing),
 * `upto` the first words (the last fades in); `accent` colours accent words and `mark` (0..1)
 * sweeps the highlighter under them. Returns the words' boxes, with `.caret` where typing stands.
 */
export function drawText(g, T, x, y, { color = INK, accent = ACCENT, mark = 0, markColor = MARK, align = 'left', upto = Infinity, chars = Infinity, width = T.w } = {}) {
  g.font = font(T.size, T.weight, T.mono); g.textBaseline = 'alphabetic';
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
export function line(g, text, x, y, { size, w = Infinity, weight = 600, color = INK, align = 'left', track = 0, chars = Infinity, mono = false }) {
  let px = size; g.font = font(px, weight, mono);
  const measure = s => g.measureText(s).width + track * px * Math.max(0, s.length - 1);
  while (measure(text) > w && px > size * .4) { px *= .95; g.font = font(px, weight, mono); }
  const tw = measure(text), ox = align === 'center' ? -tw / 2 : align === 'right' ? -tw : 0, shown = text.slice(0, Math.max(0, Math.floor(chars)));
  g.fillStyle = color; g.textBaseline = 'alphabetic';
  if (track) { let cx = x + ox; for (const ch of shown) { g.fillText(ch, cx, y + px * .82); cx += g.measureText(ch).width + track * px; } }
  else g.fillText(shown, x + ox, y + px * .82);
  return { x: x + ox, y, w: tw, h: px * 1.05, size: px, end: x + ox + measure(shown) };
}

/** The sheet's language: English when the scene's <html lang> starts with "en", else German. */
export const english = () => (document.documentElement.lang || 'de').startsWith('en');
/**
 * A number as written in a prop: its value and decimals, or null. German writes "4,2" and
 * "12.500", English "4.2" and "12,500"; a lone separator before exactly three digits groups.
 */
export function parseNumber(text) {
  let t = String(text ?? '').trim().replace(/[\s\u00a0]/g, '');
  if (!/^-?[\d.,]+$/.test(t)) return null;
  const en = english(), dec = en ? '.' : ',', grp = en ? ',' : '.';
  const parts = t.split(dec);
  if (parts.length > 2) return null;
  let [int, frac = ''] = parts;
  const v = parseFloat(int.split(grp).join('') + (frac ? '.' + frac : ''));
  return Number.isFinite(v) ? { value: v, decimals: frac.length } : null;
}
/** A value written in the sheet's language (decimal comma in German, groups of three). */
export const formatNumber = (v, decimals = 0) => v.toLocaleString(english() ? 'en-GB' : 'de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
