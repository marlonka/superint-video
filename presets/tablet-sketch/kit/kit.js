/**
 * tablet-sketch scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.24,"paperFibers":0.22,"relief":0.22,"keyLight":0.16,"bloom":0.06,"grain":0.012,"vignette":0.16,"contrast":1.08,"agx":0.4});

export const fontsReady = Promise.all(['500 1em "Mali"', '700 1em "Mali"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ²'))).then(() => document.fonts.ready);
