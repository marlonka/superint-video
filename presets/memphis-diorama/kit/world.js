// The diorama: a square plinth floating over a patterned backdrop, a terrazzo base, a band of soil and a
// small town on top in the shapes and patterns of Memphis design: a river with a bridge, fields, a
// plaza with a totem, a tower, a ziggurat, a round tower, a portico, a kiosk, a pond, trees, lamps and
// peg people walking. The seasons turn it: leaves, ground, fields, water, light and snow change, and
// things of one season come and go (flowers, parasols, haystacks, snowmen), with petals, butterflies,
// leaves or snow in the air. Floating shapes drift round the plinth.
import { Engine } from './engine.js';
import { Geo, PAT, F, box, cyl, sphere, torus, roof, tube, disc, flat, prism } from './shapes.js';
import { M, v3, lin, linMix, clamp, smooth, smoother, hash, spring as springf, TAU } from './m.js';

// the Memphis palette (sRGB); the backdrop and the season colours are in SEASONS
export const C = {
  ink: '#231d2e', white: '#fffaf2', cream: '#fbefd9', pink: '#ff8fb1', coral: '#ff6b5b', red: '#ef3e36', yellow: '#ffd23f',
  orange: '#ff9f40', mint: '#5fd3b3', teal: '#2ec4b6', cobalt: '#3d5afe', lilac: '#b8a1ff', sky: '#7cc8f0', green: '#27b376',
  skin: ['#f6c9a8', '#d99a6c', '#a86b47', '#ffdcc2', '#8a5534'],
};

// Four seasons, each a full set of colours and a sun. s = 0 spring, 1 summer, 2 autumn, 3 winter, 4 spring.
export const SEASONS = [
  { name: 'spring', back: '#fde3ec', back2: '#f6c4d7', ground: '#b9e6c1', ground2: '#97d6a6', field: '#c6eb9a', field2: '#a2d878', water: '#7cc8f0', water2: '#ffffff',
    leaf: ['#ff9ec7', '#9edc85', '#ffc2db'], leaf2: ['#ffffff', '#6fbd5c', '#ff7fae'], light: '#fffaf3', shade: '#b3a3d9', ao: '#9a8ac6', el: 54 },
  { name: 'summer', back: '#fff0b8', back2: '#ffe081', ground: '#97d978', ground2: '#78c65c', field: '#ffd95a', field2: '#efb52a', water: '#3fa9f5', water2: '#e9f7ff',
    leaf: ['#36b37e', '#6cc24a', '#22a39a'], leaf2: ['#a8f0c6', '#d4f59f', '#8ee3d6'], light: '#fff5e1', shade: '#9a93d8', ao: '#8780c6', el: 62 },
  { name: 'autumn', back: '#ffdcc2', back2: '#ffc298', ground: '#ead68f', ground2: '#d8bc66', field: '#f6b84a', field2: '#dd8f26', water: '#5aa1d6', water2: '#ffffff',
    leaf: ['#ff7a3d', '#ffb72b', '#e8453c'], leaf2: ['#ffd0a8', '#fff0b3', '#ffa595'], light: '#fff0d6', shade: '#b48cb6', ao: '#9d7aa6', el: 38 },
  { name: 'winter', back: '#e3e4fb', back2: '#cbcdf3', ground: '#f7f5ff', ground2: '#dad5f6', field: '#f0eefc', field2: '#d4cff1', water: '#9fcdee', water2: '#ffffff',
    leaf: ['#eef0ff', '#dde2fb', '#f6f1ff'], leaf2: ['#c3c8f0', '#b3bdec', '#d2c8f3'], light: '#f8f9ff', shade: '#a2aade', ao: '#9098cf', el: 30 },
];

// The look at season s: colours mixed between neighbours in the middle half of each step, so a season
// holds before it turns; w[k] is how much of season k is present (props and falling things follow it).
export function seasonAt(s) {
  const t = ((s % 4) + 4) % 4, i = Math.floor(t), j = (i + 1) % 4, f = smoother(.2, .8, t - i);
  const A = SEASONS[i], B = SEASONS[j], mixc = k => linMix(A[k], B[k], f);
  const w = [0, 0, 0, 0]; w[i] += 1 - f; w[j] += f;
  return {
    name: f < .5 ? A.name : B.name, w, f, i, j,
    back: mixc('back'), back2: mixc('back2'), ground: mixc('ground'), ground2: mixc('ground2'), field: mixc('field'), field2: mixc('field2'),
    water: mixc('water'), water2: mixc('water2'), light: mixc('light'), shade: mixc('shade'), ao: mixc('ao'),
    leaf: [0, 1, 2].map(k => linMix(A.leaf[k], B.leaf[k], f)), leaf2: [0, 1, 2].map(k => linMix(A.leaf2[k], B.leaf2[k], f)),
    el: A.el + (B.el - A.el) * f, snow: smooth(.05, .95, w[3]), ice: smooth(.3, 1, w[3]),
  };
}

