/**
 * double-exposure subjects: the silhouettes of the first exposure. Each is a figure seen against a
 * bright sky, drawn as one closed outline in its own units and placed by its feet (or, for a bust,
 * by the bottom of the frame) at (x, y) with height `h` px, facing right unless `flip`.
 *
 * Every subject lives: a bust breathes, lifts its chin and loses strands of hair to the wind; a
 * stag breathes, turns an ear and raises its head; a wolf fills its chest and howls; a crane beats
 * its wings with the tips lagging. Poses are pure functions of time and the subject's seed.
 *
 * `outline(kind, o, time)` returns `{ path, box, parts }` in frame pixels (Path2D, nonzero, every
 * part wound the same way so overlaps unite); `silhouette(g, S, o)` paints it into the first
 * exposure: a dark figure whose edge the bright sky wraps a little.
 */
import { TAU, clamp, lerp, wobble, random } from './film.js';

// ---------------------------------------------------------------- outline helpers

/** A smooth closed (or open) path through points [x, y] (sharp corner where p[2] is 1). */
export function smoothPath(P, pts, closed = true, t = 1) {
  const n = pts.length; if (n < 2) return P;
  const at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  P.moveTo(pts[0][0], pts[0][1]);
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = t / 6;
    let c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    let c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    if (p1[2]) c1 = [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3];
    if (p2[2]) c2 = [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3];
    P.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
/** Signed area (positive = clockwise in screen space). */
const area = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/** The points made clockwise, so overlapping parts unite under the nonzero rule. */
const cw = pts => (area(pts) < 0 ? pts.slice().reverse() : pts);
/** Rotates points about (cx, cy). */
const rot = (pts, a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y, k]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, k]); };
/** A tapering band along a polyline (antlers, legs, strands): widths from w0 to w1. */
function band(line, w0, w1, round = true) {
  const L = [], R = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = lerp(w0, w1, i / (line.length - 1)) / 2;
    L.push([line[i][0] - dy * w, line[i][1] + dx * w]); R.push([line[i][0] + dy * w, line[i][1] - dx * w]);
  }
  const pts = [...L, ...R.reverse()];
  if (!round) pts.forEach(p => (p[2] = 1));
  return pts;
}
/** A quadratic curve sampled as a polyline. */
function curve(a, c, b, n = 10) { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } return out; }

// ---------------------------------------------------------------- the subjects, in their own units

/**
 * A head-and-shoulders profile, facing right. Units: the head from crown to chin is 100; the bust
 * stands on y = 215 (the bottom of the picture). `hair`: 'bun' (hair gathered low with strands
 * loose to the wind) or 'short'. Pivot of the head at the neck (40, 112).
 */
