/**
 * rubber-hose scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.12,"halation":0.08,"grain":0.028,"chroma":0.18,"vignette":0.26,"agx":0.45});

export const fontsReady = Promise.all(["900 1em 'Fraunces'", "640 1em 'Fraunces'", "400 1em 'Fraunces'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
