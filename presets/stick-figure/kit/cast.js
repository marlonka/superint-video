/**
 * stick-figure cast: what the people of this look do, built on rig.js. Gestures are poses (sets
 * of channels) to key into a performance; `cast()` gives each figure of a group its own height,
 * stance, rest and rhythm, so a crowd is never one drawing repeated; `hands()` joins neighbours
 * hand in hand (and draws a link where they cannot reach); `toFigure()` turns a point on the
 * page into the figure units a pose reaches for. Pure functions of their arguments.
 */
import { random } from '/runtime/scene.js';
import { BODY, REST, clamp, lerp, joints, perform, idle, add, figure, lineFor, TAU } from './rig.js';
import { ink, quad } from './pen.js';

/** Profile at rest: arms close to the body, a little forward. */
export const SIDE = { turn: 1, aF: 0.1, bF: 0.12, aB: -0.06, bB: 0.14 };

/** Gestures, as channel sets for perform(). Combine with lookAt()/pointAt() where they aim. */
export const GESTURE = {
  rest: { aF: REST.aF, bF: REST.bF, aB: REST.aB, bB: REST.bB, kF: 0, kB: 0, eF: 0, eB: 0, lean: 0, tilt: 0, hy: 0, w: 0.5, bend: 0 },
  present: { aF: 1.2, bF: 0.5, aB: -0.28, bB: 0.18, kF: 0, kB: 0, lean: -0.04, tilt: -0.06, w: 0.4, turn: 0.3, ly: -0.1 },
  shrug: { aF: 0.5, bF: 1.45, aB: -0.5, bB: -1.45, kF: 0, kB: 0, tilt: 0.2, ly: -0.6, lx: -0.3, hy: 0.012, lean: -0.02, turn: 0 },
  cheer: { aF: 2.3, bF: 0.38, aB: -2.3, bB: -0.38, kF: 0, kB: 0, hy: -0.012, ly: -0.6, lean: 0, tilt: -0.08, turn: 0 },
  wave: { aF: 2.2, bF: 0.55, aB: -0.3, bB: 0.16, kF: 0, kB: 0, tilt: 0.08, turn: 0.15 },
  akimbo: { kF: 1, tFx: 0.085, tFy: 0.47, eF: 1, kB: 1, tBx: -0.085, tBy: 0.47, eB: 1, fFx: 0.035, fBx: -0.035, tilt: -0.04, turn: 0 },
  think: { kF: 1, tFx: 0.075, tFy: 0.775, eF: 0, kB: 1, tBx: 0.075, tBy: 0.55, eB: 0, tilt: 0.14, lx: 0.55, ly: -0.7, w: 0.35, turn: 0.35, lean: -0.02 },
  slump: { lean: 0.2, tilt: 0.28, bend: 0.02, aF: 0.18, bF: 0.06, aB: 0.02, bB: 0.08, kF: 0, kB: 0, ly: 0.8, hy: 0.01, turn: 0.6 },
  sit: { hy: 0.205, hx: -0.26, fFx: 0.23, fBx: 0.29, turn: 1, lean: 0.06, aF: 0.45, bF: 0.6, aB: 0.3, bB: 0.5, w: 0.5 },
};

/** German and English names of the gestures, for props. */
export function gestureName(s, fallback = 'present') {
  const k = String(s ?? '').trim().toLowerCase();
  const map = {
    zeigen: 'point', point: 'point', deuten: 'point',
    präsentieren: 'present', praesentieren: 'present', erklären: 'present', erklaeren: 'present', present: 'present',
    achselzucken: 'shrug', schulterzucken: 'shrug', shrug: 'shrug',
    jubeln: 'cheer', cheer: 'cheer', freuen: 'cheer',
    winken: 'wave', wave: 'wave',
    nachdenken: 'think', denken: 'think', think: 'think',
    stolz: 'akimbo', akimbo: 'akimbo', 'hände in die hüften': 'akimbo',
    traurig: 'slump', müde: 'slump', slump: 'slump',
  };
  return map[k] ?? fallback;
}

/** A page point (px) in a figure's own units (x forward, y up, from its ground point). */
export const toFigure = (fig, X, Y) => [((X - fig.x) / fig.h) * (fig.face ?? 1), (fig.y - Y) / fig.h];

/** Eye channels for a figure looking at page point (X, Y). */
export function lookAt(fig, X, Y) {
  const hx = BODY.head * 0 , [x, y] = toFigure(fig, X, Y);
  const dx = x - 0.05 - hx, dy = y - 0.86;
  const d = Math.hypot(dx, dy) || 1;
  return { lx: clamp((dx / d) * 1.1, -1, 1), ly: clamp((-dy / d) * 1.1, -1, 1) };
}

/**
 * The front arm pointing at page point (X, Y): reaches the length of the arm toward it from
 * the shoulder (the target may be far), leans a little that way and looks at it.
 */
