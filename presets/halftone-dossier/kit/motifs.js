/**
 * halftone-dossier motifs: the desk, the papers on it, and the photographs in the file. Every
 * builder draws ink densities into a press from halftone.js (`S.g`) and returns its box where
 * that helps. Two kinds of drawing live here:
 *
 * - Things on the desk (folders, sheets, cards, photographs as prints, clips, tape, pins, string,
 *   marker, a magnifier) are flat and drawn in their own coordinates with `at()`: origin at the
 *   top left of the thing, turned by a few degrees.
 * - Pictures (`street`, `platform`, `clockFace`, `signal`, `harbour`, `figure`, …) are tonal:
 *   soft shading and light, painted into a photograph's frame, for the press to screen into
 *   dots. Light is less ink: `glow()` removes ink around a lamp.
 *
 * Sizes are in vmin (`S.u`) so a thing keeps its size in every format.
 */
import { spring } from '/runtime/scene.js';
import { R, tint, mixInk, ink, rect, rrect, circle, ellipse, poly, line, linear, radial, softShadow, rng, reach, fill } from './halftone.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = v => Math.max(0, Math.min(1, v));
/** Ink with alpha, for soft light and wear in the tone canvas. */
const inkA = (recipe, a) => `rgba(${recipe.map(v => Math.round(clamp01(v) * 255)).join(', ')}, ${a})`;

// ---------------------------------------------------------------- frame and desk

/** The frame: size, vmin, format. */
export function frame(S) {
  const w = S.width, h = S.height;
  return { w, h, u: S.u, wide: w > h * 1.2, tall: h > w * 1.2, square: w <= h * 1.2 && h <= w * 1.2 };
}

/** Draws `draw(g)` in a thing's own coordinates: origin (x, y), turned `turn` degrees. */
export function at(S, { x, y, turn = 0, scale = 1 }, draw) {
  const g = S.g;
  g.save();
  g.translate(x, y);
  g.rotate((turn * Math.PI) / 180);
  if (scale !== 1) g.scale(scale, scale);
  try { draw(g); } finally { g.restore(); }
}

/**
 * The desk: dark boards in the pool of a lamp. `lamp` is the pool's centre in frame px,
 * `radius` its reach; `light` (0..1) dims the lamp (0 = off).
 */
export function desk(S, { lamp = [S.width * 0.4, S.height * 0.42], radius = Math.max(S.width, S.height) * 0.78, light = 1, seed = 'desk' } = {}) {
  const g = S.g, w = S.width, h = S.height, u = S.u;
  const lit = mixInk([0.95, 0, 0.62], [0.6, 0, 0.4], light);
  g.fillStyle = radial(g, lamp[0], lamp[1], 0, radius, [[0, lit], [0.5, mixInk(lit, [0.86, 0, 0.55], 0.6)], [1, [0.97, 0, 0.62]]]);
  g.fillRect(0, 0, w, h);
  // the grain of the boards: long streaks of a little more and a little less ink
  const r = rng(seed);
  g.save();
  for (let i = 0; i < 54; i++) {
    const y0 = r() * h * 1.1 - h * 0.05, amp = (r() - 0.5) * 2.4 * u;
    g.globalAlpha = 0.12 + r() * 0.2;
    g.strokeStyle = r() < 0.55 ? [1, 0, 0.72] : [0.45, 0, 0.3];
    g.lineWidth = (0.12 + r() * 0.6) * u;
    g.beginPath();
    g.moveTo(-u, y0);
    g.bezierCurveTo(w * 0.33, y0 + amp, w * 0.66, y0 - amp, w + u, y0 + amp * 0.4);
    g.stroke();
  }
  g.globalAlpha = 0.85;
  for (const k of [0.23, 0.58, 0.91]) rect(g, 0, h * k, w, 0.22 * u, [1, 0, 0.7]);
  g.restore();
}

// ---------------------------------------------------------------- papers moving

const DIRS = { bottom: [0, 1], top: [0, -1], left: [-1, 0], right: [1, 0] };

/**
 * A paper dealt onto the desk: from beyond the frame's edge `from` ('bottom', 'top', 'left',
 * 'right') it slides in at `at` and settles with a little overshoot; from `out` (> 0) it is
 * pulled away the way it came. Returns {dx, dy, turn, lift, k}: offsets (px), an extra turn
 * (degrees), the lift for its shadow while it moves, and the share of the way in (0..1).
 */
export function deal(S, time, { at = 0, from = 'bottom', out = 0, turn = 4, stiffness = 150, damping = 20 } = {}) {
  const [ux, uy] = DIRS[from] || DIRS.bottom;
  const far = (ux ? S.width : S.height) * 1.08;
  let k = time < at ? 0 : spring(time - at, { stiffness, damping });
  if (out > 0 && time > out) { const o = clamp01((time - out) / 0.42); k = Math.min(k, 1 - o * o); }
  return { dx: ux * far * (1 - k), dy: uy * far * (1 - k), turn: turn * (1 - k), lift: 1 + Math.min(2.5, Math.abs(1 - k) * 6), k };
}

/** A resting place {x, y, turn} moved by a `deal()`. */
export const dealt = (rest, D) => ({ x: rest.x + D.dx, y: rest.y + D.dy, turn: (rest.turn || 0) + D.turn });