function bust(time, { seed = 'bust', hair = 'bun', breathe = 1, lift = 0, wind = 1 } = {}) {
  const br = Math.sin(time * TAU / 4.6 + random(seed, 1) * 6) * 0.5 + 0.5;
  const sway = wobble(`${seed}:sway`, time * 0.35) * 0.012;
  const tilt = -lift * 0.07 + sway; // negative: chin up
  const face = [
    [70, 13], [77, 21], [81.5, 31], [84, 40.5], [82.5, 46.2], [85.5, 53], [90.5, 60.5], [94.4, 65.2], [93.2, 67.8], [89.8, 69.3], [86.4, 70.2],
    [87.4, 73], [89.2, 76.1], [88.4, 77.4], [86, 78.6], [88, 80.9], [87.6, 83.4], [83.6, 86.2], [85.6, 91.4], [85.2, 96.2], [80.4, 100.6], [71, 102.4],
    [63, 104.5], [58.5, 109], [57.3, 121], [58.6, 136], [52, 140], [30, 140], [16, 128], [15.6, 112], [17, 101],
  ];
  // the skull behind the face, under the hair
  const head = cw(face.concat([[10, 86], [3, 66], [2, 44], [10, 22], [26, 6], [46, 0], [62, 4]]));
  const hairPts = hair === 'bun'
    ? [[71, 12.5], [66, 5], [55, 0], [40, -1.5], [26, 2], [13, 10], [4, 22], [-0.5, 36], [-1.5, 45], [-9, 44.5], [-19.5, 47.5], [-26.5, 55.5], [-28, 65.5], [-23.5, 74.5], [-14, 79], [-4.5, 77.5], [2, 82], [9, 92], [16.5, 100], [30, 84], [42, 60], [56, 32]]
    : [[72, 14], [70, 6], [60, -1], [44, -4], [28, -1], [14, 7], [4, 20], [0, 36], [1, 56], [6, 76], [12, 92], [17, 101], [32, 80], [44, 56], [58, 30]];
  const hairS = cw(hairPts);
  // the bust: neck into shoulders and chest, back sloping down; breathing lifts it
  const up = -br * 1.6 * breathe;
  const bustPts = cw([[56.6, 118], [58, 133], [61.5, 143], [70, 151 + up], [82, 162 + up], [91, 178 + up], [95.5, 198 + up], [97, 216], [-74, 216], [-73.5, 196 + up], [-70, 180 + up], [-61, 167 + up], [-44, 158 + up], [-24, 150 + up], [-6, 142 + up * 0.5], [8, 134], [13.5, 122], [15.5, 108], [40, 104]]);
  const pivot = [40, 112];
  const parts = [rot(head, tilt, ...pivot), rot(hairS, tilt, ...pivot), bustPts];
  // a few wisps loose from the bun and the nape, curling in the wind
  const strands = [];
  if (hair === 'bun') {
    const roots = [];
    roots.forEach(([rx, ry, len, w], i) => {
      const R = k => random(`${seed}:wisp`, i * 7 + k);
      const ph = time * (1.1 + R(1) * 0.7) + R(2) * 9, gust = wind * (wobble(`${seed}:gust`, time * 0.5 + i * 0.4) * 0.5 + 0.5);
      const a = Math.PI * (0.62 + R(3) * 0.18) + gust * 0.25 + Math.sin(ph) * 0.1 * wind;
      const mid = [rx + Math.cos(a) * len * 0.55 - 1.5, ry + Math.sin(a) * len * 0.55 + Math.sin(ph * 1.4) * 1.2 * wind];
      const end = [rx + Math.cos(a + 0.5 + Math.sin(ph * 0.9) * 0.25 * wind) * len, ry + Math.sin(a + 0.5) * len];
      strands.push(rot(band(curve([rx + 2, ry - 1], mid, end, 10), w, 0.25), tilt, ...pivot));
    });
  }
  return { parts: parts.concat(strands), box: [-76, -4, 175, 220], anchor: [11, 216], unit: 220 };
}

/** An ellipse as points (for building bodies out of masses). */
function oval(cx, cy, rx, ry, a = 0, n = 30) {
  const c = Math.cos(a), s = Math.sin(a), out = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU, x = Math.cos(t) * rx, y = Math.sin(t) * ry; out.push([cx + x * c - y * s, cy + x * s + y * c]); }
  return cw(out);
}
/** A limb: a band through points [x, y, width] with round ends, so limbs join their bodies softly. */
function limb(line) {
  const L = [], R = [], n = line.length;
  const dir = i => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
  for (let i = 0; i < n; i++) { const [dx, dy] = dir(i), w = line[i][2] / 2; L.push([line[i][0] - dy * w, line[i][1] + dx * w]); R.push([line[i][0] + dy * w, line[i][1] - dx * w]); }
  const cap = (i, sgn) => { const [dx, dy] = dir(i), w = line[i][2] / 2, a0 = Math.atan2(dx, -dy), out = []; for (let k = 1; k < 6; k++) { const a = a0 + sgn * (k / 6) * Math.PI; out.push([line[i][0] + Math.cos(a) * w, line[i][1] + Math.sin(a) * w]); } return out; };
  return cw([...L, ...cap(n - 1, -1), ...R.reverse(), ...cap(0, -1)]);
}
/** A hoof: a small wedge, toe forward (right), standing on the ground at x. */
const hoof = (x, s = 1) => cw([[x - 3 * s, -3.4 * s], [x + 2.6 * s, -2.8 * s], [x + 4.4 * s, 0, 1], [x - 3.2 * s, 0, 1]]);

