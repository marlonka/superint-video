/**
 * scratch-film scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([document.fonts.load("700 1em 'Amatic SC'", 'Aa Ää Öß 0123'), document.fonts.load("700 1em 'Amatic SC'", 'ő€')]).then(() => document.fonts.ready);
