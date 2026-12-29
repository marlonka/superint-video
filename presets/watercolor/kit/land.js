/**
 * watercolor land: what a painted walk passes. Skies laid wet with clouds lifted out of them,
 * ridges of hills one behind the other, water with the paper left bare for its glints, meadows
 * and fields, trees (round, poplar, fir), houses and a church, a path, grass, birds and small
 * walkers. Each painter builds its washes once (sprites, cached by key) and lays them at the
 * time given, so a scene paints itself from the back to the front, the way a painter works:
 * light and wet first, darker and drier toward the front. Everything is seeded.
 */
import { wash, lay, lift, bloom, rough, blot, fillPts, strokePts, mix, R, fbm1, clamp, prog, ease, PIG, AMAX } from './paint.js';

// ---------------------------------------------------------------- sky and water

/**
 * The sky: a graded wash from y0 down to y1 (dense at the top, thinning toward the horizon),
 * laid on wet paper so its lower edge stays soft, with a deeper blue and a warm glow dropped
 * into it; clouds are lifted out of it with a tissue while it is wet ({x, y, rx, ry, k}), `sun`
 * ({x, y, r}) is paper left bare and `blooms` ({x, y, r, at}) are back-runs where water crept
 * back into the drying wash.
 */
export function sky(P, time, { key = 'sky', y0 = 0, y1 = null, x1 = null, pig = 'cerulean', deep = 'ultramarine', glow = 'rose', d = 1.15, grade = [1, 0.12], at = 0, dur = 1.1, clouds = [], sun = null, blooms = [] } = {}) {
  const { u } = P, W = x1 ?? P.W, yb = y1 ?? P.H * 0.6, hh = yb - y0;
  const S = wash(P, key, [0, y0 - 2 * u, W, hh + 6 * u], g => fillPts(g, rough([[-4 * u, y0 - 2 * u], [W + 4 * u, y0 - 2 * u], [W + 4 * u, yb], [-4 * u, yb]], { amp: 1.4 * u, step: 2 * u, seed: key })), { pig, d, grade, mottle: 0.5, soft: 0.8 });
  // the deeper blue at the top and the glow low down, dropped in wet
  const Dp = wash(P, `${key}-deep`, [0, y0 - 2 * u, W, hh * 0.6], g => {
    for (let i = 0; i < Math.round((7 * W) / P.W); i++) fillPts(g, blot(R(key, i, 0, W), y0 + R(key, i + 10, -0.05, 0.3) * hh, R(key, i + 20, 10, 22) * u, R(key, i + 30, 4, 9) * u, { amp: 0.3, lobes: 3, seed: `${key}-dp${i}`, n: 40 }));
  }, { pig: deep, d: d * 0.55, mottle: 0.5, soft: 3, grade: [1, 0.2] });
  const Gl = glow ? wash(P, `${key}-glow`, [0, y0 + hh * 0.55, W, hh * 0.5], g => {
    g.fillRect(-4 * u, y0 + hh * 0.62, W + 8 * u, hh * 0.38);
  }, { pig: glow, d: d * 0.16, mottle: 0.6, soft: 4, grade: [0, 1, 0.4] }) : null;
  lay(P, S, time, { at, dur, dry: 4, from: 'top' });
  lay(P, Dp, time, { at: at + dur * 0.3, dur: dur * 0.7, dry: 4, from: 'left' });
  if (Gl) lay(P, Gl, time, { at: at + dur * 0.5, dur: dur * 0.6, dry: 4, from: 'right' });
  const t = ease.out(prog(time, at + dur * 0.55, 0.9));
  clouds.forEach((c, i) => {
    if (t <= 0) return;
    lift(P, blot(c.x, c.y, c.rx, c.ry, { amp: 0.3, lobes: 3, seed: `${key}-c${i}` }), { k: (c.k ?? 0.75) * t, soft: 1.6 * u });
    // the tissue's harder edge along the top of the cloud
    lift(P, blot(c.x - c.rx * 0.1, c.y - c.ry * 0.25, c.rx * 0.7, c.ry * 0.6, { amp: 0.35, lobes: 4, seed: `${key}-ct${i}` }), { k: (c.k ?? 0.75) * t * 0.5, soft: 0.4 * u });
  });
  if (sun && t > 0) lift(P, blot(sun.x, sun.y, sun.r, sun.r, { amp: 0.04, seed: `${key}-sun` }), { k: 0.95 * t, soft: 0.6 * u });
  blooms.forEach((b, i) => bloom(P, b.x, b.y, b.r, time, { at: b.at ?? at + dur + 1, grow: 1.2, k: 0.22, pig, d: d * 0.45, seed: `${key}-bl${i}` }));
}

/**
 * Still water from y0 to y1: a wash darker toward the near shore, the far bank mirrored in it
 * wet into wet, and glints where the brush skipped and left the paper bare. Returns the sprite.
 */
