/**
 * red-papercut scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.08,"paper":0.24,"grain":0.018,"vignette":0.2,"contrast":1.06,"agx":0.45});

export const fontsReady = Promise.all([
  document.fonts.load("400 1em 'Rakkas'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 1em 'Alegreya'", 'Aa Ää Öß 0123'),
  document.fonts.load("700 1em 'Alegreya'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
