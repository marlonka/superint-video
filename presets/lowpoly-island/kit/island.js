// The low-poly island in code: light by the hour, faceted land on a sea with a floor, and the things that
// live on it (houses, trees, rocks, boats, a lighthouse, a windmill, a dock, people, clouds, birds, smoke).
// Every builder draws into a Geo at the current transform; every moving part is a function of time.
import { Geo, F, GROW } from './geo.js';
import { M, v3, lin, clamp, mix, smooth, hash, hash2, fbm, noise2, TAU, PI } from './m.js';

// ------------------------------------------------------------------ palette
export const PAL = {
  sand: ['#efd9a7', '#e8cf98', '#f3e1b5'], wetSand: '#cdb07a', earth: ['#c98f5e', '#b87d50'],
  grass: ['#86c35d', '#78b852', '#93cc66', '#6dad4c'], meadow: '#a3d36e', forest: '#5f9e45',
  rock: ['#b3a897', '#a0968a', '#8e857a'], snow: '#f4f6f8', path: '#e2cfa0',
  pine: ['#2f7d50', '#3c8f5b', '#286b45'], leaf: ['#7dbd55', '#94cb5e', '#6aae4b', '#a7d06a'], trunk: '#8a5a3c',
  walls: ['#fbf4e6', '#f7dcc0', '#efe6d0', '#d9ebe4', '#fbe7b5'],
  roofs: ['#d6603f', '#c2473b', '#3f70a9', '#2e8f86', '#e2a23b', '#7b5ea7'],
  trim: '#6b4a37', glass: '#2e3c52', brick: '#b5624a', wood: '#a7754d', woodDark: '#7a5236',
  white: '#f8f5ee', red: '#d2463b', navy: '#2c4f86', skin: ['#f1c7a0', '#d9a27a', '#a86f4b', '#7a4b31'],
  shirts: ['#d6603f', '#3f70a9', '#f0c24b', '#2e8f86', '#f8f5ee', '#7b5ea7', '#e57a8f'],
  sea: { deep: '#165a99', shallow: '#3fd0c6', foam: '#f6fbff' },
};
const pick = (arr, k) => arr[Math.floor(hash(k) * arr.length) % arr.length];

