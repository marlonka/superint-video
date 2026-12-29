/**
 * pixel-rpg scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("diorama-lens", {"bloom":0.18,"halation":0.08,"anamorphic":0.08,"grain":0.008,"chroma":0.28,"vignette":0.18,"scanlines":0.075,"agx":0.50});

export const fontsReady = Promise.all([document.fonts.load("400 18.6667px 'Jersey 10'", 'Aa Ää Öß 0123'), document.fonts.load("400 18.6667px 'Jersey 10'", 'ő')]).then(() => document.fonts.ready);
