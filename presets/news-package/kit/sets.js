// The channel's sets, all made in code for world.js: the virtual studio (a curved LED wall, a desk,
// light fins, a glossy floor that mirrors them) and three b-roll locations of our own, a city at
// blue hour across a river, a container port at dawn, an aisle in a data centre, each with its
// camera move for every format. `Film` renders a set and finishes the picture like a broadcast
// camera: bloom on the lights, a soft vignette, fine grain. Nothing here shows a real place.
import { World, Boxes, MAT, camera } from './world.js';
import { hash, clamp, mix, smooth, easeInOut, v3 } from './m.js';

export const BRAND = { blue: '#3341ff', deep: '#141a6b', signal: '#ff3b2f', paper: '#f4f1e8', night: '#060a16' };
const R = (i, j = 0) => hash(i * 1.37 + 4.1, j * 2.11 + .7);
const deg = Math.PI / 180;

/** A row of small boxes along a segment: diagonals and cables, since boxes only turn about y. */
function beam(b, p0, p1, t, o) {
  const d = v3.sub(p1, p0), L = v3.len(d), n = Math.max(1, Math.ceil(L / (t * 1.4)));
  const yaw = Math.atan2(d[0], d[2]), flat = Math.hypot(d[0], d[2]) > Math.abs(d[1]);
  for (let i = 0; i < n; i++) {
    const p = v3.add(p0, v3.mul(d, (i + .5) / n));
    b.box(p, flat ? [t, t, L / n * 1.15] : [t, L / n * 1.15, t], { ...o, yaw: flat ? yaw : 0 });
  }
}

// ---------------------------------------------------------------- the studio

const onArc = (W, th, r) => [W.cx + r * Math.sin(th), W.cz - r * Math.cos(th)];

