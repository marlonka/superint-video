/**
 * thermal-camera: people, animals, places and machines as a thermal camera sees them. Every
 * motif paints through the camera's painter `D` (kit/thermal.js) and gives each surface a
 * temperature that follows from heat flow: what is heated from inside leaks at its weak points
 * (frames, slabs, eaves, gaps), what radiates to a clear night sky reads colder than the air,
 * glass and bare metal mirror their cold surroundings, bodies are warm at the core and cool at
 * the extremities, eyes and breath are the hottest thing on an animal. Heat that passes through a
 * solid arrives blurred (`D.bleed`); plumes blend in temperature, not in colour.
 *
 * Each motif also paints the eye's picture (a dim night photograph) when the camera asks for it,
 * so a scan line can turn any scene from sight into heat. Sizes are scene pixels; temperatures °C.
 * Motifs return a box {x, y, w, h} for actors and the points worth measuring.
 */
import { random } from '/runtime/scene.js';

const TAU = Math.PI * 2;
const R = (seed, i = 0) => random(seed, i);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Weather for outdoor scenes at night; pass your own or tweak one. */
export const NIGHT = { air: -4, sky: -36, horizon: -11, snow: -8, indoor: 21 };
/** A heated room. */
export const ROOM = { air: 20.5, wall: 19.4, floor: 18.6, glass: 9, skin: 33.5 };

// ---------------------------------------------------------------- paths

/** A closed smooth outline through points [[x, y] …] (Catmull-Rom as Béziers). */
export function smooth(pts, closed = true, tension = 1) {
  const p = new Path2D();
  const n = pts.length;
  const at = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  p.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const t = tension / 6;
    p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  if (closed) p.closePath();
  return p;
}
/** A polygon path. */
export function poly(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}
export const rect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
export const rrect = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const ellipse = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(1e-4, rx), Math.max(1e-4, ry), rot, 0, TAU); return p; };
const line = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return p; };
/**
 * A tapering tube through points [[x, y] …] with a width at each point, as one smooth outline:
 * legs, arms, necks, tails and cables without seams at their joints.
 */
