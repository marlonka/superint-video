/**
 * rubber-hose scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"paper":0.24,"paperFibers":0.25,"relief":0.2,"keyLight":0.18,"bloom":0.14,"halation":0.18,"grain":0.024,"vignette":0.28,"contrast":1.1,"warmth":0.05,"agx":0.52});

export const fontsReady = Promise.all(["900 1em 'Fraunces'", "640 1em 'Fraunces'", "400 1em 'Fraunces'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
