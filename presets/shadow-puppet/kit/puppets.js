/**
 * shadow-puppet pieces: what the carver cuts. People in profile hung from rivets (head, torso,
 * arms in two pieces and a hand, legs or the two halves of a robe), animals, trees, houses,
 * hills, water, boats, clouds, a moon and the carved strip the puppets walk on. Everything is
 * built with leather() from lamp.js in its own units (a person is about 100 tall) at the px
 * scale it is shown at, so a piece is cut once per scene and then only placed.
 *
 * No piece copies a known puppet: the people are ordinary people of no tradition's cast (an
 * elder, a weaver, a farmer, a fisher, a child), dressed in invented robes and carved in
 * invented patterns.
 */
import { leather, rig, DYE, spline, lcg, TAU, lerp } from './lamp.js';

// ---------------------------------------------------------------- geometry helpers

/** A band `w` wide along the open polyline `pts` (smoothed), as a closed outline. */
export function band(pts, w, { smooth = true, taper = 0, step = 0.6 } = {}) {
  const q = smooth ? spline(pts, false, step) : pts;
  const L = [], R = [];
  for (let i = 0; i < q.length; i++) {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const t = i / (q.length - 1), hw = (w / 2) * (1 - taper * t);
    L.push([q[i][0] - (dy / d) * hw, q[i][1] + (dx / d) * hw]);
    R.push([q[i][0] + (dy / d) * hw, q[i][1] - (dx / d) * hw]);
  }
  return [...L, ...R.reverse()];
}

