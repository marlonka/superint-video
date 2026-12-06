// The set: the everyday things round the devices (a mug of coffee with its steam, a plant, a
// notebook, a pencil, two sticky notes with pencil doodles), a screen's canvas sized to its glass,
// and the standard shot: framed on what matters, gliding in, focused on the words.
import { tint, MAT, mug, plant, notebook, pencil, sticky } from './things.js';
import { place, fitTo, aim } from './shot.js';
import { v3, smooth } from './m.js';

/**
 * The things round the devices, from places { mug: [x, z, ry], plant, book, pencil, notes } (any
 * may be left out) and colours { glaze, cover, lead }.
 */
export function props(P, { glaze = '#e9e2d6', cover = '#3b4f45', paint = '#2f5d8a' } = {}) {
  const L = [];
  if (P.mug) L.push({ name: 'mug', thing: mug({ glaze: tint(MAT.ceramic, glaze) }), M: place(P.mug[0], P.mug[1], P.mug[2] ?? 2.4) });
  if (P.plant) L.push({ name: 'plant', thing: plant({ seed: P.plant[3] ?? 5 }), M: place(P.plant[0], P.plant[1], P.plant[2] ?? .3) });
  if (P.book) L.push({ name: 'book', thing: notebook({ cover: tint(MAT.board, cover) }), M: place(P.book[0], P.book[1], P.book[2] ?? 0) });
  if (P.pencil) L.push({ name: 'pencil', thing: pencil({ paint: tint(MAT.wood, paint, { rough: .35 }) }), M: place(P.pencil[0], P.pencil[1], P.pencil[2] ?? 0) });
  if (P.notes) {
    const [x, z, r] = P.notes;
    L.push({ name: 'note1', thing: sticky({ uv: [0, 0, .25, .5] }), M: place(x, z, r) });
    L.push({ name: 'note2', thing: sticky({ uv: [.25, 0, .5, .5], paper: tint(MAT.paper, '#f4a6a0', { kind: 3, rough: .9 }) }), M: place(x + 2.4, z + 3, r - .35, .05) });
  }
  return L;
}
/** The doodles on the sticky notes, in pencil (the left half of the decal atlas's top row). */
export function doodles(g) {
  g.strokeStyle = '#3a3a40'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(256, 470, 150, Math.PI * 1.1, Math.PI * 2.3); g.stroke();
  g.beginPath(); g.moveTo(360, 600); g.lineTo(395, 545); g.lineTo(320, 560); g.stroke();
  for (let k = 0; k < 3; k++) {
    g.beginPath(); g.moveTo(600, 300 + k * 160); g.lineTo(640, 340 + k * 160); g.lineTo(720, 250 + k * 160); g.stroke();
    g.beginPath(); g.moveTo(760, 300 + k * 160); g.lineTo(940, 300 + k * 160); g.stroke();
  }
}
/** Steam over the mug, if there is one. */
export const steamOf = (P, k = 1) => (P.mug ? [{ at: [P.mug[0], 9.2, P.mug[1]], w: 8, h: 17, k }] : []);

/** A screen's canvas, `w` px wide and as tall as its glass. */
export function canvasOf(Dk, i, thing, w = 1600) {
  const cw = w, ch = Math.round(w * thing.size[1] / thing.size[0]);
  const s = Dk.screen(i, cw, ch);
  return { g: s.g, cw, ch };
}

/**
 * The standard shot: fitted once round `pts` (world cm) with cam = { el, az, fov, safe, shift },
 * then gliding in over `settle` seconds (pushing in, swinging round, rising a little), focused on
 * `focus`; `out` (0..1) eases back. Returns the camera.
 */
export function glide(Dk, L, pts, cam, { time, out = 0, focus, settle = 9, push = .05, swing = .06, rise = .02, drift = [-1.5, .4, 0], aperture = 18 }) {
  if (!L.cam) L.cam = fitTo(Dk, pts, cam);
  const e = smooth(0, settle, time), b = smooth(0, 1, out);
  aim(Dk, {
    at: v3.add(L.cam.at, v3.mul(drift, e)), dist: L.cam.dist * (1 - push * e) * (1 + b * .1),
    el: cam.el + e * rise + b * .03, az: (cam.az ?? 0) + e * swing, fov: cam.fov, aperture,
  });
  if (focus) Dk.camera.focus = v3.len(v3.sub(focus, Dk.camera.eye));
  return Dk.camera;
}
