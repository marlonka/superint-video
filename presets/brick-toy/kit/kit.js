/**
 * brick-toy scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['400 1em "Geist"', '500 1em "Geist"', '600 1em "Geist"', '700 1em "Geist"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ẞ'))).then(() => document.fonts.ready);
