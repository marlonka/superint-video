/**
 * scifi-toon: the medium in code. A sitcom cartoon for TV about space and gadgets: flat,
 * saturated colours inside thick ink lines that wobble like a hand-drawn line and boil a little
 * from drawing to drawing, one hard shadow tone where a shape turns from the light, soft glows
 * where a gadget, a screen or a portal gives light, sparkles, zaps and sweat drops in the
 * cartoon's hand, and a portal that closes over the picture at the exit.
 *
 * A scene has one stage. `S.begin(time)` clears it, `S.plate(key, w, h, paint)` caches a painted
 * background, `S.draw(fn)` draws onto the frame, `S.end({ wipe })` closes the portal and boils
 * the line. The boil is an SVG displacement filter run inside the canvas, so the frame is done
 * when render() returns (as a CSS filter it was rasterised late and a capture could catch the
 * frame before); its noise is seeded by the drawing, never by a clock. The lettering stays crisp.
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, E, held, drawingAt } from './rig.js';

export { clamp, lerp, hash, TAU, E, held, drawingAt };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The colours of the show (theme.css holds the same tokens). */
export const PAL = {
  paper: token('paper', '#fff7e8'), ink: token('ink', '#1a1030'), night: token('night', '#160f33'),
  violet: token('violet', '#5b3bd6'), grape: token('grape', '#8e6cf5'), lilac: token('lilac', '#c9b8ff'),
  magenta: token('magenta', '#ff3f8e'), pink: token('pink', '#ff9cc6'), tang: token('tang', '#ff8a2a'),
  sun: token('sun', '#ffd23f'), cyan: token('cyan', '#25d5ef'), teal: token('teal', '#14a3b8'),
  mint: token('mint', '#9af2cf'), steel: token('steel', '#a3b0d4'), slate: token('slate', '#5f6b9c'),
  navy: token('navy', '#26306e'), screen: token('screen', '#122042'),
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
/** The shadow tone of a colour: darker and a little toward violet, never grey. */
export const shade = (c, k = 0.24) => mix(c, '#3a1d8c', k);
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
/** A value built once per key (plates, shapes). */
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
export const rounded = (x, y, w, h, r) => { const P = new Path2D(); P.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); return P; };

/** Fills a shape and inks its outline: `f` fill (null = none), `l` line colour, `lw` width. */
export function ink(g, P, { f = null, l = PAL.ink, lw = 2 } = {}) {
  const S = P instanceof Path2D ? P : path(P);
  if (f) { g.fillStyle = f; g.fill(S); }
  if (l) { g.strokeStyle = l; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(S); }
  return S;
}
/**
 * A shape in the show's way: the flat colour, the hard shadow tone where it turns from the light
 * (the shape minus itself moved by `so` toward the upper left), a highlight sliver (`hl`), then
 * the thick line.
 */
export function cel(g, P, { f, s = null, so = null, hl = null, lw = 2, l = PAL.ink } = {}) {
  g.fillStyle = f; g.fill(P);
  if (s && so) {
    g.save(); g.clip(P);
    g.translate(so[0], so[1]);
    const M = new Path2D(); M.rect(-1e4, -1e4, 2e4, 2e4); M.addPath(P);
    g.fillStyle = s; g.fill(M, 'evenodd');
    g.restore();
  }
  if (hl) {
    g.save(); g.clip(P);
    g.strokeStyle = hl.c || rgba(PAL.paper, 0.55); g.lineWidth = hl.w; g.lineCap = 'round';
    g.beginPath(); g.arc(hl.x, hl.y, hl.r, hl.a0, hl.a1); g.stroke();
    g.restore();
  }
  if (l) { g.strokeStyle = l; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(P); }
  return P;
}

// ---------------------------------------------------------------- light and effects

