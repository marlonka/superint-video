// The stage of a screencast: the frame per format, the soft backdrop the app's window floats
// over, the camera that pans and zooms over the window (in window units, wu: the window is
// ww × wh of them, its top-left at 0, 0), and the words Studio edits, laid over their drawn
// letters in transparent type. Everything is a pure function of time.
import { bySize, clamp01 } from './kit.js';
import { clamp, mix, smoother, hash, noise1 } from './m.js';

/** wide / tall / square, the vmin unit and the frame size. */
export function frameOf(width, height) {
  const a = width / height;
  return { wide: a > 1.2, tall: a < .8, square: a >= .8 && a <= 1.2, u: Math.min(width, height) / 100, W: width, H: height };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The window per format, in window units. At zoom 1 the camera shows all of it with a margin. */
export const WIN = { wide: [1600, 900], tall: [900, 1560], square: [1000, 960] };
const FILL = .88;

/** The 2D canvas and the frame's measures, made again when the frame size changes. */
export const stage = canvas => bySize(ctx => {
  canvas.width = ctx.width; canvas.height = ctx.height;
  const g = canvas.getContext('2d');
  const F = frameOf(ctx.width, ctx.height), [ww, wh] = pick(F, WIN);
  const k0 = Math.min(ctx.width * FILL / ww, ctx.height * FILL / wh);
  return { g, F, ww, wh, k0, grain: grain(), layout: null, key: '' };
});

function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d'), im = g.createImageData(160, 160);
  for (let i = 0; i < 160 * 160; i++) { const v = 96 + hash(i * 1.37 + .3) * 160; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  return c;
}

/**
 * The camera at `time` from keys [{ t, x, y, z, d }]: it rests on a key and moves to the next over
 * the `d` seconds before that key's t (default: from the previous key), easing in and out; the
 * zoom moves in its logarithm so a push-in feels even. x, y: the window point in the frame's
 * centre; z: the zoom (1 = the whole window).
 */
export function camAt(keys, time) {
  let c = { x: keys[0].x, y: keys[0].y, z: keys[0].z ?? 1 };
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], d = k.d ?? (k.t - keys[i - 1].t), p = smoother(k.t - d, k.t, time);
    if (p <= 0) break;
    c = { x: mix(c.x, k.x, p), y: mix(c.y, k.y, p), z: Math.exp(mix(Math.log(c.z), Math.log(k.z ?? 1), p)) };
  }
  return c;
}
/** A camera key that frames a rect (wu) so it fills `fill` of the frame, kept inside the window. */
export function focus(S, r, { fill = .8, zmax = 2.4, zmin = 1, dx = 0, dy = 0 } = {}) {
  const { F, k0 } = S;
  const z = clamp(Math.min(F.W * fill / (r.w * k0), F.H * fill / (r.h * k0)), zmin, zmax);
  return keep(S, { x: r.x + r.w / 2 + dx, y: r.y + r.h / 2 + dy, z });
}
/** Keeps a camera's view inside the window where the view is smaller than the window. */
export function keep(S, c) {
  const k = S.k0 * c.z, hw = S.F.W / 2 / k, hh = S.F.H / 2 / k;
  const x = hw * 2 < S.ww ? clamp(c.x, hw, S.ww - hw) : S.ww / 2, y = hh * 2 < S.wh ? clamp(c.y, hh, S.wh - hh) : S.wh / 2;
  return { ...c, x: c.z > 1.001 ? x : c.x, y: c.z > 1.001 ? y : c.y };
}
/** The whole window. */
export const home = S => ({ x: S.ww / 2, y: S.wh / 2, z: 1 });

/**
 * The view: window units to frame pixels for a camera, with the window lifted by `lift` wu and
 * scaled by `scale` round its centre (entrances and exits).
 */
export function view(S, cam, { lift = 0, scale = 1 } = {}) {
  const k = S.k0 * cam.z, cx = S.ww / 2, cy = S.wh / 2;
  return {
    k: k * scale, z: cam.z * scale,
    ox: S.F.W / 2 - cam.x * k + cx * (1 - scale) * k,
    oy: S.F.H / 2 - cam.y * k + (cy * (1 - scale) + lift) * k,
  };
}
export const apply = (g, V) => g.setTransform(V.k, 0, 0, V.k, V.ox, V.oy);
export const toFrame = (V, x, y) => [x * V.k + V.ox, y * V.k + V.oy];
export const boxOut = (V, b) => ({ x: b.x * V.k + V.ox, y: b.y * V.k + V.oy, w: b.w * V.k, h: b.h * V.k });

