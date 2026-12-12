/**
 * urban-sketch pen: the line of a fountain pen, and the pencil under it.
 *
 * A stroke is the path the hand takes (`stroke()`): resampled, pushed a little off its course by
 * a slow drift and a fine tremor along its normal, bowed, and run on past its ends (the
 * overshoot a quick line has at a corner). It is drawn as a ribbon (`ribbon()`): a nib that
 * gives a little more line on the down strokes than across, a bead of ink where it lands, a
 * flick where it lifts. `plan()` gives strokes their times at a hand's pace (fast in the middle,
 * slow to land and to lift, a short lift between strokes) within a budget, and `pen()` draws
 * every stroke as far as the nib has got at `time`. Builders for the marks a sketcher makes:
 * lines, polylines, ellipses, hatching clipped to a shape, scribbled foliage, zigzags, arrows.
 *
 * Every function is a pure function of its arguments and `time`: nothing is kept between frames.
 */
import { random } from '/runtime/scene.js';
import { absorb, fbm1, clamp, prog, PIG } from './paper.js';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
/** A hand's pace along a stroke: slow to land, fast in the middle, slow to lift. */
export const hand = t => t - Math.sin(TAU * t) / TAU * 0.75;

// ---------------------------------------------------------------- strokes

function resample(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = step - carry;
    while (s <= d) { out.push([a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d]); s += step; }
    carry = d - (s - step);
  }
  const e = pts[pts.length - 1], l = out[out.length - 1];
  if (Math.hypot(e[0] - l[0], e[1] - l[1]) > step * 0.25) out.push(e);
  return out;
}

/**
 * One stroke of the pen along `pts` ([[x, y], …] in page pixels), with `u` = 1 vmin. Options:
 * w (line width in px), over (run past the end, vmin; the start gets less), wob (hand wobble,
 * 1 = normal), bow (vmin, a slight belly), kind ('ink' or 'lead'), d (density), seed.
 * Returns {p, cum, len, w, kind, d, t0, t1}.
 */
export function stroke(pts, u, { w = 2, over = 0.5, wob = 1, bow = 0, kind = 'ink', d = 1, seed = 's' } = {}) {
  if (pts.length < 2) pts = [pts[0], [pts[0][0] + 0.01, pts[0][1] + 0.01]];
  let q = resample(pts, Math.max(1.2, 0.45 * u));
  const n = q.length;
  if (n > 2 && (wob > 0 || bow)) {
    let s = 0;
    const L = q.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0), 0) || 1;
    const b = bow * u * (random(seed, 7) < 0.5 ? -1 : 1);
    q = q.map((p, i) => {
      const a = q[Math.max(0, i - 1)], c = q[Math.min(n - 1, i + 1)];
      const tx = c[0] - a[0], ty = c[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      if (i) s += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]);
      const off = wob * u * (0.16 * fbm1(seed, s / (13 * u)) + 0.035 * fbm1(`${seed}t`, s / (1.6 * u))) + b * Math.sin(Math.PI * s / L);
      return [p[0] - ty / tl * off, p[1] + tx / tl * off];
    });
  }
  if (over > 0 && q.length > 1) {
    // the hand runs on past the end (more) and lands a little before the start (less)
    const ext = (a, b, len) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [b[0] + dx / l * len, b[1] + dy / l * len]; };
    const e1 = over * u * (0.5 + random(seed, 3)), e0 = over * u * 0.45 * random(seed, 4);
    q = [ext(q[1], q[0], e0), ...q, ext(q[q.length - 2], q[q.length - 1], e1)];
  }
  const p = new Float32Array(q.length * 2), cum = new Float32Array(q.length);
  const pressure = new Float32Array(q.length).fill(1);
  // A fountain pen slows as it turns a corner, leaving a pool that
  // tapers into the following run. Graphite stays dry and even.
  if (kind === 'ink') {
    let pool = 0;
    for (let i = 1; i < q.length - 1; i++) {
      const dx = q[i][0] - q[i - 1][0], dy = q[i][1] - q[i - 1][1];
      const ex = q[i + 1][0] - q[i][0], ey = q[i + 1][1] - q[i][1];
      const lengths = Math.hypot(dx, dy) * Math.hypot(ex, ey);
      const turn = lengths > 1e-4 ? 1 - (dx * ex + dy * ey) / lengths : 0;
      pool = Math.max(pool * .37, Math.min(1, turn));
      pressure[i] = 1 + .39 * pool;
    }
  }
  q.forEach((v, i) => { p[2 * i] = v[0]; p[2 * i + 1] = v[1]; if (i) cum[i] = cum[i - 1] + Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]); });
  return { p, cum, pressure, len: cum[q.length - 1] || 0.01, w, kind, d, t0: -1, t1: -1, seed };
}

/**
 * Adds the first L px of a stroke to the current path as a ribbon: wider on strokes that run
 * down to the left (a fine nib held at 40°), a bead where it lands, a flick where it lifts.
 */
