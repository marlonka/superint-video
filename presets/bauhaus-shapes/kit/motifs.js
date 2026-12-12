/**
 * bauhaus-shapes motifs: people, machines, buildings and the place, all cut from the primer in
 * bauhaus.js. Each takes the sheet `S`, a position and a size, draws back to front and keeps
 * no state: what moves is a function of the `time` or the angle it is given.
 */
import { random } from '/runtime/scene.js';
import { E, ramp, lerp, clamp, ink, circle, box, rect, triangle, semi, quarter, ring, bar, line } from './bauhaus.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- paths

/**
 * Adds a closed polygon to the current path, turned so that overlapping parts unite and `hole`
 * cuts out of what is under it (non-zero winding): many parts, one print of the ink.
 */
export function poly(g, pts, hole = false) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  const list = (a > 0) !== hole ? pts : [...pts].reverse();
  g.moveTo(list[0][0], list[0][1]);
  for (let i = 1; i < list.length; i++) g.lineTo(list[i][0], list[i][1]);
  g.closePath();
}
/** The four corners of a bar of width w from a to b. */
export function barPts(ax, ay, bx, by, w) {
  const l = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / l) * w / 2, ny = ((bx - ax) / l) * w / 2;
  return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
}
/** A disc as part of the current path (hole = cut out). */
export function disc(g, x, y, r, hole = false) {
  g.moveTo(x + r, y);
  g.arc(x, y, r, 0, TAU, hole);
  g.closePath();
}

// ---------------------------------------------------------------- people

/**
 * A constructed figure: a black disc for the head, a torso cut from the primer (`torso`:
 * 'square', 'triangle', 'circle' or 'semi') in the colour `body`, limbs of black bars with round
 * joints. Feet on (x, y), `s` tall, facing right (`dir` 1) or left (-1).
 *
 * `walk` is the stride's phase in radians (null stands still); otherwise `legs`, `knees`, `arms`
 * and `elbows` give the pose as [far, near] angles (radians from hanging, + = forward). `lean`
 * tips the upper body. `load(g, at)` draws what the figure carries in its own frame, after
 * everything else; `at` holds `hands`, `shoulder` and `head`.
 */
