/**
 * vintage-collage engraving: pictures made the way a steel engraving prints them, then cut out.
 *
 * Tone is never a grey: it is lines. A shape is shaded with parallel lines cut with a graver,
 * thin and broken where the light falls, swelling where it turns away, and crossed by a second
 * and a third set of lines in the deep shadows. Round things are shaded with lines that follow
 * their form (`flow`). Some plates were coloured by hand afterwards with a thin wash that does
 * not quite keep to the lines (`wash`).
 *
 * `cutout(key, {box, draw})` engraves a picture once into an offscreen canvas and cuts it out
 * with a margin of its paper, as scissors would; scenes then move the cut-out (paper.js `sprite`,
 * plates.js `figure`). Engraving is slow, so every cut-out is cached by key.
 *
 * Coordinates are a cut-out's own units (y down); the light comes from the upper left.
 */
import { fontFamily } from '/runtime/scene.js';
import { TAU, clamp, lerp, hash, INK, poly, curve, grainShade } from './paper.js';

// ---------------------------------------------------------------- shapes with bounds

const bounds = pts => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
};
/** A polygon (or polyline) that knows its bounding box. */
export const P = (pts, closed = true) => Object.assign(poly(pts, closed), { box: bounds(pts) });
/** A smooth closed (or open) curve through points that knows its bounding box. */
export const C = (pts, closed = true) => Object.assign(curve(pts, closed), { box: bounds(pts) });
/** A circle / an ellipse that know their bounding box. */
export const O = (x, y, r) => { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); p.box = [x - r, y - r, x + r, y + r]; return p; };
export const Oe = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); const m = Math.max(rx, ry); p.box = [x - m, y - m, x + m, y + m]; return p; };
export const R = (x0, y0, x1, y1) => { const p = new Path2D(); p.rect(x0, y0, x1 - x0, y1 - y0); p.box = [x0, y0, x1, y1]; return p; };
/** A ring (annulus) as one path to fill with even-odd. */
export const ring = (x, y, r0, r1) => { const p = new Path2D(); p.arc(x, y, r1, 0, TAU); p.moveTo(x + r0, y); p.arc(x, y, r0, 0, TAU, true); p.box = [x - r1, y - r1, x + r1, y + r1]; return p; };
/** Points along a function of x or of y, for outlines and flow lines. */
export const along = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n), i / n));

// ---------------------------------------------------------------- tone

const L = (() => { const v = [-0.5, -0.62, 0.6], l = Math.hypot(...v); return v.map(k => k / l); })();
const lit = (nx, ny, nz) => Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
const F = (() => { const v = [0.4, 0.8, 0.45], l = Math.hypot(...v); return v.map(k => k / l); })();
const shade = (nx, ny, nz, { k = 1.25, amb = 0, rim = 0.3, fill = 0.32 } = {}) => {
  // reflected light: the rim of the shadow side, and a little light thrown back from below
  const back = Math.max(0, -(nx * L[0] + ny * L[1])) * (1 - nz) ** 2 * rim;
  const up = Math.max(0, nx * F[0] + ny * F[1] + nz * F[2]) * fill * (1 - lit(nx, ny, nz));
  return clamp(1 - k * lit(nx, ny, nz) - amb - back - up);
};
/**
 * Tone fields: functions (x, y) → 0 (bare paper) … 1 (the deepest shadow).
 *   flat(v), lin(x0, y0, x1, y1, t0, t1), radial(cx, cy, r, t0, t1)
 *   sphere(cx, cy, r), cyl(ax, ay, bx, by, r): a cylinder round the axis a→b
 *   revolve(rOfY, cx): a body of revolution about a vertical axis (a balloon, a bulb, a vase)
 *   revolveX(rOfX, cy): the same about a horizontal axis (an airship, a cigar, a bottle on its side)
 *   max, add, scale, mix: combine them
 */
