/**
 * pen-plotter stage: what every block does around its drawing. It builds the plotter for the frame
 * size and the block's job from its props (again only when they change), and on every frame films
 * it: the camera starts close at the pen, following it calmly, and pulls back to the reading shot of
 * the sheet; the focus goes from the nib to the middle of the sheet; at `out` the film fades to the
 * paper. The edit targets lie over the written texts once they are begun, and the block's main box
 * is its actor.
 *
 * A block's build(P, props, ctx) returns {job, texts: [{id, text, box, strokes}], actor: box,
 * read?: rect, pull?: [t0, t1], near?: {dist, el, az}, cam?(t, cam, W): a camera of its own}.
 * Boxes and rects are [x, y, w, h] in mm on the sheet.
 */
import { bySize, between, ease, ghost, actor } from './kit.js';
import { makePlotter, mixCam, follow } from './plotter.js';

export function stage(canvas, build) {
  const world = bySize(ctx => {
    const P = makePlotter(canvas, ctx.width, ctx.height);
    const B = build(P, ctx.props, ctx), { wide } = P.S;
    B.job.build();
    B.readCam = P.fit(B.read || P.readRect(wide ? 34 : 22), { el: B.el ?? (wide ? 58 : 62), az: B.az ?? -6, fr: wide ? [.01, .03, .99, .97] : [.02, .02, .98, .98] });
    B.spans = (B.texts || []).map(x => x.strokes && x.strokes.length ? B.job.span(x.strokes) : [0, 0]);
    return { P, ...B };
  }, ctx => JSON.stringify(ctx.props));
  return ctx => {
    const { time: t, props } = ctx, W = world(ctx), { P, job } = W;
    const out = props.out > 0 ? between(t, props.out - .7, props.out, ease.inCubic) : 0;
    const [p0, p1] = W.pull || [.9, 3.2];
    const nr = W.near || {};
    const near = P.close(follow(job, t, .9), { dist: nr.dist ?? 22, el: nr.el ?? 36, az: (nr.az ?? -28) + t * 1.6 });
    const k = ease.inOutCubic(between(t, p0, p1));
    const read = { ...W.readCam, az: W.readCam.az + (t - p1) * .3, dist: W.readCam.dist * (1 - .01 * Math.max(0, t - p1)) };
    let cam = mixCam(near, read, k), focus = k > .5 ? [P.SW / 2, P.SH / 2] : null, blur = 7.5 * (1 - k) + 1.5 * k;
    if (W.cam) ({ cam, focus, blur } = W.cam(t, cam, { focus, blur, k, near, read, W }));
    P.render(job, t, cam, { blur, focus, fade: 1 - out });
    (W.texts || []).forEach((x, i) => {
      const el = document.getElementById(x.id);
      if (el) ghost(el, x.text, t > W.spans[i][0] ? P.box(x.box) : null);
    });
    return { actors: W.actor ? [actor(W.actorId || 'main', P.box(W.actor))] : [] };
  };
}
