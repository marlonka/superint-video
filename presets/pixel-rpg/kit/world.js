/**
 * pixel-rpg world: the ground in tiles of 16 × 16 pixels, the things that stand on it, and the
 * painted backdrops behind side views (skies, clouds, mountains, a castle).
 *
 * A map is rows of characters, one per tile. Every tile is painted from a seeded pattern, so
 * grass never repeats but each tile is always the same; a tile looks at its neighbours to draw
 * its edges (a bank and foam where water meets land, a grass fringe along a path). Water
 * changes on a step of four frames. Things (trees, houses, a well, fences, a mill wheel) are
 * drawn sorted by where they stand, with the cast, so whoever is lower on screen is in front.
 */
import { random } from '/runtime/scene.js';
import { PAL, layer, rect, dot, oval, poly, spans, line, mix, bands, drect, step, irand, clamp } from './px.js';

export const TILE = 16;
const CLEAR = 'rgba(0,0,0,0)';

// ---------------------------------------------------------------- tiles

/** What each map character is. */
export const LEGEND = {
  '.': 'grass', ',': 'meadow', '"': 'tall', '*': 'flowers', '=': 'path', '~': 'water', '_': 'sand', '#': 'cobbles', 'b': 'bridge', 'w': 'planks', ' ': 'void',
};
const LAND = new Set(['grass', 'meadow', 'tall', 'flowers', 'path', 'sand', 'cobbles', 'planks']);
const GREEN = new Set(['grass', 'meadow', 'tall', 'flowers']);

function blades(g, x, y, seed, n, { dark = PAL.leaf, light = PAL.lime } = {}) {
  for (let i = 0; i < n; i++) {
    const bx = x + irand(seed, i, 0, 14), by = y + irand(seed, i + 40, 2, 15);
    dot(g, bx, by, dark); dot(g, bx + 1, by - 1, dark);
    if (random(seed, i + 80) < 0.35) dot(g, bx + 1, by - 2, light);
  }
}

function paintTile(g, type, x, y, c, r, f, nb) {
  const seed = `t${c}-${r}`;
  switch (type) {
    case 'grass':
    case 'flowers':
    case 'tall':
    case 'meadow': {
      rect(g, x, y, 16, 16, type === 'meadow' ? PAL.leaf : PAL.grass);
      if (type === 'meadow') blades(g, x, y, seed, 7, { dark: PAL.forest, light: PAL.grass });
      else blades(g, x, y, seed, 6);
      if (type === 'tall') {
        for (let i = 0; i < 4; i++) {
          const bx = x + 1 + (i % 2) * 8 + irand(seed, i + 5, 0, 2), by = y + 5 + Math.floor(i / 2) * 8;
          rect(g, bx, by + 1, 6, 3, PAL.forest);
          for (let k = 0; k < 6; k += 2) { dot(g, bx + k, by, PAL.leaf); dot(g, bx + k + 1, by - 1, PAL.leaf); dot(g, bx + k + 1, by + 1, PAL.lime); }
        }
      }
      if (type === 'flowers') {
        const cols = [PAL.snow, PAL.gold, PAL.coral, PAL.lilac];
        for (let i = 0; i < 3; i++) {
          const fx = x + irand(seed, i + 9, 2, 13), fy = y + irand(seed, i + 19, 2, 13), fc = cols[irand(seed, i + 29, 0, 3)];
          dot(g, fx, fy + 1, PAL.leaf);
          dot(g, fx - 1, fy, fc); dot(g, fx + 1, fy, fc); dot(g, fx, fy - 1, fc); dot(g, fx, fy + 1, fc); dot(g, fx, fy, PAL.amber);
        }
      }
      break;
    }
    case 'path':
    case 'sand':
    case 'cobbles': {
      const base = type === 'sand' ? PAL.sand : type === 'path' ? PAL.straw : PAL.pebble;
      rect(g, x, y, 16, 16, base);
      if (type === 'cobbles') {
        g.save(); g.beginPath(); g.rect(x, y, 16, 16); g.clip();
        for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) {
          const sx = x + i * 5 + (j % 2 ? 2 : 0) + irand(seed, i * 7 + j, 0, 1), sy = y + j * 4;
          rect(g, sx, sy, 4, 3, PAL.mist); rect(g, sx, sy + 2, 4, 1, PAL.stone); rect(g, sx + 3, sy, 1, 3, PAL.stone);
        }
        g.restore();
      } else {
        const dark = type === 'sand' ? PAL.straw : PAL.oak, light = type === 'sand' ? PAL.cream : PAL.sand;
        for (let i = 0; i < 9; i++) dot(g, x + irand(seed, i, 0, 15), y + irand(seed, i + 30, 0, 15), dark);
        for (let i = 0; i < 4; i++) dot(g, x + irand(seed, i + 60, 0, 15), y + irand(seed, i + 70, 0, 15), light);
        if (type === 'path' && random(seed, 99) < 0.4) { const px = x + irand(seed, 98, 3, 11), py = y + irand(seed, 97, 3, 11); rect(g, px, py, 3, 2, PAL.pebble); rect(g, px, py + 2, 3, 1, PAL.stone); }
      }
      // a fringe of grass where the green meets it
      const edge = (side, test) => {
        if (!test) return;
        for (let i = 0; i < 16; i++) {
          const d = (random(seed, i + 200 + side * 17) < 0.5 ? 1 : 0) + (i % 5 === 0 ? 1 : 0);
          if (side === 0) { rect(g, x + i, y, 1, 1 + d, PAL.grass); dot(g, x + i, y + 1 + d, dark(type)); }
          if (side === 1) { rect(g, x + i, y + 15 - d, 1, 1 + d, PAL.grass); dot(g, x + i, y + 14 - d, dark(type)); }
          if (side === 2) { rect(g, x, y + i, 1 + d, 1, PAL.grass); dot(g, x + 1 + d, y + i, dark(type)); }
          if (side === 3) { rect(g, x + 15 - d, y + i, 1 + d, 1, PAL.grass); dot(g, x + 14 - d, y + i, dark(type)); }
        }
      };
      edge(0, GREEN.has(nb.n)); edge(1, GREEN.has(nb.s)); edge(2, GREEN.has(nb.w)); edge(3, GREEN.has(nb.e));
      break;
    }
    case 'water':
    case 'bridge': {
      rect(g, x, y, 16, 16, PAL.sea);
      // Lay currents across the whole map. The four frames move each eight
      // pixel wave exactly two pixels at a time, including across tile edges.
      const north = LAND.has(nb.n), south = LAND.has(nb.s);
      const west = LAND.has(nb.w), east = LAND.has(nb.e);
      for (let j = 0; j < TILE; j++) {
        const row = y + j;
        const wave = 2 * f + Math.round(3 * Math.sin(row * .6));
        for (let i = 0; i < TILE; i++) {
          const col = x + i;
          const depth = Math.min(north ? j - 4 : 16, south ? 15 - j : 16,
            west ? i : 16, east ? 15 - i : 16);
          const crest = (col + wave) & 7;
          if (depth < 0) {
            // Exposed earth, interrupted by a root and a dark waterline.
            const root = ((col * 5 + 2) % 13) < 2;
            dot(g, col, row, j === 3 || root ? PAL.umber : j === 0 ? PAL.wood : PAL.bark);
          } else if (depth === 0 || (depth === 1 && (col + row) % 3 === 0)) {
            dot(g, col, row, PAL.navy);
          } else if (depth <= 3) {
            const foam = (row + col + 2 * f) & 7;
            dot(g, col, row, foam < 2 && depth < 3 ? PAL.foam : foam < 4 ? PAL.ice : PAL.sky);
          } else if (row % 5 === 1 && crest < 4) {
            dot(g, col, row, crest === 0 && row % 3 === 0 ? PAL.ice : PAL.sky);
          } else if (row % 7 === 0 && crest > 4) {
            dot(g, col, row, PAL.navy);
          }
        }
      }
      if (type === 'bridge') {
        const across = nb.w === 'bridge' || nb.e === 'bridge' || LAND.has(nb.w) || LAND.has(nb.e);
        if (across) {
          rect(g, x, y + 2, 16, 12, PAL.oak);
          for (let i = 0; i < 16; i += 4) { rect(g, x + i, y + 2, 1, 12, PAL.wood); dot(g, x + i + 2, y + 4, PAL.wood); }
          rect(g, x, y, 16, 2, PAL.bark); rect(g, x, y + 1, 16, 1, PAL.wood); rect(g, x, y + 14, 16, 2, PAL.bark);
          rect(g, x, y + 16, 16, 1, PAL.navy);
        } else {
          rect(g, x + 2, y, 12, 16, PAL.oak);
          for (let i = 0; i < 16; i += 4) { rect(g, x + 2, y + i, 12, 1, PAL.wood); }
          rect(g, x, y, 2, 16, PAL.bark); rect(g, x + 14, y, 2, 16, PAL.bark);
        }
      }
      break;
    }
    case 'planks': {
      rect(g, x, y, 16, 16, PAL.oak);
      for (let j = 0; j < 16; j += 4) { rect(g, x, y + j + 3, 16, 1, PAL.wood); const k = (r * 3 + j) % 16; rect(g, x + k, y + j, 1, 3, PAL.wood); }
      break;
    }
    default:
      rect(g, x, y, 16, 16, PAL.ink);
  }
}
const dark = type => (type === 'sand' ? PAL.straw : type === 'cobbles' ? PAL.stone : PAL.oak);

