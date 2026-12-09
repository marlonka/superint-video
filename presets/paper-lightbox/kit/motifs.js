/**
 * paper-lightbox motifs: what the sheets are cut into.
 *
 * Every motif adds paper, holes and lights to a sheet's cutter `c` (see lightbox.js `layer()`):
 * `c.p` is the paper (a Path2D, nonzero), `c.hole()` cuts the light through, `c.light()` lights
 * a window or a lantern. Coordinates are frame pixels as the resting camera sees the sheet; sizes
 * are given in pixels (scenes pass multiples of the frame's `u`, 1 vmin). A motif that has
 * windows returns them, so a scene can light them in its own order.
 *
 * The shapes are cut the way a paper artist cuts them: smooth knife curves, sharp points, a
 * trunk that tapers, leaf gaps punched into a crown, mullions left standing in a window. Every
 * shape is seeded, so it is the same in every frame.
 */
import { random } from '/runtime/scene.js';
import { lerp, clamp, place } from './lightbox.js';

const R = (seed, i) => random(seed, i);
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- lines

// Paper is filled nonzero, so every closed shape is laid clockwise (as the screen sees it): two
// shapes that overlap then unite, where opposite turns would cancel and punch a hole.
const clockwise = pts => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; }
  return a < 0 ? pts.slice().reverse() : pts;
};

/** A smooth closed or open curve through points (Catmull-Rom as Béziers) into path `p`. */
export function curve(p, pts, { close = false, move = true, k = 1 / 6 } = {}) {
  if (close) pts = clockwise(pts);
  const n = pts.length;
  if (n < 2) return p;
  const at = i => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  if (move) p.moveTo(pts[0][0], pts[0][1]); else p.lineTo(pts[0][0], pts[0][1]);
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k, c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1]);
  }
  if (close) p.closePath();
  return p;
}

/** A polygon into path `p`. */
export function poly(p, pts) {
  pts = clockwise(pts);
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}

/** An ellipse as its own sub-path (clockwise, so it unites under nonzero). */
export function oval(p, x, y, rx, ry = rx, rot = 0) {
  p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  p.closePath();
  return p;
}

/** A rectangle as its own sub-path. */
export function box(p, x, y, w, h) {
  p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h); p.lineTo(x, y + h); p.closePath();
  return p;
}

/** A rectangle with rounded top corners (an arched window when r = w / 2). */
export function arch(p, x, y, w, h, r = w / 2) {
  r = Math.min(r, w / 2, h);
  p.moveTo(x, y + h); p.lineTo(x, y + r);
  p.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  p.lineTo(x + w - r, y);
  p.arc(x + w - r, y + r, r, Math.PI * 1.5, TAU);
  p.lineTo(x + w, y + h); p.closePath();
  return p;
}

/**
 * A limb: a band along the points `pts` that tapers from `w0` to `w1` wide, with a rounded tip.
 * Branches, stems and cords are cut with it.
 */
export function limb(p, pts, w0, w1, { k = 0.12 } = {}) {
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
    const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d;
    const ww = lerp(w0, w1, i / (pts.length - 1)) / 2;
    left.push([pts[i][0] + nx * ww, pts[i][1] + ny * ww]);
    right.push([pts[i][0] - nx * ww, pts[i][1] - ny * ww]);
  }
  return curve(p, [...left, ...right.reverse()], { close: true, k });
}

/** A pointed leaf from its stalk at (x, y) along `a` (radians), `s` long. */
export function leaf(p, x, y, a, s, fat = 0.32) {
  const cx = Math.cos(a), sx = Math.sin(a);
  p.moveTo(x, y);
  p.quadraticCurveTo(x + cx * s * 0.5 + sx * s * fat, y + sx * s * 0.5 - cx * s * fat, x + cx * s, y + sx * s);
  p.quadraticCurveTo(x + cx * s * 0.5 - sx * s * fat, y + sx * s * 0.5 + cx * s * fat, x, y);
  p.closePath();
  return p;
}

/**
 * A branch along the points `pts` (from its base), tapering from `w` to a point, with leaves
 * in pairs along its outer half and a tuft at its tip. For a bough that carries a lantern or a
 * swing, or reaches into the frame.
 */
export function branch(p, pts, w, { seed = 'branch', leaves = 6, size = w * 4 } = {}) {
  limb(p, pts, w, w * 0.22);
  const n = pts.length;
  const along = t => {
    const f = t * (n - 1), i = Math.min(n - 2, Math.floor(f)), k = f - i;
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    return [lerp(ax, bx, k), lerp(ay, by, k), Math.atan2(by - ay, bx - ax)];
  };
  for (let i = 0; i < leaves; i++) {
    const t = 0.35 + 0.6 * (i / Math.max(1, leaves - 1)), [x, y, a] = along(t), side = i % 2 ? 1 : -1;
    leaf(p, x, y, a + side * (0.75 + 0.35 * R(seed, i)) + 0.25, size * (0.75 + 0.4 * R(seed, 20 + i)) * (1.1 - 0.4 * t));
  }
  const [x, y, a] = along(1);
  for (const d of [-0.5, 0.05, 0.6]) leaf(p, x, y, a + d + 0.2, size * 0.85);
  return p;
}

/**
 * A rolling ground line y(x): a few long waves and a few short ones around `y`, `amp` high.
 * The same seed gives the same hills at any width.
 */
export function hillLine(seed, { y, amp, waves = 2.5, width = 1000, phase = 0 }) {
  const k = [0, 1, 2, 3].map(i => (TAU * (waves * (1 + i * 0.83 + R(seed, i) * 0.4))) / width);
  const ph = [0, 1, 2, 3].map(i => R(seed, 10 + i) * TAU);
  const w = [0.55, 0.28, 0.12, 0.05];
  return x => y - amp * (0.5 + 0.5 * w.reduce((s, wi, i) => s + wi * Math.sin(k[i] * (x + phase) + ph[i]), 0) / 1.0);
}

/** A ground line y(x) through points [x, y] in px, eased between them (flat at each point). */
export function through(pts) {
  return x => {
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], t = clamp((x - ax) / (bx - ax));
      return lerp(ay, by, t * t * (3 - 2 * t));
    }
    return pts[pts.length - 1][1];
  };
}

/** Paper from the line y(x) down to `bottom`, between x0 and x1, sampled every `step` px. */
export function ground(p, yOf, x0, x1, bottom, step = 6) {
  p.moveTo(x0, bottom);
  for (let x = x0; x <= x1 + step; x += step) p.lineTo(Math.min(x, x1), yOf(Math.min(x, x1)));
  p.lineTo(x1, bottom); p.closePath();
  return p;
}

// ---------------------------------------------------------------- land

/**
 * A mountain range: knife-cut slopes between `peaks` summits, paper down to `bottom`. With
 * `snow` (0–1), each summit's cap is cut away inside a thin border of paper, down to a zig-zag
 * snow line, so the light behind shows as snow. Returns {y(x), summits}.
 */
