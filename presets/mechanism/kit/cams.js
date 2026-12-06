// A camshaft, opened: one disc cam (motion) per step on a shaft driven by a motor through a gear pair
// (drive), each lifting a roller follower (output) against its spring, one after the other as the
// shaft turns. Every cam is cut for its roller from the same cycloidal law, so the followers rise and
// fall without a jolt; the springs are rebuilt each frame at the length they have. The guide bar is
// cut along its length so the rods show in their bushes. Built along x, followers up.
import { M } from './m.js';
import { Geo, box, latheZ, lathe, rodProfile, polarRing, tube, prism, rrect, spring, TAU } from './forms.js';
import { gearOutline, meshAngle, camLift, camOutline } from './gears.js';
import { MAT, DYE, capScrew } from './machines.js';

const T = M.T, RY = M.RY, RX = M.RX;

export function camshaft(S, { c = [0, 0, 0], n = 4, pitch = 76, base = 24, rr = 7, lift = 18, dyes = {} } = {}) {
  const D = { cam: DYE.motion, follower: DYE.output, drive: DYE.drive, ...dyes };
  const H = 70;                                   // the shaft's height over the base's top
  const x0 = -((n - 1) * pitch) / 2, xs = Array.from({ length: n }, (_, i) => x0 + i * pitch);
  const prog = k => [{ at: k / n + .5 / n - .11, len: .11, hold: .06, rise: 1 }];
  const liftAt = (k, u) => camLift(prog(k), u - .03, lift);
  // cams (built about z, turned onto x), each its own outline
  const camMesh = [];
  for (let k = 0; k < n; k++) {
    const g = new Geo();
    g.with(M.mul(T(xs[k], 0, 0), RY(Math.PI / 2)), () => {
      polarRing(g, camOutline(u => liftAt(k, u), base, rr, 240), 5.2, -7, 7, MAT.anod, { col: D.cam, crease: 1 });
      tube(g, 5.2, 12, -11, 11, MAT.anod, { col: D.cam });
    });
    camMesh.push(S.mesh(g));
  }
  const L = (n - 1) * pitch + 2 * 62;
  const sg = new Geo();
  sg.with(RY(Math.PI / 2), () => latheZ(sg, rodProfile(5.2, -L / 2 - 30, L / 2 + 8), MAT.steel, { col: '#ffffff' }));
  const shaft = S.mesh(sg);
  // followers, built about the roller's centre: a yoke, a rod up through the bar, a collar for the
  // spring, a cap on top
  const yr0 = base + rr, yTop = yr0 + 80;          // the roller's centre at rest; the guide bar's underside
  const fl = new Geo();
  box(fl, [-6, rr - 2, -9], [6, rr + 10, 9], MAT.anod, { ch: 1, col: D.follower });
  for (const s of [-1, 1]) box(fl, [-6, -rr - 1, s > 0 ? 5 : -9], [6, rr, s > 0 ? 9 : -5], MAT.anod, { ch: .8, col: D.follower });
  lathe(fl, [[0, rr + 9], [4.5, rr + 9], [4.5, yTop - yr0 + 32], [0, yTop - yr0 + 32]], MAT.steelY, { col: '#ffffff', seg: 20 });
  lathe(fl, [[0, rr + 12], [9.5, rr + 12], [9.5, rr + 17], [0, rr + 17]], MAT.anod, { col: D.follower, seg: 32 });
  const capY = yTop - yr0 + 30;
  lathe(fl, [[0, capY], [12, capY], [13, capY + 1.5, true], [13, capY + 7, true], [11.5, capY + 9], [0, capY + 9]], MAT.anod, { col: D.follower, seg: 40 });
  const followers = S.group(fl, n);
  const rg = new Geo();
  rg.with(RY(Math.PI / 2), () => { tube(rg, 2.2, rr, -4.5, 4.5, MAT.steel, { col: '#ffffff' }); latheZ(rg, rodProfile(2.2, -9.5, 9.5), MAT.steel, { col: '#ffffff' }); });
  const rollers = S.group(rg, n);
  const springs = Array.from({ length: n }, () => S.mesh(new Geo(), { dynamic: true }));
  // the guide bar with brass bushes, cut along its length
  const bg = new Geo();
  const bx = L / 2 - 20;
  box(bg, [-bx - 9, yTop, -14], [bx + 9, yTop + 16, 14], MAT.blast, { ch: 1, col: DYE.frame });
  for (const x of xs) bg.with(T(x, yTop - 1, 0), () => lathe(bg, [[0, 0], [9, 0], [9, 18], [0, 18]], MAT.brass, { col: '#ffffff', seg: 28 }));
  const bar = S.mesh(bg, { clip: true });
  // the frame: base, two bearing blocks for the shaft, two posts behind it for the bar
  const fg = new Geo();
  box(fg, [-L / 2 - 80, -H - 12, -78], [L / 2 + 14, -H, 46], MAT.blast, { ch: 1.2, col: DYE.frame });
  for (const s of [-1, 1]) {
    fg.with(T(s * (L / 2 - 8), 0, 0), () => fg.with(RY(Math.PI / 2), () => {
      prism(fg, rrect(44, H + 24, 8, 0, -H / 2 + 12), [], -11, 11, MAT.blast, { col: DYE.frame });
      tube(fg, 5.25, 11, -12.5, 12.5, MAT.brass, { col: '#ffffff' });
    }));
    box(fg, [s * bx - 9, -H, -34], [s * bx + 9, yTop + 16, -14], MAT.blast, { ch: 1, col: DYE.frame });
  }
  for (const s of [-1, 1]) for (const zz of [-38, 34]) fg.with(T(s * (L / 2 + 2), -H + 2.6, zz), () => fg.with(RX(-Math.PI / 2), () => capScrew(fg, 2.8)));
  // the drive: a wheel on the shaft's left end, a pinion on a motor behind and below it
  const zW = 54, zP = 18, mg = 1.6, cd = mg * (zW + zP) / 2, beta = -Math.PI / 4;
  const my = Math.sin(beta) * cd, mz = -Math.cos(beta) * cd, mx = -L / 2 - 12;
  const wg = new Geo(), pg = new Geo(), mo = new Geo();
  wg.with(RY(Math.PI / 2), () => polarRing(wg, gearOutline(zW, mg), 5.2, -5, 5, MAT.anod, { col: D.drive }));
  pg.with(RY(Math.PI / 2), () => polarRing(pg, gearOutline(zP, mg), 3, -5, 5, MAT.anod, { col: D.drive }));
  const wheel = S.mesh(wg), pinion = S.mesh(pg);
  // the motor lies to the left of its pinion, on a block
  fg.with(T(mx, my, mz), () => fg.with(RY(Math.PI / 2), () => {
    latheZ(fg, [[0, -52], [21, -52], [22, -50.5, true], [22, -8, true], [21, -6], [0, -6]], MAT.oxide, { col: '#ffffff', seg: 48 });
    latheZ(fg, [[0, -6], [3, -6], [3, 4], [0, 4]], MAT.steel, { col: '#ffffff' });
    latheZ(fg, [[0, -58], [16, -58], [16, -52], [0, -52]], MAT.anod, { col: D.drive, seg: 40 });
  }));
  fg.with(T(mx - 29, -H, mz), () => box(fg, [-16, 0, -16], [16, my + H - 21, 16], MAT.blast, { ch: 1, col: DYE.frame }));
  const frame = S.mesh(fg);
  const place = m => M.mul(T(...c), m);
  frame.model = place(M.id()); bar.model = place(M.id());
  // turn: the shaft's turns; a rotation about x by +θ is the cams' own counter-clockwise turn
  const pose = (turn) => {
    const th = turn * TAU;
    shaft.model = place(RX(th));
    camMesh.forEach(m => { m.model = shaft.model; });
    wheel.model = place(M.mul(T(mx, 0, 0), RX(th)));
    pinion.model = place(M.mul(T(mx, my, mz), RX(meshAngle(th, zW, zP, beta))));
    const lifts = xs.map((_, k) => liftAt(k, turn));
    followers.set(xs.map((x, k) => ({ m: place(T(x, yr0 + lifts[k], 0)) })));
    rollers.set(xs.map((x, k) => ({ m: place(M.mul(T(x, yr0 + lifts[k], 0), RX(-th * yr0 / rr))) })));
    // each spring from the collar up to the bar's underside, at the length it has now
    springs.forEach((m, k) => {
      m.update(spring(new Geo(), 8.4, 1.6, yr0 + lifts[k] + rr + 17, yTop, 6, MAT.steelY, { col: '#ffffff', steps: 18, sides: 7 }));
      m.model = place(T(xs[k], 0, 0));
    });
    return lifts;
  };
  const Wp = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const bounds = [Wp(-L / 2 - 80, -H - 12, 46), Wp(L / 2 + 14, -H - 12, 46), Wp(-L / 2 - 80, -H - 12, -78), Wp(L / 2 + 14, -H - 12, -78), Wp(-L / 2, yTop + 39 + lift, 0), Wp(L / 2, yTop + 39 + lift, 0)];
  const tops = lifts => xs.map((x, k) => Wp(x, yTop + 39 + lifts[k], 0));
  return { pose, bounds, tops, xs, n, lift, yTop, H, liftAt, Wp };
}
