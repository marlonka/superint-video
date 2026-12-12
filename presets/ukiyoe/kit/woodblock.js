/**
 * ukiyoe medium: a woodblock print on washi, printed from a carved keyblock and colour blocks.
 *
 * A frame is one sheet of washi under a camera. The picture on it is printed the way a print
 * shop prints it: each block lays one water colour (`P.print()`), and a water colour is
 * transparent, so it multiplies what lies under it (blue over yellow is green). Every block shows
 * its wood: the colour thins along the grain and in the soft blotches the baren leaves, and a few
 * specks stay paper where the block missed. A block may be wiped before printing (bokashi), so its
 * colour fades along a line: the deep blue band at the top of a sky, the dark crest of a
 * mountain, a sea that pales towards the horizon. Each block sits a fraction of a millimetre off
 * register, the keyblock's black line over all of them (`P.key()`). Snow and foam are white
 * pigment printed on top (`P.white()`). Under the camera the sheet stays flat: a slow push or
 * drift, never parallax.
 *
 * Coordinates are frame pixels at rest. The sheet is the frame; a printed border keeps a margin of
 * paper. `P.begin(time, {zoom, pan})` sets the camera (zoom ≥ 1, so the sheet always fills the
 * frame), and `P.print(build, opts)` hands `build` a context already in sheet coordinates.
 *
 * Every function is a pure function of its arguments and `time`: seeking gives the same frame.
 */
import { random } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** Easings. `back` lands with a small overshoot. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: t => Math.sin((t * Math.PI) / 2),
  back: t => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

/** 0→1 from `at` over `dur` seconds. */
export function ramp(time, at, dur = 0.6, easing = E.inOutCubic) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** A smooth seeded wobble about 0 (−1…1): wind in a banner, a boat on the swell. */
export function sway(seed, time, rate = 1) {
  const p = k => random(`${seed}-sway`, k) * Math.PI * 2;
  return Math.sin(time * 1.3 * rate + p(0)) * 0.55 + Math.sin(time * 2.9 * rate + p(1)) * 0.3 + Math.sin(time * 0.7 * rate + p(2)) * 0.15;
}

/** A small seeded generator for shapes made once (not per frame). */
export function lcg(seed) {
  let s = Math.floor(random(seed, 0) * 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------- colour

/**
 * The print shop's colours: water colours of the late prints. Each is printed at full strength
 * or wiped to a fade; mixing happens on the paper, by overprinting.
 */
export const PAL = {
  paper: '#f1e6cd',   // washi, a little toned
  sumi: '#221d1e',    // the keyblock's black
  bero: '#22528f',    // Prussian blue
  beroDeep: '#183a68',
  ai: '#334a6b',      // indigo, for cloth and night water
  sora: '#9bbbd6',    // a pale blue, the sky's wash
  beni: '#cf4c5a',    // safflower red
  usubeni: '#f0b2a3', // pale pink, mist and dawn
  shu: '#d95b34',     // vermilion
  kihada: '#ecc35a',  // yellow
  odo: '#bf8a3e',     // ochre, earth and wood
  kusa: '#7f9a52',    // grass green
  matsu: '#3e5d40',   // pine green
  nezumi: '#8f8a84',  // grey
  cha: '#86573a',     // brown, bark and roofs
  gofun: '#fbf6ea',   // white pigment: snow, foam, petals
};

export const hexRgb = hex => {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => parseInt(c + c, 16)) : [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  return v;
};
export const rgba = (hex, a = 1) => { const [r, g, b] = hexRgb(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };
/** `a` mixed towards `b` by t (hex in, hex out). */
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- frame

/**
 * The format's measures: `u` is 1 vmin, `m` the paper margin outside the printed border; `wide`
 * (16:9, a landscape print), `tall` (9:16, an upright print), else square (a surimono's square).
 */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  const m = 3.2 * u;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, m, cx: width / 2, cy: height / 2,
    pic: { x: m, y: m, w: width - 2 * m, h: height - 2 * m } };
}

// ---------------------------------------------------------------- geometry

/** Catmull-Rom through `pts` ([x, y] lists), sampled every ~`step` px. */
export function spline(pts, closed = false, step = 4) {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const out = [];
  const P = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

/** A closed smooth shape through `pts` added to Path2D `p`, turned clockwise (filled nonzero). */
export function shape(p, pts, { smooth = true } = {}) {
  let q = smooth ? spline(pts, true) : pts;
  let area = 0;
  for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) q = q.slice().reverse();
  p.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) p.lineTo(q[i][0], q[i][1]);
  p.closePath();
  return p;
}

