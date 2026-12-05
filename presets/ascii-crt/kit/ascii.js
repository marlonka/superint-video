/**
 * ascii-crt pictures: what the terminal shows is always characters. A picture is painted first
 * as a negative, a small grey canvas aligned to a character grid (white is light, black is the
 * dark glass; a few samples per cell), and then turned into characters cell by cell:
 *
 *  - `ascii`: every cell takes the glyph and brightness whose shape best matches the light in
 *    it, from a set of punctuation and a few letters, the way an ASCII artist draws edges with
 *    / \ | _ ( ) and fills tone with . : + * # @. Flat areas take a density ramp so they do not
 *    turn into a mess of letters; cells below a threshold stay blank, since the dark glass is
 *    what makes a picture read.
 *  - `blocks`: half and quadrant blocks for silhouettes, shades ░▒▓ for tone (bars, solid
 *    shapes, banners).
 *  - `density`: the ramp alone (skies, water, haze).
 *
 * Pictures build themselves: `show()` draws the cells with a reveal (a teletype scan, a decode
 * that settles each cell out of random glyphs, a rise through the tone ramp), all from time.
 */
import { random } from '/runtime/scene.js';
import { atlas, coverage, LV, step12, clamp } from './crt.js';

/** Characters a picture is drawn with, by mode. */
export const SETS = {
  /** Shapes for edges: what ASCII artists draw outlines with, plus the dense ramp characters. */
  ascii: ` .,:;'"\`^-_~=+*<>/\\|()[]{}!#%@`,
  /** Tone, dark to light: flat areas take these. */
  ramp: ' .,:;-~=+*#%@',
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const QUAD = [' ', '▗', '▖', '▄', '▝', '▐', '▞', '▟', '▘', '▚', '▌', '▙', '▀', '▜', '▛', '█'];

/**
 * A negative for a picture of cols × rows cells: a canvas of (cols · sx) × (rows · sy) pixels,
 * black, to paint light into (white = brightest). `g` is its 2D context; `w`, `h` its size.
 * Paint with fills in greys (`grey(v)`), gradients and shapes; motifs.js paints the subjects.
 */
export function negative(cols, rows, { sx = 4, sy = 10 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = cols * sx; canvas.height = rows * sy;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const N = {
    canvas, g, cols, rows, sx, sy, w: canvas.width, h: canvas.height,
    /** Clears to black (or a grey). */
    clear(v = 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = grey(v); g.fillRect(0, 0, N.w, N.h); },
  };
  N.clear();
  return N;
}

/** A grey as a CSS colour: grey(0.6). */
export const grey = v => { const k = Math.round(clamp(v) * 255); return `rgb(${k},${k},${k})`; };

const sets = new Map();
function glyphTable(A, chars, sx, sy) {
  const key = `${A.cw}x${A.ch}|${A.family}|${chars}|${sx}x${sy}`;
  if (sets.has(key)) return sets.get(key);
  const list = [...new Set([...chars])].filter(c => c !== ' ' && A.pos.has(c));
  const cov = coverage(A, list, sx, sy);
  const n = sx * sy;
  const vec = new Float32Array(list.length * n), norm = new Float32Array(list.length), mean = new Float32Array(list.length);
  list.forEach((c, k) => {
    const v = cov.get(c);
    let s2 = 0, s = 0;
    for (let i = 0; i < n; i++) { vec[k * n + i] = v[i]; s2 += v[i] * v[i]; s += v[i]; }
    norm[k] = s2; mean[k] = s / n;
  });
  // the ramp for flat areas: glyphs sorted by coverage
  const order = list.map((c, k) => [c, mean[k]]).sort((p, q) => p[1] - q[1]);
  const T = { list, vec, norm, mean, n, order, maxMean: Math.max(...mean) };
  sets.set(key, T);
  return T;
}

/**
 * Turns a negative into characters for a grid with cells `cw` px wide (the atlas size the
 * glyphs are measured at; default 12). Options:
 *  - mode: 'ascii' (shape-matched, default), 'density', 'blocks'
 *  - chars: the character set (SETS.ascii)
 *  - levels: brightness attributes to choose from ([LV.faint, LV.dim, LV.text, LV.bold])
 *  - blank: cells darker than this stay blank (0.07)
 *  - black, white, gamma: the light curve applied to the negative first (0, 1, 1)
 *  - ramp: the tone characters for flat cells (SETS.ramp)
 *  - flat: below this local contrast a cell takes the ramp instead of a shape (0.16)
 *  - dither: how much an ordered dither mixes neighbouring tones (0.8)
 *  - sharpen: unsharp mask over about a cell, so outlines survive the grid (0.5)
 * Returns {cols, rows, chr: string[], a: Float32Array, lum: Float32Array}.
 */
export function toCells(N, { cw = 12, ch, mode = 'ascii', chars = SETS.ascii, ramp = SETS.ramp, levels = [LV.faint, LV.dim, LV.text, LV.bold], blank = 0.07, gamma = 1, black = 0, white = 1, flat = 0.16, hot = 0.92, dither = 0.8, sharpen = 0.5 } = {}) {
  ch = ch || Math.round(cw * 2.5);
  const { cols, rows, sx, sy } = N;
  const data = N.g.getImageData(0, 0, N.w, N.h).data;
  // the light curve: black and white points, then gamma (a lookup per grey)
  const curve = new Float32Array(256);
  for (let v = 0; v < 256; v++) curve[v] = clamp((v / 255 - black) / Math.max(1e-3, white - black)) ** gamma;
  for (let k = 0; k < data.length; k += 4) data[k] = Math.round(curve[data[k]] * 255);
  if (sharpen > 0) unsharp(data, N.w, N.h, sx, sharpen);
  const n = sx * sy;
  const chr = new Array(cols * rows).fill(' ');
  const a = new Float32Array(cols * rows);
  const lum = new Float32Array(cols * rows);
  const T = new Float32Array(n);
  if (mode === 'blocks') {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      // four quadrants: mean light in each
      const q = [0, 0, 0, 0];
      for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
        const v = data[((r * sy + y) * N.w + c * sx + x) * 4] / 255;
        q[(y < sy / 2 ? 0 : 2) + (x < sx / 2 ? 0 : 1)] += v / (n / 4);
      }
      const m = (q[0] + q[1] + q[2] + q[3]) / 4;
      const i = r * cols + c;
      lum[i] = m;
      if (m < blank) continue;
      const hi = Math.max(...q);
      const bits = q.map(v => (v > hi * 0.5 && v > blank * 2 ? 1 : 0));
      const k = (bits[0] << 3) | (bits[1] << 2) | (bits[2] << 1) | bits[3];
      if (k === 15 && hi - Math.min(...q) < 0.25) {
        // even tone: a shade by how bright it is
        chr[i] = m > 0.8 ? '█' : m > 0.55 ? '▓' : m > 0.32 ? '▒' : '░';
        a[i] = m > 0.8 ? LV.text + (LV.bold - LV.text) * clamp((m - 0.8) / 0.2) : LV.text;
      } else {
        chr[i] = QUAD[k];
        a[i] = clamp(LV.dim + (LV.bold - LV.dim) * hi, 0, LV.hot);
      }
    }
    return { cols, rows, chr, a, lum };
  }
  const A = atlas(cw, ch);
  const G = glyphTable(A, chars, sx, sy);
  const R = glyphTable(A, ramp, sx, sy);
  const scale = Math.max(G.maxMean, R.maxMean);   // the brightest a cell of characters can look
  // the ramp as tone steps: every glyph at every level, sorted, near duplicates dropped
  // (a glyph keeps near the level its density suggests: no dim walls of dense characters, no
  // bright scatter of dots, so the tone climbs from sparse and dim to dense and bright)
  const steps = [];
  R.order.forEach(([c, mean], j) => {
    const at = (j / Math.max(1, R.order.length - 1)) * (levels.length - 1);
    levels.forEach((lv, li) => { if (Math.abs(li - at) <= 1.1) steps.push([c, lv, mean * lv]); });
  });
  steps.sort((p, q) => p[2] - q[2]);
  const tones = [[' ', 0, 0]];
  for (const st of steps) if (st[2] - tones[tones.length - 1][2] > scale * 0.018) tones.push(st);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let s = 0, s2 = 0;
    for (let y = 0; y < sy; y++) {
      const row = ((r * sy + y) * N.w + c * sx) * 4;
      for (let x = 0; x < sx; x++) {
        const v = data[row + x * 4] / 255;
        T[y * sx + x] = v; s += v; s2 += v * v;
      }
    }
    const m = s / n, i = r * cols + c;
    lum[i] = m;
    if (m < blank) continue;
    const contrast = Math.sqrt(Math.max(0, s2 / n - m * m));
    if (mode === 'density' || contrast < flat) {
      // tone: a step of the ramp, dithered between neighbours with a 4 × 4 ordered matrix
      const pos = clamp(m) * (tones.length - 1) + (BAYER[(r & 3) * 4 + (c & 3)] - 0.5) * dither;
      const k = Math.max(0, Math.min(tones.length - 1, Math.round(pos)));
      if (k === 0) continue;
      chr[i] = tones[k][0];
      a[i] = m > hot ? LV.hot : tones[k][1];
      continue;
    }
    // shape: minimise |T·k − a·G|² + a tone term over every glyph and level
    let bestK = -1, bestA = 0, bestErr = Infinity;
    const k0 = scale * levels[levels.length - 1];
    let tt = 0;
    for (let j = 0; j < n; j++) tt += T[j] * T[j] * k0 * k0;
    for (let k = 0; k < G.list.length; k++) {
      let dot = 0;
      const o = k * n;
      for (let j = 0; j < n; j++) dot += T[j] * G.vec[o + j];
      dot *= k0;
      for (const lv of levels) {
        const err = tt - 2 * lv * dot + lv * lv * G.norm[k] + 1.6 * n * (m * k0 - lv * G.mean[k]) ** 2;
        if (err < bestErr) { bestErr = err; bestK = k; bestA = lv; }
      }
    }
    // blank wins when nothing explains the light better than the dark glass
    if (bestK < 0 || tt + 1.6 * n * (m * k0) ** 2 <= bestErr) continue;
    chr[i] = G.list[bestK];
    a[i] = m > hot ? LV.hot : bestA;
  }
  return { cols, rows, chr, a, lum };
}