export function lake(P, time, { key = 'lake', x0 = 0, x1 = null, y0, y1, pig = 'cerulean', deep = 'ultramarine', mirror = null, d = 1.2, at = 0, dur = 0.9 } = {}) {
  const { u } = P, xe = x1 ?? P.W, hh = y1 - y0;
  const glints = g => {
    for (let i = 0; i < 12; i++) {
      const yy = y0 + hh * R(key, i, 0.1, 0.8) ** 1.3, xx = R(key, i + 100, x0, xe), len = R(key, i + 50, 5, 14) * u;
      fillPts(g, blot(xx, yy, len / 2, R(key, i + 150, 0.12, 0.26) * u, { amp: 0.25, seed: `${key}-g${i}`, n: 24 }));
    }
    // a line of light along the far shore
    fillPts(g, rough([[x0, y0 + 0.2 * u], [xe, y0 + 0.2 * u], [xe, y0 + 0.75 * u], [x0, y0 + 0.75 * u]], { amp: 0.25 * u, step: 1.5 * u, seed: `${key}-sh` }));
  };
  const S = wash(P, key, [x0 - 2 * u, y0 - u, xe - x0 + 4 * u, hh + 3 * u], g => {
    fillPts(g, rough([[x0, y0], [xe, y0], [xe, y1], [x0, y1]], { amp: 0.8 * u, step: 2 * u, seed: key }));
  }, { pig: mix([pig, 0.7], [deep, 0.3]), d, grade: [0.5, 1.15], mottle: 0.35, reserve: glints, reserveDry: 0.3, charge: [[deep, 0.5, 5, 5]], rimW: 0.25 });
  lay(P, S, time, { at, dur, dry: 1.4, from: 'left' });
  if (mirror) {
    const M = wash(P, `${key}-mirror`, [x0 - 2 * u, y0 - u, xe - x0 + 4 * u, hh * 0.6], g => {
      const pts = [];
      for (let x = x0; x <= xe + 1; x += 1.5 * u) pts.push([x, y0 + hh * (0.18 + 0.2 * Math.abs(fbm1(`${key}-m`, x / (18 * u))))]);
      fillPts(g, [[x0, y0 + 0.75 * u], [xe, y0 + 0.75 * u], ...pts.reverse()]);
    }, { pig: mirror, d: d * 0.7, mottle: 0.4, soft: 0.5, reserve: glints, reserveDry: 0.3, gradeX: [0.9, 0.6, 1] });
    lay(P, M, time, { at: at + dur * 0.4, dur, dry: 1.4, from: 'left' });
  }
  return S;
}

// ---------------------------------------------------------------- land

/**
 * A ridge of hills (or a far mountain range, a wood's edge, a bank): its top edge at y plus
 * fractal noise of `amp` px over waves `freq` px long, filled down to `bottom`. Laid from the
 * left by default. Returns the sprite.
 */
export function ridge(P, time, { key = 'ridge', y, amp = 40, freq = 300, bottom = null, x0 = null, x1 = null, pig = 'ultramarine', d = 1, mottle = 0.4, grade = [1, 0.75], at = 0, dur = 1, from = 'left', dry = 1.3, peaks = 0, charge = [], drybrush = 0, soft = 0, rimW = 0.3 } = {}) {
  const { W, H, u } = P, xa = x0 ?? -4 * u, xb = x1 ?? W + 4 * u, yb = bottom ?? H + 2 * u;
  const pts = [];
  for (let x = xa; x <= xb + 1; x += 1.2 * u) {
    let yy = y + fbm1(key, x / freq) * amp;
    // mountains: ridged noise (folded), so crests are sharp and valleys round
    if (peaks) yy -= (1 - Math.abs(fbm1(`${key}-pk`, (x / freq) * 1.7))) * amp * peaks;
    pts.push([x, yy]);
  }
  const top = Math.min(...pts.map(p => p[1]));
  const S = wash(P, key, [xa, top - 2 * u, xb - xa, yb - top + 4 * u], g => fillPts(g, rough([...pts, [xb, yb], [xa, yb]], { amp: 0.5 * u, step: 1.5 * u, seed: `${key}-r` })), { pig, d, mottle, grade, charge, drybrush, soft, rimW });
  lay(P, S, time, { at, dur, dry, from });
  return S;
}

/**
 * A hill or a range of them: bumps [[x, height, half-width], ...] standing on y, with a little
 * fractal noise on the crest, filled down to `bottom`. Returns {sprite, top(x)}, top(x) the
 * crest's height at x (to stand houses and trees on).
 */
export function hill(P, time, { key = 'hill', y, bumps = [], x0 = null, x1 = null, bottom = null, pig = 'sap', d = 1, mottle = 0.45, grade = [0.9, 1.1], charge = [], at = 0, dur = 1, from = 'left', dry = 1.3 } = {}) {
  const { W, H, u } = P, xa = x0 ?? -4 * u, xb = x1 ?? W + 4 * u, yb = bottom ?? H + 2 * u;
  const top = x => y - bumps.reduce((a, [bx, bh, bw]) => a + bh * Math.exp(-(((x - bx) / bw) ** 2)), 0) + fbm1(key, x / (14 * u)) * 0.8 * u;
  const pts = [];
  for (let x = xa; x <= xb + 1; x += 1.2 * u) pts.push([x, top(x)]);
  const ty = Math.min(...pts.map(p => p[1]));
  const S = wash(P, key, [xa, ty - 2 * u, xb - xa, yb - ty + 4 * u], g => fillPts(g, rough([...pts, [xb, yb], [xa, yb]], { amp: 0.4 * u, step: 1.4 * u, seed: `${key}-r` })), { pig, d, mottle, grade, charge });
  lay(P, S, time, { at, dur, dry, from });
  return { sprite: S, top };
}

