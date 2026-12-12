/**
 * manga-panels: the medium in code. A manga page printed in one ink on off-white paper and
 * brought to life: panels with ruled borders and white gutters, flat paper and solid black,
 * greys only as screentone (dots at 45°, line tones, dot gradations), speed lines, focus lines
 * and flashes drawn in ink, sound effects lettered by hand, balloons and caption boxes.
 *
 * A scene has one stage. `S.begin(time)` lays the paper, `S.panel(rect, fn, {cam})` draws one
 * panel's picture clipped to its frame (world px with the origin at the panel's centre) and rules
 * its border, `S.end()` lays the paper's fibres over everything. Tones are CanvasPatterns from
 * `tone(darkness)`; fill through `fillTone()` (or `cel()`) so the dots keep their printed size
 * whatever the drawing's scale. Nothing here is random at run time: every cycle is seeded per
 * drawing.
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, E, held, drawingAt } from './rig.js';

export { clamp, lerp, hash, TAU, E, held, drawingAt };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
export const INK = token('ink', '#17140f');
export const PAPER = token('paper', '#f6f2e9');

// ---------------------------------------------------------------- small helpers

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
export function rng(seed) {
  let s = Math.floor(random(String(seed), 0) * 2 ** 31) || 1;
  return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
}
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
const store = new Map();
/** A value built once per key (plates, patterns, cut shapes). */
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
export const circle = (x, y, r) => { const P = new Path2D(); P.arc(x, y, r, 0, TAU); return P; };
export const oval = (x, y, rx, ry, a = 0) => { const P = new Path2D(); P.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU); return P; };
/** A band along a spine whose width at u (0 → 1) is `w(u)`; closed outline. */
export function ribbon(spine, w) {
  const L = [], R = [], n = spine.length;
  // Pressure follows distance along the stroke, independent of how densely
  // a curve happened to be sampled near a corner.
  const lengthAt = [0];
  for (let i = 1; i < n; i++) {
    lengthAt.push(lengthAt[i - 1] + Math.hypot(spine[i][0] - spine[i - 1][0], spine[i][1] - spine[i - 1][1]));
  }
  const length = lengthAt[n - 1] || 1;
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = w(lengthAt[i] / length) / 2;
    L.push([spine[i][0] - dy * h, spine[i][1] + dx * h]);
    R.push([spine[i][0] + dy * h, spine[i][1] - dx * h]);
  }
  return L.concat(R.reverse());
}

/** A spine that flutters in the wind from (x, y) along angle `a` (radians): a wave travelling to the tip. */
export function flutter(x, y, a, len, n, amp, waves, phase, droop = 0) {
  const out = [], c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), d = u * len;
    const off = Math.sin(u * waves * TAU - phase) * amp * u ** 0.8 + droop * u * u;
    out.push([x + c * d - s * off, y + s * d + c * off]);
  }
  return out;
}
export const crescent = (P, d) => { const Q = new Path2D(); Q.addPath(P); Q.addPath(P, new DOMMatrix().translate(d[0], d[1])); return Q; };

// ---------------------------------------------------------------- screentone

let CELL = 7;
/** Sets the printed size of a tone's dot cell in px (the stage does this from the frame size). */
export const setCell = px => { CELL = Math.max(3, px); };
/**
 * A screentone of `d` (0 paper … 1 ink) as a CanvasPattern: round dots on a 45° screen that
 * close into white holes past half, or `kind: 'line'` parallel lines at 45°. 0 and 1 give the
 * plain colours.
 */
