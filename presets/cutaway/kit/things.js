/**
 * cutaway things: invented products, machines and places built from solids, drawn by draft.js.
 * Nothing here is a real maker's product: every object is designed for this kit, to its own
 * dimensions in millimetres (y up), so the figures a block measures come from the drawing.
 *
 * Each builder returns a Thing: {parts: [{name, mesh, m, cut, ...style}], anchors: {name: [x, y,
 * z]}, box: [x0, y0, z0, x1, y1, z1], ...} with the parts at rest; `pose(thing, t)` style
 * functions move what moves (a rotor turns, a valve opens).
 */
import { M, v3, TAU } from './m.js';
import { Solid, circle, rrect, rect, slot } from './solid.js';

/** Lathes about the x axis: profile [r, x]. */
export const XAX = M.RZ(-Math.PI / 2);
/** Lathes about the z axis: profile [r, z]. */
export const ZAX = M.RX(Math.PI / 2);

const hatch = (angle, gap = 7.5, o = {}) => ({ hatch: angle, gap, ...o });

/**
 * An electric motor (an invented 90 mm frame): finned housing on feet, stator stack with its
 * winding heads, rotor with skewed bars and end rings, shaft with key, two ball bearings in their
 * end shields, a cooling fan under its cover, and a terminal box with its cable gland.
 */