/**
 * Fields in a patchwork on a slope: rows of plots between x0 and x1 from y0 down to y1 (rows
 * deeper toward the viewer), their corners off true, a hair of paper left between them, each in
 * one of `pigs`; hedges brushed along some of their edges. `ground(x)`, if given, is the top of
 * the land: plots above it are left out.
 */
export function patches(P, time, { key = 'patch', x0, x1, y0, y1, cols = 6, rows = 3, pigs = ['sap', 'gamboge', 'ochre', 'olive'], ground = null, at = 0, step = 0.12 } = {}) {
  const { u } = P;
  const ys = [];
  for (let r = 0; r <= rows; r++) ys.push(y0 + (y1 - y0) * (r / rows) ** 1.35);
  // columns of uneven width, their lines running a little askew down the slope
  const cw = [];
  for (let c = 0; c < cols; c++) cw.push(R(key, c + 2000, 0.6, 1.5));
  const cs = [0];
  cw.forEach(w => cs.push(cs[cs.length - 1] + w));
  const colX = c => x0 + ((x1 - x0) * cs[c]) / cs[cols];
  const corner = (c, r) => [colX(c) + (c > 0 && c < cols ? (R(key, c * 31 + r, -0.3, 0.3) + (r / rows - 0.5) * R(key, c + 3000, -0.8, 0.8)) * (x1 - x0) / cols : 0), ys[r] + (r > 0 && r < rows ? R(key, c * 17 + r + 400, -0.25, 0.25) * (ys[1] - ys[0]) : 0)];
  const plots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const q = [corner(c, r), corner(c + 1, r), corner(c + 1, r + 1), corner(c, r + 1)];
    if (ground && q.some(([px, py]) => py < ground(px) + 0.5 * u)) continue;
    plots.push({ q, r, c, pig: pigs[Math.floor(R(key, r * 13 + c + 800, 0, pigs.length - 1e-6))] });
  }
  const gap = 0.25 * u;
  plots.forEach((pl, i) => {
    const cx = pl.q.reduce((a, p) => a + p[0], 0) / 4, cy = pl.q.reduce((a, p) => a + p[1], 0) / 4;
    const shrunk = pl.q.map(([px, py]) => [px + Math.sign(cx - px) * gap, py + Math.sign(cy - py) * gap]);
    const xs = pl.q.map(p => p[0]), yy = pl.q.map(p => p[1]);
    const S = wash(P, `${key}-${i}`, [Math.min(...xs) - u, Math.min(...yy) - u, Math.max(...xs) - Math.min(...xs) + 2 * u, Math.max(...yy) - Math.min(...yy) + 2 * u], g => fillPts(g, rough(shrunk, { amp: 0.25 * u, step: u, seed: `${key}-p${i}` })), { pig: pl.pig, d: R(key, i + 900, 0.55, 0.9), mottle: 0.5, rimW: 0.2, drybrush: R(key, i + 950) < 0.3 ? 0.12 : 0 });
    lay(P, S, time, { at: at + (pl.r * cols + pl.c) * step * 0.5, dur: 0.4, dry: 1, from: 'left' });
  });
  const Hd = wash(P, `${key}-hedge`, [x0 - 2 * u, y0 - 2 * u, x1 - x0 + 4 * u, y1 - y0 + 4 * u], g => {
    plots.forEach((pl, i) => {
      if (R(key, i + 1200) > 0.55) return;
      const [a, b] = [pl.q[3], pl.q[2]];
      strokePts(g, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.2 * u], b], { w: Math.max(1.5, 0.45 * u), seed: `${key}-h${i}`, tip0: 0.1, tip1: 0.1, wobble: 0.6 });
    });
  }, { pig: mix(['olive', 0.6], ['indigo', 0.4]), d: 1.3, mottle: 0.3, rimW: 0.08, drybrush: 0.15 });
  lay(P, Hd, time, { at: at + plots.length * step * 0.5, dur: 0.6, dry: 0.5, from: 'left', wet: false });
}

/** A field or meadow: a band from y0 to y1 between x0 and x1 with a ragged top. */
export function field(P, time, { key = 'field', y0, y1 = null, x0 = null, x1 = null, pig = 'sap', d = 1, grade = [0.8, 1.2], at = 0, dur = 0.9, from = 'left', amp = 1, charge = [], drybrush = 0 } = {}) {
  return ridge(P, time, { key, y: y0, amp: amp * P.u, freq: 40 * P.u, bottom: y1 ?? P.H + 2 * P.u, x0, x1, pig, d, grade, at, dur, from, charge, drybrush });
}

// clumps of leaves of a tree's crown: [cx, cy, r]
function clumps(key, kind, x, y, s) {
  const out = [];
  if (kind === 'poplar') {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      out.push([x + R(key, i, -0.035, 0.035) * s, y - s * (0.22 + t * 0.7), s * (0.115 - t * 0.045) * R(key, i + 20, 0.9, 1.15)]);
    }
  } else if (kind === 'bush') {
    for (let i = 0; i < 6; i++) out.push([x + (i / 5 - 0.5) * s * 0.7 + R(key, i, -0.04, 0.04) * s, y - s * R(key, i + 9, 0.14, 0.26), s * R(key, i + 18, 0.12, 0.18)]);
  } else {
    const cy = y - s * 0.62;
    out.push([x, cy, s * 0.17]);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (0.95 + (i / 7) * 1.1) + R(key, i, -0.2, 0.2), rr = s * R(key, i + 9, 0.17, 0.23);
      out.push([x + Math.cos(a) * rr * 1.15, cy + Math.sin(a) * rr * 0.9 + s * 0.04, s * R(key, i + 18, 0.11, 0.155)]);
    }
  }
  return out;
}

