/**
 * stick-figure type: the two voices of the look, set as real text over the drawing. The speaker
 * is a clean geometric sans (Jost 700 for what is said, Jost 500 in spaced capitals for kickers
 * and labels, `var(--font)`, so a film font replaces it); the note-taker writes in Caveat 700
 * in the accent ink, a line at a time as if by hand. Text is broken into lines here (measured on
 * a canvas with the same font), so every word's box is known: figures can point at a word and
 * the pen can underline it. `*word*` marks the accent.
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, smooth } from './rig.js';

const ctx = document.createElement('canvas').getContext('2d');

/** The CSS font of a voice at `size` px. */
export function fontOf(voice, size) {
  if (voice === 'note') return `700 ${size}px Caveat, cursive`;
  if (voice === 'label') return `500 ${size}px ${fontFamily("'Jost', sans-serif")}`;
  return `700 ${size}px ${fontFamily("'Jost', sans-serif")}`;
}
const TRACK = { label: 0.14, head: -0.01, note: 0 };

export function measure(voice, size, text) {
  ctx.font = fontOf(voice, size);
  const t = voice === 'label' ? text.toUpperCase() : text;
  return ctx.measureText(t).width + (TRACK[voice] ?? 0) * size * Math.max(0, t.length - (voice === 'label' ? 0 : 1));
}

/** Where the baseline sits below the top of a line box `lh` px high, for a voice at `size`. */
export function baselineOf(voice, size, lh) {
  ctx.font = fontOf(voice, size);
  const m = ctx.measureText('0');
  const asc = m.fontBoundingBoxAscent ?? size * 0.9, desc = m.fontBoundingBoxDescent ?? size * 0.25;
  return (lh - (asc + desc)) / 2 + asc;
}

/** Height of the digits (cap height) of a voice at `size`. */
export function capOf(voice, size) {
  ctx.font = fontOf(voice, size);
  return ctx.measureText('0').actualBoundingBoxAscent ?? size * 0.7;
}

/** Words of a text with their accent flags (`*…*` may span several words). */
export function wordsOf(text) {
  const out = [];
  let accent = false;
  for (const raw of String(text ?? '').replace(/\s+/g, ' ').trim().split(' ')) {
    if (!raw) continue;
    const opens = raw.startsWith('*'), rest = opens ? raw.slice(1) : raw;
    const closes = rest.includes('*');
    const w = raw.replace(/\*/g, '');
    if (w) out.push({ text: w, accent: accent || opens });
    accent = (accent || opens) && !closes;
  }
  return out;
}

/** Greedy line breaking at `size`, lines at most `width` px wide. */
export function breakLines(words, voice, size, width) {
  const space = measure(voice, size, ' ') || size * 0.28;
  const lines = [];
  let cur = [], cw = 0;
  for (const w of words) {
    const ww = measure(voice, size, w.text);
    const nw = cur.length ? cw + space + ww : ww;
    if (cur.length && nw > width) { lines.push({ words: cur, w: cw }); cur = [{ ...w, w: ww }]; cw = ww; }
    else { cur.push({ ...w, w: ww }); cw = nw; }
  }
  if (cur.length) lines.push({ words: cur, w: cw });
  return { lines, space };
}

/**
 * The largest size from `size` down to `min` at which `text` fits `width` in at most `lines`
 * lines (no word wider than the width). Returns {size, lines, space, w, h, lh}.
 */
export function fit(text, { voice = 'head', size, min = size * 0.5, width, lines = 3, lh = 1.08, balance = true }) {
  const words = wordsOf(text);
  let s = size, best = null;
  for (let i = 0; i < 40; i++) {
    const b = breakLines(words, voice, s, width);
    const widest = Math.max(0, ...b.lines.map(l => l.w));
    best = { size: s, ...b, w: widest, lh: s * lh, h: b.lines.length * s * lh };
    if (b.lines.length <= lines && widest <= width + 0.5) break;
    if (s <= min) break;
    s = Math.max(min, s * 0.95);
  }
  // even out the lines: the narrowest measure that keeps the same number of lines
  const n = best.lines.length;
  if (balance && n > 1) {
    let lo = best.w * 0.5, hi = Math.min(width, best.w);
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (breakLines(words, voice, best.size, mid).lines.length > n) lo = mid; else hi = mid;
    }
    const b = breakLines(words, voice, best.size, hi + 0.5);
    if (b.lines.length === n) best = { ...best, ...b, w: Math.max(0, ...b.lines.map(l => l.w)) };
  }
  return best;
}

