/**
 * ukiyoe scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.28,"grain":0.018,"vignette":0.12,"contrast":1.06,"warmth":0.03,"agx":0.35});

export const fontsReady = Promise.all(["800 1em 'Shippori Mincho B1'", "600 1em 'Shippori Mincho B1'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
