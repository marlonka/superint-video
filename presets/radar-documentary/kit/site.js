// The station: a dish of our own on a concrete tower (a tripod holds the subreflector over a
// Cassegrain feed, a truss of radial ribs carries the panels), its control house, floodlights,
// fence, power line, shrubs and the hills, built once with geo.js for the night renderer; then per
// frame the dish's pointing, the lamps, the lightning and the shots. Not a copy of any real dish.
import { M, v3, lin, hash, hash2, fbm, clamp, mix, smooth, PI, TAU } from './m.js';
import { Geo, F } from './geo.js';
import { Night } from './night.js';

export const DISH = { R: 17, f: 11.9, axle: 26.5, head: 17.3, vertex: 2.0, legs: 3 };
const surf = r => DISH.vertex + r * r / (4 * DISH.f);
const surfN = r => v3.norm([-r / (2 * DISH.f), 1, 0]); // in the (r, y) plane, rotated per spoke

const MAT = {
  concrete: { c: '#8b8d8a', r: .93, m: 0, e: 0, f: 0 },
  paint: { c: '#d7dad6', r: .5, m: 0, e: 0, f: 0 },
  truss: { c: '#b9bcb8', r: .62, m: 0, e: 0, f: 0 },
  steel: { c: '#3b3f43', r: .45, m: .6, e: 0, f: 0 },
  apron: { c: '#3e403f', r: .35, m: 0, e: 0, f: F.WET },
  asphalt: { c: '#17181a', r: .3, m: 0, e: 0, f: F.WET },
  grass: { c: '#1a2016', r: .9, m: 0, e: 0, f: F.GRASS | F.WET },
  wall: { c: '#6a675f', r: .92, m: 0, e: 0, f: 0 },
  roof: { c: '#26272a', r: .8, m: 0, e: 0, f: 0 },
  warm: { c: '#ffcf8a', r: .4, m: 0, e: 2.4, f: F.LAMP },
  cool: { c: '#cfe6ff', r: .4, m: 0, e: 1.7, f: F.LAMP },
  dark: { c: '#0c0d0f', r: .5, m: 0, e: 0, f: 0 },
  housing: { c: '#25272a', r: .5, m: .3, e: 0, f: 0 },
  lens: { c: '#ffb468', r: .2, m: 0, e: 9, f: F.LAMP },
  hill: { c: '#0b0d0c', r: 1, m: 0, e: 0, f: F.GRASS },
  pole: { c: '#2a2620', r: .9, m: 0, e: 0, f: 0 },
};
const use = (g, k) => g.s({ ...MAT[k], flat: true });

// ------------------------------------------------------------------ geometry

