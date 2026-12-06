/**
 * impasto motifs: what is painted, and how a painter with a loaded brush would paint it.
 *
 * Two kinds of builder:
 * - study builders (`sky`, `clouds`, `sun`, `sea`, `ridge`, `field`, `house`, `town`, `tree`,
 *   `quay`, `lighthouse`, `frame`, `miniature`) draw value-planned shapes into a Study, each
 *   tagged with how it is to be painted (stroke direction, brush, size, thickness), and
 *   study.js turns them into strokes coarse to fine;
 * - stroke builders (`glints`, `ripples`, `boat`, `sailboat`, `figure`, `gulls`, `smoke`,
 *   `grass`) lay strokes directly, every frame, for things that move: their strokes come from
 *   fixed seeds and only move with the thing, so the paint never boils.
 *
 * The still life of `blocks/alla-prima.html` (table, napkin, jug, fruit) is built in the block.
 *
 * Light: one sun or lamp per picture. Lit planes are warm and thick, shadow planes cool and
 * thin; every solid has a lit side and a shaded side (`lit: -1` lit from the left, 1 from the
 * right). Sizes are in px of the plate unless the name says vmin (`u`).
 */
import { BRUSH, KNIFE, DAB, RIGGER, rng, paint, css, mixc, tone, along } from './oil.js';

const TAU = Math.PI * 2;
const grad = (g, x0, y0, x1, y1, stops) => {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [k, c] of stops) gr.addColorStop(k, css(c));
  return gr;
};
const rgba = (c, a) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
/** Smooth 1D value noise in -1..1 from a seeded table. */
export function noise1(seed) {
  const R = rng(seed), T = Array.from({ length: 256 }, () => R() * 2 - 1);
  return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return T[i & 255] * (1 - s) + T[(i + 1) & 255] * s; };
}

// ---------------------------------------------------------------- sky and light

/**
 * A sky over the box (x, y, w, h): `stops` [[0..1, colour], ...] from top to bottom, painted in
 * long horizontal strokes (or `dir`), the block-in thin and the lights thicker.
 */
export function sky(st, { x = 0, y = 0, w, h, stops, dir = 'h', max = 5, len = 1.7, at, dur } = {}) {
  return st.shape(g => g.rect(x - 2, y - 2, w + 4, h + 4), g => grad(g, 0, y, 0, y + h, stops), { dir, max, len, aj: 0.12, bend: 0.35, pick: 0.65, thick: 0.85, at, dur });
}

/**
 * Clouds as a painter lays them: a lit crown toward the sun, a cool shaded belly, ragged
 * edges that drag into the sky (spill). list: [{x, y, w, h, seed}] (centre, half sizes);
 * lit / shade: colours; sun: [x, y] where the light comes from.
 */
export function clouds(st, list, { lit, shade, mid = null, sun = null, max = 2.4, thick = 1.1 } = {}) {
  for (const [i, c] of list.entries()) {
    const R = rng(`${c.seed ?? 'cl'}${i}`);
    const lobes = Array.from({ length: c.lobes ?? 5 }, (_, k) => {
      const f = k / Math.max(1, (c.lobes ?? 5) - 1);
      return [c.x + (f - 0.5) * c.w * 1.6 + (R() - 0.5) * c.w * 0.2, c.y - Math.sin(f * Math.PI) * c.h * (0.5 + R() * 0.4), c.w * (0.28 + R() * 0.18), c.h * (0.55 + R() * 0.35)];
    });
    const path = g => {
      for (const [lx, ly, rw, rh] of lobes) { g.moveTo(lx + rw, ly); g.ellipse(lx, ly, rw, rh, 0, 0, TAU); }
      g.moveTo(c.x + c.w, c.y); g.ellipse(c.x, c.y + c.h * 0.2, c.w, c.h * 0.55, 0, 0, TAU);
    };
    const sx = sun ? sun[0] : c.x, sy = sun ? sun[1] : c.y - c.h * 2;
    const dx = sx - c.x, dy = sy - c.y, dl = Math.hypot(dx, dy) || 1;
    st.shape(path, g => grad(g, c.x + (dx / dl) * c.w, c.y + (dy / dl) * c.h * 1.5, c.x - (dx / dl) * c.w * 0.6, c.y - (dy / dl) * c.h * 0.8, [[0, lit], [0.45, mid || mixc(lit, shade, 0.5)], [1, shade]]),
      { dir: 'h', max, len: 1.5, aj: 0.3, spill: 1, lights: 0.7, thick, pick: 0.7, bend: 0.5 });
  }
}

/**
 * The sun (or moon) low in the sky: its glow is tinted into what is already in the study (the
 * sky, so call it right after), fading over `reach` radii; the disk is laid in a few loaded
 * horizontal strokes of the lightest paint, the thickest on the canvas.
 */
export function sun(st, x, y, r, { core, glow = null, reach = 7, thick = 2.4, strength = 1 } = {}) {
  if (glow) st.tint(g => g.rect(x - r * reach, y - r * reach, r * reach * 2, r * reach * 2), g => {
    const gr = g.createRadialGradient(x, y, r * 0.6, x, y, r * reach);
    gr.addColorStop(0, rgba(glow, 0.9 * strength)); gr.addColorStop(0.18, rgba(glow, 0.62 * strength)); gr.addColorStop(0.5, rgba(glow, 0.22 * strength)); gr.addColorStop(1, rgba(glow, 0));
    return gr;
  });
  return st.shape(g => g.arc(x, y, r, 0, TAU), css(core), { dir: 'h', max: Math.max(0.5, (r / st.u) * 0.42), len: 1.2, thick, lights: 1, gloss: 0.85, pick: 0.2 });
}

// ---------------------------------------------------------------- water

/**
 * The sea from (x, y) w wide and h deep: far colour at the horizon, near colour at the bottom,
 * in long horizontal strokes, shorter toward the horizon; a band of light under the sun
 * (glow: {x, w, col}) painted into it.
 */
