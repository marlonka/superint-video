/**
 * security-xray: luggage built in code. Everything is made of a few kinds of solid (box, box
 * with rounded corners, ellipsoid, cylinder), each of one material from MAT, in centimetres.
 * A hollow thing is a solid with a smaller one of the same material taken out (density −1); a
 * full one has its contents added inside. The scanner sees through all of it, so an object is
 * recognised by what it is built from: the cells of a battery, the magnet of a speaker, the
 * spring in a pen, the shank in a shoe, the teeth of a zip.
 *
 *   const b = new Build();
 *   b.item('keys', { at: [x, y, z], rot: [rx, ry, rz] }, k => { k.box('steel', …); … });
 *   const bag = b.done();                     // → S.bag(bag)
 *
 * Bag coordinates: x along the belt, z across it, y up through the bag (the beam's direction).
 * Places: backpack(), suitcase(), parcel({ seed }). Items are everyday things only.
 */
import { MAT } from './xray.js';

// ---------------------------------------------------------------- 3 × 3 frames

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul3 = (a, b) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
};
const app3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const rx3 = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const ry3 = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rz3 = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
/** Euler angles applied as Ry · Rx · Rz. */
export const rot3 = (r = [0, 0, 0]) => mul3(mul3(ry3(r[1] || 0), rx3(r[0] || 0)), rz3(r[2] || 0));
/** The turn that carries the y axis onto direction d. */
function yTo(d) {
  const l = Math.hypot(d[0], d[1], d[2]) || 1, u = [d[0] / l, d[1] / l, d[2] / l];
  const c = u[1];
  if (c > 0.999999) return I3.slice();
  if (c < -0.999999) return [1, 0, 0, 0, -1, 0, 0, 0, -1];
  const ax = [u[2], 0, -u[0]], al = Math.hypot(ax[0], ax[2]), k = [ax[0] / al, 0, ax[2] / al];
  const s = Math.sqrt(1 - c * c), t = 1 - c;
  return [
    t * k[0] * k[0] + c, t * k[0] * k[1] - s * k[2], t * k[0] * k[2] + s * k[1],
    t * k[0] * k[1] + s * k[2], t * k[1] * k[1] + c, t * k[1] * k[2] - s * k[0],
    t * k[0] * k[2] - s * k[1], t * k[1] * k[2] + s * k[0], t * k[2] * k[2] + c,
  ];
}

/** A seeded generator of numbers in [0, 1). */
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the builder

export class Build {
  constructor() {
    this.cap = 2048; this.data = new Float32Array(this.cap * 24); this.n = 0;
    this.items = []; this.index = {};
    this.frames = [{ R: I3.slice(), t: [0, 0, 0] }];
    this.cur = 0;
    this.items.push({ name: '_', label: '', paint: 0, corners: [] });
  }
  top() { return this.frames[this.frames.length - 1]; }
  /** Move and turn the frame for what follows, until pop(). */
  push(at = [0, 0, 0], rot = [0, 0, 0], R = null) {
    const f = this.top();
    const t = app3(f.R, at);
    this.frames.push({ R: mul3(f.R, R || rot3(rot)), t: [f.t[0] + t[0], f.t[1] + t[1], f.t[2] + t[2]] });
    return this;
  }
  pop() { this.frames.pop(); return this; }
  /** One thing in the bag, with its own name (for markers and selection) and frame. */
  item(name, { at = [0, 0, 0], rot = [0, 0, 0], R = null, paint = 0, label = name } = {}, fn = () => {}) {
    const k = this.items.length;
    this.items.push({ name, label, paint, corners: [], at });
    this.index[name] = k;
    const prev = this.cur; this.cur = k;
    this.push(at, rot, R); fn(this); this.pop();
    this.cur = prev;
    return k;
  }
  prim(type, mat, at, half, { rot = [0, 0, 0], R = null, d = 1, grain = 0, gsize = 1, teeth = 0, r = 0 } = {}) {
    if (this.n >= this.cap) { const nd = new Float32Array(this.cap * 2 * 24); nd.set(this.data); this.data = nd; this.cap *= 2; }
    const f = this.top();
    const Rm = mul3(f.R, R || rot3(rot));
    const tt = app3(f.R, at), t = [f.t[0] + tt[0], f.t[1] + tt[1], f.t[2] + tt[2]];
    const mu = typeof mat === 'string' ? MAT[mat] : mat;
    const j = this.n * 24, D = this.data;
    D.set([Rm[0], Rm[1], Rm[2], t[0], Rm[3], Rm[4], Rm[5], t[1], Rm[6], Rm[7], Rm[8], t[2],
      half[0], half[1], half[2], r, mu[0], mu[1], type, this.cur, d, grain, gsize, teeth], j);
    this.n++;
    if (d > 0) {
      const it = this.items[this.cur];
      for (let i = 0; i < 8; i++) {
        const c = [(i & 1 ? 1 : -1) * half[0], (i & 2 ? 1 : -1) * half[1], (i & 4 ? 1 : -1) * half[2]];
        const w = app3(Rm, c);
        it.corners.push([t[0] + w[0], t[1] + w[1], t[2] + w[2]]);
      }
    }
    return this;
  }
  box(mat, at, half, o) { return this.prim(0, mat, at, half, o); }
  ell(mat, at, radii, o) { return this.prim(1, mat, at, radii, o); }
  /** A cylinder along the frame's y axis; `r` a radius or [rx, rz]. */
  cyl(mat, at, r, hh, o) { const rr = Array.isArray(r) ? r : [r, r]; return this.prim(2, mat, at, [rr[0], hh, rr[1]], o); }
  rbox(mat, at, half, rad, o = {}) { return this.prim(3, mat, at, half, { ...o, r: rad }); }
  /** A cylinder from point a to point b. */
  tube(mat, a, b, r, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]);
    if (l < 1e-6) return this;
    return this.prim(2, mat, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [r, l / 2, r], { ...o, R: yTo(d) });
  }
  /** Tubes along a polyline. */
  chain(mat, pts, r, o = {}) { for (let i = 1; i < pts.length; i++) this.tube(mat, pts[i - 1], pts[i], r, o); return this; }
  /** A closed ring of tubes in the frame's xz plane. */
  ring(mat, at, R, r, { seg = 18, rz = R, ...o } = {}) {
    const pts = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pts.push([at[0] + R * Math.cos(a), at[1], at[2] + rz * Math.sin(a)]); }
    return this.chain(mat, pts, r, o);
  }
  /** A rounded box with walls `w` thick. */
  shell(mat, at, half, rad, w, o = {}) {
    this.rbox(mat, at, half, rad, o);
    return this.rbox(mat, at, [half[0] - w, half[1] - w, half[2] - w], Math.max(rad - w, 0.05), { ...o, d: -(o.d ?? 1), grain: 0 });
  }
  /** A cylinder with walls `w` thick (open or closed by end caps of the same wall). */
  can(mat, at, r, hh, w, o = {}) {
    this.cyl(mat, at, r, hh, o);
    return this.cyl(mat, at, r - w, hh - w, { ...o, d: -(o.d ?? 1) });
  }
  done() { return { data: this.data, n: this.n, items: this.items, index: this.index }; }
}

