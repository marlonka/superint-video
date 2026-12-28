/**
 * pop-art scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.2,"grain":0.016,"vignette":0.1,"contrast":1.07,"saturation":1.08,"agx":0.3});

export const fontsReady = Promise.all(['400 1em "Bangers"', '400 1em "Comic Neue"', '700 1em "Comic Neue"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
