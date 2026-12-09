/**
 * crayon medium, the hand: wax strokes as geometry, the order a child draws them in, letters
 * coloured in, and the frame.
 *
 * - A stroke is a line with a hand's wobble, a half-width and a pressure, drawn as three
 *   overlapping passes of the crayon's tip (heavier in the middle), so where strokes cross the
 *   wax builds up; paper.js lays it on the tooth.
 * - `colour(rings)` colours a shape in: strokes back and forth across it at a slant, each pass a
 *   little curved, now and then over the line, the way a hand fills a shape; `colourArea()` does
 *   a big area in arm-length strokes with staggered ends; `outline(ring)` goes round a shape in
 *   one or two strokes that overshoot where they meet; `line(points)` is one stroke.
 * - `Sheet` keeps the strokes in drawing order: `add(name, strokes)`, `when(name, t0, t1)` gives
 *   every stroke its moment, one after another as a hand would, and `paint(g, t)` draws what is
 *   drawn by t, a stroke being drawn growing from its start.
 * - Type: `setText()` fits a text to a box (Nunito, the film's font when one is chosen),
 *   `writeText()` writes it letter by letter in wax, the marked word (`*word*`) in its own
 *   colour; `crayonType()` gives every letter its own outline and colouring-in; `bubble()` turns
 *   a heading into bubble letters, fat outside, their counters kept open, outlined in dark
 *   crayon and coloured in letter by letter in the box's colours. `ghost()` puts the
 *   transparent HTML stand-ins on the words so Studio can select them.
 * - `print()`: one frame: the sheets' strokes drawn by now under the camera (each sheet can
 *   drift at its own depth), a watercolour wash under the wax, up to three cut-outs with their
 *   own sheets, and the page turned at the exit.
 *
 * Coordinates are sheet pixels at rest (the frame's own pixels; `u` is 1 vmin).
 */
import { fontFamily } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A seeded random source: rng('key')() → [0, 1). */
export function rng(key) {
  let h = 2166136261;
  for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let s = h >>> 0;
  return () => { s += 0x6d2b79f5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ih = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise in [0, 1). */
export function vn(x, y = 0, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(ih(i, j, s), ih(i + 1, j, s), u), lerp(ih(i, j + 1, s), ih(i + 1, j + 1, s), u), v);
}

/** The crayons in the box, as each looks laid on heavily. */
export const CRAYON = {
  red: '#e0412e', orange: '#f28a26', yellow: '#f6c62e', lime: '#a3cd48', green: '#4aa547', teal: '#2a9d94',
  sky: '#58ace4', blue: '#2e62b6', navy: '#233073', violet: '#8156b4', pink: '#ee7ca6', peach: '#f5b487',
  olive: '#86b23a', brown: '#87532e', tan: '#c99a60', black: '#2b2832', grey: '#9b9aa3', white: '#fbf8ef',
};
export const PAPER = '#f6efe0';

/** Easings. */
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
/** 0 → 1 over [at, at + dur], eased. */
export function ramp(time, at, dur = 0.6, easing = E.inOut) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}
/** The page's layout: u (1 vmin), the format, the margin m (5 vmin). */
export function frame(W, H) {
  const u = Math.min(W, H) / 100, ar = W / H;
  return { W, H, u, F: { wide: ar > 1.2, tall: ar < 0.8, square: ar >= 0.8 && ar <= 1.2 }, m: 5 * u };
}
/** A camera: zoom z about the sheet point f (it stays put on screen). */
export const camera = (z = 1, f = [0, 0]) => [f[0] * (1 - z), f[1] * (1 - z), z];
export const toScreen = (c, x, y) => [x * c[2] + c[0], y * c[2] + c[1]];

// ---------------------------------------------------------------- shapes

/** Points along f(t), t from 0 to 1 (n + 1 of them). */
export const curveOf = (f, n = 64) => { const out = []; for (let i = 0; i <= n; i++) out.push(f(i / n)); return out; };
/** An ellipse as a ring of points. */
export const ellipse = (cx, cy, rx, ry = rx, n = 72, rot = 0) => curveOf(t => { const a = t * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; }, n).slice(0, -1);
/** A bumpy round thing (a cloud, a tree's crown, a bush): `bumps` bulges round an ellipse. */
export const blob = (cx, cy, rx, ry, { bumps = 7, depth = 0.16, seed = 'blob', n = 140 } = {}) => {
  const r = rng(seed), ph = r() * TAU, amp = Array.from({ length: bumps }, () => 0.7 + 0.6 * r());
  return curveOf(t => { const a = t * TAU + ph, k = (t * bumps) % 1, b = amp[Math.floor(t * bumps) % bumps]; const bulge = 1 + depth * b * (Math.sqrt(Math.max(0, 1 - Math.pow(2 * k - 1, 2))) - 0.55); return [cx + Math.cos(a) * rx * bulge, cy + Math.sin(a) * ry * bulge]; }, n).slice(0, -1);
};
/** Even spacing along a polyline (step px). */
export function resample(pts, step = 3) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    let s = step - carry;
    while (s <= d) { out.push([ax + ((bx - ax) * s) / d, ay + ((by - ay) * s) / d]); s += step; }
    carry = d - (s - step);
  }
  const last = pts[pts.length - 1], q = out[out.length - 1];
  if (Math.hypot(last[0] - q[0], last[1] - q[1]) > step * 0.3) out.push(last);
  return out;
}
/** Bounding box [x0, y0, x1, y1] of rings. */
export function bbox(rings) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}
/** Is (x, y) inside the rings (even-odd)? */
export function inside(rings, x, y) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * Colours a big area the way a hand does: strokes an arm's length long (`patch` px), each with
 * its own slant and curve, overlapping their neighbours, their ends staggered from row to row.
 * Takes colour()'s options (`spread` is kept for callers and unused).
 */
