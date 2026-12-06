/**
 * found-footage display: the camcorder's own lettering. Its character generator draws every
 * letter from a 5 x 7 dot matrix (drawn for this preset, capitals only, as on the machine), with
 * a black edge so it reads on any picture. `osd` lays out the display the camera records into
 * its picture (recording dot, battery, tape counter, date and time, the zoom bar while zooming);
 * `setTitle` and `printTitle` set and draw the title generator's big lettering. Everything is
 * drawn on the tape's overlay canvas and so goes through the tape with the picture.
 */
import { clamp } from './tape.js';

const G = {
  ' ': '.....|.....|.....|.....|.....|.....|.....',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '..#..|.##..|#.#..|..#..|..#..|..#..|#####',
  '2': '.###.|#...#|....#|..##.|.#...|#....|#####',
  '3': '####.|....#|....#|.###.|....#|....#|####.',
  '4': '#...#|#...#|#...#|#####|....#|....#|....#',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '.###.|#....|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|..#..|..#..|..#..',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|....#|.###.',
  'A': '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  'B': '####.|#...#|#...#|####.|#...#|#...#|####.',
  'C': '.###.|#...#|#....|#....|#....|#...#|.###.',
  'D': '####.|#...#|#...#|#...#|#...#|#...#|####.',
  'E': '#####|#....|#....|####.|#....|#....|#####',
  'F': '#####|#....|#....|####.|#....|#....|#....',
  'G': '.###.|#...#|#....|#.###|#...#|#...#|.####',
  'H': '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  'I': '.###.|..#..|..#..|..#..|..#..|..#..|.###.',
  'J': '..###|....#|....#|....#|....#|#...#|.###.',
  'K': '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  'L': '#....|#....|#....|#....|#....|#....|#####',
  'M': '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  'N': '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  'O': '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  'P': '####.|#...#|#...#|####.|#....|#....|#....',
  'Q': '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  'R': '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  'S': '.####|#....|#....|.###.|....#|....#|####.',
  'T': '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  'U': '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  'V': '#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..',
  'W': '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  'X': '#...#|.#.#.|..#..|..#..|..#..|.#.#.|#...#',
  'Y': '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  'Z': '#####|....#|...#.|..#..|.#...|#....|#####',
  'Ä': '.#.#.|.....|.###.|#...#|#####|#...#|#...#',
  'Ö': '.#.#.|.....|.###.|#...#|#...#|#...#|.###.',
  'Ü': '.#.#.|.....|#...#|#...#|#...#|#...#|.###.',
  '.': '.....|.....|.....|.....|.....|.##..|.##..',
  ',': '.....|.....|.....|.....|.##..|..#..|.#...',
  ':': '.....|.##..|.##..|.....|.##..|.##..|.....',
  ';': '.....|.##..|.##..|.....|.##..|..#..|.#...',
  '-': '.....|.....|.....|#####|.....|.....|.....',
  '–': '.....|.....|.....|#####|.....|.....|.....',
  '−': '.....|.....|.....|#####|.....|.....|.....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '/': '....#|....#|...#.|..#..|.#...|#....|#....',
  '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..',
  '?': '.###.|#...#|....#|..##.|..#..|.....|..#..',
  "'": '..#..|..#..|.#...|.....|.....|.....|.....',
  '"': '.#.#.|.#.#.|.#.#.|.....|.....|.....|.....',
  '(': '...#.|..#..|.#...|.#...|.#...|..#..|...#.',
  ')': '.#...|..#..|...#.|...#.|...#.|..#..|.#...',
  '·': '.....|.....|.....|..#..|.....|.....|.....',
  '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##',
  '&': '.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#',
  '#': '.#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.',
  '*': '.....|#.#.#|.###.|#####|.###.|#.#.#|.....',
  '=': '.....|.....|#####|.....|#####|.....|.....',
  '>': '#....|.#...|..#..|...#.|..#..|.#...|#....',
  '<': '....#|...#.|..#..|.#...|..#..|...#.|....#',
  '▶': '#....|##...|###..|####.|###..|##...|#....',
  '■': '.....|#####|#####|#####|#####|#####|.....',
  '●': '.....|.###.|#####|#####|#####|.###.|.....',
  '→': '.....|...#.|....#|#####|....#|...#.|.....',
  '←': '.....|.#...|#....|#####|#....|.#...|.....',
  '↑': '..#..|.###.|#.#.#|..#..|..#..|..#..|..#..',
  '↓': '..#..|..#..|..#..|..#..|#.#.#|.###.|..#..',
  '°': '.##..|#..#.|.##..|.....|.....|.....|.....',
  '_': '.....|.....|.....|.....|.....|.....|#####',
};

