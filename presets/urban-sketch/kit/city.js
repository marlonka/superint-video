/**
 * urban-sketch city: what a sketcher draws on the spot, in true perspective.
 *
 * `view()` is the sketcher standing in the street: eye height, the direction they face, and a
 * fit that scales the drawing into a rectangle of the page. Things are built in metres in the
 * world (x to the right, y up, z away from the sketcher) and come out as pen strokes, pencil
 * guides, washes and a silhouette on the page: `building()` (walls with their windows,
 * shutters, balconies, shopfronts, awnings, cornices and roofs), `ground()`, `sky()`, `tree()`,
 * `lamp()`, `person()` (quick gesture figures that can walk), `car()`, `tram()`, `bike()`,
 * `cafe()`, `wires()`, `skyline()`, `birds()`. `compose()` puts them together the way a
 * sketcher works: pencil guides, the pen from the nearest thing outward with lines that stop at
 * whatever stands in front, then the washes, back to front, each lifted where something nearer
 * stands, a little off its lines.
 *
 * The sun shines from the left and a little toward the sketcher, so walls facing right are in
 * shadow, and shadows fall to the right and back across the street.
 */
import { random } from '/runtime/scene.js';
import { stroke, plan, pen, hatch, zigzag, scribble, ellipse, closed, lerp, TAU, reach } from './pen.js';
import { wash, lay, lift, knock, rough, blot, fillPts, strokePts, mix, clamp, prog, R, fbm1, absorb } from './paper.js';

// ---------------------------------------------------------------- the view

/** The sun's direction (toward it). */
export const SUN = (() => { const v = [-0.62, 0.58, -0.36], l = Math.hypot(...v); return v.map(c => c / l); })();
/** The sketcher's shadow colour: ultramarine and burnt sienna, granulating. */
export const SHADE = mix(['ultramarine', 0.52], ['sienna', 0.4], ['violet', 0.08]);

/**
 * The sketcher in the street at the world's origin: eye height `eye` metres, facing `yaw`
 * radians to the right of straight down the z axis. fit() scales and places the drawing so
 * given world points fill a rectangle of the page.
 */
export function view({ yaw = 0.35, eye = 1.6 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const V = {
    yaw, eye, k: 1000, ox: 0, oy: 0,
    cam: q => [q[0] * c - q[2] * s, q[1] - eye, q[0] * s + q[2] * c],
    n(q) { const [x, y, z] = V.cam(q); const zz = Math.max(z, 0.25); return [x / zz, -y / zz]; },
    /** A world point on the page. */
    p(q) { const [a, b] = V.n(q); return [V.ox + a * V.k, V.oy + b * V.k]; },
    depth: q => V.cam(q)[2],
    /** Page pixels per metre at a world point. */
    scale: q => V.k / Math.max(0.25, V.cam(q)[2]),
    /** Scales and places the view so `pts` fill [x, y, w, h] of the page; ax, ay align it inside. */
    fit(pts, [x, y, w, h], { ax = 0.5, ay = 0.5 } = {}) {
      const N = pts.map(V.n), xs = N.map(q => q[0]), ys = N.map(q => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      V.k = Math.min(w / (x1 - x0), h / (y1 - y0));
      V.ox = x + (w - (x1 - x0) * V.k) * ax - x0 * V.k;
      V.oy = y + (h - (y1 - y0) * V.k) * ay - y0 * V.k;
      return V;
    },
    /** Sets the lens directly: `k` px per unit of the picture plane, the point straight ahead at (x, y) of the page. */
    frame(k, x, y) { V.k = k; V.ox = x; V.oy = y; return V; },
    /** The horizon's height on the page (eye level: every standing head is on it). */
    get horizon() { return V.oy; },
    /** The vanishing point of a horizontal direction [dx, dz] on the page. */
    vp(dx, dz) { const xc = dx * c - dz * s, zc = dx * s + dz * c; return [V.ox + (xc / zc) * V.k, V.oy]; },
    /** The point on the ground under a page point. */
    ground(sx, sy) {
      const nx = (sx - V.ox) / V.k, ny = (sy - V.oy) / V.k, zc = eye / Math.max(1e-3, ny), xc = nx * zc;
      return [xc * c + zc * s, 0, -xc * s + zc * c];
    },
  };
  return V;
}

const hull = pts => {
  const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
};
export { hull };

/** A vertical wall from ground point a = [x, z] to b, as a function (s metres along it, y up) → world point. */
export const wallOf = (a, b) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { len, at: (s, y) => [a[0] + (b[0] - a[0]) * s / len, y, a[1] + (b[1] - a[1]) * s / len], n: [(b[1] - a[1]) / len, 0, -(b[0] - a[0]) / len] };
};

// ---------------------------------------------------------------- composing

/**
 * Builds the things of a view into one sketch for the page and gives every mark its time:
 * pencil guides in `lead` [from, to] seconds, the pen in `ink` (things in the order given, the
 * first one first: put the subject first), washes in `wash`. Returns {items, draw(time, extra)}
 * where extra holds things made every frame (people walking), drawn at once.
 */
export function compose(P, V, things, { lead = [0, 0.6], ink = [0.3, 3], wash = [2.2, 4.2], loose = 1 } = {}) {
  const u = P.u;
  const items = things.map((t, i) => build(P, V, t, i, loose));
  const strokesIn = list => list.flatMap(it => it.ink);
  plan(items.flatMap(it => it.lead), lead[0], lead[1] - lead[0], { lift: 0.4 });
  plan(strokesIn(items), ink[0], ink[1] - ink[0], { lift: 0.3 });
  const fills = items.flatMap(it => it.fills);
  const span = wash[1] - wash[0], step = fills.length > 1 ? span * 0.7 / (fills.length - 1) : 0;
  fills.forEach((f, i) => { f.at = f.at ?? wash[0] + i * step; f.dur = f.dur ?? Math.min(0.9, Math.max(0.3, span * 0.3)); });
  const sorted = items.slice().sort((a, b) => b.depth - a.depth);
  return {
    items,
    /** Draws the sketch at `time`; extra: things made this frame (already built with build()). */
    draw(time, extra = [], { inkK = 1 } = {}) {
      const all = extra.length ? [...sorted, ...extra].sort((a, b) => b.depth - a.depth) : sorted;
      pen(P, all.flatMap(it => it.lead), time);
      for (const it of all) {
        if (it.sil && it.knock !== false) knock(P, it.sil, { layers: ['ink'] });
        pen(P, it.ink, time, { k: inkK });
      }
      for (const it of all) {
        if (it.sil && it.lift !== false && it.fills.length) lift(P, it.silWash, { k: 1, layers: ['wet', 'dry', 'gran'] });
        for (const f of it.fills) {
          if (f.dab) { dab(P, f, time); continue; }
          lay(P, f.S, time, { at: f.at, dur: f.dur, dry: f.dry ?? 1.2, from: f.from ?? 'left', wet: f.wet ?? true });
        }
      }
    },
  };
}

/**
 * Makes one thing for the page: its strokes (pen and pencil), washes (cached sprites) and
 * silhouette. `t.make(V, u)` returns {ink: [[pts, opts]], lead: [[pts, opts]], fills: [{pts,
 * pig, d, …wash options}], sil: pts, depth}. Things made every frame pass dab: true on their
 * fills and come back uncached.
 */
export function build(P, V, t, index = 0, loose = 1) {
  const u = P.u, m = t.make(V, u), seed = t.seed ?? `it${index}`;
  const mk = kind => (m[kind] || []).map(([pts, o = {}], j) => stroke(pts, u, { w: 0.2 * u, ...o, kind, seed: `${seed}-${kind}-${j}` }));
  const ink = mk('ink'), leadS = mk('lead');
  // washes sit a little off the lines, as they do when they go on fast
  const off = [(R(seed, 1) - 0.4) * 0.9 * u * loose, (R(seed, 2) - 0.6) * 0.7 * u * loose];
  const fills = (m.fills || []).map((f, j) => {
    if (f.dab) return f;
    if (f.shape) {
      const S = wash(P, `${seed}|f${j}|${f.key ?? ''}`, f.box, f.shape, { pig: f.pig, d: f.d, mottle: f.mottle ?? 0.5, charge: f.charge ?? [], drybrush: f.drybrush ?? 0, rim: f.rim ?? 0.8, grade: f.grade ?? null, gradeX: f.gradeX ?? null, reserve: f.reserve ?? null, reserveDry: f.reserveDry ?? 0, soft: f.soft ?? 0, seed: `${seed}-w${j}` });
      return { S, at: f.at, dur: f.dur, dry: f.dry, from: f.from, wet: f.wet };
    }
    const pts = rough(f.pts.map(q => [q[0] + off[0], q[1] + off[1]]), { amp: (f.amp ?? 0.35) * u * loose, step: 1.6 * u, seed: `${seed}-f${j}` });
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), pad = 2 * u;
    const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
    const { pig = 'ochre', d = 0.8, mottle = 0.4, charge = [], drybrush = 0.08, rim = 0.8, soft = 0, grade = null, gradeX = null, reserve = null, reserveDry = 0.4 } = f;
    const S = wash(P, `${seed}|f${j}|${f.key ?? ''}`, box, g => fillPts(g, pts), { pig, d, mottle, charge, drybrush, rim, soft, grade, gradeX, reserve, reserveDry, seed: `${seed}-w${j}` });
    return { S, at: f.at, dur: f.dur, dry: f.dry, from: f.from, wet: f.wet };
  });
  // a silhouette is one outline or a list of them
  const multi = !!(m.sil && m.sil.length && Array.isArray(m.sil[0][0]));
  const sil = m.sil && (multi || m.sil.length > 2) ? m.sil : null;
  const roughSil = (p, k) => rough(p, { amp: 0.25 * u, step: 1.4 * u, seed: `${seed}-sil${k}` });
  return {
    seed, depth: m.depth ?? 0, ink, lead: leadS, fills, sil, knock: t.knock, lift: t.lift,
    silWash: sil ? (multi ? sil.map(roughSil) : roughSil(sil, 0)) : null,
  };
}