/**
 * A map from rows of characters (see LEGEND). Returns {cols, rows, w, h, at(c, r), type(c, r),
 * ground(time)}: ground(time) is the painted ground as a layer, its water on a four-frame step.
 */
export function world(map) {
  const R = map.length, C = Math.max(...map.map(r => r.length));
  const at = (c, r) => {
    const rr = Math.max(0, Math.min(R - 1, r)), cc = Math.max(0, Math.min(C - 1, c));
    return map[rr][cc] || '.';
  };
  const type = (c, r) => LEGEND[at(c, r)] || 'grass';
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const L = layer(C * TILE, R * TILE);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const nb = { n: type(c, r - 1), s: type(c, r + 1), w: type(c - 1, r), e: type(c + 1, r) };
      paintTile(L.g, type(c, r), c * TILE, r * TILE, c, r, f, nb);
    }
    frames.push(L);
  }
  return { cols: C, rows: R, w: C * TILE, h: R * TILE, at, type, ground: time => frames[step(time, 4) % 4] };
}

// ---------------------------------------------------------------- things on the ground

/** A dithered shadow on the ground, an ellipse rx × ry around (x, y). */
export function groundShadow(g, x, y, rx, ry) { oval(g, x, y, rx, ry, mix(g, CLEAR, PAL.ink, 8)); }

const TREES = new Map();
/**
 * A broadleaf tree standing at (x, y) (the middle of its trunk's foot), about 26 × 30 pixels:
 * a crown of overlapping clumps lit from the upper left, an ink rim, a trunk, a shadow.
 * `kind` 'round' or 'pine'; `tint` 'green' or 'autumn'.
 */
export function tree(g, x, y, { seed = 't', kind = 'round', tint = 'green' } = {}) {
  const key = `${seed}|${kind}|${tint}`;
  let T = TREES.get(key);
  if (!T) {
    T = layer(32, 40);
    const t = T.g, cx = 16, base = 38;
    const [dk, md, lt, hi] = tint === 'autumn' ? [PAL.rust, PAL.orange, PAL.amber, PAL.gold] : [PAL.forest, PAL.leaf, PAL.grass, PAL.lime];
    if (kind === 'pine') {
      rect(t, cx - 2, base - 7, 4, 7, PAL.ink); rect(t, cx - 1, base - 7, 2, 6, PAL.bark);
      const tiers = [[base - 8, 13], [base - 15, 10], [base - 21, 7], [base - 26, 4]];
      for (const [ty, w] of tiers) poly(t, [[cx - w - 1, ty + 1], [cx, ty - 9], [cx + w + 1, ty + 1]], PAL.ink);
      for (const [ty, w] of tiers) { poly(t, [[cx - w, ty], [cx, ty - 8], [cx + w, ty]], PAL.pine); poly(t, [[cx - w + 2, ty - 1], [cx - 1, ty - 7], [cx, ty - 1]], PAL.forest); dot(t, cx - 2, ty - 4, PAL.leaf); }
    } else {
      rect(t, cx - 3, base - 10, 6, 10, PAL.ink); rect(t, cx - 2, base - 10, 4, 9, PAL.wood); rect(t, cx + 1, base - 10, 1, 9, PAL.bark);
      const clumps = [[0, -17, 11], [-7, -13, 7], [7, -13, 7], [-4, -22, 7], [5, -22, 6], [0, -11, 8]].map(([dx, dy, r], i) => [cx + dx + irand(seed, i, -1, 1), base + dy + irand(seed, i + 9, -1, 1), r]);
      for (const [px, py, r] of clumps) oval(t, px, py, r + 1, r, PAL.ink);
      for (const [px, py, r] of clumps) oval(t, px, py, r, r - 1, dk);
      for (const [px, py, r] of clumps) oval(t, px - 1, py - 1, r - 2, r - 3, md);
      for (const [px, py, r] of clumps) { oval(t, px - 2, py - 2, Math.max(1, r - 5), Math.max(1, r - 5), lt); dot(t, px - 3, py - 3, hi); dot(t, px - 2, py - 4, hi); }
      for (let i = 0; i < 10; i++) dot(t, cx + irand(seed, i + 30, -10, 10), base + irand(seed, i + 50, -26, -10), dk);
    }
    TREES.set(key, T);
  }
  groundShadow(g, x + 2, y - 1, 10, 3);
  g.drawImage(T.c, Math.round(x) - 16, Math.round(y) - 38);
}

