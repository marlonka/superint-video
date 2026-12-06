/**
 * What stands in the fields, as silhouettes: people in profile with their poses and strides,
 * and the things round them (trees, grass, skylines, cranes, floodlights, lamps, birds). Every
 * function returns a Path2D in px, all of one winding, to be filled in one colour: black for
 * what is near, a shade of the field for what is far or for an echo.
 *
 * A person is 100 units tall standing, faces +x (`flip: -1` turns them round) and is placed
 * by the ground point under the hips. A pose is a set of angles in degrees:
 *   lean (torso from upright, + forward), neck, head, sh/el (upper arm from straight down and
 *   elbow bend, [near, far]), hip/kn/an (thigh from straight down, knee bend, foot pitch),
 *   air (units off the ground), tail (sway of a ponytail), hand ('fist' or 'open').
 */
import { lerp, clamp, TAU, hash, noise1, lcg } from './rhythm.js';

const R = Math.PI / 180;
const down = a => [Math.sin(a), Math.cos(a)];
const upv = a => [Math.sin(a), -Math.cos(a)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = v => Math.hypot(v[0], v[1]);
const norm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l]; };
const front = d => [d[1], -d[0]]; // the front (anterior) side of a limb pointing along d

/** Segment lengths of a person 100 units tall. */
export const BODY = { thigh: 25, shin: 24.6, torso: 28, neck: 4.6, upper: 18, fore: 15 };

// ---------------------------------------------------------------- shapes