function buildDish() {
  const g = new Geo(), R = DISH.R, rings = [0, 1.9, 3.7, 5.6, 7.6, 9.7, 11.9, 14.3, 17], spokes = 72;
  // the reflector: panels with a hand's breadth of gap, normals from the paraboloid
  use(g, 'paint'); g.s({ flat: false });
  for (let i = 1; i < rings.length - 1 + 1; i++) {
    if (i === 0) continue;
    const r0 = Math.max(rings[i - 1], 1.9), r1 = rings[i];
    if (r1 <= 1.9) continue;
    const n = i < 3 ? spokes / 2 : spokes;
    for (let j = 0; j < n; j++) {
      const gapA = .035 / ((r0 + r1) / 2), a0 = j / n * TAU + gapA, a1 = (j + 1) / n * TAU - gapA;
      const ra = r0 + .04, rb = r1 - .04;
      const P = (r, a) => [Math.cos(a) * r, surf(r), Math.sin(a) * r];
      const N = (r, a) => { const nn = surfN(r); return [nn[0] * Math.cos(a), nn[1], nn[0] * Math.sin(a)]; };
      const sub = 2, ids = [];
      for (let u = 0; u <= sub; u++) for (let v = 0; v <= sub; v++) {
        const r = mix(ra, rb, u / sub), a = mix(a0, a1, v / sub);
        ids.push(g.v(P(r, a), N(r, a), .92 + .08 * hash(i * 97 + j)));
      }
      for (let u = 0; u < sub; u++) for (let v = 0; v < sub; v++) {
        const k = u * (sub + 1) + v;
        g.quad(ids[k], ids[k + 1], ids[k + sub + 2], ids[k + sub + 1]);
      }
    }
  }
  use(g, 'truss');
  // hub and feed horn
  g.at([0, DISH.vertex - 1.6, 0], () => g.cyl(1.9, 2.2, 24));
  g.at([0, DISH.vertex + .6, 0], () => g.lathe([[1.25, 0], [1.1, .9], [.55, 3.2], [.35, 3.5], [0, 3.5]], 24));
  // the truss behind the panels: radial ribs (top and bottom chords, posts, diagonals) and hoops
  use(g, 'truss');
  const ribs = 24, depth = r => 3.3 - 2.3 * (r / R);
  const rib = r => [r, surf(r) - .18], bot = r => [r, surf(r) - .18 - depth(r)];
  const pt = (rz, a) => [Math.cos(a) * rz[0], rz[1], Math.sin(a) * rz[0]];
  for (let k = 0; k < ribs; k++) {
    const a = k / ribs * TAU + PI / ribs;
    const st = [2.2, 4.4, 6.6, 8.8, 11, 13.2, 15.4, 16.8];
    const top = st.map(r => pt(rib(r), a)), low = st.map(r => pt(bot(r), a));
    g.tube(top, .09, 4); g.tube(low, .13, 4);
    for (let i = 0; i < st.length; i++) g.tube([top[i], low[i]], .07, 4);
    for (let i = 0; i < st.length - 1; i++) g.tube(i % 2 ? [top[i], low[i + 1]] : [low[i], top[i + 1]], .06, 4);
  }
  for (const r of [6.6, 11, 15.4]) {
    const n = 48, ring = [], ring2 = [];
    for (let i = 0; i <= n; i++) { const a = i / n * TAU; ring.push(pt(bot(r), a)); ring2.push(pt(rib(r), a)); }
    g.tube(ring, .1, 4); g.tube(ring2, .06, 4);
  }
  // the cradle: two triangles from the axle's ends into the truss, and a counterweight arm
  use(g, 'paint');
  for (const s of [-1, 1]) {
    const ax = [s * 5.2, 0, 0];
    for (const a of [-.9, -.35, .35, .9]) g.tube([ax, pt(bot(6.6), a + (s < 0 ? PI : 0))], .32, 6);
    g.tube([ax, pt(bot(2.2), s < 0 ? PI : 0)], .4, 6);
    g.at(ax, () => g.cyl(.9, .6, 16));
  }
  g.at([0, 0, 0], [0, 0, PI / 2], () => g.at([0, -5.4, 0], () => g.cyl(.45, 10.8, 12)));
  use(g, 'steel');
  g.tube([[0, -.6, 0], [0, -3.6, 4.2]], .35, 6);
  g.at([0, -4.6, 4.6], [.6, 0, 0], () => g.box(4.2, 2.2, 2.8));
  // the tripod and the subreflector with its housing
  use(g, 'paint');
  const apex = [0, DISH.vertex + DISH.f - 1.2, 0];
  for (let k = 0; k < DISH.legs; k++) {
    const a = k / DISH.legs * TAU + PI / 2;
    const foot = [Math.cos(a) * (R - .6), surf(R - .6) + .1, Math.sin(a) * (R - .6)];
    const top = v3.add(apex, [Math.cos(a) * 1.2, .5, Math.sin(a) * 1.2]);
    g.tube([foot, top], .32, 6);
    g.tube([foot, v3.mix(foot, top, .5), top].map((p, i) => v3.add(p, [0, i === 1 ? -.35 : 0, 0])), .12, 4);
  }
  g.at(apex, () => g.lathe([[0, -.35], [1.0, -.25], [1.75, 0], [1.75, .25], [1.3, .9], [1.2, 2.3], [0, 2.6]], 28));
  use(g, 'steel');
  g.at(v3.add(apex, [0, 2.6, 0]), () => g.cyl(.18, .5, 8));
  return g;
}

function buildHead() {
  const g = new Geo();
  use(g, 'steel');
  g.at([0, 0, 0], () => g.cyl(6.7, .9, 48));
  use(g, 'paint');
  g.at([0, .9, 0], () => g.block(11.5, 4.2, 8.4));
  // the cabin's little window and a ladder cage hint
  use(g, 'warm');
  g.at([0, 3.0, 4.22], () => g.box(1.4, .7, .05));
  use(g, 'paint');
  for (const s of [-1, 1]) {
    g.at([s * 5.2, 5.1, 0], () => g.block(1.5, DISH.axle - DISH.head - 5.1 + .4, 3.4));
    g.at([s * 5.2, DISH.axle - DISH.head, 0], [0, 0, PI / 2], () => g.at([0, -.9, 0], () => g.cyl(1.25, 1.8, 20)));
  }
  use(g, 'steel');
  g.at([0, 5.1, -3.9], () => g.block(9.5, .25, .9));
  return g;
}

