/**
 * cel-anime-80s scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.26,"halation":0.36,"anamorphic":0.18,"grain":0.006,"chroma":0.48,"vignette":0.08,"keyLight":0.12,"agx":0.68});

export const fontsReady = Promise.all(["italic 900 1em 'Kanit'", "500 1em 'Jost'", "700 1em 'Jost'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