export function ridge(c, { x0, x1, y, h, bottom, seed = 'ridge', peaks = 4, jag = 0.5, snow = 0, border = 0 }) {
  const n = Math.max(1, peaks), pts = [];
  for (let i = 0; i <= n * 2; i++) {
    const t = i / (n * 2) + (i > 0 && i < n * 2 ? (R(seed, i) - 0.5) * (0.5 / (n * 2)) : 0);
    const peak = i % 2 === 1;
    const k = peak ? 0.55 + 0.45 * R(seed, 100 + i) : 0.08 + 0.3 * R(seed, 200 + i);
    pts.push([lerp(x0, x1, t), y - h * k]);
  }
  // knife facets: each slope breaks once or twice, a little off the straight line
  let line = pts;
  for (let level = 0; level < 2; level++) {
    const next = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i];
      const d = Math.hypot(bx - ax, by - ay);
      const off = (R(seed, 1000 + level * 997 + i) - 0.5) * d * jag * 0.22;
      next.push([(ax + bx) / 2 + off * 0.3, (ay + by) / 2 + off], [bx, by]);
    }
    line = next;
  }
  const p = c.p;
  p.moveTo(x0, bottom);
  for (const [x, yy] of line) p.lineTo(x, yy);
  p.lineTo(x1, bottom); p.closePath();
  c.solids++;
  const yOf = x => {
    for (let i = 1; i < line.length; i++) {
      if (x <= line[i][0]) {
        const [ax, ay] = line[i - 1], [bx, by] = line[i];
        return lerp(ay, by, clamp((x - ax) / Math.max(1e-6, bx - ax)));
      }
    }
    return line[line.length - 1][1];
  };
  const summits = pts.filter((_, i) => i % 2 === 1);
  if (snow > 0) {
    const b = border || Math.max(2, h * 0.022);
    summits.forEach(([sx, sy], i) => {
      // only summits that stand well above their valleys carry snow
      const prev = pts[i * 2], next = pts[i * 2 + 2];
      const rise = sy - Math.min(prev[1], next[1]);
      if (-rise < h * 0.25) return;
      const depth = h * (0.16 + 0.12 * R(seed, 300 + i)) * snow;
      const lx = lerp(sx, prev[0], 0.55), rx = lerp(sx, next[0], 0.55);
      const q = new Path2D();
      // follow the crest a border's width inside, from the left down to the right
      const steps = 24, top = [];
      for (let k = 0; k <= steps; k++) {
        const x = lerp(lx, rx, k / steps);
        top.push([x, yOf(x) + b]);
      }
      const inside = top.filter(([x, yy]) => yy < sy + depth);
      if (inside.length < 3) return;
      q.moveTo(inside[0][0], inside[0][1]);
      for (const [x, yy] of inside) q.lineTo(x, yy);
      // the snow line: a zig-zag back across, its teeth seeded
      const xr = inside[inside.length - 1][0], xl = inside[0][0], teeth = 5 + Math.floor(R(seed, 400 + i) * 3);
      for (let k = 1; k <= teeth * 2; k++) {
        const x = lerp(xr, xl, k / (teeth * 2));
        const down = k % 2 === 1 ? depth * (0.75 + 0.35 * R(seed, 500 + i * 31 + k)) : depth * (0.35 + 0.2 * R(seed, 600 + i * 31 + k));
        q.lineTo(x, Math.max(yOf(x) + b * 1.5, sy + down));
      }
      q.closePath();
      c.hole(q);
    });
  }
  return { y: yOf, summits };
}

/** Rolling hills from `x0` to `x1` around `y`, paper down to `bottom`. Returns {y(x)}. */
export function hills(c, { x0, x1, y, amp, bottom, seed = 'hills', waves = 2.5, phase = 0 }) {
  const yOf = hillLine(seed, { y, amp, waves, width: x1 - x0, phase });
  ground(c.p, yOf, x0, x1, bottom);
  c.solids++;
  return { y: yOf };
}

/** Grass blades standing on the line y(x), up to `h` high, every `gap` px. */
export function grass(c, yOf, x0, x1, h, { seed = 'grass', gap = 7, lean = 0 } = {}) {
  const p = c.p;
  let i = 0;
  for (let x = x0; x < x1; x += gap * (0.6 + 0.8 * R(seed, i++))) {
    const y = yOf(x) + 2, hh = h * (0.35 + 0.65 * R(seed, 5000 + i) ** 1.6), w = gap * 0.55;
    const tip = (R(seed, 9000 + i) - 0.5) * hh * 0.7 + lean * hh;
    p.moveTo(x - w / 2, y);
    p.quadraticCurveTo(x - w * 0.2 + tip * 0.3, y - hh * 0.6, x + tip, y - hh);
    p.quadraticCurveTo(x + w * 0.1 + tip * 0.3, y - hh * 0.55, x + w / 2, y);
    p.closePath();
  }
  c.solids++;
  return c;
}

/**
 * A meadow's edge on the line y(x): grass of uneven height, now and then a tall stalk with a
 * seed head, a fern frond or a clock of seeds, all cut from the same sheet.
 */
export function meadow(c, yOf, x0, x1, h, { seed = 'meadow', gap = h * 0.35 } = {}) {
  grass(c, yOf, x0, x1, h * 0.55, { seed, gap: gap * 0.45 });
  const p = c.p;
  let i = 0;
  for (let x = x0; x < x1; x += gap * (2.5 + 4 * R(seed, 7000 + i++))) {
    const y = yOf(x) + 2, hh = h * (0.75 + 0.7 * R(seed, 7100 + i)), lean = (R(seed, 7200 + i) - 0.5) * hh * 0.3;
    const w = Math.max(1, h * 0.018), kind = R(seed, 7300 + i), tx = x + lean, ty = y - hh;
    const stalk = (len = 1) => {
      p.moveTo(x - w, y); p.quadraticCurveTo(x + lean * 0.3 - w, y - hh * 0.6 * len, tx - w * 0.4, y - hh * len);
      p.lineTo(tx + w * 0.4, y - hh * len); p.quadraticCurveTo(x + lean * 0.3 + w, y - hh * 0.6 * len, x + w, y); p.closePath();
    };
    if (kind < 0.4) {
      // a grass ear: grains along the top of the stalk, hanging a little
      stalk();
      for (let k = 0; k < 9; k++) {
        const t = k / 8, yy = ty + t * hh * 0.26, side = k % 2 ? 1 : -1;
        oval(p, tx + side * hh * 0.022 * (1 - t * 0.3) + lean * 0.05 * t, yy, hh * 0.012, hh * 0.032, side * 0.5);
      }
    } else if (kind < 0.7) {
      // a fern frond: a curved rachis with leaflets getting smaller to the tip
      const n = 9, bend = (R(seed, 7400 + i) - 0.5) * 2;
      const at = t => [x + lean * t + bend * hh * 0.25 * t * t, y - hh * 0.85 * t];
      for (let k = 0; k < n; k++) {
        const t = 0.2 + 0.78 * (k / n), [bx, by] = at(t), l = hh * 0.17 * (1 - t * 0.75);
        leaf(p, bx, by, -0.35, l, 0.25);
        leaf(p, bx, by, Math.PI + 0.35, l, 0.25);
      }
      const pts = Array.from({ length: 9 }, (_, k) => at(k / 8));
      for (let k = 1; k < pts.length; k++) poly(p, [[pts[k - 1][0] - w, pts[k - 1][1]], [pts[k][0] - w * 0.5, pts[k][1]], [pts[k][0] + w * 0.5, pts[k][1]], [pts[k - 1][0] + w, pts[k - 1][1]]]);
    } else {
      // a clock of seeds: fine spokes, each with a speck at its end
      stalk();
      const r = hh * 0.09;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU, ex = tx + Math.cos(a) * r, ey = ty - r * 0.9 + Math.sin(a) * r;
        poly(p, [[tx - w * 0.3, ty - r * 0.9], [ex, ey], [tx + w * 0.3, ty - r * 0.9]]);
        oval(p, ex, ey, hh * 0.008);
      }
    }
  }
  c.solids++;
  return c;
}

// ---------------------------------------------------------------- trees

/**
 * A fir: a tapering trunk and five to seven tiers of drooping boughs with sharp tips, each side
 * cut a little differently. (x, y) is the foot of the trunk, `h` the height.
 */
export function pine(p, x, y, h, seed = 'pine') {
  const w = h * (0.36 + 0.12 * R(seed, 1));
  const tiers = 5 + Math.floor(R(seed, 2) * 3);
  const trunkH = h * 0.1, trunkW = h * 0.045, crownTop = y - h, crownBottom = y - trunkH;
  const side = dir => {
    const pts = [];
    for (let i = 0; i < tiers; i++) {
      const t1 = (i + 1) / tiers;
      const tipY = lerp(crownTop, crownBottom, t1) + (R(seed, 10 + i * 2 + (dir > 0 ? 0 : 1)) - 0.5) * h * 0.025;
      const half = (w / 2) * (0.28 + 0.72 * t1) * (0.88 + 0.24 * R(seed, 40 + i * 2 + (dir > 0 ? 0 : 1)));
      const notchY = tipY - (crownBottom - crownTop) / tiers * 0.42;
      if (i > 0) pts.push(['n', x + dir * half * 0.34, notchY]);
      pts.push(['t', x + dir * half, tipY]);
    }
    return pts;
  };
  const right = side(1), left = side(-1);
  p.moveTo(x, crownTop);
  let prev = [x, crownTop];
  for (const [kind, px, py] of right) {
    if (kind === 't') p.quadraticCurveTo(lerp(prev[0], px, 0.55), lerp(prev[1], py, 0.15) + (py - prev[1]) * 0.25, px, py);
    else p.lineTo(px, py);
    prev = [px, py];
  }
  p.quadraticCurveTo(lerp(prev[0], x + trunkW / 2, 0.5), prev[1] + h * 0.01, x + trunkW / 2, crownBottom);
  p.lineTo(x + trunkW * 0.62, y); p.lineTo(x - trunkW * 0.62, y); p.lineTo(x - trunkW / 2, crownBottom);
  prev = [x - trunkW / 2, crownBottom];
  for (let i = left.length - 1; i >= 0; i--) {
    const [kind, px, py] = left[i];
    if (kind === 't') { p.quadraticCurveTo(lerp(prev[0], px, 0.5), prev[1] + h * 0.01, px, py); }
    else {
      // from the tip in to the notch above it, along the drooping bough
      p.quadraticCurveTo(lerp(prev[0], px, 0.45), lerp(prev[1], py, 0.85) + (prev[1] - py) * 0.25, px, py);
    }
    prev = [px, py];
  }
  p.quadraticCurveTo(lerp(prev[0], x, 0.45), lerp(prev[1], crownTop, 0.85), x, crownTop);
  p.closePath();
  return p;
}