/** A quick dab of colour laid at once (for things that move): a filled shape with a darker edge. */
export function dab(P, f, time) {
  const { pts, pig = 'ultramarine', d = 0.9, k = 1 } = f;
  if (!pts || pts.length < 3 || k <= 0) return;
  for (const [layer, a] of [['dry', 1], ['gran', 0.6]]) {
    const g = P[layer];
    g.save(); g.globalAlpha = clamp(a * k); g.fillStyle = absorb(pig, d); fillPts(g, pts); g.restore();
  }
}

// ---------------------------------------------------------------- buildings

const FLOOR = 3.2;

/**
 * A building: a box from x[0] to x[1] and z[0] to z[1] metres, h high, drawn with what a
 * sketcher notices. Options: floors (else from h), bays per face (else from width), roof
 * ('gable' with the ridge along x, 'ridge' along z, 'flat' with a parapet, 'mansard'), wall
 * (pigment or mix), roofPig, shutters (pigment or null), shop (a shopfront on the ground floor
 * of the faces that show: true or a pigment for its awning), balconies (share of windows with a
 * balcony), sign (true: a sign board scribbled over the shop), detail (0..1: how much of the
 * facade is drawn out; far buildings get less), seed.
 */
export function building(o) {
  const { x: [x0, x1], z: [z0, z1], h = 12, roof = 'gable', pitch = 0.55, wall = 'ochre', roofPig = 'sienna', shutters = 'viridian', shop = false, balconies = 0.3, detail = 1, chimneys = 2, seed = `b${x0},${z0}` } = o;
  const floors = o.floors ?? Math.max(1, Math.floor(h / FLOOR));
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const rh = roof === 'gable' ? (z1 - z0) / 2 * pitch : roof === 'ridge' ? (x1 - x0) / 2 * pitch : roof === 'mansard' ? 2.6 : 0.9;
  const pts = [...corners.map(([x, z]) => [x, 0, z]), ...corners.map(([x, z]) => [x, h + rh, z])];
  return {
    seed, pts,
    make(V, u) {
      const ink = [], lead = [], fills = [], P2 = q => V.p(q);
      const S = V.scale([(x0 + x1) / 2, h / 2, z0]);
      const lw = 0.27 * u * clamp((S / (V.k / 14)) ** 0.45, 0.45, 1.2);
      const L = (q, extra = {}) => ink.push([q, { w: lw, ...extra }]);
      const Lf = (q, extra = {}) => ink.push([q, { w: lw * 0.7, over: 0.25, ...extra }]);
      // faces that show, each as a wall from its left to its right as seen
      const faces = [];
      if (z0 > 0) faces.push(wallOf([x0, z0], [x1, z0]));
      if (z1 < 0) faces.push(wallOf([x1, z1], [x0, z1]));
      if (x0 > 0) faces.push(wallOf([x0, z1], [x0, z0]));
      if (x1 < 0) faces.push(wallOf([x1, z0], [x1, z1]));
      // pencil: the box, run on past its corners toward the vanishing points
      for (const f of faces) {
        const a = f.at(-1.5, 0), b = f.at(f.len + 1.5, 0), c = f.at(-1.5, h), d = f.at(f.len + 1.5, h);
        lead.push([[P2(a), P2(b)], { w: 0.1 * u, over: 0 }], [[P2(c), P2(d)], { w: 0.1 * u, over: 0 }]);
      }
      const all = [];
      for (const f of faces) {
        const sun = f.n[0] * SUN[0] + f.n[2] * SUN[2], lit = sun > 0.05, dark = clamp((0.6 - sun) * 1.15, 0, 1.15);
        const q = (s, y) => P2(f.at(s, y));
        const poly = [q(0, 0), q(f.len, 0), q(f.len, h), q(0, h)];
        all.push(...poly);
        // the wall: its colour, and a shadow glaze over it when it faces away from the sun
        fills.push({ pts: poly, pig: wall, d: 0.55, mottle: 0.45, grade: [0.75, 1.05], charge: [['sienna', 0.25, 4, 4], ['ochre', 0.3, 4, 5]], from: 'top' });
        if (dark > 0.08) fills.push({ pts: poly, pig: SHADE, d: 0.8 * dark, mottle: 0.5, grade: [0.8, 1.15], from: 'top', drybrush: 0.06 });
        // the outline: corners and the eaves, the foot of the wall left loose
        L([q(0, h + 0.15), q(0, 0)]); L([q(f.len, h + 0.15), q(f.len, 0)]);
        L([q(-0.2, h), q(f.len + 0.3, h)], { bow: 0.2 });
        Lf([q(0.3, 0), q(f.len * (0.5 + 0.4 * random(seed, f.len)), 0)]);
        if (detail <= 0.2) continue;
        // cornice and a string course over the ground floor
        L([q(0, h - 0.45), q(f.len, h - 0.45)], { w: lw * 0.6 });
        const gH = shop ? 4.2 : FLOOR;
        Lf([q(0, gH), q(f.len, gH)]);
        // under the eaves: a band of shadow hatched in
        if (detail > 0.5) {
          for (const l of hatch([q(0, h - 0.45), q(f.len, h - 0.45), q(f.len, h - 1.2), q(0, h - 1.2)], { angle: -1.1, gap: Math.max(0.45 * u, lw * 3.2), seed: `${seed}-eave${f.len}` })) Lf(l, { w: lw * 0.55, over: 0.1 });
        }
        // the windows of the upper floors
        const bays = Math.max(1, o.bays ?? Math.round(f.len / 3));
        const bw = f.len / bays, ww = Math.min(1.25, bw * 0.48), wh = 1.75;
        const upper = Math.max(1, floors - (shop || floors > 1 ? 1 : 0));
        for (let fl = 0; fl < upper; fl++) {
          const yb = gH + 0.9 + fl * ((h - gH - 0.6) / upper);
          if (yb + wh > h - 0.6) continue;
          for (let b = 0; b < bays; b++) {
            const sc = bw * (b + 0.5), id = `${seed}-${f.len}-${fl}-${b}`;
            const w0 = sc - ww / 2, w1 = sc + ww / 2, win = [q(w0, yb), q(w1, yb), q(w1, yb + wh), q(w0, yb + wh)];
            if (detail < 0.6) { Lf([win[3], win[2]]); Lf([win[0], win[3]], { w: lw * 0.5 }); fills.push({ pts: win, pig: 'payne', d: 0.85, mottle: 0.3, rim: 0.5 }); continue; }
            // the opening, its sill run past it, the glass dark with the light kept on one pane
            Lf(closed(win), { over: 0.3 });
            Lf([q(w0 - 0.2, yb - 0.08), q(w1 + 0.25, yb - 0.08)], { w: lw * 0.8 });
            Lf([q(sc, yb), q(sc, yb + wh)], { w: lw * 0.45 });
            const glass = [q(w0 + 0.08, yb + 0.05), q(w1 - 0.08, yb + 0.05), q(w1 - 0.08, yb + wh - 0.08), q(w0 + 0.08, yb + wh - 0.08)];
            fills.push({ pts: glass, pig: random(id, 1) < 0.5 ? 'payne' : 'indigo', d: lit ? 1.25 : 1.6, mottle: 0.35, rim: 0.6, drybrush: 0.15, grade: [1.2, 0.55], amp: 0.15, reserveDry: 0.12,
              reserve: g => fillPts(g, [q(w0 + 0.2, yb + wh * 0.62), q(w0 + 0.45, yb + wh * 0.62), q(w0 + 0.62, yb + wh * 0.92), q(w0 + 0.37, yb + wh * 0.92)].map(v => [v[0], v[1]])) });
            // dark under the lintel
            for (const l of hatch([q(w0, yb + wh), q(w1, yb + wh), q(w1, yb + wh * 0.72), q(w0, yb + wh * 0.72)], { angle: -0.8, gap: Math.max(0.35 * u, lw * 2.6), seed: `${id}h` })) Lf(l, { w: lw * 0.5, over: 0.05 });
            if (shutters && random(id, 2) < 0.7) {
              for (const side of [-1, 1]) {
                const sx0 = side < 0 ? w0 - ww * 0.5 : w1, sx1 = side < 0 ? w0 : w1 + ww * 0.5;
                const sh = [q(sx0, yb), q(sx1, yb), q(sx1, yb + wh), q(sx0, yb + wh)];
                Lf(closed(sh), { w: lw * 0.6 });
                if (detail > 0.8) for (let k = 1; k < 4; k++) { const yy = yb + wh * (k / 4 + (random(id, 10 + k + side) - 0.5) * 0.08); Lf([q(sx0 + ww * 0.08, yy), q(sx1 - ww * 0.12 * random(id, 20 + k), yy)], { w: lw * 0.35, over: 0 }); }
                fills.push({ pts: sh, pig: random(id, 6) < 0.4 && shutters === 'viridian' ? mix(['viridian', 0.6], ['sap', 0.4]) : shutters, d: (lit ? 0.75 : 0.95) * (0.85 + 0.3 * random(id, 7)), mottle: 0.45, rim: 0.7, amp: 0.15 });
              }
            }
            if (fl > 0 && fl < upper && random(id, 3) < balconies) {
              // a balcony: its slab, a railing of quick verticals, a shadow under it
              const ex = 0.45, by = yb - 0.15;
              const out = (s, y) => P2([f.at(s, y)[0] - f.n[0] * ex, y, f.at(s, y)[2] - f.n[2] * ex]);
              L([out(w0 - 0.35, by), out(w1 + 0.35, by)], { w: lw * 0.8 });
              L([out(w0 - 0.35, by + 0.95), out(w1 + 0.35, by + 0.95)], { w: lw * 0.6 });
              const nRail = 7;
              for (let k = 0; k <= nRail; k++) { const s = lerp(w0 - 0.35, w1 + 0.35, k / nRail); Lf([out(s, by), out(s, by + 0.95)], { w: lw * 0.4, over: 0 }); }
              fills.push({ pts: [q(w0 - 0.35, by), q(w1 + 0.35, by), q(w1 + 0.1, by - 0.55), q(w0 - 0.1, by - 0.55)], pig: SHADE, d: 1, mottle: 0.3 });
            }
          }
        }
        // the ground floor: a shopfront with its awning, or a door and windows
        if (shop) {
          const awn = typeof shop === 'string' ? shop : 'vermilion';
          const s0 = 0.5, s1 = f.len - 0.5, top = 3.6;
          const front = [q(s0, 0), q(s1, 0), q(s1, top), q(s0, top)];
          Lf(closed(front), { w: lw * 0.9 });
          const panes = Math.max(2, Math.round((s1 - s0) / 2.2));
          for (let k = 1; k < panes; k++) { const s = lerp(s0, s1, k / panes); Lf([q(s, 0), q(s, top)], { w: lw * 0.6 }); }
          fills.push({ pts: [q(s0 + 0.1, 0.1), q(s1 - 0.1, 0.1), q(s1 - 0.1, top - 0.2), q(s0 + 0.1, top - 0.2)], pig: 'indigo', d: 1.45, mottle: 0.45, rim: 0.6, drybrush: 0.2, grade: [1.3, 0.6], reserveDry: 0.12,
            reserve: g => { for (let k = 0; k < panes; k++) { const s = lerp(s0, s1, (k + 0.3) / panes); fillPts(g, [q(s, 0.6), q(s + 0.35, 0.6), q(s + 0.9, top - 0.5), q(s + 0.55, top - 0.5)]); } } });
          // the awning: out from the wall and down, stripes, a scalloped edge
          const ex = 1.7, drop = 0.75;
          const outer = (s, y) => P2([f.at(s, y)[0] - f.n[0] * ex, y, f.at(s, y)[2] - f.n[2] * ex]);
          const aw = [q(s0 - 0.2, top + 0.35), q(s1 + 0.2, top + 0.35), outer(s1 + 0.2, top + 0.35 - drop), outer(s0 - 0.2, top + 0.35 - drop)];
          L(closed(aw), { w: lw });
          const stripes = Math.max(4, Math.round((s1 - s0) / 0.55));
          for (let k = 0; k < stripes; k += 2) {
            const a0 = lerp(s0 - 0.2, s1 + 0.2, k / stripes), a1 = lerp(s0 - 0.2, s1 + 0.2, (k + 1) / stripes);
            fills.push({ pts: [q(a0, top + 0.35), q(a1, top + 0.35), outer(a1, top + 0.35 - drop), outer(a0, top + 0.35 - drop)], pig: awn, d: 0.95, mottle: 0.35, rim: 0.7, amp: 0.12 });
          }
          const sc = [];
          for (let k = 0; k <= stripes * 3; k++) { const s = lerp(s0 - 0.2, s1 + 0.2, k / (stripes * 3)); const y = top + 0.35 - drop - (k % 3 === 1 ? 0.22 : 0.05); sc.push(outer(s, y)); }
          Lf(sc, { w: lw * 0.7 });
          fills.push({ pts: [...sc, outer(s1 + 0.2, top + 0.35 - drop)], pig: awn, d: 1.1, mottle: 0.3, rim: 0.6, amp: 0.1 });
          // the shadow the awning throws on the shopfront
          fills.push({ pts: [q(s0, top), q(s1, top), q(s1, top - 1.1), q(s0, top - 1.4)], pig: SHADE, d: 0.9, mottle: 0.4 });
          if (o.sign !== false && detail > 0.6) {
            // a sign board with the shop's name as a scribble (no real name)
            const sw = Math.min(5, (s1 - s0) * 0.6), sm = (s0 + s1) / 2;
            const board = [q(sm - sw / 2, top + 0.55), q(sm + sw / 2, top + 0.55), q(sm + sw / 2, top + 1.25), q(sm - sw / 2, top + 1.25)];
            Lf(closed(board), { w: lw * 0.8 });
            const word = [];
            for (let k = 0; k <= 26; k++) { const s = lerp(sm - sw * 0.38, sm + sw * 0.38, k / 26); word.push(q(s, top + 0.9 + (k % 2 ? 0.16 : -0.06) * (random(seed, k) * 0.6 + 0.6))); }
            Lf(word, { w: lw * 0.55, over: 0 });
            fills.push({ pts: board, pig: 'indigo', d: 0.35, mottle: 0.3 });
          }
        } else if (detail > 0.4) {
          const bays0 = Math.max(1, Math.round(f.len / 3)), bw0 = f.len / bays0, dIx = Math.floor(bays0 / 2);
          for (let b = 0; b < bays0; b++) {
            const sc = bw0 * (b + 0.5);
            if (b === dIx) {
              const d0 = sc - 0.65, d1 = sc + 0.65, dh = 2.6, door = [q(d0, 0), q(d0, dh), q(d1, dh), q(d1, 0)];
              L(door, { w: lw * 0.9 });
              Lf([q(d0 - 0.25, dh + 0.25), q(d1 + 0.25, dh + 0.25)]);
              fills.push({ pts: [q(d0, 0), q(d1, 0), q(d1, dh), q(d0, dh)], pig: o.doorPig ?? 'sienna', d: 1.1, mottle: 0.4, rim: 0.7 });
            } else {
              const w0 = sc - 0.6, w1 = sc + 0.6, win = [q(w0, 1.1), q(w1, 1.1), q(w1, 2.7), q(w0, 2.7)];
              Lf(closed(win));
              fills.push({ pts: win, pig: 'payne', d: 0.9, mottle: 0.3, grade: [1.2, 0.6] });
            }
          }
        }
        // cracks of age and a few stones at the corners
        if (detail > 0.7) {
          for (let k = 0; k < 3; k++) {
            const s = random(seed, 40 + k) < 0.5 ? 0.15 : f.len - 1.15, y = 0.6 + k * 1.1 + random(seed, 44 + k) * 0.4;
            Lf([q(s, y), q(s + 1, y)], { w: lw * 0.45, over: 0.05 });
          }
        }
      }
      // the roof
      const roofPts = [];
      const top = (x, z, y) => P2([x, y, z]);
      if (roof === 'gable' || roof === 'ridge') {
        const along = roof === 'gable';
        const r0 = along ? [x0 - 0.3, h + rh, (z0 + z1) / 2] : [(x0 + x1) / 2, h + rh, z0 - 0.3];
        const r1 = along ? [x1 + 0.3, h + rh, (z0 + z1) / 2] : [(x0 + x1) / 2, h + rh, z1 + 0.3];
        const eaves = along ? [[[x0 - 0.3, h, z0 - 0.4], [x1 + 0.3, h, z0 - 0.4]], [[x0 - 0.3, h, z1 + 0.4], [x1 + 0.3, h, z1 + 0.4]]]
          : [[[x0 - 0.4, h, z0 - 0.3], [x0 - 0.4, h, z1 + 0.3]], [[x1 + 0.4, h, z0 - 0.3], [x1 + 0.4, h, z1 + 0.3]]];
        for (const [e0, e1] of eaves) {
          // a slope from an eave up to the ridge, if it faces the sketcher
          const cen = [(e0[0] + e1[0] + r0[0] + r1[0]) / 4, (e0[1] + r0[1]) / 2, (e0[2] + e1[2] + r0[2] + r1[2]) / 4];
          const ux = [e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]], uy = [r0[0] - e0[0], r0[1] - e0[1], r0[2] - e0[2]];
          let nrm = [ux[1] * uy[2] - ux[2] * uy[1], ux[2] * uy[0] - ux[0] * uy[2], ux[0] * uy[1] - ux[1] * uy[0]];
          if (nrm[1] < 0) nrm = nrm.map(v => -v);
          const facing = nrm[0] * -cen[0] + nrm[1] * (V.eye - cen[1]) + nrm[2] * -cen[2] > 0;
          const slope = [P2(e0), P2(e1), P2(r1), P2(r0)];
          roofPts.push(...slope);
          if (!facing) continue;
          L(closed(slope), { w: lw });
          fills.push({ pts: slope, pig: roofPig, d: 0.85, mottle: 0.5, charge: [['umber', 0.4, 5, 4]], grade: [1.1, 0.8], from: 'top' });
          if (detail > 0.5) {
            // courses of tiles: lines along the eave, a few broken
            const rows = 7;
            for (let k = 1; k < rows; k++) {
              const t = k / rows, a = [lerp(e0[0], r0[0], t), lerp(e0[1], r0[1], t), lerp(e0[2], r0[2], t)], b = [lerp(e1[0], r1[0], t), lerp(e1[1], r1[1], t), lerp(e1[2], r1[2], t)];
              const s0 = random(seed, 70 + k) * 0.3, s1 = 0.6 + random(seed, 80 + k) * 0.4;
              Lf([P2(a.map((v, j) => lerp(v, b[j], s0))), P2(a.map((v, j) => lerp(v, b[j], s1)))], { w: lw * 0.45, over: 0.05 });
            }
          }
        }
        // the gable ends on the faces that show
        for (const f of faces) {
          const isEnd = along ? Math.abs(f.n[0]) > 0.5 : Math.abs(f.n[2]) > 0.5;
          if (!isEnd) continue;
          const a = f.at(-0.3, h), b = f.at(f.len + 0.3, h), mid = f.at(f.len / 2, h + rh);
          const tri = [P2(a), P2(mid), P2(b)];
          roofPts.push(...tri);
          L(tri, { w: lw });
          const lit = f.n[0] * SUN[0] + f.n[2] * SUN[2] > 0.05;
          fills.push({ pts: tri, pig: wall, d: 0.55, mottle: 0.4 });
          if (!lit) fills.push({ pts: tri, pig: SHADE, d: 0.75, mottle: 0.4 });
        }
        L([P2(r0), P2(r1)], { w: lw * 1.1 });
        // chimneys on the ridge
        for (let k = 0; k < chimneys; k++) {
          const t = 0.22 + 0.56 * (chimneys > 1 ? k / (chimneys - 1) : 0.5), c0 = [lerp(r0[0], r1[0], t), h + rh - 0.6, lerp(r0[2], r1[2], t)];
          const cw = 0.7, ch = 1.6;
          const box = [[c0[0] - cw / 2, c0[1], c0[2] - cw / 2], [c0[0] + cw / 2, c0[1], c0[2] - cw / 2], [c0[0] + cw / 2, c0[1] + ch, c0[2] - cw / 2], [c0[0] - cw / 2, c0[1] + ch, c0[2] - cw / 2]].map(P2);
          L(closed(box), { w: lw * 0.8 });
          fills.push({ pts: box, pig: 'sienna', d: 0.9, mottle: 0.4 });
          roofPts.push(...box);
        }
      } else {
        // a flat roof behind a parapet, or a mansard with dormers
        for (const f of faces) {
          const q = (s, y) => P2(f.at(s, y));
          if (roof === 'mansard') {
            const inset = 1.3, m = (s, y) => P2([f.at(s, y)[0] - f.n[0] * inset, y, f.at(s, y)[2] - f.n[2] * inset]);
            const sl = [q(-0.2, h), q(f.len + 0.2, h), m(f.len - inset, h + rh), m(inset, h + rh)];
            roofPts.push(...sl);
            L(closed(sl), { w: lw });
            fills.push({ pts: sl, pig: mix(['ultramarine', 0.5], ['payne', 0.5]), d: 0.7, mottle: 0.5, from: 'top' });
            const dn = Math.max(1, Math.round(f.len / 3.2));
            for (let k = 0; k < dn; k++) {
              const sc = f.len * (k + 0.5) / dn, dw = 0.55;
              const dm = (s, y) => P2([f.at(s, y)[0] - f.n[0] * 0.45, y, f.at(s, y)[2] - f.n[2] * 0.45]);
              const dor = [dm(sc - dw, h + 0.3), dm(sc - dw, h + 1.5), dm(sc, h + 1.95), dm(sc + dw, h + 1.5), dm(sc + dw, h + 0.3)];
              L(dor, { w: lw * 0.8 });
              fills.push({ pts: dor, pig: 'payne', d: 0.8 });
            }
          } else {
            const par = [q(-0.1, h), q(f.len + 0.1, h), q(f.len + 0.1, h + rh), q(-0.1, h + rh)];
            roofPts.push(...par);
            L([par[3], par[2]], { w: lw });
            L([par[0], par[3]], { w: lw }); L([par[1], par[2]], { w: lw });
          }
        }
      }
      const sil = hull([...all, ...roofPts]);
      return { ink, lead, fills, sil, depth: V.depth([(x0 + x1) / 2, h / 2, (z0 + z1) / 2]) };
    },
  };
}

