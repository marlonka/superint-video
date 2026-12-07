// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * ascii-crt monitor: the medium in code. A frame is a character grid lit by one phosphor.
 *
 * The scene draws characters into a beam canvas: glyphs from an atlas at the grid's own cell
 * size (VT323 for letters; box drawing, blocks, shades and arrows drawn by the kit so lines meet
 * across cells the way a terminal draws them), in additive light, one intensity per character.
 * A WebGL2 pass then turns that intensity into phosphor: the colour ramp from the faint edge of
 * the glow to the overdriven core, a horizontal beam spread, bloom and halo, scanlines that
 * narrow where the light is strong, a static phosphor grain, the curved glass with its rounded
 * corners, vignette and reflection, and the plastic bezel around it that catches the glow.
 * Power on and off squeeze the raster to a line and a dot.
 *
 * Everything is a pure function of time and arguments; afterglow (decay) is computed from the
 * time a light went out, never accumulated between frames.
 *
 * Adapted from Lemo-Opuscar, styles/ascii-crt/demo/crt.js and styles/ascii-crt/demo/term.js (MIT,
 * Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab): the bloom chain, the phosphor
 * ramp and the power-on squeeze of the post pass, and the idea of a glyph atlas stamped cell
 * by cell. Rewritten for Superint Video.
 */
import { random, reportMissing, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- phosphor and levels

/** Phosphor sets: the faint end of the glow, a lit character, the overdriven core, the unlit glass. */
export const PHOSPHORS = {
  green: { low: '#0d6f1f', mid: '#3dff5a', hot: '#eaffea', glass: '#060a07' },
  amber: { low: '#b54400', mid: '#ffb21f', hot: '#fff2d2', glass: '#0b0805' },
  white: { low: '#3f5272', mid: '#cfdcf2', hot: '#ffffff', glass: '#07080b' },
};

/**
 * Brightness attributes, the only other tool besides the characters: a character is drawn at
 * one of these intensities (1 overdrives the phosphor toward white).
 */
export const LV = { ghost: 0.16, faint: 0.26, dim: 0.42, text: 0.64, bold: 0.84, hot: 1 };

const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
};

/** The phosphor in use: a set by name, else the theme's tokens (--phosphor-low … --glass). */
export function phosphorOf(name) {
  if (name && PHOSPHORS[name]) return PHOSPHORS[name];
  const css = getComputedStyle(document.documentElement);
  // amber and white are whole sets; green (the default) or `custom` read the four tokens
  const setName = css.getPropertyValue('--phosphor-set').trim() || 'green';
  if (setName !== 'green' && PHOSPHORS[setName]) return PHOSPHORS[setName];
  const set = PHOSPHORS.green;
  const read = (token, fallback) => css.getPropertyValue(token).trim() || fallback;
  return { low: read('--phosphor-low', set.low), mid: read('--phosphor', set.mid), hot: read('--phosphor-hot', set.hot), glass: read('--glass', set.glass) };
}

// ---------------------------------------------------------------- time

/** Stepped time: what a person would see change (a blink, a spinner) steps 12 times a second. */
export const step12 = time => Math.floor(time * 12 + 1e-6);

/** 0 → 1 between `at` and `at + dur`, eased out (cubic). */
export const ramp = (time, at, dur) => {
  const k = Math.max(0, Math.min(1, (time - at) / Math.max(1e-6, dur)));
  return 1 - (1 - k) ** 3;
};
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;

/**
 * Afterglow: a light that went out at `off` fades with the phosphor's decay (tau seconds).
 * 1 before `off`.
 */
export const decay = (time, off, tau = 0.1) => (time < off ? 1 : Math.exp(-(time - off) / tau));

/** The write flash: a character the beam has just written is overdriven for a moment. */
export const flash = (time, on, strength = 0.5, tau = 0.07) => (time < on ? 0 : 1 + strength * Math.exp(-(time - on) / tau));

/**
 * A cursor's brightness: on for half a period, then decaying in the phosphor's afterglow. It is
 * steady while `busy` (typing) and blinks from `from` on at `rate` per second.
 */
export function blink(time, { from = 0, rate = 1.6, busy = false, tau = 0.09 } = {}) {
  if (busy || time < from) return 1;
  const period = 1 / rate, k = (time - from) % period;
  return k < period / 2 ? 1 : Math.exp(-(k - period / 2) / tau);
}

const typeCache = new Map();
/**
 * When each character of `text` appears, typed from `at` at `cps` characters a second. A person
 * types unevenly (`human`): seeded gaps, a pause after punctuation and before long words; a
 * machine prints evenly. Returns an array of times (cached by its arguments).
 */
export function typeTimes(text, { at = 0, cps = 22, human = true, seed = 'keys' } = {}) {
  const key = `${text}|${at}|${cps}|${human}|${seed}`;
  if (typeCache.has(key)) return typeCache.get(key);
  const times = [];
  let t = at;
  const chars = [...text];
  chars.forEach((c, i) => {
    times.push(t);
    let gap = 1 / cps;
    if (human) {
      gap *= 0.55 + 0.95 * random(seed, i);
      if (/[.,;:!?]/.test(c)) gap += 0.16 + 0.1 * random(seed, i + 500);
      if (c === ' ' && random(seed, i + 900) < 0.22) gap += 0.12;
    }
    t += gap;
  });
  times.push(t);
  typeCache.set(key, times);
  return times;
}

/** How many characters of `text` stand at `time`, typed as in typeTimes(). */
export function typed(text, time, opts = {}) {
  const times = typeTimes(text, opts);
  let n = 0;
  while (n < times.length - 1 && times[n] <= time) n++;
  return n;
}
/** The time the last character of `text` lands. */
export const typedEnd = (text, opts = {}) => { const t = typeTimes(text, opts); return t[t.length - 1]; };

// ---------------------------------------------------------------- accents and wrapping

/** `*word*` marks the accent: returns [{text, em}] runs with the asterisks gone. */
export function runs(text) {
  const out = [];
  String(text).split(/(\*[^*]+\*)/).forEach(part => {
    if (!part) return;
    const em = part.length > 2 && part.startsWith('*') && part.endsWith('*');
    out.push({ text: em ? part.slice(1, -1) : part, em });
  });
  return out;
}
export const plain = text => runs(text).map(r => r.text).join('');

/**
 * Word-wraps marked text into lines of at most `width` characters. Each line is a list of
 * cells [{c, em}] (characters with their accent flag), with no space at its ends. A last line
 * of one short word takes the word before it when the line count stays the same.
 */
