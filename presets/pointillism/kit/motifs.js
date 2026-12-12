/**
 * pointillism motifs: what the night is painted of, each one a few layers of dots on a Swarm.
 * Skies that deepen from a warm afterglow at the horizon to indigo, with a few stars; a moon
 * (a crowd of cream, lemon and white dots with a haze of warmer ones round it); ranges of hills
 * in violet and blue with a rim of light on the crest; water laid in rows of dots that widen
 * towards us, with a path of broken glitter under every light; trees, reeds and grass; houses
 * with lit windows, a lighthouse and its beam, boats with a lantern; fireflies.
 *
 * Every motif takes its place in frame pixels and its timing (`at`: when its dots start to
 * gather, null = there from the first frame; `out`: when the scene's dots have scattered).
 * Colours come from the mixes in swarm.js: a motif never paints a mixed colour, it sets pure
 * dots side by side.
 */
import { sample, along, spline, trace, rng, clamp, lerp, smooth, blend, MIX } from './swarm.js';

const TAU = Math.PI * 2;

/** The bounding box [x0, y0, x1, y1] of points, padded by `pad`. */
export const bbox = (pts, pad = 0) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
};

/** Whether (x, y) lies inside polygon P [[x, y], …]. */
export function inPoly(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** A rolling line of hills from x0 to x1 about y: [[x, y], …] (seeded, `peaks` bumps). */
export function crest(x0, x1, y, amp, { seed = 'crest', peaks = 3, step = 6, sharp = 0.35 } = {}) {
  const R = rng(seed), n = peaks * 2 + 2, cp = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, up = i % 2 === 1;
    cp.push([lerp(x0, x1, f) + (R() - 0.5) * (x1 - x0) / n * 0.5, y - (up ? amp * (0.55 + 0.45 * R()) : amp * sharp * R())]);
  }
  return spline(cp, step).sort((a, b) => a[0] - b[0]);
}
/** y of a polyline sorted by x at x. */
export function yAt(line, x) {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) if (line[i][0] >= x) { const [ax, ay] = line[i - 1], [bx, by] = line[i]; return lerp(ay, by, (x - ax) / Math.max(1e-6, bx - ax)); }
  return line[line.length - 1][1];
}

// ---------------------------------------------------------------- sky

/**
 * The night sky over `box` [x0, y0, x1, y1]: dots of indigo, violet and cobalt that turn rose,
 * violet and orange towards the horizon `hz` (and round the light at `glow` [x, y, r]), thinning
 * and dimming towards the top; a sprinkle of stars. Hushed under type.
 */
