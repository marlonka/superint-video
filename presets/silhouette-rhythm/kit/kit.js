/**
 * silhouette-rhythm scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("editorial-clean", {"bloom":0.16,"halation":0.14,"anamorphic":0.08,"paper":0.2,"relief":0.28,"keyLight":0.16,"grain":0.014,"vignette":0.22,"contrast":1.1,"saturation":1.1,"agx":0.5});

export const fontsReady = Promise.all([
  document.fonts.load("800 1em 'Unbounded'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 1em 'Figtree'", 'Aa Ää Öß 0123'),
  document.fonts.load("700 1em 'Figtree'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