/**
 * A red deer stag standing alert, facing right. Units: ground at y = 0, withers at about 104.
 * Built as a draughtsman builds one: the masses of chest and haunch, a neck thick with the rut's
 * mane, four jointed legs (the hind ones with the backward point of the hock) and antlers with
 * brow, bez and trez tines and a crown. `lift` raises the head; it breathes and flicks an ear.
 */
function stag(time, { seed = 'stag', lift = 0, breathe = 1 } = {}) {
  const br = (Math.sin(time * TAU / 3.4 + random(seed, 2) * 6) * 0.5 + 0.5) * breathe;
  const flick = Math.max(0, Math.sin(time * 1.3 + random(seed, 5) * 6)) ** 30;
  const look = lift * 0.2 + wobble(`${seed}:head`, time * 0.22) * 0.035;
  const tail = Math.max(0, Math.sin(time * 2.1 + 1)) ** 40;
  const parts = [];
  // the far legs first (they sit behind in the same dark)
  parts.push(limb([[16, -66, 13], [17, -48, 8.6], [18, -32, 7.2], [18.4, -12, 4.8], [19.4, -5, 5.6], [20, -1.5, 5]]), hoof(20.5, 0.95));
  parts.push(limb([[-34, -80, 24], [-40, -60, 15.5], [-49, -39.5, 7.6], [-46.5, -20, 5.2], [-43.6, -6, 5.8], [-42.8, -1.5, 5]]), hoof(-42.5, 0.95), cw([[-49, -45], [-53.2, -39.5], [-48, -34]]));
  // the masses: chest, haunch, the back between them, the withers
  parts.push(oval(16, -80 - br * 0.5, 31, 23.5 + br * 0.7, -0.05), oval(-44, -82, 22, 20.5, 0.15), oval(21, -97, 15, 8, -0.1));
  parts.push(cw([[-46, -101.5], [-14, -99], [18, -103.5], [19, -60 + br * 0.3], [-10, -57.5 + br * 0.5], [-39, -63]]));
  parts.push(cw([[-64, -95], [-67.5 - tail, -91 - tail * 3], [-68 - tail * 2, -84 - tail * 4], [-65.5, -82.5], [-63, -88]]));
  // the near legs
  parts.push(limb([[32, -70, 15], [33, -50, 10], [34, -33, 8], [34.2, -29, 7], [34.6, -12, 5.2], [35.6, -5, 6], [36.2, -1.5, 5.2]]), hoof(36.6));
  parts.push(limb([[-42, -86, 30], [-50.5, -62, 20], [-60, -38.5, 8.4], [-57, -20, 5.6], [-54, -6, 6], [-53.2, -1.5, 5.2]]), hoof(-52.8), cw([[-59.5, -45], [-64.5, -38.5], [-58.5, -32.5]]));
  // neck, mane, head, ear and antlers turn together about the base of the neck
  const head = [];
  head.push(limb([[28, -88, 36], [42, -108, 28.5], [55, -124, 21.5], [61, -131, 19]]));
  // the rut's mane thickens the throat
  head.push(oval(45, -102, 15, 9.5, -0.96, 20));
  const H0 = [58, -136], hk = 1.0, HP = ([x, y]) => [H0[0] + (x - 52) * hk, H0[1] + (y + 150) * hk];
  head.push(cw([[52, -150], [59, -156], [66, -155], [74, -151.5], [82, -147.5], [87.5, -145], [90.6, -142.6], [91.6, -139.4], [90.4, -136.6], [87.4, -135], [84, -133.8], [78, -131.4], [71, -129.6], [64, -131.5], [57.5, -137], [54, -143]].map(HP)));
  head.push(rot(cw([[67, -139], [61, -146], [53, -151.5], [47, -152], [50.5, -146.5], [57, -138]]), -flick * 0.5, 63, -139));
  const antler = (turn, s, dx, dy) => {
    const B = [68, -143];
    const T = ([x, y]) => { const c = Math.cos(turn), sn = Math.sin(turn), lx = (x - B[0]) * s, ly = (y - B[1]) * s; return [B[0] + dx + lx * c - ly * sn, B[1] + dy + lx * sn + ly * c]; };
    const beam = [[68, -148], [64, -160], [57, -173], [51.5, -187], [49.5, -201], [51, -214], [56, -224]].map(([x, y]) => [x, y + 5]);
    const out = [limb(beam.map((p, i) => { const q = T(p); return [q[0], q[1], lerp(5.8, 2.8, i / (beam.length - 1)) * s]; }))];
    const tine = (from, len, a0, a1, w) => {
      const p = T(from), pts = [];
      for (let k = 0; k <= 5; k++) { const t = k / 5, a = lerp(a0, a1, t) + turn; pts.push([p[0] + Math.cos(a) * len * s * t, p[1] + Math.sin(a) * len * s * t, lerp(w, 1.1, t) * s]); }
      out.push(limb(pts));
    };
    tine([67, -147], 19, -0.15, -0.7, 4.2);
    tine([65.2, -153.5], 12, -0.3, -0.75, 3.4);
    tine([52.2, -179], 13, -0.45, -0.95, 3.3);
    tine([50.5, -206], 10, -2.25, -2.0, 2.8);
    tine([53, -212], 10, -1.6, -1.4, 2.8);
    tine([54.5, -214.5], 8.5, -0.85, -1.05, 2.6);
    return out;
  };
  head.push(...antler(0.34, 0.93, -2, 1.5), ...antler(0, 1, 0, 0));
  const pivot = [32, -96];
  parts.push(...head.map(p => rot(p, -look, ...pivot)));
  return { parts, box: [-70, -224, 166, 224], anchor: [0, 0], unit: 224 };
}

