// A regulator, opened: a deadbeat escapement under a pendulum. The escape wheel (train) is held by the
// anchor's ruby pallets (control) and let go half a tooth each time the pendulum passes the middle; the
// pendulum (control) swings A sin(2πt/T). A plate carries the arbors in brass bushes; a column holds it
// over a base. Built in the x-y plane, facing +z.
import { M } from './m.js';
import { Geo, box, lathe, latheZ, rodProfile, polarRing, tube, prism, rrect, TAU } from './forms.js';
import { escapement, DEG } from './gears.js';
import { MAT, DYE, capScrew } from './machines.js';

const T = M.T, RZ = M.RZ;

/** The escape wheel's outline: pointed teeth with a steep locking face leading as it turns clockwise. */
export function escapeOutline(teeth, Rw, Rr) {
  const pts = [], p = TAU / teeth;
  const P = (ang, r) => pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  for (let k = 0; k < teeth; k++) {
    const a = k * p;
    P(a - .006, Rw); P(a + .006, Rw);
    // the back slopes down, a little hollow, to the root; the locking face rises almost radially
    for (let i = 1; i <= 5; i++) { const t = i / 5; P(a + .006 + t * p * .62, Rw - (Rw - Rr) * Math.pow(t, .75)); }
    P(a + p * .8, Rr);
    P(a + p - .03, Rr + (Rw - Rr) * .35); P(a + p - .014, Rw - .4);
  }
  return pts;
}

/** A rod along y from y0 to y1 (a lathe about y). */
const rodY = (g, r, y0, y1, mat = MAT.steelY) => lathe(g, [[0, y0], [r, y0], [r, y1], [0, y1]], mat, { col: '#ffffff', seg: 18 });