export function tone(d, { kind = 'dot', cell = CELL } = {}) {
  if (d <= 0.02) return PAPER;
  if (d >= 0.98) return INK;
  const q = Math.round(d * 40) / 40;
  return cached(`tone:${kind}:${q}:${cell.toFixed(2)}`, () => {
    const p = Math.max(4, Math.round(cell * Math.SQRT2));
    const c = canvas(p, p), g = c.getContext('2d');
    if (kind === 'line') {
      g.fillStyle = PAPER; g.fillRect(0, 0, p, p);
      g.strokeStyle = INK; g.lineWidth = q * p / Math.SQRT2; g.lineCap = 'square';
      for (const o of [-p, 0, p]) { g.beginPath(); g.moveTo(o, p); g.lineTo(o + p, 0); g.stroke(); }
    } else {
      const inv = q > 0.5, cov = inv ? 1 - q : q, r = p * Math.sqrt(cov / (2 * Math.PI));
      g.fillStyle = inv ? INK : PAPER; g.fillRect(0, 0, p, p);
      g.fillStyle = inv ? PAPER : INK;
      for (const [x, y] of [[0, 0], [p, 0], [0, p], [p, p], [p / 2, p / 2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    const pat = g.createPattern(c, 'repeat'); pat.tone = true;
    return pat;
  });
}
/** Makes a tone pattern keep its printed size under the context's current scale. */
export function fit(g, style) {
  if (style && style.tone) {
    // A sheet of screentone has one angle and phase across the printed page.
    // Cancel translations, rotations and flips as well as actor scale.
    const m = g.getTransform();
    if (Math.abs(m.a * m.d - m.b * m.c) > 1e-10) style.setTransform(m.inverse());
  }
  return style;
}
/** Fills a shape with a tone (or a colour). */
export function fillTone(g, shape, d) { g.fillStyle = fit(g, typeof d === 'number' ? tone(d) : d); g.fill(shape instanceof Path2D ? shape : path(shape)); }
/**
 * A dot gradation over a rectangle (the tone a printer would cut from a gradation sheet): dots
 * on the 45° screen growing from darkness `d0` at one end to `d1` at the other along `axis`
 * ('y' top to bottom, 'x' left to right, or a radial {cx, cy, r}). Drawn dot by dot once into a
 * cached plate of that size, then copied.
 */
export function gradTone(g, x, y, w, h, d0, d1, { axis = 'y', cell = CELL, ease = t => t } = {}) {
  const cw = Math.max(1, Math.ceil(w)), ch = Math.max(1, Math.ceil(h));
  const ax = typeof axis === 'string' ? axis : `${(axis.cx - x).toFixed(0)},${(axis.cy - y).toFixed(0)},${axis.r.toFixed(0)}`;
  const plate = cached(`grad:${cw}x${ch}:${d0}:${d1}:${ax}:${cell.toFixed(2)}:${ease}`, () => {
    const c = canvas(cw, ch), q = c.getContext('2d');
    const A = typeof axis === 'string' ? axis : { cx: axis.cx - x, cy: axis.cy - y, r: axis.r };
    dots(q, cw, ch, d0, d1, A, cell, ease);
    return c;
  });
  g.drawImage(plate, x, y, w, h);
}
function dots(g, w, h, d0, d1, axis, cell, ease) {
  const p = cell * Math.SQRT2, x = 0, y = 0;
  g.fillStyle = INK;
  const at = (px, py) => {
    let t;
    if (axis === 'y') t = (py - y) / h; else if (axis === 'x') t = (px - x) / w;
    else t = Math.hypot(px - axis.cx, py - axis.cy) / axis.r;
    return lerp(d0, d1, ease(clamp(t)));
  };
  // dots below half; above half the gaps are drawn as paper holes on ink
  for (let j = -1, yy = y - p; yy < y + h + p; j++, yy += p / 2) {
    const off = (j & 1) ? p / 2 : 0;
    for (let xx = x - p + off; xx < x + w + p; xx += p) {
      const d = at(xx, yy);
      if (d <= 0.01) continue;
      if (d < 0.5) { const r = p * Math.sqrt(d / (2 * Math.PI)); g.beginPath(); g.arc(xx, yy, r, 0, TAU); g.fill(); }
      else { g.fillRect(xx - p / 2, yy - p / 4, p, p / 2 + 0.6); }
    }
  }
  // the holes in the dark half
  g.fillStyle = PAPER;
  for (let j = -1, yy = y - p + p / 4; yy < y + h + p; j++, yy += p / 2) {
    const off = (j & 1) ? 0 : p / 2;
    for (let xx = x - p + off; xx < x + w + p; xx += p) {
      const d = at(xx, yy);
      if (d < 0.5 || d >= 0.99) continue;
      const r = p * Math.sqrt((1 - d) / (2 * Math.PI)); g.beginPath(); g.arc(xx, yy, r, 0, TAU); g.fill();
    }
  }
}

// ---------------------------------------------------------------- ink shapes

/**
 * One inked shape: the fill `f` (paper, ink, a tone or a darkness number), the shadow `s` as the
 * crescent the shape leaves shifted by `so` or as extra shapes `sh`, a highlight `h` the same
 * way (`ho`, `hi`), `inside(g, P)` for marks clipped to the shape, then the line `l` of width
 * `lw`. Returns the Path2D.
 */
export function cel(g, shape, o) {
  const P = shape instanceof Path2D ? shape : path(shape);
  const st = v => fit(g, typeof v === 'number' ? tone(v) : v);
  if (o.f !== undefined && o.f !== null) { g.fillStyle = st(o.f); g.fill(P); }
  const any = o.so || o.ho || o.sh || o.hi || o.inside;
  if (any) {
    g.save(); g.clip(P);
    if (o.so && o.s !== undefined) { g.fillStyle = st(o.s); g.fill(crescent(P, o.so), 'evenodd'); }
    if (o.sh && o.s !== undefined) { g.fillStyle = st(o.s); for (const x of o.sh) g.fill(x instanceof Path2D ? x : path(x)); }
    if (o.ho && o.h !== undefined) { g.fillStyle = st(o.h); g.fill(crescent(P, o.ho), 'evenodd'); }
    if (o.hi && o.h !== undefined) { g.fillStyle = st(o.h); for (const x of o.hi) g.fill(x instanceof Path2D ? x : path(x)); }
    if (o.inside) o.inside(g, P);
    g.restore();
  }
  if (o.l) { g.strokeStyle = o.l; g.lineWidth = o.lw || 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(P); }
  return P;
}
/** An ink line along points (open), or a Path2D. */
export function stroke(g, pts, col = INK, lw = 2, closed = false) {
  const P = pts instanceof Path2D ? pts : path(pts, closed);
  g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(P);
  return P;
}
/** A pen stroke that swells in the middle and tapers to points: the inker's line. */
export function taper(g, pts, w, col = INK) {
  if (pts.length < 2) return;
  const sp = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6; sp.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]); }
  sp.push(pts[pts.length - 1]);
  g.fillStyle = col; g.fill(poly(ribbon(sp, u => w * Math.sin(Math.PI * u) ** 0.63 * (1.18 - 0.36 * u))));
}

// ---------------------------------------------------------------- effects drawn in ink

/** Speed lines across a rectangle at angle `a`: tapered strokes, three drawings on twos. */
export function speedLines(g, x, y, w, h, { a = 0, n = 70, seed = 'sl', time = 0, width = 1, clear = null, col = INK } = {}) {
  const R = rng(`${seed}:${drawingAt(time, 12) % 3}`);
  const cx = x + w / 2, cy = y + h / 2, L = Math.hypot(w, h);
  const ca = Math.cos(a), sa = Math.sin(a);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) {
    const off = (R() - 0.5) * L, len = L * (0.25 + R() * 0.6), s0 = (R() - 0.5) * L * 0.9;
    const ww = (1 + R() * 3.2) * width;
    if (clear && Math.abs(off - clear[0]) < clear[1] * (0.6 + R() * 0.6)) continue;
    const p0 = [cx + ca * s0 - sa * off, cy + sa * s0 + ca * off], p1 = [p0[0] + ca * len, p0[1] + sa * len];
    taper(g, [p0, p1], ww, col);
  }
  g.restore();
}
/**
 * Focus lines: wedges from the frame toward a point, leaving a clear ellipse round it (`rx`,
 * `ry`), three drawings on twos.
 */