// ---------------------------------------------------------------- small parts

/**
 * The outside of a bag for the outside view: a solid of 'outside', which weakens nothing, whose
 * chord is the bag's height; the display rounds its edges.
 */
function lid(k, at, half, r) { k.rbox('outside', at, half, r); }
const screw = (b, at, r = 0.16, h = 0.25) => b.cyl('steel', at, r, h);
const coinCell = (b, at, r = 1.0) => { b.cyl('steel', at, r, 0.16); b.cyl('cell', at, r * 0.85, 0.1); };
/** A zip: teeth along a polyline. */
function zip(b, pts, { mat = 'steel', r = 0.22, per = 3.2 } = {}) {
  for (let i = 1; i < pts.length; i++) b.tube(mat, pts[i - 1], pts[i], r, { teeth: per });
}
/** Points around a rounded rectangle in the xz plane at height y. */
function roundRect(cx, y, cz, hx, hz, r, n = 6) {
  const pts = [];
  const corners = [[hx - r, hz - r, 0], [-(hx - r), hz - r, 1], [-(hx - r), -(hz - r), 2], [hx - r, -(hz - r), 3]];
  for (const [x, z, q] of corners) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; pts.push([cx + x + r * Math.cos(a), y, cz + z + r * Math.sin(a)]); }
  pts.push(pts[0]);
  return pts;
}

// ---------------------------------------------------------------- things

/** A laptop, 31 × 21.5 cm, lying flat: aluminium case, battery cells, board, fan, speakers. */
export function laptop(b, name = 'laptop', o = {}) {
  return b.item(name, o, k => {
    k.shell('alu', [0, 0.55, 0], [15.5, 0.55, 10.75], 1.0, 0.13);
    k.shell('alu', [0, 1.36, 0], [15.5, 0.24, 10.75], 1.0, 0.09);
    k.rbox('glass', [0, 1.33, 0.2], [14.6, 0.05, 9.7], 0.4);
    for (const x of [-9.9, 0, 9.9]) k.rbox('cell', [x, 0.42, 6.0], [4.5, 0.26, 3.4], 0.3);
    k.rbox('pcb', [-1, 0.42, -5.6], [9.5, 0.06, 3.7], 0.6);
    k.box('steel', [-2.5, 0.52, -5.4], [1.3, 0.07, 1.3]);
    for (let i = 0; i < 4; i++) k.box('cell', [-8.2 + i * 1.35, 0.5, -6.6], [0.5, 0.05, 1.0]);
    k.box('steel', [3.6, 0.5, -4.4], [2.2, 0.04, 1.4]);
    k.chain('copper', [[-2.5, 0.68, -5.4], [2.0, 0.68, -6.4], [8.4, 0.68, -6.8]], 0.26);
    // the fan
    k.can('plastic', [11.2, 0.55, -6.3], 3.1, 0.3, 0.15);
    k.cyl('plastic', [11.2, 0.55, -6.3], 1.0, 0.28);
    k.cyl('steel', [11.2, 0.55, -6.3], 0.55, 0.22);
    for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; k.box('plastic', [11.2 + 2.0 * Math.cos(a), 0.55, -6.3 + 2.0 * Math.sin(a)], [0.95, 0.2, 0.1], { rot: [0, -a - 0.5, 0] }); }
    // speakers, hinge, trackpad, screws, ports
    for (const x of [-13.7, 13.7]) { k.rbox('plastic', [x, 0.5, 2.5], [1.2, 0.3, 4.6], 0.5); k.box('steel', [x, 0.5, 2.5], [0.5, 0.18, 0.9]); }
    for (const x of [-9.4, 9.4]) k.box('zinc', [x, 1.05, -10.25], [2.4, 0.3, 0.42]);
    k.rbox('glass', [0, 1.0, 6.3], [5.9, 0.05, 3.9], 0.5);
    k.box('steel', [0, 0.85, 6.3], [1.8, 0.12, 0.55]);
    for (const [x, z] of [[-14.6, -9.8], [-5, -9.9], [5, -9.9], [14.6, -9.8], [-14.6, 0], [14.6, 0], [-14.6, 9.8], [-5, 9.9], [5, 9.9], [14.6, 9.8]]) screw(k, [x, 0.3, z]);
    for (const z of [-3.5, -1.5]) k.box('steel', [-15.1, 0.55, z], [0.35, 0.17, 0.45]);
  });
}

/** A phone, 7.2 × 14.8 cm, face up. */
export function phone(b, name = 'phone', o = {}) {
  return b.item(name, o, k => {
    k.shell('alu', [0, 0.4, 0], [3.6, 0.4, 7.4], 0.9, 0.28);
    k.rbox('glass', [0, 0.72, 0], [3.5, 0.04, 7.3], 0.85);
    k.rbox('glass', [0, 0.08, 0], [3.5, 0.04, 7.3], 0.85);
    k.rbox('cell', [0.2, 0.4, 1.6], [3.0, 0.22, 4.2], 0.3);
    k.rbox('pcb', [-0.4, 0.4, -4.3], [2.8, 0.08, 2.3], 0.4);
    k.box('steel', [-0.6, 0.48, -4.4], [1.6, 0.05, 1.2]);
    for (const [x, z] of [[-2.1, -5.9], [-0.9, -5.9]]) { k.cyl('steel', [x, 0.45, z], 0.55, 0.3); k.cyl('glass', [x, 0.6, z], 0.4, 0.12); }
    k.box('steel', [1.6, 0.4, 6.6], [1.0, 0.2, 0.35]);
    for (const x of [-0.8, 0.8]) screw(k, [x, 0.4, 7.05], 0.1, 0.2);
    for (const R of [1.2, 1.55, 1.9, 2.25]) k.ring('copper', [0.2, 0.15, 1.8], R, 0.045, { seg: 22 });
  });
}

/** A plastic bottle of water, 0.5 l, lying along x. */
export function bottle(b, name = 'bottle', o = {}) {
  return b.item(name, o, k => {
    k.push([0, 0, 0], [0, 0, Math.PI / 2]);
    k.can('plastic', [0, -1.5, 0], 3.2, 6.8, 0.05);
    k.cyl('water', [0, -1.5, 0], 3.14, 6.7);
    k.ell('plastic', [0, 5.3, 0], [3.2, 2.6, 3.2]);
    k.ell('plastic', [0, 5.3, 0], [3.14, 2.54, 3.14], { d: -1 });
    k.ell('water', [0, 5.1, 0], [3.0, 2.1, 3.0], { d: 0.85 });
    k.can('plastic', [0, 8.0, 0], 1.35, 0.9, 0.12);
    k.cyl('plastic', [0, 9.3, 0], 1.55, 0.6);
    k.cyl('plastic', [0, 7.5, 0], 1.75, 0.12);
    k.pop();
  });
}

