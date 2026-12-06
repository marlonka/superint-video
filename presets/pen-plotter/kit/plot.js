/**
 * pen-plotter plot: the pens, the strokes, the job and the ink.
 *
 * A stroke is one pen-down line on the sheet, in millimetres (x right, y down, from the sheet's top
 * left corner). A job is the order and the time of everything the machine does in a scene: phases of
 * strokes with one pen each, drawn between two times; between phases with different pens the carriage
 * drives to the rack, sets its pen down and picks up the next; at the end it parks. `job.at(t)` is
 * where the pen is at t, how far it is lifted, which pen it holds and how much is drawn; `drawInk`
 * paints everything drawn by t into a canvas the size of the frame, through the camera, so the lines
 * are as sharp close up as from afar. Both are pure functions of t.
 *
 * Also the geometry the scenes draw with: contour lines of a field (marching squares), hatching of
 * outlines, softening and simplifying of lines, dashes, circles, arrows, and an order that keeps the
 * pen's travels short.
 */
import { clamp, smooth } from './m.js';

// The pens in the rack, left to right as the camera sees it. ink: the colour on the paper; w: the
// width of the line (mm); cap: the colour of the pen's cap.
export const PENS = {
  fine: { ink: '#25282e', w: .3, cap: '#3a3d44' },
  black: { ink: '#1d2025', w: .6, cap: '#24272d' },
  bold: { ink: '#1f2227', w: 1.5, cap: '#16181c' },
  blue: { ink: '#2552a6', w: .5, cap: '#2b5bb4' },
  sepia: { ink: '#8e5a2f', w: .35, cap: '#9a6131' },
  red: { ink: '#df442b', w: .75, cap: '#e34a2f' },
  // printed on the sheet before it came to the machine (the frame and its scale): never in the rack
  print: { ink: '#8ba7c3', w: .3 },
};
export const RACK = ['fine', 'black', 'bold', 'blue', 'sepia', 'red'];
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
for (const p of Object.values(PENS)) p.rgba = rgba(p.ink, p === PENS.print ? .85 : .95);

/** A stroke: pen name, points (flat [x, y, …] or [[x, y], …]) in mm; o.w overrides the pen's width. */
export function stroke(pen, pts, o = {}) {
  const p = Float32Array.from(Array.isArray(pts[0]) ? pts.flat() : pts);
  const n = p.length / 2, cum = new Float32Array(Math.max(1, n));
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  return { pen, p, cum, len: cum[n - 1] || 0, w: o.w };
}

// where along a stroke the pen is at arc length d
function along(s, d) {
  const c = s.cum, n = c.length;
  if (d <= 0 || n < 2) return [s.p[0], s.p[1], 0];
  if (d >= s.len) return [s.p[2 * n - 2], s.p[2 * n - 1], n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= d) lo = m; else hi = m; }
  const f = (d - c[lo]) / Math.max(1e-9, c[hi] - c[lo]);
  return [s.p[2 * lo] + (s.p[2 * hi] - s.p[2 * lo]) * f, s.p[2 * lo + 1] + (s.p[2 * hi + 1] - s.p[2 * lo + 1]) * f, lo];
}

const VT = 2.6, HOP = 4; // travel is this much faster than drawing; a lift costs as much as HOP mm of line
const ease = u => u * u * (3 - 2 * u);

/**
 * The machine's work. geo: {home: [x, y], slot: pen => [x, y]} (mm, may lie off the sheet).
 * phase({at, dur, pen, strokes, slow}): the strokes, in this order, drawn from at to at + dur with
 * one pen; slow (0..1) gives the first strokes more time and the last less, as a film does when it
 * shows the first line at its pace and then speeds up. pre(strokes): already on the sheet.
 */
