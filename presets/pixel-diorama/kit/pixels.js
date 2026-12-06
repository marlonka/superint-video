// Every texture and sprite of the diorama, drawn pixel by pixel in code from seeded noise and small
// pixel maps: nothing is loaded. Tiles are 64 × 64 texels and cover 4 × 4 units (16 texels to a unit);
// sprites share the same texel size, so a person, a tree and a wall have the same pixels.
// Alpha between 128 and 254 marks pixels that glow (the lower, the brighter): window glass and lamp glass
// at night, flames always. Below 128 is empty.

// ------------------------------------------------------------------ colour and noise
const cache = new Map();
export const rgb = h => {
  if (Array.isArray(h)) return h;
  let c = cache.get(h);
  if (!c) { const n = parseInt(h.slice(1), 16); c = [n >> 16 & 255, n >> 8 & 255, n & 255]; cache.set(h, c); }
  return c;
};
const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t | 0, a[1] + (b[1] - a[1]) * t | 0, a[2] + (b[2] - a[2]) * t | 0]; };
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hs = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
// value noise that wraps every `p` cells, so tiles join without a seam
function pn(x, y, p, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = k => ((k % p) + p) % p;
  const a = hs(w(i), w(j), s), b = hs(w(i + 1), w(j), s), c = hs(w(i), w(j + 1), s), d = hs(w(i + 1), w(j + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// a few octaves of it over a tile of size n texels with base cell `cell`
function tn(x, y, n, cell, s, oct = 3) {
  let acc = 0, amp = 1, tot = 0, c = cell;
  for (let k = 0; k < oct; k++) { const p = Math.max(1, Math.round(n / c)); acc += pn(x / n * p, y / n * p, p, s + k * 13) * amp; tot += amp; amp *= .5; c /= 2; }
  return acc / tot;
}

// ------------------------------------------------------------------ an image
export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
  set(x, y, c, a = 255, wrap = false) {
    if (wrap) { x = ((x % this.w) + this.w) % this.w; y = ((y % this.h) + this.h) % this.h; }
    else if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = ((y | 0) * this.w + (x | 0)) * 4, k = rgb(c);
    this.d[i] = k[0]; this.d[i + 1] = k[1]; this.d[i + 2] = k[2]; this.d[i + 3] = a;
  }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const i = (y * this.w + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]] : null; }
  rect(x, y, w, h, c, a = 255, wrap = false) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a, wrap); }
  // draw a pixel map: rows of characters, each a key of `pal` ('.' is empty); `a` gives glowing keys
  map(x, y, rows, pal, glow = {}, flip = false) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.' || ch === ' ' || !pal[ch]) continue; this.set(flip ? x + r.length - 1 - i : x + i, y + j, pal[ch], glow[ch] ?? 255); } });
  }
  // a 1-texel outline around everything drawn in the rectangle, in a dark of its neighbour's colour
  outline(x0, y0, w, h, ink = '#1c1424', k = .72) {
    const add = [];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (this.get(x, y)) continue;
      let n = null;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const q = this.get(x + dx, y + dy); if (q && x + dx >= x0 && y + dy >= y0 && x + dx < x0 + w && y + dy < y0 + h && q[3] > 200) { n = q; break; } }
      if (n) add.push([x, y, mixc([n[0], n[1], n[2]], ink, k)]);
    }
    for (const [x, y, c] of add) this.set(x, y, c);
  }
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const q = src.get(i, j); if (q) this.set(x + i, y + j, [q[0], q[1], q[2]], q[3]); } }
}

// ------------------------------------------------------------------ palettes
export const RAMP = {
  grass: ['#1d3b2a', '#275a33', '#36773a', '#4f9442', '#74b04f', '#a2cc66'],
  leaf: ['#15291d', '#1f4127', '#2c5e30', '#3e7b37', '#5c9a42', '#8dbd57'],
  autumn: ['#3a1a14', '#6b2a18', '#a3441d', '#d06a24', '#eb9a34', '#f6c75a'],
  blossom: ['#4a2236', '#7d3a57', '#b45c7c', '#dc8aa3', '#f2b6c6', '#fde0e6'],
  pine: ['#0f2420', '#173a2f', '#22503a', '#316b45', '#4a8a52', '#74a862'],
  dirt: ['#2d1f19', '#4a3124', '#674530', '#85603f', '#a47d55', '#c39f74'],
  path: ['#5d4a37', '#7e6549', '#a0845f', '#bba076', '#d3bc92', '#e8d6ae'],
  sand: ['#8a7553', '#ad9468', '#c9b07f', '#dcc796', '#ecdcb0', '#f7ecca'],
  stone: ['#24242f', '#363746', '#4c4e60', '#666a7c', '#868b9c', '#aab0bf'],
  cliff: ['#2a2a33', '#3d3d48', '#55545f', '#6f6c76', '#8d8a92', '#b2aeb3'],
  brick: ['#2e2326', '#4a3a3b', '#66524f', '#836c64', '#a28a7c', '#c2aa96'],
  plaster: ['#6e6152', '#948470', '#b6a68c', '#d1c3a6', '#e6dcc2', '#f3ecd9'],
  wood: ['#24160f', '#3b2416', '#56351f', '#74492a', '#93603a', '#b37d4f'],
  roof: ['#3a1416', '#5f1f1e', '#8a2f27', '#b04431', '#cf6340', '#e88b5a'],
  slate: ['#151b29', '#212c42', '#2f405e', '#41587b', '#5b7597', '#8099b5'],
  thatch: ['#4a3518', '#6d5122', '#93712f', '#b8933f', '#d6b356', '#ecd27c'],
  iron: ['#141418', '#24252c', '#383a44', '#545866', '#7c8191', '#a9aebb'],
  skin: ['#4a2a24', '#8a4f3c', '#c47e5f', '#e6a882', '#f7cda8'],
  glass: ['#1a2233', '#26324a', '#36486a', '#567095', '#8aa5c8'],
};
const R = RAMP;
const pick = (ramp, t) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(t * (ramp.length - 1))))];

// ------------------------------------------------------------------ tiles (64 × 64, wrapping)
export const TILE = 64;
function tile(fn, seed) { const im = new Img(TILE, TILE); fn(im, rng(seed), seed); return im; }

