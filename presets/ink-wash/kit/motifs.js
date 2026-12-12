/**
 * ink-wash motifs: what the brush paints, in the brush's own vocabulary. Each motif adds strokes,
 * washes and dots to a pass (`q`) in pass px; `u` is 1 vmin. Nothing is filled flat and nothing is
 * outlined twice: a rock is a few bold strokes, a texture of dry side-brush strokes and moss dots
 * over a pale wash; a far range is a wash that fades into mist, its crest a little darker.
 * Every motif is a pure function of its arguments (and `time` where something moves).
 */
import { stroke, wash, dots, spline, INK, lerp, clamp, sway, lcg, noise1, fbm1, seedOf, TAU } from './sumi.js';

// ---------------------------------------------------------------- brushes (widths in u)

/** The brushes, by job. `brush(u, name, overrides)` gives stroke() options in px. */
export const BRUSH = {
  line: { w: 0.28, tone: 0.92, wet: 0.28, dry: 0.86, hair: 0.8, taper: [0.1, 0.35], blunt: 0.6, spent: 0.2 },
  hair: { w: 0.14, tone: 0.9, wet: 0.18, dry: 0.9, hair: 0.6, taper: [0.08, 0.5], blunt: 0.5, spent: 0.1, grain: 0.3 },
  bold: { w: 1.35, tone: 0.95, wet: 0.36, dry: 0.5, hair: 1, taper: [0.08, 0.32], blunt: 0.75, rough: 0.18, spent: 0.3 },
  cun: { w: 0.4, tone: 0.5, wet: 0.12, dry: 0.22, hair: 1, taper: [0.15, 0.5], blunt: 0.5, spent: 0.45, rough: 0.2 },
  axe: { w: 2.1, tone: 0.5, wet: 0.3, dry: 0.42, hair: 0.95, belly: 0.75, side: 1, taper: [0.05, 0.6], blunt: 0.45, rough: 0.2, spent: 0.35 },
  leaf: { w: 1.35, tone: 0.9, wet: 0.32, dry: 0.92, hair: 0.7, taper: [0.05, 0.72], blunt: 0.3, belly: 0.35, side: 1, spent: 0.15 },
  needle: { w: 0.13, tone: 0.95, wet: 0.16, dry: 0.95, hair: 0.5, taper: [0.06, 0.6], blunt: 0.6, spent: 0.05, grain: 0.25, wobble: 0.12 },
};
export const brush = (u, name, o = {}) => {
  const b = { ...BRUSH[name], ...o };
  return { ...b, w: b.w * u };
};

// ---------------------------------------------------------------- helpers

/** A ridge line from x0 to x1 standing on `y`, up to `h` tall: `peaks` summits, `sharp` their steepness, `rough` crags. */
export function ridgeLine({ x0, x1, y, h, peaks = 3, seed = 'ridge', sharp = 1.4, rough = 0.12, step = 6, at = null, heights = null, ends = [0, 0] }) {
  const R = lcg(seed), sd = seedOf(seed);
  const span = x1 - x0;
  const P = [];
  for (let i = 0; i < peaks; i++) {
    const px = at ? at[i] : (i + 0.5 + (R() - 0.5) * 0.6) / peaks;
    const ph = heights ? heights[i] : 0.55 + R() * 0.45;
    const pw = (0.55 + R() * 0.5) / peaks;
    P.push([x0 + px * span, ph, pw * span]);
  }
  const pts = [];
  for (let x = x0; x <= x1 + 0.1; x += step) {
    let v = 0;
    for (const [px, ph, pw] of P) {
      const t = Math.abs(x - px) / pw;
      v = Math.max(v, ph * Math.max(0, 1 - Math.pow(t, sharp)));
    }
    v += rough * (fbm1((x - x0) / (span / 9), sd) - 0.45) * (0.4 + v);
    v += rough * 0.35 * (noise1((x - x0) / (span / 40), sd + 3) - 0.5);
    // a range that ends inside the picture comes down to its foot there
    const fall = t => t * t * (3 - 2 * t);
    if (ends[0] > 0) v *= fall(clamp((x - x0) / (ends[0] * span)));
    if (ends[1] > 0) v *= fall(clamp((x1 - x) / (ends[1] * span)));
    pts.push([x, y - Math.max(0, v) * h]);
  }
  return pts;
}

/** The y of polyline `pts` (sorted by x) at `x`. */
export function yAt(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    return ay + ((by - ay) * (x - ax)) / ((bx - ax) || 1);
  }
  return pts[pts.length - 1][1];
}

/** Splits a polyline into pieces of `min`–`max` points with small gaps, as a hand lifts the brush. */
function pieces(pts, seed, min = 6, max = 16, gap = 1) {
  const R = lcg(seed), out = [];
  let i = 0;
  while (i < pts.length - 2) {
    const n = Math.min(pts.length - i, Math.round(min + R() * (max - min)));
    if (n >= 3) out.push(pts.slice(i, i + n));
    i += n - 1 + (R() < 0.6 ? gap : 0);
  }
  return out;
}

// ---------------------------------------------------------------- mountains and rocks

/**
 * A range: a wash that is darkest at its crest and fades into mist at `base`; a broken contour
 * along the crest (`contour` tone), hemp-fibre texture strokes down the slopes (`cun`), moss dots
 * on the ridges (`moss`). `ends` [left, right]: how much of its span it takes to come down to
 * its foot at an end that lies inside the picture. Returns the ridge line.
 */
export function peaks(q, { x0, x1, base, h, peaks: n = 3, seed = 'peaks', sharp = 1.4, rough = 0.14, tone = 0.4, fadeTo = 0, soft = 3, contour = 0, cun = 0, moss = 0, u = 10, at = null, heights = null, mottle = 0.45, crest = 0.55, ends = [x0 > 0 ? 0.18 : 0, x1 < q.w ? 0.18 : 0] }) {
  const top = ridgeLine({ x0, x1, y: base, h, peaks: n, seed, sharp, rough, step: Math.max(3, 0.5 * u), at, heights, ends });
  const ymin = Math.min(...top.map(p => p[1]));
  wash(q, [...top, [x1, base + 2], [x0, base + 2]], { tone, fade: [0, ymin, 0, base], a: [1, fadeTo], soft, mottle, smooth: false, from: [lerp(x0, x1, 0.5), ymin] });
  // the crest, a second, darker wash just under the ridge
  if (crest > 0) {
    const d = 0.16 * h;
    const band = [...top, ...top.slice().reverse().map(([x, y]) => [x, Math.min(base, y + d * (0.6 + 0.8 * noise1(x / (6 * u), seedOf(seed) + 5)))])];
    wash(q, band, { tone: tone * crest, fade: [0, ymin, 0, ymin + 2.4 * d], a: [1, 0], soft: soft * 0.8, mottle: mottle * 0.8, smooth: false });
  }
  if (contour > 0) {
    const tall = top.filter(([, y]) => base - y > 0.12 * h);
    for (const [k, seg] of pieces(tall, `${seed}-c`, 8, 22).entries()) {
      stroke(q, seg.map(([x, y], i) => [x, y + 0.08 * u, 0.6 + 0.4 * Math.sin((i / (seg.length - 1)) * Math.PI)]), brush(u, 'line', { tone: contour, w: 0.32, dry: 0.65, seed: `${seed}-c${k}`, taper: [0.15, 0.3] }));
    }
  }
  if (cun > 0) {
    // hemp-fibre strokes: long, wavering, down the slopes from just under the ridge, in loose groups
    const R = lcg(`${seed}-cun`);
    const step = Math.max(3, 0.5 * u);
    for (let i = 3; i < top.length - 3; i++) {
      if (R() > 0.08) continue;
      const [x, y] = top[i], [xa, ya] = top[i - 3], [xb, yb] = top[i + 3];
      const slope = (yb - ya) / ((xb - xa) || 1);
      if (Math.abs(slope) < 0.18 || base - y < 0.22 * h) continue;
      const dir = slope > 0 ? -1 : 1;
      const group = 1 + Math.floor(R() * 3);
      for (let g = 0; g < group; g++) {
        const sx = x + dir * (g * 1.1 + R() * 0.6) * u, sy = yAt(top, sx) + (0.4 + R() * 0.8) * u;
        const len = (0.3 + R() * 0.35) * (base - sy);
        const ang = Math.atan(1 / Math.max(0.3, Math.abs(slope))) * 0.55;
        const pts = [];
        for (let k = 0; k <= 4; k++) {
          const t = k / 4;
          pts.push([sx + dir * Math.sin(ang) * len * t * (1 - 0.3 * t) + Math.sin(t * 5 + g) * 0.25 * u, sy + len * t, 0.5 + 0.5 * Math.sin(t * Math.PI)]);
        }
        stroke(q, pts, brush(u, 'cun', { tone: cun * (0.6 + R() * 0.55), seed: `${seed}-k${i}-${g}`, w: 0.26 + R() * 0.2, wobble: 0.5 }));
      }
    }
    void step;
  }
  if (moss > 0) {
    const R = lcg(`${seed}-moss`), list = [];
    for (let i = 1; i < top.length - 1; i++) {
      if (R() > 0.22) continue;
      const [x, y] = top[i];
      if (base - y < 0.25 * h) continue;
      list.push([x + (R() - 0.5) * u, y + (0.2 + R() * 0.8) * u, (0.22 + R() * 0.28) * u, moss * (0.6 + R() * 0.4), 0.75, R() * 3]);
    }
    if (list.length) dots(q, list, { seed: `${seed}-md`, wet: 0.45 });
  }
  return top;
}

