/**
 * instruction-manual things: products of our own design, made of the parts in parts.js and put
 * together the way a manual tells it, step by step. A thing lists its parts with where each sits
 * when built (m0), the step that brings it, where it comes from (an offset it travels back along,
 * the way the step's arrow points) and how it turns on the way (a screw, a cam lock). place()
 * poses every part for a moment in the assembly, so a block only says which step it is in and
 * how far that step has come.
 *
 *   const T = shelfUnit();
 *   const parts = place(T, step, k, { accent }); // k: 0 (parts waiting) … 1 (in place)
 *
 * Units are millimetres; y is up; the product stands on y = 0, its front towards +z.
 */
import * as P from './parts.js';
import { Solid, rrect } from './solid.js';
import { M, v3, clamp } from './m.js';
import { mixHex } from './draft.js';

const X = Math.PI / 2;
/** A matrix that turns a part built along y so it runs along `dir`, centred on `at` (or starting there). */
const along = (dir, p, off = 0) => M.mul(M.T(p[0], p[1], p[2]), M.mul(M.axis(dir), M.T(0, off, 0)));

/**
 * A low shelf unit: two sides, a bottom on a plinth, a top, a loose shelf on four pins, a
 * hardboard back. Joined by wooden dowels and cam locks on their bolts, as flat-pack furniture is.
 * Six steps: dowels and bolts into the left side; the bottom; the top; the right side, its cam
 * locks turned; the shelf on its pins; the back, nailed on.
 */
