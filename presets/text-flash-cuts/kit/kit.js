/**
 * text-flash-cuts scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(['560 1em "Bodoni Moda"', 'italic 480 1em "Bodoni Moda"', '400 1em "DM Mono"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