// ------------------------------------------------------------------ light by the hour
// Keys of the day. Colours are sRGB hex; sun elevation in degrees. Night lights the world by the moon.
const DAY = [
  { h: 0, zen: '#060c26', hor: '#16295a', low: '#0b1638', el: -40, sun: '#000000', glow: '#0d1a40', amb: '#22356a', dn: '#141a2c', fog: .0035, lamps: 1, stars: 1, moon: 1, exp: 1.12, sat: 1.0, bloom: .16 },
  { h: 4.8, zen: '#0d1840', hor: '#2c3a72', low: '#131c40', el: -12, sun: '#000000', glow: '#30365e', amb: '#2c3d74', dn: '#191d30', fog: .004, lamps: 1, stars: .8, moon: .8, exp: 1.1, sat: 1.0, bloom: .14 },
  { h: 5.8, zen: '#2c4a86', hor: '#f4b496', low: '#5d6f9c', el: 1, sun: '#ff9c6b', glow: '#ff9a72', amb: '#6d7fb6', dn: '#5a4e5e', fog: .006, lamps: .5, stars: .15, moon: .2, exp: 1.04, sat: 1.02, bloom: .1 },
  { h: 7.5, zen: '#3c82cf', hor: '#d2e7ef', low: '#86a8c4', el: 18, sun: '#ffe7c4', glow: '#ffd9a8', amb: '#8db0dc', dn: '#9a8a6c', fog: .0055, lamps: 0, stars: 0, moon: 0, exp: 1, sat: 1.04, bloom: .06 },
  { h: 12, zen: '#2c7bcf', hor: '#c4e2f1', low: '#8ab4cf', el: 58, sun: '#fff5e6', glow: '#fff0d8', amb: '#93badf', dn: '#a0906c', fog: .005, lamps: 0, stars: 0, moon: 0, exp: 1, sat: 1.05, bloom: .05 },
  { h: 16, zen: '#3a7ecb', hor: '#d6e8ef', low: '#8eb0c8', el: 30, sun: '#ffeccb', glow: '#ffdcae', amb: '#8fb2da', dn: '#a08a68', fog: .0055, lamps: 0, stars: 0, moon: 0, exp: 1, sat: 1.05, bloom: .06 },
  { h: 18.2, zen: '#3f68b8', hor: '#ffcf96', low: '#a69ab6', el: 11, sun: '#ffbc78', glow: '#ffb470', amb: '#7889bf', dn: '#9a7258', fog: .005, lamps: 0, stars: 0, moon: 0, exp: 1, sat: 1.06, bloom: .08 },
  { h: 19.2, zen: '#3b4c92', hor: '#ff9a6c', low: '#86688e', el: 2, sun: '#ff8048', glow: '#ff8a5c', amb: '#6d7cb6', dn: '#7a5a5c', fog: .006, lamps: .35, stars: .05, moon: .1, exp: 1.02, sat: 1.06, bloom: .11 },
  { h: 20.2, zen: '#1c2a64', hor: '#6c5e9e', low: '#34306a', el: -6, sun: '#000000', glow: '#9a6a9a', amb: '#3f4f92', dn: '#2a2540', fog: .0055, lamps: 1, stars: .55, moon: .6, exp: 1.08, sat: 1.04, bloom: .15 },
  { h: 22, zen: '#081131', hor: '#1d3166', low: '#0d1a40', el: -30, sun: '#000000', glow: '#13204a', amb: '#26397a', dn: '#161c30', fog: .0035, lamps: 1, stars: 1, moon: 1, exp: 1.12, sat: 1.0, bloom: .16 },
  { h: 24, zen: '#060c26', hor: '#16295a', low: '#0b1638', el: -40, sun: '#000000', glow: '#0d1a40', amb: '#22356a', dn: '#141a2c', fog: .0035, lamps: 1, stars: 1, moon: 1, exp: 1.12, sat: 1.0, bloom: .16 },
];
const lmix = (a, b, t) => v3.mix(lin(a), lin(b), t);
// The light of one hour (0..24). azimuth turns the sun around the island (radians, 0 = from +z).
export function lightAt(hour, { azimuth = .7, moonAzimuth, moonElevation = .67 } = {}) {
  hour = ((hour % 24) + 24) % 24;
  let i = 0; while (i < DAY.length - 2 && hour >= DAY[i + 1].h) i++;
  const a = DAY[i], b = DAY[i + 1], t = smooth(0, 1, (hour - a.h) / (b.h - a.h));
  const num = k => mix(a[k], b[k], t), col = k => lmix(a[k], b[k], t);
  const el = num('el') * PI / 180;
  const sunDir = v3.norm([Math.cos(el) * Math.sin(azimuth), Math.sin(el), Math.cos(el) * Math.cos(azimuth)]);
  const maz = moonAzimuth ?? azimuth + 2.2;
  const moonDir = v3.norm([Math.sin(maz) * Math.cos(moonElevation), Math.sin(moonElevation), Math.cos(maz) * Math.cos(moonElevation)]);
  const sunK = smooth(-2, 6, num('el')) * 3.7, moonK = num('moon');
  const sunCol = col('sun').map(c => c * sunK);
  const useMoon = sunK < .05 && moonK > 0;
  return {
    hour, sunDir, moonDir,
    light: useMoon ? { dir: moonDir, color: [.16 * moonK, .22 * moonK, .42 * moonK], on: 1 } : { dir: sunDir, color: sunCol, on: sunK > .002 ? 1 : 0 },
    env: {
      zen: col('zen'), hor: col('hor'), low: col('low'), sunGlow: col('glow').map(c => c * .9), sunDisk: col('sun').map(c => c * 24 * smooth(-1, 2, num('el'))), sunSize: .035,
      moonDir, moon: moonK, stars: num('stars'),
      ambUp: col('amb').map(c => c * 1.05), ambDn: col('dn'), fill: col('amb').map(c => c * .12),
      lamps: num('lamps'), lampCol: [5.2, 3.1, 1.35], fogDen: num('fog'),
    },
    grade: { exp: num('exp'), sat: num('sat'), bloom: num('bloom') },
  };
}
// Put the light of an hour into the engine.
export function applyHour(E, hour, o = {}) {
  const L = lightAt(hour, o);
  E.sun.dir = L.light.dir; E.sun.color = L.light.color; E.sun.on = L.light.on;
  Object.assign(E.env, L.env);
  E.grade.exp = L.grade.exp * (o.exposure ?? 1); E.grade.sat = L.grade.sat; E.grade.bloom = L.grade.bloom;
  return L;
}

