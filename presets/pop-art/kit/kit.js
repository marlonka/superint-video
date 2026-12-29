/**
 * pop-art scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("print-press", {"paper":0.3,"paperFibers":0.3,"relief":0.34,"keyLight":0.16,"grain":0.018,"vignette":0.18,"contrast":1.1,"saturation":1.12,"agx":0.42});

export const fontsReady = Promise.all(['400 1em "Bangers"', '400 1em "Comic Neue"', '700 1em "Comic Neue"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
