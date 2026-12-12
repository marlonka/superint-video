/**
 * stick-figure rig: the people of this look. A figure is a dozen joints worked out from a pose,
 * a flat set of numbers; pen.js is not needed to draw it, figure() below does that in the one
 * even pen line of the style: a ring for the head, a spine, legs and arms of straight bones with
 * rounded knees and elbows, a dot for each hand, a short tick for each foot, two dots for eyes.
 *
 * Units: one figure unit is the figure's standing height. Inside a pose x points the way the
 * figure faces and y points up, with the origin on the ground between the feet; `fig.face`
 * (+1 right, -1 left) mirrors it onto the page. Hips stand over the feet by `w` (0 on the back
 * foot, 1 on the front foot) at the height of the loaded foot, so a figure on a stair or with a
 * foot lifted keeps its balance by itself; knees and elbows come from two-bone IK.
 *
 * Poses change through springs, one per channel (perform()): hips lead, arms follow, forearms
 * and heads swing through, eyes dart. The head also lags behind sudden moves of the hips and
 * the spine, and catches up with a small overshoot. Every function here is a pure function of
 * time and its arguments.
 */
import { random } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const ramp = (t, at, dur) => clamp((t - at) / Math.max(1e-6, dur));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Proportions, in figure units. Ground to crown: 0.47 + 0.296 + 2 × 0.104. */
export const BODY = {
  hip: 0.47, thigh: 0.241, shin: 0.238, spine: 0.296, shoulder: 0.86,
  upper: 0.19, fore: 0.178, head: 0.104, toe: 0.052, stance: 0.078,
};

/**
 * The pose channels and their resting values (a figure facing the camera, arms hanging a
 * little away from the body). Angles in radians: arms from straight down, positive toward the
 * way the figure faces; `bF`/`bB` bend the forearm on from the upper arm. `kF`/`kB` blend an arm
 * from its angles to reaching for `tF`/`tB` (figure units); `eF`/`eB` turn that arm's elbow from
 * down (0) to out (1). `turn` goes from facing the camera (0) to profile (1). `gF`/`gB` are
 * the heights of the ground under each foot (a stair, a box), so a foot standing there is not
 * taken for lifted.
 */
export const REST = Object.freeze({
  hx: 0, hy: 0, w: 0.5, lean: 0, bend: 0, tilt: 0, lx: 0, ly: 0, blink: 0, turn: 0,
  aF: 0.3, bF: -0.16, aB: -0.3, bB: 0.16,
  kF: 0, tFx: 0.3, tFy: 0.4, eF: 0, kB: 0, tBx: -0.3, tBy: 0.4, eB: 0,
  fFx: 0, fFy: 0, fBx: 0, fBy: 0, gF: 0, gB: 0,
});

/** Spring of each channel: [frequency in Hz, damping ratio]. */
export const SPRING = {
  hx: [2.1, 0.8], hy: [2.4, 0.66], w: [1.5, 0.85], lean: [1.8, 0.62], bend: [1.5, 0.6],
  tilt: [1.5, 0.5], lx: [5, 0.92], ly: [5, 0.92], blink: [16, 1], turn: [2.2, 0.9],
  aF: [1.8, 0.58], bF: [1.4, 0.48], aB: [1.8, 0.58], bB: [1.4, 0.48],
  kF: [1.9, 0.9], tFx: [2.1, 0.78], tFy: [2.1, 0.78], eF: [2, 0.9],
  kB: [1.9, 0.9], tBx: [2.1, 0.78], tBy: [2.1, 0.78], eB: [2, 0.9],
  fFx: [3, 0.86], fFy: [3, 0.86], fBx: [3, 0.86], fBy: [3, 0.86], gF: [3, 0.86], gB: [3, 0.86],
};
/** The head's own spring: slower and looser than the body, so it lags and overshoots. */
export const HEAD = [1.15, 0.38];

