/**
 * red-papercut motifs: what is cut. Each function writes into a design writer `D` (see
 * compile() in papercut.js): `D.body(pts)` lays paper, `D.hole(pts)` cuts it away, and a body
 * laid after a hole covers it again. Figures are drawn in their own units (about 100 across,
 * head or top toward +x / −y as noted) and put in place with `D.place(F => fish(F), { at,
 * scale, angle })` or bent round a ring with `D.warp(ringMap(R, a), F => …)`.
 *
 * The vocabulary is the folk cutter's: crescent "moon" nicks, saw-tooth slits, round punches,
 * scales, fringes and slit outlines that part one shape from the next while a bridge of paper
 * still holds it. Everything here is generic: fish, birds, blossoms, leaves, houses, hills,
 * water, sun and cloud curls; no particular print is copied.
 */
import { TAU, lerp, clamp, spline, along, circle, ellipse, crescent, lens, drop, band, scallop, spiral, inside, rect, hash } from './papercut.js';

/** A point at radius r and angle a round (cx, cy). */
export const polar = (r, a, cx = 0, cy = 0) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

/**
 * Bends a straight strip round a ring: x runs along the ring (arc length at radius R, from
 * angle a), y runs inward, toward the centre.
 */
export const ringMap = (R, a, cx = 0, cy = 0) => ([x, y]) => polar(R - y, a + x / R, cx, cy);

// ---------------------------------------------------------------- rings and rows

/** Saw-tooth slits round a ring: n wedges, base on r1 and point at r0 (or the other way round). */
export function teethRing(D, { r0, r1, a0 = 0, a1 = TAU, n, w = 0.62, cx = 0, cy = 0, outward = false }) {
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * step, hw = (step * w) / 2;
    const base = outward ? r0 : r1, tip = outward ? r1 : r0;
    D.hole([polar(base, a - hw, cx, cy), polar(lerp(base, tip, 0.02), a - hw * 0.995, cx, cy), polar(tip, a, cx, cy), polar(lerp(base, tip, 0.02), a + hw * 0.995, cx, cy), polar(base, a + hw, cx, cy)]);
  }
}

/** Crescent nicks round a ring, horns outward (or inward). */
export function moonRing(D, { r, a0 = 0, a1 = TAU, n, size, thick = 0.45, out = true, cx = 0, cy = 0 }) {
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * step, [x, y] = polar(r, a, cx, cy);
    D.hole(crescent(x, y, size, out ? a : a + Math.PI, thick));
  }
}

/** Round punches round a ring. */
export function dotRing(D, { r, a0 = 0, a1 = TAU, n, size, cx = 0, cy = 0, shift = 0.5 }) {
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i++) { const [x, y] = polar(r, a0 + (i + shift) * step, cx, cy); D.hole(circle(x, y, size, 14)); }
}

/** Petal-shaped slits round a ring (a lens from r0 to r1 at each step). */
export function petalRing(D, { r0, r1, a0 = 0, a1 = TAU, n, w, cx = 0, cy = 0, bulge = 1, body = false }) {
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * step, [x0, y0] = polar(r0, a, cx, cy), [x1, y1] = polar(r1, a, cx, cy);
    (body ? D.body : D.hole)(lens(x0, y0, x1, y1, w, bulge));
  }
}

/** Saw-tooth slits along a path, their bases on it and their points `depth` off to the side. */
export function teethAlong(D, pts, { depth, w, gap, side = 1, offset = null }) {
  for (const [x, y, a] of along(pts, gap, offset ?? gap / 2)) {
    const nx = -Math.sin(a) * side, ny = Math.cos(a) * side, tx = Math.cos(a), ty = Math.sin(a);
    D.hole([[x - (tx * w) / 2, y - (ty * w) / 2], [x + (tx * w) / 2, y + (ty * w) / 2], [x + nx * depth, y + ny * depth]]);
  }
}

/** Crescent nicks along a path, horns to one side. */
export function moonsAlong(D, pts, { r, gap, side = 1, thick = 0.45, offset = null }) {
  for (const [x, y, a] of along(pts, gap, offset ?? gap / 2)) D.hole(crescent(x, y, r, a + (side * Math.PI) / 2, thick));
}

/** Round punches along a path. */
export function dotsAlong(D, pts, { r, gap, offset = null }) {
  for (const [x, y] of along(pts, gap, offset ?? gap / 2)) D.hole(circle(x, y, r, 12));
}

