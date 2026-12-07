// The event: a launch of our own, made in code for site.js. The site is a coastal pad of our own
// invention (a concrete mount over a flame trench, a lattice service tower with three swing arms,
// lightning masts, flood lights, a hall, scrub and a tree line, the sea to the east); the vehicle,
// "Lerche", is a slim two-stage rocket of our own design with five engines. state(t) is the whole
// moment at t seconds from zero: the tank's frost and the vapour it vents, the arms swinging
// back, the igniters' sparks, the fire, the steam the trench throws out, the climb and the trail.
// CAMS are the cameras that watch it, each with its own place, lens and look. No real agency,
// launch company, vehicle or pad is shown.
import { World, Parts, MAT, lin } from './site.js';
import { M4, v3, hash, clamp, mix, smooth } from './m.js';

const R = (i, j = 0, k = 0) => hash(i * 1.37 + 4.1, j * 2.11 + .7, k * .53 + 1.9);
const deg = Math.PI / 180;

// ---------------------------------------------------------------- the vehicle

/** Lerche: stage one 30 m, interstage, stage two, a fairing a little wider; 50.5 m from engines' base. */
export const VEHICLE = { base: 11.2, height: 50.5, r: 1.5, name: 'LERCHE' };

function vehicle() {
  const b = new Parts(), paint = { mat: MAT.paint, col: '#ffffff' };
  b.cyl([0, -.1, 0], [2.9, .3, 2.9], { col: '#2a2b2e', mat: MAT.steel });                   // heat shield
  for (const [x, z] of [[0, 0], [.82, .82], [-.82, .82], [.82, -.82], [-.82, -.82]]) {
    b.cyl([x, -.45, z], [.42, .5, .42], { col: '#3a3836', mat: MAT.steel });                  // powerhead
    b.bell([x, -1.05, z], [.95, 1.3, .95], { col: '#5b4a3c', mat: MAT.bell });
  }
  b.cyl([0, 15, 0], [3, 30, 3], paint);
  b.cyl([0, 31.75, 0], [3.02, 3.5, 3.02], paint);
  b.cyl([0, 36.75, 0], [3, 6.5, 3], paint);
  b.cyl([0, 40.2, 0], [3.18, .4, 3.18], paint);
  b.cyl([0, 42.2, 0], [3.4, 3.6, 3.4], paint);
  b.nose([0, 47.25, 0], [3.4, 6.5, 3.4], paint);
  // a cable tunnel up the side and two vents
  b.box([1.56, 16, .55], [.2, 27, .36], { col: '#d8d8d4', mat: MAT.steel, yaw: -20 * deg });
  b.box([-1.5, 29.4, 0], [.14, .5, .5], { col: '#38393c', mat: MAT.steel });
  return b.done();
}

/** The paint: white, panel lines, a roll pattern, the name down the side facing the pad camera. */
export function paintLivery(c, font = "700 120px 'B612'") {
  const W = 512, H = 2048, m = H / VEHICLE.height, y = v => H - v * m;
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a3b3d'; g.fillRect(0, y(1.1), W, 1.1 * m);                                // engine skirt
  // roll pattern: black and white quarters, two bands
  for (let q = 0; q < 4; q++) { g.fillStyle = '#141416'; g.fillRect(q * W / 4 + (q % 2) * 0, y(q % 2 ? 2.6 : 3.9), W / 4, 1.3 * m); }
  g.fillStyle = '#151618'; g.fillRect(0, y(33.5), W, 3.5 * m);                               // interstage
  g.fillStyle = '#ffb000'; g.fillRect(0, y(30.4), W, .35 * m);                               // amber ring
  g.fillStyle = '#151618'; g.fillRect(0, y(40.4), W, .4 * m);
  g.fillStyle = '#ffb000'; g.fillRect(0, y(44.9), W, .3 * m);
  // panel lines
  g.strokeStyle = 'rgba(60,60,64,.35)'; g.lineWidth = 2;
  for (let v = 3; v < 30; v += 3.2) { g.beginPath(); g.moveTo(0, y(v)); g.lineTo(W, y(v)); g.stroke(); }
  for (let u = 0; u < 8; u++) { g.beginPath(); g.moveTo(u * W / 8 + 9, y(30)); g.lineTo(u * W / 8 + 9, y(1.1)); g.stroke(); }
  // the name, read top to bottom, on the side the pad camera sees (u = .5) and the far side
  g.save(); g.fillStyle = '#121214'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const u of [.5, 0, 1]) {
    g.save(); g.translate(u * W, y(17.5)); g.rotate(Math.PI / 2);
    const s = Math.min(1, (20 * m) / g.measureText(VEHICLE.name).width); g.scale(s * 1.0, s * 1.15);
    g.fillText(VEHICLE.name, 0, 0); g.restore();
  }
  g.restore();
  g.fillStyle = '#121214'; g.font = "700 46px 'B612'"; g.textAlign = 'center'; g.fillText('1', W * .5, y(28.4)); g.fillText('2', W * .5, y(38.6));
  return c;
}

