/**
 * gilded-illumination scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['500 1em "Grenze Gotisch"', '700 1em "Grenze Gotisch"', '800 1em "Grenze Gotisch"', '400 1em "Superint Scriptorium"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
