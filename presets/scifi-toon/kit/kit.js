/**
 * scifi-toon scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.26,"halation":0.24,"anamorphic":0.16,"chroma":0.42,"keyLight":0.14,"relief":0.14,"grain":0.012,"vignette":0.22,"contrast":1.09,"saturation":1.12,"agx":0.65});

export const fontsReady = Promise.all(["700 1em 'Fredoka'", "600 1em 'Fredoka'", "520 1em 'Fredoka'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