export function focusLines(g, cx, cy, { rx = 200, ry = 150, r1 = 3000, n = 140, seed = 'fl', time = 0, width = 1, col = INK } = {}) {
  const R = rng(`${seed}:${drawingAt(time, 12) % 3}`);
  g.save(); g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, w = (0.004 + R() * 0.016) * width, k = 1 + R() * 0.7;
    const x0 = cx + Math.cos(a) * rx * k, y0 = cy + Math.sin(a) * ry * k;
    g.beginPath(); g.moveTo(x0, y0);
    g.lineTo(cx + Math.cos(a - w) * r1, cy + Math.sin(a - w) * r1); g.lineTo(cx + Math.cos(a + w) * r1, cy + Math.sin(a + w) * r1);
    g.fill();
  }
  g.restore();
}
/** A flash: black spikes all round a white burst (the shock of a reveal), one drawing per two frames. */
export function flash(g, cx, cy, { r0 = 120, r1 = 600, n = 48, seed = 'fx', time = 0, col = INK } = {}) {
  const R = rng(`${seed}:${drawingAt(time, 12) % 3}`);
  g.save(); g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = (i + R() * 0.6) / n * TAU, len = r0 + (r1 - r0) * (0.45 + R() * 0.55), w = (0.25 + R() * 0.35) * TAU / n;
    g.beginPath();
    g.moveTo(cx + Math.cos(a - w) * r1 * 1.6, cy + Math.sin(a - w) * r1 * 1.6);
    g.lineTo(cx + Math.cos(a) * (r1 * 1.6 - len), cy + Math.sin(a) * (r1 * 1.6 - len));
    g.lineTo(cx + Math.cos(a + w) * r1 * 1.6, cy + Math.sin(a + w) * r1 * 1.6);
    g.fill();
  }
  g.restore();
}
/** A sweat drop (s px tall) with its highlight. */
export function sweat(g, x, y, s) {
  const P = path([[x, y - s * 0.5, 1], [x + s * 0.32, y + s * 0.12], [x, y + s * 0.5], [x - s * 0.32, y + s * 0.12]]);
  g.fillStyle = PAPER; g.fill(P); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.08); g.stroke(P);
  g.fillStyle = INK; g.fill(oval(x + s * 0.1, y + s * 0.18, s * 0.06, s * 0.12, -0.4));
}
/** A four-pointed sparkle, `k` 0–1 open. */
export function sparkle(g, x, y, r, k = 1, col = INK, fill = PAPER) {
  if (k <= 0) return;
  const s = r * k, P = new Path2D();
  P.moveTo(x, y - s); P.quadraticCurveTo(x + s * 0.1, y - s * 0.1, x + s, y); P.quadraticCurveTo(x + s * 0.1, y + s * 0.1, x, y + s);
  P.quadraticCurveTo(x - s * 0.1, y + s * 0.1, x - s, y); P.quadraticCurveTo(x - s * 0.1, y - s * 0.1, x, y - s);
  g.fillStyle = fill; g.fill(P); g.strokeStyle = col; g.lineWidth = Math.max(1.4, r * 0.07); g.stroke(P);
}
/** Shock lines over a head: short strokes fanning up and out (the "it hit me" marks). */
export function shockLines(g, x, y, r, { n = 7, time = 0, seed = 'sh' } = {}) {
  const R = rng(`${seed}:${drawingAt(time, 12) % 2}`);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.32 + (R() - 0.5) * 0.08, l = r * (0.5 + R() * 0.35);
    taper(g, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l)]], r * 0.07);
  }
}