// speckled ground: tones from noise in clumps, then marks
function ground(im, ramp, s, lo = 1, hi = 4, cell = 16) {
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const n = tn(x, y, TILE, cell, s) * .8 + hs(x, y, s) * .2;
    im.set(x, y, ramp[lo + Math.min(hi - lo, Math.floor(n * (hi - lo + 1)))]);
  }
}
function pebble(im, x, y, ramp, r, big = false) {
  const t = 2 + Math.floor(r() * 2);
  im.set(x, y, ramp[t + 1], 255, true); im.set(x + 1, y, ramp[t], 255, true);
  im.set(x, y + 1, ramp[t], 255, true); im.set(x + 1, y + 1, ramp[t - 1], 255, true);
  if (big) { im.set(x + 2, y, ramp[t], 255, true); im.set(x + 2, y + 1, ramp[t - 1], 255, true); im.set(x, y + 2, ramp[t - 1], 255, true); im.set(x + 1, y + 2, ramp[t - 2], 255, true); im.set(x + 2, y + 2, ramp[t - 2], 255, true); }
}
const T = {
  grass(im, r, s) {
    ground(im, R.grass, s, 2, 4, 16);
    for (let k = 0; k < 340; k++) {
      const x = r() * TILE | 0, y = r() * TILE | 0, hi = r() < .55;
      im.set(x, y, hi ? R.grass[5] : R.grass[4], 255, true);
      im.set(x - 1, y + 1, R.grass[hi ? 4 : 3], 255, true); im.set(x + 1, y + 1, R.grass[hi ? 4 : 3], 255, true);
      im.set(x, y + 1, R.grass[1], 255, true);
    }
  },
  meadow(im, r, s) {
    T.grass(im, r, s);
    const fl = ['#f3efe2', '#f2d25a', '#e9798f', '#9ec2f0', '#c99be8'];
    for (let k = 0; k < 46; k++) { const x = r() * TILE | 0, y = r() * TILE | 0, c = fl[r() * fl.length | 0]; im.set(x, y, c, 255, true); im.set(x, y + 1, R.grass[1], 255, true); }
  },
  grassSide(im, r, s) {
    T.dirt(im, r, s + 5);
    for (let x = 0; x < TILE; x++) {
      let L = 3 + Math.floor(pn(x / 4, 0, 16, s) * 3.5);
      if (hs(x, 3, s) > .86) L += 2 + Math.floor(hs(x, 4, s) * 3);
      for (let y = 0; y < L; y++) im.set(x, y, y === 0 ? R.grass[5] : y === 1 ? R.grass[4] : y < L - 1 ? R.grass[3] : R.grass[2]);
      im.set(x, L, R.grass[1]); im.set(x, L + 1, R.dirt[1]);
    }
  },
  dirt(im, r, s) {
    ground(im, R.dirt, s, 1, 3, 16);
    for (let y = 0; y < TILE; y++) if (hs(0, y, s) > .8) for (let x = 0; x < TILE; x++) if (pn(x / 6, y, 11, s) > .55) im.set(x, y, R.dirt[1]);
    for (let k = 0; k < 40; k++) pebble(im, r() * TILE | 0, r() * TILE | 0, R.dirt, r, r() < .3);
  },
  path(im, r, s) {
    ground(im, R.path, s, 2, 4, 16);
    for (let k = 0; k < 60; k++) pebble(im, r() * TILE | 0, r() * TILE | 0, R.path, r, r() < .25);
    for (let k = 0; k < 90; k++) im.set(r() * TILE | 0, r() * TILE | 0, R.path[1], 255, true);
  },
  sand(im, r, s) {
    ground(im, R.sand, s, 2, 4, 32);
    for (let y = 0; y < TILE; y += 5) for (let x = 0; x < TILE; x++) if (pn(x / 5, y / 5, 13, s + 2) > .58) im.set(x, y + Math.round(Math.sin(x * .3 + y) * 1), R.sand[2], 255, true);
    for (let k = 0; k < 10; k++) { const x = r() * TILE | 0, y = r() * TILE | 0; im.set(x, y, '#fbf4e4', 255, true); im.set(x + 1, y, '#e6c9b0', 255, true); }
  },
  farmland(im, r, s) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const row = y % 8, n = hs(x, y, s);
      im.set(x, y, row < 2 ? R.dirt[1] : row < 4 ? R.dirt[2] : row < 7 ? (n > .7 ? R.dirt[4] : R.dirt[3]) : R.dirt[2]);
    }
    for (let y = 4; y < TILE; y += 8) for (let x = 2; x < TILE; x += 4) if (hs(x, y, s) > .25) { im.set(x, y, R.grass[4]); im.set(x - 1, y - 1, R.grass[3]); im.set(x + 1, y - 1, R.grass[5]); im.set(x, y + 1, R.grass[2]); }
  },
  // stones set in mortar on a jittered grid
  cobble(im, r, s) {
    im.rect(0, 0, TILE, TILE, R.stone[0]);
    const cell = 8;
    for (let gy = 0; gy < TILE / cell; gy++) for (let gx = 0; gx < TILE / cell; gx++) {
      const ox = gx * cell + (gy % 2) * 4 + (hs(gx, gy, s) * 2 | 0), oy = gy * cell + (hs(gy, gx, s) * 2 | 0);
      const w = 6 + (hs(gx, gy, s + 1) * 2 | 0), h = 5 + (hs(gx, gy, s + 2) * 2 | 0), tone = 2 + (hs(gx, gy, s + 3) * 2.2 | 0);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
        let c = R.stone[tone];
        if (j === 0 || (i === 0 && j < h - 1)) c = R.stone[tone + 1];
        if (j === h - 1 || i === w - 1) c = R.stone[tone - 1];
        if (hs(ox + i, oy + j, s) > .93) c = R.stone[tone - 1];
        im.set(ox + i, oy + j, c, 255, true);
      }
    }
  },
  // big square slabs for squares and floors
  flags(im, r, s) {
    im.rect(0, 0, TILE, TILE, R.stone[1]);
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const ox = gx * 16 + (gy % 2) * 8, oy = gy * 16, tone = 3 + (hs(gx, gy, s) > .6 ? 1 : 0) - (hs(gx, gy, s + 4) > .8 ? 1 : 0);
      for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) {
        let c = R.stone[tone];
        const n = tn(ox + i, oy + j, TILE, 8, s + gx * 3 + gy);
        if (n > .62) c = R.stone[tone + 1]; else if (n < .32) c = R.stone[tone - 1];
        if (j === 0 || i === 0) c = R.stone[Math.min(5, tone + 1)];
        if (j === 14 || i === 14) c = R.stone[tone - 1];
        im.set(ox + i, oy + j, c, 255, true);
      }
      if (hs(gx, gy, s + 9) > .6) { let x = ox + 3 + (hs(gx, gy, s + 5) * 8 | 0), y = oy + 2; for (let k = 0; k < 9; k++) { im.set(x, y, R.stone[1], 255, true); y++; if (hs(k, gx, s) > .5) x++; } }
    }
    for (let k = 0; k < 30; k++) { const x = r() * TILE | 0, y = r() * TILE | 0; if (im.get(x, y)[0] < 70) im.set(x, y, R.grass[2]); }
  },
  // the side of a cliff: strata of blocks with cracks and a little moss
  cliff(im, r, s) {
    let y = 0;
    while (y < TILE) {
      const h = 6 + (r() * 5 | 0);
      let x = r() * 10 | 0;
      while (x < TILE + 12) {
        const w = 8 + (r() * 14 | 0), tone = 2 + (r() * 2.4 | 0);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          let c = R.cliff[tone];
          if (j === 0) c = R.cliff[tone + 1];
          if (j === h - 1 || i === w - 1) c = R.cliff[0];
          else if (j === h - 2) c = R.cliff[tone - 1];
          if (i === 0 && j > 0) c = R.cliff[Math.min(5, tone + 1)];
          if (tn(x + i, y + j, TILE, 8, s) > .68 && j > 0 && j < h - 1) c = R.cliff[tone - 1];
          im.set(x + i, y + j, c, 255, true);
        }
        if (r() < .35) for (let i = 1; i < w - 1; i++) if (hs(x + i, y, s) > .4) { im.set(x + i, y, R.grass[3], 255, true); if (hs(x + i, y + 1, s) > .7) im.set(x + i, y + 1, R.grass[2], 255, true); }
        x += w;
      }
      y += h;
    }
  },
  // cut stone in courses, for walls, towers and bridges
  brick(im, r, s) {
    for (let row = 0; row < TILE / 8; row++) {
      const oy = row * 8, off = (row % 2) * 6;
      for (let b = -1; b < TILE / 12 + 1; b++) {
        const ox = b * 12 + off, tone = 2 + (hs(b, row, s) * 2.3 | 0);
        for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) {
          let c = R.brick[tone];
          if (j === 7 || i === 11) c = R.brick[0];
          else if (j === 0 || i === 0) c = R.brick[tone + 1];
          else if (j === 6 || i === 10) c = R.brick[tone - 1];
          else if (tn(ox + i, oy + j, TILE, 4, s) > .66) c = R.brick[tone - 1];
          im.set(ox + i, oy + j, c, 255, true);
        }
      }
    }
  },
  plaster(im, r, s) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const n = tn(x, y, TILE, 16, s) * .7 + hs(x, y, s) * .3;
      im.set(x, y, n > .74 ? R.plaster[5] : n > .42 ? R.plaster[4] : n > .2 ? R.plaster[3] : R.plaster[2]);
    }
    for (let k = 0; k < 4; k++) { let x = r() * TILE | 0, y = r() * TILE | 0; for (let j = 0; j < 6; j++) { im.set(x, y, R.plaster[2], 255, true); y++; if (r() < .5) x += r() < .5 ? 1 : -1; } }
  },
  // boards that run along u: siding, floors, bridges and docks
  planks(im, r, s) {
    for (let row = 0; row < TILE / 4; row++) {
      const oy = row * 4;
      let x = -(r() * 20 | 0);
      while (x < TILE) {
        const len = 18 + (r() * 22 | 0), tone = 2 + (r() * 2.2 | 0);
        for (let j = 0; j < 4; j++) for (let i = 0; i < len; i++) {
          let c = R.wood[tone];
          if (j === 3) c = R.wood[0];
          else if (j === 0) c = R.wood[tone + 1];
          else if (hs(x + i, oy + j, s) > .9 || pn((x + i) / 7, oy + j, 64, s) > .72) c = R.wood[tone - 1];
          if (i === len - 1) c = R.wood[0];
          im.set(x + i, oy + j, c, 255, true);
        }
        im.set(x + 2, oy + 1, R.iron[2], 255, true); im.set(x + len - 3, oy + 1, R.iron[2], 255, true);
        x += len;
      }
    }
  },
  // dark timber for beams and posts
  timber(im, r, s) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const g = pn(x / 3, y / 18, 21, s);
      im.set(x, y, g > .7 ? R.wood[3] : g > .35 ? R.wood[2] : R.wood[1]);
    }
  },
  // rows of curved clay tiles; v runs down the roof from the ridge
  roof(im, r, s, ramp = R.roof) {
    for (let row = 0; row < TILE / 5; row++) {
      const oy = row * 5, off = (row % 2) * 3;
      for (let b = -1; b < TILE / 6 + 1; b++) {
        const ox = b * 6 + off, tone = 2 + (hs(b, row, s) * 2.4 | 0);
        for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) {
          let c = ramp[tone];
          if (j === 4) c = (i === 0 || i === 5) ? ramp[0] : ramp[1];
          else if (i === 5) c = ramp[1];
          else if (j === 0) c = ramp[tone + 1];
          else if (i === 0) c = ramp[Math.min(5, tone + 1)];
          else if (j === 3) c = ramp[tone - 1];
          im.set(ox + i, oy + j, c, 255, true);
        }
      }
    }
  },
  slate(im, r, s) {
    for (let row = 0; row < TILE / 4; row++) {
      const oy = row * 4, off = (row % 2) * 4;
      for (let b = -1; b < TILE / 8 + 1; b++) {
        const ox = b * 8 + off, tone = 2 + (hs(b, row, s) * 2.3 | 0);
        for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
          let c = R.slate[tone];
          if (j === 3) c = R.slate[0]; else if (i === 7) c = R.slate[1]; else if (j === 0) c = R.slate[tone + 1];
          im.set(ox + i, oy + j, c, 255, true);
        }
      }
    }
  },
  thatch(im, r, s) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const row = y % 10, g = pn(x / 1.5, y / 9, 43, s);
      let c = g > .62 ? R.thatch[4] : g > .35 ? R.thatch[3] : R.thatch[2];
      if (row === 9) c = R.thatch[1]; else if (row === 8 && hs(x, y, s) > .4) c = R.thatch[2];
      if (row === 0 && hs(x, y, s) > .5) c = R.thatch[5];
      im.set(x, y, c);
    }
  },
  hedge(im, r, s) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const n = tn(x, y, TILE, 8, s, 2), c = pn(x / 3, y / 3, 21, s + 3);
      im.set(x, y, R.leaf[Math.max(1, Math.min(5, Math.round(1 + n * 2.5 + (c - .5) * 2.4)))]);
    }
  },
  // window (16 × 20 texels in the corner): frame, sill, four panes of glass that light up at night
  window(im) {
    im.rect(0, 0, TILE, TILE, R.wood[2]);
    const G = R.glass;
    im.rect(0, 0, 16, 20, R.wood[1]);
    im.rect(1, 1, 14, 18, R.wood[3]);
    for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) {
      const x0 = 2 + px * 6 + px, y0 = 2 + py * 8;
      for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
        let c = j === 0 ? G[1] : (i + j) % 7 === 3 ? G[4] : (i + j) % 7 === 4 ? G[3] : G[2];
        if (j === 6) c = G[1];
        im.set(x0 + i, y0 + j, c, 150);
      }
    }
    im.rect(0, 18, 16, 2, R.wood[4]); im.rect(0, 19, 16, 1, R.wood[1]);
  },
  // a door (16 × 28 texels): boards, iron bands and a ring
  door(im) {
    im.rect(0, 0, TILE, TILE, R.wood[2]);
    im.rect(0, 0, 16, 28, R.wood[1]);
    for (let b = 0; b < 4; b++) for (let y = 1; y < 28; y++) for (let x = 1 + b * 3.5 | 0; x < (1 + (b + 1) * 3.5 | 0); x++) {
      const e = x === (1 + (b + 1) * 3.5 | 0) - 1;
      im.set(x, y, e ? R.wood[1] : (hs(x, y, 4) > .85 ? R.wood[2] : R.wood[3 + (b % 2)]));
    }
    for (const y of [5, 21]) { im.rect(1, y, 14, 2, R.iron[2]); im.rect(1, y, 14, 1, R.iron[3]); }
    im.set(11, 14, R.iron[4]); im.set(12, 14, R.iron[3]); im.set(11, 15, R.iron[2]); im.set(12, 15, R.iron[1]);
  },
  // a crate side (16 × 16 texels, repeats)
  crate(im) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const i = x % 16, j = y % 16;
      let c = R.wood[3 + (hs(x >> 2, y, 3) > .7 ? 1 : 0)];
      if (j % 5 === 4) c = R.wood[2];
      if (i < 2 || i > 13 || j < 2 || j > 13) c = i === 0 || j === 0 ? R.wood[5] : R.wood[4];
      if (i === 15 || j === 15) c = R.wood[1];
      if (Math.abs(i - j) < 2 && i > 1 && i < 14) c = i === j ? R.wood[4] : R.wood[2];
      im.set(x, y, c);
    }
  },
  awning(im) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const st = Math.floor(x / 8) % 2;
      im.set(x, y, st ? (y % 16 === 15 ? '#b8b0a2' : '#efe6d4') : (y % 16 === 15 ? '#7a2422' : '#b8382f'));
    }
  },
};
export const TILE_NAMES = Object.keys(T);
export function tiles() {
  return TILE_NAMES.map((n, i) => {
    const im = n === 'slate' ? tile((a, b, c) => T.slate(a, b, c), 900 + i) : tile((a, b, c) => T[n](a, b, c), 900 + i * 7);
    return im.d;
  });
}
export const layer = name => { const i = TILE_NAMES.indexOf(name); if (i < 0) throw new Error(`No tile ${name}`); return i; };