export function sky(S, { box, hz, glow = null, sp = 1.25, k = 0.5, stars = 0.01, at = null, dur = 1.2, out = 0, seed = 'sky', warm = 1 } = {}) {
  const u = S.u, [x0, y0, x1, y1] = box;
  const top = Math.min(y1, hz);
  const pts = sample(box, g => {
    const gr = g.createLinearGradient(0, y0, 0, top);
    gr.addColorStop(0, '#5a5a5a'); gr.addColorStop(0.6, '#a0a0a0'); gr.addColorStop(0.9, '#e0e0e0'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (glow) {
      const rg = g.createRadialGradient(glow[0], glow[1], 0, glow[0], glow[1], glow[2]);
      rg.addColorStop(0, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }, { sp: sp * u, jit: 0.42, seed, soft: true });
  // indigo and violet high up; towards the horizon the afterglow: rose, violet, a little orange
  const mix = (x, y) => {
    let w = Math.pow(smooth(y0 + (top - y0) * 0.45, top, y), 1.8) * warm;
    if (glow) w = Math.max(w, Math.exp(-((x - glow[0]) ** 2 + (y - glow[1]) ** 2) / (glow[2] * glow[2] * 0.35)) * 0.6 * warm);
    return blend([['ultramarine', 4], ['violet', 2.6], ['cobalt', 1.6], ['teal', 0.35], ['magenta', 0.3]], 'dusk', clamp(w));
  };
  const D = S.add(pts, { mix, r: [0.17, 0.3], k, kv: 0.85, hush: true, depth: -0.6, wander: 0.05, breathe: 0.1, shimmer: 0.14, at, dur, from: 'here', fly: 0.6, order: 'random', out, outOrder: 'random', lift: 8 });
  // the afterglow: a band of warmer, denser dots low over the horizon, thinning upwards
  const bandH = (top - y0) * 0.3;
  const band = sample([x0, top - bandH, x1, top], g => {
    const gr = g.createLinearGradient(0, top - bandH, 0, top);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0.8)');
    g.fillStyle = gr; g.fillRect(x0, top - bandH, x1 - x0, bandH);
  }, { sp: 0.95 * u, jit: 0.45, seed: `${seed}-band`, soft: true });
  const Bd = S.add(band, { mix: [['rose', 3], ['orange', 1.4], ['gold', 0.8], ['violet', 2], ['magenta', 1]], r: [0.17, 0.28], k: k * 1.1 * warm, kv: 0.6, hush: true, depth: -0.65, wander: 0.04, breathe: 0.1, shimmer: 0.14, at, dur, from: 'here', fly: 0.6, out, lift: 8 });
  // stars: a few brighter, smaller dots, mostly high up
  const R = rng(`${seed}-stars`), sx = [];
  const n = Math.round((x1 - x0) * (hz - y0) / (u * u) * stars);
  for (let i = 0; i < n; i++) { const y = lerp(y0, hz, Math.pow(R(), 1.7) * 0.8); sx.push([lerp(x0, x1, R()), y]); }
  const St = S.add(sx, { mix: [['white', 3], ['sky', 2], ['lemon', 1], ['rose', 0.6]], r: [0.13, 0.24], k: 1.6, halo: 0.8, hush: true, depth: -0.7, wander: 0, breathe: 0.35, shimmer: 0.25, at, dur, from: 'here', fly: 0.5, out, lift: 6 });
  return { D, St, Bd };
}

// ---------------------------------------------------------------- moon

/**
 * A moon at (x, y), radius r px: a dense disc of cream, lemon and white dots (thinner where its
 * seas are, so it has a face of light, not a drawing), ringed by a haze of warmer, sparser dots.
 */
export function moon(S, { x, y, r, k = 1.15, at = null, dur = 1.4, from = 'swirl', out = 0, seed = 'moon', haze = 2.4, sp = 0.62 } = {}) {
  const u = S.u, R = rng(seed);
  const seas = Array.from({ length: 5 }, () => [x + (R() - 0.5) * r * 1.1, y + (R() - 0.5) * r * 1.1, r * (0.18 + 0.2 * R())]);
  const disc = sample([x - r, y - r, x + r, y + r], g => {
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.45)';
    for (const [sx, sy, sr] of seas) { g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill(); }
  }, { sp: sp * u, jit: 0.3, seed: `${seed}-d`, soft: true });
  const D = S.add(disc, { mix: (px, py, v) => v > 0.8 ? 'moon' : [['cream', 3], ['rose', 2], ['sky', 1.5], ['lemon', 1]], r: [0.27, 0.37], k, kv: 0.35, halo: 0.4, at, dur, fly: 1.1, from, spread: 30, order: [x, y], out, lift: 30, breathe: 0.08, shimmer: 0.12, wander: 0.06 });
  const H = haze * r;
  const ring = sample([x - H, y - H, x + H, y + H], g => {
    const gr = g.createRadialGradient(x, y, r * 1.02, x, y, H);
    gr.addColorStop(0, '#d0d0d0'); gr.addColorStop(0.35, '#606060'); gr.addColorStop(1, '#000000');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, H, 0, TAU); g.arc(x, y, r * 1.05, 0, TAU, true); g.fill('evenodd');
  }, { sp: 0.85 * u, jit: 0.45, seed: `${seed}-h`, soft: true });
  const Hz = S.add(ring, { mix: [['cream', 2], ['rose', 2], ['lemon', 1.5], ['gold', 1], ['violet', 1]], r: [0.2, 0.3], k: k * 0.55, kv: 0.7, at: at == null ? null : at + 0.3, dur, fly: 0.9, from: 'here', order: [x, y], out, lift: 20, hush: true, shimmer: 0.2 });
  return { D, Hz };
}

// ---------------------------------------------------------------- land

/**
 * A range of hills: the ground under the line `line` (sorted by x) down to `bottom`, filled with
 * dots of `mix`, darker low down; a rim of brighter dots along the crest where the light falls.
 */
