import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.3,"paperFibers":0.32,"relief":0.22,"keyLight":0.16,"grain":0.014,"vignette":0.16,"contrast":1.08,"agx":0.36});
/**
 * stick-figure scene kit: the style-neutral helpers every block shares (lists, numbers, the
 * plan kept per props). The medium is in rig.js (the people: skeleton, poses, springs, walks,
 * drawing), pen.js (the paper, the one even line and its arrows, boxes and curves), cast.js
 * (gestures, groups and hands built on the rig), world.js (hills, houses, barns, fields,
 * benches, clouds: places in the same line) and type.js (the speaker's sans and the
 * note-taker's hand, laid out so figures can point at words). Every function is a pure
 * function of its arguments, so seeking backwards or jumping gives the same picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}): the faces of both voices. */
export const fontsReady = Promise.all([
  document.fonts.load("700 24px 'Jost'"),
  document.fonts.load("500 24px 'Jost'"),
  document.fonts.load("700 24px 'Caveat'"),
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

/** Text without the `*accent*` marks, for the data-prop proxies and the check. */
export const plain = text => String(text ?? '').replace(/\*/g, '');
