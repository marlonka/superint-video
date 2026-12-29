/**
 * shadow-puppet scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("tactile-depth", {"bloom":0.24,"halation":0.3,"anamorphic":0.08,"paper":0.34,"paperFibers":0.4,"relief":0.3,"keyLight":0.24,"grain":0.016,"vignette":0.28,"contrast":1.1,"warmth":0.05,"highlightTint":[1.1,1.01,0.88],"agx":0.58});

export const fontsReady = Promise.all([
  document.fonts.load("500 1em 'Eczar'", 'Aa Ää Öß 0123'),
  document.fonts.load("800 1em 'Eczar'", 'Aa Ää Öß 0123'),
]).then(() => document.fonts.ready);
