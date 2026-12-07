/**
 * briefing-board backdrop: the rest of the wall round what a block is about.
 *
 * The board is 2600 × 1200 mm. Round a block's own sheets the backdrop fills it from a fixed plan of
 * cells (8 columns, 4 rows), each thing on it once: the options side by side along the top (their
 * drawings and photographs, their cards under them), the test plots and reports, the rig, the
 * house, the steps of the test plan in a row, a schedule, sticky notes, notes and two quick
 * sketches in marker on the enamel itself. Each is squared up in its cell with a slight turn and its holder, so
 * the wall reads as kept in order rather than piled up. Cells under the block's own sheets (`keep`,
 * wall rectangles) give way (a thing moves within its cell or is left out); kinds the block shows
 * itself (`avoid`, name prefixes) are left out; cells the camera never sees (`seen`) are skipped,
 * and their photographs are never taken.
 */
import { SIZE, paintPhoto } from './board.js';
import { item } from './wall.js';
import { studyOf } from './study.js';
import { paintDrawing, paintLoad, paintSpectrum, paintCard, paintStep, paintReport, paintSticky, paintSchedule } from './print.js';
import { ring, underline, arrow, shapes } from './marker.js';
import { photo as photoOf } from './photos.js';

export const BOARD = [2600, 1200];
const COLS = 8, ROWS = 4, X0 = 40, Y0 = 40, CW = (BOARD[0] - 2 * X0) / COLS, CH = (BOARD[1] - 2 * Y0) / ROWS;

const PLAN = [
  ['drawA', 'photoA', 'drawB', 'photoB', 'drawC', 'photoC', 'load', 'facade'],
  ['cardA', 'note1', 'cardB', 'rig', 'cardC', 'spectrum', 'sticky1', 'note2'],
  ['sketch', 'reportA', 'note3', 'step1', 'step2', 'step3', 'step4', 'sticky2'],
  ['sticky3', 'reportC', 'note4', 'schedule', 'resonance', 'note5', 'reportB', 'sticky4'],
];
const NOTES = {
  note1: { text: 'Dübel prüfen!', color: 'blue' },
  note2: { text: 'Lieferzeit 6 Wo.', color: 'black' },
  note3: { text: 'Statik freigeben', color: 'blue' },
  note4: { text: 'Muster bestellt', color: 'black' },
  note5: { text: 'Korrosion C4?', color: 'blue' },
};
const STICKY = {
  sticky1: 'Gewicht unter 2 kg?', sticky2: 'Lärm am Fuß messen', sticky3: 'Montage zu zweit', sticky4: 'Preis für die Serie anfragen',
};
const STEPS = {
  step1: [1, 'Konsole auf die Prüfwand schrauben', 'Zwei Schrauben M10, 40 Nm'],
  step2: [2, 'Last stufenweise bis zum Bruch', 'Vorschub 5 mm pro Minute'],
  step3: [3, 'Außengerät aufsetzen', 'Lüfter auf 900 Umdrehungen'],
  step4: [4, 'Schwingung messen', 'Am Gerätefuß, in drei Achsen'],
};
const REPORTS = { reportA: 'PRÜFBERICHT 06', reportB: 'PRÜFBERICHT 07', reportC: 'PRÜFBERICHT 08' };

const hit = (a, b, m = 0) => a[0] < b[0] + b[2] + m && a[0] + a[2] > b[0] - m && a[1] < b[1] + b[3] + m && a[1] + a[3] > b[1] - m;
const turn = (i, j) => (((i * 7 + j * 3) % 5) - 2) * 0.0045;
const line = (...pts) => pts;

/** A quick sketch in marker of a console on the wall with the unit on it and its load. */
function sketch(x, y, seed) {
  const k = { color: 'black', width: 2.1, seed };
  const hatch = Array.from({ length: 7 }, (_, n) => line([x + 40, y + 30 + n * 24], [x + 27, y + 43 + n * 24]));
  return [
    ...shapes([line([x + 40, y + 14], [x + 40, y + 200]), ...hatch], k),
    ...shapes([line([x + 40, y + 96], [x + 182, y + 96]), line([x + 40, y + 180], [x + 168, y + 99])], { ...k, width: 2.6, seed: seed + 3 }),
    ...shapes([line([x + 66, y + 94], [x + 66, y + 42], [x + 178, y + 42], [x + 178, y + 94])], { ...k, seed: seed + 5 }),
    ...shapes(ring(x + 104, y + 68, 17, 17, { seed: seed + 2, lap: 0.08 }), { ...k, width: 1.8 }),
    ...shapes(arrow([x + 150, y - 14], [x + 150, y + 34], { head: 11 }), { color: 'blue', width: 2.4, seed: seed + 7 }),
    { text: 'F = 1,5 kN', x: x + 162, y: y + 6, size: 22, color: 'blue', dur: 0.01 },
    { text: '450', x: x + 104, y: y + 120, size: 17, color: 'black', align: 'center', dur: 0.01 },
    ...shapes([line([x + 44, y + 108], [x + 178, y + 108])], { color: 'black', width: 1.4, seed: seed + 9 }),
  ];
}