// ------------------------------------------------------------------ land
// A height field: island blobs that rise from the sea, a little noise, soft terraces and flat pads where
// things stand. H(x, z) is the ground; the sea is at y = 0.
export function makeLand({ seed = 1, blobs = [[0, 0, 12, 3.2]], noise = .7, terrace = .55, step = .85, pads = [], beach = .35, warp = .22, floor = -2.4 }) {
  const s = seed * 17.17;
  const base = (x, z) => {
    let h = 0, near = 1e9;
    for (const [bx, bz, r, bh] of blobs) {
      const w = 1 + (fbm(x * .09 + s, z * .09 - s, 3) - .5) * 2 * warp;
      const d = Math.hypot(x - bx, z - bz) / (r * w);
      if (d < 1) { const f = (1 - d * d); h += bh * f * f; }
      near = Math.min(near, (d - 1) * r);
    }
    h += (fbm(x * .23 + s * 2, z * .23 + s, 4) - .5) * noise * smooth(0, .8, h);
    // beyond the coast the sea floor falls away, so the shallows are a ring and not a lake
    const o = h - .55 - Math.max(0, near) * .55;
    return near > 0 ? Math.min(o, -.25 - near * .75) : o;
  };
  const shaped = (x, z) => {
    const h = base(x, z);
    if (h <= beach) return h;
    const k = (h - beach) / step, f = k - Math.floor(k);
    const t = beach + step * (Math.floor(k) + smooth(.62, 1, f));
    return mix(h, t, terrace);
  };
  const padList = pads.slice();
  const H = (x, z) => {
    let h = shaped(x, z);
    for (const [px, pz, r, py] of padList) {
      const d = Math.hypot(x - px, z - pz);
      if (d < r + .9) h = mix(h, py, smooth(r + .9, r, d));
    }
    return Math.max(h, floor);
  };
  const slope = (x, z, e = .35) => Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
  return { H, base: shaped, slope, pads: padList, seed };
}

// Places for things on the land: flat enough, at the right height, apart from each other.
export function sites(land, { n = 12, center = [0, 0], spread = 8, gap = 1.7, minH = .5, maxH = 4, maxSlope = .35, seed = 3, avoid = [] } = {}) {
  const out = [];
  for (let k = 0; k < 4000 && out.length < n; k++) {
    const a = hash(seed * 31 + k) * TAU, r = Math.sqrt(hash(seed * 57 + k * 1.3)) * spread;
    const x = center[0] + Math.cos(a) * r, z = center[1] + Math.sin(a) * r;
    const h = land.base(x, z);
    if (h < minH || h > maxH || land.slope(x, z) > maxSlope) continue;
    if (out.some(p => Math.hypot(p[0] - x, p[1] - z) < gap)) continue;
    if (avoid.some(([ax, az, ar]) => Math.hypot(ax - x, az - z) < ar)) continue;
    out.push([x, z, h]);
  }
  return out;
}

// The faceted ground: a jittered triangle lattice, each facet coloured by height, slope and paths.
// grow: {t0, speed, center} makes the land rise from the sea facet by facet from the centre outwards.
export function buildLand(g, land, { extent = [-16, -16, 16, 16], cell = .55, paths = [], pathW = .28, snow = 99, grow = null, seed = 5, meadow = null } = {}) {
  const [x0, z0, x1, z1] = extent, H = land.H;
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / (cell * .866));
  const P = (i, j) => {
    const k = i * 7349 + j * 9157 + seed * 131;
    const x = x0 + (i + (j & 1) * .5) * cell + (hash(k) - .5) * cell * .42, z = z0 + j * cell * .866 + (hash(k + 17) - .5) * cell * .42;
    return [x, H(x, z), z];
  };
  const pts = []; for (let j = 0; j <= nz; j++) { pts[j] = []; for (let i = 0; i <= nx + 1; i++) pts[j][i] = P(i, j); }
  const aoAt = p => { const r = 1.1; let s = 0; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; s += H(p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r); } return clamp(1 - Math.max(0, s / 6 - p[1]) * .32, .62, 1); };
  const segD = (x, z) => { let d = 1e9; for (const pl of paths) for (let k = 0; k < pl.length - 1; k++) { const [ax, az] = pl[k], [bx, bz] = pl[k + 1]; const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; const t = clamp(((x - ax) * dx + (z - az) * dz) / l2); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
  const face = (a, b, c) => {
    if (Math.max(a[1], b[1], c[1]) < -2.2) return;
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a)));
    const sl = 1 - Math.abs(n[1]), k = hash2(Math.round(cx * 97), Math.round(cz * 89) + seed);
    const patch = fbm(cx * .16 + seed, cz * .16, 2);
    let col;
    if (cy < -.04) col = PAL.wetSand;
    else if (cy < .3 + patch * .25 && sl < .5) col = PAL.sand[Math.floor(k * 3)];
    else if (sl > .42) col = cy > 2.2 || sl > .7 ? PAL.rock[Math.floor(k * 3)] : PAL.earth[Math.floor(k * 2)];
    else if (cy > snow) col = PAL.snow;
    else if (paths.length && segD(cx, cz) < pathW) col = PAL.path;
    else if (meadow && patch > .62) col = PAL.meadow;
    else col = patch < .34 ? PAL.forest : PAL.grass[Math.floor(k * 4)];
    const lift = 1 + (k - .5) * .07;
    const c3 = lin(col).map(v => v * lift);
    g.s({ c: c3, r: .95, f: 0 });
    const emit = () => g.tri(g.v(a, [0, 1, 0], aoAt(a)), g.v(b, [0, 1, 0], aoAt(b)), g.v(c, [0, 1, 0], aoAt(c)));
    if (grow) {
      const d = Math.hypot(cx - (grow.center?.[0] ?? 0), cz - (grow.center?.[1] ?? 0));
      g.grow(grow.t0 + d * (grow.speed ?? .045) + hash(k * 7) * .12, emit, { mode: GROW.RISE, at: [cx, cy, cz] });
    } else emit();
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i <= nx; i++) {
    const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i], d = pts[j + 1][i + 1];
    if (j & 1) { face(a, c, d); face(a, d, b); } else { face(a, c, b); face(b, c, d); }
  }
  return g;
}

