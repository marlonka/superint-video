/**
 * scratch-film drawing: what a needle and a brush do to black film, and the small creatures of
 * the night drawn with them.
 *
 * A scratch (`scratch`) takes the emulsion away along a line: the projector's light comes
 * through as a white core, and at its edges, where the needle only cut into the upper layers,
 * the colour layers of the stock show as a fringe (warm: yellow and red; cool: cyan and violet;
 * leaf: green). The needle digs in at the start and lifts at the end, skips now and then, and
 * throws up small chips. Dye (`paint`) is brushed into scraped parts: transparent colour that
 * pools darker at its edge, dries in blotches and shows the strokes of the brush. Hatching
 * (`hatch`) scrapes a tone out of the black with parallel strokes. Every one of them is drawn
 * again for every drawing (twelve a second): `boil` moves a line a little each time, so the
 * pictures crawl and shimmer the way hand-made frames do.
 *
 * The creatures are built from these: `moon`, `stars`, `grass`, `firefly`, `trail`, `moth`,
 * `snail`, `frog`, `lilypad`, `reeds`, `ripples`, `flower`, `leaf`, `egg`, `caterpillar`,
 * `chrysalis`, `lamp`, `hedgehog`. Each takes a drawing context `d` = { seed, step, u } from
 * `pen(film, seed)` so its lines boil with the film.
 */
import { TAU, clamp, lerp, rng, wobble, canvas, cached, rgb, rgba, DYE } from './film.js';

/** The pen of a scene: what every drawing call needs to boil with the film. */
export const pen = (film, seed = 'pen') => ({ seed, step: film.step, u: film.u, t: film.t });

const FRINGES = {
  warm: ['#ffd27a', '#e3532f'],
  cool: ['#9fe6ec', '#5f5bea'],
  leaf: ['#cdf08a', '#3f9a4c'],
  rose: ['#ffb0c8', '#c0306a'],
  none: null,
};

// ---------------------------------------------------------------- geometry

/** Points along a Catmull-Rom curve through `pts` (closed or open), about every `every` px. */
export function curve(pts, { closed = false, every = 5 } = {}) {
  const n = pts.length; if (n < 2) return pts.slice();
  const out = [], P = i => (closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(len / every));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}
/** An ellipse as points (rotated by `rot`), from angle a0 over `sweep`. */
export function ellipse(cx, cy, rx, ry, { rot = 0, a0 = 0, sweep = TAU, n = 0 } = {}) {
  const m = n || Math.max(12, Math.ceil((Math.max(rx, ry) * Math.abs(sweep)) / 5));
  const c = Math.cos(rot), s = Math.sin(rot), out = [];
  for (let i = 0; i <= m; i++) {
    if (sweep === TAU && i === m) break;
    const a = a0 + (sweep * i) / m, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}
/** A spiral from radius r0 to r1 over `turns`. */
export function spiral(cx, cy, r0, r1, turns, { a0 = 0, dir = 1 } = {}) {
  const n = Math.ceil(turns * 40), out = [];
  for (let i = 0; i <= n; i++) { const f = i / n, a = a0 + dir * f * turns * TAU, r = lerp(r0, r1, f); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}
/** Moves points by (dx, dy), scales by k and turns by rot about (ox, oy). */
export function place(pts, { x = 0, y = 0, k = 1, rot = 0, ox = 0, oy = 0, fx = 1 } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return pts.map(([px, py]) => { const a = (px - ox) * k * fx, b = (py - oy) * k; return [x + a * c - b * s, y + a * s + b * c]; });
}

/** The same line drawn once more for this drawing: shifted along its normals by a little noise. */
export function boil(pts, seed, step, amp, { closed = false } = {}) {
  if (amp <= 0 || pts.length < 2) return pts;
  const R = rng(`${seed}:b:${step}`), n = pts.length, key = `${seed}:${step}`;
  const sx = (R() - 0.5) * amp * 0.9, sy = (R() - 0.5) * amp * 0.9, ph = R() * 50;
  let L = 0; const s = [0];
  for (let i = 1; i < n; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(L); }
  const per = clamp(L / 2.5, 10, 80), wob = v => wobble(key, v / per + ph);
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    // a closed line wobbles in a loop, so it meets itself where it started
    const f = closed && L > 0 ? wob(s[i]) * (1 - s[i] / L) + wob(s[i] - L) * (s[i] / L) : wob(s[i]);
    const off = amp * (f * 0.8 + (R() - 0.5) * 0.25);
    return [p[0] + nx * off + sx, p[1] + ny * off + sy];
  });
}

// ---------------------------------------------------------------- the needle

/**
 * A scratch along `pts` (already a dense line, see `curve`): `w` its width in px, `fringe` the
 * colour layers at its edges ('warm', 'cool', 'leaf', 'rose', 'none'), `light` its core, `amp`
 * how far it boils (default from `d.u`), `taper` how much of the length the needle digs in and
 * lifts out, `gaps` how often it skips (0–1), `chips` emulsion chips thrown up beside it.
 */
