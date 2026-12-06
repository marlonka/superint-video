/**
 * pixel-rpg sprites: the cast and the things they handle, as strings of palette keys.
 *
 * People share one body of 16 × 24 pixels in three views (front, back, side; the side faces
 * right and is mirrored for left) with a standing frame and two walking frames. Who someone
 * is comes from a palette (hair, skin, clothes) and a few overlays (a beard, a hat, a scarf).
 * Rows are written run-length: "3. k 2h" is three transparent pixels, one outline, two hair.
 */
import { PAL, bitmap, blit, step, rect, dot, oval, line, mix, layer as mkLayer, poly as fillPoly } from './px.js';

const R = s => s.split(' ').map(t => { const m = /^(\d*)(.)$/.exec(t); return m ? m[2].repeat(+m[1] || 1) : ''; }).join('');
const rows = list => list.map(R);

// ---------------------------------------------------------------- the body

const HEAD = {
  front: ['16.', '6. 4k 6.', '4. 2k 4h 2k 4.', '3. k 2h 2H 4h k 3.', '2. k 2h 2H 6h k 2.', '2. k h H 8h k 2.',
    '. k 12h k .', '. k 12h k .', '. k h d 2s 4h 2s d h k .', '. k h 10s h k .', '. k h s e w 4s e w s h k .',
    '. k h s 2e 4s 2e s h k .', '. k d r 8s r d k .', '3. k S 6s S k 3.'],
  back: ['16.', '6. 4k 6.', '4. 2k 4h 2k 4.', '3. k 2h 2H 4h k 3.', '2. k 2h 2H 6h k 2.', '2. k h H 8h k 2.',
    '. k 12h k .', '. k 12h k .', '. k 12h k .', '. k 5h 2H 5h k .', '. k 4h H 2h H 4h k .', '. k d 4h 2H 4h d k .',
    '2. k d 3h 2H 3h d k 2.', '3. k 3d 2h 3d k 3.'],
  side: ['16.', '5. 5k 6.', '3. 2k 5h 2k 4.', '2. k 3h 2H 3h k 4.', '2. k 2h 2H 6h k 2.', '. k 3h H 8h k .',
    '. k 12h k .', '. k 9h d 2h k .', '. k 6h d 4s h k .', '. k 5h d 6s k .', 'k 6h d s e w 3s k',
    'k 6h d s 2e 2s k .', 'k H 4h d S r 3s k 2.', '. 2k 3h k S 3s k 4.'],
};
const BODY = {
  front: ['3. k c C k 2S k C c k 3.', '2. k c C 2c 2t 2c C c k 2.', '2. k c c D 4t D c c k 2.', '2. k c D 6t D c k 2.',
    '2. k s D 2b 2g 2b D s k 2.', '3. k T 6t T k 3.'],
  back: ['3. k c C k 2h k C c k 3.', '2. k c C 2c 2h 2c C c k 2.', '2. k 2c C c 2d c C 2c k 2.', '2. k c D 6c D c k 2.',
    '2. k s D 6c D s k 2.', '3. k D 6c D k 3.'],
  side: ['3. k 2c k 2S k 6.', '2. k c C 2c 3t k 5.', '2. k c C c D 3t T k 4.', '2. k c C c 2D 3t k 4.',
    '2. k c D c s b g b T k 4.', '3. k D c 4t k 5.'],
};
const LEGS = {
  front: [
    ['4. k 2p 2k 2p k 4.', '4. k p P 2k P p k 4.', '4. k 2b 2k 2b k 4.', '4. 8k 4.'],
    ['4. k 2p 2k 2p k 4.', '4. k p P 2k 2b k 4.', '4. k 2b k 4k 4.', '4. 4k 8.'],
    ['4. k 2p 2k 2p k 4.', '4. k 2b 2k P p k 4.', '4. 4k k 2b k 4.', '8. 4k 4.'],
  ],
  side: [
    ['5. k 2p P k 6.', '5. k p 2P k 6.', '5. k 4b k 5.', '5. 6k 5.'],
    ['4. k 2p k 2p k 5.', '3. k p P k . k P p k 4.', '2. k 2b k 2. k 3b k 3.', '2. 4k 2. 5k 3.'],
    ['4. k 2P k 2p k 5.', '3. k P p k . k p P k 4.', '2. k 2b k 2. k 3b k 3.', '2. 4k 2. 5k 3.'],
  ],
  robe: [
    ['3. k D 6c D k 3.', '3. k D 6c D k 3.', '3. k 3D 2c 3D k 3.', '3. 10k 3.'],
    ['3. k D 6c D k 3.', '3. k D 6c D k 3.', '2. k 3D 3c 3D k 3.', '2. 11k 3.'],
    ['3. k D 6c D k 3.', '3. k D 6c D k 3.', '3. k 3D 3c 3D k 2.', '3. 11k 2.'],
  ],
};