export function colourArea(rings, { patch = 300, spread = 0, ...o } = {}) {
  return colour(rings, { ...o, reach: patch });
}

// ---------------------------------------------------------------- strokes

/**
 * A stroke along `pts`: half-width `w` (px), crayon colour `col`, pressure `p` (0…1), the hand's
 * `wobble` (share of the width, across the line, slow). Returns {pts, nx, ny, cum, len, w, col, p}.
 */
export function mkStroke(pts, { w = 6, col = CRAYON.black, p = 0.9, wobble = 0.35, seed = 1 } = {}) {
  const P = pts.length > 2 ? pts : resample(pts, Math.max(2, w * 0.6));
  const n = P.length, nx = new Float32Array(n), ny = new Float32Array(n), cum = new Float32Array(n), Q = new Array(n);
  let len = 0;
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / l; ny[i] = dx / l;
    if (i) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    cum[i] = len;
  }
  const ks = (seed * 7.31) % 97;
  for (let i = 0; i < n; i++) { const o = (vn(cum[i] / (w * 9 + 20), ks, 3) - 0.5) * 2 * wobble * w; Q[i] = [P[i][0] + nx[i] * o, P[i][1] + ny[i] * o]; }
  return { pts: Q, nx, ny, cum, len, w, col, p, s0: 0, s1: 0 };
}
// the crayon's tip in three passes: [offset across (share of w), width (share of 2w), alpha (share of p)]
const TIP = [[0, 1, 0.68], [-0.34, 0.42, 0.24], [0.36, 0.38, 0.22]];
/** Draws stroke S on g up to `f` (0…1) of its length. */
export function drawStroke(g, S, f = 1) {
  if (S.erase) { if (f > 0) eraseRings(g, S.rings); return; }
  if (f <= 0 || S.len <= 0) return;
  const { pts, nx, ny, cum, w } = S, n = pts.length, end = S.len * Math.min(1, f);
  let k = n - 1;
  if (f < 1) { k = 0; while (k < n - 1 && cum[k + 1] <= end) k++; }
  g.strokeStyle = S.col; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [o, wk, ak] of TIP) {
    g.globalAlpha = clamp(S.p * ak);
    g.lineWidth = Math.max(0.8, 2 * w * wk);
    g.beginPath();
    for (let i = 0; i <= k; i++) { const x = pts[i][0] + nx[i] * o * w, y = pts[i][1] + ny[i] * o * w; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    if (f < 1 && k < n - 1) { const t = (end - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]); g.lineTo(lerp(pts[k][0], pts[k + 1][0], t) + nx[k] * o * w, lerp(pts[k][1], pts[k + 1][1], t) + ny[k] * o * w); }
    if (k === 0 && f >= 1) g.lineTo(pts[0][0] + 0.1, pts[0][1]);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A knock-out: the place of shapes `rings` kept free of the wax under them, the way a child colours
 * the hill round the tree rather than over it, so the hill's colour and its outline never show
 * through the tree. A pseudo-stroke for a Sheet: add it in its own group just before the shape
 * (stacking is add order) and time the group before everything (`when(name, -10, -9.9)`), so the
 * place is clear from the start and nothing pops.
 */
export const knock = (...rings) => ({ erase: true, rings, pts: rings[0], len: 1, w: 0, cum: [0] });
function eraseRings(g, rings) {
  g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fillStyle = '#000';
  for (const r of rings) { g.beginPath(); r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  g.restore();
}
/** One stroke along points (smoothed), as a list. */
export const line = (pts, o = {}) => [mkStroke(resample(pts, Math.max(2, (o.w || 6) * 0.5)), o)];

/**
 * Colours rings in: strokes back and forth across them at `angle` (radians), `gap` px apart,
 * each pass slanted down to the next and a little curved, its ends now and then over the line
 * (`over`, share of the width). `w` the crayon's half-width, `p` the pressure, `col` its colour
 * (or a function (x, y) → colour). Returns strokes in drawing order.
 */
export function colour(rings, { col = CRAYON.red, angle = -0.5, gap = 8, w = 7, p = 0.85, over = 0.6, seed = 'fill', wobble = 0.3, keep = null, reach = 0 } = {}) {
  const pf = typeof p === 'function' ? p : () => p;
  const r = rng(seed), c = Math.cos(angle), s = Math.sin(angle);
  // into the frame of the strokes: x' along them, y' across
  const fwd = ([x, y]) => [x * c + y * s, -x * s + y * c], back = (x, y) => [x * c - y * s, x * s + y * c];
  const R = rings.map(rg => rg.map(fwd)), [, y0, , y1] = bbox(R), out = [];
  let k = 0;
  for (let y = y0 + gap * 0.5; y < y1; y += gap * (0.9 + 0.2 * r()), k++) {
    const xs = [];
    for (const rg of R) for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
      const [xi, yi] = rg[i], [xj, yj] = rg[j];
      if ((yi > y) !== (yj > y)) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
    }
    xs.sort((a, b) => a - b);
    for (let m = 0; m + 1 < xs.length; m += 2) {
      let a = xs[m], b = xs[m + 1];
      if (b - a < w * 0.6) continue;
      // a hand stops short or goes over the line
      a += w * (0.35 - over * r() * 0.9); b -= w * (0.35 - over * r() * 0.9);
      // a long span in strokes an arm's length long, overlapping, ends staggered from row to row
      const pieces = [];
      if (reach > 0 && b - a > reach * 1.3) {
        let s0 = a;
        while (s0 < b - 1) { let s1 = Math.min(b, s0 + reach * (0.6 + 0.7 * r())); if (b - s1 < reach * 0.4) s1 = b; pieces.push([Math.max(a, s0 - reach * (0.1 + 0.15 * r())), s1]); s0 = s1; }
      } else pieces.push([a, b]);
      const dir = k % 2 ? -1 : 1;
      if (dir < 0) pieces.reverse();
      for (const [pa, pb] of pieces) {
        const sl = reach ? gap * 0.7 : 0, ya = y - gap * 0.45 + (r() - 0.5) * sl, yb = y + gap * 0.45 + (r() - 0.5) * sl, bow = (r() - 0.5) * gap * (reach ? 1.3 : 0.8);
        const [xa, xb] = dir > 0 ? [pa, pb] : [pb, pa];
        const pts = curveOf(t => back(lerp(xa, xb, t), lerp(dir > 0 ? ya : yb, dir > 0 ? yb : ya, t) + Math.sin(t * Math.PI) * bow), Math.max(4, Math.ceil(Math.abs(pb - pa) / (w * 1.2))));
        const mp = pts[Math.floor(pts.length / 2)];
        if (keep && !keep(...mp)) continue;
        const cc = typeof col === 'function' ? col(...mp) : col;
        out.push(mkStroke(pts, { w: w * (0.9 + 0.2 * r()), col: cc, p: pf(...mp) * (0.82 + 0.26 * r()), wobble, seed: k * 13 + m + out.length }));
      }
    }
  }
  return out;
}

/**
 * Goes round a ring in one or two strokes that overshoot where they meet, with a hand's wobble.
 * `closed` false for an open line.
 */
export function outline(ring, { col = CRAYON.black, w = 3.2, p = 0.88, seed = 'line', closed = true, parts = null, wobble = 0.5 } = {}) {
  const r = rng(seed), pts = resample(closed ? [...ring, ring[0]] : ring, Math.max(1.5, w * 0.6)), n = pts.length;
  if (n < 3) return [];
  if (!closed) return [mkStroke(pts, { w, col, p, wobble, seed: r() * 100 })];
  const k = parts ?? (n * w > 900 ? 2 : 1), start = Math.floor(r() * n), out = [];
  for (let q = 0; q < k; q++) {
    const a = start + Math.floor((q * n) / k), b = start + Math.floor(((q + 1) * n) / k) + Math.ceil(n * 0.03 + 3);
    const seg = []; for (let i = a; i <= b; i++) seg.push(pts[((i % n) + n) % n]);
    out.push(mkStroke(seg, { w, col, p: p * (0.9 + 0.15 * r()), wobble, seed: r() * 100 }));
  }
  return out;
}

/**
 * The strokes of a picture in drawing order. `add(name, strokes)`, `when(name, t0, t1, {order,
 * conc})` (order 'as' added, 'x', '-x', 'y', '-y' or a function of the stroke; conc > 1 lets
 * strokes overlap in time), `paint(g, t, {only, skip})`.
 */
export class Sheet {
  constructor() { this.groups = []; this.by = new Map(); }
  add(name, strokes) {
    let G = this.by.get(name);
    if (!G) { G = { name, strokes: [], t0: 0, t1: 0 }; this.groups.push(G); this.by.set(name, G); }
    for (const S of strokes) G.strokes.push(S);
    return this;
  }
  when(name, t0, t1, { order = 'as', conc = 1 } = {}) {
    const G = this.by.get(name); if (!G || !G.strokes.length) return this;
    const mid = S => S.pts[Math.floor(S.pts.length / 2)];
    const key = order === 'x' ? S => mid(S)[0] : order === '-x' ? S => -mid(S)[0] : order === 'y' ? S => mid(S)[1] : order === '-y' ? S => -mid(S)[1] : typeof order === 'function' ? order : null;
    const list = key ? G.strokes.map((S, i) => [key(S), i, S]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(e => e[2]) : G.strokes.slice();
    const tot = list.reduce((s, S) => s + S.len + S.w * 4, 0) || 1, T = Math.max(0.01, t1 - t0);
    let acc = 0;
    for (const S of list) {
      const l = S.len + S.w * 4, d = Math.min(T, (l / tot) * T * conc);
      S.s0 = t0 + (acc / tot) * Math.max(0, T - d); S.s1 = S.s0 + Math.max(0.02, d);
      acc += l;
    }
    G.list = list; G.t0 = t0; G.t1 = t1;
    return this;
  }
  span(name) { const G = this.by.get(name); return G ? [G.t0, G.t1] : [0, 0]; }
  paint(g, t, { only = null, skip = null, draw = drawStroke } = {}) {
    for (const G of this.groups) {
      if ((only && !only.includes(G.name)) || (skip && skip.includes(G.name)) || t <= G.t0) continue;
      for (const S of G.list || G.strokes) { if (t <= S.s0) continue; draw(g, S, (t - S.s0) / Math.max(1e-6, S.s1 - S.s0)); }
    }
  }
}

// ---------------------------------------------------------------- type

/** The face of every word: the film's font when one is chosen, else Nunito. */
export const FACE = () => fontFamily("'Nunito', 'Arial Rounded MT Bold', sans-serif");

/** Text with *emphasis* → runs [[text, emphasised], …]. */
export function runs(str) {
  const out = [];
  String(str).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const em = p.startsWith('*') && p.endsWith('*') && p.length > 2; out.push([em ? p.slice(1, -1) : p, em]); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');
const MEASURE = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, font) => `${weight} ${size}px ${font}`;
const setFont = (g, size, weight, font, track = 0) => { g.font = fontOf(size, weight, font); g.letterSpacing = `${(track * size).toFixed(2)}px`; };
/** Width of a string as set. */
export function measure(str, size, { weight = 800, font = FACE(), track = 0 } = {}) { setFont(MEASURE, size, weight, font, track); return MEASURE.measureText(plain(str)).width; }
/** The face's ascent, descent and cap height (share of the size). */
export function metrics(weight = 800, font = FACE()) {
  MEASURE.font = fontOf(100, weight, font); MEASURE.letterSpacing = '0px';
  const m = MEASURE.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, cap: MEASURE.measureText('H').actualBoundingBoxAscent / 100 };
}
/** Greedy line breaking by measured width; keeps *emphasis* marks paired per line. */
export function wrap(str, size, maxW, o = {}) {
  const words = String(str).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const test = cur ? `${cur} ${w}` : w; if (cur && measure(test, size, o) > maxW) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur);
  let open = false;
  return lines.map(l => { let s = open ? `*${l}` : l; if ((s.match(/\*/g) || []).length % 2) { s += '*'; open = true; } else open = false; return s.replace(/\*\*/g, ''); });
}
/**
 * Type fitted to a box: wraps `text` to at most `lines` lines of width `w` at the largest size
 * from `max` down to `min` (px), balances the lines. x is the left edge (the centre for
 * 'center', the right edge for 'right'), `top` the cap top of the first line. Returns {size,
 * pitch, rows: [{y, x, w, runs: [[text, em, x, w]]}], box [x, y, w, h], …}.
 */
