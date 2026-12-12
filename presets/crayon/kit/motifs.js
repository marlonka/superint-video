/**
 * crayon motifs: the things of a picture book, as a child with a good eye draws them: a shape
 * gone round in dark crayon and coloured in, strokes back and forth, a little over the line.
 * Every builder takes its place and size in sheet pixels and returns groups of strokes ({fill,
 * line, …}) for a scene to put in a `Sheet` and time with `when`; `ring` where a scene needs the
 * shape. Nothing here copies a known book, character or picture: the hedgehog, the hills, the
 * sun and the rest are built from simple geometry and a seed.
 */
import { CRAYON, TAU, clamp, lerp, rng, vn, curveOf, ellipse, blob, resample, colour, colourArea, outline, line, mkStroke } from './crayon.js';

/** A shape gone round and coloured in: {fill, line, ring}. o: col, lineCol, angle, gap, w, lw, p, seed. */
export function shape(ring, { col = CRAYON.red, lineCol = CRAYON.black, angle = -0.55, gap = 7, w = 6, lw = 2.6, p = 0.85, over = 0.6, seed = 'shape', noLine = false, keep = null, area = 0 } = {}) {
  const o = { col, angle, gap, w, p, over, seed: `${seed}f`, keep };
  return { ring, fill: area ? colourArea([ring], { ...o, patch: area, spread: 0.2 }) : colour([ring], o), line: noLine ? [] : outline(ring, { col: lineCol, w: lw, seed: `${seed}l` }) };
}

/** A round sun at (cx, cy), radius R: the disc coloured in, its rim, rays long and short by turns. */
export function sun(cx, cy, R, { u = 10, seed = 'sun', n = 14 } = {}) {
  const r = rng(seed), ring = ellipse(cx, cy, R, R, 64);
  const S = shape(ring, { col: CRAYON.yellow, lineCol: CRAYON.orange, angle: -0.7, gap: u * 0.75, w: u * 0.62, lw: u * 0.32, p: 0.95, seed });
  const rays = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.12, l = R * (i % 2 ? 0.45 : 0.72) * (0.85 + 0.3 * r()), a0 = R * 1.22;
    rays.push(...line([[cx + Math.cos(a) * a0, cy + Math.sin(a) * a0], [cx + Math.cos(a + 0.04) * (a0 + l * 0.5), cy + Math.sin(a + 0.04) * (a0 + l * 0.5)], [cx + Math.cos(a) * (a0 + l), cy + Math.sin(a) * (a0 + l)]], { w: u * 0.3, col: i % 3 ? CRAYON.orange : CRAYON.yellow, p: 0.95, seed: i + 3 }));
  }
  return { ...S, rays };
}

/** A cloud: a bumpy outline in blue round bare paper, a little white wax and a blue shade at its foot. */
export function cloud(cx, cy, rx, ry, { u = 10, seed = 'cloud' } = {}) {
  const ring = blob(cx, cy, rx, ry, { bumps: 6, depth: 0.28, seed });
  const shade = colour([ring], { col: CRAYON.sky, angle: -0.1, gap: u * 0.9, w: u * 0.55, p: 0.4, over: 0, seed: `${seed}s`, keep: (x, y) => y > cy + ry * 0.35 });
  return { ring, fill: [...colour([ring], { col: CRAYON.white, angle: -0.3, gap: u * 0.9, w: u * 0.7, p: 0.9, over: 0, seed: `${seed}w` }), ...shade], line: outline(ring, { col: CRAYON.blue, w: u * 0.26, seed: `${seed}l` }) };
}

/** A hill from x0 to x1 standing on `base`, its top at `top` (a gentle hump, `lean` shifts it). */
export function hill(x0, x1, base, top, { col = CRAYON.green, lineCol = null, u = 10, seed = 'hill', lean = 0, angle = -0.35 } = {}) {
  const ring = [...curveOf(t => [lerp(x0, x1, t), base - (base - top) * Math.pow(Math.sin(Math.PI * clamp(t + lean * Math.sin(Math.PI * t))), 0.9) - u * 0.6 * (vn(t * 4, 1, seed.length) - 0.5)], 60), [x1, base + u * 40], [x0, base + u * 40]];
  return shape(ring, { col, lineCol: lineCol || CRAYON.black, angle, gap: u * 1.0, w: u * 0.72, lw: u * 0.28, p: 0.75, over: 0, seed, area: u * 30 });
}

