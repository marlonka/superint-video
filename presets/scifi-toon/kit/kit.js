/**
 * scifi-toon scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.2,"halation":0.2,"grain":0.018,"chroma":0.4,"vignette":0.18,"agx":0.6});

export const fontsReady = Promise.all(["700 1em 'Fredoka'", "600 1em 'Fredoka'", "520 1em 'Fredoka'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
