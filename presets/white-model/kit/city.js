// The city on the model: invented from a seed, never a real place. A square kilometre at 1:1000
// (a metre of the city is a millimetre of the model, units here are centimetres of the model): a
// street grid turned a little, a river crossing it at a slant with streets along both banks and a
// few bridges, one long avenue cutting across, and blocks between them. Each block is built in the
// manner of its quarter: an old town of perimeter blocks with courtyards round a square with a
// church, a cluster of towers on podiums across the river, an estate of parallel slabs, sheds and
// halls by the water, mixed blocks everywhere else; a park or two with trees. Every building knows
// its footprint, height, use and age; the street network is a graph, so a walk can be timed.
import { area, absArea, centroid, perimeter, clipHalf, inset, rect, longest, extent, inside } from './geom.js';

/** A small seeded random generator (mulberry32): the same seed, the same city. */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half the side of the base plate and of the modelled city on it (cm). */
export const PLATE = 50, CITY = 45;
/** The ages a building can have, oldest first. */
export const ERAS = 5;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];

// P cut to the convex polygon C
function clipConvex(P, C) {
  const s = Math.sign(area(C)) || 1;
  for (let i = 0; i < C.length && P.length; i++) {
    const a = C[i], b = C[(i + 1) % C.length], n = [-(b[1] - a[1]) * s, (b[0] - a[0]) * s];
    P = clipHalf(P, n, dot(n, a));
  }
  return P;
}
// P between two values of e · p
const slab = (P, e, lo, hi) => { const a = clipHalf(P, e, lo); return a.length ? clipHalf(a, [-e[0], -e[1]], -hi) : a; };
const circle = (c, r, n = 28) => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });

