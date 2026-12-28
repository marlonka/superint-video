/**
 * tablet-sketch scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.16,"grain":0.012,"vignette":0.08,"contrast":1.04,"warmth":0.02,"agx":0.3});

export const fontsReady = Promise.all(['500 1em "Mali"', '700 1em "Mali"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ²'))).then(() => document.fonts.ready);
