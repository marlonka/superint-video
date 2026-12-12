/**
 * neon-tubes street: what the signs hang on and light up. Walls of brick, plaster and tile,
 * the backing boards and boxes of signs, windows, doors and shutters, the wet street with its
 * kerb and puddles, rain, and people passing under umbrellas.
 *
 * Surfaces are drawn into the night's `base` layer as they would look in daylight, and their
 * relief into `relief` (red: height, blue: how much the ground mirrors), so the light pass can
 * light them in the colours of the signs. Walls are painted once into offscreen canvases (they
 * do not change) and stamped every frame. Everything is seeded; nothing uses Math.random.
 */
import { random } from '/runtime/scene.js';
import { clamp, mixHex, step, glow, linear } from './neon.js';

const R = (seed, i, a, b) => a + (b - a) * random(seed, i);

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return { c, g: c.getContext('2d') };
}

/** Smooth value noise in a canvas of w × h, cells of `cell` px, grey values from lo to hi. */
const NOISE = new Map();
export function noise(w, h, seed, cell = 24, lo = 0, hi = 255) {
  const key = `${w}|${h}|${seed}|${cell}|${lo}|${hi}`;
  let n = NOISE.get(key);
  if (n) return n;
  const nx = Math.ceil(w / cell) + 2, ny = Math.ceil(h / cell) + 2;
  const v = new Float32Array(nx * ny);
  for (let i = 0; i < v.length; i++) v[i] = random(seed, i);
  const c = canvas2d(w, h), d = c.g.createImageData(c.c.width, c.c.height);
  for (let y = 0; y < c.c.height; y++) for (let x = 0; x < c.c.width; x++) {
    const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), i = iy * nx + ix;
    const a = v[i] + (v[i + 1] - v[i]) * sx, b = v[i + nx] + (v[i + nx + 1] - v[i + nx]) * sx;
    const val = lo + (hi - lo) * (a + (b - a) * sy), o = (y * c.c.width + x) * 4;
    d.data[o] = d.data[o + 1] = d.data[o + 2] = val; d.data[o + 3] = 255;
  }
  c.g.putImageData(d, 0, 0);
  n = c.c;
  NOISE.set(key, n);
  return n;
}

// ---------------------------------------------------------------- walls

const WALLS = new Map();
/**
 * A brick wall over (x, y, w, h): bricks of bw × bh px in running bond with mortar joints,
 * every brick its own shade, soot and rain streaks, a few chipped corners. Painted once per
 * size and seed into an albedo and a relief canvas; returns {albedo, relief}.
 */
