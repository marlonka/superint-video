/**
 * kino-montage photographs: machines, steel, smoke and the people who work them, as a camera of
 * the 1920s took them (hard light, a low viewpoint, steep angles) and as a gravure press printed
 * them in the sheet's black ink. Everything is drawn in tones of that ink (`tone(v)`, 0 ink, 1
 * paper), modelled with soft light and shade, and given the photograph's own grain.
 *
 * Two kinds:
 * - footage, painted every frame into a window: `gears` (a spur wheel and its pinion turning),
 *   `wheels` (the driving wheels of a locomotive and their coupling rod), `lattice` (a steel
 *   tower or crane jib from below against moving cloud), `stacks` (chimneys and their smoke
 *   from below), `works` (the whole works across the yard: blast furnace, stoves, chimneys,
 *   sheds, a gantry crane). Each is `fn(g, w, h, time, opts)` drawing into a box of w×h px at
 *   the origin; `shot` and `porthole` show one through a window cut in the sheet. `girder`
 *   paints a riveted girder into a box, for bars.
 * - cut-outs, painted once and pasted (`figure(pose, h, opts)`): workers photographed from below,
 *   cut out with scissors, a rim of paper round them, all waist up with a sledgehammer: 'hero'
 *   (the hammer on the shoulder, looking up), 'swing' (the hammer drawn back over the head) and
 *   'strike' (bent forward, the hammer driven down in front).
 *
 * Pure functions of time and seed; cut-outs are cached by pose, size and seed.
 */
import { TAU, clamp, lerp, rng, wobble, canvas, cached, tone, grainTile, cutout, windowQuad, bounds } from './sheet.js';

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
const area = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/** The points made clockwise, so overlapping parts unite under the nonzero rule. */
export const cw = pts => (area(pts) < 0 ? pts.slice().reverse() : pts);
const rotPts = (pts, a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y, k]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, k]); };
/** A smooth centre line through points [x, y, w] (Catmull-Rom), `n` samples per span. */
function spline(line, n = 6) {
  if (line.length < 3) {
    const out = []; const [a, b] = line;
    for (let i = 0; i <= n; i++) { const t = i / n; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); }
    return out;
  }
  const out = [], at = i => line[Math.max(0, Math.min(line.length - 1, i))];
  for (let i = 0; i < line.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), lerp(p1[2], p2[2], t)]);
    }
  }
  out.push(line[line.length - 1].slice());
  return out;
}
/** A limb: a band along a smooth centre line [x, y, width], round at both ends. Sharp points (no smoothing needed). */
function limb(line) {
  const C = spline(line), L = [], R = [];
  for (let i = 0; i < C.length; i++) {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = C[i][2] / 2;
    L.push([C[i][0] - dy * w, C[i][1] + dx * w, 1]); R.push([C[i][0] + dy * w, C[i][1] - dx * w, 1]);
  }
  const cap = (p, q, w, n = 8) => { const out = [], a0 = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 1; k < n; k++) { const a = a0 - Math.PI / 2 - (k / n) * Math.PI; out.push([p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w, 1]); } return out; };
  const e = C.length - 1;
  const pts = cw([...L, ...cap(C[e], C[e - 1], C[e][2] / 2), ...R.reverse(), ...cap(C[0], C[1], C[0][2] / 2)]);
  pts.sharp = true;
  return pts;
}
const pathOf = (pts, smooth = true) => { const P = new Path2D(); if (smooth && !pts.sharp) smoothPath(P, pts); else { pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); } return P; };

// ---------------------------------------------------------------- painting light

/** Paints inside `path` with soft light: `fn(g)` draws blurred shapes, clipped to the path. */
function inside(g, path, fn, blur = 0) {
  g.save(); g.clip(path); if (blur > 0) g.filter = `blur(${blur.toFixed(1)}px)`; fn(g); g.restore();
}
/** A cylinder's shading across a straight member from p to q of width w, lit from `light` (unit vector). */
function cylinder(g, p, q, w, base, light, { lit = 0.3, dark = 0.14, rim = 0 } = {}) {
  const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1;
  let nx = -dy / d, ny = dx / d;
  if (nx * light[0] + ny * light[1] < 0) { nx = -nx; ny = -ny; }
  const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, h = w / 2;
  const gr = g.createLinearGradient(mx + nx * h, my + ny * h, mx - nx * h, my - ny * h);
  gr.addColorStop(0, tone(base + lit * 0.55 + rim));
  gr.addColorStop(0.16, tone(base + lit));
  gr.addColorStop(0.5, tone(base));
  gr.addColorStop(0.85, tone(base - dark));
  gr.addColorStop(1, tone(base - dark * 0.6));
  return gr;
}
/** Grime and the photograph's own grain, laid into a painted area. */
function grain(g, w, h, seed, amount = 0.5) {
  const tile = grainTile(`pg:${seed}`, 256, 40);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = amount;
  const R = rng(`go:${seed}`), ox = -R() * 256, oy = -R() * 256;
  g.fillStyle = g.createPattern(tile, 'repeat');
  g.translate(ox, oy); g.fillRect(-ox, -oy, w, h);
  g.restore();
}

// ---------------------------------------------------------------- footage: gears

/** One spur wheel's outline and parts, rotated by `ang`. r is the pitch radius. */
function gearShape(cx, cy, r, n, ang, { spokes = 6, web = 'spokes' } = {}) {
  const add = Math.max(r * 0.055, (TAU * r / n) * 0.32), ro = r + add, rr = r - add * 1.15, p = TAU / n;
  const outer = new Path2D();
  for (let i = 0; i < n; i++) {
    const a = ang + i * p;
    const pts = [[rr, a - p * 0.5], [rr, a - p * 0.31], [r, a - p * 0.25], [ro, a - p * 0.17], [ro, a + p * 0.17], [r, a + p * 0.25], [rr, a + p * 0.31]];
    pts.forEach(([rad, an], k) => { const x = cx + Math.cos(an) * rad, y = cy + Math.sin(an) * rad; (i === 0 && k === 0) ? outer.moveTo(x, y) : outer.lineTo(x, y); });
  }
  outer.closePath();
  const ri = rr - r * 0.1, rh = r * 0.27;
  const holes = new Path2D();
  if (web === 'spokes') {
    const sw = 0.2; // spoke half-width as an angle at the hub
    for (let i = 0; i < spokes; i++) {
      const a0 = ang + (i / spokes) * TAU, a1 = ang + ((i + 1) / spokes) * TAU;
      const hubA = sw * 1.05, rimA = sw * (rh / ri) * 1.6;
      holes.moveTo(cx + Math.cos(a0 + hubA) * rh * 1.12, cy + Math.sin(a0 + hubA) * rh * 1.12);
      holes.arc(cx, cy, rh * 1.12, a0 + hubA, a1 - hubA);
      holes.lineTo(cx + Math.cos(a1 - rimA) * ri, cy + Math.sin(a1 - rimA) * ri);
      holes.arc(cx, cy, ri, a1 - rimA, a0 + rimA, true);
      holes.closePath();
    }
  } else if (web === 'holes') {
    for (let i = 0; i < spokes; i++) { const a = ang + (i + 0.5) / spokes * TAU, rm = (ri + rh) / 2, rad = (ri - rh) * 0.34; holes.moveTo(cx + Math.cos(a) * rm + rad, cy + Math.sin(a) * rm); holes.arc(cx + Math.cos(a) * rm, cy + Math.sin(a) * rm, rad, 0, TAU); }
  }
  return { outer, holes, ro, rr, ri, rh, r, cx, cy, ang, n };
}

/**
 * A spur wheel as a cast and machined relief, built once for its size and lit every frame: the
 * light stays where the window is while the wheel turns. Returns { rel, R (half size px) }.
 */
function gearRelief(r, n, { spokes = 6, web = 'spokes', seed = 'gear' } = {}) {
  return cached(`gearRel:${Math.round(r)}:${n}:${spokes}:${web}:${seed}`, () => {
    const add = Math.max(r * 0.055, (TAU * r / n) * 0.32), pad = Math.ceil(add * 2 + 4), Rr = Math.ceil(r + add + pad), c = Rr;
    const G = gearShape(c, c, r, n, 0, { spokes, web });
    const body = new Path2D(); body.addPath(G.outer); body.addPath(G.holes);
    const webP = new Path2D(); webP.arc(c, c, G.ri, 0, TAU); webP.addPath(G.holes);
    const hub = new Path2D(); hub.arc(c, c, G.rh, 0, TAU); hub.moveTo(c + G.rh * 0.4, c); hub.arc(c, c, G.rh * 0.4, 0, TAU, true);
    const shaft = new Path2D(); shaft.arc(c, c, G.rh * 0.4, 0, TAU);
    const key = new Path2D(); key.rect(c + G.rh * 0.28, c - G.rh * 0.08, G.rh * 0.16, G.rh * 0.16);
    const parts = [
      { path: body, rule: 'evenodd', abs: true, z: 0, t: r * 0.05, r: r * 0.022, a: 0.5, spec: 0.45, shine: 18, tex: 0.25, crumple: r * 0.004, crumpleSize: r * 0.05 },
      { path: webP, rule: 'evenodd', z: -r * 0.035, t: r * 0.015, r: r * 0.03, a: 0.42, tex: 0.35, crumple: r * 0.006, crumpleSize: r * 0.06 },
      { path: hub, rule: 'evenodd', abs: true, z: r * 0.02, t: r * 0.06, r: r * 0.05, a: 0.52, spec: 0.5, shine: 22, tex: 0.2 },
      { path: shaft, abs: true, z: r * 0.03, t: r * 0.02, r: r * 0.02, a: 0.34, spec: 0.3, tex: 0.2 },
      { path: key, abs: true, z: r * 0.0, t: r * 0.004, r: r * 0.004, a: 0.1 },
    ];
    for (let i = 0; i < (web === 'spokes' ? 6 : 0); i++) {
      const a = (i / 6) * TAU + 0.26, bx = c + Math.cos(a) * G.rh * 0.72, by = c + Math.sin(a) * G.rh * 0.72, b = new Path2D();
      b.arc(bx, by, G.rh * 0.1, 0, TAU);
      parts.push({ path: b, z: r * 0.004, t: r * 0.012, r: r * 0.012, a: 0.6, spec: 0.7, shine: 26 });
    }
    return { rel: new Relief(Rr * 2, Rr * 2, parts, { seed }), R: Rr };
  });
}