function studio() {
  const b = new Boxes(), W = { cx: 0, cz: 1, r: 11, half: 60 * deg, y0: .6, h: 4.8 };
  b.box([0, -.05, -6], [80, .1, 70], { mat: MAT.floor, col: '#0b1020', k: 1.2, ph: .95 });
  // the LED wall: panels on an arc, a plinth with a white line, a blue trim on top
  const N = 56, arc = 2 * W.half;
  for (let i = 0; i < N; i++) {
    const th = -W.half + arc * (i + .5) / N, x = W.cx + W.r * Math.sin(th), z = W.cz - W.r * Math.cos(th), w = W.r * arc / N * 1.01;
    b.box([x, W.y0 + W.h / 2, z], [w * 1.05, W.h, .14], { yaw: -th, mat: MAT.screen, col: '#05060a' });
    const [px, pz] = onArc(W, th, W.r + .14), [qx, qz] = onArc(W, th, W.r + .3);
    b.box([px, W.y0 / 2, pz], [w, W.y0, .4], { yaw: -th, col: '#0a0d18' });
    b.box([x, W.y0 - .03, z], [w, .05, .18], { yaw: -th, mat: MAT.emit, col: '#dfe6ff', k: 1.6, group: 1 });
    b.box([x, W.y0 + W.h + .08, z], [w, .12, .2], { yaw: -th, mat: MAT.emit, col: BRAND.blue, k: 2.2, group: 1 });
    b.box([qx, W.y0 + W.h + .9, qz], [w, 1.6, .3], { yaw: -th, col: '#020306' });
  }
  // light fins beyond the wall's ends, and columns in the dark behind it
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const th = s * (64 + i * 3.2) * deg, r = W.r + .4 + i * .15;
    b.box([W.cx + r * Math.sin(th), 3.1, W.cz - r * Math.cos(th)], [.14, 6.2, .14], { mat: MAT.emit, col: i % 3 === 1 ? '#e8ecff' : BRAND.blue, k: i % 3 === 1 ? 2.2 : 3.4, group: 2 });
  }
  for (let i = 0; i < 9; i++) {
    const th = (-48 + i * 12) * deg, r = W.r + 3.2;
    b.box([r * Math.sin(th), 4, W.cz - r * Math.cos(th)], [.9, 8, .9], { yaw: -th, col: '#0c1124' });
  }
  // the desk: three slabs on a gentle curve, a glass top, a blue front with the channel's mark
  for (const [dx, yaw, w] of [[0, 0, 3.4], [-2.95, -24 * deg, 2.6], [2.95, 24 * deg, 2.6]]) {
    const z = -2.4 - Math.abs(dx) * .32;
    b.box([dx, .5, z], [w, 1, .75], { yaw, col: '#151a2e' });
    b.box([dx, 1.03, z + .02], [w + .1, .05, .95], { yaw, mat: MAT.glass, col: '#9fb0d8' });
    b.box([dx + Math.sin(yaw) * .39, .52, z + Math.cos(yaw) * .39], [w - .1, .62, .02], { yaw, mat: MAT.emit, col: BRAND.blue, k: 1.25, group: 3 });
    b.box([dx + Math.sin(yaw) * .4, .9, z + Math.cos(yaw) * .4], [w - .1, .03, .02], { yaw, mat: MAT.emit, col: '#ffffff', k: 1.4, group: 3 });
  }
  b.box([-.13, .52, -1.995], [.26, .26, .02], { mat: MAT.emit, col: '#ffffff', k: 2.4, group: 3 });
  b.box([.13, .52, -1.995], [.26, .26, .02], { mat: MAT.emit, col: BRAND.signal, k: 2.4, group: 3 });
  // floor rings round the desk
  for (let i = 0; i < 140; i++) {
    const a = i / 140 * Math.PI * 2, a2 = (i + .5) / 140 * Math.PI * 2;
    b.box([Math.sin(a2) * 5.2, .012, -2.4 - Math.cos(a2) * 5.2], [5.2 * Math.PI * 2 / 140 * .96, .02, .07], { yaw: -a2, mat: MAT.emit, col: BRAND.blue, k: 1.6, group: 4 });
    if (i % 2 === 0) b.box([Math.sin(a) * 6.6, .012, -2.4 - Math.cos(a) * 6.6], [.5, .02, .03], { yaw: -a, mat: MAT.emit, col: '#cfd8ff', k: .55, group: 4 });
  }
  // two light boxes at the sides and the lighting grid overhead
  for (const s of [-1, 1]) {
    b.box([s * 8.2, 2.2, 2.4], [1.6, 3.6, .12], { yaw: s * -58 * deg, mat: MAT.glass, col: '#0a0f2c', emi: BRAND.deep, k: .55, group: 2 });
    b.box([s * 8.2, 2.2, 2.4], [1.7, 3.7, .08], { yaw: s * -58 * deg, col: '#10142a' });
    b.box([s * 8.2 + s * .02, 4.06, 2.4], [1.6, .05, .14], { yaw: s * -58 * deg, mat: MAT.emit, col: '#dfe6ff', k: 1.4, group: 2 });
  }
  for (let ix = -3; ix <= 3; ix++) for (let iz = 0; iz < 4; iz++) {
    b.box([ix * 2.6, 11.4, -6 + iz * 3], [.9, .08, .5], { mat: MAT.emit, col: '#fff2dc', k: .4, group: 5 });
    b.box([ix * 2.6, 11.6, -6 + iz * 3], [1.1, .3, .7], { col: '#05060a' });
  }
  for (let iz = 0; iz < 4; iz++) b.box([0, 11.85, -6 + iz * 3], [20, .2, .2], { col: '#0a0c14' });
  return {
    boxes: b.done(), wall: W, refl: true, exposure: 1.35,
    sky: { zen: '#020309', hor: '#04060d', low: '#020308' },
    light: { sun: [.3, 1, .8], sunCol: '#2a3150', sunK: .5, sky: '#141b38', gnd: '#05070d', amb: .7 },
    fog: { col: '#070b1c', d: .012, h: .05 },
    spots: [[0, 4.2, 2.5, 4.5, '#fff1de', 5], [-6, 3, -4, 5, '#3b49ff', 6], [6, 3, -4, 5, '#3b49ff', 6], [0, 1.5, -6.5, 4, '#c8d2ff', 1.5]],
  };
}