/** A closed blob around (x, y): `n` points at a seeded radius between r·(1 − wob) and r. */
export function blob(p, x, y, r, { seed = 'blob', n = 7, wob = 0.35, sy = 1 } = {}) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R(seed, i) * 0.5;
    const rr = r * (1 - wob * R(seed, 50 + i));
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * sy]);
  }
  return curve(p, pts, { close: true });
}

/**
 * A broadleaf tree: a trunk with a flared foot that forks into boughs, a canopy of three to five
 * leafy masses with scalloped edges (the boughs show in the gaps between the lower ones), and
 * holes in the foliage where the light shows through, from specks to small gaps. (x, y) is the
 * foot, `h` the height. Returns {crown: [x, y, r]}.
 */
export function broadleaf(c, x, y, h, { seed = 'tree', gaps = 6, spread = 1 } = {}) {
  const p = c.p;
  const cr = h * 0.36 * spread, cy = y - h + cr * 0.95, tw = h * 0.055;
  const lean = (R(seed, 0) - 0.5) * tw * 1.4;
  // masses of foliage: one high in the middle, two or three lower at the sides
  const masses = [[0, -0.32, 0.62]];
  const sides = 2 + Math.floor(R(seed, 1) * 2);
  for (let i = 0; i < sides; i++) {
    const side = i % 2 === 0 ? -1 : 1, k = Math.floor(i / 2);
    masses.push([side * (0.5 + 0.15 * R(seed, 5 + i)), 0.05 - 0.22 * k + 0.12 * R(seed, 9 + i), 0.45 + 0.12 * R(seed, 13 + i)]);
  }
  // the trunk: roots flaring into the ground (closed below it, where the ground hides the
  // edge), a gentle bend, and on up into the middle mass, where it ends unseen
  const foot = y - 1.4 * tw, top = cy - cr * 0.3, bend = (R(seed, 3) - 0.5) * tw * 0.8;
  const mid = t => x + lean * t ** 1.4 + Math.sin(t * Math.PI) * bend;
  const at = t => lerp(foot, top, t), half = t => tw * lerp(0.56, 0.3, t);
  const rise = [0.25, 0.55, 0.8, 1];
  const left = [[x - 1.6 * tw, y + 0.7 * tw], [x - 0.9 * tw, y - 0.3 * tw], [x - 0.6 * tw, foot], ...rise.map(t => [mid(t) - half(t), at(t)])];
  const right = [...rise.map(t => [mid(t) + half(t), at(t)]).reverse(), [x + 0.6 * tw, foot], [x + 0.9 * tw, y - 0.3 * tw], [x + 1.6 * tw, y + 0.7 * tw]];
  curve(p, [...left, ...right]);
  p.lineTo(x + 1.6 * tw, y + 3 * tw); p.lineTo(x - 1.6 * tw, y + 3 * tw); p.closePath();
  const trunkAt = yy => mid(clamp((foot - yy) / (foot - top), 0, 1));
  masses.forEach(([mx, my, mr], i) => {
    const bx = x + lean + mx * cr, by = cy + my * cr, r = mr * cr;
    // the bough to this mass: it leaves the trunk steeply and bends out into the mass
    if (i > 0) {
      const fy = cy + cr * (0.52 - 0.1 * i + 0.06 * R(seed, 70 + i)), fx = trunkAt(fy);
      limb(p, [[fx, fy + tw * 0.8], [lerp(fx, bx, 0.3), lerp(fy, by, 0.62)], [lerp(fx, bx, 0.75), lerp(fy, by, 0.93)], [bx, by]], tw * 0.78, tw * 0.3);
    }
    // the mass: a core and a ring of lobes, flatter below
    oval(p, bx, by, r * 0.8, r * 0.66);
    const lobes = 9 + Math.floor(R(seed, 20 + i) * 5);
    for (let k = 0; k < lobes; k++) {
      const a = (k / lobes) * TAU + R(seed, 30 + i * 17 + k) * 0.35;
      const rr = r * (0.24 + 0.14 * R(seed, 60 + i * 17 + k)) * (Math.sin(a) > 0.3 ? 0.75 : 1);
      const d = r * (0.66 + 0.08 * R(seed, 90 + i * 17 + k));
      oval(p, bx + Math.cos(a) * d, by + Math.sin(a) * d * (Math.sin(a) > 0 ? 0.62 : 0.78), rr, rr * 0.88);
    }
  });
  c.solids++;
  // gaps: a few small ones and many specks, kept apart and well inside the masses
  const placed = [];
  for (let i = 0, tries = 0; i < gaps && tries < gaps * 10; tries++) {
    const mass = masses[Math.floor(R(seed, 150 + tries) * masses.length)];
    const a = R(seed, 100 + tries) * TAU, d = Math.sqrt(R(seed, 200 + tries)) * mass[2] * cr * 0.55;
    const gx = x + lean + mass[0] * cr + Math.cos(a) * d, gy = cy + mass[1] * cr + Math.sin(a) * d * 0.7;
    const speck = R(seed, 250 + tries) < 0.6;
    const r = cr * (speck ? 0.018 + 0.014 * R(seed, 300 + tries) : 0.04 + 0.035 * R(seed, 300 + tries));
    if (placed.some(([px, py, pr]) => Math.hypot(px - gx, py - gy) < pr + r + cr * 0.06)) continue;
    placed.push([gx, gy, r]);
    c.hole(q => blob(q, gx, gy, r, { seed: `${seed}-gap-${tries}`, n: speck ? 5 : 7, wob: speck ? 0.25 : 0.5, sy: 0.8 }));
    i++;
  }
  return { crown: [x + lean, cy - cr * 0.1, cr] };
}

/**
 * A bough reaching in from the frame's edge: a curved branch from (x, y) along `angle` (radians)
 * for `len` px, with twigs and pointed leaves. For the nearest sheet, often out of focus.
 */
export function bough(p, x, y, len, angle, { seed = 'bough', leaves = 1, w = len * 0.035, droop = 0.25 } = {}) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const pt = t => {
    const s = t * len, sag = droop * len * t * t;
    return [x + ux * s, y + uy * s + sag];
  };
  const main = Array.from({ length: 13 }, (_, i) => pt(i / 12));
  limb(p, main, w, w * 0.25);
  const twigs = 6 + Math.floor(R(seed, 1) * 4);
  for (let i = 0; i < twigs; i++) {
    const t = 0.15 + 0.8 * (i / twigs) + R(seed, 10 + i) * 0.04;
    const [bx, by] = pt(t), side = i % 2 === 0 ? 1 : -1;
    const a = angle + side * (0.5 + 0.4 * R(seed, 20 + i)) + droop * t;
    const tl = len * (0.12 + 0.1 * R(seed, 30 + i)) * (1.1 - t * 0.5);
    const tw = [[bx, by], [bx + Math.cos(a) * tl * 0.5, by + Math.sin(a) * tl * 0.5 + tl * 0.08], [bx + Math.cos(a) * tl, by + Math.sin(a) * tl + tl * 0.2]];
    limb(p, tw, w * 0.35, w * 0.1);
    const ls = len * 0.07 * leaves;
    for (let k = 0; k < 4; k++) {
      const f = 0.3 + k * 0.22, lx = lerp(tw[0][0], tw[2][0], f), ly = lerp(tw[0][1], tw[2][1], f) + tl * 0.05 * f;
      leaf(p, lx, ly, a + side * 0.9 + (R(seed, 40 + i * 5 + k) - 0.5) * 0.5, ls * (0.8 + 0.4 * R(seed, 60 + i * 5 + k)));
      leaf(p, lx, ly, a - side * 0.7 + (R(seed, 80 + i * 5 + k) - 0.5) * 0.5, ls * (0.7 + 0.4 * R(seed, 90 + i * 5 + k)));
    }
  }
  for (let k = 0; k < 6; k++) {
    const [lx, ly] = pt(0.86 + k * 0.025);
    leaf(p, lx, ly, angle + (k % 2 ? 0.8 : -0.8) + droop, len * 0.065 * leaves);
  }
  return p;
}