/** A steel vacuum flask, lying along x: two thin steel walls and a cup on top. */
export function flask(b, name = 'flask', o = {}) {
  return b.item(name, o, k => {
    k.push([0, 0, 0], [0, 0, Math.PI / 2]);
    k.can('steel', [0, 0, 0], 3.6, 11, 0.05);
    k.can('steel', [0, -0.3, 0], 3.25, 10.4, 0.04);
    k.cyl('water', [0, -1.5, 0], 3.18, 8.8, { d: 0.95 });
    k.can('plastic', [0, 11.8, 0], 3.5, 1.4, 0.22);
    k.cyl('plastic', [0, 11.2, 0], 2.2, 0.9);
    k.cyl('rubber', [0, 10.3, 0], 2.3, 0.15);
    k.pop();
  });
}

/** A bunch of keys on a ring, with a car key and its coin cell. */
export function keys(b, name = 'keys', o = {}) {
  return b.item(name, o, k => {
    k.ring('steel', [0, 0.3, 0], 1.5, 0.1, { seg: 20 });
    k.ring('steel', [0.05, 0.5, 0.04], 1.48, 0.1, { seg: 20 });
    const key = (ang, len, teeth) => {
      k.push([1.5 * Math.cos(ang), 0.3, 1.5 * Math.sin(ang)], [0, -ang, 0]);
      k.rbox('brass', [1.2, 0, 0], [1.25, 0.1, 1.05], 0.85);
      k.cyl('brass', [0.55, 0, 0], 0.32, 0.1, { d: -1 });
      k.box('brass', [2.7, 0, 0], [0.35, 0.1, 0.62]);
      k.box('brass', [3.0 + len / 2, 0, 0.08], [len / 2, 0.1, 0.36]);
      teeth.forEach((t, i) => k.box('brass', [3.4 + i * (len - 0.6) / teeth.length, 0, -0.32 - t / 2], [0.16, 0.1, t / 2 + 0.02]));
      k.pop();
    };
    key(0.25, 3.4, [0.25, 0.12, 0.3, 0.18, 0.28]);
    key(-0.45, 2.8, [0.2, 0.3, 0.1, 0.25]);
    key(0.95, 3.9, [0.15, 0.28, 0.2, 0.32, 0.12, 0.24]);
    // the car key: a plastic shell, a board and a coin cell
    k.push([1.4 * Math.cos(-1.3), 0.5, 1.4 * Math.sin(-1.3)], [0, 1.3, 0]);
    k.rbox('plastic', [2.4, 0, 0], [2.2, 0.55, 1.4], 1.0);
    k.box('pcb', [2.6, 0, 0], [1.4, 0.05, 1.0]);
    coinCell(k, [2.0, 0.25, 0.1], 0.95);
    k.box('steel', [0.4, 0, 0], [0.35, 0.12, 0.3]);
    k.pop();
  });
}

/** A charging cable in loops, copper in a plastic coat, with its plugs. */
export function cable(b, name = 'cable', o = {}) {
  const { loops = 4, rx = 5.5, rz = 4.2, seed = 3 } = o;
  return b.item(name, o, k => {
    const R = rng(seed), pts = [];
    const N = loops * 26;
    for (let i = 0; i <= N; i++) {
      const a = i / 26 * Math.PI * 2, w = 1 + 0.08 * Math.sin(i * 0.37 + seed) + 0.05 * (R() - 0.5);
      pts.push([rx * w * Math.cos(a) + 0.4 * Math.sin(a * 0.5), 0.3 + 0.25 * Math.sin(a * 0.25), rz * w * Math.sin(a)]);
    }
    const a = pts[0], z = pts[pts.length - 1];
    const lead = (p, dir) => [[p[0], p[1], p[2]], [p[0] + dir[0] * 2.5, p[1], p[2] + dir[1] * 2.5], [p[0] + dir[0] * 4.5, p[1], p[2] + dir[1] * 3.6]];
    const l1 = lead(a, [1, 0.6]), l2 = lead(z, [0.8, -0.9]);
    const all = [...l1.slice().reverse(), ...pts, ...l2];
    k.chain('plastic', all, 0.22);
    k.chain('copper', all, 0.06);
    for (const [p, q] of [[l1[2], l1[1]], [l2[2], l2[1]]]) {
      const d = [p[0] - q[0], p[2] - q[2]], l = Math.hypot(d[0], d[1]), ux = d[0] / l, uz = d[1] / l, ang = Math.atan2(uz, ux);
      k.box('plastic', [p[0] + ux * 1.0, p[1], p[2] + uz * 1.0], [1.2, 0.45, 0.6], { rot: [0, -ang, 0] });
      k.box('steel', [p[0] + ux * 2.5, p[1], p[2] + uz * 2.5], [0.45, 0.16, 0.42], { rot: [0, -ang, 0] });
    }
  });
}

/** A laptop's power supply: a plastic brick with a transformer, capacitors and a board. */
export function charger(b, name = 'charger', o = {}) {
  return b.item(name, o, k => {
    k.shell('plastic', [0, 1.4, 0], [5.6, 1.4, 3.0], 0.8, 0.22);
    k.box('pcb', [0, 0.5, 0], [5.0, 0.06, 2.5]);
    k.box('ferrite', [-1.6, 1.4, 0], [1.3, 0.9, 1.2]);
    k.can('copper', [-1.6, 1.4, 0], 1.2, 0.7, 0.35, { R: [1, 0, 0, 0, 0, -1, 0, 1, 0] });
    for (const [x, z] of [[1.6, -1.3], [2.9, -1.3], [2.2, 1.2]]) k.can('alu', [x, 1.4, z], 0.62, 0.95, 0.05);
    k.box('steel', [-4.3, 1.4, 1.2], [0.8, 0.8, 0.9]);
    k.box('steel', [4.7, 1.4, 0], [0.4, 0.6, 1.0]);
    for (const z of [-0.6, 0.6]) k.box('brass', [6.2, 1.4, z], [0.9, 0.12, 0.25]);
  });
}

/** Over-ear headphones, folded flat. */
export function headphones(b, name = 'headphones', o = {}) {
  return b.item(name, o, k => {
    for (const s of [-1, 1]) {
      k.push([0, 0, s * 6.2]);
      k.can('plastic', [0, 1.6, 0], 4.4, 1.5, 0.18);
      k.can('foam', [0, 3.4, 0], 4.3, 0.6, 1.4);
      k.cyl('steel', [0, 1.4, 0], 1.25, 0.42);
      k.can('steel', [0, 1.8, 0], 2.3, 0.12, 0.08);
      k.ring('copper', [0, 1.9, 0], 1.5, 0.05, { seg: 18 });
      if (s > 0) { k.rbox('cell', [0, 0.6, 2.4], [1.7, 0.25, 0.9], 0.3); k.box('pcb', [0, 0.6, -2.3], [1.5, 0.05, 1.1]); }
      k.pop();
    }
    const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; pts.push([-4.4 - 6.0 * Math.sin(t), 2.2, -6.2 * Math.cos(t)]); }
    k.chain('steel', pts, 0.18);
    k.chain('plastic', pts.map(p => [p[0], p[1] + 0.3, p[2]]), 0.55);
  });
}