/** One round of corner cutting: a cut edge with its corners eased, not rounded off. */
export function chaikin(pts) {
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Moves every point by (dx, dy) and scales it by k about the origin. */
export const shift = (pts, dx = 0, dy = 0, k = 1) => pts.map(([x, y]) => [x * k + dx, y * k + dy]);
/** Mirrors points left to right about x = 0. */
export const mirror = pts => pts.map(([x, y]) => [-x, y]);

// ---------------------------------------------------------------- people

/**
 * Palettes for people: robe, trim, under (sleeve linings, trousers), hat. Invented, as a troupe
 * would dye a new set; pass your own.
 */
export const DRESS = {
  elder: { robe: DYE.crimson, trim: DYE.green, under: DYE.ochre, hat: DYE.black },
  weaver: { robe: DYE.teal, trim: DYE.red, under: DYE.ochre, hat: DYE.black },
  farmer: { robe: DYE.blue, trim: DYE.ochre, under: DYE.hide, hat: DYE.hide },
  fisher: { robe: DYE.green, trim: DYE.red, under: DYE.blue, hat: DYE.hide },
  child: { robe: DYE.red, trim: DYE.ochre, under: DYE.green, hat: DYE.black },
};

/** The head in profile, facing right, pivot at the neck: a hollow face (light through it, a thin profile left), an eye and a brow left standing. */
function head({ k, seed, hat, kind, beard, hair = DYE.black }) {
  return leather(P => {
    const profile = [
      [-1.9, 1.2], [-2.1, -2.4], [-4.4, -5.2], [-6.2, -9.0], [-6.5, -13.0], [-5.7, -16.2], [-3.4, -18.4], [0.6, -19.2], [3.6, -17.8],
      [5.0, -15.5], [5.6, -13.3], [6.0, -11.8], [5.55, -10.7], [7.5, -8.3], [6.05, -7.5], [6.15, -6.7], [5.6, -6.1], [5.95, -5.35], [5.0, -4.2], [3.1, -2.7], [2.3, 1.2],
    ];
    P.body(profile, { dye: DYE.hide });
    // hair at the back of the head, and the ear
    P.dye([[-2.1, -2.4], [-4.4, -5.2], [-6.2, -9.0], [-6.5, -13.0], [-5.7, -16.2], [-3.0, -16.6], [1.4, -15.0], [0.4, -12.6], [-0.3, -9.0], [-0.6, -5.8], [-1.0, -3.2]], hair);
    P.line([[-0.2, -9.6], [0.8, -10.1], [1.5, -8.8], [1.1, -7.3], [0.2, -7.0]], { w: 0.45 });
    // the hollow face: a hole that leaves only the profile, the eye and the brow
    P.cut.hole([[4.3, -4.9], [5.0, -5.5], [4.9, -6.15], [5.35, -6.7], [5.2, -7.45], [6.3, -8.3], [4.85, -10.4], [5.15, -11.8], [4.75, -13.3], [4.2, -14.7], [1.8, -14.6], [1.4, -12.5], [2.2, -11.0], [2.2, -6.4], [2.9, -3.8], [3.6, -3.9]], { free: true });
    P.line([[2.7, -10.0], [3.5, -10.35], [4.5, -10.2], [5.0, -9.75]], { w: 0.6 });
    P.cut.keep([[2.7, -10.0], [3.5, -10.35], [4.5, -10.2], [5.0, -9.75]], { w: 0.75 });
    P.line([[2.4, -11.5], [3.6, -12.2], [5.15, -12.0]], { w: 0.55 });
    P.cut.keep([[2.4, -11.5], [3.6, -12.2], [5.15, -12.0]], { w: 0.7 });
    // the eye's pupil and the line of the mouth
    P.cut.keep([[4.25, -10.05], [4.6, -9.9]], { w: 0.9 });
    P.line([[4.25, -10.05], [4.6, -9.9]], { w: 0.95 });
    if (kind === 'elder') {
      // a soft cap with a band, two ribbons hanging behind
      P.body([[-5.9, -15.4], [-5.2, -19.4], [-1.2, -21.6], [3.2, -20.4], [5.4, -16.8], [4.6, -15.1], [-1.0, -15.9]], { dye: hat, edge: 0.6 });
      P.dye(band([[-5.9, -16.4], [-0.8, -17.0], [5.0, -16.0]], 1.3), DYE.red);
      P.cut.dots([[-5.0, -16.6], [-0.8, -17.1], [4.4, -16.1]], { gap: 1.25, r: 0.32 });
      P.cut.crescents([[-3.8, -19.6], [-0.8, -20.6], [2.6, -19.6]], { gap: 1.9, r: 0.7 });
      P.body(band([[-5.2, -16.8], [-8.6, -12.0], [-10.4, -4.0], [-11.2, 2.0]], 1.8, { taper: 0.2 }), { dye: hat });
      P.body(band([[-4.8, -16.2], [-7.2, -11.5], [-8.0, -5.5], [-8.4, -1.0]], 1.5, { taper: 0.2 }), { dye: hat });
      P.cut.dots([[-8.3, -12.4], [-10.0, -4.4]], { gap: 1.6, r: 0.3 });
    } else if (kind === 'weaver') {
      // hair gathered high, a long pin, a carved flower
      P.body([[-6.4, -12.5], [-7.6, -17.5], [-5.8, -21.4], [-2.0, -22.4], [1.2, -20.4], [0.6, -17.6], [-3.4, -16.2]], { dye: hair });
      P.body(band([[-9.8, -19.8], [-4.0, -19.0], [3.4, -21.4]], 0.8), { dye: DYE.ochre });
      P.body([[-1.0, -22.6], [1.6, -24.6], [3.6, -22.8], [2.0, -20.6], [-0.2, -20.8]], { dye: DYE.red });
      P.cut.at(1.3, -22.6, { kind: 'flower', r: 1.6 });
      P.cut.crescents([[-6.6, -14.4], [-6.6, -18.6], [-3.6, -21.2]], { gap: 1.7, r: 0.6 });
    } else if (kind === 'child') {
      P.body([[-5.8, -13.6], [-6.6, -17.6], [-4.2, -20.4], [-1.2, -20.2], [0.6, -18.0], [-1.6, -16.0]], { dye: hair });
      P.body([[-1.4, -20.0], [0.2, -23.0], [2.6, -22.2], [1.4, -19.0]], { dye: hair });
    } else {
      // a wide hat of split cane, carved in a weave
      const hatPts = [[-12.8, -14.2], [-4.6, -21.6], [0.4, -24.2], [5.6, -21.4], [13.6, -14.4], [12.8, -13.2], [0.4, -15.6], [-12.2, -13.1]];
      P.body(hatPts, { dye: hat, edge: 0.6 });
      P.dye(band([[-12.4, -13.9], [0.4, -15.4], [13.2, -13.9]], 1.4, { smooth: false }), DYE.ochre);
      P.cut.field([[-9.0, -15.6], [-4.4, -20.2], [0.4, -22.4], [5.2, -20.2], [10.0, -15.8], [0.4, -17.2]], { pattern: 'lattice', gap: 1.9, r: 0.36 });
      P.line([[-4.6, -21.6], [0.4, -15.6]], { w: 0.4, smooth: false });
      P.line([[5.6, -21.4], [0.4, -15.6]], { w: 0.4, smooth: false });
      P.line([[1.0, -14.8], [2.6, -9.4], [3.4, -4.6]], { w: 0.35, alpha: 0.7 });
    }
    if (beard) {
      P.body([[4.6, -4.7], [5.7, -3.6], [6.1, 0.0], [5.6, 4.0], [4.6, 8.6], [3.6, 5.0], [2.6, 0.8], [2.6, -3.0]], { dye: hair, edge: 0.5 });
      for (const x of [3.3, 4.1, 4.9]) P.cut.groove([[x, -2.6], [x + 0.1, 1.5], [x - 0.3, 5.0]], { w: 0.35 });
      P.body(band([[5.6, -7.25], [7.0, -6.8], [8.2, -5.4]], 0.7, { taper: 0.6 }), { dye: hair });
    }
  }, { scale: k, seed: `${seed}-head`, margin: 0.9, keyline: 0.38 });
}

/** A hand, pivot at the wrist, fingers together, the thumb up: holds a rod at `grip`. */
function hand({ k, seed, dye = DYE.hide }) {
  return leather(P => {
    P.body([[-1.5, -0.6], [1.6, -0.8], [2.6, 1.2], [3.6, 0.6], [4.2, 1.4], [2.8, 3.0], [2.4, 5.6], [1.2, 6.4], [-0.6, 5.8], [-1.6, 3.0]], { dye });
    P.line([[-0.2, 3.4], [1.6, 3.6]], { w: 0.3, alpha: 0.6 });
    P.line([[-0.3, 4.6], [1.4, 4.9]], { w: 0.3, alpha: 0.6 });
  }, { scale: k, seed: `${seed}-hand`, margin: 0.5, keyline: 0.34 });
}

/** The torso: a robe's top or a jacket, facing right, pivot at the hip. */
function torso({ k, seed, d, kind }) {
  const long = kind === 'elder' || kind === 'weaver';
  const out = long
    ? [[-0.6, -38.2], [-3.8, -36.4], [-6.4, -31.0], [-6.9, -20.0], [-6.3, -8.0], [-5.8, -0.5], [6.2, -0.5], [6.7, -9.0], [7.5, -19.0], [7.8, -27.0], [6.4, -33.4], [3.7, -37.0], [2.4, -38.5]]
    : [[-0.6, -38.2], [-3.6, -36.4], [-6.2, -31.0], [-6.6, -18.0], [-6.9, -5.0], [-7.6, 3.6], [7.4, 3.6], [6.5, -6.0], [6.9, -19.0], [7.1, -27.0], [6.0, -33.4], [3.5, -37.0], [2.4, -38.5]];
  return leather(P => {
    P.body(out, { dye: d.robe });
    // the crossed opening of the robe, a band of the trim colour with carved dots
    const open = long ? [[2.6, -37.6], [4.2, -31.0], [6.2, -24.0], [7.0, -18.5]] : [[2.6, -37.6], [3.6, -30.0], [4.4, -18.0], [4.8, 3.0]];
    P.dye(band(open, 2.4), d.trim, { edge: 0.3 });
    P.cut.dots(open, { gap: 1.35, r: 0.36 });
    P.dye([[-0.6, -38.2], [2.4, -38.5], [3.0, -36.0], [0.8, -35.0], [-2.4, -36.0]], d.under);
    // the body of the robe: an open field of flowers carved through it
    const field = long ? [[-5.4, -31.0], [2.2, -33.0], [4.2, -26.0], [5.6, -12.0], [-5.6, -9.5], [-6.0, -20.0]] : [[-5.2, -31.0], [2.0, -33.0], [3.0, -22.0], [3.2, -9.0], [-5.6, -8.0], [-5.8, -20.0]];
    P.cut.field(field, { pattern: long ? 'flowers' : 'diamonds', gap: long ? 5.4 : 3.4, r: long ? 2.2 : 1.0 });
    // the sash
    const sash = long ? [[-6.4, -5.6], [0.0, -5.2], [6.6, -5.7]] : [[-6.9, -3.8], [0.0, -3.4], [6.6, -3.9]];
    P.dye(band(sash, 3.2), long ? DYE.black : d.trim, { edge: 0.3 });
    P.cut.stamps(sash, { kind: 'diamond', gap: 1.9, r: 0.8, turn: 0 });
    if (!long) { P.cut.dots([[-7.0, 2.2], [0.0, 2.4], [7.0, 2.2]], { gap: 1.4, r: 0.35 }); P.line([[-7.3, 0.8], [7.0, 0.8]], { w: 0.35 }); }
    P.joint(-0.5, -31.5, 0.95);
    P.joint(0.0, -1.0, 0.95);
  }, { scale: k, seed: `${seed}-torso`, margin: 1.3, keyline: 0.34 });
}

/** One half of a long robe, hanging from the hip (pivot), with the shoe peeping under its hem. */
function skirt({ k, seed, d, front }) {
  return leather(P => {
    const out = [[-5.8, 0.0], [6.2, 0.0], [7.0, 10.0], [8.3, 24.0], [9.8, 36.0], [10.8, 41.0], [4.2, 42.2], [-3.0, 41.8], [-6.6, 40.6], [-6.7, 28.0], [-6.4, 12.0]];
    P.body(out);
    P.dye(out, front ? d.robe : d.robe);
    P.body([[4.6, 41.0], [11.4, 40.8], [13.9, 42.0], [13.0, 44.0], [5.0, 44.2]], { dye: DYE.black, smooth: false, edge: 0.5 });
    const hem = [[-6.4, 37.8], [2.0, 38.4], [10.4, 38.0]];
    P.dye(band(hem, 3.6), d.trim, { edge: 0.3 });
    P.cut.crescents(hem, { gap: 2.0, r: 0.85, turn: 0 });
    for (const [a, b] of [[-2.0, -3.4], [1.8, 2.6], [5.0, 7.6]]) P.line([[a, 3.0], [b, 35.5]], { w: 0.35, alpha: 0.75, smooth: false });
    P.cut.field([[-5.6, 4.0], [5.6, 4.0], [7.4, 20.0], [8.2, 34.0], [-5.8, 34.0], [-5.6, 20.0]], { pattern: front ? 'petals' : 'dots', gap: front ? 3.7 : 3.0, r: front ? 1.4 : 0.65 });
    P.joint(0, 0, 0.95);
  }, { scale: k, seed: `${seed}-skirt${front ? 'f' : 'b'}`, margin: 1.2, keyline: 0.34 });
}

/** A leg in trousers in two pieces: the thigh (pivot at the hip) and the shin with its foot (pivot at the knee). */
function thigh({ k, seed, d }) {
  return leather(P => {
    const out = [[-4.0, -1.0], [4.2, -1.0], [4.4, 10.0], [3.4, 21.8], [-3.1, 21.8], [-4.1, 10.0]];
    P.body(out, { dye: d.under });
    P.cut.field([[-3.0, 1.5], [3.2, 1.5], [3.0, 18.0], [-2.6, 18.0]], { pattern: 'crescents', gap: 2.9, r: 1.0 });
    P.joint(0, 0, 0.9);
    P.joint(0, 20.5, 0.85);
  }, { scale: k, seed: `${seed}-thigh`, margin: 1.0, keyline: 0.32 });
}
function shin({ k, seed, d }) {
  return leather(P => {
    P.body([[-2.9, -1.4], [3.0, -1.4], [2.8, 11.6], [-3.1, 11.6]], { dye: d.under });
    P.dye(band([[-3.2, 10.2], [3.1, 10.2]], 2.6, { smooth: false }), d.trim, { edge: 0.3 });
    P.cut.dots([[-2.4, 10.2], [2.6, 10.2]], { gap: 1.25, r: 0.33, smooth: false });
    P.body([[-2.6, 11.4], [2.6, 11.4], [2.5, 17.4], [6.4, 18.2], [8.2, 19.6], [7.4, 20.8], [-3.0, 20.8], [-2.9, 16.0]], { dye: DYE.black });
    P.cut.field([[-2.0, 1.0], [2.2, 1.0], [2.0, 8.4], [-2.2, 8.4]], { pattern: 'dots', gap: 2.2, r: 0.5 });
  }, { scale: k, seed: `${seed}-shin`, margin: 0.9, keyline: 0.32 });
}

/** An arm: the upper arm (pivot at the shoulder) and the forearm with its sleeve (pivot at the elbow). */
function upperArm({ k, seed, d, wide }) {
  return leather(P => {
    P.body([[-3.2, -1.6], [2.9, -2.0], [3.6, 8.0], [3.6, 15.8], [-3.4, 16.4], [-3.8, 8.0]], { dye: d.robe });
    P.dye(band([[-3.6, 13.6], [3.6, 13.2]], 2.4, { smooth: false }), d.trim, { edge: 0.3 });
    P.cut.field([[-2.6, 0.6], [2.4, 0.6], [2.6, 11.4], [-2.8, 11.4]], { pattern: wide ? 'petals' : 'diamonds', gap: wide ? 3.3 : 2.7, r: wide ? 1.25 : 0.8 });
    P.joint(0, 0, 0.85);
    P.joint(0.1, 15.0, 0.8);
  }, { scale: k, seed: `${seed}-upper`, margin: 1.0, keyline: 0.32 });
}
function foreArm({ k, seed, d, wide }) {
  return leather(P => {
    if (wide) {
      const out = [[-2.9, -1.4], [2.9, -1.4], [4.0, 6.0], [6.2, 12.6], [7.0, 16.2], [2.2, 15.0], [-1.8, 15.2], [-5.6, 17.6], [-7.6, 15.6], [-4.6, 7.0]];
      P.body(out, { dye: d.robe });
      const cuff = [[-6.6, 15.6], [-2.0, 13.6], [2.4, 13.4], [6.2, 14.4]];
      P.dye(band(cuff, 2.8), d.under, { edge: 0.3 });
      P.cut.crescents(cuff, { gap: 1.7, r: 0.7 });
      P.cut.field([[-2.0, 0.8], [2.2, 0.8], [3.8, 8.0], [-4.0, 9.0]], { pattern: 'petals', gap: 3.3, r: 1.25 });
    } else {
      P.body([[-2.6, -1.4], [2.6, -1.4], [2.4, 12.6], [-2.4, 12.6]], { dye: d.robe });
      P.dye(band([[-2.6, 11.4], [2.6, 11.4]], 2.4, { smooth: false }), d.trim, { edge: 0.3 });
      P.cut.field([[-1.8, 0.8], [1.8, 0.8], [1.8, 9.4], [-1.8, 9.4]], { pattern: 'diamonds', gap: 2.6, r: 0.75 });
    }
    P.joint(0, 0, 0.8);
  }, { scale: k, seed: `${seed}-fore`, margin: 0.9, keyline: 0.32 });
}

/**
 * A person, facing right: `kind` elder (long robe, wide sleeves, cap, beard), weaver (long
 * robe, hair up with a pin), farmer or fisher (jacket, trousers, a wide hat), child (smaller,
 * jacket and trousers). Built at `k` px per unit; a grown person stands about 100 units from
 * sole to crown, the root (hip) 41 units above the soles. Grips: neck (main rod), hand (near
 * hand), hand2 (far hand).
 */
export function person({ k, seed = 'person', kind = 'elder', dress = null, beard = null } = {}) {
  const d = dress || DRESS[kind] || DRESS.elder;
  const long = kind === 'elder' || kind === 'weaver';
  const pieces = {
    head: head({ k, seed, hat: d.hat, kind, beard: beard ?? kind === 'elder' }),
    torso: torso({ k, seed, d, kind }),
    up: upperArm({ k, seed, d, wide: long }),
    fore: foreArm({ k, seed, d, wide: long }),
    hand: hand({ k, seed }),
  };
  const nodes = [{ name: 'torso', piece: pieces.torso, grips: { neck: [1.6, -33.0] } }];
  if (long) {
    const sf = skirt({ k, seed, d, front: true }), sb = skirt({ k, seed, d, front: false });
    nodes.push({ name: 'legB', piece: sb, parent: 'torso', at: [0, -1.0] }, { name: 'legF', piece: sf, parent: 'torso', at: [0, -1.0] });
  } else {
    const th = thigh({ k, seed, d }), sh = shin({ k, seed, d });
    nodes.push(
      { name: 'legB', piece: th, parent: 'torso', at: [0, -1.0] }, { name: 'shinB', piece: sh, parent: 'legB', at: [0, 20.5] },
      { name: 'legF', piece: th, parent: 'torso', at: [0, -1.0] }, { name: 'shinF', piece: sh, parent: 'legF', at: [0, 20.5] },
    );
  }
  nodes.push(
    { name: 'upB', piece: pieces.up, parent: 'torso', at: [-0.5, -31.5], angle: 0.15 },
    { name: 'foreB', piece: pieces.fore, parent: 'upB', at: [0.1, 15.0], angle: -0.25 },
    { name: 'handB', piece: pieces.hand, parent: 'foreB', at: long ? [0.3, 14.6] : [0, 12.4], grips: { hand2: [0.6, 3.0] } },
    { name: 'head', piece: pieces.head, parent: 'torso', at: [1.2, -36.2] },
    { name: 'upF', piece: pieces.up, parent: 'torso', at: [-0.5, -31.5], angle: -0.1 },
    { name: 'foreF', piece: pieces.fore, parent: 'upF', at: [0.1, 15.0], angle: -0.35 },
    { name: 'handF', piece: pieces.hand, parent: 'foreF', at: long ? [0.3, 14.6] : [0, 12.4], grips: { hand: [0.6, 3.0] } },
  );
  const R = rig(nodes);
  R.long = long;
  R.k = k;
  // from the hip (the root) down to the soles
  R.stand = long ? 43.2 : 40.3;
  return R;
}

/**
 * Angles for a walk at phase `p` (radians; 2π a stride pair) and `amount` 0–1: the legs or the
 * robe's halves swing, the shins trail, the far arm swings back against the near leg.
 */
export function gait(R, p, amount = 1) {
  const s = Math.sin(p), c = Math.cos(p);
  const a = {};
  if (R.long) { a.legF = 0.16 * s * amount; a.legB = -0.16 * s * amount; }
  else {
    a.legF = 0.42 * s * amount; a.legB = -0.42 * s * amount;
    a.shinF = -Math.max(0, -c) * 0.55 * amount - 0.05; a.shinB = -Math.max(0, c) * 0.55 * amount - 0.05;
  }
  a.upB = -0.22 * s * amount;
  a.torso = 0.035 * amount;
  return a;
}
/** How far the body bobs (units, up is negative) at walk phase `p`. */
export const bobAt = (p, amount = 1) => -0.9 * Math.abs(Math.sin(p)) * amount;

// ---------------------------------------------------------------- scenery

/** A lobed outline round (x, y): radius r, `n` lobes `depth` deep, squashed by `sq`. */
export function lobes(x, y, r, { n = 7, depth = 0.12, sq = 0.82, turn = 0 } = {}) {
  const out = [];
  const m = n * 6;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU + turn;
    const rr = r * (1 + depth * Math.pow(Math.abs(Math.sin((a - turn) * n / 2)), 0.6) - depth * 0.5);
    out.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * sq]);
  }
  return out;
}