export const TONE = {
  flat: v => () => v,
  lin: (x0, y0, x1, y1, t0 = 0, t1 = 1) => {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    return (x, y) => lerp(t0, t1, clamp(((x - x0) * dx + (y - y0) * dy) / l2));
  },
  radial: (cx, cy, r, t0 = 0, t1 = 1) => (x, y) => lerp(t0, t1, clamp(Math.hypot(x - cx, y - cy) / r)),
  sphere: (cx, cy, r, o) => (x, y) => {
    const nx = (x - cx) / r, ny = (y - cy) / r, d2 = nx * nx + ny * ny;
    if (d2 >= 1) return 0.95;
    return shade(nx, ny, Math.sqrt(1 - d2), o);
  },
  cyl: (ax, ay, bx, by, r, o) => {
    const l = Math.hypot(bx - ax, by - ay) || 1, vx = -(by - ay) / l, vy = (bx - ax) / l;
    return (x, y) => {
      const n = clamp(((x - ax) * vx + (y - ay) * vy) / r, -1, 1);
      return shade(vx * n, vy * n, Math.sqrt(1 - n * n), o);
    };
  },
  revolve: (rf, cx = 0, o) => (x, y) => {
    const r = rf(y);
    if (!(r > 0.5)) return 0.9;
    const s = clamp((x - cx) / r, -1, 1), cz = Math.sqrt(1 - s * s), d = (rf(y + 1) - rf(y - 1)) / 2;
    const l = Math.hypot(s, d, cz) || 1;
    return shade(s / l, -d / l, cz / l, o);
  },
  revolveX: (rf, cy = 0, o) => (x, y) => {
    const r = rf(x);
    if (!(r > 0.5)) return 0.9;
    const s = clamp((y - cy) / r, -1, 1), cz = Math.sqrt(1 - s * s), d = (rf(x + 1) - rf(x - 1)) / 2;
    const l = Math.hypot(s, d, cz) || 1;
    return shade(-d / l, s / l, cz / l, o);
  },
  max: (...fs) => (x, y) => Math.max(...fs.map(f => f(x, y))),
  add: (f, v) => (x, y) => clamp(f(x, y) + v),
  scale: (f, k, b = 0) => (x, y) => clamp(f(x, y) * k + b),
  mix: (f, g, k) => (x, y) => lerp(f(x, y), g(x, y), k),
};

// ---------------------------------------------------------------- the graver

const gainMain = t => (t <= 0.05 ? 0 : Math.min(1, (t - 0.05) / 0.7) ** 0.8);
/** Adds a ribbon (a line whose width changes along it) to a path; widths ≤ 0.2 break it. */
function ribbon(path, pts, widthAt) {
  let top = [], bot = [];
  const flush = () => {
    if (top.length > 1) {
      path.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i < top.length; i++) path.lineTo(top[i][0], top[i][1]);
      for (let i = bot.length - 1; i >= 0; i--) path.lineTo(bot[i][0], bot[i][1]);
      path.closePath();
    }
    top = []; bot = [];
  };
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const w = widthAt(x, y, i);
    if (!(w > 0.2)) { flush(); continue; }
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    top.push([x - ty * w / 2, y + tx * w / 2]); bot.push([x + ty * w / 2, y - tx * w / 2]);
  }
  flush();
}

/**
 * The graver for one cut-out: G.paper, G.wash, G.hatch, G.flow, G.line, G.text, G.dot; the
 * tone fields are in G.tone.
 */
