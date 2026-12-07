/**
 * briefing-board print: what is printed on the sheets and cards on the board, drawn in the sheet's
 * own millimetres (each function returns a painter for board.js `drawItem`).
 *
 * - `paintDrawing(o)`: a technical drawing of an option on A4 landscape in first-angle projection
 *   at 1:5: front, top and side views from the same geometry the photographs are taken of
 *   (study.js), visible edges 0.5 mm, hidden ones dashed, centre lines dash-dot, dimensions taken
 *   from the part, a title block and zone marks;
 * - `paintLoad(study)`, `paintSpectrum(study)`: test plots (force over deflection to the break;
 *   the response over frequency with the fan's band);
 * - `paintTable(study)` with `tableCells`: the scoring table, its cells left empty for the marker;
 * - `bars()`: a printed bar chart, its values kept clear of the requirement the marker draws;
 * - `paintCard(o)`, `paintCover()`, `paintReport()` with `reportBreak`, `paintStep()`,
 *   `paintPlain()`, `paintSchedule()`, `paintSticky()`, `elevation()`: cards and sheets that carry
 *   type (some of it Studio-editable in #world);
 * - `say(key)`: the few words the forms print round what a block shows, in German or English.
 *
 * Print is black, one grey and the three option colours; line weights follow drawing practice.
 */
import { FONT, clamp } from './kit.js';
import { consoleOf, viewOf, loadCurve, breakOf, response, de } from './study.js';

export const INK = '#1e2227', GREY = '#6a7178', RULE = 'rgba(30,34,39,0.22)';
const TAU = Math.PI * 2;

/**
 * The words the forms print round what a block shows (the table's heads, the step card's box, the
 * decision's line), in the language of the page (<html lang>): German or English. Everything else
 * printed on the wall belongs to the default study and is German, like the film's default language.
 */
const WORDS = {
  de: { criterion: 'Kriterium', weight: 'Gewicht', total: 'Summe', done: 'erledigt', option: 'VARIANTE', decision: 'ENTSCHEIDUNG', signed: 'Freigabe', approved: 'freigegeben', scale: 'Punkte 1 (schlecht) bis 5 (sehr gut), gewichtet' },
  en: { criterion: 'Criterion', weight: 'Weight', total: 'Total', done: 'done', option: 'OPTION', decision: 'DECISION', signed: 'Approved', approved: 'approved', scale: 'Points from 1 (poor) to 5 (very good), weighted' },
};
export const say = key => (WORDS[String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase()] || WORDS.en)[key];

// ---------------------------------------------------------------- small helpers

export function text(g, s, x, y, size, { weight = 400, color = INK, align = 'left', base = 'alphabetic', font = FONT.print, track = 0 } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  if (track) { try { g.letterSpacing = `${track}px`; } catch (e) { /* older canvas */ } }
  g.fillText(s, x, y);
  if (track) { try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ } }
}

const poly = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };

function arrowHead(g, x, y, a, l = 2.6, w = 0.9) {
  g.beginPath(); g.moveTo(x, y);
  g.lineTo(x - Math.cos(a) * l - Math.sin(a) * w, y - Math.sin(a) * l + Math.cos(a) * w);
  g.lineTo(x - Math.cos(a) * l + Math.sin(a) * w, y - Math.sin(a) * l - Math.cos(a) * w);
  g.closePath(); g.fill();
}

/** A dimension between (x0, y0) and (x1, y1) on paper, set off by `off` mm (left of its way), value text. */
function dim(g, x0, y0, x1, y1, off, value, { size = 2.6, ext = true } = {}) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
  const a0 = [x0 + nx * off, y0 + ny * off], a1 = [x1 + nx * off, y1 + ny * off];
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 0.18;
  if (ext) {
    const s = Math.sign(off) || 1;
    g.beginPath();
    g.moveTo(x0 + nx * s * 1, y0 + ny * s * 1); g.lineTo(a0[0] + nx * s * 1.6, a0[1] + ny * s * 1.6);
    g.moveTo(x1 + nx * s * 1, y1 + ny * s * 1); g.lineTo(a1[0] + nx * s * 1.6, a1[1] + ny * s * 1.6);
    g.stroke();
  }
  g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke();
  const a = Math.atan2(dy, dx);
  arrowHead(g, a1[0], a1[1], a); arrowHead(g, a0[0], a0[1], a + Math.PI);
  g.save();
  g.translate((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2);
  let r = a; if (r > Math.PI / 2 + 0.01 || r < -Math.PI / 2 - 0.01) r += Math.PI;
  g.rotate(r);
  text(g, value, 0, -0.7, size, { font: FONT.mono, align: 'center', base: 'bottom' });
  g.restore();
}

