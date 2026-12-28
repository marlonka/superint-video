/**
 * manga-panels scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.22,"grain":0.018,"vignette":0.12,"contrast":1.07,"warmth":0.01,"agx":0.3});

export const fontsReady = Promise.all(["400 1em 'Dela Gothic One'", "700 1em 'Shantell Sans'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
