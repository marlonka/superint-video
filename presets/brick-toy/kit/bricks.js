// The bricks: their shapes (brick, plate, tile, slope, round brick, wheel and the baseplate), the way a
// model is written down brick by brick (Build), and the world that drops a build onto its baseplate in
// daylight (makeBricks). Units: one stud is 1; a brick is 1.2 tall, a plate 0.4. A brick's footprint is
// given by its corner (x, z) in studs and its level y in plates (a brick is 3 plates).
import { Engine, STRIDE } from './engine.js';
import { M, v3, lin, clamp, hash2 } from './m.js';

export const PLATE = .4, BRICK = 1.2;
const GAP = .012, CH = .028, STUD_R = .3, STUD_H = .17;

// The toy colours (sRGB). Blocks and models take these names or any #hex.
export const PAL = {
  red: '#d6322a', orange: '#f08a1c', yellow: '#f7c41e', lime: '#a3cf3b', green: '#2f9b47', dkgreen: '#1e6a3b',
  teal: '#14a199', azure: '#43b4ea', blue: '#1e63c8', navy: '#1d2d5c', purple: '#7b51b6', pink: '#ef7db1',
  white: '#f3f1ea', ltgrey: '#b8bcc1', dkgrey: '#5b6067', black: '#26282d', tan: '#dcc38f', brown: '#7b4b2a',
  glass: '#a8dcf2',
};
export const col = c => lin(PAL[c] || c);

// ---------------------------------------------------------------- geometry
// Vertices in the engine's layout; every triangle is turned to face its intended normal, so culling and
// the lighting always agree.
class Mesh {
  constructor(mat) { this.data = []; this.idx = []; this.mat = mat; }
  v(p, n, c, ao = 1) {
    const m = this.mat;
    this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], ao, m.r, 0, m.e || 0, m.f || 0, 0, 0, 0, -1, -1, m.mode || 0, 0, 0);
    return this.data.length / STRIDE - 1;
  }
  tri(a, b, c, n) {
    const P = i => [this.data[i * STRIDE], this.data[i * STRIDE + 1], this.data[i * STRIDE + 2]];
    const g = v3.cross(v3.sub(P(b), P(a)), v3.sub(P(c), P(a)));
    if (v3.dot(g, n) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  // A flat polygon (convex, points in order) with one normal; ao per point from aoAt(p).
  poly(pts, n, c, aoAt) {
    const ids = pts.map(p => this.v(p, n, c, aoAt ? aoAt(p) : 1));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1], n);
  }
}

// A box with chamfered edges: the chamfers catch thin lines of light, which is what makes it plastic.
function cbox(g, [x0, y0, z0], [x1, y1, z1], c, aoB = .62, ch = CH) {
  const lo = [x0, y0, z0], hi = [x1, y1, z1];
  const aoAt = p => aoB + (1 - aoB) * clamp((p[1] - y0) / Math.min(.5, (y1 - y0) * .8));
  const pt = (a, sa, b, sb, k, kv) => { const p = [0, 0, 0]; p[a] = sa > 0 ? hi[a] : lo[a]; p[b] = sb > 0 ? hi[b] - ch : lo[b] + ch; p[k] = kv; return p; };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, k = (a + 2) % 3, n = [0, 0, 0]; n[a] = s;
    const P = (bs, ks) => { const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[b] = bs > 0 ? hi[b] - ch : lo[b] + ch; p[k] = ks > 0 ? hi[k] - ch : lo[k] + ch; return p; };
    g.poly([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], n, c, aoAt);
  }
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const k = 3 - a - b, n = [0, 0, 0]; n[a] = sa * .7071; n[b] = sb * .7071;
    const k0 = lo[k] + ch, k1 = hi[k] - ch;
    g.poly([pt(a, sa, b, sb, k, k0), pt(b, sb, a, sa, k, k0), pt(b, sb, a, sa, k, k1), pt(a, sa, b, sb, k, k1)], n, c, aoAt);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const X = sx > 0 ? x1 : x0, Y = sy > 0 ? y1 : y0, Z = sz > 0 ? z1 : z0;
    const n = v3.norm([sx, sy, sz]);
    g.poly([[X, Y - sy * ch, Z - sz * ch], [X - sx * ch, Y, Z - sz * ch], [X - sx * ch, Y - sy * ch, Z]], n, c, aoAt);
  }
}