/** Step response of a damped spring at `t` seconds after the step (0 → 1). */
export function settle(t, f, z) {
  if (t <= 0) return 0;
  const w = TAU * f;
  if (z >= 0.999) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
}

/**
 * A performance: `keys` are poses in time order, `[{t, ...channels}]`, each holding only the
 * channels it changes (and optionally `snap`, a factor on the springs' frequencies). The pose at
 * `time` is the base plus every change filtered by its channel's spring, so the result depends
 * on nothing but the keys and the time. The head's lag behind lean and hips lands in `tilt`.
 */
export function perform(keys, time, base = REST) {
  const p = { ...base }, prev = { ...base };
  let lag = 0;
  for (const k of keys) {
    if (k.t > time) break;
    const dt = time - k.t, snap = k.snap ?? 1;
    for (const c in k) {
      const s = SPRING[c];
      if (!s) continue;
      const d = k[c] - prev[c];
      prev[c] = k[c];
      if (d === 0) continue;
      const body = settle(dt, s[0] * snap, s[1]);
      p[c] += d * body;
      if (c === 'lean') lag += d * (settle(dt, HEAD[0] * snap, HEAD[1]) - body);
      else if (c === 'hx') lag += d * 2.6 * (settle(dt, HEAD[0] * snap, HEAD[1]) - body);
      else if (c === 'hy') lag -= d * 1.6 * (settle(dt, HEAD[0] * snap, HEAD[1]) - body);
    }
  }
  p.tilt += clamp(lag, -0.45, 0.45);
  return p;
}

/** Adds offsets (or a pose made of offsets) to a pose; channels missing in `b` stay. */
export function add(p, b, k = 1) {
  const o = { ...p };
  for (const c in b) if (c in o) o[c] += b[c] * k;
  return o;
}

/** Smooth value noise in [-1, 1] over time, seeded. */
export function wobble(seed, t) {
  const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
  return lerp(random(seed, i), random(seed, i + 1), s) * 2 - 1;
}

/**
 * Life while standing: breathing, the weight drifting from foot to foot with the upper body
 * countering it, small looks about and a blink every few seconds. Offsets, scaled by `k`.
 */
export function idle(seed, t, k = 1) {
  const ph = random(seed, 1) * 10;
  const breath = 0.5 + 0.5 * Math.sin(TAU * (t / 3.6) + ph);
  const shift = wobble(`${seed}:w`, t / 3.4 + ph);
  // glances: a new look target every 1.4–3.4 s, eased in 0.12 s
  let lx = 0, ly = 0;
  {
    let at = -ph, i = 0;
    while (at + 1.4 + 2 * random(seed, 300 + i) < t && i < 400) { at += 1.4 + 2 * random(seed, 300 + i); i++; }
    const pick = j => [(random(seed, 500 + j) * 2 - 1) * 0.7, (random(seed, 700 + j) * 2 - 1) * 0.35];
    const a = pick(i - 1), b = pick(i), e = smooth((t - at) / 0.12);
    lx = lerp(a[0], b[0], e); ly = lerp(a[1], b[1], e);
  }
  // blinks: about every 2.6–5 s, 0.14 s long
  let blink = 0;
  {
    let at = -ph * 0.7, i = 0;
    while (at < t - 0.2 && i < 400) {
      const next = at + 2.6 + 2.4 * random(seed, 900 + i);
      if (next > t + 0.2) break;
      at = next; i++;
    }
    const d = Math.abs(t - at);
    blink = d < 0.05 ? 1 : d < 0.08 ? 1 - (d - 0.05) / 0.03 : 0;
  }
  return {
    hy: 0.006 * breath * k, w: 0.16 * shift * k, lean: -0.035 * shift * k + 0.012 * wobble(`${seed}:l`, t / 2.9) * k,
    tilt: 0.05 * wobble(`${seed}:t`, t / 3.1 + 2) * k, lx: lx * k, ly: ly * k, blink: blink * k,
    aF: 0.04 * wobble(`${seed}:a`, t / 2.3) * k - 0.02 * breath * k, aB: -0.04 * wobble(`${seed}:b`, t / 2.5) * k + 0.02 * breath * k,
  };
}

