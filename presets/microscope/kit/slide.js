/**
 * microscope: specimens built in code. Everything is a few kinds of soft shape (ellipse, rod,
 * rounded box) in micrometres, each made of a material from MAT and lying at a depth z in the
 * mount, so the focal plane can pass through a specimen. A cell is its wall or membrane (a rim),
 * its contents (a fill, perhaps grainy) and what lies in it; a negative fill takes away (a
 * vacuole, the pale middle of a blood cell). Bands, filaments and fibres are strips of short
 * boxes.
 *
 *   const b = new Slide();
 *   b.item('volvox', { at: [x, y] }, k => { k.ell([0, 0], [r, r], { mat: 'jelly', rim: 1 }); … });
 *   const slide = b.done();                       // → S.slide(slide)
 *
 * Slide coordinates: x to the right, y down, in µm; z towards the objective. Specimens ready to
 * use: pond() (a drop of pond water), onion(), blood() (a counting chamber), mitosis() (a
 * dividing cell in fluorescence), cheek(), diatoms(). Nothing is random at render time: every
 * specimen comes from its seed (and, for living things, the time).
 */
import { STRIDE } from './scope.js';

/**
 * Materials: how they absorb red, green and blue light (absorbance per unit of fill), how much
 * they slow the light (phase), and how they glow in the three fluorescence channels.
 */
export const MAT = {
  water: { abs: [0, 0, 0], phase: 0 },
  jelly: { abs: [0.004, 0.003, 0.005], phase: 0.18 },
  cyto: { abs: [0.03, 0.026, 0.034], phase: 0.42 },
  wall: { abs: [0.07, 0.06, 0.07], phase: 0.9 },
  nucleus: { abs: [0.07, 0.065, 0.05], phase: 0.55 },
  chloro: { abs: [0.82, 0.3, 1.15], phase: 0.5, fluo: [0, 0, 0.6] },
  ciliate: { abs: [0.085, 0.08, 0.06], phase: 0.7 },
  plastid: { abs: [0.17, 0.4, 0.95], phase: 0.55 },
  silica: { abs: [0.035, 0.035, 0.04], phase: 1.1 },
  oil: { abs: [0.02, 0.08, 0.3], phase: 1.4 },
  food: { abs: [0.16, 0.24, 0.34], phase: 0.6 },
  debris: { abs: [0.3, 0.36, 0.44], phase: 0.6 },
  iodine: { abs: [0.1, 0.32, 0.9], phase: 0.5 },
  iowall: { abs: [0.15, 0.3, 0.62], phase: 1.0 },
  hb: { abs: [0.1, 0.6, 1.0], phase: 0.9 },
  eyespot: { abs: [0.05, 0.75, 0.85], phase: 0.6 },
  stain: { abs: [0.55, 0.85, 0.3], phase: 0.6 },
  etch: { abs: [0.32, 0.31, 0.3], phase: 1.3 },
  dapi: { abs: [0, 0, 0], phase: 0.3, fluo: [1, 0, 0] },
  tubulin: { abs: [0, 0, 0], phase: 0.1, fluo: [0, 1, 0] },
  actin: { abs: [0, 0, 0], phase: 0.1, fluo: [0, 0, 1] },
};

/** A seeded generator of numbers in [0, 1). */
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- the builder

export class Slide {
  constructor() {
    this.cap = 4096; this.data = new Float32Array(this.cap * STRIDE); this.n = 0;
    this.items = []; this.index = {};
    this.T = [{ x: 0, y: 0, a: 0, z: 0 }];
    this.it = -1;
  }
  push(at = [0, 0], a = 0, z = 0) {
    const t = this.T[this.T.length - 1], c = Math.cos(t.a), s = Math.sin(t.a);
    this.T.push({ x: t.x + c * at[0] - s * at[1], y: t.y + s * at[0] + c * at[1], a: t.a + a, z: t.z + z });
    return this;
  }
  pop() { this.T.pop(); return this; }
  /** A named thing (for marks): its shapes are drawn by `fn(this)` in its own frame. */
  item(name, { at = [0, 0], rot = 0, z = 0, label = name } = {}, fn = () => {}) {
    const k = this.items.length;
    this.items.push({ name, label, box: [1e9, 1e9, -1e9, -1e9], z: this.T[this.T.length - 1].z + z });
    this.index[name] = k;
    const prev = this.it; this.it = k;
    this.push(at, rot, z); fn(this); this.pop();
    this.it = prev;
    return this;
  }
  /**
   * One shape: `shape` 0 ellipse, 1 rod, 2 rounded box; `at` and `size` (half sizes; a rod's half
   * length and radius) in µm. Options: rot, z, mat, d (density), fill, rim, rw (rim width), R
   * (how far in from the edge the thickness reaches full), round (corner radius), tex (1 grainy,
   * 2 striae, 3 pores, 4 rings and rays, 5 grains), ts (its period, µm), ta (its amount), wob
   * (how far the outline wavers, µm), wf (how often), seed.
   */
  prim(shape, at, size, { rot = 0, z = 0, mat = 'cyto', d = 1, fill = 1, rim = 0, rw = 0.4, R = null, round = 0, tex = 0, ts = 2, ta = 0, wob = 0, wf = 5, seed = 0 } = {}) {
    if (this.n >= this.cap) { const nd = new Float32Array(this.cap * 2 * STRIDE); nd.set(this.data); this.data = nd; this.cap *= 2; }
    const t = this.T[this.T.length - 1], c = Math.cos(t.a), s = Math.sin(t.a);
    const x = t.x + c * at[0] - s * at[1], y = t.y + s * at[0] + c * at[1], a = t.a + rot, zz = t.z + z;
    const m = typeof mat === 'string' ? MAT[mat] : mat;
    const f = m.fluo || [0, 0, 0];
    const Rr = R ?? (shape === 1 ? size[1] : Math.min(size[0], size[1]));
    this.data.set([
      x, y, a, shape,
      size[0], size[1], Rr, round,
      fill * d, rim * d, rw, zz,
      m.abs[0], m.abs[1], m.abs[2], m.phase,
      f[0], f[1], f[2], 0,
      tex, ts, ta, wob,
      wf, seed, this.it, 0,
    ], this.n * STRIDE);
    if (this.it >= 0) {
      const ex = (shape === 1 ? size[0] + size[1] : size[0]) + Math.abs(wob), ey = size[1] + Math.abs(wob);
      const ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), hx = ca * ex + sa * ey, hy = sa * ex + ca * ey;
      const bx = this.items[this.it].box;
      bx[0] = Math.min(bx[0], x - hx); bx[1] = Math.min(bx[1], y - hy); bx[2] = Math.max(bx[2], x + hx); bx[3] = Math.max(bx[3], y + hy);
    }
    this.n++;
    return this;
  }
  ell(at, r, o) { return this.prim(0, at, Array.isArray(r) ? r : [r, r], o); }
  /** A rod (with round ends) from `a` to `b`, radius `r`. */
  rod(a, b, r, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if (l < 1e-6) return this.ell(a, r, o);
    return this.prim(1, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [l / 2, r], { ...o, rot: Math.atan2(dy, dx) });
  }
  box(at, half, o) { return this.prim(2, at, half, o); }
  /**
   * A band along a polyline: short boxes end to end (no beads where they meet), `r` half its
   * width. `pts` may carry a third value, z, per point.
   */
  strip(pts, r, o = {}) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l < 1e-6) continue;
      const z = a.length > 2 ? (a[2] + b[2]) / 2 : 0;
      this.prim(2, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [l / 2 + 0.04, r], { ...o, rot: Math.atan2(dy, dx), z: (o.z || 0) + z, R: o.R ?? r });
    }
    return this;
  }
  done() { return { data: this.data, n: this.n, items: this.items, index: this.index }; }
}

