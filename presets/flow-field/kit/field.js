/**
 * flow-field: the field. Every line in this style is a streamline of a velocity field computed
 * here; nothing is drawn by hand. A field is a sum of parts with a physical meaning:
 *
 *   flow(angle, speed)              a steady stream across the sheet (angle in degrees, 0 = to
 *                                   the right, 90 = down the screen)
 *   vortex(x, y, {speed, core, spin}) a turning eddy: tangential speed peaks at `core` px
 *   sink(x, y, {speed, core})       inflow toward a point (negative speed: a source)
 *   drift({scale, speed, rate, seed}) curl noise: gusts and eddies that never pile up
 *   channel(G, path, {width, speed})  a current along a path (a river, a jet, a gulf stream)
 *
 * Most parts are stream functions, so their lines never cross, never pile up and never thin
 * out: what flows in flows out. Sinks are potentials (a storm's inflow converges on purpose).
 * Obstacles (type, islands, piers, towers) are distance fields: the stream function is pressed
 * flat toward each obstacle's own value, so the obstacle's edge is itself a streamline and the
 * flow parts round it. Land slows the field and turns it a little.
 *
 *   const G = grid({ x: -100, y: -100, w: W + 200, h: H + 200, cell: 5 })
 *   const O = obstacles(G, ctx => { ctx.fillText(...) }, { margin: 40, halo: 10 })
 *   G.solve(time, [flow(-10, 8), vortex(cx, cy, { speed: 40, core: 90 })], { obstacles: O })
 *   const S = streams(G, seeds(G, 34, 'title', O), { steps: 34, step: 5 })
 *
 * Every function is pure: the same time and parts give the same field and the same lines.
 */
import { random } from '/runtime/scene.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- noise

const perms = new Map();
/** A permutation table of 512 entries for a seed (cached). */
function perm(seed) {
  let p = perms.get(seed);
  if (p) return p;
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(random(`perm-${seed}`, i) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  perms.set(seed, p);
  return p;
}
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h, x, y, z) {
  const k = h & 15, u = k < 8 ? x : y, v = k < 4 ? y : (k === 12 || k === 14 ? x : z);
  return ((k & 1) ? -u : u) + ((k & 2) ? -v : v);
}
/** Gradient noise in 3D, about -1…1, smooth in all three. */
export function noise3(x, y, z, seed = 0) {
  const p = perm(seed);
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const xi = X & 255, yi = Y & 255, zi = Z & 255;
  const u = fade(x), v = fade(y), w = fade(z);
  const A = p[xi] + yi, AA = p[A] + zi, AB = p[A + 1] + zi, B = p[xi + 1] + yi, BA = p[B] + zi, BB = p[B + 1] + zi;
  return lerp(
    lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
    lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
    w);
}
/** Fractal noise: `oct` octaves of noise3, each half as strong and twice as fine. */
export function fbm(x, y, z = 0, seed = 0, oct = 4) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z, seed + i * 17); n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 1.7; }
  return s / n;
}
/** A seed string → a small integer for noise3. */
export const seedOf = s => Math.floor(random(`seed-${s}`, 0) * 65536);

// ---------------------------------------------------------------- parts

/** A steady stream: `speed` in the scene's units, `angle` in degrees (0 right, 90 down). */
export function flow(angle, speed) {
  const a = angle * Math.PI / 180, c = Math.cos(a) * speed, s = Math.sin(a) * speed;
  return { psi: (x, y) => y * c - x * s };
}

/**
 * An eddy round (x, y): the tangential speed rises to `speed` at `core` px and falls off as 1/r
 * beyond it (a smooth core, no singular point). spin 1 turns clockwise on screen, -1 against.
 */
export function vortex(x, y, { speed = 10, core = 60, spin = 1 } = {}) {
  const k = -core * speed * spin, c2 = core * core;
  return { psi: (px, py) => { const dx = px - x, dy = py - y; return k * Math.log(dx * dx + dy * dy + c2); } };
}

