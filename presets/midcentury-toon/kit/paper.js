/**
 * midcentury-toon: the medium in code. A 1950s cartoon in the manner of the studios that broke
 * with round animation and of the classroom films of the time: flat colour shapes printed a
 * little off a thin charcoal line, fields painted with a dry brush on cream card, the tooth of
 * the paper over everything, a speck of dust on the print now and then, atomic stars,
 * boomerangs and kidney shapes, and a wipe of colour fields at the exit.
 *
 * A scene has one stage. `S.begin(time)` clears it, `S.plate(key, w, h, paint)` caches a painted
 * background, `S.draw(fn)` draws onto the frame, `S.end({ wipe })` lays the wipe, the dust and
 * the paper over the frame. Everything is drawn inside the canvas and seeded by the drawing,
 * never by a clock, so a frame is the same however it is reached. The lettering stays crisp.
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, RAD, E, held, drawingAt } from './rig.js';

export { clamp, lerp, hash, TAU, RAD, E, held, drawingAt };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The colours of the film (theme.css holds the same tokens). */
export const PAL = {
  paper: token('paper', '#f2e4c4'), ink: token('ink', '#2a2420'), mustard: token('mustard', '#dfa12a'),
  tomato: token('tomato', '#d6513a'), coral: token('coral', '#ea8c6c'), teal: token('teal', '#2a8a86'),
  aqua: token('aqua', '#8fcbbf'), olive: token('olive', '#8c9a3e'), sky: token('sky', '#a9cfd6'),
  navy: token('navy', '#2b4258'), board: token('board', '#34513f'), wood: token('wood', '#b47a45'),
  pink: token('pink', '#efb3a3'),
};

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
export const shade = (c, k = 0.22) => mix(c, '#3b2a24', k);
/** The lighter tone of a colour: toward the cream of the card. */
export const tint = (c, k = 0.3) => mix(c, '#fbf3df', k);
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
/** A value built once per key (plates, textures). */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

/**
 * A smooth path through points ([x, y] or [x, y, 1] for a sharp corner): Catmull-Rom spans as
 * cubic curves. `closed` closes it.
 */
export function path(pts, closed = true, tension = 1) {
  const P = new Path2D(), n = pts.length;
  if (n < 2) return P;
  const at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  P.moveTo(pts[0][0], pts[0][1]);
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = tension / 6;
    let c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    let c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    if (p1[2] || (!closed && i === 0)) c1 = [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3];
    if (p2[2] || (!closed && i === spans - 1)) c2 = [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3];
    P.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
export const poly = (pts, closed = true) => { const P = new Path2D(); pts.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); if (closed) P.closePath(); return P; };
export const circle = (x, y, r) => { const P = new Path2D(); P.arc(x, y, Math.max(0.01, r), 0, TAU); return P; };
export const oval = (x, y, rx, ry, a = 0) => { const P = new Path2D(); P.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU); return P; };
export const rect = (x, y, w, h) => { const P = new Path2D(); P.rect(x, y, w, h); return P; };
export const rounded = (x, y, w, h, r) => { const P = new Path2D(); P.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); return P; };

// ---------------------------------------------------------------- the print

/** The thin charcoal line round a shape (or along an open path). */
export function line(g, P, lw, col = PAL.ink) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
  g.stroke(P instanceof Path2D ? P : path(P, false));
}
/**
 * A shape as the period printed it: the flat colour `f` laid a little off the line (by `reg`, a
 * px offset), then the thin line `l` where the shape really is. `l: null` for a field with no
 * line, `f: null` for a line drawing.
 */
export function print(g, P, { f = null, l = PAL.ink, lw = 1, reg = [0, 0] } = {}) {
  const S = P instanceof Path2D ? P : path(P);
  if (f) { g.save(); g.translate(reg[0], reg[1]); g.fillStyle = f; g.fill(S); g.restore(); }
  if (l && lw > 0) line(g, S, lw, l);
  return S;
}
/**
 * A colour field painted with a dry brush (for plates; it is slow): the flat colour, then strokes
 * of a lighter and a darker tone along `angle` (degrees) where the brush ran dry, all inside the
 * shape. `box` [x, y, w, h] bounds the shape; `u` sizes the strokes; `amount` how many.
 */
