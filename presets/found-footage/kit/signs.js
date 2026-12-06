/**
 * found-footage signs: everything written in the building, painted into the tape's atlas canvas
 * and put up as decals (`Tape.decal`). Printed notices taped to the walls (Geist), painted signs
 * and stencilled bay numbers (Jost), a marker's handwriting (Caveat), the amber dot matrix of
 * the car park's display, the lift's floor indicator and its directory, the green exit sign,
 * a printed chart. Every painter takes the tape and returns its atlas region { x, y, w, h }.
 * Static signs are painted once per scene and cached; displays repaint their own region.
 */
import { rng, clamp } from './tape.js';
import { chars, glyphRows } from './osd.js';

const SANS = "'Geist', sans-serif", PAINT = "'Jost', sans-serif", HAND = "'Caveat', cursive", MONO = "'Courier Prime', monospace";

/** [[text, accent]] runs of a string with *accent* marks. */
export function runs(text) {
  const out = []; let em = false;
  for (const part of String(text).split('*')) { if (part) out.push([part, em]); em = !em; }
  return out;
}
export const plain = text => String(text).replace(/\*/g, '');

// ---------------------------------------------------------------- the atlas

/**
 * Shelf allocation in the 2048 x 2048 atlas; the first 128 px row holds the stencil digits. A
 * region goes on the lowest shelf it fits (height and remaining width), else on a new shelf.
 */
export function alloc(Tp, w, h) {
  const A = Tp.alloc || (Tp.alloc = { shelves: [], y: 136 });
  w = Math.ceil(w); h = Math.ceil(h);
  let sh = A.shelves.filter(s => s.h >= h && s.x + w <= 2048).sort((a, b) => a.h - b.h)[0];
  if (!sh) {
    if (A.y + h > 2048) throw new Error('sign atlas is full');
    sh = { y: A.y, h, x: 0 }; A.shelves.push(sh); A.y += h + 8;
  }
  const r = { x: sh.x, y: sh.y, w, h };
  sh.x += w + 8;
  return r;
}

/** The stencil cells for the pillars' bay numbers: 0–9 then A–F, 128 px each. */
export function stencils(Tp) {
  const g = Tp.ag;
  g.save(); g.clearRect(0, 0, 2048, 128);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 118px ${PAINT}`;
  '0123456789ABCDEF'.split('').forEach((ch, i) => {
    g.save(); g.beginPath(); g.rect(i * 128, 0, 128, 128); g.clip();
    g.fillText(ch, i * 128 + 64, 114);
    // the stencil's bridges and a little overspray
    g.globalCompositeOperation = 'destination-out'; g.fillRect(i * 128 + 61, 0, 6, 128);
    g.restore();
  });
  g.restore();
  Tp.atlasDirty = true;
}

// ---------------------------------------------------------------- text

/** Wraps `text` (with *accents*) into lines no wider than `w` at font `font(size)`. */
function wrapRuns(g, text, w, font) {
  g.font = font;
  const words = []; for (const [s, em] of runs(text)) for (const bit of s.split(/(\s+)/)) if (bit && !/^\s+$/.test(bit)) words.push([bit, em]);
  const space = g.measureText(' ').width, lines = []; let cur = [], cw = 0;
  for (const [s, em] of words) {
    const ww = g.measureText(s).width;
    if (cur.length && cw + space + ww > w) { lines.push(cur); cur = []; cw = 0; }
    cur.push({ s, em, x: cw ? cw + space : 0, w: ww }); cw += (cw ? space : 0) + ww;
  }
  if (cur.length) lines.push(cur);
  return lines;
}

/** Fits text into a box: the largest size up to `max` whose lines fit `w` x `h`. */
export function fitText(g, text, { w, h, max, min = max * 0.3, weight = 700, family = SANS, leading = 1.08, lines: most = 6 }) {
  let size = max, L;
  for (;;) {
    L = wrapRuns(g, text, w, `${weight} ${size}px ${family}`);
    const tall = L.length * size * leading, widest = Math.max(0, ...L.map(l => { const e = l[l.length - 1]; return e.x + e.w; }));
    if ((tall <= h && L.length <= most && widest <= w) || size <= min) break;
    size *= 0.95;
  }
  return { size, lines: L, font: `${weight} ${size}px ${family}`, leading };
}

/** A marker stroke under or round something, a little uneven (red felt pen). */
function marker(g, pts, width, color, seed) {
  const R = rng(seed);
  g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < 2; k++) {
    g.lineWidth = width * (0.8 + 0.2 * k); g.globalAlpha = k ? 0.85 : 0.5;
    g.beginPath();
    pts.forEach(([x, y], i) => { const jx = (R() - 0.5) * width * 0.4, jy = (R() - 0.5) * width * 0.4; i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy); });
    g.stroke();
  }
  g.restore();
}

function paperGrain(g, x, y, w, h, seed, k = 1) {
  const R = rng(seed);
  g.save();
  for (let i = 0; i < (w * h) / 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 * k})`; g.fillRect(x + R() * w, y + R() * h, 1 + R() * 2, 1 + R() * 2); }
  g.restore();
}