/** A bush at (x, y): a low clump with berries or flowers. */
export function bush(g, x, y, { seed = 'b', berries = PAL.coral } = {}) {
  x = Math.round(x); y = Math.round(y);
  groundShadow(g, x, y - 1, 7, 2);
  oval(g, x, y - 5, 8, 6, PAL.ink); oval(g, x, y - 5, 7, 5, PAL.forest); oval(g, x - 1, y - 6, 5, 3, PAL.leaf); oval(g, x - 2, y - 7, 2, 1, PAL.grass);
  for (let i = 0; i < 3; i++) dot(g, x + irand(seed, i, -5, 5), y - 6 + irand(seed, i + 5, -2, 2), berries);
}

/** A rock at (x, y), `s` 1 (pebble) to 3 (boulder). */
export function rock(g, x, y, s = 2) {
  x = Math.round(x); y = Math.round(y);
  const rx = 2 + s * 2, ry = 1 + s * 2;
  groundShadow(g, x + 1, y - 1, rx, 2);
  oval(g, x, y - ry, rx + 1, ry + 1, PAL.ink); oval(g, x, y - ry, rx, ry, PAL.stone); oval(g, x - 1, y - ry - 1, rx - 2, ry - 2, PAL.pebble); dot(g, x - rx + 2, y - ry * 2 + 2, PAL.mist);
}

/** A fence from x0 to x1 standing on y: posts every 8 px, two rails. */
export function fence(g, x0, x1, y) {
  for (let x = x0; x <= x1; x += 8) { rect(g, x - 1, y - 12, 4, 12, PAL.ink); rect(g, x, y - 11, 2, 10, PAL.oak); dot(g, x, y - 11, PAL.straw); }
  for (const ry of [y - 9, y - 5]) { rect(g, x0, ry - 1, x1 - x0 + 2, 4, PAL.ink); rect(g, x0, ry, x1 - x0 + 2, 2, PAL.oak); rect(g, x0, ry, x1 - x0 + 2, 1, PAL.straw); }
  for (let x = x0; x <= x1; x += 8) { rect(g, x, y - 11, 2, 2, PAL.oak); }
}

/** A signpost at (x, y). */
export function sign(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  rect(g, x - 1, y - 10, 3, 10, PAL.ink); rect(g, x, y - 10, 1, 9, PAL.wood);
  rect(g, x - 7, y - 19, 15, 10, PAL.ink); rect(g, x - 6, y - 18, 13, 8, PAL.oak); rect(g, x - 6, y - 18, 13, 1, PAL.straw);
  for (let i = 0; i < 3; i++) rect(g, x - 4, y - 16 + i * 2, 9 - (i === 2 ? 3 : 0), 1, PAL.bark);
}

/** A well at (x, y): a stone ring, two posts, a little roof and a bucket. */
export function well(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  groundShadow(g, x + 2, y - 1, 12, 3);
  rect(g, x - 11, y - 12, 22, 12, PAL.ink); rect(g, x - 10, y - 11, 20, 10, PAL.stone);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const bx = x - 10 + i * 5 + (j % 2 ? 2 : 0); rect(g, Math.min(bx, x + 5), y - 11 + j * 3, 4, 2, PAL.pebble); }
  rect(g, x - 10, y - 13, 20, 3, PAL.ink); rect(g, x - 9, y - 13, 18, 2, PAL.navy);
  for (const px of [x - 9, x + 7]) { rect(g, px, y - 30, 3, 18, PAL.ink); rect(g, px + 1, y - 29, 1, 17, PAL.wood); }
  poly(g, [[x - 14, y - 28], [x, y - 37], [x + 14, y - 28]], PAL.ink); poly(g, [[x - 12, y - 29], [x, y - 35], [x + 12, y - 29]], PAL.red); line(g, x - 10, y - 30, x, y - 34, PAL.coral);
  line(g, x, y - 28, x, y - 20, PAL.ink); rect(g, x - 2, y - 20, 5, 4, PAL.ink); rect(g, x - 1, y - 19, 3, 2, PAL.oak);
}

/** A street lamp at (x, y), lit or not. */
export function lamp(g, x, y, lit = false) {
  x = Math.round(x); y = Math.round(y);
  rect(g, x - 1, y - 22, 3, 22, PAL.ink); rect(g, x, y - 21, 1, 21, PAL.slate);
  rect(g, x - 3, y - 28, 7, 7, PAL.ink); rect(g, x - 2, y - 27, 5, 5, lit ? PAL.gold : PAL.mist); if (lit) dot(g, x - 1, y - 26, PAL.lemon);
  rect(g, x - 4, y - 29, 9, 2, PAL.ink);
}

/** A barrel or a crate at (x, y). */
export function barrel(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  groundShadow(g, x + 1, y - 1, 6, 2);
  rect(g, x - 5, y - 13, 10, 13, PAL.ink); rect(g, x - 4, y - 12, 8, 11, PAL.wood); rect(g, x - 4, y - 12, 2, 11, PAL.oak);
  rect(g, x - 4, y - 10, 8, 1, PAL.slate); rect(g, x - 4, y - 4, 8, 1, PAL.slate); oval(g, x, y - 13, 4, 1, PAL.bark);
}
export function crate(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  groundShadow(g, x + 1, y - 1, 7, 2);
  rect(g, x - 7, y - 13, 14, 13, PAL.ink); rect(g, x - 6, y - 12, 12, 11, PAL.oak);
  line(g, x - 6, y - 12, x + 5, y - 2, PAL.wood); rect(g, x - 6, y - 12, 12, 1, PAL.straw); rect(g, x - 6, y - 7, 12, 1, PAL.wood);
}

