/**
 * ornament-gold: pattern fields. A field is a flat area filled with small ornaments, the tiles,
 * that are set into a ground one after another. A field never follows the form it clothes: its
 * tiles stand upright in the picture plane and stop at the silhouette, without a fold, a shadow
 * or a foreshortening. That is the flat half of this look; the modelled half is kit/forms.js.
 *
 * A generator takes a box `{x, y, w, h}` and returns tiles. `field()` paints them clipped to a
 * shape; its `p` sets them one by one. Everything is seeded: the same call gives the same field.
 */
import { random } from '/runtime/scene.js';
import { PAINT, LEAF, BURNISHED, RAISED, TAU } from './gild.js';
import { color, mix, clamp01 } from './kit.js';

const LEAVES = new Set(['gold', 'gold-red', 'gold-pale']);
/** [colour, material] of a token: the three leaves are leaf, every other colour is paint. */
export const ink = (token, leaf = LEAF) => [color(token), LEAVES.has(token) ? leaf : PAINT];

const rng = seed => { let i = 0; return () => random(seed, i++); };
const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
const tile = (cx, cy, draw) => ({ o: 0, cx, cy, draw });

// ---------------------------------------------------------------- setting tiles

/**
 * In which order the tiles of a field are set: away from a point `[x, y]`, or `from` one of
 * `left`, `right`, `top`, `bottom`. `scatter` (0 to 1) loosens the front.
 */
export function order(tiles, { from = 'bottom', scatter = 0.25, seed = 'order' } = {}) {
  if (!tiles.length) return tiles;
  const key = typeof from === 'string'
    ? { left: t => t.cx, right: t => -t.cx, top: t => t.cy, bottom: t => -t.cy }[from]
    : t => Math.hypot(t.cx - from[0], t.cy - from[1]);
  const keys = tiles.map(key), lo = Math.min(...keys), span = Math.max(...keys) - lo || 1;
  tiles.forEach((t, i) => { t.o = clamp01(((keys[i] - lo) / span) * (1 - scatter) + random(seed, i) * scatter); });
  return tiles;
}

/** Paints tiles; `p` (0 to 1) sets them in their order, each one growing into its place. */
export function lay(P, tiles, p = 1, { spread = 0.14 } = {}) {
  if (p >= 1) { for (const t of tiles) t.draw(P); return; }
  if (p <= 0) return;
  for (const t of tiles) {
    const k = (p - t.o * (1 - spread)) / spread;
    if (k <= 0) continue;
    if (k >= 1) { t.draw(P); continue; }
    const s = 0.55 + 0.45 * (1 - (1 - k) ** 3);
    P.alpha(Math.min(1, k * 2), () => P.at(t.cx, t.cy, () => P.at(-t.cx, -t.cy, () => t.draw(P)), { s }));
  }
}

/**
 * Paints a pattern field: `shape` (a Path2D) is its silhouette, `base` the ground the tiles
 * are set into, `p` how far the setting has come. A field has no outline unless `line` names a
 * colour; a leaf line is raised.
 */
export function field(P, shape, { base = 'black', tiles = [], p = 1, line = null, width = 0.3 } = {}) {
  const [c, m] = ink(base);
  P.clip(shape, () => { P.fill(shape, c, m); lay(P, tiles, p); });
  if (line) P.stroke(shape, color(line), width * P.u, LEAVES.has(line) ? RAISED : PAINT);
}

// ---------------------------------------------------------------- lines that grow

/** Points of a spiral that starts at its outer end and winds in: the curl of every tendril. */
export function curl(cx, cy, radius, { turns = 2.25, dir = 1, start = 0, steps = 30 } = {}) {
  const points = [], n = Math.ceil(turns * steps);
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = start + dir * t * turns * TAU, r = radius * (1 - t) ** 0.85;
    points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return points;
}

/**
 * Points of a frond: a line that leaves (x, y) at `angle`, swings out in a soft bow and ends
 * in a round curl. The branch of the spiral tree, a vine, a wave's crest. `dir` is the way the
 * curl turns (1 is clockwise on screen), `radius` its size, `sway` how far the bow swings the
 * other way first, in radians.
 */