export class Job {
  constructor(geo) { this.geo = geo; this.phases = []; this.preStrokes = []; this.park = 1.2; }
  pre(strokes) { this.preStrokes.push(...strokes); return this; }
  phase(p) { if (p.strokes.length) this.phases.push(p); return this; }
  build() {
    const G = this.geo, P = this.phases.slice().sort((a, b) => a.at - b.at);
    const mv = [], seq = [];
    const first = P.length ? P[0].strokes[0] : null;
    let pos = first ? [first.p[0], first.p[1]] : G.home, pen = P.length ? P[0].pen : RACK[0], t = 0, up = true;
    this.start = pos; this.pen0 = pen;
    for (const ph of P) {
      let at = Math.max(ph.at, t);
      if (ph.pen !== pen) {
        const t0 = Math.max(t, at - .9), t1 = Math.max(at, t0 + .5);
        mv.push({ k: 'swap', t0, t1, a: pos, s1: G.slot(pen), s2: G.slot(ph.pen), from: pen, to: ph.pen });
        pos = G.slot(ph.pen); pen = ph.pen; t = t1; at = Math.max(at, t1); up = true;
      }
      if (at > t) { mv.push({ k: 'wait', t0: t, t1: at, a: pos, pen }); t = at; }
      const items = []; let p = pos;
      for (const s of ph.strokes) {
        const a = [s.p[0], s.p[1]], d = Math.hypot(a[0] - p[0], a[1] - p[1]);
        items.push({ k: 'go', a: p, b: a, w: HOP + d / VT }, { k: 'draw', s, w: Math.max(s.len, .4) });
        p = [s.p[s.p.length - 2], s.p[s.p.length - 1]];
      }
      const W = items.reduce((q, i) => q + i.w, 0), sl = ph.slow || 0;
      const warp = u => (1 - sl) * u + sl * (1 - (1 - u) * (1 - u));
      let acc = 0;
      for (const it of items) {
        const t0 = at + ph.dur * warp(acc / W); acc += it.w;
        const t1 = at + ph.dur * warp(acc / W);
        if (it.k === 'go') { mv.push({ k: 'go', a: it.a, b: it.b, t0, t1, up, pen }); up = false; }
        else { mv.push({ k: 'draw', s: it.s, t0, t1, pen }); seq.push({ s: it.s, t0, t1 }); }
      }
      pos = p; t = at + ph.dur;
    }
    mv.push({ k: 'go', a: pos, b: G.home, t0: t, t1: t + this.park, park: true, pen });
    this.moves = mv; this.seq = seq; this.end = t; this.parked = t + this.park;
    this.mt0 = Float64Array.from(mv.map(m => m.t0)); this.st1 = Float64Array.from(seq.map(q => q.t1));
    return this;
  }
  /** {x, y, lift (0 down … 1 up), dip (0 … 1, into the rack), pen (held, or null), inRack(pen), done, part} */
  at(t) {
    const mv = this.moves;
    let lo = 0, hi = mv.length - 1, i = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (this.mt0[m] <= t) { i = m; lo = m + 1; } else hi = m - 1; }
    let x, y, lift = 1, dip = 0, pen = this.pen0;
    const L = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    if (i < 0) [x, y] = this.start;
    else {
      const m = mv[i], u = clamp((t - m.t0) / Math.max(1e-6, m.t1 - m.t0));
      pen = m.pen ?? pen;
      if (m.k === 'go') {
        [x, y] = L(m.a, m.b, ease(u));
        lift = m.park ? Math.min(1, u / .15) : m.up ? Math.min(1, (1 - u) / .3) : Math.min(1, u / .28, (1 - u) / .28);
      } else if (m.k === 'wait') [x, y] = m.a;
      else if (m.k === 'draw') { [x, y] = along(m.s, u * m.s.len); lift = 0; }
      else { // the swap: to the slot of the pen held, down, across to the next, down, up
        if (u < .36) { [x, y] = L(m.a, m.s1, ease(u / .36)); pen = m.from; }
        else if (u < .5) { [x, y] = m.s1; const k = (u - .36) / .14; dip = Math.sin(k * Math.PI); pen = k < .5 ? m.from : null; }
        else if (u < .7) { [x, y] = L(m.s1, m.s2, ease((u - .5) / .2)); pen = null; }
        else if (u < .84) { [x, y] = m.s2; const k = (u - .7) / .14; dip = Math.sin(k * Math.PI); pen = k < .5 ? null : m.to; }
        else { [x, y] = m.s2; pen = m.to; }
      }
    }
    // the strokes finished by t, and the one under way
    let a = 0, b = this.st1.length;
    while (a < b) { const m = (a + b) >> 1; if (this.st1[m] <= t) a = m + 1; else b = m; }
    const q = this.seq[a], part = q && q.t0 < t ? clamp((t - q.t0) / Math.max(1e-6, q.t1 - q.t0)) : 0;
    const held = pen;
    return { x, y, lift, dip, pen: held, inRack: p => p !== held, done: a, part };
  }
  /** When the first stroke of a phase starts and the last ends (for the camera and the ghosts). */
  span(strokes) {
    const set = new Set(strokes); let t0 = Infinity, t1 = -Infinity;
    for (const q of this.seq) if (set.has(q.s)) { t0 = Math.min(t0, q.t0); t1 = Math.max(t1, q.t1); }
    return [t0, t1];
  }
}

