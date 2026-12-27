// Felt-marker ink, drawn in screen pixels so its weight stays the same at every zoom: circles
// stamped every 1.6 px with a width that wobbles and ends that taper, and beside them a dry pass
// that drops out, like a marker running out. Three jitter seeds take turns every 8 frames.
import { clamp, noise, rnd } from './util.js';

const STEP = 1.6;

function measure(pts) {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return len;
}

/**
 * One marker stroke along a polyline in screen pixels.
 *   p      0..1: how much of it is drawn (reveal it along its own path over 8 to 15 frames)
 *   width  5 to 6 for lines, more for a heavy mark
 *   slot   the boil slot (boilSlot(frame)); the stroke has three versions of itself
 *   dash   [on, off] in px, e.g. [27, 19]
 */
export function stroke(ctx, pts, { width = 5.5, p = 1, seed = 'ink', slot = 0, color = '#1D1C20', dash = null, taper = true, dry = true } = {}) {
  if (p <= 0 || pts.length < 2) return;
  const len = measure(pts), total = len[len.length - 1], end = total * clamp(p);
  if (total < .5) return;
  const v = `${seed}/${((slot % 3) + 3) % 3}`;
  const period = dash ? dash[0] + dash[1] : 0;
  ctx.fillStyle = color;
  ctx.beginPath();
  let k = 1;
  for (let s = 0; s <= end; s += STEP) {
    while (k < len.length - 1 && len[k] < s) k++;
    const a = pts[k - 1], b = pts[k], t = (s - len[k - 1]) / (len[k] - len[k - 1] || 1);
    const tx = (b[0] - a[0]) / (len[k] - len[k - 1] || 1), ty = (b[1] - a[1]) / (len[k] - len[k - 1] || 1);
    let x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    // The hand is never the same twice: a slow drift across the line, different in each of the three versions.
    const drift = noise(v + 'j', s / 70) * 1.3;
    x += -ty * drift; y += tx * drift;
    let r = (width / 2) * (1 + noise(v + 'w', s / 34) * .15);
    if (taper) r *= Math.min(1, .5 + s / 16, .55 + (total - s) / 20);
    if (dash) {
      const d = s % period;
      if (d > dash[0]) continue;
      r *= Math.min(1, .6 + d / 5, .6 + (dash[0] - d) / 5);
    }
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
    if (dry && noise(v + 'd', s / 7) > -.3) {
      // The dry pass: a thin second line at the edge of the tip, with dropouts.
      const side = noise(v + 's', s / 120) > 0 ? 1 : -1, o = width * .56 * side, rr = width * .16;
      ctx.moveTo(x - ty * o + rr, y + tx * o); ctx.arc(x - ty * o, y + tx * o, rr, 0, 6.2832);
    }
  }
  ctx.fill();
}

/** An arrow: the shaft is revealed first, the head in the last part of `p`. Head 26 px at ±.48 rad. */
export function arrow(ctx, pts, opts = {}) {
  const { p = 1, head = 26 } = opts;
  const shaft = clamp(p / .82);
  stroke(ctx, pts, { ...opts, p: shaft });
  if (p <= .82) return;
  const n = pts.length, tip = pts[n - 1];
  let i = n - 2;
  while (i > 0 && Math.hypot(tip[0] - pts[i][0], tip[1] - pts[i][1]) < 14) i--;
  const a = Math.atan2(tip[1] - pts[i][1], tip[0] - pts[i][0]), hp = clamp((p - .82) / .18);
  for (const side of [-1, 1]) {
    const b = a + Math.PI + side * .48;
    stroke(ctx, [tip, [tip[0] + Math.cos(b) * head, tip[1] + Math.sin(b) * head]], { ...opts, p: hp, dash: null, seed: (opts.seed || 'ink') + side, taper: false });
  }
}

/** A loop drawn by hand around a point: it starts a little outside and overlaps its own beginning. */
export function ringPoints([x, y], rx, ry = rx, seed = 'ring', turn = -.6) {
  const pts = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72, a = turn + t * Math.PI * 2 * 1.1, k = 1.06 - t * .1 + noise(seed, t * 5) * .035;
    pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
  }
  return pts;
}

/** An X: two strokes, the second after the first. `size` is the length of an arm from the middle. */
export function cross(ctx, [x, y], opts = {}) {
  const { p = 1, size = 20, seed = 'x' } = opts;
  const j = i => (rnd(seed, i) - .5) * size * .3;
  stroke(ctx, [[x - size + j(0), y - size + j(1)], [x + size + j(2), y + size + j(3)]], { ...opts, p: clamp(p * 2), seed: seed + 'a' });
  stroke(ctx, [[x + size + j(4), y - size + j(5)], [x - size + j(6), y + size + j(7)]], { ...opts, p: clamp(p * 2 - 1), seed: seed + 'b' });
}

/** Short ticks flying off a point: the mark of something landing. */
export function splash(ctx, [x, y], opts = {}) {
  const { p = 1, r0 = 54, r1 = 86, count = 6, seed = 'splash', from = -2.6, to = -.5 } = opts;
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * (i + .5 + (rnd(seed, i) - .5) * .5)) / count, l = r1 - r0 * (.2 * rnd(seed, i + 20));
    stroke(ctx, [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * l, y + Math.sin(a) * l]], { ...opts, p, seed: seed + i, width: (opts.width || 5.5) * .9 });
  }
}

/** A yellow highlighter over paper: one wide band, multiplied, with uneven edges and slanted ends. */
export function highlighter(ctx, [x0, y0], [x1, y1], { p = 1, width = 30, color = '#EDBD2E', seed = 'hl' } = {}) {
  if (p <= 0) return;
  const xe = x0 + (x1 - x0) * clamp(p), ye = y0 + (y1 - y0) * clamp(p);
  const d = Math.hypot(xe - x0, ye - y0) || 1, tx = (xe - x0) / d, ty = (ye - y0) / d, n = Math.max(2, Math.round(d / 18));
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = .92;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = (d * i) / n, h = width / 2 + noise(seed + 't', i * .7) * 2.2, lean = i === 0 ? -5 : i === n ? 5 : 0;
    ctx.lineTo(x0 + tx * (s + lean) + ty * h, y0 + ty * (s + lean) - tx * h);
  }
  for (let i = n; i >= 0; i--) {
    const s = (d * i) / n, h = width / 2 + noise(seed + 'b', i * .7) * 2.2, lean = i === 0 ? 5 : i === n ? -5 : 0;
    ctx.lineTo(x0 + tx * (s + lean) - ty * h, y0 + ty * (s + lean) + tx * h);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
