/**
 * gilded-illumination world: people, places and things as an illuminator paints them in a
 * miniature. Flat tempera laid inside an ink outline, modelled with a darker tone and fine white
 * highlights; gold (PIG.gold) is laid as leaf and shines. Every function paints into a page
 * (kit/page.js) in world units, y down, and is a pure function of its arguments.
 *
 *   people:   person (held poses, a painted face, robe and mantle with folds)
 *   world:    hills, water, tree, building, town, ship, mill, sun, moon, star, cloud, bird, sheep
 *   emblems:  emblem(name): sun, moon, star, tree, sprout, sheaf, house, tower, ship, wheel, key,
 *             book, bell, lamp, hourglass, fish, bird, bee, heart, drop, flame, hill
 *
 * The drawings are shared with this project's stained-glass preset (the same author's code): a
 * glazier and an illuminator of the same years drew the same world.
 */
import { PIG, INK, smooth, poly, circle, ring, hash, mix, clamp, lerp, sampleCurve } from './page.js';

const TAU = Math.PI * 2;
const memo = new Map();
/** Builds once per key (geometry that does not change between frames). */
export const cached = (key, build) => {
  if (!memo.has(key)) memo.set(key, build());
  return memo.get(key);
};
const bounds = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

export const POSES = {
  stand: { armF: [0.2, 1.05], armB: [0.08, 0.25], lean: 0, stride: 0 },
  speak: { armF: [0.42, 1.7], armB: [0.12, 0.5], lean: 0.02, stride: 0.1 },
  point: { armF: [1.35, 0.12], armB: [0.1, 0.3], lean: 0.04, stride: 0.2 },
  carry: { armF: [0.3, 1.3], armB: [0.25, 1.25], lean: -0.02, stride: 0 },
  raise: { armF: [2.65, 0.15], armB: [0.15, 0.4], lean: -0.03, stride: 0.05 },
  walk: { armF: [0.4, 0.55], armB: [-0.35, 0.3], lean: 0.05, stride: 0.6 },
  walk2: { armF: [-0.15, 0.4], armB: [0.38, 0.5], lean: 0.05, stride: -0.35 },
  work: { armF: [0.95, 0.5], armB: [0.75, 0.6], lean: 0.3, stride: 0.25 },
  hold: { armF: [0.55, 1.2], armB: [0.12, 0.4], lean: 0, stride: 0 },
  offer: { armF: [0.95, 0.75], armB: [0.85, 0.8], lean: 0.06, stride: 0.15 },
};

/**
 * A person as the illuminators drew figures: long, light on their feet, a head in flesh tint
 * with the face drawn in ink (brows running into the nose, almond eyes with heavy lids, looking
 * where the figure acts), hair in curls, a robe whose long folds are drawn in tapering strokes
 * and shaded on the far side, a mantle in a second colour, wide sleeves with a gold cuff, hands
 * with drawn fingers, pearled bands at the hem and the neck.
 *   x, y: between the feet on the ground; h: height; face: 1 looks right, -1 left
 *   pose: a POSES name or {armF, armB, lean, stride}; robe, mantle (null: none), hair, skin,
 *   trim (cuffs and bands): colours; hold: 'staff' | 'book' | 'lamp' | 'basket' | 'tool' |
 *   'scroll' | 'bowl' | null; hood, hat (a colour), beard; key: a stable id
 * Returns {hand, back (the back hand), head, box} in world units.
 */