/** Unsharp mask on the red channel: v + k (v − blur), blur a box of about one cell. */
function unsharp(data, w, h, r, k) {
  const src = new Float32Array(w * h), tmp = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) src[i] = data[i * 4] / 255;
  const R = Math.max(1, Math.round(r));
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -R; x <= R; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / (2 * R + 1);
      acc += src[y * w + Math.min(w - 1, x + R + 1)] - src[y * w + Math.max(0, x - R)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -R; y <= R; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      const blur = acc / (2 * R + 1);
      const v = src[y * w + x];
      data[(y * w + x) * 4] = Math.round(clamp(v + k * (v - blur)) * 255);
      acc += tmp[Math.min(h - 1, y + R + 1) * w + x] - tmp[Math.max(0, y - R) * w + x];
    }
  }
}

const NOISE = '.:-=+*#%@/\\|<>[]{}01';
/**
 * Draws cells on grid G from (col, row). Options:
 *  - gain: multiplies every intensity (1)
 *  - reveal: null (all shown) or {mode, at, dur, …}:
 *      'scan'    rows arrive top to bottom like a teletype (dur for the whole picture); the
 *                newest cells flash
 *      'decode'  each cell spins through random glyphs (12 a second) and settles at its own
 *                seeded time within [at, at + dur]; bright cells settle first
 *      'expose'  the picture rises through its tones: bright cells first, the faint last
 *      'wipe'    columns arrive left to right
 *  - out: {at, dur}: the picture leaves (cells decay out in a seeded order)
 *  - time: the scene time (needed for reveals)
 *  - clip: [c0, r0, c1, r1] cells of the picture to draw (others skipped)
 */