const area = pts => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; return s / 2; };
/** Closed Catmull-Rom spline through `pts`, `n` points per span. */
export function smooth(pts, n = 4) {
  const out = [], m = pts.length;
  for (let i = 0; i < m; i++) {
    const p0 = pts[(i - 1 + m) % m], p1 = pts[i], p2 = pts[(i + 1) % m], p3 = pts[(i + 2) % m];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  return out;
}
/** An open Catmull-Rom spline through `pts`. */
export function curve(pts, n = 6) {
  const out = [], m = pts.length;
  for (let i = 0; i < m - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(m - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[m - 1]);
  return out;
}
export const circle = (x, y, r, n = 20) => [...Array(n)].map((_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
export const ellipse = (x, y, rx, ry, rot = 0, n = 22) => [...Array(n)].map((_, i) => {
  const a = (i / n) * TAU, c = Math.cos(rot), s = Math.sin(rot), px = Math.cos(a) * rx, py = Math.sin(a) * ry;
  return [x + px * c - py * s, y + px * s + py * c];
});
/** A band of width w along an open polyline, tapering from w0 to w1. */
export function ribbon(pts, w0, w1 = w0) {
  const l = [], r = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = norm(sub(b, a)), nn = [-d[1], d[0]];
    const w = lerp(w0, w1, i / Math.max(1, n - 1)) / 2;
    l.push(add(pts[i], nn, w));
    r.push(add(pts[i], nn, -w));
  }
  return [...l, ...r.reverse()];
}

/** Collects polygons in units and turns them into one Path2D in px (same winding for all). */
export function shapes(transform) {
  const polys = [];
  const S = {
    add(pts) { if (pts && pts.length > 2) polys.push(pts); return S; },
    path() {
      const p = new Path2D();
      for (let pts of polys) {
        pts = pts.map(transform);
        if (area(pts) < 0) pts = pts.slice().reverse();
        p.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
        p.closePath();
      }
      return p;
    },
  };
  return S;
}
const view = (x, y, k, flip = 1) => ([a, b]) => [x + a * k * flip, y + b * k];

// ---------------------------------------------------------------- a person

/** The widths of a limb along its length: [t, front, back]. */
const PROFILE = {
  thigh: [[0, 5.7, 6.3], [0.15, 5.9, 6.0], [0.45, 5.0, 4.7], [0.8, 3.8, 3.4], [1, 3.2, 3.0]],
  shin: [[0, 3.1, 3.0], [0.12, 2.9, 3.9], [0.28, 2.6, 4.3], [0.46, 2.3, 3.5], [0.7, 1.9, 2.2], [0.9, 1.7, 1.75], [1, 1.9, 1.9]],
  upper: [[0, 3.6, 3.8], [0.25, 3.3, 3.2], [0.6, 2.7, 2.6], [1, 2.15, 2.25]],
  fore: [[0, 2.15, 2.3], [0.22, 2.5, 2.5], [0.65, 1.85, 1.8], [1, 1.4, 1.4]],
  neck: [[0, 3.5, 3.9], [0.5, 2.95, 3.05], [1, 2.8, 2.9]],
  torso: [[-0.26, 3.0, 4.0], [-0.12, 4.5, 6.1], [0.02, 5.0, 6.6], [0.16, 5.2, 5.7], [0.34, 4.7, 4.2], [0.5, 5.2, 4.6], [0.66, 6.7, 5.5], [0.78, 7.1, 6.0], [0.9, 6.4, 6.1], [1, 4.9, 5.5], [1.07, 3.4, 4.3]],
};
function widths(prof, t) {
  for (let i = 1; i < prof.length; i++) {
    if (t <= prof[i][0] || i === prof.length - 1) {
      const a = prof[i - 1], b = prof[i], s = clamp((t - a[0]) / (b[0] - a[0] || 1));
      const e = s * s * (3 - 2 * s);
      return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
    }
  }
  return [prof[0][1], prof[0][2]];
}
/** A limb from a to b with its profile, drawn from `t0` to `t1` (past the joints, under the caps). */
function limb(a, b, prof, { t0 = prof[0][0], t1 = prof[prof.length - 1][0], n = 30 } = {}) {
  const d = norm(sub(b, a)), L = len(sub(b, a)), nf = front(d);
  const fr = [], bk = [];
  for (let i = 0; i <= n; i++) {
    const t = lerp(t0, t1, i / n), [f, w] = widths(prof, clamp(t, prof[0][0], prof[prof.length - 1][0])), c = add(a, d, t * L);
    fr.push(add(c, nf, f));
    bk.push(add(c, nf, -w));
  }
  return [...fr, ...bk.reverse()];
}

/** The head in profile, facing +x, centred near the ear; the neck meets it under the ear. */
const HEAD = [
  [-0.6, -7.1], [1.4, -7.0], [3.2, -6.3], [4.5, -5.0], [5.2, -3.5], [5.5, -2.0], [5.55, -1.4], [5.25, -0.7],
  [5.6, 0.1], [6.15, 1.0], [6.65, 1.75], [6.6, 2.15], [6.1, 2.35], [5.7, 2.55], [5.85, 2.95], [6.0, 3.35],
  [5.7, 3.7], [5.85, 4.05], [5.7, 4.45], [5.25, 4.85], [5.45, 5.4], [5.3, 5.95], [4.7, 6.45], [3.4, 6.6],
  [2.0, 6.2], [0.6, 5.3], [-1.0, 4.6], [-3.0, 3.8], [-4.6, 2.2], [-5.4, 0.0], [-5.4, -2.5], [-4.6, -4.8], [-3.0, -6.4],
];
const HEAD_SMOOTH = smooth(HEAD, 5);

/** The joints of a pose, with the hips at the origin. */
export function joints(p) {
  const lean = (p.lean ?? 0) * R;
  const hip = [0, 0];
  const shoulder = add(hip, upv(lean), BODY.torso);
  const neckDir = upv(lean + (p.neck ?? 10) * R);
  const neckTop = add(shoulder, neckDir, BODY.neck);
  const legs = [0, 1].map(i => {
    const ta = (p.hip?.[i] ?? 0) * R, knee = add(hip, down(ta), BODY.thigh);
    const sa = ta - (p.kn?.[i] ?? 0) * R, ankle = add(knee, down(sa), BODY.shin);
    const fa = sa + Math.PI / 2 + (p.an?.[i] ?? 0) * R;
    return { ta, sa, fa, knee, ankle };
  });
  const arms = [0, 1].map(i => {
    const ua = (p.sh?.[i] ?? 0) * R, elbow = add(shoulder, down(ua), BODY.upper);
    const fa = ua + (p.el?.[i] ?? 0) * R, wrist = add(elbow, down(fa), BODY.fore);
    return { ua, fa, elbow, wrist };
  });
  return { lean, hip, shoulder, neckDir, neckTop, legs, arms, head: (p.head ?? 0) * R };
}

/** The shoe, in foot units: x along the foot from the ankle, y toward the sole. */
const SHOE = smooth([[-1.5, -1.4], [1.0, -1.1], [3.4, 0.6], [6.4, 1.9], [9.0, 2.6], [10.6, 3.2], [11.0, 3.9], [10.6, 4.5], [8.8, 4.75], [4.0, 4.8], [-1.4, 4.8], [-2.8, 4.5], [-3.2, 3.4], [-2.9, 1.2]], 3);
function shoe(leg) {
  const fx = down(leg.fa), fy = [-fx[1], fx[0]];
  return SHOE.map(([x, y]) => [leg.ankle[0] + fx[0] * x + fy[0] * y, leg.ankle[1] + fx[1] * x + fy[1] * y]);
}
const FIST = smooth([[0, -1.9], [2.4, -2.4], [4.6, -2.0], [5.6, -0.6], [5.4, 1.2], [4.0, 2.3], [1.6, 2.3], [0, 1.6]], 4);
const OPEN = smooth([[0, -1.5], [2.6, -1.8], [5.6, -1.6], [7.8, -0.9], [8.4, 0], [7.9, 0.8], [5.6, 1.4], [3.6, 1.7], [4.4, 3.0], [3.9, 3.4], [1.6, 2.2], [0, 1.5]], 4);
function hand(arm, kind) {
  const d = down(arm.fa), nf = front(d);
  const at = ([x, y]) => [arm.wrist[0] + d[0] * x + nf[0] * y, arm.wrist[1] + d[1] * x + nf[1] * y];
  return [(kind === 'open' ? OPEN : FIST).map(([x, y]) => at([x - 0.4, y]))];
}

/** The lowest point of a set of polygons (largest y). */
const lowest = list => Math.max(...list.flat().map(q => q[1]));

/**
 * A person in `pose` as a silhouette. `x`, `y`: the ground point under the hips (the hips stand
 * over it at the height the legs give; `air` lifts them); `h`: px for 100 units; `flip`: −1
 * faces left; `hair`: 'tail', 'short' or 'bun'; `ground: 'hands'` also rests the hands on the
 * ground (a crouch). Returns { path, at, box }: `at(name)` gives a point in px ('head', 'top',
 * 'hip', 'chest', 'hand', 'foot').
 */
export function person(pose, { x = 0, y = 0, h = 100, flip = 1, hair = 'tail', ground = 'feet' } = {}) {
  const J = joints(pose);
  const parts = [];
  const shoes = J.legs.map(shoe);
  const ax = norm(sub(J.shoulder, J.hip)), nfT = [ax[1], -ax[0]].map(v => -v);
  // legs
  J.legs.forEach((g, i) => {
    parts.push(limb(J.hip, g.knee, PROFILE.thigh, { t0: -0.08, t1: 1.02 }));
    parts.push(limb(g.knee, g.ankle, PROFILE.shin, { t0: -0.06, t1: 1.05 }));
    parts.push(circle(g.knee[0], g.knee[1], 3.1, 32));
    parts.push(shoes[i]);
  });
  // the pelvis, the torso, the shoulders, the neck
  parts.push(circle(...add(J.hip, ax, -0.8), 5.5, 40));
  const tf = [], tb = [];
  for (let i = 0; i <= 40; i++) {
    const s = lerp(-0.26, 1.07, i / 40), [f, b] = widths(PROFILE.torso, s), c = add(J.hip, ax, s * BODY.torso);
    tf.push(add(c, nfT, f));
    tb.push(add(c, nfT, -b));
  }
  parts.push(smooth([...tf, ...tb.reverse()].filter((_, i) => i % 2 === 0), 2));
  parts.push(limb(add(J.shoulder, nfT, 0.3), J.neckTop, PROFILE.neck, { t0: -0.2, t1: 2.0 }));
  // the head, turned with the neck
  const ha = J.lean * 0.25 + J.head;
  const hc = add(J.neckTop, J.neckDir, 1.2);
  const headAt = ([a, b]) => { const c = Math.cos(ha), s = Math.sin(ha), yy = b - 4.6; return [hc[0] + (a * c - yy * s), hc[1] + (a * s + yy * c)]; };
  parts.push(HEAD_SMOOTH.map(headAt));
  if (hair === 'tail' || hair === 'bun') {
    parts.push(ellipse(...headAt([-1.4, -3.6]), 5.0, 4.0, ha - 0.3, 36));
    parts.push(circle(...headAt([-5.2, -2.6]), 1.5, 20));
    if (hair === 'tail') {
      const sway = (pose.tail ?? 0) * R, base = headAt([-5.6, -2.4]);
      const a0 = ha + Math.PI * 0.66 + sway * 0.45;
      const pts = [base];
      [[3.6, 0], [3.8, -0.3], [3.6, -0.52], [2.8, -0.7]].forEach(([l, bend], i) => {
        const a = a0 + sway * (0.35 + 0.35 * i) + bend;
        pts.push(add(pts[pts.length - 1], [Math.cos(a), Math.sin(a)], l));
      });
      const c = curve(pts, 6), m = c.length;
      const l = [], r = [];
      c.forEach((q, i) => {
        const a = c[Math.max(0, i - 1)], b = c[Math.min(m - 1, i + 1)], d = norm(sub(b, a)), nn = [-d[1], d[0]];
        const t = i / (m - 1), w = 2.1 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.9)) * (1 - 0.8 * t) + 0.15;
        l.push(add(q, nn, w));
        r.push(add(q, nn, -w));
      });
      parts.push([...l, ...r.reverse()]);
    } else parts.push(circle(...headAt([-5.8, -3.3]), 2.6, 24));
  } else {
    parts.push(ellipse(...headAt([-1.0, -3.3]), 5.4, 4.35, ha - 0.22, 36));
  }
  // arms, with their hands
  J.arms.forEach(a => {
    parts.push(limb(J.shoulder, a.elbow, PROFILE.upper, { t0: -0.01, t1: 1.03 }));
    parts.push(limb(a.elbow, a.wrist, PROFILE.fore, { t0: -0.06, t1: 1.04 }));
    parts.push(circle(a.elbow[0], a.elbow[1], 2.15, 24));
    parts.push(circle(...add(J.shoulder, nfT, 0.2), 4.05, 36));
    parts.push(...hand(a, pose.hand));
  });
  // stand it on the ground
  let base = lowest(shoes);
  if (ground === 'hands') base = Math.max(base, lowest(J.arms.map(a => hand(a, pose.hand)[0])));
  const lift = base + (pose.air ?? 0);
  const k = h / 100;
  const T = view(x, y - lift * k, k, flip);
  const S = shapes(T);
  parts.forEach(S.add);
  const pts = {
    head: T(headAt([0.5, 0])), top: T(headAt([-0.6, -7.1])), hip: T(J.hip), chest: T(add(J.hip, ax, 0.72 * BODY.torso)),
    hand: J.arms.map(a => T(a.wrist)), foot: J.legs.map(g => T(g.ankle)),
  };
  return { path: S.path(), at: name => pts[name], box: boxOf(parts.flat().map(T)) };
}
/**
 * A bust in profile, head and shoulders, facing +x: a portrait cut like a cameo. Every point
 * carries a weight for the nod (1 on the head, 0 on the shoulders), so the head turns on the
 * neck without a seam. In units: the crown at y 0, the chin at 24, the cut at 48 (below the
 * frame, usually).
 */
const BUST = [
  // crown, forehead, brow, nose, lips, chin (weight 1)
  [0, 0, 1], [4, 0.5, 1], [7.5, 2.3, 1], [9.6, 5.0, 1], [10.5, 8.0, 1], [10.7, 10.3, 1], [10.1, 11.4, 1],
  [10.5, 12.5, 1], [11.6, 14.2, 1], [12.7, 15.7, 1], [12.5, 16.4, 1], [11.3, 16.9, 1], [11.05, 17.6, 1],
  [11.55, 18.45, 1], [10.85, 19.1, 1], [11.25, 19.85, 1], [10.35, 20.9, 1], [10.75, 22.3, 1], [10.1, 23.6, 1],
  [8.2, 24.3, 1], [5.6, 24.4, 0.9],
  // throat, collarbone, chest (fading to 0)
  [4.9, 26.2, 0.6], [4.8, 29.0, 0.3], [5.4, 31.2, 0.1], [7.2, 33.0, 0], [9.8, 35.2, 0], [11.8, 38.8, 0],
  [12.6, 43.0, 0], [12.8, 52, 0], [-14.2, 52, 0],
  // the back: arm, shoulder, trapezius, nape (back to 1), the back of the head
  [-14.6, 43.0, 0], [-14.3, 37.0, 0], [-12.2, 33.4, 0], [-8.4, 31.3, 0], [-5.4, 29.4, 0.2], [-4.9, 26.2, 0.6],
  [-5.6, 23.6, 1], [-8.2, 21.0, 1], [-10.1, 17.0, 1], [-10.9, 12.0, 1], [-10.3, 7.0, 1], [-8.3, 3.2, 1], [-4.6, 0.8, 1],
];
const BUST_PIVOT = [-1.2, 19.6];
const NOT_SMOOTH = new Set([28, 29]); // the corners of the cut
let bustCache = null;
function bustOutline() {
  if (bustCache) return bustCache;
  // a smooth outline, keeping the weights; the two corners of the cut stay sharp
  const out = [];
  const m = BUST.length;
  for (let i = 0; i < m; i++) {
    const p0 = BUST[(i - 1 + m) % m], p1 = BUST[i], p2 = BUST[(i + 1) % m], p3 = BUST[(i + 2) % m];
    const n = NOT_SMOOTH.has(i) || NOT_SMOOTH.has((i + 1) % m) ? 1 : 5;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(j => (n === 1 ? p1[j] : 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))));
    }
  }
  bustCache = out;
  return out;
}

