// What every scene does round its plant: the canvas at the frame's size and pixel ratio, and the
// exit (the type sinks, the picture fades into the ground). From this project's teardown preset.
import { ramp, E } from './kit.js';

export const GROUND = '#e8ebe8';

/** A 2D canvas the size of the frame; returns {g, dpr} with the transform reset and the canvas clear. */
export function rig(canvas) {
  const g = canvas.getContext('2d');
  return ({ width, height }) => {
    const dpr = window.devicePixelRatio || 1, W = Math.round(width * dpr), H = Math.round(height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    return { g, dpr };
  };
}

/** The exit: k runs 1 → 0 over the last `dur` seconds before `out` (0 = no exit); gone after it. */
export function exitOf(t, out, dur = .7) {
  if (!(out > 0)) return { k: 1, gone: false, p: 0 };
  const p = ramp(t, out - dur, dur, E.in);
  return { k: 1 - p, gone: t >= out, p };
}

/** Lays the ground colour over the whole frame at 1 - k (k = 1: nothing, k = 0: only the ground). */
export function fade(g, W, H, k) {
  if (k >= 1) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = Math.min(1, Math.max(0, 1 - k));
  g.fillStyle = GROUND; g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
}

/**
 * Washes one side of the frame back toward the ground so type over it reads: from `side` ('left'
 * or 'top') at `alpha`, clear by `reach` (a fraction of the frame).
 */
export function scrim(g, W, H, side = 'left', reach = .5, alpha = .86, hold = .62) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const left = side === 'left', gr = left ? g.createLinearGradient(0, 0, W * reach, 0) : g.createLinearGradient(0, 0, 0, H * reach);
  const n = parseInt(GROUND.slice(1), 16), rgb = `${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}`;
  gr.addColorStop(0, `rgba(${rgb}, ${alpha})`); gr.addColorStop(hold, `rgba(${rgb}, ${alpha * .8})`); gr.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = gr; g.fillRect(0, 0, left ? W * reach : W, left ? H : H * reach);
}