/**
 * A near rock or cliff. `edge` is its visible outline, an open polyline (from where it rises out of
 * the mist or water, over its top, to where it goes on out of the picture); `inside` a point well
 * inside it; `bottom` where it fades out. Bold, broken contour strokes along the edge; cracks that
 * run in from the edge and split it into angular planes; beside each crack a band of axe-cut
 * side-brush strokes, dark at the crack and dry as they leave it, so one side of each plane is in
 * shade and the rest stays paper; moss dots along the top. `lean` 1: the light comes from the
 * right (shade falls right of each crack), -1 the other way.
 */
export function rock(q, { edge, inside, u = 10, seed = 'rock', tone = 0.95, wash: wt = 0.34, cracks = 6, axe = 0.78, moss = 0.9, bottom = null, w = 1, lean = 1 }) {
  const R = lcg(seed);
  const [ix, iy] = inside;
  const ymin = Math.min(...edge.map(p => p[1])), ybot = bottom ?? Math.max(...edge.map(p => p[1]));
  const hgt = ybot - ymin;
  // the pale wash, darker towards the top
  wash(q, [...edge, [edge[edge.length - 1][0], ybot + 4 * u], [edge[0][0], ybot + 4 * u]], { tone: wt, fade: [0, ymin, 0, ybot + 2 * u], a: [1, 0.25], soft: 2.5, mottle: 0.55, from: [ix, ymin] });
  // shade inside the outer edge
  {
    const side = edge.filter(([x]) => (lean > 0 ? x < ix : x > ix));
    if (side.length > 2) {
      const inner = side.slice().reverse().map(([x, y]) => [x + lean * (3.5 + 2 * noise1(y / (8 * u), seedOf(seed))) * u, y]);
      wash(q, [...side, ...inner], { tone: 0.5, fade: [side[0][0], 0, side[0][0] + lean * 5 * u, 0], a: [1, 0.15], soft: 3, mottle: 0.6 });
    }
  }
  // the contour, in a few confident pieces
  for (const [k, seg] of pieces(edge, `${seed}-e`, 3, 6, 0).entries()) {
    stroke(q, seg.map(([x, y], i) => [x, y, 0.6 + 0.4 * Math.sin((i / (seg.length - 1)) * Math.PI) + (R() - 0.5) * 0.25]), brush(u, 'bold', { tone, seed: `${seed}-b${k}`, w: (0.95 + R() * 0.55) * w }));
  }
  // cracks: in from points along the edge, angular, towards the inside and down
  const band = (pts, k, len) => {
    // broad side-brush strokes dragged along the crack on its shaded side: dark where they touch
    // the crack, breaking up dry as they leave it
    const n = 2 + Math.floor(R() * 2);
    for (let j = 0; j < n; j++) {
      const off = lean * (0.6 + j * 1.6 + R() * 0.8) * u;
      const L0 = 0.08 + R() * 0.15, L1 = 0.75 + R() * 0.25;
      const path = pts.map(([x, y], i) => {
        const t = i / (pts.length - 1);
        const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
        return [x - (dy / d) * off * (1 - 0.3 * t), y + (dx / d) * off * (1 - 0.3 * t)];
      });
      const sub = [];
      for (let i = 0; i <= 4; i++) {
        const t = lerp(L0, L1, i / 4), sg = Math.min(path.length - 2, Math.floor(t * (path.length - 1))), ft = t * (path.length - 1) - sg;
        sub.push([lerp(path[sg][0], path[sg + 1][0], ft), lerp(path[sg][1], path[sg + 1][1], ft), [0.7, 1, 0.95, 0.8, 0.5][i]]);
      }
      stroke(q, sub, { w: (2.6 + R() * 2.2 - j * 0.6) * u, tone: axe * (0.85 - j * 0.18) * (0.8 + R() * 0.3), wet: 0.3, dry: 0.25 + R() * 0.2, hair: 1, belly: 0.75, side: -lean, taper: [0.08, 0.5], blunt: 0.6, rough: 0.25, spent: 0.4, seed: `${seed}-x${k}-${j}`, streak: 0.6 });
    }
    void len;
  };
  const sources = edge.filter(([x, y]) => y < ybot - 0.15 * hgt);
  const body = new Path2D();
  [...edge, [edge[edge.length - 1][0], ybot + 6 * u], [edge[0][0], ybot + 6 * u]].forEach(([x, y], i) => (i ? body.lineTo(x, y) : body.moveTo(x, y)));
  body.closePath();
  // the cracks and their shade stay on the rock
  q.within(body, () => {
    for (let k = 0; k < cracks; k++) {
      const p0 = sources[Math.floor(((k + 0.5 + (R() - 0.5) * 0.6) / cracks) * sources.length)] || sources[0];
      const toIn = Math.atan2(iy - p0[1], ix - p0[0]);
      const a0 = lerp(toIn, Math.PI / 2, 0.45) + (R() - 0.5) * 0.5;
      const len = (0.18 + R() * 0.22) * hgt;
      const kink = a0 + (R() - 0.5) * 0.9;
      const m1 = [p0[0] + Math.cos(a0) * len * 0.45, p0[1] + Math.sin(a0) * len * 0.45];
      const e1 = [m1[0] + Math.cos(kink) * len * 0.55, m1[1] + Math.sin(kink) * len * 0.55];
      const pts = [[p0[0], p0[1]], m1, e1];
      stroke(q, [[...pts[0], 0.9], [...m1, 1], [...e1, 0.3]], brush(u, 'line', { tone: tone * 0.9, w: 0.6 * w, dry: 0.45, hair: 1, seed: `${seed}-c${k}`, smooth: false, taper: [0.05, 0.45], wobble: 0.15 }));
      if (axe > 0) band(pts, k, len);
    }
  });
  if (moss > 0) {
    const list = [];
    for (let i = 1; i < edge.length - 1; i++) {
      const [x, y] = edge[i];
      if (y > ymin + 0.4 * hgt || R() > 0.8) continue;
      for (let k = 0; k < 2; k++) list.push([x + (R() - 0.5) * 2 * u, y - (0.05 + R() * 0.45) * u, (0.28 + R() * 0.34) * u, moss * (0.65 + R() * 0.35), 0.72, R() * 3]);
    }
    if (list.length) dots(q, list, { seed: `${seed}-md`, wet: 0.5 });
  }
}

/**
 * A granite spire standing out of the clouds: the outline of a tall column that narrows to a
 * broken, rounded top, for rock() (`edge`) or a far wash. `x` the centre of its foot, `y` the foot,
 * `w` its width there, `h` its height, `lean` how far its top stands off sideways (a fraction of
 * `h`). Returns {edge, top: [x, y] where a pine can stand, inside}.
 */
export function spire({ x, y, w, h, seed = 'spire', lean = 0, cap = 0.42 }) {
  const R = lcg(seed), sd = seedOf(seed);
  const n = 9;
  // each face climbs in a few runs, stepping in or out at a ledge between them
  const side = (sgn, off) => {
    const out = [];
    let ledge = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, yy = y - h * t;
      const half = (w / 2) * (1 - (1 - cap) * Math.pow(t, 1.15));
      const jag = (fbm1(t * 4 + off, sd) - 0.5) * 0.22 * w * (1 - 0.5 * t);
      const xx = () => x + lean * h * t + sgn * (half + jag + ledge);
      if (i > 0 && i < n - 1 && R() < 0.38) {
        const before = xx();
        ledge += (R() - 0.45) * 0.16 * w * (1 - 0.6 * t);
        out.push([before, yy + 0.012 * h], [xx(), yy]);
      } else out.push([xx(), yy]);
    }
    return out;
  };
  const left = side(-1, 0), right = side(1, 7).reverse();
  const tx = x + lean * h, ty = y - h, tw = (w / 2) * cap;
  // a broken top: two knuckles and a notch between
  const crown = [[tx - tw * 0.7, ty - 0.015 * h], [tx - tw * 0.3, ty - (0.04 + 0.02 * R()) * h], [tx + tw * 0.02, ty - 0.022 * h], [tx + tw * 0.35, ty - (0.035 + 0.02 * R()) * h], [tx + tw * 0.7, ty - 0.012 * h]];
  const top = crown[1][1] < crown[3][1] ? crown[1] : crown[3];
  return { edge: [...left, ...crown, ...right], top, inside: [x + lean * h * 0.5, y - h * 0.45], foot: y, h };
}

