/**
 * lidar-survey: the land and the flight that measures it. Every place here is invented and
 * generated in code: a height field for the bare ground, then what stands on it (trees with
 * crowns, houses with roofs, roads, rivers, power lines), then a survey flight that sends
 * pulses down in a zigzag across its swath and writes a point wherever one comes back. A pulse
 * that meets a crown may come back several times: from the top, from inside, and from the
 * ground below, which is why a survey can see the ground under a forest. Each point keeps its
 * class, the strength of its echo, its return number, the moment it was measured, the
 * hillshade of the ground under it, how far the ground moved between two flights, and its
 * height above the ground.
 *
 *   const pc = valley();        // { pos, a, b, n, spacing, ramp, ground, extent, marks, … }
 *   const C = S.cloud(pc);      // see cloud.js
 *
 * All of it is a pure function of the seed: no browser randomness, nothing kept between frames.
 */
import { clamp, mix, smooth } from './m.js';
import { CLASS } from './cloud.js';

// ---------------------------------------------------------------- noise

function ih(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Value noise in [0, 1]. */
export function noise(x, z, s = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = ih(ix, iz, s), b = ih(ix + 1, iz, s), c = ih(ix, iz + 1, s), d = ih(ix + 1, iz + 1, s);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
/** Fractal noise in about [-1, 1]. */
export function fbm(x, z, s = 0, oct = 5) {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { v += a * (noise(x * f, z * f, s + i * 17) * 2 - 1); n += a; f *= 2.03; a *= 0.5; }
  return v / n;
}
/** A seeded generator of numbers in [0, 1). */
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gs = v => Math.exp(-v * v);
const bump = (v, a, b, e) => smooth(a - e, a + e, v) * (1 - smooth(b - e, b + e, v));

// ---------------------------------------------------------------- the points

class Points {
  constructor(cap = 1 << 18) { this.cap = cap; this.n = 0; this.pos = new Float32Array(cap * 3); this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); }
  grow() {
    const c = this.cap * 2, g = (arr, k) => { const n = new Float32Array(c * k); n.set(arr); return n; };
    this.pos = g(this.pos, 3); this.a = g(this.a, 4); this.b = g(this.b, 4); this.cap = c;
  }
  add(x, y, z, cls, inten, ret, st, shade = 0.6, dh = 0, rnd = 0.5, hag = 0) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.a[i * 4] = cls; this.a[i * 4 + 1] = inten; this.a[i * 4 + 2] = ret; this.a[i * 4 + 3] = st;
    this.b[i * 4] = shade; this.b[i * 4 + 1] = dh; this.b[i * 4 + 2] = rnd; this.b[i * 4 + 3] = hag;
  }
}

/** The bare ground on a grid, read back smoothly; with its slope and a hillshade. */
export class Field {
  constructor(x0, z0, x1, z1, step, fn) {
    this.x0 = x0; this.z0 = z0; this.step = step;
    this.nx = Math.ceil((x1 - x0) / step) + 3; this.nz = Math.ceil((z1 - z0) / step) + 3;
    this.x0 -= step; this.z0 -= step;
    this.v = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.v[j * this.nx + i] = fn(this.x0 + i * step, this.z0 + j * step);
  }
  h(x, z) {
    const fx = clamp((x - this.x0) / this.step, 0, this.nx - 1.001), fz = clamp((z - this.z0) / this.step, 0, this.nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, n = this.nx, v = this.v;
    const a = v[j * n + i], b = v[j * n + i + 1], c = v[(j + 1) * n + i], d = v[(j + 1) * n + i + 1];
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  /** Multi-directional hillshade 0–1, the relief exaggerated `k` times. */
  shade(x, z, k = 2.5) {
    const e = this.step;
    const gx = (this.h(x + e, z) - this.h(x - e, z)) / (2 * e) * k, gz = (this.h(x, z + e) - this.h(x, z - e)) / (2 * e) * k;
    const l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l;
    let s = 0;
    for (const [az, w] of [[2.36, 0.5], [1.57, 0.25], [3.14, 0.25]]) {
      const alt = 0.7, lx = Math.cos(alt) * Math.sin(az), ly = Math.sin(alt), lz = -Math.cos(alt) * Math.cos(az);
      s += w * Math.max(0, nx * lx + ny * ly + nz * lz);
    }
    return clamp((s - 0.35) * 1.9 + 0.5);
  }
}

// a grid of things for quick lookup by position
class Bins {
  constructor(cell = 10) { this.cell = cell; this.m = new Map(); }
  put(x0, z0, x1, z1, item) {
    const c = this.cell;
    for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      const k = i * 100003 + j; let l = this.m.get(k); if (!l) { l = []; this.m.set(k, l); } l.push(item);
    }
  }
  at(x, z) { return this.m.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell)) || null; }
}

// ---------------------------------------------------------------- the things on the ground

/** Height of a crown at (x, z), or -Infinity. Trees: { x, z, g, h, cb, r, kind (0 needle, 1 leaf), s }. */
function crownAt(t, x, z) {
  const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
  if (d > t.r * 1.2) return -Infinity;
  const rr = t.r * (0.8 + 0.32 * noise(dx * 0.55 + t.s * 7.1, dz * 0.55 - t.s * 3.3, 91));
  const q = d / rr;
  if (q >= 1) return -Infinity;
  if (t.kind === 0) return t.g + t.h - (t.h - t.cb) * Math.pow(q, 0.85) - 0.6 * noise(dx * 1.7, dz * 1.7, t.s);
  const a = (t.h - t.cb) * 0.55, yc = t.g + t.h - a;
  return yc + a * Math.sqrt(1 - q * q) - 0.9 * noise(dx * 0.9 + t.s, dz * 0.9, 13);
}
/** Roof height at (x, z) of a building { cx, cz, w, d, a, g, eave, ridge, roof }, or -Infinity. */
function roofAt(b, x, z) {
  const dx = x - b.cx, dz = z - b.cz, c = Math.cos(b.a), s = Math.sin(b.a);
  const u = dx * c + dz * s, v = -dx * s + dz * c;
  const hu = b.w / 2, hv = b.d / 2;
  if (Math.abs(u) > hu || Math.abs(v) > hv) return -Infinity;
  const top = b.g + b.eave;
  switch (b.roof) {
    case 'gable': return top + b.ridge * (1 - Math.abs(v) / hv);
    case 'hip': return top + b.ridge * Math.max(0, Math.min(1 - Math.abs(v) / hv, (hu - Math.abs(u)) / hv));
    case 'spire': return top + b.ridge * (1 - Math.max(Math.abs(u) / hu, Math.abs(v) / hv));
    default: return top + ((hu - Math.abs(u) < 0.5 || hv - Math.abs(v) < 0.5) ? 0.6 : 0);
  }
}
function segDist(x, z, a, b) {
  const abx = b[0] - a[0], abz = b[1] - a[1], l2 = abx * abx + abz * abz || 1;
  const t = clamp(((x - a[0]) * abx + (z - a[1]) * abz) / l2);
  return [Math.hypot(x - a[0] - abx * t, z - a[1] - abz * t), t];
}