/**
 * A walk along a straight line from `from` to `to` (page px) between `t0` and `t1`: where the
 * figure is, which way it faces, and the gait as pose offsets. Feet are planted where they land
 * (they never slide while the body moves), hips bob twice a stride, arms swing against the legs
 * and the walker leans into the walk. `stride` is a full cycle in figure units.
 */
export function walk(path, time, h, { stride = 0.72, face } = {}) {
  const { from, to, t0, t1 } = path;
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy);
  const u = clamp((time - t0) / Math.max(1e-6, t1 - t0));
  // ease in over the first step and out over the last (distance, not time, drives the feet)
  const D = len / h, acc = Math.min(0.5 * stride, D / 2);
  const e = u <= 0 || u >= 1 ? 0 : 1;
  const prog = easeWalk(u, D, acc);
  const d = prog * D;
  const x = from[0] + dx * prog, y = from[1] + dy * prog;
  const f = face ?? (Math.abs(dx) > 1e-3 ? Math.sign(dx) : 1);
  const engage = D < 1e-6 ? 0 : clamp(Math.min(d, D - d) / (0.35 * stride)) * e;
  const off = gait(d, stride, engage);
  return { x, y, face: f, d, engage, pose: off, moving: e > 0 };
}

function easeWalk(u, D, acc) {
  // constant speed with quadratic ease at both ends; `acc` figure units to reach full speed
  if (D < 1e-6) return 0;
  const a = acc / D, v = 1 / (1 - a);            // speed so that the whole is covered in time 1
  if (u < a) return (v / (2 * a)) * u * u;
  if (u > 1 - a) { const r = 1 - u; return 1 - (v / (2 * a)) * r * r; }
  return v * (u - a / 2);
}

/** Pose offsets of a walk at distance `d` (figure units), faded in and out by `e`. */
export function gait(d, S, e) {
  if (e <= 0) return {};
  const foot = o => {
    const c = d / S + o, n = Math.floor(c), ph = c - n;
    const X = (n - o) * S + 0.3 * S;
    if (ph < 0.62) return [X - d, 0];
    const s = (ph - 0.62) / 0.38;
    return [X + S * smooth(s) - d, 0.075 * Math.sin(Math.PI * s)];
  };
  const F = foot(0), B = foot(0.5), st = BODY.stance * 0.15;
  const c = TAU * d / S;
  return {
    fFx: (F[0] - st) * e, fFy: F[1] * e, fBx: (B[0] + st) * e, fBy: B[1] * e, hx: 0.04 * e,
    hy: 0.014 * (0.5 + 0.5 * Math.cos(2 * c)) * e, lean: 0.07 * e, tilt: 0.04 * Math.sin(2 * c - 1.2) * e,
    aF: -0.42 * Math.sin(c + 0.4) * e, bF: 0.18 * e, aB: 0.42 * Math.sin(c + 0.4) * e, bB: 0.18 * e, turn: e,
  };
}

/**
 * Feet moved one step at a time, for stairs, ledges and careful turns: `start` {F, B} are the
 * feet ([x, y], figure units from the origin) and `steps` [{foot: 'F' | 'B', t, dur, x, y}]
 * the moves in time order. A swinging foot lifts in an arc (higher when it climbs); the weight
 * goes over the standing foot before a foot lifts and onto the higher (or front) foot after it
 * lands, so the hips rise and fall with the feet. Returns pose offsets (feet, ground heights and
 * `w`, relative to REST).
 */
