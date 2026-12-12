/**
 * shadow-puppet medium: a shadow play seen from the audience. A screen of thin cotton is
 * stretched in a dark room and lit from behind by one oil lamp; the light is brightest where
 * the flame stands and falls off to ember and dark toward the edges. Puppets and scenery are cut
 * from thin, scraped hide: the natural hide glows amber, dyed parts glow red, green, blue or
 * stay near black, and the carved holes let the bare lamp light through. Pieces pressed against
 * the screen are sharp; a piece held back toward the lamp throws a bigger, softer, paler shadow
 * (lift). Rods run from neck and hands down to the puppeteers below the screen: their shadows
 * are sharp where they touch the puppet and soften as they lean away from the cloth.
 *
 *   const st = stage(canvas, { width, height, seed });
 *   st.begin(time, { lamp: { x, y, rx, ry, power } });   // the lit cloth
 *   st.puppet(pose(rig, { x, y, k, angles }), { lift });  // every piece, multiplied on
 *   st.rods(posed, { neck: 0.15, hand: -0.1 });           // their rods
 *   st.end();                                              // the cloth's weave over all
 *
 * Pieces: `leather(P => { P.body(pts); P.dye(pts, DYE.red); P.cut.field(pts, { pattern }) })`
 * builds one cached canvas: hide, dyes, painted lines, keyline, carving, joints. Every function
 * is a pure function of its arguments and of time: no state is carried from frame to frame.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** Easings. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: t => Math.sin((t * Math.PI) / 2),
  outQuad: t => 1 - (1 - t) * (1 - t),
  inQuad: t => t * t,
  outBack: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
};

/** 0 before `at`, 1 after `at + dur`, eased between. */
export function ramp(time, at, dur = 0.6, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const TAU = Math.PI * 2;

/** A slow, seeded wander in -1..1: a leaf in a draught, a boat on a swell. */
export function sway(seed, time, rate = 1) {
  const a = random(`${seed}-a`, 0) * TAU, b = random(`${seed}-b`, 0) * TAU;
  return 0.62 * Math.sin(time * 0.9 * rate + a) + 0.38 * Math.sin(time * 1.7 * rate + b);
}

// ---------------------------------------------------------------- noise

/** A fast integer hash of (a, b) in [0, 1). */
export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A seed number for a string. */
export function seedOf(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Smooth 1D value noise in [0, 1). */
export function noise1(x, sd = 0) {
  const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
  const a = hash(i, sd), b = hash(i + 1, sd);
  return a + (b - a) * t;
}

/** A seeded generator of numbers in [0, 1). */
export function lcg(seed) {
  let s = seedOf(seed) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- frame and geometry

/** The format's measures: `u` is 1 vmin; `wide` (16:9), `tall` (9:16), else square. */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, cx: width / 2, cy: height / 2 };
}

/** Catmull-Rom points through `pts` (open or closed), about `step` apart. */
export function spline(pts, closed = false, step = 4) {
  const n = pts.length;
  if (n < 3) return pts.map(p => p.slice());
  const P = i => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out = [], segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const k = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

/** Points along a polyline every `gap`, with the direction there: [[x, y, angle], …]. */
export function along(pts, gap, offset = 0) {
  const out = [];
  let need = offset;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (!len) continue;
    const a = Math.atan2(y1 - y0, x1 - x0);
    let d = need;
    while (d <= len) { out.push([x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len, a]); d += gap; }
    need = d - len;
  }
  return out;
}

const area = pts => pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0) / 2;
/** A closed outline, clockwise on screen, so overlapping bodies add up instead of cutting holes. */
const clockwise = pts => (area(pts) < 0 ? pts.slice().reverse() : pts);

/** Shapes for pieces, in the piece's own units. */
export const circle = (x, y, r) => ({ type: 'circle', x, y, r });
export const ellipse = (x, y, rx, ry, rot = 0) => ({ type: 'ellipse', x, y, rx, ry, rot });
export const poly = (pts, smooth = false) => ({ type: 'poly', pts, smooth });
const asShape = (s, smooth = true) => (Array.isArray(s) ? { type: 'poly', pts: s, smooth } : s);

function shapePts(s, step) {
  if (s.type === 'poly') return clockwise(s.smooth ? spline(s.pts, true, step) : s.pts);
  const n = 48, out = [];
  const rx = s.type === 'circle' ? s.r : s.rx, ry = s.type === 'circle' ? s.r : s.ry, c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([s.x + x * c - y * sn, s.y + x * sn + y * c]); }
  return out;
}

/** How much of a piece behind still darkens through a piece in front (two layers of hide). */
const OVERLAP = 0.3;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// ---------------------------------------------------------------- colour

