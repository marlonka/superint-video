/**
 * rubber-hose: the medium in code. A cartoon short of the early 1930s, shot on black-and-white
 * film and toned sepia: backgrounds painted once in soft washes of brown-grey with an inked
 * line, the characters black-and-white cels with rubber-hose limbs on top, and over everything
 * the print: grain that crawls every frame, dust and hairs in the gate, a scratch drifting down
 * the reel, a flicker in the exposure, the frame weaving, the corners burnt dark, and the iris
 * that closes on a scene.
 *
 * A scene has one stage. `S.begin(time)` clears to the paper tone, `S.plate(key, w, h, paint)`
 * caches a painted background, `S.draw(fn)` draws onto the frame, `S.end({iris})` prints the
 * film over it. Nothing is random at run time: the grain, the dust and the flicker are seeded by
 * the frame.
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, E, held, drawingAt } from './rig.js';

export { clamp, lerp, hash, TAU, E, held, drawingAt };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The print's tones, from the paper white to the black of the film. */
export const SEP = {
  paper: token('paper', '#f3e8cf'), cream: token('cream', '#e4d4b2'), wash: token('wash', '#c8b28b'),
  mid: token('mid', '#9a8262'), dusk: token('dusk', '#6b5841'), deep: token('deep', '#45362a'),
  ink: token('ink', '#21170e'), black: token('black', '#100a05'),
};

// ---------------------------------------------------------------- small helpers

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
/** A colour between two tones. */
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; }
/** A seeded generator of numbers in [0, 1) (mulberry32: no lattice in the grain). */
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
/** A value built once per key (plates, grain, cut shapes). */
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

/** Fills a shape and inks its outline: `f` fill (null = none), `l` line colour, `lw` width. */
export function ink(g, P, { f = null, l = SEP.ink, lw = 2 } = {}) {
  const S = P instanceof Path2D ? P : path(P);
  if (f) { g.fillStyle = f; g.fill(S); }
  if (l) { g.strokeStyle = l; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(S); }
  return S;
}

// ---------------------------------------------------------------- the beat

/**
 * Where the music's beat is: `bpm` beats a minute from clip time 0. Returns { n, ph, hop, sq }:
 * the beat's number, its phase 0–1, a hop that peaks between beats and a squash that lands on
 * each beat, for everything that bounces in time.
 */
export function beat(time, bpm = 120) {
  const b = (time * bpm) / 60, n = Math.floor(b + 1e-6), ph = b - n;
  const hop = Math.sin(Math.PI * ph);
  const sq = ph < 0.18 ? 1 - 0.09 * Math.sin((ph / 0.18) * Math.PI) : 1 + 0.035 * Math.sin(((ph - 0.18) / 0.82) * Math.PI);
  return { n, ph, hop, sq };
}

// ---------------------------------------------------------------- effects in the period's hand

/** Music notes rising and swaying from (x, y): the sign of a tune or a happy mood. */
export function notes(g, x, y, s, time, { n = 3, seed = 'nt', col = SEP.ink } = {}) {
  const t = held(time, 12);
  for (let i = 0; i < n; i++) {
    const life = ((t * 0.55 + i / n) % 1), R = rng(`${seed}:${i}`);
    const nx = x + Math.sin(life * TAU * 0.8 + R() * 6) * s * 0.5 + (R() - 0.5) * s, ny = y - life * s * 3.2;
    const a = life < 0.15 ? life / 0.15 : life > 0.8 ? (1 - life) / 0.2 : 1;
    g.save(); g.globalAlpha = a; g.translate(nx, ny); g.rotate(Math.sin(life * TAU) * 0.25);
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = s * 0.09; g.lineCap = 'round';
    const two = i % 2 === 0;
    g.fill(oval(0, 0, s * 0.2, s * 0.15, -0.4));
    g.beginPath(); g.moveTo(s * 0.18, -s * 0.05); g.lineTo(s * 0.18, -s * 0.7); g.stroke();
    if (two) { g.fill(oval(s * 0.62, -s * 0.1, s * 0.2, s * 0.15, -0.4)); g.beginPath(); g.moveTo(s * 0.8, -s * 0.15); g.lineTo(s * 0.8, -s * 0.8); g.stroke(); g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(s * 0.18, -s * 0.7); g.lineTo(s * 0.8, -s * 0.8); g.stroke(); }
    else { g.beginPath(); g.moveTo(s * 0.18, -s * 0.7); g.quadraticCurveTo(s * 0.45, -s * 0.5, s * 0.38, -s * 0.25); g.stroke(); }
    g.restore();
  }
}
/** Stars circling over a head (the daze after a bump), on twos. */
export function stars(g, x, y, r, time, { n = 4, col = SEP.paper, line = SEP.ink, s = r * 0.32 } = {}) {
  const t = held(time, 12);
  for (let i = 0; i < n; i++) {
    const a = t * 3.2 + (i / n) * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.3;
    const P = new Path2D();
    for (let k = 0; k < 10; k++) { const rr = k % 2 ? s * 0.42 : s, aa = -Math.PI / 2 + (k / 10) * TAU; k ? P.lineTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr) : P.moveTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr); }
    P.closePath();
    ink(g, P, { f: col, l: line, lw: s * 0.16 });
  }
}
/** Vibration marks on both sides of a head, ( ( and ) ), for the shock of a take; on twos. */
export function jolt(g, x, y, r, time, { lw = 2, col = SEP.ink } = {}) {
  const f = drawingAt(time, 12) % 2;
  g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = lw;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const rr = r * (1.2 + i * 0.2 + f * 0.07), a = s > 0 ? 0 : Math.PI, span = 0.42 - i * 0.07;
    g.beginPath(); g.arc(x, y, rr, a - span, a + span); g.stroke();
  }
}