// ---------------------------------------------------------------- the town
export const PLINTH = 12, RIVER = [-7, -5], PLAZA = [0, 2.5], PLAZA_R = 3.2;
// named places (x, y, z) for blocks: where to put a camera, a label or a new thing
export const SPOTS = {
  plaza: [0, 0, 2.5], totem: [0, 0, 2.5], bridge: [1.5, 0, -6], tower: [-7, 0, -1.5], house: [-7, 0, 4], ziggurat: [6.8, 0, -1.6],
  round: [7.2, 0, 4.6], portico: [-2.6, 0, -3.1], kiosk: [-4.2, 0, 8.8], pond: [6.5, 0, 9.2], fields: [0, 0, -9.2], arc: [2.2, 0, 7.2],
};

const tree = (g, x, z, kind, v, o = {}) => {
  const s = o.s ?? 1, mt = { c: C.ink, ao: .7 };
  if (kind === 0) { // a lollipop: a ball on a striped stick
    cyl(g, [x, 0, z], .11 * s, 1.15 * s, { c: C.white, p: 'bands', pc: C.ink, s: .14 * s, ao: .7 });
    sphere(g, [x, 1.75 * s, z], .78 * s, { v, p: 'dots', s: .3, sway: .02, anchor: [x, 0, z] });
  } else if (kind === 1) { // a cone on a short trunk
    cyl(g, [x, 0, z], .12 * s, .5 * s, mt);
    cyl(g, [x, .45 * s, z], .78 * s, 2.1 * s, { v, p: 'stripes', s: .32 }, { r2: 0, bottom: true });
  } else { // a cloud of three balls
    cyl(g, [x, 0, z], .12 * s, .9 * s, mt);
    sphere(g, [x - .38 * s, 1.35 * s, z + .1 * s], .55 * s, { v, p: 'dots', s: .26 });
    sphere(g, [x + .42 * s, 1.45 * s, z - .08 * s], .6 * s, { v, p: 'dots', s: .26 });
    sphere(g, [x, 1.95 * s, z], .58 * s, { v, p: 'dots', s: .26 });
  }
};

