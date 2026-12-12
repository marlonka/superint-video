// Whole dressed places for the blocks: the film's island (land, sea, village, forest, a lighthouse, a mill,
// a dock with boats, walkers, smoke, birds and clouds) and the camera that travels around it. A block makes a
// world once per frame size and then calls frame(t, {hour, cam}) for every film frame.
import { Engine } from './engine.js';
import { Geo, F, GROW } from './geo.js';
import { M, v3, lin, clamp, mix, smooth, hash, spring, TAU, PI, sampleKeys } from './m.js';
import * as I from './island.js';

export const WAVE = [.11, 1, 1, 1];

// The camera: orbit a target at a distance, elevation and azimuth (radians), lens fov in radians.
export function orbit(target, dist, el, az, fov = .5, shift = null) {
  const eye = [target[0] + Math.cos(el) * Math.sin(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.cos(az) * dist];
  return { eye, at: target, fov, shift, near: Math.max(.3, dist * .02), far: 1400 };
}
// Camera keys [{t, target, dist, el, az, fov}] sampled smoothly.
export function camPath(keys, t) {
  const K = keys.map(k => ({ t: k.t, v: [...k.target, k.dist, k.el, k.az, k.fov ?? .5] }));
  const v = sampleKeys(K, t);
  return orbit([v[0], v[1], v[2]], v[3], v[4], v[5], v[6]);
}

// Pull a camera in or out along its view, then shift its lens, so that the points land in the frame
// rectangle [x0, y0, x1, y1] (fractions of the frame, y down). A pure function of its inputs.
export function fit(E, cam, pts, [x0, y0, x1, y1]) {
  const box = c => {
    Object.assign(E.camera, c);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / E.w); b[1] = Math.min(b[1], y / E.h); b[2] = Math.max(b[2], x / E.w); b[3] = Math.max(b[3], y / E.h); }
    return b;
  };
  let c = { ...cam, shift: [0, 0] };
  for (let i = 0; i < 2; i++) {
    const b = box(c), f = Math.max((b[2] - b[0]) / (x1 - x0), (b[3] - b[1]) / (y1 - y0));
    c = { ...c, eye: v3.add(c.at, v3.mul(v3.sub(c.eye, c.at), f)) };
  }
  const b = box(c);
  c.shift = [(x0 + x1) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (y0 + y1) / 2];
  Object.assign(E.camera, c);
  return c;
}