// ---------------------------------------------------------------- pond life

/** A filament of the green alga with spiral chloroplasts, from `a` to `b`. */
export function spirogyra(k, name, { a, b, r = 20, cell = 64, pitch = 46, bands = 2, z = 0, seed = 1 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), half = L / 2;
  return k.item(name, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rot: Math.atan2(dy, dx), z, label: 'Schraubenalge' }, k => {
    k.box([0, 0], [half, r], { mat: 'wall', fill: 0.22, rim: 1.0, rw: 1.3, R: r * 0.85, round: r * 0.8 });
    k.box([0, 0], [half - 1.5, r - 1.5], { mat: 'cyto', fill: 0.12, R: r * 0.6, round: r * 0.7, tex: 1, ts: 4, ta: 0.3, seed });
    const nC = Math.max(1, Math.round(L / cell));
    for (let i = 1; i < nC; i++) { const x = -half + i * L / nC; k.box([x, 0], [0.7, r - 1.2], { mat: 'wall', fill: 0.9, R: 0.6 }); }
    for (let j = 0; j < bands; j++) {
      const ph = j * Math.PI + seed * 1.7, pts = [], dots = [];
      for (let x = -half + 2; x <= half - 2; x += 2.2) {
        const th = TAU * x / pitch + ph;
        pts.push([x, (r - 4) * Math.sin(th), (r - 4) * Math.cos(th)]);
      }
      k.strip(pts, 2.4, { mat: 'chloro', fill: 0.95, R: 1.8, wob: 0.5, wf: 7, seed: seed + j });
      for (let x = -half + 7; x < half - 5; x += 10.5) {
        const th = TAU * x / pitch + ph;
        dots.push(x);
        k.ell([x, (r - 4) * Math.sin(th)], [2.3, 2.3], { mat: 'chloro', fill: 1.0, z: (r - 4) * Math.cos(th), R: 2.3 });
      }
    }
    for (let i = 0; i < nC; i++) {
      const x = -half + (i + 0.5) * L / nC;
      k.ell([x, 0], [7.5, 6], { mat: 'nucleus', fill: 0.9, rim: 0.7, rw: 0.5, tex: 1, ts: 1.8, ta: 0.5, seed: seed + i });
      k.ell([x + 0.8, -0.5], [2.2, 2.2], { mat: 'nucleus', fill: 1.4 });
    }
  });
}
/** A boat-shaped diatom in its glass case, with striae, a raphe and two golden plastids. */
export function pennate(k, name, { at, len = 70, w = 12, rot = 0, z = 0, seed = 1 } = {}) {
  return k.item(name, { at, rot, z, label: 'Kieselalge' }, k => {
    k.ell([0, 0], [len / 2, w / 2], { mat: 'silica', fill: 0.5, rim: 1.1, rw: 0.7, R: w * 0.32, tex: 2, ts: 2.0, ta: 0.55 });
    k.ell([0, 0], [len / 2 - 1.2, w / 2 - 1.0], { mat: 'silica', fill: 0, rim: 0.5, rw: 0.4 });
    k.rod([-len * 0.44, 0], [-len * 0.05, 0], 0.3, { mat: 'silica', fill: 1.4 });
    k.rod([len * 0.05, 0], [len * 0.44, 0], 0.3, { mat: 'silica', fill: 1.4 });
    k.ell([0, 0], [w * 0.16, w * 0.22], { mat: 'silica', fill: 1.0 });
    for (const s of [-1, 1]) k.ell([s * len * 0.02, s * w * 0.17], [len * 0.37, w * 0.19], { mat: 'plastid', fill: 0.85, R: w * 0.14, tex: 1, ts: 2.8, ta: 0.35, wob: 0.5, wf: 6, seed: seed + s });
    for (const s of [-1, 1]) k.ell([s * len * 0.31, 0], [w * 0.11, w * 0.11], { mat: 'oil', fill: 1.0 });
  });
}
/** A round diatom: a glass box like a pill box, with rings of pores and small plastids. */
export function centric(k, name, { at, r = 18, z = 0, seed = 1 } = {}) {
  const R = rng(seed);
  return k.item(name, { at, z, label: 'Kieselalge' }, k => {
    k.ell([0, 0], [r, r], { mat: 'silica', fill: 0.55, rim: 1.3, rw: 0.9, R: r * 0.22, tex: 4, ts: 2.3, ta: 0.6 });
    k.ell([0, 0], [r * 0.82, r * 0.82], { mat: 'silica', fill: 0, rim: 0.5, rw: 0.5 });
    const n = 8 + Math.floor(R() * 5);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R() * 0.4, d = r * (0.35 + 0.35 * R());
      k.ell([Math.cos(a) * d, Math.sin(a) * d], [r * 0.15, r * 0.1], { mat: 'plastid', fill: 0.9, rot: a, R: r * 0.08 });
    }
  });
}
/** A colony of hundreds of green cells on a ball of jelly, with daughter colonies inside, turning. */
export function volvox(k, name, { at, r = 78, t = 0, z = 0, seed = 2, spin = 0.22, daughters = 4 } = {}) {
  const R = rng(seed);
  return k.item(name, { at, z, label: 'Kugelalge' }, k => {
    k.ell([0, 0], [r, r], { mat: 'jelly', fill: 0.5, rim: 2.2, rw: 1.6, R: r });
    const ball = (cx, cy, cz, rad, N, cellR, ang, tilt) => {
      for (let i = 0; i < N; i++) {
        const yy = 1 - 2 * (i + 0.5) / N, rr = Math.sqrt(1 - yy * yy), th = i * 2.39996323 + ang;
        const x = Math.cos(th) * rr, zz = Math.sin(th) * rr;
        const y2 = yy * Math.cos(tilt) - zz * Math.sin(tilt), z2 = yy * Math.sin(tilt) + zz * Math.cos(tilt);
        const face = Math.abs(z2);
        k.ell([cx + x * rad, cy + y2 * rad], [cellR * (0.45 + 0.55 * face), cellR], { mat: 'chloro', fill: 0.9, z: cz + z2 * rad * 0.3, R: cellR, rot: Math.atan2(y2, x) });
      }
    };
    ball(0, 0, 0, r * 0.97, 420, 2.1, t * spin, 0.55);
    for (let j = 0; j < daughters; j++) {
      const a = j / daughters * TAU + R() * 0.8 + t * spin * 0.6, d = r * (0.32 + 0.18 * R()), dr = r * (0.2 + 0.06 * R());
      k.ell([Math.cos(a) * d, Math.sin(a) * d * 0.8], [dr, dr], { mat: 'jelly', fill: 0.8, rim: 0.8, rw: 0.8, z: (R() - 0.5) * r * 0.15 });
      ball(Math.cos(a) * d, Math.sin(a) * d * 0.8, (R() - 0.5) * r * 0.15, dr * 0.95, 110, 1.6, t * spin * 1.3 + j, 0.4 + j);
    }
  });
}
/** A slipper-shaped ciliate, its cilia beating in waves. Swims along +x of its frame. */
export function ciliate(k, name, { at, len = 150, w = 46, rot = 0, z = 0, t = 0, seed = 4 } = {}) {
  const R = rng(seed), a = len / 2, b = w / 2;
  return k.item(name, { at, rot, z, label: 'Pantoffeltierchen' }, k => {
    k.ell([0, 0], [a, b], { mat: 'ciliate', fill: 1.0, rim: 1.6, rw: 0.9, R: b * 0.75, tex: 1, ts: 2.0, ta: 0.9, wob: 1.0, wf: 3, seed });
    k.ell([a * 0.1, b * 0.42], [a * 0.36, b * 0.2], { mat: 'cyto', fill: -0.45, rot: 0.12, R: b * 0.15 });
    k.ell([-a * 0.04, -b * 0.05], [a * 0.19, b * 0.33], { mat: 'nucleus', fill: 0.75, rim: 0.5, rw: 0.5, tex: 1, ts: 1.6, ta: 0.4, seed });
    for (let i = 0; i < 9; i++) {
      const x = (R() - 0.5) * a * 1.3, y = (R() - 0.5) * b * 1.1, rr = 3 + R() * 2.5;
      k.ell([x, y], [rr, rr], { mat: 'food', fill: 0.9, rim: 0.7, rw: 0.6, tex: 1, ts: 1.2, ta: 0.6, seed: i });
    }
    for (const s of [-1, 1]) {
      const cx = s * a * 0.58, pump = 0.6 + 0.4 * Math.sin(t * 2.2 + s);
      k.ell([cx, 0], [5 * pump, 5 * pump], { mat: 'cyto', fill: -0.7, rim: 0.7, rw: 0.5 });
      for (let i = 0; i < 7; i++) { const q = i / 7 * TAU; k.rod([cx + Math.cos(q) * 6, Math.sin(q) * 6], [cx + Math.cos(q) * 15, Math.sin(q) * 15], 0.7, { mat: 'cyto', fill: -0.35 }); }
    }
    const N = 120;
    for (let i = 0; i < N; i++) {
      const th = i / N * TAU, px = a * Math.cos(th), py = b * Math.sin(th);
      let nx = px / (a * a), ny = py / (b * b); const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      const beat = 0.75 * Math.sin(t * 13 - i * 0.55), c = Math.cos(beat), s = Math.sin(beat);
      const dx = nx * c - ny * s, dy = nx * s + ny * c;
      k.rod([px + nx * 0.6, py + ny * 0.6], [px + dx * 7.5, py + dy * 7.5], 0.32, { mat: 'cyto', fill: 1.6 });
    }
  });
}
/** A green flagellate, spindle-shaped, with a red eyespot; swims along +x of its frame and flexes. */
export function euglena(k, name, { at, len = 52, w = 12, rot = 0, z = 0, t = 0, seed = 5 } = {}) {
  const R = rng(seed), flex = 0.18 * Math.sin(t * 2.4 + seed);
  return k.item(name, { at, rot, z, label: 'Augentierchen' }, k => {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const q = i / 10 - 0.5; pts.push([q * len, Math.sin(q * 3.1 + flex * 6) * flex * len * 0.25]); }
    for (let i = 1; i < pts.length; i++) {
      const q = (i - 0.5) / 10, wd = w / 2 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.06, q))) ** 0.8;
      k.strip([pts[i - 1], pts[i]], wd, { mat: 'cyto', fill: 0.9, R: wd * 0.8 });
    }
    for (let i = 0; i < 14; i++) {
      const q = 0.15 + R() * 0.7, p = pts[Math.round(q * 10)], wd = w * 0.3 * Math.sin(Math.PI * q);
      k.ell([p[0] + (R() - 0.5) * 4, p[1] + (R() - 0.5) * wd], [2.6, 1.3], { mat: 'chloro', fill: 0.9, rot: (R() - 0.5) * 0.8 });
    }
    k.ell([pts[8][0], pts[8][1] - w * 0.12], [1.5, 1.2], { mat: 'eyespot', fill: 1.4 });
    const fl = [];
    for (let i = 0; i <= 12; i++) { const q = i / 12; fl.push([len / 2 + q * len * 0.7, pts[10][1] + Math.sin(q * 7 - t * 16) * 4 * q]); }
    k.strip(fl, 0.25, { mat: 'cyto', fill: 1.4 });
  });
}
/** A round green cell turned red by its pigment, in a clear wall. */
export function redCell(k, name, { at, r = 11, z = 0, seed = 6 } = {}) {
  return k.item(name, { at, z, label: 'Blutregenalge' }, k => {
    k.ell([0, 0], [r * 1.45, r * 1.45], { mat: 'jelly', fill: 0.6, rim: 1.4, rw: 0.8 });
    k.ell([0, 0], [r, r], { mat: 'chloro', fill: 0.55, R: r * 0.6, tex: 1, ts: 2.2, ta: 0.4, seed });
    k.ell([r * 0.1, -r * 0.05], [r * 0.62, r * 0.55], { mat: 'eyespot', fill: 1.0, R: r * 0.5, wob: 0.8, wf: 4, seed, tex: 1, ts: 1.6, ta: 0.4 });
  });
}
/** Bits of this and that at different depths, and bacteria jiggling. */
export function bits(k, { region, n = 14, bacteria = 60, t = 0, seed = 9, zs = 16 } = {}) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = region[0] + R() * (region[2] - region[0]), y = region[1] + R() * (region[3] - region[1]), r = 3 + R() * 11;
    k.ell([x, y], [r, r * (0.5 + 0.5 * R())], { mat: 'debris', fill: 0.5 + R() * 0.6, rim: 0.4, rw: 0.6, rot: R() * TAU, z: (R() - 0.5) * 2 * zs, wob: r * 0.12, wf: 2 + R() * 2, seed: i, tex: 1, ts: 2.5, ta: 0.5 });
  }
  for (let i = 0; i < bacteria; i++) {
    const x0 = region[0] + R() * (region[2] - region[0]), y0 = region[1] + R() * (region[3] - region[1]);
    const p = R() * 100, x = x0 + 2.2 * Math.sin(t * 1.7 + p) + 1.2 * Math.sin(t * 3.1 + p * 2), y = y0 + 2.2 * Math.cos(t * 1.3 + p * 1.4) + 1.2 * Math.sin(t * 2.7 + p);
    const a = R() * TAU + 0.6 * Math.sin(t * 0.9 + p), l = 1.2 + R() * 1.6;
    k.rod([x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l], 0.55, { mat: 'cyto', fill: 1.8, z: (R() - 0.5) * 2 * zs });
  }
  return k;
}
/** A drop of pond water at time `t`: two filaments of green algae, diatoms, a colony, a ciliate swimming through. */
export function pond({ t = 0, seed = 1, swim = [190, -40, -22, 4] } = {}) {
  const k = new Slide(), R = rng(seed);
  spirogyra(k, 'spiro1', { a: [-360, -150], b: [360, 40], r: 21, z: -3, seed: 2 });
  spirogyra(k, 'spiro2', { a: [-80, 380], b: [300, -380], r: 17, cell: 58, pitch: 40, z: 9, seed: 5 });
  volvox(k, 'volvox', { at: [-120, 150], r: 82, t, z: 4, seed: 3 });
  const pens = [[-210, -10, 96, 15, 0.4], [40, 140, 74, 12, -0.9], [150, -30, 58, 10, 1.25], [-40, -230, 66, 11, 2.6], [215, 160, 48, 9, 0.2], [-260, 120, 52, 9, 1.9], [90, 245, 82, 13, 2.9]];
  pens.forEach(([x, y, l, w, a], i) => pennate(k, `diatom${i + 1}`, { at: [x + 1.2 * Math.sin(t * 0.3 + i), y], len: l, w, rot: a, z: (R() - 0.5) * 10, seed: 10 + i }));
  [[-20, 40, 21], [250, 40, 15], [-180, -140, 13]].forEach(([x, y, r], i) => centric(k, `centric${i + 1}`, { at: [x, y], r, z: (R() - 0.5) * 8, seed: 20 + i }));
  const [x0, y0, vx, vy] = swim;
  const heading = Math.atan2(vy, vx) + 0.12 * Math.sin(t * 0.7);
  ciliate(k, 'ciliate', { at: [x0 + vx * t, y0 + vy * t + 6 * Math.sin(t * 0.8)], rot: heading, z: 1, t, seed: 4 });
  [[-60, -120, 0.3], [200, 100, 2.6], [-230, 230, -0.8], [110, -220, 1.9], [-280, -60, 0.9]].forEach(([x, y, a], i) => {
    const sp = 7 + i;
    euglena(k, `euglena${i + 1}`, { at: [x + Math.cos(a) * sp * t, y + Math.sin(a) * sp * t], rot: a, z: (R() - 0.5) * 8, t, seed: 40 + i });
  });
  [[30, -110, 10], [-250, 10, 12], [175, 210, 9]].forEach(([x, y, r], i) => redCell(k, `red${i + 1}`, { at: [x, y], r, z: (R() - 0.5) * 6, seed: 50 + i }));
  bits(k, { region: [-300, -300, 300, 300], n: 16, bacteria: 70, t, seed: 31 });
  return k.done();
}

