/**
 * silkscreen-poster scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['400 1em "League Gothic"', '600 1em "League Spartan"', '800 1em "League Spartan"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