/**
 * A tree at (x = foot, y = ground) h px tall. kind: 'round' (a broadleaf), 'poplar' (tall and
 * narrow), 'fir' (tiered) or 'bush'. Painted as a watercolourist paints one: the crown first, a
 * light wash dabbed on with the side of the brush so leaves break its edge, holes of sky left in
 * it and other greens dropped in wet; the trunk and branches into the crown; then mid greens
 * dabbed on the shaded side (lower right) and darks low in the crown, bleeding a little; last
 * the tree's shadow on the ground. flat: a fir in one colour (a silhouette against the light).
 */
export function tree(P, time, x, y, h, { key = 'tree', kind = 'round', pig = 'sap', light = 'gamboge', shade = 'olive', dark = 'indigo', trunk = 'umber', at = 0, d = 1.1, shadow = true, flat = false } = {}) {
  const { u } = P, s = h;
  const box = [x - s * 0.8, y - s * 1.15, s * 1.6, s * 1.25];
  if (kind === 'fir') return fir(P, time, x, y, s, { key, pig, dark, trunk, at, d, shadow, box, flat });
  const C = clumps(key, kind, x, y, s);
  const masses = (sc = 1) => C.map(([cx, cy, r], i) => blot(cx, cy, r * sc, r * sc * 0.9, { amp: 0.25, lobes: 5, seed: `${key}-k${i}`, n: 40 }));
  // dabs of the brush: small leaf-shaped prints at random places in the clumps, kept where
  // weight(dx, dy) (offset from the clump's middle in radii) says so
  const dabs = (sk, n, size, weight = () => 1, spread = 1.05) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const [cx, cy, r] = C[Math.floor(R(sk, i, 0, C.length - 1e-6))];
      const a = R(sk, i + 1000, 0, Math.PI * 2), rr = Math.sqrt(R(sk, i + 2000)) * r * spread;
      const dx = Math.cos(a) * rr, dy = Math.sin(a) * rr;
      if (R(sk, i + 3000) > weight(dx / r, dy / r)) continue;
      const r1 = s * size * R(sk, i + 4000, 0.6, 1.3), rot = R(sk, i + 5000, -0.9, 0.9);
      const pts = blot(0, 0, r1, r1 * 0.55, { amp: 0.3, seed: `${sk}-${i}`, n: 16 });
      out.push(pts.map(([px, py]) => [cx + dx + px * Math.cos(rot) - py * Math.sin(rot), cy + dy + px * Math.sin(rot) + py * Math.cos(rot)]));
    }
    return out;
  };
  const L = wash(P, `${key}-L`, box, g => {
    fillPts(g, [...masses(0.86), ...dabs(`${key}-dl`, 140, 0.045, () => 1, 1.12)]);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (kind === 'round' ? 3 : 1); i++) {
      const [cx, cy, r] = C[1 + Math.floor(R(key, i + 70, 0, C.length - 1.001))];
      fillPts(g, blot(cx + R(key, i + 80, -0.6, 0.6) * r, cy - R(key, i + 90, 0.2, 0.7) * r, s * R(key, i + 95, 0.014, 0.022), s * 0.011, { amp: 0.45, seed: `${key}-h${i}`, n: 14 }));
    }
  }, { pig: mix([light, 0.48], [pig, 0.52]), d: d * 0.92, mottle: 0.52, charge: [[pig, 0.6, 5, (s * 0.08) / u], [light, 0.55, 4, (s * 0.08) / u]], rimW: 0.18 });
  const Sun = wash(P, `${key}-Sun`, box, g => fillPts(g, dabs(`${key}-ds`, 130, 0.036, (dx, dy) => clamp(0.18 - (dx + dy) * 0.85), 0.96)), { pig: mix([light, 0.78], ['ochre', 0.22]), d: d * 0.58, mottle: 0.42, rimW: 0.12 });
  const M = wash(P, `${key}-M`, box, g => fillPts(g, dabs(`${key}-dm`, 320, 0.035, (dx, dy) => clamp(0.25 + (dx + dy) * 0.7), 0.95)), { pig: mix([pig, 0.58], [shade, 0.42]), d: d * 1.12, mottle: 0.45, rimW: 0.14, charge: [[shade, 0.52, 4, (s * 0.06) / u]] });
  const D = wash(P, `${key}-D`, box, g => fillPts(g, dabs(`${key}-dd`, 260, 0.028, (dx, dy) => clamp((dy - 0.05) * 1.35 + dx * 0.38), 0.85)), { pig: mix([dark, 0.62], [shade, 0.38]), d: d * 1.42, mottle: 0.35, rimW: 0.1 });
  const T = kind === 'bush' ? null : wash(P, `${key}-T`, box, g => {
    const top = y - s * (kind === 'poplar' ? 0.32 : 0.48), lean = R(key, 1, -0.3, 0.3) * u;
    strokePts(g, [[x - lean, y + 0.3 * u], [x - lean * 0.3, y - s * 0.2], [x + lean, top]], { w: Math.max(2.5, s * 0.05), seed: `${key}-t`, tip0: 0.001, tip1: 0.7, wobble: 0.3 });
    if (kind === 'round') C.slice(1).forEach(([cx, cy, r], i) => {
      if (i % 2 || cy < y - s * 0.7) return;
      const by = y - s * (0.28 + R(key, i + 40, 0, 0.1));
      const ex = x + (cx - x) * 0.6, ey = by + (cy - by) * 0.6;
      strokePts(g, [[x + lean * 0.2, by], [(x + ex) / 2, (by + ey) / 2 + s * 0.02], [ex, ey]], { w: Math.max(1.2, s * 0.018), seed: `${key}-b${i}`, tip0: 0.001, tip1: 0.9, wobble: 0.3 });
    });
  }, { pig: trunk, d: 1.4, mottle: 0.3, rimW: 0.1 });
  const pl = prog(time, at, 0.25);
  if (pl > 0) lift(P, masses(0.9), { k: 0.7 * pl, soft: 0.8 * u });
  if (shadow) shadowOf(P, time, x, y, s, key, at + 0.9);
  lay(P, L, time, { at: at + 0.05, dur: 0.5, dry: 0.9, from: [x - s * 0.15, y - s * 0.75] });
  lay(P, Sun, time, { at: at + 0.22, dur: 0.4, dry: 0.8, from: 'left' });
  if (T) lay(P, T, time, { at: at + 0.35, dur: 0.3, dry: 0.5, from: 'bottom', wet: false });
  lay(P, M, time, { at: at + 0.45, dur: 0.4, dry: 0.7, from: 'right' });
  lay(P, D, time, { at: at + 0.7, dur: 0.35, dry: 0.5, from: 'left' });
}

