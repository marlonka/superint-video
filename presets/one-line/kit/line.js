/**
 * one-line: the line itself. Geometry for one pen path that never lifts (smooth curves through
 * authored points, arc length, pieces of a path, resampling, one drawing turning into another
 * point by point) and the drawing of it on paper: an even fineliner line that thins where the
 * pen only travels, the pen that leads the line with its soft shadow, the one flat colour shape
 * behind, and the paper.
 *
 * A path is {x, y, w, cum, n, len}: points in scene pixels, a weight per point (1 a full line,
 * less where the pen skims), the arc length at every point and in all. Control points are
 * {x, y, c, h}: `c` marks a corner (the curve turns sharply there), `h` the weight. Every
 * function here is a pure function of its arguments; nothing depends on the frame before.
 */

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b) => clamp((t - a) / (b - a || 1e-9));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const inOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
export const inCubic = t => Math.pow(clamp(t), 3);

// ---------------------------------------------------------------- hashing

// lowbias32 (Chris Wellons, public domain) on 32-bit integers
function mix(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
/** A 32-bit seed from any string or number. */
export function seedOf(s) {
  const str = String(s);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return mix(h >>> 0);
}
/** A number in [0, 1) for a seed and an integer. */
export const hash = (seed, i) => mix((seed ^ Math.imul((i | 0) + 0x632be5ab, 0x9e3779b1)) >>> 0) / 4294967296;
/** Smooth value noise in [-1, 1]. */
export function noise(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return lerp(hash(seed, i), hash(seed, i + 1), s) * 2 - 1;
}

// ---------------------------------------------------------------- paths

/** A path from dense points [[x, y, weight?], …]. */
export function path(pts) {
  const n = pts.length;
  const x = new Float64Array(n), y = new Float64Array(n), w = new Float32Array(n), cum = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    x[i] = p[0]; y[i] = p[1]; w[i] = p[2] ?? 1;
    if (i) cum[i] = cum[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
  }
  return { x, y, w, cum, n, len: n ? cum[n - 1] : 0 };
}

/** The dense points of a path, [[x, y, w], …]. */
export const pointsOf = P => Array.from({ length: P.n }, (_, i) => [P.x[i], P.y[i], P.w[i]]);

/**
 * A smooth curve through control points {x, y, c, h}, as dense points [[x, y, h], …] about
 * `step` apart. Centripetal Catmull-Rom: it passes through every point and does not overshoot
 * into loops where the points are uneven. The curve breaks at corners (`c`).
 */
export function through(ctrl, step = 2) {
  const out = [];
  const n = ctrl.length;
  if (!n) return out;
  if (n === 1) return [[ctrl[0].x, ctrl[0].y, ctrl[0].h ?? 1]];
  let s = 0;
  for (let e = 1; e < n; e++) if (ctrl[e].c || e === n - 1) { run(ctrl.slice(s, e + 1)); s = e; }
  return out;

  function run(P) {
    const m = P.length;
    const get = i => {
      if (i >= 0 && i < m) return P[i];
      const [a, b] = i < 0 ? [P[0], P[Math.min(1, m - 1)]] : [P[m - 1], P[Math.max(0, m - 2)]];
      return { x: 2 * a.x - b.x, y: 2 * a.y - b.y };
    };
    for (let i = 0; i < m - 1; i++) {
      const p0 = get(i - 1), p1 = P[i], p2 = P[i + 1], p3 = get(i + 2);
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const k = Math.max(1, Math.ceil(d / step));
      const t0 = 0;
      const t1 = t0 + Math.max(1e-4, Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y)));
      const t2 = t1 + Math.max(1e-4, Math.sqrt(d));
      const t3 = t2 + Math.max(1e-4, Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y)));
      const h1 = p1.h ?? 1, h2 = p2.h ?? 1;
      for (let j = out.length ? 1 : 0; j <= k; j++) {
        const t = t1 + (t2 - t1) * (j / k);
        const ax = ((t1 - t) * p0.x + (t - t0) * p1.x) / (t1 - t0), ay = ((t1 - t) * p0.y + (t - t0) * p1.y) / (t1 - t0);
        const bx = ((t2 - t) * p1.x + (t - t1) * p2.x) / (t2 - t1), by = ((t2 - t) * p1.y + (t - t1) * p2.y) / (t2 - t1);
        const cx = ((t3 - t) * p2.x + (t - t2) * p3.x) / (t3 - t2), cy = ((t3 - t) * p2.y + (t - t2) * p3.y) / (t3 - t2);
        const dx = ((t2 - t) * ax + (t - t0) * bx) / (t2 - t0), dy = ((t2 - t) * ay + (t - t0) * by) / (t2 - t0);
        const ex = ((t3 - t) * bx + (t - t1) * cx) / (t3 - t1), ey = ((t3 - t) * by + (t - t1) * cy) / (t3 - t1);
        const x = ((t2 - t) * dx + (t - t1) * ex) / (t2 - t1), y = ((t2 - t) * dy + (t - t1) * ey) / (t2 - t1);
        out.push([x, y, lerp(h1, h2, smooth(j / k))]);
      }
    }
  }
}