export function scratch(g, pts, d, { w = null, fringe = 'warm', light = DYE.light, alpha = 1, amp = null, taper = 0.2, gaps = 0.15, chips = 0.5, closed = false, key = '' } = {}) {
  if (!pts || pts.length < 2 || alpha <= 0) return;
  const u = d.u, W = w ?? 0.32 * u, seed = `${d.seed}:${key}:${pts.length}:${Math.round(pts[0][0])}:${Math.round(pts[0][1])}`;
  const P = boil(closed ? [...pts, pts[0]] : pts, seed, d.step, amp ?? 0.16 * u + W * 0.18, { closed });
  const n = P.length, R = rng(`${seed}:n:${d.step}`);
  let L = 0; const s = [0];
  for (let i = 1; i < n; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); s.push(L); }
  if (L < 0.5) return;
  // runs between the places where the needle skipped
  const runs = []; let a = 0;
  const gapEvery = 22 * u * (1.2 - gaps);
  for (let i = 1; i < n; i++) {
    if (gaps > 0 && !closed && s[i] - s[a] > gapEvery * (0.5 + R()) && i < n - 3 && R() < gaps * 1.4) { runs.push([a, i]); a = Math.min(n - 1, i + 1 + Math.floor(R() * 2)); i = a; }
  }
  runs.push([a, n - 1]);
  const width = i => {
    const f = s[i] / L, tin = taper > 0 ? clamp(f / taper) ** 0.45 : 1, tout = taper > 0 ? clamp((1 - f) / (taper * 0.8)) ** 0.7 : 1;
    return W * (0.78 + 0.32 * wobble(`${seed}:w:${d.step}`, s[i] / (5 * u))) * (closed ? 1 : Math.max(0.25, Math.min(tin, tout)));
  };
  // A tilted needle leaves a brighter lip on one side of the groove. Keep
  // the offset on the local normal, including turns and the closing join.
  const fr = FRINGES[fringe] || null;
  const widths = fr && W > 1 ? P.map((_, i) => width(i)) : null;
  const edge = widths ? P.map(([x, y], i) => {
    const a = P[i ? i - 1 : closed ? n - 2 : 0], b = P[i + 1 < n ? i + 1 : closed ? 1 : n - 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const k = widths[i] * .33 / (Math.hypot(dx, dy) || 1);
    return [x - k * dy, y + k * dx];
  }) : P;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const passes = fr ? [[fr[1], 2.5, 0.32], [fr[0], 1.6, 0.85], [light, 0.85, 1]] : [[light, 1, 1]];
  for (const [col, k, al] of passes) {
    const trace = col === light ? edge : P;
    g.strokeStyle = col; g.globalAlpha = al * alpha;
    for (const [i0, i1] of runs) {
      for (let i = i0; i < i1; i += 5) {
        const j = Math.min(i1, i + 6);
        const mid = Math.floor((i + j) / 2);
        g.lineWidth = Math.max(0.6, (widths ? widths[mid] : width(mid)) * k);
        g.beginPath(); g.moveTo(trace[i][0], trace[i][1]);
        for (let m = i + 1; m <= j; m++) g.lineTo(trace[m][0], trace[m][1]);
        g.stroke();
      }
    }
  }
  // chips of emulsion thrown up beside the line
  if (chips > 0) {
    const m = Math.floor((L / (9 * u)) * chips * (0.5 + R()));
    g.fillStyle = light;
    for (let k = 0; k < m; k++) {
      const i = Math.floor(R() * (n - 1)), side = R() < 0.5 ? -1 : 1, q = P[i], r2 = P[Math.min(n - 1, i + 1)];
      let nx = -(r2[1] - q[1]), ny = r2[0] - q[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const o = W * (1 + R() * 1.6) * side;
      g.globalAlpha = (0.45 + R() * 0.5) * alpha;
      g.beginPath(); g.ellipse(q[0] + nx * o, q[1] + ny * o, W * (.24 + R() * .62), Math.max(.45, W * .17), Math.atan2(-nx, ny), 0, TAU); g.fill();
    }
  }
  g.restore();
}
/** A shorthand: scratch a smooth curve through control points. */
export const line = (g, ctrl, d, o = {}) => scratch(g, curve(ctrl, { closed: o.closed, every: Math.max(3, d.u * 0.45) }), d, o);

// ---------------------------------------------------------------- the brush

/** A cached blotch tile for dye: light where the dye ran thin, dark where it pooled. */
function blotch(k) {
  return cached(`blotch:${k}`, () => {
    const S = 256, c = canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), p = im.data;
    const n2 = (x, y, f, sd) => {
      // tileable value noise
      const xi = Math.floor(x * f), yi = Math.floor(y * f), xf = x * f - xi, yf = y * f - yi;
      const h = (i, j) => wobble(`${sd}:${((j % f) + f) % f}`, ((i % f) + f) % f + 0.0);
      const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), sx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), sx), sy);
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = n2(x / S, y / S, 4, `b${k}a`) * 0.55 + n2(x / S, y / S, 9, `b${k}b`) * 0.3 + n2(x / S, y / S, 23, `b${k}c`) * 0.15;
      const q = clamp(0.84 + v * 0.42, 0.45, 1.15), i = (y * S + x) * 4;
      p[i] = p[i + 1] = p[i + 2] = Math.min(255, q * 232); p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  });
}
const shade = (hex, k) => { const [r, g, b] = rgb(hex); return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; };

/**
 * Dye brushed into a scraped shape (`pts` a dense closed outline): transparent colour with
 * blotches where it dried unevenly, the strokes of the brush (`streak` angle), and a darker,
 * richer edge where it pooled. `alpha` how thick it was laid on.
 */
export function paint(g, pts, d, { dye = DYE.amber, alpha = 1, amp = null, streak = 0.6, rim = 1, key = '' } = {}) {
  if (!pts || pts.length < 3 || alpha <= 0) return;
  const u = d.u, seed = `${d.seed}:p:${key}:${pts.length}:${Math.round(pts[0][0])}:${Math.round(pts[0][1])}`;
  const P = boil(pts, seed, d.step, amp ?? 0.22 * u, { closed: true });
  const R = rng(`${seed}:${d.step}`);
  const path = new Path2D(); path.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) path.lineTo(P[i][0], P[i][1]); path.closePath();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  g.save();
  g.globalAlpha = alpha; g.fillStyle = dye; g.fill(path);
  g.clip(path);
  // The clear centre transmits the projector lamp. Successive brush
  // passes leave a denser, darker rim where the dye pools.
  const wash = g.createLinearGradient(x0, y0, x1, y1);
  wash.addColorStop(0, 'rgba(48,15,0,.24)');
  wash.addColorStop(.42, 'rgba(255,235,152,.16)');
  wash.addColorStop(.83, 'rgba(80,24,0,.13)');
  wash.addColorStop(1, 'rgba(46,8,2,.29)');
  g.fillStyle = wash; g.fill(path);
  // the blotches of drying dye
  g.globalCompositeOperation = 'multiply';
  const tile = blotch(d.step % 3), sc = Math.max(1, (x1 - x0) / 220, (y1 - y0) / 220) * (0.9 + R() * 0.3);
  const pat = g.createPattern(tile, 'repeat');
  pat.setTransform(new DOMMatrix().translate(x0 - R() * 256 * sc, y0 - R() * 256 * sc).scale(sc));
  g.fillStyle = pat; g.globalAlpha = alpha * 0.85; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // the brush strokes
  if (streak !== null) {
    g.strokeStyle = shade(dye, 0.62); g.lineWidth = Math.max(1, 0.18 * u); g.globalAlpha = alpha * 0.35;
    const a = streak + (R() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rr = Math.hypot(x1 - x0, y1 - y0) / 2;
    for (let k = -rr; k < rr; k += (0.7 + R() * 1.6) * u) {
      if (R() < 0.45) continue;
      g.beginPath(); g.moveTo(cx - sa * k - ca * rr, cy + ca * k - sa * rr); g.lineTo(cx - sa * k + ca * rr, cy + ca * k + sa * rr); g.stroke();
    }
  }
  // the pooled edge
  if (rim > 0) {
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = shade(dye, 0.55); g.globalAlpha = alpha * 0.55 * rim; g.lineWidth = 0.9 * u; g.stroke(path);
    g.strokeStyle = shade(dye, 0.75); g.globalAlpha = alpha * 0.5 * rim; g.lineWidth = 2.2 * u; g.stroke(path);
  }
  g.restore();
}