export function field(g, P, col, R, { box, u = 10, angle = -8, amount = 1, light = 0.1, dark = 0.07 } = {}) {
  g.save();
  g.fillStyle = col; g.fill(P);
  g.clip(P);
  const [x, y, w, h] = box, a = angle * RAD, ca = Math.cos(a), sa = Math.sin(a);
  const n = Math.round(clamp((w * h) / (u * u) * 0.12 * amount, 6, 400));
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, py = y + R() * h, L = (6 + R() * 18) * u, lw = (0.6 + R() * R() * 2.6) * u;
    const up = R() < 0.55;
    g.strokeStyle = up ? rgba(tint(col, 0.5), light * (0.4 + R())) : rgba(shade(col, 0.5), dark * (0.4 + R()));
    g.lineWidth = lw;
    const bend = (R() - 0.5) * 0.6 * u;
    g.beginPath(); g.moveTo(px - ca * L / 2, py - sa * L / 2); g.quadraticCurveTo(px - sa * bend, py + ca * bend, px + ca * L / 2, py + sa * L / 2); g.stroke();
  }
  g.restore();
}
/** A rough-edged rectangle: the edge of a field cut with scissors or laid with a brush. */
export function roughRect(x, y, w, h, R, rough = 0.3, step = 40) {
  const pts = [], jit = () => (R() - 0.5) * rough;
  const nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step));
  for (let i = 0; i < nx; i++) pts.push([x + (w * i) / nx, y + jit()]);
  for (let i = 0; i < ny; i++) pts.push([x + w + jit(), y + (h * i) / ny]);
  for (let i = 0; i < nx; i++) pts.push([x + w - (w * i) / nx, y + h + jit()]);
  for (let i = 0; i < ny; i++) pts.push([x + jit(), y + h - (h * i) / ny]);
  return poly(pts);
}
/** A kidney: the period's favourite table, pool and palette shape. */
export function kidney(x, y, w, h, rot = 0) {
  const pts = [[-0.5, -0.1], [-0.36, -0.46], [-0.02, -0.42], [0.18, -0.2], [0.42, -0.4], [0.52, 0.02], [0.3, 0.44], [-0.2, 0.46], [-0.48, 0.24]];
  const c = Math.cos(rot), s = Math.sin(rot);
  return path(pts.map(([px, py]) => [x + (px * w) * c - (py * h) * s, y + (px * w) * s + (py * h) * c]), true, 1);
}
/** A boomerang: two tapered arms from a rounded elbow, `s` px across, turned by `rot`. */
export function boomerang(x, y, s, rot = 0) {
  const pts = [[-0.5, 0.18], [-0.1, -0.22], [0.02, -0.3], [0.14, -0.22], [0.5, 0.16], [0.44, 0.22], [0.02, -0.06], [-0.42, 0.24]];
  const c = Math.cos(rot), sn = Math.sin(rot);
  return path(pts.map(([px, py]) => [x + px * s * c - py * s * sn, y + px * s * sn + py * s * c]), true, 0.6);
}
/**
 * The atomic star: `n` long thin spikes and `n` short ones from a point, with a bead on the tip
 * of each long one; `r` px to the long tips. Filled in `col`, or drawn in line when `stroke` (px)
 * is given; `print` lays the colour a little off its line (pass the stage's `reg`).
 */
export function starburst(g, x, y, r, { n = 6, col = PAL.ink, rot = 0, bead = true, stroke = 0, print: off = null, line: lc = PAL.ink } = {}) {
  const P = new Path2D();
  for (let i = 0; i < 2 * n; i++) {
    const a = rot + (i / (2 * n)) * TAU, long = i % 2 === 0, len = long ? r : r * 0.46, wid = long ? r * 0.07 : r * 0.05;
    const c = Math.cos(a), s = Math.sin(a);
    P.moveTo(x - s * wid, y + c * wid); P.lineTo(x + c * len, y + s * len); P.lineTo(x + s * wid, y - c * wid); P.lineTo(x - c * wid * 1.5, y - s * wid * 1.5); P.closePath();
    if (bead && long) { P.moveTo(x + c * r + r * 0.075, y + s * r); P.arc(x + c * r, y + s * r, r * 0.075, 0, TAU); }
  }
  if (off) {
    g.save(); g.translate(off[0], off[1]); g.fillStyle = col; g.fill(P, 'nonzero'); g.restore();
    g.strokeStyle = lc; g.lineWidth = stroke || 1; g.lineJoin = 'round'; g.stroke(P);
  } else if (stroke) { g.strokeStyle = col; g.lineWidth = stroke; g.lineJoin = 'round'; g.stroke(P); }
  else { g.fillStyle = col; g.fill(P, 'nonzero'); }
}
/** A four-point twinkle, flat, `s` px from centre to tip. */
export function twinkle(g, x, y, s, col = PAL.paper, rot = 0) {
  const P = new Path2D();
  for (let k = 0; k < 8; k++) {
    const r = k % 2 ? s * 0.18 : s, a = rot + (k / 8) * TAU - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    k ? P.lineTo(px, py) : P.moveTo(px, py);
  }
  P.closePath();
  g.fillStyle = col; g.fill(P);
}
/** Twinkles that come and go round a point on threes: `n` in a ring of radius `r`. */
export function twinkles(g, x, y, r, s, time, { n = 4, seed = 'tw', col = PAL.paper } = {}) {
  const d = drawingAt(time, 8);
  for (let i = 0; i < n; i++) {
    const R = rng(`${seed}:${i}`), life = ((d + Math.floor(R() * 8)) % 8) / 8, k = Math.sin(Math.PI * life);
    if (k < 0.2) continue;
    const a = R() * TAU + Math.floor((d + i * 3) / 8) * 1.9, rr = r * (0.55 + 0.45 * R());
    twinkle(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr, s * (0.5 + 0.6 * k), col);
  }
}
/**
 * Rays from a point, alternating two colours: the sunburst behind a number or a title, in the
 * box [x, y, w, h]. `n` rays, `rot` turns them.
 */