// ---------------------------------------------------------------- notices

/**
 * A printed notice taped to a wall: white paper `w` x `h` atlas px (keep it to the paper's
 * proportions), a heading in a black bar (`head`), the text set as large as it fits, its
 * *accent* underlined by hand in red marker, strips of tape at the top corners, a fold.
 */
export function notice(Tp, { head = 'Hinweis', text = '', w = 900, h = 1270, seed = 'notice', foot = '', into = null } = {}) {
  const r = into || alloc(Tp, w, h), g = Tp.ag, R = rng(seed);
  g.save(); g.translate(r.x, r.y);
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(120,110,90,0.12)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  paperGrain(g, 0, 0, w, h, seed);
  // the fold across the middle
  g.fillStyle = 'rgba(90,80,60,0.10)'; g.fillRect(0, h * 0.5 - 2, w, 3); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(0, h * 0.5 + 1, w, 2);
  const m = w * 0.08;
  let y = m;
  if (head) {
    const hh = w * 0.13;
    g.fillStyle = '#1b1b1b'; g.fillRect(m, y, w - 2 * m, hh);
    g.fillStyle = '#f2f0e8'; g.font = `800 ${hh * 0.62}px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(plain(head).toUpperCase(), w / 2, y + hh * 0.54, w - 2.6 * m);
    y += hh + m * 0.8;
  }
  const footH = foot ? w * 0.06 : 0;
  const T = fitText(g, text, { w: w - 2 * m, h: h - y - m - footH * 1.6, max: w * 0.12, weight: 700 });
  g.fillStyle = '#161616'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = T.font;
  const lh = T.size * T.leading;
  T.lines.forEach((line, i) => {
    const by = y + T.size * 0.86 + i * lh;
    for (const word of line) g.fillText(word.s, m + word.x, by);
    // the accent, underlined in red marker
    const ems = line.filter(wd => wd.em);
    if (ems.length) {
      const x0 = m + ems[0].x - T.size * 0.05, x1 = m + ems[ems.length - 1].x + ems[ems.length - 1].w + T.size * 0.08;
      marker(g, [[x0, by + T.size * 0.17], [(x0 + x1) / 2, by + T.size * 0.2 + (R() - 0.5) * 4], [x1, by + T.size * 0.14]], T.size * 0.13, '#c8231d', `${seed}:u${i}`);
    }
  });
  if (foot) { g.fillStyle = '#4a4a46'; g.font = `500 ${footH}px ${SANS}`; g.fillText(plain(foot), m, h - m); }
  // tape at the top corners
  for (const sx of [0, 1]) {
    g.save(); g.translate(sx ? w - w * 0.05 : w * 0.05, h * 0.01); g.rotate((sx ? 1 : -1) * (0.5 + R() * 0.2));
    g.fillStyle = 'rgba(235,232,215,0.75)'; g.fillRect(-w * 0.09, -w * 0.025, w * 0.18, w * 0.05); g.restore();
  }
  g.restore();
  Tp.atlasDirty = true;
  return { ...r, lines: T.lines.length, size: T.size };
}

/**
 * A sign painted straight onto the concrete: a band of `bg` colour with lettering in `fg`, as
 * large as fits (its *accent* in `accent`), worn where tyres and shoulders brushed it. `sub` a
 * smaller second line.
 */
export function painted(Tp, { text, sub = '', w = 1400, h = 420, bg = '#1f4f9a', fg = '#f1f0ea', accent = '#f3c632', seed = 'paint', arrow = 0, into = null } = {}) {
  const r = into || alloc(Tp, w, h), g = Tp.ag, R = rng(seed);
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const m = h * 0.1, aw = arrow ? h * 0.7 : 0;
  const T = fitText(g, String(text), { w: w - 2 * m - aw * 1.2, h: (h - 2 * m) * (sub ? 0.66 : 1), max: h * 0.6, weight: 700, family: PAINT, lines: 2, leading: 1 });
  g.font = T.font; g.textBaseline = 'alphabetic';
  const tall = T.lines.length * T.size * T.leading, sz = sub ? h * 0.17 : 0, y0 = (h - tall - (sub ? sz * 1.4 : 0)) / 2;
  T.lines.forEach((line, i) => { for (const wd of line) { g.fillStyle = wd.em ? accent : fg; g.fillText(wd.s, m + aw * 1.2 + wd.x, y0 + T.size * 0.8 + i * T.size * T.leading); } });
  g.fillStyle = fg;
  if (sub) { g.font = `500 ${sz}px ${PAINT}`; g.fillText(plain(sub), m + aw * 1.2, y0 + tall + sz * 1.15, w - 2 * m - aw * 1.2); }
  if (arrow) {
    g.save(); g.translate(m + aw / 2, h / 2); g.scale(arrow, 1); g.fillStyle = fg;
    g.beginPath(); g.moveTo(aw * 0.5, 0); g.lineTo(0, -aw * 0.42); g.lineTo(0, -aw * 0.16); g.lineTo(-aw * 0.5, -aw * 0.16); g.lineTo(-aw * 0.5, aw * 0.16); g.lineTo(0, aw * 0.16); g.lineTo(0, aw * 0.42); g.closePath(); g.fill(); g.restore();
  }
  // wear: the paint rubbed off in patches and scuffed at the bottom
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) { const x = R() * w, y = R() < 0.6 ? h - R() * h * 0.35 : R() * h, s = 2 + R() * 10; g.globalAlpha = 0.25 + R() * 0.6; g.fillRect(x, y, s * (1 + R() * 3), s); }
  g.restore();
  Tp.atlasDirty = true;
  return r;
}

/** The green exit sign: a lit box with an arrow and the word. */
export function exitSign(Tp, { text = 'Ausgang', w = 640, h = 220, arrow = 1, into = null } = {}) {
  const r = into || alloc(Tp, w, h), g = Tp.ag;
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  g.fillStyle = '#0e8a4a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e9fff1'; g.font = `700 ${h * 0.46}px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(plain(text).toUpperCase(), h * 0.95, h * 0.54, w - h * 1.1);
  g.save(); g.translate(h * 0.48, h / 2); g.scale(arrow, 1);
  g.beginPath(); g.moveTo(h * 0.3, 0); g.lineTo(0, -h * 0.26); g.lineTo(0, -h * 0.1); g.lineTo(-h * 0.3, -h * 0.1); g.lineTo(-h * 0.3, h * 0.1); g.lineTo(0, h * 0.1); g.lineTo(0, h * 0.26); g.closePath(); g.fill();
  g.restore(); g.restore();
  Tp.atlasDirty = true;
  return r;
}

// ---------------------------------------------------------------- displays

/** The 5 x 7 cells of the display's LEDs for digits and a few letters (drawn for this preset). */
const LED = {
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '#####|...#.|..#..|...#.|....#|#...#|.###.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '..##.|.#...|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|...#.|.##..', '.': '.....|.....|.....|.....|.....|.##..|.##..', ',': '.....|.....|.....|.....|.##..|..#..|.#...',
  '-': '.....|.....|.....|.###.|.....|.....|.....', '%': '##...|##..#|...#.|..#..|.#...|#..##|...##', ' ': '.....|.....|.....|.....|.....|.....|.....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
};

/**
 * Repaints a display region: `text` in lit amber LEDs on a black face, centred, `cols` cells wide
 * (default: the text's length), the unlit LEDs faintly visible. Digits have the display's own
 * shapes, letters come from the camcorder's glyphs. `color` the LEDs; `scan` (0–1) the phase of
 * the darker band the camera's shutter catches rolling through a multiplexed display.
 */
export function ledDisplay(Tp, r, text, { color = [255, 168, 40], cols = null, scan = null } = {}) {
  const g = Tp.ag, s = chars(String(text).replace(/−/g, '-')).join(''), n = cols || s.length, cell = Math.min(r.w / (n * 6 + 1), r.h / 9);
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, r.w, r.h);
  g.fillStyle = '#060504'; g.fillRect(0, 0, r.w, r.h);
  const x0 = (r.w - (n * 6 - 1) * cell) / 2, y0 = (r.h - 7 * cell) / 2, pad = [...s.padStart(n, ' ')].slice(-n);
  pad.forEach((ch, i) => {
    const rows = LED[ch] ? LED[ch].split('|') : glyphRows(ch) || LED[' '].split('|');
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
      const on = rows[y][x] === '#', cx = x0 + (i * 6 + x + 0.5) * cell, cy = y0 + (y + 0.5) * cell;
      // the camera's shutter and the display's multiplexing beat: a darker band rolls through
      const dim = scan == null ? 1 : 0.45 + 0.55 * Math.min(1, Math.abs(((y / 7 - scan) % 1 + 1) % 1 - 0.5) * 4);
      g.fillStyle = on ? `rgba(${color.join(',')},${dim})` : 'rgba(70,40,10,0.55)';
      g.beginPath(); g.arc(cx, cy, cell * (on ? 0.4 : 0.3), 0, Math.PI * 2); g.fill();
    }
  });
  g.restore();
  Tp.atlasDirty = true;
}