/** Control points from [[x, y, flags?], …] (flags: '!' a corner, '~' a hairline, '^' half weight). */
export function ctrlOf(list, { x = 0, y = 0, s = 1, sy = s, flip = false } = {}) {
  return list.map(([px, py, f = '']) => ({
    x: x + (flip ? -px : px) * s, y: y + py * sy,
    c: f.includes('!'), h: f.includes('~') ? HAIR : f.includes('^') ? 0.7 : 1,
  }));
}
/** The weight of a hairline: where the pen only travels and barely touches. */
export const HAIR = 0.38;

/** Dense point lists joined end to start (a point equal to the last one is dropped). */
export function joinPts(...lists) {
  const out = [];
  for (const L of lists) for (const p of L) {
    const q = out[out.length - 1];
    if (q && Math.abs(q[0] - p[0]) < 1e-6 && Math.abs(q[1] - p[1]) < 1e-6) continue;
    out.push(p);
  }
  return out;
}

/** The point, direction and weight at arc length s. */
export function at(P, s) {
  if (P.n < 2) return { x: P.x[0] ?? 0, y: P.y[0] ?? 0, a: 0, w: P.w[0] ?? 1 };
  s = clamp(s, 0, P.len);
  let lo = 1, hi = P.n - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (P.cum[m] < s) lo = m + 1; else hi = m; }
  const i = lo, a = P.cum[i - 1], b = P.cum[i], k = b > a ? (s - a) / (b - a) : 0;
  return {
    x: lerp(P.x[i - 1], P.x[i], k), y: lerp(P.y[i - 1], P.y[i], k), w: lerp(P.w[i - 1], P.w[i], k),
    a: Math.atan2(P.y[i] - P.y[i - 1], P.x[i] - P.x[i - 1]), i,
  };
}

/** n points spaced evenly along a path, [[x, y, w], …]. */
export function resample(P, n) {
  const out = new Array(n);
  if (P.n < 2) { for (let i = 0; i < n; i++) out[i] = [P.x[0] ?? 0, P.y[0] ?? 0, P.w[0] ?? 1]; return out; }
  let j = 1;
  for (let i = 0; i < n; i++) {
    const s = (P.len * i) / (n - 1);
    while (j < P.n - 1 && P.cum[j] < s) j++;
    const a = P.cum[j - 1], b = P.cum[j], k = b > a ? clamp((s - a) / (b - a)) : 0;
    out[i] = [lerp(P.x[j - 1], P.x[j], k), lerp(P.y[j - 1], P.y[j], k), lerp(P.w[j - 1], P.w[j], k)];
  }
  return out;
}

/** The hand's tremor: points pushed along their normals by slow noise (amplitude in px). */
export function tremble(pts, { amp = 1, wave = 40, seed = 1 } = {}) {
  if (amp <= 0 || pts.length < 3) return pts;
  const sd = seedOf(seed);
  let s = 0;
  return pts.map((p, i) => {
    if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
    const o = amp * (noise(sd, s / wave) * 0.7 + noise(sd + 7, s / (wave * 0.37)) * 0.3);
    return [p[0] - (ty / tl) * o, p[1] + (tx / tl) * o, p[2]];
  });
}

/**
 * One drawing becoming another. A and B are point lists of the same length (resample() both);
 * every point travels from its place in A to its place in B. The change runs along the line,
 * the start first and the end last (`stagger` of the time apart), and while a point is on its
 * way the line round it relaxes (`relax`, a share of the points averaged), so the drawings
 * melt into each other instead of tangling.
 */
