/**
 * woodcut motifs: what is carved, as operations on a Block (woodcut.js). Each builder inks its
 * shape (wood left standing) and cuts into it the way a carver would: skies in long V-tool lines
 * that ring a low sun and swell as they near the light, hills in lines that follow their ridges
 * with the light along the crest, water in broken horizontal cuts that open into a column of
 * glitter under the sun, trees with flecks of light on the side towards it, grass, fields in
 * furrows, houses with windows cut through to the colour block behind them. Sizes are in px of
 * the sheet unless named in vmin; `at` and `dur` time the carving.
 *
 * Study builders (once, in a layout): sky, sun, ridge, water, tree, pine, grass, field, house,
 * cottage, church, path, ribbon, roundel. Movers (each frame, drawn on the mask): boat, birds, smoke.
 */
import { Shape, poly, ellipse, rect, ridgeLine, wobbly, clamp, lerp, smooth, rng, spline, vn, sway } from './woodcut.js';
import { dirAngle, light, reliefTone, dirContour, mkCut, drawCuts } from './gouge.js';

const TAU = Math.PI * 2;
/** Blends two directions as vectors (lines have no sign, so b is turned to agree with a). */
function blendDir(a, b, w) {
  let bx = Math.cos(b), by = Math.sin(b);
  const ax = Math.cos(a), ay = Math.sin(a);
  if (ax * bx + ay * by < 0) { bx = -bx; by = -by; }
  return Math.atan2(ay * (1 - w) + by * w, ax * (1 - w) + bx * w);
}
/** y of a polyline [[x, y], …] (sorted by x) at x. */
export function yAt(line, x) {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) if (line[i][0] >= x) { const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return lerp(y0, y1, (x - x0) / Math.max(1e-6, x1 - x0)); }
  return line[line.length - 1][1];
}
const slopeAt = (line, x, h = 6) => Math.atan2(yAt(line, x + h) - yAt(line, x - h), 2 * h);

/**
 * A sky over `box` [x0, y0, x1, y1] down to the horizon y1, carved round a low sun [sx, sy]:
 * rings close round it out to `ring` px, and beyond them long V-tool lines that come in flat,
 * rise over the light and settle again, like water round a stone. The cuts are widest (the sky
 * lightest) near the sun (`glow` px) and in a band along the horizon (`band` px); `dark` is the
 * tone at the top.
 */
export function sky(B, { box, sun, ring = 200, glow = 300, band = 120, bandK = 0.55, dark = 0.08, sp = 1.05, wmax = 0.92, at = 0.1, dur = 1.6, seed = 'sky', shape: within = null, flowSp = null }) {
  const [x0, y0, x1, y1] = box, [sx, sy] = sun, R2 = ring * ring;
  const shape = within || rect(x0, y0, x1 - x0, y1 - y0);
  const dir = (x, y) => {
    const dx = x - sx, dy = y - sy, r2 = dx * dx + dy * dy;
    if (r2 < R2) return Math.atan2(dy, dx) + Math.PI / 2;
    const r4 = r2 * r2, px = (2 * R2 * dx * dy) / r4, py = 1 - (R2 * (dx * dx - dy * dy)) / r4;
    return Math.atan2(-px, py) + 0.025 * Math.sin(x / 230 + y / 140);
  };
  const tone = (x, y) => {
    const r = Math.hypot(x - sx, y - sy);
    return clamp(dark + 1.05 * Math.exp(-Math.max(0, r - ring * 0.25) / glow) + bandK * Math.exp(-(y1 - y) / band));
  };
  B.hatch(shape, { dir, tone, sp, wmax: sp * wmax, lo: 0.14, hi: 1.02, gamma: 1.2, seg: [9, 34], gap: [0.2, 0.7], kind: 'v', at, dur, key: [sx, sy, Math.hypot(x1 - x0, y1 - y0)], speed: 1700, seed, swell: 0.22 });
  return { shape, tone };
}

/**
 * A river from the horizon at (x, hz) to the block's foot `y1`, meandering by `swing` px, `w0`
 * px wide far off and `w1` near; returns its shape and its two banks' edges (top to bottom).
 */
export function river({ x, hz, y1, xb, w0, w1, swing = 0, n = 28 }) {
  const left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = lerp(hz, y1, Math.pow(t, 1.15)), c = lerp(x, xb, t * t) + swing * Math.sin(t * Math.PI * 1.25) * t, w = lerp(w0, w1, Math.pow(t, 1.35));
    left.push([c - w / 2, y]); right.push([c + w / 2, y]);
  }
  left[left.length - 1][1] += 8; right[right.length - 1][1] += 8;
  return { shape: poly([...left, ...right.slice().reverse()]), left, right };
}

/** The sun: a disc cut clean out of the block (`r` px), the colour block `plate` under it. */
export function sun(B, { x, y, r, plate = 0, at = 0.1, rays = 0, rayLen = 2.2 }) {
  const disc = ellipse(x, y, r, r, 0, 96);
  B.open(disc, { at });
  if (plate != null) B.plate(plate, ellipse(x, y, r * 1.01, r * 1.01, 0, 96), { at: at + 0.15, dur: 0.4 });
  if (rays) {
    const u = B.F.u, list = [];
    for (let i = 0; i < rays; i++) { const a = (i / rays) * TAU + 0.2; const r0 = r * 1.18, r1 = r * (1.18 + rayLen * (i % 2 ? 0.6 : 1)); list.push({ pts: [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1]], w: 0.9, kind: 'v', smooth: false }); }
    B.lines(list, { at: at + 0.2, dur: 0.5, key: [x, y, r * 4] });
  }
  return disc;
}

/**
 * A range of hills: inked from its ridge `line` ([[x, y], …], left to right) down to `bottom`,
 * then cut in lines that follow the ridge and flatten lower down; the light catches the crest
 * (`rim` px deep) and the slopes towards `sunX`.
 */
