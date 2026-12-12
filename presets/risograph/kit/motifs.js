/**
 * risograph motifs: people, places and things the way riso illustration draws them. Flat shapes,
 * no outlines, all colour from the plates: solid inks, stepped tints, overprints for shade and
 * paper for light. Every builder draws into a press `P` (kit/riso.js) through its current camera,
 * is a pure function of its options and `time`, and returns the box it covers ({x, y, w, h} in
 * the press's current drawing units) so scenes can report actors.
 *
 * Recipes are [key, accent, light] ink densities (see R in riso.js). Defaults suit the classic
 * inks (blue, fluorescent pink, yellow); pass your own to recolour a motif.
 */
import { random } from '/runtime/scene.js';
import { R, PAPER, ink, tint, shadeInk, rect, rrect, circle, ellipse, poly, blob, line, curve, reach, twos } from './riso.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const box = (x, y, w, h) => ({ x, y, w, h });

/**
 * Skin tones, printed in grain so a face never shows a dot screen: from pale to deep. With the
 * classic inks they run peach, apricot, tan, brown and deep brown.
 */
export const SKIN = [[0, 0.18, 0.3], [0, 0.3, 0.5], [0.06, 0.48, 0.74], [0.28, 0.66, 0.86], [0.52, 0.8, 0.78]];
/** Hair recipes: solids and solid-plus-one-tint mixes only. */
export const HAIR = [[1, 1, 0], [1, 0, 0], [0, 1, 1], [0.55, 1, 0], [1, 0.4, 1], [0.2, 0.2, 0.2]];
/**
 * Clothing recipes that print clean: a solid, two solids, or one solid with one tint. Two tints
 * on one area moiré into mud, so these never do it.
 */
export const CLOTH = [R.key, R.accent, R.light, R.keyAccent, R.keyLight, R.accentLight, [1, 0.45, 0], [0.5, 1, 0], [0.55, 0, 1], [0, 0.5, 1], [0, 1, 0.4], [0.4, 0, 0]];

// ---------------------------------------------------------------- sky and light

/**
 * A soft sky: a vertical gradient of ink printed in grain, from `top` to `bottom` (recipes).
 * Grain gradients are riso's own; flat bands (`bands` in riso.js) are the other way.
 */
export function sky(P, { x = 0, y = 0, w = P.width, h = P.height, top = PAPER, bottom = tint(R.light, 0.85), stops = null } = {}) {
  const g = P.g;
  P.grain(() => {
    const grad = g.createLinearGradient(0, y, 0, y + h);
    (stops || [[0, top], [1, bottom]]).forEach(([at, r]) => grad.addColorStop(at, ink(...r)));
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
  });
  return box(x, y, w, h);
}

/** A glow: a radial grain gradient of `recipe` fading to nothing, overprinted (light, a lamp). */
export function glow(P, { x, y, r, recipe = R.light, strength = 0.8 } = {}) {
  const g = P.g;
  P.grain(() => P.over(() => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, ink(...tint(recipe, strength)));
    grad.addColorStop(1, ink(0, 0, 0));
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }));
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** The sun or the moon: a disc, overprinted when `over` (it then darkens what it crosses). */
export function sun(P, { x, y, r, recipe = R.accent, over = false } = {}) {
  if (over) P.over(g => circle(g, x, y, r, recipe));
  else circle(P.g, x, y, r, recipe);
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** A flat-bottomed cloud of overlapping discs. `w` is its width. */
export function cloud(P, { x, y, w, recipe = PAPER, seed = 'cloud' } = {}) {
  const g = P.g, n = 4 + Math.floor(random(seed, 0) * 3);
  g.save();
  g.beginPath(); g.rect(x - w, y - w, w * 2, w); g.clip();
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const r = w * (0.13 + 0.14 * Math.sin(t * Math.PI) + 0.05 * random(seed, i + 1));
    const cx = x - w / 2 + w * (0.12 + 0.76 * t);
    g.moveTo(cx + r, y); g.arc(cx, y, r, 0, TAU);
  }
  g.rect(x - w / 2 + w * 0.08, y - w * 0.08, w * 0.84, w * 0.08);
  g.fillStyle = ink(...recipe); g.fill();
  g.restore();
  return box(x - w / 2, y - w * 0.32, w, w * 0.32);
}

/**
 * A flock: `count` birds as shallow Vs, wings flapping on twos. They travel `speed` px/s to the
 * right (negative: left) from (x, y) and spread over `spread` px.
 */
export function birds(P, { x, y, count = 5, spread = 200, size = 18, speed = 60, time = 0, seed = 'birds', recipe = R.key } = {}) {
  const t = twos(time);
  for (let i = 0; i < count; i++) {
    const bx = x + (random(seed, i) - 0.5) * spread + speed * t;
    const by = y + (random(seed, i + 50) - 0.5) * spread * 0.4 + Math.sin(t * 1.3 + i) * size * 0.4;
    const s = size * (0.7 + 0.5 * random(seed, i + 90));
    const flap = Math.sin(t * 11 + random(seed, i + 7) * TAU);
    const tip = -s * (0.15 + 0.45 * flap);
    curve(P.g, [[bx - s, by + tip], [bx - s * 0.45, by - s * 0.1 + tip * 0.3], [bx, by + s * 0.12]], s * 0.2, recipe);
    curve(P.g, [[bx, by + s * 0.12], [bx + s * 0.45, by - s * 0.1 + tip * 0.3], [bx + s, by + tip]], s * 0.2, recipe);
  }
  return box(x - spread / 2 + speed * t, y - spread * 0.2, spread, spread * 0.4);
}

// ---------------------------------------------------------------- land

/** A silhouette of rolling hills from x0 to x1 on a base line `y`, filled down to `bottom`. */
export function hills(P, { x0 = 0, x1 = P.width, y, amp = 60, seed = 'hills', recipe = tint(R.keyLight, 0.6), bottom = P.height * 4, waves = 3 } = {}) {
  const g = P.g, ph = [0, 1, 2].map(i => random(seed, i) * TAU);
  const at = x => y - amp * (0.55 * Math.sin(x / (P.u * 37 / waves) + ph[0]) + 0.3 * Math.sin(x / (P.u * 13) + ph[1]) + 0.15 * Math.sin(x / (P.u * 6) + ph[2]));
  g.beginPath(); g.moveTo(x0, bottom);
  const step = (x1 - x0) / 80;
  for (let x = x0; x <= x1 + 0.1; x += step) g.lineTo(x, at(x));
  g.lineTo(x1, bottom); g.closePath();
  g.fillStyle = ink(...recipe); g.fill();
  return { ...box(x0, y - amp, x1 - x0, amp * 2), at };
}

/**
 * A mountain range: peaks with a shadow side (key overprint) and paper snow caps. `peaks` lists
 * [x, height] pairs; the range stands on `y`.
 */
export function mountains(P, { y, peaks, recipe = tint(R.key, 0.55), shade = 0.35, snow = 0.22, seed = 'mountains' } = {}) {
  const g = P.g;
  for (const [i, [px, ph]] of peaks.entries()) {
    const wl = ph * (0.9 + 0.4 * random(seed, i)), wr = ph * (0.9 + 0.4 * random(seed, i + 9));
    const top = [px, y - ph];
    const left = [px - wl, y], right = [px + wr, y];
    const kink = [px - wl * 0.45, y - ph * (0.5 + 0.12 * random(seed, i + 3))];
    poly(g, [left, kink, top, [px + wr * 0.5, y - ph * 0.45], right], recipe);
    // Shadow side: the right face, overprinted.
    P.over(c => poly(c, [top, [px + wr * 0.5, y - ph * 0.45], right, [px + wr * 0.05, y]], [shade, 0, 0]));
    if (snow > 0) {
      const s = snow;
      poly(g, [top, [px - wl * s * 0.9, y - ph * (1 - s)], [px - wl * s * 0.35, y - ph * (1 - s * 0.7)], [px, y - ph * (1 - s * 0.85)], [px + wr * s * 0.4, y - ph * (1 - s * 0.6)], [px + wr * s * 0.75, y - ph * (1 - s)]], PAPER);
    }
  }
  return box(Math.min(...peaks.map(p => p[0] - p[1] * 1.3)), y - Math.max(...peaks.map(p => p[1])), 0, 0);
}