// ---------------------------------------------------------------- ground, sky, far off

/**
 * The street and the square: a warm grey wash over the ground from the foot of the page up to
 * the horizon, the shadows the given buildings throw on it (granulating), kerbs as long lines,
 * a scatter of setts drawn near the front. Call with the same building options as the houses.
 */
export function ground({ casts = [], kerbs = [], setts = true, pig = null, seed = 'ground', d = 0.42 } = {}) {
  return {
    seed, pts: [], knock: false, lift: false,
    make(V, u) {
      const ink = [], fills = [];
      const W = 1e4, hz = V.horizon;
      const page = [[-W, hz + 0.2 * u], [W, hz + 0.2 * u], [W, hz + 1e4], [-W, hz + 1e4]];
      fills.push({ pts: [[-2 * u, hz + 0.3 * u], [V.ox + 2e3 * u, hz + 0.3 * u], [V.ox + 2e3 * u, hz + 120 * u], [-2 * u, hz + 120 * u]].map(([x, y]) => [Math.min(x, 400 * u), y]), pig: pig ?? mix(['ochre', 0.6], ['ultramarine', 0.25], ['sienna', 0.15]), d, mottle: 0.55, grade: [0.35, 1], from: 'bottom', drybrush: 0.12, amp: 0.8 });
      for (const b of casts) {
        // the shadow of a box on the ground, thrown away from the sun
        const { x: [x0, x1], z: [z0, z1], h } = b;
        const q = [];
        for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { q.push([x, 0, z]); q.push([x - SUN[0] / SUN[1] * h, 0, z - SUN[2] / SUN[1] * h]); }
        const sh = hull(q.map(p => V.depth(p) > 0.3 ? p : [p[0], 0, p[2] + (0.3 - V.depth(p)) * 1.5]).map(p => V.p(p)));
        if (sh.length > 2) fills.push({ pts: sh, pig: SHADE, d: 1, mottle: 0.45, drybrush: 0.12, amp: 0.7, grade: [1.15, 0.85] });
      }
      for (const k of kerbs) ink.push([k.map(p => V.p(p)), { w: 0.17 * u, over: 0.4 }]);
      if (setts) {
        // a few joints of the paving near the front, fewer further back (the eye fills in the rest)
        for (let r = 0; r < 7; r++) {
          const z = 3.2 + r * r * 0.7;
          for (let k = 0; k < 6 - r * 0.6; k++) {
            const x = (random(seed, r * 20 + k) - 0.5) * (8 + z * 1.2), len = 0.5 + random(seed, r * 20 + k + 7) * 0.9;
            const a = V.p([x, 0, z]), b = V.p([x + len, 0, z + (random(seed, r * 20 + k + 9) - 0.5) * 0.2]);
            if (a[1] < hz + 3 * u) continue;
            ink.push([[a, b], { w: 0.11 * u, over: 0.1 }]);
          }
        }
      }
      return { ink, fills, depth: 1e6 };
    },
  };
}