export function ridge(B, { line, bottom, sunX = null, rim = 50, sp = 0.95, wmax = 0.8, flat = 0.45, at = 0.6, dur = 1.2, seed = 'ridge', base = 0.06, plate = null }) {
  const pts = [...line, [line[line.length - 1][0], bottom], [line[0][0], bottom]];
  const shape = poly(pts);
  B.ink(shape);
  if (plate != null) B.plate(plate, shape, { at });
  const depth = bottom - Math.min(...line.map(p => p[1]));
  const dir = (x, y) => { const d = y - yAt(line, x); return blendDir(slopeAt(line, x, 14), 0, clamp(d / (depth * flat))); };
  const tone = (x, y) => {
    const d = y - yAt(line, x), s = slopeAt(line, x, 10);
    const toward = sunX == null ? 0 : clamp(0.5 + 0.9 * Math.sin(s) * Math.sign(sunX - x));
    return clamp(base + 0.95 * Math.exp(-d / rim) + 0.32 * toward * Math.exp(-d / (rim * 3.5)));
  };
  B.hatch(shape, { dir, tone, sp, wmax: sp * wmax, lo: 0.2, hi: 1, gamma: 1.2, seg: [3, 12], gap: [0.3, 1], kind: 'v', at, dur, key: 'lights', speed: 1100, seed });
  return { shape, tone };
}

/**
 * Water from the horizon `hz` to `y1` across [x0, x1]: inked, then broken horizontal cuts that
 * ripple; under the sun (x `sx`) they open into a column of glitter `w0` px wide at the
 * horizon, `w1` at the bottom; `plate` puts a colour block under the column.
 */
export function water(B, { x0, x1, hz, y1, sx, w0 = 40, w1 = 260, sp = 0.8, at = 0.5, dur = 1.4, seed = 'water', plate = 1, calm = 0.3, shape = null }) {
  const sh = shape || rect(x0, hz, x1 - x0, y1 - hz);
  B.ink(sh);
  const col = y => lerp(w0, w1, Math.pow(clamp((y - hz) / (y1 - hz)), 0.8));
  if (plate != null) {
    const n = 24, L = [], R = [];
    for (let i = 0; i <= n; i++) { const y = lerp(hz, y1, i / n), w = col(y) * 1.25; L.push([sx - w, y]); R.push([sx + w, y]); }
    B.plate(plate, poly([...L, ...R.reverse()]), { at: at + 0.2, dur: 0.5 });
  }
  const dir = (x, y) => 0.035 * Math.sin(x / 90 + y / 23) + 0.02 * Math.sin(x / 31 - y / 11);
  const tone = (x, y) => {
    const f = clamp((y - hz) / (y1 - hz)), c = Math.exp(-Math.pow((x - sx) / col(y), 2));
    const glit = 0.65 + 0.35 * vn(x / 37 + y * 0.31, 4);
    return clamp(calm + 0.18 * f + 0.95 * c * glit);
  };
  B.hatch(sh, { dir, tone, sp, wmax: sp * 0.95, lo: 0.16, hi: 0.95, gamma: 1, seg: [1.2, 7], gap: [0.4, 1.6], kind: 'v', at, dur, key: 'lights', speed: 1300, seed, swell: 0.3, dtest: 0.5 });
  return { shape: sh, tone };
}

/**
 * A broad-leaved tree: trunk from (x, y) up `h` px leaning `lean`, a crown of bumpy lobes; inked
 * black, then flecks of light cut on the side facing `light` [lx, ly] (a direction).
 */
export function tree(B, { x, y, h, lean = 0, crown = 0.42, lightDir = [1, -0.4], at = 1, dur = 1, seed = 'tree', sp = 0.95, lobes = 7, plate = null, halo = 0, flecks = 1, leaf = -0.55 }) {
  const r = rng(seed), u = B.F.u;
  const top = [x + lean * h, y - h * 0.62];
  const tw = h * 0.045;
  const trunk = poly([[x - tw * 1.6, y + 4], [x - tw, y - h * 0.1], [top[0] - tw * 0.5, top[1]], [top[0] + tw * 0.5, top[1]], [x + tw, y - h * 0.1], [x + tw * 1.7, y + 4]], true, 5);
  const cr = h * crown, cx = top[0], cy = top[1] - cr * 0.55;
  const lobesS = [];
  for (let i = 0; i < lobes; i++) { const a = (i / lobes) * TAU + r() * 0.5; const d = cr * (0.45 + r() * 0.25); lobesS.push(ellipse(cx + Math.cos(a) * d * 1.1, cy + Math.sin(a) * d * 0.8, cr * (0.42 + r() * 0.18), cr * (0.36 + r() * 0.14), r() * 3)); }
  lobesS.push(ellipse(cx, cy, cr * 0.75, cr * 0.62));
  let crownS = lobesS[0]; for (let i = 1; i < lobesS.length; i++) crownS = crownS.plus(lobesS[i]);
  // branches into the crown
  const br = [];
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.5 + (r() - 0.5) * 0.3; const L = cr * (0.6 + r() * 0.3); br.push(poly([[top[0] - tw * 0.4, top[1] + tw], [top[0] + Math.cos(a) * L - tw * 0.15, top[1] + Math.sin(a) * L], [top[0] + Math.cos(a) * L + tw * 0.15, top[1] + Math.sin(a) * L], [top[0] + tw * 0.4, top[1] + tw]])); }
  const shapes = [trunk, crownS, ...br];
  if (halo) { let all = shapes[0]; for (let i = 1; i < shapes.length; i++) all = all.plus(shapes[i]); B.halo(all, { w: halo, at }); }
  for (const s of shapes) B.ink(s);
  if (plate != null) B.plate(plate, crownS, { at });
  const L = light(lightDir[0], lightDir[1], 0.55);
  const reg = crownS.region(2);
  const relief = reliefTone(reg, L, { R: cr * 0.55, amb: 0, k: 1.15 });
  const tone = (px, py) => clamp((relief(px, py) * (0.5 + 0.5 * vn(px / 23 + py / 31, 7)) - 0.05) * flecks);
  // leaves in clumps: short cuts all leaning one way, a scallop of them where a clump catches the light
  B.hatch(crownS, { dir: (px, py) => leaf + 0.35 * Math.sin(px / 47 + py / 33) + 0.25 * Math.sin(Math.atan2(py - cy, px - cx) * 3), tone, sp, wmax: sp * 0.95, lo: 0.24, hi: 0.85, seg: [0.7, 1.9], gap: [0.4, 1.2], kind: 'v', at, dur, key: 'lights', speed: 700, seed: `${seed}-c`, jit: 0.3, dtest: 0.75 });
  // the trunk's lit edge
  const side = Math.sign(lightDir[0]) || 1, list = [];
  for (let k = 0; k < 6; k++) { const f0 = 0.08 + k * 0.1; const pa = [lerp(x, top[0], f0) + side * tw * 0.45, lerp(y, top[1], f0)], pb = [lerp(x, top[0], f0 + 0.08) + side * tw * 0.35, lerp(y, top[1], f0 + 0.08)]; list.push({ pts: [pa, pb], w: tw * 0.3 / u, kind: 'v', smooth: false }); }
  B.lines(list, { at: at + 0.2, dur: dur * 0.6, key: 'up' });
  return { crown: crownS, cx, cy, cr };
}

