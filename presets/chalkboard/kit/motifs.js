/**
 * chalkboard motifs: what a teacher draws on a board, as marks for the chalk.
 *
 * A mark is one stroke of chalk: {pts, colour, w, kind, press, speed}. Drawings return lists
 * of marks in the order a hand draws them (outline first, then the inside, labels last), and
 * `draw(q, marks)` gives them their times on a sequence from chalk.js. Everything is in board
 * units (about a millimetre), y down, and wobbles a little the same way on every frame.
 *
 * - Board furniture: `frameBox()` (a box drawn in one go), `underline()` (straight, double or
 *   wavy), `strike()`, `ring()` round a word, `arrow()` straight or bent, `tick()`, `cross()`.
 * - Diagrams: `numberLine()` with `jump()`s, `axes()` and `point()` for graphs.
 * - Icons for steps and notes (`icon(name, cx, cy, size)`): thermometer, drop, snowflake, sun,
 *   cloud, bulb, cube, molecule, fish, house, tree, fir, person, clock, magnifier, book, flask,
 *   globe, heart, star, question, exclamation, wave, scale, check, cross, arrow.
 * - Figures that move, drawn on eights: `skater()`, `fish()`, `snowflake()`.
 */
import { hash } from './hand.js';
import { curve, arcPts, handLine, head, loop as loopPts } from './chalk.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** A mark. */
export const mark = (pts, o = {}) => ({ pts, ...o });

/**
 * Gives marks their times on a sequence `q`: `speed` units a second, `gap` before each mark.
 * A mark's own colour, width, pressure and duration win; its own speed and gap apply only
 * when the call gives none (so a caller can hurry a whole drawing).
 */
export function draw(q, marks, opts = {}) {
  const { colour = 'white', w = 4.6, speed = 950, gap = 0.05, kind = 'line', press = 0.95 } = opts;
  const out = [];
  for (const m of marks) {
    out.push(q.stroke(m.pts, {
      w: m.w ?? w, colour: m.colour ?? colour,
      speed: opts.speed !== undefined ? speed : m.speed ?? speed, gap: opts.gap !== undefined ? gap : m.gap ?? gap,
      kind: m.kind ?? kind, press: m.press ?? press, dur: m.dur ?? null, skip: m.skip, specks: m.specks,
    }));
  }
  return out;
}

/** Like draw(), but the marks take `seconds` together, each its share by length. */
export function drawIn(q, marks, seconds, opts = {}) {
  const len = m => { let l = 0; for (let i = 1; i < m.pts.length; i++) l += Math.hypot(m.pts[i][0] - m.pts[i - 1][0], m.pts[i][1] - m.pts[i - 1][1]); return l; };
  const L = marks.map(len), total = L.reduce((a, b) => a + b, 0) || 1;
  const gap = Math.min(0.04, (seconds * 0.2) / Math.max(1, marks.length)), ink = seconds - gap * marks.length;
  return draw(q, marks.map((m, i) => ({ ...m, dur: Math.max(0.03, (ink * L[i]) / total) })), { ...opts, gap });
}

/** Marks as strokes drawn whole (for figures redrawn on eights): no times needed. */
export function whole(marks, { colour = 'white', w = 4.6, press = 0.95, seed = 'pose' } = {}) {
  return marks.map((m, i) => ({ pts: m.pts, w: m.w ?? w, ch: m.colour ?? colour, kind: m.kind ?? 'line', press: m.press ?? press, seed: hash(seed, i), specks: 0 }));
}

// ---------------------------------------------------------------- shapes

/** A wobbly ellipse from angle `a0` round `sweep` radians (clockwise on screen). */
export function ellipse(cx, cy, rx, ry, { a0 = -Math.PI * 0.6, sweep = TAU * 1.04, wob = 0.03, seed = 'e' } = {}) {
  const n = Math.max(16, Math.ceil(Math.abs(sweep) * Math.max(rx, ry) / 9)), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + sweep * t, k = 1 + wob * Math.sin(t * 5.3 + hash(seed) * 6) + wob * 0.6 * Math.sin(t * 11.7 + hash(seed, 2) * 6);
    out.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]);
  }
  return out;
}