export function makeCity(seed = 1) {
  const R = rng(seed), rnd = (a, b) => a + (b - a) * R(), pick = list => list[Math.floor(R() * list.length)];
  const chance = p => R() < p;
  // ---------------------------------------------------------------- streets
  const rot = rnd(-.22, .22), e1 = [Math.cos(rot), Math.sin(rot)], e2 = [-Math.sin(rot), Math.cos(rot)];
  const W = (u, v) => [e1[0] * u + e2[0] * v, e1[1] * u + e2[1] * v];
  const grid = () => { const out = []; let p = -70 + R() * 6; while (p < 70) { out.push({ p, w: chance(.3) ? 2.3 : 1.5 }); p += rnd(9.5, 14.5); } return out; };
  const U = grid(), V = grid();
  // the river: its middle line, its half width (water only) and the strip kept free of blocks
  const side = chance(.5) ? 1 : -1;
  const ra = rot + side * rnd(.55, .95), dR = [Math.cos(ra), Math.sin(ra)], nR = [-dR[1], dR[0]];
  const P0 = W(rnd(-10, 10), rnd(-10, 10)), hw = rnd(3, 3.8), bank = hw + 1.7;
  const sR = p => dot(nR, [p[0] - P0[0], p[1] - P0[1]]);
  // the avenue, on one bank, at a slant to both
  const aa = rot - side * rnd(.6, .85), dA = [Math.cos(aa), Math.sin(aa)], nA = [-dA[1], dA[0]];
  const P1 = add(P0, nR, (chance(.5) ? 1 : -1) * rnd(15, 22)), ha = 1.7;
  const sA = p => dot(nA, [p[0] - P1[0], p[1] - P1[1]]);

  // ---------------------------------------------------------------- blocks
  const square = [[-CITY, -CITY], [CITY, -CITY], [CITY, CITY], [-CITY, CITY]];
  const outside = (P, n, o, k) => { const c = dot(n, o); return [clipHalf(P, n, c + k), clipHalf(P, [-n[0], -n[1]], -c + k)]; };
  let blocks = [];
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) {
    const u0 = U[i].p + U[i].w / 2, u1 = U[i + 1].p - U[i + 1].w / 2, v0 = V[j].p + V[j].w / 2, v1 = V[j + 1].p - V[j + 1].w / 2;
    let P = clipConvex([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], square);
    if (!P.length) continue;
    let parts = outside(P, nR, P0, bank).flatMap(Q => (Q.length ? outside(Q, nA, P1, ha + .3) : []));
    for (const Q of parts) {
      if (Q.length < 3) continue;
      const a = absArea(Q);
      if (a < 9 || a / perimeter(Q) < .72) continue;
      blocks.push({ poly: Q, c: centroid(Q), a, cell: [i, j] });
    }
  }
  // the quarters: an old town on one bank by the middle, towers across the water, an estate in a
  // far corner, sheds by the water near the edge; mixed blocks elsewhere
  const bankSide = chance(.5) ? 1 : -1;
  const corners = [[-36, -36], [36, -36], [36, 36], [-36, 36]];
  const far = corners.reduce((b, c) => (Math.abs(sR(c)) > Math.abs(sR(b)) && Math.sign(sR(c)) === -bankSide ? c : b), corners.find(c => Math.sign(sR(c)) === -bankSide) || corners[0]);
  const zones = [
    { kind: 'core', c: add(add(P0, nR, bankSide * (bank + 9)), dR, rnd(-6, 6)), r: 18 },
    { kind: 'towers', c: add(add(P0, nR, -bankSide * (bank + 10)), dR, rnd(4, 12) * (chance(.5) ? 1 : -1)), r: 15 },
    { kind: 'estate', c: far, r: 19 },
    { kind: 'works', c: add(add(P0, dR, (chance(.5) ? 1 : -1) * 33), nR, bankSide * (bank + 7)), r: 14 },
  ];
  const zoneOf = p => {
    let best = 'mixed', bd = 1;
    for (const z of zones) { const d = Math.hypot(p[0] - z.c[0], p[1] - z.c[1]) / z.r; if (d < bd) { bd = d; best = z.kind; } }
    return best;
  };
  blocks.forEach(b => { b.zone = zoneOf(b.c); });
  // a square in the old town, a park or two
  const nearest = (list, p) => list.reduce((b, x) => (!b || Math.hypot(x.c[0] - p[0], x.c[1] - p[1]) < Math.hypot(b.c[0] - p[0], b.c[1] - p[1]) ? x : b), null);
  const plaza = nearest(blocks.filter(b => b.zone === 'core' && b.a > 30 && b.a < 140), zones[0].c);
  if (plaza) plaza.kind = 'plaza';
  const parkSpot = add(zones[0].c, nR, bankSide * 14);
  const parks = blocks.filter(b => !b.kind && b.a > 45 && b.a < 240 && Math.abs(sR(b.c)) > bank + 6 && b.zone !== 'towers' && b.zone !== 'works');
  const park1 = nearest(parks, parkSpot);
  if (park1) park1.kind = 'park';
  const park2 = nearest(parks.filter(b => !b.kind), add(zones[2].c, [zones[0].c[0] - zones[2].c[0], zones[0].c[1] - zones[2].c[1]], .45));
  if (park2 && chance(.8)) park2.kind = 'park';
  blocks.forEach(b => { b.kind = b.kind || b.zone; });

  // ---------------------------------------------------------------- buildings
  const buildings = [];
  const USE = { core: [.6, .3, .1], mixed: [.7, .25, .05], estate: [.94, 0, .06], towers: [.15, .85, 0], works: [.03, .97, 0], plaza: [0, 0, 1] };
  const ERA = { core: [.7, .2, 0, .1, 0], mixed: [.05, .4, .35, .15, .05], estate: [0, 0, .8, .2, 0], towers: [0, 0, 0, .4, .6], works: [0, .1, .5, .3, .1], plaza: [1, 0, 0, 0, 0] };
  const draw = ps => { let x = R(), i = 0; while (i < ps.length - 1 && x >= ps[i]) { x -= ps[i]; i++; } return i; };
  const use = k => ['home', 'work', 'public'][draw(USE[k])];
  const add1 = (parts, kind, o = {}) => {
    parts = parts.filter(p => p.poly && p.poly.length >= 3 && absArea(p.poly) > .25);
    if (!parts.length) return null;
    const foot = parts[0].poly, c = centroid(foot), a = absArea(foot);
    const h = Math.max(...parts.map(p => p.y1));
    const b = { id: buildings.length + 1, parts, poly: foot, c, a, h, vol: parts.reduce((s, p) => s + absArea(p.poly) * (p.y1 - p.y0), 0),
      use: o.use || use(kind), era: o.era ?? draw(ERA[kind]), kind, round: !!o.round };
    buildings.push(b);
    return b;
  };
  const prism = (poly, h, y0 = 0) => ({ poly, y0, y1: h });
  // a building with now and then a top storey set back
  const house = (poly, h, kind, setback = .25) => {
    const parts = [prism(poly, h)];
    if (chance(setback) && h > 1.4) { const t = inset(poly, .32); if (t && absArea(t) > 1) parts.push(prism(t, h + .3, h)); }
    return add1(parts, kind);
  };
  const solid = (P, kind, hs, size = 4.5) => {
    const e = longest(P), [lo, hi] = extent(P, e), n = Math.max(1, Math.min(4, Math.round((hi - lo) / rnd(size * .75, size * 1.3))));
    let s0 = lo;
    for (let k = 0; k < n; k++) {
      const s1 = k === n - 1 ? hi : lo + (hi - lo) * (k + rnd(.7, 1.3)) / n;
      const Q = slab(P, e, s0, s1);
      if (Q.length) house(Q, rnd(hs[0], hs[1]), kind);
      s0 = s1;
    }
  };
  const perimeterBlock = (P, kind, depth, widths, hs, setback) => {
    const outer = inset(P, .3);
    if (!outer) return;
    const inner = inset(outer, depth);
    if (!inner || absArea(inner) < 7 || inner.length !== outer.length) { solid(outer, kind, hs); return; }
    for (let i = 0; i < outer.length; i++) {
      const a0 = outer[i], a1 = outer[(i + 1) % outer.length], b0 = inner[i], b1 = inner[(i + 1) % inner.length];
      const L = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
      const at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      let t = 0;
      while (t < L - 1e-6) {
        let w = rnd(widths[0], widths[1]);
        if (L - (t + w) < widths[0] * .75) w = L - t;
        const f0 = t / L, f1 = (t + w) / L;
        const lot = [at(a0, a1, f0), at(a0, a1, f1), at(b0, b1, f1), at(b0, b1, f0)];
        const corner = t === 0 || f1 >= 1 - 1e-6;
        house(lot, rnd(hs[0], hs[1]) + (corner ? .3 : 0), kind, setback);
        t += w;
      }
    }
  };
  for (const b of blocks) {
    const P = b.poly, k = b.kind;
    if (k === 'park') continue;
    if (k === 'plaza') {
      const e = longest(P), c = b.c, n = [-e[1], e[0]];
      const nave = rect(c, e, 2.3, 1.05), tower = rect(add(c, e, 2.9), e, .62, .62);
      add1([prism(nave, 1.9), prism(tower, 5.6), prism(rect(add(c, e, 2.9), e, .38, .38), 6.6, 5.6)], 'plaza', { use: 'public', era: 0 });
      // the square's edge: low houses along two sides
      const out = inset(P, .3);
      if (out) for (const s of [-1, 1]) { const Q = slab(out, n, s > 0 ? dot(n, c) + 3.2 : -Infinity, s > 0 ? Infinity : dot(n, c) - 3.2); if (Q.length && absArea(Q) > 3) solid(Q, 'core', [1.7, 2.4]); }
      continue;
    }
    if (k === 'core') {
      // the old town is finer: lanes cut its blocks into small ones
      const e = longest(P), [lo, hi] = extent(P, e), n = Math.max(1, Math.round((hi - lo) / rnd(4.5, 6.5)));
      for (let q = 0; q < n; q++) {
        const Q = slab(P, e, lo + (hi - lo) * q / n + (q ? .4 : 0), lo + (hi - lo) * (q + 1) / n - (q < n - 1 ? .4 : 0));
        if (!Q.length) continue;
        if (absArea(Q) > 30) perimeterBlock(Q, k, rnd(1.1, 1.4), [1, 2], [1.5, 2.7], .35);
        else solid(inset(Q, .25) || Q, k, [1.5, 2.6], 1.6);
      }
    } else if (k === 'mixed') {
      // taller towards the old town, lower towards the edge
      const near = Math.max(0, 1 - Math.hypot(b.c[0] - zones[0].c[0], b.c[1] - zones[0].c[1]) / 55);
      const hs = [1 + .5 * near, 1.9 + .8 * near];
      if (b.a < 40) solid(inset(P, .3) || P, k, hs);
      else {
        perimeterBlock(P, k, rnd(1.2, 1.5), [1.5, 3.2], hs, .15);
        // now and then a house in the courtyard
        const yard = inset(P, 3.4);
        if (yard && absArea(yard) > 12 && chance(.35)) { const c = centroid(yard), e = longest(yard); const f = clipConvex(rect(c, e, rnd(1.2, 2.4), rnd(.7, 1.1)), yard); if (f.length) house(f, rnd(.8, 1.4), k, 0); }
      }
    } else if (k === 'towers') {
      const pod0 = inset(P, .3);
      if (!pod0) continue;
      // a podium along one side, the towers on it and beside it
      const pe = longest(pod0), pn = [-pe[1], pe[0]], [nl, nh] = extent(pod0, pn);
      const pod = chance(.6) ? slab(pod0, pn, nl, nl + (nh - nl) * rnd(.45, .7)) : pod0;
      if (pod.length) add1([prism(pod, rnd(1.1, 1.7))], k, { use: 'work' });
      const room = inset(pod0, .9);
      if (!room) continue;
      const e = longest(room), n = Math.min(3, Math.max(1, Math.round(absArea(room) / 45)));
      for (let q = 0; q < n; q++) {
        const c = add(add(centroid(room), e, n > 1 ? (q - (n - 1) / 2) * 5.2 : rnd(-1.5, 1.5)), [-e[1], e[0]], rnd(-1.2, 1.2));
        const round = chance(.18), h = rnd(5.5, 13.5);
        let foot = round ? circle(c, rnd(1.5, 2.1)) : clipConvex(rect(c, e, rnd(1.7, 2.6), rnd(1.6, 2.3)), room);
        if (!foot.length || absArea(foot) < 4) continue;
        const parts = [prism(foot, h * .82)];
        const top = inset(foot, round ? .35 : .4);
        if (top) parts.push(prism(top, h, h * .82));
        add1(parts, k, { round });
      }
    } else if (k === 'estate') {
      const room = inset(P, .6);
      if (!room) continue;
      const e = longest(room), n = [-e[1], e[0]], [lo, hi] = extent(room, n), [el, eh] = extent(room, e);
      for (let s = lo + .9; s < hi - .5; s += rnd(3.2, 3.8)) {
        const c = add([e[0] * (el + eh) / 2, e[1] * (el + eh) / 2], n, s);
        if (chance(.16)) { const f = clipConvex(rect(add(c, e, rnd(-3, 3)), e, 1.05, 1.05), room); if (f.length) add1([prism(f, rnd(4, 6.2))], k); continue; }
        const bar = clipConvex(rect(c, e, (eh - el) / 2 - .4, .58), room);
        if (!bar.length) continue;
        // a long slab is two buildings of their own
        const [bl, bh] = extent(bar, e);
        if (bh - bl > 9 && chance(.6)) { const m = (bl + bh) / 2 + rnd(-1, 1); for (const [x0, x1] of [[bl, m - .15], [m + .15, bh]]) { const Q = slab(bar, e, x0, x1); if (Q.length) add1([prism(Q, rnd(1.4, 2.6))], k); } }
        else add1([prism(bar, rnd(1.4, 2.6))], k);
      }
    } else if (k === 'works') {
      const room = inset(P, .4);
      if (!room) continue;
      const e = longest(room), [lo, hi] = extent(room, e), n = Math.max(1, Math.min(3, Math.round((hi - lo) / 7)));
      for (let q = 0; q < n; q++) {
        const Q = slab(room, e, lo + (hi - lo) * q / n + (q ? .3 : 0), lo + (hi - lo) * (q + 1) / n - (q < n - 1 ? .3 : 0));
        if (Q.length) add1([prism(Q, rnd(.75, 1.35))], k, { use: chance(.9) ? 'work' : 'public' });
      }
    }
  }
  // a few blocks are new: the youngest age, built lately
  buildings.forEach(b => { if (b.kind === 'mixed' && chance(.06)) b.era = 4; });

  // ---------------------------------------------------------------- trees
  const trees = [];
  for (const b of blocks.filter(x => x.kind === 'park')) {
    const room = inset(b.poly, .7);
    if (!room) continue;
    const e = longest(room), n = [-e[1], e[0]], c = b.c;
    for (let x = -60; x < 60; x += 1.75) for (let z = -60; z < 60; z += 1.75) {
      const p = add(add(c, e, x + rnd(-.5, .5)), n, z + rnd(-.5, .5));
      // two paths cross the park
      if (Math.abs(dot([p[0] - c[0], p[1] - c[1]], e)) < .7 || Math.abs(dot([p[0] - c[0], p[1] - c[1]], n)) < .7) continue;
      if (inside(room, p) && chance(.82)) trees.push({ x: p[0], z: p[1], r: rnd(.42, .62) });
    }
  }
  const row = (o, d, off, step) => {
    for (let t = -80; t < 80; t += step) {
      const p = add(add(o, d, t), [-d[1], d[0]], off);
      if (Math.abs(p[0]) > CITY - .6 || Math.abs(p[1]) > CITY - .6) continue;
      if (Math.abs(sR(p)) < hw + .4) continue;
      if (blocks.some(b => inside(b.poly, p))) continue;
      trees.push({ x: p[0], z: p[1], r: rnd(.36, .48) });
    }
  };
  for (const s of [-1, 1]) { row(P1, dA, s * (ha - .45), 2.1); row(P0, dR, s * (hw + 1.25), 2.3); }

  // ---------------------------------------------------------------- the street graph
  const lines = [
    ...U.map((g, i) => ({ o: W(g.p, 0), d: e2, w: g.w, kind: g.w > 2 ? 'main' : 'street' })),
    ...V.map((g, i) => ({ o: W(0, g.p), d: e1, w: g.w, kind: g.w > 2 ? 'main' : 'street' })),
    { o: P1, d: dA, w: ha * 2 - .4, kind: 'avenue', bridge: true },
    { o: add(P0, nR, hw + .85), d: dR, w: 1.3, kind: 'bank' },
    { o: add(P0, nR, -(hw + .85)), d: dR, w: 1.3, kind: 'bank' },
  ];
  // where a line is inside the city
  const span = L => {
    let t0 = -Infinity, t1 = Infinity;
    for (let k = 0; k < 2; k++) {
      if (Math.abs(L.d[k]) < 1e-9) { if (Math.abs(L.o[k]) > CITY) return null; continue; }
      let a = (-CITY - L.o[k]) / L.d[k], b = (CITY - L.o[k]) / L.d[k];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    return t1 > t0 + .5 ? [t0, t1] : null;
  };
  lines.forEach(L => { L.span = span(L); });
  const live = lines.filter(L => L.span);
  // bridges: every other street that crosses the water, at least two
  const crossing = live.filter(L => L.kind !== 'bank' && L.kind !== 'avenue' && Math.sign(sR(add(L.o, L.d, L.span[0]))) !== Math.sign(sR(add(L.o, L.d, L.span[1]))));
  crossing.sort((a, b) => dot(a.o, dR) - dot(b.o, dR));
  const first = Math.floor(R() * 2);
  crossing.forEach((L, i) => { L.bridge = (i - first) % 2 === 0 || L.kind === 'main'; });
  const nodes = [], key = new Map();
  const node = p => { const k = `${p[0].toFixed(2)},${p[1].toFixed(2)}`; if (!key.has(k)) { key.set(k, nodes.length); nodes.push(p); } return key.get(k); };
  const edges = [], streets = [];
  for (const L of live) {
    const ts = [L.span[0], L.span[1]];
    for (const M of live) {
      if (M === L) continue;
      const den = L.d[0] * M.d[1] - L.d[1] * M.d[0];
      if (Math.abs(den) < 1e-6) continue;
      const t = ((M.o[0] - L.o[0]) * M.d[1] - (M.o[1] - L.o[1]) * M.d[0]) / den;
      const u = ((M.o[0] - L.o[0]) * L.d[1] - (M.o[1] - L.o[1]) * L.d[0]) / den;
      if (t > L.span[0] && t < L.span[1] && u >= M.span[0] && u <= M.span[1]) ts.push(t);
    }
    ts.sort((a, b) => a - b);
    let run = null;
    for (let k = 0; k < ts.length - 1; k++) {
      const a = add(L.o, L.d, ts[k]), b = add(L.o, L.d, ts[k + 1]);
      if (ts[k + 1] - ts[k] < .05) continue;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const wet = Math.abs(sR(mid)) < hw;
      if (wet && !L.bridge) { run = null; continue; }
      const ia = node(a), ib = node(b);
      edges.push({ a: ia, b: ib, len: Math.hypot(b[0] - a[0], b[1] - a[1]), w: L.w, kind: L.kind, bridge: wet });
      if (run && !wet === !run.wet) run.b = b; else { run = { a, b, w: L.w, kind: L.kind, wet }; streets.push(run); }
    }
  }
  const bridges = streets.filter(s => s.wet);

  // ---------------------------------------------------------------- the plate and the water
  const plate = [[-PLATE, -PLATE], [PLATE, -PLATE], [PLATE, PLATE], [-PLATE, PLATE]];
  const c0 = dot(nR, P0);
  const land = [clipHalf(plate, nR, c0 + hw), clipHalf(plate, [-nR[0], -nR[1]], -c0 + hw)].filter(p => p.length);
  const water = clipHalf(clipHalf(plate, nR, c0 - hw), [-nR[0], -nR[1]], -c0 - hw);

  return {
    seed, rot, e1, e2, PLATE, CITY,
    river: { o: P0, d: dR, n: nR, hw, bank, s: sR }, avenue: { o: P1, d: dA, n: nA, hw: ha, s: sA },
    blocks, buildings, trees, streets, bridges, land, water, zones,
    graph: { nodes, edges },
    plaza: plaza ? plaza.c : zones[0].c, parks: blocks.filter(b => b.kind === 'park'),
  };
}

