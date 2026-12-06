/**
 * oscilloscope: things and places as the beam draws them. A vector display has no fill and no
 * raster: everything is lines the beam traces and dots where it rests. These builders return
 * lists of strokes ([[x, y], …] in divisions, y up) for signals.strokes(); a stroke may carry
 * `.k` (its brightness: 1 near, less far or behind), a list may carry `.dots` ([[x, y, e], …],
 * lamps and windows: the beam parks there and they glow).
 *
 *   ring, arc, poly, rect, move           shapes and transforms
 *   stars, moon, ridge, cliff, sea        a night sky, hills, a rocky coast, water in crests
 *   lighthouse, ship, gull, person        figures (a person walks with `phase`)
 *   house, tree, skyline, bridge, car     town and road
 *   globe, atom, gear, wire, box          things that turn (3-D wireframes, hidden lines dim)
 *   arrow
 *
 * Draw far things dimmer (`dim(list, 0.5)`) and move layers by depth for parallax. Pure
 * functions of their arguments; seeded with strings.
 */
import { random } from './kit.js';

const TAU2 = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- shapes

/** An ellipse arc round (cx, cy) from a0 to a1 (radians), `rot` turns it. */
export function arc(cx, cy, rx, ry = rx, a0 = 0, a1 = TAU2, { rot = 0, n = null } = {}) {
  const m = n ?? Math.max(8, Math.round(Math.abs(a1 - a0) / TAU2 * Math.max(24, 64 * Math.max(rx, ry))));
  const c = Math.cos(rot), s = Math.sin(rot), out = [];
  for (let i = 0; i <= m; i++) {
    const a = lerp(a0, a1, i / m), x = rx * Math.cos(a), y = ry * Math.sin(a);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}
/** A closed circle or ellipse. */
export const ring = (cx, cy, rx, ry = rx, opts = {}) => arc(cx, cy, rx, ry, 0, TAU2, opts);
/** A polyline from flat numbers [x0, y0, x1, y1, …] shifted to (x, y) and scaled by s. */
export const poly = (flat, x = 0, y = 0, s = 1) => { const o = []; for (let i = 0; i + 1 < flat.length; i += 2) o.push([x + flat[i] * s, y + flat[i + 1] * s]); return o; };
/** A closed rectangle from its lower left corner. */
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
/** Moves and scales a list of strokes (keeps `.k`, `.dots` and `.lamp`). */
export function move(list, dx = 0, dy = 0, s = 1) {
  const out = list.map(st => Object.assign(st.map(([x, y]) => [x * s + dx, y * s + dy]), st.k != null ? { k: st.k } : {}));
  if (list.dots) out.dots = list.dots.map(([x, y, e]) => [x * s + dx, y * s + dy, e]);
  if (list.lamp) out.lamp = [list.lamp[0] * s + dx, list.lamp[1] * s + dy];
  return out;
}
/** Sets the brightness of every stroke in a list (multiplies what is there). */
export function dim(list, k) {
  list.forEach(st => { st.k = (st.k ?? 1) * k; });
  if (list.dots) list.dots = list.dots.map(([x, y, e]) => [x, y, e * k]);
  return list;
}
const K = (st, k) => Object.assign(st, { k });
/** Joins lists of strokes (and their dots). */
export function join(...lists) {
  const out = [], dots = [];
  for (const l of lists) { if (!l) continue; out.push(...l); if (l.dots) dots.push(...l.dots); }
  if (dots.length) out.dots = dots;
  return out;
}

/** A line with an open arrow head at b. */
export function arrow(a, b, { head = 0.2, spread = 0.45 } = {}) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h = ang + Math.PI;
  return [[a, b], [[b[0] + head * Math.cos(h - spread), b[1] + head * Math.sin(h - spread)], b, [b[0] + head * Math.cos(h + spread), b[1] + head * Math.sin(h + spread)]]];
}

// ---------------------------------------------------------------- sky, land and water