export const hexRgb = hex => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgba = (hex, a = 1) => { const [r, g, b] = hexRgb(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };
const mixHex = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(', ')})`; };

/**
 * The lamp's light on the cloth, from the flame outwards: warm white, gold, amber, the orange of
 * the falloff, ember, the dark room. `light` maps a brightness 0–1 onto it.
 */
export const LIGHT = [
  [1.0, '#fff8e6'], [0.86, '#fde8bd'], [0.72, '#f8d394'], [0.58, '#efb76c'], [0.45, '#e09a4d'],
  [0.33, '#c47634'], [0.23, '#9a5022'], [0.14, '#663012'], [0.07, '#34170a'], [0.0, '#140805'],
];
export function light(b) {
  b = clamp(b);
  for (let i = 1; i < LIGHT.length; i++) {
    const [b1, c1] = LIGHT[i - 1], [b0, c0] = LIGHT[i];
    if (b >= b0) return mixHex(c0, c1, (b - b0) / (b1 - b0));
  }
  return LIGHT[LIGHT.length - 1][1];
}

/**
 * Dyes, as the colour the hide lets through (multiplied over the light). Natural hide is amber,
 * thin hide paler; red, crimson, green, teal, blue and ochre are the dyes; `black` is hide dyed
 * through, `ink` the painted keylines.
 */
export const DYE = {
  hide: '#f3cd8e',
  thin: '#f9e6bf',
  red: '#e04e2f',
  crimson: '#b8302f',
  green: '#5aa65a',
  teal: '#35958c',
  blue: '#5276c0',
  ochre: '#eaae45',
  violet: '#8a5aa0',
  black: '#2b1d16',
  ink: '#1e130d',
};

// ---------------------------------------------------------------- textures (cached)

const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}

/** The cloth: slubs in warp and weft and the faint clouds of an often-used screen. Multiplied last. */
function clothCanvas(W, H, seed) {
  return cached(`cloth:${W}x${H}:${seed}`, () => {
    const c = mk(W, H), x = c.getContext('2d'), r = lcg(`${seed}-cloth`), u = Math.min(W, H) / 100;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, W, H);
    // weft: horizontal threads, thicker here and there
    for (let y = 0; y < H; y++) {
      let xx = -r() * 300;
      while (xx < W) {
        const len = 30 + r() * 360, a = Math.pow(r(), 3) * 0.034;
        if (a > 0.004) { x.fillStyle = `rgba(96, 58, 30, ${a.toFixed(4)})`; x.fillRect(xx, y, len, 1); }
        xx += len + r() * 60;
      }
    }
    // warp: vertical threads, fainter
    for (let xx = 0; xx < W; xx++) {
      let y = -r() * 300;
      while (y < H) {
        const len = 30 + r() * 300, a = Math.pow(r(), 3) * 0.024;
        if (a > 0.004) { x.fillStyle = `rgba(96, 58, 30, ${a.toFixed(4)})`; x.fillRect(xx, y, 1, len); }
        y += len + r() * 60;
      }
    }
    // Light grazes the slight vertical furrows between tension points.
    // These are stitched into the cloth, so they stay still when the lamp moves.
    for (let i = 1; i < 12; i++) {
      const cx = (i + .4 * Math.sin(i * 19)) * W / 12;
      const span = (2.1 + 1.8 * Math.sin(i * 3.7) ** 2) * u;
      x.save();
      x.transform(1, 0, .018 * Math.sin(i * 8), 1, 0, 0);
      const fold = x.createLinearGradient(cx - span, 0, cx + span, 0);
      fold.addColorStop(0, 'rgba(86,38,19,0)');
      fold.addColorStop(.37, 'rgba(86,38,19,.064)');
      fold.addColorStop(.62, 'rgba(86,38,19,.008)');
      fold.addColorStop(1, 'rgba(86,38,19,0)');
      x.fillStyle = fold;
      x.fillRect(cx - span, 0, 2 * span, H);
      x.restore();
    }
    // the clouds of a screen used for years: soft, faint, a few
    for (let i = 0; i < 14; i++) {
      const cx = r() * W, cy = r() * H, rad = (8 + r() * 26) * u, a = 0.02 + r() * 0.035;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, `rgba(120, 72, 34, ${a})`);
      g.addColorStop(1, 'rgba(120, 72, 34, 0)');
      x.fillStyle = g;
      x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    return c;
  });
}

/** The hide's own mottle: thicker and thinner patches, a few fibres. Multiplied inside pieces. */
function hideTile(seed) {
  return cached(`hide:${seed}`, () => {
    const N = 192, c = mk(N, N), x = c.getContext('2d'), img = x.createImageData(N, N), sd = seedOf(seed);
    const val = (px, py, f, s) => {
      const X = (px / N) * f, Y = (py / N) * f, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
      const h = (i, j) => hash(((i % f) + f) % f + s * 131, ((j % f) + f) % f + sd);
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return lerp(lerp(h(ix, iy), h(ix + 1, iy), sx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy);
    };
    for (let py = 0; py < N; py++) {
      for (let px = 0; px < N; px++) {
        const v = val(px, py, 4, 1) * 0.55 + val(px, py, 9, 2) * 0.3 + val(px, py, 23, 3) * 0.15;
        const k = 1 - 0.2 * Math.pow(v, 1.6);
        const i = (py * N + px) * 4;
        img.data[i] = 255 * k; img.data[i + 1] = 247 * k; img.data[i + 2] = 236 * k; img.data[i + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    const r = lcg(`${seed}-fibre`);
    x.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const x0 = r() * N, y0 = r() * N, a = r() * TAU, l = 6 + r() * 24;
      x.strokeStyle = `rgba(110, 60, 30, ${0.05 + r() * 0.08})`;
      x.lineWidth = 0.6 + r() * 0.8;
      x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + Math.cos(a + 0.4) * l * 0.5, y0 + Math.sin(a + 0.4) * l * 0.5, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke();
    }
    return c;
  });
}

// ---------------------------------------------------------------- carving stamps

/** One carved hole of a kind, drawn black at `size` px: crescent, petal, drop, diamond, swirl, scale, star. */
function stamp(kind, size) {
  const s = Math.max(2, Math.round(size));
  return cached(`stamp:${kind}:${s}`, () => {
    const c = mk(s * 2 + 4, s * 2 + 4), x = c.getContext('2d'), m = s + 2;
    x.fillStyle = '#000';
    x.translate(m, m);
    const r = s;
    if (kind === 'crescent') {
      x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(0, -r * 0.42, r * 0.92, 0, TAU); x.fill();
    } else if (kind === 'scale') {
      x.beginPath(); x.arc(0, 0, r, 0, Math.PI); x.closePath(); x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(0, -r * 0.05, r * 0.62, 0, Math.PI); x.closePath(); x.fill();
    } else if (kind === 'petal') {
      x.beginPath(); x.moveTo(0, -r); x.quadraticCurveTo(r * 0.62, -r * 0.2, 0, r); x.quadraticCurveTo(-r * 0.62, -r * 0.2, 0, -r); x.fill();
    } else if (kind === 'drop') {
      x.beginPath(); x.moveTo(0, -r); x.bezierCurveTo(r * 0.55, -r * 0.3, r * 0.7, r * 0.55, 0, r * 0.75); x.bezierCurveTo(-r * 0.7, r * 0.55, -r * 0.55, -r * 0.3, 0, -r); x.fill();
    } else if (kind === 'diamond') {
      x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.62, 0); x.lineTo(0, r); x.lineTo(-r * 0.62, 0); x.closePath(); x.fill();
    } else if (kind === 'square') {
      x.fillRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    } else if (kind === 'star') {
      x.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      x.closePath(); x.fill();
    } else if (kind === 'swirl') {
      x.lineCap = 'round';
      x.strokeStyle = '#000';
      x.lineWidth = r * 0.22;
      x.beginPath();
      for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * TAU * 1.6, rr = r * (0.18 + 0.72 * t); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      x.stroke();
    } else if (kind === 'flower') {
      for (let i = 0; i < 6; i++) {
        x.save(); x.rotate((i / 6) * TAU);
        x.beginPath(); x.ellipse(0, -r * 0.55, r * 0.2, r * 0.38, 0, 0, TAU); x.fill();
        x.restore();
      }
      x.beginPath(); x.arc(0, 0, r * 0.13, 0, TAU); x.fill();
    } else {
      x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
    }
    return { c, m };
  });
}

// ---------------------------------------------------------------- pieces

/**
 * Builds one leather piece, cached as a canvas. `build(P)` records, in the piece's own units
 * (its pivot at 0, 0), what is cut and painted:
 *   P.body(shape, { dye, edge })    the leather (union of bodies), natural hide unless dyed;
 *                                   edge: a painted line round this body where it lies on another
 *   P.dye(shape, colour, { edge })  a dyed field inside it (edge: a painted line round it)
 *   P.line(pts, { w, colour })      a painted line (open), e.g. folds, a brow, tooling
 *   P.cut.hole(shape, { free })     a hole of that shape (free: also near the outline)
 *   P.cut.groove(pts, { w })        a carved slot along a line
 *   P.cut.dots / crescents / slits / stamps(pts, { gap, r }) holes along a line
 *   P.cut.field(shape, { pattern, gap, r })  a carved field: dots, crescents, scales, lattice,
 *                                   diamonds, flowers, petals, stars, waves
 *   P.joint(x, y, r)                a rivet, where the next piece hangs
 * `scale` is px per unit. Returns { canvas, ox, oy, s } with (ox, oy) the pivot in canvas px.
 */
export function leather(build, { scale = 1, seed = 'piece', margin = 1.6, keyline = 0.55, step = 0.6, texture = 1 } = {}) {
  const ops = { bodies: [], dyes: [], lines: [], cuts: [], free: [], joints: [] };
  const P = {
    body(shape, { dye = DYE.hide, smooth = true, edge = 0 } = {}) { ops.bodies.push({ s: asShape(shape, smooth), dye, edge }); return P; },
    dye(shape, colour, { smooth = true, edge = 0 } = {}) { ops.dyes.push({ s: asShape(shape, smooth), colour, edge }); return P; },
    line(pts, { w = 0.5, colour = DYE.ink, alpha = 0.92, smooth = true, closed = false } = {}) { ops.lines.push({ pts, w, colour, alpha, smooth, closed }); return P; },
    joint(x, y, r = 1.1) { ops.joints.push([x, y, r]); return P; },
    cut: {
      hole(shape, { free = false, smooth = true } = {}) { (free ? ops.free : ops.cuts).push({ k: 'hole', s: asShape(shape, smooth) }); return P; },
      groove(pts, { w = 0.6, smooth = true, free = false } = {}) { (free ? ops.free : ops.cuts).push({ k: 'groove', pts, w, smooth }); return P; },
      dots(pts, { gap = 2.4, r = 0.5, smooth = true, offset = 0 } = {}) { ops.cuts.push({ k: 'along', pts, gap, r, smooth, offset, kind: 'dot' }); return P; },
      crescents(pts, { gap = 3, r = 1.1, smooth = true, turn = 0, offset = 0 } = {}) { ops.cuts.push({ k: 'along', pts, gap, r, smooth, turn, offset, kind: 'crescent' }); return P; },
      slits(pts, { gap = 1.6, r = 1.2, smooth = true, turn = Math.PI / 2, offset = 0 } = {}) { ops.cuts.push({ k: 'along', pts, gap, r, smooth, turn, offset, kind: 'petal' }); return P; },
      stamps(pts, { kind = 'dot', gap = 3, r = 1, smooth = true, turn = 0, offset = 0 } = {}) { ops.cuts.push({ k: 'along', pts, gap, r, smooth, turn, offset, kind }); return P; },
      at(x, y, { kind = 'flower', r = 2, turn = 0 } = {}) { ops.cuts.push({ k: 'at', x, y, r, kind, turn }); return P; },
      field(shape, { pattern = 'dots', gap = 3, r = 0.8, angle = 0, smooth = true } = {}) { ops.cuts.push({ k: 'field', s: asShape(shape, smooth), pattern, gap, r, angle }); return P; },
      /** Letters cut clean through (a numeral in a medallion): `size` in units, centred on (x, y) unless `align`. */
      text(str, x, y, { size = 10, weight = 800, align = 'center', free = true } = {}) { (free ? ops.free : ops.cuts).push({ k: 'text', str, x, y, size, weight, align }); return P; },
      /** Leaves leather standing inside a hole: an eye in a hollow face, a bridge across a window. */
      keep(pts, { w = 0.7, smooth = true, fill = false, free = true } = {}) { (free ? ops.free : ops.cuts).push({ k: 'keep', pts, w, smooth, fill }); return P; },
    },
  };
  build(P);
  const bodies = ops.bodies.map(b => ({ ...b, pts: shapePts(b.s, step) }));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of bodies) for (const [x, y] of b.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const pad = 3, s = scale;
  const canvas = mk((x1 - x0) * s + pad * 2, (y1 - y0) * s + pad * 2);
  const ox = -x0 * s + pad, oy = -y0 * s + pad;
  const X = ([x, y]) => [x * s + ox, y * s + oy];
  const pathOf = pts => { const p = new Path2D(); pts.forEach((q, i) => { const [a, b] = X(q); i ? p.lineTo(a, b) : p.moveTo(a, b); }); p.closePath(); return p; };
  const linePath = (pts, closed) => { const p = new Path2D(); pts.forEach((q, i) => { const [a, b] = X(q); i ? p.lineTo(a, b) : p.moveTo(a, b); }); if (closed) p.closePath(); return p; };
  const union = new Path2D();
  bodies.forEach(b => union.addPath(pathOf(b.pts)));
  const x = canvas.getContext('2d');
  // the hide, then its dyes
  for (const b of bodies) { x.fillStyle = b.dye; x.fill(pathOf(b.pts)); }
  x.save();
  x.clip(union);
  const dyePaths = ops.dyes.map(d => ({ ...d, path: pathOf(shapePts(d.s, step)) }));
  for (const d of dyePaths) { x.fillStyle = d.colour; x.fill(d.path); }
  // the mottle of the hide, thicker and thinner
  if (texture > 0) {
    const tile = hideTile(seed.length % 3 ? 'a' : 'b');
    const pat = x.createPattern(tile, 'repeat');
    const k = Math.max(0.6, s * 0.9);
    pat.setTransform(new DOMMatrix().translate(hash(seedOf(seed)) * 190, hash(seedOf(seed), 1) * 190).scale(k / 2.2));
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = texture;
    x.fillStyle = pat;
    x.fillRect(0, 0, canvas.width, canvas.height);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
  }
  // painted lines: folds, brows, tooling, and the edges of dyed fields
  x.lineCap = 'round';
  x.lineJoin = 'round';
  for (const d of dyePaths) if (d.edge) { x.strokeStyle = rgba(DYE.ink, 0.85); x.lineWidth = d.edge * s; x.stroke(d.path); }
  for (const l of ops.lines) {
    x.strokeStyle = rgba(l.colour, l.alpha);
    x.lineWidth = l.w * s;
    x.stroke(linePath(l.smooth ? spline(l.pts, l.closed, step) : l.pts, l.closed));
  }
  for (const b of bodies) if (b.edge) { x.strokeStyle = rgba(DYE.ink, 0.88); x.lineWidth = b.edge * s; x.stroke(pathOf(b.pts)); }
  x.restore();
  // the keyline: the cut edge of the whole piece, painted dark. Only the outer edge: where
  // bodies overlap (a branch under a crown) there is no edge. The rim is the piece's footprint
  // less the footprint shrunk by the keyline's width.
  {
    const kw = Math.max(1, keyline * s);
    const rim = mk(canvas.width, canvas.height), rx = rim.getContext('2d');
    rx.fillStyle = '#fff';
    rx.fill(union);
    const er = mk(canvas.width, canvas.height), ex = er.getContext('2d');
    ex.drawImage(rim, 0, 0);
    ex.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ex.drawImage(rim, Math.cos(a) * kw, Math.sin(a) * kw); }
    rx.globalCompositeOperation = 'destination-out';
    rx.drawImage(er, 0, 0);
    rx.globalCompositeOperation = 'source-in';
    rx.fillStyle = rgba(DYE.ink, 0.95);
    rx.fillRect(0, 0, rim.width, rim.height);
    x.drawImage(rim, 0, 0);
  }
  // the carving: holes, kept clear of the outline by `margin` unless free
  const carve = (list, keepEdge) => {
    if (!list.length) return;
    const h = mk(canvas.width, canvas.height), hx = h.getContext('2d');
    hx.fillStyle = '#000';
    hx.strokeStyle = '#000';
    hx.lineCap = 'round';
    hx.lineJoin = 'round';
    const put = (kind, px, py, r, a) => {
      if (kind === 'dot') { hx.beginPath(); hx.arc(px, py, r, 0, TAU); hx.fill(); return; }
      const st = stamp(kind, r);
      hx.save(); hx.translate(px, py); hx.rotate(a); hx.drawImage(st.c, -st.m, -st.m); hx.restore();
    };
    for (const c of list) {
      if (c.k === 'keep') continue;
      if (c.k === 'text') {
        const [px, py] = X([c.x, c.y]);
        hx.font = `${c.weight} ${(c.size * s).toFixed(1)}px ${fontFamily("'Eczar', Georgia, serif")}`;
        hx.textAlign = c.align;
        hx.textBaseline = 'alphabetic';
        const m = hx.measureText(c.str);
        hx.fillText(c.str, px, py + (c.align === 'center' ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : 0));
        continue;
      }
      if (c.k === 'hole') hx.fill(pathOf(shapePts(c.s, step)));
      else if (c.k === 'groove') { hx.lineWidth = c.w * s; hx.stroke(linePath(c.smooth ? spline(c.pts, false, step) : c.pts, false)); }
      else if (c.k === 'at') { const [px, py] = X([c.x, c.y]); put(c.kind, px, py, c.r * s, c.turn); }
      else if (c.k === 'along') {
        const pts = c.smooth ? spline(c.pts, false, step) : c.pts;
        for (const [px, py, a] of along(pts.map(X), c.gap * s, c.offset * s)) put(c.kind, px, py, c.r * s, a + (c.turn || 0));
      } else if (c.k === 'field') {
        const pts = shapePts(c.s, step);
        let fx0 = Infinity, fy0 = Infinity, fx1 = -Infinity, fy1 = -Infinity;
        for (const [a, b] of pts) { fx0 = Math.min(fx0, a); fy0 = Math.min(fy0, b); fx1 = Math.max(fx1, a); fy1 = Math.max(fy1, b); }
        hx.save();
        hx.clip(pathOf(pts));
        const g = c.gap, rows = Math.ceil((fy1 - fy0) / (g * 0.866)) + 2, cols = Math.ceil((fx1 - fx0) / g) + 2;
        for (let j = -1; j < rows; j++) {
          for (let i = -1; i < cols; i++) {
            const lx = fx0 + i * g + ((j & 1) ? g / 2 : 0), ly = fy0 + j * g * 0.866;
            const [px, py] = X([lx, ly]), r = c.r * s, a = c.angle;
            switch (c.pattern) {
              case 'dots': put('dot', px, py, r, 0); break;
              case 'crescents': put('crescent', px, py, r, a); break;
              case 'scales': put('scale', px, py, r, a); break;
              case 'lattice': if (!(j & 1)) { const q = X([fx0 + i * g, fy0 + (j / 2) * g * 1.732]); hx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2); } break;
              case 'diamonds': put('diamond', px, py, r, a); break;
              case 'flowers': if ((i + j) % 2 === 0) put('flower', px, py, r, a); else put('dot', px, py, r * 0.22, 0); break;
              case 'petals': put('petal', px, py, r, a + ((i + j) & 1 ? 0.5 : -0.5)); break;
              case 'stars': put('star', px, py, r, a); break;
              case 'waves': put('crescent', px, py, r, a + Math.PI); break;
              default: put('dot', px, py, r, 0);
            }
          }
        }
        hx.restore();
      }
    }
    hx.globalCompositeOperation = 'destination-out';
    for (const c of list) {
      if (c.k !== 'keep') continue;
      if (c.fill) hx.fill(pathOf(clockwise(c.smooth ? spline(c.pts, true, step) : c.pts)));
      else { hx.lineWidth = c.w * s; hx.stroke(linePath(c.smooth ? spline(c.pts, false, step) : c.pts, false)); }
    }
    hx.globalCompositeOperation = 'source-over';
    if (keepEdge) {
      // keep a band of solid leather inside the outline
      hx.globalCompositeOperation = 'destination-out';
      hx.lineWidth = margin * 2 * s;
      hx.stroke(union);
      hx.globalCompositeOperation = 'destination-in';
      hx.fill(union);
    }
    // Compress the leather beside each punch. A dark inner wall and a
    // translucent amber lip meet exactly on the moving, cut-out contour.
    // source-atop preserves the alpha of any holes carved in an earlier pass.
    x.save();
    x.globalCompositeOperation = 'source-atop';
    const bevel = Math.max(.65, Math.min(2.5, .28 * s));
    x.globalAlpha = .44;
    x.drawImage(h, bevel, bevel);
    hx.globalCompositeOperation = 'source-in';
    hx.fillStyle = '#f2af59';
    hx.fillRect(0, 0, h.width, h.height);
    x.globalAlpha = .38;
    x.drawImage(h, -bevel, -bevel);
    x.restore();
    x.globalCompositeOperation = 'destination-out';
    x.drawImage(h, 0, 0);
    x.globalCompositeOperation = 'source-over';
  };
  carve(ops.cuts, true);
  carve(ops.free, false);
  // rivets: a knot of dark thread where the next piece hangs
  for (const [jx, jy, jr] of ops.joints) {
    const [px, py] = X([jx, jy]);
    // A stitched washer turns with the joint. Space the thread holes in
    // leather coordinates, independent of output resolution.
    const radius = jr * s;
    if (radius > 4) {
      x.fillStyle = rgba(DYE.ink, .7);
      for (let j = 0; j < 8; j++) {
        const a = TAU * j / 8;
        x.beginPath();
        x.arc(px + Math.cos(a) * radius, py + Math.sin(a) * radius, radius * .092, 0, TAU);
        x.fill();
      }
    }
    x.strokeStyle = rgba(DYE.ink, 0.85);
    x.lineWidth = Math.max(1, jr * s * 0.42);
    x.beginPath(); x.arc(px, py, jr * s * 0.62, 0, TAU); x.stroke();
    x.fillStyle = rgba(DYE.ink, 0.9);
    x.beginPath(); x.arc(px, py, jr * s * 0.22, 0, TAU); x.fill();
  }
  // the piece's footprint in white: what it covers of the pieces behind it
  const white = mk(canvas.width, canvas.height), wx = white.getContext('2d');
  wx.drawImage(canvas, 0, 0);
  wx.globalCompositeOperation = 'source-in';
  wx.fillStyle = '#fff';
  wx.fillRect(0, 0, white.width, white.height);
  return { canvas, white, ox, oy, s };
}

/** A mask shrunk by `r` px: the intersection of itself shifted eight ways. */
function erode(mask, r) {
  const out = mk(mask.width, mask.height), x = out.getContext('2d');
  x.drawImage(mask, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; x.drawImage(mask, Math.cos(a) * r, Math.sin(a) * r); }
  return out;
}

const glyphCache = new Map();
/**
 * Letters cut from hide (a number, a short word): `text` set in Eczar at `size` px, dyed, with
 * the hide's mottle, a carved pattern through the thick strokes and the dark cut edge. Returns a
 * piece { canvas, white, ox, oy, s: 1, w } with its pivot on the baseline at the left; `w` is the
 * advance. Cached per text and look.
 */
export function glyphs(text, { size = 200, weight = 800, dye = DYE.red, pattern = 'flowers', gap = 0.11, r = 0.034, keyline = 0.016, margin = 0.05, seed = 'glyphs' } = {}) {
  const font = `${weight} ${size.toFixed(1)}px ${fontFamily("'Eczar', Georgia, serif")}`;
  const key = [text, font, dye, pattern, gap, r, keyline, margin].join('|');
  if (glyphCache.has(key)) return glyphCache.get(key);
  const probe = mk(4, 4).getContext('2d');
  probe.font = font;
  const m = probe.measureText(text);
  const pad = Math.ceil(size * 0.08);
  const asc = Math.ceil(m.actualBoundingBoxAscent), desc = Math.ceil(Math.max(0, m.actualBoundingBoxDescent));
  const left = Math.ceil(Math.max(0, m.actualBoundingBoxLeft));
  const canvas = mk(Math.ceil(Math.max(m.width, m.actualBoundingBoxRight) + left + pad * 2), asc + desc + pad * 2);
  const ox = pad + left, oy = pad + asc;
  const mask = mk(canvas.width, canvas.height), mx = mask.getContext('2d');
  mx.font = font;
  mx.fillStyle = '#fff';
  mx.fillText(text, ox, oy);
  const x = canvas.getContext('2d');
  x.font = font;
  x.fillStyle = dye;
  x.fillText(text, ox, oy);
  // the hide's mottle, kept inside the letters
  const tile = hideTile('a'), pat = x.createPattern(tile, 'repeat');
  pat.setTransform(new DOMMatrix().scale(Math.max(1, size / 120)));
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat;
  x.fillRect(0, 0, canvas.width, canvas.height);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(mask, 0, 0);
  // carving through the thick strokes, clear of the edges
  if (pattern) {
    const h = mk(canvas.width, canvas.height), hx = h.getContext('2d');
    const g = gap * size, rr = r * size;
    for (let j = 0, yy = 0; yy < canvas.height + g; j++, yy = j * g * 0.866) {
      for (let i = -1, xx = 0; xx < canvas.width + g; i++, xx = i * g + (j & 1 ? g / 2 : 0)) {
        const kind = pattern === 'flowers' ? ((i + j) % 2 === 0 ? 'flower' : 'dot') : pattern === 'dots' ? 'dot' : pattern;
        if (kind === 'dot') { hx.beginPath(); hx.arc(xx, yy, pattern === 'flowers' ? rr * 0.26 : rr, 0, TAU); hx.fill(); continue; }
        const st = stamp(kind, rr);
        hx.drawImage(st.c, xx - st.m, yy - st.m);
      }
    }
    hx.globalCompositeOperation = 'destination-in';
    hx.drawImage(erode(mask, margin * size), 0, 0);
    // Compress the leather beside each punch. A dark inner wall and a
    // translucent amber lip meet exactly on the moving, cut-out contour.
    // source-atop preserves the alpha of any holes carved in an earlier pass.
    x.save();
    x.globalCompositeOperation = 'source-atop';
    const bevel = Math.max(.65, Math.min(2.5, .28 * s));
    x.globalAlpha = .44;
    x.drawImage(h, bevel, bevel);
    hx.globalCompositeOperation = 'source-in';
    hx.fillStyle = '#f2af59';
    hx.fillRect(0, 0, h.width, h.height);
    x.globalAlpha = .38;
    x.drawImage(h, -bevel, -bevel);
    x.restore();
    x.globalCompositeOperation = 'destination-out';
    x.drawImage(h, 0, 0);
  }
  // the cut edge, dark
  const rim = mk(canvas.width, canvas.height), rx = rim.getContext('2d');
  rx.drawImage(mask, 0, 0);
  rx.globalCompositeOperation = 'destination-out';
  rx.drawImage(erode(mask, Math.max(1, keyline * size)), 0, 0);
  rx.globalCompositeOperation = 'source-in';
  rx.fillStyle = rgba(DYE.ink, 0.95);
  rx.fillRect(0, 0, rim.width, rim.height);
  x.globalCompositeOperation = 'source-over';
  x.drawImage(rim, 0, 0);
  const white = mk(canvas.width, canvas.height), wx = white.getContext('2d');
  wx.drawImage(canvas, 0, 0);
  wx.globalCompositeOperation = 'source-in';
  wx.fillStyle = '#fff';
  wx.fillRect(0, 0, white.width, white.height);
  const piece = { canvas, white, ox, oy, s: 1, w: m.width };
  glyphCache.set(key, piece);
  return piece;
}

// ---------------------------------------------------------------- rigs and poses

/**
 * A puppet: pieces hung on one another. `nodes`: [{ name, piece, parent, at: [x, y] in the
 * parent's units, angle, grips: { name: [x, y] } }], the first node is the root. Pieces are
 * built in the rig's units at some px scale; `pose` places it.
 */
export function rig(nodes) {
  const byName = new Map(nodes.map(n => [n.name, n]));
  return { nodes, byName };
}

/**
 * Places a rig: root pivot at (x, y) px, `k` px per unit, `flip` -1 to face the other way,
 * `angle` of the root, `angles` per node (radians, added to the node's own). Returns the
 * matrices, the world positions of every grip and the bounding box.
 */
export function pose(R, { x, y, k, flip = 1, angle = 0, angles = {}, offsets = {} }) {
  const mats = new Map(), grips = {};
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of R.nodes) {
    let m;
    if (!n.parent) m = new DOMMatrix().translate(x, y).scale(flip * k, k).rotate(((angle + (angles[n.name] || 0) + (n.angle || 0)) * 180) / Math.PI);
    else {
      const o = offsets[n.name] || [0, 0];
      m = mats.get(n.parent).translate(n.at[0] + o[0], n.at[1] + o[1]).rotate((((n.angle || 0) + (angles[n.name] || 0)) * 180) / Math.PI);
    }
    mats.set(n.name, m);
    if (n.grips) for (const [g, [gx, gy]] of Object.entries(n.grips)) { const p = m.transformPoint(new DOMPoint(gx, gy)); grips[g] = [p.x, p.y]; }
    if (n.piece) {
      const { canvas: c, ox, oy, s } = n.piece;
      for (const [cx, cy] of [[0, 0], [c.width, 0], [0, c.height], [c.width, c.height]]) {
        const p = m.transformPoint(new DOMPoint((cx - ox) / s, (cy - oy) / s));
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
      }
    }
  }
  return { R, mats, grips, box: [x0, y0, x1, y1] };
}

/** A single piece placed like a one-node rig. */
export function place(piece, { x, y, k, flip = 1, angle = 0, grips = {} }) {
  return pose(rig([{ name: 'root', piece, grips }]), { x, y, k, flip, angle });
}

// ---------------------------------------------------------------- the stage

/**
 * The screen. Everything put on it during a frame is gathered as what it lets through (a
 * white buffer, pieces multiplied in), then `end` lights the cloth from the lamp, multiplies
 * that over it and lays the weave of the cloth on top. A piece put on later stands in front:
 * it hides most of what is behind it (all but OVERLAP), as a second layer of hide does.
 * `begin` starts a frame, `puppet` puts a posed rig or piece on (lifted ones bigger, softer and
 * paler), `rods` draws rods, `end` finishes. `lampAt(time)` is the lamp with its slow breath.
 */
export function stage(canvas, { width, height, seed = 'stage', lamp = {} } = {}) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const F = frame(width, height), W = width, H = height, u = F.u;
  const base = { x: W * 0.5, y: H * 0.42, rx: (F.wide ? 0.62 : F.tall ? 0.78 : 0.68) * W, ry: (F.wide ? 0.95 : F.tall ? 0.5 : 0.7) * H, power: 1, ...lamp };
  const T = mk(W, H), tx = T.getContext('2d');
  const buffer = mk(W, H), bx = buffer.getContext('2d');
  let L = base;

  /** The lamp at `time`: it breathes a little (a few percent, slowly) and its flame leans. */
  function lampAt(time, over = {}) {
    const o = { ...base, ...over };
    const breath = 1 + 0.022 * Math.sin(time * 2.1 + 0.7) + 0.014 * Math.sin(time * 3.7 + 2.1) + 0.01 * (noise1(time * 2.6, 7) - 0.5);
    return { ...o, x: o.x + 0.004 * W * Math.sin(time * 0.9 + 1.3), y: o.y + 0.003 * H * Math.sin(time * 1.3), power: o.power * breath };
  }

  function lightCloth(l) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    const dmax = Math.max(...corners.map(([cx, cy]) => Math.hypot((cx - l.x) / l.rx, (cy - l.y) / l.ry))) * 1.02;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.scale(l.rx, l.ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, dmax);
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const t = Math.pow(i / N, 1.35), d = t * dmax;
      const b = l.power / Math.pow(1 + 2.6 * d * d, 1.5);
      g.addColorStop(t, light(b));
    }
    ctx.fillStyle = g;
    ctx.fillRect(-l.x / l.rx, -l.y / l.ry, W / l.rx, H / l.ry);
    ctx.restore();
  }

  /**
   * Draws the posed pieces into `x` (a white buffer) with transform `pre` first. Each piece
   * first lightens what lies under it toward white (all but OVERLAP of it), then multiplies.
   */
  function pieces(x, posed, pre, alpha = 1, cover = true) {
    for (const n of posed.R.nodes) {
      if (!n.piece) continue;
      const { canvas: c, white, ox, oy, s } = n.piece;
      x.setTransform(pre.multiply(posed.mats.get(n.name)).scale(1 / s, 1 / s));
      if (cover) {
        x.globalCompositeOperation = 'source-over';
        x.globalAlpha = (1 - OVERLAP) * alpha;
        x.drawImage(white, -ox, -oy);
      }
      x.globalCompositeOperation = 'multiply';
      x.globalAlpha = alpha;
      x.drawImage(c, -ox, -oy);
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
  }

  return {
    ctx, F, W, H, u,
    get lamp() { return L; },
    lampAt,
    /** Starts a frame. `lamp` overrides the stage's lamp (x, y, rx, ry, power). */
    begin(time, { lamp: over = {} } = {}) {
      L = lampAt(time, over);
      tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'source-over';
      tx.globalAlpha = 1;
      tx.filter = 'none';
      tx.fillStyle = '#fff';
      tx.fillRect(0, 0, W, H);
    },
    /**
     * Puts a posed puppet or piece on the screen, in front of what is there. `lift` 0 is
     * pressed to the cloth; toward 1 it is held back toward the lamp: its shadow grows, softens
     * and pales, and hides nothing (light still comes round it). `alpha` fades it; `clip`
     * [x0, y0, x1, y1] keeps it inside a box (a piece rising from behind the ground strip).
     */
    puppet(posed, { lift = 0, alpha = 1, clip = null } = {}) {
      if (alpha <= 0.001) return;
      lift = clamp(lift);
      tx.save();
      if (clip) { tx.setTransform(1, 0, 0, 1, 0, 0); tx.beginPath(); tx.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]); tx.clip(); }
      if (lift <= 0.002) { pieces(tx, posed, new DOMMatrix(), alpha, true); tx.restore(); return; }
      const grow = 1 + 0.32 * lift, blur = lift * 3.2 * u;
      // the shadow grows away from the lamp: scaled about a point between the puppet and the flame
      const [a0, b0, a1, b1] = posed.box;
      const cx = lerp((a0 + a1) / 2, L.x, 0.3), cy = lerp((b0 + b1) / 2, L.y, 0.3);
      const pre = new DOMMatrix().translate(cx, cy).scale(grow, grow).translate(-cx, -cy);
      const p0 = pre.transformPoint(new DOMPoint(a0, b0)), p1 = pre.transformPoint(new DOMPoint(a1, b1));
      const m = blur * 2 + 4;
      const bx0 = Math.max(0, Math.floor(Math.min(p0.x, p1.x) - m)), by0 = Math.max(0, Math.floor(Math.min(p0.y, p1.y) - m));
      const bx1 = Math.min(W, Math.ceil(Math.max(p0.x, p1.x) + m)), by1 = Math.min(H, Math.ceil(Math.max(p0.y, p1.y) + m));
      if (bx1 <= bx0 || by1 <= by0) { tx.restore(); return; }
      // a soft shadow is drawn small and scaled up: the same picture, a fraction of the work
      const q = blur > 6 ? 0.5 : 1;
      const bw = Math.ceil((bx1 - bx0) * q), bh = Math.ceil((by1 - by0) * q);
      bx.setTransform(1, 0, 0, 1, 0, 0);
      bx.globalCompositeOperation = 'source-over';
      bx.globalAlpha = 1;
      bx.fillStyle = '#fff';
      bx.fillRect(0, 0, bw + 2, bh + 2);
      pieces(bx, posed, new DOMMatrix().scale(q, q).translate(-bx0, -by0).multiply(pre), 1, true);
      tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'multiply';
      // held back from the cloth the shadow is paler: less of the lamp is hidden
      tx.globalAlpha = alpha * (1 - 0.5 * lift);
      if (blur > 0.05) tx.filter = `blur(${(blur * q).toFixed(2)}px)`;
      tx.imageSmoothingEnabled = true;
      tx.drawImage(buffer, 0, 0, bw, bh, bx0, by0, bw / q, bh / q);
      tx.filter = 'none';
      tx.globalAlpha = 1;
      tx.globalCompositeOperation = 'source-over';
      tx.restore();
    },
    /**
     * Rods from grips down past the foot of the screen. `list`: [[x, y, lean], …] with lean the
     * slope (dx per dy) toward the puppeteer. Sharp at the puppet, softer and paler below.
     */
    rods(list, { alpha = 1, lift = 0, w = 0.32 } = {}) {
      if (alpha <= 0.001) return;
      tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'multiply';
      tx.lineCap = 'round';
      for (const [gx, gy, lean = 0] of list) {
        const ex = gx + lean * (H * 1.08 - gy), ey = H * 1.08;
        // a thin dark core near the grip, then wider, paler shadows lower down
        const layers = [[w * u, 0.8, 0, 0.5], [w * 2.4 * u, 0.26, 0.1, 1], [w * 4.4 * u, 0.14, 0.3, 1]];
        for (const [lw, a, from, to] of layers) {
          const sx = gx + (ex - gx) * from, sy = gy + (ey - gy) * from;
          const g = tx.createLinearGradient(gx, gy, ex, ey);
          const A = a * alpha * (1 - 0.5 * lift);
          g.addColorStop(0, `rgba(30, 18, 12, ${from > 0 ? 0 : A})`);
          g.addColorStop(Math.min(0.99, from + 0.08), `rgba(30, 18, 12, ${A})`);
          g.addColorStop(Math.max(Math.min(0.99, from + 0.09), to), `rgba(30, 18, 12, ${A * 0.55})`);
          g.addColorStop(1, `rgba(30, 18, 12, ${A * 0.4})`);
          tx.strokeStyle = g;
          tx.lineWidth = lw;
          tx.beginPath(); tx.moveTo(sx, sy); tx.lineTo(ex, ey); tx.stroke();
        }
      }
      tx.globalCompositeOperation = 'source-over';
    },
    /** Lights the cloth, multiplies all that was put on over it, lays the weave on top; `dim` darkens the lamp. */
    end({ dim = 0 } = {}) {
      lightCloth(L);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(T, 0, 0);
      ctx.drawImage(clothCanvas(W, H, seed), 0, 0);
      if (dim > 0) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(14, 6, 3, ${clamp(dim)})`; ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Eczar's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = "800 100px 'Eczar'";
  const m = c.measureText('H'), x = c.measureText('x'), a = c.measureText('Ag');
  metricsCache = { ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100, xh: x.actualBoundingBoxAscent / 100 };
  return metricsCache;
}