// a tree's shadow on the grass, cast away from the light (upper left)
function shadowOf(P, time, x, y, s, key, at) {
  const S = wash(P, `${key}-sh`, [x - s * 0.3, y - s * 0.12, s * 1.1, s * 0.25], g => fillPts(g, blot(x + s * 0.3, y + s * 0.01, s * 0.42, s * 0.045, { amp: 0.2, seed: `${key}-sh`, n: 40 })), { pig: mix(['ultramarine', 0.55], ['sap', 0.45]), d: 0.45, mottle: 0.45, rimW: 0.2, gradeX: [1, 0.35] });
  lay(P, S, time, { at, dur: 0.4, dry: 0.7, from: 'left' });
}

// a fir: tiers of boughs, each a stroke from the stem drooping outward; the light wash over
// all of them, a dark one over the boughs on the side away from the light and under each tier
function fir(P, time, x, y, s, { key, pig, dark, trunk, at, d, shadow, box, flat }) {
  const { u } = P, n = 7;
  const boughs = sel => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), ty = y - s * (1 - t * 0.83), th = s * (0.13 + t * 0.05), hw = s * (0.05 + t * 0.26);
      for (const side of [-1, 1]) {
        const m = 5 + Math.round(t * 5);
        for (let j = 0; j < m; j++) {
          const f = m > 1 ? j / (m - 1) : 1, k = `${key}-${i}-${side}-${j}`;
          if (!sel(side, f, t, k)) continue;
          const y0 = ty + f * th * 0.55, len = hw * (0.5 + 0.5 * f) * R(k, 1, 0.82, 1.12);
          out.push([[x + side * s * 0.008, y0], [x + side * len * 0.55, y0 + th * 0.12], [x + side * len, y0 + th * (0.3 + 0.25 * f) * R(k, 2, 0.8, 1.2)], { w: s * (0.022 + 0.022 * t) * R(k, 3, 0.8, 1.2), k }]);
        }
      }
    }
    return out;
  };
  const draw = (g, list, wk = 1) => list.forEach(([a, b, c, o]) => strokePts(g, [a, b, c], { w: o.w * wk, seed: o.k, tip0: 0.3, tip1: 0.85, wobble: 0.4 }));
  const mass = () => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), ty = y - s * (1 - t * 0.83), th = s * (0.13 + t * 0.05), hw = s * (0.05 + t * 0.26);
      out.push(rough([[x, ty], [x + hw * 0.7, ty + th * 0.75], [x - hw * 0.7, ty + th * 0.75]], { amp: 0.3 * u, step: 0.8 * u, seed: `${key}-ms${i}` }));
    }
    return out;
  };
  const L = wash(P, `${key}-L`, box, g => { fillPts(g, mass()); draw(g, boughs(() => true), 1.3); }, { pig: flat ? pig : mix([pig, 0.45], ['sap', 0.4], ['gamboge', 0.15]), d: d * (flat ? 0.9 : 0.6), mottle: 0.45, charge: [['sap', 0.5, 4, (s * 0.05) / u], ['gamboge', 0.35, 2, (s * 0.04) / u]], rimW: 0.15 });
  const D = wash(P, `${key}-D`, box, g => draw(g, boughs((side, f, t, k) => side > 0 ? R(k, 7) < 0.92 : f > 0.4 && R(k, 7) < 0.75), 1.05), { pig: mix([dark, 0.55], [pig, 0.45]), d: d * 1.2, mottle: 0.4, rimW: 0.12 });
  const T = wash(P, `${key}-T`, box, g => strokePts(g, [[x, y + 0.3 * u], [x, y - s * 0.12]], { w: Math.max(2, s * 0.045), seed: `${key}-t`, tip0: 0.001, tip1: 0.5 }), { pig: trunk, d: 1.6, mottle: 0.2, rimW: 0.1 });
  const pl = prog(time, at, 0.25);
  if (pl > 0) lift(P, [[x, y - s * 1.02], [x + s * 0.3, y - s * 0.1], [x - s * 0.3, y - s * 0.1]], { k: 0.6 * pl, soft: 1.2 * u });
  if (shadow) shadowOf(P, time, x, y, s * 0.8, key, at + 0.8);
  lay(P, T, time, { at, dur: 0.2, dry: 0.4, from: 'bottom', wet: false });
  lay(P, L, time, { at: at + 0.05, dur: 0.5, dry: 0.9, from: 'top' });
  lay(P, D, time, { at: at + 0.45, dur: 0.45, dry: 0.7, from: 'top' });
}

