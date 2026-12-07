// The tactics board: the same floodlit grass seen straight down by a camera 150 m up, dimmed so
// the ink carries, with the players as discs in their kits (number, a notch for where they face)
// and the ball. The move's ink is the telestrator's (ink.js) through this camera, so a pass on
// the board is the same line as the pass on the main camera. Pure functions of the arguments.
import { camera } from './cams.js';
import { TEAMS, PITCH } from './match.js';
import { clamp, rgba, TAU } from './m.js';

/**
 * A camera straight down on area [x0, x1, z0, z1] of the pitch, filling `rect`. Seen as from the
 * main camera (+x right, +z up), or with `goalUp` the goal Blau attacks at the top (+x up).
 */
export function boardCam(rect, area, { goalUp = false } = {}) {
  const [x0, x1, z0, z1] = area, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = rect[2] / rect[3], H = 150;
  const across = goalUp ? z1 - z0 : x1 - x0, up = goalUp ? x1 - x0 : z1 - z0;
  const fov = 2 * Math.atan(Math.max(up, across / a) / 2 / H);
  return camera(rect, { eye: goalUp ? [cx - .01, H, cz] : [cx, H, cz - .01], at: [cx, 0, cz], fov });
}

/** The area round ground points [[x, z]] with `pad` metres, widened to the rect's aspect, kept near the pitch. */
export function areaFor(rect, pts, { pad = 6, goalUp = false, min = 30 } = {}) {
  let x0 = Math.min(...pts.map(p => p[0])) - pad, x1 = Math.max(...pts.map(p => p[0])) + pad;
  let z0 = Math.min(...pts.map(p => p[1])) - pad, z1 = Math.max(...pts.map(p => p[1])) + pad;
  const a = rect[2] / rect[3];
  // metres across and up the screen
  let w = goalUp ? z1 - z0 : x1 - x0, h = goalUp ? x1 - x0 : z1 - z0;
  w = Math.max(w, min); h = Math.max(h, min / a);
  if (w / h > a) h = w / a; else w = h * a;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const hx = (goalUp ? h : w) / 2, hz = (goalUp ? w : h) / 2;
  // slide back towards the pitch rather than show the stands
  const fx = clamp(cx, -PITCH.hx - 4 + hx, PITCH.hx + 4 - hx), fz = clamp(cz, -PITCH.hz - 4 + hz, PITCH.hz + 4 - hz);
  const X = hx * 2 > PITCH.L + 8 ? 0 : fx, Z = hz * 2 > PITCH.W + 8 ? 0 : fz;
  return [X - hx, X + hx, Z - hz, Z + hz];
}

/** One player as a disc: kit colour, trim rim, number, a notch where he faces. */
export function disc(g, cam, p, { r = .95, a = 1, ring = null } = {}) {
  const c = cam.project([p.x, 0, p.z]), R = r * cam.scale([p.x, 0, p.z]);
  const kit = p.look.kit;
  g.save(); g.globalAlpha = clamp(a);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(c[0] + R * .1, c[1] + R * .16, R * 1.06, 0, TAU); g.fill();
  // the notch: a short wedge on the rim in the direction he faces
  const h = cam.project([p.x + Math.cos(p.heading) * r * 1.55, 0, p.z + Math.sin(p.heading) * r * 1.55]);
  const ang = Math.atan2(h[1] - c[1], h[0] - c[0]);
  g.fillStyle = kit.trim;
  g.beginPath(); g.moveTo(c[0] + Math.cos(ang) * R * 1.5, c[1] + Math.sin(ang) * R * 1.5);
  g.lineTo(c[0] + Math.cos(ang + .55) * R * .95, c[1] + Math.sin(ang + .55) * R * .95);
  g.lineTo(c[0] + Math.cos(ang - .55) * R * .95, c[1] + Math.sin(ang - .55) * R * .95); g.closePath(); g.fill();
  g.fillStyle = kit.shirt; g.beginPath(); g.arc(c[0], c[1], R, 0, TAU); g.fill();
  g.lineWidth = Math.max(1, R * .14); g.strokeStyle = kit.trim; g.stroke();
  g.fillStyle = kit.number; g.font = `800 ${(R * 1.12).toFixed(1)}px 'Saira Condensed', sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(p.no), c[0], c[1] + R * .07);
  if (ring) {
    g.lineWidth = Math.max(1.5, R * .2); g.strokeStyle = ring; g.shadowColor = rgba(ring, .9); g.shadowBlur = R * .9;
    g.beginPath(); g.arc(c[0], c[1], R * 1.55, 0, TAU); g.stroke();
  }
  g.restore();
  return { x: c[0] - R, y: c[1] - R, w: 2 * R, h: 2 * R };
}

/** The ball from above: white, a dark rim, a soft shadow. */
export function ballTop(g, cam, b) {
  const c = cam.project([b[0], 0, b[2]]), R = Math.max(2.5, .42 * cam.scale([b[0], 0, b[2]]));
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(c[0] + R * .25, c[1] + R * .3 + b[1] * R * .5, R, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c[0], c[1], R, 0, TAU); g.fill();
  g.lineWidth = Math.max(1, R * .25); g.strokeStyle = '#18202a'; g.stroke();
}

/** The goal Blau attacks (+x) or defends (−x) from above: posts, the net's box. */
export function goalTop(g, cam, side = 1) {
  const x = side * PITCH.hx, back = side * (PITCH.hx + 2), G = PITCH.goal;
  const P = [[x, -G], [back, -G], [back, G], [x, G]].map(q => cam.project([q[0], 0, q[1]]));
  g.save();
  g.fillStyle = 'rgba(235,240,236,.12)'; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(235,240,236,.35)'; g.lineWidth = 1;
  for (let k = 1; k < 8; k++) { const a = cam.project([x, 0, -G + 2 * G * k / 8]), b = cam.project([back, 0, -G + 2 * G * k / 8]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  const s = cam.scale([x, 0, 0]);
  g.strokeStyle = '#f4f6f4'; g.lineWidth = Math.max(2, .24 * s); g.lineCap = 'round';
  g.beginPath(); g.moveTo(P[0][0], P[0][1]); g.lineTo(P[3][0], P[3][1]); g.stroke();
  g.restore();
}

/** A numbered badge on the board (a step's number where it starts). */
export function badge(g, cam, x, z, n, { col = '#ffe03a', a = 1, r = 1.25 } = {}) {
  const c = cam.project([x, 0, z]), R = r * cam.scale([x, 0, z]);
  g.save(); g.globalAlpha = clamp(a);
  g.fillStyle = col; g.shadowColor = rgba(col, .8); g.shadowBlur = R * .8;
  g.beginPath(); g.arc(c[0], c[1], R, 0, TAU); g.fill();
  g.shadowBlur = 0; g.fillStyle = '#0b1219'; g.font = `800 ${(R * 1.25).toFixed(1)}px 'Saira Condensed', sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), c[0], c[1] + R * .08);
  g.restore();
}

export { TEAMS };