export function motor({ accent = '#e5461c', axisH = 92 } = {}) {
  const parts = [], A = M.T(0, axisH, 0);
  const add = (name, solid, o = {}) => { parts.push({ name, mesh: solid.build(), m: o.m || A, cut: o.cut ?? true, ...o, m0: o.m || A }); };

  // housing: a tube with a rebate at each end, fins all round but under the feet, and the feet
  const frame = new Solid();
  frame.with(XAX, () => frame.lathe([[50, -98], [61, -98], [61, -90], [62, -90], [62, 90], [61, 90], [61, 98], [50, 98]], { seg: 128 }));
  for (let i = 0; i < 22; i++) {
    const a = -Math.PI * 0.7 + (i / 21) * Math.PI * 1.4;
    frame.with(M.mul(M.RX(a), M.T(0, 67.5, 0)), () => frame.weight(1, () => frame.box(176, 11, 2.6)));
  }
  // feet: a web from the housing down to a foot plate with its bolt slots
  for (const x of [-62, 62]) {
    // the foot plate (x by z, 12 thick) with two slots for its bolts, then the web up into the housing
    frame.with(M.mul(M.T(x, -axisH, 0), M.RX(-Math.PI / 2)), () => frame.extrude(rrect(34, 150, 3), { holes: [slot(16, 9, 8, 0, -58), slot(16, 9, 8, 0, 58)], z0: 0, z1: 12 }));
    frame.with(M.T(x, -axisH + 12 + 19, 0), () => frame.box(24, 38, 64));
  }
  add('frame', frame, { cap: hatch(45) });

  // stator: lamination stack with a lamination line every 4 mm
  const stator = new Solid();
  stator.with(XAX, () => stator.lathe([[37, -62], [50, -62], [50, 62], [37, 62]], { seg: 128 }));
  for (let x = -58; x <= 58; x += 4) stator.with(M.mul(M.T(x, 0, 0), M.RY(Math.PI / 2)), () => stator.ring(37.05, { n: 96 }));
  add('stator', stator, { cap: hatch(-45, 5.5) });

  // winding heads: copper bundles either side of the stack (the accent)
  const wind = new Solid();
  for (const sg of [-1, 1]) wind.with(XAX, () => wind.lathe(rrect(15, 24, 7, 5, 44.5, sg * 74), { seg: 96 }));
  for (const sg of [-1, 1]) for (let i = 0; i < 36; i++) {
    // the coils' turns, a line round the bundle every ten degrees
    const a = (i / 36) * TAU, c = Math.cos(a), sn = Math.sin(a), p = [];
    for (const [r, x] of rrect(15.1, 24.1, 7.05, 4, 44.5, sg * 74)) if (x * sg > 62.5) p.push([x, c * r, sn * r]);
    wind.mark(p, { cls: 2 });
  }
  add('winding', wind, { fill: accent, cap: { fill: accent, hatch: 0 }, accent: true });

  // rotor: core with skewed bar lines, end rings, cooling vanes
  const rotor = new Solid();
  rotor.with(XAX, () => rotor.lathe([[13.5, -60], [36, -60], [36, 60], [13.5, 60]], { seg: 128 }));
  rotor.with(XAX, () => { rotor.lathe([[22, 60], [34, 60], [34, 67], [22, 67]], { seg: 96 }); rotor.lathe([[22, -67], [34, -67], [34, -60], [22, -60]], { seg: 96 }); });
  for (let i = 0; i < 28; i++) {
    const a0 = (i / 28) * TAU, p = [];
    for (let k = 0; k <= 12; k++) { const x = -60 + (k / 12) * 120, a = a0 + (x / 120) * 0.22; p.push([x, Math.cos(a) * 36.05, Math.sin(a) * 36.05]); }
    rotor.mark(p);
  }
  add('rotor', rotor, { cap: hatch(45, 5) });

  // shaft: stepped, with a key on the drive end (never sectioned)
  const shaft = new Solid();
  shaft.with(XAX, () => shaft.lathe([[0, -140], [10, -140], [10, -112], [12, -110], [12, -88], [13.5, -86], [13.5, 86], [12, 88], [12, 110], [11, 112], [11, 168], [10, 170], [0, 170]], { seg: 72 }));
  shaft.with(M.mul(M.T(142, 8.6, 0), M.RX(-Math.PI / 2)), () => shaft.weight(1, () => shaft.extrude(slot(40, 6, 8), { z0: 0, z1: 5 })));
  add('shaft', shaft, { cut: false });

  // bearings: rings sectioned, balls whole
  const ring = new Solid(), balls = new Solid();
  for (const x of [-97, 97]) {
    ring.with(M.mul(M.T(x, 0, 0), XAX), () => { ring.lathe([[12, -7], [17, -7], [17, 7], [12, 7]], { seg: 72 }); ring.lathe([[25, -7], [30, -7], [30, 7], [25, 7]], { seg: 72 }); });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; balls.with(M.T(x, Math.cos(a) * 21, Math.sin(a) * 21), () => balls.sphere(4.6, { seg: 18, rings: 10, shade: false })); }
  }
  add('bearing', ring, { cap: hatch(-45, 4.5), weight: 0.8 });
  add('balls', balls, { cut: false, weight: 0.65, tone: false });

  // end shields: flange plate with the bearing boss and four bolt heads
  const shield = new Solid();
  for (const sg of [-1, 1]) {
    const prof = [[30, 90], [38, 90], [38, 98], [61, 98], [61, 106], [30, 106]].map(([r, x]) => [r, sg * x]);
    shield.with(XAX, () => shield.lathe(prof, { seg: 128 }));
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * TAU;
      shield.with(M.T(sg * 106, Math.cos(a) * 52, Math.sin(a) * 52), () => shield.weight(1, () => shield.with(M.RZ(-sg * Math.PI / 2), () => shield.cyl(5.2, 4.5, { seg: 24, shade: false }))));
    }
  }
  add('shield', shield, { cap: hatch(-45) });

  // fan: hub and blades (whole), and the cover over it, sectioned
  const fan = new Solid();
  fan.with(XAX, () => fan.lathe([[10, -132], [19, -132], [19, -114], [10, -114]], { seg: 48 }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    fan.with(M.of(M.T(-123, 0, 0), M.RX(a), M.T(0, 37, 0), M.RY(0.35)), () => fan.weight(1, () => fan.box(16, 36, 2.4)));
  }
  add('fan', fan, { cut: false, weight: 0.85 });
  const cover = new Solid();
  cover.with(XAX, () => cover.lathe([[0, -152], [52, -152], [58, -149], [64, -140], [66, -128], [66, -100], [63, -100], [63, -128], [61, -138], [55, -146], [50, -148.5], [0, -148.5]], { seg: 128 }));
  for (let r = 10; r < 48; r += 7.5) cover.with(M.mul(M.T(-152.05, 0, 0), M.RY(-Math.PI / 2)), () => cover.ring(r, { n: 72 }));
  add('cover', cover, { cap: hatch(45, 6) });

  // terminal box on top, toward the back, with its lid, screws and cable gland
  const box = new Solid();
  box.with(M.T(8, 62 + 22, -32), () => {
    box.rbox(76, 38, 66, 5);
    box.with(M.T(0, 21, 0), () => box.weight(1, () => box.with(M.RX(-Math.PI / 2), () => box.extrude(rrect(80, 70, 7), { z0: -2, z1: 2 }))));
    for (const [x, z] of [[-32, -27], [32, -27], [-32, 27], [32, 27]]) box.with(M.T(x, 23, z), () => box.weight(2, () => box.cyl(3.4, 2, { seg: 20, shade: false })));
    box.with(M.mul(M.T(38, -2, 0), XAX), () => box.weight(1, () => box.lathe([[0, 0], [10, 0], [10, 6], [8.5, 8], [8.5, 16], [6, 18], [0, 18]], { seg: 48 })));
  });
  add('box', box, { cut: false });

  // where a callout lands on each part: on its cut face (cap) in the quarter section, or on its
  // surface for parts the section leaves whole
  const hints = {
    frame: { p: [-70, axisH + 56, 0], cap: true, dir: [-0.55, -1] }, stator: { p: [10, axisH + 43.5, 0], cap: true, dir: [0.1, -1] },
    winding: { p: [74, axisH + 44.5, 0], cap: true }, rotor: { p: [-25, axisH + 26, 0], cap: true, dir: [-1, -0.55] },
    shaft: { p: [150, axisH + 2, 11] }, bearing: { p: [97, axisH + 27.5, 0], cap: true, dir: [1, 0.15] },
    shield: { p: [102, axisH + 50, 0], cap: true }, fan: { p: [-123, axisH + 14, 16] }, box: { p: [8, axisH + 84, 1] },
  };
  return { parts, hints, box: [-152, 0, -80, 170, axisH + 105, 80], axisH, spin: ['rotor', 'shaft', 'fan', 'balls'] };
}