/**
 * A house seen from the front at (x = left, y = ground), w × h for the wall, with a pitched
 * roof, a door and windows painted as dark dabs, the shaded side glazed over. church: a tower
 * with a spire instead of a roof ridge.
 */
export function house(P, time, x, y, w, h, { key = 'house', wall = 'ochre', roof = 'sienna', at = 0, church = false, d = 0.8 } = {}) {
  const { u } = P, rh = church ? h * 0.9 : h * 0.55;
  // Include the tip of a tall steeple and the wet contact shadow at the foot.
  const extent = (church ? 1.9 * h + 1.1 * rh : h + rh) + u;
  const box = [x - w * 0.2, y - extent, w * 1.6, extent + u + h * 0.25];
  const Wl = wash(P, `${key}-w`, box, g => {
    fillPts(g, rough([[x, y], [x, y - h], [x + w, y - h], [x + w, y]], { amp: 0.2 * u, step: u, seed: `${key}-w` }));
    if (church) fillPts(g, rough([[x + w * 0.3, y - h], [x + w * 0.3, y - h * 1.9], [x + w * 0.7, y - h * 1.9], [x + w * 0.7, y - h]], { amp: 0.2 * u, step: u, seed: `${key}-tw` }));
  }, { pig: wall, d, mottle: 0.35 });
  const Rf = wash(P, `${key}-r`, box, g => {
    if (church) {
      fillPts(g, rough([[x - w * 0.06, y - h], [x + w * 0.5, y - h - rh * 0.55], [x + w * 1.06, y - h]], { amp: 0.25 * u, step: u, seed: `${key}-rf` }));
      fillPts(g, rough([[x + w * 0.26, y - h * 1.9], [x + w * 0.5, y - h * 1.9 - rh * 1.1], [x + w * 0.74, y - h * 1.9]], { amp: 0.2 * u, step: u, seed: `${key}-sp` }));
    } else fillPts(g, rough([[x - w * 0.08, y - h], [x + w * 0.22, y - h - rh], [x + w * 0.78, y - h - rh], [x + w * 1.08, y - h]], { amp: 0.25 * u, step: u, seed: `${key}-rf` }));
  }, { pig: roof, d: d * 1.5, mottle: 0.4 });
  const Dk = wash(P, `${key}-d`, box, g => {
    const n = Math.max(1, Math.round(w / (h * 0.55)));
    for (let i = 0; i < n; i++) {
      const wx = x + (w * (i + 0.5)) / n;
      if (i === Math.floor(n / 2) && !church) fillPts(g, rough([[wx - w * 0.07, y], [wx - w * 0.07, y - h * 0.45], [wx + w * 0.07, y - h * 0.45], [wx + w * 0.07, y]], { amp: 0.1 * u, step: 0.6 * u, seed: `${key}-dr` }));
      else fillPts(g, rough([[wx - w * 0.06, y - h * 0.42], [wx - w * 0.06, y - h * 0.72], [wx + w * 0.06, y - h * 0.72], [wx + w * 0.06, y - h * 0.42]], { amp: 0.1 * u, step: 0.6 * u, seed: `${key}-wn${i}` }));
    }
    if (church) fillPts(g, blot(x + w * 0.5, y - h * 1.55, w * 0.07, w * 0.09, { amp: 0.1, seed: `${key}-cw` }));
    // A cold line under the eaves and one broken shadow across the ground.
    strokePts(g, [[x - w * 0.04, y - h], [x + w * 0.64, y - h * 0.91], [x + w, y - h]],
      { w: h * 0.122, seed: key + '-eaves', tip0: 0.2, tip1: 0.75 });
    fillPts(g, rough([[x, y], [x + w, y - h * 0.055], [x + w * 1.31, y + h * 0.085],
      [x + 0.47 * w, y + h * 0.155]], { amp: u * 0.12, step: u * 0.6, seed: key + '-foot' }));
    // the shaded side
    fillPts(g, rough([[x + w * 0.82, y], [x + w * 0.82, y - h], [x + w, y - h], [x + w, y]], { amp: 0.15 * u, step: u, seed: `${key}-sh` }));
  }, { pig: 'payne', d: 0.9, mottle: 0.3 });
  // the painter works round the house: the land behind is kept off the paper there
  const pl = prog(time, at, 0.25);
  if (pl > 0) {
    lift(P, rough([[x, y], [x, y - h], [x + w * 0.22, y - h - rh * 0.9], [x + w * 0.78, y - h - rh * 0.9], [x + w, y - h], [x + w, y]], { amp: 0.2 * u, step: u, seed: `${key}-rv` }), { k: 0.75 * pl, soft: 0.3 * u });
    if (church) lift(P, [[x + w * 0.3, y - h], [x + w * 0.3, y - h * 1.9], [x + w * 0.5, y - h * 1.9 - rh * 1.1], [x + w * 0.7, y - h * 1.9], [x + w * 0.7, y - h]], { k: 0.75 * pl, soft: 0.3 * u });
  }
  lay(P, Wl, time, { at, dur: 0.4, dry: 0.8, from: 'bottom' });
  lay(P, Rf, time, { at: at + 0.25, dur: 0.35, dry: 0.8, from: 'left' });
  lay(P, Dk, time, { at: at + 0.55, dur: 0.3, dry: 0.5, from: 'left', wet: false });
}