function centreLine(g, x0, y0, x1, y1) {
  g.save(); g.strokeStyle = INK; g.lineWidth = 0.15; g.setLineDash([6, 1.2, 0.8, 1.2]);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- the technical drawing

/** The option's letter in a ring, in its colour (the tag every sheet of an option carries). */
export function letterTag(g, x, y, r, o) {
  g.fillStyle = o.color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  text(g, o.key, x, y + r * 0.06, r * 1.25, { weight: 800, color: '#ffffff', align: 'center', base: 'middle' });
}

/**
 * The drawing of option o on A4 landscape (297 × 210): three views at 1:5 in first-angle
 * projection, dimensions from the part, centre lines, a title block, zone marks and the option's tag.
 */
export function paintDrawing(o, { date = '03.03.' } = {}) {
  const C = consoleOf(o.kind), s = 0.2;
  return g => {
    // the frame, the filing margin and the zones
    g.strokeStyle = INK; g.lineWidth = 0.5; g.strokeRect(20, 10, 267, 190);
    g.lineWidth = 0.18;
    for (let i = 1; i < 6; i++) { const x = 20 + (267 * i) / 6; g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 7); g.moveTo(x, 200); g.lineTo(x, 203); g.stroke(); }
    for (let i = 1; i < 4; i++) { const y = 10 + (190 * i) / 4; g.beginPath(); g.moveTo(20, y); g.lineTo(17, y); g.moveTo(287, y); g.lineTo(290, y); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = 20 + (267 * (i + 0.5)) / 6; text(g, String(i + 1), x, 8.7, 1.9, { font: FONT.mono, color: GREY, align: 'center' }); text(g, String(i + 1), x, 205.2, 1.9, { font: FONT.mono, color: GREY, align: 'center' }); }
    for (let i = 0; i < 4; i++) { const y = 10 + (190 * (i + 0.5)) / 4; text(g, 'ABCD'[i], 18.4, y + 0.7, 1.9, { font: FONT.mono, color: GREY, align: 'center' }); text(g, 'ABCD'[i], 288.6, y + 0.7, 1.9, { font: FONT.mono, color: GREY, align: 'center' }); }
    // where the views sit: the front view's origin (the wall at the foot of the plate)
    const FX = 48, FY = 104, TY = 128, SX = 196;
    const P = (view, [u, v]) => (view === 'front' ? [FX + u * s, FY - v * s] : view === 'top' ? [FX + u * s, TY + v * s] : [SX + u * s, FY - v * s]);
    const order = { front: ['wall', 'web', 'top', 'brace', 'rim', 'foot', 'truss'], top: ['top'], side: ['wall'] };
    for (const view of ['front', 'top', 'side']) {
      for (const part of C.parts) {
        const V = viewOf(part, view), visible = view === 'front' || order[view].includes(part.role);
        g.save();
        g.strokeStyle = INK; g.lineWidth = visible ? 0.5 : 0.22; g.lineJoin = 'round';
        if (!visible) g.setLineDash([1.6, 0.9]);
        poly(g, V.outer.map(p => P(view, p))); g.stroke();
        for (const h of visible ? V.holes : []) { poly(g, h.map(p => P(view, p))); g.stroke(); }
        g.restore();
      }
    }
    // centre lines through the slots (top view) and the wall holes (side view)
    for (const x of C.slots) { const [a, b] = P('top', [x, -C.W / 2 - 6]), [, d] = P('top', [x, C.W / 2 + 6]); centreLine(g, a, b, a, d); }
    { const [a, b] = P('top', [-6, 0]), [c] = P('top', [C.L + 6, 0]); centreLine(g, a, b, c, b); }
    for (const y of C.holes) { const [a, b] = P('side', [-C.W / 2 - 6, y]), [c] = P('side', [C.W / 2 + 6, y]); centreLine(g, a, b, c, b); }
    { const [a, b] = P('side', [0, -6]), [, d] = P('side', [0, C.H + 6]); centreLine(g, a, b, a, d); }
    // dimensions, from the part
    {
      const [x0, y0] = P('front', [0, C.H]), [x1] = P('front', [C.L, C.H]);
      dim(g, x0, y0, x1, y0, -7, String(C.L));
      const [, yb] = P('front', [0, 0]);
      dim(g, x0, yb, x0, y0, -9, String(C.H));
      const [, ty0] = P('top', [0, C.W / 2]);
      let prev = 0;
      C.slots.forEach((x, i) => { const [tx] = P('top', [x, 0]); dim(g, P('top', [prev, 0])[0], ty0, tx, ty0, 6, String(x - prev)); prev = x; });
      const [sx0, sy0] = P('side', [-C.W / 2, 0]), [sx1] = P('side', [C.W / 2, 0]);
      dim(g, sx0, sy0, sx1, sy0, 6, String(C.W));
      const [hx, hy0] = P('side', [C.W / 2, C.holes[0]]), [, hy1] = P('side', [C.W / 2, C.holes[1]]);
      dim(g, hx, hy1, hx, hy0, -7, String(C.holes[1] - C.holes[0]));
      const [, hb] = P('side', [C.W / 2, 0]);
      dim(g, hx, hb, hx, hy0, 7, String(C.holes[0]));
      // the hole and the slot called out
      const [cx, cy] = P('side', [0, C.holes[1]]);
      g.strokeStyle = INK; g.lineWidth = 0.18; g.beginPath(); g.moveTo(cx + 1, cy - 1); g.lineTo(cx + 16, cy - 10); g.lineTo(cx + 30, cy - 10); g.stroke();
      text(g, `2× ⌀${C.hole}`, cx + 17, cy - 11, 2.6, { font: FONT.mono });
      const [qx, qy] = P('top', [C.slots[1], 0]);
      g.beginPath(); g.moveTo(qx + 2, qy - 1); g.lineTo(qx + 12, qy - 11); g.lineTo(qx + 44, qy - 11); g.stroke();
      text(g, `2× Langloch ${C.slot[0]}×${C.slot[1]}`, qx + 13, qy - 12, 2.6, { font: FONT.mono });
    }
    // view names
    text(g, 'Vorderansicht', FX, 30, 2.6, { color: GREY });
    text(g, 'Draufsicht', FX, TY + C.W * s / 2 + 17, 2.6, { color: GREY });
    text(g, 'Seitenansicht von links', SX - C.W * s / 2 - 4, 30, 2.6, { color: GREY });
    // the projection symbol (first angle) and the title block
    titleBlock(g, o, C, date);
    // the option's tag
    letterTag(g, 274, 24, 8, o);
  };
}

