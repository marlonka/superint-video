/**
 * paper-lightbox medium: a shadow box of cut paper, lit from behind.
 *
 * A frame is one box: a light panel at the back, then a stack of sheets of white paper, each
 * cut into a silhouette and set a little in front of the last. The light that reaches the eye
 * has passed through every sheet in its way, so each sheet multiplies the picture behind it by
 * its transmission (`layer()`): where one sheet lies the light glows, where five overlap it is
 * nearly black. That is the value ladder of the medium, and it comes out of the stack by itself.
 * Backlit paper is cloudy: the transmission carries the pulp's formation and its fibres, at a
 * seeded offset per sheet, so each sheet travels with its own clouds. Around each sheet the light
 * in the box is a little weaker (a soft shadow on the sheets behind it); between sheets hangs a
 * faint haze in the colour of the light, so far sheets are paler. The room's light falls on the
 * front faces, so even the darkest sheet shows it is paper. Windows, lanterns and the moon are
 * holes or pockets of light (`c.light()`), and they bloom.
 *
 * The camera looks into the box: `cam.x`, `cam.y` pan and `cam.zoom` dollies, and every sheet
 * moves by its depth `z` (0 = the front, 1 = the back panel), so the stack shows its parallax.
 *
 * Type is HTML over the box: `.lit` letters are cut through a dark sheet and glow with the light
 * behind them, `.card` letters are thick card standing in front of the light (multiplied).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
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
  outQuint: t => 1 - Math.pow(1 - t, 5),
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

/** In at `at`, out at `out` (0 = stays): 0→1, then 1→0. */
export function life(time, at, out = 0, { dur = 0.6, outDur = 0.5, easeIn = E.outCubic, easeOut = E.inCubic } = {}) {
  const k = ramp(time, at, dur, easeIn);
  return out > 0 ? Math.min(k, 1 - ramp(time, out, outDur, easeOut)) : k;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** A candle's or a lamp's unsteady light: about 1, never above 1.06, seeded. */
export function flicker(seed, time, depth = 0.08) {
  const p = k => random(`${seed}-flicker`, k) * Math.PI * 2;
  const v = Math.sin(time * 7.3 + p(0)) * Math.sin(time * 3.1 + p(1)) * 0.6 + Math.sin(time * 13.7 + p(2)) * 0.4;
  return 1 - depth * 0.5 + v * depth * 0.5;
}

// ---------------------------------------------------------------- colour

export const hexRgb = hex => {
  const n = parseInt(String(hex).trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).join(', ')}, ${a})`;
/** Mixes two hex colours (0 → a, 1 → b) into an rgb() string. */
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return css(A.map((v, i) => v + (B[i] - v) * t));
}

/**
 * Light sets: the colour of the panel at the back of the box from the top of the sky (`sky[0]`)
 * through the middle to the bright band at the horizon (`sky[2]`, at `horizon` of the height),
 * the glow around the sun or moon (`spot`), the paper's transmission per sheet (`sheet`, rgb
 * 0–1: white paper passes red more than blue, so deep stacks turn warm), the haze between sheets,
 * the room light on the front faces (`ambient`) and the light of windows and lanterns (`glow`).
 */
export const LIGHTS = {
  dusk: { sky: ['#272050', '#b45c7c', '#ffcf8a'], horizon: 0.7, spot: '#ffdcaa', spotK: 0.55, sheet: [0.68, 0.55, 0.48], haze: '#ffb47a', hazeK: 0.035, ambient: '#3a2620', glow: '#ffc66f' },
  night: { sky: ['#0b1433', '#2f4f93', '#9cb8e6'], horizon: 0.74, spot: '#fff1cf', spotK: 0.55, sheet: [0.52, 0.56, 0.66], haze: '#9fb6e8', hazeK: 0.045, ambient: '#1c2236', glow: '#ffbd63' },
  dawn: { sky: ['#7d9fc9', '#efc7a8', '#ffeccc'], horizon: 0.68, spot: '#fff3da', spotK: 0.36, sheet: [0.66, 0.57, 0.48], haze: '#ffe0b8', hazeK: 0.032, ambient: '#3c2c24', glow: '#ffd27e' },
  amber: { sky: ['#5a2410', '#de7a34', '#ffe2a6'], horizon: 0.66, spot: '#fff0c4', spotK: 0.55, sheet: [0.68, 0.5, 0.32], haze: '#ffb060', hazeK: 0.05, ambient: '#3a2216', glow: '#ffd892' },
  teal: { sky: ['#0d3540', '#3f8f8c', '#eee3b4'], horizon: 0.7, spot: '#fff3cf', spotK: 0.5, sheet: [0.55, 0.62, 0.6], haze: '#cfe6cf', hazeK: 0.045, ambient: '#1c2a2a', glow: '#ffc56c' },
  snow: { sky: ['#22325a', '#8ea8cc', '#f4f2ee'], horizon: 0.7, spot: '#fffaf0', spotK: 0.5, sheet: [0.6, 0.62, 0.66], haze: '#dfe8f6', hazeK: 0.05, ambient: '#20263a', glow: '#ffbf6a' },
  rose: { sky: ['#3a1f3f', '#d77a8e', '#ffd6b4'], horizon: 0.7, spot: '#ffe8d4', spotK: 0.55, sheet: [0.66, 0.52, 0.5], haze: '#ffb4a0', hazeK: 0.05, ambient: '#36202a', glow: '#ffc979' },
};

/** The light set `name` (or a set given as an object), with every field filled. */
export function lightOf(name) {
  const base = LIGHTS.dusk;
  const L = typeof name === 'object' && name ? name : LIGHTS[String(name || '').trim().toLowerCase()] || base;
  return { ...base, ...L };
}

// ---------------------------------------------------------------- frame

/**
 * The format's measures: `u` is 1 vmin, `m` the margin (6 vmin); `wide` (16:9), `tall` (9:16),
 * else square.
 */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, m: 6 * u, cx: width / 2, cy: height / 2 };
}

/** A small seeded generator for textures made once (not per frame). */
export function lcg(seed) {
  let s = Math.floor(random(seed, 0) * 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------- paper

/**
 * One tile of backlit paper, grey (1 = the sheet's mean transmission, darker where the pulp
 * lies thick): the formation's clouds at three sizes and dark fibres. Tileable.
 */
function pulpTile(seed, u) {
  const n = 512, rnd = lcg(`${seed}-pulp`);
  const lattice = cells => {
    const v = new Float32Array(cells * cells);
    for (let i = 0; i < v.length; i++) v[i] = rnd();
    return (x, y) => {
      const fx = (x / n) * cells, fy = (y / n) * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => v[((j % cells + cells) % cells) * cells + ((i % cells + cells) % cells)];
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
    };
  };
  const big = lattice(6), mid = lattice(18), fine = lattice(56), grain = lattice(128);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d');
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = big(x, y) * 0.42 + mid(x, y) * 0.3 + fine(x, y) * 0.18 + grain(x, y) * 0.1;
      // 0.78 … 1: thick flocs darker, thin paper lighter
      const v = 255 * (0.78 + 0.22 * Math.pow(1 - f, 1.15));
      const i = (y * n + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // fibres: thin dark hairs in the sheet, the way they show against a light
  g.lineCap = 'round';
  const wrap = (x, y, r, draw) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      draw(x + dx, y + dy);
    }
  };
  for (let i = 0; i < 520; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * Math.PI, len = (0.4 + rnd() * 1.6) * u, bend = (rnd() - 0.5) * 1.6;
    g.strokeStyle = `rgba(60, 50, 40, ${0.05 + rnd() * 0.09})`;
    g.lineWidth = Math.max(0.6, (0.035 + rnd() * 0.05) * u);
    wrap(x, y, len, (px, py) => {
      g.beginPath(); g.moveTo(px, py);
      g.quadraticCurveTo(px + Math.cos(a + bend) * len * 0.5, py + Math.sin(a + bend) * len * 0.5, px + Math.cos(a) * len, py + Math.sin(a) * len);
      g.stroke();
    });
  }
  return canvas;
}

/** Mean of the pulp tile (≈ 0.9): a sheet's colour is divided by it, so its mean stays true. */
const PULP_MEAN = 0.9;

// ---------------------------------------------------------------- the cutter

/**
 * What one sheet is cut into, collected by a scene's or a motif's drawing: `p` holds the paper
 * (union, nonzero), `h` the holes cut through it, `lights` the pockets of light (windows,
 * lanterns) and `regions` paper and lights kept inside a clip of their own (`within()`).
 */
function cutter() {
  const c = {
    p: new Path2D(), h: new Path2D(), lights: [], regions: [], holes: 0, solids: 0,
    /**
     * Builds paper and lights that show only inside `clip` (a Path2D in sheet px): a little world
     * seen through one window, which must not reach into the next. Regions must not overlap.
     */
    within(clip, build) {
      const r = cutter();
      build(r);
      c.regions.push({ clip, p: r.p, lights: r.lights });
      c.solids += r.solids;
      if (r.holes) { c.h.addPath(r.h); c.holes += r.holes; }
      return c;
    },
    /** Adds a Path2D (or a function that draws into one) as paper, through an optional matrix. */
    add(path, m) { if (typeof path === 'function') { const q = new Path2D(); path(q); path = q; } c.p.addPath(path, m ? asMatrix(m) : undefined); c.solids++; return c; },
    /** Cuts a hole: the light behind passes it untouched. Holes in one sheet must not overlap. */
    hole(path, m) { if (typeof path === 'function') { const q = new Path2D(); path(q); path = q; } c.h.addPath(path, m ? asMatrix(m) : undefined); c.holes++; return c; },
    /**
     * A pocket of light in `colour` (hex) at `power` (0 = dark): a lit window, a lantern. It is
     * filled even-odd, so bars drawn inside it (mullions, ribs) stand dark across the light.
     * `fade` [x0, y0, x1, y1] lets it fade out along that line (a beam), in sheet px.
     */
    light(path, colour, power = 1, m, fade = null) {
      if (power <= 0.001) return c;
      if (typeof path === 'function') { const q = new Path2D(); path(q); path = q; }
      if (m) { const q = new Path2D(); q.addPath(path, asMatrix(m)); path = q; }
      c.lights.push({ path, colour, power, fade });
      return c;
    },
  };
  return c;
}

const asMatrix = m => (m instanceof DOMMatrix ? m : new DOMMatrix(m));

/** A matrix that puts a motif drawn about (0, 0) at (x, y), scaled by `s` (or [sx, sy]) and turned by `rot`. */
export function place(x, y, s = 1, rot = 0) {
  const [sx, sy] = Array.isArray(s) ? s : [s, s];
  const c = Math.cos(rot), n = Math.sin(rot);
  return new DOMMatrix([c * sx, n * sx, -n * sy, c * sy, x, y]);
}

// ---------------------------------------------------------------- the box

/**
 * Sets up the box for one scene; call once from the first render (in `once()`). Returns B:
 *
 * - `B.begin(time, {light, power, cam, spot})` lays the light panel: `light` a set name or
 *   object, `power` 0–1 (the lamp's switch), `cam` {x, y, zoom} (pan in px at the front sheet,
 *   dolly), `spot` [x, y] in frame fractions (where the sun or moon stands, at the back).
 * - `B.layer({z, sheets, shadow, haze, ambient, alpha, blur, lift}, build)` cuts and lays one
 *   sheet, back to front: `build(c)` adds paper to `c.p` / `c.add()`, holes with `c.hole()` and
 *   lights with `c.light()`. Coordinates are frame pixels as seen by the resting camera; `lift`
 *   moves the sheet up (px, negative = down) as if slid in its slot.
 * - `B.finish({bloom, halation, vignette})` blooms the lights and closes the frame.
 * - `B.matrix(z)` is the camera's matrix for depth z; `B.toScreen(x, y, z)` maps a point.
 */
export function lightbox(canvas, { width, height, seed = 'box', depth = 1.6 } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const F = frame(width, height), u = F.u;
  const tile = pulpTile(seed, u);
  const low = (k) => { const c = document.createElement('canvas'); c.width = Math.ceil(width / k); c.height = Math.ceil(height / k); return c; };
  const shA = low(4), shB = low(4), glowA = low(4), glowB = low(4), glowC = low(8), halo = low(4), blurA = low(2), blurB = low(2);
  const sa = shA.getContext('2d'), sb = shB.getContext('2d'), ga = glowA.getContext('2d'), gb = glowB.getContext('2d'), gc = glowC.getContext('2d');
  const ha = halo.getContext('2d'), ba = blurA.getContext('2d'), bb = blurB.getContext('2d');
  const patterns = new Map();
  const big = 6 * Math.max(width, height);
  const bigRect = new Path2D(); bigRect.rect(-big, -big, 2 * big, 2 * big);

  /** A pattern of backlit paper whose mean transmission is `rgb` (0–1). */
  function paper(rgb) {
    const key = rgb.map(v => v.toFixed(3)).join(',');
    if (patterns.has(key)) return patterns.get(key);
    const t = document.createElement('canvas');
    t.width = t.height = tile.width;
    const tg = t.getContext('2d');
    tg.fillStyle = css(rgb.map(v => Math.min(255, (v * 255) / PULP_MEAN)));
    tg.fillRect(0, 0, t.width, t.height);
    tg.globalCompositeOperation = 'multiply';
    tg.drawImage(tile, 0, 0);
    const pat = g.createPattern(t, 'repeat');
    patterns.set(key, pat);
    return pat;
  }

  const B = {
    g, canvas, F, w: width, h: height, u, seed, depth,
    cam: { x: 0, y: 0, zoom: 1 }, L: lightOf('dusk'), power: 1, time: 0, index: 0, spot: [0.5, 0.5],
    hazeGrad: null,

    /** The camera's matrix for a sheet at depth z (0 = front, 1 = back). */
    matrix(z = 0, lift = 0) {
      const k = 1 / (1 + depth * z);
      const s = 1 + (B.cam.zoom - 1) * k;
      const cx = width / 2, cy = height / 2;
      return new DOMMatrix([s, 0, 0, s, cx - s * (cx + B.cam.x * k), cy - s * (cy + B.cam.y * k) - s * lift]);
    },
    /**
     * Fixes an HTML element (the type layer) to the sheet at depth z: it moves and scales with
     * that sheet, so letters cut through it stay in their cut. Lay out its children in sheet px.
     */
    attach(el, z = 0, lift = 0) {
      const m = B.matrix(z, lift);
      el.style.transformOrigin = '0 0';
      el.style.transform = `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(5)).join(', ')})`;
    },
    /** Where a point of the sheet at depth z lands on screen. */
    toScreen(x, y, z = 0) {
      const m = B.matrix(z);
      return [m.a * x + m.e, m.d * y + m.f];
    },
    /** A box in sheet coordinates at depth z, mapped to the screen: {x, y, w, h}. */
    boxToScreen(x, y, w, h, z = 0) {
      const m = B.matrix(z);
      return { x: m.a * x + m.e, y: m.d * y + m.f, w: w * m.a, h: h * m.d };
    },

    begin(time, { light = 'dusk', power = 1, cam = {}, spot = [0.5, 0.45] } = {}) {
      B.spot = spot;
      B.time = time; B.index = 0; B.L = lightOf(light); B.power = clamp(power, 0, 1.2);
      B.cam = { x: 0, y: 0, zoom: 1, ...cam };
      const L = B.L, p = B.power;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
      g.fillStyle = '#000'; g.fillRect(0, 0, width, height);
      // the panel: the sky's colours, fixed to the back sheet
      const back = B.matrix(1);
      const yAt = f => back.d * (f * height) + back.f;
      const grad = g.createLinearGradient(0, yAt(-0.15), 0, yAt(1.1));
      const hz = (L.horizon + 0.15) / 1.25;
      grad.addColorStop(0, L.sky[0]);
      grad.addColorStop(hz * 0.55, L.sky[1]);
      grad.addColorStop(hz, L.sky[2]);
      grad.addColorStop(1, mix(L.sky[2], L.sky[1], 0.35));
      g.globalAlpha = Math.min(1, p);
      g.fillStyle = grad; g.fillRect(0, 0, width, height);
      // the glow around the sun or moon
      const [sx, sy] = [back.a * spot[0] * width + back.e, back.d * spot[1] * height + back.f];
      B.spot = [sx, sy];
      const r = 0.55 * Math.hypot(width, height) * back.a;
      const sg = g.createRadialGradient(sx, sy, 0, sx, sy, r);
      const S = hexRgb(L.spot);
      sg.addColorStop(0, css(S, 0.85)); sg.addColorStop(0.12, css(S, 0.45)); sg.addColorStop(0.4, css(S, 0.12)); sg.addColorStop(1, css(S, 0));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = clamp(L.spotK * p, 0, 1);
      g.fillStyle = sg; g.fillRect(0, 0, width, height);
      // the panel is brightest in its middle and falls off towards the walls of the box
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1;
      const fall = g.createRadialGradient(width / 2, height * 0.45, 0.2 * Math.min(width, height), width / 2, height * 0.45, 0.85 * Math.hypot(width, height) / 2 * 1.15);
      fall.addColorStop(0, '#fff'); fall.addColorStop(1, '#8a8a8a');
      g.fillStyle = fall; g.fillRect(0, 0, width, height);
      // haze in the light's colour, strongest around the spot
      const hg = g.createRadialGradient(sx, sy, 0, sx, sy, 0.9 * Math.hypot(width, height));
      const Hz = hexRgb(L.haze);
      hg.addColorStop(0, css(Hz, 1)); hg.addColorStop(0.45, css(Hz, 0.55)); hg.addColorStop(1, css(Hz, 0.3));
      B.hazeGrad = hg;
      // the glow buffer starts black and opaque: lights add to it, sheets in front multiply it
      for (const x of [ga, gb, gc]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); }
      g.globalCompositeOperation = 'source-over';
      return B;
    },

    /**
     * Cuts and lays one sheet. `sheets` is its thickness in sheets of paper (2 = card),
     * `shadow`, `haze`, `ambient` scale its shadow on the sheets behind, the haze in front of it
     * and the room light on it; `alpha` fades it; `blur` (px) takes it out of focus (near the
     * lens). Returns the cutter, so a scene can read back what it cut.
     */
    layer(opts, build) {
      const { z = 0.5, sheets = 1, shadow = 1, haze = 1, ambient = 1, alpha = 1, blur = 0, lift = 0, tint = null } = opts || {};
      const c = cutter();
      build(c);
      const idx = B.index++;
      const lights = [...c.lights.map(l => [l, null]), ...c.regions.flatMap(r => r.lights.map(l => [l, r.clip]))];
      if (!c.solids && !lights.length) return c;
      const L = B.L, p = B.power, M = B.matrix(z, lift);
      // the paper: the sheet's own, then each region's inside its clip
      const fillPaper = x => {
        x.fill(c.p);
        for (const r of c.regions) { x.save(); x.clip(r.clip); x.fill(r.p); x.restore(); }
      };
      const T = (tint ? hexRgb(tint).map(v => v / 255) : L.sheet).map(v => Math.pow(v, sheets));
      const holeClip = c.holes ? (() => { const q = new Path2D(); q.addPath(bigRect); q.addPath(c.h); return q; })() : null;
      const clipTo = (x, m, k = 1) => {
        x.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
        if (holeClip) x.clip(holeClip, 'evenodd');
      };
      if (c.solids && alpha > 0.001) {
        if (blur > 0) {
          // out of focus: the sheet's transmission at half size, blurred, multiplied in
          ba.setTransform(1, 0, 0, 1, 0, 0); ba.globalCompositeOperation = 'source-over'; ba.globalAlpha = 1;
          ba.fillStyle = '#fff'; ba.fillRect(0, 0, blurA.width, blurA.height);
          ba.save(); clipTo(ba, M, 0.5);
          ba.fillStyle = css(T.map(v => v * 255)); fillPaper(ba); ba.restore();
          bb.setTransform(1, 0, 0, 1, 0, 0); bb.filter = `blur(${(blur / 2).toFixed(2)}px)`;
          bb.fillStyle = '#fff'; bb.fillRect(0, 0, blurB.width, blurB.height);
          bb.drawImage(blurA, 0, 0); bb.filter = 'none';
          g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalCompositeOperation = 'multiply'; g.globalAlpha = alpha;
          g.drawImage(blurB, 0, 0, width, height);
          g.restore();
        } else {
          // the sheet's soft shadow on the sheets behind it (not on itself)
          if (shadow > 0) {
            sa.setTransform(1, 0, 0, 1, 0, 0); sa.clearRect(0, 0, shA.width, shA.height);
            sa.save(); clipTo(sa, M, 0.25); sa.fillStyle = '#000'; fillPaper(sa); sa.restore();
            sb.setTransform(1, 0, 0, 1, 0, 0); sb.clearRect(0, 0, shB.width, shB.height);
            sb.globalCompositeOperation = 'source-over';
            // The penumbra widens with separation. Project the silhouette
            // away from the backlight instead of shifting every sheet down.
            const gap = 1 - clamp(z);
            const spread = .002 + gap * .008;
            const [sx, sy] = B.toScreen(B.spot[0] * width, B.spot[1] * height, 1);
            sb.filter = `blur(${(.42 * u / 4 * (.55 + shadow) * (.8 + gap)).toFixed(2)}px)`;
            sb.drawImage(shA, -sx * spread / 4, (.16 * u - sy * spread) / 4,
              shA.width * (1 + spread), shA.height * (1 + spread));
            sb.filter = 'none';
            sb.globalCompositeOperation = 'destination-out';
            sb.drawImage(shA, 0, 0);
            sb.globalCompositeOperation = 'source-over';
            g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalAlpha = clamp(0.38 * shadow * alpha, 0, 1);
            g.drawImage(shB, 0, 0, width, height);
            g.restore();
          }
          // the light passing the sheet
          g.save(); clipTo(g, M);
          const pat = paper(T);
          pat.setTransform(new DOMMatrix([1, 0, 0, 1, random(`${B.seed}-px`, idx) * 512, random(`${B.seed}-py`, idx) * 512]));
          g.globalCompositeOperation = 'multiply'; g.globalAlpha = alpha;
          g.fillStyle = pat; fillPaper(g);
          // Subtract a shifted copy of the complete sheet mask. Only the
          // exposed lip catches light, even where pieces overlap or have holes.
          if (shadow > 0 && p > .01) {
            sb.clearRect(0, 0, shB.width, shB.height);
            sb.drawImage(shA, 0, 0);
            sb.globalCompositeOperation = 'destination-out';
            const rimX = (.5 - B.spot[0]) * .15;
            const rimY = (.5 - B.spot[1]) * .15 + .054;
            sb.drawImage(shA, rimX * u, rimY * u);
            sb.globalCompositeOperation = 'source-in';
            sb.fillStyle = '#ffce8b';
            sb.fillRect(0, 0, shB.width, shB.height);
            sb.globalCompositeOperation = 'source-over';
            g.save();
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalCompositeOperation = 'screen';
            g.globalAlpha = clamp(.38 * alpha * p * (.5 + z), 0, .48);
            g.drawImage(shB, 0, 0, width, height);
            g.restore();
          }
          // the room's light on its face
          // (deep in the box the room's light hardly reaches; in front it shows the paper)
          const room = ambient * (1 - 0.85 * clamp(z)) * 0.38;
          if (room > 0.002) {
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = clamp(alpha * room * (0.35 + 0.65 * Math.min(1, p)), 0, 1);
            g.fillStyle = L.ambient; fillPaper(g);
          }
          g.restore();
        }
        // the glow buffer is dimmed by the sheet too, so a window behind it does not bloom through
        ga.save(); clipTo(ga, M, 0.25);
        ga.globalCompositeOperation = 'multiply'; ga.globalAlpha = alpha;
        ga.fillStyle = css(T.map(v => v * 255)); fillPaper(ga); ga.restore();
      }
      // pockets of light
      for (const [l, clip] of lights) {
        const col = hexRgb(l.colour || L.glow);
        const fill = x => {
          if (!l.fade) return css(col);
          const gr = x.createLinearGradient(...l.fade);
          gr.addColorStop(0, css(col, 1)); gr.addColorStop(0.35, css(col, 0.45)); gr.addColorStop(1, css(col, 0));
          return gr;
        };
        g.save(); g.setTransform(M);
        if (clip) g.clip(clip);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(l.power * Math.min(1, p + 0.15), 0, 1);
        g.fillStyle = fill(g); g.fill(l.path, 'evenodd');
        g.restore();
        ga.save(); ga.setTransform(M.a / 4, M.b / 4, M.c / 4, M.d / 4, M.e / 4, M.f / 4);
        if (clip) ga.clip(clip);
        ga.globalCompositeOperation = 'lighter'; ga.globalAlpha = clamp(l.power, 0, 1);
        ga.fillStyle = fill(ga); ga.fill(l.path, 'evenodd');
        ga.restore();
      }
      // haze between this sheet and the next
      const mist = haze * L.hazeK * (0.25 + 0.75 * clamp(z)) * 0.55;
      if (mist > 0.001) {
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(mist * Math.min(1, p), 0, 1);
        g.fillStyle = B.hazeGrad; g.fillRect(0, 0, width, height);
        g.restore();
      }
      return c;
    },

    /** Lights the frame's glows and closes it: bloom of the lights, halation, the box's vignette. */
    finish({ bloom = 1, halation = 0.14, vignette = 0.32 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // halation: bright paper glows into the dark edges in front of it, as in a photograph
      if (halation > 0) {
        ha.setTransform(1, 0, 0, 1, 0, 0); ha.globalCompositeOperation = 'source-over'; ha.globalAlpha = 1;
        ha.filter = `blur(${(1.6 * u / 4).toFixed(2)}px) brightness(0.75) contrast(2.4)`;
        ha.drawImage(canvas, 0, 0, halo.width, halo.height);
        ha.filter = 'none';
        g.globalCompositeOperation = 'screen'; g.globalAlpha = halation;
        g.drawImage(halo, 0, 0, width, height);
      }
      if (bloom > 0) {
        gb.setTransform(1, 0, 0, 1, 0, 0); gb.fillStyle = '#000'; gb.fillRect(0, 0, glowB.width, glowB.height);
        gb.filter = `blur(${(0.5 * u / 4).toFixed(2)}px)`; gb.drawImage(glowA, 0, 0); gb.filter = 'none';
        gc.setTransform(1, 0, 0, 1, 0, 0); gc.fillStyle = '#000'; gc.fillRect(0, 0, glowC.width, glowC.height);
        gc.filter = `blur(${(1.6 * u / 8).toFixed(2)}px)`; gc.drawImage(glowA, 0, 0, glowC.width, glowC.height); gc.filter = 'none';
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = clamp(0.9 * bloom, 0, 1); g.drawImage(glowB, 0, 0, width, height);
        g.globalAlpha = clamp(0.75 * bloom, 0, 1); g.drawImage(glowC, 0, 0, width, height);
      }
      if (vignette > 0) {
        g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1;
        const v = g.createRadialGradient(width / 2, height / 2, 0.3 * Math.hypot(width, height) / 2, width / 2, height / 2, 1.05 * Math.hypot(width, height) / 2);
        const k = Math.round(255 * (1 - vignette));
        v.addColorStop(0, '#fff'); v.addColorStop(1, `rgb(${k}, ${k}, ${k})`);
        g.fillStyle = v; g.fillRect(0, 0, width, height);
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      return B;
    },
  };
  return B;
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** Fraunces' vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics() {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = '900 1000px Fraunces, Georgia, serif';
  const m = c.measureText('HÄxg');
  metricsCache = {
    ascent: (m.fontBoundingBoxAscent || 980) / 1000,
    descent: (m.fontBoundingBoxDescent || 260) / 1000,
    cap: (c.measureText('H').actualBoundingBoxAscent || 700) / 1000,
    x: (c.measureText('x').actualBoundingBoxAscent || 500) / 1000,
  };
  return metricsCache;
}
/** From the top of a line box to its baseline, in px, for a font size and line-height (em). */
export function baselineIn(size, lineHeight) {
  const { ascent, descent } = metrics();
  return size * ((lineHeight - ascent - descent) / 2 + ascent);
}
/** From the top of a line box to the top of its capitals, in px. */
export function capTopIn(size, lineHeight) {
  return baselineIn(size, lineHeight) - size * metrics().cap;
}

/** Positions an absolutely placed element in px. */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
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
 * Sets `text` into `el` (*words* in the accent), fits it if `fit` is given (fitText options:
 * sizes in vmin), then groups the words into lines, each in its own mask (`.ln > .li`). A last
 * line of one word takes the word before it along where that adds no line and leaves two words
 * on the line above. Rebuilt only when text, width, size or fit change. Returns the lines.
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
  // set lines stack in a grid: the masks' negative margins must not collapse between lines
  el.classList.add('set');
  el.dataset.lines = key;
  return [...el.querySelectorAll('.li')];
}

/**
 * Card letters on their sticks: each line rises out of its mask from `at`, `gap` seconds apart,
 * with a little overshoot; from `out` (0 = stay) they sink back, the last line first.
 */
export function riseLines(el, time, { at = 0, gap = 0.16, dur = 0.7, out = 0, outGap = 0.08, outDur = 0.45 } = {}) {
  const lines = [...el.querySelectorAll('.li')];
  const n = lines.length;
  lines.forEach((li, i) => {
    const k = ramp(time, at + i * gap, dur, E.back);
    const o = out > 0 ? ramp(time, out + (n - 1 - i) * outGap, outDur, E.inCubic) : 0;
    const hgt = li.offsetHeight * 1.15;
    const y = (1 - k) * hgt + o * hgt;
    li.style.transform = Math.abs(y) < 0.01 ? '' : `translateY(${y.toFixed(2)}px)`;
  });
  return n;
}

/**
 * Light runs into cut letters from the left (`at`, over `dur`) and out again to the right at
 * `out`: a soft-edged mask on each of the element's lines (or on a wrapper round its text), so
 * the glow, drawn by the element's filter after the mask, follows the light and never shows the
 * box of the element. Returns how lit it is (0–1).
 */
export function lightRun(el, time, { at = 0, dur = 0.9, out = 0, outDur = 0.6, soft = 0.18 } = {}) {
  const k = ramp(time, at, dur, E.inOutSine);
  const o = out > 0 ? ramp(time, out, outDur, E.inOutSine) : 0;
  let mask = '';
  if (o > 0) {
    const p = -soft + o * (1 + 2 * soft);
    mask = `linear-gradient(90deg, transparent ${(p * 100).toFixed(2)}%, #000 ${((p + soft) * 100).toFixed(2)}%)`;
  } else if (k < 1) {
    const p = -soft + k * (1 + 2 * soft);
    mask = `linear-gradient(90deg, #000 ${(p * 100).toFixed(2)}%, transparent ${((p + soft) * 100).toFixed(2)}%)`;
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

/**
 * Sets the lit letters' colours from the light: the core of a cut letter is nearly white, its
 * glow is the light's colour (`--glow`), on `root` (default: the document).
 */
export function litColours(light, root = document.documentElement) {
  const L = lightOf(light);
  const g = hexRgb(L.glow);
  root.style.setProperty('--glow', css(g, 1));
  root.style.setProperty('--glow-soft', css(g, 0.55));
  root.style.setProperty('--glow-core', css(g.map(v => v + (255 - v) * 0.72), 1));
  return L;
}
