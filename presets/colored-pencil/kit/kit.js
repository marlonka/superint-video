/**
 * colored-pencil scene kit: shared motion, camera, typography and SVG helpers from /runtime/kit.js.
 */
export * from '/runtime/kit.js';

export const fontsReady = Promise.all([300, 700].flatMap(w => [document.fonts.load(`${w} 64px 'Kalam'`, 'Aa Ää Öß 0123'), document.fonts.load(`${w} 64px 'Kalam'`, 'ő')])).then(() => document.fonts.ready);