export function tube(pts, widths, steps = 6) {
  // the centreline through the points, smoothed (Catmull-Rom with clamped ends), with widths
  const C = [], Wd = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      C.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      Wd.push(lerp(widths[i], widths[i + 1], t));
    }
  }
  C.push(pts[n - 1]); Wd.push(widths[n - 1]);
  const m = C.length;
  const nrm = i => {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(m - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const p = new Path2D();
  for (let i = 0; i < m; i++) { const [nx, ny] = nrm(i); const x = C[i][0] + nx * Wd[i] / 2, y = C[i][1] + ny * Wd[i] / 2; i ? p.lineTo(x, y) : p.moveTo(x, y); }
  { const [nx, ny] = nrm(m - 1); const a = Math.atan2(ny, nx); p.arc(C[m - 1][0], C[m - 1][1], Wd[m - 1] / 2, a, a - Math.PI, true); }
  for (let i = m - 1; i >= 0; i--) { const [nx, ny] = nrm(i); p.lineTo(C[i][0] - nx * Wd[i] / 2, C[i][1] - ny * Wd[i] / 2); }
  { const [nx, ny] = nrm(0); const a = Math.atan2(-ny, -nx); p.arc(C[0][0], C[0][1], Wd[0] / 2, a, a - Math.PI, true); }
  p.closePath();
  return p;
}

/** A limb from a to b tapering from width w0 to w1, as a filled outline. */
export function limb(a, b, w0, w1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const p = new Path2D();
  p.moveTo(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2);
  p.lineTo(b[0] + nx * w1 / 2, b[1] + ny * w1 / 2);
  p.arc(b[0], b[1], w1 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI);
  p.lineTo(a[0] - nx * w0 / 2, a[1] - ny * w0 / 2);
  p.arc(a[0], a[1], w0 / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI);
  p.closePath();
  return p;
}

// ---------------------------------------------------------------- sky and land

/**
 * A clear night sky: the coldest thing a thermal camera sees, colder still toward the zenith; low
 * cloud reads warmer. `y1` is the horizon. The eye sees a deep blue night with a few stars.
 */
export function sky(D, { y0 = 0, y1, T = NIGHT.sky, Th = NIGHT.horizon, clouds = 0, time = 0, seed = 'sky' }) {
  const { W } = D;
  D.fill(rect(-W, y0, 3 * W, y1 - y0), D.lin(0, y0, 0, y1, [0, T], [0.75, lerp(T, Th, 0.55)], [1, Th]),
    D.vlin(0, y0, 0, y1, [0, '#060a1c'], [0.7, '#14203d'], [1, '#2b3550']));
  if (D.eye) D.look(g => {
    g.fillStyle = 'rgb(220 228 255 / 70%)';
    for (let i = 0; i < 110; i++) { const x = (R(`${seed}s`, i) * 1.6 - 0.3) * W, y = y0 + R(`${seed}t`, i) ** 1.6 * (y1 - y0) * 0.8; g.fillRect(x, y, 1.6, 1.6); }
  });
  for (let i = 0; i < clouds; i++) {
    const cx = (R(`${seed}c`, i) * 1.4 - 0.2) * W + time * 6, cy = y0 + (0.15 + 0.5 * R(`${seed}d`, i)) * (y1 - y0);
    D.haze(ellipse(cx, cy, W * (0.12 + 0.1 * R(`${seed}e`, i)), (y1 - y0) * 0.05), lerp(T, Th, 0.9), 0.35);
  }
}

/**
 * Snow-covered land from y down to the frame's foot: snow radiates to the sky and reads colder
 * than the air; it warms a little toward the camera. `tracks` lays a trail of footprints.
 */
export function snowfield(D, { y, T = NIGHT.snow, seed = 'snow', tracks = null, patches = 16 }) {
  const { W, H } = D;
  D.fill(rect(-W, y, 3 * W, H - y), D.lin(0, y, 0, H, [0, T - 1.6], [1, T + 1.4]),
    D.vlin(0, y, 0, H, [0, '#262d40'], [1, '#495268']));
  // drifts and hollows: long, low ovals that flatten with distance
  for (let i = 0; i < patches; i++) {
    const k = R(`${seed}y`, i) ** 0.8, cy = y + (0.04 + 0.96 * k) * (H - y);
    const rx = W * (0.05 + 0.16 * R(`${seed}r`, i)) * (0.4 + k), ry = rx * (0.05 + 0.07 * k);
    D.fill(ellipse((R(`${seed}x`, i) * 1.4 - 0.1) * W, cy, rx, ry), T + (R(`${seed}t`, i) - 0.45) * 2.6, null, { alpha: 0.45 });
  }
  if (tracks) {
    const { pts, Tp = T + 2.4 } = tracks;
    pts.forEach(([x, py], i) => {
      const s = 0.25 + 0.75 * (py - y) / (H - y);
      D.fill(ellipse(x + (i % 2 ? 6 : -6) * s, py, 7 * s, 2.6 * s), Tp, 'rgb(28 32 44)', { alpha: 0.9 });
    });
  }
}

/** A forest edge along the horizon: rounded crowns and spires, near the air's temperature. */
export function treeline(D, { y, h, T = NIGHT.air - 2.5, seed = 'trees', look = '#0c1120' }) {
  const { W } = D;
  const p = new Path2D();
  p.moveTo(-0.4 * W, y + 2);
  let x = -0.4 * W, i = 0;
  while (x < 1.5 * W) {
    const spire = R(`${seed}k`, i) < 0.45;
    const th = h * (0.45 + 0.55 * R(`${seed}h`, i));
    const tw = h * (spire ? 0.32 : 0.55) * (0.8 + 0.5 * R(`${seed}w`, i));
    if (spire) {
      p.lineTo(x, y - th * 0.2); p.lineTo(x + tw * 0.32, y - th * 0.62); p.lineTo(x + tw * 0.5, y - th);
      p.lineTo(x + tw * 0.68, y - th * 0.62); p.lineTo(x + tw, y - th * 0.2);
    } else {
      p.lineTo(x, y - th * 0.5);
      p.bezierCurveTo(x, y - th * 1.05, x + tw, y - th * 1.05, x + tw, y - th * 0.5);
    }
    x += tw * (0.55 + 0.3 * R(`${seed}g`, i)); i++;
  }
  p.lineTo(1.5 * W, y + 2); p.closePath();
  D.fill(p, D.lin(0, y - h, 0, y, [0, T - 1.2], [1, T + 0.6]), look);
}

/** A bare deciduous tree: branches near the air's temperature, bright against the cold sky. */
export function tree(D, { x, y, h, T = NIGHT.air + 0.5, seed = 'tree', lean = 0, time = 0, look = '#151a2a' }) {
  const segs = [];
  const grow = (x0, y0, a, len, w, depth, id) => {
    const sway = Math.sin(time * 0.9 + id * 1.7) * 0.012 * (5 - depth);
    const x1 = x0 + Math.cos(a + sway) * len, y1 = y0 + Math.sin(a + sway) * len;
    segs.push([x0, y0, x1, y1, w, depth]);
    if (depth >= 5 || len < h * 0.03) return;
    const n = depth < 2 ? 2 + (R(seed, id) > 0.5 ? 1 : 0) : 2;
    for (let k = 0; k < n; k++) {
      const spread = 0.45 + 0.35 * R(`${seed}s`, id * 7 + k);
      const na = a + (k - (n - 1) / 2) * spread + (R(`${seed}a`, id * 5 + k) - 0.5) * 0.4;
      grow(x1, y1, na, len * (0.68 + 0.14 * R(`${seed}l`, id * 3 + k)), w * 0.62, depth + 1, id * 4 + k + 1);
    }
  };
  grow(x, y, -Math.PI / 2 + lean, h * 0.34, h * 0.05, 0, 1);
  for (const [x0, y0, x1, y1, w, d] of segs) D.fill(limb([x0, y0], [x1, y1], w, w * 0.62), T + (d === 0 ? 1.2 : 0) - d * 0.25, look);
  return { x: x - h * 0.45, y: y - h, w: h * 0.9, h };
}

/** A spruce: stacked boughs, cool and even. */
export function conifer(D, { x, y, h, T = NIGHT.air - 1, seed = 'fir', look = '#0f1626' }) {
  const w = h * 0.36;
  const pts = [[x, y - h]];
  const n = 7;
  for (let i = 1; i <= n; i++) {
    const k = i / n, yy = y - h + k * h * 0.92, ww = w * (0.18 + 0.82 * k) * (0.85 + 0.3 * R(seed, i));
    pts.push([x + ww, yy], [x + ww * 0.45, yy - h * 0.02]);
  }
  pts.push([x + w * 0.1, y - h * 0.08], [x + w * 0.1, y], [x - w * 0.1, y], [x - w * 0.1, y - h * 0.08]);
  for (let i = n; i >= 1; i--) {
    const k = i / n, yy = y - h + k * h * 0.92, ww = w * (0.18 + 0.82 * k) * (0.85 + 0.3 * R(`${seed}b`, i));
    pts.push([x - ww * 0.45, yy - h * 0.02], [x - ww, yy]);
  }
  D.fill(poly(pts), D.lin(0, y - h, 0, y, [0, T - 1], [1, T + 1]), look);
  return { x: x - w, y: y - h, w: 2 * w, h };
}

// ---------------------------------------------------------------- plumes

/**
 * A rising plume of warm gas (a chimney, an exhaust, a vent): hot and narrow at the outlet, it
 * spreads, bends with the wind and cools as it mixes with the air. Puffs travel up it as waves,
 * so the plume is one continuous body that moves. Blended in temperature, not in colour.
 * (x, y) the outlet; h how high it reaches; w its width at the outlet; drift the wind (px across
 * per px up); rate how fast puffs rise (plume lengths a second).
 */
export function plume(D, { x, y, h, w, T, air = NIGHT.air, time = 0, seed = 'plume', rate = 0.22, n = 48, drift = 0.25, alpha = 0.5, look = null }) {
  const ph = R(seed) * 20;
  for (let i = n - 1; i >= 0; i--) {
    const a = (i + 0.5) / n;                     // share of the plume's length
    const age = a ** 1.1;
    // travelling waves: puffs move up the column, and it sways more the higher it gets
    const k1 = Math.sin(a * 9 - time * rate * 9 * 6.28 / 9 * 1.1 + ph);
    const k2 = Math.sin(a * 19 - time * rate * 19 * 0.7 + ph * 1.7);
    const sway = (k1 * 0.6 + k2 * 0.4) * w * (0.1 + 1.1 * age);
    const cx = x + drift * age * h + sway + Math.sin(time * 0.6 + ph) * w * 0.35 * age;
    const cy = y - age * h;
    const r = w * (0.5 + 2.1 * age);
    const puff = 0.7 + 0.3 * Math.sin(a * 13 - time * rate * 13 + ph * 0.3);
    // the gas mixes with the air quickly: hot only near the outlet
    const Tb = lerp(T, air, Math.min(1, age ** 0.5 * 1.15));
    const k = alpha * (1 - age) ** 1.5 * puff * clamp(a * n / 3);
    if (k <= 0.004) continue;
    D.heat((g, tc, dc, ta) => {
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, ta(Tb, k.toFixed(3)));
      gr.addColorStop(0.45, ta(Tb, (k * 0.5).toFixed(3)));
      gr.addColorStop(1, ta(Tb, 0));
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r * 0.8, r, 0, 0, TAU); g.fill();
    });
    if (look && D.eye && i % 2 === 0) D.look(g => {
      g.globalAlpha = k * 0.18; g.fillStyle = look; g.beginPath(); g.arc(cx, cy, r * 0.75, 0, TAU); g.fill();
    });
  }
}

/** Breath from a nose or mouth: short warm puffs on an in-out rhythm. */
export function breath(D, { x, y, dir = 1, T = 30, air = NIGHT.air, time = 0, seed = 'br', period = 2.6, size = 20 }) {
  const ph = ((time / period) % 1 + 1) % 1;
  for (let j = 0; j < 2; j++) {
    const a = ((ph + j * 0.5) % 1);
    if (a > 0.62) continue;
    const k = a / 0.62;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const s = (i + 1) / n;
      const d = k * size * 3.2 * s;
      const cx = x + dir * d, cy = y - d * 0.25 - k * size * 0.6 + Math.sin(i * 1.7 + time * 2) * size * 0.08;
      const r = size * (0.35 + k * 0.9) * (0.6 + 0.4 * s);
      const al = (1 - k) ** 1.3 * 0.55 * (1 - s * 0.5);
      const Tb = lerp(T, air, k * 0.85);
      D.heat((g, tc, dc, ta) => {
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, ta(Tb, al.toFixed(3))); gr.addColorStop(1, ta(Tb, 0));
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
      });
    }
  }
}

// ---------------------------------------------------------------- buildings

/**
 * A detached house in elevation, its ground line at y. Heat leaks at its weak points: window and
 * door frames (worst at the top corners and where a sash is tilted open), the floor slab, the
 * eaves and the ridge of a poorly insulated roof; radiators under the windows show through the
 * wall, blurred; glass mirrors the cold sky; the chimney is hot and smokes. `insulated` 0 (old) …
 * 1 (retrofit); `warm` scales every leak (0 = an empty, cold house); `lit` the windows lit for
 * the eye. Returns the box, the worst window's frame, the chimney top and the windows.
 */
