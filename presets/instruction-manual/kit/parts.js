/**
 * instruction-manual parts: the things a manual is made of, as solids for the line renderer.
 * Boards with their holes, the fittings that join them (wooden dowels, cam locks and their bolts,
 * screws, nails, shelf pins, wall plugs), the tools (hex key, screwdriver, hammer), the carton
 * everything comes in and a parts bag. All of our own design, sized as real ones are, so parts
 * that belong together really fit: an 8 mm dowel sits in an 8 mm hole, a cam bolt's head where its
 * cam lock turns. Every builder returns a built mesh (made once per size) or, for things that open
 * and move, a set of meshes with their joints.
 *
 * Units are millimetres; y is up. Fills are the renderer's: white for parts, the materials list
 * gives a hole its dark and a metal fitting its grey.
 */
import { Solid, circle, rrect, rect } from './solid.js';
import { M, v3, TAU } from './m.js';

/** Fills shared by the kit: parts, holes, metal, cardboard, the bag's film. */
export const FILL = { part: '#ffffff', hole: '#4a4946', metal: '#e6e5e0', steel: '#cfcec8', card: '#efe5d2', film: '#f4f7fa', rubber: '#5c5b60', wood: '#f3ead9' };

const memo = new Map();
const once = (key, build) => { if (!memo.has(key)) memo.set(key, build()); return memo.get(key); };

// ------------------------------------------------------------------ boards

/** Where a face of a w × h × d box is, and its two axes: u, v as the face's coordinates. */
function faceFrame(face, w, h, d) {
  const s = face[0] === '-' ? -1 : 1, ax = face[1];
  if (ax === 'x') return { o: [s * w / 2, 0, 0], n: [s, 0, 0], u: [0, 0, 1], v: [0, 1, 0] };
  if (ax === 'y') return { o: [0, s * h / 2, 0], n: [0, s, 0], u: [1, 0, 0], v: [0, 0, 1] };
  return { o: [0, 0, s * d / 2], n: [0, 0, s], u: [1, 0, 0], v: [0, 1, 0] };
}

/**
 * A board w × h × d (along x, y, z), centred on the origin. holes: [{face: '+x' … '-z', u, v, r}]
 * with u, v on the face (±x faces: u = z, v = y; ±y faces: u = x, v = z; ±z faces: u = x, v = y).
 * A hole shows as a dark disc a hair proud of the face, as a manual prints it.
 */
export function board(w, h, d, { holes = [] } = {}) {
  const key = `board ${w} ${h} ${d} ${JSON.stringify(holes)}`;
  return once(key, () => {
    const s = new Solid();
    s.box(w, h, d);
    s.mat(1, () => {
      for (const o of holes) {
        const F = faceFrame(o.face, w, h, d);
        const p = v3.add(F.o, v3.add(v3.mul(F.u, o.u), v3.mul(F.v, o.v)));
        s.with(M.mul(M.T(p[0], p[1], p[2]), M.axis(F.n)), () => s.cyl(o.r, 0.9, { seg: Math.max(16, Math.round(o.r * 4)) }));
      }
    });
    return s.build();
  });
}

/** A thin back panel (hardboard): a board with its nail line marked round the edge. */
export function hardboard(w, h, t = 3) {
  return once(`hard ${w} ${h} ${t}`, () => {
    const s = new Solid();
    s.box(w, h, t);
    s.with(M.T(0, 0, t / 2 + 0.05), () => s.mark(rect(w - 24, h - 24).map(([x, y]) => [x, y, 0]), { cls: 2, closed: true }));
    return s.build();
  });
}

// ------------------------------------------------------------------ fittings