export function figure(S, x, y, s, o = {}) {
  const { C, g } = S;
  const body = o.body ?? C.red, limb = o.limb ?? C.ink, headFill = o.head ?? C.ink;
  const T = 0.25 * s, SH = 0.235 * s, UA = 0.17 * s, FA = 0.16 * s, LW = 0.074 * s, AW = 0.06 * s;
  let legA = o.legs ?? [0.05, -0.05], kneeA = o.knees ?? [0, 0], armA = o.arms ?? [0.1, -0.06], elbowA = o.elbows ?? [0.12, 0.12];
  if (o.walk != null) {
    const q = [o.walk + Math.PI, o.walk], st = o.stride ?? 0.42;
    legA = q.map(v => st * Math.sin(v));
    kneeA = q.map(v => 0.05 + 0.95 * Math.max(0, Math.cos(v)) ** 2);
    if (!o.arms) armA = legA.map(a => -0.9 * a);
    if (!o.elbows) elbowA = [0.45, 0.45];
  }
  const drop = i => T * Math.cos(legA[i]) + SH * Math.cos(legA[i] - kneeA[i]);
  const hipY = -Math.max(drop(0), drop(1));
  const shY = hipY - 0.31 * s, hr = 0.088 * s, headY = shY - 0.035 * s - hr;
  g.save();
  g.translate(x, y);
  if ((o.dir ?? 1) < 0) g.scale(-1, 1);

  const leg = i => {
    const kx = T * Math.sin(legA[i]), ky = hipY + T * Math.cos(legA[i]);
    const b = legA[i] - kneeA[i];
    const fx = kx + SH * Math.sin(b), fy = ky + SH * Math.cos(b);
    g.beginPath();
    disc(g, 0, hipY, LW / 2);
    poly(g, barPts(0, hipY, kx, ky, LW));
    disc(g, kx, ky, LW / 2);
    poly(g, barPts(kx, ky, fx, fy, LW));
    poly(g, [[fx - LW * 0.55, fy - LW * 0.8], [fx + 0.09 * s, fy - LW * 0.8], [fx + 0.09 * s, fy], [fx - LW * 0.55, fy]]);
    ink(S, limb);
  };
  const hands = [];
  const arm = i => {
    const sx = 0, sy = shY + 0.035 * s;
    const ex = sx + UA * Math.sin(armA[i]), ey = sy + UA * Math.cos(armA[i]);
    const b = armA[i] + elbowA[i];
    const hx = ex + FA * Math.sin(b), hy = ey + FA * Math.cos(b);
    g.beginPath();
    disc(g, sx, sy, AW / 2);
    poly(g, barPts(sx, sy, ex, ey, AW));
    disc(g, ex, ey, AW / 2);
    poly(g, barPts(ex, ey, hx, hy, AW));
    disc(g, hx, hy, AW * 0.66);
    ink(S, limb);
    hands[i] = [hx, hy];
  };

  leg(0);
  leg(1);
  g.save();
  if (o.lean) { g.translate(0, hipY); g.rotate(o.lean); g.translate(0, -hipY); }
  arm(0);
  const top = shY, bot = hipY + 0.025 * s;
  g.beginPath();
  switch (o.torso ?? 'square') {
    case 'circle': disc(g, 0, (top + bot) / 2, 0.17 * s); break;
    case 'triangle': poly(g, [[-0.18 * s, top - 0.015 * s], [0.18 * s, top - 0.015 * s], [0, bot + 0.03 * s]]); break;
    case 'semi': g.moveTo(-0.17 * s, top); g.lineTo(0.17 * s, top); g.arc(0, top, 0.17 * s, 0, Math.PI, false); g.closePath(); break;
    default: poly(g, [[-0.135 * s, top], [0.135 * s, top], [0.135 * s, bot], [-0.135 * s, bot]]);
  }
  ink(S, body);
  arm(1);
  g.beginPath();
  disc(g, 0.012 * s, headY, hr);
  ink(S, headFill);
  g.restore();
  if (o.load) {
    // what it carries is drawn upright, at the hands as the lean has put them
    const L = o.lean ?? 0, turn = ([px, py]) => [px * Math.cos(L) - (py - hipY) * Math.sin(L), hipY + px * Math.sin(L) + (py - hipY) * Math.cos(L)];
    o.load(g, { hands: hands.map(turn), shoulder: turn([0, shY]), head: [...turn([0.012 * s, headY]), hr], s });
  }
  g.restore();
}

/** Stride phase for a walker covering `distance` px with legs for a figure `s` tall. */
export const stride = (distance, s) => (distance / (0.62 * s)) * Math.PI;

// ---------------------------------------------------------------- machines

/**
 * A gear wheel at (x, y): `r` is its pitch radius, `teeth` its count, turned by `angle`; square
 * teeth, a hub and lightening holes cut out (`holes`). Gears that mesh share r / teeth.
 */
