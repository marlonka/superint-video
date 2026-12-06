/**
 * hologram-hud: geometry for holograms, built in code. A Mesh collects three kinds of light:
 * skin (triangles, shown as a thin film that glows where it turns away from the eye), edges
 * (segments, shown as glowing lines) and dots (points). Everything carries the index of its
 * part, so a scene can move, light or hide parts on their own: a rotor spins, an exploded view
 * pulls the parts apart, a lock-on brightens one.
 *
 *   const g = new Mesh();
 *   g.part('tower').lathe([[0.06, 0], [0.03, 1.2]], { seg: 24, meridians: 6 });
 *   g.part('hub', { pivot: [0, 1.2, 0.1] }).with(M.T(0, 1.2, 0.1), () => g.sphere(0.05));
 *
 * Shapes are made at the origin and placed with the transform stack (with, push, pop).
 */
import { M, v3, TAU, clamp } from './m.js';

const INF = Infinity;

export class Mesh {
  constructor() {
    this.tri = []; this.seg = []; this.pts = [];
    this.parts = []; this.index = new Map();
    this.stack = [M.id()];
    this.anchors = {};
    this.part('main');
  }

  /** Starts (or returns to) a part. `pivot` is the point it turns about, `explode` where it goes in an exploded view. */
  part(name, { pivot, explode, label } = {}) {
    if (!this.index.has(name)) {
      this.index.set(name, this.parts.length);
      this.parts.push({ name, pivot: [0, 0, 0], explode: [0, 0, 0], label: name, min: [INF, INF, INF], max: [-INF, -INF, -INF] });
    }
    this.cur = this.index.get(name);
    const p = this.parts[this.cur];
    if (pivot) p.pivot = pivot;
    if (explode) p.explode = explode;
    if (label) p.label = label;
    return this;
  }
  /** A named point (for leaders and lock-ons), in the current transform, owned by the current part. */
  anchor(name, p) { this.anchors[name] = { p: M.point(this.m, p), part: this.parts[this.cur].name }; return this; }

