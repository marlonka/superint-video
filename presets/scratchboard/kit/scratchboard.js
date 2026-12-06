/**
 * scratchboard medium, the take: layout, lettering, inks and the camera that never cuts; what
 * turns the knife's strokes (knife.js) into a board (board.js) frame by frame.
 *
 * - `frame(W, H)`: 1 vmin, the format, the safe margin.
 * - The long take: `take(time, {speed, out})` is the camera's travel to the right, a steady
 *   drift that never stops and, at the exit, speeds up and carries the picture out to the left
 *   into unscratched black; `layer(cam, travel, depth)` is the view of a layer `depth` away
 *   (0 the far sky, 1 the subject, more than 1 the near ground), so near things pass faster.
 * - Type is scratched too: `setType()` fits a text to a box, `scratchType()` scratches it letter
 *   by letter, each letter out of a few diagonal strokes that widen until it is solid white, the
 *   marked word (`*word*`) tinted amber; small lines (kickers, labels) are set in Jost. `ghost()`
 *   puts the transparent HTML stand-ins on the scratched words so Studio can select them.
 * - `tint()`: a transparent ink brushed over the scratches, spreading from where the brush
 *   touched down.
 * - `print()`: one frame: the layers' strokes made by now (each under its own view, far to near,
 *   every near silhouette painting out what lies behind it), type and inks, the ink brushed back
 *   over at the exit, through the board.
 *
 * Coordinates are board pixels at rest (the frame's own pixels; `u` is 1 vmin).
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, lerp, smooth, rng, spline, vn, TAU, tracePath, bbox, resample, stroke, Plate, Region } from './knife.js';

export { clamp, lerp, smooth, rng, spline, vn, TAU };

/** The board's colours and the inks laid over the scratches (as a full coat looks on the clay). */
export const INK = {
  board: '#141210',
  clay: '#efe7d5',
  accent: '#e9a03a',
};
export const PIGMENT = {
  amber: '#e9a03a',
  ember: '#d8643e',
  frost: '#a9c3d6',
  moss: '#a7b57e',
  rose: '#d9a19a',
};

/** Easings. */
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
/** 0 → 1 over [at, at + dur], eased. */
export function ramp(time, at, dur = 0.6, easing = E.inOut) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** The board's layout: u (1 vmin), the format, the margin m (5 vmin). */
export function frame(W, H) {
  const u = Math.min(W, H) / 100, ar = W / H;
  const F = { wide: ar > 1.2, tall: ar < 0.8, square: ar >= 0.8 && ar <= 1.2 };
  return { W, H, u, F, m: 5 * u };
}
/** A camera: zoom z about the board point f (it stays put on screen). */
export const camera = (z = 1, f = [0, 0]) => [f[0] * (1 - z), f[1] * (1 - z), z];
export const toScreen = (c, x, y) => [x * c[2] + c[0], y * c[2] + c[1]];

// ---------------------------------------------------------------- the long take

/**
 * How far the camera has travelled to the right by `time` (px of the subject's plane): a steady
 * `speed` (px a second) that has been going since before the clip began, and from `out` − 0.9 s
 * a run of `run` px more that carries the picture out to the left.
 */
export function take(time, { speed = 20, out = 0, run = 0 } = {}) {
  let x = speed * time;
  if (out > 0 && run > 0) { const k = ramp(time, out - 0.9, 0.9, E.in); x += run * k; }
  return x;
}
/** The view [ox, oy, z] of a layer `depth` away, under camera `cam` after a travel of `travel` px. */
export const layer = (cam, travel, depth = 1) => [cam[0] - travel * depth * cam[2], cam[1], cam[2]];

// ---------------------------------------------------------------- type

/** The display face: the film's font when one is chosen, else Gloock. */
export const FACE = () => fontFamily("'Gloock', Georgia, serif");
/** The face of the small lines: Jost, as the tool bundles it. */
export const SMALL = "'Jost', 'Futura', sans-serif";