/**
 * A wolf sitting on its haunches, facing right; `howl` 0–1 raises the head to the sky and opens
 * the jaw. Units: ground at y = 0, the raised muzzle at about 140.
 */
function wolf(time, { seed = 'wolf', howl = 0, breathe = 1 } = {}) {
  const br = (Math.sin(time * TAU / 2.8 + random(seed, 3) * 6) * 0.5 + 0.5) * breathe;
  const h = clamp(howl), jaw = h * (0.2 + 0.06 * Math.sin(time * 4.2));
  const parts = [];
  // the bushy tail lying behind on the ground, its tip stirring
  const tip = wobble(`${seed}:tail`, time * 0.4) * 2;
  parts.push(limb([[-34, -8, 13], [-50, -7, 14.5], [-64, -7.5, 12.5], [-76, -9.5, 8.5], [-84, -13.5 - tip, 4]]));
  // haunch, body (the back rising steeply to the shoulders), legs
  parts.push(oval(-24, -24, 21, 22.5, 0.1));
  parts.push(cw([[-37, -34], [-27, -50], [-15, -68], [-5, -84], [5, -95 - br], [16, -90 - br], [23, -76], [24.5, -62], [20, -48], [12, -40], [0, -27], [-10, -13], [-30, -5]]));
  parts.push(limb([[7, -54, 12], [8.5, -34, 7.4], [9.5, -12, 6.6], [10, -4.5, 7]]), oval(13.5, -3, 6, 3.2, 0, 14));
  parts.push(limb([[-15, -16, 13], [-7, -7.5, 8.5], [0, -3.8, 6.5]]), oval(3, -3, 6.4, 3, 0, 14));
  parts.push(limb([[16, -56, 13.5], [17, -36, 8], [17.8, -14, 7], [18.2, -4.5, 7.4]]), oval(21.5, -3, 6.4, 3.3, 0, 14));
  // the neck with its ruff, and the head: raised a little; the howl throws it back to the sky
  const lift = h + wobble(`${seed}:head`, time * 0.3) * 0.04;
  const neck = [limb([[6, -82, 31], [11, -97, 27], [16, -108, 22]])];
  // the head in its own frame: x along the muzzle, the skull at the origin
  const ang = lerp(-0.32, -0.98, lift), hx = 17, hy = lerp(-112, -114, lift);
  const local = [
    cw([[-9.5, -1], [-7, -7.5], [-1, -9.8], [5, -8.4], [9.5, -6.2], [15, -5.2], [19.5, -4.6], [21.8, -3.2], [22, -1], [18.5, 0.6], [12, 1.4], [6.5, 2.6], [2, 8.4], [-4, 9.4], [-9, 6]]),
    rot(cw([[5, 1.6], [12, 0.9], [17.5, 0.8], [18.4, 2.4], [12.5, 4.6], [5, 7.2]]), jaw, 5, 2.5),
    cw([[-7.5, -6], [-10.5, -18.5, 1], [-1.5, -9]]), cw([[-4.5, -8], [-6, -19.5, 1], [1.5, -9.2]]),
  ];
  const c = Math.cos(ang), sn = Math.sin(ang);
  const headParts = local.map(pts => pts.map(([x, y, k]) => [hx + x * c - y * sn, hy + x * sn + y * c, k]));
  parts.push(...[...neck, ...headParts].map(p => rot(p, -lift * 0.12, 6, -86)));
  return { parts, box: [-88, -146, 134, 146], anchor: [-10, 0], unit: 146 };
}