export function show(G, cells, col, row, { gain = 1, reveal = null, out = null, time = 0, seed = 'pic', clip = null } = {}) {
  const { cols, rows, chr, a } = cells;
  const st = step12(time);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (clip && (c < clip[0] || r < clip[1] || c > clip[2] || r > clip[3])) continue;
      const i = r * cols + c;
      let ch = chr[i], lv = a[i] * gain;
      if (ch === ' ' && !reveal) continue;
      let k = 1;
      if (reveal) {
        const { mode = 'scan', at = 0, dur = 2 } = reveal;
        if (mode === 'scan') {
          const tc = at + dur * (r + c / cols) / rows;
          if (time < tc) continue;
          const age = time - tc;
          k = 1 + 0.7 * Math.exp(-age / 0.08);
        } else if (mode === 'wipe') {
          const tc = at + dur * (c + r / rows * 0.6) / cols;
          if (time < tc) continue;
          k = 1 + 0.6 * Math.exp(-(time - tc) / 0.08);
        } else if (mode === 'expose') {
          const tc = at + dur * (1 - clamp(cells.lum[i] * 1.2)) * (0.85 + 0.15 * random(seed, i));
          if (time < tc) continue;
          k = clamp((time - tc) / 0.25);
        } else if (mode === 'decode') {
          const settle = at + dur * (0.15 + 0.85 * (0.55 * random(seed, i) + 0.45 * (1 - clamp(cells.lum[i] * 1.3))));
          const start = settle - (reveal.spin ?? 0.5);
          if (time < start) continue;
          if (time < settle) {
            if (ch === ' ' && random(seed, i + 7e5) > 0.35) continue;
            ch = NOISE[Math.floor(random(`${seed}-n`, i * 31 + st) * NOISE.length)];
            lv = LV.dim * (0.6 + 0.6 * random(`${seed}-v`, i + st));
          } else k = 1 + 0.5 * Math.exp(-(time - settle) / 0.1);
        }
      }
      if (ch === ' ') continue;
      if (out && time > out.at) {
        const t0 = out.at + (out.dur ?? 0.4) * random(`${seed}-out`, i);
        if (time > t0) k *= Math.exp(-(time - t0) / 0.09);
      }
      G.put(col + c, row + r, ch, Math.min(LV.hot, lv * k));
    }
  }
}