/** Turns what spins about the motor's axis by angle a (rad); the balls roll at a little under half. */
export function poseMotor(T, a) {
  const R = (k) => M.mul(M.T(0, T.axisH, 0), M.RX(k));
  for (const p of T.parts) {
    if (p.name === 'rotor' || p.name === 'shaft' || p.name === 'fan') p.m = R(a);
    else if (p.name === 'balls') p.m = R(a * 0.4);
    else p.m = p.m0;
  }
  return T;
}

// ------------------------------------------------------------------ the smaller things

const UP = M.RX(-Math.PI / 2); // an extrusion along z stands up along y
const hexagon = (af, a0 = 0) => circle(af / Math.sqrt(3), 6, 0, 0, a0);
const ringX = (s, x, r, o) => s.with(M.mul(M.T(x, 0, 0), M.RY(Math.PI / 2)), () => s.ring(r, o)); // a circle round the x axis
const ringY = (s, y, r, o) => s.with(M.mul(M.T(0, y, 0), M.RX(Math.PI / 2)), () => s.ring(r, o)); // round the y axis
const ringZ = (s, z, r, o) => s.with(M.T(0, 0, z), () => s.ring(r, o)); // round the z axis
const lathX = (s, prof, o) => s.with(XAX, () => s.lathe(prof, o));
const lathZ = (s, prof, o) => s.with(ZAX, () => s.lathe(prof, o));

function kitOf() {
  const parts = [];
  const add = (name, solid, o = {}) => { const m = o.m || M.id(); const p = { name, mesh: solid.build(), cut: o.cut ?? true, ...o, m, m0: m }; parts.push(p); return p; };
  return { parts, add };
}

/** Clips a profile path (going up) at height y and closes it on the axis: the inside of a vessel filled to y. */
function fillTo(path, y) {
  const out = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p[1] <= y) { out.push(p); continue; }
    const q = path[i - 1];
    if (q && q[1] < y) { const k = (y - q[1]) / (p[1] - q[1]); out.push([q[0] + (p[0] - q[0]) * k, y]); }
    break;
  }
  out.push([0, y]);
  return out;
}

/**
 * A bolted joint: two plates (cut in a half section, hatched in opposite directions), a hex
 * bolt M12 x 1.75 through a clearance hole, a washer and a nut that runs down the thread.
 */
export function joint({ accent = '#e5461c' } = {}) {
  const { parts, add } = kitOf();
  for (const [name, z0, z1, ang] of [['lower', 0, 20, 45], ['upper', 20, 36, -45]]) {
    const s = new Solid();
    s.with(UP, () => s.extrude(rrect(96, 74, 4), { holes: [circle(6.9, 48)], z0, z1 }));
    add(name, s, { cap: hatch(ang, 6.5) });
  }
  const bolt = new Solid();
  bolt.with(UP, () => bolt.extrude(hexagon(18), { z0: -8, z1: 0 }));
  bolt.with(M.T(0, -8.03, 0), () => bolt.with(M.RX(Math.PI / 2), () => bolt.ring(8.6, { n: 48, cls: 1 })));
  bolt.lathe([[0, -1], [6, -1], [6, 53], [5, 54], [0, 54]], { seg: 48 });
  for (let y = 16; y < 53; y += 1.75) ringY(bolt, y, 6.03, { n: 40 });
  add('bolt', bolt, { cut: false });
  const washer = new Solid();
  washer.tube(6.6, 12, 2.5, { seg: 64 });
  add('washer', washer, { cut: false, m: M.T(0, 36, 0) });
  const nut = new Solid();
  nut.with(UP, () => nut.extrude(hexagon(18), { holes: [circle(6.05, 40)], z0: 0, z1: 10.8 }));
  for (const y of [-0.03, 10.83]) ringY(nut, y, 8.4, { n: 48, cls: 1 });
  add('nut', nut, { cut: false, fill: accent, m: M.T(0, 38.5, 0) });
  return { parts, box: [-48, -8, -37, 48, 62, 37] };
}

