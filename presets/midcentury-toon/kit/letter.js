/**
 * The lettering of midcentury-toon: Jost, a geometric sans of the period's kind, its bold in
 * capitals for titles, numbers and the *accented* word, its medium for what is said on boards,
 * signs and labels, and Damion, a brush script, for the little words that introduce (a kicker,
 * a caption, "Ende"); all of it HTML with `data-prop` over the picture. Lines are broken here, measured with the font, as evenly as
 * the widths allow, so a screen or a sign can be drawn round the text it holds.
 */

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ctx = document.createElement('canvas').getContext('2d');

/** Words of a text with their accent flag (`*word*` marks an accent, across words too). */
export function words(text) {
  const out = [];
  let acc = false;
  for (const raw of String(text ?? '').split(/\s+/).filter(Boolean)) {
    // a star may close before trailing punctuation: *eine Geschichte*.
    const m = raw.match(/^([„"'(«»]*)(\*?)(.*?)(\*?)([.,:;!?…"'“”»«)]*)$/u);
    const [, lead, open, body, close, tail] = m || ['', '', '', raw, '', ''];
    const a = acc || open === '*';
    out.push({ w: lead + body + tail, a });
    acc = a && close !== '*';
  }
  return out;
}

/**
 * Breaks words into at most `max` lines as evenly as the widths allow (the widest line as narrow
 * as possible) for `font` (a canvas font at size 100). Returns lines of words and the widest
 * line's width per px of size.
 */
export function balance(ws, max, font, upper = false) { return balanceAll(ws, max, font, upper); }
function table(ws, font, upper, accent = font, ls = 0) {
  // accented words are set in the display face: measure them in it; `ls` is the letter spacing
  // per px of size, added after every letter as the browser does
  const wd = ws.map(o => { ctx.font = o.a ? accent : font; return ctx.measureText(upper ? o.w.toUpperCase() : o.w).width / 100 + ls * [...o.w].length; });
  ctx.font = font;
  const sp = ctx.measureText(' ').width / 100 + ls;
  const n = ws.length;
  const lineW = (i, j) => { let s = 0; for (let k = i; k < j; k++) s += wd[k] + (k > i ? sp : 0); return s; };
  // best[i][l]: the narrowest widest line for words i.. in l lines; between equals, the one whose
  // shortest line is longest (no word left alone on a line)
  const memo = new Map();
  const best = (i, l) => {
    if (i >= n) return { w: 0, m: Infinity, cuts: [] };
    const key = i * 16 + l;
    if (memo.has(key)) return memo.get(key);
    const all = lineW(i, n);
    let r = { w: all, m: all, cuts: [n] };
    if (l > 1) for (let j = i + 1; j < n; j++) {
      const rest = best(j, l - 1), lw = lineW(i, j), w = Math.max(lw, rest.w), m = Math.min(lw, rest.m);
      if (w < r.w - 1e-6 || (Math.abs(w - r.w) <= 1e-6 + r.w * 0.004 && m > r.m + 1e-6)) r = { w, m, cuts: [j, ...rest.cuts] };
    }
    memo.set(key, r);
    return r;
  };
  return { best, n };
}

/**
 * Breaks words into the fewest lines (at most `max`) in which the widest line fits `fit`
 * (width per px of size, for the size wanted), balanced; more lines only when needed.
 */
export function breakLines(ws, max, font, fit, upper = false, accent = font, ls = 0) {
  const { best, n } = table(ws, font, upper, accent, ls);
  if (!n) return { lines: [], width: 0 };
  // one more line only while it makes the widest line narrower (a word wider than the box stays
  // on a line of its own and the rest is not split for nothing)
  let l = 1, b = best(0, 1);
  while (l < max && b.w > fit) { const nb = best(0, l + 1); if (nb.w >= b.w - 1e-6) break; l++; b = nb; }
  const lines = []; let i = 0;
  for (const c of b.cuts) { lines.push(ws.slice(i, c)); i = c; }
  return { lines, width: b.w };
}
function balanceAll(ws, max, font, upper) {
  const { best, n } = table(ws, font, upper);
  if (!n) return { lines: [], width: 0 };
  const b = best(0, Math.max(1, max));
  const lines = []; let i = 0;
  for (const c of b.cuts) { lines.push(ws.slice(i, c)); i = c; }
  return { lines, width: b.w };
}

/** The family the lettering is set in: the film's font when one is chosen, else Jost. */
const familyOf = el => (el && getComputedStyle(el).fontFamily) || "'Jost'";
/** The heaviest weight of the face: titles, numbers and the accented word. */
export const BOLD = 700;
/** The letter spacing of `el` per px of its size (the kicker's tracking), 0 when normal. */
function spacingOf(el) {
  if (!el) return 0;
  const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), ls = parseFloat(cs.letterSpacing);
  return fs > 0 && Number.isFinite(ls) ? ls / fs : 0;
}

/** Every letter in its own span (`.ch`, numbered in `data-i`), words kept whole on a line. */
const letterHtml = (ws, n0 = 0) => {
  let i = n0;
  return ws.map((o, j) => `<span class="word">${[...o.w].map(c => `<span class="ch${o.a ? ' acc' : ''}" data-i="${i++}">${esc(c)}</span>`).join('')}</span>` + (j < ws.length - 1 ? ' ' : '')).join('');
};
const lineHtml = ws => ws.map((o, i) => (o.a ? `<em>${esc(o.w)}</em>` : esc(o.w)) + (i < ws.length - 1 ? ' ' : '')).join('').replace(/<\/em> <em>/g, ' ');
const spanHtml = ws => ws.map((o, i) => `<span class="word">${o.a ? `<em>${esc(o.w)}</em>` : esc(o.w)}</span>` + (i < ws.length - 1 ? ' ' : '')).join('');

/**
 * Sets a display line (a title, a number) in `el`, in its bold: the size that fits `width`
 * px in at most `lines` lines, no larger than `size`. Returns { size, w, h, lines }.
 */
export function setDisplay(el, text, { size, width, lines = 2, min = size * 0.4, lh = 1.0, upper = false, weight = BOLD, spans = false, letters = false }) {
  const ws = words(text);
  const b = breakLines(ws, lines, `${weight} 100px ${familyOf(el)}`, width / size, upper, undefined, spacingOf(el));
  const s = Math.max(min, Math.min(size, (width / Math.max(0.01, b.width)) * 0.97));
  let n = 0;
  const html = b.lines.map(l => {
    const h = letters ? letterHtml(l, n) : spans ? spanHtml(l) : lineHtml(l);
    n += l.reduce((a, o) => a + [...o.w].length, 0);
    return `<span class="ln">${h}</span>`;
  }).join('');
  el.style.fontSize = `${s.toFixed(1)}px`;
  el.style.lineHeight = String(lh);
  if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  return { size: s, w: b.width * s, h: b.lines.length * lh * s, lines: b.lines.length };
}

/**
 * Sets what is said on a board or a sign in `el`: balanced lines of Jost at `weight` at the
 * size that fits `width` in `lines` lines, at most `size`; accents in the bold. Returns
 * { size, w, h, lines, words }.
 */
export function setLines(el, text, { size, width, lines = 3, min = size * 0.5, lh = 1.1, spans = false, weight = 520, upper = false }) {
  const ws = words(text);
  const fam = familyOf(el), font = `${weight} 100px ${fam}`;
  const b = breakLines(ws, lines, font, width / size, upper, `${BOLD} 100px ${fam}`, spacingOf(el));
  const s = Math.max(min, Math.min(size, (width / Math.max(0.01, b.width)) * 0.96));
  const html = b.lines.map(l => `<span class="ln">${spans ? spanHtml(l) : lineHtml(l)}</span>`).join('');
  if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  el.style.fontSize = `${s.toFixed(1)}px`;
  el.style.lineHeight = String(lh);
  return { size: s, w: b.width * s, h: b.lines.length * lh * s, lines: b.lines.length, words: ws };
}

/**
 * When each word of `text` is spoken, at `cps` letters a second from `at` (the same clock as
 * speech() in rig.js): the start time of every word.
 */
export function wordTimes(text, at = 0, cps = 15) {
  const out = []; let n = 0;
  for (const o of words(text)) { out.push(at + n / cps); n += o.w.length + 1; }
  return out;
}

/** Plain text into an element once (tags, labels). */
export function setText(el, text) {
  const t = String(text ?? '');
  if (el.dataset.t !== t) { el.textContent = t; el.dataset.t = t; }
}

/** The cap height of Jost at `weight` per px of size. */
export function capOf(weight = BOLD) {
  ctx.font = `${weight} 100px 'Jost'`;
  return ctx.measureText('H').actualBoundingBoxAscent / 100;
}