/**
 * A spur wheel and its pinion in a dark machine house, turning. `speed` turns per second of the
 * big wheel. The light comes from the upper left through a high window.
 */
export function gears(g, w, h, time, { seed = 'gears', speed = 0.07, cx = 0.42, cy = 0.56, size = 0.6, teeth = 46 } = {}) {
  const s = Math.max(w, h) * 0.5 + Math.min(w, h) * 0.5;
  g.save();
  // the machine house in shadow: a high window, a column, a pipe, all out of focus
  const bg = g.createLinearGradient(0, 0, w * 0.3, h);
  bg.addColorStop(0, tone(0.34)); bg.addColorStop(0.6, tone(0.16)); bg.addColorStop(1, tone(0.08));
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.filter = `blur(${(s * 0.014).toFixed(1)}px)`;
  g.fillStyle = tone(0.85, 0.85); g.fillRect(w * 0.04, -h * 0.05, w * 0.22, h * 0.3);
  g.fillStyle = tone(0.25, 0.9); g.fillRect(w * 0.12, -h * 0.05, w * 0.012, h * 0.3); g.fillRect(w * 0.04, h * 0.1, w * 0.22, h * 0.01);
  g.fillStyle = tone(0.06, 0.9); g.fillRect(w * 0.86, 0, w * 0.08, h);
  const pipe = g.createLinearGradient(0, h * 0.06, 0, h * 0.13);
  pipe.addColorStop(0, tone(0.2)); pipe.addColorStop(0.4, tone(0.55)); pipe.addColorStop(1, tone(0.12));
  g.fillStyle = pipe; g.fillRect(w * 0.3, h * 0.06, w * 0.7, h * 0.07);
  g.filter = 'none';
  const light = [-0.55, -0.62, 0.56];
  const r1 = s * size * 0.5, c1 = [w * cx, h * cy], a1 = time * speed * TAU;
  const n2 = Math.round(teeth * 0.36), r2 = r1 * n2 / teeth;
  const dir = -0.55, c2 = [c1[0] + Math.cos(dir) * (r1 + r2), c1[1] + Math.sin(dir) * (r1 + r2)];
  const a2 = -a1 * teeth / n2 + Math.PI + dir * (1 + teeth / n2) + Math.PI / n2;
  const g1 = gearRelief(r1, teeth, { spokes: 6, seed: `${seed}:1` }), g2 = gearRelief(r2, n2, { web: 'holes', spokes: 5, seed: `${seed}:2` });
  const put = (G, c, ang, o) => {
    const img = G.rel.shade({ light, amb: 0.12, dif: 1.1, hard: 0.5, rim: 0.3, back: [0.6, 0.8], contrast: 0.45, turn: ang, ...o });
    g.save(); g.translate(c[0], c[1]); g.rotate(ang);
    // its shadow on the wall behind, then the wheel
    g.save(); g.filter = `blur(${(r1 * 0.05).toFixed(1)}px)`; g.globalAlpha = 0.55; g.globalCompositeOperation = 'multiply';
    g.rotate(-ang); g.translate(r1 * 0.07, r1 * 0.09); g.rotate(ang); g.drawImage(img, -G.R, -G.R); g.restore();
    g.drawImage(img, -G.R, -G.R);
    g.restore();
  };
  put(g2, c2, a2, {});
  put(g1, c1, a1, {});
  // the window's light falls off across the machine
  const fall = g.createRadialGradient(w * 0.15, -h * 0.1, s * 0.1, w * 0.3, h * 0.2, s * 1.1);
  fall.addColorStop(0, 'rgba(255,250,240,0.08)'); fall.addColorStop(0.5, 'rgba(0,0,0,0)'); fall.addColorStop(1, 'rgba(10,8,5,0.45)');
  g.fillStyle = fall; g.fillRect(0, 0, w, h);
  g.restore();
}

// ---------------------------------------------------------------- footage: driving wheels

/** A locomotive's spoked driving wheel as a relief: tyre, rim, spokes, boss, counterweight, crank boss. */
function wheelRelief(r, { spokes = 14, seed = 'wheel' } = {}) {
  return cached(`wheelRel:${Math.round(r)}:${spokes}:${seed}`, () => {
    const pad = Math.ceil(r * 0.06 + 4), Rr = Math.ceil(r + pad), c = Rr;
    const ring = (r0, r1) => { const p = new Path2D(); p.arc(c, c, r0, 0, TAU); p.moveTo(c + r1, c); p.arc(c, c, r1, 0, TAU, true); return p; };
    const parts = [
      { path: ring(r, r * 0.86), abs: true, z: 0, t: r * 0.05, r: r * 0.03, a: 0.55, spec: 0.5, shine: 16, tex: 0.25 },
      { path: ring(r * 0.865, r * 0.79), abs: true, z: r * 0.02, t: r * 0.03, r: r * 0.02, a: 0.38, tex: 0.3, crumple: r * 0.004, crumpleSize: r * 0.05 },
    ];
    // the counterweight: a crescent between the spokes opposite the crank
    const cwp = new Path2D(); cwp.arc(c, c, r * 0.8, Math.PI * 0.68, Math.PI * 1.32); cwp.arc(c, c, r * 0.42, Math.PI * 1.32, Math.PI * 0.68, true); cwp.closePath();
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU, p = cw([[c + Math.cos(a) * r * 0.2, c + Math.sin(a) * r * 0.2, r * 0.07], [c + Math.cos(a) * r * 0.82, c + Math.sin(a) * r * 0.82, r * 0.045]]);
      parts.push({ path: pathOf(limb(p)), abs: true, z: r * 0.02, t: r * 0.035, r: r * 0.022, a: 0.44, spec: 0.3, tex: 0.25 });
    }
    parts.push({ path: cwp, abs: true, z: r * 0.025, t: r * 0.04, r: r * 0.03, a: 0.36, tex: 0.3, crumple: r * 0.005, crumpleSize: r * 0.04 });
    const hub = new Path2D(); hub.arc(c, c, r * 0.24, 0, TAU);
    parts.push({ path: hub, abs: true, z: r * 0.03, t: r * 0.06, r: r * 0.06, a: 0.46, spec: 0.4, tex: 0.2 });
    const axle = new Path2D(); axle.arc(c, c, r * 0.1, 0, TAU);
    parts.push({ path: axle, z: r * 0.005, t: r * 0.025, r: r * 0.02, a: 0.62, spec: 0.7, shine: 24 });
    const boss = new Path2D(); boss.arc(c + r * 0.52, c, r * 0.13, 0, TAU);
    parts.push({ path: boss, abs: true, z: r * 0.04, t: r * 0.05, r: r * 0.04, a: 0.5, spec: 0.5, tex: 0.15 });
    return { rel: new Relief(Rr * 2, Rr * 2, parts, { seed }), R: Rr };
  });
}
/** The coupling rod between two crank pins `len` apart, as a relief (built once). */
function rodRelief(len, th, seed = 'rod') {
  return cached(`rodRel:${Math.round(len)}:${Math.round(th)}:${seed}`, () => {
    const pad = Math.ceil(th * 1.2), W = Math.ceil(len + pad * 2), H = Math.ceil(th * 2.4), y = H / 2;
    const bar = pathOf(limb([[pad, y, th * 0.7], [pad + len, y, th * 0.7]]));
    const e0 = new Path2D(); e0.arc(pad, y, th * 0.95, 0, TAU); const e1 = new Path2D(); e1.arc(pad + len, y, th * 0.95, 0, TAU);
    const pin0 = new Path2D(); pin0.arc(pad, y, th * 0.38, 0, TAU); const pin1 = new Path2D(); pin1.arc(pad + len, y, th * 0.38, 0, TAU);
    const parts = [
      { path: bar, abs: true, z: 0, t: th * 0.35, r: th * 0.3, a: 0.5, spec: 0.7, shine: 20, tex: 0.15 },
      { path: e0, abs: true, z: th * 0.05, t: th * 0.35, r: th * 0.3, a: 0.48, spec: 0.6, tex: 0.15 },
      { path: e1, abs: true, z: th * 0.05, t: th * 0.35, r: th * 0.3, a: 0.48, spec: 0.6, tex: 0.15 },
      { path: pin0, z: th * 0.02, t: th * 0.12, r: th * 0.1, a: 0.6, spec: 0.8 },
      { path: pin1, z: th * 0.02, t: th * 0.12, r: th * 0.1, a: 0.6, spec: 0.8 },
    ];
    const rel = new Relief(W, H, parts, { seed });
    return { img: rel.shade({ light: [-0.3, -0.8, 0.5], amb: 0.15, dif: 1.1, rim: 0.3, contrast: 0.45 }), pad, H };
  });
}

/**
 * The driving wheels of a locomotive, side on, turning: two wheels and their coupling rod under
 * the dark running board, the rail bright below, steam drifting low. `speed` turns per second.
 */