/** A seven-segment digit (the lift's floor indicator) into region r: `text` one or two digits. */
export function segments(Tp, r, text, { color = '#ff3b24' } = {}) {
  const g = Tp.ag, s = String(text).slice(-2), n = Math.max(1, s.length);
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd', '-': 'g', ' ': '' };
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, r.w, r.h);
  g.fillStyle = '#080404'; g.fillRect(0, 0, r.w, r.h);
  const dh = r.h * 0.72, dw = dh * 0.52, t = dh * 0.12, gap = dw * 0.35, x0 = (r.w - n * dw - (n - 1) * gap) / 2, y0 = (r.h - dh) / 2;
  [...s].forEach((ch, i) => {
    const on = SEG[ch] ?? '', ox = x0 + i * (dw + gap);
    const seg = { a: [ox + t, y0, dw - 2 * t, t], d: [ox + t, y0 + dh - t, dw - 2 * t, t], g: [ox + t, y0 + dh / 2 - t / 2, dw - 2 * t, t], f: [ox, y0 + t * 0.6, t, dh / 2 - t], e: [ox, y0 + dh / 2 + t * 0.4, t, dh / 2 - t], b: [ox + dw - t, y0 + t * 0.6, t, dh / 2 - t], c: [ox + dw - t, y0 + dh / 2 + t * 0.4, t, dh / 2 - t] };
    for (const [k, [x, y, w, h]] of Object.entries(seg)) { g.fillStyle = on.includes(k) ? color : 'rgba(80,20,14,0.5)'; g.fillRect(x, y, w, h); }
  });
  g.restore();
  Tp.atlasDirty = true;
}

