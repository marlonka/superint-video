/**
 * archive-lighttable scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([
  "300 1em 'Geist'", "500 1em 'Geist'", "600 1em 'Geist'", "400 1em 'Courier Prime'", "700 1em 'Courier Prime'", "700 1em 'Caveat'",
].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
