/**
 * manga-panels scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.38,"paperFibers":0.42,"relief":0.28,"keyLight":0.14,"grain":0.02,"vignette":0.16,"contrast":1.12,"agx":0.32});

export const fontsReady = Promise.all(["400 1em 'Dela Gothic One'", "700 1em 'Shantell Sans'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