/** One shoe: a rubber sole with a steel shank, a fabric upper, eyelets and laces. */
export function shoe(b, name = 'shoe', o = {}) {
  return b.item(name, o, k => {
    k.rbox('rubber', [0, 1.0, 0], [13.6, 1.0, 4.7], 4.5);
    k.rbox('rubber', [-9.8, 1.7, 0], [3.6, 0.7, 3.9], 3.6);
    k.rbox('foam', [0.2, 2.3, 0], [12.8, 0.3, 4.3], 4.1);
    k.box('steel', [-4.0, 1.7, 0], [3.3, 0.05, 0.45]);
    k.ell('fabric', [0.6, 5.6, 0], [12.6, 4.2, 4.4], { grain: 0.5, gsize: 1.4 });
    k.ell('plastic', [-10.6, 5.0, 0], [2.4, 3.6, 4.0], { d: 0.6 });
    const ey = [];
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const p = [1.5 + i * 1.7, 8.5 - i * 0.6, s * (1.2 + i * 0.05)];
      k.can('steel', p, 0.36, 0.09, 0.12, { rot: [0.3 * s, 0, 0] });
      ey.push(p);
    }
    for (let i = 0; i < 4; i++) k.tube('fabric', ey[i * 2], ey[i * 2 + 3], 0.14);
    for (let i = 0; i < 4; i++) k.tube('fabric', ey[i * 2 + 1], ey[i * 2 + 2], 0.14);
  });
}

/** A wash bag with a zip, holding a shampoo bottle, an aerosol can, toothpaste, an electric toothbrush and a comb. */
export function washbag(b, name = 'washbag', o = {}) {
  return b.item(name, o, k => {
    k.rbox('fabric', [0, 4, 0], [11.5, 4, 6.5], 3.2, { grain: 0.35, gsize: 1.6 });
    zip(k, [[-10.5, 7.9, 0], [10.5, 7.9, 0]]);
    k.box('steel', [7.5, 8.0, 0.5], [0.8, 0.15, 0.4]);
    k.box('plastic', [8.6, 8.0, 0.5], [0.9, 0.1, 0.45]);
    // shampoo
    k.push([-5.8, 2.7, -2.6], [0, 0.05, Math.PI / 2]);
    k.shell('plastic', [0, 0, 0], [2.6, 5.2, 1.6], 1.4, 0.08);
    k.rbox('water', [0, -0.6, 0], [2.45, 4.4, 1.45], 1.3);
    k.cyl('plastic', [0, 6.0, 0], 1.2, 0.8);
    k.pop();
    // an aerosol can: aluminium, a steel valve, a plastic cap
    k.push([3.2, 2.6, -3.0], [0, -0.08, Math.PI / 2]);
    k.can('alu', [0, 0, 0], 2.3, 6.2, 0.05);
    k.cyl('water', [0, -1.5, 0], 2.2, 4.4, { d: 0.6 });
    k.cyl('steel', [0, 6.4, 0], 0.55, 0.35);
    k.can('steel', [0, 6.1, 0], 1.6, 0.2, 0.08);
    k.can('plastic', [0, 7.3, 0], 2.35, 1.2, 0.12);
    k.pop();
    // toothpaste: a flattened tube with a cap
    k.push([-2.0, 2.2, 3.6], [0, 0.12, Math.PI / 2]);
    k.ell('food', [0, 0, 0], [1.9, 7.0, 0.9], { d: 0.85 });
    k.ell('alu', [0, 0, 0], [1.95, 7.05, 0.95], { d: 0.05 });
    k.cyl('plastic', [0, 7.3, 0], 1.0, 0.8);
    k.pop();
    // an electric toothbrush: motor, battery, charging coil
    k.push([4.5, 2.2, 3.8], [0, -0.05, Math.PI / 2]);
    k.can('plastic', [0, 0, 0], 1.45, 7.2, 0.2);
    k.cyl('cell', [0, -3.4, 0], 0.72, 2.3);
    k.cyl('steel', [0, -3.4, 0], 0.75, 2.35, { d: 0.12 });
    k.cyl('steel', [0, 0.8, 0], 0.62, 1.3);
    k.cyl('copper', [0, 0.8, 0], 0.5, 0.9, { d: 0.6 });
    k.ring('copper', [0, -6.4, 0], 1.0, 0.08, { seg: 16 });
    k.box('pcb', [0, -1.0, 0], [0.8, 1.6, 0.06]);
    k.cyl('plastic', [0, 9.4, 0], 0.45, 2.4);
    k.box('plastic', [0.55, 11.0, 0], [0.4, 0.9, 0.55]);
    k.pop();
    // a comb
    k.box('plastic', [0, 1.0, -0.3], [0.12, 8.0, 0.6], { rot: [0, 0.08, Math.PI / 2] });
    k.box('plastic', [0, 1.0, 0.6], [0.12, 7.6, 0.6], { rot: [0, 0.08, Math.PI / 2], teeth: 4.5 });
  });
}

/** A paperback, 20 × 13 cm. */
export function book(b, name = 'book', o = {}) {
  return b.item(name, o, k => {
    k.rbox('paper', [0, 1.5, 0], [10, 1.4, 6.6], 0.15, { grain: 0.12, gsize: 0.5 });
    k.box('paper', [0, 1.5, -6.7], [10, 1.5, 0.15]);
  });
}

/** A spiral notebook: paper with a steel spiral along its spine. */
export function notebook(b, name = 'notebook', o = {}) {
  return b.item(name, o, k => {
    k.rbox('paper', [0, 0.8, 0], [10.5, 0.7, 7.4], 0.4, { grain: 0.1, gsize: 0.5 });
    k.rbox('paper', [0, 1.55, 0], [10.5, 0.06, 7.4], 0.4, { d: 2 });
    k.push([0, 0.8, -7.6], [0, 0, Math.PI / 2]);
    k.cyl('steel', [0, 0, 0], 0.55, 10.4, { teeth: 1.6, d: 0.35 });
    k.pop();
  });
}

/** A folded umbrella along x: steel shaft and ribs, fabric, a plastic handle. */
export function umbrella(b, name = 'umbrella', o = {}) {
  return b.item(name, o, k => {
    k.push([0, 0, 0], [0, 0, Math.PI / 2]);
    k.can('steel', [0, 0, 0], 0.48, 12.5, 0.07);
    k.can('steel', [0, -4, 0], 0.36, 8.5, 0.06);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.cyl('steel', [1.0 * Math.cos(a), 1.0, 1.0 * Math.sin(a)], 0.07, 10.5); }
    k.ell('fabric', [0, 1.5, 0], [2.2, 12.5, 2.2], { grain: 0.4, gsize: 0.8, d: 1.6 });
    k.cyl('plastic', [0, -15.5, 0], 1.3, 3.0);
    k.cyl('steel', [0, -14.0, 0], 0.4, 1.4);
    k.cyl('plastic', [0, 13.4, 0], 0.65, 0.9);
    k.can('plastic', [0, 9.0, 0], 1.1, 1.0, 0.25);
    k.pop();
  });
}