/** A pine: tiers of drooping boughs on a straight stem, inked; nicks of light on the `side` (±1). */
export function pine(B, { x, y, h, w = h * 0.36, tiers = 6, side = 1, at = 1, dur = 0.8, seed = 'pine', u = B.F.u }) {
  const r = rng(seed), pts = [[x, y - h]];
  for (let i = 0; i < tiers; i++) {
    const f = (i + 1) / tiers, yy = y - h + h * f * 0.92, ww = w * (0.18 + 0.82 * f) * (0.9 + r() * 0.2);
    pts.push([x + ww * 0.5, yy - h * 0.06], [x + ww, yy + h * 0.015], [x + ww * 0.38, yy - h * 0.02]);
  }
  const right = pts.slice(1), left = right.map(([px, py]) => [2 * x - px + (r() - 0.5) * 2, py]).reverse();
  const shape = poly([pts[0], ...right, [x + w * 0.06, y], [x - w * 0.06, y], ...left]);
  B.ink(shape);
  const list = [];
  for (let i = 0; i < tiers; i++) {
    const f = (i + 1) / tiers, yy = y - h + h * f * 0.92, ww = w * (0.18 + 0.82 * f);
    for (let k = 0; k < 2 + i; k++) { const t = 0.25 + 0.6 * r(); const px = x + side * ww * t * 0.9, py = yy - h * 0.035 * (1 - t) + h * 0.01; list.push({ pts: [[px - side * ww * 0.18, py - h * 0.022], [px, py]], w: 0.32, kind: 'v', smooth: false }); }
  }
  B.lines(list, { at, dur, key: 'down' });
  return shape;
}

/** Grass: blades cut upward from a bank's edge along `line` (white V-cuts fanning a little). */
export function grass(B, { line, n = 40, h = 30, at = 1.2, dur = 0.8, seed = 'grass', lean = 0.25, w = 0.38 }) {
  const r = rng(seed), list = [];
  const x0 = line[0][0], x1 = line[line.length - 1][0];
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + r() * 0.8) / n), y = yAt(line, x) + 6 + r() * h * 0.4, hh = h * (0.5 + r() * 0.7), a = -Math.PI / 2 + (r() - 0.5) * 0.7 + lean * (r() - 0.3);
    list.push({ pts: [[x, y], [x + Math.cos(a) * hh * 0.5 + (r() - 0.5) * 4, y + Math.sin(a) * hh * 0.5], [x + Math.cos(a) * hh, y + Math.sin(a) * hh]], w, kind: 'v' });
  }
  return B.lines(list, { at, dur, key: 'left' });
}

/** Furrows of a field in shape `shape` running to the vanishing point `vp` [x, y]: white cuts, wider near. */
export function field(B, { shape, vp, n = 18, at = 0.8, dur = 1, seed = 'field', w = [0.15, 1.1], plate = null }) {
  B.ink(shape);
  if (plate != null) B.plate(plate, shape, { at });
  const [x0, y0, x1, y1] = shape.bbox, list = [], reg = shape.region(2);
  const r = rng(seed), bend = (x1 - x0) * (r() - 0.5) * 0.2;
  for (let i = 0; i <= n; i++) {
    const bx = lerp(x0 - (x1 - x0) * 0.4, x1 + (x1 - x0) * 0.4, i / n), pts = [];
    const wobble = r() * 0.9 + 0.2;
    for (let k = 0; k <= 56; k++) {
      const t = k / 56, y = lerp(vp[1], y1 + 20, t);
      const x = lerp(vp[0], bx, t) + bend * Math.sin(t * Math.PI) + wobble * B.F.u * 0.24 * Math.sin(t * Math.PI * 3);
      if (reg.inside(x, y)) pts.push([x, y]);
    }
    if (pts.length < 4) continue;
    const widths = pts.map((_, k) => lerp(w[0], w[1], k / (pts.length - 1)) * (0.79 + r() * 0.34));
    list.push({ pts, w: widths, kind: 'v', smooth: false });
    // Broken secondary cuts along the crest of each furrow. Their width and
    // spacing open out with the perspective of the main stroke.
    for (let k = 2; k < pts.length - 1; k += 2 + Math.floor(r() * 3)) {
      const [x, y] = pts[k], d = B.F.u * widths[k];
      const tip = [x + d * (2.1 + r()), y - d * (0.7 + r())];
      if (!reg.inside(...tip)) continue;
      list.push({ pts: [[x + 0.8 * d, y], tip], w: widths[k] * 0.42, kind: 'v', smooth: false });
    }
  }
  return B.lines(list, { at, dur, key: 'left' });
}

/**
 * A house: walls `w`×`h` px standing on (x, y) (bottom middle), a roof of pitch `pitch`; inked,
 * planks of light cut along the roof on the lit `side`, windows cut through (the colour block
 * `glow` shows in them: lamplight). Returns its silhouette.
 */