// ------------------------------------------------------------------ things
export function shade(hex, k) { return lin(hex).map(v => v * k); }

// A house standing on y = 0, facing +z. Walls, a roof, windows that light up at night, a door, a chimney.
export function house(g, { w = 1.1, d = .9, floors = 1, wall = PAL.walls[0], roof = PAL.roofs[0], hip = false, chimney = true, seed = 0, door = true } = {}) {
  const H = .74 * floors;
  g.with({ c: wall, r: .92 }, () => g.block(w, H, d, 63));
  g.with({ c: shade(wall, .78) }, () => g.at([0, .05, 0], () => g.box(w + .05, .1, d + .05)));
  g.with({ c: roof, r: .7 }, () => g.at([0, H, 0], () => hip ? g.hip(w, d, .48, .1) : g.gable(w, d, .56, .1)));
  if (chimney) g.with({ c: PAL.brick }, () => g.at([w * .26, H + .32, -d * .16], () => g.block(.15, .38, .15)));
  // A fascia seats the roof on the walls. Carry floor heights around all four sides.
  g.with({ c: shade(roof, .58) }, () => {
    g.at([0, H - .02, 0], () => g.box(w + .13, .047, d + .13));
    for (let floor = 1; floor < floors; floor++) {
      g.at([0, .74 * floor, 0], () => g.box(w + .036, .045, d + .036));
    }
  });
  const win = (x, y, z, ry) => g.at([x, y, z], [0, ry, 0], () => {
    // A recessed pane and projecting timber lintel split light from shadow
    // at a grazing angle. The mullion stays dark when the lamps come on.
    g.with({ c: shade(wall, .52) }, () => g.box(.225, .286, .034));
    g.with({ c: PAL.glass, r: .25, e: 1, f: F.LAMP }, () => g.box(.19, .25, .05));
    g.with({ c: PAL.trim }, () => {
      g.at([0, .141, .019], () => g.box(.252, .033, .077));
      g.at([0, 0, .031], () => g.box(.017, .25, .016));
    });
    g.with({ c: '#f4efe4' }, () => g.at([0, -.15, .02], () => g.box(.27, .045, .07)));
  });
  for (let f = 0; f < floors; f++) {
    const y = .42 + f * .74;
    const xs = w > 1.2 ? [-w * .3, 0, w * .3] : [-w * .25, w * .25];
    xs.forEach((x, i) => { if (!(f === 0 && door && i === Math.floor(xs.length / 2) && xs.length === 3)) win(x, y, d / 2 + .005, 0); win(x, y, -d / 2 - .005, PI); });
    win(w / 2 + .005, y, 0, PI / 2); win(-w / 2 - .005, y, 0, -PI / 2);
  }
  if (door) {
    const dx = w > 1.2 ? 0 : -w * .02;
    g.with({ c: PAL.trim, r: .8 }, () => g.at([dx, .24, d / 2 + .01], () => g.box(.22, .4, .05)));
    g.with({ c: shade(wall, .7) }, () => g.at([dx, .03, d / 2 + .08], () => g.box(.34, .06, .16)));
  }
  return g;
}

