/**
 * woodcut medium, the block: a picture composed of carved shapes, printed type and the film's
 * timing, drawn each frame onto the press's mask and colour blocks (press.js) and printed.
 *
 * A Block is a list of operations in order, like a carver's working order: ink a shape (wood
 * left standing), hatch it (white-line cuts whose width follows a tone), clear it (gouge scoops
 * that leave their ridges), cut or keep single lines, cut a colour block's shape, set type.
 * Every carving operation has its own time window, so the picture comes out of the black plank
 * while you watch: the lights first, the darks last, each cut drawn by its tool.
 *
 * Coordinates are sheet pixels at rest (the frame's own pixels, `u` is 1 vmin). The press's
 * camera moves the sheet; nothing in a block depends on the frame before it.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { Region, hatch, scoops, drawCuts, mkCut, spline, rng, clamp, lerp, smooth, dirAngle, vn } from './gouge.js';

export { clamp, lerp, smooth, rng, spline, vn };

// ---------------------------------------------------------------- inks and time

/** The inks: paper, the key block's black, and the colour blocks a scene may choose from. */
export const INK = {
  paper: '#efe6d1',
  ink: '#16110e',
  red: '#c8402b',
  ochre: '#dca33f',
  moss: '#6e8a4c',
  slate: '#3f6b82',
  wood: '#d6b88c',
};

/** Easings. */
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.6, easing = E.inOut) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** The impression's number: the ink's texture changes about twelve times a second. */
export const impression = time => Math.floor(time * 12);

/** A smooth seeded wobble about 0 (−1…1). */
export function sway(seed, time, rate = 1) {
  const p = k => random(`${seed}-sway`, k) * Math.PI * 2;
  return Math.sin(time * 1.3 * rate + p(0)) * 0.55 + Math.sin(time * 2.9 * rate + p(1)) * 0.3 + Math.sin(time * 0.7 * rate + p(2)) * 0.15;
}

// ---------------------------------------------------------------- frame and camera

/**
 * The format's measures: `u` is 1 vmin; the block sits on the sheet inside a margin `m` of
 * paper: `blk` [x, y, w, h]. `wide` (16:9), `tall` (9:16), else square.
 */
export function frame(W, H, { margin = 2.6 } = {}) {
  const u = Math.min(W, H) / 100, a = W / H, m = margin * u;
  return { W, H, u, m, wide: a > 1.2, tall: a < 0.8, cx: W / 2, cy: H / 2, blk: [m, m, W - 2 * m, H - 2 * m] };
}

/** The camera: zoom `z` about the sheet point `f` [x, y]: screen = (sheet − f)·z + f. */
export const camera = (z = 1, f = [0, 0]) => [f[0] * (1 - z), f[1] * (1 - z), z];
/** A sheet point on screen under camera `c`. */
export const toScreen = (c, x, y) => [x * c[2] + c[0], y * c[2] + c[1]];

// ---------------------------------------------------------------- shapes

const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** A shape to carve: polygons ([[x, y], …], all turned the same way unless `holes`), a Path2D and a box. */
export class Shape {
  constructor(polys, { rule = 'nonzero', keepTurn = false } = {}) {
    this.polys = keepTurn ? polys : polys.map(P => (area(P) < 0 ? P.slice().reverse() : P));
    this.rule = rule;
    this.path = new Path2D();
    for (const P of this.polys) { this.path.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) this.path.lineTo(P[i][0], P[i][1]); this.path.closePath(); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const P of this.polys) for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    this.bbox = [x0, y0, x1, y1];
  }
  /** The shape with a hole cut by `other` (even-odd). */
  minus(other) { return new Shape([...this.polys, ...other.polys.map(P => P.slice().reverse())], { rule: 'evenodd', keepTurn: true }); }
  plus(other) { return new Shape([...this.polys, ...other.polys], { rule: this.rule }); }
  region(res = 2) { return this._reg?.res === res ? this._reg : (this._reg = new Region(this.polys, { res, bbox: this.bbox, rule: this.rule })); }
}