// ---------------------------------------------------------------- stained and counted

/**
 * The skin of an onion stained with iodine: long cells like bricks in rows, a nucleus in each,
 * the walls golden. The cell called 'cell' (with its nucleus 'nucleus') lies near `mark`.
 */
export function onion({ seed = 3, region = [-420, -320, 420, 320], row = 56, mark = [0, 0] } = {}) {
  const k = new Slide(), R = rng(seed);
  const rows = [];
  for (let y = region[1] - row; y <= region[3] + row; y += row) rows.push(y + (R() - 0.5) * 8);
  const wavy = (y, ph) => { const pts = []; for (let x = region[0] - 40; x <= region[2] + 40; x += 18) pts.push([x, y + 2.6 * Math.sin(x / 47 + ph) + 1.6 * Math.sin(x / 19 + ph * 2)]); return pts; };
  const yAt = (j, x) => rows[j] + 2.6 * Math.sin(x / 47 + j) + 1.6 * Math.sin(x / 19 + j * 2);
  rows.forEach((y, j) => k.strip(wavy(y, j), 1.5, { mat: 'iowall', fill: 1.0, R: 1.0 }));
  let best = null, bestD = 1e9;
  for (let j = 0; j < rows.length - 1; j++) {
    let x = region[0] - 60 - R() * 200;
    while (x < region[2] + 40) {
      const len = 150 + R() * 140, x1 = x + len, sl = (R() - 0.5) * 30;
      const ya = yAt(j, x1), yb = yAt(j + 1, x1 + sl);
      k.strip([[x1, ya], [x1 + sl, yb]], 1.4, { mat: 'iowall', fill: 1.0, R: 1.0 });
      const cx = (x + x1) / 2, cy = (rows[j] + rows[j + 1]) / 2, hh = (rows[j + 1] - rows[j]) / 2 - 3.5;
      k.box([cx, cy], [len / 2 - 6, hh], { mat: 'iodine', fill: 0.15, R: 4, round: 10, tex: 1, ts: 9, ta: 0.5, seed: j * 31 + x });
      const nx = cx + (R() - 0.5) * len * 0.6, ny = cy + (R() - 0.5) * hh * 0.6;
      const d = Math.hypot(nx - mark[0], ny - mark[1]);
      const nuc = { x: nx, y: ny, a: (R() - 0.5) * 0.5, rx: 11 + R() * 4, ry: 8 + R() * 2.5 };
      if (d < bestD) { bestD = d; best = { nuc, cell: [cx, cy, len, hh] }; }
      else drawNucleus(k, nuc, R, null);
      x = x1 + sl * 0.5;
    }
  }
  k.item('cell', { label: 'Zelle' }, k => k.box([best.cell[0], best.cell[1]], [best.cell[2] / 2, best.cell[3] + 3.5], { mat: 'iodine', fill: 0 }));
  drawNucleus(k, best.nuc, R, 'nucleus');
  return k.done();
}
function drawNucleus(k, n, R, name) {
  const draw = k => {
    k.ell([n.x, n.y], [n.rx, n.ry], { mat: 'iodine', fill: 1.1, rim: 0.9, rw: 0.8, R: n.ry * 0.7, rot: n.a, tex: 1, ts: 1.6, ta: 0.55, seed: n.x });
    const m = 1 + Math.floor(R() * 2);
    for (let i = 0; i < m; i++) k.ell([n.x + (R() - 0.5) * n.rx * 0.8, n.y + (R() - 0.5) * n.ry * 0.7], [2.0 + R(), 2.0 + R()], { mat: 'iodine', fill: 1.6 });
  };
  if (name) k.item(name, { label: 'Zellkern' }, draw); else draw(k);
  // strands of cytoplasm from the nucleus out into the cell
  for (let i = 0; i < 4; i++) {
    const a = R() * TAU, l = 20 + R() * 40;
    k.rod([n.x + Math.cos(a) * n.rx, n.y + Math.sin(a) * n.ry], [n.x + Math.cos(a) * (n.rx + l), n.y + Math.sin(a) * (n.ry + l * 0.3)], 0.8, { mat: 'iodine', fill: 0.4 });
  }
}