export function wheels(g, w, h, time, { seed = 'wheels', speed = 0.5, size = 0.62 } = {}) {
  const s = Math.min(w, h), R = rng(seed);
  g.save();
  // behind the wheels: the frame plates in shadow; above, the running board; below, rail and ballast
  g.fillStyle = tone(0.12); g.fillRect(0, 0, w, h);
  const r = s * size * 0.5, cy = h * 0.6, xs = [w * 0.5 - r * 1.15, w * 0.5 + r * 1.15];
  const plate = g.createLinearGradient(0, h * 0.15, 0, h * 0.7);
  plate.addColorStop(0, tone(0.2)); plate.addColorStop(1, tone(0.08));
  g.fillStyle = plate; g.fillRect(0, h * 0.14, w, h * 0.6);
  g.fillStyle = tone(0.04); for (const x of xs) { g.beginPath(); g.arc(x, cy, r * 0.5, 0, TAU); g.fill(); }
  const board = g.createLinearGradient(0, 0, 0, h * 0.16);
  board.addColorStop(0, tone(0.08)); board.addColorStop(0.75, tone(0.22)); board.addColorStop(0.82, tone(0.7)); board.addColorStop(0.9, tone(0.18)); board.addColorStop(1, tone(0.1));
  g.fillStyle = board; g.fillRect(0, 0, w, h * 0.16);
  for (let i = 0; i < 18; i++) { const x = (i + 0.5) / 18 * w; const rg = g.createRadialGradient(x - 1, h * 0.105, 0, x, h * 0.108, s * 0.008); rg.addColorStop(0, tone(0.75)); rg.addColorStop(1, tone(0.1, 0)); g.fillStyle = rg; g.fillRect(x - s * 0.01, h * 0.095, s * 0.02, s * 0.025); }
  // ballast and sleepers, sunlit
  const gy = cy + r * 0.98;
  const bal = g.createLinearGradient(0, gy, 0, h);
  bal.addColorStop(0, tone(0.5)); bal.addColorStop(1, tone(0.3));
  g.fillStyle = bal; g.fillRect(0, gy, w, h - gy);
  for (let i = 0; i < 260; i++) { const x = R() * w, y = gy + R() * (h - gy), k = R(); g.fillStyle = tone(k < 0.5 ? 0.2 : 0.72, 0.5); g.beginPath(); g.ellipse(x, y, s * (0.003 + R() * 0.006), s * (0.002 + R() * 0.004), R() * 3, 0, TAU); g.fill(); }
  const rail = g.createLinearGradient(0, gy - s * 0.004, 0, gy + s * 0.03);
  rail.addColorStop(0, tone(0.95)); rail.addColorStop(0.25, tone(0.7)); rail.addColorStop(0.3, tone(0.15)); rail.addColorStop(1, tone(0.08));
  g.fillStyle = rail; g.fillRect(0, gy - s * 0.004, w, s * 0.034);
  const ang = time * speed * TAU;
  const W1 = wheelRelief(r, { seed: `${seed}:w` });
  for (const x of xs) {
    const img = W1.rel.shade({ light: [-0.35, -0.8, 0.5], amb: 0.12, dif: 1.15, hard: 0.55, rim: 0.35, back: [0.4, -0.9], contrast: 0.45, turn: ang });
    g.save(); g.translate(x, cy); g.rotate(ang); g.drawImage(img, -W1.R, -W1.R); g.restore();
  }
  // the coupling rod: it does not turn, it circles with the crank pins
  const rod = rodRelief(xs[1] - xs[0], r * 0.1, `${seed}:rod`);
  const px = xs[0] + Math.cos(ang) * r * 0.52, py = cy + Math.sin(ang) * r * 0.52;
  g.save(); g.shadowColor = tone(0, 0.6); g.shadowBlur = r * 0.06; g.shadowOffsetY = r * 0.04;
  g.drawImage(rod.img, px - rod.pad, py - rod.H / 2); g.restore();
  // steam from the cylinder cocks, drifting back along the rail
  g.save(); g.globalCompositeOperation = 'screen';
  for (let i = 0; i < 9; i++) {
    const born = Math.floor(time / 0.33) - i, age = time - born * 0.33, Rp = rng(`${seed}:st:${born}`);
    const x = w * 0.08 + age * w * 0.22 + Rp() * w * 0.05, y = gy - r * 0.15 - age * r * 0.35 + Rp() * r * 0.1, rad = r * (0.12 + age * 0.35);
    const a = clamp(0.5 - age * 0.16) * (0.6 + Rp() * 0.4);
    if (a <= 0) continue;
    const st = g.createRadialGradient(x, y, 0, x, y, rad); st.addColorStop(0, tone(0.75, a)); st.addColorStop(1, tone(0.75, 0));
    g.fillStyle = st; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.restore();
  g.restore();
}

// ---------------------------------------------------------------- footage: steel against the sky

/** A sky of the 1920s plate: bright, a little graded, with cloud drifting. */
export function sky(g, w, h, time, { seed = 'sky', drift = 0.012, top = 0.74, bottom = 0.93, clouds = 7 } = {}) {
  const s = Math.max(w, h), R = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, tone(top)); gr.addColorStop(1, tone(bottom));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.save(); g.filter = `blur(${(s * 0.018).toFixed(1)}px)`;
  for (let i = 0; i < clouds; i++) {
    const x = ((R() * 1.4 - 0.2 + time * drift * (0.6 + R() * 0.8)) % 1.4) * w, y = (0.1 + R() * 0.7) * h, rx = s * (0.08 + R() * 0.12), ry = rx * (0.28 + R() * 0.2);
    g.fillStyle = tone(0.98, 0.55); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
    g.fillStyle = tone(0.62, 0.35); g.beginPath(); g.ellipse(x + rx * 0.1, y + ry * 0.55, rx * 0.8, ry * 0.45, 0, 0, TAU); g.fill();
  }
  g.restore();
}

/**
 * A steel lattice tower from below: its legs converge into the sky, girts and diagonals between
 * them, gusset plates at the joints, a little sunlight along one flank. The camera turns slowly.
 */
export function lattice(g, w, h, time, { seed = 'lattice', turn = 0.05, lean = 0.12 } = {}) {
  const s = Math.max(w, h), u = Math.min(w, h) / 100;
  g.save();
  sky(g, w, h, time, { seed: `${seed}:sky`, top: 0.7, bottom: 0.92 });
  const ang = Math.sin(time * 0.35) * turn - lean;
  g.translate(w / 2, h); g.rotate(ang); g.translate(-w / 2, -h);
  const vp = [w * 0.56, -h * 0.32];
  const legs = [[w * -0.12, h * 1.1], [w * 0.36, h * 1.16], [w * 0.8, h * 1.08], [w * 1.18, h * 1.12]];
  const at = (p, k) => [lerp(p[0], vp[0], k), lerp(p[1], vp[1], k)];
  const member = (a, b, wa, wb, v = 0.1) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    g.beginPath();
    g.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2); g.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
    g.lineTo(b[0] - nx * wb / 2, b[1] - ny * wb / 2); g.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2); g.closePath();
    g.fillStyle = tone(v); g.fill();
    // sunlight along the flank that faces it
    g.strokeStyle = tone(0.62, 0.75); g.lineWidth = Math.max(1, wa * 0.18);
    g.beginPath(); g.moveTo(a[0] + nx * wa * 0.38, a[1] + ny * wa * 0.38); g.lineTo(b[0] + nx * wb * 0.38, b[1] + ny * wb * 0.38); g.stroke();
  };
  // levels of girts, closer together as they climb
  const ks = []; for (let k = 0, i = 0; k < 0.9 && i < 40; i++) { ks.push(k); k += 0.15 * Math.pow(0.86, i); }
  const width = k => lerp(4.4 * u, 0.5 * u, Math.pow(k, 0.8));
  // the far legs first, paler with the air between
  [[1, 2]].forEach(([i, j]) => {
    for (let n = 0; n < ks.length - 1; n++) {
      const a0 = at(legs[i], ks[n]), a1 = at(legs[i], ks[n + 1]), b0 = at(legs[j], ks[n]), b1 = at(legs[j], ks[n + 1]);
      member(a0, b1, width(ks[n]) * 0.4, width(ks[n + 1]) * 0.4, 0.34); member(b0, a1, width(ks[n]) * 0.4, width(ks[n + 1]) * 0.4, 0.34);
      member(a1, b1, width(ks[n + 1]) * 0.5, width(ks[n + 1]) * 0.5, 0.3);
    }
    member(legs[i], vp, width(0) * 0.6, 1, 0.3); member(legs[j], vp, width(0) * 0.6, 1, 0.3);
  });
  [[0, 1], [2, 3], [0, 3]].forEach(([i, j], f) => {
    if (f === 2) return;
    for (let n = 0; n < ks.length - 1; n++) {
      const a0 = at(legs[i], ks[n]), a1 = at(legs[i], ks[n + 1]), b0 = at(legs[j], ks[n]), b1 = at(legs[j], ks[n + 1]);
      member(a0, b1, width(ks[n]) * 0.55, width(ks[n + 1]) * 0.55, 0.12); member(b0, a1, width(ks[n]) * 0.55, width(ks[n + 1]) * 0.55, 0.12);
      member(a1, b1, width(ks[n + 1]) * 0.7, width(ks[n + 1]) * 0.7, 0.1);
      // gusset plates and their rivets
      for (const p of [a1, b1]) { const q = width(ks[n + 1]) * 1.4; g.fillStyle = tone(0.08); g.beginPath(); g.moveTo(p[0] - q, p[1]); g.lineTo(p[0], p[1] - q * 0.8); g.lineTo(p[0] + q, p[1]); g.lineTo(p[0], p[1] + q * 0.8); g.closePath(); g.fill(); }
    }
  });
  for (const L of legs.slice(0, 1).concat(legs.slice(2, 4))) member(L, vp, width(0) * 1.3, 1.5, 0.07);
  member(legs[1], vp, width(0) * 0.9, 1.2, 0.09);
  g.restore();
}