/** Rows of scales (crescents, horns toward `turn`) wherever they fit inside `poly` with a margin. */
export function scalesIn(D, poly, { r, gap, turn = 0, thick = 0.42, margin = 0, x0, y0, x1, y1 }) {
  const bx = poly.map(p => p[0]), by = poly.map(p => p[1]);
  x0 = x0 ?? Math.min(...bx); x1 = x1 ?? Math.max(...bx); y0 = y0 ?? Math.min(...by); y1 = y1 ?? Math.max(...by);
  const m = r + margin;
  let row = 0;
  for (let y = y0; y <= y1; y += gap * 0.8, row++) {
    for (let x = x0 + (row % 2) * gap * 0.5; x <= x1; x += gap) {
      const ok = [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m * 0.7, m * 0.7], [-m * 0.7, m * 0.7], [m * 0.7, -m * 0.7], [-m * 0.7, -m * 0.7]].every(([a, b]) => inside(poly, x + a, y + b));
      if (ok) D.hole(crescent(x, y, r, turn, thick));
    }
  }
}

/** A slit along part of a closed outline (from fraction f0 to f1 of its length), parting a shape from what lies under it. */
export function slitAlong(D, pts, { w = 1, f0 = 0, f1 = 1, closed = true } = {}) {
  const loop = closed ? [...pts, pts[0]] : pts;
  const total = loop.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) : 0), 0);
  const out = [];
  let acc = 0;
  for (let i = 0; i < loop.length; i++) {
    if (i) acc += Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]);
    const f = acc / total;
    if (f >= f0 && f <= f1) out.push(loop[i]);
  }
  if (out.length > 1) D.hole(band(out, w, 0));
}

// ---------------------------------------------------------------- blossoms and leaves

/**
 * A blossom: a scalloped disc of `n` petals with a slit between each pair, a ring of punches
 * and a round eye. Paper (positive).
 */
export function blossom(D, { x = 0, y = 0, r = 10, n = 6, turn = -Math.PI / 2, eye = true } = {}) {
  D.body(scallop(x, y, r, n, 0.28, turn + Math.PI / n));
  for (let i = 0; i < n; i++) {
    const a = turn + (i * TAU) / n + Math.PI / n;
    const [ax, ay] = polar(r * 0.42, a, x, y), [bx, by] = polar(r * 0.98, a, x, y);
    D.hole(lens(ax, ay, bx, by, r * 0.09, 0.7));
    const [px, py] = polar(r * 0.66, a + Math.PI / n, x, y);
    D.hole(lens(...polar(r * 0.5, a + Math.PI / n, x, y), ...polar(r * 0.8, a + Math.PI / n, x, y), r * 0.12));
    void px; void py;
  }
  if (eye) { D.hole(circle(x, y, r * 0.26, 18)); D.body(circle(x, y, r * 0.13, 14)); }
}

/** A round rosette: petals as slits in a disc, with moon nicks round its rim. */
export function rosette(D, { x = 0, y = 0, r = 20, n = 8, turn = 0, rim = true } = {}) {
  D.body(scallop(x, y, r, n * 2, 0.07, turn));
  petalRing(D, { r0: r * 0.3, r1: r * 0.78, n, w: r * 0.22, cx: x, cy: y, a0: turn, a1: turn + TAU, bulge: 1.25 });
  dotRing(D, { r: r * 0.6, n, size: r * 0.05, cx: x, cy: y, a0: turn, a1: turn + TAU, shift: 0 });
  if (rim) moonRing(D, { r: r * 0.88, n: n * 2, size: r * 0.07, cx: x, cy: y, a0: turn, a1: turn + TAU });
  D.hole(circle(x, y, r * 0.2, 20));
  D.body(circle(x, y, r * 0.1, 14));
}

/** A leaf from (x0, y0) to (x1, y1): paper, with a midrib slit and saw-tooth veins. */
export function leaf(D, x0, y0, x1, y1, w, { veins = true } = {}) {
  D.body(lens(x0, y0, x1, y1, w, 1.15));
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  const at = t => [lerp(x0, x1, t), lerp(y0, y1, t)];
  D.hole(lens(...at(0.14), ...at(0.86), Math.max(0.5, w * 0.07)));
  if (veins) {
    for (const side of [1, -1]) {
      for (let i = 0; i < 4; i++) {
        const t = 0.26 + i * 0.16, [px, py] = at(t), hw = (Math.sin(Math.PI * t) * w) / 2;
        const ex = px + ux * hw * 0.55 - uy * side * hw * 0.72, ey = py + uy * hw * 0.55 + ux * side * hw * 0.72;
        D.hole(lens(px - uy * side * w * 0.07, py + ux * side * w * 0.07, ex, ey, Math.max(0.45, w * 0.06)));
      }
    }
  }
}

/** A stem or branch: a band along `pts` that thins toward its end. */
export function stem(D, pts, w, taper = 0.6) {
  D.body(band(spline(pts, false, 1.5), w, taper));
}

/** A curl of cloud or water: a scroll of paper winding in to its eye. */
export function curl(D, { x = 0, y = 0, r = 10, w = 2.4, turns = 1.25, dir = 1, turn = 0 } = {}) {
  D.body(spiral(x, y, r * 0.18, r, turns, w, turn, dir));
  D.body(circle(...polar(r * 0.18, turn, x, y), w * 0.75, 12));
}

// ---------------------------------------------------------------- creatures