/**
 * A counting chamber with diluted blood: the etched grid (a group square of 200 µm in sixteen
 * squares of 50 µm, triple lines around it) and red blood cells, a few white ones. Returns the
 * slide and `cells`, the red cells inside the group square in the order they are counted (row by
 * row, snaking).
 */
export function blood({ seed = 6, region = [-260, -260, 260, 260], density = 1 / 560, white = 3 } = {}) {
  const k = new Slide(), R = rng(seed);
  const G = 200, s = G / 4;
  const line = (x0, y0, x1, y1, r = 0.6) => k.box([(x0 + x1) / 2, (y0 + y1) / 2], [Math.max(Math.abs(x1 - x0) / 2, r), Math.max(Math.abs(y1 - y0) / 2, r)], { mat: 'etch', fill: 1.4, R: 0.5, z: -2 });
  const lo = region[0] - 40, hi = region[2] + 40;
  for (const g of [-G / 2, G / 2, -G * 1.5, G * 1.5]) for (const o of [-5, 0, 5]) { line(g + o, lo, g + o, hi); line(lo, g + o, hi, g + o); }
  for (let i = 1; i < 4; i++) { const p = -G / 2 + i * s; line(p, -G / 2, p, G / 2, 0.45); line(-G / 2, p, G / 2, p, 0.45); }
  for (const c of [-G, G]) for (let i = 1; i < 4; i++) { const p = c - G / 2 + i * s; line(p, -G / 2 - G, p, G / 2 + G, 0.45); line(-G / 2 - G, p, G / 2 + G, p, 0.45); }
  const pts = [], minD = 8.2;
  const area = (region[2] - region[0]) * (region[3] - region[1]), N = Math.round(area * density);
  for (let i = 0; i < N * 3 && pts.length < N; i++) {
    const p = [region[0] + R() * (region[2] - region[0]), region[1] + R() * (region[3] - region[1])];
    if (pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > minD)) pts.push(p);
  }
  k.item('cells', { label: 'Blutkörperchen' }, k => {
    for (const [x, y] of pts) {
      const r = 3.6 + R() * 0.5, e = 1 + (R() - 0.5) * 0.12;
      k.ell([x, y], [r * e, r / e], { mat: 'hb', fill: 0.55, rim: 0.55, rw: 0.5, R: 1.6, rot: R() * TAU, z: (R() - 0.5) * 1.5 });
      k.ell([x, y], [r * 0.48, r * 0.48], { mat: 'hb', fill: -0.3, R: r * 0.4, z: 0 });
    }
  });
  for (let i = 0; i < white; i++) {
    const x = region[0] + 40 + R() * (region[2] - region[0] - 80), y = region[1] + 40 + R() * (region[3] - region[1] - 80), r = 6.2 + R();
    k.ell([x, y], [r, r], { mat: 'cyto', fill: 1.0, rim: 0.8, rw: 0.5, tex: 1, ts: 0.9, ta: 0.8, seed: i });
    for (let j = 0; j < 3; j++) { const a = j * 2.1 + R(); k.ell([x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2], [2.1, 1.5], { mat: 'nucleus', fill: 1.2, rot: a }); }
  }
  const inside = pts.filter(([x, y]) => Math.abs(x) < G / 2 && Math.abs(y) < G / 2);
  const order = ([x, y]) => { const r = Math.floor((y + G / 2) / s), c = Math.floor((x + G / 2) / s), cc = r % 2 ? 3 - c : c; return (r * 4 + cc) * 1e4 + (r % 2 ? -x : x) + y * 0.01; };
  inside.sort((a, b) => order(a) - order(b));
  return { ...k.done(), cells: inside, group: G };
}