// ---------------------------------------------------------------- a city at blue hour

function city() {
  const b = new Boxes();
  b.box([0, -.5, -120], [3000, 1, 280], { mat: MAT.water, col: '#0c1626', k: 1 });
  b.box([0, .75, 60], [3000, 2.5, 80], { col: '#141a24' });
  b.box([0, 1, -760], [3000, 2, 1000], { col: '#0d121b' });
  for (let i = -70; i <= 70; i++) b.box([i * 13, 6.2, -261], [.6, .6, .6], { mat: MAT.emit, col: '#ffcf8f', k: 8 });
  b.box([0, 1.5, -261.5], [3000, 3, 3], { col: '#232a36' });
  let n = 0;
  for (let row = 0; row < 16; row++) {
    const z0 = -282 - row * 34 - (row > 2 ? (row - 2) * 12 : 0);
    for (let x = -1000; x < 1000;) {
      const k = n++, w = 16 + R(k, 1) * 32, d = 16 + R(k, 2) * 22;
      const core = Math.exp(-Math.pow((x - 80) / 240, 2)) * (row > 1 ? 1 : .2);
      let h = 12 + R(k, 3) * 22 + core * (30 + R(k, 4) * 160) * (R(k, 16) > .3 ? 1 : .4) + (row > 7 ? row * 2.5 : 0);
      if (row < 2) h = Math.min(h, 20 + R(k, 5) * 14);
      const z = z0 - R(k, 6) * 14, glassy = h > 70 && R(k, 7) > .5;
      const col = ['#1b2333', '#222838', '#262b36', '#171f2c', '#2b2f3a', '#2a2a30'][Math.floor(R(k, 8) * 6)];
      const lit = .16 + R(k, 10) * .3;
      b.box([x + w / 2, h / 2 + 2, z], [w, h, d], { mat: glassy ? MAT.glass : MAT.facade, col: glassy ? '#0f1b2c' : col, seed: R(k, 9), k: lit, emi: glassy ? '#000000' : '#ffffff' });
      if (!glassy && h > 60 && R(k, 17) > .35) {
        // a setback: a narrower block on top, and a mast
        const h2 = h * (.18 + R(k, 18) * .3);
        b.box([x + w / 2, h + 2 + h2 / 2, z], [w * .62, h2, d * .62], { mat: MAT.facade, col, seed: R(k, 19), k: lit * 1.2, emi: '#ffffff' });
        h += h2;
        if (R(k, 20) > .5) { b.box([x + w / 2, h + 2 + 9, z], [.7, 18, .7], { col: '#3a3f4a' }); h += 18; }
      }
      if (glassy) {
        for (const sx of [-1, 1]) b.box([x + w / 2 + sx * w / 2, h / 2 + 2, z + d / 2], [.5, h, .5], { mat: MAT.emit, col: '#bcd4ff', k: 1.3 });
        b.box([x + w / 2, h + 2.5, z], [w * .7, 1, d * .7], { mat: MAT.emit, col: R(k, 11) > .5 ? '#ffffff' : '#8fb2ff', k: 1.2 });
        if (R(k, 12) > .4) b.box([x + w / 2, h * (.3 + .4 * R(k, 13)), z + d / 2 + .1], [w * .98, 3.2, .2], { mat: MAT.emit, col: '#ffd7a0', k: .7 });
      }
      if (h > 60) b.box([x + w / 2, h + 3, z], [1, 1, 1], { mat: MAT.emit, col: '#ff2a1a', k: 10, seed: 1, ph: R(k, 14) });
      x += w + 4 + R(k, 15) * 16;
    }
  }
  // a bridge across the river, its lamps, and traffic on it
  const B0 = [90, 0, 25], B1 = [20, 0, -262], yaw = Math.atan2(B1[0] - B0[0], B1[2] - B0[2]), L = Math.hypot(B1[0] - B0[0], B1[2] - B0[2]);
  const mid = [(B0[0] + B1[0]) / 2, 12, (B0[2] + B1[2]) / 2];
  b.box(mid, [22, 2, L], { yaw, col: '#2c3240' });
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, p = [mix(B0[0], B1[0], t), 0, mix(B0[2], B1[2], t)];
    for (const s of [-1, 1]) b.box([p[0] + Math.cos(yaw) * s * 10.6, 18, p[2] - Math.sin(yaw) * s * 10.6], [.7, .7, .7], { mat: MAT.emit, col: '#ffcf8a', k: 10 });
    if (i % 6 === 3) b.box([p[0], 5.5, p[2]], [8, 11, 5], { yaw, col: '#1d222c' });
  }
  const dynamic = time => {
    const d = new Boxes();
    for (let i = 0; i < 34; i++) {
      const dir = i % 2 ? 1 : -1, sp = 9 + R(i, 20) * 5, t = ((R(i, 21) * L + dir * time * sp) % L + L) % L / L;
      const p = [mix(B0[0], B1[0], t), 13.6, mix(B0[2], B1[2], t)], off = dir * (2.6 + 3.4 * (i % 4 < 2 ? 0 : 1));
      d.box([p[0] + Math.cos(yaw) * off, p[1], p[2] - Math.sin(yaw) * off], [1.6, .8, 2.6], { yaw, mat: MAT.emit, col: dir > 0 ? '#fff3dc' : '#ff3a24', k: dir > 0 ? 10 : 7 });
    }
    return d.done();
  };
  return {
    boxes: b.done(), dynamic, refl: true, exposure: 1.5,
    sky: { zen: '#0a1736', hor: '#4f6f9f', low: '#22304a', sun: [-.2, -.04, -.98], glow: '#ff9259', cloud: '#2c3d63', stars: .35 },
    light: { sun: [-.4, .35, -.8], sunCol: '#3c4c78', sunK: .55, sky: '#2b3f6b', gnd: '#0b0f18', amb: .55 },
    fog: { col: '#3a5480', d: .0011, h: .0035 },
    spots: [],
  };
}