export function pine(g, { h = 1.6, r = .55, c = PAL.pine[0], c2 = PAL.pine[1], tiers = 3, seed = 0 } = {}) {
  g.with({ c: PAL.trunk }, () => g.cyl(.07, .4, 5));
  for (let i = 0; i < tiers; i++) {
    const rr = r * (1 - i * .24), y = .28 + i * h * .23;
    g.with({ c: i % 2 ? c2 : c, f: F.TINT | F.LEAF, r: .9 }, () => g.at([0, y, 0], [0, hash(seed + i) * 2, 0], () => g.cone(rr, h * .5, 7)));
  }
  return g;
}
export function roundTree(g, { h = 1.1, r = .55, c = PAL.leaf[0], seed = 0 } = {}) {
  g.with({ c: PAL.trunk }, () => g.cyl(.065, h * .55, 5, .05));
  g.with({ c, f: F.TINT | F.LEAF, r: .9 }, () => {
    g.at([0, h * .55 + r * .7, 0], [hash(seed) * 2, hash(seed + 1) * 3, 0], () => g.ico(r, 0, [1, .92, 1]));
    g.at([r * .45, h * .5 + r * .5, r * .2], [0, hash(seed + 2) * 3, 0], () => g.ico(r * .62, 0));
  });
  return g;
}
export function palm(g, { h = 1.7, seed = 0, c = PAL.leaf[2] } = {}) {
  const lean = .25 + hash(seed) * .2, pts = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([Math.sin(t * 1.4) * lean, t * h, 0]); }
  g.with({ c: '#9c7a52' }, () => g.tube(pts, [.07, .065, .06, .055, .05, .05], 5));
  const top = pts[5];
  g.with({ c, f: F.TINT | F.LEAF, r: .9 }, () => {
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU + hash(seed + k) * .4, L = .85 + hash(seed + k * 3) * .25;
      g.at(top, [0, a, 0], () => {
        g.poly([[0, 0, 0], [L * .45, .14, .13], [L, -.28, 0]]); g.poly([[0, 0, 0], [L, -.28, 0], [L * .45, .14, -.13]]);
        g.poly([[0, 0, 0], [L, -.28, 0], [L * .45, .14, .13]]); g.poly([[0, 0, 0], [L * .45, .14, -.13], [L, -.28, 0]]);
      });
    }
  });
  g.with({ c: '#6b4a2e' }, () => g.at([top[0] + .05, top[1] - .08, .05], () => g.ico(.07, 0)));
  return g;
}
export function bush(g, { r = .32, c = PAL.leaf[1], seed = 0 } = {}) {
  g.with({ c, f: F.TINT | F.LEAF }, () => { g.at([0, r * .55, 0], [0, hash(seed) * 3, 0], () => g.ico(r, 0, [1.15, .75, 1])); g.at([r * .6, r * .4, .1], () => g.ico(r * .6, 0)); });
  return g;
}
export function rock(g, { r = .5, c = PAL.rock[0], seed = 0, squash = [1.2, .7, 1] } = {}) {
  g.with({ c, jit: r * .35, seed: seed * 13, r: .95 }, () => g.at([0, r * .25, 0], [hash(seed) * 3, hash(seed + 1) * 6, 0], () => g.ico(r, 0, squash)));
  return g;
}
export function flowers(g, { n = 6, r = .5, seed = 0 } = {}) {
  const cols = ['#f4f1e8', '#f2c94c', '#e86f86', '#9c7bd6'];
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i) * TAU, d = Math.sqrt(hash(seed + i * 3)) * r;
    g.with({ c: cols[i % 4], e: .05 }, () => g.at([Math.cos(a) * d, .06, Math.sin(a) * d], () => g.ico(.045, 0)));
  }
  return g;
}

// A lighthouse on y = 0: white tower with red bands, gallery, lantern room (lamp by night), red cap.
export function lighthouse(g, { h = 3.4, r = .62 } = {}) {
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const y0 = i / bands * h, y1 = (i + 1) / bands * h, r0 = mix(r, r * .72, i / bands), r1 = mix(r, r * .72, (i + 1) / bands);
    g.with({ c: i % 2 ? PAL.red : PAL.white, r: .6 }, () => g.lathe([[r0, y0], [r1, y1]], 8, PI / 8));
  }
  g.with({ c: PAL.white }, () => g.lathe([[0, -.02], [r * 1.05, -.02], [r * 1.05, .14], [0, .14]], 8, PI / 8));
  const top = h, rt = r * .72;
  g.with({ c: '#3d4450', r: .5 }, () => g.at([0, top, 0], () => g.cyl(rt * 1.35, .1, 8)));
  g.with({ c: '#3d4450' }, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.at([Math.sin(a) * rt * 1.3, top + .2, Math.cos(a) * rt * 1.3], () => g.box(.03, .22, .03)); } });
  g.with({ c: '#ffe7a8', e: 2.2, f: F.LAMP, r: .2 }, () => g.at([0, top + .1, 0], () => g.cyl(rt * .78, .5, 8)));
  g.with({ c: PAL.red, r: .6 }, () => g.at([0, top + .6, 0], () => { g.cyl(rt * .95, .06, 8); g.at([0, .06, 0], () => g.cone(rt * .95, .42, 8)); }));
  g.with({ c: '#3d4450' }, () => g.at([0, top + 1.08, 0], () => g.ico(.06, 0)));
  return { lamp: [0, top + .35, 0] };
}