/** Level ground or a bank along `pts` (left to right): a broken dry stroke, a pale wash under it, tufts of grass and moss dots. */
export function ground(q, pts, { u = 10, seed = 'ground', tone = 0.85, depth = 6, tufts = 6, wash: wt = 0.22 } = {}) {
  const R = lcg(seed);
  const y0 = Math.min(...pts.map(p => p[1]));
  wash(q, [...pts, ...pts.slice().reverse().map(([x, y]) => [x, y + depth * u])], { tone: wt, fade: [0, y0, 0, y0 + depth * u], a: [1, 0], soft: 2.5, mottle: 0.5, smooth: false });
  for (const [k, seg] of pieces(pts, `${seed}-p`, 4, 9).entries()) {
    stroke(q, seg.map(([x, y], i) => [x, y, 0.55 + 0.45 * Math.sin((i / (seg.length - 1)) * Math.PI)]), brush(u, 'line', { tone: tone * (0.75 + R() * 0.25), w: 0.45 + R() * 0.25, dry: 0.5, hair: 1, seed: `${seed}-g${k}` }));
  }
  const list = [];
  for (let i = 0; i < tufts; i++) {
    const [x, y] = pts[Math.floor(R() * pts.length)];
    for (let j = 0; j < 3; j++) {
      const a = -Math.PI / 2 + (j - 1) * 0.45 + (R() - 0.5) * 0.3, l = (0.8 + R() * 0.9) * u;
      stroke(q, [[x + (j - 1) * 0.3 * u, y], [x + (j - 1) * 0.3 * u + Math.cos(a) * l, y + Math.sin(a) * l]], brush(u, 'hair', { tone: tone * 0.8, w: 0.16, seed: `${seed}-t${i}-${j}`, taper: [0.05, 0.6] }));
    }
    list.push([x + (R() - 0.5) * 2 * u, y + (0.2 + R() * 0.5) * u, (0.22 + R() * 0.2) * u, 0.85, 0.7, R() * 3]);
  }
  if (list.length) dots(q, list, { seed: `${seed}-m`, wet: 0.45 });
}

/** A footpath along `pts`: a pale, broken, dry line that the eye follows, with a few stones by it. */
export function trail(q, pts, { u = 10, seed = 'trail', tone = 0.55 } = {}) {
  const R = lcg(seed);
  const line = spline(pts.map(p => [p[0], p[1]]), false, 1.2 * u);
  for (const [k, seg] of pieces(line, `${seed}-p`, 4, 8, 2).entries()) {
    stroke(q, seg.map(([x, y], i) => [x, y, 0.5 + 0.5 * Math.sin((i / (seg.length - 1)) * Math.PI)]), brush(u, 'line', { tone: tone * (0.7 + R() * 0.35), w: 0.34, dry: 0.35, hair: 1, seed: `${seed}-s${k}`, taper: [0.25, 0.35] }));
  }
  const list = [];
  for (let i = 0; i < line.length; i += 6) {
    if (R() < 0.5) continue;
    const [x, y] = line[i];
    list.push([x + (R() - 0.5) * 3 * u, y + (R() - 0.3) * 1.5 * u, (0.18 + R() * 0.2) * u, 0.6 + R() * 0.3, 0.7, R() * 3]);
  }
  if (list.length) dots(q, list, { seed: `${seed}-d`, wet: 0.35 });
  return line;
}

// ---------------------------------------------------------------- trees

/**
 * A pine: a trunk that leans and turns at a few kinks, outlined in dry broken strokes over a grey
 * wash that is darker on its shaded side, its bark in scales (small open rings); a few angular
 * branches; its needles in flat layers of wheels over a grey wash, the way they are painted: each
 * wheel a half circle of fine dark strokes.
 */
export function pine(q, x, y, h, { lean = 0.2, seed = 'pine', u = 10, tone = 0.95, layers = 4, spread = 1, time = 0, wind = 0, crown = 1 } = {}) {
  const R = lcg(seed);
  const tw = 0.032 * h;
  // the trunk: straight runs between kinks, softened a little
  const ks = [0, 0.26 + R() * 0.1, 0.52 + R() * 0.1, 0.78 + R() * 0.06, 1];
  const off = ks.map((t, i) => (i ? (R() - 0.5) * 0.2 * h * Math.min(1, t * 2.5) : 0));
  const knot = t => {
    let k = 0;
    while (k < ks.length - 2 && t > ks[k + 1]) k++;
    const f = (t - ks[k]) / (ks[k + 1] - ks[k]);
    const at = i => [x + lean * h * Math.pow(ks[i], 0.85) + off[i], y - h * ks[i] * (1 - 0.18 * Math.abs(lean))];
    const a = at(k), b = at(k + 1);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  };
  const raw = Array.from({ length: 9 }, (_, i) => knot(i / 8));
  const tr = raw.map((p, i) => (i === 0 || i === 8 ? p : [(raw[i - 1][0] + 2 * p[0] + raw[i + 1][0]) / 4, (raw[i - 1][1] + 2 * p[1] + raw[i + 1][1]) / 4]));
  const width = t => tw * (1 - 0.6 * t) * (t < 0.08 ? 1.35 - t * 4.4 : 1);
  const nrm = i => { const a = tr[Math.max(0, i - 1)], b = tr[Math.min(8, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; };
  const along = t => { const k = Math.min(7, Math.floor(t * 8)), f = t * 8 - k; return [lerp(tr[k][0], tr[k + 1][0], f), lerp(tr[k][1], tr[k + 1][1], f), k]; };
  const lw = Math.max(0.26, (0.014 * h) / u);
  if (tw < 0.8 * u) {
    // a small pine far off: its trunk one dark stroke
    stroke(q, tr.map(([px, py], i) => [px, py, 1 - 0.5 * (i / 8)]), { w: 2 * tw, tone, wet: 0.3, dry: 0.55, hair: 1, taper: [0.02, 0.3], blunt: 0.9, rough: 0.3, spent: 0.2, seed: `${seed}-t`, wobble: 0.4 });
  } else {
    const side = sgn => tr.slice(0, 8).map(([px, py], i) => { const [nx, ny] = nrm(i), wd = width(i / 8); return [px + sgn * nx * wd, py + sgn * ny * wd, 0.95 - 0.35 * (i / 8)]; });
    const L = side(1), Rt = side(-1);
    // the wash, darker on the side away from the light
    const [mx, my] = tr[3], [nx, ny] = nrm(3), wd = width(3 / 8);
    wash(q, [...L.map(p => p.slice(0, 2)), ...Rt.slice().reverse().map(p => p.slice(0, 2))], { tone: 0.66, fade: [mx - nx * wd, my - ny * wd, mx + nx * wd, my + ny * wd], a: [1, 0.4], soft: 1, mottle: 0.45, colour: INK.sumi, smooth: false });
    // dry side-brush strokes up the trunk: the rough of the bark
    for (let j = 0; j < 3; j++) {
      const o = (j - 1) * 0.45;
      stroke(q, tr.slice(0, 8).map(([px, py], i) => { const [ax, ay] = nrm(i), wt = width(i / 8); return [px + ax * wt * o, py + ay * wt * o, 0.8]; }), brush(u, 'cun', { tone: 0.75, w: Math.max(0.3, (tw * 0.7) / u), dry: 0.15, seed: `${seed}-x${j}`, wobble: 0.6 }));
    }
    stroke(q, L, brush(u, 'line', { tone, w: lw * 1.25, dry: 0.45, hair: 1, seed: `${seed}-l`, taper: [0.04, 0.3], wobble: 0.55, rough: 0.35 }));
    stroke(q, Rt, brush(u, 'line', { tone: tone * 0.92, w: lw, dry: 0.42, hair: 1, seed: `${seed}-r`, taper: [0.04, 0.3], wobble: 0.55, rough: 0.35 }));
    // bark: scales, open rings in dark dry ink, crowding the trunk
    for (let i = 0; i < 20; i++) {
      const t = 0.04 + R() * 0.74, [px, py, k] = along(t);
      const [ax, ay] = nrm(k), wt = width(t), o = (R() - 0.5) * 1.2 * wt;
      const cx = px + ax * o, cy = py + ay * o, rr = wt * (0.42 + R() * 0.3), a0 = R() * TAU;
      const ring = [0, 1, 2, 3, 4].map(z => { const a = a0 + z * 1.1; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.65, 0.5 + 0.5 * Math.sin((z / 4) * Math.PI)]; });
      stroke(q, ring, brush(u, 'line', { tone: 0.95, w: Math.max(0.14, lw * 0.7), dry: 0.5, hair: 1, seed: `${seed}-s${i}`, taper: [0.15, 0.3] }));
    }
    dots(q, [0.3 + R() * 0.2, 0.55 + R() * 0.2].map((t, i) => { const [px, py] = along(t); return [px + (i ? 1 : -1) * width(t) * 0.3, py, width(t) * 0.25, 1, 0.8, 0]; }), { seed: `${seed}-kn`, wet: 0.3 });
  }
  // branches: out, a kink, then a turn upwards
  const ends = [[tr[8][0], tr[8][1], 1.15]];
  for (let i = 0; i < layers - 1; i++) {
    const t = 0.42 + (i / Math.max(1, layers - 2)) * 0.42 + (R() - 0.5) * 0.06;
    const k = Math.min(7, Math.floor(t * 8)), f = t * 8 - k;
    const bx = lerp(tr[k][0], tr[k + 1][0], f), by = lerp(tr[k][1], tr[k + 1][1], f);
    const dir = (i % 2 ? 1 : -1) * (lean < 0 ? -1 : 1), len = (0.17 + R() * 0.14) * h * spread;
    const kx = bx + dir * len * 0.55, ky = by - len * 0.06 + R() * 0.04 * h;
    const ex = bx + dir * len, ey = ky - len * (0.12 + R() * 0.14);
    stroke(q, [[bx, by, 1], [kx, ky, 0.8], [ex, ey, 0.5]], brush(u, 'line', { tone, w: Math.max(0.22, lw * 1.15), dry: 0.55, seed: `${seed}-br${i}`, taper: [0.03, 0.45], smooth: false }));
    ends.push([ex, ey, 0.8 + R() * 0.3], [kx, ky - 0.01 * h, 0.55 + R() * 0.2]);
  }
  // needle layers: a grey wash, and wheels of needles over it
  for (const [k, [cx, cy, sc]] of ends.entries()) {
    const sw = wind ? sway(`${seed}-w${k}`, time, 0.8) * wind : 0;
    const r = 0.075 * h * sc * crown;
    const wheels = sc > 0.7 ? 3 : 2;
    wash(q, [[cx - r * 1.9, cy + r * 0.25], [cx - r * 1.2, cy - r * 0.5], [cx, cy - r * 0.75], [cx + r * 1.2, cy - r * 0.55], [cx + r * 1.95, cy + r * 0.2], [cx + r * 0.6, cy + r * 0.45], [cx - r * 0.8, cy + r * 0.45]], { tone: 0.36, soft: 2, mottle: 0.55, colour: INK.sumi });
    for (let wv = 0; wv < wheels; wv++) {
      const wx = cx + (wv - (wheels - 1) / 2) * r * 1.25 + (R() - 0.5) * r * 0.3, wy = cy + (R() - 0.5) * r * 0.25;
      const n = 15, rr = r * (0.8 + R() * 0.3);
      for (let j = 0; j < n; j++) {
        const a = -Math.PI - 0.1 + (j / (n - 1)) * (Math.PI + 0.2) + (R() - 0.5) * 0.1 + sw * 0.04;
        const l = rr * (0.8 + R() * 0.35);
        stroke(q, [[wx + Math.cos(a) * l * 0.08, wy + r * 0.12], [wx + Math.cos(a) * l, wy + Math.sin(a) * l * 0.66 + r * 0.12]], brush(u, 'needle', { tone, w: Math.max(0.09, lw * 0.5), seed: `${seed}-n${k}-${wv}-${j}` }));
      }
      stroke(q, [[wx - rr * 0.8, wy + r * 0.14], [wx, wy + r * 0.24], [wx + rr * 0.8, wy + r * 0.12]], brush(u, 'hair', { tone: 0.85, w: Math.max(0.1, lw * 0.6), seed: `${seed}-u${k}-${wv}` }));
    }
  }
  return { top: tr[8] };
}

/** A tree in leaf: a trunk of two lines, its crown in clusters of dots (dark in front, pale behind). */
export function leafTree(q, x, y, h, { seed = 'tree', u = 10, lean = 0.05, tone = 0.9, lumps = 5, size = 1 } = {}) {
  const R = lcg(seed);
  const tw = 0.03 * h, top = [x + lean * h, y - h * 0.62];
  stroke(q, [[x - tw, y], [x - tw * 0.6 + lean * h * 0.5, y - h * 0.35], [top[0] - tw * 0.4, top[1]]], brush(u, 'line', { tone, w: Math.max(0.22, (0.03 * h) / u), seed: `${seed}-l` }));
  stroke(q, [[x + tw, y], [x + tw * 0.6 + lean * h * 0.5, y - h * 0.33], [top[0] + tw * 0.5, top[1] + 0.03 * h]], brush(u, 'line', { tone: tone * 0.8, w: Math.max(0.18, (0.025 * h) / u), seed: `${seed}-r` }));
  const list = [];
  for (let k = 0; k < lumps; k++) {
    const cx = top[0] + (R() - 0.5) * 0.55 * h, cy = top[1] - (0.05 + R() * 0.3) * h, r = (0.13 + R() * 0.08) * h;
    const dark = k % 2 === 0;
    for (let i = 0; i < 26 * size; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * r;
      list.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, (0.012 + R() * 0.012) * h * (dark ? 1.1 : 0.9), dark ? 0.75 + R() * 0.25 : 0.3 + R() * 0.2, 0.55, -0.4 + R() * 0.8]);
    }
  }
  dots(q, list, { seed: `${seed}-d`, wet: 0.35, tone });
  return { top };
}