// ---------------------------------------------------------------- the site

const TOWER = { x: -13.5, z: 1.5, w: 6, h: 63, face: -10.5 };
const ARMS = [{ y: 22, at: [-1, -.2] }, { y: 36.5, at: [-6, -2.4] }, { y: 46.5, at: [-12, -5] }];   // vehicle-local heights, swing times

function site() {
  const b = new Parts(), steel = { mat: MAT.steel, col: '#6f747c' };
  // land, beach, sea
  b.box([-2650, -1, 0], [6700, 2, 12000], { mat: MAT.ground, col: '#ffffff', seed: .3 });
  b.box([700, -.6, 0], [80, 1.2, 12000], { mat: MAT.matte, col: '#b5a487' });
  b.box([3740, -.8, 0], [6000, 1, 12000], { mat: MAT.water, col: '#1d3a4f' });
  // the pad: an apron, the mount over the trench, a deflector below
  b.box([0, .2, 0], [150, .4, 150], { mat: MAT.concrete, col: '#a9a59c', k: 6 });
  for (const s of [-1, 1]) b.box([s * 24, .41, 0], [34, .02, 9], { mat: MAT.dark, col: '#101010' });
  b.box([0, 1, 0], [12, 1.2, 9], { mat: MAT.concrete, col: '#55524c', k: 3 });
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) b.box([x, 3.6, z], [5, 6.4, 5], { mat: MAT.concrete, col: '#b7b2a7', k: 2.5 });
  for (const [x, z, w, d] of [[0, -6.5, 19, 6], [0, 6.5, 19, 6], [-6.5, 0, 6, 7], [6.5, 0, 6, 7]]) b.box([x, 7.3, z], [w, 1.4, d], { mat: MAT.concrete, col: '#bdb8ad', k: 3.2 });
  // hold-down posts under the skirt, two tail masts with their plates
  for (const a of [0, 90, 180, 270]) { const x = Math.sin(a * deg) * 1.6, z = Math.cos(a * deg) * 1.6; b.box([x, 9.6, z], [.36, 3.2, .36], { col: '#3d4046', mat: MAT.steel, yaw: a * deg }); b.box([x, 8.15, z], [.9, .3, .9], { col: '#2e3035', mat: MAT.steel, yaw: a * deg }); }
  for (const z of [-2.2, 2.2]) { b.box([-4.6, 11, z], [1.3, 6, 1.3], { col: '#6f747c', mat: MAT.steel }); b.box([-3.3, 12.6, z * .8], [1.4, .8, .5], { col: '#4b4f55', mat: MAT.steel }); }
  // the service tower: a lattice, platforms, a core, a mast with a light
  const { x: tx, z: tz, w, h } = TOWER, hw = w / 2, C = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
  for (const [dx, dz] of C) b.beam([tx + dx, 0, tz + dz], [tx + dx, h, tz + dz], .55, steel);
  for (let y = 0; y < h; y += 4.5) {
    const y1 = Math.min(h, y + 4.5);
    for (let i = 0; i < 4; i++) {
      const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
      b.beam([tx + ax, y1, tz + az], [tx + bx, y1, tz + bz], .34, steel);
      b.beam([tx + ax, y, tz + az], [tx + bx, y1, tz + bz], .22, steel);
      b.beam([tx + bx, y, tz + bz], [tx + ax, y1, tz + az], .22, steel);
    }
    if (Math.round(y / 4.5) % 2 === 0) b.box([tx, y1 - .15, tz], [w + .6, .25, w + .6], { mat: MAT.steel, col: '#4b4f55' });
  }
  b.box([tx - .6, h / 2, tz], [2.4, h, 2.4], { mat: MAT.steel, col: '#3c3f45' });
  b.beam([tx, h, tz], [tx, h + 12, tz], .4, steel);
  b.box([tx, h + 12.3, tz], [.6, .6, .6], { mat: MAT.emit, col: '#ff2a1a', k: 6, seed: 1, ph: 0 });
  b.box([tx + hw, h * .55, tz - hw], [.5, .5, .5], { mat: MAT.emit, col: '#ff2a1a', k: 5, seed: 1, ph: .4 });
  // lightning masts with their own lights
  for (const [x, z, hh] of [[-48, -38, 86], [44, -34, 86], [6, 58, 92]]) {
    b.cyl([x, hh / 2, z], [1.1, hh, 1.1], { mat: MAT.steel, col: '#c9c6bf' });
    b.cyl([x, hh + 4, z], [.25, 8, .25], { mat: MAT.steel, col: '#8a8a88' });
    b.box([x, hh + .4, z], [.7, .5, .7], { mat: MAT.emit, col: '#ff2a1a', k: 6, seed: 1, ph: x * .01 });
  }
  // flood lights on poles
  for (const [x, z, yaw] of [[-40, -46, 40], [42, -44, -40], [-46, 40, 140], [46, 42, -140]]) {
    b.cyl([x, 14, z], [.6, 28, .6], { mat: MAT.steel, col: '#7b7e84' });
    b.box([x, 28.4, z], [3.2, 1.4, .6], { mat: MAT.steel, col: '#2d2f33', yaw: yaw * deg });
    b.box([x + Math.sin(yaw * deg) * -.32, 28.4, z + Math.cos(yaw * deg) * -.32], [3, 1.1, .1], { mat: MAT.emit, col: '#ffe6bd', k: 3, group: 1, yaw: yaw * deg });
  }
  // a road to the hall, the hall, smaller sheds and tanks
  const road = (x0, z0, x1, z1, wd) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); b.box([(x0 + x1) / 2, .06, (z0 + z1) / 2], [wd, .12, L], { mat: MAT.concrete, col: '#8e8b84', k: 14, yaw: Math.atan2(dx, dz) }); };
  road(-60, -40, -420, 330, 11); road(-60, -40, -60, -900, 8); road(-60, -40, 76, -40, 8);
  b.box([-430, 24, 380], [84, 48, 58], { mat: MAT.cladding, col: '#a9b1bb' });
  b.box([-430, 20, 350.9], [30, 40, .4], { mat: MAT.cladding, col: '#5d636b' });
  b.box([-430, 48.6, 380], [86, 1.2, 60], { mat: MAT.steel, col: '#4a4d53' });
  b.box([-430, 44, 350.8], [84, 2, .3], { mat: MAT.matte, col: '#1d2a44' });
  for (let i = 0; i < 6; i++) b.box([-150 - i * 22 + R(i) * 6, 3, -120 - R(i, 1) * 50], [14 + R(i, 2) * 8, 6, 10 + R(i, 3) * 6], { mat: MAT.cladding, col: i % 2 ? '#c9c6bf' : '#9aa0a8', yaw: R(i, 4) * .3 });
  for (const [x, z] of [[90, 60], [104, 60]]) b.cyl([x, 6, z], [10, 12, 10], { mat: MAT.steel, col: '#e9e7e2' });
  // tree lines and far coast
  for (let i = 0; i < 26; i++) {
    const z = 520 + R(i) * 900, x = -2600 + i * 120 + R(i, 1) * 60, wd = 160 + R(i, 2) * 220, hh = 9 + R(i, 3) * 8;
    if (x > 520) continue;
    b.box([x, hh / 2, z], [wd, hh, 22 + R(i, 4) * 30], { mat: MAT.trees, col: '#3d4a2a', seed: R(i, 5), yaw: (R(i, 6) - .5) * .2 });
  }
  for (let i = 0; i < 14; i++) b.box([-700 - R(i, 7) * 900, 6, -300 + i * 80], [30 + R(i, 8) * 40, 12 + R(i, 9) * 6, 70 + R(i) * 60], { mat: MAT.trees, col: '#36422a', seed: R(i, 10) });
  return b.done();
}