/** Stars in a box [x0, y0, x1, y1]: [[x, y, e, twinkle phase]]; brighter ones are rarer. */
export function stars(seed, box, n = 40) {
  const [x0, y0, x1, y1] = box, out = [];
  for (let i = 0; i < n; i++) {
    const b = random(seed, i * 4 + 2);
    out.push([lerp(x0, x1, random(seed, i * 4)), lerp(y0, y1, random(seed, i * 4 + 1)), 0.012 + 0.05 * b * b * b, random(seed, i * 4 + 3)]);
  }
  return out;
}

/**
 * The moon: its lit limb, the terminator (`lit` 0 new … 0.5 half … 1 full), the dark limb
 * faint, a few craters on the lit part.
 */
export function moon(cx, cy, r, { lit = 0.72, tilt = -0.45 } = {}) {
  const out = [arc(cx, cy, r, r, -Math.PI / 2, Math.PI / 2, { rot: tilt })];
  if (lit < 0.98) out.push(K(arc(cx, cy, r * (1 - 2 * lit), r, -Math.PI / 2, Math.PI / 2, { rot: tilt }), 0.85));
  out.push(K(arc(cx, cy, r, r, Math.PI / 2, Math.PI * 1.5, { rot: tilt }), lit < 0.98 ? 0.07 : 1));
  const c = Math.cos(tilt), sn = Math.sin(tilt), edge = 1 - 2 * lit;
  [[0.42, 0.38, 0.15], [0.3, -0.3, 0.11], [0.68, -0.05, 0.08], [0.05, 0.12, 0.07]].forEach(([u, v, s]) => {
    if (u - s * 1.6 < edge * Math.sqrt(Math.max(0, 1 - v * v)) + 0.08) return;
    out.push(K(ring(cx + (u * c - v * sn) * r, cy + (u * sn + v * c) * r, s * r * 0.75, s * r, { rot: tilt }), 0.28));
  });
  return out;
}

/** A ridge of hills from x0 to x1 over a base y, `h` high: one stroke, seeded. */
export function ridge(seed, x0, x1, y, h, { n = 64, rough = 0.55, peaks = 2.2 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    let v = 0, a = 1, f = peaks, norm = 0;
    for (let o = 0; o < 5; o++) {
      v += a * Math.sin(TAU2 * (u * f + random(seed, o)));
      norm += a; a *= rough; f *= 2.1;
    }
    const env = Math.sin(Math.PI * Math.min(1, Math.max(0, u * 1.2 - 0.1)));
    pts.push([lerp(x0, x1, u), y + h * env * (0.55 + 0.45 * v / norm)]);
  }
  return [pts];
}

/**
 * A rocky headland: rises from the water at x0, a plateau at `top` from p0 to p1, a steep face
 * down to the water at x1. Returns its outline and a few faint strata on the face.
 */
export function cliff(seed, x0, x1, y, top, { p0 = null, p1 = null } = {}) {
  const a = p0 ?? lerp(x0, x1, 0.35), b = p1 ?? lerp(x0, x1, 0.8);
  const pts = [], n = 54;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(x0, x1, u);
    let h;
    if (x < a) { const v = (x - x0) / (a - x0); h = top * Math.pow(Math.sin(v * Math.PI / 2), 1.6); }
    else if (x <= b) h = top;
    else { const v = (x - b) / (x1 - b); h = top * (1 - Math.pow(v, 0.55)); }
    const rough = (random(seed, i) - 0.5) * 0.12 * Math.min(1, h / Math.max(0.01, top) + 0.2);
    pts.push([x, y + Math.max(0, h + (x > a && x < b ? rough * 0.25 : rough))]);
  }
  const out = [pts];
  for (let j = 0; j < 3; j++) {
    const bx = x1 - 0.05 + 0.22 * j + 0.1 * random(seed, 70 + j), r = 0.06 + 0.05 * random(seed, 80 + j);
    out.push(K(arc(bx, y, r * 1.3, r, 0, Math.PI), 0.55));
  }
  return out;
}