export function setText({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.14, weight = 800, caps = false, track = 0, font = FACE(), balance = true }) {
  const src = caps ? String(text).toUpperCase() : String(text), o = { weight, font, track };
  let size = max, lines;
  for (;;) {
    lines = wrap(src, size, w, o);
    if ((lines.length <= most && Math.max(...lines.map(l => measure(l, size, o))) <= w) || size <= min) break;
    size *= 0.96;
  }
  size = Math.round(size);
  if (balance && lines.length > 1) {
    let lo = w * 0.4, hi = w;
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(src, size, mid, o).length <= lines.length) hi = mid; else lo = mid; }
    lines = wrap(src, size, hi + 1, o);
  }
  const mt = metrics(weight, font), pitch = Math.round(size * leading), base = top + size * mt.cap;
  const widths = lines.map(l => measure(l, size, o)), tw = Math.max(...widths);
  const rows = lines.map((l, i) => {
    let lx = align === 'center' ? x - widths[i] / 2 : align === 'right' ? x - widths[i] : x;
    const rr = runs(l).map(([s, em]) => { const ww = measure(s, size, o); const r = [s, em, lx, ww]; lx += ww; return r; });
    return { y: base + i * pitch, x: rr.length ? rr[0][2] : x, w: widths[i], runs: rr };
  });
  const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text: src, lines, size, pitch, weight, track, font, align, x, top, base, mt, rows, box: [left, top, tw, (lines.length - 1) * pitch + size * mt.cap] };
}
/** Moves set type so its cap top is at `top`. */
export function moveText(T, top) {
  const dy = top - T.top;
  return { ...T, top, base: T.base + dy, rows: T.rows.map(r => ({ ...r, y: r.y + dy })), box: [T.box[0], T.box[1] + dy, T.box[2], T.box[3]] };
}
/** Every letter of T with its place: [{ch, x, y, w, em, k}] (kerned as the run sets it). */
export function letters(T) {
  const out = []; let k = 0;
  setFont(MEASURE, T.size, T.weight, T.font, T.track);
  for (const row of T.rows) for (const [s, em, rx] of row.runs) {
    let prefix = '';
    for (const ch of [...s]) { const x = rx + MEASURE.measureText(prefix + ch).width - MEASURE.measureText(ch).width; prefix += ch; out.push({ ch, x, y: row.y, w: MEASURE.measureText(ch).width, em, k: k++ }); }
  }
  return out;
}
/**
 * Writes T in wax by time t: letter after letter from `at`, `rate` letters a second, each wiped
 * in from its left as a crayon would go over it. `col` the colour, `em` the marked word's.
 */