/**
 * The sky: a few quick strokes of a broad brush laid across the top of the page, wet into each
 * other, deeper blue dropped in at the top, gaps of paper left between them and a few clouds left
 * as paper. box: [x, y, w, h] of the page it covers.
 */
export function sky(box, { pig = 'cerulean', deep = 'ultramarine', d = 0.7, clouds = 2, strokes = 4, seed = 'sky' } = {}) {
  return {
    seed, pts: [], knock: false, lift: false,
    make(V, u) {
      const [x, y, w, h] = box;
      // one quick wash with a ragged edge: across the top, down the sides, run out above the roofs
      const edge = [];
      const n = 40;
      for (let i = 0; i <= n; i++) { const t = i / n; edge.push([x + w * t, y + h * (0.02 + 0.06 * fbm1(`${seed}t`, t * 6))]); }
      for (let i = 0; i <= n; i++) { const t = 1 - i / n; edge.push([x + w * t, y + h * (0.62 + 0.3 * fbm1(`${seed}b`, t * 4) + 0.18 * Math.sin(t * 3.1 + R(seed, 3) * 6))]); }
      return {
        fills: [{
          pts: edge, pig, d, mottle: 0.6, grade: [1.2, 0.15], from: 'left', drybrush: 0.22, amp: 2.2, rim: 0.9,
          charge: [[deep, 0.8, 7, h / u * 0.14, [0, 0, 1, 0.35]], ['rose', 0.16, 2, h / u * 0.2, [0.3, 0.45, 1, 0.85]]],
          reserve: g => { for (let i = 0; i < clouds; i++) fillPts(g, blot(x + w * R(seed, i + 30, 0.15, 0.85), y + h * R(seed, i + 40, 0.22, 0.45), w * R(seed, i + 50, 0.05, 0.09), h * R(seed, i + 60, 0.07, 0.11), { amp: 0.3, lobes: 3, seed: `${seed}c${i}` })); },
          reserveDry: 0, dry: 1.6,
        }],
        depth: 2e6,
      };
    },
  };
}