/**
 * The lobby's directory: a dark panel with a small `kicker`, a heading (`head`, its *accent* in
 * amber) and one row per floor (number and name), the row of the floor the lift is at marked by
 * its lit lamp (`at`, -1 = none). Returns the layout of its heading and rows as fractions.
 */
export function directory(Tp, r, { kicker = '', head = '', rows = [], at = -1, seed = 'dir' } = {}) {
  const g = Tp.ag;
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, r.w, r.h);
  g.fillStyle = '#1d2124'; g.fillRect(0, 0, r.w, r.h);
  g.strokeStyle = '#8b9196'; g.lineWidth = r.w * 0.012; g.strokeRect(r.w * 0.006, r.w * 0.006, r.w * 0.988, r.h - r.w * 0.012);
  const m = r.w * 0.06, kh = kicker ? r.h * 0.05 : 0, hh = head ? r.h * 0.17 : 0;
  if (kicker) { g.fillStyle = '#9aa0a5'; g.font = `600 ${kh * 0.8}px ${SANS}`; g.textBaseline = 'alphabetic'; g.fillText(plain(kicker).toUpperCase(), m, m * 0.6 + kh * 0.85, r.w - 2 * m); }
  if (head) {
    const Hd = fitText(g, head, { w: r.w - 2 * m, h: hh * 0.92, max: hh * 0.5, weight: 700, lines: 2, leading: 1.02 });
    g.fillStyle = '#e8e6de'; g.font = Hd.font; g.textBaseline = 'alphabetic';
    const tall = Hd.lines.length * Hd.size * Hd.leading, y0 = m * 0.6 + kh + (hh - tall) / 2;
    Hd.lines.forEach((line, i) => { for (const wd of line) { g.fillStyle = wd.em ? '#ffd27a' : '#e8e6de'; g.fillText(wd.s, m + wd.x, y0 + Hd.size * 0.85 + i * Hd.size * Hd.leading); } });
    g.fillStyle = '#8b9196'; g.fillRect(m, m * 0.6 + kh + hh, r.w - 2 * m, r.w * 0.006);
  }
  const hh0 = hh + kh;
  const n = Math.max(1, rows.length), top = m * 0.6 + hh0 + m * 0.5, rh = (r.h - top - m * 0.6) / n;
  rows.forEach((row, i) => {
    const y = top + i * rh, cy = y + rh / 2, lit = i === at;
    // the lamp
    g.fillStyle = lit ? '#ffd27a' : '#3a3d40'; g.beginPath(); g.arc(m + rh * 0.18, cy, rh * 0.15, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8e6de'; g.font = `700 ${rh * 0.5}px ${SANS}`; g.textBaseline = 'middle'; g.fillText(String(i + 1), m + rh * 0.48, cy);
    const T = fitText(g, plain(row), { w: r.w - m * 2 - rh * 1.1, h: rh * 0.78, max: rh * 0.42, weight: 600, lines: 2, leading: 1.04 });
    g.font = T.font; g.fillStyle = lit ? '#ffffff' : '#c9c7c0';
    const tall = T.lines.length * T.size * T.leading;
    T.lines.forEach((line, k) => { for (const wd of line) g.fillText(wd.s, m + rh * 1.0 + wd.x, cy - tall / 2 + T.size * 0.55 + k * T.size * T.leading); });
    if (i < n - 1) { g.fillStyle = 'rgba(139,145,150,0.4)'; g.fillRect(m, y + rh, r.w - 2 * m, r.w * 0.003); }
  });
  g.restore();
  Tp.atlasDirty = true;
  // the layout, as fractions of the panel, for actors
  return { head: [m / r.w, (m * 0.6) / r.h, 1 - 2 * m / r.w, hh0 / r.h], rows: rows.map((_, i) => [m / r.w, (top + i * rh) / r.h, 1 - 2 * m / r.w, rh / r.h]) };
}

