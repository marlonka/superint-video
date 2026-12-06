/**
 * Figures built from lines: every digit is drawn the way the map draws a line, on a grid 4 steps
 * wide and 7 high, in segments of 0°, 45° and 90° with the map's rounded corners; an open end is
 * finished with a terminus bar and a ring stands where two strokes meet. A point or a comma is a
 * station of its own. Each digit takes the colour of a line, in the map's order.
 */
import { route, trace, pointAt, INK } from './net.js';
import { clamp, TAU, E } from './kit.js';

const GLYPHS = {
  0: { s: [[[1.2, 0], [2.8, 0], [4, 1.2], [4, 5.8], [2.8, 7], [1.2, 7], [0, 5.8], [0, 1.2], [1.2, 0]]] },
  1: { s: [[[0.2, 1.8], [2, 0], [2, 7]]], w: 2.6 },
  2: { s: [[[0, 1.2], [1.2, 0], [2.8, 0], [4, 1.2], [4, 2.4], [0, 6.4], [0, 7], [4, 7]]] },
  3: { s: [[[0, 1.2], [1.2, 0], [2.8, 0], [4, 1.2], [4, 2.1], [2.8, 3.3], [1.4, 3.3]], [[2.8, 3.3], [4, 4.5], [4, 5.8], [2.8, 7], [1.2, 7], [0, 5.8]]], x: [[2.8, 3.3]] },
  4: { s: [[[2.8, 0], [0, 2.8], [0, 4.4], [4, 4.4]], [[3, 1.6], [3, 7]]], x: [[3, 4.4]] },
  5: { s: [[[4, 0], [0.2, 0], [0.2, 3.1], [2.8, 3.1], [4, 4.3], [4, 5.8], [2.8, 7], [1.2, 7], [0, 5.8]]] },
  6: { s: [[[3.6, 0], [1.2, 0], [0, 1.2], [0, 5.8], [1.2, 7], [2.8, 7], [4, 5.8], [4, 4.3], [2.8, 3.1], [0, 3.1]]], x: [[0, 3.1]] },
  7: { s: [[[0, 0], [4, 0], [4, 1], [1.4, 3.6], [1.4, 7]]] },
  8: { s: [[[1.2, 0], [2.8, 0], [3.8, 1], [3.8, 2.3], [2.8, 3.3], [1.2, 3.3], [0.2, 2.3], [0.2, 1], [1.2, 0]], [[1.2, 3.3], [2.8, 3.3], [4, 4.5], [4, 5.8], [2.8, 7], [1.2, 7], [0, 5.8], [0, 4.5], [1.2, 3.3]]], x: [[2, 3.3]] },
  9: { s: [[[0.4, 7], [2.8, 7], [4, 5.8], [4, 1.2], [2.8, 0], [1.2, 0], [0, 1.2], [0, 2.7], [1.2, 3.9], [4, 3.9]]], x: [[4, 3.9]] },
  '.': { s: [], x: [[0.6, 6.4]], w: 1.2, ink: true },
  ',': { s: [[[0.8, 6.4], [0.8, 7.1], [0.1, 7.8]]], x: [[0.8, 6.4]], w: 1.2, ink: true },
  '%': { s: [[[0.4, 7], [0.4, 5.8], [3.6, 2.6], [3.6, 0]]], x: [[1.1, 1.3], [2.9, 5.7]], ink: false },
  '+': { s: [[[0, 3.6], [4, 3.6]], [[2, 1.6], [2, 5.6]]], x: [[2, 3.6]] },
  '-': { s: [[[0.4, 3.6], [3.6, 3.6]]] },
  '−': { s: [[[0.4, 3.6], [3.6, 3.6]]] },
  ' ': { s: [], w: 1.4 },
};
const ROUTES = new Map();
const routeOf = (pts, r) => { const k = `${pts}|${r}`; if (!ROUTES.has(k)) ROUTES.set(k, route(pts, r)); return ROUTES.get(k); };
const GAP = 1.25;

/** The glyphs of a string and their places, in grid steps; unknown characters are left out. */
export function layout(str) {
  const items = [];
  let x = 0, digit = 0;
  for (const ch of String(str)) {
    const G = GLYPHS[ch] || (ch === ' ' || ch === ' ' ? GLYPHS[' '] : null);
    if (!G) continue;
    if (items.length) x += GAP;
    items.push({ ch, x, G, digit: /\d/.test(ch) ? digit++ : -1 });
    x += G.w ?? 4;
  }
  return { items, width: x, height: 7 };
}

/**
 * Draws a figure laid out by layout() with its top left at (x, y) px, k px per grid step.
 * `prog(i)` says how far glyph i is drawn (0–1); `colours` are the lines' colours, given to the
 * digits in turn; `lw` the line's width in grid steps.
 */
export function drawFigure(g, fig, x, y, k, { prog = () => 1, colours, lw = 0.62, radius = 1.0, ink = INK } = {}) {
  g.save();
  g.setTransform(k, 0, 0, k, x, y);
  g.lineJoin = 'round'; g.lineCap = 'butt';
  fig.items.forEach((it, i) => {
    const p = clamp(prog(i));
    if (p <= 0) return;
    const col = it.digit >= 0 ? colours[it.digit % colours.length] : ink;
    g.save(); g.translate(it.x, 0);
    const strokes = it.G.s.map(pts => routeOf(pts, radius));
    const total = strokes.reduce((a, R) => a + R.len, 0) || 1;
    let done = 0;
    for (const R of strokes) {
      // the strokes of a glyph are drawn one after another, each at the same pace
      const a = clamp((p * total - done) / R.len);
      done += R.len;
      if (a <= 0) continue;
      g.beginPath(); trace(g, R, 0, a * R.len); g.strokeStyle = col; g.lineWidth = lw; g.stroke();
      if (!R.closed) {
        bar(g, pointAt(R, 0), lw, col, clamp(a * 6));
        if (a >= 1) bar(g, pointAt(R, R.len), lw, col, 1);
      }
    }
    // rings where strokes meet, and the stations of points and commas
    const rp = E.back(clamp((p - 0.82) / 0.18));
    for (const [rx, ry] of it.G.x || []) {
      if (rp <= 0) continue;
      g.beginPath(); g.arc(rx, ry, lw * 1.08 * rp, 0, TAU);
      g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = lw * 0.4; g.strokeStyle = ink; g.stroke();
    }
    g.restore();
  });
  g.restore();
}
function bar(g, p, lw, col, s) {
  if (s <= 0) return;
  g.save(); g.translate(p.x, p.y); g.rotate(p.a);
  g.fillStyle = col; g.fillRect(-lw * 0.32, -lw * 1.25 * s, lw * 0.64, lw * 2.5 * s);
  g.restore();
}
