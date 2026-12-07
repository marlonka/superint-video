/**
 * one-bit-dither prints: a picture of the grey world, framed, lit and set in dots for a box on
 * the page, and the ways a print comes onto the page.
 *
 * `look(scene, aspect, light)` frames a picture for a box of that aspect (the subject in the
 * middle; a wider box shows more at the sides, a taller one more above and below) and lights it
 * by day or by night. `new Printer(w, h)` renders prints of one size: `shot({scene, light, time,
 * mode})` returns {R, bits} where `bits` is 1 paper / 0 ink, set by the renderer's own pattern
 * ('pattern': Bayer for made things, blue noise for water, sky and leaves) or by error diffusion
 * ('atkinson', 'floyd'), with the outlines over it. Then on the page:
 *
 *   resolve(G, ...)   the print comes up from coarse blocks to its dots, level by level
 *   arrive(G, ...)    the print comes in line by line from the top, as down a wire
 *
 * Pure functions of their arguments; a still print is the same on every frame.
 */
import { Grey, pictureFor, objectFor } from './grey.js';
import { dither, clamp } from './bits.js';

// Every picture framed for a 4:3 print, and its light by day and by night. The studio has one
// light, a spot, by day or night.
const FRAMES = {
  coast: { eye: [-36, 7, -28], at: [-0.72, 8.14, 0.62], fov: 0.62 },
  town: { eye: [-40, 16, -46], at: [6.57, 9, 2.67], fov: 0.6 },
  hills: { eye: [-42, 22, -38], at: [14.1, 28.32, 30.12], fov: 0.62 },
  studio: { eye: [-2.4, 3.8, -11], at: [0, 2.5, 0], fov: 0.62 },
};
export const LIGHTS = {
  coast: {
    night: { sun: { az: 0.83, el: 0.21, power: 0.8 }, amb: 0.16, p0: [0, 0, 1, 0], p1: [0.18, 1.58, 0, 0], tone: [1.8, 1.6, 0.12, 0.9] },
    day: { sun: { az: 3.25, el: 0.55, power: 1.2 }, amb: 0.34, p0: [0, 0, 0, 0], p1: [0, 0, 0, 0], tone: [1.6, 1.6, 0.08, 0.9] },
    own: 'night',
  },
  town: {
    day: { sun: { az: 2.97, el: 0.6, power: 1.25 }, amb: 0.34, p0: [0, 0, 0, 0], p1: [-40, -46, 40, 0], tone: [1.6, 1.6, 0.08, 0.9] },
    night: { sun: { az: 2.6, el: 0.5, power: 0.55 }, amb: 0.1, p0: [0, 0, 1, 0], p1: [-40, -46, 40, 0], tone: [2.2, 1.6, 0.1, 0.9] },
    own: 'day',
  },
  hills: {
    day: { sun: { az: 2.5, el: 0.3, power: 1.3 }, amb: 0.28, p0: [0, 0, 0, 0], p1: [-42, -38, 45, 0], tone: [1.6, 1.6, 0.08, 0.9] },
    night: { sun: { az: 2.5, el: 0.35, power: 0.6 }, amb: 0.12, p0: [0, 0, 1, 0], p1: [-42, -38, 45, 0], tone: [2, 1.6, 0.1, 0.9] },
    own: 'day',
  },
  studio: {
    day: { sun: { az: 0, el: 0.9, power: 2.2 }, light: { x: -3.5, y: 9, z: -3 }, amb: 0.05, p0: [0, 0, 0, 0], p1: [2, 0.6, 0, 0], tone: [2, 1.6, 0.06, 0.92] },
    own: 'day',
  },
};

/** The light a prop asks for: 'day', 'night' or '' (the picture's own). */
export function lightOf(scene, light) {
  const L = LIGHTS[scene];
  const k = /nacht|night|abend|evening/i.test(light ?? '') ? 'night' : /tag|day|morgen|morning|mittag|noon/i.test(light ?? '') ? 'day' : L.own;
  return L[k] ?? L[L.own];
}

