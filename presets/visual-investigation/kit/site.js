// The site of the event: an invented town square, built in code in metres (x east, z south, y up).
// A paved square with lindens, lamps, a fountain, a kiosk with a utility cabinet beside it and a
// tram stop; a ring road with parked and passing cars; rows of four- to six-storey houses with
// shops at their feet, side streets leading away between blocks further back. People walk their
// own paths across it; at the event (t = 0, a flash and a bang at the cabinet by default) they
// stop, turn to it and the nearest walk away, sparks fly and smoke rises. Every state is a pure
// function of the world time t (seconds from the event) and the site's seed. The same layout
// feeds the overhead plan (plan.js), so the map and the footage always agree.
import { Geo } from './geo.js';
import { M, v3, lin, clamp, mix, rng, hash, wobble, TAU, smooth } from './m.js';

// ---------------------------------------------------------------- layout

const SQ = { x: 28, z: 21 };                 // the square's half sizes
const ROAD = 8, WALK = 4;                    // carriageway and pavement widths
const FRONT = { x: SQ.x + ROAD + WALK, z: SQ.z + ROAD + WALK }; // 40, 33: where the houses start
const DEPTH = 12;                            // depth of the front houses
// openings in the rows of houses: side streets, [from, to] along the row
const GAPS = { n: [[-5, 5]], s: [[-30, -22]], w: [[7, 15]], e: [[-6, 4]] };

/** Where things stand: the event's cabinet, the kiosk, the fountain, the stop. */
export const SPOTS = {
  cabinet: [11.6, 0, 4.6], kiosk: [8.6, 0, 3.2], fountain: [-12, 0, -5], stop: [15, 0, 19.2],
  corner: [-24, 0, -18], tree: [24, 0, -8],
};

/** The light of an hour of the day: the sun, the sky, fog, how much of the town is lit. */
export function hourLight(hour) {
  const h = ((hour % 24) + 24) % 24;
  // the sun's elevation from a simple day curve: up at 6.5, highest at 13.5, down at 20.5
  const el = Math.sin(((h - 6.5) / 14) * Math.PI) * .9;
  const az = ((h - 13.5) / 12) * Math.PI;
  const sun = v3.norm([Math.sin(az) * Math.cos(el), Math.max(el, .02), -Math.cos(az) * Math.cos(el) * .6 + .25]);
  const up = clamp(el * 4 + .1);
  const night = clamp(-el * 5 + .1);
  const mixc = (a, b, t) => v3.mix(lin(a), lin(b), t);
  const sunCol = v3.mul(mixc('#ffc48a', '#fff4e6', clamp(el * 2.2)), 3.2 * up);
  let top = mixc('#4f7bb5', '#2f5d9c', clamp(el)), hor = mixc('#e9b98f', '#bcd0e2', clamp(el * 2.5));
  // after sunset the sky deepens to a blue hour, then night
  const dusk = clamp(-el * 8);
  top = v3.mix(top, lin('#1a2c52'), dusk); hor = v3.mix(hor, lin('#5e6675'), dusk * .85);
  // deep night: a black-blue sky over the dull glow of the town at the horizon
  const deep = clamp(-el * 3 - .25);
  top = v3.mix(top, lin('#03060c'), deep); hor = v3.mix(hor, lin('#2a2726'), deep);
  // the moon takes the sun's place at night, faint and blue
  const moon = deep > .3;
  return {
    sun: moon ? v3.norm([-.4, .7, -.3]) : sun,
    sunCol: moon ? v3.mul(lin('#9fb4d8'), .06) : sunCol,
    top, hor, ground: v3.mul(lin('#3b3a36'), .2 + .8 * clamp(el * 3 + .25)),
    fog: v3.mix(hor, top, .35), night, el,
  };
}

// colours of the town (plaster, brick, stone) and its shop fronts
const WALLS = ['#c9b9a0', '#b9a58a', '#d6cbb5', '#a8a59a', '#bf9f84', '#9d7b66', '#c4c0b2', '#b7b8a8', '#d2bf98', '#a99484'];
const SHOPS = ['#ffd9a8', '#cfe3ff', '#ffe7c4', '#f7c8a0', '#e8f0ff'];
const AWN = ['#5c2f2a', '#2e3f35', '#3a3a46', '#6b5a3a', '#7a2f2f', '#2f4256'];
const COATS = ['#2b2d33', '#3d3a36', '#4a4f57', '#5c4a3c', '#24303f', '#6a6a63', '#3e4a3c', '#7b6f61', '#1f2226', '#59463a', '#344157', '#8a8178'];
const CARS = ['#d8d8d4', '#26282c', '#7d8287', '#3a4b63', '#8c2b25', '#b8b2a6', '#4b5a4b', '#1b1d21', '#c6c9cc', '#5f6670'];

// ---------------------------------------------------------------- unit shapes for instances

const unitBox = (kind, rough = .6) => new Geo().box([0, 0, 0], [1, 1, 1], '#ffffff', { kind, rough }, { ao: 1, bottom: true });
const unitBall = () => new Geo().sphere([0, 0, 0], [1, 1, 1], '#ffffff', { rough: .7 }, { seg: 10, rings: 6 });
const unitWheel = () => {
  const g = new Geo().cylinder([0, -.5, 0], 1, 1, 1, '#ffffff', { rough: .8 }, { seg: 12, bottom: true });
  return g;
};