// ---------------------------------------------------------------- a container port at dawn

const BOXCOL = ['#a8412f', '#2d5d8c', '#8b9095', '#3c744a', '#c8a03a', '#d2d4d0', '#6c3b2f', '#22406e', '#c06a2c', '#5a6e7c'];

function port() {
  const b = new Boxes();
  b.box([0, -.5, 300], [3000, 1, 600], { mat: MAT.water, col: '#142231', k: .95 });
  b.box([0, 1.25, -300], [3000, 2.5, 600], { col: '#4a4c50' });
  b.box([0, 1.2, .6], [3000, 2.4, 1.2], { col: '#2c2e33' });
  // the ship: hull, red waterline, bridge and funnel, containers on deck
  b.box([10, 5, 23], [262, 14, 32], { col: '#1e2732' });
  b.box([10, .7, 23], [262.6, 1.4, 32.6], { col: '#7d2621' });
  for (const s of [-1, 1]) b.box([146, 5, 23 + s * 7.5], [24, 14, 17], { yaw: s * -24 * deg, col: '#1e2732' });
  b.box([-104, 23, 23], [13, 22, 30], { mat: MAT.facade, col: '#9da3aa', k: .35, seed: .31, emi: '#ffffff' });
  b.box([-104, 34.6, 23], [15, 1.2, 40], { col: '#d6d9dc' });
  b.box([-122, 20, 23], [8, 18, 9], { col: '#2a2f38' });
  b.box([-104, 36.5, 23], [.5, .5, .5], { mat: MAT.emit, col: '#ff3a24', k: 9, seed: 1, ph: .3 });
  let k = 0;
  for (let bay = 0; bay < 17; bay++) {
    const x = -88 + bay * 13.2, tiers = 3 + Math.floor(R(bay, 1) * 4);
    for (let row = 0; row < 12; row++) for (let t = 0; t < tiers - (row === 0 || row === 11 ? 1 : 0); t++) {
      b.box([x, 13.3 + t * 2.6, 9.2 + row * 2.5], [12.2, 2.55, 2.44], { mat: MAT.container, col: BOXCOL[Math.floor(R(k, 2) * BOXCOL.length)], seed: R(k++, 3) });
    }
  }
  // ship-to-shore cranes: legs on the quay, a boom out over the ship, an A-frame with stays
  for (const cx of [-62, -8, 46, 100]) {
    const col = '#b5442f', o = { col };
    for (const dx of [-8, 8]) for (const z of [-3, -31]) b.box([cx + dx, 22, z], [1.8, 44, 1.8], o);
    for (const z of [-3, -31]) b.box([cx, 42, z], [18, 2.2, 2.2], o);
    for (const dx of [-8, 8]) { b.box([cx + dx, 45.5, 2], [1.6, 2.6, 128], o); b.box([cx + dx, 18, -17], [1.4, 1.4, 28], o); }
    b.box([cx, 47.5, -14], [17, 4, 10], { col: '#d9dcdf' });
    for (const dx of [-7, 7]) {
      beam(b, [cx + dx, 44, -31], [cx + dx * .5, 72, -22], 1.3, o);
      beam(b, [cx + dx, 44, -3], [cx + dx * .5, 72, -22], 1.3, o);
      beam(b, [cx + dx * .5, 72, -22], [cx + dx, 46.5, 58], .45, { col: '#2b2b2e' });
      beam(b, [cx + dx * .5, 72, -22], [cx + dx, 46.5, 22], .45, { col: '#2b2b2e' });
      beam(b, [cx + dx * .5, 72, -22], [cx + dx, 46.5, -60], .45, { col: '#2b2b2e' });
    }
    b.box([cx, 73, -22], [.7, .7, .7], { mat: MAT.emit, col: '#ff3a24', k: 9, seed: 1, ph: R(cx, 5) });
    for (let i = 0; i < 4; i++) b.box([cx, 43.6, 10 + i * 12], [2.2, .5, 1.2], { mat: MAT.emit, col: '#ffd9a8', k: 6 });
    b.box([cx, 38, 30], [11, 2.6, 4], { col: '#d8b23a' });
    beam(b, [cx, 44.3, 30], [cx, 39.3, 30], .2, { col: '#222' });
  }
  // the yard: blocks of stacks, gantries over them, floodlight masts
  for (let blk = 0; blk < 5; blk++) for (let row = 0; row < 7; row++) for (let bay = 0; bay < 15; bay++) {
    const x = -180 + blk * 92 + bay * 6.3, z = -58 - row * 2.7 - Math.floor(row / 7) * 10 - (blk % 2) * 40;
    const h = Math.floor(R(blk * 300 + row * 20 + bay, 6) * 4.6);
    for (let t = 0; t < h; t++) b.box([x, 3.8 + t * 2.6, z], [6.05, 2.55, 2.44], { mat: MAT.container, col: BOXCOL[Math.floor(R(k, 7) * BOXCOL.length)], seed: R(k++, 8) });
  }
  for (let i = 0; i < 9; i++) {
    const x = -200 + i * 62, z = -48 - (i % 3) * 38;
    b.box([x, 20, z], [1, 40, 1], { col: '#5d6168' });
    b.box([x, 40.5, z + .8], [4, 1.4, 1.2], { mat: MAT.emit, col: '#ffe2b5', k: 7 });
  }
  b.box([400, 8, -900], [2000, 24, 200], { col: '#4a4f5c' });
  return {
    boxes: b.done(), refl: true, exposure: 1.25,
    sky: { zen: '#5b7aa6', hor: '#f4b46e', low: '#a08672', sun: [-.62, .07, -.78], glow: '#ffbd5c', cloud: '#dba27c' },
    light: { sun: [-.62, .16, -.78], sunCol: '#ffb987', sunK: 1.7, sky: '#7086b2', gnd: '#3d3330', amb: .75 },
    fog: { col: '#cdb19a', d: .0006, h: .008 },
    spots: [],
  };
}