// ---------------------------------------------------------------- fluorescence

const sm = t => t * t * (3 - 2 * t);
/**
 * A cell dividing, stained in three colours: DNA blue, the microtubules green, actin red.
 * `stage` runs from 0 (between divisions) through 1 prophase, 2 metaphase, 3 anaphase to 4
 * telophase, smoothly between; neighbours lie flat around it. The dividing cell is 'cell'.
 */
export function mitosis({ stage = 2, t = 0, seed = 7, neighbours = true } = {}) {
  const k = new Slide(), R = rng(seed);
  const s = Math.max(0, Math.min(4, stage));
  const key = (vals) => { const i = Math.min(3, Math.floor(s)), f = sm(s - i); return vals[i] + (vals[i + 1] - vals[i]) * f; };
  const wob = 0.4 * Math.sin(t * 0.8);
  // neighbours between divisions
  if (neighbours) {
    [[-46, -30, 0.3, 26, 19], [44, -34, -0.5, 24, 18], [-40, 38, 2.4, 25, 17], [46, 36, 1.0, 22, 19], [2, -58, 1.6, 22, 15], [0, 60, 0.2, 24, 15]].forEach(([x, y, a, rx, ry], i) => flatCell(k, { x, y, a, rx, ry, seed: seed * 10 + i }));
  }
  k.item('cell', { label: 'Zelle' }, k => {
    // the outline: flat, then round, then long, then pinched in two. One closed line, so no
    // second outline shows through while it pinches.
    const rx = key([20, 17, 15, 19, 21]), ry = key([16, 15.5, 15, 13.5, 12.5]), pinch = key([0, 0, 0, 0.15, 1]);
    const waist = th => 1 - pinch * 0.82 * Math.exp(-(Math.cos(th) ** 2) / 0.05);
    const edge = [];
    for (let j = 0; j <= 80; j++) {
      const th = j / 80 * TAU, w = 1 + (0.025 + 0.01 * wob) * Math.sin(th * 4 + seed) + 0.012 * Math.sin(th * 7 + seed * 2);
      edge.push([rx * Math.cos(th) * w, ry * Math.sin(th) * w * waist(th)]);
    }
    k.strip(edge, 0.3, { mat: 'actin', fill: 0.62 });
    if (pinch < 0.99) k.ell([0, 0], [rx, ry], { mat: 'actin', fill: 0.035 * (1 - pinch), R: 2 });
    if (pinch > 0.01) for (const sx of [-1, 1]) k.ell([sx * rx * 0.52, 0], [rx * 0.46, ry * 0.92], { mat: 'actin', fill: 0.035 * pinch, R: 2 });
    // the contractile ring, seen edge on: a faint line across the furrow, bright where it turns
    if (pinch > 0.01) {
      const fy = ry * waist(Math.PI / 2);
      k.rod([0, -fy], [0, fy], 0.3, { mat: 'actin', fill: 0.8 * pinch });
      for (const sy of [-1, 1]) k.ell([0, sy * fy], [0.7, 1.0], { mat: 'actin', fill: 1.6 * pinch });
    }
    // the nucleus between divisions: DNA spread out, fading as it condenses
    const nuc = 1 - sm(Math.min(1, s / 1.2));
    if (nuc > 0.01) k.ell([0, 0], [9.5, 8], { mat: 'dapi', fill: 0.75 * nuc, rim: 0.5 * nuc, rw: 0.6, tex: 1, ts: 1.4, ta: 0.6, seed, R: 3 });
    // the poles and the spindle: one centrosome beside the nucleus that becomes two
    const P = key([0.6, 7, 10.5, 13, 15]), py = -9 * (1 - sm(Math.min(1, s)));
    const poles = [[-P, py], [P, py]];
    const tub = key([0.55, 0.75, 1, 0.95, 0.6]), lmax = key([21, 9, 7, 7, 6]), bendK = key([0.6, 0.3, 0.2, 0.2, 0.2]);
    for (const [px, pY] of poles) {
      k.ell([px, pY], [1.0, 1.0], { mat: 'tubulin', fill: 2.2 });
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU + R() * 0.3 + (px < 0 ? 0.17 : 0), l = lmax * (0.6 + 0.4 * R()), bend = (R() - 0.5) * bendK, pts = [];
        const inward = Math.cos(a) * Math.sign(-px || 1) > 0.5 && s > 0.8;
        for (let j = 0; j <= 8; j++) { const q = j / 8, aa = a + bend * q * q; pts.push([px + Math.cos(aa) * l * q, pY + Math.sin(aa) * l * q]); }
        k.strip(pts, 0.14, { mat: 'tubulin', fill: tub * 0.95 * (inward ? 0.25 : 1) });
      }
    }
    // chromosomes: threads that shorten into rods, line up, split and go to the poles
    const nCh = 8, len = key([5, 5.5, 2.6, 2.4, 1.6]), rad = key([0.3, 0.42, 0.62, 0.6, 0.55]);
    const vis = sm(Math.min(1, Math.max(0, (s - 0.3) / 0.8))) * (1 - sm(Math.max(0, Math.min(1, (s - 3.4) / 0.6))));
    const rodK = sm(Math.min(1, Math.max(0, (s - 1.3) / 0.5)));
    const split = sm(Math.max(0, Math.min(1, s - 2))), toPlate = sm(Math.max(0, Math.min(1, s - 1)));
    const fibres = rodK * (1 - sm(Math.max(0, Math.min(1, (s - 3.0) / 0.5))));
    for (let i = 0; i < nCh; i++) {
      const ang = i / nCh * TAU + R() * 0.5, rr = 3 + R() * 4.5;
      const y0 = (i - (nCh - 1) / 2) * 2.0 + (R() - 0.5) * 0.6;
      const xj = (R() - 0.5) * 1.4, tilt = (R() - 0.5) * 0.9;
      const home = [Math.cos(ang) * rr, Math.sin(ang) * rr * 0.85];
      for (const side of [-1, 1]) {
        const base = [home[0] * (1 - toPlate) + xj * toPlate, home[1] + (y0 - home[1]) * toPlate];
        const pole = side < 0 ? poles[0] : poles[1];
        const at = [base[0] + side * 0.5 * (1 - split) + (pole[0] * 0.78 - base[0]) * split, base[1] + (y0 * 0.35 - base[1]) * split];
        if (vis * (1 - rodK) > 0.01) {
          const pts = [];
          for (let j = 0; j <= 6; j++) { const q = j / 6 - 0.5, a0 = ang + i + side * 0.3; pts.push([at[0] + Math.cos(a0) * len * q + Math.sin(q * 5 + i) * 0.9, at[1] + Math.sin(a0) * len * q + Math.cos(q * 4 + i + side) * 0.9]); }
          k.strip(pts, rad, { mat: 'dapi', fill: 1.5 * vis * (1 - rodK) });
        }
        if (vis * rodK > 0.01) {
          const a0 = (1 - split) * (Math.PI / 2 + tilt) + split * (side < 0 ? Math.PI : 0), c = Math.cos(a0), sn = Math.sin(a0), L = len / 2;
          k.rod([at[0] - c * L, at[1] - sn * L], [at[0] + c * L, at[1] + sn * L], rad, { mat: 'dapi', fill: 1.7 * vis * rodK });
          if (fibres > 0.01) k.strip([[pole[0], pole[1]], [at[0], at[1]]], 0.2, { mat: 'tubulin', fill: tub * 1.1 * fibres });
        }
      }
    }
    // the midzone and then the bridge between the two
    const mid = sm(Math.max(0, Math.min(1, s - 2.4)));
    if (mid > 0.01) {
      for (let i = 0; i < 7; i++) {
        const y = (i - 3) * 1.3 * (1 - 0.75 * pinch), pts = [];
        for (let j = 0; j <= 6; j++) { const q = j / 6 - 0.5; pts.push([q * P * 1.5, y * (1 + 0.5 * Math.abs(q * 2)) * 0.9]); }
        k.strip(pts, 0.13, { mat: 'tubulin', fill: mid * 0.6 });
      }
    }
    if (pinch > 0.05) k.rod([-2.2, 0], [2.2, 0], 0.55, { mat: 'tubulin', fill: 2.6 * pinch });
    // two new nuclei
    const re = sm(Math.max(0, (s - 3.3) / 0.7));
    if (re > 0.01) for (const sx of [-1, 1]) k.ell([sx * P * 0.8, 0], [4.6, 5.6], { mat: 'dapi', fill: 1.2 * re, rim: 0.6 * re, rw: 0.5, tex: 1, ts: 1.2, ta: 0.5, seed: seed + sx, R: 2 });
  });
  return k.done();
}
function flatCell(k, { x, y, a, rx, ry, seed }) {
  const R = rng(seed);
  // the nucleus lies toward the middle of the picture, so that it shows in the field
  const d = Math.hypot(x, y) || 1, gx = -x / d * rx * 0.4, gy = -y / d * ry * 0.4, c = Math.cos(-a), s = Math.sin(-a);
  const nx = c * gx - s * gy, ny = s * gx + c * gy;
  const inside = (px, py, m) => (px / rx) ** 2 + (py / ry) ** 2 < m;
  k.push([x, y], a, (R() - 0.5) * 0.8);
  k.ell([0, 0], [rx, ry], { mat: 'actin', fill: 0.04, rim: 0.28, rw: 0.45, R: 1.2, wob: 1.6, wf: 3, seed });
  // stress fibres along the cell, ending inside its outline
  for (let i = 0; i < 14; i++) {
    const yy = (R() - 0.5) * ry * 1.5, aa = (R() - 0.5) * 0.35, f = 0.35 + 0.3 * R(), ca = Math.cos(aa), sa = Math.sin(aa);
    let l0 = 0, l1 = 0;
    while (l1 < 2 * rx && inside(ca * l1, yy + sa * l1, 0.8)) l1 += 0.5;
    while (l0 < 2 * rx && inside(-ca * l0, yy - sa * l0, 0.8)) l0 += 0.5;
    if (l0 + l1 > 4) k.rod([-ca * l0, yy - sa * l0], [ca * l1, yy + sa * l1], 0.15, { mat: 'actin', fill: f });
  }
  k.ell([nx, ny], [8.2, 6.6], { mat: 'dapi', fill: 0.8, rim: 0.35, rw: 0.6, R: 2.5, tex: 1, ts: 1.1, ta: 0.65, rot: R(), seed });
  for (let i = 0; i < 2; i++) k.ell([nx + (R() - 0.5) * 6, ny + (R() - 0.5) * 4], [1.5, 1.2], { mat: 'dapi', fill: -0.35 });
  // the microtubules from the centrosome beside the nucleus out to the edge
  const ccx = nx + 1.5, ccy = ny - 7.4;
  k.ell([ccx, ccy], [0.8, 0.8], { mat: 'tubulin', fill: 2.4 });
  for (let i = 0; i < 34; i++) {
    const a0 = i / 34 * TAU + R() * 0.25, bend = (R() - 0.5) * 1.4, pts = [];
    for (let j = 0; j <= 24; j++) {
      const q = j / 24, aa = a0 + bend * q, L = rx * 1.7 * q, px = ccx + Math.cos(aa) * L, py = ccy + Math.sin(aa) * L * (ry / rx);
      if (!inside(px, py, 0.88)) break;
      pts.push([px, py]);
    }
    if (pts.length > 2) k.strip(pts, 0.11, { mat: 'tubulin', fill: 0.5 });
  }
  k.pop();
}