export function hills(S, { line, bottom, mix = 'hill', k = 0.32, rim = 1, rimMix = 'dusk', sp = 0.95, depth = -0.4, at = null, dur = 1, from = 'rise', out = 0, seed = 'hills', r = [0.22, 0.34], fade = 0.35 } = {}) {
  const u = S.u, [x0, , x1] = bbox(line), y0 = Math.min(...line.map(p => p[1]));
  const shape = [...line, [x1, bottom], [x0, bottom]];
  const pts = sample([x0, y0 - 2, x1, bottom], g => {
    const gr = g.createLinearGradient(0, y0, 0, bottom);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, `rgb(${Math.round(255 * (1 - fade))},0,0)`);
    g.fillStyle = gr; trace(g, shape); g.fill();
  }, { sp: sp * u, jit: 0.4, seed, soft: true });
  const D = S.add(pts, { mix, r, k, depth, at, dur, from, spread: 14, order: 'x', out, hush: true, lift: 14 });
  let Rm = null;
  if (rim > 0) {
    // the rim catches the light in runs, not as a ruled line
    const R = rng(`${seed}-runs`), all = along(line, { sp: 0.75 * u, jit: 0.3 * u, seed: `${seed}-rim` }), rl = [];
    let on = true, left = 0;
    for (let i = 0; i < all.length; i += 4) {
      if (left <= 0) { on = !on; left = on ? 4 + R() * 14 : 1 + R() * 5; }
      left--;
      if (on) rl.push(all[i], all[i + 1] + R() * 0.6 * u, all[i + 2], 0);
    }
    Rm = S.add(Float32Array.from(rl), { mix: rimMix, r: [0.2, 0.3], k: 0.75 * rim, depth, at: at == null ? null : at + 0.2, dur, from, spread: 10, order: 'x', out, hush: true, halo: 0.6, lift: 14 });
  }
  return { D, Rm, shape };
}

// ---------------------------------------------------------------- water

/**
 * Water from the horizon `hz` down to `y1` over [x0, x1]: rows of dots that open out towards us,
 * cool blues and violets, with a path of broken glitter under each light in `lights`
 * ([{x, w0, w1, mix, k}]: the path's half-width at the horizon and at the bottom).
 */
export function water(S, { x0, x1, hz, y1, lights = [], mix = 'water', k = 0.36, sp = 1.0, at = null, dur = 1.2, out = 0, seed = 'water', depth = 0, holes = [] } = {}) {
  const u = S.u, R = rng(seed);
  // rows: closer together near the horizon, the dots wider apart towards us
  const rows = [];
  for (let y = hz + 0.5 * u, gap = 0.55 * u; y < y1 + gap; y += gap, gap *= 1.035) rows.push([y, gap]);
  const pts = [], glints = lights.map(() => []);
  rows.forEach(([y, gap], j) => {
    const f = (y - hz) / Math.max(1, y1 - hz), spx = sp * u * (0.8 + 1.1 * f);
    for (let x = x0 + R() * spx; x < x1; x += spx * (0.7 + 0.6 * R())) {
      const yy = y + (R() - 0.5) * gap * 0.35;
      if (holes.some(P => inPoly(P, x, yy))) continue;
      let lit = -1;
      lights.forEach((L, li) => {
        const hw = lerp(L.w0, L.w1, Math.pow(f, 1.2)) * (0.75 + 0.5 * Math.sin(j * 1.7 + L.x));
        const d = Math.abs(x - L.x) / hw;
        // broken into dashes: a ripple pattern along the row decides what catches the light
        const ripple = Math.sin(x * 0.03 / (0.5 + f) + j * 2.3 + Math.sin(j * 0.7) * 3) * 0.5 + 0.5;
        if (d < 1 && ripple > 0.35 + 0.5 * d * d && lit < 0) lit = li;
      });
      if (lit >= 0) glints[lit].push(x, yy, 1 - 0.45 * f, 0); else pts.push(x, yy, 1 - 0.6 * (1 - f), 0);
    }
  });
  const D = S.add(Float32Array.from(pts), { mix, r: [0.22, 0.34], k, kv: 0.5, depth, at, dur, from: 'here', fly: 0.7, order: 'y', out, hush: true, wander: 0.18, wanderRate: 0.6, shimmer: 0.2, lift: 10 });
  // the glitter of each light: its own dots, all lights sharing one layer per mix and strength
  const groups = new Map();
  glints.forEach((gl, i) => { const key = JSON.stringify([lights[i].mix || 'moon', lights[i].k ?? 1.2]); if (!groups.has(key)) groups.set(key, { mix: lights[i].mix || 'moon', k: lights[i].k ?? 1.2, pts: [] }); groups.get(key).pts.push(...gl); });
  const G = [...groups.values()].map(gr => S.add(Float32Array.from(gr.pts), { mix: gr.mix, r: [0.24, 0.38], k: gr.k, kv: 0.6, depth, at: at == null ? null : at + 0.4, dur, from: 'here', fly: 0.6, order: 'y', out, wander: 0.3, wanderRate: 0.8, shimmer: 0.55, breathe: 0.2, halo: 0.6, lift: 10 }));
  return { D, G };
}