function brickWall(w, h, { seed = 'bw', bw = 96, bh = 30, joint = 4, colour = '#5a3128', mortar = '#4a4540', grime = 0.5 } = {}) {
  const key = [w, h, seed, bw, bh, joint, colour, mortar, grime].join('|');
  let W = WALLS.get(key);
  if (W) return W;
  const A = canvas2d(w, h), Rl = canvas2d(w, h);
  const a = A.g, r = Rl.g;
  a.fillStyle = mortar; a.fillRect(0, 0, w, h);
  r.fillStyle = '#000'; r.fillRect(0, 0, w, h);
  const rows = Math.ceil(h / bh) + 1;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * bw / 2 + R(seed, j + 900, -3, 3);
    for (let i = -1; i < w / bw + 1; i++) {
      const id = j * 1000 + i;
      const x0 = i * bw + off + joint / 2, y0 = j * bh + joint / 2, ww = bw - joint, hh = bh - joint;
      const k = random(seed, id);
      const c = mixHex(colour, k < 0.5 ? '#2a1612' : '#8a5040', Math.abs(k - 0.5) * 0.9);
      a.fillStyle = mixHex(c, '#3c3c3c', random(seed, id + 7) < 0.08 ? 0.5 : 0);
      a.fillRect(x0, y0, ww, hh);
      // a face that catches the light: high in the middle, bevelled at the edges
      r.fillStyle = '#5a5a5a'; r.fillRect(x0, y0, ww, hh);
      r.fillStyle = '#9a9a9a'; r.fillRect(x0 + 2, y0 + 2, ww - 4, hh - 4);
      r.fillStyle = '#c8c8c8'; r.fillRect(x0 + 4, y0 + 4, ww - 8, hh - 8);
      if (random(seed, id + 13) < 0.12) { // a chipped corner
        const cx = random(seed, id + 14) < 0.5 ? x0 : x0 + ww - 8, cy = random(seed, id + 15) < 0.5 ? y0 : y0 + hh - 6;
        a.fillStyle = mortar; a.fillRect(cx, cy, 8, 6); r.fillStyle = '#202020'; r.fillRect(cx, cy, 8, 6);
      }
    }
  }
  // texture and dirt: speckle, soot from above, streaks where rain runs down
  a.globalCompositeOperation = 'multiply';
  a.drawImage(noise(w, h, `${seed}-n1`, 5, 150, 255), 0, 0);
  a.drawImage(noise(w, h, `${seed}-n2`, 90, Math.round(255 - 140 * grime), 255), 0, 0);
  for (let i = 0; i < w / 18; i++) {
    const sx = R(seed, i + 3000, 0, w), sw = R(seed, i + 3100, 3, 14), sl = R(seed, i + 3200, h * 0.1, h * 0.6), sy = R(seed, i + 3300, -h * 0.1, h * 0.5);
    const gr = a.createLinearGradient(0, sy, 0, sy + sl);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, `rgba(120,120,125,${0.5 * grime})`); gr.addColorStop(1, 'rgba(255,255,255,1)');
    a.fillStyle = gr; a.fillRect(sx, sy, sw, sl);
  }
  a.globalCompositeOperation = 'source-over';
  W = { albedo: A.c, relief: Rl.c };
  WALLS.set(key, W);
  return W;
}
/** Stamps a brick wall over (x, y, w, h); size options as brickWall (bw, bh in px). */
export function bricks(N, x, y, w, h, opts = {}) {
  const u = N.u;
  const o = { bw: Math.round(9 * u), bh: Math.round(2.9 * u), joint: Math.max(2, Math.round(0.35 * u)), ...opts };
  const W = brickWall(Math.round(w), Math.round(h), o);
  N.base.drawImage(W.albedo, Math.round(x), Math.round(y));
  N.relief.drawImage(W.relief, Math.round(x), Math.round(y));
}
/** A rendered wall of plaster or concrete over (x, y, w, h), stained and cracked. */
export function plaster(N, x, y, w, h, { seed = 'pl', colour = '#57534c', grime = 0.6 } = {}) {
  const key = ['pl', w, h, seed, colour, grime].join('|');
  let W = WALLS.get(key);
  if (!W) {
    const A = canvas2d(w, h), Rl = canvas2d(w, h);
    A.g.fillStyle = colour; A.g.fillRect(0, 0, w, h);
    A.g.globalCompositeOperation = 'multiply';
    A.g.drawImage(noise(w, h, `${seed}-a`, 3, 185, 255), 0, 0);
    A.g.drawImage(noise(w, h, `${seed}-b`, 70, Math.round(255 - 150 * grime), 255), 0, 0);
    A.g.globalCompositeOperation = 'source-over';
    A.g.strokeStyle = 'rgba(20,18,16,0.6)'; A.g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      let cx = R(seed, i + 10, 0, w), cy = R(seed, i + 20, 0, h);
      A.g.beginPath(); A.g.moveTo(cx, cy);
      for (let k = 0; k < 9; k++) { cx += R(seed, i * 30 + k, -14, 14); cy += R(seed, i * 30 + k + 9, 4, 18); A.g.lineTo(cx, cy); }
      A.g.stroke();
    }
    Rl.g.drawImage(noise(w, h, `${seed}-r`, 4, 90, 150), 0, 0);
    W = { albedo: A.c, relief: Rl.c };
    WALLS.set(key, W);
  }
  N.base.drawImage(W.albedo, Math.round(x), Math.round(y));
  N.relief.drawImage(W.relief, Math.round(x), Math.round(y));
}
/**
 * Glazed tiles (a bar's back wall, an underpass) over (x, y, w, h): tw × th px in running bond
 * when `bond`, each its own shade, dark grout. Light tiles take the colour of the signs best.
 */