export function writeText(P, T, t, { at = 0, rate = 18, col = CRAYON.black, em = CRAYON.red, p = 0.95, ldur = 0.12 } = {}) {
  if (!T || t < at) return;
  const g = P.wax;
  g.save(); g.textBaseline = 'alphabetic'; setFont(g, T.size, T.weight, T.font, T.track);
  for (const L of letters(T)) {
    const f = clamp((t - at - L.k / rate) / ldur);
    if (f <= 0 || L.ch === ' ') continue;
    g.globalAlpha = p; g.fillStyle = L.em ? em : col;
    if (f < 1) { g.save(); g.beginPath(); g.rect(L.x - T.size * 0.2, L.y - T.size * 1.2, (L.w + T.size * 0.4) * f, T.size * 1.6); g.clip(); g.fillText(L.ch, L.x, L.y); g.restore(); }
    else g.fillText(L.ch, L.x, L.y);
  }
  g.restore();
}
/** Seconds `writeText` takes for T at `rate`. */

// marching squares: the edges of a mask as closed polylines
const CASES = { 1: [['L', 'B']], 2: [['B', 'R']], 3: [['L', 'R']], 4: [['R', 'T']], 5: [['R', 'T'], ['L', 'B']], 6: [['B', 'T']], 7: [['L', 'T']], 8: [['T', 'L']], 9: [['T', 'B']], 10: [['T', 'L'], ['B', 'R']], 11: [['T', 'R']], 12: [['R', 'L']], 13: [['R', 'B']], 14: [['B', 'L']] };
function traceMask(M, nx, ny, x0, y0, c) {
  const key = (i, j, v) => (j * (nx + 1) + i) * 2 + v, next = new Map();
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const code = M[j * nx + i] * 8 + M[j * nx + i + 1] * 4 + M[(j + 1) * nx + i + 1] * 2 + M[(j + 1) * nx + i];
    const segs = CASES[code]; if (!segs) continue;
    const E = { T: key(i, j, 0), B: key(i, j + 1, 0), L: key(i, j, 1), R: key(i + 1, j, 1) };
    for (const [a, b] of segs) next.set(E[a], E[b]);
  }
  const pt = k => { const v = k & 1, idx = k >> 1, i = idx % (nx + 1), j = (idx - i) / (nx + 1); return v ? [x0 + i * c, y0 + (j + 0.5) * c] : [x0 + (i + 0.5) * c, y0 + j * c]; };
  const loops = [], seen = new Set();
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    const L = []; let k = s;
    while (k !== undefined && !seen.has(k)) { seen.add(k); L.push(pt(k)); k = next.get(k); }
    if (L.length > 6) loops.push(L);
  }
  return loops;
}
// distance (in cells, chamfer 1/√2) from every cell of mask M to the nearest cell whose value is `to`
function chamfer(M, nx, ny, to) {
  const D = new Float32Array(nx * ny), S = Math.SQRT2;
  for (let i = 0; i < nx * ny; i++) D[i] = M[i] === to ? 0 : 1e9;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + 1);
    if (j > 0) { d = Math.min(d, D[k - nx] + 1); if (i > 0) d = Math.min(d, D[k - nx - 1] + S); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + S); }
    D[k] = d;
  }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i < nx - 1) d = Math.min(d, D[k + 1] + 1);
    if (j < ny - 1) { d = Math.min(d, D[k + nx] + 1); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + S); if (i > 0) d = Math.min(d, D[k + nx - 1] + S); }
    D[k] = d;
  }
  return D;
}
const chaikin = (P, it = 2) => { let Q = P; for (let k = 0; k < it; k++) { const R = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; R.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q = R; } return Q; };