/** A round tree at (x, base), `h` tall: a trunk, a bumpy crown coloured in, a few red apples (`fruit`). */
export function tree(x, base, h, { u = 10, seed = 'tree', crown = CRAYON.green, fruit = 0 } = {}) {
  const r = rng(seed), tw = h * 0.07, cy = base - h * 0.62, cr = h * 0.36, ring = blob(x, cy, cr, cr * 0.92, { bumps: 8, depth: 0.2, seed });
  // the trunk goes up to the crown's lower edge
  const top = Math.max(...ring.filter(([px]) => Math.abs(px - x) < tw * 1.2).map(([, py]) => py), cy) - u * 0.4;
  const trunk = shape([[x - tw, base], [x - tw * 0.8, top], [x + tw * 0.8, top], [x + tw, base]], { col: CRAYON.brown, angle: -1.45, gap: u * 0.55, w: u * 0.45, lw: u * 0.24, p: 1, seed: `${seed}t` });
  const C = shape(ring, { col: crown, angle: -0.6 + r() * 0.3, gap: u * 0.9, w: u * 0.6, lw: u * 0.26, p: 0.82, over: 0.3, seed: `${seed}c` });
  // A second crayon scumbles the shadow edge of the canopy.
  C.fill.push(...colour([ring], {
    col: CRAYON.teal, angle: 0.5, gap: u * 0.95, w: u * 0.61, p: 0.7,
    seed: seed + 'shade', keep: (px, py) => py - cy + (px - x) * 0.45 > cr * 0.43,
  }));
  const apples = [];
  for (let i = 0; i < fruit; i++) {
    // Spiral placement keeps the apples distinct, including their leaves.
    const a = i * 2.4 + r() * 0.44, d = Math.sqrt((i + 0.5) / fruit) * cr * 0.72;
    const ax = x + Math.cos(a) * d, ay = cy + Math.sin(a) * d;
    const radius = Math.min(cr * 0.16, 1.6 * u) * (0.9 + r() * 0.2);
    const A = shape(ellipse(ax, ay, radius, radius * 0.94, 24), {
      col: CRAYON.red, angle: -0.5, gap: u * 0.4, w: u * 0.38, lw: u * 0.2, p: 0.95, seed: seed + 'a' + i,
    });
    const detail = (col, width, pts) => line(pts.map(([dx, dy]) => [ax + radius * dx, ay + radius * dy]),
      { w: Math.max(1.2, radius * width), col, p: 1, seed: i });
    apples.push(...A.fill, ...A.line,
      ...detail(CRAYON.brown, 0.22, [[0, -0.74], [0.2, -1.5]]),
      ...detail(CRAYON.lime, 0.46, [[0.08, -1], [0.8, -1.24]]),
      ...detail(CRAYON.peach, 0.26, [[-0.58, -0.04], [-0.38, -0.48]]));
  }
  return { fill: [...trunk.fill, ...C.fill], line: [...trunk.line, ...C.line], fruit: apples, ring: C.ring, trunk, crown: C };
}

/** A fir: tiers of zigzag branches round a trunk, coloured dark green. */
export function fir(x, base, h, { u = 10, seed = 'fir', col = CRAYON.teal } = {}) {
  const w = h * 0.42, tiers = 4, ring = [];
  const L = [], R = [];
  for (let i = 0; i < tiers; i++) {
    const f0 = i / tiers, f1 = (i + 1) / tiers, y0 = base - h * 0.1 - (h * 0.9) * (1 - f0), y1 = base - h * 0.1 - (h * 0.9) * (1 - f1), hw = w * 0.5 * (0.35 + 0.65 * f1);
    L.push([x - hw * 0.45, y0 + (y1 - y0) * 0.15], [x - hw, y1]); R.push([x + hw * 0.45, y0 + (y1 - y0) * 0.15], [x + hw, y1]);
  }
  ring.push([x, base - h], ...R, [x + w * 0.06, base - h * 0.1], [x + w * 0.06, base], [x - w * 0.06, base], [x - w * 0.06, base - h * 0.1], ...L.reverse());
  return shape(ring, { col, angle: -0.9, gap: u * 0.7, w: u * 0.55, lw: u * 0.24, p: 0.9, seed });
}

