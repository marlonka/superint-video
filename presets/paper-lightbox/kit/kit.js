/**
 * paper-lightbox scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.24,"halation":0.22,"anamorphic":0.08,"paper":0.36,"paperFibers":0.35,"relief":0.38,"keyLight":0.16,"grain":0.014,"vignette":0.26,"contrast":1.08,"agx":0.60});

export const fontsReady = Promise.all(['900 1em Fraunces', '600 1em Fraunces'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