  get m() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(M.mul(this.m, m)); return this; }
  pop() { this.stack.pop(); return this; }
  with(m, fn) { this.push(m); fn(this); this.pop(); return this; }

  // A point and a normal through the stack; points grow their part's box.
  P(p) {
    const q = M.point(this.m, p), b = this.parts[this.cur];
    for (let i = 0; i < 3; i++) { if (q[i] < b.min[i]) b.min[i] = q[i]; if (q[i] > b.max[i]) b.max[i] = q[i]; }
    return q;
  }
  N(n) { return v3.norm(M.dir(this.m, n)); }

  // ------------------------------------------------------------ raw

  /** A triangle with one normal per corner (local coordinates). */
  tri3(a, b, c, na, nb = na, nc = na) {
    const A = this.P(a), B = this.P(b), C = this.P(c);
    const NA = this.N(na), NB = this.N(nb), NC = this.N(nc);
    this.tri.push(...A, ...NA, this.cur, ...B, ...NB, this.cur, ...C, ...NC, this.cur);
    return this;
  }
  /** A flat quad a b c d (in order around). */
  quad(a, b, c, d, n) {
    n ??= v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a)));
    return this.tri3(a, b, c, n).tri3(a, c, d, n);
  }
  /** A glowing segment; `w` scales its brightness. */
  line(a, b, w = 1) {
    const A = this.P(a), B = this.P(b);
    this.seg.push(...A, ...B, this.cur, w);
    return this;
  }
  /** A polyline through points. */
  poly(points, { closed = false, w = 1 } = {}) {
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) this.line(points[i], points[(i + 1) % points.length], w);
    return this;
  }
  /** A spark of light; `s` is its size (1 = a small dot). */
  dot(p, s = 1) { this.pts.push(...this.P(p), this.cur, s); return this; }

  // ------------------------------------------------------------ outlines

  /** A circle in the XZ plane at height y. `dash` (0..1) leaves gaps: 0.5 = half lit. */
  circle(r, { y = 0, seg = 64, w = 1, dash = 0, dashes = 24, from = 0, to = TAU } = {}) {
    const pts = [];
    for (let i = 0; i <= seg; i++) { const a = from + (to - from) * i / seg; pts.push([r * Math.cos(a), y, r * Math.sin(a)]); }
    for (let i = 0; i < seg; i++) {
      if (dash > 0) { const f = ((i + 0.5) / seg * dashes) % 1; if (f > 1 - dash) continue; }
      this.line(pts[i], pts[i + 1], w);
    }
    return this;
  }
  /** Ticks around a circle in XZ, from r0 to r1; every `major`th tick is longer (to r2). */
  ticks(r0, r1, n, { y = 0, major = 0, r2 = r1, w = 1, from = 0, to = TAU } = {}) {
    for (let i = 0; i < n; i++) {
      const a = from + (to - from) * i / n, c = Math.cos(a), s = Math.sin(a);
      const r = major && i % major === 0 ? r2 : r1;
      this.line([r0 * c, y, r0 * s], [r * c, y, r * s], w);
    }
    return this;
  }

  // ------------------------------------------------------------ solids

  /**
   * A surface of revolution about the y axis. `profile` is [[r, y], ...] from bottom to top.
   * Rings are drawn at the profile points listed in `rings` (default: the corners, the ends),
   * `meridians` lines run along the profile. `skin` scales the film (0 = none).
   */
  lathe(profile, { seg = 48, rings = null, meridians = 8, w = 1, skin = 1, from = 0, to = TAU, ringW = w } = {}) {
    const n = profile.length, full = Math.abs(to - from - TAU) < 1e-6;
    const ang = i => from + (to - from) * i / seg;
    if (skin > 0) {
      for (let j = 0; j < n - 1; j++) {
        const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
        const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
        const nr = dy / l, ny = -dr / l;
        for (let i = 0; i < seg; i++) {
          const a = ang(i), b = ang(i + 1), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const p00 = [r0 * ca, y0, r0 * sa], p01 = [r0 * cb, y0, r0 * sb], p10 = [r1 * ca, y1, r1 * sa], p11 = [r1 * cb, y1, r1 * sb];
          const na = [nr * ca, ny, nr * sa], nb = [nr * cb, ny, nr * sb];
          if (r0 > 1e-6) this.tri3(p00, p01, p11, na, nb, nb);
          if (r1 > 1e-6) this.tri3(p00, p11, p10, na, nb, na);
        }
      }
    }
    // rings: the ends and every corner sharper than ~20 degrees
    let list = rings;
    if (!list) {
      list = [0, n - 1];
      for (let j = 1; j < n - 1; j++) {
        const a = v3.norm([profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1], 0]);
        const b = v3.norm([profile[j + 1][0] - profile[j][0], profile[j + 1][1] - profile[j][1], 0]);
        if (v3.dot(a, b) < 0.94) list.push(j);
      }
    }
    for (const j of list) {
      const [r, y] = profile[j];
      if (r > 1e-6) this.circle(r, { y, seg, w: ringW, from, to });
    }
    const mer = full ? meridians : Math.max(2, meridians);
    for (let k = 0; k < mer; k++) {
      const a = full ? from + TAU * k / mer : from + (to - from) * k / (mer - 1);
      const c = Math.cos(a), s = Math.sin(a);
      for (let j = 0; j < n - 1; j++) {
        const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
        this.line([r0 * c, y0, r0 * s], [r1 * c, y1, r1 * s], w * 0.8);
      }
    }
    return this;
  }

  /** A cylinder about y from y0 to y1, with caps. */
  cylinder(r, y0, y1, o = {}) { return this.lathe([[0, y0], [r, y0], [r, y1], [0, y1]], { rings: [1, 2], ...o }); }

  /** A sphere: `lat` rings, `lon` meridians. */
  sphere(r, { lat = 9, lon = 12, seg = 48, steps = 24, w = 1, skin = 1 } = {}) {
    const prof = [];
    for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + Math.PI * i / steps; prof.push([r * Math.cos(a), r * Math.sin(a)]); }
    this.lathe(prof, { seg, rings: [], meridians: lon, w, skin });
    for (let i = 1; i < lat; i++) {
      const a = -Math.PI / 2 + Math.PI * i / lat;
      this.circle(r * Math.cos(a), { y: r * Math.sin(a), seg, w });
    }
    return this;
  }

  /** A box centred at c with size s (x, y, z). Edges and skin. */
  box(c, s, { w = 1, skin = 1 } = {}) {
    const [x, y, z] = c, [a, b, d] = [s[0] / 2, s[1] / 2, s[2] / 2];
    const P = [[x - a, y - b, z - d], [x + a, y - b, z - d], [x + a, y + b, z - d], [x - a, y + b, z - d],
      [x - a, y - b, z + d], [x + a, y - b, z + d], [x + a, y + b, z + d], [x - a, y + b, z + d]];
    if (skin > 0) {
      this.quad(P[0], P[1], P[2], P[3], [0, 0, -1]); this.quad(P[5], P[4], P[7], P[6], [0, 0, 1]);
      this.quad(P[4], P[0], P[3], P[7], [-1, 0, 0]); this.quad(P[1], P[5], P[6], P[2], [1, 0, 0]);
      this.quad(P[3], P[2], P[6], P[7], [0, 1, 0]); this.quad(P[4], P[5], P[1], P[0], [0, -1, 0]);
    }
    [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([i, j]) => this.line(P[i], P[j], w));
    return this;
  }

  /** A torus in the XZ plane: ring radius R, tube radius r. */
  torus(R, r, { seg = 64, sides = 12, rings = 8, rails = 4, w = 1, skin = 1 } = {}) {
    const at = (i, j) => {
      const a = TAU * i / seg, b = TAU * j / sides;
      const c = [Math.cos(a), 0, Math.sin(a)];
      const n = [c[0] * Math.cos(b), Math.sin(b), c[2] * Math.cos(b)];
      return { p: [c[0] * R + n[0] * r, n[1] * r, c[2] * R + n[2] * r], n };
    };
    if (skin > 0) for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
      const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1);
      this.tri3(A.p, B.p, C.p, A.n, B.n, C.n).tri3(A.p, C.p, D.p, A.n, C.n, D.n);
    }
    for (let k = 0; k < rails; k++) { const j = Math.round(k * sides / rails); for (let i = 0; i < seg; i++) this.line(at(i, j).p, at(i + 1, j).p, w); }
    for (let k = 0; k < rings; k++) { const i = Math.round(k * seg / rings); for (let j = 0; j < sides; j++) this.line(at(i, j).p, at(i, j + 1).p, w * 0.8); }
    return this;
  }

  /**
   * A tube along a path of points: `r` (number or function of 0..1), `sides`, rails along it and
   * rings every `ringEvery` points.
   */
  tube(path, r, { sides = 8, rails = 3, ringEvery = 0, w = 1, skin = 1, closed = false } = {}) {
    const n = path.length, R = typeof r === 'function' ? r : () => r;
    const frames = [];
    let prevN = null;
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      const t = v3.norm(v3.sub(closed && i === 0 ? path[1] : b, closed && i === 0 ? path[n - 1] : a));
      let nn;
      if (!prevN) { const up = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nn = v3.norm(v3.cross(t, up)); }
      else nn = v3.norm(v3.sub(prevN, v3.mul(t, v3.dot(prevN, t))));
      const bn = v3.cross(t, nn);
      frames.push({ t, n: nn, b: bn }); prevN = nn;
    }
    const ring = i => {
      const f = frames[i], rr = R(i / (n - 1)), out = [];
      for (let j = 0; j <= sides; j++) {
        const a = TAU * j / sides, c = Math.cos(a), s = Math.sin(a);
        const d = v3.add(v3.mul(f.n, c), v3.mul(f.b, s));
        out.push({ p: v3.add(path[i], v3.mul(d, rr)), n: d });
      }
      return out;
    };
    const rings = path.map((_, i) => ring(i));
    if (skin > 0) for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
      const A = rings[i][j], B = rings[i + 1][j], C = rings[i + 1][j + 1], D = rings[i][j + 1];
      this.tri3(A.p, B.p, C.p, A.n, B.n, C.n).tri3(A.p, C.p, D.p, A.n, C.n, D.n);
    }
    for (let k = 0; k < rails; k++) {
      const j = Math.round(k * sides / rails);
      for (let i = 0; i < n - 1; i++) this.line(rings[i][j].p, rings[i + 1][j].p, w);
    }
    if (ringEvery > 0) for (let i = 0; i < n; i += ringEvery) for (let j = 0; j < sides; j++) this.line(rings[i][j].p, rings[i][j + 1].p, w * 0.7);
    return this;
  }

  /**
   * A prism from an outline in the XZ plane (points in order around the origin, the outline must
   * be star-shaped about it), from y0 to y1. `hole` cuts a round bore of that radius. Vertical
   * edges are drawn at corners sharper than `corner` (radians).
   */
  extrude(outline, y0, y1, { hole = 0, w = 1, skin = 1, corner = 0.35, caps = true } = {}) {
    const n = outline.length;
    const P = (q, y) => [q[0], y, q[1]];
    if (skin > 0) {
      for (let i = 0; i < n; i++) {
        const a = outline[i], b = outline[(i + 1) % n];
        const e = [b[0] - a[0], 0, b[1] - a[1]], nn = v3.norm([e[2], 0, -e[0]]);
        this.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), nn);
      }
      if (caps) for (const [y, ny] of [[y0, -1], [y1, 1]]) {
        for (let i = 0; i < n; i++) {
          const a = outline[i], b = outline[(i + 1) % n];
          if (hole > 0) {
            const aa = Math.atan2(a[1], a[0]), bb = Math.atan2(b[1], b[0]);
            const ha = [hole * Math.cos(aa), hole * Math.sin(aa)], hb = [hole * Math.cos(bb), hole * Math.sin(bb)];
            this.quad(P(ha, y), P(a, y), P(b, y), P(hb, y), [0, ny, 0]);
          } else this.tri3([0, y, 0], P(a, y), P(b, y), [0, ny, 0]);
        }
      }
    }
    for (const y of [y0, y1]) this.poly(outline.map(q => P(q, y)), { closed: true, w });
    for (let i = 0; i < n; i++) {
      const a = outline[(i - 1 + n) % n], b = outline[i], c = outline[(i + 1) % n];
      const d1 = v3.norm([b[0] - a[0], 0, b[1] - a[1]]), d2 = v3.norm([c[0] - b[0], 0, c[1] - b[1]]);
      if (Math.acos(clamp(v3.dot(d1, d2), -1, 1)) > corner) this.line(P(b, y0), P(b, y1), w * 0.8);
    }
    if (hole > 0) { this.circle(hole, { y: y0, seg: 32, w: w * 0.7 }); this.circle(hole, { y: y1, seg: 32, w: w * 0.7 }); }
    return this;
  }

  /**
   * A skin through sections (each a closed loop of points, all with the same count). Outlines
   * are drawn at the first and last section and every `every`th; `rails` lists point indices
   * that run along as lines (a blade's leading and trailing edge).
   */
  loft(sections, { every = 0, rails = [], w = 1, skin = 1 } = {}) {
    const n = sections.length, m = sections[0].length;
    if (skin > 0) for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
      const a = sections[i][j], b = sections[i + 1][j], c = sections[i + 1][(j + 1) % m], d = sections[i][(j + 1) % m];
      const nn = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a)));
      this.quad(a, b, c, d, nn);
    }
    for (let i = 0; i < n; i++) if (i === 0 || i === n - 1 || (every && i % every === 0)) this.poly(sections[i], { closed: true, w: w * (i === 0 || i === n - 1 ? 1 : 0.6) });
    for (const j of rails) for (let i = 0; i < n - 1; i++) this.line(sections[i][j], sections[i + 1][j], w);
    return this;
  }

  /** A flat grid in the XZ plane (lines only), size sx × sz, n cells along x and m along z. */
  grid(sx, sz, n, m, { y = 0, w = 0.5 } = {}) {
    for (let i = 0; i <= n; i++) { const x = -sx / 2 + sx * i / n; this.line([x, y, -sz / 2], [x, y, sz / 2], w); }
    for (let j = 0; j <= m; j++) { const z = -sz / 2 + sz * j / m; this.line([-sx / 2, y, z], [sx / 2, y, z], w); }
    return this;
  }

  /** The finished arrays and the part table. */
  done() {
    for (const p of this.parts) if (p.min[0] === INF) { p.min = [0, 0, 0]; p.max = [0, 0, 0]; }
    return {
      tri: new Float32Array(this.tri), seg: new Float32Array(this.seg), pts: new Float32Array(this.pts),
      parts: this.parts, index: this.index, anchors: this.anchors,
    };
  }
}