/**
 * A carved line along `pts`: a ribbon `w` px wide that swells and thins a little where the knife
 * went (seeded), tapering to a point at open ends (`taper` as fractions of its length). Added to
 * Path2D `p`. `smooth` passes the points through a spline first.
 */
export function carve(p, pts, w, { taper = [0.12, 0.12], seed = 'k', jitter = 0.22, closed = false, smooth = true } = {}) {
  const q = smooth ? spline(pts, closed, 3) : pts.slice();
  if (closed) q.push(q[0]);
  const n = q.length;
  if (n < 2) return p;
  const L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const total = L[n - 1] || 1;
  const ph = [0, 1, 2].map(k => random(`${seed}-carve`, k) * 6.283);
  const width = i => {
    const s = L[i] / total;
    let k = 1 + jitter * (Math.sin(L[i] / (9 * w) + ph[0]) * 0.6 + Math.sin(L[i] / (3.7 * w) + ph[1]) * 0.4);
    if (!closed) {
      if (taper[0] > 0 && s < taper[0]) k *= 0.25 + 0.75 * Math.sin((s / taper[0]) * Math.PI / 2);
      if (taper[1] > 0 && s > 1 - taper[1]) k *= 0.25 + 0.75 * Math.sin(((1 - s) / taper[1]) * Math.PI / 2);
    }
    return (w * k) / 2;
  };
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = width(i);
    left.push([q[i][0] - dy * h, q[i][1] + dx * h]);
    right.push([q[i][0] + dy * h, q[i][1] - dx * h]);
  }
  // one turning (clockwise on screen) for every cut, so lines that cross never cancel
  let ring = [...left, ...right.reverse()];
  let area = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) ring = ring.reverse();
  p.moveTo(ring[0][0], ring[0][1]);
  for (let i = 1; i < ring.length; i++) p.lineTo(ring[i][0], ring[i][1]);
  p.closePath();
  if (!closed) {
    // round the ends a little, as a knife's cut stops
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) { const r = width(i); if (r > 0.4) { p.moveTo(q[i][0] + r, q[i][1]); p.arc(q[i][0], q[i][1], r, 0, Math.PI * 2); } }
  }
  return p;
}

// ---------------------------------------------------------------- textures

/** Washi: the paper's own colour with long kozo fibres, a few bark specks and soft cloud. Tileable. */
function washiTile(seed, u) {
  const n = 512, rnd = lcg(`${seed}-washi`);
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d');
  g.fillStyle = PAL.paper; g.fillRect(0, 0, n, n);
  const wrap = (draw) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) draw(dx, dy); };
  // cloud: the formation of handmade paper
  for (let i = 0; i < 40; i++) {
    const x = rnd() * n, y = rnd() * n, r = (8 + rnd() * 12) * u, light = rnd() < 0.5;
    wrap((dx, dy) => {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, light ? 'rgba(255, 252, 242, 0.022)' : 'rgba(196, 174, 136, 0.013)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    });
  }
  // fibres: long, thin, curling, mostly lighter than the sheet, some darker
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * Math.PI, len = (1.5 + rnd() * 5) * u, bend = (rnd() - 0.5) * 2.4;
    const light = rnd() < 0.7;
    g.strokeStyle = light ? `rgba(255, 253, 246, ${0.18 + rnd() * 0.22})` : `rgba(150, 128, 92, ${0.04 + rnd() * 0.06})`;
    g.lineWidth = Math.max(0.6, (0.04 + rnd() * 0.06) * u);
    wrap((dx, dy) => {
      g.beginPath(); g.moveTo(x + dx, y + dy);
      g.bezierCurveTo(x + dx + Math.cos(a + bend) * len * 0.4, y + dy + Math.sin(a + bend) * len * 0.4,
        x + dx + Math.cos(a - bend) * len * 0.7, y + dy + Math.sin(a - bend) * len * 0.7, x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len);
      g.stroke();
    });
  }
  // bark specks
  for (let i = 0; i < 40; i++) {
    const x = rnd() * n, y = rnd() * n, r = (0.05 + rnd() * 0.12) * u;
    g.fillStyle = `rgba(110, 88, 60, ${0.25 + rnd() * 0.3})`;
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, r * (1 + rnd()), r, rnd() * 3, 0, Math.PI * 2); g.fill(); });
  }
  return c;
}