/** A box drawn in one go from its top left corner, the corners a little round, the end overshooting. */
export function frameBox(x, y, w, h, { seed = 'box', round = 0.04 } = {}) {
  const r = Math.min(w, h) * round, j = (k) => (hash(seed, k) - 0.5) * Math.min(w, h) * 0.02;
  const P = [
    [x + r, y + j(1)], [x + w - r, y + j(2)], [x + w + j(3), y + r], [x + w + j(4), y + h - r],
    [x + w - r, y + h + j(5)], [x + r, y + h + j(6)], [x + j(7), y + h - r], [x + j(8), y + r], [x + r * 1.8, y - r * 0.2 + j(9)],
  ];
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const seg = handLine(P[i], P[i + 1], { seed: `${seed}${i}`, bow: 0.006, wob: 0.8 });
    out.push(...(i ? seg.slice(1) : seg));
  }
  return out;
}

/** An underline beneath a box {x, w, baseline}: 'straight', 'double' or 'wavy'. Returns marks. */
export function underline(b, { style = 'straight', colour = 'yellow', w = 4.4, drop = null, seed = 'ul', reach = 0.04 } = {}) {
  const size = b.size ?? 30, y0 = (b.baseline ?? b.y + b.h) + (drop ?? size * 0.32);
  const x0 = b.x - b.w * reach, x1 = b.x + b.w * (1 + reach);
  const y1 = y0 + (b.end !== undefined && b.baseline !== undefined ? b.end - b.baseline : 0);
  if (style === 'wavy') {
    const n = Math.max(3, Math.round((x1 - x0) / (size * 0.55))), pts = [];
    for (let i = 0; i <= n * 8; i++) {
      const t = i / (n * 8), x = lerp(x0, x1, t);
      pts.push([x, lerp(y0, y1, t) + Math.sin(t * n * TAU) * size * 0.1]);
    }
    return [mark(pts, { colour, w, speed: 1100 })];
  }
  const a = mark(handLine([x0, y0], [x1, y1 - 2], { seed }), { colour, w, speed: 2600 });
  if (style !== 'double') return [a];
  const g = size * 0.2;
  return [a, mark(handLine([x0 + size * 0.15, y0 + g], [x1 - size * 0.1, y1 + g - 1], { seed: `${seed}2` }), { colour, w: w * 0.9, speed: 2600 })];
}

/** A line struck through a box, a little rising. */
export function strike(b, { colour = 'pink', w = 5, seed = 'st' } = {}) {
  const y = b.y + b.h * 0.52;
  return [mark(handLine([b.x - 14, y + b.h * 0.06], [b.x + b.w + 14, y - b.h * 0.08], { seed, bow: 0.004 }), { colour, w, speed: 2000, kind: 'line', press: 1 })];
}

/** A loop round a box. */
export function ring(b, { colour = 'yellow', w = 4.4, seed = 'ring', pad = 0.12 } = {}) {
  return [mark(loopPts(b.x, b.y, b.w, b.h, { seed, pad }), { colour, w, speed: 1500 })];
}

/** An arrow from a to b, bent by `bend` (fraction of its length, + to the left), head at b. */
export function arrow(a, b, { bend = 0.12, size = null, colour = 'white', w = 4.4, seed = 'ar' } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const m = [(a[0] + b[0]) / 2 + nx * bend * L, (a[1] + b[1]) / 2 + ny * bend * L];
  const shaft = bend ? curve([a, m, b], 10) : handLine(a, b, { seed });
  const e = shaft[shaft.length - 1], d = shaft[Math.max(0, shaft.length - 4)];
  const dir = Math.atan2(e[1] - d[1], e[0] - d[0]);
  return [mark(shaft, { colour, w, speed: 1300 }), mark(head(e, dir, size ?? Math.min(34, 12 + L * 0.08), 0.5), { colour, w, speed: 900 })];
}

export const tick = (cx, cy, s, o = {}) => [mark([[cx - s * 0.45, cy - s * 0.02], [cx - s * 0.12, cy + s * 0.38], [cx + s * 0.5, cy - s * 0.5]], { speed: 900, ...o })];
export const cross = (cx, cy, s, o = {}) => [
  mark(handLine([cx - s * 0.45, cy - s * 0.45], [cx + s * 0.45, cy + s * 0.45], { seed: 'x1' }), { speed: 1300, ...o }),
  mark(handLine([cx + s * 0.45, cy - s * 0.45], [cx - s * 0.45, cy + s * 0.45], { seed: 'x2' }), { speed: 1300, ...o }),
];

// ---------------------------------------------------------------- diagrams

/**
 * A number line from x0 to x1 at y with `n` steps of `step`, labelled every `label` steps.
 * Returns {marks, at(v) → x, ticks: [{x, v}]}.
 */