/**
 * A tree, about 100 units tall, its foot at (0, 0): a dark trunk with bark cut in slits,
 * branches, and a crown of lobed clusters whose leaves are carved through. `kind`: 'round'
 * (green clusters), 'blossom' (crimson flowers cut in pale clusters), 'autumn' (ochre and red).
 */
export function tree({ k, seed = 'tree', kind = 'round', lean = 0, h = 100 } = {}) {
  const r = lcg(seed);
  const s = h / 100;
  const leaf = kind === 'blossom' ? DYE.thin : kind === 'autumn' ? DYE.ochre : DYE.green;
  const leaf2 = kind === 'blossom' ? DYE.hide : kind === 'autumn' ? DYE.red : DYE.teal;
  return leather(P => {
    const L = lean * 10;
    const trunk = [[-8, 0], [-5.4, -12], [-4.0, -28], [-5.0, -40], [-10, -49], [-15, -53], [-8.5, -50.5], [-2.0, -46], [L, -60], [2.4, -47], [9, -51.5], [15, -53.5], [9.5, -48], [4.2, -40], [4.0, -27], [5.8, -12], [9, 0]].map(([x, y]) => [x * s, y * s]);
    P.body(trunk, { dye: DYE.black });
    for (let i = 0; i < 7; i++) {
      const y0 = -4 - i * 6.5 + r() * 2, x0 = -3 + r() * 5;
      P.cut.groove([[x0 * s, y0 * s], [(x0 + 0.6) * s, (y0 - 3.6) * s], [(x0 + 0.2) * s, (y0 - 6.0) * s]], { w: 0.8 * s });
    }
    // branches out to the clusters
    const clusters = [[-24, -60, 17], [0, -76, 21], [24, -62, 18], [-13, -86, 14], [15, -88, 15], [-33, -74, 11], [34, -76, 11]];
    for (const [cx, cy] of clusters) P.body(band([[L * s * 0.5, -50 * s], [(cx * 0.55 + L * 0.3) * s, (cy * 0.45 - 30) * s], [cx * 0.9 * s, (cy * 0.92) * s]], 3.2 * s, { taper: 0.55 }), { dye: DYE.black });
    clusters.forEach(([cx, cy, cr], i) => {
      const pts = lobes(cx * s, cy * s, cr * s, { n: 7 + (i % 3), depth: 0.16, sq: 0.8, turn: r() * TAU });
      P.body(pts, { dye: i % 2 ? leaf2 : leaf });
      P.line(lobes(cx * s, cy * s, cr * 0.72 * s, { n: 6, depth: 0.1, sq: 0.8 }).concat([lobes(cx * s, cy * s, cr * 0.72 * s, { n: 6, depth: 0.1, sq: 0.8 })[0]]), { w: 0.35 * s, alpha: 0.55, smooth: false });
      if (kind === 'blossom') {
        P.cut.field(pts, { pattern: 'flowers', gap: 6.2 * s, r: 2.4 * s });
        for (let j = 0; j < 5; j++) { const a = r() * TAU, d = r() * cr * 0.6; P.dye(lobes((cx + Math.cos(a) * d) * s, (cy + Math.sin(a) * d * 0.8) * s, 2.2 * s, { n: 5, depth: 0.5, sq: 1 }), DYE.crimson); }
      } else P.cut.field(pts, { pattern: 'petals', gap: 4.4 * s, r: 1.8 * s, angle: r() });
    });
  }, { scale: k, seed, margin: 1.3 * s, keyline: 0.42 * s });
}