export function house(B, { x, y, w, h, roof = 0.55, side = 1, windows = 2, door = true, glow = 1, at = 1, dur = 0.6, seed = 'house', chimney = true }) {
  const u = B.F.u, r = rng(seed), rh = w * roof;
  const walls = rect(x - w / 2, y - h, w, h);
  const roofS = poly([[x - w / 2 - w * 0.08, y - h + 1], [x, y - h - rh], [x + w / 2 + w * 0.08, y - h + 1]]);
  B.ink(walls); B.ink(roofS);
  if (chimney) B.ink(rect(x + side * w * 0.2 - w * 0.06, y - h - rh * 0.85, w * 0.12, rh * 0.6));
  const list = [];
  for (let k = 1; k < 6; k++) { const f = k / 6; const a = [x, y - h - rh + 3], b = [x + side * (w / 2 + w * 0.06), y - h + 1]; const p0 = [lerp(a[0], b[0], f * 0.2), lerp(a[1], b[1], f * 0.2)]; list.push({ pts: [[p0[0] + side * 2, p0[1] + rh * f * 0.75], [lerp(a[0], b[0], 0.95) - side * 2, lerp(a[1], b[1], 0.95) - rh * (1 - f) * 0.02 + rh * f * 0.02]], w: 0.22, kind: 'v', smooth: false }); }
  B.lines(list, { at, dur, key: 'left' });
  const holes = [];
  const ww = w * 0.16, wh = h * 0.3;
  for (let i = 0; i < windows; i++) { const wx = x - w / 2 + w * (i + 0.5) / windows - ww / 2 + (door && windows === 1 ? -w * 0.18 : 0), wy = y - h * 0.72; holes.push(rect(wx, wy, ww, wh)); }
  if (door) holes.push(rect(x + (windows === 1 ? w * 0.08 : -w * 0.08), y - h * 0.42, w * 0.16, h * 0.42));
  holes.forEach((s, i) => { B.open(s, { at: at + 0.1 + i * 0.05 }); if (glow != null && (i < windows)) B.plate(glow, s, { at: at + 0.2 }); });
  return { walls, roof: roofS };
}

/** A path or road: a band cleared between `left` and `right` edge lines (white), a few ridges left. */
export function path(B, { left, right, at = 1, dur = 0.8, seed = 'path', sp = 1 }) {
  const shape = poly([...left, ...right.slice().reverse()]);
  B.clear(shape, { sp, at, dur, ridges: 0.5, seed, key: 'down', angle: Math.PI / 2 });
  return shape;
}

/**
 * A banderole for a name: a band from x0 to x1, `h` px deep about y, its ends folded back behind
 * it and forked. It is cleared white inside an edge of wood left standing (`edge` vmin), the
 * turned-back ends shaded with kept lines and the folds left black; carved in from the left from
 * `at` over `dur`. Returns the band's box [x, y, w, h].
 */
export function ribbon(B, o) { const R = ribbonOf(B.F.u, o); B.draw(R.draw); return R.box; }

/** The banderole as {box, draw(g, t), outer [x, y, w, h]}, to draw it each frame over the block. */
export function ribbonOf(u, { x0, x1, y, h, at = 0.4, dur = 0.5, edge = 0.55, seed = 'ribbon' }) {
  const e = edge * u, tail = h * 1.25, drop = h * 0.42, fold = h * 0.34, notch = h * 0.34;
  const top = y - h / 2, bot = y + h / 2;
  const P2 = pts => { const p = new Path2D(); pts.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py))); p.closePath(); return p; };
  const mainPts = [[x0, top], [x1, top], [x1, bot], [x0, bot]];
  const tailL = [[x0 + fold, top + drop], [x0 - tail, top + drop], [x0 - tail + notch, y + drop], [x0 - tail, bot + drop], [x0 + fold, bot + drop]];
  const tailR = tailL.map(([px, py]) => [x0 + x1 - px, py]);
  const foldL = [[x0, bot], [x0 + fold, bot], [x0 + fold, bot + drop]], foldR = foldL.map(([px, py]) => [x0 + x1 - px, py]);
  const main = P2(mainPts), tails = [P2(tailL), P2(tailR)], folds = [P2(foldL), P2(foldR)];
  // shade on the turned-back ends: kept lines along them, thinning toward the open end
  const r = rng(seed), shade = [];
  for (const [sgn, xa] of [[1, x0], [-1, x1]]) {
    for (let k = 1; k <= 3; k++) {
      const yy = top + drop + (h * k) / 4 + (r() - 0.5) * 0.3 * u, xs = xa + sgn * fold * 0.6, xe = xa - sgn * (tail - notch * (1 - Math.abs(k - 2) / 1.6) - 0.8 * u);
      const pts = []; for (let i = 0; i <= 10; i++) pts.push([lerp(xs, xe, i / 10), yy + Math.sin(i / 10 * Math.PI) * 0.25 * u * (r() - 0.5)]);
      shade.push(mkCut(pts, pts.map((_, i) => lerp(0.42, 0.08, i / 10) * u), { kind: 'k', seed: r() * 100 }));
    }
  }
  const x00 = x0 - tail - 2 * e, span = x1 - x0 + 2 * tail + 4 * e;
  const draw = (g, t) => {
    const k = clamp((t - at) / dur);
    if (k <= 0) return;
    g.save();
    g.beginPath(); g.rect(x00, top - 4 * e, span * smooth(0, 1, k), h + drop + 8 * e); g.clip();
    g.lineJoin = 'round'; g.lineWidth = 2 * e; g.fillStyle = '#000'; g.strokeStyle = '#000';
    for (const p of [...tails, ...folds, main]) { g.stroke(p); g.fill(p); }
    g.fillStyle = '#fff'; for (const p of tails) g.fill(p);
    drawCuts(g, shade, { color: '#000' });
    g.fillStyle = '#000'; for (const p of folds) g.fill(p);
    g.stroke(main); g.fillStyle = '#fff'; g.fill(main);
    g.restore();
  };
  return { box: [x0, top, x1 - x0, h], outer: [x00, top - e, span, h + drop + 2 * e], draw };
}