export function numberLine(x0, x1, y, { n = 10, max = 10, label = 1, tickH = 16, colour = 'white', w = 4.2 } = {}) {
  const X = v => lerp(x0, x1, v / max);
  const marks = [mark(handLine([x0 - 20, y], [x1 + 40, y], { seed: 'nl', bow: 0.002 }), { colour, w, speed: 2200 })];
  marks.push(mark(head([x1 + 44, y], 0, 20, 0.5), { colour, w, speed: 700 }));
  const ticks = [];
  for (let i = 0; i <= n; i++) {
    const v = (max / n) * i, x = X(v), big = i % label === 0;
    ticks.push({ x, v, big });
    marks.push(mark([[x, y - tickH * (big ? 1 : 0.55)], [x, y + tickH * (big ? 1 : 0.55)]], { colour, w: w * 0.9, speed: 500, gap: 0.015 }));
  }
  return { marks, at: X, ticks };
}

/** A jump arc over the number line from xa to xb, its top `h` above y; head at the end. */
export function jump(xa, xb, y, h, { colour = 'yellow', w = 4.2 } = {}) {
  const pts = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push([lerp(xa, xb, t), y - 6 - Math.sin(Math.PI * t) * h]); }
  const e = pts[pts.length - 1], d = pts[pts.length - 3];
  return [mark(pts, { colour, w, speed: 1500 }), mark(head(e, Math.atan2(e[1] - d[1], e[0] - d[0]), Math.min(18, h * 0.5), 0.55), { colour, w, speed: 600, gap: 0.01 })];
}

/** Graph axes ruled at origin (x0, y0) to (x1, y1) with ticks: {marks, X(v), Y(v)}. */
export function axes(x0, y0, x1, y1, { xmin = 0, xmax = 1, ymin = 0, ymax = 1, xticks = 5, yticks = 4, colour = 'white', w = 4 } = {}) {
  const X = v => lerp(x0, x1, (v - xmin) / (xmax - xmin)), Y = v => lerp(y0, y1, (v - ymin) / (ymax - ymin));
  const marks = [
    mark([[x0, y0 + 14], [x0, y1 - 40]], { colour, w, kind: 'ruler', speed: 900, press: 1 }),
    mark(head([x0, y1 - 46], -Math.PI / 2, 22, 0.5), { colour, w, speed: 600 }),
    mark([[x0 - 14, y0], [x1 + 40, y0]], { colour, w, kind: 'ruler', speed: 1100, press: 1 }),
    mark(head([x1 + 46, y0], 0, 22, 0.5), { colour, w, speed: 600 }),
  ];
  for (let i = 1; i <= xticks; i++) { const x = lerp(x0, x1, i / xticks); marks.push(mark([[x, y0 - 10], [x, y0 + 10]], { colour, w: w * 0.85, speed: 400, gap: 0.01 })); }
  for (let i = 1; i <= yticks; i++) { const y = lerp(y0, y1, i / yticks); marks.push(mark([[x0 - 10, y], [x0 + 10, y]], { colour, w: w * 0.85, speed: 400, gap: 0.01 })); }
  return { marks, X, Y };
}

/** A small cross at a data point. */
export const point = (x, y, s = 9, o = {}) => [
  mark([[x - s, y - s], [x + s, y + s]], { speed: 500, gap: 0.04, ...o }),
  mark([[x + s, y - s], [x - s, y + s]], { speed: 500, gap: 0.02, ...o }),
];

// ---------------------------------------------------------------- icons

const at = (cx, cy, s) => (x, y) => [cx + x * s, cy + y * s];