/**
 * Water seen from the shore: short crests scattered in rows from the horizon at y0 down to y1,
 * nearer rows longer, taller, brighter and further apart. Every crest lives a few seconds,
 * swells and goes, and comes up again elsewhere, all from `time`. A glint (x, width) brightens
 * the crests under a light (the moon) into a broken column that widens towards the viewer.
 */
export function sea(seed, x0, x1, y0, y1, time, { rows = 12, glint = null, density = 1 } = {}) {
  const out = [];
  const depthOf = r => Math.pow((r + 0.5) / rows, 1.8);
  for (let r = 0; r < rows; r++) {
    const d = (r + 0.5) / rows, y = lerp(y0, y1, depthOf(r));
    const band = (y0 - y1) * (depthOf(r + 1) - depthOf(r)) * 0.45;
    const len = 0.1 + 0.7 * d, amp = 0.004 + 0.026 * d;
    const count = Math.max(2, Math.round((x1 - x0) / (len * 1.9) * density));
    for (let i = 0; i < count; i++) {
      const id = r * 977 + i * 5;
      const ph = time * (0.16 + 0.2 * random(seed, id)) + random(seed, id + 1);
      const cyc = Math.floor(ph), f = ph - cyc, life = Math.sin(Math.PI * f);
      const cx = lerp(x0, x1, random(seed, id + 2 + cyc * 7919)) + (f - 0.5) * 0.18 * (0.4 + d);
      const L = len * (0.5 + 0.5 * random(seed, id + 3 + cyc * 7919)) * (0.35 + 0.65 * life);
      if (L < 0.03) continue;
      const yy = y + (random(seed, id + 4 + cyc * 7919) - 0.5) * band;
      let k = (0.07 + 0.5 * d * d) * (0.3 + 0.7 * life);
      if (glint) {
        const w = glint[1] * (0.3 + 1.5 * d);
        k *= 1 + 5 * Math.exp(-((cx - glint[0]) ** 2) / (2 * w * w));
      }
      const pts = [];
      for (let q = 0; q <= 6; q++) { const u = q / 6 - 0.5; pts.push([cx + u * L, yy + amp * (1 - 4 * u * u) * life]); }
      out.push(K(pts, k));
    }
  }
  return out;
}

// ---------------------------------------------------------------- figures

/**
 * A lighthouse `h` high on (x, y): a tapering tower with two bands, a door, a gallery with a
 * railing, the lantern room and its cap. `.lamp` is where the light is; `.dots` its glow.
 */
export function lighthouse(x, y, h) {
  const bw = 0.15 * h, tw = 0.095 * h, gy = y + 0.7 * h;
  const side = s => [[x + s * bw, y], [x + s * tw, gy]];
  const at = (v, s) => [x + s * lerp(bw, tw, v), y + v * 0.7 * h];
  const band = v => [at(v, -1), at(v, 1)];
  const out = [side(-1), side(1), [[x - bw * 1.25, y], [x + bw * 1.25, y]], band(0.3), band(0.42), band(0.64), band(0.76)];
  // door and a window
  out.push([[x - 0.03 * h, y], ...arc(x, y + 0.075 * h, 0.03 * h, 0.03 * h, Math.PI, 0), [x + 0.03 * h, y]]);
  out.push(K(rect(x - 0.015 * h, y + 0.52 * h, 0.03 * h, 0.05 * h), 0.7));
  // gallery and railing
  const g0 = x - 0.15 * h, g1 = x + 0.15 * h, ry = gy + 0.05 * h;
  out.push([[g0, gy], [g1, gy]], [[g0, ry], [g1, ry]]);
  for (let i = 0; i <= 6; i++) out.push(K([[lerp(g0, g1, i / 6), gy], [lerp(g0, g1, i / 6), ry]], 0.55));
  // lantern room
  const l0 = x - 0.065 * h, l1 = x + 0.065 * h, ly0 = gy, ly1 = gy + 0.12 * h;
  out.push([[l0, ly0], [l0, ly1], [l1, ly1], [l1, ly0]], K([[l0, ly0], [x, ly1], [l1, ly0]], 0.45));
  // the cap and its vent
  out.push(arc(x, ly1, 0.085 * h, 0.07 * h, 0, Math.PI), [[x, ly1 + 0.07 * h], [x, ly1 + 0.11 * h]]);
  out.lamp = [x, (ly0 + ly1) / 2];
  out.dots = [[x, (ly0 + ly1) / 2, 0.12]];
  return out;
}