/**
 * Bubble letters: T's letters fattened and rounded, each tilted and lifted a little by turns,
 * outlined in dark crayon (`lineCol`) and coloured in with strokes back and forth, each letter in
 * the next colour of `fills` (the marked word's letters in the colours of `em` when given).
 * `halo` > 0 also returns `hole`: the outline of all letters grown by halo × size, for colouring
 * round them. Returns {outline: strokes (letter by letter), fill: strokes, hole, box}.
 */
export function bubble(T, { fills = [CRAYON.red, CRAYON.orange, CRAYON.yellow, CRAYON.green, CRAYON.sky, CRAYON.violet], em = null, lineCol = CRAYON.black, fat = 0.065, seed = 'bubble', angle = -0.6, bounce = 0.04, tilt = 0.07, halo = 0 } = {}) {
  const L = letters(T).filter(l => l.ch !== ' '), pad = T.size * (0.32 + halo);
  const [bx, by, bw, bh] = [T.box[0] - pad, T.box[1] - T.size * 0.35 - pad, T.box[2] + 2 * pad, T.box[3] + T.size * (0.35 + T.mt.desc) + 2 * pad];
  const c = Math.max(1.5, T.size / 70), nx = Math.ceil(bw / c) + 2, ny = Math.ceil(bh / c) + 2;
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = ny;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const out = { outline: [], fill: [], hole: [], box: [bx, by, bw, bh] }, r = rng(seed);
  const place = L.map((l, i) => ({ rot: (r() - 0.5) * 2 * tilt, dy: (i % 2 ? -1 : 1) * bounce * T.size * (0.5 + 0.5 * r()) }));
  const begin = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, nx, ny); g.setTransform(1 / c, 0, 0, 1 / c, -bx / c, -by / c); setFont(g, T.size, T.weight, T.font, 0); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; };
  const put = (l, k, f) => {
    const cx = l.x + l.w / 2, cy = l.y - (T.size * T.mt.cap) / 2;
    g.save(); g.translate(cx, cy + place[k].dy); g.rotate(place[k].rot); g.translate(-cx, -cy);
    g.fillText(l.ch, l.x, l.y); if (f > 0) { g.lineWidth = T.size * f * 2; g.strokeText(l.ch, l.x, l.y); } g.restore();
  };
  const mask = () => { const px = g.getImageData(0, 0, nx, ny).data, M = new Uint8Array(nx * ny); for (let i = 0; i < nx * ny; i++) M[i] = px[i * 4 + 3] > 110 ? 1 : 0; return M; };
  const trace = (M = mask()) => traceMask(M, nx, ny, bx, by, c).map(lp => chaikin(resample([...lp, lp[0]], c * 1.5).slice(0, -1), 2));
  // A letter grown fat all round closes its narrow gaps: the eye and the mouth of an e, the bowl
  // of an a, the turns of an s. So the gaps a little wider than the growth are found (where a
  // closing of the bare letter fills it) and cut back out of the fat letter: it stays puffy
  // outside and keeps its counters, and an e still reads as an e.
  const fatLetter = (l, k) => {
    begin(); put(l, k, 0);
    const M0 = mask(), f = (fat * T.size) / c, R = f * 1.2, D0 = chamfer(M0, nx, ny, 1), Dil = new Uint8Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) Dil[i] = D0[i] <= R ? 1 : 0;
    const Dd = chamfer(Dil, nx, ny, 0), cut = new Uint8Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) cut[i] = Dd[i] > R && !M0[i] && D0[i] <= f ? 1 : 0;
    // only real gaps: a sliver in an inside corner would leave a speck
    const seen = new Uint8Array(nx * ny), M = new Uint8Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) M[i] = D0[i] <= f ? 1 : 0;
    for (let i0 = 0; i0 < nx * ny; i0++) {
      if (!cut[i0] || seen[i0]) continue;
      const list = [i0]; seen[i0] = 1; let deep = 0;
      for (let q = 0; q < list.length; q++) {
        const i = list[q], x = i % nx; deep = Math.max(deep, D0[i]);
        for (const j of [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (j >= 0 && j < nx * ny && cut[j] && !seen[j]) { seen[j] = 1; list.push(j); }
      }
      if (deep >= 0.3 * f && list.length >= 1.2 * f * f) for (const i of list) M[i] = 0;
    }
    return trace(M);
  };
  let ci = 0, ei = 0;
  L.forEach((l, k) => {
    const loops = fatLetter(l, k);
    const col = l.em && em ? em[ei++ % em.length] : fills[ci++ % fills.length];
    const lw = Math.max(1.6, T.size * 0.022);
    loops.forEach((lp, i) => out.outline.push(...outline(lp, { col: lineCol, w: lw, p: 0.9, seed: `${seed}o${l.k}${i}`, parts: 1, wobble: 0.6 })));
    out.fill.push(...colour(loops, { col, angle: angle + (r() - 0.5) * 0.4, gap: Math.max(4, T.size * 0.07), w: Math.max(2.5, T.size * 0.045), p: 0.8, over: 0.3, seed: `${seed}f${l.k}` }));
  });
  if (halo > 0) { begin(); L.forEach((l, k) => put(l, k, fat + halo)); out.hole = trace(); }
  return out;
}