// The town. o.totem: the totem on the plaza (default on); o.skip(x, z): true where a block wants room.
export function town(g, o = {}) {
  const skip = o.skip || (() => false), P = PLINTH, [r0, r1] = RIVER;
  // the plinth: terrazzo base, a patterned band of soil, the ground on top (the season's colour)
  box(g, [-P, -2.9, -P], [P, -1.25, P], { c: C.white, p: 'terrazzo', s: .55, ao: 1 }, { bottom: true });
  box(g, [-P - .06, -1.36, -P - .06], [P + .06, -1.18, P + .06], { c: C.ink, ao: 1, f: F.nosnow });
  const soil = { c: C.coral, p: 'squiggle', pc: '#ffd0c4', s: .5, ao: 1 }, ground = { f: F.ground, p: 'dots', s: .55, ao: 1 };
  if (o.bare) {
    // a bare stage: the plinth, a ring of trees at the back and the sides, nothing in the middle
    box(g, [-P, -1.18, -P], [P, 0, P], soil, { top: ground });
    [[-10.6, -10.4, 1], [-7.4, -10.8, 0], [-3.6, -10.9, 2], [0, -10.6, 1], [3.8, -10.9, 0], [7.6, -10.7, 2], [10.6, -10.3, 1], [-10.8, -6.6, 2], [10.8, -6.4, 0],
      [-10.6, -2.6, 0], [10.7, -2.4, 2], [-10.6, 3.2, 1], [10.6, 3.4, 1], [-10.4, 8.8, 2], [10.4, 9, 0]].forEach(([x, z, k], i) => { if (!skip(x, z)) tree(g, x, z, k, i % 3, { s: .85 + hash(i * 2.3) * .25 }); });
    seasonal(g, (x, z) => skip(x, z) || Math.abs(x) < 9.5 && Math.abs(z) < 7 || z < -8);
    return;
  }
  box(g, [-P, -1.18, r1], [P, 0, P], soil, { top: ground });
  box(g, [-P, -1.18, -P], [P, 0, r0], soil, { top: ground });
  box(g, [-P, -1.18, r0], [P, -.32, r1], { f: F.water, p: 'waves', s: .5, ao: 1 });
  // fields beyond the river
  for (const [x0, x1] of [[-11, -5.6], [-5, -.2], [3.2, 11]]) box(g, [x0, 0, -10.8], [x1, .14, -7.9], { f: F.field, p: 'bands', s: .42, ao: .9 });
  // the bridge: a deck and two arched rails
  box(g, [.55, -.06, r0 - .7], [2.45, .14, r1 + .7], { c: C.cobalt, p: 'grid', pc: '#8fa0ff', s: .35, ao: 1 });
  for (const x of [.6, 2.4]) {
    torus(g, [x, -.55, (r0 + r1) / 2], 1.55, .085, { c: C.yellow }, { axis: 'x', arc: Math.PI, seg: 28, rs: 10 });
    for (const z of [r0 - .6, r1 + .6]) cyl(g, [x, 0, z], .1, .55, { c: C.yellow, ao: .8 });
  }
  // paths and the plaza
  const path = { c: C.cream, p: 'grid', pc: '#e8d6b4', s: .6, ao: 1 };
  box(g, [-.95, 0, 5.4], [.95, .045, P], path);
  box(g, [.65, 0, r1], [2.35, .045, -.4], path);
  box(g, [-P, 0, 6.05], [P, .04, 6.95], path);
  cyl(g, [PLAZA[0], 0, PLAZA[1]], PLAZA_R, .07, { c: C.white, p: 'terrazzo', s: .5, ao: 1 }, { seg: 64 });
  torus(g, [PLAZA[0], .05, PLAZA[1]], PLAZA_R, .07, { c: C.ink, f: F.nosnow }, { seg: 64, rs: 8 });
  if (o.totem !== false) totem(g, PLAZA[0], PLAZA[1]);
  // the tower: lilac, gridded, a striped drum and a ball on top
  if (!skip(-7, -1.5)) {
    box(g, [-8.3, 0, -2.8], [-5.7, 5.2, -.2], { c: C.lilac, p: 'grid', pc: '#8f74f0', s: .65 });
    for (let i = 0; i < 3; i++) for (const x of [-7.6, -6.4]) box(g, [x - .28, 1.2 + i * 1.3, -.22], [x + .28, 1.85 + i * 1.3, -.08], { c: C.cobalt, ao: 1 });
    box(g, [-7.4, 0, -.24], [-6.6, 1, -.06], { c: C.ink, ao: 1 });
    cyl(g, [-7, 5.2, -1.5], .95, .75, { c: C.yellow, p: 'bands', pc: C.ink, s: .25, ao: .85 });
    sphere(g, [-7, 6.55, -1.5], .62, { c: C.coral, p: 'dots', pc: C.white, s: .28 });
  }
  // the house: pink with dots, a striped yellow gable roof
  if (!skip(-7, 4)) {
    box(g, [-8.6, 0, 2.7], [-5.4, 2.2, 5.3], { c: C.pink, p: 'dots', pc: C.white, s: .45 });
    roof(g, -8.85, -5.15, 2.45, 5.55, 2.2, 3.8, { c: C.yellow, p: 'stripes', pc: C.coral, s: .5 }, { gable: { c: C.pink, p: 'dots', pc: C.white, s: .45 } });
    box(g, [-7.4, 0, 5.3], [-6.6, 1.3, 5.42], { c: C.cobalt, ao: 1 });
    for (const x of [-8.1, -5.9]) box(g, [x - .3, 1.05, 5.3], [x + .3, 1.65, 5.4], { c: C.ink, ao: 1 });
  }
  // the ziggurat: three steps, three patterns
  if (!skip(6.8, -1.6)) {
    box(g, [5, 0, -3.4], [8.6, 1.3, .2], { c: C.mint, p: 'checker', pc: '#2fae8f', s: .45 });
    box(g, [5.6, 1.3, -2.8], [8, 2.5, -.4], { c: C.yellow, p: 'zigzag', pc: C.ink, s: .4 });
    box(g, [6.2, 2.5, -2.2], [7.4, 3.6, -1], { c: C.coral, p: 'stripes', pc: C.white, s: .35 });
    sphere(g, [6.8, 4, -1.6], .42, { c: C.cobalt });
  }
  // the round tower: cobalt with white squiggles under a pink cone
  if (!skip(7.2, 4.6)) {
    cyl(g, [7.2, 0, 4.6], 1.4, 3.4, { c: C.cobalt, p: 'squiggle', pc: '#cdd5ff', s: .45 });
    cyl(g, [7.2, 3.4, 4.6], 1.75, 1.9, { c: C.pink, p: 'dots', pc: C.coral, s: .35, ao: .9 }, { r2: 0, bottom: true });
    box(g, [6.75, 0, 5.85], [7.65, 1.3, 6.05], { c: C.yellow, ao: 1 });
  }
  // the portico: a cream hall, yellow columns, a triangular pediment
  if (!skip(-2.6, -3.1)) {
    box(g, [-4.6, 0, -4.2], [-.6, 2.5, -2.4], { c: C.cream, p: 'terrazzo', s: .45 });
    for (const x of [-4.2, -3.2, -2, -1]) cyl(g, [x, 0, -1.9], .2, 2.5, { c: C.yellow, p: 'bands', pc: C.ink, s: .3, ao: .8 });
    box(g, [-4.75, 2.5, -4.3], [-.45, 2.75, -1.55], { c: C.ink, ao: 1 });
    roof(g, -4.75, -.45, -4.3, -1.55, 2.75, 3.9, { c: C.coral, p: 'dots', pc: C.white, s: .35 }, { alongZ: true, gable: { c: C.mint, p: 'stripes', pc: C.white, s: .3 } });
  }
  // the quarter drum and the kiosk at the front
  if (!skip(2.2, 7.2)) cyl(g, [2.2, 0, 7.4], 2.4, 1.9, { c: C.yellow, p: 'zigzag', pc: C.coral, s: .4 }, { a0: 0, arc: Math.PI / 2, seg: 18, topM: { c: C.teal, p: 'dots', pc: C.white, s: .35 } });
  if (!skip(-4.2, 8.8)) {
    box(g, [-5.2, 0, 7.8], [-3.2, 1.6, 9.8], { c: C.white, p: 'stripes', pc: C.cobalt, s: .4 });
    box(g, [-5.5, 1.6, 7.5], [-2.9, 1.82, 10.1], { c: C.coral, ao: 1 });
    sphere(g, [-4.2, 2.18, 8.8], .36, { c: C.yellow, p: 'dots', pc: C.ink, s: .2 });
  }
  // the pond
  if (!skip(6.5, 9.2)) {
    disc(g, [6.5, .03, 9.2], 1.75, { f: F.water, p: 'waves', s: .4 });
    torus(g, [6.5, .06, 9.2], 1.8, .12, { c: C.pink, f: F.nosnow }, { seg: 48, rs: 10 });
  }
  // trees: lollipops, cones and clouds in three leaf colours
  const T = [[-10.6, -3.6, 1], [-10.6, 1, 0], [-10.4, 6.4, 2], [-9.8, 10.6, 1], [-6.8, 10.8, 0], [-1.9, 10.6, 2], [10.7, 1.6, 0], [10.5, 7, 1],
    [10.4, 10.7, 2], [3.6, -3.4, 0], [4.2, 1.2, 1], [-4.6, .8, 2], [10.4, -3.8, 2], [-2.6, -11.2, 0], [7.2, -11.3, 1], [-8.4, -11.3, 2], [3.4, 10.9, 0]];
  T.forEach(([x, z, k], i) => { if (!skip(x, z)) tree(g, x, z, k, i % 3, { s: .9 + hash(i * 3.1) * .25 }); });
  // lamps with lit globes, benches
  for (const [x, z] of [[-3.8, 5.1], [3.8, 5.1], [-1.4, -.6], [3, -.9]]) if (!skip(x, z)) {
    cyl(g, [x, 0, z], .06, 1.5, { c: C.ink, ao: .8 });
    sphere(g, [x, 1.65, z], .2, { c: '#fff1b0', f: F.unlit | F.nosnow });
  }
  for (const [x, z, a] of [[-3.9, 2.5, 1], [3.9, 2.5, 1], [0, 6.2, 0]]) if (!skip(x, z)) {
    const [hx, hz] = a ? [.22, .7] : [.7, .22];
    box(g, [x - hx, .28, z - hz], [x + hx, .4, z + hz], { c: C.cobalt, ao: 1 });
    box(g, [x - hx * .8, 0, z - hz * .8], [x + hx * .8, .28, z + hz * .8], { c: C.ink, ao: .8 });
  }
  seasonal(g, skip);
}