/**
 * What a block loses as it prints, as alpha (0 = full colour, 1 = paper): the wood's grain in
 * long wavering lines, the baren's soft blotches and a few specks where the block missed. Applied
 * with `destination-out` at a block's `grain` strength. Tileable.
 */
function lossTile(seed) {
  const n = 512, rnd = lcg(`${seed}-loss`);
  const lattice = cells => {
    const v = new Float32Array(cells * cells);
    for (let i = 0; i < v.length; i++) v[i] = rnd();
    return (x, y) => {
      const fx = (x / n) * cells, fy = (y / n) * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => v[((j % cells + cells) % cells) * cells + ((i % cells + cells) % cells)];
      return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
    };
  };
  const blot = lattice(7), blot2 = lattice(19), warp = lattice(5), fine = lattice(90);
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d');
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // grain: lines along x, wavering with a slow warp; a period that divides the tile
      const tx = x * 2 * Math.PI / n, ty = y * 2 * Math.PI / n;
      const ph = ty * 34 + warp(x, y) * 9 + Math.sin(2 * tx + ty) * 1.4;
      const grain = Math.pow(0.5 + 0.5 * Math.sin(ph), 6) * 0.55 + Math.pow(0.5 + 0.5 * Math.sin(ph * 2 + ty + 1.7), 10) * 0.25;
      const b = blot(x, y) * 0.6 + blot2(x, y) * 0.4;
      // The braided baren leaves broken arcs. The two sweeps share a
      // periodic distance field so neither introduces a seam at tile edges.
      const sweep = Math.hypot(Math.sin(tx), Math.sin(ty + 0.24 * Math.sin(2 * tx)));
      const arcs = Math.sin(sweep * 71 + b * 4);
      const baren = Math.max(0, b - 0.38) * (0.75 + 0.42 * arcs);
      const f = (fine(x, y) - 0.5) * 0.12;
      const loss = Math.max(0, Math.min(1, grain * (0.1 + 0.38 * b) + baren * 0.55 + f * 0.85));
      const i = (y * n + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
      img.data[i + 3] = Math.round(255 * loss);
    }
  }
  g.putImageData(img, 0, 0);
  // specks: little islands of paper inside the colour
  g.fillStyle = '#000';
  for (let i = 0; i < 70; i++) {
    const x = rnd() * n, y = rnd() * n, r = (0.03 + rnd() * 0.06) * 10.8;
    g.globalAlpha = 0.3 + rnd() * 0.4;
    g.beginPath(); g.ellipse(x, y, r * (1 + rnd() * 2), r, rnd() * 0.4, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

// ---------------------------------------------------------------- the press

/**
 * Sets up the press for one scene; call once from the first render (in `once()`). Returns P:
 *
 * - `P.begin(time, {zoom, pan})` lays the sheet: washi with its toned edge, under the camera
 *   (`zoom` ≥ 1 about the frame's centre, `pan` [x, y] px, kept so the sheet fills the frame).
 * - `P.print(build, {mode, grain, reg, reveal, alpha, clip})` prints one block: `build(x)` fills
 *   on context `x`, already in sheet coordinates; `mode` 'multiply' (water colour) or
 *   'source-over' (white pigment); `grain` 0–1 how much wood and baren show; `reg` a seed for its
 *   small offset from register; `reveal` 0–1 how far the baren has passed over the sheet (the
 *   block prints where it has been); `alpha` fades the whole impression; `clip` keeps it inside
 *   the printed border.
 * - `P.key(build, opts)` prints the keyblock: `build(p)` adds carved lines to Path2D `p`.
 * - `P.white(build, opts)` prints white pigment the same way.
 * - `P.border(k)` prints the border's rule (k: how much of it).
 * - `P.matrix()`, `P.toScreen(x, y)`, `P.boxToScreen(x, y, w, h)`, `P.attach(el)` for the type.
 */
export function press(canvas, { width, height, seed = 'print' } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const F = frame(width, height), u = F.u;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const scratch = mk(width, height), x = scratch.getContext('2d');
  const maskC = mk(width / 4, height / 4), mx = maskC.getContext('2d');
  const washi = washiTile(seed, u), loss = lossTile(seed);
  const washiPat = g.createPattern(washi, 'repeat'), lossPat = x.createPattern(loss, 'repeat');
  // the baren's pass: small overlapping rubs, swept from the top left to the bottom right, so a
  // block comes up behind a ragged diagonal front
  const R = 5.5 * u, pass = [], dir = [0.866, 0.5], span = width * dir[0] + height * dir[1];
  {
    const sp = R * 0.9, cols = Math.ceil(width / sp) + 2, rows = Math.ceil(height / sp) + 2;
    for (let i = -1; i < cols; i++) for (let j = -1; j < rows; j++) {
      const id = i * 131 + j;
      const px = i * sp + (random(`${seed}-bx`, id) - 0.5) * sp * 0.7, py = j * sp + (random(`${seed}-by`, id) - 0.5) * sp * 0.7;
      pass.push([px, py, (random(`${seed}-bk`, id) - 0.5) * 0.1]);
    }
  }
  const rub = (() => {
    const c = mk(64, 64), t = c.getContext('2d'), gr = t.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#000'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    t.fillStyle = gr; t.fillRect(0, 0, 64, 64);
    return c;
  })();
  // a tile of the loss as a CSS mask for the printed type: paper shows through where it is high
  const typeMask = (() => {
    const c = mk(256, 256), t = c.getContext('2d');
    t.fillStyle = '#000'; t.fillRect(0, 0, 256, 256);
    t.globalCompositeOperation = 'destination-out'; t.globalAlpha = 0.55;
    t.drawImage(loss, 0, 0, 256, 256);
    return c.toDataURL('image/png');
  })();
  let index = 0;

  const P = {
    g, canvas, F, u, seed, w: width, h: height, pic: F.pic, cam: { zoom: 1, pan: [0, 0] }, time: 0, typeMask,

    /** The camera's matrix: sheet coordinates (frame px at rest) to the screen. */
    matrix() {
      const z = P.cam.zoom, cx = width / 2, cy = height / 2;
      return new DOMMatrix([z, 0, 0, z, cx - z * (cx + P.cam.pan[0]), cy - z * (cy + P.cam.pan[1])]);
    },
    toScreen(px, py) { const m = P.matrix(); return [m.a * px + m.e, m.d * py + m.f]; },
    boxToScreen(bx, by, bw, bh) { const m = P.matrix(); return { x: m.a * bx + m.e, y: m.d * by + m.f, w: bw * m.a, h: bh * m.d }; },
    /** Fixes an HTML layer to the sheet: lay its children out in sheet px. Gives it the wood's texture. */
    attach(el) {
      const m = P.matrix();
      el.style.transformOrigin = '0 0';
      el.style.transform = `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(5)).join(', ')})`;
      if (!el.dataset.masked) {
        el.style.webkitMaskImage = el.style.maskImage = `url(${typeMask})`;
        el.style.webkitMaskSize = el.style.maskSize = `${(36 * u).toFixed(1)}px`;
        el.dataset.masked = '1';
      }
    },

    begin(time, { zoom = 1, pan = [0, 0] } = {}) {
      P.time = time; index = 0;
      const z = Math.max(1, zoom);
      const lim = [(width / 2) * (1 - 1 / z), (height / 2) * (1 - 1 / z)];
      P.cam = { zoom: z, pan: [clamp(pan[0], -lim[0], lim[0]), clamp(pan[1], -lim[1], lim[1])] };
      const m = P.matrix();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
      g.setTransform(m);
      washiPat.setTransform(new DOMMatrix());
      g.fillStyle = washiPat; g.fillRect(0, 0, width, height);
      // the sheet's age: a little darker and warmer towards its edges
      const v = g.createRadialGradient(width / 2, height / 2, 0.35 * Math.hypot(width, height) / 2, width / 2, height / 2, 0.75 * Math.hypot(width, height));
      v.addColorStop(0, 'rgba(255, 255, 255, 0)'); v.addColorStop(1, 'rgba(176, 140, 88, 0.34)');
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = v; g.fillRect(0, 0, width, height);
      g.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0);
      return P;
    },

    print(build, { mode = 'multiply', grain = 1, reg = null, reveal = 1, alpha = 1, clip = true, area = null } = {}) {
      if (alpha <= 0.002 || reveal <= 0.002) { index++; return P; }
      const m = P.matrix(), idx = index++;
      const key = reg ?? `b${idx}`;
      const off = [(random(`${seed}-reg-${key}`, 0) - 0.5) * 0.5 * u, (random(`${seed}-reg-${key}`, 1) - 0.5) * 0.5 * u];
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.clearRect(0, 0, width, height);
      x.save();
      x.setTransform(m.multiply(new DOMMatrix([1, 0, 0, 1, off[0], off[1]])));
      if (clip) { x.beginPath(); x.rect(F.pic.x - off[0], F.pic.y - off[1], F.pic.w, F.pic.h); x.clip(); }
      build(x);
      x.restore();
      // the wood and the baren: the colour thins along the grain and in soft blotches
      if (grain > 0) {
        x.setTransform(1, 0, 0, 1, 0, 0);
        // Keep the grain on the same board if neighbouring blocks are
        // inserted or held back during a reveal.
        const unit = u / 10.8;
        const gx = random(`${seed}-gx-${key}`, 0) * 512, gy = random(`${seed}-gy-${key}`, 1) * 512;
        lossPat.setTransform(m.translate(...off).scale(unit).translate(gx, gy));
        x.globalCompositeOperation = 'destination-out'; x.globalAlpha = clamp(grain);
        x.fillStyle = lossPat; x.fillRect(0, 0, width, height);
        x.globalAlpha = 1;
      }
      // the baren's pass: the block has printed where the baren has been
      if (reveal < 1) {
        // the sweep crosses the whole sheet, or only `area` [x, y, w, h] when a block is small
        const [ax, ay, aw, ah] = area || [0, 0, width, height];
        const aspan = aw * dir[0] + ah * dir[1], base = ax * dir[0] + ay * dir[1];
        const soft = 0.07, front = -0.08 + reveal * (1.16 + soft);
        mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, maskC.width, maskC.height);
        mx.setTransform(m.a / 4, 0, 0, m.d / 4, m.e / 4, m.f / 4);
        mx.fillStyle = '#000';
        // well behind the front the sheet is done: one fill
        const done = (front - soft - 0.12) * aspan + base;
        mx.save(); mx.rotate(Math.atan2(dir[1], dir[0]));
        mx.fillRect(-4 * span, -4 * span, done + 4 * span, 8 * span);
        mx.restore();
        for (const [px, py, j] of pass) {
          const k = (px * dir[0] + py * dir[1] - base) / aspan + j;
          const a = clamp((front - k) / soft);
          if (a <= 0 || k < front - soft - 0.18) continue;
          mx.globalAlpha = a;
          mx.drawImage(rub, px - R, py - R, 2 * R, 2 * R);
        }
        mx.globalAlpha = 1;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'destination-in';
        x.drawImage(maskC, 0, 0, width, height);
      }
      x.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = mode; g.globalAlpha = clamp(alpha);
      g.drawImage(scratch, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      return P;
    },

    /** The keyblock: `build(p)` adds carved lines (or any shapes) to Path2D `p`; printed in sumi. */
    key(build, { colour = PAL.sumi, grain = 0.45, ...opts } = {}) {
      const p = new Path2D();
      build(p);
      return P.print(c => { c.fillStyle = colour; c.fill(p); }, { grain, reg: opts.reg ?? 'key', ...opts });
    },

    /** White pigment, printed over the colours: snow, foam, petals. */
    white(build, { colour = PAL.gofun, grain = 0.35, ...opts } = {}) {
      const p = new Path2D();
      build(p);
      return P.print(c => { c.fillStyle = colour; c.fill(p); }, { mode: 'source-over', grain, ...opts });
    },

    /** The printed border: a heavy rule and a hair rule inside it, at the picture's edge. */
    border({ alpha = 1, reveal = 1 } = {}) {
      const { x: bx, y: by, w: bw, h: bh } = F.pic;
      return P.key(p => {
        const r = (x0, y0, x1, y1, w) => carve(p, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], w, { closed: true, smooth: false, jitter: 0.1, seed: `border${w}` });
        r(bx, by, bx + bw, by + bh, 0.42 * u);
      }, { clip: false, alpha, reveal });
    },
  };
  return P;
}