/** Furrows or crop rows: `count` stripes of `recipe` across a field rectangle. */
export function rows(P, { x, y, w, h, count = 8, recipe = tint(R.keyLight, 0.75), ratio = 0.45 } = {}) {
  const step = h / count;
  for (let i = 0; i < count; i++) rect(P.g, x, y + i * step, w, step * ratio, recipe);
  return box(x, y, w, h);
}

// ---------------------------------------------------------------- plants

/**
 * A tree standing on (x, y), `h` tall. kind: 'round' | 'poplar' | 'pine' | 'blossom'. The crown
 * sways a little on twos; its shadow side is a key overprint.
 */
export function tree(P, { x, y, h, kind = 'round', crown = tint(R.keyLight, 0.85), trunk = [0.7, 0.5, 0.6], time = 0, seed = 'tree', shade = 0.3 } = {}) {
  const g = P.g, t = twos(time);
  const sway = Math.sin(t * 1.4 + random(seed, 1) * TAU) * h * 0.012;
  if (kind === 'pine') {
    rect(g, x - h * 0.03, y - h * 0.22, h * 0.06, h * 0.22, trunk);
    for (let i = 0; i < 3; i++) {
      const by = y - h * (0.18 + i * 0.24), w = h * (0.34 - i * 0.08), top = by - h * 0.36;
      poly(g, [[x - w + sway * i, by], [x + sway * (i + 1), top], [x + w + sway * i, by]], crown);
      P.over(c => poly(c, [[x + sway * (i + 1), top], [x + w + sway * i, by], [x + w * 0.15 + sway * i, by]], [shade, 0, 0]));
    }
    return box(x - h * 0.34, y - h, h * 0.68, h);
  }
  const trunkH = kind === 'poplar' ? h * 0.18 : h * 0.4;
  poly(g, [[x - h * 0.035, y], [x - h * 0.022, y - trunkH], [x + h * 0.022, y - trunkH], [x + h * 0.035, y]], trunk);
  if (kind === 'poplar') {
    ellipse(g, x + sway, y - h * 0.58, h * 0.14, h * 0.43, 0, crown);
    P.over(c => { c.save(); c.beginPath(); c.rect(x + sway, y - h * 1.1, h, h); c.clip(); ellipse(c, x + sway, y - h * 0.58, h * 0.14, h * 0.43, 0, [shade, 0, 0]); c.restore(); });
    return box(x - h * 0.15, y - h, h * 0.3, h);
  }
  // Round and blossom crowns: a cluster of discs.
  const cy = y - h * 0.66, cr = h * 0.3;
  const discs = [[0, 0, 1], [-0.55, 0.25, 0.7], [0.55, 0.22, 0.72], [-0.25, -0.45, 0.68], [0.32, -0.4, 0.66]];
  // Branch hints into the crown.
  line(g, [[x, y - trunkH], [x - h * 0.09, y - h * 0.58]], h * 0.03, trunk);
  line(g, [[x, y - trunkH], [x + h * 0.1, y - h * 0.62]], h * 0.03, trunk);
  const crownPath = c => { c.beginPath(); for (const [dx, dy, k] of discs) { c.moveTo(x + sway + dx * cr + k * cr, cy + dy * cr); c.arc(x + sway + dx * cr, cy + dy * cr, k * cr, 0, TAU); } };
  crownPath(g); g.fillStyle = ink(...crown); g.fill();
  P.over(c => { c.save(); crownPath(c); c.clip(); circle(c, x + sway + cr * 0.75, cy + cr * 0.55, cr * 1.15, [shade, 0, 0]); c.restore(); });
  if (kind === 'blossom') {
    for (let i = 0; i < 22; i++) {
      const a = random(seed, i + 20) * TAU, d = Math.sqrt(random(seed, i + 60)) * cr * 1.2;
      circle(g, x + sway + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, cr * 0.07, [0, 0.9, 0.1]);
    }
  }
  return box(x - cr * 1.4, y - h, cr * 2.8, h);
}

/** A potted plant on (x, y): 'leafy' | 'cactus' | 'tall'. */
export function plant(P, { x, y, h, kind = 'leafy', pot = tint(R.accentLight, 0.75), leaf = tint(R.keyLight, 0.9), time = 0, seed = 'plant' } = {}) {
  const g = P.g, t = twos(time);
  const potH = h * 0.3, potW = h * 0.32;
  if (kind === 'cactus') {
    rrect(g, x - h * 0.09, y - h * 0.95, h * 0.18, h * 0.75, h * 0.09, leaf);
    rrect(g, x - h * 0.27, y - h * 0.68, h * 0.1, h * 0.28, h * 0.05, leaf);
    rect(g, x - h * 0.27, y - h * 0.45, h * 0.2, h * 0.06, leaf);
    P.over(c => rrect(c, x + h * 0.02, y - h * 0.95, h * 0.07, h * 0.75, h * 0.035, [0.3, 0, 0]));
  } else {
    const n = kind === 'tall' ? 7 : 6;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * (kind === 'tall' ? 1.4 : 2.2) + Math.sin(t * 1.2 + i) * 0.04;
      const L = h * (kind === 'tall' ? 0.75 : 0.55) * (0.75 + 0.3 * random(seed, i));
      const bx = x, by = y - potH;
      const ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L;
      const nx = -Math.sin(a), ny = Math.cos(a), wd = L * 0.22;
      const mx = (bx + ex) / 2, my = (by + ey) / 2;
      g.beginPath(); g.moveTo(bx, by);
      g.quadraticCurveTo(mx + nx * wd, my + ny * wd, ex, ey);
      g.quadraticCurveTo(mx - nx * wd, my - ny * wd, bx, by);
      g.fillStyle = ink(...(i % 2 ? leaf : shadeInk(leaf, 0.25))); g.fill();
    }
  }
  poly(g, [[x - potW / 2, y - potH], [x + potW / 2, y - potH], [x + potW * 0.38, y], [x - potW * 0.38, y]], pot);
  rect(g, x - potW * 0.55, y - potH - h * 0.05, potW * 1.1, h * 0.07, shadeInk(pot, 0.2));
  return box(x - h * 0.4, y - h, h * 0.8, h);
}

// ---------------------------------------------------------------- built places

/**
 * A house or shop front standing on (x, y) with width w and wall height h. roof: 'pitch' |
 * 'flat' | 'step' | 'round'. windows: [cols, rows]. awning: two recipes for a striped awning
 * over the ground floor. lit: 0..1 windows glowing (light ink) instead of paper.
 */
export function house(P, { x, y, w, h, wall = tint(R.accent, 0.55), roof = 'pitch', roofInk = R.key, windows = [3, 2], door = true, awning = null, lit = 0, seed = 'house', chimney = true, detail = 1 } = {}) {
  const g = P.g;
  rect(g, x, y - h, w, h, wall);
  // Roof.
  if (roof === 'pitch') {
    const rh = w * 0.42;
    poly(g, [[x - w * 0.06, y - h], [x + w / 2, y - h - rh], [x + w * 1.06, y - h]], roofInk);
    if (chimney && random(seed, 1) > 0.35) rect(g, x + w * 0.68, y - h - rh * 0.85, w * 0.1, rh * 0.5, roofInk);
  } else if (roof === 'step') {
    const sh = w * 0.1;
    for (let i = 0; i < 3; i++) rect(g, x + w * (0.12 * i), y - h - sh * (i + 1), w * (1 - 0.24 * i), sh + 1, wall);
  } else if (roof === 'round') {
    g.beginPath(); g.arc(x + w / 2, y - h, w / 2, Math.PI, 0); fill(g, roofInk);
  } else {
    rect(g, x - w * 0.03, y - h - w * 0.05, w * 1.06, w * 0.06, roofInk);
  }
  // Shadow side: a key overprint down the right edge.
  P.over(c => rect(c, x + w * 0.84, y - h, w * 0.16, h, [0.25, 0, 0]));
  // Windows: paper (or lit) panes with a key cross.
  const [cols, rowsN] = windows;
  const top = y - h + h * 0.1, bottom = y - (awning || door ? h * 0.38 : h * 0.12);
  const ww = w / (cols * 1.9 + 0.9), wh = Math.min(ww * 1.5, (bottom - top) / (rowsN * 1.35));
  for (let r = 0; r < rowsN; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + ww * 0.9 + c * ww * 1.9 + ww * 0.05, wy = top + r * (bottom - top) / rowsN;
      const on = random(seed, 10 + r * 9 + c) < lit;
      // Far away a window is one dark pane; near, a light pane with its cross.
      if (detail < 0.6) { rect(g, wx, wy, ww, wh, on ? R.light : tint(R.key, 0.8)); continue; }
      rect(g, wx, wy, ww, wh, on ? R.light : PAPER);
      rect(g, wx + ww * 0.46, wy, ww * 0.08, wh, tint(R.key, 0.7));
      rect(g, wx, wy + wh * 0.45, ww, wh * 0.08, tint(R.key, 0.7));
    }
  }
  // Ground floor.
  if (awning) {
    const ay = y - h * 0.34, n = Math.max(4, Math.round(w / (P.u * 2.2)));
    for (let i = 0; i < n; i++) poly(g, [[x + (w * i) / n, ay - h * 0.06], [x + (w * (i + 1)) / n, ay - h * 0.06], [x + (w * (i + 1)) / n + w * 0.02, ay + h * 0.03], [x + (w * i) / n + w * 0.02, ay + h * 0.03]], awning[i % 2]);
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + (w * (i + 0.5)) / n + w * 0.02, ay + h * 0.03, w / n / 2, 0, Math.PI); fill(g, awning[i % 2]); }
    rect(g, x + w * 0.08, ay + h * 0.08, w * 0.5, h * 0.22, PAPER);
    P.over(c => rect(c, x + w * 0.08, ay + h * 0.08, w * 0.5, h * 0.07, tint(R.light, 0.6)));
  }
  if (door) rect(g, x + w * (awning ? 0.66 : 0.4), y - h * 0.27, w * 0.2, h * 0.27, tint(R.key, 0.85));
  return box(x, y - h - w * 0.42, w, h + w * 0.42);
}