/** Overlays: [row, col, run-length string] patches over the body (` ` keeps the pixel). */
const OVER = {
  beard: {
    front: [[9, 4, '2m 4. 2m'], [12, 3, 'k 8m k'], [13, 3, 'k M 6m M k'], [14, 4, 'k M 4m M k'], [15, 5, 'k M 2m M k'], [16, 6, 'k 2M k'], [17, 7, '2k']],
    side: [[9, 9, '2m'], [12, 8, '5m k'], [13, 7, 'k M 4m k'], [14, 7, 'k M 3m k'], [15, 7, 'k 2M m k'], [16, 8, 'k M k'], [17, 9, 'k']],
  },
  hat: {
    front: [[1, 0, '5. 6k 5.'], [2, 0, '4. k 6y k 4.'], [3, 0, '4. k y 4Y y k 4.'], [4, 0, '3. k 2y 4o 2y k 3.'], [5, 0, '. 14k .'], [6, 0, 'k 14y k'], [7, 0, '. k 12Y k .']],
    back: [[1, 0, '5. 6k 5.'], [2, 0, '4. k 6y k 4.'], [3, 0, '4. k y 4Y y k 4.'], [4, 0, '3. k 2y 4o 2y k 3.'], [5, 0, '. 14k .'], [6, 0, 'k 14y k'], [7, 0, '. k 12Y k .']],
    side: [[1, 0, '5. 6k 5.'], [2, 0, '4. k 6y k 4.'], [3, 0, '4. k y 4Y y k 4.'], [4, 0, '3. k 2y 4o 2y k 3.'], [5, 0, '14k 2.'], [6, 0, 'k 14y k'], [7, 0, '. k 12Y k .']],
  },
  scarf: {
    front: [[1, 0, '6. 4k 6.'], [2, 0, '4. 2k 4f 2k 4.'], [3, 0, '3. k 2f 2F 4f k 3.'], [4, 0, '2. k f 2F 7f k 2.'], [5, 0, '2. k 10f k 2.'], [6, 0, '. k 12f k .'], [7, 0, '. k f 10G f k .'], [8, 1, 'k f'], [8, 13, 'f k'], [9, 1, 'k f'], [9, 13, 'f k']],
    back: [[1, 0, '6. 4k 6.'], [2, 0, '4. 2k 4f 2k 4.'], [3, 0, '3. k 2f 2F 4f k 3.'], [4, 0, '2. k f 2F 7f k 2.'], [5, 0, '2. k 10f k 2.'], [6, 0, '. k 12f k .'], [7, 0, '. k 12f k .'], [8, 0, '. k 12f k .'], [9, 0, '. k 12f k .'], [10, 0, '. k 12f k .'], [11, 0, '. k G 10f G k .'], [12, 0, '2. k 10G k 2.']],
    side: [[1, 0, '5. 5k 6.'], [2, 0, '3. 2k 5f 2k 4.'], [3, 0, '2. k 3f 2F 3f k 4.'], [4, 0, '2. k 2f 2F 6f k 2.'], [5, 0, '. k 3f F 8f k .'], [6, 0, '. k 12f k .'], [7, 0, '. k 9f G 2f k .'], [8, 0, '. k 6f G'], [9, 0, '. k 5f G'], [10, 0, 'k 6f G'], [11, 0, 'k 6f G'], [12, 0, 'k F 4f G']],
  },
};

