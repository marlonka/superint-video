/**
 * microgame scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("diorama-lens", {"bloom":0.14,"halation":0.06,"grain":0.01,"chroma":0.22,"vignette":0.16,"agx":0.45});

export const fontsReady = Promise.all([
  document.fonts.load('400 1em "Bagel Fat One"'),
  document.fonts.load('500 1em "Baloo 2"'), document.fonts.load('700 1em "Baloo 2"'), document.fonts.load('800 1em "Baloo 2"'),
]).then(() => document.fonts.ready);