/** An icon centred at (cx, cy), `s` its height. Names in the file header; unknown names draw a star. */
export function icon(name, cx, cy, s, { level = 0.6, colour = 'white', accent = 'yellow', seed = name } = {}) {
  const P = at(cx, cy, s), L = (a, b, o = {}) => mark(handLine(P(...a), P(...b), { seed: `${seed}${a}${b}` }), o);
  const C = (pts, o = {}) => mark(curve(pts.map(q => P(...q)), 8), o);
  const E = (x, y, rx, ry, o = {}) => mark(ellipse(...P(x, y), rx * s, ry * s, { seed: `${seed}${x}${y}` }), o);
  switch (name) {
    case 'thermometer': {
      const top = -0.42, bot = 0.24, lv = lerp(bot, top + 0.06, Math.max(0, Math.min(1, level)));
      return [
        mark([...arcPts(...P(0, top), 0.07 * s, 0.07 * s, Math.PI, TAU), P(0.07, bot)], {}),
        mark([P(-0.07, top), P(-0.07, bot)], {}),
        E(0, 0.34, 0.13, 0.13),
        mark(ellipse(...P(0, 0.34), 0.07 * s, 0.07 * s, { seed: 'tb' }), { colour: 'pink', kind: 'side', w: 0.12 * s, press: 0.75 }),
        mark([P(0, 0.3), P(0, lv)], { colour: 'pink', w: Math.max(5, 0.06 * s), press: 1 }),
        ...[0, 1, 2, 3].map(i => L([0.12, lerp(top + 0.08, bot - 0.04, i / 3)], [0.22, lerp(top + 0.08, bot - 0.04, i / 3)], { w: 3.4, speed: 400 })),
      ];
    }
    case 'drop':
      return [C([[0, -0.5], [-0.16, -0.18], [-0.3, 0.12], [-0.22, 0.38], [0, 0.48], [0.22, 0.38], [0.3, 0.12], [0.16, -0.18], [0, -0.5]], { colour: 'blue' }),
        C([[-0.14, 0.12], [-0.12, 0.28], [-0.02, 0.36]], { colour: 'blue', w: 3.4 })];
    case 'snowflake': return snowflake(cx, cy, s * 0.5, { colour: colour === 'white' ? 'blue' : colour, seed });
    case 'sun': {
      const out = [E(0, 0, 0.24, 0.24, { colour: accent })];
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; out.push(L([Math.cos(a) * 0.34, Math.sin(a) * 0.34], [Math.cos(a) * 0.5, Math.sin(a) * 0.5], { colour: accent, speed: 600 })); }
      return out;
    }
    case 'cloud':
      return [C([[-0.48, 0.18], [-0.5, 0.0], [-0.34, -0.12], [-0.22, -0.3], [0.02, -0.36], [0.2, -0.22], [0.36, -0.24], [0.5, -0.06], [0.46, 0.18], [-0.48, 0.18]])];
    case 'bulb':
      return [C([[-0.12, 0.2], [-0.18, 0.04], [-0.28, -0.12], [-0.26, -0.34], [0, -0.48], [0.26, -0.34], [0.28, -0.12], [0.18, 0.04], [0.12, 0.2]]),
        L([-0.12, 0.26], [0.12, 0.26]), L([-0.1, 0.34], [0.1, 0.34]), L([-0.06, 0.42], [0.06, 0.42]),
        ...[-0.9, -0.5, 0, 0.5, 0.9].map(k => L([Math.sin(k) * 0.4, -0.22 - Math.cos(k) * 0.4], [Math.sin(k) * 0.52, -0.22 - Math.cos(k) * 0.52], { colour: accent, speed: 500 }))];
    case 'cube':
      return [mark([P(-0.32, -0.1), P(0.12, -0.1), P(0.12, 0.38), P(-0.32, 0.38), P(-0.32, -0.1)], { colour: 'blue' }),
        mark([P(-0.32, -0.1), P(-0.12, -0.3), P(0.32, -0.3), P(0.12, -0.1)], { colour: 'blue' }),
        mark([P(0.32, -0.3), P(0.32, 0.18), P(0.12, 0.38)], { colour: 'blue' }),
        L([-0.2, 0.02], [-0.06, 0.02], { colour: 'white', w: 3.2, speed: 400 })];
    case 'molecule': {
      const a = (104.5 / 2) * Math.PI / 180, r = 0.36;
      return [E(0, -0.04, 0.2, 0.2, { colour: 'pink' }),
        L([-Math.sin(a) * 0.2, -0.04 + Math.cos(a) * 0.2], [-Math.sin(a) * r, -0.04 + Math.cos(a) * r]),
        L([Math.sin(a) * 0.2, -0.04 + Math.cos(a) * 0.2], [Math.sin(a) * r, -0.04 + Math.cos(a) * r]),
        E(-Math.sin(a) * (r + 0.1), -0.04 + Math.cos(a) * (r + 0.1), 0.1, 0.1),
        E(Math.sin(a) * (r + 0.1), -0.04 + Math.cos(a) * (r + 0.1), 0.1, 0.1)];
    }
    case 'fish': return fish(cx, cy, s * 0.9, { colour: colour === 'white' ? 'blue' : colour });
    case 'house':
      return [mark([P(-0.36, -0.02), P(0, -0.42), P(0.36, -0.02)], {}), mark([P(-0.28, -0.08), P(-0.28, 0.42), P(0.28, 0.42), P(0.28, -0.08)], {}),
        mark([P(-0.08, 0.42), P(-0.08, 0.16), P(0.08, 0.16), P(0.08, 0.42)], { colour: accent }), mark([P(0.12, -0.02), P(0.22, -0.02), P(0.22, 0.08), P(0.12, 0.08), P(0.12, -0.02)], { w: 3.4 })];
    case 'tree':
      return [mark([P(0, 0.48), P(0, -0.02)], {}), C([[-0.1, 0.0], [-0.34, -0.06], [-0.38, -0.26], [-0.22, -0.44], [0, -0.48], [0.22, -0.42], [0.38, -0.24], [0.32, -0.04], [0.1, 0.0]])];
    case 'fir': return fir(cx, cy + s * 0.5, s);
    case 'person': return person(cx, cy + s * 0.5, s, {});
    case 'clock': {
      const out = [E(0, 0, 0.42, 0.42)];
      for (let i = 0; i < 12; i += 3) { const a = (i / 12) * TAU; out.push(L([Math.sin(a) * 0.32, -Math.cos(a) * 0.32], [Math.sin(a) * 0.38, -Math.cos(a) * 0.38], { w: 3.4, speed: 400 })); }
      out.push(L([0, 0], [0, -0.28], { colour: accent }), L([0, 0], [0.2, 0.06], { colour: accent }));
      return out;
    }
    case 'magnifier': return [E(-0.08, -0.08, 0.3, 0.3), L([0.14, 0.14], [0.42, 0.44], { w: 7 })];
    case 'book':
      return [C([[0, -0.3], [-0.22, -0.4], [-0.46, -0.34]]), mark([P(-0.46, -0.34), P(-0.46, 0.3)], {}), C([[-0.46, 0.3], [-0.22, 0.24], [0, 0.34]]),
        C([[0, -0.3], [0.22, -0.4], [0.46, -0.34]]), mark([P(0.46, -0.34), P(0.46, 0.3)], {}), C([[0.46, 0.3], [0.22, 0.24], [0, 0.34]]), mark([P(0, -0.3), P(0, 0.34)], {})];
    case 'flask':
      return [mark([P(-0.08, -0.46), P(-0.08, -0.14), P(-0.36, 0.38), P(0.36, 0.38), P(0.08, -0.14), P(0.08, -0.46)], {}),
        L([-0.2, 0.12], [0.2, 0.12], { colour: 'blue' }), mark([P(-0.12, -0.46), P(0.12, -0.46)], { w: 3.4 })];
    case 'globe':
      return [E(0, 0, 0.42, 0.42), mark(ellipse(...P(0, 0), 0.16 * s, 0.42 * s, { seed: 'gm' }), { w: 3.4 }), L([-0.42, 0], [0.42, 0], { w: 3.4 }),
        C([[-0.36, -0.2], [0, -0.24], [0.36, -0.2]], { w: 3.4 }), C([[-0.36, 0.2], [0, 0.24], [0.36, 0.2]], { w: 3.4 })];
    case 'heart': return [C([[0, 0.4], [-0.3, 0.12], [-0.42, -0.14], [-0.24, -0.36], [0, -0.2], [0.24, -0.36], [0.42, -0.14], [0.3, 0.12], [0, 0.4]], { colour: 'pink' })];
    case 'star': {
      const pts = [];
      for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; pts.push(P(Math.cos(a) * 0.46, Math.sin(a) * 0.46 + 0.04)); }
      return [mark(pts, { colour: accent })];
    }
    case 'question':
      return [C([[-0.2, -0.24], [-0.12, -0.42], [0.06, -0.46], [0.22, -0.34], [0.2, -0.14], [0, 0.0], [0, 0.18]], { colour: accent }), mark([P(-0.01, 0.38), P(0.02, 0.36)], { colour: accent, w: 7 })];
    case 'exclamation': return [L([0, -0.46], [0, 0.16], { colour: accent, w: 7 }), mark([P(-0.01, 0.36), P(0.02, 0.34)], { colour: accent, w: 8 })];
    case 'wave': {
      const out = [];
      for (let r = 0; r < 3; r++) { const pts = []; for (let i = 0; i <= 32; i++) { const t = i / 32; pts.push(P(-0.48 + t * 0.96, -0.22 + r * 0.22 + Math.sin(t * TAU * 2) * 0.05)); } out.push(mark(pts, { colour: 'blue' })); }
      return out;
    }
    case 'scale':
      return [L([0, -0.42], [0, 0.4]), L([-0.3, 0.4], [0.3, 0.4]), L([-0.42, -0.3], [0.42, -0.3]),
        L([-0.42, -0.3], [-0.52, -0.02], { w: 3.4 }), L([-0.42, -0.3], [-0.32, -0.02], { w: 3.4 }), C([[-0.56, -0.02], [-0.42, 0.08], [-0.28, -0.02]]),
        L([0.42, -0.3], [0.32, -0.02], { w: 3.4 }), L([0.42, -0.3], [0.52, -0.02], { w: 3.4 }), C([[0.28, -0.02], [0.42, 0.08], [0.56, -0.02]])];
    case 'check': return tick(cx, cy, s * 0.8, { colour: accent });
    case 'cross': return cross(cx, cy, s * 0.7, { colour: 'pink' });
    case 'arrow': return arrow(P(-0.42, 0.1), P(0.44, -0.04), { bend: 0.15 });
    default: return icon('star', cx, cy, s, { accent });
  }
}