export function house(D, {
  x, y, w, h, floors = 2, bays = 3, roofH = null, insulated = 0, warm = 1, env = NIGHT, time = 0,
  seed = 'house', lit = [0, 2, 4], chimney = true, door = 1, open = 3, smoke = 3.2,
  look = { wall: '#3b3f4d', roof: '#1d2029', snow: '#59627a', trim: '#6d6a64' },
}) {
  const { u } = D;
  const leak = (1 - insulated) * warm;
  const Tw = env.air + 0.5 + 3.4 * leak + 0.5 * warm;
  const rh = roofH ?? h * 0.72;
  const fh = h / floors;
  const walls = rect(x, y - h, w, h);
  const plinth = Math.max(4, h * 0.06);
  D.fill(walls, D.lin(0, y - h, 0, y, [0, Tw + 0.8 * leak], [0.85, Tw - 0.2], [1, Tw - 0.6]), D.vlin(0, y - h, 0, y, [0, look.wall], [1, '#2a2d38']));
  D.fill(rect(x, y - plinth, w, plinth), Tw - 1.2 - 1.5 * leak, '#3d404b');
  const wins = [];
  const bw = w / bays;
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
    if (f === 0 && b === door) continue;
    const ww = bw * 0.44, wh = fh * 0.5;
    const i = wins.length;
    wins.push({ x: x + b * bw + (bw - ww) / 2, y: y - (f + 1) * fh + fh * 0.22, w: ww, h: wh, f, b, i, bad: 0.15 + 1.25 * R(`${seed}w`, i) ** 1.4 });
  }
  // through the wall, blurred: radiators under the windows, the floor slab, warm air at the top
  D.bleed(B => {
    for (const wn of wins) B.add(rrect(wn.x - wn.w * 0.04, wn.y + wn.h * 1.12, wn.w * 1.08, fh * 0.17, fh * 0.03), 6.5 * leak * (0.6 + 0.5 * wn.bad));
    for (let f = 1; f < floors; f++) B.add(rect(x, y - f * fh - fh * 0.035, w, fh * 0.07), 3.6 * leak);
    B.add(rect(x, y - h, w, fh * 0.09), 3.2 * leak);
    B.add(rect(x, y - h, w * 0.025, h), 1.5 * leak); B.add(rect(x + w * 0.975, y - h, w * 0.025, h), 1.5 * leak);
  }, 2.2 * u, walls);
  // the roof
  const ridge = [x + w / 2, y - h - rh];
  const over = w * 0.06;
  const roof = poly([[x - over, y - h + 2], ridge, [x + w + over, y - h + 2]]);
  const Troof = env.air - 3.5 + 5 * leak;
  D.fill(roof, D.lin(0, ridge[1], 0, y - h, [0, Troof + 2 * leak], [1, Troof]), look.roof);
  D.bleed(B => {
    // rafters bridge the insulation in stripes; the ridge and the eaves leak most
    const nr = 9;
    for (let i = 1; i < nr; i++) {
      const fx = x + (w * i) / nr;
      B.line(line([[fx, y - h], [lerp(fx, ridge[0], 0.92), lerp(y - h, ridge[1], 0.92)]]), 2.2 * leak, 0.9 * u);
    }
    B.add(rect(x - over, y - h - rh * 0.1, w + 2 * over, rh * 0.12), 5 * leak);
    B.glow(ridge[0], ridge[1] + rh * 0.1, w * 0.22, 4.5 * leak, rh * 0.09);
  }, 1.6 * u, roof);
  if (insulated > 0.5 || warm < 0.5) {
    const sn = poly([[x - over, y - h + 2], ridge, [x + w + over, y - h + 2], [x + w + over, y - h - rh * 0.07], [ridge[0], ridge[1] + rh * 0.07], [x - over, y - h - rh * 0.07]]);
    D.fill(sn, env.snow - 1.5, look.snow);
  }
  // windows
  let worst = null;
  for (const wn of wins) {
    const isLit = lit.includes(wn.i), tilted = wn.i === open && leak > 0.2;
    const fr = Math.max(2, wn.w * 0.075);
    const Tf = Tw + (1.5 + 2.5 * wn.bad) * leak + 0.6;
    D.fill(rect(wn.x - fr, wn.y - fr, wn.w + 2 * fr, wn.h + 2 * fr), Tf, look.trim);
    // glass: the outer pane, mostly the sky's cold mirrored, warmed a little from inside
    const pane = env.air + (env.indoor - env.air) * lerp(0.4, 0.1, insulated) * warm;
    const glassT = 0.84 * pane + 0.16 * env.sky;
    D.fill(rect(wn.x, wn.y, wn.w, wn.h), D.lin(0, wn.y, 0, wn.y + wn.h, [0, glassT - 1.4], [0.6, glassT], [1, glassT + 1.6]),
      isLit ? D.vlin(0, wn.y, 0, wn.y + wn.h, [0, '#f4c071'], [1, '#c98a46']) : '#121623');
    // the frame leaks most along the top and at the corners, and at the meeting rail
    D.bleed(B => {
      B.add(rect(wn.x - fr, wn.y - fr, wn.w + 2 * fr, fr * 1.5), (2 + 9 * wn.bad) * leak);
      B.glow(wn.x, wn.y, fr * 4, 10 * wn.bad * leak); B.glow(wn.x + wn.w, wn.y, fr * 4, 8 * wn.bad * leak);
      B.add(rect(wn.x + wn.w / 2 - fr * 0.5, wn.y, fr, wn.h), 4 * leak * wn.bad);
      B.add(rect(wn.x - fr, wn.y + wn.h - fr * 0.5, wn.w + 2 * fr, fr), 3.5 * leak);
      if (tilted) { B.add(rect(wn.x, wn.y, wn.w, fr * 2.2), 16 * leak); B.glow(wn.x + wn.w / 2, wn.y - fr, wn.w * 0.6, 9 * leak, fr * 4); }
    }, 0.8 * u);
    if (D.eye) D.look(g => {
      g.strokeStyle = isLit ? '#5a412b' : '#2a2e3a'; g.lineWidth = Math.max(1.5, fr * 0.55);
      g.beginPath(); g.moveTo(wn.x + wn.w / 2, wn.y); g.lineTo(wn.x + wn.w / 2, wn.y + wn.h); g.stroke();
      if (isLit) { g.fillStyle = 'rgb(255 214 150 / 18%)'; g.fillRect(wn.x - wn.w * 0.6, y, wn.w * 2.2, D.u * 2); }
    });
    if (isLit) D.light(wn.x + wn.w / 2, wn.y + wn.h / 2, wn.w * 1.1, [255, 190, 110], 0.35);
    const score = wn.bad + (tilted ? 2 : 0);
    if (!worst || score > worst.score) worst = { x: wn.x + wn.w / 2, y: tilted ? wn.y - fr * 0.2 : wn.y - fr * 0.3, score };
  }
  // the door leaks round its edges and under it
  if (door != null && door >= 0) {
    const dw = bw * 0.34, dh = fh * 0.78, dx = x + door * bw + (bw - dw) / 2;
    D.fill(rect(dx - 0.5 * u, y - dh - 0.5 * u, dw + u, dh + 0.5 * u), Tw + 3 * leak, look.trim);
    D.fill(rect(dx, y - dh, dw, dh), Tw + 2.4 * leak, '#4a3426');
    D.bleed(B => { B.add(rect(dx - 2, y - dh - 2, dw + 4, 5), 8 * leak); B.add(rect(dx - 2, y - dh, 4, dh), 5 * leak); B.add(rect(dx, y - 5, dw, 5), 12 * leak); }, 0.7 * u);
    D.fill(rect(dx + dw * 0.78, y - dh * 0.5, dw * 0.08, dh * 0.04), Tw - 3, '#c9b070');
    D.fill(rect(dx - dw * 0.3, y - dh - 1.6 * u, dw * 0.12, 1.2 * u), env.air + 18 * warm, '#ffe3a8');
    D.light(dx - dw * 0.24, y - dh - u, dw * 2.4, [255, 200, 130], 0.7);
  }
  let top = null;
  if (chimney) {
    const cw = w * 0.075, cx = x + w * 0.7, cb = y - h - rh * 0.38, ct = y - h - rh * 1.04;
    D.fill(rect(cx, ct, cw, cb - ct), D.lin(0, ct, 0, cb, [0, env.air + 16 * warm], [1, env.air + 4 * warm]), '#2c2e38');
    D.fill(rect(cx - cw * 0.14, ct - cw * 0.16, cw * 1.28, cw * 0.26), env.air + 30 * warm, '#353743');
    top = { x: cx + cw / 2, y: ct - cw * 0.16 };
    if (warm > 0.05 && smoke > 0) plume(D, { x: top.x, y: top.y, h: rh * smoke, w: cw * 0.9, T: env.air + 30 * warm, air: env.air, time, seed: `${seed}pl`, drift: 0.55, alpha: 0.42, n: 44, look: '#8c92a6' });
  }
  return { box: { x: x - over, y: ridge[1], w: w + 2 * over, h: y - ridge[1] }, frame: worst, chimney: top, windows: wins };
}

