// What every scene does round its device: the exit (the type falls away, the picture fades into the
// sweep) and the sweep colour as the grade wants it. From this project's mechanism preset
// (presets/mechanism/kit/frame.js), without its speed tag.
import { clamp, ramp, E, setText } from './kit.js';

/** The exit: k runs 1 → 0 over the last `dur` seconds before `out` (0 = no exit); gone after it. */
export function exitOf(t, out, dur = .7) {
  if (!(out > 0)) return { k: 1, gone: false, p: 0 };
  const p = ramp(t, out - dur, dur, E.in);
  return { k: 1 - p, gone: t >= out, p };
}

/** The sweep as sRGB 0..1, for the grade's fade. */
export const SWEEP = '#efeeeb';
export const sweepRGB = () => { const n = parseInt(SWEEP.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export { clamp, setText };