export function pointAt(fig, X, Y, { lean = 0.05, reach = 0.97 } = {}) {
  const J = joints(fig, { ...REST });
  const [sx, sy] = J.u.Sh, [tx, ty] = toFigure(fig, X, Y);
  // never so steep that the head hides the arm, nor down along the body
  const a = clamp(Math.atan2(tx - sx, -(ty - sy)), 0.35, 2.25);
  const L = (BODY.upper + BODY.fore) * reach;
  return { kF: 1, tFx: sx + Math.sin(a) * L, tFy: sy - Math.cos(a) * L, eF: 0, w: 0.62, lean: lean, ...lookAt(fig, X, Y) };
}

/**
 * A group's people: each gets a height factor, a seed, a rest pose of its own and a phase, so
 * nobody stands like their neighbour. `n` people from `seed`.
 */
export function cast(seed, n, { spread = 0.1 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = j => random(`${seed}:${i}`, j);
    out.push({
      seed: `${seed}:${i}`,
      scale: 1 + spread * (r(1) * 2 - 1),
      rest: {
        aF: REST.aF + 0.14 * (r(2) - 0.5), aB: REST.aB - 0.14 * (r(3) - 0.5), bF: REST.bF - 0.1 * r(4), bB: REST.bB + 0.1 * r(5),
        fFx: 0.03 * (r(6) - 0.5), fBx: 0.03 * (r(7) - 0.5), w: 0.5 + 0.3 * (r(8) - 0.5), tilt: 0.08 * (r(9) - 0.5),
        turn: r(10) < 0.25 ? 0.35 : 0,
      },
      phase: r(11) * 10,
    });
  }
  return out;
}

/**
 * Hands joined between neighbours. `figs` in order along the line, each {fig, pose}; joins the
 * front hand of each (toward the next) to the back hand of the next at the midpoint of their
 * shoulders, `sag` px below them. Changes the poses in place and returns the links that are
 * longer than the arms can bridge ({a, b} hand points), to be drawn with link().
 */
export function hands(list, { sag = 0, k = 1, closed = false } = {}) {
  const links = [];
  const n = list.length, m = closed ? n : n - 1;
  const J = list.map(e => joints(e.fig, e.pose));
  for (let i = 0; i < m; i++) {
    const A = list[i], B = list[(i + 1) % n];
    const sa = J[i].px.Sh, sb = J[(i + 1) % n].px.Sh;
    const M = [(sa[0] + sb[0]) / 2, Math.max(sa[1], sb[1]) + sag];
    // the arm of A on B's side and the arm of B on A's side
    const sideA = Math.sign(sb[0] - sa[0]) * (A.fig.face ?? 1) >= 0 ? 'F' : 'B';
    const sideB = Math.sign(sa[0] - sb[0]) * (B.fig.face ?? 1) >= 0 ? 'F' : 'B';
    const L = (BODY.upper + BODY.fore) * 0.995;
    const set = (E, side, S) => {
      let [tx, ty] = toFigure(E.fig, M[0], M[1]);
      const [sx, sy] = toFigure(E.fig, S[0], S[1]);
      const dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
      if (d > L) { tx = sx + (dx / d) * L; ty = sy + (dy / d) * L; }
      E.pose[`k${side}`] = lerp(E.pose[`k${side}`] ?? 0, 1, k);
      E.pose[`t${side}x`] = tx; E.pose[`t${side}y`] = ty; E.pose[`e${side}`] = 0;
      return d > L;
    };
    const fa = set(A, sideA, sa), fb = set(B, sideB, sb);
    if (fa || fb) links.push({ i, a: null, b: null, A, B, sideA, sideB });
  }
  // hand points after the reach, for the links
  for (const l of links) {
    const ja = joints(l.A.fig, l.A.pose), jb = joints(l.B.fig, l.B.pose);
    l.a = l.sideA === 'F' ? ja.px.hF : ja.px.hB;
    l.b = l.sideB === 'F' ? jb.px.hF : jb.px.hB;
  }
  return links;
}

/** A link between two hands too far apart to touch: a line with a little sag, drawn on by `k`. */
export function link(g, a, b, { lw, col, k = 1, sag = 0.12 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  if (L < 1) return;
  const C = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + L * sag];
  ink(g, quad(a, C, b, 20), { lw, col, k });
}

/**
 * One figure of a group, posed and drawn: `perf` (keys for perform()), idle life on top, the
 * cast member's own rest. Returns its joints.
 */
export function act(g, fig, member, keys, time, look, extra = null) {
  let p = perform(keys, time, { ...REST, ...member.rest });
  p = add(p, idle(member.seed, time + member.phase), look.idle ?? 1);
  if (extra) p = extra(p);
  const J = joints(fig, p);
  figure(g, J, look);
  return J;
}

export { lineFor };