/** A bare tree: forking branches thinning out, like crab's claws at the tips. */
export function bareTree(q, x, y, h, { seed = 'bare', u = 10, tone = 0.88, lean = 0 } = {}) {
  const R = lcg(seed);
  const grow = (px, py, a, len, w, depth) => {
    const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len;
    const mx = (px + ex) / 2 + (R() - 0.5) * len * 0.25, my = (py + ey) / 2 + (R() - 0.5) * len * 0.15;
    stroke(q, [[px, py, 1], [mx, my, 0.85], [ex, ey, 0.55]], brush(u, 'line', { tone: tone * (0.85 + 0.15 * (depth / 4)), w: Math.max(0.1, w / u), dry: 0.7, seed: `${seed}-${depth}-${Math.round(px)}`, taper: [0.05, depth < 2 ? 0.6 : 0.3] }));
    if (depth <= 0) return;
    const k = 2 + (R() < 0.4 ? 1 : 0);
    for (let i = 0; i < k; i++) grow(ex, ey, a + (R() - 0.5) * 1.3 - 0.15, len * (0.55 + R() * 0.2), w * 0.62, depth - 1);
  };
  grow(x, y, -Math.PI / 2 + lean, h * 0.42, 0.05 * h, 4);
}

/**
 * A willow: a short, thick trunk leaning towards `dir` (the water), a few limbs arching up and out
 * from its head, longer on that side, and long switches that rise a little off the limbs and then
 * fall in soft curves, their leaves fine dashes along them; the switches move in the wind.
 */
export function willow(q, x, y, h, { seed = 'willow', u = 10, tone = 0.85, time = 0, wind = 1, n = 16, dir = 1 } = {}) {
  const R = lcg(seed);
  const lean = (0.06 + R() * 0.08) * dir;
  const head = [x + lean * h, y - 0.42 * h];
  const tw = 0.035 * h;
  const trunk = [[x, y, 1], [x + lean * h * 0.4 + (R() - 0.5) * 0.03 * h, y - 0.22 * h, 0.9], [head[0], head[1], 0.75]];
  wash(q, [[x - tw, y], [trunk[1][0] - tw * 0.8, trunk[1][1]], [head[0] - tw * 0.6, head[1]], [head[0] + tw * 0.6, head[1]], [trunk[1][0] + tw * 0.8, trunk[1][1]], [x + tw, y]], { tone: 0.5, soft: 1, mottle: 0.5, colour: INK.sumi });
  stroke(q, trunk.map(([px, py, k]) => [px - tw * k, py, k]), brush(u, 'line', { tone, w: Math.max(0.3, (0.02 * h) / u), dry: 0.45, hair: 1, seed: `${seed}-tl`, wobble: 0.5, rough: 0.3 }));
  stroke(q, trunk.map(([px, py, k]) => [px + tw * k, py, k]), brush(u, 'line', { tone: tone * 0.85, w: Math.max(0.25, (0.016 * h) / u), dry: 0.45, hair: 1, seed: `${seed}-tr`, wobble: 0.5, rough: 0.3 }));
  // limbs, and the points along them where switches start
  const starts = [];
  const limbs = 4;
  for (let i = 0; i < limbs; i++) {
    // the limbs reach further out on the side it leans to
    const a = -Math.PI / 2 + (i - (limbs - 1) / 2) * 0.55 + 0.25 * dir + (R() - 0.5) * 0.25;
    const len = (0.2 + R() * 0.12) * h * (Math.sign(Math.cos(a)) === dir ? 1.25 : 0.8);
    const mid = [head[0] + Math.cos(a) * len * 0.5, head[1] + Math.sin(a) * len * 0.5 - 0.02 * h];
    const end = [head[0] + Math.cos(a) * len, head[1] + Math.sin(a) * len];
    stroke(q, [[head[0], head[1], 1], [...mid, 0.75], [...end, 0.35]], brush(u, 'line', { tone, w: Math.max(0.2, (0.014 * h) / u), seed: `${seed}-b${i}`, taper: [0.05, 0.5], dry: 0.6 }));
    for (let k = 0; k < 5; k++) { const t = 0.2 + k * 0.2; starts.push([lerp(head[0], end[0], t) + (mid[0] - (head[0] + end[0]) / 2) * Math.sin(t * Math.PI), lerp(head[1], end[1], t) + (mid[1] - (head[1] + end[1]) / 2) * Math.sin(t * Math.PI), Math.sign(Math.cos(a)) || 1]); }
  }
  for (let i = 0; i < n; i++) {
    const [sx, sy, out] = starts[Math.floor(R() * starts.length)];
    const len = (0.4 + R() * 0.55) * h, rise = (0.008 + R() * 0.02) * h, reach = (0.02 + R() * 0.05) * h * out;
    const sw = sway(`${seed}-s${i}`, time, 0.6) * wind * 0.05 * h;
    const pts = [];
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      pts.push([sx + reach * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + sw * t * t, sy - rise * Math.sin(Math.min(1, t * 2.2) * Math.PI) + len * Math.pow(t, 1.35), 1 - 0.55 * t]);
    }
    stroke(q, pts, brush(u, 'hair', { tone: tone * (0.5 + R() * 0.45), w: 0.15, seed: `${seed}-h${i}`, taper: [0.03, 0.35], wobble: 0.15 }));
    const list = [];
    for (let k = 2; k <= 13; k++) {
      if (R() < 0.3) continue;
      const t = k / 14, f = t * 7, a = Math.floor(f), b = Math.min(7, a + 1), fr = f - a;
      const px = lerp(pts[a][0], pts[b][0], fr), py = lerp(pts[a][1], pts[b][1], fr);
      const ang = Math.atan2(pts[b][1] - pts[a][1], pts[b][0] - pts[a][0]) + (k % 2 ? 0.5 : -0.5);
      list.push([px + Math.cos(ang) * 0.35 * u, py + Math.sin(ang) * 0.35 * u, (0.2 + R() * 0.12) * u, 0.45 + R() * 0.45, 0.32, ang]);
    }
    if (list.length) dots(q, list, { seed: `${seed}-l${i}`, wet: 0.2, tone });
  }
}