// ---------------------------------------------------------------- lettering on the page

/**
 * A sound effect lettered on the page: Dela Gothic One, each letter turned, sized and nudged on
 * its own, a white fill inside a heavy ink outline (`dark`: an ink fill inside a paper outline).
 * `p` 0–1 grows it in (the first drawings overshoot), `shake` jitters it on twos.
 */
export function sfx(g, text, x, y, { size = 120, angle = -0.12, p = 1, shake = 0, time = 0, seed = 'fx', dark = false, spread = 0.86 } = {}) {
  if (p <= 0) return;
  const R = rng(`${seed}:${text}`), J = rng(`${seed}:j:${drawingAt(time, 12) >> 1}`);
  const chars = [...String(text)];
  g.save(); g.translate(x, y); g.rotate(angle);
  const k = p < 1 ? E.outBack(p) : 1;
  g.scale(k, k);
  g.font = `400 ${size}px 'Dela Gothic One'`; g.textBaseline = 'middle'; g.textAlign = 'center';
  const ws = chars.map(c => g.measureText(c).width * spread), total = ws.reduce((a, b) => a + b, 0);
  let cx = -total / 2;
  const glyphs = chars.map((c, i) => {
    const pun = /[!?.]/.test(c), s = 0.86 + R() * 0.32 + (i === 0 ? 0.12 : 0), a = (R() - 0.5) * (pun ? 0.12 : 0.34), dy = (R() - 0.5) * size * (pun ? 0.08 : 0.2);
    const gx = cx + ws[i] / 2 + (J() - 0.5) * shake * size * 0.08, gy = dy + (J() - 0.5) * shake * size * 0.08;
    cx += ws[i];
    return { c, s, a, gx, gy };
  });
  g.lineJoin = 'round';
  for (const pass of [0, 1, 2]) for (const q of glyphs) {
    g.save(); g.translate(q.gx, q.gy); g.rotate(q.a); g.scale(q.s, q.s);
    if (pass === 0) { g.strokeStyle = dark ? INK : PAPER; g.lineWidth = size * 0.34; g.strokeText(q.c, 0, 0); }
    else if (pass === 1) { g.strokeStyle = dark ? PAPER : INK; g.lineWidth = size * 0.2; g.strokeText(q.c, 0, 0); }
    else { g.fillStyle = dark ? INK : PAPER; g.fillText(q.c, 0, 0); }
    g.restore();
  }
  g.restore();
}
/**
 * A balloon round a box of text {x, y, w, h}: 'speech' (an oval with a tail to `tail`), 'think'
 * (a cloud with two small bubbles), 'shout' (a burst of spikes) or 'box' (a caption box with a
 * hard shadow). `p` 0–1 pops it in.
 */