/**
 * A fish, head toward +x, about 104 long (x −54 … 50) and 58 tall: body, forked tail, fins
 * with slit rays, a ringed eye, a gill arc and rows of scales.
 */
export function fish(D, { scales = true } = {}) {
  const body = spline([[50, 1], [46, -7], [36, -15], [22, -21], [6, -22], [-10, -18], [-24, -10], [-33, -3], [-33, 3], [-24, 9], [-10, 14], [6, 16], [22, 14], [36, 9], [46, 6]], true, 2);
  const tail = spline([[-27, -3], [-40, -13], [-55, -25], [-50, -11], [-46, 0], [-50, 11], [-55, 25], [-40, 13], [-27, 3]], true, 2);
  const dorsal = spline([[16, -18], [8, -28], [-5, -34], [-17, -31], [-24, -9], [-4, -16]], true, 2);
  const pelvic = spline([[12, 12], [4, 22], [-7, 25], [-10, 12]], true, 2);
  D.body(tail); D.body(dorsal); D.body(pelvic); D.body(body);
  // rays in the fins
  for (const [a, l] of [[-0.62, 21], [-0.36, 15], [-0.12, 12], [0.12, 12], [0.36, 15], [0.62, 21]]) D.hole(lens(-33 - Math.cos(a) * 4, Math.sin(a) * 4, -33 - Math.cos(a) * (4 + l), Math.sin(a) * (4 + l), 1.5));
  for (const [x0, y0, x1, y1] of [[6, -21, 4, -28], [-2, -20, -5, -31], [-10, -18, -14, -29], [-17, -14, -20, -24]]) D.hole(lens(x0, y0, x1, y1, 1.6));
  for (const [x0, y0, x1, y1] of [[4, 15, 0, 21], [-3, 15, -6, 22]]) D.hole(lens(x0, y0, x1, y1, 1.4));
  // eye, gill, mouth
  D.hole(circle(35, -6, 4.4, 20));
  D.body(circle(35.4, -6.2, 2.1, 14));
  D.hole(crescent(27, -3, 11, 0, 0.16));
  D.hole(lens(43, 3.2, 50, 1.2, 1.1));
  if (scales) scalesIn(D, body, { r: 3.3, gap: 7, turn: 0, margin: 1.4, x0: -24, x1: 16, y0: -14, y1: 12 });
  // a row of punches along the belly
  dotsAlong(D, [[-20, 10.5], [-6, 13.3], [8, 13.6], [18, 12]], { r: 0.9, gap: 4.4 });
}

/**
 * A bird standing, head toward +x, about 100 long (tail tip −56 … beak 47), feet at y ≈ 26:
 * plump body, a crest, a wing parted by a slit and fringed with saw-tooth feathers, a long
 * tail of three slit feathers.
 */
export function bird(D, { feet = true, crest = true } = {}) {
  const bodyPts = spline([[30, -27], [21, -25], [14, -15], [2, -12], [-14, -8], [-26, -2], [-30, 6], [-16, 13], [2, 14], [16, 9], [24, 0], [31, -8], [39, -14], [38, -23]], true, 2);
  // tail: three long feathers
  const tails = [lens(-18, 2, -57, 20, 11, 1.1), lens(-18, 4, -54, 30, 10, 1.1), lens(-20, 0, -58, 9, 9, 1.1)];
  for (const t of tails) D.body(t);
  if (crest) for (const [x1, y1] of [[22, -38], [27, -40], [32, -37]]) D.body(lens(29, -26, x1, y1, 3.4, 0.9));
  D.body(bodyPts);
  D.body([[38, -22], [48, -17], [37, -15]]);
  if (feet) {
    for (const [x0, x1] of [[2, 0], [10, 10]]) {
      D.body(band([[x0, 12], [x1, 26]], 2.2));
      D.body(band([[x1 - 4, 26.5], [x1 + 5, 26.5]], 1.8));
    }
  }
  // the wing, parted from the body by a slit, with feathers along its lower edge
  const wing = spline([[18, -8], [6, -13], [-10, -11], [-24, -4], [-34, 4], [-22, 5], [-6, 6], [10, 3]], true, 2);
  slitAlong(D, wing, { w: 1.2, f0: 0.0, f1: 0.82 });
  D.body(wing);
  teethAlong(D, [[-30, 2.5], [-18, 2], [-4, 2.5], [8, 0]], { depth: 6.5, w: 2.6, gap: 3.6, side: 1 });
  moonsAlong(D, [[10, -7], [0, -9], [-10, -8], [-20, -4]], { r: 1.9, gap: 5, side: 1, thick: 0.5 });
  // tail feather slits
  for (const [x0, y0, x1, y1] of [[-26, 5, -50, 17], [-25, 8, -48, 25], [-26, 3, -51, 8.5]]) D.hole(lens(x0, y0, x1, y1, 1.3));
  // eye and breast
  D.hole(circle(31, -19, 3.1, 16));
  D.body(circle(31.3, -19.2, 1.4, 12));
  moonsAlong(D, [[24, -6], [18, 2], [10, 7], [0, 9.5]], { r: 2.1, gap: 5.2, side: -1, thick: 0.5 });
}