/** A bare tree: a trunk that splits into thinner and thinner branches. */
export function bareTree(p, x, y, h, { seed = 'bare', depth = 5, spread = 0.55 } = {}) {
  const branch = (bx, by, len, ang, w, d, k) => {
    const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
    const nx = Math.sin(ang), ny = -Math.cos(ang), w2 = w * 0.62; // clockwise: up its left side first
    const bend = (R(seed, k * 7 + 1) - 0.5) * len * 0.2;
    p.moveTo(bx + nx * w / 2, by + ny * w / 2);
    p.quadraticCurveTo((bx + ex) / 2 + nx * (w / 2 + bend), (by + ey) / 2 + ny * (w / 2 + bend), ex + nx * w2 / 2, ey + ny * w2 / 2);
    p.lineTo(ex - nx * w2 / 2, ey - ny * w2 / 2);
    p.quadraticCurveTo((bx + ex) / 2 - nx * (w / 2 - bend), (by + ey) / 2 - ny * (w / 2 - bend), bx - nx * w / 2, by - ny * w / 2);
    p.closePath();
    if (d <= 0 || w2 < 1.1) return;
    const kids = 2 + (R(seed, k * 7 + 2) > 0.6 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const a = ang + (i - (kids - 1) / 2) * spread * (0.8 + 0.5 * R(seed, k * 7 + 3 + i)) + (R(seed, k * 7 + 6) - 0.5) * 0.3;
      branch(ex, ey, len * (0.62 + 0.18 * R(seed, k * 13 + i)), a, w2, d - 1, k * 3 + i + 1);
    }
  };
  branch(x, y, h * 0.34, -Math.PI / 2 + (R(seed, 0) - 0.5) * 0.12, h * 0.075, depth, 1);
  return p;
}

/**
 * A strip of trees standing on the line y(x): firs, broadleaves or both, `h` tall on average,
 * about `gap` px apart. Trees broadleaf leave their gaps in the sheet.
 */
export function forest(c, yOf, x0, x1, h, { seed = 'forest', gap = h * 0.32, kind = 'pine', gaps = 5 } = {}) {
  let i = 0;
  for (let x = x0; x < x1; x += gap * (0.55 + 0.9 * R(seed, i++))) {
    const th = h * (0.6 + 0.6 * R(seed, 100 + i));
    const broad = kind === 'broad' || (kind === 'mixed' && R(seed, 200 + i) > 0.6);
    if (broad) broadleaf(c, x, yOf(x) + h * 0.04, th * 0.9, { seed: `${seed}-${i}`, gaps });
    else { pine(c.p, x, yOf(x) + h * 0.04, th, `${seed}-${i}`); c.solids++; }
  }
  return c;
}

/**
 * A tree line or a hedge on y(x): crowns standing shoulder to shoulder, `h` high, round ones
 * with now and then a poplar or a fir rising out of them. No trunks: at a distance a row of
 * trees is one scalloped edge.
 */
export function treeline(c, yOf, x0, x1, h, { seed = 'treeline', tall = 0.15 } = {}) {
  const p = c.p;
  let i = 0;
  for (let x = x0; x < x1; i++) {
    const r = h * (0.32 + 0.22 * R(seed, i)), y = yOf(x), kind = R(seed, 500 + i);
    if (kind < tall * 0.5) {
      // a poplar: a tall narrow crown
      const ph = h * (1.5 + 0.5 * R(seed, 900 + i));
      curve(p, [[x - r * 0.55, y + 1], [x - r * 0.62, y - ph * 0.45], [x, y - ph], [x + r * 0.62, y - ph * 0.45], [x + r * 0.55, y + 1]], { close: true });
    } else if (kind < tall) {
      pine(p, x, y + 1, h * (1.3 + 0.4 * R(seed, 900 + i)), `${seed}-f${i}`);
    } else {
      oval(p, x, y - r * 0.55, r, r * 0.9);
      oval(p, x + r * 0.5, y - r * 0.2, r * 0.7, r * 0.6);
    }
    x += r * (1.1 + 0.6 * R(seed, 700 + i));
  }
  c.solids++;
  return c;
}

// ---------------------------------------------------------------- sky

/** The moon (or the sun) as a hole through the sheet, with its light: a disc or a crescent. */
export function moon(c, x, y, r, { phase = 0, colour = '#fff4dc', power = 1 } = {}) {
  const q = new Path2D();
  if (phase > 0.02) {
    // a crescent: the disc minus a disc moved by `phase` of its radius
    const off = r * 2 * clamp(phase, 0, 1);
    const a = Math.acos(clamp(off / (2 * r), -1, 1));
    q.arc(x, y, r, -a, a, true);
    q.arc(x + off, y, r, Math.PI - a, Math.PI + a, false);
    q.closePath();
  } else oval(q, x, y, r);
  c.hole(q);
  c.light(q, colour, power);
  return q;
}

/**
 * Stars pricked through the sheet: `n` pinholes and a few four-pointed stars between x0…x1
 * and y0…y1, the bigger ones lit, kept off the box `avoid` ([x, y, w, h]).
 */
export function stars(c, { x0, x1, y0, y1, n = 40, r = 3, seed = 'stars', avoid = null, colour = '#fff6e0', power = 1 }) {
  const q = new Path2D();
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, R(seed, i)), y = lerp(y0, y1, R(seed, 1000 + i) ** 1.3);
    if (avoid && x > avoid[0] && x < avoid[0] + avoid[2] && y > avoid[1] && y < avoid[1] + avoid[3]) continue;
    const big = R(seed, 2000 + i) > 0.86;
    const s = r * (big ? 2.6 : 0.6 + 0.6 * R(seed, 3000 + i));
    if (big) {
      // a four-pointed star cut with a knife
      q.moveTo(x, y - s);
      q.quadraticCurveTo(x + s * 0.12, y - s * 0.12, x + s, y);
      q.quadraticCurveTo(x + s * 0.12, y + s * 0.12, x, y + s);
      q.quadraticCurveTo(x - s * 0.12, y + s * 0.12, x - s, y);
      q.quadraticCurveTo(x - s * 0.12, y - s * 0.12, x, y - s);
      q.closePath();
    } else oval(q, x, y, s);
  }
  c.hole(q);
  c.light(q, colour, power * 0.85);
  return q;
}

/** A gull: two bent wings that beat with `phase` (radians). */
export function bird(p, x, y, s, phase = 0, dir = 1) {
  const f = Math.sin(phase);
  const lift = f * s * 0.45;
  const m = place(x, y, [s * dir, s]);
  const q = new Path2D();
  q.moveTo(-1, -0.15 - lift / s);
  q.quadraticCurveTo(-0.55, -0.42 - lift / s * 0.6, -0.08, -0.02);
  q.lineTo(0, 0.08);
  q.lineTo(0.08, -0.02);
  q.quadraticCurveTo(0.55, -0.42 - lift / s * 0.6, 1, -0.15 - lift / s);
  q.quadraticCurveTo(0.5, -0.22 - lift / s * 0.3, 0.06, 0.1);
  q.lineTo(0, 0.2);
  q.lineTo(-0.06, 0.1);
  q.quadraticCurveTo(-0.5, -0.22 - lift / s * 0.3, -1, -0.15 - lift / s);
  q.closePath();
  p.addPath(q, m);
  return p;
}

/**
 * A cut cloud: a long, low band with tapered ends and a few soft swells along its top, the way
 * a paper artist cuts a streak of evening cloud. (x, y) is its left end, `w` its length.
 */
export function cloud(p, x, y, w, { seed = 'cloud', lobes = 4, h = w * 0.16 } = {}) {
  const top = [], bottom = [];
  const n = lobes * 4;
  for (let i = 0; i <= n; i++) {
    const t = i / n, env = Math.sin(Math.PI * t) ** 0.7;
    const swell = 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * t * lobes + R(seed, 1) * 2)) ** 0.8 * (0.7 + 0.6 * R(seed, 10 + Math.floor(t * lobes)));
    top.push([x + w * t, y - h * env * swell]);
    bottom.push([x + w * t, y + h * 0.22 * env * (0.6 + 0.4 * Math.sin(TAU * t * 1.5 + R(seed, 2) * 6))]);
  }
  curve(p, [...top, ...bottom.reverse()], { close: true });
  return p;
}

/**
 * A paper lantern: a round body whose ribs stand dark across its light, a cap, a foot and a
 * tassel. (x, y) is the top of its cord; `s` its body's height; `swing` (radians) swings it on
 * its cord. Returns the light's path.
 */
