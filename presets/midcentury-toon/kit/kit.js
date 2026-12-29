/**
 * midcentury-toon scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"paper":0.28,"paperFibers":0.3,"relief":0.24,"keyLight":0.16,"bloom":0.12,"halation":0.14,"grain":0.018,"vignette":0.22,"contrast":1.08,"saturation":1.09,"agx":0.5});

export const fontsReady = Promise.all(["700 1em 'Jost'", "500 1em 'Jost'", "400 1em 'Damion'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