export function wrap(text, width) {
  const cells = [];
  for (const r of runs(text)) for (const c of r.text) cells.push({ c, em: r.em });
  // words: runs of non-space cells
  const words = [];
  let cur = [];
  for (const cell of cells) {
    if (cell.c === '\n') { if (cur.length) words.push(cur); words.push('\n'); cur = []; continue; }
    if (cell.c === ' ') { if (cur.length) words.push(cur); cur = []; continue; }
    cur.push(cell);
  }
  if (cur.length) words.push(cur);
  const lines = [];
  let line = [];
  const push = () => { lines.push(line); line = []; };
  for (const w of words) {
    if (w === '\n') { push(); continue; }
    let word = w;
    while (word.length > width) {             // a word longer than the line is broken
      if (line.length) push();
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    const need = line.length ? line.length + 1 + word.length : word.length;
    if (need > width && line.length) push();
    if (line.length) line.push({ c: ' ', em: line[line.length - 1].em && word[0].em });
    line.push(...word);
  }
  if (line.length || !lines.length) push();
  // a lonely last word: bring one more word down when it fits
  if (lines.length > 1) {
    const last = lines[lines.length - 1], prev = lines[lines.length - 2];
    const lastWords = last.map(x => x.c).join('').split(' ').length;
    const sp = prev.map(x => x.c).lastIndexOf(' ');
    if (lastWords === 1 && sp > 0 && prev.length - sp - 1 + 1 + last.length <= width && last.length < width * 0.4) {
      const moved = prev.slice(sp + 1);
      lines[lines.length - 2] = prev.slice(0, sp);
      lines[lines.length - 1] = [...moved, { c: ' ', em: false }, ...last];
    }
  }
  return lines;
}

// ---------------------------------------------------------------- output behind

/** Line `i` of a seeded hex dump at most `width` characters wide: address, bytes, their text. */
export function dumpLine(seed, i, width = 72) {
  const n = Math.max(4, Math.min(16, Math.floor((width - 10) / 4)));
  const bytes = Array.from({ length: n }, (_, k) => Math.floor(random(seed, i * 16 + k) * 256));
  const hex = bytes.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  const txt = bytes.map(b => (b > 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
  return `${(i * n).toString(16).toUpperCase().padStart(6, '0')}  ${hex}  ${txt}`.slice(0, width);
}

/**
 * Output scrolling up a part of the grid (c0, r0)–(c1, r1): a seeded hex dump, one more line
 * every 1/`rate` s from `start` (the newest at the bottom), at intensity `a`.
 */
export function backlog(G, time, { seed = 'log', rate = 5, a = LV.ghost, c0 = 0, r0 = 0, c1 = G.cols - 1, r1 = G.rows - 1, start = 0 } = {}) {
  // as many columns of eight-byte lines as fit, centred
  const colW = 41, gut = 4;
  const n = Math.max(1, Math.floor((c1 - c0 + 1 + gut) / (colW + gut)));
  const x0 = c0 + Math.floor((c1 - c0 + 1 - (n * colW + (n - 1) * gut)) / 2);
  for (let j = 0; j < n; j++) {
    const k = Math.floor(Math.max(0, time - start) * rate * (1 - 0.18 * j)) + j * 4096;
    for (let r = r0; r <= r1; r++) G.text(x0 + j * (colW + gut), r, dumpLine(`${seed}${j}`, k + r - r0, colW), { a });
  }
}

// ---------------------------------------------------------------- glyphs

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
/** Characters taken from the font. */
const FONT_CHARS = [...range(0x20, 0x7e), ...range(0xa0, 0xff), ...'–—‘’‚“”„…•€‰·'];

// Box drawing: which arms a character has, and their weight (1 light, 2 heavy, 3 double, 4 arc).
const BOX = {};
const arms = (chars, l, r, u, d) => { for (const c of chars) BOX[c] = { l, r, u, d }; };
arms('─', 1, 1, 0, 0); arms('━', 2, 2, 0, 0); arms('│', 0, 0, 1, 1); arms('┃', 0, 0, 2, 2);
arms('┌', 0, 1, 0, 1); arms('┐', 1, 0, 0, 1); arms('└', 0, 1, 1, 0); arms('┘', 1, 0, 1, 0);
arms('├', 0, 1, 1, 1); arms('┤', 1, 0, 1, 1); arms('┬', 1, 1, 0, 1); arms('┴', 1, 1, 1, 0); arms('┼', 1, 1, 1, 1);
arms('┏', 0, 2, 0, 2); arms('┓', 2, 0, 0, 2); arms('┗', 0, 2, 2, 0); arms('┛', 2, 0, 2, 0);
arms('┣', 0, 2, 2, 2); arms('┫', 2, 0, 2, 2); arms('┳', 2, 2, 0, 2); arms('┻', 2, 2, 2, 0); arms('╋', 2, 2, 2, 2);
arms('═', 3, 3, 0, 0); arms('║', 0, 0, 3, 3); arms('╔', 0, 3, 0, 3); arms('╗', 3, 0, 0, 3); arms('╚', 0, 3, 3, 0); arms('╝', 3, 0, 3, 0);
arms('╠', 0, 3, 3, 3); arms('╣', 3, 0, 3, 3); arms('╦', 3, 3, 0, 3); arms('╩', 3, 3, 3, 0); arms('╬', 3, 3, 3, 3);
arms('╭', 0, 4, 0, 4); arms('╮', 4, 0, 0, 4); arms('╯', 4, 0, 4, 0); arms('╰', 0, 4, 4, 0);
arms('╴', 1, 0, 0, 0); arms('╶', 0, 1, 0, 0); arms('╵', 0, 0, 1, 0); arms('╷', 0, 0, 0, 1);
arms('╸', 2, 0, 0, 0); arms('╺', 0, 2, 0, 0);
const DASHED = { '┄': [1, 3], '┅': [2, 3], '┈': [1, 4], '┆': [1, 3, true], '┊': [1, 4, true], '╌': [1, 2], '╎': [1, 2, true] };

// Blocks: [x0, y0, x1, y1] in eighths of the cell, as lit rectangles.
const BLOCKS = {
  '█': [[0, 0, 8, 8]], '▀': [[0, 0, 8, 4]], '▄': [[0, 4, 8, 8]], '▌': [[0, 0, 4, 8]], '▐': [[4, 0, 8, 8]],
  '▔': [[0, 0, 8, 1]], '▕': [[7, 0, 8, 8]],
  '▖': [[0, 4, 4, 8]], '▗': [[4, 4, 8, 8]], '▘': [[0, 0, 4, 4]], '▝': [[4, 0, 8, 4]],
  '▙': [[0, 0, 4, 8], [4, 4, 8, 8]], '▛': [[0, 0, 8, 4], [0, 4, 4, 8]], '▜': [[0, 0, 8, 4], [4, 4, 8, 8]], '▟': [[4, 0, 8, 8], [0, 4, 4, 8]],
  '▚': [[0, 0, 4, 4], [4, 4, 8, 8]], '▞': [[4, 0, 8, 4], [0, 4, 4, 8]],
};
for (let i = 1; i <= 7; i++) {
  BLOCKS[String.fromCodePoint(0x2580 + i)] = [[0, 8 - i, 8, 8]];        // ▁ … ▇ lower eighths
  BLOCKS[String.fromCodePoint(0x2590 - i)] = [[0, 0, i, 8]];            // ▏ … ▉ left eighths
}
/** The eighth blocks for a bar's ragged end, from one eighth to a full cell. */
export const EIGHTHS_LEFT = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉', '█'];
export const EIGHTHS_LOW = ['', '▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const SHADES = { '░': 0.25, '▒': 0.5, '▓': 0.75 };
// Shapes: triangles, arrows, discs, squares, ticks.
const SHAPES = '▲►▼◄▶◀▸▾◂▴→←↑↓↗↘●○◆◇■□▪✓✗·~';
/** Every character the kit draws itself. */
const DRAWN = [...Object.keys(BOX), ...Object.keys(DASHED), ...Object.keys(BLOCKS), ...Object.keys(SHADES), ...SHAPES];

function drawBox(g, spec, x, y, cw, ch, lw) {
  const cx = x + cw / 2, cy = y + ch / 2;
  const w = { 1: lw, 2: lw * 2, 3: lw, 4: lw };
  const anyDouble = [spec.l, spec.r, spec.u, spec.d].includes(3);
  if (anyDouble) {
    // two lines: a thick shape (both strokes and the gap) minus the gap
    const gap = Math.max(lw, Math.round(cw * 0.16));
    const outer = gap + lw * 2, inner = gap;
    const shape = (k, fill) => {
      g.fillStyle = fill;
      const ext = k / 2;
      if (spec.l) g.fillRect(x, cy - k / 2, cw / 2 + ext, k);
      if (spec.r) g.fillRect(cx - ext, cy - k / 2, cw / 2 + ext + 0.5, k);
      if (spec.u) g.fillRect(cx - k / 2, y, k, ch / 2 + ext);
      if (spec.d) g.fillRect(cx - k / 2, cy - ext, k, ch / 2 + ext + 0.5);
    };
    shape(outer, '#fff');
    g.globalCompositeOperation = 'destination-out';
    shape(inner, '#000');
    g.globalCompositeOperation = 'source-over';
    return;
  }
  g.fillStyle = '#fff';
  if (spec.l === 4 || spec.r === 4) {
    // rounded corners: a quarter ellipse between two edge midpoints
    g.strokeStyle = '#fff'; g.lineWidth = lw; g.lineCap = 'butt';
    const sx = spec.r ? 1 : -1, sy = spec.d ? 1 : -1;
    const ex = sx > 0 ? x + cw : x, ey = sy > 0 ? y + ch : y;
    g.beginPath();
    g.moveTo(ex, cy);
    const rx = cw / 2, ry = Math.min(ch / 2, cw * 0.9);
    g.lineTo(cx + sx * rx, cy);
    g.ellipse(cx + sx * rx, cy + sy * ry, rx, ry, 0, sy > 0 ? (sx > 0 ? Math.PI * 1.5 : Math.PI * 1.5) : Math.PI / 2, sx > 0 ? Math.PI : 0, sx * sy > 0);
    g.lineTo(cx, ey);
    g.stroke();
    return;
  }
  const W = k => w[k];
  const ext = Math.max(W(spec.u) || 0, W(spec.d) || 0, W(spec.l) || 0, W(spec.r) || 0) / 2;
  if (spec.l) g.fillRect(x, cy - W(spec.l) / 2, cw / 2 + ext, W(spec.l));
  if (spec.r) g.fillRect(cx - ext, cy - W(spec.r) / 2, cw / 2 + ext + 0.5, W(spec.r));
  if (spec.u) g.fillRect(cx - W(spec.u) / 2, y, W(spec.u), ch / 2 + ext);
  if (spec.d) g.fillRect(cx - W(spec.d) / 2, cy - ext, W(spec.d), ch / 2 + ext + 0.5);
}

function drawShape(g, c, x, y, cw, ch, lw) {
  const cx = x + cw / 2, cy = y + ch * 0.5, s = cw * 0.42;
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = lw; g.lineJoin = 'miter';
  const tri = (ax, ay, bx, by, qx, qy) => { g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(qx, qy); g.closePath(); g.fill(); };
  const big = '▲►▼◄▶◀'.includes(c), k = big ? 1 : 0.62;
  const r = s * k, rv = Math.min(ch * 0.3, cw * 0.9) * k;
  switch (c) {
    case '▲': case '▴': tri(cx - r, cy + rv * 0.6, cx + r, cy + rv * 0.6, cx, cy - rv * 0.9); return;
    case '▼': case '▾': tri(cx - r, cy - rv * 0.6, cx + r, cy - rv * 0.6, cx, cy + rv * 0.9); return;
    case '►': case '▶': case '▸': tri(x + cw * 0.12, cy - rv, x + cw * 0.12, cy + rv, x + cw * (big ? 0.98 : 0.8), cy); return;
    case '◄': case '◀': case '◂': tri(x + cw * 0.88, cy - rv, x + cw * 0.88, cy + rv, x + cw * (big ? 0.02 : 0.2), cy); return;
    case '●': g.beginPath(); g.arc(cx, cy, s * 0.95, 0, Math.PI * 2); g.fill(); return;
    case '○': g.beginPath(); g.arc(cx, cy, s * 0.95 - lw / 2, 0, Math.PI * 2); g.stroke(); return;
    case '·': g.fillRect(cx - lw / 2, cy - lw / 2, lw, lw); return;
    case '~': {
      // a wave, one period a cell, so that ~~~ joins into one line (the font's is a stepped zigzag)
      g.lineWidth = lw; g.lineCap = 'butt'; g.beginPath();
      for (let k = 0; k <= 16; k++) { const u = k / 16; const px = x + u * cw, py = cy - Math.sin(u * Math.PI * 2) * ch * 0.06; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke(); return;
    }
    case '◆': g.beginPath(); g.moveTo(cx, cy - s * 1.2); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s * 1.2); g.lineTo(cx - s, cy); g.closePath(); g.fill(); return;
    case '◇': g.beginPath(); g.moveTo(cx, cy - s * 1.2); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s * 1.2); g.lineTo(cx - s, cy); g.closePath(); g.stroke(); return;
    case '■': g.fillRect(cx - s, cy - s, 2 * s, 2 * s); return;
    case '□': g.strokeRect(cx - s + lw / 2, cy - s + lw / 2, 2 * s - lw, 2 * s - lw); return;
    case '▪': g.fillRect(cx - s * 0.55, cy - s * 0.55, s * 1.1, s * 1.1); return;
    case '✓': g.lineWidth = lw * 1.3; g.beginPath(); g.moveTo(x + cw * 0.12, cy); g.lineTo(x + cw * 0.4, cy + ch * 0.16); g.lineTo(x + cw * 0.9, cy - ch * 0.2); g.stroke(); return;
    case '✗': g.lineWidth = lw * 1.3; g.beginPath(); g.moveTo(x + cw * 0.15, cy - ch * 0.15); g.lineTo(x + cw * 0.85, cy + ch * 0.15); g.moveTo(x + cw * 0.85, cy - ch * 0.15); g.lineTo(x + cw * 0.15, cy + ch * 0.15); g.stroke(); return;
    default: break;
  }
  // arrows: a shaft and a head
  const dir = { '→': [1, 0], '←': [-1, 0], '↑': [0, -1], '↓': [0, 1], '↗': [0.7, -0.7], '↘': [0.7, 0.7] }[c];
  if (!dir) return;
  const len = dir[1] === 0 ? cw * 0.42 : Math.min(ch * 0.3, cw * 1.1);
  const hx = cx + dir[0] * len, hy = cy + dir[1] * len;
  g.beginPath(); g.moveTo(cx - dir[0] * len, cy - dir[1] * len); g.lineTo(hx - dir[0] * lw, hy - dir[1] * lw); g.stroke();
  const hw = cw * 0.3, nx = -dir[1], ny = dir[0];
  tri(hx + dir[0] * lw, hy + dir[1] * lw, hx - dir[0] * hw * 1.3 + nx * hw, hy - dir[1] * hw * 1.3 + ny * hw, hx - dir[0] * hw * 1.3 - nx * hw, hy - dir[1] * hw * 1.3 - ny * hw);
}

const atlases = new Map();
/**
 * The glyphs of one cell size, white on transparent: font characters from the film's font
 * (VT323 unless the user chose another), the drawn ones from the kit. Cached by size and font.
 */
export function atlas(cw, ch) {
  const family = fontFamily('"VT323", "Courier Prime", monospace');
  const key = `${cw}x${ch}|${family}`;
  if (atlases.has(key)) return atlases.get(key);
  const chars = [...FONT_CHARS, ...DRAWN];
  const per = 24, pad = 2;
  const sw = cw + pad * 2, sh = ch + pad * 2;
  const c = document.createElement('canvas');
  c.width = per * sw; c.height = Math.ceil(chars.length / per) * sh;
  const g = c.getContext('2d');
  // VT323's em is 2.5 cells wide; the baseline sits at four fifths of the cell.
  const fs = cw / 0.4;
  const base = ch * 0.8;
  const lw = Math.max(1, Math.round(cw * 0.2));
  g.font = `${fs}px ${family}`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  const pos = new Map();
  chars.forEach((chr, i) => {
    const x = (i % per) * sw + pad, y = Math.floor(i / per) * sh + pad;
    pos.set(chr, [x, y]);
    g.save();
    g.beginPath(); g.rect(x, y, cw, ch); g.clip();
    if (BOX[chr]) drawBox(g, BOX[chr], x, y, cw, ch, lw);
    else if (DASHED[chr]) {
      const [wt, n, vertical] = DASHED[chr];
      const t = lw * wt;
      g.fillStyle = '#fff';
      for (let k = 0; k < n; k++) {
        if (vertical) g.fillRect(x + cw / 2 - t / 2, y + (k + 0.15) * ch / n, t, ch / n * 0.62);
        else g.fillRect(x + (k + 0.15) * cw / n, y + ch / 2 - t / 2, cw / n * 0.62, t);
      }
    } else if (BLOCKS[chr]) {
      g.fillStyle = '#fff';
      for (const [x0, y0, x1, y1] of BLOCKS[chr]) {
        const X0 = Math.round(x + x0 * cw / 8), X1 = Math.round(x + x1 * cw / 8), Y0 = Math.round(y + y0 * ch / 8), Y1 = Math.round(y + y1 * ch / 8);
        g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      }
    } else if (SHADES[chr]) {
      // a shade is a pattern of beam dots, as in the terminal's own font
      const p = SHADES[chr], dx = cw / 4, dy = ch / 10;
      g.fillStyle = '#fff';
      for (let j = 0; j < 10; j++) for (let k = 0; k < 4; k++) {
        const lit = p === 0.5 ? (j + k) % 2 === 0 : p === 0.25 ? (j % 2 === 0 && (k + (j >> 1)) % 2 === 0) : !((j % 2 === 0 && (k + (j >> 1)) % 2 === 0));
        if (lit) g.fillRect(Math.round(x + k * dx), Math.round(y + j * dy), Math.ceil(dx), Math.ceil(dy));
      }
    } else if (SHAPES.includes(chr)) drawShape(g, chr, x, y, cw, ch, lw);
    else {
      g.fillStyle = '#fff';
      g.fillText(chr, x + cw / 2, y + base);
    }
    g.restore();
  });
  // A black copy knocks characters out of inverse-video cells.
  const black = document.createElement('canvas');
  black.width = c.width; black.height = c.height;
  const bg = black.getContext('2d');
  bg.drawImage(c, 0, 0);
  bg.globalCompositeOperation = 'source-in';
  bg.fillStyle = '#000'; bg.fillRect(0, 0, c.width, c.height);
  const A = { canvas: c, black, pos, cw, ch, fs, base, lw, family };
  atlases.set(key, A);
  return A;
}

/** Ink coverage of every glyph in an atlas, 0..1 (for density ramps), sampled sx × sy per cell. */
export function coverage(A, chars, sx = 4, sy = 10) {
  const g = A.canvas.getContext('2d', { willReadFrequently: true });
  const out = new Map();
  for (const chr of chars) {
    const p = A.pos.get(chr);
    if (!p) continue;
    const d = g.getImageData(p[0], p[1], A.cw, A.ch).data;
    const v = new Float32Array(sx * sy);
    for (let y = 0; y < A.ch; y++) for (let x = 0; x < A.cw; x++) {
      const i = Math.min(sy - 1, Math.floor(y * sy / A.ch)) * sx + Math.min(sx - 1, Math.floor(x * sx / A.cw));
      v[i] += d[(y * A.cw + x) * 4 + 3] / 255;
    }
    const n = (A.cw / sx) * (A.ch / sy);
    for (let i = 0; i < v.length; i++) v[i] /= n;
    out.set(chr, v);
  }
  return out;
}

// ---------------------------------------------------------------- the grid

/**
 * A character grid on the beam canvas. `cw` is the cell width in px (a cell is `ch` = 2.5 cw
 * tall unless given), the grid starts at (x, y) and holds cols × rows cells. Everything is
 * drawn in additive light at an intensity (LV), which the CRT pass turns into phosphor.
 */
function makeGrid(beam, { cw, ch = Math.round(cw * 2.5), x = 0, y = 0, cols, rows }) {
  const g = beam.getContext('2d');
  const A = () => atlas(cw, ch);
  const G = {
    cw, ch, x, y, cols, rows,
    /** Pixel position of a cell's top-left corner. */
    px: col => x + col * cw,
    py: row => y + row * ch,
    /** One character at (col, row): intensity `a`; inverse video lights the cell and cuts the character out. */
    put(col, row, chr, a = LV.text, inv = false) {
      if (a <= 0.003) return;
      const at = A();
      const X = x + col * cw, Y = y + row * ch;
      if (inv) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = Math.min(1, a);
        g.fillStyle = '#fff';
        g.fillRect(X, Y + Math.round(ch * 0.04), cw, ch - Math.round(ch * 0.08));
        const p = at.pos.get(chr);
        if (p && chr !== ' ') {
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = 1;
          g.drawImage(at.black, p[0], p[1], cw, ch, X, Y, cw, ch);
        }
        g.globalCompositeOperation = 'lighter';
        return;
      }
      if (chr === ' ') return;
      const p = at.pos.get(chr) || at.pos.get('?');
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, a);
      g.drawImage(at.canvas, p[0], p[1], cw, ch, X, Y, cw, ch);
    },
    /**
     * A string from (col, row). Options: a (intensity), inv, n (how many characters show, for
     * typing), em (intensity or 'inv' for cells flagged as accent when `cells` are given).
     * Returns the column after the last character.
     */
    text(col, row, str, { a = LV.text, inv = false, n = Infinity } = {}) {
      const chars = [...str];
      for (let i = 0; i < chars.length && i < n; i++) G.put(col + i, row, chars[i], a, inv);
      return col + chars.length;
    },
    /** A wrapped line from wrap(): accent cells in inverse video (or `em` intensity). */
    line(col, row, cells, { a = LV.text, em = 'inv', n = Infinity, emA = LV.bold } = {}) {
      for (let i = 0; i < cells.length && i < n; i++) {
        const cell = cells[i];
        if (cell.em && em === 'inv') G.put(col + i, row, cell.c, emA, true);
        else G.put(col + i, row, cell.c, cell.em ? (typeof em === 'number' ? em : emA) : a);
      }
      return col + cells.length;
    },
    /** The same character over a rectangle of cells (inclusive). */
    fill(c0, r0, c1, r1, chr, a = LV.dim) {
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) G.put(c, r, chr, a);
    },
    /** A horizontal rule from c0 to c1 on row r. style: light, heavy, double, dashed. */
    hline(c0, c1, r, { style = 'light', a = LV.dim } = {}) {
      const chr = { light: '─', heavy: '━', double: '═', dashed: '┄' }[style] || style;
      for (let c = c0; c <= c1; c++) G.put(c, r, chr, a);
    },
    vline(c, r0, r1, { style = 'light', a = LV.dim } = {}) {
      const chr = { light: '│', heavy: '┃', double: '║', dashed: '┆' }[style] || style;
      for (let r = r0; r <= r1; r++) G.put(c, r, chr, a);
    },
    /**
     * A frame of box drawing from (c0, r0) to (c1, r1), inclusive. `draw` 0..1 draws it on
     * clockwise from the top-left corner (the beam tracing it); `title` sits in the top edge.
     */
    box(c0, r0, c1, r1, { style = 'light', a = LV.dim, draw = 1, title = '', titleA = LV.bold, clear = false } = {}) {
      const S = {
        light: '┌┐└┘─│', heavy: '┏┓┗┛━┃', double: '╔╗╚╝═║', round: '╭╮╰╯─│',
      }[style];
      const path = [];
      for (let c = c0; c <= c1; c++) path.push([c, r0]);
      for (let r = r0 + 1; r <= r1; r++) path.push([c1, r]);
      for (let c = c1 - 1; c >= c0; c--) path.push([c, r1]);
      for (let r = r1 - 1; r > r0; r--) path.push([c0, r]);
      if (clear) G.clear(c0, r0, c1, r1);
      const n = Math.round(path.length * clamp(draw));
      for (let i = 0; i < n; i++) {
        const [c, r] = path[i];
        let chr;
        if (c === c0 && r === r0) chr = S[0]; else if (c === c1 && r === r0) chr = S[1];
        else if (c === c0 && r === r1) chr = S[2]; else if (c === c1 && r === r1) chr = S[3];
        else if (r === r0 || r === r1) chr = S[4]; else chr = S[5];
        G.put(c, r, chr, a);
      }
      if (title && n >= Math.min(path.length, c1 - c0)) {
        const t = ` ${title} `;
        G.clear(c0 + 2, r0, c0 + 1 + t.length, r0);
        G.text(c0 + 2, r0, t, { a: titleA });
      }
    },
    /** Blackens cells (an opaque window over what is behind it). */
    clear(c0, r0, c1, r1) {
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.fillStyle = '#000';
      g.fillRect(x + c0 * cw, y + r0 * ch, (c1 - c0 + 1) * cw, (r1 - r0 + 1) * ch);
      g.globalCompositeOperation = 'lighter';
    },
    /**
     * A horizontal bar `len` cells long (fractions end in an eighth block) from (col, row).
     * `shade` fills it with ▓ or ▒ instead of █.
     */
    bar(col, row, len, { a = LV.text, shade = '█' } = {}) {
      const whole = Math.floor(len + 1e-6), frac = Math.round((len - whole) * 8);
      for (let i = 0; i < whole; i++) G.put(col + i, row, shade, a);
      if (frac > 0) G.put(col + whole, row, EIGHTHS_LEFT[frac], a);
    },
    /** A vertical bar `len` cells high standing on (col, row) (its bottom cell). */
    column(col, row, len, { a = LV.text, shade = '█' } = {}) {
      const whole = Math.floor(len + 1e-6), frac = Math.round((len - whole) * 8);
      for (let i = 0; i < whole; i++) G.put(col, row - i, shade, a);
      if (frac > 0) G.put(col, row - whole, EIGHTHS_LOW[frac], a);
    },
    /** The block cursor at (col, row), at `a`. */
    cursor(col, row, a = LV.bold) {
      if (a <= 0.003) return;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, a);
      g.fillStyle = '#fff';
      g.fillRect(x + col * cw + 1, y + row * ch + Math.round(ch * 0.1), cw - 2, Math.round(ch * 0.8));
    },
    /** The cell under a point in px, and whether the point is on the grid. */
    cellAt(px, py) { return [Math.floor((px - x) / cw), Math.floor((py - y) / ch)]; },
    /** The box of cells (c0, r0)–(c1, r1) in px, inclusive. */
    rect(c0, r0, c1 = c0, r1 = r0) { return { x: x + c0 * cw, y: y + r0 * ch, w: (c1 - c0 + 1) * cw, h: (r1 - r0 + 1) * ch }; },
  };
  return G;
}