/** Far towers and roofs against the sky: a pencil outline, a few pen marks, one pale wash. */
export function skyline({ x: [x0, x1], z, h = 18, seed = 'far', domes = 1, towers = 2 } = {}) {
  return {
    seed, pts: [[x0, 0, z], [x1, h * 1.6, z]],
    make(V, u) {
      const ink = [], lead = [], fills = [], prof = [];
      let xx = x0, i = 0;
      const tw = Array.from({ length: towers }, (_, k) => lerp(x0, x1, 0.15 + 0.7 * random(seed, 50 + k)));
      while (xx < x1) {
        const w = (x1 - x0) * R(seed, i, 0.04, 0.09), y = h * R(seed, i + 100, 0.42, 0.72), kind = random(seed, i + 200);
        if (tw.some(t => t >= xx && t < xx + w)) {
          const th = h * R(seed, i + 300, 1.15, 1.4), tww = w * 0.4;
          prof.push([xx, y], [xx + w * 0.3, y], [xx + w * 0.3, th], [xx + w * 0.3 + tww / 2, th + h * 0.35], [xx + w * 0.3 + tww, th], [xx + w * 0.3 + tww, y]);
        } else if (kind < 0.5) prof.push([xx, y], [xx + w / 2, y + w * 0.45], [xx + w, y]);
        else prof.push([xx, y], [xx + w, y]);
        xx += w; i++;
      }
      const line = prof.map(([x, y]) => V.p([x, y, z]));
      if (domes) {
        const xc = lerp(x0, x1, 0.38 + 0.2 * random(seed, 90)), r = h * 0.34, base = h * 0.8;
        const dm = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; dm.push(V.p([xc - Math.cos(a) * r, base + Math.sin(a) * r * 1.1, z])); }
        ink.push([dm, { w: 0.12 * u, over: 0.1 }]);
        ink.push([[V.p([xc, base + r * 1.1, z]), V.p([xc, base + r * 1.1 + 2.5, z])], { w: 0.1 * u }]);
        fills.push({ pts: [...dm, V.p([xc + r, base - 1, z]), V.p([xc - r, base - 1, z])], pig: mix(['ultramarine', 0.6], ['rose', 0.4]), d: 0.45 });
      }
      lead.push([line, { w: 0.1 * u, over: 0 }]);
      ink.push([line.filter((_, i) => i % 1 === 0), { w: 0.1 * u, over: 0.2, wob: 0.6 }]);
      const base = [V.p([x1, 0, z]), V.p([x0, 0, z])];
      fills.push({ pts: [...line, ...base], pig: mix(['ultramarine', 0.55], ['rose', 0.25], ['ochre', 0.2]), d: 0.38, mottle: 0.5, grade: [1, 0.5], amp: 0.6 });
      return { ink, lead, fills, sil: hull([...line, ...base]), depth: V.depth([(x0 + x1) / 2, 0, z]) };
    },
  };
}

// ---------------------------------------------------------------- street furniture