/**
 * Factory chimneys from below, leaning in, and their smoke rolling off with the wind. The roofs
 * of the sheds at the bottom, a power line across the sky.
 */
export function stacks(g, w, h, time, { seed = 'stacks', wind = 1, count = 3 } = {}) {
  const s = Math.max(w, h), R = rng(seed);
  g.save();
  sky(g, w, h, time, { seed: `${seed}:sky`, top: 0.68, bottom: 0.9, clouds: 5 });
  const vp = [w * 0.5, -h * 0.9];
  const bases = count === 3 ? [[0.16, 0.075, 0.22], [0.5, 0.09, 0.12], [0.82, 0.068, 0.3]] : [[0.3, 0.085, 0.16], [0.7, 0.075, 0.26]];
  const tops = [];
  bases.forEach(([bx, bw, ty], i) => {
    const x0 = bx * w, y1 = ty * h, k = (h * 1.05 - y1) / (h * 1.05 - vp[1]), x1 = lerp(x0, vp[0], k), w0 = bw * w, w1 = w0 * 0.62;
    tops.push([x1, y1, w1]);
    const P = new Path2D(); P.moveTo(x0 - w0 / 2, h * 1.05); P.lineTo(x1 - w1 / 2, y1); P.lineTo(x1 + w1 / 2, y1); P.lineTo(x0 + w0 / 2, h * 1.05); P.closePath();
    // a cylinder in daylight from the left: lit flank, dark core, reflected edge
    const gr = g.createLinearGradient(x0 - w0 / 2, 0, x0 + w0 / 2, 0);
    gr.addColorStop(0, tone(0.5)); gr.addColorStop(0.22, tone(0.62)); gr.addColorStop(0.55, tone(0.22)); gr.addColorStop(0.85, tone(0.1)); gr.addColorStop(1, tone(0.18));
    g.save(); g.fillStyle = gr; g.fill(P); g.clip(P);
    // brick courses and iron bands
    for (let n = 0; n < 60; n++) { const t = n / 60, y = lerp(h * 1.05, y1, t); g.fillStyle = tone(0.05, 0.08); g.fillRect(0, y, w, Math.max(1, s * 0.0012)); }
    for (let n = 1; n < 6; n++) { const t = n / 6, y = lerp(h * 1.05, y1, t); g.fillStyle = tone(0.04, 0.55); g.fillRect(0, y - s * 0.003, w, s * 0.006); }
    g.restore();
    // the cap
    g.fillStyle = tone(0.06); g.fillRect(x1 - w1 * 0.62, y1 - s * 0.012, w1 * 1.24, s * 0.016);
  });
  tops.forEach(([x1, y1, w1], i) => smoke(g, x1, y1, w1, time, s, `${seed}:sm:${i}`, { wind }));
  // the sheds' sawtooth roofs along the bottom, and a power line
  g.fillStyle = tone(0.08); g.beginPath(); g.moveTo(0, h);
  for (let x = 0, i = 0; x <= w + s * 0.08; x += s * 0.08, i++) { g.lineTo(x, h * 0.9); g.lineTo(x + s * 0.06, h * 0.84); g.lineTo(x + s * 0.06, h * 0.9); }
  g.lineTo(w, h); g.closePath(); g.fill();
  g.strokeStyle = tone(0.1, 0.8); g.lineWidth = Math.max(1, s * 0.0015);
  for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(-w * 0.05, h * (0.3 + k * 0.02)); g.quadraticCurveTo(w * 0.5, h * (0.42 + k * 0.02), w * 1.05, h * (0.22 + k * 0.02)); g.stroke(); }
  g.restore();
}

/**
 * Smoke from a stack whose mouth is at (x, y), `w1` wide: puffs born every 0.22 s, carried off
 * by the wind, growing and thinning; lit from the upper left. `s` the picture's scale.
 */