// The film's island. Options choose what stands on it; `grow` makes it rise and fill in over time.
export function makeIsland(canvas, w, h, o = {}) {
  const seed = o.seed ?? 7;
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048 });
  const blobs = o.blobs ?? [[0, 0, 13, 3.0], [3.2, -3.6, 6.5, 3.4], [-6.5, 3.5, 6.5, 1.5], [7.5, 3.5, 5, 1.6], [-3, -6.5, 4.6, 1.6]];
  const land0 = I.makeLand({ seed, blobs, terrace: o.terrace ?? .6, noise: .8 });
  const G = o.grow || null; // {t0: land rises, trees, houses, lights}
  // the village
  const vc = o.villageAt ?? [-2.4, 2.6];
  const homes = I.sites(land0, { n: o.houses ?? 13, center: vc, spread: o.villageSpread ?? 5.4, gap: 1.75, minH: .45, maxH: 2.6, maxSlope: .3, seed: seed + 3, avoid: o.avoid ?? [] })
    .sort((a, b) => Math.hypot(a[0] - vc[0], a[1] - vc[1]) - Math.hypot(b[0] - vc[0], b[1] - vc[1]));
  const pads = homes.map(([x, z, hh]) => [x, z, .75, hh]);
  const lhAt = o.lighthouseAt ?? [10.2, 1.4], millAt = o.millAt ?? [3.6, -3.2];
  const special = [];
  if (o.lighthouse !== false) special.push([...lhAt, 1.1]);
  if (o.mill !== false) special.push([...millAt, 1]);
  for (const [x, z, r] of special) pads.push([x, z, r, land0.base(x, z)]);
  const land = I.makeLand({ seed, blobs, terrace: o.terrace ?? .6, noise: .8, pads });
  // paths: from the dock up through the village to the lighthouse
  const dockAt = o.dockAt ?? [-1.2, 9.6], dockYaw = o.dockYaw ?? 0;
  const byDist = homes.slice().sort((a, b) => Math.hypot(a[0] - dockAt[0], a[1] - dockAt[1]) - Math.hypot(b[0] - dockAt[0], b[1] - dockAt[1]));
  const path = [[dockAt[0], dockAt[1] - 1.2], ...byDist.slice(0, 5).map(([x, z]) => [x + .9, z + .7]), [lhAt[0] - 1.4, lhAt[1] + .4]];
  const paths = o.paths ?? [path];
  const ext = o.extent ?? [-17, -16, 17, 16];

  // ---------------------------------------------------------- static world
  const g = new Geo();
  const landSpeed = G?.landSpeed ?? .05;
  I.buildLand(g, land, { extent: ext, cell: o.cell ?? .62, paths, grow: G ? { t0: G.land, speed: landSpeed } : null, seed, meadow: true });
  const T = (base, i, spread = .9) => G ? base + i * spread : -1;
  // houses
  const houseTops = [];
  homes.forEach(([x, z], i) => {
    const y = land.H(x, z), yaw = Math.round(hash(seed + i * 3) * 4) * PI / 2 + (hash(seed + i) - .5) * .5;
    const big = hash(seed + i * 11) > .72;
    const t0 = G?.houseAt ? G.houseAt(i, homes.length) : T(G?.houses ?? 0, i, G?.houseGap ?? .32);
    g.at([x, y, z], [0, yaw, 0], () => g.grow(t0, () => I.house(g, {
      w: big ? 1.45 : 1.1, d: big ? 1 : .9, floors: big ? 2 : 1, wall: I.PAL.walls[i % 5], roof: I.PAL.roofs[Math.floor(hash(seed + i * 5) * 6)], hip: hash(seed + i * 9) > .7, seed: i,
    }), { mode: G ? GROW.DROP : GROW.SCALE }));
    houseTops.push({ x, y, z, yaw, big, t0, chimney: M.point(M.trs([x, y, z], [0, yaw, 0]), [(big ? 1.45 : 1.1) * .26, (big ? 1.48 : .74) + .55, -(big ? 1 : .9) * .16]) });
  });
  // the lighthouse and the mill
  let lamp = null, hub = null, millYaw = 0;
  if (o.lighthouse !== false) {
    const y = land.H(...lhAt);
    g.at([lhAt[0], y, lhAt[1]], () => g.grow(T(G?.landmarks ?? 0, 0), () => { const r = I.lighthouse(g); lamp = v3.add([lhAt[0], y, lhAt[1]], r.lamp); }));
    g.at([lhAt[0] - 1.1, y, lhAt[1] + .4], [0, .4, 0], () => g.grow(T(G?.landmarks ?? 0, .3), () => I.house(g, { w: .9, d: .8, wall: I.PAL.white, roof: I.PAL.red, chimney: false })));
  }
  if (o.mill !== false) {
    const y = land.H(...millAt); millYaw = o.millYaw ?? .5;
    g.at([millAt[0], y, millAt[1]], [0, millYaw, 0], () => g.grow(T(G?.landmarks ?? 0, .5), () => { const r = I.windmill(g); hub = M.point(M.trs([millAt[0], y, millAt[1]], [0, millYaw, 0]), r.hub); }));
  }
  // the dock
  if (o.dock !== false) g.at([dockAt[0], 0, dockAt[1] - 1.6], [0, dockYaw, 0], () => g.grow(T(G?.landmarks ?? 0, .8), () => I.dock(g, { L: 4.2 })));
  // rocks on the shore
  const rocks = I.sites(land0, { n: o.rocks ?? 16, spread: 14, gap: 1.2, minH: -.5, maxH: .35, maxSlope: 2, seed: seed + 9 });
  rocks.forEach(([x, z], i) => g.at([x, land.H(x, z) - .1, z], () => g.grow(T(G?.trees ?? 0, i * .05, .2), () => I.rock(g, { r: .35 + hash(i + seed) * .45, seed: i, c: I.PAL.rock[i % 3] }))));
  // lamp posts along the path
  const posts = [];
  if (o.lamps !== false) for (let k = 1; k < path.length - 1; k += 1) {
    const [x, z] = path[k], y = land.H(x, z);
    g.at([x - .55, y, z + .35], () => g.grow(T(G?.lights ?? 0, k * .1, .2), () => { const r = I.lampPost(g); posts.push(v3.add([x - .55, y, z + .35], r.lamp)); }));
  }
  if (o.build) o.build(g, land, { T, E });
  const world = E.mesh(g);

  // ---------------------------------------------------------- trees (instanced, they sway)
  const treeSites = I.sites(land0, { n: o.trees ?? 80, spread: 15, gap: .8, minH: .4, maxH: 6, maxSlope: .6, seed: seed + 21, avoid: [...homes.map(([x, z]) => [x, z, 1.7]), ...special.map(([x, z]) => [x, z, 1.6]), ...path.map(([x, z]) => [x, z, .7])] });
  const palmSites = I.sites(land0, { n: o.palms ?? 9, spread: 14, gap: 1.6, minH: .1, maxH: .5, maxSlope: .45, seed: seed + 33 });
  const shapes = {
    pine: E.instances(I.pine(new Geo(), {}), 200), pine2: E.instances(I.pine(new Geo(), { tiers: 2, h: 1.3, seed: 4 }), 200),
    round: E.instances(I.roundTree(new Geo(), {}), 200), bush: E.instances(I.bush(new Geo(), {}), 200), palm: E.instances(I.palm(new Geo(), {}), 40),
  };
  const trees = { pine: [], pine2: [], round: [], bush: [], palm: [] };
  treeSites.forEach(([x, z, hh], i) => {
    const k = hash(seed + i * 7), high = hh > 1.6;
    const kind = high ? (k > .4 ? 'pine' : 'pine2') : (k > .62 ? 'round' : k > .3 ? 'pine2' : 'bush');
    const s = .75 + hash(i * 3 + seed) * .55, tint = I.shade(kind.startsWith('pine') ? '#ffffff' : '#ffffff', .9 + hash(i * 5) * .2);
    trees[kind].push({ m: M.trs([x, land.H(x, z) - .03, z], [0, hash(i) * TAU, 0], [s, s * (.9 + hash(i * 9) * .25), s]), tint: [...tint, 1], t0: T(G?.trees ?? 0, Math.hypot(x, z) * .06 + hash(i) * .25, 1), sway: .012, phase: i });
  });
  palmSites.forEach(([x, z], i) => trees.palm.push({ m: M.trs([x, land.H(x, z) - .05, z], [0, hash(i * 3) * TAU, 0], .8 + hash(i) * .3), t0: T(G?.trees ?? 0, .4 + i * .05, 1), sway: .02, phase: i }));
  for (const k in trees) shapes[k].set(trees[k]);

  // ---------------------------------------------------------- moving parts
  const sails = hub ? E.mesh(I.windSails(new Geo()), { cull: false }) : null;
  const boatShapes = [E.mesh(I.boat(new Geo(), {}), { cull: false }), E.mesh(I.boat(new Geo(), { hull: '#c2473b', stripe: '#f8f5ee', sail: '#f3e6c8', L: 1.1 }), { cull: false }), E.mesh(I.dinghy(new Geo()), { cull: false })];
  const wake = E.instances(new Geo().s({ c: '#b7ebea', r: .65 }).ico(1, 0), 48, { cast: false });
  const smoke = E.instances(new Geo().s({ c: '#eef0f2', r: .95, e: .1 }).ico(1, 0), 120, { cast: false });
  const wings = E.instances(I.wing(new Geo()), 40, { cull: false, cast: false });
  const walkerGeo = I.person(new Geo(), { shirt: '#ffffff', tint: true });
  const walkers = E.instances(walkerGeo, 12);
  const clouds = [0, 1, 2, 3].map(k => E.mesh(I.cloud(new Geo(), { w: 3.6 + k * .8, seed: k * 5 }), { cast: false }));
  // the lighthouse beam: a long soft cone of added light
  let beam = null;
  if (lamp) {
    const bg = new Geo();
    bg.with({ c: [1, .86, .55], e: .32, f: F.LAMP, flat: false }, () => {
      const n = 10, L = 24, r0 = .16, r1 = 1.7;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * TAU, a1 = (i + 1) / n * TAU;
        const P = (r, a, x) => [x, Math.sin(a) * r, Math.cos(a) * r], N = a => [0, Math.sin(a), Math.cos(a)];
        const A = bg.v(P(r0, a0, 0), N(a0), 1), B = bg.v(P(r0, a1, 0), N(a1), 1), C = bg.v(P(r1, a1, L), N(a1), 0), D = bg.v(P(r1, a0, L), N(a0), 0);
        bg.quad(A, D, C, B);
      }
    });
    beam = E.mesh(bg, { kind: 'glow', cast: false, cull: false });
  }
  // the sea
  const water = E.water({ level: 0, extent: [ext[0] - 4, ext[1] - 4, ext[2] + 4, ext[3] + 4], cell: o.waterCell ?? 1.05, heightAt: (x, z) => land.H(x, z), wave: WAVE, deep: I.PAL.sea.deep, shallow: I.PAL.sea.shallow, foam: I.PAL.sea.foam, r0: 20 });
  E.sun.center = [0, 1, 0]; E.sun.radius = o.shadowRadius ?? 19;

  const boatRoutes = o.boats ?? [
    { shape: 0, center: [3, 0, 15.5], r: 5.5, speed: .05, phase: 0 },
    { shape: 1, center: [-14, 0, 2], r: 4, speed: -.06, phase: 2 },
    { shape: 2, center: [dockAt[0] + 1.1, 0, dockAt[1] + 1.4], r: 0, speed: 0, phase: 0, yaw: .6 },
  ];

  // The sun comes from the side and a little behind the island as the camera sees it (sunSide radians
  // from the view direction), so faces model and shadows fall long towards the viewer's side.
  // moonSide/moonElevation (radians) put the moon where the camera sees it, from the view direction.
  function frame(t, { hour = 18, sunSide = -1.9, azimuth = null, cam, exposure = 1, lampsOn = null, moonSide = null, moonElevation } = {}) {
    if (cam) Object.assign(E.camera, cam);
    const c = E.camera, camAz = Math.atan2(c.eye[0] - c.at[0], c.eye[2] - c.at[2]);
    const L = I.applyHour(E, hour, { azimuth: azimuth ?? camAz + sunSide, exposure, moonAzimuth: moonSide === null ? undefined : camAz + PI + moonSide, moonElevation });
    if (lampsOn !== null) E.env.lamps = lampsOn;
    const lamps = E.env.lamps;
    // windmill sails
    if (sails && hub) {
      const k = G ? Math.max(1e-3, spring(t - T(G.landmarks ?? 0, .5) - .25)) : 1;
      sails.model = M.mul(M.trs(hub, [0, millYaw, 0]), M.mul(M.RZ(-t * .9), M.S(k)));
    }
    // boats on their loops
    boatShapes.forEach(m => { m.visible = false; });
    const foam = [];
    boatRoutes.forEach(b => {
      const m = boatShapes[b.shape % boatShapes.length]; if (!m || !m.vao) return;
      m.visible = true;
      if (!b.r) {
        // a boat at its mooring comes with the dock
        if (G && t < T(G.landmarks ?? 0, .8) + .3) { m.visible = false; return; }
        m.model = I.floatM(b.center[0], b.center[2], b.yaw ?? 0, t, WAVE); return;
      }
      const a = b.phase + t * b.speed, x = b.center[0] + Math.cos(a) * b.r, z = b.center[2] + Math.sin(a) * b.r;
      m.model = I.floatM(x, z, -a + (b.speed > 0 ? 0 : PI), t, WAVE);
      // Evaluate the past hull positions on its actual route. Each pair of
      // foam crests spreads away from the keel and rides the current wave.
      if (b.speed && foam.length < 48) {
        for (let j = 0; j < 8 && foam.length < 48; j++) {
          const age = ((j + t * 1.7) % 8) / 8;
          const past = a - b.speed * (.85 + 4.8 * age);
          const size = .064 * Math.sin(PI * age);
          if (size < .002) continue;
          for (const side of [-1, 1]) {
            const r = b.r + side * (.18 + .52 * age);
            const fx = b.center[0] + r * Math.cos(past), fz = b.center[2] + r * Math.sin(past);
            const fy = I.waveAt(fx, fz, t, WAVE) + .022;
            foam.push({ m: M.trs([fx, fy, fz], [0, -past, 0], [size, .028, 2.3 * size]) });
          }
        }
      }
    });
    wake.set(foam);
    // chimney smoke
    const puffs = [];
    houseTops.forEach((hq, i) => { if (i % 2 === 0 && (!G || t > hq.t0 + .8)) puffs.push(...I.smokePuffs(hq.chimney, t, { seed: i, n: 5 })); });
    smoke.set(puffs);
    wings.set(I.birds(t, { n: 6, center: [2, 7.5, 2], r: 9, seed }));
    // walkers on the path
    const ws = [];
    for (let k = 0; k < (o.walkers ?? 5); k++) {
      const p = I.walkOn(k % 2 ? path.slice().reverse() : path, t, land, { speed: .32 + k * .03, offset: k * 4.1 });
      ws.push({ m: M.trs([p.x, p.y + p.bob, p.z], [0, p.yaw, 0], 1), tint: [...lin(I.PAL.shirts[k % 7]), 1], t0: G ? G.people ?? -1 : -1 });
    }
    walkers.set(ws);
    // clouds: a low bank far out behind the island, so the sky above stays clear for type
    const caz = (o.cloudsFrom ?? .55) + PI;
    clouds.forEach((c, k) => { const a = caz + [-.55, -.22, .28, .62][k] + t * .002, r = [150, 190, 170, 200][k]; c.model = M.trs([Math.sin(a) * r, [4.5, 7, 5.5, 8][k], Math.cos(a) * r], [0, k, 0], [4.6, 6, 5.2, 6.4][k]); });
    // the lighthouse beam turns; lamps by night
    // the beam shows once it is really dark, not as a smudge at dusk
    if (beam) { const b = smooth(.5, 1, lamps); beam.visible = b > .02; beam.model = M.mul(M.T(...lamp), M.RY(t * .8)); beam.glow = b * .8; }
    const lights = [];
    if (lamps > .02) {
      if (lamp) lights.push({ pos: v3.add(lamp, [0, .2, 0]), color: [6 * lamps, 4.6 * lamps, 2.6 * lamps], radius: 7, k: .25 });
      const tgt = E.camera.at;
      const near = houseTops.slice().sort((a, b) => Math.hypot(a.x - tgt[0], a.z - tgt[2]) - Math.hypot(b.x - tgt[0], b.z - tgt[2])).slice(0, 9);
      near.forEach(hq => { if (G && t < hq.t0 + .5) return; const p = M.point(M.trs([hq.x, hq.y, hq.z], [0, hq.yaw, 0]), [0, .45, 1.1]); lights.push({ pos: p, color: [2.6 * lamps, 1.5 * lamps, .6 * lamps], radius: 2.6, k: .8 }); });
      posts.slice(0, 5).forEach(p => lights.push({ pos: p, color: [1.8 * lamps, 1.1 * lamps, .45 * lamps], radius: 2.2, k: 1 }));
    }
    // a rising island: the shallows spread with the land
    if (G) water.front = [0, 0, Math.max(0, (t - G.land - .45) / landSpeed), Math.max(0, (t - G.land) / landSpeed + 1.5)];
    if (o.onFrame) o.onFrame(t, lights);
    E.lights = lights;
    E.render(t);
    return L;
  }
  return { E, land, homes, houseTops, lamp, hub, path, frame, water };
}