const ROWS = new Map(Object.entries(G).map(([k, v]) => [k, v.split('|')]));
const norm = s => String(s).toUpperCase().replace(/ß/g, 'SS').replace(/[‘’‚]/g, "'").replace(/[“”„«»]/g, '"').replace(/[—]/g, '-');
/** The seven rows of a glyph (a key from `chars`), or undefined. */
export const glyphRows = ch => ROWS.get(ch);
/** The glyphs of a string, unknown characters as spaces. */
export const chars = s => [...norm(s)].map(ch => (ROWS.has(ch) ? ch : ' '));
/** Width of a string in dots (a glyph is 5 dots and a gap of 1). */
export const dotsWide = s => Math.max(0, chars(s).length * 6 - 1);

/**
 * Draws `text` from its top-left (x, y) with dots `d` px apart: first the black edge round every
 * lit dot, then the dots. `shown` letters only (for typing), `color` per letter (a function of
 * its index) or one colour.
 */
export function dots(g, text, x, y, d, { color = '#f2f1ea', edge = 'rgba(8,8,8,0.92)', shown = Infinity, alpha = 1 } = {}) {
  const cs = chars(text).slice(0, Math.max(0, shown));
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = edge;
  cs.forEach((ch, i) => ROWS.get(ch).forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '#') g.fillRect(x + (i * 6 + c) * d - d * 0.55, y + r * d - d * 0.55, d * 2.1, d * 2.1); }));
  cs.forEach((ch, i) => {
    g.fillStyle = typeof color === 'function' ? color(i) : color;
    ROWS.get(ch).forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '#') g.fillRect(x + (i * 6 + c) * d + d * 0.06, y + r * d + d * 0.06, d * 0.88, d * 0.88); });
  });
  g.restore();
}

const pad = (n, k = 2) => String(Math.floor(n)).padStart(k, '0');

/**
 * The camcorder's display for clip time `time`: `rec` the blinking recording dot, `counter` the
 * tape counter at 0 s (seconds), `date` 'DD.MM.YYYY', `clock` the time of day at 0 s (seconds
 * after midnight), `battery` 0–1, `zoom` null or 0–1 (the zoom bar), `mode` the tape speed.
 * Returns the boxes it drew (for actors).
 */
export function osd(Tp, time, { rec = true, counter = 0, date = '23.11.1997', clock = 2 * 3600 + 47 * 60, battery = 0.66, zoom = null, mode = 'SP', alpha = 1 } = {}) {
  const g = Tp.og, u = Tp.u, F = Tp.F, d = 0.44 * u, [sx, sy, sw, sh] = Tp.safe;
  const H = 7 * d, x0 = sx + 1.5 * u, x1 = sx + sw - 1.5 * u, y0 = sy + 1.2 * u, y1 = sy + sh - 1.2 * u - H;
  if (rec) {
    const on = Math.floor(time * 2 + 0.25) % 2 === 0;
    dots(g, '●', x0, y0, d, { color: '#e0312a', alpha: on ? alpha : alpha * 0.0 });
    dots(g, 'REC', x0 + 7 * d, y0, d, { alpha });
  }
  // battery: an outline of dots with its bars, and the tape speed
  const bw = 15, bx = x1 - (bw + 2) * d - (dotsWide(mode) + 3) * d;
  g.save(); g.globalAlpha = alpha;
  const cell = (cx, cy, col) => { g.fillStyle = 'rgba(8,8,8,0.92)'; g.fillRect(cx - d * 0.55, cy - d * 0.55, d * 2.1, d * 2.1); g.fillStyle = col; g.fillRect(cx + d * 0.06, cy + d * 0.06, d * 0.88, d * 0.88); };
  for (let c = 0; c < bw; c++) { cell(bx + c * d, y0, '#f2f1ea'); cell(bx + c * d, y0 + 6 * d, '#f2f1ea'); }
  for (let r = 1; r < 6; r++) { cell(bx, y0 + r * d, '#f2f1ea'); cell(bx + (bw - 1) * d, y0 + r * d, '#f2f1ea'); }
  for (let r = 2; r < 5; r++) cell(bx + bw * d, y0 + r * d, '#f2f1ea');
  const bars = Math.round(clamp(battery) * 3);
  for (let b = 0; b < bars; b++) for (let r = 2; r < 5; r++) for (let c = 0; c < 3; c++) cell(bx + (2 + b * 4 + c) * d, y0 + r * d, '#f2f1ea');
  g.restore();
  dots(g, mode, x1 - dotsWide(mode) * d, y0, d, { alpha });
  // the counter, the date and the time
  const ct = counter + time, cs = `${Math.floor(ct / 3600)}:${pad((ct / 60) % 60)}:${pad(ct % 60)}`;
  dots(g, cs, x0, y1, d, { alpha });
  const ck = clock + time, ts = `${pad((ck / 3600) % 24)}:${pad((ck / 60) % 60)}:${pad(ck % 60)}`;
  if (F.tall) {
    dots(g, ts, x1 - dotsWide(ts) * d, y1, d, { alpha });
    dots(g, date, x1 - dotsWide(date) * d, y1 - 10 * d, d, { alpha });
  } else {
    dots(g, ts, x1 - dotsWide(ts) * d, y1, d, { alpha });
    dots(g, date, x1 - dotsWide(date) * d, y1 - 10 * d, d, { alpha });
  }
  if (zoom != null) {
    const zw = 24, zx = (Tp.W - (zw + 4) * d) / 2 - 3 * d, zy = y1;
    dots(g, 'W', zx - 7 * d, zy, d, { alpha });
    g.save(); g.globalAlpha = alpha;
    for (let c = 0; c < zw; c++) for (let r = 2; r < 5; r++) if (r === 3 || c / zw <= clamp(zoom)) cell(zx + c * d, zy + r * d, '#f2f1ea');
    g.restore();
    dots(g, 'T', zx + (zw + 2) * d, zy, d, { alpha });
  }
  return { top: y0, bottom: y1 + H, d };
}

