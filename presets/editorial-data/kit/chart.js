/**
 * editorial-data charts: scales with round steps, hairline gridlines with their labels standing
 * on the lines, a baseline and year ticks, series drawn up to a moment in time with a paper
 * halo under them, dots, and notes that point at the data from the top of a thin pole. All
 * sizes are in `u` (1 vmin); every function draws what time says and keeps no state.
 */
import { C, clamp, lerp, E, fmt } from './kit.js';
import { letter, measure, wrap, METRICS } from './type.js';

/** A round step for a range split into about n parts (1, 2, 2.5 or 5 times a power of ten). */
export function niceStep(range, n = 5) {
  const raw = Math.max(1e-9, range / Math.max(1, n));
  const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
/** A domain [lo, hi] widened to round steps, with the ticks in it. Zero stays in when `zero`. */
export function nice(lo, hi, { n = 5, zero = true } = {}) {
  if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (hi - lo < 1e-9) hi = lo + 1;
  const step = niceStep(hi - lo, n);
  const a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step;
  const ticks = [];
  for (let v = a; v <= b + step * 0.01; v += step) ticks.push(Math.abs(v) < step * 1e-6 ? 0 : +v.toFixed(10));
  return { lo: a, hi: b, step, ticks };
}
/** Like nice(), with the number of parts (4 to `max` ticks) that leaves the least room above the data. */
export function snug(lo, hi, { max = 8, zero = true } = {}) {
  let best = null;
  for (let n = 3; n <= 8; n++) {
    const d = nice(lo, hi, { n, zero });
    if (d.ticks.length > max || d.ticks.length < 4) continue;
    const room = (d.hi - hi) / (d.hi - d.lo) + (lo - d.lo) / (d.hi - d.lo);
    if (!best || room < best.room - 0.04) best = { ...d, room };
  }
  return best || nice(lo, hi, { zero });
}
/** A linear scale from [d0, d1] onto [r0, r1]. */
export const lin = (d0, d1, r0, r1) => v => r0 + ((v - d0) / ((d1 - d0) || 1)) * (r1 - r0);

/** Year ticks from first to last: about six round years, with the first and the last. */
export function yearsOf(first, last) {
  const span = last - first, step = span <= 8 ? 1 : span <= 16 ? 2 : span <= 40 ? 5 : span <= 80 ? 10 : span <= 160 ? 20 : 50;
  const years = [];
  for (let yr = Math.ceil(first / step) * step; yr <= last; yr += step) years.push(yr);
  if (years[0] !== first) { if ((years[0] - first) / (span || 1) < 0.08) years.shift(); years.unshift(first); }
  if (years[years.length - 1] !== last) { if ((last - years[years.length - 1]) / (span || 1) < 0.08) years.pop(); years.push(last); }
  return years;
}

/**
 * Gridlines for a scale that grows: values on nested round steps (1, 2, 10, 20, 100 …), each
 * step fading in as its lines move more than `near` px apart (fully at `far` px). Returns
 * { ticks, alphaOf } for grid().
 */
export function growing(lo, hi, pxPerUnit, { near, far }) {
  const A = new Map();
  const base = 10 ** Math.floor(Math.log10(Math.max(1e-9, (hi - lo) / 60)));
  for (let s0 = base; s0 <= Math.max(hi - lo, base) * 10; s0 *= 10) {
    for (const s of [s0, s0 * 2]) {
      const a = clamp((s * pxPerUnit - near) / (far - near));
      if (a <= 0) continue;
      for (let k = Math.ceil(lo / s - 1e-9); k * s <= hi + 1e-9; k++) { const v = +(k * s).toFixed(9); A.set(v, Math.max(A.get(v) || 0, a)); }
    }
  }
  return { ticks: [...A.keys()].sort((a, b) => a - b), alphaOf: v => A.get(+v.toFixed(9)) || 0 };
}

/** Snaps a coordinate so a line of width w px falls on whole pixels (crisp hairlines). */
export const crisp = (v, w) => (Math.round(w) % 2 ? Math.floor(v) + 0.5 : Math.round(v));

/**
 * Horizontal gridlines at `ticks`, with their labels standing on the lines at the left (the
 * unit on the top one). `p` draws the lines in from the left; `y(v)` places a value.
 * `alphaOf(v)` fades single lines (a scale that is growing). The zero line is the baseline.
 */
export function grid(g, { x0, x1, y, ticks, u, p = 1, label = v => fmt(v), unit = '', alphaOf = () => 1, labels = true, baseline = true, size = 1.75 * u, right = false }) {
  const top = Math.max(...ticks.filter(v => alphaOf(v) >= 0.15));
  g.save(); const a0 = g.globalAlpha;
  for (const v of ticks) {
    const a = alphaOf(v);
    if (a <= 0) continue;
    const base = v === 0 && baseline;
    const w = Math.max(1, (base ? 0.16 : 0.1) * u), yy = crisp(y(v), w);
    g.globalAlpha = a0 * a;
    g.fillStyle = base ? C.axis : C.grid;
    g.fillRect(x0, yy - w / 2, (x1 - x0) * clamp(p), w);
    if (labels && p > 0.05) {
      const t = `${label(v)}${v === top && unit ? unit : ''}`;
      g.globalAlpha = a0 * (a * clamp(p * 3 - 0.2));
      letter(g, t, right ? x1 : x0, yy - 0.75 * u, size, { fill: C.mute, align: right ? 'right' : 'left' });
    }
  }
  g.restore();
}

/** Year (or category) ticks under the baseline at y0: short marks and their labels. */
export function xTicks(g, { x, y0, ticks, u, label = v => String(v), p = 1, size = 1.75 * u, x0 = -Infinity, x1 = Infinity, marks = true, bold = null, avoid = null }) {
  g.save(); const a0 = g.globalAlpha;
  for (const v of ticks) {
    const xx = x(v);
    const a = clamp(p * 3 - 0.2);
    if (a <= 0) continue;
    g.globalAlpha = a0 * a;
    const w = Math.max(1, 0.12 * u);
    if (marks) { g.fillStyle = C.axis; g.fillRect(crisp(xx, w) - w / 2, y0, w, 0.9 * u); }
    const t = label(v), tw = measure(t, size, { weight: bold === v ? 600 : 400 });
    const cx = clamp(xx, x0 + tw / 2, x1 - tw / 2);
    if (avoid && cx + tw / 2 > avoid[0] && cx - tw / 2 < avoid[1]) continue;
    letter(g, t, cx, y0 + 0.9 * u + 0.6 * u + size * METRICS.sans.cap, size, { fill: bold === v ? C.ink : C.mute, weight: bold === v ? 600 : 400, align: 'center' });
  }
  g.restore();
}

/**
 * The points of a series drawn up to `p` of its x range, with the head interpolated between
 * two points, so a line draws at an even pace through time. Returns { pts, head }.
 */
export function cut(pts, p) {
  if (!pts.length) return { pts: [], head: null };
  if (p >= 1) return { pts, head: pts[pts.length - 1] };
  const xa = pts[0][0], xb = pts[pts.length - 1][0], X = lerp(xa, xb, clamp(p));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    if (bx <= X) { out.push(pts[i]); continue; }
    const f = (X - ax) / ((bx - ax) || 1);
    out.push([X, lerp(ay, by, f)]);
    break;
  }
  return { pts: out, head: out[out.length - 1] };
}
/** The y of a polyline at x (its first or last point beyond its ends). */
export function yAt(pts, x) {
  if (!pts.length) return 0;
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return lerp(ay, by, (x - ax) / ((bx - ax) || 1)); }
  return pts[pts.length - 1][1];
}