/** The box of cells a picture covers on grid G, in px (for actors). */
export const boxOf = (G, cells, col, row) => G.rect(col, row, col + cells.cols - 1, row + cells.rows - 1);

/**
 * A sprite: lines of characters drawn as they are (ASCII line art), on grid G from (col, row).
 * Spaces are transparent; with `opaque` each line is blackened from its first to its last
 * character first, so the sprite hides what is behind it. `a` is the intensity, `tone` maps
 * single characters to their own intensity (e.g. {'#': LV.bold, '.': LV.dim}). `n` limits how
 * many characters show (row by row, for a sprite that types itself). Returns {cols, rows}.
 */
export function sprite(G, col, row, lines, { a = LV.text, tone = null, opaque = false, n = Infinity, flip = false } = {}) {
  let shown = 0;
  const rows = lines.length;
  let cols = 0;
  const MIRROR = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '[': ']', ']': '[', '{': '}', '}': '{', '▌': '▐', '▐': '▌', '◄': '►', '►': '◄' };
  lines.forEach((line, r) => {
    let chars = [...line];
    if (flip) chars = chars.reverse().map(c => MIRROR[c] || c);
    cols = Math.max(cols, chars.length);
    if (opaque) {
      const first = chars.findIndex(c => c !== ' ');
      let last = -1;
      chars.forEach((c, i) => { if (c !== ' ') last = i; });
      if (first >= 0) G.clear(col + first, row + r, col + last, row + r);
    }
    chars.forEach((c, i) => {
      if (c === ' ' || shown >= n) return;
      shown++;
      G.put(col + i, row + r, c, tone && tone[c] !== undefined ? tone[c] : a);
    });
  });
  return { cols, rows };
}