/**
 * A house, `w` units wide (default 100), its floor at y = 0, centred: a stepped base, posts, a
 * wall of hide with a lattice window and a door, a dark roof of carved tiles with upturned eaves.
 */
export function house({ k, seed = 'house', w = 100, roof = DYE.black, wall = DYE.hide, trim = DYE.crimson, door = true } = {}) {
  const s = w / 100;
  return leather(P => {
    const S = pts => pts.map(([x, y]) => [x * s, y * s]);
    // base and steps
    P.body(S([[-46, 0], [-46, -6], [46, -6], [46, 0]]), { dye: DYE.black, smooth: false });
    P.cut.stamps(S([[-42, -3], [42, -3]]), { kind: 'diamond', gap: 4.2 * s, r: 1.5 * s, smooth: false });
    // the wall
    P.body(S([[-40, -6], [-40, -46], [40, -46], [40, -6]]), { dye: wall, smooth: false });
    // posts
    for (const x of [-40, -14, 14, 40]) P.dye(S([[x - 2.6, -6], [x - 2.6, -46], [x + 2.6, -46], [x + 2.6, -6]]), trim, { smooth: false, edge: 0.3 });
    // a lattice window either side, a door in the middle
    for (const x of [-27, 27]) {
      P.dye(S([[x - 9.5, -15], [x - 9.5, -38], [x + 9.5, -38], [x + 9.5, -15]]), DYE.black, { smooth: false });
      P.cut.field(S([[x - 8, -16.5], [x - 8, -36.5], [x + 8, -36.5], [x + 8, -16.5]]), { pattern: 'lattice', gap: 3.4 * s, r: 1.15 * s, smooth: false });
    }
    if (door) {
      P.dye(S([[-10, -6], [-10, -38], [10, -38], [10, -6]]), DYE.crimson, { smooth: false, edge: 0.3 });
      P.line(S([[0, -7], [0, -37]]), { w: 0.6 * s, smooth: false });
      for (const x of [-5, 5]) { P.cut.field(S([[x - 3.5, -31], [x - 3.5, -35.5], [x + 3.5, -35.5], [x + 3.5, -31]]), { pattern: 'dots', gap: 1.8 * s, r: 0.5 * s, smooth: false }); P.cut.at(x * s, -20 * s, { kind: 'flower', r: 3.0 * s }); }
    }
    P.dye(S([[-40, -46], [40, -46], [40, -42], [-40, -42]]), trim, { smooth: false });
    P.cut.dots(S([[-38, -44], [38, -44]]), { gap: 2.2 * s, r: 0.55 * s, smooth: false });
    // the roof: carved tiles, eaves turned up at the ends, a ridge with curled ends
    const roofPts = S([[-63, -40], [-55, -44], [-42, -45.6], [0, -46.2], [42, -45.6], [55, -44], [63, -40], [57, -48.6], [45, -52.4], [35, -61], [32, -66], [-32, -66], [-35, -61], [-45, -52.4], [-57, -48.6]]);
    P.body(roofPts, { dye: roof });
    P.cut.field(S([[-50, -48.2], [-40, -52], [-31, -62], [31, -62], [40, -52], [50, -48.2], [30, -48.6], [-30, -48.6]]), { pattern: 'scales', gap: 3.8 * s, r: 1.6 * s });
    P.body(S([[-34, -64], [34, -64], [36, -69], [-36, -69]]), { dye: roof, smooth: false });
    P.dye(band(S([[-34, -66.5], [34, -66.5]]), 2.2 * s, { smooth: false }), trim);
    P.body(S([[-36, -69], [-41, -74], [-38.5, -78], [-35, -75], [-37.5, -73], [-33, -69]]), { dye: roof });
    P.body(S([[36, -69], [41, -74], [38.5, -78], [35, -75], [37.5, -73], [33, -69]]), { dye: roof });
    P.dye(band(S([[-61, -42.5], [-50, -47.5], [-36, -54.5]]), 2.2 * s), trim);
    P.dye(band(S([[61, -42.5], [50, -47.5], [36, -54.5]]), 2.2 * s), trim);
  }, { scale: k, seed, margin: 1.0 * s, keyline: 0.42 * s });
}