// ---------------------------------------------------------------- banner letters

const banners = new Map();
// Capitals drawn from dots of their own in banner letters: 8 half dots wide, 7 dots tall.
const DOTS = {
  M: ['##....##', '###..###', '##.##.##', '##.##.##', '##....##', '##....##', '##....##'],
  W: ['##....##', '##....##', '##....##', '##.##.##', '##.##.##', '###..###', '##....##'],
  0: ['.######.', '##....##', '##....##', '##.##.##', '##....##', '##....##', '.######.'],
};
const QUAD = [' ', '▗', '▖', '▄', '▝', '▐', '▞', '▟', '▘', '▚', '▌', '▙', '▀', '▜', '▛', '█'];
/**
 * Big letters for a title, built of quadrant-block characters. VT323 is drawn on a grid of
 * dots (a dot is 0.08 em) with strokes placed on half dots, so the text is rasterised large and
 * read back at half-dot width and full-dot height: every cell then takes 2 × 2 of those pixels
 * and becomes one of ' ▘▝▖▗▀▄▌▐▚▞▛▜▙▟█'. A letter is 5 cells wide and its capitals 3.5 cells
 * tall. `lines` are lists of {c, em} from wrap(); returns {cols, rows, lineRows, cells}, where
 * cells[row][col] = [chr, em].
 */
