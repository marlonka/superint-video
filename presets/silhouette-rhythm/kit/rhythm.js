/**
 * silhouette-rhythm medium: black silhouettes on flat colour fields, cut to the beat.
 *
 * The frame is a poster of two or three flat fields with hard edges (a sky in two bands, a split,
 * a disc) and a black ground; everything that stands in it is a black silhouette. The film keeps
 * a beat (`BEAT`, 120 BPM): the fields cut to the next palette on a bar or on a beat, the type
 * lands on the beat, and the figures move pose to pose, every move arriving on a beat. Distance
 * is a darker shade of the field behind, never a gradient: far things in a shade, near things in
 * black. A movement can leave echoes, its earlier poses printed in a shade of the field.
 *
 *   const st = stage(canvas, { width, height });
 *   const pal = paletteAt(time, PALETTES, { every: 4 });   // the colours of this bar
 *   st.rect(0, 0, W, H * 0.5, pal.top); st.rect(0, H * 0.5, W, H, pal.low);
 *   st.fill(personPath, INK);                               // a silhouette from figures.js
 *
 * Every function is a pure function of its arguments and of time: no state between frames.
 */
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time and the beat

/** The beat: 120 BPM. A bar is four beats (2 s). */
export const BEAT = 0.5;

export const E = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