/**
 * A house standing on y from x (left edge of the wall), w px wide: plaster and beams, a door,
 * windows with boxes of flowers, a tiled roof with a chimney that smokes. `roof` is the tile
 * colour set, `lit` lights the windows. Returns the door's middle (where people go in).
 */
export function house(g, x, y, w, { roof = 'red', lit = false, time = 0, seed = 'h', door = 0.5, storeys = 1 } = {}) {
  x = Math.round(x); y = Math.round(y);
  const wallH = 26 + (storeys - 1) * 18, roofH = 22 + Math.round(w / 12);
  const RO = { red: [PAL.wine, PAL.red, PAL.coral], blue: [PAL.navy, PAL.sea, PAL.sky], green: [PAL.pine, PAL.forest, PAL.leaf], brown: [PAL.umber, PAL.bark, PAL.wood] }[roof] || [PAL.wine, PAL.red, PAL.coral];
  groundShadow(g, x + w / 2 + 4, y, w / 2 + 4, 4);
  // walls
  const wy = y - wallH;
  rect(g, x - 1, wy - 1, w + 2, wallH + 1, PAL.ink);
  rect(g, x, wy, w, wallH, PAL.cream);
  rect(g, x, y - 4, w, 4, PAL.sand); rect(g, x, y - 1, w, 1, PAL.straw);
  rect(g, x, wy, 3, wallH, PAL.wood); rect(g, x + w - 3, wy, 3, wallH, PAL.wood); rect(g, x, wy, w, 2, PAL.wood);
  if (storeys > 1) rect(g, x, wy + 18, w, 2, PAL.wood);
  // door
  const dx = x + Math.round((w - 10) * door);
  rect(g, dx - 1, y - 17, 12, 17, PAL.ink); rect(g, dx, y - 16, 10, 16, PAL.bark); rect(g, dx + 1, y - 15, 3, 15, PAL.wood); dot(g, dx + 8, y - 8, PAL.gold);
  rect(g, dx - 2, y, 14, 2, PAL.stone);
  // windows on both sides of the door, and upstairs
  const wins = [];
  for (let wx = x + 7; wx + 10 <= x + w - 5; wx += 18) if (wx + 12 < dx - 2 || wx > dx + 12) wins.push([wx, y - 19]);
  if (storeys > 1) for (let wx = x + 7; wx + 10 <= x + w - 5; wx += 16) wins.push([wx, wy + 5]);
  for (const [wx, wyy] of wins) {
    rect(g, wx - 1, wyy - 1, 12, 11, PAL.ink); rect(g, wx, wyy, 10, 9, lit ? PAL.gold : PAL.sky);
    if (lit) rect(g, wx + 1, wyy + 1, 3, 3, PAL.lemon); else { rect(g, wx, wyy, 10, 2, PAL.ice); dot(g, wx + 2, wyy + 4, PAL.foam); }
    rect(g, wx + 4, wyy, 2, 9, PAL.wood); rect(g, wx, wyy + 4, 10, 1, PAL.wood);
    rect(g, wx - 1, wyy + 10, 12, 3, PAL.ink); rect(g, wx, wyy + 10, 10, 2, PAL.bark);
    for (let i = 0; i < 4; i++) dot(g, wx + 1 + i * 3, wyy + 9, [PAL.coral, PAL.gold, PAL.rose, PAL.lilac][(i + irand(seed, wx, 0, 3)) % 4]);
  }
  // roof: overhanging, tile rows, a ridge
  const rx0 = x - 4, rx1 = x + w + 4, ry1 = wy + 2, ry0 = ry1 - roofH;
  rect(g, rx0 - 1, ry0 - 1, rx1 - rx0 + 2, roofH + 2, PAL.ink);
  rect(g, rx0, ry0, rx1 - rx0, roofH, RO[1]);
  for (let ry = ry0 + 3; ry < ry1; ry += 4) {
    rect(g, rx0, ry, rx1 - rx0, 1, RO[0]);
    for (let tx = rx0 + ((ry / 4) % 2 ? 2 : 5); tx < rx1; tx += 6) dot(g, tx, ry - 1, RO[0]);
  }
  rect(g, rx0, ry0, rx1 - rx0, 2, RO[2]); rect(g, rx0, ry1 - 1, rx1 - rx0, 1, PAL.ink);
  // chimney and smoke
  const cx = x + Math.round(w * 0.72), cy = ry0 - 6;
  rect(g, cx - 1, cy - 1, 8, 12, PAL.ink); rect(g, cx, cy, 6, 10, PAL.stone); rect(g, cx, cy, 6, 2, PAL.pebble); rect(g, cx - 2, cy - 2, 10, 2, PAL.ink);
  const s = step(time, 6);
  for (let i = 0; i < 4; i++) {
    const age = (s + i * 6) % 24, k = age / 24;
    const px = cx + 3 + Math.round(Math.sin((s + i * 6) * 0.3) * 2 + k * 6), py = cy - 4 - Math.round(age * 1.2);
    const pr = 1 + Math.round(k * 3);
    oval(g, px, py, pr, pr, k < 0.6 ? PAL.mist : mix(g, CLEAR, PAL.mist, 8));
  }
  return { x: dx + 5, y, top: ry0, w };
}

/** A water mill's wheel of radius r at (x, y), turning on a step. */
export function wheel(g, x, y, r, time) {
  x = Math.round(x); y = Math.round(y);
  oval(g, x, y, r + 1, r + 1, PAL.ink); oval(g, x, y, r, r, PAL.wood); oval(g, x, y, r - 3, r - 3, PAL.ink); oval(g, x, y, r - 4, r - 4, PAL.navy);
  const tick = step(time, 8);
  const a0 = (tick % 4) * (Math.PI / 16);
  // The turning paddles lift water at the downstream edge. Draw the spray on
  // the same eight-frame clock as the wheel, and keep it on the pixel grid.
  for (let i = 0; i < 9; i++) {
    const age = ((tick + i * 3) % 7) / 7;
    const dx = (i % 2 ? 1 : -1) * (r * .34 + age * (6 + i));
    const dy = r - Math.sin(Math.PI * age) * (4 + i % 4) + (i % 3);
    rect(g, x + dx, y + dy, age < .5 ? 2 : 1, 1, i % 2 ? PAL.snow : PAL.mist);
    rect(g, x + dx, y + r + 2 + i % 4, 2 + i % 4, 1, PAL.mist);
  }
  for (let i = 0; i < 8; i++) {
    const a = a0 + (i * Math.PI) / 4;
    line(g, x, y, x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1), PAL.oak);
    const px = x + Math.cos(a) * (r + 1), py = y + Math.sin(a) * (r + 1);
    rect(g, px - 1, py - 1, 3, 3, PAL.ink); dot(g, px, py, PAL.oak);
  }
  oval(g, x, y, 2, 2, PAL.ink); dot(g, x, y, PAL.pebble);
}