/** washer 0 (above) → 1 (on the plate); nut 0 (above the bolt) → 0.4 (on the thread) → 1 (tight). */
export function poseJoint(T, washer, nut) {
  for (const p of T.parts) {
    if (p.name === 'washer') p.m = M.T(0, 36 + (1 - washer) * 30, 0);
    if (p.name === 'nut') {
      const drop = Math.min(1, nut / 0.4), run = Math.max(0, (nut - 0.4) / 0.6);
      const y = 44 + (1 - drop) * 30 - run * 5.5;
      p.m = M.mul(M.T(0, y, 0), M.RY(-((44 - Math.min(44, y)) / 1.75) * TAU));
    }
  }
}

/**
 * A storage vessel on four legs: a cylinder with 2:1 dished heads, a nozzle with its flange top
 * and bottom, weld seams; the liquid inside is built to its level each frame (liquid()).
 */
export function vessel({ accent = '#e5461c' } = {}) {
  const { parts, add } = kitOf();
  const R = 300, w = 18, H = 900, hd = 150, y0 = 340, yt = y0 + H + hd;
  const head = (r, d, a) => [r * Math.cos(a), d * Math.sin(a)];
  const aAt = (r, rr) => Math.acos(Math.min(1, rr / r));
  const prof = [[40, y0 - hd - 100], [85, y0 - hd - 100], [85, y0 - hd - 84], [50, y0 - hd - 84]];
  const ab = aAt(R, 50);
  for (let i = 0; i <= 12; i++) { const a = -ab + (i / 12) * ab; const [r, y] = head(R, hd, a); prof.push([r, y0 + y]); }
  const at = aAt(R, 55);
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * at; const [r, y] = head(R, hd, a); prof.push([r, y0 + H + y]); }
  prof.push([55, yt + 92], [95, yt + 92], [95, yt + 110], [45, yt + 110]);
  const ait = aAt(R - w, 45), inner = [];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * ait; const [r, y] = head(R - w, hd - w, a); inner.push([r, y0 + H + y]); }
  inner.reverse();
  prof.push(...inner);
  const aib = aAt(R - w, 40), low = [];
  for (let i = 0; i <= 12; i++) { const a = -aib + (i / 12) * aib; const [r, y] = head(R - w, hd - w, a); low.push([r, y0 + y]); }
  prof.push(...low.slice().reverse());
  const shell = new Solid();
  shell.lathe(prof, { seg: 128 });
  for (const y of [y0, y0 + H]) ringY(shell, y, R + 0.4, { n: 128, cls: 1 });
  // a longitudinal seam, and a name plate on the side we see
  shell.mark([[-R * 0.866 - 0.4, y0 + 40, -R * 0.5 - 0.3], [-R * 0.866 - 0.4, y0 + H - 40, -R * 0.5 - 0.3]].map(p => p), { cls: 1 });
  add('shell', shell, { cap: hatch(45, 6) });
  // the inside, from the bottom nozzle up the wall: liquid() fills it to a height
  const inside = [[0, y0 - hd - 84], [39.6, y0 - hd - 84], ...low.map(([r, y]) => [r - 0.5, y]), [R - w - 0.5, y0], [R - w - 0.5, y0 + H], ...inner.slice().reverse().map(([r, y]) => [r - 0.5, y])];
  const legs = new Solid();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i / 4) * TAU, x = Math.cos(a) * (R + 8), z = Math.sin(a) * (R + 8);
    legs.with(M.T(x, 0, z), () => { legs.cyl(30, y0 + 70, { seg: 32 }); legs.weight(1, () => legs.box(120, 12, 120)); });
  }
  add('legs', legs, { cap: hatch(-45, 6) });
  return { parts, R, w, H, hd, y0, yt, inside, bottom: y0 - hd + w, box: [-R - 70, 0, -R - 70, R + 70, yt + 110, R + 70] };
}

/** The liquid in the vessel to height y (mm above the floor), as a part. */
export function liquid(V, y, accent) {
  const s = new Solid();
  s.lathe(fillTo(V.inside, y), { seg: 128 });
  return { name: 'liquid', mesh: s.build(), m: M.id(), m0: M.id(), cut: true, fill: accent, cap: { fill: accent, hatch: 0 }, tone: false, shade: false };
}

