/**
 * transit-map network: lines drawn the way a schematic map draws them.
 *
 * World units are grid steps. A route runs through grid points in straight segments of 0°, 45°
 * and 90° only (anything else is an error); every corner is rounded with one radius, so a line
 * keeps the same curve wherever it turns. Stations sit on the straight parts: a tick on one side
 * for a stop, a white ring for an interchange (a station of more than one line), a bar across
 * the end for a terminus. Names are set horizontally beside their station, on the first side
 * where they touch no line, no station, no other name and nothing in `avoid` (`labels()`), the
 * way a map's designer moves every name clear of the lines.
 *
 * Drawing happens in world units under a camera (`cam()`); words are set in screen pixels so
 * they stay crisp at any zoom.
 */
import { measure, letter, METRIC } from './type.js';
import { clamp, TAU } from './kit.js';

/** How a line is drawn, in grid units (the map's house rules). */
export const RULE = { lw: 0.44, gap: 0.13, tick: 0.3, tickW: 0.3, ring: 0.5, ringW: 0.16, bar: 0.62, barW: 0.26, radius: 1.15, label: 0.62, pad: 0.26 };

/** Colours of the paper and the map's furniture. */
export const PAPER = '#f3f1ea', INK = '#1c1c1a', MUTE = '#6f6c66', RAIL = '#c4c0b6', WATER = '#c9dfe8', WATER_EDGE = '#b3d1de', PARK = '#d9e6cc';

const key = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;

/**
 * A route through grid points (`pts`), corners rounded with radius `r` (or `r(turn)`, turn +1 to
 * the right and -1 to the left, for lines that run side by side). A route whose first
 * and last points are the same is a loop. Returns { prims, len, closed, pts }: straight pieces
 * ('L', a → b) and arcs ('A', centre c, radius r, start angle a0, sweep sw), each with its start
 * s0 along the route and its length.
 */
export function route(points, r = RULE.radius) {
  let P = points.map(p => [p[0], p[1]]);
  for (let i = 1; i < P.length; i++) {
    const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1];
    if (!(Math.abs(dx) < 1e-9 || Math.abs(dy) < 1e-9 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 1e-9)) {
      throw new Error(`transit-map: the segment ${P[i - 1]} → ${P[i]} is not at 0°, 45° or 90°`);
    }
  }
  const closed = P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1];
  // a loop starts in the middle of its first segment, so every one of its corners is rounded
  if (closed) { const m = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2]; P = [m, ...P.slice(1, -1), P[0], m]; }
  const prims = [];
  let s = 0, cur = P[0];
  const pushL = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len > 1e-9) { prims.push({ k: 'L', a, b, s0: s, len }); s += len; } };
  const n = P.length;
  for (let i = 1; i < n - 1; i++) {
    const V = P[i], A0 = P[i - 1], B0 = P[i + 1];
    const l1 = Math.hypot(V[0] - A0[0], V[1] - A0[1]), l2 = Math.hypot(B0[0] - V[0], B0[1] - V[1]);
    if (l1 < 1e-9 || l2 < 1e-9) continue;
    const d1 = [(V[0] - A0[0]) / l1, (V[1] - A0[1]) / l1], d2 = [(B0[0] - V[0]) / l2, (B0[1] - V[1]) / l2];
    const cr = d1[0] * d2[1] - d1[1] * d2[0], dt = d1[0] * d2[0] + d1[1] * d2[1];
    if (Math.abs(cr) < 1e-9 && dt > 0) continue;
    const th = Math.acos(clamp(dt, -1, 1)), tn = Math.tan(th / 2);
    const rad = typeof r === 'function' ? r(cr > 0 ? 1 : -1) : r;
    const t = Math.min(rad * tn, i - 1 === 0 ? l1 : l1 / 2, i + 1 === n - 1 ? l2 : l2 / 2), rr = t / tn;
    const A = [V[0] - d1[0] * t, V[1] - d1[1] * t];
    pushL(cur, A);
    const nn = cr > 0 ? [-d1[1], d1[0]] : [d1[1], -d1[0]];
    const C = [A[0] + nn[0] * rr, A[1] + nn[1] * rr];
    prims.push({ k: 'A', c: C, r: rr, a0: Math.atan2(A[1] - C[1], A[0] - C[0]), sw: cr > 0 ? th : -th, s0: s, len: rr * th });
    s += rr * th;
    cur = [V[0] + d2[0] * t, V[1] + d2[1] * t];
  }
  pushL(cur, P[n - 1]);
  return { prims, len: s, closed, pts: P };
}