export function sea(st, { x = 0, y, w, h, far, near, glow = null, max = 3.2 } = {}) {
  const k = st.shape(g => g.rect(x - 2, y, w + 4, h + 2), g => grad(g, 0, y, 0, y + h, [[0, far], [0.35, mixc(far, near, 0.55)], [1, near]]), { dir: 'h', max, len: 2.2, aj: 0.06, pick: 0.6, lights: 0.25, bend: 0.15 });
  // the sun's road: an ellipse under the horizon, its gradient stretched with it
  if (glow) st.tint(g => { g.translate(glow.x, y); g.scale(1, (h / glow.w) * 0.9); g.moveTo(glow.w, 0); g.arc(0, 0, glow.w, 0, Math.PI); g.closePath(); },
    g => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, glow.w); gr.addColorStop(0, rgba(glow.col, 0.95)); gr.addColorStop(0.3, rgba(glow.col, 0.55)); gr.addColorStop(1, rgba(glow.col, 0)); return gr; });
  return k;
}

/**
 * Light on moving water: thick dabs of light paint in a column (x ± w at y0 widening to y1),
 * each one there for a moment and gone, as the swell turns them to the sun (12 changes a
 * second at most). Laid from `at`.
 */
export function glints(S, time, { x, y0, y1, w0, w1, col, col2 = null, n = 60, at = 0, seed = 'gl', size = 1, u = 10.8 } = {}) {
  const R = rng(seed);
  const step = Math.floor(time * 6);
  for (let i = 0; i < n; i++) {
    const f = Math.pow(R(), 1.6), y = y0 + (y1 - y0) * f, hw = w0 + (w1 - w0) * f;
    const px = x + (R() * 2 - 1) * hw * (0.4 + R() * 0.6);
    const ph = R() * 997, life = 2 + Math.floor(R() * 3);
    const t0 = at + f * 0.6 + R() * 0.3;
    const r = [R(), R(), R(), R(), R(), R(), R()];
    const on = (Math.floor(step / life + ph) % 3) !== 0;
    if (!on || time < t0) continue;
    const s = (0.3 + f * 0.9) * size * u;
    S.push({ x: px + Math.sin(time * 0.6 + ph) * s * 0.5, y, ang: (r[0] - 0.5) * 0.08, len: s * (1.4 + r[1] * 3.4), wid: s * (0.3 + r[2] * 0.28), c: mixc(col, col2 || col, r[3]), c2: col, type: r[4] < 0.12 ? DAB : BRUSH, hgt: 1.8 + r[5] * 1.2, gloss: 1, pick: 0.25, seed: r[6] * 1000, t0, dur: 0.08, load: 1.05, taper: 0.3 });
  }
  return S;
}

/** Ripples: short horizontal strokes of a lighter or darker tone drifting slowly across water. */
export function ripples(S, time, { x0, x1, y0, y1, col, n = 40, at = 0, seed = 'rp', u = 10.8, drift = 0.6 } = {}) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const f = R(), y = y0 + (y1 - y0) * Math.pow(f, 1.3);
    const s = (0.35 + f * 0.9) * u;
    const span = x1 - x0, x = x0 + (((R() * span + time * drift * u * (0.5 + f)) % span) + span) % span;
    const t0 = at + R() * 0.8;
    const r = [R(), R(), R(), R()];
    if (time < t0) continue;
    S.push({ x, y, ang: (r[0] - 0.5) * 0.05, len: s * (4 + r[1] * 5), wid: s * 0.55, c: tone(col, 0.9 + r[2] * 0.2), type: BRUSH, hgt: 0.9, gloss: 0.8, pick: 0.3, seed: r[3] * 1000, t0, dur: 0.15, load: 0.9, taper: 0.4 });
  }
  return S;
}

// ---------------------------------------------------------------- land

/**
 * A ridge of hills (or a far coast) from x0 to x1 standing up to `amp` over the base line y,
 * down to `bottom`: lit slopes facing the sun warmer (lit / shade colours), strokes along the
 * slopes. Returns the outline [[x, y], ...].
 */
export function ridge(st, { x0, x1, y, amp, bottom, lit, shade, seed = 'rd', peaks = 3, sun = null, max = 2.6, thick = 1, haze = null } = {}) {
  const N = noise1(seed);
  const pts = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const f = i / n, xx = x0 + (x1 - x0) * f;
    const hh = (0.55 + 0.45 * Math.sin(f * Math.PI * peaks * 0.5 + N(3) * 3)) * (0.75 + N(f * peaks * 2.3) * 0.35) + N(f * 14) * 0.06;
    pts.push([xx, y - amp * Math.max(0.05, hh)]);
  }
  const sx = sun ? sun[0] : x0 - (x1 - x0);
  st.shape(g => { g.moveTo(x0, bottom); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(x1, bottom); g.closePath(); },
    g => grad(g, sx < (x0 + x1) / 2 ? x0 : x1, y - amp, sx < (x0 + x1) / 2 ? x1 : x0, bottom, [[0, lit], [0.6, mixc(lit, shade, 0.7)], [1, shade]]),
    { dir: 'edge', max, len: 1.4, thick, fallback: 0, lights: 0.4, pick: 0.5 });
  if (haze) st.tint(g => { g.moveTo(x0, bottom); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(x1, bottom); g.closePath(); }, g => { const gr = g.createLinearGradient(0, y - amp, 0, y); const [r, gg, b] = haze.map(v => Math.round(v * 255)); gr.addColorStop(0, `rgba(${r},${gg},${b},0)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0.75)`); return gr; });
  return pts;
}

/**
 * A field or meadow from y0 down to y1 (x0..x1): rows of strokes that converge on a point
 * (vanish [x, y]) and get bigger toward the viewer; colours far → near.
 */
