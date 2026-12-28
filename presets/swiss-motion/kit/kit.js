/**
 * swiss-motion scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("editorial-clean", {"bloom":0.06,"paper":0.1,"grain":0.012,"vignette":0.1,"contrast":1.04,"agx":0.35});

export const fontsReady = Promise.all(['760 1em "Inter Tight"', '480 1em "Inter Tight"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