/**
 * The city in n districts: n centres spread over the buildings (each as far from the others as can
 * be), every building in the district of the nearest. Returns {of: district per building (by index),
 * at: the middle of each district's buildings, size: how many}.
 */
export function districts(city, n, seed = 1) {
  const B = city.buildings, R = rng(seed * 7 + n);
  const cs = [B[Math.floor(R() * B.length)].c];
  // start from a point near an edge so the first district is not the middle
  cs[0] = B.reduce((b, x) => (Math.hypot(...x.c) > Math.hypot(...b.c) ? x : b), B[0]).c;
  while (cs.length < n) {
    let best = null, bd = -1;
    for (const b of B) { const d = Math.min(...cs.map(c => Math.hypot(b.c[0] - c[0], b.c[1] - c[1]))); if (d > bd) { bd = d; best = b; } }
    cs.push(best.c);
  }
  // a few rounds of moving each centre to the middle of its buildings
  let of = new Int32Array(B.length);
  for (let it = 0; it < 6; it++) {
    B.forEach((b, i) => { let k = 0, bd = Infinity; cs.forEach((c, j) => { const d = Math.hypot(b.c[0] - c[0], b.c[1] - c[1]); if (d < bd) { bd = d; k = j; } }); of[i] = k; });
    for (let j = 0; j < n; j++) {
      let x = 0, z = 0, m = 0;
      B.forEach((b, i) => { if (of[i] === j) { x += b.c[0]; z += b.c[1]; m++; } });
      if (m) cs[j] = [x / m, z / m];
    }
  }
  // the districts numbered from the back left to the front right, so the order on the model reads
  const order = cs.map((c, j) => j).sort((a, b) => (cs[a][1] + cs[a][0] * .35) - (cs[b][1] + cs[b][0] * .35));
  const rank = new Int32Array(n); order.forEach((j, r) => { rank[j] = r; });
  of = of.map(k => rank[k]);
  const at = order.map(j => cs[j]), size = new Array(n).fill(0);
  of.forEach(k => { size[k]++; });
  return { of, at, size };
}