// ---------------------------------------------------------------- plants

/**
 * A tree at (x, y) (foot of the trunk), height h: a crown of overlapping lobes filled with dots
 * of `mix` (lit side warmer: `light` is the direction the light comes from), a trunk of dark dots.
 */
export function tree(S, { x, y, h, w = h * 0.5, kind = 'round', mix = 'leaf', litMix = 'dusk', light = [1, -0.5], k = 0.6, sp = 0.72, depth = 0, at = null, dur = 1, from = 'rise', out = 0, seed = 'tree' } = {}) {
  const u = S.u, R = rng(seed), lobes = [];
  const cx = x, cy = y - h * (kind === 'poplar' ? 0.55 : 0.62);
  const rx = kind === 'poplar' ? w * 0.22 : w * 0.5, ry = kind === 'poplar' ? h * 0.47 : h * 0.4;
  for (let i = 0; i < (kind === 'poplar' ? 7 : 9); i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * 0.55;
    lobes.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, rx * (0.45 + 0.3 * R()), ry * (0.42 + 0.3 * R())]);
  }
  const box = [cx - rx * 1.5, cy - ry * 1.5, cx + rx * 1.5, y];
  const [lx, ly] = light, ll = Math.hypot(lx, ly);
  const pts = sample(box, g => {
    for (const [ex, ey, erx, ery] of lobes) { g.beginPath(); g.ellipse(ex, ey, erx, ery, 0, 0, TAU); g.fill(); }
    g.fillRect(x - w * 0.035, cy, w * 0.07, y - cy);
  }, { sp: sp * u, jit: 0.38, seed: `${seed}-c`, soft: false });
  const mixAt = (px, py) => {
    const d = ((px - cx) * lx + (py - cy) * ly) / ll / Math.max(rx, ry);
    return py > cy + ry * 0.9 ? [['ultramarine', 2], ['violet', 1.5], ['magenta', 0.4]] : blend(mix, litMix, clamp(d * 0.9 + 0.05));
  };
  const D = S.add(pts, { mix: mixAt, r: [0.26, 0.38], k, depth, at, dur, from, spread: 16, order: '-y', out, lift: 18 });
  return { D, top: [cx, cy - ry] };
}

/** Reeds or grass along a base line: blades of dots leaning in the wind, out of focus if `blur`. */
export function reeds(S, { base, n = 30, h, mix = 'leaf', k = 0.7, blur = 0, depth = 0.6, at = null, dur = 1, out = 0, seed = 'reeds', lean = 0.2, sp = 0.9, r = [0.3, 0.45], heads = 0 } = {}) {
  const u = S.u, R = rng(seed), pts = [], tips = [];
  for (let i = 0; i < n; i++) {
    const [bx, by] = base[Math.floor(R() * base.length)];
    const hh = h * (0.45 + 0.75 * R()), ln = lean * (0.5 + R()) * (R() < 0.15 ? -1 : 1);
    const blade = [[bx, by], [bx + ln * hh * 0.3, by - hh * 0.5], [bx + ln * hh, by - hh]];
    const line = spline(blade, 3);
    for (let s = 0, acc = 0; s < line.length; s++) {
      if (s) acc += Math.hypot(line[s][0] - line[s - 1][0], line[s][1] - line[s - 1][1]);
      if (s === 0 || acc >= sp * u) { pts.push([line[s][0], line[s][1]]); acc = 0; }
    }
    if (R() < heads) tips.push(line[line.length - 1]);
  }
  const D = S.add(pts, { mix, r, k, blur, depth, at, dur, from: 'rise', spread: 10, order: 'x', out, lift: 12, wander: 0.25, wanderRate: 0.7 });
  return { D, tips };
}

// ---------------------------------------------------------------- things

/**
 * A rowing boat on the water at (x, y) (waterline middle), length l: a dark hull of deep blue dots
 * with a lit rim, a lantern on a pole (a dense knot of gold dots that blooms) and its reflection.
 */