// ---------------------------------------------------------------- figures

/** A six-armed snowflake. */
export function snowflake(cx, cy, r, { colour = 'white', w = 3.4, rot = 0, seed = 'sf' } = {}) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI) / 3;
    out.push(mark([[cx - Math.cos(a) * r, cy - Math.sin(a) * r], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], { colour, w, speed: 500, gap: 0.02 }));
  }
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3, tx = cx + Math.cos(a) * r * 0.62, ty = cy + Math.sin(a) * r * 0.62, b = r * 0.26;
    out.push(mark([[tx + Math.cos(a + 2.4) * b, ty + Math.sin(a + 2.4) * b], [tx, ty], [tx + Math.cos(a - 2.4) * b, ty + Math.sin(a - 2.4) * b]], { colour, w: w * 0.85, speed: 400, gap: 0.01 }));
  }
  return out;
}

/** A fish facing `dir` (1 right, -1 left), its tail swinging with `phase`. */
export function fish(cx, cy, s, { dir = 1, phase = 0, colour = 'blue', w = 4 } = {}) {
  const sw = Math.sin(phase) * 0.08, X = x => cx + x * s * dir, Y = y => cy + y * s;
  const body = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * TAU, bend = sw * Math.cos(a) * 0.5;
    body.push([X(Math.cos(a) * 0.42), Y(Math.sin(a) * 0.2 + bend * (Math.cos(a) < 0 ? -Math.cos(a) : 0))]);
  }
  const tx = -.42, ty = -sw * .5;
  return [
    mark(body, { colour, w }),
    mark(curve([[X(-.24),Y(-.16)],[X(-.29),Y(-.35)],[X(.05),Y(-.20)]], 7), {colour,w:w*.8}),
    mark([[X(-.17),Y(-.04)],[X(-.27),Y(.066)],[X(-.18),Y(.11)]], {colour,w:w*.71}),
    mark([[X(tx), Y(ty)], [X(tx - 0.24), Y(ty - 0.18 + sw)], [X(tx - 0.22), Y(ty + 0.18 + sw)], [X(tx), Y(ty)]], { colour, w }),
    mark([[X(0.22), Y(-0.06)], [X(0.24), Y(-0.07)]], { colour, w: w * 1.4 }),
    mark(curve([[X(-0.02), Y(-0.18)], [X(0.04), Y(-0.02)], [X(-0.02), Y(0.16)]], 6), { colour, w: w * 0.8 }),
  ];
}