export function footsteps(start, steps, time, { lift = 0.07 } = {}) {
  const pos = { F: [...start.F], B: [...start.B] };
  const ground = { F: start.F[1], B: start.B[1] };
  const settled = () => 0.5 + 0.5 * clamp((pos.F[1] - pos.B[1]) / 0.08, -1, 1) * 0.9 + 0.25 * clamp((pos.F[0] - pos.B[0]) / 0.3, -1, 1) * (Math.abs(pos.F[1] - pos.B[1]) < 0.02 ? 1 : 0);
  let w = settled();
  let lean = 0;
  for (const s of steps) {
    if (time < s.t - 0.16) break;
    const other = s.foot === 'F' ? 'B' : 'F';
    // weight over the standing foot before the lift
    const wSwing = s.foot === 'F' ? 0 : 1;
    w = lerp(w, wSwing, smooth((time - (s.t - 0.16)) / 0.2));
    const k = clamp((time - s.t) / s.dur);
    const from = pos[s.foot], climb = s.y - from[1];
    if (climb > 0.04) lean += 0.16 * Math.sin(Math.PI * clamp((time - s.t) / (s.dur + 0.35)));
    if (k < 1) {
      const e = smooth(k);
      pos[s.foot] = [lerp(from[0], s.x, e), lerp(from[1], s.y, smooth(clamp(k * 1.5 - 0.25))) + (lift + Math.max(0, climb) * 0.55) * Math.sin(Math.PI * k)];
      ground[s.foot] = Math.min(from[1], s.y);
      break;
    }
    pos[s.foot] = [s.x, s.y];
    ground[s.foot] = s.y;
    // after landing: onto the new foot when it climbed, back to both when level
    const wLand = settled();
    w = lerp(w, wLand, smooth((time - s.t - s.dur) / 0.3));
    void other;
  }
  const st = BODY.stance;
  return {
    fFx: pos.F[0] - st, fFy: pos.F[1], fBx: pos.B[0] + st, fBy: pos.B[1], gF: ground.F, gB: ground.B,
    w: w - REST.w, lean,
  };
}

/** Two-bone IK in figure units: the middle joint of a limb from root `A` to end `T`. */
export function reach(A, T, L1, L2, pref) {
  let dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy);
  const most = (L1 + L2) * 0.999;
  if (d > most) { T = [A[0] + (dx / d) * most, A[1] + (dy / d) * most]; dx = T[0] - A[0]; dy = T[1] - A[1]; d = most; }
  d = Math.max(d, Math.abs(L1 - L2) + 1e-4);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const ux = dx / d, uy = dy / d;
  let nx = -uy, ny = ux;
  if (nx * pref[0] + ny * pref[1] < 0) { nx = -nx; ny = -ny; }
  return [[A[0] + ux * a + nx * hh, A[1] + uy * a + ny * hh], T];
}

const dirArm = a => [Math.sin(a), -Math.cos(a)];
const angleOf = (A, B) => Math.atan2(B[0] - A[0], -(B[1] - A[1]));
function quadAt(A, C, B, t) {
  const s = 1 - t;
  return [s * s * A[0] + 2 * s * t * C[0] + t * t * B[0], s * s * A[1] + 2 * s * t * C[1] + t * t * B[1]];
}

/**
 * Joints of figure `fig` ({x, y, h, face}: ground point and height in px) in pose `p`, in figure
 * units (`u`) and on the page (`px`). `toPage([x, y])` maps figure units to the page.
 */