/** The outline of type T grown by `pad` px all round (closed loops), for colouring round it. */
export function textHole(T, pad) {
  const L = letters(T).filter(l => l.ch !== ' '), m = pad + T.size * 0.3;
  const [bx, by, bw, bh] = [T.box[0] - m, T.box[1] - T.size * 0.3 - m, T.box[2] + 2 * m, T.box[3] + T.size * (0.3 + T.mt.desc) + 2 * m];
  const c = Math.max(2, pad / 3), nx = Math.ceil(bw / c) + 2, ny = Math.ceil(bh / c) + 2;
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = ny;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / c, 0, 0, 1 / c, -bx / c, -by / c); setFont(g, T.size, T.weight, T.font, 0);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = pad * 2;
  for (const l of L) { g.fillText(l.ch, l.x, l.y); g.strokeText(l.ch, l.x, l.y); }
  // bridge the gaps between words, so a line is one hole
  for (const row of T.rows) { g.beginPath(); g.moveTo(row.x, row.y - T.size * T.mt.cap * 0.5); g.lineTo(row.x + row.w, row.y - T.size * T.mt.cap * 0.5); g.lineWidth = T.size * T.mt.cap + pad * 2; g.stroke(); }
  const px = g.getImageData(0, 0, nx, ny).data, M = new Uint8Array(nx * ny);
  for (let i = 0; i < nx * ny; i++) M[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  return traceMask(M, nx, ny, bx, by, c).map(lp => chaikin(resample([...lp, lp[0]], c * 1.5).slice(0, -1), 2));
}