export function rays(g, cx, cy, [x, y, w, h], a, b, { n = 24, rot = 0 } = {}) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = a; g.fillRect(x, y, w, h);
  const R = Math.hypot(w, h) * 1.2;
  g.fillStyle = b;
  for (let i = 0; i < n; i += 2) {
    const a0 = rot + (i / n) * TAU, a1 = rot + ((i + 1) / n) * TAU;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); g.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); g.closePath(); g.fill();
  }
  g.restore();
}
/** Speed lines behind a thing that snapped into place (on the drawing it lands): short strokes. */
export function zips(g, x, y, dx, dy, len, { n = 3, lw = 2, col = PAL.ink, gap = 10 } = {}) {
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * gap, l = len * (i % 2 ? 0.7 : 1);
    g.beginPath(); g.moveTo(x + nx * o, y + ny * o); g.lineTo(x + nx * o - ux * l, y + ny * o - uy * l); g.stroke();
  }
}

// ---------------------------------------------------------------- the paper and the print's wear

/**
 * The tooth of the card, one canvas a frame size: a soft mottle and a fine tooth round mid grey,
 * laid over the frame with `soft-light`, so it lightens and darkens without greying.
 */
function paperTex(W, H) {
  return cached(`paper:${W}x${H}`, () => {
    const c = canvas(W, H), p = c.getContext('2d');
    // the mottle: a few hundred soft blots, warmer and cooler
    const R = rng('paper-mottle');
    p.fillStyle = 'rgb(128,128,128)'; p.fillRect(0, 0, W, H);
    const m = Math.min(W, H);
    for (let i = 0; i < 220; i++) {
      const x = R() * W, y = R() * H, r = (0.04 + R() * 0.12) * m, v = R() < 0.5 ? 255 : 0;
      const G = p.createRadialGradient(x, y, 0, x, y, r);
      G.addColorStop(0, `rgba(${v},${v},${v},${0.035 + R() * 0.03})`); G.addColorStop(1, `rgba(${v},${v},${v},0)`);
      p.fillStyle = G; p.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // the tooth: noise at a third of the size, drawn up soft
    const s = 3, tw = Math.ceil(W / s), th = Math.ceil(H / s), t = canvas(tw, th), tp = t.getContext('2d');
    const img = tp.createImageData(tw, th), d = img.data, N = rng('paper-tooth');
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (N() - 0.5) * 70; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    tp.putImageData(img, 0, 0);
    p.globalAlpha = 0.55; p.imageSmoothingEnabled = true; p.drawImage(t, 0, 0, W, H); p.globalAlpha = 1;
    // fibres: a few short pale and dark hairs pressed into the card
    p.lineCap = 'round';
    for (let i = 0; i < 160; i++) {
      const x = R() * W, y = R() * H, a = R() * TAU, L = (0.3 + R() * 0.9) * m / 100;
      p.strokeStyle = R() < 0.6 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)'; p.lineWidth = m / 1100;
      p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + Math.cos(a + 1) * L * 0.5, y + Math.sin(a + 1) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); p.stroke();
    }
    return c;
  });
}
/** Dust on the print, new on every drawing (12 a second): a few specks, a hair now and then. */
function dust(g, S, time) {
  const { W, H, u } = S, d = drawingAt(time, 12), R = rng(`dust:${S.seed}:${d}`);
  const n = Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = R() * H, r = (0.08 + R() * 0.22) * u;
    g.fillStyle = R() < 0.7 ? rgba(PAL.ink, 0.5) : rgba('#fffaf0', 0.6);
    g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.4), R() * TAU, 0, TAU); g.fill();
  }
  if (R() < 0.05) {
    const x = R() * W, y = R() * H, L = (3 + R() * 5) * u, a = R() * TAU;
    g.strokeStyle = rgba(PAL.ink, 0.42); g.lineWidth = 0.12 * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * 0.4, y - L * 0.3, x + Math.cos(a) * L * 0.6, y + Math.sin(a) * L * 0.6, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.5); g.stroke();
  }
}