export function lantern(c, x, y, s, { power = 1, colour, cord = s * 0.5, swing = 0 } = {}) {
  const p = c.p, w = s * 0.86;
  const cx = x + Math.sin(swing) * cord, cy = y + Math.cos(swing) * cord;
  const m = place(cx, cy, 1, -swing);
  // cord
  poly(p, [[x - s * 0.02, y], [cx - s * 0.02, cy + 1], [cx + s * 0.02, cy + 1], [x + s * 0.02, y]]);
  // caps and tassel (paper)
  const body = new Path2D();
  box(body, -w * 0.3, -s * 0.02, w * 0.6, s * 0.12);
  box(body, -w * 0.3, s * 0.9, w * 0.6, s * 0.12);
  poly(body, [[-s * 0.025, s], [s * 0.025, s], [s * 0.06, s * 1.28], [-s * 0.06, s * 1.28]]);
  p.addPath(body, m);
  c.solids++;
  // the light, with ribs cut across it: meridians standing dark (even-odd)
  const light = new Path2D();
  oval(light, 0, s * 0.5, w / 2, s * 0.42);
  for (const k of [-0.62, 0, 0.62]) {
    const rx = (w / 2) * k, th = s * 0.022;
    light.moveTo(rx - th, s * 0.14);
    light.quadraticCurveTo(rx * 1.32 - th, s * 0.5, rx - th, s * 0.86);
    light.lineTo(rx + th, s * 0.86);
    light.quadraticCurveTo(rx * 1.32 + th, s * 0.5, rx + th, s * 0.14);
    light.closePath();
  }
  const q = new Path2D();
  q.addPath(light, m);
  c.light(q, colour, power);
  return q;
}

/**
 * A garland of lanterns on a sagging cord from (x0, y0) to (x1, y1): `n` lanterns `s` high.
 * `power(i)` lights each. Returns their positions.
 */
export function garland(c, x0, y0, x1, y1, { n = 6, sag = 0.12, s = 20, power = () => 1, colour, swing = 0 } = {}) {
  const p = c.p, len = Math.hypot(x1 - x0, y1 - y0), dip = len * sag, th = Math.max(1.2, s * 0.05);
  const at = t => [lerp(x0, x1, t), lerp(y0, y1, t) + 4 * dip * t * (1 - t)];
  const steps = 24, top = [], bot = [];
  for (let i = 0; i <= steps; i++) { const [x, y] = at(i / steps); top.push([x, y - th / 2]); bot.push([x, y + th / 2]); }
  poly(p, [...top, ...bot.reverse()]);
  c.solids++;
  const spots = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, [x, y] = at(t);
    lantern(c, x, y, s * (0.9 + 0.2 * R('garland', i)), { power: power(i), colour, cord: s * 0.25, swing: swing * Math.sin(i * 1.7) });
    spots.push([x, y + s * 0.7]);
  }
  return spots;
}

// ---------------------------------------------------------------- buildings

/**
 * Windows: each window is a light with a cross of paper left standing in it (mullions).
 * Returns the light's path for a window x, y, w, h.
 */
export function windowPanes(x, y, w, h, { bars = true, archTop = false } = {}) {
  const q = new Path2D();
  if (!bars) { if (archTop) arch(q, x, y, w, h); else box(q, x, y, w, h); return q; }
  const b = Math.max(1, Math.min(w, h) * 0.12);
  const pw = (w - b) / 2, ph = (h - b) / 2;
  if (archTop) {
    arch(q, x, y, pw, h, pw);
    arch(q, x + pw + b, y, pw, h, pw);
  } else {
    box(q, x, y, pw, ph); box(q, x + pw + b, y, pw, ph);
    box(q, x, y + ph + b, pw, ph); box(q, x + pw + b, y + ph + b, pw, ph);
  }
  return q;
}

/**
 * A house standing on (x, y): `w` wide, walls `h` high, a roof (`gable`, `hip`, `flat` or
 * `step`), maybe a chimney, windows in rows. Returns its windows [{x, y, w, h}] in sheet pixels,
 * left to right and top to bottom, and the chimney's top (for smoke).
 */
export function house(c, x, y, w, h, { seed = 'house', roof = 'gable', chimney = true, rows = 0, cols = 0, door = true, archTop = false } = {}) {
  const p = c.p;
  const rh = roof === 'flat' ? 0 : w * (roof === 'step' ? 0.5 : 0.42);
  const over = w * 0.06;
  box(p, x, y - h, w, h + 1);
  if (roof === 'gable') poly(p, [[x - over, y - h + 1], [x + w / 2, y - h - rh], [x + w + over, y - h + 1]]);
  else if (roof === 'hip') poly(p, [[x - over, y - h + 1], [x + w * 0.22, y - h - rh * 0.8], [x + w * 0.78, y - h - rh * 0.8], [x + w + over, y - h + 1]]);
  else if (roof === 'step') {
    // a stepped gable, as on old harbour houses
    const steps = 4, sw = w / (steps * 2);
    const pts = [[x, y - h + 1]];
    for (let i = 0; i < steps; i++) { const yy = y - h - (rh / steps) * (i + 1); pts.push([x + sw * i, yy], [x + sw * (i + 1), yy]); }
    for (let i = steps - 1; i >= 0; i--) { const yy = y - h - (rh / steps) * (i + 1); pts.push([x + w - sw * (i + 1), yy], [x + w - sw * i, yy]); }
    pts.push([x + w, y - h + 1]);
    poly(p, pts);
  } else box(p, x - over * 0.5, y - h - w * 0.05, w + over, w * 0.06);
  let smoke = null;
  if (chimney && roof !== 'step') {
    const cx = x + w * (R(seed, 1) > 0.5 ? 0.72 : 0.22), cw = w * 0.1;
    const top = y - h - rh * (roof === 'flat' ? 0 : 0.75) - w * 0.16;
    box(p, cx, top, cw, w * 0.4);
    box(p, cx - cw * 0.15, top - cw * 0.12, cw * 1.3, cw * 0.3);
    smoke = [cx + cw / 2, top - cw * 0.12];
  }
  c.solids++;
  const windows = [];
  const nr = rows || Math.max(1, Math.round(h / (w * 0.42))), nc = cols || Math.max(1, Math.round(w / (h * 0.55 + w * 0.12)));
  const ww = Math.min(w / (nc * 1.9), h / (nr * 2.2)), wh = ww * (archTop ? 1.6 : 1.3);
  for (let r = 0; r < nr; r++) {
    for (let k = 0; k < nc; k++) {
      const wx = x + (w * (k + 0.5)) / nc - ww / 2;
      const wy = y - h + (h * (r + 0.42)) / (nr + (door ? 0.35 : 0)) - wh / 2;
      if (door && r === nr - 1 && nc > 1 && k === Math.floor(nc / 2)) continue;
      windows.push({ x: wx, y: wy, w: ww, h: wh, archTop });
    }
  }
  if (door) {
    const dw = Math.min(w * 0.18, ww * 1.1), dh = dw * 1.8;
    const dx = x + w / 2 - dw / 2 + (nc > 1 ? 0 : w * 0.22);
    windows.push({ x: dx, y: y - dh, w: dw, h: dh, door: true });
  }
  return { windows, smoke, top: y - h - rh };
}

/**
 * Lights windows: `power(i, win)` (0–1) for each. Windows that burn alike are lit together, in
 * a dozen steps of brightness, so a city of a thousand windows costs a dozen fills.
 */
export function lightWindows(c, windows, power, colour, { levels = 12 } = {}) {
  const batches = new Map();
  windows.forEach((win, i) => {
    const k = power(i, win);
    if (k <= 0.02) return;
    const q = Math.min(levels, Math.max(1, Math.round(k * levels)));
    if (!batches.has(q)) batches.set(q, new Path2D());
    batches.get(q).addPath(windowPanes(win.x, win.y, win.w, win.h, { bars: !win.door && win.w > 9, archTop: win.archTop }));
  });
  for (const [q, path] of batches) c.light(path, colour, q / levels);
}

/**
 * A church: nave and a tower with a spire, an arched window high in the tower. Returns windows.
 */
