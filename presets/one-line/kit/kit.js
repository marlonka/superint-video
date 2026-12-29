import { enableCinema } from '/runtime/cinema.js';
enableCinema("paper-pigment", {"paper":0.4,"paperFibers":0.45,"relief":0.26,"keyLight":0.16,"grain":0.014,"vignette":0.18,"contrast":1.08,"saturation":1.07,"agx":0.38});
/**
 * one-line scene kit: what every block shares. The line itself is in line.js (curves, arc
 * length, morphing, the pen, the colour shape, the paper), the hand in script.js, the drawings
 * in pictures.js. Here: chaining pictures, written words and the pen's travel between them into
 * the one line a block draws, pacing the pen along it, the small print in Geist, the invisible
 * text proxies Studio edits, and the list and number helpers. Every function is a pure function
 * of its arguments, so seeking backwards or jumping gives the same picture as playback.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';
import { path, through, travel, tremble, clamp, ramp, lerp, inOut, at, HAIR } from './line.js';
import { setScript, scriptPts, accentBoxes } from './script.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}): the face of the small print. */
export const fontsReady = Promise.all([
  document.fonts.load("500 24px 'Geist'"),
  document.fonts.load("600 24px 'Geist'"),
]).then(() => document.fonts.ready);

/**
 * Builds a scene's plan once per distinct key (the format and the props it depends on):
 * `const plan = keyed(context => {...})`, then `plan(context, key)` in render.
 */
export function keyed(build) {
  let key = null, built = null;
  return (context, k) => {
    if (built === null || k !== key) { key = k; built = build(context); }
    return built;
  };
}