/**
 * A bust at (x, y): `y` is the crown, `size` px from the crown to the chin; `flip: -1` faces
 * left. `nod` in degrees (+ the chin goes down), `hair` 'tail', 'short' or 'bun', `sway` the
 * ponytail's swing in degrees. Returns { path, at, box }; `at('face')`, `at('chin')`,
 * `at('crown')`, `at('nape')` in px.
 */
export function bust({ x = 0, y = 0, size = 100, flip = 1, nod = 0, hair = 'tail', sway = 0 } = {}) {
  const k = size / 24.4, a = (nod * Math.PI) / 180;
  const turn = ([px, py], w = 1) => {
    const c = Math.cos(a * w), s = Math.sin(a * w), dx = px - BUST_PIVOT[0], dy = py - BUST_PIVOT[1];
    return [BUST_PIVOT[0] + dx * c - dy * s, BUST_PIVOT[1] + dx * s + dy * c];
  };
  const T = ([px, py]) => [x + px * k * flip, y + py * k];
  const S = shapes(T);
  S.add(bustOutline().map(([px, py, w]) => turn([px, py], w)));
  if (hair === 'short') {
    // cropped hair with a little lift over the forehead
    S.add(smooth([[9.3, 4.4], [8.6, 1.6], [6.0, -0.6], [1.5, -1.5], [-3.6, -1.2], [-7.8, 1.0], [-10.6, 5.0], [-11.4, 9.6], [-11.2, 13.2], [-9.4, 12.0], [-5.0, 6.0], [1.0, 3.0], [7.6, 4.4]], 4).map(q => turn(q)));
  } else {
    // hair drawn back over the crown, flush with the forehead
    S.add(smooth([[9.3, 4.6], [7.6, 1.7], [4.0, -0.3], [0, -0.9], [-4.8, -0.2], [-8.8, 2.6], [-10.9, 6.8], [-11.3, 11.0], [-9.6, 11.0], [-6.0, 6.0], [0, 3.0], [6.0, 3.6]], 4).map(q => turn(q)));
    if (hair === 'bun') S.add(circle(-10.6, 4.2, 3.6, 28).map(q => turn(q)));
    else {
      // the ponytail: tied at the back of the crown, swinging with `sway`
      const base = [-10.4, 4.8], sw = (sway * Math.PI) / 180;
      const pts = [base];
      [[3.0, 0.0], [4.2, -0.34], [4.6, -0.6], [4.2, -0.76]].forEach(([l, bend], i) => {
        const ang = Math.PI * 0.72 + sw * (0.3 + 0.3 * i) + bend - a * 0.8;
        pts.push(add(pts[pts.length - 1], [Math.cos(ang), Math.sin(ang)], l));
      });
      const c = curve(pts.map(q => turn(q)), 6), mm = c.length, l = [], r = [];
      c.forEach((q, i) => {
        const p0 = c[Math.max(0, i - 1)], p1 = c[Math.min(mm - 1, i + 1)], d = norm(sub(p1, p0)), nn = [-d[1], d[0]];
        const t = i / (mm - 1), w = t < 0.15 ? lerp(2.3, 3.5, t / 0.15) : 3.5 * (1 - ((t - 0.15) / 0.85) * 0.86);
        l.push(add(q, nn, w));
        r.push(add(q, nn, -w));
      });
      S.add([...l, ...r.reverse()]);
      S.add(circle(...turn([-10.3, 4.7]), 2.0, 20));
    }
  }
  const pts = { face: T(turn([10.7, 12])), chin: T(turn([10.1, 23.6])), crown: T(turn([0, 0])), nape: T(turn([-4.9, 26])) };
  const all = bustOutline().map(([px, py, w]) => T(turn([px, py], w)));
  return { path: S.path(), at: n => pts[n], box: boxOf(all) };
}
const boxOf = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];