/**
 * Puts a fitted text into `el` (the element carrying data-prop) at (x, y) = top-left of its
 * box (`align`: left | center | right, x being the left, middle or right edge). Builds one
 * absolutely placed line per line and one span per word, and returns every box in page px:
 * {x, y, w, h, lines: [{el, x, y, w, h, words: [{el, x, y, w, h, accent}]}]}.
 */
export function place(el, F, { x, y, align = 'left', voice = 'head', colour = null, accent = 'var(--accent)' }) {
  colour ??= voice === 'note' ? 'var(--accent)' : voice === 'label' ? 'var(--pencil)' : 'var(--ink)';
  el.textContent = '';
  el.className = `tx tx-${voice}`;
  Object.assign(el.style, {
    position: 'absolute', left: '0px', top: '0px', margin: '0', whiteSpace: 'nowrap',
    font: fontOf(voice, F.size), lineHeight: `${F.lh}px`, color: colour,
    letterSpacing: `${(TRACK[voice] ?? 0)}em`, textTransform: voice === 'label' ? 'uppercase' : 'none',
  });
  if (voice !== 'note') el.style.fontFamily = 'var(--font)';
  const out = { x: Infinity, y, w: 0, h: F.h, lines: [] };
  F.lines.forEach((L, i) => {
    const lx = align === 'center' ? x - L.w / 2 : align === 'right' ? x - L.w : x;
    const ly = y + i * F.lh;
    const line = document.createElement('div');
    Object.assign(line.style, { position: 'absolute', left: `${lx}px`, top: `${ly}px`, whiteSpace: 'nowrap' });
    const words = [];
    let cx = lx;
    L.words.forEach((w, j) => {
      const span = document.createElement('span');
      span.textContent = w.text;
      span.style.display = 'inline-block';
      if (w.accent) span.style.color = accent;
      line.appendChild(span);
      if (j < L.words.length - 1) line.appendChild(document.createTextNode(' '));
      words.push({ el: span, x: cx, y: ly, w: w.w, h: F.lh, accent: w.accent, size: F.size });
      cx += w.w + F.space;
    });
    el.appendChild(line);
    out.lines.push({ el: line, x: lx, y: ly, w: L.w, h: F.lh, words });
    out.x = Math.min(out.x, lx);
    out.w = Math.max(out.w, lx + L.w);
  });
  out.w -= out.x;
  if (!Number.isFinite(out.x)) out.x = x;
  return out;
}

/**
 * Words rising into place one after another from `at` (`per` s apart, `dur` s each), and
 * sinking away again from `out` (0 = they stay). Pure function of time.
 */
export function rise(T, time, { at = 0, per = 0.06, dur = 0.45, out = 0, lift = 0.35 } = {}) {
  let i = 0;
  for (const L of T.lines) for (const w of L.words) {
    let k = smooth(clamp((time - at - i * per) / dur));
    let d = (1 - k) * lift * w.h;
    if (out > 0) { const o = smooth(clamp((time - out - i * 0.02) / 0.4)); k *= 1 - o; d -= o * 0.25 * w.h; }
    w.el.style.opacity = k.toFixed(3);
    w.el.style.transform = `translateY(${d.toFixed(2)}px)`;
    i++;
  }
  return at + i * per + dur;
}

/**
 * Handwriting: each line uncovered from left to right at `cps` characters a second from `at`,
 * the next line when one is done; wiped away from `out`. Returns when the writing ends.
 */
export function write(T, time, { at = 0, cps = 18, out = 0 } = {}) {
  let t0 = at;
  const o = out > 0 ? smooth(clamp((time - out) / 0.35)) : 0;
  for (const L of T.lines) {
    const n = L.words.reduce((s, w) => s + w.el.textContent.length + 1, 0);
    const dur = n / cps;
    const k = clamp((time - t0) / dur);
    const show = k * (1 - o);
    L.el.style.clipPath = show >= 1 ? 'none' : `inset(-30% ${((1 - show) * 100).toFixed(2)}% -30% -2%)`;
    L.el.style.opacity = show <= 0 ? '0' : '1';
    t0 += dur + 0.08;
  }
  return t0;
}

/** Shows or hides a whole text (no motion). */
export function show(T, on) {
  for (const L of T.lines) { L.el.style.opacity = on ? '1' : '0'; L.el.style.clipPath = 'none'; for (const w of L.words) { w.el.style.opacity = on ? '1' : '0'; w.el.style.transform = 'none'; } }
}

/** All accent words of a placed text, in reading order. */
export const accents = T => T.lines.flatMap(L => L.words.filter(w => w.accent));