/** A die-cast toy car, 10 cm. */
export function toycar(b, name = 'toycar', o = {}) {
  return b.item(name, o, k => {
    k.shell('zinc', [0, 1.6, 0], [5.0, 0.75, 2.2], 0.9, 0.13);
    k.shell('zinc', [-0.4, 2.7, 0], [2.6, 0.6, 1.9], 0.7, 0.12);
    k.rbox('plastic', [-0.4, 2.7, 0], [2.45, 0.45, 1.75], 0.6, { d: 0.7 });
    k.box('zinc', [0, 0.82, 0], [4.6, 0.08, 1.8]);
    for (const x of [-3.2, 3.2]) {
      k.cyl('steel', [x, 0.9, 0], 0.09, 2.5, { rot: [Math.PI / 2, 0, 0] });
      for (const s of [-1, 1]) k.cyl('plastic', [x, 0.9, s * 2.15], 0.9, 0.38, { rot: [Math.PI / 2, 0, 0] });
    }
  });
}

/** A plush bear: soft stuffing, plastic eyes and nose, a voice box with a coin cell. */
export function bear(b, name = 'bear', o = {}) {
  return b.item(name, o, k => {
    const soft = { grain: 0.55, gsize: 1.2 };
    k.ell('foam', [0, 4, 0], [6.2, 4.2, 5.2], soft);
    k.ell('foam', [7.8, 4.4, 0], [4.4, 4.0, 4.6], soft);
    for (const s of [-1, 1]) {
      k.ell('foam', [9.6, 4.6, s * 4.2], [1.7, 1.2, 1.7], soft);
      k.ell('foam', [1.8, 3.6, s * 6.4], [2.6, 2.2, 2.0], soft);
      k.ell('foam', [-5.6, 3.6, s * 4.4], [2.8, 2.4, 2.2], soft);
      k.cyl('plastic', [9.6, 7.0, s * 1.4], 0.45, 0.35);
    }
    k.ell('plastic', [11.6, 6.0, 0], [0.6, 0.45, 0.8]);
    k.rbox('plastic', [0, 4.2, 0], [1.6, 0.7, 1.6], 0.6);
    coinCell(k, [0.3, 4.2, 0.2], 0.8);
    k.cyl('steel', [-0.6, 4.2, -0.4], 0.55, 0.25);
  });
}

/** A few coins. */
export function coins(b, name = 'coins', o = {}) {
  return b.item(name, o, k => {
    const R = rng(o.seed || 9);
    for (let i = 0; i < (o.n || 6); i++) {
      const r = [1.16, 1.29, 1.08, 1.21, 0.98, 1.37][i % 6], mat = i % 3 === 0 ? 'brass' : i % 3 === 1 ? 'steel' : 'copper';
      k.cyl(mat, [(R() - 0.5) * 4.5, 0.2 + i * 0.12, (R() - 0.5) * 3.5], r, 0.11, { rot: [0.1 * (R() - 0.5), 0, 0.1 * (R() - 0.5)] });
    }
  });
}

/** A power bank with two round cells. */
export function powerbank(b, name = 'powerbank', o = {}) {
  return b.item(name, o, k => {
    k.shell('plastic', [0, 1.2, 0], [4.6, 1.2, 7.6], 1.0, 0.2);
    for (const x of [-2.0, 2.0]) {
      k.can('steel', [x, 1.2, -0.6], 0.93, 3.3, 0.03, { rot: [Math.PI / 2, 0, 0] });
      k.cyl('cell', [x, 1.2, -0.6], 0.88, 3.2, { rot: [Math.PI / 2, 0, 0], d: 0.75 });
      k.cyl('steel', [x, 1.2, -0.6], 0.2, 3.2, { rot: [Math.PI / 2, 0, 0] });
    }
    k.box('pcb', [0, 1.2, 5.4], [3.8, 0.06, 1.3]);
    for (const x of [-1.6, 1.4]) k.box('steel', [x, 1.2, 7.1], [0.7, 0.3, 0.4]);
  });
}

/** Sunglasses, folded: plastic lenses in a thin steel frame. */
export function glasses(b, name = 'glasses', o = {}) {
  return b.item(name, o, k => {
    for (const s of [-1, 1]) {
      k.ell('plastic', [s * 3.4, 0.8, 0], [2.7, 0.18, 2.1]);
      k.ring('steel', [s * 3.4, 0.8, 0], 2.8, 0.07, { rz: 2.2, seg: 22 });
      k.box('steel', [s * 6.2, 0.8, -1.1], [0.35, 0.2, 0.25]);
      k.chain('steel', [[s * 6.2, 0.6, -1.1], [s * 2.0, 0.5, -1.6], [-s * 3.5, 0.5, -1.7]], 0.08);
    }
    k.chain('steel', [[-0.9, 0.8, -0.8], [0, 0.8, -1.3], [0.9, 0.8, -0.8]], 0.08);
  });
}