/** A polygon; `smooth` passes it through a spline first. */
export const poly = (pts, smooth = false, step = 4) => new Shape([smooth ? spline(pts, step, true) : pts]);
/** An ellipse (rotated by `rot`) as a polygon. */
export function ellipse(cx, cy, rx, ry = rx, rot = 0, n = 0) {
  const k = n || Math.max(24, Math.ceil((rx + ry) * 0.35)), c = Math.cos(rot), s = Math.sin(rot), pts = [];
  for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; pts.push([cx + x * c - y * s, cy + x * s + y * c]); }
  return new Shape([pts]);
}
export const rect = (x, y, w, h) => new Shape([[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]]);
/** A wavering edge: points along [a → b] every `step` px, pushed sideways by seeded noise of `amp`. */
export function wobbly(a, b, { step = 12, amp = 3, seed = 'w', wl = 60 } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / step)), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const sd = random(`wob-${seed}`, 0) * 100, out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, d = (vn(t * L / wl, sd) - 0.5) * 2 * amp; out.push([lerp(a[0], b[0], t) + nx * d, lerp(a[1], b[1], t) + ny * d]); }
  return out;
}
/** A ridge line from x0 to x1 around height y: seeded hills of amplitude `amp`, `peaks` per width. */
export function ridgeLine(x0, x1, y, amp, { peaks = 2, seed = 'r', step = 8, sharp = 0.3 } = {}) {
  const sd = random(`ridge-${seed}`, 0) * 50, out = [];
  for (let x = x0; x <= x1 + step; x += step) {
    const t = (x - x0) / (x1 - x0) * peaks;
    const v = vn(t, sd) * 0.65 + vn(t * 2.3, sd + 5) * 0.25 + vn(t * 6, sd + 9) * 0.1;
    out.push([Math.min(x, x1), y - amp * Math.pow(v, 1 + sharp)]);
  }
  return out;
}

// ---------------------------------------------------------------- the block

/** A timing key over a shape's box: which part is carved first. */
function keyOf(kind, bbox, tone) {
  const [x0, y0, x1, y1] = bbox, w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  if (typeof kind === 'function') return kind;
  if (Array.isArray(kind)) { const [cx, cy, r] = kind; return (x, y) => clamp(Math.hypot(x - cx, y - cy) / (r || Math.hypot(w, h))); }
  switch (kind) {
    case 'left': return x => (x - x0) / w;
    case 'right': return x => (x1 - x) / w;
    case 'down': return (x, y) => (y - y0) / h;
    case 'up': return (x, y) => (y1 - y) / h;
    case 'lights': return (x, y) => clamp(1 - tone(x, y));
    default: return x => (x - x0) / w;
  }
}

/**
 * A carved block: operations drawn in order onto the press. Every op takes `at`, and the
 * carving ops `dur` (seconds the carving of it takes), `key` (what is carved first: 'lights',
 * 'left', 'right', 'down', 'up', [cx, cy, r] outwards from a point, or a function (x, y) → 0…1)
 * and `speed` (the tool's travel in px a second).
 */