// ------------------------------------------------------------------ sprites
// Sprites are packed onto one sheet; each has frames of the same size, its foot at the bottom middle.
export const SHEET = 1024;
const sheet = new Img(SHEET, SHEET);
export const SPR = {};
let cx = 1, cy = 1, rowH = 0;
function place(name, w, h, frames, draw) {
  const fw = w + 2, fh = h + 2; // a texel of room for the outline on every side
  const list = [];
  for (let f = 0; f < frames; f++) {
    if (cx + fw + 1 > SHEET) { cx = 1; cy += rowH + 2; rowH = 0; }
    const im = new Img(fw, fh);
    draw(im, f, 1, 1);
    sheet.blit(im, cx, cy);
    list.push([cx / SHEET, cy / SHEET, (cx + fw) / SHEET, (cy + fh) / SHEET]);
    cx += fw + 2; rowH = Math.max(rowH, fh);
  }
  SPR[name] = { w: fw, h: fh, frames: list };
}

// --- people: one body, 18 × 30 texels, seen three-quarters from the right
const ink = '#1c1424';
function chibi(im, f, ox, oy, p, pose = 'idle') {
  // pose frames: idle 0-1 (breath), walk 0-3, sit 0, wave 0-1
  const walk = pose === 'walk', bob = pose === 'idle' ? (f === 1 ? 1 : 0) : walk ? (f % 2 === 1 ? -1 : 0) : 0;
  const sit = pose === 'sit';
  const X = x => ox + x, Y = y => oy + y;
  const set = (x, y, c, a) => im.set(X(x), Y(y), c, a);
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const top = sit ? 5 : 0, by = bob + top;
  // legs and boots
  if (sit) {
    rect(5, 23, 9, 3, p.pants[2]); rect(5, 25, 9, 1, p.pants[1]);
    rect(12, 26, 3, 3, p.pants[2]); rect(12, 26, 1, 3, p.pants[1]);
    rect(12, 28, 5, 2, p.boot[2]); rect(12, 28, 5, 1, p.boot[3]);
  } else if (p.long) {
    const sway = walk ? [0, 1, 0, -1][f] : 0;
    for (let y = 20; y < 28; y++) { const w = 8 + Math.floor((y - 20) / 2); const x0 = 9 - Math.floor(w / 2) + (y > 24 ? sway : 0); rect(x0, y + by, w, 1, y === 27 ? p.long[1] : p.long[2]); set(x0, y + by, p.long[1]); set(x0 + w - 1, y + by, p.long[3]); }
    const fx = walk ? [[6, 11], [7, 10], [5, 12], [7, 10]][f] : [6, 11];
    rect(fx[0], 28, 3, 2, p.boot[2]); rect(fx[1], 28, 3, 2, p.boot[2]); rect(fx[0], 28, 3, 1, p.boot[3]); rect(fx[1], 28, 3, 1, p.boot[3]);
  } else {
    const L = walk ? [[[5, 22], [11, 22]], [[7, 22], [9, 22]], [[11, 22], [5, 22]], [[9, 22], [7, 22]]][f] : [[6, 22], [10, 22]];
    // back leg first, darker
    const [b, fr] = walk && (f === 2 || f === 3) ? [L[1], L[0]] : [L[0], L[1]];
    const leg = (x, y, front) => {
      rect(x, y + by, 3, 6 - by, front ? p.pants[2] : p.pants[1]); set(x, y + by, p.pants[front ? 3 : 2]);
      rect(x, 27, front ? 4 : 3, 3, p.boot[front ? 2 : 1]); rect(x, 27, front ? 4 : 3, 1, p.boot[front ? 3 : 2]);
    };
    leg(b[0], b[1], false); leg(fr[0], fr[1], true);
  }
  // cloak behind the body
  if (p.cloak) {
    const c = p.cloak, flare = walk ? [1, 0, 2, 0][f] : 0;
    for (let y = 12; y < (sit ? 24 : 24); y++) { const w = 2 + Math.floor((y - 12) / 4) + (y > 18 ? flare : 0); rect(5 - w + 1, y + by, w, 1, y > 20 ? c[1] : c[2]); set(5 - w + 1, y + by, c[1]); }
  }
  // body
  const B = p.body;
  rect(5, 13 + by, 8, 8, B[2]); rect(5, 13 + by, 2, 8, B[1]); rect(11, 13 + by, 2, 7, B[3]);
  rect(5, 20 + by, 8, 1, B[1]);
  if (p.apron) { rect(8, 15 + by, 5, 7, p.apron[3]); rect(8, 15 + by, 1, 7, p.apron[2]); }
  if (p.belt) { rect(5, 19 + by, 8, 1, p.belt[1]); set(10, 19 + by, '#e0b857'); }
  if (p.strap) { for (let k = 0; k < 6; k++) set(12 - k, 13 + k + by, p.strap[1]); rect(3, 17 + by, 4, 4, p.strap[2]); rect(3, 17 + by, 4, 1, p.strap[3]); set(3, 20 + by, p.strap[1]); set(6, 20 + by, p.strap[1]); }
  // scarf or collar
  if (p.scarf) { rect(5, 12 + by, 8, 2, p.scarf[2]); rect(5, 12 + by, 8, 1, p.scarf[3]); rect(4, 14 + by, 2, walk ? 3 : 4, p.scarf[1]); set(4, 14 + by, p.scarf[2]); }
  // arm (the near one) and hand
  const sw = walk ? [1, 0, -1, 0][f] : 0;
  if (pose === 'wave') {
    rect(12, 9 + by - f, 2, 6, B[3]); rect(12, 7 + by - f, 2, 2, p.skin[3]); set(13, 7 + by - f, p.skin[4]);
  } else if (p.staff) {
    rect(11, 14 + by, 2, 5, B[3]); rect(12, 18 + by, 2, 2, p.skin[3]);
    for (let y = 2; y < 30; y++) set(14, y + (y > 17 ? 0 : by), y < 4 ? p.staff[3] : p.staff[2]);
    set(14, 1 + by, p.gem || p.staff[3], p.gem ? 140 : 255); set(13, 2 + by, p.staff[2]); set(15, 2 + by, p.staff[2]);
  } else {
    rect(11 + Math.max(0, sw), 14 + by, 2, 6, B[3]); set(11 + Math.max(0, sw), 14 + by, B[4] || B[3]);
    rect(11 + sw + (sw < 0 ? 1 : 0), 19 + by, 2, 2, p.skin[3]);
  }
  // head: 10 × 10
  const hy = 2 + by, S = p.skin, H = p.hair;
  for (let y = 0; y < 10; y++) {
    const inset = y === 0 ? 2 : y === 1 ? 1 : y === 9 ? 1 : 0;
    for (let x = 4 + inset; x < 14 - inset; x++) set(x, hy + y, S[3]);
  }
  rect(8, hy + 9, 5, 1, S[2]); set(13, hy + 7, S[4]); set(12, hy + 6, S[4]);
  // hair: cap, back and fringe
  if (!p.bald) {
    for (let y = 0; y < 5; y++) { const inset = y === 0 ? 2 : y === 1 ? 1 : 0; for (let x = 4 + inset; x < 14 - inset; x++) set(x, hy + y, y === 0 || (y === 1 && x < 9) ? H[3] : H[2]); }
    for (let y = 4; y < (p.longHair ? 11 : 8); y++) rect(4, hy + y, 3, 1, H[y > 6 ? 1 : 2]);
    set(8, hy + 4, H[2]); set(9, hy + 5, H[2]); set(10, hy + 4, H[1]); set(12, hy + 4, H[2]); set(13, hy + 4, H[1]);
    set(5, hy + 1, H[4] || H[3]); set(6, hy + 1, H[4] || H[3]); set(7, hy, H[3]);
  } else {
    rect(4, hy + 4, 2, 4, H[2]);
  }
  if (p.hat) { const h = p.hat; rect(3, hy - 1, 12, 2, h[2]); rect(5, hy - 3, 8, 2, h[2]); rect(5, hy - 3, 8, 1, h[3]); rect(3, hy, 12, 1, h[1]); }
  if (p.hood) { const h = p.hood; for (let y = -1; y < 7; y++) { const inset = y < 1 ? 2 - y - 1 : 0; for (let x = 3 + inset; x < 15 - inset; x++) if (y < 2 || x < 8 || x > 13) set(x, hy + y, y < 1 ? h[3] : x < 6 ? h[1] : h[2]); } }
  // ear and eyes
  set(7, hy + 6, S[2]); set(7, hy + 7, S[2]);
  if (!p.closed) { set(10, hy + 6, ink); set(10, hy + 7, ink); set(12, hy + 6, ink); set(12, hy + 7, ink); }
  else { set(10, hy + 7, ink); set(12, hy + 7, ink); }
  set(13, hy + 8, '#e88a86');
  if (p.beard) { const b = p.beard; for (let y = 7; y < 14; y++) { const w = y < 10 ? 6 : 13 - y; rect(8, hy + y, Math.max(2, w), 1, y > 10 ? b[1] : b[2]); } set(10, hy + 6, b[3]); set(11, hy + 6, b[3]); }
  im.outline(ox - 1, oy - 1, 20, 32, ink, .78);
}
const people = {
  hero: { skin: R.skin, hair: ['#2a1710', '#4b2a18', '#6e4326', '#8f5c35', '#b07a4a'], body: ['#1b2f2c', '#24433d', '#2f5c52', '#43806f', '#5da08a'],
    cloak: ['#16222f', '#203448', '#2c4a63'], scarf: ['#5a2a10', '#9a4d17', '#d98a2b', '#f2b84f'], pants: ['#1d1614', '#3a2c24', '#4d3a2e', '#665040'],
    boot: ['#1a110d', '#3a2418', '#56351f', '#74492a'], strap: ['#2a1a10', '#5a3a20', '#8a6038', '#a87a4a'], belt: ['#1a110d', '#3b2416'] },
  elder: { skin: R.skin, hair: ['#8a8a92', '#b8b8c0', '#d8d8de', '#f0f0f4'], body: ['#221a33', '#352a4c', '#4a3c68', '#62528a', '#7c6ca4'], bald: true,
    long: ['#1a1428', '#2a2040', '#3c3058', '#54467a'], beard: ['#9a9aa4', '#c8c8d0', '#e8e8ee', '#ffffff'], boot: ['#1a110d', '#2a1a12', '#3b2416', '#56351f'],
    staff: ['#2a1a10', '#4a2e1a', '#6e4a2c', '#9a7048'], gem: '#8fe0ff', pants: R.wood },
  baker: { skin: R.skin, hair: ['#2a1206', '#4a2410', '#6e3a1c', '#8f532c'], body: ['#13233f', '#1c3460', '#284a82', '#3a63a3', '#5a82bf'], longHair: true,
    long: ['#101c34', '#18294a', '#22386a', '#304c8a'], apron: ['#8a8170', '#b8ae9a', '#ddd4c2', '#f3ecdf'], boot: ['#1a110d', '#3a2418', '#56351f', '#74492a'],
    hood: ['#5a1616', '#8a2420', '#b83a2e', '#d65a44'], pants: R.wood },
  merchant: { skin: ['#3a2018', '#6a3a28', '#9a5e42', '#bd7c5a', '#d89a76'], hair: ['#120c0a', '#221612', '#33221a', '#4a3226'], body: ['#3a2a10', '#5e4318', '#86622a', '#a8803c', '#c9a052'],
    apron: ['#4a3a2a', '#6a5640', '#8f7a5c', '#b39c78'], pants: ['#141820', '#22283a', '#2e3650', '#3e4868'], boot: ['#120c08', '#2a1a10', '#3b2416', '#56351f'],
    hat: ['#2a1a10', '#4a2e1a', '#6e4a2c', '#8f6a44'], belt: ['#1a110d', '#3b2416'] },
  scout: { skin: R.skin, hair: ['#3a1a0a', '#6a2e10', '#a04a1a', '#c86a2a', '#e08a44'], body: ['#3a1e10', '#5a3018', '#7a4626', '#9a6036', '#b87a4a'],
    pants: ['#1a1f14', '#2a3320', '#3a462c', '#4e5c3a'], boot: ['#1a110d', '#3a2418', '#56351f', '#74492a'], belt: ['#1a110d', '#3b2416'],
    scarf: ['#1a3a2a', '#24563a', '#2f7448', '#4a945c'] },
};
for (const [name, p] of Object.entries(people)) {
  place(`${name}-idle`, 18, 30, 2, (im, f, ox, oy) => chibi(im, f, ox, oy, p, 'idle'));
  place(`${name}-walk`, 18, 30, 4, (im, f, ox, oy) => chibi(im, f, ox, oy, p, 'walk'));
  place(`${name}-wave`, 18, 30, 2, (im, f, ox, oy) => chibi(im, f, ox, oy, p, 'wave'));
  place(`${name}-sit`, 18, 30, 1, (im, f, ox, oy) => chibi(im, f, ox, oy, p, 'sit'));
}

