// Laying out a board: frames per format, lettering printed on the board (silkscreen in Jost and
// JetBrains Mono, the accent word in exposed gold), moments in the reveal map, the furniture every
// real board carries (holes, fiducials, stray vias, small passives with their stubs), where
// things land on screen (for the transparent words Studio edits and for actors), and camera rigs.
import { clamp01 } from './kit.js';
import { route, length, sub } from './route.js';

/** Moments in the reveal map are counted in 1/25 s. */
export const RATE = 25;
export const moment = s => Math.max(1, Math.min(255, Math.round(s * RATE)));

/** wide / tall / square, the vmin unit and the frame size. */
export function frameOf(width, height) {
  const a = width / height;
  return { wide: a > 1.2, tall: a < .8, square: a >= .8 && a <= 1.2, u: Math.min(width, height) / 100, W: width, H: height };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** A small seeded generator (the same board every time). */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A prop's words with their accent marks: "the *gold* word" → [{ t, accent }]. */
export function words(value) {
  const out = []; let on = false;
  for (const raw of String(value ?? '').split(/\s+/).filter(Boolean)) {
    // an accent opens at a leading * and closes at a * before trailing punctuation ("*Lot*,")
    let t = raw, a = on;
    if (/^[^\p{L}\p{N}]*\*/u.test(t)) { a = true; on = true; }
    if (/\*[^\p{L}\p{N}]*$/u.test(t) && (t.indexOf('*') !== t.lastIndexOf('*') || !/^[^\p{L}\p{N}]*\*/u.test(t))) on = false;
    t = t.replace(/\*/g, '');
    if (t) out.push({ t, accent: a });
  }
  return out;
}
export const plain = value => String(value ?? '').replace(/\*/g, '');

const FONTS = { jost: "'Jost'", mono: "'JetBrains Mono'" };
const K = 100;   // lettering is set at 100× and scaled down, so small sizes keep their shapes

/**
 * Sets lettering on the board. o = { x, y (top), w (mm), size (mm), min, lines, font ('jost' |
 * 'mono'), weight, align, lead, track (em), upper, accent ('gold' | 'silk'), at (s), gap (s per
 * word), balance (lines of like length), draw (false = measure only) }. Words print at their moments; *accent* words are exposed
 * gold. Returns { box: [x0, y0, x1, y1] (ink, mm), size, words: [{ t, accent, box, at }], lines }.
 */
export function letter(L, value, o) {
  const font = FONTS[o.font ?? 'jost'], weight = o.weight ?? 500, lead = o.lead ?? 1.08, track = o.track ?? 0;
  const list = words(value).map(w => ({ ...w, t: o.upper ? w.t.toLocaleUpperCase('de-DE') : w.t }));
  const g = L.silk;
  const setFont = (ctx, size) => { ctx.font = `${weight} ${size * K}px ${font}`; ctx.letterSpacing = `${track * size * K}px`; };
  const measure = (size, width = o.w) => {
    setFont(g, size);
    const sp = g.measureText(' ').width / K;
    const ws = list.map(w => g.measureText(w.t).width / K);
    const rows = []; let row = [], wid = 0;
    list.forEach((w, i) => {
      const add = (row.length ? sp : 0) + ws[i];
      if (row.length && wid + add > width) { rows.push({ items: row, w: wid }); row = []; wid = 0; }
      row.push(i); wid += (row.length > 1 ? sp : 0) + ws[i];
    });
    if (row.length) rows.push({ items: row, w: wid });
    return { rows, sp, ws };
  };
  let size = o.size, M = measure(size);
  const maxLines = o.lines ?? 3, min = o.min ?? size * .5;
  while ((M.rows.length > maxLines || M.rows.some(r => r.w > o.w * 1.001)) && size > min) { size *= .95; M = measure(size); }
  // balanced lines (o.balance): the narrowest measure that still needs no more rows, so a title
  // breaks into lines of like length instead of leaving one word alone
  if (o.balance && M.rows.length > 1) {
    let lo = Math.max(...M.ws), hi = o.w;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (measure(size, mid).rows.length > M.rows.length) lo = mid; else hi = mid; }
    M = measure(size, hi);
  }
  setFont(g, size);
  const m = g.measureText('Hxgjp'), asc = m.actualBoundingBoxAscent / K, cap = g.measureText('H').actualBoundingBoxAscent / K, desc = m.actualBoundingBoxDescent / K;
  const lh = size * lead;
  const out = { size, words: [], lines: M.rows.length, box: [Infinity, Infinity, -Infinity, -Infinity], lh, cap, rows: [] };
  M.rows.forEach((r, li) => {
    const base = o.y + cap + li * lh;
    let x = o.align === 'center' ? o.x - r.w / 2 : o.align === 'right' ? o.x - r.w : o.x;
    out.rows.push({ x0: x, x1: x + r.w, base });
    r.items.forEach(i => {
      const w = list[i], ww = M.ws[i];
      const box = [x, base - cap, x + ww, base + desc * .2];
      const at = o.atOf ? o.atOf(box, out.words.length, li) : (o.at ?? 0) + (o.gap ?? 0) * out.words.length;
      out.words.push({ ...w, box, at, x, base, line: li });
      out.box[0] = Math.min(out.box[0], x); out.box[2] = Math.max(out.box[2], x + ww);
      out.box[1] = Math.min(out.box[1], base - Math.max(cap, asc * .9)); out.box[3] = Math.max(out.box[3], base + desc * .3);
      x += ww + M.sp;
    });
  });
  if (o.draw === false) return out;
  const ink = (ctx, w, fill = true) => {
    ctx.save(); ctx.scale(1 / K, 1 / K); setFont(ctx, size); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (fill) ctx.fillText(w.t, w.x * K, w.base * K);
    else { ctx.lineWidth = size * .09 * K; ctx.strokeText(w.t, w.x * K, w.base * K); ctx.fillText(w.t, w.x * K, w.base * K); }
    ctx.restore();
  };
  for (const w of out.words) {
    if (w.accent && (o.accent ?? 'gold') === 'gold') { L.cu.fillStyle = '#fff'; ink(L.cu, w); L.gold.fillStyle = '#fff'; ink(L.gold, w); }
    else { L.silk.fillStyle = '#fff'; ink(L.silk, w); }
    if (w.at > 0) { const v = moment(w.at); L.rv.fillStyle = L.rv.strokeStyle = `rgb(${v},${v},${v})`; ink(L.rv, w, false); }
  }
  return out;
}