/** Moves a paper's type layer (class `on`) with the paper: the same origin, turn and scale as `at()`. */
export function place(el, { x, y, turn = 0, scale = 1 }) {
  el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(3)}deg)${scale !== 1 ? ` scale(${scale.toFixed(4)})` : ''}`;
}

/** A point given in a thing's own coordinates, in the frame: what `at()` does to it. */
export function toFrame({ x, y, turn = 0, scale = 1 }, px, py) {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [x + (c * px - s * py) * scale, y + (s * px + c * py) * scale];
}

/** An element's box in the coordinates of `root`, its paper's type layer (turns ignored). */
export function boxIn(el, root) {
  let x = 0, y = 0, n = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/**
 * Where the ink of an inline element's text lies, in `root`'s coordinates: the digits of a
 * number, not the line box around them. What a ring goes round.
 */
export function inkBoxIn(el, root) {
  const b = boxIn(el, root), cs = getComputedStyle(el);
  const c = inkBoxIn.c || (inkBoxIn.c = document.createElement('canvas').getContext('2d'));
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = c.measureText(el.textContent), base = b.y + m.fontBoundingBoxAscent;
  return { x: b.x - m.actualBoundingBoxLeft, y: base - m.actualBoundingBoxAscent, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
}

/**
 * The lines of the emphasized words in `el` (em.word from kit.splitWords) as boxes in `root`'s
 * coordinates, one per line: what a marker underlines or rings.
 */
export function markedLines(el, root) {
  const rows = [];
  for (const word of el.querySelectorAll('em.word')) {
    const b = boxIn(word, root), row = rows.find(r => Math.abs(r.y - b.y) < b.h * 0.5);
    if (row) { const x1 = Math.max(row.x + row.w, b.x + b.w); row.x = Math.min(row.x, b.x); row.w = x1 - row.x; }
    else rows.push({ ...b });
  }
  return rows;
}

/**
 * Columns of body text seen from a little way off: words as short strokes of solid ink (type is
 * printed, not screened), ragged line ends and the odd paragraph break, lines `lead` px apart, in
 * `cols` columns inside `box`.
 */
export function columns(S, box, { cols = 2, lead = 1.7 * S.u, gap = 2 * S.u, seed = 'body', recipe = R.key, weight = 0.24 } = {}) {
  const g = S.g, r = rng(seed), cw = (box.w - gap * (cols - 1)) / cols, lh = lead * weight, em = lead * 0.3;
  for (let c = 0; c < cols; c++) {
    const x0 = box.x + c * (cw + gap);
    let para = 0;
    for (let y = box.y; y + lead * 0.6 <= box.y + box.h; y += lead) {
      const last = r() < 0.12 && para > 3;
      const end = x0 + (last ? cw * (0.25 + r() * 0.5) : cw);
      let x = x0 + (para === 0 ? em * 2 : 0);
      while (x < end - em) {
        const len = Math.min(end - x, em * (2 + Math.floor(r() * 7)));
        rect(g, x, y + (lead - lh) * 0.5, len, lh, recipe);
        x += len + em * 0.9;
      }
      para = last ? 0 : para + 1;
      if (last) y += lead * 0.4;
    }
  }
}

/** A soft shadow under a flat thing, offset away from the lamp. */
export function shadowOf(S, path, { lift = 1, dx = 0.45, dy = 0.75, alpha = 0.72 } = {}) {
  const g = S.g, u = S.u;
  g.save();
  g.globalAlpha = alpha;
  g.translate(dx * lift * u, dy * lift * u);
  softShadow(g, path, [1, 0, 0.66], (0.6 + lift * 0.9) * u);
  g.restore();
}

const rectPath = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };

// ---------------------------------------------------------------- paper on the desk

/**
 * A sheet of paper (local 0..w, 0..h) with its shadow. `torn` (0..1) tears the bottom edge, as a
 * clipping cut from a paper. Returns its path.
 */
export function sheet(S, { w, h, recipe = R.paper, lift = 1, torn = 0, seed = 'sheet' } = {}) {
  const g = S.g, u = S.u;
  const p = new Path2D();
  p.moveTo(0, 0); p.lineTo(w, 0);
  if (torn > 0) {
    const r = rng(seed), n = Math.max(8, Math.round(w / (1.4 * u)));
    p.lineTo(w, h);
    for (let i = n; i >= 0; i--) p.lineTo((w * i) / n, h - r() * torn * 1.6 * u);
  } else { p.lineTo(w, h); p.lineTo(0, h); }
  p.closePath();
  shadowOf(S, p, { lift });
  g.fillStyle = recipe;
  g.fill(p);
  return p;
}

/**
 * A manila folder (local: the front cover 0..w, tabH..tabH + h; the tab above it). Printed as
 * coarse dots of the tint. Returns the front's box and the tab's box.
 */
export function folder(S, { w, h, tab = 0.34, tabAt = 0.05, lift = 1.4, back = true } = {}) {
  const g = S.g, u = S.u, tabH = 3.6 * u, tx = w * tabAt, tw = w * tab;
  const outline = new Path2D();
  outline.moveTo(0, tabH); outline.lineTo(tx, tabH); outline.lineTo(tx + 1.2 * u, 0); outline.lineTo(tx + tw - 1.2 * u, 0);
  outline.lineTo(tx + tw, tabH); outline.lineTo(w, tabH); outline.lineTo(w, tabH + h); outline.lineTo(0, tabH + h); outline.closePath();
  shadowOf(S, outline, { lift });
  S.benday(() => {
    if (back) rect(g, w * 0.012, tabH - 0.8 * u, w * 0.985, h + 0.8 * u, [0.2, 0, 0.6]);
    g.fillStyle = R.manila;
    g.fill(outline);
    // a crease along the spine and wear at the corners
    rect(g, 0, tabH + 1.6 * u, w, 0.25 * u, [0.2, 0, 0.62]);
  });
  // the fold line, printed as a thin rule
  rect(g, 0.6 * u, tabH + 1.6 * u, w - 1.2 * u, 0.12 * u, [0.35, 0, 0.55]);
  return { front: { x: 0, y: tabH, w, h }, tab: { x: tx, y: 0, w: tw, h: tabH } };
}

/** A pasted paper label with a thin printed rule. */
export function label(S, { x, y, w, h, rule = true } = {}) {
  const g = S.g, u = S.u;
  rect(g, x, y, w, h, R.paper);
  if (rule) {
    g.strokeStyle = [0.75, 0, 0]; g.lineWidth = 0.14 * u;
    g.strokeRect(x + 0.5 * u, y + 0.5 * u, w - u, h - u);
  }
}

/** An index card: ruled in the tint, a spot rule across the top. */
export function card(S, { w, h, lines = 8, lift = 0.8 } = {}) {
  const g = S.g, u = S.u;
  const p = rectPath(0, 0, w, h);
  shadowOf(S, p, { lift });
  rect(g, 0, 0, w, h, R.paper);
  const top = h * 0.2;
  rect(g, 0, top, w, 0.22 * u, R.spot);
  for (let i = 1; i <= lines; i++) {
    const y = top + ((h - top) * i) / (lines + 1);
    rect(g, 0, y, w, 0.12 * u, [0, 0, 0.55]);
  }
}

/**
 * A photograph as a print (local 0..w, 0..h): its shadow, a paper border and the picture,
 * painted by `draw(g, box)` inside a clip. `border` is a share of the shorter side.
 */
export function print(S, { w, h, border = 0.05, lift = 1, draw } = {}) {
  const g = S.g;
  const b = Math.min(w, h) * border;
  shadowOf(S, rectPath(0, 0, w, h), { lift });
  rect(g, 0, 0, w, h, R.paper);
  const box = { x: b, y: b, w: w - 2 * b, h: h - 2 * b };
  g.save();
  g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip();
  if (draw) draw(g, box);
  g.restore();
  return box;
}

/** A paper clip, `len` long, along the local x axis from (x, y). */
export function clip(S, { x, y, len, turn = 0 } = {}) {
  const g = S.g, u = S.u, wd = len * 0.26;
  at(S, { x, y, turn }, () => {
    const p = new Path2D();
    p.moveTo(len * 0.72, wd * 0.18); p.lineTo(len * 0.08, wd * 0.18);
    p.arc(len * 0.08, wd * 0.5, wd * 0.32, -Math.PI / 2, Math.PI / 2, true);
    p.lineTo(len * 0.86, wd * 0.82);
    p.arc(len * 0.86, wd * 0.5, wd * 0.32, Math.PI / 2, -Math.PI / 2, true);
    p.lineTo(len * 0.22, wd * 0.18 + wd * 0.0);
    p.moveTo(len * 0.22, wd * 0.36); p.lineTo(len * 0.62, wd * 0.36);
    g.save(); g.translate(0.25 * u, 0.4 * u); g.globalAlpha = 0.5; g.lineWidth = 0.5 * u; g.strokeStyle = [1, 0, 0.6]; g.filter = `blur(${(0.25 * u).toFixed(1)}px)`; g.stroke(p); g.restore();
    g.lineWidth = 0.42 * u; g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = [0.62, 0, 0.08]; g.stroke(p);
    g.lineWidth = 0.12 * u; g.strokeStyle = [0.12, 0, 0]; g.save(); g.translate(-0.08 * u, -0.1 * u); g.stroke(p); g.restore();
  });
}

/** A strip of tape: coarse dots of the tint, ragged ends. */
export function tape(S, { x, y, w, h, turn = 0, seed = 'tape' } = {}) {
  const g = S.g, r = rng(seed);
  at(S, { x, y, turn }, () => {
    const pts = [];
    const n = 6;
    for (let i = 0; i <= n; i++) pts.push([(r() - 0.5) * h * 0.25, (h * i) / n]);
    for (let i = n; i >= 0; i--) pts.push([w + (r() - 0.5) * h * 0.25, (h * i) / n]);
    S.benday(() => { g.globalAlpha = 0.85; poly(g, pts.map(([a, b]) => [a - w / 2, b - h / 2]), [0.05, 0, 0.42]); g.globalAlpha = 1; }, 0.8);
  });
}

/** A push pin, seen from above and a little to the side. */
export function pin(S, { x, y, r = 1.1 * S.u } = {}) {
  const g = S.g;
  g.save(); g.globalAlpha = 0.6; g.filter = `blur(${(r * 0.4).toFixed(1)}px)`; circle(g, x + r * 0.55, y + r * 0.7, r * 0.95, [1, 0, 0.6]); g.restore();
  circle(g, x, y, r, R.spot);
  circle(g, x, y, r * 0.62, [0.45, 1, 0]);
  circle(g, x - r * 0.32, y - r * 0.34, r * 0.24, R.paper);
}

/**
 * Red string from pin to pin, sagging a little between them; drawn up to `progress` (0..1) of its
 * length. Returns the end point.
 */
export function string(S, pts, { progress = 1, sag = 0.05, width = 0.32 * S.u } = {}) {
  const path = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    for (let k = i === 1 ? 0 : 1; k <= 12; k++) {
      const t = k / 12;
      path.push([lerp(ax, bx, t), lerp(ay, by, t) + Math.sin(Math.PI * t) * d * sag]);
    }
  }
  const part = reach(path, progress);
  if (part.pts.length > 1) line(S.g, part.pts, width, R.spot);
  return part.end;
}

/**
 * A stroke of red marker along `pts`, drawn up to `progress`, a little unsteady as a hand is.
 */
export function marker(S, pts, { progress = 1, width = 0.6 * S.u, seed = 'marker', wobble = 0.35 } = {}) {
  const r = rng(seed), u = S.u;
  const dense = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / (2 * u)));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      dense.push([lerp(ax, bx, t) + (r() - 0.5) * wobble * u, lerp(ay, by, t) + (r() - 0.5) * wobble * u]);
    }
  }
  const part = reach(dense, progress);
  if (part.pts.length > 1) {
    const g = S.g;
    g.save(); g.globalAlpha = 0.92; line(g, part.pts, width, R.spot); g.restore();
  }
  return part.end;
}

/** A hand-drawn ring of marker around (x, y): a little more than one turn, drawn up to `progress`. */
export function ring(S, { x, y, rx, ry, progress = 1, seed = 'ring', width = 0.6 * S.u, tilt = -0.12 } = {}) {
  const r = rng(seed), pts = [], n = 48, turns = 1.14, a0 = -2.2 + r() * 0.4;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * TAU, grow = 1 + (t - 0.5) * 0.12;
    const px = Math.cos(a) * rx * grow, py = Math.sin(a) * ry * grow;
    pts.push([x + px * Math.cos(tilt) - py * Math.sin(tilt), y + px * Math.sin(tilt) + py * Math.cos(tilt)]);
  }
  return marker(S, pts, { progress, width, seed, wobble: 0.25 });
}

/** A red pencil lying on the desk, `len` long along its turn. */
export function pencil(S, { x, y, len, turn = 0 } = {}) {
  const g = S.g, u = S.u, d = len * 0.055;
  at(S, { x, y, turn }, () => {
    g.save(); g.globalAlpha = 0.6; g.filter = `blur(${(0.5 * u).toFixed(1)}px)`; rect(g, 0.6 * u, 0.9 * u, len, d, [1, 0, 0.6]); g.restore();
    rect(g, 0, -d / 2, len * 0.84, d, R.spot);
    rect(g, 0, -d / 2, len * 0.84, d * 0.3, [0.2, 0.75, 0]);
    poly(g, [[len * 0.84, -d / 2], [len, 0], [len * 0.84, d / 2]], [0.05, 0, 0.35]);
    poly(g, [[len * 0.95, -d * 0.14], [len, 0], [len * 0.95, d * 0.14]], R.key);
  });
}

/** A wooden ruler on the desk, `len` long from (x, y) along its turn, marked in millimetres. */
export function ruler(S, { x, y, len, turn = 0 } = {}) {
  const g = S.g, u = S.u, wd = 4.4 * u, mm = 0.62 * u;
  at(S, { x, y, turn }, () => {
    shadowOf(S, rectPath(0, 0, len, wd), { lift: 0.7 });
    rect(g, 0, 0, len, wd, [0.08, 0.01, 0.4]);
    for (let i = 0; i < 7; i++) rect(g, 0, wd * (0.12 + i * 0.13), len, 0.07 * u, [0.16, 0.01, 0.5]);
    rect(g, 0, wd - 0.3 * u, len, 0.3 * u, [0.3, 0, 0.5]);
    g.save();
    g.font = `500 ${(1.25 * u).toFixed(1)}px Oswald, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = R.key;
    for (let i = 1; (i + 2) * mm < len; i++) {
      const l = i % 10 === 0 ? 1.7 : i % 5 === 0 ? 1.15 : 0.7;
      rect(g, 2 * mm + i * mm, 0, 0.1 * u, l * u, R.key);
      if (i % 10 === 0) g.fillText(String(i / 10), 2 * mm + i * mm, 2 * u);
    }
    g.restore();
  });
}