// ---------------------------------------------------------------- unstained, and in the dark

/** Cells from the inside of a cheek, unstained: flat, wrinkled, nearly as clear as the water. */
export function cheek({ seed = 8, region = [-300, -300, 300, 300] } = {}) {
  const k = new Slide(), R = rng(seed);
  const spots = [[-120, -90], [90, -130], [-40, 120], [150, 90], [-200, 80], [60, 10], [210, -60], [-150, 210]];
  spots.forEach(([x, y], i) => {
    k.item(`cell${i + 1}`, { at: [x, y], rot: R() * TAU, label: 'Zelle' }, k => {
      const rx = 42 + R() * 18, ry = 34 + R() * 14;
      k.ell([0, 0], [rx, ry], { mat: 'cyto', fill: 0.55, rim: 1.0, rw: 0.7, R: 3, wob: 6, wf: 5 + R() * 3, seed: i, tex: 1, ts: 3, ta: 0.4 });
      for (let j = 0; j < 4; j++) {
        const pts = [], a = R() * TAU, l = 15 + R() * 25, ox = (R() - 0.5) * rx, oy = (R() - 0.5) * ry;
        for (let q = 0; q <= 6; q++) { const u = q / 6 - 0.5; pts.push([ox + Math.cos(a) * l * u + Math.sin(u * 4 + j) * 3, oy + Math.sin(a) * l * u]); }
        k.strip(pts, 0.7, { mat: 'cyto', fill: 1.4 });
      }
      k.ell([(R() - 0.5) * 10, (R() - 0.5) * 8], [5.5, 4.6], { mat: 'nucleus', fill: 1.5, rim: 0.8, rw: 0.5, tex: 1, ts: 1, ta: 0.5, seed: i, R: 2 });
      for (let j = 0; j < 30; j++) { const a = R() * TAU, d = R() * rx * 0.8; k.ell([Math.cos(a) * d, Math.sin(a) * d * ry / rx], [0.6, 0.6], { mat: 'cyto', fill: 2.6 }); }
    });
  });
  bits(k, { region, n: 6, bacteria: 90, seed: seed + 3, zs: 4 });
  return k.done();
}
/** A sample of diatoms for the dark field: boats, discs, a star-shaped colony, a ribbon, grains of sand. */
export function diatoms({ seed = 12 } = {}) {
  const k = new Slide(), R = rng(seed);
  pennate(k, 'boat', { at: [-60, -40], len: 120, w: 20, rot: 0.35, seed: 1 });
  pennate(k, 'boat2', { at: [80, 70], len: 84, w: 14, rot: -0.7, seed: 2 });
  pennate(k, 'boat3', { at: [70, -110], len: 60, w: 10, rot: 2.6, seed: 3 });
  centric(k, 'disc', { at: [-20, 95], r: 34, seed: 4 });
  centric(k, 'disc2', { at: [120, -20], r: 18, seed: 5 });
  centric(k, 'disc3', { at: [-140, 50], r: 13, seed: 6 });
  k.item('star', { at: [-110, -140], label: 'Sternalge' }, k => {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2;
      k.push([Math.cos(a) * 34, Math.sin(a) * 34], a);
      k.box([0, 0], [32, 2.4], { mat: 'silica', fill: 0.6, rim: 1.0, rw: 0.5, R: 1.2, round: 2.2, tex: 2, ts: 1.6, ta: 0.4 });
      k.ell([4, 0], [14, 1.2], { mat: 'plastid', fill: 0.8 });
      k.pop();
    }
  });
  k.item('ribbon', { at: [130, 150], rot: -0.25, label: 'Bandalge' }, k => {
    for (let i = 0; i < 9; i++) {
      k.box([(i - 4) * 6.4, 0], [3.0, 26], { mat: 'silica', fill: 0.55, rim: 1.0, rw: 0.5, R: 1.4, round: 2.5, tex: 2, ts: 1.5, ta: 0.4 });
      k.ell([(i - 4) * 6.4, 0], [1.6, 16], { mat: 'plastid', fill: 0.85 });
    }
  });
  for (let i = 0; i < 9; i++) {
    const a = R() * TAU, d = 150 + R() * 70, r = 6 + R() * 10;
    k.ell([Math.cos(a) * d, Math.sin(a) * d], [r, r * (0.6 + 0.4 * R())], { mat: 'silica', fill: 0.9, rim: 0.8, rw: 0.8, R: r * 0.5, rot: R() * TAU, wob: r * 0.3, wf: 3 + R() * 2, seed: i, z: (R() - 0.5) * 16 });
  }
  bits(k, { region: [-220, -220, 220, 220], n: 8, bacteria: 30, seed: seed + 1, zs: 10 });
  return k.done();
}
