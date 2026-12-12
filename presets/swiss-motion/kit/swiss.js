/**
 * swiss-motion medium: a poster in the International Typographic Style that sets itself.
 *
 * A scene composes on a modular grid (`grid()`): margins, columns, rows and one gutter for the
 * format. While a poster is being set, the grid shows as non-repro blue construction lines
 * (`guides()`), the way the grid sheet showed under a paste-up; they leave before the poster
 * is done. Fields, rules, squares and circles are drawn on a Canvas2D sheet; type is HTML over
 * it, set in lines that rise out of their own baseline (`setLines()`, `showLines()`); a static
 * fibre layer (`grain()`) lies over both, so the whole frame reads as one printed sheet.
 * Motion keeps a beat (120 BPM): things arrive on eighths and quarters, move only along the
 * grid's lines, and land exactly (`ramp()` with the snap easing).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** One beat at 120 BPM, in seconds. Entrances fall on eighths (BEAT / 2). */
export const BEAT = 0.5;

/** Easings: `outExpo` is the snap that lands things exactly; `inQuart` takes them away. */
export const E = {
  linear: t => t,
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: t => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  inOutExpo: t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  outQuart: t => 1 - Math.pow(1 - t, 4),
  inQuart: t => t ** 4,
  inOutQuart: t => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};

/** 0→1 from `at` over `dur` seconds (default: the snap). */
export function ramp(time, at, dur = 0.5, easing = E.outExpo) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** In at `at`, out at `out` (0 = stays): 0→1, then 1→0. */
export function life(time, at, out = 0, { dur = 0.55, outDur = 0.4, easeIn = E.outExpo, easeOut = E.inQuart } = {}) {
  const k = ramp(time, at, dur, easeIn);
  return out > 0 ? Math.min(k, 1 - ramp(time, out, outDur, easeOut)) : k;
}

// ---------------------------------------------------------------- the sheet

/** The theme's colours (paper, ink, red, grey, guide). */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return { paper: v('paper', '#f2f0ea'), ink: v('ink', '#141414'), red: v('red', '#e2261c'), grey: v('grey', '#8d8a83'), guide: v('guide', '#5b9fd6') };
}

/**
 * The modular grid for a format: 12 × 6 modules in 16:9, 6 × 10 in 9:16, 8 × 8 in 1:1, 6 vmin
 * margins and a 2 vmin gutter. `x(i)`, `xr(i)` are column i's left and right edges, `y(j)`,
 * `yb(j)` row j's top and bottom (0-based); `sw(n)`, `sh(n)` the width of n columns and the
 * height of n rows, gutters included.
 */
export function grid(width, height, { cols, rows, margin = 6, gutter = 2 } = {}) {
  const u = Math.min(width, height) / 100, a = width / height;
  const wide = a > 1.2, tall = a < 0.8;
  cols ??= wide ? 12 : tall ? 6 : 8;
  rows ??= wide ? 6 : tall ? 10 : 8;
  const m = margin * u, gut = gutter * u;
  const cw = (width - 2 * m - gut * (cols - 1)) / cols, rh = (height - 2 * m - gut * (rows - 1)) / rows;
  const x = i => m + i * (cw + gut), y = j => m + j * (rh + gut);
  return {
    w: width, h: height, u, wide, tall, cols, rows, m, gut, cw, rh, x, y,
    xr: i => x(i) + cw, yb: j => y(j) + rh,
    sw: n => n * cw + (n - 1) * gut, sh: n => n * rh + (n - 1) * gut,
  };
}

/**
 * Sets up the sheet for one scene; call once from the first render. Returns
 * {g, C, G, w, h, u, begin}: `begin(field)` clears the frame to the paper (or a field colour)
 * and returns the context.
 */
export function sheet(canvas, { width, height, seed = 'swiss' } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const C = tokens(), G = grid(width, height);
  return {
    g, C, G, w: width, h: height, u: G.u, seed,
    begin(field = C.paper) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = field; g.fillRect(0, 0, width, height);
      return g;
    },
  };
}

/**
 * The paper's fibre and formation, drawn once into a canvas that lies over the whole frame in
 * multiply: darker only, faint, and still, because paper does not move.
 */
