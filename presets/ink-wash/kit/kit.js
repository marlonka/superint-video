/**
 * ink-wash scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.26,"grain":0.014,"vignette":0.12,"contrast":1.05,"warmth":0.02,"agx":0.3});

export const fontsReady = document.fonts.load("400 1em 'Yuji Syuku'", 'Aa Ää Öß 0123').then(() => document.fonts.ready);