/**
 * A world: the ground field plus its things. `ground(x, z)` is the bare earth (roads already
 * levelled into it), `water(x, z)` a water level or NaN, `tone(x, z)` the echo strength of bare
 * ground (fields, paths), `change(x, z)` how far the ground moved since an earlier flight.
 */
export class World {
  constructor({ extent, step = 1, ground, water = null, tone = null, change = null, seed = 1 }) {
    this.extent = extent; this.seed = seed;
    this.field = new Field(extent[0], extent[1], extent[2], extent[3], step, ground);
    this.water = water; this.tone = tone; this.change = change;
    this.trees = []; this.buildings = []; this.roads = []; this.wires = []; this.towers = [];
    this.tb = new Bins(8); this.bb = new Bins(10); this.rb = new Bins(10);
  }
  tree(x, z, h, r, kind, cb = null) {
    const t = { x, z, g: this.field.h(x, z), h, r, kind, cb: cb ?? (kind === 0 ? h * 0.3 : h * 0.42), s: (this.trees.length * 0.618) % 1 * 50 };
    this.trees.push(t); this.tb.put(x - r * 1.2, z - r * 1.2, x + r * 1.2, z + r * 1.2, t);
    return t;
  }
  building(b) {
    const g = b.g ?? this.field.h(b.cx, b.cz);
    const B = { roof: 'gable', ridge: 3, eave: 6, a: 0, cls: CLASS.building, tone: 0.6, ...b, g };
    this.buildings.push(B);
    const R = Math.hypot(B.w, B.d) / 2;
    this.bb.put(B.cx - R, B.cz - R, B.cx + R, B.cz + R, B);
    return B;
  }
  road(pts, w = 6, { tone = 0.16, line = true } = {}) {
    const r = { pts, w, tone, line, len: [] };
    let L = 0; r.len.push(0);
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); r.len.push(L); }
    this.roads.push(r);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      this.rb.put(Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w, { r, i });
    }
    return r;
  }
  /** Distance to the nearest road and where along it: [d, along, road] or null. */
  roadAt(x, z) {
    const l = this.rb.at(x, z); if (!l) return null;
    let best = null;
    for (const { r, i } of l) {
      const [d, t] = segDist(x, z, r.pts[i - 1], r.pts[i]);
      if (d < r.w / 2 && (!best || d < best[0])) best = [d, r.len[i - 1] + t * (r.len[i] - r.len[i - 1]), r];
    }
    return best;
  }
  /** A power line on pylons: tops [[x, z], …], height of the towers, sag. */
  powerline(tops, { h = 32, sag = 5 } = {}) {
    const T = tops.map(([x, z]) => ({ x, z, g: this.field.h(x, z), h }));
    this.towers.push(...T);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i];
      const ang = Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 2, ox = Math.cos(ang), oz = Math.sin(ang);
      for (const [off, dy] of [[-6.5, -6], [0, -6], [6.5, -6], [0, 0]]) {
        this.wires.push({ a: [a.x + ox * off, a.g + h + dy, a.z + oz * off], b: [b.x + ox * off, b.g + h + dy, b.z + oz * off], sag });
      }
    }
  }
  /** The first surface above (x, z): { y, cls, tone, tree } — for the instruments. */
  top(x, z) {
    let y = this.field.h(x, z), cls = CLASS.ground, tree = null;
    const bl = this.bb.at(x, z);
    if (bl) for (const b of bl) { const r = roofAt(b, x, z); if (r > y) { y = r; cls = b.cls; } }
    const tl = this.tb.at(x, z);
    if (tl) for (const t of tl) { const c = crownAt(t, x, z); if (c > y) { y = c; cls = t.h < 4 ? CLASS.low : CLASS.high; tree = t; } }
    return { y, cls, tree };
  }

  /**
   * Fly the survey: lines of pulses across a swath, one line every `along` metres in x, a pulse
   * every `across` metres in z, zigzag as a scanning mirror draws them. `time(x, z)` gives the
   * moment of measurement (0–1). Returns the cloud.
   */
  fly({ along = 0.9, across = 0.45, jitter = 0.12, time = null, pen = 0.32, mid = 0.4, walls = 0.3, extent = this.extent, density = null } = {}) {
    const P = new Points(), R = rng(this.seed * 7 + 3), F = this.field;
    const [x0, z0, x1, z1] = extent;
    const T = time || ((x) => (x - x0) / (x1 - x0));
    const m = Math.ceil((z1 - z0) / across);
    let line = 0;
    for (let xi = x0; xi <= x1; xi += along, line++) {
      const fwd = line % 2 === 0;
      for (let j = 0; j <= m; j++) {
        const f = j / m;
        const z = z0 + (z1 - z0) * (fwd ? f : 1 - f) + (R() - 0.5) * jitter;
        const x = xi + along * f + (R() - 0.5) * (jitter + along * 0.45);
        if (density && R() > density(x, z)) continue;
        this.pulse(P, R, x, z, T(x, z), pen, mid);
      }
    }
    this.extras(P, R, T, walls);
    return P;
  }

  pulse(P, R, x, z, st, pen = 0.32, mid = 0.4) {
    const F = this.field, g = F.h(x, z);
    const dh = this.change ? this.change(x, z) : 0;
    const rnd = R();
    // water swallows most of the light
    const wl = this.water ? this.water(x, z) : NaN;
    if (!Number.isNaN(wl) && g < wl) {
      if (R() < 0.2) P.add(x, wl + (R() - 0.5) * 0.06, z, CLASS.water, 0.05 + 0.08 * R(), 0, st, 0.55, 0, rnd, 0);
      return;
    }
    // roofs
    const bl = this.bb.at(x, z);
    if (bl) {
      let best = -Infinity, bb = null;
      for (const b of bl) { const r = roofAt(b, x, z); if (r > best) { best = r; bb = b; } }
      if (bb && best > g) {
        const tone = clamp(bb.tone + 0.12 * (noise(x * 0.8, z * 0.8, 5) - 0.5));
        P.add(x, best + (R() - 0.5) * 0.05, z, bb.cls, tone, 0, st, 0.6, 0, rnd, best - g);
        return;
      }
    }
    // crowns
    const tl = this.tb.at(x, z);
    if (tl) {
      let top = -Infinity, tt = null;
      for (const t of tl) { const c = crownAt(t, x, z); if (c > top) { top = c; tt = t; } }
      if (tt && top > g + 0.3) {
        const cls = tt.h < 4 ? CLASS.low : CLASS.high;
        const toGround = R() < (tt.kind === 0 ? pen * 0.85 : pen);
        const inner = R() < mid;
        const many = toGround || inner;
        const y1 = top - R() * 0.5;
        P.add(x, y1, z, cls, 0.3 + 0.3 * R(), many ? 1 : 0, st, 0.6, 0, rnd, y1 - g);
        if (inner) { const y2 = mix(g + tt.cb * 0.6, top - 0.8, R()); P.add(x + (R() - 0.5) * 0.2, y2, z, cls, 0.2 + 0.25 * R(), toGround ? 2 : 3, st, 0.6, 0, R(), y2 - g); }
        if (toGround) P.add(x, g + (R() - 0.5) * 0.08, z, CLASS.ground, 0.35 + 0.2 * R(), 3, st, F.shade(x, z), dh, R(), 0);
        return;
      }
    }
    // roads and bare ground
    const rd = this.roads.length ? this.roadAt(x, z) : null;
    if (rd) {
      const [d, s, r] = rd;
      const paint = r.line && d < 0.14 && (s % 9) < 4.5;
      const edge = r.line && Math.abs(d - (r.w / 2 - 0.5)) < 0.12;
      P.add(x, g + (R() - 0.5) * 0.03, z, CLASS.road, paint || edge ? 0.85 : clamp(r.tone + 0.05 * (R() - 0.5)), 0, st, F.shade(x, z), dh, rnd, 0);
      return;
    }
    const tone = this.tone ? this.tone(x, z) : 0.5 + 0.15 * (noise(x * 0.3, z * 0.3, 3) - 0.5);
    // grass and low growth now and then
    const grass = R() < 0.06;
    const y = g + (grass ? R() * 0.4 : (R() - 0.5) * 0.06);
    P.add(x, y, z, grass ? CLASS.low : CLASS.ground, clamp(tone + 0.08 * (R() - 0.5)), 0, st, F.shade(x, z), dh, rnd, y - g);
  }

  // walls, pylons and wires: what pulses from straight above barely see, filled in thinly
  extras(P, R, T, walls) {
    for (const b of this.buildings) {
      if (b.cls !== CLASS.building) continue;
      const c = Math.cos(b.a), s = Math.sin(b.a);
      const corners = [[-b.w / 2, -b.d / 2], [b.w / 2, -b.d / 2], [b.w / 2, b.d / 2], [-b.w / 2, b.d / 2]];
      for (let k = 0; k < 4; k++) {
        const [ua, va] = corners[k], [ub, vb] = corners[(k + 1) % 4];
        const L = Math.hypot(ub - ua, vb - va);
        for (let e = 0; e < L; e += 0.55) {
          const f = e / L, u = ua + (ub - ua) * f, v = va + (vb - va) * f;
          const x = b.cx + u * c - v * s, z = b.cz + u * s + v * c;
          for (let y = 0.3; y < b.eave; y += 0.6) if (R() < walls) P.add(x, b.g + y, z, CLASS.building, 0.45 + 0.2 * R(), 0, T(x, z), 0.6, 0, R(), y);
        }
      }
    }
    const [x0, z0, x1, z1] = this.extent, inside = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    for (const t of this.towers) {
      if (!inside(t.x, t.z)) continue;
      const legs = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
      for (const [lx, lz] of legs) for (let y = 0; y < t.h; y += 0.45) {
        const k = 1 - 0.75 * y / t.h;
        if (R() < 0.8) P.add(t.x + lx * k, t.g + y, t.z + lz * k, CLASS.other, 0.5, 0, T(t.x, t.z), 0.6, 0, R(), y);
      }
      for (let e = -8; e <= 8; e += 0.4) for (const dy of [-6, -0.5]) P.add(t.x, t.g + t.h + dy, t.z + e, CLASS.other, 0.5, 0, T(t.x, t.z), 0.6, 0, R(), t.h + dy);
    }
    for (const w of this.wires) {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[2] - w.a[2]);
      for (let e = 0; e < L; e += 0.55) {
        const f = e / L;
        if (R() > 0.75) continue;
        const x = mix(w.a[0], w.b[0], f), z = mix(w.a[2], w.b[2], f);
        if (!inside(x, z)) continue;
        const y = mix(w.a[1], w.b[1], f) - w.sag * 4 * f * (1 - f);
        P.add(x, y, z, CLASS.wire, 0.25, 0, T(x, z), 0.6, 0, R(), y - this.field.h(x, z));
      }
    }
  }
}