export function boat(S, { x, y, l, k = 0.3, at = null, dur = 1, out = 0, seed = 'boat', lantern = true, depth = 0.1 } = {}) {
  const u = S.u, h = l * 0.16;
  const rail = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    return [x + l * (t - 0.5), y - h * (0.9 + 1.4 * (t - 0.5) ** 2 + 0.18 * t)];
  });
  const hull = [...rail, [x + l * 0.42, y - h * 0.29], [x + l * 0.28, y], [x - l * 0.28, y], [x - l * 0.41, y - h * 0.23]];
  const pts = sample(bbox(hull, 2), g => { trace(g, hull); g.fill(); }, { sp: 0.62 * u, jit: 0.3, seed });
  const D = S.add(pts, { mix: [['ultramarine', 3], ['violet', 2], ['magenta', 0.5]], r: [0.2, 0.28], k, depth, at, dur, from: 'left', spread: 12, order: 'x', out, lift: 14 });
  const rim = along(rail, { sp: 0.55 * u, seed: `${seed}-r` });
  const Rm = S.add(rim, { mix: 'warm', r: [0.2, 0.28], k: 1.1, depth, at: at == null ? null : at + 0.2, dur, from: 'here', order: 'x', out, lift: 14 });
  // the hull and its dark reflection: the water leaves them out
  const reflection = [[x - l * 0.42, y + h * 0.2], [x + l * 0.4, y + h * 0.1], [x + l * 0.3, y + h * 1.2], [x - l * 0.3, y + h * 1.3]];
  const out2 = { D, Rm, hull, reflection };
  if (lantern) {
    const px = x + l * 0.3, top = y - h - l * 0.42;
    out2.pole = S.add(along([[px, y - h], [px, top]], { sp: 0.55 * u, seed: `${seed}-p` }), { mix: [['violet', 2], ['ultramarine', 2]], r: [0.2, 0.26], k: 0.9, depth, at, dur, from: 'here', out, lift: 14 });
    // Mooring lines and the glint along the lower strake stay on the hull.
    const cord = along([rail[0], [px - 0.27 * l, top + h * 1.27], [px, top + h * 0.11], rail[16]],
      { sp: 0.43 * u, jit: 0.1, seed: seed + '-rig' });
    S.add(cord, { mix: [['sky', 3], ['violet', 2], ['lemon', 1]], r: [0.15, 0.21], k: 0.78, depth, at, dur, from: 'here', out, lift: 12 });
    const chine = along(rail.slice(2, 15).map(([a, b]) => [a, b + 0.52 * h]), { sp: 0.6 * u, seed: seed + '-chine' });
    S.add(chine, { mix: [['cobalt', 2], ['rose', 1]], r: [0.2, 0.24], k: 0.8, depth, at, dur, from: 'here', out, lift: 12 });
    const lr = Math.min(1.34 * u, 0.075 * l);
    const lp = sample([px - lr * 2, top - lr * 2, px + lr * 2, top + lr * 2], g => {
      const gr = g.createRadialGradient(px, top + lr * 0.4, 0, px, top + lr * 0.4, lr * 2);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#fff'); gr.addColorStop(1, '#000');
      g.fillStyle = gr; g.fillRect(px - lr * 2, top - lr * 2, lr * 4, lr * 4);
    }, { sp: 0.42 * u, jit: 0.3, seed: `${seed}-l`, soft: true });
    out2.lamp = S.add(lp, { mix: 'lamp', r: [0.22, 0.32], k: 3.2, halo: 0.9, depth, at: at == null ? null : at + 0.5, dur: 0.6, from: 'here', order: [px, top], out, breathe: 0.18, shimmer: 0.2, lift: 18 });
    out2.light = [px, top + lr * 0.4];
  }
  return out2;
}

