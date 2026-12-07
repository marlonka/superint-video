/**
 * briefing-board scoring: how the marker fills in the scoring table (shared by the verdict and the
 * outro). The points go in column by column in blue, the weighted totals in red, then the highest
 * total is ringed. Everything is placed through the sheet's pose, so it sits in the printed cells.
 */
import { plan, shapes, ring } from './marker.js';
import { tableCells } from './print.js';
import { de } from './study.js';
import { onSheet } from './wall.js';

/**
 * The strokes that fill in `table` (an item painted with paintTable for the study `st`) from `at`
 * (s): {plan, ring: [x, y, rx, ry], done}. digit, total: sizes of the handwriting in mm.
 */
export function scoring(st, table, { digit = 16, total = 17, at = 0.5 } = {}) {
  const T = tableCells(st, table.w, table.h), P = [];
  st.options.forEach((o, i) => {
    const pts = o.pts.map((p, j) => {
      const [x, y] = onSheet(table, ...T.cell(i, j));
      return { text: String(p), x, y: y + digit * 0.34, size: digit, align: 'center', color: 'blue', dur: 0.12, gap: 0.05 };
    });
    P.push(...plan(pts, at + i * 1.08));
  });
  const totals = st.options.map((o, i) => {
    const [x, y] = onSheet(table, ...T.totalAt(i));
    return { text: de(o.total, 1), x, y: y + total * 0.34, size: total, align: 'center', color: 'red', dur: 0.26, gap: 0.08 };
  });
  P.push(...plan(totals, at + 3.25));
  const [rx, ry] = onSheet(table, ...T.totalAt(st.win.i)), rr = [Math.min(T.oc * 0.44, 30), T.rowH * 0.66];
  P.push(...plan(shapes(ring(rx, ry, rr[0], rr[1], { seed: 5, lap: 0.2 }), { color: 'red', width: 3.2 }), at + 4.35, { speed: 700 }));
  return { plan: P, ring: [rx, ry, ...rr], T, done: at + 5 };
}
