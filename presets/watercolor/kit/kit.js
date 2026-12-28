/**
 * watercolor scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([
  document.fonts.load("600 64px 'Fraunces'", 'Aa Ää Öß 0123'), document.fonts.load("600 64px 'Fraunces'", 'ő'),
  document.fonts.load("italic 400 64px 'Fraunces'", 'Aa Ää Öß 0123'), document.fonts.load("italic 400 64px 'Fraunces'", 'ő'),
]).then(() => document.fonts.ready);
