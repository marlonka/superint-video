/**
 * pointillism medium, the dots: fields of points of light sampled from shapes and type, each
 * dot one pure colour picked from a mix (the eye does the mixing), living in time.
 *
 * A Swarm is a list of layers, far to near. A layer is a field of dots: where they sit (sampled
 * from a shape drawn into a mask, on a jittered hexagonal grid, so the spacing is even but never
 * mechanical), their colour mix, size, brightness and depth (sharp beads in the focus plane,
 * soft discs out of focus in front of it), and their life: each dot breathes a little, shimmers
 * on the twelve-a-second beat and wanders round its place. Layers gather (the dots fly in from
 * a swirl, from below, from a point, as fireflies with short trails, and settle into the
 * picture in an order: left to right, out from a point, at random) and scatter (they lift off
 * and drift away, flaring once as they go). Type is set the same way: the letters are filled
 * with dots, the marked word from a warm mix.
 *
 * Coordinates are frame pixels at rest; the camera (zoom about a point, a pan, parallax by
 * depth) moves the picture. Everything is a pure function of the layout and the time.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { lin } from './lights.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const E = {
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in: t => t * t,
  outBack: t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.6, easing = E.inOut) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** A seeded generator (mulberry32) from any key: the same key gives the same numbers. */
export function rng(key) {
  let s = Math.floor(random(`dots-${key}`, 0) * 4294967296) | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// a hash of two integers to 0…1 (the shimmer: one value per dot per twelfth of a second)
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Catmull-Rom through control points → a dense polyline, a point every ~`step` px. */
export function spline(cp, step = 4, closed = false) {
  if (cp.length < 3) return cp.map(q => q.slice());
  const P = closed ? [cp[cp.length - 1], ...cp, cp[0], cp[1]] : [cp[0], ...cp, cp[cp.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const k = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, e) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push((closed ? P[P.length - 2] : cp[cp.length - 1]).slice());
  return out;
}
/** Traces a polyline [[x, y], …] as a path on g (closed with `close`). */
export function trace(g, pts, close = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}

// ---------------------------------------------------------------- colours

/**
 * The dots' colours: pure, bright hues, as a painter of light would set them side by side.
 * A mix is a list of [hue, weight]; every dot takes one hue of it.
 */
export const HUE = {
  white: '#fff8ec', cream: '#ffefcf', lemon: '#ffe45a', gold: '#ffb43a', orange: '#ff8a2c', vermilion: '#ff4f36',
  rose: '#ff6fa6', magenta: '#e64fd2', violet: '#8c5cff', ultramarine: '#3f5cff', cobalt: '#2f8cff',
  sky: '#7cc4ff', cyan: '#36dbe8', teal: '#1fc2b4', emerald: '#35d27a', leaf: '#a2e24e',
};
export const MIX = {
  night: [['ultramarine', 4], ['violet', 2.5], ['cobalt', 2], ['teal', 0.8]],
  dusk: [['rose', 3], ['violet', 2.5], ['orange', 1.2], ['ultramarine', 1], ['gold', 0.6]],
  moon: [['cream', 5], ['lemon', 2.5], ['white', 2], ['rose', 0.8], ['sky', 0.8]],
  lamp: [['gold', 4], ['orange', 2.5], ['lemon', 2], ['vermilion', 0.8], ['cream', 0.8]],
  water: [['ultramarine', 3], ['cobalt', 3], ['teal', 1.6], ['violet', 1.2]],
  leaf: [['emerald', 3], ['teal', 2.5], ['ultramarine', 1.6], ['leaf', 1], ['violet', 0.6]],
  hill: [['violet', 3], ['ultramarine', 3], ['magenta', 0.7], ['teal', 0.8], ['rose', 0.5]],
  type: [['cream', 6], ['white', 2], ['lemon', 1], ['rose', 0.7], ['sky', 0.9]],
  em: [['gold', 4], ['orange', 3], ['vermilion', 1.4], ['rose', 1.2], ['lemon', 1]],
  spark: [['cream', 3], ['lemon', 2], ['gold', 1]],
  cool: [['sky', 3], ['cyan', 2], ['cobalt', 2], ['violet', 1], ['white', 1]],
  warm: [['gold', 3], ['orange', 2], ['rose', 2], ['vermilion', 1], ['lemon', 1]],
};
const resolveMix = mix => {
  const list = (typeof mix === 'string' ? MIX[mix] : mix).map(([h, w]) => [lin(HUE[h] || h), w]);
  const sum = list.reduce((s, [, w]) => s + w, 0);
  return { list, sum };
};
/** One hue of a mix for a random number r (0…1): linear [r, g, b]. */
export function pick(mix, r) {
  const M = mix.list ? mix : resolveMix(mix);
  let x = r * M.sum;
  for (const [c, w] of M.list) { x -= w; if (x <= 0) return c; }
  return M.list[M.list.length - 1][0];
}
/** A mix as a function of place: blends two mixes by weight w (0 = a, 1 = b). */
export const blend = (a, b, w) => {
  const A = MIX[a] || a, B = MIX[b] || b;
  return [...A.map(([h, x]) => [h, x * (1 - w) / A.reduce((s, q) => s + q[1], 0)]), ...B.map(([h, x]) => [h, x * w / B.reduce((s, q) => s + q[1], 0)])];
};

// ---------------------------------------------------------------- sampling

/**
 * Dots inside a shape: `draw(g)` paints the shape white (or grey for a thinner crowd) in frame
 * pixels on a mask covering `box` [x0, y0, x1, y1]; dots sit on a jittered hexagonal grid of
 * pitch `sp` px. With `soft` a dot is kept with the probability of the mask's value (a gradient
 * thins the crowd out), else where it is over `min`. The mask's green channel is passed on as
 * a second value (`e`: the marked word, say). Returns a Float32Array of [x, y, v, e, …].
 */
export function sample(box, draw, { sp, jit = 0.36, seed = 's', soft = false, min = 0.5, rows = false } = {}) {
  const [x0, y0, x1, y1] = box.map(Math.round);
  const sc = clamp(3.2 / sp, 0.12, 1);
  const w = Math.max(1, Math.ceil((x1 - x0) * sc)), h = Math.max(1, Math.ceil((y1 - y0) * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.save(); g.scale(sc, sc); g.translate(-x0, -y0); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; draw(g); g.restore();
  const img = g.getImageData(0, 0, w, h).data;
  const R = rng(seed), out = [];
  const dy = sp * 0.866;
  for (let j = 0, y = y0 + dy / 2; y < y1; j++, y += dy) {
    for (let x = x0 + (j % 2 ? sp : sp / 2); x < x1; x += sp) {
      const px = x + (R() - 0.5) * 2 * jit * sp, py = y + (R() - 0.5) * 2 * jit * sp * (rows ? 0.25 : 1);
      const r = R();
      const ix = Math.floor((px - x0) * sc), iy = Math.floor((py - y0) * sc);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      const o = (iy * w + ix) * 4, v = img[o] / 255;
      if (soft ? r < v : v > min) out.push(px, py, v, img[o + 1] / 255);
    }
  }
  return Float32Array.from(out);
}

/** Dots along a polyline, `sp` px apart, jittered across it by `jit` px. */
export function along(pts, { sp, jit = 0, seed = 'al', v = 1 } = {}) {
  const R = rng(seed), out = [];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay);
    if (L === 0) continue;
    const nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let s = carry; s < L; s += sp) {
      const k = s / L, j = (R() - 0.5) * 2 * jit;
      out.push(ax + (bx - ax) * k + nx * j, ay + (by - ay) * k + ny * j, v, 0);
    }
    carry = (carry - L) % sp; if (carry < 0) carry += sp;
  }
  return Float32Array.from(out);
}

// ---------------------------------------------------------------- the camera

/**
 * The camera: zoom `z` about the frame point `f` [x, y], then a pan [px, py] in px. Layers in
 * front (depth > 0) move more, layers behind (depth < 0) less, by `par`.
 */
export const camera = (z = 1, f = [0, 0], pan = [0, 0], par = 0.5) => ({ z, f, pan, par });
/** Where a point at `depth` lands under camera c, and its scale there. */
export function toScreen(c, x, y, depth = 0) {
  const k = 1 + depth * c.par;
  const z = 1 + (c.z - 1) * k;
  return [(x - c.f[0]) * z + c.f[0] + c.pan[0] * k, (y - c.f[1]) * z + c.f[1] + c.pan[1] * k, z];
}

// ---------------------------------------------------------------- the swarm

const DEF = {
  mix: 'night', emMix: 'em', r: 0.3, rv: 0, k: 1, kv: 0, soft: 0, blur: 0, halo: 0.35, depth: 0,
  wander: 0.12, wanderRate: 1, breathe: 0.12, shimmer: 0.16,
  at: null, dur: 1, fly: 0.9, from: 'swirl', spread: 22, curl: 1.1, order: 'random', trail: 2,
  out: 0, outDur: 1.2, outOrder: 'random', lift: 26, hush: false, spark: 'spark', em: false,
};

export class Swarm {
  /** L is the night (lights.js); `seed` makes the swarm's dots its own. */
  constructor(L, { seed = 'swarm' } = {}) {
    this.L = L; this.u = L.u; this.seed = seed; this.layers = []; this.hush = []; this.hushK = 0.22; this.hushFall = 4; this.hushAmt = 1;
  }

  /**
   * A layer of dots at `pts` (from sample/along, or [x, y, …] pairs) with options (see DEF):
   * mix/emMix (colour mixes, or functions (x, y, v, e) → mix), r (radius, vmin; a number or
   * [min, max]), rv (radius follows the mask's value), k (energy), kv (energy follows the value),
   * soft/blur/halo (focus), depth (parallax), wander/breathe/shimmer (life), at/dur/fly/from/
   * spread/curl/order/trail (gathering; at null = there from the start), out/outDur/outOrder/
   * lift (scattering, done by `out`; 0 = stays), hush (dimmed where type sits).
   */
  add(pts, opts = {}) {
    const o = { ...DEF, ...opts };
    const u = this.u, flat = pts instanceof Float32Array || typeof pts[0] === 'number';
    const src = flat ? pts : Float32Array.from(pts.flat());
    const stride = flat && pts instanceof Float32Array ? 4 : 2;
    const n = Math.floor(src.length / stride);
    const id = this.layers.length;
    const R = rng(`${this.seed}-${opts.seed ?? id}`);
    const A = () => new Float32Array(n);
    const D = { n, o, hx: A(), hy: A(), v: A(), e: A(), cr: A(), cg: A(), cb: A(), rad: A(), k: A(), p1: A(), p2: A(), p3: A(), w1: A(), w2: A(), dl: A(), ox: A(), oy: A(), sx: A(), sy: A(), sd: A(), curl: A(), id };
    const mixes = new Map();
    const mixOf = m => { let M = mixes.get(m); if (!M) { M = resolveMix(m); mixes.set(m, M); } return M; };
    let cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { cx += src[i * stride]; cy += src[i * stride + 1]; }
    cx /= Math.max(1, n); cy /= Math.max(1, n);
    const [r0, r1] = Array.isArray(o.r) ? o.r : [o.r, o.r];
    const ords = A();
    const lettering = o.mix === 'type' && pts.sp > 0;
    for (let i = 0; i < n; i++) {
      const x = src[i * stride], y = src[i * stride + 1];
      const v = stride === 4 ? src[i * stride + 2] : 1, e = stride === 4 ? src[i * stride + 3] : 0;
      D.hx[i] = x; D.hy[i] = y; D.v[i] = v; D.e[i] = e;
      const em = o.em && e > 0.5;
      let m = em ? o.emMix : o.mix;
      if (typeof m === 'function') m = m(x, y, v, e, R);
      const c = pick(mixOf(m), R());
      D.cr[i] = c[0]; D.cg[i] = c[1]; D.cb[i] = c[2];
      D.rad[i] = lerp(r0, r1, R()) * u * (1 - o.rv + o.rv * v);
      // Keep neighbouring type dots in contact at thumbnail scale, while
      // leaving each bead of colour distinct in close-up.
      if (lettering) D.rad[i] = Math.max(D.rad[i], pts.sp * (0.36 + v * 0.052));
      D.k[i] = o.k * (1 - o.kv + o.kv * v) * (0.75 + 0.5 * R());
      D.p1[i] = R() * 6.2832; D.p2[i] = R() * 6.2832; D.p3[i] = R() * 6.2832;
      D.w1[i] = (0.45 + 0.8 * R()) * o.wanderRate; D.w2[i] = (0.45 + 0.8 * R()) * o.wanderRate;
      // where it flies in from
      const s = o.spread * u * (0.45 + 0.75 * R()), a = R() * 6.2832;
      let ox, oy;
      if (Array.isArray(o.from)) { const q = Math.sqrt(R()) * o.spread * u * 0.25; ox = o.from[0] - x + Math.cos(a) * q; oy = o.from[1] - y + Math.sin(a) * q; }
      else if (o.from === 'rise') { ox = (R() - 0.5) * s * 0.8; oy = s * (0.8 + 0.6 * R()); }
      else if (o.from === 'fall') { ox = (R() - 0.5) * s * 0.8; oy = -s * (0.8 + 0.6 * R()); }
      else if (o.from === 'left') { ox = -s * (1 + R()); oy = (R() - 0.5) * s * 0.7; }
      else if (o.from === 'right') { ox = s * (1 + R()); oy = (R() - 0.5) * s * 0.7; }
      else if (o.from === 'here') { ox = 0; oy = 0; }
      else { ox = Math.cos(a) * s; oy = Math.sin(a) * s; }
      D.ox[i] = ox; D.oy[i] = oy;
      D.curl[i] = o.curl * (0.7 + 0.6 * R()) * (o.from === 'here' ? 0 : 1);
      // where it goes when the swarm scatters: up and away, fanning out from the layer's middle
      const lift = o.lift * u * (0.6 + 0.8 * R());
      D.sx[i] = (R() - 0.5) * lift * 1.1 + (x - cx) * 0.35;
      D.sy[i] = -lift * (0.55 + 0.6 * R()) + (y - cy) * 0.15;
      ords[i] = R();
    }
    const order = (ord, i) => {
      if (ord === 'random') return ords[i];
      if (ord === 'seq') return i / Math.max(1, n - 1);
      if (ord === 'x') return (D.hx[i] - this.minX(D)) / this.span(D, 'x');
      if (ord === '-x') return 1 - (D.hx[i] - this.minX(D)) / this.span(D, 'x');
      if (ord === 'y') return (D.hy[i] - this.minY(D)) / this.span(D, 'y');
      if (ord === '-y') return 1 - (D.hy[i] - this.minY(D)) / this.span(D, 'y');
      if (Array.isArray(ord)) return Math.hypot(D.hx[i] - ord[0], D.hy[i] - ord[1]) / this.reach(D, ord);
      if (typeof ord === 'function') return ord(D.hx[i], D.hy[i], D.v[i], D.e[i], ords[i]);
      return ords[i];
    };
    for (let i = 0; i < n; i++) {
      // a little randomness in any order, so a front is never a ruled line
      D.dl[i] = (o.order === 'seq' ? order('seq', i) : clamp(order(o.order, i) * 0.85 + ords[(i * 7 + 3) % n] * 0.15)) * o.dur;
      D.sd[i] = clamp(order(o.outOrder, i) * 0.8 + ords[(i * 5 + 1) % n] * 0.2);
    }
    D.spark = mixOf(o.spark);
    this.layers.push(D);
    return D;
  }
  /**
   * A named layer that is rebuilt when its points change (type set from props): the same name
   * keeps its place in the drawing order. Returns the layer.
   */
  put(name, pts, opts = {}) {
    this.named ??= new Map();
    const old = this.named.get(name);
    if (old && old.src === pts) return old;
    const D = this.add(pts, { seed: name, ...opts });
    D.src = pts;
    if (old) { const i = this.layers.indexOf(old); this.layers.pop(); this.layers[i] = D; D.id = old.id; }
    this.named.set(name, D);
    return D;
  }

  /** Sets every layer's exit: the dots scatter so that all are gone by `out` (0 = they stay). */
  leave(out) { for (const D of this.layers) if (!D.o.ownOut) D.o.out = out; }

  minX(D) { return D._mx ??= D.hx.reduce((a, b) => Math.min(a, b), Infinity); }
  minY(D) { return D._my ??= D.hy.reduce((a, b) => Math.min(a, b), Infinity); }
  span(D, ax) {
    const key = `_s${ax}`;
    if (D[key] == null) { const arr = ax === 'x' ? D.hx : D.hy; let lo = Infinity, hi = -Infinity; for (const v of arr) { lo = Math.min(lo, v); hi = Math.max(hi, v); } D[key] = Math.max(1, hi - lo); }
    return D[key];
  }
  reach(D, [x, y]) {
    const key = `_r${x},${y}`;
    if (D[key] == null) { let m = 1; for (let i = 0; i < D.n; i++) m = Math.max(m, Math.hypot(D.hx[i] - x, D.hy[i] - y)); D[key] = m; }
    return D[key];
  }

  /**
   * Fireflies: `n` free dots drifting through `box` [x0, y0, x1, y1] on slow loops, each
   * glowing up in its own rhythm. Options as for add (mix, r, k, depth, blur, at, out).
   */
  flies(n, box, opts = {}) {
    const R = rng(`${this.seed}-flies-${opts.seed ?? this.layers.length}`);
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([lerp(box[0], box[2], R()), lerp(box[1], box[3], R())]);
    const D = this.add(pts, { mix: 'spark', r: [0.22, 0.42], k: 2.4, halo: 0.9, wander: 0, breathe: 0, shimmer: 0, from: 'here', trail: 0, ...opts });
    D.fly = { box, rate: opts.rate ?? 1, range: (opts.range ?? 7) * this.u, blink: opts.blink ?? 0.85 };
    return D;
  }

  /**
   * Dims the layers marked `hush` round these boxes [x, y, w, h] (frame px), to `k` of their
   * light inside and back to full over `fall` vmin: room for type. `amount` (0…1) eases it in.
   */
  quiet(boxes, { k = 0.22, fall = 4, amount = 1 } = {}) {
    this.hushAmt = amount;
    const key = JSON.stringify([boxes.map(b => b.map(Math.round)), k, fall]);
    if (key === this.hushKey) return;
    this.hushKey = key; this.hush = boxes; this.hushK = k; this.hushFall = fall;
    for (const D of this.layers) D.hk = null;
  }
  hushOf(D) {
    if (D.hk) return D.hk;
    const hk = new Float32Array(D.n).fill(1), f = this.hushFall * this.u;
    if (D.o.hush && this.hush.length) {
      for (let i = 0; i < D.n; i++) {
        let m = 1;
        for (const [bx, by, bw, bh] of this.hush) {
          const dx = Math.max(bx - D.hx[i], 0, D.hx[i] - bx - bw), dy = Math.max(by - D.hy[i], 0, D.hy[i] - by - bh);
          m = Math.min(m, lerp(this.hushK, 1, smooth(0, f, Math.hypot(dx, dy))));
        }
        hk[i] = m;
      }
    }
    return (D.hk = hk);
  }

  /** Draws every layer at `time` under camera `cam` onto the night L. `gain` scales all light. */
  draw(time, cam = camera(), { gain = 1, only = null } = {}) {
    const L = this.L, u = this.u, beat = Math.floor(time * 12 + 1e-6);
    for (const D of this.layers) {
      if (only && !only.includes(D)) continue;
      const o = D.o, hk = this.hushOf(D), ha = this.hushAmt;
      const kz = 1 + o.depth * cam.par, z = 1 + (cam.z - 1) * kz;
      const ox = cam.f[0] * (1 - z) + cam.pan[0] * kz, oy = cam.f[1] * (1 - z) + cam.pan[1] * kz;
      const blur = o.blur * u, outT0 = o.out > 0 ? o.out - o.outDur : Infinity;
      const flyR = D.fly;
      for (let i = 0; i < D.n; i++) {
        let x = D.hx[i], y = D.hy[i], k = D.k[i] * (1 - (1 - hk[i]) * ha) * gain, r = D.rad[i];
        let cr = D.cr[i], cg = D.cg[i], cb = D.cb[i];
        if (flyR) {
          // a firefly: a slow loop round its place, glowing up now and then
          const tt = time * flyR.rate;
          x += Math.sin(tt * D.w1[i] * 0.7 + D.p1[i]) * flyR.range + Math.sin(tt * D.w2[i] * 1.6 + D.p2[i]) * flyR.range * 0.35;
          y += Math.cos(tt * D.w2[i] * 0.6 + D.p2[i]) * flyR.range * 0.6 + Math.sin(tt * D.w1[i] * 1.9 + D.p3[i]) * flyR.range * 0.25;
          const ph = (tt * (0.28 + 0.22 * D.w1[i]) + D.p3[i] / 6.2832) % 1;
          const pulse = ph < 0.42 ? Math.pow(Math.sin(Math.PI * ph / 0.42), 2) : 0;
          k *= 0.1 + 0.9 * ((1 - flyR.blink) + flyR.blink * pulse);
        } else {
          // alive in place: a slow wander, a breath, a shimmer on the beat
          const wa = o.wander * u;
          if (wa) { x += Math.sin(time * D.w1[i] + D.p1[i]) * wa; y += Math.cos(time * D.w2[i] + D.p2[i]) * wa; }
          if (o.breathe) k *= 1 + o.breathe * Math.sin(time * (0.8 + D.w1[i]) + D.p3[i]);
          if (o.shimmer) k *= 1 + o.shimmer * (hash(i + D.id * 100003, beat) - 0.5) * 2;
        }
        if (o.mod) { k *= o.mod(D.hx[i], D.hy[i], time, i); if (k <= 0.0005) continue; }
        // gathering: flying in as a spark, turning into its own colour as it lands
        let trail = 0, g = 1, ge = 1;
        if (o.at != null) {
          const t0 = o.at + D.dl[i];
          g = clamp((time - t0) / o.fly);
          if (g <= 0) continue;
          if (g < 1) {
            ge = E.out(g);
            const a = 2 * ge * (1 - ge) * D.curl[i], ca = Math.cos(a), sa = Math.sin(a), f = 1 - ge;
            const dx = D.ox[i] * f, dy = D.oy[i] * f;
            x += dx * ca - dy * sa; y += dx * sa + dy * ca;
            const s = D.spark.list[i % D.spark.list.length][0], m = Math.pow(ge, 0.8);
            cr = lerp(s[0], cr, m); cg = lerp(s[1], cg, m); cb = lerp(s[2], cb, m);
            k *= (1 + 1.3 * (1 - ge)) * smooth(0, 0.12, g);
            r *= 0.6 + 0.4 * ge;
            trail = o.trail;
          }
        }
        // scattering: lifting off, flaring once, fading out on the way
        if (time > outT0) {
          const sdur = o.outDur * 0.6, s0 = outT0 + D.sd[i] * o.outDur * 0.4;
          const s = clamp((time - s0) / sdur);
          if (s >= 1) continue;
          if (s > 0) {
            const se = E.in(s), a = se * D.curl[i] * 0.8, ca = Math.cos(a), sa = Math.sin(a);
            const dx = D.sx[i] * se, dy = D.sy[i] * se;
            x += dx * ca - dy * sa; y += dx * sa + dy * ca;
            k *= Math.pow(1 - s, 1.4) * (1 + 1.2 * Math.sin(Math.PI * Math.min(1, s * 2.2)));
            r *= 1 - 0.35 * s;
            trail = Math.max(trail, o.trail);
          }
        }
        const sx = x * z + ox, sy = y * z + oy;
        const rr = r * z + blur, soft = clamp(o.soft + (blur > 0 ? blur / rr * 1.5 : 0));
        const kk = blur > 0 ? k * Math.max(0.06, (r * z / rr) ** 2) : k;
        L.dot(sx, sy, rr, [cr, cg, cb], kk, soft, o.halo);
        if (trail && g < 1) {
          // a short trail along its flight: where it was a frame and two frames ago
          for (let j = 1; j <= trail; j++) {
            const g2 = clamp((time - j / 75 - (o.at + D.dl[i])) / o.fly);
            if (g2 <= 0) break;
            const e2 = E.out(g2), a2 = 2 * e2 * (1 - e2) * D.curl[i], f2 = 1 - e2;
            const dx = D.ox[i] * f2, dy = D.oy[i] * f2;
            const tx = D.hx[i] + dx * Math.cos(a2) - dy * Math.sin(a2), ty = D.hy[i] + dx * Math.sin(a2) + dy * Math.cos(a2);
            L.dot(tx * z + ox, ty * z + oy, rr * (1 - 0.18 * j), [cr, cg, cb], kk * (0.5 / j), soft, o.halo * 0.5);
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------- type

export const FACE = () => fontFamily("'Jost', 'Futura', sans-serif");
/** Text with *emphasis* → runs [[text, emphasised], …]. */
export function runs(str) {
  const out = [];
  String(str).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const em = p.startsWith('*') && p.endsWith('*') && p.length > 2; out.push([em ? p.slice(1, -1) : p, em]); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');
const MEASURE = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, font) => `${weight} ${size}px ${font}`;
export function measure(str, size, weight = 800, font = FACE()) { MEASURE.font = fontOf(size, weight, font); return MEASURE.measureText(plain(str)).width; }
/** The face's ascent and descent (share of the size) as the browser lays out a line. */
export function metrics(weight = 800, font = FACE()) {
  MEASURE.font = fontOf(100, weight, font);
  const m = MEASURE.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, cap: MEASURE.measureText('H').actualBoundingBoxAscent / 100 };
}
/** Greedy line breaking by measured width; keeps *emphasis* marks paired per line. */
export function wrap(str, size, maxW, weight = 800, font = FACE()) {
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
 * from `max` down to `min` (px), balances the lines and lays them out. x is the left edge (the
 * centre for align 'center', the right edge for 'right'), `top` the cap top of the first line.
 * Returns {lines, size, pitch, weight, align, x, top, base, mt, rows, box [x, y, w, h] (cap top
 * to the last baseline)}.
 */
export function setType({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.08, weight = 800, font = FACE(), balance = true }) {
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
/** The same type moved so its cap top is at `top`. */
export function moveType(T, top) {
  const d = top - T.top;
  return { ...T, top, base: T.base + d, rows: T.rows.map(r => ({ ...r, y: r.y + d })), box: [T.box[0], T.box[1] + d, T.box[2], T.box[3]] };
}

/**
 * The dots of type T: the letters filled on a fine hexagonal grid (pitch `sp`, default 5.6 % of
 * the size), the marked words flagged (e = 1) for their warm mix.
 */
export function typeDots(T, { sp = T.size * 0.056, jit = 0.14, seed = 'type', grow = 0 } = {}) {
  const [x, y, w, h] = T.box, pad = T.size * 0.4;
  const pts = sample([x - pad, y - pad, x + w + pad, y + h + T.size * T.mt.desc + pad], g => {
    g.font = fontOf(T.size, T.weight, T.font); g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    for (const row of T.rows) for (const [s, em, rx] of row.runs) {
      g.fillStyle = em ? '#ffff00' : '#ff0000'; g.fillText(s, rx, row.y);
      if (grow > 0) { g.lineWidth = grow * 2; g.strokeStyle = g.fillStyle; g.strokeText(s, rx, row.y); }
    }
  }, { sp, jit, seed, min: 0.45 });
  pts.sp = sp;
  return pts;
}

/**
 * Places an HTML element over type T under camera `cam` (a transparent stand-in for dotted
 * type, or a visible `.line`), so Studio can find and edit it (`data-prop` on el).
 */
export function ghost(el, T, cam = camera()) {
  if (!el) return;
  const [sx, sy, z] = toScreen(cam, T.x, T.base);
  const size = T.size * z, pitch = T.pitch * z;
  const lead = (pitch - (T.mt.asc + T.mt.desc) * size) / 2 + T.mt.asc * size;
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${pitch}px`;
  el.style.fontWeight = T.weight;
  el.style.left = `${Math.round(sx)}px`;
  el.style.top = `${Math.round(sy - lead)}px`;
  el.style.textAlign = T.align;
  el.style.transform = T.align === 'center' ? 'translateX(-50%)' : T.align === 'right' ? 'translateX(-100%)' : '';
  if (el.classList.contains('line')) el.innerHTML = T.lines.map(l => runs(l).map(([s, em]) => em ? `<em>${esc(s)}</em>` : esc(s)).join('')).join('\n');
  else el.textContent = T.lines.map(plain).join('\n');
}
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * A small line coming into focus: opacity and a lens blur from `at` over `dur`, gone again by
 * `out` (0 = stays). Call after ghost().
 */
export function focus(el, time, at, { dur = 0.7, out = 0, outDur = 0.8, blur = 1.2 } = {}) {
  if (!el) return;
  const a = ramp(time, at, dur, E.out), b = out > 0 ? 1 - ramp(time, out - outDur, outDur * 0.8, E.in) : 1;
  const k = Math.min(a, b);
  const u = Math.min(innerWidth, innerHeight) / 100;
  el.style.opacity = k.toFixed(3);
  el.style.filter = k < 0.999 ? `blur(${((1 - k) * blur * u).toFixed(2)}px)` : '';
}

/** The screen box of type T under camera `cam` (for actors). */
export function typeActor(T, cam = camera(), depth = 0) {
  const [x, y, w, h] = T.box, [sx, sy, z] = toScreen(cam, x, y, depth);
  return { x: Math.round(sx), y: Math.round(sy), w: Math.round(w * z), h: Math.round(h * z) };
}

/** The lines of type as boxes [x, y, w, h] padded by `pad` vmin (cap top to descender), for Swarm.quiet. */
export const roomOf = (list, u, pad = 1.6) => list.filter(Boolean).flatMap(T => T.rows.map(r => [r.x - pad * u, r.y - T.size * T.mt.cap - pad * u, r.w + 2 * pad * u, T.size * (T.mt.cap + T.mt.desc * 0.8) + 2 * pad * u]));

/**
 * Caches fn's last result by the JSON of its arguments after the first `skip` (type set from
 * props, built again when they change; the skipped ones, such as the scene's layout, stay put).
 */
export function memo(fn, skip = 0) {
  let key = null, value = null;
  return (...args) => { const k = JSON.stringify(args.slice(skip)); if (k !== key) { key = k; value = fn(...args); } return value; };
}

/**
 * A number as the film's language writes it (German by default: 10.000,5); four digits stay
 * together (1886, 2500), as German type sets them.
 */
export const fmt = (v, decimals = 0, locale = document.documentElement.lang || 'de') =>
  Number(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: Math.abs(Number(v)) >= 10000 });