/** A flower at (x, y): five round petals round a centre, a stem down to `base` with a leaf. */
export function flower(x, y, s, { u = 10, col = CRAYON.pink, seed = 'flower', base = null } = {}) {
  const fill = [], ln = [];
  if (base != null) { ln.push(...line([[x, y + s * 0.4], [x + s * 0.1, (y + base) / 2], [x, base]], { w: u * 0.22, col: CRAYON.green, p: 0.95, seed: 3 })); const lf = shape(ellipse(x + s * 0.45, (y + base) / 2 + s * 0.2, s * 0.42, s * 0.16, 24, -0.5), { col: CRAYON.green, lineCol: CRAYON.green, angle: 0.5, gap: u * 0.35, w: u * 0.3, lw: u * 0.15, seed: `${seed}lf` }); fill.push(...lf.fill); ln.push(...lf.line); }
  const roll = rng(seed + '-petals');
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - Math.PI / 2 + (roll() - 0.5) * 0.36;
    const petal = ellipse(x + Math.cos(a) * s * 0.43, y + Math.sin(a) * s * 0.43,
      s * (0.31 + 0.11 * roll()), s * 0.262, 24, a);
    const P = shape(petal, { col, lineCol: CRAYON.black, angle: a, gap: u * 0.35, w: u * 0.32,
      lw: u * 0.16, p: 0.95, seed: seed + 'p' + i });
    fill.push(...P.fill); ln.push(...P.line);
    const edge = [0.24, 0.51].map(k => [x + Math.cos(a) * s * k, y + Math.sin(a) * s * k]);
    ln.push(...line(edge, { w: s * 0.08, col: CRAYON.peach, p: 0.8, seed: i }));
  }
  const C = shape(ellipse(x, y, s * 0.24, s * 0.24, 24), { col: CRAYON.yellow, angle: 0.3, gap: u * 0.3, w: u * 0.3, lw: u * 0.16, p: 1, seed: `${seed}c` });
  return { fill: [...fill, ...C.fill], line: [...ln, ...C.line] };
}

