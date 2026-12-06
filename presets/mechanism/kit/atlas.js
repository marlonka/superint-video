// The characters printed on drums and flaps: one canvas of square cells, white on black, uploaded to
// the renderer (Engine.atlas). Cells 0-9 are the figures of a counter's drums (in the mono face);
// from cell 10 come the characters of a split-flap board in the film's font, drawn wider than they are
// so they come out right on a flap taller than it is wide.
import { fontFamily } from '/runtime/scene.js';

/** The order a split-flap module turns through (index 0 is the blank flap). */
export const FLAPS = " ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789.,-'/&:";
export const COLS = 8;

export function makeAtlas({ cell = 128, flapAspect = 1.45, drumAspect = 1 } = {}) {
  const n = 10 + FLAPS.length, rows = Math.ceil(n / COLS);
  const c = document.createElement('canvas');
  c.width = COLS * cell; c.height = rows * cell;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const put = (i, ch, font, sx, size, base) => {
    const x = (i % COLS) * cell, y = Math.floor(i / COLS) * cell;
    g.save(); g.beginPath(); g.rect(x, y, cell, cell); g.clip();
    g.translate(x + cell / 2, y + cell * base); g.scale(sx, 1);
    g.font = `${font.w} ${size * cell}px ${font.f}`;
    g.fillText(ch, 0, 0); g.restore();
  };
  for (let d = 0; d < 10; d++) put(d, String(d), { w: 700, f: "'JetBrains Mono', monospace" }, drumAspect, .92, .84);
  const film = fontFamily("'Jost', sans-serif");
  for (let i = 0; i < FLAPS.length; i++) put(10 + i, FLAPS[i], { w: 500, f: film }, flapAspect, .7, .755);
  return { canvas: c, cols: COLS, rows, flap: ch => { const k = FLAPS.indexOf(ch); return k < 0 ? 10 : 10 + k; } };
}