/** A house front at (x, y) (bottom left), w × h, with a pitched roof and lit windows. */
export function house(S, { x, y, w, h, roof = 0.45, windows = [], k = 0.5, lit = 2.6, at = null, dur = 1, out = 0, seed = 'house', depth = 0, wall = null, roofMix = null } = {}) {
  const u = S.u, R = rng(seed);
  const rh = w * roof;
  const body = [[x, y], [x, y - h], [x + w / 2, y - h - rh], [x + w, y - h], [x + w, y]];
  const pts = sample(bbox(body, 2), g => {
    trace(g, body); g.fill();
    g.fillStyle = '#000';
    for (const [wx, wy, ww, wh] of windows) g.fillRect(x + wx * w - 0.4 * u, y - h + wy * h - 0.4 * u, ww * w + 0.8 * u, wh * h + 0.8 * u);
  }, { sp: 0.6 * u, jit: 0.3, seed });
  const mix = (px, py) => py < y - h ? (roofMix || [['magenta', 1.2], ['violet', 2], ['rose', 1], ['ultramarine', 1.5]]) : (wall || [['ultramarine', 3], ['violet', 2], ['cobalt', 1], ['teal', 0.6]]);
  const D = S.add(pts, { mix, r: [0.24, 0.34], k, depth, at, dur, from: 'rise', spread: 10, order: 'y', out, lift: 14 });
  const wp = [];
  for (const [wx, wy, ww, wh] of windows) {
    const bx = x + wx * w, by = y - h + wy * h, bw = ww * w, bh = wh * h;
    for (let yy = by + 0.35 * u; yy < by + bh; yy += 0.55 * u) for (let xx = bx + 0.3 * u + (R() - 0.5) * 0.2 * u; xx < bx + bw; xx += 0.55 * u) wp.push([xx, yy]);
  }
  const Wn = wp.length ? S.add(wp, { mix: 'lamp', r: [0.22, 0.3], k: lit, halo: 0.8, depth, at: at == null ? null : at + 0.3 + R() * 0.3, dur: 0.5, from: 'here', order: 'random', out, breathe: 0.1, shimmer: 0.18, lift: 14 }) : null;
  return { D, Wn };
}

// ---------------------------------------------------------------- lights out of focus

/**
 * Bokeh: `n` big soft discs of light in front of the lens (city lights, lanterns far off, out
 * of focus) scattered over `box` [x0, y0, x1, y1], drifting slowly. r in vmin [min, max].
 */
export function bokeh(S, { n = 24, box, mix = 'warm', r = [1.2, 4.2], k = 0.16, depth = 0.8, at = null, dur = 1.2, out = 0, seed = 'bokeh', drift = 0.9, hush = true } = {}) {
  const R = rng(seed), pts = [];
  for (let i = 0; i < n; i++) pts.push([lerp(box[0], box[2], R()), lerp(box[1], box[3], R())]);
  return S.add(pts, { mix, r, k, soft: 1, blur: 0, halo: 0, depth, at, dur, from: 'here', fly: 1, out, lift: 10, wander: drift, wanderRate: 0.35, breathe: 0.15, shimmer: 0, hush, trail: 0 });
}

/**
 * The night behind type: a sky of dim dots that deepens upwards (no horizon), a few stars, and
 * bokeh low down and in the corners. Returns the layers.
 */
export function backdrop(S, { W, H, seed = 'bd', k = 0.36, sp = 1.35, warm = 0.35, bokehN = 26, bokehBox = null, at = null, out = 0 } = {}) {
  const u = S.u;
  const sk = sky(S, { box: [-2 * u, -2 * u, W + 2 * u, H + 2 * u], hz: H * 1.5, sp, k, warm, stars: 0.006, seed: `${seed}-sky`, at, out });
  const bk = bokehN ? bokeh(S, { n: bokehN, box: bokehBox || [-5 * u, H * 0.72, W + 5 * u, H + 4 * u], seed: `${seed}-bk`, mix: [['gold', 2], ['rose', 2], ['violet', 1.5], ['cobalt', 1.5], ['teal', 1]], at, out }) : null;
  return { ...sk, bk };
}

/**
 * A paper lantern hanging at (x, y) (its middle) on a string from the top: a round body of
 * dense warm dots with darker ribs, a cap and a foot, and a soft glow of sparser dots round it.
 */
