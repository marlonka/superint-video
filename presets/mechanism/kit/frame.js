// What every scene does round its machine: the heading (kicker and title or line), the speed tag that
// says how much the picture is slowed, the exit (type falls away, the machine fades into the sweep),
// and the sweep colour as the grade wants it.
import { clamp, ramp, E, setText } from './kit.js';

/** The exit: k runs 1 → 0 over the last `dur` seconds before `out` (0 = no exit); gone after it. */
export function exitOf(t, out, dur = .7) {
  if (!(out > 0)) return { k: 1, gone: false, p: 0 };
  const p = ramp(t, out - dur, dur, E.in);
  return { k: 1 - p, gone: t >= out, p };
}

/** The speed tag: a play mark and the rate of the picture against the machine (1/50 ×). */
export function speedTag(el, slow) {
  const s = slow > 1 ? `1/${Number(slow).toLocaleString(document.documentElement.lang || 'de', { maximumFractionDigits: 0 })} ×` : '1 ×';
  if (el.dataset.t !== s) { el.innerHTML = `<span class="play"></span><b></b>`; el.lastChild.textContent = s; el.dataset.t = s; }
}

/** The sweep as sRGB 0..1, for the grade's fade. */
export const SWEEP = '#e6e8eb';
export const sweepRGB = () => { const n = parseInt(SWEEP.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export { clamp, setText };