// A stud: a short cylinder with a rounded top edge, smooth all round.
function stud(g, [cx, cy, cz], c, seg = 14, r = STUD_R, h = STUD_H) {
  const e = .035, ring = (rr, y, nf, ao) => {
    const ids = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); ids.push(g.v([cx + ca * rr, y, cz + sa * rr], nf(ca, sa), c, ao)); }
    return ids;
  };
  const band = (A, B, nf) => { for (let i = 0; i < seg; i++) { const n = nf(Math.cos((i + .5) / seg * Math.PI * 2), Math.sin((i + .5) / seg * Math.PI * 2)); g.tri(A[i], B[i], B[i + 1], n); g.tri(A[i], B[i + 1], A[i + 1], n); } };
  const side = (ca, sa) => [ca, 0, sa], bev = (ca, sa) => v3.norm([ca, 1, sa]), up = () => [0, 1, 0];
  const s0 = ring(r, cy, side, .7), s1 = ring(r, cy + h - e, side, 1);
  band(s0, s1, side);
  const b0 = ring(r, cy + h - e, bev, 1), b1 = ring(r - e, cy + h, bev, 1);
  band(b0, b1, bev);
  const t0 = ring(r - e, cy + h, up, 1), mid = g.v([cx, cy + h, cz], [0, 1, 0], c, 1);
  for (let i = 0; i < seg; i++) g.tri(mid, t0[i], t0[i + 1], [0, 1, 0]);
}

// A cylinder around the y axis (round bricks), smooth sides and a chamfered top.
function cyl(g, [cx, cy, cz], r, h, c, seg = 20) {
  const e = .03, ring = (rr, y, nf, ao) => { const ids = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); ids.push(g.v([cx + ca * rr, y, cz + sa * rr], nf(ca, sa), c, ao)); } return ids; };
  const band = (A, B, nf) => { for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * Math.PI * 2, n = nf(Math.cos(a), Math.sin(a)); g.tri(A[i], B[i], B[i + 1], n); g.tri(A[i], B[i + 1], A[i + 1], n); } };
  const side = (ca, sa) => [ca, 0, sa], bev = (ca, sa) => v3.norm([ca, 1, sa]);
  band(ring(r, cy, side, .62), ring(r, cy + h - e, side, 1), side);
  band(ring(r, cy + h - e, bev, 1), ring(r - e, cy + h, bev, 1), bev);
  const t0 = ring(r - e, cy + h, () => [0, 1, 0], 1), mid = g.v([cx, cy + h, cz], [0, 1, 0], c, 1);
  for (let i = 0; i < seg; i++) g.tri(mid, t0[i], t0[i + 1], [0, 1, 0]);
}

const WHITE = [1, 1, 1];
const PLASTIC = { r: .2, f: 2, mode: 4 }; // tinted per instance, dropped in (FALL)