function fill(g, recipe) { g.fillStyle = ink(...recipe); g.fill(); }

/**
 * A street of houses from x0 to x1 on y, of mixed heights (`h`: [min, max] px) and roofs.
 * `detail` below 0.6 draws far houses: plain dark windows, no window crosses.
 */
export function street(P, { x0, x1, y, h = [180, 300], seed = 'street', walls = [tint(R.accent, 0.55), tint(R.accentLight, 0.45), tint(R.key, 0.4), tint(R.keyLight, 0.45), tint(R.light, 0.7)], shops = 0.4, lit = 0, detail = 1 } = {}) {
  let x = x0, i = 0;
  const out = [];
  while (x < x1) {
    const w = P.u * (13 + 9 * random(seed, i));
    const hh = lerp(h[0], h[1], random(seed, i + 100));
    const roof = ['pitch', 'flat', 'step', 'pitch', 'round'][Math.floor(random(seed, i + 200) * 5)];
    const shop = random(seed, i + 300) < shops;
    house(P, { x, y, w, h: hh, wall: walls[i % walls.length], roof, roofInk: random(seed, i + 400) < 0.5 ? R.key : tint(R.keyAccent, 0.85), windows: [w > P.u * 17 ? 3 : 2, hh > P.u * 22 ? 3 : 2], awning: shop ? [R.accent, PAPER] : null, lit, seed: `${seed}-${i}`, detail });
    out.push({ x, w, h: hh });
    x += w + P.u * 0.6;
    i++;
  }
  return out;
}

/** A city skyline: blocks with rows of knocked-out windows, one recipe, on y. */
export function skyline(P, { x0, x1, y, hmin = 120, hmax = 360, recipe = tint(R.key, 0.7), seed = 'skyline', windows = PAPER, depth = 1 } = {}) {
  const g = P.g;
  let x = x0, i = 0;
  while (x < x1) {
    const w = P.u * (5 + 7 * random(seed, i));
    const h = lerp(hmin, hmax, random(seed, i + 50) ** 1.4);
    rect(g, x, y - h, w, h + 2, recipe);
    if (random(seed, i + 70) < 0.25) rect(g, x + w * 0.45, y - h - h * 0.12, w * 0.08, h * 0.12, recipe);
    if (windows && w > P.u * 6) {
      const cols = Math.floor(w / (P.u * 1.6)), rowsN = Math.floor(h / (P.u * 2.4));
      for (let r = 1; r < rowsN; r++) for (let c = 0; c < cols; c++) {
        if (random(seed, i * 977 + r * 31 + c) < 0.35) continue;
        rect(g, x + P.u * 0.8 + c * P.u * 1.6, y - h + r * P.u * 2.4, P.u * 0.7, P.u * 1.1, windows);
      }
    }
    x += w + P.u * (random(seed, i + 90) < 0.3 ? 1.2 : 0.1) * depth;
    i++;
  }
  return box(x0, y - hmax, x1 - x0, hmax);
}

/** A lighthouse on (x, y), `h` tall, striped, with a turning beam printed in grain. */
export function lighthouse(P, { x, y, h, body = PAPER, stripe = R.accent, time = 0, beam = true } = {}) {
  const g = P.g, wb = h * 0.17, wt = h * 0.11;
  const tower = [[x - wb / 2, y], [x - wt / 2, y - h * 0.78], [x + wt / 2, y - h * 0.78], [x + wb / 2, y]];
  poly(g, tower, body);
  g.save(); g.beginPath(); g.moveTo(...tower[0]); tower.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); g.clip();
  for (let i = 0; i < 4; i++) rect(g, x - wb, y - h * (0.12 + i * 0.19), wb * 2, h * 0.09, stripe);
  P.over(c => rect(c, x + wb * 0.05, y - h, wb, h, [0.22, 0, 0]));
  g.restore();
  rect(g, x - wt * 0.75, y - h * 0.8, wt * 1.5, h * 0.035, R.key);
  rect(g, x - wt * 0.42, y - h * 0.92, wt * 0.84, h * 0.12, R.light);
  poly(g, [[x - wt * 0.6, y - h * 0.92], [x, y - h], [x + wt * 0.6, y - h * 0.92]], R.key);
  if (beam) {
    const a = Math.sin(time * 0.6) * 0.5 + 0.2, L = h * 2.2;
    P.grain(() => P.over(c => {
      const grad = c.createLinearGradient(x, y - h * 0.86, x + Math.cos(a) * L, y - h * 0.86 + Math.sin(a) * L * 0.25);
      grad.addColorStop(0, ink(0, 0, 0.75)); grad.addColorStop(1, ink(0, 0, 0));
      c.fillStyle = grad;
      c.beginPath(); c.moveTo(x, y - h * 0.86);
      c.lineTo(x + Math.cos(a - 0.09) * L, y - h * 0.86 + Math.sin(a - 0.09) * L * 0.25);
      c.lineTo(x + Math.cos(a + 0.09) * L, y - h * 0.86 + Math.sin(a + 0.09) * L * 0.25);
      c.closePath(); c.fill();
    }));
  }
  return box(x - wb / 2, y - h, wb, h);
}

// ---------------------------------------------------------------- water and vehicles

/**
 * A body of water from y to y + h: a flat tint with ripple dashes drifting on twos. For the
 * plates' own reflection pass `water: {y, bottom}` to P.print as well.
 */
export function water(P, { x0 = 0, x1 = P.width, y, h, recipe = tint(R.key, 0.45), ripple = tint(R.key, 0.85), time = 0, seed = 'water', count = 40 } = {}) {
  const g = P.g, t = twos(time);
  rect(g, x0, y, x1 - x0, h, recipe);
  for (let i = 0; i < count; i++) {
    const u = random(seed, i) ** 1.3;
    const yy = y + h * (0.06 + 0.9 * u);
    const len = P.u * (2 + 7 * random(seed, i + 40)) * (0.6 + u);
    const span = x1 - x0 + len;
    const xx = x0 - len + ((random(seed, i + 80) * span + t * P.u * (1.2 + u * 2)) % span);
    rect(g, xx, yy, len, P.u * (0.18 + 0.25 * u), ripple);
  }
  return box(x0, y, x1 - x0, h);
}