export function morph(A, B, t, { stagger = 0.4, relax = 0.05, ease = inOut } = {}) {
  const n = A.length;
  if (t <= 0) return A;
  if (t >= 1) return B;
  const pts = new Array(n), on = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ti = ease(clamp((t - stagger * (i / (n - 1))) / (1 - stagger)));
    on[i] = Math.sin(Math.PI * ti);
    pts[i] = [lerp(A[i][0], B[i][0], ti), lerp(A[i][1], B[i][1], ti), lerp(A[i][2], B[i][2], ti)];
  }
  const r = Math.round(relax * n);
  if (r < 2) return pts;
  // moving average by prefix sums; the window narrows at the ends so they stay put
  const sx = new Float64Array(n + 1), sy = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { sx[i + 1] = sx[i] + pts[i][0]; sy[i + 1] = sy[i] + pts[i][1]; }
  return pts.map((p, i) => {
    const k = Math.min(r, i, n - 1 - i);
    if (k < 1 || on[i] < 1e-3) return p;
    const m = 2 * k + 1, ax = (sx[i + k + 1] - sx[i - k]) / m, ay = (sy[i + k + 1] - sy[i - k]) / m;
    const f = on[i] * on[i];
    return [lerp(p[0], ax, f), lerp(p[1], ay, f), p[2]];
  });
}

/** The box round a path between arc lengths a and b: {x, y, w, h}. */
export function boxOf(P, a = 0, b = P.len, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < P.n; i++) {
    if (P.cum[i] < a || P.cum[i] > b) continue;
    const x = P.x[i], y = P.y[i];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x0 > x1) return null;
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
}

/** Whether a box lies fully inside the frame (actors are reported only then). */
export const inside = (b, W, H) => b && b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H;

// ---------------------------------------------------------------- travelling

/**
 * Control points for the pen travelling from one place to another: a gentle curve that leaves
 * along `a0` (radians) and arrives along `a1`, with an optional little loop on the way (one-line
 * drawings tie their parts together with such loops). Weight `h` all along.
 */
export function travel(p, q, { a0 = null, a1 = null, bend = 0.25, loop = 0, side = 1, h = 1, via = null, k0: K0 = null, k1: K1 = null } = {}) {
  const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1;
  const base = Math.atan2(dy, dx);
  const A0 = a0 ?? base, A1 = a1 ?? base;
  const V = via || [];
  const first = V.length ? V[0] : q, last = V.length ? V[V.length - 1] : p;
  const k0 = K0 ?? Math.hypot(first[0] - p[0], first[1] - p[1]) * bend;
  const k1 = K1 ?? Math.hypot(q[0] - last[0], q[1] - last[1]) * bend;
  const pts = [{ x: p[0], y: p[1], h }];
  pts.push({ x: p[0] + Math.cos(A0) * k0, y: p[1] + Math.sin(A0) * k0, h });
  for (const v of V) pts.push({ x: v[0], y: v[1], h });
  if (loop > 0 && !V.length) {
    // a small loop at the middle, turning to `side`
    const k = d * bend;
    const mx = (p[0] + q[0]) / 2 + (-dy / d) * k * 0.2 * side, my = (p[1] + q[1]) / 2 + (dx / d) * k * 0.2 * side;
    const nx = -dy / d * side, ny = dx / d * side, tx = dx / d, ty = dy / d;
    const r = loop;
    pts.push({ x: mx - tx * r * 0.6, y: my - ty * r * 0.6, h });
    pts.push({ x: mx + tx * r * 0.7 + nx * r * 0.4, y: my + ty * r * 0.7 + ny * r * 0.4, h });
    pts.push({ x: mx + nx * r * 1.7, y: my + ny * r * 1.7, h });
    pts.push({ x: mx - tx * r * 0.7 + nx * r * 0.6, y: my - ty * r * 0.7 + ny * r * 0.6, h });
    pts.push({ x: mx + tx * r * 0.9 - nx * r * 0.1, y: my + ty * r * 0.9 - ny * r * 0.1, h });
  }
  pts.push({ x: q[0] - Math.cos(A1) * k1, y: q[1] - Math.sin(A1) * k1, h });
  pts.push({ x: q[0], y: q[1], h });
  return pts;
}

// ---------------------------------------------------------------- the pen on paper