/** The cast: palettes for the body's keys, and overlays. */
export const CAST = {
  hero: { h: PAL.bark, H: PAL.wood, d: PAL.umber, c: PAL.sky, C: PAL.ice, D: PAL.sea, t: PAL.cream, T: PAL.sand, p: PAL.navy, P: PAL.abyss, b: PAL.wood, g: PAL.gold },
  elder: { h: PAL.mist, H: PAL.snow, d: PAL.pebble, c: PAL.violet, C: PAL.lilac, D: PAL.grape, t: PAL.lilac, T: PAL.violet, p: PAL.grape, P: PAL.coal, b: PAL.bark, g: PAL.gold, m: PAL.snow, M: PAL.mist, legs: 'robe', over: ['beard'] },
  farmer: { h: PAL.straw, H: PAL.sand, d: PAL.oak, c: PAL.red, C: PAL.coral, D: PAL.wine, t: PAL.cream, T: PAL.sand, p: PAL.bark, P: PAL.umber, b: PAL.umber, g: PAL.oak, y: PAL.straw, Y: PAL.oak, o: PAL.red, over: ['hat'] },
  baker: { h: PAL.rust, H: PAL.orange, d: PAL.wine, c: PAL.leaf, C: PAL.lime, D: PAL.forest, t: PAL.snow, T: PAL.mist, p: PAL.forest, P: PAL.pine, b: PAL.bark, g: PAL.snow, legs: 'robe', f: PAL.coral, F: PAL.rose, G: PAL.red, over: ['scarf'] },
  smith: { h: PAL.coal, H: PAL.slate, d: PAL.ink, c: PAL.stone, C: PAL.pebble, D: PAL.slate, t: PAL.oak, T: PAL.wood, p: PAL.bark, P: PAL.umber, b: PAL.umber, g: PAL.pebble },
  kid: { h: PAL.amber, H: PAL.gold, d: PAL.rust, c: PAL.aqua, C: PAL.spring, D: PAL.teal, t: PAL.snow, T: PAL.mist, p: PAL.sea, P: PAL.navy, b: PAL.red, g: PAL.snow },
};
const BASE = { k: PAL.ink, s: PAL.skin, S: PAL.skinD, l: PAL.skinL, w: PAL.white, e: PAL.ink, r: PAL.rose, '.': null };

const FRAMES = new Map();
/** The bitmap of a cast member in a view ('front', 'back', 'side') and frame (0 stand, 1, 2 steps). */
export function frame(who, view, n = 0) {
  const key = `${who}|${view}|${n}`;
  let b = FRAMES.get(key);
  if (b) return b;
  const pal = CAST[who] || CAST.hero;
  const legsKind = pal.legs === 'robe' ? 'robe' : view === 'side' ? 'side' : 'front';
  const body = rows([...HEAD[view], ...BODY[view], ...LEGS[legsKind][n % 3]]);
  const grid = body.map(r => r.split(''));
  for (const o of pal.over || []) {
    for (const [row, col, s] of OVER[o][view] || []) {
      const run = R(s);
      for (let i = 0; i < run.length; i++) if (run[i] !== ' ' && grid[row] && col + i < 16) grid[row][col + i] = run[i];
    }
  }
  b = bitmap(grid.map(r => r.join('')), { ...BASE, ...pal });
  FRAMES.set(key, b);
  return b;
}

/**
 * Draws a cast member standing with their feet at (x, y) (x the middle): `dir` 'down', 'up',
 * 'left' or 'right'; `walk` true steps through the walk on a step of `fps` (8), else stands.
 * `bob` lifts them a pixel on alternate beats (talking, breathing).
 */