// ---------------------------------------------------------------- places

/** A house, its ground line at y = 0, about 100 wide and 74 high: a gabled roof cut with rows of tiles, a chimney, walls with a lattice window and an arched door. */
export function house(D, { seed = 1, door = 1 } = {}) {
  D.body(rect(-40, -40, 40, 0));
  D.body(rect(22, -70, 31, -48));
  D.body([[-50, -37], [0, -74], [50, -37], [46, -33], [0, -66], [-46, -33]]);
  D.body([[-44, -38], [0, -70], [44, -38]]);
  // tiles: rows of scallops across the roof, shorter toward the ridge
  for (let row = 0; row < 4; row++) {
    const y = -43 - row * 7, half = 36 - row * 9.6;
    if (half > 4) moonsAlong(D, [[-half, y], [half, y]], { r: 2.5, gap: 6, side: 1, thick: 0.5, offset: 3 + (row % 2) * 3 });
  }
  D.hole(circle(0, -61, 2.6, 14));
  // window: a lattice with a lozenge in the middle
  const wx = door > 0 ? -31 : 5, wy = -31, ww = 26, wh = 19;
  D.hole(rect(wx, wy, wx + ww, wy + wh));
  for (let i = 1; i < 4; i++) D.body(rect(wx + (ww * i) / 4 - 0.9, wy, wx + (ww * i) / 4 + 0.9, wy + wh));
  for (let i = 1; i < 3; i++) D.body(rect(wx, wy + (wh * i) / 3 - 0.9, wx + ww, wy + (wh * i) / 3 + 0.9));
  D.body(rotDiamond(wx + ww / 2, wy + wh / 2, 5.4));
  D.hole(rotDiamond(wx + ww / 2, wy + wh / 2, 2.4));
  // door: an arch with two punches for its handles
  const dx = door > 0 ? 9 : -25, dw = 16;
  D.hole(spline([[dx, 0.5], [dx, -20], [dx + dw / 2, -27], [dx + dw, -20], [dx + dw, 0.5]], false, 1.5));
  D.body(rect(dx + dw / 2 - 0.7, -25.5, dx + dw / 2 + 0.7, 0.5));
  D.hole(circle(dx + dw / 2 - 3, -12, 1.1, 10));
  D.hole(circle(dx + dw / 2 + 3, -12, 1.1, 10));
  // a row of punches under the eaves
  dotsAlong(D, [[-36, -36.5], [36, -36.5]], { r: 0.9, gap: 4.5 });
  // A low pierced apron below the lattice. Keep a bridge of paper to the door.
  const teeth = 5 + Math.floor(hash(seed, 17) * 2);
  for (let i = 0; i < teeth; i++) D.hole(rotDiamond(wx + ww * (i + 0.5) / teeth, -6.3, 1.65));
}

const rotDiamond = (x, y, r) => [[x, y - r], [x + r, y], [x, y + r], [x - r, y]];

/** A tree, its foot at (0, 0), about 100 tall: trunk and branches, a round crown of nicks and leaf slits. */
export function tree(D, { h = 100, crown = 34, seed = 2 } = {}) {
  const cy = -h + crown;
  D.body(band([[0, 0], [1.5, -h * 0.3], [-1, -h * 0.55]], 7, 0.45));
  for (const side of [-1, 1]) {
    const branch = [[0, -0.15 * h], [side * crown * 0.42, -0.28 * h], [side * crown * 0.47, cy + crown * 0.74]];
    D.body(band(branch, 3.9, 0.8));
    leaf(D, ...branch[1], side * crown * 0.9, -0.34 * h, crown * 0.12, { veins: false });
  }
  D.body(scallop(0, cy, crown, 18, 0.08, hash(seed, 1)));
  // the crown: rings of leaf slits and moons, branches inside
  petalRing(D, { r0: crown * 0.2, r1: crown * 0.5, n: 7, w: crown * 0.13, cx: 0, cy, a0: hash(seed, 2), a1: hash(seed, 2) + TAU });
  moonRing(D, { r: crown * 0.68, n: 14, size: crown * 0.085, cx: 0, cy, a0: hash(seed, 3), a1: hash(seed, 3) + TAU, out: true });
  dotRing(D, { r: crown * 0.86, n: 24, size: crown * 0.035, cx: 0, cy });
  D.hole(circle(0, cy, crown * 0.09, 12));
}

