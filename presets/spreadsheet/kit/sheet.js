// The sheet: an endless grid of cells seen through a spreadsheet of our own. The camera moves
// over the grid in sheet units (su: at 1080p and a zoom of 1, one su is one pixel); the chrome
// (formula bar, column letters, row numbers, tabs and status) stays put in the frame and follows
// the camera, as it does in a real spreadsheet. Cells take fills, words, numbers, data bars and
// colour scales; the active cell has a vermilion border with a fill handle. Everything is a pure
// function of time.
import { bySize, clamp01 } from './kit.js';
import { clamp, mix, smooth, smoother, hash, hash2 } from './m.js';
import { font, line, rr, english } from './type.js';

/** wide / tall / square, the vmin unit and the frame size. */
export function frameOf(width, height) {
  const a = width / height;
  return { wide: a > 1.2, tall: a < .8, square: a >= .8 && a <= 1.2, u: Math.min(width, height) / 100, W: width, H: height };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The grid: columns 88 su wide, rows 34 su high, column A and row 1 at the origin. */
export const CW = 88, RH = 34;
/** The colours of the sheet and its chrome. */
export const C = {
  paper: '#fdfcf9', grid: '#e6e2d9', head: '#f3f1ec', headLine: '#dcd8cd', bar: '#f8f7f3',
  ink: '#1b1f24', ink2: '#5c6169', ink3: '#9aa0a6',
  accent: '#f0441b', accent2: '#ffe4da', teal: '#127c7a', teal2: '#d5efec', ochre: '#d99a1e', ochre2: '#fbefd2',
  plum: '#7a4fa0', plum2: '#ece3f5', sky: '#2f7fd0', sky2: '#dcebfb', moss: '#3f9b4f', moss2: '#e0f2df',
};
/** Category colours, strong and soft, in the order a scene hands them out. */
export const CATS = [[C.teal, C.teal2], [C.accent, C.accent2], [C.ochre, C.ochre2], [C.plum, C.plum2], [C.sky, C.sky2], [C.moss, C.moss2]];
/** Colour scales: diverging (cool to warm through paper) and sequential (pale to deep teal). */
export const DIVERGE = ['#0f5f66', '#2b8f8a', '#8fcdbf', '#f4f1e8', '#f7c58f', '#ee7d4f', '#b9372f'];
export const SEQ = ['#f2f6f1', '#d3ebe2', '#a3d6c8', '#63b6a8', '#2b8f8a', '#14696d'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** A colour from a scale at t (0..1), as [r, g, b]. */
export function scaleRGB(stops, t) {
  const x = clamp01(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i, a = hex(stops[i]), b = hex(stops[i + 1]);
  return a.map((v, j) => v + (b[j] - v) * f);
}
export const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
/** A scale colour softened towards paper by `soft` (0..1). */
export const scale = (stops, t, soft = 0) => { const c = scaleRGB(stops, t), p = hex(C.paper); return rgb(c.map((v, j) => v + (p[j] - v) * soft)); };

/** A column's letters: 0 → A, 25 → Z, 26 → AA. */
export const colName = c => { let s = ''; c = Math.floor(c); do { s = String.fromCharCode(65 + (c % 26)) + s; c = Math.floor(c / 26) - 1; } while (c >= 0); return s; };
/** A cell's address: (2, 3) → C4. */
export const addr = (c, r) => `${colName(c)}${r + 1}`;
/** A range's address: C4:C9. */
export const range = (c0, r0, c1, r1) => `${addr(c0, r0)}:${addr(c1, r1)}`;

/** The stage: the 2D canvas, the frame and its chrome's measures, made again when the size changes. */
export const stage = canvas => bySize(ctx => {
  canvas.width = ctx.width; canvas.height = ctx.height;
  const g = canvas.getContext('2d'), F = frameOf(ctx.width, ctx.height), u = Math.min(ctx.width, ctx.height) / 1080;
  // the viewport the cells show through: below the formula bar and the letters, right of the numbers, above the tabs
  const bar = 66 * u, head = 30 * u, side = 54 * u, foot = 46 * u;
  const vp = { x: side, y: bar + head, w: ctx.width - side, h: ctx.height - bar - head - foot };
  return { g, F, u, bar, head, side, foot, vp };
});

/** Column x and width with some columns hidden (hide: { col: 0..1 }). */
export function cols(hide = {}) {
  const keys = Object.keys(hide).map(Number).sort((a, b) => a - b);
  const x = c => { let v = c * CW; for (const k of keys) if (k < c) v -= CW * clamp01(hide[k]); return v; };
  const w = c => CW * (1 - clamp01(hide[c] ?? 0));
  return { x, w };
}
const PLAIN = cols();
/** Columns with a run of `n` narrow ones (w su wide) from column c0: square cells for a unit chart. */
export function narrow(c0, n, w = RH) {
  const x = c => (c <= c0 ? c * CW : c <= c0 + n ? c0 * CW + (c - c0) * w : c0 * CW + n * w + (c - c0 - n) * CW);
  const wd = c => (c >= c0 && c < c0 + n ? w : CW);
  return { x, w: wd };
}

/**
 * The camera at `time` from keys [{ t, x, y, z, d }]: it rests on a key and moves to the next over
 * the `d` seconds before that key's t (default: from the previous key), the zoom in its logarithm.
 * x, y: the sheet point in the viewport's centre; z: the zoom (1: one su is one px at 1080p). A
 * key with `corner: true` keeps the viewport's top-left corner on a straight path instead of its
 * centre, so a pull-back never cuts off what stood in that corner (needs the stage S).
 */
export function camAt(keys, time, S = null) {
  let c = { x: keys[0].x, y: keys[0].y, z: keys[0].z ?? 1 };
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], d = k.d ?? (k.t - keys[i - 1].t), p = smoother(k.t - d, k.t, time);
    if (p <= 0) break;
    const z = Math.exp(mix(Math.log(c.z), Math.log(k.z ?? 1), p));
    if (k.corner && S) {
      const half = zz => [S.vp.w / 2 / (S.u * zz), S.vp.h / 2 / (S.u * zz)], [w0, h0] = half(c.z), [w1, h1] = half(k.z ?? 1), [w, h] = half(z);
      c = { x: mix(c.x - w0, k.x - w1, p) + w, y: mix(c.y - h0, k.y - h1, p) + h, z };
    } else c = { x: mix(c.x, k.x, p), y: mix(c.y, k.y, p), z };
  }
  return c;
}
/** A camera that frames a sheet rectangle in the viewport (fill: share of the viewport), kept off the sheet's negative side. */
export function focus(S, r, { fill = .86, zmax = 3, zmin = .2, dx = 0, dy = 0 } = {}) {
  const z = clamp(Math.min(S.vp.w * fill / (r.w * S.u), S.vp.h * fill / (r.h * S.u)), zmin, zmax);
  return keep(S, { x: r.x + r.w / 2 + dx, y: r.y + r.h / 2 + dy, z });
}
export function keep(S, c) {
  const hw = S.vp.w / 2 / (S.u * c.z), hh = S.vp.h / 2 / (S.u * c.z);
  return { ...c, x: Math.max(c.x, hw - 2), y: Math.max(c.y, hh - 2) };
}
/** The view: sheet units to frame pixels. */
export function view(S, cam) {
  const k = S.u * cam.z;
  return { k, z: cam.z, ox: S.vp.x + S.vp.w / 2 - cam.x * k, oy: S.vp.y + S.vp.h / 2 - cam.y * k };
}
export const apply = (g, V) => g.setTransform(V.k, 0, 0, V.k, V.ox, V.oy);
export const boxOut = (V, b) => ({ x: b.x * V.k + V.ox, y: b.y * V.k + V.oy, w: b.w * V.k, h: b.h * V.k });
/** The sheet rectangle the viewport shows. */
export function seen(S, V) { return { x: (S.vp.x - V.ox) / V.k, y: (S.vp.y - V.oy) / V.k, w: S.vp.w / V.k, h: S.vp.h / V.k }; }
/** The visible columns and rows (with a margin of one). */
export function span(S, V, G = PLAIN) {
  const s = seen(S, V);
  let c0 = Math.max(0, Math.floor(s.x / CW) - 1); while (c0 > 0 && G.x(c0) > s.x) c0--;
  let c1 = c0; while (G.x(c1) < s.x + s.w && c1 < c0 + 400) c1++;
  return { c0, c1: c1 + 1, r0: Math.max(0, Math.floor(s.y / RH) - 1), r1: Math.ceil((s.y + s.h) / RH) + 1 };
}

/** A cell's rectangle, and a range's (sheet units). */
export const cell = (c, r, G = PLAIN) => ({ x: G.x(c), y: r * RH, w: G.w(c), h: RH });
export const block = (c0, r0, c1, r1, G = PLAIN) => ({ x: G.x(c0), y: r0 * RH, w: G.x(c1 + 1) - G.x(c0), h: (r1 - r0 + 1) * RH });

/**
 * The paper and its grid in the viewport; `fills(g, V, sp)` paints cell fills in sheet units
 * before the lines are drawn over them. Leaves the canvas clipped to the viewport in sheet units.
 */
export function paper(S, V, { fills, G = PLAIN, lines = 1 } = {}) {
  const { g, vp } = S;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.fillStyle = C.paper; g.fillRect(0, 0, S.F.W, S.F.H);
  g.save(); g.beginPath(); g.rect(vp.x, vp.y, vp.w, vp.h); g.clip();
  const sp = span(S, V, G);
  apply(g, V);
  fills?.(g, V, sp);
  // the lines: one device pixel, fading as the cells get small
  const a = lines * smooth(5, 16, RH * V.k);
  if (a > 0) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.grid; g.globalAlpha = a;
    const lw = Math.max(1, S.u);
    for (let c = sp.c0; c <= sp.c1; c++) { const x = Math.round(V.ox + G.x(c) * V.k); g.fillRect(x, vp.y, lw, vp.h); }
    for (let r = sp.r0; r <= sp.r1; r++) { const y = Math.round(V.oy + r * RH * V.k); g.fillRect(vp.x, y, vp.w, lw); }
    g.globalAlpha = 1;
  }
  apply(g, V);
  return sp;
}
/** Ends the viewport's clip. */
export function done(S) { S.g.restore(); S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.globalAlpha = 1; }

