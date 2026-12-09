/**
 * engraving medium, the plate's lettering, washes and timing: what turns the burin's lines
 * (burin.js) into a print (intaglio.js) frame by frame.
 *
 * - `frame(W, H)`: the sheet's layout: 1 vmin, the format, the platemark inset from the edges.
 * - Type is engraved too: `setType()` fits a text to a box (balanced lines, optional spaced
 *   capitals), `engrave()` cuts it into the plate letter by letter, the marked word (`*word*`)
 *   printed in the second ink (a red-brown sanguine) and set in italic; `ghost()` puts the
 *   transparent HTML stand-in on the printed words so Studio can select them.
 * - `wash()`: a hand-laid watercolour, spreading from where the brush touched down, a little
 *   off the lines, wobbling at its edge.
 * - `print()`: one frame: the plate's lines cut by now, type and washes, the tissue guard at
 *   the exit, through the press.
 *
 * Coordinates are sheet pixels at rest (the frame's own pixels; `u` is 1 vmin).
 */
import { fontFamily } from '/runtime/scene.js';
import { clamp, lerp, smooth, rng, spline, vn, TAU, tracePath, bbox, resample, stroke, Plate, Region } from './burin.js';

export { clamp, lerp, smooth, rng, spline, vn, TAU };

/** The inks and the colourist's pigments (as the colour a full wash leaves on white paper). */
export const INK = {
  paper: '#f3ecdb',
  ink: '#1d1611',
  accent: '#8b2b1c',
};
export const PIGMENT = {
  madder: '#d77a68',
  rose: '#e8a397',
  vermilion: '#d9614a',
  gamboge: '#e8bf5a',
  ochre: '#d4a466',
  sepia: '#a88462',
  verdigris: '#7fae97',
  sap: '#9cb46a',
  prussian: '#7d9cc0',
  sky: '#b5cbe0',
  pearl: '#e9d2c4',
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

/** The sheet's layout: u (1 vmin), the format, the platemark [x0, y0, x1, y1]. */
export function frame(W, H, { inset = 4.4 } = {}) {
  const u = Math.min(W, H) / 100, ar = W / H;
  const F = { wide: ar > 1.2, tall: ar < 0.8, square: ar >= 0.8 && ar <= 1.2 };
  const m = inset * u;
  return { W, H, u, F, m, plate: [m, m, W - m, H - m] };
}
/** A camera: zoom z about the sheet point f (it stays put on screen). */
export const camera = (z = 1, f = [0, 0]) => [f[0] * (1 - z), f[1] * (1 - z), z];
export const toScreen = (c, x, y) => [x * c[2] + c[0], y * c[2] + c[1]];

// ---------------------------------------------------------------- type

/** The face: the film's font when one is chosen, else Superint Engraver. */
export const FACE = () => fontFamily("'Superint Engraver', Georgia, serif");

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
export function measure(str, size, { weight = 700, italic = false, font = FACE(), track = 0, emItal = true } = {}) {
  let w = 0;
  for (const [s, em] of runs(str)) { setFont(MEASURE, size, em && emItal ? 400 : weight, italic || (em && emItal), font, track); w += MEASURE.measureText(s).width; }
  return w;
}
/** The face's ascent, descent and cap height (share of the size). */
export function metrics(weight = 700, italic = false, font = FACE()) {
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
 * `track` spaces the letters (share of the size), `italic` sets it all in italic, `emItal`
 * sets the marked word in italic. x is the left edge (the centre for 'center', the right edge for
 * 'right'), `top` the cap top of the first line. Returns {size, pitch, rows: [{y, x, w, runs:
 * [[text, em, x, w]]}], box [x, y, w, h] (cap top to the last baseline), …}.
 */
export function setType({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.12, weight = 700, italic = false, caps = false, track = 0, emItal = true, font = FACE(), balance = true }) {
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
 * A heading: the kicker in spaced capitals over a tapered rule, the title under it, as one block
 * at x (its left edge, centre or right edge by `align`), its top at `top` or its middle at `mid`.
 * `w` the measure, `max`/`min` the title's size (px), `lines` its most lines; `ruleAt` when the
 * rule is cut. Returns {K, T, rule (a Plate), box}; either text may be empty.
 */
export function heading({ kicker = '', title = '', x, top = 0, mid = null, w, max, min = max * 0.5, lines = 3, align = 'left', u, kmax = null, leading = 1.08, weight = 700, italic = false, ruleAt = 0.25 }) {
  const ks = kmax || 2.5 * u;
  const K0 = kicker ? setType({ text: kicker, x, top: 0, w, max: ks, min: ks * 0.8, lines: 1, caps: true, track: 0.2, weight: 700, balance: false, align }) : null;
  const T0 = title ? setType({ text: title, x, top: 0, w, max, min, lines, weight, leading, align, italic }) : null;
  const gap = K0 ? K0.box[3] + (T0 ? 4.2 * u : 0) : 0, h = gap + (T0 ? T0.box[3] : 0);
  const y0 = mid != null ? mid - h / 2 : top;
  const K = K0 && moveType(K0, y0), T = T0 && moveType(T0, y0 + gap);
  const rule = new Plate();
  if (K) {
    const len = Math.min(K.box[2], 30 * u), ry = K.box[1] + K.box[3] + 1.9 * u, x0 = align === 'center' ? x - len / 2 : align === 'right' ? x - len : x;
    rule.add('rule', stroke([[x0, ry], [x0 + len / 2, ry], [x0 + len, ry]], { w: 0.34 * u, w0: 1, w1: 1, taper: 9 * u, swell: 0.9 })).cut('rule', ruleAt, ruleAt + 0.6);
  }
  const bs = [K, T].filter(Boolean).map(t => t.box), bx0 = Math.min(...bs.map(b => b[0])), bx1 = Math.max(...bs.map(b => b[0] + b[2]));
  return { K, T, rule, box: [bx0, y0, bx1 - bx0, h], bottom: T ? T.box[1] + T.box[3] + T.size * T.mt.desc : y0 + h };
}
/** Engraves heading Hd by t: the kicker from `kAt`, its rule, the title from `tAt`. */
export function cutHeading(P, Hd, t, { kAt = 0.1, tAt = 0.4, rate = 24, krate = 34, emAt = null } = {}) {
  Hd.rule.draw(P.ink, t);
  if (Hd.K) engrave(P, Hd.K, t, { at: kAt, rate: krate });
  if (Hd.T) engrave(P, Hd.T, t, { at: tAt, rate, emAt: emAt ?? tAt });
}
/** The box of type T with its descenders, padded by `pad` px. */
export const typeBox = (T, pad = 0) => [T.box[0] - pad, T.box[1] - pad, T.box[2] + 2 * pad, T.box[3] + T.size * T.mt.desc + 2 * pad];
/** Type T as a region, its letters fattened by `pad` px (so lines can stop short of them). */
export function typeMask(T, pad = 4) {
  const [x, y, w, h] = typeBox(T, pad + 2);
  return new Region([], { cell: 1, box: [x, y - T.size * 0.2, x + w, y + h], draw: g => {
    g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = pad * 2;
    for (const row of T.rows) for (const [s, em, rx] of row.runs) { setFont(g, T.size, em && T.emItal ? 400 : T.weight, T.italic || (em && T.emItal), T.font, T.track); g.fillText(s, rx, row.y); if (pad > 0) g.strokeText(s, rx, row.y); }
  } });
}
/** A keep(x, y) test that is false inside any of the boxes (for lines that must not cross type). */
export const avoid = boxes => (x, y) => !boxes.some(b => b && x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]);

/**
 * Engraves type T into the plate (P.ink) by time t: letter after letter from `at`, `rate`
 * letters a second, each cut in `gdur` s from its left; rows one after another. The marked word
 * prints in the second ink from `emAt` (before that in black). Returns how far it is (0…1).
 */
export function engrave(P, T, t, { at = 0, rate = 26, gdur = 0.12, emAt = null, accent = true, alpha = 1 } = {}) {
  if (t < at || alpha <= 0) return 0;
  const g = P.ink;
  let k = 0, total = 0;
  for (const row of T.rows) for (const [s] of row.runs) total += [...s].length;
  g.save();
  g.globalAlpha = alpha;
  g.textBaseline = 'alphabetic';
  for (const row of T.rows) {
    for (const [s, em, rx] of row.runs) {
      const it = T.italic || (em && T.emItal), wt = em && T.emItal ? 400 : T.weight;
      setFont(g, T.size, wt, it, T.font, T.track);
      const col = em && accent && (emAt == null || t >= emAt) ? '#00ff00' : '#ff0000';
      const chars = [...s];
      let prefix = '';
      for (const ch of chars) {
        const t0 = at + k / rate, f = clamp((t - t0) / gdur);
        // where the letter stands as the whole run sets it, kerned against the one before it
        const x0 = rx + g.measureText(prefix + ch).width - g.measureText(ch).width;
        prefix += ch;
        k++;
        if (f <= 0 || ch === ' ') continue;
        g.fillStyle = col;
        if (f >= 1) { g.fillText(ch, x0, row.y); continue; }
        const cw = g.measureText(ch).width + T.size * 0.1;
        g.save(); g.beginPath(); g.rect(x0 - T.size * 0.15, row.y - T.size * 1.3, cw * f + T.size * 0.15, T.size * 1.8); g.clip();
        g.fillText(ch, x0, row.y); g.restore();
      }
    }
  }
  g.restore();
  return clamp((t - at) / (total / rate + gdur));
}
/** Seconds `engrave` takes for type T at `rate` letters a second. */
export const engraveDur = (T, rate = 26) => T.rows.reduce((s, r) => s + r.runs.reduce((a, [x]) => a + [...x].length, 0), 0) / rate + 0.12;

/**
 * A transparent HTML stand-in for engraved type, at the same place and size under camera `cam`,
 * so Studio can find and edit it (`data-prop` on el).
 */
export function ghost(el, T, cam = [0, 0, 1]) {
  if (!el) return;
  if (!T) { el.textContent = ''; return; }
  const z = cam[2], size = T.size * z, pitch = T.pitch * z;
  const [sx, sy] = toScreen(cam, T.x, T.base);
  const lead = (pitch - (T.mt.asc + T.mt.desc) * size) / 2 + T.mt.asc * size;
  Object.assign(el.style, {
    fontSize: `${size}px`, lineHeight: `${pitch}px`, fontWeight: T.weight, fontStyle: T.italic ? 'italic' : 'normal',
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

// ---------------------------------------------------------------- washes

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
 * Lays a wash of `pigment` over `rings` on P.wash by time t: from `at` over `dur` it spreads out
 * from `from` (the brush's first touch; the shape's centre when omitted) with a wet front;
 * `alpha` its strength, `off` [dx, dy] how far the colourist missed the lines; `evenodd` leaves
 * the rings inside the first one bare (clouds in a sky).
 */
export function wash(P, rings, pigment, t, { at = 0, dur = 0.8, alpha = 0.7, from = null, off = [0, 0], evenodd = false } = {}) {
  const k = ramp(t, at, dur, E.out);
  if (k <= 0) return;
  const g = P.wash, bb = bbox(rings), c = from || [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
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

// ---------------------------------------------------------------- the impression

/**
 * Prints the frame: plate's lines cut by `time` (and whatever `extra(P, time)` adds: type,
 * washes) under camera `cam`; from `out` − 0.9 s the tissue guard comes down over the sheet.
 * `look` goes to P.render (tone, lens, wash, …).
 */
export function print(P, plate, time, { cam = [0, 0, 1], extra = null, out = 0, look = {}, F = null, only = null, skip = null } = {}) {
  P.begin(cam);
  if (plate) plate.draw(P.ink, time, { only, skip });
  if (extra) extra(P, time);
  const tissue = out > 0 ? ramp(time, out - 0.9, 0.9, E.inOut) : 0;
  P.render({ inks: INK, plate: F ? F.plate : null, tissue, ...look });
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