/**
 * A cottage standing on (x, y) (bottom middle): whitewashed walls `w`×`h` px inside an edge of
 * wood, dark windows and door, and a roof of pitch `roof` either printed from colour block
 * `plate` (0 red tiles, 1 ochre thatch) with its courses kept as black lines, or left black with planks of light cut on
 * the lit `side`; a chimney. Returns the chimney's top.
 */
export function cottage(B, { x, y, w, h, roof = 0.62, side = 1, red = true, plate = red ? 0 : null, windows = 1, door = true, at = 1, dur = 0.5, seed = 'cot', chimney = true }) {
  const u = B.F.u, e = 0.4 * u, rh = w * roof, eave = w * 0.1, r = rng(seed);
  const wall = rect(x - w / 2, y - h, w, h), roofS = poly([[x - w / 2 - eave, y - h + 0.3 * u], [x, y - h - rh], [x + w / 2 + eave, y - h + 0.3 * u]]);
  const cx = x + side * w * 0.22, ctop = y - h - rh * 0.92;
  // the silhouette stands from the start (the sky's cuts stop at it); then the walls are cleared
  if (chimney) B.ink(rect(cx - w * 0.07 - e, ctop - e, w * 0.14 + 2 * e, rh * 0.8 + e));
  B.ink(rect(x - w / 2 - e, y - h - e, w + 2 * e, h + 2 * e));
  B.ink(poly([[x - w / 2 - eave - e * 1.6, y - h + 0.3 * u + e], [x, y - h - rh - e * 1.8], [x + w / 2 + eave + e * 1.6, y - h + 0.3 * u + e]]));
  B.clear(wall, { sp: 0.55, at, dur: dur * 0.6, key: 'down', angle: Math.PI / 2, ridges: 0, seed: `${seed}w` });
  // windows and door: dark holes in the white
  const ww = w * 0.2, wh = h * 0.3;
  for (let i = 0; i < windows; i++) { const wx = x - w / 2 + w * (i + 0.5) / windows - ww / 2 + (door && windows === 1 ? -side * w * 0.2 : 0); B.ink(rect(wx, y - h * 0.74, ww, wh)); }
  if (door) B.ink(rect(x + (windows === 1 ? side * w * 0.12 : 0) - w * 0.09, y - h * 0.5, w * 0.18, h * 0.5));
  if (plate != null) {
    B.clear(roofS, { sp: 0.55, at: at + dur * 0.4, dur: dur * 0.6, key: 'down', angle: 0, ridges: 0, seed: `${seed}r` });
    B.plate(plate, roofS, { at: at + dur, dur: 0.4 });
    const list = [];
    for (let k = 1; k < 5; k++) { const f = k / 5, yy = y - h - rh + rh * f, half = (w / 2 + eave) * f; list.push({ pts: [[x - half + 0.5 * u, yy], [x + half - 0.5 * u, yy + (r() - 0.5) * 0.3 * u]], w: 0.3, kind: 'k', smooth: false }); }
    B.lines(list, { keep: true });
  } else {
    const list = [];
    for (let k = 1; k < 5; k++) { const f = k / 5, a = [x + side * 0.6 * u, y - h - rh + 0.9 * u], b = [x + side * (w / 2 + eave * 0.6), y - h]; list.push({ pts: [[lerp(a[0], b[0], f * 0.25), lerp(a[1], b[1], f * 0.25) + rh * f * 0.55], [lerp(a[0], b[0], 0.92), lerp(a[1], b[1], 0.92) - 0.4 * u]], w: 0.26, kind: 'v', smooth: false }); }
    B.lines(list, { at: at + dur * 0.4, dur: dur * 0.6 });
  }
  return [cx, ctop];
}

/**
 * A village church on (x, y): a nave like a long cottage and a tower `th` px tall under a black
 * spire with light cut down its lit `side`, arched windows left dark in the white.
 */
export function church(B, { x, y, w, h, th, side = 1, at = 1, dur = 0.6, seed = 'church', red = true }) {
  const u = B.F.u, e = 0.4 * u, tw = w * 0.32, tx = x - side * (w / 2 - tw / 2);
  cottage(B, { x: x + side * tw * 0.4, y, w: w - tw * 0.6, h, roof: 0.42, side, red, windows: 2, door: false, at: at + 0.15, dur, seed: `${seed}n`, chimney: false });
  const sh = th * 0.42;
  B.ink(rect(tx - tw / 2 - e, y - th - e, tw + 2 * e, th + 2 * e));
  B.ink(poly([[tx - tw / 2 - tw * 0.12 - e, y - th + 0.2 * u], [tx, y - th - sh - 1.5 * e], [tx + tw / 2 + tw * 0.12 + e, y - th + 0.2 * u]]));
  B.clear(rect(tx - tw / 2, y - th, tw, th), { sp: 0.55, at, dur: dur * 0.7, key: 'down', angle: Math.PI / 2, ridges: 0, seed: `${seed}t` });
  // arched windows, a round one and the door, dark
  const arch = (cx, cy, aw, ah) => poly([...Array.from({ length: 9 }, (_, i) => [cx - aw / 2 + aw * (i / 8), cy - ah + aw / 2 - Math.sin(i / 8 * Math.PI) * aw / 2]), [cx + aw / 2, cy], [cx - aw / 2, cy]]);
  B.ink(arch(tx, y - th * 0.56, tw * 0.3, th * 0.17));
  B.ink(arch(tx, y, tw * 0.42, th * 0.22));
  B.ink(ellipse(tx, y - th * 0.82, tw * 0.15, tw * 0.15, 0, 24));
  const list = [];
  for (let k = 1; k <= 4; k++) { const f = k / 5; list.push({ pts: [[tx + side * 0.25 * u, y - th - sh + sh * f * 0.5 + 0.8 * u], [tx + side * (tw / 2 + tw * 0.05) * (0.3 + 0.7 * f), y - th + 0.2 * u - 0.6 * u]], w: 0.24, kind: 'v', smooth: false }); }
  B.lines(list, { at: at + 0.2, dur: dur * 0.6 });
  return [tx, y - th - sh];
}

// ---------------------------------------------------------------- movers (each frame)