export function grain(canvas, { width, height, seed = 'paper', strength = 1 } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const u = Math.min(width, height) / 100;
  g.fillStyle = '#fff'; g.fillRect(0, 0, width, height);
  // formation: a faint, fine cloud (big blotches read as dirt on an empty sheet)
  for (let i = 0; i < 60; i++) {
    const x = random(seed, i * 4) * width, y = random(seed, i * 4 + 1) * height, r = (6 + random(seed, i * 4 + 2) * 18) * u;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(128, 116, 98, ${(0.008 + random(seed, i * 4 + 3) * 0.012) * strength})`);
    gr.addColorStop(1, 'rgba(128, 116, 98, 0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.lineCap = 'round';
  const n = Math.round((width * height) / 700);
  for (let i = 0; i < n; i++) {
    const r = k => random(seed, 1000 + i * 6 + k);
    const x = r(0) * width, y = r(1) * height, a = r(2) * Math.PI, l = (0.25 + r(3) * 1.1) * u;
    g.strokeStyle = `rgba(96, 86, 72, ${(0.03 + r(4) * 0.06) * strength})`;
    g.lineWidth = Math.max(0.6, (0.05 + r(5) * 0.07) * u);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < n / 14; i++) {
    const r = k => random(seed, 90000 + i * 3 + k);
    g.fillStyle = `rgba(70, 62, 52, ${(0.05 + r(2) * 0.08) * strength})`;
    g.beginPath(); g.arc(r(0) * width, r(1) * height, Math.max(0.5, 0.06 * u), 0, Math.PI * 2); g.fill();
  }
}

// ---------------------------------------------------------------- construction

/**
 * The grid as construction lines in non-repro blue: column fields, column edges, row lines and
 * the margin frame. `k` draws them in (column by column, each line growing from the top
 * margin); `out` lifts them off (they fade). Draw after the fields and before anything else.
 */
export function guides(S, { k = 1, out = 0, alpha = 1, rows = true } = {}) {
  const { g, G, C, u } = S;
  if (k <= 0 || out >= 1) return;
  const n = G.cols, span = G.h - 2 * G.m;
  alpha *= 1 - out;
  g.save();
  g.globalCompositeOperation = 'source-over';
  const lw = Math.max(1, 0.1 * u);
  for (let i = 0; i < n; i++) {
    const s = (i / n) * 0.45;
    const a = Math.max(0, Math.min(1, (k - s) / 0.55));
    if (a <= 0) continue;
    const top = G.m, bottom = G.m + span * E.outQuart(a);
    g.globalAlpha = 0.05 * alpha; g.fillStyle = C.guide;
    g.fillRect(G.x(i), top, G.cw, bottom - top);
    g.globalAlpha = 0.55 * alpha;
    g.fillRect(G.x(i), top, lw, bottom - top);
    g.fillRect(G.xr(i) - lw, top, lw, bottom - top);
  }
  if (rows) {
    const a = Math.max(0, Math.min(1, (k - 0.3) / 0.7));
    if (a > 0) {
      const x0 = G.m, x1 = G.m + (G.w - 2 * G.m) * E.outQuart(a);
      g.globalAlpha = 0.4 * alpha; g.fillStyle = C.guide;
      for (let j = 0; j <= G.rows; j++) {
        if (j > 0) g.fillRect(x0, G.yb(j - 1) - lw, x1 - x0, lw);
        if (j < G.rows) g.fillRect(x0, G.y(j), x1 - x0, lw);
      }
    }
  }
  g.restore();
}

// ---------------------------------------------------------------- drawing

export function rect(g, x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
export function circle(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fill(); }
/** A filled sector from angle a0 sweeping `sweep` radians (a pie wedge, or a ring when r0 > 0). */
export function sector(g, x, y, r, a0, sweep, fill, r0 = 0) {
  if (Math.abs(sweep) < 1e-4 || r <= 0) return;
  g.fillStyle = fill; g.beginPath();
  g.arc(x, y, r, a0, a0 + sweep, sweep < 0);
  if (r0 > 0) g.arc(x, y, r0, a0 + sweep, a0, sweep > 0); else g.lineTo(x, y);
  g.closePath(); g.fill();
}
export function poly(g, pts, fill) {
  g.fillStyle = fill; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}
export function line(g, pts, width, stroke, cap = 'round') {
  g.strokeStyle = stroke; g.lineWidth = width; g.lineCap = cap; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}
/** A rule that extends from one end: `k` of its length, from the left (or `from: 'right'`). */
export function rule(g, x, y, len, weight, fill, k = 1, from = 'left') {
  const l = len * Math.max(0, Math.min(1, k));
  if (l <= 0) return;
  rect(g, from === 'left' ? x : x + len - l, y, l, weight, fill);
}
/** A rule that leaves toward its far end (k = 1 whole, 0 gone). */
export function ruleOut(g, x, y, len, weight, fill, k = 1, to = 'right') {
  const l = len * Math.max(0, Math.min(1, k));
  if (l <= 0) return;
  rect(g, to === 'right' ? x + len - l : x, y, l, weight, fill);
}
/** Canvas text in the film's font (labels inside pictures). */
export function label(g, text, x, y, { size = 10, weight = 700, fill = '#000', align = 'left', base = 'alphabetic' } = {}) {
  g.font = `${weight} ${size.toFixed(1)}px ${fontFamily('"Inter Tight", "Helvetica Neue", Arial, sans-serif')}`;
  g.fillStyle = fill; g.textAlign = align; g.textBaseline = base;
  // Align the actual ink edge with its grid rule, excluding side bearings.
  const m = g.measureText(text);
  const dx = align === 'center' ? (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2
    : align === 'left' ? m.actualBoundingBoxLeft : align === 'right' ? -m.actualBoundingBoxRight : 0;
  g.fillText(text, x + dx, y);
}

// ---------------------------------------------------------------- type

/**
 * The font's vertical metrics in em (ascent, descent, cap height), measured once the font is
 * loaded; for putting a cap line or a baseline exactly on a grid line.
 */
const metricsCache = new Map();
export function metrics(weight = 700) {
  const font = `${weight} 1000px ${fontFamily('"Inter Tight", sans-serif')}`;
  if (metricsCache.has(font)) return metricsCache.get(font);
  const c = document.createElement('canvas').getContext('2d');
  c.font = font;
  const m = c.measureText('HÄxg');
  const h = c.measureText('H');
  const result = {
    ascent: (m.fontBoundingBoxAscent || 969) / 1000,
    descent: (m.fontBoundingBoxDescent || 242) / 1000,
    cap: (h.actualBoundingBoxAscent || 727) / 1000,
  };
  metricsCache.set(font, result);
  return result;
}
/** From the top of a line box to its baseline, in px, for a font size and line-height (em). */
export function baselineIn(size, lineHeight) {
  const { ascent, descent } = metrics();
  return size * ((lineHeight - ascent - descent) / 2 + ascent);
}
/** From the top of a line box to the top of its capitals, in px. */
export function capTopIn(size, lineHeight) {
  return baselineIn(size, lineHeight) - size * metrics().cap;
}

/** The top for a block of type whose last baseline should sit on `baseline` (px). */
export function lastBaselineAt(el, size, lineHeight, baseline) {
  const lines = Math.max(1, Math.round(el.offsetHeight / (size * lineHeight)));
  return baseline - (lines - 1) * size * lineHeight - baselineIn(size, lineHeight);
}

/** The word pieces of `el`, grouped by the line they fall on. */
function lineGroups(el) {
  const lines = [];
  let top = null;
  for (const p of el.children) {
    const t = p.offsetTop;
    if (top === null || t > top + 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* in red), fits it if `fit` is given (fitText options), then
 * groups the words into lines, each in its own mask (`.ln > .li`), so a line can rise out of
 * its baseline. A last line of a single word takes the word before it along, where that fits
 * the measure and the fitted number of lines. Rebuilt only when text, width, size or fit
 * change. Returns the lines (`.li`).
 */
export function setLines(el, text, fit = null) {
  // a fitted text's size comes from the fit, an unfitted one's from the element
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.li')];
  delete el.dataset.source;
  el.classList.remove('set');
  splitWords(el, String(text ?? ''));
  // Balance the measure before baking each line into a reveal mask.
  el.style.textWrapStyle = 'balance';
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || (fit && again.length > (fit.lines ?? 3))) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln"><span class="li">${l.map(p => p.outerHTML).join(' ')}</span></span>`).join('');
  // set lines stack in a grid: the masks' negative margins must not collapse between lines
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * Lines rising out of their baselines one after another from `at`, `gap` seconds apart; from
 * `out` (0 = stay) they drop back the way they came, the last line first.
 */
export function showLines(el, time, { at = 0, gap = BEAT / 4, dur = 0.6, out = 0, outGap = BEAT / 8, outDur = 0.35 } = {}) {
  const lines = [...el.querySelectorAll('.li')];
  lines.forEach((li, i) => {
    let k = ramp(time, at + i * gap, dur, E.outExpo);
    if (out > 0) k = Math.min(k, 1 - ramp(time, out + (lines.length - 1 - i) * outGap, outDur, E.inQuart));
    li.style.transform = k >= 1 ? '' : `translateY(${((1 - k) * 1.7).toFixed(4)}em)`;
  });
  return lines.length;
}

/** A single element wiped in from one side by a clip (k 0..1). */
export function wipe(el, k, from = 'left') {
  const r = ((1 - Math.max(0, Math.min(1, k))) * 100).toFixed(3);
  el.style.clipPath = k >= 1 ? '' : from === 'left' ? `inset(-20% ${r}% -20% -2%)` : from === 'right' ? `inset(-20% -2% -20% ${r}%)` : from === 'top' ? `inset(-2% -2% ${r}% -2%)` : `inset(${r}% -2% -2% -2%)`;
  el.style.visibility = k <= 0 ? 'hidden' : 'visible';
}

/** Positions an absolutely placed element in px. */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
}