/** A sketch in marker of why the stiffness matters: a resonance peak and the fan's speed beside it. */
function resonance(x, y, seed) {
  const k = { color: 'black', width: 2, seed };
  const peak = Array.from({ length: 41 }, (_, n) => { const u = n / 40; return [x + 24 + u * 212, y + 168 - 118 / (1 + ((u - 0.6) / 0.07) ** 2)]; });
  const dash = Array.from({ length: 7 }, (_, n) => line([x + 92, y + 38 + n * 20], [x + 92, y + 50 + n * 20]));
  return [
    ...shapes([line([x + 24, y + 22], [x + 24, y + 172], [x + 246, y + 172])], k),
    ...shapes([peak], { color: 'blue', width: 2.4, seed: seed + 2 }),
    ...shapes(dash, { color: 'red', width: 2, seed: seed + 4 }),
    { text: 'Lüfter', x: x + 92, y: y + 30, size: 18, color: 'red', align: 'center', dur: 0.01 },
    { text: 'Resonanz weit weg!', x: x + 140, y: y + 214, size: 18, color: 'blue', align: 'center', dur: 0.01 },
  ];
}

/**
 * The backdrop: items and notes (marker strokes, drawn before the block begins) round `keep`, only
 * where the camera looks (`seen`: wall rectangles), without the kinds in `avoid`. `photo(name)` takes
 * a photograph when needed.
 */
