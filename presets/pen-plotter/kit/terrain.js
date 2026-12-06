/**
 * pen-plotter terrain: an invented landscape for the plotter to survey, and its contour lines.
 *
 * `land()` samples a height field over a rectangle of the sheet: a few smooth massifs placed by the
 * seed, a ridge line between them and gentle detail, scaled to an elevation range in metres. It is
 * made up, so no place is drawn wrong. `contours()` draws it the way a survey map does: a line every
 * `step` metres, every fifth one heavier (an index contour), all of them cut where type or a figure
 * must stay clear. Pure functions of their arguments.
 */
import { fbm, hash } from './m.js';
import { isolines, soften, simplify, stroke } from './plot.js';

/**
 * The height field over box [x, y, w, h] (mm): {h(x, y) in metres, grid, nx, ny, cell, box, lo, hi}.
 * peaks: how many massifs, placed inside `where` (default: the box); lo, hi: the elevation range;
 * seed moves everything.
 */
export function land([bx, by, bw, bh], { seed = 7, peaks = 4, lo = 300, hi = 2400, cell = 1.25, rough = .18, where = null } = {}) {
  const S = Math.min(bw, bh), P = [], [wx, wy, ww, wh] = where || [bx, by, bw, bh];
  for (let i = 0; i < peaks; i++) {
    const r = k => hash(seed * 13.7 + i * 7.31 + k * 1.93);
    P.push({ x: wx + ww * (.12 + .76 * r(1)), y: wy + wh * (.12 + .76 * r(2)), s: S * (.13 + .2 * r(3)), a: .45 + .55 * r(4), e: .7 + .6 * r(5), t: r(6) * Math.PI });
  }
  P.sort((p, q) => q.a - p.a); P[0].a = 1;
  // massifs on a warped ground, roughened by ridges so slopes get spurs and valleys
  const raw = (x, y) => {
    const wx = x + S * .14 * (fbm(x / S * 2.2 + seed, y / S * 2.2, 3) - .5), wy = y + S * .14 * (fbm(x / S * 2.2 - 4.1, y / S * 2.2 - seed, 3) - .5);
    let v = 0;
    for (const p of P) {
      const dx = wx - p.x, dy = wy - p.y, c = Math.cos(p.t), s = Math.sin(p.t);
      const u = (dx * c + dy * s) / (p.s * p.e), w = (-dx * s + dy * c) * p.e / p.s;
      v += p.a * Math.exp(-(u * u + w * w) * .5);
    }
    const r = 1 - Math.abs(2 * fbm(wx / S * 3.6 + seed, wy / S * 3.6 - seed, 4) - 1);
    return v * (.72 + .56 * r * r) + rough * (r - .5) + rough * .3 * (fbm(wx / S * 11, wy / S * 11, 2) - .5);
  };
  const nx = Math.ceil(bw / cell) + 1, ny = Math.ceil(bh / cell) + 1, grid = new Float32Array(nx * ny);
  let mn = Infinity, mx = -Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = raw(bx + i * cell, by + j * cell); grid[j * nx + i] = v; mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let k = 0; k < grid.length; k++) grid[k] = lo + (grid[k] - mn) / (mx - mn) * (hi - lo);
  const h = (x, y) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - bx) / cell)), fy = Math.max(0, Math.min(ny - 1.001, (y - by) / cell));
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, g = (a, b) => grid[b * nx + a];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  return { h, grid, nx, ny, cell, box: { x: bx, y: by }, lo, hi };
}

const inside = (x, y, r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
/** A line cut where it enters any of the rectangles [x, y, w, h]: the pieces outside. */
// the part of the segment (x0, y0)-(x1, y1) inside the rectangle r, as [t0, t1], or null
function inPart(x0, y0, x1, y1, r) {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - r[0]], [dx, r[0] + r[2] - x0], [-dy, y0 - r[1]], [dy, r[1] + r[3] - y0]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return t1 > t0 ? [t0, t1] : null;
}