/** A rectangle that waits for its moment (s) in the reveal map. */
export function revealRect(L, r, at) {
  const v = moment(at); L.rv.fillStyle = `rgb(${v},${v},${v})`; L.rv.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
}
/** A path that routes itself: copper appears along it from t0 to t1 (s), `w` wide. */
export function revealPath(L, pts, w, t0, t1) {
  const n = length(pts), step = .6, g = L.rv;
  g.lineWidth = w + .5; g.lineCap = 'round';
  for (let s = 0; s < n; s += step) {
    const v = moment(t0 + (t1 - t0) * (s / n));
    g.strokeStyle = `rgb(${v},${v},${v})`;
    const q = sub(pts, s, Math.min(n, s + step + .05));
    if (q.length < 2) continue;
    g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
  }
}

/** Draws a polyline in a layer. */
export function strokeIn(g, pts, w) {
  g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
}

/** A rounded rectangle path in mm. */
export function rrect(g, r, rad) { g.beginPath(); g.roundRect(r[0], r[1], r[2] - r[0], r[3] - r[1], rad); }

export const grow = (r, d) => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
const hits = (r, list) => list.some(a => r[0] < a[2] && r[2] > a[0] && r[1] < a[3] && r[3] > a[1]);

/**
 * The furniture of a real board in a region, away from `avoid` rectangles: small passives in pairs
 * with their stubs and vias, test points, stray vias. Deterministic for a seed.
 */