// A windmill tower; the sails are a separate part (windSails) that turns about [0, top, front].
export function windmill(g, { h = 2.3, r = .55 } = {}) {
  g.with({ c: PAL.white, r: .9 }, () => g.lathe([[r, 0], [r * .7, h]], 8, PI / 8));
  g.with({ c: PAL.woodDark }, () => g.at([0, h, 0], () => g.lathe([[r * .8, 0], [r * .75, .2], [0, .62]], 8, PI / 8)));
  g.with({ c: PAL.trim }, () => g.at([0, .26, r * .98], () => g.box(.24, .44, .06)));
  g.with({ c: PAL.glass, e: 1, f: F.LAMP }, () => g.at([0, h * .6, r * .82], () => g.box(.16, .2, .06)));
  // A timber gallery follows the octagonal tower. Leave the sail plane clear.
  for (let k = 0; k < 8; k++) g.at([0, h * .37, 0], [0, k * TAU / 8, 0], () => {
    const radius = r * 1.24, span = radius * 2 * Math.tan(PI / 8);
    g.with({ c: PAL.woodDark }, () => {
      g.at([0, 0, r], () => g.box(span, .06, r * .53));
      g.at([0, -.135, r * 1.07], [.58, 0, 0], () => g.box(.045, .34, .045));
      g.at([span * .5, .12, radius], () => g.box(.035, .26, .035));
      g.at([0, .25, radius], () => g.box(span, .04, .035));
    });
  });
  return { hub: [0, h + .18, r * .78] };
}
export function windSails(g, { L = 1.35 } = {}) {
  g.with({ c: PAL.woodDark }, () => g.at([0, 0, .06], [PI / 2, 0, 0], () => g.cyl(.09, .14, 6)));
  for (let k = 0; k < 4; k++) g.at([0, 0, .12], [0, 0, k * PI / 2], () => {
    g.with({ c: PAL.woodDark }, () => g.at([0, L / 2, 0], () => g.box(.05, L, .04)));
    // Stitched sailcloth stretched between crossbars, with a red reefing band at the tip.
    for (let j = 0; j < 6; j++) {
      const y = (.24 + j * .13) * L;
      g.with({ c: j === 5 ? '#b54632' : j % 2 ? '#f8ebcc' : '#e1cfae', r: .95 }, () =>
        g.at([.123, y, -.01], [0, .135, 0], () => g.box(.218, L * .127, .018)));
      g.with({ c: PAL.wood }, () => g.at([.095, y + L * .062, .008], () => g.box(.285, .018, .018)));
    }
  });
  return g;
}

// A wooden dock running along +z from the origin, length L.
export function dock(g, { L = 3, w = .7 } = {}) {
  const n = Math.round(L / .22);
  for (let i = 0; i < n; i++) g.with({ c: i % 3 ? PAL.wood : shade(PAL.wood, .9) }, () => g.at([0, .32, i * .22 + .11], () => g.box(w, .06, .2)));
  for (let i = 0; i <= Math.floor(L / .9); i++) for (const sx of [-1, 1]) g.with({ c: PAL.woodDark }, () => g.at([sx * (w / 2 - .03), -.6, Math.min(L - .1, i * .9 + .1)], () => g.cyl(.05, 1, 5)));
  return g;
}

// A small sailing boat, bow towards +z, on y = 0 (the waterline). The sail sits on a mast.
export function boat(g, { L = 1.3, hull = PAL.white, stripe = PAL.navy, sail = '#fbf7ee', mast = true } = {}) {
  const w = L * .34, top = .26, bot = -.08;
  const deck = [[0, L / 2], [w * .5, L * .2], [w * .5, -L * .38], [w * .32, -L / 2], [-w * .32, -L / 2], [-w * .5, -L * .38], [-w * .5, L * .2]];
  const keel = deck.map(([x, z]) => [x * .55, z * .86]);
  g.with({ c: hull, r: .6 }, () => {
    for (let i = 0; i < deck.length; i++) { const a = deck[i], b = deck[(i + 1) % deck.length], c = keel[(i + 1) % deck.length], d = keel[i]; g.rect([a[0], top, a[1]], [d[0], bot, d[1]], [c[0], bot, c[1]], [b[0], top, b[1]]); }
    g.poly(keel.map(([x, z]) => [x, bot, z]));
  });
  g.with({ c: stripe }, () => { for (let i = 0; i < deck.length; i++) { const a = deck[i], b = deck[(i + 1) % deck.length]; g.rect([a[0] * 1.01, top - .02, a[1] * 1.01], [a[0] * 1.01, top - .09, a[1] * 1.01], [b[0] * 1.01, top - .09, b[1] * 1.01], [b[0] * 1.01, top - .02, b[1] * 1.01]); } });
  g.with({ c: PAL.wood }, () => g.poly(deck.slice().reverse().map(([x, z]) => [x * .94, top - .01, z * .94])));
  if (mast) {
    g.with({ c: PAL.woodDark }, () => g.at([0, top, L * .08], () => g.cyl(.03, L * 1.05, 5)));
    g.with({ c: sail, r: .95 }, () => {
      const m = L * .08;
      g.poly([[0, top + .12, m - .02], [0, top + L * 1.0, m - .02], [0, top + .1, -L * .42]]);
      g.poly([[0, top + .12, m - .02], [0, top + .1, -L * .42], [0, top + L * 1.0, m - .02]]);
      g.poly([[0, top + .2, m + .04], [0, top + L * .82, m + .04], [0, top + .16, m + L * .36]]);
      g.poly([[0, top + .2, m + .04], [0, top + .16, m + L * .36], [0, top + L * .82, m + .04]]);
    });
  }
  return g;
}

