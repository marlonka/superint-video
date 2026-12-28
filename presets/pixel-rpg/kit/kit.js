/**
 * pixel-rpg scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("diorama-lens", {"bloom":0.14,"halation":0.06,"grain":0.01,"chroma":0.22,"vignette":0.16,"agx":0.45});

export const fontsReady = Promise.all([document.fonts.load("400 18.6667px 'Jersey 10'", 'Aa Ää Öß 0123'), document.fonts.load("400 18.6667px 'Jersey 10'", 'ő')]).then(() => document.fonts.ready);