export function person(H, { x, y, h = 300, face = 1, pose = 'stand', robe = PIG.ruby, mantle = PIG.leaf, hair = PIG.gold, skin = PIG.flesh, trim = PIG.gold, hold = null, key = 'p', hat = null, hood = false, beard = false } = {}) {
  const P = typeof pose === 'string' ? POSES[pose] || POSES.stand : pose;
  const s = h / 100, f = face;
  const L = ([lx, ly, c]) => (c ? [x + lx * s * f, y + ly * s, 1] : [x + lx * s * f, y + ly * s]);
  const LP = pts => pts.map(L);
  const lean = P.lean || 0, st = P.stride || 0;
  // a lean bends the body forward from the hips; the feet stay where they stand
  const tilt = q => [q[0] + lean * Math.max(0, -q[1] - 50), q[1], q[2]];
  const T = pts => LP(pts.map(tilt));
  const lw = Math.max(3, s * 1.25);
  const band = (pts, w = 2.6) => {
    // a painted band: two lines with pearls between them, along a local curve
    const a = sampleCurve(pts.map(tilt), 6), n = a.length;
    const off = (k, d) => a.map((q, i) => { const p0 = a[Math.max(0, i - 1)], p1 = a[Math.min(n - 1, i + 1)]; const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1; return [q[0] - (dy / l) * d * k, q[1] + (dx / l) * d * k]; });
    H.trace(LP(off(1, w / 2)), 0.42 * s, { w0: 1, w1: 1, alpha: 0.8, per: 2 });
    H.trace(LP(off(-1, w / 2)), 0.42 * s, { w0: 1, w1: 1, alpha: 0.8, per: 2 });
    for (let i = 1; i < n - 1; i += 2) H.dot(...L(a[i]), 0.55 * s, INK.ink, 0.75);
  };

  const arm = (side, [a1, a2], color) => {
    const [sx0, sy0] = tilt([side > 0 ? 6 : -6.5, -75.5]);
    const U = 19, Fo = 16.5;
    const ex = sx0 + Math.sin(a1) * U, ey = sy0 + Math.cos(a1) * U;
    const ang = a1 + a2, dx2 = Math.sin(ang), dy2 = Math.cos(ang);
    const wx = ex + dx2 * Fo, wy = ey + dy2 * Fo;
    const n1 = [Math.cos(a1), -Math.sin(a1)], n2 = [Math.cos(ang), -Math.sin(ang)];
    const sw = 4.7, ew = 3.8, cw = 5.4;
    // the sleeve: wide at the shoulder, narrow at the elbow, a bell at the cuff
    const sl = [[sx0 - n1[0] * sw, sy0 - n1[1] * sw], [ex - (n1[0] + n2[0]) * ew * 0.5, ey - (n1[1] + n2[1]) * ew * 0.5], [wx - dx2 * 2.6 - n2[0] * cw, wy - dy2 * 2.6 - n2[1] * cw, 1], [wx - dx2 * 2.6 + n2[0] * cw, wy - dy2 * 2.6 + n2[1] * cw, 1], [ex + (n1[0] + n2[0]) * ew * 0.62, ey + (n1[1] + n2[1]) * ew * 0.62], [sx0 + n1[0] * sw, sy0 + n1[1] * sw]];
    const sp = smooth(LP(sl), true, 0.45);
    H.piece(sp, side > 0 ? color : mix(color, '#000000', 0.14), {
      lead: lw, id: `${key}-arm${side}`,
      paint: () => {
        H.trace(LP([[sx0 + n1[0] * 1.2, sy0 + n1[1] * 1.2], [ex + n1[0] * 0.6, ey + n1[1] * 0.6], [wx - dx2 * 4 + n2[0] * 2.2, wy - dy2 * 4 + n2[1] * 2.2]]), 0.8 * s, { w0: 0.15, w1: 0.5, alpha: 0.7 });
        H.trace(LP([[ex - n2[0] * 1, ey - n2[1] * 1], [wx - dx2 * 4 - n2[0] * 2.8, wy - dy2 * 4 - n2[1] * 2.8]]), 0.6 * s, { w0: 0.2, w1: 0.5, alpha: 0.6 });
        const [ax, ay] = L([sx0 - n1[0] * sw, sy0 - n1[1] * sw]), [bx, by] = L([sx0 + n1[0] * sw, sy0 + n1[1] * sw]);
        H.shade(sp, ax, ay, bx, by, 0.35);
      },
    });
    // the cuff: a strip of gold
    const c0 = [wx - dx2 * 2.6, wy - dy2 * 2.6], c1 = [wx - dx2 * 0.4, wy - dy2 * 0.4];
    H.piece(poly(LP([[c0[0] - n2[0] * cw, c0[1] - n2[1] * cw], [c0[0] + n2[0] * cw, c0[1] + n2[1] * cw], [c1[0] + n2[0] * cw * 0.75, c1[1] + n2[1] * cw * 0.75], [c1[0] - n2[0] * cw * 0.75, c1[1] - n2[1] * cw * 0.75]])), trim, {
      lead: lw * 0.8, id: `${key}-cuff${side}`, paint: () => { for (let k = -1; k <= 1; k++) H.dot(...L([(c0[0] + c1[0]) / 2 + n2[0] * k * 2.4, (c0[1] + c1[1]) / 2 + n2[1] * k * 2.4]), 0.5 * s, INK.ink, 0.7); },
    });
    // the hand: a palm, a thumb, painted fingers
    const hx = wx + dx2 * 2.9, hy = wy + dy2 * 2.9;
    const rot = Math.atan2(dy2, f * dx2);
    const palm = smooth(LP([[wx - n2[0] * 2.3, wy - n2[1] * 2.3], [hx - n2[0] * 2.5 + dx2 * 1.8, hy - n2[1] * 2.5 + dy2 * 1.8], [hx + dx2 * 3.8, hy + dy2 * 3.8], [hx + n2[0] * 2.6 + dx2 * 1.6, hy + n2[1] * 2.6 + dy2 * 1.6], [wx + n2[0] * 2.4, wy + n2[1] * 2.4]]), true, 0.5);
    H.piece(palm, skin, {
      lead: lw * 0.75, id: `${key}-hand${side}`,
      paint: () => {
        for (let k = -1; k <= 1; k++) H.trace(LP([[hx + n2[0] * k * 1.25 + dx2 * 0.4, hy + n2[1] * k * 1.25 + dy2 * 0.4], [hx + n2[0] * k * 1.35 + dx2 * 3.2, hy + n2[1] * k * 1.35 + dy2 * 3.2]]), 0.38 * s, { alpha: 0.7, w0: 0.6, w1: 0.2 });
        H.trace(LP([[wx + n2[0] * 1.6, wy + n2[1] * 1.6], [hx + n2[0] * 2.4 - dx2 * 0.4, hy + n2[1] * 2.4 - dy2 * 0.4]]), 0.4 * s, { alpha: 0.55 });
      },
    });
    void rot;
    return [hx + dx2 * 1.5, hy + dy2 * 1.5, ang];
  };

  // the back arm first, behind the body
  const back = arm(-1, P.armB, robe);
  // feet: a stride parts the robe
  const footF = [4.5 + st * 13, -1.4], footB = [-4.5 - st * 8, -1.4];
  const shoe = (fx, fy, k) => H.piece(smooth(LP([[fx - 4.2, fy + 1.4, 1], [fx - 3.6, fy - 3.2], [fx + 2, fy - 3.4], [fx + 7.2, fy + 0.4], [fx + 3, fy + 1.7, 1]])), PIG.umber, { lead: lw, id: `${key}-shoe${k}`, paint: () => H.trace(LP([[fx - 2.4, fy - 2], [fx + 4, fy - 1.2]]), 0.4 * s, { alpha: 0.5 }) });
  shoe(...footB, 'b'); shoe(...footF, 'f');
  // the robe: shoulders to the hem, wider at the foot
  const hemL = -14.5 - Math.max(0, -st) * 6, hemR = 14.5 + Math.max(0, st) * 8;
  const robeL = [[-10.2, -79, 1], [-8.6, -66], [-9.2, -52], [-11.4, -32], [hemL, -6.5, 1], [hemL * 0.5, -3.6], [0, -4.4], [hemR * 0.5, -3.3], [hemR, -7, 1], [12, -31], [9.6, -52], [9.2, -66], [10.2, -79, 1], [4, -81.5], [-4, -81.5]];
  const robeP = smooth(T(robeL));
  H.piece(robeP, robe, {
    lead: lw * 1.15, id: `${key}-robe`,
    paint: () => {
      const fl = (pts, w, o = {}) => H.trace(T(pts), w * s, { w0: 0.12, w1: 0.5, ...o });
      // long folds falling from the belt, looping folds over the hip, short ones at the hem
      fl([[-2.6, -50], [-3.8, -36], [-5.6, -20], [-7.4, -6]], 1.05);
      fl([[1.6, -50], [2.2, -34], [2.6, -18], [3.6, -5]], 1.05);
      fl([[6.4, -48], [8.2, -30], [10.6, -9]], 0.85);
      fl([[-6.4, -48], [-8.6, -30], [-11.8, -9]], 0.85);
      fl([[-0.6, -28], [-0.2, -16], [0.4, -6]], 0.7);
      fl([[-6, -60], [-1, -57.5], [5, -60]], 0.6, { w0: 0.4, w1: 0.4, alpha: 0.6 });
      fl([[-6.6, -66], [-1, -63], [5.4, -66]], 0.55, { w0: 0.4, w1: 0.4, alpha: 0.5 });
      // the belt, a pearled band at the hem and at the neck
      H.trace(T([[-9.3, -53.4], [0, -52], [9.3, -53.4]]), 1.7 * s, { w0: 1, w1: 1 });
      band([[hemL + 0.8, -9.4], [hemL * 0.5, -6.8], [0, -7.6], [hemR * 0.5, -6.6], [hemR - 0.8, -10]], 2.6);
      band([[-5.6, -79.6], [0, -77.2], [5.6, -79.6]], 2.2);
      // the matt on the shaded side and a scraped light down the lit side
      const [ax, ay] = L([-14, -40]), [bx, by] = L([5, -40]);
      H.shade(robeP, ax, ay, bx, by, 0.46);
      H.scrape(T([[5.2, -62], [6.6, -44], [7.8, -24]]), 0.9 * s, robe, 0.45);
    },
  });
  // the mantle: over the back shoulder, falling behind, caught at the front hip
  if (mantle) {
    const mL = [[-10.6, -79.5, 1], [-4, -82.4], [5, -79], [9, -62], [4.5, -47], [-5, -31], [-13.6, -15.5], [-16.6, -21], [-13.4, -48], [-12.2, -70]];
    const mP = smooth(T(mL));
    H.piece(mP, mantle, {
      lead: lw * 1.1, id: `${key}-mantle`,
      paint: () => {
        H.trace(T([[3, -76], [-2, -60], [-8, -42], [-13, -24]]), 1.1 * s, { w0: 0.15, w1: 0.55 });
        H.trace(T([[7, -64], [1, -50], [-6, -36]]), 0.9 * s, { w0: 0.15, w1: 0.55 });
        H.trace(T([[-7, -72], [-10, -54], [-12.4, -34]]), 0.8 * s, { w0: 0.2, w1: 0.5, alpha: 0.7 });
        band([[8.4, -62.5], [4.2, -47.6], [-5.2, -32], [-13.2, -17.4]], 2.2);
        const [ax, ay] = L([-14, -50]), [bx, by] = L([6, -60]);
        H.shade(mP, ax, ay, bx, by, 0.42);
      },
    });
  }
  // the head: flesh tint with the face drawn on, tilted a little forward
  const hc = tilt([1.2, -90.5]);
  const [hx, hy] = L(hc);
  const q = (dx, dy) => [hc[0] + dx, hc[1] + dy];
  const headP = smooth(LP([q(-5.6, -1), q(-4.6, -6.8), q(0.6, -8.4), q(5.4, -5.6), q(6.3, 0.2), q(5.2, 3.6), q(4.6, 5.8), q(1.6, 8.2), q(-1.2, 8.3), q(-2.6, 10.6), q(-6.4, 10.1), q(-5.5, 4.5)]));
  H.piece(headP, skin, {
    lead: lw, id: `${key}-head`,
    paint: () => {
      const tr = (pts, w, o) => H.trace(LP(pts), w * s, o);
      // the matt that models the face, then the trace lines
      const [ax, ay] = L(q(-6, 2)), [bx, by] = L(q(2.4, -0.5));
      H.shade(headP, ax, ay, bx, by, 0.4);
      tr([q(-4.4, -2.6), q(-2.6, -3.7), q(-0.6, -3.2)], 0.72, { w0: 0.35, w1: 0.55 });
      tr([q(4.9, -2.8), q(3.1, -3.6), q(1.4, -2.8), q(0.9, 0.3), q(1.8, 2.8), q(3.3, 3.1)], 0.72, { w0: 0.35, w1: 0.6 });
      // almond eyes with heavy upper lids; pupils look the way the figure faces
      tr([q(-3.9, -1.1), q(-2.4, -2.05), q(-0.9, -1.3)], 0.62, { w0: 0.3, w1: 0.3 });
      tr([q(-3.6, -0.6), q(-2.4, -0.3), q(-1.1, -0.8)], 0.3, { w0: 0.3, w1: 0.3, alpha: 0.55 });
      H.dot(...L(q(-1.6, -1.2)), 0.66 * s);
      tr([q(2.4, -1.4), q(3.5, -2.05), q(4.6, -1.4)], 0.55, { w0: 0.3, w1: 0.3 });
      H.dot(...L(q(3.95, -1.3)), 0.58 * s);
      // nostril, mouth, chin
      tr([q(2.6, 3.0), q(3.4, 2.4)], 0.34, { alpha: 0.6 });
      tr([q(0.6, 5.1), q(1.8, 4.75), q(3.0, 5.0)], 0.6, { w0: 0.4, w1: 0.3 });
      tr([q(1.0, 6.0), q(2.1, 6.15)], 0.3, { alpha: 0.5 });
      tr([q(-0.6, 7.7), q(1.8, 7.6), q(3.7, 6.2)], 0.42, { w0: 0.2, w1: 0.2, alpha: 0.55 });
      // a scraped light on the cheek and the brow ridge
      H.scrape(LP([q(3.6, 0.8), q(4.2, 2.6)]), 0.6 * s, skin, 0.6);
      if (beard) for (let k = 0; k < 5; k++) tr([q(-2.4 + k * 1.2, 5.4), q(-1.6 + k * 1.3, 9.4)], 0.48, { alpha: 0.6 });
    },
  });
  // hair (or a hood) in its own piece, painted in curls
  if (hood) {
    const hp = smooth(LP([q(-8.5, 9), q(-8, -4), q(-3, -10.5), q(4, -10), q(7.4, -5), q(4.6, -5.6), q(-1, -6), q(-4.4, -1), q(-4.6, 6), q(-2, 11.5), q(-9, 13)]));
    H.piece(hp, mantle || robe, { lead: lw, id: `${key}-hood`, paint: () => { H.trace(LP([q(-6, -3), q(-6.6, 3), q(-6.2, 9)]), 0.8 * s); H.shade(hp, ...L(q(-9, 0)), ...L(q(-2, -6)), 0.4); } });
  } else {
    const hp = smooth(LP([q(-6.8, 6), q(-7.4, -3), q(-4, -8.9), q(1.5, -9.9), q(5.9, -7.2), q(6.6, -3.6), q(2.4, -4.9), q(-1.6, -3.8), q(-3.6, 0.5), q(-3.4, 6.4)]));
    H.piece(hp, hair, {
      lead: lw, id: `${key}-hair`,
      paint: () => {
        const curl = (cx, cy, r) => H.trace(LP([q(cx - r, cy + r * 0.2), q(cx - r * 0.2, cy - r), q(cx + r * 0.7, cy - r * 0.3), q(cx + r * 0.1, cy + r * 0.5)]), 0.5 * s, { alpha: 0.75, w0: 0.3, w1: 0.6 });
        curl(-4.8, 3.6, 1.6); curl(-5.4, -0.6, 1.7); curl(-3.6, -5, 1.6); curl(0.4, -7.2, 1.5); curl(4, -6.2, 1.3);
        H.trace(LP([q(3.6, -6.4), q(0.4, -5.4), q(-2.8, -2.6), q(-4.4, 2.2)]), 0.45 * s, { alpha: 0.6 });
        H.shade(hp, ...L(q(-7, 4)), ...L(q(2, -6)), 0.35);
      },
    });
  }
  if (hat) {
    H.piece(smooth(LP([q(-8.6, -5.4, 1), q(-5, -13.5), q(1, -15), q(5.6, -12), q(9, -5.6, 1)])), hat, { lead: lw, id: `${key}-hat`, paint: () => H.trace(LP([q(-8, -6.4), q(0, -7.6), q(8.4, -6.6)]), 0.7 * s, { w0: 1, w1: 1, alpha: 0.6 }) });
  }
  const front = arm(1, P.armF, robe);
  // what the front hand holds
  const [fx, fy] = front;
  const pc = (pts, color, id, o = {}) => H.piece(smooth(LP(pts), true, o.k ?? 0.5), color, { lead: lw * (o.lead ?? 1), id: `${key}-${id}`, paint: o.paint });
  if (hold === 'staff') {
    H.piece(poly(LP([[fx - 1.1, fy - 34], [fx + 1.1, fy - 34], [fx + 1.5, -1], [fx - 1.5, -1]])), PIG.umber, { lead: lw * 0.8, id: `${key}-staff`, paint: () => H.trace(LP([[fx, fy - 30], [fx + 0.4, -4]]), 0.4 * s, { alpha: 0.5 }) });
    pc([[fx - 2.4, fy - 34], [fx, fy - 39], [fx + 2.4, fy - 34], [fx, fy - 32]], PIG.gold, 'knob', { lead: 0.8 });
  } else if (hold === 'book') {
    pc([[fx - 5.5, fy - 9, 1], [fx + 6, fy - 7.4, 1], [fx + 5.2, fy + 3.2, 1], [fx - 6.2, fy + 1.4, 1]], PIG.ruby, 'book', { paint: () => { H.trace(LP([[fx - 4, fy - 5.4], [fx + 4, fy - 4]]), 0.6 * s, { alpha: 0.7 }); for (const [a, b] of [[-3.6, -2], [3.8, -0.8]]) H.dot(...L([fx + a, fy + b]), 0.8 * s, PIG.gold, 0.9); } });
  } else if (hold === 'lamp') {
    pc([[fx - 4, fy + 1], [fx - 4.6, fy - 6], [fx, fy - 9.4], [fx + 4.6, fy - 6], [fx + 4, fy + 1]], PIG.gold, 'lamp', { paint: () => H.dot(...L([fx, fy - 4]), 1.4 * s, PIG.white, 0.8) });
  } else if (hold === 'basket') {
    pc([[fx - 8, fy - 1, 1], [fx + 8, fy - 1, 1], [fx + 6, fy + 8], [fx - 6, fy + 8]], PIG.amber, 'basket', { paint: () => { for (let k = -2; k <= 2; k++) H.trace(LP([[fx + k * 2.6, fy], [fx + k * 2.2, fy + 7]]), 0.5 * s, { alpha: 0.6 }); } });
    for (let k = -1; k <= 1; k++) H.piece(circle(...L([fx + k * 4, fy - 2.2]), 2.4 * s), k ? PIG.ruby : PIG.gold, { lead: lw * 0.6, id: `${key}-fruit${k}` });
  } else if (hold === 'tool') {
    H.piece(poly(LP([[fx - 1, fy - 2], [fx + 1, fy - 2], [fx + 9, fy + 36], [fx + 7, fy + 36]])), PIG.umber, { lead: lw * 0.8, id: `${key}-shaft` });
    H.piece(poly(LP([[fx + 3, fy + 34], [fx + 13, fy + 33], [fx + 14, fy + 38], [fx + 4, fy + 39]])), PIG.white, { lead: lw * 0.8, id: `${key}-blade` });
  } else if (hold === 'scroll') {
    pc([[fx - 2, fy - 3], [fx + 14, fy - 6], [fx + 16, fy + 1], [fx + 1, fy + 4]], PIG.white, 'scroll', { paint: () => { for (let k = 0; k < 3; k++) H.trace(LP([[fx + 2, fy - 2 + k * 1.8], [fx + 12, fy - 4 + k * 1.8]]), 0.4 * s, { alpha: 0.5 }); } });
  } else if (hold === 'bowl') {
    pc([[fx - 7, fy - 2, 1], [fx + 7, fy - 2, 1], [fx + 4, fy + 4], [fx - 4, fy + 4]], PIG.gold, 'bowl');
  }
  const box = { x: x - 18 * s, y: y - 100 * s, w: 36 * s, h: 100 * s };
  return { hand: L([fx, fy]), back: L([back[0], back[1]]), head: [hx, hy], box };
}