/** The error function (Abramowitz and Stegun 7.1.26, error below 2e-7). */
export function erf(x) {
  const s = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
}

/**
 * A ring of fast turning flow round (x, y), as in the wall round a storm's eye: `speed` at
 * `radius` px, falling off over `width` px to either side, so the eye inside and the field
 * outside stay calm. `aspect` > 1 stretches it wide (it then runs a little faster over its flat
 * sides, as a squeezed stream does). spin 1 turns clockwise on screen, -1 against.
 */
export function ring(x, y, { radius = 200, width = 60, speed = 20, spin = 1, aspect = 1 } = {}) {
  const sx = Math.sqrt(aspect), sy = 1 / sx, k = -spin * speed * width * 0.886227;
  return { psi: (px, py) => { const dx = (px - x) / sx, dy = (py - y) / sy; return k * erf((Math.sqrt(dx * dx + dy * dy) - radius) / width); } };
}

/** Inflow toward (x, y), strongest (`speed`) at `core` px; a negative speed is a source. */
export function sink(x, y, { speed = 5, core = 60 } = {}) {
  const k = -core * speed, c2 = core * core;
  return { phi: (px, py) => { const dx = px - x, dy = py - y; return k * Math.log(dx * dx + dy * dy + c2); } };
}

/**
 * Curl noise: eddies `scale` px across with speeds about `speed`, changing at `rate` per second
 * (0 = frozen). Divergence-free, so it shakes the lines without piling them.
 */
export function drift({ scale = 300, speed = 4, rate = 0.05, seed = 'drift', oct = 3, time = 0 } = {}) {
  const sd = seedOf(seed), k = speed * scale * 0.9, z = time * rate;
  return { psi: (x, y) => k * fbm(x / scale, y / scale, z, sd, oct) };
}

/** Distance from (x, y) to a polyline [[x, y], …], signed: positive on its left (travel direction). */
export function signedDistance(path, x, y) {
  let best = Infinity, sign = 1;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2);
    const qx = ax + dx * t - x, qy = ay + dy * t - y, d2 = qx * qx + qy * qy;
    if (d2 < best) { best = d2; sign = (dx * (y - ay) - dy * (x - ax)) < 0 ? 1 : -1; }
  }
  return Math.sqrt(best) * sign;
}

/** Nearest point of a polyline: [signed distance (positive on the left), arclength there]. */
export function nearest(path, x, y) {
  let best = Infinity, sign = 1, at = 0, run = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, len = Math.sqrt(L2);
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2);
    const qx = ax + dx * t - x, qy = ay + dy * t - y, d2 = qx * qx + qy * qy;
    if (d2 < best) { best = d2; sign = (dx * (y - ay) - dy * (x - ax)) < 0 ? 1 : -1; at = run + t * len; }
    run += len;
  }
  return [Math.sqrt(best) * sign, at];
}

/** Length of a polyline and the point and direction at arclength s: {len, at(s) → [x, y, dx, dy]}. */
export function along(path) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const len = cum[cum.length - 1];
  return {
    len, cum,
    at(s) {
      s = clamp(s, 0, len);
      let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
      const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), [ax, ay] = path[i - 1], [bx, by] = path[i];
      const dl = Math.hypot(bx - ax, by - ay) || 1;
      return [ax + (bx - ax) * t, ay + (by - ay) * t, (bx - ax) / dl, (by - ay) / dl];
    },
  };
}