// A person about a third of a house high, standing on y = 0 and facing +z.
export function person(g, { shirt = PAL.shirts[0], pants = '#3b4a63', skin = PAL.skin[0], hat = null, s = 1, tint = false } = {}) {
  g.at([0, 0, 0], [0, 0, 0], () => {
    g.with({ c: pants }, () => { g.at([-.045, .09, 0], () => g.box(.065, .18, .07)); g.at([.045, .09, 0], () => g.box(.065, .18, .07)); });
    g.with({ c: shirt, f: tint ? F.TINT : 0 }, () => g.at([0, .27, 0], () => g.lathe([[.085, -.09], [.1, .06], [.07, .1]], 6)));
    g.with({ c: shirt, f: tint ? F.TINT : 0 }, () => { g.at([-.115, .27, 0], [0, 0, -.12], () => g.box(.045, .17, .05)); g.at([.115, .27, 0], [0, 0, .12], () => g.box(.045, .17, .05)); });
    g.with({ c: skin, r: .8 }, () => g.at([0, .43, 0], () => g.ico(.075, 0, [1, 1.08, 1])));
    if (hat) g.with({ c: hat }, () => g.at([0, .49, 0], () => { g.cyl(.1, .015, 7); g.cyl(.06, .07, 7); }));
  }, s);
  return g;
}

// A cloud of a few faceted puffs, flat underneath.
export function cloud(g, { w = 3, seed = 0 } = {}) {
  const n = 4 + Math.floor(hash(seed) * 3);
  g.with({ c: '#ffffff', r: .95, e: .06 }, () => {
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n - .5, r = (1 - Math.abs(t) * 1.3) * w * .33 + hash(seed + i) * .2;
      g.at([t * w, r * .25, (hash(seed + i * 5) - .5) * w * .25], [0, hash(seed + i) * 3, 0], () => g.ico(r, 1, [1, .78, .9]));
    }
  });
  return g;
}

// A lamp post with a lantern that lights at night.
export function lampPost(g, { h = .9 } = {}) {
  g.with({ c: '#34383f' }, () => { g.cyl(.03, h, 5); g.at([0, h, 0], () => g.cyl(.07, .03, 6)); g.at([0, h + .17, 0], () => g.cone(.08, .08, 6)); });
  g.with({ c: '#ffe3a0', e: 1.6, f: F.LAMP }, () => g.at([0, h + .03, 0], () => g.cyl(.05, .14, 6)));
  return { lamp: [0, h + .1, 0] };
}

// A rowing boat, small, no mast.
export function dinghy(g, o = {}) { return boat(g, { L: .8, mast: false, hull: o.hull || '#c2473b', stripe: '#f8f5ee' }); }

// A sea stack: a column of rock rising from the water with a grassy top (the chart's bar).
export function stack(g, { h = 3, r = .9, grass = PAL.grass[0], seed = 0 } = {}) {
  const layers = Math.max(1, Math.round(h / .7));
  const ring = (rr, y, k) => { const pts = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + hash(seed + k) * .5; const q = rr * (.88 + hash(seed + k * 7 + i) * .24); pts.push([Math.cos(a) * q, y, Math.sin(a) * q]); } return pts; };
  const rings = []; for (let k = 0; k <= layers; k++) rings.push(ring(r * (1.05 - k / layers * .12), -1.6 + (h + 1.6) * k / layers, k));
  for (let k = 0; k < layers; k++) {
    const A = rings[k], B = rings[k + 1];
    g.with({ c: k === layers - 1 ? PAL.earth[0] : PAL.rock[k % 3] }, () => { for (let i = 0; i < 7; i++) { const i2 = (i + 1) % 7; g.rect(A[i], A[i2], B[i2], B[i]); } });
  }
  const T = rings[layers];
  g.with({ c: grass }, () => { const c = [0, h + .08, 0]; for (let i = 0; i < 7; i++) g.tri(g.v(c), g.v(T[(i + 1) % 7]), g.v(T[i])); });
  return { top: h + .08 };
}