/** A row of hills along y = 0, `w` wide: soft crests with a saw-tooth fringe of grass under each, and rows of moons. */
export function hills(D, { w = 300, h = 40, n = 3, seed = 3 } = {}) {
  const pts = [];
  for (let i = 0; i <= n * 8; i++) {
    const t = i / (n * 8), x = -w / 2 + t * w;
    const crest = Math.pow(Math.abs(Math.sin(t * n * Math.PI + hash(seed, 1) * 0.6)), 0.85);
    pts.push([x, -h * (0.35 + 0.65 * crest) - hash(seed, i) * 1.2]);
  }
  const ridge = spline(pts, false, 2);
  D.body([...ridge, [w / 2, 4], [-w / 2, 4]]);
  const under = ridge.map(([x, y]) => [x, y + 5]);
  teethAlong(D, under.slice(2, -2), { depth: 6, w: 2.4, gap: 3.6, side: 1 });
  const lower = ridge.map(([x, y]) => [x, lerp(y, 0, 0.45) + 4]);
  moonsAlong(D, lower.slice(3, -3), { r: 2.2, gap: 7, side: -1 });
}

/** A band of water `w` wide between y = 0 and y = h: curling crests cut along it and a slit below. */
export function waves(D, { w = 300, h = 16, gap = 22, phase = 0 } = {}) {
  D.body(rect(-w / 2, 0, w / 2, h));
  for (let x = -w / 2 + gap / 2 + phase; x < w / 2; x += gap) {
    D.hole(crescent(x, h * 0.42, h * 0.32, -Math.PI / 2, 0.5));
    D.hole(circle(x + gap / 2, h * 0.3, h * 0.07, 10));
  }
  D.hole(band(spline([[-w / 2 + 2, h * 0.82], [w / 2 - 2, h * 0.82]], false, 3), 1.1));
}

/** A cloud about 32 wide round (0, 0), flat underneath: billows with spiral slits cut into them. */
export function cloud(D, { dir = 1 } = {}) {
  const f = dir < 0 ? -1 : 1;
  const bumps = [[-10, 0.5, 5.2], [-3, -3.6, 7.2], [6.5, -1.6, 6], [13, 1.4, 4]];
  for (const [x, y, r] of bumps) D.body(circle(x * f, y, r, 40));
  D.body(rect(-15, 0, 16.5, 5.4).map(([x, y]) => [x * f, y]));
  D.hole(spiral(-3 * f, -3.4, 0.8, 4.8, 1.35, 1.1, 0.4, f));
  D.hole(spiral(6.5 * f, -1.4, 0.7, 3.8, 1.2, 1, 2.6, -f));
  D.hole(spiral(-10 * f, 0.8, 0.6, 3, 1.1, 0.9, 3.2, f));
  dotsAlong(D, [[-13 * f, 3.4], [15 * f, 3.4]], { r: 0.55, gap: 2.6 });
}

/** A sun of radius r: a disc with a ring of moons and saw-tooth rays standing out from it. */
export function sun(D, { r = 20 } = {}) {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, l = i % 2 ? 1.38 : 1.62;
    D.body(lens(...polar(r * 0.9, a), ...polar(r * l, a), r * 0.2, 1));
  }
  D.body(circle(0, 0, r, 48));
  moonRing(D, { r: r * 0.78, n: 16, size: r * 0.1, out: true });
  petalRing(D, { r0: r * 0.2, r1: r * 0.56, n: 8, w: r * 0.14 });
  D.hole(circle(0, 0, r * 0.12, 14));
}

/** A boat, about 100 long, waterline at y = 0: a hull of slit planks and a sail fringed with teeth. */
export function boat(D) {
  D.body(spline([[-50, -6], [-30, 4], [0, 7], [30, 4], [50, -8], [42, -3], [0, -1], [-42, -2]], true, 2));
  D.body(band([[0, -2], [0, -70]], 2.6));
  D.body([[2, -66], [36, -12], [2, -10]]);
  dotsAlong(D, [[-34, 1], [34, 1]], { r: 1.2, gap: 6 });
  teethAlong(D, [[3, -61], [32, -15]], { depth: 5.5, w: 2.2, gap: 3.4, side: -1 });
  moonsAlong(D, [[8, -18], [8, -50]], { r: 2.2, gap: 7, side: 1 });
}

// ---------------------------------------------------------------- borders

/**
 * A lace border round the rectangle (x0, y0)–(x1, y1), `w` wide: a scalloped outer edge, a row
 * of moons, a fine saw-tooth fringe on the inside and a rosette in each corner.
 */
