/**
 * stick-figure pen: the page and the one line everything on it is drawn with. People (rig.js),
 * ground, charts, houses (world.js), arrows and rings all take the same round-capped pen at the same
 * few widths, so a figure and the bar it stands in read as one drawing. Shapes are point lists
 * (polylines); a pen draws the first part of one by length, which is how every line arrives on
 * the page and how it leaves again. Everything is a pure function of its arguments.
 */
import { random } from '/runtime/scene.js';
import { TAU, clamp, lerp, smooth, strokePart } from './rig.js';

export { strokePart };

/** The palette, read once from kit/theme.css. */
let palette = null;
export function colours() {
  if (palette) return palette;
  const css = getComputedStyle(document.documentElement);
  const v = n => css.getPropertyValue(n).trim();
  palette = {
    paper: v('--paper'), ink: v('--ink'), accent: v('--accent'), wash: v('--wash'),
    pencil: v('--pencil'), shade: v('--shade'),
  };
  return palette;
}

/** Page geometry for a frame: the unit (1 vmin), the format and the pen widths. */
export function pageOf(width, height) {
  const u = Math.min(width, height) / 100;
  const fmt = width > height * 1.2 ? 'wide' : height > width * 1.2 ? 'tall' : 'square';
  return { W: width, H: height, u, fmt, line: 0.56 * u, thin: 0.3 * u, hair: 0.18 * u };
}

/** Sizes the canvas to the frame (device pixels = scene pixels). */
export function canvasFor(canvas, W, H) {
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  return g;
}

/**
 * The paper: warm cream with a slow mottle and a few fibres, made once per size from a seed and
 * the same in every frame (nothing on the page shimmers).
 */
const papers = new Map();
export function paper(g, W, H) {
  const key = `${W}x${H}`;
  if (!papers.has(key)) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const p = c.getContext('2d');
    p.fillStyle = colours().paper; p.fillRect(0, 0, W, H);
    // mottle: soft blotches a shade darker and lighter
    const u = Math.min(W, H) / 100;
    for (let i = 0; i < 140; i++) {
      const x = random('mottle', i) * W, y = random('mottle', i + 999) * H, r = (8 + 20 * random('mottle', i + 1999)) * u;
      const dark = random('mottle', i + 2999) < 0.5;
      const grd = p.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, dark ? 'rgba(120,96,60,0.007)' : 'rgba(255,255,250,0.012)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      p.fillStyle = grd; p.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // fibres: short faint hairs
    p.lineCap = 'round';
    for (let i = 0; i < Math.round(W * H / 9000); i++) {
      const x = random('fibre', i) * W, y = random('fibre', i + 7777) * H, a = random('fibre', i + 15555) * TAU;
      const l = (0.4 + 1.2 * random('fibre', i + 23333)) * u;
      p.strokeStyle = `rgba(110,90,60,${0.03 + 0.04 * random('fibre', i + 31111)})`;
      p.lineWidth = Math.max(0.6, 0.06 * u);
      p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); p.stroke();
    }
    papers.set(key, c);
  }
  g.drawImage(papers.get(key), 0, 0);
}

// ---- shapes as point lists --------------------------------------------------------------------

export const seg = (a, b, n = 1) => { const o = []; for (let i = 0; i <= n; i++) o.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); return o; };

/** Arc around (cx, cy) from angle a0 to a1 (radians, page orientation). */
export function arc(cx, cy, r, a0, a1, n = 0) {
  const k = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) * r / 6));
  const o = [];
  for (let i = 0; i <= k; i++) { const a = lerp(a0, a1, i / k); o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return o;
}
export const ring = (cx, cy, r, a0 = -Math.PI / 2) => arc(cx, cy, r, a0, a0 + TAU);

export function quad(A, C, B, n = 16) {
  const o = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * A[0] + 2 * s * t * C[0] + t * t * B[0], s * s * A[1] + 2 * s * t * C[1] + t * t * B[1]]); }
  return o;
}

/** A rounded rectangle, drawn from the bottom-left corner up, across and down (like a bar). */
export function box(x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2);
  const o = [[x, y + h]];
  const corner = (cx, cy, a0) => { if (r > 0.5) o.push(...arc(cx, cy, r, a0, a0 + Math.PI / 2, 6)); else o.push([cx + Math.cos(a0 + Math.PI / 4) * r * 1.4, cy + Math.sin(a0 + Math.PI / 4) * r * 1.4]); };
  corner(x + r, y + r, Math.PI);
  corner(x + w - r, y + r, -Math.PI / 2);
  o.push([x + w, y + h]);
  return o;
}

/** A closed rounded rectangle (a frame), starting top-left. */
export function frame(x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2);
  const o = [];
  o.push(...arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, 6));
  o.push(...arc(x + w - r, y + r, r, -Math.PI / 2, 0, 6));
  o.push(...arc(x + w - r, y + h - r, r, 0, Math.PI / 2, 6));
  o.push(...arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, 6));
  o.push(o[0]);
  return o;
}