export function furnish(L, P, region, avoid, { seed = 1, n = 24, codes = ['103', '472', '220', '1R0', '681', '334'] } = {}) {
  const rnd = rng(seed), placed = [];
  let ri = 1, ci = 1;
  for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) {
    const x = region[0] + rnd() * (region[2] - region[0]), y = region[1] + rnd() * (region[3] - region[1]);
    const rot = rnd() < .5 ? 0 : 1, kind = rnd() < .55 ? 'R' : 'C', size = rnd() < .6 ? '0603' : '0805';
    const fp = rot ? [x - 1.6, y - 3.2, x + 1.6, y + 3.2] : [x - 3.2, y - 1.6, x + 3.2, y + 1.6];
    if (hits(grow(fp, 1.5), avoid) || hits(grow(fp, 1), placed)) continue;
    placed.push(fp); k++;
    const ref = kind === 'R' ? `R${ri++ + 10}` : `C${ci++ + 10}`;
    P.passive({ x, y, kind, size, rot, code: kind === 'R' ? codes[Math.floor(rnd() * codes.length)] : '', ref: rnd() < .7 ? ref : '' });
    // stubs to vias on both ends
    const l = size === '0603' ? 1.6 : 2;
    for (const sgn of [-1, 1]) {
      const a = rot ? [x, y + sgn * l / 2] : [x + sgn * l / 2, y], len = 2 + rnd() * 3;
      const b = rot ? [a[0], a[1] + sgn * len] : [a[0] + sgn * len, a[1]];
      const c = rnd() < .5 ? b : [b[0] + (rot ? (rnd() < .5 ? -1 : 1) * len * .6 : 0), b[1] + (rot ? 0 : (rnd() < .5 ? -1 : 1) * len * .6)];
      L.cu.lineWidth = .25; L.cu.beginPath(); L.cu.moveTo(a[0], a[1]); L.cu.lineTo(b[0], b[1]); L.cu.lineTo(c[0], c[1]); L.cu.stroke();
      P.via(c[0], c[1]);
    }
  }
  return placed;
}

/** Where a board rectangle lands on screen (its projected corners' bounds, at height h). */
export function screenBox(B, r, h = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]) {
    const p = B.project(x, y, h); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Sets a transparent word element over the lettering it stands for (Studio edits the prop there). */
export function proxy(el, value, box, fontPx) {
  if (el.dataset.t !== value) { el.textContent = value; el.dataset.t = value; }
  Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${Math.max(8, box.w)}px`, height: `${Math.max(8, box.h)}px`, fontSize: `${Math.max(6, fontPx)}px` });
}
/** An actor from a screen box, clipped to the frame. */
export function actorOf(id, b, W, H) {
  const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h);
  return { id, x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

/**
 * A camera on an orbit round a board point (mm): distance, elevation (rad above the board), azimuth
 * (rad, 0 = from the front edge, + = from the right). Returns { eye, at } in world mm.
 */
export function orbit([x, y], dist, el, az = 0, lift = 0) {
  const ce = Math.cos(el), se = Math.sin(el);
  return { eye: [x + Math.sin(az) * ce * dist, se * dist + lift, y + Math.cos(az) * ce * dist], at: [x, lift, y] };
}

/**
 * Frames a board rectangle: the target and distance at which `box` (mm, at height 0) fills the safe
 * part of the frame (fractions of width and height), seen from elevation `el` and azimuth `az`.
 * `shift` moves the box off centre (fractions of the frame). The camera is left at the answer.
 */
export function fit(B, box, { el, az = 0, fov, safe = [.86, .8], shift = [0, 0] }) {
  let at = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], dist = 200;
  for (let k = 0; k < 6; k++) {
    B.camera = { ...orbit(at, dist, el, az), fov };
    const s = screenBox(B, box);
    const sc = Math.max(s.w / (B.w * safe[0]), s.h / (B.h * safe[1]));
    const dx = s.x + s.w / 2 - B.w * (.5 + shift[0]), dy = s.y + s.h / 2 - B.h * (.5 + shift[1]);
    const mm = (box[2] - box[0]) / Math.max(1, s.w);
    at = [at[0] + dx * mm * Math.cos(az), at[1] + dy * mm / Math.sin(el) - dx * mm * Math.sin(az)];
    dist *= sc;
  }
  return { at, dist };
}

/** A bus of n parallel traces from a row of pins to a row of ends, routed in order. */
export function bus(from, to, opts = {}) {
  return from.map((a, i) => route(a, to[i], opts));
}

/**
 * A fanned trace: straight out of a pin along `dir` ([±1, 0] or [0, ±1]) by `stub`, then 45° until
 * it is in line with b, then straight on to b. Pins in a row with equal stubs fan without crossing.
 */
export function fan(a, b, dir, stub) {
  const p1 = [a[0] + dir[0] * stub, a[1] + dir[1] * stub];
  const along = dir[0] !== 0, off = along ? b[1] - p1[1] : b[0] - p1[0];
  const p2 = along ? [p1[0] + dir[0] * Math.abs(off), b[1]] : [b[0], p1[1] + dir[1] * Math.abs(off)];
  return [a, p1, p2, b];
}

/** A row of points from (x, y) along (dx, dy). */
export const row = (x, y, n, dx, dy = 0) => Array.from({ length: n }, (_, i) => [x + i * dx, y + i * dy]);

/** Fraction of the exit. */
export const exitOf = (time, out, dur = .8) => (out > 0 ? clamp01((time - out) / dur) : 0);
