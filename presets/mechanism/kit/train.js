// A compound gear train: each stage a pinion driving a wheel on the next shaft, the wheel and the next
// pinion fixed on one shaft, the stages stepped forward along the axes so they pass each other. The
// shafts stand in a row on a plate with a motor behind the first. Every shaft and what it carries is
// one body in its own dye, from the drive to the output. The tooth phase of every mesh comes from
// meshAngle (gears.js), so the teeth roll in one another at any angle; the speeds are exact ratios.
import { M } from './m.js';
import { Geo, box, latheZ, rodProfile, prism, rrect, hole, tube, TAU } from './forms.js';
import { gear, radii, meshAngle } from './gears.js';
import { MAT, DYE, capScrew } from './machines.js';

const T = M.T, RZ = M.RZ;

/** Stages from text: "12:48 | 15:45" → [[12, 48], [15, 45]] (pinion, wheel; 6 to 120 teeth). */
export function parseStages(v, fallback = [[12, 48], [15, 45], [10, 40]]) {
  const out = String(v ?? '').split(/[|\n,;]/).map(s => s.trim().match(/^(\d+)\s*[:/x×]\s*(\d+)$/)).filter(Boolean)
    .map(m => [Math.max(6, Math.min(120, +m[1])), Math.max(6, Math.min(120, +m[2]))]);
  return (out.length ? out : fallback).slice(0, 4);
}

/** The dye of shaft k of n: the first drives, the last is the output, the ones between are the train
 * (in two tones of its blue, so that neighbours stay apart). */
export const shaftDye = (k, n) => (k === 0 ? DYE.drive : k === n - 1 ? DYE.output : (k % 2 ? DYE.train : '#5f93f3'));

