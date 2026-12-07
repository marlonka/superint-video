// The show's graphics and layout: margins per format, words that land on the beat, cameras per
// format, German numbers, the actors a block reports. Pure functions of their arguments.
import { fontFamily } from '/runtime/scene.js';
import { clamp01, splitWords, fitText } from './kit.js';
import { pop } from './beat.js';
import { hostAt } from './stage.js';

export const font = () => fontFamily("'Lexend', system-ui, sans-serif");
export const DISPLAY = "'Bungee', 'Lexend', sans-serif";

/** wide / tall / square, the vmin unit u (px), margins 5.5 vmin (60 px at 1080p). */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100;
  const wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  const mx = Math.round(5.5 * u), my = Math.round(5.5 * u);
  return { W, H, u, wide, tall, square, mx, my, top: my, bottom: H - my };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The exit (0..1) of a block whose `out` prop is set. */
export const exitOf = (props, time, dur = .5) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

/** Sizes the canvases to the frame and returns their 2D contexts; the later ones are cleared. */
export function canvases(W, H, ...cs) {
  return cs.map((c, i) => {
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    if (i > 0) g.clearRect(0, 0, W, H);
    return g;
  });
}

/** Sets an element's text once per distinct value. */
export function text(el, value) {
  const v = String(value ?? '');
  if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; }
}

/**
 * A headline whose words land one per half beat from beat `at` of clock B, each with a pop; the
 * `*word*` in gold. Fitted to width and lines once. `out` (0..1) drops them away.
 */
export function headline(el, value, { B, at = 0, step = .5, size, min, width, lines = 3, out = 0, time }) {
  const words = splitWords(el, value);
  const k = `${value}|${width}|${size}|${lines}`;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`;
    fitText(el, { max: size, min: min ?? size * .55, width, lines });
    el.dataset.fit = k;
  }
  words.forEach((w, i) => {
    const land = B.at(at + i * step), p = pop(time, land);
    const q = clamp01(out * 1.6 - i / Math.max(1, words.length) * .6);
    w.style.opacity = (time >= land ? 1 : 0) * (1 - q);
    w.style.transform = `translateY(${(1 - Math.min(1, p)) * .35 + q * .3}em) scale(${time >= land ? .9 + .1 * p : .9})`;
  });
  return words;
}

/** Fades an element up from `at` (s), and away on `out`. */
export function fade(el, time, at, { dur = .3, out = 0 } = {}) {
  const p = clamp01((time - at) / dur);
  el.style.opacity = p * (1 - out);
  el.style.transform = `translateY(${(1 - p) * .3 + out * .3}em)`;
  return p;
}

/** Places an element (px), with an optional font size in px. */
export function place(el, x, y, size, o = {}) {
  el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
  if (size) el.style.fontSize = `${size}px`;
  if (o.width) el.style.width = `${Math.round(o.width)}px`;
  if (o.center) el.style.transform = `translateX(-50%) ${el.style.transform || ''}`;
}

/** German number. */
export const num = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
/** Numbers from a prop like "1200; 950; 1400" or "1200, 950". */
export function numbers(value) {
  return String(value ?? '').split(/[;|\n]/).flatMap(s => s.split(/,\s+/)).map(s => parseFloat(s.trim().replace(/\./g, '').replace(',', '.'))).filter(Number.isFinite);
}
/** A list from a prop: "a | b | c". */
export const list = value => String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);

export function actor(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
export const boxActor = (id, r) => r && { id, x: r.x ?? r[0], y: r.y ?? r[1], w: r.w ?? r[2], h: r.h ?? r[3] };

/**
 * The studio camera of a block, per format: `shot` names a set-up ('wide', 'stage', 'wall',
 * 'podiums', 'podium:i', 'host'), `time` drifts it slowly (a crane and a push).
 */
export function shotOf(F, shot, time, n = 3, o = {}) {
  const drift = Math.sin(time * .21) * .5, push = Math.min(1, time / 12), gap = gapOf(F);
  const podX = i => (i - (n - 1) / 2) * gap;
  const S = {
    // the establishing shot: the whole set, the truss and its heads, the audience at the foot
    wide: pick(F, {
      wide: { eye: [drift * 2, 3.0 + push * .2, -8 + push * 1.2], at: [drift * .6, 3.75, 8], fov: .7 },
      tall: { eye: [drift * 1.2, 3.6 + push * .2, -7.2 + push * 1.0], at: [drift * .4, 3.0, 8], fov: 1.0 },
      square: { eye: [drift * 1.6, 3.4 + push * .2, -7.5 + push * 1.1], at: [drift * .5, 3.4, 8], fov: .86 },
    }),
    stage: { eye: [drift * 1.5, 2.6, -4 + push], at: [0, 2.3, 8], fov: F.wide ? .56 : F.tall ? .98 : .72 },
    // low, looking up at the wall: the floor's ring at the foot, the beams coming in from above
    wall: { eye: [drift, 1.25, -2.5 + push * .9], at: [0, F.wide ? 3.5 : F.tall ? 4.5 : 4.0, 12.5], fov: F.wide ? .64 : F.tall ? 1.02 : .78 },
    podiums: { eye: [drift * 1.2, 2.25, -1.2 + push * .6], at: [0, 1.45, 6], fov: F.wide ? .44 : F.tall ? .9 : .6 },
    host: { eye: [hostAt(n, gap).x + 2.7 + drift * .4, 1.9, .5], at: [hostAt(n, gap).x, 1.55, hostAt(n, gap).z], fov: F.wide ? .38 : F.tall ? .75 : .5 },
  };
  if (shot.startsWith('podium:')) {
    const i = +shot.split(':')[1], x = podX(i);
    return { eye: [x * .7 + drift * .4, 1.95, 1.3 + push * .3], at: [x, 1.5, 5.6], fov: F.wide ? .36 : F.tall ? .74 : .48 };
  }
  return { ...(S[shot] || S.wide), ...o };
}

/** Metres between the podiums: the row closes up in the narrower frames. */
export const gapOf = F => (F.wide ? 3.1 : F.tall ? 2.2 : 2.6);

/** Mixes two camera set-ups (eye, at, fov) by k. */
export function mixShot(a, b, k) {
  const m = (x, y) => x.map((v, i) => v + (y[i] - v) * k);
  return { eye: m(a.eye, b.eye), at: m(a.at, b.at), fov: a.fov + (b.fov - a.fov) * k };
}
