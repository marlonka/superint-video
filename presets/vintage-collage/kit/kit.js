/**
 * vintage-collage scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"paper":0.42,"paperFibers":0.45,"relief":0.44,"keyLight":0.18,"bloom":0.08,"halation":0.08,"grain":0.018,"vignette":0.24,"contrast":1.09,"agx":0.46});

export const fontsReady = Promise.all(['400 1em "Superint Fatface"', '400 1em "Old Standard TT"', 'italic 400 1em "Old Standard TT"', '400 1em "Courier Prime"'].map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);