/** A soft light added onto the picture (screens, gadgets, the portal, antennae). */
export function glow(g, x, y, r, col, a = 1) {
  if (r <= 0 || a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  const G = g.createRadialGradient(x, y, 0, x, y, r);
  G.addColorStop(0, rgba(col, 0.55 * a)); G.addColorStop(0.35, rgba(col, 0.22 * a)); G.addColorStop(1, rgba(col, 0));
  g.fillStyle = G; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}
/** A four-point sparkle, `s` px from centre to tip, with the line round it. */
export function sparkle(g, x, y, s, { col = PAL.sun, line = PAL.ink, lw = s * 0.14, rot = 0 } = {}) {
  const P = new Path2D();
  for (let k = 0; k < 8; k++) {
    const r = k % 2 ? s * 0.3 : s, a = rot + (k / 8) * TAU - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    k ? P.lineTo(px, py) : P.moveTo(px, py);
  }
  P.closePath();
  ink(g, P, { f: col, l: line, lw });
}
/** Sparkles that twinkle round a point on threes: `n` of them in a ring of radius `r`. */
export function twinkle(g, x, y, r, s, time, { n = 4, seed = 'tw', col = PAL.sun, lw } = {}) {
  const d = drawingAt(time, 8);
  for (let i = 0; i < n; i++) {
    const R = rng(`${seed}:${i}`), life = ((d + Math.floor(R() * 8)) % 8) / 8;
    const k = Math.sin(Math.PI * life);
    if (k < 0.15) continue;
    const a = R() * TAU + Math.floor((d + i * 3) / 8) * 1.7, rr = r * (0.55 + 0.45 * R());
    sparkle(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr, s * (0.5 + 0.6 * k), { col, lw: lw ?? s * 0.13 });
  }
}
/** An electric zap from a to b: a jagged bolt, new on every drawing, with a glow. */
export function zap(g, a, b, time, { w = 4, col = PAL.cyan, seed = 'zap', fps = 12 } = {}) {
  const R = rng(`${seed}:${drawingAt(time, fps)}`), n = 7, pts = [];
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 0; i <= n; i++) { const t = i / n, j = i === 0 || i === n ? 0 : (R() - 0.5) * L * 0.22; pts.push([a[0] + dx * t + nx * j, a[1] + dy * t + ny * j]); }
  glow(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(L * 0.7, w * 30), col, 0.8);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = PAL.ink; g.lineWidth = w * 2.2; g.stroke(poly(pts, false));
  g.strokeStyle = col; g.lineWidth = w * 1.2; g.stroke(poly(pts, false));
  g.strokeStyle = PAL.paper; g.lineWidth = w * 0.45; g.stroke(poly(pts, false));
}
/** Shock lines round a head for a take: short strokes radiating, flickering on twos. */
export function shockLines(g, x, y, r, time, { lw = 3, col = PAL.ink, n = 10 } = {}) {
  const f = drawingAt(time, 12) % 2;
  g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = lw;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI * 1.5 / n) + f * 0.08, r0 = r * (1.25 + 0.06 * ((i + f) % 2)), r1 = r0 + r * (0.3 + 0.12 * ((i + f) % 2));
    g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke();
  }
}
/** A starfield in a rectangle (for plates): dots and a few sparkles, seeded. */
export function starfield(g, x, y, w, h, R, { n = 120, u = 10, col = PAL.paper } = {}) {
  for (let i = 0; i < n; i++) {
    const sx = x + R() * w, sy = y + R() * h, s = (0.12 + R() * R() * 0.4) * u;
    g.fillStyle = rgba(col, 0.45 + R() * 0.55);
    g.beginPath(); g.arc(sx, sy, s, 0, TAU); g.fill();
  }
  for (let i = 0; i < n / 25; i++) sparkle(g, x + R() * w, y + R() * h, (0.7 + R() * 0.6) * u, { col, line: null });
}

// ---------------------------------------------------------------- the boil

const BOIL = 'scifi-boil';
/**
 * The boil filters: noise that pushes every line about, softened so edges stay clean, one per
 * noise seed (five drawings, then round again). `S.end` draws the frame through one of them over
 * the untouched frame, so the edges never pull in the dark outside the picture.
 */
function boilFilter(u) {
  if (!document.getElementById(`${BOIL}-0`)) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    let f = '';
    for (let i = 0; i < 5; i++) f += `<filter id="${BOIL}-${i}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence class="${BOIL}-n" type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="${i + 1}" result="n"/>
      <feDisplacementMap class="${BOIL}-d" in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="m"/>
      <feGaussianBlur in="m" stdDeviation="0.55"/></filter>`;
    svg.innerHTML = f;
    document.body.appendChild(svg);
  }
  for (const n of document.querySelectorAll(`.${BOIL}-n`)) n.setAttribute('baseFrequency', (0.15 / u).toFixed(4));
  for (const d of document.querySelectorAll(`.${BOIL}-d`)) d.setAttribute('scale', (0.5 * u).toFixed(2));
}

// ---------------------------------------------------------------- the stage

/**
 * The stage of one scene: `cv` the picture, `type` (optional) the HTML lettering over it. `F`
 * tells the format (wide, tall, square), `u` is 1 vmin in px.
 */