/** A small coastal freighter `s` long on the waterline at (x, y), bow to the right (dir -1: left). */
export function ship(x, y, s, { dir = 1 } = {}) {
  const P = flat => poly(flat.map((v, i) => (i % 2 ? v : v * dir)), x, y, s);
  const out = [
    P([-0.5, 0.06, -0.47, -0.04, 0.4, -0.04, 0.5, 0.1, -0.5, 0.06]),
    P([-0.44, 0.07, -0.44, 0.2, -0.24, 0.2, -0.24, 0.07]),
    K(P([-0.42, 0.16, -0.27, 0.16]), 0.6),
    P([-0.38, 0.2, -0.37, 0.3, -0.31, 0.3, -0.3, 0.2]),
    P([0.22, 0.08, 0.22, 0.32]),
    K(P([0.22, 0.28, 0.42, 0.09]), 0.5),
    K(P([0.22, 0.28, -0.2, 0.08]), 0.4),
    P([-0.1, 0.07, -0.1, 0.13, 0.1, 0.13, 0.1, 0.07]),
  ];
  out.dots = [[x + 0.22 * s * dir, y + 0.32 * s, 0.05], [x - 0.47 * s * dir, y + 0.1 * s, 0.035]];
  return out;
}

/** A gull gliding or beating its wings (`flap` 0 up … 1 down), span `s`. */
export function gull(x, y, s, flap = 0.5) {
  const lift = lerp(0.32, -0.12, flap) * s;
  return [[[x - 0.5 * s, y + lift], [x - 0.2 * s, y + 0.12 * s + lift * 0.4], [x, y], [x + 0.2 * s, y + 0.12 * s + lift * 0.4], [x + 0.5 * s, y + lift]]];
}

/**
 * A person `h` tall standing on (x, y), drawn the way a vector display draws people: a ring for
 * the head, a line for the body, arms and legs bending at the joints. `phase` (cycles) walks,
 * `facing` ±1, `pose`: 'stand', 'point' (an arm out), 'up' (both arms raised), 'sit'.
 */
export function person(x, y, h, { phase = null, facing = 1, pose = 'stand' } = {}) {
  const hr = 0.075 * h, neck = y + 0.8 * h, hip = y + 0.48 * h, sh = y + 0.76 * h;
  const limb = (ox, oy, len1, len2, a1, a2) => {
    const kx = ox + facing * Math.sin(a1) * len1, ky = oy - Math.cos(a1) * len1;
    return [[ox, oy], [kx, ky], [kx + facing * Math.sin(a2) * len2, ky - Math.cos(a2) * len2]];
  };
  const out = [ring(x + facing * 0.01 * h, neck + hr + 0.035 * h, hr * 0.92, hr), [[x, neck], [x, hip]]];
  if (pose === 'sit') {
    out.push([[x, hip], [x + facing * 0.24 * h, hip], [x + facing * 0.24 * h, y]]);
    out.push(limb(x, sh, 0.16 * h, 0.15 * h, 0.5, 1.3));
    return out;
  }
  if (phase != null) {
    const p = TAU2 * phase, sw = Math.sin(p);
    for (const s of [1, -1]) {
      const a = 0.42 * sw * s, knee = Math.max(0, -Math.cos(p + (s > 0 ? 0 : Math.PI))) * 0.55;
      out.push(limb(x, hip, 0.25 * h, 0.24 * h, a, a - knee));
      out.push(limb(x, sh, 0.15 * h, 0.15 * h, -0.36 * sw * s, -0.36 * sw * s + 0.35));
    }
    return out;
  }
  out.push(limb(x, hip, 0.25 * h, 0.24 * h, 0.12, 0.08), limb(x, hip, 0.25 * h, 0.24 * h, -0.12, -0.06));
  if (pose === 'point') out.push(limb(x, sh, 0.15 * h, 0.16 * h, 1.75, 1.6), limb(x, sh, 0.15 * h, 0.15 * h, -0.15, -0.05));
  else if (pose === 'up') out.push(limb(x, sh, 0.15 * h, 0.16 * h, 2.6, 2.9), limb(x, sh, 0.15 * h, 0.16 * h, -2.6, -2.9));
  else out.push(limb(x, sh, 0.15 * h, 0.15 * h, 0.18, 0.05), limb(x, sh, 0.15 * h, 0.15 * h, -0.18, -0.05));
  return out;
}