// ---------------------------------------------------------------- plates

/**
 * A scene's blocks for one frame, collected by colour before printing: `pl.add(colour, path,
 * {fade, a, ease, round, alpha, clip, clipRule})` puts a shape on the block of that colour (wiped
 * along `fade` [x0, y0, x1, y1] from alpha `a[0]` to `a[1]`, or round about `round` [cx, cy, r];
 * cut back to `clip`, a Path2D or a list of paths or [path, rule] pairs, the way a carver stops a
 * colour at a ridge or a band of mist); `pl.key` is
 * the keyblock's Path2D, `pl.white` the white pigment's. `printPlates()` prints them lightest
 * first, then the keyblock, then the white, the way a print shop orders its blocks.
 */
export function plates() {
  const pl = { groups: new Map(), key: new Path2D(), white: new Path2D(), keys: [], whites: [] };
  pl.add = (colour, path, opts = {}) => {
    if (!pl.groups.has(colour)) pl.groups.set(colour, []);
    pl.groups.get(colour).push({ path, ...opts });
    return pl;
  };
  /**
   * Puts `path` in front of everything added so far: every block, the keyblock's lines and the
   * white are cut back from it, the way a carver clears the wood behind a headland or a figure.
   * (`path` is filled nonzero, so many shapes of one turning make one cut.)
   */
  pl.front = path => {
    for (const list of pl.groups.values()) for (const e of list) (e.cuts ||= []).push(path);
    pl.keys.push({ path: pl.key, cuts: [], within: [] }); pl.whites.push({ path: pl.white, cuts: [], within: [] });
    for (const k of [...pl.keys, ...pl.whites]) k.cuts.push(path);
    pl.key = new Path2D(); pl.white = new Path2D();
    return pl;
  };
  /** Keeps everything `build(pl)` adds inside `clip`: a print within a fan, a disc, a panel. */
  pl.within = (clip, build) => {
    pl.keys.push({ path: pl.key, cuts: [], within: [] }); pl.whites.push({ path: pl.white, cuts: [], within: [] });
    pl.key = new Path2D(); pl.white = new Path2D();
    const before = new Map([...pl.groups].map(([k, v]) => [k, v.length])), k0 = pl.keys.length, w0 = pl.whites.length;
    build(pl);
    for (const [k, list] of pl.groups) for (let i = before.get(k) || 0; i < list.length; i++) (list[i].within ||= []).push(clip);
    pl.keys.push({ path: pl.key, cuts: [], within: [] }); pl.whites.push({ path: pl.white, cuts: [], within: [] });
    for (const L of [...pl.keys.slice(k0), ...pl.whites.slice(w0)]) L.within.push(clip);
    pl.key = new Path2D(); pl.white = new Path2D();
    return pl;
  };
  return pl;
}