/** The point at distance s along a route and the direction it runs there (radians). */
export function pointAt(R, s) {
  s = R.closed ? ((s % R.len) + R.len) % R.len : clamp(s, 0, R.len);
  let p = R.prims[R.prims.length - 1];
  for (const q of R.prims) if (s <= q.s0 + q.len) { p = q; break; }
  const f = p.len > 0 ? clamp((s - p.s0) / p.len) : 0;
  if (p.k === 'L') return { x: p.a[0] + (p.b[0] - p.a[0]) * f, y: p.a[1] + (p.b[1] - p.a[1]) * f, a: Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]) };
  const an = p.a0 + p.sw * f;
  return { x: p.c[0] + p.r * Math.cos(an), y: p.c[1] + p.r * Math.sin(an), a: an + (p.sw > 0 ? Math.PI / 2 : -Math.PI / 2) };
}

/** Adds the part of a route from s0 to s1 to the current path. */
export function trace(g, R, s0 = 0, s1 = R.len) {
  if (s1 <= s0) return;
  let started = false;
  for (const p of R.prims) {
    const e0 = p.s0, e1 = p.s0 + p.len;
    if (e1 < s0 || e0 > s1) continue;
    const f0 = clamp((s0 - e0) / p.len), f1 = clamp((s1 - e0) / p.len);
    if (p.k === 'L') {
      const x0 = p.a[0] + (p.b[0] - p.a[0]) * f0, y0 = p.a[1] + (p.b[1] - p.a[1]) * f0;
      if (!started) { g.moveTo(x0, y0); started = true; }
      g.lineTo(p.a[0] + (p.b[0] - p.a[0]) * f1, p.a[1] + (p.b[1] - p.a[1]) * f1);
    } else {
      const a0 = p.a0 + p.sw * f0, a1 = p.a0 + p.sw * f1;
      if (!started) { g.moveTo(p.c[0] + p.r * Math.cos(a0), p.c[1] + p.r * Math.sin(a0)); started = true; }
      g.arc(p.c[0], p.c[1], p.r, a0, a1, p.sw < 0);
    }
  }
}

/** Where a point lies along a route: its distance s, the direction there, how far off it is. */
export function project(R, q) {
  let best = { s: 0, a: 0, d: Infinity };
  for (const p of R.prims) {
    if (p.k !== 'L') continue;
    const vx = p.b[0] - p.a[0], vy = p.b[1] - p.a[1];
    const f = clamp(((q[0] - p.a[0]) * vx + (q[1] - p.a[1]) * vy) / (p.len * p.len));
    const x = p.a[0] + vx * f, y = p.a[1] + vy * f, d = Math.hypot(q[0] - x, q[1] - y);
    if (d < best.d - 1e-9) best = { s: p.s0 + f * p.len, a: Math.atan2(vy, vx), d };
  }
  return best;
}

/**
 * The network from a definition: { lines: [{ id, name, colour, pts, stops: [{ name, at, side? }] }],
 * rivers, lakes, parks }. Stations are merged by position; a station of several lines is an
 * interchange, the first or last stop of an open line a terminus.
 */
