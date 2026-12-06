// The invented mechanisms of the preset, built from closed parts (forms.js) and moved by true
// kinematics (gears.js). Each builder adds its meshes to a studio and returns pose(t) (sets every
// transform for that moment and returns what it computed: angles, speeds, ticks) and anchors (named
// points on the parts, in the world, for labels). Every subsystem is anodised in its dye (DYE).
// Units are millimetres; y is up.
import { M, v3 } from './m.js';
import { Geo, box, lathe, latheZ, rodProfile, polarRing, tube, prism, circle, hole, linkOutline, rrect, TAU } from './forms.js';
import { gear, gearOutline, radii, planetary, meshAngle, DEG } from './gears.js';

/** The dyes (theme.css holds the same values). */
export const DYE = { drive: '#ef5527', train: '#2b66dc', control: '#7b4bdb', motion: '#0e9e8e', output: '#e3a20b', frame: '#c4c8cd' };
export const dyeOf = (name, fallback = DYE.drive) => DYE[name] || (/^#[0-9a-f]{6}$/i.test(String(name || '')) ? name : fallback);

export const MAT = {
  anod: { kind: 'anod', rough: .3, finish: 'turned' },
  anodX: { kind: 'anod', rough: .34, finish: 'x' },
  anodY: { kind: 'anod', rough: .34, finish: 'y' },
  steel: { kind: 'steel', rough: .1, finish: 'turned' },
  steelY: { kind: 'steel', rough: .12, finish: 'y' },
  oxide: { kind: 'oxide', rough: .32, finish: 'turned' },
  blast: { kind: 'blast', rough: .55, finish: 'x' },
  brass: { kind: 'brass', rough: .2, finish: 'turned' },
  jewel: { kind: 'jewel', rough: .06 },
  enamel: { kind: 'enamel', rough: .25 },
  rubber: { kind: 'rubber', rough: .7 },
};

const T = M.T, RZ = M.RZ;
const at = (c, p) => [c[0] + p[0], c[1] + p[1], c[2] + p[2]];

/** A screw head seen from above (socket cap), about z, its top at z = 0. */
export function capScrew(g, r, h = r * 1.1) {
  latheZ(g, [[0, -h], [r * .96, -h], [r, -h + r * .1], [r, -r * .12, true], [r * .9, 0], [r * .5, 0], [r * .5, -h * .45], [0, -h * .45]], MAT.oxide, { seg: 28, col: '#ffffff' });
  return g;
}

/**
 * A planetary gearbox, opened: sun (drive), three planets (train), the fixed ring (control), the
 * carrier with its output shaft (output), in a housing of bead-blasted aluminium that a section plane
 * cuts. The axis runs along z through `c`. pose(t, carrierTurns) turns the carrier.
 */
export function planetaryBox(S, { c = [0, 130, 0], m = 2.4, zs = 18, zp = 27, n = 3, w = 16, dyes = {} } = {}) {
  const D = { sun: DYE.drive, planet: DYE.train, ring: DYE.control, carrier: DYE.output, ...dyes };
  const P = planetary({ zs, zp, n, m });
  const R = radii(P.zr, m), rimR = R.r + 3.6 * m;
  // the parts that turn are built about their own axis and placed each frame
  const sun = S.mesh(gear(new Geo(), zs, m, w, MAT.anod, { col: D.sun, spokes: 0, bore: 4.5 }));
  const sunShaft = S.mesh(latheZ(new Geo(), rodProfile(4.5, -w / 2 - 2, w / 2 + 70), MAT.steel, { col: '#ffffff', seg: 28 }));
  const sunHub = S.mesh(tube(new Geo(), 4.5, 10, w / 2 + 22, w / 2 + 40, MAT.anod, { col: D.sun, seg: 40 }));
  const pg = new Geo();
  gear(pg, zp, m, w, MAT.anod, { col: D.planet, spokes: 0, bore: 5, holes: 4 });
  const planets = [], pins = [];
  const pinGeo = latheZ(new Geo(), rodProfile(5, -w / 2 - 9, w / 2 + 2.5), MAT.steel, { col: '#ffffff', seg: 24 });
  for (let k = 0; k < n; k++) { planets.push(S.mesh(pg)); pins.push(S.mesh(pinGeo)); }
  // the ring stands still: it is the reaction member, part of the housing
  const ring = S.mesh(gear(new Geo(), P.zr, m, w, MAT.anod, { col: D.ring, internal: true, rim: rimR }));
  ring.model = T(...c);
  // the carrier: a plate behind the gears holding the planet pins, and the output shaft
  const ca = P.a, cr = 15;
  const plate = [];
  for (let k = 0; k < n; k++) {
    const b = k / n * TAU;
    for (let i = 0; i <= 10; i++) { const a = b - Math.PI / 2.6 + i / 10 * (Math.PI / 1.3); plate.push([Math.cos(b) * ca + Math.cos(a) * cr, Math.sin(b) * ca + Math.sin(a) * cr]); }
  }
  const carrierGeo = new Geo();
  prism(carrierGeo, plate, [], -w / 2 - 10, -w / 2 - 3, MAT.anod, { col: D.carrier, crease: .9 });
  tube(carrierGeo, 0.01, 13, -w / 2 - 24, -w / 2 - 9.5, MAT.anod, { col: D.carrier });
  latheZ(carrierGeo, rodProfile(7, -w / 2 - 80, -w / 2 - 20), MAT.steel, { col: '#ffffff', seg: 28 });
  const carrier = S.mesh(carrierGeo);
  // the housing: a drum round the ring, a back wall with a boss for the output bearing, a front ring
  const hz0 = -w / 2 - 16, hz1 = w / 2 + 3;
  const hg = new Geo();
  tube(hg, rimR - .2, rimR + 9, hz0, hz1, MAT.blast, { col: DYE.frame, seg: 96 });
  tube(hg, 20, rimR + 9, hz0 - 7, hz0, MAT.blast, { col: DYE.frame, seg: 96 });
  tube(hg, 9, 22, hz0 - 22, hz0 - 7, MAT.blast, { col: DYE.frame, seg: 48 });
  const housing = S.mesh(hg, { clip: true });
  housing.model = T(...c);
  // bearings in the bosses (steel rings), cut with the housing
  const bg = new Geo();
  tube(bg, 7, 13.5, hz0 - 21, hz0 - 9, MAT.steel, { col: '#ffffff', seg: 40 });
  const bear = S.mesh(bg, { clip: true }); bear.model = T(...c);
  // screws hold the ring in the drum
  const sg = new Geo();
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + Math.PI / 12; sg.with(T(Math.cos(a) * (R.r + 2.6 * m), Math.sin(a) * (R.r + 2.6 * m), w / 2 + 2.2), () => capScrew(sg, 2.1)); }
  const screws = S.mesh(sg); screws.model = T(...c);
  // the stand: a base plate and a post behind the drum, so nothing stands in front of the gears
  const fg = new Geo();
  box(fg, [-rimR * .8, 0, hz0 - 40], [rimR * .8, 12, hz1 + 30], MAT.blast, { ch: 1.2, col: DYE.frame });
  prism(fg, [[-rimR * .5, 12], [rimR * .5, 12], [rimR * .3, c[1] - rimR * .55], [-rimR * .3, c[1] - rimR * .55]], [], hz0 - 22, hz0 - 7, MAT.blast, { col: DYE.frame, crease: .2 });
  for (const x of [-1, 1]) for (const zz of [hz0 - 30, hz1 + 20]) fg.with(T(x * rimR * .66, 12 + 2.4, zz), () => fg.with(M.RX(-Math.PI / 2), () => capScrew(fg, 2.8)));
  const foot = S.mesh(fg);
  const pose = (carrierAngle) => {
    const s = P.at(carrierAngle);
    sun.model = M.mul(T(...c), RZ(s.sun)); sunShaft.model = sun.model; sunHub.model = sun.model;
    s.planets.forEach((p, k) => { planets[k].model = M.mul(T(c[0] + p.x, c[1] + p.y, c[2]), RZ(p.phi)); pins[k].model = planets[k].model; });
    carrier.model = M.mul(T(...c), RZ(s.carrier));
    return s;
  };
  const anchors = s => ({
    sun: at(c, [Math.cos(.9) * 12, Math.sin(.9) * 12, w / 2]),
    planet: at(c, [s.planets[0].x + Math.cos(s.planets[0].beta + .6) * 20, s.planets[0].y + Math.sin(s.planets[0].beta + .6) * 20, w / 2]),
    ring: at(c, [Math.cos(2.2) * (R.ra + 2.5 * m), Math.sin(2.2) * (R.ra + 2.5 * m), w / 2]),
    carrier: at(c, [0, -6, -w / 2 - 80]),
    housing: at(c, [Math.cos(-.6) * (rimR + 6), Math.sin(-.6) * (rimR + 6), hz1]),
  });
  const bounds = [at(c, [-rimR * .8, -c[1], hz0 - 40]), at(c, [rimR * .8, -c[1], hz1 + 30]), at(c, [-rimR * .8, -c[1], hz1 + 30]), at(c, [rimR * .8, -c[1], hz0 - 40]), at(c, [-rimR - 9, -c[1] + 12, hz0 - 22]), at(c, [rimR + 9, rimR + 9, hz1]), at(c, [-rimR - 9, rimR + 9, hz1]), at(c, [rimR + 9, -c[1], hz1]), at(c, [0, 0, w / 2 + 70]), at(c, [0, 0, -w / 2 - 80])];
  return { P, pose, anchors, bounds, parts: { sun, planets, ring, carrier, housing }, axis: c, rimR, hz1 };
}