export function tiles(N, x, y, w, h, { seed = 'tl', colour = '#c9c4b8', tw = null, th = null, bond = true, grout = '#2a2a2a' } = {}) {
  const sw = tw || Math.round(4.6 * N.u), sh = th || Math.round(2.3 * N.u);
  const key = ['tl', w, h, seed, colour, sw, sh, bond, grout].join('|');
  let W = WALLS.get(key);
  if (!W) {
    const A = canvas2d(w, h), Rl = canvas2d(w, h);
    A.g.fillStyle = grout; A.g.fillRect(0, 0, w, h);
    Rl.g.fillStyle = '#000'; Rl.g.fillRect(0, 0, w, h);
    const j0 = Math.max(1, Math.round(sh * 0.08));
    for (let j = 0; j * sh < h; j++) {
      const off = bond && j % 2 ? sw / 2 : 0;
      for (let i = -1; i * sw < w; i++) {
        const tx = i * sw + off, k = random(seed, j * 999 + i);
        A.g.fillStyle = mixHex(colour, '#000000', k * 0.22 + (random(seed, j * 999 + i + 5) < 0.05 ? 0.3 : 0));
        A.g.fillRect(tx + j0, j * sh + j0, sw - 2 * j0, sh - 2 * j0);
        Rl.g.fillStyle = '#707070'; Rl.g.fillRect(tx + j0, j * sh + j0, sw - 2 * j0, sh - 2 * j0);
        Rl.g.fillStyle = '#d0d0d0'; Rl.g.fillRect(tx + 2 * j0, j * sh + 2 * j0, sw - 4 * j0, sh - 4 * j0);
      }
    }
    A.g.globalCompositeOperation = 'multiply';
    A.g.drawImage(noise(w, h, `${seed}-b`, 80, 120, 255), 0, 0);
    A.g.drawImage(noise(w, h, `${seed}-c`, 3, 205, 255), 0, 0);
    W = { albedo: A.c, relief: Rl.c };
    WALLS.set(key, W);
  }
  N.base.drawImage(W.albedo, Math.round(x), Math.round(y));
  N.relief.drawImage(W.relief, Math.round(x), Math.round(y));
}

// ---------------------------------------------------------------- the street

/**
 * The street from the foot of the wall at y down to the bottom: a strip of pavement, the kerb
 * and the road, everything wet. Puddles mirror strongly, wet stone a little (relief blue).
 * Returns the y the reflections fold about (the foot of the wall).
 */