/** Bamboo: a culm of segments with a paler middle, dark joints, twigs and leaves in groups. */
export function bamboo(q, x, y, h, { seed = 'bamboo', u = 10, lean = 0.04, segs = 7, w = 1.1, tone = 0.7, leaves = 3, time = 0, wind = 0, leafTone = 0.9, dir = 1 } = {}) {
  const R = lcg(seed);
  const cw = w * u;
  const P = t => [x + lean * h * t + Math.sin(t * 2.2) * 0.01 * h, y - h * t];
  const joints = [];
  let t = 0;
  for (let i = 0; i < segs; i++) {
    const len = (1 / segs) * (0.75 + (i / segs) * 0.5) * (0.92 + R() * 0.16);
    const t0 = t, t1 = Math.min(1, t + len);
    const a = P(t0), b = P(t1), gap = 0.24 * cw;
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    stroke(q, [[a[0] + (dx / d) * gap, a[1] + (dy / d) * gap, 1], [b[0] - (dx / d) * gap, b[1] - (dy / d) * gap, 0.96]], {
      w: cw * (1 - 0.25 * t0), tone: tone * (0.85 + R() * 0.25), wet: 0.3, dry: 0.95, hair: 0.5, belly: 0.6, side: 0, taper: [0.04, 0.04], blunt: 0.95, rough: 0.06, spent: 0.25, seed: `${seed}-c${i}`, wobble: 0.05,
    });
    joints.push(b);
    t = t1;
    if (t >= 1) break;
  }
  joints.pop();
  for (const [k, [jx, jy]] of joints.entries()) {
    const ww = cw * (1 - 0.25 * ((y - jy) / h));
    stroke(q, [[jx - ww * 0.55, jy + 0.1 * ww, 0.7], [jx, jy - 0.12 * ww, 1], [jx + ww * 0.6, jy + 0.08 * ww, 0.6]], { w: 0.32 * u, tone: 0.95, wet: 0.3, dry: 0.9, taper: [0.2, 0.35], blunt: 0.7, seed: `${seed}-j${k}` });
  }
  // twigs and leaves from the upper joints
  const tips = [];
  const upper = joints.slice(Math.floor(joints.length * 0.4));
  for (const [k, [jx, jy]] of upper.entries()) {
    if (k % 2 === 1 && R() < 0.5) continue;
    const s = (k % 2 ? -1 : 1) * dir, len = (0.12 + R() * 0.12) * h;
    const ex = jx + s * len * 0.8, ey = jy - len * 0.6;
    stroke(q, [[jx + s * 0.4 * cw, jy, 1], [lerp(jx, ex, 0.5), lerp(jy, ey, 0.5) - 0.01 * h, 0.8], [ex, ey, 0.5]], brush(u, 'line', { tone: 0.85, w: 0.2, seed: `${seed}-tw${k}`, taper: [0.05, 0.4] }));
    tips.push([ex, ey, s]);
  }
  const L = [];
  for (const [k, [tx, ty, s]] of tips.slice(0, leaves + 2).entries()) {
    const n = 3 + Math.floor(R() * 3), sw = wind ? sway(`${seed}-lw${k}`, time, 0.9) * wind : 0;
    for (let i = 0; i < n; i++) {
      const a = (s > 0 ? 0.15 : Math.PI - 0.15) + s * (-0.4 + (i / (n - 1)) * 1.6) + (R() - 0.5) * 0.3 + sw * 0.12;
      const len = (5 + R() * 4) * u * (h / (60 * u)) ** 0.3;
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len + len * 0.25;
      const mx = tx + Math.cos(a) * len * 0.45, my = ty + Math.sin(a) * len * 0.45 + len * 0.02;
      L.push([[[tx, ty, 0.35], [mx, my, 1], [ex, ey, 0.25]], i % 2 ? leafTone * 0.55 : leafTone, `${seed}-lf${k}-${i}`]);
    }
  }
  for (const [pts, tn, sd] of L) stroke(q, pts, brush(u, 'leaf', { tone: tn, seed: sd, w: 1.25 * Math.sqrt(w) }));
}

/**
 * A bamboo culm exactly `h` tall from its foot (x, y), painted bottom up: segments of about `seg`
 * u with a paler middle, a dark joint between each and a cut node at the top, twigs of leaves from
 * the joints `leafAt` (counted down from the top: 1 is the highest joint under the tip), out to
 * the side `dir`. For a chart, where the top must be where the value says.
 */
export function culm(q, x, y, h, { u = 10, w = 1.6, tone = 0.6, seed = 'culm', seg = 9, leafAt = [2, 3], dir = 1, leafTone = 0.85, jointTone = 0.95 } = {}) {
  const R = lcg(seed);
  const cw = w * u;
  const n = Math.max(1, Math.round(h / (seg * u)));
  const ys = [];
  for (let i = 0; i <= n; i++) ys.push(y - (h * i) / n + (i > 0 && i < n ? (R() - 0.5) * 0.18 * (h / n) : 0));
  const gap = 0.2 * cw;
  for (let i = 0; i < n; i++) {
    const a = ys[i] - (i ? gap : 0), b = ys[i + 1] + (i < n - 1 ? gap : cw * 0.3);
    if (a - b < cw * 0.5) continue;
    stroke(q, [[x, a, 1], [x, b, 0.96]], { w: cw * (1 - (0.12 * i) / n), tone: tone * (0.88 + R() * 0.2), wet: 0.3, dry: 0.95, hair: 0.5, belly: 0.6, side: 0, taper: [0.03, 0.03], blunt: 0.95, rough: 0.06, spent: 0.22, seed: `${seed}-c${i}`, wobble: 0.04 });
  }
  for (let i = 1; i <= n; i++) {
    const jy = ys[i], ww = cw * (1 - (0.12 * i) / n) * (i === n ? 0.62 : 0.6);
    stroke(q, [[x - ww, jy + 0.1 * ww, 0.7], [x, jy - 0.14 * ww, 1], [x + ww, jy + 0.06 * ww, 0.6]], { w: 0.3 * u, tone: jointTone, wet: 0.3, dry: 0.9, taper: [0.2, 0.35], blunt: 0.7, seed: `${seed}-j${i}` });
  }
  for (const [k, from] of leafAt.entries()) {
    const j = n - from;
    if (j < 1) continue;
    const s = (k % 2 ? -1 : 1) * dir, jy = ys[j], len = Math.min(0.5 * h, (4 + R() * 3) * u);
    const ex = x + s * len * 0.85, ey = jy - len * 0.45;
    stroke(q, [[x + s * 0.4 * cw, jy, 1], [lerp(x, ex, 0.5), lerp(jy, ey, 0.5) - 0.3 * u, 0.8], [ex, ey, 0.5]], brush(u, 'line', { tone: 0.85, w: 0.2, seed: `${seed}-tw${k}`, taper: [0.05, 0.4] }));
    const nl = 3 + Math.floor(R() * 2);
    for (let i = 0; i < nl; i++) {
      const a = (s > 0 ? 0.2 : Math.PI - 0.2) + s * (-0.2 + (i / (nl - 1)) * 1.3) + (R() - 0.5) * 0.25;
      const l = (4.2 + R() * 2.6) * u;
      const lx = ex + Math.cos(a) * l, ly = ey + Math.sin(a) * l + l * 0.2;
      stroke(q, [[ex, ey, 0.35], [ex + Math.cos(a) * l * 0.45, ey + Math.sin(a) * l * 0.45 + l * 0.03, 1], [lx, ly, 0.25]], brush(u, 'leaf', { tone: i % 2 ? leafTone * 0.6 : leafTone, seed: `${seed}-lf${k}-${i}`, w: 1.05 }));
    }
  }
  return { top: y - h };
}