/**
 * A boat with a ferryman poling, black on the mask at (x, y) waterline, `s` px long, rocking a
 * little; `halo` px of white cut round it parts it from dark water.
 */
export function boat(g, t, { x, y, s, seed = 'boat', dir = 1, halo = 0 }) {
  const bob = sway(seed, t, 0.6) * s * 0.012, tilt = sway(`${seed}t`, t, 0.5) * 0.03, k = 0.5 + 0.5 * Math.sin(t * 1.1);
  g.save(); g.translate(x, y + bob); g.rotate(tilt); g.scale(dir, 1);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const hull = new Path2D();
  hull.moveTo(-s * 0.5, -s * 0.06); hull.quadraticCurveTo(-s * 0.35, s * 0.1, 0, s * 0.1); hull.quadraticCurveTo(s * 0.38, s * 0.1, s * 0.54, -s * 0.1); hull.lineTo(s * 0.44, -s * 0.03); hull.lineTo(-s * 0.46, -s * 0.03); hull.closePath();
  const man = new Path2D();
  // The boatman shifts his weight into the pole. His hands stay on the shaft.
  const lean = 0.052 * (k - 0.5);
  const hx = -0.11 + lean, hy = -0.371 + 0.014 * k;
  man.ellipse(s * hx, s * hy, s * 0.037, s * 0.048, 0, 0, TAU);
  man.moveTo(s * (hx - 0.1), s * (hy - 0.006));
  man.lineTo(s * (hx - 0.01), s * (hy - 0.09));
  man.lineTo(s * (hx + 0.104), s * (hy - 0.025));
  man.closePath();
  man.moveTo(s * (hx - 0.058), -s * 0.33);
  man.lineTo(s * (hx + 0.05), -s * 0.325);
  man.lineTo(-s * 0.082, -s * 0.207);
  man.lineTo(-s * 0.015, -s * 0.049);
  man.lineTo(-s * 0.237, -s * 0.044);
  man.lineTo(-s * 0.161, -s * 0.235);
  man.closePath();
  const top = [-0.26 + 0.18 * k, -0.61], base = [0.026 + 0.22 * k, 0.23];
  const grip = f => [lerp(top[0], base[0], f), lerp(top[1], base[1], f)];
  const poles = [[top, base], [[hx, -0.3], grip(0.36)], [[hx - 0.02, -0.28], grip(0.47)]];
  const draw = (col, extra) => {
    g.fillStyle = col; g.strokeStyle = col;
    if (extra) { g.lineWidth = extra * 2; g.stroke(hull); g.stroke(man); }
    g.fill(hull); g.fill(man);
    g.lineWidth = s * 0.018 + extra * 2;
    for (const [a, b] of poles) { g.beginPath(); g.moveTo(a[0] * s, a[1] * s); g.lineTo(b[0] * s, b[1] * s); g.stroke(); }
  };
  if (halo) draw('#fff', halo);
  draw('#000', 0);
  // One sliver along the gunwale and a second along the lit sleeve.
  g.lineWidth = s * 0.009; g.strokeStyle = '#fff';
  g.beginPath();
  g.moveTo(-s * 0.405, -s * 0.025); g.quadraticCurveTo(0, s * 0.024, s * 0.42, -s * 0.045);
  g.moveTo(s * (hx + 0.035), -s * 0.312); g.lineTo(-s * 0.1, -s * 0.222);
  g.stroke();
  g.restore();
}

/** Birds: `n` black (or `color`) wings around (x, y) in a loose flock drifting by `vx` px/s, flapping at 12 steps a second. */
export function birds(g, t, { x, y, n = 5, s = 14, vx = 20, seed = 'birds', color = '#000', spread = 120 }) {
  const r = rng(seed), step = Math.floor(t * 12) / 12;
  g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const bx = x + (r() - 0.5) * spread * 2 + vx * step, by = y + (r() - 0.5) * spread * 0.6 + Math.sin(step * 1.3 + i) * s * 0.4, ss = s * (0.7 + r() * 0.5);
    const f = Math.sin(step * 9 + i * 1.7), wy = ss * 0.45 * f;
    g.lineWidth = Math.max(1.5, ss * 0.16);
    g.beginPath(); g.moveTo(bx - ss, by - wy); g.quadraticCurveTo(bx - ss * 0.45, by - wy * 0.2 - ss * 0.1, bx, by + ss * 0.08); g.quadraticCurveTo(bx + ss * 0.45, by - wy * 0.2 - ss * 0.1, bx + ss, by - wy); g.stroke();
  }
  g.restore();
}

/** Smoke from a chimney at (x, y): a white cut that curls up and away with the wind, re-cut 12 times a second. */
export function smoke(g, t, { x, y, h = 80, wind = 1, w = 5, seed = 'smoke', color = '#fff' }) {
  const step = Math.floor(t * 12) / 12, pts = [];
  for (let k = 0; k <= 14; k++) { const f = k / 14; pts.push([x + wind * h * 0.6 * f * f + Math.sin(f * 5 + step * 2.2) * h * 0.06 * f, y - h * f]); }
  const c = mkCut(spline(pts, 3), pts.length > 0 ? w : 4, { kind: 'k', seed: 3 });
  drawCuts(g, [c], { color });
}

/** Distance from (x, y) to the polyline `line` and the direction of its nearest segment. */
export function nearest(line, x, y) {
  let best = 1e9, ang = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; ang = Math.atan2(dy, dx); }
  }
  return [best, ang];
}

/**
 * A bank or any dark mass of land in `shape`, lit along its `edge` (a polyline: a shore, a
 * crest): inked, then cut in lines that run along that edge near it and turn to `angle` (rad)
 * deeper in, light along the edge for `rim` px and dark inside (`base`).
 */
