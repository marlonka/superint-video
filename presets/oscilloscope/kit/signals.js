/**
 * oscilloscope: signals and the beam's paths. Everything the beam draws is computed here from
 * the same numbers a scene shows in its readouts, so a frame checks out: the amplitude on the
 * graticule is the value on the screen, a sum is the sum of the traces above it.
 *
 *   wave.sine(p) …           waveforms of a phase in cycles
 *   sweep(S, f, opts)        a triggered trace (Y–T): the beam sweeps left to right, the trace is
 *                            redrawn every sweep; drawn in on its first sweep; steep parts faint
 *   roll(S, f, opts)         a slow sweep: a moving spot with a fading yellow-green tail
 *   figure(S, fx, fy, opts)  an X–Y figure (Lissajous, circles, any closed curve), bright at
 *                            its turning points, with ghosts where it moves
 *   write(S, set, opts)      a text from vfont.setText, written letter by letter
 *   strokes(S, list, opts)   vector art (lists of points), written stroke by stroke
 *
 * All positions in divisions (the graticule), y up. Everything is a pure function of time.
 */
import { aged, steady, TAU } from './scope.js';
import { written } from './vfont.js';

export const TAU2 = Math.PI * 2;
export const clamp01 = v => Math.max(0, Math.min(1, v));
export const smooth = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- waveforms

/** Band-limited waveforms of a phase in cycles (a square has its ringing, as on a real scope). */
export const wave = {
  sine: p => Math.sin(TAU2 * p),
  square: (p, n = 13) => { let s = 0; for (let k = 1; k <= n; k += 2) s += Math.sin(TAU2 * k * p) / k; return s * 4 / Math.PI; },
  triangle: (p, n = 9) => { let s = 0; for (let k = 1, i = 0; k <= n; k += 2, i++) s += (i % 2 ? -1 : 1) * Math.sin(TAU2 * k * p) / (k * k); return s * 8 / (Math.PI * Math.PI); },
  saw: (p, n = 14) => { let s = 0; for (let k = 1; k <= n; k++) s += (k % 2 ? 1 : -1) * Math.sin(TAU2 * k * p) / k; return s * 2 / Math.PI; },
  pulse: (p, duty = 0.2, n = 16) => { let s = duty * 2 - 1; for (let k = 1; k <= n; k++) s += 4 / (Math.PI * k) * Math.sin(Math.PI * k * duty) * Math.cos(TAU2 * k * (p - duty / 2)); return s; },
  /** A heartbeat-like pulse train (P, QRS, T), one beat per cycle, 0 at rest. */
  beat: p => {
    const x = ((p % 1) + 1) % 1;
    const g = (c, w, a) => a * Math.exp(-((x - c) * (x - c)) / (2 * w * w));
    return g(0.18, 0.025, 0.14) - g(0.285, 0.008, 0.16) + g(0.31, 0.01, 1) - g(0.335, 0.01, 0.28) + g(0.56, 0.045, 0.26);
  },
};

/** Parses "1, 3:0.33, 5:0.2" into [{n, a}] (harmonic number and amplitude; a defaults to 1/n). */
export function parseWaves(text) {
  return String(text ?? '').split(/[,;]+/).map(s => s.trim()).filter(Boolean).map(s => {
    const [n, a] = s.split(':').map(v => parseFloat(String(v).replace(',', '.')));
    return { n: Number.isFinite(n) && n > 0 ? n : 1, a: Number.isFinite(a) ? a : 1 / (Number.isFinite(n) && n > 0 ? n : 1) };
  });
}

/** Parses a list of numbers ("12, 18,5; 9") in German or English notation. */
export function parseValues(text) {
  return String(text ?? '').split(/[;|]|,\s+|\s+/).map(s => s.trim()).filter(Boolean)
    .map(s => parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))).filter(Number.isFinite);
}

/** A 1-2-5 step at or above v (for scales: volts per division, units per division). */
export function niceStep(v) {
  const e = Math.pow(10, Math.floor(Math.log10(Math.max(1e-12, v))));
  const m = v / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e;
}

// ---------------------------------------------------------------- beam paths

/**
 * A triggered sweep: f(x, t) gives the trace's height (div) at screen x (div) and scene time t.
 * The trace spans [x0, x1]; `drawIn` [from, to] sweeps it on (the beam's spot leads, the
 * fresh part glows); `k` its density on flat parts; `ghosts` older copies (seconds apart) for a
 * trace that changes, which fade into the yellow-green afterglow. `y0` offsets it.
 */