/** A five-pointed star at (x, y), radius r. */
export const starRing = (x, y, r, rot = 0, seed = 'star') => { const q = rng(seed); return curveOf(t => { const k = Math.round(t * 10) % 10, a = (k / 10) * TAU - Math.PI / 2 + rot + (q() - 0.5) * 0.12, rr = (k % 2 ? r * 0.46 : r) * (0.88 + 0.24 * q()); return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; }, 10).slice(0, -1); };
export function star(x, y, r, { u = 10, col = CRAYON.yellow, lineCol = CRAYON.orange, seed = 'star', rot = 0 } = {}) {
  return shape(starRing(x, y, r, rot, seed), { col, lineCol, angle: -0.6, gap: Math.max(3, r * 0.2), w: Math.max(2.4, r * 0.17), lw: Math.max(1.4, u * 0.15), p: 1, over: 0.2, seed });
}
/** A twinkle: a little cross of two or three short strokes. */
export function twinkle(x, y, r, { u = 10, col = CRAYON.white, seed = 'tw', arms = 2 } = {}) {
  const q = rng(seed), a0 = q() * Math.PI, out = [];
  for (let i = 0; i < arms; i++) { const a = a0 + (i * Math.PI) / arms; out.push(...line([[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], { w: Math.max(1.4, u * 0.17), col, p: 1, seed: i })); }
  return out;
}

/** A crescent moon at (cx, cy), radius R, its hollow toward `dir` (−1 left, 1 right). */
export function crescent(cx, cy, R, { u = 10, seed = 'moon', dir = 1 } = {}) {
  const c2 = [cx + dir * R * 0.5, cy - R * 0.12], r2 = R * 0.86, out = a => [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
  const tc = Math.atan2(c2[1] - cy, c2[0] - cx);
  let phi = 0; while (phi < Math.PI && Math.hypot(out(tc + phi)[0] - c2[0], out(tc + phi)[1] - c2[1]) < r2) phi += 0.01;
  const ring = curveOf(t => out(tc + phi + t * (TAU - 2 * phi)), 80);
  const A = q => Math.atan2(q[1] - c2[1], q[0] - c2[0]), a2 = A(out(tc - phi)), a1 = A(out(tc + phi));
  // back along the inner circle on its side toward the moon's centre
  let d = a1 - a2; while (d <= -Math.PI) d += TAU; while (d > Math.PI) d -= TAU;
  if (Math.cos(a2 + d / 2 - (tc + Math.PI)) < 0) d = d > 0 ? d - TAU : d + TAU;
  ring.push(...curveOf(t => [c2[0] + Math.cos(a2 + d * t) * r2, c2[1] + Math.sin(a2 + d * t) * r2], 60).slice(1, -1));
  return shape(ring, { col: CRAYON.yellow, lineCol: CRAYON.orange, angle: -1.1, gap: u * 0.5, w: u * 0.45, lw: u * 0.26, p: 0.97, seed });
}

/** A rainbow: bands of colour as arcs round (cx, cy) from radius r0 outward, each `bw` wide, drawn in strokes along the arc. */
export function rainbow(cx, cy, r0, bw, { u = 10, cols = [CRAYON.violet, CRAYON.blue, CRAYON.green, CRAYON.yellow, CRAYON.orange, CRAYON.red], seed = 'rainbow', a0 = Math.PI * 1.02, a1 = Math.PI * 1.98 } = {}) {
  const r = rng(seed), bands = [];
  cols.forEach((col, i) => {
    const out = [], n = Math.max(2, Math.round(bw / (u * 0.7)));
    for (let k = 0; k < n; k++) {
      const rr = r0 + i * bw + (k + 0.5) * (bw / n), s0 = a0 + r() * 0.04, s1 = a1 - r() * 0.04;
      const pts = curveOf(t => { const a = lerp(s0, s1, k % 2 ? 1 - t : t); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }, 90);
      out.push(mkStroke(pts, { w: u * 0.55, col, p: 0.85, wobble: 0.6, seed: i * 10 + k }));
    }
    bands.push(out);
  });
  return { bands };
}

/** A path winding through `pts` (its middle line), `w` wide (or w(t), t 0…1 along it): sandy, edged in brown. */
export function path(pts, w, { u = 10, seed = 'path' } = {}) {
  const P = resample(pts, 6), L = [], R = [], wf = typeof w === 'function' ? w : () => w;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = wf(i / (P.length - 1)) * 0.5 * (0.85 + 0.3 * vn(i * 0.1, 2, 7));
    L.push([P[i][0] - (dy / l) * k, P[i][1] + (dx / l) * k]); R.push([P[i][0] + (dy / l) * k, P[i][1] - (dx / l) * k]);
  }
  const ring = [...L, ...R.reverse()];
  return { ring, fill: colour([ring], { col: CRAYON.tan, angle: 0.3, gap: u * 0.6, w: u * 0.5, p: 0.75, over: 0.2, seed }), line: [...outline(L, { col: CRAYON.brown, w: u * 0.2, closed: false, seed: `${seed}a` }), ...outline(R.reverse(), { col: CRAYON.brown, w: u * 0.2, closed: false, seed: `${seed}b` })] };
}

/**
 * A hedgehog standing at (x, y) (between its feet), `s` long, facing `dir` (1 right, −1 left): a
 * dome of spines in brown with darker spines on it, a pointed light face with a round black
 * nose, a bright eye, a little ear and a pink cheek, two dark feet. Returns {fill, line,
 * spines, face, ring}.
 */
export function hedgehog(x, y, s, { u = 10, dir = 1, seed = 'hedgehog', sleep = false } = {}) {
  const r = rng(seed), M = ([a, b]) => [x + dir * a * s, y + b * s], lw = Math.max(1.4, s * 0.012);
  const cx = -0.08, cy = -0.02, rx = 0.42, ry = 0.44, dome = a => [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  // the spiky back from the tail over the top to the forehead
  const a0 = Math.PI * 1.02, a1 = Math.PI * 1.74, n = 15, back = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = lerp(a0, a1, i / (n * 2)), k = i % 2 ? 1.16 + 0.05 * r() : 1, [px, py] = dome(a), lean = i % 2 ? -0.05 : 0;
    back.push([cx + (px - cx) * k + lean, cy + (py - cy) * k]);
  }
  const [fx, fy] = dome(a1);
  const snout = [[fx + 0.06, fy + 0.04], [0.38, -0.2], [0.47, -0.15], [0.52, -0.125], [0.5, -0.085], [0.4, -0.05], [0.26, -0.015], [0.16, 0]];
  const ring = [...back, ...snout, [-0.3, 0], [-0.47, -0.02]].map(M);
  const body = colour([ring], { col: CRAYON.brown, angle: -1.1, gap: s * 0.032, w: s * 0.026, p: 0.85, over: 0.2, seed: `${seed}b` });
  // the face, lighter, its edge against the spines a soft curve
  const faceRing = [[fx, fy], ...snout, [0.12, -0.1], [0.15, -0.22]].map(M);
  const face = colour([faceRing], { col: CRAYON.peach, angle: 0.5 * dir, gap: s * 0.024, w: s * 0.02, p: 0.95, over: 0.1, seed: `${seed}f` });
  const faceLine = outline([[fx + 0.01, fy + 0.02], [0.15, -0.22], [0.12, -0.1], [0.16, 0]].map(M), { col: CRAYON.brown, w: lw * 0.8, closed: false, seed: `${seed}fl` });
  // spines: short dark strokes leaning back, in two rows under the rim
  const spines = [];
  for (let i = 0; i < 30; i++) {
    const a = lerp(a0 + 0.08, a1 - 0.1, (i + r() * 0.8) / 30), k = i % 2 ? 0.78 : 0.56 + 0.1 * r(), [px, py] = dome(a), bx = cx + (px - cx) * k, by = cy + (py - cy) * k;
    const d = a - 0.55, l = 0.11 + 0.04 * r();
    spines.push(...line([[bx, by], [bx + Math.cos(d) * l, by + Math.sin(d) * l]].map(M), { w: lw * 0.9, col: i % 4 ? CRAYON.black : CRAYON.tan, p: 0.8, seed: i }));
  }
  const dot = (cx2, cy2, rr, col, sd) => { const E = ellipse(...M([cx2, cy2]), rr * s, rr * s * 0.95, 20); return [...colour([E], { col, angle: 0.6, gap: Math.max(2, rr * s * 0.5), w: Math.max(1.6, rr * s * 0.45), p: 1, over: 0, seed: sd }), ...outline(E, { col, w: lw * 0.7, p: 1, seed: `${sd}l` })]; };
  const eye = sleep ? line(curveOf(t => M([0.27 + t * 0.07, -0.245 + Math.sin(t * Math.PI) * 0.022]), 8), { w: lw * 0.9, col: CRAYON.black, p: 1, seed: 11 })
    : [...dot(0.3, -0.25, 0.042, CRAYON.black, `${seed}e`), ...dot(0.3 - 0.014, -0.25 - 0.016, 0.013, CRAYON.white, `${seed}g`)];
  const nose = dot(0.51, -0.118, 0.042, CRAYON.black, `${seed}n`);
  const cheek = colour([ellipse(...M([0.31, -0.14]), s * 0.045, s * 0.026, 16)], { col: CRAYON.pink, angle: 0.2, gap: s * 0.018, w: s * 0.016, p: 0.85, over: 0, seed: `${seed}c` });
  const mouth = line([[0.45, -0.07], [0.41, -0.055], [0.37, -0.062]].map(M), { w: lw * 0.7, col: CRAYON.black, p: 0.9, seed: 7 });
  const ear = shape(curveOf(t => { const a = Math.PI * (1 + t); return M([0.215 + Math.cos(a) * 0.045, -0.36 + Math.sin(a) * 0.05]); }, 12), { col: CRAYON.peach, lineCol: CRAYON.brown, angle: 0.3, gap: s * 0.018, w: s * 0.016, lw: lw * 0.8, p: 0.95, seed: `${seed}r` });
  const feet = [-0.24, 0.1].map((fx2, i) => { const E = ellipse(...M([fx2, -0.005]), s * 0.07, s * 0.034, 18); return { fill: colour([E], { col: CRAYON.black, angle: 0, gap: s * 0.02, w: s * 0.018, p: 0.9, over: 0, seed: `${seed}ft${i}` }), line: outline(E, { col: CRAYON.black, w: lw * 0.8, seed: `${seed}ftl${i}` }) }; });
  return {
    ring,
    fill: [...feet.flatMap(f => f.fill), ...body, ...face, ...cheek, ...ear.fill],
    line: [...feet.flatMap(f => f.line), ...outline(ring, { col: CRAYON.black, w: lw, seed: `${seed}l` }), ...faceLine, ...ear.line],
    spines,
    face: [...eye, ...nose, ...mouth],
  };
}

/**
 * A wax crayon lying from (x, y) to the right (or standing up from it, `vertical`), `len` long and
 * `th` thick: its body in its own colour, rounded by a light streak and a darker edge, a paper
 * wrapper in a paler tint with dark bands at both ends, and a cone sharpened to a worn, flat point.
 * Returns {fill, line, tip: [x, y]}.
 */
export function crayonStick(x, y, len, th, col, { u = 10, seed = 'stick', vertical = false } = {}) {
  const tipL = Math.min(th * 0.8, len * 0.32), bodyL = Math.max(th * 0.5, len - tipL), h = th / 2;
  const P = ([a, b]) => (vertical ? [x + b, y - a] : [x + a, y + b]);
  const body = [[0, -h], [bodyL, -h], [bodyL, h], [0, h]].map(P);
  const tip = [[bodyL - 0.2, -h], [bodyL + tipL * 0.88, -h * 0.34], [bodyL + tipL, -h * 0.2], [bodyL + tipL, h * 0.2], [bodyL + tipL * 0.88, h * 0.34], [bodyL - 0.2, h]].map(P);
  const w0 = th * 0.25, wrapL = Math.max(bodyL * 0.5, Math.min(bodyL * 0.8, bodyL - th * 0.6)), wrap = [[w0, -h * 1.05], [w0 + wrapL, -h * 1.05], [w0 + wrapL, h * 1.05], [w0, h * 1.05]].map(P);
  const B = shape(body, { col, angle: vertical ? -1.3 : -0.25, gap: u * 0.5, w: u * 0.5, lw: u * 0.24, p: 0.97, seed: `${seed}b` });
  const T = shape(tip, { col, angle: vertical ? -0.35 : 1.2, gap: u * 0.38, w: u * 0.36, lw: u * 0.22, p: 1, seed: `${seed}t` });
  const Wr = shape(wrap, { col, lineCol: CRAYON.black, angle: vertical ? -1.45 : -0.1, gap: u * 0.75, w: u * 0.5, lw: u * 0.2, p: 0.5, seed: `${seed}w` });
  const across = (a, wd, sd) => line([P([a, -h * 0.98]), P([a, h * 0.98])], { w: wd, col: CRAYON.black, p: 0.95, seed: sd });
  const bands = [[0.07, 0.32], [0.14, 0.18], [0.86, 0.18], [0.93, 0.32]].flatMap(([f, wd], k) => across(w0 + wrapL * f, u * wd, k + 1));
  // light falls from the left: a bright streak down the body, a darker edge on the other side
  const streak = line([P([th * 0.1, -h * 0.5]), P([bodyL + tipL * 0.6, -h * 0.42])], { w: Math.max(1.2, th * 0.07), col: CRAYON.white, p: 0.75, seed: 7 });
  const shade = line([P([th * 0.1, h * 0.62]), P([bodyL, h * 0.62])], { w: Math.max(1.2, th * 0.11), col, p: 1, seed: 8 });
  return { fill: [...B.fill, ...T.fill, ...Wr.fill, ...shade, ...bands, ...streak], line: [...B.line, ...T.line, ...Wr.line], tip: P([bodyL + tipL, 0]), wrap: [P([w0 + wrapL / 2, 0])] };
}

/** A mountain from x0 to x1 on `base`, its peak at (px, top): grey-violet with a snow cap. */
export function mountain(x0, x1, base, px, top, { u = 10, seed = 'mount', col = CRAYON.violet } = {}) {
  const ring = [[x0, base], [lerp(x0, px, 0.5), lerp(base, top, 0.55) + u], [px, top], [lerp(px, x1, 0.5), lerp(top, base, 0.45)], [x1, base]];
  const M = shape(resample([...ring, ring[0]], 4).slice(0, -1), { col, angle: -0.9, gap: u * 0.85, w: u * 0.7, lw: u * 0.26, p: 0.75, seed });
  const cap = [[lerp(px, x0, 0.22), lerp(top, base, 0.22)], [px, top], [lerp(px, x1, 0.22), lerp(top, base, 0.22)], [lerp(px, x1, 0.1), lerp(top, base, 0.17)], [px, lerp(top, base, 0.24)], [lerp(px, x0, 0.1), lerp(top, base, 0.16)]];
  const C = shape(cap, { col: CRAYON.white, lineCol: CRAYON.black, angle: -0.5, gap: u * 0.5, w: u * 0.5, lw: u * 0.2, p: 1, seed: `${seed}c` });
  const shade = colour([[[px, top], ring[3], ring[4], [px - u, base],
    [px + 1.5 * u, lerp(top, base, 0.61)], [px - 0.4 * u, lerp(top, base, 0.42)]]],
    { col: CRAYON.navy, angle: 1.08, gap: u * 0.79, w: u * 0.56, p: 0.79, seed: seed + 'shade' });
  return { fill: [...M.fill, ...shade, ...C.fill], line: [...M.line, ...C.line], ring };
}

/** Grass: short blades leaning a little, along the top edge y(x) from x0 to x1, `n` of them. */
export function grass(x0, x1, y, { u = 10, n = 60, h = 2.2, col = CRAYON.green, seed = 'grass' } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + r()) / n), b = y(x) + u * 0.4, l = u * h * (0.6 + 0.7 * r()), lean = (r() - 0.4) * l * 0.5;
    out.push(...line([[x, b], [x + lean * 0.4, b - l * 0.55], [x + lean, b - l]], { w: u * 0.17, col: r() < 0.3 ? CRAYON.lime : col, p: 0.95, seed: i }));
  }
  return out;
}