/** The scene's canvas at the frame's size, its 2D context. */
export function canvasFor(canvas, width, height) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return canvas.getContext('2d');
}

/** The page's colours, read from the theme once. */
let COLOURS = null;
export function colours() {
  if (COLOURS) return COLOURS;
  const css = getComputedStyle(document.documentElement);
  const v = (k, d) => (css.getPropertyValue(k).trim() || d);
  COLOURS = {
    paper: v('--paper', '#f5f1e8'), ink: v('--ink', '#1e222b'), accent: v('--accent', '#e0694a'),
    pencil: v('--pencil', '#8d877c'), shadow: v('--shadow', 'rgba(40, 34, 28, 0.24)'), metal: v('--metal', '#c9c4bb'),
  };
  return COLOURS;
}

/** Units of the frame: 1u = 1vmin, and the shape of it. */
export function pageOf(width, height) {
  const u = Math.min(width, height) / 100;
  const fmt = width > height * 1.2 ? 'wide' : height > width * 1.2 ? 'tall' : 'square';
  return { u, fmt, W: width, H: height, vw: width / u, vh: height / u, lw: 0.44 * u };
}

const PAPERS = new Map();
/** The paper: warm white with a faint tooth and a cloud of fibre, the same in every frame. */
export function paper(g, width, height) {
  const C = colours();
  const k = `${width}x${height}/${C.paper}`;
  let tex = PAPERS.get(k);
  if (!tex) {
    tex = document.createElement('canvas');
    tex.width = width; tex.height = height;
    const t = tex.getContext('2d');
    t.fillStyle = C.paper;
    t.fillRect(0, 0, width, height);
    const img = t.getImageData(0, 0, width, height), d = img.data;
    const u = Math.min(width, height) / 100, sd = seedOf('paper');
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        // tooth: fine grain; cloud: slow mottling a few u across
        const grain = hash(sd, y * 4099 + x) - 0.5;
        const cloud = noise(sd + 3, x / (9 * u) + noise(sd + 5, y / (9 * u)) * 1.7) * 0.6 + noise(sd + 9, y / (13 * u) + x / (31 * u)) * 0.4;
        const v = grain * 5.2 + cloud * 2.6;
        d[i] = clamp(d[i] + v, 0, 255); d[i + 1] = clamp(d[i + 1] + v, 0, 255); d[i + 2] = clamp(d[i + 2] + v * 0.9, 0, 255);
      }
    }
    t.putImageData(img, 0, 0);
    PAPERS.set(k, tex);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.drawImage(tex, 0, 0);
}

/**
 * Draws the path between arc lengths a and b as the pen leaves it: an even line `lw` wide
 * where the weight is 1, thinner where the pen only travels, breathing a little with pressure.
 * Drawn as round-capped runs of equal width, so loops, crossings and cusps stay clean.
 */
export function ink(g, P, { a = 0, b = P.len, lw = 4, col = '#000', seed = 'ink', alpha = 1, q = 0.2 } = {}) {
  a = Math.max(0, a); b = Math.min(P.len, b);
  if (b - a <= 0.01 || P.n < 2) return;
  const sd = seedOf(seed);
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // A slightly oblique nib. Derive the stroke from the complete path so
  // a crop or reverse reveal never moves the thick and thin passages.
  const width = (w, s, i) => {
    const a = Math.max(0, i - 2), b = Math.min(P.n - 1, i + 1);
    const dx = P.x[b] - P.x[a], dy = P.y[b] - P.y[a];
    const d = Math.hypot(dx, dy) || 1;
    const broad = (dy * .87 + dx * .5) / d;
    const pull = .86 + .26 * broad * broad + .08 * dy / d;
    const touch = clamp(Math.min(s, P.len - s) / (lw * 2.4));
    return lw * w * (1 + (pull - 1) * Math.min(1, w)) * (.68 + .32 * touch) * (1 + .07 * noise(sd, s / (lw * 9)));
  };
  const first = at(P, a);
  let level = Math.max(1, Math.round(width(first.w, a, first.i) / q));
  g.beginPath();
  g.moveTo(first.x, first.y);
  let open = false;
  for (let i = first.i; i < P.n; i++) {
    const end = P.cum[i] >= b;
    const s = end ? b : P.cum[i];
    const p = end ? at(P, b) : { x: P.x[i], y: P.y[i], w: P.w[i] };
    g.lineTo(p.x, p.y);
    open = true;
    const L = Math.max(1, Math.round(width(p.w, s, i) / q));
    if (L !== level || end) {
      g.lineWidth = level * q;
      g.stroke();
      g.beginPath();
      g.moveTo(p.x, p.y);
      level = L;
      open = false;
    }
    if (end) break;
  }
  if (open) { g.lineWidth = level * q; g.stroke(); }
  g.restore();
}