function titleBlock(g, o, C, date) {
  const x0 = 117, y0 = 166, x1 = 287, y1 = 200, rows = [y0, y0 + 9, y0 + 17.5, y0 + 26, y1];
  g.fillStyle = '#ffffff'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = INK; g.lineWidth = 0.5; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.lineWidth = 0.18;
  for (const y of rows.slice(1, -1)) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  const cols = [[x0 + 26], [x0 + 26, x0 + 92, x0 + 110], [x0 + 26, x0 + 46, x0 + 60, x0 + 74, x0 + 110], [x0 + 26, x0 + 58, x0 + 74, x0 + 110, x0 + 128]];
  cols.forEach((cs, r) => { for (const x of cs) { g.beginPath(); g.moveTo(x, rows[r]); g.lineTo(x, rows[r + 1]); g.stroke(); } });
  const lab = (s, x, r) => text(g, s, x + 1.2, rows[r] + 2.6, 1.7, { color: GREY });
  const val = (s, x, r, o2 = {}) => text(g, s, x + 1.2, rows[r + 1] - 1.6, o2.size || 3, { weight: o2.weight || 500, font: o2.font || FONT.print, color: INK });
  lab('Benennung', x0, 0); val(`Wandkonsole ${o.key} · ${o.name}`, x0 + 26, 0, { size: 4, weight: 700 });
  lab('Werkstoff', x0, 1); val(o.mat, x0 + 26, 1, { size: 2.7 }); lab('Masse', x0 + 92, 1); val(`${de(o.mass)} kg`, x0 + 110, 1, { size: 2.8, font: FONT.mono });
  lab('Maßstab', x0, 2); val('1:5', x0 + 26, 2, { size: 2.8, font: FONT.mono }); lab('Blatt', x0 + 46, 2); val('1/1', x0 + 60, 2, { size: 2.8, font: FONT.mono });
  lab('Zeichnungs-Nr.', x0 + 74, 2); val(o.drawing, x0 + 110, 2, { size: 3, font: FONT.mono, weight: 700 });
  lab('Gezeichnet', x0, 3); val(`mk ${date}`, x0 + 26, 3, { size: 2.4, font: FONT.mono }); lab('Geprüft', x0 + 58, 3); val('ts', x0 + 74, 3, { size: 2.4, font: FONT.mono });
  lab('Projekt', x0 + 110, 3); val('WK-24', x0 + 128, 3, { size: 2.6, font: FONT.mono });
  // first-angle symbol: the cone's end view to the right of its side view
  const sx = x0 - 22, sy = y0 + 17;
  g.strokeStyle = INK; g.lineWidth = 0.25;
  poly(g, [[sx - 8, sy - 3], [sx - 1, sy - 5], [sx - 1, sy + 5], [sx - 8, sy + 3]]); g.stroke();
  g.beginPath(); g.arc(sx + 7, sy, 5, 0, TAU); g.stroke(); g.beginPath(); g.arc(sx + 7, sy, 3, 0, TAU); g.stroke();
  centreLine(g, sx - 10, sy, sx + 14, sy);
}

// ---------------------------------------------------------------- plots

/** Axes, grid and labels of a plot in [x0, y0, w, h] (paper mm); returns the mapping. */
function axes(g, [x0, y0, w, h], { xMax, yMin = 0, yMax, xStep, yStep, xLabel, yLabel, xFmt = v => de(v, 0), yFmt = v => de(v, 0) }) {
  const X = v => x0 + (v / xMax) * w, Y = v => y0 + h - ((v - yMin) / (yMax - yMin)) * h;
  g.strokeStyle = 'rgba(30,34,39,0.12)'; g.lineWidth = 0.15;
  g.beginPath();
  for (let v = xStep; v < xMax + 1e-6; v += xStep) { g.moveTo(X(v), y0); g.lineTo(X(v), y0 + h); }
  for (let v = yMin + yStep; v < yMax + 1e-6; v += yStep) { g.moveTo(x0, Y(v)); g.lineTo(x0 + w, Y(v)); }
  g.stroke();
  g.strokeStyle = INK; g.lineWidth = 0.35;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + h); g.lineTo(x0 + w, y0 + h); g.stroke();
  for (let v = 0; v <= xMax + 1e-6; v += xStep) { g.beginPath(); g.moveTo(X(v), y0 + h); g.lineTo(X(v), y0 + h + 1.2); g.stroke(); text(g, xFmt(v), X(v), y0 + h + 4.4, 2.6, { font: FONT.mono, align: 'center', color: GREY }); }
  for (let v = yMin; v <= yMax + 1e-6; v += yStep) { g.beginPath(); g.moveTo(x0 - 1.2, Y(v)); g.lineTo(x0, Y(v)); g.stroke(); text(g, yFmt(v), x0 - 2.2, Y(v) + 0.9, 2.6, { font: FONT.mono, align: 'right', color: GREY }); }
  text(g, xLabel, x0 + w, y0 + h + 9.6, 2.8, { align: 'right', color: INK, weight: 500 });
  g.save(); g.translate(x0 - 11.5, y0); g.rotate(-Math.PI / 2); text(g, yLabel, 0, 0, 2.8, { align: 'right', color: INK, weight: 500 }); g.restore();
  return { X, Y };
}

function sheetHead(g, w, title, sub, { tag = null } = {}) {
  text(g, title, 16, 19, 6.2, { weight: 700 });
  if (sub) text(g, sub, 16, 26, 2.9, { color: GREY });
  g.strokeStyle = INK; g.lineWidth = 0.5; g.beginPath(); g.moveTo(16, 30); g.lineTo(w - 16, 30); g.stroke();
  if (tag) text(g, tag, w - 16, 19, 2.6, { font: FONT.mono, align: 'right', color: GREY });
}