export function shelfUnit({ w = 760, h = 980, d = 300, t = 18 } = {}) {
  const parts = [], yb = 60 + t / 2, yt = h - t / 2, ys = Math.round(h * 0.52), xi = w / 2 - t, zd = d / 2 - 34;
  const joints = [yb, yt];
  // the sides: dowel and bolt holes at both joints, two rows of shelf pin holes
  const sideHoles = sgn => {
    const f = sgn > 0 ? '+x' : '-x', H = [];
    for (const y of joints) { H.push({ face: f, u: zd, v: y - h / 2, r: 4 }, { face: f, u: -zd, v: y - h / 2, r: 4 }, { face: f, u: 0, v: y - h / 2, r: 2.6 }); }
    for (let i = -3; i <= 3; i++) for (const z of [d / 2 - 40, -d / 2 + 40]) H.push({ face: f, u: z, v: ys - t / 2 - 5 + i * 32 - h / 2, r: 2.6 });
    return H;
  };
  const boardHoles = (camFace) => [
    { face: '+x', u: zd, v: 0, r: 4 }, { face: '+x', u: -zd, v: 0, r: 4 }, { face: '-x', u: zd, v: 0, r: 4 }, { face: '-x', u: -zd, v: 0, r: 4 },
    { face: camFace, u: xi - 22, v: 0, r: 7.5 }, { face: camFace, u: -(xi - 22), v: 0, r: 7.5 },
  ];
  const add = (name, mesh, m0, step, from, o = {}) => parts.push({ name, mesh, m0, step, from, ...o });
  add('left', P.board(t, h, d, { holes: sideHoles(1) }), M.T(-w / 2 + t / 2, h / 2, 0), -1, [0, 0, 0]);
  // 1: dowels and bolts into the left side
  for (const y of joints) {
    for (const z of [zd, -zd]) add('dowel', P.dowel(30, 4), along([1, 0, 0], [-xi, y, z], -15), 0, [150, 0, 0], { fill: 'wood', weight: 0.7 });
    add('bolt', P.camBolt(), along([1, 0, 0], [-xi, y, 0], -11), 0, [150, 0, 0], { fill: 'metal', weight: 0.7, spin: { axis: [1, 0, 0], turns: 3 } });
  }
  // 2: the bottom on its plinth, its dowels for the right side already in
  add('bottom', P.board(w - 2 * t, t, d, { holes: boardHoles('+y') }), M.T(0, yb, 0), 1, [380, 0, 0]);
  add('plinth', P.board(w - 2 * t, 60, t), M.T(0, 30, d / 2 - 20 - t / 2), 1, [380, 0, 0]);
  for (const z of [zd, -zd]) add('dowel', P.dowel(30, 4), along([1, 0, 0], [xi, yb, z], -15), 1, [380, 0, 0], { fill: 'wood', weight: 0.7 });
  // 3: the top
  add('top', P.board(w - 2 * t, t, d, { holes: boardHoles('-y') }), M.T(0, yt, 0), 2, [380, 0, 0]);
  for (const z of [zd, -zd]) add('dowel', P.dowel(30, 4), along([1, 0, 0], [xi, yt, z], -15), 2, [380, 0, 0], { fill: 'wood', weight: 0.7 });
  // 4: the right side, with its bolts; then the four cam locks go in and turn
  add('right', P.board(t, h, d, { holes: sideHoles(-1) }), M.T(w / 2 - t / 2, h / 2, 0), 3, [320, 0, 0]);
  for (const y of joints) add('bolt', P.camBolt(), along([-1, 0, 0], [xi, y, 0], -11), 3, [320, 0, 0], { fill: 'metal', weight: 0.7 });
  for (const sx of [-1, 1]) {
    add('cam', P.camLock(7.5, 12), M.mul(M.T(sx * (xi - 22), yb + t / 2 - 10.8, 0), M.RY(sx > 0 ? 0 : Math.PI)), 3, [0, 90, 0], { fill: 'metal', weight: 0.7, spin: { axis: [0, 1, 0], turns: -0.25, late: true } });
    add('cam', P.camLock(7.5, 12), M.of(M.T(sx * (xi - 22), yt - t / 2 + 10.8, 0), M.RX(Math.PI)), 3, [0, -90, 0], { fill: 'metal', weight: 0.7, hidden: true });
  }
  // 5: shelf pins, then the shelf slides in on them
  for (const sx of [-1, 1]) for (const z of [d / 2 - 40, -d / 2 + 40]) add('pin', P.shelfPin(), along([-sx, 0, 0], [sx * xi, ys - t / 2 - 5, z], -8), 4, [-sx * 70, 0, 0], { fill: 'metal', weight: 0.6 });
  add('shelf', P.board(w - 2 * t - 2, t, d - 24), M.T(0, ys, 12 - 0), 4, [0, 0, 420], { delay: 0.35 });
  // 6: the back, then its nails
  add('back', P.hardboard(w - 4, h - 4, 3), M.T(0, h / 2, -d / 2 - 1.5), 5, [0, 0, -360]);
  const nails = [];
  for (const y of [40, h / 2, h - 40]) for (const x of [-w / 2 + 9, w / 2 - 9]) nails.push([x, y]);
  for (const x of [-w / 4, 0, w / 4]) nails.push([x, yb], [x, yt]);
  for (const [x, y] of nails) add('nail', P.nail(20, 1.1), along([0, 0, -1], [x, y, -d / 2 + 17]), 5, [0, 0, -90], { fill: 'metal', weight: 0.55, delay: 0.5 });
  return {
    kind: 'shelf', parts, steps: 6, size: { w, h, d, t },
    // where the eye goes in each step (world points): a magnifier or a fitter's hands land here
    focus: [[-xi + 4, yb, zd], [xi - 60, yb, d / 2], [xi - 60, yt, d / 2], [-(xi - 22), yb + t / 2, 0], [xi - 4, ys - t / 2 - 5, d / 2 - 40], [0, h / 2, -d / 2]],
    // the details a magnifier shows: the world point, how much closer, what turns there
    details: [
      { step: 0, focus: [-xi + 34, yb, zd], zoom: 10 },
      { step: 3, focus: [-(xi - 22), yb + t / 2 + 1, 0], zoom: 6.5, turn: { axis: [0, 1, 0], r: 15, from: -2.2, by: -Math.PI * 0.55 }, click: true },
      { step: 4, focus: [-xi + 30, ys - t / 2 - 6, d / 2 - 40], zoom: 8, raise: -0.72 },
      { step: 5, focus: [-w / 2 + 9, h - 60, -d / 2 - 38], zoom: 3.2, from: [-1, 0.16, 0.1], tool: 'hammer' },
    ],
    names: ['Dübel', 'Boden', 'Deckel', 'Seite', 'Einlegeboden', 'Rückwand'],
    counts: [[['dowel', 4], ['bolt', 2]], [['dowel', 2]], [['dowel', 2]], [['bolt', 2], ['cam', 4]], [['pin', 4]], [['nail', 12]]],
    box: [-w / 2, 0, -d / 2 - 4, w / 2, h, d / 2],
  };
}

