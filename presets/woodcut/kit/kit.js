/**
 * woodcut scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(["900 1em 'Vollkorn'", "700 1em 'Vollkorn'"].map(f => Promise.all([document.fonts.load(f, 'Aa Ää Öß 0123'), document.fonts.load(f, 'ő€')]))).then(() => document.fonts.ready);