// ---------------------------------------------------------------- drawing in characters

/**
 * A view of grid G that prints only up to `row` (fractional): rows above it are drawn, the row
 * itself from the left up to its fraction of the width and brighter (the line being printed),
 * nothing below. Pass it to any drawing helper for a picture that prints itself line by line.
 */
export function upTo(G, row, { boost = 0.7 } = {}) {
  const r0 = Math.floor(row), edge = (row - r0) * G.cols;
  return {
    ...G,
    put(c, r, chr, a, inv) {
      if (r < r0) G.put(c, r, chr, a, inv);
      else if (r === r0 && c <= edge) G.put(c, r, chr, Math.min(1, a * (1 + boost)), inv);
    },
    clear(c0, ra, c1, rb) {
      if (ra < r0) G.clear(c0, ra, c1, Math.min(rb, r0 - 1));
      if (ra <= r0 && rb >= r0 && c0 <= edge) G.clear(c0, r0, Math.min(c1, Math.floor(edge)), r0);
    },
  };
}

/**
 * Stars over the cells (c0, r0)–(c1, r1): mostly `.`, some `+` and `*`, a rare bright `✦`-like
 * `+` in bold; `density` stars per hundred cells; a few twinkle (stepped, 3 a second).
 */
export function starfield(G, c0, r0, c1, r1, { seed = 'stars', density = 1.6, time = 0, a = 1, skip = null } = {}) {
  const st = Math.floor(time * 3);
  const n = Math.round((c1 - c0 + 1) * (r1 - r0 + 1) * density / 100);
  for (let i = 0; i < n; i++) {
    const c = c0 + Math.floor(random(seed, i) * (c1 - c0 + 1)), r = r0 + Math.floor(random(seed, i + 5e4) * (r1 - r0 + 1));
    if (skip && skip(c, r)) continue;
    const k = random(seed, i + 1e5);
    const tw = random(`${seed}-tw`, i * 13 + st) < 0.1;
    const chr = k < 0.04 ? '*' : k < 0.16 ? '+' : k < 0.3 ? '·' : '.';
    const lv = (k < 0.16 ? LV.bold : k < 0.5 ? LV.text : LV.dim) * (tw ? 0.4 : 1) * a;
    G.put(c, r, chr, lv);
  }
}

/** The character for a line segment through a cell, by its slope (dy/dx in cells). */
export function slopeChar(dx, dy, low = false) {
  const ang = Math.atan2(dy * 2, dx);                 // cells are twice as tall as wide
  const k = ((ang % Math.PI) + Math.PI) % Math.PI;     // 0..π
  if (k < 0.35 || k > Math.PI - 0.35) return low ? '_' : '-';
  if (k > Math.PI / 2 - 0.4 && k < Math.PI / 2 + 0.4) return '|';
  return k < Math.PI / 2 ? '\\' : '/';
}

/**
 * The character for an outline crossing a cell: `slope` is the line's steepness in pixels
 * (|dy/dx|), `pos` where it runs in the cell (0 top, 1 bottom), `rising` whether it climbs to
 * the right. Flat lines step through ¯ - _, shallow ones through ' - . (the way ASCII artists
 * draw a curve as .-'), steeper ones take / \ and |.
 */
export function edgeChar(slope, pos, rising) {
  if (slope > 3) return '|';
  if (slope > 1.6) return rising ? '/' : '\\';
  if (slope > 0.6) return pos > 0.6 ? '_' : rising ? '/' : '\\';
  if (slope > 0.22) return pos < 0.34 ? (rising ? '\'' : '`') : pos < 0.67 ? '-' : '.';
  return pos < 0.34 ? '¯' : pos < 0.67 ? '-' : '_';
}