export function network(def) {
  const lines = def.lines.map(L => {
    const R = route(L.pts, L.radius ?? RULE.radius);
    const stops = (L.stops || []).map(st => { const p = project(R, st.at); return { ...st, s: p.s, a: p.a }; }).sort((a, b) => a.s - b.s);
    return { ...L, R, stops };
  });
  const map = new Map();
  for (const L of lines) {
    for (const sp of L.stops) {
      const k = key(sp.at);
      let S = map.get(k);
      if (!S) { S = { name: sp.name, at: sp.at, lines: [], dirs: [], side: null, ends: 0 }; map.set(k, S); }
      S.lines.push(L.id); S.dirs.push(sp.a);
      if (sp.side) S.side = sp.side;
      if (!L.R.closed && (sp.s < 0.05 || sp.s > L.R.len - 0.05)) S.ends++;
    }
  }
  const stations = [...map.values()].map(S => ({ ...S, kind: S.lines.length > 1 ? 'interchange' : S.ends ? 'terminus' : 'stop' }));
  return { lines, stations, byId: new Map(lines.map(L => [String(L.id), L])), byName: new Map(stations.map(s => [s.name, s])), def };
}

/** A station's marker reach (how far from its centre the name must start), in grid units. */
export const reachOf = st => (st.kind === 'interchange' ? RULE.ring + RULE.ringW / 2 : st.kind === 'terminus' ? RULE.bar : RULE.lw / 2 + RULE.tick);

// ------------------------------------------------------------------ names

const hitRect = (b, r) => b[0] < r[0] + r[2] && b[0] + b[2] > r[0] && b[1] < r[1] + r[3] && b[1] + b[3] > r[1];
/** Does the segment a→b cross the box [x, y, w, h]? (Liang–Barsky.) */
function segHit(a, b, r) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const P = [-dx, dx, -dy, dy], Q = [a[0] - r[0], r[0] + r[2] - a[0], a[1] - r[1], r[1] + r[3] - a[1]];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(P[i]) < 1e-12) { if (Q[i] < 0) return false; continue; }
    const t = Q[i] / P[i];
    if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
/** The network's lines as short straight pieces (arcs in four), for collision tests. */
export function pieces(net, { only = null } = {}) {
  const out = [];
  for (const L of net.lines) {
    if (only && !only.has(String(L.id))) continue;
    for (const p of L.R.prims) {
      if (p.k === 'L') out.push([p.a, p.b]);
      else for (let i = 0; i < 4; i++) {
        const a0 = p.a0 + (p.sw * i) / 4, a1 = p.a0 + (p.sw * (i + 1)) / 4;
        out.push([[p.c[0] + p.r * Math.cos(a0), p.c[1] + p.r * Math.sin(a0)], [p.c[0] + p.r * Math.cos(a1), p.c[1] + p.r * Math.sin(a1)]]);
      }
    }
  }
  return out;
}

const ORDER = {
  v: ['E', 'W', 'NE', 'NW', 'SE', 'SW', 'N', 'S'],
  h: ['N', 'S', 'NE', 'SE', 'NW', 'SW', 'E', 'W'],
  d: ['NE', 'SW', 'E', 'W', 'N', 'S', 'SE', 'NW'], // a "\" line (down to the right)
  e: ['NW', 'SE', 'W', 'E', 'N', 'S', 'NE', 'SW'], // a "/" line
  x: ['NE', 'SE', 'NW', 'SW', 'E', 'W', 'N', 'S'],
};
function orderOf(st) {
  const cls = new Set(st.dirs.map(a => {
    const c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(s) < 0.2) return 'h';
    if (Math.abs(c) < 0.2) return 'v';
    return c * s > 0 ? 'd' : 'e';
  }));
  const base = cls.size === 1 ? ORDER[[...cls][0]] : ORDER.x;
  return st.side ? [st.side, ...base.filter(d => d !== st.side)] : base;
}
/** Splits a long name in two at the space nearest its middle (or returns it whole). */
function twoLines(name) {
  const i = [...name.matchAll(/[ -]/g)].map(m => m.index).sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
  if (i === undefined) return null;
  return name[i] === '-' ? [name.slice(0, i + 1), name.slice(i + 1)] : [name.slice(0, i), name.slice(i + 1)];
}