/** The ring a coffee cup left: a faint brown disc with a darker, uneven rim, and a second ring. */
export function stain(S, { x, y, r, seed = 'stain' } = {}) {
  const g = S.g, rr = rng(seed), brown = [0.3, 0.05, 0.55];
  const loop = (cx, cy, rad, wob) => {
    const pts = [];
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, k = 1 + Math.sin(a * 3 + wob) * 0.015 + (rr() - 0.5) * 0.02; pts.push([cx + Math.cos(a) * rad * k, cy + Math.sin(a) * rad * k]); }
    return pts;
  };
  S.benday(() => {
    g.save();
    g.globalAlpha = 0.22; poly(g, loop(x, y, r, 0), brown);
    g.globalAlpha = 0.75;
    const rim = loop(x, y, r, 0);
    for (let i = 1; i < rim.length; i++) line(g, [rim[i - 1], rim[i]], r * (0.035 + 0.05 * Math.max(0, Math.sin(i * 0.31 + 1))), brown);
    g.globalAlpha = 0.4;
    const second = loop(x + r * 0.32, y - r * 0.18, r * 0.98, 2);
    line(g, second.slice(6, 30), r * 0.03, brown);
    g.restore();
  }, 0.7);
}

/**
 * The magnifier's metal: a black rim around the lens at (x, y) with radius r and a turned wooden
 * handle at `angle` (rad). The lens itself is the press's `loupe` option.
 */
export function magnifier(S, { x, y, r, angle = 0.75 } = {}) {
  const g = S.g, u = S.u;
  const hx = Math.cos(angle), hy = Math.sin(angle);
  const P = k => [x + hx * r * k, y + hy * r * k];
  const side = (k, o) => [x + hx * r * k - hy * r * o, y + hy * r * k + hx * r * o];
  // its shadow on the paper, a little away from the lamp
  g.save(); g.globalAlpha = 0.5; g.filter = `blur(${(1.6 * u).toFixed(1)}px)`;
  g.translate(2.2 * u, 3.2 * u);
  g.lineWidth = r * 0.2; g.strokeStyle = [1, 0, 0.5];
  g.beginPath(); g.arc(x, y, r * 1.06, 0, TAU); g.stroke();
  line(g, [P(1.15), P(2.55)], r * 0.3, [1, 0, 0.5]);
  g.restore();
  // the handle: a ferrule, then turned dark wood with a highlight down its length
  line(g, [P(1.08), P(1.42)], r * 0.17, [0.85, 0, 0.05], 'butt');
  line(g, [side(1.12, -0.05), side(1.4, -0.05)], r * 0.03, 'rgba(0, 0, 0, 0.8)', 'butt');
  line(g, [P(1.42), P(2.5)], r * 0.27, [0.92, 0.05, 0.5]);
  line(g, [P(1.42), P(1.5)], r * 0.3, R.key, 'butt');
  g.save(); g.globalAlpha = 0.55; line(g, [side(1.55, -0.07), side(2.4, -0.07)], r * 0.05, 'rgba(0, 0, 0, 1)'); g.restore();
  // the rim: black, a bright edge toward the lamp
  g.lineWidth = r * 0.14; g.strokeStyle = [0.95, 0, 0.05];
  g.beginPath(); g.arc(x, y, r * 1.06, 0, TAU); g.stroke();
  g.lineWidth = r * 0.03; g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  g.beginPath(); g.arc(x, y, r * 1.08, Math.PI * 1.02, Math.PI * 1.55); g.stroke();
  g.lineWidth = r * 0.02; g.strokeStyle = [0.4, 0, 0];
  g.beginPath(); g.arc(x, y, r * 1.0, 0, TAU); g.stroke();
}

// ---------------------------------------------------------------- tonal pictures

/** Light: removes ink around (x, y), strongest at the centre (strength 0..1). */
export function glow(g, x, y, r, strength = 0.9) {
  const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(0.01, r));
  gr.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
  gr.addColorStop(0.25, `rgba(0, 0, 0, ${strength * 0.55})`);
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** A vertical gradient of key ink over a box: `top` and `bottom` densities. */
export function wash(g, b, top, bottom, extra = []) {
  g.fillStyle = linear(g, 0, b.y, 0, b.y + b.h, [[0, [top, 0, 0]], ...extra.map(([k, v]) => [k, [v, 0, 0]]), [1, [bottom, 0, 0]]]);
  g.fillRect(b.x, b.y, b.w, b.h);
}

/** Rain: thin streaks of light, stepped on twos so it falls as drawn animation does. */
export function rain(g, b, { time = 0, n = 90, seed = 'rain', u = 10, slant = 0.18, alpha = 0.55 } = {}) {
  const step = Math.floor(time * 12 + 1e-6), r = rng(`${seed}`);
  g.save();
  g.strokeStyle = 'rgba(0, 0, 0, 1)';
  g.lineWidth = Math.max(1, 0.12 * u);
  g.globalAlpha = alpha;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const x0 = r(), y0 = r(), len = (1.6 + r() * 2.4) * u, sp = 0.9 + r() * 0.5;
    const y = b.y + ((y0 * b.h + step * sp * 2.8 * u) % (b.h + len)) - len;
    const x = b.x + ((x0 * b.w - step * sp * 2.8 * u * slant) % b.w + b.w) % b.w;
    g.moveTo(x, y); g.lineTo(x - len * slant, y + len);
  }
  g.stroke();
  g.restore();
}

/**
 * A person as a photograph shows them at night: a dark figure with a rim of light on the lamp's
 * side. Feet at (x, y), `h` tall. pose 'walk' | 'stand' | 'wait' (hands in pockets); `phase`
 * walks; `facing` 1 = right; `hat`, `umbrella`, `bag` (a suitcase), `coat` (density of the coat).
 */