export class Block {
  constructor(F, { seed = 'block' } = {}) { this.F = F; this.ops = []; this.seed = seed; this.n = 0; this.end = 0; }
  _seed() { return `${this.seed}-${this.n++}`; }
  _reveal(o, bbox, tone) {
    if (o.at == null) return null;
    this.end = Math.max(this.end, o.at + (o.dur ?? 1));
    return { t0: o.at, t1: o.at + (o.dur ?? 1), key: keyOf(o.key ?? 'lights', bbox, tone || (() => 0.5)), speed: (o.speed ?? 900) * this.F.u / 10.8, jit: o.jit ?? 0.08 };
  }
  /** Wood left standing over `shape`: inked black (at `at`, else from the start). */
  ink(shape, { at = -1e9 } = {}) { this.ops.push({ k: 'fill', path: shape.path, rule: shape.rule, color: '#000', at }); return this; }
  /**
   * A white line cut right round `shape` (`w` vmin wide), as a carver parts a dark shape from a
   * dark ground: put it just before the shape's own ink. Unions keep only their outer edge.
   */
  halo(shape, { w = 0.3, at = -1e9 } = {}) { this.ops.push({ k: 'halo', path: shape.path, rule: shape.rule, lw: 2 * w * this.F.u, at }); return this; }
  /** Cut away all of `shape` at once (paper or a colour shows), at `at`. */
  open(shape, { at = -1e9 } = {}) { this.ops.push({ k: 'fill', path: shape.path, rule: shape.rule, color: '#fff', at }); return this; }
  /**
   * White-line cuts inside `shape` whose width follows `tone(x, y)` (0 dark … 1 light), laid
   * along `dir(x, y)`; see gouge.hatch for sp, wmax, lo, hi, gamma, seg, gap, kind, jit.
   * Spacing and widths are in vmin (sp, wmax, seg, gap) and turned into pixels here.
   */
  hatch(shape, o = {}) {
    const u = this.F.u, reg = shape.region(o.res ?? 2), tone = o.tone || (() => 0.5);
    const cuts = hatch(reg, { ...o, sp: (o.sp ?? 1) * u, wmax: o.wmax != null ? o.wmax * u : undefined, wmin: o.wmin != null ? o.wmin * u : undefined,
      seg: o.seg ? o.seg.map(v => v * u) : undefined, gap: o.gap ? o.gap.map(v => v * u) : undefined,
      minLen: o.minLen != null ? o.minLen * u : undefined, tone, seed: o.seed ?? this._seed(), reveal: this._reveal(o, shape.bbox, tone) });
    this.ops.push({ k: 'cuts', cuts, color: o.keep ? '#000' : '#fff', clip: o.clip ? shape.path : null });
    return cuts;
  }
  /**
   * Clears `shape` with gouge scoops along `dir` (or `angle`; sp, w in vmin). Behind the scoops
   * the last islands go in a ragged sweep that follows `key` (`solid`), and the ridges a carver
   * leaves stay: thin slivers of wood in the gouge's direction, a few together, most of them near
   * the wood left standing round the cleared ground (`ridges`: how many, 0…1; `reach` vmin: how
   * far out from the edge they go). Ridges never touch the boxes in `B.avoid` (set it each frame
   * to the type's boxes).
   */
  clear(shape, o = {}) {
    const u = this.F.u, reg = shape.region(o.res ?? 2), sp = (o.sp ?? 1.4) * u;
    const dir = o.dir || dirAngle(o.angle ?? 0);
    const rv = this._reveal(o, shape.bbox);
    const cuts = scoops(reg, { sp, w: o.w ? o.w * u : null, dir, seg: o.seg ? o.seg.map(v => v * u) : null,
      gap: o.gap ? o.gap.map(v => v * u) : null, seed: o.seed ?? this._seed(), reveal: rv, jit: o.jit ?? 0.15, kind: o.kind ?? 'u' });
    this.ops.push({ k: 'cuts', cuts, color: '#fff' });
    if (o.solid !== false) {
      if (rv) this.ops.push({ k: 'sweep', path: shape.path, rule: shape.rule, key: o.key ?? 'lights', bbox: shape.bbox, t0: rv.t0, t1: rv.t1, u, seed: random(`sw-${o.seed ?? this.n}`, 0) * 50 });
      else this.ops.push({ k: 'fill', path: shape.path, rule: shape.rule, color: '#fff', at: -1e9 });
    }
    const dens = o.ridges ?? 0.3;
    if (dens > 0) {
      const r = rng(`${o.seed ?? this.seed}-ridges-${this.n}`), [x0, y0, x1, y1] = shape.bbox, reach = (o.reach ?? 6) * u;
      const n = Math.round(((x1 - x0) * (y1 - y0)) / (sp * sp * 40) * dens), list = [];
      for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) {
        const x = lerp(x0, x1, r()), y = lerp(y0, y1, r());
        if (!reg.inside(x, y)) continue;
        const d = reg.dist(x, y);
        if (d < sp * 0.7 || r() > Math.exp(-(d - sp) / reach)) continue;
        const a = dir(x, y) + (r() - 0.5) * 0.1, ca = Math.cos(a), sa = Math.sin(a), m = 1 + Math.floor(r() * 3);
        const len0 = sp * (1.6 + r() * 4.4) * (0.55 + 0.45 * Math.exp(-d / reach));
        for (let j = 0; j < m; j++) {
          const off = (j - (m - 1) / 2) * sp * (0.85 + r() * 0.3), len = len0 * (0.6 + r() * 0.5), sh = (r() - 0.5) * len * 0.5;
          const bx = x - sa * off + ca * sh, by = y + ca * off + sa * sh, w = sp * (0.06 + r() * 0.09), bowK = (r() - 0.5) * sp * 0.3, pts = [];
          for (let k = 0; k <= 8; k++) { const f = k / 8 - 0.5, bow = Math.sin(k / 8 * Math.PI) * bowK; pts.push([bx + ca * len * f - sa * bow, by + sa * len * f + ca * bow]); }
          if (!pts.every(([px, py]) => reg.inside(px, py) && reg.dist(px, py) > sp * 0.45)) continue;
          const c = mkCut(pts, w, { kind: 'k', seed: r() * 1000, chip: 0.35 });
          c.bb = [Math.min(...pts.map(q => q[0])) - w, Math.min(...pts.map(q => q[1])) - w, Math.max(...pts.map(q => q[0])) + w, Math.max(...pts.map(q => q[1])) + w];
          list.push(c);
        }
        i++;
      }
      this.ops.push({ k: 'cuts', cuts: list, color: '#000', ridge: true });
    }
    return cuts;
  }
  /**
   * A thin line cut round `shape` just outside its edge (`w` vmin wide, `gap` vmin off it), in
   * knife lengths of `seg` vmin: it parts a dark shape from a dark ground, as carvers do.
   */
  outline(shape, { w = 0.32, gap = 0.12, seg = 9, at = null, dur = 0.8, key = 'left', only = null } = {}) {
    const u = this.F.u, off = (w / 2 + gap) * u, list = [];
    for (const P of shape.polys) {
      const n = P.length, pts = [];
      for (let i = 0; i < n; i++) {
        const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        pts.push([P[i][0] + (dy / l) * off, P[i][1] - (dx / l) * off]);
      }
      pts.push(pts[0]);
      let cur = [pts[0]], acc = 0;
      for (let i = 1; i < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cur.push(pts[i]);
        if (acc > seg * u || i === pts.length - 1) {
          if (cur.length > 1 && (!only || only(cur[Math.floor(cur.length / 2)]))) list.push({ pts: cur, w, kind: 'k', smooth: false });
          cur = [pts[i]]; acc = 0;
        }
      }
    }
    return this.lines(list, { at, dur, key });
  }
  /** Single cuts: `list` of {pts, w (vmin), kind, at, dur}; white unless `keep` (black wood left standing). */
  lines(list, { keep = false, at = null, dur = 1, key = 'left', speed = 700 } = {}) {
    const u = this.F.u, r = rng(this._seed()), cuts = [];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const L of list) for (const [x, y] of L.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const kf = keyOf(key, [x0, y0, x1, y1]);
    for (const L of list) {
      const pts = L.smooth === false ? dense(L.pts) : spline(L.pts, 3);
      const w = Array.isArray(L.w) ? L.w.map(v => v * u) : (L.w ?? 0.5) * u;
      const c = mkCut(pts, Array.isArray(w) ? resampleW(w, pts.length) : w, { kind: L.kind ?? 'v', seed: r() * 1000, chip: L.chip ?? 0.12 });
      const t = L.at ?? at;
      if (t != null) {
        let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        c.t0 = t + (L.at == null ? kf(pts[0][0], pts[0][1]) * dur : 0);
        c.dur = L.dur ?? Math.max(0.05, len / (speed * u / 10.8));
        this.end = Math.max(this.end, c.t0 + c.dur);
      }
      cuts.push(c);
    }
    this.ops.push({ k: 'cuts', cuts, color: keep ? '#000' : '#fff' });
    return cuts;
  }
  /** Stabs: short digs at points [[x, y, size (vmin), angle]], white unless `keep`. */
  stabs(pts, { keep = false, at = null, dur = 1, key = 'left' } = {}) {
    const u = this.F.u;
    return this.lines(pts.map(([x, y, s = 0.5, a = 0]) => ({ pts: [[x - Math.cos(a) * s * u, y - Math.sin(a) * s * u], [x + Math.cos(a) * s * u, y + Math.sin(a) * s * u]], w: s * 0.7, kind: 'stab', smooth: false })), { keep, at, dur, key });
  }
  /** A colour block: `shape` on plate `i` (0 or 1), printed from `at` (fading in over `dur`). */
  plate(i, shape, { at = -1e9, dur = 0.5, alpha = 1 } = {}) { this.ops.push({ k: 'plate', i, path: shape.path, rule: shape.rule, at, dur, alpha }); return this; }
  /** Keeps what follows inside `shape` (on the mask and the colour blocks) until `unclip()`. */
  clip(shape) { this.ops.push({ k: 'clip', path: shape.path, rule: shape.rule }); return this; }
  unclip() { this.ops.push({ k: 'unclip' }); return this; }
  /** Anything else drawn in order: fn(g (mask), t, P). */
  draw(fn) { this.ops.push({ k: 'fn', fn }); return this; }

  /** Draws the block as it is at time `t` onto press P (after P.begin). Returns the live tips. */
  print(P, t, { tips = null } = {}) {
    const g = P.mask;
    // nothing prints beyond the plank's edge
    if (this.edge) for (const c of [g, ...P.plates]) { c.save(); c.clip(this.edge.path); }
    for (const op of this.ops) {
      if (op.k === 'fill') {
        if (t < op.at) continue;
        g.fillStyle = op.color;
        g.fill(op.path, op.rule);
      } else if (op.k === 'halo') {
        if (t < op.at) continue;
        g.lineWidth = op.lw; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(op.path);
      } else if (op.k === 'cuts') {
        const list = op.ridge && this.avoid ? op.cuts.filter(c => !this.avoid.some(([bx, by, bw, bh]) => c.bb[0] < bx + bw && c.bb[2] > bx && c.bb[1] < by + bh && c.bb[3] > by)) : op.cuts;
        drawCuts(g, list, { t, color: op.color, tips });
      } else if (op.k === 'sweep') {
        sweep(g, op, t);
      } else if (op.k === 'plate') {
        const a = op.alpha * ramp(t, op.at, op.dur, E.out);
        if (a <= 0) continue;
        const pg = P.plates[op.i];
        pg.globalAlpha = a; pg.fillStyle = '#fff'; pg.fill(op.path, op.rule); pg.globalAlpha = 1;
      } else if (op.k === 'clip') {
        for (const c of [g, ...P.plates]) { c.save(); c.clip(op.path, op.rule); }
      } else if (op.k === 'unclip') {
        for (const c of [g, ...P.plates]) c.restore();
      } else if (op.k === 'fn') op.fn(g, t, P);
    }
    if (this.edge) for (const c of [g, ...P.plates]) c.restore();
    return tips;
  }
}

