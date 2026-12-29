/**
 * swiss-motion scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.34,"paperFibers":0.35,"relief":0.3,"keyLight":0.16,"grain":0.015,"vignette":0.18,"contrast":1.09,"saturation":1.1,"agx":0.38});

export const fontsReady = Promise.all(['760 1em "Inter Tight"', '480 1em "Inter Tight"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