// --- a dog that trots beside the traveller (side view, 20 × 14)
place('dog-walk', 20, 14, 4, (im, f, ox, oy) => {
  const c = ['#2a1a12', '#5a3620', '#8a5a34', '#b07a4a', '#d6a46c'], w = '#efe4d0';
  const s = (x, y, k) => im.set(ox + x, oy + y, k);
  const b = f % 2 === 1 ? -1 : 0;
  for (let y = 5; y < 10; y++) for (let x = 4; x < 15; x++) s(x, y + b, y === 5 ? c[3] : y > 8 ? c[1] : c[2]);
  for (let x = 6; x < 13; x++) s(x, 9 + b, w);
  for (let y = 1; y < 7; y++) for (let x = 13; x < 18; x++) if (!(y === 1 && x === 17)) s(x, y + b, y < 3 ? c[3] : c[2]);
  s(18, 4 + b, c[2]); s(19, 4 + b, '#1c1424'); s(18, 5 + b, w); s(17, 5 + b, w); s(16, 3 + b, '#1c1424');
  s(13, 0 + b, c[1]); s(14, 0 + b, c[1]); s(13, 1 + b, c[1]); s(14, 1 + b, c[1]); s(14, 2 + b, c[1]);
  const tail = [[2, 3], [1, 2], [2, 3], [3, 2]][f];
  s(3, 5 + b, c[2]); s(tail[0], tail[1] + b + 1, c[3]); s(tail[0] - 1, tail[1] + b, c[3]);
  const legs = [[[5, 0], [12, 0]], [[6, 1], [11, -1]], [[5, 0], [12, 0]], [[4, -1], [13, 1]]][f];
  for (const [x, d] of legs) { for (let y = 10; y < 13; y++) { s(x + (y > 11 ? d : 0), y, c[1]); s(x + 1 + (y > 11 ? d : 0), y, c[2]); } }
  for (const [x, d] of legs) { s(x + 2, 11, c[1]); s(x + 2 + d, 12, c[1]); }
  im.outline(ox - 1, oy - 1, 22, 16, ink, .78);
});

