/**
 * comic-history scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.32,"paperFibers":0.34,"relief":0.28,"keyLight":0.16,"halation":0.1,"bloom":0.08,"grain":0.018,"vignette":0.22,"contrast":1.08,"saturation":1.08,"agx":0.44});

export const fontsReady = Promise.all(["900 1em 'Fraunces'", "600 1em 'Fraunces'", "700 1em 'Comic Neue'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