/**
 * The active cell or range: a vermilion border of 3 px (at 1080p) with a fill handle at its
 * bottom-right corner, a pale tint over a range. `a` fades it.
 */
export function selection(S, V, R, { a = 1, tint = true, color = C.accent, handle = true } = {}) {
  if (a <= 0) return;
  const { g, u } = S, w = 3 * u / V.k, hs = 8 * u / V.k;
  g.save(); g.globalAlpha *= a;
  if (tint) { g.fillStyle = 'rgba(240,68,27,.07)'; g.fillRect(R.x, R.y, R.w, R.h); }
  g.strokeStyle = color; g.lineWidth = w; g.strokeRect(R.x, R.y, R.w, R.h);
  if (handle) { g.fillStyle = '#fff'; g.fillRect(R.x + R.w - hs * .5 - u / V.k, R.y + R.h - hs * .5 - u / V.k, hs + 2 * u / V.k, hs + 2 * u / V.k); g.fillStyle = color; g.fillRect(R.x + R.w - hs * .5, R.y + R.h - hs * .5, hs, hs); }
  g.restore();
}
/** A formula's reference: a dashed coloured border round its range, with a soft tint. */
export function reference(S, V, R, color, { a = 1, time = 0 } = {}) {
  if (a <= 0) return;
  const { g, u } = S;
  g.save(); g.globalAlpha *= a;
  g.save(); g.globalAlpha *= .09; g.fillStyle = color; g.fillRect(R.x, R.y, R.w, R.h); g.restore();
  g.strokeStyle = color; g.lineWidth = 2.2 * u / V.k; g.setLineDash([7 * u / V.k, 5 * u / V.k]); g.lineDashOffset = -time * 28 * u / V.k;
  g.strokeRect(R.x, R.y, R.w, R.h); g.restore();
}