export function person(g, who, x, y, { dir = 'down', walk = false, time = 0, fps = 8, bob = false } = {}) {
  const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
  const n = walk ? [1, 0, 2, 0][step(time, fps) % 4] : 0;
  const b = frame(who, view, n);
  shadow(g, x, y);
  const lift = bob && step(time, 3) % 2 ? 1 : 0;
  blit(g, b, Math.round(x) - 8, Math.round(y) - 24 - lift, { flip: dir === 'left' });
}
/** A soft dithered shadow under someone's feet. */
export function shadow(g, x, y, w = 12) {
  oval(g, Math.round(x) - 0.5, Math.round(y) - 1, w / 2, 1.5, mix(g, CLEAR, PAL.ink, 8));
}
const CLEAR = 'rgba(0,0,0,0)';

// ---------------------------------------------------------------- animals

const CAT = [
  rows(['12.', '7. k 2. k .', '6. k o 2k o k', 'k 5. k 4o k', 'k o 4. k o e o e k', '. k o 3k 2o n 2o k', '. k 8o 2k', '. k 8o k .', '. k o k 3o k o k 2.', '. 2k . 3k . 2k 2.']),
  rows(['12.', '7. k 2. k .', '6. k o 2k o k', '. k 4. k 4o k', 'k o 4. k o e o e k', 'k o 4k 2o n 2o k', '. k 8o 2k', '. k 8o k .', '2. k o k . k o k 3.', '2. 2k 2. 2k 4.']),
];
/** A cat walking or sitting by (x, y) feet; `dir` 1 faces right. */
export function cat(g, x, y, { time = 0, walk = true, dir = 1, colour = PAL.amber } = {}) {
  const b = bitmap(CAT[walk ? step(time, 6) % 2 : 0], { k: PAL.ink, o: colour, e: PAL.ink, n: PAL.rose });
  shadow(g, x, y, 10);
  blit(g, b, Math.round(x) - 6, Math.round(y) - 10, { flip: dir < 0 });
}

// ---------------------------------------------------------------- things

const CHEST = {
  shut: rows(['16.', '2. 12k 2.', '. k 3w 6o 3w k .', '. k w 10o w k .', '. k w 10o w k .', '16k', 'k y 5w 2g 5w y k', 'k o 4O k 2y k 4O o k', 'k o 4O 4k 4O o k', 'k o 12O o k', 'k o 12O o k', 'k y 12w y k', '. 14k .', '16.']),
  open: rows(['. 14k .', 'k 2o 10l 2o k', 'k o 12l o k', '. k 12d k .', '. k w 10d w k .', 'k y 12d y k', 'k y 5w 2g 5w y k', 'k o 4O k 2y k 4O o k', 'k o 4O 4k 4O o k', 'k o 12O o k', 'k o 12O o k', 'k y 12w y k', '. 14k .', '16.']),
};
/** A treasure chest with its feet at (x, y) (x the middle); `open` shows it open. */
export function chest(g, x, y, { open = false } = {}) {
  const b = bitmap(open ? CHEST.open : CHEST.shut, { k: PAL.ink, w: PAL.gold, y: PAL.amber, g: PAL.lemon, o: PAL.wood, O: PAL.bark, l: PAL.oak, d: PAL.coal });
  shadow(g, x, y, 16);
  blit(g, b, Math.round(x) - 8, Math.round(y) - 14);
}

/** The elder's staff, standing at (x, y) feet, with a stone that glows on a step. */
export function staff(g, x, y, time = 0) {
  x = Math.round(x); y = Math.round(y);
  rect(g, x - 1, y - 30, 3, 30, PAL.ink); rect(g, x, y - 29, 1, 28, PAL.oak);
  const on = step(time, 3) % 2;
  oval(g, x, y - 32, 3, 3, PAL.ink); oval(g, x, y - 32, 2, 2, on ? PAL.spring : PAL.aqua); dot(g, x - 1, y - 33, PAL.white);
}

