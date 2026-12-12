/**
 * spy-titles motifs: the cut-outs of the titles. Silhouettes of the courier and the lookout
 * with their walk, run and watch, a pair of eyes in the dark, a window with blinds, a safe's
 * dial, a combination padlock, footprints on a route, the night roofs of a city, and a cipher
 * disk. Everything is cut
 * from the theme's papers through `cut()`, so it carries the paper's fibre and its shadow, and
 * every function is a pure function of its arguments.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { cut, scissorPath, scissorCircle, rect, disc, onTwos, lerp, clamp, mix } from './cut.js';

// ---------------------------------------------------------------- paths

/** Adds a polygon to the current path, wound clockwise on screen so overlapping parts unite. */
export function poly(g, pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; }
  const p = a < 0 ? [...pts].reverse() : pts;
  g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
  g.closePath();
}
/**
 * Adds a closed curve through `pts` (a Catmull-Rom spline as Bézier segments), wound like
 * `poly()`: a shape cut in one sweep of the scissors, such as a head in profile.
 */
export function smooth(g, pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; }
  const p = a < 0 ? [...pts].reverse() : pts, n = p.length, at = i => p[(i + n) % n];
  g.moveTo(p[0][0], p[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  g.closePath();
}
/** Adds a disc to the current path, wound like `poly()`. */
export function dot(g, x, y, r) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2, false); g.closePath(); }
/** Adds a limb from A to B, `wa` thick at A and `wb` at B, with round ends. */
export function limb(g, ax, ay, bx, by, wa, wb) {
  const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
  poly(g, [[ax + nx * wa / 2, ay + ny * wa / 2], [bx + nx * wb / 2, by + ny * wb / 2], [bx - nx * wb / 2, by - ny * wb / 2], [ax - nx * wa / 2, ay - ny * wa / 2]]);
  dot(g, ax, ay, wa / 2);
  dot(g, bx, by, wb / 2);
}

// ---------------------------------------------------------------- people

/**
 * The pose of a stride at `phase` (radians; one cycle is two steps): thigh, knee, shoulder and
 * elbow angles for the near and far side. `run` makes it a run.
 */
export function stride(phase, run = false) {
  const A = run ? 0.72 : 0.36, K = run ? 1.45 : 0.62, S = run ? 0.85 : 0.32;
  const side = p => ({
    thigh: A * Math.sin(p),
    knee: (run ? 0.25 : 0.1) + K * Math.pow(Math.max(0, Math.cos(p - 0.35)), 1.5),
    arm: -S * Math.sin(p),
    elbow: run ? 1.35 : 0.22 + 0.25 * Math.max(0, -Math.sin(p)),
  });
  return { near: side(phase), far: side(phase + Math.PI), lean: run ? 0.2 : 0.03 };
}

// a figure's proportions, in heights: hip, knee lengths, shoulder, arm lengths
const BODY = {
  courier: { hip: 0.5, thigh: 0.22, shin: 0.245, shoulder: 0.785, upper: 0.15, fore: 0.14, leg: [0.054, 0.04, 0.03], arm: [0.034, 0.026] },
  lookout: { hip: 0.49, thigh: 0.22, shin: 0.235, shoulder: 0.79, upper: 0.155, fore: 0.145, leg: [0.064, 0.05, 0.042], arm: [0.042, 0.032] },
};

// heads in profile, facing +x, in heights from the feet (y up is negative), cut as smooth
// curves: the courier's bob with its fringe and its flick at the jaw, the lookout's short
// hair, brow, nose and square chin
const HEADS = {
  courier: [[0, -0.976], [0.03, -0.97], [0.052, -0.955], [0.062, -0.94], [0.058, -0.932], [0.062, -0.92], [0.065, -0.913], [0.077, -0.9], [0.066, -0.893],
    [0.068, -0.884], [0.064, -0.878], [0.06, -0.867], [0.046, -0.859], [0.026, -0.852], [0.02, -0.845], [-0.02, -0.845], [-0.04, -0.856], [-0.066, -0.858],
    [-0.086, -0.85], [-0.082, -0.866], [-0.075, -0.9], [-0.064, -0.94], [-0.04, -0.966]],
  lookout: [[-0.004, -0.981], [0.028, -0.977], [0.048, -0.966], [0.056, -0.952], [0.058, -0.936], [0.062, -0.926], [0.059, -0.919], [0.064, -0.911], [0.075, -0.898],
    [0.064, -0.893], [0.065, -0.887], [0.061, -0.883], [0.063, -0.878], [0.058, -0.868], [0.048, -0.861], [0.032, -0.856], [0.026, -0.846], [-0.028, -0.846],
    [-0.034, -0.86], [-0.05, -0.872], [-0.058, -0.9], [-0.057, -0.932], [-0.046, -0.958], [-0.028, -0.974]],
};
// bodies: the courier's A-line coat with a belted waist, the lookout's jacket and turtleneck
const COATS = {
  courier: swing => [[0.022, -0.838], [0.04, -0.818], [0.05, -0.786], [0.06, -0.72], [0.046, -0.625], [0.078 + swing, -0.405], [-0.098 + swing, -0.405], [-0.052, -0.625], [-0.062, -0.74], [-0.06, -0.786], [-0.042, -0.818], [-0.024, -0.84]],
  lookout: swing => [[0.03, -0.85], [0.034, -0.822], [0.064, -0.79], [0.074, -0.7], [0.07, -0.6], [0.074 + swing * 0.3, -0.48], [-0.07 + swing * 0.3, -0.48], [-0.068, -0.6], [-0.072, -0.72], [-0.07, -0.79], [-0.036, -0.822], [-0.03, -0.85]],
};