export function bank(B, { shape, edge, rim = 40, rimK = 0.95, base = 0.05, angle = 0, reach = 180, sp = 0.95, wmax = 0.85, at = 0.8, dur = 1, seed = 'bank', seg = [2.5, 10], texture = 0.25, halo = 0 }) {
  if (halo) B.halo(shape, { w: halo, at });
  B.ink(shape);
  const dir = (x, y) => { const [d, a] = nearest(edge, x, y); return blendDir(a, angle, clamp(d / reach)); };
  const tone = (x, y) => { const [d] = nearest(edge, x, y); return clamp(base + rimK * Math.exp(-d / rim) + texture * (vn(x / 61 + y / 37, 2) - 0.35)); };
  B.hatch(shape, { dir, tone, sp, wmax: sp * wmax, lo: 0.18, hi: 1, gamma: 1.1, seg, gap: [0.3, 1.1], kind: 'v', at, dur, key: 'lights', speed: 1100, seed });
  return { shape, tone };
}

/** x of an edge polyline [[x, y], …] (ordered top to bottom) at height y. */
export function xAt(edge, y) {
  if (y <= edge[0][1]) return edge[0][0];
  for (let i = 1; i < edge.length; i++) if (edge[i][1] >= y) { const [x0, y0] = edge[i - 1], [x1, y1] = edge[i]; return lerp(x0, x1, (y - y0) / Math.max(1e-6, y1 - y0)); }
  return edge[edge.length - 1][0];
}

/**
 * Calm water seen from the bank, between edge polylines `left` and `right` (top to bottom) from
 * the horizon `hz` to `y1`: long horizontal cuts, close together far off and wider apart and
 * wider near, broken where the surface ripples; under the sun (x `sx`) they open into a column
 * of glitter `w0`…`w1` px wide, the colour block `plate` under it. Inks the water first.
 */
export function waterLines(B, { left, right, hz, y1, sx, w0 = 12, w1 = 120, n = 34, wmax = [0.12, 1.05], calm = 0.32, at = 0.5, dur = 1.4, seed = 'water', plate = 1 }) {
  const u = B.F.u, r = rng(seed), shape = poly([...left, ...right.slice().reverse()]);
  B.ink(shape);
  const col = y => lerp(w0, w1, Math.pow(clamp((y - hz) / (y1 - hz)), 0.9));
  if (plate != null) {
    const L = [], R = [];
    for (let i = 0; i <= 24; i++) { const y = lerp(hz, y1 + 10, i / 24), w = col(y) * 1.3; L.push([sx - w, y]); R.push([sx + w, y]); }
    B.plate(plate, poly([...L, ...R.reverse()]), { at: at + 0.2, dur: 0.5 });
  }
  const list = [];
  for (let k = 0; k < n; k++) {
    const f = (k + 0.35 + r() * 0.3) / n, y = hz + (y1 - hz) * Math.pow(f, 1.65), wm = lerp(wmax[0], wmax[1], Math.pow(f, 0.9)) * u;
    const xl = xAt(left, y) + wm, xr = xAt(right, y) - wm;
    if (xr - xl < 4) continue;
    const step = 3, segL = lerp(2.5, 14, f) * u;
    let cur = [], cw = [], acc = 0, target = segL * (0.5 + r()), skip = 0;
    const flush = () => { if (cur.length > 2) list.push({ pts: cur, w: cw.map(v => v / u), kind: 'v', smooth: false }); cur = []; cw = []; acc = 0; target = segL * (0.5 + r()); };
    for (let x = xl; x <= xr; x += step) {
      if (skip > 0) { skip -= step; continue; }
      const c = Math.exp(-Math.pow((x - sx) / col(y), 2)), glit = 0.6 + 0.4 * vn(x / (9 + 30 * f) + k * 3.1, 5);
      const tn = clamp(calm * (0.7 + 0.6 * vn(x / 140 + k * 0.7, 9)) + 0.95 * c * glit);
      const w = wm * Math.pow(clamp((tn - 0.12) / 0.85), 1.1);
      if (w < 0.6) { flush(); continue; }
      cur.push([x, y + Math.sin(x / (40 + 60 * f) + k) * 0.6 * f * u]); cw.push(w); acc += step;
      if (acc > target) { flush(); skip = (0.3 + r() * 1.4) * u * (0.4 + f); }
    }
    flush();
  }
  B.lines(list, { at, dur, key: 'down' });
  return shape;
}

/** Reeds: black blades left standing in front of light water, rising from the line `base` (points). */
export function reeds(B, { base, n = 30, h = 60, at = -1e9, seed = 'reeds', lean = 0.15, w = 0.45 }) {
  const r = rng(seed), list = [];
  for (let i = 0; i < n; i++) {
    const p = base[Math.floor(r() * base.length)], x = p[0] + (r() - 0.5) * 12, y = p[1] + r() * h * 0.2, hh = h * (0.45 + r() * 0.75), a = -Math.PI / 2 + lean + (r() - 0.5) * 0.45, bend = (r() - 0.5) * 0.5;
    list.push({ pts: [[x, y], [x + Math.cos(a) * hh * 0.5, y + Math.sin(a) * hh * 0.5], [x + Math.cos(a + bend) * hh, y + Math.sin(a + bend) * hh]], w: w * (0.7 + r() * 0.6), kind: 'k' });
    if (r() < 0.25) { const tx = x + Math.cos(a + bend) * hh * 0.85, ty = y + Math.sin(a + bend) * hh * 0.85; list.push({ pts: [[tx, ty - hh * 0.06], [tx + 1, ty + hh * 0.08]], w: w * 2.4, kind: 'u', smooth: false }); }
  }
  return B.lines(list, { keep: true, at: null });
}

/**
 * Tufts of grass cut into a dark bank `shape`: little fans of three or four blades, thicker and
 * taller towards `near` (the y where the bank is closest), thinning out with `fade` (0…1 of the
 * shape's height from the near edge). `n` tufts, `h` vmin tall at the nearest.
 */
