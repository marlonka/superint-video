/**
 * bauhaus-shapes scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("editorial-clean", {"bloom":0.07,"paper":0.14,"grain":0.014,"vignette":0.12,"contrast":1.05,"agx":0.35});

export const fontsReady = Promise.all(['800 1em "Outfit"', '500 1em "Outfit"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