/**
 * The last islands of a cleared shape go behind the scoops: a fill of the shape clipped to a
 * ragged front that follows the clearing's key ('left', 'right', 'up', 'down' or [cx, cy, r];
 * any other key clears the islands at the end).
 */
function sweep(g, op, t) {
  const D = Math.max(0.05, op.t1 - op.t0), p = (t - op.t0 - 0.3) / D - 0.06;
  if (p <= 0) return;
  const [x0, y0, x1, y1] = op.bbox, u = op.u, w = x1 - x0, h = y1 - y0, k = op.key, amp = 2.6 * u;
  g.save();
  if (p < 1.15) {
    g.beginPath();
    if (Array.isArray(k)) {
      const [cx, cy, r0] = k, R = p * (r0 || Math.hypot(w, h));
      for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, rr = Math.max(0, R + (vn(i * 0.37, op.seed) - 0.5) * 2 * amp); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    } else if (k === 'left' || k === 'right' || k === 'up' || k === 'down') {
      const horiz = k === 'left' || k === 'right', L = horiz ? h : w, n = Math.ceil(L / (1.2 * u)) + 1;
      const pos = f => (horiz ? (k === 'left' ? x0 + p * w : x1 - p * w) : (k === 'down' ? y0 + p * h : y1 - p * h)) + (vn(f * L / (3.5 * u), op.seed) - 0.5) * 2 * amp;
      if (horiz) { const far = k === 'left' ? x0 - 20 : x1 + 20; g.moveTo(far, y0 - 20); for (let i = 0; i <= n; i++) g.lineTo(pos(i / n), lerp(y0 - 20, y1 + 20, i / n)); g.lineTo(far, y1 + 20); }
      else { const far = k === 'down' ? y0 - 20 : y1 + 20; g.moveTo(x0 - 20, far); for (let i = 0; i <= n; i++) g.lineTo(lerp(x0 - 20, x1 + 20, i / n), pos(i / n)); g.lineTo(x1 + 20, far); }
    } else if (p < 1) { g.restore(); return; }
    else g.rect(x0 - 20, y0 - 20, w + 40, h + 40);
    g.closePath(); g.clip();
  }
  g.fillStyle = '#fff'; g.fill(op.path, op.rule);
  g.restore();
}