function smoke(g, x1, y1, w1, time, s, seed, { wind = 1, rise = 1, dark = 0.18, life = 16 } = {}) {
  g.save(); g.filter = `blur(${(s * 0.006).toFixed(1)}px)`;
  for (let n = 0; n < life; n++) {
    const born = Math.floor(time / 0.22) - n, age = time - born * 0.22, Rp = rng(`${seed}:${born}`);
    const x = x1 + age * s * 0.07 * wind + Math.sin(age * 1.7 + Rp() * 6) * s * 0.01, y = y1 - age * s * 0.045 * rise - s * 0.01, rad = w1 * (0.55 + age * 0.75) * (0.8 + Rp() * 0.4);
    const a = clamp(0.95 - age * 0.24);
    if (a <= 0) continue;
    const d = dark + Rp() * 0.2;
    const sm = g.createRadialGradient(x - rad * 0.25, y - rad * 0.3, rad * 0.1, x, y, rad);
    sm.addColorStop(0, tone(d + 0.45, a * 0.9)); sm.addColorStop(0.55, tone(d, a * 0.85)); sm.addColorStop(1, tone(d, 0));
    g.fillStyle = sm; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  g.restore();
}

/** A cylinder standing from y0 (base) to y1 (top), centred at x, `w` wide, lit from the left. */
function tower(g, x, y0, y1, w, v = 0, bands = 0, s = 1000) {
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  gr.addColorStop(0, tone(0.42 + v)); gr.addColorStop(0.25, tone(0.6 + v)); gr.addColorStop(0.55, tone(0.24 + v)); gr.addColorStop(0.85, tone(0.1 + v)); gr.addColorStop(1, tone(0.17 + v));
  g.fillStyle = gr; g.fillRect(x - w / 2, y1, w, y0 - y1);
  for (let n = 1; n <= bands; n++) { const y = lerp(y0, y1, n / (bands + 1)); g.fillStyle = tone(0.04, 0.5); g.fillRect(x - w / 2, y - s * 0.002, w, s * 0.004); }
}

/**
 * The works from across the yard: a blast furnace with its stove towers and the downcomer pipes,
 * a rank of chimneys smoking into the wind, the long sheds with their sawtooth roofs in front and
 * a gantry crane over the stock yard. Far things pale in the haze, near things dark.
 */
export function works(g, w, h, time, { seed = 'works', wind = 1, horizon = 0.8 } = {}) {
  const s = Math.max(w, h), R = rng(seed), gy = h * horizon, k = h / 100;
  g.save();
  sky(g, w, h, time, { seed: `${seed}:sky`, top: 0.7, bottom: 0.92, clouds: 6 });
  // far: a low line of halls and thin stacks in the haze
  g.fillStyle = tone(0.66);
  g.beginPath(); g.moveTo(0, gy);
  for (let x = 0; x < w; x += s * 0.03) { const hh = (0.04 + R() * 0.06) * h; g.lineTo(x, gy - hh); g.lineTo(x + s * 0.03, gy - hh); }
  g.lineTo(w, gy); g.closePath(); g.fill();
  for (let i = 0; i < 5; i++) { const x = (0.05 + R() * 0.9) * w; g.fillRect(x, gy - (0.22 + R() * 0.12) * h, s * 0.006, h * 0.3); }
  // the chimneys, in a rank, smoking
  const stacksAt = [[0.08, 0.5, 0.022], [0.15, 0.42, 0.026], [0.22, 0.47, 0.022], [0.83, 0.38, 0.03], [0.92, 0.46, 0.024]];
  const mouths = [];
  for (const [fx, top, fw] of stacksAt) {
    const x = fx * w, y1 = top * h * (horizon / 0.8), ww = fw * s;
    tower(g, x, gy + 2, y1, ww, 0.06, 4, s);
    g.fillStyle = tone(0.1); g.fillRect(x - ww * 0.62, y1 - s * 0.008, ww * 1.24, s * 0.01);
    mouths.push([x, y1, ww]);
  }
  // the blast furnace: a tapering shell on legs, its top house and the pipes that loop down
  const fx = 0.5 * w, ftop = 0.2 * h, fw = 0.09 * s;
  const shell = new Path2D();
  shell.moveTo(fx - fw * 0.5, gy); shell.lineTo(fx - fw * 0.62, gy - 0.22 * h); shell.lineTo(fx - fw * 0.4, ftop + 0.1 * h); shell.lineTo(fx + fw * 0.4, ftop + 0.1 * h); shell.lineTo(fx + fw * 0.62, gy - 0.22 * h); shell.lineTo(fx + fw * 0.5, gy); shell.closePath();
  const sg = g.createLinearGradient(fx - fw * 0.62, 0, fx + fw * 0.62, 0);
  sg.addColorStop(0, tone(0.36)); sg.addColorStop(0.3, tone(0.58)); sg.addColorStop(0.6, tone(0.22)); sg.addColorStop(1, tone(0.12));
  g.fillStyle = sg; g.fill(shell);
  g.save(); g.clip(shell); for (let n = 0; n < 9; n++) { g.fillStyle = tone(0.05, 0.45); g.fillRect(fx - fw, lerp(gy, ftop + 0.1 * h, n / 9), fw * 2, s * 0.004); } g.restore();
  g.fillStyle = tone(0.12); g.fillRect(fx - fw * 0.28, ftop, fw * 0.56, 0.1 * h);
  g.fillStyle = tone(0.08); g.fillRect(fx - fw * 0.36, ftop - 0.02 * h, fw * 0.72, 0.025 * h);
  // Iron galleries wrap the shell. One lit inspection cage climbs between floors.
  g.save(); g.translate(fx, ftop);
  const height = gy - ftop, cage = height * (0.76 - 0.55 * (0.5 - 0.5 * Math.cos(time * 1.4)));
  g.fillStyle = tone(0.085);
  for (const x of [-0.75, -0.61]) g.fillRect(x * fw, height * 0.16, 0.024 * fw, height * 0.83);
  for (const level of [0.25, 0.52, 0.78]) {
    const y = level * height;
    g.fillRect(-0.74 * fw, y, 1.53 * fw, k * 1.65);
    g.fillRect(-0.74 * fw, y - k * 4.6, 1.53 * fw, k * 0.53);
    for (let j = 0; j < 13; j++) g.fillRect((j * 0.125 - 0.73) * fw, y - k * 4.6, k * 0.4, k * 4.6);
  }
  g.fillRect(-0.81 * fw, cage, 0.27 * fw, k * 8);
  g.fillStyle = tone(0.9);
  for (let j = 0; j < 2; j++) g.fillRect((-0.775 + j * 0.116) * fw, cage + k, 0.08 * fw, k * 3.3);
  g.restore();
  // the downcomer: a thick pipe from the top down to the dust catcher; the skip incline up the
  // other side, a truss bridge from the yard to the top
  g.lineCap = 'butt';
  g.strokeStyle = tone(0.28); g.lineWidth = fw * 0.15;
  g.beginPath(); g.moveTo(fx - fw * 0.15, ftop - 0.01 * h); g.quadraticCurveTo(fx - fw * 0.85, ftop - 0.06 * h, fx - fw * 1.1, gy - 0.34 * h); g.lineTo(fx - fw * 1.1, gy - 0.12 * h); g.stroke();
  const dc = g.createLinearGradient(fx - fw * 1.45, 0, fx - fw * 0.75, 0);
  dc.addColorStop(0, tone(0.5)); dc.addColorStop(0.4, tone(0.3)); dc.addColorStop(1, tone(0.1));
  g.fillStyle = dc; g.beginPath(); g.moveTo(fx - fw * 1.45, gy); g.lineTo(fx - fw * 1.4, gy - 0.16 * h); g.lineTo(fx - fw * 1.1, gy - 0.22 * h); g.lineTo(fx - fw * 0.8, gy - 0.16 * h); g.lineTo(fx - fw * 0.75, gy); g.closePath(); g.fill();
  const sk0 = [fx + fw * 1.55, gy], sk1 = [fx + fw * 0.2, ftop + 0.03 * h], skw = fw * 0.12;
  g.strokeStyle = tone(0.12); g.lineWidth = Math.max(1, s * 0.0025);
  for (const o of [0, skw]) { g.beginPath(); g.moveTo(sk0[0], sk0[1] - o); g.lineTo(sk1[0], sk1[1] - o); g.stroke(); }
  for (let n = 0; n <= 14; n++) { const a = lerp(sk0[0], sk1[0], n / 14), b = lerp(sk0[1], sk1[1], n / 14), a2 = lerp(sk0[0], sk1[0], (n + 1) / 14), b2 = lerp(sk0[1], sk1[1], (n + 1) / 14); g.beginPath(); g.moveTo(a, b); g.lineTo(a2, b2 - skw); g.stroke(); }
  // the stoves: three domed towers beside it
  for (let i = 0; i < 3; i++) {
    const x = fx + fw * (1.7 + i * 0.75), ww = fw * 0.6, y1 = gy - 0.38 * h;
    tower(g, x, gy + 2, y1, ww, 0.02, 3, s);
    const dg = g.createRadialGradient(x - ww * 0.2, y1 - ww * 0.1, ww * 0.05, x, y1, ww * 0.55);
    dg.addColorStop(0, tone(0.7)); dg.addColorStop(1, tone(0.15));
    g.fillStyle = dg; g.beginPath(); g.ellipse(x, y1, ww / 2, ww * 0.35, 0, Math.PI, TAU); g.fill();
  }
  mouths.forEach(([x, y, ww], i) => smoke(g, x, y, ww, time, s, `${seed}:sm:${i}`, { wind, dark: 0.2 }));
  smoke(g, fx, ftop - 0.02 * h, fw * 0.4, time + 0.7, s, `${seed}:sm:f`, { wind: wind * 0.8, dark: 0.32, life: 12 });
  // the gantry crane over the stock yard: legs, a girder bridge, the trolley moving along it
  const cx0 = 0.66 * w, cx1 = 0.98 * w, cy = gy - 0.26 * h;
  g.fillStyle = tone(0.1);
  for (const x of [cx0, cx1]) { g.beginPath(); g.moveTo(x - 1.2 * k, gy); g.lineTo(x - 0.5 * k, cy); g.lineTo(x + 0.5 * k, cy); g.lineTo(x + 1.2 * k, gy); g.closePath(); g.fill(); }
  g.fillRect(cx0 - 3 * k, cy - 2.4 * k, cx1 - cx0 + 6 * k, 2.4 * k);
  g.strokeStyle = tone(0.1); g.lineWidth = Math.max(1, 0.3 * k);
  for (let x = cx0; x < cx1; x += 2.4 * k) { g.beginPath(); g.moveTo(x, cy - 2.4 * k); g.lineTo(x + 1.2 * k, cy); g.stroke(); }
  const tx = lerp(cx0 + 4 * k, cx1 - 4 * k, 0.5 + 0.5 * Math.sin(time * 0.35));
  g.fillRect(tx - 2 * k, cy - 3.6 * k, 4 * k, 1.6 * k);
  g.lineWidth = Math.max(1, 0.15 * k); g.beginPath(); g.moveTo(tx, cy); g.lineTo(tx, cy + 9 * k); g.stroke();
  g.fillRect(tx - 1.6 * k, cy + 9 * k, 3.2 * k, 1.4 * k);
  // the sheds in front: long walls with high windows and the sawtooth roof
  const sh = gy - 0.03 * h;
  g.fillStyle = tone(0.07); g.fillRect(0, sh, w, h - sh);
  g.beginPath(); g.moveTo(0, sh);
  for (let x = -s * 0.02; x <= w + s * 0.06; x += s * 0.05) { g.lineTo(x, sh); g.lineTo(x + s * 0.038, sh - s * 0.03); g.lineTo(x + s * 0.038, sh); }
  g.lineTo(w, sh); g.closePath(); g.fill();
  // the glazing of the sawtooth catches the light
  g.fillStyle = tone(0.55, 0.8);
  for (let x = -s * 0.02; x <= w + s * 0.06; x += s * 0.05) { g.beginPath(); g.moveTo(x + s * 0.038, sh - s * 0.03); g.lineTo(x + s * 0.041, sh - s * 0.027); g.lineTo(x + s * 0.041, sh); g.lineTo(x + s * 0.038, sh); g.closePath(); g.fill(); }
  g.fillStyle = tone(0.4, 0.7);
  for (let x = s * 0.01; x < w; x += s * 0.025) g.fillRect(x, sh + (h - sh) * 0.25, s * 0.012, (h - sh) * 0.3);
  g.restore();
}

// ---------------------------------------------------------------- a girder, for bars

/**
 * A riveted steel girder standing upright in daylight, photographed straight on: two flanges
 * catching the light, the web between them in shade, rows of rivets, stiffener plates. Drawn
 * into the box (x, y, w, h); `seed` varies the stains.
 */
export function girder(g, x, y, w, h, { seed = 'girder', light = 1 } = {}) {
  const R = rng(seed), fl = w * 0.2;
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  // the web, in its own shade, darker at the top where the sky does not reach
  const web = g.createLinearGradient(x, 0, x + w, 0);
  web.addColorStop(0, tone(0.16)); web.addColorStop(0.5, tone(0.3)); web.addColorStop(1, tone(0.2));
  g.fillStyle = web; g.fillRect(x, y, w, h);
  // stiffener plates across the web
  const n = Math.max(2, Math.round(h / (w * 1.4)));
  for (let i = 1; i < n; i++) {
    const yy = y + h * (i / n), pw = w * 0.07;
    const st = g.createLinearGradient(0, yy - pw, 0, yy + pw);
    st.addColorStop(0, tone(0.55)); st.addColorStop(0.45, tone(0.38)); st.addColorStop(1, tone(0.12));
    g.fillStyle = st; g.fillRect(x + fl * 0.8, yy - pw / 2, w - fl * 1.6, pw);
  }
  // the flanges: angles riveted on, lit from the left
  for (const [fx, lit] of [[x, true], [x + w - fl, false]]) {
    const f = g.createLinearGradient(fx, 0, fx + fl, 0);
    if (lit) { f.addColorStop(0, tone(0.5 + 0.3 * light)); f.addColorStop(0.35, tone(0.82)); f.addColorStop(0.8, tone(0.45)); f.addColorStop(1, tone(0.1)); }
    else { f.addColorStop(0, tone(0.08)); f.addColorStop(0.3, tone(0.4)); f.addColorStop(0.7, tone(0.52)); f.addColorStop(1, tone(0.3)); }
    g.fillStyle = f; g.fillRect(fx, y, fl, h);
  }
  // rivets in two rows down each flange
  for (const [fx, lit] of [[x + fl * 0.5, true], [x + w - fl * 0.5, false]]) {
    const step = fl * 0.9, rr = fl * 0.16;
    for (let yy = y + step * 0.5; yy < y + h; yy += step) {
      const rg = g.createRadialGradient(fx - rr * 0.35, yy - rr * 0.35, 0, fx, yy, rr);
      rg.addColorStop(0, tone(lit ? 0.95 : 0.7)); rg.addColorStop(0.6, tone(lit ? 0.5 : 0.3)); rg.addColorStop(1, tone(0.06));
      g.fillStyle = rg; g.beginPath(); g.arc(fx, yy, rr, 0, TAU); g.fill();
    }
  }
  // rust runs and grime
  g.save(); g.filter = `blur(${(w * 0.03).toFixed(1)}px)`;
  for (let i = 0; i < 6; i++) { const sx = x + R() * w, sy = y + R() * h * 0.8; g.fillStyle = tone(0.05, 0.25); g.fillRect(sx, sy, w * (0.02 + R() * 0.04), h * (0.05 + R() * 0.2)); }
  g.restore();
  grain(g, x + w, y + h, `${seed}:gr`, 0.5);
  g.restore();
}

// ---------------------------------------------------------------- cut-outs: a relief, lit

const P0 = [23, 20, 15], P1 = [233, 224, 204];
/** Gaussian-like blur of a float field (three box passes each way), radius `r` px. */
function blurField(f, W, H, r) {
  const b = Math.max(1, Math.round(r / 1.73)), tmp = new Float32Array(f.length);
  const pass = (src, dst, n, m, stride, step) => {
    for (let j = 0; j < m; j++) {
      const o = j * stride; let acc = 0;
      for (let i = -b; i <= b; i++) acc += src[o + Math.min(n - 1, Math.max(0, i)) * step];
      for (let i = 0; i < n; i++) {
        dst[o + i * step] = acc / (2 * b + 1);
        acc += src[o + Math.min(n - 1, i + b + 1) * step] - src[o + Math.max(0, i - b) * step];
      }
    }
  };
  for (let k = 0; k < 3; k++) { pass(f, tmp, W, H, W, 1); pass(tmp, f, H, W, 1, W); }
  return f;
}
/** The alpha of a filled path (or stroked lines) as a float field. */
function maskOf(W, H, draw) {
  const m = canvas(W, H), g = m.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  const d = g.getImageData(0, 0, W, H).data, f = new Float32Array(W * H);
  for (let i = 0, j = 3; i < f.length; i++, j += 4) f[i] = d[j] / 255;
  return f;
}

/**
 * Paints parts as a photographed body in hard light. Each part (`path`, a Path2D in canvas px)
 * is filled and rounded into a bulge (`r` px of rounding, `t` its height) standing at depth `z`;
 * the frontmost part at a pixel decides its height and its surface (`a` albedo as a tone, `tex`
 * cloth texture, `spec` shine). `folds` ([{ line: [[x, y]…], w, d }]) press creases (d < 0) or
 * ridges into a part. Normals come from the heights, so a forearm in front of a chest throws a
 * lit edge and a dark one. Light from `light` (x right, y down, z towards the camera) with a
 * hard terminator (`hard`); the sky behind wraps the edges that turn away (`rim`). Returns a
 * canvas in the ink's tones with the outline's alpha.
 */
class Relief {
  /** Builds the surface: heights, the part at each pixel, coverage; then normals. */
  constructor(W, H, parts, { seed = 'relief' } = {}) {
    W = this.W = Math.ceil(W); H = this.H = Math.ceil(H);
    this.parts = parts; this.seed = seed;
    const N = W * H, id = new Int16Array(N).fill(-1), hgt = new Float32Array(N), cov = new Float32Array(N);
    parts.forEach((p, k) => {
      const crisp = maskOf(W, H, g => g.fill(p.path, p.rule || 'nonzero'));
      const soft = blurField(crisp.slice(), W, H, Math.max(1, p.r));
      let bump = null;
      if (p.folds && p.folds.length) {
        bump = new Float32Array(N);
        for (const f of p.folds) {
          const m = maskOf(W, H, g => { g.lineWidth = f.w; g.beginPath(); smoothPath(g, f.line, false); g.stroke(); });
          blurField(m, W, H, f.w * 0.8);
          for (let i = 0; i < N; i++) bump[i] += m[i] * f.d;
        }
      }
      let crum = null;
      if (p.crumple) {
        // cloth or cast iron: a low, uneven crumple pressed into the surface
        const Rn = rng(`${seed}:cr:${k}`), cell = Math.max(4, p.crumpleSize || 18), cw2 = Math.ceil(W / cell) + 2, ch2 = Math.ceil(H / cell) + 2;
        const grid = new Float32Array(cw2 * ch2).map(() => Rn() - 0.5);
        crum = new Float32Array(N);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          const a = grid[iy * cw2 + ix], b = grid[iy * cw2 + ix + 1], c = grid[(iy + 1) * cw2 + ix], d = grid[(iy + 1) * cw2 + ix + 1];
          crum[y * W + x] = (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * p.crumple;
        }
      }
      for (let i = 0; i < N; i++) {
        const c = crisp[i];
        if (c > cov[i]) cov[i] = c;
        if (c >= 0.5) {
          const f = clamp((soft[i] - 0.5) * 2);
          // a part lies on what is under it (a sleeve on an arm, an arm on a chest) unless it is rigid
          const under = p.abs || id[i] < 0 ? 0 : hgt[i];
          id[i] = k; hgt[i] = under + p.z + p.t * Math.sqrt(1 - (1 - f) * (1 - f)) + (bump ? bump[i] : 0) + (crum ? crum[i] * f : 0);
        }
      }
    });
    // antialiased rim pixels take the height of the part next to them
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (id[i] >= 0 || cov[i] <= 0) continue;
      const n = [x < W - 1 ? i + 1 : -1, x > 0 ? i - 1 : -1, y < H - 1 ? i + W : -1, y > 0 ? i - W : -1].find(j => j >= 0 && id[j] >= 0);
      id[i] = n !== undefined ? id[n] : 0; if (n !== undefined) hgt[i] = hgt[n];
    }
    const nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N), noise = new Float32Array(N), R = rng(`${seed}:tex`);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (cov[i] <= 0) continue;
      const hx = (x > 0 && x < W - 1) ? (hgt[i + 1] - hgt[i - 1]) * 0.5 : 0;
      const hy = (y > 0 && y < H - 1) ? (hgt[i + W] - hgt[i - W]) * 0.5 : 0;
      const gx = clamp(-hx, -1.4, 1.4), gy = clamp(-hy, -1.4, 1.4), nl = Math.hypot(gx, gy, 1);
      nx[i] = gx / nl; ny[i] = gy / nl; nz[i] = 1 / nl; noise[i] = R() - 0.5;
    }
    Object.assign(this, { id, cov, nx, ny, nz, noise, hgt });
    this.canvas = canvas(W, H); this.ctx = this.canvas.getContext('2d'); this.img = this.ctx.createImageData(W, H);
  }

  /**
   * Lights the surface and returns its canvas. `turn` turns the light the other way, for a
   * relief drawn turned by `turn` (a wheel turning under a fixed lamp). Light from `light` (x
   * right, y down, z towards the camera), hard terminator (`hard`), the sky wrapping the edges
   * that turn away (`rim`, from `back`), the print's `contrast`.
   */
  /**
   * Where the surface lies lower than what is round it (a chest beside an arm, the eye under the
   * cap's peak), the light reaches less of it: an occlusion term `ao` (0 open … 1 shut) from the
   * heights blurred over `r` px. And what stands nearer the lamp casts its shadow on what lies
   * behind (`light`, marched over at most `reach` px, softened over `soft` px): `sh`, 1 lit.
   */
  occlude({ r = 20, depth = 20, light = null, reach = 120, soft = 3 } = {}) {
    const { W, H, hgt, cov } = this, N = W * H;
    const hb = blurField(hgt.slice(), W, H, r), ao = new Float32Array(N);
    for (let i = 0; i < N; i++) ao[i] = cov[i] > 0 ? clamp((hb[i] - hgt[i]) / depth) : 0;
    this.ao = ao;
    if (light) {
      const lx = light[0], ly = light[1], lz = light[2], ll = Math.hypot(lx, ly) || 1, dx = lx / ll, dy = ly / ll, rise = lz / ll;
      const sh = new Float32Array(N).fill(1);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (cov[i] <= 0) continue;
        const h0 = hgt[i];
        for (let d = 2; d < reach; d += 2) {
          const px = Math.round(x + dx * d), py = Math.round(y + dy * d);
          if (px < 0 || py < 0 || px >= W || py >= H) break;
          const over = hgt[py * W + px] - (h0 + d * rise);
          if (over > 0) { sh[i] = clamp(1 - over / 6); if (sh[i] <= 0) break; }
        }
      }
      this.sh = blurField(sh, W, H, soft);
    }
    return this;
  }

  shade({ light = [0.62, -0.5, 0.6], amb = 0.2, dif = 0.95, hard = 0.6, rim = 0.55, back = [-0.25, -0.97], contrast = 0.6, turn = 0, aoK = 0.7 } = {}) {
    const rotL = (v) => { const c = Math.cos(-turn), s = Math.sin(-turn); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2] ?? 0]; };
    const l0 = rotL(light), ln = Math.hypot(...l0), L = l0.map(v => v / ln), hv = [L[0], L[1], L[2] + 1], hn = Math.hypot(...hv);
    const Hh = hv.map(v => v / hn), b0 = rotL(back), bl = Math.hypot(b0[0], b0[1]) || 1, B = [b0[0] / bl, b0[1] / bl];
    const { W, H, id, cov, nx, ny, nz, noise, parts } = this, o = this.img.data, N = W * H;
    for (let i = 0; i < N; i++) {
      const j = i * 4;
      if (cov[i] <= 0) { o[j + 3] = 0; continue; }
      const p = parts[id[i]], x = nx[i], y = ny[i], z = nz[i];
      const lam = x * L[0] + y * L[1] + z * L[2];
      const d0 = Math.max(0, lam), d1 = clamp((lam - 0.02) / 0.22);
      const dl = d0 * (1 - hard) + d1 * d1 * (3 - 2 * d1) * hard;
      const spec = p.spec ? Math.pow(Math.max(0, x * Hh[0] + y * Hh[1] + z * Hh[2]), p.shine || 30) * p.spec : 0;
      const edge = 1 - z, rimv = edge * edge * edge * Math.max(0, x * B[0] + y * B[1] + 0.2) * rim;
      const occ = this.ao ? 1 - this.ao[i] * aoK : 1, lit = this.sh ? this.sh[i] : 1;
      let v = p.a * (amb * occ + dif * dl * lit * (0.55 + 0.45 * occ)) + spec * lit + rimv * (p.rimk ?? 1) * occ;
      if (p.tex) v += noise[i] * p.tex * 0.14;
      v = clamp(v); const cv = v * v * (3 - 2 * v); v = clamp(v + (cv - v) * contrast);
      o[j] = P0[0] + (P1[0] - P0[0]) * v; o[j + 1] = P0[1] + (P1[1] - P0[1]) * v; o[j + 2] = P0[2] + (P1[2] - P0[2]) * v; o[j + 3] = cov[i] * 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
    return this.canvas;
  }
}
/** A relief lit once (see Relief): parts → a canvas. */
function relief(W, H, parts, o = {}) { const R = new Relief(W, H, parts, o); if (o.occlude) R.occlude(o.occlude); return R.shade(o); }

