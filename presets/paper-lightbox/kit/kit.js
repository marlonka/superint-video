/**
 * paper-lightbox scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.16,"halation":0.08,"paper":0.2,"grain":0.016,"vignette":0.22,"contrast":1.05,"agx":0.55});

export const fontsReady = Promise.all(['900 1em Fraunces', '600 1em Fraunces'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