export function field(st, { x0, x1, y0, y1, far, near, vanish = null, max = 4, top = null, thick = 1.1, lights = 0.5 } = {}) {
  const vp = vanish || [(x0 + x1) / 2, y0 - (y1 - y0) * 1.5];
  const path = top ? g => { g.moveTo(x0, y1); for (const [px, py] of top) g.lineTo(px, py); g.lineTo(x1, y1); g.closePath(); } : g => g.rect(x0, y0, x1 - x0, y1 - y0 + 2);
  return st.shape(path, g => grad(g, 0, y0, 0, y1, [[0, far], [1, near]]), { dir: (px, py) => Math.atan2(py - vp[1], px - vp[0]) + Math.PI / 2 * 0.15, max, len: 1.3, thick, lights, pick: 0.5, aj: 0.3 });
}

/**
 * A house: a wall (lit or shaded by `lit`), a side wall in shadow, a roof, windows and a door.
 * (x, y) is the foot of the front wall's left corner; w, h its size; depth the side wall's.
 */
export function house(st, x, y, w, h, { wall, roof, lit = -1, depth = null, windows = 2, door = true, shadow = null, roofH = null, glow = null, max = 1.1, at, dur } = {}) {
  const d = depth ?? w * 0.45, rh = roofH ?? h * 0.55;
  const sideCol = shadow || mixc(tone(wall, 0.62), paint('ultramarine'), 0.22);
  const front = lit < 0 ? wall : mixc(wall, sideCol, 0.35);
  // side wall (in shadow) and front wall
  const sx = lit < 0 ? x + w : x - d;
  st.shape(g => { g.moveTo(sx, y); g.lineTo(sx + d, y - d * 0.18); g.lineTo(sx + d, y - h - d * 0.18); g.lineTo(sx, y - h); g.closePath(); }, css(lit < 0 ? sideCol : tone(wall, 1.05)), { dir: 'v', type: KNIFE, max, thick: 0.8, at, dur });
  st.shape(g => g.rect(x, y - h, w, h), css(front), { dir: 'v', type: KNIFE, max, thick: 1.15, lights: lit < 0 ? 0.6 : 0, at, dur });
  // roof: a gable over the front, its far slope darker
  st.shape(g => { g.moveTo(x - w * 0.06, y - h); g.lineTo(x + w / 2, y - h - rh); g.lineTo(x + w * 1.06, y - h); g.closePath(); }, g => grad(g, x, y - h - rh, x + w, y - h, [[0, tone(roof, lit < 0 ? 1.12 : 0.8)], [1, tone(roof, lit < 0 ? 0.85 : 1.05)]]), { dir: 'edge', max: max * 0.8, thick: 1.1, lights: 0.3, at, dur });
  st.shape(g => { g.moveTo(x + w / 2, y - h - rh); g.lineTo(x + w / 2 + d, y - h - rh - d * 0.18); g.lineTo(x + w * 1.06 + d, y - h - d * 0.18); g.lineTo(x + w * 1.06, y - h); g.closePath(); }, css(tone(roof, lit < 0 ? 0.7 : 1)), { dir: 'edge', max: max * 0.8, thick: 0.9, at, dur });
  // windows and door: dark dabs, or warm lights at dusk
  const win = glow || mixc(paint('umber'), paint('ultramarine'), 0.35);
  for (let i = 0; i < windows; i++) {
    const wx = x + w * (windows > 1 ? 0.14 + (i / (windows - 1)) * 0.36 : 0.22), wy = y - h * 0.72;
    st.shape(g => g.rect(wx, wy, w * 0.16, h * 0.2), css(win), { dir: 'v', max: 0.45, thick: glow ? 1.6 : 0.7, lights: glow ? 1 : 0, at, dur });
  }
  if (door) st.shape(g => g.rect(x + w * 0.68, y - h * 0.42, w * 0.17, h * 0.42), css(tone(win, glow ? 0.7 : 1)), { dir: 'v', max: 0.45, thick: 0.7, at, dur });
}

/**
 * A hillside town: n houses stepped over the box (x, y = the lowest feet, w wide, rising by
 * `rise`), whitewashed and ochre walls, terracotta roofs, a bell tower; lit from `lit`.
 */
export function town(st, { x, y, w, rise, n = 9, seed = 'town', s = 10, lit = -1, walls = null, roofs = null, tower = 0.6, glow = null, towerWall = null } = {}) {
  const R = rng(seed);
  const W = walls || [paint('white', ['naples', 0.25]), paint('naples', ['white', 0.4]), paint('ochre', ['white', 0.45]), paint('white', ['rose', 0.12])];
  const Rf = roofs || [paint('vermilion', ['sienna', 0.45]), paint('sienna', ['cadOrange', 0.3]), paint('cadRed', ['umber', 0.25])];
  const items = [];
  for (let i = 0; i < n; i++) {
    const f = (i + R() * 0.6) / n;
    const hx = x + f * w, hy = y - rise * Math.sin(f * Math.PI * 0.9) - R() * s * 0.4;
    items.push([hy, hx, s * (1.6 + R() * 1.3), s * (1.3 + R() * 1.0), W[Math.floor(R() * W.length)], Rf[Math.floor(R() * Rf.length)]]);
  }
  items.sort((a, b) => a[0] - b[0]);
  const ti = Math.floor(n * tower);
  items.forEach(([hy, hx, hw, hh, wall, roof], i) => {
    if (i === ti && tower) {
      const tw = s * 1.2, th = s * 5.5;
      house(st, hx, hy, tw, th, { wall: towerWall || paint('naples', ['white', 0.3]), roof: Rf[0], lit, windows: 1, door: false, roofH: s * 1.6, max: 0.6, glow });
    } else house(st, hx, hy, hw, hh, { wall, roof, lit, windows: hw > s * 2.2 ? 2 : 1, door: R() < 0.6, max: 0.8, glow });
  });
}

/**
 * A tree: kind 'round' (a broad crown in lit and shaded clumps), 'poplar' (tall, narrow),
 * 'pine' (umbrella pine: a flat dark crown on a bare trunk) or 'olive' (silvery, broken).
 * (x, y) is the foot of the trunk, h the height.
 */