/** A shed or barn: unheated, so it reads at the air's temperature with a cold roof. */
export function shed(D, { x, y, w, h, env = NIGHT, look = { wall: '#2e2420', roof: '#1c1e26' } }) {
  D.fill(rect(x, y - h, w, h), env.air - 0.5, look.wall);
  for (let i = 1; i < 7; i++) D.fill(rect(x + (w * i) / 7 - 1, y - h, 2, h), env.air - 1.2, '#3a2d27');
  D.fill(poly([[x - w * 0.05, y - h], [x + w * 0.5, y - h - h * 0.55], [x + w * 1.05, y - h]]), env.air - 5, look.roof);
  D.fill(rect(x + w * 0.3, y - h * 0.7, w * 0.4, h * 0.7), env.air - 1, '#33271f');
  return { x, y: y - h * 1.55, w, h: h * 1.55 };
}

// ---------------------------------------------------------------- vehicles

/**
 * A car in side view, facing right (dir 1) or left (-1). `engine` 0…1 how warm it runs: a car
 * that just arrived has a warm bonnet and grille, warm tyres, hot brakes and exhaust; one that
 * stood all night is cold, its glass mirroring the sky. Returns the box, the exhaust and the
 * bonnet.
 */
export function car(D, { x, y, w, dir = 1, engine = 1, env = NIGHT, time = 0, seed = 'car', look = '#8a3029' }) {
  const h = w * 0.34;
  const { u } = D;
  D.save(); D.translate(x, y); D.scale(dir, 1);
  const L = -w / 2;
  const body = smooth([[L + w * 0.01, -h * 0.22], [L + w * 0.02, -h * 0.5], [L + w * 0.2, -h * 0.6], [L + w * 0.31, -h * 0.97], [L + w * 0.62, -h * 0.98], [L + w * 0.76, -h * 0.62], [L + w * 0.96, -h * 0.54], [L + w, -h * 0.25], [L + w * 0.97, -h * 0.12], [L + w * 0.03, -h * 0.12]], true, 0.55);
  const Tb = env.air - 1.5 + 2.5 * engine;
  D.fill(body, D.lin(L, 0, L + w, 0, [0, Tb], [0.55, Tb + 1.5 * engine], [1, Tb + 6 * engine]), D.vlin(0, -h, 0, 0, [0, '#5a2620'], [1, '#2a0f0c']));
  D.fill(poly([[L + w * 0.28, -h * 0.6], [L + w * 0.34, -h * 0.9], [L + w * 0.6, -h * 0.91], [L + w * 0.72, -h * 0.6]]), env.air * 0.84 + env.sky * 0.16 - 2, '#1b2232');
  D.fill(rect(L + w * 0.48, -h * 0.92, w * 0.022, h * 0.32), Tb + 0.5, '#5a1d18');
  // the bonnet: warm from the engine under it, blurred through the steel
  D.bleed(B => { B.add(rect(L + w * 0.74, -h * 0.62, w * 0.25, h * 0.5), 20 * engine); B.glow(L + w * 0.86, -h * 0.4, w * 0.12, 8 * engine); }, 1.8 * u, body);
  D.fill(rect(L + w * 0.955, -h * 0.47, w * 0.04, h * 0.14), env.air + 14 * engine, '#f2efe6');
  for (const wx of [L + w * 0.19, L + w * 0.81]) {
    const r = h * 0.29;
    D.fill(ellipse(wx, -r, r, r), env.air + 4 * engine, '#101216');
    D.fill(ellipse(wx, -r, r * 0.56, r * 0.56), env.air + 11 * engine, '#9aa0ab');
    D.fill(ellipse(wx, -r, r * 0.22, r * 0.22), env.air + 7 * engine, '#6a7079');
  }
  const ex = [L + w * 0.02, -h * 0.14];
  D.fill(ellipse(ex[0], ex[1], w * 0.018, h * 0.045), env.air + 60 * engine, '#30323a');
  D.restore();
  const exW = [x + dir * ex[0], y + ex[1]];
  if (engine > 0.15) plume(D, { x: exW[0], y: exW[1], h: h * 0.9, w: h * 0.16, T: env.air + 30 * engine, air: env.air, time, seed: `${seed}ex`, rate: 0.6, n: 36, drift: -dir * 0.9, alpha: 0.3 });
  return { box: { x: x - w / 2, y: y - h, w, h }, hot: { x: exW[0], y: exW[1] }, bonnet: { x: x + dir * w * 0.36, y: y - h * 0.45 } };
}

/**
 * A roe deer in profile, hooves at y, shoulder height s, facing right (dir 1) or left. Its thick
 * winter coat keeps the surface cool, coolest along the back that faces the sky; the belly,
 * throat and the insides of the legs are warmer, the legs cool toward the hooves; eyes and the
 * inner ears are the hottest points. `graze` 0…1 lowers the head to the ground; `walk` (steps a
 * second) walks it. Returns the box, the eye and the muzzle.
 */