/** A short straight cut given by its ends gets points along it (the tool's profile needs them). */
const dense = pts => {
  if (pts.length > 4) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; for (let k = 1; k <= 8; k++) out.push([lerp(a[0], b[0], k / 8), lerp(a[1], b[1], k / 8)]); }
  return out;
};

function resampleW(w, n) { const out = []; for (let i = 0; i < n; i++) { const f = (i / Math.max(1, n - 1)) * (w.length - 1), j = Math.floor(f), e = f - j; out.push(lerp(w[j], w[Math.min(w.length - 1, j + 1)], e)); } return out; }

// ---------------------------------------------------------------- the plank's border

/**
 * The block's plank inked over its box `blk` [x, y, w, h], its edges a little uneven; with
 * `rule` a thin line cut `inset` vmin inside the edge, leaving a black border like a frame.
 */
export function plank(B, blk, { seed = 'plank', rule = 0.7, inset = 1.1 } = {}) {
  const [x, y, w, h] = blk, u = B.F.u, a = 0.18 * u;
  const pts = [...wobbly([x, y], [x + w, y], { amp: a, seed: `${seed}t` }), ...wobbly([x + w, y], [x + w, y + h], { amp: a, seed: `${seed}r` }),
    ...wobbly([x + w, y + h], [x, y + h], { amp: a, seed: `${seed}b` }), ...wobbly([x, y + h], [x, y], { amp: a, seed: `${seed}l` })];
  B.edge = new Shape([pts]);
  B.ink(B.edge);
  return B;
}