export function border(D, { x0, y0, x1, y1, w = 10 } = {}) {
  const ix0 = x0 + w, iy0 = y0 + w, ix1 = x1 - w, iy1 = y1 - w;
  D.body(rect(x0, y0, x1, y1));
  D.hole(rect(ix0, iy0, ix1, iy1));
  const mid = [[x0 + w / 2, y0 + w / 2], [x1 - w / 2, y0 + w / 2], [x1 - w / 2, y1 - w / 2], [x0 + w / 2, y1 - w / 2], [x0 + w / 2, y0 + w / 2]];
  const sides = [[mid[0], mid[1]], [mid[1], mid[2]], [mid[2], mid[3]], [mid[3], mid[4]]];
  for (const [a, b] of sides) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const s = [[a[0] + ux * w * 1.4, a[1] + uy * w * 1.4], [b[0] - ux * w * 1.4, b[1] - uy * w * 1.4]];
    moonsAlong(D, s, { r: w * 0.22, gap: w * 0.7, side: -1, thick: 0.5 });
    const inner = s.map(([x, y]) => [x - uy * w * 0.38, y + ux * w * 0.38]);
    teethAlong(D, inner, { depth: w * 0.16, w: w * 0.12, gap: w * 0.2, side: 1 });
  }
  for (const [cx, cy] of [[x0 + w / 2, y0 + w / 2], [x1 - w / 2, y0 + w / 2], [x1 - w / 2, y1 - w / 2], [x0 + w / 2, y1 - w / 2]]) rosette(D, { x: cx, y: cy, r: w * 0.95, n: 8 });
}

/**
 * A fan of lace for a corner: a quarter disc of radius r round (x, y), opening from angle a0
 * through a quarter turn: a scalloped rim, moon nicks, a ring of saw-teeth and five petals.
 */
export function cornerFan(D, { x = 0, y = 0, r = 16, a0 = 0 } = {}) {
  const a1 = a0 + Math.PI / 2;
  const rim = [];
  const n = 9, m = n * 12;
  for (let i = 0; i <= m; i++) {
    const t = i / m, a = lerp(a0, a1, t), lobe = Math.abs(Math.sin(t * n * Math.PI));
    rim.push(polar(r * (0.93 + 0.07 * lobe), a, x, y));
  }
  D.body([[x, y], ...rim]);
  moonRing(D, { r: r * 0.84, a0, a1, n, size: r * 0.07, cx: x, cy: y });
  dotRing(D, { r: r * 0.74, a0, a1, n: n + 3, size: r * 0.028, cx: x, cy: y });
  teethRing(D, { r0: r * 0.47, r1: r * 0.68, a0, a1, n: 15, w: 0.62, cx: x, cy: y });
  petalRing(D, { r0: r * 0.13, r1: r * 0.4, a0, a1, n: 5, w: r * 0.085, cx: x, cy: y, bulge: 1.2 });
  D.hole(crescent(...polar(r * 0.06, a0 + Math.PI / 4, x, y), r * 0.05, a0 + Math.PI / 4 + Math.PI, 0.5));
}

/**
 * A straight lace ribbon from a to b, `w` wide: big moon nicks turned up and down in turn with
 * a punch between them, and a row of half-round notches along the edge on the `notch` side
 * (1 or -1, 0 for none).
 */
