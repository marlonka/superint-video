/**
 * double-exposure scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(["500 1em 'Cormorant Garamond'", "400 1em 'Cormorant Garamond'", "italic 500 1em 'Cormorant Garamond'", "500 1em 'Jost'", "700 1em 'Cormorant Figures'"].map(f => Promise.all([document.fonts.load(f, 'Aa Ää Öß 0123'), document.fonts.load(f, 'ő€')]))).then(() => document.fonts.ready);