/**
 * A silhouette in black paper: the courier (a bob, an A-line coat, boots, an attaché case) or
 * the lookout (short hair, turtleneck, jacket). (x, y) is the ground between the feet, `s` the
 * height. Pose: `walk` / `run` phase (radians), or `legs`, `knees`, `arms`, `elbows` as
 * [near, far]; `lean` (radians, forward), `dir` (1 right, -1 left), `airborne` (lifts the feet
 * off the ground: no ground contact is enforced), `case` (the courier carries it in her near
 * hand), `binoculars` (the lookout holds them to his eyes). Returns the hands and the head.
 */
export function person(S, x, y, s, o = {}) {
  const who = o.who ?? 'courier', B = BODY[who], dir = o.dir ?? 1;
  const st = o.run !== undefined ? stride(o.run, true) : o.walk !== undefined ? stride(o.walk) : null;
  const pose = side => ({
    thigh: st ? st[side].thigh : (o.legs?.[side === 'near' ? 0 : 1] ?? 0),
    knee: st ? st[side].knee : (o.knees?.[side === 'near' ? 0 : 1] ?? 0.02),
    arm: st ? st[side].arm : (o.arms?.[side === 'near' ? 0 : 1] ?? 0.04),
    elbow: st ? st[side].elbow : (o.elbows?.[side === 'near' ? 0 : 1] ?? 0.12),
  });
  const P = { near: pose('near'), far: pose('far') };
  if (o.case && who === 'courier') { P.near.arm *= 0.3; P.near.elbow = 0.06; }
  // binoculars: elbows raised to the front, both fists round the barrel at the eyes
  if (o.binoculars) { P.near.arm = P.far.arm = 1.52; P.near.elbow = P.far.elbow = 2.04; }
  const lean = o.lean ?? (st ? st.lean : 0);
  // legs from the hip, in heights; find the lowest foot to stand on
  const leg = (p, off) => {
    const hx = off, hy = -B.hip;
    const kx = hx + Math.sin(p.thigh) * B.thigh, ky = hy + Math.cos(p.thigh) * B.thigh;
    const sa = p.thigh - p.knee;
    const ax = kx + Math.sin(sa) * B.shin, ay = ky + Math.cos(sa) * B.shin;
    return { hx, hy, kx, ky, ax, ay, sa };
  };
  const Ln = leg(P.near, 0.012), Lf = leg(P.far, -0.012);
  const foot = 0.03;
  const lift = o.airborne ? 0 : -Math.max(Ln.ay, Lf.ay) - foot;
  const X = px => x + px * s * dir, Y = py => y + (py + lift) * s;
  // upper body turned about the hip by the lean
  const ca = Math.cos(lean), sa = Math.sin(lean);
  const up = (px, py) => { const dx = px, dy = py + B.hip; return [X(dx * ca - dy * sa), Y(-B.hip + dx * sa + dy * ca)]; };
  const g = S.g;
  g.beginPath();
  // legs (far first is irrelevant: one silhouette), with a pointed boot or a shoe
  for (const L of [Lf, Ln]) {
    limb(g, X(L.hx), Y(L.hy), X(L.kx), Y(L.ky), B.leg[0] * s, B.leg[1] * s);
    limb(g, X(L.kx), Y(L.ky), X(L.ax), Y(L.ay), B.leg[1] * s * (who === 'courier' ? 1.05 : 1), B.leg[2] * s);
    // the foot on the ground lies flat; a foot in the air follows its shin (toe down behind,
    // toe up in front)
    const planted = !o.airborne && L.ay >= Math.max(Ln.ay, Lf.ay) - 0.004;
    const pitch = planted ? 0 : clamp(-L.sa * 0.6, -0.5, 0.9);
    const fx = (px, py) => { const c = Math.cos(pitch), si = Math.sin(pitch); return [X(L.ax + px * c - py * si), Y(L.ay + px * si + py * c)]; };
    const toe = who === 'courier' ? 0.082 : 0.075;
    poly(g, [fx(-0.022, -0.014), fx(0.02, -0.018), fx(toe, 0.012), fx(toe - 0.004, foot - 0.002), fx(-0.022, foot)]);
  }
  // coat or jacket, its hem swinging with the stride
  const swing = st ? 0.012 * Math.sin((o.run ?? o.walk ?? 0)) : 0;
  poly(g, COATS[who](swing).map(([px, py]) => up(px, py)));
  // head
  smooth(g, HEADS[who].map(([px, py]) => up(px, py)));
  // arms
  const hands = {};
  for (const side of ['far', 'near']) {
    const p = P[side], sx = side === 'near' ? 0.004 : -0.008;
    const [shx, shy] = up(sx, -B.shoulder + 0.02);
    const a = p.arm + lean, e = a + p.elbow;
    const ex = shx + Math.sin(a) * B.upper * s * dir, ey = shy + Math.cos(a) * B.upper * s;
    const hx = ex + Math.sin(e) * B.fore * s * dir, hy = ey + Math.cos(e) * B.fore * s;
    limb(g, shx, shy, ex, ey, B.arm[0] * s, B.arm[1] * s);
    limb(g, ex, ey, hx, hy, B.arm[1] * s, B.arm[1] * s * 0.85);
    dot(g, hx, hy, B.arm[1] * s * 0.62);
    hands[side] = [hx, hy];
  }
  // what they hold: the courier's case hangs from her near hand; the lookout's binoculars
  if (o.case && who === 'courier') {
    const [hx, hy] = hands.near, cw = 0.15 * s, chh = 0.105 * s;
    poly(g, [[hx - cw / 2, hy + 0.018 * s], [hx + cw / 2, hy + 0.018 * s], [hx + cw / 2, hy + 0.018 * s + chh], [hx - cw / 2, hy + 0.018 * s + chh]]);
    poly(g, [[hx - 0.03 * s, hy - 0.006 * s], [hx + 0.03 * s, hy - 0.006 * s], [hx + 0.03 * s, hy + 0.022 * s], [hx - 0.03 * s, hy + 0.022 * s]]);
  }
  if (o.binoculars) {
    // one barrel in profile from the eyepiece to the objective, with the focus wheel on top
    const [ex, ey] = up(0.05, -0.905), B2 = [[0, -0.013], [0.02, -0.013], [0.022, -0.017], [0.028, -0.017], [0.028, -0.024], [0.037, -0.024], [0.037, -0.0175],
      [0.074, -0.019], [0.076, -0.022], [0.093, -0.022], [0.093, 0.021], [0.076, 0.021], [0.074, 0.017], [0.022, 0.015], [0.02, 0.012], [0, 0.012]];
    poly(g, B2.map(([px, py]) => [ex + px * s * dir, ey + py * s]));
  }
  cut(S, o.fill ?? S.C.ink, { lift: o.lift ?? 1 });
  const head = up(0.01, -0.91);
  return { hands, head, ground: Y(0) };
}