export function joints(fig, p) {
  const { x: ox, y: oy, h } = fig, f = fig.face ?? 1;
  const toPage = v => [ox + f * v[0] * h, oy - v[1] * h];
  const turn = clamp(p.turn);
  const st = BODY.stance * (1 - 0.85 * turn);
  const FF = [st + p.fFx, p.fFy], FB = [-st + p.fBx, p.fBy];
  const Hp = [lerp(FB[0], FF[0], clamp(p.w, -0.3, 1.3)) + p.hx, lerp(FB[1], FF[1], clamp(p.w)) + BODY.hip - p.hy];
  const sd = [Math.sin(p.lean), Math.cos(p.lean)];
  const N = [Hp[0] + sd[0] * BODY.spine, Hp[1] + sd[1] * BODY.spine];
  const C = [(Hp[0] + N[0]) / 2 + sd[1] * p.bend, (Hp[1] + N[1]) / 2 - sd[0] * p.bend];
  const Sh = quadAt(Hp, C, N, BODY.shoulder);
  const ha = p.lean + p.tilt;
  const Hd = [N[0] + Math.sin(ha) * BODY.head, N[1] + Math.cos(ha) * BODY.head];
  // legs: knees forward in profile, outward when facing the camera
  const kneeB = turn < 0.5 ? [-1, 0.15] : [1, 0];
  const legF = reach(Hp, FF, BODY.thigh, BODY.shin, [1, 0]);
  const legB = reach(Hp, FB, BODY.thigh, BODY.shin, kneeB);
  // arms: angles, blended toward IK where the pose reaches for something
  const arm = (a, b, k, tx, ty, e, side) => {
    if (k > 0.001) {
      const pref = [side * e, -(1 - e) + 0.15 * e];
      const [E, Hn] = reach(Sh, [tx, ty], BODY.upper, BODY.fore, pref);
      const ai = angleOf(Sh, E), bi = wrap(angleOf(E, Hn) - ai);
      a = a + wrap(ai - a) * clamp(k); b = b + wrap(bi - b) * clamp(k);
    }
    const E = [Sh[0] + dirArm(a)[0] * BODY.upper, Sh[1] + dirArm(a)[1] * BODY.upper];
    const Hn = [E[0] + dirArm(a + b)[0] * BODY.fore, E[1] + dirArm(a + b)[1] * BODY.fore];
    return [E, Hn];
  };
  const armF = arm(p.aF, p.bF, p.kF, p.tFx, p.tFy, p.eF, 1);
  const armB = arm(p.aB, p.bB, p.kB, p.tBx, p.tBy, p.eB, turn < 0.5 ? -1 : 1);
  // toes: outward when facing the camera, forward in profile; pointing down when lifted
  const toe = (F, side, g) => {
    const lift = clamp((F[1] - g) / 0.05), dx = lerp(side * 0.8, 1, turn), a = -0.55 * lift;
    const L = Math.hypot(dx, 0.25 * (1 - turn)) || 1;
    return [F[0] + (dx / L) * BODY.toe * Math.cos(a), F[1] + BODY.toe * Math.sin(a) - (1 - turn) * 0.004];
  };
  const u = {
    Hp, N, C, Sh, Hd, kF: legF[0], fF: legF[1], kB: legB[0], fB: legB[1],
    tF: toe(legF[1], 1, p.gF), tB: toe(legB[1], turn < 0.5 ? -1 : 1, p.gB), eF: armF[0], hF: armF[1], eB: armB[0], hB: armB[1],
  };
  const px = {};
  for (const k in u) px[k] = toPage(u[k]);
  return { u, px, h, face: f, turn, pose: p, toPage };
}

/** Box around a figure's joints on the page (px), for actors and layout. */
export function bounds(J, pad = 0) {
  const r = BODY.head * J.h;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k in J.px) {
    const [x, y] = J.px[k], e = k === 'Hd' ? r : 0;
    x0 = Math.min(x0, x - e); y0 = Math.min(y0, y - e); x1 = Math.max(x1, x + e); y1 = Math.max(y1, y + e);
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
}