/** The load test on A4 landscape: force over deflection of every option to its break. */
export function paintLoad(study, { title = 'Kraft-Weg-Kurven · Bruchversuch', footer = 'Last an der Armspitze · Vorschub 5 mm/min · Mittel aus 3 Proben' } = {}) {
  const curves = study.options.map(o => ({ o, pts: loadCurve(o) }));
  const xMax = Math.ceil(Math.max(...curves.map(c => c.pts[c.pts.length - 1][0])) / 4) * 4;
  const yMax = Math.ceil(Math.max(...study.options.map(o => o.fail)) + 0.6);
  return (g, it) => {
    sheetHead(g, it.w, title, footer, { tag: 'Bericht 07' });
    const { X, Y } = axes(g, [30, 38, it.w - 50, it.h - 62], { xMax, yMax, xStep: 2, yStep: 1, xLabel: 'Weg s in mm', yLabel: 'Kraft F in kN', xFmt: v => (v % 4 ? '' : de(v, 0)) });
    // the service load
    g.save(); g.strokeStyle = INK; g.lineWidth = 0.3; g.setLineDash([2, 1.2]);
    g.beginPath(); g.moveTo(X(0), Y(1.5)); g.lineTo(X(xMax), Y(1.5)); g.stroke(); g.restore();
    text(g, 'Betriebslast 1,5 kN', X(xMax) - 1, Y(1.5) - 1.4, 2.5, { align: 'right', color: GREY });
    for (const { o, pts } of curves) {
      g.strokeStyle = o.color; g.lineWidth = 0.75; g.lineJoin = 'round';
      const b = breakOf(pts), i = pts.indexOf(b);
      poly(g, pts.slice(0, i + 1).map(([s, f]) => [X(s), Y(f)]), false); g.stroke();
      g.save(); g.setLineDash([1, 1]); g.lineWidth = 0.4; poly(g, pts.slice(i).map(([s, f]) => [X(s), Y(f)]), false); g.stroke(); g.restore();
      const [bx, by] = [X(b[0]), Y(b[1])];
      g.lineWidth = 0.5; g.beginPath(); g.moveTo(bx - 1.3, by - 1.3); g.lineTo(bx + 1.3, by + 1.3); g.moveTo(bx + 1.3, by - 1.3); g.lineTo(bx - 1.3, by + 1.3); g.stroke();
      text(g, `${de(o.fail)} kN`, bx + 2, by - 1.8, 2.7, { font: FONT.mono, weight: 700, color: o.color });
    }
    // legend
    study.options.forEach((o, i) => {
      const lx = X(0) + 5, ly = Y(yMax) + 5 + i * 5.2;
      g.strokeStyle = o.color; g.lineWidth = 0.9; g.beginPath(); g.moveTo(lx, ly - 0.9); g.lineTo(lx + 7, ly - 0.9); g.stroke();
      text(g, `${o.key}  ${o.name}`, lx + 9, ly, 2.7, { weight: 500 });
    });
  };
}

/** The vibration test on A4 landscape: the response of each console with the unit, and the fan's band. */
export function paintSpectrum(study, { fan = [13.5, 16.5], title = 'Schwingung mit Außengerät', footer = 'Anregung am Gerätefuß · Amplitude relativ zur Anregung' } = {}) {
  return (g, it) => {
    sheetHead(g, it.w, title, footer, { tag: 'Bericht 09' });
    const xMax = 50;
    const { X, Y } = axes(g, [30, 38, it.w - 50, it.h - 62], { xMax, yMin: -30, yMax: 20, xStep: 5, yStep: 10, xLabel: 'Frequenz f in Hz', yLabel: 'Amplitude in dB', xFmt: v => (v % 10 ? '' : de(v, 0)) });
    // the fan's band, hatched
    g.save();
    g.beginPath(); g.rect(X(fan[0]), Y(20), X(fan[1]) - X(fan[0]), Y(-30) - Y(20)); g.clip();
    g.strokeStyle = 'rgba(211,38,30,0.35)'; g.lineWidth = 0.25;
    for (let k = -200; k < 200; k += 2.2) { g.beginPath(); g.moveTo(X(fan[0]) + k, Y(20)); g.lineTo(X(fan[0]) + k + 140, Y(20) + 140); g.stroke(); }
    g.restore();
    text(g, 'Lüfter 900/min', X((fan[0] + fan[1]) / 2), Y(20) - 1.6, 2.5, { align: 'center', color: '#b2261e', weight: 600 });
    for (const o of study.options) {
      g.strokeStyle = o.color; g.lineWidth = 0.75; g.lineJoin = 'round';
      const pts = []; for (let i = 4; i <= xMax * 4; i++) pts.push([X(i / 4), Y(clamp(response(o, i / 4), -30, 20))]);
      poly(g, pts, false); g.stroke();
      const pk = Y(clamp(response(o, o.freq), -30, 20)), left = o.freq < fan[1];
      text(g, `${o.key} · ${de(o.freq, 0)} Hz`, X(o.freq) + (left ? -2.2 : 2.2), pk + 1.5, 2.6, { font: FONT.mono, weight: 700, color: o.color, align: left ? 'right' : 'left' });
    }
  };
}

// ---------------------------------------------------------------- the scoring table

/**
 * Where the scoring table's cells are on its sheet (landscape or portrait): rows of criteria,
 * columns of options, a total row. `head` is where the header row starts (the title above it is
 * set by the block).
 */
export function tableCells(study, w = 420, h = 297) {
  const portrait = h > w, x0 = 24, x1 = w - 24, head = portrait ? 96 : 72;
  const rowH = Math.min(portrait ? 40 : 27, (h - head - 30) / (study.crit.length + 1.4));
  const span = x1 - x0, cw = portrait ? [span * 0.34, span * 0.14] : [span * 0.34, span * 0.13];
  const oc = (span - cw[0] - cw[1]) / study.options.length;
  const colX = [x0, x0 + cw[0], x0 + cw[0] + cw[1]];
  const cols = study.options.map((o, i) => [colX[2] + i * oc, colX[2] + (i + 1) * oc]);
  const top = head + (portrait ? 30 : 16);
  const rows = study.crit.map((c, j) => [top + j * rowH, top + (j + 1) * rowH]);
  const total = [rows[rows.length - 1][1], rows[rows.length - 1][1] + rowH * 1.4];
  return {
    portrait, x0, x1, head, top, rowH, colX, cols, rows, total, oc,
    cell: (i, j) => [(cols[i][0] + cols[i][1]) / 2, (rows[j][0] + rows[j][1]) / 2],
    totalAt: i => [(cols[i][0] + cols[i][1]) / 2, (total[0] + total[1]) / 2],
  };
}

/**
 * The scoring table: criteria with their weights, one column per option under its tag, empty cells
 * for the marker, a total row. Its title is set by the block (type in #world); `sub` is printed.
 */