export function regulator(S, { c = [0, 0, 0], teeth = 30, Rw = 50, period = 2, amp = 3.4 * DEG, Lp = 190, dyes = {} } = {}) {
  const D = { wheel: DYE.train, anchor: DYE.control, pend: DYE.control, ...dyes };
  const Rr = Rw - 7.5, Dp = Rw * 1.46;
  const O = [0, Dp];                     // the anchor's pivot, above the wheel
  // the wheel: rim, hub and five arms, on its arbor
  const wg = new Geo();
  const rimIn = Rr - 4.5, hubR = 8;
  polarRing(wg, escapeOutline(teeth, Rw, Rr), rimIn, -2.2, 2.2, MAT.anod, { col: D.wheel, crease: .35 });
  tube(wg, 2.2, hubR, -3, 3, MAT.anod, { col: D.wheel });
  for (let k = 0; k < 5; k++) wg.with(RZ(k / 5 * TAU + .3), () => prism(wg, [[hubR - 1, -2.6], [rimIn + .5, -1.7], [rimIn + .5, 1.7], [hubR - 1, 2.6]], [], -1.6, 1.6, MAT.anod, { col: D.wheel, crease: .2 }));
  latheZ(wg, rodProfile(2.2, -22, 9), MAT.steel, { col: '#ffffff', seg: 20 });
  const wheel = S.mesh(wg);
  // the anchor (built about its pivot): a yoke that arches over the wheel, a stem up to the hub, and
  // a ruby pallet at each end reaching down between the teeth
  const ag = new Geo();
  const toA = ([x, y]) => [x - O[0], y - O[1]];
  const yoke = [], r0 = Rw + 6, r1 = Rw + 13, a0 = 33 * DEG, a1 = 147 * DEG;
  for (let i = 0; i <= 36; i++) { const a = a0 + (a1 - a0) * i / 36; yoke.push(toA([Math.cos(a) * r1, Math.sin(a) * r1])); }
  for (let i = 36; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 36; yoke.push(toA([Math.cos(a) * r0, Math.sin(a) * r0])); }
  prism(ag, yoke, [], -2.4, 2.4, MAT.anod, { col: D.anchor, crease: .4 });
  prism(ag, [[-4.2, -(Dp - r1) - 1.5], [4.2, -(Dp - r1) - 1.5], [3.4, -6], [-3.4, -6]], [], -2.4, 2.4, MAT.anod, { col: D.anchor, crease: .2 });
  tube(ag, 2.2, 9, -3, 3, MAT.anod, { col: D.anchor });
  for (const a of [45 * DEG, 135 * DEG]) {
    const q = toA([Math.cos(a) * (Rw - 1), Math.sin(a) * (Rw - 1)]);
    ag.with(T(q[0], q[1], 0), () => ag.with(RZ(a), () => box(ag, [-1.6, -2.1, -2.6], [8.2, 2.1, 2.6], MAT.jewel, { ch: .45, col: '#c4123c' })));
  }
  latheZ(ag, rodProfile(2.2, -22, 9), MAT.steel, { col: '#ffffff', seg: 20 });
  const anchor = S.mesh(ag);
  // the pendulum (about the same pivot, behind the wheel): rod, a crutch hub, a lens bob, a rating nut
  const pg = new Geo();
  pg.with(T(0, 0, -10), () => {
    rodY(pg, 2.1, -Lp - 46, 4);
    tube(pg, 2.2, 6.5, -4, 4, MAT.anod, { col: D.pend });
    pg.with(T(0, -Lp, 0), () => latheZ(pg, [[0, -7.5], [16, -6.7, true], [27, -3.3, true], [31, 0, true], [27, 3.3, true], [16, 6.7, true], [0, 7.5]], MAT.anod, { col: D.pend, seg: 72 }));
    pg.with(T(0, -Lp - 37, 0), () => pg.with(M.RX(Math.PI / 2), () => tube(pg, 2.1, 5.6, -3.5, 3.5, MAT.brass, { col: '#ffffff', seg: 6 })));
  });
  const pend = S.mesh(pg);
  // the frame: a plate behind the escapement with brass bushes and screws, a column down to a base
  const fg = new Geo();
  const pw = Rw + 24, py0 = -Rw - 22, py1 = Dp + 20;
  prism(fg, rrect(pw * 2, py1 - py0, 14, 0, (py0 + py1) / 2), [], -26, -20, MAT.blast, { col: DYE.frame, crease: .5 });
  for (const [x, y] of [[0, 0], O]) fg.with(T(x, y, 0), () => tube(fg, 2.25, 7, -20, -16, MAT.brass, { col: '#ffffff' }));
  for (const [x, y] of [[-pw + 9, py1 - 9], [pw - 9, py1 - 9], [-pw + 9, py0 + 9], [pw - 9, py0 + 9]]) fg.with(T(x, y, -20 + 3.5), () => capScrew(fg, 3.2));
  const floorY = -c[1];
  box(fg, [-70, floorY, -64], [70, floorY + 12, 30], MAT.blast, { ch: 1.2, col: DYE.frame });
  box(fg, [-11, floorY + 12, -44], [11, py0 + 30, -26], MAT.blast, { ch: 1.2, col: DYE.frame });
  const frame = S.mesh(fg);
  const place = m => M.mul(T(...c), m);
  frame.model = place(M.id());
  // the wheel's phase: when the pendulum is out to the left, the left pallet sits in a gap
  const pose = (t, phase = .6 * DEG) => {
    const e = escapement(t, { T: period, A: amp, teeth });
    wheel.model = place(RZ(e.wheel + phase));
    anchor.model = place(M.mul(T(O[0], O[1], 0), RZ(e.pend)));
    pend.model = anchor.model;
    return e;
  };
  const W = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const yb = Dp - Lp;
  const bounds = [W(-pw, py1, -26), W(pw, py1, -26), W(-pw, py1, 8), W(pw, py1, 8), W(-34, yb - 40, 0), W(34, yb - 40, 0), W(-70, -c[1], 30), W(70, -c[1], 30), W(-70, -c[1], -64), W(70, -c[1], -64)];
  return { pose, bounds, O: W(O[0], O[1]), wheelC: W(0, 0), Lp, Dp, Rw, amp, period, W, bob: (e) => W(Math.sin(e.pend) * Lp, Dp - Math.cos(e.pend) * Lp, 0) };
}