// ---------------------------------------------------------------- poses and strides

const KEYS = ['lean', 'neck', 'head', 'air', 'tail'];
/** Blends two poses (t from a to b). */
export function blend(a, b, t) {
  const o = { hand: t < 0.5 ? a.hand : b.hand };
  for (const k of KEYS) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, t);
  for (const k of ['sh', 'el', 'hip', 'kn', 'an']) o[k] = [0, 1].map(i => lerp(a[k]?.[i] ?? 0, b[k]?.[i] ?? 0, t));
  return o;
}

/** Poses to hold. */
export const POSE = {
  stand: { lean: 1, neck: 8, sh: [-5, 7], el: [14, 18], hip: [3, -4], kn: [4, 3], an: [0, 0] },
  ready: { lean: 8, neck: 6, sh: [-28, 30], el: [80, 70], hip: [14, -12], kn: [22, 12], an: [0, -6], hand: 'fist' },
  arms: { lean: -3, neck: -6, head: -0.12 / R, sh: [168, 154], el: [6, 14], hip: [4, -6], kn: [4, 6], an: [0, 0], hand: 'open' },
  marks: { lean: 76, neck: -38, head: 8, sh: [6, 2], el: [0, 2], hip: [100, 26], kn: [104, 128], an: [16, -8] },
  set: { lean: 104, neck: -56, head: 4, sh: [-2, -6], el: [0, 4], hip: [104, 34], kn: [92, 108], an: [8, -6] },
  drive: { lean: 44, neck: -14, head: 4, sh: [70, -48], el: [60, 96], hip: [80, -36], kn: [104, 12], an: [10, -34], air: 1.2, hand: 'fist' },
  leap: { lean: 18, neck: -4, sh: [76, -60], el: [30, 28], hip: [86, -58], kn: [6, 34], an: [-12, -36], air: 13, hand: 'open', tail: 40 },
  crouch: { lean: 34, neck: -10, sh: [-34, -46], el: [44, 40], hip: [62, 52], kn: [92, 86], an: [-6, -10], hand: 'fist' },
  tuck: { lean: 10, neck: -2, sh: [150, 130], el: [24, 30], hip: [70, 56], kn: [104, 96], an: [-14, -18], air: 18, hand: 'open', tail: 60 },
  land: { lean: 22, neck: -6, sh: [36, 20], el: [30, 40], hip: [58, 30], kn: [70, 54], an: [6, -4], hand: 'open', tail: -20 },
  hands: { lean: 34, neck: -18, sh: [12, 4], el: [10, 14], hip: [40, 30], kn: [44, 40], an: [0, -4] },
};