// A Memphis totem: stacked drums, a disc, a ball and a cone, each in its own pattern.
export function totem(g, x, z, o = {}) {
  const t0 = o.t0 ?? -1, gap = o.gap ?? .18;
  const at = i => t0 < 0 ? {} : { t0: t0 + i * gap, mode: 4 };
  cyl(g, [x, 0, z], .9, .45, { c: C.white, p: 'checker', pc: C.ink, s: .3, ...at(0) });
  cyl(g, [x, .45, z], .5, 1, { c: C.pink, p: 'squiggle', pc: C.white, s: .3, ...at(1) });
  cyl(g, [x, 1.45, z], .85, .16, { c: C.yellow, ...at(2) });
  sphere(g, [x, 2.06, z], .45, { c: C.cobalt, p: 'dots', pc: C.white, s: .22, ...at(3), anchor: [x, 1.61, z] });
  cyl(g, [x, 2.48, z], .3, .7, { c: C.coral, ...at(4) }, { r2: 0 });
}

// Things of one season, grown in and out with it (mode 5, phase = the season).
function seasonal(g, skip) {
  const S = (k, a) => ({ mode: 5, phase: k, anchor: a });
  // spring: flowers in tufts
  [[-9.2, 8.6], [-2.8, 7.6], [5, 7.2], [9.2, -1.4], [-5.4, -.6], [2.8, 11], [-8.8, -5.6], [4.6, -5.6], [8.8, 9.2], [-1.6, -4.5]].forEach(([x, z], i) => {
    if (skip(x, z)) return;
    const a = [x, 0, z];
    for (let k = 0; k < 3; k++) {
      const px = x + Math.cos(k * 2.1 + i) * .28, pz = z + Math.sin(k * 2.1 + i) * .28;
      cyl(g, [px, 0, pz], .025, .32, { c: C.green, ...S(0, a) }, { seg: 6 });
      sphere(g, [px, .38, pz], .13, { c: [C.pink, C.yellow, C.white][(k + i) % 3], ...S(0, a) }, { seg: 10 });
    }
  });
  // summer: parasols
  [[-1.9, 4.2, C.coral], [2.1, 1.1, C.cobalt], [-2.2, .6, C.mint]].forEach(([x, z, c]) => {
    if (skip(x, z)) return;
    const a = [x, 0, z];
    cyl(g, [x, 0, z], .045, 1.35, { c: C.white, ...S(1, a) }, { seg: 8 });
    cyl(g, [x, 1.05, z], 1, .5, { c: C.white, p: 'stripes', pc: c, s: .35, ...S(1, a) }, { r2: 0, bottom: true });
  });
  // autumn: haystacks on the fields, pumpkins by the houses
  [[-9.6, -9.4], [-7.4, -8.6], [-3.6, -9.8], [-1.4, -8.8], [5, -9.4], [8.2, -8.8], [9.8, -10]].forEach(([x, z]) => {
    if (skip(x, z)) return;
    const a = [x, .14, z];
    cyl(g, [x, .14, z], .5, .55, { c: '#f2c14e', p: 'bands', pc: '#d99a1e', s: .16, ...S(2, a) });
    cyl(g, [x, .69, z], .55, .5, { c: '#f2c14e', p: 'stripes', pc: '#d99a1e', s: .2, ...S(2, a) }, { r2: 0, bottom: true });
  });
  [[-5.1, 5.8], [-8.9, 5.9], [8.8, 5.6], [5.6, .6]].forEach(([x, z]) => {
    if (skip(x, z)) return;
    sphere(g, [x, .2, z], .3, { c: C.orange, p: 'bands', pc: '#e07b1c', s: .12, ...S(2, [x, 0, z]) }, { sy: .72, ground: 0 });
  });
  // winter: snowmen
  [[-2.4, 8.4], [4.6, 3.2], [-9.4, -1.4]].forEach(([x, z]) => {
    if (skip(x, z)) return;
    const a = [x, 0, z], m = { c: '#fbfaff', p: 'dots', pc: '#dcd7f7', s: .14, f: F.nosnow, ...S(3, a) };
    sphere(g, [x, .42, z], .46, m); sphere(g, [x, 1.08, z], .33, m); sphere(g, [x, 1.56, z], .23, m);
    cyl(g, [x, 1.72, z], .17, .26, { c: C.ink, ...S(3, a) }, { seg: 12 });
    cyl(g, [x, 1.68, z], .28, .05, { c: C.ink, ...S(3, a) }, { seg: 12 });
    box(g, [x - .04, 1.52, z + .2], [x + .04, 1.6, z + .42], { c: C.orange, ...S(3, a) });
  });
}