export function street(N, y, { seed = 'st', kerb = 0.35, puddles = 6, x0 = 0, w = null } = {}) {
  const b = N.base, r = N.relief, W = w ?? N.W, H = N.H - y, u = N.u;
  y = Math.round(y);
  const ky = Math.round(y + H * kerb);
  // pavement: flags, then the kerb, then asphalt
  b.fillStyle = '#2e2d2f'; b.fillRect(x0, y, W, ky - y);
  b.fillStyle = '#1b1b1f'; b.fillRect(x0, ky, W, N.H - ky);
  b.strokeStyle = '#1d1c1f'; b.lineWidth = Math.max(1, 0.25 * u);
  const fl = 11 * u;
  for (let x = x0 - ((x0 % fl) + fl) % fl; x < x0 + W; x += fl) { b.beginPath(); b.moveTo(x, y); b.lineTo(x - (ky - y) * 0.8, ky); b.stroke(); }
  b.fillStyle = '#5a5856'; b.fillRect(x0, ky - 0.9 * u, W, 0.9 * u);
  b.fillStyle = '#3c3b3a'; b.fillRect(x0, ky, W, 0.5 * u);
  b.save(); b.globalCompositeOperation = 'multiply';
  b.drawImage(noise(Math.ceil(W), Math.ceil(N.H - y), `${seed}-a`, 4, 120, 255), x0, y);
  b.restore();
  // wetness: everything mirrors a little, puddles a lot
  r.save();
  r.fillStyle = 'rgb(0,0,70)'; r.fillRect(x0, y, W, N.H - y);
  r.globalCompositeOperation = 'lighter';
  for (let i = 0; i < puddles; i++) {
    const px = x0 + R(seed, i, 0, W), py = R(seed, i + 40, ky + 1.5 * u, N.H - u), rw = R(seed, i + 80, 8 * u, 26 * u), rh = R(seed, i + 120, 0.8 * u, 2.4 * u);
    const gr = r.createRadialGradient(px, py, 0, px, py, rw);
    gr.addColorStop(0, 'rgb(0,0,185)'); gr.addColorStop(0.7, 'rgb(0,0,150)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    r.save(); r.translate(px, py); r.scale(1, rh / rw); r.translate(-px, -py);
    r.fillStyle = gr; r.beginPath(); r.arc(px, py, rw, 0, Math.PI * 2); r.fill(); r.restore();
  }
  r.restore();
  return y;
}

/**
 * Rain over the whole frame: thin streaks falling at an angle, seeded, moving with time (they
 * repeat every few seconds without a seam). n streaks per million px; len in px.
 */
export function rainfall(N, time, { seed = 'rain', density = 0.55, angle = 0.12, speed = 1, len = null, top = 0, bottom = null } = {}) {
  const g = N.rain, W = N.W, H = (bottom ?? N.H) - top, u = N.u;
  const n = Math.round(W * H / 1e6 * 900 * density), L = len ?? 5.5 * u, v = 120 * u * speed;
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const z = random(seed, i); // depth: far drops are short, thin and faint
    const sp = v * (0.6 + 0.6 * z), l = L * (0.4 + 0.8 * z);
    const y = (random(seed, i + 7e4) * (H + l) + time * sp) % (H + l) - l + top;
    const x = random(seed, i + 9e4) * (W + H * angle) - H * angle + (y - top) * angle;
    g.strokeStyle = `rgba(255,255,255,${0.08 + 0.3 * z * z})`; g.lineWidth = Math.max(1, (0.06 + 0.12 * z) * u);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * angle, y + l); g.stroke();
  }
  g.restore();
}
/** Rings where drops hit the wet ground between y0 and y1, a new set every 1/12 s. */
export function splashes(N, time, y0, y1, { seed = 'spl', n = 40 } = {}) {
  const g = N.rain, u = N.u, s = step(time, 12);
  g.save();
  for (let i = 0; i < n; i++) {
    const k = s * 131 + i, x = random(seed, k) * N.W, y = y0 + random(seed, k + 1e4) * (y1 - y0), age = random(seed, k + 2e4);
    const rr = (0.3 + age * 1.2) * u * (0.5 + (y - y0) / Math.max(1, y1 - y0));
    g.strokeStyle = `rgba(255,255,255,${0.4 * (1 - age)})`; g.lineWidth = Math.max(1, 0.12 * u);
    g.beginPath(); g.ellipse(x, y, rr, rr * 0.3, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- fittings

/** A sign's backing board: a painted metal panel with a rim and screws, its relief raised. */
export function board(N, x, y, w, h, { colour = '#16141b', rim = '#2c2a33', screws = true, r = null } = {}) {
  const b = N.base, u = N.u, rad = r ?? 0.6 * u;
  b.save();
  b.fillStyle = 'rgba(0,0,0,0.6)'; b.beginPath(); b.roundRect(x + 0.6 * u, y + 0.9 * u, w, h, rad); b.fill();
  b.fillStyle = rim; b.beginPath(); b.roundRect(x, y, w, h, rad); b.fill();
  b.fillStyle = colour; b.beginPath(); b.roundRect(x + 0.35 * u, y + 0.35 * u, w - 0.7 * u, h - 0.7 * u, rad * 0.7); b.fill();
  if (screws) {
    b.fillStyle = '#56565e';
    for (const [sx, sy] of [[x + 1.1 * u, y + 1.1 * u], [x + w - 1.1 * u, y + 1.1 * u], [x + 1.1 * u, y + h - 1.1 * u], [x + w - 1.1 * u, y + h - 1.1 * u]]) { b.beginPath(); b.arc(sx, sy, 0.32 * u, 0, Math.PI * 2); b.fill(); }
  }
  b.restore();
  N.relief.fillStyle = '#d0d0d0'; N.relief.fillRect(x, y, w, h);
}
/**
 * An enamel plate (a street name, a source line): dark blue enamel with a cream line round it,
 * a screw at each end and a sheen across the top; write on it with paint().
 */
export function plate(N, x, y, w, h, { colour = '#1c2740', line = '#cfc8b4' } = {}) {
  const b = N.base, u = N.u, r = h * 0.2;
  b.save();
  b.fillStyle = 'rgba(0,0,0,0.6)'; b.beginPath(); b.roundRect(x + 0.4 * u, y + 0.6 * u, w, h, r); b.fill();
  b.fillStyle = mixHex(colour, '#000000', 0.3); b.beginPath(); b.roundRect(x, y, w, h, r); b.fill();
  b.fillStyle = colour; b.beginPath(); b.roundRect(x + h * 0.05, y + h * 0.05, w - h * 0.1, h - h * 0.1, r * 0.8); b.fill();
  b.strokeStyle = line; b.lineWidth = Math.max(1, h * 0.045);
  b.beginPath(); b.roundRect(x + h * 0.14, y + h * 0.14, w - h * 0.28, h - h * 0.28, r * 0.5); b.stroke();
  const gr = b.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)');
  b.fillStyle = gr; b.beginPath(); b.roundRect(x, y, w, h, r); b.fill();
  b.fillStyle = '#8d8c88';
  for (const sx of [x + h * 0.32, x + w - h * 0.32]) { b.beginPath(); b.arc(sx, y + h / 2, h * 0.07, 0, Math.PI * 2); b.fill(); }
  b.restore();
  N.relief.fillStyle = '#e6e6e6'; N.relief.fillRect(x, y, w, h);
}
/** The transformer box that feeds a sign, with its cable running to (tx, ty). */
export function transformer(N, x, y, tx, ty, { w = null, h = null } = {}) {
  const b = N.base, u = N.u, bw = w ?? 7 * u, bh = h ?? 4.2 * u;
  b.save();
  b.strokeStyle = '#111014'; b.lineWidth = 0.55 * u; b.lineCap = 'round';
  b.beginPath(); b.moveTo(x + bw * 0.8, y + bh * 0.5); b.lineTo(tx, y + bh * 0.5); b.lineTo(tx, ty); b.stroke();
  b.fillStyle = 'rgba(0,0,0,0.6)'; b.fillRect(x + 0.6 * u, y + 0.8 * u, bw, bh);
  b.fillStyle = '#3d3f45'; b.fillRect(x, y, bw, bh);
  b.fillStyle = '#4e5158'; b.fillRect(x, y, bw, 0.5 * u);
  b.fillStyle = '#2a2c31'; for (let i = 1; i < 5; i++) b.fillRect(x + i * bw / 5, y + 0.9 * u, 0.25 * u, bh - 1.8 * u);
  b.fillStyle = '#c9a93a'; b.fillRect(x + 0.5 * u, y + bh - 1.4 * u, 1.6 * u, 0.9 * u);
  b.restore();
  N.relief.fillStyle = '#e0e0e0'; N.relief.fillRect(x, y, bw, bh);
}
/** A drainpipe from y0 to y1 at x, with brackets. */
export function pipe(N, x, y0, y1, { w = null } = {}) {
  const b = N.base, u = N.u, pw = w ?? 1.3 * u;
  const gr = b.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
  gr.addColorStop(0, '#202024'); gr.addColorStop(0.35, '#55565c'); gr.addColorStop(1, '#18181b');
  b.fillStyle = gr; b.fillRect(x - pw / 2, y0, pw, y1 - y0);
  b.fillStyle = '#121215';
  for (let y = y0 + 6 * u; y < y1; y += 14 * u) b.fillRect(x - pw * 0.7, y, pw * 1.4, 0.5 * u);
  N.relief.fillStyle = '#ffffff'; N.relief.fillRect(x - pw / 2, y0, pw, y1 - y0);
}
/**
 * A window in the wall: frame, sill, and glass that is dark (lit = 0) or shows a lit room
 * (lit > 0, in `colour`): a warm back wall, a curtain on one side, blinds half down. Room
 * light also falls out onto the wall.
 */
export function window(N, x, y, w, h, { lit = 0, colour = '#ffb46a', seed = 'win', blinds = true, bars = 2 } = {}) {
  const b = N.base, l = N.light, u = N.u;
  b.save();
  b.fillStyle = '#121114'; b.fillRect(x - 0.8 * u, y - 0.8 * u, w + 1.6 * u, h + 1.6 * u);
  b.fillStyle = '#4a4744'; b.fillRect(x - 1.3 * u, y + h + 0.5 * u, w + 2.6 * u, 1.1 * u);
  b.fillStyle = '#2c2a28'; b.fillRect(x - 1.3 * u, y + h + 1.6 * u, w + 2.6 * u, 0.4 * u);
  b.fillStyle = lit > 0 ? '#120d0b' : '#0c0e13'; b.fillRect(x, y, w, h);
  if (lit <= 0) { const gr = b.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, 'rgba(80,90,120,0.3)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); b.fillStyle = gr; b.fillRect(x, y, w, h); }
  b.restore();
  if (lit > 0) {
    // the room's light: brighter toward the lamp in the upper corner
    const side = random(seed, 3) < 0.5 ? 0 : 1, lx = x + w * (side ? 0.75 : 0.25);
    l.save(); l.globalAlpha = clamp(0.04 * lit);
    const gr = l.createRadialGradient(lx, y + h * 0.25, 0, lx, y + h * 0.25, Math.max(w, h) * 1.1);
    gr.addColorStop(0, linear(colour)); gr.addColorStop(1, linear(mixHex(colour, '#000000', 0.65)));
    l.fillStyle = gr; l.fillRect(x, y, w, h);
    l.restore();
    // the curtain on the other side, and blinds half down: they shade the light and show as dark
    const cw = w * R(seed, 4, 0.18, 0.28), cx = side ? x : x + w - cw;
    b.fillStyle = mixHex('#4a1e22', colour, 0.15); b.fillRect(cx, y, cw, h);
    b.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 1; k < 4; k++) b.fillRect(cx + (cw * k) / 4, y, Math.max(1, 0.2 * u), h);
    l.save(); l.globalCompositeOperation = 'destination-out'; l.fillStyle = 'rgba(0,0,0,0.85)'; l.fillRect(cx, y, cw, h);
    if (blinds) {
      const slat = 0.9 * u, down = R(seed, 1, 0.25, 0.55) * h;
      l.fillStyle = 'rgba(0,0,0,0.6)';
      for (let yy = y; yy < y + down; yy += slat) l.fillRect(x, yy + slat * 0.5, w, slat * 0.5);
      b.fillStyle = '#6a5a4a'; for (let yy = y; yy < y + down; yy += slat) b.fillRect(x, yy, w, slat * 0.5);
      b.fillStyle = '#1a1614'; b.fillRect(x, y + down, w, 0.35 * u);
    }
    l.restore();
    glow(N, x + w / 2, y + h * 0.7, Math.max(w, h) * 0.75, colour, 0.05 * lit);
  }
  b.fillStyle = '#121114';
  for (let i = 1; i < bars; i++) b.fillRect(x + (w * i) / bars - 0.35 * u, y, 0.7 * u, h);
  b.fillRect(x, y + h * 0.4, w, 0.6 * u);
  N.relief.fillStyle = '#000'; N.relief.fillRect(x, y, w, h);
}
/**
 * A shop window at night (x, y, w, h): the room behind the glass lit by a few pendant lamps
 * (low light, so the window does not burn out once the night is lit), shelves and a counter
 * against it as dark shapes, faint reflections on the glass, frame and sill.
 */
export function shopwindow(N, x, y, w, h, { colour = '#ffb46a', seed = 'shop' } = {}) {
  const b = N.base, l = N.light, u = N.u;
  b.save(); l.save();
  b.fillStyle = '#121114'; b.fillRect(x - 0.9 * u, y - 0.9 * u, w + 1.8 * u, h + 1.8 * u);
  b.fillStyle = mixHex(colour, '#0d0a09', 0.9); b.fillRect(x, y, w, h);
  // the room's light, falling off toward the floor
  const gr = l.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, linear(mixHex(colour, '#000000', 0.2))); gr.addColorStop(1, linear(mixHex(colour, '#000000', 0.75)));
  l.globalAlpha = 0.078; l.fillStyle = gr; l.fillRect(x, y, w, h); l.globalAlpha = 1;
  // pendant lamps
  const n = Math.max(2, Math.round(w / (14 * u)));
  for (let i = 0; i < n; i++) {
    const lx = x + (w * (i + 0.5)) / n, ly = y + h * R(seed, i, 0.16, 0.24);
    b.fillStyle = '#0a0908'; b.fillRect(lx - 0.1 * u, y, 0.2 * u, ly - y);
    b.beginPath(); b.moveTo(lx - 1.4 * u, ly + 0.9 * u); b.lineTo(lx - 0.5 * u, ly); b.lineTo(lx + 0.5 * u, ly); b.lineTo(lx + 1.4 * u, ly + 0.9 * u); b.fill();
    l.fillStyle = linear(colour); l.globalAlpha = 0.5; l.beginPath(); l.ellipse(lx, ly + 1 * u, 1.2 * u, 0.35 * u, 0, 0, Math.PI * 2); l.fill(); l.globalAlpha = 1;
    glow(N, lx, ly + 2.5 * u, 8 * u, colour, 0.16);
    const pool = l.createLinearGradient(0, ly + u, 0, y + h * 0.73);
    pool.addColorStop(0, linear(colour)); pool.addColorStop(1, '#000');
    l.save(); l.globalAlpha = 0.19; l.globalCompositeOperation = 'lighter';
    l.fillStyle = pool; l.beginPath(); l.moveTo(lx - u, ly + u); l.lineTo(lx + u, ly + u);
    l.lineTo(lx + w / n * 0.42, y + h * 0.73); l.lineTo(lx - w / n * 0.42, y + h * 0.73); l.fill(); l.restore();
  }
  // shelves and goods against the light, a counter in front
  l.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 2; k++) {
    const sy = y + h * (0.42 + k * 0.2);
    b.fillStyle = '#0c0a09'; b.fillRect(x, sy, w, 0.45 * u); l.fillStyle = 'rgba(0,0,0,0.8)'; l.fillRect(x, sy, w, 0.45 * u);
    for (let i = 0; i < w / (2.2 * u); i++) {
      if (random(seed, 40 + k * 99 + i) < 0.35) continue;
      const gw = R(seed, 200 + k * 99 + i, 0.8, 1.8) * u, gh = R(seed, 300 + k * 99 + i, 1.4, 4) * u, gx = x + i * 2.2 * u;
      b.fillStyle = mixHex(colour, '#0c0a09', R(seed, 400 + i + k * 99, 0.55, 0.85)); b.fillRect(gx, sy - gh, gw, gh);
      l.fillStyle = 'rgba(0,0,0,0.9)'; l.fillRect(gx, sy - gh, gw, gh);
    }
  }
  const cy = y + h * 0.78;
  b.fillStyle = '#100d0c'; b.fillRect(x, cy, w, y + h - cy); l.fillStyle = 'rgba(0,0,0,0.9)'; l.fillRect(x, cy, w, y + h - cy);
  l.restore();
  // A rivulet and tiny beads pick up opposite edges of the sign.
  b.save(); b.beginPath(); b.rect(x, y, w, h); b.clip();
  for (let i = 0; i < 80; i++) {
    const dx = x + w * random(seed + 'waterX', i), dy = y + h * random(seed + 'waterY', i);
    const radius = (0.03 + 0.19 * random(seed + 'radius', i)) * u;
    b.fillStyle = '#09060ba0'; b.beginPath(); b.ellipse(dx, dy, radius, 1.4 * radius, 0, 0, Math.PI * 2); b.fill();
    b.fillStyle = colour; b.fillRect(dx, dy - radius, radius, radius);
  }
  b.restore();
  // reflections on the glass
  b.globalAlpha = 0.07; b.fillStyle = '#ffffff';
  b.beginPath(); b.moveTo(x + w * 0.15, y); b.lineTo(x + w * 0.32, y); b.lineTo(x + w * 0.12, y + h); b.lineTo(x - w * 0.05, y + h); b.closePath(); b.fill();
  b.globalAlpha = 1;
  b.fillStyle = '#121114'; b.fillRect(x + w / 2 - 0.35 * u, y, 0.7 * u, h);
  b.fillStyle = '#4a4744'; b.fillRect(x - 1.3 * u, y + h, w + 2.6 * u, 1.1 * u);
  b.restore();
  N.relief.fillStyle = '#000'; N.relief.fillRect(x, y, w, h);
}
/** A rolling shutter over a shopfront (x, y, w, h), its slats catching the light. */
export function shutter(N, x, y, w, h, { colour = '#4b4e55' } = {}) {
  const b = N.base, u = N.u, s = 1.2 * u;
  b.fillStyle = '#1b1b1f'; b.fillRect(x - 0.5 * u, y - 2.4 * u, w + u, 2.4 * u);
  for (let yy = y; yy < y + h; yy += s) {
    b.fillStyle = colour; b.fillRect(x, yy, w, s);
    b.fillStyle = mixHex(colour, '#000000', 0.45); b.fillRect(x, yy + s * 0.75, w, s * 0.25);
  }
  const r = N.relief;
  for (let yy = y; yy < y + h; yy += s) { r.fillStyle = '#bbbbbb'; r.fillRect(x, yy, w, s * 0.75); r.fillStyle = '#333'; r.fillRect(x, yy + s * 0.75, w, s * 0.25); }
}
/** A door with a lit fanlight. */
export function door(N, x, y, w, h, { lit = 0.6, colour = '#e8c8a0' } = {}) {
  const b = N.base, u = N.u;
  b.fillStyle = '#121114'; b.fillRect(x - 0.6 * u, y - 0.6 * u, w + 1.2 * u, h + 0.6 * u);
  b.fillStyle = '#2a2220'; b.fillRect(x, y + h * 0.18, w, h * 0.82);
  b.fillStyle = '#382c28'; b.fillRect(x + 0.8 * u, y + h * 0.24, w - 1.6 * u, h * 0.34); b.fillRect(x + 0.8 * u, y + h * 0.62, w - 1.6 * u, h * 0.32);
  b.fillStyle = '#9a8a5a'; b.fillRect(x + w - 1.6 * u, y + h * 0.6, 0.5 * u, 0.5 * u);
  b.fillStyle = '#100c0a'; b.fillRect(x, y, w, h * 0.15);
  b.fillStyle = '#121114'; b.fillRect(x + w * 0.32, y, 0.35 * u, h * 0.15); b.fillRect(x + w * 0.66, y, 0.35 * u, h * 0.15);
  if (lit > 0) {
    // the hall light through the fanlight: kept low (a lit area blooms far brighter than its
    // value) but not so low that rounding to 8 bits loses its hue; the glazing bars are cut out
    // of it so they read
    const l = N.light;
    l.save(); l.globalAlpha = clamp(0.035 * lit); l.fillStyle = linear(colour); l.fillRect(x, y, w, h * 0.15);
    l.globalCompositeOperation = 'destination-out'; l.globalAlpha = 1; l.fillStyle = '#000';
    l.fillRect(x + w * 0.32, y, 0.35 * u, h * 0.15); l.fillRect(x + w * 0.66, y, 0.35 * u, h * 0.15);
    l.restore();
  }
}