// ---------------------------------------------------------------- the workers

/** An ellipse as points (clockwise), rotated by `a`. */
const oval = (cx, cy, rx, ry, a = 0, n = 28) => cw(Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [cx + Math.cos(t) * rx * Math.cos(a) - Math.sin(t) * ry * Math.sin(a), cy + Math.cos(t) * rx * Math.sin(a) + Math.sin(t) * ry * Math.cos(a)]; }));

/**
 * A worker from below, waist up, with a sledgehammer, in one of three poses: 'hero' (the hammer
 * on the shoulder, looking up into the light), 'swing' (both arms up, the hammer drawn back over
 * the head) and 'strike' (bent forward, the hammer driven down in front). Units: the waist at
 * y = 0, the top of the cap near y = -1; x to the right, the worker faces right.
 */
const POSES = {
  hero: { lean: 0, look: 0.28, near: [[0.02, -0.56], [0.065, -0.315], [0.25, -0.405]], far: null, grip: [0.27, -0.41], handle: [[0.33, -0.36], [-0.31, -0.93]] },
  swing: { lean: -0.06, look: 0.18, near: [[0.03, -0.56], [0.16, -0.76], [0.1, -0.97]], far: [[-0.03, -0.57], [-0.1, -0.78], [0.0, -0.94]], grip: [0.1, -0.985], grip2: [0.02, -0.955], handle: [[0.16, -1.01], [-0.36, -0.8]] },
  strike: { lean: 0.14, look: -0.32, near: [[0.04, -0.55], [0.17, -0.38], [0.36, -0.3]], far: [[0.0, -0.56], [0.12, -0.41], [0.3, -0.335]], grip: [0.38, -0.295], grip2: [0.31, -0.33], handle: [[0.25, -0.37], [0.68, -0.14]] },
};