export function stage(cv, { width: W, height: H, seed = 'show', type = null } = {}) {
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  let time = 0;
  boilFilter(u);
  const src = canvas(W, H), sg = src.getContext('2d');
  const S = {
    W, H, F, u, g, cv, seed, type,
    get time() { return time; },
    /** Starts a frame on the night colour. */
    begin(t) {
      time = t;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.fillStyle = PAL.night; g.fillRect(0, 0, W, H);
      return S;
    },
    /** A painted plate, `w` x `h` px, painted once by `paint(g, R)` and cached under `key`. */
    plate(key, w, h, paint) {
      return cached(`plate:${key}:${Math.round(w)}x${Math.round(h)}`, () => {
        const c = canvas(w, h), p = c.getContext('2d');
        p.lineJoin = 'round'; p.lineCap = 'round';
        paint(p, rng(`${seed}:${key}`));
        return c;
      });
    },
    /** Draws onto the frame in frame px. */
    draw(fn) { g.save(); fn(g); g.restore(); return S; },
    /**
     * Ends the frame: the portal wipe closes over the picture when `wipe` ({ x, y, r, time }
     * from wipeOf) is given, then the frame is drawn again over itself through the boil of its
     * drawing (the line boils on threes, 8 times a second; `boil` 0 holds it still).
     */
    end({ wipe = null, boil = 1 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (wipe) portalRim(g, wipe, S);
      const d = boil > 0 ? drawingAt(time, 8) : 0;
      sg.globalCompositeOperation = 'copy'; sg.drawImage(cv, 0, 0);
      g.filter = `url(#${BOIL}-${d % 5})`; g.drawImage(src, 0, 0); g.filter = 'none';
      return S;
    },
  };
  return S;
}

/**
 * The exit: a portal opens round the picture and closes on (cx, cy) over 0.6 s from `out`: the
 * picture inside the ring, deep space outside. Returns { x, y, r } or null while it is open.
 */
export function wipeOf(S, time, { out = 0, cx = S.W / 2, cy = S.H / 2 } = {}) {
  if (!(out > 0) || time < out) return null;
  const full = Math.hypot(S.W, S.H) * 0.56, p = clamp((held(time, 12) - out) / 0.6);
  const r = full * (1 - E.inCubic(p)) * (1 + 0.04 * Math.sin(p * 9));
  return { x: cx, y: cy, r: Math.max(0, r), time };
}
/** Draws the closing portal: space outside the ring, then the ring of lights. */
function portalRim(g, { x, y, r, time }, S) {
  const { W, H, u } = S;
  g.save();
  const M = new Path2D(); M.rect(0, 0, W, H); M.arc(x, y, Math.max(0, r), 0, TAU, true);
  g.fillStyle = PAL.night; g.fill(M, 'evenodd');
  g.clip(M, 'evenodd');
  const R = rng('wipe-stars');
  for (let i = 0; i < 90; i++) { g.fillStyle = rgba(PAL.paper, 0.4 + R() * 0.6); g.beginPath(); g.arc(R() * W, R() * H, (0.12 + R() * 0.3) * u, 0, TAU); g.fill(); }
  g.restore();
  if (r > 0.5) ring(g, x, y, r, time, u);
}
/**
 * The rim of a portal (the show's own: a fat magenta tyre of light with cyan lamps that chase
 * round it, never a swirl): radius `r` px at (x, y).
 */
export function ring(g, x, y, r, time, u, { w = Math.min(3.2 * u, r * 0.22), lamps = 18 } = {}) {
  glow(g, x, y, r + w * 3, PAL.magenta, 0.7);
  g.lineWidth = w + 0.7 * u; g.strokeStyle = PAL.ink;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.lineWidth = w; g.strokeStyle = PAL.magenta; g.stroke();
  g.lineWidth = w * 0.34; g.strokeStyle = PAL.pink;
  g.beginPath(); g.arc(x, y, r - w * 0.2, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
  const d = drawingAt(time, 12);
  for (let i = 0; i < lamps; i++) {
    const a = (i / lamps) * TAU + d * 0.07, on = (i + d) % 3 === 0;
    const lx = x + Math.cos(a) * r, ly = y + Math.sin(a) * r, s = w * 0.3;
    g.fillStyle = on ? PAL.paper : PAL.cyan; g.strokeStyle = PAL.ink; g.lineWidth = 0.25 * u;
    g.beginPath(); g.arc(lx, ly, s, 0, TAU); g.fill(); g.stroke();
  }
}

// ---------------------------------------------------------------- type

/** Places an absolutely positioned element at (x, y) px, optionally `w` px wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(1)}px`;
}