/** A speech mark over someone's head: '!' or '…', popping in at `at`. */
export function emote(g, x, y, kind = '!', time = 0, at = 0) {
  if (time < at) return;
  const pop = time - at < 0.1 ? 1 : 0;
  x = Math.round(x) - 5; y = Math.round(y) - 12 - pop;
  rect(g, x + 1, y, 9, 10, PAL.ink); rect(g, x, y + 1, 11, 8, PAL.ink);
  rect(g, x + 1, y + 1, 9, 8, PAL.snow);
  rect(g, x + 4, y + 10, 3, 1, PAL.ink); dot(g, x + 5, y + 11, PAL.ink); rect(g, x + 4, y + 9, 3, 1, PAL.snow);
  if (kind === '!') { rect(g, x + 5, y + 2, 1, 4, PAL.red); dot(g, x + 5, y + 7, PAL.red); }
  else for (let i = 0; i < 3; i++) dot(g, x + 3 + 2 * i, y + 5, PAL.coal);
}

/** A coin (a turning disc on a step) centred at (x, y). */
export function coin(g, x, y, time = 0) {
  const w = [3, 2, 1, 2][step(time, 8) % 4];
  oval(g, x, y, w + 1, 4, PAL.ink); oval(g, x, y, w, 3, PAL.amber);
  if (w > 1) rect(g, x - w + 1, y - 2, 1, 3, PAL.lemon);
}

/** A gem: a cut stone in `c` (light, mid, dark), centred at (x, y), 9 × 11. */
export function gem(g, x, y, { light = PAL.foam, mid = PAL.ice, dark = PAL.sky } = {}) {
  x = Math.round(x); y = Math.round(y);
  const b = bitmap(GEM, { k: PAL.ink, l: light, m: mid, d: dark, w: PAL.white });
  blit(g, b, x - 5, y - 5);
}
const GEM = rows(['3. 4k 3.', '2. k w l 2m k 2.', '. k w l 2m d m k .', 'k 2l 2m d 2m d k', 'k l 2m 2d m 2d k', '. k m d 2m 2d k .', '2. k m 2d m k 2.', '3. k m d k 3.', '4. 2k 4.']);

/** Sparkles: four-pointed stars that light up and go out around (x, y) within r, on a step. */
export function sparkles(g, x, y, r, time, { n = 6, seed = 'sp', colour = PAL.lemon } = {}) {
  const s = step(time, 10);
  for (let i = 0; i < n; i++) {
    const life = (s + i * 3) % 8;
    if (life > 4) continue;
    const cyc = Math.floor((s + i * 3) / 8);
    const a = ((i * 97 + cyc * 61) % 360) * Math.PI / 180, d = r * (0.4 + 0.6 * (((i * 37 + cyc * 17) % 10) / 10));
    const px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d * 0.8);
    const k = life < 2 ? life + 1 : 4 - life;
    dot(g, px, py, PAL.white);
    for (let j = 1; j <= k; j++) { dot(g, px + j, py, colour); dot(g, px - j, py, colour); dot(g, px, py + j, colour); dot(g, px, py - j, colour); }
  }
}

// ---------------------------------------------------------------- the foe and the save point


