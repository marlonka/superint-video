/**
 * pictogram stage: what every block does around its signs. Two canvases (#bg for the ground, the
 * grid's crosses and plates; #fg for the signs, whose gaps and holes are erased to #bg) under a
 * .ui layer of words. Per frame it sizes the canvases, sets body[data-f] (wide, tall, square) and
 * body[data-ground], builds the block again when the frame size or a prop changes, draws the ground
 * and the grid, calls the block, and at `out` wipes the frame clear column by column on the beat.
 *
 *   const render = stage(S => ({ draw(t) {…}, ui(t) { return actors; } }));
 *
 * S holds G (kit/grid.js), p (props), C (colours of the ground), bt (kit/kit.js beats), bg and fg
 * (2D contexts) and place(el, rect) to stand an element of .ui on cells.
 */
import { gridOf, ticks, colors, groundOf } from './grid.js';
import { beats, smooth } from './kit.js';

export function stage(build) {
  const bgc = document.getElementById('bg'), fgc = document.getElementById('fg');
  const bg = bgc.getContext('2d'), fg = fgc.getContext('2d');
  const ui = document.querySelector('.ui');
  let S = null, B = null, key = '';
  const place = (el, r) => {
    el.style.left = `${r.x}px`; el.style.top = `${r.y}px`;
    el.style.width = `${r.w}px`;
    if (r.h != null) el.style.height = `${r.h}px`;
  };
  return context => {
    const { time: t, width: W, height: H, props: p } = context;
    for (const c of [bgc, fgc]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const G = gridOf(W, H);
    document.body.dataset.f = G.f;
    document.body.dataset.ground = groundOf(p.ground);
    const k = `${W}x${H}|${JSON.stringify(p)}`;
    if (k !== key) {
      S = { G, p, C: colors(), bt: beats(p.bpm), bg, fg, place };
      B = build(S);
      key = k;
    }
    const { C, bt } = S;
    bg.setTransform(1, 0, 0, 1, 0, 0); fg.setTransform(1, 0, 0, 1, 0, 0);
    // Porcelain-enamel transit sign studio lighting: subtle overhead station lamp + deep edge falloff.
    bg.fillStyle = C.ground; bg.fillRect(0, 0, W, H);
    const enamel = bg.createRadialGradient(W * 0.34, H * 0.24, Math.min(W, H) * 0.05, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.65);
    enamel.addColorStop(0, 'rgba(255,255,255,0.12)');
    enamel.addColorStop(0.55, 'rgba(255,255,255,0.0)');
    enamel.addColorStop(1, 'rgba(0,12,32,0.28)');
    bg.fillStyle = enamel; bg.fillRect(0, 0, W, H);
    fg.clearRect(0, 0, W, H);
    // the grid arrives along the diagonal in the first beat
    ticks(bg, G, C.tick, B.grid === false ? 0 : smooth(t / bt.b));
    // words first: a block may stand a sign where a word was laid out
    const actors = B.ui?.(t) || [];
    B.draw?.(t);
    // exit: the frame is wiped clear from the left, one column at a time on the beat's sixteenths
    let cut = 0;
    if (p.out > 0) {
      const len = Math.min(1.2, Math.max(.5, bt.b * 2));
      const e = Math.max(0, Math.min(1, (t - (p.out - len)) / len));
      cut = e <= 0 ? 0 : Math.ceil(e * (G.cols + 1)) * G.c + G.ox;
    }
    if (cut > 0) {
      fg.clearRect(0, 0, cut, H);
      bg.save(); bg.beginPath(); bg.rect(0, 0, cut, H); bg.clip();
      bg.fillStyle = C.ground; bg.fillRect(0, 0, cut, H);
      ticks(bg, G, C.tick, 1);
      bg.restore();
    }
    if (ui) ui.style.clipPath = cut > 0 ? `inset(0 0 0 ${cut}px)` : '';
    return { actors: cut >= W ? [] : actors.filter(a => a.x + a.w > cut) };
  };
}
