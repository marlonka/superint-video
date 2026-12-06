// A split-flap board: one module per character, each a wheel of printed flaps that turns on, flap by
// flap, from blank through the alphabet to its letter. Seen from the front a module shows two leaves:
// the upper half of one character standing above the spindle, the lower half of it hanging below.
// A change drops the upper leaf over the spindle: it shows the top of the old character on its face
// and the bottom of the new one on its back, and falls as a body does, θ = π (τ/T)², landing over the
// lower leaf; behind it the next flap's face already shows the new top. Pure function of time.
import { M } from './m.js';
import { Geo, box, latheZ, rodProfile, prism, rrect, flap, ccw } from './forms.js';
import { MAT, DYE } from './machines.js';
import { FLAPS } from './atlas.js';

const T = M.T, RX = M.RX, RY = M.RY;
const FLAP = { kind: 'flap', rough: .42 };

/** The rows a text takes on a board of `cols` modules a row or more (broken at spaces, at most `max` rows). */
export function boardRows(text, cols = 12, max = 2) {
  const clean = String(text ?? '').toUpperCase().replace(/[^ A-ZÄÖÜ0-9.,\-'/&:]/g, ' ').replace(/\s+/g, ' ').trim();
  // a word is never cut: the board grows to the longest one (up to 14 modules)
  cols = Math.min(14, Math.max(cols, ...clean.split(' ').map(w => w.length)));
  const rows = [];
  let row = '';
  for (const w of clean.split(' ')) {
    const next = row ? `${row} ${w}` : w;
    if (next.length <= cols) row = next;
    else { if (row) rows.push(row); row = w.slice(0, cols); }
  }
  if (row) rows.push(row);
  return rows.slice(0, max).length ? rows.slice(0, max) : [''];
}

export function flapBoard(S, atlas, { c = [0, 0, 0], rows = ['HALLO'], Wm = 34, Hm = 24, gap = 5, accent = DYE.drive } = {}) {
  const cols = Math.max(1, ...rows.map(r => r.length)), nr = rows.length;
  const px = Wm + gap, py = 2 * Hm + 18;
  const X0 = -(cols - 1) * px / 2, Y0 = (nr - 1) * py / 2;
  const mods = [];
  rows.forEach((r, j) => {
    // each row centred on the board (a shorter row starts half a module early rather than late)
    const off = Math.floor((cols - r.length) / 2);
    for (let i = 0; i < cols; i++) {
      const target = Math.max(0, FLAPS.indexOf(r[i - off] ?? ' '));
      mods.push({ x: X0 + i * px, y: Y0 - j * py, target, order: j * cols + i });
    }
  });
  // the housings of the modules, the spindles, the board's frame, its back and its feet
  const BW = cols * px + 34, BH = nr * py + 22;
  const fg = new Geo();
  for (const m of mods) {
    box(fg, [m.x - Wm / 2 - 2, m.y - Hm - 4, -26], [m.x + Wm / 2 + 2, m.y + Hm + 4, -2.5], MAT.oxide, { ch: .8, col: '#ffffff' });
    fg.with(T(m.x, m.y, -1), () => fg.with(RY(Math.PI / 2), () => latheZ(fg, rodProfile(1.3, -Wm / 2 - 1.5, Wm / 2 + 1.5), MAT.steel, { col: '#ffffff', seg: 12 })));
  }
  prism(fg, ccw(rrect(BW + 26, BH + 26, 7)), [rrect(BW, BH, 3).slice().reverse()], -4, 7, MAT.blast, { col: DYE.frame });
  box(fg, [-BW / 2 - 13, -BH / 2 - 13, -34], [BW / 2 + 13, BH / 2 + 13, -26], MAT.blast, { ch: 1, col: DYE.frame });
  // a dyed rail under the window, and two feet that stand the board on the floor
  box(fg, [-BW / 2 + 10, -BH / 2 - 11, 7], [BW / 2 - 10, -BH / 2 - 4, 9.5], MAT.anodX, { ch: .6, col: accent });
  const foot = c[1] - BH / 2 - 13;
  for (const s of [-1, 1]) box(fg, [s * (BW / 2 - 50) - 16, -BH / 2 - 13 - foot, -70], [s * (BW / 2 - 50) + 16, -BH / 2 - 13, 26], MAT.blast, { ch: 1.2, col: DYE.frame });
  const frame = S.mesh(fg);
  frame.model = T(...c);
  // the flaps: three a module at most (the upper leaf, the lower leaf, the one that falls)
  const flaps = S.group(flap(new Geo(), .9, FLAP, { col: '#1d1f24' }), mods.length * 3);
  const cell = i => 10 + i;
  const leaf = (m, th, z, a, b) => ({ m: M.mul(T(c[0] + m.x, c[1] + m.y, c[2] + z), M.mul(RX(th), M.S(Wm, 2 * Hm, 1))), a: cell(a), b: cell(b), seed: m.order * .37 });
  // pose(t, {t0, stagger, maxTime}): each module starts stagger after the one before and turns to its letter
  const N = FLAPS.length;
  const pose = (t, { t0 = .4, stagger = .05, span = 2.2 } = {}) => {
    const K = mods.map(m => m.target);                 // flips from blank: one per character on the way
    const Tf = Math.min(.08, span / Math.max(1, ...K));
    const list = [];
    let done = 0;
    for (const m of mods) {
      const ts = t0 + m.order * stagger, k = Math.floor((t - ts) / Tf), tau = (t - ts) / Tf - k;
      if (t < ts || m.target === 0) { list.push(leaf(m, 0, -.9, 0, 0), leaf(m, Math.PI, -.9, 0, 0)); if (m.target === 0 || t >= ts) done++; continue; }
      if (k >= m.target) { list.push(leaf(m, 0, -.9, m.target, m.target), leaf(m, Math.PI, -.9, m.target, m.target)); done++; continue; }
      const a = k % N, b = (k + 1) % N;
      list.push(leaf(m, 0, -.9, b, b), leaf(m, Math.PI, -.9, a, a), leaf(m, Math.PI * tau * tau, 0, a, b));
    }
    flaps.set(list);
    const end = Math.max(...mods.map(m => t0 + m.order * stagger + m.target * Tf));
    return { done, total: mods.length, end };
  };
  const W = (x, y, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
  const bounds = [W(-BW / 2 - 13, -BH / 2 - 13, 10), W(BW / 2 + 13, -BH / 2 - 13, 10), W(-BW / 2 - 13, BH / 2 + 13, 10), W(BW / 2 + 13, BH / 2 + 13, 10),
    W(-BW / 2 + 34, -c[1], 26), W(BW / 2 - 34, -c[1], 26), W(-BW / 2 + 34, -c[1], -70), W(BW / 2 - 34, -c[1], -70)];
  return { pose, bounds, BW, BH, W, mods, cols, rows: nr, foot };
}