export function gear(S, x, y, r, teeth, angle, fill, { holes = 4, hub = 0.14, hole = 0.19 } = {}) {
  const g = S.g, p = TAU / teeth, d = Math.min(r * 0.3, (2.4 * r) / teeth);
  const rt = r + d / 2, rr = r - d / 2;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    const pts = [[rr, a - 0.5 * p], [rr, a - 0.27 * p], [rt, a - 0.18 * p], [rt, a + 0.18 * p], [rr, a + 0.27 * p]];
    pts.forEach(([rad, ang], k) => {
      const px = rad * Math.cos(ang), py = rad * Math.sin(ang);
      if (i === 0 && k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
  }
  g.closePath();
  if (hub > 0) disc(g, 0, 0, hub * r, true);
  for (let k = 0; k < holes; k++) {
    const a = (k * TAU) / holes + p / 2;
    disc(g, 0.56 * r * Math.cos(a), 0.56 * r * Math.sin(a), hole * r, true);
  }
  ink(S, fill);
  g.restore();
}
/**
 * The angle of a gear with `nb` teeth meshing with one of `na` teeth turned to `angleA`, its
 * centre in direction `phi` (radians) from the first one's: tooth into gap, turning the other way.
 */
export const mesh = (na, nb, angleA, phi) => phi + Math.PI + Math.PI / nb - (na / nb) * (angleA - phi);

/**
 * A lattice girder from (x0, y0) to (x1, y1), `depth` deep on the left of that direction:
 * two chords, end posts and a zigzag of diagonals, all one print.
 */
export function truss(S, x0, y0, x1, y1, depth, fill, { w = depth * 0.16 } = {}) {
  const g = S.g, len = Math.hypot(x1 - x0, y1 - y0);
  if (len <= 0) return;
  const n = Math.max(1, Math.round(len / (depth * 1.05))), step = len / n, D = -depth;
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  g.beginPath();
  g.rect(-w / 2, D - w / 2, len + w, depth + w);
  g.clip();
  g.beginPath();
  poly(g, barPts(-w / 2, 0, len + w / 2, 0, w));
  poly(g, barPts(-w / 2, D, len + w / 2, D, w));
  poly(g, barPts(0, w / 2, 0, D - w / 2, w));
  poly(g, barPts(len, w / 2, len, D - w / 2, w));
  for (let i = 0; i < n; i++) poly(g, barPts(i * step, i % 2 ? D : 0, (i + 1) * step, i % 2 ? 0 : D, w * 0.9));
  ink(S, fill);
  g.restore();
}

/**
 * A tower crane, side view: a lattice mast standing on (x, y), `h` tall, the jib reaching `jib`
 * px toward `dir` (-1 left, 1 right), the counter-jib with its weights behind, the cab, the
 * peak and its ties. The trolley runs out to `trolley` (0..1) along the jib; the hook hangs
 * `drop` px under it, swung by `swing` radians; `load(x, y)` draws what hangs from the hook,
 * in sheet coordinates. Returns the hook's position.
 */
export function crane(S, x, y, h, { jib = h * 0.9, counter = h * 0.32, dir = -1, trolley = 0.5, drop = h * 0.3, swing = 0, load = null, colour, cab, weight, mast } = {}) {
  const { C, u } = S;
  const col = colour ?? C.ink;
  const mw = mast ?? h * 0.07, jd = mw * 0.72, top = y - h;
  // the mast, standing on a black footing
  truss(S, x + mw / 2, y, x + mw / 2, top, mw, col);
  rect(S, x - mw * 0.9, y - mw * 0.32, mw * 1.8, mw * 0.32, col);
  // the jib and the counter-jib, their lower chords on the mast's top
  const jx = x + dir * jib, cx = x - dir * counter;
  if (dir < 0) truss(S, x + mw / 2, top - jd, jx, top - jd, jd, col);
  else truss(S, x - mw / 2, top, jx, top, jd, col);
  if (dir < 0) truss(S, x - mw / 2, top, cx, top, jd * 0.9, col);
  else truss(S, x + mw / 2, top - jd, cx, top - jd, jd * 0.9, col);
  // the peak and the ties
  const peak = top - jd - mw * 2.8;
  const g = S.g;
  g.beginPath();
  poly(g, [[x - mw / 2, top - jd], [x + mw / 2, top - jd], [x + mw * 0.12, peak], [x - mw * 0.12, peak]]);
  ink(S, col);
  const tie = Math.max(1.2, 0.3 * u);
  line(S, [[x, peak + mw * 0.1], [x + dir * jib * 0.72, top - jd]], tie, col);
  line(S, [[x, peak + mw * 0.1], [x - dir * counter * 0.95, top - jd]], tie, col);
  // the counterweights hang under the counter-jib's end
  const wx = x - dir * counter * 0.78;
  for (let k = 0; k < 3; k++) box(S, wx, top + mw * (0.42 + k * 0.62), mw * 1.25, mw * 0.56, weight ?? C.red);
  // the cab under the jib, beside the mast
  const cw = mw * 1.4, ch = mw * 1.15, cabX = x + dir * (mw / 2 + cw / 2);
  box(S, cabX, top + ch / 2, cw, ch, cab ?? C.yellow);
  rect(S, cabX + (dir < 0 ? -cw / 2 + cw * 0.12 : cw * 0.02), top + ch * 0.18, cw * 0.36, ch * 0.42, C.paper, { mottle: 0 });
  // the trolley, the cable and the hook
  const tx = x + dir * (mw * 2.2 + clamp(trolley) * (jib - mw * 3.2));
  box(S, tx, top + mw * 0.2, mw * 0.9, mw * 0.4, col);
  const hx = tx + Math.sin(swing) * drop, hy = top + mw * 0.4 + Math.cos(swing) * drop;
  line(S, [[tx - mw * 0.16, top + mw * 0.4], [hx - mw * 0.16, hy]], tie, col);
  line(S, [[tx + mw * 0.16, top + mw * 0.4], [hx + mw * 0.16, hy]], tie, col);
  box(S, hx, hy + mw * 0.22, mw * 0.62, mw * 0.44, col, { rot: swing });
  if (load) load(hx, hy + mw * 0.44);
  return [hx, hy + mw * 0.44];
}

// ---------------------------------------------------------------- buildings and things

/**
 * A house built from the primer: a yellow stair tower with a strip of glass, a red main block
 * with ribbon windows, a low black wing with the door, flat roofs as black slabs. Its left
 * foot on (x, y); `s` is one storey. `parts` brings each volume in from above (0 = not yet
 * there, 1 = in place): tower storeys t0–t2, main storeys m0–m1, the wing w; a part that is not
 * listed is in place. `lift` is how far a part falls from (px); `plinth` draws the base line.
 * Returns the house's width.
 */
export function house(S, x, y, s, { parts = {}, lift = s * 3, plinth = true } = {}) {
  const { C } = S;
  const k = id => (parts[id] ?? 1);
  const off = id => -(1 - k(id)) * lift;
  const show = id => k(id) > 0.001;
  const slab = s * 0.13, over = s * 0.09;
  // the wing: one storey, the door at its end
  if (show('w')) {
    const dy = off('w'), x0 = x + 5 * s, w = 2.3 * s;
    rect(S, x0, y - s + dy, w, s, C.ink);
    rect(S, x0 + 0.2 * s, y - 0.74 * s + dy, 1.25 * s, 0.36 * s, C.paper, { mottle: 0 });
    for (let m = 1; m < 3; m++) rect(S, x0 + 0.2 * s + m * 0.42 * s - 0.03 * s, y - 0.74 * s + dy, 0.06 * s, 0.36 * s, C.ink, { mottle: 0 });
    rect(S, x0 + 1.7 * s, y - 0.8 * s + dy, 0.42 * s, 0.8 * s, C.yellow);
    rect(S, x0 - over * 0.2, y - s - slab + dy, w + over * 1.2, slab, C.ink);
  }
  // the main block: two storeys of ribbon windows
  for (let f = 0; f < 2; f++) {
    const id = `m${f}`;
    if (!show(id)) continue;
    const dy = off(id), fy = y - f * s + dy;
    rect(S, x + s, fy - s, 4 * s, s, C.red);
    rect(S, x + 1.3 * s, fy - 0.76 * s, 3.4 * s, 0.4 * s, C.ink);
    for (let m = 1; m < 8; m++) rect(S, x + 1.3 * s + m * 0.425 * s - 0.025 * s, fy - 0.76 * s, 0.05 * s, 0.4 * s, C.paper, { mottle: 0 });
    if (f === 1) rect(S, x + s - over * 0.2, fy - s - slab, 4 * s + over * 1.2, slab, C.ink);
  }
  // the stair tower: three storeys and a strip of glass
  for (let f = 0; f < 3; f++) {
    const id = `t${f}`;
    if (!show(id)) continue;
    const dy = off(id), fy = y - f * s + dy;
    rect(S, x, fy - s, s, s, C.yellow);
    rect(S, x + 0.34 * s, fy - 0.9 * s, 0.32 * s, 0.8 * s, C.ink);
    rect(S, x + 0.34 * s, fy - 0.53 * s, 0.32 * s, 0.06 * s, C.yellow, { mottle: 0 });
    if (f === 2) rect(S, x - over, fy - s - slab, s + 2 * over, slab, C.ink);
  }
  if (plinth) rect(S, x - over, y, 7.3 * s + 2 * over, s * 0.09, C.ink);
  return 7.3 * s;
}

/**
 * A viaduct from x0 to x1: its deck's top at `top`, its piers down to `bottom`, round arches
 * `span` apart (counted from `origin`, so they travel with the layer), and a black rail on top.
 * Returns the rail's top.
 */
export function viaduct(S, x0, x1, top, bottom, span, fill, { origin = 0 } = {}) {
  const { g, C } = S;
  const d = Math.max(span * 0.16, (bottom - top) * 0.14), R = span * 0.36, spring = top + d + R;
  g.beginPath();
  poly(g, [[x0, top], [x1, top], [x1, bottom], [x0, bottom]]);
  const first = origin + Math.floor((x0 - origin) / span) * span - span / 2;
  for (let cx = first; cx < x1 + span; cx += span) {
    g.moveTo(cx + R, bottom + 1);
    g.lineTo(cx + R, spring);
    g.arc(cx, spring, R, 0, Math.PI, true);
    g.lineTo(cx - R, bottom + 1);
    g.closePath();
  }
  ink(S, fill);
  rect(S, x0, top - d * 0.22, x1 - x0, d * 0.22, C.ink);
  return top - d * 0.22;
}

/**
 * A steam train on a rail at height y, its front at x, heading `dir`; `s` is the loco's height
 * unit. The wheels and their coupling rod turn with `distance` travelled. Returns the
 * chimney's top in sheet coordinates (for the smoke).
 */
export function train(S, x, y, s, { distance = 0, dir = 1, cars = 2, body } = {}) {
  const { g, C } = S;
  const car = body ?? C.red;
  g.save();
  g.translate(x, y);
  if (dir < 0) g.scale(-1, 1);
  const wr = 0.2 * s, theta = distance / wr;
  // carriages, back to front
  for (let c = cars; c >= 1; c--) {
    const x1 = -2.3 * s - (c - 1) * 2.15 * s - 0.15 * s, x0 = x1 - 2 * s;
    rect(S, x1, -0.42 * s, 0.25 * s, 0.07 * s, C.ink);
    rect(S, x0, -1.0 * s, 2 * s, 0.7 * s, car);
    rect(S, x0 - 0.05 * s, -1.1 * s, 2.1 * s, 0.12 * s, C.ink);
    rect(S, x0, -.49*s, 2*s, .041*s, C.yellow);
    for (let w = 0; w < 4; w++) {
      const x = x0 + (.2 + w*.42)*s;
      rect(S, x, -.86*s, .28*s, .3*s, C.paper, { mottle: 0 });
      if ((w+c)%3 === 0) continue;
      const coat = w%2 ? C.blue : C.ink;
      semi(S,x+.14*s,-.56*s,.117*s,coat);
      circle(S,x+.145*s,-.731*s,.071*s,coat);
    }
    for (const bx of [x0 + 0.38 * s, x0 + 1.62 * s]) {
      rect(S, bx - 0.3 * s, -0.36 * s, 0.6 * s, 0.1 * s, C.ink);
      for (const sgn of [-1, 1]) {
        circle(S, bx + sgn * 0.17 * s, -0.13 * s, 0.13 * s, C.ink);
        circle(S, bx + sgn * 0.17 * s, -0.13 * s, 0.04 * s, C.paper, { mottle: 0 });
      }
    }
  }
  // the loco: cab, boiler, chimney, dome, cowcatcher
  rect(S, -2.25 * s, -0.36 * s, 2.15 * s, 0.1 * s, C.ink);
  rect(S, -2.2 * s, -1.08 * s, 0.75 * s, 0.75 * s, C.red);
  rect(S, -2.0 * s, -0.95 * s, 0.32 * s, 0.3 * s, C.paper, { mottle: 0 });
  rect(S, -2.3 * s, -1.18 * s, 0.95 * s, 0.12 * s, C.ink);
  rect(S, -1.45 * s, -0.82 * s, 1.3 * s, 0.48 * s, C.ink);
  rect(S, -0.55 * s, -1.12 * s, 0.2 * s, 0.32 * s, C.ink);
  rect(S, -0.62 * s, -1.18 * s, 0.34 * s, 0.08 * s, C.ink);
  semi(S, -0.98 * s, -0.82 * s, 0.13 * s, C.ink);
  rect(S, -0.16 * s, -0.78 * s, 0.05 * s, 0.4 * s, C.yellow);
  g.beginPath();
  poly(g, [[-0.15 * s, -0.3 * s], [0.12 * s, -0.02 * s], [-0.15 * s, -0.02 * s]]);
  ink(S, C.ink);
  // the driving wheels and the coupling rod
  const wheels = [-0.45, -0.92, -1.39].map(v => v * s);
  for (const cx of wheels) {
    circle(S, cx, -wr, wr, C.yellow);
    for (let j=0;j<4;j++) {
      const a = theta + j*Math.PI/2;
      bar(S,cx,-wr,cx + .85*wr*Math.cos(a),-wr+.85*wr*Math.sin(a),.12*wr,C.red);
    }
    circle(S, cx, -wr, wr * 0.3, C.ink);
  }
  const pin = cx => [cx + Math.cos(theta) * wr * 0.6, -wr + Math.sin(theta) * wr * 0.6];
  const [ax, ay] = pin(wheels[2]), [bx2, by2] = pin(wheels[0]);
  bar(S, ax - 0.04 * s, ay, bx2 + 0.04 * s, by2, 0.07 * s, C.ink);
  for (const cx of wheels) { const [px, py] = pin(cx); circle(S, px, py, 0.05 * s, C.ink); }
  g.restore();
  return [x + dir * -0.45 * s, y - 1.2 * s];
}

/**
 * Smoke as black rings out of a chimney: one every `every` seconds, rising and drifting behind,
 * growing, thinning to nothing. `source(t)` gives the chimney's [x, y] at time t; `drift` is
 * the ring's sideways travel per second.
 */
export function smoke(S, time, source, { every = 0.6, life = 2.4, size = 10, rise = 6, drift = 0 } = {}) {
  const first = Math.max(0, Math.floor((time - life) / every));
  for (let k = first; k * every <= time; k++) {
    const te = k * every, a = (time - te) / life;
    if (a < 0 || a > 1) continue;
    const [sx, sy] = source(te);
    const r = size * (0.4 + 0.9 * E.outCubic(a)), w = r * 0.5 * (1 - a) ** 0.8;
    if (w < 0.6) continue;
    ring(S, sx + drift * (time - te), sy - rise * size * E.outCubic(a) - r, r, w, S.C.ink);
  }
}

/** A construction barrier: a beam striped black and yellow on two black trestles. */
export function barrier(S, x, y, w, { h = w * 0.36 } = {}) {
  const { g, C } = S;
  const bh = w * 0.09, top = y - h;
  for (const lx of [x + w * 0.14, x + w * 0.86]) {
    bar(S, lx, top, lx - w * 0.09, y, w * 0.035, C.ink);
    bar(S, lx, top, lx + w * 0.09, y, w * 0.035, C.ink);
  }
  rect(S, x, top, w, bh, C.ink);
  g.save();
  g.beginPath();
  g.rect(x, top, w, bh);
  g.clip();
  g.beginPath();
  for (let sx = x - bh; sx < x + w + bh; sx += bh * 2) poly(g, [[sx, top + bh], [sx + bh, top + bh], [sx + 2 * bh, top], [sx + bh, top]]);
  ink(S, C.yellow);
  g.restore();
}

/**
 * Building blocks lying about, side by side on (x, y): a blue drum on its end, a red cube, a
 * yellow prism; `s` is the cube's side.
 */
export function blocks(S, x, y, s) {
  const { C } = S;
  circle(S, x + s * 0.5, y - s * 0.5, s * 0.5, C.blue);
  circle(S, x + s * 0.5, y - s * 0.5, s * 0.13, C.ink);
  rect(S, x + s * 1.08, y - s, s, s, C.red);
  triangle(S, x + s * 2.7, y - s * 0.29, s, C.yellow, { rot: 0 });
}

// ---------------------------------------------------------------- the place

/**
 * The building site, fully dressed, inside `box` ({x, y, w, h}). Far: a low sun and a blue
 * viaduct with a steam train crossing; middle: the house going up block by block beside a
 * tower crane that lowers the tower's last storey into place, people at work around it; near:
 * the black ground and building blocks lying in front. `pan` (px) moves the camera to the
 * right; near things travel more than far ones. `build` is when the house's volumes come in
 * (s); `hoist` is [lowering starts, storey lands] (s).
 */
export function site(S, box, { time = 0, pan = 0, build = 0.25, hoist = [1.8, 4.2] } = {}) {
  const { C, u } = S;
  const { x: bx, y: by, w: bw, h: bh } = box;
  const a = bw / bh, wide = a > 1.4, tall = a < 0.9;
  const far = -pan * 0.12, mid = -pan * 0.45, near = -pan;
  const pick = (w, t, q) => (wide ? w : tall ? t : q);

  // proportions per format
  const s = bh * pick(0.1, 0.066, 0.088);
  const ground = by + bh * pick(0.82, 0.86, 0.84);
  const deck = by + bh * pick(0.5, 0.6, 0.54);
  const houseX = bx + bw * pick(0.13, 0.07, 0.09) + mid;
  const craneX = houseX + 7.3 * s + s * pick(2.6, 1.2, 1.6);
  const top = by + bh * pick(0.37, 0.1, 0.22), craneH = ground - top;
  const mw = craneH * pick(0.07, 0.05, 0.065);

  // the sun, low behind the viaduct
  const sunR = bh * pick(0.2, 0.16, 0.2);
  circle(S, bx + bw * pick(0.82, 0.5, 0.8) + far * 0.5, by + bh * pick(0.47, 0.36, 0.44), sunR, C.yellow);

  // the viaduct, and the train crossing it with its smoke
  const span = bh * pick(0.16, 0.12, 0.16);
  const railTop = viaduct(S, bx - span, bx + bw + span, deck, ground, span, C.blue, { origin: bx + far });
  const tS = bh * pick(0.062, 0.042, 0.06);
  const speed = bw * pick(0.05, 0.06, 0.05);
  const tx = t => bx + bw * pick(0.2, 0.3, 0.25) + speed * t + far;
  train(S, tx(time), railTop, tS, { distance: speed * time, cars: 3 });
  smoke(S, time, t => [tx(t) - 0.45 * tS, railTop - 1.2 * tS], { every: 0.6, life: 1.8, size: tS * 0.3, rise: 3.2, drift: -speed * 0.06 });

  // the ground everything stands on
  rect(S, bx, ground, bw, by + bh - ground, C.ink);

  // the house goes up block by block; the crane brings the tower's last storey: the trolley
  // runs out over the tower, the storey is lowered onto it and lands, the empty hook goes up
  const [h0, h1] = hoist;
  const landed = time >= h1;
  const beat = 0.15;
  const parts = {
    w: ramp(time, build, 0.45, E.outCubic), m0: ramp(time, build + beat, 0.45, E.outCubic), m1: ramp(time, build + 2 * beat, 0.45, E.outCubic),
    t0: ramp(time, build + 3 * beat, 0.45, E.outCubic), t1: ramp(time, build + 4 * beat, 0.45, E.outCubic), t2: landed ? 1 : 0,
  };
  house(S, houseX, ground, s, { parts, lift: ground - by + s });
  const slab = s * 0.13, sling = s * 0.34;
  const targetX = houseX + s / 2, jib = craneX - targetX + s * 1.3;
  const tAt = hx => (craneX - hx - mw * 2.2) / (jib - mw * 3.2);
  const run = ramp(time, 0, h0, E.inOutSine);
  const lower = ramp(time, h0, h1 - h0, E.inOutSine);
  const dropUp = s * 1.2;
  const dropDown = ground - 3 * s - slab - sling - top - mw * 0.84;
  const drop = landed ? lerp(dropDown, dropUp * 0.7, ramp(time, h1 + 0.35, 1.3, E.inOutSine)) : lerp(dropUp, dropDown, lower);
  const swing = landed ? 0 : Math.sin(time * 2.2) * 0.035 * (1 - lower) * ramp(time, 0.2, 0.8, E.linear);
  crane(S, craneX, ground, craneH, {
    jib, counter: craneH * pick(0.36, 0.2, 0.3), dir: -1, trolley: lerp(tAt(craneX - jib * 0.4), tAt(targetX), run), drop, swing, mast: mw,
    load: landed ? null : (hx, hy) => {
      const lx = hx - s / 2, tie = Math.max(1.2, 0.25 * u);
      line(S, [[hx, hy], [lx + s * 0.08, hy + sling]], tie, C.ink);
      line(S, [[hx, hy], [lx + s * 0.92, hy + sling]], tie, C.ink);
      house(S, lx, hy + sling + slab + 3 * s, s, { parts: { w: 0, m0: 0, m1: 0, t0: 0, t1: 0, t2: 1 }, plinth: false });
    },
  });

  // people at work, at the house's scale
  const fs = s * 0.95;
  // the foreman beside the house points up at the storey on the hook
  figure(S, houseX - s * 0.95, ground, fs, {
    body: C.red, torso: 'square', arms: [0.1, 2.45 + 0.06 * Math.sin(time * 1.6)], elbows: [0.12, 0.05], legs: [0.14, -0.12],
  });
  // one carries a red panel over the head, walking right past the crane's foot
  const v1 = s * 0.75;
  figure(S, houseX + 7.3 * s + s * 0.5 + v1 * time, ground, fs, {
    walk: stride(v1 * time, fs), body: C.blue, torso: 'circle', arms: [-2.6, -2.75], elbows: [-0.5, -0.4],
    load: (g, { hands, s: ss }) => rect(S, hands[1][0] - 0.4 * ss, hands[1][1] - 0.18 * ss, 0.8 * ss, 0.18 * ss, C.red),
  });
  // one pushes a barrow of blocks, walking left
  const v2 = s * 0.55;
  figure(S, bx + bw * pick(0.96, 0.95, 0.97) + mid - v2 * time, ground, fs, {
    dir: -1, walk: stride(v2 * time, fs), body: C.yellow, torso: 'triangle', lean: 0.22, arms: [0.95, 0.85], elbows: [0.05, 0.05],
    load: (g, { hands, s: ss }) => {
      const [hx, hy] = hands[1], wx = hx + 0.52 * ss, wy = -0.08 * ss;
      bar(S, hx - 0.03 * ss, hy, wx - 0.02 * ss, wy - 0.14 * ss, 0.05 * ss, C.ink);
      g.beginPath();
      poly(g, [[hx + 0.16 * ss, hy - 0.14 * ss], [wx + 0.26 * ss, hy - 0.14 * ss], [wx + 0.08 * ss, wy - 0.1 * ss], [hx + 0.26 * ss, wy - 0.1 * ss]]);
      ink(S, C.red);
      rect(S, hx + 0.3 * ss, hy - 0.32 * ss, 0.18 * ss, 0.18 * ss, C.blue);
      circle(S, wx, wy, 0.08 * ss, C.ink);
      circle(S, wx, wy, 0.028 * ss, C.paper, { mottle: 0 });
    },
  });
  barrier(S, craneX + mw * 1.6, ground, s * 1.4);

  // near: building blocks lying in front, cut by the frame
  const bs = bh * pick(0.15, 0.1, 0.14);
  blocks(S, bx + bw * pick(0.76, 0.5, 0.66) + near, by + bh + bs * 0.3, bs);
  return { s, ground, craneX, houseX };
}