function graver(c, box, { ink, paper }) {
  const G = { c, box, ink, paper, tone: TONE };
  /** Fills a shape with the plate's paper (every picture starts with its own paper). */
  G.paper = (path, color = paper) => { c.fillStyle = color; c.fill(path); };
  /** A watercolour wash laid on by hand: a little off the lines, darker where it pooled. */
  G.wash = (path, color, { alpha = 0.55, dx = 1.8, dy = 1.2, rule = 'nonzero' } = {}) => {
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.translate(dx, dy);
    c.globalAlpha = alpha; c.fillStyle = color; c.fill(path, rule);
    c.globalAlpha = alpha * 0.45; c.strokeStyle = color; c.lineWidth = 2.6; c.stroke(path);
    c.restore();
  };
  /**
   * Parallel lines shaded by `tone` (a number or a field) inside `path`.
   *   angle, spacing, weight (the widest line as a share of the spacing)
   *   cross / cross2: the tone from which a second / third set of lines crosses the first
   *   bend(u, o): bends the lines across their direction (u along a line, o across, both
   *     measured from `at`), so they wrap round a form
   */
  G.hatch = (path, { tone = 0.5, angle = 0.6, spacing = 6, weight = 0.82, cross = 0.55, cross2 = 0.82, crossAngle = 1.1, bend = null, at = null, box: bx = null, color = ink, step = 2, jitter = 0.35, seed = 'h' } = {}) => {
    const tf = typeof tone === 'function' ? tone : () => tone;
    const [x0, y0, x1, y1] = bx || path.box || box;
    const cx = at ? at[0] : (x0 + x1) / 2, cy = at ? at[1] : (y0 + y1) / 2;
    const out = new Path2D();
    const pass = (ang, wmax, gain, k0) => {
      const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
      let u0 = Infinity, u1 = -Infinity, o0 = Infinity, o1 = -Infinity;
      for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
        const u = (px - cx) * dx + (py - cy) * dy, o = (px - cx) * nx + (py - cy) * ny;
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); o0 = Math.min(o0, o); o1 = Math.max(o1, o);
      }
      const pad = spacing * 2 + (bend ? 60 : 0);
      for (let k = Math.floor((o0 - pad) / spacing); k * spacing <= o1 + pad; k++) {
        const o = k * spacing + (hash(seed, k0, k) - 0.5) * jitter * 2;
        const ph = hash(seed, k0, k, 'p') * TAU;
        const pts = [];
        for (let u = u0 - 4; u <= u1 + 4; u += step) {
          const b = bend ? bend(u, o) : 0;
          const oo = o + b + Math.sin(u * 0.045 + ph) * jitter * 0.5;
          pts.push([cx + dx * u + nx * oo, cy + dy * u + ny * oo]);
        }
        ribbon(out, pts, (px, py) => gain(tf(px, py)) * wmax);
      }
    };
    pass(angle, spacing * weight, gainMain, 0);
    if (cross < 1) pass(angle + crossAngle, spacing * weight * 0.72, t => clamp((t - cross) / (1 - cross)) ** 0.9, 1);
    if (cross2 < 1) pass(angle - crossAngle * 0.5, spacing * weight * 0.55, t => clamp((t - cross2) / (1 - cross2)), 2);
    c.save(); c.clip(path); c.fillStyle = color; c.fill(out); c.restore();
  };
  /**
   * Lines along given curves (arrays of [x, y, gap]) shaded by `tone`: for engraving that follows
   * a form, like the gores of a balloon or the rings of a hull. `gap` (default 1) narrows lines
   * where the curves crowd together. `max` is the widest line; `gain` maps tone to width share.
   */
  G.flow = (curves, { tone = 0.5, max = 4.5, gain = gainMain, path = null, color = ink } = {}) => {
    const tf = typeof tone === 'function' ? tone : () => tone;
    const out = new Path2D();
    for (const pts of curves) ribbon(out, pts, (x, y, i) => gain(tf(x, y)) * max * (pts[i][2] ?? 1));
    c.save(); if (path) c.clip(path); c.fillStyle = color; c.fill(out); c.restore();
  };
  /**
   * An engraved outline: `w` wide, and heavier on the shadow side (lower right), as engravers
   * cut it, unless `heavy` is 0.
   */
  G.line = (path, w = 2, { color = ink, heavy = 0.9 } = {}) => {
    c.save(); c.strokeStyle = color; c.lineWidth = w; c.stroke(path);
    if (heavy > 0) {
      const outside = new Path2D(); outside.rect(-1e4, -1e4, 2e4, 2e4); outside.addPath(path);
      c.clip(outside, 'evenodd');
      c.translate(w * heavy * 0.7, w * heavy); c.stroke(path);
    }
    c.restore();
  };
  /** A thin open line through points (a rope, a wire, a crease). */
  G.stroke = (pts, w = 1.6, { color = ink, smooth = false } = {}) => {
    c.save(); c.strokeStyle = color; c.lineWidth = w; c.stroke(smooth ? curve(pts, false) : poly(pts, false)); c.restore();
  };
  G.dot = (x, y, r, color = ink) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  /** Engraved lettering on a plate: numerals on a dial, a caption, a value on a stamp. */
  G.text = (s, x, y, size, { italic = false, family = '"Old Standard TT", serif', align = 'center', a = 0, color = ink, track = 0 } = {}) => {
    c.save(); c.translate(x, y); if (a) c.rotate(a);
    c.font = `${italic ? 'italic ' : ''}400 ${size}px ${fontFamily(family)}`;
    c.letterSpacing = `${track * size}px`;
    c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(String(s), 0, 0);
    c.restore();
  };
  return G;
}