/** A path winding toward the viewer: a ribbon along pts, `w0` px wide far away and `w1` near. */
export function path(P, time, pts0, { key = 'path', w0 = 4, w1 = 40, pig = 'ochre', d = 0.9, at = 0, dur = 1.2, from = 'bottom' } = {}) {
  const pts = smooth(pts0, 12);
  key = `${key}|${pts0.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(';')}`;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const box = [Math.min(...xs) - w1, Math.min(...ys) - w1, Math.max(...xs) - Math.min(...xs) + w1 * 2, Math.max(...ys) - Math.min(...ys) + w1 * 2];
  const S = wash(P, key, box, g => {
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = i / (pts.length - 1);
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, hw = (w0 + (w1 - w0) * t) / 2;
      left.push([pts[i][0] - (dy / len) * hw, pts[i][1] + (dx / len) * hw]);
      right.push([pts[i][0] + (dy / len) * hw, pts[i][1] - (dx / len) * hw]);
    }
    fillPts(g, rough([...left, ...right.reverse()], { amp: 0.35 * P.u, step: P.u, seed: key }));
  }, { pig, d, mottle: 0.45, charge: [['sienna', 0.4, 4, 3]], drybrush: 0.12, rimW: 0.25 });
  lay(P, S, time, { at, dur, dry: 1, from });
  return S;
}

/** A smooth curve through points (Catmull-Rom), k points per span. */
export function smooth(pts, k = 10) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Grass: n blades as quick strokes standing on y between x0 and x1, up to `h` px tall, in clumps. */
export function grass(P, time, { key = 'grass', x0, x1, y, h = 30, n = 40, pig = 'olive', d = 1.6, at = 0, dur = 0.6 } = {}) {
  const { u } = P;
  const blades = (from, step) => g => {
    for (let i = from; i < n; i += step) {
      const cx = R(key, Math.floor(i / 5), x0, x1), bx = cx + R(key, i + 900, -1.5, 1.5) * u, bh = h * R(key, i + 300, 0.3, 1) * (i % 5 === 0 ? 1.2 : 0.8);
      const lean = R(key, i + 600, -0.5, 0.5) * bh + (bx - cx) * 0.6;
      strokePts(g, [[bx, y + 0.2 * u], [bx + lean * 0.35, y - bh * 0.55], [bx + lean, y - bh]], { w: Math.max(1.4, 0.42 * u * R(key, i + 1200, 0.7, 1.3)), seed: `${key}${i}`, tip0: 0.001, tip1: 0.9 });
    }
  };
  const box = [x0 - h, y - h * 1.4, x1 - x0 + h * 2, h * 1.7];
  const A = wash(P, `${key}-a`, box, blades(0, 2), { pig: mix([pig, 0.6], ['sap', 0.4]), d: d * 0.8, mottle: 0.3, rimW: 0.08 });
  const B = wash(P, `${key}-b`, box, blades(1, 2), { pig: mix([pig, 0.5], ['indigo', 0.5]), d, mottle: 0.3, rimW: 0.08 });
  lay(P, A, time, { at, dur, dry: 0.6, from: 'left', wet: false });
  lay(P, B, time, { at: at + dur * 0.4, dur, dry: 0.6, from: 'right', wet: false });
}

/**
 * Wild flowers in the grass between x0 and x1, y0 and y1 (smaller toward y0, the back): dabs
 * of colour on stalks, from `pigs`, sized by `scale`, and some left as paper (daisies) with a dot of gamboge.
 */
