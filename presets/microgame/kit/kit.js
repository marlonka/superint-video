/**
 * microgame scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';
import { enableCinema } from '/runtime/cinema.js';
enableCinema("diorama-lens", {"bloom":0.16,"halation":0.07,"anamorphic":0.06,"grain":0.008,"chroma":0.24,"vignette":0.16,"scanlines":0.055,"agx":0.48});

export const fontsReady = Promise.all([
  document.fonts.load('400 1em "Bagel Fat One"'),
  document.fonts.load('500 1em "Baloo 2"'), document.fonts.load('700 1em "Baloo 2"'), document.fonts.load('800 1em "Baloo 2"'),
]).then(() => document.fonts.ready);
