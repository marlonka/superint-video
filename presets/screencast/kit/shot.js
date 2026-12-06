// One frame of a screencast, the same in every scene: the camera from its keys, the backdrop, the
// window with Kladde's frame, the scene's page drawn inside it, the click rings, Pim over the
// window, and the cursor over everything. Plus the lived-in rest of a page: paragraphs, a row of
// photos, a comment from the team, a short list.
import { camAt, view, apply, toFrame, backdrop, windowBody, exitOf, leaving } from './stage.js';
import { C, chrome, greek, avatar, checkbox, glyph } from './app.js';
import { pointer, ripples, drawCursor } from './pointer.js';
import { cover, PALETTES } from './art.js';
import { rr } from './type.js';
import { rng } from './m.js';

/**
 * Shoots a frame. cam: camera keys; keys: the cursor's keys; out: the exit second; app: options
 * for chrome() (active, page, crumb, hover, press, search); page(g, V, cur, L): draws the page in
 * window units and returns what Pim needs; guide(g, V, cur, R): draws Pim (window units, over the
 * window); hide (0..1) fades the cursor. Returns { V, L, R, cur, alpha }.
 */
export function shoot(S, time, { cam, keys, out = 0, app = {}, page, guide, hide = 0 }) {
  const { g, F } = S, lv = leaving(exitOf(time, out, .8));
  const V = view(S, camAt(cam, time), lv);
  backdrop(S, V, time);
  const done = windowBody(S, V, { alpha: lv.alpha });
  const cur = pointer(keys, time);
  const L = chrome(g, S, { ...app, k: V.k, time });
  const R = page(g, V, cur, L) ?? {};
  ripples(g, keys, time);
  done();
  apply(g, V); g.globalAlpha = lv.alpha;
  guide?.(g, V, cur, R);
  g.globalAlpha = 1;
  const [fx, fy] = toFrame(V, cur.x, cur.y);
  const trail = [1, 2, 3].map(j => { const c = pointer(keys, time - j / 90); return toFrame(V, c.x, c.y); });
  if (hide < 1) drawCursor(g, fx, fy, F.u * 3.6 * Math.sqrt(V.z), { press: cur.press, alpha: lv.alpha * (1 - hide), trail });
  return { V, L, R, cur, alpha: lv.alpha };
}

/** Pim's eyes towards a window point from Pim's feet at `at`, `s` tall. */
export const lookAt = (at, s, x, y, d = 340) => [(x - at[0]) / d, (y - at[1] + s * .6) / d];

/**
 * The lived-in rest of a page from y down to maxY in a column (x, w): paragraphs, a row of
 * photos, a comment from the team, a short list, in an order from `seed`.
 */
export function filler(g, k, x, y, w, maxY, { seed = 1, time = 0 } = {}) {
  const R = rng(seed), kinds = ['text', 'gallery', 'comment', 'text', 'todo', 'gallery'];
  for (let i = Math.floor(R() * 3); y < maxY && i < 12; i++) {
    const kind = kinds[i % kinds.length];
    if (kind === 'text') { y = greek(g, x, y, w * .94, 3, { h: 12, gap: 2.3, color: C.line, seed: seed + i }) + 22; }
    else if (kind === 'gallery') {
      const n = w > 700 ? 3 : 2, gap = 18, tw = (w - gap * (n - 1)) / n, th = tw * .62;
      for (let j = 0; j < n; j++) cover(g, x + j * (tw + gap), y, tw, th, { palette: PALETTES[(seed + i + j) % PALETTES.length], seed: seed * 7 + j, r: 14, time });
      y += th + 30;
    } else if (kind === 'comment') {
      avatar(g, x + 20, y + 22, 18, seed + i);
      const bw = Math.min(w * .7, 520);
      g.fillStyle = C.well; rr(g, x + 50, y, bw, 74, 18); g.fill();
      greek(g, x + 70, y + 20, bw - 40, 2, { h: 11, gap: 2.2, color: C.line2, seed: seed + i * 3 });
      glyph(g, 'heart', x + 50 + bw - 22, y + 74, 9, C.berry);
      y += 104;
    } else {
      for (let j = 0; j < 2; j++) { checkbox(g, x + 14, y + 14 + j * 46, 13, j ? 0 : 1); greek(g, x + 42, y + 8 + j * 46, w * (.36 + R() * .2), 1, { h: 12, color: C.line, seed: seed + j + i, last: 1 }); }
      y += 112;
    }
  }
  return y;
}
export { apply, toFrame };