/** Letters typed of `text` from t0 at about `cps` a second, unevenly. Returns how many are shown. */
export function typed(text, t0, cps, time, seed = 1) {
  if (time < t0) return 0;
  let t = t0, n = 0;
  for (const ch of String(text)) {
    t += (.55 + .9 * hash(n * 3.1 + seed)) / cps + (ch === ' ' ? .3 / cps : 0);
    if (t > time) return n;
    n++;
  }
  return n;
}
export function typedEnd(text, t0, cps, seed = 1) {
  let t = t0, n = 0;
  for (const ch of String(text)) { t += (.55 + .9 * hash(n * 3.1 + seed)) / cps + (ch === ' ' ? .3 / cps : 0); n++; }
  return t;
}
export const caretOn = (time, idle) => time < idle + .3 || ((time - idle) % 1.1) < .62;

/** The sheet's own words in German or English (from <html lang>). */
const UI = {
  de: { map: 'Karte', cell: 'Zelle', bars: 'BALKEN', category: 'Kategorie', chart: 'Diagramm', plan: 'Zeitplan', sep: ';', step: 'Schritt', status: 'Status', value: 'Wert', trend: 'Verlauf', note: 'Notiz', book: 'Arbeitsmappe', avgOf: 'Mittelwert', sum: 'SUMME', count: 'ANZAHL', avg: 'MITTELWERT', countif: 'ZÄHLENWENN', sort: 'SORTIEREN', sheet: 'Tabelle', notes: 'Notizen', data: 'Daten', sumOf: 'Summe', countOf: 'Anzahl', saved: 'Gespeichert', saving: 'Speichert …', done: 'erledigt', open: 'offen', of: 'von', place: 'ORT', share: 'Anteil' },
  en: { map: 'Map', cell: 'cell', bars: 'BARS', category: 'Category', chart: 'Chart', plan: 'Schedule', sep: ',', step: 'Step', status: 'Status', value: 'Value', trend: 'Trend', note: 'Note', book: 'Workbook', avgOf: 'Average', sum: 'SUM', count: 'COUNT', avg: 'AVERAGE', countif: 'COUNTIF', sort: 'SORT', sheet: 'Sheet', notes: 'Notes', data: 'Data', sumOf: 'Sum', countOf: 'Count', saved: 'Saved', saving: 'Saving …', done: 'done', open: 'open', of: 'of', place: 'PLACE', share: 'Share' },
};
export const tr = key => UI[english() ? 'en' : 'de'][key] ?? key;