export function deer(D, { x, y, s, dir = 1, time = 0, seed = 'deer', graze = 0, walk = 0, env = NIGHT, Tcoat = 12, breathe = true, look = '#3e3129' }) {
  const ph = walk > 0 ? time * walk * Math.PI : 0;
  const bob = walk > 0 ? Math.abs(Math.sin(ph)) * -0.012 : Math.sin(time * 2.2 + R(seed) * 5) * 0.004;
  const Tleg = env.air + 2.5;
  const dark = '#3c2f27';
  D.save(); D.translate(x, y); D.scale(dir * s, s);
  // a leg: a chain hip/shoulder → … → hoof; swing rotates it about its top, lift bends the knee
  const leg = (top, chain, widths, swing, lift, cool) => {
    const pts = [top];
    let px = top[0], py = top[1];
    for (let i = 0; i < chain.length; i++) {
      const [dx, dy] = chain[i];
      const a = swing + (i >= 2 ? lift : 0);
      const cx = dx * Math.cos(a) - dy * Math.sin(a), cy = dx * Math.sin(a) + dy * Math.cos(a);
      px += cx; py += cy; pts.push([px, py]);
    }
    D.fill(tube(pts, widths), D.lin(0, top[1], 0, 0, [0, Tcoat + 1 - cool], [0.45, lerp(Tcoat - cool, Tleg, 0.55)], [1, Tleg - cool * 0.5]), dark);
    D.fill(ellipse(pts[pts.length - 1][0] + 0.012, pts[pts.length - 1][1] - 0.012, 0.03, 0.02), Tleg - 2, '#1d1712');
  };
  const sw = o => (walk > 0 ? Math.sin(ph + o) * 0.28 : 0);
  const lf = o => (walk > 0 ? Math.max(0, Math.sin(ph + o + 1.4)) * 0.6 : 0);
  D.translate(0, bob);
  const fore = [[0.0, 0.14], [0.01, 0.28], [0.0, 0.25], [0.02, 0.07]], foreW = [0.13, 0.08, 0.055, 0.045, 0.042];
  const hind = [[0.06, 0.2], [-0.13, 0.26], [0.05, 0.27], [0.01, 0.06]], hindW = [0.22, 0.13, 0.06, 0.045, 0.042];
  // far legs first, cooler and a little behind
  leg([0.3, -0.74], fore, foreW, sw(Math.PI) - 0.04, -lf(Math.PI), 1.5);
  leg([-0.42, -0.79], hind, hindW, sw(0) + 0.03, lf(0), 1.5);
  // body: a deep chest, a slim waist, a round rump
  const body = smooth([[-0.62, -0.84], [-0.52, -0.97], [-0.25, -0.97], [0.05, -0.95], [0.3, -1.0], [0.42, -0.93], [0.47, -0.78], [0.4, -0.64], [0.2, -0.6], [-0.1, -0.62], [-0.38, -0.66], [-0.58, -0.72]], true, 0.95);
  D.fill(body, D.lin(0, -1.0, 0, -0.6, [0, Tcoat - 2.5], [0.55, Tcoat], [1, Tcoat + 3.5]), D.vlin(0, -1.0, 0, -0.6, [0, look], [1, '#55473b']));
  D.glow(0.3, -0.76, 0.2, 2.5, 0.12);
  D.fill(ellipse(-0.57, -0.83, 0.075, 0.1), Tcoat - 3, '#e6ddd0');
  // near legs
  leg([0.33, -0.72], fore, foreW, sw(0), -lf(0), 0);
  leg([-0.4, -0.77], hind, hindW, sw(Math.PI), lf(Math.PI), 0);
  // neck and head: grazing swings the head down to the grass
  const gz = clamp(graze);
  const turn = Math.sin(time * 0.55 + R(seed) * 6) * 0.04;
  const hx = lerp(0.57, 0.66, gz), hy = lerp(-1.33, -0.24, gz) + Math.sin(time * 1.1 + R(seed) * 4) * 0.008 * gz;
  const mid = [lerp(0.47, 0.6, gz), lerp(-1.1, -0.6, gz)];
  D.fill(tube([[0.3, -0.86], mid, [hx, hy]], [0.34, 0.21, 0.16]), D.lin(0, -0.9, 0, hy, [0, Tcoat + 1], [1, Tcoat + 2.5]), look);
  const rot = lerp(0.18, 1.45, gz) + turn;
  D.save(); D.translate(hx, hy); D.rotate(rot); D.scale(1.22, 1.22);
  const head = smooth([[-0.06, -0.06], [0.04, -0.085], [0.13, -0.06], [0.22, -0.02], [0.265, 0.025], [0.25, 0.06], [0.16, 0.07], [0.04, 0.075], [-0.05, 0.05]], true, 0.95);
  D.fill(head, D.lin(-0.06, 0, 0.26, 0, [0, Tcoat + 4], [0.6, Tcoat + 7], [1, Tcoat + 2]), look);
  const flick = Math.max(0, Math.sin(time * 0.9 + R(seed) * 9)) ** 40 * 0.35;
  for (const [ex, ang, far] of [[-0.03, -2.0 - flick, 1], [0.02, -1.7, 0]]) {
    D.save(); D.translate(ex, -0.06); D.rotate(ang);
    D.fill(smooth([[0, -0.03], [0.1, -0.058], [0.19, -0.01], [0.11, 0.05], [0, 0.032]], true), D.lin(0, 0, 0.19, 0, [0, Tcoat + 9 - far * 2], [1, Tcoat + 4 - far * 2]), dark);
    D.restore();
  }
  D.restore();
  D.restore();
  const toW = (px, py) => {
    px *= 1.22; py *= 1.22;
    const cx = hx + px * Math.cos(rot) - py * Math.sin(rot), cy = hy + px * Math.sin(rot) + py * Math.cos(rot);
    return [x + dir * cx * s, y + (bob + cy) * s];
  };
  const eye = toW(0.07, -0.025), muzzle = toW(0.255, 0.035);
  D.glow(eye[0], eye[1], s * 0.05, 19);
  D.glow(muzzle[0], muzzle[1], s * 0.04, 5);
  if (breathe) breath(D, { x: muzzle[0], y: muzzle[1], dir, T: 27, air: env.air, time: time + R(seed) * 3, seed: `${seed}br`, size: s * 0.065 });
  const top = Math.min(y - 1.62 * s, eye[1] - 0.2 * s);
  return { box: { x: x + (dir > 0 ? -0.68 : -0.95) * s, y: top, w: 1.63 * s, h: y - top }, eye: { x: eye[0], y: eye[1] }, nose: { x: muzzle[0], y: muzzle[1] } };
}

/**
 * A red fox trotting in profile: a low body, a long brush of a tail whose fur barely differs from
 * the air, warm ears, eyes and muzzle. (x, y) the feet; s the shoulder height; trot steps a second.
 */
export function fox(D, { x, y, s, dir = 1, time = 0, seed = 'fox', trot = 1.6, env = NIGHT, Tcoat = 11, look = '#5a3018' }) {
  const ph = time * trot * TAU;
  const bob = Math.abs(Math.sin(ph)) * 0.035;
  const Tleg = env.air + 3;
  D.save(); D.translate(x, y); D.scale(dir * s, s); D.translate(0, -bob);
  const leg = (top, o, far, hind) => {
    const a = Math.sin(ph + o) * 0.42, lift = Math.max(0, Math.cos(ph + o)) * 0.5;
    const L1 = hind ? 0.38 : 0.36, L2 = 0.42;
    const knee = [top[0] + Math.sin(a) * L1 + (hind ? -0.06 : 0.02), top[1] + Math.cos(a) * L1];
    const b = a + (hind ? lift : -lift);
    const foot = [knee[0] + Math.sin(b) * L2 * 0.95, knee[1] + Math.cos(b) * L2 * 0.95];
    D.fill(tube([top, knee, foot], [hind ? 0.2 : 0.14, 0.075, 0.06]), D.lin(0, top[1], 0, 0, [0, Tcoat - far], [0.5, lerp(Tcoat, Tleg, 0.6) - far], [1, Tleg - far]), '#24150d');
  };
  leg([0.42, -0.76], Math.PI, 1.5, false);
  leg([-0.52, -0.8], 0, 1.5, true);
  const sw = Math.sin(ph * 0.5) * 0.04;
  D.fill(smooth([[-0.62, -0.86], [-0.95, -0.8 + sw], [-1.25, -0.66 + sw], [-1.42, -0.52 + sw], [-1.33, -0.42 + sw], [-1.04, -0.5 + sw], [-0.68, -0.64]], true), D.lin(-1.4, 0, -0.62, 0, [0, env.air + 2.5], [0.7, Tcoat - 4], [1, Tcoat - 2]), look);
  const body = smooth([[-0.66, -0.76], [-0.58, -0.92], [-0.2, -0.95], [0.25, -0.94], [0.5, -0.9], [0.58, -0.72], [0.42, -0.6], [0.0, -0.62], [-0.45, -0.62]], true, 0.95);
  D.fill(body, D.lin(0, -0.95, 0, -0.6, [0, Tcoat - 2], [1, Tcoat + 3]), look);
  leg([0.44, -0.74], 0, 0, false);
  leg([-0.5, -0.78], Math.PI, 0, true);
  D.save(); D.translate(0.6, -0.92);
  D.fill(smooth([[-0.17, 0.14], [-0.15, -0.05], [-0.02, -0.12], [0.14, -0.07], [0.36, 0.03], [0.37, 0.075], [0.14, 0.12], [-0.06, 0.2]], true), D.lin(-0.15, 0, 0.37, 0, [0, Tcoat + 3], [0.65, Tcoat + 7], [1, Tcoat + 1]), look);
  for (const [ex, far] of [[-0.1, 1], [0.0, 0]]) D.fill(smooth([[ex - 0.06, -0.07], [ex - 0.01, -0.33], [ex + 0.07, -0.06]], true, 0.4), Tcoat + 8 - far * 2, '#4c2612');
  D.restore();
  D.restore();
  const eye = [x + dir * 0.68 * s, y - (bob + 0.95) * s], nose = [x + dir * 0.96 * s, y - (bob + 0.86) * s];
  D.glow(eye[0], eye[1], s * 0.06, 20);
  D.glow(nose[0], nose[1], s * 0.045, 5);
  breath(D, { x: nose[0], y: nose[1], dir, T: 26, air: env.air, time: time + 0.7, seed: `${seed}br`, size: s * 0.08, period: 1.3 });
  return { box: { x: x + (dir > 0 ? -1.45 : -1.0) * s, y: y - 1.3 * s, w: 2.45 * s, h: 1.3 * s }, eye: { x: eye[0], y: eye[1] } };
}