export function church(c, x, y, w, h, { seed = 'church' } = {}) {
  const p = c.p;
  const tw = w * 0.34, th = h * 1.15, nave = w - tw;
  box(p, x + tw * 0.8, y - h * 0.55, nave, h * 0.55 + 1);
  poly(p, [[x + tw * 0.8, y - h * 0.55 + 1], [x + tw * 0.8 + nave / 2, y - h * 0.55 - nave * 0.42], [x + w + tw * 0.8 - tw * 0.8, y - h * 0.55 + 1]]);
  box(p, x, y - th, tw, th + 1);
  poly(p, [[x - tw * 0.08, y - th + 1], [x + tw / 2, y - th - tw * 1.9], [x + tw * 1.08, y - th + 1]]);
  // a cross on the spire
  const sx = x + tw / 2, sy = y - th - tw * 1.9;
  box(p, sx - tw * 0.03, sy - tw * 0.4, tw * 0.06, tw * 0.42);
  box(p, sx - tw * 0.14, sy - tw * 0.3, tw * 0.28, tw * 0.06);
  c.solids++;
  const windows = [
    { x: x + tw * 0.32, y: y - th + th * 0.12, w: tw * 0.36, h: tw * 0.62, archTop: true },
    { x: x + tw * 0.8 + nave * 0.25, y: y - h * 0.42, w: nave * 0.13, h: h * 0.26, archTop: true },
    { x: x + tw * 0.8 + nave * 0.62, y: y - h * 0.42, w: nave * 0.13, h: h * 0.26, archTop: true },
  ];
  return { windows, top: sy - tw * 0.4 };
}

/**
 * A village along the line y(x): houses of seeded widths, heights and roofs, a church where
 * `church` (a fraction of the run) says, chimneys, windows. Returns {windows, smoke}, windows in
 * left-to-right order.
 */
export function town(c, yOf, x0, x1, h, { seed = 'town', church: churchAt = 0.55, gap = 0.12, roofs = ['gable', 'gable', 'hip', 'step'] } = {}) {
  const windows = [], smoke = [];
  let x = x0, i = 0, churchDone = churchAt < 0;
  while (x < x1) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    if (!churchDone && t >= churchAt) {
      const cw = h * 1.1;
      const res = church(c, x, Math.max(yOf(x), yOf(x + cw)) + 2, cw, h * 1.05, { seed: `${seed}-church` });
      windows.push(...res.windows);
      x += cw + h * gap;
      churchDone = true;
      continue;
    }
    const w = h * (0.55 + 0.5 * R(seed, i)), hh = h * (0.55 + 0.55 * R(seed, 100 + i));
    const roof = roofs[Math.floor(R(seed, 200 + i) * roofs.length)];
    const base = Math.max(yOf(x), yOf(x + w)) + 2;
    const res = house(c, x, base, w, hh, { seed: `${seed}-${i}`, roof, chimney: R(seed, 300 + i) > 0.35, door: R(seed, 400 + i) > 0.3 });
    windows.push(...res.windows);
    if (res.smoke) smoke.push(res.smoke);
    x += w + h * gap * (0.4 + R(seed, 500 + i));
    i++;
  }
  return { windows, smoke };
}

// ---------------------------------------------------------------- the box

// ---------------------------------------------------------------- people and things

/**
 * A person in silhouette, facing `dir` (1 = right): head, a coat that flares a little at the
 * hem, arms and legs as tapering limbs. (x, y) is between the feet, `h` the height. `arm` lifts
 * the front arm (radians from hanging, up to about 2.6 = straight up), `step` (a phase in turns)
 * swings legs and arms for walking, `stride` how far (0 = standing). `child` gives a larger head
 * and shorter legs. Returns the front hand.
 */
export function person(p, x, y, h, { arm = 0.15, step = 0, stride = 0, dir = 1, child = false } = {}) {
  const P = (px, py) => [x + px * h * dir, y + py * h];
  const hr = child ? 0.085 : 0.066, neck = child ? -0.8 : -0.84, hip = child ? -0.42 : -0.47;
  const sw = Math.sin(step * TAU) * stride;
  // head and neck
  const [hx, hy] = P(0.015, neck - hr * 1.05);
  oval(p, hx, hy, hr * h, hr * h * 1.08);
  limb(p, [P(0, neck - 0.02), P(0.004, neck + 0.04)], 0.05 * h, 0.06 * h);
  // the coat: shoulders, waist, a hem that flares
  const hem = hip + (child ? 0.08 : 0.11);
  curve(p, [P(-0.07, neck + 0.03), P(0.065, neck + 0.025), P(0.075, neck + 0.12), P(0.06, hip - 0.05), P(0.1 + 0.02 * sw, hem), P(-0.095 + 0.02 * sw, hem + 0.01), P(-0.07, hip - 0.05), P(-0.085, neck + 0.1)], { close: true, k: 0.14 });
  // legs: thigh and shin, a knee that bends when the leg swings back, a foot
  const leg = (side, a) => {
    const th = (child ? 0.21 : 0.25), sh = th;
    const kx = Math.sin(a) * th, ky = Math.cos(a) * th;
    const bend = Math.max(0, -a) * 0.9 + 0.04;
    const fx = kx + Math.sin(a - bend) * sh, fy = ky + Math.cos(a - bend) * sh;
    const base = hip + 0.01;
    limb(p, [P(side * 0.022, base), P(side * 0.012 + kx, base + ky), P(fx, Math.min(-0.012, base + fy))], 0.072 * h, 0.042 * h);
    const [ax, ay] = P(fx - 0.01, Math.min(-0.012, base + fy) + 0.004), [bx, by] = P(fx + 0.075, Math.min(-0.012, base + fy) + 0.01);
    limb(p, [[ax, ay], [bx, by]], 0.034 * h, 0.026 * h);
  };
  leg(-1, -sw * 0.45);
  leg(1, sw * 0.45);
  // arms: the back arm swings with the walk, the front one is lifted by `arm`
  const shoulder = [0, neck + 0.05], al = child ? 0.15 : 0.17;
  const armAt = (a, elbow) => {
    const ex = shoulder[0] + Math.sin(a) * al, ey = shoulder[1] + Math.cos(a) * al;
    const hx2 = ex + Math.sin(a + elbow) * al, hy2 = ey + Math.cos(a + elbow) * al;
    limb(p, [P(...shoulder), P(ex, ey), P(hx2, hy2)], 0.05 * h, 0.032 * h);
    const [qx, qy] = P(hx2, hy2);
    oval(p, qx, qy, 0.022 * h);
    return [qx, qy];
  };
  armAt(-sw * 0.6 - 0.1, 0.25);
  return armAt(Math.max(0.05, arm + sw * 0.6), Math.min(0.3, arm * 0.15));
}

/**
 * A diamond kite with its centre at (x, y), `s` tall, turned by `rot`. Returns its parts as
 * paths: `panels` (lay them in a tinted tissue layer), `frame` (spars and outline, for a card
 * layer just in front), and `tie`, where the line is tied, and `tail`, the foot of the tail.
 */
export function kite(x, y, s, { rot = 0 } = {}) {
  const m = place(x, y, s, rot);
  const P = (u, v) => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f];
  const T = P(0, -0.5), Rr = P(0.34, -0.16), Bm = P(0, 0.5), Lf = P(-0.34, -0.16);
  const panels = poly(new Path2D(), [T, Rr, Bm, Lf]);
  const frame = new Path2D(), w = s * 0.026;
  for (const [a, b] of [[T, Rr], [Rr, Bm], [Bm, Lf], [Lf, T]]) limb(frame, [a, b], w, w);
  limb(frame, [T, Bm], w * 1.3, w);
  limb(frame, [Lf, P(0, -0.19), Rr], w, w);
  return { panels, frame, tie: P(0, -0.08), tail: Bm };
}

/**
 * A line that hangs between (x0, y0) and (x1, y1) with `sag` (fraction of its length), `w` px
 * thick, into path `p`. Kite lines, cords, ropes.
 */
export function line(p, x0, y0, x1, y1, { sag = 0.05, w = 1.4, n = 16 } = {}) {
  const len = Math.hypot(x1 - x0, y1 - y0), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(x0, x1, t), lerp(y0, y1, t) + 4 * sag * len * t * (1 - t)]); }
  return limb(p, pts, w, w);
}

/**
 * A windmill: a tapering tower with a cap, a door and a lit window, and four lattice sails
 * turned by `angle`. (x, y) is its foot, `h` its height to the hub. Returns {window, hub}.
 */