/** Catmull-Rom through points (open or closed), `n` samples per span. */
export function spline(P, closed = false, n = 8) {
  const m = P.length, o = [];
  if (m < 3) return P.slice();
  const at = i => closed ? P[(i + m) % m] : P[Math.max(0, Math.min(m - 1, i))];
  const spans = closed ? m : m - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(c => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  o.push(closed ? o[0] : P[m - 1]);
  return o;
}

/** Length of a point list. */
export function lengthOf(P) {
  let L = 0;
  for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return L;
}

/** The point at fraction k of a point list's length, and its direction. */
export function along(P, k) {
  let left = lengthOf(P) * clamp(k);
  for (let i = 1; i < P.length; i++) {
    const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (s >= left || i === P.length - 1) {
      const t = s > 0 ? clamp(left / s) : 0;
      return { x: lerp(P[i - 1][0], P[i][0], t), y: lerp(P[i - 1][1], P[i][1], t), a: Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) };
    }
    left -= s;
  }
  return { x: P[0][0], y: P[0][1], a: 0 };
}

/**
 * A hand's waver on a long line: points moved across the line by slow seeded noise of
 * amplitude `amp` px, resampled every `step` px. Short lines stay as they are.
 */
export function waver(P, seed, amp, step = 14) {
  const L = lengthOf(P);
  if (L < step * 4 || amp <= 0) return P;
  const n = Math.ceil(L / step), o = [];
  for (let i = 0; i <= n; i++) {
    const a = along(P, i / n), s = (i / n) * L / (step * 9);
    const k = Math.floor(s), f = s - k, e = f * f * (3 - 2 * f);
    const v = lerp(random(seed, k), random(seed, k + 1), e) * 2 - 1;
    const end = Math.min(i, n - i) / 2;
    const w = amp * v * Math.min(1, end);
    o.push([a.x - Math.sin(a.a) * w, a.y + Math.cos(a.a) * w]);
  }
  return o;
}

// ---- the pen ----------------------------------------------------------------------------------

/**
 * Draws the first fraction `k` of shape `P` in the pen: {lw, col, alpha, dash: [on, off],
 * fill (closed shapes, drawn in from the end of the line on)}.
 */
export function ink(g, P, { lw, col, k = 1, alpha = 1, dash = null, fill = null, fillAlpha = 1 } = {}) {
  if (k <= 0 || !P || P.length < 2) return;
  g.save();
  g.globalAlpha = alpha;
  if (fill && k >= 1) {
    g.save(); g.globalAlpha = alpha * fillAlpha; g.fillStyle = fill; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]);
    g.closePath(); g.fill(); g.restore();
  }
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = col;
  if (dash) g.setLineDash(dash);
  strokePart(g, P, k);
  g.restore();
}

/** A filled dot. */
export function dot(g, x, y, r, col, alpha = 1) {
  if (r <= 0) return;
  g.save(); g.globalAlpha = alpha; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
}

/**
 * An arrow from `a` to `b`, bowed by `bend` (fraction of its length, + to the left of travel):
 * the shaft draws on first, then the two barbs. {lw, col, k, head (px)}.
 */
export function arrow(g, a, b, { lw, col, k = 1, bend = 0.2, head = null, alpha = 1, gap = 0 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  if (L < 1) return;
  const C = [(a[0] + b[0]) / 2 - dy * bend, (a[1] + b[1]) / 2 + dx * bend];
  let P = quad(a, C, b, 24);
  if (gap > 0) P = trim(P, gap, gap);
  const ks = clamp(k / 0.8);
  ink(g, P, { lw, col, k: ks, alpha });
  const kh = clamp((k - 0.75) / 0.25);
  if (kh > 0) {
    const e = P[P.length - 1], q = P[Math.max(0, P.length - 4)];
    const an = Math.atan2(e[1] - q[1], e[0] - q[0]), hs = head ?? Math.max(lw * 3.4, L * 0.07);
    for (const s of [-1, 1]) {
      const t = [e[0] - Math.cos(an + s * 0.5) * hs, e[1] - Math.sin(an + s * 0.5) * hs];
      ink(g, [e, t], { lw, col, k: kh, alpha });
    }
  }
}

/** Cuts `a` px off the start and `b` px off the end of a point list. */
export function trim(P, a, b) {
  const L = lengthOf(P);
  if (L <= a + b + 1) return P;
  const o = [], k0 = a / L, k1 = 1 - b / L;
  const n = Math.max(2, P.length);
  for (let i = 0; i <= n; i++) { const p = along(P, lerp(k0, k1, i / n)); o.push([p.x, p.y]); }
  return o;
}

/**
 * Pen timing: how far a line that starts at `at` and takes `dur` seconds is drawn at `time`
 * (eased like a hand: quick in the middle, careful at both ends), and how far it is still
 * there when the block leaves at `out` (0 = never): lines leave in reverse, last drawn first.
 */
export function drawn(time, at, dur, out = 0, order = 0) {
  let k = smooth(clamp((time - at) / Math.max(1e-3, dur)));
  if (out > 0) k = Math.min(k, 1 - smooth(clamp((time - out - (1 - order) * 0.25) / 0.35)));
  return k;
}

/** The exit of a block that leaves at `out` (0 = holds to the cut): 0 before, 1 when gone. */
export const leaving = (time, out, dur = 0.6) => out > 0 ? smooth(clamp((time - out) / dur)) : 0;