function bodyParts(pose) {
  const Q = POSES[pose] || POSES.hero, look = Q.look, pivot = [0.03, -0.7];
  const H = pts => rotPts(pts, -look, ...pivot);
  const P = {};
  P.torso = [[-0.15, 0.03], [-0.152, -0.1], [-0.165, -0.22], [-0.18, -0.34], [-0.18, -0.45], [-0.16, -0.54], [-0.12, -0.6], [-0.07, -0.64], [-0.02, -0.66], [0.05, -0.655], [0.1, -0.63], [0.15, -0.585], [0.19, -0.52], [0.215, -0.44], [0.21, -0.35], [0.19, -0.27], [0.175, -0.17], [0.17, -0.06], [0.165, 0.03]];
  P.collar = [[-0.075, -0.62], [-0.06, -0.665], [0.0, -0.685], [0.07, -0.672], [0.11, -0.635], [0.08, -0.615], [0.02, -0.635], [-0.04, -0.625]];
  P.neck = [[-0.055, -0.62], [-0.05, -0.69], [-0.02, -0.735], [0.05, -0.745], [0.09, -0.71], [0.1, -0.65], [0.07, -0.61]];
  P.head = H([[-0.07, -0.745], [-0.092, -0.8], [-0.095, -0.86], [-0.07, -0.915], [-0.02, -0.95], [0.05, -0.955], [0.1, -0.93], [0.128, -0.89], [0.137, -0.855], [0.13, -0.838, 1],
    [0.137, -0.825], [0.162, -0.79], [0.168, -0.778], [0.158, -0.768], [0.148, -0.765, 1], [0.152, -0.752], [0.149, -0.742, 1], [0.153, -0.733], [0.146, -0.72, 1], [0.152, -0.703], [0.147, -0.688],
    [0.12, -0.68], [0.08, -0.685], [0.03, -0.71], [-0.02, -0.735], [-0.05, -0.745]]);
  P.ear = H(oval(0.012, -0.795, 0.02, 0.03, 0.15, 16));
  P.cap = H([[-0.105, -0.84], [-0.108, -0.89], [-0.085, -0.935], [-0.03, -0.968], [0.04, -0.978], [0.1, -0.965], [0.14, -0.94], [0.175, -0.925], [0.215, -0.912], [0.218, -0.902, 1], [0.195, -0.896], [0.14, -0.892], [0.1, -0.885], [0.04, -0.884], [-0.03, -0.866], [-0.08, -0.85]]);
  P.shoulder = oval(Q.near[0][0], Q.near[0][1] + 0.005, 0.088, 0.095, 0.2);
  const arm = ([sh, el, wr], k = 1) => {
    const mid = [lerp(el[0], wr[0], 0.5), lerp(el[1], wr[1], 0.5)];
    return {
      upper: limb([[sh[0], sh[1], 0.15 * k], [lerp(sh[0], el[0], 0.5), lerp(sh[1], el[1], 0.5), 0.13 * k], [el[0], el[1], 0.105 * k]]),
      fore: limb([[el[0], el[1], 0.1 * k], [mid[0], mid[1], 0.088 * k], [wr[0], wr[1], 0.066 * k]]),
      sleeve: limb([[lerp(el[0], wr[0], 0.06), lerp(el[1], wr[1], 0.06), 0.112 * k], [lerp(el[0], wr[0], 0.2), lerp(el[1], wr[1], 0.2), 0.104 * k]]),
      // the whole sleeve in one stroke, so the elbow bends instead of stacking two ends
      whole: limb([[sh[0], sh[1], 0.15 * k], [lerp(sh[0], el[0], 0.5), lerp(sh[1], el[1], 0.5), 0.13 * k], [el[0], el[1], 0.108 * k], [mid[0], mid[1], 0.094 * k], [lerp(el[0], wr[0], 0.88), lerp(el[1], wr[1], 0.88), 0.084 * k], [wr[0], wr[1], 0.07 * k]]),
      line: [sh, el, wr],
    };
  };
  P.near = arm(Q.near); P.far = Q.far ? arm(Q.far, 0.95) : null;
  const fist = ([x, y], a) => rotPts(oval(x, y, 0.043, 0.05, 0, 14), a, x, y);
  const [h0, h1] = Q.handle, ha = Math.atan2(h1[1] - h0[1], h1[0] - h0[0]);
  P.fist = fist(Q.grip, ha); P.fist2 = Q.grip2 ? fist(Q.grip2, ha) : null;
  P.handle = limb([[h0[0], h0[1], 0.034], [h1[0], h1[1], 0.03]]);
  const hx = (a, b) => [h1[0] + Math.cos(ha) * a - Math.sin(ha) * b, h1[1] + Math.sin(ha) * a + Math.cos(ha) * b, 1];
  P.hammer = [hx(-0.035, -0.1), hx(0.065, -0.094), hx(0.07, 0.094), hx(-0.035, 0.1)];
  // lean the whole worker about the waist
  const lean = Q.lean;
  const Lp = pts => { const out = rotPts(pts, lean, 0, 0); out.sharp = pts.sharp; return out; };
  for (const k of ['torso', 'collar', 'neck', 'head', 'ear', 'cap', 'shoulder', 'fist', 'fist2', 'handle', 'hammer']) if (P[k]) P[k] = Lp(P[k]);
  for (const A of [P.near, P.far]) if (A) for (const k of ['upper', 'fore', 'sleeve', 'whole']) A[k] = Lp(A[k]);
  P.T = pts => rotPts(H(pts), lean, 0, 0); // head-frame points to the picture
  P.B = pts => rotPts(pts, lean, 0, 0);   // body-frame points to the picture
  return P;
}