// ---------------------------------------------------------------- the town (static)

function lots(R, from, to, minW = 8, maxW = 14) {
  const out = []; let x = from;
  while (x < to - 4) { const w = Math.min(to - x, minW + R() * (maxW - minW)); out.push([x, x + w]); x += w; }
  return out;
}
function inGap(a, b, gaps) { return gaps.some(([g0, g1]) => b > g0 && a < g1); }

/** Builds the static town into Geo meshes; returns them and the plan's shapes. */
function buildTown(seed) {
  const R = rng(`town:${seed}`), g = new Geo(), glass = new Geo(), glow = new Geo();
  const plan = { houses: [], trees: [], roads: [], walks: [], things: [] };
  const house = (cx, cz, w, d, yaw, front, far = false) => {
    const floors = far ? 4 + Math.floor(R() * 4) : 4 + Math.floor(R() * 3);
    const h = 4 + floors * 3.1 + .5, col = WALLS[Math.floor(R() * WALLS.length)], brick = R() < .28 ? 1 : 0;
    g.box([cx, 0, cz], [w, h, d], col, { kind: 'facade', rough: .85, p1: brick, p2: R() }, { yaw, ao: .55, aoH: 2.5, colTop: '#6b6a66' });
    // the roof: gabled tiles or a flat roof with a parapet and a machine room
    const gabled = R() < .55;
    if (gabled) g.gable([cx, h, cz], [w, d], 2.2 + R() * 2.4, R() < .5 ? '#7a4a3a' : '#4f4c4a', { kind: 'roof', rough: .8 }, { yaw, gableCol: col });
    else g.box([cx + (R() - .5) * w * .4, h, cz + (R() - .5) * d * .4], [2.5 + R() * 2, 2.2, 2.5 + R() * 2], '#7c7b76', { rough: .9 }, { yaw, ao: .8 });
    // the shop front on the side facing the square
    if (front) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const fx = cx + s * (d / 2 + .02), fz = cz + c * (d / 2 + .02);
      const sw = w - 1.2;
      glass.box([fx, .35, fz], [sw, 2.8, .1], SHOPS[Math.floor(R() * SHOPS.length)], { kind: 'glass', p1: .5 + R() * .5 }, { yaw, ao: 1 });
      // sign band above the window, lit at night
      const signC = AWN[Math.floor(R() * AWN.length)];
      g.box([fx + s * .05, 3.3, fz + c * .05], [sw, .65, .12], signC, { rough: .5 }, { yaw, ao: 1 });
      if (R() < .6) glow.box([fx + s * .13, 3.45, fz + c * .13], [sw * (.3 + R() * .35), .36, .04], R() < .5 ? '#fff2d8' : '#d8ecff', { kind: 'emit', p1: 2.2 }, { yaw, ao: 1 });
      // an awning on some
      if (R() < .45) {
        const aw = new Geo().box([0, 0, 0], [sw * .96, .08, 1.6], signC, { rough: .8 }, { ao: 1 });
        const m = M.mul(M.place(fx + s * .8, 2.95, fz + c * .8, yaw), M.RX(-.28));
        appendT(g, aw, m);
      }
    }
    plan.houses.push({ x: cx, z: cz, w, d, yaw, h, front, roof: gabled ? 'gable' : 'flat' });
    return h;
  };
  // the four front rows facing the square, with gaps for the side streets
  const rows = [
    { key: 'n', axis: 'x', from: -FRONT.x - 12, to: FRONT.x + 12, at: -FRONT.z - DEPTH / 2, yaw: 0 },
    { key: 's', axis: 'x', from: -FRONT.x - 12, to: FRONT.x + 12, at: FRONT.z + DEPTH / 2, yaw: Math.PI },
    { key: 'w', axis: 'z', from: -FRONT.z + 1, to: FRONT.z - 1, at: -FRONT.x - DEPTH / 2, yaw: -Math.PI / 2 },
    { key: 'e', axis: 'z', from: -FRONT.z + 1, to: FRONT.z - 1, at: FRONT.x + DEPTH / 2, yaw: Math.PI / 2 },
  ];
  for (const r of rows) {
    for (const [a, b] of lots(R, r.from, r.to)) {
      if (inGap(a, b, GAPS[r.key])) continue;
      const m = (a + b) / 2, w = b - a - .3;
      if (r.axis === 'x') house(m, r.at, w, DEPTH, r.yaw, true); else house(r.at, m, w, DEPTH, r.yaw, true);
    }
  }
  // blocks further back: rows of houses along the side streets and behind the front rows
  for (let ring = 0; ring < 2; ring++) {
    const off = DEPTH + 9 + ring * 22;
    for (const r of rows) {
      const at = r.at + Math.sign(r.at) * off;
      const span = r.axis === 'x' ? [-FRONT.x - 40, FRONT.x + 40] : [-FRONT.z - 40, FRONT.z + 40];
      for (const [a, b] of lots(R, span[0], span[1], 9, 16)) {
        if (inGap(a - 3, b + 3, GAPS[r.key])) continue;
        if (R() < .12) continue;
        const m = (a + b) / 2, w = b - a - .4, d = 10 + R() * 6;
        if (r.axis === 'x') house(m, at, w, d, r.yaw, false, true); else house(at, m, w, d, r.yaw, false, true);
      }
    }
  }
  // ground: the square, pavements, roads (with lane lines and kerbs)
  const ground = new Geo(), lines = new Geo();
  const flat = (x0, z0, x1, z1, y, col, m) => ground.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], col, m);
  const E = 260;
  flat(-E, -E, E, E, -.02, '#3b3d40', { kind: 'asphalt', rough: .85 });
  flat(-SQ.x, -SQ.z, SQ.x, SQ.z, .14, '#a49d90', { kind: 'paving', rough: .7, p1: .9, p2: 0 });
  plan.square = [-SQ.x, -SQ.z, SQ.x, SQ.z];
  // kerbs round the square
  for (const [x0, z0, x1, z1] of [[-SQ.x, -SQ.z - .2, SQ.x, -SQ.z], [-SQ.x, SQ.z, SQ.x, SQ.z + .2], [-SQ.x - .2, -SQ.z, -SQ.x, SQ.z], [SQ.x, -SQ.z, SQ.x + .2, SQ.z]])
    ground.box([(x0 + x1) / 2, 0, (z0 + z1) / 2], [x1 - x0, .16, z1 - z0], '#8e8a82', { rough: .8 }, { ao: .8 });
  // pavements along the houses (the front rows and the side streets)
  const walk = (x0, z0, x1, z1) => { flat(x0, z0, x1, z1, .12, '#8f8a80', { kind: 'paving', rough: .75, p1: .45, p2: 1 }); plan.walks.push([x0, z0, x1, z1]); };
  walk(-FRONT.x - 60, -FRONT.z, FRONT.x + 60, -FRONT.z + WALK);
  walk(-FRONT.x - 60, FRONT.z - WALK, FRONT.x + 60, FRONT.z);
  walk(-FRONT.x, -FRONT.z + WALK, -FRONT.x + WALK, FRONT.z - WALK);
  walk(FRONT.x - WALK, -FRONT.z + WALK, FRONT.x, FRONT.z - WALK);
  // side streets: pavements on both sides
  for (const [k, gaps] of Object.entries(GAPS)) for (const [a, b] of gaps) {
    if (k === 'n') { walk(a, -FRONT.z - 120, a + 3, -FRONT.z); walk(b - 3, -FRONT.z - 120, b, -FRONT.z); plan.roads.push([a + 3, -FRONT.z - 120, b - 3, -FRONT.z]); }
    if (k === 's') { walk(a, FRONT.z, a + 3, FRONT.z + 120); walk(b - 3, FRONT.z, b, FRONT.z + 120); plan.roads.push([a + 3, FRONT.z, b - 3, FRONT.z + 120]); }
    if (k === 'w') { walk(-FRONT.x - 120, a, -FRONT.x, a + 3); walk(-FRONT.x - 120, b - 3, -FRONT.x, b); plan.roads.push([-FRONT.x - 120, a + 3, -FRONT.x, b - 3]); }
    if (k === 'e') { walk(FRONT.x, a, FRONT.x + 120, a + 3); walk(FRONT.x, b - 3, FRONT.x + 120, b); plan.roads.push([FRONT.x, a + 3, FRONT.x + 120, b - 3]); }
  }
  plan.ring = [-FRONT.x + WALK, -FRONT.z + WALK, FRONT.x - WALK, FRONT.z - WALK];
  // dashed centre lines round the ring
  const dash = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 6);
    for (let i = 0; i < n; i++) {
      const t0 = (i * 6 + 1) / L, t1 = (i * 6 + 4) / L;
      const a = [mix(x0, x1, t0), mix(z0, z1, t0)], b = [mix(x0, x1, t1), mix(z0, z1, t1)];
      const w = .12, dx = (b[0] - a[0]), dz = (b[1] - a[1]), l = Math.hypot(dx, dz), nx = -dz / l * w, nz = dx / l * w;
      lines.poly([[a[0] + nx, .01, a[1] + nz], [b[0] + nx, .01, b[1] + nz], [b[0] - nx, .01, b[1] - nz], [a[0] - nx, .01, a[1] - nz]], [0, 1, 0], '#c9c6bd', { rough: .6 });
    }
  };
  const cz = SQ.z + ROAD / 2, cx = SQ.x + ROAD / 2;
  dash(-cx, -cz, cx, -cz); dash(-cx, cz, cx, cz); dash(-cx, -cz, -cx, cz); dash(cx, -cz, cx, cz);
  // a zebra crossing on the south side, by the stop
  for (let i = 0; i < 7; i++) lines.poly([[17 + i * .9, .01, SQ.z + .4], [17.5 + i * .9, .01, SQ.z + .4], [17.5 + i * .9, .01, SQ.z + ROAD - .4], [17 + i * .9, .01, SQ.z + ROAD - .4]], [0, 1, 0], '#d4d1c8', { rough: .6 });
  // lindens round the square
  const tree = (x, z, s = 1) => {
    g.cylinder([x, .14, z], .2 * s, .12 * s, 3.4 * s, '#3d3129', { rough: .9 }, { seg: 7, top: false });
    const greens = ['#3b4d33', '#34452e', '#415437', '#2f3f2a'];
    for (let i = 0; i < 12; i++) {
      const a = R() * TAU, rr = (i ? 1.2 + R() * 1.1 : 0) * s, y = (3.9 + R() * 2.9 - (i ? 0 : .2)) * s, k = (i ? .75 + R() * .6 : 1.9) * s;
      g.sphere([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr], [k, k * .88, k], greens[Math.floor(R() * greens.length)], { kind: 'foliage', rough: .95, p1: 3.2 * s }, { seg: 9, rings: 6, aoFoot: .5 });
    }
    plan.trees.push([x, z, 2.7 * s]);
  };
  for (let z = -16; z <= 16; z += 8) { tree(-23.5, z, .95 + R() * .15); tree(23.5, z + 2, .95 + R() * .15); }
  // street lamps
  const lamps = [];
  const lamp = (x, z) => {
    g.cylinder([x, .14, z], .09, .06, 4.9, '#2c2e30', { kind: 'metal', rough: .5 }, { seg: 8 });
    g.box([x, 4.95, z], [.5, .22, .5], '#2c2e30', { kind: 'metal', rough: .5 }, { ao: 1 });
    glow.box([x, 4.86, z], [.38, .1, .38], '#ffe2b8', { kind: 'emit', p1: 6 }, { ao: 1, bottom: true });
    lamps.push([x, 4.7, z]);
  };
  for (const [x, z] of [[-19, -20.2], [0, -20.2], [19, -20.2], [-27.2, -4], [27.2, -12], [-19, 20.2], [3, 20.2], [-6, 6], [4, -9], [-2, -FRONT.z - 30], [FRONT.x + 26, 7]]) lamp(x, z);
  // benches
  for (const [x, z, yaw] of [[-18, -10, Math.PI / 2], [-18, 6, Math.PI / 2], [18, -12, -Math.PI / 2], [-4, -14, 0]]) {
    g.box([x, .14, z], [1.8, .45, .5], '#5a4636', { rough: .8 }, { yaw, ao: .7 });
    g.box([x + Math.sin(yaw) * -.22, .55, z + Math.cos(yaw) * -.22], [1.8, .45, .08], '#5a4636', { rough: .8 }, { yaw, ao: 1 });
    plan.things.push({ kind: 'bench', x, z, w: 1.8, d: .6, yaw });
  }
  // the fountain
  {
    const [x, , z] = SPOTS.fountain;
    g.cylinder([x, .14, z], 3.2, 3.2, .55, '#9d978b', { rough: .8 }, { seg: 28 });
    glass.cylinder([x, .2, z], 2.9, 2.9, .4, '#3a5560', { kind: 'glass', p1: 0 }, { seg: 28 });
    g.cylinder([x, .6, z], .45, .32, 1.8, '#9d978b', { rough: .8 }, { seg: 12 });
    g.cylinder([x, 2.3, z], 1.1, .9, .25, '#9d978b', { rough: .8 }, { seg: 16 });
    plan.things.push({ kind: 'fountain', x, z, r: 3.2 });
  }
  // the kiosk and the cabinet beside it
  {
    const [x, , z] = SPOTS.kiosk;
    g.box([x, .14, z], [3.4, 2.6, 2.4], '#2f4a3e', { rough: .6 }, { ao: .7 });
    g.box([x, 2.74, z], [4, .18, 3], '#26302b', { rough: .6 }, { ao: 1 });
    glass.box([x, .9, z + 1.22], [2.8, 1.5, .06], '#ffe1b0', { kind: 'glass', p1: 1 }, { ao: 1 });
    glow.box([x, 2.9, z + 1.4], [2.2, .32, .06], '#fff4e0', { kind: 'emit', p1: 2.5 }, { ao: 1 });
    const [cxx, , czz] = SPOTS.cabinet;
    g.box([cxx, .14, czz], [1.1, 1.45, .5], '#8e9493', { kind: 'metal', rough: .45 }, { ao: .7 });
    plan.things.push({ kind: 'kiosk', x, z, w: 3.4, d: 2.4, yaw: 0 }, { kind: 'cabinet', x: cxx, z: czz, w: 1.1, d: .5, yaw: 0 });
  }
  // the tram stop
  {
    const [x, , z] = SPOTS.stop;
    for (const dx of [-2.8, 2.8]) g.box([x + dx, .14, z - .7], [.1, 2.5, .1], '#3a3d40', { kind: 'metal', rough: .5 }, { ao: 1 });
    g.box([x, 2.6, z], [6.2, .14, 1.9], '#34373a', { kind: 'metal', rough: .5 }, { ao: 1 });
    glass.box([x, .4, z - .8], [5.4, 2.1, .05], '#bcd2dc', { kind: 'glass', p1: .1 }, { ao: 1 });
    glow.box([x + 2.2, .5, z - .74], [1.1, 1.7, .08], '#e8f2ff', { kind: 'emit', p1: 2.2 }, { ao: 1 });
    g.box([x - .5, .14, z - .5], [2.2, .45, .45], '#3a3d40', { rough: .6 }, { ao: .8 });
    plan.things.push({ kind: 'stop', x, z, w: 6.2, d: 1.9, yaw: 0 });
  }
  return { g, glass, glow, ground, lines, plan, lamps };
}