// ---------------------------------------------------------------- light

export const LIGHTS = {
  morning: {
    sky: { zen: '#1d4b98', hor: '#b4c9de', low: '#6f7782', sun: [.62, .42, -.66], glow: '#ffe6c4', cloud: '#f6f2ec' },
    light: { sun: [.62, .45, -.64], sunCol: '#fff0da', sunK: 2.9, sky: '#8fb0de', gnd: '#6a604e', amb: .62, shadow: { centre: [-10, 24, 0], extent: [150, 110] } },
    fog: { col: '#b9c8d6', d: .00016, h: .0035 }, exposure: .8, floods: 0,
  },
  dawn: {
    sky: { zen: '#29457c', hor: '#f0b88f', low: '#2d2e33', sun: [.78, .17, -.6], glow: '#ff9c5a', cloud: '#e9bba6', disc: 1 },
    light: { sun: [.78, .3, -.55], sunCol: '#ffc493', sunK: 2.6, sky: '#6d8dc4', gnd: '#5d4c3d', amb: .58, shadow: { centre: [-10, 24, 0], extent: [170, 120] } },
    fog: { col: '#c9b2a4', d: .00015, h: .004 }, exposure: .95, floods: 0,
  },
  night: {
    sky: { zen: '#03050b', hor: '#141c32', low: '#08090c', sun: [-.4, .5, .3], glow: '#000000', cloud: '#1a2236', stars: 1 },
    light: { sun: [-.4, .5, .3], sunCol: '#90a6d4', sunK: .1, sky: '#1b2438', gnd: '#141110', amb: .3 },
    fog: { col: '#161d2c', d: .00022, h: .004 }, exposure: 1.25, floods: 1,
  },
};
const FLOODS = [[-36, 26, -40, 55, '#ffe2b5', 9], [38, 26, -38, 55, '#ffe2b5', 9], [-40, 26, 36, 55, '#ffe2b5', 7], [40, 26, 38, 55, '#ffe2b5', 7]];

