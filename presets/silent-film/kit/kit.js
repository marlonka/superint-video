/**
 * silent-film scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([
  document.fonts.load("64px 'Sorts Mill Goudy'", 'Aa Ää Öß 0123'),
  document.fonts.load("64px 'Sorts Mill Goudy'", 'ő'),
  document.fonts.load("italic 64px 'Sorts Mill Goudy'", 'Aa Ää Öß 0123'),
  document.fonts.load("italic 64px 'Sorts Mill Goudy'", 'ő'),
  document.fonts.load("64px 'League Gothic'", 'AÄÖÜ 0123'),
  document.fonts.load("64px 'League Gothic'", 'Ő'),
]).then(() => document.fonts.ready);