export function windmill(c, x, y, h, { angle = 0 } = {}) {
  const p = c.p, hub = [x, y - h];
  curve(p, [[x - 0.2 * h, y + 2], [x - 0.15 * h, y - 0.5 * h], [x - 0.11 * h, y - 0.93 * h], [x + 0.11 * h, y - 0.93 * h], [x + 0.15 * h, y - 0.5 * h], [x + 0.2 * h, y + 2]], { close: true, k: 0.08 });
  // the cap, a little wider than the top
  curve(p, [[x - 0.15 * h, y - 0.9 * h], [x - 0.1 * h, y - 1.06 * h], [x, y - 1.12 * h], [x + 0.1 * h, y - 1.06 * h], [x + 0.15 * h, y - 0.9 * h]], { close: true });
  // sails: a spar and a lattice frame on its trailing side, four of them round the hub
  const sail = a => {
    const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, L = h * 0.95, W = h * 0.17;
    const at = (t, s) => [hub[0] + ux * L * t + nx * W * s, hub[1] + uy * L * t + ny * W * s];
    limb(p, [at(0, 0), at(1.02, 0)], h * 0.035, h * 0.022);
    const t0 = 0.16, rails = [0, 1];
    for (const r of rails) limb(p, [at(t0, r), at(1, r)], h * 0.016, h * 0.014);
    for (let k = 0; k <= 5; k++) { const t = lerp(t0, 1, k / 5); limb(p, [at(t, 0), at(t, 1)], h * 0.014, h * 0.014); }
  };
  for (let k = 0; k < 4; k++) sail(angle + (k * Math.PI) / 2);
  oval(p, hub[0], hub[1], h * 0.045);
  c.solids++;
  const win = new Path2D();
  arch(win, x - 0.045 * h, y - 0.62 * h, 0.09 * h, 0.13 * h);
  const door = new Path2D();
  arch(door, x - 0.06 * h, y - 0.2 * h, 0.12 * h, 0.2 * h);
  return { window: win, door, hub };
}

/**
 * A boat on the water at (x, y) (the middle of its waterline), `s` long, rocked by `rot`. A
 * hull with a sheer that rises to the bow, a cabin with a window, a mast; with `sail`, a main
 * and a jib. Returns {sails, window} as paths (sails for a tissue layer), the hull in `c.p`.
 */
export function boat(c, x, y, s, { rot = 0, sail = true, dir = 1 } = {}) {
  const m = place(x, y, s, rot);
  const P = (u, v) => [m.a * u * dir + m.c * v + m.e, m.b * u * dir + m.d * v + m.f];
  const p = c.p;
  curve(p, [P(-0.5, -0.09), P(-0.1, -0.06), P(0.3, -0.08), P(0.52, -0.16), P(0.4, 0.04), P(0.1, 0.1), P(-0.35, 0.09), P(-0.48, 0.02)], { close: true, k: 0.12 });
  poly(p, [P(-0.28, -0.07), P(-0.28, -0.2), P(-0.04, -0.2), P(0.02, -0.07)]);
  limb(p, [P(0.06, -0.06), P(0.06, -1.05)], s * 0.022, s * 0.014);
  c.solids++;
  const cabin = new Path2D();
  box(cabin, ...P(-0.22, -0.17), s * 0.06, s * 0.05);
  let sails = null;
  if (sail) {
    sails = new Path2D();
    curve(sails, [P(0.035, -1.0), P(-0.08, -0.6), P(-0.38, -0.14), P(0.035, -0.14)], { close: true, k: 0.05 });
    poly(sails, [P(0.085, -0.96), P(0.47, -0.17), P(0.085, -0.17)]);
  }
  return { sails, window: cabin };
}

/**
 * The sea's surface from x0 to x1 around y, paper down to `bottom`: trochoid waves whose
 * crests are sharp and troughs wide, `amp` high and `len` long, moved by `phase` (radians).
 * Returns y(x) of the surface.
 */
export function sea(c, { x0, x1, y, amp, len, bottom, phase = 0, seed = 'sea' }) {
  const k = TAU / len, r = amp / 2, pts = [];
  const jitter = R(seed, 1) * TAU;
  for (let a = x0 - len; a <= x1 + len; a += len / 14) {
    const rr = r * (0.75 + 0.25 * Math.sin(a * k * 0.31 + jitter));
    const th = a * k + phase;
    pts.push([a - rr * 0.8 * Math.sin(th), y - rr * Math.cos(th)]);
  }
  const p = c.p;
  p.moveTo(pts[0][0], bottom);
  for (const [px, py] of pts) p.lineTo(px, py);
  p.lineTo(pts[pts.length - 1][0], bottom); p.closePath();
  c.solids++;
  return xx => {
    for (let i = 1; i < pts.length; i++) if (pts[i][0] >= xx) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      return lerp(ay, by, clamp((xx - ax) / Math.max(1e-6, bx - ax)));
    }
    return y;
  };
}

/**
 * A lighthouse on (x, y), `h` tall: a tapering tower with two small windows and a door, a
 * gallery with a railing, the lantern room (a light with its glazing bars), a dome. With
 * `beam` (radians, 0 = right) a beam of light leaves the lantern, `reach` px long.
 */
export function lighthouse(c, x, y, h, { power = 1, colour, beam = null, reach = h * 3, spread = 0.1 } = {}) {
  const p = c.p, top = y - 0.72 * h;
  poly(p, [[x - 0.12 * h, y + 2], [x - 0.075 * h, top], [x + 0.075 * h, top], [x + 0.12 * h, y + 2]]);
  box(p, x - 0.115 * h, top - 0.025 * h, 0.23 * h, 0.03 * h);
  for (let k = 0; k <= 6; k++) box(p, x - 0.105 * h + (k * 0.21 * h) / 6 - 0.004 * h, top - 0.075 * h, 0.008 * h, 0.05 * h);
  box(p, x - 0.11 * h, top - 0.08 * h, 0.22 * h, 0.01 * h);
  // lantern room: posts, then the dome and finial
  const lr = top - 0.2 * h;
  box(p, x - 0.065 * h, lr, 0.13 * h, 0.012 * h);
  for (const k of [-1, 0, 1]) box(p, x + k * 0.055 * h - 0.006 * h, lr, 0.012 * h, 0.125 * h);
  p.moveTo(x - 0.08 * h, lr + 2); p.quadraticCurveTo(x - 0.07 * h, lr - 0.07 * h, x, lr - 0.08 * h); p.quadraticCurveTo(x + 0.07 * h, lr - 0.07 * h, x + 0.08 * h, lr + 2); p.closePath();
  limb(p, [[x, lr - 0.07 * h], [x, lr - 0.13 * h]], 0.014 * h, 0.006 * h);
  c.solids++;
  const lamp = new Path2D();
  box(lamp, x - 0.06 * h, lr + 0.01 * h, 0.12 * h, 0.115 * h);
  const lights = new Path2D();
  arch(lights, x - 0.02 * h, y - 0.5 * h, 0.04 * h, 0.065 * h);
  arch(lights, x - 0.017 * h, y - 0.28 * h, 0.034 * h, 0.055 * h);
  c.light(lights, colour, power * 0.8);
  c.light(lamp, '#fff4d8', power);
  if (beam !== null) {
    const lx = x, ly = lr + 0.065 * h, a0 = beam - spread, a1 = beam + spread;
    const q = new Path2D();
    q.moveTo(lx + Math.cos(beam - Math.PI / 2) * 0.03 * h, ly + Math.sin(beam - Math.PI / 2) * 0.03 * h);
    q.lineTo(lx + Math.cos(a0) * reach, ly + Math.sin(a0) * reach);
    q.lineTo(lx + Math.cos(a1) * reach, ly + Math.sin(a1) * reach);
    q.lineTo(lx + Math.cos(beam + Math.PI / 2) * 0.03 * h, ly + Math.sin(beam + Math.PI / 2) * 0.03 * h);
    q.closePath();
    c.light(q, '#fff2d2', power * 0.38, null, [lx, ly, lx + Math.cos(beam) * reach, ly + Math.sin(beam) * reach]);
  }
  return { lamp: [x, lr + 0.065 * h] };
}

/**
 * A tower of a city on (x, y), `w` wide and `h` tall, with a grid of windows and a roof:
 * 'flat' (a parapet and a water tank on legs), 'step' (set back twice), 'spire', 'dome' or
 * 'gable'. Returns {windows, top}; each window has a seeded `rank` (0–1) for lighting in turn.
 */