// ---------------------------------------------------------------- a data-centre aisle

function servers() {
  const b = new Boxes();
  b.box([0, -.05, -20], [12, .1, 70], { mat: MAT.floor, col: '#1b212c', k: .6, ph: .6 });
  b.box([0, 3.45, -20], [12, .1, 70], { col: '#0b0e14' });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 40; i++) {
      const z = 2 - i * .62 - Math.floor(i / 10) * .9;
      b.box([s * 1.5, 1.1, z], [.6, 2.2, 1.2], { yaw: s * -90 * deg, mat: MAT.rack, col: '#2a2f38', seed: R(i, s + 3), k: 1 });
    }
    b.box([s * 1.5, 2.72, -20], [.36, .1, 70], { col: '#6a5f2e' });
    b.box([s * 2.3, 1.7, -20], [.1, 3.4, 70], { col: '#11151d' });
    b.box([s * .92, 2.95, -20], [.04, .9, 70], { mat: MAT.glass, col: '#1d2a3a' });
  }
  for (let i = 0; i < 12; i++) b.box([0, 3.36, 1 - i * 4], [.16, .05, 2.6], { mat: MAT.emit, col: '#e2ebff', k: 7 });
  b.box([0, 1.4, -31], [1.9, 2.8, .1], { mat: MAT.emit, col: '#2a5bff', k: 1.8 });
  b.box([0, 1.4, -31.1], [2.6, 3.4, .1], { col: '#0d1118' });
  return {
    boxes: b.done(), refl: true, exposure: 1.45,
    sky: { zen: '#000000', hor: '#03050a', low: '#000000' },
    light: { sun: [.2, 1, .3], sunCol: '#141a26', sunK: .4, sky: '#1c2840', gnd: '#080a10', amb: .6 },
    fog: { col: '#0b1428', d: .035, h: 0 },
    spots: [[0, 3.1, 0, 3.2, '#dfe8ff', 4], [0, 3.1, -6, 3.2, '#dfe8ff', 4], [0, 3.1, -12, 3.2, '#dfe8ff', 4], [0, 3.1, -18, 3.2, '#dfe8ff', 4], [0, 3.1, -24, 3.2, '#dfe8ff', 4], [0, 2, -30, 3, '#2a5bff', 3]],
  };
}

