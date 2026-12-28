/**
 * spy-titles scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("cel-film", {"bloom":0.18,"halation":0.16,"grain":0.022,"chroma":0.35,"vignette":0.24,"agx":0.55});

export const fontsReady = Promise.all(['860 1em "Big Shoulders"', '600 1em "Big Shoulders"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