export function paintTable(study, { sub = say('scale'), tag = 'Review 12.03.' } = {}) {
  return (g, it) => {
    const T = tableCells(study, it.w, it.h), big = T.portrait ? 1.12 : 1;
    text(g, sub, T.x0, T.head - (T.portrait ? 30 : 24), 4.6, { color: GREY });
    text(g, tag, T.x1, 22, 4.2, { font: FONT.mono, align: 'right', color: GREY });
    // the header: each option's tag and name over a rule in its colour
    const ry0 = T.top;
    study.options.forEach((o, i) => {
      const [a, b] = T.cols[i], cx = (a + b) / 2;
      if (T.portrait) {
        letterTag(g, cx, T.head + 2, 9, o);
        g.font = `700 4.4px ${FONT.print}`;
        let name = o.name; while (name.length > 3 && g.measureText(name).width > b - a - 3) name = name.slice(0, -1);
        if (name !== o.name) name = `${name.slice(0, -1)}.`;
        text(g, name, cx, T.head + 19, 4.4, { weight: 700, align: 'center' });
      } else {
        letterTag(g, a + 10, T.head + 2, 7.5, o);
        g.font = `700 6.2px ${FONT.print}`;
        let name = o.name; while (name.length > 3 && g.measureText(name).width > b - a - 22) name = name.slice(0, -1);
        if (name !== o.name) name = `${name.slice(0, -1)}.`;
        text(g, name, a + 20, T.head + 4.3, 6.2, { weight: 700 });
      }
      g.fillStyle = o.color; g.fillRect(a + 2, ry0 - 2.4, b - a - 4, 1.6);
    });
    g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath(); g.moveTo(T.x0, ry0); g.lineTo(T.x1, ry0); g.stroke();
    text(g, say('criterion'), T.colX[0] + 1, ry0 - 4, 4.2, { weight: 600, color: GREY });
    text(g, say('weight'), T.colX[2] - 3, ry0 - 4, 4.2, { weight: 600, color: GREY, align: 'right' });
    // the rows
    g.lineWidth = 0.25; g.strokeStyle = RULE;
    study.crit.forEach((c, j) => {
      const [y0, y1] = T.rows[j], ym = (y0 + y1) / 2;
      g.font = `500 ${8 * big}px ${FONT.print}`;
      let name = c.name; const room = T.colX[1] - T.colX[0] - 3;
      const size = Math.max(5.5, Math.min(8 * big, (8 * big * room) / Math.max(1, g.measureText(name).width)));
      text(g, name, T.colX[0] + 1, ym + size * 0.36, size, { weight: 500 });
      text(g, `${de(c.w * 100, 0)} %`, T.colX[2] - 3, ym + 2.4 * big, 6.4 * big, { font: FONT.mono, align: 'right' });
      g.beginPath(); g.moveTo(T.x0, y1); g.lineTo(T.x1, y1); g.stroke();
    });
    // column rules
    g.beginPath();
    for (const x of [T.colX[1], T.colX[2], ...T.cols.map(c => c[1]).slice(0, -1)]) { g.moveTo(x, ry0); g.lineTo(x, T.total[1]); }
    g.stroke();
    // the total row
    g.strokeStyle = INK; g.lineWidth = 0.8; g.beginPath(); g.moveTo(T.x0, T.total[0]); g.lineTo(T.x1, T.total[0]); g.stroke();
    g.lineWidth = 0.4; g.beginPath(); g.moveTo(T.x0, T.total[1]); g.lineTo(T.x1, T.total[1]); g.stroke();
    const tm = (T.total[0] + T.total[1]) / 2;
    text(g, say('total'), T.colX[0] + 1, tm + 3 * big, 8.4 * big, { weight: 800 });
    text(g, '100 %', T.colX[2] - 3, tm + 2.4 * big, 6.4 * big, { font: FONT.mono, align: 'right', weight: 700 });
  };
}

/**
 * A printed bar chart of one value per option (A3, either way up): bars in the options' colours,
 * the value over each bar, the name under it, a scale with nice steps. No requirement line: the
 * marker draws that. Returns the painter and the geometry ({x0, x1, y0, y1, yOf, bar(i), vmax}).
 */
export function bars({ labels, values, colors, unit = '', decimals = 1, limit = null, margin = 0 }, w, h) {
  const portrait = h > w, n = values.length;
  const x0 = portrait ? 46 : 52, x1 = w - 24 - margin, y0 = portrait ? 104 : 82, y1 = h - (portrait ? 46 : 40);
  const top = Math.max(...values, limit ?? 0) * 1.12 || 1;
  const step = [1, 2, 2.5, 5].map(m => m * 10 ** Math.floor(Math.log10(top / 4))).concat([10 * 10 ** Math.floor(Math.log10(top / 4))]).find(st => top / st <= 6) || top / 5;
  const vmax = Math.ceil(top / step) * step;
  const yOf = v => y1 - (v / vmax) * (y1 - y0);
  const slot = (x1 - x0) / n, bw = Math.min(slot * 0.56, portrait ? 66 : 74);
  const bar = i => { const cx = x0 + slot * (i + 0.5); return { x: cx - bw / 2, w: bw, cx, top: yOf(values[i]), bottom: y1 }; };
  // where each value is printed: over its bar, unless the marker's requirement line would run
  // through it; then inside the bar's top in white, or over the line if the bar is too short
  const vs = portrait ? 9 : 8, ly = limit == null ? null : yOf(limit);
  const labelAt = i => {
    const B = bar(i);
    let y = B.top - 3, inside = false;
    if (ly != null && y + 2 > ly - 3 && y - vs * 0.75 < ly + 3) {
      if (B.bottom - B.top > vs * 2.4) { y = B.top + vs + 2.5; inside = true; } else y = ly - 4.5;
    }
    return { x: B.cx, y, size: vs, inside };
  };
  const paint = (g, it) => {
    g.strokeStyle = 'rgba(30,34,39,0.14)'; g.lineWidth = 0.25;
    for (let v = step; v <= vmax + 1e-9; v += step) { g.beginPath(); g.moveTo(x0, yOf(v)); g.lineTo(x1, yOf(v)); g.stroke(); }
    for (let v = 0; v <= vmax + 1e-9; v += step) text(g, de(v, step < 1 ? 1 : 0), x0 - 3, yOf(v) + 1.6, 4.4, { font: FONT.mono, color: GREY, align: 'right' });
    text(g, unit, x0 - 3, y0 - 8, 4.4, { font: FONT.mono, color: GREY, align: 'right', weight: 700 });
    g.strokeStyle = INK; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
    values.forEach((v, i) => {
      const B = bar(i), c = colors[i % colors.length];
      g.fillStyle = c; g.fillRect(B.x, B.top, B.w, B.bottom - B.top);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(B.x, B.top, B.w * 0.12, B.bottom - B.top);
      const V = labelAt(i);
      text(g, de(v, decimals), V.x, V.y, V.size, { font: FONT.mono, weight: 700, align: 'center', color: V.inside ? '#ffffff' : INK });
      const name = labels[i] || '';
      text(g, name, B.cx, y1 + (portrait ? 11 : 10), portrait ? 6.4 : 6, { weight: 700, align: 'center' });
    });
  };
  return { paint, x0, x1, y0, y1, yOf, bar, labelAt, vmax, step };
}