export function banner(lines) {
  const key = JSON.stringify(lines);
  if (banners.has(key)) return banners.get(key);
  const dot = 10, fs = dot / 0.08;                 // 125 px: one dot is 10 px
  const adv = 5 * dot, lineDots = 14;              // advance 5 dots; a banner line is 14 dots
  const cols = Math.max(1, ...lines.map(l => l.length)) * 5;
  const rows = lines.length * (lineDots / 2);
  const c = document.createElement('canvas');
  c.width = cols * 2 * (dot / 2) + dot; c.height = lines.length * lineDots * dot;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `${fs}px VT323`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  lines.forEach((line, li) => line.forEach((cell, i) => {
    const own = DOTS[cell.c];
    if (!own) { g.fillText(cell.c, i * adv, (li * lineDots + 11) * dot); return; }
    // letters whose half-dot strokes break up at this size: drawn from their own dots
    own.forEach((row, r) => [...row].forEach((v, k) => { if (v === '#') g.fillRect(i * adv + (k + 1) * dot / 2, (li * lineDots + 4 + r) * dot, dot / 2, dot); }));
  }));
  const d = g.getImageData(0, 0, c.width, c.height).data;
  // pixel (hx, vy): half dot across, whole dot down
  const on = (hx, vy) => {
    const x = Math.floor(hx * dot / 2 + dot / 4), y = Math.floor(vy * dot + dot / 2);
    return x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 127 ? 1 : 0;
  };
  const cells = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    const li = Math.floor(r / (lineDots / 2));
    for (let col = 0; col < cols; col++) {
      const k = (on(col * 2, r * 2) << 3) | (on(col * 2 + 1, r * 2) << 2) | (on(col * 2, r * 2 + 1) << 1) | on(col * 2 + 1, r * 2 + 1);
      const cell = lines[li][Math.floor(col / 5)];
      row.push([QUAD[k], !!(cell && cell.em)]);
    }
    cells.push(row);
  }
  const out = { cols, rows, cells, lineRows: lineDots / 2 };
  banners.set(key, out);
  return out;
}