export function balloon(g, box, { kind = 'speech', tail = null, p = 1, lw = 3, seed = 'b' } = {}) {
  if (p <= 0) return null;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const rx = box.w / 2 * 1.34 + lw * 3, ry = box.h / 2 * 1.42 + lw * 3;
  const k = p < 1 ? 0.6 + 0.4 * E.outBack(p) : 1;
  g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy);
  g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = INK;
  let P;
  if (kind === 'box') {
    const pad = lw * 4, r = [box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2];
    g.fillStyle = INK; g.fillRect(r[0] + lw * 2.4, r[1] + lw * 2.4, r[2], r[3]);
    g.fillStyle = PAPER; g.fillRect(...r); g.strokeRect(...r);
    g.restore(); return r;
  }
  if (kind === 'shout') {
    const R = rng(`${seed}:shout`), n = 22, pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, out = i % 2 === 0; const s = out ? 1.22 + R() * 0.2 : 0.98; pts.push([cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s, 1]); }
    P = poly(pts);
  } else if (kind === 'think') {
    const n = 11, pts = [];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
      pts.push([cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry, 1]);
      pts.push([cx + Math.cos(am) * rx * 1.13, cy + Math.sin(am) * ry * 1.15]);
    }
    P = path(pts, true, 1.2);
  } else P = oval(cx, cy, rx, ry);
  if (tail && kind !== 'think') {
    // a tail from the rim toward the speaker, its root wide, its point at `tail`
    const a = Math.atan2(tail[1] - cy, tail[0] - cx), b = 0.16;
    const r0 = [cx + Math.cos(a - b) * rx * 0.92, cy + Math.sin(a - b) * ry * 0.92], r1 = [cx + Math.cos(a + b) * rx * 0.92, cy + Math.sin(a + b) * ry * 0.92];
    const T = new Path2D(); T.moveTo(r0[0], r0[1]); T.quadraticCurveTo((r0[0] + tail[0]) / 2 + 6, (r0[1] + tail[1]) / 2, tail[0], tail[1]); T.lineTo(r1[0], r1[1]); T.closePath();
    g.fillStyle = PAPER; g.stroke(T); g.fill(T);
  }
  g.fillStyle = PAPER; g.stroke(P); g.fill(P);
  if (tail && kind === 'think') {
    const a = Math.atan2(tail[1] - cy, tail[0] - cx);
    for (const [f, r] of [[1.25, 0.12], [1.55, 0.07]]) {
      const bx = cx + Math.cos(a) * rx * f, by = cy + Math.sin(a) * ry * f, rr = Math.min(rx, ry) * r;
      g.beginPath(); g.arc(bx, by, rr, 0, TAU); g.fill(); g.stroke();
    }
  }
  g.restore();
  return [cx - rx, cy - ry, rx * 2, ry * 2];
}

// ---------------------------------------------------------------- the page