// The shape of one kind of piece, in local space with the origin at the centre of its footprint, floor
// level. kind: brick, plate, tile (a plate without studs), slope (face 0..3: which side runs down: +z, +x,
// -z, -x), round (1×1 round brick), wheel.
export function shapeGeo(kind, w, d, face = 0) {
  const g = new Mesh(PLASTIC);
  if (kind === 'wheel') {
    // a tyre and a hub, along x
    const seg = 22, R = .44, hw = .22, c = lin('#26282d'), hub = lin('#c9ccd1');
    const ring = (x, rr, nf, cc, ao = 1) => { const ids = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; ids.push(g.v([x, R + Math.cos(a) * rr, Math.sin(a) * rr], nf(a), cc, ao)); } return ids; };
    const band = (A, B, nf) => { for (let i = 0; i < seg; i++) { const n = nf((i + .5) / seg * Math.PI * 2); g.tri(A[i], B[i], B[i + 1], n); g.tri(A[i], B[i + 1], A[i + 1], n); } };
    const rad = a => [0, Math.cos(a), Math.sin(a)];
    band(ring(-hw, R, rad, c), ring(hw, R, rad, c), rad);
    for (const s of [-1, 1]) {
      const n = () => [s, 0, 0];
      const o = ring(s * hw, R, n, c), i2 = ring(s * hw, R * .58, n, hub), mid = g.v([s * (hw + .02), R, 0], [s, 0, 0], hub);
      band(o, i2, n);
      for (let i = 0; i < seg; i++) g.tri(mid, i2[i], i2[i + 1], [s, 0, 0]);
    }
    return g;
  }
  const h = kind === 'brick' || kind === 'round' || kind === 'slope' ? BRICK : PLATE;
  const W = w / 2 - GAP, D = d / 2 - GAP;
  if (kind === 'round') {
    cyl(g, [0, 0, 0], .47, h, WHITE);
    stud(g, [0, h, 0], WHITE);
    return g;
  }
  if (kind === 'slope') {
    // the back row keeps its studs; the rest runs down to a low lip at the front
    const lip = .22, back = -D, front = D, ridge = -D + 1;
    const prof = [[back, 0], [front, 0], [front, lip], [ridge, h], [back, h]];
    const rot = p => { const a = face * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
    const P3 = (x, [z, y]) => rot([x, y, z]);
    const aoAt = p => .62 + .38 * clamp(p[1] / .5);
    for (let i = 0; i < prof.length; i++) {
      const a = prof[i], b = prof[(i + 1) % prof.length];
      const dz = b[0] - a[0], dy = b[1] - a[1], n = rot(v3.norm([0, dz, -dy]));
      const q = [P3(-W, a), P3(W, a), P3(W, b), P3(-W, b)];
      // a profile edge's outward normal: (dy, -dz) rotated; fix its sign against the centre
      const cen = rot([0, h * .4, 0]), mid = v3.mul(v3.add(q[0], q[2]), .5);
      const nn = v3.dot(n, v3.sub(mid, cen)) < 0 ? v3.mul(n, -1) : n;
      g.poly(q, nn, WHITE, aoAt);
    }
    for (const s of [-1, 1]) g.poly(prof.map(pp => P3(s * W, pp)), rot([s, 0, 0]), WHITE, aoAt);
    for (let i = 0; i < w; i++) stud(g, rot([-w / 2 + .5 + i, h, back + .5 - GAP]), WHITE);
    return g;
  }
  cbox(g, [-W, 0, -D], [W, h, D], WHITE, kind === 'plate' || kind === 'tile' ? .75 : .62, kind === 'brick' ? CH : CH * .8);
  if (kind !== 'tile') for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) stud(g, [-w / 2 + .5 + i, h, -d / 2 + .5 + j], WHITE);
  return g;
}

// The baseplate (one mesh, studs all over) and the table it lies on.
function baseplate(nx, nz, c) {
  const g = new Mesh({ r: .3, f: 0, mode: 0 }), cc = lin(PAL[c] || c), th = .14;
  cbox(g, [-nx / 2, -th, -nz / 2], [nx / 2, 0, nz / 2], cc, .9, .05);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) stud(g, [-nx / 2 + .5 + i, 0, -nz / 2 + .5 + j], cc, 10);
  return g;
}
// The table: rings that fade from its colour near the build to the colour of the horizon far away, so
// the world stands in a seamless sweep of light, like a toy shot in a studio.
function table(c, far, y) {
  const g = new Mesh({ r: .55, f: 0, mode: 0 }), c0 = lin(c), c1 = lin(far), seg = 48;
  const R = [0, 6, 12, 18, 26, 36, 50, 70, 100, 150, 240, 400];
  const rings = R.map(r => {
    const k = clamp((r - 14) / 70), cc = v3.mix(c0, c1, k * k * (3 - 2 * k));
    const ids = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; ids.push(g.v([Math.cos(a) * r, y, Math.sin(a) * r], [0, 1, 0], cc)); }
    return ids;
  });
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) {
    g.tri(rings[k][i], rings[k + 1][i], rings[k + 1][i + 1], [0, 1, 0]); g.tri(rings[k][i], rings[k + 1][i + 1], rings[k][i + 1], [0, 1, 0]);
  }
  return g;
}