export function ribbon(g, s, L) {
  const { p, cum } = s, n = cum.length;
  if (L <= 0) return;
  const w = s.w;
  if (s.len < w * 1.2 || n < 2) { g.moveTo(p[0] + w * 0.6, p[1]); g.arc(p[0], p[1], w * 0.6, 0, TAU); return; }
  let m = n;
  for (let i = 1; i < n; i++) if (cum[i] >= L) { m = i + 1; break; }
  const X = [], Y = [], H = [];
  for (let i = 0; i < m; i++) {
    let x = p[2 * i], y = p[2 * i + 1], d = cum[i];
    if (i === m - 1 && cum[i] > L) {
      const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      x = lerp(p[2 * i - 2], x, k); y = lerp(p[2 * i - 1], y, k); d = L;
    }
    X.push(x); Y.push(y);
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const th = Math.atan2(p[2 * b + 1] - p[2 * a + 1], p[2 * b] - p[2 * a]);
    const nib = 0.72 + 0.42 * Math.abs(Math.sin(th - 0.7));
    const bead = 1 + 0.35 * Math.max(0, 1 - d / (w * 2.2));
    const flick = 1 - 0.55 * clamp((d - (s.len - w * 5)) / (w * 5));
    const pressure = s.pressure ? lerp(s.pressure[a], s.pressure[i], clamp((d - cum[a]) / (cum[i] - cum[a] || 1))) : 1;
    H.push(w * 0.5 * nib * bead * flick * pressure);
  }
  const N = X.length, nx = [], ny = [];
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    const tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
    nx.push(-ty / tl); ny.push(tx / tl);
  }
  g.moveTo(X[0] + nx[0] * H[0], Y[0] + ny[0] * H[0]);
  for (let i = 1; i < N; i++) g.lineTo(X[i] + nx[i] * H[i], Y[i] + ny[i] * H[i]);
  const ae = Math.atan2(ny[N - 1], nx[N - 1]);
  g.arc(X[N - 1], Y[N - 1], H[N - 1], ae, ae - Math.PI, true);
  for (let i = N - 2; i >= 0; i--) g.lineTo(X[i] - nx[i] * H[i], Y[i] - ny[i] * H[i]);
  const as = Math.atan2(-ny[0], -nx[0]);
  g.arc(X[0], Y[0], H[0], as, as - Math.PI, true);
  g.closePath();
}

/** The point at arc length L along a stroke (where the nib is). */
export function nibAt(s, L) {
  const { p, cum } = s, n = cum.length;
  L = clamp(L, 0, s.len);
  let i = 1;
  while (i < n - 1 && cum[i] < L) i++;
  const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
  return [lerp(p[2 * i - 2], p[2 * i], k), lerp(p[2 * i - 1], p[2 * i + 1], k)];
}

/**
 * Gives strokes their times: one after the other from `at`, each taking time for its length at
 * the same speed plus a short lift between strokes, all within `dur` seconds. Strokes keep the
 * order they come in. Returns the time the last one ends.
 */
export function plan(strokes, at, dur, { lift = 0.25 } = {}) {
  if (!strokes.length) return at;
  // a lift costs as much as drawing `lift` of the average stroke
  const total = strokes.reduce((a, s) => a + s.len, 0), avg = total / strokes.length;
  const unit = dur / (total + avg * lift * strokes.length);
  let t = at;
  for (const s of strokes) { s.t0 = t; s.t1 = t + s.len * unit; t = s.t1 + avg * lift * unit; }
  return at + dur;
}

/** How far the nib has got along a stroke at `time` (px). */
export const reach = (s, time) => (time >= s.t1 ? s.len : time <= s.t0 ? 0 : s.len * hand((time - s.t0) / (s.t1 - s.t0)));

/** Draws strokes as far as they have got at `time` into the page's ink or lead layer. */
export function pen(P, strokes, time, { k = 1 } = {}) {
  const byLayer = { ink: [], lead: [] };
  for (const s of strokes) { const L = reach(s, time); if (L > 0) byLayer[s.kind === 'lead' ? 'lead' : 'ink'].push([s, L]); }
  for (const kind of ['lead', 'ink']) {
    const list = byLayer[kind];
    if (!list.length) continue;
    const g = P[kind];
    // strokes of one density share a path; crossings add up, as ink laid twice does
    const groups = new Map();
    for (const [s, L] of list) { const key = s.d; if (!groups.has(key)) groups.set(key, []); groups.get(key).push([s, L]); }
    for (const [d, items] of groups) {
      g.save(); g.globalAlpha = clamp(k);
      g.fillStyle = absorb(kind === 'lead' ? 'graphite' : 'ink', d);
      for (const [s, L] of items) { g.beginPath(); ribbon(g, s, L); g.fill(); }
      g.restore();
    }
  }
}

// ---------------------------------------------------------------- marks

/** A polygon's points as a closed polyline (for a stroke round it). */
export const closed = pts => [...pts, pts[0]];

