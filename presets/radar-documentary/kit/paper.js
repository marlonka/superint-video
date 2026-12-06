// Paper made in code for the desk (desk.js): a teleprinter roll typed in capitals through a black and
// red ribbon at the machine's pace, and a survey sheet with contours, a grid, a river, stations and a
// route in red pencil. Every page is a Canvas2D picture in millimetres × `px`; the static ground
// (fibres, grid, contours) is drawn once per layout, the ink each frame.
import { hash, fbm, clamp } from './m.js';

export const PITCH = 2.54, LINE = 4.233;   // ten characters to the inch, six lines to the inch

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Paper ground: warm off-white with fibres, specks and a little yellowing at the edges. */
function ground(g, w, h, px, { tone = '#e7dfcb', seed = 1, edge = true } = {}) {
  g.fillStyle = tone; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < w * h / 900; i++) {
    const x = r() * w, y = r() * h, l = (2 + r() * 9) * px * .25, a = r() * Math.PI;
    g.strokeStyle = r() > .5 ? 'rgba(255,255,250,.18)' : 'rgba(120,100,70,.07)';
    g.lineWidth = px * .06; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < w * h / 6000; i++) { g.fillStyle = `rgba(70,55,35,${.05 + r() * .12})`; g.fillRect(r() * w, r() * h, px * .12, px * .12); }
  if (edge) {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(150,110,50,.10)'); gr.addColorStop(.06, 'rgba(150,110,50,0)'); gr.addColorStop(.94, 'rgba(150,110,50,0)'); gr.addColorStop(1, 'rgba(150,110,50,.10)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
}

/**
 * A teleprinter roll. `lines` are strings (capitals are made here); words between *stars* print in
 * red. Typing runs from `at` at `cps` characters a second, a line feed takes `lf` seconds.
 * Returns { canvas, W, H0, lineY(i), typed, line, col, head, timeOf(i) }; roll millimetres run from
 * the top of the canvas (`top` mm above the first line).
 */
export function makeRoll({ W = 216, px = 8, margin = 14, top = 150, seed = 4 } = {}) {
  const cv = document.createElement('canvas'), base = document.createElement('canvas'), ink = document.createElement('canvas');
  const roll = { cv, W, px, margin, top, key: '' };
  roll.layout = (lines, bottom = 30, before = []) => {
    // lines: [{ text, red: [bool per char] }]; `before`: older lines printed above (always there)
    const H = top + lines.length * LINE + bottom;
    const key = `${lines.map(l => l.text).join('\n')}|${H}`;
    if (roll.key === key) return roll;
    roll.key = key; roll.lines = lines; roll.H = H;
    for (const c of [cv, base, ink]) { c.width = Math.round(W * px); c.height = Math.round(H * px); }
    const bg = base.getContext('2d');
    ground(bg, base.width, base.height, px, { seed });
    // the earlier messages on the roll, a shade paler (an older ribbon)
    bg.font = `400 ${PITCH / .6 * px}px 'Courier Prime', monospace`;
    bg.textBaseline = 'alphabetic';
    before.forEach((t, i) => {
      const y = (top - (before.length - i) * LINE - LINE) * px;
      if (y < 0) return;
      for (let j = 0; j < t.length; j++) {
        const s2 = i * 57 + j * 3.1;
        bg.fillStyle = `rgba(40,38,40,${.5 + .25 * hash(s2)})`;
        bg.fillText(t[j], (margin + j * PITCH) * px + (hash(s2 + 1) - .5) * .08 * px, y + (hash(s2 + 2) - .5) * .12 * px);
      }
    });
    return roll;
  };
  /** Roll position (mm from the canvas top) of line i's baseline. */
  roll.lineY = i => top + (i + 1) * LINE;
  /** Draws the characters typed by `n` (count over all lines, line feeds count as one). */
  roll.ink = n => {
    const g = cv.getContext('2d'), k = ink.getContext('2d'), P = px;
    g.drawImage(base, 0, 0);
    k.clearRect(0, 0, ink.width, ink.height);
    k.textBaseline = 'alphabetic';
    const em = PITCH / .6 * P;
    k.font = `400 ${em}px 'Courier Prime', monospace`;
    let c = 0;
    roll.lines.forEach((L, li) => {
      const y = roll.lineY(li) * P;
      for (let j = 0; j < L.text.length; j++, c++) {
        if (c >= n) return;
        const ch = L.text[j];
        if (ch === ' ') continue;
        const s = (li * 131 + j) * 7.3 + seed;
        const red = L.red?.[j];
        const dens = .78 + .22 * hash(s);
        k.fillStyle = red ? `rgba(176,36,30,${dens})` : `rgba(26,24,26,${dens})`;
        const dx = (hash(s + 1) - .5) * .08 * P, dy = (hash(s + 2) - .5) * .14 * P + (hash(li * 3.1) - .5) * .06 * P;
        k.fillText(ch, (margin + j * PITCH) * P + dx, y + dy);
        // the hammer sometimes strikes twice, a hair apart
        if (hash(s + 3) > .9) { k.globalAlpha = .25; k.fillText(ch, (margin + j * PITCH) * P + dx + .07 * P, y + dy - .05 * P); k.globalAlpha = 1; }
      }
      c++; // the line feed
    });
    // the ribbon's weave: take a little ink away in a fine speckle
    k.globalCompositeOperation = 'destination-out';
    const r = rng(seed + 9);
    k.fillStyle = 'rgba(0,0,0,.5)';
    for (let i = 0; i < ink.width * ink.height / 260; i++) k.fillRect(r() * ink.width, r() * ink.height, P * .09, P * .09);
    k.globalCompositeOperation = 'source-over';
    g.globalCompositeOperation = 'multiply'; g.drawImage(ink, 0, 0); g.globalCompositeOperation = 'source-over';
    return cv;
  };
  return roll;
}