/**
 * Paints the ink drawn by time t into g (a 2D context the size of the frame, w × h): pre-printed
 * strokes, finished strokes, and the one under way to where the pen is. proj(x, y) gives the frame
 * pixel of a sheet point (or null behind the camera). Lines keep their width in millimetres, so they
 * thin with distance; where the pen came down it leaves a little more ink.
 */
export function drawInk(g, job, t, proj, w, h) {
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'multiply'; g.lineCap = 'round'; g.lineJoin = 'round';
  const blots = new Map();
  const one = (s, f) => {
    const pen = PENS[s.pen], n = s.p.length / 2;
    let end = n - 1, tip = null;
    if (f < 1) { const [px, py, k] = along(s, f * s.len); end = k; tip = [px, py]; }
    const P = [];
    for (let i = 0; i <= end; i++) { const q = proj(s.p[2 * i], s.p[2 * i + 1]); if (!q) return; P.push(q); }
    if (tip) { const q = proj(tip[0], tip[1]); if (!q) return; P.push(q); }
    if (P.length < 2) return;
    // the scale of the frame there (px per mm), at the middle of what is drawn
    const m = Math.min(end, n >> 1);
    const a = P[m], b = proj(s.p[2 * m] + 1, s.p[2 * m + 1]), c = proj(s.p[2 * m], s.p[2 * m + 1] + 1);
    const dens = b && c ? Math.sqrt(Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))) : 1;
    const lw = Math.max(.55, (s.w ?? pen.w) * dens);
    g.strokeStyle = pen.rgba; g.lineWidth = lw;
    g.beginPath(); g.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]);
    g.stroke();
    if (s.pen !== 'print' && s.len > (s.w ?? pen.w) * 2) {
      let path = blots.get(s.pen); if (!path) blots.set(s.pen, path = new Path2D());
      const r = lw * .62; path.moveTo(P[0][0] + r, P[0][1]); path.arc(P[0][0], P[0][1], r, 0, Math.PI * 2);
    }
  };
  for (const s of job.preStrokes) one(s, 1);
  for (let i = 0; i < job.at(t).done; i++) one(job.seq[i].s, 1);
  const st = job.at(t);
  if (st.part > 0 && job.seq[st.done]) one(job.seq[st.done].s, st.part);
  for (const [pen, path] of blots) { g.fillStyle = rgba(PENS[pen].ink, .35); g.fill(path); }
}

// ---------------------------------------------------------------- geometry (mm, flat [x, y, …])

/**
 * Contour lines of a sampled field at `level`: marching squares, joined into polylines.
 * field: {grid (row by row, y down), nx, ny, cell (mm), box: {x, y}}. From this project's flow-field
 * kit (presets/flow-field/kit/chart.js).
 */
export function isolines(field, level) {
  const { grid, nx, ny, cell, box } = field;
  const segs = [];
  const P = (i, j) => grid[j * nx + i];
  const ip = (a, b) => (level - a) / (b - a);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    const k = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
    if (k === 0 || k === 15) continue;
    const x = box.x + i * cell, y = box.y + j * cell;
    const T = [x + ip(a, b) * cell, y], R = [x + cell, y + ip(b, c) * cell], B = [x + ip(d, c) * cell, y + cell], Lf = [x, y + ip(a, d) * cell];
    const add = (p, q) => segs.push([p, q]);
    switch (k) {
      case 1: case 14: add(Lf, B); break;
      case 2: case 13: add(B, R); break;
      case 3: case 12: add(Lf, R); break;
      case 4: case 11: add(T, R); break;
      case 5: add(Lf, T); add(B, R); break;
      case 6: case 9: add(T, B); break;
      case 7: case 8: add(Lf, T); break;
      case 10: add(T, R); add(Lf, B); break;
    }
  }
  const q = 1 / (cell * .01);
  const key = p => `${Math.round(p[0] * q)},${Math.round(p[1] * q)}`;
  const ends = new Map();
  segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); (ends.get(k) || ends.set(k, []).get(k)).push(i); } });
  const used = new Uint8Array(segs.length), out = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1]];
    for (const dir of [1, 0]) {
      for (;;) {
        const tip = dir ? line[line.length - 1] : line[0];
        const next = (ends.get(key(tip)) || []).find(k => !used[k]);
        if (next === undefined) break;
        used[next] = 1;
        const s = segs[next], far = key(s[0]) === key(tip) ? s[1] : s[0];
        if (dir) line.push(far); else line.unshift(far);
      }
    }
    out.push(line.flat());
  }
  return out;
}

