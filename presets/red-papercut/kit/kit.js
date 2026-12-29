/**
 * red-papercut scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.10,"halation":0.08,"paper":0.38,"paperFibers":0.40,"relief":0.42,"keyLight":0.15,"grain":0.016,"vignette":0.24,"contrast":1.08,"agx":0.48});

export const fontsReady = Promise.all([
  document.fonts.load("400 1em 'Rakkas'", 'Aa Ää Öß 0123'),
  document.fonts.load("500 1em 'Alegreya'", 'Aa Ää Öß 0123'),
  document.fonts.load("700 1em 'Alegreya'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
