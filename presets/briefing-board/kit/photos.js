/**
 * briefing-board photos: the photographs on the board, taken in code in the small studio from the
 * teardown preset (studio.js, engine.js) and then printed (`develop`).
 *
 * - `photo('angle' | 'cast' | 'lattice')`: one prototype console lying on its side on a grey paper
 *   sweep under a softbox, a bolt and a washer beside it for scale (the sample photos of each option);
 * - `photo('rig')`: the cast console bolted to the blue-grey plate of a test rig, a hydraulic
 *   cylinder with its load cell pressing on the arm's tip and a dial gauge under it, in the lab's light;
 * - `photo('facade')`: the outdoor unit of the heat pump on two cast consoles on a rendered house
 *   wall in afternoon sun, a window to the left, a downpipe to the right.
 *
 * The consoles are built from the same geometry as their drawings (study.js `consoleOf`). One
 * engine per scene renders every photo it needs once; `develop` copies a render into a print:
 * a warm grade, a lifted black like photo paper's, a vignette and a fine grain, all seeded.
 */
import { makeStudio, orbit, fit, corners, v3, M } from './studio.js';
import { Geo, box, prism, lathe, latheZ, tube, tubePath, circle } from './forms.js';
import { consoleOf } from './study.js';

const TAU = Math.PI * 2;

/** How each prototype is made: hot-dip galvanised steel, blasted cast aluminium, black sintered nylon. */
export const FINISH = {
  angle: { mat: { kind: 'blast', rough: .5 }, col: '#a9aeb1' },
  cast: { mat: { kind: 'blast', rough: .4 }, col: '#c9ccce' },
  lattice: { mat: { kind: 'plastic', rough: .86 }, col: '#3a3c40' },
};
const MAT = {
  steel: { kind: 'steel', rough: .18, finish: 'turned' },
  zinc: { kind: 'blast', rough: .45 },
  black: { kind: 'oxide', rough: .45, finish: 'turned' },
  paint: { kind: 'plastic', rough: .5 },
  enamel: { kind: 'enamel', rough: .32 },
  rubber: { kind: 'rubber', rough: .8 },
  render: { kind: 'sweep', rough: .95 },
  glass: { kind: 'enamel', rough: .06 },
};

/** A console of `kind` in its own space (x out from the wall, y up, z across), built into g. */
export function consoleGeo(g, kind, { mat, col } = {}) {
  const F = FINISH[kind], C = consoleOf(kind), m = mat || F.mat, c = col || F.col;
  for (const p of C.parts) {
    if (p.plane === 'xy') prism(g, p.outer, p.holes, p.d0, p.d1, m, { col: c });
    else if (p.plane === 'xz') g.with(M.RX(Math.PI / 2), () => prism(g, p.outer, p.holes, -p.d1, -p.d0, m, { col: c }));
    else g.with(M.RY(-Math.PI / 2), () => prism(g, p.outer, p.holes, -p.d1, -p.d0, m, { col: c }));
  }
  return C;
}

const hexagon = r => circle(r, 6, 0, 0, 0);

/** A hex bolt M10 along +z from its head (at z 0) to its tip, head across flats 17. */
function bolt(g, len = 60, { col = '#d6d8da' } = {}) {
  prism(g, hexagon(9.8), [], -6.4, 0, MAT.zinc, { col });
  latheZ(g, [[0, 0], [5, 0], [5, len - 1], [4.2, len], [0, len]], MAT.zinc, { col, seg: 20 });
}

// ---------------------------------------------------------------- the studio and the shots

/**
 * The studio of a scene and what it can photograph: call `shoot(name, ...)` for each photo the scene
 * needs (each is rendered once and returned as a developed print).
 */