function buildGround(seed) {
  const g = new Geo();
  // turf to the hills, a little relief so the lamps graze it
  use(g, 'grass');
  const n = 64, ext = 1800;
  const hgt = (x, z) => { const r = Math.hypot(x, z); return r < 30 ? 0 : (fbm(x * .006 + seed, z * .006, 4) - .45) * 2.2 * smooth(30, 120, r); };
  const P = (i, j) => { const u = i / n * 2 - 1, v = j / n * 2 - 1; const x = Math.sign(u) * u * u * ext, z = Math.sign(v) * v * v * ext; return [x, hgt(x, z) - .02, z]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.rect(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j));
  // the apron round the tower and the road to the control house
  use(g, 'apron');
  g.at([0, .02, 0], () => g.lathe([[0, 0], [21, 0]], 64));
  use(g, 'asphalt');
  const road = [[-150, 260], [-80, 150], [-46, 92], [-28, 52], [-14, 24], [-6, 12]];
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1], d = v3.norm([bx - ax, 0, bz - az]), s = [-d[2] * 3, 0, d[0] * 3];
    g.rect([ax - s[0], .03, az - s[2]], [ax + s[0], .03, az + s[2]], [bx + s[0], .03, bz + s[2]], [bx - s[0], .03, bz - s[2]]);
  }
  return g;
}

function buildTower() {
  const g = new Geo();
  use(g, 'concrete'); g.s({ flat: false });
  const prof = [[9.6, 0], [9.6, .7], [7.3, .7], [7.0, 6], [6.6, 14], [6.35, DISH.head], [0, DISH.head]];
  // a lathe with smooth sides: normals from the profile
  const n = 56;
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const nr = v3.norm([y1 - y0, -(r1 - r0), 0]);
    for (let j = 0; j < n; j++) {
      const a0 = j / n * TAU, a1 = (j + 1) / n * TAU;
      const V = (r, y, a) => g.v([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * nr[0], nr[1], Math.cos(a) * nr[0]]);
      if (r1 < 1e-6) g.tri(V(r0, y0, a0), V(r0, y0, a1), g.v([0, y1, 0], [0, 1, 0]));
      else g.quad(V(r0, y0, a0), V(r0, y0, a1), V(r1, y1, a1), V(r1, y1, a0));
    }
  }
  // a band of small windows, a few lit; the door with its lamp
  for (let j = 0; j < 14; j++) {
    const a = j / 14 * TAU + .2, lit = hash(j * 7.3) > .55;
    use(g, lit ? (hash(j) > .5 ? 'warm' : 'cool') : 'dark');
    g.at([Math.sin(a) * 6.74, 12.2, Math.cos(a) * 6.74], [0, a, 0], () => g.box(.9, 1.3, .08));
  }
  use(g, 'dark');
  g.at([0, .7, 7.32], () => g.block(1.8, 2.6, .12));
  use(g, 'warm');
  g.at([0, 3.7, 7.3], () => g.box(.5, .25, .2));
  return g;
}