/** A thin cut line just inside the block's edge, leaving a narrow black frame. */
export function borderRule(B, blk, { inset = 1.1, w = 0.32, seed = 'rule', at = null, dur = 0.6 } = {}) {
  const [x, y, ww, h] = blk, u = B.F.u, i = inset * u, a = 0.1 * u;
  const side = (p, q, s) => ({ pts: wobbly(p, q, { amp: a, seed: `${seed}${s}`, step: 20 }), w, kind: 'k', smooth: false });
  return B.lines([side([x + i, y + i], [x + ww - i, y + i], 't'), side([x + ww - i, y + i], [x + ww - i, y + h - i], 'r'),
    side([x + ww - i, y + h - i], [x + i, y + h - i], 'b'), side([x + i, y + h - i], [x + i, y + i], 'l')], { at, dur, key: 'left' });
}

// ---------------------------------------------------------------- type

/** The face printed type is set in: the film's font when one is chosen, else Vollkorn. */
export const FACE = () => fontFamily("'Vollkorn', Georgia, serif");

/** Text with *emphasis* → runs [[text, emphasised], …]. */
export function runs(str) {
  const out = [];
  String(str).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const em = p.startsWith('*') && p.endsWith('*') && p.length > 2; out.push([em ? p.slice(1, -1) : p, em]); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');

const MEASURE = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, font) => `${weight} ${size}px ${font}`;
export function measure(str, size, weight = 900, font = FACE()) { MEASURE.font = fontOf(size, weight, font); return MEASURE.measureText(plain(str)).width; }

/** The face's ascent and descent (share of the size) as the browser lays out a line. */
export function metrics(weight = 900, font = FACE()) {
  MEASURE.font = fontOf(100, weight, font);
  const m = MEASURE.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, cap: MEASURE.measureText('H').actualBoundingBoxAscent / 100 };
}

/** Greedy line breaking by measured width; keeps *emphasis* marks paired per line. */
export function wrap(str, size, maxW, weight = 900, font = FACE()) {
  const words = String(str).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const test = cur ? `${cur} ${w}` : w; if (cur && measure(test, size, weight, font) > maxW) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur);
  let open = false;
  return lines.map(l => {
    let s = open ? `*${l}` : l;
    if ((s.match(/\*/g) || []).length % 2) { s += '*'; open = true; } else open = false;
    return s.replace(/\*\*/g, '');
  });
}

/**
 * Type fitted to a box: wraps `text` to at most `lines` lines of width `w` at the largest size
 * from `max` down to `min` (px), balances the lines, and lays them out. x is the left edge (the
 * centre for align 'center', the right edge for 'right'), `top` the cap top of the first line.
 * Returns {lines, size, pitch, weight, align, x, top, base (first baseline), box [x, y, w, h]
 * (cap top to the last baseline), rows [{y, x, runs: [[text, em, x, w]]}]}.
 */
export function setType({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.08, weight = 900, font = FACE(), balance = true }) {
  let size = max, lines;
  for (;;) {
    lines = wrap(text, size, w, weight, font);
    if ((lines.length <= most && Math.max(...lines.map(l => measure(l, size, weight, font))) <= w) || size <= min) break;
    size *= 0.96;
  }
  size = Math.round(size);
  if (balance && lines.length > 1) {
    let lo = w * 0.4, hi = w;
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(text, size, mid, weight, font).length <= lines.length) hi = mid; else lo = mid; }
    lines = wrap(text, size, hi + 1, weight, font);
  }
  const mt = metrics(weight, font), pitch = Math.round(size * leading);
  const base = top + size * mt.cap;
  MEASURE.font = fontOf(size, weight, font);
  const widths = lines.map(l => MEASURE.measureText(plain(l)).width), tw = Math.max(...widths);
  const rows = lines.map((l, i) => {
    let lx = align === 'center' ? x - widths[i] / 2 : align === 'right' ? x - widths[i] : x;
    const rr = runs(l).map(([s, em]) => { const ww = MEASURE.measureText(s).width; const r = [s, em, lx, ww]; lx += ww; return r; });
    return { y: base + i * pitch, x: rr.length ? rr[0][2] : x, w: widths[i], runs: rr };
  });
  const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text, lines, size, pitch, weight, font, align, x, top, base, mt, rows, box: [left, top, tw, (lines.length - 1) * pitch + size * mt.cap] };
}