/** Periodic Catmull-Rom through a table of keys [[phase, v], ...] (phases 0–1, wrapping). */
function loop(keys, f) {
  const n = keys.length;
  f = ((f % 1) + 1) % 1;
  let i = 0;
  while (i < n - 1 && f >= keys[i + 1][0]) i++;
  const k0 = keys[(i - 1 + n) % n], k1 = keys[i], k2 = keys[(i + 1) % n], k3 = keys[(i + 2) % n];
  const span = ((k2[0] - k1[0] + 1) % 1) || 1, t = (((f - k1[0]) + 1) % 1) / span;
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * k1[1] + (-k0[1] + k2[1]) * t + (2 * k0[1] - 5 * k1[1] + 4 * k2[1] - k3[1]) * t2 + (-k0[1] + 3 * k1[1] - 3 * k2[1] + k3[1]) * t3);
}
const zip = (ph, vs) => ph.map((p, i) => [p, vs[i]]);
const STRIDE = {
  sprint: {
    ph: [0, 0.08, 0.18, 0.3, 0.4, 0.52, 0.64, 0.76, 0.88],
    hip: [30, 18, 1, -19, -12, 12, 44, 63, 48],
    kn: [22, 36, 30, 14, 62, 114, 118, 76, 30],
    an: [6, -2, -14, -40, -22, 6, 14, 14, 10],
    lean: 13, arm: [4, 64], el: [90, 16],
  },
  jog: {
    ph: [0, 0.1, 0.22, 0.36, 0.46, 0.58, 0.7, 0.82, 0.92],
    hip: [21, 10, -4, -17, -10, 7, 27, 35, 27],
    kn: [18, 32, 26, 12, 46, 90, 84, 44, 22],
    an: [6, -2, -10, -30, -14, 4, 10, 10, 8],
    lean: 6, arm: [4, 42], el: [86, 10],
  },
  walk: {
    ph: [0, 0.12, 0.3, 0.5, 0.62, 0.75, 0.88],
    hip: [20, 14, 0, -16, -8, 14, 24],
    kn: [4, 14, 6, 10, 46, 46, 12],
    an: [12, 0, -2, -18, -24, 6, 14],
    lean: 2, arm: [4, 20], el: [22, 8],
  },
};
function strideOf(kind, f) {
  const S = STRIDE[kind];
  const leg = g => ({ hip: loop(zip(S.ph, S.hip), g), kn: loop(zip(S.ph, S.kn), g), an: loop(zip(S.ph, S.an), g) });
  const n = leg(f), fr = leg(f + 0.5);
  const arm = g => S.arm[0] - S.arm[1] * Math.cos(TAU * g), el = g => S.el[0] - S.el[1] * Math.cos(TAU * g);
  return {
    lean: S.lean + 1.5 * Math.sin(TAU * 2 * f), neck: 6, head: 3,
    sh: [arm(f), arm(f + 0.5)], el: [el(f), el(f + 0.5)],
    hip: [n.hip, fr.hip], kn: [n.kn, fr.kn], an: [n.an, fr.an],
    air: kind === 'walk' ? 0 : 2.6 * Math.max(0, Math.sin(TAU * 2 * (f - 0.33))) ** 2,
    tail: 30 * Math.sin(TAU * 2 * f + 1.1), hand: kind === 'walk' ? 'open' : 'fist',
  };
}
/**
 * A stride at phase `f` (cycles; one cycle is two steps, the near foot lands at 0): kind
 * 'sprint', 'jog' or 'walk', or a mix with `mix` [kindA, kindB, t].
 */
export function stride(f, kind = 'jog') {
  if (Array.isArray(kind)) return blend(strideOf(kind[0], f), strideOf(kind[1], f), kind[2]);
  return strideOf(kind, f);
}
const speedCache = new Map();
/** How far the ground passes under a stride per cycle, in units (so the feet do not slide). */
export function strideLength(kind = 'jog') {
  const key = JSON.stringify(kind);
  if (speedCache.has(key)) return speedCache.get(key);
  const foot = f => { const J = joints(stride(f, kind)); return shoe(J.legs[0]).reduce((m, p) => (p[1] > m[1] ? p : m))[0]; };
  const a = 0.03, b = kind === 'walk' ? 0.45 : 0.24;
  const v = ((foot(a) - foot(b)) / (b - a)) * 0.98;
  speedCache.set(key, v);
  return v;
}