/** A limb A–B–C as points, the bend at B rounded off over `soft` px. */
function limb(A, B, C, soft) {
  const lab = Math.hypot(B[0] - A[0], B[1] - A[1]), lbc = Math.hypot(C[0] - B[0], C[1] - B[1]);
  const d = Math.min(soft, 0.45 * lab, 0.45 * lbc);
  if (d < 0.5) return [A, B, C];
  const P1 = [B[0] + ((A[0] - B[0]) / lab) * d, B[1] + ((A[1] - B[1]) / lab) * d];
  const P2 = [B[0] + ((C[0] - B[0]) / lbc) * d, B[1] + ((C[1] - B[1]) / lbc) * d];
  const pts = [A, P1];
  for (let i = 1; i < 6; i++) pts.push(quadAt(P1, B, P2, i / 6));
  pts.push(P2, C);
  return pts;
}

function lengthOf(P) {
  let L = 0;
  for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return L;
}

/** Strokes the first fraction `k` of polyline `P` (by length). */
export function strokePart(g, P, k) {
  if (k <= 0 || P.length < 2) return;
  g.beginPath();
  g.moveTo(P[0][0], P[0][1]);
  if (k >= 1) { for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.stroke(); return; }
  let left = lengthOf(P) * k;
  for (let i = 1; i < P.length; i++) {
    const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (s >= left) {
      const t = s > 0 ? left / s : 0;
      g.lineTo(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t);
      break;
    }
    g.lineTo(P[i][0], P[i][1]);
    left -= s;
  }
  g.stroke();
}

/** Line width for a figure `h` px tall on a page whose unit is `u` (1 vmin): thinner when small. */
export function lineFor(h, u) {
  return clamp(0.6 * u * Math.sqrt(h / (24 * u)), 0.24 * u, 0.78 * u);
}

/**
 * Draws a figure. `look`: {ink, paper, lw, reveal (0–1, the pen drawing it on: head, spine,
 * legs, arms, eyes), eyes (true/false/'auto'), head: 'ring' | 'solid', shadow (colour or null),
 * halo (px of paper drawn around the lines first, so what is behind breaks around them)}.
 */
