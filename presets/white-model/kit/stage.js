/**
 * white-model stage: what every block does around its model. It builds the studio for the frame size
 * (again only when the size changes) and the block's world from its props (again only when they
 * change), and on every frame lets the block set what the projector casts, then films it: by default
 * the plate framed in its part of the frame, the camera turning slowly round it and coming a little
 * closer; at `out` the projector and the words fade and the room goes dark. The body gets data-f
 * (wide, tall or square) so the CSS sets the text column.
 *
 * A block's build(A, props, ctx) returns {light(t): sets the plan, the colours and the sweep for the
 * frame, ui(t): actors, cam?(t, cam, o): {cam, blur, focus, power, room}, fit?: options for A.fit}.
 */
import { bySize, between, ease } from './kit.js';
import { makeStudio, mixCam } from './model.js';

export { mixCam };

export function stage(canvas, build) {
  const studio = bySize(ctx => {
    const A = makeStudio(canvas, ctx.width, ctx.height);
    document.body.dataset.f = A.F.wide ? 'wide' : A.F.tall ? 'tall' : 'square';
    return A;
  });
  let W = null, key = '', made = null;
  const ui = document.querySelector('.ui');
  return ctx => {
    const A = studio(ctx), { time: t, props } = ctx;
    const k = `${ctx.width}x${ctx.height}/${JSON.stringify(props)}`;
    if (k !== key || made !== A) {
      document.documentElement.style.setProperty('--accent', props.color || '#ff5a1f');
      W = build(A, props, ctx); key = k; made = A;
      // in 9:16 the plate is seen more from the front and from higher up, so it fills the width; in
      // 1:1 a little higher too
      const f = { ...W.fit };
      if (A.F.tall) { f.az = (f.az ?? 24) * .35; f.el = (f.el ?? 31) + 10; }
      if (A.F.square) f.el = (f.el ?? 31) + 5;
      W.view = A.fit(f);
    }
    const out = props.out > 0 ? between(t, props.out - .8, props.out, ease.inCubic) : 0;
    const cam = { ...W.view, az: W.view.az + t * .45, dist: W.view.dist * (1 - .003 * t) };
    let o = { cam, blur: 2.4, focus: null, power: 1, room: 1 };
    if (W.cam) o = { ...o, ...W.cam(t, cam, o) };
    W.light(t);
    A.render(o.cam, { blur: o.blur, focus: o.focus, power: o.power * (1 - out), room: o.room, fade: 1 - out * .85 });
    if (ui) ui.style.opacity = 1 - out;
    const actors = W.ui ? W.ui(t) || [] : [];
    return { actors };
  };
}

/**
 * The opening move: low and close over the model, then up and back to the framed plate between p0
 * and p1 (seconds). Returns a cam function for a block.
 */
export function ascend(A, { at = [0, 2, 0], p0 = .3, p1 = 3, dist = 34, el = 16, az = 0 } = {}) {
  return (t, cam) => {
    const near = A.close(at, { dist, el, az: cam.az + az - 14 + t * 3 });
    const k = ease.inOutCubic(between(t, p0, p1, x => x));
    return { cam: mixCam(near, cam, k), blur: 4 * (1 - k) + 2.4 * k, focus: k < .7 ? at : null };
  };
}