/** A branch of plum: old dry wood, straight young twigs, blossoms of five petals ringed in fine line, buds. */
export function plum(q, pts, { seed = 'plum', u = 10, w = 1.4, flowers = 12, tone = 0.92, red = null } = {}) {
  const R = lcg(seed);
  stroke(q, pts.map((p, i) => [...p, 1 - 0.55 * (i / (pts.length - 1))]), brush(u, 'bold', { tone, w, dry: 0.42, hair: 1, seed: `${seed}-b`, taper: [0.03, 0.4] }));
  const tips = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    for (let k = 0; k < 2; k++) {
      if (R() < 0.3) continue;
      const t = 0.3 + R() * 0.6, px = lerp(ax, bx, t), py = lerp(ay, by, t);
      const a = Math.atan2(by - ay, bx - ax) + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6);
      const len = (3 + R() * 5) * u;
      const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len;
      stroke(q, [[px, py], [ex, ey]], brush(u, 'line', { tone: 0.9, w: 0.3, seed: `${seed}-t${i}-${k}`, wobble: 0.05, taper: [0.05, 0.45] }));
      tips.push([ex, ey], [lerp(px, ex, 0.6), lerp(py, ey, 0.6)]);
    }
  }
  tips.push(pts[pts.length - 1]);
  const where = [];
  for (let i = 0; i < flowers; i++) where.push(tips[Math.floor(R() * tips.length)].map(v => v + (R() - 0.5) * 1.6 * u));
  for (const [k, [fx, fy]] of where.entries()) {
    const r = (0.75 + R() * 0.35) * u;
    if (red) wash(red, [[fx - r * 1.1, fy], [fx, fy - r * 1.1], [fx + r * 1.1, fy], [fx, fy + r * 1.1]], { tone: 0.55, soft: 1.2, mottle: 0.3, colour: INK.shu });
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU + k, pc = [fx + Math.cos(a) * r * 0.62, fy + Math.sin(a) * r * 0.62];
      const a0 = a - 1.25, a1 = a + 1.25, pr = r * 0.48;
      stroke(q, [0, 1, 2, 3].map(z => { const aa = lerp(a0, a1, z / 3); return [pc[0] + Math.cos(aa) * pr, pc[1] + Math.sin(aa) * pr]; }), brush(u, 'hair', { tone: 0.75, w: 0.13, seed: `${seed}-p${k}-${j}`, taper: [0.2, 0.2] }));
    }
    const st = [];
    for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + 0.3; st.push([fx + Math.cos(a) * r * 0.35, fy + Math.sin(a) * r * 0.35, 0.1 * u, 1, 1, 0]); }
    dots(q, st, { seed: `${seed}-st${k}`, wet: 0.2 });
  }
  const buds = [];
  for (let i = 0; i < Math.round(flowers * 0.7); i++) { const [bx, by] = tips[Math.floor(R() * tips.length)]; buds.push([bx + (R() - 0.5) * 0.8 * u, by + (R() - 0.5) * 0.8 * u, (0.22 + R() * 0.18) * u, 0.95, 0.85, R() * 3]); }
  dots(q, buds, { seed: `${seed}-bud`, wet: 0.35 });
}

/** An orchid: long leaves that swell and thin as they arch, a few pale flowers with dark hearts. */
export function orchid(q, x, y, s, { seed = 'orchid', u = 10, tone = 0.92 } = {}) {
  const R = lcg(seed);
  const leaves = [[-0.9, 1.0], [-0.45, 1.25], [0.05, 0.85], [0.4, 1.15], [0.8, 0.95], [-0.2, 0.7]];
  for (const [k, [a, l]] of leaves.entries()) {
    const len = l * s, dir = a + (R() - 0.5) * 0.15;
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, ang = -Math.PI / 2 + dir * (0.4 + t * 1.2);
      pts.push([x + Math.cos(ang) * len * t + dir * len * 0.15 * t * t, y + Math.sin(ang) * len * t * (1 - 0.35 * t), [0.25, 0.7, 1, 0.55, 0.85, 0.6, 0.15][i]]);
    }
    stroke(q, pts, brush(u, 'leaf', { tone: tone * (k === 5 ? 0.6 : 1), w: 0.75, seed: `${seed}-l${k}`, belly: 0.2, taper: [0.05, 0.5], dry: 0.9 }));
  }
  for (let f = 0; f < 3; f++) {
    const fx = x + (f - 1) * 0.22 * s + (R() - 0.5) * 0.1 * s, fy = y - (0.45 + R() * 0.25) * s;
    stroke(q, [[x + (f - 1) * 0.05 * s, y - 0.05 * s], [fx, fy + 0.15 * s], [fx, fy]], brush(u, 'hair', { tone: 0.6, w: 0.14, seed: `${seed}-st${f}` }));
    for (let j = 0; j < 5; j++) {
      const a = -Math.PI / 2 + (j - 2) * 0.62 + (R() - 0.5) * 0.2, l = (0.07 + R() * 0.04) * s;
      stroke(q, [[fx, fy, 0.5], [fx + Math.cos(a) * l * 0.5, fy + Math.sin(a) * l * 0.5, 1], [fx + Math.cos(a) * l, fy + Math.sin(a) * l, 0.3]], { w: 0.7 * u, tone: 0.42, wet: 0.45, dry: 1, taper: [0.2, 0.5], blunt: 0.4, seed: `${seed}-pt${f}-${j}`, belly: 0.3, side: 0 });
    }
    dots(q, [[fx - 0.15 * u, fy - 0.2 * u, 0.2 * u, 1, 0.6, 0.5], [fx + 0.2 * u, fy - 0.1 * u, 0.16 * u, 1, 0.6, -0.4], [fx, fy + 0.25 * u, 0.14 * u, 1, 0.7, 0]], { seed: `${seed}-h${f}` });
  }
}

// ---------------------------------------------------------------- water and weather

/** Ripples: a few short, pale, broken strokes, more of them near `y0`. */
export function ripples(q, { x0, x1, y0, y1, n = 14, u = 10, seed = 'rip', tone = 0.45, time = 0, drift = 0 }) {
  const R = lcg(seed);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(R(), 1.6), y = lerp(y0, y1, t), x = lerp(x0, x1, R()) + drift * time * u;
    const len = (2.5 + R() * 6) * u * (1 - 0.4 * t);
    stroke(q, [[x, y], [x + len * 0.5, y - 0.18 * u], [x + len, y + 0.05 * u]], brush(u, 'hair', { tone: tone * (0.6 + R() * 0.4), w: 0.16 + R() * 0.12, seed: `${seed}-${i}`, dry: 0.5, hair: 0.9, taper: [0.25, 0.35] }));
  }
}

/** Reeds by the water: thin bending stalks, a few with plumes. */
export function reeds(q, x, y, h, { n = 9, u = 10, seed = 'reeds', tone = 0.85, time = 0, wind = 1 } = {}) {
  const R = lcg(seed);
  for (let i = 0; i < n; i++) {
    const bx = x + (R() - 0.5) * 0.5 * h, hh = h * (0.5 + R() * 0.5), sw = (0.12 + sway(`${seed}-${i}`, time, 0.7) * 0.06) * hh * wind;
    const pts = [[bx, y, 1], [bx + sw * 0.3, y - hh * 0.5, 0.8], [bx + sw, y - hh, 0.3]];
    stroke(q, pts, brush(u, 'hair', { tone: tone * (0.6 + R() * 0.4), w: 0.2, seed: `${seed}-s${i}`, taper: [0.05, 0.6] }));
    if (R() < 0.5) {
      const [tx, ty] = pts[2];
      stroke(q, [[tx, ty, 0.6], [tx + sw * 0.35 + 0.4 * u, ty - 0.12 * hh, 1], [tx + sw * 0.7 + 1.2 * u, ty - 0.02 * hh, 0.3]], { w: 0.55 * u, tone: tone * 0.55, wet: 0.4, dry: 0.4, hair: 1, taper: [0.1, 0.6], blunt: 0.4, seed: `${seed}-p${i}` });
    }
  }
}

/** Soft blobs of drifting mist along a band, for S.mist(): [x, y, rx, ry, a]. */
export function mistBand({ x0, x1, y, h, n = 6, seed = 'mist', time = 0, drift = 0.6, u = 10, a = 0.85 }) {
  const R = lcg(seed), out = [];
  const span = x1 - x0;
  for (let i = 0; i < n; i++) {
    const base = x0 + ((i + R() * 0.6) / n) * span;
    const x = x0 + ((((base - x0) + drift * time * u) % span) + span) % span;
    out.push([x, y + (R() - 0.5) * h * 0.6, (0.12 + R() * 0.14) * span, h * (0.45 + R() * 0.4), a * (0.65 + R() * 0.35)]);
  }
  return out;
}

// ---------------------------------------------------------------- people and things