/** The overhead plan of the town alone (houses, trees, roads, things), for scenes without footage. */
export const buildPlan = seed => buildTown(seed).plan;

/** Appends a Geo transformed by the matrix m (positions and normals). */
function appendT(target, src, m) {
  const S = 14, d = src.data, off = target.n;
  for (let i = 0; i < d.length; i += S) {
    const p = M.point(m, [d[i], d[i + 1], d[i + 2]]), n = v3.norm(M.dir(m, [d[i + 3], d[i + 4], d[i + 5]]));
    target.data.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    for (let k = 6; k < S; k++) target.data.push(d[i + k]);
  }
  for (const j of src.idx) target.idx.push(j + off);
}

// ---------------------------------------------------------------- people and cars (moving)

/** Walks along a polyline at a speed, from time t0; returns position, heading and distance walked. */
function along(path, d) {
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= acc + l || i === path.length - 2) {
      const f = clamp((d - acc) / l);
      return { x: mix(a[0], b[0], f), z: mix(a[1], b[1], f), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    acc += l;
  }
  return { x: path[0][0], z: path[0][1], yaw: 0 };
}
const pathLen = p => p.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0);

/** The people on the square: paths, colours and who they are. */
function cast(seed) {
  const R = rng(`cast:${seed}`), P = [];
  const add = (path, o = {}) => P.push({
    path, len: pathLen(path), speed: o.speed ?? 1.15 + R() * .4, start: o.start ?? -R() * 30, idle: o.idle || false,
    coat: o.coat || COATS[Math.floor(R() * COATS.length)], legs: R() < .6 ? '#23262b' : '#3c3f46', skin: ['#d8b094', '#b88a6a', '#8d6248', '#e3c1a8', '#6e4b38'][Math.floor(R() * 5)],
    h: o.h ?? 1.66 + R() * .2, id: o.id, bag: R() < .3, hair: ['#2a221c', '#4a3a2c', '#8a7a62', '#1b1a1a', '#b3a48a'][Math.floor(R() * 5)], seed: R(),
  });
  // across the square, both ways
  const cross = [[[-26, -14], [-8, -6], [6, 4], [26, 15]], [[24, -19], [10, -6], [-4, 9], [-20, 19]], [[-27, 8], [-6, 2], [16, 1], [27, 6]],
    [[-2, -20.5], [1, -4], [4, 10], [9, 20.5]], [[27, -4], [12, -1], [-10, 10], [-27, 12]], [[-15, 20], [-14, 4], [-18, -12], [-12, -20]],
    [[20, 20], [17, 9], [14, 0], [5, -8], [-6, -20]], [[-27, -3], [-16, 0], [-1, -6], [16, -14], [27, -16]]];
  for (const c of cross) { add(c); add([...c].reverse()); }
  // along the pavements of the houses
  add([[-60, -FRONT.z + 2], [60, -FRONT.z + 2]]); add([[55, -FRONT.z + 1.4], [-55, -FRONT.z + 1.4]]);
  add([[-55, FRONT.z - 2], [55, FRONT.z - 2]]); add([[55, FRONT.z - 1.3], [-55, FRONT.z - 1.3]]);
  add([[FRONT.x - 2, -30], [FRONT.x - 2, 30]]); add([[-FRONT.x + 2, 30], [-FRONT.x + 2, -30]]);
  // waiting at the stop, talking by the fountain, at the kiosk
  for (const [x, z] of [[13.2, 18.4], [15.8, 18.2], [17.6, 18.9]]) add([[x, z], [x + .01, z]], { idle: true, speed: 0 });
  for (const [x, z] of [[-8.4, -8.6], [-7.6, -7.8], [-9.2, -7.6]]) add([[x, z], [x + .01, z]], { idle: true, speed: 0 });
  add([[8.2, 5.6], [8.21, 5.6]], { idle: true, speed: 0 });
  // the person the investigation follows: a red jacket, passing the kiosk just before the event
  add([[-24, 12], [-6, 9], [6, 6.6], [18, 3], [27, 1]], { id: 'p1', coat: '#a12b22', speed: 1.25, start: -15.5, h: 1.8 });
  return P;
}