export function lantern(S, { x, y, r, k = 0.8, at = null, dur = 1.2, out = 0, seed = 'lantern', from = 'swirl', ribs = 5 } = {}) {
  const u = S.u, rx = r, ry = r * 0.86;
  const body = sample([x - rx, y - ry, x + rx, y + ry], g => {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(90,90,90,1)';
    for (let i = 1; i < ribs; i++) {
      const yy = y - ry + (2 * ry * i) / ribs;
      g.fillRect(x - rx, yy - 0.25 * u, 2 * rx, 0.5 * u);
    }
    g.globalCompositeOperation = 'source-over';
  }, { sp: 0.5 * u, jit: 0.3, seed: `${seed}-b`, soft: true });
  // the inside burns hotter than the rim
  const mix = (px, py) => Math.hypot((px - x) / rx, (py - y) / ry) < 0.6 ? [['lemon', 3], ['cream', 2], ['gold', 2], ['white', 1]] : [['gold', 3], ['orange', 3], ['vermilion', 1.5], ['rose', 1.5]];
  const B = S.add(body, { mix, r: [0.24, 0.34], k, kv: 0.5, halo: 0.6, at, dur, fly: 1.0, from, spread: 24, order: [x, y], out, breathe: 0.12, shimmer: 0.16, wander: 0.05, lift: 26 });
  const cap = [[x - rx * 0.42, y - ry - 1.2 * u], [x + rx * 0.42, y - ry - 1.2 * u], [x + rx * 0.42, y - ry + 0.4 * u], [x - rx * 0.42, y - ry + 0.4 * u]];
  const foot = cap.map(([px, py]) => [px, 2 * y - py]);
  const capPts = sample(bbox([...cap, ...foot], 1), g => { trace(g, cap); g.fill(); trace(g, foot); g.fill(); }, { sp: 0.45 * u, jit: 0.25, seed: `${seed}-c` });
  const C = S.add(capPts, { mix: [['violet', 2], ['magenta', 1], ['ultramarine', 2]], r: [0.2, 0.28], k: 0.55, at, dur, from, spread: 20, order: 'random', out, lift: 26 });
  const str = along([[x, -2 * u], [x, y - ry - 1.2 * u]], { sp: 0.7 * u, seed: `${seed}-s` });
  const Sg = S.add(str, { mix: [['violet', 2], ['ultramarine', 1]], r: [0.14, 0.2], k: 0.45, at, dur, from: 'here', order: '-y', out, lift: 10 });
  const H2 = 2.8 * r;
  const glow = sample([x - H2, y - H2, x + H2, y + H2], g => {
    const gr = g.createRadialGradient(x, y, r, x, y, H2);
    gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, H2, 0, TAU); g.ellipse(x, y, rx * 1.04, ry * 1.04, 0, 0, TAU, true); g.fill('evenodd');
  }, { sp: 0.85 * u, jit: 0.45, seed: `${seed}-g`, soft: true });
  const Gl = S.add(glow, { mix: [['gold', 2], ['rose', 2], ['orange', 1], ['violet', 1]], r: [0.18, 0.28], k: k * 0.5, kv: 0.6, at: at == null ? null : at + 0.4, dur, from: 'here', order: [x, y], out, hush: true, lift: 16 });
  return { B, C, Sg, Gl, box: [x - rx, y - ry - 1.2 * u, 2 * rx, 2 * ry + 2.4 * u] };
}

// ---------------------------------------------------------------- harbour

/**
 * A row of houses along a shore at y from x0 to x1: gables of different heights, their walls
 * in deep blues and violets, roofs in violet and rose, windows lit with lamplight here and
 * there, a church tower among them. Returns {lights: [[x, y], …]} (the lit windows, for their
 * glitter on the water) and the skyline [[x, y], …].
 */
export function town(S, { x0, x1, y, h = [7, 13], w = [6, 10], seed = 'town', church = 0.55, at = null, dur = 1.2, out = 0, depth = -0.1 } = {}) {
  const u = S.u, R = rng(seed), lights = [], sky = [];
  let x = x0, i = 0;
  const cx = lerp(x0, x1, church);
  while (x < x1) {
    const isChurch = x < cx && x + w[1] * u > cx && !sky.church;
    const ww = (isChurch ? 5.5 : lerp(w[0], w[1], R())) * u, hh = (isChurch ? h[1] * 2.1 : lerp(h[0], h[1], R())) * u;
    const roof = isChurch ? 1.6 : 0.35 + 0.3 * R();
    const cols = Math.max(1, Math.round(ww / (2.6 * u))), rows = isChurch ? 1 : Math.max(1, Math.round(hh / (4.5 * u)));
    const windows = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (isChurch || R() < 0.62) {
        const wx = (c + 0.3) / cols, wy = isChurch ? 0.18 : (r + 0.28) / rows;
        windows.push([wx, wy, 0.4 / cols, isChurch ? 0.22 : 0.42 / rows]);
      }
    }
    const H = house(S, { x, y, w: ww, h: hh, roof, windows, k: 0.34, lit: 2.2, at: at == null ? null : at + (x - x0) / (x1 - x0) * dur * 0.6, dur: dur * 0.5, out, seed: `${seed}-h${i}`, depth });
    for (const [wx, wy, wW, wH] of windows) lights.push([x + (wx + wW / 2) * ww, y - hh + (wy + wH / 2) * hh]);
    sky.push([x, y - hh], [x + ww / 2, y - hh - ww * roof], [x + ww, y - hh]);
    if (isChurch) sky.church = [x + ww / 2, y - hh - ww * roof];
    x += ww + (R() < 0.3 ? R() * 2 * u : 0.2 * u); i++;
  }
  return { lights, sky };
}