// ---------------------------------------------------------------- cut-outs

const sprites = new Map();
const mk = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h); return cv; };
/**
 * Engraves `draw(G)` once and cuts it out: a margin of paper `margin` units wide all round, cut
 * a little unevenly, with the paper's grain over everything. `holes(c)` fills shapes to punch out
 * afterwards (the windows of a wheel, the eye of a key). `box` [x0, y0, x1, y1] must hold the
 * picture; `scale` is canvas pixels per unit. Returns {canvas, x0, y0, scale, box}.
 */
export function cutout(key, { box, scale = 1.5, margin = 7, paper = INK.page, ink = INK.ink, draw, holes = null }) {
  const id = `${key}@${scale}`;
  if (sprites.has(id)) return sprites.get(id);
  const [bx0, by0, bx1, by1] = box;
  const pad = margin + 3;
  const x0 = bx0 - pad, y0 = by0 - pad;
  const W = Math.ceil((bx1 - bx0 + pad * 2) * scale), H = Math.ceil((by1 - by0 + pad * 2) * scale);
  const A = mk(W, H), a = A.getContext('2d');
  a.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
  a.lineJoin = 'round'; a.lineCap = 'round';
  draw(graver(a, box, { ink, paper }));
  const B = mk(W, H), b = B.getContext('2d');
  const m = margin * scale;
  if (m > 0) {
    const n = 32;
    for (let i = 0; i < n; i++) { const t = (i / n) * TAU, rr = m * (0.78 + 0.32 * hash(key, 'cut', Math.floor(i / 3))); b.drawImage(A, Math.cos(t) * rr, Math.sin(t) * rr); }
    for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; b.drawImage(A, Math.cos(t) * m * 0.45, Math.sin(t) * m * 0.45); }
    b.globalCompositeOperation = 'source-in'; b.fillStyle = paper; b.fillRect(0, 0, W, H);
    b.globalCompositeOperation = 'source-over';
  }
  b.drawImage(A, 0, 0);
  if (holes) { b.save(); b.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale); b.globalCompositeOperation = 'destination-out'; b.fillStyle = '#000'; holes(b); b.restore(); }
  // the paper's grain, kept to the paper (source-atop never lightens an edge)
  const pt = b.createPattern(grainShade(), 'repeat'); pt.setTransform(new DOMMatrix().scale(scale * 0.7).rotate(hash(key, 'g') * 90));
  b.globalCompositeOperation = 'source-atop'; b.fillStyle = pt; b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'source-over';
  const sp = { canvas: B, x0, y0, scale, box, w: bx1 - bx0, h: by1 - by0 };
  sprites.set(id, sp);
  return sp;
}
/** The canvas scale for a cut-out shown `s` times its size on a sheet: a few steps, so few copies. */
export const resFor = (S, s = 1) => {
  const want = S.cam.z * Math.abs(s) * 1.3;
  return [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5].find(v => v >= want) || 2.5;
};
/** Draws a cut-out with its own origin at the current origin (units = cut-out units). */
export function place(S, sp, { lift = 4 } = {}) {
  const k = 1 / sp.scale, c = S.c;
  const draw = () => c.drawImage(sp.canvas, sp.x0, sp.y0, sp.canvas.width * k, sp.canvas.height * k);
  if (lift > 0) S.lifted(lift, draw); else draw();
}