/**
 * A crane in flight, flying right, seen from the side and a little below: neck stretched, legs
 * trailing, the broad wings with their fingered tips beating (`beat` beats a second; `phase` sets
 * the wings directly, 0 = top of the stroke). Centre at the shoulder; bill to toes 100, wingspan 148.
 */
function crane(time, { seed = 'crane', beat = 1.15, phase = null } = {}) {
  const ph = phase != null ? ((phase % 1) + 1) % 1 : (time * beat + random(seed, 4)) % 1;
  // the down-stroke is quick and strong (0–0.42), the up-stroke slower, with the hand folded
  const down = ph < 0.42, q = down ? ph / 0.42 : (ph - 0.42) / 0.58;
  const theta = down ? lerp(1.0, -0.62, 0.5 - 0.5 * Math.cos(Math.PI * q)) : lerp(-0.62, 1.0, 0.5 - 0.5 * Math.cos(Math.PI * q));
  const fold = down ? 0 : Math.sin(Math.PI * q) * 0.55;
  const bob = (down ? -1 : 1) * Math.sin(Math.PI * q) * 1.6;
  const phi = 0.3, S = 74, sx = 6, sy = -2.5 + bob;
  const parts = [];
  // the wing: a planform (c back from the leading edge, s out along the span, both in spans)
  const wing = (near, k) => {
    const lift = near ? Math.sin(theta + phi) : Math.sin(theta - phi);
    const P = ([c, s]) => {
      // the hand (past the wrist at s 0.45) folds back on the up-stroke
      const hand = Math.max(0, s - 0.45), sf = s - hand * fold * 0.6, cf = c + hand * fold * 0.9 + s * s * 0.16;
      return [sx - cf * S * k, sy - sf * S * k * lift];
    };
    // the arm broad, the hand narrowing into five long fingers (the primaries), spread at the tips
    const out = [cw([[0, 0], [-0.03, 0.2], [-0.025, 0.42], [0.03, 0.55], [0.1, 0.66], [0.2, 0.66], [0.3, 0.6], [0.36, 0.52], [0.4, 0.38], [0.42, 0.2], [0.4, 0.02], [0.2, -0.03]].map(P))];
    const tips = [[0.05, 1.0], [0.12, 0.985], [0.19, 0.945], [0.255, 0.885], [0.31, 0.8]];
    tips.forEach((tip, i) => {
      const t = i / 4, b0 = [lerp(0.1, 0.3, t), lerp(0.645, 0.59, t)], mid = [(b0[0] + tip[0]) / 2 - 0.012, (b0[1] + tip[1]) / 2];
      out.push(limb([P(b0).concat(0.06 * S * k), P(mid).concat(0.05 * S * k), P(tip).concat(0.014 * S * k)]));
    });
    return out;
  };
  parts.push(...wing(false, 0.92));
  // body, tail, neck, head and bill, trailing legs
  parts.push(oval(-2, 0.2 + bob, 16.5, 4.8, 0.02, 22));
  parts.push(cw([[-14, -2.6 + bob], [-25, -1.2 + bob], [-25.5, 1.4 + bob], [-14, 2.6 + bob]]));
  parts.push(limb([[10, -1.2 + bob, 5.2], [20, -2.4 + bob, 2.8], [33, -3 + bob, 2.3], [41.5, -3.4 + bob, 2.6]]));
  parts.push(oval(43, -3.6 + bob, 2.9, 2.2, -0.05, 12));
  parts.push(limb([[45, -3.8 + bob, 1.7], [50, -3.6 + bob, 1.1], [55, -3.3 + bob, 0.4]]));
  parts.push(limb([[-11, 2.2 + bob, 2.4], [-28, 3.2 + bob * 0.6, 1.5], [-45, 4 + bob * 0.3, 1.1]]), limb([[-12, 1.2 + bob, 2.2], [-29, 2 + bob * 0.6, 1.4], [-46, 2.6 + bob * 0.3, 1.0]]));
  parts.push(...wing(true, 1));
  return { parts, box: [-48, -76, 104, 152], anchor: [0, 0], unit: 152 };
}