/** The lift's call buttons: a steel plate with up and down buttons, `lit` 'up' | 'down' | ''. */
export function liftButtons(Tp, { lit = 'down', into = null } = {}) {
  const w = 160, h = 360, r = into || alloc(Tp, w, h), g = Tp.ag;
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9aa0a3'); gr.addColorStop(0.5, '#c4c8ca'); gr.addColorStop(1, '#8d9396');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (const [k, cy] of [['up', h * 0.33], ['down', h * 0.67]]) {
    g.fillStyle = '#2b2e30'; g.beginPath(); g.arc(w / 2, cy, w * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = lit === k ? '#ffb347' : '#5a5e60'; g.beginPath(); g.arc(w / 2, cy, w * 0.22, 0, Math.PI * 2); g.fill();
    g.fillStyle = lit === k ? '#7a3a00' : '#26292b'; g.beginPath();
    const s = k === 'up' ? -1 : 1; g.moveTo(w / 2, cy + s * w * 0.11); g.lineTo(w / 2 - w * 0.1, cy - s * w * 0.06); g.lineTo(w / 2 + w * 0.1, cy - s * w * 0.06); g.closePath(); g.fill();
  }
  g.restore();
  Tp.atlasDirty = true;
  return r;
}

/** The lantern over a lift door: a frosted strip, lit when the car arrives. */
export function lantern(Tp, { on = false, into = null } = {}) {
  const w = 400, h = 90, r = into || alloc(Tp, w, h), g = Tp.ag;
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  g.fillStyle = '#7d8285'; g.fillRect(0, 0, w, h);
  g.fillStyle = on ? '#fff3d6' : '#3b3f42'; g.fillRect(w * 0.04, h * 0.18, w * 0.92, h * 0.64);
  g.restore();
  Tp.atlasDirty = true;
  return r;
}

/**
 * A printed bar chart pinned up as a notice: `caption` on top, bars for `values` with their
 * figures above them and `labels` under them, the `highlight` bar ringed in red marker.
 */
