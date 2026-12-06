// Pim, the guide: a small mint creature of our own, a soft gumdrop with a sprout on its head,
// big eyes that follow what matters, pink cheeks and stubby arms. It waves, points, hops from
// place to place with a squash when it lands, blinks now and then, and looks at the cursor. Drawn
// in Canvas2D with soft shading; never pixels, never a crab, never orange.
import { clamp, mix, smooth, spring, hash } from './m.js';

const BODY = ['#93f5d8', '#43d3ac', '#169a7c'], LINE = '#0f7f66', ARM = '#25b892', FOOT = '#13896d';

/** Pim's blink at `time`: 0 open, 1 shut; a blink every three seconds or so. */
export function blinkAt(time) {
  const n = Math.floor(time / 3.1), b = n * 3.1 + .6 + hash(n + 7) * 1.6, d = Math.abs(time - b);
  return d < .09 ? 1 - d / .09 : 0;
}

/**
 * Pim standing on (x, y) (its feet), `s` wu tall. look: where its eyes go [dx, dy] (-1..1);
 * mood: 'happy' | 'wow'; wave (0..1) raises the right arm and waves; point: an angle (rad) to
 * point along with the arm on that side; talk (0..1) opens the mouth; squash (-1..1) flattens or
 * stretches; lean tilts it; air lifts it off its shadow by that many wu.
 */
export function pim(g, x, y, s, { time = 0, look = [0, 0], mood = 'happy', wave = 0, point = null, talk = 0, squash = 0, lean = 0, air = 0, alpha = 1, shadow = true } = {}) {
  const q = squash + .035 * Math.sin(time * 2.6), sx = 1 + .14 * q, sy = 1 - .14 * q, w = s * .92 * sx, h = s * sy;
  g.save(); g.globalAlpha *= alpha;
  if (shadow) {
    const k = 1 / (1 + (air / (s * .3)) ** 2);
    g.fillStyle = `rgba(40,30,90,${.18 * k})`; g.beginPath(); g.ellipse(x, y, w * .52 * (.7 + .3 * k), s * .07 * (.7 + .3 * k), 0, 0, 7); g.fill();
  }
  g.translate(x, y - air); g.rotate(lean);
  // feet
  g.fillStyle = FOOT;
  for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * w * .2, -s * .015, s * .11, s * .05, 0, 0, 7); g.fill(); }
  // arms behind the body
  const sh = [[-w * .44, -h * .4], [w * .44, -h * .4]];
  const arm = (sg, ang, len) => {
    const [ax, ay] = sh[sg > 0 ? 1 : 0], hx = ax + Math.cos(ang) * len, hy = ay + Math.sin(ang) * len;
    g.strokeStyle = ARM; g.lineWidth = s * .085; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + hx) / 2 + sg * s * .02, (ay + hy) / 2 + s * .03, hx, hy); g.stroke();
    g.fillStyle = BODY[1]; g.beginPath(); g.arc(hx, hy, s * .058, 0, 7); g.fill();
    g.strokeStyle = LINE; g.lineWidth = s * .014; g.stroke();
  };
  let left = Math.PI * .72, right = Math.PI * .28, lr = s * .2, rl = s * .2;
  if (wave > 0) { right = mix(right, -Math.PI * .32 + Math.sin(time * 10) * .42, clamp(wave)); rl = mix(s * .2, s * .3, clamp(wave)); }
  if (point != null) {
    // an arm aimed straight up or down would hide behind the body: it keeps out to the side
    const a = Math.atan2(Math.sin(point), Math.cos(point));
    if (Math.cos(a) >= 0) { right = clamp(a, -Math.PI / 2 + .7, Math.PI / 2 - .5); rl = s * .34; }
    else { left = clamp(a < 0 ? a + Math.PI * 2 : a, Math.PI / 2 + .5, Math.PI * 1.5 - .7); lr = s * .34; }
  }
  arm(-1, left, lr); arm(1, right, rl);
  // the body: a soft gumdrop, lit from the upper left
  const body = () => {
    g.beginPath(); g.moveTo(-w / 2, -h * .34);
    g.bezierCurveTo(-w / 2, -h * .84, -w * .27, -h, 0, -h);
    g.bezierCurveTo(w * .27, -h, w / 2, -h * .84, w / 2, -h * .34);
    g.bezierCurveTo(w / 2, -h * .05, w * .3, 0, 0, 0);
    g.bezierCurveTo(-w * .3, 0, -w / 2, -h * .05, -w / 2, -h * .34); g.closePath();
  };
  const gr = g.createRadialGradient(-w * .2, -h * .72, s * .05, -w * .05, -h * .5, s * .78);
  gr.addColorStop(0, BODY[0]); gr.addColorStop(.5, BODY[1]); gr.addColorStop(1, BODY[2]);
  body(); g.fillStyle = gr; g.fill();
  g.save(); body(); g.clip();
  g.fillStyle = 'rgba(225,255,246,.42)'; g.beginPath(); g.ellipse(w * .03, -h * .2, w * .3, h * .17, 0, 0, 7); g.fill();
  const sp = g.createRadialGradient(-w * .22, -h * .8, 0, -w * .22, -h * .8, s * .2); sp.addColorStop(0, 'rgba(255,255,255,.75)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.fillRect(-w, -h * 1.2, w * 2, h);
  g.restore();
  body(); g.strokeStyle = LINE; g.lineWidth = s * .022; g.stroke();
  // the sprout
  const sw = Math.sin(time * 2.1) * .14, tx = Math.sin(sw) * s * .16, ty = -h - Math.cos(sw) * s * .16;
  g.strokeStyle = LINE; g.lineWidth = s * .03; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -h + s * .01); g.quadraticCurveTo(s * .02, -h - s * .08, tx, ty); g.stroke();
  for (const [sg, c] of [[-1, '#86dc61'], [1, '#5fc44b']]) {
    g.save(); g.translate(tx, ty); g.rotate(sg * .7 + sw); g.fillStyle = c;
    g.beginPath(); g.ellipse(sg * s * .085, 0, s * .095, s * .046, 0, 0, 7); g.fill();
    g.strokeStyle = '#3f9a37'; g.lineWidth = s * .012; g.stroke(); g.restore();
  }
  // the face
  const wow = mood === 'wow', bl = Math.max(blinkAt(time), 0), lk = [clamp(look[0], -1, 1), clamp(look[1], -1, 1)];
  for (const sg of [-1, 1]) {
    const ex = sg * w * .19 + lk[0] * s * .015, ey = -h * .6 + lk[1] * s * .01, rx = s * (wow ? .11 : .095), ry = s * (wow ? .135 : .118) * (1 - bl * .9);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(15,110,90,.5)'; g.lineWidth = s * .01; g.stroke();
    if (bl < .6) {
      g.save(); g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, 7); g.clip();
      const px = ex + lk[0] * s * .04, py = ey + lk[1] * s * .045, pr = s * (wow ? .055 : .064);
      g.fillStyle = '#1d1b2e'; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px - pr * .35, py - pr * .4, pr * .36, 0, 7); g.fill();
      g.restore();
    }
  }
  g.fillStyle = 'rgba(255,120,150,.5)';
  for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(sg * w * .34, -h * .43, s * .062, s * .036, 0, 0, 7); g.fill(); }
  const my = -h * .43;
  if (wow || talk > .05) {
    const o = wow ? .06 : .02 + .05 * clamp(talk);
    g.fillStyle = '#1e3d36'; g.beginPath(); g.ellipse(0, my + s * .012, s * (wow ? .045 : .055), s * o, 0, 0, 7); g.fill();
    g.fillStyle = '#ff8aa0'; g.beginPath(); g.ellipse(0, my + s * .012 + s * o * .5, s * .03, s * o * .45, 0, 0, 7); g.fill();
  } else {
    g.strokeStyle = '#1e3d36'; g.lineWidth = s * .022; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * .06, my); g.quadraticCurveTo(0, my + s * .06, s * .06, my); g.stroke();
  }
  g.restore();
}

