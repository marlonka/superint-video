/**
 * briefing-board scenes: how a block puts its wall together and films it.
 *
 * A block lays out its items per format (sheets, cards, photographs with their holders), its
 * printed type (`sheetType`: an element per sheet in #world, moved with the sheet), its marker plan
 * and its camera keys; `frame` then draws one moment: the camera, the board, every item being put up
 * at its time (`at`, `dur`), the type on its sheet, what the marker has drawn by then, the holders
 * snapping on as their item lands, the office light, and the entrance and exit. The exit (`out`)
 * pulls the camera back a little and dips to the ground colour in 0.75 s; after it the frame is the
 * bare ground colour.
 */
import { clamp, ramp, E } from './kit.js';
import { look, cameraAt, drawBoard, drawItem, drawHolders, light, onWall, bare, cssPose, screenBox, SIZE } from './board.js';
import { ink } from './marker.js';

export { SIZE };

/** The exit from `out` (s): type fades out over 0.35 s, the frame dips to the ground over 0.75 s. */
export function exits(t, out) {
  if (!(out > 0)) return { gone: 0, s: 0 };
  return { gone: ramp(t, out, 0.35, E.in), s: clamp((t - out) / 0.75) };
}

/** An item: a sheet, card or photograph at x, y (mm, top-left) of size [w, h]. */
export const item = (x, y, [w, h], o = {}) => ({ x, y, w, h, kind: 'sheet', ...o });

/** Two magnets at the top corners of an item, clear of its print. */
export const corners = (it, c = 'black', { inset = 16, r = 14, at = 0 } = {}) => [
  { type: 'magnet', u: inset, v: inset, r, c, at }, { type: 'magnet', u: it.w - inset, v: inset, r, c, at: at + 0.08 },
];
/** One magnet at the top middle. */
export const topMagnet = (it, c = 'red', { v = 14, r = 14, at = 0 } = {}) => [{ type: 'magnet', u: it.w / 2, v, r, c, at }];
/** A push-pin at the top middle. */
export const topPin = (it, c = 'red', { v = 9, at = 0 } = {}) => [{ type: 'pin', u: it.w / 2, v, c, at }];
/** A strip of tape over the top edge. */
export const topTape = (it, { len = 70, rot = -0.03, seed = 1, at = 0 } = {}) => [{ type: 'tape', u: it.w / 2, v: 1, len, rot, seed, at }];

/**
 * The printed type of a sheet: a div in #world (1 px = 1 mm) that `frame` moves with the sheet.
 * Children are positioned by the caller in the sheet's mm.
 */
export function sheetType(world, it) {
  const el = document.createElement('div');
  el.className = 'on-sheet';
  el.style.width = `${it.w}px`; el.style.height = `${it.h}px`;
  world.appendChild(el);
  it.el = el;
  return el;
}

/** Progress of an item being put up (0 before `at`, 1 once it is on the board). */
export const upOf = (it, t) => (it.at == null ? 1 : clamp((t - it.at) / (it.dur || 0.55)));

/**
 * One frame of a wall scene. W: {S, items, plan, keys, out, dim(t), drift, enter}. Returns the
 * poses, the camera and the exit, or null once the frame is bare.
 */
export function frame(W, t) {
  const { S, items, plan = [], keys, out = 0 } = W;
  const X = exits(t, out);
  if (X.s >= 1) {
    bare(S);
    S.world.style.visibility = 'hidden';
    S.dip.style.opacity = '1';
    return null;
  }
  S.world.style.visibility = '';
  const cam = cameraAt(keys, t, S.W, S.H, { drift: W.drift ?? 0.005 });
  // the exit backs the camera off a little while the frame dips
  const back = 1 - 0.05 * E.in(X.s);
  look(S, { x: cam.x, y: cam.y, z: cam.z * back });
  drawBoard(S, { gloss: W.gloss ?? 1 });
  const poses = items.map(it => {
    const k = upOf(it, t), P = drawItem(S, it, k);
    if (it.el) {
      if (!P) it.el.style.visibility = 'hidden';
      else { it.el.style.visibility = ''; it.el.style.transform = cssPose(it, P); it.el.style.opacity = P.a.toFixed(3); }
    }
    return P;
  });
  onWall(S, S.gt);
  ink(S.gt, plan, t);
  items.forEach((it, i) => {
    const land = it.at == null ? -10 : it.at + (it.dur || 0.55) * 0.72;
    drawHolders(S, it, poses[i], h => clamp((t - land - (h.at || 0)) / 0.2));
  });
  light(S, { dim: W.dim ? W.dim(t) : 0 });
  const enter = W.enter ?? 0.4;
  S.dip.style.opacity = Math.max(1 - E.out(clamp(t / enter)), X.s).toFixed(4);
  return { poses, cam, X };
}

/** A point of a sheet (u, v in its mm) on the wall, where the sheet hangs once it is up. */
export function onSheet(it, u, v) {
  const r = it.rot || 0, c = Math.cos(r), s = Math.sin(r), dx = u - it.w / 2, dy = v - it.h / 2;
  return [it.x + it.w / 2 + dx * c - dy * s, it.y + it.h / 2 + dx * s + dy * c];
}

/** Sizes a sheet's type layer and hangs it on the sheet. */
export function hang(el, it) {
  el.style.width = `${it.w}px`; el.style.height = `${it.h}px`;
  it.el = el;
  return el;
}

/** Actor boxes for items (on screen, in px), for the review. */
export const actorsOf = (S, list) => list.map(([id, it]) => screenBox(S, id, [it.x, it.y, it.w, it.h]));