export function sweep(S, f, { x0, x1, t, k = 0.9, drawIn = null, ghosts = 0, gap = 0.04, step = null, y0 = 0, steep = 1, clip = null } = {}) {
  const px = S.scale();
  const dx = step ?? Math.max(0.004, 2.2 / px);
  const head = drawIn ? lerp(x0, x1, clamp01((t - drawIn[0]) / (drawIn[1] - drawIn[0]))) : x1;
  const vSweep = drawIn ? (x1 - x0) / Math.max(1e-3, drawIn[1] - drawIn[0]) : 0;
  for (let g = ghosts; g >= 0; g--) {
    const tg = t - g * gap;
    const age = g * gap;
    const pts = [];
    let last = null;
    for (let x = x0; x <= x1 + 1e-9; x += dx) {
      const xx = Math.min(x, x1);
      if (xx > head) break;
      const y = y0 + f(xx, tg);
      if (clip && (y > clip[1] || y < clip[0])) { if (pts.length > 1) S.path(pts.splice(0)); else pts.length = 0; last = null; continue; }
      // slower beam where the trace is flat: density falls with the slope
      const slope = last ? (y - last[1]) / dx : 0;
      const kk = k / Math.sqrt(1 + steep * slope * slope);
      let [fr, sl] = age > 0 ? aged(kk, age) : steady(kk);
      if (drawIn && g === 0 && vSweep > 0) {
        // the part the beam has just crossed is fresher
        const ago = (head - xx) / vSweep;
        fr *= 1 + 2.2 * Math.exp(-ago / 0.09);
      }
      pts.push([xx, y, fr, sl]);
      last = [xx, y];
    }
    if (pts.length > 1) S.path(pts);
    if (g === 0 && drawIn && head < x1 && head > x0) {
      const y = y0 + f(head, tg);
      S.dot(head, y, 0.12 * k, { fresh: 3, slow: 0.4 });
    }
  }
}

/**
 * A slow sweep: the spot crosses [x0, x1] in `period` seconds and starts again, its trail fading
 * over the phosphor's afterglow. f(x, tb) is the height at screen x for the beam's own time tb.
 */
export function roll(S, f, { x0, x1, t, period = 2, k = 0.9, persist = 0.9, y0 = 0, dt = null } = {}) {
  const v = (x1 - x0) / period;
  const step = dt ?? Math.max(0.0012, 2.4 / (S.scale() * v));
  let pts = [];
  const flush = () => { if (pts.length > 1) S.path(pts); pts = []; };
  for (let a = Math.min(persist, period * 0.999); a >= 0; a -= step) {
    const tb = t - a;
    const phase = ((tb / period) % 1 + 1) % 1;
    const x = x0 + phase * (x1 - x0);
    if (pts.length && x < pts[pts.length - 1][0]) flush(); // flyback: blanked
    const [fr, sl] = aged(k, a);
    pts.push([x, y0 + f(x, tb), fr, sl]);
  }
  flush();
  const phase = ((t / period) % 1 + 1) % 1;
  const hx = x0 + phase * (x1 - x0);
  S.dot(hx, y0 + f(hx, t), 0.1 * k, { fresh: 3.2, slow: 0.5 });
  return [hx, y0 + f(hx, t)];
}

/**
 * An X–Y figure: the beam traces (fx(u, t), fy(u, t)) for u over [0, 1) once per refresh; it is
 * brightest where it moves slowest (its turning points). `ghosts` copies `gap` seconds apart
 * show the afterglow of a figure that turns. `n` samples per trace.
 */
export function figure(S, fx, fy, { t, k = 0.8, n = 600, persist = 0.34, gap = 0.012, closed = true } = {}) {
  // the beam retraces the figure many times a second; each older trace is a copy of the figure
  // at an earlier moment, dimmer and yellower. Old copies need fewer samples.
  const copies = Math.max(0, Math.round(persist / gap));
  for (let g = copies; g >= 0; g--) {
    const tg = t - g * gap, age = g * gap;
    const m = g === 0 ? n : Math.max(80, Math.round(n * 0.45));
    const P = [];
    for (let i = 0; i <= m; i++) P.push([fx(i / m, tg), fy(i / m, tg)]);
    // speed per sample: the mean step length sets the scale
    let mean = 0;
    for (let i = 1; i < P.length; i++) mean += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    mean /= Math.max(1, P.length - 1);
    // a copy's share of the light: the copies together make the steady figure
    const share = g === 0 ? 1 : gap / 0.1;
    const pts = P.map((p, i) => {
      const a = P[(i - 1 + m) % m], b = P[(i + 1) % m];
      const v = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
      const kk = k * Math.min(3.2, Math.pow(mean / Math.max(v, mean * 0.08), 0.85));
      const [fr, sl] = g === 0 ? steady(kk) : aged(kk, age);
      return [p[0], p[1], fr * (g === 0 ? 1 : share), sl * share];
    });
    S.path(pts);
  }
}

// ---------------------------------------------------------------- writing

/** Letters written by `time` for a text that starts at `at`, `lps` letters a second, at most `most` seconds. */
export function letters(time, at, count, lps = 24, most = 1.6) {
  const rate = Math.max(lps, count / Math.max(0.2, most));
  return Math.max(0, (time - at) * rate);
}

