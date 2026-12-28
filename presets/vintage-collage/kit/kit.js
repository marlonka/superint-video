/**
 * vintage-collage scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.06,"paper":0.26,"grain":0.024,"vignette":0.22,"contrast":1.05,"warmth":0.04,"agx":0.4});

export const fontsReady = Promise.all(['400 1em "Superint Fatface"', '400 1em "Old Standard TT"', 'italic 400 1em "Old Standard TT"', '400 1em "Courier Prime"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