// ---------------------------------------------------------------- floating shapes round the plinth
// Each sits in a corner of the room the plinth is fitted into (ru, rv: fractions of that room), at the
// depth of the plinth's centre, so they frame the town from every side the camera takes and never
// cover the type; without a room they hang round the plinth at their own place (at).
function decor(E) {
  const items = [
    { r: [.1, .1], at: [-17, 5, -6], build: g => tube(g, Array.from({ length: 33 }, (_, i) => [(i / 32 - .5) * 6, Math.sin(i / 32 * TAU * 1.5) * .8, 0]), .34, { c: C.yellow, p: 'dots', pc: C.ink, s: .3 }), spin: [0, .12, .05] },
    { r: [.9, .1], at: [16, 7, -9], build: g => sphere(g, [0, 0, 0], 1.5, { c: C.pink, p: 'stripes', pc: C.ink, s: .55 }), spin: [.1, .2, 0] },
    { r: [.94, .8], at: [18, -1, 6], build: g => cyl(g, [0, -1.1, 0], 1.1, 2.4, { c: C.mint, p: 'dots', pc: C.ink, s: .35 }, { r2: 0, bottom: true }), spin: [.25, .1, .3] },
    { r: [.14, .9], at: [-15, -2, 9], build: g => tube(g, [[-2.2, 0, 0], [-1.1, .9, 0], [0, 0, 0], [1.1, .9, 0], [2.2, 0, 0]], .28, { c: C.cobalt }), spin: [.05, .25, .1] },
    { r: [.7, .02], at: [3, 12, -15], build: g => cyl(g, [0, -.3, 0], 1.9, .6, { c: C.coral, p: 'grid', pc: C.white, s: .45 }, { a0: 0, arc: Math.PI, bottom: true }), spin: [.3, .08, .12] },
    { r: [.3, .03], at: [-9, 11, -13], build: g => box(g, [-.9, -.9, -.9], [.9, .9, .9], { c: C.white, p: 'checker', pc: C.ink, s: .45, ao: 1 }, { bottom: true }), spin: [.2, .3, .1] },
    { r: [.8, .97], at: [12, 10, 4], build: g => torus(g, [0, 0, 0], 1.15, .32, { c: C.lilac, p: 'sprinkles', s: .35 }, { axis: 'z' }), spin: [.3, .15, 0] },
    { r: [.05, .68], at: [-19, 9, 2], build: g => prism(g, [[-1.35, -.85], [1.35, -.85], [0, 1.3]], -.7, .7, { c: C.yellow, p: 'squiggle', pc: C.ink, s: .4 }, { cap: { c: C.coral, p: 'none' } }), spin: [.15, .2, .25] },
  ];
  return items.map((it, i) => { const g = new Geo(); it.build(g); for (let k = 17; k < g.data.length; k += 26) g.data[k] = (g.data[k] | F.nosnow); return { ...it, i, mesh: E.mesh(g, { cast: false }) }; });
}