/** Phase of a walk or run that covers `distance` px with legs `s` px tall: feet do not slide. */
export function phaseFor(distance, s, run = false) {
  return (Math.abs(distance) / (s * (run ? 0.95 : 0.33))) * Math.PI;
}

// ---------------------------------------------------------------- eyes

/**
 * A pair of eyes cut from paper, `w` apart from outer corner to outer corner, centred on
 * (cx, cy): `look` from -1 (left) to 1 (right), `open` from 0 (shut) to 1. The pupils are black
 * discs, clipped to the eye. `wink` (0-1) shuts the right eye alone.
 */
export function eyes(S, cx, cy, w, { look = 0, up = 0, open = 1, wink = 0, key = 'eyes', fill } = {}) {
  const g = S.g, ew = w * 0.4;
  for (const side of [-1, 1]) {
    const eo = side > 0 ? open * (1 - wink) : open;
    if (eo <= 0.02) continue;
    const ex = cx + side * w * 0.3, eh = w * 0.15 * eo;
    const almond = () => {
      g.beginPath();
      g.moveTo(ex - ew / 2, cy);
      g.quadraticCurveTo(ex, cy - eh * 1.25, ex + ew / 2, cy);
      g.quadraticCurveTo(ex, cy + eh * 1.25, ex - ew / 2, cy);
      g.closePath();
    };
    almond();
    cut(S, fill ?? S.C.paper, { lift: 0.5 });
    g.save();
    almond(); g.clip();
    g.beginPath();
    scissorCircle(g, ex + look * ew * 0.22, cy + up * eh * 0.3, w * 0.075, { key: `${key}-${side}`, u: S.u, wobble: 0.05 });
    cut(S, S.C.ink, { lift: 0 });
    // The slit of reflected light travels with the iris and vanishes on a blink.
    const glintX = ex + look * ew * 0.22, glintY = cy + up * eh * 0.3;
    shape(S, [[glintX - 0.047*w, glintY], [glintX - 0.018*w, glintY - 0.052*w],
      [glintX + 0.002*w, glintY - 0.052*w], [glintX - 0.028*w, glintY]], S.C.paper, 0, key + side);
    g.restore();
  }
}