/** A land shape under the edge y(x) from x0 to x1 down to `bottom`: {ring}. */
export const land = (x0, x1, y, bottom, n = 80) => [...curveOf(t => [lerp(x0, x1, t), y(lerp(x0, x1, t))], n), [x1, bottom], [x0, bottom]];

/** The skyline over hills (from hill()) and a base edge y0(x): x → the highest ground. */
export function skyline(hills, y0 = () => Infinity) {
  return x => {
    let y = y0(x);
    for (const h of hills) {
      const t = h.ring;
      for (let k = 0; k + 1 < 61; k++) if ((t[k][0] - x) * (t[k + 1][0] - x) <= 0) { const f = (x - t[k][0]) / ((t[k + 1][0] - t[k][0]) || 1); y = Math.min(y, lerp(t[k][1], t[k + 1][1], f)); break; }
    }
    return y;
  };
}

/** A point at fraction f (0…1) of the way along a polyline, and the direction there. */
export function along(pts, f) {
  let tot = 0; const d = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); d.push(l); tot += l; }
  let s = clamp(f) * tot;
  for (let i = 0; i < d.length; i++) { if (s <= d[i] || i === d.length - 1) { const t = d[i] ? clamp(s / d[i]) : 0, a = pts[i], b = pts[i + 1]; return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / (d[i] || 1), dy: (b[1] - a[1]) / (d[i] || 1) }; } s -= d[i]; }
  return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 };
}

