/**
 * kino-montage scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all(["400 1em 'Anton'", "500 1em 'Jost'", "700 1em 'Jost'"].map(f => Promise.all([document.fonts.load(f, 'Aa Ää Öß 0123'), document.fonts.load(f, 'ő€')]))).then(() => document.fonts.ready);