/**
 * Prints type T (from setType) at time t: 'ink' black letters standing on cut-away ground, or
 * 'cut' white letters cut into the black. Emphasised words are cut in the key block and printed
 * from colour block `em` (0 or 1, or null to print them like the rest) from `emAt`; before that
 * they print like the rest. `halo` leaves a margin of wood (or of cleared ground) round the letters. Each line is carved
 * from the left from `at`, `stagger` apart, each over `dur`. `g` is the mask, `P` the press.
 */
export function printType(P, T, t, { mode = 'ink', em = 0, at = 0, dur = 0.6, stagger = 0.18, alpha = 1, plateGrow = 0, halo = 0, emAt = -1e9 } = {}) {
  if (t < at || alpha <= 0) return;
  const g = P.mask, font = fontOf(T.size, T.weight, T.font);
  T.rows.forEach((row, i) => {
    const k = ramp(t, at + i * stagger, dur, E.out);
    if (k <= 0) return;
    const pad = T.size * 0.3, clipW = (row.w + pad * 2) * k;
    const layers = [[g, -1], [P.plates[0], 0], [P.plates[1], 1]];
    for (const [target, pi] of layers) {
      target.save();
      target.beginPath(); target.rect(row.x - pad, row.y - T.size * 1.2, clipW, T.size * 1.7); target.clip();
      target.font = font; target.textBaseline = 'alphabetic';
      // first the margin of wood left round every letter (`halo` px), then the letters
      if (pi < 0 && halo > 0) {
        g.lineJoin = 'round'; g.lineWidth = halo * 2; g.strokeStyle = mode === 'cut' ? '#000' : '#fff';
        for (const [s, , x] of row.runs) g.strokeText(s, x, row.y);
      }
      for (const [s, isEm, x] of row.runs) {
        const marked = isEm && em != null && t >= emAt;
        if (pi < 0) {
          g.fillStyle = marked || mode === 'cut' ? '#fff' : '#000';
          g.fillText(s, x, row.y);
        } else if (marked && em === pi) {
          target.globalAlpha = alpha * ramp(t, emAt, 0.35, E.out); target.fillStyle = '#fff'; target.fillText(s, x, row.y);
          if (plateGrow > 0) { target.lineWidth = plateGrow; target.strokeStyle = '#fff'; target.lineJoin = 'round'; target.strokeText(s, x, row.y); }
          target.globalAlpha = 1;
        } else if (marked || mode === 'cut') {
          // the other block is cut away under letters that print white or in this colour
          target.globalCompositeOperation = 'destination-out'; target.fillStyle = '#000';
          target.lineWidth = T.size * 0.06; target.strokeStyle = '#000'; target.lineJoin = 'round';
          target.fillText(s, x, row.y); target.strokeText(s, x, row.y);
          target.globalCompositeOperation = 'source-over';
        }
      }
      target.restore();
    }
  });
}

/** The type's ink as a shape for carving around: the ground to clear behind it (its box, padded). */
export const typeBox = (T, pad = [1.2, 1.2], u = 10.8) => { const [x, y, w, h] = T.box; return [x - pad[0] * u, y - pad[1] * u, w + 2 * pad[0] * u, h + T.size * T.mt.desc * 0.9 + 2 * pad[1] * u]; };

/**
 * A transparent HTML stand-in for printed type, at the same place and size under camera `cam`,
 * so Studio can find and edit it (`data-prop` on el).
 */