function buildHouse() {
  const g = new Geo();
  use(g, 'wall');
  g.block(22, 4.6, 10);
  use(g, 'roof');
  g.at([0, 4.6, 0], () => g.block(22.6, .5, 10.6));
  // windows: a row on the long side, lit as an office at night, one dark
  for (let i = 0; i < 8; i++) {
    const lit = i !== 2 && i !== 6;
    use(g, lit ? (i < 4 ? 'cool' : 'warm') : 'dark');
    g.at([-9 + i * 2.55, 2.6, 5.03], () => g.box(1.5, 1.2, .06));
  }
  use(g, 'dark');
  g.at([8.2, 0, 5.02], () => g.block(1.4, 2.4, .08));
  use(g, 'warm');
  g.at([8.2, 2.9, 5.15], () => g.box(.45, .2, .3));
  // roof plant: two small dishes, a box, a mast with its lamp
  use(g, 'paint');
  for (const x of [-6, -2.5]) {
    g.at([x, 5.1, 1], () => { g.cyl(.12, 1.2, 8); g.at([0, 1.3, 0], [-.7, .4, 0], () => g.lathe([[0, 0], [.8, .22], [1.05, .45]], 16)); });
  }
  use(g, 'housing');
  g.at([5, 5.1, -2], () => g.block(3, 1.3, 2));
  use(g, 'steel');
  const mh = 14;
  for (const [dx, dz] of [[-.4, -.4], [.4, -.4], [0, .4]]) g.tube([[9 + dx, 5.1, -3 + dz], [9 + dx * .25, 5.1 + mh, -3 + dz * .25]], .05, 4);
  for (let k = 1; k < 9; k++) {
    const y = 5.1 + k * mh / 9, s = 1 - k / 9 * .75;
    g.tube([[9 - .4 * s, y, -3 - .4 * s], [9 + .4 * s, y, -3 - .4 * s], [9, y, -3 + .4 * s], [9 - .4 * s, y, -3 - .4 * s]], .03, 3);
  }
  return g;
}

function buildPlant(seed) {
  const g = new Geo();
  // floodlights on short stands round the tower (aimed per frame by the light, not the housing)
  use(g, 'housing');
  for (const f of FLOODS) {
    g.at([f.x, 0, f.z], [0, f.yaw, 0], () => {
      g.tube([[0, 0, 0], [0, 1.1, 0]], .08, 6);
      g.at([0, 1.25, 0], [-.9, 0, 0], () => { g.box(1.1, .5, .7); use(g, 'lens'); g.at([0, .26, 0], () => g.box(.95, .03, .55)); use(g, 'housing'); });
    });
  }
  // the fence: posts on an arc and two wires
  use(g, 'pole');
  const fence = [];
  for (let a = 1.3; a <= 4.1; a += .04) fence.push([Math.sin(a) * 72, Math.cos(a) * 72]);
  for (const [x, z] of fence) g.tube([[x, 0, z], [x, 2.1, z]], .06, 4);
  g.tube(fence.map(([x, z]) => [x, 1.9, z]), .012, 3); g.tube(fence.map(([x, z]) => [x, 1.1, z]), .012, 3);
  // a power line walking off to the horizon
  for (let i = 0; i < 16; i++) {
    const x = 60 + i * 48, z = 40 + i * 9, h = 9;
    g.tube([[x, 0, z], [x, h, z]], .14, 5);
    g.tube([[x - .15, h - .6, z - 1.6], [x + .15, h - .6, z + 1.6]], .07, 4);
  }
  for (const off of [-1.5, 1.5]) {
    const pts = [];
    for (let i = 0; i < 15; i++) for (let k = 0; k <= 6; k++) {
      const u = k / 6, x = 60 + (i + u) * 48, z = 40 + (i + u) * 9 + off;
      pts.push([x, 8.4 - Math.sin(u * PI) * 1.1, z]);
    }
    g.tube(pts, .025, 3);
  }
  // shrubs and stones in the turf, never on the apron or the road
  g.s({ ...MAT.grass, c: '#121710', flat: true });
  for (let i = 0; i < 140; i++) {
    const a = hash(i * 3.1 + seed) * TAU, r = 26 + Math.pow(hash(i * 5.7 + seed), .7) * 140;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.abs(x - (-6 - (z - 12) * .55)) < 10 && z > 8) continue;
    const s = .5 + hash(i * 1.7) * 1.3;
    g.at([x, 0, z], [0, hash(i) * 3, 0], () => g.ico(s, 0, [1.3, .55, 1.1]));
  }
  // the hills: a dark ring of ridges kilometres away
  use(g, 'hill');
  const n = 220, r0 = 2600, r1 = 3600;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = (i + 1) / n * TAU;
    const h = a => 40 + 150 * Math.pow(fbm(Math.cos(a) * 3 + seed, Math.sin(a) * 3, 5), 2.2) * (1 + .6 * Math.sin(a * 3 + 1));
    const A = [Math.sin(a0) * r0, 0, Math.cos(a0) * r0], B = [Math.sin(a1) * r0, 0, Math.cos(a1) * r0];
    const C = [Math.sin(a1) * r1, h(a1), Math.cos(a1) * r1], D = [Math.sin(a0) * r1, h(a0), Math.cos(a0) * r1];
    g.rect(A, B, C, D);
    g.rect(D, C, [C[0] * 1.3, 0, C[2] * 1.3], [D[0] * 1.3, 0, D[2] * 1.3]);
  }
  return g;
}