/** A person's state at world time t, with the reaction to the event at `ev` (t = 0). */
function personAt(p, t, ev, react) {
  const walkT = t => p.idle ? 0 : Math.max(0, t - p.start) * p.speed;
  const loop = d => p.len > 0 ? d % (p.len * 2) : 0;
  const posAt = d => { const L = loop(d); return L <= p.len ? along(p.path, L) : (() => { const q = along([...p.path].reverse(), L - p.len); return q; })(); };
  let d = walkT(t), s = posAt(d), yaw = s.yaw, moving = !p.idle && t > p.start;
  if (react && ev) {
    const dist0 = Math.hypot(s.x - ev[0], s.z - ev[2]);
    const tr = .3 + dist0 / 343 + p.seed * .5;
    if (t > tr) {
      // stop where they were, turn to the flash
      d = walkT(tr); s = posAt(d); moving = false;
      const look = Math.atan2(ev[0] - s.x, ev[2] - s.z);
      let dy = ((look - s.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
      yaw = s.yaw + dy * smooth(tr, tr + .5, t);
      // the near ones step away after a moment
      const tf = tr + 1.1 + p.seed * .6;
      if (dist0 < 16 && t > tf) {
        const away = Math.atan2(s.x - ev[0], s.z - ev[2]), run = (t - tf) * 2.1;
        s = { x: s.x + Math.sin(away) * run, z: s.z + Math.cos(away) * run };
        yaw = away; d += run; moving = true;
      }
    }
  }
  return { x: s.x, z: s.z, yaw, d, moving };
}

/** Matrices for the parts of a person (feet at x, z), as {box: [...], ball: [...]} entries. */
function figure(p, st, out) {
  const { x, z, yaw } = st, H = p.h, k = H / 1.75;
  const phase = st.moving ? st.d / (1.45 * k) * Math.PI : 0;
  const sw = st.moving ? Math.sin(phase) * .5 : 0;
  const bob = st.moving ? Math.abs(Math.cos(phase)) * .03 : 0;
  const base = M.place(x, .14 + bob, z, yaw);
  const part = (list, m, col, glow = 0) => list.push({ m: M.mul(base, m), tint: [...lin(col), 1], glow });
  const limb = (px, py, pz, ang, len, w, col) => part(out.box, M.mul(M.T(px, py, pz), M.mul(M.RX(ang), M.mul(M.T(0, -len, 0), M.S(w, len, w)))), col);
  limb(-.1 * k, .88 * k, 0, sw, .86 * k, .13 * k, p.legs);
  limb(.1 * k, .88 * k, 0, -sw, .86 * k, .13 * k, p.legs);
  part(out.box, M.mul(M.T(0, .86 * k, 0), M.S(.42 * k, .62 * k, .25 * k)), p.coat);
  limb(-.27 * k, 1.44 * k, 0, -sw * .8, .62 * k, .1 * k, p.coat);
  limb(.27 * k, 1.44 * k, 0, sw * .8, .62 * k, .1 * k, p.coat);
  part(out.ball, M.mul(M.T(0, 1.6 * k, 0), M.S(.105 * k, .125 * k, .11 * k)), p.skin);
  part(out.ball, M.mul(M.T(0, 1.66 * k, -.015 * k), M.S(.112 * k, .085 * k, .115 * k)), p.hair);
  if (p.bag) part(out.box, M.mul(M.T(.3 * k, .72 * k, .02), M.S(.12 * k, .32 * k, .28 * k)), '#2a2420');
}

/** The cars: parked along the ring, two passing round it, the taxi with the dashcam. */
function cars(seed) {
  const R = rng(`cars:${seed}`), C = [];
  const lane = (side, off) => side === 'n' ? -(SQ.z + off) : side === 's' ? SQ.z + off : side === 'w' ? -(SQ.x + off) : SQ.x + off;
  for (let x = -24; x < 26; x += 5.6) if (R() < .8 && Math.abs(x + 8) > 3) C.push({ parked: true, x, z: lane('n', ROAD - 1.1), yaw: Math.PI / 2, col: CARS[Math.floor(R() * CARS.length)] });
  for (let x = -26; x < 10; x += 5.8) if (R() < .7) C.push({ parked: true, x, z: lane('s', ROAD - 1.1), yaw: -Math.PI / 2, col: CARS[Math.floor(R() * CARS.length)] });
  for (let z = -16; z < 18; z += 6) if (R() < .6) C.push({ parked: true, x: lane('e', ROAD - 1.1), z, yaw: 0, col: CARS[Math.floor(R() * CARS.length)] });
  for (let z = -14; z < 8; z += 6) if (R() < .5) C.push({ parked: true, x: lane('w', ROAD - 1.1), z, yaw: Math.PI, col: CARS[Math.floor(R() * CARS.length)] });
  // the delivery van on the north side
  C.push({ parked: true, x: -8, z: lane('n', ROAD - 1.3), yaw: Math.PI / 2, col: '#e8e6df', van: true, id: 'van' });
  // the ring, counter-clockwise, on its inner lane
  const ring = [[-SQ.x - 2, -SQ.z - 2], [SQ.x + 2, -SQ.z - 2], [SQ.x + 2, SQ.z + 2], [-SQ.x - 2, SQ.z + 2], [-SQ.x - 2, -SQ.z - 2]].map(([x, z]) => [x, z]);
  C.push({ ring, start: -40, speed: 7.5, col: CARS[3] });
  C.push({ ring, start: -14, speed: 6.5, col: CARS[5] });
  return C;
}

/** The taxi that carries the dashcam: east along the south road, braking after the bang. */
export function taxiAt(t) {
  const z = SQ.z + 2.2, v = 7.2, x0 = -9;
  // brakes 0.9 s after the event, stops within 1.6 s
  const tb = .9, stop = 1.6;
  let x;
  if (t < tb) x = x0 + t * v;
  else { const k = clamp((t - tb) / stop); x = x0 + tb * v + v * stop * (k - k * k / 2); }
  const moving = t < tb + stop;
  return { x, z, yaw: Math.PI / 2, moving, pitch: t > tb && t < tb + stop * 1.2 ? Math.sin((t - tb) / stop * Math.PI) * .03 : 0 };
}

function carParts(c, st, list, night) {
  const { x, z, yaw } = st, van = c.van;
  const base = M.place(x, .02, z, yaw);
  const P = (box, m, col, glow = 0) => list[box].push({ m: M.mul(base, m), tint: [...lin(col), 1], glow });
  const L = van ? 5.2 : 4.3, W = 1.8, h0 = .32;
  P('paint', M.mul(M.T(0, h0, 0), M.S(W, van ? 1.0 : .7, L)), c.col);
  if (van) { P('paint', M.mul(M.T(0, h0 + 1, -.55), M.S(W - .02, 1.15, L - 1.1)), c.col); P('glass', M.mul(M.T(0, h0 + 1.05, L / 2 - .78), M.S(W - .1, .62, .5)), '#7c8a96'); }
  else P('glass', M.mul(M.T(0, h0 + .66, -.25), M.S(W - .16, .58, 2.3)), '#7c8a96');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P('wheel', M.mul(M.T(sx * (W / 2 - .12), .33, sz * (L / 2 - .78)), M.mul(M.RZ(Math.PI / 2), M.S(.33, .24, .33))), '#151617');
  const head = night ? 3.5 : .2, tail = night ? 2.2 : .15;
  for (const sx of [-1, 1]) {
    P('emit', M.mul(M.T(sx * (W / 2 - .3), h0 + .45, L / 2 + .01), M.S(.32, .12, .04)), '#fff6e8', st.moving || c.parked === false ? head : (c.parked ? .05 : head));
    P('emit', M.mul(M.T(sx * (W / 2 - .25), h0 + .5, -L / 2 - .01), M.S(.3, .12, .04)), '#ff3a2a', st.moving ? tail : .05);
  }
}

// ---------------------------------------------------------------- the event

/** The event's particles at world time t: flash, sparks, smoke. */
function eventParticles(kind, at, t, wind, out) {
  if (t < 0) return 0;
  let flash = 0;
  if (kind === 'flash' || kind === 'fire') {
    flash = Math.exp(-t * 13) * (t < 1 ? 1 : 0);
    if (flash > .01) out.push({ p: [at[0], at[1] + .4, at[2]], size: 3 + 6 * flash, c: [1, .85, .6], a: 6 * flash, kind: 1 });
    // sparks thrown out and falling
    for (let i = 0; i < 46; i++) {
      const life = .5 + hash(i, 3) * .9; if (t > life) continue;
      const a = hash(i, 1) * TAU, up = 2 + hash(i, 2) * 5, sp = 2 + hash(i, 4) * 5;
      const p = [at[0] + Math.cos(a) * sp * t, at[1] + .5 + up * t - 4.9 * t * t, at[2] + Math.sin(a) * sp * t];
      if (p[1] < .15) continue;
      out.push({ p, size: .09, c: [1, .7, .35], a: 3 * (1 - t / life), kind: 1, stretch: 1.5 });
    }
  }
  // smoke from the source, drifting with the wind
  const rate = kind === 'smoke' ? 14 : 9, life = 9;
  const n = Math.floor(t * rate);
  for (let i = Math.max(0, n - rate * life); i <= n; i++) {
    const b = i / rate + .04, age = t - b; if (age < 0 || age > life) continue;
    const r1 = hash(i, 11), r2 = hash(i, 12), r3 = hash(i, 13);
    const rise = (.7 + r1 * .7) * age, grow = .35 + age * (.35 + r2 * .25);
    const p = [at[0] + wind[0] * age + (r2 - .5) * age * .6, at[1] + .6 + rise, at[2] + wind[1] * age + (r3 - .5) * age * .6];
    const a = clamp(age * 4) * (1 - age / life) * .42;
    const g = .23 + r3 * .12;
    out.push({ p, size: grow, c: [g, g, g * 1.02], a, kind: 0, seed: r1, spin: r2 * 6 });
  }
  return flash;
}

// ---------------------------------------------------------------- the site

export class Site {
  /**
   * The town in engine `E`. o.seed, o.hour (21 by default: the blue hour), o.event ('flash',
   * 'smoke', 'none'), o.at (a SPOTS name or [x, y, z]).
   */
  constructor(E, o = {}) {
    this.E = E; this.seed = o.seed ?? 7;
    const T = buildTown(this.seed);
    this.plan = T.plan; this.streetLamps = T.lamps;
    E.mesh(T.ground, { cast: false });
    E.mesh(T.lines, { cast: false });
    E.mesh(T.g);
    E.mesh(T.glass);
    E.mesh(T.glow, { cast: false });
    this.I = {
      box: E.instances(unitBox('plain', .8), 600), ball: E.instances(unitBall(), 200),
      paint: E.instances(unitBox('plain', .35), 200), glass: E.instances(unitBox('glass', .1), 80),
      wheel: E.instances(unitWheel(), 260), emit: E.instances(unitBox('emit'), 260),
    };
    this.people = cast(this.seed);
    this.cars = cars(this.seed);
    this.set(o);
  }
  set(o = {}) {
    this.hour = o.hour ?? this.hour ?? 20.9;
    this.event = o.event ?? this.event ?? 'flash';
    const at = o.at ?? this.atName ?? 'cabinet';
    this.atName = at;
    this.ev = Array.isArray(at) ? at : [...(SPOTS[at] || SPOTS.cabinet)];
    this.ev[1] = Math.max(this.ev[1], .9);
    this.wind = o.wind ?? [.7, .2];
    return this;
  }

  /** Sets the world to time t (seconds from the event). Returns {flash}. */
  update(t, o = {}) {
    const E = this.E, L = hourLight(this.hour);
    E.sun.dir = L.sun; E.sun.color = L.sunCol;
    E.sky.top = L.top; E.sky.hor = L.hor; E.sky.ground = L.ground;
    E.fog.color = L.fog; E.fog.density = .0035 + L.night * .002; E.fog.height = .03;
    E.night = L.night; E.wet = o.wet ?? .15 * L.night; E.cloud = .35; E.time = t;
    E.shadow = { center: [2, 0, 0], radius: 95 };
    const night = L.night > .35;
    // people
    const out = { box: [], ball: [] };
    const react = this.event !== 'none';
    this.state = {};
    for (const p of this.people) {
      const st = personAt(p, t, this.ev, react);
      figure(p, st, out);
      if (p.id) this.state[p.id] = { x: st.x, z: st.z, h: p.h, yaw: st.yaw };
    }
    // cars
    const parts = { paint: [], glass: [], wheel: [], emit: [] };
    for (const c of this.cars) {
      let st;
      if (c.parked) st = { x: c.x, z: c.z, yaw: c.yaw, moving: false };
      else {
        const d = ((t - c.start) * c.speed % pathLen(c.ring) + pathLen(c.ring)) % pathLen(c.ring);
        const q = along(c.ring, d); st = { x: q.x, z: q.z, yaw: q.yaw, moving: true };
      }
      carParts(c, st, parts, night);
      if (c.id) this.state[c.id] = { x: st.x, z: st.z, yaw: st.yaw };
    }
    const taxi = taxiAt(t);
    // the dashcam does not film its own taxi (o.self: 'taxi')
    if (o.self !== 'taxi') carParts({ col: '#e6c229' }, taxi, parts, night);
    this.state.taxi = taxi;
    this.I.box.set(out.box); this.I.ball.set(out.ball);
    this.I.paint.set(parts.paint); this.I.glass.set(parts.glass); this.I.wheel.set(parts.wheel); this.I.emit.set(parts.emit);
    // lamps: the street lamps by night, the kiosk, the flash
    const lamps = [];
    const lampK = clamp((L.night - .15) / .4);
    if (lampK > 0) {
      for (const p of this.streetLamps) lamps.push({ pos: p, range: 12, color: v3.mul(lin('#ffc98a'), 4.2 * lampK) });
      lamps.push({ pos: [SPOTS.kiosk[0], 1.6, SPOTS.kiosk[2] + 2.2], range: 6, color: v3.mul(lin('#ffd9a0'), 4 * lampK) });
      lamps.push({ pos: [SPOTS.stop[0] + 2, 1.2, SPOTS.stop[2] - .2], range: 5, color: v3.mul(lin('#dbe8ff'), 3 * lampK) });
      // headlights of the taxi
      const ty = taxi.yaw;
      for (const s of [-1, 1]) lamps.push({ pos: [taxi.x + Math.sin(ty) * 2.4 + Math.cos(ty) * s * .6, .8, taxi.z + Math.cos(ty) * 2.4 - Math.sin(ty) * s * .6], range: 26, color: v3.mul(lin('#fff1dc'), 5 * lampK), dir: [Math.sin(ty), -.07, Math.cos(ty)], outer: .55, inner: .12 });
    }
    // the event
    E.parts = [];
    const flash = this.event === 'none' ? 0 : eventParticles(this.event, this.ev, t, this.wind, E.parts);
    if (flash > .01) lamps.unshift({ pos: [this.ev[0], this.ev[1] + .8, this.ev[2]], range: 24, color: v3.mul([1, .86, .66], 60 * flash) });
    E.lamps = lamps;
    this.flash = flash;
    // cameras open up by night and stop down by day (their automatic exposure)
    this.exposure = .52 + .48 * L.night;
    return { flash, night: L.night };
  }

  /** A box round a person or a car (world min, max), for annotation boxes that track it. */
  boundsOf(id) {
    const s = this.state[id]; if (!s) return null;
    if (id === 'van' || id === 'taxi') { const r = 3; return [[s.x - r, 0, s.z - r], [s.x + r, 2.4, s.z + r]]; }
    return [[s.x - .35, .1, s.z - .35], [s.x + .35, (s.h || 1.75) + .2, s.z + .35]];
  }
}

export const LAYOUT = { SQ, ROAD, WALK, FRONT, DEPTH, GAPS };