export function tree(st, x, y, h, { kind = 'round', lit = -1, leaf = null, light = null, dark = null, trunk = null, seed = 'tr', at, dur } = {}) {
  const R = rng(seed);
  const L = leaf || (kind === 'olive' ? paint('sap', ['white', 0.35], ['cerulean', 0.15]) : kind === 'pine' ? paint('viridian', ['sap', 0.4], ['umber', 0.15]) : paint('sap', ['viridian', 0.25]));
  const Lh = light || mixc(L, paint('lemon'), kind === 'olive' ? 0.2 : 0.42);
  const Ld = dark || mixc(L, paint('ultramarine'), 0.45);
  const T = trunk || paint('umber', ['sienna', 0.2]);
  const sx = lit < 0 ? -1 : 1;
  const tw = h * (kind === 'poplar' ? 0.035 : 0.055);
  const top = kind === 'pine' ? y - h * 0.72 : kind === 'poplar' ? y - h * 0.18 : y - h * 0.4;
  // trunk (and for a pine its bent, bare stem)
  st.line(g => { g.moveTo(x, y); g.quadraticCurveTo(x + h * 0.04 * (R() - 0.5), (y + top) / 2, x + (kind === 'pine' ? h * 0.08 : 0), top); }, css(T), tw * 2, { dir: 'v', max: Math.max(0.2, tw / st.u * 0.6), thick: 0.8, at, dur });
  // crown: overlapping clumps, lit toward the sun
  const clumps = [];
  if (kind === 'poplar') for (let i = 0; i < 7; i++) clumps.push([x + (R() - 0.5) * h * 0.06, y - h * (0.25 + i * 0.11), h * (0.12 - i * 0.008), h * 0.12]);
  else if (kind === 'pine') for (let i = 0; i < 6; i++) clumps.push([x + h * 0.08 + (i - 2.5) * h * 0.12 + (R() - 0.5) * h * 0.05, y - h * (0.78 + R() * 0.12), h * 0.16, h * 0.08]);
  else for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + R(); clumps.push([x + Math.cos(a) * h * 0.2 * (0.4 + R() * 0.6), y - h * 0.62 + Math.sin(a) * h * 0.16 * (0.4 + R() * 0.6), h * (0.17 + R() * 0.07), h * (0.15 + R() * 0.06)]); }
  const cx = clumps.reduce((s, c) => s + c[0], 0) / clumps.length, cy = clumps.reduce((s, c) => s + c[1], 0) / clumps.length;
  const ext = Math.max(...clumps.map(c => Math.max(c[2], c[3]))) * 2.2;
  st.shape(g => { for (const [cx2, cy2, rw, rh] of clumps) { g.moveTo(cx2 + rw, cy2); g.ellipse(cx2, cy2, rw, rh, 0, 0, TAU); } },
    g => grad(g, cx + sx * ext * 0.6, cy - ext * 0.5, cx - sx * ext * 0.5, cy + ext * 0.5, [[0, Lh], [0.45, L], [1, Ld]]),
    { dir: kind === 'poplar' ? 'v' : 'contour', type: kind === 'poplar' ? BRUSH : DAB, max: Math.max(0.35, (h / st.u) * 0.09), thick: 1.25, lights: 0.8, pick: 0.5, fallback: kind === 'poplar' ? 90 : 20, at, dur });
}

/** A stone quay or pier: a top surface lit by the sun and a face in shadow, with bollards. */
export function quay(st, { pts, depth, top, face, bollards = [], max = 2 } = {}) {
  st.shape(g => { g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); for (const p of pts.slice().reverse()) g.lineTo(p[0], p[1] + depth); g.closePath(); }, css(face), { dir: 'h', type: KNIFE, max, thick: 1 });
  st.shape(g => { g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); for (const p of pts.slice().reverse()) g.lineTo(p[0], p[1] - depth * 0.35); g.closePath(); }, css(top), { dir: 'h', type: KNIFE, max, thick: 1.2, lights: 0.5 });
  for (const [bx, by, bs] of bollards) st.shape(g => { g.ellipse(bx, by - bs * 0.6, bs * 0.45, bs * 0.7, 0, 0, TAU); }, css(tone(face, 0.6)), { dir: 'v', max: 0.4, thick: 1.3, lights: 0.5 });
}

/** A lighthouse on its rock: a white tower with a red band, a lantern that can be lit. */
export function lighthouse(st, x, y, h, { lit = -1, band = null, glow = null } = {}) {
  const w0 = h * 0.16, w1 = h * 0.11;
  st.shape(g => { g.moveTo(x - w0 / 2, y); g.lineTo(x - w1 / 2, y - h); g.lineTo(x + w1 / 2, y - h); g.lineTo(x + w0 / 2, y); g.closePath(); }, g => grad(g, x - w0 / 2, 0, x + w0 / 2, 0, lit < 0 ? [[0, paint('white')], [0.55, paint('white', ['naples', 0.2])], [1, paint('cobalt', ['white', 0.5])]] : [[0, paint('cobalt', ['white', 0.5])], [1, paint('white')]]), { dir: 'v', type: KNIFE, max: 0.5, thick: 1.3, lights: 0.6 });
  const bc = band || paint('cadRed', ['crimson', 0.2]);
  st.shape(g => { const y0 = y - h * 0.55, y1 = y - h * 0.4; g.moveTo(x - w0 * 0.42, y1); g.lineTo(x - w0 * 0.4, y0); g.lineTo(x + w0 * 0.4, y0); g.lineTo(x + w0 * 0.42, y1); g.closePath(); }, css(bc), { dir: 'h', max: 0.4, thick: 1.1 });
  st.shape(g => g.rect(x - w1 * 0.45, y - h - h * 0.12, w1 * 0.9, h * 0.12), css(glow || paint('payne', ['white', 0.2])), { dir: 'v', max: 0.3, thick: glow ? 2 : 0.9, lights: glow ? 1 : 0 });
  st.shape(g => { g.moveTo(x - w1 * 0.65, y - h - h * 0.12); g.lineTo(x, y - h - h * 0.22); g.lineTo(x + w1 * 0.65, y - h - h * 0.12); g.closePath(); }, css(paint('ivory', ['crimson', 0.2])), { dir: 'edge', max: 0.3 });
}