/** Light glowing out of a dye (a firefly, a lamp): a soft round falloff, added to what is there. */
export function glow(g, x, y, r, dye = DYE.amber, a = 1) {
  if (a <= 0 || r <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  const [cr, cg, cb] = rgb(dye), gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${Math.min(255, cr + 60)},${Math.min(255, cg + 60)},${Math.min(255, cb + 60)},${0.85 * a})`);
  gr.addColorStop(0.18, `rgba(${cr},${cg},${cb},${0.5 * a})`);
  gr.addColorStop(0.5, `rgba(${cr},${cg},${cb},${0.14 * a})`);
  gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}

/**
 * A tone scraped out of the black with parallel strokes inside the closed outline `pts`:
 * `angle`, `gap` px between strokes, `w` their width; `cut` an optional second outline the
 * strokes stay inside as well.
 */
export function hatch(g, pts, d, { angle = -0.7, gap = null, w = null, fringe = 'warm', alpha = 1, cut = null, light = DYE.light, key = '' } = {}) {
  const u = d.u, G = gap ?? 0.9 * u, Wd = w ?? 0.2 * u, seed = `${d.seed}:h:${key}:${Math.round(pts[0][0])}:${Math.round(pts[0][1])}`;
  const P = boil(pts, seed, d.step, 0.15 * u, { closed: true }), R = rng(`${seed}:${d.step}`);
  const clipTo = Q => { const p = new Path2D(); p.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < Q.length; i++) p.lineTo(Q[i][0], Q[i][1]); p.closePath(); g.clip(p); };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  g.save(); clipTo(P); if (cut) clipTo(cut);
  g.lineCap = 'round';
  const ca = Math.cos(angle), sa = Math.sin(angle), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rr = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;
  const fr = FRINGES[fringe];
  const strokes = [];
  for (let k = -rr; k < rr; k += G * (0.75 + R() * 0.5)) {
    const j = (R() - 0.5) * G * 0.4, l0 = -rr * (0.8 + R() * 0.2), l1 = rr * (0.8 + R() * 0.2);
    strokes.push([cx - sa * (k + j) + ca * l0, cy + ca * (k + j) + sa * l0, cx - sa * (k + j) + ca * l1, cy + ca * (k + j) + sa * l1, Wd * (0.6 + R() * 0.8)]);
  }
  const passes = fr ? [[fr[0], 1.8, 0.5], [light, 0.9, 0.95]] : [[light, 1, 0.95]];
  for (const [col, k, al] of passes) {
    const trace = col === light ? edge : P;
    g.strokeStyle = col; g.globalAlpha = al * alpha;
    for (const [ax, ay, bx, by, sw] of strokes) { g.lineWidth = Math.max(0.6, sw * k); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
  }
  g.restore();
}

/** A whole frame painted with one dye (a flash frame between drawings). */
export function flashFrame(g, W, H, d, dye = DYE.rose, alpha = 1) {
  paint(g, [[-20, -20], [W + 20, -20], [W + 20, H + 20], [-20, H + 20]], d, { dye, alpha, amp: 0, rim: 0, streak: 0.3, key: 'flash' });
}

// ---------------------------------------------------------------- the night

/**
 * The moon: a disc of amber dye with a halo. Its seas are emulsion the blade left standing, dark
 * patches scraped over with a few fine strokes; a rim of light round it, a crater or two.
 */
export function moon(g, x, y, r, d, { dye = DYE.amber, halo = 1 } = {}) {
  glow(g, x, y, r * 3.4, dye, 0.3 * halo);
  const disc = ellipse(x, y, r, r);
  paint(g, disc, d, { dye, key: 'moon', streak: -0.4 });
  // the seas: blots of a darker dye, laid on with the brush, never round
  const RS = rng(`${d.seed}:seas`);
  [[-0.28, 0.12, 0.4], [0.24, -0.3, 0.22], [0.2, 0.42, 0.18]].forEach(([sx, sy, rr], i) => {
    const blob = [];
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, q = rr * r * (0.65 + RS() * 0.6); blob.push([x + sx * r + Math.cos(a) * q * 1.15, y + sy * r + Math.sin(a) * q * 0.85]); }
    paint(g, curve(blob, { closed: true, every: 0.5 * d.u }), d, { dye: '#9a5418', alpha: 0.6, rim: 0.5, streak: -0.4, key: `sea${i}` });
  });
  scratch(g, ellipse(x + r * 0.45, y - r * 0.05, r * 0.1, r * 0.09), d, { closed: true, w: 0.14 * d.u, fringe: 'none', alpha: 0.6, key: 'cr1' });
  scratch(g, ellipse(x - r * 0.05, y - r * 0.55, r * 0.08, r * 0.07), d, { closed: true, w: 0.12 * d.u, fringe: 'none', alpha: 0.5, key: 'cr2' });
  scratch(g, ellipse(x, y, r * 1.02, r * 1.02), d, { closed: true, w: 0.34 * d.u, fringe: 'warm', key: 'rim', gaps: 0 });
}

/** Stars scratched into the sky: little crosses and dots in `rect`, twinkling from drawing to drawing. */
export function stars(g, rect, n, d, { key = 'stars', avoid = null } = {}) {
  const [rx, ry, rw, rh] = rect, R = rng(`${d.seed}:${key}`), T = rng(`${d.seed}:${key}:${d.step}`), u = d.u;
  for (let i = 0; i < n; i++) {
    const x = rx + R() * rw, y = ry + R() * rh, big = R() < 0.22, tw = 0.6 + T() * 0.7;
    if (avoid && Math.hypot(x - avoid[0], y - avoid[1]) < avoid[2]) continue;
    if (big) {
      const s = (0.7 + R() * 0.6) * u * tw;
      scratch(g, [[x - s, y], [x + s, y]], d, { w: 0.2 * u, fringe: 'warm', taper: 0.4, gaps: 0, chips: 0, amp: 0.08 * u, key: `${key}h${i}` });
      scratch(g, [[x, y - s], [x, y + s]], d, { w: 0.2 * u, fringe: 'warm', taper: 0.4, gaps: 0, chips: 0, amp: 0.08 * u, key: `${key}v${i}` });
    } else {
      g.save(); g.fillStyle = DYE.light; g.globalAlpha = 0.55 + T() * 0.45;
      g.beginPath(); g.arc(x + (T() - 0.5) * 0.2 * u, y + (T() - 0.5) * 0.2 * u, (0.12 + R() * 0.12) * u * tw, 0, TAU); g.fill(); g.restore();
    }
  }
}

/** Blades of grass along `base` from x0 to x1, up to `h` tall, swaying with time. */
export function grass(g, x0, x1, base, h, d, { density = 1, fringe = 'leaf', key = 'grass', lean = 0.15, w = null } = {}) {
  const u = d.u, R = rng(`${d.seed}:${key}`), n = Math.ceil(((x1 - x0) / (1.5 * u)) * density);
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + R() * 0.8) * ((x1 - x0) / n), hh = h * (0.35 + R() ** 0.7 * 0.65), side = (R() - 0.5) * 2;
    const sway = wobble(`${d.seed}:${key}:sw${i % 7}`, d.t * 0.6 + i * 0.05) * 0.18 + lean * side;
    const tip = [x + sway * hh, base - hh], mid = [x + sway * hh * 0.35 + side * 0.4 * u, base - hh * 0.55];
    scratch(g, curve([[x, base + 0.5 * u], mid, tip], { every: 0.5 * u }), d, { w: w ?? (0.22 + R() * 0.14) * u, fringe, taper: 0.9, gaps: 0.05, chips: 0.1, key: `${key}${i}` });
  }
}

/** A firefly at (x, y), `s` its size: a small body and fluttering wings, its tail glowing in dye. */
export function firefly(g, x, y, d, { s = 1, lit = 1, dye = DYE.leaf, dir = 0 } = {}) {
  const u = d.u * s;
  glow(g, x, y, 7 * u, dye, 0.75 * lit);
  glow(g, x, y, 2.4 * u, '#fff4c0', 0.6 * lit);
  const flap = d.step % 2 ? 1 : 0.45, c = Math.cos(dir), sn = Math.sin(dir);
  const P = (px, py) => [x + px * c - py * sn, y + px * sn + py * c];
  const dd = { ...d, u: d.u };
  scratch(g, ellipse(...P(-0.4 * u, 0), 1.1 * u, 0.55 * u, { rot: dir }), dd, { closed: true, w: 0.18 * d.u, fringe: 'leaf', key: 'ffb' });
  scratch(g, curve([P(-0.6 * u, -0.2 * u), P(-1.3 * u, -2.1 * u * flap), P(0.4 * u, -1.6 * u * flap), P(0, -0.3 * u)], { every: 2 }), dd, { w: 0.15 * d.u, fringe: 'cool', key: 'ffw1', gaps: 0 });
  scratch(g, curve([P(-0.2 * u, -0.2 * u), P(0.2 * u, -2.3 * u * flap), P(1.4 * u, -1.5 * u * flap), P(0.4 * u, -0.3 * u)], { every: 2 }), dd, { w: 0.15 * d.u, fringe: 'cool', key: 'ffw2', gaps: 0 });
  paint(g, ellipse(...P(0.7 * u, 0.1 * u), 0.75 * u, 0.55 * u, { rot: dir }), dd, { dye: '#eaff9a', alpha: lit, rim: 0.4, streak: null, key: 'fft', amp: 0.08 * d.u });
}

/** The light trail of something flying along `path(time)`: a scratch from `t - span` to `t`, fading to its tail. */
export function trail(g, path, t, span, d, { fringe = 'leaf', w = null, key = 'trail', every = 1 / 24 } = {}) {
  const pts = [];
  for (let k = t - span; k <= t + 1e-6; k += every) pts.push(path(k));
  if (pts.length < 3) return;
  const n = pts.length, chunk = Math.max(3, Math.floor(n / 6));
  for (let i = 0; i < n - 1; i += chunk) {
    const seg = curve(pts.slice(i, Math.min(n, i + chunk + 1)), { every: 0.6 * d.u }), f = (i + chunk) / n;
    scratch(g, seg, d, { w: (w ?? 0.3 * d.u) * (0.35 + 0.65 * f), fringe, alpha: 0.25 + 0.75 * f, taper: 0, gaps: 0.25, chips: 0.2, key: `${key}${i}` });
  }
}

/**
 * A moth at (x, y), `s` px from wingtip to wingtip, its wings beating (`flap` 0 open – 1 closed
 * edge-on), turned by `rot`: painted wings with eyespots and veins, a furry body, feathered
 * antennae.
 */
export function moth(g, x, y, s, d, { flap = 0, rot = 0, dye = DYE.rose, dye2 = DYE.amber, key = 'moth' } = {}) {
  const k = s / 20, open = Math.max(0.12, Math.cos(flap * Math.PI / 2));
  const T = pts => place(pts, { x, y, k, rot });
  const W = (pts, side) => pts.map(([px, py]) => [px * open * side, py]);
  for (const side of [-1, 1]) {
    const fore = W([[0.6, -1.2], [3, -4.5], [8.5, -6.8], [10, -5.6], [9, -2.2], [5.5, -0.4], [1, 0.2]], side);
    const hind = W([[0.8, 0.4], [4.8, 0.8], [7.4, 3.5], [6, 6.5], [3, 6.8], [0.9, 3.2]], side);
    const fo = T(curve(fore, { closed: true, every: 0.6 })), hi = T(curve(hind, { closed: true, every: 0.6 }));
    paint(g, hi, d, { dye: dye2, key: `${key}h${side}`, streak: rot + 1.2, alpha: 0.95 });
    paint(g, fo, d, { dye, key: `${key}f${side}`, streak: rot + 0.4 });
    scratch(g, fo, d, { closed: true, w: 0.24 * d.u, fringe: 'rose', key: `${key}fo${side}`, gaps: 0.05 });
    scratch(g, hi, d, { closed: true, w: 0.22 * d.u, fringe: 'warm', key: `${key}ho${side}`, gaps: 0.05 });
    // an eyespot on each forewing, and veins
    const [ex, ey] = T([[6.2 * open * side, -3.6]])[0];
    scratch(g, ellipse(ex, ey, 1.35 * k * Math.max(0.3, open), 1.35 * k), d, { closed: true, w: 0.2 * d.u, fringe: 'warm', key: `${key}e${side}`, gaps: 0 });
    g.save(); g.fillStyle = DYE.light; g.beginPath(); g.arc(ex, ey, 0.45 * k, 0, TAU); g.fill(); g.restore();
    for (const v of [[[1, -0.4], [5, -2], [8.6, -5.4]], [[1, 0], [5.6, -0.8], [9.2, -2.6]], [[1, 0.6], [4.4, 2.6], [5.6, 5.6]]]) {
      scratch(g, T(curve(W(v, side), { every: 0.8 })), d, { w: 0.12 * d.u, fringe: 'none', alpha: 0.55, key: `${key}v${side}${v[2][0]}`, gaps: 0.3 });
    }
    // feathered antennae
    const ant = T(curve([[0.3 * side, -2], [1.6 * side, -4.6], [3.6 * side, -6.4]], { every: 0.5 }));
    scratch(g, ant, d, { w: 0.14 * d.u, fringe: 'warm', key: `${key}a${side}`, gaps: 0, chips: 0 });
    for (let i = 3; i < ant.length - 1; i += 3) {
      const [ax, ay] = ant[i];
      scratch(g, [[ax, ay], [ax + Math.cos(rot - 2.3 * side) * 0.9 * k, ay + Math.sin(rot - 2.3 * side) * 0.9 * k]], d, { w: 0.08 * d.u, fringe: 'none', taper: 0, gaps: 0, chips: 0, key: `${key}t${side}${i}` });
    }
  }
  // the body, furry with short strokes
  const body = T(curve([[0, -2.2], [0.9, -0.5], [0.8, 3.5], [0, 6.4], [-0.8, 3.5], [-0.9, -0.5]], { closed: true, every: 0.4 }));
  paint(g, body, d, { dye: '#d9b483', key: `${key}b`, streak: rot + 1.57, rim: 0.6 });
  scratch(g, body, d, { closed: true, w: 0.22 * d.u, fringe: 'warm', key: `${key}bo` });
  for (let i = 0; i < 5; i++) {
    const [a, b] = T([[-0.8, 0.6 + i * 1.1], [0.8, 0.9 + i * 1.1]]);
    scratch(g, [a, b], d, { w: 0.1 * d.u, fringe: 'none', alpha: 0.5, taper: 0, gaps: 0, chips: 0, key: `${key}s${i}` });
  }
}

/** A snail at (x, y) facing right, `s` px long, crawling (`t` its time): a spiral shell in amber, a soft body with eye stalks. */
export function snail(g, x, y, s, d, { rot = 0, t = 0, key = 'snail' } = {}) {
  const k = s / 20, stretch = 1 + 0.06 * Math.sin(t * 3.2);
  const T = pts => place(pts, { x, y, k, rot });
  const foot = T(curve([[-9, 0], [-4, 0.7], [4 * stretch, 0.6], [9 * stretch, 0], [10.4 * stretch, -1.6], [9.4 * stretch, -3.6], [7.4 * stretch, -3.8], [5.5 * stretch, -2.6], [-3, -2.4], [-8.5, -1.2]], { closed: true, every: 0.4 }));
  paint(g, foot, d, { dye: '#c9b27e', alpha: 0.75, key: `${key}f`, streak: rot });
  scratch(g, foot, d, { closed: true, w: 0.24 * d.u, fringe: 'cool', key: `${key}fo` });
  // the eye stalks, swaying
  for (const [bx, len, a] of [[8.4, 5.4, -1.2], [9.4, 4.6, -0.7]]) {
    const sw = 0.25 * Math.sin(t * 2.1 + bx);
    const tip = [bx * stretch + Math.cos(a + sw) * len, -3.4 + Math.sin(a + sw) * len];
    scratch(g, T(curve([[bx * stretch, -3.2], [(bx * stretch + tip[0]) / 2 + 0.3, (tip[1] - 3.2) / 2], tip], { every: 0.4 })), d, { w: 0.2 * d.u, fringe: 'cool', key: `${key}st${bx}`, gaps: 0 });
    const [ex, ey] = T([tip])[0];
    g.save(); g.fillStyle = DYE.light; g.beginPath(); g.arc(ex, ey, 0.55 * k, 0, TAU); g.fill(); g.restore();
  }
  // the shell
  const [cx, cy] = T([[-1.5, -7.5]])[0];
  const shell = T(curve([[-8.5, -2], [-9, -8], [-5, -13.5], [1.5, -14], [6, -9], [4.8, -3.4], [0, -2.2]], { closed: true, every: 0.5 }));
  paint(g, shell, d, { dye: DYE.amber, key: `${key}sh`, streak: rot - 0.8 });
  scratch(g, shell, d, { closed: true, w: 0.3 * d.u, fringe: 'warm', key: `${key}so` });
  scratch(g, spiral(cx, cy, 0.6 * k, 5.6 * k, 2.3, { a0: rot + 0.4 }), d, { w: 0.26 * d.u, fringe: 'warm', key: `${key}sp`, taper: 0.1 });
}

/** A frog sitting at (x, y) (its feet), `s` px tall, its throat swelling with `puff` 0–1. */
export function frog(g, x, y, s, d, { puff = 0, look = 0, key = 'frog' } = {}) {
  const k = s / 20, T = pts => place(pts, { x, y, k });
  const body = T(curve([[-9, 0], [-10, -5], [-7, -11], [-2, -14.5], [4, -14], [8.5, -10], [9.5, -4], [8, 0]], { closed: true, every: 0.5 }));
  paint(g, body, d, { dye: DYE.leaf, key: `${key}b`, streak: -0.5 });
  // the throat
  if (puff > 0.02) {
    const th = T(ellipse(4.6, -7.4, 3.4 * (0.5 + puff), 2.8 * (0.4 + puff * 0.9)));
    paint(g, th, d, { dye: '#f6e08a', alpha: 0.9, key: `${key}t`, streak: null, rim: 0.5 });
    scratch(g, th, d, { closed: true, w: 0.18 * d.u, fringe: 'warm', key: `${key}to` });
  }
  scratch(g, body, d, { closed: true, w: 0.3 * d.u, fringe: 'leaf', key: `${key}bo` });
  for (const [j, dx, dy, r] of [[0, -6.5, -6.6, 0.63], [1, -3.2, -8.7, 0.9], [2, -4.7, -7.3, 0.47]]) {
    const spot = T(ellipse(dx, dy, r, r * 0.71));
    paint(g, spot, d, { dye: '#286147', key: key + 'spot' + j, alpha: 0.9, rim: 0.1 });
    scratch(g, spot, d, { w: d.u * 0.13, fringe: 'leaf', closed: true, key: key + 'rim' + j });
  }
  // the back leg folded, the front leg
  scratch(g, T(curve([[-8.6, -3], [-5, -7.6], [-1, -5], [-3, -0.6], [-7.5, 0.4], [-3, 0.6], [1, 0.2]], { every: 0.5 })), d, { w: 0.26 * d.u, fringe: 'leaf', key: `${key}lg` });
  scratch(g, T(curve([[5.5, -5], [6.6, -2.4], [6.2, 0.2], [8.6, 0.6]], { every: 0.5 })), d, { w: 0.24 * d.u, fringe: 'leaf', key: `${key}fl` });
  // the eyes, big and round on top of the head
  for (const [ex, ey] of [[0.5, -14.4], [5.6, -13.8]]) {
    const eye = T(ellipse(ex, ey, 2.4, 2.3));
    paint(g, eye, d, { dye: '#f3e9c8', key: `${key}e${ex}`, streak: null, rim: 0.4, amp: 0.1 * d.u });
    scratch(g, eye, d, { closed: true, w: 0.24 * d.u, fringe: 'leaf', key: `${key}eo${ex}`, gaps: 0 });
    const [px, py] = T([[ex + 0.6 + look * 0.8, ey + 0.2]])[0];
    g.save(); g.fillStyle = '#100c0a'; g.beginPath(); g.ellipse(px, py, 1.14 * k, 1.34 * k, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff6db'; g.beginPath(); g.arc(px - k * 0.36, py - k * 0.57, k * 0.4, 0, TAU); g.fill(); g.restore();
  }
  // the mouth
  scratch(g, T(curve([[2, -9.6], [5, -9], [8.4, -9.6]], { every: 0.5 })), d, { w: 0.18 * d.u, fringe: 'none', key: `${key}m`, alpha: 0.8 });
}

/** A water lily built from two fans of tapered scratched petals. */
export function lily(g, x, y, size, d, { key = 'lily', phase = 0 } = {}) {
  const opening = 0.81 + Math.sin(phase + d.t * 1.5) * 0.16;
  for (let i = -3; i <= 3; i++) {
    const rot = i * 0.46 * opening, s = size * (0.87 + Math.cos(i * 3) * 0.12);
    const shape = curve([[0, 0], [-0.18, -0.5], [0, -1], [0.18, -0.5]].map(([px, py]) =>
      [x + s * (px * Math.cos(rot) - py * Math.sin(rot)), y + s * (px * Math.sin(rot) + py * Math.cos(rot))]),
      { closed: true, every: d.u * 0.56 });
    paint(g, shape, d, { dye: i % 2 ? DYE.rose : '#d36d8e', key: key + i });
    scratch(g, shape, d, { w: d.u * 0.2, key: key + 'rim' + i, fringe: 'warm', closed: true });
  }
  glow(g, x, y - size * 0.18, size * 0.53, '#ffc94c', 0.68);
}

/** A lily pad: a flat green ellipse with its notch and veins. */
export function lilypad(g, x, y, rx, ry, d, { key = 'pad', rot = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const a = 0.22 + (i / 40) * (TAU - 0.44); pts.push([x + Math.cos(a + rot) * rx, y + Math.sin(a + rot) * ry]); }
  pts.push([x, y]);
  paint(g, pts, d, { dye: '#4f9a52', alpha: 0.9, key, streak: 0.2 });
  scratch(g, pts, d, { closed: true, w: 0.26 * d.u, fringe: 'leaf', key: `${key}o`, gaps: 0.1 });
  for (let i = 1; i < 7; i++) {
    const a = 0.22 + (i / 7) * (TAU - 0.44) + rot;
    scratch(g, [[x, y], [x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8]], d, { w: 0.12 * d.u, fringe: 'none', alpha: 0.5, key: `${key}v${i}`, gaps: 0.3, chips: 0 });
  }
}

/** Reeds and cattails along `base`, from x0 to x1, up to `h` tall; `near` thickens them for reeds close to the lens. */
export function reeds(g, x0, x1, base, h, d, { n = 7, key = 'reeds', near = 1 } = {}) {
  const R = rng(`${d.seed}:${key}`), u = d.u * near;
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + 0.2 + R() * 0.6) / n), hh = h * (0.6 + R() * 0.4), sw = wobble(`${d.seed}:${key}:${i}`, d.t * 0.5) * 0.06 * hh;
    const top = [x + sw + (R() - 0.5) * 2 * u, base - hh];
    const stem = curve([[x, base], [x + sw * 0.3, base - hh * 0.5], top], { every: 0.5 * u });
    scratch(g, stem, d, { w: 0.26 * u, fringe: 'leaf', key: `${key}s${i}`, taper: 0.5 });
    if (R() < 0.7) {
      const cy = base - hh * 0.82, cx = x + sw * 0.75, head = ellipse(cx, cy, 0.85 * u, 3 * u, { rot: sw / hh });
      paint(g, head, d, { dye: '#b8622c', key: `${key}h${i}`, streak: 1.57, rim: 0.8 });
      scratch(g, head, d, { closed: true, w: 0.2 * u, fringe: 'warm', key: `${key}ho${i}` });
    }
    // a long leaf bending away
    const side = R() < 0.5 ? -1 : 1;
    scratch(g, curve([[x, base], [x + side * 3 * u, base - hh * 0.4], [x + side * 7 * u + sw, base - hh * 0.55]], { every: 0.5 * u }), d, { w: 0.22 * u, fringe: 'leaf', key: `${key}l${i}`, taper: 0.6 });
  }
}

/** Rings spreading on water from (x, y): `n` rings, each born every `every` s and gone after `life` s. */
export function ripples(g, x, y, r, t, d, { every = 1.1, life = 3, flat = 0.32, key = 'rip', fringe = 'cool' } = {}) {
  const first = Math.floor((t - life) / every) + 1;
  for (let i = first; i * every <= t; i++) {
    const age = t - i * every; if (age < 0) continue;
    const f = age / life, rr = r * (0.15 + 0.85 * Math.sqrt(f));
    scratch(g, ellipse(x, y, rr, rr * flat), d, { closed: true, w: 0.24 * d.u * (1 - f * 0.6), fringe, alpha: 1 - f, gaps: 0.4, key: `${key}${i}` });
  }
}

/** A flower on its stem from (x, base) up `h` px: leaves on the stem, four petals in dye opening with `open` 0–1. */
export function flower(g, x, base, h, d, { open = 1, dye = DYE.amber, key = 'flower', lean = 0, size = 1 } = {}) {
  const u = d.u, sw = wobble(`${d.seed}:${key}:sw`, d.t * 0.45) * 0.03 * h + lean * h;
  const top = [x + sw, base - h];
  const stem = curve([[x, base], [x + sw * 0.25 + 0.6 * u, base - h * 0.5], top], { every: 0.5 * u });
  scratch(g, stem, d, { w: 0.34 * u, fringe: 'leaf', key: `${key}s`, taper: 0.3, gaps: 0.05 });
  // leaves up the stem
  const R = rng(`${d.seed}:${key}`);
  for (let i = 0; i < 3; i++) {
    const f = 0.22 + i * 0.22, p = stem[Math.floor(f * (stem.length - 1))], side = i % 2 ? 1 : -1, L = (3 + R() * 1.5) * u;
    const leafPts = curve([[p[0], p[1]], [p[0] + side * L * 0.5, p[1] - L * 0.45], [p[0] + side * L, p[1] - L * 0.25], [p[0] + side * L * 0.45, p[1] - L * 0.05]], { closed: true, every: 0.4 * u });
    paint(g, leafPts, d, { dye: '#5fa64a', alpha: 0.8, key: `${key}lf${i}`, streak: side, rim: 0.6 });
    scratch(g, leafPts, d, { closed: true, w: 0.2 * u, fringe: 'leaf', key: `${key}lo${i}` });
  }
  if (open <= 0.01) {
    const bud = ellipse(top[0], top[1] - 1.2 * u, 0.9 * u, 1.8 * u);
    paint(g, bud, d, { dye: '#7dbb55', key: `${key}bud`, streak: 1.57 });
    scratch(g, bud, d, { closed: true, w: 0.2 * u, fringe: 'leaf', key: `${key}bo` });
    return;
  }
  const r = (1.4 + 4.4 * open) * u * size;
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * (Math.PI / 2) * (0.35 + 0.65 * open) + 0.2;
    const c = Math.cos(a), s = Math.sin(a), q = (px, py) => [top[0] + px * c - py * s, top[1] + px * s + py * c];
    const pet = curve([q(0, 0), q(r * 0.55, -r * 0.6), q(r * 1.05, -r * 0.45), q(r * 0.9, 0), q(r * 1.05, r * 0.45), q(r * 0.55, r * 0.6)], { closed: true, every: 0.4 * u });
    paint(g, pet, d, { dye, key: `${key}p${i}`, streak: a });
    scratch(g, pet, d, { closed: true, w: 0.22 * u, fringe: 'warm', key: `${key}po${i}` });
  }
  g.save(); g.fillStyle = '#7a4a18'; g.beginPath(); g.arc(top[0], top[1], 0.7 * u, 0, TAU); g.fill(); g.restore();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.45;
    scratch(g, [[top[0], top[1]], [top[0] + Math.cos(a) * 1.6 * u, top[1] + Math.sin(a) * 1.6 * u]], d, { w: 0.12 * u, fringe: 'none', taper: 0, gaps: 0, chips: 0, key: `${key}st${i}` });
  }
}

/** A leaf lying at (x, y), `s` px long, turned by `rot`. */
export function leaf(g, x, y, s, d, { rot = 0, dye = '#5fa64a', key = 'leaf' } = {}) {
  const k = s / 20, T = pts => place(pts, { x, y, k, rot });
  const out = T(curve([[-10, 0], [-4, -4.6], [4, -4.4], [10, 0], [4, 4.2], [-4, 4]], { closed: true, every: 0.4 }));
  paint(g, out, d, { dye, key, streak: rot + 0.6 });
  scratch(g, out, d, { closed: true, w: 0.26 * d.u, fringe: 'leaf', key: `${key}o` });
  scratch(g, T(curve([[-11.5, 0.4], [-2, -0.2], [9, 0]], { every: 0.4 })), d, { w: 0.18 * d.u, fringe: 'leaf', key: `${key}m` });
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    scratch(g, T([[i * 2, 0], [i * 2 + 2.6, i > 0 ? -2.8 : 2.8]]), d, { w: 0.1 * d.u, fringe: 'none', alpha: 0.5, key: `${key}v${i}`, chips: 0, gaps: 0 });
  }
}

/** A clutch of small eggs at (x, y). */
export function eggs(g, x, y, s, d, { key = 'eggs' } = {}) {
  const k = s / 20;
  [[-4, 0, 3], [2.2, -1, 3.2], [-1, -5, 2.8], [5.4, -5.6, 2.6]].forEach(([ex, ey, r], i) => {
    const e = place(ellipse(0, 0, r * 0.82, r), { x: x + ex * k, y: y + ey * k, k });
    paint(g, e, d, { dye: '#f1e6c4', key: `${key}${i}`, streak: null, rim: 0.5, amp: 0.1 * d.u });
    scratch(g, e, d, { closed: true, w: 0.2 * d.u, fringe: 'warm', key: `${key}o${i}`, gaps: 0 });
  });
}

/** A caterpillar at (x, y) crawling right, `s` px long: green segments rising in a wave as it moves. */
export function caterpillar(g, x, y, s, d, { t = 0, key = 'cat' } = {}) {
  const k = s / 20, n = 7;
  for (let i = 0; i < n; i++) {
    const ph = t * 4 - i * 0.7, lift = Math.max(0, Math.sin(ph)) * 1.6, cx = x + (-8 + i * 2.6 + Math.sin(ph) * 0.3) * k, cy = y - (2 + lift) * k;
    const seg = ellipse(cx, cy, 1.9 * k, 2 * k);
    paint(g, seg, d, { dye: i === n - 1 ? '#a6d45a' : DYE.leaf, key: `${key}${i}`, streak: null, rim: 0.7, amp: 0.1 * d.u });
    scratch(g, seg, d, { closed: true, w: 0.2 * d.u, fringe: 'leaf', key: `${key}o${i}`, gaps: 0.1 });
    scratch(g, [[cx - 0.4 * k, cy + 1.9 * k], [cx - 0.6 * k, y]], d, { w: 0.14 * d.u, fringe: 'none', taper: 0, gaps: 0, chips: 0, key: `${key}l${i}` });
    if (i === n - 1) {
      g.save(); g.fillStyle = '#100c0a'; g.beginPath(); g.arc(cx + 0.7 * k, cy - 0.5 * k, 0.45 * k, 0, TAU); g.fill(); g.restore();
      scratch(g, curve([[cx, cy - 1.8 * k], [cx + 0.6 * k, cy - 3.4 * k], [cx + 1.6 * k, cy - 4 * k]], { every: 2 }), d, { w: 0.14 * d.u, fringe: 'leaf', key: `${key}an` });
    }
  }
}

/** A chrysalis hanging from a twig at (x, y), `s` px long, swaying a little. */
export function chrysalis(g, x, y, s, d, { t = 0, key = 'pupa' } = {}) {
  const k = s / 20, a = Math.sin(t * 1.3) * 0.06;
  const T = pts => place(pts, { x, y, k, rot: a });
  scratch(g, [[x - 6 * k, y], [x + 6 * k, y - 0.6 * k]], d, { w: 0.32 * d.u, fringe: 'warm', key: `${key}tw` });
  const body = T(curve([[0, 0.6], [2.6, 3], [3.4, 9], [2, 15], [0, 19], [-2, 15], [-3.4, 9], [-2.6, 3]], { closed: true, every: 0.4 }));
  paint(g, body, d, { dye: '#8cc06a', key: `${key}b`, streak: 1.4 });
  scratch(g, body, d, { closed: true, w: 0.26 * d.u, fringe: 'leaf', key: `${key}o` });
  for (let i = 0; i < 5; i++) {
    const yy = 5 + i * 2.6, half = 3.2 - Math.abs(yy - 9) * 0.25;
    scratch(g, T([[-half, yy], [half, yy + 0.6]]), d, { w: 0.12 * d.u, fringe: 'none', alpha: 0.6, key: `${key}r${i}`, gaps: 0.2, chips: 0 });
  }
  g.save(); g.fillStyle = '#ffe58a'; g.globalAlpha = 0.9;
  for (const [px, py] of T([[-1.2, 4.6], [1.4, 4.4], [0, 12.4]])) { g.beginPath(); g.arc(px, py, 0.4 * k, 0, TAU); g.fill(); }
  g.restore();
}

/** A bulb hanging from its cord at (x, y) (the socket), `s` px tall, lit with `on` 0–1: rays scratched round it. */
export function lamp(g, x, y, s, d, { on = 1, top = 0, key = 'lamp' } = {}) {
  const k = s / 20, u = d.u;
  scratch(g, curve([[x, top - 2 * u], [x + 0.3 * u, (top + y) / 2], [x, y - 3 * k]], { every: u }), d, { w: 0.26 * u, fringe: 'warm', key: `${key}c`, gaps: 0 });
  const cap = place([[-2.2, -3], [2.2, -3], [2.6, 2], [-2.6, 2]], { x, y, k });
  paint(g, cap, d, { dye: '#9a7d5a', key: `${key}k`, streak: 0, amp: 0.1 * u });
  scratch(g, cap, d, { closed: true, w: 0.22 * u, fringe: 'warm', key: `${key}ko` });
  const bulb = place(curve([[-2.4, 2], [-5.2, 7], [-6.6, 12.6], [-4.4, 17.6], [0, 19.4], [4.4, 17.6], [6.6, 12.6], [5.2, 7], [2.4, 2]], { closed: true, every: 0.4 }), { x, y, k });
  const [bx, by] = [x, y + 12.5 * k];
  if (on > 0) {
    glow(g, bx, by, 26 * k * (0.8 + 0.2 * on), DYE.amber, 0.9 * on);
    paint(g, bulb, d, { dye: '#ffe7a6', alpha: 0.55 + 0.45 * on, key: `${key}b`, streak: null, rim: 0.7 });
    glow(g, bx, by, 7 * k, '#fff6d8', 0.9 * on);
    // rays, scratched fresh in every drawing
    const R = rng(`${d.seed}:${key}:rays:${d.step}`), n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.25, r0 = 10.5 * k, r1 = (14 + R() * 9) * k * (0.6 + 0.4 * on);
      scratch(g, [[bx + Math.cos(a) * r0, by + Math.sin(a) * r0], [bx + Math.cos(a) * r1, by + Math.sin(a) * r1]], d, { w: 0.22 * u, fringe: 'warm', taper: 0.5, gaps: 0, chips: 0.3, alpha: on, key: `${key}r${i}` });
    }
  }
  scratch(g, bulb, d, { closed: true, w: 0.3 * u, fringe: 'warm', key: `${key}bo`, gaps: 0 });
  scratch(g, place(curve([[-1.4, 2.6], [-1.8, 8], [-0.9, 10.6], [0, 8.6], [0.9, 10.6], [1.8, 8], [1.4, 2.6]], { every: 0.3 }), { x, y, k }), d, { w: 0.18 * u, fringe: 'warm', key: `${key}f`, gaps: 0 });
}

/**
 * A hedgehog at (x, y) (its feet), `s` px long, facing right; `curl` 0 walking – 1 rolled up in
 * a ball: spines scratched in rows over the back, a pointed snout, a bright eye.
 */
export function hedgehog(g, x, y, s, d, { curl = 0, key = 'hog' } = {}) {
  const k = s / 20, u = d.u, c = clamp(curl);
  // the body: a dome that becomes a ball
  const ry = lerp(7, 8.6, c), rx = lerp(10, 8.6, c), cy = y - ry * k * lerp(0.75, 1, c);
  const back = ellipse(x, cy, rx * k, ry * k);
  paint(g, back, d, { dye: '#8a5a32', key: `${key}b`, streak: 0.4 });
  // spines: rows of short strokes pointing out and back
  const R = rng(`${d.seed}:${key}`);
  const from = lerp(Math.PI * 1.02, -0.6, c), to = lerp(Math.PI * 2.04, TAU + 0.4, c);
  for (let row = 0; row < 3; row++) {
    const rr = 1 - row * 0.22, n = 22 - row * 4;
    for (let i = 0; i < n; i++) {
      const a = lerp(from, to, (i + R() * 0.6) / n), len = (2.6 + R() * 1.2) * k, back2 = -0.55 * (1 - c);
      const px = x + Math.cos(a) * rx * k * rr, py = cy + Math.sin(a) * ry * k * rr;
      if (py > y - 0.5 * k && c < 0.5) continue;
      const da = a + back2 + (R() - 0.5) * 0.3;
      scratch(g, [[px, py], [px + Math.cos(da) * len, py + Math.sin(da) * len]], d, { w: 0.2 * u, fringe: 'warm', taper: 0.6, gaps: 0, chips: 0.1, key: `${key}s${row}:${i}` });
    }
  }
  scratch(g, back, d, { closed: true, w: 0.22 * u, fringe: 'warm', alpha: 0.7, key: `${key}bo` });
  if (c < 0.85) {
    // the face, tucking in as it curls
    const fa = 1 - c / 0.85, hx = x + (rx - 1) * k, hy = y - 3.2 * k - c * 2 * k;
    const face = curve([[hx - 2.6 * k, hy - 3 * k], [hx + 3.4 * k * fa, hy - 0.6 * k], [hx + 6.4 * k * fa, hy + 1.2 * k], [hx + 2 * k, hy + 2.4 * k], [hx - 2.6 * k, hy + 2 * k]], { closed: true, every: 0.4 * u });
    paint(g, face, d, { dye: '#d9b483', key: `${key}f`, streak: 0.2, alpha: fa });
    scratch(g, face, d, { closed: true, w: 0.22 * u, fringe: 'warm', key: `${key}fo`, alpha: fa });
    g.save(); g.globalAlpha = fa; g.fillStyle = '#120c09'; g.beginPath(); g.arc(hx + 6.2 * k * fa, hy + 1.1 * k, 0.75 * k, 0, TAU); g.fill();
    g.fillStyle = DYE.light; g.beginPath(); g.arc(hx + 1.4 * k * fa, hy - 0.4 * k, 0.6 * k, 0, TAU); g.fill(); g.restore();
    // feet
    for (const fx of [-4, 4]) scratch(g, [[x + fx * k, y - 1.6 * k], [x + (fx + 1) * k, y]], d, { w: 0.22 * u, fringe: 'warm', alpha: fa, key: `${key}ft${fx}`, gaps: 0 });
  }
}

/** Ground: a scratched line of earth from x0 to x1 at `y`, bumpy, with a few pebbles. */
export function ground(g, x0, x1, y, d, { key = 'ground', bump = 1 } = {}) {
  const u = d.u, pts = [];
  for (let x = x0; x <= x1 + 1; x += 3 * u) pts.push([x, y + wobble(`${d.seed}:${key}`, x / (14 * u)) * 0.8 * u * bump]);
  scratch(g, curve(pts, { every: 0.6 * u }), d, { w: 0.3 * u, fringe: 'warm', key, taper: 0.05, gaps: 0.25 });
}