/** The three values (top, front, side) of a part's fill when done, and when new in this step. */
export function valuesOf(kind, accent, ink = '#1d1d1f') {
  const base = P.FILL[kind] || P.FILL.part;
  if (kind === 'new') { const t = mixHex(accent, '#ffffff', 0.72); return [t, mixHex(t, accent, 0.24), mixHex(t, accent, 0.46)]; }
  if (kind === 'newMetal') { const t = mixHex(accent, '#ffffff', 0.6); return [t, mixHex(t, accent, 0.24), mixHex(t, accent, 0.46)]; }
  return [base, mixHex(base, ink, 0.065), mixHex(base, ink, 0.15)];
}
const blend = (A, B, k) => A.map((a, i) => mixHex(a, B[i], k));

/**
 * The parts of a thing at a moment of its assembly: steps before `step` are in place, the parts of
 * `step` are on their way (k 0 → 1: from their start to their place, along their offset, turning as
 * they go; `hot` 1 → 0: from the accent tint back to white once in place), later steps are not
 * there yet. Returns render parts with their name and step.
 */
export function place(T, step, k, { accent = '#2563d9', hot = 1, alpha = 1, only = null } = {}) {
  const out = [];
  for (const p of T.parts) {
    if (p.step > step || p.hidden) continue;
    if (only && !only(p)) continue;
    let m = p.m0, values = valuesOf(p.fill || 'part', accent);
    if (p.step === step) {
      const d0 = p.delay || 0, kk = clamp((k - d0) / (1 - d0));
      const e = 1 - (1 - kk) ** 3, off = v3.mul(p.from, 1 - e);
      let R = M.id();
      if (p.spin) {
        const late = p.spin.late ? clamp((kk - 0.75) / 0.25) : e;
        const ang = (p.spin.late ? late : 1 - e) * p.spin.turns * Math.PI * 2;
        const pos = [p.m0[12], p.m0[13], p.m0[14]];
        R = M.of(M.T(pos[0], pos[1], pos[2]), rotAbout(p.spin.axis, ang), M.T(-pos[0], -pos[1], -pos[2]));
      }
      m = M.of(M.T(off[0], off[1], off[2]), R, p.m0);
      if (kk <= 0) continue;
      if (hot > 0) values = blend(values, valuesOf(p.fill === 'metal' ? 'newMetal' : 'new', accent), clamp(hot));
    }
    out.push({ name: p.name, step: p.step, mesh: p.mesh, m, fill: [values[0], P.FILL.hole], values, weight: p.weight ?? 1, alpha });
  }
  return out;
}

/** A rotation by angle a about a world axis (through the origin). */
export function rotAbout(axis, a) {
  const [x, y, z] = v3.norm(axis), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1];
}

/** A point cloud round a thing and the room its parts travel through, to fit the camera to. */
export function cloudOfThing(T, steps = null, pad = 0) {
  const [x0, y0, z0, x1, y1, z1] = T.box, pts = [];
  for (const x of [x0 - pad, x1 + pad]) for (const y of [y0, y1 + pad]) for (const z of [z0 - pad, z1 + pad]) pts.push([x, y, z]);
  if (steps) for (const p of T.parts) if (steps.includes(p.step) && !p.hidden) pts.push(v3.add([p.m0[12], p.m0[13], p.m0[14]], p.from));
  return pts;
}

export { X };

const matMemo = new Map();
/** The soft mat a manual lays out under the work, w × d (mm), lying on the floor. */
export function floorMat(w = 2300, d = 1200, r = 130) {
  const key = `${w} ${d} ${r}`;
  if (!matMemo.has(key)) {
    const s = new Solid();
    s.with(M.RX(-Math.PI / 2), () => s.extrude(rrect(w, d, r, 6), { z0: -5, z1: 0 }));
    matMemo.set(key, s.build());
  }
  return matMemo.get(key);
}

const roomMemo = new Map();
/**
 * A room corner cut open as a manual draws it: the floor slab, the back wall and the left wall
 * with their cut tops, a window in the left wall. Floor w × d (mm), walls `wallH` tall. Returns
 * { floor, walls, frame } meshes (walls: material 0; the window frame its own mesh).
 */