export function flowers(P, time, { key = 'fl', x0, x1, y0, y1, n = 30, scale = 1, pigs = ['crimson', 'vermilion', 'violet'], at = 0, dur = 0.8 } = {}) {
  const u = P.u * scale;
  const spot = i => {
    const t = R(key, i + 40) ** 0.7, fx = R(key, i, x0, x1), fy = y0 + (y1 - y0) * t, r = (0.35 + 0.75 * t) * u * R(key, i + 80, 0.8, 1.2);
    return [fx, fy, r];
  };
  const box = [x0 - 3 * u, y0 - 4 * u, x1 - x0 + 6 * u, y1 - y0 + 10 * u];
  const St = wash(P, `${key}-st`, box, g => {
    for (let i = 0; i < n; i++) { const [fx, fy, r] = spot(i); strokePts(g, [[fx, fy + r * 4], [fx + r * 0.3, fy + r * 2], [fx, fy]], { w: Math.max(1.2, r * 0.3), seed: `${key}-s${i}`, tip0: 0.001, tip1: 0.6 }); }
  }, { pig: 'olive', d: 1.2, mottle: 0.2, rimW: 0.08 });
  lay(P, St, time, { at, dur, dry: 0.5, from: 'left', wet: false });
  // the painter keeps the grass off where the heads go, so their colours stay clean
  const tt = prog(time, at + 0.2, 0.3);
  if (tt > 0) for (let i = 0; i < n; i++) { const [fx, fy, r] = spot(i); lift(P, blot(fx, fy - r * 0.3, r * 0.8, r * 0.62, { amp: 0.35, lobes: 5, seed: `${key}-d${i}`, n: 20 }), { k: (i % (pigs.length + 1) === pigs.length ? 0.85 : 0.7) * tt }); }
  pigs.forEach((pg, j) => {
    const S = wash(P, `${key}-${j}`, box, g => {
      for (let i = j; i < n; i += pigs.length + 1) {
        const [fx, fy, r] = spot(i);
        for (let q = 0; q < 4; q++) fillPts(g, blot(fx + Math.cos(q * 1.7) * r * 0.45, fy - r * 0.3 + Math.sin(q * 1.7) * r * 0.3, r * 0.55, r * 0.42, { amp: 0.3, seed: `${key}-p${i}-${q}`, n: 14 }));
      }
    }, { pig: pg, d: 1.5, mottle: 0.4, rimW: 0.1, charge: [[pg, 0.8, 6, 0.6]] });
    lay(P, S, time, { at: at + 0.3 + j * 0.15, dur, dry: 0.6, from: 'left' });
  });
  // daisies: the paper itself, with a yellow eye
  const Y = wash(P, `${key}-eye`, box, g => {
    for (let i = pigs.length; i < n; i += pigs.length + 1) { const [fx, fy, r] = spot(i); fillPts(g, blot(fx, fy - r * 0.3, r * 0.3, r * 0.26, { amp: 0.2, seed: `${key}-e${i}`, n: 12 })); }
  }, { pig: 'gamboge', d: 1.6, mottle: 0.2, rimW: 0.08 });
  lay(P, Y, time, { at: at + 0.6, dur: 0.3, dry: 0.4, from: 'left', wet: false });
}

/** Birds far off: a few flicks of the brush around (x, y). */
export function birds(P, time, x, y, { key = 'birds', n = 4, s = 14, pig = 'payne', at = 0 } = {}) {
  const S = wash(P, key, [x - s * 6, y - s * 4, s * 12, s * 8], g => {
    for (let i = 0; i < n; i++) {
      const bx = x + R(key, i, -4, 4) * s, by = y + R(key, i + 9, -2.5, 2.5) * s, k = R(key, i + 20, 0.6, 1.1) * s;
      strokePts(g, [[bx - k, by - k * 0.3], [bx - k * 0.4, by - k * 0.45], [bx, by]], { w: Math.max(1.5, k * 0.16), seed: `${key}a${i}`, taper: 0.2 });
      strokePts(g, [[bx, by], [bx + k * 0.45, by - k * 0.5], [bx + k * 1.05, by - k * 0.25]], { w: Math.max(1.5, k * 0.16), seed: `${key}b${i}`, taper: 0.2 });
    }
  }, { pig, d: 1.6, mottle: 0.2 });
  lay(P, S, time, { at, dur: 0.4, dry: 0.4, from: 'left', wet: false });
}

/**
 * A walking figure with a brimmed hat. The planted foot stays level while the trailing
 * heel rises. h is the figure's height and (x, y) the ground under the hips.
 */
export function walker(P, time, x, y, h, { dir = 1, coat = 'crimson', seed = 'wk' } = {}) {
  const g = P.dry, s = h / 100, ph = time * 2.1 + R(seed, 1, 0, 6);
  const stride = Math.sin(ph * Math.PI), swing = Math.cos(ph * Math.PI);
  const col = (pig, d) => `rgb(${(PIG[pig] || PIG.indigo).k.map(v => Math.round(Math.min(255, (v * d * 255) / AMAX))).join(',')})`;
  g.save(); g.translate(x, y); g.scale(dir * s, s);
  const mark = (pig, d, cx, cy, rx, ry) => {
    g.fillStyle = col(pig, d);
    fillPts(g, blot(cx, cy, rx, ry, { amp: 0.095, seed: seed + pig, n: 17 }));
  };
  const brush = (pig, d, w, pts) => {
    g.fillStyle = col(pig, d);
    strokePts(g, pts, { w, seed, taper: 0.13, wobble: 0.025 });
  };
  mark('indigo', 0.36, -14, 0, 32, 3);
  const bob = 2.6 * stride ** 2;
  for (const side of [-1, 1]) {
    const heel = -2 - 6 * Math.max(0, side * swing);
    const step = 12 * stride * side;
    brush('indigo', side > 0 ? 1.95 : 1.25, 7, [[-3, -44 + bob], [step * 0.56 + 4, -23], [step, heel]]);
    brush('sepia', 1.8, 4, [[step - 2, heel], [step + 9, heel + 1]]);
  }
  g.translate(0, bob);
  mark('sienna', 1.6, 5, -85, 7, 9);
  brush(coat, 1.95, 21, [[4, -80], [0, -62], [-5, -37]]);
  brush(coat, 1.5, 10, [[4, -69], [5, -50], [10, -38]]);
  mark('indigo', 1.7, -11, -64, 8, 14);
  brush('ochre', 2, 4, [[-15, -72], [-6, -75], [0, -68]]);
  brush(coat, 1.25, 7, [[2, -74], [4 - 8 * stride, -57], [12 - 10 * stride, -48]]);
  mark('ochre', 2.3, 4, -95, 9, 5);
  mark('sepia', 1.85, 5, -91, 14, 1.8);
  g.restore();
}
