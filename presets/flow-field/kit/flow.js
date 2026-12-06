/**
 * flow-field: what every block shares. The ramps (one warm ramp on paper, one cool-to-gold ramp
 * at night), a stage per size and sheet (sheet + grid + seeds, built once), type as an obstacle
 * the flow parts round, the growth of lines out of their seeds (entrance) and back into them
 * (exit), and the standard style for lines.
 *
 *   const St = stage(canvas, context, { night, margin: 6 })   // {S, G, u, W, H, F, box}
 *   const O = obstacles(St.G, typeMask([title]), { margin: 5 * u, halo: 1.2 * u, key })
 *   St.G.solve(time, parts, { obstacles: O })
 *   const L = streams(St.G, St.seeds('title', O), { steps: 30, step: 0.5 * u })
 *   St.S.begin(); St.S.lines(L, lineStyle(St, { grow, pulse: pulseAt(time) })); St.S.end(time)
 */
import { grid, seeds, crowding, clamp, smooth } from './field.js';
import { sheet, ramp, lin } from './ink.js';
import { splitWords, fitText } from './kit.js';

/** The two ramps by speed. Calm is ink (or dim blue light); only the strong part takes colour. */
export const RAMPS = {
  paper: ramp([[0, '#25313e'], [9, '#2a3a4b'], [15, '#3d5f6e'], [21, '#8a7440'], [26, '#a8792f'], [32, '#c25f28'], [40, '#b8301c']]),
  night: ramp([[0, '#1f3d58'], [9, '#2b6582'], [15, '#3f9fb0'], [21, '#8ccfc8'], [27, '#e7d79a'], [34, '#f6b867'], [42, '#ff8a5c']]),
};

/** A stepped version of a ramp at the given thresholds (bands that mean something). */
export function bands(stops, night = false) {
  return ramp(stops, { stepped: true });
}

const stages = new Map();
/**
 * The stage for a canvas at this size and sheet: S (ink.js sheet), G (field grid over the frame
 * plus `margin` vmin on every side), u, W, H, F and seeds(key, O, spacing) cached per key.
 */
export function stage(canvas, { width: W, height: H }, { night = false, margin = 6, cell = 0.5, box = null } = {}) {
  const k = `${W}x${H}:${night}:${margin}:${box ? box.join(',') : ''}`;
  let St = stages.get(k);
  if (St) return St;
  // one sheet per size and ink: a new size (Studio switching formats) gets its own
  for (const old of stages.values()) old.dead = true;
  const S = sheet(canvas, { width: W, height: H, mode: night ? 'night' : 'paper' });
  const u = S.u, m = margin * u;
  const wb = box ? { x: box[0], y: box[1], w: box[2], h: box[3] } : { x: -m, y: -m, w: W + 2 * m, h: H + 2 * m };
  const G = grid({ ...wb, cell: Math.max(3, Math.round(cell * u)) });
  const seedCache = new Map();
  St = {
    S, G, u, W, H, F: S.F, night, box: wb,
    seeds(key, O = null, spacing = 3.6, keep = null) {
      const sk = `${key}:${spacing}:${O ? O.centres.length + ':' + O.margin : ''}`;
      let s = seedCache.get(sk);
      if (!s) { s = seeds(G, spacing * u, key, O, keep); seedCache.set(sk, s); }
      return s;
    },
  };
  stages.set(k, St);
  return St;
}

/**
 * A mask painter for obstacles made of type: every `.word` of the given elements is painted
 * with its own font at its place in the frame (measured from the DOM, transforms ignored) and
 * thickened by `grow` px, so the lines keep clear of the letters.
 */