export function figure(g, { x, y, h, pose = 'walk', phase = 0, facing = 1, hat = false, umbrella = false, bag = false, coat = 0.88, rim = 1 } = {}) {
  const s = h / 100, f = facing;
  const P = (px, py) => [x + px * s * f, y - py * s];
  const swing = pose === 'walk' ? Math.sin(phase * TAU) : 0;
  const body = [coat, 0, 0], dark = [Math.min(1, coat + 0.07), 0, 0], trousers = [Math.min(1, coat + 0.04), 0, 0];
  // legs from the hip, the back one bending at the knee as it lifts
  const leg = (side) => {
    const a = side * swing * 0.38;
    const hip = P(side * 3.2, 46);
    const knee = P(side * 3.2 + Math.sin(a) * 21, 46 - Math.cos(a) * 21);
    const lift = Math.max(0, -a * side) * 9;
    const foot = P(side * 3.2 + Math.sin(a) * 23 - lift * 0.6, 1.5 + lift);
    line(g, [hip, knee, foot], 6.2 * s, side > 0 ? dark : trousers, 'round');
    ellipse(g, foot[0] + 3 * s * f, foot[1] + 0.5 * s, 5.2 * s, 2.2 * s, 0, R.key);
  };
  leg(-1); leg(1);
  // the coat: rounded shoulders, a little wider at the hem, a belt
  g.beginPath();
  g.moveTo(...P(-4, 86));
  g.quadraticCurveTo(...P(-11, 85), ...P(-11.5, 77));
  g.lineTo(...P(-13.5, 37));
  g.quadraticCurveTo(...P(0, 34.5), ...P(13.5, 37));
  g.lineTo(...P(11.5, 77));
  g.quadraticCurveTo(...P(11, 85), ...P(4, 86));
  g.closePath();
  fill(g, body);
  rect(g, Math.min(...[P(-12.2, 60)[0], P(12.2, 60)[0]]), P(0, 60)[1], 24.4 * s, 2.4 * s, dark);
  // collar
  poly(g, [P(-4.5, 86), P(0, 78), P(4.5, 86)], [Math.max(0.5, coat - 0.25), 0, 0]);
  // arms, swinging against the legs
  const arm = (side) => {
    const a = pose === 'walk' ? -side * swing * 0.45 : 0;
    const sh = P(side * 10, 79), el = P(side * 11.5 + Math.sin(a) * 12, 62), hand = P(side * 11 + Math.sin(a) * 20, pose === 'wait' ? 56 : 47);
    line(g, [sh, el, hand], 6 * s, side > 0 ? dark : body);
    if (pose !== 'wait') circle(g, hand[0], hand[1], 2.4 * s, [Math.max(0.45, coat - 0.35), 0, 0]);
  };
  if (!umbrella) { arm(-1); arm(1); } else { arm(-1); line(g, [P(10, 79), P(15, 68), P(13, 88)], 6 * s, dark); }
  // head, and a hat with a brim and a dented crown
  line(g, [P(0, 85), P(0, 88)], 4 * s, [Math.max(0.5, coat - 0.25), 0, 0]);
  ellipse(g, ...P(0.8, 93), 5.4 * s, 6.4 * s, 0, [Math.max(0.5, coat - 0.2), 0, 0]);
  if (hat) {
    ellipse(g, ...P(0, 97.5), 10.5 * s, 2.3 * s, 0, R.key);
    poly(g, [P(-6, 97.5), P(-5.5, 105), P(0, 103.6), P(5.5, 105), P(6, 97.5)], R.key);
    rect(g, Math.min(P(-6, 99.5)[0], P(6, 99.5)[0]), P(0, 101)[1], 12 * s, 1.6 * s, [0.6, 0, 0]);
  }
  // rim light on the side facing the lamp
  if (rim > 0) {
    g.save(); g.globalAlpha = 0.42 * rim;
    line(g, [P(-12.9, 42), P(-11.4, 76), P(-6, 85)], 1.1 * s, 'rgba(0, 0, 0, 1)');
    line(g, [P(-4.3, 90), P(-4.1, 95)], 1.0 * s, 'rgba(0, 0, 0, 1)');
    g.restore();
  }
  if (bag) {
    const hx = P(14, 42);
    rrect(g, hx[0] - 7 * s, hx[1], 14 * s, 17 * s, 1.5 * s, [0.84, 0, 0]);
    rect(g, hx[0] - 7 * s, hx[1] + 6 * s, 14 * s, 1.2 * s, [1, 0, 0]);
    g.save(); g.globalAlpha = 0.4; rect(g, hx[0] - 7 * s, hx[1], 14 * s, 0.9 * s, 'rgba(0, 0, 0, 1)'); g.restore();
    line(g, [[hx[0] - 3 * s, hx[1]], [hx[0] - 2 * s, hx[1] - 3 * s], [hx[0] + 2 * s, hx[1] - 3 * s], [hx[0] + 3 * s, hx[1]]], 1.2 * s, R.key);
  }
  if (umbrella) {
    const top = P(12, 128);
    g.beginPath();
    g.moveTo(top[0] - 30 * s, top[1] + 12 * s);
    g.quadraticCurveTo(top[0], top[1] - 14 * s, top[0] + 30 * s, top[1] + 12 * s);
    for (let i = 3; i >= 0; i--) g.quadraticCurveTo(top[0] - 30 * s + (60 * s * (i + 0.5)) / 4, top[1] + 8 * s, top[0] - 30 * s + (60 * s * i) / 4, top[1] + 12 * s);
    g.closePath();
    fill(g, [0.92, 0, 0]);
    line(g, [P(13, 88), top], 1.4 * s, R.key);
    g.save(); g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(top[0] - 26 * s, top[1] + 8 * s); g.quadraticCurveTo(top[0] - 8 * s, top[1] - 8 * s, top[0] + 6 * s, top[1] - 3 * s);
    g.lineWidth = 1.6 * s; g.strokeStyle = 'rgba(0, 0, 0, 1)'; g.stroke();
    g.restore();
  }
  return { x: x - 14 * s, y: y - (umbrella ? 130 : 108) * s, w: 28 * s, h: (umbrella ? 130 : 108) * s };
}

/** A street lamp at night: post, lantern and the light it throws. Foot at (x, y). */
export function lamp(g, { x, y, h, light = 1 } = {}) {
  const s = h / 100;
  line(g, [[x, y], [x, y - 92 * s]], 2.6 * s, R.key, 'butt');
  line(g, [[x, y - 90 * s], [x + 10 * s, y - 92 * s]], 1.8 * s, R.key);
  poly(g, [[x + 6 * s, y - 92 * s], [x + 14 * s, y - 92 * s], [x + 12.5 * s, y - 85 * s], [x + 7.5 * s, y - 85 * s]], R.key);
  glow(g, x + 10 * s, y - 86 * s, 30 * s * light, 0.95 * light);
  glow(g, x + 10 * s, y - 86 * s, 7 * s, light);
  // the pool on the ground
  g.save(); g.translate(x + 8 * s, y + 1 * s); g.scale(1, 0.22); glow(g, 0, 0, 34 * s, 0.5 * light); g.restore();
}

/**
 * A night street seen down its middle: house fronts in perspective on both sides with lit
 * windows and shop fronts, lamps, wet cobbles that mirror the lights, the station at the end
 * with its lit clock, a car coming, people under umbrellas, rain. `time` moves the car, the
 * people and the rain.
 */
