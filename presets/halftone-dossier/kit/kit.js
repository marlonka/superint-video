/**
 * halftone-dossier scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['700 1em "Oswald"', '500 1em "Oswald"', '400 1em "Courier Prime"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