/** A tree: trunk and limbs in a few lines, the crown a scribble of loops, three greens of wash. */
export function tree({ x, z, h = 7, r = 2.4, seed = `t${x},${z}`, pig = 'sap' } = {}) {
  return {
    seed, pts: [[x - r, 0, z], [x + r, h + r * 0.4, z]],
    make(V, u) {
      const ink = [], fills = [];
      const base = V.p([x, 0, z]), top = V.p([x, h - r * 0.6, z]), cen = V.p([x, h - r * 0.2, z]), s = V.scale([x, h, z]);
      const rx = r * s, ry = r * s * 0.82, tw = Math.max(0.18 * s, 0.25 * u);
      ink.push([[[base[0] - tw, base[1]], [top[0] - tw * 0.6, top[1]]], { w: 0.16 * u }]);
      ink.push([[[base[0] + tw, base[1]], [top[0] + tw * 0.5, top[1] + 0.1 * s]], { w: 0.16 * u }]);
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k - 1) * 0.7 + (random(seed, k) - 0.5) * 0.3;
        ink.push([[[top[0], top[1] + 0.3 * s], [top[0] + Math.cos(a) * rx * 0.55, top[1] + Math.sin(a) * ry * 0.6]], { w: 0.12 * u, over: 0.1 }]);
      }
      ink.push([scribble(cen[0], cen[1], rx, ry, { seed, loops: 30 }), { w: 0.11 * u, over: 0, wob: 0.4 }]);
      const crown = blot(cen[0], cen[1], rx * 1.02, ry * 1.02, { amp: 0.2, lobes: 5, seed: `${seed}cr` });
      fills.push({ pts: crown, pig, d: 1.05, mottle: 0.6, charge: [['gamboge', 0.7, 5, rx / u * 0.35, [0, 0, 0.6, 0.5]], ['olive', 1.1, 7, rx / u * 0.3, [0.3, 0.4, 1, 1]], ['indigo', 0.9, 4, rx / u * 0.2, [0.45, 0.6, 1, 1]]], drybrush: 0.22, amp: 0.4 });
      fills.push({ pts: [[base[0] - tw, base[1]], [base[0] + tw, base[1]], [top[0] + tw * 0.5, top[1]], [top[0] - tw * 0.6, top[1]]], pig: 'umber', d: 1, mottle: 0.3 });
      // its shadow on the ground
      const sh = blot(base[0] - 1.2 * s, base[1] + 0.12 * s, r * s * 0.9, r * s * 0.16, { amp: 0.25, seed: `${seed}sh` });
      fills.push({ pts: sh, pig: SHADE, d: 0.85, mottle: 0.4 });
      return { ink, fills, sil: [...crown.filter((_, i) => i % 2 === 0), [base[0] + tw, base[1]], [base[0] - tw, base[1]]], depth: V.depth([x, 0, z]) };
    },
  };
}

/** A street lamp: a post, a bracket, a lantern; the glass left as paper. */
export function lamp({ x, z, h = 4.2, seed = `l${x},${z}` } = {}) {
  return {
    seed, pts: [[x, 0, z], [x, h + 0.6, z]],
    make(V, u) {
      const s = V.scale([x, h, z]), b = V.p([x, 0, z]), t = V.p([x, h, z]);
      const lw = 0.07 * s, w = Math.max(0.12 * u, lw);
      const ink = [[[b, t], { w: w * 1.2, over: 0.1 }], [[[b[0] - 0.12 * s, b[1]], [b[0] + 0.12 * s, b[1]]], { w }]];
      const lx = t[0], ly = t[1];
      const lantern = [[lx - 0.22 * s, ly], [lx + 0.22 * s, ly], [lx + 0.3 * s, ly - 0.55 * s], [lx - 0.3 * s, ly - 0.55 * s]];
      ink.push([closed(lantern), { w: w * 0.8 }]);
      ink.push([[[lx - 0.38 * s, ly - 0.55 * s], [lx, ly - 0.8 * s], [lx + 0.38 * s, ly - 0.55 * s]], { w: w * 0.8 }]);
      return { ink, fills: [{ pts: [[b[0] - w, b[1]], [b[0] + w, b[1]], [t[0] + w, t[1]], [t[0] - w, t[1]]], pig: 'indigo', d: 1.2 }], sil: hull([[b[0] - w, b[1]], [b[0] + w, b[1]], ...lantern, [lx, ly - 0.8 * s]]), depth: V.depth([x, 0, z]) };
    },
  };
}

/** Overhead wires: a few long sagging lines between two points (tram or telephone). */
export function wires(a, b, { n = 2, sag = 0.6, gap = 0.4, seed = 'wire' } = {}) {
  return {
    seed, pts: [a, b], knock: false, lift: false,
    make(V, u) {
      const ink = [];
      for (let k = 0; k < n; k++) {
        const q = [];
        for (let i = 0; i <= 24; i++) { const t = i / 24; q.push(V.p([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - k * gap - Math.sin(Math.PI * t) * sag, lerp(a[2], b[2], t)])); }
        ink.push([q, { w: 0.08 * u, over: 0.3, wob: 0.4 }]);
      }
      return { ink, depth: -1 };
    },
  };
}

// ---------------------------------------------------------------- people

/**
 * A person as a sketcher catches them: a head, a body that narrows to the feet, legs as single
 * lines, a dab of colour for the coat. pose 'walk' (phase in steps; dir +1 to the right of the
 * page, -1 to the left), 'stand', 'sit'. coat: pigment; bag, umbrella: what they carry. Build it
 * again every frame to make it walk (the line redraws, as hand animation does).
 */
export function person({ x, z, h = 1.72, pose = 'walk', phase = 0, dir = 1, coat = 'ultramarine', legs = 'indigo', bag = false, umbrella = false, long = false, seed = `p${x},${z}`, dabs = false } = {}) {
  return {
    seed, pts: [[x, 0, z], [x, h, z]],
    make(V, u) {
      const foot = V.p([x, 0, z]), headTop = V.p([x, h, z]), H = foot[1] - headTop[1], cx = foot[0];
      const lw = clamp(H * 0.017, 0.08 * u, 0.18 * u);
      const ph = phase * Math.PI, sw = pose === 'walk' ? Math.abs(Math.sin(ph)) : 0, sit = pose === 'sit';
      const lean = pose === 'walk' ? dir * 0.04 * H : 0;
      const yA = y => foot[1] - y * H;
      const bobY = pose === 'walk' ? (1 - sw) * 0.012 * H : 0;
      const head = [cx + lean * 1.25, yA(0.925) - bobY];
      const sh = [cx + lean, yA(sit ? 0.75 : 0.82) - bobY], hip = [cx + lean * 0.35, yA(sit ? 0.44 : 0.5) - bobY];
      const sW = 0.1 * H, hW = 0.07 * H, hemY = sit ? 0.4 : long ? 0.3 : 0.45;
      // the body narrows from the shoulders to the hem, rounded over the shoulders
      const body = [[sh[0] - sW, sh[1] + 0.035 * H], [sh[0] - sW * 0.55, sh[1]], [sh[0] + sW * 0.55, sh[1]], [sh[0] + sW, sh[1] + 0.035 * H], [hip[0] + hW * 1.05, yA(hemY) - bobY], [hip[0] - hW * 1.05, yA(hemY) - bobY]];
      const ink = [], fills = [];
      const dab = (pts, pig, d) => fills.push({ pts, pig, d, amp: 0.045, dab: dabs });
      ink.push([ellipse(head[0], head[1], 0.05 * H, 0.062 * H, { a0: -2, laps: 1.04, n: 14 }), { w: lw, over: 0 }]);
      ink.push([[body[1], body[0], body[5]], { w: lw, over: 0.05 }], [[body[2], body[3], body[4]], { w: lw, over: 0.05 }], [[body[1], body[2]], { w: lw * 0.7, over: 0 }]);
      // legs: a V that opens and closes with the step, never crossing; the trailing knee bends
      let feet;
      if (sit) {
        const knee = [hip[0] + dir * 0.18 * H, yA(0.46)];
        feet = [[knee[0] + dir * 0.01 * H, foot[1]], [knee[0] + dir * 0.06 * H, foot[1]]];
        ink.push([[[hip[0] - 0.03 * H, yA(0.42)], knee, feet[0]], { w: lw, over: 0 }], [[[hip[0] + 0.03 * H, yA(0.42)], [knee[0] + 0.04 * H, knee[1] + 0.01 * H], feet[1]], { w: lw, over: 0 }]);
      } else {
        const st = H * (0.018 + 0.115 * sw);
        feet = [[cx + lean * 0.3 + dir * st, foot[1]], [cx + lean * 0.3 - dir * st * 0.8, foot[1]]];
        const tops = [[hip[0] + dir * 0.025 * H, yA(hemY) - bobY], [hip[0] - dir * 0.025 * H, yA(hemY) - bobY]];
        // The back heel lifts on the passing step. Give each leg its own
        // narrow wash, leaving paper between the two silhouettes.
        feet[1][1] -= 0.049 * H * (1 - sw) * (pose === 'walk' ? 1 : 0);
        const knee = [lerp(tops[1][0], feet[1][0], 0.5) + dir * 0.046 * H * (1 - sw), lerp(tops[1][1], feet[1][1], 0.5)];
        for (let i = 0; i < 2; i++) {
          const [tx, ty] = tops[i], [fx, fy] = feet[i];
          const [kx, ky] = i ? knee : [lerp(tx, fx, 0.52), lerp(ty, fy, 0.52)];
          dab([[tx - 0.04 * H, ty], [tx + 0.04 * H, ty], [kx + 0.028 * H, ky], [fx + 0.018 * H, fy],
            [fx - 0.018 * H, fy], [kx - 0.028 * H, ky]], legs, i ? 1.45 : 1);
          ink.push([[tops[i], [kx, ky], [fx, fy], [fx + dir * 0.049 * H, fy]], { w: lw * 1.1, over: 0 }]);
        }
      }
      // arms hang and swing against the step
      for (const side of [-1, 1]) {
        const s0 = [sh[0] + side * sW * 0.85, sh[1] + 0.04 * H], a = side * dir * 0.3 * (pose === 'walk' ? Math.sin(ph) : 0);
        const elbow = [s0[0] + side * 0.015 * H + Math.sin(a) * 0.14 * H, s0[1] + Math.cos(a) * 0.15 * H];
        const hand = [elbow[0] + Math.sin(a * 1.3) * 0.13 * H, elbow[1] + Math.cos(a * 1.3) * 0.13 * H];
        if (coat) dab([s0, [s0[0] + side * 0.042 * H, s0[1] + H * 0.035], elbow,
          [hand[0], hand[1] - H * 0.018], [hand[0] - side * H * 0.036, hand[1] - H * 0.018],
          [elbow[0] - side * H * 0.041, elbow[1]]], coat, 0.94);
        if (umbrella && side === 1) {
          const top = [cx + 0.02 * H, yA(1.16)];
          ink.push([[s0, [cx + 0.07 * H, yA(0.68)], top], { w: lw, over: 0 }]);
          const ub = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a2 = Math.PI * (1 - t); ub.push([top[0] + Math.cos(a2) * 0.32 * H, top[1] - Math.sin(a2) * 0.12 * H + 0.06 * H]); }
          ink.push([ub, { w: lw, over: 0 }]);
        } else ink.push([[s0, elbow, hand], { w: lw * 0.9, over: 0 }]);
        if (bag && side === -1) ink.push([closed([[hand[0] - 0.05 * H, hand[1]], [hand[0] + 0.05 * H, hand[1]], [hand[0] + 0.06 * H, hand[1] + 0.11 * H], [hand[0] - 0.06 * H, hand[1] + 0.11 * H]]), { w: lw * 0.8, over: 0 }]);
      }
      const hair = ellipse(head[0] - dir * 0.012 * H, head[1] - 0.022 * H, 0.052 * H, 0.042 * H, { a0: 0, laps: 1, n: 12 });
      if (coat) fills.push({ pts: body, pig: coat, d: 1.05, mottle: 0.35, rim: 0.8, amp: 0.08, dab: dabs });
      fills.push({ pts: hair, pig: random(seed, 5) < 0.5 ? 'umber' : 'sepia', d: 1.2, amp: 0.04, dab: dabs });
      if (!sit) dab(ellipse(cx - H * 0.09, foot[1], H * 0.265, H * 0.028, { n: 14 }), 'indigo', 0.28);
      const sil = hull([...body, [head[0] - 0.055 * H, head[1] - 0.06 * H], [head[0] + 0.055 * H, head[1] - 0.06 * H], [head[0], head[1] + 0.07 * H], ...feet]);
      return { ink, fills, sil, depth: V.depth([x, 0, z]) };
    },
  };
}

