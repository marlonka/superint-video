/**
 * comic-history: the medium in code. A history cartoon made of paper on a table: a printed map
 * with water lines along its coasts, territories torn out of it with a white fibrous edge and
 * pasted down again with tape, cards of cream stock, speech bubbles of white paper, push pins, and
 * jointed paper puppets that lie on the map and cast a soft shadow on it.
 *
 * A scene has one stage. `S.begin(time)` clears it, `S.draw(fn)` draws onto the frame,
 * `S.end({ wipe })` lays the exit wipe and the tooth of the paper over the frame. Everything is
 * drawn inside the canvas and seeded by the drawing, never by a clock, so a frame is the same
 * however it is reached. The lettering stays crisp in HTML over it.
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, RAD, E, held, drawingAt, noise1 } from './rig.js';

export { clamp, lerp, hash, TAU, RAD, E, held, drawingAt, noise1 };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The colours of the table (theme.css holds the same tokens). */
export const PAL = {
  sea: token('sea', '#9dbfc4'), seaLine: token('sea-line', '#5f8f99'), ink: token('ink', '#2b2622'),
  cream: token('cream', '#f3e8cf'), paper: token('paper', '#fbf6ea'), kraft: token('kraft', '#8f6a46'),
  skin: token('skin', '#f1c7a1'), cheek: token('cheek', '#e8907c'), brass: token('brass', '#e2b23f'),
  red: token('red', '#c4473a'), blue: token('blue', '#3f6fa5'), green: token('green', '#4d8a4e'),
  gold: token('gold', '#d8a33a'), purple: token('purple', '#7c5aa3'), orange: token('orange', '#d97a3c'),
  slate: token('slate', '#5a6470'), teal: token('teal', '#2f8c8a'), pink: token('pink', '#d9708f'),
  brown: token('brown', '#9a6a43'),
  land: [token('land-0', '#ead2a0'), token('land-1', '#cfd8a8'), token('land-2', '#ebc3aa'), token('land-3', '#d7cadb'), token('land-4', '#e6deba')],
};
/** The colours a side of a story can take, by name (English and German). */
export const SIDES = {
  red: 'red', rot: 'red', blue: 'blue', blau: 'blue', green: 'green', grün: 'green', gruen: 'green',
  gold: 'gold', gelb: 'gold', yellow: 'gold', purple: 'purple', lila: 'purple', violett: 'purple',
  orange: 'orange', slate: 'slate', grau: 'slate', grey: 'slate', gray: 'slate', teal: 'teal', petrol: 'teal',
  pink: 'pink', rosa: 'pink', brown: 'brown', braun: 'brown',
};
/** A side's colour from its name ('' when it is none). */
export const sideColour = name => { const k = SIDES[String(name || '').trim().toLowerCase()]; return k ? PAL[k] : ''; };

// ---------------------------------------------------------------- small helpers

export function rgb(hex) {
  if (hex.startsWith('rgb')) return hex.match(/[\d.]+/g).slice(0, 3).map(Number);
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
/** A colour between two colours. */
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; }
/** The darker tone of a colour: toward a warm umber, never grey. */
export const shade = (c, k = 0.22) => mix(c, '#2e2119', k);
/** The lighter tone of a colour: toward the cream of the card. */
export const tint = (c, k = 0.3) => mix(c, '#fbf6ea', k);
/** A seeded generator of numbers in [0, 1) (mulberry32). */
export function rng(seed) {
  let a = (Math.floor(random(String(seed), 0) * 2 ** 32) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
const store = new Map();
/** A value built once per key (paths, textures, torn edges). */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

/**
 * A smooth path through points ([x, y] or [x, y, 1] for a sharp corner): Catmull-Rom spans as
 * cubic curves. `closed` closes it.
 */
export function path(pts, closed = true, tension = 1) {
  const P = new Path2D(), n = pts.length;
  if (n < 2) return P;
  const at = i => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  P.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    if (p1[2] || p2[2]) { P.lineTo(p2[0], p2[1]); continue; }
    const t = tension / 6;
    P.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
export const poly = (pts, closed = true) => { const P = new Path2D(); pts.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); if (closed) P.closePath(); return P; };
export const circle = (x, y, r) => { const P = new Path2D(); P.arc(x, y, Math.max(0.01, r), 0, TAU); return P; };
export const oval = (x, y, rx, ry, a = 0) => { const P = new Path2D(); P.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU); return P; };
export const rounded = (x, y, w, h, r) => { const P = new Path2D(); P.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); return P; };

/** Runs `fn` with a soft shadow under what it draws: `d` the offset (px, down and right), `b` the blur. */
export function shadowed(g, fn, { d = 4, b = 6, a = 0.32, col = '#2a1a10' } = {}) {
  g.save();
  g.shadowColor = rgba(col, a); g.shadowBlur = b; g.shadowOffsetX = d * 0.7; g.shadowOffsetY = d;
  fn(g);
  g.restore();
}

