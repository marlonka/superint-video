// A drum counter, opened: one printed drum per figure on a common arbor, the units turned by the knob
// (drive), every other drum carried on by a tenth of a turn as the one below it passes from 9 to 0,
// through a transfer pinion (train) on the arbor below. The drums' flanges are the output's dye; the
// decimals turn on drums of the accent. Counting is the odometer rule, exactly; the figures blur by
// the turn a drum makes while the shutter is open. Built along x, facing +z.
import { M } from './m.js';
import { Geo, box, latheZ, rodProfile, polarRing, tube, drum, TAU } from './forms.js';
import { gearOutline } from './gears.js';
import { MAT, DYE, capScrew } from './machines.js';

const T = M.T, RY = M.RY, RX = M.RX;

/** Drum positions in tenths of a turn (figures) for a count c, units drum first: the odometer rule. */
export function drumFigures(c, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const p = Math.pow(10, k), d = Math.floor(c / p) % 10, low = c - Math.floor(c / p) * p;
    out.push(k === 0 ? c % 10 : d + Math.max(0, Math.min(1, low - (p - 1))));
  }
  return out;
}

/**
 * n drums (decimals of them on the right), radius R, width W. pose(c, speed) sets the count (and the
 * count's speed per second for the blur); returns the figures.
 */
