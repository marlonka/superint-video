/**
 * neon-tubes signs: pictograms bent in tube, and signs that animate in frames.
 *
 * A pictogram is a list of tubes drawn in a unit box (0..1 on both axes): each tube has its
 * points, a gas role ('a' the main colour, 'b' the second, 'c' a third) and, for animated
 * signs, the frames it is lit in. A sign maker builds animation the same way: several tubes
 * mounted side by side, switched on and off by a sequencer in a fixed rhythm, so a cup steams,
 * a heart beats, an arrow chases. `picto()` draws one at any size; `frameOf()` says which frame
 * shows at a time.
 */
import { seg, arc, bez, join, tube, step, GAS, mixHex } from './neon.js';

const PI = Math.PI;
const circle = (cx, cy, r, a0 = 0, a1 = 2 * PI) => arc(cx, cy, r, a0, a1, 0.01);
const Ln = (...p) => { const out = []; for (let i = 0; i + 1 < p.length; i++) out.push(...seg(p[i], p[i + 1], 0.01)); return join(out); };

/**
 * The pictograms. frames: how many frames the sign's sequence has; a tube without `f` is lit
 * in every frame.
 */
export const PICTO = {
  // an arrow pointing down, its three chevrons chasing toward the tip
  arrow: { frames: 4, tubes: [
    { pts: Ln([0.5, 0.02], [0.5, 0.42]), g: 'a' },
    { pts: Ln([0.24, 0.3], [0.5, 0.52], [0.76, 0.3]), g: 'b', f: [1, 2, 3] },
    { pts: Ln([0.24, 0.5], [0.5, 0.72], [0.76, 0.5]), g: 'b', f: [2, 3] },
    { pts: Ln([0.24, 0.7], [0.5, 0.92], [0.76, 0.7]), g: 'b', f: [3] },
  ] },
  // a cup on its saucer, steam rising in three frames
  cup: { frames: 3, tubes: [
    { pts: join(Ln([0.2, 0.42], [0.66, 0.42]), bez([0.66, 0.42], [0.66, 0.78], [0.43, 0.8]), bez([0.43, 0.8], [0.2, 0.78], [0.2, 0.42])), g: 'a' },
    { pts: join(arc(0.7, 0.55, 0.075, -PI / 2, PI / 2, 0.01)), g: 'a' },
    { pts: Ln([0.1, 0.88], [0.76, 0.88]), g: 'b' },
    { pts: bez([0.32, 0.34], [0.26, 0.26], [0.36, 0.2], [0.3, 0.1]), g: 'c', f: [0] },
    { pts: bez([0.44, 0.34], [0.38, 0.25], [0.48, 0.18], [0.42, 0.06]), g: 'c', f: [1] },
    { pts: bez([0.56, 0.34], [0.5, 0.26], [0.6, 0.2], [0.54, 0.1]), g: 'c', f: [2] },
  ] },
  // a heart that beats: small, large, small
  heart: { frames: 2, tubes: [
    { pts: heart(0.5, 0.52, 0.36), g: 'a', f: [1] },
    { pts: heart(0.5, 0.52, 0.27), g: 'a', f: [0] },
    { pts: Ln([0.08, 0.2], [0.16, 0.12]), g: 'b', f: [1] }, { pts: Ln([0.84, 0.12], [0.92, 0.2]), g: 'b', f: [1] },
  ] },
  // a light bulb with rays that blink: an idea
  bulb: { frames: 2, tubes: [
    { pts: join(bez([0.4, 0.68], [0.4, 0.56], [0.28, 0.5], [0.28, 0.36]), arc(0.5, 0.36, 0.22, PI, 2 * PI, 0.01), bez([0.72, 0.36], [0.72, 0.5], [0.6, 0.56], [0.6, 0.68])), g: 'a' },
    { pts: Ln([0.4, 0.74], [0.6, 0.74]), g: 'b' }, { pts: Ln([0.42, 0.81], [0.58, 0.81]), g: 'b' },
    { pts: Ln([0.45, 0.6], [0.47, 0.42], [0.5, 0.5], [0.53, 0.42], [0.55, 0.6]), g: 'c' },
    { pts: Ln([0.5, 0.04], [0.5, 0.1]), g: 'c', f: [1] }, { pts: Ln([0.16, 0.18], [0.2, 0.22]), g: 'c', f: [1] }, { pts: Ln([0.84, 0.18], [0.8, 0.22]), g: 'c', f: [1] },
    { pts: Ln([0.06, 0.4], [0.12, 0.4]), g: 'c', f: [1] }, { pts: Ln([0.94, 0.4], [0.88, 0.4]), g: 'c', f: [1] },
  ] },
  // a star that twinkles
  star: { frames: 2, tubes: [
    { pts: star(0.5, 0.52, 0.4, 0.17), g: 'a' },
    { pts: Ln([0.86, 0.08], [0.86, 0.2]), g: 'b', f: [1] }, { pts: Ln([0.8, 0.14], [0.92, 0.14]), g: 'b', f: [1] },
    { pts: Ln([0.12, 0.8], [0.12, 0.9]), g: 'b', f: [0] }, { pts: Ln([0.07, 0.85], [0.17, 0.85]), g: 'b', f: [0] },
  ] },
};