// the dog resting: lying with its head up, breathing (two frames)
place('dog-rest', 20, 12, 2, (im, f, ox, oy) => {
  const c = ['#2a1a12', '#5a3620', '#8a5a34', '#b07a4a', '#d6a46c'], w = '#efe4d0';
  const s = (x, y, k) => im.set(ox + x, oy + y, k);
  const b = f ? 0 : 0, lift = f ? 1 : 0;
  for (let y = 6 + lift; y < 11; y++) for (let x = 3; x < 15; x++) s(x, y, y === 6 + lift ? c[3] : y > 9 ? c[1] : c[2]);
  for (let x = 5; x < 14; x++) s(x, 10, w);
  for (let y = 1; y < 7; y++) for (let x = 13; x < 18; x++) if (!(y === 1 && x === 17)) s(x, y + b, y < 3 ? c[3] : c[2]);
  s(18, 4, c[2]); s(19, 4, '#1c1424'); s(18, 5, w); s(17, 5, w); s(16, 3, '#1c1424');
  s(13, 0, c[1]); s(14, 0, c[1]); s(13, 1, c[1]); s(14, 1, c[1]); s(14, 2, c[1]);
  for (let x = 13; x < 19; x++) s(x, 10, c[1]); for (let x = 14; x < 19; x++) s(x, 11, c[2]);
  s(2, 9, c[2]); s(1, 10, c[3]); s(0, 10, c[3]);
  im.outline(ox - 1, oy - 1, 22, 14, ink, .78);
});

