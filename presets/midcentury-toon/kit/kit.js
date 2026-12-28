/**
 * midcentury-toon scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.14,"halation":0.12,"grain":0.022,"chroma":0.25,"vignette":0.18,"agx":0.5});

export const fontsReady = Promise.all(["700 1em 'Jost'", "500 1em 'Jost'", "400 1em 'Damion'"].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