/** Catmull-Rom through points [[x, y], …], about every `step` px. */
export function spline(pts, step = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

/**
 * A river along `path` that carries `flux` (speed × width) everywhere: where it is narrow it
 * runs fast, where it widens it slows, as water does. `widths` [[arclength px, width px], …]
 * set its half width along the way. Returns the part, and {sd, s} per node for banks and seeds.
 */
export function river(G, path, { flux = 100, widths = [[0, 40]] } = {}) {
  const key = `rv:${path.length}:${path[0]}:${path[path.length >> 1]}:${path[path.length - 1]}`;
  let R = G.cache.get(key);
  if (!R) {
    const n = G.nx * G.ny, sd = new Float32Array(n), sa = new Float32Array(n);
    for (let j = 0, c = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++, c++) { const [d, a] = nearest(path, G.x0 + i * G.cell, G.y0 + j * G.cell); sd[c] = d; sa[c] = a; }
    R = { sd, sa };
    G.cache.set(key, R);
  }
  const wAt = s => {
    if (s <= widths[0][0]) return widths[0][1];
    for (let i = 1; i < widths.length; i++) if (s < widths[i][0]) { const t = smooth(widths[i - 1][0], widths[i][0], s); return widths[i - 1][1] + (widths[i][1] - widths[i - 1][1]) * t; }
    return widths[widths.length - 1][1];
  };
  const wn = new Float32Array(R.sd.length);
  for (let c = 0; c < wn.length; c++) wn[c] = -flux * Math.tanh(R.sd[c] / wAt(R.sa[c]));
  return { grid: wn, map: v => v, width: wAt, sd: R.sd, sa: R.sa };
}

/**
 * A current along `path` (px, in the direction of flow): fastest (`speed`) on the line, falling
 * off over `width` px to each side. The distances are measured once per grid and path.
 */
export function channel(G, path, { width = 60, speed = 10 } = {}) {
  const key = `ch:${width}:${path.map(p => p.join(',')).join(';')}`;
  let sd = G.cache.get(key);
  if (!sd) {
    sd = new Float32Array(G.nx * G.ny);
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) sd[j * G.nx + i] = signedDistance(path, G.x0 + i * G.cell, G.y0 + j * G.cell);
    G.cache.set(key, sd);
  }
  return { grid: sd, map: d => -speed * width * Math.tanh(d / width) };
}

// ---------------------------------------------------------------- the grid

/**
 * A grid over the world box (px): the field is solved on it each frame and read back with
 * bilinear filtering. `cell` px per node (4–6 px at 1080p is plenty: lines are smooth).
 */