function paintPose(pose, h, seed) {
  const P = bodyParts(pose), s = h;
  // the picture's extent from every part
  const all = [P.torso, P.head, P.cap, P.handle, P.hammer, P.fist, P.near.upper, P.near.fore].concat(P.far ? [P.far.upper, P.far.fore] : []).flat();
  const minX = Math.min(...all.map(p => p[0])) - 0.03, maxX = Math.max(...all.map(p => p[0])) + 0.03, minY = Math.min(...all.map(p => p[1])) - 0.03;
  const ox = -minX * s, oy = -minY * s, W = Math.ceil((maxX - minX) * s), H = Math.ceil((0.03 - minY) * s);
  const T = pts => pts.map(([x, y, k]) => [ox + x * s, oy + y * s, k]);
  const pth = pts => { const q = cw(T(pts)); q.sharp = pts.sharp; return pathOf(q); };
  const F = (line, w, d) => ({ line: T(P.B(line)), w: w * s, d: d * s });
  const cloth = (path, o = {}) => ({ path, a: 0.36, tex: 0.5, crumple: s * 0.007, crumpleSize: s * 0.025, z: s * 0.004, t: s * 0.05, r: s * 0.065, ...o });
  const skin = (path, o = {}) => ({ path, a: 0.56, tex: 0.1, z: s * 0.006, t: s * 0.045, r: s * 0.045, ...o });
  const button = (x, y) => ({ path: pth(P.B(oval(x, y, 0.009, 0.009, 0, 12))), z: s * 0.002, t: s * 0.006, r: s * 0.006, a: 0.7, spec: 0.5 });
  const parts = [];
  const handle = { path: pth(P.handle), abs: true, z: s * 0.25, t: s * 0.016, r: s * 0.016, a: 0.6, tex: 0.25 };
  const hammer = { path: pth(P.hammer), abs: true, z: pose === 'strike' ? s * 0.34 : 0, t: s * 0.02, r: s * 0.012, a: 0.45, spec: 0.6, rimk: 0.7 };
  if (pose !== 'strike') parts.push(hammer);
  // a crease round the sleeve near the cuff
  const cuff = A => { const [, el, wr] = A.line, a = Math.atan2(wr[1] - el[1], wr[0] - el[0]), c = [lerp(el[0], wr[0], 0.8), lerp(el[1], wr[1], 0.8)], n = [-Math.sin(a) * 0.05, Math.cos(a) * 0.05];
    return F([[c[0] - n[0], c[1] - n[1]], [c[0], c[1]], [c[0] + n[0], c[1] + n[1]]], 0.012, -0.012); };
  const bend = A => { const [, el] = A.line; return F([[el[0] - 0.035, el[1] - 0.02], [el[0], el[1] + 0.005], [el[0] + 0.03, el[1] - 0.015]], 0.014, -0.012); };
  if (P.far) parts.push(cloth(pth(P.far.whole), { abs: true, z: 0, a: 0.26, t: s * 0.055, r: s * 0.055, folds: [cuff(P.far), bend(P.far)] }));
  if (pose === 'swing') parts.push(handle);
  parts.push(
    { path: pth(P.torso), abs: true, z: s * 0.02, t: s * 0.17, r: s * 0.16, a: 0.36, tex: 0.5, crumple: s * 0.004, crumpleSize: s * 0.06,
      folds: [F([[0.06, -0.47], [0.12, -0.36], [0.16, -0.24]], 0.02, -0.012), F([[0.07, -0.43], [0.15, -0.36], [0.2, -0.33]], 0.016, -0.01), F([[-0.12, -0.52], [-0.12, -0.4], [-0.1, -0.28]], 0.02, -0.01), F([[0.0, -0.1], [0.08, -0.12], [0.16, -0.1]], 0.016, -0.008), F([[0.185, -0.6], [0.19, -0.3], [0.185, 0.0]], 0.012, 0.006)] },
    button(0.205, -0.48), button(0.203, -0.38), button(0.192, -0.28), button(0.18, -0.18),
    skin(pth(P.neck), { z: s * 0.01, t: s * 0.06, r: s * 0.06, a: 0.58, tex: 0.12 }),
    cloth(pth(P.collar), { z: s * 0.005, t: s * 0.02, r: s * 0.02, crumple: 0 }),
    skin(pth(P.head), { abs: true, z: s * 0.12, t: s * 0.1, r: s * 0.1, a: 0.56, crumple: s * 0.003, crumpleSize: s * 0.03,
      // the brow over the eye, the cheekbone, the fold from the nose down past the mouth, the jaw
      folds: [{ line: T(P.T([[0.07, -0.852], [0.105, -0.85], [0.132, -0.845]])), w: 0.018 * s, d: 0.007 * s },
        { line: T(P.T([[0.05, -0.8], [0.09, -0.805], [0.118, -0.8]])), w: 0.02 * s, d: 0.005 * s },
        { line: T(P.T([[0.128, -0.79], [0.118, -0.765], [0.122, -0.735]])), w: 0.008 * s, d: -0.005 * s },
        { line: T(P.T([[0.0, -0.775], [0.045, -0.74], [0.09, -0.712]])), w: 0.012 * s, d: -0.004 * s }] }),
    skin(pth(P.ear), { z: s * 0.004, t: s * 0.012, r: s * 0.014, a: 0.6 }),
    cloth(pth(P.cap), { z: s * 0.006, t: s * 0.05, r: s * 0.06, a: 0.3, crumple: s * 0.008, crumpleSize: s * 0.03, folds: [{ line: T(P.T([[-0.09, -0.875], [0.0, -0.9], [0.12, -0.91]])), w: 0.01 * s, d: -0.008 * s }] }),
    cloth(pth(P.shoulder), { abs: true, z: s * 0.17, t: s * 0.06, r: s * 0.085 }),
    cloth(pth(P.near.whole), { abs: true, z: s * 0.18, t: s * 0.06, r: s * 0.06, folds: [cuff(P.near), bend(P.near)] }),
  );
  if (pose !== 'swing') parts.push(handle);
  parts.push(
    skin(pth(P.fist), { abs: true, z: s * 0.25, t: s * 0.04, r: s * 0.03, a: 0.64 }),
  );
  if (P.fist2) parts.splice(parts.indexOf(handle), 0, skin(pth(P.fist2), { abs: true, z: s * 0.23, t: s * 0.04, r: s * 0.03, a: 0.52 }));
  if (pose === 'strike') parts.push(hammer);
  const c = relief(W, H, parts, { seed: `${seed}:${pose}`, light: [0.85, -0.45, 0.35], amb: 0.07, dif: 1.25, hard: 0.75, rim: 0.4, back: [-0.45, -0.9],
    occlude: { r: s * 0.03, depth: s * 0.035, light: [0.85, -0.45, 0.35], reach: s * 0.07, soft: s * 0.004 } });
  const g = c.getContext('2d');
  const sil = new Path2D(); parts.forEach(p => sil.addPath(p.path));
  // what the light does not make by itself: the cap's shade on the brow, the eye deep under it,
  // the mouth, the fingers round the handle
  const head = pth(P.head);
  const line = (pts, w, a, v = 0.05, clipPath = sil) => { g.save(); g.clip(clipPath); g.strokeStyle = tone(v, a); g.lineWidth = w * s; g.lineCap = 'round'; g.beginPath(); smoothPath(g, T(pts), false); g.stroke(); g.restore(); };
  const blot = (pts, a, blur, v = 0.04, clipPath = sil) => { g.save(); g.clip(clipPath); g.filter = `blur(${(blur * s).toFixed(1)}px)`; g.fillStyle = tone(v, a); g.beginPath(); smoothPath(g, T(pts)); g.fill(); g.restore(); };
  blot(P.T([[-0.06, -0.89], [0.15, -0.905], [0.16, -0.87], [0.1, -0.858], [0.02, -0.862], [-0.05, -0.85]]), 0.5, 0.01, 0.04, head);
  blot(P.T([[0.104, -0.834], [0.121, -0.838], [0.129, -0.829], [0.117, -0.823], [0.106, -0.826]]), 0.5, 0.004, 0.05, head);
  line(P.T([[0.1, -0.842], [0.115, -0.846], [0.13, -0.841]]), 0.003, 0.35, 0.08, head);
  line(P.T([[0.148, -0.742], [0.138, -0.74], [0.128, -0.743]]), 0.004, 0.75, 0.05, head);
  const ha = Math.atan2(POSES[pose].handle[1][1] - POSES[pose].handle[0][1], POSES[pose].handle[1][0] - POSES[pose].handle[0][0]) + (POSES[pose].lean || 0);
  for (const [fp, fpath] of [[P.fist, pth(P.fist)]]) {
    const c0 = fp.reduce((a, p) => [a[0] + p[0] / fp.length, a[1] + p[1] / fp.length], [0, 0]);
    for (const k of [-1, 0, 1]) {
      const cx = c0[0] + Math.cos(ha) * k * 0.019, cy = c0[1] + Math.sin(ha) * k * 0.019, nx = -Math.sin(ha) * 0.04, ny = Math.cos(ha) * 0.04;
      line([[cx - nx, cy - ny], [cx + Math.cos(ha) * 0.004, cy + Math.sin(ha) * 0.004], [cx + nx, cy + ny]], 0.004, 0.55, 0.12, fpath);
    }
  }
  grain(g, W, H, `${seed}:${pose}`, 0.42);
  return { canvas: c, path: sil, anchor: [ox, oy] };
}

/**
 * A worker cut out of a photograph: `pose` (see the header), `h` px from waist (or feet) to the
 * top of the cap, `rim` the paper left round the cut. Returns the pasteable cut-out (see
 * sheet.paste) with `.anchor` (waist or feet) in the cut-out's own pixels.
 */
export function figure(pose, h, { seed = 'worker', rim = null } = {}) {
  const key = `fig:${pose}:${Math.round(h)}:${seed}`;
  return cached(key, () => {
    const F = paintPose(pose, h, seed);
    const out = cutout(F.canvas, F.path, { rim: rim ?? Math.max(3, h * 0.008) });
    out.anchor = [F.anchor[0], F.anchor[1]];
    return out;
  });
}

// ---------------------------------------------------------------- footage in windows

export const FOOTAGE = { gears, wheels, lattice, stacks, works, sky };
/**
 * Footage `name` (a key of FOOTAGE, or a function) at clip time `time` seen through the window
 * `quad` ([[x, y]×4]) cut in the sheet, framed in ink `frame` px wide. `opts` go to the footage;
 * `zoom` pushes in on the window's centre. Returns the window's path.
 */
export function shot(g, quad, name, time, opts = {}, { frame = 0, which = 'ink', zoom = 1 } = {}) {
  const fn = typeof name === 'function' ? name : FOOTAGE[name];
  const [x, y, w, h] = bounds(quad);
  return windowQuad(g, quad, q => {
    q.translate(x + w / 2, y + h / 2); q.scale(zoom, zoom); q.translate(-w / 2, -h / 2);
    fn(q, w, h, time, opts);
  }, { frame, which });
}
/** A round window (a port, a dial) at (x, y), radius r, with footage as in `shot`. */
export function porthole(g, x, y, r, name, time, opts = {}, { frame = 0, which = 'ink', zoom = 1 } = {}) {
  const n = 48, quad = Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
  return shot(g, quad, name, time, opts, { frame, which, zoom });
}