/** A house `w` wide, walls `h` high, on (x, y) its lower left: walls, roof, door, windows (lit). */
export function house(x, y, w, h, { roof = 0.55, lit = [0] } = {}) {
  const out = [[[x, y], [x, y + h], [x + w / 2, y + h + roof * w * 0.7], [x + w, y + h], [x + w, y]], [[x - 0.05 * w, y], [x + w * 1.05, y]]];
  const dw = 0.18 * w;
  out.push([[x + 0.2 * w, y], [x + 0.2 * w, y + 0.55 * h], [x + 0.2 * w + dw, y + 0.55 * h], [x + 0.2 * w + dw, y]]);
  const wx = x + 0.58 * w, wy = y + 0.45 * h, ws = 0.22 * w;
  out.push(K(rect(wx, wy, ws, ws * 0.9), 0.8), K([[wx + ws / 2, wy], [wx + ws / 2, wy + ws * 0.9]], 0.5));
  out.dots = lit.map(() => [wx + ws / 2, wy + ws * 0.45, 0.05]);
  return out;
}

/** A tree `h` tall on (x, y): 'round' (a leafy crown) or 'pine'. */
export function tree(seed, x, y, h, { kind = 'round' } = {}) {
  if (kind === 'pine') {
    const R = [];
    for (let i = 0; i < 4; i++) { const v = 0.14 + 0.19 * i, w = 0.3 * h * (1 - 0.18 * i); R.push([w, v], [w * 0.38, v + 0.075]); }
    const outline = [[x - 0.05 * h, y + 0.14 * h], ...R.map(([d, v]) => [x - d, y + v * h]), [x, y + h], ...R.slice().reverse().map(([d, v]) => [x + d, y + v * h]), [x + 0.05 * h, y + 0.14 * h]];
    return [[[x, y], [x, y + 0.14 * h]], outline];
  }
  const cr = 0.3 * h, cy = y + h - cr, crown = [];
  for (let i = 0; i <= 72; i++) {
    const a = TAU2 * i / 72, bump = 1 + 0.08 * Math.sin(a * 7 + random(seed, 1) * 6) + 0.05 * Math.sin(a * 11 + random(seed, 2) * 6);
    crown.push([x + Math.cos(a) * cr * 1.08 * bump, cy + Math.sin(a) * cr * bump]);
  }
  const foot = cy - cr * 0.96;
  return [[[x - 0.035 * h, y], [x - 0.025 * h, foot]], [[x + 0.035 * h, y], [x + 0.025 * h, foot]], crown];
}

