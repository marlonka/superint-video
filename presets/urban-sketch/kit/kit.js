/**
 * urban-sketch scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([document.fonts.load("400 64px 'Bad Script'", 'Aa Ää Öß 0123'), document.fonts.load("400 64px 'Bad Script'", 'ő')]).then(() => document.fonts.ready);