const BUILD = { studio, city, port, servers };
const cache = {};
/** A set by name: studio, city, port, servers (built once). */
export const set = name => (cache[name] ||= BUILD[name] ? BUILD[name]() : BUILD.city());
export const PICTURES = { city: 'Stadt', port: 'Hafen', servers: 'Rechenzentrum' };
/** A point in each picture a pin can stand on: the new bridge, a crane's top, the aisle's end. */
export const ANCHORS = { city: [51.5, 13, -133], port: [46, 74, -22], servers: [0, 1.6, -31] };
export const pictureOf = v => (PICTURES[v] ? v : Object.keys(PICTURES).find(k => PICTURES[k].toLowerCase() === String(v).toLowerCase()) || 'city');

/**
 * The camera of a set at time t (seconds into the block) for a frame W × H. Every set has one
 * slow move that reads as footage: the city drifts along the river, the port glides past the
 * cranes, the aisle dollies forward. o.push (0..1) on the studio moves the camera into the wall.
 */
export function shotOf(name, W, H, t, o = {}) {
  const a = W / H, tall = a < .8, sq = !tall && a < 1.2, s = o.speed ?? 1, tt = t * s + (o.from || 0);
  if (name === 'studio') {
    const q = o.shot || 'wide';
    const sway = Math.sin(tt * .21) * .25;
    let eye, at, fov;
    if (q === 'crane') {
      const k = easeInOut(clamp(tt / (o.dur || 4)));
      eye = [mix(-5.5, 0, k) + sway, mix(7.5, 2.2, k), mix(16, 10.5, k)]; at = [0, mix(1.2, tall ? 1.4 : sq ? 2.1 : 2.5, k), -6]; fov = tall ? 64 : sq ? 54 : 44;
    } else if (q === 'side') {
      eye = [6.5 - tt * .12, 2.3, 7.2]; at = [-.5, tall ? 1.3 : 2.2, -5]; fov = tall ? 62 : sq ? 50 : 40;
    } else {
      eye = [sway - tt * .08, 2.15, 10.2 - tt * .07]; at = [0, tall ? 1.2 : sq ? 2.1 : 2.6, -6]; fov = tall ? 66 : sq ? 54 : 44;
    }
    if (o.push) {
      const k = easeInOut(o.push), wallY = 3.0;
      const near = tall ? -4.9 : sq ? -4.6 : -3.4;
      eye = v3.mix(eye, [0, wallY, near], k); at = v3.mix(at, [0, wallY, -10], k); fov = mix(fov, tall ? 32 : sq ? 36 : 40, k);
    }
    return { eye, at, fov };
  }
  if (name === 'port') {
    const x = -230 + tt * 2.4;
    return { eye: [x, 15 + tt * .12, 200 - tt * .6], at: [x * .25 + 10, tall ? 34 : 26, 0], fov: tall ? 62 : sq ? 48 : 36 };
  }
  if (name === 'servers') {
    const z = 4.5 - tt * .55;
    return { eye: [.22 + Math.sin(tt * .5) * .04, 1.55 + Math.sin(tt * .9) * .015, z], at: [-.05, tall ? 1.45 : 1.35, z - 20], fov: tall ? 74 : sq ? 60 : 50 };
  }
  const x = -40 + tt * 2.6;
  return { eye: [x, 13 + tt * .1, 60], at: [x * .5 + 150, tall ? 95 : 62, -700], fov: tall ? 54 : sq ? 40 : 30 };
}