/** A wooden pier from x0 to x1, its deck on y (`h` thick), posts down to the water at `depth`. */
export function pier(P, { x0, x1, y, h = P.u * 1.2, depth = P.u * 5, recipe = R.key, posts = 6 } = {}) {
  const g = P.g, step = (x1 - x0) / Math.max(1, posts - 1);
  for (let i = 0; i < posts; i++) rect(g, x0 + i * step - h * 0.35 + (i === posts - 1 ? -h * 0.4 : 0), y, h * 0.7, depth, recipe);
  rect(g, x0 - h * 0.4, y - h, x1 - x0 + h * 0.8, h, recipe);
  // A rail along the far edge.
  for (let i = 0; i < posts; i++) rect(g, x0 + i * step - h * 0.2, y - h * 3.4, h * 0.4, h * 2.6, recipe);
  rect(g, x0 - h * 0.2, y - h * 3.6, x1 - x0 + h * 0.4, h * 0.45, recipe);
  return box(x0, y - h * 3.6, x1 - x0, h * 3.6 + depth);
}

/**
 * A strip of wildflowers along y from x0 to x1: stems of green, heads of paper, the light ink and
 * the accent, nodding on twos. `size` is the tallest stem.
 */
export function flowers(P, { x0, x1, y, size = P.u * 5, count = 24, time = 0, seed = 'flowers', heads = [R.accent, R.light, PAPER, R.accent, R.light] } = {}) {
  const g = P.g, t = twos(time);
  for (let i = 0; i < count; i++) {
    const x = x0 + (x1 - x0) * ((i + random(seed, i) * 0.8) / count);
    const s = size * (0.55 + 0.45 * random(seed, i + 40));
    const nod = Math.sin(t * 1.6 + random(seed, i + 80) * TAU) * s * 0.08;
    const top = [x + nod, y - s];
    curve(g, [[x, y + 2], [x + nod * 0.3, y - s * 0.5], top], Math.max(1.5, s * 0.06), R.keyLight);
    if (random(seed, i + 120) < 0.5) ellipse(g, x + s * 0.12, y - s * 0.35, s * 0.14, s * 0.05, -0.5, R.keyLight);
    const head = heads[i % heads.length], r = s * (0.13 + 0.05 * random(seed, i + 160));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i; circle(g, top[0] + Math.cos(a) * r * 0.8, top[1] + Math.sin(a) * r * 0.8, r * 0.62, head); }
    circle(g, top[0], top[1], r * 0.45, head === R.light ? R.accent : R.light);
  }
  return box(x0, y - size, x1 - x0, size);
}

/** A street lamp on (x, y), `h` tall; `on` 0..1 lights its globe and a grain pool around it. */
export function streetLamp(P, { x, y, h, body = R.key, on = 1, glowInk = R.light } = {}) {
  const g = P.g, r = h * 0.07;
  if (on > 0) {
    P.grain(() => P.over(c => {
      const grad = c.createRadialGradient(x, y - h + r, r, x, y - h + r, h * 0.55);
      grad.addColorStop(0, ink(...glowInk.map(v => v * 0.85 * on)));
      grad.addColorStop(1, ink(0, 0, 0));
      c.fillStyle = grad;
      c.beginPath(); c.arc(x, y - h + r, h * 0.55, 0, TAU); c.fill();
    }));
  }
  rect(g, x - h * 0.02, y - h + r, h * 0.04, h - r, body);
  rect(g, x - h * 0.07, y - h * 0.06, h * 0.14, h * 0.06, body);
  circle(g, x, y - h + r, r, on > 0.5 ? glowInk : PAPER);
  poly(g, [[x - r * 1.3, y - h + r * 0.2], [x, y - h - r * 0.9], [x + r * 1.3, y - h + r * 0.2]], body);
  return box(x - r * 1.3, y - h - r, r * 2.6, h + r);
}

/** A boat floating at (x, y) (the waterline), `s` long, bobbing on twos. kind: 'sail' | 'motor'. */
export function boat(P, { x, y, s, kind = 'sail', hull = R.key, sail = PAPER, accent = R.accent, time = 0, seed = 'boat' } = {}) {
  const g = P.g, t = twos(time);
  const bob = Math.sin(t * 1.7 + random(seed, 0) * TAU) * s * 0.02, tilt = Math.sin(t * 1.3 + random(seed, 1) * TAU) * 0.03;
  g.save(); g.translate(x, y + bob); g.rotate(tilt);
  poly(g, [[-s / 2, -s * 0.14], [s / 2, -s * 0.16], [s * 0.38, s * 0.04], [-s * 0.4, s * 0.04]], hull);
  rect(g, -s * 0.46, -s * 0.17, s * 0.92, s * 0.035, accent);
  // Two offset rows of wake pick up the hull and the sky.
  for (let i = 0; i < 12; i++) {
    const k = (i / 12 + t * 0.32) % 1;
    const px = (-0.29 - k * 0.86) * s, py = (0.063 + k * (i % 2 ? 0.19 : 0.08)) * s;
    line(g, [[px, py], [px - (1 - k) * s * 0.14, py]], 0.024 * s, i % 2 ? PAPER : tint(R.key, 0.53));
  }
  for (let i = -2; i <= 2; i++) circle(g, i * s * 0.13, -s * 0.053, s * 0.024, PAPER);
  if (kind === 'sail') {
    line(g, [[0, -s * 0.15], [0, -s * 0.95]], s * 0.025, R.key);
    poly(g, [[s * 0.02, -s * 0.92], [s * 0.36, -s * 0.2], [s * 0.02, -s * 0.2]], sail);
    poly(g, [[-s * 0.02, -s * 0.8], [-s * 0.02, -s * 0.22], [-s * 0.3, -s * 0.22]], accent);
    P.over(() => poly(g, [[s*0.02, -s*0.92], [s*0.12, -s*0.2], [s*0.02, -s*0.2]], tint(R.key, 0.28)));
    const flutter = Math.sin(t * 5) * 0.042;
    poly(g, [[0, -s * 0.95], [-s * 0.28, (-0.93 + flutter) * s], [0, -s * 0.82]], accent);
  } else {
    rect(g, -s * 0.25, -s * 0.38, s * 0.34, s * 0.22, PAPER);
    rect(g, -s * 0.2, -s * 0.33, s * 0.1, s * 0.08, tint(R.key, 0.6));
    rect(g, -s * 0.05, -s * 0.33, s * 0.1, s * 0.08, tint(R.key, 0.6));
    rect(g, s * 0.1, -s * 0.5, s * 0.06, s * 0.14, accent);
  }
  g.restore();
  return box(x - s / 2, y - s, s, s * 1.05);
}

/** A tram or bus on (x, y) (rails), w long. Wheels turn with x. */
export function tram(P, { x, y, w, body = R.light, band = R.accent, roofInk = R.key, pantograph = true } = {}) {
  const g = P.g, h = w * 0.3;
  rrect(g, x, y - h - w * 0.03, w, h, w * 0.04, body);
  rect(g, x, y - h * 0.38 - w * 0.03, w, h * 0.14, band);
  const n = 5;
  for (let i = 0; i < n; i++) rrect(g, x + w * (0.06 + i * 0.18), y - h * 0.9 - w * 0.03, w * 0.13, h * 0.38, w * 0.012, PAPER);
  rect(g, x + w * 0.02, y - h - w * 0.05, w * 0.96, w * 0.03, roofInk);
  if (pantograph) line(g, [[x + w * 0.45, y - h - w * 0.05], [x + w * 0.55, y - h - w * 0.2], [x + w * 0.4, y - h - w * 0.26]], w * 0.01, R.key);
  for (const fx of [0.16, 0.84]) { circle(g, x + w * fx, y - w * 0.03, w * 0.045, R.key); circle(g, x + w * fx, y - w * 0.03, w * 0.017, PAPER); }
  P.over(c => rect(c, x, y - h * 0.2 - w * 0.03, w, h * 0.2, [0.25, 0, 0]));
  return box(x, y - h - w * 0.26, w, h + w * 0.26);
}

/** A small car on (x, y), w long, facing right (flip with facing: -1). */
export function car(P, { x, y, w, body = R.accent, facing = 1 } = {}) {
  const g = P.g, h = w * 0.32;
  g.save(); g.translate(x + w / 2, y); g.scale(facing, 1);
  rrect(g, -w / 2, -h * 0.95, w, h * 0.6, h * 0.18, body);
  poly(g, [[-w * 0.28, -h * 0.95], [-w * 0.16, -h * 1.45], [w * 0.18, -h * 1.45], [w * 0.32, -h * 0.95]], body);
  poly(g, [[-w * 0.22, -h * 0.98], [-w * 0.13, -h * 1.35], [-w * 0.01, -h * 1.35], [-w * 0.01, -h * 0.98]], PAPER);
  poly(g, [[w * 0.03, -h * 0.98], [w * 0.03, -h * 1.35], [w * 0.16, -h * 1.35], [w * 0.26, -h * 0.98]], PAPER);
  rect(g, w * 0.4, -h * 0.82, w * 0.08, h * 0.12, R.light);
  for (const fx of [-0.3, 0.3]) { circle(g, w * fx, -h * 0.32, h * 0.3, R.key); circle(g, w * fx, -h * 0.32, h * 0.11, PAPER); }
  g.restore();
  return box(x, y - h * 1.45, w, h * 1.45);
}