// floodlights round the tower: position and yaw of the housing
const FLOODS = [{ x: -21, z: 12, yaw: -1.05 }, { x: 19, z: 15, yaw: .9 }, { x: 3, z: -24, yaw: 3.0 }];

// ------------------------------------------------------------------ the station

/**
 * Builds the station in a Night renderer on `canvas`. Returns { N, frame(state) } where frame sets the
 * dish's pointing, lamps, lightning and camera for one moment and renders it.
 */
export function makeStation(canvas, w, h, { seed = 3 } = {}) {
  const N = new Night(canvas, w, h);
  N.mesh(buildGround(seed), { cast: true });
  const tower = N.mesh(buildTower());
  const house = N.mesh(buildHouse()); house.model = M.trs([40, 0, 18], [0, -.42, 0]);
  N.mesh(buildPlant(seed));
  const head = N.mesh(buildHead()), dish = N.mesh(buildDish());
  const station = { N, tower, house, head, dish };
  station.frame = s => frameStation(station, s);
  return station;
}

/** The dish's matrices for a pointing (azimuth A towards world (sin A, 0, cos A), elevation el, radians). */
export function pointing(A, el) {
  const head = M.mul(M.T(0, DISH.head, 0), M.RY(A + PI));
  const dish = M.mul(head, M.mul(M.T(0, DISH.axle - DISH.head, 0), M.RX(-(PI / 2 - el))));
  return { head, dish };
}

/**
 * A lightning bolt from the cloud base to the ground (or along the base when `ground` is false):
 * polylines with widths and brightness, the main channel and its branches, seeded.
 */
export function bolt(seed, from, to, { branches = 9, jag = .13, w = 2.4 } = {}) {
  const rnd = k => hash(seed * 31.7 + k * 7.13);
  const main = [from, to];
  // midpoint displacement
  let pts = main;
  for (let lvl = 0; lvl < 7; lvl++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = v3.len(v3.sub(b, a));
      const m = v3.mix(a, b, .5), k = lvl * 100 + i;
      out.push([m[0] + (rnd(k) - .5) * len * jag * 2, m[1] + (rnd(k + .5) - .5) * len * jag * .6, m[2] + (rnd(k + .25) - .5) * len * jag * 2], b);
    }
    pts = out;
  }
  const lines = [{ pts, w: pts.map((_, i) => w * (1 - i / pts.length * .5)), k: pts.map(() => 1), col: [1, 1, 1] }];
  for (let b = 0; b < branches; b++) {
    const i0 = Math.floor((.1 + rnd(900 + b) * .55) * pts.length);
    let p = pts[i0], dir = v3.norm([rnd(910 + b) - .5, -.55 - rnd(920 + b) * .5, rnd(930 + b) - .5]);
    const br = [p], len = v3.len(v3.sub(to, from)) * (.12 + rnd(940 + b) * .25), steps = 14;
    for (let s = 0; s < steps; s++) {
      dir = v3.norm(v3.add(dir, [(rnd(b * 50 + s) - .5) * .9, (rnd(b * 50 + s + .3) - .5) * .3, (rnd(b * 50 + s + .6) - .5) * .9]));
      p = v3.add(p, v3.mul(dir, len / steps)); br.push(p);
    }
    const kb = .25 + .4 * rnd(950 + b);
    lines.push({ pts: br, w: br.map((_, i) => w * .5 * (1 - i / br.length * .8)), k: br.map((_, i) => kb * (1 - i / br.length * .85)), col: [1, 1, 1] });
  }
  return lines;
}

/**
 * The envelope of the flashes at `time` for strike times `at` (seconds): each strike is one smooth
 * pulse (rise 40 ms, fall ~0.3 s), never a flicker; strikes closer than 1.5 s apart are dropped.
 */
export function strikes(at, time) {
  let k = 0, last = -1e9, which = -1;
  at.forEach((t0, i) => {
    if (t0 - last < 1.5) return; last = t0;
    const d = time - t0;
    if (d < -.04 || d > 1.2) return;
    const e = d < 0 ? (d + .04) / .04 : Math.exp(-d / .2) * (1 - smooth(.6, 1.2, d));
    if (e > k) { k = e; which = i; }
  });
  return { k, which };
}