// ---------------------------------------------------------------- things that move

/**
 * A rowing boat or fishing boat at (x, y) (the waterline's middle), s long, bobbing on the
 * swell; hull colour, a lit gunwale, an optional mast with a furled sail. Strokes from a fixed
 * seed, moved with the boat.
 */
export function boat(S, time, x, y, s, { hull, inside = null, stripe = null, mast = false, at = 0, seed = 'bt', bob = 1, lit = -1, dir = 1, u = 10.8 } = {}) {
  if (time < at) return S;
  const R = rng(seed);
  const ph = R() * TAU;
  const rock = Math.sin(time * 1.3 + ph) * 0.035 * bob, lift = Math.sin(time * 1.1 + ph * 1.7) * s * 0.012 * bob;
  const ca = Math.cos(rock), sa = Math.sin(rock);
  const P = (px, py) => [x + (px * ca - py * sa) * dir, y + lift + px * sa * dir + py * ca];
  const hd = mixc(tone(hull, 0.5), paint('ultramarine'), 0.3);
  // the hull's side: from the waterline up to the sheer, which sweeps up to bow and stern
  const sheer = t => [(t - 0.5) * s * 1.02, -s * (0.15 + 0.08 * Math.pow(Math.abs(2 * t - 1), 2.4) + Math.max(0, 2 * t - 1) * 0.05)];
  const keel = t => [(t - 0.5) * s * 0.84 + s * 0.02, -s * 0.005 * Math.sin(t * Math.PI)];
  const band = (f, n = 7) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = sheer(t), b = keel(t); return P(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); });
  const hgtH = s * 0.15;
  along(S, band(0.82), { w: hgtH * 0.55, c: hd, c2: hull, at, speed: s * 6, hgt: 1.1, pick: 0.45, seed: `${seed}h1`, gloss: 0.7, taper: 0.2 });
  along(S, band(0.45), { w: hgtH * 0.62, c: hull, c2: hd, at: at + 0.06, speed: s * 6, hgt: 1.35, pick: 0.35, seed: `${seed}h2`, gloss: 0.75 });
  along(S, band(0.06), { w: hgtH * 0.26, c: stripe || tone(hull, 1.35), at: at + 0.12, speed: s * 7, hgt: 1.8, pick: 0.15, seed: `${seed}h3`, gloss: 0.9 });
  if (inside) along(S, [P(-s * 0.38, -s * 0.2), P(0, -s * 0.18), P(s * 0.36, -s * 0.21)], { w: s * 0.035, c: inside, at: at + 0.15, speed: s * 7, hgt: 1, seed: `${seed}h4` });
  if (mast) {
    const foot = P(s * 0.06, -s * 0.16), top = P(s * 0.06, -s * 1.05);
    S.push({ t0: at + 0.2, dur: 0.12, x: (foot[0] + top[0]) / 2, y: (foot[1] + top[1]) / 2, ang: Math.atan2(top[1] - foot[1], top[0] - foot[0]), len: Math.hypot(top[0] - foot[0], top[1] - foot[1]), wid: Math.max(2.5, s * 0.022), c: paint('ivory', ['umber', 0.4]), type: RIGGER, hgt: 1.1, seed: R() * 99 });
    // a furled sail along the boom, and a pennant
    along(S, [P(s * 0.06, -s * 0.3), P(-s * 0.18, -s * 0.27), P(-s * 0.36, -s * 0.25)], { w: s * 0.045, c: paint('white', ['naples', 0.35]), c2: paint('white', ['cobalt', 0.2]), at: at + 0.3, speed: s * 5, hgt: 1.5, seed: `${seed}sl`, taper: 0.4 });
    const pf = Math.sin(time * 4 + ph) * 0.12;
    S.push({ t0: at + 0.35, dur: 0.06, x: top[0] - s * 0.05 * dir, y: top[1] + s * 0.02, ang: (dir > 0 ? Math.PI : 0) + pf, len: s * 0.1, wid: s * 0.03, c: paint('cadRed'), type: BRUSH, hgt: 1.2, taper: 0.8, seed: R() * 99 });
  }
  // its reflection: broken dark strokes under it, shivering
  for (let i = 0; i < 5; i++) {
    const rx = x + (R() - 0.5) * s * 0.55, ry = y + s * (0.03 + i * 0.035) + lift;
    S.push({ t0: at + 0.2, dur: 0.1, x: rx + Math.sin(time * 1.7 + i) * s * 0.03, y: ry, ang: 0, len: s * (0.5 - i * 0.07), wid: s * 0.03, c: mixc(hd, paint('ultramarine'), 0.3), alpha: 0.85, type: BRUSH, hgt: 0.6, pick: 0.5, seed: R() * 99, load: 0.8 });
  }
  return S;
}