/** An apple at (x, y), radius r: red, a little shine, a stalk and a leaf. */
export function apple(x, y, r, { u = 10, seed = 'apple', col = CRAYON.red } = {}) {
  const ring = curveOf(t => { const a = t * TAU, k = 1 - 0.12 * Math.pow(Math.max(0, -Math.sin(a)), 6); return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * 0.95 * (a > Math.PI ? 1 - 0.08 * Math.exp(-Math.pow((a - 1.5 * Math.PI) * 3, 2)) : 1)]; }, 40).slice(0, -1);
  const A = shape(ring, { col, angle: -0.7, gap: Math.max(2.4, r * 0.22), w: Math.max(2, r * 0.18), lw: Math.max(1.3, r * 0.07), p: 0.95, over: 0.2, seed });
  const shine = line([[x - r * 0.45, y - r * 0.2], [x - r * 0.35, y - r * 0.45]], { w: Math.max(1.4, r * 0.08), col: CRAYON.white, p: 0.9, seed: 3 });
  const stalk = line([[x, y - r * 0.85], [x + r * 0.08, y - r * 1.25]], { w: Math.max(1.3, r * 0.07), col: CRAYON.brown, p: 1, seed: 4 });
  const L = shape(ellipse(x + r * 0.32, y - r * 1.12, r * 0.3, r * 0.13, 18, -0.5), { col: CRAYON.green, lineCol: CRAYON.green, angle: 0.4, gap: Math.max(2, r * 0.1), w: Math.max(1.6, r * 0.09), lw: Math.max(1.1, r * 0.05), p: 1, seed: `${seed}l` });
  return { fill: [...A.fill, ...L.fill], line: [...A.line, ...stalk, ...L.line, ...shine] };
}