/**
 * Places every station's name: horizontally, beside the station, on the first side (in an order
 * that suits the lines through it, or the station's own `side`) where the name's box touches no
 * line, no station marker, no name placed before and no box in `avoid`, and stays in `bounds`;
 * a long name may break into two lines. Interchanges and termini are placed first and set bold.
 * `names` maps a station to the name shown (default its own). Returns a Map station → label
 * { lines, x, y, w, h, align, size, weight, dir } in grid units (x, y the box's top left).
 */
export function labels(net, { size = RULE.label, avoid = [], bounds = null, names = null, skip = null } = {}) {
  const segs = pieces(net), hw = RULE.lw / 2 + 0.12;
  const placed = [], out = new Map();
  const rank = { interchange: 0, terminus: 1, stop: 2 };
  const order = [...net.stations].sort((a, b) => rank[a.kind] - rank[b.kind] || a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  const K = 100, pitch = size * 1.08, cap = size * METRIC.cap, desc = size * 0.26;
  for (const st of order) {
    if (skip && skip(st)) continue;
    const name = names ? names(st) : st.name;
    if (!name) continue;
    const weight = st.kind === 'stop' ? 500 : 700;
    const m = reachOf(st) + RULE.pad;
    const variants = [[name]];
    const two = name.length > 9 ? twoLines(name) : null;
    if (two) variants.push(two);
    let found = null;
    // nearest first; a name that fits nowhere beside its station may stand a little further off
    for (const far of [0, 0.45, 0.9]) for (const lines of far ? variants.slice(0, 1) : variants) {
      if (found) break;
      const w = Math.max(...lines.map(l => measure(l, size * K, { weight }) / K));
      const capBlock = cap + (lines.length - 1) * pitch, h = capBlock + desc;
      for (const dir of orderOf(st)) {
        const [sx, sy] = st.at, m2 = m + far, dg = m2 * 0.74;
        let x, y;
        switch (dir) {
          case 'E': x = sx + m2; y = sy - capBlock / 2; break;
          case 'W': x = sx - m2 - w; y = sy - capBlock / 2; break;
          case 'N': x = sx - w / 2; y = sy - m2 - h; break;
          case 'S': x = sx - w / 2; y = sy + m2; break;
          case 'NE': x = sx + dg; y = sy - dg - h; break;
          case 'NW': x = sx - dg - w; y = sy - dg - h; break;
          case 'SE': x = sx + dg; y = sy + dg; break;
          default: x = sx - dg - w; y = sy + dg; break;
        }
        const box = [x - 0.08, y - 0.08, w + 0.16, h + 0.16];
        if (bounds && !(box[0] >= bounds[0] && box[1] >= bounds[1] && box[0] + box[2] <= bounds[0] + bounds[2] && box[1] + box[3] <= bounds[1] + bounds[3])) continue;
        if (avoid.some(r => hitRect(box, r)) || placed.some(r => hitRect(box, r))) continue;
        const grown = [box[0] - hw, box[1] - hw, box[2] + 2 * hw, box[3] + 2 * hw];
        if (segs.some(([a, b]) => segHit(a, b, grown))) continue;
        if (net.stations.some(o => o !== st && hitRect(box, [o.at[0] - reachOf(o), o.at[1] - reachOf(o), 2 * reachOf(o), 2 * reachOf(o)]))) continue;
        found = { lines, x, y, w, h, size, weight, dir, pitch, align: /W$/.test(dir) ? 'right' : dir === 'N' || dir === 'S' ? 'center' : 'left' };
        break;
      }
    }
    if (!found) continue;
    placed.push([found.x - 0.1, found.y - 0.1, found.w + 0.2, found.h + 0.2]);
    out.set(st, found);
  }
  return out;
}

// ------------------------------------------------------------------ camera and drawing

/** A camera: grid point (cx, cy) in the middle of a W × H frame at k px per grid unit. */
export function cam(cx, cy, k, W, H) {
  const ox = W / 2 - cx * k, oy = H / 2 - cy * k;
  return { cx, cy, k, W, H, ox, oy, x: x => x * k + ox, y: y => y * k + oy, wx: X => (X - ox) / k, wy: Y => (Y - oy) / k };
}
/** Draws in grid units under the camera. */
export const world = (g, C) => g.setTransform(C.k, 0, 0, C.k, C.ox, C.oy);
export const screen = g => g.setTransform(1, 0, 0, 1, 0, 0);

/** The paper, filled to the frame. */
export function paper(g, W, H, colour = PAPER) { screen(g); g.fillStyle = colour; g.fillRect(0, 0, W, H); }

/**
 * Water and green: rivers as broad bands with the map's corners ({ pts, w }), lakes and parks as
 * filled loops (closed `pts`).
 */
export function ground(g, C, def, { alpha = 1 } = {}) {
  world(g, C);
  g.save(); g.globalAlpha = alpha;
  for (const P of def.parks || []) { g.beginPath(); trace(g, route(P.pts, P.radius ?? 0.8)); g.closePath(); g.fillStyle = PARK; g.fill(); }
  g.lineJoin = 'round'; g.lineCap = 'butt';
  for (const Rv of def.rivers || []) {
    const R = route(Rv.pts, Rv.radius ?? 2.2);
    g.beginPath(); trace(g, R); g.strokeStyle = WATER_EDGE; g.lineWidth = Rv.w + 0.16; g.stroke();
    g.beginPath(); trace(g, R); g.strokeStyle = WATER; g.lineWidth = Rv.w; g.stroke();
  }
  for (const Lk of def.lakes || []) {
    g.beginPath(); trace(g, route(Lk.pts, Lk.radius ?? 1.6)); g.closePath();
    g.fillStyle = WATER; g.fill(); g.strokeStyle = WATER_EDGE; g.lineWidth = 0.08; g.stroke();
  }
  g.restore();
}

/** Water names: spaced capitals in the water's darker blue, along the river ({ name, at, angle }). */
export function waterNames(g, C, def, { alpha = 1, size = 0.5 } = {}) {
  screen(g);
  for (const Rv of def.rivers || []) {
    if (!Rv.name || !Rv.label) continue;
    const [x, y, deg] = Rv.label, px = size * C.k;
    g.save(); g.globalAlpha = alpha; g.translate(C.x(x), C.y(y)); g.rotate((deg * Math.PI) / 180);
    letter(g, Rv.name.toUpperCase(), 0, px * METRIC.cap / 2, px, { weight: 600, align: 'center', fill: '#6f9fb4', track: 0.32 });
    g.restore();
  }
}

/**
 * One line, or the part of it from s0 to s1: a casing of paper first (so a line that crosses
 * another shows a hair of paper each side), then the colour. `colour` overrides the line's.
 */
export function drawLine(g, C, L, { s0 = 0, s1 = L.R.len, colour = L.colour, width = RULE.lw, casing = PAPER, alpha = 1 } = {}) {
  if (s1 <= s0) return;
  world(g, C);
  g.save(); g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'butt';
  if (casing) { g.beginPath(); trace(g, L.R, s0, s1); g.strokeStyle = casing; g.lineWidth = width + 2 * RULE.gap; g.stroke(); }
  g.beginPath(); trace(g, L.R, s0, s1); g.strokeStyle = colour; g.lineWidth = width; g.stroke();
  g.restore();
}

/** The side a stop's tick points to: towards its name, else to the left of the line. */
function tickSide(st, a, lab) {
  const nx = -Math.sin(a), ny = Math.cos(a);
  if (!lab) return 1;
  const bx = lab.x + lab.w / 2 - st.at[0], by = lab.y + lab.h / 2 - st.at[1];
  return nx * bx + ny * by >= 0 ? 1 : -1;
}

/**
 * The stops of line L reached by s (ticks towards their names, bars across the ends); each pops
 * in over `pop` grid units of travel. Interchanges are drawn by rings().
 */
export function ticks(g, C, net, L, labs, { from = -Infinity, upto = Infinity, colour = L.colour, pop = 0.9, alpha = 1 } = {}) {
  world(g, C);
  g.save(); g.globalAlpha = alpha; g.fillStyle = colour;
  for (const sp of L.stops) {
    const st = net.stations.find(o => key(o.at) === key(sp.at));
    if (!st || st.kind === 'interchange' || sp.s < from - 1e-6) continue;
    const p = clamp((upto - sp.s) / pop + 0.0001);
    if (p <= 0) continue;
    const e = 1 + 0.25 * Math.sin(Math.PI * Math.min(1, p)) * (p < 1 ? 1 : 0);
    g.save(); g.translate(sp.at[0], sp.at[1]); g.rotate(sp.a);
    if (st.kind === 'terminus') {
      const l = RULE.bar * p * e;
      g.fillRect(-RULE.barW / 2, -l, RULE.barW, 2 * l);
    } else {
      const side = tickSide(st, sp.a, labs && labs.get(st));
      const l = (RULE.lw / 2 + RULE.tick) * p * e;
      g.fillRect(-RULE.tickW / 2, side > 0 ? 0 : -l, RULE.tickW, l);
    }
    g.restore();
  }
  g.restore();
}

/** Interchange rings (white, ink rim) at the stations `which` returns a 0–1 size for. */
export function rings(g, C, net, which = () => 1, { rim = INK } = {}) {
  world(g, C);
  for (const st of net.stations) {
    if (st.kind !== 'interchange') continue;
    const p = which(st);
    if (p <= 0) continue;
    g.beginPath(); g.arc(st.at[0], st.at[1], RULE.ring * p, 0, TAU);
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = RULE.ringW * Math.min(1, p * 1.4); g.strokeStyle = rim; g.stroke();
  }
}

/**
 * Sets the names (labels() placed them) in screen pixels: ink on a hair of paper so a name over
 * water or a park stays clean. `which(st)` gives each name's opacity (0 hides it).
 */
/** The folds of a printed map: soft creases across the sheet at `def.folds` ({x: [...], y: [...]},
 *  world units), a shadow on one side of each and a little light on the other, over the print. */
export function folds(g, C, def, { alpha = 1 } = {}) {
  const F = def.folds;
  if (!F) return;
  world(g, C);
  const far = 4000 / C.k, w = 0.9;
  g.save(); g.globalAlpha = alpha;
  const crease = (at, vertical) => {
    for (const [a, b, c0, c1] of [[at - w, at, 'rgba(70,58,40,0)', 'rgba(70,58,40,0.075)'], [at, at + w * 0.8, 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']]) {
      const gr = vertical ? g.createLinearGradient(a, 0, b, 0) : g.createLinearGradient(0, a, 0, b);
      gr.addColorStop(0, c0); gr.addColorStop(1, c1);
      g.fillStyle = gr;
      if (vertical) g.fillRect(a, C.wy(0) - far, b - a, 2 * far); else g.fillRect(C.wx(0) - far, a, 2 * far, b - a);
    }
  };
  for (const x of F.x || []) crease(x, true);
  for (const y of F.y || []) crease(y, false);
  g.restore();
}
/** How far a placed name stands inside the frame: 1 when it is `m` px clear of every edge, 0 at the edge. */
export function inside(C, lab, m) {
  const x0 = C.x(lab.x), y0 = C.y(lab.y), x1 = C.x(lab.x + lab.w), y1 = C.y(lab.y + lab.h);
  return clamp(Math.min(x0, y0, C.W - x1, C.H - y1) / m);
}
export function names(g, C, labs, which = () => 1, { ink = INK } = {}) {
  screen(g);
  for (const [st, L] of labs) {
    const a = which(st);
    if (a <= 0) continue;
    g.save(); g.globalAlpha = a;
    const size = L.size * C.k, pitch = L.pitch * C.k;
    const x = L.align === 'left' ? L.x : L.align === 'right' ? L.x + L.w : L.x + L.w / 2;
    L.lines.forEach((ln, i) => letter(g, ln, C.x(x), C.y(L.y) + size * METRIC.cap + i * pitch, size, { weight: L.weight, align: L.align, fill: ink, halo: PAPER, haloW: size * 0.22 }));
    g.restore();
  }
}

/** A line's bullet: a disc in its colour with its number in white. */
export function bullet(g, x, y, r, L, { colour = L.colour, text = String(L.id) } = {}) {
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = colour; g.fill();
  const size = r * (text.length > 1 ? 1.05 : 1.32);
  letter(g, text, x, y + size * METRIC.cap / 2, size, { face: 'display', weight: 800, align: 'center', fill: '#ffffff' });
  g.restore();
}

/** Trains: small white cars running along the lines (back and forth on open lines, round on loops). */
export function trains(g, C, net, time, { every = 9, speed = 2.2, only = null, span = null } = {}) {
  world(g, C);
  for (const L of net.lines) {
    if (only && !only.has(String(L.id))) continue;
    const n = Math.max(1, Math.round(L.R.len / every));
    for (let i = 0; i < n; i++) {
      let s, dir = 1;
      if (L.R.closed) s = (time * speed + (i * L.R.len) / n) % L.R.len;
      else {
        const span = 2 * L.R.len, q = ((time * speed + (i * span) / n + i * 1.7) % span + span) % span;
        s = q <= L.R.len ? q : span - q; dir = q <= L.R.len ? 1 : -1;
      }
      // a car only runs where its line is drawn (`span` gives the drawn part of each line)
      if (span) { const [a, b] = span(L); if ((a > 0 && s < a + 0.5) || (b < L.R.len && s > b - 0.5)) continue; }
      const p = pointAt(L.R, s);
      g.save(); g.translate(p.x, p.y); g.rotate(p.a + (dir < 0 ? Math.PI : 0));
      const l = 0.86, w = RULE.lw * 0.86;
      g.beginPath(); g.roundRect(-l / 2, -w / 2, l, w, w / 2);
      g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 0.07; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(l / 2 - w / 2, 0, w * 0.2, 0, TAU); g.fillStyle = INK; g.fill();
      g.restore();
    }
  }
}

/**
 * The points of a route moved `d` to the right of its direction of travel (negative: to the
 * left), corners mitred, so lines can run side by side; give route() the matching radius
 * (`sideRadius`) and their curves stay concentric.
 */
export function offset(pts, d) {
  const n = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1;
    n.push([-dy / l, dx / l]);
  }
  return pts.map((p, i) => {
    if (i === 0) return [p[0] + n[0][0] * d, p[1] + n[0][1] * d];
    if (i === pts.length - 1) return [p[0] + n[i - 1][0] * d, p[1] + n[i - 1][1] * d];
    const a = n[i - 1], b = n[i], k = d / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}
/** The corner radius of a line `d` to the right of a centre line with radius R. */
export const sideRadius = (R, d) => turn => (turn > 0 ? R - d : R + d);

/**
 * A bundle: lines side by side along one centre line (`pts` in the units of the transform in
 * force), each with its colour, `lw` wide and `pitch` apart, drawn from s0 to s1 (shares of
 * the length, each line a little after the one before by `lag`). Returns the routes.
 */
export function bundle(g, pts, colours, { lw, pitch, R, s0 = 0, s1 = 1, lag = 0 } = {}) {
  const n = colours.length, out = [];
  colours.forEach((c, i) => {
    const d = (i - (n - 1) / 2) * pitch;
    const Rt = route(offset(pts, d), sideRadius(R, d));
    out.push(Rt);
    const a = clamp(s0 - i * lag) * Rt.len, b = clamp(s1 - i * lag) * Rt.len;
    if (b <= a) return;
    g.save(); g.lineJoin = 'round'; g.lineCap = 'butt';
    g.beginPath(); trace(g, Rt, a, b); g.strokeStyle = c; g.lineWidth = lw; g.stroke();
    g.restore();
  });
  return out;
}