export function ribbon(D, a, b, w, { ends = 0, notch = 0 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy, ny = ux;
  const P = (t, o) => [a[0] + ux * t + nx * o, a[1] + uy * t + ny * o];
  D.body([P(0, -w / 2), P(len, -w / 2), P(len, w / 2), P(0, w / 2)]);
  const t0 = ends + w * 0.3, t1 = len - ends - w * 0.3;
  if (t1 <= t0) return;
  const gap = w * 0.86, n = Math.max(1, Math.floor((t1 - t0) / gap)), g = (t1 - t0) / n;
  for (let i = 0; i < n; i++) {
    const up = i % 2 ? 1 : -1, [cx, cy] = P(t0 + (i + 0.5) * g, up * w * 0.05);
    D.hole(crescent(cx, cy, w * 0.27, Math.atan2(ny * up, nx * up), 0.48));
    if (i < n - 1) D.hole(circle(...P(t0 + (i + 1) * g, -up * w * 0.2), w * 0.06, 10));
  }
  if (notch) {
    const m = Math.max(1, Math.floor((t1 - t0) / (w * 0.62)));
    for (let i = 0; i <= m; i++) D.hole(circle(...P(lerp(t0, t1, i / m), (notch * w) / 2), w * 0.2, 14));
  }
}

/**
 * A flowering spray rising from (0, 0) to about 100 high and leaning toward +x: a tapering
 * branch with side twigs, blossoms, buds and leaves, and a bird on the top twig facing +x.
 */
export function spray(D, { h = 100, bird: withBird = true, seed = 5 } = {}) {
  const k = h / 100, P = (x, y) => [x * k, y * k];
  const main = [P(0, 0), P(-3, -22), P(1, -44), P(9, -62), P(20, -74), P(30, -79)];
  D.body(band(spline(main, false, 1.5), 4.2 * k, 0.7));
  const twigs = [
    { at: [P(-1.5, -24), P(-14, -36), P(-19, -47)], bloom: P(-19, -48), r: 6.4, leaves: [[P(-8, -31), P(-15, -26)]] },
    { at: [P(0.5, -40), P(14, -46), P(21, -44)], bloom: P(22, -44), r: 5.4, leaves: [[P(9, -45), P(14, -54)]] },
    { at: [P(6, -58), P(-4, -70), P(-6, -82)], bloom: P(-6, -83), r: 5.8, leaves: [[P(-1, -66), P(-11, -66)]] },
    { at: [P(-2.5, -12), P(-12, -16)], bloom: null, r: 0, leaves: [[P(-11, -16), P(-22, -14)]] },
  ];
  for (const t of twigs) {
    D.body(band(spline(t.at, false, 1.2), 2.2 * k, 0.5));
    for (const [a, b] of t.leaves) leaf(D, a[0], a[1], b[0], b[1], 4.6 * k);
    if (t.bloom) blossom(D, { x: t.bloom[0], y: t.bloom[1], r: t.r * k, n: 5, turn: hash(seed, t.r * 10) * TAU });
  }
  // buds along the branch
  for (const [x, y, a] of [[4, -50, -0.5], [-4, -30, -2.4], [16, -70, -1.2]]) D.body(drop(...P(x, y), 6 * k, 3.6 * k, a));
  if (withBird) D.place(B => bird(B), { at: P(27, -84), scale: 0.26 * k });
}

/**
 * A square window flower, 100 across and centred, folded on its middles and diagonals before
 * it was cut (so it has the eight-fold symmetry of radialFolds(3)): notched edges with moon
 * nicks inside them, a motif in each corner, rings round a solid middle. `variant` (0–3)
 * changes the motifs; `numeral` is cut out of the middle once the sheet is open.
 */
export function squareFlower(D, { variant = 0, numeral = null, font = null } = {}) {
  const v = variant % 4, Q = Math.PI / 4;
  D.body(rect(-50, -50, 50, 50));
  D.radial(4, F => {
    // the edge: moon nicks just inside it, horns out, with a punch between each pair
    moonsAlong(F, [[45, 0], [45, 41]], { r: 2.4, gap: 6.9, side: -1, thick: 0.48, offset: 3.4 });
    dotsAlong(F, [[45.2, 0], [45.2, 36]], { r: 0.75, gap: 6.9, offset: 6.9 });
    // the corner
    if (v === 0) {
      for (const a of [Q, Q + Math.PI / 2, Q - Math.PI / 2, Q + Math.PI]) F.hole(lens(...polar(2.2, a, 35, 35), ...polar(9.5, a, 35, 35), 3.4, 1.1));
      F.hole(circle(35, 35, 1.3, 10));
    } else if (v === 1) {
      for (let i = 0; i < 6; i++) { const a = Q + (i * TAU) / 6; F.hole(lens(...polar(2, a, 35.5, 35.5), ...polar(8.4, a, 35.5, 35.5), 2.9, 1.2)); }
    } else if (v === 2) {
      F.hole(crescent(35, 35, 8.2, Q + Math.PI, 0.42));
      F.hole(circle(...polar(3.2, Q, 35, 35), 2.1, 12));
    } else {
      F.hole(rotSquare(35, 35, 7.6));
      F.body(rotSquare(35, 35, 4.6));
      F.hole(circle(35, 35, 1.6, 10));
    }
    // the rings round the middle
    if (v % 2 === 0) teethRing(F, { r0: 21.5, r1: 30, a1: Q, n: 5, w: 0.6 });
    else moonRing(F, { r: 26, a1: Q, n: 3, size: 3.3, out: true });
    dotRing(F, { r: 33, a1: Q, n: 3, size: 0.95 });
    if (v === 2) petalRing(F, { r0: 35, r1: 47, a1: Q, n: 1, w: 3.6, bulge: 1.3 });
    else F.hole(lens(...polar(35.5, Q / 2), ...polar(46, Q / 2), v === 3 ? 4.6 : 3.4, 1.2));
    F.hole(lens(...polar(22, 0), ...polar(39, 0), 1.6));
  });
  // the middle: a ring of slits round a solid disc, the numeral cut out of it last
  D.radial(4, F => F.hole(lens(...polar(19.2, Q / 2 - 0.3), ...polar(19.2, Q / 2 + 0.3), 1.4)), { mirror: false });
  if (numeral !== null && numeral !== undefined) D.text(String(numeral), { x: 0, y: 9.8, font: font || `400 29px ${"'Rakkas', Georgia, serif"}`, align: 'center', hole: true, flat: true });
}

const rotSquare = (x, y, r) => [[x, y - r], [x + r, y], [x, y + r], [x - r, y]];

/**
 * A bird cut out of the sheet (the card shows through its shape), head toward +x, about 46
 * long: body, head, beak and tail are cut; an eye and a wing with three slits are left
 * standing in the hole.
 */
export function birdHole(D) {
  D.hole(ellipse(0, 0, 12.5, 7.6, -0.22, 40));
  D.hole(circle(11.5, -8.2, 5.2, 28));
  D.hole([[15.8, -10.4], [22.5, -8.2], [15.8, -6]]);
  D.hole(lens(-7, 2.2, -27, 11.5, 7.6, 1.1));
  D.hole(lens(-7, 1.5, -25, 3.5, 5.2, 1.1));
  D.body(circle(12.6, -9.2, 1.35, 12));
  D.body(lens(8, -2.6, -13, 2.2, 6.4, 1.2));
  for (const [x0, y0, x1, y1] of [[2, -1.4, -6, 0.6], [3, 0.8, -8, 2.6], [-1, -3, -9, -1.2]]) D.hole(lens(x0, y0, x1, y1, 0.9));
}

/**
 * The big window flower of the fold-and-cut block, 100 across and centred, eight-fold like
 * radialFolds(3): a border of moons, a fan in each corner, eight birds cut out in pairs facing
 * across the diagonals and the middles, a ring of saw-teeth and a blossom in the middle.
 */
export function foldFlower(D) {
  const Q = Math.PI / 4;
  D.body(rect(-50, -50, 50, 50));
  D.radial(4, F => {
    moonsAlong(F, [[45.6, 0], [45.6, 41.5]], { r: 2.3, gap: 6.2, side: -1, thick: 0.48, offset: 3.1 });
    dotsAlong(F, [[48.2, 0], [48.2, 44]], { r: 0.7, gap: 3.1, offset: 1.55 });
    // the corner fan, opening inward
    for (const a of [-0.42, 0, 0.42]) F.hole(lens(...polar(3, Q + Math.PI + a, 42, 42), ...polar(14, Q + Math.PI + a, 42, 42), 3.2, 1.15));
    F.hole(crescent(...polar(19, Q + Math.PI, 42, 42), 3.3, Q, 0.5));
    // the birds, standing outward, facing the diagonal
    F.place(B => birdHole(B), { at: polar(30.5, Q / 2 + 0.02), angle: Q / 2 + Math.PI / 2 + 0.02, scale: 0.5 });
    F.hole(crescent(...polar(39, Q / 2), 2.2, Q / 2, 0.5));
    F.hole(lens(...polar(23, 0.02), ...polar(36, 0.02), 1.8));
    // round the middle: saw-teeth, then the blossom's petals
    teethRing(F, { r0: 12.5, r1: 18.5, a1: Q, n: 4, w: 0.6 });
    petalRing(F, { r0: 3.6, r1: 10.4, a1: Q, n: 1, w: 3.8, bulge: 1.25 });
    F.hole(circle(...polar(8.6, 0), 0.9, 10));
  });
}

/**
 * A lace column 20 wide standing on y = 0 and `h` high (it runs on `under` below its foot, to
 * stay tucked behind a band): slits down both sides, lozenges and moon pairs down the middle,
 * and a crown on top, a scalloped fan, or for the `rich` one a blossom between two leaves.
 */
export function laceColumn(D, { h = 60, under = 0, rich = false } = {}) {
  const w = 20, hw = w / 2;
  D.body(rect(-hw, -h, hw, under));
  if (rich) {
    D.body(band([[0, -h + 1], [0, -h - 9]], 2.6));
    leaf(D, 0.5, -h - 4, 11, -h - 10.5, 5.2, { veins: false });
    leaf(D, -0.5, -h - 4, -11, -h - 10.5, 5.2, { veins: false });
    blossom(D, { x: 0, y: -h - 15.5, r: 8.4, n: 6 });
  } else {
    // a fan wider than the column, scalloped, with five ribs cut through it
    const R = hw * 1.45, fan = [[hw, -h + 0.5], [hw, -h], [R * 0.98, -h]];
    for (let i = 0; i <= 100; i++) { const t = i / 100, a = -t * Math.PI, rr = R * (0.9 + 0.1 * Math.abs(Math.sin(t * 5 * Math.PI))); fan.push(polar(rr, a, 0, -h)); }
    fan.push([-R * 0.98, -h], [-hw, -h], [-hw, -h + 0.5]);
    D.body(fan);
    for (let i = 0; i < 5; i++) { const a = -Math.PI * (i + 0.5) / 5; D.hole(lens(...polar(3.2, a, 0, -h), ...polar(R * 0.78, a, 0, -h), 2.3, 1.15)); }
    D.hole(crescent(0, -h - 0.6, 1.9, -Math.PI / 2, 0.5));
  }
  // slits down the sides, closed off at the top
  for (const sx of [-1, 1]) D.hole(band([[sx * (hw - 2.6), -h + 3.4], [sx * (hw - 2.6), under + 2]], 0.9));
  // down the middle: lozenge, moon pair, lozenge, …
  let i = 0;
  for (let y = -h + 8; y < under - 4; y += 9.5, i++) {
    if (i % 2 === 0) { D.hole(rotSquare(0, y, 4.4)); D.body(rotSquare(0, y, 1.9)); }
    else { D.hole(crescent(0, y - 1.6, 2.7, -Math.PI / 2, 0.5)); D.hole(crescent(0, y + 1.6, 2.7, Math.PI / 2, 0.5)); }
    if (rich) for (const sx of [-1, 1]) D.hole(circle(sx * 4.9, y + 4.75, 0.9, 10));
  }
}

export { clamp, drop, ellipse };