// ---------------------------------------------------------------- cards and sheets that carry type

/** An option's card (A6 landscape): a band in its colour with its letter, its name, what it is, key figures. */
export function paintCard(o, { rows = null } = {}) {
  const R = rows || [['Masse', `${de(o.mass)} kg`], ['Kosten', `${de(o.cost, 0)} €`], ['Bruchlast', `${de(o.fail)} kN`]];
  return (g, it) => {
    g.fillStyle = o.color; g.fillRect(0, 0, it.w, 24);
    text(g, o.key, 9, 19.5, 19, { weight: 800, color: '#ffffff' });
    text(g, say('option'), 26, 14.5, 3.4, { font: FONT.mono, weight: 700, color: 'rgba(255,255,255,0.9)', track: 0.6 });
    text(g, o.name, 9, 39, 9.4, { weight: 800 });
    text(g, o.spec, 9, 47, 3.7, { color: GREY });
    g.strokeStyle = RULE; g.lineWidth = 0.25;
    R.forEach(([k, v], i) => {
      const y = 60 + i * 13;
      g.beginPath(); g.moveTo(9, y - 7.5); g.lineTo(it.w - 9, y - 7.5); g.stroke();
      text(g, k, 9, y, 4, { color: GREY });
      text(g, v, it.w - 9, y, 4.6, { font: FONT.mono, weight: 700, align: 'right' });
    });
  };
}

/** The cover sheet (A3 landscape): a black band with what the meeting is, a footer of who is there. */
export function paintCover({ band = 'DESIGN-REVIEW', code = 'WK-24 · 12.03.', footer = 'Konstruktion · Versuch · Einkauf · Montage', options = [] } = {}) {
  return (g, it) => {
    g.fillStyle = INK; g.fillRect(0, 0, it.w, 30);
    text(g, band, 36, 20, 8.2, { font: FONT.mono, weight: 700, color: '#ffffff', track: 1.2 });
    text(g, code, it.w - 36, 19.5, 5.4, { font: FONT.mono, color: 'rgba(255,255,255,0.8)', align: 'right' });
    g.strokeStyle = RULE; g.lineWidth = 0.35; g.beginPath(); g.moveTo(22, it.h - 46); g.lineTo(it.w - 22, it.h - 46); g.stroke();
    options.forEach((o, i) => {
      const x = 22 + i * 118;
      letterTag(g, x + 8, it.h - 30, 8, o);
      text(g, o.name, x + 21, it.h - 27.5, 7.4, { weight: 700 });
    });
    text(g, footer, 22, it.h - 9, 4.4, { color: GREY });
  };
}

/** A plain sheet with a head line in small capitals and a rule (statement, decision, report). */
export function paintPlain({ head = '', tag = '', rule = true, accent = null, hx = 18 } = {}) {
  return (g, it) => {
    if (head) text(g, head, hx, 22, 5.2, { font: FONT.mono, weight: 700, track: 0.8 });
    if (tag) text(g, tag, it.w - hx, 22, 4.4, { font: FONT.mono, color: GREY, align: 'right' });
    if (rule) { g.strokeStyle = INK; g.lineWidth = 0.8; g.beginPath(); g.moveTo(18, 29); g.lineTo(it.w - 18, 29); g.stroke(); }
    if (accent) { g.fillStyle = accent; g.fillRect(hx, 27.6, 34, 2.8); }
  };
}

const reportBox = w => [30, 128, w - 48, 84];

/** Where the break is marked on a report's curve (sheet mm), for a block's arrow to start from. */
export function reportBreak(o, w = 210) {
  const pts = loadCurve(o), b = breakOf(pts), [x0, y0, bw, bh] = reportBox(w);
  const xMax = Math.ceil(pts[pts.length - 1][0] / 2) * 2, yMax = Math.ceil(o.fail + 1);
  return [x0 + (b[0] / xMax) * bw, y0 + bh - (b[1] / yMax) * bh];
}

/** A test report (A4 portrait) round a big figure: head, room for the figure (type in #world), a curve. */
export function paintReport(o, { head = 'PRÜFBERICHT 07', tag = '11.03.', rows = null, title = '' } = {}) {
  const pts = loadCurve(o), b = breakOf(pts);
  const R = rows || [['Probe', `${o.key}-1 bis ${o.key}-3`], ['Last', 'an der Armspitze'], ['Vorschub', '5 mm/min'], ['Bruch bei', `${de(b[0])} mm`]];
  return (g, it) => {
    paintPlain({ head, tag, accent: o.color })(g, it);
    if (title) wrap(g, title, 18, 50, it.w - 36, 11, { weight: 600, lh: 1.08, lines: 3 });
    // the curve, small, the break marked
    const box = reportBox(it.w);
    const xMax = Math.ceil(pts[pts.length - 1][0] / 2) * 2, yMax = Math.ceil(o.fail + 1);
    const { X, Y } = axes(g, box, { xMax, yMax, xStep: 2, yStep: 2, xLabel: 's in mm', yLabel: 'F in kN', xFmt: v => (v % 4 ? '' : de(v, 0)) });
    g.strokeStyle = o.color; g.lineWidth = 0.8; g.lineJoin = 'round';
    const i = pts.indexOf(b);
    poly(g, pts.slice(0, i + 1).map(([s, f]) => [X(s), Y(f)]), false); g.stroke();
    g.lineWidth = 0.5; const [bx, by] = [X(b[0]), Y(b[1])];
    g.beginPath(); g.moveTo(bx - 1.5, by - 1.5); g.lineTo(bx + 1.5, by + 1.5); g.moveTo(bx + 1.5, by - 1.5); g.lineTo(bx - 1.5, by + 1.5); g.stroke();
    g.strokeStyle = RULE; g.lineWidth = 0.25;
    R.forEach(([k, v], j) => {
      const y = 246 + j * 9.5;
      g.beginPath(); g.moveTo(18, y - 6.6); g.lineTo(it.w - 18, y - 6.6); g.stroke();
      text(g, k, 18, y, 3.8, { color: GREY });
      text(g, v, it.w - 18, y, 3.9, { font: FONT.mono, weight: 700, align: 'right' });
    });
  };
}