// ---------------------------------------------------------------- the print

function grainTile(seed, w, h, i) {
  // light and dark specks on a clear ground: laid over the picture and the type alike
  return cached(`grain:${seed}:${w}x${h}:${i}`, () => {
    const c = canvas(w, h), g = c.getContext('2d'), R = rng(`grain:${seed}:${i}`);
    const img = g.createImageData(w, h), d = img.data, [pr, pg, pb] = rgb(SEP.paper), [kr, kg, kb] = rgb(SEP.black);
    for (let p = 0; p < d.length; p += 4) {
      const v = R() + R() + R() - 1.5;
      if (v > 0) { d[p] = pr; d[p + 1] = pg; d[p + 2] = pb; } else { d[p] = kr; d[p + 1] = kg; d[p + 2] = kb; }
      d[p + 3] = Math.min(255, Math.abs(v) * 300);
    }
    g.putImageData(img, 0, 0);
    return c;
  });
}

/**
 * The stage of one scene: `cv` the picture, `type` (optional) the HTML layer over it, `fx`
 * (optional) the canvas over the type that carries the print (grain, dust, flicker, burnt corners,
 * iris), so the lettering is in the film like everything else. `F` tells the format (wide, tall,
 * square), `u` is 1 vmin in px.
 */
export function stage(cv, { width: W, height: H, seed = 'film', type = null, fx = null } = {}) {
  cv.width = W; cv.height = H;
  if (fx) { fx.width = W; fx.height = H; }
  const g = cv.getContext('2d');
  const q = fx ? fx.getContext('2d') : g;
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  let time = 0;
  const S = {
    W, H, F, u, g, cv, seed,
    get time() { return time; },
    /** Starts a frame on the paper tone. */
    begin(t) {
      time = t;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.fillStyle = SEP.paper; g.fillRect(0, 0, W, H);
      return S;
    },
    /** A painted plate, `w` x `h` px, painted once by `paint(g, R)` and cached under `key`. */
    plate(key, w, h, paint) {
      return cached(`plate:${key}:${Math.round(w)}x${Math.round(h)}`, () => {
        const c = canvas(w, h), p = c.getContext('2d');
        p.fillStyle = SEP.paper; p.fillRect(0, 0, c.width, c.height);
        paint(p, rng(`${seed}:${key}`));
        return c;
      });
    },
    /** Draws onto the frame in frame px. */
    draw(fn) { g.save(); fn(g); g.restore(); return S; },
    /**
     * Prints the film over the frame: burnt corners, the flicker, grain, dust and hairs, a
     * scratch, the iris ({x, y, r} in px: black outside the circle) and the weave of the gate
     * (picture and type together). Each can be turned down (0-1).
     */
    end({ iris = null, grain = 1, dust = 1, flicker = 1, weave = 1, scratch = 1 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      q.setTransform(1, 0, 0, 1, 0, 0);
      if (fx) q.clearRect(0, 0, W, H);
      const f = drawingAt(time, 24), R = rng(`${seed}:frame:${f}`);
      // burnt corners
      const r0 = Math.hypot(W, H) / 2, vg = q.createRadialGradient(W / 2, H / 2, r0 * 0.45, W / 2, H / 2, r0 * 1.02);
      vg.addColorStop(0, rgba(SEP.black, 0)); vg.addColorStop(0.7, rgba(SEP.black, 0.16)); vg.addColorStop(1, rgba(SEP.black, 0.6));
      q.fillStyle = vg; q.fillRect(0, 0, W, H);
      // flicker: the exposure breathes from frame to frame
      if (flicker > 0) { const k = (R() * 0.06 + (f % 11 === 0 ? 0.045 : 0)) * flicker; q.fillStyle = rgba(SEP.black, k); q.fillRect(0, 0, W, H); }
      // grain: one of four tiles, a new one every frame, at half the frame's size
      if (grain > 0) {
        const tw = Math.ceil(W / 2), th = Math.ceil(H / 2), T = grainTile(seed, tw, th, f % 4);
        q.save(); q.globalAlpha = 0.2 * grain; q.imageSmoothingEnabled = true;
        const ox = Math.round((R() - 0.5) * 8), oy = Math.round((R() - 0.5) * 8);
        q.drawImage(T, ox - 4, oy - 4, W + 8, H + 8);
        q.restore();
      }
      // dust and hairs in the gate, a new handful every frame
      if (dust > 0) {
        const n = Math.floor(R() * 6 * dust);
        for (let i = 0; i < n; i++) {
          const x = R() * W, y = R() * H, s = (0.08 + R() * 0.3) * u, light = R() < 0.3;
          q.fillStyle = light ? rgba(SEP.paper, 0.75) : rgba(SEP.black, 0.6);
          q.beginPath(); q.ellipse(x, y, s, s * (0.5 + R() * 0.6), R() * 3, 0, TAU); q.fill();
        }
        if (R() < 0.22 * dust) {
          const x = R() * W, y = R() * H, l = (2 + R() * 5) * u, a = R() * TAU;
          q.strokeStyle = rgba(SEP.black, 0.5); q.lineWidth = Math.max(1, 0.1 * u);
          q.beginPath(); q.moveTo(x, y); q.bezierCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.2, x + Math.cos(a + 1) * l * 0.6, y + Math.sin(a + 1.3) * l * 0.7, x + Math.cos(a) * l, y + Math.sin(a + 0.5) * l); q.stroke();
        }
      }
      // a scratch that runs down the reel for a few seconds at a time
      if (scratch > 0) {
        const span = Math.floor(time / 2.6), Rs = rng(`${seed}:scratch:${span}`);
        if (Rs() < 0.55) {
          const x = (Rs() * 0.8 + 0.1) * W + Math.sin(time * 1.7) * 0.01 * W;
          q.strokeStyle = rgba(SEP.paper, 0.32 * scratch); q.lineWidth = Math.max(1, 0.12 * u);
          q.beginPath(); q.moveTo(x, 0); q.lineTo(x + (R() - 0.5) * 2, H); q.stroke();
        }
      }
      // the iris
      if (iris) {
        q.fillStyle = SEP.black; q.beginPath(); q.rect(0, 0, W, H); q.arc(iris.x, iris.y, Math.max(0, iris.r), 0, TAU, true); q.fill('evenodd');
      }
      // the gate weave: the picture and the type ride together
      const tf = weave > 0 ? `translate(${((R() - 0.5) * 1.4 * weave).toFixed(2)}px, ${((R() - 0.5) * 2 * weave).toFixed(2)}px)` : '';
      cv.style.transform = tf;
      if (type) type.style.transform = tf;
      return S;
    },
  };
  return S;
}

/**
 * The iris of a block: from `out` it closes over 0.5 s on (cx, cy); with `open` > 0 it also opens
 * on the first frames (0 → full over `open` s). Returns { x, y, r } or null when fully open.
 */
export function irisOf(S, time, { out = 0, open = 0, cx = S.W / 2, cy = S.H / 2 } = {}) {
  const full = Math.hypot(S.W, S.H) * 0.6;
  let r = full;
  if (time < open) r = full * E.outCubic(clamp(time / open));
  if (out > 0 && time >= out) r = Math.min(r, full * (1 - E.inCubic(clamp((time - out) / 0.5))));
  return r >= full - 0.5 ? null : { x: cx, y: cy, r: Math.max(0, r) };
}

// ---------------------------------------------------------------- type

/** Places an absolutely positioned element at (x, y) px, optionally `w` px wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(1)}px`;
}