/** A boat with a fisherman under a wide hat poling or sitting: a few strokes, its reflection under it. */
export function boat(q, x, y, s, { dir = 1, man = true, u = 10, seed = 'boat', tone = 0.92, pole = true, rock = 0 } = {}) {
  const d = dir, ry = rock * 0.04 * s;
  const L = s, hh = 0.13 * s;
  stroke(q, [[x - d * L * 0.5, y - hh * 0.9 - ry, 0.5], [x - d * L * 0.25, y - ry * 0.5, 1], [x + d * L * 0.25, y + ry * 0.5, 1], [x + d * L * 0.55, y - hh * 1.1 + ry, 0.4]], brush(u, 'line', { tone, w: Math.max(0.3, (0.05 * s) / u), seed: `${seed}-h`, dry: 0.75, taper: [0.15, 0.35] }));
  stroke(q, [[x - d * L * 0.42, y - hh * 0.75 - ry], [x + d * L * 0.46, y - hh * 0.85 + ry]], brush(u, 'hair', { tone: tone * 0.7, w: Math.max(0.12, (0.018 * s) / u), seed: `${seed}-g` }));
  wash(q, [[x - d * L * 0.44, y - hh * 0.75 - ry], [x + d * L * 0.48, y - hh * 0.85 + ry], [x + d * L * 0.22, y + ry * 0.5], [x - d * L * 0.25, y - ry * 0.5]], { tone: 0.35, soft: 1, mottle: 0.4, colour: INK.sumi });
  if (man) {
    // Anchor the boatman at the tilted gunwale. His torso leans into the
    // stroke and the sleeve follows the pole, even on a mirrored boat.
    const mx = x + d * L * 0.12, my = y - hh * 0.8 + 0.24 * ry;
    const at = (a, b) => [mx + d * s * (a + b * rock * 0.1), my + s * b];
    const robe = [at(-0.09, 0.02), at(-0.038, -0.14), at(-0.068, -0.206), at(0.026, -0.231), at(0.041, -0.127), at(0.098, 0.01)];
    wash(q, robe, { tone: 0.5, soft: 0.7, mottle: 0.45, colour: INK.sumi });
    stroke(q, [at(0.024, -0.218), at(0.035, -0.103), at(0.08, 0.01)],
      brush(u, 'line', { tone, w: Math.max(0.2, 0.023 * s / u), dry: 0.38, seed: seed + '-back' }));
    stroke(q, [at(-0.015, -0.216), at(-0.024, -0.28)],
      brush(u, 'bold', { tone, w: 0.058 * s / u, seed: seed + '-head' }));
    const hat = [at(-0.145, -0.25), at(-0.03, -0.345), at(0.106, -0.276)];
    wash(q, hat, { tone: 0.62, soft: 0.35, mottle: 0.4, colour: INK.sumi });
    stroke(q, [hat[0], at(-0.02, -0.264), hat[2]], brush(u, 'line', { tone, w: Math.max(0.2, 0.021 * s / u), seed: seed + '-hat' }));
    if (pole) {
      const grip = at(-0.119, -0.16 + rock * 0.021);
      const dip = [x - d * L * (0.57 - rock * 0.12), y + (0.143 - rock * 0.042) * s];
      stroke(q, [at(-0.04, -0.19), at(-0.068, -0.12), grip],
        brush(u, 'line', { tone, w: 0.04 * s / u, seed: seed + '-sleeve' }));
      stroke(q, [grip, dip], brush(u, 'hair', { tone: tone * 0.88, w: Math.max(0.1, 0.012 * s / u), seed: seed + '-p', taper: [0.05, 0.2] }));
      stroke(q, [[dip[0] - 0.07 * s, dip[1]], [dip[0] + 0.12 * s, dip[1] + 0.01 * s]],
        brush(u, 'hair', { tone: 0.46, w: 0.14, dry: 0.45, seed: seed + '-oar' }));
    }
  }
  for (let i = 0; i < 3; i++) {
    const yy = y + (0.12 + i * 0.1) * s, l = L * (0.55 - i * 0.12);
    stroke(q, [[x - l * 0.5, yy], [x + l * 0.5, yy + 0.01 * s]], brush(u, 'hair', { tone: 0.35 - i * 0.07, w: 0.14, seed: `${seed}-r${i}`, dry: 0.4 }));
  }
}

/** A traveller on foot under a wide hat, a staff in hand. */
export function figure(q, x, y, h, { u = 10, seed = 'fig', dir = 1, staff = true, tone = 0.92 } = {}) {
  const d = dir;
  wash(q, [[x - 0.17 * h, y], [x - 0.1 * h, y - 0.62 * h], [x + 0.1 * h, y - 0.62 * h], [x + 0.2 * h, y]], { tone: 0.42, soft: 0.8, mottle: 0.3, colour: INK.sumi });
  stroke(q, [[x - 0.1 * h, y - 0.6 * h], [x - 0.15 * h, y - 0.3 * h], [x - 0.18 * h, y]], brush(u, 'line', { tone, w: Math.max(0.2, (0.035 * h) / u), seed: `${seed}-a` }));
  stroke(q, [[x + 0.08 * h, y - 0.58 * h], [x + 0.14 * h, y - 0.25 * h], [x + 0.2 * h, y]], brush(u, 'line', { tone: tone * 0.8, w: Math.max(0.18, (0.03 * h) / u), seed: `${seed}-b` }));
  stroke(q, [[x - 0.26 * h, y - 0.66 * h, 0.4], [x, y - 0.86 * h, 1], [x + 0.26 * h, y - 0.68 * h, 0.4]], brush(u, 'line', { tone, w: Math.max(0.3, (0.07 * h) / u), seed: `${seed}-hat`, taper: [0.2, 0.2], blunt: 0.4 }));
  if (staff) stroke(q, [[x + d * 0.18 * h, y - 0.75 * h], [x + d * 0.3 * h, y + 0.02 * h]], brush(u, 'hair', { tone, w: Math.max(0.12, (0.02 * h) / u), seed: `${seed}-s` }));
}

/** An open pavilion: a flaring roof, posts, a railing, a platform. */
export function pavilion(q, x, y, s, { u = 10, seed = 'pav', tone = 0.92 } = {}) {
  const R = lcg(seed);
  const rw = 0.62 * s, ph = 0.42 * s, ry = y - ph;
  // the platform
  stroke(q, [[x - rw * 0.62, y], [x + rw * 0.64, y + 0.01 * s]], brush(u, 'line', { tone, w: Math.max(0.3, (0.035 * s) / u), seed: `${seed}-pl` }));
  wash(q, [[x - rw * 0.6, y], [x + rw * 0.62, y], [x + rw * 0.56, y + 0.08 * s], [x - rw * 0.55, y + 0.08 * s]], { tone: 0.3, soft: 1, mottle: 0.4, colour: INK.sumi });
  // posts and railing
  for (const k of [-0.42, 0.42, -0.14, 0.14]) stroke(q, [[x + k * rw, y], [x + k * rw, ry + 0.02 * s]], brush(u, 'line', { tone: Math.abs(k) > 0.3 ? tone : tone * 0.6, w: Math.max(0.2, (0.022 * s) / u), seed: `${seed}-p${k}`, taper: [0, 0.1] }));
  stroke(q, [[x - rw * 0.45, y - 0.12 * s], [x + rw * 0.45, y - 0.12 * s]], brush(u, 'hair', { tone: 0.8, w: Math.max(0.12, (0.015 * s) / u), seed: `${seed}-rl` }));
  // the roof: a dark wash between two flaring strokes
  const eave = [[x - rw * 0.78, ry - 0.06 * s, 0.4], [x - rw * 0.4, ry + 0.01 * s, 1], [x, ry + 0.02 * s, 1], [x + rw * 0.4, ry + 0.01 * s, 1], [x + rw * 0.8, ry - 0.07 * s, 0.4]];
  const ridge = [[x - rw * 0.2, ry - 0.2 * s], [x + rw * 0.22, ry - 0.2 * s]];
  wash(q, [eave[0], ridge[0], ridge[1], eave[4], eave[3], eave[1]], { tone: 0.72, soft: 1.2, mottle: 0.35, colour: INK.sumi, smooth: false });
  stroke(q, eave, brush(u, 'bold', { tone, w: Math.max(0.45, (0.05 * s) / u), seed: `${seed}-e`, dry: 0.7 }));
  stroke(q, [eave[0], [x - rw * 0.35, ry - 0.12 * s], ridge[0], ridge[1], [x + rw * 0.36, ry - 0.12 * s], eave[4]], brush(u, 'line', { tone, w: Math.max(0.22, (0.025 * s) / u), seed: `${seed}-r` }));
  dots(q, [[x, ry - 0.24 * s, 0.025 * s, 1, 1.4, 0]], { seed: `${seed}-f` });
  void R;
}

/** A thatched hut: a heavy roof, a dark doorway. */
export function hut(q, x, y, s, { u = 10, seed = 'hut', tone = 0.9 } = {}) {
  const w = 0.7 * s, h = 0.32 * s;
  stroke(q, [[x - w / 2, y], [x - w / 2, y - h]], brush(u, 'line', { tone, w: 0.25, seed: `${seed}-a` }));
  stroke(q, [[x + w / 2, y], [x + w / 2, y - h]], brush(u, 'line', { tone, w: 0.25, seed: `${seed}-b` }));
  wash(q, [[x - 0.08 * s, y], [x - 0.08 * s, y - h * 0.75], [x + 0.08 * s, y - h * 0.75], [x + 0.08 * s, y]], { tone: 0.8, soft: 0.8, mottle: 0.3, colour: INK.sumi, smooth: false });
  const roof = [[x - w * 0.68, y - h * 0.9], [x - w * 0.15, y - h * 1.95], [x + w * 0.2, y - h * 1.95], [x + w * 0.68, y - h * 0.9]];
  wash(q, roof, { tone: 0.45, soft: 1.2, mottle: 0.5, colour: INK.sumi, smooth: false });
  stroke(q, roof, brush(u, 'line', { tone, w: 0.35, seed: `${seed}-r`, dry: 0.5, hair: 1 }));
  for (let i = 0; i < 5; i++) stroke(q, [[x - w * 0.5 + i * w * 0.25, y - h * 1.8], [x - w * 0.62 + i * w * 0.3, y - h * 0.95]], brush(u, 'cun', { tone: 0.5, w: 0.25, seed: `${seed}-t${i}` }));
}