/**
 * The pen, its tip at (x, y): a slim barrel held from the lower right, its soft shadow on the
 * paper. `lift` 0 is touching; as it lifts the shadow drifts off and softens, and at 1 the pen
 * is gone out of the frame. `lean` turns it a little with the line.
 */
export function pen(g, x, y, { u, lift = 0, lean = 0 } = {}) {
  if (lift >= 1) return;
  const C = colours();
  const ang = 0.98 + lean * 0.12;
  const away = inCubic(lift) * 70 * u;
  const tx = x + Math.cos(ang) * away, ty = y + Math.sin(ang) * away - lift * 2 * u;
  const shape = () => {
    g.beginPath();
    // tip cone, collar, barrel (local: x along the pen from the tip, y across)
    g.moveTo(0, 0);
    g.lineTo(2.6 * u, -0.5 * u);
    g.lineTo(3.4 * u, -0.95 * u);
    g.lineTo(46 * u, -1.25 * u);
    g.lineTo(46 * u, 1.25 * u);
    g.lineTo(3.4 * u, 0.95 * u);
    g.lineTo(2.6 * u, 0.5 * u);
    g.closePath();
  };
  g.save();
  // the shadow: offset grows and softens as the pen lifts
  const off = (0.9 + 2.6 * lift) * u, blur = (0.8 + 2.2 * lift) * u;
  g.save();
  g.translate(tx + off * 0.55, ty + off);
  g.rotate(ang);
  g.shadowColor = C.shadow;
  g.shadowBlur = blur;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 0;
  g.fillStyle = C.shadow;
  g.globalAlpha = 0.55 * (1 - lift * 0.5);
  shape();
  g.fill();
  g.restore();
  g.translate(tx, ty);
  g.rotate(ang);
  // barrel
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(3.4 * u, -0.95 * u); g.lineTo(46 * u, -1.25 * u); g.lineTo(46 * u, 1.25 * u); g.lineTo(3.4 * u, 0.95 * u); g.closePath();
  g.fill();
  // a soft highlight along the barrel
  g.fillStyle = 'rgba(255, 255, 255, 0.13)';
  g.beginPath();
  g.moveTo(4 * u, -0.62 * u); g.lineTo(46 * u, -0.86 * u); g.lineTo(46 * u, -0.42 * u); g.lineTo(4 * u, -0.3 * u); g.closePath();
  g.fill();
  // the metal tip
  g.fillStyle = C.metal;
  g.beginPath();
  g.moveTo(0.35 * u, -0.08 * u); g.lineTo(2.6 * u, -0.5 * u); g.lineTo(3.45 * u, -0.95 * u); g.lineTo(3.45 * u, 0.95 * u); g.lineTo(2.6 * u, 0.5 * u); g.lineTo(0.35 * u, 0.08 * u); g.closePath();
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 0.12 * u;
  g.stroke();
  // the very tip, inked
  g.fillStyle = C.ink;
  g.beginPath(); g.arc(0.2 * u, 0, 0.2 * u, 0, TAU); g.fill();
  g.restore();
}

/**
 * The one flat colour shape: a soft-edged organic blot behind what matters, printed in the
 * accent and multiplied into the paper. Its outline drifts slowly with `t`.
 */