export function street(S, b, { time = 0, seed = 'street', rainy = true, clockAt = [23, 31] } = {}) {
  const g = S.g, u = S.u, r = rng(seed);
  const vx = b.x + b.w * 0.56, vy = b.y + b.h * 0.47;
  // sky: low cloud lit from below by the town
  wash(g, { x: b.x, y: b.y, w: b.w, h: vy - b.y + 2 }, 0.96, 0.62, [[0.7, 0.78]]);
  // the station at the end of the street, its clock lit
  const st = { x: vx - b.w * 0.09, y: vy - b.h * 0.2, w: b.w * 0.18, h: b.h * 0.2 };
  rect(g, st.x, st.y, st.w, st.h, [0.9, 0, 0]);
  poly(g, [[st.x - b.w * 0.01, st.y], [st.x + st.w / 2, st.y - b.h * 0.07], [st.x + st.w + b.w * 0.01, st.y]], [0.95, 0, 0]);
  rect(g, st.x + st.w * 0.42, st.y - b.h * 0.15, st.w * 0.16, b.h * 0.15, [0.93, 0, 0]);
  const cx = st.x + st.w / 2, cy = st.y - b.h * 0.1;
  glow(g, cx, cy, b.h * 0.05, 0.6);
  clockFace(g, { x: cx, y: cy, r: b.h * 0.022, hour: clockAt[0], minute: clockAt[1], face: 0.04 });
  for (let i = 0; i < 5; i++) rect(g, st.x + st.w * (0.1 + i * 0.18), st.y + st.h * 0.45, st.w * 0.1, st.h * 0.4, 'rgba(0, 0, 0, 0.75)');
  // house fronts: one side at a time, near to far, in perspective toward (vx, vy)
  const side = (dir) => {
    const x0 = dir < 0 ? b.x - b.w * 0.05 : b.x + b.w * 1.05;
    const top0 = b.y - b.h * 0.08, bot0 = b.y + b.h * 0.86;
    const toV = (x, y, k) => [lerp(x, vx, k), lerp(y, vy, k)];
    let k0 = 0;
    for (let i = 0; i < 7; i++) {
      const k1 = Math.min(0.93, k0 + 0.17 + r() * 0.1), hgt = 0.78 + r() * 0.3;
      const tA = toV(x0, lerp(bot0, top0, hgt), k0), tB = toV(x0, lerp(bot0, top0, hgt), k1);
      const bA = toV(x0, bot0, k0), bB = toV(x0, bot0, k1);
      const shade = 0.72 + r() * 0.22;
      poly(g, [tA, tB, bB, bA], [shade, 0, 0]);
      // a cornice
      line(g, [tA, tB], 0.5 * u * (1 - k0), [Math.min(1, shade + 0.12), 0, 0]);
      // windows: floors by columns, some lit
      const floors = 3 + Math.floor(r() * 2), cols = 2 + Math.floor(r() * 2);
      for (let fl = 0; fl < floors; fl++) for (let c = 0; c < cols; c++) {
        const ka = lerp(k0, k1, (c + 0.25) / cols), kb = lerp(k0, k1, (c + 0.75) / cols);
        const yy = (t) => lerp(lerp(bot0, top0, hgt), bot0, 0.12 + t * 0.6);
        const ya = yy(fl / floors + 0.03), yb = yy((fl + 0.62) / floors);
        const q = [toV(x0, ya, ka), toV(x0, ya, kb), toV(x0, yb, kb), toV(x0, yb, ka)];
        const lit = r() < 0.38;
        poly(g, q, lit ? [0.18 + r() * 0.2, 0, 0] : [Math.min(1, shade + 0.15), 0, 0]);
        if (k0 < 0.72) {
          const mid = (ka + kb) / 2, wt = u * (1 - mid);
          line(g, [toV(x0, ya, mid), toV(x0, yb, mid)], 0.49 * wt, [0.77, 0, 0]);
          line(g, [toV(x0, lerp(ya, yb, 0.34), ka), toV(x0, lerp(ya, yb, 0.34), kb)], 0.39 * wt, [0.73, 0, 0]);
          line(g, [q[2], q[3]], 0.53 * wt, [0.42, 0, 0]);
        }
      }
      // a shop front with a lit window at street level, sometimes
      if (r() < 0.5) {
        const ya = lerp(bot0, top0, 0.2), yb = bot0 - (bot0 - top0) * 0.03;
        const q = [toV(x0, ya, lerp(k0, k1, 0.15)), toV(x0, ya, lerp(k0, k1, 0.85)), toV(x0, yb, lerp(k0, k1, 0.85)), toV(x0, yb, lerp(k0, k1, 0.15))];
        poly(g, q, [0.12, 0, 0]);
        // A striped awning and the dark merchandise at the base of the window.
        for (let j = 0; j < 7; j++) {
          const a = lerp(k0, k1, 0.15 + j * 0.1), z = a + (k1 - k0) * 0.1;
          const front = x0 - dir * b.w * 0.029, lip = ya + b.h * 0.038;
          poly(g, [toV(x0,ya,a), toV(x0,ya,z), toV(front,lip,z), toV(front,lip,a)], [j % 2 ? 0.22 : 0.87, 0, 0]);
          const ty = yb - b.h * (0.02 + (j % 3) * 0.014);
          poly(g, [toV(x0,ty,a), toV(x0,ty,z), toV(x0,yb,z), toV(x0,yb,a)], [0.68, 0, 0]);
          if (j % 2 === 0) line(g, [toV(x0,ya,a), toV(x0,yb,a)], u * (1 - a) * 0.75, [0.84, 0, 0]);
        }
        const mid = toV(x0, lerp(ya, yb, 0.5), lerp(k0, k1, 0.5));
        glow(g, mid[0], mid[1], b.h * 0.08 * (1 - k0), 0.35);
      }
      k0 = k1 + 0.004;
      if (k0 > 0.9) break;
    }
  };
  side(-1); side(1);
  // the street: cobbles in the dark, wet, mirroring the lights
  const road = [[b.x + b.w * 0.1, b.y + b.h * 1.02], [vx - b.w * 0.006, vy], [vx + b.w * 0.006, vy], [b.x + b.w * 0.9, b.y + b.h * 1.02]];
  g.fillStyle = linear(g, 0, vy, 0, b.y + b.h, [[0, [0.82, 0, 0]], [1, [0.94, 0, 0]]]);
  g.beginPath(); road.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill();
  // pavements: from the house fronts to the kerb, wet, a shade lighter than the road
  for (const dir of [-1, 1]) {
    const x0 = dir < 0 ? b.x - b.w * 0.05 : b.x + b.w * 1.05, kerb = dir < 0 ? b.x + b.w * 0.1 : b.x + b.w * 0.9;
    g.fillStyle = linear(g, 0, vy, 0, b.y + b.h, [[0, [0.7, 0, 0]], [1, [0.84, 0, 0]]]);
    g.beginPath(); g.moveTo(x0, b.y + b.h * 0.86); g.lineTo(x0, b.y + b.h * 1.02); g.lineTo(kerb, b.y + b.h * 1.02); g.lineTo(vx, vy); g.closePath(); g.fill();
    line(g, [[kerb, b.y + b.h * 1.02], [vx + dir * b.w * 0.006, vy]], Math.max(1, 0.25 * u), 'rgba(0, 0, 0, 0.5)');
  }
  // reflections: long streaks of light under every lamp and lit shop
  const lamps = [];
  for (let i = 0; i < 4; i++) {
    const k = [0.0, 0.35, 0.58, 0.74][i];
    for (const dir of [-1, 1]) {
      const fx = lerp(dir < 0 ? b.x + b.w * 0.1 : b.x + b.w * 0.9, vx + dir * b.w * 0.02, k), fy = lerp(b.y + b.h * 1.0, vy, k);
      lamps.push({ x: fx, y: fy, h: b.h * 0.55 * (1 - k), k });
    }
  }
  for (const L of lamps) {
    g.save(); g.translate(L.x + L.h * 0.1, L.y + L.h * 0.02); g.scale(0.22, 1.4); glow(g, 0, L.h * 0.12, L.h * 0.22, 0.45); g.restore();
  }
  for (const L of lamps.sort((a, b2) => b2.k - a.k)) lamp(g, { x: L.x, y: L.y, h: L.h });
  // a car coming down the street, its lights on the wet road
  const drive = clamp01(time / 9);
  const ck = lerp(0.62, 0.18, drive);
  const carX = lerp(b.x + b.w * 0.42, vx, ck), carY = lerp(b.y + b.h * 1.0, vy, ck), cs = (1 - ck) * b.h * 0.0032;
  car(g, { x: carX, y: carY, s: cs });
  // people under umbrellas on the pavements
  const step = Math.floor(time * 12 + 1e-6) / 12;
  const walker = (k0, dir, side2, seed2, umb, hat) => {
    const k = clamp01(k0 + step * 0.012 * dir);
    const px = lerp(side2 < 0 ? b.x + b.w * 0.12 : b.x + b.w * 0.86, vx + side2 * b.w * 0.03, k), py = lerp(b.y + b.h * 1.0, vy, k);
    figure(g, { x: px, y: py, h: b.h * 0.3 * (1 - k), pose: 'walk', phase: step * 1.6 + seed2, facing: side2 < 0 ? 1 : -1, umbrella: umb, hat, coat: 0.97 });
  };
  // a hotel's sign down the corner of the near house on the right, one letter failing now and then
  {
    const sx = b.x + b.w * 0.86, sy = b.y + b.h * 0.16, sw = Math.min(b.w, b.h) * 0.06, sh = sw * 5.2;
    line(g, [[sx - sw * 0.9, sy + sh * 0.1], [sx, sy + sh * 0.1]], Math.max(1, sw * 0.08), R.key);
    line(g, [[sx - sw * 0.9, sy + sh * 0.9], [sx, sy + sh * 0.9]], Math.max(1, sw * 0.08), R.key);
    glow(g, sx + sw / 2, sy + sh / 2, sh * 0.75, 0.45);
    rect(g, sx, sy, sw, sh, [0.96, 0, 0]);
    const fail = Math.floor(time * 12 + 1e-6);
    g.save();
    g.font = `700 ${(sw * 0.8).toFixed(1)}px Oswald, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    [...'HOTEL'].forEach((ch, i) => {
      const off = i === 3 && rng(`hotel${fail}`)() < 0.22;
      g.fillStyle = off ? [0.75, 0, 0] : 'rgba(0, 0, 0, 1)';
      g.fillText(ch, sx + sw / 2, sy + sh * (0.12 + i * 0.19));
    });
    g.restore();
  }
  walker(0.5, 1, -1, 0.2, true, false);
  walker(0.3, -1, 1, 0.6, false, true);
  walker(0.18, 1, 1, 0.1, true, false);
  if (rainy) rain(g, b, { time, n: 110, u });
}

/** A saloon car of the fifties, from the front, its lamps lit. Wheels on (x, y), scale `s`. */
export function car(g, { x, y, s = 1 } = {}) {
  const w = 140 * s, h = 60 * s;
  // light thrown on the wet road
  g.save(); g.translate(x, y + 4 * s); g.scale(1, 0.35); glow(g, -w * 0.3, 40 * s, 80 * s, 0.55); glow(g, w * 0.3, 40 * s, 80 * s, 0.55); g.restore();
  rrect(g, x - w / 2, y - h * 0.62, w, h * 0.55, 10 * s, [0.86, 0, 0]);
  rrect(g, x - w * 0.36, y - h * 1.02, w * 0.72, h * 0.46, 14 * s, [0.9, 0, 0]);
  rrect(g, x - w * 0.3, y - h * 0.95, w * 0.6, h * 0.3, 8 * s, [0.6, 0, 0]);
  rect(g, x - w * 0.42, y - h * 0.3, w * 0.84, h * 0.08, [0.4, 0, 0]);
  for (const k of [-1, 1]) {
    rect(g, x + k * w * 0.42 - 8 * s, y - h * 0.12, 16 * s, h * 0.18, R.key);
    glow(g, x + k * w * 0.34, y - h * 0.42, 34 * s, 1);
    circle(g, x + k * w * 0.34, y - h * 0.42, 7 * s, 'rgba(0, 0, 0, 1)');
  }
}

/**
 * A station clock (a photograph's subject or a detail): white face, ticks, two hands at
 * `hour`:`minute`; `face` is the face's ink (0 = paper).
 */
export function clockFace(g, { x, y, r, hour = 23, minute = 59, face = 0.06, rim = 0.95 } = {}) {
  circle(g, x, y, r * 1.12, [rim, 0, 0]);
  circle(g, x, y, r, [face, 0, 0]);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, l = i % 5 === 0 ? 0.2 : 0.07, wd = i % 5 === 0 ? 0.07 : 0.025;
    line(g, [[x + Math.sin(a) * r * 0.9, y - Math.cos(a) * r * 0.9], [x + Math.sin(a) * r * (0.9 - l), y - Math.cos(a) * r * (0.9 - l)]], r * wd, R.key, 'butt');
  }
  const ha = ((hour % 12) + minute / 60) / 12 * TAU, ma = (minute / 60) * TAU;
  line(g, [[x - Math.sin(ha) * r * 0.12, y + Math.cos(ha) * r * 0.12], [x + Math.sin(ha) * r * 0.55, y - Math.cos(ha) * r * 0.55]], r * 0.1, R.key, 'butt');
  line(g, [[x - Math.sin(ma) * r * 0.14, y + Math.cos(ma) * r * 0.14], [x + Math.sin(ma) * r * 0.82, y - Math.cos(ma) * r * 0.82]], r * 0.065, R.key, 'butt');
  circle(g, x, y, r * 0.06, R.key);
}

/** A close photograph of a station clock hanging from its bracket under a platform roof. */
export function clockPhoto(S, b, { hour = 22, minute = 14 } = {}) {
  const g = S.g;
  wash(g, b, 0.97, 0.84);
  const x = b.x + b.w * 0.55, y = b.y + b.h * 0.54, r = Math.min(b.w, b.h) * 0.3;
  // the hall's haze behind the clock, and the roof's girders across it
  glow(g, x - r * 0.6, y - r * 0.4, Math.max(b.w, b.h) * 0.6, 0.5);
  for (let i = 0; i < 6; i++) line(g, [[b.x - b.w * 0.05, b.y + b.h * (0.06 + i * 0.07)], [b.x + b.w * 1.05, b.y + b.h * (-0.04 + i * 0.1)]], b.h * (0.01 + i * 0.002), [0.98, 0, 0]);
  for (let i = 0; i < 8; i++) line(g, [[b.x + b.w * (0.02 + i * 0.14), b.y], [b.x + b.w * (0.1 + i * 0.14), b.y + b.h * 0.22]], b.h * 0.005, [0.96, 0, 0]);
  // the bracket it hangs from
  line(g, [[x, b.y - 2], [x, y - r * 1.12]], r * 0.09, R.key, 'butt');
  rect(g, x - r * 0.22, y - r * 1.24, r * 0.44, r * 0.12, R.key);
  clockFace(g, { x, y, r, hour, minute, face: 0.04 });
  g.fillStyle = radial(g, x, y, r * 0.55, r, [[0, [0, 0, 0]], [1, [0.12, 0, 0]]]);
  g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1;
  // a lamp's highlight on the rim
  g.save(); g.globalAlpha = 0.7; g.lineWidth = r * 0.05; g.strokeStyle = 'rgba(0, 0, 0, 1)';
  g.beginPath(); g.arc(x, y, r * 1.06, Math.PI * 1.1, Math.PI * 1.45); g.stroke(); g.restore();
}

/**
 * A railway signal at night beside two tracks: the rails catch the light, the sleepers run into
 * the dark, telegraph poles carry their wires along the line, and the signal's lamp shows
 * `aspect` ('stop' lights the upper lamp, 'go' the lower).
 */
export function signalPhoto(S, b, { aspect = 'stop' } = {}) {
  const g = S.g;
  const vx = b.x + b.w * 0.36, vy = b.y + b.h * 0.56;
  // the sky: dark, lighter low down where a town's light lies in the haze
  wash(g, b, 0.96, 0.72, [[0.5, 0.82]]);
  glow(g, vx, vy, b.w * 0.4, 0.4);
  // trees along the far side as a dark band
  g.beginPath(); g.moveTo(b.x - 2, vy + 1);
  for (let i = 0; i <= 24; i++) { const t = i / 24; g.lineTo(b.x + b.w * t, vy - b.h * (0.03 + 0.03 * Math.sin(i * 1.7) * Math.sin(i * 0.6) + 0.02 * (i % 3 === 0))); }
  g.lineTo(b.x + b.w + 2, vy + 1); g.closePath(); fill(g, [0.93, 0, 0]);
  // the bed of the line: gravel in the dark
  g.fillStyle = linear(g, 0, vy, 0, b.y + b.h, [[0, [0.8, 0, 0]], [1, [0.9, 0, 0]]]);
  g.fillRect(b.x, vy, b.w, b.h - (vy - b.y));
  const at = (x, t) => [lerp(vx, x, t), lerp(vy, b.y + b.h * 1.04, t)];
  for (const [l, rr] of [[-0.62, -0.3], [-0.06, 0.26]]) {
    // sleepers, closer together into the distance
    for (let i = 1; i < 34; i++) {
      const t = Math.pow(i / 34, 2.1), a = at(b.x + b.w * (vx / b.w + l - 0.06), t), c = at(b.x + b.w * (vx / b.w + rr + 0.06), t);
      line(g, [a, c], Math.max(1, b.h * 0.018 * t), [0.98, 0, 0], 'butt');
    }
    // the rails, their tops shining
    for (const k of [l, rr]) {
      const foot = b.x + b.w * (vx / b.w + k);
      g.beginPath(); g.moveTo(vx, vy); g.lineTo(foot - b.w * 0.012, b.y + b.h * 1.04); g.lineTo(foot + b.w * 0.012, b.y + b.h * 1.04); g.closePath(); fill(g, R.key);
      g.save(); g.globalAlpha = 0.85; line(g, [[vx, vy], [foot - b.w * 0.004, b.y + b.h * 1.04]], Math.max(1, b.w * 0.004), 'rgba(0, 0, 0, 1)'); g.restore();
    }
  }
  // telegraph poles and their wires along the left of the line
  const poles = [];
  for (let i = 0; i < 6; i++) {
    const t = 1 / (1 + i * 0.85), px = lerp(vx, b.x - b.w * 0.02, t), foot = lerp(vy, b.y + b.h * 0.98, t), top = lerp(vy - b.h * 0.02, b.y - b.h * 0.1, t);
    line(g, [[px, foot], [px, top]], Math.max(1, b.w * 0.012 * t), R.key, 'butt');
    line(g, [[px - b.w * 0.04 * t, top + b.h * 0.03 * t], [px + b.w * 0.04 * t, top + b.h * 0.03 * t]], Math.max(1, b.w * 0.006 * t), R.key, 'butt');
    poles.push([px, top + b.h * 0.03 * t, t]);
  }
  for (let i = 1; i < poles.length; i++) for (const o of [-0.03, 0.03]) {
    const [ax, ay, ta] = poles[i - 1], [bx, by, tb] = poles[i];
    g.beginPath(); g.moveTo(ax + b.w * o * ta, ay); g.quadraticCurveTo((ax + bx) / 2 + b.w * o * (ta + tb) / 2, (ay + by) / 2 + b.h * 0.03 * ta, bx + b.w * o * tb, by);
    g.lineWidth = Math.max(1, b.w * 0.0015); g.strokeStyle = R.key; g.stroke();
  }
  // the signal: a mast with a ladder, the head a black plate with a white rim and two lamps
  const mx = b.x + b.w * 0.74, mb = b.y + b.h * 0.94, mt = b.y + b.h * 0.2, hw = b.w * 0.09, hh = b.h * 0.3;
  line(g, [[mx, mb], [mx, mt + hh * 0.5]], b.w * 0.022, R.key, 'butt');
  for (let i = 0; i < 11; i++) line(g, [[mx + b.w * 0.016, mb - i * b.h * 0.045], [mx + b.w * 0.04, mb - i * b.h * 0.045]], Math.max(1, b.h * 0.005), R.key, 'butt');
  line(g, [[mx + b.w * 0.04, mb], [mx + b.w * 0.04, mt + hh]], Math.max(1, b.w * 0.004), R.key, 'butt');
  line(g, [[mx - hw * 0.9, mt + hh + b.h * 0.02], [mx + hw * 0.9, mt + hh + b.h * 0.02]], b.h * 0.008, R.key, 'butt');
  rrect(g, mx - hw / 2, mt, hw, hh, hw * 0.24, R.key);
  g.strokeStyle = [0.25, 0, 0]; g.lineWidth = hw * 0.06;
  g.beginPath(); g.roundRect(mx - hw / 2 + hw * 0.08, mt + hw * 0.08, hw * 0.84, hh - hw * 0.16, hw * 0.18); g.stroke();
  const lamps = [mt + hh * 0.3, mt + hh * 0.7], lit = aspect === 'stop' ? 0 : 1;
  lamps.forEach((ly, i) => {
    circle(g, mx, ly, hw * 0.24, [0.75, 0, 0]);
    rect(g, mx - hw * 0.3, ly - hw * 0.36, hw * 0.6, hw * 0.1, R.key);
    if (i === lit) { glow(g, mx, ly, b.w * 0.22, 0.85); glow(g, mx, ly, hw * 0.5, 1); circle(g, mx, ly, hw * 0.2, 'rgba(0, 0, 0, 1)'); }
  });
}

/**
 * A harbour at night: a freighter along the far quay with its lights on, a crane reaching over
 * it, the water breaking every light into short strokes, a lamp and bollards on the near quay.
 */
export function harbourPhoto(S, b, { time = 0, seed = 'harbour' } = {}) {
  const g = S.g, r = rng(seed);
  const wl = b.y + b.h * 0.64;
  // the sky: low cloud lit from the town on the left
  wash(g, b, 0.95, 0.66, [[0.55, 0.78]]);
  glow(g, b.x + b.w * 0.15, wl, b.w * 0.5, 0.35);
  // the far quay's sheds as a dark band
  rect(g, b.x, wl - b.h * 0.06, b.w, b.h * 0.06, [0.9, 0, 0]);
  for (let i = 0; i < 6; i++) poly(g, [[b.x + b.w * (i * 0.18), wl - b.h * 0.06], [b.x + b.w * (i * 0.18 + 0.09), wl - b.h * 0.1], [b.x + b.w * (i * 0.18 + 0.18), wl - b.h * 0.06]], [0.9, 0, 0]);
  // the ship: hull with a raised bow, the bridge aft with lit windows, a funnel, masts
  const sx0 = b.x + b.w * 0.04, sx1 = b.x + b.w * 0.7, deck = wl - b.h * 0.12;
  poly(g, [[sx0, deck + b.h * 0.01], [sx1 - b.w * 0.06, deck], [sx1, deck - b.h * 0.035], [sx1 - b.w * 0.03, wl], [sx0 + b.w * 0.015, wl]], [0.95, 0, 0]);
  line(g, [[sx0 + b.w * 0.01, deck + b.h * 0.045], [sx1 - b.w * 0.04, deck + b.h * 0.04]], Math.max(1, b.h * 0.006), [0.6, 0, 0]);
  const br = { x: sx0 + b.w * 0.06, y: deck - b.h * 0.13, w: b.w * 0.15, h: b.h * 0.13 };
  rect(g, br.x, br.y, br.w, br.h, [0.88, 0, 0]);
  rect(g, br.x + br.w * 0.08, br.y - b.h * 0.05, br.w * 0.7, b.h * 0.05, [0.9, 0, 0]);
  for (let i = 0; i < 6; i++) rect(g, br.x + br.w * (0.08 + i * 0.15), br.y + br.h * 0.25, br.w * 0.09, br.h * 0.18, 'rgba(0, 0, 0, 0.85)');
  for (let i = 0; i < 4; i++) rect(g, br.x + br.w * (0.15 + i * 0.16), br.y - b.h * 0.035, br.w * 0.08, b.h * 0.018, 'rgba(0, 0, 0, 0.8)');
  rect(g, br.x + br.w * 0.35, br.y - b.h * 0.13, br.w * 0.22, b.h * 0.08, R.key);
  rect(g, br.x + br.w * 0.35, br.y - b.h * 0.11, br.w * 0.22, b.h * 0.015, [0.55, 0, 0]);
  for (const mxk of [0.38, 0.62]) {
    const mx = b.x + b.w * mxk;
    line(g, [[mx, deck], [mx, deck - b.h * 0.24]], Math.max(1, b.w * 0.004), R.key, 'butt');
    line(g, [[mx, deck - b.h * 0.2], [mx + b.w * 0.07, deck - b.h * 0.02]], Math.max(1, b.w * 0.002), R.key);
    circle(g, mx, deck - b.h * 0.245, b.h * 0.006, 'rgba(0, 0, 0, 1)');
    glow(g, mx, deck - b.h * 0.245, b.h * 0.04, 0.7);
  }
  for (let i = 0; i < 14; i++) circle(g, sx0 + b.w * (0.05 + i * 0.042), deck + b.h * 0.07, b.h * 0.006, 'rgba(0, 0, 0, 0.8)');
  // the crane: a lattice tower on the quay, its jib reaching over the ship
  const cx = b.x + b.w * 0.8, top = b.y + b.h * 0.14;
  const leg = [[cx - b.w * 0.07, wl], [cx - b.w * 0.03, top + b.h * 0.12], [cx + b.w * 0.03, top + b.h * 0.12], [cx + b.w * 0.07, wl]];
  line(g, [leg[0], leg[1]], b.w * 0.012, R.key); line(g, [leg[3], leg[2]], b.w * 0.012, R.key);
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6, t1 = (i + 1) / 6;
    const L = t => [lerp(leg[0][0], leg[1][0], t), lerp(leg[0][1], leg[1][1], t)], Rr = t => [lerp(leg[3][0], leg[2][0], t), lerp(leg[3][1], leg[2][1], t)];
    line(g, [L(t0), Rr(t1)], b.w * 0.005, R.key); line(g, [Rr(t0), L(t1)], b.w * 0.005, R.key);
  }
  rect(g, cx - b.w * 0.05, top + b.h * 0.06, b.w * 0.1, b.h * 0.07, R.key);
  rect(g, cx - b.w * 0.035, top + b.h * 0.08, b.w * 0.025, b.h * 0.02, 'rgba(0, 0, 0, 0.9)');
  line(g, [[cx - b.w * 0.04, top + b.h * 0.08], [b.x + b.w * 0.3, top + b.h * 0.01]], b.w * 0.012, R.key);
  line(g, [[cx + b.w * 0.05, top + b.h * 0.08], [cx + b.w * 0.18, top + b.h * 0.1]], b.w * 0.014, R.key);
  line(g, [[cx, top - b.h * 0.05], [b.x + b.w * 0.3, top + b.h * 0.01]], Math.max(1, b.w * 0.003), R.key);
  line(g, [[cx, top - b.h * 0.05], [cx + b.w * 0.17, top + b.h * 0.09]], Math.max(1, b.w * 0.003), R.key);
  line(g, [[cx, top - b.h * 0.05], [cx, top + b.h * 0.06]], b.w * 0.008, R.key);
  const hook = b.x + b.w * (0.42 + 0.03 * Math.sin(time * 0.6)), load = deck - b.h * 0.2 + b.h * 0.04 * Math.sin(time * 0.4);
  line(g, [[hook, top + b.h * 0.035], [hook, load]], Math.max(1, b.w * 0.002), R.key);
  rect(g, hook - b.w * 0.045, load, b.w * 0.09, b.h * 0.06, [0.88, 0, 0]);
  for (let i = 1; i < 4; i++) line(g, [[hook - b.w * 0.045 + i * b.w * 0.0225, load], [hook - b.w * 0.045 + i * b.w * 0.0225, load + b.h * 0.06]], Math.max(1, b.w * 0.002), [1, 0, 0]);
  glow(g, cx - b.w * 0.02, top + b.h * 0.09, b.w * 0.07, 0.8);
  // water: dark, the lights broken into strokes below each of them
  g.fillStyle = linear(g, 0, wl, 0, b.y + b.h, [[0, [0.84, 0, 0]], [1, [0.95, 0, 0]]]);
  g.fillRect(b.x, wl, b.w, b.h - (wl - b.y));
  const step = Math.floor(time * 12 + 1e-6);
  const lights = [[br.x + br.w * 0.4, 0.5], [b.x + b.w * 0.38, 0.35], [b.x + b.w * 0.62, 0.35], [cx - b.w * 0.02, 0.6], [b.x + b.w * 0.12, 0.3]];
  for (const [lx, a] of lights) {
    for (let i = 0; i < 12; i++) {
      const y = wl + b.h * 0.012 + i * b.h * 0.022, wob = Math.sin(step * 0.9 + i * 1.7 + lx) * b.w * 0.006;
      const l = b.w * (0.012 + r() * 0.02) * (1 + i * 0.05);
      rect(g, lx - l / 2 + wob, y, l, Math.max(1, b.h * 0.006), `rgba(0, 0, 0, ${(a * (1 - i / 14)).toFixed(3)})`);
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = b.x + r() * b.w, y = wl + Math.pow(r(), 1.3) * (b.h - (wl - b.y)), l = (0.5 + r() * 2) * b.w * 0.015;
    rect(g, x + Math.sin(step * 0.5 + i) * b.w * 0.004, y, l, Math.max(1, b.h * 0.004), `rgba(0, 0, 0, ${(0.15 + r() * 0.25).toFixed(3)})`);
  }
  // the near quay: stone edge, bollards, a lamp
  rect(g, b.x, b.y + b.h * 0.9, b.w, b.h * 0.1, [0.96, 0, 0]);
  rect(g, b.x, b.y + b.h * 0.9, b.w, b.h * 0.008, [0.6, 0, 0]);
  for (const k of [0.12, 0.5]) { rrect(g, b.x + b.w * k, b.y + b.h * 0.86, b.w * 0.035, b.h * 0.05, b.w * 0.01, R.key); rect(g, b.x + b.w * (k - 0.006), b.y + b.h * 0.86, b.w * 0.047, b.h * 0.01, R.key); }
  lamp(g, { x: b.x + b.w * 0.93, y: b.y + b.h * 0.92, h: b.h * 0.62 });
}

/**
 * A platform at night, looking along a train that waits under the roof: its coaches recede to the
 * right with their windows lit and their numbers on plates (`numbers`, one per coach, '' for none);
 * the roof's columns and hanging lamps stand between us and the train; people wait on the platform
 * as dark figures against the windows; the far end opens into lit haze. Returns the coaches'
 * number plates as boxes, for a magnifier to find.
 */
export function platform(S, b, { time = 0, numbers = ['1', '2', '', '4', '5'], seed = 'platform', people = true } = {}) {
  const g = S.g, r = rng(seed);
  const vx = b.x + b.w * 0.93, vy = b.y + b.h * 0.42;
  const X = t => b.x + b.w * t, Y = t => b.y + b.h * t;
  const toV = ([x, y], k) => [lerp(x, vx, k), lerp(y, vy, k)];
  // real distance along the train (in coach lengths) to depth in the picture
  const kOf = d => d / (d + 2.2);
  // the dark of the hall, and the haze at its open end
  wash(g, b, 0.95, 0.8);
  glow(g, vx, vy, b.h * 0.55, 0.62);
  glow(g, vx, vy - b.h * 0.02, b.h * 0.18, 0.5);
  // the roof: girders across it, closer together into the distance
  const roofNear = [X(-0.1), Y(0.04)];
  for (let i = 0; i < 9; i++) {
    const k = kOf(i * 0.55), [gx, gy] = toV(roofNear, k);
    line(g, [[b.x - b.w * 0.1, gy - b.h * 0.12 * (1 - k)], [gx + b.w * 0.42 * (1 - k), gy + b.h * 0.02]], Math.max(1, b.h * 0.012 * (1 - k)), R.key);
  }
  // the train: coach by coach along its side, from beyond the left edge into the distance
  const top = [X(-0.1), Y(0.12)], bot = [X(-0.1), Y(0.8)];
  const plates = [];
  const side = (d, t) => { const k = kOf(d); const a = toV(top, k), c = toV(bot, k); return [a[0], lerp(a[1], c[1], t)]; };
  const quad = (d0, d1, t0, t1, recipe) => poly(g, [side(d0, t0), side(d1, t0), side(d1, t1), side(d0, t1)], recipe);
  for (let i = 0; i < 6; i++) {
    const d0 = i + 0.012, d1 = i + 1 - 0.012, at = f => lerp(d0, d1, f);
    quad(d0, d1, 0, 1, [0.8 + (i % 2) * 0.04, 0, 0]);
    quad(d0, d1, 0, 0.07, [0.96, 0, 0]);
    quad(d0, d1, 0.5, 0.535, [0.45, 0, 0]);
    quad(d0, d1, 0.9, 1, [0.97, 0, 0]);
    // doors at both ends with a small lit window, six windows between
    for (const [fa, fb] of [[0.015, 0.085], [0.915, 0.985]]) {
      quad(at(fa), at(fb), 0.1, 0.9, [0.92, 0, 0]);
      quad(at(fa + 0.018), at(fb - 0.018), 0.2, 0.38, [0.35, 0, 0]);
    }
    for (let w = 0; w < 6; w++) {
      const fa = 0.12 + w * 0.13, fb = fa + 0.095;
      quad(at(fa), at(fb), 0.17, 0.45, [0.04 + r() * 0.16, 0, 0]);
      quad(at(fa), at(fb), 0.17, 0.2, [0.5, 0, 0]);
    }
    // the coach's number plate: a light panel low on its side
    if (i < numbers.length) {
      const pc = side(at(0.5), 0.68), h0 = side(at(0.5), 0)[1], h1 = side(at(0.5), 1)[1];
      const ph = (h1 - h0) * 0.15, pw = ph * 1.05 * (1 - kOf(at(0.5)) * 0.3);
      rect(g, pc[0] - pw / 2, pc[1] - ph / 2, pw, ph, [0.05, 0, 0]);
      g.strokeStyle = [0.7, 0, 0]; g.lineWidth = Math.max(0.6, ph * 0.05);
      g.strokeRect(pc[0] - pw / 2 + ph * 0.06, pc[1] - ph / 2 + ph * 0.06, pw - ph * 0.12, ph * 0.88);
      if (numbers[i]) {
        g.save();
        g.font = `700 ${(ph * 0.74).toFixed(1)}px Oswald, sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = R.key; g.fillText(numbers[i], pc[0], pc[1] + ph * 0.04);
        g.restore();
      }
      plates.push({ x: pc[0], y: pc[1], w: pw, h: ph, number: numbers[i] });
    }
    // the lamps' light along the roof of the coach
    g.save(); g.globalAlpha = 0.45; line(g, [side(d0, 0.075), side(d1, 0.075)], Math.max(1, b.h * 0.004 * (1 - kOf(d0))), 'rgba(0, 0, 0, 1)'); g.restore();
  }
  // the platform: wet stone, lighter under the lamps, the lit windows mirrored in it
  const edge = [X(-0.1), Y(0.86)];
  const floor = [[X(-0.1), Y(1.02)], [X(1.05), Y(1.02)], [vx, vy + b.h * 0.01], toV(edge, 0.001)];
  g.fillStyle = linear(g, 0, vy, 0, b.y + b.h, [[0, [0.42, 0, 0]], [0.5, [0.66, 0, 0]], [1, [0.84, 0, 0]]]);
  g.beginPath(); floor.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill();
  poly(g, [toV(bot, 0), toV(bot, 0.999), toV(edge, 0.999), toV(edge, 0)], [0.97, 0, 0]);
  line(g, [toV([X(-0.1), Y(0.9)], 0), toV([X(-0.1), Y(0.9)], 0.995)], Math.max(1, b.h * 0.007), 'rgba(0, 0, 0, 0.55)');
  for (let i = 0; i < 5; i++) for (let w = 0; w < 6; w += 2) {
    const d = i + 0.12 + w * 0.13 + 0.1, k = kOf(d), [wx, wy] = toV([X(-0.1), Y(0.9)], k), rh = b.h * 0.16 * (1 - k);
    g.fillStyle = linear(g, 0, wy, 0, wy + rh, [[0, 'rgba(0, 0, 0, 0.32)'], [1, 'rgba(0, 0, 0, 0)']]);
    g.fillRect(wx - b.w * 0.02 * (1 - k), wy, b.w * 0.04 * (1 - k), rh);
  }
  // the roof's columns along the platform's edge, one to a coach, so they never hide a number
  const colFoot = [X(-0.1), Y(1.3)], colTop = [X(-0.1), Y(-0.3)];
  for (const d of [6, 5, 4, 3, 2]) {
    const k = kOf(d), [cx, cf] = toV(colFoot, k), ct = toV(colTop, k)[1], wd = b.w * 0.026 * (1 - k);
    rect(g, cx - wd / 2, ct, wd, cf - ct, [0.97, 0, 0]);
    rect(g, cx - wd * 0.8, cf - wd * 1.4, wd * 1.6, wd * 1.4, [1, 0, 0]);
    line(g, [[cx, ct + (cf - ct) * 0.2], [cx + wd * 3.2, ct + (cf - ct) * 0.1]], wd * 0.35, [0.97, 0, 0]);
    line(g, [[cx, ct + (cf - ct) * 0.2], [cx - wd * 3.2, ct + (cf - ct) * 0.1]], wd * 0.35, [0.97, 0, 0]);
    g.save(); g.globalAlpha = 0.3; rect(g, cx + wd * 0.22, ct, wd * 0.12, cf - ct, 'rgba(0, 0, 0, 1)'); g.restore();
    // the pool of the lamp at its foot
    g.save(); g.translate(cx, cf); g.scale(2.2, 0.32); glow(g, 0, 0, b.h * 0.2 * (1 - k), 0.4); g.restore();
  }
  // lamps: glass globes hanging from the roof over the platform
  const lampLine = [X(0.24), Y(0.1)];
  for (const d of [3.2, 2.1, 1.2, 0.45]) {
    const k = kOf(d), [lx, ly] = toV(lampLine, k), gr = b.h * 0.026 * (1 - k);
    line(g, [[lx, ly - b.h * 0.12 * (1 - k)], [lx, ly]], Math.max(1, b.w * 0.0025), R.key);
    glow(g, lx, ly + gr, b.h * 0.3 * (1 - k * 0.7), 0.6);
    circle(g, lx, ly + gr, gr, 'rgba(0, 0, 0, 1)');
    rect(g, lx - gr * 0.8, ly - gr * 0.1, gr * 1.6, gr * 0.45, R.key);
  }
  // the station's name, on a board hung from the roof
  {
    const k = kOf(0.95), [sx, sy] = toV([X(0.5), Y(0.08)], k), sw = b.w * 0.2 * (1 - k), sh = sw * 0.26;
    for (const e of [-0.36, 0.36]) line(g, [[sx + sw * e, sy - b.h * 0.08], [sx + sw * e, sy]], Math.max(1, b.w * 0.002), R.key);
    rect(g, sx - sw / 2, sy, sw, sh, [0.07, 0, 0]);
    g.strokeStyle = [0.92, 0, 0]; g.lineWidth = sh * 0.07; g.strokeRect(sx - sw / 2 + sh * 0.1, sy + sh * 0.1, sw - sh * 0.2, sh * 0.8);
    g.save();
    g.font = `700 ${(sh * 0.56).toFixed(1)}px Oswald, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = R.key; g.fillText('NORD', sx, sy + sh * 0.54);
    g.restore();
  }
  // people: a man in a hat with a case close by, someone walking down, a woman waiting further on
  if (people) {
    const step = Math.floor(time * 12 + 1e-6) / 12;
    const walk = [X(0.5), Y(1.25)];
    const far = toV(walk, kOf(3.4));
    figure(g, { x: far[0], y: far[1], h: b.h * 0.62 * (1 - kOf(3.4)), pose: 'wait', facing: -1, hat: false, coat: 0.97 });
    const dw = 1.5 - step * 0.05, mid = toV(walk, kOf(dw));
    figure(g, { x: mid[0], y: mid[1], h: b.h * 0.62 * (1 - kOf(dw)), pose: 'walk', phase: step * 1.3, facing: -1, hat: true, coat: 0.98 });
    figure(g, { x: X(0.15), y: Y(1.0), h: b.h * 0.64, pose: 'wait', facing: 1, hat: true, bag: true, coat: 0.98 });
  }
  return plates;
}