/** 0→1 from `at` over `dur` seconds, eased. */
export function ramp(time, at, dur = 0.6, easing = E.inOutCubic) {
  if (dur <= 0) return time >= at ? 1 : 0;
  return easing(clamp((time - at) / dur));
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const TAU = Math.PI * 2;

/** A hash of two integers to 0–1. */
export function hash(a, b = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** A seed from a string. */
export function seedOf(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
/** Smooth 1D value noise, −0.5…0.5. */
export function noise1(x, sd = 0) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return lerp(hash(i, sd), hash(i + 1, sd), s) - 0.5;
}
/** A small deterministic random generator. */
export function lcg(seed) {
  let s = typeof seed === 'number' ? seed >>> 0 : seedOf(seed);
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
/** The format: W, H, u (1 vmin in px), wide / tall / square. */
export function frame(width, height) {
  const r = width / height;
  return { W: width, H: height, u: Math.min(width, height) / 100, wide: r > 1.2, tall: r < 0.83, square: r >= 0.83 && r <= 1.2 };
}

/** Which slot of `every` beats `time` is in, counted from `start` (−1 before it). */
export function slot(time, { every = 4, start = 0 } = {}) {
  return Math.floor((time - start) / (every * BEAT) + 1e-6);
}
/** A kick on every beat (or every `every` beats) from `start`: 1 on the beat, gone after `decay` s. */
export function pulse(time, { every = 1, start = 0, decay = 0.18, until = Infinity } = {}) {
  if (time < start || time > until) return 0;
  const len = every * BEAT, f = (time - start) % len;
  return Math.exp(-f / (decay / 3));
}
/**
 * A hit on every beat (or every `every` beats) from `start`: rises to 1 in `attack` s, then dies
 * away over `release` s. For a nod, a bounce, a kick of the type.
 */
export function hit(time, { every = 1, start = 0, attack = 0.06, release = 0.32, until = Infinity } = {}) {
  if (time < start || time > until) return 0;
  const f = (time - start) % (every * BEAT);
  return f < attack ? E.outQuad(f / attack) : Math.exp(-((f - attack) / release) * 3);
}
/**
 * Pose-to-pose timing. `b` is a count of beats; each beat holds, then moves in its last `move`
 * (a fraction of the beat), so every move arrives on a beat. Returns the warped count.
 */
export function snap(b, move = 0.4) {
  const k = Math.floor(b), f = b - k;
  return k + E.inOutCubic(clamp((f - (1 - move)) / move));
}
/** A freeze-frame: local time that stops for `hold` seconds at `at`, then runs on. */
export function freeze(time, at, hold) {
  return time < at ? time : time < at + hold ? at : time - hold;
}

// ---------------------------------------------------------------- colour

/** The silhouettes and the type on bright fields; the type on the black ground. */
export const INK = '#0d0c10';
export const CREAM = '#fff3e0';
/** The fields: flat, bright enough for a black silhouette to stand out against each of them. */
export const FIELD = {
  lemon: '#ffd23f',
  tangerine: '#ff7a3c',
  coral: '#ff8a70',
  rose: '#ff5e8a',
  lilac: '#b79fff',
  sky: '#5cc5ff',
  mint: '#3fd6a0',
  lime: '#c3ec4c',
  cream: '#fff0d8',
  peach: '#ffb27d',
};
/** Pairs of fields, a top and a lower one, in the order the cuts go through them. */
export const PALETTES = [
  { top: FIELD.lemon, low: FIELD.tangerine },
  { top: FIELD.rose, low: FIELD.lilac },
  { top: FIELD.mint, low: FIELD.sky },
  { top: FIELD.cream, low: FIELD.coral },
  { top: FIELD.lime, low: FIELD.mint },
  { top: FIELD.peach, low: FIELD.rose },
];

export function hexRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
/** Mixes two colours. */
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return toHex(A.map((v, i) => lerp(v, B[i], t)));
}
/** A darker shade of a field, toward the black: depth 0 is the field, 1 is the black. */
export const shade = (field, depth) => mix(field, INK, depth);

/**
 * The palette at `time`: starts at `first` and cuts to the next every `every` beats from
 * `start`; after `until` (seconds) it holds. `list` defaults to PALETTES.
 */
export function paletteAt(time, list = PALETTES, { every = 4, start = 0, until = Infinity, first = 0 } = {}) {
  const t = Math.min(time, until);
  const k = Math.max(0, slot(t, { every, start }));
  return list[(first + k) % list.length];
}

// ---------------------------------------------------------------- the stage

/**
 * One scene's canvas. `fill(c)` floods the frame (call it first in every render, so no pixel
 * of the frame before survives), `rect`, `poly`, `disc` lay flat fields, `ink(path, colour)`
 * fills a Path2D (a silhouette) in px. `F` is the format, `u` 1 vmin in px.
 */
export function stage(canvas, { width, height } = {}) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const F = frame(width, height), W = width, H = height, u = F.u;
  const reset = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; };
  return {
    ctx, F, W, H, u,
    fill(c) { reset(); ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); },
    // fields meet on whole pixels: a hard edge, and nothing of the last frame shows through it
    rect(x0, y0, x1, y1, c) {
      reset();
      ctx.fillStyle = c;
      const a = Math.round(Math.min(x0, x1)), b = Math.round(Math.min(y0, y1));
      ctx.fillRect(a, b, Math.round(Math.max(x0, x1)) - a, Math.round(Math.max(y0, y1)) - b);
    },
    poly(pts, c) {
      reset();
      ctx.fillStyle = c;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    },
    disc(x, y, r, c) { reset(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fill(); },
    ink(path, c = INK) { reset(); ctx.fillStyle = c; ctx.fill(path, 'nonzero'); },
    /** Clips what `draw` lays to the box [x0, y0, x1, y1] (a shot inside a panel). */
    within(box, draw) {
      reset();
      ctx.save();
      ctx.beginPath();
      ctx.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      ctx.clip();
      draw();
      ctx.restore();
      reset();
    },
  };
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Unbounded's and Figtree's vertical metrics in em (ascent, descent, cap height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = "800 100px 'Unbounded'";
  const m = c.measureText('H'), a = c.measureText('Ag');
  c.font = "500 100px 'Figtree'";
  const t = c.measureText('H'), ta = c.measureText('Ag');
  metricsCache = {
    ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100,
    text: { ascent: ta.fontBoundingBoxAscent / 100, descent: ta.fontBoundingBoxDescent / 100, cap: t.actualBoundingBoxAscent / 100 },
  };
  return metricsCache;
}
/** Where the cap height sits inside a block of `size` px and `lh` line height (px from its top). */
export function capTopIn(size, lh, face = 'display') {
  const mt = metrics(), f = face === 'display' ? mt : mt.text;
  return (lh * size - (f.ascent + f.descent) * size) / 2 + f.ascent * size - f.cap * size;
}
/** Where the baseline sits inside a block of `size` px and `lh` line height (px from its top). */
export function baselineIn(size, lh, face = 'display') {
  const mt = metrics(), f = face === 'display' ? mt : mt.text;
  return (lh * size - (f.ascent + f.descent) * size) / 2 + f.ascent * size;
}
/** Puts an absolutely placed element at (x, y) in its layer's px, optionally `w` wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(2)}px`;
  el.style.top = `${y.toFixed(2)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(2)}px`;
}

function lineGroups(el) {
  // by the middle of each word: a *word* in its slab is taller than the words round it
  const lines = [], tol = (parseFloat(getComputedStyle(el).fontSize) || 20) * 0.45;
  let mid = null;
  for (const p of el.children) {
    const m = p.offsetTop + p.offsetHeight / 2;
    if (mid === null || m > mid + tol) { lines.push([]); mid = m; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* reversed out of a black slab), fits it if `fit` is given
 * (fitText options: `max`, `min` in vmin, `width` px, `lines`), then groups the words into
 * lines (`.ln`). A last line of one word takes the word before it along. Returns the lines.
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.ln')];
  delete el.dataset.source;
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln">${l.map(p => p.outerHTML).join(' ')}</span>`).join('');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.ln')];
}

/**
 * Lands type on the beat: each line (or, with `by: 'word'`, each word) is cut in at its moment,
 * `at` plus `step` seconds per piece (an eighth of a bar by default), with a short kick (a
 * little larger, settling in `kick` s), never a fade. At `out` the pieces are cut away again,
 * the last first, `outStep` apart. Returns how many pieces are showing (0–1).
 */
export function punch(el, time, { at = 0, step = BEAT, by = 'line', out = 0, outStep = BEAT / 4, kick = 0.14, size = 0.07 } = {}) {
  let parts;
  if (by === 'word') parts = [...el.querySelectorAll('.word')];
  else {
    parts = [...el.querySelectorAll(':scope > .ln')];
    if (!parts.length) {
      let run = el.querySelector(':scope > .run');
      if (!run) { run = document.createElement('span'); run.className = 'run'; run.append(...el.childNodes); el.append(run); }
      parts = [run];
    }
  }
  const n = parts.length;
  let shown = 0;
  parts.forEach((p, i) => {
    const t0 = at + i * step;
    const gone = out > 0 && time >= out + (n - 1 - i) * outStep;
    const on = time >= t0 && !gone;
    p.style.visibility = on ? 'visible' : 'hidden';
    const k = on ? 1 + size * (1 - E.outCubic(clamp((time - t0) / kick))) : 1;
    p.style.transform = k > 1.0005 ? `scale(${k.toFixed(4)})` : '';
    if (on) shown++;
  });
  return n ? shown / n : 0;
}