/** Clears the block where something stands in front of it (destination-out, nonzero). */
function punch(c, cuts) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const q of cuts) c.fill(q);
  c.restore();
}

const lum = hex => { const [r, g, b] = hexRgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/**
 * Prints plates `pl` with press `P`: colour blocks from light to dark, then the keyblock, then
 * white. `reveal(i, n)` and `alpha(i, n)` give each impression's baren pass and strength (i
 * counts the impressions in printing order, the keyblock last but one), so a scene can print
 * itself block by block or lift its colours in reverse at the exit.
 */
export function printPlates(P, pl, { reveal = () => 1, alpha = () => 1, grain = {}, keyFirst = false, only = null, area = null } = {}) {
  const cols = [...pl.groups.keys()].sort((a, b) => lum(b) - lum(a));
  const jobs = cols.map(col => ({ kind: 'colour', col }));
  const key = { kind: 'key' }, white = { kind: 'white' };
  if (keyFirst) jobs.unshift(key); else jobs.push(key);
  jobs.push(white);
  const n = jobs.length;
  jobs.forEach((job, i) => {
    if (only && !only(job, i, n)) return;
    const r = reveal(i, n, job), a = alpha(i, n, job);
    if (job.kind === 'colour') {
      P.print(c => {
        for (const e of pl.groups.get(job.col)) {
          const clips = [...(!e.clip ? [] : Array.isArray(e.clip) ? e.clip : [[e.clip, e.clipRule || 'nonzero']]), ...(e.within || [])];
          if (clips.length) { c.save(); for (const q of clips) { if (q instanceof Path2D) c.clip(q); else c.clip(q[0], q[1] || 'nonzero'); } }
          if (e.fade) bokashi(c, e.path, e.fade, job.col, e.a ? e.a[0] : 1, e.a ? e.a[1] : 0, { ease: e.ease ?? 1.6 });
          else if (e.round) bokashiRound(c, e.path, e.round[0], e.round[1], e.round[2], job.col, e.a ? e.a[0] : 1, e.a ? e.a[1] : 0);
          else fill(c, e.path, job.col, e.alpha ?? 1);
          if (clips.length) c.restore();
          if (e.cuts) punch(c, e.cuts);
        }
      }, { reveal: r, alpha: a, grain: grain[job.col] ?? 1, reg: job.col, area });
    } else {
      const layers = job.kind === 'key' ? [...pl.keys, { path: pl.key, cuts: [], within: [] }] : [...pl.whites, { path: pl.white, cuts: [], within: [] }];
      const colour = job.kind === 'key' ? PAL.sumi : PAL.gofun;
      P.print(c => {
        for (const L of layers) {
          if (L.within.length) { c.save(); for (const q of L.within) c.clip(q); }
          c.fillStyle = colour;
          c.fill(L.path);
          if (L.within.length) c.restore();
          if (L.cuts.length) punch(c, L.cuts);
        }
      }, job.kind === 'key' ? { grain: 0.45, reg: 'key', reveal: r, alpha: a, area } : { mode: 'source-over', grain: 0.35, reg: 'white', reveal: r, alpha: a, area });
    }
  });
  return n;
}

/**
 * The usual timing of a block's impressions, for printPlates: the keyblock stands from the first
 * frame, the colours come up from `at`, `gap` apart, each under a baren pass of `dur`; from `out`
 * they lift again, the last printed first, the keyblock last.
 */
export function printing(time, { at = 0.05, gap = 0.07, dur = 0.4, out = 0, keyFirst = true } = {}) {
  return {
    keyFirst,
    reveal: i => (keyFirst && i === 0 ? 1 : ramp(time, at + (i - (keyFirst ? 1 : 0)) * gap, dur, E.linear)),
    alpha: (i, n) => (out > 0 ? 1 - ramp(time, out + (n - 1 - i) * 0.03, 0.3, E.inOutSine) : 1),
  };
}

// ---------------------------------------------------------------- printing helpers

/** Fills Path2D `p` on context `c` with `colour` at alpha `a`. */
export function fill(c, p, colour, a = 1) {
  c.fillStyle = rgba(colour, a);
  c.fill(p);
}

/**
 * A wiped block: fills `p` with `colour` fading from alpha `a0` at [x0, y0] to `a1` at [x1, y1],
 * the way a printer wipes the colour off the block with a damp cloth: most of the change in
 * the first part (`ease` > 1 makes the fade quicker).
 */
export function bokashi(c, p, [x0, y0, x1, y1], colour, a0 = 1, a1 = 0, { ease = 1.6 } = {}) {
  const gr = c.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    gr.addColorStop(t, rgba(colour, lerp(a0, a1, 1 - Math.pow(1 - t, ease))));
  }
  c.fillStyle = gr;
  c.fill(p);
}