export function frond(x, y, angle, length, { dir = 1, radius = length * 0.24, turns = 1.9, sway = 0.32, steps = 26 } = {}) {
  const points = [[x, y]];
  let px = x, py = y, heading = angle;
  for (let i = 1; i <= steps; i++) {
    heading = angle - dir * sway * Math.sin(Math.PI * (i / steps));
    px += Math.cos(heading) * (length / steps); py += Math.sin(heading) * (length / steps);
    points.push([px, py]);
  }
  const side = heading + dir * Math.PI / 2;
  const spiral = curl(px + Math.cos(side) * radius, py + Math.sin(side) * radius, radius, { turns, dir, start: side + Math.PI, steps: 34 });
  points.push(...spiral.slice(1));
  points.bow = steps;
  return points;
}

/**
 * A spiral tree: a trunk from (x, y) upward whose branches swing out to both sides and roll
 * up. Returns its lines, thickest first: `[{points, width: [from, to], at}]`, `at` being when
 * a line starts to grow (0 to 1). Paint it with `grow()`. `spread` is how far the branches
 * reach; `left` and `right` scale that per side, 0 leaves a side bare. `twigs` adds a small
 * side curl to the longer branches; leave it off where branches stand close.
 */
export function tree(x, y, { height, spread, seed = 'tree', branches = 8, width, lean = 0, left = 1, right = 1, twigs = false } = {}) {
  const r = rng(seed), lines = [], w = width ?? height * 0.035, up = -Math.PI / 2 + lean;
  const crown = spread * 0.11, trunk = frond(x, y, up, height - crown * 2, { dir: left > right ? -1 : 1, radius: crown, sway: 0.1, steps: 40, turns: 2.1 });
  lines.push({ points: trunk, width: [w, w * 0.22], at: 0 });
  const sides = [];
  for (let i = 0; i < branches; i++) sides.push(!right ? -1 : !left ? 1 : i % 2 ? 1 : -1);
  const each = { '-1': sides.filter(v => v < 0).length, 1: sides.filter(v => v > 0).length }, seen = { '-1': 0, 1: 0 };
  sides.forEach(side => {
    const k = seen[side]++, t = each[side] > 1 ? k / (each[side] - 1) : 0.5, reach = spread * (side < 0 ? left : right);
    const at = Math.round((0.26 + 0.56 * t + (side > 0 ? 0.04 : 0)) * 40), [bx, by] = trunk[Math.min(40, at)];
    const length = reach * (0.86 - 0.5 * t) * (0.85 + r() * 0.15), dir = k === 0 ? side : -side;
    const angle = up + side * (dir === side ? 1.5 : 1.06 + 0.16 * t), radius = Math.min(length * 0.3, spread * (0.08 + r() * 0.025) * (1 - 0.25 * t));
    const branch = frond(bx, by, angle, length, { dir, radius, sway: 0.3, turns: 1.9 + r() * 0.4 });
    lines.push({ points: branch, width: [w * (0.56 - 0.2 * t), w * 0.13], at: 0.08 + t * 0.42 });
    if (twigs && k > 0 && length > reach * 0.5) {
      const n = Math.round(branch.bow * (0.42 + r() * 0.12)), [mx, my] = branch[n], [qx, qy] = branch[n + 1], heading = Math.atan2(qy - my, qx - mx);
      const twig = frond(mx, my, heading - dir * 0.95, length * 0.3, { dir: -dir, radius: radius * 0.62, sway: 0.2, turns: 1.7, steps: 14 });
      lines.push({ points: twig, width: [w * 0.24, w * 0.1], at: 0.3 + t * 0.42 });
    }
  });
  return lines;
}

/** Paints the lines of a tree, or any set of `{points, width, at}`, grown to `p` (0 to 1). */
export function grow(P, lines, p, colour, mat = PAINT) {
  for (const line of lines) strokeTo(P, line.points, clamp01((p - line.at) / Math.max(0.05, 1 - line.at - 0.1)), colour, line.width, mat);
}