/** A wristwatch with its strap. */
export function watch(b, name = 'watch', o = {}) {
  return b.item(name, o, k => {
    k.can('steel', [0, 0.6, 0], 2.1, 0.55, 0.28);
    k.cyl('brass', [0, 0.55, 0], 1.6, 0.25);
    k.cyl('glass', [0, 1.05, 0], 1.85, 0.08);
    k.cyl('steel', [2.3, 0.65, 0], 0.22, 0.2, { rot: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) k.box('leather', [0, 0.25, s * 5.2], [1.0, 0.22, 3.2]);
    k.box('steel', [0, 0.35, 8.7], [1.25, 0.12, 0.15]); k.box('steel', [0, 0.35, 7.4], [1.25, 0.12, 0.15]);
    for (const x of [-1.15, 1.15]) k.box('steel', [x, 0.35, 8.05], [0.12, 0.12, 0.75]);
  });
}

/** A pencil case: pens with springs and tips, pencils with their leads, a memory stick. */
export function pencils(b, name = 'pencils', o = {}) {
  return b.item(name, o, k => {
    k.rbox('fabric', [0, 1.6, 0], [10.5, 1.6, 3.2], 2.6, { grain: 0.3, gsize: 1.2 });
    zip(k, [[-9.5, 3.1, 0], [9.5, 3.1, 0]], { r: 0.16, per: 4 });
    const pen = (z, y, ang) => {
      k.push([0, y, z], [0, ang, Math.PI / 2]);
      k.can('plastic', [0, 0, 0], 0.5, 7.0, 0.1);
      k.cyl('plastic', [0, -1.0, 0], 0.16, 5.0);
      k.cyl('steel', [0, 4.7, 0], 0.22, 0.9, { teeth: 6, d: 0.7 });
      k.cyl('brass', [0, -7.2, 0], 0.18, 0.4);
      k.box('steel', [0.45, 5.0, 0], [0.08, 1.6, 0.2]);
      k.pop();
    };
    pen(-1.6, 1.2, 0.02); pen(0.2, 1.4, -0.03);
    for (const [z, a] of [[1.5, 0.04], [2.4, -0.02]]) {
      k.push([0, 1.0, z], [0, a, Math.PI / 2]);
      k.cyl('wood', [0, 0, 0], 0.38, 8.2);
      k.cyl('paper', [0, 0, 0], 0.1, 8.2, { d: 2.5 });
      k.cyl('alu', [0, 8.5, 0], 0.4, 0.4);
      k.pop();
    }
    k.box('plastic', [6.5, 2.0, -0.4], [2.2, 0.35, 0.85]);
    k.box('pcb', [6.3, 2.0, -0.4], [1.6, 0.05, 0.6]);
    k.box('steel', [9.1, 2.0, -0.4], [0.7, 0.22, 0.6]);
  });
}

/** An apple. */
export function apple(b, name = 'apple', o = {}) {
  return b.item(name, o, k => {
    k.ell('food', [0, 3.6, 0], [3.9, 3.6, 3.9]);
    k.ell('food', [0, 3.6, 0], [0.9, 2.2, 0.9], { d: -0.4 });
    k.cyl('wood', [0, 7.4, 0], 0.15, 0.6, { rot: [0.3, 0, 0] });
  });
}

/** A lunch box with a sandwich. */
export function lunchbox(b, name = 'lunchbox', o = {}) {
  return b.item(name, o, k => {
    k.shell('plastic', [0, 3, 0], [9, 3, 6.5], 1.8, 0.18);
    k.rbox('food', [-2.0, 2.4, 0], [5.8, 1.9, 5.2], 1.2, { grain: 0.7, gsize: 0.45, d: 0.45 });
    k.rbox('food', [-2.0, 2.4, 0], [5.6, 0.35, 5.0], 1.1, { d: 0.6 });
    k.ell('food', [5.4, 2.6, 1.8], [2.2, 1.6, 1.4]);
    k.ell('food', [5.6, 2.6, -2.2], [2.0, 1.6, 1.6]);
  });
}

/** A U-shaped bicycle lock: hardened steel, nothing comes through. */
export function ulock(b, name = 'ulock', o = {}) {
  return b.item(name, o, k => {
    for (const z of [-4.2, 4.2]) k.cyl('steel', [-1.0, 1.0, z], 0.62, 8.0, { rot: [0, 0, Math.PI / 2] });
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + i / 12 * Math.PI; pts.push([-9.0 + 4.2 * Math.cos(a), 1.0, 4.2 * Math.sin(a) * -1]); }
    k.chain('steel', pts, 0.62);
    k.cyl('steel', [8.6, 1.0, 0], 1.05, 6.3, { rot: [Math.PI / 2, 0, 0] });
    k.cyl('brass', [8.6, 1.0, 1.8], 0.55, 1.2, { rot: [Math.PI / 2, 0, 0] });
    k.cyl('plastic', [8.6, 1.0, 0], 1.35, 6.5, { rot: [Math.PI / 2, 0, 0] });
  });
}

// ---------------------------------------------------------------- clothes

const fold = (k, at, half, { mat = 'fabric', rot = [0, 0, 0], g = 0.5, s = 2.2, d = 1 } = {}) => k.rbox(mat, at, half, Math.min(half[0], half[2]) * 0.18, { rot, grain: g, gsize: s, d });
/** A folded shirt. */
export function shirt(b, name = 'shirt', o = {}) {
  return b.item(name, o, k => {
    fold(k, [0, 1.2, 0], [13.5, 1.2, 10.5]);
    fold(k, [0, 1.6, 0], [12.5, 0.5, 2.8], { d: 0.8 });
    for (let i = 0; i < 5; i++) k.cyl('plastic', [-8 + i * 4.2, 2.5, 0.3], 0.55, 0.08);
  });
}
/** Folded jeans: denim with copper rivets, a brass button and a zip. */
export function jeans(b, name = 'jeans', o = {}) {
  return b.item(name, o, k => {
    fold(k, [0, 2.0, 0], [16, 2.0, 11], { mat: [0.12, 0.088], g: 0.45, s: 2.6 });
    fold(k, [3, 3.6, -2], [10, 0.6, 7], { mat: [0.12, 0.088], g: 0.3, s: 1.6, d: 0.8 });
    for (const [x, z] of [[-12, -8.5], [-6, -8.8], [11, -8.4], [12.5, 7.5], [-12.2, 8.2]]) k.cyl('copper', [x, 4.1, z], 0.26, 0.14);
    k.can('brass', [-13.8, 4.2, 0], 0.85, 0.16, 0.25);
    k.cyl('brass', [-13.8, 4.2, 0], 0.35, 0.16);
    zip(k, [[-12.8, 4.1, 1.2], [-7.6, 4.1, 1.2]], { mat: 'brass', r: 0.2, per: 5 });
    k.box('brass', [-12.6, 4.2, 1.2], [0.5, 0.12, 0.35]);
  });
}
/** A folded jumper, thick and soft. */
export function jumper(b, name = 'jumper', o = {}) {
  return b.item(name, o, k => {
    fold(k, [0, 2.6, 0], [14, 2.6, 11], { g: 0.6, s: 1.8 });
  });
}
/** Socks, rolled. */
export function socks(b, name = 'socks', o = {}) {
  return b.item(name, o, k => {
    k.ell('fabric', [0, 2.5, 0], [4.5, 2.5, 3.0], { grain: 0.5, gsize: 0.9, d: 1.8 });
    k.ell('fabric', [6.5, 2.3, 1.0], [4.2, 2.3, 2.8], { grain: 0.5, gsize: 0.9, d: 1.8 });
  });
}

// ---------------------------------------------------------------- bags