// the parts of the segment inside a rectangle with round corners [x, y, w, h, radius], as [[t0, t1]]:
// sampled every half millimetre, each crossing found by halving
function inRound(x0, y0, x1, y1, [rx, ry, rw, rh, rad]) {
  if (Math.max(x0, x1) < rx || Math.min(x0, x1) > rx + rw || Math.max(y0, y1) < ry || Math.min(y0, y1) > ry + rh) return [];
  const cx = rx + rw / 2, cy = ry + rh / 2, hx = Math.max(0, rw / 2 - rad), hy = Math.max(0, rh / 2 - rad);
  const ins = t => {
    const dx = Math.max(Math.abs(x0 + (x1 - x0) * t - cx) - hx, 0), dy = Math.max(Math.abs(y0 + (y1 - y0) * t - cy) - hy, 0);
    return dx * dx + dy * dy <= rad * rad;
  };
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .5)), out = [];
  let prev = ins(0), start = prev ? 0 : null;
  for (let i = 1; i <= n; i++) {
    const cur = ins(i / n);
    if (cur === prev) continue;
    let a = (i - 1) / n, b = i / n;
    for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (ins(m) === prev) a = m; else b = m; }
    if (cur) start = (a + b) / 2; else { out.push([start, (a + b) / 2]); start = null; }
    prev = cur;
  }
  if (start !== null) out.push([start, 1]);
  return out;
}

/**
 * A polyline with rectangles cut out of it, exactly at their edges: [flat]. A rectangle is
 * [x, y, w, h], or [x, y, w, h, radius] with round corners (radius h / 2 makes a pill).
 */
export function clipOut(flat, rects) {
  if (!rects.length) return [flat];
  const out = []; let cur = [];
  const end = () => { if (cur.length >= 4) out.push(cur); cur = []; };
  for (let i = 2; i < flat.length; i += 2) {
    const x0 = flat[i - 2], y0 = flat[i - 1], x1 = flat[i], y1 = flat[i + 1];
    const ins = rects.flatMap(r => r[4] > 0 ? inRound(x0, y0, x1, y1, r) : [inPart(x0, y0, x1, y1, r)]).filter(Boolean).sort((a, b) => a[0] - b[0]);
    // what is left of [0, 1] once the parts inside are taken away
    const outs = []; let t = 0;
    for (const [a, b] of ins) { if (a > t) outs.push([t, a]); t = Math.max(t, b); }
    if (t < 1) outs.push([t, 1]);
    if (!outs.length) { end(); continue; }
    for (const [a, b] of outs) {
      if (a > 0) end();
      if (!cur.length) cur.push(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a);
      cur.push(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
      if (b < 1) end();
    }
  }
  end();
  return out;
}

/**
 * Contour lines as strokes: every `step` metres in `pen`, every `index`-th heavier; kept out of the
 * rectangles in `clear`. The lowest `floor` of the range stays plain (no lines on the valley floor),
 * closed rings shorter than `ring` mm are left out (a survey does not draw every hummock).
 * Returns {lines: [stroke], levels: [{m, heavy, strokes}]}, highest level last.
 */
export function contours(L, { step = 100, index = 5, pen = 'sepia', w = .3, wIndex = .55, clear = [], min = 6, ring = 22, floor = .08 } = {}) {
  const lines = [], levels = [];
  for (let m = Math.ceil((L.lo + (L.hi - L.lo) * floor) / step) * step; m < L.hi; m += step) {
    const heavy = Math.round(m / step) % index === 0, strokes = [];
    for (const raw of isolines(L, m)) {
      const s = simplify(soften(raw, 2), .06);
      for (const piece of clipOut(s, clear)) {
        let len = 0; for (let i = 2; i < piece.length; i += 2) len += Math.hypot(piece[i] - piece[i - 2], piece[i + 1] - piece[i - 1]);
        const closed = Math.hypot(piece[0] - piece[piece.length - 2], piece[1] - piece[piece.length - 1]) < .01;
        if (len >= (closed ? ring : min)) strokes.push(stroke(pen, piece, { w: heavy ? wIndex : w }));
      }
    }
    levels.push({ m, heavy, strokes }); lines.push(...strokes);
  }
  return { lines, levels };
}