const SITE = { parts: null, vehicle: null };
/** The scene for a light ('dawn', 'day', 'night'). */
export function scene(light = 'morning') {
  SITE.parts ??= site(); SITE.vehicle ??= vehicle();
  const L = LIGHTS[light] || LIGHTS.morning;
  return { parts: SITE.parts, sky: L.sky, light: L.light, fog: L.fog, exposure: L.exposure, spots: L.floods ? FLOODS : [], floods: L.floods, name: light };
}

// ---------------------------------------------------------------- the moment

/** Height of the engines' base above the mount, metres, t s after liftoff (11.6 km at one minute). */
const h0 = t => 1.55 * t * t + .028 * t * t * t, v0 = t => 3.1 * t + .084 * t * t, H60 = h0(60), V60 = v0(60);
export const altitude = t => (t <= 0 ? 0 : t < 60 ? h0(t) : H60 + V60 * (t - 60) + 1.2 * (t - 60) * (t - 60));
/** Climb rate, m/s. */
const climb = t => (t <= 0 ? 0 : t < 60 ? v0(t) : V60 + 2.4 * (t - 60));
/** Lean toward the sea, radians; the path leans with it (the vehicle flies along its axis). */
const pitch = t => (t > 9 ? Math.min(38, .075 * (t - 9) * (t - 9)) * deg : 0);
/** Speed in km/h along the path. */
export const speed = t => climb(t) / Math.cos(pitch(t)) * 3.6;
/** How far out to sea, metres: the climb rate times the lean, summed (a table every 50 ms). */
const DOWN = (() => { const a = new Float32Array(18001); for (let i = 1; i < a.length; i++) { const t = (i - .5) * .05; a[i] = a[i - 1] + climb(t) * Math.tan(pitch(t)) * .05; } return a; })();
const downrange = t => { if (t <= 0) return 0; const f = Math.min(t, 899.99) / .05, i = Math.floor(f); return DOWN[i] + (DOWN[i + 1] - DOWN[i]) * (f - i); };
/** Engine thrust 0..1: start at −3 s, full just before zero. */
export const thrust = t => clamp(smooth(-3.05, -2.2, t) * .6 + smooth(-1.7, -.25, t) * .4);
const timeAt = h => { let lo = 0, hi = 900; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (altitude(m) < h) lo = m; else hi = m; } return lo; };