// ---------------------------------------------------------------- people and falling things
const LOOPS = [
  { pts: Array.from({ length: 33 }, (_, i) => [PLAZA[0] + Math.cos(i / 32 * TAU) * 3.75, PLAZA[1] + Math.sin(i / 32 * TAU) * 3.75]), loop: true, n: 4 },
  { pts: [[0, 5.9], [0, 11.3]], n: 2 }, { pts: [[1.5, -.6], [1.5, -10.2]], n: 2 }, { pts: [[-10.5, 6.5], [10.5, 6.5]], n: 2 },
];
function walkAt(L, s) {
  const P = L.pts, seg = [];
  let tot = 0;
  for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); seg.push(l); tot += l; }
  let d = L.loop ? ((s % tot) + tot) % tot : (() => { const k = ((s % (2 * tot)) + 2 * tot) % (2 * tot); return k < tot ? k : 2 * tot - k; })();
  const back = !L.loop && (((s % (2 * tot)) + 2 * tot) % (2 * tot)) >= tot;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? d / seg[i] : 0, a = P[i], b = P[i + 1];
      const dx = (b[0] - a[0]) * (back ? -1 : 1), dz = (b[1] - a[1]) * (back ? -1 : 1);
      return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(dx, dz) };
    }
    d -= seg[i];
  }
}

// ---------------------------------------------------------------- camera
export function orbit(target, dist, el, az, fov = .5) {
  const eye = [target[0] + Math.cos(el) * Math.sin(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.cos(az) * dist];
  return { eye, at: target, fov, near: Math.max(.2, dist * .02), far: dist * 6 };
}
// Pull a camera in or out along its view, then shift its lens, so that the points land in the frame
// rectangle [x0, y0, x1, y1] (fractions of the frame, y down). A pure function of its inputs.
export function fit(E, cam, pts, [x0, y0, x1, y1]) {
  const box2 = c => {
    Object.assign(E.camera, c);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / E.w); b[1] = Math.min(b[1], y / E.h); b[2] = Math.max(b[2], x / E.w); b[3] = Math.max(b[3], y / E.h); }
    return b;
  };
  let c = { ...cam, shift: [0, 0] };
  for (let i = 0; i < 3; i++) {
    const b = box2(c), f = Math.max((b[2] - b[0]) / (x1 - x0), (b[3] - b[1]) / (y1 - y0));
    c = { ...c, eye: v3.add(c.at, v3.mul(v3.sub(c.eye, c.at), f)) };
    c.far = v3.len(v3.sub(c.eye, c.at)) * 6; c.near = Math.max(.2, v3.len(v3.sub(c.eye, c.at)) * .02);
  }
  const b = box2(c);
  c.shift = [(x0 + x1) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (y0 + y1) / 2];
  Object.assign(E.camera, c);
  return c;
}
// Mix two fitted cameras (eye, target, lens shift).
export const mixCam = (a, b, t) => ({ ...a, eye: v3.mix(a.eye, b.eye, t), at: v3.mix(a.at, b.at, t), shift: [a.shift[0] + (b.shift[0] - a.shift[0]) * t, a.shift[1] + (b.shift[1] - a.shift[1]) * t], fov: a.fov + (b.fov - a.fov) * t, near: Math.min(a.near, b.near), far: Math.max(a.far, b.far) });
// the corners of a box, for fit
export const corners = (lo, hi) => { const P = []; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) P.push([x, y, z]); return P; };
export const WHOLE = corners([-PLINTH, -2.9, -PLINTH], [PLINTH, 3.4, PLINTH]);