/**
 * A picture framed for a box of `aspect` (width / height): the eye, the point it looks at and a
 * vertical field of view; a box taller than 4:3 widens the view only halfway, so it loses a little
 * at the sides and the subject stays big. `object` sets the thing on the studio plinth (0 sphere,
 * 1 ring, 2 vase, 3 cube, 4 stones).
 */
export function look(scene, aspect, light = '', { object = null } = {}) {
  const f = FRAMES[scene], L = lightOf(scene, light);
  const fov = 2 * Math.atan(Math.tan(f.fov / 2) * Math.sqrt(Math.max(1, (4 / 3) / aspect)));
  const p1 = scene === 'studio' && object !== null ? [object, L.p1[1], L.p1[2], L.p1[3]] : L.p1;
  return { scene, eye: f.eye, at: f.at, fov, sun: L.sun, light: L.light ?? null, amb: L.amb, p0: L.p0, p1, tone: L.tone };
}

/**
 * Every picture framed for a whole frame with room for a title: the subject stands right of the
 * middle in a wide frame, low in a tall one, low and right in a square one; `ink` is the ink the
 * title is set in over it (1 paper over a night sky, 0 ink over a day sky).
 */
export const COVERS = {
  coast: {
    wide: { eye: [-38, 6.2, -24], at: [6.58, 8.32, -7.33], fov: 0.6 },
    tall: { eye: [-36, 5, -27], at: [2.57, 14.52, -1.29], fov: 0.9 },
    square: { eye: [-38, 6.2, -24], at: [4.33, 14.13, -4.16], fov: 0.7 },
    light: { sun: { az: 0.83, el: 0.21, power: 0.8 }, amb: 0.16, p0: [0, 0, 1, 0], p1: [0.18, 1.26, 0, 0], tone: [1.8, 1.6, 0.12, 0.9] },
    ink: 1,
  },
  town: {
    wide: { eye: [-46, 9, -52], at: [14.54, 10.04, -4.77], fov: 0.55 },
    tall: { eye: [-46, 8, -52], at: [5.68, 16.4, 3.15], fov: 0.8 },
    square: { eye: [-46, 9, -52], at: [9.08, 18.58, 0.08], fov: 0.68 },
    light: { sun: { az: 2.97, el: 0.6, power: 1.25 }, amb: 0.34, p0: [0, 0, 0, 0], p1: [-46, -52, 40, 0], tone: [1.6, 1.6, 0.08, 0.9] },
    ink: 0,
  },
  hills: {
    wide: { eye: [-42, 22, -38], at: [27.74, 30.3, 18.22], fov: 0.62 },
    tall: { eye: [-42, 19, -38], at: [13.33, 37.95, 29.18], fov: 0.85 },
    square: { eye: [-42, 22, -38], at: [19.4, 39.6, 24.23], fov: 0.85 },
    light: { sun: { az: 2.5, el: 0.3, power: 1.3 }, amb: 0.28, p0: [0, 0, 0, 0], p1: [-42, -38, 45, 0], tone: [1.6, 1.6, 0.08, 0.9] },
    ink: 0,
  },
  studio: {
    wide: { eye: [-2.5, 3.6, -10.5], at: [2.51, 2.55, -0.66], fov: 0.72 },
    tall: { eye: [0, 3.2, -11.5], at: [0, 4.2, 0.06], fov: 0.82 },
    square: { eye: [-2, 3.6, -12], at: [0.97, 4.36, -0.08], fov: 0.76 },
    light: { sun: { az: 0, el: 0.9, power: 2.2 }, light: { x: -3.5, y: 9, z: -3 }, amb: 0.05, p0: [0, 0, 0, 0], p1: [2, 0.6, 0, 0], tone: [2, 1.6, 0.06, 0.92] },
    ink: 1,
  },
};

