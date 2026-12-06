// The teleprinter shot shared by the printout blocks: the roll rising from the platen, the ribbon and
// the print head in front, the machine's cover below, one warm lamp from the upper left and the
// cold spill of the scopes from the right. Units are millimetres (see desk.js).
import { makeRoll, PITCH, LINE } from './paper.js';
import { v3 } from './m.js';

export { PITCH, LINE };
export const PAGE = 160;   // mm of paper standing above the type line

/** A roll for a block: the lines printed before this message sit above it, paler. */
export const roll = (seed = 4) => makeRoll({ W: 216, px: 8, margin: 14, top: PAGE + 10, seed });

/**
 * Films the printer at `time`. o = { cx: mm across the roll the shot centres on, view: mm the frame
 * takes in across, place: where the type line sits (0 top … 1 bottom), yaw, pitch, drift: mm a second,
 * fade }. `T` is the typing clock (paper.js), `R` the roll after layout and ink.
 */
export function shoot(D, R, T, time, o) {
  const fed = T.line(time);
  D.shape('platen', R.W, PAGE, { lean: .3, curve: .0034, roller: 16 });
  const aspect = D.w / D.h, dist = o.dist ?? 175;
  const fovY = 2 * Math.atan(o.view / 2 / dist / aspect);
  // the frame's centre lies (place − .5) of a frame height above the type line
  const lift = (o.place - .5) * (o.view / aspect) * 1.02;
  const drift = (o.drift ?? .8) * time;
  const at = [o.cx + drift * .6, 17 + lift, -lift * .3];
  const yaw = o.yaw ?? -.26, pitch = o.pitch ?? .15;
  const dir = [Math.sin(-yaw) * -Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const eye = v3.add(at, v3.mul(dir, dist));
  eye[0] += drift * .4;
  const textMid = [o.cx, 17 + (o.focusUp ?? 16), -(o.focusUp ?? 16) * .3];
  D.camera = { eye, at, fov: fovY, aperture: o.aperture ?? 40, focus: v3.len(v3.sub(textMid, eye)) };
  D.lamp.pos = v3.add(at, [-170, 160, 130]); D.lamp.aim = [o.cx + 14, 22, 0]; D.lamp.cone = o.cone ?? .25;
  D.lamp.col = o.lamp ?? [1.35, 1.08, .78];
  D.lamp.fill = { dir: v3.norm([.8, .35, .5]), col: [.03, .055, .1] };
  D.lamp.amb = [.006, .008, .012];
  D.deskCol = [.022, .026, .03];
  const head = T.carriage(time);
  // the paper shows from the type line (v = 1) up PAGE mm; the line being typed sits 1.2 mm above the edge
  const tl = R.lineY(0) + fed * LINE + 1.2;
  D.render({ scroll: [PAGE / R.H, (tl - PAGE) / R.H], time, head: R.margin + (head.col + .5) * PITCH, strike: head.strike, grade: { fade: o.fade ?? 1, vig: .62 } });
  return { fed, tl };
}

/** Frame pixels of a stretch of printed lines (first..last, counted on the roll) between columns c0..c1. */
export function printedBox(D, R, fed, first, last, c0, c1) {
  // line i stands (fed − 1 − i) lines above the type line once fed; the sheet's v runs up the page
  const up = i => (fed - i) * LINE + 1.2;
  const pts = [];
  for (const i of [first, last]) for (const c of [c0, c1]) {
    const s = Math.max(0, up(i)) + (i === first ? 3.2 : -1);
    const a = .3 + .0034 * s;
    const y = 16 + (Math.sin(a) - Math.sin(.3)) / .0034, z = -(Math.cos(.3) - Math.cos(a)) / .0034;
    pts.push(D.project([R.margin + c * PITCH, y, z]));
  }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