/** Strokes a polyline; `halo` lays a paper-coloured line under it to part it from the lines behind. */
export function stroke(g, pts, { width = 2, color = C.ink, halo = null, haloW = 0, alpha = 1, dash = null } = {}) {
  if (pts.length < 2) return;
  g.save(); const a0 = g.globalAlpha;
  g.lineJoin = 'round'; g.lineCap = 'round';
  const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  if (halo) { path(); g.strokeStyle = halo; g.lineWidth = width + 2 * haloW; g.globalAlpha = a0 * alpha; g.stroke(); }
  if (dash) g.setLineDash(dash);
  path(); g.strokeStyle = color; g.lineWidth = width; g.globalAlpha = a0 * alpha; g.stroke();
  g.restore();
}
/**
 * A faint wash of `color` between a line and the baseline y0, fading out towards the baseline:
 * gives the line the story is about its weight without hiding what lies under it.
 */
export function wash(g, pts, y0, { color = C.highlight, alpha = 0.14 } = {}) {
  if (pts.length < 2) return;
  const top = Math.min(...pts.map(p => p[1]));
  const grad = g.createLinearGradient(0, top, 0, y0);
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).join(',');
  grad.addColorStop(0, `rgba(${rgb},${alpha})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.save(); const a0 = g.globalAlpha;
  g.beginPath();
  g.moveTo(pts[0][0], y0);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.lineTo(pts[pts.length - 1][0], y0);
  g.closePath();
  g.fillStyle = grad; g.fill();
  g.restore();
}

/** A dot with a paper ring round it. */
export function dot(g, x, y, r, { fill = C.ink, ring = C.paper, ringW = r * 0.45, alpha = 1 } = {}) {
  if (r <= 0) return;
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha;
  if (ring) { g.fillStyle = ring; g.beginPath(); g.arc(x, y, r + ringW, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.restore();
}
/** A ring that widens and fades from a point, once every `period` seconds (pure function of time). */
export function pulse(g, x, y, t, { r0, r1, color = C.highlight, width = 1, period = 2.4, alpha = 0.6 } = {}) {
  const ph = ((t % period) + period) % period / period;
  const a = alpha * (1 - ph) * clamp(ph * 8);
  if (a <= 0.01) return;
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * a; g.strokeStyle = color; g.lineWidth = width;
  g.beginPath(); g.arc(x, y, lerp(r0, r1, E.out(ph)), 0, Math.PI * 2); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------- notes

/** The size and lines of a note: its key (a year, a name) on the first line in the strong weight. */
export function noteText(key, text, size, maxW) {
  const lines = [];
  if (key) lines.push({ t: key, strong: true });
  for (const l of wrap(text, size, maxW)) lines.push({ t: l, strong: false });
  const w = Math.max(0, ...lines.map(l => measure(l.t, size, { weight: l.strong ? 600 : 400 })));
  return { lines, w, size, pitch: size * 1.28 };
}
const boxOf = (n, x, top, align, u) => {
  const h = n.size * METRICS.sans.cap + (n.lines.length - 1) * n.pitch + n.size * 0.28;
  const bx = align === 'right' ? x - 0.9 * u - n.w : x + 0.9 * u;
  return [bx, top, n.w, h];
};
const hits = (a, b, m = 0) => a[0] - m < b[0] + b[2] && a[0] + a[2] + m > b[0] && a[1] - m < b[1] + b[3] && a[1] + a[3] + m > b[1];
function segHitsBox(ax, ay, bx, by, [x, y, w, h]) {
  // a segment against a box: sample along it (the lines are short against a note)
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
  for (let i = 0; i <= n; i++) { const t = i / n, px = ax + (bx - ax) * t, py = ay + (by - ay) * t; if (px > x && px < x + w && py > y && py < y + h) return true; }
  return false;
}

/**
 * Places notes beside the data: each on a pole that rises (or drops) from its point, its words
 * beside the pole's end, to the right of it or, near the right edge, to the left. Tries the
 * shortest pole that keeps the words off the given lines, the other notes and `keep` boxes and
 * inside `bounds`. Each note: { x, y, text: noteText(), prefer: 'up' | 'down' }.
 */
export function placeNotes(notes, { lines = [], keep = [], bounds, u, lens = [5, 7.5, 10, 13, 16, 20] }) {
  const placed = [];
  const out = notes.map(n => {
    let best = null;
    for (const len of lens) {
      for (const dir of n.prefer === 'down' ? ['down', 'up'] : ['up', 'down']) {
        for (const align of ['left', 'right']) {
          const L = len * u, gap = 1.3 * u, T = n.text;
          const h = T.size * METRICS.sans.cap + (T.lines.length - 1) * T.pitch + T.size * 0.28;
          const tip = dir === 'up' ? n.y - gap - L : n.y + gap + L;
          const top = dir === 'up' ? tip : tip - h;
          const box = boxOf(T, n.x, top, align, u);
          let bad = 0;
          if (box[0] < bounds[0] || box[1] < bounds[1] || box[0] + box[2] > bounds[2] || box[1] + box[3] > bounds[3]) bad += 50;
          for (const pl of lines) for (let i = 1; i < pl.length; i++) if (segHitsBox(pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1], [box[0] - 0.6 * u, box[1] - 0.6 * u, box[2] + 1.2 * u, box[3] + 1.2 * u])) { bad += 3; break; }
          for (const b of [...placed, ...keep]) if (hits(box, b, 0.9 * u)) bad += 20;
          const score = bad * 100 + len + (dir !== (n.prefer || 'up') ? 2.5 : 0) + (align === 'right' ? 1.2 : 0);
          if (!best || score < best.score) best = { score, dir, align, len: L, gap, tip, top, box, h };
        }
      }
      if (best && best.score < 100) break;
    }
    placed.push(best.box);
    return { ...n, ...best };
  });
  return out;
}

/**
 * Draws a placed note at progress p: the ring on the point, the pole growing out of it, then
 * the words. `color` is the ring's and the key's colour.
 */
export function drawNote(g, n, p, { u, color = C.ink, ring = true } = {}) {
  if (p <= 0) return;
  const pole = E.out(clamp(p / 0.55)), words = E.out(clamp((p - 0.35) / 0.65));
  const T = n.text, w = Math.max(1, 0.12 * u);
  g.save(); const a0 = g.globalAlpha;
  if (ring) {
    g.globalAlpha = a0 * clamp(p * 4);
    g.strokeStyle = color; g.lineWidth = Math.max(1, 0.16 * u);
    g.beginPath(); g.arc(n.x, n.y, 0.95 * u * (0.6 + 0.4 * E.out(clamp(p * 3))), 0, Math.PI * 2); g.stroke();
    g.globalAlpha = a0;
  }
  const sgn = n.dir === 'up' ? -1 : 1, y0 = n.y + sgn * n.gap, y1 = lerp(y0, n.tip, pole);
  g.fillStyle = C.axis;
  const xx = crisp(n.x, w);
  g.fillRect(xx - w / 2, Math.min(y0, y1), w, Math.abs(y1 - y0));
  if (words > 0) {
    g.globalAlpha = a0 * words;
    const dx = (1 - words) * 1.2 * u * (n.align === 'right' ? 1 : -1);
    T.lines.forEach((l, i) => {
      const by = n.top + T.size * METRICS.sans.cap + i * T.pitch;
      letter(g, l.t, (n.align === 'right' ? n.box[0] + n.box[2] : n.box[0]) + dx, by, T.size, { weight: l.strong ? 600 : 400, fill: l.strong ? color : C.text, align: n.align === 'right' ? 'right' : 'left', halo: C.paper, haloW: 0.5 * u });
    });
  }
  g.restore();
}

/** Spreads labels (each { y, h }) apart vertically so none overlaps, keeping them near their y. */
export function spread(items, gap, lo = -Infinity, hi = Infinity) {
  const s = items.map((it, i) => ({ i, y: it.y, h: it.h })).sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let k = 1; k < s.length; k++) {
      const a = s[k - 1], b = s[k], need = (a.h + b.h) / 2 + gap - (b.y - a.y);
      if (need > 0.01) { a.y -= need / 2; b.y += need / 2; moved = true; }
    }
    for (const it of s) it.y = clamp(it.y, lo + it.h / 2, hi - it.h / 2);
    if (!moved) break;
  }
  const out = [];
  for (const it of s) out[it.i] = it.y;
  return out;
}