/** Points on an ellipse from angle a0 through `laps` turns (a quick circle overlaps itself). */
export function ellipse(cx, cy, rx, ry, { a0 = -2.2, laps = 1.08, rot = 0, n = 40 } = {}) {
  const out = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * laps * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/**
 * Hatching inside a polygon: parallel strokes at `angle` (radians, 0 = horizontal), `gap` px
 * apart, each a little shorter or longer than the shape (the hand stops early or runs over),
 * as point lists for stroke(). `cover` (0..1) keeps a share of the lines, from one side.
 */
export function hatch(poly, { angle = -0.9, gap = 8, seed = 'h', jit = 0.25, cover = 1, from = 0 } = {}) {
  const c = Math.cos(angle), s = Math.sin(angle);
  // rotate into hatch space (lines horizontal), scan, rotate back
  const rp = poly.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
  const ys = rp.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const out = [], count = Math.floor((y1 - y0) / gap);
  for (let i = 0; i <= count; i++) {
    const f = count ? i / count : 0;
    if ((from ? 1 - f : f) > cover) continue;
    const y = y0 + gap * (i + 0.5) + (random(seed, i) - 0.5) * gap * jit;
    const xs = [];
    for (let k = 0, j = rp.length - 1; k < rp.length; j = k++) {
      const a = rp[k], b = rp[j];
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const len = xs[k + 1] - xs[k];
      if (len < gap * 0.6) continue;
      const a = xs[k] + len * (random(seed, i + 300) * jit * 0.4), b = xs[k + 1] - len * (random(seed, i + 600) * jit * 0.4);
      // each line a little off the angle, as a quick hand draws them
      const tilt = (random(seed, i + 900) - 0.5) * 0.1 * (b - a), ya = y - tilt / 2, yb = y + tilt / 2;
      out.push([[a * c - ya * s, a * s + ya * c], [b * c - yb * s, b * s + yb * c]]);
    }
  }
  return out;
}

/**
 * One continuous zigzag of hatching filling a polygon (the quick back-and-forth a sketcher
 * uses for a dark): a single point list.
 */
export function zigzag(poly, { angle = -1.0, gap = 6, seed = 'z' } = {}) {
  const lines = hatch(poly, { angle, gap, seed, jit: 0.15 });
  const out = [];
  lines.forEach((l, i) => { if (i % 2) out.push(l[1], l[0]); else out.push(l[0], l[1]); });
  return out;
}

/**
 * Foliage as a sketcher scribbles it: one line round a ragged crown of radius rx, ry, bulging out
 * in scallops of uneven size, then a second, shorter run of scallops low on the shaded (right)
 * side and a few loose squiggles inside. A single point list.
 */
export function scribble(cx, cy, rx, ry, { seed = 'sc', loops = 22 } = {}) {
  const out = [];
  let a = -2.3, i = 0;
  const end = a + TAU * 1.02;
  while (a < end) {
    const da = (TAU / loops) * (0.6 + 0.9 * random(seed, i)), amp = 0.1 + 0.14 * random(seed, i + 50);
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, ang = a + da * t, R = 1 + fbm1(seed, ang) * 0.12 + amp * Math.sin(Math.PI * t);
      out.push([cx + Math.cos(ang) * rx * R, cy + Math.sin(ang) * ry * R]);
    }
    a += da; i++;
  }
  // the shaded side again, inside the first line
  for (let ang = 0.1; ang < 2.1; i++) {
    const da = 0.25 + 0.2 * random(seed, i + 100);
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, A = ang + da * t, R = 0.72 + 0.1 * Math.sin(Math.PI * t);
      out.push([cx + Math.cos(A) * rx * R, cy + Math.sin(A) * ry * R]);
    }
    ang += da;
  }
  return out;
}

/** A line of small loops along a path (the edge of foliage, a hedge, a crowd far off). */
export function loops(pts, { size = 6, seed = 'lp', tall = 1 } = {}) {
  const q = resample(pts, size * 0.5), out = [];
  q.forEach((p, i) => {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1, ph = i * 1.9;
    const r = size * (0.5 + 0.5 * random(seed, i));
    out.push([p[0] + Math.cos(ph) * r * 0.5, p[1] - Math.abs(Math.sin(ph)) * r * tall + (-tx / tl) * 0]);
  });
  return out;
}

/** An arrow as two point lists: the shaft (a slight curve) and the head. */
export function arrow(x0, y0, x1, y1, { bend = 0.12, head = 14 } = {}) {
  const mx = (x0 + x1) / 2 - (y1 - y0) * bend, my = (y0 + y1) / 2 + (x1 - x0) * bend;
  const shaft = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; shaft.push([(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1]); }
  const a = Math.atan2(y1 - my, x1 - mx);
  const tip = [[x1 + Math.cos(a + 2.6) * head, y1 + Math.sin(a + 2.6) * head], [x1, y1], [x1 + Math.cos(a - 2.6) * head, y1 + Math.sin(a - 2.6) * head]];
  return [shaft, tip];
}

/** The grey of graphite and the brown-black of the ink, as CSS colours (for HTML only). */
export const INK_CSS = '#3a3129';
export const LEAD = PIG.graphite;