/**
 * A range of rocky hills, `w` wide, its foot at y = 0 from -w/2 to w/2: craggy peaks whose
 * faces are cut into ledges (each ledge a band of its own dye with a carved lip of crescents),
 * cracks cut as grooves, a few small pines on the crests.
 */
export function hills({ k, seed = 'hills', w = 200, h = 60, peaks = 3, colours = [DYE.teal, DYE.green, DYE.ochre], pines = true } = {}) {
  const r = lcg(seed);
  return leather(P => {
    const tops = [];
    for (let i = 0; i < peaks; i++) tops.push([-w / 2 + (w * (i + 0.5)) / peaks + (r() - 0.5) * (w / peaks) * 0.3, -h * (0.62 + 0.38 * r())]);
    // a craggy ridge: each peak climbs in ledges to a broken crown and steps down again
    // the ends come down to the foot, so a strip that ends on the screen has a finished edge
    const ridge = [[-w / 2, -h * 0.01], [-w / 2 + 2.2, -h * 0.07], [-w / 2 + 4.5, -h * 0.15]];
    tops.forEach(([x, y], i) => {
      const half = (w / peaks) * 0.44;
      if (i) ridge.push([(tops[i - 1][0] + x) / 2, Math.max(tops[i - 1][1], y) * 0.36]);
      const steps = 3;
      for (let j = 0; j < steps; j++) {
        const f = j / steps, g = (j + 1) / steps;
        const xa = x - half * (1 - f) * 0.9, ya = y * (0.38 + 0.6 * f);
        ridge.push([xa, ya], [xa + half * 0.12 * (1 - f), ya - h * 0.015], [x - half * (1 - g) * 0.9 - half * 0.05, y * (0.38 + 0.6 * g) + h * 0.02]);
      }
      ridge.push([x - half * 0.08, y * 1.0], [x - half * 0.02, y * 0.96], [x + half * 0.04, y * 1.02], [x + half * 0.1, y * 0.97]);
      for (let j = steps - 1; j >= 0; j--) {
        const f = j / steps;
        const xa = x + half * (1 - f) * 0.85, ya = y * (0.4 + 0.58 * f);
        ridge.push([xa - half * 0.1, ya - h * 0.01], [xa, ya + h * 0.02]);
      }
    });
    ridge.push([w / 2 - 4.5, -h * 0.15], [w / 2 - 2.2, -h * 0.07], [w / 2, -h * 0.01]);
    const crest = chaikin(chaikin(ridge));
    P.body([[-w / 2, 0], ...crest, [w / 2, 0]], { dye: colours[0], smooth: false });
    // ledges: the crest lowered, each lip carved with crescents, the face below in the next dye
    for (let b = 1; b <= 3; b++) {
      const f = b * 0.23;
      const lower = crest.map(([x, y], i) => [x, y * (1 - f) + h * 0.015 + Math.sin(i * 0.21 + b) * 0.8]);
      P.dye([[-w / 2, 0], ...lower, [w / 2, 0]], colours[b % colours.length], { smooth: false, edge: 0.34 });
      P.cut.crescents(lower.map(([x, y]) => [x, y + 2.4]), { gap: 3.0, r: 1.05, smooth: false, turn: Math.PI });
    }
    // swirls in the rock and cracks down the faces
    tops.forEach(([x, y]) => {
      for (let c = 0; c < 3; c++) P.cut.at(x + (r() - 0.5) * (w / peaks) * 0.45, y * (0.62 - c * 0.17), { kind: 'swirl', r: 1.8 + r() * 0.8, turn: r() * TAU });
      for (let c = 0; c < 4; c++) {
        const x0 = x + (r() - 0.5) * (w / peaks) * 0.5, y0 = y * (0.75 - c * 0.12);
        P.cut.groove([[x0, y0], [x0 + (r() - 0.5) * 3, y0 + 3.5], [x0 + (r() - 0.5) * 4, y0 + 7]], { w: 0.55 });
      }
    });
    P.cut.dots(crest.map(([x, y]) => [x, y + 2.2]), { gap: 2.1, r: 0.45, smooth: false });
    if (pines) tops.forEach(([x, y], i) => {
      if (i % 2) return;
      for (const dx of [-4.5, 3.5]) {
        const px = x + dx, py = y + 1.6 + Math.abs(dx) * 0.25;
        P.body([[px - 0.6, py + 1], [px - 0.6, py - 9], [px + 0.6, py - 9], [px + 0.6, py + 1]], { dye: DYE.black, smooth: false });
        for (let t = 0; t < 3; t++) P.body([[px - 4.2 + t * 0.9, py - 2.5 - t * 3], [px, py - 6 - t * 3], [px + 4.2 - t * 0.9, py - 2.5 - t * 3]], { dye: DYE.black, smooth: false });
      }
    });
  }, { scale: k, seed, margin: 1.2, keyline: 0.4 });
}

/**
 * A strip of water `w` wide and `h` deep, its crest line at y = 0: curling wave tops with a swirl
 * cut in each, carved wave lines below. Drawn twice, sliding against itself, it moves.
 */
