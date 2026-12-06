/**
 * silent-film lights: the sign over a picture palace's door. Figures spelled in light bulbs (a
 * grid laid over the condensed capitals, a bulb wherever the letter is), chaser bulbs running
 * round the sign's edge, and the changeable-letter board under it, black letters slotted onto a
 * lit white panel, each sitting a hair off its neighbour. Bulbs are sprites drawn once; the
 * print's halation makes them bloom.
 */
import { canvas, grey, TAU, rng } from './film.js';
import { GOTHIC, METRIC, measure, letter, fit } from './type.js';

const SPRITES = new Map();
/** A bulb sprite of radius r: lit (a white core in its warm glass) or dark glass. */
export function bulb(r, lit) {
  const key = `${Math.round(r * 4)}:${lit ? 1 : 0}`;
  if (SPRITES.has(key)) return SPRITES.get(key);
  const s = Math.ceil(r * 3.2), c = canvas(s * 2, s * 2), g = c.getContext('2d');
  if (lit) {
    const gl = g.createRadialGradient(s, s, 0, s, s, s);
    gl.addColorStop(0, grey(1, 1)); gl.addColorStop(0.28, grey(1, 0.95)); gl.addColorStop(0.36, grey(0.85, 0.55)); gl.addColorStop(0.6, grey(0.7, 0.16)); gl.addColorStop(1, grey(0.6, 0));
    g.fillStyle = gl; g.fillRect(0, 0, s * 2, s * 2);
  } else {
    g.fillStyle = grey(0.2); g.beginPath(); g.arc(s, s, r, 0, TAU); g.fill();
    g.strokeStyle = grey(0.06); g.lineWidth = r * 0.25; g.stroke();
    g.fillStyle = grey(0.45, 0.8); g.beginPath(); g.arc(s - r * 0.3, s - r * 0.3, r * 0.25, 0, TAU); g.fill();
  }
  const out = { c, s };
  SPRITES.set(key, out);
  return out;
}
/** Draws a bulb at (x, y): `on` 0 (dark) to 1 (lit). */
export function drawBulb(g, x, y, r, on = 1) {
  if (on < 1) { const d = bulb(r, false); g.drawImage(d.c, x - d.s, y - d.s); }
  if (on > 0) { const l = bulb(r, true); g.globalAlpha = on; g.drawImage(l.c, x - l.s, y - l.s); g.globalAlpha = 1; }
}

const GRIDS = new Map();
/**
 * A board of bulbs `width` x `height` px on a grid of `pitch`, and which of them light to spell
 * `str` in condensed capitals as tall as the board (aligned left, center or right). Returns all
 * the sockets and the lit ones, relative to the board's top left. Cached.
 */
export function matrix(str, height, pitch, { width = null, align = 'center', track = 0.06 } = {}) {
  const size = height / METRIC.gothic.cap;
  const tw = measure(str, size, { face: 'gothic', track });
  const bw = width ?? tw;
  const key = `${str}|${Math.round(height)}|${pitch.toFixed(2)}|${Math.round(bw)}|${align}`;
  if (GRIDS.has(key)) return GRIDS.get(key);
  const cols = Math.max(1, Math.round(bw / pitch)), rows = Math.max(1, Math.round(height / pitch));
  const w = cols * pitch, h = rows * pitch;
  const c = canvas(Math.ceil(w) + 2, Math.ceil(h) + 2), g = c.getContext('2d');
  const x = align === 'left' ? 0 : align === 'right' ? w - tw : (w - tw) / 2;
  letter(g, str, x, h - (h - height) / 2, size, { face: 'gothic', fill: '#fff', track });
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const all = [], lit = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = (i + 0.5) * pitch, cy = (j + 0.5) * pitch;
    let a = 0, n = 0;
    for (let sy = -1; sy <= 1; sy++) for (let sx = -1; sx <= 1; sx++) {
      const px = Math.round(cx + sx * pitch * 0.28), py = Math.round(cy + sy * pitch * 0.28);
      if (px >= 0 && py >= 0 && px < c.width && py < c.height) { a += d[(py * c.width + px) * 4 + 3]; n++; }
    }
    all.push([cx, cy]);
    if (n && a / n > 110) lit.push([cx, cy, i, j]);
  }
  const out = { all, lit, w, h, cols, rows };
  GRIDS.set(key, out);
  if (GRIDS.size > 120) GRIDS.delete(GRIDS.keys().next().value);
  return out;
}

/** The points every `step` px round a rounded rectangle, clockwise from the top left. */
export function around(x, y, w, h, r, step) {
  const pts = [];
  const seg = [];
  const arc = (cx, cy, a0) => { for (let k = 0; k <= 8; k++) { const a = a0 + (k / 8) * (Math.PI / 2); seg.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  seg.push([x + r, y], [x + w - r, y]); arc(x + w - r, y + r, -Math.PI / 2);
  seg.push([x + w, y + h - r]); arc(x + w - r, y + h - r, 0);
  seg.push([x + r, y + h]); arc(x + r, y + h - r, Math.PI / 2);
  seg.push([x, y + r]); arc(x + r, y + r, Math.PI);
  let carry = 0;
  for (let i = 0; i < seg.length; i++) {
    const [ax, ay] = seg[i], [bx, by] = seg[(i + 1) % seg.length], l = Math.hypot(bx - ax, by - ay);
    let d = carry;
    while (d < l) { pts.push([ax + ((bx - ax) * d) / l, ay + ((by - ay) * d) / l]); d += step; }
    carry = d - l;
  }
  return pts;
}

/**
 * The changeable-letter board: a lit white panel with its rails, the words in black condensed
 * capitals, every letter slotted a hair off. Returns the panel and the lines' baselines.
 */
export function letterBoard(g, lines, cx, y, size, { u, seed = 'board', pad = 2.2, pitch = 1.32 } = {}) {
  const r = rng(seed);
  const ws = lines.map(l => measure(l.toUpperCase(), size, { face: 'gothic', track: 0.08 }));
  const w = Math.max(...ws) + pad * 2 * u, lh = size * pitch, h = lh * lines.length + 0.8 * u;
  const x = cx - w / 2;
  // the panel, lit from behind, brighter in the middle
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, grey(0.8)); gr.addColorStop(0.5, grey(0.97)); gr.addColorStop(1, grey(0.8));
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = grey(0.1); g.lineWidth = 0.5 * u; g.strokeRect(x - 0.25 * u, y - 0.25 * u, w + 0.5 * u, h + 0.5 * u);
  const base = [];
  lines.forEach((l, i) => {
    const ry = y + 0.4 * u + i * lh;
    g.fillStyle = grey(0.55); g.fillRect(x, ry + lh - 0.15 * u, w, 0.22 * u);
    const by = ry + lh * 0.5 + size * METRIC.gothic.cap * 0.5;
    let lx = cx - ws[i] / 2;
    for (const ch of l.toUpperCase()) {
      const cw = measure(ch, size, { face: 'gothic', track: 0.08 });
      if (ch.trim()) letter(g, ch, lx, by + (r() - 0.5) * size * 0.05, size, { face: 'gothic', fill: grey(0.07) });
      lx += cw;
    }
    base.push(by);
  });
  return { x, y, w, h, base };
}