/**
 * The typing clock: for `lines` (strings, or lengths), when each character prints (from `at`, `cps`
 * a second; a space takes a third of a character, a line feed `lf` seconds). Returns { count(t),
 * line(t) (fractional, eases the feed), carriage(t), end }.
 */
export function clock(lines, at = 0, cps = 30, lf = .28) {
  const texts = lines.map(l => typeof l === 'number' ? 'x'.repeat(l) : String(l));
  // t[i][j]: when character j of line i strikes; ends[i]: when the line is done
  const T = [], ends = []; let t = at;
  for (const s of texts) {
    const row = [];
    for (const ch of s) { row.push(t); t += (ch === ' ' ? .35 : 1) / cps; }
    T.push(row); ends.push(t); t += lf;
  }
  const end = t;
  const typedIn = (i, time) => { const row = T[i]; let n = 0; while (n < row.length && row[n] <= time) n++; return n; };
  return {
    end,
    count(time) {
      let c = 0;
      for (let i = 0; i < T.length; i++) {
        if (time < (T[i][0] ?? ends[i])) break;
        c += typedIn(i, time);
        if (time >= ends[i]) c += 1;
      }
      return c;
    },
    // the platen turns one line on every feed: smooth over the feed's length
    line(time) {
      let l = 0;
      for (let i = 0; i < T.length; i++) {
        if (time < ends[i]) break;
        const p = clamp((time - ends[i]) / lf);
        l += p * p * (3 - 2 * p);
      }
      return l;
    },
    // the print head's column (fractional): it runs along the line as it types and flies back to
    // the margin during the feed; `strike` is 1 the moment a type hits the paper, then falls
    carriage(time) {
      for (let i = T.length - 1; i >= 0; i--) {
        const row = T[i], start = row[0] ?? ends[i];
        if (time < start) continue;
        if (time < ends[i]) {
          const n = typedIn(i, time), t0 = row[n - 1], t1 = row[n] ?? ends[i];
          const f = clamp((time - t0) / Math.max(1e-4, t1 - t0));
          return { col: n - 1 + f, strike: texts[i][n - 1] === ' ' ? 0 : Math.exp(-f * 5) };
        }
        const n = texts[i].length;
        if (i === T.length - 1) return { col: n, strike: 0 };
        const p = clamp((time - ends[i]) / lf);
        return { col: n * (1 - p * p * (3 - 2 * p)), strike: 0 };
      }
      return { col: 0, strike: 0 };
    },
  };
}

/** Wraps text into lines of at most `n` characters; *stars* mark red runs. Returns [{ text, red }]. */
export function wrap(text, n) {
  const out = [];
  let red = false, cur = { text: '', red: [] };
  const words = [];
  // tokenise keeping the red state per character
  let w = { text: '', red: [] };
  for (const ch of String(text)) {
    if (ch === '*') { red = !red; continue; }
    if (/\s/.test(ch)) { if (w.text) words.push(w); w = { text: '', red: [] }; continue; }
    w.text += ch; w.red.push(red);
  }
  if (w.text) words.push(w);
  for (const wd of words) {
    const t = wd.text.toLocaleUpperCase('de-DE');
    const reds = [...t].map((_, i) => wd.red[Math.min(i, wd.red.length - 1)]);
    if (cur.text && cur.text.length + 1 + t.length > n) { out.push(cur); cur = { text: '', red: [] }; }
    if (cur.text) { cur.text += ' '; cur.red.push(false); }
    cur.text += t; cur.red.push(...reds);
  }
  if (cur.text) out.push(cur);
  return out;
}