/**
 * A crest: for every column from c0 to c1 the height `top(col)` (a row, fractional), drawn as
 * a line of edge characters (¯ - _ . ' / \ |, by slope and by where it runs in the cell, so a
 * gentle hill reads as a smooth line), with a texture below it down to `bottom` that thins
 * with depth (`fill` characters, dimmer further down). For hills, dunes, a ridge, a roofline.
 */
export function crest(G, c0, c1, top, { bottom = G.rows - 1, a = LV.text, fillA = LV.faint, fill = '.:', seed = 'crest', density = 0.35, clear = true } = {}) {
  for (let c = c0; c <= c1; c++) {
    const y0 = top(c - 0.5), y1 = top(c + 0.5);
    const lo = Math.min(y0, y1), hi = Math.max(y0, y1);
    const r0 = Math.floor(lo), r1 = Math.floor(hi);
    if (clear) G.clear(c, r0, c, Math.min(bottom, G.rows - 1));
    const rising = y1 < y0;
    if (r0 === r1) G.put(c, r0, edgeChar(((hi - lo) * G.ch) / G.cw, (lo + hi) / 2 - r0, rising), a);
    else {
      // a steep stretch: one character in every row whose middle the line crosses here
      let any = false;
      for (let r = r0; r <= r1; r++) {
        if (r + 0.5 < lo || r + 0.5 >= hi) continue;
        G.put(c, r, hi - lo >= 2.5 ? '|' : rising ? '/' : '\\', a);
        any = true;
      }
      if (!any) { const m = (lo + hi) / 2; G.put(c, Math.floor(m), edgeChar(((hi - lo) * G.ch) / G.cw, m - Math.floor(m), rising), a); }
    }
    for (let rr = r1 + 1; rr <= bottom; rr++) {
      const depth = (rr - r1) / Math.max(1, bottom - r1);
      if (random(seed, c * 977 + rr) < density * (1 - depth * 0.6)) G.put(c, rr, fill[Math.floor(random(seed, c * 31 + rr * 7) * fill.length)], fillA * (1 - depth * 0.5));
    }
  }
}

/**
 * A disc of radius R (px) centred at (x, y) (px on the beam canvas) as ASCII line art: an
 * outline of edge characters by where the circle crosses each cell, and the inside from
 * `fill(u, v, col, row)` (u, v from -1 to 1 across the disc) returning [chr, a] or null.
 * `edgeA(u, v)` gives the outline's intensity (default `a`). Returns its cells {c0, r0, c1, r1}.
 */
export function disc(G, x, y, R, { a = LV.text, fill = null, edgeA = null, clear = false } = {}) {
  const c0 = Math.floor((x - R - G.x) / G.cw) - 1, c1 = Math.ceil((x + R - G.x) / G.cw);
  const r0 = Math.floor((y - R - G.y) / G.ch) - 1, r1 = Math.ceil((y + R - G.y) / G.ch);
  const SX = 4, SY = 8;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const X0 = G.x + c * G.cw, Y0 = G.y + r * G.ch;
      let n = 0;
      for (let j = 0; j < SY; j++) {
        for (let i = 0; i < SX; i++) {
          const dx = X0 + ((i + 0.5) * G.cw) / SX - x, dy = Y0 + ((j + 0.5) * G.ch) / SY - y;
          if (dx * dx + dy * dy <= R * R) n++;
        }
      }
      const cov = n / (SX * SY);
      if (cov === 0) continue;
      const cx = X0 + G.cw / 2 - x, cy = Y0 + G.ch / 2 - y;
      const u = cx / R, v = cy / R;
      if (clear) G.clear(c, r, c, r);
      if (cov >= 0.97) {
        const f = fill && fill(u, v, c, r);
        if (f) G.put(c, r, f[0], f[1]);
        continue;
      }
      if (cov < 0.12) continue;
      const len = Math.hypot(cx, cy) || 1, nx = cx / len, ny = cy / len;
      const slope = Math.abs(nx) / Math.max(1e-6, Math.abs(ny));
      G.put(c, r, edgeChar(slope, ny < 0 ? 1 - cov : cov, nx * ny > 0), edgeA ? edgeA(u, v) : a);
    }
  }
  return { c0, r0, c1, r1 };
}