/**
 * `str` in banner letters on grid G from (col, row), one cached letter at a time (for numbers
 * that change every frame). Each letter is 5 cells wide, 7 rows tall. Returns the next column.
 */
export function bannerText(G, col, row, str, { a = LV.text } = {}) {
  let c = col;
  for (const ch of str) {
    const B = banner([[{ c: ch, em: false }]]);
    B.cells.forEach((line, r) => line.forEach(([q], i) => { if (q !== ' ') G.put(c + i, row + r, q, a); }));
    c += 5;
  }
  return c;
}

/**
 * A headline set as large as it fits an area {x, y, w, h} (px) of monitor M: banner letters on
 * the largest grid (cells `cwMax` down to `cwMin` px wide at 1080p) where the wrapped text fits
 * in at most `maxLines` lines, else plain text on the text grid. Returns {grid, banner (or
 * null), lines, cols, rows, box (px), draw(time, opts)}; draw decodes it in: every cell spins
 * through random blocks and settles, left to right over `dur` from `at`; accent cells at `emA`.
 */
export function headline(M, text, area, { maxLines = 3, cwMax = 16, cwMin = 9, upper = true } = {}) {
  const words = upper ? text.toUpperCase() : text;
  for (let k = cwMax; k >= cwMin; k--) {
    const cw = Math.max(4, Math.round(k * M.scale)), ch = Math.round(cw * 2.5);
    const per = Math.floor(area.w / (5 * cw));
    if (per < 4) continue;
    const lines = wrap(words, per);
    if (lines.length > maxLines || lines.some(l => l.length > per)) continue;
    const B = banner(lines);
    if (B.rows * ch > area.h) continue;
    const grid = M.grid({ cw, ch, cols: B.cols, rows: B.rows, area: { x: area.x, y: area.y, w: B.cols * cw, h: B.rows * ch }, align: 'left' });
    return {
      grid, banner: B, lines, cols: B.cols, rows: B.rows, box: grid.rect(0, 0, B.cols - 1, B.rows - 1),
      draw(time, { at = 0, dur = 0.9, a = LV.text, emA = LV.hot, seed = 'headline', spin = 0.35 } = {}) {
        const st = step12(time);
        B.cells.forEach((row, r) => row.forEach(([chr, em], c) => {
          const settle = at + dur * (0.75 * c / B.cols + 0.25 * random(seed, r * 977 + c));
          if (time < settle - spin) return;
          if (time < settle) {
            if (chr === ' ' && random(`${seed}-e`, r * 31 + c) > 0.25) return;
            grid.put(c, r, QUAD[1 + Math.floor(random(`${seed}-n`, (r * 977 + c) * 7 + st) * 15)], LV.dim * 0.8);
            return;
          }
          if (chr === ' ') return;
          const k = 1 + 0.6 * Math.exp(-(time - settle) / 0.1);
          grid.put(c, r, chr, Math.min(1, (em ? emA : a) * k));
        }));
      },
    };
  }
  // too long for banner letters: plain text on the text grid
  const grid = M.grid({ area, align: 'left' });
  const lines = wrap(text, grid.cols);
  return {
    grid, banner: null, lines, cols: grid.cols, rows: lines.length, box: grid.rect(0, 0, grid.cols - 1, lines.length - 1),
    draw(time, { at = 0, dur = 0.9, a = LV.bold, emA = LV.hot } = {}) {
      const total = lines.reduce((n, l) => n + l.length, 0);
      let n = Math.floor(clamp((time - at) / dur) * total);
      lines.forEach((l, r) => { grid.line(0, r, l, { a, emA, n }); n -= l.length; });
    },
  };
}