const pathOf = points => { const path = new Path2D(); points.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); return path; };

/**
 * Paints the first share `p` of a line of points: how a tendril, a stem or a contour grows.
 * `width` is one number, or `[from, to]` for a line that thins towards its tip.
 */
export function strokeTo(P, points, p, colour, width, mat = PAINT) {
  const last = points.length - 1, n = Math.floor(clamp01(p) * last);
  if (n < 1) return;
  if (!Array.isArray(width)) return P.stroke(pathOf(points.slice(0, n + 1)), colour, width, mat);
  const one = [], other = [], half = i => (width[0] + (width[1] - width[0]) * (i / last)) / 2;
  for (let i = 0; i <= n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(last, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = half(i);
    one.push([points[i][0] - dy / d * h, points[i][1] + dx / d * h]);
    other.push([points[i][0] + dy / d * h, points[i][1] - dx / d * h]);
  }
  const path = new Path2D();
  [...one, ...other.reverse()].forEach(([px, py], i) => i ? path.lineTo(px, py) : path.moveTo(px, py));
  path.closePath();
  P.fill(path, colour, mat);
  P.disc(points[n][0], points[n][1], half(n), colour, mat);
  P.disc(points[0][0], points[0][1], half(0), colour, mat);
}

// ---------------------------------------------------------------- the fields

/**
 * Upright rectangles in black, ivory, grey and leaf, packed in columns: the hard, standing
 * pattern. `accent` is one paint that turns up in a few of them.
 */
export function blocks(box, { size, seed = 'blocks', colours = ['black', 'black', 'black', 'ivory', 'ivory', 'grey', 'gold', 'gold'], accent = null, gap = 0.11 } = {}) {
  const r = rng(seed), tiles = [], g = gap * size;
  for (let x = box.x - r() * size * 0.5; x < box.x + box.w;) {
    const w = size * (0.6 + r() * 0.95);
    for (let y = box.y - r() * size; y < box.y + box.h;) {
      const h = size * (0.45 + r() * r() * 2.4), x0 = x, y0 = y;
      const token = accent && r() < 0.08 ? accent : pick(r, colours);
      const [c, m] = ink(token, r() < 0.6 ? LEAF : BURNISHED);
      const detail = r(), [ci, mi] = ink(pick(r, colours.filter(k => k !== token)));
      tiles.push(tile(x + w / 2, y + h / 2, P => {
        P.rect(x0, y0, w - g, h - g, c, m);
        if (detail < 0.16 && h > size * 0.9) P.rect(x0 + (w - g) * 0.26, y0 + (h - g) * 0.2, (w - g) * 0.48, (h - g) * 0.6, ci, mi);
        else if (detail < 0.27 && h > size * 0.8) for (let k = 0; k < 3; k++) P.rect(x0 + (w - g) * 0.18, y0 + (h - g) * (0.2 + k * 0.25), (w - g) * 0.64, (h - g) * 0.1, ci, mi);
        else if (detail < 0.33) P.stud(x0 + (w - g) / 2, y0 + (h - g) / 2, Math.min(w, h) * 0.16, color('gold'));
      }));
      y += h;
    }
    x += w;
  }
  return tiles;
}

/**
 * Roundels: targets, flowers, spirals and ringed discs of many paints, with leaf between: the
 * soft, turning pattern.
 */
export function discs(box, { size, seed = 'discs', colours = ['vermilion', 'rose', 'violet', 'ultramarine', 'azure', 'turquoise', 'emerald', 'ochre', 'ivory'], dark = 'black' } = {}) {
  const r = rng(seed), tiles = [], rowH = size * 0.88;
  for (let j = 0, y = box.y; y < box.y + box.h + size; j++, y += rowH) {
    for (let x = box.x + (j % 2 ? size / 2 : 0) - size * 0.2; x < box.x + box.w + size; x += size) {
      const cx = x + (r() - 0.5) * size * 0.3, cy = y + (r() - 0.5) * size * 0.3, rad = size * (0.3 + r() * 0.22);
      const v = r(), c1 = color(pick(r, colours)), c2 = color(pick(r, colours)), c3 = color(pick(r, colours)), n = 6 + Math.floor(r() * 4), turn = r() * TAU, dir = r() < 0.5 ? 1 : -1;
      // A small stud of leaf in the gap towards the next roundel.
      const fx = cx + size * 0.5, fy = cy + rowH * 0.5, fr = size * (0.035 + r() * 0.04);
      tiles.push(tile(fx, fy, P => P.stud(fx, fy, fr, color('gold'))));
      tiles.push(tile(cx, cy, P => {
        if (v < 0.3) {
          P.disc(cx, cy, rad, c1); P.disc(cx, cy, rad * 0.68, c2); P.disc(cx, cy, rad * 0.36, c3);
          P.stud(cx, cy, rad * 0.13, color('gold'));
        } else if (v < 0.54) {
          P.disc(cx, cy, rad, color(dark));
          for (let k = 0; k < n; k++) P.disc(cx + Math.cos(turn + k / n * TAU) * rad * 0.6, cy + Math.sin(turn + k / n * TAU) * rad * 0.6, rad * 0.26, c1);
          P.stud(cx, cy, rad * 0.24, color('gold'));
        } else if (v < 0.7) {
          P.disc(cx, cy, rad, color(dark));
          P.stroke(pathOf(curl(cx, cy, rad * 0.78, { turns: 1.9, dir, start: turn })), color('gold'), rad * 0.14, RAISED);
        } else if (v < 0.86) {
          P.disc(cx, cy, rad, c1);
          P.ring(cx, cy, rad * 0.7, rad * 0.13, color('gold'), RAISED);
          P.disc(cx, cy, rad * 0.34, c2);
        } else {
          P.disc(cx, cy, rad, color('gold'), BURNISHED);
          for (let k = 0; k < n + 2; k++) P.disc(cx + Math.cos(turn + k / (n + 2) * TAU) * rad * 0.7, cy + Math.sin(turn + k / (n + 2) * TAU) * rad * 0.7, rad * 0.1, color(dark));
          P.disc(cx, cy, rad * 0.4, c2);
        }
      }));
    }
  }
  return tiles;
}

/** Spirals of raised leaf in rows, turning both ways: the field of the spiral tree. */
export function spirals(box, { size, seed = 'spirals', line = 'gold', width = 0.09 } = {}) {
  const r = rng(seed), tiles = [], c = color(line);
  for (let j = 0, y = box.y + size * 0.5; y < box.y + box.h + size * 0.5; j++, y += size * 0.96) {
    for (let x = box.x + size * 0.5 - (j % 2 ? size * 0.5 : 0); x < box.x + box.w + size * 0.5; x += size) {
      const cx = x + (r() - 0.5) * size * 0.12, cy = y + (r() - 0.5) * size * 0.12;
      const path = pathOf(curl(cx, cy, size * (0.4 + r() * 0.08), { turns: 2 + r() * 0.5, dir: r() < 0.5 ? 1 : -1, start: r() * TAU }));
      tiles.push(tile(cx, cy, P => P.stroke(path, c, size * width, LEAVES.has(line) ? RAISED : PAINT)));
    }
  }
  return tiles;
}

/**
 * Rows of triangles standing on their base and on their point by turns; with `eyes`, every
 * standing triangle carries an almond eye.
 */
export function triangles(box, { size, seed = 'triangles', colours = ['gold', 'black', 'ivory'], eyes = false, iris = ['turquoise', 'ultramarine', 'vermilion'] } = {}) {
  const r = rng(seed), tiles = [], h = size * 0.92;
  for (let j = 0, y = box.y; y < box.y + box.h; j++, y += h) {
    for (let x = box.x - (j % 2 ? size / 2 : 0) - size; x < box.x + box.w; x += size) {
      const up = [[x, y + h], [x + size / 2, y], [x + size, y + h]], down = [[x + size / 2, y], [x + size * 1.5, y], [x + size, y + h]];
      const [cu, mu] = ink(pick(r, colours)), [cd, md] = ink(pick(r, colours)), ci = color(pick(r, iris)), x0 = x, y0 = y;
      tiles.push(tile(x + size / 2, y + h * 0.62, P => {
        P.fill(pathOf(up), cu, mu);
        if (!eyes) return;
        const ex = x0 + size / 2, ey = y0 + h * 0.66, ew = size * 0.27, eh = size * 0.13;
        const lid = new Path2D();
        lid.moveTo(ex - ew, ey); lid.quadraticCurveTo(ex, ey - eh * 2, ex + ew, ey); lid.quadraticCurveTo(ex, ey + eh * 2, ex - ew, ey);
        P.fill(lid, color('ivory'));
        P.disc(ex, ey, eh * 0.95, ci); P.disc(ex, ey, eh * 0.42, color('black'));
        P.stroke(lid, color('black'), size * 0.03);
      }));
      tiles.push(tile(x + size, y + h * 0.38, P => P.fill(pathOf(down), cd, md)));
    }
  }
  return tiles;
}

/** A chequer of two colours with a share of leaf squares. */
export function checker(box, { size, seed = 'checker', colours = ['black', 'ivory'], leaf = 0.08 } = {}) {
  const r = rng(seed), tiles = [];
  for (let j = 0, y = box.y; y < box.y + box.h; j++, y += size) {
    for (let i = 0, x = box.x; x < box.x + box.w; i++, x += size) {
      const [c, m] = ink(r() < leaf ? 'gold' : colours[(i + j) % colours.length], BURNISHED), x0 = x, y0 = y;
      tiles.push(tile(x + size / 2, y + size / 2, P => P.rect(x0, y0, size * 1.02, size * 1.02, c, m)));
    }
  }
  return tiles;
}

/** Bands that roll like water, one colour each: water, hair, wind, a night sky. */
export function waves(box, { size, seed = 'waves', colours = ['ultramarine', 'azure', 'turquoise', 'ultramarine', 'ivory', 'azure', 'night'], amp = 0.34, length = 5.5 } = {}) {
  const r = rng(seed), tiles = [], step = size / 3;
  const line = (i, phase) => x => box.y + i * size + Math.sin(x / (length * size) * TAU + phase) * amp * size;
  let top = line(-1, r() * TAU);
  for (let i = 0; box.y + (i - 1) * size < box.y + box.h; i++) {
    const bottom = line(i, i * 0.9 + r() * 0.8), upper = top, points = [];
    for (let x = box.x - step; x <= box.x + box.w + step; x += step) points.push([x, upper(x) - 1]);
    for (let x = box.x + box.w + step; x >= box.x - step; x -= step) points.push([x, bottom(x)]);
    const [c, m] = ink(pick(r, colours)), path = pathOf(points);
    tiles.push(tile(box.x + box.w / 2, box.y + (i - 0.5) * size, P => P.fill(path, c, m)));
    top = bottom;
  }
  return tiles;
}

/** Overlapping scales, each with a rim and a dot: fish, feathers, roofs, armour. */
export function scales(box, { size, seed = 'scales', colours = ['turquoise', 'emerald', 'azure'], rim = 'gold' } = {}) {
  const r = rng(seed), tiles = [], rowH = size * 0.5, rows = Math.ceil(box.h / rowH) + 2;
  for (let j = rows; j >= -1; j--) {
    const y = box.y + j * rowH;
    for (let x = box.x - size + (j % 2 ? size / 2 : 0); x < box.x + box.w + size; x += size) {
      const c = mix(pick(r, colours), pick(r, colours), r() * 0.5), cx = x, cy = y;
      tiles.push(tile(cx, cy, P => {
        P.disc(cx, cy, size * 0.56, c);
        P.ring(cx, cy, size * 0.5, size * 0.055, color(rim), LEAVES.has(rim) ? RAISED : PAINT);
        P.disc(cx, cy + size * 0.2, size * 0.07, color(rim), LEAVES.has(rim) ? BURNISHED : PAINT);
      }));
    }
  }
  return tiles;
}

/**
 * Small square stones of a few related colours with a share of leaf, a little out of line:
 * a mosaic for skies, water and large quiet areas.
 */
export function tesserae(box, { size, seed = 'tesserae', colours = ['azure', 'ultramarine', 'turquoise'], leaf = 0.05, gap = 0.14, jitter = 0.12 } = {}) {
  const r = rng(seed), tiles = [];
  for (let y = box.y - size * 0.5; y < box.y + box.h; y += size) {
    const shift = (r() - 0.5) * size * 0.6;
    for (let x = box.x - size + shift; x < box.x + box.w; x += size) {
      const gold = r() < leaf, c = gold ? color('gold') : mix(pick(r, colours), pick(r, colours), r() * 0.6), m = gold ? BURNISHED : PAINT;
      const w = size * (1 - gap) * (0.86 + r() * 0.18), h = size * (1 - gap) * (0.86 + r() * 0.18);
      const x0 = x + (r() - 0.5) * size * jitter, y0 = y + (r() - 0.5) * size * jitter;
      tiles.push(tile(x0 + w / 2, y0 + h / 2, P => P.rect(x0, y0, w, h, c, m)));
    }
  }
  return tiles;
}

/** A carpet of flowers and leaves, set close: the ground figures stand and lie on. */
export function meadow(box, { size, seed = 'meadow', flowers = ['ivory', 'rose', 'vermilion', 'azure', 'violet', 'ochre', 'ivory'], leaves = ['leaf', 'turquoise'], density = 1 } = {}) {
  const r = rng(seed), tiles = [], cell = size / Math.sqrt(density);
  for (let y = box.y; y < box.y + box.h + cell; y += cell) {
    for (let x = box.x; x < box.x + box.w + cell; x += cell) {
      const cx = x + (r() - 0.5) * cell * 0.9, cy = y + (r() - 0.5) * cell * 0.9, v = r(), turn = r() * TAU;
      if (v < 0.3) {
        const c = color(pick(r, leaves)), rx = size * (0.16 + r() * 0.12), path = new Path2D();
        path.ellipse(cx, cy, rx, rx * 0.42, turn, 0, TAU);
        tiles.push(tile(cx, cy, P => P.fill(path, c)));
        continue;
      }
      const rad = size * (0.2 + r() * 0.24), n = 5 + Math.floor(r() * 4), c = color(pick(r, flowers)), heart = r();
      tiles.push(tile(cx, cy, P => {
        for (let k = 0; k < n; k++) P.disc(cx + Math.cos(turn + k / n * TAU) * rad * 0.58, cy + Math.sin(turn + k / n * TAU) * rad * 0.58, rad * 0.4, c);
        if (heart < 0.55) P.stud(cx, cy, rad * 0.3, color('gold')); else P.disc(cx, cy, rad * 0.3, color(heart < 0.8 ? 'ochre' : 'black'));
      }));
    }
  }
  return tiles;
}

/**
 * Chains of small rectangles, discs and studs hanging on threads of leaf: a rain of gold for
 * the upper part of a ground, a curtain, a border.
 */
export function rain(box, { size, seed = 'rain', colours = ['gold', 'gold', 'gold-pale', 'black', 'ivory'], thread = 'gold' } = {}) {
  const r = rng(seed), tiles = [];
  for (let x = box.x + size * 0.5; x < box.x + box.w;) {
    const length = box.h * (0.3 + r() * 0.7), x0 = x, w = size * (0.26 + r() * 0.2);
    tiles.push(tile(x0, box.y + length / 2, P => P.rect(x0 - size * 0.02, box.y, size * 0.04, length, color(thread), LEAVES.has(thread) ? RAISED : PAINT)));
    for (let y = box.y + r() * size; y < box.y + length;) {
      const v = r(), h = size * (0.25 + r() * 0.75), [c, m] = ink(pick(r, colours), BURNISHED), y0 = y;
      if (v < 0.62) tiles.push(tile(x0, y0 + h / 2, P => P.rect(x0 - w / 2, y0, w, h, c, m)));
      else if (v < 0.85) tiles.push(tile(x0, y0 + w / 2, P => P.disc(x0, y0 + w / 2, w * 0.56, c, m)));
      else tiles.push(tile(x0, y0 + w / 2, P => P.stud(x0, y0 + w / 2, w * 0.5, color('gold'))));
      y += (v < 0.62 ? h : w * 1.1) + size * (0.14 + r() * 0.5);
    }
    x += size * (0.75 + r() * 0.9);
  }
  return tiles;
}

/** One row of squares and studs by turns: a border, a frieze, the rule under a caption. */
export function frieze(box, { size = box.h, seed = 'frieze', colours = ['black', 'gold', 'ivory', 'gold'] } = {}) {
  const r = rng(seed), tiles = [], across = box.w >= box.h, n = Math.max(1, Math.round((across ? box.w : box.h) / size)), step = (across ? box.w : box.h) / n;
  for (let i = 0; i < n; i++) {
    const x = across ? box.x + i * step : box.x, y = across ? box.y : box.y + i * step, w = across ? step : box.w, h = across ? box.h : step;
    const [c, m] = ink(colours[i % colours.length], BURNISHED), v = r(), s = Math.min(w, h);
    tiles.push(tile(x + w / 2, y + h / 2, P => {
      P.rect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84, c, m);
      if (v < 0.4) P.stud(x + w / 2, y + h / 2, s * 0.17, color('gold'));
      else if (v < 0.6) P.rect(x + w * 0.32, y + h * 0.32, w * 0.36, h * 0.36, color('black'));
    }));
  }
  return tiles;
}