/** Where the vehicle is: [x, y, z] of the engines' base, and its lean. */
export function poseAt(t) {
  return { p: [downrange(t), VEHICLE.base + altitude(t), 0], a: pitch(t) };
}
/** A vehicle-local point (y up from the engines' base) in the world at t. */
export function onVehicle(t, q) {
  const { p, a } = poseAt(t), c = Math.cos(-a), s = Math.sin(-a);
  return [p[0] + c * q[0] - s * q[1], p[1] + s * q[0] + c * q[1], p[2] + q[2]];
}

const WIND = [2.6, 0, .8];
function puffAt(out, p0, v0, kd, buoy, age, r0, gr, dens, glow, seed, tint) {
  if (dens < .004) return;
  const e = (1 - Math.exp(-kd * age)) / kd;
  out.push(p0[0] + v0[0] * e + WIND[0] * age, p0[1] + v0[1] * e + buoy * age, p0[2] + v0[2] * e + WIND[2] * age,
    r0 + gr * Math.pow(age, .6), dens, glow, seed, 0, 1, 1, tint, 0);
}

/** The steam, vapour and smoke at t: 12 floats a puff (see World.sortPuffs). */
function puffs(t) {
  const P = [];
  // vapour from the oxidiser vents until the engines start: cold, it sinks and drifts off
  if (t < 1) for (const [vy, vr, step] of [[29.4, 1, .18], [38.4, .7, .3]]) {
    const i1 = Math.floor(t / step);
    for (let i = i1 - Math.ceil(3 / step); i <= i1; i++) {
      const ts = i * step, age = t - ts; if (age < 0 || age > 3 || ts > -2.4) continue;
      const p0 = onVehicle(Math.min(ts, 0), [-1.6, vy, 0]);
      puffAt(P, p0, [-3 - R(i, 1) * 1.5, -.6, (R(i, 2) - .5) * 1.6], 1.4, -.7, age, .3 * vr, .9 * vr, .34 * smooth(0, .25, age) * (1 - smooth(1.2, 3, age)), 0, R(i, 3), 1);
    }
  }
  if (t < -3.2) return P;
  const k0 = ts => thrust(ts);
  // the trench throws steam out to both sides
  for (let i = 0, ts = -3.05; ts <= Math.min(t, 9); i++, ts += .11) {
    const age = t - ts, s = i % 2 ? 1 : -1, k = k0(ts) * (ts > 4 ? 1 - smooth(4, 9, ts) : 1);
    if (k < .02) continue;
    puffAt(P, [s * 34, 2.5, (R(i, 4) - .5) * 7], [s * (24 + 18 * R(i, 5)) * (.5 + .5 * k), 4 + 10 * R(i, 6), (R(i, 7) - .5) * 14], .55, 1.4, age,
      2.5 + 2 * R(i, 8), 6.8 + 2.5 * R(i, 9), .95 * k * smooth(0, .2, age) * (1 - smooth(10, 20, age)), .35 * Math.exp(-age * 2.4) * k, R(i, 10), 1);
  }
  // and round the mount, rising
  for (let i = 0, ts = -2.6; ts <= Math.min(t, 5); i++, ts += .16) {
    const age = t - ts, a = R(i, 11) * Math.PI * 2, k = k0(ts) * (1 - smooth(1.5, 5, ts));
    if (k < .02) continue;
    const sp = 6 + 7 * R(i, 12);
    puffAt(P, [Math.sin(a) * 6, 3 + 4 * R(i, 13), Math.cos(a) * 6], [Math.sin(a) * sp, 2.5 + 3 * R(i, 14), Math.cos(a) * sp], .8, 1.6, age,
      3.5 + R(i, 15) * 2, 4.6, .85 * k * smooth(0, .25, age) * (1 - smooth(9, 18, age)), .35 * Math.exp(-age * 2.2) * k, R(i, 16), 1);
  }
  // the trail: puffs left on a ladder of heights, so they stay put while the vehicle climbs away.
  // Low down a coarse ladder (spaced wider with height: the wide cameras see it from afar, up to a
  // few hundred metres); right behind the vehicle a fine one that climbs with it (what the tracker
  // sees). The two cross-fade 200 to 300 m behind the vehicle.
  if (t > 0) {
    const hv = altitude(t);
    const trail = (h, i, near) => {
      const ts = timeAt(h), age = t - ts, back = hv - h, hh = Math.min(h, 700);
      const on = Math.max(smooth(.1, .8, age), smooth(16, 42, back)) * (1 - smooth(40, 140, age)) * (1 - smooth(12000, 45000, h) * .8);
      const mixIn = near ? 1 - smooth(200, 300, back) : smooth(200, 300, back);
      puffAt(P, onVehicle(ts, [0, -24, 0]), [(R(i, 17) - .5) * 6, -18, (R(i, 18) - .5) * 6], 1.8, .5, age,
        1.8 + hh * .012, 3 + hh * .004, .8 * on * mixIn, .25 * Math.exp(-age * 3), R(i, 19), .96);
    };
    for (let h = 26, i = 0; h < Math.min(hv, 700) && i < 60; h += 3.2 + h * .06, i++) if (hv - h > 200) trail(h, i, false);
    for (let k = Math.max(5, Math.ceil((hv - 300) / 6)); k * 6 < hv; k++) trail(k * 6, 1000 + k, true);
  }
  return P;
}