export function backdrop({ keep = [], seen = null, avoid = [], photo = photoOf, study = studyOf({}) } = {}) {
  const items = [], notes = [];
  const [A, B, C] = study.options, opt = { A, B, C };
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const kind = PLAN[j][i], x = X0 + i * CW, y = Y0 + j * CH, cell = [x, y, CW, CH];
    if (avoid.some(a => kind.startsWith(a))) continue;
    if (seen && !seen.some(v => hit(cell, v, 40))) continue;
    const rot = turn(i, j), key = kind.slice(-1);
    // a place for a w×h group in the cell, m mm clear of the block's sheets: centred if it can be,
    // else pushed to a side or a corner of the cell; null when nothing is clear
    const at = (w, h, m = 16) => {
      const mx = (CW - w) / 2, my = (CH - h) / 2, xs = [x + mx, x + 6, x + CW - w - 6], ys = [y + my, y + 6, y + CH - h - 6];
      for (const [px, py] of [[xs[0], ys[0]], [xs[0], ys[2]], [xs[0], ys[1]], [xs[2], ys[0]], [xs[1], ys[0]], [xs[2], ys[2]], [xs[1], ys[2]], [xs[2], ys[1]], [xs[1], ys[1]]]) {
        if (!keep.some(k => hit([px, py, w, h], k, m))) return [px, py];
      }
      return null;
    };
    if (kind.startsWith('draw')) {
      const [w, h] = SIZE.A4L, p = at(w, h), o = opt[key];
      if (p) items.push(item(p[0], p[1], [w, h], { rot, paint: paintDrawing(o), hold: [{ type: 'magnet', u: 20, v: 16, r: 13, c: o.color }] }));
    } else if (kind.startsWith('photo')) {
      const [w, h] = SIZE.photoL, [cw, ch] = SIZE.card, p = at(w + 14, h + 8 + ch), o = opt[key];
      if (!p) continue;
      const name = { A: 'angle', B: 'cast', C: 'lattice' }[key];
      items.push(item(p[0], p[1], [w, h], { kind: 'photo', rot: rot * 2, paint: paintPhoto(photo(name)), hold: [{ type: 'pin', u: w / 2, v: 9, c: o.color }] }));
      items.push(item(p[0] + w - cw + 14, p[1] + h + 8, [cw, ch], { kind: 'card', rot: -rot, paint: paintCard(o, { rows: [['Masse', `${o.mass.toLocaleString('de')} kg`], ['Bruchlast', `${o.fail.toLocaleString('de')} kN`]] }), hold: [{ type: 'magnet', u: cw - 12, v: 12, r: 9, c: 'white' }] }));
    } else if (kind.startsWith('card')) {
      const [w, h] = SIZE.A6L, p = at(w, h), o = opt[key];
      if (p) items.push(item(p[0], p[1], [w, h], { kind: 'card', rot, paint: paintCard(o), hold: [{ type: 'magnet', u: w - 16, v: 12, r: 10, c: 'white' }] }));
    } else if (kind === 'load' || kind === 'spectrum' || kind === 'schedule') {
      const [w, h] = SIZE.A4L, p = at(w, h);
      const paint = kind === 'load' ? paintLoad(study) : kind === 'spectrum' ? paintSpectrum(study) : paintSchedule();
      if (p) items.push(item(p[0], p[1], [w, h], { rot, paint, hold: [{ type: 'tape', u: w / 2, v: 1, len: 64, rot: -0.03, seed: i + j }] }));
    } else if (kind.startsWith('report')) {
      const [w, h] = SIZE.A4P, p = at(w, h), o = opt[key];
      if (p) items.push(item(p[0], p[1], [w, h], { rot, paint: paintReport(o, { head: REPORTS[kind], tag: '11.03.', title: `Bruchlast ${o.name}` }), hold: [{ type: 'magnet', u: w / 2, v: 14, r: 12, c: 'red' }] }));
    } else if (kind === 'rig' || kind === 'facade') {
      const [w, h] = kind === 'rig' ? SIZE.photoL : SIZE.photoXL, p = at(w, h);
      if (p) items.push(item(p[0], p[1], [w, h], { kind: 'photo', rot: rot * 2, paint: paintPhoto(photo(kind)), hold: [{ type: 'pin', u: w / 2, v: 9, c: 'red' }] }));
    } else if (STEPS[kind]) {
      const [w, h] = SIZE.A5P, p = at(w, h), st = STEPS[kind];
      if (p) items.push(item(p[0], p[1], [w, h], { rot, paint: paintStep(st[0], st[1], st[2], { total: 4 }), hold: [{ type: 'pin', u: w / 2, v: 9, c: 'yellow' }] }));
    } else if (STICKY[kind]) {
      const p = at(116, 116, 30);
      if (p) items.push(item(p[0] + 20, p[1] + 20, [76, 76], { kind: 'card', round: 0.6, paper: '#f5e17a', curl: 1, rot: rot * 3, paint: paintSticky(STICKY[kind], { color: (i + j) % 2 ? '#1f4fb8' : '#24262a' }) }));
    } else if (kind === 'sketch' || kind === 'resonance') {
      const p = at(260, 222, 60);
      if (p) notes.push(...(kind === 'sketch' ? sketch(p[0] + 10, p[1] + 16, i + j) : resonance(p[0] + 6, p[1] + 4, i + j)));
    } else if (NOTES[kind]) {
      const n = NOTES[kind], p = at(250, 150, 60);
      if (!p) continue;
      const cx = p[0] + 10, cy = p[1] + 100;
      notes.push({ text: n.text, x: cx, y: cy, size: 34, color: n.color, seed: i + j, dur: 0.01 });
      notes.push(...shapes(underline(cx, cx + 200, cy + 10), { color: n.color, width: 2.4, seed: i * 3 + j }));
      if (j % 2) notes.push(...shapes(arrow([cx + 206, cy - 42], [cx + 236, cy - 92], { bend: 10, head: 11 }), { color: n.color, width: 2.4, seed: i + 5 }));
    }
  }
  return { items, notes };
}

/** The wall rectangles a list of camera keys sees in a W×H frame. */
export function seenBy(keys, W, H) {
  return keys.map(k => {
    if (k.rect) {
      const [x, y, w, h] = k.rect, [fx, fy, fw, fh] = k.into || [0, 0, W, H], z = Math.min(fw / w, fh / h);
      const cx = x + w / 2 + (W / 2 - (fx + fw / 2)) / z, cy = y + h / 2 + (H / 2 - (fy + fh / 2)) / z;
      return [cx - W / 2 / z, cy - H / 2 / z, W / z, H / z];
    }
    return [k.x - W / 2 / k.z, k.y - H / 2 / k.z, W / k.z, H / k.z];
  });
}

export { ring };