/** A step card (A5 portrait): its number, its name and note (on the card), a box for the tick. */
export function paintStep(n, name, note, { total = 6, color = INK } = {}) {
  return (g, it) => {
    text(g, String(n).padStart(2, '0'), 12, 38, 30, { font: FONT.mono, weight: 700, color });
    text(g, `/${String(total).padStart(2, '0')}`, it.w - 12, 20, 4.4, { font: FONT.mono, color: GREY, align: 'right' });
    g.strokeStyle = INK; g.lineWidth = 0.6; g.beginPath(); g.moveTo(12, 48); g.lineTo(it.w - 12, 48); g.stroke();
    wrap(g, name, 12, 64, it.w - 24, 9.6, { weight: 800, lh: 1.05, lines: 3 });
    wrap(g, note, 12, 112, it.w - 24, 5, { color: GREY, lh: 1.3, lines: 6 });
    g.strokeStyle = INK; g.lineWidth = 0.5; g.strokeRect(it.w - 30, it.h - 30, 18, 18);
    text(g, say('done'), it.w - 33, it.h - 17.5, 3.6, { color: GREY, align: 'right' });
  };
}

/** Wraps text into lines of at most w mm; returns the y after the last line. */
export function wrap(g, s, x, y, w, size, { weight = 400, color = INK, lh = 1.2, lines = 4, font = FONT.print } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  const words = String(s ?? '').split(/\s+/).filter(Boolean), out = [];
  let line = '';
  for (const word of words) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  out.slice(0, lines).forEach((l, i) => text(g, l, x, y + i * size * lh, size, { weight, color, font }));
  return y + Math.min(out.length, lines) * size * lh;
}

/** A sticky note's handwriting (for an item with a yellow `paper`): up to three lines in marker. */
export function paintSticky(note, { color = '#24262a', size = 13 } = {}) {
  return (g, it) => wrap(g, note, 7, 8 + size, it.w - 12, size, { font: FONT.hand, weight: 700, color, lh: 1.02, lines: 3 });
}

/**
 * A schedule on A4 landscape: the phases of the project as bars over calendar weeks, the weeks
 * done in grey, the current phase in ink, what is to come as outlines, and today as a red dashed line.
 */
export function paintSchedule({ head = 'TERMINPLAN', tag = 'KW 10–21', first = 10, weeks = 12, now = 7.4,
  rows = [['Entwurf', 0, 3], ['Muster', 2, 5], ['Versuch', 4, 7], ['Review', 6.6, 7.8], ['Freigabe', 7.8, 9], ['Serie', 9, 12]] } = {}) {
  return (g, it) => {
    paintPlain({ head, tag })(g, it);
    const x0 = 66, x1 = it.w - 18, cw = (x1 - x0) / weeks, top = 44, rh = (it.h - top - 26) / rows.length;
    const X = w => x0 + w * cw;
    g.strokeStyle = RULE; g.lineWidth = 0.25;
    for (let w = 0; w <= weeks; w++) { g.beginPath(); g.moveTo(X(w), top - 4); g.lineTo(X(w), top + rows.length * rh); g.stroke(); }
    for (let w = 0; w < weeks; w++) text(g, String(first + w), X(w + 0.5), top - 6, 3.4, { font: FONT.mono, color: GREY, align: 'center' });
    rows.forEach(([name, a, b], j) => {
      const y = top + j * rh, ym = y + rh / 2;
      g.strokeStyle = RULE; g.beginPath(); g.moveTo(18, y + rh); g.lineTo(x1, y + rh); g.stroke();
      text(g, name, 18, ym + 1.6, 4.6, { weight: 600 });
      const bx = X(a), bw = X(b) - bx, bh = Math.min(8, rh * 0.42);
      if (b <= now) { g.fillStyle = '#a3a9b0'; g.fillRect(bx, ym - bh / 2, bw, bh); }
      else if (a < now) { g.fillStyle = INK; g.fillRect(bx, ym - bh / 2, bw, bh); }
      else { g.strokeStyle = INK; g.lineWidth = 0.5; g.strokeRect(bx, ym - bh / 2, bw, bh); }
    });
    g.save(); g.strokeStyle = '#c8261d'; g.lineWidth = 0.6; g.setLineDash([2.2, 1.4]);
    g.beginPath(); g.moveTo(X(now), top - 3); g.lineTo(X(now), top + rows.length * rh + 3); g.stroke(); g.restore();
    text(g, 'heute', X(now) + 1.5, top + rows.length * rh + 6.5, 3.6, { color: '#c8261d', weight: 600 });
  };
}

/**
 * A part of the north elevation of the house where the unit goes (A3 landscape, 1:25): the ground
 * floor with its windows, the door and the downpipe, the plinth, the ground hatched, levels, the unit
 * on its consoles with its pipes into the wall, dimensioned; broken off above the ground floor.
 * Returns the painter and where the unit is on the sheet ([x, y, w, h] in the sheet's mm).
 */