/** A sailboat far out (x, y waterline), s tall: a dark hull and a lit triangular sail. */
export function sailboat(S, time, x, y, s, { sail, hull = null, at = 0, seed = 'sb', drift = 0 } = {}) {
  if (time < at) return S;
  const R = rng(seed);
  const xx = x + drift * (time - at);
  const rock = Math.sin(time * 1.1 + R() * 6) * 0.03;
  const H2 = hull || paint('ivory', ['ultramarine', 0.3]);
  S.push({ x: xx, y: y - s * 0.04, ang: rock, len: s * 0.55, wid: s * 0.09, c: H2, type: BRUSH, hgt: 1.1, t0: at, dur: 0.1, seed: R() * 99 });
  // the sail: three strokes from the mast outward, lit
  for (let i = 0; i < 3; i++) {
    const f = i / 3;
    S.push({ x: xx + s * (0.02 + f * 0.12), y: y - s * (0.45 - f * 0.08), ang: Math.PI / 2 + rock + 0.12 + f * 0.1, len: s * (0.75 - f * 0.25), wid: s * (0.14 - f * 0.02), c: tone(sail, 1 - f * 0.12), c2: sail, type: BRUSH, hgt: 1.5, t0: at + 0.05 * i, dur: 0.1, taper: 0.7, seed: R() * 99, gloss: 0.8 });
  }
  S.push({ x: xx, y: y - s * 0.45, ang: Math.PI / 2 + rock, len: s * 0.85, wid: Math.max(1.5, s * 0.02), c: H2, type: RIGGER, hgt: 0.8, t0: at, dur: 0.1, seed: 3 });
  return S;
}

/**
 * A figure as a painter puts one in a landscape with a few strokes: a head, a coat in two
 * strokes (lit and shaded), legs that walk (`walk` px a second, 0 stands), a shadow on the
 * ground. (x, y) the feet, h the height; facing 1 right, -1 left.
 */
export function figure(S, time, x, y, h, { coat, legs = null, skin = null, hat = null, walk = 0, facing = 1, at = 0, seed = 'fg', shadow = true, lit = -1 } = {}) {
  if (time < at) return S;
  const R = rng(seed);
  const xx = x + walk * (time - at) * facing;
  const ph = (walk ? ((walk * (time - at)) / (h * 0.55)) * Math.PI : 0) + R() * 0.5;
  const sw = walk ? Math.sin(ph) : 0, bobY = walk ? Math.abs(Math.cos(ph)) * h * 0.02 : 0;
  const Lg = legs || paint('ivory', ['umber', 0.4]);
  const Sk = skin || paint('naples', ['vermilion', 0.25], ['sienna', 0.15]);
  const top = y - h + bobY;
  const t0 = at, d = 0.06;
  // legs: two tapering strokes swinging from the hip
  for (const k of [-1, 1]) {
    const a = Math.PI / 2 + sw * 0.42 * k * facing;
    const hip = [xx, y - h * 0.47 + bobY];
    S.push({ x: hip[0] + Math.cos(a) * h * 0.23, y: hip[1] + Math.sin(a) * h * 0.23, ang: a, len: h * 0.44, wid: h * 0.075, c: tone(Lg, k > 0 ? 1 : 0.8), type: BRUSH, hgt: 0.9, t0, dur: d, taper: 0.2, seed: R() * 99 + k });
  }
  // coat: lit side and shaded side
  const lc = lit < 0 ? 1 : -1;
  S.push({ x: xx - h * 0.025 * lc, y: top + h * 0.37, ang: Math.PI / 2 + sw * 0.03, len: h * 0.42, wid: h * 0.16, c: coat, c2: tone(coat, 0.75), type: BRUSH, hgt: 1.3, t0: t0 + d, dur: d, taper: 0.45, seed: R() * 99, pick: 0.35 });
  S.push({ x: xx + h * 0.045 * lc, y: top + h * 0.39, ang: Math.PI / 2, len: h * 0.36, wid: h * 0.09, c: mixc(tone(coat, 0.62), paint('ultramarine'), 0.2), type: BRUSH, hgt: 1, t0: t0 + d * 2, dur: d, taper: 0.4, seed: R() * 99 });
  // arm swinging
  S.push({ x: xx + sw * h * 0.05 * facing, y: top + h * 0.36, ang: Math.PI / 2 - sw * 0.35 * facing, len: h * 0.28, wid: h * 0.05, c: tone(coat, 0.85), type: BRUSH, hgt: 1, t0: t0 + d * 2, dur: d, taper: 0.3, seed: R() * 99 });
  // head and hat
  S.push({ x: xx + h * 0.01 * facing, y: top + h * 0.075, ang: Math.PI / 2, len: h * 0.1, wid: h * 0.1, c: Sk, c2: tone(Sk, 0.8), type: DAB, hgt: 1.6, t0: t0 + d * 3, dur: d, seed: R() * 99, pick: 0.5 });
  if (hat) S.push({ x: xx, y: top + h * 0.025, ang: 0, len: h * 0.12, wid: h * 0.045, c: hat, type: BRUSH, hgt: 1.4, t0: t0 + d * 3, dur: d, seed: R() * 99 });
  if (shadow) S.push({ x: xx - lc * h * 0.22, y: y + h * 0.015, ang: 0, len: h * 0.5, wid: h * 0.05, c: [0.16, 0.13, 0.2], alpha: 0.35, type: BRUSH, hgt: 0.2, t0, dur: d, seed: R() * 99, taper: 0.5 });
  return S;
}

/** Gulls (or swallows): two curved strokes each, the wings beating; [x, y, size] each. */
export function gulls(S, time, list, { col = null, at = 0, seed = 'gu', drift = 0 } = {}) {
  const C = col || paint('white', ['naples', 0.2]);
  list.forEach(([x, y, s], i) => {
    const R = rng(`${seed}${i}`);
    const ph = R() * TAU, flap = Math.sin(time * 7 + ph);
    const xx = x + drift * (time - at) * (0.8 + R() * 0.4) + Math.sin(time * 0.5 + ph) * s * 0.6;
    const yy = y + Math.sin(time * 0.8 + ph) * s * 0.4;
    if (time < at) return;
    for (const k of [-1, 1]) {
      const a = (k < 0 ? Math.PI : 0) - k * (0.35 + flap * 0.35);
      S.push({ x: xx + k * Math.cos(a - (k < 0 ? Math.PI : 0)) * s * 0.42, y: yy - Math.abs(Math.sin(a)) * s * 0.18, ang: a + (k < 0 ? 0 : 0), len: s * 0.9, wid: s * 0.16, c: C, c2: tone(C, 0.8), type: BRUSH, hgt: 1.3, bend: 0.25 * k, taper: 0.7, t0: at, dur: 0.06, seed: R() * 99 });
    }
  });
  return S;
}

