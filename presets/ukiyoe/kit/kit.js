/**
 * ukiyoe scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.44,"paperFibers":0.5,"relief":0.28,"keyLight":0.14,"grain":0.016,"vignette":0.18,"contrast":1.09,"saturation":1.08,"agx":0.38});

export const fontsReady = Promise.all(["800 1em 'Shippori Mincho B1'", "600 1em 'Shippori Mincho B1'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
