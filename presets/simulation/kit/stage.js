/**
 * simulation stage: what every block does around its board. It builds the arena for the frame size
 * (again only when the size changes) and the block's world from its props (again only when they
 * change), and on every frame films it: by default the board framed in its part of the frame, the
 * camera turning slowly round it and coming a little closer; at `out` the film and the words fade to
 * the dark of the room. The body gets data-f (wide, tall or square) so the CSS sets the text column.
 *
 * A block's build(A, props, ctx) returns {sim, palette?: [hex], scale?, ui(t, stats, sim): actors,
 * cam?(t, cam, o): {cam, blur, focus}, fit?: options for A.fit, prepare?(A)}.
 */
import { bySize, between, ease } from './kit.js';
import { makeArena, mixCam } from './arena.js';
import { F } from './sim.js';

export { mixCam };

export function stage(canvas, build) {
  const arena = bySize(ctx => {
    const A = makeArena(canvas, ctx.width, ctx.height);
    document.body.dataset.f = A.F.wide ? 'wide' : A.F.tall ? 'tall' : 'square';
    return A;
  });
  let W = null, key = '';
  const ui = document.querySelector('.ui');
  return ctx => {
    const A = arena(ctx), { time: t, props } = ctx;
    const k = `${ctx.width}x${ctx.height}/${JSON.stringify(props)}`;
    if (k !== key) {
      // a block's own colour for the creatures is the marked words' colour too
      document.documentElement.style.setProperty('--accent', props.color || '#ff6a3d');
      W = build(A, props, ctx); key = k;
      W.view = A.fit(W.fit || {});
      if (W.prepare) W.prepare(A);
    }
    A.palette(W.palette || ['#ff6a3d'], W.scale ?? 1);
    const out = props.out > 0 ? between(t, props.out - .7, props.out, ease.inCubic) : 0;
    const drift = W.drift ?? 1;
    let cam = { ...W.view, az: W.view.az + t * .55 * drift, dist: W.view.dist * (1 - .0035 * t * drift) };
    let o = { blur: 1.1, focus: null };
    if (W.cam) o = W.cam(t, cam, o);
    else o.cam = cam;
    A.render(W.sim.at(t), W.sim.food(t), o.cam, { blur: o.blur, focus: o.focus, fade: 1 - out });
    if (ui) ui.style.opacity = 1 - out;
    const actors = W.ui ? W.ui(t, W.sim.stats(t), W.sim) || [] : [];
    return { actors };
  };
}

/**
 * Where creature `slot` has been lately ([x, z]): an average over the last `span` seconds, for a
 * camera that follows it calmly.
 */
export function follow(sim, slot, t, span = .6, n = 8) {
  let x = 0, z = 0, w = 0;
  for (let i = 0; i < n; i++) {
    const s = sim.at(Math.max(0, t - span * i / (n - 1))), p = slot * F;
    if (s.buf[p + 4] <= 0) continue;
    x += s.buf[p]; z += s.buf[p + 1]; w++;
  }
  return w ? [x / w, z / w] : [0, 0];
}

/** The slot of the creature nearest to [x, z] at time t. */
export function nearest(sim, [x, z], t = 0) {
  const s = sim.at(t);
  let best = -1, bd = Infinity;
  for (let i = 0; i < s.n; i++) {
    const p = i * F; if (s.buf[p + 4] <= .5) continue;
    const d = (s.buf[p] - x) ** 2 + (s.buf[p + 1] - z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/**
 * The opening move: close at a creature, following it, then pulling back to the framed board between
 * p0 and p1 (seconds). Returns a cam function for a block.
 */
export function pullBack(A, sim, { at = [-6, 4], p0 = .6, p1 = 2.8, dist = 15, el = 30, az = -24 } = {}) {
  const slot = nearest(sim, at, 0);
  return (t, cam) => {
    const f = follow(sim, slot, t);
    const near = A.close(f, { dist, el, az: az + t * 2.2 });
    const k = ease.inOutCubic(between(t, p0, p1, x => x));
    return { cam: mixCam(near, cam, k), blur: 6.5 * (1 - k) + 1.1 * k, focus: k < .6 ? f : null };
  };
}