/** Pim's face alone, round, for the app's help button (r: its radius). */
export function face(g, cx, cy, r, { time = 0 } = {}) {
  g.save();
  const gr = g.createRadialGradient(cx - r * .35, cy - r * .4, r * .1, cx, cy, r * 1.1);
  gr.addColorStop(0, BODY[0]); gr.addColorStop(.55, BODY[1]); gr.addColorStop(1, BODY[2]);
  g.strokeStyle = LINE; g.lineWidth = r * .07; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, cy - r * .9); g.quadraticCurveTo(cx + r * .05, cy - r * 1.15, cx + r * .12, cy - r * 1.25); g.stroke();
  g.fillStyle = '#6fd257'; g.beginPath(); g.ellipse(cx + r * .3, cy - r * 1.25, r * .22, r * .1, -.4, 0, 7); g.fill();
  g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r, r * .95, 0, 0, 7); g.fill();
  g.strokeStyle = LINE; g.lineWidth = r * .06; g.stroke();
  const bl = blinkAt(time + 1.3);
  for (const sg of [-1, 1]) {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + sg * r * .36, cy - r * .12, r * .21, r * .26 * (1 - bl * .9), 0, 0, 7); g.fill();
    if (bl < .6) { g.fillStyle = '#1d1b2e'; g.beginPath(); g.arc(cx + sg * r * .36 + r * .03, cy - r * .1, r * .12, 0, 7); g.fill(); }
  }
  g.strokeStyle = '#1e3d36'; g.lineWidth = r * .07;
  g.beginPath(); g.moveTo(cx - r * .14, cy + r * .3); g.quadraticCurveTo(cx, cy + r * .44, cx + r * .14, cy + r * .3); g.stroke();
  g.restore();
}

/**
 * A hop from a to b ([x, y] feet) starting at t0 for `dur` seconds, `h` wu high: a crouch before,
 * a stretch in the air, a squash when it lands that springs back. Returns { x, y, air, squash }.
 */
export function hopOf(a, b, t0, dur, time, h = 60) {
  const u = clamp((time - t0) / dur);
  const crouch = time < t0 ? smooth(t0 - .18, t0, time) * .5 : 0;
  const land = time >= t0 + dur ? (1 - spring(time - t0 - dur, 16, .35)) * .6 : 0;
  const x = mix(a[0], b[0], u), y = mix(a[1], b[1], u), air = u > 0 && u < 1 ? 4 * u * (1 - u) * h : 0;
  return { x, y, air, squash: crouch + land - (u > 0 && u < 1 ? .25 * Math.sin(u * Math.PI) : 0) };
}
