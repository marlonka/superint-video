/**
 * chalkboard scene kit: the style-neutral helpers every preset shares (motion, text, layout).
 * The medium itself is in chalk.js (the board, the chalk, wipes and the things on the tray),
 * hand.js (the teacher's print, letter by letter) and motifs.js (the drawings a teacher puts
 * on a board: frames, arrows, number lines, graphs, people, places, things). Every function is
 * a pure function of time/frame and its arguments, so seeking backwards or jumping gives the
 * same picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}): the hand is drawn, not set, so only the document must be ready. */
export const fontsReady = document.fonts.ready;

export const clamp01 = v => Math.max(0, Math.min(1, v));

/**
 * Builds a scene's layout once per distinct key (the format and the props it depends on):
 * `const layout = keyed((context, key) => {...})`, then `layout(context, key)` in render.
 */
export function keyed(build) {
  let key = null, built = null;
  return (context, k) => {
    if (built === null || k !== key) { key = k; built = build(context); }
    return built;
  };
}

/** Splits a comma-separated prop into trimmed items (empty items dropped). */
export const items = text => String(text ?? '').split(',').map(s => s.trim()).filter(Boolean);

/** Numbers from a comma-separated prop ("1,5; 2" style decimals with a comma are not allowed: use dots). */
export const numbers = text => String(text ?? '').split(/[;,\s]+/).map(Number).filter(Number.isFinite);

/** A number as German or English prose wants it. */
export function formatNumber(value, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  return Number(value).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