const LEAP = [
  [0, { lean: 13, neck: 6, head: 3, sh: [-16, 24], el: [85, 95], hip: [-2, 54], kn: [27, 98], an: [-18, 14], tail: 0, hand: 'fist' }],
  [0.2, { lean: 18, neck: 2, head: 0, sh: [72, -42], el: [48, 70], hip: [-36, 80], kn: [12, 64], an: [-40, 0], tail: 24, hand: 'open' }],
  [0.5, { lean: 12, neck: -4, head: -4, sh: [122, 42], el: [16, 30], hip: [-62, 92], kn: [28, 6], an: [-36, -12], tail: 46, hand: 'open' }],
  [0.8, { lean: 14, neck: 2, head: 0, sh: [84, -18], el: [40, 60], hip: [-30, 62], kn: [78, 10], an: [-12, 6], tail: 20, hand: 'open' }],
  [1, { lean: 13, neck: 6, head: 3, sh: [68, -60], el: [106, 74], hip: [8, 30], kn: [105, 22], an: [1, 6], tail: -10, hand: 'fist' }],
];
/**
 * A running leap, `s` from take-off (0) to landing (1), the far leg leading: it starts from a
 * sprint stride at phase 0.2 and lands into one at phase 0.5, so `stride()` can carry on.
 * `height` is how high the hips rise, in units.
 */
export function leap(s, height = 22) {
  s = clamp(s);
  let i = 0;
  while (i < LEAP.length - 2 && s > LEAP[i + 1][0]) i++;
  const [s0, a] = LEAP[i], [s1, b] = LEAP[i + 1];
  const t = clamp((s - s0) / (s1 - s0)), e = t * t * (3 - 2 * t);
  const p = blend(a, b, e);
  p.air = height * Math.pow(Math.sin(Math.PI * s), 1.15);
  return p;
}

/**
 * A standing hop, `s` from take-off (0) to landing (1): out of a crouch, knees tucked in the
 * air, legs reaching for the landing. `height` is how high the feet rise, in units.
 */
export function hop(s, height = 30) {
  s = clamp(s);
  const p = s < 0.3 ? blend(POSE.crouch, POSE.tuck, E3(s / 0.3)) : s < 0.62 ? blend(POSE.tuck, POSE.tuck, 0) : blend(POSE.tuck, POSE.land, E3((s - 0.62) / 0.38));
  p.air = height * Math.sin(Math.PI * s);
  return p;
}
const E3 = t => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- the world round them

/** Grass along a ground line: blades between x0 and x1 (px), `h` px tall at most. */
export function grass(x0, x1, y, h, { seed = 1, gap = 0.22, offset = 0, lean = 0.2 } = {}) {
  const S = shapes(p => p);
  const step = Math.max(2, h * gap);
  const i0 = Math.floor((x0 + offset) / step) - 1, i1 = Math.ceil((x1 + offset) / step) + 1;
  for (let i = i0; i <= i1; i++) {
    const r = hash(i, seed), x = i * step - offset + (hash(i, seed + 1) - 0.5) * step;
    const hh = h * (0.25 + 0.75 * r * r), w = step * (0.3 + 0.25 * hash(i, seed + 2));
    const bend = (hash(i, seed + 3) - 0.5 + lean) * hh * 0.5;
    S.add([[x - w, y + 1], [x + bend * 0.5, y - hh * 0.55], [x + bend, y - hh], [x + bend * 0.3 + w * 0.25, y - hh * 0.5], [x + w, y + 1]]);
  }
  return S.path();
}

/** A tree on the ground at (x, y), `h` px tall: 'round', 'poplar' or 'pine'. */
export function tree(x, y, h, { kind = 'round', seed = 3 } = {}) {
  const S = shapes(p => p);
  const k = h / 100;
  if (kind === 'pine') {
    S.add([[x - 1.6 * k, y], [x - 1.2 * k, y - 30 * k], [x + 1.2 * k, y - 30 * k], [x + 1.6 * k, y]]);
    for (let i = 0; i < 6; i++) {
      const yy = y - (18 + i * 13.5) * k, w = (30 - i * 4.6) * k, dip = (6 + i) * k;
      S.add([[x - w, yy + 2 * k], [x - w * 0.45, yy - dip * 0.3], [x, yy - dip - 12 * k], [x + w * 0.45, yy - dip * 0.3], [x + w, yy + 2 * k], [x, yy - 3 * k]]);
    }
    S.add([[x - 4 * k, y - 92 * k], [x, y - 102 * k], [x + 4 * k, y - 92 * k]]);
    return S.path();
  }
  const trunk = kind === 'poplar' ? 26 : 42;
  S.add([[x - 3.4 * k, y], [x - 2.2 * k, y - trunk * 0.6 * k], [x - 1.5 * k, y - trunk * k], [x + 1.5 * k, y - trunk * k], [x + 2.4 * k, y - trunk * 0.6 * k], [x + 3.8 * k, y]]);
  // a crown of lobes with a leafy edge
  const lobes = kind === 'poplar' ? [[0, 62, 15, 38]] : [[-14, 60, 22, 20], [13, 58, 22, 21], [0, 74, 25, 22], [-4, 50, 20, 16], [8, 66, 18, 17]];
  lobes.forEach(([dx, dy, rx, ry], j) => {
    const pts = [], n = 44;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, q = kind === 'poplar' ? 0.35 : 1, wob = 1 + q * (0.07 * Math.sin(a * 9 + seed + j) + 0.05 * noise1(i * 0.9, seed * 7 + j) + 0.04 * Math.sin(a * 23 + j * 3));
      pts.push([x + (dx + Math.cos(a) * rx * wob) * k, y - (dy + Math.sin(a) * ry * wob) * k]);
    }
    S.add(pts);
  });
  if (kind !== 'poplar') {
    S.add(ribbon([[x - 0.5 * k, y - 34 * k], [x - 8 * k, y - 48 * k], [x - 14 * k, y - 54 * k]], 2.4 * k, 1 * k));
    S.add(ribbon([[x + 0.5 * k, y - 36 * k], [x + 9 * k, y - 50 * k]], 2.2 * k, 1 * k));
  }
  return S.path();
}

