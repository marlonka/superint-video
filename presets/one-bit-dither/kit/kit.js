/**
 * one-bit-dither scene kit: the style-neutral helpers every block shares (lists, numbers, the
 * plan kept per props, the check camera). The medium is in grey.js (the pictures, rendered grey
 * in code), print.js (a picture framed, lit and set in dots for a box, and how a print comes in)
 * and bits.js (the two-ink grid every frame is set on: dithering, type, marks, scans). Every
 * function is a pure function of its arguments, so seeking backwards or jumping gives the same
 * picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}): the faces the grid sets its type in. */
export const fontsReady = Promise.all([
  document.fonts.load("700 24px 'Jost'"),
  document.fonts.load("500 24px 'Jost'"),
  document.fonts.load("700 24px 'Courier Prime'"),
  document.fonts.load("400 24px 'Courier Prime'"),
]).then(() => document.fonts.ready);

/**
 * Builds a scene's plan once per distinct key (the format and the props it depends on):
 * `const plan = keyed(context => {...})`, then `plan(context, key)` in render.
 */
export function keyed(build) {
  let key = null, built = null;
  return (context, k) => {
    if (built === null || k !== key) { key = k; built = build(context); }
    return built;
  };
}

/** Splits a list prop into trimmed items: one per line, or separated by `;` (empty items dropped). */
export const items = text => String(text ?? '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);

/** Numbers from a list prop ("12; 7,5; 30" or "12, 7.5, 30"): German decimal commas allowed after `;`. */
export function numbers(text) {
  const s = String(text ?? '');
  const parts = s.includes(';') ? s.split(';') : s.split(/[,\s]+/);
  return parts.map(p => Number(p.trim().replace(/\s/g, '').replace(',', '.'))).filter(Number.isFinite);
}

/** A number as German or English prose wants it. */
export function formatNumber(value, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  return Number(value).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Check camera for close-ups with `superint-video review --camera x,y,zoom` (grid crop). */
export const checkCameraProps = {
  camX: { type: 'number', default: 0, label: 'Check camera x' },
  camY: { type: 'number', default: 0, label: 'Check camera y' },
  camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
};
export const checkCamera = props => props.camZ > 0 ? { x: props.camX, y: props.camY, z: props.camZ } : null;