/**
 * A walker: a person who goes from [x0, z0] to [x1, z1] over the given seconds and starts again,
 * stepping 1.8 times a second, redrawn on twelfths of a second.
 */
export function walker(time, { from, to, seconds = 12, offset = 0, ...o }) {
  const t = Math.floor(time * 12 + 1e-6) / 12, k = (((t + offset) / seconds) % 1 + 1) % 1;
  const x = lerp(from[0], to[0], k), z = lerp(from[1], to[1], k);
  const dist = Math.hypot(to[0] - from[0], to[1] - from[1]) * k;
  return person({ ...o, x, z, pose: 'walk', phase: dist / 0.75, dir: Math.sign(to[0] - from[0]) || 1, dabs: true, seed: o.seed ?? 'walker' });
}

// ---------------------------------------------------------------- things in the street

/** A café table with two chairs and a parasol, someone at it if `sitter` is a coat pigment. */
export function cafe({ x, z, parasol = 'cream', sitter = null, seed = `c${x},${z}` } = {}) {
  return {
    seed, pts: [[x - 1, 0, z - 1], [x + 1, 2.6, z + 1]],
    make(V, u) {
      const ink = [], fills = [], s = V.scale([x, 0.75, z]), lw = clamp(0.035 * s, 0.09 * u, 0.18 * u);
      const top = V.p([x, 0.75, z]), base = V.p([x, 0, z]);
      ink.push([ellipse(top[0], top[1], 0.38 * s, 0.1 * s, { laps: 1.05, n: 20 }), { w: lw, over: 0 }]);
      ink.push([[top, base], { w: lw }]);
      for (const side of [-1, 1]) {
        const cx = top[0] + side * 0.62 * s, sy = V.p([x, 0.45, z])[1];
        ink.push([[[cx - 0.18 * s, sy], [cx + 0.18 * s, sy]], { w: lw }]);
        ink.push([[[cx + side * 0.17 * s, sy], [cx + side * 0.2 * s, sy - 0.48 * s]], { w: lw }]);
        ink.push([[[cx - 0.16 * s, sy], [cx - 0.18 * s, base[1]]], { w: lw * 0.8 }], [[[cx + 0.16 * s, sy], [cx + 0.18 * s, base[1]]], { w: lw * 0.8 }]);
      }
      if (parasol) {
        const pt = V.p([x, 2.5, z]), pole = [top, pt];
        ink.push([pole, { w: lw * 0.8 }]);
        const can = [[pt[0] - 1.2 * s, pt[1] + 0.45 * s], [pt[0], pt[1] - 0.08 * s], [pt[0] + 1.2 * s, pt[1] + 0.45 * s]];
        const rim = []; for (let i = 0; i <= 8; i++) rim.push([lerp(can[0][0], can[2][0], i / 8), can[0][1] + (i % 2 ? 0.08 * s : 0)]);
        ink.push([[...can], { w: lw }], [rim, { w: lw * 0.8, over: 0 }]);
        fills.push({ pts: [...can, ...rim.slice().reverse()], pig: parasol === 'cream' ? 'ochre' : parasol, d: parasol === 'cream' ? 0.35 : 0.9, mottle: 0.4 });
      }
      fills.push({ pts: blot(base[0] - 0.3 * s, base[1] + 0.04 * s, 0.9 * s, 0.14 * s, { seed: `${seed}sh` }), pig: SHADE, d: 0.8 });
      return { ink, fills, sil: hull([[top[0] - 0.8 * s, base[1]], [top[0] + 0.8 * s, base[1]], [top[0] - 0.8 * s, top[1] - 0.5 * s], [top[0] + 0.8 * s, top[1] - 0.5 * s]]), depth: V.depth([x, 0, z]) };
    },
  };
}