/** Smoke from a chimney (x, y): soft strokes rising and drifting with the wind, re-laid on 8s. */
export function smoke(S, time, x, y, s, { col = null, wind = 1, at = 0, seed = 'sm' } = {}) {
  if (time < at) return S;
  const C = col || paint('white', ['violet', 0.2], ['naples', 0.1]);
  const R = rng(seed);
  const step = Math.floor(time * 8) / 8;
  for (let i = 0; i < 7; i++) {
    const f = ((i / 7 + step * 0.12) % 1);
    const xx = x + f * f * s * 2.4 * wind + Math.sin(f * 6 + R() * 6) * s * 0.15, yy = y - f * s * 3;
    S.push({ x: xx, y: yy, ang: -Math.PI / 2 + wind * f * 1.2, len: s * (0.6 + f * 0.8), wid: s * (0.3 + f * 0.4), c: C, alpha: 0.75 * (1 - f), type: BRUSH, hgt: 0.6, pick: 0.4, t0: at, dur: 0.1, seed: R() * 99, load: 0.8 });
  }
  return S;
}

/** Grass blades in the foreground: strokes from the ground up, bending in the wind. */
export function grass(S, time, { x0, x1, y, h, n = 60, col, col2 = null, at = 0, seed = 'gr', wind = 1, u = 10.8 } = {}) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), hh = h * (0.5 + R() * 0.7);
    const sway = Math.sin(time * 1.6 + x * 0.01 + R()) * 0.12 * wind + 0.08 * wind;
    const a = -Math.PI / 2 + sway + (R() - 0.5) * 0.3;
    const t0 = at + R() * 0.5;
    const r = [R(), R(), R(), R()];
    if (time < t0) continue;
    S.push({ x: x + Math.cos(a) * hh * 0.5, y: y + r[0] * h * 0.3 + Math.sin(a) * hh * 0.5, ang: a, len: hh, wid: u * (0.35 + r[1] * 0.35), c: mixc(col, col2 || col, r[2]), type: BRUSH, hgt: 1.3, taper: 0, bend: sway * 0.8, t0, dur: 0.1, seed: r[3] * 99, load: 1.05, pick: 0.3 });
  }
  return S;
}

// ---------------------------------------------------------------- small pictures

/**
 * A gilt frame around the box [x, y, w, h] (the picture's edge), `fw` px wide: four mitred
 * sides, lit along the top and left, in shadow along the bottom and right; laid with the knife.
 */
export function frame(st, [x, y, w, h], { fw, at, dur = 0.5, gilt = null } = {}) {
  const G = gilt || paint('ochre', ['naples', 0.35], ['cadYellow', 0.1]);
  const lit = tone(G, 1.25), dark = mixc(tone(G, 0.55), paint('umber'), 0.3);
  const sides = [
    [[x - fw, y - fw], [x + w + fw, y - fw], [x + w, y], [x, y], lit, 'h'],
    [[x - fw, y - fw], [x, y], [x, y + h], [x - fw, y + h + fw], tone(G, 1.08), 'v'],
    [[x + w, y], [x + w + fw, y - fw], [x + w + fw, y + h + fw], [x + w, y + h], tone(G, 0.82), 'v'],
    [[x, y + h], [x + w, y + h], [x + w + fw, y + h + fw], [x - fw, y + h + fw], dark, 'h'],
  ];
  for (const [a, b, c, d, col, dir] of sides) st.shape(g => { g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); }, css(col), { dir, type: KNIFE, max: Math.max(0.3, fw / st.u * 0.45), thick: 1.3, lights: 0.5, gloss: 0.8, at, dur });
}

/**
 * A small painting in the box [x, y, w, h]: kind 'dawn' (sun over the sea), 'tree' (a tree
 * on a hill), 'house' (a farmhouse in a field), 'night' (the moon over a town) or 'harbour'.
 * Brushes scaled to the picture; laid from `at` over `dur` seconds.
 */