/**
 * A torch along the x axis, tail to head: tail cap with its spring, two cells, the body tube
 * with a ribbed grip, the switch under its rubber button, the head with reflector and LED, the
 * lens behind its bezel. Steps light up groups of parts (`groups`).
 */
export function torch() {
  const { parts, add } = kitOf();
  const tail = new Solid();
  lathX(tail, [[0, 0], [12.5, 0], [14, 1.5], [14, 26], [11, 26], [11, 3.5], [0, 3.5]], { seg: 72 });
  for (let x = 6; x <= 22; x += 4) ringX(tail, x, 14.03, { n: 72 });
  add('tail', tail, { cap: hatch(45, 5) });
  const spring = new Solid();
  spring.with(M.mul(M.T(3.5, 0, 0), M.RZ(-Math.PI / 2)), () => spring.spring(6.5, 0.85, 17, 5, { steps: 24, sides: 8 }));
  add('spring', spring, { cut: false, weight: 0.8 });
  const cells = new Solid();
  for (const x0 of [21, 87]) {
    lathX(cells, [[0, x0], [9, x0], [9.3, x0 + 0.7], [9.3, x0 + 63.3], [9, x0 + 64], [3, x0 + 64], [3, x0 + 65.6], [0, x0 + 65.6]], { seg: 64 });
    for (const x of [x0 + 7, x0 + 57]) ringX(cells, x, 9.33, { n: 64 });
  }
  add('cells', cells, { cut: false });
  const body = new Solid();
  lathX(body, [[11, 22], [13, 22], [13, 178], [11, 178]], { seg: 96 });
  for (let x = 36; x <= 128; x += 3) ringX(body, x, 13.03, { n: 96 });
  add('body', body, { cap: hatch(-45, 5) });
  const sw = new Solid();
  sw.with(M.T(158, 0, 0), () => { sw.lathe([[0, 12.6], [5.5, 12.6], [5.5, 15.6], [4, 17.2], [0, 17.6]], { seg: 32 }); });
  sw.with(M.T(158, 5.6, 0), () => sw.box(16, 9.6, 12));
  add('switch', sw, { cap: hatch(45, 4) });
  const head = new Solid();
  lathX(head, [[11, 176], [13.5, 176], [22, 198], [22, 237], [22.6, 237], [22.6, 242], [17.4, 242], [17.4, 238.5], [20, 238.5], [20, 200], [13, 183], [11, 183]], { seg: 96 });
  ringX(head, 239.5, 22.63, { n: 96 });
  add('head', head, { cap: hatch(-45, 5) });
  const refl = new Solid(), f = 2.72, rp = [];
  for (let i = 0; i <= 12; i++) { const r = 3 + (15.5 * i) / 12; rp.push([r, 204 + (r * r - 9) / (4 * f)]); }
  lathX(refl, [...rp, ...rp.slice().reverse().map(([r, x]) => [r + 1.5, x - 0.6])], { seg: 96 });
  lathX(refl, [[0, 196], [11, 196], [11, 201], [3, 201], [3, 206], [0, 206.4]], { seg: 48 });
  add('reflector', refl, { cap: hatch(45, 4), weight: 0.9 });
  const lens = new Solid();
  lathX(lens, [[0, 234], [18.6, 234], [18.6, 237.6], [0, 237.6]], { seg: 96 });
  add('lens', lens, { cap: { hatch: 0 }, tone: false });
  return {
    parts, box: [0, -23, -23, 242, 23, 23],
    groups: [['tail', 'spring'], ['cells'], ['switch'], ['reflector'], ['lens']],
    hints: [{ p: [14, 12.5, 0], cap: true }, { p: [70, 0, 9.3] }, { p: [158, 15, 0] }, { p: [214, 9, 0], cap: true }, { p: [235.8, 6, 0], cap: true }],
  };
}

/** A plain bottle with one steel wall and a screw cap, and its inside (for the liquid). */
export function bottle() {
  const { parts, add } = kitOf();
  const out = [[0, 0], [33, 0], [36, 4], [36, 196], [33, 206], [22, 222], [19, 226], [19, 246]];
  const inn = [[16.6, 246], [16.6, 227], [20, 223], [31, 207.5], [33.6, 197], [33.6, 5], [31.5, 2.4], [0, 2.4]];
  const s = new Solid();
  s.lathe([...out, ...inn], { seg: 96 });
  add('wall', s, { cap: hatch(45, 4.5) });
  const cap = new Solid();
  cap.lathe([[0, 238], [21.5, 238], [21.5, 264], [20, 266], [0, 266]], { seg: 72 });
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; cap.mark([[Math.cos(a) * 21.53, 241, Math.sin(a) * 21.53], [Math.cos(a) * 21.53, 262, Math.sin(a) * 21.53]], { cls: 2 }); }
  add('cap', cap, { cap: hatch(-45, 4) });
  return { parts, inside: inn.slice().reverse().map(([r, y]) => [Math.max(0, r - 0.4), y]), box: [-36, 0, -36, 36, 266, 36] };
}