// ---------------------------------------------------------------- builds
// A model written down brick by brick. Every piece has a time t (clip seconds) at which it drops onto its
// studs; pieces with t < 0 are there from the start. o.group names a set of pieces that move together
// (set the group's matrix in frame()).
export class Build {
  constructor() { this.list = []; this.t = -1; this.gap = .08; this.ox = 0; this.oy = 0; this.oz = 0; }
  // Following pieces start at t and come every gap seconds (gap 0: all at once).
  at(t, gap = this.gap) { this.t = t; this.gap = gap; return this; }
  // Shift following pieces by (x, y, z) studs/plates: models are written at their own origin.
  origin(x, y, z) { this.ox = x; this.oy = y; this.oz = z; return this; }
  add(kind, x, y, z, w, d, color, o = {}) {
    const t = o.t ?? this.t;
    this.list.push({ kind, x: x + this.ox, y: y + this.oy, z: z + this.oz, w, d, face: o.face || 0, color, t, group: o.group || null });
    if (o.t === undefined && this.t >= 0) this.t += this.gap;
    return this;
  }
  brick(x, y, z, w, d, c, o) { return this.add('brick', x, y, z, w, d, c, o); }
  plate(x, y, z, w, d, c, o) { return this.add('plate', x, y, z, w, d, c, o); }
  tile(x, y, z, w, d, c, o) { return this.add('tile', x, y, z, w, d, c, o); }
  slope(x, y, z, w, d, c, face, o) { return this.add('slope', x, y, z, w, d, c, { ...o, face }); }
  round(x, y, z, c, o) { return this.add('round', x, y, z, 1, 1, c, o); }
  wheel(x, y, z, o) { return this.add('wheel', x, y, z, 1, 1, '#ffffff', o); }
  // the last time a piece lands
  get end() { return Math.max(0, ...this.list.map(b => b.t)) + .55; }
}

// Where a piece's local origin is in the world.
export const pieceAt = b => {
  const rotated = b.kind === 'slope' && b.face % 2 === 1;
  const w = rotated ? b.d : b.w, d = rotated ? b.w : b.d;
  return [b.x + w / 2, b.y * PLATE, b.z + d / 2];
};

// ---------------------------------------------------------------- the world
// One baseplate on a table under a daylight sky, and a build dropped onto it.
// o: {plate: [nx, nz, colour] or null, table: colour, build: Build, rise}
export function makeBricks(canvas, w, h, o = {}) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048, soft: o.soft ?? 2.4 });
  E.rise = o.rise ?? 4;
  const env = E.env;
  const tableC = o.table || '#d3dfe9', horizon = o.horizon || '#e9f2f8';
  Object.assign(env, {
    zen: lin('#7db1e3'), hor: lin(horizon), low: lin(horizon), sunGlow: [.25, .2, .14], sunDisk: [0, 0, 0], sunSize: .03,
    ambUp: v3.mul(lin('#adcff3'), .57), ambDn: v3.mul(lin('#ffdbc7'), .35), fill: v3.mul(lin('#fff1dc'), .1),
    fogDen: o.fog ?? .0035, fogH: .05, fogTop: 0, ground: lin(tableC), groundY: -.14, gloss: 1,
  });
  E.grade = { exp: o.exposure ?? .78, bloom: .025, thresh: 1.4, knee: .5, sat: 1.04, contrast: 1.035, vig: .28, fade: 1, lift: [0, 0, 0], gain: [1, 1, 1] };
  const tableMesh = E.mesh(table(tableC, horizon, o.plate === null ? 0 : -.14));
  if (o.plate !== null) {
    const [nx, nz, c] = o.plate || [24, 24, 'green'];
    E.mesh(baseplate(nx, nz, c));
  }
  // one instanced group per kind of piece in the build
  const groups = new Map();
  const B = o.build || new Build();
  for (const b of B.list) {
    const key = `${b.kind}${b.w}x${b.d}f${b.face}`;
    if (!groups.has(key)) groups.set(key, { geo: shapeGeo(b.kind, b.w, b.d, b.face), list: [] });
    groups.get(key).list.push(b);
  }
  for (const gr of groups.values()) {
    gr.inst = E.instances(gr.geo, gr.list.length);
    gr.items = gr.list.map(b => {
      const c = lin(PAL[b.color] || b.color), k = 1 + (hash2(b.x * 7 + b.z, b.y * 3 + b.w) - .5) * .03;
      return { b, at: pieceAt(b), tint: [c[0] * k, c[1] * k, c[2] * k, 1], t0: b.t };
    });
  }
  return {
    E, B, table: tableMesh,
    // cam from orbit() or fit(); sun: degrees from the camera (0 behind it, -90 from its left), elevation
    // in degrees; groups: {name: matrix} moves named groups (about the world origin).
    frame(t, { cam, sun = -50, sunEl = 52, light = 1, groups: gm = {}, hide = null } = {}) {
      Object.assign(E.camera, cam);
      const d = v3.sub(cam.eye, cam.at), az = Math.atan2(d[0], d[2]) + sun * Math.PI / 180, el = sunEl * Math.PI / 180;
      E.sun.dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      E.sun.color = v3.mul(lin('#fff1d9'), 2.05 * light);
      E.sun.center = o.center || [0, 2, 0]; E.sun.radius = o.radius || 18;
      // the soft window the plastic mirrors: behind the build as the camera sees it, a little raised
      const wa = Math.atan2(d[0], d[2]) + Math.PI, we = Math.atan2(d[1], Math.hypot(d[0], d[2])) * .9;
      env.win = [Math.sin(wa) * Math.cos(we), Math.sin(we), Math.cos(wa) * Math.cos(we), (o.window ?? 5.2) * light];
      for (const gr of groups.values()) {
        gr.inst.set(gr.items.filter(it => !hide || !hide(it.b)).map(it => {
          let m = M.trs(it.at, [0, 0, 0], [1, 1, 1]);
          if (it.b.group && gm[it.b.group]) m = M.mul(gm[it.b.group], m);
          return { m, tint: it.tint, t0: it.t0 };
        }));
      }
      E.render(t);
    },
  };
}