// ---------------------------------------------------------------- a window with blinds

/**
 * A window in a black frame: the lit room behind (`room`), whatever `behind(g)` draws into it
 * (clipped), and `slats` paper blinds; `open` turns them from shut (1 = a full wall of slats) to
 * open (0 = thin edges), slat by slat from the top when `stagger` > 0.
 */
export function blinds(S, x, y, w, h, { open = 0, slats = 9, room, behind, key = 'blinds', stagger = 0 } = {}) {
  const g = S.g, u = S.u, fw = 1.6 * u;
  rect(S, x - fw, y - fw, w + 2 * fw, h + 2 * fw, S.C.ink, { key: `${key}-frame`, lift: 1.2 });
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = room ?? S.C.mustard; g.fillRect(x, y, w, h);
  if (behind) behind(g);
  const pitch = h / slats;
  for (let i = 0; i < slats; i++) {
    const k = clamp(open * (1 + stagger) - stagger * (i / slats), 0, 1);
    const sh = pitch * lerp(0.96, 0.16, k);
    rect(S, x - u, y + i * pitch + (pitch - sh) / 2, w + 2 * u, sh, S.C.paper, { key: `${key}-${i}`, lift: 0.5, wobble: 0.06 });
  }
  g.restore();
  // the cord down one side
  rect(S, x + w - 2.2 * u, y, 0.35 * u, h * 0.86, S.C.ink, { lift: 0.4, wobble: 0 });
}

// ---------------------------------------------------------------- the dial

/**
 * A safe's combination dial on (cx, cy): a black bezel with a red index at the top, a paper
 * face of a hundred ticks and the tens in figures, turned by `angle` (radians), and a grooved
 * black knob in the middle.
 */