/** A vacuum flask: two steel skins joined at the lip with the vacuum between them, a stopper. */
export function flask() {
  const { parts, add } = kitOf();
  const prof = [
    [0, 0], [38, 0], [42, 5], [42, 206], [36, 218], [26, 230], [25, 248], [19, 248],
    [19, 234], [29, 222], [31, 210], [31, 16], [27, 12], [0, 12], [0, 10],
    [28, 10], [33, 15], [33, 209], [31, 223], [21, 235], [21, 240], [23, 240], [24, 231], [34, 219], [40, 207], [40, 6], [36.5, 2], [0, 2],
  ];
  const s = new Solid();
  s.lathe(prof, { seg: 96 });
  add('wall', s, { cap: hatch(45, 4.5) });
  const plug = new Solid();
  plug.lathe([[0, 228], [18.6, 228], [18.6, 250], [25.5, 250], [25.5, 268], [24, 270], [0, 270]], { seg: 72 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; plug.mark([[Math.cos(a) * 25.53, 253, Math.sin(a) * 25.53], [Math.cos(a) * 25.53, 266, Math.sin(a) * 25.53]], { cls: 2 }); }
  add('cap', plug, { cap: hatch(-45, 4, { cross: true }) });
  const inside = [[0, 12.3], [26.8, 12.3], [30.6, 16], [30.6, 210], [28.6, 222], [18.6, 234]];
  return { parts, inside, gap: [36.5, 120, 0], box: [-42, 0, -42, 42, 270, 42] };
}

/** The liquid in a bottle or flask up to y, as a part. */
export function fluid(V, y, accent, m = M.id()) {
  const s = new Solid();
  s.lathe(fillTo(V.inside, y), { seg: 96 });
  return { name: 'liquid', mesh: s.build(), m, m0: m, cut: true, fill: accent, cap: { fill: accent, hatch: 0 }, tone: false, shade: false };
}

/** A faceless figure of ours, 175 cm (units cm), standing at the origin, facing +z. */
export function person(s, { arm = 0 } = {}) {
  for (const sx of [-1, 1]) s.with(M.T(sx * 8.5, 0, 0), () => s.lathe([[0, 0], [6.5, 0], [7.5, 40], [8.5, 84], [0, 86]], { seg: 14 }));
  s.lathe([[0, 82], [17, 84], [18.5, 104], [20, 136], [17, 146], [7, 150], [0, 151]], { seg: 18 });
  s.with(M.T(0, 163, 0), () => s.sphere(11, { seg: 18, rings: 10 }));
  for (const sx of [-1, 1]) s.pipe([[sx * 19, 142, 0], [sx * (23 + arm * 4), 116, arm * 14], [sx * (24 + arm * 2), 92, arm * 30]], 4.6, { sides: 8 });
}

/**
 * A lighthouse of ours (units cm): a stone plinth, a tapering tower with a spiral stair round a
 * column, the gallery with its railing, the lantern with the lens drum (the accent) under a
 * domed roof, a keeper on the gallery and one on the stair.
 */
export function lighthouse({ accent = '#e5461c' } = {}) {
  const { parts, add } = kitOf();
  const rOut = y => 330 + (240 - 330) * (y - 140) / 1960, rIn = y => 268 + (200 - 268) * (y - 140) / 1960;
  const plinth = new Solid();
  plinth.lathe([[0, 0], [470, 0], [470, 70], [430, 70], [410, 140], [0, 140]], { seg: 96 });
  for (let y = 18; y < 70; y += 18) ringY(plinth, y, 470.4, { n: 96, cls: 2 });
  add('plinth', plinth, { cap: hatch(45, 6, { cross: true }) });
  const tower = new Solid();
  tower.lathe([[rIn(140), 140], [rOut(140), 140], [rOut(2100), 2100], [rIn(2100), 2100]], { seg: 96 });
  // windows up the stair and the door, as panel lines on the wall's face
  const onWall = (a, y, dy) => { const r = rOut(y + dy) + 0.6; return [Math.cos(a) * r, y + dy, Math.sin(a) * r]; };
  // an opening with a round head: across the bottom, up one side, over the arch, down the other
  const win = (a, y, w, h) => {
    const r = rOut(y), da = w / 2 / r, p = [onWall(a - da, y, 0), onWall(a + da, y, 0)];
    for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI; p.push(onWall(a + Math.cos(t) * da, y, h - w / 2 + Math.sin(t) * w / 2)); }
    tower.mark(p, { cls: 1, closed: true });
  };
  win(Math.PI * 0.62, 150, 110, 230);
  for (let i = 0; i < 5; i++) win(Math.PI * (0.78 - i * 0.37), 620 + i * 300, 46, 90);
  add('tower', tower, { cap: hatch(45, 6) });
  const stair = new Solid();
  stair.cyl(32, 1960, { seg: 32 });
  const N = 78;
  for (let i = 0; i < N; i++) {
    const y = 140 + ((i + 1) / N) * 1940, a = (i / 13) * TAU, len = rIn(y) - 34;
    stair.with(M.of(M.T(0, y - 6, 0), M.RY(-a), M.T(32 + len / 2, 0, 0)), () => stair.weight(1, () => stair.box(len, 8, 46)));
  }
  add('stair', stair, { m: M.T(0, 140, 0), cap: hatch(-45, 5) });
  const gal = new Solid();
  gal.lathe([[0, 2100], [345, 2100], [345, 2124], [0, 2124]], { seg: 96 });
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; gal.with(M.T(Math.cos(a) * 335, 2124, Math.sin(a) * 335), () => gal.weight(1, () => gal.cyl(2.6, 104, { seg: 8, shade: false }))); }
  gal.with(M.T(0, 2230, 0), () => gal.torus(335, 3.4, { seg: 96, sides: 8 }));
  gal.with(M.T(0, 2178, 0), () => gal.weight(1, () => gal.torus(335, 2.2, { seg: 96, sides: 6 })));
  add('gallery', gal, { cap: hatch(45, 5) });
  const lan = new Solid();
  lan.lathe([[160, 2124], [182, 2124], [182, 2188], [160, 2188]], { seg: 96 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.15; lan.with(M.of(M.T(Math.cos(a) * 171, 2188, Math.sin(a) * 171), M.RY(-a)), () => lan.weight(1, () => lan.with(M.T(0, 100, 0), () => lan.box(5, 200, 5)))); }
  lan.with(M.T(0, 2190, 0), () => lan.torus(171, 4, { seg: 96, sides: 8 }));
  lan.with(M.T(0, 2290, 0), () => lan.weight(1, () => lan.torus(171, 2.4, { seg: 96, sides: 6 })));
  lan.lathe([[0, 2386], [210, 2386], [210, 2400], [176, 2440], [120, 2478], [46, 2500], [0, 2504]], { seg: 96 });
  lan.with(M.T(0, 2526, 0), () => lan.sphere(22, { seg: 24, rings: 12 }));
  lan.with(M.T(0, 2546, 0), () => lan.weight(1, () => lan.cyl(2.4, 90, { seg: 8, shade: false })));
  add('lantern', lan, { cap: hatch(-45, 5) });
  // the lens drum on its pedestal: the light, in the accent
  const lamp = new Solid();
  lamp.with(M.T(0, 2124, 0), () => lamp.cyl(24, 80, { seg: 24 }));
  lamp.lathe([[0, 2204], [58, 2204], [68, 2222], [68, 2330], [58, 2348], [0, 2348]], { seg: 64 });
  for (let y = 2232; y < 2328; y += 12) ringY(lamp, y, 68.3, { n: 64, cls: 1 });
  add('lamp', lamp, { cut: false, fill: accent });
  const folk = new Solid();
  folk.with(M.of(M.T(-150, 2124, 250), M.RY(0.5)), () => person(folk, { arm: 1 }));
  const ys = 140 + (40 / N) * 1940, as = (39 / 13) * TAU;
  folk.with(M.of(M.T(0, ys, 0), M.RY(-as), M.T(150, 2, 0), M.RY(Math.PI)), () => person(folk));
  add('people', folk, { cut: false, weight: 0.8 });
  return { parts, lamp: [0, 2276, 0], box: [-470, 0, -470, 470, 2640, 470], rOut };
}

