/**
 * whiteboard scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("editorial-clean", {"bloom":0.05,"grain":0.008,"vignette":0.08,"contrast":1.03,"agx":0.25});

export const fontsReady = Promise.all(['400 1em "Shantell Sans"', '700 1em "Shantell Sans"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ²'))).then(() => document.fonts.ready);