/**
 * A campfire whose middle sits on the ground at (x, y): a ring of stones, crossed logs, tongues
 * of flame that flicker on a step, a halo of dithered light and sparks that rise and die.
 */
export function campfire(g, x, y, time) {
  x = Math.round(x); y = Math.round(y);
  const s = step(time, 10);
  const pulse = s % 4 < 2 ? 0 : 1;
  oval(g, x, y - 8, 13 + pulse, 15 + pulse, mix(g, CLEAR, PAL.amber, 3));
  // stones and logs
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.08 + i * 0.14), sx = x - Math.round(Math.cos(a) * 11), sy = y + Math.round(Math.sin(a) * 3);
    rect(g, sx - 2, sy - 2, 5, 4, PAL.ink); rect(g, sx - 1, sy - 1, 3, 2, PAL.stone); dot(g, sx - 1, sy - 1, PAL.pebble);
  }
  line(g, x - 9, y + 1, x + 7, y - 4, PAL.ink); line(g, x - 9, y, x + 7, y - 5, PAL.ink); line(g, x - 8, y, x + 6, y - 4, PAL.wood); line(g, x - 8, y - 1, x + 6, y - 5, PAL.bark);
  line(g, x + 9, y + 1, x - 7, y - 4, PAL.ink); line(g, x + 9, y, x - 7, y - 5, PAL.ink); line(g, x + 8, y, x - 6, y - 4, PAL.oak); line(g, x + 8, y - 1, x - 6, y - 5, PAL.wood);
  // the flames: tongues in four colours, tallest in the middle
  const tongues = [[-5, 7], [-2, 12], [1, 16], [4, 11], [6, 6]];
  const layers = [[PAL.red, 1, 3], [PAL.orange, 0.78, 2], [PAL.amber, 0.55, 1], [PAL.lemon, 0.3, 1]];
  for (const [colour, k, hw] of layers) {
    tongues.forEach(([dx, h0], i) => {
      const h = Math.round((h0 + ((s * 7 + i * 5) % 4) - 1.5) * k);
      if (h < 2) return;
      const sway = (s + i) % 3 - 1;
      poly(g, [[x + dx - hw - 0.5, y - 3], [x + dx + sway + 0.5, y - 3 - h], [x + dx + hw + 1.5, y - 3]], colour);
    });
  }
  // sparks
  for (let i = 0; i < 7; i++) {
    const ph = ((s / 10) * 0.7 + i / 7) % 1;
    if (ph > 0.85) continue;
    const sx = x + Math.round(Math.sin(ph * 7 + i * 2) * (2 + ph * 6)), sy = y - 14 - Math.round(ph * 34);
    dot(g, sx, sy, ph < 0.3 ? PAL.lemon : ph < 0.6 ? PAL.amber : PAL.red);
  }
}

/** Fireflies: little lights that drift and blink over an area. */
export function fireflies(g, x, y, w, h, time, { n = 6, seed = 'ff' } = {}) {
  const s = step(time, 6);
  for (let i = 0; i < n; i++) {
    if ((s + i * 5) % 9 > 5) continue;
    const t = step(time, 6) / 6;
    const fx = x + ((irand(seed, i, 0, w) + Math.sin(t * 0.7 + i) * 12) % w), fy = y + irand(seed, i + 50, 0, h) + Math.sin(t * 1.3 + i * 2) * 4;
    dot(g, fx, fy, PAL.mint); dot(g, fx - 1, fy, PAL.lime); dot(g, fx + 1, fy, PAL.lime); dot(g, fx, fy - 1, PAL.lime); dot(g, fx, fy + 1, PAL.lime);
  }
}

/** A torch in a wall bracket at (x, y) (the bracket), its flame flickering and a glow on the wall. */
export function torch(g, x, y, time) {
  x = Math.round(x); y = Math.round(y);
  const s = step(time, 8), f = s % 3;
  oval(g, x, y - 9, 13 + (f === 1 ? 1 : 0), 12, mix(g, CLEAR, PAL.amber, 3));
  oval(g, x, y - 9, 7, 7, mix(g, CLEAR, PAL.gold, 5));
  rect(g, x - 3, y - 1, 7, 3, PAL.ink); rect(g, x - 1, y, 3, 8, PAL.ink); dot(g, x, y + 1, PAL.oak);
  rect(g, x - 3, y - 4, 7, 4, PAL.ink); rect(g, x - 2, y - 3, 5, 2, PAL.wood);
  const h = [7, 9, 8][f], sway = [0, 1, -1][(s >> 1) % 3];
  poly(g, [[x - 3.5, y - 4], [x + sway + 0.5, y - 4 - h], [x + 4.5, y - 4]], PAL.red);
  poly(g, [[x - 2.5, y - 4], [x + sway + 0.5, y - 4 - h + 2], [x + 3.5, y - 4]], PAL.orange);
  poly(g, [[x - 1.5, y - 4], [x + 0.5, y - 4 - Math.round(h * 0.55)], [x + 2.5, y - 4]], PAL.gold);
  dot(g, x, y - 5, PAL.lemon);
}