// ---------------------------------------------------------------- people

/**
 * A person standing on (x, y), `h` tall. pose: 'stand' | 'walk' | 'run' | 'wave' | 'point' |
 * 'carry' | 'cheer' | 'think' | 'sit'. facing: 1 (right), -1 (left), 0 (to the viewer). `time`
 * drives the walk cycle and gestures, stepped on twos. look: {skin, hair, hairStyle ('short' |
 * 'bob' | 'bun' | 'long' | 'curly' | 'ponytail' | 'cap' | 'beanie' | 'bald'), top, bottom,
 * shoes, skirt, shorts, sleeves ('long' | 'short'), coat, bag, glasses, beard}. Skin prints in
 * grain. Returns the box and the hand positions ({hands: [[x, y], [x, y]]}) for props.
 */
export function person(P, { x, y, h, pose = 'stand', facing = 1, time = 0, speed = 1, look = {}, seed = 'person', halo = 2.5 } = {}) {
  const pick = (list, i) => list[Math.floor(random(seed, i) * list.length)];
  const L = {
    skin: pick(SKIN, 1),
    hair: pick(HAIR, 2),
    hairStyle: pick(['short', 'bob', 'bun', 'long', 'curly', 'ponytail', 'cap', 'short'], 3),
    top: pick([R.accent, R.key, R.light, R.accentLight, R.keyLight, [0.5, 1, 0], [0, 0.5, 1]], 4),
    bottom: pick([R.key, R.keyAccent, [1, 0.45, 0], [0.55, 0, 1]], 5),
    shoes: R.keyAccent,
    sleeves: 'long',
    ...look,
  };
  const out = { hands: [] };
  const draw = () => drawPerson(P, x, y, h, pose, facing, twos(time) * speed, L, seed, out);
  if (halo > 0) P.layer(draw, halo); else draw();
  return { x: x - h * 0.28, y: y - h, w: h * 0.56, h, hands: out.hands };
}

/** A tapered limb from a (width wa) to b (width wb), round at both ends. */
function taper(g, a, b, wa, wb, recipe) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d, ny = dx / d;
  g.beginPath();
  g.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2);
  g.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
  g.arc(b[0], b[1], wb / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
  g.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2);
  g.arc(a[0], a[1], wa / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true);
  g.closePath();
  g.fillStyle = ink(...recipe); g.fill();
}