// ---------------------------------------------------------------- the film camera's finish

function grainTile() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 128 + (hash(i * .713, 3.1) - .5) * 120; im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0); return c;
}

export class Film {
  constructor() { this.world = new World(); this.small = document.createElement('canvas'); this.tiny = document.createElement('canvas'); this.grain = null; }

  /** Renders a set into the 2D context g: o {set, cam, time, wall, groups, spots, bloom, grain, vignette, filter, alpha}. */
  draw(g, W, H, o) {
    const S = set(o.set), cam = o.cam;
    if (o.wall && o.wall.picture) {
      const P = set(o.wall.picture), pw = 1024, ph = 490;
      this.world.render(P, shotOf(o.wall.picture, pw, ph, o.wall.picTime ?? o.time, { from: o.wall.picFrom || 0 }), pw, ph, { time: o.time, into: 'pic' });
    }
    const C = this.world.render(S, cam, W, H, { time: o.time, wall: o.wall && { canvas: o.wall.canvas, gain: o.wall.gain, pic: !!o.wall.picture }, groups: o.groups, spots: o.spots });
    g.save();
    g.globalAlpha = o.alpha ?? 1;
    if (o.filter) g.filter = o.filter;
    g.drawImage(this.world.canvas, 0, 0, W, H);
    g.filter = 'none';
    const bl = o.bloom ?? .55;
    if (bl > 0) {
      const w1 = Math.round(W / 4), h1 = Math.round(H / 4), w2 = Math.round(W / 12), h2 = Math.round(H / 12);
      for (const [c, w, h, f, k] of [[this.small, w1, h1, 'brightness(.8) contrast(2.6) blur(2px)', .5], [this.tiny, w2, h2, 'brightness(.85) contrast(2.2) blur(3px)', .7]]) {
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const q = c.getContext('2d'); q.filter = f; q.clearRect(0, 0, w, h); q.drawImage(this.world.canvas, 0, 0, w, h); q.filter = 'none';
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = bl * k * (o.alpha ?? 1); g.drawImage(c, 0, 0, W, H);
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    const vg = o.vignette ?? .45;
    if (vg > 0) {
      const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .6);
      r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(0,0,8,${vg})`);
      g.fillStyle = r; g.fillRect(0, 0, W, H);
    }
    const gr = o.grain ?? .06;
    if (gr > 0) {
      this.grain ||= grainTile();
      const f = Math.floor((o.time || 0) * 30), ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = gr;
      g.fillStyle = g.createPattern(this.grain, 'repeat');
      g.translate(-ox, -oy); g.fillRect(ox, oy, W, H); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    g.restore();
    return C;
  }
}

export { camera, smooth };