export function dial(S, cx, cy, r, angle, { key = 'dial' } = {}) {
  const g = S.g, u = S.u;
  disc(S, cx, cy, r * 1.12, S.C.ink, { key: `${key}-bezel`, lift: 1.4 });
  disc(S, cx, cy, r, S.C.paper, { key: `${key}-face`, lift: 0.4 });
  g.save();
  g.translate(cx, cy); g.rotate(angle);
  g.fillStyle = S.C.ink;
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * Math.PI * 2, long = i % 10 === 0, mid = i % 5 === 0;
    const l = r * (long ? 0.16 : mid ? 0.11 : 0.07), wd = Math.max(1, r * (long ? 0.022 : 0.012));
    g.save(); g.rotate(a); g.fillRect(-wd / 2, -r * 0.97, wd, l); g.restore();
  }
  g.font = `760 ${Math.round(r * 0.15)}px ${fontFamily('"Big Shoulders", sans-serif')}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.save(); g.rotate(a); g.translate(0, -r * 0.66); g.fillText(String(i * 10), 0, 0); g.restore();
  }
  g.restore();
  // the knob, with its grooves
  g.save(); g.translate(cx, cy); g.rotate(angle);
  g.beginPath();
  const kr = r * 0.4, n = 24;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? kr : kr * 0.93;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  cut(S, S.C.ink, { lift: 1.6 });
  g.restore();
  disc(S, cx, cy, r * 0.1, S.C.paper, { key: `${key}-cap`, lift: 0.3 });
  // the index
  g.beginPath();
  g.moveTo(cx - r * 0.07, cy - r * 1.2); g.lineTo(cx + r * 0.07, cy - r * 1.2); g.lineTo(cx, cy - r * 1.03); g.closePath();
  cut(S, S.C.red, { lift: 0.8 });
}

// ---------------------------------------------------------------- the padlock

/**
 * A combination padlock on (cx, cy), the middle of its body, `w` wide: a black shackle, a paper
 * body and a black window of `wheels` mustard number wheels. `turn` rolls the wheels like a
 * counter, in steps of the last wheel (whole steps show clean figures); `rise` (0-1) lifts the shackle out
 * of the body and `swing` (0-1) turns it half round on its long leg: open. `tug` lifts it a hair,
 * a try that fails. Returns the top of the shackle.
 */
export function padlock(S, cx, cy, w, { wheels = 3, turn = 0, rise = 0, swing = 0, tug = 0, key = 'lock' } = {}) {
  const g = S.g, C = S.C;
  const bh = w * 0.74, top = cy - bh / 2;
  const R = w * 0.32, t = w * 0.115, leg = w * 0.26;
  const lift = w * (0.24 * rise + 0.035 * tug);
  // the shackle: a U whose legs run down into the body; it turns on its right leg
  const ya = top - leg, yb = top + bh * 0.45, pivot = cx + R - t / 2;
  const sx = Math.cos(swing * Math.PI * 0.85);
  const X = x => pivot + (x - pivot) * sx;
  g.save();
  g.translate(0, -lift);
  g.beginPath();
  const pts = [];
  pts.push([cx - R, yb], [cx - R, ya]);
  for (let i = 0; i <= 16; i++) { const a = Math.PI + (Math.PI * i) / 16; pts.push([cx + Math.cos(a) * R, ya + Math.sin(a) * R]); }
  pts.push([cx + R, yb], [cx + R - t, yb]);
  for (let i = 0; i <= 16; i++) { const a = -(Math.PI * i) / 16; pts.push([cx + Math.cos(a) * (R - t), ya + Math.sin(a) * (R - t)]); }
  pts.push([cx - R + t, yb]);
  poly(g, pts.map(([x, y]) => [X(x), y]));
  cut(S, C.ink, { lift: 1.2 });
  g.restore();
  // the body
  g.beginPath();
  g.roundRect(cx - w / 2, top, w, bh, w * 0.1);
  cut(S, C.paper, { lift: 1.6 });
  // the window and its wheels
  const ww = w * 0.78, wh = w * 0.27, wx = cx - ww / 2, wy = cy - wh / 2 + w * 0.05;
  rect(S, wx, wy, ww, wh, C.ink, { key: `${key}-window`, lift: 0, wobble: 0.04 });
  const gap = w * 0.03, cw = (ww - gap * (wheels + 1)) / wheels, ch = wh - 2 * gap;
  const fs = ch * 0.78, cap = 0.7;
  g.font = `820 ${fs.toFixed(1)}px ${fontFamily('"Big Shoulders", sans-serif')}`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // like a counter: a wheel moves on only while every wheel after it goes from 9 to 0
  const whole = Math.floor(turn), part = turn - whole;
  for (let j = 0; j < wheels; j++) {
    const x = wx + gap + j * (cw + gap), y = wy + gap;
    const unit = Math.pow(10, wheels - 1 - j), d = Math.floor(whole / unit) % 10;
    const f = whole % unit === unit - 1 ? part : 0;
    g.save();
    g.beginPath(); g.rect(x, y, cw, ch); g.clip();
    g.fillStyle = C.mustard; g.fillRect(x, y, cw, ch);
    g.fillStyle = C.ink;
    const base = y + ch / 2 + (fs * cap) / 2;
    g.fillText(String(d), x + cw / 2, base - f * ch * 1.1);
    if (f > 0.01) g.fillText(String((d + 1) % 10), x + cw / 2, base + (1 - f) * ch * 1.1);
    // the wheel's curve: darker at the top and bottom edge
    g.fillStyle = 'rgba(23, 20, 18, 0.28)';
    g.fillRect(x, y, cw, ch * 0.14); g.fillRect(x, y + ch * 0.86, cw, ch * 0.14);
    g.restore();
  }
  return ya - R - lift;
}

// ---------------------------------------------------------------- footprints

/**
 * Adds one shoe print to the current path, `l` long, pointing along `a` (radians, 0 = right);
 * `left` mirrors it. Add a whole trail, then cut it once.
 */
export function footprintPath(g, x, y, l, a, left) {
  g.save(); g.translate(x, y); g.rotate(a); if (left) g.scale(1, -1);
  g.moveTo(l * 0.18 + l * 0.32 * Math.cos(0.08), l * 0.32 * Math.sin(0.08));
  g.ellipse(l * 0.18, 0, l * 0.32, l * 0.2, 0.08, 0, Math.PI * 2);
  g.moveTo(-l * 0.13, -l * 0.01);
  g.ellipse(-l * 0.3, -l * 0.01, l * 0.17, l * 0.15, 0, 0, Math.PI * 2);
  g.restore();
}
/** One shoe print, cut on its own. */
export function footprint(S, x, y, l, a, left, fill) {
  S.g.beginPath();
  footprintPath(S.g, x, y, l, a, left);
  cut(S, fill ?? S.C.ink, { lift: 0.25 });
}

// ---------------------------------------------------------------- the night roofs

/**
 * The roofs of a city at night inside `box` ({x, y, w, h}), in planes that grow darker towards
 * the camera: a paper moon with strips of cloud sliding past, a far skyline in teal with a few
 * lit windows, the middle roofs in deep blue with chimneys, a water tank and aerials, windows
 * going on and off on the beat and smoke rings, and two black near roofs with a gap that the
 * courier leaps in front of the moon. The lookout watches from a roof of the middle plane.
 * `pan` (px) moves the camera to the right (planes at 0.15, 0.5 and 1); `run` is when the
 * courier crosses; `moon` ({x, y, r}: parts of the box, r of its short side) and `gap` (part of
 * the width) override the format's layout; `drop` ([far, middle, near] px) lowers the planes,
 * to bring them in and take them away. Returns the courier's place and height ({x, y, fs}).
 */
export function roofs(S, box, { time = 0, pan = 0, run = [0.6, 4.4], moon = null, gap = null, drop = [0, 0, 0] } = {}) {
  const { g, C, u } = S;
  const { x: bx, y: by, w: bw, h: bh } = box;
  const tall = bh > bw * 1.2, wide = bw > bh * 1.2;
  const t2 = onTwos(time);
  const P = wide ? { moon: { x: 0.63, y: 0.42, r: 0.21 }, gap: 0.6, far: 0.47, mid: 0.61, near: 0.74, fs: 0.2 }
    : tall ? { moon: { x: 0.58, y: 0.47, r: 0.3 }, gap: 0.55, far: 0.52, mid: 0.63, near: 0.77, fs: 0.15 }
    : { moon: { x: 0.72, y: 0.4, r: 0.2 }, gap: 0.62, far: 0.48, mid: 0.62, near: 0.75, fs: 0.19 };
  const M = moon ?? P.moon;
  const sky = C.night, far = C.teal, midc = mix(C.night, C.teal, 0.4), lit = C.mustard;
  const ground = by + bh;
  g.save();
  g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  g.fillStyle = sky; g.fillRect(bx, by, bw, bh);
  // the moon and its clouds
  const mr = M.r * Math.min(bw, bh);
  const mx = bx + bw * M.x - pan * 0.05, my = by + bh * M.y + drop[0] * 0.4;
  disc(S, mx, my, mr, C.paper, { key: 'moon', lift: 0.6 });
  for (let i = 0; i < 3; i++) {
    const cw = mr * (1.3 + i * 0.5), ch = mr * 0.17, speed = (0.012 + i * 0.006) * bw;
    const cxp = bx + ((random('cloud', i) * bw * 1.6 + time * speed - pan * 0.1) % (bw * 1.6)) - bw * 0.3;
    const cyp = my + mr * (-0.5 + i * 0.55);
    g.beginPath(); g.roundRect(cxp, cyp, cw, ch, ch / 2);
    cut(S, mix(C.night, C.teal, 0.16 + i * 0.07), { lift: 0.5 });
  }
  // far skyline
  const farTop = by + bh * P.far + drop[0];
  const fpan = pan * 0.15;
  let fx = bx - (fpan % (bw * 0.08)) - bw * 0.08, fi = Math.floor(fpan / (bw * 0.08));
  while (fx < bx + bw) {
    const k = fi;
    const w = bw * (0.05 + random('far-w', k) * 0.06) * (tall ? 1.6 : 1), top = farTop + bh * random('far-h', k) * 0.12;
    rect(S, fx, top, w + 1, ground - top, far, { key: `far-${k}`, lift: 0.4, wobble: 0.08 });
    if (random('far-spire', k) > 0.82) shape(S, [[fx + w * 0.35, top], [fx + w * 0.5, top - bh * 0.07], [fx + w * 0.65, top]], far, 0.4, `spire-${k}`);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
      if (random(`far-lit-${k}`, r * 3 + c) > 0.13) continue;
      const wx = fx + w * (0.2 + c * 0.25), wy = top + bh * 0.03 + r * bh * 0.045;
      if (wy < ground - bh * 0.28) { g.fillStyle = lit; g.fillRect(wx, wy, w * 0.12, bh * 0.018); }
    }
    fx += w + bw * 0.006; fi++;
  }
  // middle roofs: blocks with chimneys, a water tank, aerials, windows on the beat
  const mpan = pan * 0.5, midTop = by + bh * P.mid + drop[1];
  const mpitch = bw * (tall ? 0.34 : 0.2);
  let mxp = bx - (mpan % mpitch) - mpitch, mi = Math.floor(mpan / mpitch) - 1;
  const smokes = [];
  const windows = (x0, top, w, k) => {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
      const id = r * 4 + c, base = random(`mid-lit-${k}`, id);
      const beat = Math.floor(t2 / 0.9 + random(`mid-beat-${k}`, id) * 4);
      const on = base < 0.24 || (base < 0.34 && random(`blink-${k}-${id}`, beat) > 0.5);
      const wx = x0 + w * (0.12 + c * 0.21), wy = top + bh * 0.04 + r * bh * 0.065;
      if (!on || wy > ground - bh * 0.12) continue;
      g.fillStyle = lit; g.fillRect(wx, wy, w * 0.11, bh * 0.03);
    }
  };
  while (mxp < bx + bw) {
    const k = mi, w = mpitch * (0.78 + random('mid-w', k) * 0.2), top = midTop + bh * random('mid-h', k) * 0.07;
    rect(S, mxp, top, w, ground - top, midc, { key: `mid-${k}`, lift: 0.8, wobble: 0.08 });
    const kind = Math.floor(random('mid-kind', k) * 3);
    if (kind === 0) {
      // a chimney stack that blows smoke rings
      const cx0 = mxp + w * 0.7, ch = bh * 0.06;
      rect(S, cx0, top - ch, w * 0.1, ch + 2, midc, { key: `chim-${k}`, lift: 0.8 });
      smokes.push([cx0 + w * 0.05, top - ch, k]);
    } else if (kind === 1) {
      // a water tank on legs
      const tx = mxp + w * 0.3, tw = w * 0.2, th = bh * 0.07, legs = bh * 0.035;
      for (const lx of [0.15, 0.85]) rect(S, tx + tw * lx - 0.3 * u, top - legs, 0.6 * u, legs + 2, midc, { lift: 0.6, wobble: 0 });
      rect(S, tx, top - legs - th, tw, th, midc, { key: `tank-${k}`, lift: 0.8 });
      shape(S, [[tx - tw * 0.08, top - legs - th], [tx + tw * 0.5, top - legs - th - th * 0.45], [tx + tw * 1.08, top - legs - th]], midc, 0.8, `tankroof-${k}`);
    } else {
      // an aerial
      const ax = mxp + w * 0.5, ah = bh * 0.09;
      rect(S, ax - 0.25 * u, top - ah, 0.5 * u, ah + 2, midc, { lift: 0.5, wobble: 0 });
      for (const [yy, ww] of [[0.2, 0.1], [0.45, 0.07]]) rect(S, ax - w * ww / 2, top - ah * (1 - yy), w * ww, 0.4 * u, midc, { lift: 0.5, wobble: 0 });
    }
    windows(mxp, top, w, k);
    mxp += w + mpitch * 0.04; mi++;
  }
  // the lookout's house in the middle plane, a little taller than its neighbours
  const fs = bh * P.fs;
  const lx = bx + bw * (wide ? 0.86 : 0.82) - mpan, lw = bw * (tall ? 0.24 : 0.12), lTop = midTop + bh * 0.015;
  rect(S, lx - lw / 2, lTop, lw, ground - lTop, midc, { key: 'lookout-house', lift: 1 });
  windows(lx - lw / 2, lTop, lw, 'lookout');
  // smoke rings from the chimneys: rise, open and fade into the sky
  for (const [sx, sy, k] of smokes) {
    for (let i = 0; i < 4; i++) {
      const life = ((time + random('smoke', k * 7 + i) * 3) % 3) / 3;
      const r = u * (0.8 + life * 2.2), x = sx + life * u * 6, y = sy - life * bh * 0.16;
      g.save();
      g.globalAlpha = (1 - life) * 0.85;
      g.beginPath(); scissorCircle(g, x, y, r, { key: `ring-${k}-${i}`, u, wobble: 0.08 });
      scissorCircle(g, x, y, r * 0.55, { key: `ring-in-${k}-${i}`, u, wobble: 0.06 });
      cut(S, mix(C.night, C.paper, 0.55), { lift: 0.3, rule: 'evenodd' });
      g.restore();
    }
  }
  // The passing beam picks out rooflines behind the courier. Keep it below
  // the caption, tethered to the lookout and on the same exposure as her run.
  const scan = bx + bw * (0.28 + 0.28 * Math.sin(t2 * 1.65));
  g.save(); g.globalAlpha = 0.67;
  shape(S, [[lx - 0.31*lw, lTop - 0.59*fs], [scan - bw*0.095, by + bh*0.79],
    [scan + bw*0.11, by + bh*0.79], [lx - 0.31*lw, lTop - 0.56*fs]], C.mustard, 0.2, 'scan');
  g.restore();
  // the lookout on his parapet, binoculars up once the courier is out
  const [r0, r1] = run;
  person(S, lx - lw * 0.15, lTop, fs * 0.7, { who: 'lookout', dir: -1, binoculars: time > r0 + 0.8, arms: [0.05, -0.05], elbows: [0.3, 0.2], lift: 1 });
  // near roofs: two black roofs with a gap, teal copings, a few lit windows in their walls
  const nearTop = by + bh * P.near + drop[2];
  const gapX = bx + bw * (gap ?? P.gap) - pan, gapW = bw * (wide ? 0.07 : 0.12);
  const bTop = nearTop + bh * 0.02;
  rect(S, bx - 2 * u, nearTop, gapX - bx + 2 * u, ground - nearTop + 2 * u, C.ink, { key: 'roof-a', lift: 1.4 });
  rect(S, gapX + gapW, bTop, bx + bw - gapX - gapW + 2 * u, ground - nearTop, C.ink, { key: 'roof-b', lift: 1.4 });
  rect(S, bx - 2 * u, nearTop - 0.8 * u, gapX - bx + 2 * u, 1.6 * u, C.teal, { key: 'cope-a', lift: 0.9 });
  rect(S, gapX + gapW, bTop - 0.8 * u, bx + bw - gapX - gapW + 2 * u, 1.6 * u, C.teal, { key: 'cope-b', lift: 0.9 });
  const wh = bh * 0.06, ww = wh * 0.62;
  for (let i = 0; i < 6; i++) {
    const x = gapX + (i < 3 ? -(i + 1) * ww * 2.6 : gapW + (i - 2) * ww * 2.6 - ww);
    const y = (i < 3 ? nearTop : bTop) + bh * 0.06;
    if (y + wh > ground || x < bx - ww || x > bx + bw) continue;
    rect(S, x, y, ww, wh, random('near-lit', i) > 0.4 ? lit : midc, { key: `near-win-${i}`, lift: 0, wobble: 0.04 });
  }
  // Ladder rungs disappear down the side of the front house.
  const ladder = gapX - 0.061*bw;
  for (let j = 0; j < 8; j++) rect(S, ladder, nearTop + (1.1 + 2.8*j) * u, 4.1*u, 0.48*u, C.teal, { key: 'rung' + j, lift: 0 });
  for (const x of [ladder, ladder + 4.1*u]) rect(S, x, nearTop, 0.56*u, ground - nearTop, C.teal, { key: 'rail', lift: 0 });
  // the courier runs in from the left, leaps the gap and runs on
  const startX = bx - fs * 0.5, endX = bx + bw + fs * 0.6;
  const k = clamp((time - r0) / (r1 - r0)), xRun = lerp(startX, endX, k);
  const leapA = gapX - fs * 0.35, leapB = gapX + gapW + fs * 0.35;
  let yRun = nearTop, airborne = false;
  if (xRun > leapA && xRun < leapB) {
    const q = (xRun - leapA) / (leapB - leapA);
    yRun = lerp(nearTop, bTop, q) - Math.sin(Math.PI * q) * fs * 0.42;
    airborne = true;
  } else if (xRun >= leapB) yRun = bTop;
  // the stride counts the ground covered on the roof, which moves with the camera
  const ph = phaseFor(xRun - startX + pan, fs, true);
  if (time > r0 && time < r1 + 0.1) {
    person(S, xRun, yRun - 0.8 * u, fs, airborne
      ? { who: 'courier', legs: [0.9, -0.6], knees: [1.3, 0.4], arms: [1.6, -1.0], elbows: [0.6, 0.5], lean: 0.25, airborne: true, case: true }
      : { who: 'courier', run: ph, case: true });
  }
  g.restore();
  return { x: xRun, y: yRun, fs };
}

function shape(S, pts, fill, lift, key) {
  const g = S.g;
  g.beginPath(); scissorPath(g, pts, { key, u: S.u, wobble: 0.06 }); cut(S, fill, { lift });
}

// ---------------------------------------------------------------- the cipher disk

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/**
 * A cipher disk on (cx, cy): a paper ring with the plain alphabet outside, a red disc with the
 * cipher alphabet turned by `turn` (in letters, may be fractional), a black hub with a pointer
 * to the letter in use (`at`, an index 0-25, or -1 for none).
 */
export function cipherDisk(S, cx, cy, r, turn, { at = -1, key = 'cipher' } = {}) {
  const g = S.g;
  disc(S, cx, cy, r, S.C.paper, { key: `${key}-outer`, lift: 1.6 });
  const font = size => `780 ${Math.round(size)}px ${fontFamily('"Big Shoulders", sans-serif')}`;
  g.save(); g.translate(cx, cy);
  g.fillStyle = S.C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font(r * 0.13);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.save(); g.rotate(a); g.translate(0, -r * 0.85);
    if (i === at) { g.fillStyle = S.C.red; g.fillRect(-r * 0.085, -r * 0.09, r * 0.17, r * 0.18); g.fillStyle = S.C.paper; }
    g.fillText(ALPHA[i], 0, r * 0.008); g.fillStyle = S.C.ink;
    g.restore();
    g.save(); g.rotate(a + Math.PI / 26); g.fillRect(-0.6, -r * 0.98, 1.2, r * 0.12); g.restore();
  }
  g.restore();
  const ir = r * 0.7, rot = (turn / 26) * Math.PI * 2;
  g.save(); g.translate(cx, cy); g.rotate(rot);
  g.beginPath(); scissorCircle(g, 0, 0, ir, { key: `${key}-inner`, u: S.u, wobble: 0.08 });
  cut(S, S.C.red, { lift: 1.2 });
  g.fillStyle = S.C.paper; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font(r * 0.11);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.save(); g.rotate(a); g.translate(0, -ir * 0.8); g.fillText(ALPHA[i], 0, r * 0.006); g.restore();
  }
  g.restore();
  disc(S, cx, cy, r * 0.3, S.C.ink, { key: `${key}-hub`, lift: 1.4 });
  if (at >= 0) {
    const a = (at / 26) * Math.PI * 2;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.beginPath(); g.moveTo(-r * 0.05, -r * 0.28); g.lineTo(r * 0.05, -r * 0.28); g.lineTo(0, -r * 0.6); g.closePath();
    cut(S, S.C.ink, { lift: 1.2 });
    g.restore();
  }
  disc(S, cx, cy, r * 0.07, S.C.mustard, { key: `${key}-rivet`, lift: 0.4 });
}