// ---------------------------------------------------------------- the world

/**
 * Rolling ground in bands of green with painted tufts of grass and flowers, from y
 * (its crest line, a list of [x, y] points) down to `bottom`.
 */
export function hills(H, crest, bottom, { color = PIG.leaf, key = 'hills', flowers = true, tufts = true, cuts = 0 } = {}) {
  const pts = [...crest, [crest[crest.length - 1][0], bottom, 1], [crest[0][0], bottom, 1]];
  const path = smooth(pts.map((p, i) => (i === 0 || i === crest.length - 1 ? [p[0], p[1], 1] : p)), true, 0.5);
  const b = bounds(crest);
  const paint = () => {
    const n = Math.round((b.x1 - b.x0) / 34);
    for (let i = 0; i < n; i++) {
      const tx = b.x0 + (i + 0.5) * ((b.x1 - b.x0) / n) + (hash(key, i) - 0.5) * 18;
      const cy = crestY(crest, tx);
      const ty = cy + 14 + hash(key, 'y', i) * Math.max(10, (bottom - cy) * 0.7);
      if (tufts) for (let k = -1; k <= 1; k++) H.trace([[tx + k * 3, ty], [tx + k * 6.5, ty - 11 - Math.abs(k) * -2]], 2.1, { w0: 0.9, w1: 0.1, alpha: 0.7 });
      if (flowers && hash(key, 'f', i) > 0.42) {
        const pigment = hash(key, 'c', i) > 0.5 ? PIG.gold : PIG.white;
        for (let j = 0; j < 4; j++) {
          const a = j * Math.PI / 2 + i;
          H.dot(tx + 9 + Math.cos(a) * 3.8, ty - 7 + Math.sin(a) * 3.8, 2.65, pigment, 0.96);
        }
        H.dot(tx + 9, ty - 7, 2.15, PIG.umber, 0.9);
      }
    }
    H.shade(path, b.x0, bottom, b.x0, b.y0 + 40, 0.38);
  };
  if (!(cuts > 0)) {
    H.piece(path, color, { lead: 6, id: key, vary: 0.08, paint });
    return;
  }
  // a wide field is never one sheet: cut it into `cuts + 1` pieces along wavering ink lines,
  // each piece its own shade of the colour
  const lines = cached(`hcuts:${key}:${b.x0}:${b.x1}:${bottom}:${cuts}`, () => Array.from({ length: cuts }, (_, i) => {
    const x = b.x0 + ((i + 1) / (cuts + 1)) * (b.x1 - b.x0) + (hash(key, 'cx', i) - 0.5) * (b.x1 - b.x0) / (cuts + 1) * 0.5;
    const top = crestY(crest, x) - 30, lean = (hash(key, 'cl', i) - 0.5) * 0.9, bend = 16 + hash(key, 'cb', i) * 22;
    return Array.from({ length: 25 }, (_, k) => { const t = k / 24; return [x + lean * t * (bottom - top) + Math.sin(t * 3.2 + i * 1.7) * bend, lerp(top, bottom + 30, t)]; });
  }));
  const L = [[[b.x0 - 200, b.y0 - 200], [b.x0 - 200, bottom + 200]], ...lines.map(l => [[l[0][0], b.y0 - 200], ...l, [l[l.length - 1][0], bottom + 200]]), [[b.x1 + 200, b.y0 - 200], [b.x1 + 200, bottom + 200]]];
  for (let i = 0; i <= cuts; i++) {
    const cell = poly([...L[i], ...[...L[i + 1]].reverse()]);
    H.clip(cell, () => H.piece(path, color, { lead: 6, id: `${key}-${i}`, vary: 0.1, paint }));
  }
  H.clip(path, () => { for (const l of lines) H.leadLine(l, 5); });
}
const crestY = (crest, x) => {
  for (let i = 0; i < crest.length - 1; i++) {
    const [x0, y0] = crest[i], [x1, y1] = crest[i + 1];
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0 || 1));
  }
  return crest[x < crest[0][0] ? 0 : crest.length - 1][1];
};

