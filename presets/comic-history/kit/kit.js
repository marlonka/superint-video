/**
 * comic-history scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.12,"halation":0.1,"grain":0.02,"chroma":0.2,"vignette":0.16,"agx":0.45});

export const fontsReady = Promise.all(["900 1em 'Fraunces'", "600 1em 'Fraunces'", "700 1em 'Comic Neue'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