// ---------------------------------------------------------------- the CRT pass (WebGL2)

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
// Soft copy at half size: the first step of the bloom chain.
const DOWN = `#version 300 es
precision highp float; uniform sampler2D src; uniform vec2 px; uniform vec2 dst; out vec4 o;
void main(){ vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv).rgb * .25 + (texture(src, uv + px * vec2(1, 1)).rgb + texture(src, uv + px * vec2(-1, 1)).rgb
    + texture(src, uv + px * vec2(1, -1)).rgb + texture(src, uv + px * vec2(-1, -1)).rgb) * .1875;
  o = vec4(c, 1); }`;
const BLUR = `#version 300 es
precision highp float; uniform sampler2D src; uniform vec2 dir; uniform vec2 dst; out vec4 o;
void main(){ vec2 uv = gl_FragCoord.xy / dst;
  float w[5] = float[](.2270270270, .1945945946, .1216216216, .0540540541, .0162162162);
  vec3 c = texture(src, uv).rgb * w[0];
  for (int i = 1; i < 5; i++) { c += (texture(src, uv + dir * float(i) * 1.4).rgb + texture(src, uv - dir * float(i) * 1.4).rgb) * w[i]; }
  o = vec4(c, 1); }`;
const COMP = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D beam, b1, b2, b3, b4;
uniform vec2 res; uniform vec4 glassRect; uniform float radius, curve, scale;
uniform vec3 cLow, cMid, cHot, cGlass, cBezel, cEdge;
uniform float scan, scanPx, glow, halo, spread, flick, grain, power, off, expo, refl;
float ss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 phos(float a){
  vec3 c = mix(cLow, cMid, ss(.0, .62, a)) * a * 1.32;
  c += cHot * ss(.66, 1.05, a) * .62;
  return c;
}
void main(){
  vec2 P = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 C = (glassRect.xy + glassRect.zw) * .5, Hh = (glassRect.zw - glassRect.xy) * .5;
  vec2 n = (P - C) / Hh;
  // the glass bulges: toward the edges the raster is sampled farther out
  vec2 d = n * (1. + curve * vec2(n.y * n.y, n.x * n.x));
  // power on (dot, line, raster) and off (raster, line, dot)
  float sx = 1., sy = 1., boost = 0., lineI = 0.;
  if (power < 1.) { sx = max(.002, ss(0., .45, power)); sy = max(.004, ss(.45, 1., power)); boost = pow(1. - sy, 2.) * 1.4; lineI = 1. - ss(.45, .8, power); }
  if (off > 0.) { sy = max(.004, 1. - ss(0., .5, off)); sx = max(.002, 1. - ss(.5, .92, off)); boost = max(boost, pow(1. - sy, 2.) * 1.4); lineI = max(lineI, ss(.3, .5, off) * (1. - ss(.92, 1., off))); }
  vec2 dq = vec2(d.x / sx, d.y / sy);
  vec2 q = C + dq * Hh;
  vec2 uv = q / res;
  float inRaster = step(abs(dq.x), 1.) * step(abs(dq.y), 1.);
  vec2 s = vec2(spread * scale / res.x, 0.);
  float a = (texture(beam, uv).r * .56 + (texture(beam, uv + s).r + texture(beam, uv - s).r) * .22) * expo * inRaster;
  vec3 B = texture(b1, uv).rgb * .55 + texture(b2, uv).rgb * .6 + texture(b3, uv).rgb * .55 + texture(b4, uv).rgb * .5;
  float bl = B.r * expo * inRaster, ha = (texture(b3, uv).r * .5 + texture(b4, uv).r) * expo * inRaster;
  vec3 col = phos(a) + cMid * bl * glow + cLow * ha * halo;
  // scanlines: dark gaps between the beam's lines, narrower where the light is strong
  float L = clamp(a + bl * .3, 0., 1.);
  float ph = .5 - .5 * cos(6.2831853 * q.y / (scanPx * scale));
  col *= 1. - scan * ph * (1. - .55 * L);
  // phosphor grain (fixed in the glass) and the high-voltage flicker
  col *= 1. + (h2(floor(P / max(1., 1.6 * scale))) - .5) * grain * L;
  col *= 1. + flick;
  // the glass: unlit phosphor, darker toward the corners, a soft reflection top left
  float vig = 1. - .32 * dot(n * n, vec2(.55, .7)) - .5 * n.x * n.x * n.y * n.y;
  vec3 glassC = cGlass * (.75 + .25 * vig);
  col = col * vig + glassC;
  float r1 = ss(1.1, .0, length((n - vec2(-.62, -.58)) * vec2(.8, 1.25)));
  col += vec3(.9, 1., .95) * r1 * r1 * .028 * refl;
  col += cGlass * 2.2 * ss(.15, .0, abs(n.y + .93)) * ss(1., .2, abs(n.x)) * refl;
  // the power line: a hot trace (a dot at first) while the raster opens or closes, and the
  // raster itself lit faintly while it opens
  vec2 dc = abs(P - C);
  float halfLen = sx * Hh.x;
  float core = ss(2.6 * scale, .6 * scale, dc.y) * ss(halfLen + 2. * scale, max(0., halfLen - 2. * scale), dc.x);
  float hal = exp(-dc.y / (14. * scale)) * ss(halfLen + 40. * scale, max(0., halfLen - 10. * scale), dc.x);
  col += max(col - glassC, 0.) * boost + (cMid * .1 * boost * inRaster + lineI * (cHot * core * 1.1 + cMid * hal * .35)) * expo;
  // the bezel: dark plastic, a lighter lip where it meets the glass, lit by the screen's glow
  float e = sdBox(P - C, Hh, radius * scale);
  float inside = 1. - ss(-.8, .8, e);
  vec2 cuv = clamp(P, glassRect.xy, glassRect.zw) / res;
  float spill = (texture(b3, cuv).r + texture(b4, cuv).r * 1.4) * expo;
  float grad = clamp((P.y / res.y), 0., 1.);
  vec3 bez = cBezel * (1.12 - .3 * grad) * (.96 + .08 * h2(floor(P / (2. * scale))));
  float lip = ss(9. * scale, 1.5 * scale, e) * ss(0., 1.5 * scale, e);
  bez = mix(bez, cEdge, lip * .8);
  bez += cMid * spill * .16 * ss(26. * scale, 0., e);
  // the glass sits a little inside the bezel: a shadow along the rim
  col *= mix(1., .45, ss(-10. * scale, 0., e));
  o = vec4(clamp(mix(bez, col, inside), 0., 1.), 1.);
}`;

function crtPass(canvas, W, H) {
  const sync = new Uint8Array(4);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`crt: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const prog = fs => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`crt: ${gl.getProgramInfoLog(p)}`);
    const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); U[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, U };
  };
  const P = { down: prog(DOWN), blur: prog(BLUR), comp: prog(COMP) };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const fbo = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const tBeam = tex(W, H);
  const levels = [2, 4, 8, 16].map(k => ({ a: fbo(Math.ceil(W / k), Math.ceil(H / k)), b: fbo(Math.ceil(W / k), Math.ceil(H / k)) }));
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = target => {
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return (beam, o) => {
    bind(0, tBeam);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, beam);
    // bloom: halve, blur across, blur down; four levels
    let src = { t: tBeam, w: W, h: H };
    for (const lv of levels) {
      gl.useProgram(P.down.p); bind(0, src.t);
      gl.uniform1i(P.down.U.src, 0); gl.uniform2f(P.down.U.px, 1 / src.w, 1 / src.h); gl.uniform2f(P.down.U.dst, lv.a.w, lv.a.h);
      pass(lv.a);
      gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.src, 0); gl.uniform2f(P.blur.U.dst, lv.a.w, lv.a.h);
      bind(0, lv.a.t); gl.uniform2f(P.blur.U.dir, 1 / lv.a.w, 0); pass(lv.b);
      bind(0, lv.b.t); gl.uniform2f(P.blur.U.dir, 0, 1 / lv.a.h); pass(lv.a);
      src = lv.a;
    }
    const { p, U } = P.comp; gl.useProgram(p);
    bind(0, tBeam); levels.forEach((lv, i) => bind(i + 1, lv.a.t));
    ['beam', 'b1', 'b2', 'b3', 'b4'].forEach((name, i) => gl.uniform1i(U[name], i));
    gl.uniform2f(U.res, W, H);
    gl.uniform4fv(U.glassRect, o.glass);
    for (const k of ['radius', 'curve', 'scale', 'scan', 'scanPx', 'glow', 'halo', 'spread', 'flick', 'grain', 'power', 'off', 'expo', 'refl']) {
      if (!Number.isFinite(o[k])) throw new Error(`crt: ${k} is not a number`);
      gl.uniform1f(U[k], o[k]);
    }
    for (const k of ['cLow', 'cMid', 'cHot', 'cGlass', 'cBezel', 'cEdge']) gl.uniform3fv(U[k], o[k]);
    pass(null);
    // Wait for the picture: drawn in software, it can still be on its way when the frame is
    // captured. Reading one pixel back waits for it.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
  };
}