/**
 * A deep groove ball bearing (axis z): outer and inner ring with their raceway grooves and ten
 * balls (the accent); the inner ring turns, the balls roll round at a little under half.
 */
export function bearing({ accent = '#e5461c' } = {}) {
  const { parts, add } = kitOf();
  const g = (sgn) => { const p = []; for (let i = 0; i <= 10; i++) { const f = (36 - (72 * i) / 10) * Math.PI / 180; p.push([52.5 + sgn * 9.3 * Math.cos(f), 9.3 * Math.sin(f) * sgn]); } return p; };
  const outer = new Solid();
  lathZ(outer, [[60, -15], [75, -15], [75, 15], [60, 15], ...g(1).map(([r, z]) => [r, z]).sort((a, b) => b[1] - a[1])], { seg: 128 });
  for (const z of [-15.03, 15.03]) ringZ(outer, z, 67.5, { n: 128, cls: 2 });
  add('outer', outer, { cap: hatch(45, 5) });
  const inner = new Solid();
  lathZ(inner, [[30, -15], [45, -15], ...g(-1).map(([r, z]) => [r, z]).sort((a, b) => a[1] - b[1]), [45, 15], [30, 15]], { seg: 128 });
  for (const z of [-15.03, 15.03]) ringZ(inner, z, 37.5, { n: 128, cls: 2 });
  add('inner', inner, { cap: hatch(-45, 5) });
  const balls = new Solid();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; balls.with(M.T(Math.cos(a) * 52.5, Math.sin(a) * 52.5, 0), () => balls.sphere(9, { seg: 24, rings: 12 })); }
  add('balls', balls, { fill: accent, cap: { fill: accent, hatch: 0 } });
  return { parts, box: [-75, -75, -15, 75, 75, 15] };
}
export function poseBearing(T, a) {
  for (const p of T.parts) { if (p.name === 'inner') p.m = M.RZ(a); if (p.name === 'balls') p.m = M.RZ(a * 0.4); }
}