/** A wooden dowel along y from 0 to len: chamfered ends, three flutes. */
export function dowel(len = 30, r = 4) {
  return once(`dowel ${len} ${r}`, () => {
    const s = new Solid(), c = Math.min(1.2, r * 0.3);
    s.lathe([[0, 0], [r - c, 0], [r, c], [r, len - c], [r - c, len], [0, len]], { seg: 28 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4, x = Math.cos(a) * (r + 0.05), z = Math.sin(a) * (r + 0.05);
      s.mark([[x, c + 1, z], [x, len - c - 1, z]], { cls: 2 });
    }
    return s.build();
  });
}

/** A cam lock: a metal disc set into a board, a slot and an arrow on its face (y up, face at y = h). */
export function camLock(r = 7.5, h = 12) {
  return once(`cam ${r} ${h}`, () => {
    const s = new Solid();
    s.lathe([[0, 0], [r - 0.6, 0], [r, 0.6], [r, h - 1], [r - 1, h], [0, h]], { seg: 40 });
    const y = h + 0.05;
    s.mark([[-r * 0.62, y, -1.1], [r * 0.62, y, -1.1], [r * 0.62, y, 1.1], [-r * 0.62, y, 1.1]], { cls: 1, closed: true });
    s.mark([[0, y, r * 0.3], [0, y, r * 0.78]], { cls: 2 });
    s.mark([[-1.6, y, r * 0.56], [0, y, r * 0.8], [1.6, y, r * 0.56]], { cls: 2 });
    return s.build();
  });
}

/** A cam bolt along y: the thread from 0 to 11, a collar, the stem and the ball head the cam grips. */
export function camBolt() {
  return once('cambolt', () => {
    const s = new Solid();
    s.lathe([[0, 0], [2.2, 0], [3.4, 1.4], [3.4, 11], [5.2, 11.4], [5.2, 13.2], [2.6, 13.8], [2.6, 24], [4.2, 25.5], [4.6, 27.6], [4, 29.6], [2.2, 30.8], [0, 31]], { seg: 28 });
    thread(s, 3.45, 1.6, 10.6, 1.25);
    return s.build();
  });
}

/** A helix drawn on a turned surface: radius r from y0 to y1 at pitch p. */
function thread(s, r, y0, y1, p) {
  const pts = [], turns = (y1 - y0) / p, n = Math.ceil(turns * 18);
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU; pts.push([Math.cos(a) * r, y0 + (y1 - y0) * t, Math.sin(a) * r]); }
  s.mark(pts, { cls: 2 });
}

/**
 * A screw along y, its point at 0 and its head on top: length len (under the head), shank radius
 * r, head 'pan' (round), 'flat' (countersunk) or 'hex' (for a hex key); a cross recess or a hex
 * socket marked on the head.
 */
export function screw(len = 16, r = 2, head = 'pan') {
  return once(`screw ${len} ${r} ${head}`, () => {
    const s = new Solid(), R = r * 2.05;
    const shank = [[0, 0], [r * 0.4, 0.8], [r, r * 2.2], [r, len]];
    let top;
    if (head === 'flat') top = [[R, len + R * 0.8], [R, len + R * 0.95], [0, len + R * 0.95]];
    else if (head === 'hex') top = [[r * 1.7, len], [r * 1.7, len + r * 1.8], [0, len + r * 1.8]];
    else top = [[R, len], [R, len + r * 0.5], [R * 0.86, len + r * 1.1], [R * 0.55, len + r * 1.45], [0, len + r * 1.55]];
    s.lathe([...shank, ...top], { seg: 32 });
    thread(s, r + 0.05, r * 2.4, len - r * 0.6, Math.max(0.8, r * 0.8));
    const y = top[top.length - 1][1] + 0.05, k = (head === 'hex' ? r * 0.8 : R * 0.42);
    if (head === 'hex') s.mark(circle(k, 6).map(([x, z]) => [x, y, z]), { cls: 1, closed: true });
    else { s.mark([[-k, y, 0], [k, y, 0]], { cls: 1 }); s.mark([[0, y, -k], [0, y, k]], { cls: 1 }); }
    return s.build();
  });
}

/** A small nail along y: the point at 0, a flat head on top. */
export function nail(len = 20, r = 0.9) {
  return once(`nail ${len} ${r}`, () => {
    const s = new Solid();
    s.lathe([[0, 0], [r, r * 3], [r, len], [r * 2.6, len], [r * 2.6, len + 0.8], [0, len + 0.8]], { seg: 20 });
    return s.build();
  });
}