const KINDS = { bust, stag, wolf, crane };

/**
 * The outline of a subject in frame pixels: `kind` ('bust', 'stag', 'wolf', 'crane'), placed with
 * its anchor (feet, or the bust's base) at (x, y), `h` px tall (the subject's unit), `flip` to face
 * left, `rotate` in radians. Extra options go to the subject (seed, lift, howl, hair …).
 */
export function outline(kind, o, time) {
  const S = KINDS[kind](time, o);
  const k = o.h / S.unit, fl = o.flip ? -1 : 1, r = o.rotate || 0, c = Math.cos(r), s = Math.sin(r);
  const map = ([x, y]) => { const lx = (x - S.anchor[0]) * k * fl, ly = (y - S.anchor[1]) * k; return [o.x + lx * c - ly * s, o.y + lx * s + ly * c]; };
  const P = new Path2D();
  const parts = S.parts.map(pts => pts.map(p => { const q = map(p); q[2] = p[2]; return q; }));
  for (const pts of parts) smoothPath(P, o.flip ? pts.slice().reverse() : pts, true);
  const [bx, by, bw, bh] = S.box, a = map([bx, by]), b = map([bx + bw, by + bh]);
  return { path: P, parts, box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])] };
}

/**
 * Paints a subject into the first exposure: the figure dark against the sky, its value `tone`
 * (0 black … 1 white; a backlit figure prints about 0.08), a touch lighter toward its top where
 * the sky wraps it. `soft` blurs the edge a hair (px), as the lens does. `fade` [y0, y1, v]
 * dissolves the figure into the sky's value v from y0 down to y1 (px), as a bust is printed
 * when it should stand free of the frame's edge.
 */