// --- trees, bushes and plants: canopies of lit blobs with leaf clumps
function canopy(im, ox, oy, W, H, blobs, ramp, seed, opt = {}) {
  const L = [-.55, -.65, .52], ll = Math.hypot(...L);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = -1, nx = 0, ny = 0, nz = 0;
    for (const [bx, by, br] of blobs) {
      const a = Math.atan2(y - by, x - bx);
      const rr = br * (1 + .12 * Math.sin(a * 7 + seed) + .08 * Math.sin(a * 13 + seed * 2.3));
      const dx = (x - bx) / rr, dy = (y - by) / rr, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const z = Math.sqrt(1 - d2);
      if (z + (by < H / 2 ? .1 : 0) > best) { best = z; nx = dx; ny = dy; nz = z; }
    }
    if (best < 0) continue;
    const clump = pn(x / 3.2, y / 3.2, 97, seed) - .5;
    let l = (nx * L[0] + ny * L[1] + nz * L[2]) / ll;
    l = l * .62 + .38 + clump * .55;
    if (opt.holes && pn(x / 2.4, y / 2.4, 61, seed + 3) > .8 && best < .5) continue;
    const t = Math.max(0, Math.min(1, l));
    im.set(ox + x, oy + y, ramp[1 + Math.min(ramp.length - 2, Math.floor(t * (ramp.length - 1)))]);
  }
  if (opt.fruit) for (let k = 0; k < opt.fruit; k++) {
    const x = Math.floor(hs(k, 1, seed) * W), y = Math.floor(hs(k, 2, seed) * H * .8);
    if (im.get(ox + x, oy + y) && im.get(ox + x + 1, oy + y + 1)) { im.set(ox + x, oy + y, opt.fruitC[1]); im.set(ox + x + 1, oy + y, opt.fruitC[0]); im.set(ox + x, oy + y + 1, opt.fruitC[0]); im.set(ox + x + 1, oy + y + 1, opt.fruitC[0]); }
  }
}
function trunk(im, ox, oy, x, y0, y1, w, ramp = R.wood) {
  for (let y = y0; y < y1; y++) {
    const ww = w + (y > y1 - 3 ? (y1 - y === 1 ? 4 : 2) : 0), x0 = x - Math.floor(ww / 2);
    for (let i = 0; i < ww; i++) im.set(ox + x0 + i, oy + y, i === 0 ? ramp[1] : i >= ww - 1 ? ramp[1] : (i === 1 ? ramp[4] : hs(i, y, 5) > .75 ? ramp[2] : ramp[3]));
  }
}
function tree(name, W, H, ramp, seed, o = {}) {
  place(name, W, H, 1, (im, f, ox, oy) => {
    const r = rng(seed), blobs = [];
    const cw = W * .5, ch = H * (o.crown ?? .62);
    blobs.push([W / 2, ch * .55, cw * .62]);
    for (let k = 0; k < (o.n ?? 6); k++) {
      const a = r() * Math.PI * 2, d = .45 + r() * .35;
      blobs.push([W / 2 + Math.cos(a) * cw * d * .8, ch * .55 + Math.sin(a) * ch * d * .42, cw * (.3 + r() * .2)]);
    }
    trunk(im, ox, oy, Math.floor(W / 2), Math.floor(ch * .6), H, o.trunk ?? 4, o.bark || R.wood);
    if (o.branch) { for (let k = 0; k < 5; k++) { im.set(ox + W / 2 - 2 - k, oy + ch * .75 - k, R.wood[2]); im.set(ox + W / 2 + 2 + k, oy + ch * .8 - k, R.wood[2]); } }
    canopy(im, ox, oy, W, Math.ceil(ch * 1.05), blobs, ramp, seed, o);
    im.outline(ox - 1, oy - 1, W + 2, H + 2, ink, .7);
  });
}
tree('oak', 46, 58, R.leaf, 11, { n: 7 });
tree('oak2', 40, 52, R.leaf, 23, { n: 6 });
tree('apple', 40, 50, R.leaf, 37, { n: 6, fruit: 26, fruitC: ['#b42a22', '#ee5a40'] });
tree('autumn', 44, 56, R.autumn, 41, { n: 7 });
tree('blossom', 42, 52, R.blossom, 53, { n: 7 });
tree('birch', 30, 56, ['#1c3420', '#2d5230', '#467a3a', '#69a04a', '#93c060', '#c2dc84'], 67, { n: 5, crown: .55, trunk: 3, bark: ['#2a2a2a', '#5a5a5a', '#bdb8ad', '#d9d4c8', '#f2efe6'], holes: true });
// a pine: jagged tiers, lit from the left
function pine(name, W, H, seed, ramp = R.pine) {
  place(name, W, H, 1, (im, f, ox, oy) => {
    trunk(im, ox, oy, Math.floor(W / 2), H - 9, H, 3);
    const tiers = 5;
    for (let k = 0; k < tiers; k++) {
      const ty = 2 + k * (H - 12) / tiers, th = (H - 12) / tiers * 1.7, tw = W * (.32 + .68 * (k + 1) / tiers) / 2;
      for (let y = 0; y < th; y++) {
        const half = tw * (y / th) * (1 + .18 * Math.sin(y * 2.1 + k + seed));
        for (let x = -Math.floor(half); x <= Math.floor(half); x++) {
          const u = x / Math.max(1, half), jag = (y > th - 3) && hs(x, k, seed) > .55;
          if (jag && Math.abs(u) > .3) continue;
          let l = .55 - u * .38 - y / th * .25 + (pn((x + 40) / 2.5, (ty + y) / 2.5, 31, seed) - .5) * .5;
          im.set(ox + W / 2 + x, oy + ty + y, ramp[1 + Math.max(0, Math.min(4, Math.floor(l * 5)))]);
        }
      }
    }
    im.outline(ox - 1, oy - 1, W + 2, H + 2, ink, .7);
  });
}
pine('pine', 30, 60, 5);
pine('pine2', 24, 46, 9);
function bush(name, W, H, ramp, seed, o = {}) {
  place(name, W, H, 1, (im, f, ox, oy) => {
    const r = rng(seed), blobs = [];
    for (let k = 0; k < (o.n ?? 4); k++) blobs.push([W * (.25 + r() * .5), H * (.45 + r() * .2), H * (.35 + r() * .2)]);
    canopy(im, ox, oy, W, H, blobs, ramp, seed, o);
    im.outline(ox - 1, oy - 1, W + 2, H + 2, ink, .7);
  });
}
bush('bush', 24, 15, R.leaf, 71);
bush('bush2', 18, 12, R.leaf, 73, { fruit: 6, fruitC: ['#a0202a', '#e04a5a'] });
bush('bushFlower', 20, 13, R.leaf, 79, { fruit: 9, fruitC: ['#e0a0c0', '#fde6ef'] });
// grass tufts and flowers from little maps
const tufts = [
  ['....a.....', '.a..ab..a.', '.ab.bb.ab.', '..bbcbbb..', '.bccccccb.'],
  ['...a..a...', 'a..ab.ab..', 'ab.bb.bb.a', '.bbcbbcbb.', 'bcccccccc.'],
  ['..a....a..', '..ab..ab..', '.abb.abb..', 'bbcbbbcb..', '.cccccc...'],
];
tufts.forEach((m, i) => place(`grass${i}`, 10, 5, 1, (im, f, ox, oy) => im.map(ox, oy, m, { a: R.grass[5], b: R.grass[4], c: R.grass[2] })));
const flowerC = { red: ['#a51e2a', '#e9465a'], yellow: ['#c98a10', '#f6d244'], white: ['#b8b0b8', '#fbf6ee'], blue: ['#3a4ea8', '#7d9cf0'], violet: ['#6a3a9a', '#b07ee0'] };
for (const [k, c] of Object.entries(flowerC)) place(`flower-${k}`, 7, 8, 1, (im, f, ox, oy) => im.map(ox, oy, ['.a...a.', 'aba.aba', '.a.c.a.', '..c.c..', '.ccdc..', '..cdc..', '...d...', '..ddd..'], { a: c[1], b: '#f5e27a', c: R.grass[3], d: R.grass[2] }));
place('reeds', 9, 16, 1, (im, f, ox, oy) => im.map(ox, oy, ['.b.....b.', '.b..b..b.', '.a..b..a.', '.a..a..a.', '.a..a..a.', '.a..a.a..', '..a.a.a..', '..a.a.a..', '..a.aa...', '..aaa.a..', '.a.aa..a.', '.a.aa..a.', '..aaaa...', '..aacaa..', '.acccca..', 'cccccccc.'], { a: '#5f8f3e', b: '#6b4a2a', c: '#3c6a30' }));
place('fern', 14, 8, 1, (im, f, ox, oy) => im.map(ox, oy, ['....a....a....', '..aab...bab...', '.ab.ba.ab..ba.', 'ab...bab....b.', '.....cbc......', '....ccbcc.....', '...cc.b.cc....', '..c..ddd..c...'], { a: R.leaf[4], b: R.leaf[3], c: R.leaf[2], d: R.leaf[1] }));
// rocks
for (const [k, sd] of [['rock', 3], ['rock2', 8]]) place(k, 16, 10, 1, (im, f, ox, oy) => {
  canopy(im, ox, oy, 16, 10, [[6, 6, 5.5], [10.5, 7, 4.5]], R.stone, sd);
  for (let x = 2; x < 13; x++) if (hs(x, 0, sd) > .45) { im.set(ox + x, oy + 2 + (hs(x, 1, sd) * 2 | 0), R.grass[3]); }
  im.outline(ox - 1, oy - 1, 18, 12, ink, .7);
});