/** A shelf pin along y: the peg (0 to 8) goes into the hole, the collar and the rest carry the shelf. */
export function shelfPin() {
  return once('pin', () => {
    const s = new Solid();
    s.lathe([[0, 0], [2.2, 0], [2.5, 0.5], [2.5, 8], [3.6, 8], [3.6, 9.5], [2.8, 10], [2.8, 16], [2.3, 16.5], [0, 16.5]], { seg: 24 });
    return s.build();
  });
}

/** A ribbed wall plug along y, the opening at the top. */
export function wallPlug(len = 30, r = 4) {
  return once(`plug ${len} ${r}`, () => {
    const s = new Solid(), p = [[0, 0], [r * 0.6, 0]];
    for (let i = 0; i < 6; i++) { const y = 2 + i * (len - 6) / 6; p.push([r * 0.92, y], [r * 1.08, y + (len - 6) / 12]); }
    p.push([r, len - 3], [r * 1.5, len - 2.4], [r * 1.5, len], [0, len]);
    s.lathe(p, { seg: 24 });
    return s.build();
  });
}

// ------------------------------------------------------------------ tools

/** A hex key: an L of hexagonal bar, the long arm along y from 0 to a, the short arm along +x. */
export function hexKey(size = 4, a = 80, b = 26) {
  return once(`hex ${size} ${a} ${b}`, () => {
    const s = new Solid(), r = size * 0.58, path = [];
    for (let i = 0; i <= 6; i++) path.push([0, (a - size * 1.6) * (i / 6), 0]);
    for (let i = 0; i <= 6; i++) { const t = i / 6, ang = t * Math.PI / 2; path.push([size * 1.6 * (1 - Math.cos(ang)), a - size * 1.6 + size * 1.6 * Math.sin(ang), 0]); }
    for (let i = 1; i <= 6; i++) path.push([size * 1.6 + (b - size * 1.6) * (i / 6), a, 0]);
    s.pipe(path, r, { sides: 6 });
    return s.build();
  });
}