function finish(P, meta) {
  return { pos: P.pos, a: P.a, b: P.b, n: P.n, ...meta };
}

// ---------------------------------------------------------------- the places

/**
 * A river valley with a village, fields, forest on both slopes and a power line: the survey's
 * open view. Flown along x, west to east.
 */
export function valley({ seed = 2 } = {}) {
  const ext = [-320, -200, 320, 200];
  const zc = x => 18 * Math.sin(x / 95 + 0.6) + 7 * Math.sin(x / 41 + 2.1) - 12;
  const roadZ = x => zc(x) + 40 + 6 * Math.sin(x / 70);
  const base = (x, z) => {
    const dz = z - zc(x), ad = Math.abs(dz);
    const side = dz < 0 ? 1.2 : 0.85;
    let h = 2 + 0.004 * x + 64 * side * Math.pow(smooth(28, 200, ad), 1.25);
    h += 16 * fbm(x / 130, z / 130, seed) * smooth(25, 120, ad) + 1.6 * fbm(x / 22, z / 22, seed + 5) * smooth(20, 60, ad);
    h -= 3.4 * gs(dz / 9);
    return h;
  };
  const ground = (x, z) => {
    let h = base(x, z);
    const rz = roadZ(x), d = Math.abs(z - rz);
    if (d < 9) h = mix(h, base(x, rz), 1 - smooth(4, 9, d));
    return h;
  };
  const W = new World({
    extent: ext, step: 1, seed, ground,
    water: (x, z) => (Math.abs(z - zc(x)) < 8.5 ? 0.2 + 0.004 * x : NaN),
    tone: (x, z) => {
      const dz = z - zc(x);
      if (Math.abs(dz) > 110 || Math.abs(dz) < 12) return 0.48 + 0.12 * (noise(x * 0.2, z * 0.2, 4) - 0.5);
      // fields: furrows in a direction of their own
      const cx = Math.floor(x / 64), cz = Math.floor(z / 48), ang = ih(cx, cz, 9) * Math.PI;
      const k = ih(cx, cz, 4);
      const rows = 0.5 + 0.5 * Math.sin((x * Math.cos(ang) + z * Math.sin(ang)) * (k < 0.5 ? 3.6 : 2.2));
      return 0.22 + 0.5 * k + 0.2 * rows * (k > 0.25 ? 1 : 0.2);
    },
  });
  // the road along the valley and a lane over the bridge
  const rp = []; for (let x = ext[0]; x <= ext[2]; x += 8) rp.push([x, roadZ(x)]);
  W.road(rp, 7);
  const bx = -24, lane = [[bx, roadZ(bx)], [bx + 2, zc(bx + 2)], [bx + 6, zc(bx) - 40], [bx + 30, zc(bx) - 80]];
  W.road(lane, 5, { line: false, tone: 0.22 });
  W.building({ cx: bx + 1, cz: zc(bx), w: 6, d: 24, a: Math.atan2(lane[1][1] - lane[0][1], lane[1][0] - lane[0][0]) - Math.PI / 2, g: 0.2, eave: 2.6, ridge: 0, roof: 'flat', cls: CLASS.other, tone: 0.5 });
  // the village along the road
  const R = rng(seed * 13 + 1);
  for (let x = -120; x < 90; x += 15 + R() * 8) {
    for (const side of [1, -1]) {
      if (side < 0 && x > -40 && x < 0) continue;
      if (R() < 0.15) continue;
      const rz = roadZ(x), ang = Math.atan2(roadZ(x + 1) - rz, 1);
      const off = side * (12 + R() * 6), w = 9 + R() * 6, d = 9 + R() * 4;
      W.building({ cx: x, cz: rz + off, w, d, a: ang, eave: 5 + R() * 3, ridge: 3 + R() * 2.5, roof: R() < 0.7 ? 'gable' : 'hip', tone: 0.5 + 0.25 * R() });
      if (R() < 0.5) W.building({ cx: x + (R() - 0.5) * 6, cz: rz + off + side * (d / 2 + 6), w: 6 + R() * 4, d: 5 + R() * 2, a: ang, eave: 3, ridge: 1.5, roof: 'gable', tone: 0.4 + 0.2 * R() });
      for (let k = 0; k < 2; k++) if (R() < 0.6) W.tree(x + (R() - 0.5) * 14, rz + off + side * (d / 2 + 8 + R() * 10), 8 + R() * 6, 3 + R() * 2, 1);
    }
  }
  // the church
  const chx = 10, chz = roadZ(chx) + 26;
  W.building({ cx: chx, cz: chz, w: 30, d: 13, a: 0.05, eave: 11, ridge: 7, roof: 'gable', tone: 0.7 });
  W.building({ cx: chx - 18, cz: chz, w: 7, d: 7, a: 0.05, eave: 28, ridge: 16, roof: 'spire', tone: 0.75 });
  // forest on the slopes
  for (let x = ext[0]; x < ext[2]; x += 6.5) for (let z = ext[1]; z < ext[3]; z += 6.5) {
    const px = x + (R() - 0.5) * 5, pz = z + (R() - 0.5) * 5;
    const dz = pz - zc(px), ad = Math.abs(dz);
    const wood = fbm(px / 90, pz / 90, seed + 3) + (ad - 95) / 70;
    if (ad < 70 || wood < 0.1 || R() < 0.12) continue;
    if (Math.abs(px - 150) < 14) continue; // the power line's corridor
    const north = dz < 0;
    const kind = north ? (R() < 0.8 ? 0 : 1) : (R() < 0.3 ? 0 : 1);
    const h = 15 + R() * 14;
    W.tree(px, pz, h, kind === 0 ? 2.6 + R() * 1.2 : 3.8 + R() * 2.2, kind);
  }
  // hedges and single trees in the fields
  for (let i = 0; i < 120; i++) {
    const x = ext[0] + R() * (ext[2] - ext[0]), z = zc(x) + (R() < 0.5 ? -1 : 1) * (14 + R() * 80);
    if (W.roadAt(x, z) || Math.abs(x - 150) < 14) continue;
    W.tree(x, z, 7 + R() * 9, 3 + R() * 2.5, 1);
  }
  W.powerline([[150, -260], [150, -95], [150, 50], [150, 230]].map(([x, z]) => [x + (z + 200) * 0.05, z]), { h: 34, sag: 6 });
  const P = W.fly({ along: 0.82, across: 0.58, pen: 0.3 });
  return finish(P, { world: W, spacing: 0.62, ramp: { lo: -3, hi: 92, canopy: 30 }, extent: ext, zc, roadZ, marks: { church: [chx - 18, W.field.h(chx - 18, chz) + 44, chz], bridge: [bx + 1, 3, zc(bx)], village: [-20, W.field.h(-20, roadZ(-20)), roadZ(-20)] } });
}

