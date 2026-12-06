/**
 * pictogram rows: quantities counted in signs, the way an Isotype chart counts them. One sign
 * stands for a fixed amount; a larger amount is more signs in a row, never a bigger sign; what is
 * left over is a sign cut off on its right side. Signs arrive one by one on the beat's sixteenths,
 * each rising out of its own slot from the ground line.
 */
import { draw } from './signs.js';
import { snap, clamp01 } from './kit.js';

/**
 * Slots for n signs (a float: the last may be a part) in rows of `per`, from (x, y) = the ground
 * centre of the first sign, `dx` apart in a row and `dy` between rows. Returns [{x, y, f}], f = the
 * part of the sign that is shown (1, or the rest for the last).
 */
export function slots(n, per, x, y, dx, dy) {
  const out = [], whole = Math.floor(n + 1e-9), rest = n - whole;
  const total = whole + (rest > .02 ? 1 : 0);
  for (let i = 0; i < total; i++) {
    out.push({ x: x + (i % per) * dx, y: y + Math.floor(i / per) * dy, f: i < whole ? 1 : rest });
  }
  return out;
}

/**
 * Draws signs in slots. `at(i)` is the time sign i arrives (seconds), `len` how long it takes to rise;
 * `color(i)` its colour. `size` is the sign box height (px). Options go to draw() (t, beat, cut …).
 */
export function drawSlots(ctx, name, list, t, { size, at = () => 0, len = .2, color = () => '#fff', ...o } = {}) {
  list.forEach((s, i) => {
    const p = snap(clamp01((t - at(i)) / len));
    if (p <= 0) return;
    const nm = typeof name === 'function' ? name(i) : name;
    ctx.save();
    ctx.beginPath();
    // the slot: the sign's box, cut on the right for a part; it rises out of its ground line
    ctx.rect(s.x - size * .55, s.y - size * 1.2, size * (s.f < 1 ? s.f + .05 : 1.1), size * 1.22);
    ctx.clip();
    draw(ctx, nm, s.x, s.y + (1 - Math.min(1, p)) * size * 1.05 - Math.max(0, p - 1) * size * .4, size, { ...o, color: color(i) });
    ctx.restore();
  });
}

/**
 * Lays out n signs of a name in a box (px) as an Isotype block: rows of k signs (5 or 10 preferred,
 * so they can be counted at a glance), as large as fits, never above `max` px. Returns
 * {size, k, dx, dy, slots: [{x, y, f}]}, the slots' x the sign's centre and y its ground line,
 * the block set flush left and top in the box.
 */
export function block(n, name, box, max, wOf) {
  const w = wOf(name) + .2, total = Math.ceil(n - 1e-9);
  let best = null;
  for (const kk of new Set([10, 5, 4, 6, 8, 12, 3, 15, 20, 2, 25, 1].map(k => Math.min(k, Math.max(1, total))))) {
    const r = Math.ceil(total / kk), size = Math.min(max, box.w / (kk * w), box.h / (r * 1.3));
    const score = size * (kk === 10 ? 1.25 : kk % 5 === 0 ? 1.1 : 1);
    if (!best || score > best.score) best = { size, k: kk, score };
  }
  const { size, k } = best, dx = size * w, dy = size * 1.3;
  return { size, k, dx, dy, slots: slots(n, k, box.x + dx / 2, box.y + size * 1.1, dx, dy) };
}