/** A fir tree standing at (x, y) (its foot), `h` tall: a zigzag of branches and a trunk. */
export function fir(x, y, h, { colour = 'white', w = 4.2, seed = 'fir' } = {}) {
  const half = h * 0.32, tiers = 4, pts = [[x, y - h]];
  for (let i = 1; i <= tiers; i++) {
    const t = i / tiers, yy = y - h + h * 0.82 * t, ww = half * t * (1 + (hash(seed, i) - 0.5) * 0.15);
    pts.push([x + ww, yy], [x + ww * 0.35, yy - h * 0.06]);
  }
  const shade = [];
  for(let i=1;i<=tiers;i++) {
    const yy = y-h+h*.82*i/tiers;
    shade.push(mark([[x-half*.72*i/tiers,yy-.07*h],[x,yy-.112*h]],{colour, w:w*1.52, press:.54,kind:'side'}));
  }
  const right = pts.slice(0, -1), left = right.map(([px, py]) => [2 * x - px, py]).reverse();
  return [...shade, mark([...right, [x + half * 0.95, y - h * 0.18], [x - half * 0.95, y - h * 0.18], ...left.slice(1)], { colour, w }), mark([[x, y - h * 0.18], [x, y]], { colour, w })];
}

/** A bare winter tree at (x, y), `h` tall. */
export function bareTree(x, y, h, { colour = 'white', w = 4.2, seed = 'bt' } = {}) {
  const out = [mark(curve([[x - 3, y], [x, y - h * 0.5], [x + 4, y - h]], 6), { colour, w: w * 1.2 })];
  for (let i = 0; i < 5; i++) {
    const t = 0.35 + i * 0.13, side = i % 2 ? 1 : -1, by = y - h * t, len = h * (0.36 - i * 0.04);
    const end = [x + side * len * 0.8, by - len * 0.6];
    out.push(mark(curve([[x, by], [x + side * len * 0.4, by - len * 0.15], end], 6), { colour, w: w * 0.85 }));
    out.push(mark([[lerp(x, end[0], 0.6), lerp(by, end[1], 0.6)], [lerp(x, end[0], 0.6) + side * len * 0.2, lerp(by, end[1], 0.6) - len * 0.32]], { colour, w: w * 0.7 }));
  }
  return out;
}

