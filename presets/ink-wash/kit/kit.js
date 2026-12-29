/**
 * ink-wash scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.42,"paperFibers":0.48,"relief":0.22,"keyLight":0.16,"grain":0.015,"vignette":0.2,"contrast":1.1,"agx":0.36});

export const fontsReady = document.fonts.load("400 1em 'Yuji Syuku'", 'Aa Ää Öß 0123').then(() => document.fonts.ready);