export function figure(g, J, look) {
  const { ink, paper, lw } = look, reveal = look.reveal ?? 1;
  if (reveal <= 0) return;
  const P = J.px, h = J.h, r = BODY.head * h, f = J.face;
  const part = (a, b) => clamp((reveal - a) / (b - a));
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = lw;
  if (look.shadow) {
    const ground = Math.min(J.pose.gF, J.pose.gB);
    const gx = (P.fF[0] + P.fB[0]) / 2, gy = J.toPage([0, ground])[1] + lw * 0.2;
    const lift = Math.max(0, Math.min(J.u.fF[1] - J.pose.gF, J.u.fB[1] - J.pose.gB));
    const sw = (Math.abs(P.tF[0] - P.tB[0]) / 2 + 0.06 * h) * (1 - clamp(lift * 3) * 0.4);
    g.save(); g.globalAlpha *= part(0.35, 0.7) * (1 - clamp(lift * 4) * 0.5); g.fillStyle = look.shadow; g.globalCompositeOperation = 'multiply';
    g.beginPath(); g.ellipse(gx, gy, sw, Math.max(lw * 0.55, 0.018 * h), 0, 0, TAU); g.fill();
    // A light pool can span a stride, but contact follows each planted toe.
    for (const side of ['B', 'F']) {
      const heel = P['f' + side], toe = P['t' + side];
      const y = J.toPage([0, J.pose['g' + side]])[1];
      const pressure = 1 - clamp((y - Math.max(heel[1], toe[1])) / (.035 * h));
      if (!pressure) continue;
      g.beginPath(); g.ellipse((heel[0] + toe[0]) / 2, y + lw * .25,
        Math.abs(heel[0] - toe[0]) * .5 + lw, lw * .56 * pressure, 0, 0, TAU); g.fill();
    }
    g.restore();
  }
  const soft = (look.soft ?? 0.034) * h;
  const legs = [[...limb(P.Hp, P.kB, P.fB, soft), P.tB], [...limb(P.Hp, P.kF, P.fF, soft), P.tF]];
  const arms = [limb(P.Sh, P.eB, P.hB, soft), limb(P.Sh, P.eF, P.hF, soft)];
  const spine = [];
  for (let i = 0; i <= 8; i++) spine.push(quadAt(P.N, P.C, P.Hp, i / 8));
  // the spine, legs and arms (arms over the body, both from one shoulder point); with a halo
  // everything is first drawn wider in paper, so lines behind the figure break around it
  const hk = part(0.8, 0.9), hk0 = part(0, 0.3);
  const a0 = Math.atan2(P.N[1] - P.Hd[1], P.N[0] - P.Hd[0]);
  // the halo leaves out the feet, so the ground a figure stands on stays whole
  const shin = L => { const f = L[L.length - 2], k = L[L.length - 3], d = Math.hypot(f[0] - k[0], f[1] - k[1]) || 1, c = Math.min(1, (lw * 2.2) / d); return [...L.slice(0, -2), [f[0] + (k[0] - f[0]) * c, f[1] + (k[1] - f[1]) * c]]; };
  const bones = (col, width) => {
    const halo = width > lw;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = width;
    strokePart(g, spine, part(0.22, 0.42));
    for (const L of legs) strokePart(g, halo ? shin(L) : L, part(0.38, 0.68));
    for (const A of arms) strokePart(g, A, part(0.56, 0.86));
    if (hk > 0) for (const A of arms) { const e = A[A.length - 1]; g.beginPath(); g.arc(e[0], e[1], (lw * 0.74 + (width - lw) / 2) * hk, 0, TAU); g.fill(); }
    if (hk0 > 0 && halo) { g.beginPath(); g.arc(P.Hd[0], P.Hd[1], r, a0, a0 + f * TAU * hk0, f < 0); g.stroke(); }
  };
  if (look.halo && paper) bones(paper, lw + 2 * look.halo);
  bones(ink, lw);
  // the head: a ring begun at the neck, filled with paper so it sits over what is behind it
  if (hk0 > 0) {
    if (hk0 >= 1 || look.head === 'solid') {
      g.beginPath(); g.arc(P.Hd[0], P.Hd[1], r, 0, TAU);
      g.fillStyle = look.head === 'solid' ? ink : paper; g.save(); if (look.head === 'solid') g.globalAlpha *= hk0; g.fill(); g.restore();
    }
    g.beginPath(); g.arc(P.Hd[0], P.Hd[1], r, a0, a0 + f * TAU * hk0, f < 0); g.stroke();
  }
  // eyes: where the figure looks; closed for a blink; left out on small figures
  const ek = part(0.9, 1);
  const eyes = look.eyes === 'auto' || look.eyes === undefined ? r > 0.9 * lw + 7 : !!look.eyes;
  if (ek > 0 && eyes && look.head !== 'solid') {
    const p = J.pose, ang = p.lean + p.tilt;
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const rot = (x, y) => [P.Hd[0] + f * (x * cs + y * sn) * r, P.Hd[1] - (-x * sn + y * cs) * r];
    const cx = 0.42 * J.turn + 0.26 * clamp(p.lx, -1, 1), cy = 0.04 - 0.22 * clamp(p.ly, -1, 1);
    const sp = 0.21 * (1 - 0.55 * J.turn);
    const er = Math.max(lw * 0.5, r * 0.085) * ek;
    const blink = clamp(p.blink);
    const one = J.turn > 0.72;
    const list = one ? [cx + 0.12] : [cx - sp, cx + sp];
    g.lineWidth = Math.max(1.2, lw * 0.55); g.fillStyle = ink; g.strokeStyle = ink;
    for (const ex of list) {
      const [X, Y] = rot(ex, cy);
      g.beginPath(); g.ellipse(X, Y, er * (1 + .35 * blink), er * (1 - .68 * blink), f * ang, 0, TAU); g.fill();
    }
  }
  g.restore();
}