/** Light inside the cloud: how much sun and sky reach each puff past the others. */
function lightPuffs(P, sun) {
  const n = P.length / 12;
  for (let i = 0; i < n; i++) {
    const o = i * 12; let sh = 0, oc = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const q = j * 12, dx = P[q] - P[o], dy = P[q + 1] - P[o + 1], dz = P[q + 2] - P[o + 2], rj = P[q + 3], dj = P[q + 4];
      const s = dx * sun[0] + dy * sun[1] + dz * sun[2];
      if (s > 0) {
        const px = dx - s * sun[0], py = dy - s * sun[1], pz = dz - s * sun[2], dp = Math.hypot(px, py, pz);
        sh += dj * Math.max(0, 1 - dp / (rj * 1.15)) * Math.min(1, rj / 8);
      }
      const d = Math.hypot(dx, dy, dz);
      if (dy > 0) oc += dj * Math.max(0, 1 - d / (P[o + 3] + rj)) * .8;
    }
    P[o + 8] = Math.exp(-.85 * sh); P[o + 9] = .45 + .55 * Math.exp(-.35 * oc);
  }
}

/** The swing arms (moving), the igniters' sparks. */
function moving(t) {
  const b = new Parts(), steel = { mat: MAT.steel, col: '#7a7f87' };
  ARMS.forEach((A, i) => {
    const y = VEHICLE.base + A.y, L = TOWER.face - -1.7, swing = smooth(A.at[0], A.at[0] + 2.4, t) * 72 * deg;
    const px = TOWER.face, pz = TOWER.z - 1.2, c = Math.cos(-swing), s = Math.sin(-swing);
    const cx = px + c * Math.abs(L) / 2, cz = pz - s * Math.abs(L) / 2;
    b.box([cx, y, cz], [Math.abs(L), 1.3, 1.5], { ...steel, yaw: -swing });
    b.box([cx, y + .9, cz], [Math.abs(L), .25, .25], { ...steel, yaw: -swing, col: '#9aa0a8' });
    const ex = px + c * (Math.abs(L) + .2), ez = pz - s * (Math.abs(L) + .2);
    b.box([ex, y, ez], [.5, 2.2, 1.8], { mat: MAT.steel, col: '#d9d4c8', yaw: -swing });
  });
  if (t > -3.7 && t < -1.8) for (let i = 0; i < 46; i++) {
    const t0 = -3.6 + R(i, 20) * .9, age = t - t0; if (age < 0 || age > .9) continue;
    const a = R(i, 21) * Math.PI * 2, v = 5 + 9 * R(i, 22);
    const p = [Math.sin(a) * (1 + v * age), 8.3 - 3.5 * age - 4.9 * age * age, Math.cos(a) * (1 + v * age)];
    b.box(p, [.09, .09, .09], { mat: MAT.emit, col: '#ffd39a', k: 14 * (1 - age) });
  }
  return b.done();
}