export function silhouette(g, S, { tone = 0.08, soft = 0.8, alpha = 1, fade = null } = {}) {
  if (alpha <= 0) return;
  const [, y, , h] = S.box;
  g.save();
  g.globalAlpha = clamp(alpha);
  if (soft > 0) g.filter = `blur(${soft}px)`;
  const v = Math.round(tone * 255), v2 = Math.round(Math.max(0, tone - 0.035) * 255);
  const top = `rgb(${v + 10},${v + 10},${v + 11})`, mid = `rgb(${v},${v},${v + 1})`, low = `rgb(${v2},${v2},${v2 + 1})`;
  let gr;
  if (fade) {
    // one gradient from the top of the figure into the sky's value, so the blurred edge fades too
    const [y0, y1, sv] = fade, k = Math.round(clamp(sv) * 255), end = Math.max(y1, y0 + 1);
    gr = g.createLinearGradient(0, y, 0, end);
    const at = q => clamp((q - y) / (end - y));
    gr.addColorStop(0, top); gr.addColorStop(Math.min(at(y0), at(y + h * 0.45)), mid); gr.addColorStop(at(y0), low); gr.addColorStop(1, `rgb(${k},${k},${k})`);
  } else {
    gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, top); gr.addColorStop(0.45, mid); gr.addColorStop(1, low);
  }
  g.fillStyle = gr;
  g.fill(S.path);
  g.restore();
}

/** The subject's box for `actors`. */
export const actorBox = (id, S) => ({ id, x: Math.round(S.box[0]), y: Math.round(S.box[1]), w: Math.round(S.box[2]), h: Math.round(S.box[3]) });

// ---------------------------------------------------------------- birds (in both exposures)

/**
 * A flock of small birds crossing the sky: `n` birds around a leader at (x, y) moving by (vx, vy)
 * px a second, wings beating. Draw it into both exposures so the flock reads inside and outside
 * the figure. Returns the birds' box.
 */
export function flock(g, time, { x, y, n = 9, s = 10, vx = 40, vy = -6, spread = 120, seed = 'flock', tone = 0.12, alpha = 1 } = {}) {
  g.save(); g.globalAlpha = clamp(alpha);
  g.fillStyle = `rgb(${Math.round(tone * 255)},${Math.round(tone * 255)},${Math.round(tone * 255 + 2)})`;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) {
    const R = k => random(`${seed}:b`, i * 9 + k);
    const bx = x + vx * time + (R(1) - 0.5) * spread + wobble(`${seed}:dx${i}`, time * 0.5) * s * 0.8 - i * s * 0.5;
    const by = y + vy * time + (R(2) - 0.5) * spread * 0.45 + wobble(`${seed}:dy${i}`, time * 0.6) * s * 0.6 + (i % 2 ? 1 : -1) * i * s * 0.25;
    const sz = s * (0.65 + R(3) * 0.5), ph = time * (3.1 + R(4)) + R(5) * 6, wing = Math.sin(ph);
    const dir = Math.sign(vx || 1);
    g.beginPath();
    // a gull's M: two wings, bent at the wrist, rising and falling
    const wy = -wing * sz * 0.55, wx = sz;
    g.moveTo(bx - wx * dir, by + wy * 0.6 - sz * 0.05);
    g.quadraticCurveTo(bx - wx * 0.55 * dir, by + wy - sz * 0.25, bx - sz * 0.1 * dir, by);
    g.quadraticCurveTo(bx + wx * 0.45 * dir, by + wy - sz * 0.25, bx + wx * dir, by + wy * 0.6 - sz * 0.05);
    g.quadraticCurveTo(bx + wx * 0.45 * dir, by + wy * 0.35 + sz * 0.02, bx, by + sz * 0.16);
    g.quadraticCurveTo(bx - wx * 0.55 * dir, by + wy * 0.35 + sz * 0.02, bx - wx * dir, by + wy * 0.6 - sz * 0.05);
    g.fill();
    x0 = Math.min(x0, bx - wx); x1 = Math.max(x1, bx + wx); y0 = Math.min(y0, by - sz); y1 = Math.max(y1, by + sz);
  }
  g.restore();
  return [x0, y0, x1 - x0, y1 - y0];
}