/**
 * Water in bands of blue and white with painted wave lines, between x0 and x1 from y0
 * down to y1. `t` (stepped time) moves the wave lines and the white crests.
 */
export function water(H, x0, x1, y0, y1, { t = 0, color = PIG.sky, deep = PIG.cobalt, key = 'water', rows = 3 } = {}) {
  const h = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const top = y0 + r * h;
    const wave = k => top + Math.sin(k * 0.035 + r * 1.7 + t * 1.6) * h * 0.12;
    const crest = []; for (let xx = x0; xx <= x1 + 1; xx += (x1 - x0) / 12) crest.push([xx, wave(xx)]);
    const pts = [...crest, [x1, y1, 1], [x0, y1, 1]];
    H.piece(smooth(pts, true, 0.4), r % 2 ? deep : color, {
      lead: 5, id: `${key}-${r}`, vary: 0.06,
      paint: () => {
        for (let k = 0; k < 6; k++) {
          const wx = x0 + ((k + 0.3 + (r % 2) * 0.5 + t * 0.4) % 6) * ((x1 - x0) / 6);
          const wy = top + h * 0.45;
          H.trace([[wx - 26, wy + 3], [wx - 12, wy - 5], [wx, wy], [wx + 12, wy - 5], [wx + 26, wy + 3]], 2.4, { alpha: 0.6 });
        }
      },
    });
  }
}

/**
 * A tree as the miniatures paint it: a trunk that forks, and leaves like great palmettes, each its
 * own patch of green or olive with the veins drawn on. `sway` (stepped) leans the crown.
 */
export function tree(H, x, y, h, { key = 'tree', crown = [PIG.leaf, PIG.olive], trunk = PIG.umber, sway = 0, fruit = null } = {}) {
  const s = h / 100;
  const sw = (ly) => sway * (-ly) * s * 0.04;
  const trunkP = smooth([[x - 3.6 * s, y, 1], [x - 2.4 * s, y - 30 * s], [x - 9 * s + sw(-46), y - 48 * s], [x - 7 * s + sw(-50), y - 51 * s], [x + sw(-40), y - 40 * s], [x + 7 * s + sw(-50), y - 52 * s], [x + 9.4 * s + sw(-48), y - 49 * s], [x + 2.4 * s, y - 30 * s], [x + 3.6 * s, y, 1]], true, 0.4);
  H.piece(trunkP, trunk, { lead: 5, id: `${key}-trunk`, paint: () => { H.trace([[x - 1, y - 4 * s], [x - 0.5, y - 26 * s], [x - 5 * s, y - 44 * s]], 1.2 * s, { alpha: 0.55 }); H.shade(trunkP, x - 4 * s, y, x + 3 * s, y, 0.35); } });
  const leaves = [[-9, -64, -0.35, 15], [9, -64, 0.35, 15], [0, -82, 0, 20], [-21, -74, -0.8, 18], [21, -74, 0.8, 18], [-29, -55, -1.4, 16], [29, -55, 1.4, 16]];
  leaves.forEach(([lx, ly, a, r], k) => {
    const cx = x + lx * s + sw(ly), cy = y + ly * s, R = r * s;
    const c = Math.cos(a), si = Math.sin(a);
    // local u across the leaf, v along it from the stem (v < 0) to the tip, turned by a
    const P = (u, v) => [cx + u * c * R + v * si * R, cy + u * si * R - v * c * R];
    // a palmette: narrow at the stem, three lobes at the tip (local: v up along the leaf)
    const outline = [[0, -1.05, 1], [-0.55, -0.6], [-0.7, 0.1], [-0.62, 0.62], [-0.3, 0.55], [-0.24, 0.98], [0, 0.72], [0.24, 0.98], [0.3, 0.55], [0.62, 0.62], [0.7, 0.1], [0.55, -0.6]];
    const pts = outline.map(([u, v, hard]) => { const q = P(u, v); return hard ? [q[0], q[1], 1] : q; });
    const leaf = smooth(pts, true, 0.5);
    H.piece(leaf, crown[(k + (k > 4 ? 1 : 0)) % crown.length], {
      lead: 4.5, id: `${key}-leaf${k}`, vary: 0.14,
      paint: () => {
        H.trace([P(0, -0.9), P(0, -0.2), P(0, 0.6)], 0.09 * R, { w0: 0.8, w1: 0.2, alpha: 0.7 });
        for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) H.trace([P(0, -0.45 + j * 0.35), P(sd * 0.38, -0.2 + j * 0.4)], 0.06 * R, { w0: 0.8, w1: 0.1, alpha: 0.6 });
        const [ax, ay] = P(0, -1), [bx, by] = P(0, 0.9);
        H.shade(leaf, ax, ay, bx, by, 0.4);
      },
    });
  });
  if (fruit) [[-11, -78], [12, -80], [-20, -60], [21, -61], [0, -66]].forEach(([fx, fy], k) => H.piece(circle(x + fx * s + sw(fy), y + fy * s, 3.4 * s), fruit, { lead: 3, id: `${key}-fruit${k}`, paint: () => H.dot(x + fx * s + sw(fy) - 1 * s, y + fy * s - 1 * s, 0.8 * s, PIG.white, 0.6) }));
  return { box: { x: x - 36 * s, y: y - h, w: 72 * s, h } };
}

