/**
 * lowpoly-island scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['500 1em "Rubik"', '700 1em "Rubik"', '800 1em "Rubik"', '900 1em "Rubik"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ẞ'))).then(() => document.fonts.ready);