const papers = new Map();
function paperTile(seed) {
  if (papers.has(seed)) return papers.get(seed);
  const s = 384, c = canvas(s, s), g = c.getContext('2d'), R = rng(`paper:${seed}`);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
  // fibres: short faint strokes, a few darker flecks
  for (let i = 0; i < 900; i++) {
    const x = R() * s, y = R() * s, a = R() * TAU, l = 3 + R() * 12;
    g.strokeStyle = `rgba(120,100,70,${0.04 + R() * 0.06})`; g.lineWidth = 0.6 + R() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,50,40,${0.08 + R() * 0.12})`; g.fillRect(R() * s, R() * s, 1 + R() * 1.2, 1 + R() * 1.2); }
  papers.set(seed, c);
  return c;
}

/**
 * The stage of one scene: `canvas` is the page, `type` (optional) the HTML layer over it. `F`
 * tells the format (wide, tall, square), `u` is 1 vmin in px.
 */
export function stage(cv, { width: W, height: H, seed = 'page', type = null } = {}) {
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  setCell(0.62 * u);
  let time = 0;
  const S = {
    W, H, F, u, g, cv, seed,
    get time() { return time; },
    /** Starts a frame on clean paper. */
    begin(t) {
      time = t;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      return S;
    },
    /**
     * One panel: `r` = [x, y, w, h] in page px, or a polygon [[x, y], …] (a slanted panel). `fn(g, r)` draws its picture with the origin at
     * the panel's centre, through the camera `cam` {x, y, z} (on ones). The border is ruled in
     * ink (`border` px, 0 = borderless); `fill` lays a tone or ink first.
     */
    panel(r, fn, { cam = null, border = 0.42 * u, fill = PAPER, alpha = 1 } = {}) {
      const pts = Array.isArray(r[0]) ? r : null;
      const [x, y, w, h] = pts ? bbox(pts) : r;
      if (w <= 1 || h <= 1) return S;
      const edge = () => { g.beginPath(); if (pts) { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); } else g.rect(x, y, w, h); };
      g.save(); g.globalAlpha = alpha;
      edge(); g.clip();
      g.fillStyle = fit(g, typeof fill === 'number' ? tone(fill) : fill); g.fillRect(x, y, w, h);
      g.translate(x + w / 2, y + h / 2);
      if (cam) { g.scale(cam.z || 1, cam.z || 1); g.translate(-(cam.x || 0), -(cam.y || 0)); }
      fn(g, [x, y, w, h]);
      g.restore();
      if (border > 0) { g.save(); g.globalAlpha = alpha; g.strokeStyle = INK; g.lineWidth = border; g.lineJoin = 'miter'; edge(); g.stroke(); g.restore(); }
      return S;
    },
    /** Draws straight onto the page in page px. */
    draw(fn) { g.save(); fn(g); g.restore(); return S; },
    /**
     * Finishes the print: the paper's fibres over everything, a faint darkening at the page's
     * edges, and an optional `shake` (px) of the whole page with the type, on twos.
     */
    end({ fibres = 1, edge = 1, shake = 0 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (fibres > 0) {
        const T = paperTile(seed);
        g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.9 * fibres;
        const sc = Math.max(1, u / 10.8);
        g.save(); g.scale(sc, sc);
        for (let yy = 0; yy < H / sc; yy += T.height) for (let xx = 0; xx < W / sc; xx += T.width) g.drawImage(T, xx, yy);
        g.restore();
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      if (edge > 0) {
        const r = Math.hypot(W, H) / 2, vg = g.createRadialGradient(W / 2, H / 2, r * 0.6, W / 2, H / 2, r * 1.1);
        vg.addColorStop(0, 'rgba(90,70,40,0)'); vg.addColorStop(1, `rgba(90,70,40,${0.16 * edge})`);
        g.globalCompositeOperation = 'multiply'; g.fillStyle = vg; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
      }
      const d = drawingAt(time, 12) >> 1;
      const sx = shake ? (hash(seed, 'sx', d) - 0.5) * 2 * shake : 0, sy = shake ? (hash(seed, 'sy', d) - 0.5) * 2 * shake : 0;
      const tf = shake ? `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)` : '';
      cv.style.transform = tf;
      if (type) type.style.transform = tf;
      return S;
    },
  };
  return S;
}

/**
 * When a panel arrives at `at`: it is ruled on the drawing, its picture lands a little large and
 * settles over three drawings. Returns {on, k} (k = scale of the picture, 1 when settled).
 */
export function arrive(time, at) {
  const d = Math.floor((time - at) * 12 + 1e-6);
  if (time < at) return { on: false, k: 1 };
  return { on: true, k: d === 0 ? 1.07 : d === 1 ? 1.025 : 1 };
}

// ---------------------------------------------------------------- type

let met = null;
/** Font metrics of the display face and the lettering face, per px of size. */
export function metrics() {
  if (met) return met;
  const c = document.createElement('canvas').getContext('2d');
  const m = (font, s) => { c.font = font; const a = c.measureText(s), h = c.measureText('H'); return { ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: h.actualBoundingBoxAscent / 100 }; };
  met = { display: m("400 100px 'Dela Gothic One'", 'Ag'), text: m("700 100px 'Shantell Sans'", 'Ag') };
  return met;
}
/** The bounding box [x, y, w, h] of a polygon's points. */
export function bbox(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}
/** Places an absolutely positioned element at (x, y) px, optionally `w` px wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(1)}px`;
}