/**
 * A skyline standing on y between x0 and x1 (px): buildings `h` px tall at most, from a row that
 * never repeats (`seed`), slid by `offset` px. Towers with spires, a water tower, chimneys, a
 * crane now and then.
 */
export function skyline(x0, x1, y, h, { seed = 7, offset = 0, unit = null } = {}) {
  const S = shapes(p => p);
  const k = (unit ?? h) / 100;
  // the row: building i starts at sum of widths; walk from a fixed origin, deterministic
  const r = lcg(seed);
  let x = -offset - 400 * k;
  const end = x1 + 60 * k;
  let i = 0;
  while (x < end && i < 400) {
    const w = (9 + r() * 15) * k, bh = (20 + r() * r() * 80) * k, kind = r();
    if (x + w > x0 - 40 * k) {
      S.add([[x, y + 2], [x, y - bh], [x + w, y - bh], [x + w, y + 2]]);
      if (kind < 0.12) S.add([[x + w * 0.42, y - bh], [x + w * 0.5, y - bh - 18 * k], [x + w * 0.58, y - bh]]);
      else if (kind < 0.22) { S.add([[x + w * 0.2, y - bh], [x + w * 0.2, y - bh - 5 * k], [x + w * 0.8, y - bh - 5 * k], [x + w * 0.8, y - bh]]); S.add([[x + w * 0.35, y - bh - 5 * k], [x + w * 0.37, y - bh - 13 * k], [x + w * 0.41, y - bh - 13 * k], [x + w * 0.43, y - bh - 5 * k]]); }
      else if (kind < 0.3) S.add([[x + w * 0.15, y - bh], [x + w * 0.5, y - bh - w * 0.45], [x + w * 0.85, y - bh]]);
      else if (kind < 0.36) { S.add([[x + w * 0.25, y - bh + 1], [x + w * 0.25, y - bh - 9 * k], [x + w * 0.75, y - bh - 9 * k], [x + w * 0.75, y - bh + 1]]); S.add([[x + w * 0.15, y - bh - 9 * k], [x + w * 0.5, y - bh - 14 * k], [x + w * 0.85, y - bh - 9 * k]]); }
      else if (kind < 0.42) S.add([[x + w * 0.7, y - bh], [x + w * 0.7, y - bh - 12 * k], [x + w * 0.8, y - bh - 12 * k], [x + w * 0.8, y - bh]]);
      if (kind > 0.93 && bh < 50 * k) {
        // a tower crane over the roofs: mast, a long jib, a short counter-jib with its weight
        const mx = x + w * 0.5, top = y - bh - 58 * k, dir = hash(i, seed) < 0.5 ? 1 : -1;
        S.add([[mx - 1.3 * k, y - bh], [mx - 1.3 * k, top], [mx + 1.3 * k, top], [mx + 1.3 * k, y - bh]]);
        S.add([[mx - 16 * dir * k, top - 1.2 * k], [mx + 44 * dir * k, top - 0.6 * k], [mx + 44 * dir * k, top + 1.0 * k], [mx - 16 * dir * k, top + 1.2 * k]]);
        S.add([[mx - 15 * dir * k, top + 1 * k], [mx - 9 * dir * k, top + 1 * k], [mx - 9 * dir * k, top + 5.5 * k], [mx - 15 * dir * k, top + 5.5 * k]]);
        S.add([[mx - 1.6 * k, top], [mx, top - 9 * k], [mx + 1.6 * k, top]]);
        S.add(ribbon([[mx, top - 8.5 * k], [mx + 40 * dir * k, top - 0.3 * k]], 0.45 * k));
        S.add(ribbon([[mx, top - 8.5 * k], [mx - 14 * dir * k, top - 0.8 * k]], 0.45 * k));
        S.add([[mx + 30 * dir * k, top], [mx + 30.5 * dir * k, top], [mx + 30.5 * dir * k, top + 20 * k], [mx + 30 * dir * k, top + 20 * k]]);
        S.add([[mx + 29 * dir * k, top + 20 * k], [mx + 31.5 * dir * k, top + 20 * k], [mx + 31 * dir * k, top + 22 * k], [mx + 29.5 * dir * k, top + 22 * k]]);
      }
    }
    x += w + (r() < 0.25 ? r() * 4 * k : 0);
    i++;
  }
  return S.path();
}

/** A street lamp on the ground at (x, y), `h` px tall, its arm toward `dir`. */
export function lamp(x, y, h, { dir = 1 } = {}) {
  const S = shapes(p => p), k = h / 100;
  S.add([[x - 1.6 * k, y], [x - 1.1 * k, y - 90 * k], [x + 1.1 * k, y - 90 * k], [x + 1.6 * k, y]]);
  S.add(ribbon(curve([[x, y - 88 * k], [x + dir * 4 * k, y - 99 * k], [x + dir * 14 * k, y - 100 * k]], 6), 1.8 * k, 1.6 * k));
  S.add([[x + dir * 11 * k, y - 101 * k], [x + dir * 20 * k, y - 101 * k], [x + dir * 18 * k, y - 96 * k], [x + dir * 13 * k, y - 96 * k]]);
  S.add([[x - 3 * k, y], [x - 2.4 * k, y - 6 * k], [x + 2.4 * k, y - 6 * k], [x + 3 * k, y]]);
  return S.path();
}