/** A radial wipe: `colour` at `a0` in the middle of (cx, cy, r) fading to `a1` at its rim. */
export function bokashiRound(c, p, cx, cy, r, colour, a0 = 1, a1 = 0) {
  const gr = c.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (let i = 0; i <= 6; i++) { const t = i / 6; gr.addColorStop(t, rgba(colour, lerp(a0, a1, t * t))); }
  c.fillStyle = gr;
  c.fill(p);
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Shippori Mincho B1's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = "800 100px 'Shippori Mincho B1'";
  const m = c.measureText('H'), x = c.measureText('x');
  const a = c.measureText('Ag');
  metricsCache = { ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: m.actualBoundingBoxAscent / 100, xh: x.actualBoundingBoxAscent / 100 };
  return metricsCache;
}

/** Where the first baseline sits inside a block of `size` px and `lh` line height (px from its top). */
export function baselineIn(size, lh) {
  const mt = metrics();
  return (lh * size - (mt.ascent + mt.descent) * size) / 2 + mt.ascent * size;
}

/** Where the cap height sits inside a block of `size` px and `lh` line height (px from its top). */
export function capTopIn(size, lh) {
  return baselineIn(size, lh) - metrics().cap * size;
}

/** Puts an absolutely placed element at (x, y) in its layer's px, optionally `w` wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(2)}px`;
  el.style.top = `${y.toFixed(2)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(2)}px`;
}

function lineGroups(el) {
  const lines = [];
  let top = null;
  for (const p of el.children) {
    const t = p.offsetTop;
    if (top === null || t > top + 2) { lines.push([]); top = t; }
    lines[lines.length - 1].push(p);
  }
  return lines;
}

/**
 * Sets `text` into `el` (*words* in red), fits it if `fit` is given (fitText options: `max`,
 * `min` in vmin, `width` px, `lines`), then groups the words into lines, each in its own mask
 * (`.ln > .li`). A last line of one word takes the word before it along where that adds no
 * line. Returns the lines (`.li`).
 */