/** A gear outline (XZ): `teeth` teeth between radius r0 (root) and r1 (tip). */
export function gearOutline(r0, r1, teeth, { tip = 0.36, flank = 0.14 } = {}) {
  const out = [];
  for (let i = 0; i < teeth; i++) {
    const a = TAU * i / teeth, s = TAU / teeth;
    const k = [[0, r0], [flank, r1], [flank + tip, r1], [2 * flank + tip, r0]];
    for (const [f, r] of k) out.push([r * Math.cos(a + f * s), r * Math.sin(a + f * s)]);
    out.push([r0 * Math.cos(a + 0.75 * s), r0 * Math.sin(a + 0.75 * s)]);
  }
  return out;
}

/** A regular polygon (XZ) with `n` corners at radius r, the first at angle a0. */
export const ngon = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(a0 + TAU * i / n), r * Math.sin(a0 + TAU * i / n)]);

/** A rounded rectangle outline (XZ), w × d, corner radius rr. */
export function roundRect(w, d, rr, k = 4) {
  const out = [], hw = w / 2 - rr, hd = d / 2 - rr;
  for (const [cx, cz, a0] of [[hw, hd, 0], [-hw, hd, Math.PI / 2], [-hw, -hd, Math.PI], [hw, -hd, 1.5 * Math.PI]]) {
    for (let i = 0; i <= k; i++) { const a = a0 + (Math.PI / 2) * i / k; out.push([cx + rr * Math.cos(a), cz + rr * Math.sin(a)]); }
  }
  return out;
}