/**
 * A person outdoors: the face is the warmest part, then neck and bare hands; a winter coat
 * insulates, so it reads only a little above the air, warmer at the collar and cuffs; legs show
 * through thinner trousers; shoes are cold; glasses are opaque and cold to the camera. (x, y) the
 * feet, h the height; walk in steps a second (0 stands). Returns the box and the face.
 */
export function person(D, { x, y, h, dir = 1, time = 0, walk = 0, env = NIGHT, coat = 6, legs = 9, glasses = false, hat = false, gloves = true, seed = 'p', look = { coat: '#3d465e', skin: '#c99b80', legs: '#23262f', hat: '#8a2f2f' } }) {
  const ph = time * walk * Math.PI;
  const bob = walk > 0 ? Math.abs(Math.cos(ph)) * -0.012 : Math.sin(time * 1.5 + R(seed) * 4) * 0.003;
  D.save(); D.translate(x, y); D.scale(dir * h, h); D.translate(0, bob);
  const legP = far => {
    const o = far ? Math.PI : 0;
    const a = walk > 0 ? Math.sin(ph + o) * 0.36 : (far ? -0.05 : 0.05);
    const bend = walk > 0 ? Math.max(0, Math.sin(ph + o - 1.3)) * 0.7 : 0.02;
    const hip = [0, -0.5], knee = [Math.sin(a) * 0.245, -0.5 + Math.cos(a) * 0.245];
    const ankle = [knee[0] + Math.sin(a - bend) * 0.235, knee[1] + Math.cos(a - bend) * 0.235];
    const T = legs - (far ? 1.5 : 0);
    D.fill(tube([hip, knee, ankle], [0.12, 0.085, 0.065]), D.lin(0, -0.5, 0, 0, [0, T + 1], [1, T - 3]), look.legs);
    D.fill(smooth([[ankle[0] - 0.035, ankle[1] - 0.02], [ankle[0] + 0.03, ankle[1] - 0.02], [ankle[0] + 0.09, ankle[1] + 0.012], [ankle[0] + 0.085, ankle[1] + 0.03], [ankle[0] - 0.04, ankle[1] + 0.03]], true, 0.6), env.air + 2.5, '#16171b');
  };
  const armP = far => {
    const o = far ? 0 : Math.PI;
    const a = walk > 0 ? Math.sin(ph + o) * 0.4 : (far ? 0.1 : -0.08);
    const sh = [0, -0.8], el = [Math.sin(a) * 0.16, -0.8 + Math.cos(a) * 0.16];
    const hd = [el[0] + Math.sin(a + 0.25) * 0.15, el[1] + Math.cos(a + 0.25) * 0.15];
    D.fill(tube([sh, el, hd], [0.1, 0.085, 0.075]), D.lin(0, -0.82, 0, hd[1], [0, coat - (far ? 1 : 0)], [1, coat + 2]), look.coat);
    D.fill(ellipse(hd[0] + 0.005, hd[1] + 0.03, 0.033, 0.042), (gloves ? coat + 5 : 30) - (far ? 2.5 : 0), gloves ? '#1c1c22' : look.skin);
  };
  legP(true); armP(true);
  D.fill(smooth([[-0.09, -0.85], [0.0, -0.865], [0.1, -0.84], [0.125, -0.66], [0.13, -0.44], [-0.13, -0.44], [-0.125, -0.66]], true, 0.7), D.lin(0, -0.87, 0, -0.44, [0, coat + 4], [0.2, coat + 1], [1, coat - 1]), look.coat);
  D.fill(rect(-0.13, -0.47, 0.26, 0.03), coat + 0.5, '#2c3345');
  legP(false);
  D.fill(rect(-0.028, -0.9, 0.056, 0.06), 32, look.skin);
  D.fill(smooth([[-0.06, -0.93], [-0.045, -0.995], [0.02, -1.0], [0.07, -0.965], [0.072, -0.93], [0.06, -0.89], [0.02, -0.87], [-0.04, -0.885]], true), D.lin(-0.06, 0, 0.07, 0, [0, 28], [1, 34.5]), look.skin);
  if (hat) D.fill(smooth([[-0.072, -0.94], [-0.06, -1.03], [0.01, -1.055], [0.075, -1.02], [0.076, -0.95]], true), coat - 1, look.hat);
  else D.fill(smooth([[-0.07, -0.92], [-0.06, -0.99], [0.0, -1.02], [0.066, -0.995], [0.03, -0.97], [-0.02, -0.95], [-0.04, -0.9]], true), 22, '#2b211b');
  if (glasses) D.fill(rect(0.025, -0.96, 0.05, 0.022), env.air + (env.indoor - env.air) * 0.5, '#0d0d0f');
  armP(false);
  D.restore();
  const face = { x: x + dir * 0.03 * h, y: y + (bob - 0.95) * h };
  breath(D, { x: x + dir * 0.075 * h, y: y + (bob - 0.915) * h, dir, T: 31, air: env.air, time: time + R(seed) * 2, seed: `${seed}br`, size: h * 0.022, period: 3.4 });
  return { box: { x: x - 0.17 * h, y: y - 1.06 * h, w: 0.34 * h, h: 1.06 * h }, face };
}

/**
 * An inside wall: plaster over hidden structure. Warm air rises, so the wall reads warmer at the
 * top, except along the ceiling, where the junction is a cold band (two surfaces lose heat to the
 * outside there). Studs show as faint bands (they conduct a little differently), a heating pipe as
 * a blurred warm line; at `floor` (y in px) a skirting board and the floor begin, cooler; a cold
 * draught can spill under a window. All of it shows only when the span is narrow. In the eye's
 * picture the wall is painted `paint`.
 */