/** A house standing at (x, y) (bottom left), w × h, with a roof `roof` high. */
export function house(x, y, w, h, { roof = 0.6, colour = 'white', lw = 4.2, windows = 2, door = true, seed = 'h' } = {}) {
  const r = w * roof, out = [mark([[x - w * 0.08, y - h], [x + w / 2, y - h - r], [x + w * 1.08, y - h]], { colour, w: lw })];
  out.push(mark([[x, y - h + 4], [x, y], [x + w, y], [x + w, y - h + 4]], { colour, w: lw }));
  for (let i = 0; i < windows; i++) {
    const wx = x + w * (windows === 1 ? 0.6 : 0.18 + i * 0.46), wy = y - h * 0.78, ws = Math.min(w, h) * 0.22;
    out.push(mark([[wx, wy], [wx + ws, wy], [wx + ws, wy + ws], [wx, wy + ws], [wx, wy]], { colour: 'yellow', w: lw * 0.8, speed: 600 }));
  }
  if (door) { const dx = x + w * 0.2, dw = w * 0.2; out.push(mark([[dx, y], [dx, y - h * 0.42], [dx + dw, y - h * 0.42], [dx + dw, y]], { colour, w: lw * 0.85 })); }
  return out;
}

/** A church at (x, y) (bottom left of the nave): nave, tower with a pointed spire and a cross. */
export function church(x, y, w, h, { colour = 'white', lw = 4.2 } = {}) {
  const tw = w * 0.34, tx = x + w, th = h * 2.1;
  return [
    mark([[x, y - h], [x + w * 0.5, y - h * 1.5], [tx, y - h]], { colour, w: lw }),
    mark([[x, y - h + 4], [x, y], [tx, y]], { colour, w: lw }),
    mark([[tx, y], [tx, y - th], [tx + tw, y - th], [tx + tw, y]], { colour, w: lw }),
    mark([[tx - 4, y - th], [tx + tw / 2, y - th - h * 1.1], [tx + tw + 4, y - th]], { colour, w: lw }),
    mark([[tx + tw / 2, y - th - h * 1.1], [tx + tw / 2, y - th - h * 1.4]], { colour: 'yellow', w: lw * 0.85, speed: 500 }),
    mark([[tx + tw / 2 - 10, y - th - h * 1.3], [tx + tw / 2 + 10, y - th - h * 1.3]], { colour: 'yellow', w: lw * 0.85, speed: 500 }),
    mark(arcPts(tx + tw / 2, y - th * 0.7, tw * 0.22, tw * 0.22, Math.PI, TAU), { colour: 'yellow', w: lw * 0.8 }),
    mark([[x + w * 0.4, y], [x + w * 0.4, y - h * 0.5], [x + w * 0.6, y - h * 0.5], [x + w * 0.6, y]], { colour, w: lw * 0.85 }),
  ];
}

/**
 * A person standing at (x, y) (between the feet), `h` tall, as a teacher draws one: a round
 * head, a coat, arms and legs. `pose` {arm: raise of the right arm 0…1, walk: phase} and
 * `dir` (1 facing right).
 */