/** Text with *emphasis* → runs [[text, emphasised], …]. */
export function runs(str) {
  const out = [];
  String(str).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const em = p.startsWith('*') && p.endsWith('*') && p.length > 2; out.push([em ? p.slice(1, -1) : p, em]); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');

const MEASURE = document.createElement('canvas').getContext('2d');
const fontOf = (size, weight, italic, font) => `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
const setFont = (g, size, weight, italic, font, track) => { g.font = fontOf(size, weight, italic, font); g.letterSpacing = `${(track * size).toFixed(2)}px`; };
/** Width of a string as set (with tracking; the marked word in italic when `emItal`). */
export function measure(str, size, { weight = 400, italic = false, font = FACE(), track = 0, emItal = false } = {}) {
  let w = 0;
  for (const [s, em] of runs(str)) { setFont(MEASURE, size, em && emItal ? 400 : weight, italic || (em && emItal), font, track); w += MEASURE.measureText(s).width; }
  return w;
}
/** The face's ascent, descent and cap height (share of the size). */
export function metrics(weight = 400, italic = false, font = FACE()) {
  MEASURE.font = fontOf(100, weight, italic, font); MEASURE.letterSpacing = '0px';
  const m = MEASURE.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100, cap: MEASURE.measureText('H').actualBoundingBoxAscent / 100 };
}
/** Greedy line breaking by measured width; keeps *emphasis* marks paired per line. */
export function wrap(str, size, maxW, o = {}) {
  const words = String(str).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const test = cur ? `${cur} ${w}` : w; if (cur && measure(test, size, o) > maxW) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur);
  let open = false;
  return lines.map(l => {
    let s = open ? `*${l}` : l;
    if ((s.match(/\*/g) || []).length % 2) { s += '*'; open = true; } else open = false;
    return s.replace(/\*\*/g, '');
  });
}

/**
 * Type fitted to a box: wraps `text` to at most `lines` lines of width `w` at the largest size
 * from `max` down to `min` (px), balances the lines and lays them out. `caps` sets capitals,
 * `track` spaces the letters (share of the size); `font` and `weight` choose the face (Gloock
 * 400 by default, `SMALL` at 500 for small lines). x is the left edge (the centre for 'center', the right edge for
 * 'right'), `top` the cap top of the first line. Returns {size, pitch, rows: [{y, x, w, runs:
 * [[text, em, x, w]]}], box [x, y, w, h] (cap top to the last baseline), …}.
 */
export function setType({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.12, weight = 400, italic = false, caps = false, track = 0, emItal = false, font = FACE(), balance = true }) {
  const src = caps ? String(text).toUpperCase() : String(text);
  const o = { weight, italic, font, track, emItal };
  let size = max, lines;
  for (;;) {
    lines = wrap(src, size, w, o);
    if ((lines.length <= most && Math.max(...lines.map(l => measure(l, size, o))) <= w) || size <= min) break;
    size *= 0.96;
  }
  size = Math.round(size);
  if (balance && lines.length > 1) {
    let lo = w * 0.4, hi = w;
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(src, size, mid, o).length <= lines.length) hi = mid; else lo = mid; }
    lines = wrap(src, size, hi + 1, o);
  }
  const mt = metrics(weight, italic, font), pitch = Math.round(size * leading), base = top + size * mt.cap;
  const widths = lines.map(l => measure(l, size, o)), tw = Math.max(...widths);
  const rows = lines.map((l, i) => {
    let lx = align === 'center' ? x - widths[i] / 2 : align === 'right' ? x - widths[i] : x;
    const rr = runs(l).map(([s, em]) => { const ww = measure(em ? `*${s}*` : s, size, o); const r = [s, em, lx, ww]; lx += ww; return r; });
    return { y: base + i * pitch, x: rr.length ? rr[0][2] : x, w: widths[i], runs: rr };
  });
  const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  return { text: src, lines, size, pitch, weight, italic, caps, track, emItal, font, align, x, top, base, mt, rows, box: [left, top, tw, (lines.length - 1) * pitch + size * mt.cap] };
}
/** Moves set type so its cap top is at `top`. */
export function moveType(T, top) {
  const dy = top - T.top;
  return { ...T, top, base: T.base + dy, rows: T.rows.map(r => ({ ...r, y: r.y + dy })), box: [T.box[0], T.box[1] + dy, T.box[2], T.box[3]] };
}
/**
 * A heading: the kicker in spaced capitals (Jost) over a short scratched rule, the title under
 * it (Gloock), as one block at x (its left edge, centre or right edge by `align`), its top at
 * `top` or its middle at `mid`. `w` the measure, `max`/`min` the title's size (px), `lines` its
 * most lines; `ruleAt` when the rule is scratched. Returns {K, T, rule (a Plate), box, bottom};
 * either text may be empty.
 */
export function heading({ kicker = '', title = '', x, top = 0, mid = null, w, max, min = max * 0.5, lines = 3, align = 'left', u, kmax = null, leading = 1.06, ruleAt = 0.25 }) {
  const ks = kmax || 2.4 * u;
  const K0 = kicker ? setType({ text: kicker, x, top: 0, w, max: ks, min: ks * 0.8, lines: 1, caps: true, track: 0.24, weight: 500, font: SMALL, balance: false, align }) : null;
  const T0 = title ? setType({ text: title, x, top: 0, w, max, min, lines, leading, align }) : null;
  const gap = K0 ? K0.box[3] + (T0 ? 4.4 * u : 0) : 0, h = gap + (T0 ? T0.box[3] : 0);
  const y0 = mid != null ? mid - h / 2 : top;
  const K = K0 && moveType(K0, y0), T = T0 && moveType(T0, y0 + gap);
  const rule = new Plate();
  if (K) {
    const len = Math.min(K.box[2] * 0.6, 14 * u), ry = K.box[1] + K.box[3] + 2 * u, x0 = align === 'center' ? x - len / 2 : align === 'right' ? x - len : x;
    rule.add('rule', stroke([[x0, ry], [x0 + len / 2, ry + 0.1 * u], [x0 + len, ry]], { w: 0.3 * u, w0: 1, w1: 1, taper: 5 * u, swell: 0.8 })).cut('rule', ruleAt, ruleAt + 0.45);
  }
  const bs = [K, T].filter(Boolean).map(t => t.box), bx0 = Math.min(...bs.map(b => b[0])), bx1 = Math.max(...bs.map(b => b[0] + b[2]));
  return { K, T, rule, box: [bx0, y0, bx1 - bx0, h], bottom: T ? T.box[1] + T.box[3] + T.size * T.mt.desc : y0 + h };
}
/** Scratches heading Hd by t: the kicker from `kAt`, its rule, the title from `tAt`. */
export function scratchHeading(P, Hd, t, { kAt = 0.1, tAt = 0.4, rate = 20, krate = 36 } = {}) {
  Hd.rule.draw(P.scr, t);
  if (Hd.K) scratchType(P, Hd.K, t, { at: kAt, rate: krate });
  if (Hd.T) scratchType(P, Hd.T, t, { at: tAt, rate });
}
/** The box of type T with its descenders, padded by `pad` px. */
export const typeBox = (T, pad = 0) => [T.box[0] - pad, T.box[1] - pad, T.box[2] + 2 * pad, T.box[3] + T.size * T.mt.desc + 2 * pad];
/** A keep(x, y) test that is false inside any of the boxes (for strokes that must not cross type). */
export const avoid = boxes => (x, y) => !boxes.some(b => b && x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]);
/** The quiet room round type: paints the board black behind each of T's lines (feathered), on the stroke layer. */
export function hush(P, T, { pad = 2, k = 1 } = {}) {
  if (!T || k <= 0) return;
  const g = P.scr, p = pad * (P.u || 10), cap = T.size * T.mt.cap, desc = T.size * T.mt.desc;
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = k; g.fillStyle = '#000';
  g.filter = `blur(${(p * 0.6).toFixed(1)}px)`;
  g.beginPath();
  for (const row of T.rows) { const h = cap + desc + 2 * p; g.roundRect(row.x - p, row.y - cap - p, row.w + 2 * p, h, h * 0.3); }
  g.fill();
  g.restore();
}

const MEASURE2 = document.createElement('canvas').getContext('2d');
/**
 * Scratches type T into the board (P.scr) by time t: letter after letter from `at`, `rate`
 * letters a second; each letter comes out of diagonal strokes that widen over `ldur` s until it
 * is solid white. The marked word is tinted amber (unless `accent` is false). `alpha` fades it.
 * Returns how far it is (0…1).
 */
export function scratchType(P, T, t, { at = 0, rate = 22, ldur = 0.22, accent = true, alpha = 1 } = {}) {
  if (t < at || alpha <= 0) return 0;
  const g = P.scr;
  let k = 0, total = 0;
  for (const row of T.rows) for (const [s] of row.runs) total += [...s].length;
  g.save();
  g.globalAlpha = alpha;
  g.textBaseline = 'alphabetic';
  const sp = Math.max(2.2, T.size * 0.085), slope = 0.62;
  for (const row of T.rows) {
    for (const [s, em, rx] of row.runs) {
      setFont(g, T.size, T.weight, T.italic, T.font, T.track); setFont(MEASURE2, T.size, T.weight, T.italic, T.font, T.track);
      const col = em && accent ? '#00ff00' : '#ff0000';
      let prefix = '';
      for (const ch of [...s]) {
        const t0 = at + k / rate, f = clamp((t - t0) / ldur);
        // where the letter stands as the whole run sets it, kerned against the one before it
        const x0 = rx + MEASURE2.measureText(prefix + ch).width - MEASURE2.measureText(ch).width;
        prefix += ch; k++;
        if (f <= 0 || ch === ' ') continue;
        g.fillStyle = col;
        if (f >= 1) { g.fillText(ch, x0, row.y); continue; }
        // the letter's strokes: diagonal bands, each starting a little after the last, widening
        const cw = MEASURE2.measureText(ch).width, top = row.y - T.size * 0.95, bot = row.y + T.size * 0.3, hgt = bot - top;
        const n = Math.ceil((cw + hgt * slope) / sp) + 1;
        g.save(); g.beginPath();
        for (let i = 0; i < n; i++) {
          const fi = clamp((f * 1.6 - (i / n) * 0.6)), hw = sp * 0.62 * Math.pow(fi, 0.8);
          if (hw <= 0.05) continue;
          const xb = x0 - hgt * slope + i * sp, len = fi;
          // the stroke runs up from the foot of the letter, its length growing with fi
          const yA = bot, yB = bot - hgt * Math.min(1, len * 1.4);
          g.moveTo(xb - hw, yA); g.lineTo(xb + hw, yA); g.lineTo(xb + hw + (yA - yB) * slope, yB); g.lineTo(xb - hw + (yA - yB) * slope, yB); g.closePath();
        }
        g.clip(); g.fillText(ch, x0, row.y); g.restore();
      }
    }
  }
  g.restore();
  return clamp((t - at) / (total / rate + ldur));
}
/** Seconds `scratchType` takes for type T at `rate` letters a second. */
export const scratchDur = (T, rate = 22) => T.rows.reduce((s, r) => s + r.runs.reduce((a, [x]) => a + [...x].length, 0), 0) / rate + 0.22;

/**
 * A transparent HTML stand-in for scratched type, at the same place and size under camera `cam`,
 * so Studio can find and edit it (`data-prop` on el).
 */
export function ghost(el, T, cam = [0, 0, 1]) {
  if (!el) return;
  if (!T) { el.textContent = ''; return; }
  const z = cam[2], size = T.size * z, pitch = T.pitch * z;
  const [sx, sy] = toScreen(cam, T.x, T.base);
  const lead = (pitch - (T.mt.asc + T.mt.desc) * size) / 2 + T.mt.asc * size;
  Object.assign(el.style, {
    fontSize: `${size}px`, lineHeight: `${pitch}px`, fontWeight: T.weight, fontStyle: T.italic ? 'italic' : 'normal', fontFamily: T.font,
    letterSpacing: `${T.track}em`, left: `${Math.round(sx)}px`, top: `${Math.round(sy - lead)}px`, textAlign: T.align,
    transform: T.align === 'center' ? 'translateX(-50%)' : T.align === 'right' ? 'translateX(-100%)' : '',
  });
  el.textContent = T.lines.map(plain).join('\n');
}
/** The screen box of type T under camera `cam` (for actors). */
export function typeActor(T, cam = [0, 0, 1]) {
  const [x, y, w, h] = T.box, [sx, sy] = toScreen(cam, x, y);
  return { x: Math.round(sx), y: Math.round(sy), w: Math.round(w * cam[2]), h: Math.round(h * cam[2]) };
}

// ---------------------------------------------------------------- inks

const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
/** A ring with a hand's wobble along its edge (amp px), for washes. */
export function wobble(ring, amp = 2, { seed = 1, wl = 40, step = 3 } = {}) {
  const P = resample([...ring, ring[0]], step); P.pop();
  const n = P.length;
  return P.map((p, i) => {
    const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const k = (vn((i * step) / wl, seed, 7) - 0.5) * 2 * amp;
    return [p[0] - (dy / l) * k, p[1] + (dx / l) * k];
  });
}
/**
 * Brushes a transparent ink of `pigment` over `rings` on P.tint by time t (it shows only on the
 * scratches): from `at` over `dur` it spreads out from `from` (where the brush touched down; the
 * shape's centre when omitted) with a wet front; `alpha` its strength; `evenodd` leaves the rings
 * inside the first one bare.
 */
export function tint(P, rings, pigment, t, { at = 0, dur = 0.8, alpha = 0.7, from = null, off = [0, 0], evenodd = false } = {}) {
  const k = ramp(t, at, dur, E.out);
  if (k <= 0) return;
  const g = P.tint, bb = bbox(rings), c = from || [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.translate(off[0], off[1]);
  g.beginPath(); tracePath(g, rings); g.clip(evenodd ? 'evenodd' : 'nonzero');
  if (k >= 1) { g.fillStyle = rgba(pigment, alpha); g.fillRect(bb[0] - 2, bb[1] - 2, bb[2] - bb[0] + 4, bb[3] - bb[1] + 4); }
  else {
    const far = Math.max(...[[bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]].map(([x, y]) => Math.hypot(x - c[0], y - c[1])));
    const R = far * k * 1.08 + 1, gr = g.createRadialGradient(c[0], c[1], R * 0.78, c[0], c[1], R);
    gr.addColorStop(0, rgba(pigment, alpha)); gr.addColorStop(0.75, rgba(pigment, alpha * 1.15)); gr.addColorStop(1, rgba(pigment, 0));
    g.fillStyle = gr; g.fillRect(bb[0] - 2, bb[1] - 2, bb[2] - bb[0] + 4, bb[3] - bb[1] + 4);
    // the wet front holds more pigment
    g.fillStyle = rgba(pigment, alpha);
    g.beginPath(); g.arc(c[0], c[1], R * 0.78, 0, TAU); g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------- the frame

/**
 * Makes the frame: the strokes of `layers` ([{plate, depth}], far to near) made by `time`, each
 * under its own view after the camera's `travel`, a layer's `mass` (rings painted black first, a
 * near silhouette hiding what lies behind it), then `extra(P, time)` for type and inks under the
 * camera alone; from `out` − 0.9 s the ink is brushed back over (unless `cover` is false, as when
 * the take carries the picture away). `look` goes to P.render.
 */
export function print(P, layers, time, { cam = [0, 0, 1], travel = 0, extra = null, out = 0, cover = true, look = {} } = {}) {
  P.begin(cam);
  const g = P.scr;
  for (const L of layers) {
    if (!L) continue;
    const v = layer(cam, travel, L.depth ?? 1);
    g.setTransform(v[2], 0, 0, v[2], v[0], v[1]); P.tint.setTransform(v[2], 0, 0, v[2], v[0], v[1]);
    if (L.mass && L.mass.length) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); tracePath(g, L.mass); g.fill(); g.globalCompositeOperation = 'lighter'; }
    if (L.plate) L.plate.draw(g, time, L.opts || {});
    if (L.draw) L.draw(P, time, v);
  }
  g.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]); P.tint.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]);
  if (extra) extra(P, time);
  const k = out > 0 && cover ? ramp(time, out - 0.9, 0.9, E.inOut) : 0;
  P.render({ inks: INK, time, cover: k, ...look });
}

// ---------------------------------------------------------------- small helpers

/** Caches fn's last result by the JSON of its arguments after the first `skip`. */
export function memo(fn, skip = 0) {
  let key = null, value = null;
  return (...args) => { const k = JSON.stringify(args.slice(skip)); if (k !== key) { key = k; value = fn(...args); } return value; };
}
/** A number as the film's language writes it (German by default; groups only from 10 000). */
export const fmt = (v, decimals = 0, locale = document.documentElement.lang || 'de') =>
  Number(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: Math.abs(Number(v)) >= 10000 });