/** An arched footbridge from x0 to x1 over water at y. */
export function bridge(q, x0, x1, y, rise, { u = 10, seed = 'bridge', tone = 0.9 } = {}) {
  const arch = [], deck = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, x = lerp(x0, x1, t), k = Math.sin(t * Math.PI);
    arch.push([x, y - rise * k * 0.75]);
    deck.push([x, y - rise * (0.35 + 0.65 * k) - 0.9 * u]);
  }
  stroke(q, arch, brush(u, 'line', { tone, w: 0.4, seed: `${seed}-a` }));
  stroke(q, deck, brush(u, 'line', { tone, w: 0.3, seed: `${seed}-d` }));
  for (let i = 1; i < 8; i += 2) stroke(q, [deck[i], [deck[i][0], deck[i][1] - 1.4 * u]], brush(u, 'hair', { tone, w: 0.18, seed: `${seed}-p${i}` }));
  stroke(q, deck.map(([x, yy]) => [x, yy - 1.3 * u]), brush(u, 'hair', { tone: tone * 0.8, w: 0.16, seed: `${seed}-r` }));
}

/** Geese in a loose line, wings beating. */
export function geese(q, { x, y, n = 5, s, time = 0, dir = 1, seed = 'geese', u = 10, tone = 0.85 }) {
  const R = lcg(seed);
  for (let i = 0; i < n; i++) {
    const gx = x - dir * i * s * (1.6 + R() * 0.6), gy = y + i * s * (0.45 + R() * 0.3) * (i % 2 ? 1 : -0.4);
    const ph = Math.sin(time * 5.5 + i * 1.3), wy = s * 0.35 * ph;
    stroke(q, [[gx - s * 0.6, gy - wy * 0.6 - s * 0.1], [gx - s * 0.2, gy - wy * 0.2 - s * 0.1], [gx, gy]], brush(u, 'line', { tone, w: Math.max(0.16, (0.09 * s) / u), seed: `${seed}-a${i}`, taper: [0.3, 0.1] }));
    stroke(q, [[gx, gy], [gx + s * 0.25, gy - wy * 0.25 - s * 0.12], [gx + s * 0.65, gy - wy * 0.7 - s * 0.05]], brush(u, 'line', { tone, w: Math.max(0.16, (0.09 * s) / u), seed: `${seed}-b${i}`, taper: [0.1, 0.3] }));
    dots(q, [[gx + dir * s * 0.1, gy + s * 0.05, s * 0.09, 1, 0.6, 0]], { seed: `${seed}-d${i}` });
  }
}

/**
 * A crane in flight: a pale body ringed in fine line, black-tipped wings beating, a long neck
 * and trailing legs; the red crown goes on `red` if given.
 */
export function crane(q, x, y, s, { u = 10, seed = 'crane', time = 0, dir = 1, red = null, tone = 0.92, phase = 0 } = {}) {
  const d = dir, ph = Math.sin(time * 3.2 + phase), lift = ph * 0.32 * s;
  const R = lcg(seed);
  // body
  stroke(q, [[x - d * 0.22 * s, y + 0.02 * s], [x, y + 0.07 * s], [x + d * 0.2 * s, y + 0.02 * s]], brush(u, 'hair', { tone: 0.75, w: Math.max(0.12, (0.015 * s) / u), seed: `${seed}-bb` }));
  stroke(q, [[x - d * 0.22 * s, y], [x, y - 0.06 * s], [x + d * 0.2 * s, y - 0.01 * s]], brush(u, 'hair', { tone: 0.6, w: Math.max(0.1, (0.012 * s) / u), seed: `${seed}-bt` }));
  // neck and head
  const hx = x + d * 0.62 * s, hy = y - 0.05 * s;
  stroke(q, [[x + d * 0.18 * s, y], [x + d * 0.4 * s, y - 0.03 * s], [hx, hy]], brush(u, 'line', { tone, w: Math.max(0.2, (0.03 * s) / u), seed: `${seed}-n`, taper: [0.2, 0.1] }));
  stroke(q, [[hx, hy], [hx + d * 0.12 * s, hy + 0.02 * s]], brush(u, 'hair', { tone: 0.8, w: Math.max(0.1, (0.012 * s) / u), seed: `${seed}-bk` }));
  if (red) dots(red, [[hx - d * 0.01 * s, hy - 0.025 * s, 0.02 * s, 1, 1, 0]], { seed: `${seed}-r`, colour: INK.shu, tone: 0.9, wet: 0.2 });
  // legs
  stroke(q, [[x - d * 0.2 * s, y + 0.02 * s], [x - d * 0.62 * s, y + 0.08 * s]], brush(u, 'hair', { tone: 0.8, w: Math.max(0.1, (0.012 * s) / u), seed: `${seed}-lg` }));
  stroke(q, [[x - d * 0.2 * s, y + 0.03 * s], [x - d * 0.6 * s, y + 0.12 * s]], brush(u, 'hair', { tone: 0.7, w: Math.max(0.1, (0.011 * s) / u), seed: `${seed}-lg2` }));
  // wings: a fine leading edge and black primaries at the tips
  for (const [k, side] of [[0, -1], [1, 1]].entries()) {
    const near = side > 0, span = 0.75 * s * (near ? 1 : 0.8);
    const ox = x + d * 0.04 * s, oy = y - 0.03 * s;
    const tipX = ox - d * 0.15 * s, tipY = oy - lift * (near ? 1 : 0.85) - (near ? 0 : 0.05 * s) - span * 0.2;
    const mid = [lerp(ox, tipX, 0.5) + d * 0.05 * s, lerp(oy, tipY, 0.5) - 0.06 * s];
    const end = [tipX - d * 0.35 * s, tipY - span * 0.45 * Math.sign(lift + 0.05 * s)];
    stroke(q, [[ox, oy], mid, end], brush(u, 'hair', { tone: 0.8, w: Math.max(0.12, (0.014 * s) / u), seed: `${seed}-w${k}` }));
    for (let j = 0; j < 5; j++) {
      const t = 0.55 + j * 0.1, px = lerp(mid[0], end[0], t), py = lerp(mid[1], end[1], t);
      stroke(q, [[px, py, 1], [px - d * 0.1 * s, py + 0.1 * s + (R() - 0.5) * 0.03 * s, 0.4]], { w: Math.max(0.3 * u, 0.05 * s), tone: near ? 0.92 : 0.6, wet: 0.3, dry: 0.7, hair: 1, taper: [0.1, 0.6], blunt: 0.6, seed: `${seed}-p${k}-${j}` });
    }
  }
}

/** The enso: one circle in one breath, heavy where the brush lands, dry where it lifts. */
export function enso(q, cx, cy, r, { u = 10, seed = 'enso', a0 = -2.2, sweep = 0.94, w = 2.4, tone = 0.95 } = {}) {
  const R = lcg(seed);
  const pts = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * TAU * sweep;
    const rr = r * (1 + 0.025 * Math.sin(t * 5 + R()) + 0.02 * t);
    const p = t < 0.06 ? 1.25 - t * 2 : 1.05 - 0.35 * Math.sin(t * Math.PI * 0.9) + 0.15 * Math.sin(t * 9);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, p]);
  }
  stroke(q, pts, { w: w * u, tone, wet: 0.45, dry: 0.62, hair: 1, spent: 0.35, taper: [0.03, 0.14], blunt: 0.9, rough: 0.16, seed, streak: 0.5 });
}

/** The sun in cinnabar: a soft disc on its own pass (`red`). */
export function sun(red, cx, cy, r, { tone = 0.7 } = {}) {
  const pts = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  wash(red, pts, { tone, soft: Math.max(1.5, r * 0.06), mottle: 0.35, colour: INK.shu, rim: 0.3, rimW: Math.max(2, r * 0.08) });
}

/** A moon left as paper, shown by a pale wash of cloud round it. */
export function moon(q, cx, cy, r, { reach = 4, tone = 0.35, u = 10 } = {}) {
  const R2 = r * reach, p = new Path2D();
  p.arc(cx, cy, R2, 0, TAU); p.moveTo(cx + r, cy); p.arc(cx, cy, r, 0, TAU, true);
  wash(q, p, { tone, round: [cx, cy, r, R2], a: [1, 0], soft: 2, mottle: 0.35, bbox: [cx - R2, cy - R2, cx + R2, cy + R2], from: [cx, cy] });
  void u;
}