/**
 * A flanged ball valve (pipe along x, stem along y): the body with its chamber, the ball with
 * its bore (the accent), two seat rings, the stem in its gland nut, the lever. turn 0 open, 1
 * shut (the lever and the ball a quarter turn on).
 */
export function valve({ accent = '#e5461c' } = {}) {
  const { parts, add } = kitOf();
  const body = new Solid();
  lathX(body, [[22, -120], [58, -120], [58, -104], [40, -104], [40, -48], [46, -38], [48, -20], [48, 20], [46, 38], [40, 48], [40, 104], [58, 104], [58, 120], [22, 120], [22, 40], [35, 33], [37.5, 0], [35, -33], [22, -40]], { seg: 128 });
  for (const x of [-120.03, 120.03]) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i / 4) * TAU; body.with(M.mul(M.T(x, Math.cos(a) * 48, Math.sin(a) * 48), M.RY(Math.PI / 2)), () => body.ring(6, { n: 24, cls: 1 })); }
  body.lathe([[9, 42], [22, 42], [22, 62], [9, 62]], { seg: 64 });
  add('body', body, { cap: hatch(45, 6) });
  const ball = new Solid(), R = 34, rb = 20, xb = Math.sqrt(R * R - rb * rb), bp = [[rb, -xb]];
  for (let i = 1; i < 16; i++) { const x = -xb + (2 * xb * i) / 16; bp.push([Math.sqrt(R * R - x * x), x]); }
  bp.push([rb, xb]);
  lathX(ball, bp, { seg: 96 });
  add('ball', ball, { fill: accent, cap: { fill: accent, hatch: 45, gap: 5, ink: '#7a2410' } });
  const seat = new Solid();
  for (const s of [-1, 1]) lathX(seat, [[21, s * 26], [33, s * 26], [33, s * 35], [21, s * 35]], { seg: 96 });
  add('seat', seat, { cap: hatch(-45, 3.5, { cross: true }) });
  const stem = new Solid();
  stem.with(M.T(0, 26, 0), () => stem.cyl(8, 62, { seg: 32 }));
  add('stem', stem, { cut: false });
  const gland = new Solid();
  gland.with(UP, () => gland.extrude(hexagon(30), { holes: [circle(8.1, 32)], z0: 62, z1: 73 }));
  add('gland', gland, { cut: false });
  const lever = new Solid();
  lever.with(M.T(62, 84, 0), () => lever.rbox(132, 7, 20, 2.5));
  lever.with(M.T(112, 84, 0), () => lever.weight(1, () => lever.rbox(48, 13, 26, 5)));
  lever.with(UP, () => lever.extrude(hexagon(16), { z0: 87.5, z1: 95 }));
  add('lever', lever, { cut: false });
  return { parts, box: [-120, -58, -58, 140, 96, 58], order: ['body', 'ball', 'seat', 'stem', 'gland', 'lever'], count: { seat: 2 } };
}
export function poseValve(T, turn) {
  const a = turn * Math.PI / 2;
  for (const p of T.parts) { if (p.name === 'ball' || p.name === 'stem' || p.name === 'lever' ) p.m = M.RY(a); }
}