export function grid({ x = 0, y = 0, w, h, cell = 5 }) {
  const nx = Math.ceil(w / cell) + 3, ny = Math.ceil(h / cell) + 3;
  const n = nx * ny;
  const G = {
    x0: x - cell, y0: y - cell, w, h, cell, nx, ny,
    psi: new Float32Array(n), psi0: new Float32Array(n), phi: new Float32Array(n), rr: new Float32Array(n).fill(1), fs: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), sp: new Float32Array(n),
    max: 0, cache: new Map(),
    /**
     * Solves the field for one frame: `parts` summed, obstacles respected, land applied.
     * opts: { obstacles, land: {h: Float32Array per node, drag, turn}, hold: 0…1 how firmly
     * the obstacles stand (0 = the flow passes as if they were not there; animate it to let an
     * obstacle land in the stream or lift out of it) }.
     */
    solve(time, parts, opts = {}) {
      const O = opts.obstacles && (opts.hold ?? 1) > 0.001 ? opts.obstacles : null, Ld = opts.land, hold = opts.hold ?? 1;
      const fpsi = parts.filter(p => p && p.psi), fphi = parts.filter(p => p && p.phi), gpsi = parts.filter(p => p && p.grid);
      const hasPhi = fphi.length > 0;
      // each obstacle keeps the value its centre has, so its edge is a streamline
      let base = null;
      if (O) base = O.centres.map(([cx, cy]) => { let s = 0; for (const p of fpsi) s += p.psi(cx, cy); for (const p of gpsi) s += p.map(sampleArr(G, p.grid, cx, cy)); return s; });
      for (let j = 0, c = 0; j < ny; j++) {
        const py = G.y0 + j * cell;
        for (let i = 0; i < nx; i++, c++) {
          const px = G.x0 + i * cell;
          let s = 0;
          for (let k = 0; k < fpsi.length; k++) s += fpsi[k].psi(px, py);
          for (let k = 0; k < gpsi.length; k++) s += gpsi[k].map(gpsi[k].grid[c]);
          let f = 0;
          if (hasPhi) for (let k = 0; k < fphi.length; k++) f += fphi[k].phi(px, py);
          let r = 1;
          G.psi0[c] = s;
          if (O) {
            r = 1 - hold * (1 - O.ramp[c]);
            if (r < 1) { const b = base[O.id[c]]; s = b + r * (s - b); }
          }
          G.psi[c] = s; G.phi[c] = f; G.rr[c] = r;
        }
      }
      const inv = 1 / (2 * cell);
      let max = 0;
      for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const c = j * nx + i;
        let vx = (G.psi[c + nx] - G.psi[c - nx]) * inv, vy = -(G.psi[c + 1] - G.psi[c - 1]) * inv;
        // inflow is turned off toward an obstacle by scaling its velocity (scaling the potential
        // itself would add a false push along the obstacle's ramp)
        if (hasPhi) { vx += (G.phi[c + 1] - G.phi[c - 1]) * inv * G.rr[c]; vy += (G.phi[c + nx] - G.phi[c - nx]) * inv * G.rr[c]; }
        if (Ld) {
          const l = Ld.h[c] > 0 ? smooth(0, Ld.rise || 1, Ld.h[c]) : 0;
          if (l > 0) {
            const a = (Ld.turn || 0) * l, ca = Math.cos(a), sa = Math.sin(a), k = 1 - (Ld.drag || 0) * l;
            const rx = (vx * ca - vy * sa) * k, ry = (vx * sa + vy * ca) * k; vx = rx; vy = ry;
          }
        }
        G.vx[c] = vx; G.vy[c] = vy;
        const s = Math.hypot(vx, vy); G.sp[c] = s; if (s > max) max = s;
        // the speed the field would have without obstacles: what the lines are coloured by, so
        // the detour round a title or a pier does not paint it in the strong colours
        if (O) {
          let fx = (G.psi0[c + nx] - G.psi0[c - nx]) * inv, fy = -(G.psi0[c + 1] - G.psi0[c - 1]) * inv;
          if (hasPhi) { fx += (G.phi[c + 1] - G.phi[c - 1]) * inv; fy += (G.phi[c + nx] - G.phi[c - nx]) * inv; }
          G.fs[c] = Math.hypot(fx, fy);
        } else G.fs[c] = s;
      }
      // the rim copies its neighbours
      for (let i = 0; i < nx; i++) { copy(G, i, 0, i, 1); copy(G, i, ny - 1, i, ny - 2); }
      for (let j = 0; j < ny; j++) { copy(G, 0, j, 1, j); copy(G, nx - 1, j, nx - 2, j); }
      G.max = max;
      return G;
    },
    /** [vx, vy, speed] at (x, y), bilinear; outside the grid the nearest edge. */
    at(x, y, out = [0, 0, 0]) {
      let fx = (x - G.x0) / cell, fy = (y - G.y0) / cell;
      fx = clamp(fx, 0, nx - 1.001); fy = clamp(fy, 0, ny - 1.001);
      const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, c = j * nx + i;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      out[0] = G.vx[c] * w00 + G.vx[c + 1] * w10 + G.vx[c + nx] * w01 + G.vx[c + nx + 1] * w11;
      out[1] = G.vy[c] * w00 + G.vy[c + 1] * w10 + G.vy[c + nx] * w01 + G.vy[c + nx + 1] * w11;
      out[2] = G.sp[c] * w00 + G.sp[c + 1] * w10 + G.sp[c + nx] * w01 + G.sp[c + nx + 1] * w11;
      return out;
    },
    /** Inside the world box (with a margin in px)? */
    inside: (x, y, m = 0) => x >= G.x0 + cell - m && y >= G.y0 + cell - m && x <= G.x0 + cell + w + m && y <= G.y0 + cell + h + m,
  };
  return G;
}
function copy(G, i, j, si, sj) {
  const c = j * G.nx + i, s = sj * G.nx + si;
  G.vx[c] = G.vx[s]; G.vy[c] = G.vy[s]; G.sp[c] = G.sp[s]; G.fs[c] = G.fs[s];
}
/** Bilinear read of a per-node array at (x, y). */
export function sampleArr(G, arr, x, y) {
  const fx = clamp((x - G.x0) / G.cell, 0, G.nx - 1.001), fy = clamp((y - G.y0) / G.cell, 0, G.ny - 1.001);
  const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, c = j * G.nx + i;
  return (arr[c] * (1 - tx) + arr[c + 1] * tx) * (1 - ty) + (arr[c + G.nx] * (1 - tx) + arr[c + G.nx + 1] * tx) * ty;
}