export function setLines(el, text, fit = null) {
  const key = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.lines === key) return [...el.querySelectorAll('.li')];
  delete el.dataset.source;
  el.classList.remove('set');
  splitWords(el, String(text ?? ''));
  if (fit) fitText(el, fit);
  let lines = lineGroups(el);
  const pieces = [...el.children];
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2 && pieces.length > 2) {
    const a = pieces[pieces.length - 2], b = pieces[pieces.length - 1], end = b.nextSibling;
    const glue = document.createElement('span');
    glue.className = 'glue';
    a.before(glue);
    for (let n = a; n && n !== end;) { const next = n.nextSibling; glue.append(n); n = next; }
    const again = lineGroups(el);
    if (glue.offsetWidth > el.clientWidth + 1 || again.length > lines.length) glue.replaceWith(...glue.childNodes);
    else lines = again;
  }
  el.innerHTML = lines.map(l => `<span class="ln"><span class="li">${l.map(p => p.outerHTML).join(' ')}</span></span>`).join('');
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * Prints type the way a block prints: the colour comes up under the baren from `from` ('left'
 * or 'top') from `at` over `dur`, and at `out` goes again. A soft-edged mask on each line (or on a
 * wrapper round the element's text). Returns how printed it is (0–1).
 */
export function inkIn(el, time, { at = 0, dur = 0.8, out = 0, outDur = 0.45, soft = 0.22, from = 'left' } = {}) {
  const k = ramp(time, at, dur, E.inOutSine);
  const o = out > 0 ? ramp(time, out, outDur, E.inOutSine) : 0;
  const dir = from === 'top' ? '180deg' : '90deg';
  let mask = '';
  if (o > 0) {
    const p = -soft + o * (1 + 2 * soft);
    mask = `linear-gradient(${dir}, transparent ${(p * 100).toFixed(2)}%, #000 ${((p + soft) * 100).toFixed(2)}%)`;
  } else if (k < 1) {
    const p = -soft + k * (1 + 2 * soft);
    mask = `linear-gradient(${dir}, #000 ${(p * 100).toFixed(2)}%, transparent ${((p + soft) * 100).toFixed(2)}%)`;
  }
  let parts = el.querySelectorAll(':scope > .ln');
  if (!parts.length) {
    let run = el.querySelector(':scope > .run');
    if (!run) { run = document.createElement('span'); run.className = 'run'; run.append(...el.childNodes); el.append(run); }
    parts = [run];
  }
  for (const p of parts) { p.style.webkitMaskImage = mask; p.style.maskImage = mask; }
  return k * (1 - o);
}