export function ghost(el, T, cam = [0, 0, 1]) {
  if (!el) return;
  const z = cam[2], size = T.size * z, pitch = T.pitch * z;
  const [sx, sy] = toScreen(cam, T.x, T.base);
  const lead = (pitch - (T.mt.asc + T.mt.desc) * size) / 2 + T.mt.asc * size;
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${pitch}px`;
  el.style.fontWeight = T.weight;
  el.style.left = `${Math.round(sx)}px`;
  el.style.top = `${Math.round(sy - lead)}px`;
  el.style.textAlign = T.align;
  el.style.transform = T.align === 'center' ? 'translateX(-50%)' : T.align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = T.lines.map(plain).join('\n');
}

/** The screen box of type T under camera `cam` (for actors). */
export function typeActor(T, cam = [0, 0, 1]) {
  const [x, y, w, h] = T.box, [sx, sy] = toScreen(cam, x, y);
  return { x: Math.round(sx), y: Math.round(sy), w: Math.round(w * cam[2]), h: Math.round(h * cam[2]) };
}

// ---------------------------------------------------------------- the impression

/**
 * Prints the frame: the block (and whatever `extra(g, t)` adds) through press P under camera
 * `cam`, with the exit roller from `out` (the block is inked over again, left to right). The
 * live tool tips go onto `tips` when it is given; `opts` go to P.render.
 */
export function pull(P, B, time, { cam = [0, 0, 1], extra = null, out = 0, inks = {}, reg = null, opts = {}, tips = null } = {}) {
  P.begin(cam);
  B.print(P, time, { tips });
  if (extra) extra(P.mask, time, P);
  const W = P.W, rw = 0.22 * W;
  const k = out > 0 ? ramp(time, out - 0.75, 0.75, E.inOut) : 0;
  const roll = k > 0 ? [lerp(-rw * 0.2, W + rw * 1.4, k), rw] : [0, 0];
  const [bx, by, bw, bh] = B.F.blk, rollBox = [bx * cam[2] + cam[0], by * cam[2] + cam[1], (bx + bw) * cam[2] + cam[0], (by + bh) * cam[2] + cam[1]];
  return P.render({ cam, imp: impression(time), inks: { paper: INK.paper, ink: INK.ink, c1: INK.red, c2: INK.ochre, wood: INK.wood, ...inks }, reg: reg || [[0.42 * P.u, -0.3 * P.u], [-0.34 * P.u, 0.38 * P.u]], roll, rollBox, ...opts });
}

// ---------------------------------------------------------------- small helpers

/**
 * Caches fn's last result by the JSON of its arguments after the first `skip` (type set from
 * props, built again when they change; the skipped ones, such as the scene's layout, stay put).
 */
export function memo(fn, skip = 0) {
  let key = null, value = null;
  return (...args) => { const k = JSON.stringify(args.slice(skip)); if (k !== key) { key = k; value = fn(...args); } return value; };
}

/** Type boxes padded by `pad` vmin, for `B.avoid` (no ridge of the clearing touches them). */
export const avoidOf = (list, u, pad = 1.4) => list.filter(Boolean).map(T => { const [x, y, w, h] = T.box; return [x - pad * u, y - pad * u, w + 2 * pad * u, h + T.size * T.mt.desc + 2 * pad * u]; });

/** A number as the film's language writes it (German by default: 1.000,5). */
export const fmt = (v, decimals = 0, locale = document.documentElement.lang || 'de') =>
  Number(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/**
 * A folk-print border: the plank's edge left standing as a black band `band` vmin wide inside
 * the block's edge, with a row of small triangular nicks cut along its middle (a zigzag of light),
 * and the ground inside it cleared with the gouge (scoops along `angle`, from `at` over `dur`).
 * Returns the inner box [x, y, w, h] and the cleared shape.
 */
export function border(B, blk, { band = 3.2, nick = 0.9, at = 0, dur = 1.2, angle = 0, key = 'left', ridges = 0.28, sp = 1.5, seed = 'border' } = {}) {
  const u = B.F.u, [x, y, w, h] = blk, b = band * u;
  const inner = [x + b, y + b, w - 2 * b, h - 2 * b];
  const ground = rect(...inner);
  B.clear(ground, { sp, at, dur, angle, key, ridges, seed: `${seed}-g` });
  // the nicks: little triangles pointing in, all round the band
  const list = [], m = b * 0.5, step = nick * u * 2.1;
  const side = (x0, y0, x1, y1, nx, ny) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / step), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * (L / n), px = x0 + dx * c, py = y0 + dy * c;
      list.push({ pts: [[px - dx * nick * u * 0.45 - nx * nick * u * 0.3, py - dy * nick * u * 0.45 - ny * nick * u * 0.3], [px + nx * nick * u * 0.35, py + ny * nick * u * 0.35]], w: nick * 0.55, kind: 'stab', smooth: false });
    }
  };
  side(x + m, y + m, x + w - m, y + m, 0, 1); side(x + w - m, y + m, x + w - m, y + h - m, -1, 0);
  side(x + w - m, y + h - m, x + m, y + h - m, 0, -1); side(x + m, y + h - m, x + m, y + m, 1, 0);
  B.lines(list, { at: at + 0.1, dur: dur * 0.8, key });
  return { inner, ground };
}