/** Where the first baseline sits inside a block of `size` px and `lh` line height (px from its top). */
export function baselineIn(size, lh) {
  const mt = metrics();
  return (lh * size - (mt.ascent + mt.descent) * size) / 2 + mt.ascent * size;
}

/** Where the cap height sits inside a block of `size` px and `lh` line height (px from its top). */
export function capTopIn(size, lh) {
  return baselineIn(size, lh) - metrics().cap * size;
}

/** Puts an absolutely placed element at (x, y) in its layer's px, optionally `w` wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(2)}px`;
  el.style.top = `${y.toFixed(2)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(2)}px`;
}

function lineGroups(el) {
  const lines = [];
  let top = null;
  for (const p of el.children) {
    const t = p.offsetTop;
    if (top === null || t > top + 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* dyed red), fits it if `fit` is given (fitText options: `max`,
 * `min` in vmin, `width` px, `lines`), then groups the words into lines (`.ln`). A last line of
 * one word takes the word before it along where that adds no line. Returns the lines.
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.ln')];
  delete el.dataset.source;
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln">${l.map(p => p.outerHTML).join(' ')}</span>`).join('');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.ln')];
}

/**
 * Presses type onto the screen the way a cut piece is brought to the cloth: each line comes out
 * of a large soft shadow, sharpening as it lands (from `at` over `dur`, lines a little apart), and
 * at `out` it is lifted off again (growing, softening, fading; last line first). The blur is
 * capped in vmin. Returns how present it is (0–1).
 */