/** A car: a body and a cabin as boxes rounded by the hand, wheels as quick ellipses. dir: 'x' or 'z' (which way it points). */
export function car({ x, z, dir = 'x', pig = 'crimson', seed = `car${x},${z}`, len = 4.2 } = {}) {
  const lx = dir === 'x' ? len / 2 : 0.9, lz = dir === 'x' ? 0.9 : len / 2;
  return {
    seed, pts: [[x - lx, 0, z - lz], [x + lx, 1.5, z + lz]],
    make(V, u) {
      const ink = [], fills = [];
      const s = V.scale([x, 0.7, z]), lw = clamp(0.03 * s, 0.09 * u, 0.2 * u);
      const box = (cx, cz, hx, hz, y0, y1, inset = 0) => [[cx - hx + inset, y0, cz - hz], [cx + hx - inset, y0, cz - hz], [cx + hx - inset, y1, cz - hz], [cx - hx + inset, y1, cz - hz], [cx - hx, y0, cz + hz], [cx + hx, y0, cz + hz], [cx + hx, y1, cz + hz], [cx - hx, y1, cz + hz]].map(q => V.p(q));
      const body = box(x, z, lx, lz, 0.32, 0.95), cab = dir === 'x' ? box(x - 0.2, z, lx * 0.5, lz * 0.92, 0.95, 1.45) : box(x, z - 0.2, lx * 0.92, lz * 0.5, 0.95, 1.45);
      const bh = hull(body), ch = hull(cab);
      ink.push([closed(bh), { w: lw, over: 0.15 }], [closed(ch), { w: lw * 0.9, over: 0.1 }]);
      fills.push({ pts: bh, pig, d: 1, mottle: 0.4, rim: 0.8 }, { pts: ch, pig: 'payne', d: 0.8, mottle: 0.3, grade: [1.1, 0.6] });
      // wheels on the side that shows
      const side = dir === 'x' ? (z > 0 ? -lz : lz) : (x > 0 ? -lx : lx);
      for (const t of [-0.62, 0.62]) {
        const w = dir === 'x' ? V.p([x + t * lx, 0.32, z + side]) : V.p([x + side, 0.32, z + t * lz]);
        const r = 0.34 * V.scale(dir === 'x' ? [x + t * lx, 0.32, z + side] : [x + side, 0.32, z + t * lz]);
        const e = ellipse(w[0], w[1], r * (dir === 'x' ? 1 : 0.55), r, { laps: 1.1, n: 18 });
        ink.push([e, { w: lw, over: 0 }]);
        fills.push({ pts: e, pig: 'indigo', d: 1.4 });
      }
      fills.push({ pts: blot(V.p([x, 0, z])[0] - 0.4 * s, V.p([x, 0, z])[1] + 0.1 * s, (len * 0.55) * s, 0.25 * s, { seed: `${seed}sh` }), pig: SHADE, d: 1 });
      return { ink, fills, sil: hull([...body, ...cab]), depth: V.depth([x, 0, z]) };
    },
  };
}

/**
 * A tram along x from x (its middle) at z: a long box with a band of windows, a pantograph to
 * the wire, a stripe of colour. Move it by building it every frame with another x.
 */
export function tram({ x, z, len = 15, pig = 'gamboge', band = 'crimson', seed = 'tram', dabs = false } = {}) {
  return {
    seed, pts: [[x - len / 2, 0, z - 1.2], [x + len / 2, 3.8, z + 1.2]],
    make(V, u) {
      const ink = [], fills = [];
      const f = z > 0 ? wallOf([x - len / 2, z - 1.2], [x + len / 2, z - 1.2]) : wallOf([x + len / 2, z + 1.2], [x - len / 2, z + 1.2]);
      const q = (s, y) => V.p(f.at(s, y)), lw = clamp(0.05 * V.scale([x, 2, z]), 0.1 * u, 0.2 * u);
      const side = [q(0, 0.35), q(len, 0.35), q(len, 3.2), q(0, 3.2)];
      const front = [q(len, 0.35), V.p([x + len / 2, 0.35, z + 1.2]), V.p([x + len / 2, 3.2, z + 1.2]), q(len, 3.2)];
      ink.push([closed(side), { w: lw }], [closed(front), { w: lw * 0.9 }]);
      ink.push([[q(0.2, 3.45), q(len - 0.2, 3.45)], { w: lw }]);
      const n = Math.round(len / 1.6);
      for (let k = 0; k < n; k++) {
        const s0 = 0.5 + k * (len - 1) / n, s1 = s0 + (len - 1) / n - 0.3, win = [q(s0, 1.6), q(s1, 1.6), q(s1, 2.8), q(s0, 2.8)];
        ink.push([closed(win), { w: lw * 0.7, over: 0.05 }]);
        fills.push({ pts: win, pig: 'payne', d: 0.85, grade: [1.1, 0.6], dab: dabs });
      }
      fills.push({ pts: side, pig, d: 0.85, mottle: 0.35, dab: dabs }, { pts: [q(0, 0.6), q(len, 0.6), q(len, 1.25), q(0, 1.25)], pig: band, d: 1, dab: dabs }, { pts: front, pig, d: 1.05, dab: dabs });
      const pm = V.p(f.at(len * 0.5, 3.45)), pt = V.p(f.at(len * 0.5 + 0.8, 5.3));
      ink.push([[pm, [(pm[0] + pt[0]) / 2 - 0.4 * u, (pm[1] + pt[1]) / 2], pt], { w: lw * 0.8, over: 0 }]);
      return { ink, fills, sil: hull([...side, ...front]), depth: V.depth([x, 0, z]) };
    },
  };
}

/** A bicycle leaning or parked: two wheels and the frame, in the plane along x or z. */
export function bike({ x, z, dir = 'x', seed = `bk${x},${z}`, pig = 'viridian' } = {}) {
  return {
    seed, pts: [[x - 0.9, 0, z], [x + 0.9, 1.1, z]],
    make(V, u) {
      const ink = [], d = dir === 'x' ? [1, 0] : [0, 1];
      const at = (s, y) => V.p([x + d[0] * s, y, z + d[1] * s]);
      const lw = clamp(0.025 * V.scale([x, 0.5, z]), 0.08 * u, 0.16 * u);
      for (const s of [-0.55, 0.55]) {
        const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU * 1.04; pts.push(at(s + Math.cos(a) * 0.34, 0.34 + Math.sin(a) * 0.34)); }
        ink.push([pts, { w: lw, over: 0 }]);
      }
      const B = at(0, 0.34), S = at(-0.12, 0.92), Hd = at(0.42, 0.98), Rw = at(-0.55, 0.34), Fw = at(0.55, 0.34);
      ink.push([[Rw, B, S, Rw], { w: lw, over: 0 }], [[B, Hd, Fw], { w: lw, over: 0 }], [[S, at(0.36, 0.86)], { w: lw, over: 0 }]);
      ink.push([[at(-0.25, 0.95), at(0.02, 0.97)], { w: lw * 1.5, over: 0 }], [[at(0.3, 1.04), at(0.55, 1.0)], { w: lw * 1.2, over: 0 }]);
      return { ink, fills: [{ pts: [B, S, Hd], pig: pig === 'teal' ? mix(['cerulean', 0.6], ['viridian', 0.4]) : pig, d: 0.9, amp: 0.05 }], sil: null, depth: V.depth([x, 0, z]) };
    },
  };
}

/** Birds on the wing as two flicks of the pen, page coordinates; they flap on twelfths. */
export function birds(cx, cy, { n = 5, spread = 60, size = 8, time = 0, drift = 0, seed = 'birds' } = {}) {
  return {
    seed, pts: [], knock: false, lift: false,
    make(V, u) {
      const ink = [], step = Math.floor(time * 12 + 1e-6);
      for (let i = 0; i < n; i++) {
        const x = cx + (random(seed, i) - 0.5) * spread * 2 + time * drift * (0.8 + 0.4 * random(seed, i + 9)), y = cy + (random(seed, i + 20) - 0.5) * spread * 0.6;
        const s = size * (0.6 + 0.6 * random(seed, i + 40)), f = Math.sin((step + i * 3) * 1.3) * 0.5;
        ink.push([[[x - s, y - s * (0.25 + f)], [x - s * 0.35, y - s * 0.05], [x, y + s * 0.12], [x + s * 0.35, y - s * 0.05], [x + s, y - s * (0.3 + f)]], { w: 0.1 * u, over: 0, wob: 0.2 }]);
      }
      return { ink, depth: -2 };
    },
  };
}

// ---------------------------------------------------------------- on the page

/**
 * The colours tried out on the edge of the page: a row of small dabs, one per pigment, laid one
 * after another from `at` (page coordinates, size in px).
 */
export function swatches(P, time, x, y, { size = 26, pigs = ['ultramarine', 'sienna', 'ochre', 'sap', 'vermilion', SHADE], at = 0 } = {}) {
  pigs.forEach((pig, i) => {
    const cx = x + i * size * 1.45, sk = `sw${i}`;
    const pts = rough([[cx, y], [cx + size, y - size * 0.06], [cx + size * 1.04, y + size * 0.88], [cx + size * 0.03, y + size]], { amp: size * 0.07, step: size * 0.2, seed: sk });
    const S = wash(P, `sw|${i}|${Math.round(x)}|${Math.round(y)}|${Math.round(size)}`, [cx - size * 0.3, y - size * 0.3, size * 1.7, size * 1.6], g => fillPts(g, pts), { pig, d: 1.15, mottle: 0.4, grade: [1.25, 0.45], rim: 1, seed: sk });
    lay(P, S, time, { at: at + i * 0.12, dur: 0.25, from: 'top', dry: 1 });
  });
}