export function chartSheet(Tp, { caption = '', values = [], labels = [], highlight = 0, decimals = 0, w = 1500, h = 1060, seed = 'chart', kicker = '', into = null } = {}) {
  const r = into || alloc(Tp, w, h), g = Tp.ag, R = rng(seed);
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  g.fillStyle = '#f1efe7'; g.fillRect(0, 0, w, h); paperGrain(g, 0, 0, w, h, seed);
  const m = w * 0.06;
  let y = m;
  if (kicker) { g.fillStyle = '#4a4a46'; g.font = `600 ${w * 0.03}px ${SANS}`; g.textBaseline = 'alphabetic'; g.fillText(plain(kicker).toUpperCase(), m, y + w * 0.03); y += w * 0.05; }
  const C = fitText(g, caption, { w: w - 2 * m, h: h * 0.2, max: w * 0.065, weight: 800, lines: 2 });
  g.fillStyle = '#161616'; g.font = C.font;
  C.lines.forEach((line, i) => { const by = y + C.size * 0.9 + i * C.size * C.leading; for (const wd of line) g.fillText(wd.s, m + wd.x, by); const ems = line.filter(wd => wd.em); if (ems.length) { const x0 = m + ems[0].x, x1 = m + ems[ems.length - 1].x + ems[ems.length - 1].w; marker(g, [[x0, by + C.size * 0.16], [x1, by + C.size * 0.12]], C.size * 0.09, '#c8231d', `${seed}:c${i}`); } });
  y += C.lines.length * C.size * C.leading + m * 0.6;
  const n = Math.max(1, values.length), top = Math.max(1e-9, ...values.map(Math.abs)), base = h - m - w * 0.065, ch = base - y - w * 0.085;
  const slot = (w - 2 * m) / n, bw = slot * 0.56;
  g.fillStyle = '#161616'; g.fillRect(m, base, w - 2 * m, w * 0.004);
  values.forEach((v, i) => {
    const bh = ch * Math.abs(v) / top, x = m + slot * (i + 0.5) - bw / 2;
    g.fillStyle = i + 1 === highlight ? '#2b2b2b' : '#7d7d78'; g.fillRect(x, base - bh, bw, bh);
    const s = v.toLocaleString('de', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    g.fillStyle = '#161616'; g.font = `800 ${w * 0.056}px ${SANS}`; g.textAlign = 'center'; g.fillText(s, x + bw / 2, base - bh - w * 0.018, slot * 0.98);
    g.fillStyle = '#2a2a27'; g.font = `600 ${w * 0.042}px ${SANS}`; g.fillText(plain(labels[i] || '').slice(0, 14), x + bw / 2, base + w * 0.052, slot * 0.96);
    g.textAlign = 'left';
    if (i + 1 === highlight) {
      const cx = x + bw / 2, cy = base - bh - w * 0.036, rx = Math.max(bw * 0.75, w * 0.07), ry = w * 0.05, pts = [];
      for (let k = 0; k <= 26; k++) { const a = -2.4 + k / 26 * Math.PI * 2.15; pts.push([cx + Math.cos(a) * rx * (1 + 0.04 * k / 26), cy + Math.sin(a) * ry]); }
      marker(g, pts, w * 0.008, '#c8231d', `${seed}:h`);
    }
  });
  for (const sx of [0, 1]) { g.save(); g.translate(sx ? w - w * 0.04 : w * 0.04, h * 0.01); g.rotate((sx ? 1 : -1) * (0.55 + R() * 0.2)); g.fillStyle = 'rgba(235,232,215,0.75)'; g.fillRect(-w * 0.07, -w * 0.02, w * 0.14, w * 0.04); g.restore(); }
  g.restore();
  Tp.atlasDirty = true;
  return r;
}

/** A handwritten note in marker on a scrap of paper (`ink` the marker). */
export function scrap(Tp, { text, w = 700, h = 420, ink = '#1a1a1a', seed = 'scrap' } = {}) {
  const r = alloc(Tp, w, h), g = Tp.ag;
  g.save(); g.translate(r.x, r.y); g.clearRect(0, 0, w, h);
  g.fillStyle = '#ece8d8'; g.fillRect(0, 0, w, h); paperGrain(g, 0, 0, w, h, seed);
  const T = fitText(g, text, { w: w * 0.86, h: h * 0.8, max: h * 0.36, weight: 700, family: HAND, lines: 3, leading: 1 });
  g.fillStyle = ink; g.font = T.font; g.textBaseline = 'alphabetic';
  const tall = T.lines.length * T.size;
  T.lines.forEach((line, i) => { for (const wd of line) g.fillText(wd.s, w * 0.07 + wd.x, (h - tall) / 2 + T.size * 0.85 + i * T.size); });
  g.restore();
  Tp.atlasDirty = true;
  return r;
}

export { SANS, PAINT, HAND, MONO, clamp };