const closedOf = p => p.length > 6 && Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 1e-3;
/** Chaikin-smooths a line (marching squares leaves corners at the cells); a closed one stays closed. */
export function soften(flat, rounds = 2) {
  let p = flat;
  for (let r = 0; r < rounds; r++) {
    const n = p.length / 2, closed = closedOf(p);
    const q = closed ? [] : [p[0], p[1]];
    for (let i = 0; i < n - 1; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[i * 2 + 2], y1 = p[i * 2 + 3];
      q.push(x0 * .75 + x1 * .25, y0 * .75 + y1 * .25, x0 * .25 + x1 * .75, y0 * .25 + y1 * .75);
    }
    if (closed) q.push(q[0], q[1]); else q.push(p[p.length - 2], p[p.length - 1]);
    p = q;
  }
  return p;
}

/** Drops points that lie within tol (mm) of the line between their neighbours (Douglas-Peucker). */
export function simplify(flat, tol = .05) {
  const n = flat.length / 2;
  if (n < 3) return flat;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const st = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const ax = flat[2 * a], ay = flat[2 * a + 1], dx = flat[2 * b] - ax, dy = flat[2 * b + 1] - ay, l = Math.hypot(dx, dy);
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      // a closed ring has no chord: measure from its start instead
      const d = l < 1e-6 ? Math.hypot(flat[2 * i] - ax, flat[2 * i + 1] - ay) : Math.abs((flat[2 * i] - ax) * dy - (flat[2 * i + 1] - ay) * dx) / l;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(flat[2 * i], flat[2 * i + 1]);
  return out;
}

/**
 * Parallel hatching of the area inside closed outlines (even-odd, so holes stay open): lines at
 * `angle` degrees, `gap` mm apart, kept `inset` mm off the outline, every other one drawn back, as
 * a plotter does. Returns flat two-point lines.
 */
export function hatch(rings, { angle = 45, gap = 1, inset = 0, phase = 0 } = {}) {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const R = rings.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] * c + r[i + 1] * s, -r[i] * s + r[i + 1] * c]); return o; });
  let v0 = Infinity, v1 = -Infinity;
  R.forEach(r => r.forEach(p => { v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }));
  const out = []; let flip = false;
  for (let v = Math.ceil((v0 - phase) / gap) * gap + phase; v <= v1; v += gap) {
    const xs = [];
    for (const r of R) for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length];
      if ((p[1] <= v) !== (q[1] <= v)) xs.push(p[0] + (v - p[1]) / (q[1] - p[1]) * (q[0] - p[0]));
    }
    xs.sort((m, n) => m - n);
    const segs = [];
    for (let k = 0; k + 1 < xs.length; k += 2) { const u0 = xs[k] + inset, u1 = xs[k + 1] - inset; if (u1 - u0 > .3) segs.push([u0, u1]); }
    if (!segs.length) continue;
    if (flip) segs.reverse();
    for (const [u0, u1] of segs) {
      const A = flip ? u1 : u0, B = flip ? u0 : u1;
      out.push([A * c - v * s, A * s + v * c, B * c - v * s, B * s + v * c]);
    }
    flip = !flip;
  }
  return out;
}

const rev = f => { const o = []; for (let i = f.length - 2; i >= 0; i -= 2) o.push(f[i], f[i + 1]); return o; };
/** Orders lines so that each starts near where the last ended (turning them round where that helps). */
export function order(list, from = [0, 0]) {
  const left = list.slice(), out = []; let p = from;
  while (left.length) {
    let bi = 0, bd = Infinity, br = false;
    for (let i = 0; i < left.length; i++) {
      const f = left[i], n = f.length;
      const d0 = (f[0] - p[0]) ** 2 + (f[1] - p[1]) ** 2, d1 = (f[n - 2] - p[0]) ** 2 + (f[n - 1] - p[1]) ** 2;
      if (d0 < bd) { bd = d0; bi = i; br = false; }
      if (d1 < bd) { bd = d1; bi = i; br = true; }
    }
    let f = left.splice(bi, 1)[0];
    if (br) f = rev(f);
    out.push(f); p = [f[f.length - 2], f[f.length - 1]];
  }
  return out;
}