export function typeMask(elements, { grow = 0, frameOf = null } = {}) {
  const words = [];
  for (const el of elements.filter(Boolean)) {
    const host = el.getBoundingClientRect();
    const ws = el.querySelectorAll('.word');
    const list = ws.length ? [...ws] : [el];
    for (const w of list) {
      const cs = getComputedStyle(w);
      // the word's place without its animation transform: offsets inside the element
      let x = w.offsetLeft, y = w.offsetTop, p = w.offsetParent;
      while (p && p !== el.offsetParent) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent; }
      const base = el.offsetParent ? el.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
      words.push({ text: w.textContent, font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, x: base.left + x, y: base.top + y, h: w.offsetHeight, size: parseFloat(cs.fontSize), ls: cs.letterSpacing });
    }
    void host;
  }
  // each line of type as a band, so the words of a line are one piece and no flow runs between them
  const rows = new Map();
  for (const w of words) {
    const k = Math.round(w.y);
    const r = rows.get(k) || { x0: Infinity, x1: -Infinity, y: w.y, h: w.h, size: w.size };
    r.x0 = Math.min(r.x0, w.x); r.x1 = Math.max(r.x1, w.x + measureWidth(w)); rows.set(k, r);
  }
  // and the gaps between rows above each other filled, so no pocket of stagnant flow is left
  const sorted = [...rows.values()].sort((a, b) => a.y - b.y);
  return ctx => {
    for (const r of rows.values()) {
      const h = r.size * 0.52, y = r.y + r.h / 2 - h * 0.45, x0 = r.x0 + r.size * 0.1, x1 = r.x1 - r.size * 0.1;
      const [ax, ay] = frameOf ? frameOf(x0, y) : [x0, y];
      if (x1 > x0) { ctx.beginPath(); ctx.roundRect(ax, ay, x1 - x0, h, h / 2); ctx.fill(); }
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i], b = sorted[i + 1];
      const x0 = Math.max(a.x0, b.x0) + Math.min(a.size, b.size) * 0.15, x1 = Math.min(a.x1, b.x1) - Math.min(a.size, b.size) * 0.15;
      const y0 = a.y + a.h * 0.5, y1 = b.y + b.h * 0.5;
      if (x1 > x0 && y1 - y0 < Math.max(a.h, b.h) * 2.2) {
        const [ax, ay] = frameOf ? frameOf(x0, y0) : [x0, y0];
        ctx.fillRect(ax, ay, x1 - x0, y1 - y0);
      }
    }
    for (const w of words) {
      ctx.font = w.font;
      ctx.letterSpacing = w.ls === 'normal' ? '0px' : w.ls;
      ctx.textBaseline = 'alphabetic';
      const m = ctx.measureText(w.text);
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      const by = w.y + (w.h - (asc + desc)) / 2 + asc;
      const [fx, fy] = frameOf ? frameOf(w.x, by) : [w.x, by];
      ctx.fillText(w.text, fx, fy);
      if (grow > 0) { ctx.lineWidth = grow * 2; ctx.lineJoin = 'round'; ctx.strokeText(w.text, fx, fy); }
    }
  };
}

const mctx = new OffscreenCanvas(4, 4).getContext('2d');
function measureWidth(w) { mctx.font = w.font; mctx.letterSpacing = w.ls === 'normal' ? '0px' : w.ls; return mctx.measureText(w.text).width; }

/**
 * Lines grow out of their seeds: a sweep that starts at `at` s and reaches every line within
 * `spread` s in the order given by `order(x, y)` (0…1, e.g. upstream first), each line taking
 * `dur` s to reach full length; from `out` s (0 = never) they draw back into their seeds.
 * `from` is how much of each line is already there at `at` (a first frame that is a picture).
 */
export function growth(time, { at = 0, dur = 0.9, spread = 0.8, order = null, out = 0, outDur = 0.55, outSpread = 0.35, from = 0 } = {}) {
  return (l, x, y) => {
    const o = order ? clamp(order(x, y)) : 0;
    const t = (time - at - o * spread) / dur;
    let g = from + (1 - from) * smooth(0, 1, t);
    if (out > 0) g *= 1 - smooth(0, 1, (time - out - (1 - o) * outSpread) / outDur);
    return g;
  };
}

/** The running strokes: `rate` travel units a second, a stroke every `len` units. */
export const pulseAt = (time, { rate = 42, len = 70, size = 0.3, k = 0.55, w = 0.5, rgb = null } = {}) => ({ clock: time * rate, len, size, k, w, rgb });

/**
 * The standard line style: colour by speed from the sheet's ramp, half width from 0.42 px
 * (calm) to `maxW` px (strong), crowding thinned, growth and pulses as given.
 */
export function lineStyle(St, L, { grow = null, pulse = null, alpha = null, maxW = 1.05, vmax = 40, colour = null, mask = null, calm = null, value = null } = {}) {
  const R = colour || (St.night ? RAMPS.night : RAMPS.paper);
  const crowd = crowding(L, St.G, St.u * 0.75);
  const k = St.u / 10.8;
  const minW = 0.42 * k, span = (maxW - 0.42) * k;
  return {
    color: R.at, width: v => minW + span * smooth(0, vmax, v), alpha: alpha ?? (St.night ? 0.62 : 0.8), crowd, grow, mask, calm, value,
    pulse: pulse ? { by: v => 0.3 + 0.7 * smooth(2, 16, v), ...pulse, rgb: pulse.rgb || (St.night ? lin('#fff4dc') : null), w: (pulse.w ?? 0.5) * k } : null,
  };
}