export function miniature(st, kind, [x, y, w, h], { at = 0, dur = 1.2, seed = 'mini' } = {}) {
  const u0 = st.u, k = Math.min(w, h) / (40 * u0);   // brush scale: 1 for a picture 40 vmin across
  const mx = v => Math.max(0.3, v * k);
  const o = (max, extra = {}) => ({ at, dur, max: mx(max), ...extra });
  const clipBox = g => g.rect(x, y, w, h);
  const hz = y + h * (kind === 'night' ? 0.62 : kind === 'tree' ? 0.58 : 0.55);
  const R = rng(`${seed}${kind}`);
  const skyStops = {
    dawn: [[0, paint('cerulean', ['white', 0.35])], [0.6, paint('rose', ['white', 0.45], ['cerulean', 0.1])], [1, paint('naples', ['cadOrange', 0.25], ['white', 0.2])]],
    tree: [[0, paint('cobalt', ['white', 0.4])], [1, paint('cerulean', ['white', 0.6], ['naples', 0.1])]],
    house: [[0, paint('cerulean', ['white', 0.45])], [1, paint('naples', ['white', 0.4], ['rose', 0.1])]],
    night: [[0, paint('ultramarine', ['ivory', 0.35])], [1, paint('ultramarine', ['violet', 0.35], ['white', 0.12])]],
    harbour: [[0, paint('cobalt', ['white', 0.3])], [1, paint('naples', ['white', 0.35])]],
  }[kind];
  st.shape(g => g.rect(x, y, w, hz - y + 2), g => grad(g, 0, y, 0, hz, skyStops), o(3, { dir: 'h', len: 1.6, aj: 0.15, thick: 0.85, pick: 0.6 }));
  if (kind === 'dawn' || kind === 'night') {
    const sx = x + w * (kind === 'dawn' ? 0.62 : 0.7), sy = kind === 'dawn' ? hz - h * 0.08 : y + h * 0.24, r = h * (kind === 'dawn' ? 0.08 : 0.07);
    st.tint(g => g.rect(x, y, w, hz - y), g => { const gr = g.createRadialGradient(sx, sy, r, sx, sy, r * 5); const c = kind === 'dawn' ? paint('cadYellow', ['naples', 0.4]) : paint('cobalt', ['white', 0.4]); gr.addColorStop(0, rgba(c, 0.8)); gr.addColorStop(1, rgba(c, 0)); return gr; });
    st.shape(g => g.arc(sx, sy, r, 0, TAU), css(kind === 'dawn' ? paint('cadYellow', ['white', 0.5]) : paint('naples', ['white', 0.6])), o(0.8, { dir: 'h', thick: 1.8, lights: 1, gloss: 0.9 }));
  }
  if (kind === 'dawn' || kind === 'harbour' || kind === 'night') {
    // a headland or a far coast, then water
    st.shape(g => { g.moveTo(x - 2, hz + 1); g.lineTo(x - 2, hz - h * 0.08); g.quadraticCurveTo(x + w * 0.2, hz - h * 0.16, x + w * 0.38, hz - h * 0.03); g.lineTo(x + w * 0.42, hz + 1); g.closePath(); },
      css(kind === 'night' ? paint('ivory', ['ultramarine', 0.5]) : paint('violet', ['rose', 0.3], ['white', 0.2])), o(1.2, { dir: 'edge' }));
    if (kind === 'night') {
      for (let i = 0; i < 7; i++) {
        const bx = x + w * (0.02 + i * 0.05), bh = h * (0.05 + R() * 0.06), bw = w * 0.045;
        st.shape(g => g.rect(bx, hz - bh - h * 0.04, bw, bh + h * 0.04), css(paint('ivory', ['violet', 0.3], ['ultramarine', 0.2])), o(0.4, { dir: 'v' }));
        if (R() < 0.7) st.shape(g => g.rect(bx + bw * 0.3, hz - bh * 0.7 - h * 0.04, bw * 0.35, bh * 0.3), css(paint('cadYellow', ['white', 0.35])), o(0.2, { dir: 'v', thick: 1.6, lights: 1 }));
      }
    }
    st.shape(g => g.rect(x, hz, w, y + h - hz), g => grad(g, 0, hz, 0, y + h, kind === 'night'
      ? [[0, paint('ultramarine', ['violet', 0.3], ['white', 0.1])], [1, paint('ultramarine', ['payne', 0.5])]]
      : [[0, paint('cerulean', ['white', 0.3], ['rose', 0.1])], [1, paint('cobalt', ['ultramarine', 0.4])]]), o(2.4, { dir: 'h', len: 1.8, pick: 0.6, lights: 0.3 }));
    if (kind !== 'harbour') {
      const sx = x + w * (kind === 'dawn' ? 0.62 : 0.7);
      st.tint(g => { g.translate(sx, hz); g.scale(1, 2.2); g.moveTo(w * 0.1, 0); g.arc(0, 0, w * 0.1, 0, Math.PI); g.closePath(); }, g => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.1); const c = kind === 'dawn' ? paint('cadYellow', ['white', 0.4]) : paint('naples', ['cobalt', 0.3], ['white', 0.2]); gr.addColorStop(0, rgba(c, kind === 'dawn' ? 0.9 : 0.55)); gr.addColorStop(1, rgba(c, 0)); return gr; });
    } else {
      for (let i = 0; i < 2; i++) {
        const bx = x + w * (0.45 + i * 0.25), by = hz + h * (0.18 + i * 0.12), bs = w * (0.16 + i * 0.05);
        st.shape(g => { g.moveTo(bx - bs / 2, by - bs * 0.15); g.quadraticCurveTo(bx, by + bs * 0.05, bx + bs / 2, by - bs * 0.2); g.lineTo(bx + bs * 0.4, by); g.lineTo(bx - bs * 0.42, by); g.closePath(); }, css([paint('vermilion'), paint('cobalt', ['white', 0.2])][i]), o(0.5, { dir: 'h', thick: 1.3, lights: 0.5 }));
        st.line(g => { g.moveTo(bx, by - bs * 0.15); g.lineTo(bx, by - bs * 0.8); }, css(paint('umber')), Math.max(2, w * 0.008), o(0.2, { dir: 'v' }));
      }
    }
  } else {
    // land: a hill or a field
    const top = [];
    for (let i = 0; i <= 12; i++) { const f = i / 12; top.push([x + f * w, hz - Math.sin(f * Math.PI * (kind === 'tree' ? 1 : 0.6) + (kind === 'tree' ? 0 : 0.3)) * h * (kind === 'tree' ? 0.12 : 0.05)]); }
    st.shape(g => { g.moveTo(x, y + h); for (const p of top) g.lineTo(...p); g.lineTo(x + w, y + h); g.closePath(); },
      g => grad(g, 0, hz - h * 0.1, 0, y + h, kind === 'tree' ? [[0, paint('sap', ['lemon', 0.35])], [1, paint('sap', ['viridian', 0.4], ['umber', 0.1])]] : [[0, paint('ochre', ['naples', 0.4])], [1, paint('sap', ['ochre', 0.4])]]),
      o(2.4, { dir: 'edge', lights: 0.4, fallback: kind === 'house' ? 8 : 0 }));
    if (kind === 'tree') tree(st, x + w * 0.5, hz - h * 0.1, h * 0.47, { kind: 'round', lit: -1, seed: `${seed}t`, at, dur });
    else {
      house(st, x + w * 0.3, hz + h * 0.12, w * 0.26, h * 0.2, { wall: paint('white', ['naples', 0.25]), roof: paint('vermilion', ['sienna', 0.35]), lit: -1, max: mx(1.2), at, dur });
      tree(st, x + w * 0.78, hz + h * 0.1, h * 0.48, { kind: 'poplar', lit: -1, seed: `${seed}p`, at, dur });
    }
  }
  return [x, y, w, h];
}
