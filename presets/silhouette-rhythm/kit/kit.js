/**
 * silhouette-rhythm scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.14,"halation":0.08,"paper":0.1,"grain":0.016,"vignette":0.2,"contrast":1.06,"agx":0.5});

export const fontsReady = Promise.all([
  document.fonts.load("800 1em 'Unbounded'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 1em 'Figtree'", 'Aa Ää Öß 0123'),
  document.fonts.load("700 1em 'Figtree'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