/** A screwdriver along y: the tip at 0, the shaft, a fluted handle on top (length about 210). */
export function screwdriver() {
  return once('driver', () => {
    const s = new Solid();
    s.lathe([[0, 0], [1.2, 0], [3, 7], [3, 95], [4.5, 97], [4.5, 102], [0, 102]], { seg: 24 });
    s.mat(1, () => {
      s.lathe([[0, 100], [12, 100], [16, 108], [16, 190], [14.5, 205], [9, 212], [0, 213]], { seg: 40 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, x = Math.cos(a) * 16.05, z = Math.sin(a) * 16.05; s.mark([[x, 116, z], [x, 184, z]], { cls: 2 }); }
    });
    return s.build();
  });
}

/** A rubber mallet: the head across x at the top of a handle along y (length about 300). */
export function mallet() {
  return once('mallet', () => {
    const s = new Solid();
    s.mat(1, () => s.with(M.T(0, 300, 0), () => s.with(M.RZ(Math.PI / 2), () => s.lathe([[0, -62], [26, -62], [30, -58], [30, 58], [26, 62], [0, 62]], { seg: 40 }))));
    s.lathe([[0, 0], [11, 0], [13, 6], [12, 250], [10, 290], [0, 290]], { seg: 28 });
    return s.build();
  });
}

/** A claw hammer: the handle along y from its end (0) to the head at y = 300, the face towards +x. */
export function hammer() {
  return once('hammer', () => {
    const s = new Solid();
    s.with(M.T(0, 300, 0), () => s.with(M.RZ(-Math.PI / 2), () => s.lathe([[0, -64], [5, -64], [9, -44], [11, -14], [13, -9], [13, 28], [14.5, 31], [14.5, 44], [13, 46], [0, 46]], { seg: 40 })));
    s.mat(1, () => s.lathe([[0, 0], [12, 0], [14, 8], [13.5, 130], [10.5, 250], [10.5, 312], [0, 312]], { seg: 28 }));
    return s.build();
  });
}

// ------------------------------------------------------------------ packaging

/**
 * A carton w × h × d standing on y = 0: { body (open at the top), lid (the flaps closed and taped,
 * its top at h + t), flaps: [{mesh, hinge: [x, y, z], yaw}] } — pose the flaps with flapMatrix(f, open).
 */
export function carton(w, h, d, t = 4) {
  return once(`carton ${w} ${h} ${d}`, () => {
    const s = new Solid();
    s.with(M.T(0, t / 2, 0), () => s.box(w, t, d));
    s.with(M.T(0, h / 2, d / 2 - t / 2), () => s.box(w, h, t));
    s.with(M.T(0, h / 2, -d / 2 + t / 2), () => s.box(w, h, t));
    s.with(M.T(w / 2 - t / 2, h / 2, 0), () => s.box(t, h, d - 2 * t));
    s.with(M.T(-w / 2 + t / 2, h / 2, 0), () => s.box(t, h, d - 2 * t));
    // a printed arrow pair (this side up) and a tape line on the front
    s.mark([[-w * 0.08, h * 0.5, d / 2 + 0.2], [-w * 0.08, h * 0.78, d / 2 + 0.2]], { cls: 1 });
    s.mark([[-w * 0.08 - 14, h * 0.72, d / 2 + 0.2], [-w * 0.08, h * 0.8, d / 2 + 0.2], [-w * 0.08 + 14, h * 0.72, d / 2 + 0.2]], { cls: 1 });
    s.mark([[w * 0.06, h * 0.5, d / 2 + 0.2], [w * 0.06, h * 0.78, d / 2 + 0.2]], { cls: 1 });
    s.mark([[w * 0.06 - 14, h * 0.72, d / 2 + 0.2], [w * 0.06, h * 0.8, d / 2 + 0.2], [w * 0.06 + 14, h * 0.72, d / 2 + 0.2]], { cls: 1 });
    const body = s.build();
    const fl = (a, b) => { const f = new Solid(); f.with(M.T(0, 0, b / 2), () => f.box(a, t, b)); return f.build(); };
    const long = fl(w - 2, d / 2 - 2), short = fl(d - 2 * t - 2, w / 2 - 2);
    // closed: the two long flaps meet down the middle, taped
    const c = new Solid();
    c.with(M.T(0, h + t / 2, 0), () => c.box(w, t, d));
    c.mark([[-w / 2, h + t + 0.2, 0], [w / 2, h + t + 0.2, 0]], { cls: 1 });
    for (const z of [-24, 24]) c.mark([[-w / 2, h + t + 0.2, z], [w / 2, h + t + 0.2, z]], { cls: 2 });
    return {
      body, w, h, d, lid: c.build(),
      // each flap hinges on a top edge and opens outwards
      flaps: [
        { mesh: long, hinge: [0, h - t / 2, d / 2 - t / 2], yaw: 0 },
        { mesh: long, hinge: [0, h - t / 2, -d / 2 + t / 2], yaw: Math.PI },
        { mesh: short, hinge: [w / 2 - t / 2, h - t / 2, 0], yaw: Math.PI / 2 },
        { mesh: short, hinge: [-w / 2 + t / 2, h - t / 2, 0], yaw: -Math.PI / 2 },
      ],
    };
  });
}

/** The matrix of a carton flap, open 0 (closed, lying flat inwards) … 1 (hanging out), in the carton's frame. */
export function flapMatrix(f, open) {
  // closed: the flap lies over the opening (folded in by π); open: turned out past upright
  const a = Math.PI * (1 - open) * 0.98 + open * -0.5;
  return M.of(M.T(f.hinge[0], f.hinge[1], f.hinge[2]), M.RY(f.yaw), M.RX(-a));
}

/** A small zip bag of fittings, lying flat: a soft cushion of film with its seal near the top. */
export function bag(w = 90, h = 120, t = 10) {
  return once(`bag ${w} ${h} ${t}`, () => {
    const s = new Solid();
    s.with(M.RX(-Math.PI / 2), () => s.extrude(rrect(w, h, 10, 4), { z0: -t / 2, z1: t / 2 }));
    s.mark([[-w / 2 + 6, t / 2 + 0.1, -h / 2 + 16], [w / 2 - 6, t / 2 + 0.1, -h / 2 + 16]], { cls: 1 });
    s.mark([[-w / 2 + 6, t / 2 + 0.1, -h / 2 + 21], [w / 2 - 6, t / 2 + 0.1, -h / 2 + 21]], { cls: 2 });
    return s.build();
  });
}