/**
 * The chrome, drawn last in frame pixels: the formula bar (the active cell's address, an "="
 * tile, the cell's content as it is typed, references coloured as on the grid, the workbook's
 * name), the column letters and row numbers that follow the camera (the active ones in
 * vermilion), and the tabs with a status (a sum or a count, the zoom).
 */
export function chrome(S, V, { G = PLAIN, address = 'A1', text = '', chars = Infinity, caret = false, refs = [], book = '', tabs = [], tab = 0, status = '', cols: hc = [], rows: hr = [] } = {}) {
  const { g, F, u, bar, head, side, foot, vp } = S, W = F.W, H = F.H;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  // formula bar
  g.fillStyle = C.bar; g.fillRect(0, 0, W, bar); g.fillStyle = C.headLine; g.fillRect(0, bar - u, W, u);
  const by = bar / 2, bw = (F.tall ? 104 : 112) * u;
  g.fillStyle = '#fff'; rr(g, 14 * u, by - 19 * u, bw, 38 * u, 9 * u); g.fill(); g.strokeStyle = C.headLine; g.lineWidth = u; g.stroke();
  line(g, address, 14 * u + bw / 2, by - 10 * u, { size: 18 * u, weight: 700, color: C.ink, align: 'center', mono: true, w: bw - 16 * u });
  const ex = 14 * u + bw + 14 * u;
  g.fillStyle = C.accent2; rr(g, ex, by - 17 * u, 34 * u, 34 * u, 8 * u); g.fill();
  line(g, '=', ex + 17 * u, by - 12 * u, { size: 22 * u, weight: 700, color: C.accent, align: 'center', mono: true });
  // the workbook's name at the right (not in 9:16, where the formula needs the room)
  let right = W - 16 * u;
  if (book && !F.tall) {
    g.font = font(16 * u, 600); const nw = Math.min(g.measureText(book).width, W * .22), cx = right - nw - 46 * u;
    g.fillStyle = '#fff'; rr(g, cx, by - 17 * u, nw + 46 * u, 34 * u, 17 * u); g.fill(); g.strokeStyle = C.headLine; g.stroke();
    gridGlyph(g, cx + 18 * u, by, 7 * u, C.teal);
    line(g, book, cx + 32 * u, by - 9 * u, { size: 16 * u, weight: 600, color: C.ink2, w: nw });
    right = cx - 14 * u;
  }
  // the content: text in Geist, a formula in mono with its references coloured
  const tx = ex + 48 * u, maxW = right - tx, isF = String(text).startsWith('=');
  const shown = String(text).slice(0, Math.max(0, Math.floor(chars)));
  g.save(); g.beginPath(); g.rect(tx, 0, maxW, bar); g.clip();
  g.font = font(isF ? 20 * u : 20 * u, isF ? 400 : 600, isF); g.textBaseline = 'middle';
  let x = tx; const parts = isF ? tokens(shown, refs) : [{ t: shown, color: C.ink }];
  const total = g.measureText(shown).width, shift = Math.max(0, total - maxW + 20 * u);
  x -= shift;
  for (const p of parts) { g.fillStyle = p.color; g.fillText(p.t, x, by + u); x += g.measureText(p.t).width; }
  if (caret) { g.fillStyle = C.accent; g.fillRect(x + 2 * u, by - 13 * u, 2.4 * u, 26 * u); }
  g.textBaseline = 'alphabetic'; g.restore();
  // column letters
  g.fillStyle = C.head; g.fillRect(0, bar, W, head); g.fillStyle = C.headLine; g.fillRect(0, bar + head - u, W, u);
  const sp = span(S, V, G), cw = CW * V.k, step = cw < 22 * u ? Math.ceil(22 * u / cw) : 1;
  g.save(); g.beginPath(); g.rect(side, bar, W - side, head); g.clip();
  for (let c = sp.c0; c <= sp.c1; c++) {
    const x0 = V.ox + G.x(c) * V.k, w = G.w(c) * V.k, on = hc.includes(c);
    if (w < .5) { g.fillStyle = C.ink3; g.fillRect(Math.round(x0) - u, bar + 6 * u, 3 * u, head - 12 * u); continue; }
    if (on) { g.fillStyle = C.accent2; g.fillRect(x0, bar, w, head); g.fillStyle = C.accent; g.fillRect(x0, bar + head - 3 * u, w, 3 * u); }
    g.fillStyle = C.headLine; g.fillRect(Math.round(x0), bar + 5 * u, u, head - 10 * u);
    if (c % step === 0 && w > 12 * u) line(g, colName(c), x0 + w / 2, bar + head / 2 - 7.5 * u, { size: 14 * u, weight: on ? 700 : 500, color: on ? C.accent : C.ink3, align: 'center', w: w - 4 * u });
  }
  g.restore();
  // row numbers
  g.fillStyle = C.head; g.fillRect(0, bar + head, side, H - bar - head - foot); g.fillStyle = C.headLine; g.fillRect(side - u, bar, u, H - bar - foot);
  const rh = RH * V.k, rstep = rh < 16 * u ? Math.ceil(16 * u / rh) : 1;
  g.save(); g.beginPath(); g.rect(0, vp.y, side, vp.h); g.clip();
  for (let r = sp.r0; r <= sp.r1; r++) {
    const y0 = V.oy + r * RH * V.k, on = hr.includes(r);
    if (on) { g.fillStyle = C.accent2; g.fillRect(0, y0, side, rh); g.fillStyle = C.accent; g.fillRect(side - 3 * u, y0, 3 * u, rh); }
    if (rstep === 1) { g.fillStyle = C.headLine; g.fillRect(6 * u, Math.round(y0), side - 12 * u, u); }
    if (r % rstep === 0) line(g, String(r + 1), side / 2, y0 + rh / 2 - 7 * u, { size: Math.min(13 * u, rh * .5), weight: on ? 700 : 400, color: on ? C.accent : C.ink3, align: 'center', mono: true, w: side - 8 * u });
  }
  g.restore();
  g.fillStyle = C.head; g.fillRect(0, bar, side, head); g.fillStyle = C.headLine; g.fillRect(0, bar + head - u, side, u); g.fillRect(side - u, bar, u, head);
  // tabs and status
  const fy = H - foot;
  g.fillStyle = C.head; g.fillRect(0, fy, W, foot); g.fillStyle = C.headLine; g.fillRect(0, fy, W, u);
  let x0 = side + 6 * u;
  (tabs.length ? tabs : [tr('data')]).forEach((name, i) => {
    g.font = font(15 * u, 600); const w = Math.min(g.measureText(name).width + 34 * u, W * .3);
    if (i === tab) { g.fillStyle = '#fff'; g.fillRect(x0, fy, w, foot - 6 * u); g.fillStyle = C.accent; g.fillRect(x0, fy, w, 3 * u); }
    line(g, name, x0 + 17 * u, fy + foot / 2 - 10 * u, { size: 15 * u, weight: i === tab ? 700 : 500, color: i === tab ? C.ink : C.ink2, w: w - 30 * u });
    x0 += w + 4 * u;
  });
  line(g, '+', x0 + 14 * u, fy + foot / 2 - 13 * u, { size: 22 * u, weight: 500, color: C.ink3 });
  const zoom = `${Math.round(V.z * 100)} %`;
  const zt = line(g, zoom, W - 18 * u, fy + foot / 2 - 9 * u, { size: 14 * u, weight: 400, color: C.ink3, align: 'right', mono: true });
  if (status && !F.tall) line(g, status, zt.x - 26 * u, fy + foot / 2 - 9 * u, { size: 14 * u, weight: 700, color: C.ink2, align: 'right', mono: true, w: W * .4 });
}
/** Splits a formula into parts, the references coloured. */
function tokens(text, refs) {
  const out = []; let rest = text;
  while (rest) {
    let best = null;
    for (const r of refs) { const i = rest.indexOf(r.text); if (i >= 0 && (!best || i < best.i)) best = { i, r }; }
    if (!best) {
      // function names in plum, the rest in ink
      const m = rest.match(/^([A-ZÄÖÜ]+)(\()/);
      if (m) { out.push({ t: m[1], color: C.plum }, { t: '(', color: C.ink }); rest = rest.slice(m[1].length + 1); continue; }
      const n = rest.search(/[A-ZÄÖÜ]+\(/);
      if (n > 0) { out.push({ t: rest.slice(0, n), color: C.ink }); rest = rest.slice(n); continue; }
      out.push({ t: rest, color: C.ink }); break;
    }
    if (best.i > 0) { const head = rest.slice(0, best.i), m = head.match(/^([A-ZÄÖÜ]+)\($/); if (m) out.push({ t: m[1], color: C.plum }, { t: '(', color: C.ink }); else out.push({ t: head, color: C.ink }); }
    out.push({ t: best.r.text, color: best.r.color }); rest = rest.slice(best.i + best.r.text.length);
  }
  return out;
}
/** The workbook's glyph: a small grid of four cells. */
export function gridGlyph(g, cx, cy, r, color) {
  g.fillStyle = color; const s = r * .9, gp = r * .2;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.globalAlpha = (i + j) % 2 ? .55 : 1; g.fillRect(cx - s - gp / 2 + i * (s + gp), cy - s - gp / 2 + j * (s + gp), s, s); }
  g.globalAlpha = 1;
}

/** A value field for colour scales: smooth noise over cells, slowly drifting (0..1). */
export function field(c, r, time = 0, seed = 1) {
  const n = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash2(i + seed * 17, j), b = hash2(i + 1 + seed * 17, j), cc = hash2(i + seed * 17, j + 1), d = hash2(i + 1 + seed * 17, j + 1);
    return mix(mix(a, b, sx), mix(cc, d, sx), sy);
  };
  const x = c / 7 + time * .05, y = r / 9 - time * .03;
  return clamp01(n(x, y) * .62 + n(x * 2.1 + 5, y * 2.1 + 3) * .28 + n(x * 4.3, y * 4.3) * .1);
}

/** Sets a transparent word element over the words it stands for (Studio edits the prop there). */
export function proxy(el, value, box, fontPx) {
  if (el.dataset.t !== value) { el.textContent = value; el.dataset.t = value; }
  Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${Math.max(8, box.w)}px`, height: `${Math.max(8, box.h)}px`, fontSize: `${Math.max(6, fontPx)}px` });
}
export function actorOf(id, b, W, H) {
  const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h);
  return { id, x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
/** The words of a set text (a sheet box) as a proxy and an actor, in one call. */
export function word(S, V, el, id, value, b, lines = 1) {
  const B = b ? boxOut(V, b) : { x: 0, y: 0, w: 0, h: 0 };
  proxy(el, value, B, B.h / Math.max(1, lines) * .78);
  return actorOf(id, B, S.F.W, S.F.H);
}
/** How light a colour is (0..1), to pick the figures' colour over it. */
export const light = c => (.299 * c[0] + .587 * c[1] + .114 * c[2]) / 255;

/**
 * A heat field: every visible cell coloured from `field` on a scale (contrast stretches the
 * middle), with its value in small mono figures once the cells are big enough to read them.
 * `mask(c, r)` (0..1) lets a scene clear or reveal cells.
 */
export function heat(S, g, V, sp, { time = 0, seed = 1, stops = DIVERGE, contrast = 2.3, soft = 0, figures = true, mask, G = PLAIN, value } = {}) {
  const big = RH * V.k > 19 * S.u, p = hex(C.paper), a0 = g.globalAlpha;
  if (big && figures) { g.font = font(13, 400, true); g.textAlign = 'right'; g.textBaseline = 'middle'; }
  for (let r = sp.r0; r <= sp.r1; r++) for (let c = sp.c0; c <= sp.c1; c++) {
    const m = mask ? mask(c, r) : 1;
    if (m <= 0) continue;
    const v = value ? value(c, r) : field(c, r, time, seed), t = clamp01((v - .5) * contrast + .5);
    let col = scaleRGB(stops, t);
    if (soft) col = col.map((x, j) => x + (p[j] - x) * soft);
    const x = G.x(c), w = G.w(c);
    g.globalAlpha = a0 * m; g.fillStyle = rgb(col); g.fillRect(x, r * RH, w, RH);
    if (big && figures && w > 30) { g.fillStyle = light(col) < .55 ? 'rgba(255,255,255,.78)' : 'rgba(27,31,36,.5)'; g.fillText(String(Math.round(v * 99)), x + w - 9, r * RH + RH / 2 + 1); }
  }
  g.globalAlpha = a0; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

/**
 * Words or a number in a cell or range: numbers right-aligned in mono, words left in Geist,
 * vertically centred, shrunk to fit. Returns the drawn box (sheet units).
 */
export function put(g, R, text, { size = 17, weight = 500, color = C.ink, align, mono, pad = 10, chars = Infinity } = {}) {
  const s = String(text), num = mono ?? /^[-+−]?[\d.,\s%€$°′]+$/.test(s);
  const al = align ?? (num ? 'right' : 'left');
  const x = al === 'right' ? R.x + R.w - pad : al === 'center' ? R.x + R.w / 2 : R.x + pad;
  return line(g, s, x, R.y + R.h / 2 - size * .55, { size, weight, color, align: al, mono: num, w: R.w - pad * 2, chars });
}

/**
 * One frame of a scene: the camera from its keys, the sheet (fills, then the grid, then the
 * contents), the exit (select all, clear) and the chrome over it all. `ui` is the chrome's
 * options or a function of the view returning them. Returns { V, e, a }.
 */
export function shoot(S, time, { cam, G = PLAIN, lines = 1, out = 0, from, fills, draw, ui }) {
  const V = view(S, camAt(cam, time, S)), e = exitOf(time, out), a = 1 - smooth(.3, .8, e);
  const sp = paper(S, V, { G, lines, fills: (g, V, sp) => { g.globalAlpha = a; fills?.(g, V, sp); g.globalAlpha = 1; } }), g = S.g;
  g.globalAlpha = a; draw?.(g, V, sp); g.globalAlpha = 1; apply(g, V);
  if (e > 0) clearing(S, V, e, from ?? seen(S, V));
  done(S);
  const o = typeof ui === 'function' ? ui(V, e) : ui;
  chrome(S, V, { G, ...o, chars: e > .45 ? 0 : o?.chars });
  return { V, e, a };
}

/**
 * A big figure in mono with tight separators: digits keep their width as they count, the comma
 * and the point take half. Draws with the baseline at y; returns its width.
 */
export function figure(g, text, x, y, size, { color = C.ink, weight = 700, measure = false } = {}) {
  g.font = font(size, weight, true); g.textBaseline = 'alphabetic'; g.fillStyle = color;
  const dw = g.measureText('0').width;
  let cx = x;
  for (const ch of String(text)) {
    const narrow = /[.,\s\u00a0'’]/.test(ch), w = narrow ? dw * .5 : g.measureText(ch).width;
    if (!measure) g.fillText(ch, narrow ? cx - dw * .25 : cx, y);
    cx += w;
  }
  return cx - x;
}

/** A label cell or range: a solid fill with bold words (the kicker of a scene). Returns the words' box. */
export function tag(g, R, text, { fill: f = C.accent, color = '#fff', size = 17, a = 1 } = {}) {
  if (a <= 0 || !String(text).trim()) return null;
  g.save(); g.globalAlpha *= a; g.fillStyle = f; g.fillRect(R.x, R.y, R.w, R.h);
  const b = put(g, R, text, { size, weight: 700, color, mono: false, pad: 12 }); g.restore();
  return b;
}
/** The column and row headers a sheet rectangle covers, for chrome({ cols, rows }). */
export function heads(R, G = PLAIN) {
  const cols = [], rows = [];
  if (!R) return { cols, rows };
  for (let c = 0; c < 2000 && G.x(c) < R.x + R.w - 1; c++) if (G.x(c) + G.w(c) > R.x + 1) cols.push(c);
  for (let r = Math.floor(R.y / RH + .01); r * RH < R.y + R.h - 1; r++) rows.push(r);
  return { cols, rows };
}
/**
 * A note pinned to a cell: a small vermilion triangle in the cell's top-right corner and, from
 * `at`, a card beside it with a hairline and a soft shadow, its words wrapped to `w` su.
 * Returns the words' box (sheet units) or null before it shows.
 */
export function note(S, g, V, R, text, time, at, { w = 300, size = 19, side = 'right', head = '' } = {}) {   // side: right, left or below
  if (!String(text).trim()) return null;
  const tri = 11;
  g.fillStyle = C.accent; g.beginPath(); g.moveTo(R.x + R.w - tri, R.y); g.lineTo(R.x + R.w, R.y); g.lineTo(R.x + R.w, R.y + tri); g.closePath(); g.fill();
  const p = smooth(at, at + .35, time);
  if (p <= 0) return null;
  g.font = font(size, 500);
  const sp = g.measureText(' ').width, lines = [[]];
  let x = 0;
  for (const wd of String(text).split(/\s+/).filter(Boolean)) {
    const ww = g.measureText(wd).width;
    if (x > 0 && x + sp + ww > w - 32) { lines.push([]); x = 0; }
    lines[lines.length - 1].push(wd); x += (x > 0 ? sp : 0) + ww;
  }
  const lh = size * 1.3, hh = head ? size * 1.25 : 0, h = lines.length * lh + 26 + hh;
  const nx = side === 'right' ? R.x + R.w + 16 : side === 'left' ? R.x - w - 16 : R.x + R.w - w;
  const ny = (side === 'below' ? R.y + R.h + 14 : R.y - 4) + (1 - p) * 10;
  g.save(); g.globalAlpha *= p;
  g.shadowColor = 'rgba(27,31,36,.16)'; g.shadowBlur = 18 * V.k; g.shadowOffsetY = 5 * V.k;
  g.fillStyle = '#fffdf6'; rr(g, nx, ny, w, h, 6); g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = C.headLine; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = C.accent; g.fillRect(nx, ny + 8, 3, h - 16);
  if (head) line(g, head, nx + 16, ny + 12, { size: size * .8, weight: 700, color: C.accent, w: w - 32 });
  g.font = font(size, 500); g.fillStyle = C.ink; g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => g.fillText(l.join(' '), nx + 16, ny + 13 + hh + i * lh + size * .9));
  g.restore();
  return { x: nx + 16, y: ny + 13 + hh, w: w - 32, h: lines.length * lh, lines: lines.length };
}

/** Fraction of the exit. */
export const exitOf = (time, out, dur = .9) => (out > 0 ? clamp01((time - out) / dur) : 0);
/**
 * The exit: the whole sheet is selected (a tint sweeps out from the active cell) and its contents
 * clear, as if someone pressed select-all and delete. Returns the contents' alpha.
 */
export function clearing(S, V, e, from) {
  if (e <= 0) return 1;
  const s = seen(S, V), p = smoother(0, .35, e), R = { x: mix(from.x, s.x, p), y: mix(from.y, s.y, p), w: mix(from.w, s.w, p), h: mix(from.h, s.h, p) };
  selection(S, V, R, { a: 1 - smooth(.75, 1, e), handle: false });
  return 1 - smooth(.3, .8, e);
}