export function tower(c, x, y, w, h, { seed = 'tower', roof = 'flat', cols = 0, rows = 0 } = {}) {
  const p = c.p;
  box(p, x, y - h, w, h + 2);
  let top = y - h;
  if (roof === 'flat') {
    box(p, x - w * 0.03, y - h - w * 0.05, w * 1.06, w * 0.07);
    const tx = x + w * (0.2 + 0.4 * R(seed, 1)), tw = w * 0.22;
    for (const k of [0.15, 0.85]) box(p, tx + tw * k - w * 0.012, y - h - w * 0.2, w * 0.024, w * 0.16);
    box(p, tx, y - h - w * 0.36, tw, w * 0.18);
    poly(p, [[tx - w * 0.01, y - h - w * 0.36], [tx + tw / 2, y - h - w * 0.44], [tx + tw + w * 0.01, y - h - w * 0.36]]);
    top = y - h - w * 0.44;
  } else if (roof === 'step') {
    box(p, x + w * 0.12, y - h - w * 0.3, w * 0.76, w * 0.32);
    box(p, x + w * 0.27, y - h - w * 0.55, w * 0.46, w * 0.27);
    limb(p, [[x + w / 2, y - h - w * 0.54], [x + w / 2, y - h - w * 0.95]], w * 0.05, w * 0.015);
    top = y - h - w * 0.95;
  } else if (roof === 'spire') {
    poly(p, [[x, y - h + 1], [x + w / 2, y - h - w * 1.1], [x + w, y - h + 1]]);
    top = y - h - w * 1.1;
  } else if (roof === 'dome') {
    p.moveTo(x + w * 0.1, y - h + 1); p.quadraticCurveTo(x + w * 0.1, y - h - w * 0.5, x + w / 2, y - h - w * 0.52);
    p.quadraticCurveTo(x + w * 0.9, y - h - w * 0.5, x + w * 0.9, y - h + 1); p.closePath();
    limb(p, [[x + w / 2, y - h - w * 0.5], [x + w / 2, y - h - w * 0.75]], w * 0.04, w * 0.015);
    top = y - h - w * 0.75;
  } else {
    poly(p, [[x - w * 0.04, y - h + 1], [x + w / 2, y - h - w * 0.45], [x + w * 1.04, y - h + 1]]);
    top = y - h - w * 0.45;
  }
  c.solids++;
  const nc = cols || Math.max(2, Math.round(w / 24)), ww = w / (nc * 2);
  const wh = ww * 1.3, pitch = wh * 2.2, nr = rows || Math.max(1, Math.floor((h - pitch * 0.6) / pitch));
  const windows = [];
  for (let r = 0; r < nr; r++) {
    for (let k = 0; k < nc; k++) {
      windows.push({ x: x + (w * (k + 0.5)) / nc - ww / 2, y: y - h + pitch * 0.55 + r * pitch, w: ww, h: wh, rank: R(seed, 1000 + r * 37 + k) });
    }
  }
  return { windows, top };
}

/**
 * A skyline on the line y from x0 to x1: towers about `h` tall of mixed widths and roofs, close
 * together. Returns {windows, towers}.
 */
export function skyline(c, y, x0, x1, h, { seed = 'city', gap = 0.06, roofs = ['flat', 'flat', 'step', 'spire', 'dome', 'gable'] } = {}) {
  const windows = [], towers = [];
  let x = x0, i = 0;
  while (x < x1) {
    const w = h * (0.22 + 0.2 * R(seed, i)), th = h * (0.45 + 0.55 * R(seed, 100 + i) ** 1.3);
    const roof = roofs[Math.floor(R(seed, 200 + i) * roofs.length)];
    const t = tower(c, x, y, w, th, { seed: `${seed}-${i}`, roof });
    windows.push(...t.windows); towers.push({ x, w, h: th, top: t.top });
    x += w + h * gap * R(seed, 300 + i);
    i++;
  }
  return { windows, towers };
}

/**
 * Rooftops seen from across the street, from x0 to x1 at about y, paper down to `bottom`: flat
 * roofs at a few heights with their parapets, chimney stacks with pots, an aerial, a water tank
 * on legs. `h` is the scale (about a storey). For a front sheet that type is cut through.
 */
export function roofline(c, { x0, x1, y, h, bottom, seed = 'roofs' }) {
  const p = c.p;
  let x = x0, i = 0;
  while (x < x1) {
    const w = h * (1.4 + 1.6 * R(seed, i)), top = y + h * (R(seed, 100 + i) - 0.5) * 0.7, kind = R(seed, 200 + i);
    box(p, x, top, w + 1, bottom - top);
    box(p, x - h * 0.04, top - h * 0.08, w + h * 0.08, h * 0.1);
    if (kind < 0.35) {
      // a chimney stack with pots
      const cx = x + w * (0.2 + 0.5 * R(seed, 300 + i)), cw = h * 0.42;
      box(p, cx, top - h * 0.55, cw, h * 0.6);
      box(p, cx - h * 0.04, top - h * 0.6, cw + h * 0.08, h * 0.08);
      for (let k = 0; k < 3; k++) box(p, cx + cw * (0.12 + 0.3 * k), top - h * 0.78, cw * 0.16, h * 0.2);
    } else if (kind < 0.55) {
      // an aerial
      const ax = x + w * (0.3 + 0.4 * R(seed, 300 + i));
      limb(p, [[ax, top], [ax, top - h * 1.3]], h * 0.05, h * 0.03);
      for (const [k, l] of [[0.75, 0.45], [0.95, 0.32], [1.15, 0.2]]) limb(p, [[ax - h * l, top - h * k], [ax + h * l, top - h * k]], h * 0.03, h * 0.03);
    } else if (kind < 0.7) {
      // a water tank on legs
      const tx = x + w * (0.2 + 0.4 * R(seed, 300 + i)), tw = h * 0.7;
      for (const k of [0.1, 0.8]) box(p, tx + tw * k, top - h * 0.5, h * 0.05, h * 0.5);
      box(p, tx, top - h * 1.05, tw, h * 0.58);
      poly(p, [[tx - h * 0.04, top - h * 1.05], [tx + tw / 2, top - h * 1.3], [tx + tw + h * 0.04, top - h * 1.05]]);
    }
    x += w;
    i++;
  }
  c.solids++;
  return c;
}

/**
 * A stone bridge from x0 to x1 whose deck runs at y, `h` deep to the water: a parapet, piers
 * and `arches` arches cut out under it. Lay it on a sheet of its own (its arches are holes).
 * Returns the tops of its lamp posts.
 */
export function bridge(c, x0, x1, y, h, { arches = 3, posts = 0 } = {}) {
  const p = c.p, w = x1 - x0;
  p.moveTo(x0, y + h); p.lineTo(x0, y - h * 0.18);
  p.quadraticCurveTo(x0 + w / 2, y - h * 0.42, x1, y - h * 0.18);
  p.lineTo(x1, y + h); p.closePath();
  c.solids++;
  const span = w / arches, pier = span * 0.16;
  for (let i = 0; i < arches; i++) {
    const ax = x0 + i * span + pier / 2, aw = span - pier, rise = Math.min(h * 0.8, aw * 0.5);
    const q = new Path2D();
    const crown = y + h * 0.18 + (Math.abs(i + 0.5 - arches / 2) / arches) * h * 0.25;
    q.moveTo(ax, y + h + 2); q.lineTo(ax, crown + rise);
    q.quadraticCurveTo(ax, crown, ax + aw / 2, crown); q.quadraticCurveTo(ax + aw, crown, ax + aw, crown + rise);
    q.lineTo(ax + aw, y + h + 2); q.closePath();
    c.hole(q);
  }
  const tops = [];
  for (let i = 0; i < posts; i++) {
    const t = (i + 0.5) / posts, px = x0 + w * t, py = y - h * 0.18 - (h * 0.24) * 4 * t * (1 - t) * 0.98;
    box(p, px - h * 0.025, py - h * 0.55, h * 0.05, h * 0.56);
    tops.push([px, py - h * 0.55]);
  }
  return tops;
}

/** A street lamp on (x, y), `h` tall, its lantern lit at `power`. */
export function lamppost(c, x, y, h, { power = 1, colour } = {}) {
  const p = c.p;
  limb(p, [[x, y + 2], [x, y - h * 0.82]], h * 0.05, h * 0.03);
  box(p, x - h * 0.06, y - h * 0.83, h * 0.12, h * 0.025);
  poly(p, [[x - h * 0.09, y - h * 0.97], [x, y - h * 1.05], [x + h * 0.09, y - h * 0.97]]);
  c.solids++;
  const q = new Path2D();
  poly(q, [[x - h * 0.06, y - h * 0.82], [x - h * 0.08, y - h * 0.965], [x + h * 0.08, y - h * 0.965], [x + h * 0.06, y - h * 0.82]]);
  c.light(q, colour, power);
  return [x, y - h * 0.9];
}

/**
 * The box's front mat: a sheet of card over the whole frame with a window cut in it (`rect` with
 * rounded corners `r`, `arch`, or `round`), `inset` px from the frame's edge. Lay it as the
 * nearest sheet.
 */
export function mat(c, W, H, { inset = 20, r = 30, shape = 'rect' } = {}) {
  c.p.rect(-W, -H, 3 * W, 3 * H); c.solids++;
  const x = inset, y = inset, w = W - 2 * inset, h = H - 2 * inset;
  c.hole(q => {
    if (shape === 'round') oval(q, W / 2, H / 2, Math.min(w, h) / 2);
    else if (shape === 'arch') arch(q, x, y, w, h, w / 2);
    else q.roundRect(x, y, w, h, r);
  });
  return { x, y, w, h };
}