function frameStation(st, s) {
  const N = st.N, t = s.time;
  const { head, dish } = pointing(s.az, s.el);
  st.head.model = head; st.dish.model = dish;
  // lamps: three floodlights aimed at the dish, door and house lamps, the red lamps up top
  const aim = M.point(dish, [0, 1.2, 0]);
  const lamps = [];
  const sodium = lin('#ffa04a'), red = lin('#ff2414'), warm = lin('#ffc27e');
  for (const f of FLOODS) {
    const pos = [f.x, 1.5, f.z], dir = v3.norm(v3.sub(aim, pos));
    lamps.push({ pos, color: sodium, power: 1300 * s.power, range: 95, dir, inner: .16, outer: .4, glare: .12 });
  }
  lamps.push({ pos: [0, 3.7, 7.6], color: warm, power: 18 * s.power, range: 22, glare: 9 });
  const door = M.point(st.house.model, [8.2, 2.9, 5.6]);
  lamps.push({ pos: door, color: warm, power: 14 * s.power, range: 20, glare: 9 });
  // the red lamps: steady at the subreflector, slow fade on the mast (aviation lights)
  const top = M.point(dish, [0, DISH.vertex + DISH.f - 1.2 + 3.2, 0]);
  const mast = M.point(st.house.model, [9, 5.1 + 14.3, -3]);
  const blink = .35 + .65 * Math.pow(.5 + .5 * Math.cos(t * PI * .9), 3);
  lamps.push({ pos: top, color: red, power: 6, range: 18, glare: 14 });
  lamps.push({ pos: mast, color: red, power: 3 * blink, range: 12, glare: 10 * blink });
  N.lamps = lamps;
  N.power = s.power;
  N.beams = FLOODS.map((f, i) => ({ apex: [f.x, 1.55, f.z], axis: lamps[i].dir, angle: .2, len: v3.len(v3.sub(aim, [f.x, 1.5, f.z])) * 1.05, col: v3.mul(sodium, .9 * s.power), k: .5 * (s.beams ?? 1) }));
  // flares on the lamps that face us
  const fl = [];
  const pushF = (p, c, size, k) => fl.push([p[0], p[1], p[2], size, c[0], c[1], c[2], k]);
  for (let i = 0; i < 3; i++) pushF([FLOODS[i].x, 1.6, FLOODS[i].z], sodium, 1.7, 1.5 * s.power);
  pushF(lamps[3].pos, warm, 1.1, 1.3 * s.power); pushF(door, warm, 1.1, 1.2 * s.power);
  pushF(top, red, 1.5, 2.2); pushF(mast, red, 1.4, 1.8 * blink);
  // far town lights on the horizon
  for (let i = 0; i < 40; i++) {
    const a = 2.05 + hash(i * 1.37) * .55, r = 2300 + hash(i * 2.1) * 400;
    pushF([Math.sin(a) * r, 3 + hash(i) * 8, Math.cos(a) * r], warm, 14 + hash(i * 3) * 10, .5 + hash(i * 9) * .8);
  }
  N.sprites = fl;
  // lightning
  const f = strikes(s.strikes ?? [], t);
  N.flash.k = f.k * (s.flashK ?? 1);
  N.ribbons = [];
  if (f.which >= 0 && f.k > .01) {
    const b = (s.bolts ?? [])[f.which] ?? { from: [-1800, 900, -2600], to: [-1500, 0, -2400] };
    N.flash.pos = b.from;
    N.flash.dir = v3.norm(v3.sub(b.from, [0, 0, 0]));
    N.ribbons = bolt(b.seed ?? f.which + 1, b.from, b.to, { w: b.w ?? 2.4 }).map(l => ({ ...l, col: v3.mul([.75, .82, 1], 80 * f.k) }));
  }
  N.sky.glowAt = [0, 0];
  N.sky.stars = s.stars ?? .5; N.sky.cover = s.cover ?? .66;
  N.rain.amount = s.rain ?? 1;
  N.camera = { ...N.camera, ...s.cam };
  N.render(t, { seed: Math.floor(t * 30), ...(s.grade || {}) });
  return { dish, head, top };
}

export { lin, v3, M, hash, hash2, clamp, mix, smooth, PI, TAU };