/** A hard-shell suitcase, 68 × 44 × 26 cm, lying flat, with a trolley, wheels and a zip all round. */
export function suitcase() {
  const b = new Build();
  b.item('case', { paint: 1, label: 'Koffer' }, k => {
    k.shell('plastic', [0, 13, 0], [34, 13, 22], 5.5, 0.32);
    for (const z of [-15, -9, -3, 3, 9, 15]) k.box('plastic', [0, 25.9, z], [29, 0.08, 0.5]);
    zip(k, roundRect(0, 13, 0, 34.1, 22.1, 5.6, 5), { r: 0.3, per: 2.8 });
    for (const z of [6, 9]) { k.box('steel', [33.7, 13, z], [0.5, 0.6, 0.9]); k.box('plastic', [34.6, 13, z], [0.7, 0.3, 1.1]); }
    // the trolley in the back, the handles, the lock
    for (const z of [-11, 11]) { k.can('alu', [-1.5, 2.4, z], 1.15, 30.5, 0.13, { rot: [0, 0, Math.PI / 2] }); k.can('alu', [8, 2.4, z], 0.92, 21, 0.11, { rot: [0, 0, Math.PI / 2] }); }
    k.rbox('plastic', [31.5, 2.4, 0], [1.6, 1.4, 12.5], 1.0);
    k.box('steel', [31.5, 2.4, 0], [0.6, 0.4, 1.5]);
    k.rbox('plastic', [3, 13, 21.6], [7.5, 1.6, 1.2], 1.0);
    k.box('zinc', [29.5, 24.8, -8], [2.6, 0.7, 1.4]);
    for (let i = 0; i < 3; i++) k.cyl('brass', [28.2 + i * 1.2, 24.8, -8], 0.48, 0.45, { rot: [Math.PI / 2, 0, 0] });
    // four wheels
    // its outside: the shell with rounded edges, ribs, the handle on its side, the lock
    lid(k, [0, 13, 0], [34, 13, 22], 6.5);
    for (const z of [-15, -9, -3, 3, 9, 15]) k.box('outside', [0, 26.1, z], [26, 0.35, 0.6]);
    k.rbox('outside', [3, 13, 22.4], [7.5, 1.6, 1.5], 1.2);
    k.box('outside', [29.5, 26.2, -8], [2.6, 0.5, 1.4]);
    for (let i = 0; i < 3; i++) k.cyl('outside', [28.2 + i * 1.2, 26.5, -8], 0.42, 0.4, { rot: [Math.PI / 2, 0, 0] });
    for (const [x, z] of [[-31, -19], [-31, 19], [31, -19], [31, 19]]) {
      k.rbox('plastic', [x, 1.0, z], [3.6, 1.4, 2.8], 1.4);
      k.cyl('rubber', [x, 1.0, z], 2.4, 0.9, { rot: [Math.PI / 2, 0, 0] });
      k.cyl('steel', [x, 1.0, z], 0.24, 1.6, { rot: [Math.PI / 2, 0, 0] });
      k.can('steel', [x, 1.0, z], 0.65, 0.4, 0.2, { rot: [Math.PI / 2, 0, 0] });
    }
  });
  shoe(b, 'shoe1', { at: [-20, 2.2, -10.5], rot: [0, 0.06, 0], label: 'Schuh' });
  shoe(b, 'shoe2', { at: [-20.5, 2.2, 10.5], rot: [0, Math.PI - 0.04, 0], label: 'Schuh' });
  jeans(b, 'jeans', { at: [8, 0.6, 3], rot: [0, 0.03, 0], label: 'Jeans' });
  shirt(b, 'shirt', { at: [9, 5.0, -1], rot: [0, -0.05, 0], label: 'Hemd' });
  jumper(b, 'jumper', { at: [6, 7.4, 2], rot: [0, 0.04, 0], label: 'Pullover' });
  socks(b, 'socks', { at: [-4, 1.0, -16], label: 'Socken' });
  laptop(b, 'laptop', { at: [11, 13, -4], rot: [0, 0.07, 0], label: 'Laptop' });
  charger(b, 'charger', { at: [-3.5, 11, 13.5], rot: [0, -0.3, 0], label: 'Netzteil' });
  cable(b, 'cable', { at: [-6, 14, 2], loops: 4, rx: 5.2, rz: 4.0, seed: 4, label: 'Kabel' });
  washbag(b, 'washbag', { at: [22, 14.5, 12], rot: [0, -0.12, 0], label: 'Kulturbeutel' });
  book(b, 'book', { at: [-19, 14, -1], rot: [0, 1.48, 0], label: 'Buch' });
  umbrella(b, 'umbrella', { at: [2, 18.5, -18.2], rot: [0, 0.02, 0], label: 'Schirm' });
  headphones(b, 'headphones', { at: [24, 18.5, -11], rot: [0, 0.4, 0], label: 'Kopfhörer' });
  bear(b, 'bear', { at: [-23, 16.5, 11], rot: [0, 0.5, 0], label: 'Teddy' });
  toycar(b, 'toycar', { at: [-9, 19.5, -9], rot: [0, -0.6, 0], label: 'Spielzeugauto' });
  return b.done();
}

/** A backpack, 46 × 32 cm, lying flat on its back. */
export function backpack() {
  const b = new Build();
  b.item('pack', { paint: 1, label: 'Rucksack' }, k => {
    k.rbox('fabric', [0, 8.5, 0], [23, 8.5, 16], 7, { grain: 0.35, gsize: 2.0, d: 0.55 });
    k.rbox('fabric', [0, 8.5, 0], [22.6, 8.1, 15.6], 6.6, { d: -0.5 });
    k.rbox('foam', [-1, 1.2, 0], [21, 1.0, 13.5], 6, { d: 1.2 });
    k.rbox('plastic', [-1, 1.0, 0], [18, 0.12, 9], 4);
    k.rbox('fabric', [10, 15.8, 0], [10, 1.0, 12], 5, { grain: 0.4, gsize: 1.5, d: 0.8 });
    zip(k, roundRect(0, 8.6, 0, 22.8, 15.8, 7, 5).filter(p => p[0] > -18), { r: 0.24, per: 3.2 });
    zip(k, [[2, 16.6, -10.5], [2, 16.6, 10.5]], { r: 0.2, per: 3.6 });
    for (const z of [-7, 7]) { k.box('steel', [-21.5, 16.4, z], [0.5, 0.15, 0.8]); k.box('plastic', [-23.2, 16.6, z], [2.0, 0.35, 1.8]); }
    for (const z of [-8.5, 8.5]) { k.box('plastic', [21.8, 4, z], [1.6, 0.4, 1.7]); k.box('plastic', [20.6, 4, z], [0.9, 0.6, 1.6]); }
    k.rbox('fabric', [-23.8, 9, 0], [1.0, 1.0, 4.5], 0.9, { d: 2 });
    // its outside: a soft, full pack with a front pocket and the loop at the top
    lid(k, [0, 6.5, 0], [23, 6.5, 16], 7);
    k.ell('outside', [0, 13, 0], [22, 4.2, 15]);
    k.ell('outside', [10, 17.0, 0], [10, 1.6, 11.5]);
    k.rbox('outside', [-23.8, 9, 0], [1.0, 1.0, 4.5], 0.9);
  });
  laptop(b, 'laptop', { at: [-2, 2.8, 0.5], rot: [0, Math.PI / 2 + 0.03, 0], label: 'Laptop' });
  flask(b, 'flask', { at: [6, 7.8, -10.5], rot: [0, 0.06, 0], label: 'Thermosflasche' });
  notebook(b, 'notebook', { at: [-8, 6.0, 4], rot: [0, 1.62, 0], label: 'Notizbuch' });
  pencils(b, 'pencils', { at: [-12, 8.6, -6], rot: [0, -0.35, 0], label: 'Federmäppchen' });
  lunchbox(b, 'lunchbox', { at: [10, 8.6, 6], rot: [0, 0.18, 0], label: 'Brotdose' });
  apple(b, 'apple', { at: [15.5, 9.5, -1], label: 'Apfel' });
  phone(b, 'phone', { at: [13, 15.4, -5.5], rot: [0, 1.32, 0], label: 'Handy' });
  keys(b, 'keys', { at: [-15, 15.5, 7.5], rot: [0, 0.6, 0], label: 'Schlüssel' });
  powerbank(b, 'powerbank', { at: [-14.5, 12.5, -10], rot: [0, 1.1, 0], label: 'Powerbank' });
  cable(b, 'cable', { at: [-4, 13.5, -10.5], loops: 3, rx: 4.2, rz: 3.2, seed: 7, label: 'Kabel' });
  glasses(b, 'glasses', { at: [2, 15.5, 9.5], rot: [0, 0.2, 0], label: 'Sonnenbrille' });
  coins(b, 'coins', { at: [19, 16.2, 9], label: 'Münzen' });
  ulock(b, 'ulock', { at: [5, 12.0, -1], rot: [0, -0.1, 0], label: 'Fahrradschloss' });
  return b.done();
}