/**
 * A building of white and gold with painted masonry, a red or blue roof with painted
 * tiles, arched windows and a door. kind: 'house' | 'tower' | 'hall'. `lit` lights its windows
 * from inside (a lamp's colour), so it glows at night.
 */
export function building(H, x, y, w, h, { kind = 'house', wallC = PIG.white, roof = PIG.ruby, key = 'bld', lit = 0 } = {}) {
  const roofH = kind === 'tower' ? w * 0.9 : w * 0.55;
  const body = poly([[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y]]);
  H.piece(body, wallC, {
    lead: 5, id: `${key}-wall`, vary: 0.08,
    paint: () => {
      for (let yy = y - 14; yy > y - h; yy -= 14) H.trace([[x - w / 2 + 2, yy], [x + w / 2 - 2, yy]], 0.9, { w0: 1, w1: 1, alpha: 0.35 });
      H.shade(body, x + w / 2, y, x - w / 4, y - h, 0.3);
    },
  });
  if (kind === 'tower') {
    // crenellations
    const n = 3, cw = w / (2 * n - 1);
    for (let i = 0; i < n; i++) H.piece(poly([[x - w / 2 + i * 2 * cw, y - h], [x - w / 2 + i * 2 * cw, y - h - cw * 0.9], [x - w / 2 + (i * 2 + 1) * cw, y - h - cw * 0.9], [x - w / 2 + (i * 2 + 1) * cw, y - h]]), wallC, { lead: 4, id: `${key}-cren${i}` });
    H.piece(poly([[x - w * 0.32, y - h - cw * 0.9], [x, y - h - cw * 0.9 - roofH], [x + w * 0.32, y - h - cw * 0.9]]), roof, { lead: 5, id: `${key}-roof`, paint: () => roofTiles(H, x, y - h - cw * 0.9, w * 0.32, roofH) });
  } else {
    H.piece(poly([[x - w / 2 - w * 0.08, y - h], [x, y - h - roofH], [x + w / 2 + w * 0.08, y - h]]), roof, { lead: 5, id: `${key}-roof`, paint: () => roofTiles(H, x, y - h, w / 2 + w * 0.08, roofH) });
  }
  // windows and a door
  const win = (wx, wy, ww, wh, k) => {
    const p = smooth([[wx - ww / 2, wy + wh / 2, 1], [wx - ww / 2, wy - wh / 4], [wx, wy - wh / 2], [wx + ww / 2, wy - wh / 4], [wx + ww / 2, wy + wh / 2, 1]], true, 0.4);
    H.piece(p, lit > 0 ? PIG.gold : PIG.deep, { lead: 3.4, id: `${key}-win${k}` });
    if (lit > 0) H.lamp(wx, wy, ww * 2.2, lit, [1, 0.66, 0.3]);
  };
  const rows = Math.max(1, Math.floor((h - w * 0.5) / (w * 0.55)));
  for (let r = 0; r < rows; r++) win(x, y - h + w * 0.35 + r * w * 0.55, w * 0.26, w * 0.32, r);
  if (kind !== 'tower' || h > w * 2) H.piece(smooth([[x - w * 0.16, y, 1], [x - w * 0.16, y - w * 0.32], [x, y - w * 0.42], [x + w * 0.16, y - w * 0.32], [x + w * 0.16, y, 1]], true, 0.4), PIG.umber, { lead: 4, id: `${key}-door` });
  return { box: { x: x - w / 2, y: y - h - roofH, w, h: h + roofH } };
}
function roofTiles(H, x, base, half, rh) {
  for (let r = 1; r < 5; r++) {
    const yy = base - (rh * r) / 5, hw = half * (1 - r / 5);
    for (let k = -3; k <= 3; k++) {
      const tx = x + (k / 3.4) * hw;
      H.trace([[tx - hw * 0.14, yy], [tx, yy + rh * 0.08], [tx + hw * 0.14, yy]], 1.1, { w0: 0.6, w1: 0.6, alpha: 0.5 });
    }
  }
}

/** A walled town on a rise: towers and houses of white and gold with red and blue roofs. */
export function town(H, x, y, w, { key = 'town', lit = 0, bank = 0.16 } = {}) {
  const items = cached(`town:${key}:${w}`, () => {
    const out = []; const n = 6;
    for (let i = 0; i < n; i++) {
      const kind = i === 2 ? 'tower' : i === 4 ? 'tower' : 'house';
      const bw = kind === 'tower' ? w * 0.11 : w * (0.13 + hash(key, i) * 0.05);
      out.push({ dx: -w / 2 + (i + 0.5) * (w / n) + (hash(key, 'x', i) - 0.5) * w * 0.04, kind, bw, bh: kind === 'tower' ? w * 0.34 : w * (0.12 + hash(key, 'h', i) * 0.08), roof: hash(key, 'r', i) > 0.5 ? PIG.ruby : PIG.cobalt, wallC: hash(key, 'w', i) > 0.6 ? PIG.gold : PIG.white });
    }
    return out;
  });
  // A low terraced bank carries the ramparts over dips in the horizon.
  const depth = w * bank;
  if (depth > 0) {
    const ground = (u, v) => [x + w * u, y + depth * v];
    const bankEdge = [ground(-0.5, -0.1), ground(0.5, -0.1), ground(0.57, 0.66),
      ground(0.35, 0.86), ground(-0.13, 1), ground(-0.58, 0.82)];
    H.piece(poly(bankEdge), PIG.olive, { lead: 4, id: `${key}-bank` });
    H.piece(poly([ground(-0.05, 0), ground(0.005, 0), ground(0.06, 0.25),
      ground(0.065, 0.4), ground(0.01, 0.74), ground(0.015, 0.94), ground(-0.105, 0.97),
      ground(-0.075, 0.73), ground(0, 0.36)]), PIG.white, { lead: 2, id: `${key}-road` });
  }
  // the town wall
  H.piece(poly([[x - w / 2 - 10, y], [x - w / 2 - 10, y - w * 0.07], [x + w / 2 + 10, y - w * 0.07], [x + w / 2 + 10, y]]), PIG.white, { lead: 5, id: `${key}-wall`, paint: () => { for (let k = 0; k < 12; k++) H.trace([[x - w / 2 + (k / 12) * w, y - w * 0.07], [x - w / 2 + (k / 12) * w, y - w * 0.035]], 1.2, { alpha: 0.4 }); } });
  items.filter(b => b.kind !== 'tower').forEach((b, i) => building(H, x + b.dx, y - w * 0.07, b.bw, b.bh, { kind: b.kind, roof: b.roof, wallC: b.wallC, key: `${key}-${i}`, lit }));
  items.filter(b => b.kind === 'tower').forEach((b, i) => building(H, x + b.dx, y - w * 0.05, b.bw, b.bh, { kind: 'tower', roof: PIG.cobalt, key: `${key}-t${i}`, lit }));
  const half = Math.max(w / 2 + 10, depth > 0 ? 0.58 * w : 0);
  return { box: { x: x - half, y: y - w * 0.5, w: 2 * half, h: w * 0.5 + depth } };
}