/** Orders strokes as order() does lines, keeping their pens and widths. */
export function orderStrokes(list, from = [0, 0]) {
  const left = list.slice(), out = []; let p = from;
  while (left.length) {
    let bi = 0, bd = Infinity, br = false;
    for (let i = 0; i < left.length; i++) {
      const f = left[i].p, n = f.length;
      const d0 = (f[0] - p[0]) ** 2 + (f[1] - p[1]) ** 2, d1 = (f[n - 2] - p[0]) ** 2 + (f[n - 1] - p[1]) ** 2;
      if (d0 < bd) { bd = d0; bi = i; br = false; }
      if (d1 < bd) { bd = d1; bi = i; br = true; }
    }
    let s = left.splice(bi, 1)[0];
    if (br) s = stroke(s.pen, rev(Array.from(s.p)), { w: s.w });
    out.push(s); p = [s.p[s.p.length - 2], s.p[s.p.length - 1]];
  }
  return out;
}
/** The parts of a line inside the rectangle [x, y, w, h], cut exactly at its edges (Liang-Barsky). */
export function clipTo(flat, [rx, ry, rw, rh]) {
  const out = []; let cur = null;
  for (let i = 0; i + 3 < flat.length; i += 2) {
    const x0 = flat[i], y0 = flat[i + 1], dx = flat[i + 2] - x0, dy = flat[i + 3] - y0;
    let a = 0, b = 1, ok = true;
    for (const [pp, q] of [[-dx, x0 - rx], [dx, rx + rw - x0], [-dy, y0 - ry], [dy, ry + rh - y0]]) {
      if (pp === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / pp;
      if (pp < 0) { if (r > b) { ok = false; break; } if (r > a) a = r; } else { if (r < a) { ok = false; break; } if (r < b) b = r; }
    }
    if (!ok) { if (cur) { out.push(cur); cur = null; } continue; }
    const ax = x0 + dx * a, ay = y0 + dy * a, bx = x0 + dx * b, by = y0 + dy * b;
    if (!cur) cur = [ax, ay];
    cur.push(bx, by);
    if (b < 1) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter(f => f.length >= 4);
}
/** A rectangle as one closed line. */
export const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h, x, y];
/** A circle (or an arc from a0 to a1, degrees, clockwise on the sheet as y runs down). */
export function circle(cx, cy, r, a0 = 0, a1 = 360) {
  const n = Math.max(12, Math.ceil(Math.abs(a1 - a0) / 360 * Math.max(24, r * 5))), o = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  return o;
}
/** A line cut into dashes: [flat, …]. */
export function dashed(flat, dash = 2, gap = 1.5) {
  const out = []; let cur = null, d = 0, on = true;
  for (let i = 0; i < flat.length - 2; i += 2) {
    let x0 = flat[i], y0 = flat[i + 1];
    const x1 = flat[i + 2], y1 = flat[i + 3];
    let l = Math.hypot(x1 - x0, y1 - y0);
    while (l > 1e-6) {
      const left = (on ? dash : gap) - d, step = Math.min(left, l), f = step / l;
      const xn = x0 + (x1 - x0) * f, yn = y0 + (y1 - y0) * f;
      if (on) { if (!cur) cur = [x0, y0]; cur.push(xn, yn); }
      d += step; l -= step; x0 = xn; y0 = yn;
      if (d >= (on ? dash : gap) - 1e-9) { if (on && cur) { out.push(cur); cur = null; } on = !on; d = 0; }
    }
  }
  if (cur) out.push(cur);
  return out;
}
/** An arrow from a to b: the shaft and a head of two strokes. */
export function arrow([ax, ay], [bx, by], head = 3) {
  const a = Math.atan2(by - ay, bx - ax), h1 = a + Math.PI * .85, h2 = a - Math.PI * .85;
  return [[ax, ay, bx, by], [bx + Math.cos(h1) * head, by + Math.sin(h1) * head, bx, by, bx + Math.cos(h2) * head, by + Math.sin(h2) * head]];
}
export { smooth };