/** The flame: one plume under the cluster and a bright core under each engine (vehicle-local). */
function flames(t, k) {
  const b = new Parts(), grow = clamp((t + 3.05) / 2.6), len = t < 0 ? .25 + .75 * grow : 1;
  // the plume swells as the air thins
  const thin = smooth(6000, 50000, altitude(t)), L = (30 + Math.min(t, 20) * .6) * (1 + 1.3 * thin), w = 5.6 * (1 + 2.4 * thin);
  b.plume([0, -1.7 - L / 2, 0], [w, L, w], { raw: [len, .1, .37], k: k * (t < 0 ? .6 : .85) * (1 - .35 * thin) });
  for (const [x, z] of [[0, 0], [.82, .82], [-.82, .82], [.82, -.82], [-.82, -.82]]) b.plume([x, -1.7 - 3.2, z], [.95, 6.4, .95], { raw: [Math.min(1, len * 1.4), 0, x + z * 3 + .5], k: k * .9 });
  return b.done();
}

const STATE = new Map();
/** The whole moment at t (seconds from zero), for one light. */
export function stateAt(t, light = 'morning') {
  const key = `${t.toFixed(4)}|${light}`;
  if (STATE.has(key)) return STATE.get(key);
  const sc = scene(light), k = thrust(t), { p, a } = poseAt(t), [model, inv] = M4.poseZ(p, -a);
  const P = puffs(t); lightPuffs(P, v3.norm(sc.light.sun));
  const fpos = onVehicle(t, [0, -8, 0]);
  const spots = k > 0 ? [[fpos[0], fpos[1], fpos[2], 30, '#ff9a4a', 9 * k]] : [];
  const st = {
    key, time: t, vehicle: { parts: SITE.vehicle, model, inv }, dyn: moving(t), flames: k > 0 ? flames(t, k) : null,
    puffs: { data: new Float32Array(P), n: P.length / 12 }, spots, flame: { pos: fpos, k, light: 2.5 },
    frost: 1 - smooth(-2, 10, t) * .6, thrust: k, scorch: .8, wet: smooth(-14, -4, t), groups: [1, sc.floods ? 1.6 : 0],
  };
  if (STATE.size > 6) STATE.delete(STATE.keys().next().value);
  STATE.set(key, st);
  return st;
}

// ---------------------------------------------------------------- the cameras

/** How high a camera on the ground follows the vehicle: up to cap metres, back to the pad later. */
const follow = (t, cap) => Math.min(poseAt(t).p[1], cap) * (1 - smooth(20, 34, t)) + VEHICLE.base * smooth(20, 34, t);
/** A soft maximum: the camera eases into following instead of starting with a jolt. */
const smax = (a, b, k) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
/** Vertical field of view that fits a box of w × h metres at distance d into a cell of aspect a. */
const fit = (w, h, d, a) => 2 * Math.atan(Math.max(h / 2, w / 2 / a) / d) / deg;
const wob = (t, s, amp) => [(hash(Math.floor(t * 12), s) - .5) * amp, (hash(Math.floor(t * 12), s + 1) - .5) * amp];

/**
 * The cameras: label (German), what they are, and cam(t, aspect) → {eye, at, fov, near, far}.
 * look: the finish the cell gets (see Look in mission.js).
 */