// ---------------------------------------------------------------- the monitor

/**
 * Sets up the monitor for one scene; call once (in `once()`). Options: width, height, seed,
 * phosphor (a PHOSPHORS name; default the theme's tokens), bezel (its width in vmin, 3.4),
 * curve (0.035), cell (the text grid's cell width in px at 1080p, 16).
 *
 * Returns M with: u (1 vmin), F (format: wide, tall), glass {x, y, w, h} (the lit area), safe
 * {x, y, w, h} (where text keeps clear of the curve), beam (the 2D context characters are drawn
 * into), grid(opts) (a character grid; default: the text grid over the safe area), begin(), and
 * end(time, opts) (the CRT pass). See the props of end() below.
 */
export function monitor(canvas, { width: W, height: H, seed = 'crt', phosphor, bezel = 3.4, curve = 0.035, cell = 16 } = {}) {
  canvas.width = W; canvas.height = H;
  const u = Math.min(W, H) / 100;
  const scale = Math.min(W, H) / 1080;
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2, u };
  const b = Math.round(bezel * u);
  const glass = { x: b, y: b, w: W - 2 * b, h: H - 2 * b };
  const inset = Math.round(3.2 * u);
  const safe = { x: glass.x + inset, y: glass.y + Math.round(inset * 0.8), w: glass.w - 2 * inset, h: glass.h - Math.round(inset * 1.6) };
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = W; beamCanvas.height = H;
  const beam = beamCanvas.getContext('2d', { alpha: false });
  const draw = crtPass(canvas, W, H);
  if (!draw) reportMissing('The CRT terminal style draws its screen through WebGL2, which this browser does not offer.');
  const ph = phosphorOf(phosphor);
  const css = getComputedStyle(document.documentElement);
  const bez = hexRgb(css.getPropertyValue('--bezel').trim() || '#151513');
  const edge = hexRgb(css.getPropertyValue('--bezel-edge').trim() || '#2b2a26');

  const M = {
    W, H, u, F, scale, glass, safe, beam, canvas: beamCanvas, seed, phosphor: ph,
    /**
     * A character grid. Defaults: cells `cell` px wide at 1080p (snapped to whole pixels),
     * 2.5 times as tall, as many as fit the safe area, centred in it. Give `cw` (px), `ch`,
     * `cols`/`rows` or an `area` {x, y, w, h} to make another (a picture grid, double size).
     */
    grid({ cw = Math.max(6, Math.round(cell * scale)), ch, cols, rows, area = safe, align = 'center' } = {}) {
      ch = ch || Math.round(cw * 2.5);
      cols = cols || Math.floor(area.w / cw);
      rows = rows || Math.floor(area.h / ch);
      const gx = align === 'left' ? area.x : Math.round(area.x + (area.w - cols * cw) / 2);
      const gy = Math.round(area.y + (area.h - rows * ch) / 2);
      return makeGrid(beamCanvas, { cw, ch, x: gx, y: gy, cols, rows });
    },
    /** Starts a frame: the beam canvas goes black. */
    begin() {
      beam.setTransform(1, 0, 0, 1, 0, 0);
      beam.globalCompositeOperation = 'source-over';
      beam.globalAlpha = 1;
      beam.fillStyle = '#000';
      beam.fillRect(0, 0, W, H);
      beam.globalCompositeOperation = 'lighter';
      return beam;
    },
    /**
     * Turns the beam into light. Options: power (0 → 1 at power-on: dot, line, raster), off
     * (0 → 1 at power-off), expo (overall brightness, 1), glow (bloom, 0.85), halo (0.5),
     * scan (scanline depth, 0.42), flicker (0.01: the brightness wavers on a 12/s step).
     */
    end(time, { power = 1, off = 0, expo = 1, glow = 0.85, halo = 0.5, scan = 0.42, flicker = 0.01, refl = 1 } = {}) {
      if (!draw) return;
      const fl = (random(`${seed}-flicker`, step12(time)) - 0.5) * 2 * flicker;
      draw(beamCanvas, {
        glass: [glass.x, glass.y, glass.x + glass.w, glass.y + glass.h],
        radius: 34, curve, scale, scan, scanPx: 3.6, glow, halo, spread: 1.3, flick: fl, grain: 0.1,
        power, off, expo, refl,
        cLow: hexRgb(ph.low), cMid: hexRgb(ph.mid), cHot: hexRgb(ph.hot), cGlass: hexRgb(ph.glass), cBezel: bez, cEdge: edge,
      });
    },
  };
  return M;
}

// ---------------------------------------------------------------- words for Studio

/**
 * Lays an HTML element (with data-prop) on the grid where the beam writes its text: same font,
 * size and lines, in transparent ink (theme.css `.words`). Studio finds and clicks it; the
 * picture is the beam's. `lines` is a list of strings (or of wrap() lines).
 */
export function proxy(el, G, col, row, lines, { scale = 1 } = {}) {
  const text = lines.map(l => (typeof l === 'string' ? l : l.map(c => c.c).join(''))).join('\n');
  if (el.dataset.text !== text) { el.textContent = text; el.dataset.text = text; }
  el.style.left = `${G.x + col * G.cw}px`;
  el.style.top = `${G.y + row * G.ch}px`;
  el.style.fontSize = `${(G.cw / 0.4) * scale}px`;
  el.style.lineHeight = `${G.ch * scale}px`;
  el.style.height = `${G.ch * scale * lines.length}px`;
}