/**
 * Writes a set text (vfont.setText in divisions) with its first baseline's left at (x, y):
 * `p` letters so far (letters()), `k` its density, `em` the density of accent words, `rate`
 * letters a second (for how fresh the last letters are), `fade` 0…1 lets it decay away into the
 * afterglow (an exit: the beam stops redrawing it).
 */
export function write(S, set, { x, y, p = Infinity, k = 0.85, em = 1.5, rate = 24, fade = 0, sig = 1 } = {}) {
  const { strokes, ems, pen } = written(set, Math.min(p, set.count + 1), {});
  const n = Math.min(p, set.count);
  // letter index of each stroke, for how fresh it is
  let si = 0;
  set.letters.forEach(L => {
    if (L.k >= Math.ceil(n)) return;
    const done = Math.min(n - L.k, 1);
    const ago = done < 1 ? 0 : (n - L.k - 1) / rate;
    const boost = 1.8 * Math.exp(-ago / 0.12);
    const age = fade > 0 ? fade * 0.9 : 0;
    for (let j = 0; j < L.strokes.length && si < strokes.length; j++, si++) {
      const st = strokes[si].map(([sx, sy]) => [x + sx, y - sy]);
      const kk = (ems[si] ? em : k);
      S.line(st, { k: kk, boost: fade > 0 ? 0 : boost, age, sig });
      if (done < 1 && si === strokes.length - 1) break;
    }
  });
  if (pen && fade <= 0) S.dot(x + pen[0], y - pen[1], 0.09, { fresh: 3, slow: 0.4 });
  return pen ? [x + pen[0], y - pen[1]] : null;
}

/**
 * Vector art: strokes ([[x, y], …] in divisions, a stroke's `.k` its brightness) written in
 * order over `dur` seconds from `at`, then held (redrawn). `k` density; `fade` 0…1 lets them
 * decay. A list's `.dots` ([[x, y, e]]: lamps, windows) light once the strokes are written.
 */
export function strokes(S, list, { time, at = 0, dur = 1, k = 0.75, fade = 0, ends = 0.04, corners = 0.03, sig = 1 } = {}) {
  const lens = list.map(st => st.reduce((a, q, i) => i ? a + Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]) : a, 0) + 0.05);
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const p = clamp01((time - at) / Math.max(1e-3, dur));
  let left = p * total;
  const age = fade > 0 ? fade * 0.9 : 0;
  let pen = null;
  for (let i = 0; i < list.length && left > 0; i++) {
    const st = list[i], kk = k * (st.k ?? 1);
    if (left >= lens[i]) { S.line(st, { k: kk, age, ends, corners, sig }); left -= lens[i]; continue; }
    const part = [st[0]];
    let l = left;
    for (let j = 1; j < st.length && l > 0; j++) {
      const d = Math.hypot(st[j][0] - st[j - 1][0], st[j][1] - st[j - 1][1]);
      if (d <= l) { part.push(st[j]); l -= d; } else { const u = l / d; part.push([lerp(st[j - 1][0], st[j][0], u), lerp(st[j - 1][1], st[j][1], u)]); l = 0; }
    }
    S.line(part, { k: kk, age, boost: 1.5, ends, corners, sig });
    pen = part[part.length - 1];
    left = 0;
  }
  if (list.dots && p >= 1) for (const [x, y, e] of list.dots) S.dot(x, y, e * k, { fresh: fade > 0 ? 0.3 * (1 - fade) : 1.2, slow: 0.4, sig });
  if (pen && fade <= 0) S.dot(pen[0], pen[1], 0.09, { fresh: 3, slow: 0.4 });
  return pen;
}

/** Draws strokes already written (no pen): a held picture, its dots lit. */
export const hold = (S, list, opts = {}) => strokes(S, list, { ...opts, time: 1, at: 0, dur: 1e-3 });

/**
 * A soft light along a path whose points carry their own brightness [x, y, m] (a beam of
 * light in haze, a reflection): density k·m, no beads.
 */
export function glow(S, pts, { k = 0.5, age = 0, sig = 1.4 } = {}) {
  const [f, s] = age > 0 ? aged(k, age) : steady(k);
  S.path(pts.map(([x, y, m = 1]) => [x, y, f * m, s * m]), { sig, halo: 0.3 });
}

/** A dashed line (cursors, markers): dashes of `dash` divisions with gaps. */
export function dashed(S, a, b, { dash = 0.1, gap = 0.08, k = 0.6, age = 0 } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let s = 0; s < L; s += dash + gap) {
    const e = Math.min(L, s + dash);
    S.line([[lerp(a[0], b[0], s / L), lerp(a[1], b[1], s / L)], [lerp(a[0], b[0], e / L), lerp(a[1], b[1], e / L)]], { k, age, ends: 0.015, corners: 0 });
  }
}

export { TAU };
