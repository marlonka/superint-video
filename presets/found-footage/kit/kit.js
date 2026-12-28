/**
 * found-footage scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([
  "500 1em 'Geist'", "600 1em 'Geist'", "700 1em 'Geist'", "800 1em 'Geist'", "500 1em 'Jost'", "700 1em 'Jost'", "700 1em 'Caveat'", "400 1em 'Courier Prime'",
].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