export function press(el, time, { at = 0, dur = 0.7, out = 0, outDur = 0.5, gap = 0.12, u = 10 } = {}) {
  let parts = [...el.querySelectorAll(':scope > .ln')];
  if (!parts.length) {
    let run = el.querySelector(':scope > .run');
    if (!run) { run = document.createElement('span'); run.className = 'run'; run.append(...el.childNodes); el.append(run); }
    parts = [run];
  }
  const n = parts.length;
  let sum = 0;
  parts.forEach((p, i) => {
    const k = ramp(time, at + i * gap, dur, E.outCubic);
    const o = out > 0 ? ramp(time, out + (n - 1 - i) * 0.05, outDur, E.inCubic) : 0;
    const lifted = Math.max(1 - k, o);
    const vis = k * (1 - o);
    if (lifted <= 0.001) { p.style.filter = ''; p.style.transform = ''; p.style.opacity = ''; }
    else {
      p.style.filter = `blur(${(lifted * 0.9 * u).toFixed(2)}px)`;
      p.style.transform = `scale(${(1 + 0.1 * lifted).toFixed(4)})`;
      p.style.opacity = (Math.pow(vis, 0.8) * (1 - 0.35 * lifted)).toFixed(3);
    }
    sum += vis;
  });
  return sum / n;
}