export function tufts(B, { shape, n = 60, h = 1.6, near = null, at = 1, dur = 1, seed = 'tufts', w = 0.26, dens = null }) {
  const u = B.F.u, r = rng(seed), reg = shape.region(2), [x0, y0, x1, y1] = shape.bbox, ny = near ?? y1, list = [];
  for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
    const x = lerp(x0, x1, r()), y = lerp(y0, y1, r());
    if (!reg.inside(x, y) || reg.dist(x, y) < 0.8 * u) continue;
    const f = clamp(1 - Math.abs(ny - y) / (y1 - y0));
    if (dens && r() > dens(x, y)) continue;
    const hh = h * u * (0.35 + 0.65 * f) * (0.7 + r() * 0.6), k = 3 + Math.floor(r() * 2);
    for (let j = 0; j < k; j++) {
      const a = -Math.PI / 2 + (j - (k - 1) / 2) * 0.32 + (r() - 0.5) * 0.25, l = hh * (0.6 + r() * 0.5), bx = x + (j - (k - 1) / 2) * 0.12 * u;
      list.push({ pts: [[bx, y], [bx + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55], [bx + Math.cos(a + 0.12) * l, y + Math.sin(a + 0.12) * l]], w: w * (0.5 + f * 0.7), kind: 'v' });
    }
    i++;
  }
  return B.lines(list, { at, dur, key: 'down' });
}

/**
 * A roundel: a small picture carved in a black disc (centre cx, cy, radius r) with a thin white
 * ring cut inside its edge: by day a low sun ringed by the sky over two ranges of hills and a lone
 * tree; by `night` a crescent moon and stars over the hills and a house with a lit window.
 */
export function roundel(B, { cx, cy, r, at = 0.3, dur = 1.6, night = false, seed = 'roundel' }) {
  const u = B.F.u, disk = ellipse(cx, cy, r, r, 0, 180), inner = ellipse(cx, cy, r * 0.9, r * 0.9, 0, 180);
  B.ink(disk);
  const ringPts = (rr, a0, a1, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
  B.lines([{ pts: ringPts(r * 0.94, -Math.PI / 2, Math.PI / 2 + 0.05), w: 0.36, kind: 'k', smooth: false }, { pts: ringPts(r * 0.94, Math.PI / 2, Math.PI * 1.5 + 0.05), w: 0.36, kind: 'k', smooth: false }], { at, dur: 0.6, key: 'left' });
  B.clip(inner);
  const hz = cy + r * 0.28, sx = cx + r * 0.16, sy = hz - r * 0.12;
  if (!night) {
    sky(B, { box: [cx - r, cy - r, cx + r, hz + 0.5 * u], shape: ellipse(cx, cy - r * 0.05, r * 0.92, r * 0.92), sun: [sx, sy], ring: r * 0.34, glow: r * 0.42, band: r * 0.14, bandK: 0.6, dark: 0.14, sp: 0.8, at: at + 0.1, dur: dur * 0.7, seed: `${seed}-sky` });
    B.plate(1, ellipse(sx, sy, r * 0.3, r * 0.3, 0, 90), { at: at + 0.3 });
    sun(B, { x: sx, y: sy, r: r * 0.13, plate: 0, at: at + 0.1 });
  } else {
    B.hatch(rect(cx - r, cy - r, 2 * r, r * 1.4), { dir: () => 0.02, tone: (x, y) => clamp(0.08 + 0.3 * Math.pow((y - (cy - r)) / (r * 1.4), 2)), sp: 0.85, wmax: 0.55, lo: 0.1, seg: [3, 12], gap: [0.3, 0.8], at: at + 0.1, dur: dur * 0.6, key: 'down', seed: `${seed}-night` });
    const mx = cx - r * 0.28, my = cy - r * 0.32, mr = r * 0.17;
    B.open(ellipse(mx, my, mr, mr, 0, 64).minus(ellipse(mx + mr * 0.45, my - mr * 0.2, mr * 0.88, mr * 0.88, 0, 64)), { at: at + 0.2 });
    B.plate(1, ellipse(mx, my, mr * 1.05, mr * 1.05, 0, 64), { at: at + 0.4 });
    const rr = rng(`${seed}-stars`), st = [];
    for (let i = 0; i < 22; i++) { const a = rr() * TAU, d = Math.sqrt(rr()) * r * 0.85, x = cx + Math.cos(a) * d, y = cy - r * 0.15 + Math.sin(a) * d * 0.7; if (y < hz - r * 0.15 && Math.hypot(x - mx, y - my) > mr * 1.6) st.push([x, y, 0.25 + rr() * 0.35, rr() * 3]); }
    B.stabs(st, { at: at + 0.3, dur: 0.6, key: 'left' });
  }
  // two ranges of hills, the far one lighter
  const far = spline([[cx - r, hz - r * 0.08], [cx - r * 0.45, hz - r * 0.2], [cx, hz - r * 0.06], [cx + r * 0.5, hz - r * 0.16], [cx + r, hz - r * 0.05]], 4);
  ridge(B, { line: far, bottom: hz + r * 0.2, sunX: night ? null : sx, rim: 0.7 * u, base: night ? 0.12 : 0.28, sp: 0.6, wmax: 0.6, at: at + 0.4, dur: dur * 0.5, seed: `${seed}-far` });
  const near = spline([[cx - r, hz + r * 0.05], [cx - r * 0.4, hz + r * 0.02], [cx + r * 0.1, hz + r * 0.16], [cx + r * 0.6, hz + r * 0.24], [cx + r, hz + r * 0.2]], 4);
  ridge(B, { line: near, bottom: cy + r, sunX: night ? null : sx, rim: 1 * u, base: 0.04, sp: 0.75, wmax: 0.8, flat: 0.3, at: at + 0.5, dur: dur * 0.5, seed: `${seed}-near` });
  if (!night) tree(B, { x: cx - r * 0.42, y: yAt(near, cx - r * 0.42) + r * 0.05, h: r * 0.62, crown: 0.42, lightDir: [1, -0.2], at: at + 0.7, dur: dur * 0.4, seed: `${seed}-tree`, sp: 0.7, lobes: 6 });
  else {
    const hx = cx + r * 0.25, hy = yAt(near, cx + r * 0.25) + r * 0.08;
    house(B, { x: hx, y: hy, w: r * 0.26, h: r * 0.17, side: -1, windows: 1, door: false, glow: 1, at: at + 0.7, dur: 0.4, seed: `${seed}-house` });
  }
  B.unclip();
  return disk;
}