/**
 * One old tree scanned from the ground: the instrument stands beside it on a tripod and turns
 * once, so the ground lies in rings around it and the trunk throws a shadow of no points.
 */
export function tree({ seed = 4 } = {}) {
  const P = new Points(), R = rng(seed * 31 + 7);
  const st = [6.5, 1.6, 5.0]; // the scanner
  // the scanner turns from a little before the tree, so the tree comes first
  const t0 = Math.atan2(-st[2], -st[0]), at0 = 0.36;
  const turn = (x, z) => ((((Math.atan2(z - st[2], x - st[0]) - t0) / (2 * Math.PI) + 1.5) % 1) - 0.5 + at0 + 1) % 1;
  const gh = (x, z) => 0.25 * fbm(x / 7, z / 7, seed) + 0.08 * fbm(x / 1.5, z / 1.5, seed + 1);
  // branches: [x0, y0, z0, x1, y1, z1, r0, r1]
  const segs = [];
  const grow = (p, dir, len, r, depth) => {
    const n = Math.max(2, Math.round(len / 0.7));
    let q = p.slice(), d = dir.slice();
    for (let i = 0; i < n; i++) {
      const bend = 0.18 + depth * 0.05;
      d = [d[0] + (R() - 0.5) * bend, d[1] + (R() - 0.5) * bend * 0.6 + (depth > 1 ? -0.02 : 0.03), d[2] + (R() - 0.5) * bend];
      const l = Math.hypot(...d); d = d.map(v => v / l);
      const step = len / n, r0 = r * (1 - 0.35 * i / n), r1 = r * (1 - 0.35 * (i + 1) / n);
      const e = [q[0] + d[0] * step, q[1] + d[1] * step, q[2] + d[2] * step];
      segs.push([...q, ...e, r0, r1, depth]);
      q = e;
    }
    if (depth >= 4) return;
    const kids = depth === 0 ? 6 : 2 + (R() < 0.6 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const a = (k / kids) * Math.PI * 2 + R() * 1.2 + depth;
      const up = depth === 0 ? 0.55 + R() * 0.35 : 0.2 + R() * 0.6;
      const nd = [d[0] * 0.4 + Math.cos(a) * (1 - up), d[1] * 0.4 + up, d[2] * 0.4 + Math.sin(a) * (1 - up)];
      const l = Math.hypot(...nd);
      grow(q, nd.map(v => v / l), len * (depth === 0 ? 0.95 : 0.7), r * 0.62, depth + 1);
    }
  };
  grow([0, gh(0, 0) - 0.2, 0], [0.03, 1, 0.02], 5.2, 0.55, 0);
  // bark: points around each segment, more where it faces the scanner
  for (const [ax, ay, az, bx, by, bz, r0, r1] of segs) {
    const L = Math.hypot(bx - ax, by - ay, bz - az), dx = (bx - ax) / L, dy = (by - ay) / L, dz = (bz - az) / L;
    let ux = -dz, uy = 0, uz = dx; if (Math.hypot(ux, uz) < 0.1) { ux = 1; uz = 0; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const n = Math.ceil(L * Math.PI * 2 * Math.max(r0, 0.05) * 160);
    for (let i = 0; i < n; i++) {
      const f = R(), a = R() * Math.PI * 2, r = mix(r0, r1, f);
      const nx = Math.cos(a) * ux + Math.sin(a) * vx, ny = Math.cos(a) * uy + Math.sin(a) * vy, nz = Math.cos(a) * uz + Math.sin(a) * vz;
      const x = ax + (bx - ax) * f + nx * r, y = ay + (by - ay) * f + ny * r, z = az + (bz - az) * f + nz * r;
      const toS = [st[0] - x, st[1] - y, st[2] - z], tl = Math.hypot(...toS);
      const facing = (nx * toS[0] + ny * toS[1] + nz * toS[2]) / tl;
      if (facing < -0.15 && R() < 0.75) continue;
      const bark = 0.5 + 0.35 * noise(y * 6, a * 3, 7);
      P.add(x, y, z, CLASS.other, bark, 0, turn(x, z), 0.6, 0, R(), y);
    }
  }
  // leaves: shells of small clusters around the twigs
  const tips = segs.filter(s => s[8] >= 3);
  for (const s of tips) {
    if (R() < 0.35) continue;
    const cx = s[3] + (R() - 0.5) * 0.6, cy = s[4] + (R() - 0.2) * 0.6, cz = s[5] + (R() - 0.5) * 0.6, rr = 0.7 + R() * 0.8;
    const n = Math.round(rr * rr * 260);
    for (let i = 0; i < n; i++) {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, rad = rr * Math.cbrt(0.35 + 0.65 * R());
      const x = cx + Math.sqrt(1 - u * u) * Math.cos(a) * rad, y = cy + u * rad * 0.75, z = cz + Math.sqrt(1 - u * u) * Math.sin(a) * rad;
      P.add(x, y, z, CLASS.high, 0.22 + 0.28 * R(), 0, turn(x, z), 0.6, 0, R(), y);
    }
  }
  // the ground in rings around the scanner, the trunk's shadow left empty
  const tAng = Math.atan2(0 - st[2], 0 - st[0]), tDist = Math.hypot(st[0], st[2]);
  for (let r = 0.9; r < 19; r *= 1.022) {
    const n = Math.round(2 * Math.PI * 420 / Math.max(1, Math.sqrt(r) * 0.9));
    for (let i = 0; i < n; i++) {
      const a = (i + R() * 0.3) / n * Math.PI * 2;
      const x = st[0] + Math.cos(a) * r, z = st[2] + Math.sin(a) * r;
      if (Math.hypot(x, z) > 17 + 2 * noise(a * 3, 0, 2)) continue;
      let da = Math.abs(((a - tAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (r > tDist && da < Math.atan(0.6 / tDist)) continue;
      const g = gh(x, z), grass = R() < 0.25;
      const y = g + (grass ? R() * 0.25 : 0);
      P.add(x, y, z, grass ? CLASS.low : CLASS.ground, 0.4 + 0.25 * noise(x * 2, z * 2, 3), 0, turn(x, z), 0.6, 0, R(), y - g);
    }
  }
  return finish(P, { spacing: 0.055, ramp: { lo: -0.4, hi: 15.5, canopy: 15 }, station: st, sweep: t => t0 + (t - at0) * Math.PI * 2, extent: [-17, -17, 17, 17], top: Math.max(...segs.map(s => s[4])) });
}

/**
 * A stand of forest on a hillside, a track through it and one tree taller than the rest.
 */
export function forest({ seed = 7 } = {}) {
  const ext = [-95, -95, 95, 95];
  const ground = (x, z) => 0.16 * z + 7 * fbm(x / 70, z / 70, seed) + 1.2 * fbm(x / 14, z / 14, seed + 2) + 0.05 * x;
  const W = new World({ extent: ext, step: 0.75, seed, ground });
  const R = rng(seed * 5 + 2);
  const track = []; for (let x = ext[0] - 10; x <= ext[2] + 10; x += 6) track.push([x, 38 + 14 * Math.sin(x / 40)]);
  W.road(track, 4.5, { line: false, tone: 0.3 });
  const champ = W.tree(-14, -8, 47, 6.8, 0, 9);
  for (let x = ext[0]; x < ext[2]; x += 5.6) for (let z = ext[1]; z < ext[3]; z += 5.6) {
    const px = x + (R() - 0.5) * 4.5, pz = z + (R() - 0.5) * 4.5;
    if (Math.abs(pz - (38 + 14 * Math.sin(px / 40))) < 6) continue;
    if (Math.hypot(px - champ.x, pz - champ.z) < 7.5) continue;
    if (R() < 0.08) continue;
    const kind = fbm(px / 60, pz / 60, seed + 9) > 0 ? 0 : 1;
    const h = (kind === 0 ? 22 : 19) + R() * 11;
    W.tree(px, pz, h, kind === 0 ? 2.4 + R() * 1.2 : 3.5 + R() * 2.0, kind);
    if (R() < 0.25) W.tree(px + (R() - 0.5) * 4, pz + (R() - 0.5) * 4, 2 + R() * 3, 1.2 + R(), 1);
  }
  const P = W.fly({ along: 0.5, across: 0.32, pen: 0.3 });
  const g = W.field.h(champ.x, champ.z);
  return finish(P, { world: W, spacing: 0.36, ramp: { lo: -20, hi: 62, canopy: 48 }, extent: ext, champ: { x: champ.x, z: champ.z, g, top: g + champ.h } });
}

/**
 * A wooded hill with what the forest hides: a ring fort with a double bank and a ditch, sunken
 * tracks leading up to its gate, an old field system of low banks and charcoal platforms on the
 * slope. Only the bare-ground points show them.
 */
export function relic({ seed = 11 } = {}) {
  const ext = [-115, -82, 115, 82];
  const fx = -18, fz = 4;
  // the gate of the ring faces south-east; three braided sunken tracks lead away from it
  const gx = fx + 36 * Math.cos(0.85), gz = fz + 36 * Math.sin(0.85);
  const track = (x, k) => gz + (x - gx) * 0.45 + 6 * Math.sin((x - gx) / 23 + k * 0.7) + (k - 1) * 6 * smooth(gx, gx + 40, x);
  const hollow = (x, z) => {
    let v = 0;
    if (x < gx - 2) return 0;
    for (let k = 0; k < 3; k++) v -= (1.7 - 0.4 * k) * gs((z - track(x, k)) / 2.6) * smooth(gx - 2, gx + 14, x);
    return v;
  };
  const ground = (x, z) => {
    let h = 26 * Math.exp(-((x - fx) ** 2 + (z - fz) ** 2) / (95 ** 2)) + 4 * fbm(x / 60, z / 60, seed) + 0.6 * fbm(x / 9, z / 9, seed + 4);
    const r = Math.hypot(x - fx, z - fz), a = Math.atan2(z - fz, x - fx);
    const gate = gs(((a - 0.85 + Math.PI * 3) % (Math.PI * 2) - Math.PI) / 0.09);
    const wall = 1 - gate;
    h += wall * (2.3 * gs((r - 36) / 3.2) - 1.7 * gs((r - 42.5) / 2.6) + 1.1 * gs((r - 48.5) / 2.4));
    // house platforms inside
    for (const [px, pz] of [[-6, -10], [-28, 12], [-12, 16], [-30, -8]]) {
      const d = Math.max(Math.abs(x - fx - px) - 4, Math.abs(z - fz - pz) - 3);
      h -= 0.45 * (1 - smooth(-0.5, 1.2, d));
    }
    h += hollow(x, z);
    // the field system to the east: low banks on a tilted grid
    if (x > 30) {
      const c = Math.cos(0.21), s = Math.sin(0.21), u = (x * c + z * s) / 28, v = (-x * s + z * c) / 22;
      const du = Math.abs(u - Math.round(u)) * 28, dv = Math.abs(v - Math.round(v)) * 22;
      h += 0.55 * smooth(30, 45, x) * (gs(du / 1.6) + gs(dv / 1.6));
    }
    // charcoal platforms on the western slope
    for (const [px, pz] of [[-92, -30], [-84, 40], [-70, -62], [-100, 10], [-58, 62]]) {
      const d = Math.hypot(x - px, z - pz);
      if (d < 9) { const flat = 26 * Math.exp(-((px - fx) ** 2 + (pz - fz) ** 2) / (95 ** 2)) + 4 * fbm(px / 60, pz / 60, seed); h = mix(h, flat, 1 - smooth(5, 8.5, d)); }
    }
    return h;
  };
  const W = new World({ extent: ext, step: 0.7, seed, ground });
  const R = rng(seed * 3 + 5);
  for (let x = ext[0]; x < ext[2]; x += 5.2) for (let z = ext[1]; z < ext[3]; z += 5.2) {
    const px = x + (R() - 0.5) * 4.4, pz = z + (R() - 0.5) * 4.4;
    if (Math.hypot(px - 80, pz + 58) < 26) continue; // a clearing
    if (R() < 0.06) continue;
    const kind = fbm(px / 50, pz / 50, seed + 2) > 0.1 ? 0 : 1;
    W.tree(px, pz, (kind === 0 ? 21 : 18) + R() * 10, kind === 0 ? 2.4 + R() * 1.1 : 3.4 + R() * 2.0, kind);
    if (R() < 0.3) W.tree(px + (R() - 0.5) * 3, pz + (R() - 0.5) * 3, 1.5 + R() * 3, 1 + R(), 1);
  }
  const trk = []; for (let z = ext[1] - 5; z <= ext[3] + 5; z += 6) trk.push([62 + 10 * Math.sin(z / 30), z]);
  W.road(trk, 4, { line: false, tone: 0.3 });
  const P = W.fly({ along: 0.42, across: 0.3, pen: 0.36 });
  const at = (x, z) => [x, W.field.h(x, z), z];
  return finish(P, {
    world: W, spacing: 0.34, ramp: { lo: -6, hi: 62, canopy: 34 }, extent: ext,
    marks: { fort: at(fx - 36, fz - 6), ring: at(fx, fz - 36), hollow: at(gx + 34, track(gx + 34, 0)), fields: at(70, -10), kiln: at(-84, 40) },
  });
}

/**
 * A hillside over a road, flown twice: between the flights a slide tore off its upper part and
 * spilled it towards the road. Each point carries how far the ground moved; cloud.js can show
 * the earlier ground by lowering every point by that much.
 */
export function slope({ seed = 5 } = {}) {
  const ext = [-120, -90, 120, 90];
  const before = (x, z) => 28 - 0.42 * z + 0.0016 * z * z + 5 * fbm(x / 60, z / 60, seed) + 0.6 * fbm(x / 9, z / 9, seed + 3) + (Math.abs(z - 62) < 6 ? -0.5 : 0);
  // a slide: the head scarp tears the ground away up the hill, a chute carries it down, and the
  // toe spreads out in a lobe that reaches the road
  const lobe = (x, z, cx, cz, rx, rz, k) => {
    const a = Math.atan2((z - cz) / rz, (x - cx) / rx);
    const wob = 1 + 0.16 * (noise(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6 + 7, k) * 2 - 1);
    return 1 - smooth(0.62, 1, Math.hypot((x - cx) / rx, (z - cz) / rz) / wob);
  };
  const change = (x, z) => {
    const grain = 0.88 + 0.24 * noise(x / 9, z / 9, 2);
    const loss = -7.2 * lobe(x, z, 4, -30, 33, 22, 2) * (0.42 + 0.58 * smooth(-6, -46, z)) - 1.5 * lobe(x, z, 3, 2, 17, 17, 4);
    const gain = 4.8 * lobe(x - 0.14 * (z - 30), z, -2, 45, 39, 25, 3) * (0.5 + 0.5 * smooth(22, 62, z));
    return (loss + gain) * grain;
  };
  const W = new World({ extent: ext, step: 0.8, seed, ground: (x, z) => before(x, z) + change(x, z), change });
  const R = rng(seed * 17 + 3);
  const rd = []; for (let x = ext[0] - 10; x <= ext[2] + 10; x += 6) rd.push([x, 62 + 4 * Math.sin(x / 50)]);
  W.road(rd, 7);
  W.building({ cx: 72, cz: 80, w: 12, d: 9, a: 0.04, eave: 5, ridge: 3.5, roof: 'gable' });
  W.building({ cx: -78, cz: 79, w: 10, d: 10, a: -0.05, eave: 5.5, ridge: 3, roof: 'hip' });
  for (let i = 0; i < 260; i++) {
    const x = ext[0] + R() * 240, z = ext[1] + R() * 140;
    if (Math.abs(change(x, z)) > 0.3 || Math.abs(z - 62) < 10) continue;
    W.tree(x, z, 9 + R() * 12, 2.5 + R() * 2, R() < 0.5 ? 0 : 1);
  }
  const P = W.fly({ along: 0.56, across: 0.5, pen: 0.62 });
  return finish(P, { world: W, spacing: 0.5, ramp: { lo: -8, hi: 72, change: 6 }, extent: ext, change, marks: { scarp: [4, W.field.h(4, -40), -40], toe: [2, W.field.h(2, 54), 54] } });
}

/**
 * A small town on a river: an old centre of row houses round courtyards, a square with a
 * church, a park, a bridge, villas in gardens towards the edge.
 */
export function town({ seed = 3 } = {}) {
  const ext = [-165, -165, 165, 165];
  const rv = x => -60 + 0.45 * x + 14 * Math.sin(x / 60);
  const ground = (x, z) => 6 + 0.03 * z + 3 * fbm(x / 90, z / 90, seed) + 4 * smooth(0, 30, Math.abs(z - rv(x)) - 14) - 2.5 * gs((z - rv(x)) / 10);
  const W = new World({ extent: ext, step: 1, seed, ground, water: (x, z) => (Math.abs(z - rv(x)) < 11 ? 4.0 : NaN) });
  const R = rng(seed * 11 + 9);
  const A = 0.14, c = Math.cos(A), s = Math.sin(A);
  const toW = (u, v) => [u * c - v * s, u * s + v * c];
  const blockW = 46, blockD = 36, street = 9;
  const sq = [0, 1];
  for (let bi = -3; bi <= 3; bi++) for (let bj = -2; bj <= 3; bj++) {
    const u0 = bi * (blockW + street), v0 = bj * (blockD + street);
    const [cx, cz] = toW(u0, v0);
    // each block a little askew, as old towns are
    const br = (R() - 0.5) * 0.12, bc = Math.cos(br), bs = Math.sin(br);
    const toB = (u, v) => toW(u0 + (u - u0) * bc - (v - v0) * bs, v0 + (u - u0) * bs + (v - v0) * bc);
    if (Math.abs(cz - rv(cx)) < 30) continue;
    const r = Math.hypot(cx, cz);
    if (r > 150) continue;
    if (bi === sq[0] && bj === sq[1]) {
      const [x, z] = toW(u0 + 6, v0 - 4);
      W.building({ cx: x, cz: z, w: 32, d: 13, a: A, eave: 12, ridge: 8, roof: 'gable', tone: 0.72 });
      const [tx, tz] = toW(u0 - 13, v0 - 4);
      W.building({ cx: tx, cz: tz, w: 7.5, d: 7.5, a: A, eave: 30, ridge: 18, roof: 'spire', tone: 0.78 });
      continue;
    }
    if (bi === -2 && bj === 2) { // the park
      for (let k = 0; k < 22; k++) { const [x, z] = toW(u0 + (R() - 0.5) * blockW, v0 + (R() - 0.5) * blockD); W.tree(x, z, 10 + R() * 10, 3.5 + R() * 2.5, 1); }
      continue;
    }
    const outer = r > 105;
    if (outer) {
      for (let k = 0; k < 4; k++) {
        const [x, z] = toW(u0 + (k % 2 - 0.5) * 22 + (R() - 0.5) * 4, v0 + (Math.floor(k / 2) - 0.5) * 17 + (R() - 0.5) * 3);
        W.building({ cx: x, cz: z, w: 10 + R() * 4, d: 9 + R() * 3, a: A + (R() - 0.5) * 0.2, eave: 5 + R() * 2, ridge: 3 + R() * 2, roof: R() < 0.5 ? 'hip' : 'gable', tone: 0.45 + 0.3 * R() });
        if (R() < 0.8) { const [tx, tz] = toW(u0 + (R() - 0.5) * blockW, v0 + (R() - 0.5) * blockD); W.tree(tx, tz, 7 + R() * 8, 2.5 + R() * 2, 1); }
      }
      continue;
    }
    // row houses round the block's edge
    const depth = 11;
    for (const side of [0, 1, 2, 3]) {
      const along = side % 2 === 0 ? blockW : blockD;
      let e = -along / 2;
      while (e < along / 2 - 4) {
        const w = Math.min(7 + R() * 6, along / 2 - e);
        const mid = e + w / 2;
        let u, v, a;
        if (side === 0) { u = u0 + mid; v = v0 - blockD / 2 + depth / 2; a = A; }
        else if (side === 2) { u = u0 + mid; v = v0 + blockD / 2 - depth / 2; a = A; }
        else if (side === 1) { u = u0 + blockW / 2 - depth / 2; v = v0 + mid; a = A + Math.PI / 2; }
        else { u = u0 - blockW / 2 + depth / 2; v = v0 + mid; a = A + Math.PI / 2; }
        const [x, z] = toB(u, v);
        if (R() > 0.06) W.building({ cx: x, cz: z, w, d: depth + (R() - 0.5) * 2, a: a + br, eave: 7 + R() * 5, ridge: 3.5 + R() * 2.5, roof: R() < 0.85 ? 'gable' : 'hip', tone: 0.45 + 0.35 * R() });
        e += w;
      }
    }
    for (let q = 0; q < 3; q++) if (R() < 0.6) { const [x, z] = toB(u0 + (R() - 0.5) * 18, v0 + (R() - 0.5) * 10); W.tree(x, z, 8 + R() * 7, 2.6 + R() * 2, 1); }
  }
  // streets (drawn as roads only for the tone of their asphalt)
  for (let bi = -4; bi <= 3; bi++) { const u = (bi + 0.5) * (blockW + street); W.road([toW(u, -170), toW(u, 170)], street - 1, { line: false, tone: 0.18 }); }
  for (let bj = -3; bj <= 3; bj++) { const v = (bj + 0.5) * (blockD + street); W.road([toW(-200, v), toW(200, v)], street - 1, { line: false, tone: 0.18 }); }
  // the bridge
  const bxw = 20;
  W.building({ cx: bxw, cz: rv(bxw), w: 9, d: 34, a: Math.atan(0.45) + Math.PI / 2 - Math.PI / 2 + 1.57 - Math.atan(0.45) * 0, g: 4.0, eave: 3.2, ridge: 0, roof: 'flat', cls: CLASS.other, tone: 0.5 });
  // trees along the river
  for (let x = ext[0]; x < ext[2]; x += 9) for (const side of [-1, 1]) if (R() < 0.7) W.tree(x + R() * 4, rv(x) + side * (15 + R() * 5), 9 + R() * 8, 3 + R() * 2, 1);
  const P = W.fly({ along: 0.75, across: 0.45, pen: 0.3, walls: 0.35 });
  const [chx, chz] = toW(sq[0] * (blockW + street) - 13, sq[1] * (blockD + street) - 4);
  return finish(P, { world: W, spacing: 0.5, ramp: { lo: -2, hi: 64 }, extent: ext, rv, marks: { church: [chx, W.field.h(chx, chz) + 48, chz], square: toW(0, 45) } });
}