/**
 * A small parcel: a cardboard box with paper padding round a snow globe lying on its side, so
 * the scanner sees it in profile: the glass, the water with flakes of foil, a little town cast
 * in metal on its hill (generated from `seed`, with a spire and a tower with a ball) and the
 * music box in the base.
 */
export function parcel({ seed = 5 } = {}) {
  const b = new Build();
  b.item('box', { paint: 1, label: 'Paket' }, k => {
    k.shell('paper', [0, 9, 0], [12, 9, 12], 0.4, 0.45, { d: 0.4 });
    k.box('plastic', [0, 17.95, 0], [12, 0.05, 2.4]);
    k.box('paper', [-4, 18.0, -6.5], [5.0, 0.04, 3.2], { d: 2 });
    const R = rng(seed + 11);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      k.ell('paper', [9.0 * Math.cos(a) + (R() - 0.5) * 1.5, 3 + R() * 12, 9.0 * Math.sin(a) + (R() - 0.5) * 1.5], [2.6 + R(), 2.6 + R() * 2, 2.4 + R()], { grain: 0.8, gsize: 0.7, d: 0.2 });
    }
    // its outside: a box with a strip of tape over the lid
    lid(k, [0, 9, 0], [12, 9, 12], 0.9);
    k.box('outside', [0, 18.08, 0], [12.05, 0.08, 2.4]);
    k.box('outside', [-4, 18.1, -6.5], [5.0, 0.05, 3.2]);
  });
  // the globe is built standing (y up) and laid down: its up along the belt, its width across
  b.item('globe', { at: [-8.6, 7.4, 0], R: [0, 1, 0, 0, 0, 1, 1, 0, 0], label: 'Schneekugel' }, k => {
    const yc = 11;
    // the base: a resin shell over a music box (a drum with pins and a steel comb)
    k.can('plastic', [0, 2.2, 0], 6.8, 2.2, 0.45);
    k.cyl('plastic', [0, 4.6, 0], 6.0, 0.35);
    k.can('brass', [-1.0, 2.2, 0], 1.0, 1.6, 0.12, { rot: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 12; i++) k.box('steel', [-1.0 + (i - 5.5) * 0.25, 2.2 + 1.05 * Math.cos(i * 2.1), 1.05 * Math.sin(i * 2.1)], [0.05, 0.05, 0.05], { d: 2 });
    for (let i = 0; i < 10; i++) k.box('steel', [-1.0 + (i - 4.5) * 0.3, 2.2, -1.9 + 0.05 * (i % 3)], [0.1, 0.06, 0.75 + 0.05 * (i % 4)]);
    k.box('brass', [-1.0, 2.2, -2.75], [1.7, 0.3, 0.25]);
    k.cyl('steel', [3.2, 2.2, 1.5], 1.3, 0.25);
    k.cyl('steel', [3.2, 1.0, 1.5], 0.22, 1.1);
    // the glass and the water
    k.ell('glass', [0, yc, 0], [6.2, 6.2, 6.2]);
    k.ell('glass', [0, yc, 0], [5.9, 5.9, 5.9], { d: -1 });
    k.ell('water', [0, yc, 0], [5.9, 5.9, 5.9], { d: 0.22 });
    // a little town on a hill, cast in metal
    const R = rng(seed);
    k.ell('zinc', [0, 5.6, 0], [4.8, 0.9, 1.6], { d: 0.2 });
    const towers = [];
    for (let i = 0; i < 11; i++) {
      const x = -3.6 + i * 0.72 + (R() - 0.5) * 0.3, h = 1.2 + R() * 2.4 * (1 - Math.abs(x) / 5), w = 0.28 + R() * 0.22;
      towers.push([x, h, w]);
    }
    towers.forEach(([x, h, w], i) => {
      const z = (R() - 0.5) * 1.6;
      k.box('zinc', [x, 6.2 + h / 2, z], [w, h / 2, w * 0.8], { d: 0.5 });
      if (i % 3 === 1) k.box('zinc', [x, 6.2 + h, z], [w * 0.7, w * 0.7, w * 0.6], { d: 0.5, rot: [0, 0, Math.PI / 4] });
      for (let f = 0; f < Math.floor(h / 0.7); f++) k.box('zinc', [x, 6.6 + f * 0.7, z], [w * 0.4, 0.12, w * 0.75], { d: -0.45 });
    });
    // a spire and a tower with a ball, the town's two marks
    k.box('zinc', [-1.6, 8.6, 0.3], [0.38, 2.4, 0.38], { d: 0.5 });
    k.box('zinc', [-1.6, 11.0, 0.3], [0.3, 0.3, 0.3], { d: 0.5, rot: [0, 0, Math.PI / 4] });
    k.box('zinc', [-1.6, 11.8, 0.3], [0.07, 0.7, 0.07], { d: 0.8 });
    k.cyl('zinc', [2.2, 9.4, -0.5], 0.14, 3.2, { d: 0.6 });
    k.ell('zinc', [2.2, 12.9, -0.5], [0.55, 0.5, 0.55], { d: 0.6 });
    // flakes of foil in the water
    const F = rng(seed + 3);
    for (let i = 0; i < 70; i++) {
      const a = F() * Math.PI * 2, rr = 5.3 * Math.sqrt(F()), y = yc - 5 + F() * 9.5;
      if (Math.hypot(rr, y - yc) > 5.5) continue;
      k.box('alu', [rr * Math.cos(a), y, rr * Math.sin(a)], [0.09 + F() * 0.08, 0.02, 0.09 + F() * 0.08], { rot: [F() * 3, F() * 3, F() * 3], d: 2.5 });
    }
  });
  return b.done();
}

/**
 * The scanner's own parts that show in every picture: the belt (a thin rubber sheet, item
 * 'belt', move it with its offset) and the guide rails on both sides (item 'rails'). `width`
 * the belt's width across, `length` how far it reaches each way.
 */
export function belt({ width = 64, length = 400 } = {}) {
  const b = new Build();
  b.item('belt', { label: '' }, k => {
    k.box('rubber', [0, -0.45, 0], [length, 0.35, width / 2], { grain: 0.6, gsize: 0.7, d: 0.1 });
  });
  b.item('rails', { label: '' }, k => {
    for (const s of [-1, 1]) {
      k.box('alu', [0, 2.0, s * (width / 2 + 1.4)], [length, 2.0, 0.3], { d: 0.4 });
    }
  });
  return b.done();
}