let BEETLE = null;
function beetleBody() {
  if (BEETLE) return BEETLE;
  const L = mkLayer(80, 56), t = L.g, cx = 36, cy = 30;
  // shell: an ink rim, banded red from shadow to light, a gloss
  oval(t, cx, cy, 27, 19, PAL.ink);
  oval(t, cx, cy, 26, 18, PAL.wine);
  oval(t, cx - 2, cy - 2, 23, 15, mix(t, PAL.wine, PAL.red, 8));
  oval(t, cx - 3, cy - 3, 21, 13, PAL.red);
  oval(t, cx - 6, cy - 6, 14, 8, mix(t, PAL.red, PAL.coral, 8));
  oval(t, cx - 7, cy - 7, 11, 6, PAL.coral);
  oval(t, cx - 10, cy - 9, 5, 2, PAL.rose); rect(t, cx - 12, cy - 10, 3, 1, PAL.white);
  // the underside, dark, where the legs come out
  rect(t, cx - 24, cy + 10, 48, 6, PAL.ink); oval(t, cx, cy + 12, 24, 4, PAL.coal);
  // the rim of the wing case, and a few dents in the shell
  for (let x = cx - 22; x <= cx + 20; x++) { const k = (x - cx) / 25, yy = Math.round(cy + 9 - 3 * k * k); dot(t, x, yy, PAL.coral); dot(t, x, yy + 1, PAL.wine); }
  for (const [px, py] of [[cx - 12, cy - 1], [cx - 2, cy + 3], [cx + 8, cy - 3], [cx + 14, cy + 3], [cx - 18, cy + 4]]) { dot(t, px, py, PAL.wine); dot(t, px + 1, py, PAL.wine); dot(t, px, py - 1, PAL.coral); }
  // head with eyes and mandibles, facing right
  const hx = cx + 26, hy = cy + 4;
  oval(t, hx, hy, 10, 9, PAL.ink); oval(t, hx, hy, 9, 8, PAL.coal); oval(t, hx - 2, hy - 3, 5, 3, PAL.slate);
  rect(t, hx + 1, hy - 3, 4, 3, PAL.ink); rect(t, hx + 2, hy - 2, 2, 1, PAL.gold); dot(t, hx + 3, hy - 3, PAL.lemon);
  fillPoly(t, [[hx + 6, hy + 2], [hx + 16, hy - 1], [hx + 18, hy + 3], [hx + 10, hy + 6]], PAL.ink);
  fillPoly(t, [[hx + 7, hy + 3], [hx + 15, hy + 1], [hx + 16, hy + 3], [hx + 10, hy + 5]], PAL.cream);
  fillPoly(t, [[hx + 5, hy + 6], [hx + 14, hy + 7], [hx + 15, hy + 10], [hx + 7, hy + 10]], PAL.ink);
  fillPoly(t, [[hx + 6, hy + 7], [hx + 13, hy + 8], [hx + 13, hy + 9], [hx + 7, hy + 9]], PAL.sand);
  // antennae with lit tips
  line(t, hx - 2, hy - 8, hx - 6, hy - 20, PAL.ink); line(t, hx + 1, hy - 8, hx + 4, hy - 21, PAL.ink);
  oval(t, hx - 6, hy - 21, 2, 2, PAL.ink); dot(t, hx - 6, hy - 21, PAL.spring);
  oval(t, hx + 4, hy - 22, 2, 2, PAL.ink); dot(t, hx + 4, hy - 22, PAL.spring);
  BEETLE = { L, cx, cy };
  return BEETLE;
}
const FX = mkLayer(96, 64);
/**
 * The foe: a big beetle, its feet on y and its middle at x, facing right (toward the party).
 * `hurt` (0..1) flashes it white and shakes it; `gone` (0..1) dissolves it in dither steps.
 */
export function beetle(g, x, y, { time = 0, hurt = 0, gone = 0 } = {}) {
  if (gone >= 1) return;
  const B = beetleBody(), s = step(time, 6);
  const shake = hurt > 0 ? (s % 2 ? 2 : -2) : 0;
  const ox = 8, oy = 4;
  FX.g.clearRect(0, 0, FX.w, FX.h);
  // legs: three on the near side, stepping on the beat
  for (let i = 0; i < 3; i++) {
    const lx = ox + B.cx - 16 + i * 16, ly = oy + B.cy + 12, up = (s + i) % 2;
    const knee = [lx + 4, ly + 6 - up], foot = [lx + 8 - up, ly + 14];
    line(FX.g, lx, ly, knee[0], knee[1], PAL.ink); line(FX.g, lx + 1, ly, knee[0] + 1, knee[1], PAL.ink);
    line(FX.g, knee[0], knee[1], foot[0], foot[1], PAL.ink); line(FX.g, knee[0] + 1, knee[1], foot[0] + 1, foot[1], PAL.coal);
  }
  FX.g.drawImage(B.L.c, ox, oy + (s % 4 === 0 ? 1 : 0));
  if (hurt > 0 && s % 2 === 0) { FX.g.globalCompositeOperation = 'source-atop'; FX.g.fillStyle = PAL.white; FX.g.fillRect(0, 0, FX.w, FX.h); FX.g.globalCompositeOperation = 'source-over'; }
  if (gone > 0) { FX.g.globalCompositeOperation = 'destination-out'; FX.g.fillStyle = mix(FX.g, CLEAR, PAL.ink, Math.ceil(gone * 4) * 4); FX.g.fillRect(0, 0, FX.w, FX.h); FX.g.globalCompositeOperation = 'source-over'; }
  const left = Math.round(x) - (ox + B.cx) + shake, top = Math.round(y) - (oy + B.cy + 26);
  if (gone <= 0) shadow(g, x, y + 1, 54);
  g.drawImage(FX.c, left, top);
}

