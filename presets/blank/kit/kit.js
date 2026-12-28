/**
 * blank scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = document.fonts.load('700 1em Geist').then(() => document.fonts.ready);