function drawPerson(P, x, y, h, pose, facing, t, L, seed, out) {
  const g = P.g;
  const side = facing !== 0, f = facing || 1;
  const u = h / 100;
  const skin = (draw) => P.grain(draw);
  const run = pose === 'run';
  const walking = pose === 'walk' || run;
  const sitting = pose === 'sit';
  const phase = t * (run ? 11 : 7.2) + random(seed, 9) * TAU;
  const stride = run ? 19 : 13;
  const bounce = walking ? -Math.abs(Math.sin(phase)) * u * (run ? 3 : 1.6) : sitting ? 0 : Math.sin(t * 2.1 + random(seed, 8) * 6) * u * 0.45;
  const hipY = y - u * (sitting ? 27 : 47) + bounce;
  const lean = run ? f * u * 4 : 0;
  const shoulderY = hipY - u * 31;
  const shX = x + lean + (side ? f * u * 1 : 0);
  const headR = u * 6.9;
  const headX = shX + (side ? f * u * 1.6 : 0) + lean * 0.4;
  const headY = shoulderY - u * 11.6;
  const shade = c => [Math.min(1, c[0] + 0.32), c[1], c[2]];

  // Legs: hip, knee and foot for each side (-1 and 1).
  const legs = [-1, 1].map(k => {
    const hip = [x + (side ? k * u * 1.2 : k * u * 4.6), hipY];
    let foot;
    if (sitting) foot = [hip[0] + (side ? f * u * 21 : k * u * 3), y];
    else if (walking) {
      const p = phase + (k > 0 ? Math.PI : 0);
      foot = [x + (side ? f * Math.cos(p) * u * stride : k * u * 5), y - Math.max(0, Math.sin(p)) * u * (run ? 11 : 6)];
    } else foot = [hip[0] + (side ? k * u * 3.2 : k * u * 1.2), y];
    let knee;
    if (sitting) knee = side ? [hip[0] + f * u * 21, hipY - u * 1] : [hip[0] + k * u * 1, hipY + u * 7];
    else knee = reach(hip, foot, u * 23.5, u * 23.5, side ? f : -k)[0];
    return { k, hip, knee, foot };
  });
  // Arms: shoulder, elbow and hand for each side.
  const sway = Math.sin(t * 2.4 + random(seed, 7) * 6) * u * 1.2;
  const arms = [-1, 1].map(k => {
    const sh = [shX + (side ? k * u * 1.8 : k * u * 9.4), shoulderY + u * 2.2];
    const swing = walking ? Math.cos(phase + (k > 0 ? 0 : Math.PI)) * u * (run ? 17 : 11) : 0;
    let hand = [sh[0] + (side ? f * swing + f * u * 1.5 : k * u * 3.4), sh[1] + u * 28 + (side ? 0 : sway * k * 0.3)];
    if (run) hand[1] -= u * 8;
    const wave = Math.sin(t * 9) * u * 5;
    if (pose === 'wave' && k > 0) hand = [sh[0] + (side ? f * u * 9 : u * 11) + wave, sh[1] - u * 24];
    if (pose === 'point' && k > 0) hand = [sh[0] + (side ? f : 1) * u * 29, sh[1] - u * 5];
    if (pose === 'cheer') hand = [sh[0] + (side ? f * u * 3 + k * u * 5 : k * u * 12), sh[1] - u * 26 + Math.sin(t * 8 + k) * u * 1.5];
    if (pose === 'carry') hand = [sh[0] + (side ? f * u * 17 : k * u * 7), sh[1] + u * 14];
    if (pose === 'think' && k > 0) hand = [headX + (side ? f * u * 4.5 : u * 3), headY + u * 8.5];
    if (sitting && !['wave', 'point', 'cheer', 'think'].includes(pose)) hand = [sh[0] + (side ? f * u * 14 : k * u * 6), hipY - u * 3];
    const bend = side ? -f : k;
    const [elbow, end] = reach(sh, hand, u * 15, u * 14.5, pose === 'think' && k > 0 ? -bend : bend);
    return { k, sh, elbow, hand: end };
  });
  out.hands = arms.map(a => a.hand);

  const back = side ? -f : 0;
  const legInk = (dark) => dark ? shade(L.bottom) : L.bottom;
  const drawLeg = (leg, dark) => {
    const bare = L.skirt || L.shorts;
    const upper = L.skirt ? L.skin : L.bottom;
    const lower = bare ? L.skin : L.bottom;
    const paint = (c, d) => d ? shade(c) : c;
    if (L.shorts) {
      taper(g, leg.hip, [lerp(leg.hip[0], leg.knee[0], 0.55), lerp(leg.hip[1], leg.knee[1], 0.55)], u * 9.4, u * 8.2, paint(L.bottom, dark));
      skin(() => { taper(g, [lerp(leg.hip[0], leg.knee[0], 0.5), lerp(leg.hip[1], leg.knee[1], 0.5)], leg.knee, u * 6.2, u * 5.4, paint(L.skin, dark)); taper(g, leg.knee, leg.foot, u * 5.4, u * 4, paint(L.skin, dark)); });
    } else if (L.skirt) {
      skin(() => { taper(g, leg.hip, leg.knee, u * 6.4, u * 5.2, paint(upper, dark)); taper(g, leg.knee, leg.foot, u * 5.2, u * 3.9, paint(lower, dark)); });
    } else {
      taper(g, leg.hip, leg.knee, u * 9.2, u * 7.2, legInk(dark));
      taper(g, leg.knee, leg.foot, u * 7.2, u * 5.8, legInk(dark));
    }
    // Shoe: a little wedge pointing the way the figure faces.
    const toe = side ? f : 0;
    g.beginPath();
    g.ellipse(leg.foot[0] + toe * u * 2.6, leg.foot[1] - u * 1.5, u * (side ? 5.2 : 3.4), u * 2.2, 0, Math.PI, 0);
    g.lineTo(leg.foot[0] + toe * u * 2.6 + u * (side ? 5.2 : 3.4), leg.foot[1]);
    g.lineTo(leg.foot[0] + toe * u * 2.6 - u * (side ? 5.2 : 3.4), leg.foot[1]);
    g.closePath(); g.fillStyle = ink(...(dark ? shade(L.shoes) : L.shoes)); g.fill();
  };
  const drawArm = (arm, dark) => {
    const sleeve = dark ? shade(L.top) : L.top, bare = dark ? shade(L.skin) : L.skin;
    if (L.sleeves === 'short') {
      const mid = [lerp(arm.sh[0], arm.elbow[0], 0.6), lerp(arm.sh[1], arm.elbow[1], 0.6)];
      skin(() => { taper(g, mid, arm.elbow, u * 4.6, u * 4.2, bare); taper(g, arm.elbow, arm.hand, u * 4.2, u * 3.4, bare); });
      taper(g, arm.sh, mid, u * 6.6, u * 6, sleeve);
    } else {
      taper(g, arm.sh, arm.elbow, u * 6.2, u * 5.4, sleeve);
      taper(g, arm.elbow, arm.hand, u * 5.4, u * 4.4, sleeve);
    }
    skin(() => ellipse(g, arm.hand[0], arm.hand[1] + u * 0.6, u * 2.3, u * 2.8, 0, bare));
  };

  // Back limbs first, a shade darker.
  if (side) {
    drawArm(arms.find(a => a.k === back), true);
    drawLeg(legs.find(l => l.k === back), true);
    drawLeg(legs.find(l => l.k !== back), false);
  } else legs.forEach(l => drawLeg(l, false));

  // Torso: rounded shoulders, a waist, the hem over the hips (longer for a coat).
  const sw = side ? u * 6.8 : u * 10.6, ww = side ? u * 6 : u * 8.2, hw = side ? u * 6.8 : u * 9;
  const hem = hipY + u * (L.coat ? 16 : 3);
  const cx = shX;
  g.beginPath();
  g.moveTo(cx - sw + u * 3.2, shoulderY - u * 0.6);
  g.lineTo(cx + sw - u * 3.2, shoulderY - u * 0.6);
  g.quadraticCurveTo(cx + sw, shoulderY - u * 0.4, cx + sw, shoulderY + u * 4);
  g.quadraticCurveTo(cx + ww, hipY - u * 10, (x + lean * 0.3) + hw + (L.coat ? u * 2 : 0), hem);
  g.lineTo((x + lean * 0.3) - hw - (L.coat ? u * 2 : 0), hem);
  g.quadraticCurveTo(cx - ww, hipY - u * 10, cx - sw, shoulderY + u * 4);
  g.quadraticCurveTo(cx - sw, shoulderY - u * 0.4, cx - sw + u * 3.2, shoulderY - u * 0.6);
  g.closePath();
  g.fillStyle = ink(...L.top); g.fill();
  if (L.skirt && !sitting) {
    const sk = (x + lean * 0.3);
    poly(g, [[sk - hw * 0.95, hipY - u * 1], [sk + hw * 0.95, hipY - u * 1], [sk + hw * 1.45, hipY + u * 19], [sk - hw * 1.45, hipY + u * 19]], L.bottom);
  }
  // Neckline: a little skin wedge.
  skin(() => poly(g, side ? [[headX - f * u * 2.2, shoulderY - u * 2], [headX + f * u * 2.4, shoulderY - u * 2], [headX + f * u * 1.6, shoulderY + u * 1.6]] : [[cx - u * 2.6, shoulderY - u * 1.2], [cx + u * 2.6, shoulderY - u * 1.2], [cx, shoulderY + u * 3]], L.skin));
  if (L.bag) {
    const bx = x - f * u * (side ? 6 : 10);
    line(g, [[shX + f * u * 3, shoulderY], [bx, hipY - u * 6]], u * 1.4, shade(L.bag));
    rrect(g, bx - u * 5.5, hipY - u * 7, u * 11, u * 9, u * 2, L.bag);
  }
  // Head: neck, back hair, face, front hair.
  skin(() => rect(g, headX - u * 2.4 - (side ? f * u * 0.8 : 0), headY + headR * 0.55, u * 4.8, u * 5.6, L.skin));
  hairBack(g, headX, headY, headR, L, f, side);
  skin(() => {
    circle(g, headX, headY, headR, L.skin);
    if (side) circle(g, headX + f * headR * 0.86, headY + headR * 0.16, headR * 0.24, L.skin);
  });
  if (L.beard) {
    g.save(); g.beginPath(); g.arc(headX, headY, headR * 1.02, 0, TAU); g.clip();
    poly(g, side ? [[headX - f * headR * 0.6, headY + headR * 0.1], [headX + f * headR * 1.1, headY + headR * 0.35], [headX + f * headR * 0.4, headY + headR * 1.1], [headX - f * headR * 0.5, headY + headR * 0.9]] : [[headX - headR, headY + headR * 0.1], [headX + headR, headY + headR * 0.1], [headX + headR * 0.6, headY + headR * 1.1], [headX - headR * 0.6, headY + headR * 1.1]], L.hair);
    g.restore();
  }
  hairFront(g, headX, headY, headR, L, f, side);
  // Face: dot eyes and a soft blush where they read.
  if (h > P.u * 6.5) {
    const eye = Math.max(1.3, headR * 0.12);
    const blink = Math.floor(t * 12 + random(seed, 6) * 40) % 47 === 0 ? 0.25 : 1;
    if (side) ellipse(g, headX + f * headR * 0.5, headY - headR * 0.04, eye, eye * 1.15 * blink, 0, R.keyAccent);
    else for (const k of [-1, 1]) ellipse(g, headX + k * headR * 0.36, headY - headR * 0.04, eye, eye * 1.15 * blink, 0, R.keyAccent);
    P.grain(() => P.over(c => circle(c, headX + (side ? f * headR * 0.3 : headR * 0.52), headY + headR * 0.36, headR * 0.22, [0, 0.45, 0])));
    if (!side) P.grain(() => P.over(c => circle(c, headX - headR * 0.52, headY + headR * 0.36, headR * 0.22, [0, 0.45, 0])));
    if (L.glasses) {
      g.lineWidth = Math.max(1, headR * 0.1); g.strokeStyle = ink(...R.keyAccent);
      const gx = side ? [headX + f * headR * 0.5] : [headX - headR * 0.36, headX + headR * 0.36];
      gx.forEach(gxx => { g.beginPath(); g.arc(gxx, headY - headR * 0.04, headR * 0.26, 0, TAU); g.stroke(); });
      if (!side) { g.beginPath(); g.moveTo(headX - headR * 0.1, headY - headR * 0.06); g.lineTo(headX + headR * 0.1, headY - headR * 0.06); g.stroke(); }
    }
  }
  // Front arms last.
  if (side) drawArm(arms.find(a => a.k !== back), false);
  else arms.forEach(a => drawArm(a, false));
}