/**
 * The save point: a crystal floating over a stone with runes, bobbing, its glow pulsing, the
 * runes lit. (x, y) is the foot of the stone.
 */
export function crystal(g, x, y, time = 0, { glow = 1 } = {}) {
  x = Math.round(x); y = Math.round(y);
  const s = step(time, 6), bob = [0, -1, -2, -1][step(time, 3) % 4];
  // the stone
  shadow(g, x, y, 22);
  rect(g, x - 11, y - 8, 22, 8, PAL.ink); rect(g, x - 10, y - 7, 20, 6, PAL.stone); rect(g, x - 10, y - 7, 20, 1, PAL.mist);
  for (let i = 0; i < 4; i++) dot(g, x - 7 + i * 5, y - 4, (s + i) % 4 === 0 ? PAL.spring : PAL.aqua);
  // glow rings
  const cy = y - 26 + bob, pulse = s % 6 < 3 ? 1 : 0;
  if (glow > 0) {
    oval(g, x, cy, 17 + pulse, 19 + pulse, mix(g, CLEAR, PAL.aqua, 4));
    oval(g, x, cy, 12 + pulse, 14 + pulse, mix(g, CLEAR, PAL.spring, 6));
  }
  // the crystal: an octahedron, light facets left, dark right
  const top = cy - 14, bot = cy + 12;
  fillPoly(g, [[x, top - 1], [x + 8, cy], [x, bot + 1], [x - 8, cy]], PAL.ink);
  fillPoly(g, [[x, top], [x, cy], [x - 7, cy]], PAL.foam);
  fillPoly(g, [[x, top], [x + 7, cy], [x, cy]], PAL.ice);
  fillPoly(g, [[x - 7, cy], [x, cy], [x, bot]], PAL.sky);
  fillPoly(g, [[x, cy], [x + 7, cy], [x, bot]], PAL.sea);
  const sh = s % 8;
  if (sh < 3) line(g, x - 4 + sh, cy - 6 + sh, x - 2 + sh, cy - 8 + sh, PAL.white);
  dot(g, x - 3, top + 6, PAL.white);
}


/**
 * A blade's swing in front of someone whose feet are at (x, y), facing `dir` (-1 left, 1 right):
 * a crescent of light that sweeps from over the head down past the front, `t` 0 → 1.
 */
export function swing(g, x, y, t, { dir = -1 } = {}) {
  if (t <= 0 || t >= 1) return;
  const cx = Math.round(x), cy = Math.round(y) - 12;
  const a0 = -1.75, a1 = 0.85;
  const head = a0 + (a1 - a0) * Math.min(1, t * 1.8), tail = a0 + (a1 - a0) * Math.max(0, t * 1.8 - 0.8);
  for (let a = tail; a <= head; a += 0.025) {
    const thick = Math.round(1 + 3 * (a - tail) / Math.max(0.01, head - tail));
    for (let r = 17 - thick; r <= 17; r++) {
      const c = r === 17 || r === 17 - thick ? PAL.ice : PAL.white;
      dot(g, cx + dir * Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), c);
    }
  }
}