// ---------------------------------------------------------------- torn paper

/**
 * A torn edge along a ring of points (closed) or a run (open): resampled every `step` and pushed
 * in and out along its normal by `amp` with a seeded noise that follows the length of the edge,
 * so the same edge tears the same way at any scale. Returns the new points.
 */
export function jag(pts, { seed = 'tear', amp = 1, step = 2, closed = true, fine = 0.45 } = {}) {
  const n = pts.length;
  if (n < 2) return pts.slice();
  const out = [];
  const seg = closed ? n : n - 1;
  let s = 0;
  const key = String(seed);
  const rough = len => amp * (0.62 * noise1(len / (step * 5.5), key) + fine * (hash(key, Math.round(len / step)) - 0.5) * 2);
  for (let i = 0; i < seg; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < 1e-9) continue;
    const nx = dy / L, ny = -dx / L;
    const m = Math.max(1, Math.round(L / step));
    for (let j = 0; j < m; j++) {
      const t = j / m, d = rough(s + L * t);
      out.push([a[0] + dx * t + nx * d, a[1] + dy * t + ny * d]);
    }
    s += L;
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}

/** A push pin seen from above: a glossy head in `col` and its shadow on the paper. */
export function pin(g, x, y, r, col = PAL.red, { lift = 0 } = {}) {
  const sd = r * (0.55 + lift * 1.6);
  g.fillStyle = `rgba(40, 24, 14, ${0.32 - lift * 0.12})`;
  g.beginPath(); g.ellipse(x + sd * 0.9, y + sd, r * (1.02 + lift * 0.3), r * (0.96 + lift * 0.3), 0, 0, TAU); g.fill();
  const G = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  G.addColorStop(0, tint(col, 0.55)); G.addColorStop(0.45, col); G.addColorStop(1, shade(col, 0.35));
  g.fillStyle = G; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(x - r * 0.38, y - r * 0.42, r * 0.24, r * 0.16, -0.6, 0, TAU); g.fill();
}

/**
 * A card of cream stock, `w` x `h` px at (x, y) (its top left before it is turned by `rot` about
 * its centre), with a soft shadow, the edge cut a little unevenly, and a double rule round it with
 * `rule`. Returns its centre.
 */
export function card(g, x, y, w, h, { rot = 0, col = PAL.cream, rule = false, ruleCol = PAL.ink, seed = 'card', lift = 0, u = 10, torn = false } = {}) {
  const cx = x + w / 2, cy = y + h / 2;
  g.save();
  g.translate(cx, cy); g.rotate(rot);
  const P = torn ? poly(jag([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], { seed, amp: 0.32 * u, step: 0.6 * u })) : cutRect(w, h, seed, u);
  shadowed(g, p => { p.fillStyle = col; p.fill(P); }, { d: (0.5 + 1.4 * lift) * u, b: (0.7 + 1.8 * lift) * u, a: 0.3 - 0.06 * lift });
  g.fillStyle = col; g.fill(P);
  if (rule) {
    const m = 0.9 * u, m2 = 1.35 * u;
    g.strokeStyle = rgba(ruleCol, 0.85);
    g.lineWidth = Math.max(1, 0.26 * u); g.strokeRect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m);
    g.lineWidth = Math.max(0.8, 0.1 * u); g.strokeRect(-w / 2 + m2, -h / 2 + m2, w - 2 * m2, h - 2 * m2);
  }
  g.restore();
  return [cx, cy];
}
/** A rectangle cut with scissors: the corners a hair off square. */
export function cutRect(w, h, seed = 'cut', u = 10) {
  const R = rng(`cut:${seed}`), j = () => (R() - 0.5) * 0.35 * u;
  return poly([[-w / 2 + j(), -h / 2 + j()], [w / 2 + j(), -h / 2 + j()], [w / 2 + j(), h / 2 + j()], [-w / 2 + j(), h / 2 + j()]]);
}

// ---------------------------------------------------------------- the paper over everything

/**
 * The tooth of the paper, one canvas a frame size: a soft mottle, a fine tooth and a few fibres
 * round mid grey, laid over the frame with `soft-light`, so every colour takes the paper.
 */