// ---------------------------------------------------------------- the wipe

const SLANT = 17 * RAD;
const BANDS = () => [PAL.mustard, PAL.tomato, PAL.teal, PAL.paper];
/**
 * The exit: four colour fields slide in from the right one after the other over 0.6 s from
 * `out`, on twos, with a slanted brushed edge; the last, the cream card, covers the picture.
 * `cols` swaps the four colours. Returns { edges, p } (the leading edge of each band, px at mid
 * height) or null before.
 */
export function wipeOf(S, time, { out = 0, cols = null } = {}) {
  if (!(out > 0) || time < out) return null;
  const { W, H } = S, sl = H * Math.tan(SLANT), p = clamp((held(time, 12) - out) / 0.6);
  const edges = BANDS().map((_, i) => {
    const q = clamp((p - i * 0.1) / 0.7);
    return lerp(W + sl / 2 + 2, -sl / 2 - 2, E.inOutCubic(q));
  });
  return { edges, p, sl, cols };
}
/** The x of a band's edge at height y. */
const edgeAt = (e, y, H, sl) => e + (y / H - 0.5) * sl;
function bands(g, S, w) {
  const { W, H, u } = S, cols = w.cols || BANDS();
  w.edges.forEach((e, i) => {
    if (e >= W + w.sl / 2) return;
    const R = rng(`band:${i}`), pts = [];
    for (let k = 0; k <= 12; k++) { const y = (H * k) / 12; pts.push([edgeAt(e, y, H, w.sl) + (k % 12 ? (R() - 0.5) * 0.8 * u : 0), y]); }
    pts.push([W + 4, H], [W + 4, 0]);
    g.fillStyle = cols[i]; g.fill(poly(pts));
  });
}
/** The polygon (CSS px) of the picture still uncovered by the wipe, for the lettering's clip. */
export function uncovered(S, w) {
  const { H } = S, e = w.edges[0];
  return `polygon(-10px -10px, ${edgeAt(e, -10, H, w.sl).toFixed(1)}px -10px, ${edgeAt(e, H + 10, H, w.sl).toFixed(1)}px ${H + 10}px, -10px ${H + 10}px)`;
}

// ---------------------------------------------------------------- the stage

/**
 * The stage of one scene: `cv` the picture, `type` (optional) the HTML lettering over it. `F`
 * tells the format (wide, tall, square), `u` is 1 vmin in px, `reg` how far the colour sits off
 * the line (px).
 */
export function stage(cv, { width: W, height: H, seed = 'film', type = null } = {}) {
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  let time = 0;
  const S = {
    W, H, F, u, g, cv, seed, type, reg: [0.42 * u, 0.3 * u], lw: Math.max(1.4, 0.2 * u),
    get time() { return time; },
    /** Starts a frame on the cream card. */
    begin(t) {
      time = t;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.fillStyle = PAL.paper; g.fillRect(0, 0, W, H);
      return S;
    },
    /** A painted plate, `w` x `h` px, painted once by `paint(g, R)` and cached under `key`. */
    plate(key, w, h, paint) {
      return cached(`plate:${seed}:${key}:${Math.round(w)}x${Math.round(h)}`, () => {
        const c = canvas(w, h), p = c.getContext('2d');
        p.lineJoin = 'round'; p.lineCap = 'round';
        p.fillStyle = PAL.paper; p.fillRect(0, 0, w, h);
        paint(p, rng(`${seed}:${key}`));
        return c;
      });
    },
    /** Draws onto the frame in frame px. */
    draw(fn) { g.save(); fn(g); g.restore(); return S; },
    /**
     * Ends the frame: dust on the print (`dust` 0 for none), the colour fields of the wipe when
     * `wipe` (from wipeOf) is given, then the tooth of the paper over all of it.
     */
    end({ wipe = null, dust: dirt = 1 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      if (dirt) dust(g, S, time);
      if (wipe) bands(g, S, wipe);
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