// ---------------------------------------------------------------- people

/**
 * Someone walking at (x = middle, y = feet), h px tall, dir ±1, as a dark figure (the light of
 * the signs falls on them). umbrella: true for an open umbrella in `colour`.
 */
export function walker(N, x, y, h, time, { dir = 1, umbrella = true, colour = '#2a2a32', coat = '#141317', seed = 'wk' } = {}) {
  const b = N.base, s = h / 100, ph = time * 2.2 + random(seed, 1) * 6;
  const swing = Math.sin(ph * Math.PI) * 9 * s, bob = Math.abs(Math.cos(ph * Math.PI)) * 1.5 * s;
  b.save(); b.translate(x, y - bob); b.scale(dir, 1);
  b.fillStyle = 'rgba(0,0,0,0.45)'; b.beginPath(); b.ellipse(0, bob, 16 * s, 3 * s, 0, 0, Math.PI * 2); b.fill();
  b.fillStyle = coat; b.strokeStyle = coat; b.lineCap = 'round';
  // legs
  b.lineWidth = 7 * s;
  b.beginPath(); b.moveTo(-1 * s, -46 * s); b.lineTo(-swing, -2 * s); b.stroke();
  b.beginPath(); b.moveTo(1 * s, -46 * s); b.lineTo(swing, -2 * s); b.stroke();
  // coat and head
  b.beginPath(); b.moveTo(-10 * s, -80 * s); b.quadraticCurveTo(-13 * s, -60 * s, -12 * s, -40 * s); b.lineTo(12 * s, -40 * s); b.quadraticCurveTo(13 * s, -62 * s, 9 * s, -80 * s); b.closePath(); b.fill();
  b.beginPath(); b.arc(1 * s, -89 * s, 7.5 * s, 0, Math.PI * 2); b.fill();
  if (umbrella) {
    b.lineWidth = 2 * s; b.beginPath(); b.moveTo(6 * s, -66 * s); b.lineTo(4 * s, -118 * s); b.stroke();
    b.fillStyle = colour; b.beginPath();
    b.moveTo(-34 * s, -104 * s); b.quadraticCurveTo(4 * s, -146 * s, 42 * s, -104 * s);
    for (let i = 0; i < 4; i++) { const ax = 42 * s - (i + 1) * 19 * s; b.quadraticCurveTo(ax + 9.5 * s, -110 * s, ax, -104 * s); }
    b.closePath(); b.fill();
    // Wet cloth catches the sign along the ridge and the folds of the umbrella.
    b.save(); b.clip();
    b.fillStyle = 'rgba(0,0,0,0.28)';
    b.beginPath(); b.moveTo(4*s, -125*s); b.lineTo(42*s, -104*s); b.lineTo(23*s, -104*s); b.closePath(); b.fill();
    b.strokeStyle = 'rgba(255,215,225,0.62)'; b.lineWidth = 0.94*s;
    for (const rib of [-15, 4, 23]) {
      b.beginPath(); b.moveTo(4*s, -125*s); b.quadraticCurveTo(rib*s, -119*s, rib*s, -104*s); b.stroke();
    }
    b.restore();
    b.strokeStyle = 'rgba(163,250,255,0.87)'; b.lineWidth = 1.15*s;
    b.beginPath(); b.moveTo(-34*s, -104*s); b.quadraticCurveTo(4*s, -146*s, 42*s, -104*s); b.stroke();
    b.beginPath(); b.moveTo(7*s, -86*s); b.lineTo(12*s, -67*s); b.lineTo(12*s, -42*s); b.stroke();
  } else {
    b.lineWidth = 6 * s; b.beginPath(); b.moveTo(-8 * s, -76 * s); b.lineTo(-8 * s - swing * 0.6, -48 * s); b.stroke();
  }
  b.restore();
}