function heart(cx, cy, r) {
  const out = [];
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * 2 * PI;
    const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push([cx + (x / 17) * r, cy - (y / 17) * r]);
  }
  return out;
}
function star(cx, cy, R, r) {
  const out = [];
  for (let i = 0; i <= 10; i++) { const a = -PI / 2 + (i * PI) / 5, k = i % 2 ? r : R; out.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]); }
  return Ln(...out);
}

/** The frame a sign with `n` frames shows at `time`, stepping `fps` times a second from `at`. */
export const frameOf = (time, n, { fps = 2.5, at = 0 } = {}) => (time < at ? 0 : step(time - at, fps) % n);

/**
 * Draws pictogram `name` in a box of s px with its top-left at (x, y). gases: {a, b, c} gas
 * names; power: a number or a function (tube index) → power; frame: the sequencer's frame (an
 * unlit tube shows as glass). w: tube width as a share of s.
 */
export function picto(N, name, x, y, s, { gases = { a: 'pink', b: 'cyan', c: 'white' }, power = 1, frame = 0, w = 0.045, clips = true } = {}) {
  const P = PICTO[name] || PICTO.star;
  P.tubes.forEach((T, i) => {
    const on = !T.f || T.f.includes(frame % P.frames);
    const p = (typeof power === 'function' ? power(i) : power) * (on ? 1 : 0);
    const pts = T.pts.map(([px, py]) => [x + px * s, y + py * s]);
    const len = pts.reduce((a, q, k) => (k ? a + Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]) : 0), 0);
    tube(N, pts, { gas: gases[T.g] || 'pink', power: p, w: s * w, clips: clips && len > s * 0.5 ? [len * 0.3, len * 0.7] : [] });
  });
}

// ---------------------------------------------------------------- digits

// the seven strokes of a digit cell 0.56 wide and 1 tall; each stroke is its own tube
const SEG = {
  a: [[0.1, 0], [0.46, 0]], b: [[0.53, 0.07], [0.53, 0.43]], c: [[0.53, 0.57], [0.53, 0.93]],
  d: [[0.1, 1], [0.46, 1]], e: [[0.03, 0.57], [0.03, 0.93]], f: [[0.03, 0.07], [0.03, 0.43]], g: [[0.1, 0.5], [0.46, 0.5]],
};
const LIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
const SLANT = 0.09;
const cellOf = ch => (/[0-9-]/.test(ch) ? 'digit' : ch === '.' || ch === ',' ? 'dot' : 'gap');
const ADV = { digit: 0.76, dot: 0.26, gap: 0.3 };

/** The width of a number in tube digits `h` px tall. */
export const measureDigits = (str, h) => [...String(str)].reduce((a, ch) => a + ADV[cellOf(ch)] * h, 0) - 0.2 * h;

/**
 * A number in tube digits, the way price boards and scoreboards bend it: seven straight tubes
 * per digit, each with its electrodes, the unlit ones showing as glass. `layout` sets the cells
 * (the final number, so the sign does not move while it counts); `str` is what is lit,
 * right-aligned in those cells. (x, y) is the top left; h the digit height. power: a number or
 * a function (cell, stroke) → power. Returns the width.
 */
export function digits(N, layout, str, x, y, h, { gas = 'gold', power = 1, w = 0.075 } = {}) {
  const cells = [...String(layout)], shown = [...String(str)];
  const lit = cells.map((_, i) => shown[shown.length - cells.length + i] ?? ' ');
  // unlit strokes in darker glass than a sign's, so the lit ones read as the number
  const G = typeof gas === 'string' ? GAS[gas] || GAS.gold : gas, dim = { ...G, glass: mixHex(G.glass, '#000000', 0.72) };
  let cx = x;
  cells.forEach((ch, i) => {
    const kind = cellOf(ch), on = lit[i];
    const P = s => (typeof power === 'function' ? power(i, s) : power);
    const at = ([px, py]) => [cx + (px + (1 - py) * SLANT) * h, y + py * h];
    if (kind === 'digit') {
      for (const [s, [p0, p1]] of Object.entries(SEG)) {
        const lit1 = (LIT[on] || '').includes(s);
        tube(N, seg(at(p0), at(p1), Math.max(2, h * 0.02)), { gas: lit1 ? G : dim, power: lit1 ? P(s) : 0, w: h * w, endLen: h * 0.045 });
      }
    } else if (kind === 'dot') {
      const [dx, dy] = at([0.06, 0.97]);
      const lit1 = on === '.' || on === ',';
      tube(N, arc(dx, dy - h * 0.035, h * 0.035, 0, 2 * PI, 2), { gas: lit1 ? G : dim, power: lit1 ? P('dot') : 0, w: h * w, closed: true, ends: false });
    }
    cx += ADV[kind] * h;
  });
  return cx - x - 0.2 * h;
}

/** Whether stroke `s` of cell `i` is lit when `str` shows in the cells of `layout` (see digits). */
export function strokeLit(layout, str, i, s) {
  const cells = [...String(layout)], shown = [...String(str)];
  const on = shown[shown.length - cells.length + i] ?? ' ';
  return s === 'dot' ? on === '.' || on === ',' : (LIT[on] || '').includes(s);
}
