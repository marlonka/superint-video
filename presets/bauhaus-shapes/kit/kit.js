/**
 * bauhaus-shapes scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.36,"paperFibers":0.38,"relief":0.32,"keyLight":0.16,"grain":0.016,"vignette":0.18,"contrast":1.09,"saturation":1.09,"agx":0.38});

export const fontsReady = Promise.all(['800 1em "Outfit"', '500 1em "Outfit"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