/** A floodlight mast on the ground at (x, y), `h` px tall, its lamps in a grid at the top. */
export function floodlight(x, y, h) {
  const S = shapes(p => p), k = h / 100;
  S.add([[x - 2.6 * k, y], [x - 1.2 * k, y - 84 * k], [x + 1.2 * k, y - 84 * k], [x + 2.6 * k, y]]);
  for (let i = 0; i < 3; i++) {
    const yy = y - (84 + i * 5.4) * k;
    for (let j = 0; j < 5; j++) S.add(ellipse(x + (j - 2) * 4.6 * k, yy - 2.2 * k, 2.0 * k, 2.0 * k, 0, 12));
    S.add([[x - 11.5 * k, yy - 0.2 * k], [x + 11.5 * k, yy - 0.2 * k], [x + 11.5 * k, yy + 0.6 * k], [x - 11.5 * k, yy + 0.6 * k]]);
  }
  return S.path();
}

/**
 * A container crane on a quay at (x, y), `h` px tall: a portal on two pairs of legs, a boom
 * reaching out over the water toward `dir`, an A-frame on top with its stays, a trolley and a
 * hoist line with a box hanging at `lift` (0 down … 1 up).
 */
export function crane(x, y, h, { dir = 1, lift = 0.5 } = {}) {
  const k = h / 100;
  const S = shapes(([a, b]) => [x + a * k * dir, y + b * k]);
  const beam = (a, b, w) => S.add(ribbon([a, b], w));
  // the portal: two legs, a sill beam and a cross brace
  beam([-14, 0], [-12, -58], 2.6);
  beam([14, 0], [12, -58], 2.6);
  S.add([[-17, -56], [17, -56], [17, -61], [-17, -61]]);
  beam([-13, -6], [13, -50], 1.1);
  beam([13, -6], [-13, -50], 1.1);
  S.add([[-17, -26], [17, -26], [17, -28.5], [-17, -28.5]]);
  // the boom over the water and the back reach, the machinery house on the back
  S.add([[-34, -61], [96, -61], [96, -64.5], [-34, -64.5]]);
  S.add([[-30, -64.5], [-14, -64.5], [-14, -72], [-30, -72]]);
  // the A-frame and its stays
  beam([-6, -61], [-1, -92], 2.0);
  beam([6, -61], [1, -92], 2.0);
  beam([0, -91], [94, -64], 0.9);
  beam([0, -91], [62, -64], 0.7);
  beam([0, -91], [-32, -64], 0.9);
  // the trolley, the hoist line and a box
  const tx = 58, by = lerp(-14, -46, clamp(lift));
  S.add([[tx - 4, -61], [tx + 4, -61], [tx + 4, -58.4], [tx - 4, -58.4]]);
  beam([tx, -58.6], [tx, by - 4], 0.45);
  S.add([[tx - 7, by - 4], [tx + 7, by - 4], [tx + 7, by + 2], [tx - 7, by + 2]]);
  return S.path();
}

/**
 * A tied-arch bridge from x0 to x1 (px) with its deck at y: the arch rises `rise` px over the
 * deck, hangers drop from it, two piers stand in the water below (to `foot`).
 */
export function bridge(x0, x1, y, rise, { foot = y + rise * 0.8, deck = Math.max(3, rise * 0.07) } = {}) {
  const S = shapes(p => p);
  const L = x1 - x0, n = 48;
  // the deck, running on past both ends
  S.add([[x0 - L, y], [x1 + L, y], [x1 + L, y + deck], [x0 - L, y + deck]]);
  // the arch: a band along a parabola, thicker at its feet
  const arc = [...Array(n + 1)].map((_, i) => { const t = i / n; return [x0 + L * t, y - rise * 4 * t * (1 - t)]; });
  const top = [], bot = [];
  arc.forEach((q, i) => {
    const t = i / n, w = deck * (0.9 + 0.6 * Math.pow(Math.abs(2 * t - 1), 3));
    top.push([q[0], q[1] - w * 0.5]);
    bot.push([q[0], q[1] + w * 0.5]);
  });
  S.add([...top, ...bot.reverse()]);
  // hangers
  for (let i = 1; i < 12; i++) {
    const t = i / 12, hx = x0 + L * t, hy = y - rise * 4 * t * (1 - t);
    S.add([[hx - deck * 0.12, hy], [hx + deck * 0.12, hy], [hx + deck * 0.12, y + 1], [hx - deck * 0.12, y + 1]]);
  }
  // piers under the ends of the arch
  for (const px of [x0, x1]) S.add([[px - deck * 1.4, y + deck], [px + deck * 1.4, y + deck], [px + deck * 1.1, foot], [px - deck * 1.1, foot]]);
  return S.path();
}

/**
 * A bird in flight, seen from ahead or behind, at (x, y), `s` px from wingtip to wingtip.
 * `flap` −1 (wings down) … 0 (a glide, the wings in a shallow M) … 1 (wings up).
 */
export function bird(x, y, s, { flap = 0 } = {}) {
  const S = shapes(([a, b]) => [x + a * s, y + b * s]);
  const f = clamp(flap, -1, 1);
  const pick = (dn, mid, up) => (f < 0 ? lerp(mid, dn, -f) : lerp(mid, up, f));
  const ye = pick(0.07, -0.07, -0.17), yt = pick(0.27, 0.05, -0.33), xt = pick(0.44, 0.5, 0.42);
  for (const side of [1, -1]) {
    const m = ([a, b]) => [a * side, b];
    S.add(smooth([[0.02, -0.03], [0.2, ye - 0.035], [xt, yt], [0.23, ye + 0.035], [0.03, 0.05]].map(m), 4));
  }
  S.add(ellipse(0, 0.01, 0.045, 0.085, 0, 18));
  S.add(circle(0, -0.075, 0.032, 14));
  S.add([[-0.035, 0.07], [0.035, 0.07], [0.02, 0.14], [-0.02, 0.14]]);
  return S.path();
}
