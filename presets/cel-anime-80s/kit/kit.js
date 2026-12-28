/**
 * cel-anime-80s scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.24,"halation":0.30,"grain":0.008,"chroma":0.45,"vignette":0.08,"agx":0.65});

export const fontsReady = Promise.all(["italic 900 1em 'Kanit'", "500 1em 'Jost'", "700 1em 'Jost'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