export function gearTrain(S, { c = [0, 0, 0], stages = [[12, 48], [15, 45], [10, 40]] } = {}) {
  const ns = stages.length, n = ns + 1;
  // a heavier module (and a wider face) for each stage on, as the torque grows
  const mods = stages.map((_, i) => 1.4 + .45 * i), ws = stages.map((_, i) => 8 + 2 * i);
  const cd = stages.map(([zp, zg], i) => mods[i] * (zp + zg) / 2);
  const xs = [0]; cd.forEach(d => xs.push(xs[xs.length - 1] + d));
  const mid = xs[n - 1] / 2; for (let k = 0; k < n; k++) xs[k] -= mid;
  const layer = i => 6 + stages.slice(0, i).reduce((s, _, j) => s + ws[j] + 5, 0) + ws[i] / 2;   // stage i's mid-plane (z)
  const zFront = k => (k < ns ? layer(k) + ws[k] / 2 : layer(ns - 1) + ws[ns - 1] / 2) + 6;
  const shafts = [];
  let rMax = 0;
  for (let k = 0; k < n; k++) {
    const g = new Geo(), dye = shaftDye(k, n);
    const parts = [];
    // the wheel this shaft is driven by, the pinion it drives with
    if (k > 0) { const [, zg] = stages[k - 1], m = mods[k - 1]; g.with(T(0, 0, layer(k - 1)), () => gear(g, zg, m, ws[k - 1], MAT.anod, { col: dye, bore: 4, holes: zg >= 30 ? 5 : 0, spokes: 0 })); rMax = Math.max(rMax, radii(zg, m).ra); parts.push(['wheel', zg]); }
    if (k < ns) { const [zp] = stages[k], m = mods[k]; g.with(T(0, 0, layer(k)), () => gear(g, zp, m, ws[k], MAT.anod, { col: dye, bore: 4, spokes: 0 })); parts.push(['pinion', zp]); }
    // the shaft through the plate, a collar in front of its last gear
    const rs = 4 + k * .8, zf = zFront(k) + (k === n - 1 ? 34 : 8);
    latheZ(g, rodProfile(rs, -14, zf), MAT.steel, { col: '#ffffff', seg: 28 });
    latheZ(g, [[0, zFront(k) - 2], [rs + 4, zFront(k) - 2], [rs + 4.6, zFront(k) - 1.4], [rs + 4.6, zFront(k) + 4.4], [rs + 4, zFront(k) + 5], [0, zFront(k) + 5]], MAT.anod, { col: dye, seg: 36 });
    // the output ends in a flange you can watch turn
    if (k === n - 1) g.with(T(0, 0, zf - 8), () => { tube(g, rs, 26, 0, 7, MAT.anod, { col: dye, seg: 56 }); for (let j = 0; j < 4; j++) { const a = j / 4 * TAU; g.with(T(Math.cos(a) * 18, Math.sin(a) * 18, 7), () => latheZ(g, [[0, 0], [3.4, 0], [3.4, 1.6], [0, 1.6]], MAT.oxide, { col: '#ffffff', seg: 16 })); } });
    shafts.push({ mesh: S.mesh(g), x: xs[k], dye, parts, zf });
  }
  // the plate behind, a bearing boss for each shaft, a foot, a motor behind the first shaft
  const PH = 2 * rMax + 46, PW = (xs[n - 1] - xs[0]) + 2 * rMax + 40;
  const fg = new Geo();
  prism(fg, rrect(PW, PH, 10), shafts.map((s, k) => hole(5 + .8 * k, s.x, 0, 24)), -12, -2, MAT.blast, { col: DYE.frame });
  for (const s of shafts) fg.with(T(s.x, 0, 0), () => latheZ(fg, [[0, -2], [12 + s.parts.length * 2, -2], [12 + s.parts.length * 2, 1.5], [10, 3], [0, 3]], MAT.brass, { col: '#ffffff', seg: 40 }));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) fg.with(T(sx * (PW / 2 - 12), sy * (PH / 2 - 12), -2), () => capScrew(fg, 3.6));
  const footY = -PH / 2, lift = c[1] + footY;          // the plate's lower edge stands this high over the floor
  box(fg, [-PW / 2 - 16, footY - lift, -96], [PW / 2 + 16, footY - lift + 14, 40], MAT.blast, { ch: 1.2, col: DYE.frame });
  for (const sx of [-1, 1]) box(fg, [sx * (PW / 2 - 40) - 14, footY - lift + 14, -60], [sx * (PW / 2 - 40) + 14, footY + 8, -12], MAT.blast, { ch: 1, col: DYE.frame });
  fg.with(T(xs[0], 0, 0), () => {
    latheZ(fg, [[0, -12], [18, -12], [20, -14], [20, -20], [0, -20]], MAT.blast, { col: DYE.frame, seg: 48 });
    latheZ(fg, [[0, -20], [27, -20], [28, -22, true], [28, -96, true], [27, -98], [0, -98]], MAT.oxide, { col: '#ffffff', seg: 56 });
    latheZ(fg, [[0, -98], [20, -98], [20, -106], [0, -106]], MAT.anod, { col: DYE.drive, seg: 48 });
  });
  const frame = S.mesh(fg);
  frame.model = T(...c);
  // pose(phi0): the input shaft's angle; returns every shaft's angle and its speed as a fraction of the input's
  const pose = phi0 => {
    const phis = [phi0], speed = [1];
    for (let i = 0; i < ns; i++) {
      const [zp, zg] = stages[i];
      phis.push(meshAngle(phis[i], zp, zg, 0));
      speed.push(-speed[i] * zp / zg);
    }
    shafts.forEach((s, k) => { s.mesh.model = M.mul(T(c[0] + s.x, c[1], c[2]), RZ(phis[k])); });
    return { phis, speed };
  };
  const ratio = stages.reduce((r, [zp, zg]) => r * zg / zp, 1);
  const W = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const hubs = shafts.map(s => W(s.x, 0, s.zf));
  // what the camera frames: the plate's face, the foot's front edge, the output's flange (the motor behind may crop)
  const bounds = [W(-PW / 2, PH / 2, -2), W(PW / 2, PH / 2, -2), W(-PW / 2, -PH / 2, -2), W(PW / 2, -PH / 2, -2), W(-PW / 2 - 16, -c[1] + 14, 40), W(PW / 2 + 16, -c[1] + 14, 40), W(xs[n - 1], 0, shafts[n - 1].zf)];
  const plateTop = x => W(x, PH / 2, -2);
  return { pose, bounds, hubs, shafts, ratio, xs, n, rMax, PH, PW, W, plateTop };
}
