/**
 * shadow-puppet scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.18,"halation":0.14,"paper":0.16,"grain":0.02,"vignette":0.26,"contrast":1.06,"agx":0.55});

export const fontsReady = Promise.all([
  document.fonts.load("500 1em 'Eczar'", 'Aa Ää Öß 0123'),
  document.fonts.load("800 1em 'Eczar'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