/** A banner hanging from a rod at (x, y), w wide and h long, cut in a V, with a diamond on it. */
export function banner(g, x, y, w = 14, h = 30, { cloth = PAL.wine, lit = PAL.red, mark = PAL.gold } = {}) {
  x = Math.round(x); y = Math.round(y);
  const half = Math.floor(w / 2);
  poly(g, [[x - half - 1, y], [x + half + 2, y], [x + half + 2, y + h + 1], [x + 0.5, y + h - 5], [x - half - 1, y + h + 1]], PAL.ink);
  poly(g, [[x - half, y], [x + half + 1, y], [x + half + 1, y + h - 1], [x + 0.5, y + h - 6], [x - half, y + h - 1]], cloth);
  rect(g, x - half + 2, y, w - 4, h - 8, lit);
  rect(g, x - half, y + 2, w, 1, mark);
  const cy = y + Math.round(h * 0.42);
  poly(g, [[x + 0.5, cy - 5], [x + 5.5, cy + 0.5], [x + 0.5, cy + 6], [x - 4.5, cy + 0.5]], PAL.ink);
  poly(g, [[x + 0.5, cy - 4], [x + 4.5, cy + 0.5], [x + 0.5, cy + 5], [x - 3.5, cy + 0.5]], mark);
  dot(g, x, cy - 1, PAL.lemon);
  rect(g, x - half - 3, y - 2, w + 6, 3, PAL.ink); rect(g, x - half - 2, y - 1, w + 4, 1, PAL.oak);
}

/**
 * A stone hall seen from the front and a little above: a brick wall down to `wallY`, darker
 * toward the ceiling, a skirting, then a floor of flagstones to the bottom of the screen.
 */
export function hall(g, w, h, wallY, { seed = 'hall' } = {}) {
  rect(g, 0, 0, w, wallY, PAL.coal);
  for (let row = 0, y = wallY - 9; y > -9; y -= 9, row++) {
    const off = row % 2 ? 9 : 0;
    for (let x = -off; x < w; x += 18) {
      const v = random(seed, row * 97 + x);
      rect(g, x + 1, y + 1, 16, 7, v < 0.3 ? PAL.stone : PAL.slate);
      rect(g, x + 1, y + 1, 16, 1, v < 0.3 ? PAL.pebble : PAL.stone);
      if (v > 0.85) dot(g, x + 4 + Math.floor(v * 30) % 9, y + 4, PAL.coal);
    }
  }
  drect(g, 0, 0, w, Math.round(wallY * 0.22), PAL.ink, PAL.coal, 0.25);
  drect(g, 0, Math.round(wallY * 0.22), w, Math.round(wallY * 0.16), CLEAR, PAL.ink, 0.5);
  drect(g, 0, Math.round(wallY * 0.38), w, Math.round(wallY * 0.14), CLEAR, PAL.ink, 0.25);
  rect(g, 0, wallY - 4, w, 4, PAL.ink); rect(g, 0, wallY - 3, w, 1, PAL.stone);
  // the floor: square flags in a checker, rows deepening toward the viewer
  rect(g, 0, wallY, w, h - wallY, PAL.coal);
  const mid = Math.round(w / 2);
  for (let row = 0, y = wallY; y < h; row++) {
    const rh = 9 + Math.min(5, row), cw = 16 + Math.min(6, row);
    for (let col = -Math.ceil(mid / cw) - 1; col * cw < mid + cw; col++) {
      const x = mid + col * cw, dark = (row + col) % 2 === 0;
      rect(g, x + 1, y + 1, cw - 1, rh - 1, dark ? PAL.slate : PAL.stone);
      rect(g, x + 1, y + 1, cw - 1, 1, dark ? PAL.stone : PAL.pebble);
      if (random(seed, 5000 + row * 53 + col) > 0.8) dot(g, x + 3 + (row * 5 + col * 3) % (cw - 6), y + 3 + (col & 3), dark ? PAL.coal : PAL.slate);
    }
    y += rh;
  }
  drect(g, 0, wallY, w, 5, CLEAR, PAL.ink, 0.5);
}

/** A carpet running from (x0, y) to (x1) down to the bottom `h`: red with a gold edge. */
export function carpet(g, x0, x1, y, h) {
  rect(g, x0 - 1, y - 1, x1 - x0 + 2, h - y + 1, PAL.ink);
  rect(g, x0, y, x1 - x0, h - y, PAL.wine);
  rect(g, x0 + 2, y, x1 - x0 - 4, h - y, PAL.red);
  rect(g, x0 + 3, y, 1, h - y, PAL.gold); rect(g, x1 - 4, y, 1, h - y, PAL.gold);
  for (let yy = y + 6; yy < h; yy += 12) { const cx = Math.round((x0 + x1) / 2); poly(g, [[cx + 0.5, yy - 3], [cx + 3.5, yy + 0.5], [cx + 0.5, yy + 4], [cx - 2.5, yy + 0.5]], PAL.amber); }
}

// ---------------------------------------------------------------- backdrops

export const SKIES = {
  day: [PAL.sky, PAL.sky, PAL.ice, PAL.foam],
  dusk: [PAL.grape, PAL.violet, PAL.coral, PAL.amber, PAL.gold],
  night: [PAL.ink, PAL.abyss, PAL.navy, PAL.grape],
  dawn: [PAL.navy, PAL.violet, PAL.rose, PAL.lemon],
};
/** A sky in dithered bands over (x, y, w, h). */
export function sky(g, x, y, w, h, kind = 'day') { bands(g, x, y, w, h, SKIES[kind] || SKIES.day, { soft: 0.55 }); }

/** Stars over an area, a few twinkling on a step. */
export function stars(g, x, y, w, h, time, { n = 40, seed = 'st' } = {}) {
  const s = step(time, 3);
  for (let i = 0; i < n; i++) {
    const sx = x + irand(seed, i, 0, w - 1), sy = y + irand(seed, i + 500, 0, h - 1);
    const big = random(seed, i + 900) < 0.15, tw = (s + i) % 7 === 0;
    dot(g, sx, sy, tw ? PAL.mist : big ? PAL.lemon : PAL.pebble);
    if (big && !tw) { dot(g, sx - 1, sy, PAL.stone); dot(g, sx + 1, sy, PAL.stone); dot(g, sx, sy - 1, PAL.stone); dot(g, sx, sy + 1, PAL.stone); }
  }
}

/** The sun or the moon: a disc with a rim of dithered glow. */
export function orb(g, x, y, r, { kind = 'sun' } = {}) {
  const [core, rim, glow] = kind === 'moon' ? [PAL.snow, PAL.mist, PAL.pebble] : [PAL.lemon, PAL.gold, PAL.amber];
  oval(g, x, y, r + 4, r + 4, mix(g, CLEAR, glow, 4));
  oval(g, x, y, r + 2, r + 2, mix(g, CLEAR, glow, 8));
  oval(g, x, y, r, r, rim); oval(g, x - 1, y - 1, r - 1, r - 1, core);
  if (kind === 'moon') { oval(g, x + 2, y + 1, 2, 2, PAL.mist); dot(g, x - 3, y + 3, PAL.mist); }
}