/**
 * A ship: a hull of umber with painted planks, a mast and a square sail in the `sail` colour
 * with a painted emblem stripe. `rock` (stepped) tips it on the waves.
 */
export function ship(H, x, y, w, { key = 'ship', sail = PIG.white, stripe = PIG.ruby, rock = 0 } = {}) {
  H.group({ x, y, a: rock * 0.06 }, () => {
    const s = w / 100;
    const hull = smooth([[-50 * s, -14 * s, 1], [-34 * s, 4 * s], [30 * s, 4 * s], [50 * s, -16 * s, 1], [38 * s, -12 * s], [-40 * s, -10 * s]], true, 0.4);
    H.piece(hull, PIG.umber, { lead: 5, id: `${key}-hull`, paint: () => { for (let k = 0; k < 2; k++) H.trace([[-42 * s, (-6 + k * 5) * s], [0, (-3 + k * 5) * s], [42 * s, (-9 + k * 5) * s]], 1.2, { alpha: 0.6 }); } });
    H.piece(poly([[-1.6 * s, -12 * s], [-1.2 * s, -82 * s], [1.2 * s, -82 * s], [1.6 * s, -12 * s]]), PIG.umber, { lead: 3.6, id: `${key}-mast` });
    const sp = smooth([[-26 * s, -74 * s, 1], [26 * s, -74 * s, 1], [30 * s, -48 * s], [24 * s, -22 * s, 1], [-24 * s, -22 * s, 1], [-30 * s, -48 * s]], true, 0.35);
    H.piece(sp, sail, { lead: 5, id: `${key}-sail`, paint: () => { H.shade(sp, -30 * s, -48 * s, 10 * s, -48 * s, 0.3); } });
    H.piece(poly([[-27 * s, -56 * s], [27 * s, -56 * s], [27.6 * s, -46 * s], [-27.6 * s, -46 * s]]), stripe, { lead: 4, id: `${key}-stripe` });
    H.piece(poly([[-1.5 * s, -82 * s], [14 * s, -88 * s], [-1.5 * s, -93 * s]]), PIG.ruby, { lead: 3, id: `${key}-flag` });
  });
  return { box: { x: x - w / 2, y: y - w * 0.95, w, h: w * 0.95 } };
}

/** A post mill on its mound: a white body with a red roof, four lattice sails turned by `turn` (radians, stepped). */
export function mill(H, x, y, h, { key = 'mill', turn = 0 } = {}) {
  const s = h / 100;
  H.piece(poly([[x - 4 * s, y], [x - 2 * s, y - 40 * s], [x + 2 * s, y - 40 * s], [x + 4 * s, y]]), PIG.umber, { lead: 4, id: `${key}-post` });
  const body = poly([[x - 13 * s, y - 34 * s], [x - 13 * s, y - 62 * s], [x + 13 * s, y - 62 * s], [x + 13 * s, y - 34 * s]]);
  H.piece(body, PIG.white, { lead: 5, id: `${key}-body`, paint: () => { for (let k = 1; k < 4; k++) H.trace([[x - 12 * s, y - (34 + k * 7) * s], [x + 12 * s, y - (34 + k * 7) * s]], 0.8 * s, { alpha: 0.4 }); H.shade(body, x + 13 * s, y, x - 5 * s, y, 0.3); } });
  H.piece(poly([[x - 16 * s, y - 62 * s], [x, y - 76 * s], [x + 16 * s, y - 62 * s]]), PIG.ruby, { lead: 5, id: `${key}-roof` });
  const hx = x, hy = y - 56 * s;
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * Math.PI) / 2;
    const c = Math.cos(a), si = Math.sin(a);
    const p = (along, across) => [hx + c * along * s - si * across * s, hy + si * along * s + c * across * s];
    const sail = poly([p(6, -1.4), p(46, -1.4), p(46, 8.5), p(12, 8.5)]);
    H.piece(sail, PIG.white, { lead: 3.6, id: `${key}-sail${k}`, paint: () => { for (let j = 0; j < 4; j++) H.trace([p(14 + j * 9, -1), p(14 + j * 9, 8)], 0.7 * s, { alpha: 0.6 }); H.trace([p(12, 4), p(46, 4)], 0.7 * s, { alpha: 0.6 }); } });
  }
  H.piece(circle(hx, hy, 3.2 * s), PIG.gold, { lead: 3, id: `${key}-hub` });
  return { box: { x: x - 50 * s, y: y - 104 * s, w: 100 * s, h: 104 * s } };
}

/** The sun: a gold disc with a ring of rays cut as alternating gold and white wedges. */
export function sun(H, x, y, r, { key = 'sun', turn = 0, rays = 16 } = {}) {
  for (let k = 0; k < rays; k++) {
    const a = turn + (k / rays) * TAU, b = a + (TAU / rays) * 0.5, m = (a + b) / 2;
    const p = poly([[x + Math.cos(a) * r * 1.06, y + Math.sin(a) * r * 1.06], [x + Math.cos(m) * r * 1.62, y + Math.sin(m) * r * 1.62], [x + Math.cos(b) * r * 1.06, y + Math.sin(b) * r * 1.06]]);
    H.piece(p, k % 2 ? PIG.gold : PIG.amber, { lead: 4, id: `${key}-ray${k}` });
  }
  const d = circle(x, y, r);
  H.piece(d, PIG.gold, { lead: 6, id: `${key}-disc`, paint: () => { H.shade(d, x + r, y + r, x - r * 0.3, y - r * 0.3, 0.25); H.trace(Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * TAU) * r * 0.72, y + Math.sin((i / 12) * TAU) * r * 0.72]), r * 0.05, { w0: 1, w1: 1, alpha: 0.4 }); } });
  return { box: { x: x - r * 1.6, y: y - r * 1.6, w: r * 3.2, h: r * 3.2 } };
}
/** A white crescent moon. */
export function moon(H, x, y, r, { key = 'moon' } = {}) {
  const p = new Path2D(); p.arc(x, y, r, -Math.PI * 0.62, Math.PI * 0.62, true); p.arc(x + r * 0.42, y, r * 0.82, Math.PI * 0.6, -Math.PI * 0.6, false); p.closePath();
  H.piece(p, PIG.white, { lead: 5, id: key, paint: () => H.shade(p, x - r, y, x, y, 0.3) });
}
/** A five-pointed star of gold. */
export function star(H, x, y, r, { key = 'star', color = PIG.gold } = {}) {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  H.piece(poly(pts), color, { lead: 3.4, id: key });
}
/** A cloud: three white lobes on a flat base. */
export function cloud(H, x, y, w, { key = 'cloud' } = {}) {
  const p = smooth([[x - w / 2, y, 1], [x - w * 0.42, y - w * 0.16], [x - w * 0.2, y - w * 0.22], [x - w * 0.05, y - w * 0.34], [x + w * 0.18, y - w * 0.3], [x + w * 0.3, y - w * 0.18], [x + w * 0.46, y - w * 0.12], [x + w / 2, y, 1]], true, 0.5);
  H.piece(p, PIG.white, { lead: 4, id: key, paint: () => { H.trace([[x - w * 0.3, y - w * 0.08], [x - w * 0.08, y - w * 0.18], [x + w * 0.12, y - w * 0.1]], w * 0.02, { alpha: 0.45 }); H.shade(p, x, y, x, y - w * 0.3, 0.3); } });
}
/** A bird in flight (wings up or down by `flap`, stepped). */
export function bird(H, x, y, w, { key = 'bird', flap = 0, color = PIG.white, face = 1 } = {}) {
  const s = w / 40, up = flap % 2 === 0;
  const L = pts => pts.map(([a, b]) => [x + a * s * face, y + b * s]);
  H.piece(smooth(L([[-12, 0], [-4, -3], [8, -3], [16, -1], [10, 2], [-6, 3]])), color, { lead: 3, id: `${key}-body`, paint: () => H.dot(...L([[12, -1.5]])[0], 0.9 * s) });
  H.piece(smooth(L(up ? [[-3, -2], [-8, -16], [6, -22], [4, -2]] : [[-3, 1], [-12, 12], [2, 14], [4, 1]])), mix(color, PIG.sky, 0.25), { lead: 3, id: `${key}-wing` });
}
/** A sheep: a white fleece with painted curls, dark head and legs. */
export function sheep(H, x, y, w, { key = 'sheep', face = 1, graze = 0 } = {}) {
  const s = w / 40;
  const L = pts => pts.map(([a, b]) => [x + a * s * face, y + b * s]);
  for (const lx of [-11, -5, 6, 12]) H.piece(poly(L([[lx - 1.4, -7], [lx + 1.4, -7], [lx + 1.2, 0], [lx - 1.2, 0]])), PIG.umber, { lead: 2.6, id: `${key}-leg${lx}` });
  const body = smooth(L([[-17, -12], [-14, -21], [-4, -24], [8, -23], [17, -18], [18, -10], [10, -6], [-12, -6]]));
  H.piece(body, PIG.white, { lead: 4, id: `${key}-fleece`, paint: () => { for (let k = 0; k < 7; k++) { const [cx, cy] = L([[-12 + k * 4.4, -14 - (k % 2) * 4]])[0]; H.trace([[cx - 2 * s, cy], [cx, cy - 2 * s], [cx + 2 * s, cy]], 0.8 * s, { alpha: 0.5 }); } } });
  H.piece(smooth(L(graze ? [[15, -16], [22, -10], [24, -5], [19, -6], [14, -11]] : [[15, -19], [22, -22], [25, -17], [20, -14], [15, -14]])), PIG.umber, { lead: 3, id: `${key}-head` });
}