/**
 * The moon as ASCII line art at (x, y) px, radius R: a dotted face (`:`), darker seas (`.`), a
 * few craters (`o`), the dark side left blank inside a faint outline (`phase` 0..1 lit from the
 * left), and a sparse halo of dots.
 */
export function moonArt(G, x, y, R, { phase = 0.85, a = LV.text, seed = 'moon', halo = 0.1 } = {}) {
  const TAU = Math.PI * 2;
  // night lies beyond the terminator, half an ellipse from pole to pole
  const k = 2 * phase - 1;
  const dark = (u, v) => phase < 0.999 && u > k * Math.sqrt(Math.max(0, 1 - v * v));
  const seas = [0, 1, 2, 3, 4].map(i => {
    const t = random(seed, i) * TAU, d = 0.12 + 0.45 * random(seed, i + 9);
    return { u: Math.cos(t) * d, v: Math.sin(t) * d, r: 0.16 + 0.18 * random(seed, i + 19) };
  });
  if (halo > 0) {
    const n = Math.round(R * R * 0.004 * halo * 10);
    for (let i = 0; i < n; i++) {
      const t = random(`${seed}-h`, i) * TAU, d = R * (1.18 + 0.5 * random(`${seed}-h`, i + 999) ** 1.5);
      const c = Math.floor((x + Math.cos(t) * d - G.x) / G.cw), r = Math.floor((y + Math.sin(t) * d - G.y) / G.ch);
      G.put(c, r, '.', a * (0.55 - (d / R - 1.18)) * 0.7);
    }
  }
  return disc(G, x, y, R, {
    a,
    clear: true,
    edgeA: (u, v) => (dark(u, v) ? a * 0.35 : a),
    fill: (u, v, c, r) => {
      if (dark(u, v)) return null;
      const sea = seas.some(S => ((u - S.u) / (S.r * 1.25)) ** 2 + ((v - S.v) / S.r) ** 2 < 1);
      if (random(`${seed}-c`, c * 131 + r) < 0.03) return ['o', a * 0.8];
      return sea ? ['.', a * 0.6] : [':', a * 0.8];
    },
  });
}

/**
 * A building of w × h cells standing with its base on row `base` from column `col`: walls of
 * `|`, a roof (flat `_`, a gable `/\`, a stepped top or a mast), windows on a grid that are lit
 * (`▪` bold) or dark (`.` faint) and switch now and then (`time`). `opaque` blackens it first so
 * it hides what is behind. Returns {col, w, top}.
 */
