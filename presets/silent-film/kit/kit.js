/**
 * silent-film scene kit: the helpers every block shares. The medium is in film.js (the print:
 * grain, weave, flicker, halation, dust and scratches, the gate, tints, the iris), the lettering
 * in type.js, the cards' ornament in ornament.js, and what is filmed in stage.js (sets and
 * figures), news.js (the newspaper), map.js (the newsreel map), lights.js (a sign in bulbs) and
 * picto.js (counted figures). Every function is a pure function of time and its arguments, so
 * seeking backwards or jumping gives the same picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all([
  document.fonts.load("64px 'Sorts Mill Goudy'", 'Aa Ää Öß 0123'),
  document.fonts.load("64px 'Sorts Mill Goudy'", 'ő'),
  document.fonts.load("italic 64px 'Sorts Mill Goudy'", 'Aa Ää Öß 0123'),
  document.fonts.load("italic 64px 'Sorts Mill Goudy'", 'ő'),
  document.fonts.load("64px 'League Gothic'", 'AÄÖÜ 0123'),
  document.fonts.load("64px 'League Gothic'", 'Ő'),
]).then(() => document.fonts.ready);

export const clamp01 = v => Math.max(0, Math.min(1, v));

/**
 * Builds once per frame size (and per `extra` key, for props that change the layout): a canvas
 * made at one size is wrong at another.
 */
export function bySize(build, extra = () => '') {
  let built = null, key = '';
  return context => {
    const k = `${context.width}x${context.height}/${extra(context)}`;
    if (k !== key) { built = build(context); key = k; }
    return built;
  };
}

/** Locale-formatted count from `from` to `to` driven by progress p. */
export function count(p, from, to, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  const value = from + (to - from) * clamp01(p);
  return value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
