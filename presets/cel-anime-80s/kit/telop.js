/**
 * Type over the film: the title cel (the logo in three stacked copies: an outer magenta line, a
 * dark keyline and a two-tone fill), telops (subtitles), tags and labels. All of it is HTML with
 * `data-prop`, laid over the canvas and woven with it; lines are set here, measured with the
 * fonts, so every copy breaks the same way.
 */
import { metrics } from './cel.js';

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
function table(ws, font, upper) {
  ctx.font = font;
  const wd = ws.map(o => ctx.measureText(upper ? o.w.toUpperCase() : o.w).width / 100);
  const sp = ctx.measureText(' ').width / 100;
  const n = ws.length;
  const lineW = (i, j) => { let s = 0; for (let k = i; k < j; k++) s += wd[k] + (k > i ? sp : 0); return s; };
  // best[i][l]: the narrowest widest line for words i.. in l lines
  const memo = new Map();
  const best = (i, l) => {
    if (i >= n) return { w: 0, cuts: [] };
    const key = i * 16 + l;
    if (memo.has(key)) return memo.get(key);
    let r = { w: lineW(i, n), cuts: [n] };
    if (l > 1) for (let j = i + 1; j < n; j++) {
      const rest = best(j, l - 1), w = Math.max(lineW(i, j), rest.w);
      if (w < r.w - 1e-6) r = { w, cuts: [j, ...rest.cuts] };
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
export function breakLines(ws, max, font, fit, upper = false) {
  const { best, n } = table(ws, font, upper);
  if (!n) return { lines: [], width: 0 };
  let l = 1, b = best(0, 1);
  while (l < max && b.w > fit) { l++; b = best(0, l); }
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

const lineHtml = ws => ws.map((o, i) => (o.a ? `<em>${esc(o.w)}</em>` : esc(o.w)) + (i < ws.length - 1 ? ' ' : '')).join('').replace(/<\/em> <em>/g, ' ');
const spanHtml = ws => ws.map((o, i) => `<span class="word">${o.a ? `<em>${esc(o.w)}</em>` : esc(o.w)}</span>` + (i < ws.length - 1 ? ' ' : '')).join('');

/**
 * Sets the title cel in `stack` (a .logo-stack holding .logo-out, .logo-key, .logo-fill
 * [data-prop] and .logo-sheen): the size that fits `width` px in at most `lines` lines, no
 * larger than `size`. Returns { size, w, h, lines }.
 */
export function setLogo(stack, text, { size, width, lines = 2, min = size * 0.4 }) {
  const ws = words(text);
  const b = breakLines(ws, lines, "italic 900 100px 'Kanit'", width / size, true);
  const s = Math.max(min, Math.min(size, (width / Math.max(0.01, b.width)) * 0.97));
  const html = b.lines.map(l => `<span class="ln">${lineHtml(l)}</span>`).join('');
  stack.style.fontSize = `${s.toFixed(1)}px`;
  for (const el of stack.children) if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  const lh = 0.92;
  return { size: s, w: b.width * s, h: b.lines.length * lh * s, lines: b.lines.length };
}

/** The size and box setLogo() would give, without touching the page. */
export function logoSize(text, { size, width, lines = 2, min = size * 0.4 }) {
  const ws = words(text);
  const b = breakLines(ws, lines, "italic 900 100px 'Kanit'", width / size, true);
  const s = Math.max(min, Math.min(size, (width / Math.max(0.01, b.width)) * 0.97));
  return { size: s, w: b.width * s, h: b.lines.length * 0.92 * s, lines: b.lines.length };
}

/**
 * Sets a telop (subtitle) in `el`: balanced lines of Jost bold at the size that fits `width`
 * in `lines` lines, at most `size`. Returns { size, w, h }.
 */
export function setTelop(el, text, { size, width, lines = 2, min = size * 0.5, lh = 1.12, spans = false, font = "700 100px 'Jost'" }) {
  const ws = words(text);
  const b = breakLines(ws, lines, font, width / size);
  const s = Math.max(min, Math.min(size, (width / Math.max(0.01, b.width)) * 0.96));
  const html = b.lines.map(l => `<span class="ln">${spans ? spanHtml(l) : lineHtml(l)}</span>`).join('');
  if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  el.style.fontSize = `${s.toFixed(1)}px`;
  el.style.lineHeight = String(lh);
  return { size: s, w: b.width * s, h: b.lines.length * lh * s, words: ws };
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

/** The cap height of the display face per px, for aligning the logo to the picture. */
export const capOf = face => metrics()[face].cap;