function hairBack(g, x, y, r, L, f, side) {
  const c = L.hair, s = side ? f : 0;
  if (L.hairStyle === 'long') rrect(g, x - r * 1.06 - s * r * 0.3, y - r * 0.5, r * 2.12, r * 2.5, r * 0.7, c);
  if (L.hairStyle === 'bob') rrect(g, x - r * 1.1 - s * r * 0.22, y - r * 0.55, r * 2.2, r * 1.6, r * 0.55, c);
  if (L.hairStyle === 'curly') for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; circle(g, x + Math.cos(a) * r * 0.92 - s * r * 0.2, y - r * 0.2 + Math.sin(a) * r * 0.86, r * 0.42, c); }
  if (L.hairStyle === 'bun') circle(g, x - s * r * 0.9, y - r * (side ? 0.5 : 1.08), r * 0.46, c);
  if (L.hairStyle === 'ponytail') {
    if (side) { g.beginPath(); g.moveTo(x - f * r * 0.7, y - r * 0.6); g.quadraticCurveTo(x - f * r * 2.1, y - r * 0.2, x - f * r * 1.5, y + r * 1.6); g.quadraticCurveTo(x - f * r * 1.1, y + r * 0.4, x - f * r * 0.5, y + r * 0.1); g.closePath(); g.fillStyle = ink(...c); g.fill(); }
    else circle(g, x, y - r * 1.1, r * 0.38, c);
  }
}
function hairFront(g, x, y, r, L, f, side) {
  const c = L.hair, s = side ? f : 0;
  if (L.hairStyle === 'bald') return;
  if (L.hairStyle === 'cap' || L.hairStyle === 'beanie') {
    g.beginPath(); g.arc(x, y - r * 0.12, r * 1.05, Math.PI, 0); g.closePath(); g.fillStyle = ink(...c); g.fill();
    if (L.hairStyle === 'cap') poly(g, side ? [[x + f * r * 0.1, y - r * 0.22], [x + f * r * 1.75, y - r * 0.08], [x + f * r * 0.1, y + r * 0.02]] : [[x - r * 0.95, y - r * 0.18], [x + r * 0.95, y - r * 0.18], [x + r * 0.75, y + r * 0.04], [x - r * 0.75, y + r * 0.04]], shadeInk(c, 0.25));
    else { rect(g, x - r * 1.08, y - r * 0.32, r * 2.16, r * 0.32, shadeInk(c, 0.25)); circle(g, x, y - r * 1.2, r * 0.3, c); }
    return;
  }
  // A cap of hair over the crown with a parting toward the face.
  g.save();
  g.beginPath(); g.arc(x, y, r * 1.08, 0, TAU); g.clip();
  g.beginPath();
  if (side) {
    g.moveTo(x - f * r * 1.3, y + r * 0.45);
    g.lineTo(x - f * r * 1.3, y - r * 1.3);
    g.lineTo(x + f * r * 1.3, y - r * 1.3);
    g.lineTo(x + f * r * 1.3, y - r * 0.5);
    g.quadraticCurveTo(x + f * r * 0.3, y - r * 0.62, x - f * r * 0.02, y + r * 0.05);
    g.quadraticCurveTo(x - f * r * 0.28, y + r * 0.5, x - f * r * 1.3, y + r * 0.45);
  } else {
    g.moveTo(x - r * 1.3, y + r * 0.15);
    g.lineTo(x - r * 1.3, y - r * 1.3);
    g.lineTo(x + r * 1.3, y - r * 1.3);
    g.lineTo(x + r * 1.3, y + r * 0.15);
    g.quadraticCurveTo(x + r * 0.85, y - r * 0.45, x + r * 0.15, y - r * 0.5);
    g.quadraticCurveTo(x - r * 0.75, y - r * 0.62, x - r * 1.3, y + r * 0.15);
  }
  g.fillStyle = ink(...c); g.fill();
  g.restore();
  if (L.hairStyle === 'curly') for (let i = 0; i < 5; i++) circle(g, x - r * 0.8 + i * r * 0.4 - s * r * 0.2, y - r * 0.82 - Math.sin(i * 1.3) * r * 0.08, r * 0.34, c);
}

// ---------------------------------------------------------------- things

/** A table or desk on (x, y) (the floor), w wide, top at `h`. Returns the top's y. */
export function table(P, { x, y, w, h, top = R.accent, legs = R.key } = {}) {
  const g = P.g;
  rect(g, x, y - h, w, h * 0.08, top);
  P.over(c => rect(c, x, y - h + h * 0.05, w, h * 0.03, [0.3, 0, 0]));
  rect(g, x + w * 0.05, y - h * 0.92, w * 0.03, h * 0.92, legs);
  rect(g, x + w * 0.92, y - h * 0.92, w * 0.03, h * 0.92, legs);
  return { ...box(x, y - h, w, h), top: y - h };
}

/** A laptop on (x, y) (the table top), w wide; the screen shows `screen` (a recipe) or a chart. */
export function laptop(P, { x, y, w, screen = tint(R.light, 0.8), open = 1 } = {}) {
  const g = P.g, h = w * 0.62 * open;
  rrect(g, x - w / 2, y - h, w, h, w * 0.03, R.key);
  rect(g, x - w * 0.44, y - h + w * 0.05, w * 0.88, h - w * 0.1, screen);
  rect(g, x - w * 0.6, y - w * 0.035, w * 1.2, w * 0.035, tint(R.key, 0.7));
  return box(x - w * 0.6, y - h, w * 1.2, h);
}

/** A cup on (x, y), `s` tall, with steam curling up in grain. */
export function cup(P, { x, y, s, body = R.accent, steam = true, time = 0 } = {}) {
  const g = P.g, t = twos(time);
  poly(g, [[x - s * 0.4, y - s], [x + s * 0.4, y - s], [x + s * 0.32, y], [x - s * 0.32, y]], body);
  g.lineWidth = s * 0.12; g.strokeStyle = ink(...body);
  g.beginPath(); g.arc(x + s * 0.45, y - s * 0.55, s * 0.2, -Math.PI / 2, Math.PI / 2); g.stroke();
  if (steam) for (let i = 0; i < 2; i++) {
    const sx = x + (i - 0.5) * s * 0.3, wob = k => Math.sin(t * 3 + i * 2 + k) * s * 0.12;
    P.over(c => curve(c, [[sx, y - s * 1.1], [sx + wob(0), y - s * 1.45], [sx - wob(1), y - s * 1.8], [sx + wob(2), y - s * 2.1]], s * 0.08, tint(R.key, 0.45)));
  }
  return box(x - s * 0.5, y - s * 2.1, s * 1.1, s * 2.1);
}

/** A stack of books on (x, y), w wide, n high. */
export function books(P, { x, y, w, n = 4, seed = 'books' } = {}) {
  const inks = [R.key, R.accent, tint(R.keyLight, 0.8), R.light, tint(R.keyAccent, 0.8)];
  let top = y;
  for (let i = 0; i < n; i++) {
    const bh = w * (0.12 + 0.06 * random(seed, i)), bw = w * (0.82 + 0.18 * random(seed, i + 9));
    const bx = x - bw / 2 + (random(seed, i + 19) - 0.5) * w * 0.1;
    rect(P.g, bx, top - bh, bw, bh, inks[i % inks.length]);
    rect(P.g, bx + bw * 0.06, top - bh * 0.62, bw * 0.88, bh * 0.22, PAPER);
    top -= bh;
  }
  return box(x - w / 2, top, w, y - top);
}

/** A desk lamp on (x, y), `h` tall, its light falling as a grain cone. */
export function lamp(P, { x, y, h, body = R.key, on = 1, facing = 1 } = {}) {
  const g = P.g, f = facing;
  ellipse(g, x, y - h * 0.03, h * 0.18, h * 0.05, 0, body);
  line(g, [[x, y - h * 0.05], [x + f * h * 0.15, y - h * 0.6], [x + f * h * 0.45, y - h * 0.75]], h * 0.05, body);
  const hx = x + f * h * 0.5, hy = y - h * 0.72;
  poly(g, [[hx - f * h * 0.12, hy - h * 0.12], [hx + f * h * 0.1, hy - h * 0.02], [hx + f * h * 0.02, hy + h * 0.14], [hx - f * h * 0.2, hy + h * 0.04]], body);
  if (on > 0) P.grain(() => P.over(c => {
    const grad = c.createLinearGradient(hx, hy, hx + f * h * 0.3, y);
    grad.addColorStop(0, ink(0, 0, 0.9 * on)); grad.addColorStop(1, ink(0, 0, 0.05));
    c.fillStyle = grad;
    c.beginPath(); c.moveTo(hx - f * h * 0.06, hy + h * 0.08); c.lineTo(hx + f * h * 0.75, y); c.lineTo(hx - f * h * 0.45, y); c.closePath(); c.fill();
  }));
  return box(x - h * 0.2, y - h * 0.9, h * 0.8, h * 0.9);
}

/** A phone held upright at (x, y) (its centre), `h` tall. */
export function phone(P, { x, y, h, body = R.key, screen = tint(R.light, 0.75) } = {}) {
  rrect(P.g, x - h * 0.25, y - h / 2, h * 0.5, h, h * 0.07, body);
  rrect(P.g, x - h * 0.21, y - h * 0.44, h * 0.42, h * 0.84, h * 0.04, screen);
  return box(x - h * 0.25, y - h / 2, h * 0.5, h);
}