export function roomCorner({ w = 3400, d = 2600, wallH = 2400, wt = 120 } = {}) {
  const key = `${w} ${d} ${wallH} ${wt}`;
  if (roomMemo.has(key)) return roomMemo.get(key);
  const floor = new Solid();
  floor.with(M.T(0, -25, 0), () => floor.box(w + wt, 50, d + wt));
  const walls = new Solid(), x0 = -w / 2 - wt / 2, z0 = -d / 2 - wt / 2;
  walls.with(M.T(wt / 2 / 2, wallH / 2, z0), () => walls.box(w + wt / 2, wallH, wt));
  // the left wall round a window opening (sill at 850, head at 2050, 1100 wide, centred at z = wz)
  const wz = -d * 0.08, ww = 1100, sill = 850, headY = 2050, zA = -d / 2, zB = d / 2;
  const seg = (za, zb, ya, yb) => walls.with(M.T(x0, (ya + yb) / 2, (za + zb) / 2), () => walls.box(wt, yb - ya, zb - za));
  seg(zA, wz - ww / 2, 0, wallH); seg(wz + ww / 2, zB, 0, wallH);
  seg(wz - ww / 2, wz + ww / 2, 0, sill); seg(wz - ww / 2, wz + ww / 2, headY, wallH);
  // the window: a frame, a middle bar, a sill board
  const frame = new Solid(), fx = x0 + 10, ft = 50;
  const bar = (za, zb, ya, yb) => frame.with(M.T(fx, (ya + yb) / 2, (za + zb) / 2), () => frame.box(60, yb - ya, zb - za));
  bar(wz - ww / 2, wz - ww / 2 + ft, sill, headY); bar(wz + ww / 2 - ft, wz + ww / 2, sill, headY);
  bar(wz - ww / 2, wz + ww / 2, sill, sill + ft); bar(wz - ww / 2, wz + ww / 2, headY - ft, headY);
  bar(wz - 18, wz + 18, sill + ft, headY - ft);
  frame.with(M.T(x0 + wt / 2 + 40, sill - 12, wz), () => frame.box(110, 24, ww + 120));
  const out = { floor: floor.build(), walls: walls.build(), frame: frame.build(), w, d, wallH, wt, window: { z: wz, w: ww, sill, head: headY, x: x0 } };
  roomMemo.set(key, out);
  return out;
}

const bookMemo = new Map();
/**
 * A row of books standing on a board, `len` mm long, made once per seed: one mesh with each book
 * a box of its own height and thickness, a few of them leaning at the end. Materials 0–2 give
 * three book colours.
 */
export function bookRow(len = 600, seed = 1, depth = 200) {
  const key = `${len} ${seed} ${depth}`;
  if (bookMemo.has(key)) return bookMemo.get(key);
  const s = new Solid();
  let a = seed * 2654435761 >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let x = -len / 2;
  while (x < len / 2 - 40) {
    const th = 18 + rnd() * 34, h = 170 + rnd() * 110, dp = depth - rnd() * 40, m = Math.floor(rnd() * 3);
    if (x + th > len / 2) break;
    s.mat(m, () => s.with(M.T(x + th / 2, h / 2, 0), () => s.box(th - 1, h, dp)));
    x += th;
  }
  const built = s.build();
  bookMemo.set(key, built);
  return built;
}

/** A plant in a pot: a tapered pot (material 1) and a round crown of leaves above it. */
export function pottedPlant(h = 900) {
  const key = `plant ${h}`;
  if (bookMemo.has(key)) return bookMemo.get(key);
  const s = new Solid(), ph = h * 0.32;
  s.mat(1, () => s.lathe([[0, 0], [ph * 0.42, 0], [ph * 0.55, ph * 0.92], [ph * 0.6, ph], [0, ph]], { seg: 40 }));
  const leaves = [[0, 0.62, 0, 0.3], [-0.16, 0.55, 0.08, 0.2], [0.17, 0.57, -0.05, 0.21], [0.05, 0.8, 0.06, 0.2], [-0.08, 0.76, -0.12, 0.18], [0.12, 0.72, 0.15, 0.17]];
  for (const [x, y, z, r] of leaves) s.with(M.T(x * h, y * h, z * h), () => s.sphere(r * h, { seg: 24, rings: 12 }));
  const built = s.build();
  bookMemo.set(key, built);
  return built;
}