/**
 * Lines that are drawn, not solved (the flows of a chart): polylines [[x, y], …] resampled to
 * `per` points each, in the shape `streams()` returns, so the sheet draws them like streamlines.
 * `speed(l, x, y)` gives each point's speed (width, strokes); travel time as in `streams()`.
 */
export function bundle(polys, { per = 160, speed = () => 10, cut = 1.5, phase = l => (l * 0.618) % 1 } = {}) {
  const n = polys.length, N = n * per;
  const X = new Float32Array(N), Y = new Float32Array(N), V = new Float32Array(N), T = new Float32Array(N), seeds = new Float32Array(n * 3);
  polys.forEach((pl, l) => {
    const cum = [0];
    for (let i = 1; i < pl.length; i++) cum.push(cum[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
    const len = cum[cum.length - 1], h = len / (per - 1);
    let j = 1, t = 0;
    for (let k = 0; k < per; k++) {
      const s = h * k;
      while (j < pl.length - 1 && cum[j] < s) j++;
      const f = clamp((s - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1));
      const o = l * per + k, x = pl[j - 1][0] + (pl[j][0] - pl[j - 1][0]) * f, y = pl[j - 1][1] + (pl[j][1] - pl[j - 1][1]) * f;
      X[o] = x; Y[o] = y; V[o] = speed(l, x, y);
      if (k) t += h / Math.pow(Math.max(V[o], cut * 0.25) / cut, 0.6);
      T[o] = t;
    }
    seeds[l * 3] = X[l * per]; seeds[l * 3 + 1] = Y[l * per]; seeds[l * 3 + 2] = phase(l);
  });
  return { n, per, steps: (per - 1) >> 1, X, Y, V, Q: V, T, seeds };
}

/** Sets an element's left/top/width in px and returns it. */
export function place(el, x, y, w = null) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== null) el.style.width = `${w}px`;
  return el;
}

/** Fades and lifts an element in at `at` and out at `out` (0 = holds), in vmin. */
export function show(el, time, at, out = 0, { rise = 1.2, dur = 0.6 } = {}) {
  const a = smooth(0, 1, (time - at) / dur) * (out > 0 ? 1 - smooth(0, 1, (time - out) / 0.4) : 1);
  el.style.opacity = a.toFixed(3);
  el.style.transform = `translateY(${((1 - smooth(0, 1, (time - at) / dur)) * rise).toFixed(3)}vmin)`;
  return a;
}

/** The night or paper look on the body, set before anything measures. */
export function sheetClass(night) { document.body.classList.toggle('night', !!night); }

/** Alpha for lines inside the printed frame `inset` vmin from the screen edge (soft over 0.8 vmin). */
export function inFrame(St, inset = 2.6) {
  const { S, u, W, H } = St, m = inset * u;
  return (x, y) => { const [sx, sy] = S.at(x, y); return smooth(0, 0.8 * u, Math.min(sx - m, sy - m, W - m - sx, H - m - sy)); };
}

/**
 * Sets a text element once per key: text (with *accent* words), width and size fitted between
 * `max` and `min` vmin in `lines` lines. Returns the element's words.
 */
export function setText(el, text, { w, max, min = max * 0.5, lines = 3, words = true } = {}) {
  if (!words) { el.textContent = text; }
  const ws = words ? splitWords(el, text) : [];
  ws.forEach(x => { x.style.transform = ''; x.style.opacity = ''; });
  el.style.width = `${w}px`;
  fitText(el, { max, min, width: w, lines });
  return ws;
}

/** Word-by-word rise: each word from `at` + i·gap, out with the block. */
export function revealIn(words, time, at, out = 0, { gap = 0.08, dur = 0.55, rise = 2.2 } = {}) {
  words.forEach((w, i) => {
    const p = smooth(0, 1, (time - at - i * gap) / dur);
    const a = p * (out > 0 ? 1 - smooth(0, 1, (time - out) / 0.35) : 1);
    w.style.opacity = a.toFixed(3);
    w.style.transform = `translateY(${((1 - p) * rise).toFixed(3)}vmin)`;
  });
}

/** A box for review: an element's rect. */
export function box(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