/**
 * Flecks of leaf strewn over a dark ground, denser towards `towards` (`top`, `bottom` or
 * `even`): gold dust on bronze, stars on night. Hundreds of them: bake the field
 * (`P.bake`) and stamp it.
 */
export function flecks(box, { count = 900, seed = 'flecks', size, towards = 'even', colours = ['gold', 'gold', 'gold-pale'] } = {}) {
  const r = rng(seed), tiles = [];
  for (let i = 0; i < count; i++) {
    const t = r(), ty = towards === 'top' ? t * t : towards === 'bottom' ? 1 - t * t : t;
    const x = box.x + r() * box.w, y = box.y + ty * box.h, s = size * (0.25 + r() * r() * 1.1), [c] = ink(pick(r, colours)), m = [1, 0, 0.35 + r() * 0.65], round = r() < 0.35;
    tiles.push(tile(x, y, P => round ? P.disc(x, y, s * 0.55, c, m) : P.rect(x - s / 2, y - s / 2, s, s * (0.7 + (i % 5) * 0.12), c, m)));
  }
  return tiles;
}

// ---------------------------------------------------------------- fields by name

/** Every field by name, with the ground it stands on and its tile size in vmin. */
export const PATTERNS = {
  blocks: { base: 'black', size: 3.2, make: blocks },
  discs: { base: 'gold-red', size: 5.2, make: discs },
  spirals: { base: 'black', size: 6, make: spirals },
  triangles: { base: 'black', size: 4, make: triangles },
  eyes: { base: 'black', size: 6, make: (box, options) => triangles(box, { colours: ['gold', 'black'], ...options, eyes: true }) },
  checker: { base: 'black', size: 1.6, make: checker },
  waves: { base: 'ultramarine', size: 2.2, make: waves },
  scales: { base: 'emerald', size: 4, make: scales },
  tesserae: { base: 'night', size: 1.5, make: tesserae },
  meadow: { base: 'emerald', size: 3.2, make: meadow },
  rain: { base: 'night', size: 2.4, make: rain },
};

/**
 * A field by its name: `{base, tiles}` for field(). `u` is the panel's unit (P.u), `scale`
 * makes the tiles larger or smaller, everything else goes to the field's own generator. An
 * unknown name gives roundels.
 */
export function pattern(name, box, u, { scale = 1, seed = name, from = 'bottom', scatter, ...rest } = {}) {
  const kind = PATTERNS[String(name).trim().toLowerCase()] ?? PATTERNS.discs;
  return { base: kind.base, tiles: order(kind.make(box, { size: kind.size * u * scale, seed, ...rest }), { from, scatter, seed }) };
}