/** Splits a list prop into trimmed items: one per line, or separated by `;` (empty items dropped). */
export const items = text => String(text ?? '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);

/** Numbers from a list prop ("12; 7,5; 30" or "12, 7.5, 30"): German decimal commas allowed after `;`. */
export function numbers(text) {
  const s = String(text ?? '');
  const parts = s.includes(';') ? s.split(';') : s.split(/[,\s]+/);
  return parts.map(p => Number(p.trim().replace(/\s/g, '').replace(',', '.'))).filter(Number.isFinite);
}

/** A number as German or English prose wants it. */
export function formatNumber(value, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  return Number(value).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Text without the `*accent*` marks, for the data-prop proxies and the check. */
export const plain = text => String(text ?? '').replace(/\*/g, '');

// ---------------------------------------------------------------- one line from parts

/** The direction a point list leaves at its end (k = -1) or starts at its start (k = 1). */
export function dirOf(pts, k, reach = 8) {
  if (pts.length < 2) return 0;
  if (k < 0) {
    const a = pts[Math.max(0, pts.length - 1 - reach)], b = pts[pts.length - 1];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  const a = pts[0], b = pts[Math.min(pts.length - 1, reach)];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/**
 * Chains a block's parts into its one line. A part is {pts, kind, …} (dense points of a
 * picture, a place or written words) or {travel: {bend, loop, side, h}} (the pen travelling from
 * the end of the part before to the start of the next), or {to: [x, y], …travel} (travelling
 * to a point, e.g. off the edge of the frame). Returns {P, spans}: the path and, for every part,
 * {a, b, base, part} with its arc lengths and the index of its first point in the path.
 */
export function chain(parts) {
  const pts = [], built = [];
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k];
    let list = p.pts;
    if (!list) {
      const next = parts.slice(k + 1).find(q => q.pts)?.pts;
      const A = pts[pts.length - 1];
      const B = p.to || next?.[0];
      if (!A || !B) { built.push(null); continue; }
      const a0 = dirOf(pts, -1), a1 = p.to ? (p.a1 ?? Math.atan2(B[1] - A[1], B[0] - A[0])) : dirOf(next, 1);
      list = through(travel(A, B, { a0, a1, ...(p.travel || {}) }), 1.8);
    }
    let base = pts.length;
    for (let i = 0; i < list.length; i++) {
      if (i === 0 && pts.length) {
        const q = pts[pts.length - 1];
        if (Math.abs(q[0] - list[0][0]) < 0.01 && Math.abs(q[1] - list[0][1]) < 0.01) { base = pts.length - 1; continue; }
      }
      pts.push(list[i]);
    }
    built.push({ base, n: list.length, part: p });
  }
  const P = path(pts);
  const spans = built.map(s => s && { a: P.cum[s.base], b: P.cum[Math.min(P.n - 1, s.base + s.n - 1)], base: s.base, part: s.part });
  return { P, spans };
}

/** The arc length of a part's own point index i (e.g. a letter's first point). */
export const lengthAt = (P, span, i) => P.cum[clamp(span.base + i, 0, P.n - 1)];

/**
 * Paces the pen along a chained line between t0 and t1: every span gets time by its length,
 * travel and places quicker than pictures and words (`speed` by kind), the whole run easing in
 * and out. Returns reach(time) → arc length of the pen, and when(s) → time the pen passes s.
 */
export function pace(spans, len, { t0 = 0, t1 = 2, speed = {} } = {}) {
  const SPEED = { travel: 2.2, text: 1.15, picture: 1, place: 1.4, ...speed };
  const knots = [[0, 0]];
  let acc = 0;
  for (const s of spans) {
    if (!s) continue;
    const kind = s.part.pts ? (s.part.kind || 'picture') : 'travel';
    acc += (s.b - s.a) / (SPEED[kind] || 1);
    knots.push([acc, s.b]);
  }
  const total = acc || 1;
  for (const k of knots) k[0] /= total;
  const warp = u => {
    // ease in over the first 7 %, out over the last 7 %, linear between (velocity matched)
    const e = 0.07, v = 1 / (1 - e);
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    if (u < e) return (v * u * u) / (2 * e);
    if (u > 1 - e) return 1 - (v * (1 - u) * (1 - u)) / (2 * e);
    return v * (u - e / 2);
  };
  const reach = time => {
    if (time <= t0) return 0;
    if (time >= t1) return len;
    const u = warp((time - t0) / (t1 - t0));
    let i = 1;
    while (i < knots.length - 1 && knots[i][0] < u) i++;
    const [ua, sa] = knots[i - 1], [ub, sb] = knots[i];
    return lerp(sa, sb, ub > ua ? clamp((u - ua) / (ub - ua)) : 1);
  };
  const when = s => {
    // invert by bisection (reach is monotonic)
    let lo = t0, hi = t1;
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (reach(m) < s) lo = m; else hi = m; }
    return hi;
  };
  return { reach, when, t0, t1 };
}

/** A point at arc length s, with the direction the line runs there. */
export const pointOn = (P, s) => at(P, s);

// ---------------------------------------------------------------- words on the page

/**
 * Small print in Geist (kickers, sources, labels, step numbers): sets an element's text and
 * places it in scene pixels. `align` 0 left, 0.5 centre, 1 right of x. Returns its box.
 */
export function smallPrint(el, text, { x, y, size, align = 0, width = null, fit = false, color = null, upper = true, track = 0.14, weight = 500 }) {
  if (!el) return null;
  const t = String(text ?? '');
  if (el.dataset.text !== t) { el.textContent = t; el.dataset.text = t; }
  if (!t) { el.style.display = 'none'; return null; }
  el.style.display = '';
  el.style.fontSize = `${size.toFixed(2)}px`;
  el.style.fontWeight = String(weight);
  el.style.letterSpacing = `${track}em`;
  el.style.textTransform = upper ? 'uppercase' : 'none';
  if (color) el.style.color = color;
  el.style.whiteSpace = width && !fit ? 'normal' : 'nowrap';
  el.style.width = width && !fit ? `${width.toFixed(1)}px` : 'auto';
  el.style.textAlign = align === 0.5 ? 'center' : align === 1 ? 'right' : 'left';
  if (fit && width) {
    // one line: shrinks until it fits the width (not below 70 %)
    let s = size;
    for (let k = 0; k < 8 && el.getBoundingClientRect().width > width && s > size * 0.7; k++) {
      s *= 0.94;
      el.style.fontSize = `${s.toFixed(2)}px`;
    }
  }
  const w = width && !fit ? width : el.getBoundingClientRect().width;
  const h = el.getBoundingClientRect().height;
  const left = x - w * align;
  el.style.left = `${left.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  return { x: left, y, w, h };
}

/**
 * A transparent copy of a written text laid over its letters, so Studio can find, click and
 * retype it (the letters themselves are line on the canvas).
 */
export function proxy(el, box, text, size) {
  if (!el) return;
  const t = String(text ?? '');
  if (el.dataset.text !== t) { el.textContent = t; el.dataset.text = t; }
  if (!box || !t) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.style.left = `${box.x.toFixed(1)}px`;
  el.style.top = `${box.y.toFixed(1)}px`;
  el.style.width = `${Math.max(4, box.w).toFixed(1)}px`;
  el.style.height = `${Math.max(4, box.h).toFixed(1)}px`;
  el.style.fontSize = `${Math.max(6, size).toFixed(1)}px`;
}

/** Fades the small print and proxies of a block out with its exit (k: 1 shown, 0 gone). */
export function fade(els, k) {
  for (const el of els) if (el) el.style.opacity = String(clamp(k));
}

/**
 * A text written by the line: sets it in the hand (size and min are the em in px), places the
 * block with its left at x and its top at `top` (or centred on `cy`, or ending at `bottom`), and
 * returns {set, ox, oy, pts, from, to, box, accents}: the dense points (with the hand's tremor),
 * each letter's first and last point, the box round the words and the accent words' boxes.
 */
export function written(text, { size, min = size * 0.55, width, lines = 3, align = 0, x, top = null, cy = null, bottom = null, base = null, seed = 'text', u = 10.8 }) {
  const set = setScript(text, { size, min, width, lines, align });
  const oy = base != null ? base : cy != null ? cy - set.box.h / 2 - set.box.y : top != null ? top - set.box.y : bottom - set.box.h - set.box.y;
  const sp = scriptPts(set, x, oy);
  const pts = tremble(sp.pts, { amp: 0.045 * u, wave: 6 * u, seed });
  const box = { x: x + set.box.x, y: oy + set.box.y, w: set.box.w, h: set.box.h };
  return { set, ox: x, oy, pts, from: sp.from, to: sp.to, box, accents: accentBoxes(set, x, oy) };
}

/** The line coming in from beyond the left edge (or `from`) to a point, along the ground. */
export function entry(to, { u, from = null, seed = 'in' }) {
  const f = from || [-2.5 * u, to[1] + 0.4 * u];
  const m = [(f[0] + to[0]) / 2, (f[1] + to[1]) / 2 + 0.3 * u];
  return tremble(through([{ x: f[0], y: f[1], h: 1 }, { x: m[0], y: m[1], h: 1 }, { x: to[0], y: to[1], h: 1 }], 2), { amp: 0.08 * u, wave: 8 * u, seed });
}

/**
 * The way back under a written text: from the end of its last stroke the pen turns down and
 * runs back left under the last line, an underline the line draws on its way to the next thing,
 * ending at `x` (beyond the left edge, if the next thing starts there). `h` is its weight.
 */
export function underline(W, { x, h = 0.9, drop = 0.34, hook = 1, u }) {
  const set = W.set, s = set.size, k = hook * s, last = set.lines[set.lines.length - 1], e = W.pts[W.pts.length - 1];
  const by = W.oy + last.y + drop * s;
  const lx0 = W.ox + last.x, lx1 = lx0 + last.w;
  const pts = [
    { x: e[0], y: e[1], h: HAIR },
    { x: e[0] + 0.16 * k, y: e[1] - 0.05 * k, h: 0.6 },
    { x: Math.max(e[0] + 0.26 * k, lx1 + 0.1 * k), y: by - 0.05 * k, h },
    { x: Math.max(e[0] + 0.06 * k, lx1 - 0.08 * k), y: by + 0.1 * k, h },
    { x: lerp(lx0, lx1, 0.55), y: by + 0.05 * k, h },
  ];
  if (x < lx0) pts.push({ x: lx0 - 0.04 * s, y: by + 0.1 * k, h }, { x, y: by + 0.22 * k + 0.4 * u, h });
  else pts.push({ x, y: by + 0.12 * k, h });
  return tremble(through(pts, 1.6), { amp: 0.05 * u, wave: 7 * u, seed: 'under' });
}

/**
 * The way up the left side of a block of writing to its first letter `F`, with a small loop low
 * down where it turns: `x` the left of the writing, `low` the height of the loop.
 */
export function margin(F, { x, low, u }) {
  return {
    via: [[x - 5.2 * u, low + 1.2 * u], [x - 2.6 * u, low - 1.6 * u], [x - 4.6 * u, low - 3.2 * u], [x - 6 * u, low - 1 * u], [x - 3.4 * u, (low + F[1]) / 2], [x - 3.6 * u, F[1] + 4 * u]],
    bend: 0.35,
    a1: -Math.PI / 2 + 0.15,
  };
}

export { clamp, ramp, lerp, inOut };