export function person(x, y, h, { pose = {}, dir = 1, colour = 'white', w = 4.2, coat = 'white', hat = null } = {}) {
  const s = h / 100, X = v => x + v * s * dir, Y = v => y - v * s;
  const ph = pose.walk ?? null, sw = ph === null ? 0 : Math.sin(ph) * 14;
  const out = [mark(ellipse(X(0), Y(88), 9 * s, 10 * s, { seed: 'ph' }), { colour, w })];
  out.push(mark([[X(-4), Y(77)], [X(-15), Y(36)], [X(15), Y(36)], [X(4), Y(77)]], { colour: coat, w }));
  const raise = pose.arm ?? 0;
  out.push(mark([[X(5), Y(72)], [X(20 + raise * 6), Y(56 + raise * 40)], [X(24 + raise * 8), Y(46 + raise * 52)]], { colour, w }));
  out.push(mark([[X(-5), Y(72)], [X(-18 - sw * 0.4), Y(56)], [X(-20 - sw * 0.5), Y(44)]], { colour, w }));
  out.push(mark([[X(-6), Y(36)], [X(-6 - sw), Y(0)], [X(-6 - sw + 8), Y(0)]], { colour, w }));
  out.push(mark([[X(6), Y(36)], [X(6 + sw), Y(0)], [X(6 + sw + 8), Y(0)]], { colour, w }));
  if (hat) out.push(mark([[X(-10), Y(94)], [X(0), Y(106)], [X(10), Y(94)]], { colour: hat, w }));
  return out;
}

/**
 * An ice skater gliding right at (x, y) (the ice under her blades), `h` tall, in a stride at
 * `phase` (radians): body leaning in, arms out, the pushing leg sweeping back, a scarf that
 * trails. Drawn whole each pose (on eights).
 */
export function skater(x, y, h, { phase = 0, dir = 1, colour = 'white', scarf = 'pink', w = 4.4 } = {}) {
  const s = h / 100, X = v => x + v * s * dir, Y = v => y - v * s;
  const push = (Math.sin(phase) + 1) / 2, lean = 8 + 4 * push;
  const hip = [X(2), Y(46 + 2 * push)], neck = [X(2 + lean), Y(80)], headC = [X(5 + lean * 1.2), Y(90)];
  const out = [mark(ellipse(...headC, 8.5 * s, 9.5 * s, { seed: 'sk' }), { colour, w })];
  // the bobble hat
  out.push(mark([[headC[0] - 9 * s * dir, headC[1] - 5 * s], [headC[0] + 1 * s * dir, headC[1] - 16 * s], [headC[0] + 9 * s * dir, headC[1] - 6 * s]], { colour: scarf, w }));
  out.push(mark(ellipse(headC[0] + 1 * s * dir, headC[1] - 19 * s, 3 * s, 3 * s, { seed: 'bob' }), { colour: scarf, w }));
  // coat: a short leaning trapezoid
  out.push(mark([neck, [X(-12 + lean * 0.3), Y(40)], [X(16 + lean * 0.4), Y(42)], [X(6 + lean), Y(80)]], { colour, w }));
  // arms out for balance
  out.push(mark([[X(4 + lean), Y(74)], [X(26 + lean), Y(70 - 6 * push)], [X(40 + lean), Y(74 - 10 * push)]], { colour, w }));
  out.push(mark([[X(lean), Y(74)], [X(-18 + lean * 0.5), Y(66 + 4 * push)], [X(-32), Y(70 + 6 * push)]], { colour, w }));
  // the gliding leg, bent, and the pushing leg sweeping back
  const glideFoot = [X(10), Y(2)], pushFoot = [X(-14 - 30 * push), Y(6 + 10 * push)];
  out.push(mark([hip, [X(12), Y(24)], glideFoot], { colour, w }));
  out.push(mark([[X(-2), Y(44)], [X(-8 - 14 * push), Y(24 + 4 * push)], pushFoot], { colour, w }));
  // skates: blades under the boots
  out.push(mark([[glideFoot[0] - 10 * s * dir, y - 1], [glideFoot[0] + 14 * s * dir, y - 1], [glideFoot[0] + 17 * s * dir, y - 5 * s]], { colour: 'blue', w: w * 0.8 }));
  const pa = Math.atan2(pushFoot[1] - (y - 24 * s), pushFoot[0] - X(-8 - 14 * push)) * 0 + (dir > 0 ? -0.25 * push : 0.25 * push);
  out.push(mark([[pushFoot[0] - 12 * s * dir, pushFoot[1] + 2 * s + Math.sin(pa) * 10 * s], [pushFoot[0] + 12 * s * dir, pushFoot[1] + 2 * s - Math.sin(pa) * 10 * s]], { colour: 'blue', w: w * 0.8 }));
  // the scarf trailing behind the neck
  const sc = [[X(2 + lean), Y(80)], [X(-10 + lean * 0.5), Y(82 + 4 * Math.sin(phase * 2))], [X(-22), Y(78 + 6 * Math.sin(phase * 2 + 1))], [X(-30), Y(80 + 4 * Math.sin(phase * 2 + 2))]];
  out.push(mark(curve(sc, 6), { colour: scarf, w: w * 1.2 }));
  return out;
}