export function wall(D, { x = 0, y = 0, w = D.W, h = D.H, T = ROOM.wall, studs = 7, pipe = null, seed = 'wall', paint = '#5d6a66', ceiling = null, floor = null, draught = null }) {
  const { u } = D;
  const bottom = floor ?? y + h;
  const p = rect(x, y, w, bottom - y);
  D.fill(p, D.lin(0, y, 0, bottom, [0, T + 1.1], [0.55, T + 0.1], [1, T - 0.9]), D.vlin(x, y, x + w * 0.3, bottom, [0, shadeHex(paint, 0.12)], [1, shadeHex(paint, -0.4)]));
  if (ceiling != null) {
    D.fill(rect(x, y, w, ceiling - y), D.lin(0, y, 0, ceiling, [0, T + 0.9], [1, T - 1.3]), D.vlin(0, y, 0, ceiling, [0, '#77746e'], [1, '#5c5a55']));
    D.fill(rect(x, ceiling, w, 9 * u), D.lin(0, ceiling, 0, ceiling + 9 * u, [0, T - 1.9], [0.35, T - 0.6], [1, T + 1.0]), null, { alpha: 0.8 });
  }
  D.bleed(B => {
    for (let i = 0; i < studs; i++) {
      const sx = x + (i + 0.5) * w / studs + (R(seed, i) - 0.5) * w * 0.02;
      B.add(rect(sx - 1.2 * u, y, 2.4 * u, bottom - y), 0.45);
    }
    if (pipe) B.line(line(pipe.pts), pipe.dT ?? 4, (pipe.w ?? 2.2) * u);
  }, 2.2 * u, rect(x, y, w, h));
  if (floor != null) {
    const sk = 2.6 * u;
    D.fill(rect(x, floor, w, sk), D.lin(0, floor, 0, floor + sk, [0, T - 0.4], [1, T - 1.1]), '#d9d5cc');
    D.fill(rect(x, floor, w, 0.25 * u), T - 0.2, '#efebe3');
    D.fill(rect(x, floor + sk, w, y + h - floor - sk), D.lin(0, floor + sk, 0, y + h, [0, ROOM.floor + 0.4], [1, ROOM.floor - 0.6]), D.vlin(0, floor + sk, 0, y + h, [0, '#4b3b2d'], [1, '#2c2219']));
  }
  if (draught) D.fill(ellipse(draught.x, draught.y, draught.w, draught.h), T - 2.5, null, { alpha: 0.5 });
}

/** A hex colour lightened (amount > 0) or darkened (< 0). */
function shadeHex(hex, amount) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const t = amount > 0 ? 255 : 0, k = Math.abs(amount);
  return `rgb(${c.map(v => Math.round(v + (t - v) * k)).join(' ')})`;
}

/**
 * A hand print left on a surface: the palm and fingers warmed it, and it fades and blurs as the
 * surface takes the heat away. age in seconds since the hand lifted; s the hand's length.
 */
export function handprint(D, { x, y, s, angle = 0, age = 0, dT = 9, tau = 14, within = null }) {
  const k = Math.exp(-Math.max(0, age) / tau);
  if (k < 0.02) return;
  const blur = (0.35 + 0.22 * Math.sqrt(Math.max(0, age))) * D.u;
  D.bleed(B => {
    B.save(); B.translate(x, y); B.rotate(angle);
    B.add(ellipse(0, 0, s * 0.24, s * 0.28), dT * k);
    const fingers = [[-0.2, -0.32, 0.27, -0.18], [-0.07, -0.42, 0.33, -0.05], [0.07, -0.42, 0.31, 0.05], [0.19, -0.33, 0.25, 0.16]];
    for (const [fx, fy, len, a] of fingers) {
      B.save(); B.translate(fx * s, fy * s); B.rotate(a);
      B.add(rrect(-0.052 * s, -len * s, 0.104 * s, len * s, 0.052 * s), dT * k * 0.95);
      B.restore();
    }
    B.save(); B.translate(-0.26 * s, 0.02 * s); B.rotate(-0.9);
    B.add(rrect(-0.05 * s, -0.24 * s, 0.1 * s, 0.24 * s, 0.05 * s), dT * k * 0.9);
    B.restore();
    B.restore();
  }, blur, within);
}

/**
 * Hot liquid in a ceramic mug seen from the side and a little above: the glaze is warm all over,
 * hottest at the liquid's level; the handle cooler; the open top shows the liquid itself.
 * (x, y) the base centre, w its width. Returns the box and the surface (for a spot meter).
 */
export function mug(D, { x, y, w, T = 58, room = ROOM.air, time = 0, seed = 'mug', steam = true, look = '#d8d3c8' }) {
  const h = w * 1.05, ry = w * 0.16;
  D.fill(rrect(x + w * 0.42, y - h * 0.78, w * 0.32, h * 0.5, w * 0.16), lerp(room, T, 0.55), look);
  D.fill(rrect(x + w * 0.47, y - h * 0.7, w * 0.17, h * 0.34, w * 0.08), room + 1, '#2c2b30');
  const body = new Path2D();
  body.moveTo(x - w / 2, y - h); body.lineTo(x - w * 0.46, y - ry * 0.4);
  body.ellipse(x, y - ry * 0.4, w * 0.46, ry * 0.6, 0, Math.PI, 0, true);
  body.lineTo(x + w / 2, y - h); body.closePath();
  D.fill(body, D.lin(x - w / 2, 0, x + w / 2, 0, [0, T - 7], [0.35, T - 1], [0.7, T - 3], [1, T - 9]), D.vlin(x - w / 2, 0, x + w / 2, 0, [0, '#f1ece2'], [0.6, '#cbc5b9'], [1, '#8f8a80']));
  D.fill(ellipse(x, y - h, w / 2, ry), T - 4, '#efe9df');
  D.fill(ellipse(x, y - h + ry * 0.12, w * 0.44, ry * 0.8), T + 6, '#4a2a18');
  D.glow(x, y - h * 0.55, w * 0.55, 2.5, h * 0.5);
  // steam: warm, humid air that the camera sees faintly, rising and mixing away
  if (steam) plume(D, { x, y: y - h - ry * 1.1, h: w * 2.6, w: w * 0.26, T: T - 22, air: room, time, seed: `${seed}st`, rate: 0.35, n: 40, drift: 0.12, alpha: 0.42 });
  return { box: { x: x - w / 2, y: y - h - ry, w: w * 1.25, h: h + ry * 1.4 }, surface: { x, y: y - h + ry * 0.12 } };
}

/**
 * A panel radiator in elevation. Hot water enters at the top on one side and fills the panel from
 * the top down; `fill` 0 (cold) … 1 (hot all over) drives it. Returns the box and the inlet.
 */
export function radiator(D, { x, y, w, h, fill = 1, Tflow = 58, room = ROOM.air, ribs = 14, look = '#e9e6df' }) {
  const { u } = D;
  const top = y - h;
  const f = clamp(fill);
  const Tr = lerp(room, Tflow - 14, f);
  // the panel: hot where the water has reached, from the top down and spreading from the inlet
  const front = f * 1.15;
  D.fill(rrect(x, top, w, h, 0.6 * u), D.lin(0, top, 0, y, [0, lerp(room, Tflow, clamp(front * 1.6))], [clamp(front * 0.85), lerp(room, Tflow - 6, clamp(front * 1.2))], [clamp(front), lerp(room, Tr, 0.5)], [1, lerp(room, Tr, f * f)]), look);
  D.add(rect(x, top, w, h), D.lin(x, 0, x + w, 0, [0, 4 * f * (1 - f) + 1.5 * f], [1, 0]));
  for (let i = 1; i < ribs; i++) D.fill(rect(x + (w * i) / ribs - 0.15 * u, top + 0.4 * u, 0.3 * u, h - 0.8 * u), Tr - 2 * f, '#cfcbc3', { alpha: 0.6 });
  // pipes and valves
  D.fill(rect(x - 1.6 * u, top + 0.8 * u, 1.6 * u, 1.2 * u), lerp(room, Tflow + 2, clamp(f * 4)), '#d9d6cf');
  D.fill(rect(x - 2.2 * u, top + 0.8 * u, 1.2 * u, h + 8 * u), lerp(room, Tflow + 2, clamp(f * 4)), '#d9d6cf');
  D.fill(rect(x + w, y - 2 * u, 1.6 * u, 1.2 * u), lerp(room, Tr - 4, f), '#d9d6cf');
  D.fill(rect(x + w + 1.0 * u, y - 2 * u, 1.2 * u, 10 * u), lerp(room, Tr - 4, f), '#d9d6cf');
  return { box: { x: x - 2.2 * u, y: top, w: w + 4.4 * u, h }, inlet: { x: x - 1.6 * u, y: top + 1.4 * u } };
}