/**
 * Type in crayon: every letter of T gone round in its own colour and coloured in, its edges as
 * rough as a crayon leaves them. `col` the colour, `em` the marked word's; `p` the pressure. Returns
 * strokes letter by letter (each letter's outline, then its filling), for a Sheet.
 */
export function crayonType(T, { col = CRAYON.black, em = CRAYON.red, p = 0.9, seed = 'type', angle = -0.7 } = {}) {
  const L = letters(T).filter(l => l.ch !== ' '), pad = T.size * 0.2;
  const out = [], r = rng(seed), c = Math.max(1.2, T.size / 80);
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  for (const l of L) {
    // each letter on its own small grid
    const bx = l.x - pad, by = l.y - T.size * (T.mt.asc + 0.1) - pad, bw = l.w + 2 * pad, bh = T.size * (T.mt.asc + T.mt.desc + 0.2) + 2 * pad;
    const nx = Math.ceil(bw / c) + 2, ny = Math.ceil(bh / c) + 2;
    if (cv.width !== nx || cv.height !== ny) { cv.width = nx; cv.height = ny; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, nx, ny);
    g.setTransform(1 / c, 0, 0, 1 / c, -bx / c, -by / c); setFont(g, T.size, T.weight, T.font, 0);
    g.fillStyle = '#fff'; g.fillText(l.ch, l.x, l.y);
    const px = g.getImageData(0, 0, nx, ny).data, M = new Uint8Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) M[i] = px[i * 4 + 3] > 120 ? 1 : 0;
    const loops = traceMask(M, nx, ny, bx, by, c).map(lp => chaikin(resample([...lp, lp[0]], c * 1.2).slice(0, -1), 1));
    if (!loops.length) continue;
    const cc = l.em ? em : col, lw = Math.max(1.1, T.size * 0.016);
    loops.forEach((lp, i) => out.push(...outline(lp, { col: cc, w: lw, p, seed: `${seed}o${l.k}${i}`, parts: 1, wobble: 0.4 })));
    out.push(...colour(loops, { col: cc, angle: angle + (r() - 0.5) * 0.5, gap: Math.max(2.6, T.size * 0.055), w: Math.max(1.8, T.size * 0.04), p, over: 0.25, seed: `${seed}f${l.k}` }));
  }
  return out;
}

/**
 * A heading: the kicker in Nunito (small, spaced capitals) over the title, as one block at x (its
 * left edge, centre or right edge by `align`), its top at `top` or its middle at `mid`. Returns
 * {K, T, box, bottom}; either text may be empty.
 */
export function heading({ kicker = '', title = '', x, top = 0, mid = null, w, max, min = max * 0.5, lines = 3, align = 'left', u, kmax = null, leading = 1.08, weight = 900, track = 0, kgap = 3.6 }) {
  const ks = kmax || 2.6 * u;
  const K0 = kicker ? setText({ text: kicker, x, top: 0, w, max: ks, min: ks * 0.8, lines: 1, caps: true, track: 0.12, weight: 800, balance: false, align }) : null;
  const T0 = title ? setText({ text: title, x, top: 0, w, max, min, lines, leading, weight, align, track }) : null;
  const gap = K0 ? K0.box[3] + (T0 ? kgap * u + T0.size * 0.18 : 0) : 0, h = gap + (T0 ? T0.box[3] : 0);
  const y0 = mid != null ? mid - h / 2 : top;
  const K = K0 && moveText(K0, y0), T = T0 && moveText(T0, y0 + gap);
  const bs = [K, T].filter(Boolean).map(t => t.box), bx0 = Math.min(...bs.map(b => b[0])), bx1 = Math.max(...bs.map(b => b[0] + b[2]));
  return { K, T, box: [bx0, y0, bx1 - bx0, h], bottom: T ? T.box[1] + T.box[3] + T.size * T.mt.desc : y0 + h };
}
/**
 * A transparent HTML stand-in for drawn type, at the same place and size under camera `cam`, so
 * Studio can find and edit it (`data-prop` on el).
 */