export function water({ k, seed = 'water', w = 240, h = 16, period = 16, colour = DYE.teal, colour2 = DYE.blue } = {}) {
  return leather(P => {
    const top = [];
    for (let x = -w / 2; x <= w / 2 + 0.01; x += 1) {
      const ph = (((x + w / 2) % period) + period) % period / period;
      top.push([x, -Math.pow(Math.sin(ph * Math.PI), 0.7) * 3.6 + 1.2]);
    }
    P.body([[-w / 2, h], ...top, [w / 2, h]], { dye: colour, smooth: false });
    P.dye([[-w / 2, h], [-w / 2, h * 0.45], [w / 2, h * 0.45], [w / 2, h]], colour2, { smooth: false, edge: 0.3 });
    for (let x = -w / 2 + period / 2; x < w / 2; x += period) P.cut.at(x, -0.4, { kind: 'swirl', r: 1.9 });
    for (let row = 0; row < 3; row++) {
      const y = 3.6 + row * 3.4;
      P.cut.stamps([[-w / 2, y], [w / 2, y]], { kind: 'crescent', gap: 3.4, r: 1.15, smooth: false, offset: row % 2 ? 1.7 : 0, turn: Math.PI });
    }
  }, { scale: k, seed, margin: 1.0, keyline: 0.38, texture: 0.8 });
}

/** A boat, about 60 units long, its waterline at y = 0, bow to the right: a hull of planks, a canopy of lattice. */
export function boat({ k, seed = 'boat', canopy = true } = {}) {
  return leather(P => {
    P.body([[-30, -7], [-26, -2.4], [-18, 2.4], [14, 2.6], [24, -1.0], [31, -8.5], [27, -7.6], [18, -5.6], [-18, -5.6], [-26, -7.2]], { dye: DYE.black });
    P.dye(band([[-26, -4.6], [0, -3.6], [26, -5.4]], 2.2), DYE.ochre);
    P.cut.dots([[-24, -4.6], [0, -3.7], [24, -5.3]], { gap: 1.9, r: 0.5 });
    P.cut.stamps([[-18, -0.4], [16, -0.4]], { kind: 'diamond', gap: 3.4, r: 1.1, smooth: false });
    if (canopy) {
      P.body([[-16, -5.4], [-15, -16.4], [-6, -19.4], [6, -19.4], [15, -16.4], [16, -5.4]], { dye: DYE.hide });
      P.dye(band([[-15.4, -15.8], [-6, -18.6], [6, -18.6], [15.4, -15.8]], 2.6), DYE.crimson, { edge: 0.3 });
      P.cut.field([[-13, -6.5], [-12.6, -14.2], [12.6, -14.2], [13, -6.5]], { pattern: 'lattice', gap: 2.6, r: 0.85, smooth: false });
    }
  }, { scale: k, seed, margin: 0.9, keyline: 0.4 });
}

/** A scrolling cloud, about 40 units wide, centred: lobes ending in curls, each curl cut as a swirl. */
export function cloud({ k, seed = 'cloud', w = 40, colour = DYE.thin } = {}) {
  const s = w / 40;
  return leather(P => {
    const S = pts => pts.map(([x, y]) => [x * s, y * s]);
    P.body(S([[-20, 3], [-21, -2], [-16, -6], [-10, -5], [-8, -10], [-1, -12], [5, -9], [9, -11], [15, -9], [16, -4], [21, -2], [20, 3], [10, 4], [0, 2.4], [-10, 4]]), { dye: colour });
    for (const [x, y, rr] of [[-15, -1, 3.6], [-3, -6, 4.2], [11, -4, 3.6]]) P.cut.at(x * s, y * s, { kind: 'swirl', r: rr * s });
    P.line(S([[-18, 1.5], [-8, 2.6], [0, 0.8], [10, 2.6], [18, 1.2]]), { w: 0.5 * s, alpha: 0.7 });
    P.dye(band(S([[-19, 2.4], [-8, 3.4], [0, 1.6], [10, 3.4], [19, 2.2]]), 1.8 * s), DYE.teal);
  }, { scale: k, seed, margin: 0.8 * s, keyline: 0.4 * s });
}

/** A moon of the thinnest hide, radius `r`, a carved ring of dots, and a branch in blossom laid across it. */
export function moon({ k, seed = 'moon', r = 20, branch = true } = {}) {
  return leather(P => {
    P.body({ type: 'circle', x: 0, y: 0, r }, { dye: DYE.thin });
    const ring = [];
    for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU; ring.push([Math.cos(a) * r * 0.87, Math.sin(a) * r * 0.87]); }
    P.cut.dots(ring, { gap: r * 0.1, r: r * 0.024, smooth: false });
    P.line(ring, { w: r * 0.018, alpha: 0.45, smooth: false });
    if (!branch) return;
    const br = [[-r * 1.45, r * 0.95], [-r * 0.75, r * 0.5], [-r * 0.1, r * 0.34], [r * 0.5, r * 0.1], [r * 1.05, -r * 0.32], [r * 1.3, -r * 0.6]];
    P.body(band(br, r * 0.1, { taper: 0.75 }), { dye: DYE.black });
    P.body(band([[-r * 0.32, r * 0.38], [-r * 0.22, r * 0.06], [-r * 0.02, -r * 0.18]], r * 0.055, { taper: 0.8 }), { dye: DYE.black });
    P.body(band([[r * 0.38, r * 0.14], [r * 0.6, r * 0.42], [r * 0.66, r * 0.62]], r * 0.05, { taper: 0.8 }), { dye: DYE.black });
    P.body(band([[r * 0.82, -r * 0.18], [r * 0.7, -r * 0.5], [r * 0.78, -r * 0.72]], r * 0.045, { taper: 0.8 }), { dye: DYE.black });
    for (const [x, y, s] of [[-r * 0.02, -r * 0.22, 1], [-r * 0.6, r * 0.42, 0.8], [r * 0.18, r * 0.3, 0.7], [r * 0.66, r * 0.64, 0.9], [r * 0.8, -r * 0.74, 0.85], [r * 1.12, -r * 0.4, 0.7], [-r * 1.1, r * 0.8, 0.75]]) {
      P.body(lobes(x, y, r * 0.1 * s, { n: 5, depth: 0.5, sq: 1 }), { dye: DYE.crimson, edge: r * 0.012 });
      P.cut.at(x, y, { kind: 'dot', r: r * 0.022 * s });
    }
  }, { scale: k, seed, margin: r * 0.05, keyline: r * 0.022, texture: 0.5 });
}

/**
 * The strip the puppets walk on: a band `w` wide and `h` deep, its top edge at y = 0, dark, with
 * tufts of grass along the top and a running border of carved flowers.
 */
export function groundStrip({ k, seed = 'ground', w = 400, h = 9, colour = DYE.black, trim = DYE.ochre, tufts = true } = {}) {
  const r = lcg(seed);
  return leather(P => {
    const top = [];
    for (let x = -w / 2; x <= w / 2 + 0.01; x += 4) top.push([x, Math.sin(x * 0.07) * 0.7 + (r() - 0.5) * 0.5]);
    P.body([[-w / 2, h], ...top, [w / 2, h]], { dye: colour, smooth: false });
    P.dye(band([[-w / 2, h * 0.55], [w / 2, h * 0.55]], h * 0.42, { smooth: false }), trim);
    P.cut.stamps([[-w / 2, h * 0.55], [w / 2, h * 0.55]], { kind: 'flower', gap: h * 0.62, r: h * 0.17, smooth: false });
    P.cut.dots([[-w / 2, h * 0.2], [w / 2, h * 0.2]], { gap: 1.6, r: 0.42, smooth: false });
    if (tufts) for (let x = -w / 2 + 6; x < w / 2 - 4; x += 9 + r() * 14) {
      const y = Math.sin(x * 0.07) * 0.7;
      for (let j = -2; j <= 2; j++) P.body(band([[x + j * 0.9, y + 0.5], [x + j * 1.6, y - 2.6 - (2 - Math.abs(j)) * 0.9], [x + j * 2.6, y - 3.2 - (2 - Math.abs(j)) * 1.2]], 0.9, { taper: 0.8 }), { dye: colour });
    }
  }, { scale: k, seed, margin: 0.8, keyline: 0.3, texture: 0.7 });
}

