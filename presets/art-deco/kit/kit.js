/**
 * art-deco scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['400 1em "Superint Marquee"', '300 1em "Superint Deco Sans"', '400 1em "Superint Deco Sans"', '600 1em "Superint Deco Sans"', '700 1em "Superint Deco Sans"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