/** A coin or token: a disc with an inner ring knocked out. */
export function coin(P, { x, y, r, recipe = R.light, mark = R.accent } = {}) {
  circle(P.g, x, y, r, recipe);
  P.g.lineWidth = r * 0.1; P.g.strokeStyle = ink(...mark);
  P.g.beginPath(); P.g.arc(x, y, r * 0.72, 0, TAU); P.g.stroke();
  P.over(c => { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); circle(c, x + r * 0.6, y + r * 0.5, r * 0.9, [0.25, 0, 0]); c.restore(); });
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** A turning globe: ocean disc, continents as blobs sliding across, a shadow crescent. */
export function globe(P, { x, y, r, ocean = tint(R.key, 0.75), land = tint(R.keyLight, 0.85), time = 0, seed = 'globe' } = {}) {
  const g = P.g;
  circle(g, x, y, r, ocean);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  for (let i = 0; i < 7; i++) {
    const lon = ((random(seed, i) * 2.4 + time * 0.08) % 2.4) - 1.2;
    const lat = (random(seed, i + 10) - 0.5) * 1.5;
    const cx = x + Math.sin(lon) * r * 1.05, cy = y + lat * r * 0.7;
    const s = r * (0.18 + 0.2 * random(seed, i + 20)) * Math.max(0.2, Math.cos(lon));
    const pts = Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * TAU; const d = s * (0.7 + 0.5 * random(seed, i * 13 + k)); return [cx + Math.cos(a) * d * Math.cos(lon) * 1.1, cy + Math.sin(a) * d]; });
    blob(g, pts, land);
  }
  P.over(c => circle(c, x + r * 0.45, y + r * 0.1, r * 0.95, [0.32, 0, 0]));
  g.restore();
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** A gear wheel turning with time. */
export function gear(P, { x, y, r, teeth = 10, recipe = R.key, time = 0, speed = 0.5 } = {}) {
  const g = P.g, a0 = time * speed;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = a0 + (i / (teeth * 2)) * TAU, rr = i % 2 ? r * 0.82 : r;
    const da = (Math.PI / teeth) * 0.45;
    g.lineTo(x + Math.cos(a - da) * rr, y + Math.sin(a - da) * rr);
    g.lineTo(x + Math.cos(a + da) * rr, y + Math.sin(a + da) * rr);
  }
  g.closePath(); g.fillStyle = ink(...recipe); g.fill();
  circle(g, x, y, r * 0.32, PAPER);
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** A parcel or box on (x, y), w wide, with tape. */
export function parcel(P, { x, y, w, h = w * 0.75, body = tint(R.accentLight, 0.6), tape = tint(R.light, 0.9) } = {}) {
  rect(P.g, x - w / 2, y - h, w, h, body);
  rect(P.g, x - w * 0.08, y - h, w * 0.16, h, tape);
  P.over(c => rect(c, x + w * 0.3, y - h, w * 0.2, h, [0.25, 0, 0]));
  return box(x - w / 2, y - h, w, h);
}

// ---------------------------------------------------------------- data

/**
 * Bars standing on (x, y), `w` wide in all, `h` the tallest; `values` from 0 to 1. Each bar
 * rises with `progress` (0..1, staggered); `recipes` per bar (the highlighted one in accent).
 */
export function bars(P, { x, y, w, h, values, progress = 1, recipes = null, gap = 0.28, shadow = false } = {}) {
  const n = values.length, bw = w / (n + (n - 1) * gap);
  return values.map((v, i) => {
    const p = Math.max(0, Math.min(1, progress * (n * 0.35 + 1) - i * 0.35));
    const e = 1 - (1 - p) ** 3;
    const bh = h * v * e, bx = x + i * bw * (1 + gap);
    const recipe = recipes?.[i] || R.key;
    rect(P.g, bx, y - bh, bw, bh, recipe);
    if (shadow && bh > 0) P.over(c => rect(c, bx + bw * 0.84, y - bh, bw * 0.16, bh, [0.5, 0, 0]));
    return box(bx, y - bh, bw, bh);
  });
}

/**
 * A field of `count` dots in `cols` columns, the first `lit` in `litRecipe`: one in ten, a share.
 * `progress` (0..1) prints them in reading order.
 */
export function dotField(P, { x, y, w, count = 100, cols = 10, lit = 0, recipe = tint(R.key, 0.35), litRecipe = R.accent, progress = 1 } = {}) {
  const step = w / cols, r = step * 0.36, rowsN = Math.ceil(count / cols);
  for (let i = 0; i < count; i++) {
    const p = Math.max(0, Math.min(1, progress * (count + 8) - i));
    if (p <= 0) continue;
    const cx = x + (i % cols + 0.5) * step, cy = y + (Math.floor(i / cols) + 0.5) * step;
    circle(P.g, cx, cy, r * p, i < lit ? litRecipe : recipe);
  }
  return box(x, y, w, rowsN * step);
}

// ---------------------------------------------------------------- print furniture

/** A registration mark: printed on every plate, so misregistration shows in its own colours. */
export function regMark(P, { x, y, r }) {
  const g = P.g;
  g.lineWidth = Math.max(1.5, r * 0.08);
  g.strokeStyle = ink(1, 1, 1);
  g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
  return box(x - r, y - r, 2 * r, 2 * r);
}

/** Crop marks outside the corners of a box: hairlines on every plate, `len` long, `gap` off the box. */
export function cropMarks(P, { x, y, w, h, len = P.u * 2.4, gap = P.u * 0.9 }) {
  const g = P.g;
  g.lineWidth = Math.max(1.2, P.u * 0.13);
  g.strokeStyle = ink(1, 1, 1);
  g.beginPath();
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
    g.moveTo(cx + sx * gap, cy); g.lineTo(cx + sx * (gap + len), cy);
    g.moveTo(cx, cy + sy * gap); g.lineTo(cx, cy + sy * (gap + len));
  }
  g.stroke();
  return box(x - gap - len, y - gap - len, w + 2 * (gap + len), h + 2 * (gap + len));
}

/** A colour bar: each ink solid and at half, then every overprint, as a printer's control strip. */
export function colorBar(P, { x, y, w, h } = {}) {
  const swatches = [R.key, tint(R.key, 0.5), R.accent, tint(R.accent, 0.5), R.light, tint(R.light, 0.5), R.keyAccent, R.keyLight, R.accentLight, R.all];
  const sw = w / swatches.length;
  swatches.forEach((s, i) => rect(P.g, x + i * sw, y, sw - Math.max(1, sw * 0.08), h, s));
  return box(x, y, w, h);
}

// Each wing is a knockout. Leave a second, blue contour on the paper.
export function bee(P, { x, y, scale, time = 0 }) {
  const g = P.g;
  const t = twos(time);
  g.save();
  g.translate(x, y); g.rotate(-0.2 + 0.19 * Math.sin(t * 3)); g.scale(scale, scale);
  for (let i = 0; i < 2; i++) {
    const angle = -2.35 + i * 0.77 + Math.sin(t * 18) * 0.33;
    const wx = 0.18 + 0.68 * Math.cos(angle), wy = -0.12 + 0.68 * Math.sin(angle);
    ellipse(g, wx, wy, 0.8, 0.34, angle, R.key);
    ellipse(g, wx, wy, 0.76, 0.3, angle, PAPER);
    line(g, [[0.18, -0.12], [wx, wy]], 0.036, R.key);
  }
  ellipse(g, -0.13, 0, 0.94, 0.54, 0, R.key);
  g.save();
  g.beginPath(); g.ellipse(-0.13, 0, 0.87, 0.47, 0, 0, Math.PI * 2); g.clip();
  for (const i of [-0.74, -0.25, 0.24]) ellipse(g, i, 0, 0.12, 0.64, -0.18, R.light);
  g.restore();
  circle(g, 0.65, -0.08, 0.44, R.key);
  circle(g, 0.82, -0.16, 0.084, PAPER);
  for (const i of [0, 1]) {
    const tip = [0.83 + i * 0.37, -0.95 + i * 0.27];
    line(g, [[0.62, -0.31], tip], 0.046, R.key);
    circle(g, ...tip, 0.075, R.key);
  }
  g.restore();
  return box(x - 1.6*scale, y - 1.9*scale, 3.2*scale, 2.8*scale);
}