export const CAMS = {
  pad: {
    label: 'Rampe', what: 'the pad from the press site, long lens', look: 'broadcast',
    cam(t, a) {
      const eye = [-330, 15, -1250], at = [-6, smax(36, follow(t - .15, 260) + 18, 12), 0], d = v3.len(v3.sub(at, eye));
      return { eye, at, fov: fit(100, 86, d, a), near: 20, far: 9000, fog: .8, exposure: 1 - .2 * thrust(t) };
    },
  },
  engines: {
    label: 'Triebwerke', what: 'the engines from the mount', look: 'speed',
    cam(t, a) {
      const [jx, jy] = t > -3 && t < 4 ? wob(t, 3, .05 * thrust(t)) : [0, 0];
      return { eye: [7.2, 8.7, -5.6], at: [.1 + jx, 10.3 + jy, .2], fov: fit(7.2, 5, 9.4, a), near: .2, far: 4000, exposure: 1 - .55 * thrust(t) };
    },
  },
  tower: {
    label: 'Turm', what: 'down the vehicle from the tower', look: 'wide',
    cam(t, a) {
      const [jx, jy] = t > -3 && t < 6 ? wob(t, 7, .12 * thrust(t)) : [0, 0];
      return { eye: [-7.6, 51, -4.2], at: [.4 + jx, 18 + jy, .6], fov: fit(20, 30, 34, a) * 1.05, near: .3, far: 5000, exposure: 1 - .35 * thrust(t) };
    },
  },
  track: {
    label: 'Verfolgung', what: 'the long-range tracker, miles away', look: 'tracker',
    cam(t, a) {
      // it lags a little behind the climb (a few metres at most), the frame tightens after liftoff;
      // from T+45 s a second station far up the coast takes over, which sees the climb from the side
      const z = smooth(0, 5, t), eye = t < 45 ? [-5200, 4, -2700] : [-2000, 4, -30000];
      const c = onVehicle(t, [0, mix(28, -5, z) - Math.min(.25 * climb(t), 5), 0]), d = v3.len(v3.sub(c, eye));
      const [jx, jy] = wob(t * .5, 11, t > 0 ? 1.2 : .25);
      return { eye, at: [c[0] + jx, c[1] + jy, c[2]], fov: fit(mix(70, 150, z), mix(76, 150, z), d, a), near: t > 12 ? Math.max(50, d * .5) : 50, far: Math.max(20000, d * 1.6), fog: .25, exposure: mix(.62, .85, smooth(15, 60, t)) };
    },
  },
  onboard: {
    label: 'Bordkamera', what: 'on stage two, looking down the side', look: 'onboard',
    cam(t, a) {
      const eye = onVehicle(t, [-1.95, 37.5, -.9]), at = onVehicle(t, [-3.6, 0, -2.6]);
      return { eye, at, fov: Math.max(70, fit(14, 30, 37, a)), near: .2, far: 9000, roll: 0 };
    },
  },
  drone: {
    label: 'Luftbild', what: 'the site from a drone', look: 'clean',
    cam(t, a) {
      const v = follow(t - .3, 220), eye = [-330 + Math.max(-60, Math.min(60, t)) * 1.2, 150, -420], at = [6, smax(22, .6 * v + 10, 15), 20];
      return { eye, at, fov: fit(330, Math.max(200, .8 * v + 110), v3.len(v3.sub(at, eye)), a), near: 5, far: 12000, fog: .7 };
    },
  },
  deck: {
    label: 'Starttisch', what: 'the base from the far corner of the mount', look: 'speed',
    cam(t, a) {
      const [jx, jy] = t > -3 && t < 3 ? wob(t, 5, .08 * thrust(t)) : [0, 0];
      return { eye: [13.5, 9.4, 10.5], at: [-1 + jx, 14.5 + jy, -.5], fov: fit(16, 13, 18, a), near: .3, far: 5000, exposure: 1 - .5 * thrust(t) };
    },
  },
  mast: {
    label: 'Blitzmast', what: 'from the top of a lightning mast', look: 'wide',
    cam(t, a) {
      return { eye: [39.5, 84, -38.5], at: [-2, smax(32, follow(t - .1, 200) + 16, 12), 2], fov: fit(46, 64, 74, a), near: .5, far: 6000, exposure: 1 - .25 * thrust(t) };
    },
  },
  beach: {
    label: 'Strand', what: 'from the beach, across the sea', look: 'broadcast',
    cam(t, a) {
      const eye = [705, 2.2, -760], at = [0, smax(30, follow(t - .2, 320) + 20, 14), 0];
      return { eye, at, fov: fit(150, 100, v3.len(v3.sub(at, eye)), a), near: 5, far: 9000, fog: .85 };
    },
  },
};
export const CAM_NAMES = Object.keys(CAMS);
/** A camera by name, forgiving: German labels and a few other words work too. */
export function camOf(name) {
  const s = String(name ?? '').trim().toLowerCase();
  const alias = { rampe: 'pad', triebwerke: 'engines', engine: 'engines', turm: 'tower', verfolgung: 'track', tracker: 'track', tracking: 'track', bord: 'onboard', bordkamera: 'onboard', luft: 'drone', luftbild: 'drone', drohne: 'drone', starttisch: 'deck', blitzmast: 'mast', strand: 'beach' };
  return CAMS[s] ? s : alias[s] || null;
}

export { World };