/** Fills a per-node array from f(x, y) (a height field, a mask). */
export function nodes(G, f) {
  const a = new Float32Array(G.nx * G.ny);
  for (let j = 0, c = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++, c++) a[c] = f(G.x0 + i * G.cell, G.y0 + j * G.cell);
  return a;
}

// ---------------------------------------------------------------- obstacles

const INF = 1e20;
function edt1(f, n, d, v, z, labIn, labOut) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; labOut[q] = labIn[v[k]]; }
}

/**
 * Obstacles from a drawing: `draw(ctx)` paints them (fill or stroke, in world px) into a mask
 * at the grid's resolution. Each connected piece becomes one obstacle with its own centre
 * (`one: true` makes all pieces one obstacle, so the flow parts round the group and never
 * squeezes between them); the flow keeps `halo` px clear of the drawing and bends over `margin`
 * px beyond (wide margins part the flow gently, narrow ones speed it up at the edges). Returns
 * {d, id, ramp, centres, inside(x, y)}; d is the distance in px from the nearest obstacle.
 */
export function obstacles(G, draw, { margin = 40, halo = 0, key = '', one = false, soft = 0 } = {}) {
  const ck = `ob:${key}:${margin}:${halo}:${one}:${soft}`;
  if (key && G.cache.has(ck)) return G.cache.get(ck);
  const { nx, ny, cell } = G;
  const cv = new OffscreenCanvas(nx, ny), ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(1 / cell, 0, 0, 1 / cell, -G.x0 / cell, -G.y0 / cell);
  ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
  draw(ctx);
  // `soft` px: blur and threshold the mask, which rounds inner corners and fills small notches
  let src = ctx;
  if (soft > 0) {
    const cv2 = new OffscreenCanvas(nx, ny), c2 = cv2.getContext('2d', { willReadFrequently: true });
    c2.filter = `blur(${(soft / cell).toFixed(2)}px)`;
    c2.drawImage(cv, 0, 0);
    src = c2;
  }
  const px = src.getImageData(0, 0, nx, ny).data;
  const n = nx * ny, solid = new Uint8Array(n);
  for (let c = 0; c < n; c++) solid[c] = px[c * 4 + 3] > (soft > 0 ? 110 : 96) ? 1 : 0;
  // connected pieces (4-neighbours), each with its centre
  const lab = new Int32Array(n).fill(-1), centres = [];
  const stack = new Int32Array(n);
  for (let c = 0; c < n; c++) {
    if (!solid[c] || lab[c] >= 0) continue;
    const id = centres.length; let top = 0, sx = 0, sy = 0, cnt = 0;
    stack[top++] = c; lab[c] = id;
    while (top) {
      const q = stack[--top], i = q % nx, j = (q / nx) | 0;
      sx += i; sy += j; cnt++;
      if (i > 0 && solid[q - 1] && lab[q - 1] < 0) { lab[q - 1] = id; stack[top++] = q - 1; }
      if (i < nx - 1 && solid[q + 1] && lab[q + 1] < 0) { lab[q + 1] = id; stack[top++] = q + 1; }
      if (j > 0 && solid[q - nx] && lab[q - nx] < 0) { lab[q - nx] = id; stack[top++] = q - nx; }
      if (j < ny - 1 && solid[q + nx] && lab[q + nx] < 0) { lab[q + nx] = id; stack[top++] = q + nx; }
    }
    centres.push([G.x0 + (sx / cnt) * cell, G.y0 + (sy / cnt) * cell, cnt]);
  }
  // one obstacle of many pieces (a title of several lines): one id, one centre
  if (one && centres.length > 1) {
    let sx = 0, sy = 0, sw = 0;
    for (const [x, y, w] of centres) { sx += x * w; sy += y * w; sw += w; }
    for (let c = 0; c < n; c++) if (lab[c] >= 0) lab[c] = 0;
    centres.splice(0, centres.length, [sx / sw, sy / sw, sw]);
  }
  // exact Euclidean distance (two passes of the 1D transform), carrying the nearest piece's id
  const f = new Float64Array(n), id = new Int32Array(n);
  for (let c = 0; c < n; c++) { f[c] = solid[c] ? 0 : INF; id[c] = solid[c] ? lab[c] : 0; }
  const m = Math.max(nx, ny), col = new Float64Array(m), out = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1), li = new Int32Array(m), lo = new Int32Array(m);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) { col[j] = f[j * nx + i]; li[j] = id[j * nx + i]; }
    edt1(col, ny, out, v, z, li, lo);
    for (let j = 0; j < ny; j++) { f[j * nx + i] = out[j]; id[j * nx + i] = lo[j]; }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) { col[i] = f[j * nx + i]; li[i] = id[j * nx + i]; }
    edt1(col, nx, out, v, z, li, lo);
    for (let i = 0; i < nx; i++) { f[j * nx + i] = out[i]; id[j * nx + i] = lo[i]; }
  }
  const d = new Float32Array(n), ramp = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    const dist = Math.max(0, Math.sqrt(f[c]) * cell - halo);
    d[c] = dist;
    const r = centres.length ? clamp(dist / margin) : 1;
    ramp[c] = r * (15 / 8 - r * r * (10 / 8 - r * r * 3 / 8));
  }
  const O = { d, id, ramp, centres, margin, halo, inside: (x, y) => sampleArr(G, d, x, y) < 0.5, near: (x, y, k = 1) => 1 - k * (1 - smooth(0, cell * 1.5, sampleArr(G, d, x, y))) };
  if (key) G.cache.set(ck, O);
  return O;
}