export function elevation({ title = 'Ansicht Nord · Ausschnitt Erdgeschoss', head = 'EINBAUORT', tag = 'M 1:25', unitX = 4600, unitY = 400 } = {}) {
  const s = 1 / 25, ox = 34, gy = 252, W = 9000, top = 3450;
  const P = (x, y) => [ox + x * s, gy - y * s];
  const U = { x: unitX, y: unitY, w: 1000, h: 760 };
  const [ux, uy] = P(U.x, U.y + U.h), unit = [ux, uy, U.w * s, U.h * s];
  const paint = (g, it) => {
    paintPlain({ head, tag })(g, it);
    if (title) text(g, title, 18, 44, 7, { weight: 800 });
    g.strokeStyle = INK; g.lineJoin = 'miter';
    // the ground, hatched under its line
    g.lineWidth = 0.6; g.beginPath(); g.moveTo(22, gy); g.lineTo(it.w - 22, gy); g.stroke();
    g.save(); g.beginPath(); g.rect(22, gy, it.w - 44, 8); g.clip();
    g.lineWidth = 0.2; for (let x = 10; x < it.w + 20; x += 2.6) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x - 8, gy + 8); g.stroke(); }
    g.restore();
    // the wall, broken off at the top by a zigzag
    const [x0, y0] = P(0, top), [x1] = P(W, 0);
    g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, gy); g.moveTo(x1, y0); g.lineTo(x1, gy); g.stroke();
    g.lineWidth = 0.25; g.beginPath(); g.moveTo(x0 - 4, y0);
    const zx = (x0 + x1) / 2; g.lineTo(zx - 3, y0); g.lineTo(zx - 1, y0 - 3.5); g.lineTo(zx + 1, y0 + 3.5); g.lineTo(zx + 3, y0); g.lineTo(x1 + 4, y0); g.stroke();
    // the plinth and the slab line
    g.lineWidth = 0.25; g.beginPath(); g.moveTo(x0, gy - 300 * s); g.lineTo(x1, gy - 300 * s); g.stroke();
    g.save(); g.setLineDash([2.4, 1.2]); g.beginPath(); g.moveTo(x0, gy - 2950 * s); g.lineTo(x1, gy - 2950 * s); g.stroke(); g.restore();
    // windows and the door
    const win = (x, y, w, h) => {
      const [a, b] = P(x, y + h), ww = w * s, hh = h * s;
      g.lineWidth = 0.45; g.strokeRect(a, b, ww, hh);
      g.lineWidth = 0.2; g.strokeRect(a + 1.6, b + 1.6, ww - 3.2, hh - 3.2);
      g.beginPath(); g.moveTo(a + ww / 2, b + 1.6); g.lineTo(a + ww / 2, b + hh - 1.6); g.stroke();
      g.lineWidth = 0.45; g.beginPath(); g.moveTo(a - 1.2, b + hh + 1); g.lineTo(a + ww + 1.2, b + hh + 1); g.stroke();
    };
    win(700, 900, 1250, 1350); win(2550, 900, 1250, 1350);
    { const [a, b] = P(6600, 2250); g.lineWidth = 0.45; g.strokeRect(a, b, 1100 * s, 2250 * s); g.lineWidth = 0.2; g.strokeRect(a + 1.6, b + 1.6, 1100 * s - 3.2, 2250 * s - 1.6); g.beginPath(); g.arc(a + 1100 * s - 4, b + 1150 * s, 0.9, 0, TAU); g.stroke(); }
    // the downpipe
    { const [a, b] = P(8450, top), [, c] = P(0, 0); g.lineWidth = 0.3; g.strokeRect(a, b, 100 * s, c - b); }
    // the unit on its consoles, its fan, its pipes into the wall (hidden: dashed)
    g.fillStyle = '#ffffff'; g.fillRect(ux, uy, U.w * s, U.h * s);
    g.lineWidth = 0.5; g.strokeRect(ux, uy, U.w * s, U.h * s);
    const fx = ux + U.w * s * 0.37, fy = uy + U.h * s * 0.53, fr = U.h * s * 0.38;
    g.lineWidth = 0.35; g.beginPath(); g.arc(fx, fy, fr, 0, TAU); g.stroke();
    g.lineWidth = 0.15; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(fx, fy, fr * k / 4, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(fx - fr, fy); g.lineTo(fx + fr, fy); g.moveTo(fx, fy - fr); g.lineTo(fx, fy + fr); g.stroke();
    for (let k = 0; k < 8; k++) { const yy = uy + 6 + k * 2.4; g.beginPath(); g.moveTo(ux + U.w * s * 0.76, yy); g.lineTo(ux + U.w * s * 0.94, yy); g.stroke(); }
    for (const cx of [U.x + 170, U.x + U.w - 170]) {
      const [a, b] = P(cx, U.y), [, c] = P(0, U.y - 320);
      g.lineWidth = 0.4; poly(g, [[a - 0.6, b], [a + 0.6, b], [a + 0.6, c], [a - 0.6, c]]); g.stroke();
      g.lineWidth = 0.25; g.beginPath(); g.moveTo(a - 2, b); g.lineTo(a + 2, b); g.stroke();
    }
    g.save(); g.lineWidth = 0.35; g.setLineDash([1.4, 0.9]);
    const [pa, pb] = P(U.x + U.w, U.y + 380), [pc] = P(U.x + U.w + 260, 0), [, pd] = P(0, 2050);
    g.beginPath(); g.moveTo(pa, pb); g.lineTo(pc, pb); g.lineTo(pc, pd); g.lineTo(pc + 18, pd); g.stroke(); g.restore();
    text(g, 'Leitungen ins Haus', pc + 1.5, pd - 1.6, 2.6, { color: GREY });
    // levels
    const level = (y, label) => {
      const [a, b] = P(-520, y);
      g.lineWidth = 0.25; g.beginPath(); g.moveTo(a - 3, b); g.lineTo(x0, b); g.stroke();
      poly(g, [[a, b], [a - 1.6, b - 2.6], [a + 1.6, b - 2.6]]); g.stroke();
      text(g, label, a - 3, b - 3.4, 2.6, { font: FONT.mono });
    };
    level(0, '±0,00'); level(U.y, `+${de(U.y / 1000, 2)}`); level(U.y + U.h, `+${de((U.y + U.h) / 1000, 2)}`);
    // the place, dimensioned: from the window, to the door, above the ground
    const [wx1] = P(3800, 0), [dx0] = P(6600, 0), [ux1] = P(U.x + U.w, 0);
    dim(g, wx1, gy, ux, gy, 12, de((U.x - 3800) / 1000, 2));
    dim(g, ux1, gy, dx0, gy, 12, de((6600 - U.x - U.w) / 1000, 2));
    const [, uyb] = P(0, U.y);
    dim(g, ux - 3, gy, ux - 3, uyb, -4, de(U.y / 1000, 2));
  };
  return { paint, unit };
}