/** A town's roofline from x0 to x1 on y, up to `hmax`: one stroke; `.dots` its lit windows. */
export function skyline(seed, x0, x1, y, hmax, { lit = 0.35 } = {}) {
  const pts = [[x0, y]], dots = [];
  let x = x0, i = 0;
  while (x < x1 - 1e-6) {
    const w = Math.min(x1 - x, 0.25 + 0.55 * random(seed, i * 3));
    const h = hmax * (0.25 + 0.75 * Math.pow(random(seed, i * 3 + 1), 1.4));
    const kind = random(seed, i * 3 + 2);
    pts.push([x, y + h]);
    if (kind > 0.85 && w > 0.4) pts.push([x + w * 0.45, y + h], [x + w * 0.5, y + h + 0.35 * hmax], [x + w * 0.55, y + h]);
    else if (kind < 0.15) pts.push([x + w / 2, y + h + 0.12 * hmax]);
    pts.push([x + w, y + h]);
    for (let r = 0.15; r < h - 0.1; r += 0.16) for (let c = x + 0.08; c < x + w - 0.06; c += 0.12) {
      if (random(seed, Math.round(c * 97 + r * 1013)) < lit) dots.push([c, y + r, 0.012]);
    }
    x += w; i++;
  }
  pts.push([x1, y]);
  const out = [pts];
  out.dots = dots;
  return out;
}

/** A suspension bridge from x0 to x1 on deck height y, towers `h` above it. */
export function bridge(x0, x1, y, h, { hangers = 22 } = {}) {
  const t0 = lerp(x0, x1, 0.22), t1 = lerp(x0, x1, 0.78), top = y + h;
  const out = [[[x0, y], [x1, y]], K([[x0, y - 0.08], [x1, y - 0.08]], 0.6), [[t0, y - 0.9], [t0, top]], [[t1, y - 0.9], [t1, top]]];
  const cable = (a, b, sag, from, to) => { const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40, xx = lerp(a, b, u); pts.push([xx, lerp(from, to, u) - sag * 4 * u * (1 - u)]); } return pts; };
  out.push(cable(x0, t0, h * 0.18, y + 0.05, top), cable(t0, t1, h * 0.85, top, top), cable(t1, x1, h * 0.18, top, y + 0.05));
  for (let i = 1; i < hangers; i++) {
    const xx = lerp(t0, t1, i / hangers), u = i / hangers;
    out.push(K([[xx, y], [xx, top - h * 0.85 * 4 * u * (1 - u)]], 0.4));
  }
  return out;
}

/** A small car `s` long on (x, y) the road under its middle; wheels turn with `turn` (radians). */
export function car(x, y, s, { turn = 0, dir = 1 } = {}) {
  const P = flat => poly(flat.map((v, i) => (i % 2 ? v : v * dir)), x, y, s);
  const r = 0.1 * s, w1 = x - 0.3 * s * dir, w2 = x + 0.3 * s * dir, wy = y + r;
  const out = [
    P([-0.5, 0.08, -0.5, 0.22, -0.3, 0.26, -0.18, 0.42, 0.18, 0.42, 0.32, 0.26, 0.5, 0.22, 0.5, 0.08, 0.42, 0.08]),
    P([-0.18, 0.08, 0.18, 0.08]), P([-0.42, 0.08, -0.5, 0.08]),
    K(P([-0.15, 0.27, -0.08, 0.38, 0.0, 0.38, 0.0, 0.27, -0.15, 0.27]), 0.6),
    K(P([0.04, 0.27, 0.04, 0.38, 0.15, 0.38, 0.24, 0.27, 0.04, 0.27]), 0.6),
    ring(w1, wy, r), ring(w2, wy, r),
  ];
  for (const wx of [w1, w2]) for (let i = 0; i < 3; i++) {
    const a = turn + i * TAU2 / 3;
    out.push(K([[wx, wy], [wx + Math.cos(a) * r * 0.8, wy + Math.sin(a) * r * 0.8]], 0.5));
  }
  out.dots = [[x + 0.5 * s * dir, y + 0.18 * s, 0.05]];
  return out;
}

// ---------------------------------------------------------------- things that turn

/** Rotates a point [x, y, z] by yaw (about y) then pitch (about x). */
const rot3 = ([x, y, z], yaw, pitch) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
};
/** Splits a 3-D polyline into strokes in front (z ≥ 0, bright) and behind (dim `back`). */
function split3(pts3, cx, cy, s, back) {
  const out = [];
  let run = [], front = null;
  for (const p of pts3) {
    const f = p[2] >= 0;
    if (front !== null && f !== front) { run.push([cx + p[0] * s, cy + p[1] * s]); out.push(K(run, front ? 1 : back)); run = []; }
    front = f;
    run.push([cx + p[0] * s, cy + p[1] * s]);
  }
  if (run.length > 1) out.push(K(run, front ? 1 : back));
  return out;
}