/**
 * A bird in flight, about 30 units long, facing right: body with a carved breast, two wings
 * hung at the shoulder (they flap), a long tail. A rig: root 'body', grips 'rod'.
 */
export function bird({ k, seed = 'bird', colour = DYE.black, breast = DYE.thin, wing = DYE.teal } = {}) {
  const body = leather(P => {
    P.body([[-16, 1.0], [-6, -2.2], [4, -3.0], [9, -5.6], [12.6, -5.4], [15.6, -4.0], [12.6, -2.8], [11.8, -1.0], [6, 2.6], [-6, 3.4]], { dye: colour });
    P.dye([[0, 0.4], [6, -1.6], [11, -1.2], [6, 2.4], [-2, 3.0]], breast);
    P.cut.crescents([[-1, 1.0], [7, 0.4]], { gap: 1.7, r: 0.7 });
    P.cut.at(11.6, -4.2, { kind: 'dot', r: 0.6 });
    P.body([[-14, 0.6], [-27, -1.8], [-30, 1.6], [-27, 3.0], [-14, 2.6]], { dye: colour });
    P.cut.stamps([[-16, 1.4], [-27, 1.0]], { kind: 'petal', gap: 2.0, r: 0.9, turn: 0 });
    P.joint(1, -1.6, 0.6);
  }, { scale: k, seed: `${seed}-b`, margin: 0.7, keyline: 0.3 });
  const wingPiece = leather(P => {
    P.body([[-2, 0.5], [2.6, 0], [5, -6], [1, -16], [-6, -22], [-9, -19], [-7.4, -13], [-6.5, -6]], { dye: colour });
    P.dye([[-1, -1.5], [2.4, -5], [0, -12], [-5, -17], [-5.6, -8]], wing);
    P.cut.stamps([[0.6, -3], [-2.4, -12], [-6.4, -18.6]], { kind: 'petal', gap: 2.1, r: 1.0, turn: 0.4 });
  }, { scale: k, seed: `${seed}-w`, margin: 0.6, keyline: 0.3 });
  return rig([
    { name: 'body', piece: body, grips: { rod: [2, 1.5] } },
    { name: 'wingB', piece: wingPiece, parent: 'body', at: [2.2, -1.8], angle: 0.3 },
    { name: 'wingF', piece: wingPiece, parent: 'body', at: [1, -1.6] },
  ]);
}

/** Wing angles for a flap at phase `p`. */
export const flap = p => ({ wingF: 0.65 * Math.sin(p), wingB: 0.6 * Math.sin(p - 0.25) });

/** A carp, about 40 units long, facing right: scales carved through, fins, a tail hung on a rivet (it swishes). */
export function fish({ k, seed = 'fish', colour = DYE.red, fin = DYE.ochre } = {}) {
  const body = leather(P => {
    P.body([[-14, 0], [-8, -6.5], [2, -8.4], [10, -6.4], [16, -2.2], [17.2, 0.6], [14, 3.6], [4, 6.4], [-8, 5.6]], { dye: colour });
    P.body([[-4, -7.4], [0, -12.4], [6, -11], [8, -7]], { dye: fin });
    P.body([[-2, 5.8], [1, 9.6], [5, 6.0]], { dye: fin });
    P.cut.field([[-11, -4], [8, -6.4], [11, -2], [8, 4.4], [-10, 3.8]], { pattern: 'scales', gap: 2.6, r: 1.25 });
    P.line([[10.4, -5.6], [9.2, -1.0], [10.6, 3.4]], { w: 0.5 });
    P.cut.at(13.4, -1.6, { kind: 'dot', r: 0.9 });
    P.line([[16.6, 0.8], [19.4, 2.6]], { w: 0.4 });
    P.joint(-13, 0, 0.6);
  }, { scale: k, seed: `${seed}-b`, margin: 0.8, keyline: 0.34 });
  const tail = leather(P => {
    P.body([[1.5, -2.6], [-6, -9.6], [-11.6, -10.4], [-8.4, 0], [-11.6, 10.4], [-6, 9.6], [1.5, 2.6]], { dye: fin });
    P.cut.stamps([[-2, 0], [-9, -7.6]], { kind: 'petal', gap: 2.0, r: 0.8, turn: 0 });
    P.cut.stamps([[-2, 0], [-9, 7.6]], { kind: 'petal', gap: 2.0, r: 0.8, turn: 0 });
  }, { scale: k, seed: `${seed}-t`, margin: 0.6, keyline: 0.32 });
  return rig([{ name: 'body', piece: body, grips: { rod: [2, 0] } }, { name: 'tail', piece: tail, parent: 'body', at: [-13, 0] }]);
}

/**
 * A walk from x0 to x1 (px) between t0 and t1, easing in and out: where the puppet is, its walk
 * phase (strides of `stride` px) and how much it is walking (0 standing, 1 striding).
 */
export function walk(time, { x0, x1, t0, t1, stride }) {
  const d = Math.max(0, Math.min(1, (time - t0) / (t1 - t0)));
  const e = d < 0.5 ? 2 * d * d : 1 - Math.pow(-2 * d + 2, 2) / 2;
  const x = x0 + (x1 - x0) * e;
  const speed = d <= 0 || d >= 1 ? 0 : (d < 0.5 ? 4 * d : 4 * (1 - d));
  return { x, phase: (Math.abs(x - x0) / stride) * Math.PI, amount: Math.min(1, speed * 1.4) };
}

// ---------------------------------------------------------------- the hall, boards, columns

/**
 * A carved valance hung across the top of a hall, `w` units wide, its top at y = 0, about 16
 * deep: a dark fretwork band, a red rail with dots, a scalloped hem, and tassels on cords.
 */
export function valance({ k, seed = 'valance', w = 200, colour = DYE.black, trim = DYE.crimson, tassel = DYE.ochre, bays = 7 } = {}) {
  return leather(P => {
    const bw = w / bays;
    const hem = [[w / 2, 0], [-w / 2, 0], [-w / 2, 13]];
    for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + i * bw;
      hem.push([x0 + bw * 0.12, 13.6], [x0 + bw * 0.3, 11.2], [x0 + bw * 0.5, 10.4], [x0 + bw * 0.7, 11.2], [x0 + bw * 0.88, 13.6], [x0 + bw, 13]);
    }
    P.body(hem, { dye: colour, smooth: false });
    P.cut.field([[-w / 2 + 1, 1.4], [w / 2 - 1, 1.4], [w / 2 - 1, 6.0], [-w / 2 + 1, 6.0]], { pattern: 'lattice', gap: 2.2, r: 0.62, smooth: false });
    P.dye(band([[-w / 2, 8.0], [w / 2, 8.0]], 2.8, { smooth: false }), trim, { edge: 0.3 });
    P.cut.dots([[-w / 2, 8.0], [w / 2, 8.0]], { gap: 1.6, r: 0.42, smooth: false });
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bw;
      P.cut.at(x, 11.6, { kind: 'flower', r: 1.5 });
      if (i === bays - 1) continue;
      const tx = -w / 2 + (i + 1) * bw;
      P.body(band([[tx, 12], [tx, 21]], 0.5, { smooth: false }), { dye: colour });
      P.body([[tx - 1.3, 21], [tx + 1.3, 21], [tx + 1.9, 26.5], [tx, 27.4], [tx - 1.9, 26.5]], { dye: tassel, smooth: false });
      P.body({ type: 'circle', x: tx, y: 20.6, r: 1.3 }, { dye: trim });
      P.cut.stamps([[tx - 1.2, 23.2], [tx + 1.2, 23.2]], { kind: 'dot', gap: 0.8, r: 0.22, smooth: false });
    }
  }, { scale: k, seed, margin: 0.7, keyline: 0.32 });
}