export function building(G, col, base, w, h, { seed = 'b', a = LV.dim, win = LV.bold, lit = 0.4, time = 0, roof = 'flat', opaque = true, window: wch = '▪' } = {}) {
  const top = base - h + 1;
  const peak = roof === 'gable' ? Math.floor(w / 2) : roof === 'mast' ? 5 : roof === 'step' ? 2 : 1;
  if (opaque) G.clear(col, top, col + w - 1, base);
  for (let r = top; r <= base; r++) { G.put(col, r, '|', a); G.put(col + w - 1, r, '|', a); }
  if (roof === 'gable') {
    for (let k = 0; k < peak; k++) {
      if (opaque) G.clear(col + k, top - 1 - k, col + w - 1 - k, top - 1 - k);
      G.put(col + k, top - 1 - k, '/', a);
      G.put(col + w - 1 - k, top - 1 - k, '\\', a);
    }
  } else {
    if (opaque) G.clear(col + 1, top - 1, col + w - 2, top - 1);
    for (let c = col + 1; c < col + w - 1; c++) G.put(c, top - 1, '_', a);
    if (roof === 'mast') {
      const mc = col + Math.floor(w / 2);
      for (let k = 1; k <= 3; k++) G.put(mc, top - 1 - k, '|', a);
      G.put(mc, top - 5, '*', Math.floor(time * 1.2) % 2 === 0 ? LV.hot : LV.faint);
    } else if (roof === 'step' && w >= 6) {
      for (let c = col + 2; c < col + w - 2; c++) G.put(c, top - 2, '_', a);
      G.put(col + 1, top - 1, '|', a); G.put(col + w - 2, top - 1, '|', a);
    }
  }
  const st = Math.floor(time * 0.7);
  for (let r = top + 1; r < base; r += 2) {
    for (let c = col + 2; c < col + w - 2; c += 2) {
      const k = c * 131 + r * 7;
      const on = (random(`${seed}-w`, k) < lit) !== (random(`${seed}-f`, k + st * 9973) < 0.03);
      G.put(c, r, on ? wch : '.', on ? win : LV.faint);
    }
  }
  return { col, w, top: top - peak };
}

/**
 * Water over (c0, r0)–(c1, r1): sparse ripples (`~ -`) that move on a step, denser and brighter
 * toward the viewer, and columns of broken reflections under lights [{col, a, w}].
 */
export function waterRows(G, c0, r0, c1, r1, { time = 0, seed = 'water', a = LV.dim, lights = [] } = {}) {
  const st = Math.floor(time * 5);
  for (let r = r0; r <= r1; r++) {
    const depth = (r - r0) / Math.max(1, r1 - r0);
    for (let c = c0; c <= c1; c++) {
      const k = random(`${seed}-${st}`, r * 1009 + c);
      if (k < 0.035 + 0.06 * depth) G.put(c, r, k < 0.02 ? '~' : '-', a * (0.45 + 0.55 * depth));
    }
    for (const L of lights) {
      const w = (L.w ?? 2) * (0.6 + depth * 0.8);
      for (let dc = -Math.ceil(w); dc <= Math.ceil(w); dc++) {
        const k = random(`${seed}-l${st}`, r * 97 + L.col * 13 + dc);
        if (k < (1 - Math.abs(dc) / (w + 1)) * 0.55) G.put(L.col + dc, r, k < 0.2 ? '=' : '-', L.a * (1 - depth * 0.45) * (Math.abs(dc) <= w * 0.4 ? 1 : 0.6));
      }
    }
  }
}

/**
 * A beam of light from cell (col, row) toward `angle` (radians, 0 = right): a cone of sparse
 * characters, dense and bright near the lamp, thinning out to `reach` cells. `spread` is the
 * half-angle. Characters follow the beam's direction.
 */
export function beam(G, col, row, { angle = 0, spread = 0.12, reach = 60, a = LV.text, seed = 'beam', time = 0 } = {}) {
  const dx = Math.cos(angle), dy = Math.sin(angle) * 0.5;
  const chr = slopeChar(dx, dy * 2);
  const st = Math.floor(time * 6);
  for (let d = 2; d <= reach; d++) {
    const w = 0.6 + d * Math.tan(spread);
    const cx = col + dx * d, cy = row + dy * d;
    for (let o = -Math.ceil(w); o <= Math.ceil(w); o++) {
      // across the beam: perpendicular in cell space
      const px = Math.round(cx - dy * 2 * o / 2), py = Math.round(cy + dx * o / 2);
      const edge = Math.abs(o) / (w + 0.5);
      const fall = (1 - d / reach) * (1 - edge * edge);
      if (fall <= 0) continue;
      const k = random(`${seed}-${st}`, px * 7919 + py * 31 + d);
      if (k > fall * 0.9) continue;
      G.put(px, py, fall > 0.55 && k < 0.5 ? chr : k < 0.6 ? '.' : '\'', a * (0.35 + 0.65 * fall));
    }
  }
}