/** [[text, accent]] runs of a string with *accent* marks. */
export function runs(text) {
  const out = []; let em = false;
  for (const part of String(text).split('*')) { if (part) out.push([part, em]); em = !em; }
  return out;
}
export const plain = text => String(text).replace(/\*/g, '');

/**
 * Sets a title for the title generator: words wrapped into at most `lines` lines inside `w` px,
 * dots as large as fit (up to `max` px apart). Returns { d, rows: [{ x, y, s, em: [bool per
 * letter] }], box }.
 */
export function setTitle({ text, x, y, w, max, min = max * 0.4, lines = 2, align = 'left', leading = 10 }) {
  const ws = []; let pos = 0;
  const flat = chars(plain(text)).join(''), emAt = [];
  for (const [s, em] of runs(text)) for (const ch of chars(s)) emAt.push(em);
  for (const m of flat.matchAll(/\S+/g)) ws.push({ s: m[0], at: m.index });
  let d = max, L;
  for (;;) {
    const cap = Math.floor((w / d + 1) / 6);
    L = []; let cur = null;
    for (const wd of ws) {
      if (cur && cur.s.length + 1 + wd.s.length <= cap) { cur.s += ' ' + wd.s; } else { if (cur) L.push(cur); cur = { s: wd.s, at: wd.at }; }
    }
    if (cur) L.push(cur);
    const widest = Math.max(0, ...L.map(l => l.s.length));
    if ((L.length <= lines && widest <= cap) || d <= min) break;
    d *= 0.95;
  }
  const rows = L.map((l, i) => {
    const wd = dotsWide(l.s) * d, rx = align === 'center' ? x - wd / 2 : align === 'right' ? x - wd : x;
    return { x: rx, y: y + i * leading * d, s: l.s, w: wd, em: [...l.s].map((_, k) => emAt[l.at + k] || false) };
  });
  const tw = Math.max(0, ...rows.map(r => r.w)), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, d, rows, box: [left, y, tw, ((rows.length - 1) * leading + 7) * d] };
}

/**
 * Draws a title set with setTitle on the overlay, letter by letter from `at` (`rate` letters a
 * second; -1 = already there), its accent in `accent`.
 */
export function printTitle(Tp, S, { time = 0, at = -1, rate = 18, color = '#f2f1ea', accent = '#f3c632', alpha = 1 } = {}) {
  let shown = at <= -1 ? Infinity : Math.floor((time - at) * rate), k = 0;
  for (const r of S.rows) {
    const n = Math.min(r.s.length, Math.max(0, shown - k));
    if (n > 0) dots(Tp.og, r.s, r.x, r.y, S.d, { shown: n, color: i => (r.em[i] ? accent : color), alpha });
    k += r.s.length;
  }
}

/** Lays a transparent HTML stand-in over a screen box for Studio: `lines` the text it holds. */
export function ghost(el, [x, y, w, h], { lines = [], size = 16, pitch = null } = {}) {
  if (!el) return;
  el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
  el.style.width = `${Math.ceil(w)}px`; el.style.height = `${Math.ceil(h)}px`;
  el.style.fontSize = `${size}px`; el.style.lineHeight = `${pitch || size * 1.2}px`;
  const text = lines.join('\n'); if (el.textContent !== text) el.textContent = text;
}
/** An actor's box. */
export const actor = (id, [x, y, w, h]) => ({ id, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
