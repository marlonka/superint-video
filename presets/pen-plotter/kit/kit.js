/**
 * pen-plotter scene kit: the style-neutral helpers every scene shares (time, motion, the sizes a world
 * is built for, edit targets). The medium is in plotter.js (the machine, its light and camera),
 * plot.js (pens, strokes, the job and the ink), letters.js (the plotter's own lettering), terrain.js
 * (an invented landscape and its contours) and engine.js with shaders.js (the renderer). Every
 * function is a pure function of time and its arguments, so seeking backwards or jumping gives the
 * same picture as playback. From this project's data-sculpture kit (presets/data-sculpture/kit/kit.js).
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

export const clamp01 = v => Math.max(0, Math.min(1, v));

/** Smooth 0→1 between two times (seconds), eased. */
export const between = (time, from, to, easing = ease.inOutCubic) =>
  interpolate(time, [from, to], [0, 1], { ease: easing });

/**
 * Like a memo, but builds again when the frame size or the key changes (Studio switching formats or
 * props): a WebGL world made at one size is wrong at another.
 */
export function bySize(build, extra = () => '') {
  let built = null, key = '';
  return context => {
    const k = `${context.width}x${context.height}/${extra(context)}`;
    if (k !== key) { built = build(context); key = k; }
    return built;
  };
}

/**
 * An edit target for a text the plotter writes: an element marked with data-prop, laid over the
 * written words in transparent type, so Studio can find the text and let the user retype it. box in
 * frame pixels, or null while nothing of the text is on the sheet yet.
 */
export function ghost(el, text, box) {
  if (el.dataset.t !== text) { el.textContent = text; el.dataset.t = text; }
  if (!box || !text) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.style.left = `${box.x}px`; el.style.top = `${box.y}px`; el.style.width = `${box.w}px`; el.style.height = `${box.h}px`;
}

/** An actor box {id, x, y, w, h} from a frame box. */
export const actor = (id, b) => ({ id, x: b.x, y: b.y, w: b.w, h: b.h });

/** German number formatting: 1.234,5 */
export const fmt = (v, decimals = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
