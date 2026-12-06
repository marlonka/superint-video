/**
 * simulation model: creatures on a board, following a few simple rules, worked out step by step from
 * a seed. Nothing here knows about pictures: every step is written down (where each creature is, which
 * way it faces, how far its legs have walked, how big it is, its colour, its glow, how grey it has
 * gone), and at(t) reads the steps around t, so any frame can be asked for in any order and comes out
 * the same. The steps are worked out once, as far as a frame asks, and kept.
 *
 * The rules, each switched on from a time (seconds; -Infinity: from the start, Infinity: never):
 *   walk   always: a creature wanders, turns away from the edge and from its neighbours, stops now
 *          and then;
 *   eat    it walks to the nearest grain it senses and eats it, which gives it energy;
 *   split  a creature with enough energy splits in two (the child takes the parent's trait, a little
 *          changed);
 *   starve walking costs energy (more the faster it is): a creature with none left dies.
 * And three ways to run a whole population:
 *   census the number of creatures of each kind follows given series (births are splits, deaths are
 *          picked at random): a chart that the board acts out;
 *   gens   generations of a fixed length: at the end of each, the creatures that did worst die and
 *          the best split to refill the board; the trait drifts towards an optimum;
 *   spread an illness: the ill infect who comes close, recover after a while and are then immune.
 */
import { clamp } from './m.js';

export const HZ = 30, DT = 1 / HZ;
/** Floats per creature and step: x, z, heading, gait phase, scale, colour, glow, grey. */
export const F = 8;
const LOOK = 3.6, SEP = 3.2, SENSE = 10, REACH = 1.8, STRIDE = 1.6, DIE = .9;

/** A small seeded random generator (mulberry32): the same seed, the same numbers. */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = r => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 1.732; };
const wrapA = a => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** A round arena of radius r (cm). */
export function circle(r) {
  return {
    r, inside: (x, z) => x * x + z * z < r * r,
    // how far a point is inside (cm), negative outside
    depth: (x, z) => r - Math.hypot(x, z),
    inward: (x, z) => { const l = Math.hypot(x, z) || 1; return [-x / l, -z / l]; },
  };
}

/**
 * An arena of any shape: rings of [x, z] (cm, the first is the outline, the others holes), turned
 * into a grid of how far each cell lies inside, so a creature can feel the edge and the way back in.
 */
export function shape(rings, r, cell = .5) {
  const n = Math.ceil(2 * r / cell), D = new Float32Array(n * n);
  const inPoly = (x, z) => {
    let c = false;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i], [xj, zj] = ring[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  // inside or not per cell, then a two-pass distance (chamfer) inwards and outwards
  const INF = 1e6, din = new Float32Array(n * n), dout = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, ins = inPoly(-r + (i + .5) * cell, -r + (j + .5) * cell);
    din[k] = ins ? INF : 0; dout[k] = ins ? 0 : INF;
  }
  for (const d of [din, dout]) {
    const at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n) ? (d === din ? 0 : INF) : d[j * n + i];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i; d[k] = Math.min(d[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.414, at(i + 1, j - 1) + 1.414);
    }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i; d[k] = Math.min(d[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.414, at(i - 1, j + 1) + 1.414);
    }
  }
  for (let k = 0; k < n * n; k++) D[k] = (din[k] - dout[k]) * cell;
  const depth = (x, z) => {
    const fi = (x + r) / cell - .5, fj = (z + r) / cell - .5;
    const i = Math.floor(fi), j = Math.floor(fj);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -1;
    const u = fi - i, v = fj - j, k = j * n + i;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + n] * (1 - u) + D[k + n + 1] * u) * v;
  };
  return {
    r, rings, depth, inside: (x, z) => depth(x, z) > 0,
    inward: (x, z) => { const e = cell; const gx = depth(x + e, z) - depth(x - e, z), gz = depth(x, z + e) - depth(x, z - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; },
  };
}

/**
 * A simulation. o: {
 *   seed, n (creatures at the start), cap (most at once), arena (circle() or shape()), warm (seconds
 *   run before the film starts), at: [x, z, radius] (where the first ones start; default anywhere),
 *   speed: [slowest, fastest] (cm/s, by trait), trait: [mean, spread] at the start,
 *   kinds: [count per kind] at the start (instead of n), colour: 'trait' | 'kind',
 *   rules: {eat, split, starve} (seconds from which each is on),
 *   food: {n (grains at the start, or at `at`), at (when they are sown; default the start), rate (new grains a second), max},
 *   energy: {start, gain (a grain), cost (a second at full speed), base (a second standing), split},
 *   census: [[[t, count], ...] per kind],
 *   gens: {len (seconds), opt (the best trait), width, kill (share that dies), mut (how much a child differs), food (grains per creature), until (generations)},
 *   spread: {at: [x, z], n (ill at first), start (seconds), radius, rate (chance a second near one), ill (seconds ill)},
 * }
 */