/**
 * A lighthouse standing at (x, y) (foot), height h: a tapering tower in bands of cream and rose
 * dots, a gallery, and a lantern of white and lemon dots; its beam turns (angle in degrees at
 * time t: `beam(t)`, 0 = to the right, 90 = down) as a long fan of dots that fades with distance.
 */
export function lighthouse(S, { x, y, h, at = null, dur = 1, out = 0, seed = 'lh', reach = 120, beam = t => 250 - 24 * t, spread = 7, depth = 0 } = {}) {
  const u = S.u, wb = h * 0.17, wt = h * 0.11, top = y - h;
  const tower = [[x - wb / 2, y], [x - wt / 2, top + h * 0.12], [x + wt / 2, top + h * 0.12], [x + wb / 2, y]];
  const pts = sample(bbox(tower, 2), g => { trace(g, tower); g.fill(); }, { sp: 0.55 * u, jit: 0.3, seed });
  const band = py => Math.floor((py - top) / (h * 0.15)) % 2;
  const T = S.add(pts, { mix: (px, py) => band(py) ? [['rose', 2], ['vermilion', 1.5], ['magenta', 1]] : [['cream', 3], ['sky', 1], ['lemon', 1]], r: [0.24, 0.32], k: 0.55, at, dur, from: 'rise', spread: 12, order: '-y', out, lift: 20, depth });
  const gal = along([[x - wt * 0.85, top + h * 0.12], [x + wt * 0.85, top + h * 0.12]], { sp: 0.5 * u, seed: `${seed}-g` });
  S.add(gal, { mix: [['violet', 2], ['cream', 1]], r: [0.2, 0.28], k: 0.7, at, dur, from: 'here', out, depth });
  const lx = x, ly = top + h * 0.05, lr = wt * 0.55;
  const lamp = sample([lx - lr, ly - lr * 1.3, lx + lr, ly + lr], g => { g.fillRect(lx - lr * 0.8, ly - lr, lr * 1.6, lr * 1.8); }, { sp: 0.4 * u, jit: 0.25, seed: `${seed}-l` });
  const Lm = S.add(lamp, { mix: [['white', 3], ['lemon', 3], ['cream', 2]], r: [0.24, 0.32], k: 3, halo: 1, at: at == null ? null : at + dur * 0.6, dur: 0.4, from: 'here', out, breathe: 0.1, depth });
  const roof = [[lx - lr * 1.1, ly - lr], [lx, ly - lr * 2.2], [lx + lr * 1.1, ly - lr]];
  S.add(sample(bbox(roof, 1), g => { trace(g, roof); g.fill(); }, { sp: 0.42 * u, seed: `${seed}-r` }), { mix: [['violet', 2], ['magenta', 1]], r: [0.2, 0.26], k: 0.5, at, dur, from: 'here', out, depth });
  // the beam: a fan of dots round the lantern, thinner with distance; only the part the light
  // falls on shines
  const Rr = reach * u, fan = [];
  const Rg = rng(`${seed}-beam`);
  for (let r = 2 * u; r < Rr; r += 0.9 * u * (1 + r / (40 * u))) {
    const step = (0.9 * u * (1 + r / (40 * u))) / r;
    for (let a = 0; a < Math.PI * 2; a += step) {
      const aa = a + (Rg() - 0.5) * step, rr = r + (Rg() - 0.5) * 0.8 * u;
      fan.push(lx + Math.cos(aa) * rr, ly + Math.sin(aa) * rr, rr / Rr, aa);
    }
  }
  const sw = spread * Math.PI / 180;
  const B = S.add(Float32Array.from(fan), { mix: [['cream', 3], ['lemon', 2], ['white', 1.5], ['sky', 1]], r: [0.2, 0.3], k: 1.0, halo: 0.5, at: at == null ? null : at + dur * 0.7, dur: 0.6, from: 'here', out, depth, wander: 0.1, shimmer: 0.3, hush: true,
    mod: (px, py, t, i) => {
      const d = Math.atan2(py - ly, px - lx), b = beam(t) * Math.PI / 180;
      let dd = Math.abs(((d - b) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      const rr = Math.hypot(px - lx, py - ly) / Rr;
      const wdt = sw * (0.55 + 0.45 * rr);
      return dd > wdt * 2.2 ? 0 : Math.exp(-((dd / wdt) ** 2)) * (1 - rr) ** 1.2;
    } });
  return { T, Lm, B, lamp: [lx, ly] };
}