/** Clouds drifting across [0, w): soft piles with a lit top and a shaded belly, no outline. */
export function clouds(g, w, y0, y1, time, { n = 5, seed = 'cl', speed = 4, light = PAL.snow, mid = PAL.mist, shade = PAL.pebble } = {}) {
  for (let i = 0; i < n; i++) {
    const cw = irand(seed, i, 26, 54), cy = y0 + irand(seed, i + 50, 0, Math.max(0, y1 - y0));
    const sp = speed * (0.6 + 0.8 * random(seed, i + 70));
    const cx = Math.round(((irand(seed, i + 90, 0, w + 120) + time * sp) % (w + 120)) - 60);
    const puffs = [[0, 0, cw / 2, 6], [-cw / 4, -3, cw / 4, 6], [cw / 6, -6, cw / 4, 7], [cw / 3, -1, cw / 5, 5]];
    for (const [dx, dy, rx, ry] of puffs) oval(g, cx + dx, cy + dy + 1, rx, ry, shade);
    for (const [dx, dy, rx, ry] of puffs) oval(g, cx + dx, cy + dy, rx, ry - 1, mid);
    for (const [dx, dy, rx, ry] of puffs) oval(g, cx + dx - 1, cy + dy - 2, Math.max(1, rx - 3), Math.max(1, ry - 3), light);
    rect(g, cx - cw / 2, cy + 4, cw, 3, shade);
  }
}

/**
 * A mountain range across [0, w) whose foot is at y: peaks up to `h` px, the faces toward the
 * light (left) in `light`, the others in `dark`, snow above `snow` of the height. Returns the
 * ridge height function.
 */
export function mountains(g, w, y, h, { seed = 'm', dark = PAL.slate, light = PAL.stone, rim = PAL.pebble, snow = 0.72, peaks = 4, shift = 0, haze = null } = {}) {
  const P = [];
  for (let i = 0; i < peaks + 2; i++) P.push([(i - 0.5 + random(seed, i) * 0.6) * (w / peaks), h * (0.55 + 0.45 * random(seed, i + 9))]);
  const ridge = x => {
    let best = 0;
    for (const [px, ph] of P) {
      const d = Math.abs(x + shift - px);
      // a jagged flank: the slope wavers a little with a seeded ripple
      best = Math.max(best, ph - d * (1.0 + 0.3 * Math.sin(px)) + 2 * Math.sin((x + shift) * 0.31 + px));
    }
    return best;
  };
  for (let x = 0; x < w; x++) {
    const r = ridge(x), top = Math.round(y - r), lit = ridge(x + 1) < r;
    rect(g, x, top, 1, y - top, lit ? light : dark);
    // gullies: thin dark streaks running down the lit faces
    if (lit && (x + Math.round(r)) % 9 === 0) rect(g, x, top + 3, 1, Math.round(r * 0.5), dark);
    dot(g, x, top, rim);
    const sn = r - h * snow;
    if (sn > 0) {
      const depth = Math.round(sn * 0.9 + ((x * 7) % 3));
      rect(g, x, top, 1, depth, lit ? PAL.snow : PAL.mist);
    }
  }
  if (haze) for (let k = 0; k < 3; k++) drect(g, 0, y - Math.round(h * (0.36 - k * 0.12)), w, Math.round(h * 0.12), CLEAR, haze, 0.25 + k * 0.25);
  return ridge;
}

/** Hills across [0, w) whose foot is at y: rounded, dithered toward the bottom. */
export function hills(g, w, y, h, { seed = 'h', colour = PAL.leaf, light = PAL.grass, dark = PAL.forest, n = 3, shift = 0 } = {}) {
  const H = x => {
    let v = 0;
    for (let i = 0; i < n; i++) v = Math.max(v, h * (0.5 + 0.5 * random(seed, i)) * Math.cos(clamp(((x + shift) - (i + 0.5) * (w / n)) / (w / n * 0.8), -1, 1) * Math.PI / 2));
    return v;
  };
  for (let x = 0; x < w; x++) {
    const top = Math.round(y - H(x));
    rect(g, x, top, 1, y - top, colour);
    dot(g, x, top, light); dot(g, x, top + 1, light);
  }
  drect(g, 0, y - Math.round(h * 0.35), w, Math.round(h * 0.35), colour, dark, 0.5);
}

/**
 * A forest edge along y across [0, w): a back row of darker crowns between and above a front
 * row of lit ones, each row one mass with its own ink rim, crowns of seeded sizes.
 */
export function treeline(g, w, y, { seed = 'tl', r = 7, dark = PAL.pine, mid = PAL.forest, light = PAL.leaf, shift = 0 } = {}) {
  const sp = Math.round(r * 1.35);
  const off = ((shift % sp) + sp) % sp;
  const row = back => {
    const out = [];
    for (let x = -2 * r - off; x < w + 2 * r; x += sp) {
      const k = Math.floor((x + shift) / sp) + (back ? 5000 : 0);
      const cx = x + (back ? Math.round(sp / 2) : 0) + irand(seed, k + 300, -1, 1);
      const rx = r + irand(seed, k + 100, back ? -1 : -2, 1), ry = r + irand(seed, k, back ? 1 : -2, back ? 6 : 3);
      out.push([cx, y - ry + (back ? -1 : 3), rx, ry]);
    }
    return out;
  };
  const back = row(true), front = row(false);
  for (const [cx, cy, rx, ry] of back) oval(g, cx, cy, rx + 1, ry + 1, PAL.ink);
  for (const [cx, cy, rx, ry] of back) { oval(g, cx, cy, rx, ry, dark); oval(g, cx - 2, cy - 2, Math.max(1, rx - 4), Math.max(1, ry - 4), mid); }
  rect(g, 0, y - 2, w, 6, dark);
  for (const [cx, cy, rx, ry] of front) oval(g, cx, cy, rx + 1, ry + 1, PAL.ink);
  for (const [cx, cy, rx, ry] of front) {
    oval(g, cx, cy, rx, ry, dark); oval(g, cx - 1, cy - 1, rx - 1, ry - 2, mid);
    oval(g, cx - 2, cy - 3, Math.max(1, rx - 4), Math.max(1, ry - 5), mix(g, mid, light, 8));
    oval(g, cx - 3, cy - 4, Math.max(1, rx - 6), Math.max(1, ry - 7), light);
  }
  rect(g, 0, y + 3, w, 3, dark);
  drect(g, 0, y + 1, w, 2, dark, mid, 0.25);
}