export function makeSim(o) {
  const R = rng(o.seed ?? 1), A = o.arena, cap = o.cap ?? 320;
  const rules = { eat: -Infinity, split: Infinity, starve: Infinity, ...o.rules };
  const [v0, v1] = o.speed ?? [4.5, 7.5], en = { start: .6, gain: .4, cost: .05, base: .02, split: 1.2, ...o.energy };
  const food = { n: 0, rate: 0, max: 0, ...o.food };
  // the creatures, by slot
  const C = {
    live: new Uint8Array(cap), x: new Float32Array(cap), z: new Float32Array(cap), h: new Float32Array(cap), v: new Float32Array(cap),
    trait: new Float32Array(cap), kind: new Uint8Array(cap), e: new Float32Array(cap), ph: new Float32Array(cap), born: new Float32Array(cap),
    dead: new Float32Array(cap), rest: new Float32Array(cap), turn: new Float32Array(cap), gen: new Uint16Array(cap), eaten: new Uint16Array(cap),
    ill: new Uint8Array(cap), illAt: new Float32Array(cap), well: new Float32Array(cap), target: new Int32Array(cap),
  };
  const grains = []; // {x, z, rot, born, eaten}
  const rec = [], stats = [];
  let t = -(o.warm ?? 0), gen = 0, nextGen = o.gens ? o.gens.len : Infinity, foodAcc = 0;

  const spot = (m = 2) => { for (let i = 0; i < 400; i++) { const x = (R() * 2 - 1) * A.r, z = (R() * 2 - 1) * A.r; if (A.depth(x, z) > m) return [x, z]; } return [0, 0]; };
  const speedOf = tr => v0 + (v1 - v0) * tr;
  function add(x, z, h, trait, kind, born, g = 0) {
    for (let i = 0; i < cap; i++) if (!C.live[i]) {
      C.live[i] = 1; C.x[i] = x; C.z[i] = z; C.h[i] = h; C.trait[i] = clamp(trait); C.v[i] = speedOf(C.trait[i]); C.kind[i] = kind;
      C.e[i] = en.start; C.ph[i] = R(); C.born[i] = born; C.dead[i] = Infinity; C.rest[i] = -1; C.turn[i] = (R() - .5) * 2; C.gen[i] = g;
      C.eaten[i] = 0; C.ill[i] = 0; C.illAt[i] = Infinity; C.well[i] = Infinity; C.target[i] = -1;
      return i;
    }
    return -1;
  }
  function split(i, now) {
    const a = C.h[i] + Math.PI / 2 * (R() < .5 ? 1 : -1), mut = o.gens ? o.gens.mut ?? .06 : .02;
    const j = add(C.x[i] + Math.sin(a) * 1.2, C.z[i] + Math.cos(a) * 1.2, a + (R() - .5), C.trait[i] + gauss(R) * mut, C.kind[i], now, C.gen[i] + 1);
    if (j < 0) return -1;
    C.e[i] *= .5; C.e[j] = C.e[i]; C.h[i] -= (a - C.h[i]) * .5; C.rest[i] = now + .25;
    return j;
  }
  const kill = (i, now) => { if (C.dead[i] === Infinity) C.dead[i] = now; };
  const alive = i => C.live[i] && C.dead[i] === Infinity;
  const sow = (now, n, spread = 0) => {
    for (let k = 0; k < n; k++) { const [x, z] = spot(1.5); grains.push({ x, z, rot: R() * 6.283, born: now + R() * spread, eaten: Infinity }); }
  };

  // the start
  const k0 = o.kinds || [o.n ?? 60], [tm, ts] = o.trait ?? [.5, .08];
  const first = () => { if (!o.at) return spot(3); for (let i = 0; i < 400; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * o.at[2], x = o.at[0] + Math.cos(a) * r, z = o.at[1] + Math.sin(a) * r; if (A.depth(x, z) > 3) return [x, z]; } return spot(3); };
  k0.forEach((n, kind) => { for (let i = 0; i < n; i++) { const [x, z] = first(); add(x, z, R() * 6.283, tm + gauss(R) * ts, kind, -1e3); } });
  let sown = food.at === undefined;
  if (food.n && sown) sow(t, food.n);
  if (o.gens) sow(t, Math.round((o.gens.food ?? 1) * (o.n ?? 60)));

  // a grid of who is where, for neighbours and grains
  const G = 4, GN = Math.ceil(2 * A.r / G) + 2, cells = new Array(GN * GN), fcells = new Array(GN * GN);
  const cellOf = (x, z) => clamp(Math.floor((x + A.r) / G) + 1, 0, GN - 1) + clamp(Math.floor((z + A.r) / G) + 1, 0, GN - 1) * GN;

  function step() {
    const now = t;
    const eat = now >= rules.eat, splits = now >= rules.split, starve = now >= rules.starve;
    for (let k = 0; k < cells.length; k++) { cells[k] = []; fcells[k] = []; }
    for (let i = 0; i < cap; i++) if (C.live[i]) cells[cellOf(C.x[i], C.z[i])].push(i);
    grains.forEach((g, k) => { if (g.eaten === Infinity && g.born <= now) fcells[cellOf(g.x, g.z)].push(k); });
    const near = (x, z, rad, list, f) => {
      const c0 = Math.floor((x + A.r) / G) + 1, r0 = Math.floor((z + A.r) / G) + 1, n = Math.ceil(rad / G);
      for (let j = r0 - n; j <= r0 + n; j++) for (let i = c0 - n; i <= c0 + n; i++) {
        if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
        for (const q of list[i + j * GN]) f(q);
      }
    };
    for (let i = 0; i < cap; i++) {
      if (!C.live[i]) continue;
      if (C.dead[i] !== Infinity) { if (now - C.dead[i] > DIE) C.live[i] = 0; continue; }
      if (now < C.born[i] + .3) continue; // a newborn finds its feet
      let x = C.x[i], z = C.z[i], h = C.h[i], v = C.v[i];
      // where it wants to go: the nearest grain it senses, else wherever it was going, wandering
      let want = null;
      if (eat) {
        let best = SENSE * SENSE;
        near(x, z, SENSE, fcells, k => { const g = grains[k], d = (g.x - x) ** 2 + (g.z - z) ** 2; if (d < best) { best = d; want = g; } });
      }
      C.turn[i] = clamp(C.turn[i] * .96 + (R() - .5) * .9, -2.2, 2.2);
      let dh = want ? wrapA(Math.atan2(want.x - x, want.z - z) - h) : C.turn[i] * DT * 8;
      // the edge: if the way ahead leaves the board, turn back in
      const lx = x + Math.sin(h) * LOOK, lz = z + Math.cos(h) * LOOK;
      if (A.depth(lx, lz) < 2.2) { const [ix, iz] = A.inward(lx, lz); dh = wrapA(Math.atan2(ix, iz) - h); }
      const maxT = 5 * DT;
      h = wrapA(h + clamp(dh, -maxT, maxT));
      // now and then it stops; and it slows down to turn
      if (C.rest[i] < now && R() < .25 * DT) C.rest[i] = now + .25 + R() * .7;
      const going = now >= C.rest[i] ? v * (1 - .55 * Math.min(1, Math.abs(dh) / maxT * .7)) : 0;
      x += Math.sin(h) * going * DT; z += Math.cos(h) * going * DT;
      C.ph[i] += going * DT / STRIDE;
      // neighbours too close push each other apart
      near(x, z, SEP, cells, j => {
        if (j === i || !C.live[j]) return;
        const dx = x - C.x[j], dz = z - C.z[j], d = Math.hypot(dx, dz);
        if (d < SEP && d > 1e-4) { const p = (SEP - d) * .35; x += dx / d * p; z += dz / d * p; }
      });
      if (A.depth(x, z) < 1.6) { const [ix, iz] = A.inward(x, z); x += ix * .08; z += iz * .08; }
      C.x[i] = x; C.z[i] = z; C.h[i] = h;
      // eating
      if (eat && want && (want.x - x - Math.sin(h) * 1.4) ** 2 + (want.z - z - Math.cos(h) * 1.4) ** 2 < REACH * REACH) {
        want.eaten = now; C.e[i] += en.gain; C.eaten[i]++; C.rest[i] = now + .3;
      }
      if (starve) { const q = v / v1; C.e[i] -= (en.base + en.cost * q * q) * DT; if (C.e[i] <= 0) kill(i, now); }
      if (splits && C.e[i] >= en.split) split(i, now);
    }
    // new grains
    if (!sown && now >= food.at) { sown = true; sow(now, food.n, .8); }
    if (food.rate && sown) {
      foodAcc += food.rate * DT;
      const n = grains.reduce((s, g) => s + (g.eaten === Infinity ? 1 : 0), 0);
      while (foodAcc >= 1) { foodAcc -= 1; if (n < food.max) sow(now, 1); }
    }
    if (o.census) census(now);
    if (o.gens && now >= nextGen && gen < (o.gens.until ?? Infinity)) { judge(now); nextGen += o.gens.len; }
    if (o.spread) spread(now);
    t += DT;
  }

  // the number of each kind follows its series: births split from one of the kind, deaths are drawn
  function census(now) {
    o.census.forEach((series, kind) => {
      let want = series[0][1];
      for (let k = 0; k < series.length - 1; k++) {
        const [ta, a] = series[k], [tb, b] = series[k + 1];
        if (now >= ta && now <= tb) { const u = (now - ta) / Math.max(1e-6, tb - ta); want = a + (b - a) * u * u * (3 - 2 * u); }
        else if (now > tb) want = b;
      }
      want = Math.round(want);
      const mine = []; for (let i = 0; i < cap; i++) if (alive(i) && C.kind[i] === kind) mine.push(i);
      const d = want - mine.length, most = Math.max(1, Math.ceil(Math.abs(d) / 8));
      if (d > 0) for (let k = 0; k < Math.min(d, most); k++) {
        if (mine.length) split(mine[Math.floor(R() * mine.length)], now);
        else { const [x, z] = spot(3); add(x, z, R() * 6.283, .5, kind, now); }
      }
      if (d < 0) for (let k = 0; k < Math.min(-d, most); k++) { const at = Math.floor(R() * mine.length); kill(mine[at], now); mine.splice(at, 1); }
    });
  }

  // the end of a generation: the worst die, the best split until the board is full again
  function judge(now) {
    const g = o.gens, n = o.n ?? 60, list = [];
    for (let i = 0; i < cap; i++) if (alive(i)) list.push(i);
    const fit = i => -(((C.trait[i] - g.opt) / (g.width ?? .25)) ** 2) + .25 * Math.min(C.eaten[i], 3) + .55 * gauss(R);
    const f = new Map(list.map(i => [i, fit(i)]));
    list.sort((a, b) => f.get(b) - f.get(a));
    const dies = Math.round(list.length * (g.kill ?? .4));
    list.slice(list.length - dies).forEach(i => kill(i, now));
    const keep = list.slice(0, list.length - dies);
    let k = 0, live = keep.length;
    while (live < n && keep.length && k < 4 * n) { if (split(keep[k % keep.length], now + R() * .25) >= 0) live++; k++; }
    keep.forEach(i => { C.eaten[i] = 0; });
    gen++;
    const left = grains.reduce((s, q) => s + (q.eaten === Infinity ? 1 : 0), 0);
    sow(now + .2, Math.max(0, Math.round((g.food ?? 1) * n) - left), .5);
  }

  // an illness: it starts with a few near `at`, passes to who comes close, lasts a while
  let seeded = false;
  function spread(now) {
    const s = o.spread;
    if (!seeded && now >= (s.start ?? 0)) {
      seeded = true;
      const list = []; for (let i = 0; i < cap; i++) if (alive(i)) list.push(i);
      const [ax, az] = s.at || [0, 0];
      list.sort((a, b) => ((C.x[a] - ax) ** 2 + (C.z[a] - az) ** 2) - ((C.x[b] - ax) ** 2 + (C.z[b] - az) ** 2));
      list.slice(0, s.n ?? 2).forEach(i => { C.ill[i] = 1; C.illAt[i] = now; C.well[i] = now + (s.ill ?? 4) * (.8 + .4 * R()); });
    }
    if (!seeded) return;
    const rad = s.radius ?? 3.4, p = (s.rate ?? 3) * DT;
    for (let i = 0; i < cap; i++) {
      if (!alive(i) || C.ill[i] !== 1) continue;
      if (now >= C.well[i]) { C.ill[i] = 2; continue; }
      for (let j = 0; j < cap; j++) {
        if (j === i || !alive(j) || C.ill[j] !== 0) continue;
        const d = (C.x[i] - C.x[j]) ** 2 + (C.z[i] - C.z[j]) ** 2;
        if (d < rad * rad && R() < p) { C.ill[j] = 1; C.illAt[j] = now; C.well[j] = now + (s.ill ?? 4) * (.8 + .4 * R()); }
      }
    }
  }

  // one written step: every slot's state at time t, and the counts
  function write() {
    const now = t, out = new Float32Array(cap * F);
    const st = { n: 0, kinds: [0, 0, 0, 0], sir: [0, 0, 0], gen, mean: 0, hist: new Array(12).fill(0) };
    for (let i = 0; i < cap; i++) {
      if (!C.live[i]) continue;
      const o2 = i * F, age = now - C.born[i], dt = now - C.dead[i];
      // born: a spring out of the parent; dying: grey, then smaller until gone
      const sBorn = age < 0 ? 0 : 1 - .72 * Math.exp(-6.5 * age) * Math.cos(10 * age);
      const sDie = dt > 0 ? 1 - clamp((dt - .25) / (DIE - .25)) ** 2 : 1;
      let c = o.colour === 'kind' ? C.kind[i] : C.trait[i], glow = 0;
      if (o.spread) {
        const ti = now - C.illAt[i], tw = now - C.well[i];
        c = C.ill[i] === 0 ? 0 : C.ill[i] === 1 ? clamp(ti / .25) : 1 + clamp(tw / .22);
        glow = C.ill[i] === 1 ? clamp(ti / .25) * (.75 + .25 * Math.sin(now * 9 + i)) : 0;
      }
      out[o2] = C.x[i]; out[o2 + 1] = C.z[i]; out[o2 + 2] = C.h[i]; out[o2 + 3] = C.ph[i];
      out[o2 + 4] = Math.max(0, sBorn * sDie); out[o2 + 5] = c; out[o2 + 6] = glow; out[o2 + 7] = dt > 0 ? clamp(dt / .3) : 0;
      if (C.dead[i] !== Infinity) continue;
      st.n++; st.kinds[C.kind[i]]++; st.sir[C.ill[i]]++; st.mean += C.trait[i];
      st.hist[Math.min(11, Math.floor(C.trait[i] * 12))]++;
    }
    st.mean /= Math.max(1, st.n);
    rec.push(out); stats.push(st);
  }

  // the steps before the film starts are run but not written
  while (t < -1e-9) step();
  t = 0;
  write();
  const need = k => { while (rec.length <= k) { step(); write(); } };

  return {
    cap, grains, arena: A,
    /** The counts at time t (the step before it). */
    stats(time) { const k = Math.max(0, Math.floor(time * HZ + 1e-6)); need(k); return stats[k]; },
    /** The creatures at time t, between the two steps around it: {n, buf} with n slots of F floats. */
    at(time) {
      const ft = Math.max(0, time * HZ), k = Math.floor(ft + 1e-6), f = Math.min(1, ft - k);
      need(k + 1);
      const a = rec[k], b = rec[k + 1], out = new Float32Array(cap * F);
      for (let i = 0; i < cap; i++) {
        const p = i * F;
        if (a[p + 4] <= 0 && b[p + 4] <= 0) continue;
        const sa = a[p + 4] > 0 ? a : b, sb = b[p + 4] > 0 ? b : a;
        // a slot taken by another creature from one step to the next is not blended
        const jump = (sa[p] - sb[p]) ** 2 + (sa[p + 1] - sb[p + 1]) ** 2 > 4;
        const u = jump ? 0 : f;
        out[p] = sa[p] + (sb[p] - sa[p]) * u; out[p + 1] = sa[p + 1] + (sb[p + 1] - sa[p + 1]) * u;
        out[p + 2] = sa[p + 2] + wrapA(sb[p + 2] - sa[p + 2]) * u; out[p + 3] = sa[p + 3] + (sb[p + 3] - sa[p + 3]) * u;
        for (let q = 4; q < F; q++) out[p + q] = a[p + q] + (b[p + q] - a[p + q]) * f;
        if (jump) for (let q = 0; q < F; q++) out[p + q] = (f < .5 ? a : b)[p + q];
      }
      return { n: cap, buf: out, time };
    },
    /** The grains on the board at time t: [{x, z, rot, s}], s their size (they grow in and are eaten). */
    food(time) {
      const out = [];
      for (const g of grains) {
        if (g.born > time) continue;
        const age = time - g.born, gone = time - g.eaten;
        if (gone > .25) continue;
        const s = Math.min(1, age / .35) * (gone > 0 ? 1 - gone / .25 : 1);
        if (s > 0) out.push({ x: g.x, z: g.z, rot: g.rot, s: s * (1 + .25 * Math.sin(Math.min(1, age / .35) * Math.PI)) });
      }
      return out;
    },
  };
}