/** Where a point of the world lands in a box of w × h grid pixels for a view (null: behind). */
export function project(view, w, h, P) {
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const f = norm(sub(view.at, view.eye));
  const r = norm([-f[2], 0, f[0]]);
  const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = sub(P, view.eye), k = Math.tan(view.fov / 2) * 2;
  const cf = dot(d, f);
  if (cf <= 0) return null;
  return { x: w / 2 + (dot(d, r) / (cf * k)) * h, y: h / 2 - (dot(d, up) / (cf * k)) * h };
}

/** The point each picture is about (the marker of a place), and the side its name goes in a wide frame. */
export const SUBJECTS = { coast: [3, 15.2, -1], town: [4.5, 16, 4.5], hills: [14, 38, 30], studio: [0, 3.6, 0] };
export const SIDES = { coast: 'left', town: 'right', hills: 'right', studio: 'right' };

/** A picture name and a plinth object from props: picture word and, for the studio, the thing. */
export function subjectOf(picture, fallback = 'coast') {
  const scene = pictureFor(picture, fallback);
  return { scene, object: scene === 'studio' ? objectFor(picture) : null };
}

/** Renders prints of one size. */
export class Printer {
  constructor(w, h) {
    this.w = Math.max(8, Math.round(w)); this.h = Math.max(8, Math.round(h));
    this.grey = new Grey(this.w, this.h);
  }

  /**
   * A print: `mode` 'pattern' (the renderer's own dots), 'atkinson' or 'floyd' (error diffusion
   * of its tone); outlines over it unless `lines` is false. Returns {R, bits, view}.
   */
  shot({ scene = 'coast', light = '', object = null, time = 0, mode = 'pattern', lines = true, view = null }) {
    const v = view ?? look(scene, this.w / this.h, light, { object });
    const R = this.grey.render({ ...v, time });
    const n = R.w * R.h;
    let bits;
    if (mode === 'atkinson' || mode === 'floyd') {
      const g = new Float32Array(n);
      for (let i = 0; i < n; i++) g[i] = R.lum[i] / 255;
      bits = dither(g, R.w, R.h, mode);
    } else {
      bits = new Uint8Array(n);
      for (let i = 0; i < n; i++) bits[i] = R.lum[i] === 255 || R.lum[i] > R.thr[i] ? 1 : 0;
    }
    if (lines) for (let i = 0; i < n; i++) if (R.edge[i]) bits[i] = R.edge[i] > 200 ? 0 : 1;
    return { R, bits, view: v };
  }
}

/**
 * Lays a print on the page coming up from coarse blocks: `k` 0 … 1 runs through block sizes 32,
 * 16, 8, 4, 2 and then the dots; each block shows the ink or paper most of its dots have.
 */
export function resolve(G, bits, w, h, x, y, k) {
  if (k <= 0) return;
  const level = Math.max(0, 5 - Math.floor(clamp(k) * 6));
  if (level === 0) { G.blit(bits, w, h, x, y); return; }
  G.coarse(bits, w, h, x, y, level);
}

/**
 * Lays a print that is coming in line by line: rows above `row` are shown; the first rows came
 * before the line was in step and stand shifted sideways (`skew` grid pixels at the top, settling
 * over `settle` rows), as on a wire photo. The head is drawn by the caller (scanHead).
 */
export function arrive(G, bits, w, h, x, y, row, { skew = 0, settle = 24 } = {}) {
  const n = Math.min(h, Math.max(0, Math.floor(row)));
  for (let j = 0; j < n; j++) {
    const yy = Math.round(y) + j;
    if (yy < 0 || yy >= G.h) continue;
    const s = skew ? Math.round(skew * Math.exp(-j / (settle / 3)) * Math.cos(j * 0.7)) : 0;
    for (let i = 0; i < w; i++) {
      const xx = Math.round(x) + i;
      if (xx < 0 || xx >= G.w) continue;
      G.v[yy * G.w + xx] = bits[j * w + ((i - s) % w + w) % w];
    }
  }
}