export function blob(g, cx, cy, rx, ry, { seed = 'blob', t = 0, col = null, alpha = 1, wob = 0.1, rot = 0, grow = 1 } = {}) {
  if (grow <= 0 || rx <= 0 || ry <= 0) return;
  const C = colours(), sd = seedOf(seed);
  const ph = [hash(sd, 1) * TAU, hash(sd, 2) * TAU, hash(sd, 3) * TAU, hash(sd, 4) * TAU];
  const N = 96;
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = alpha;
  g.fillStyle = col || C.accent;
  g.translate(cx, cy);
  g.rotate(rot);
  g.beginPath();
  const k = outCubic(grow);
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const r = 1 + wob * (0.55 * Math.sin(2 * a + ph[0] + t * 0.21) + 0.3 * Math.sin(3 * a + ph[1] - t * 0.17) + 0.15 * Math.sin(5 * a + ph[2] + t * 0.13))
      + 0.012 * Math.sin(17 * a + ph[3]);
    const x = Math.cos(a) * rx * r * k, y = Math.sin(a) * ry * r * k;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * A swipe of the colour behind a written word (box {x, y, w, h} round its x-height): a long
 * soft-ended shape, a little crooked, as if laid on with a wide brush before the pen wrote.
 */
export function swipe(g, b, { seed = 'swipe', t = 0, grow = 1, col = null } = {}) {
  if (grow <= 0) return;
  const C = colours(), sd = seedOf(seed);
  const k = outCubic(grow);
  const w = b.w * 1.06, h = b.h * 0.64;
  const x0 = b.x + (b.w - w) / 2, cy = b.y + b.h * 0.52;
  const N = 48;
  const bow = h * 0.16 * (hash(sd, 5) - 0.3), tilt = (hash(sd, 7) - 0.5) * h * 0.3;
  const edge = (u, sgn) => {
    // the brush: full in the middle, thinning to a soft point at both ends, dry at the tail
    const body = Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03)), 0.42);
    const dry = 1 - 0.18 * smooth(ramp(u, 0.7, 1));
    return sgn * (h / 2) * body * dry * (1 + 0.08 * noise(sd + (sgn > 0 ? 3 : 0), u * 6 + t * 0.1));
  };
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = col || C.accent;
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * k, x = x0 + u * w, y = cy + bow * Math.sin(Math.PI * u) + tilt * (u - 0.5) + edge(u / Math.max(k, 1e-3), -1);
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const u = (i / N) * k, x = x0 + u * w, y = cy + bow * Math.sin(Math.PI * u) + tilt * (u - 0.5) + edge(u / Math.max(k, 1e-3), 1);
    g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * A slab of the colour (the marked bar of a chart): a rectangle with soft, uneven edges, set a
 * little off the drawn bar like a second printing, rising from its foot as it grows.
 */
export function slab(g, x, y, w, h, { seed = 'slab', grow = 1, col = null, off = 0 } = {}) {
  if (grow <= 0 || h <= 0) return;
  const C = colours(), sd = seedOf(seed);
  const hh = h * outCubic(grow), top = y + h - hh;
  const N = 18, jag = Math.min(w, h) * 0.035;
  const e = (k, i) => jag * noise(sd + k, i * 0.7);
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = col || C.accent;
  g.translate(off, -off * 0.6);
  g.beginPath();
  for (let i = 0; i <= N; i++) g[i ? 'lineTo' : 'moveTo'](x + (w * i) / N, top + e(1, i));
  for (let i = 0; i <= N; i++) g.lineTo(x + w + e(2, i), top + (hh * i) / N);
  for (let i = N; i >= 0; i--) g.lineTo(x + (w * i) / N, y + h + e(3, i) * 0.4);
  for (let i = N; i >= 0; i--) g.lineTo(x + e(4, i), top + (hh * i) / N);
  g.closePath();
  g.fill();
  g.restore();
}

/** Where the pen is along a path drawn from a to b: its point and how it leans. */
export function head(P, s) {
  const p = at(P, s);
  return { x: p.x, y: p.y, lean: Math.sin(p.a) };
}

/**
 * Visible stretch [a, b] of a path for a draw-on that runs from t0 to t1 and a pull-through
 * exit (the start chases the end off the paper) from `out` for `dur` seconds.
 */
export function stretch(len, time, { t0 = 0, t1 = 1, out = 0, dur = 0.9, ease = inOut } = {}) {
  const b = len * (t1 <= t0 ? (time >= t0 ? 1 : 0) : ease(ramp(time, t0, t1)));
  const a = out > 0 ? len * inCubic(ramp(time, out, out + dur)) : 0;
  return { a, b, drawing: time > t0 && time < t1, gone: out > 0 && time >= out + dur };
}

/** Exit progress for the `out` prop: 0 before, 1 when gone. */
export const leaving = (time, out, dur = 0.9) => (out > 0 ? ramp(time, out, out + dur) : 0);