// ---------------------------------------------------------------- counting

/**
 * A number as a mechanical counter: every digit is a strip of figures in its own mask, the
 * last digit turning with the value and each higher one turning over as the one below passes
 * nine. Leading places roll up from blank. `value` is the target, `v` the value now. Rebuilt
 * when the target's shape changes. Locale separators follow `locale`. The slot is 0.84 em
 * tall (theme.css): its baseline lies `baselineIn(size, 0.84)` below its top.
 */
export function counter(el, value, v, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  const text = Number(value).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (el.dataset.counter !== text) {
    el.dataset.counter = text;
    el.innerHTML = '';
    // place value of each digit, counted from the decimal separator
    const numeral = new Intl.NumberFormat(locale, { useGrouping: false });
    const digits = Array.from({ length: 10 }, (_, n) => numeral.format(n));
    let place = [...text].filter(c => digits.includes(c)).length - decimals - 1;
    let first = true;
    for (const ch of text) {
      const digit = digits.indexOf(ch);
      if (digit >= 0) {
        // a leading digit rolls up from blank (unless the number starts with 0, as in 0,5)
        const lead = first && digit !== 0;
        const d = document.createElement('span');
        d.className = 'dg'; d.dataset.place = place; d.dataset.lead = lead ? '1' : '';
        d.dataset.target = digit;
        const strip = document.createElement('span');
        strip.className = 'ds';
        for (const f of lead ? ' 123456789' : '01234567890') {
          const c = document.createElement('span');
          c.textContent = f === ' ' ? '\u00a0' : digits[Number(f)];
          strip.append(c);
        }
        d.append(strip);
        el.append(d);
        first = false;
        place--;
      } else {
        const s = document.createElement('span');
        s.className = 'dsep'; s.textContent = ch; s.dataset.place = place + 1;
        el.append(s);
      }
    }
  }
  // Settle exactly on the printed decimal at rest. A negative count runs
  // on the same drum, with the sign on a separate stationary strip.
  const settled = Number(v) === Number(value), val = Math.abs(Number(v));
  for (const d of el.querySelectorAll('.dg')) {
    const k = Number(d.dataset.place);
    const q = val / Math.pow(10, k) + 1e-10;
    const frac = q - Math.floor(q);
    // the lowest shown place turns with the value; higher places turn over at the carry
    const lowest = k === -decimals;
    const carry = Math.max(0, Math.min(1, (frac - .9) / .1));
    const turn = lowest ? frac : carry * carry * (3 - 2 * carry);
    let pos;
    if (settled) pos = Number(d.dataset.target);
    else if (d.dataset.lead) pos = Math.min(9, Math.floor(q)) + (Math.floor(q) >= 9 ? 0 : turn);
    else pos = (Math.floor(q) % 10) + turn;
    d.firstChild.style.transform = `translateY(${(-pos * 0.84).toFixed(4)}em)`;
  }
  for (const s of el.querySelectorAll('.dsep')) {
    const k = Number(s.dataset.place);
    const sign = s.textContent === '-' || s.textContent === '−';
    s.style.visibility = settled || (sign ? val > 0 : k <= 0 || val >= 10 ** k - .5) ? 'visible' : 'hidden';
  }
  return text;
}
