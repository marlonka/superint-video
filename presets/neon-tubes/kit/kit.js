/**
 * neon-tubes scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([document.fonts.load("400 64px 'Tilt Neon'", 'Aa Ää Öß 0123'), document.fonts.load("400 64px 'Tilt Neon'", 'ő')]).then(() => document.fonts.ready);