// ---------------------------------------------------------------- seeds and lines

/**
 * Seeds on a jittered grid `spacing` px apart over the grid's box (fixed in the world, so they
 * never swim). Seeds inside obstacles, or where `keep(x, y)` is false, are dropped. Each seed
 * carries a stable random value (its phase).
 */
export function seeds(G, spacing, seed = 'seeds', O = null, keep = null) {
  const out = [];
  const n0 = Math.floor((G.x0) / spacing) - 1, n1 = Math.ceil((G.x0 + G.nx * G.cell) / spacing) + 1;
  const m0 = Math.floor((G.y0) / spacing) - 1, m1 = Math.ceil((G.y0 + G.ny * G.cell) / spacing) + 1;
  let k = 0;
  for (let j = m0; j <= m1; j++) for (let i = n0; i <= n1; i++) {
    const r1 = random(`${seed}-x`, (j + 4096) * 8192 + i + 4096), r2 = random(`${seed}-y`, (j + 4096) * 8192 + i + 4096);
    const x = (i + 0.12 + 0.76 * r1) * spacing, y = (j + 0.12 + 0.76 * r2) * spacing;
    if (!G.inside(x, y)) continue;
    if (O && sampleArr(G, O.d, x, y) < G.cell * 0.8) continue;
    if (keep && !keep(x, y)) continue;
    out.push(x, y, random(`${seed}-p`, k++));
  }
  return Float32Array.from(out);
}