/**
 * The backdrop: a soft ground from warm cream to periwinkle, four clouds of colour that drift
 * and move less than the window when the camera pans (they lie further back), a faint grid of
 * dots, and a fine grain. Frame space.
 */
export function backdrop(S, V, time) {
  const { g, F } = S, W = F.W, H = F.H, M = Math.max(W, H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, '#fdf0e3'); gr.addColorStop(.5, '#f6eef8'); gr.addColorStop(1, '#e5e7ff');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const base = view(S, home(S)), px = (V.ox - base.ox) * .22, py = (V.oy - base.oy) * .22, zz = 1 + (V.z - 1) * .12;
  const blobs = [['255,196,160', .1, .12, .55], ['186,238,214', .16, .98, .6], ['192,214,255', .94, .2, .5], ['222,206,255', .86, .96, .45]];
  blobs.forEach(([c, bx, by, r], i) => {
    const x = W / 2 + (bx * W - W / 2) * zz + px + noise1(time * .11 + i * 7) * M * .03;
    const y = H / 2 + (by * H - H / 2) * zz + py + noise1(time * .09 + i * 13) * M * .03, R = r * M * zz;
    const rg = g.createRadialGradient(x, y, 0, x, y, R);
    rg.addColorStop(0, `rgba(${c},.85)`); rg.addColorStop(.55, `rgba(${c},.35)`); rg.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  });
  // the dots: further back than the window, nearer than the clouds
  const step = F.u * 3.4 * Math.sqrt(V.z), dx = ((V.ox - base.ox) * .5) % step, dy = ((V.oy - base.oy) * .5) % step;
  g.fillStyle = 'rgba(88,70,150,.10)';
  for (let y = dy - step; y < H + step; y += step) for (let x = dx - step; x < W + step; x += step) { g.beginPath(); g.arc(x, y, F.u * .12, 0, 7); g.fill(); }
  g.save(); g.globalAlpha = .045; g.globalCompositeOperation = 'multiply';
  const pat = g.createPattern(S.grain, 'repeat'), f = Math.floor(time * 30);
  g.translate(Math.floor(hash(f) * 160), Math.floor(hash(f + .5) * 160)); g.fillStyle = pat; g.fillRect(-160, -160, W + 320, H + 320);
  g.restore();
}

/** The window: its shadow on the backdrop and its white body; returns a clip for its contents. */
export function windowBody(S, V, { alpha = 1, r = 22 } = {}) {
  const { g, ww, wh } = S;
  apply(g, V); g.globalAlpha = alpha;
  g.save();
  g.shadowColor = 'rgba(52,38,120,.22)'; g.shadowBlur = 90 * V.k; g.shadowOffsetY = 40 * V.k;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, ww, wh, r); g.fill();
  g.shadowColor = 'rgba(40,28,90,.14)'; g.shadowBlur = 10 * V.k; g.shadowOffsetY = 3 * V.k; g.fill();
  g.restore();
  g.strokeStyle = 'rgba(46,34,110,.10)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(-.7, -.7, ww + 1.4, wh + 1.4, r + .7); g.stroke();
  g.save(); g.beginPath(); g.roundRect(0, 0, ww, wh, r); g.clip();
  return () => { g.restore(); g.globalAlpha = 1; };
}

/** Sets a transparent word element over the words it stands for (Studio edits the prop there). */
export function proxy(el, value, box, fontPx) {
  if (el.dataset.t !== value) { el.textContent = value; el.dataset.t = value; }
  Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${Math.max(8, box.w)}px`, height: `${Math.max(8, box.h)}px`, fontSize: `${Math.max(6, fontPx)}px` });
}
/** An actor from a frame box, clipped to the frame. */
export function actorOf(id, b, W, H) {
  const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h);
  return { id, x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
/** The words of a set text as a proxy and an actor, in one call. */
export function word(S, V, el, id, value, b, lines = 1) {
  const B = boxOut(V, b);
  proxy(el, value, B, B.h / Math.max(1, lines) * .78);
  return actorOf(id, B, S.F.W, S.F.H);
}
/** Fraction of the exit. */
export const exitOf = (time, out, dur = .8) => (out > 0 ? clamp01((time - out) / dur) : 0);
/** How the window leaves: it sinks a little, shrinks and fades into the backdrop. */
export const leaving = e => ({ lift: 46 * smoother(0, 1, e), scale: 1 - .05 * smoother(0, 1, e), alpha: 1 - smoother(.15, 1, e) });