export function ghost(el, T, cam = [0, 0, 1]) {
  if (!el) return;
  if (!T) { el.textContent = ''; return; }
  const z = cam[2], size = T.size * z, pitch = T.pitch * z;
  const [sx, sy] = toScreen(cam, T.x, T.base);
  const lead = (pitch - (T.mt.asc + T.mt.desc) * size) / 2 + T.mt.asc * size;
  Object.assign(el.style, {
    fontSize: `${size}px`, lineHeight: `${pitch}px`, fontWeight: T.weight, fontFamily: T.font, letterSpacing: `${T.track}em`,
    left: `${Math.round(sx)}px`, top: `${Math.round(sy - lead)}px`, textAlign: T.align,
    transform: T.align === 'center' ? 'translateX(-50%)' : T.align === 'right' ? 'translateX(-100%)' : '',
  });
  el.textContent = T.lines.map(plain).join('\n');
}
/** The screen box of type T under camera `cam` (for actors). */
export function typeActor(T, cam = [0, 0, 1]) {
  const [x, y, w, h] = T.box, [sx, sy] = toScreen(cam, x, y);
  return { x: Math.round(sx), y: Math.round(sy), w: Math.round(w * cam[2]), h: Math.round(h * cam[2]) };
}

// ---------------------------------------------------------------- the frame

/**
 * Makes the frame: the sheets of `layers` ([{sheet, depth, draw, opts}], back to front) drawn on
 * the page by `time`, each moved by the camera's `drift` (px) times its depth; `wash(g, time)`
 * brushes watercolour on the page; `cuts` ([{T, sheet, draw, opts}], up to three) are cut-out
 * pieces of paper over the page, each with its own sheet → screen transform T = [ox, oy, z];
 * then `extra(P, time)` for type on the page. From `out` − 1.1 s the page is turned. `look` goes
 * to P.render.
 */
export function print(P, layers, time, { cam = [0, 0, 1], drift = 0, extra = null, out = 0, look = {}, wash = null, cuts = [] } = {}) {
  P.begin(cam);
  const g = P.wax;
  for (const L of layers) {
    if (!L) continue;
    const z = cam[2], ox = cam[0] - drift * (L.depth ?? 1) * z;
    g.setTransform(z, 0, 0, z, ox, cam[1]);
    if (L.sheet) L.sheet.paint(g, time, L.opts || {});
    if (L.draw) L.draw(g, time);
  }
  g.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]);
  if (wash) wash(P.useWash(), time);
  cuts.filter(Boolean).slice(0, 3).forEach((C, i) => {
    const c = P.cut(i, C.T, C.alpha ?? 1);
    if (C.sheet) C.sheet.paint(c, time, C.opts || {});
    if (C.draw) C.draw(c, time);
  });
  if (extra) extra(P, time);
  P.render({ paper: PAPER, time, turn: out > 0 ? ramp(time, out - 1.1, 1.1, E.inOut) : 0, ...look });
}

/**
 * A watercolour stroke of a broad brush along `pts`: half-width `w`, colour `col`, load `a`
 * (0…1). `drawWash(g, W, f)` lays it up to `f` of its length.
 */
export function washStroke(pts, { w = 60, col = CRAYON.navy, a = 0.8, seed = 1 } = {}) {
  const S = mkStroke(resample(pts, Math.max(4, w * 0.25)), { w, col, p: a, wobble: 0.12, seed });
  return S;
}
/**
 * A wash brushed over box [x0, y0, x1, y1] in rows `pitch` px apart, back and forth, each row a
 * little wavy: strokes for a Sheet painted with `draw: drawWash`. `col` a colour or a function
 * (x, y) → colour.
 */
export function brushRows([x0, y0, x1, y1], { pitch = 120, w = 80, col = CRAYON.navy, a = 0.85, seed = 'wash' } = {}) {
  const r = rng(seed), out = [];
  for (let y = y0 + pitch * 0.4, k = 0; y < y1 + pitch * 0.5; y += pitch * (0.9 + 0.2 * r()), k++) {
    const ph = r() * TAU, amp = pitch * 0.12, xa = x0 - w * (0.2 + 0.4 * r()), xb = x1 + w * (0.2 + 0.4 * r());
    const pts = curveOf(t => { const x = k % 2 ? lerp(xb, xa, t) : lerp(xa, xb, t); return [x, y + Math.sin(t * 5 + ph) * amp]; }, 40);
    out.push(washStroke(pts, { w: w * (0.92 + 0.16 * r()), col: typeof col === 'function' ? col(x0 / 2 + x1 / 2, y) : col, a: a * (0.9 + 0.15 * r()), seed: k }));
  }
  return out;
}
export function drawWash(g, S, f = 1) {
  if (f <= 0) return;
  const { pts, cum, w } = S, n = pts.length, end = S.len * Math.min(1, f);
  g.strokeStyle = S.col; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = S.p; g.lineWidth = 2 * w;
  g.beginPath();
  for (let i = 0; i < n && cum[i] <= end; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); }
  if (n === 1 || end <= 0) g.lineTo(pts[0][0] + 0.1, pts[0][1]);
  g.stroke();
  g.globalAlpha = 1;
}

/** Caches fn's last result by the JSON of its arguments after the first `skip`. */
export function memo(fn, skip = 0) {
  let key = null, value = null;
  return (...args) => { const k = JSON.stringify(args.slice(skip)); if (k !== key) { key = k; value = fn(...args); } return value; };
}
/** A number as the film's language writes it (German by default; groups only from 10 000). */
export const fmt = (v, decimals = 0, locale = document.documentElement.lang || 'de') =>
  Number(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: Math.abs(Number(v)) >= 10000 });