export function counter(S, { c = [0, 0, 0], n = 4, decimals = 0, R = 30, W = 24, gap = 9, accent = DYE.drive, dyes = {} } = {}) {
  const D = { flange: DYE.output, pinion: DYE.train, knob: DYE.drive, ...dyes };
  const pitch = W + gap, x0 = -((n - 1) * pitch) / 2;
  const xs = Array.from({ length: n }, (_, i) => x0 + i * pitch); // most significant on the left, units on the right
  // the drums: a printed drum shape, one instance each
  const drums = S.group(drum(new Geo(), { kind: 'drum', rough: .32 }, { col: '#f3f1ea' }), n);
  // the carry gear on each drum's left side, and the transfer pinions on the arbor below
  const fg = new Geo();
  fg.with(RY(Math.PI / 2), () => polarRing(fg, gearOutline(20, R * 2 / 22), 4, -1.6, 1.6, MAT.anod, { col: D.flange }));
  const flanges = S.group(fg, Math.max(1, n - 1));
  const pz = 8, pm = R * 2 / 22, pr = pm * pz / 2;
  const pg = new Geo();
  pg.with(RY(Math.PI / 2), () => { polarRing(pg, gearOutline(pz, pm), 2.2, -2.4, 2.4, MAT.anod, { col: D.pinion }); });
  const pins = S.group(pg, Math.max(1, n - 1));
  // the arbors
  const len = n * pitch + 40;
  const ag = new Geo();
  ag.with(RY(Math.PI / 2), () => latheZ(ag, rodProfile(3.2, -len / 2 - 14, len / 2 + 30), MAT.steel, { col: '#ffffff' }));
  const arbor = S.mesh(ag);
  const cd = (20 + pz) / 2 * pm, by = -cd * .78, bz = -cd * .63; // the pinion arbor, below and behind, in mesh
  const lg = new Geo();
  lg.with(RY(Math.PI / 2), () => latheZ(lg, rodProfile(2.2, -len / 2 - 6, len / 2 + 6), MAT.steel, { col: '#ffffff' }));
  const lower = S.mesh(lg);
  // the frame: two side plates, a base, and rails that frame the reading line
  const frame = new Geo();
  const sx = len / 2 + 2, ph = R + 34;
  for (const s of [-1, 1]) {
    box(frame, [s * sx - 4, -R - 26, -R - 18], [s * sx + 4, R + 14, R + 10], MAT.blast, { ch: 1, col: DYE.frame });
    frame.with(T(s * (sx + 4.2), 0, 0), () => frame.with(RY(s * Math.PI / 2), () => tube(frame, 3.25, 8, -1.5, 1.5, MAT.brass, { col: '#ffffff' })));
  }
  box(frame, [-sx - 18, -R - 38, -R - 30], [sx + 18, -R - 26, R + 24], MAT.blast, { ch: 1.2, col: DYE.frame });
  for (const s of [-1, 1]) for (const zz of [-R - 20, R + 14]) frame.with(T(s * (sx + 10), -R - 26 + 2.6, zz), () => frame.with(RX(-Math.PI / 2), () => capScrew(frame, 2.8)));
  // the window: two black rails just above and below the reading line
  const ry = R * Math.sin(.42), rz = R * Math.cos(.42) + 3.5;
  for (const s of [-1, 1]) box(frame, [-sx, s * ry - 1.6, rz - 1.6], [sx, s * ry + 1.6, rz + 1.6], MAT.oxide, { ch: .5, col: '#ffffff' });
  const frameM = S.mesh(frame);
  void ph;
  // the knob on the right end, turned by hand or by the machine
  const kg = new Geo();
  kg.with(RY(Math.PI / 2), () => {
    polarRing(kg, gearOutline(36, 1.4), 3.2, 0, 10, MAT.anod, { col: D.knob, crease: .6 });
    tube(kg, 3.2, 8, 10, 15, MAT.anod, { col: D.knob });
  });
  const knob = S.mesh(kg);
  const place = m => M.mul(T(...c), m);
  arbor.model = place(M.id()); frameM.model = place(M.id()); lower.model = place(T(0, by, bz));
  const tints = xs.map((_, i) => (i >= n - decimals ? accentTint(accent) : [1, 1, 1, 1]));
  const pose = (count, rate = 0) => {
    const f = drumFigures(count, n);
    const shutter = .5 / 30;
    drums.set(xs.map((x, i) => {
      const k = n - 1 - i, a = -f[k] / 10 * TAU;
      const blur = Math.min(9, Math.abs(rate) / Math.pow(10, k) * shutter);
      return { m: place(M.mul(T(x, 0, 0), M.mul(RX(a), M.S(W, R, R)))), tint: tints[i], a: blur };
    }));
    // each drum but the units has a carry gear on its right side, and a pinion below it that the drum
    // on its right turns a tenth on at each carry
    flanges.set(xs.slice(0, n - 1).map((x, i) => ({ m: place(M.mul(T(x + W / 2 + 2.2, 0, 0), RX(-f[n - 1 - i] / 10 * TAU))) })));
    pins.set(xs.slice(0, n - 1).map((x, i) => ({ m: place(M.mul(T(x + W / 2 + 2.2, by, bz), RX(f[n - 1 - i] / 10 * TAU * 20 / pz + Math.PI / pz))) })));
    knob.model = place(M.mul(T(sx + 4.5, 0, 0), RX(-f[0] / 10 * TAU)));
    return f;
  };
  const Wp = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const bounds = [Wp(-sx - 18, -R - 38, R + 24), Wp(sx + 18, -R - 38, R + 24), Wp(-sx - 18, -R - 38, -R - 30), Wp(sx + 22, -R - 38, -R - 30), Wp(-sx, R + 14, 0), Wp(sx + 20, R + 14, 0)];
  // what the camera frames: the drums between the side plates, the knob
  const view = [Wp(-sx - 4, -R - 4, R + 8), Wp(sx + 16, -R - 4, R + 8), Wp(-sx - 4, R + 4, R + 4), Wp(sx + 16, R + 4, R + 4), Wp(-sx - 4, R + 4, -R), Wp(sx + 16, -R, -R)];
  return { pose, bounds, view, xs: xs.map(x => Wp(x, 0, R)), R, W, sx, knobAt: Wp(sx + 15, 0, 0), top: Wp(0, R + 14, 0) };
}

function accentTint(hex) {
  const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  // the drum's white times this gives the accent
  return [f(n >> 16 & 255) / .89, f(n >> 8 & 255) / .88, f(n & 255) / .84, 1];
}