/**
 * A meadow seen from the side, from y0 down to y0 + h across [0, w): stripes of grass that widen
 * toward the viewer, and tufts that grow larger and denser toward the front.
 */
export function field(g, w, y0, h, { seed = 'f', a = PAL.grass, b = PAL.leaf, tuft = PAL.forest, tip = PAL.lime, n = 40 } = {}) {
  let y = y0, k = 0, hh = 2;
  while (y < y0 + h) {
    rect(g, 0, y, w, hh, k % 2 ? b : a);
    drect(g, 0, y, w, 1, k % 2 ? b : a, k % 2 ? a : b, 0.5);
    y += hh; hh = Math.round(hh * 1.4) + 1; k++;
  }
  for (let i = 0; i < n; i++) {
    const d = random(seed, i) ** 0.7, ty = Math.round(y0 + 3 + d * (h - 5)), tx = irand(seed, i + 400, 0, w - 1);
    const s = 1 + Math.floor(d * 2.4);
    for (let j = 0; j < s; j++) { dot(g, tx - j - 1, ty - j, tuft); dot(g, tx + j + 1, ty - j, tuft); dot(g, tx, ty - j - 1, tuft); }
    if (s > 1) { dot(g, tx, ty - s, tip); dot(g, tx - s, ty - s + 1, tip); }
  }
}

/**
 * A castle on its hill at (x, y) (the middle of its base), `s` px wide: curtain wall with
 * battlements, towers with pointed roofs and pennants, windows lit at night.
 */
export function castle(g, x, y, s, { time = 0, lit = false, roof = PAL.navy, roofL = PAL.sea } = {}) {
  x = Math.round(x); y = Math.round(y);
  const wall = PAL.mist, shade = PAL.pebble, dk = PAL.stone;
  const tower = (tx, tw, th, flag) => {
    rect(g, tx - 1, y - th - 1, tw + 2, th + 1, PAL.ink); rect(g, tx, y - th, tw, th, wall); rect(g, tx + tw - 3, y - th, 3, th, shade);
    rect(g, tx, y - th, tw, 2, dk);
    rect(g, tx, y - 4, tw, 4, dk);
    for (let j = 0; j < th / 3; j++) {
      const px = tx + ((j * 7 + 4) % (tw - 2));
      rect(g, px, y - 1 - 3 * j, 2, 1, j % 3 ? shade : dk);
    }
    for (let i = 0; i < tw; i += 4) rect(g, tx + i, y - th - 3, 2, 3, PAL.ink);
    poly(g, [[tx - 3, y - th], [tx + tw / 2, y - th - tw * 1.3], [tx + tw + 3, y - th]], PAL.ink);
    poly(g, [[tx - 2, y - th - 1], [tx + tw / 2, y - th - tw * 1.3 + 2], [tx + tw + 2, y - th - 1]], roof);
    poly(g, [[tx - 1, y - th - 1], [tx + tw / 2 - 1, y - th - tw * 1.3 + 4], [tx + tw / 2 - 1, y - th - 1]], roofL);
    for (let wy = y - th + 6; wy < y - 8; wy += 10) { rect(g, tx + tw / 2 - 2, wy, 3, 5, PAL.ink); if (lit) rect(g, tx + tw / 2 - 1, wy + 1, 1, 3, PAL.gold); }
    if (flag) {
      const fx = Math.round(tx + tw / 2), fy = Math.round(y - th - tw * 1.3);
      line(g, fx, fy, fx, fy - 8, PAL.ink);
      const wave = step(time, 6) % 3;
      poly(g, [[fx + 1, fy - 8], [fx + 8, fy - 7 + (wave === 1 ? 1 : 0)], [fx + 1, fy - 5]], PAL.red);
    }
  };
  const L = x - s / 2;
  rect(g, L - 1, y - s * 0.28 - 1, s + 2, s * 0.28 + 1, PAL.ink); rect(g, L, y - s * 0.28, s, s * 0.28, wall); rect(g, L, y - 3, s, 3, dk);
  for (let i = 0; i < s; i += 5) rect(g, L + i, y - s * 0.28 - 3, 3, 3, PAL.ink);
  rect(g, x - 5, y - 12, 10, 12, PAL.ink); oval(g, x, y - 12, 5, 4, PAL.ink); rect(g, x - 4, y - 11, 8, 11, PAL.bark);
  tower(L - 6, 12, s * 0.42, true); tower(L + s - 6, 12, s * 0.42, true);
  tower(x - 9, 18, s * 0.62, true);
  tower(x - s * 0.3, 10, s * 0.34, false); tower(x + s * 0.3 - 10, 10, s * 0.34, false);
}

/**
 * A rock ledge from x0 to x1 whose grassy top is at y, running down to `bottom`: an uneven
 * top edge with tufts, a face in bands of stone with cracks, an ink rim.
 */
export function ledge(g, x0, x1, y, bottom, { seed = 'ledge' } = {}) {
  const top = x => y + Math.round(2 * Math.sin(x * 0.35 + 1) + (random(seed, x) < 0.2 ? 1 : 0));
  const left = x0, right = x1;
  for (let x = left - 1; x <= right + 1; x++) {
    const t = top(x) - 1;
    rect(g, x, t, 1, bottom - t, PAL.ink);
  }
  for (let x = left; x <= right; x++) {
    const t = top(x), edgeL = x - left < 3 ? 3 - (x - left) : 0, edgeR = right - x < 3 ? 3 - (right - x) : 0;
    const k = Math.max(edgeL, edgeR);
    rect(g, x, t + k, 1, bottom - t - k, PAL.stone);
    rect(g, x, t + k, 1, 3, PAL.grass); dot(g, x, t + k, PAL.lime);
    if ((x * 7) % 5 === 0) dot(g, x, t + k - 1, PAL.leaf);
    // bands and cracks in the face
    for (let b = t + 9; b < bottom; b += 7) if ((x + b) % 11 < 7) dot(g, x, b, PAL.slate);
    if ((x * 13) % 17 === 0) rect(g, x, t + 6, 1, Math.min(8, bottom - t - 6), PAL.slate);
    if (x - left < 6 || right - x < 4) rect(g, x, t + k + 3, 1, bottom - t - k - 3, PAL.slate);
  }
}