// ------------------------------------------------------------------ the survey sheet

/** A contour sheet: W × H mm, `px` per mm; ground drawn once. Returns { cv, base, W, H, px, height(x, y) }. */
export function makeSurvey({ W = 297, H = 210, px = 6.4, seed = 11 } = {}) {
  const base = document.createElement('canvas'), cv = document.createElement('canvas');
  base.width = cv.width = Math.round(W * px); base.height = cv.height = Math.round(H * px);
  const g = base.getContext('2d'), P = px;
  ground(g, base.width, base.height, P, { tone: '#e6e0cf', seed, edge: false });
  const height = (x, y) => fbm(x / 70 + seed, y / 70 - seed * .3, 5) + .25 * Math.sin(x / 60 + y / 90);
  // the grid: millimetre squares faint, centimetres and five-centimetres stronger
  for (let x = 0; x <= W; x += 2) { g.strokeStyle = x % 50 === 0 ? 'rgba(60,95,120,.42)' : x % 10 === 0 ? 'rgba(60,95,120,.22)' : 'rgba(60,95,120,.08)'; g.lineWidth = P * (x % 10 === 0 ? .12 : .06); g.beginPath(); g.moveTo(x * P, 0); g.lineTo(x * P, H * P); g.stroke(); }
  for (let y = 0; y <= H; y += 2) { g.strokeStyle = y % 50 === 0 ? 'rgba(60,95,120,.42)' : y % 10 === 0 ? 'rgba(60,95,120,.22)' : 'rgba(60,95,120,.08)'; g.lineWidth = P * (y % 10 === 0 ? .12 : .06); g.beginPath(); g.moveTo(0, y * P); g.lineTo(W * P, y * P); g.stroke(); }
  // contours by marching squares on the height field
  const step = 2.5, nx = Math.ceil(W / step), ny = Math.ceil(H / step);
  const F = []; for (let j = 0; j <= ny; j++) { F.push([]); for (let i = 0; i <= nx; i++) F[j].push(height(i * step, j * step)); }
  for (let lv = 0; lv < 24; lv++) {
    const L = .2 + lv * .035, index = lv % 5 === 0;
    g.strokeStyle = index ? 'rgba(130,78,40,.75)' : 'rgba(130,78,40,.42)'; g.lineWidth = P * (index ? .3 : .16);
    g.beginPath();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = F[j][i], b = F[j][i + 1], c = F[j + 1][i + 1], d = F[j + 1][i];
      const pts = [];
      const e = (v0, v1, x0, y0, x1, y1) => { if ((v0 < L) !== (v1 < L)) { const t = (L - v0) / (v1 - v0); pts.push([(x0 + (x1 - x0) * t) * step * P, (y0 + (y1 - y0) * t) * step * P]); } };
      e(a, b, i, j, i + 1, j); e(b, c, i + 1, j, i + 1, j + 1); e(d, c, i, j + 1, i + 1, j + 1); e(a, d, i, j, i, j + 1);
      if (pts.length >= 2) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); if (pts.length === 4) { g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); } }
    }
    g.stroke();
  }
  // a river along the valley floor, a track along the hill
  g.strokeStyle = 'rgba(40,105,160,.75)'; g.lineWidth = P * .55; g.lineCap = 'round';
  g.beginPath();
  for (let x = -5; x <= W + 5; x += 2) { const y = H * .78 + Math.sin(x / 31 + seed) * 9 + Math.sin(x / 13) * 3; x < -4 ? g.moveTo(x * P, y * P) : g.lineTo(x * P, y * P); }
  g.stroke();
  g.setLineDash([P * 1.6, P * 1.1]); g.strokeStyle = 'rgba(60,50,40,.55)'; g.lineWidth = P * .25;
  g.beginPath();
  for (let x = -5; x <= W + 5; x += 2) { const y = H * .3 + Math.sin(x / 40 + 2) * 14; x < -4 ? g.moveTo(x * P, y * P) : g.lineTo(x * P, y * P); }
  g.stroke(); g.setLineDash([]);
  // margin figures (an invented local grid) and the title block's frame
  g.fillStyle = 'rgba(40,60,80,.7)'; g.font = `400 ${P * 2.6}px 'Courier Prime', monospace`; g.textBaseline = 'top';
  for (let x = 50; x < W; x += 50) g.fillText(String(4100 + x / 10), x * P + P * .8, P * 1.2);
  for (let y = 50; y < H; y += 50) g.fillText(String(7380 - y / 10), P * 1.2, y * P + P * .8);
  return { cv, base, W, H, px, height };
}
