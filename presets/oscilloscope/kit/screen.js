/**
 * oscilloscope: what every scene does on the screen besides its subject. Readouts in the
 * corners (written by the beam, like an analogue scope's readout), the transparent HTML stand-ins
 * for words the beam writes (so Studio finds and edits them), actor boxes for `review`, exits.
 */
import { setText } from './vfont.js';
import { write } from './signals.js';
import { scope } from './scope.js';
import { panel } from './panel.js';

/**
 * The tube and the panel for this frame size, built once per size (Studio may switch formats
 * on the same page): `const { S, P } = stage(cache, tubeCanvas, panelCanvas, W, H)`.
 */
export function stage(cache, tube, face, W, H) {
  const key = `${W}x${H}`;
  if (cache.key !== key) { cache.key = key; cache.S = scope(tube, { width: W, height: H }); cache.P = panel(face, cache.S); }
  return cache;
}

/** The zone of a format: `pick(S, {wide, tall, square})`. */
export const pick = (S, Z) => (S.F.wide ? Z.wide : S.F.tall ? Z.tall : Z.square);

/**
 * The camera's slow drift: a creep in and sideways (in divisions), so the graticule slides a
 * little over the trace (it is nearer the lens) and the bezel over the screen.
 */
export function drift(S, time, { dx = 0.05, dy = 0, dz = 0.004, x = 0, y = 0, zoom = 1 } = {}) {
  return { x: S.I.cam.x + x + dx * time, y: S.I.cam.y + y + dy * time, zoom: zoom * (1 + dz * time) };
}

/**
 * Readouts in the four corners of the graticule: {tl, tr, bl, br} strings (write them in
 * capitals, units in their own case: 'CH1 .5 V  2 ms'), at a size that reads at 1080p. Values
 * are computed by the scene from what it draws.
 */
export function readouts(S, R, { time = 1, fade = 0, k = 0.5, cap = null, at = 0 } = {}) {
  const I = S.I;
  const c = cap ?? (I.F.tall ? 0.2 : 0.205);
  const [gx0, gy0, gx1, gy1] = I.grat;
  const m = 0.26;
  const put = (text, corner) => {
    if (!text) return;
    text = String(text).replace(/ {2,}/g, '\u2007\u2007');
    const set = setText(text, { size: c, width: (gx1 - gx0) * 0.55, lines: 1, track: 0.12, min: c * 0.8 });
    const w = set.box[2];
    const x = corner[1] === 'l' ? gx0 + m : gx1 - m - w;
    const y = corner[0] === 't' ? gy1 - m - c : gy0 + m;
    write(S, set, { x, y, p: Math.max(0, (time - at) * 60), k, rate: 60, fade });
  };
  put(R.tl, 'tl'); put(R.tr, 'tr'); put(R.bl, 'bl'); put(R.br, 'br');
}

/** Lays a transparent HTML stand-in over a set text whose first baseline starts at (x, y) div. */
export function proxy(el, S, set, x, y, text = null) {
  const words = text ?? set.letters.map((L, i, a) => L.ch + (a[i + 1] && a[i + 1].line === L.line && a[i + 1].x - (L.x + L.w) > set.size * 0.2 ? ' ' : (a[i + 1] && a[i + 1].line !== L.line ? '\n' : ''))).join('');
  if (el.dataset.text !== words) { el.textContent = words; el.dataset.text = words; }
  const [bx, top, bw, bh] = set.box;
  const [px, py] = S.toPx(x + bx, y - top);
  const k = S.scale();
  el.style.left = `${px}px`; el.style.top = `${py}px`;
  el.style.width = `${Math.max(1, bw * k)}px`; el.style.height = `${Math.max(1, bh * k)}px`;
  el.style.fontSize = `${set.size * k / 0.7}px`;
  el.style.lineHeight = `${set.leading * k}px`;
  el.style.display = set.count ? '' : 'none';
}

/** A ratio "3:2" → [3, 2], whole numbers 1…9. */
export function ratioOf(text) {
  const m = String(text ?? '').match(/(\d+(?:[.,]\d+)?)\s*[:/x×]\s*(\d+(?:[.,]\d+)?)/);
  const v = m ? [m[1], m[2]].map(s => parseFloat(s.replace(',', '.'))) : [3, 2];
  return v.map(x => Math.max(1, Math.min(9, Number.isFinite(x) ? x : 1)));
}

/**
 * An actor box in px: for a set text at (x, y), or (set null) a box of half sizes (ax, ay)
 * round the centre (x, y), all in divisions on the phosphor.
 */
export function actorOf(S, id, set, x, y, ax = 0, ay = 0) {
  if (set) {
    const [bx, top, bw, bh] = set.box;
    const [px, py] = S.toPx(x + bx, y - top), k = S.scale();
    return { id, x: px, y: py, w: bw * k, h: bh * k };
  }
  const [x0, y0] = S.toPx(x - ax, y + ay), [x1, y1] = S.toPx(x + ax, y - ay);
  return { id, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * An exit at `out` seconds (0: none): `p` runs 0→1 over 0.6 s (figures collapse), `fade` 0→1
 * over 0.45 s (the beam stops redrawing the words, which sink into the afterglow).
 */
export function exitOf(time, out) {
  if (!(out > 0)) return { p: 0, fade: 0, gone: false };
  const d = time - out;
  return { p: Math.max(0, Math.min(1, d / 0.6)), fade: Math.max(0, Math.min(1, d / 0.45)), gone: d > 0.7 };
}