// ---------------------------------------------------------------- the world
// makeWorld(canvas, w, h, {town, extra(g, group), decor, rise}) → {E, groups, floating, base, frame(t, opts)}
// town: options for town(); extra(g, group): add to the static mesh g, or make a moving group with
// group(name, {cast, cull}) → Geo; decor: false leaves out the floating shapes; rise: how far things rise in.
export function makeWorld(canvas, w, h, o = {}) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048, soft: 1.5 });
  E.rise = o.rise ?? 3;
  E.sun.center = [0, 0, 0]; E.sun.radius = 19;
  const g = new Geo();
  town(g, o.town || {});
  const groups = {}, geos = {};
  if (o.extra) o.extra(g, (name, opts = {}) => { geos[name] = { g: new Geo(), opts }; return geos[name].g; });
  const base = E.mesh(g);
  for (const [k, v] of Object.entries(geos)) groups[k] = E.mesh(v.g, v.opts);
  const floating = o.decor === false ? [] : decor(E);
  // peg people: a body and a head per walker
  const bodyG = new Geo(), headG = new Geo();
  cyl(bodyG, [0, 0, 0], .15, .36, { c: '#ffffff', ao: .75 }, { seg: 12, top: false });
  sphere(bodyG, [0, .36, 0], .15, { c: '#ffffff' }, { half: true, seg: 12, rings: 4 });
  sphere(headG, [0, .64, 0], .13, { c: '#ffffff' }, { seg: 12, rings: 7 });
  const NW = LOOPS.reduce((s, L) => s + L.n, 0);
  const bodies = E.instances(bodyG, NW), heads = E.instances(headG, NW);
  const coats = [C.coral, C.cobalt, C.yellow, C.mint, C.lilac, C.pink, C.teal, C.orange, C.red, C.ink].map(lin);
  // falling things, drawn without outlines
  const petalG = new Geo(), leafG = new Geo(), flakeG = new Geo(), wingG = new Geo();
  flat(petalG, Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * TAU) * .16, Math.sin(i / 10 * TAU) * .09]), { c: '#ffffff', f: F.nosnow });
  flat(leafG, [[0, -.18], [.12, 0], [0, .2], [-.12, 0]], { c: '#ffffff', f: F.nosnow });
  sphere(flakeG, [0, 0, 0], .075, { c: '#ffffff', f: F.nosnow | F.unlit }, { seg: 8, rings: 5 });
  flat(wingG, [[0, 0], [.3, .2], [.36, -.02], [.17, -.22]], { c: '#ffffff', f: F.nosnow | F.unlit });
  const CAP = { petal: 70, leaf: 70, flake: 160, wing: 20 };
  const fall = { petal: E.instances(petalG, CAP.petal, { cull: false, cast: false, late: true }), leaf: E.instances(leafG, CAP.leaf, { cull: false, cast: false, late: true }),
    flake: E.instances(flakeG, CAP.flake, { cast: false, late: true }), wing: E.instances(wingG, CAP.wing, { cull: false, cast: false, late: true }) };
  const petalCols = ['#ff9ec7', '#ffc2db', '#ffffff', '#ff7fae'].map(lin), leafCols = ['#ff7a3d', '#ffb72b', '#e8453c', '#c9541f'].map(lin), wingCols = [C.yellow, C.coral, C.pink, C.orange].map(lin);

  return {
    E, groups, floating, base,
    // cam: from orbit()/fit(); season: 0 spring … 3 winter (4 = spring again); sun: degrees round from
    // the camera (negative: from its left); groups: {name: matrix}; air: how much falls (0..1)
    // base: a matrix for the whole town; decorAt: when the floating shapes pop in
    // room: the frame rectangle the plinth was fitted into (the floating shapes take its corners)
    frame(t, { cam, season = 0, sun = -48, people = true, air = 1, groups: gm = {}, fade = 1, look = {}, base: bm = null, decorAt = -99, room = null, decor: showDecor = true } = {}) {
      Object.assign(E.camera, cam);
      const S = seasonAt(season), L = E.look;
      Object.assign(L, { back: S.back, back2: S.back2, ground: S.ground, ground2: S.ground2, field: S.field, field2: S.field2, water: S.water, water2: S.water2,
        light: S.light, shade: S.shade, ao: S.ao, leaf: S.leaf, leaf2: S.leaf2, snow: S.snow, ice: S.ice,
        seasonK: S.w.map(x => smooth(.15, .85, x)) }, look);
      const d = v3.sub(cam.eye, cam.at), az = Math.atan2(d[0], d[2]) + sun * Math.PI / 180, el = S.el * Math.PI / 180;
      E.sun.dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      E.grade.fade = fade; E.grade.fadeCol = S.back;
      for (const [k, m] of Object.entries(gm)) if (groups[k]) groups[k].model = m;
      base.model = bm || M.id();
      let inv = null, zc = 0;
      if (room) { const VP = E._view().VP; inv = M.invert(VP); zc = M.point(VP, cam.at)[2]; }
      for (const f of floating) {
        let at = f.at;
        if (inv) { const x = room[0] + f.r[0] * (room[2] - room[0]), y = room[1] + f.r[1] * (room[3] - room[1]); at = M.point(inv, [x * 2 - 1, 1 - y * 2, zc]); }
        const p = v3.add(at, [0, Math.sin(t * .6 + f.i * 1.7) * .35, 0]), k = springf(t - decorAt - f.i * .11);
        f.mesh.visible = showDecor && k > .002;
        f.mesh.model = M.mul(M.T(...p), M.mul(M.RY(f.spin[1] * t + f.i), M.mul(M.RX(f.spin[0] * t + f.i * .5), M.mul(M.RZ(f.spin[2] * t), M.S(Math.max(k, .001))))));
      }
      // walkers
      const B = [], H = [];
      if (people) {
        let k = 0;
        LOOPS.forEach((Lp, li) => {
          for (let i = 0; i < Lp.n; i++, k++) {
            const sp = .75 + hash(k * 7.3) * .3, w = walkAt(Lp, t * sp + i * 37.1 / Lp.n + hash(k) * 5);
            const bob = Math.abs(Math.sin((t * sp + k) * 7.5)) * .06, m = M.mul(M.T(w.x, .045 + bob, w.z), M.mul(M.RY(w.yaw), M.S(1.25)));
            B.push({ m, tint: [...coats[k % coats.length], 1] }); H.push({ m, tint: [...lin(C.skin[k % C.skin.length]), 1] });
          }
        });
      }
      bodies.set(B); heads.set(H);
      // the air: petals (spring), butterflies (summer), leaves (autumn), snow (winter)
      const amt = S.w.map(x => smooth(.25, .9, x) * air);
      const faller = (n, cap, speed, cols, size, spin) => {
        const out = [], cnt = Math.round(cap * Math.min(1, n));
        for (let i = 0; i < cnt; i++) {
          const h1 = hash(i * 1.37 + cap), h2 = hash(i * 2.71 + 3), h3 = hash(i * 5.17 + 7), top = 10;
          const y = top - ((t * speed * (.8 + h3 * .4) + h1 * top) % top);
          const x = (h2 - .5) * 2 * (PLINTH - .5) + Math.sin(t * .7 + i) * .5 + (top - y) * .12, z = (h3 - .5) * 2 * (PLINTH - .5) + Math.cos(t * .5 + i * 1.3) * .5;
          const s = size * clamp((n * cap - i) / 1) * smooth(0, .6, y) ;
          if (s <= .001) continue;
          out.push({ m: M.mul(M.T(x, y, z), M.mul(M.RY(t * spin + i), M.mul(M.RX(t * spin * 1.3 + i * 2), M.S(s)))), tint: [...cols[i % cols.length], 1] });
        }
        return out;
      };
      fall.petal.set(faller(amt[0], CAP.petal, .7, petalCols, 1, 2.1));
      fall.leaf.set(faller(amt[2], CAP.leaf, .8, leafCols, 1.15, 2.6));
      fall.flake.set(faller(amt[3], CAP.flake, .9, [lin('#ffffff')], 1, 0));
      const wings = [];
      const nb = Math.round(10 * Math.min(1, amt[1]));
      for (let i = 0; i < nb; i++) {
        const c = [(hash(i * 3.3) - .5) * 15, 1.2 + hash(i * 4.1) * 1.4, (hash(i * 5.9) - .5) * 11 + 2.5], r = 1 + hash(i) * .8, a = t * (.6 + hash(i * 2) * .4) + i * 2;
        const p = [c[0] + Math.cos(a) * r, c[1] + Math.sin(t * 2.3 + i) * .3, c[2] + Math.sin(a) * r], yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        const flap = Math.sin(t * 16 + i * 3) * .9, col = [...wingCols[i % wingCols.length], 1], k = smooth(0, 1, amt[1] * 10 - i);
        for (const sgn of [1, -1]) wings.push({ m: M.mul(M.T(...p), M.mul(M.RY(yaw), M.mul(M.RZ(sgn * flap), M.mul(M.RX(Math.PI / 2), M.S(sgn * k, k, k))))), tint: col });
      }
      fall.wing.set(wings);
      E.render(t);
    },
  };
}