function paperTex(W, H) {
  return cached(`paper:${W}x${H}`, () => {
    const c = canvas(W, H), p = c.getContext('2d');
    const R = rng('paper-mottle');
    p.fillStyle = 'rgb(128,128,128)'; p.fillRect(0, 0, W, H);
    const m = Math.min(W, H);
    for (let i = 0; i < 260; i++) {
      const x = R() * W, y = R() * H, r = (0.03 + R() * 0.1) * m, v = R() < 0.5 ? 255 : 0;
      const G = p.createRadialGradient(x, y, 0, x, y, r);
      G.addColorStop(0, `rgba(${v},${v},${v},${0.04 + R() * 0.035})`); G.addColorStop(1, `rgba(${v},${v},${v},0)`);
      p.fillStyle = G; p.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const s = 2, tw = Math.ceil(W / s), th = Math.ceil(H / s), t = canvas(tw, th), tp = t.getContext('2d');
    const img = tp.createImageData(tw, th), d = img.data, N = rng('paper-tooth');
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (N() - 0.5) * 64; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    tp.putImageData(img, 0, 0);
    p.globalAlpha = 0.5; p.imageSmoothingEnabled = true; p.drawImage(t, 0, 0, W, H); p.globalAlpha = 1;
    p.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = R() * W, y = R() * H, a = R() * TAU, L = (0.3 + R() * 1.1) * m / 100;
      p.strokeStyle = R() < 0.6 ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.14)'; p.lineWidth = m / 1000;
      p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + Math.cos(a + 1) * L * 0.5, y + Math.sin(a + 1) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); p.stroke();
    }
    return c;
  });
}

// ---------------------------------------------------------------- the wipe

const WIPE = () => [PAL.red, PAL.cream];
/**
 * The exit: two sheets slide in from the right over 0.7 s from `out`, on twos, each with a torn
 * leading edge and a shadow ahead of it: the red one, then the cream one that covers the
 * picture. `cols` swaps the colours. Returns { edges, p } (the leading edge of each sheet, px) or
 * null before.
 */
export function wipeOf(S, time, { out = 0, cols = null } = {}) {
  if (!(out > 0) || time < out) return null;
  const { W, u } = S, p = clamp((held(time, 12) - out) / 0.7);
  const edges = WIPE().map((_, i) => {
    const q = clamp((p - i * 0.16) / 0.78);
    return lerp(W + 4 * u, -4 * u, E.inOutCubic(q));
  });
  return { edges, p, cols };
}
function sheets(g, S, w) {
  const { W, H, u } = S, cols = w.cols || WIPE();
  w.edges.forEach((e, i) => {
    if (e >= W + 3 * u) return;
    const run = [];
    for (let k = 0; k <= 24; k++) run.push([e + Math.sin(k * 1.7 + i) * 0.5 * u, (H * k) / 24]);
    const edge = jag(run, { seed: `sheet:${i}`, amp: 0.7 * u, step: 0.8 * u, closed: false });
    const P = poly([[W + 10, -10], [edge[0][0], -10], ...edge, [edge[edge.length - 1][0], H + 10], [W + 10, H + 10]]);
    shadowed(g, p => { p.fillStyle = cols[i]; p.fill(P); }, { d: 0, b: 2.4 * u, a: 0.4 });
    g.save(); g.shadowColor = 'rgba(40,24,14,0.35)'; g.shadowBlur = 1.6 * u; g.shadowOffsetX = -0.8 * u; g.fillStyle = cols[i]; g.fill(P); g.restore();
    // the white fibres of the torn edge
    g.strokeStyle = 'rgba(251, 246, 234, 0.9)'; g.lineWidth = 0.5 * u; g.lineJoin = 'round';
    g.stroke(poly(edge, false));
  });
}
/** The polygon (CSS px) of the picture still uncovered by the wipe, for the lettering's clip. */
export function uncovered(S, w) {
  const { H, u } = S, e = w.edges[0] - 1.2 * u;
  return `polygon(-10px -10px, ${e.toFixed(1)}px -10px, ${e.toFixed(1)}px ${H + 10}px, -10px ${H + 10}px)`;
}

// ---------------------------------------------------------------- the stage

/**
 * The stage of one scene: `cv` the picture, `type` (optional) the HTML lettering over it. `F`
 * tells the format (wide, tall, square), `u` is 1 vmin in px.
 */
export function stage(cv, { width: W, height: H, seed = 'film', type = null } = {}) {
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  let time = 0;
  const S = {
    W, H, F, u, g, cv, seed, type,
    get time() { return time; },
    /** Starts a frame on the sea. */
    begin(t) {
      time = t;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
      g.fillStyle = PAL.sea; g.fillRect(0, 0, W, H);
      return S;
    },
    /** Draws onto the frame in frame px. */
    draw(fn) { g.save(); fn(g); g.restore(); return S; },
    /** Ends the frame: the sheets of the wipe when `wipe` (from wipeOf) is given, then the tooth of the paper. */
    end({ wipe = null } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      if (wipe) sheets(g, S, wipe);
      g.globalCompositeOperation = 'soft-light'; g.drawImage(paperTex(W, H), 0, 0);
      g.globalCompositeOperation = 'source-over';
      return S;
    },
  };
  return S;
}

// ---------------------------------------------------------------- type

/** Places an absolutely positioned element at (x, y) px, optionally `w` px wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(1)}px`;
}