/**
 * A wireframe globe of radius r: parallels and meridians, turning with `lon` (radians),
 * tilted by `tilt`; lines behind the globe dim (`back`). The outline stays bright.
 */
export function globe(cx, cy, r, { lon = 0, tilt = 0.4, lats = [-60, -30, 0, 30, 60], meridians = 12, back = 0.18 } = {}) {
  const out = [ring(cx, cy, r)];
  for (const la of lats) {
    const phi = la * Math.PI / 180, pts = [];
    for (let i = 0; i <= 96; i++) { const a = TAU2 * i / 96; pts.push(rot3([Math.cos(phi) * Math.cos(a), Math.sin(phi), Math.cos(phi) * Math.sin(a)], lon, tilt)); }
    out.push(...split3(pts, cx, cy, r, la === 0 ? back * 1.4 : back));
  }
  for (let m = 0; m < meridians; m++) {
    const a = Math.PI * m / meridians * 2, pts = [];
    for (let i = 0; i <= 64; i++) { const phi = -Math.PI / 2 + Math.PI * i / 64; pts.push(rot3([Math.cos(phi) * Math.cos(a), Math.sin(phi), Math.cos(phi) * Math.sin(a)], lon, tilt)); }
    out.push(...split3(pts, cx, cy, r, back));
  }
  return out.map(st => (st.k != null && st.k < 1 ? st : Object.assign(st, { k: st.k ?? 1 })));
}

/** An atom: a nucleus and `n` electron orbits (tilted ellipses), electrons at `time`. */
export function atom(cx, cy, r, time = 0, { n = 3 } = {}) {
  const out = [], dots = [[cx, cy, 0.16]];
  for (let i = 0; i < n; i++) {
    const rot = Math.PI * i / n;
    out.push(ring(cx, cy, r, r * 0.32, { rot }));
    const a = TAU2 * (time * (0.45 + 0.12 * i) + i / n), x = r * Math.cos(a), y = r * 0.32 * Math.sin(a);
    dots.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot), 0.08]);
  }
  out.dots = dots;
  return out;
}

/** A gear of `teeth` teeth, outer radius r, turned by `rot`; a hub and spokes. */
export function gear(cx, cy, r, teeth = 12, rot = 0) {
  const pts = [], d = 0.16 * r;
  for (let i = 0; i <= teeth * 4; i++) {
    const a = rot + TAU2 * i / (teeth * 4), q = i % 4, rr = q === 1 || q === 2 ? r : r - d;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  const out = [pts, ring(cx, cy, r * 0.22), K(ring(cx, cy, r * 0.62), 0.6)];
  for (let i = 0; i < 5; i++) { const a = rot + TAU2 * i / 5; out.push(K([[cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22], [cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62]], 0.6)); }
  return out;
}

/** A box model w × h × d for wire(). */
export const box = (w = 1, h = 1, d = 1) => ({
  v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => [x * w / 2, y * h / 2, z * d / 2]),
  e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]],
});

/**
 * A 3-D wireframe {v: [[x, y, z]], e: [[i, j]]} at (cx, cy), scale s, turned by yaw and pitch,
 * seen in perspective from `dist`; edges further back are dimmer.
 */
export function wire(model, { cx = 0, cy = 0, s = 1, yaw = 0, pitch = 0.35, dist = 6 } = {}) {
  const P = model.v.map(p => rot3(p, yaw, pitch));
  const proj = ([x, y, z]) => { const f = dist / (dist - z); return [cx + x * s * f, cy + y * s * f]; };
  return model.e.map(([i, j]) => {
    const zf = (P[i][2] + P[j][2]) / 2;
    return K([proj(P[i]), proj(P[j])], Math.max(0.25, Math.min(1, 0.65 + zf * 0.45)));
  });
}