// --- props
place('barrel', 12, 15, 1, (im, f, ox, oy) => {
  for (let y = 0; y < 15; y++) { const w = 10 + (y > 2 && y < 12 ? 2 : 0); const x0 = 6 - w / 2; for (let i = 0; i < w; i++) { const u = i / (w - 1); im.set(ox + x0 + i, oy + y, y === 0 ? R.wood[4] : u < .2 ? R.wood[4] : u > .78 ? R.wood[1] : (i % 3 === 0 ? R.wood[2] : R.wood[3])); } }
  for (const y of [2, 11]) for (let i = 0; i < 12; i++) im.set(ox + i, oy + y, i < 3 ? R.iron[4] : i > 9 ? R.iron[1] : R.iron[2]);
  im.rect(ox + 1, oy, 10, 1, R.wood[5]);
  im.outline(ox - 1, oy - 1, 14, 17, ink, .78);
});
place('sack', 11, 11, 1, (im, f, ox, oy) => {
  canopy(im, ox, oy, 11, 11, [[5.5, 7, 4.8], [5.5, 3.5, 3]], ['#3a2c1c', '#6a5434', '#9a8058', '#bfa478', '#dcc69a', '#efe0bc'], 4);
  im.set(ox + 5, oy + 1, '#5a4020'); im.set(ox + 4, oy + 2, '#5a4020'); im.set(ox + 6, oy + 2, '#5a4020');
  im.outline(ox - 1, oy - 1, 13, 13, ink, .78);
});
place('signpost', 14, 22, 1, (im, f, ox, oy) => {
  im.rect(ox + 6, oy + 4, 2, 18, R.wood[2]); im.rect(ox + 6, oy + 4, 1, 18, R.wood[3]);
  im.rect(ox, oy + 2, 14, 7, R.wood[3]); im.rect(ox, oy + 2, 14, 1, R.wood[5]); im.rect(ox, oy + 8, 14, 1, R.wood[1]);
  for (let x = 2; x < 12; x++) if (hs(x, 1, 7) > .35) im.set(ox + x, oy + 5, R.wood[1]);
  im.set(ox + 13, oy + 5, R.wood[2]);
  im.outline(ox - 1, oy - 1, 16, 24, ink, .78);
});
// a street lamp: iron post, four panes of glass that glow
place('lamppost', 10, 42, 1, (im, f, ox, oy) => {
  const I = R.iron;
  im.rect(ox + 4, oy + 12, 2, 28, I[2]); im.rect(ox + 4, oy + 12, 1, 28, I[3]);
  im.rect(ox + 2, oy + 38, 6, 4, I[2]); im.rect(ox + 2, oy + 38, 6, 1, I[4]);
  im.rect(ox + 1, oy + 2, 8, 1, I[3]); im.rect(ox + 2, oy + 1, 6, 1, I[3]); im.rect(ox + 4, oy, 2, 1, I[4]);
  for (let y = 3; y < 10; y++) for (let x = 1; x < 9; x++) im.set(ox + x, oy + y, x === 1 || x === 8 || x === 5 ? I[1] : y === 3 ? '#fff3c4' : '#ffd27a', x === 1 || x === 8 || x === 5 ? 255 : 140);
  im.rect(ox + 1, oy + 10, 8, 2, I[2]); im.rect(ox + 3, oy + 11, 4, 1, I[1]);
  im.outline(ox - 1, oy - 1, 12, 44, ink, .7);
});
place('lantern', 6, 9, 1, (im, f, ox, oy) => {
  im.rect(ox + 2, oy, 2, 1, R.iron[3]); im.rect(ox, oy + 1, 6, 1, R.iron[2]);
  for (let y = 2; y < 7; y++) for (let x = 0; x < 6; x++) im.set(ox + x, oy + y, x === 0 || x === 5 ? R.iron[1] : '#ffd27a', x === 0 || x === 5 ? 255 : 140);
  im.rect(ox, oy + 7, 6, 2, R.iron[2]);
  im.outline(ox - 1, oy - 1, 8, 11, ink, .7);
});
// fire: four frames of flame over logs (campfire) or in an iron bowl (brazier); flames glow
function flame(im, ox, oy, W, H, f, seed) {
  const cols = ['#fff6d8', '#ffd76a', '#ff9a2e', '#e2521c', '#9a2a14'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - W / 2 + .5) / (W / 2), v = 1 - y / H;
    const wob = pn(x / 2.2 + f * .7, (y + f * 3) / 2.6, 37, seed) - .5;
    const hgt = (1 - Math.abs(u) * 1.2) * (.75 + wob * .9);
    if (v > hgt || hgt <= 0) continue;
    const k = v / hgt, core = 1 - Math.abs(u) * 1.6;
    const t = k * .9 - core * .45 + .3;
    const c = t < .25 ? 0 : t < .45 ? 1 : t < .7 ? 2 : t < .9 ? 3 : 4;
    im.set(ox + x, oy + y, cols[c], c < 2 ? 128 : c < 4 ? 150 : 205);
  }
}
place('campfire', 18, 18, 4, (im, f, ox, oy) => {
  flame(im, ox + 3, oy, 12, 14, f, 3);
  im.map(ox, oy + 12, ['......aaaa........', '..ab.aabbaa..ba...', '.abbbbbcbbbbbbba..', 'abbccccbccccccbbba', '.cddcccdddcccddc..', '..dd....dd...dd...'], { a: R.wood[4], b: R.wood[3], c: R.wood[2], d: R.stone[2] });
  im.outline(ox - 1, oy - 1, 20, 20, ink, .6);
});
place('brazier', 12, 24, 4, (im, f, ox, oy) => {
  flame(im, ox + 1, oy, 10, 12, f, 7);
  im.map(ox, oy + 10, ['aaaaaaaaaaaa', '.bbbbbbbbbb.', '..cccccccc..', '....cddc....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '....dddd....', '...dddddd...', '..dddddddd..', '..dd....dd..', '.dd......dd.'], { a: R.iron[4], b: R.iron[3], c: R.iron[2], d: R.iron[1] });
  im.outline(ox - 1, oy - 1, 14, 26, ink, .6);
});
place('brazier-off', 12, 24, 1, (im, f, ox, oy) => {
  im.map(ox, oy + 8, ['...a.aa.a...', '..aabaabaa..'], { a: R.wood[2], b: R.wood[1] });
  im.map(ox, oy + 10, ['aaaaaaaaaaaa', '.bbbbbbbbbb.', '..cccccccc..', '....cddc....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '....dddd....', '...dddddd...', '..dddddddd..', '..dd....dd..', '.dd......dd.'], { a: R.iron[4], b: R.iron[3], c: R.iron[2], d: R.iron[1] });
  im.outline(ox - 1, oy - 1, 14, 26, ink, .6);
});
place('torch', 6, 20, 4, (im, f, ox, oy) => {
  flame(im, ox, oy, 6, 9, f, 11);
  im.rect(ox + 1, oy + 8, 4, 2, R.iron[2]); im.rect(ox + 2, oy + 10, 2, 10, R.wood[2]); im.rect(ox + 2, oy + 10, 1, 10, R.wood[3]);
  im.outline(ox - 1, oy - 1, 8, 22, ink, .6);
});
// a paper lantern that floats up into the night
place('skylantern', 8, 10, 1, (im, f, ox, oy) => {
  im.map(ox, oy, ['..aaaa..', '.abbbba.', 'abbccbba', 'abccccba', 'abccccba', 'abccccba', 'abbccbba', '.abbbba.', '..dddd..', '...ee...'], { a: '#e06a2a', b: '#ffb04a', c: '#ffe08a', d: '#5a2a14', e: '#fff2c0' }, { a: 200, b: 160, c: 132, e: 128 });
});
// a banner on a pole, four frames of wind
place('banner', 14, 30, 4, (im, f, ox, oy) => {
  im.rect(ox, oy, 2, 30, R.wood[2]); im.rect(ox, oy, 1, 30, R.wood[4]); im.rect(ox - 0, oy - 0, 2, 1, '#e0b857');
  const c = ['#5a1418', '#8a2420', '#b83a2e', '#d65a44'];
  for (let y = 2; y < 18; y++) for (let x = 2; x < 14; x++) {
    const wv = Math.sin(x * .7 - f * Math.PI / 2) * 1.2;
    const yy = y + Math.round(wv * (x - 2) / 12);
    if (y > 15 && Math.abs(x - 8) < (y - 15) * 2) continue;
    const sh = Math.cos(x * .7 - f * Math.PI / 2);
    im.set(ox + x, oy + yy, sh > .5 ? c[3] : sh > -.3 ? c[2] : c[1]);
  }
  for (let x = 4; x < 12; x++) im.set(ox + x, oy + 8 + Math.round(Math.sin(x * .7 - f * Math.PI / 2) * 1.2 * (x - 2) / 12), '#e0b857');
  im.outline(ox - 1, oy - 1, 16, 32, ink, .7);
});
// little things that fly and fall
place('bird', 7, 4, 2, (im, f, ox, oy) => im.map(ox, oy, f ? ['.......', 'aa.b.aa', '..aaa..', '...a...'] : ['a.....a', '.a.b.a.', '..aaa..', '.......'], { a: '#2a2430', b: '#4a4450' }));
place('butterfly', 5, 4, 2, (im, f, ox, oy) => im.map(ox, oy, f ? ['.....', 'ab.ba', '.bcb.', '.....'] : ['a...a', 'ab.ba', 'aacaa', '.a.a.'], { a: '#f2c94c', b: '#e08a2a', c: '#2a1a10' }));
place('leaf', 3, 3, 2, (im, f, ox, oy) => im.map(ox, oy, f ? ['.a.', 'aba', '.a.'] : ['aa.', 'aba', '.aa'], { a: '#d06a24', b: '#8a3a18' }));
place('petal', 3, 2, 1, (im, f, ox, oy) => im.map(ox, oy, ['ab.', '.aa'], { a: '#f6c6d4', b: '#fde8ee' }));
// smoke puffs from chimneys
for (const [k, r0] of [['puff', 4.6], ['puff2', 3.4]]) place(k, 10, 10, 1, (im, f, ox, oy) => {
  canopy(im, ox, oy, 10, 10, [[5, 5.5, r0], [3.5, 4, r0 * .6], [6.5, 4.5, r0 * .55]], ['#4a4c58', '#6a6c78', '#8c8e98', '#aeb0b8', '#cfd0d6', '#e8e8ec'], 9);
});
// a cloud far off in the day sky
place('cloud', 64, 22, 1, (im, f, ox, oy) => {
  canopy(im, ox, oy, 64, 22, [[14, 15, 8], [26, 11, 11], [40, 12, 9], [51, 15, 7], [33, 16, 8], [20, 17, 6]], ['#8a98b8', '#a9b6d0', '#c8d2e4', '#e2e8f2', '#f4f6fa', '#ffffff'], 21);
});
// a fence segment: two posts and two rails (one unit wide)
place('fence', 16, 12, 1, (im, f, ox, oy) => {
  for (const x of [1, 13]) { im.rect(ox + x, oy, 2, 12, R.wood[3]); im.rect(ox + x, oy, 1, 12, R.wood[4]); im.set(ox + x, oy, R.wood[5]); im.set(ox + x + 1, oy, R.wood[4]); }
  for (const y of [3, 7]) { im.rect(ox, oy + y, 16, 2, R.wood[3]); im.rect(ox, oy + y, 16, 1, R.wood[4]); }
  im.outline(ox - 1, oy - 1, 18, 14, ink, .78);
});
place('wheat', 10, 14, 1, (im, f, ox, oy) => im.map(ox, oy, ['.a...a..a.', 'aba.aba.ab', '.a...a..a.', 'aba.aba.ab', '.c...c..c.', '.c..c...c.', '..c.c..c..', '..c.c..c..', '..cc..c...', '...c.cc...', '...cc.c...', '...ccc....', '...cc.....', '..ccc.....'], { a: '#e8c35a', b: '#b8902e', c: '#9a8a3a' }));
place('crystal', 10, 18, 1, (im, f, ox, oy) => {
  im.map(ox, oy, ['....a.....', '...aba....', '...abc....', '..abbc..a.', '..abbcc.ab', '..abbcc.bc', '.abbbcc.bc', '.abbbccabc', '.abbbccbcc', '.abbbbccc.', '..abbbcc..', '..abbbcc..', '...abcc...', '..ddddddd.', '.ddeeeeedd', 'ddeeeeeedd', '.ddddddd..', '..........'],
    { a: '#e8fbff', b: '#8fe0ff', c: '#3a8ac8', d: R.stone[2], e: R.stone[3] }, { a: 130, b: 160, c: 215 });
  im.outline(ox - 1, oy - 1, 12, 20, ink, .7);
});

export const atlas = () => sheet.d;
// The frame of a sprite at time t (frames step at fps, phase shifts a sprite's cycle).
export function frameOf(name, t, fps = 8, phase = 0) {
  const s = SPR[name]; if (!s) throw new Error(`No sprite ${name}`);
  const n = s.frames.length;
  return s.frames[((Math.floor(t * fps + phase) % n) + n) % n];
}