// The camera on an orbit: target, distance, elevation and azimuth (radians), vertical fov.
export function orbit(target, dist, el, az, fov = .5, shift = null) {
  const eye = [target[0] + Math.cos(el) * Math.sin(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.cos(az) * dist];
  return { eye, at: target, fov, shift, near: Math.max(.2, dist * .02), far: 900 };
}

// Pull a camera in or out along its view, then shift its lens, so that the points land in the frame
// rectangle [x0, y0, x1, y1] (fractions of the frame, y down). A pure function of its inputs.
export function fit(E, cam, pts, [x0, y0, x1, y1]) {
  const box = c => {
    Object.assign(E.camera, c);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / E.w); b[1] = Math.min(b[1], y / E.h); b[2] = Math.max(b[2], x / E.w); b[3] = Math.max(b[3], y / E.h); }
    return b;
  };
  let c = { ...cam, shift: [0, 0] };
  for (let i = 0; i < 2; i++) {
    const b = box(c), f = Math.max((b[2] - b[0]) / (x1 - x0), (b[3] - b[1]) / (y1 - y0));
    c = { ...c, eye: v3.add(c.at, v3.mul(v3.sub(c.eye, c.at), f)) };
  }
  const b = box(c);
  c.shift = [(x0 + x1) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (y0 + y1) / 2];
  Object.assign(E.camera, c);
  return c;
}

// The corners of a build's bounding box (for fit), in world units.
export function bounds(list) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of list) {
    const [x, y, z] = pieceAt(b), rotated = b.kind === 'slope' && b.face % 2 === 1;
    const w = (rotated ? b.d : b.w) / 2, d = (rotated ? b.w : b.d) / 2, h = b.kind === 'plate' || b.kind === 'tile' ? PLATE : BRICK;
    lo[0] = Math.min(lo[0], x - w); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z - d);
    hi[0] = Math.max(hi[0], x + w); hi[1] = Math.max(hi[1], y + h + STUD_H); hi[2] = Math.max(hi[2], z + d);
  }
  const P = [];
  for (const X of [lo[0], hi[0]]) for (const Y of [lo[1], hi[1]]) for (const Z of [lo[2], hi[2]]) P.push([X, Y, Z]);
  return P;
}
