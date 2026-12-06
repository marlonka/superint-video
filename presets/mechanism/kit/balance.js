// An equal-arm balance: a beam (control) on a knife edge at the top of a turned column, a pan hanging
// from each end on three wires, slotted weights in one dye per side. While the weights are set onto
// the pans one by one, two arrest posts hold the pans level; then the posts drop, and the beam swings
// to the side of the heavier load and settles: a damped pendulum whose angle is its exact step
// response, against rubber stops at ±13°. A pointer on the beam reads the angle on a scale.
// Built about the pivot over the middle of the base; pure function of time.
import { M } from './m.js';
import { Geo, box, lathe, latheZ, prism, tubePath, ccw, TAU } from './forms.js';
import { MAT, DYE, capScrew } from './machines.js';
import { tint } from './studio.js';

const T = M.T, RZ = M.RZ, RX = M.RX, D2R = Math.PI / 180;
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The step response of a damped pendulum (period P, damping ratio z) τ after the step. */
function step(tau, P = 1.2, z = .27) {
  if (tau <= 0) return 0;
  const w = TAU / P, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + z / Math.sqrt(1 - z * z) * Math.sin(wd * tau));
}

export function balance(S, { c = [0, 0, 0], La = 160, Hc = 300, Lh = 170, dyes = {} } = {}) {
  const D = { beam: DYE.control, left: DYE.train, right: DYE.drive, ...dyes };
  const P = [c[0], c[1] + Hc, c[2]], Lp = 172, stop = 13 * D2R;
  // the beam: a tapered bar, a hub, the knife edge under it and a pointer in front
  const bg = new Geo();
  const beamOut = [[-La - 9, -4.5], [-La - 9, 4.5], [-22, 11], [0, 17], [22, 11], [La + 9, 4.5], [La + 9, -4.5], [22, -10], [0, -13], [-22, -10]];
  prism(bg, ccw(beamOut), [], -5, 5, MAT.anodX, { col: D.beam });
  latheZ(bg, [[0, -8], [15, -8], [16, -7], [16, 7], [15, 8], [0, 8]], MAT.anod, { col: D.beam, seg: 40 });
  prism(bg, ccw([[-4.5, -13], [4.5, -13], [0, -20]]), [], -9, 9, MAT.steel, { col: '#ffffff' });
  latheZ(bg, [[0, 8], [6, 8], [6, 23], [0, 23]], MAT.steel, { col: '#ffffff', seg: 24 });
  prism(bg, ccw([[-2.6, 4], [2.6, 4], [.7, -Lp], [-.7, -Lp]]), [], 22, 24, MAT.oxide, { col: '#ffffff' });
  const beam = S.mesh(bg);
  // the hangers: a stirrup over the end edge, a rod, a spreader, three wires, the pan
  const hangers = {}, panY = -Lh;
  for (const side of ['left', 'right']) {
    const hg = new Geo();
    box(hg, [-8, -9, -9], [8, 9, 9], MAT.anod, { ch: 1.2, col: D[side] });
    lathe(hg, [[0, -Lh + 126], [2.4, -Lh + 126], [2.4, -9], [0, -9]], MAT.steelY, { col: '#ffffff', seg: 16 });
    lathe(hg, [[0, -Lh + 118], [13, -Lh + 118], [14, -Lh + 120], [14, -Lh + 125], [0, -Lh + 126]], MAT.anod, { col: D[side], seg: 36 });
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + Math.PI / 6, r0 = 11, r1 = 55;
      tubePath(hg, [[Math.cos(a) * r0, -Lh + 119, Math.sin(a) * r0], [Math.cos(a) * r1, panY + 9.5, Math.sin(a) * r1]], 1.1, MAT.steel, { col: '#ffffff', sides: 6 });
    }
    lathe(hg, [[0, panY], [50, panY], [58, panY + 7], [59.5, panY + 9.5], [57.5, panY + 10], [49, panY + 3], [0, panY + 3]], MAT.anod, { col: '#d4d7db', seg: 64 });
    hangers[side] = S.mesh(hg);
  }
  // the weights: slotted discs, one dye per side
  const dg = new Geo();
  lathe(dg, [[0, 0], [23.5, 0], [25, 1.3], [25, 7.7], [23.5, 9], [6, 9], [5, 8], [0, 8]], MAT.anod, { col: '#ffffff', seg: 48 });
  const discs = S.group(dg, 16);
  // the stand: base, column, head with the jewel plane and the stops, the scale under the pointer
  const fg = new Geo();
  box(fg, [-245, 0, -82], [245, 18, 82], MAT.blast, { ch: 1.4, col: DYE.frame });
  for (const x of [-226, 226]) for (const z of [-64, 64]) fg.with(T(x, 18, z), () => fg.with(RX(-Math.PI / 2), () => capScrew(fg, 4)));
  lathe(fg, [[0, 18], [26, 18], [26, 25], [15, 33], [11.5, 46], [11.5, Hc - 50], [15, Hc - 46], [15, Hc - 42], [0, Hc - 42]], MAT.steel, { col: '#ffffff', seg: 48 });
  box(fg, [-30, Hc - 44, -19], [30, Hc - 22, 19], MAT.blast, { ch: 1.2, col: DYE.frame });
  box(fg, [-7, Hc - 22, -10], [7, Hc - 20, 10], MAT.jewel, { ch: .3, col: '#c8324e' });
  for (const s of [-1, 1]) fg.with(T(s * 21, 0, 0), () => lathe(fg, [[0, Hc - 22], [4.5, Hc - 22], [4.5, Hc - 15.8], [0, Hc - 15.8]], MAT.rubber, { col: '#2a2c30', seg: 20 }));
  // the scale: an arc plate round the pivot, ticks every 2°, the middle one long
  const arc = [], r0 = Lp - 16, r1 = Lp + 12, a0 = -16 * D2R, a1 = 16 * D2R;
  for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; arc.push([Math.sin(a) * r1, -Math.cos(a) * r1]); }
  for (let i = 24; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 24; arc.push([Math.sin(a) * r0, -Math.cos(a) * r0]); }
  fg.with(T(0, Hc, 0), () => {
    prism(fg, ccw(arc), [], 17, 20.5, MAT.enamel, { col: '#f4f3ef' });
    for (let d = -14; d <= 14; d += 2) {
      const a = d * D2R, l = d === 0 ? 14 : d % 10 === 0 ? 10 : 6, w = d === 0 ? 1.1 : .7;
      fg.with(RZ(a), () => box(fg, [-w, -(Lp + 10), 20.5], [w, -(Lp + 10 - l), 21.2], MAT.oxide, { ch: .1, col: '#ffffff' }));
    }
  });
  box(fg, [-6, Hc - Lp - 20, 9], [6, Hc - Lp - 4, 18], MAT.blast, { ch: .8, col: DYE.frame });
  const yPan = Hc - Lh;                            // the pans' undersides while the beam is level
  for (const s of [-1, 1]) fg.with(T(s * La, 0, 0), () => lathe(fg, [[0, 18], [17, 18], [17, 22], [12, 26], [12, 62], [0, 62]], MAT.blast, { col: DYE.frame, seg: 40 }));
  const frame = S.mesh(fg);
  frame.model = T(...c);
  const ag = new Geo();
  lathe(ag, [[0, 40], [7, 40], [7, yPan - 12 - 2], [0, yPan - 12 - 2]], MAT.steel, { col: '#ffffff', seg: 24 });
  lathe(ag, [[0, yPan - 14], [16, yPan - 13], [17, yPan - 4], [15, yPan], [0, yPan]], MAT.rubber, { col: '#2a2c30', seg: 36 });
  const posts = [S.mesh(ag), S.mesh(ag)];

  // the program: the weights are set on in turn, left and right alternating while both have some
  // left, each dropping the last few centimetres; then the arrest lets go
  const plan = (nL, nR, t0, span) => {
    const order = [];
    for (let i = 0, l = 0, r = 0; l < nL || r < nR; i++) {
      if ((i % 2 === 0 && l < nL) || r >= nR) order.push(['left', l++]); else order.push(['right', r++]);
    }
    const gap = Math.min(.3, span / Math.max(1, order.length));
    return order.map(([side, k], j) => ({ side, k, at: t0 + j * gap }));
  };
  // the angle the loaded beam comes to rest at (left down is positive)
  const rest = (mL, mR, m0) => Math.atan(.4 * (mL - mR) / (mL + mR + m0));
  // pose(t, {L, R, nL, nR, t0, span}): L and R the two values, nL and nR the discs for each side
  const pose = (t, { L, R, nL, nR, t0 = .6, span = 2.2, fall = .26, drop = 90 }) => {
    const drops = plan(nL, nR, t0, span), release = (drops.length ? drops[drops.length - 1].at : t0) + .55;
    const th = Math.max(-stop, Math.min(stop, rest(L, R, .3 * (L + R)) * step(t - release)));
    beam.model = M.mul(T(...P), RZ(th));
    const end = s => [P[0] + s * La * Math.cos(th), P[1] + s * La * Math.sin(th), P[2]];
    const ends = { left: end(-1), right: end(1) };
    for (const side of ['left', 'right']) hangers[side].model = T(...ends[side]);
    const lower = -52 * smooth((t - release + .12) / .3);
    posts.forEach((m, i) => { m.model = T(c[0] + (i ? 1 : -1) * La, c[1] + lower, c[2]); });
    const list = [];
    for (const d of drops) {
      const tau = t - d.at;
      if (tau < -fall) continue;
      const e = ends[d.side], y0 = e[1] + panY + 3 + d.k * 9;
      const s0 = (tau + fall) / fall, y = tau < 0 ? y0 + drop * (1 - s0 * s0) : y0;   // from rest, landing at full speed
      const g = smooth(s0 / .45);                                                        // set in: grows as it starts to fall
      list.push({ m: M.mul(T(e[0], y, e[2]), M.S(g, g, g)), tint: tint(D[d.side]), seed: d.k });
    }
    discs.set(list);
    return { th, ends, release, settled: release + 1.4, stop };
  };
  const W = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const bounds = [W(-245, 0, 82), W(245, 0, 82), W(-245, 0, -82), W(245, 0, -82), W(-La - 60, Hc + 20, 0), W(La + 60, Hc + 20, 0), W(-La - 60, Hc - Lh - 40, 60), W(La + 60, Hc - Lh - 40, 60)];
  return { pose, bounds, P, La, Lh, Lp, Hc, W, stop };
}