export function studio({ w = 1200, h = 800 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const S = makeStudio(canvas, w, h, { paper: PAPER, soft: .2, depth: 1.4, exposure: 1.02 });
  const built = {};
  const sets = { console: buildConsoles, rig: buildRig, facade: buildFacade };
  const need = name => (built[name] ||= sets[name](S));
  const hideAll = () => { for (const k of Object.keys(built)) for (const m of built[k].meshes) m.visible = false; };
  return {
    S, canvas,
    /** A console of `kind` on the sweep. */
    console(kind, o = {}) { const B = need('console'); hideAll(); return consoleShot(S, B, kind, o); },
    /** The test rig with a console of `kind`. */
    rig(kind = 'cast', o = {}) { const B = need('rig'); hideAll(); return rigShot(S, B, kind, o); },
    /** The unit on its consoles on the house wall. */
    facade(o = {}) { const B = need('facade'); hideAll(); return facadeShot(S, B, o); },
  };
}

function buildConsoles(S) {
  const meshes = [], cons = {};
  for (const kind of ['angle', 'cast', 'lattice']) {
    const g = new Geo();
    consoleGeo(g, kind);
    cons[kind] = S.mesh(g); meshes.push(cons[kind]);
  }
  const bg = new Geo();
  bg.with(M.of(M.T(0, 8.5, 0), M.RY(0)), () => bolt(bg, 70));
  bg.with(M.of(M.T(38, 0, 26), M.RX(-Math.PI / 2)), () => tube(bg, 5.3, 10.2, 0, 2.2, MAT.zinc, { col: '#d6d8da', seg: 36 }));
  const extras = S.mesh(bg); meshes.push(extras);
  return { meshes, cons, extras };
}

/** A console lying on its side on the sweep, seen from above at three quarters. */
function consoleShot(S, B, kind, { seed = 1, sweep = '#bdbbb6', az = -0.32, el = 0.92 } = {}) {
  const C = consoleOf(kind), z0 = Math.min(...C.parts.map(p => (p.plane === 'xy' ? p.d0 : p.plane === 'zy' ? Math.min(...p.outer.map(q => q[0])) : Math.min(...p.outer.map(q => q[1])))));
  // lying on its side: the profile up, its wall plate at the back; centred on the sweep
  const m = M.of(M.T(-C.L / 2 + 40, -z0, C.H / 2 - 30), M.RX(-Math.PI / 2));
  const mesh = B.cons[kind];
  mesh.model = m; mesh.visible = true;
  B.extras.model = M.of(M.T(C.L / 2 - 120, 0, C.H / 2 + 50), M.RY(0.5)); B.extras.visible = true;
  S.sheet.visible = true; S.sheet.tint = tintOf(sweep);
  const pts = corners([-C.L / 2 + 30, 0, -C.H / 2 - 40], [C.L / 2 + 50, 50, C.H / 2 + 80]);
  const ctr = [20, 20, 10];
  const cam = fit(S.E, orbit(ctr, 1400, el, az, 0.36), pts, [0.08, 0.1, 0.92, 0.9]);
  S.E.key.tan = 0.2;
  S.frame({ cam, center: ctr, radius: 420, keyAz: -48, keyEl: 58, keyDist: 2600, light: 1.05, floor: 1 });
  return develop(S, { seed, warm: 0.6 });
}

function buildRig(S) {
  const meshes = [], cons = {};
  for (const kind of ['angle', 'cast', 'lattice']) {
    const g = new Geo(), C = consoleGeo(g, kind), t = { angle: 4, cast: 10, lattice: 8 }[kind], z = kind === 'angle' ? -4 : 0;
    for (const y of C.holes) g.with(M.of(M.T(t, y, z), M.RY(Math.PI / 2)), () => { prism(g, hexagon(9.8), [], 2.2, 9, MAT.zinc, { col: '#d0d3d5' }); tube(g, 5.3, 10.5, 0, 2.2, MAT.zinc, { col: '#d0d3d5', seg: 32 }); });
    cons[kind] = S.mesh(g); meshes.push(cons[kind]);
  }
  const g = new Geo(), paint = '#4c5a6b', dark = '#353d48';
  // the reaction plate with its T-slots, the adapter plate, the crosshead over the arm
  box(g, [-60, 0, -560], [0, 1460, 560], MAT.paint, { col: paint, ch: 3 });
  for (const z of [-430, -170, 170, 430]) box(g, [0, 0, z - 22], [5, 1460, z + 22], MAT.paint, { col: dark, ch: 1 });
  box(g, [0, 470, -120], [22, 900, 120], MAT.zinc, { col: '#b8bcbf', ch: 2 });
  for (const [y, z] of [[500, -90], [500, 90], [870, -90], [870, 90]]) g.with(M.of(M.T(22, y, z), M.RY(Math.PI / 2)), () => prism(g, hexagon(9.8), [], 0, 7, MAT.black, { col: '#ffffff' }));
  box(g, [0, 1200, -70], [600, 1290, 70], MAT.paint, { col: paint, ch: 4 });
  box(g, [0, 1100, -50], [140, 1200, 50], MAT.paint, { col: paint, ch: 3 });
  // the cylinder hanging from the crosshead, its rod, the load cell and its cable, the pad
  const X = 452;
  g.with(M.T(X, 0, 0), () => {
    lathe(g, [[0, 1080], [52, 1080], [56, 1086], [56, 1194], [52, 1200], [0, 1200]], MAT.enamel, { col: '#2c2f34', seg: 48 });
    lathe(g, [[0, 1066], [58, 1066], [60, 1068], [60, 1080], [0, 1080]], MAT.black, { col: '#ffffff', seg: 48 });
    lathe(g, [[0, 900], [17, 900], [17, 1066], [0, 1066]], MAT.steel, { col: '#ffffff', seg: 32 });
    lathe(g, [[0, 858], [38, 858], [40, 861], [40, 897], [38, 900], [0, 900]], MAT.zinc, { col: '#c4c8cc', seg: 40 });
  });
  tubePath(g, [[X + 40, 880, 0], [X + 70, 884, 0], [X + 96, 920, 0], [X + 110, 1010, 10], [X + 120, 1190, 20]], 4, MAT.rubber, { col: '#1d1e20', sides: 8 });
  box(g, [X - 22, 820, -28], [X + 22, 858, 28], MAT.steel, { col: '#ffffff', ch: 1.5 });
  // the dial gauge under the tip, its plunger on the arm's underside, on a stand with a magnetic base
  box(g, [X + 60, 0, -40], [X + 130, 60, 40], MAT.black, { col: '#ffffff', ch: 3 });
  g.with(M.T(X + 95, 60, 0), () => lathe(g, [[0, 0], [7, 0], [7, 630], [0, 630]], MAT.steel, { col: '#ffffff', seg: 16 }));
  g.with(M.T(X + 95, 666, 0), () => box(g, [-12, -10, -12], [12, 10, 12], MAT.black, { col: '#ffffff', ch: 1.5 }));
  tubePath(g, [[X + 95, 666, 0], [X + 30, 666, 0]], 5, MAT.steel, { col: '#ffffff', sides: 10 });
  g.with(M.T(X, 660, -11), () => {
    // the dial: a body about z facing the camera, a white face, a bezel, ticks, a red needle
    latheZ(g, [[0, 0], [34, 0], [36, 3], [36, 22], [0, 22]], MAT.zinc, { col: '#c9cdd1', seg: 48 });
    latheZ(g, [[0, 22], [30, 22], [30, 22.6], [0, 22.6]], MAT.enamel, { col: '#f4f3ee', seg: 48 });
    latheZ(g, [[30, 22], [36, 22], [36, 27], [31, 27], [30, 22]], MAT.black, { col: '#ffffff', seg: 48 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; g.with(M.of(M.T(Math.cos(a) * 26, Math.sin(a) * 26, 22.7), M.RZ(a)), () => box(g, [-3, -0.5, 0], [3, 0.5, 0.3], MAT.black, { col: '#ffffff', ch: 0.1 })); }
    g.with(M.of(M.T(0, 0, 23), M.RZ(1.2)), () => box(g, [-3, -0.6, 0], [25, 0.6, 0.6], MAT.paint, { col: '#c0281f', ch: 0.1 }));
    g.with(M.T(0, 0, 11), () => lathe(g, [[0, 36], [4, 36], [4, 138], [0, 138]], MAT.steel, { col: '#ffffff', seg: 16 }));
  });
  const rig = S.mesh(g); meshes.push(rig);
  return { meshes, cons, rig };
}

/** The console of `kind` in the test rig, seen from the front at a slant, in the lab's light. */
function rigShot(S, B, kind, { seed = 2 } = {}) {
  const mesh = B.cons[kind];
  mesh.model = M.T(22, 520, 0); mesh.visible = true;
  B.rig.model = M.id(); B.rig.visible = true;
  S.sheet.visible = true; S.sheet.tint = tintOf('#5d6166');
  const pts = corners([-20, 430, -140], [600, 1300, 140]);
  const ctr = [260, 820, 0];
  const cam = fit(S.E, orbit(ctr, 2400, 0.16, 0.62, 0.32), pts, [0.06, 0.04, 0.94, 0.98]);
  S.E.key.tan = 0.28;
  S.frame({ cam, center: ctr, radius: 760, keyAz: -40, keyEl: 52, keyDist: 3400, light: 1.1, floor: 1 });
  return develop(S, { seed, warm: 0.25, vignette: 0.28 });
}

function buildFacade(S) {
  const meshes = [], g = new Geo(), render = '#ddd5c6', plinth = '#8e8c87';
  // the wall in four pieces round the window, its plinth, the ground
  const WX0 = -2400, WX1 = 2400, WT = -320, win = [-1950, -1050, 950, 2250];
  box(g, [WX0, 0, WT], [win[0], 3000, 0], MAT.render, { col: render, ch: 0 });
  box(g, [win[1], 0, WT], [WX1, 3000, 0], MAT.render, { col: render, ch: 0 });
  box(g, [win[0], 0, WT], [win[1], win[2], 0], MAT.render, { col: render, ch: 0 });
  box(g, [win[0], win[3], WT], [win[1], 3000, 0], MAT.render, { col: render, ch: 0 });
  box(g, [WX0, 0, 0], [WX1, 300, 4], MAT.render, { col: plinth, ch: 0 });
  box(g, [WX0, -40, 0], [WX1, 0, 2400], MAT.render, { col: '#a19d95', ch: 0 });
  // the window: a frame set back in the reveal, the glass, the sill
  const fz = -150;
  box(g, [win[0], win[2], fz - 70], [win[1], win[3], fz - 60], MAT.glass, { col: '#26303a', ch: 0 });
  for (const [a, b] of [[[win[0], win[2], fz - 80], [win[0] + 70, win[3], fz]], [[win[1] - 70, win[2], fz - 80], [win[1], win[3], fz]], [[win[0], win[3] - 70, fz - 80], [win[1], win[3], fz]], [[win[0], win[2], fz - 80], [win[1], win[2] + 70, fz]], [[(win[0] + win[1]) / 2 - 35, win[2], fz - 80], [(win[0] + win[1]) / 2 + 35, win[3], fz]]]) box(g, a, b, MAT.paint, { col: '#3a3d42', ch: 3 });
  box(g, [win[0] - 30, win[2] - 30, fz], [win[1] + 30, win[2], 50], MAT.zinc, { col: '#b9bcbf', ch: 2 });
  // the downpipe and its brackets
  g.with(M.T(1380, 0, 90), () => lathe(g, [[0, 0], [50, 0], [50, 3000], [0, 3000]], MAT.zinc, { col: '#b6babd', seg: 36 }));
  for (const y of [500, 1700, 2700]) box(g, [1320, y, 0], [1440, y + 30, 150], MAT.zinc, { col: '#a7abae', ch: 2 });
  // the outdoor unit: the case, its lid, the fan behind its grille, a service panel, pads
  const U = [-520, 400, 50, 520, 1160, 430];
  box(g, [U[0], U[1], U[2]], [U[3], U[4], U[5]], MAT.enamel, { col: '#e8e7e2', ch: 8 });
  box(g, [U[0] - 12, U[4], U[2] - 10], [U[3] + 12, U[4] + 22, U[5] + 12], MAT.enamel, { col: '#dcdbd6', ch: 5 });
  const fc = [-130, 780], fr = 300;
  g.with(M.T(fc[0], fc[1], U[5]), () => {
    tube(g, fr, fr + 16, -2, 18, MAT.enamel, { col: '#d4d3ce', seg: 72 });
    latheZ(g, [[0, 0.5], [fr, 0.5], [fr, 1.5], [0, 1.5]], MAT.paint, { col: '#17191b', seg: 72 });
    for (let i = 0; i < 4; i++) g.with(M.of(M.T(0, 0, 5), M.RZ(i * TAU / 4 + 0.4)), () => prism(g, [[40, -20], [250, -70], [280, 40], [60, 30]], [], -2, 2, MAT.paint, { col: '#34373b' }));
    latheZ(g, [[0, 1], [70, 1], [72, 4], [72, 12], [0, 12]], MAT.paint, { col: '#2a2c2f', seg: 36 });
    for (const r of [70, 125, 180, 235]) tube(g, r - 2.5, r + 2.5, 12, 16, MAT.black, { col: '#ffffff', seg: 72 });
    for (let i = 0; i < 4; i++) g.with(M.RZ(i * TAU / 4 + TAU / 8), () => box(g, [0, -2.5, 12], [fr, 2.5, 16], MAT.black, { col: '#ffffff', ch: 0.5 }));
  });
  box(g, [250, 480, U[5]], [490, 1080, U[5] + 4], MAT.enamel, { col: '#f0efea', ch: 1 });
  for (let i = 0; i < 9; i++) box(g, [270, 560 + i * 48, U[5] + 4], [470, 572 + i * 48, U[5] + 9], MAT.enamel, { col: '#d6d5d0', ch: 1 });
  for (const x of [-330, 330]) box(g, [x - 30, 380, 120], [x + 30, 400, 380], MAT.rubber, { col: '#202124', ch: 2 });
  // the pipes from the side valves in a white duct back to the wall, through a square rosette
  box(g, [U[3], 470, 0], [U[3] + 86, 556, 290], MAT.paint, { col: '#eeede8', ch: 5 });
  box(g, [U[3] - 26, 444, 0], [U[3] + 112, 582, 7], MAT.paint, { col: '#e2e0da', ch: 2 });
  box(g, [U[3] + 86, 488, 236], [U[3] + 92, 538, 270], MAT.rubber, { col: '#3a3c40', ch: 1 });
  const house = S.mesh(g); meshes.push(house);
  // the two consoles, wall plates on the wall, arms out under the unit
  const cg = new Geo();
  for (const x of [-330, 330]) cg.with(M.of(M.T(x, 80, 0), M.RY(-Math.PI / 2)), () => consoleGeo(cg, 'cast'));
  for (const x of [-330, 330]) for (const y of [80 + 45, 80 + 255]) cg.with(M.T(x, y, 10), () => prism(cg, hexagon(9.8), [], 0, 7, MAT.zinc, { col: '#d0d3d5' }));
  const cons = S.mesh(cg); meshes.push(cons);
  return { meshes, house, cons, unit: U };
}

/** The unit on the wall in the afternoon sun, from a little to the right, at eye height. */
function facadeShot(S, B, { seed = 3 } = {}) {
  B.house.visible = true; B.house.model = M.id(); B.cons.visible = true; B.cons.model = M.id();
  S.sheet.visible = false;
  const U = B.unit, ctr = [0, 760, 240];
  const pts = corners([U[0] - 760, 40, 0], [U[3] + 900, U[4] + 260, U[5]]);
  const cam = fit(S.E, orbit(ctr, 4200, 0.1, 0.38, 0.4), pts, [0.02, 0.04, 0.98, 0.96]);
  S.E.key.tan = 0.03;
  S.frame({ cam, center: [0, 900, 100], radius: 1700, keyAz: -62, keyEl: 46, keyDist: 9000, light: 1.35, floor: 1 });
  return develop(S, { seed, warm: 1, vignette: 0.2 });
}

const PAPER = '#c7c5c0';
const linOf = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };

/**
 * The photographs a page has taken, by name ('angle', 'cast', 'lattice', 'rig', 'facade'): each is
 * taken once, when first asked for, in one studio for the page (they do not depend on the frame).
 */
export const photo = (() => {
  let cam = null;
  const shots = {}, seeds = { angle: 1, cast: 2, lattice: 3 };
  return name => {
    if (shots[name]) return shots[name];
    cam ||= studio();
    shots[name] = name === 'rig' ? cam.rig('cast') : name === 'facade' ? cam.facade() : cam.console(name, { seed: seeds[name] || 1 });
    return shots[name];
  };
})();

/** A tint that turns the sweep (built in PAPER) into another colour. */
const tintOf = hex => { const a = linOf(hex), p = linOf(PAPER); return [a[0] / p[0], a[1] / p[1], a[2] / p[2], 1]; };

// ---------------------------------------------------------------- the print

/**
 * The render as a print: a warm grade (warm highlights, a cooler shadow), black lifted to photo
 * paper's, a vignette and a seeded grain. Returns a canvas of the render's size.
 */
export function develop(S, { seed = 1, warm = 0.6, vignette = 0.22, grain = 5 } = {}) {
  const src = S.E.canvas || S.canvas || S.E.gl.canvas, w = src.width, h = src.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  let a = (seed * 2654435761) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
    const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    // warm highlights, a cool shadow
    const hi = l * l, lo = (1 - l) * (1 - l);
    r += warm * (0.035 * hi - 0.012 * lo); gg += warm * (0.012 * hi - 0.004 * lo); b += warm * (-0.03 * hi + 0.016 * lo);
    // the paper's black and white
    r = 0.035 + r * 0.94; gg = 0.035 + gg * 0.94; b = 0.04 + b * 0.935;
    const v = 1 - vignette * ((Math.hypot(x - cx, y - cy) / R) ** 2.2);
    const n = (rnd() + rnd() - 1) * grain * (0.6 + 1.6 * l * (1 - l)) / 255;
    d[i] = Math.max(0, Math.min(255, (r * v + n) * 255));
    d[i + 1] = Math.max(0, Math.min(255, (gg * v + n) * 255));
    d[i + 2] = Math.max(0, Math.min(255, (b * v + n) * 255));
  }
  g.putImageData(img, 0, 0);
  return c;
}

export { v3 };