/**
 * A heating loop under a floor, seen from above: one pipe laid in a meander, buried in screed so
 * its heat arrives blurred. Hot water advances from the supply; `front` 0…1 is how far along the
 * pipe it has come; the water cools as it goes. Returns the box, the path's points with their
 * share of the length, and a function at(k) → point at share k.
 */
export function floorLoop(D, { x, y, w, h, rows = 7, front = 1, Tsupply = 36, floor = ROOM.floor, look = '#5b4a3a' }) {
  const { u } = D;
  const pts = [];
  const m = Math.min(w, h) * 0.06;
  for (let r = 0; r < rows; r++) {
    const yy = y + m + (h - 2 * m) * (r / (rows - 1));
    const a = [x + m, yy], b = [x + w - m, yy];
    if (r % 2) pts.push(b, a); else pts.push(a, b);
  }
  // lengths along the path
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1];
  const at = k => {
    const d = clamp(k) * total;
    let i = 1; while (i < L.length - 1 && L[i] < d) i++;
    const t = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)];
  };
  const room = rect(x, y, w, h);
  D.fill(room, floor, look);
  if (D.eye) D.look(g => {
    g.strokeStyle = 'rgb(0 0 0 / 25%)'; g.lineWidth = 1.5;
    for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(x, y + (h * i) / 12); g.lineTo(x + w, y + (h * i) / 12); g.stroke(); }
  });
  // the pipe's heat, in short pieces that cool along the run
  D.bleed(B => {
    const n = 90;
    for (let i = 0; i < n; i++) {
      const k0 = i / n, k1 = (i + 1) / n;
      if (k0 > front) break;
      const p0 = at(k0), p1 = at(Math.min(k1, front));
      const dT = (Tsupply - floor) * (1 - 0.55 * k0) * (k0 > front - 0.04 ? clamp((front - k0) / 0.04) : 1);
      B.line(line([p0, p1]), dT, 2.6 * u);
    }
  }, 2.6 * u, room);
  return { box: { x, y, w, h }, at, pts };
}

/**
 * An electrical distribution board: a steel cabinet (bare metal mirrors the room, so it reads
 * cool and flat), rows of breakers whose plastic shows their temperature, cables from the top
 * warmed by their current. `load` 0…1 warms every circuit; `faults` [{row, col, dT}] are loose
 * terminals: a hot point that bleeds into its breaker and its cable. Returns the box and the
 * faults' points.
 */
export function cabinet(D, { x, y, w, h, rows = 3, cols = 9, load = 0.5, faults = [], room = ROOM.air, seed = 'cab', time = 0 }) {
  const { u } = D;
  D.fill(rrect(x - 1.5 * u, y - 1.5 * u, w + 3 * u, h + 3 * u, 0.8 * u), room - 1.5, '#8b9098');
  D.fill(rect(x, y, w, h), room - 0.5, '#d9dadc');
  const rh = h / rows;
  const pts = [];
  for (let r = 0; r < rows; r++) {
    const ry = y + r * rh;
    // DIN rail and cover strip
    D.fill(rect(x + 1.2 * u, ry + rh * 0.47, w - 2.4 * u, rh * 0.06), room - 1, '#9da2a9');
    const bw = (w - 3 * u) / cols;
    for (let c = 0; c < cols; c++) {
      const bx = x + 1.5 * u + c * bw;
      const f = faults.find(q => q.row === r && q.col === c);
      const ld = load * (0.4 + 0.6 * R(`${seed}l`, r * 31 + c));
      const Tb = room + 2 + 14 * ld + (f ? f.dT * 0.35 : 0);
      D.fill(rrect(bx + 0.15 * u, ry + rh * 0.2, bw - 0.3 * u, rh * 0.6, 0.35 * u), D.lin(0, ry + rh * 0.2, 0, ry + rh * 0.8, [0, Tb + 1.5], [1, Tb - 1]), '#f4f3ef');
      D.fill(rect(bx + bw * 0.3, ry + rh * 0.42, bw * 0.4, rh * 0.12), Tb + 1, '#2b5aa8');
      // screw terminals top and bottom: where a connection's resistance turns current into heat
      for (const ty of [ry + rh * 0.26, ry + rh * 0.74]) D.fill(ellipse(bx + bw / 2, ty, bw * 0.16, bw * 0.1), Tb + 1.5 + 2.5 * ld, '#9a9a9a');
      // cable from the top of each breaker, warm with its current
      const cx = bx + bw / 2;
      const Tc = room + 1 + 11 * ld + (f ? f.dT * 0.3 : 0);
      if (r === 0) D.fill(rect(cx - 0.45 * u, y - 1.5 * u - (y - 1.5 * u), 0.9 * u, (y - 1.5 * u) + rh * 0.2 + 1.5 * u), D.lin(0, 0, 0, ry + rh * 0.2, [0, room + 0.5], [1, Tc]), '#222');
      else D.fill(rect(cx - 0.4 * u, ry, 0.8 * u, rh * 0.2), Tc, '#222');
      if (f) {
        const fp = { x: cx, y: ry + rh * 0.24 };
        pts.push(fp);
        D.bleed(B => { B.glow(fp.x, fp.y, bw * 1.1, f.dT, rh * 0.5); B.add(rect(cx - 0.45 * u, ry - rh * 0.6, 0.9 * u, rh * 0.85), f.dT * 0.3); }, 1.2 * u);
        D.glow(fp.x, fp.y, bw * 0.28, f.dT * 0.55, bw * 0.22);
      }
    }
  }
  return { box: { x: x - 1.5 * u, y: y - 1.5 * u, w: w + 3 * u, h: h + 3 * u }, faults: pts };
}

/**
 * A window from inside on a cold night: the glass reads cold (and mirrors the cold sky), the frame
 * a little warmer, cold air spilling down under it, a radiator below warming the wall.
 */
export function windowIn(D, { x, y, w, h, env = NIGHT, room = ROOM, look = '#16203a', draught = true }) {
  const { u } = D;
  const fr = 1.4 * u;
  D.fill(rect(x - fr, y - fr, w + 2 * fr, h + 2 * fr), room.wall - 2, '#d8d4cc');
  // the inner pane of double glazing sits between room and outside; it mirrors the room a little
  const Tg = 0.86 * lerp(room.air, env.air, 0.3) + 0.14 * room.air;
  D.fill(rect(x, y, w, h), D.lin(0, y, 0, y + h, [0, Tg + 1.2], [0.8, Tg - 0.6], [1, Tg - 2]), D.vlin(0, y, 0, y + h, [0, '#0b1226'], [1, '#1d2a48']));
  D.fill(rect(x + w / 2 - fr / 2, y, fr, h), room.wall - 4, '#d8d4cc');
  if (draught) D.fill(ellipse(x + w / 2, y + h + fr + 6 * u, w * 0.55, 6 * u), D.rad(x + w / 2, y + h + fr + 6 * u, w * 0.55, [0, room.wall - 3], [1, room.wall]), null, { alpha: 0.45 });
  return { x: x - fr, y: y - fr, w: w + 2 * fr, h: h + 2 * fr };
}

/** A wooden table top in elevation (its front edge) and on it a shadow line. */
export function table(D, { y, T = ROOM.air - 1, look = '#3b2a20' }) {
  const { W, H } = D;
  D.fill(rect(0, y, W, H - y), D.lin(0, y, 0, H, [0, T + 0.4], [1, T - 0.6]), D.vlin(0, y, 0, H, [0, '#4a3628'], [1, '#22170f']));
  D.fill(rect(0, y, W, Math.max(2, D.u * 0.4)), T + 0.8, '#6a5040');
}