/**
 * Traces a streamline both ways from every seed: `steps` steps of `step` px each way (midpoint
 * rule, unit direction), shorter where the field is calmer than `calm`. Returns
 * {n, per, X, Y, V, Q, T, seeds}: per = 2·steps + 1 points per line, X/Y in px, V the speed,
 * Q the speed of the free field (no obstacles), T the travel time along the line (for the
 * running strokes), zero at the seed.
 */
export function streams(G, S, { steps = 30, step = 5, calm = 0, flight = 0.6, O = null } = {}) {
  const n = S.length / 3, per = 2 * steps + 1, N = n * per;
  const X = new Float32Array(N), Y = new Float32Array(N), V = new Float32Array(N), Q = new Float32Array(N), T = new Float32Array(N);
  const a = [0, 0, 0], b = [0, 0, 0];
  const cut = calm > 0 ? calm : G.max * 0.04 + 1e-6;
  const fl = v => Math.pow(Math.max(v, cut * 0.25) / cut, flight);
  for (let l = 0; l < n; l++) {
    const o = l * per + steps, sx = S[l * 3], sy = S[l * 3 + 1];
    X[o] = sx; Y[o] = sy; V[o] = G.at(sx, sy, a)[2]; Q[o] = sampleArr(G, G.fs, sx, sy); T[o] = 0;
    for (const dir of [1, -1]) {
      let x = sx, y = sy, t = 0, stuck = false;
      for (let k = 1; k <= steps; k++) {
        const idx = o + dir * k;
        if (!stuck) {
          G.at(x, y, a);
          const s1 = a[2] || 1e-9, h = step * Math.min(1, s1 / cut);
          const mx = x + dir * a[0] / s1 * h * 0.5, my = y + dir * a[1] / s1 * h * 0.5;
          G.at(mx, my, b);
          const s2 = b[2] || 1e-9;
          const nx2 = x + dir * b[0] / s2 * h, ny2 = y + dir * b[1] / s2 * h;
          if (O && sampleArr(G, O.d, nx2, ny2) < 0.25) stuck = true;
          else { x = nx2; y = ny2; t += h / fl(0.5 * (s1 + s2)); }
        }
        X[idx] = x; Y[idx] = y; V[idx] = G.at(x, y, a)[2]; Q[idx] = sampleArr(G, G.fs, x, y); T[idx] = dir * t;
      }
    }
  }
  return { n, per, steps, X, Y, V, Q, T, seeds: S };
}

/**
 * How crowded each point's neighbourhood is, as a factor 0.2…1 for its ink: lines that
 * converge (in a storm's inflow, at a sink) would otherwise run together into black knots.
 * `cell` px buckets; the reference count is the mean of the occupied buckets.
 */
export function crowding(L, G, cell = 8) {
  const nx = Math.ceil((G.nx * G.cell) / cell) + 2, ny = Math.ceil((G.ny * G.cell) / cell) + 2;
  const cnt = new Float32Array(nx * ny), N = L.n * L.per;
  const ix = new Int32Array(N);
  for (let p = 0; p < N; p++) {
    const i = clamp(Math.floor((L.X[p] - G.x0) / cell), 0, nx - 1), j = clamp(Math.floor((L.Y[p] - G.y0) / cell), 0, ny - 1);
    const c = j * nx + i; ix[p] = c; cnt[c]++;
  }
  let sum = 0, occ = 0;
  for (let c = 0; c < cnt.length; c++) if (cnt[c] > 0) { sum += cnt[c]; occ++; }
  const ref = occ ? sum / occ : 1;
  const out = new Float32Array(N);
  for (let p = 0; p < N; p++) out[p] = clamp(Math.pow(ref * 1.5 / Math.max(cnt[ix[p]], 1), 0.65), 0.2, 1);
  return out;
}