// ---------------------------------------------------------------- emblems

/**
 * A small painted picture for a step, a petal or a wheel, centred at (x, y) and about r in
 * radius. name: one of EMBLEMS. t: stepped time for the ones that move.
 */
export const EMBLEMS = ['sun', 'moon', 'star', 'tree', 'sprout', 'sheaf', 'house', 'tower', 'ship', 'wheel', 'key', 'book', 'bell', 'lamp', 'hourglass', 'fish', 'bird', 'bee', 'heart', 'drop', 'flame', 'hill'];
export function emblem(H, name, x, y, r, { key = `em-${name}`, t = 0 } = {}) {
  const s = r / 50;
  const P = pts => pts.map(([a, b, c]) => (c ? [x + a * s, y + b * s, 1] : [x + a * s, y + b * s]));
  const pc = (pts, color, id, o = {}) => H.piece(smooth(P(pts), o.closed ?? true, o.k ?? 0.5), color, { lead: o.lead ?? 4, id: `${key}-${id}`, paint: o.paint });
  const pl = (pts, color, id, o = {}) => H.piece(poly(P(pts)), color, { lead: o.lead ?? 4, id: `${key}-${id}`, paint: o.paint });
  const tr = (pts, w, o = {}) => H.trace(P(pts), w * s, o);
  switch (name) {
    case 'sun': sun(H, x, y, 24 * s, { key, turn: t * 0.2, rays: 12 }); break;
    case 'moon': moon(H, x, y, 34 * s, { key }); star(H, x - 22 * s, y - 20 * s, 7 * s, { key: `${key}-s` }); break;
    case 'star': star(H, x, y, 40 * s, { key }); break;
    case 'tree': tree(H, x, y + 44 * s, 90 * s, { key, fruit: PIG.ruby }); break;
    case 'sprout':
      pc([[-30, 40, 1], [-26, 26], [0, 20], [26, 26], [30, 40, 1]], PIG.umber, 'soil', { paint: () => tr([[-20, 32], [-8, 30], [6, 33], [20, 30]], 1.6, { alpha: 0.5 }) });
      pl([[-2, 22], [-1.5, -10], [1.5, -10], [2, 22]], PIG.leaf, 'stem');
      pc([[0, -6, 1], [-14, -22], [-30, -18], [-20, -6], [-4, -2]], PIG.leaf, 'leafL', { paint: () => tr([[-2, -5], [-22, -15]], 1.2, { alpha: 0.6 }) });
      pc([[0, -12, 1], [12, -32], [30, -30], [22, -14], [4, -8]], PIG.olive, 'leafR', { paint: () => tr([[2, -11], [22, -26]], 1.2, { alpha: 0.6 }) });
      break;
    case 'sheaf':
      for (let k = -3; k <= 3; k++) pl([[k * 4 - 1.4, 40], [k * 7 - 1, -12], [k * 7 + 1, -12], [k * 4 + 1.4, 40]], PIG.gold, `stalk${k}`, { lead: 2.6 });
      for (let k = -3; k <= 3; k++) pc([[k * 7, -10], [k * 8 - 5, -26], [k * 8.6, -40], [k * 8 + 5, -26]], k % 2 ? PIG.gold : PIG.amber, `ear${k}`, { lead: 3, paint: () => { for (let j = 0; j < 3; j++) tr([[k * 8 - 3, -16 - j * 7], [k * 8 + 3, -16 - j * 7]], 1, { alpha: 0.5 }); } });
      pl([[-16, 8], [16, 8], [16, 15], [-16, 15]], PIG.ruby, 'band');
      break;
    case 'house': building(H, x, y + 36 * s, 62 * s, 44 * s, { kind: 'house', key }); break;
    case 'tower': building(H, x, y + 44 * s, 34 * s, 64 * s, { kind: 'tower', key, roof: PIG.cobalt }); break;
    case 'ship': water(H, x - 46 * s, x + 46 * s, y + 18 * s, y + 46 * s, { t, key: `${key}-w`, rows: 2 }); ship(H, x, y + 22 * s, 80 * s, { key, rock: Math.sin(t * 2) }); break;
    case 'wheel': {
      const teeth = 12, a0 = t * 0.4;
      const pts = [];
      for (let k = 0; k < teeth * 2; k++) { const a = a0 + (k / (teeth * 2)) * TAU; const rr = k % 2 ? 34 : 42; pts.push([Math.cos(a - 0.12) * rr, Math.sin(a - 0.12) * rr, 1], [Math.cos(a + 0.12) * rr, Math.sin(a + 0.12) * rr, 1]); }
      H.piece(poly(P(pts)), PIG.gold, { lead: 4, id: `${key}-rim`, paint: () => H.shade(poly(P(pts)), x + 40 * s, y + 40 * s, x - 10 * s, y - 10 * s, 0.35) });
      for (let k = 0; k < 6; k++) { const a = a0 + (k / 6) * TAU + 0.26; H.piece(circle(x + Math.cos(a) * 21 * s, y + Math.sin(a) * 21 * s, 7 * s), PIG.deep, { lead: 3, id: `${key}-hole${k}` }); }
      H.piece(circle(x, y, 9 * s), PIG.ruby, { lead: 4, id: `${key}-hub` });
      break;
    }
    case 'key':
      H.piece(ring(x - 22 * s, y, 9 * s, 18 * s), PIG.gold, { lead: 4, id: `${key}-bow` });
      pl([[-5, -4], [40, -4], [40, 4], [-5, 4]], PIG.gold, 'shank');
      pl([[24, 4], [30, 4], [30, 18], [24, 18]], PIG.amber, 'bit1');
      pl([[33, 4], [40, 4], [40, 13], [33, 13]], PIG.amber, 'bit2');
      break;
    case 'book':
      pc([[-38, -26, 1], [0, -20], [38, -26, 1], [38, 28, 1], [0, 34], [-38, 28, 1]], PIG.white, 'pages', { k: 0.3, paint: () => { for (let k = 0; k < 5; k++) { tr([[-30, -12 + k * 8], [-6, -8 + k * 8]], 1.2, { alpha: 0.55 }); tr([[6, -8 + k * 8], [30, -12 + k * 8]], 1.2, { alpha: 0.55 }); } } });
      pl([[-1.6, -20], [1.6, -20], [1.6, 34], [-1.6, 34]], PIG.ruby, 'spine', { lead: 3 });
      pc([[-42, 28, 1], [0, 36], [42, 28, 1], [42, 34, 1], [0, 42], [-42, 34, 1]], PIG.ruby, 'cover', { k: 0.3 });
      break;
    case 'bell': {
      const b = [[-30, 30, 1], [-24, 16], [-20, -14], [-12, -30], [0, -34], [12, -30], [20, -14], [24, 16], [30, 30, 1]];
      H.group({ x, y: y - 36 * s, a: Math.sin(t * 3) * 0.12 }, () => {
        const pts = b.map(([a, c, h]) => (h ? [a * s, (c + 36) * s, 1] : [a * s, (c + 36) * s]));
        H.piece(smooth(pts), PIG.gold, { lead: 5, id: `${key}-body`, paint: () => { H.shade(smooth(pts), -30 * s, 0, 10 * s, 0, 0.4); H.trace([[-26 * s, 56 * s], [26 * s, 56 * s]], 1.6 * s, { alpha: 0.5 }); } });
        H.piece(circle(0, 70 * s, 6 * s), PIG.umber, { lead: 3, id: `${key}-clapper` });
      });
      H.piece(ring(x, y - 40 * s, 3 * s, 8 * s), PIG.umber, { lead: 3, id: `${key}-loop` });
      break;
    }
    case 'lamp':
      pc([[-26, 22, 1], [-34, 10], [-14, 2], [22, 2], [36, 6], [26, 22, 1]], PIG.amber, 'body', { paint: () => H.shade(smooth(P([[-26, 22], [-34, 10], [-14, 2], [22, 2], [36, 6], [26, 22]])), x, y + 22 * s, x, y, 0.35) });
      pc([[-4, 2], [-8, -14], [0, -36], [8, -14], [4, 2]], PIG.gold, 'flame', { paint: () => tr([[0, -2], [0, -22]], 2.2, { color: PIG.white, alpha: 0.7 }) });
      H.lamp(x, y - 14 * s, 60 * s, 0.6, [1, 0.7, 0.35]);
      break;
    case 'hourglass':
      pl([[-30, -40], [30, -40], [30, -33], [-30, -33]], PIG.umber, 'top');
      pl([[-30, 33], [30, 33], [30, 40], [-30, 40]], PIG.umber, 'base');
      pc([[-22, -33, 1], [22, -33, 1], [4, 0], [22, 33, 1], [-22, 33, 1], [-4, 0]], PIG.white, 'glass', { k: 0.2 });
      pc([[-14, -22 + clamp(t * 0.1) * 18, 1], [14, -22 + clamp(t * 0.1) * 18, 1], [2, -2]], PIG.gold, 'sandT', { k: 0.2 });
      pc([[-18, 32, 1], [0, 32 - 12 - clamp(t * 0.1) * 10], [18, 32, 1]], PIG.gold, 'sandB', { k: 0.3 });
      break;
    case 'fish':
      pc([[-36, 0], [-14, -16], [16, -12], [30, 0], [16, 12], [-14, 14]], PIG.sky, 'body', { paint: () => { H.dot(x + 20 * s, y - 3 * s, 2.2 * s); for (let k = 0; k < 4; k++) tr([[-14 + k * 8, -6], [-10 + k * 8, 0], [-14 + k * 8, 6]], 1, { alpha: 0.5 }); } });
      pl([[-34, 0], [-48, -14], [-46, 14]], PIG.cobalt, 'tail');
      break;
    case 'bird': {
      // a dove on a twig (the little flying bird() is for skies); the head turns with t
      tr([[-38, 30], [-8, 26], [20, 28], [42, 24]], 4.4, { w0: 0.9, w1: 0.4, color: PIG.umber, alpha: 1 });
      pc([[34, 25, 1], [40, 14], [48, 18], [42, 28]], PIG.leaf, 'leaf', { lead: 3 });
      pl([[-18, 2], [-46, -7], [-49, 3], [-45, 13], [-18, 12]], PIG.cobalt, 'tail', { paint: () => { tr([[-20, 5], [-46, -2]], 1, { alpha: 0.5 }); tr([[-20, 9], [-46, 8]], 1, { alpha: 0.5 }); } });
      const body = smooth(P([[-24, 6, 1], [-10, -8], [8, -10], [20, -4], [22, 8], [12, 18], [-6, 18]]), true, 0.5);
      H.piece(body, PIG.white, { lead: 5, id: `${key}-body`, paint: () => H.shade(body, x, y + 18 * s, x, y - 6 * s, 0.35) });
      pc([[-16, 3, 1], [-2, -5], [12, -3], [14, 5], [2, 12], [-10, 10]], PIG.sky, 'wing', { paint: () => { for (let k = 0; k < 3; k++) tr([[10 - k * 2, -1 + k * 4], [-12 + k * 2, 4 + k * 2]], 1.1, { alpha: 0.55 }); } });
      for (const fx of [2, 10]) tr([[fx, 17], [fx - 1, 26]], 1.8, { w0: 1, w1: 0.7, color: PIG.ruby, alpha: 1 });
      const nod = (Math.floor(t * 2) % 2) * 2;
      H.piece(circle(x + 20 * s, y - (13 - nod) * s, 10 * s), PIG.white, { lead: 5, id: `${key}-head` });
      pl([[28, -17 + nod], [38, -12 + nod], [28, -9 + nod]], PIG.amber, 'beak', { lead: 3 });
      H.dot(x + 23 * s, y - (15 - nod) * s, 2 * s);
      break;
    }
    case 'bee':
      // amber, not gold: a gold bee vanishes on a gold ground
      pc([[-6, -10], [-22, -38], [0, -42], [4, -12]], mix(PIG.white, PIG.sky, 0.35), 'wingL', { lead: 3, paint: () => tr([[-2, -12], [-12, -34]], 0.9, { alpha: 0.45 }) });
      pc([[4, -10], [10, -40], [30, -32], [10, -8]], mix(PIG.white, PIG.sky, 0.35), 'wingR', { lead: 3, paint: () => tr([[6, -12], [16, -32]], 0.9, { alpha: 0.45 }) });
      pc([[-30, 0, 1], [-14, -15], [14, -15], [28, 0], [14, 15], [-14, 15]], PIG.amber, 'body', { lead: 5, paint: () => { for (let k = -1; k <= 1; k++) tr([[k * 10, -15], [k * 10 + 2, 15]], 5, { w0: 0.8, w1: 0.8, alpha: 0.9 }); } });
      H.piece(circle(x + 31 * s, y - 2 * s, 8 * s), PIG.umber, { lead: 3, id: `${key}-head` });
      tr([[34, -8], [40, -20], [46, -22]], 1.2, { alpha: 0.8 });
      break;
    case 'heart': pc([[0, 36, 1], [-34, 4], [-30, -22], [-12, -28], [0, -14, 1], [12, -28], [30, -22], [34, 4]], PIG.ruby, 'heart', { paint: () => H.scrape(P([[-22, -14], [-14, -20]]), 3 * s, PIG.ruby) }); break;
    case 'drop': pc([[0, -42, 1], [-24, 4], [-20, 26], [0, 36], [20, 26], [24, 4]], PIG.sky, 'drop', { paint: () => H.scrape(P([[-10, 6], [-8, 18]]), 4 * s, PIG.white) }); break;
    case 'flame':
      pc([[0, -44, 1], [-24, -2], [-22, 24], [0, 36], [22, 24], [26, -4], [10, -16]], PIG.amber, 'outer');
      pc([[0, -14, 1], [-10, 8], [-8, 22], [0, 28], [8, 22], [10, 6]], PIG.gold, 'inner');
      break;
    case 'hill':
      pc([[-44, 36, 1], [-18, -18], [0, -30], [20, -10], [44, 36, 1]], PIG.leaf, 'hill', { paint: () => tr([[-30, 20], [-10, 8], [10, 16]], 1.4, { alpha: 0.5 }) });
      pc([[-8, -30, 1], [0, -40], [8, -30, 1]], PIG.white, 'snow');
      break;
    default: star(H, x, y, 30 * s, { key });
  }
}

// ---------------------------------------------------------------- letters

/**
 * A banderole: a white scroll with a roll at each end around set text T (setText),
 * the letters painted on it in near-black grisaille, the accent words in red paint. Returns its
 * outline: {pts, x0, x1, y0, y1}.
 */
