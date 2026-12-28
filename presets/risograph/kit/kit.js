/**
 * risograph scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['860 1em Archivo', '620 1em Archivo'].map(f => document.fonts.load(f, 'Aa Ää Öß'))).then(() => document.fonts.ready);
