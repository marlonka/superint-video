import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.32,"paperFibers":0.34,"relief":0.24,"keyLight":0.16,"grain":0.014,"vignette":0.16,"contrast":1.08,"saturation":1.07,"agx":0.36});
/**
 * sketchnote scene kit: the style-neutral helpers every preset shares (time, text, layout).
 * The medium itself is in page.js (the paper, the fineliner, the markers, the camera and the
 * order things are drawn in), hand.js (the note-taker's hand, letter by letter) and notes.js
 * (what a note-taker draws: lettering styles, containers, arrows, icons, people, charts). Every
 * function is a pure function of time/frame and its arguments, so seeking backwards or jumping
 * gives the same picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}): every word is drawn, not set, so only the document must be ready. */
export const fontsReady = document.fonts.ready;

export const clamp01 = v => Math.max(0, Math.min(1, v));

/**
 * Builds a scene's layout once per distinct key (the format and the props it depends on):
 * `const layout = keyed(context => {...})`, then `layout(context, key)` in render.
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

/** Check camera for close-ups with `superint-video review --camera x,y,zoom`. */
export const checkCameraProps = {
  camX: { type: 'number', default: 0, label: 'Check camera x' },
  camY: { type: 'number', default: 0, label: 'Check camera y' },
  camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
};
export const checkCamera = props => props.camZ > 0 ? { x: props.camX, y: props.camY, z: props.camZ } : null;