/** A pillar of a hall, `h` units tall, its foot at y = 0, about 9 wide: a red shaft carved with clouds, a dark capital and base. */
export function pillar({ k, seed = 'pillar', h = 100, colour = DYE.crimson } = {}) {
  return leather(P => {
    P.body([[-4.4, 0], [-4.4, -h], [4.4, -h], [4.4, 0]], { dye: colour, smooth: false });
    P.body([[-6.4, 0], [-6.4, -4.4], [-4.6, -6.4], [4.6, -6.4], [6.4, -4.4], [6.4, 0]], { dye: DYE.black, smooth: false, edge: 0.4 });
    P.body([[-7.6, -h + 7], [-5, -h + 4], [-5, -h], [5, -h], [5, -h + 4], [7.6, -h + 7], [4.4, -h + 9], [-4.4, -h + 9]], { dye: DYE.black, smooth: false, edge: 0.4 });
    P.cut.dots([[-5.4, -2.8], [5.4, -2.8]], { gap: 1.4, r: 0.4, smooth: false });
    P.cut.dots([[-4.0, -h + 6.4], [4.0, -h + 6.4]], { gap: 1.4, r: 0.4, smooth: false });
    for (let y = -14; y > -h + 14; y -= 13) {
      P.cut.at(0, y, { kind: 'swirl', r: 2.6, turn: (y / 13) % 2 ? 0 : Math.PI });
      P.cut.stamps([[0, y - 4.6], [0, y - 8.4]], { kind: 'diamond', gap: 1.9, r: 0.8, smooth: false });
    }
    P.line([[-2.8, -8], [-2.8, -h + 10]], { w: 0.3, alpha: 0.5, smooth: false });
  }, { scale: k, seed, margin: 0.9, keyline: 0.34 });
}

/**
 * A board on a rod, `w` by `h` units, centred on (0, 0): pale hide inside a dark carved frame
 * with scrolled ends, a red medallion at the left with its numeral cut through. The words are
 * set on it as type.
 */
export function placard({ k, seed = 'placard', w = 60, h = 20, n = '1', face = DYE.thin, frame = DYE.crimson, medal = DYE.red } = {}) {
  return leather(P => {
    const hw = w / 2, hh = h / 2;
    // a board with scrolled ends: each end a lobe that curls back on itself
    const out = [[-hw + 1.5, -hh], [hw - 1.5, -hh], [hw + 1.2, -hh - 1.4], [hw + 3.8, -hh + 0.4], [hw + 4.2, -hh * 0.35], [hw + 2.2, 0], [hw + 4.2, hh * 0.35], [hw + 3.8, hh - 0.4], [hw + 1.2, hh + 1.4], [hw - 1.5, hh],
      [-hw + 1.5, hh], [-hw - 1.2, hh + 1.4], [-hw - 3.8, hh - 0.4], [-hw - 4.2, hh * 0.35], [-hw - 2.2, 0], [-hw - 4.2, -hh * 0.35], [-hw - 3.8, -hh + 0.4], [-hw - 1.2, -hh - 1.4]];
    P.body(out, { dye: frame });
    const inner = [[-hw + 2.0, -hh + 2.0], [hw - 2.0, -hh + 2.0], [hw - 2.0, hh - 2.0], [-hw + 2.0, hh - 2.0]];
    P.dye(inner, face, { smooth: false, edge: 0.4 });
    P.cut.crescents([[-hw + 2.4, -hh + 1.0], [hw - 2.4, -hh + 1.0]], { gap: 1.9, r: 0.62, smooth: false, turn: Math.PI });
    P.cut.crescents([[-hw + 2.4, hh - 1.0], [hw - 2.4, hh - 1.0]], { gap: 1.9, r: 0.62, smooth: false });
    P.cut.at(-hw - 2.4, -hh * 0.55, { kind: 'swirl', r: 1.15 });
    P.cut.at(-hw - 2.4, hh * 0.55, { kind: 'swirl', r: 1.15, turn: Math.PI });
    P.cut.at(hw + 2.4, -hh * 0.55, { kind: 'swirl', r: 1.15, turn: Math.PI });
    P.cut.at(hw + 2.4, hh * 0.55, { kind: 'swirl', r: 1.15 });
    // the medallion, dyed, its numeral cut clean through
    const mx = -hw + hh * 0.86 + 2.4;
    P.dye({ type: 'circle', x: mx, y: 0, r: hh * 0.86 }, medal, { edge: 0.45 });
    const ring = [];
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU; ring.push([mx + Math.cos(a) * hh * 0.7, Math.sin(a) * hh * 0.7]); }
    P.cut.dots(ring, { gap: hh * 0.19, r: hh * 0.045, smooth: false });
    P.cut.text(n, mx, 0, { size: hh * 0.98, weight: 800 });
  }, { scale: k, seed, margin: 0.6, keyline: 0.34 });
}

/**
 * A carved column for a chart, `h` units tall above its foot (y = 0), 12 wide: dyed hide with a
 * stack of carved lozenges and flowers, a scrolled capital in black.
 */
export function column({ k, seed = 'column', h = 100, colour = DYE.teal, w = 12 } = {}) {
  return leather(P => {
    const hw = w / 2;
    P.body([[-hw, 0], [-hw, -h + 6], [hw, -h + 6], [hw, 0]], { dye: colour, smooth: false });
    P.body([[-hw - 2.6, -h + 7.6], [-hw - 1.2, -h + 4.2], [-hw - 2.6, -h + 1.4], [-hw + 0.6, -h], [hw - 0.6, -h], [hw + 2.6, -h + 1.4], [hw + 1.2, -h + 4.2], [hw + 2.6, -h + 7.6], [hw, -h + 6.4], [-hw, -h + 6.4]], { dye: DYE.black, smooth: false, edge: 0.4 });
    P.cut.at(-hw - 0.9, -h + 3.4, { kind: 'swirl', r: 1.2 });
    P.cut.at(hw + 0.9, -h + 3.4, { kind: 'swirl', r: 1.2, turn: Math.PI });
    for (let y = -h + 12; y < -3; y += 9) {
      P.cut.at(0, y, { kind: 'flower', r: hw * 0.62 });
      P.cut.stamps([[-hw * 0.62, y + 4.5], [hw * 0.62, y + 4.5]], { kind: 'diamond', gap: hw * 0.62, r: 0.85, smooth: false });
    }
    P.line([[-hw + 1.4, -2], [-hw + 1.4, -h + 8]], { w: 0.3, alpha: 0.6, smooth: false });
    P.line([[hw - 1.4, -2], [hw - 1.4, -h + 8]], { w: 0.3, alpha: 0.6, smooth: false });
  }, { scale: k, seed, margin: 0.8, keyline: 0.36 });
}