// A pennant on a pole, both sides of the cloth shaded.
export function flag(g, { h = 1.3, c = '#ffcf5a' } = {}) {
  g.with({ c: PAL.white, r: .5 }, () => g.cyl(.035, h, 5));
  g.with({ c, r: .8 }, () => {
    const a = [0, h - .02, 0], b = [0, h - .42, 0], q = [.62, h - .2, .04];
    g.tri(g.v(a), g.v(b), g.v(q)); g.tri(g.v(a), g.v(q), g.v(b));
  });
  g.with({ c: PAL.white }, () => g.at([0, h, 0], () => g.ico(.06, 0)));
  return g;
}

// ------------------------------------------------------------------ moving things
// The sea's waves on the CPU (the same sum as the water shader), so boats ride them.
export function waveAt(x, z, t, W = [.12, 1, 1, 1]) {
  const qx = x * W[1], qz = z * W[1], s = W[2] * t;
  return W[0] * (.42 * Math.sin(qx * .9 + s * 1.25) + .34 * Math.sin(qz * .77 - s * 1.05 + 1.3) + .26 * Math.sin((qx + qz) * 1.6 + s * 2) + .18 * Math.sin((qx * 2.3 - qz * 1.9) + s * 2.6));
}
// A boat's matrix on the water at (x, z) heading `yaw`, rocking with the waves.
export function floatM(x, z, yaw, t, W, s = 1) {
  const y = waveAt(x, z, t, W), dx = waveAt(x + .5, z, t, W) - waveAt(x - .5, z, t, W), dz = waveAt(x, z + .5, t, W) - waveAt(x, z - .5, t, W);
  return M.trs([x, y - .04, z], [-dz * .6, yaw, dx * .6], [s, s, s]);
}
// Smoke from a chimney: puffs rise, swell and thin out on a loop.
export function smokePuffs(origin, t, { n = 5, rate = .45, rise = 1.5, seed = 0, wind = [.5, 0, .2] } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const life = ((t * rate + i / n + hash(seed) ) % 1 + 1) % 1;
    const s = .09 + life * .16, y = life * rise;
    out.push({ m: M.trs([origin[0] + wind[0] * life * life * 1.2, origin[1] + y, origin[2] + wind[2] * life * life * 1.2], [0, i * 1.3, 0], [s * (1 - life * .5) * (life < .1 ? life * 10 : 1), s, s]), tint: [1, 1, 1, 1] });
  }
  return out;
}
// Birds circling: a list of wing matrices (two per bird) around a centre.
export function birds(t, { n = 5, center = [0, 6, 0], r = 6, seed = 0, speed = .25 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = t * speed * (1 + hash(seed + i) * .3) + i / n * TAU, rr = r * (.7 + hash(seed + i * 3) * .5);
    const p = [center[0] + Math.cos(a) * rr, center[1] + Math.sin(a * 2 + i) * .4 + hash(seed + i * 7) * 1.2, center[2] + Math.sin(a) * rr];
    const yaw = -a, flap = Math.sin(t * 9 + i * 1.7) * .55;
    out.push({ m: M.mul(M.trs(p, [0, yaw, 0], [1, 1, 1]), M.RZ(flap)) });
    out.push({ m: M.mul(M.trs(p, [0, yaw, 0], [-1, 1, 1]), M.RZ(flap)) });
  }
  return out;
}
export function wing(g) {
  g.with({ c: '#f6f3ee', r: .9 }, () => { g.poly([[0, 0, .06], [.32, .02, -.04], [0, 0, -.08]]); g.poly([[0, 0, .06], [0, 0, -.08], [.32, .02, -.04]]); });
  return g;
}
// A walker: position and heading on a closed path [[x, z], ...] at time t, with a little bob.
export function walkOn(path, t, land, { speed = .35, offset = 0 } = {}) {
  let L = 0; const seg = []; for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([a, b, l]); L += l; }
  let d = ((t * speed + offset) % L + L) % L;
  for (const [a, b, l] of seg) { if (d <= l) { const u = d / l, x = mix(a[0], b[0], u), z = mix(a[1], b[1], u); return { x, z, y: land ? land.H(x, z) : 0, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), bob: Math.abs(Math.sin((t * speed + offset) * 9)) * .025 }; } d -= l; }
  return { x: path[0][0], z: path[0][1], y: 0, yaw: 0, bob: 0 };
}

export { Geo, F, GROW };