/**
 * A walk through the streets from the point `from` (cm): the minutes to every node, and to every
 * building (along the streets to the nearest one, then across). speed in km/h.
 */
export function walk(city, from, speed = 4.8) {
  const { nodes, edges } = city.graph, n = nodes.length;
  const perMin = speed * 1000 / 60 / 10; // model centimetres a minute (1 cm = 10 m)
  const adj = Array.from({ length: n }, () => []);
  edges.forEach((e, i) => { adj[e.a].push([e.b, e.len]); adj[e.b].push([e.a, e.len]); });
  const dist = new Float64Array(n).fill(Infinity);
  // start from the nearest point of the nearest street
  const foot = nearestOn(city, from);
  if (foot) {
    const e = edges[foot.edge];
    dist[e.a] = Math.min(dist[e.a], foot.off + foot.t);
    dist[e.b] = Math.min(dist[e.b], foot.off + e.len - foot.t);
  }
  const done = new Uint8Array(n);
  for (;;) {
    let k = -1, bd = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; k = i; }
    if (k < 0) break;
    done[k] = 1;
    for (const [j, l] of adj[k]) if (dist[k] + l < dist[j]) dist[j] = dist[k] + l;
  }
  const node = Float32Array.from(dist, d => d / perMin);
  const building = Float32Array.from(city.buildings, b => {
    const f = nearestOn(city, b.c);
    if (!f) return Infinity;
    const e = edges[f.edge];
    return Math.min(dist[e.a] + f.t, dist[e.b] + e.len - f.t, foot && f.edge === foot.edge ? Math.abs(f.t - foot.t) + foot.off : Infinity) / perMin + f.off / perMin;
  });
  return { node, building, perMin, start: foot ? foot.p : from };
}

// the point of the street network nearest to p: {edge, t (cm from its start), off (cm away), p}
function nearestOn(city, p) {
  const { nodes, edges } = city.graph;
  let best = null;
  edges.forEach((e, i) => {
    const a = nodes[e.a], b = nodes[e.b], d = [b[0] - a[0], b[1] - a[1]], l2 = d[0] * d[0] + d[1] * d[1] || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2));
    const q = [a[0] + d[0] * t, a[1] + d[1] * t], off = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || off < best.off) best = { edge: i, t: t * Math.sqrt(l2), off, p: q };
  });
  return best;
}
