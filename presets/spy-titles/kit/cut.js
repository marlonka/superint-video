/**
 * spy-titles medium: cut paper under a rostrum camera.
 *
 * A scene is a stack of paper cut-outs on a coloured ground, shot one exposure at a time.
 * Every piece is cut by hand: its straight edges waver a little (`scissorPath()`), its curves
 * are a run of short snips (`scissorCircle()`). It lies a hair above what is under it and
 * throws a small soft shadow down and to the right, as from a lamp at the top left, and it
 * carries the fibre of its paper (`cut()`). The film adds grain that changes twelve times a
 * second (`film()`) and a slow weave of the gate that moves sheet and type together
 * (`S.begin(ground, time)`). Hand-animated things (people, eyes, the dial's detents) move on
 * twos (`onTwos()`); camera moves, bars and type slide on ones.
 *
 * Type is HTML over the sheet: credit lines in spaced capitals wiped on (`credit()`), titles
 * as cut letters pasted down one by one (`cutLetters()`, `pasteLetters()`), sentences in lines
 * slid out from behind their own edge (`setLines()`, `slideLines()`).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** One beat at 132 BPM, in seconds. */
export const BEAT = 60 / 132;

/** Easings. `snap` lands hard, `back` lands with a small overshoot. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  snap: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inQuart: t => t ** 4,
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  back: t => { const c1 = 1.2, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

/** 0→1 from `at` over `dur` seconds (default: lands hard). */
export function ramp(time, at, dur = 0.4, easing = E.outQuint) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** In at `at`, out at `out` (0 = stays): 0→1, then 1→0. */
export function life(time, at, out = 0, { dur = 0.4, outDur = 0.35, easeIn = E.outQuint, easeOut = E.inCubic } = {}) {
  const k = ramp(time, at, dur, easeIn);
  return out > 0 ? Math.min(k, 1 - ramp(time, out, outDur, easeOut)) : k;
}

/** Time held on the rostrum's exposures: twelve a second, the way cut-outs were shot. */
export const onTwos = time => Math.floor(time * 12 + 1e-6) / 12;

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- the table

/** The theme's colours. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return {
    paper: v('paper', '#efe3c8'), ink: v('ink', '#171412'), red: v('red', '#d4412a'),
    teal: v('teal', '#1f6a66'), mustard: v('mustard', '#e2a530'), night: v('night', '#16243a'),
  };
}

const rgb = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mixes two hex colours (t = 0 → a, 1 → b): the darker or paler sheet of the same paper. */
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(', ')})`;
}

/**
 * The format's measures: `u` is 1 vmin, `m` the margin (6 vmin); `wide` (16:9), `tall`
 * (9:16), else square.
 */
export function frame(width, height) {
  const u = Math.min(width, height) / 100, a = width / height;
  return { w: width, h: height, u, wide: a > 1.2, tall: a < 0.8, m: 6 * u, cx: width / 2, cy: height / 2 };
}

/** A small seeded generator for textures made once (not per frame). */
function lcg(seed) {
  let s = Math.floor(random(seed, 0) * 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/**
 * The paper's texture, one tile of each: `dark` (fibres and a faint formation, multiplied, for
 * pale papers) and `light` (pale fibres, screened, so black and coloured papers show theirs).
 */
function fibreTiles(seed, u) {
  const n = 512, rnd = lcg(`${seed}-fibre`);
  const make = () => { const c = document.createElement('canvas'); c.width = n; c.height = n; return c; };
  const dark = make(), light = make();
  const d = dark.getContext('2d'), l = light.getContext('2d');
  d.fillStyle = '#fff'; d.fillRect(0, 0, n, n);
  l.fillStyle = '#000'; l.fillRect(0, 0, n, n);
  const wrap = (x, y, r, draw) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      draw(x + dx, y + dy);
    }
  };
  for (let i = 0; i < 50; i++) {
    const x = rnd() * n, y = rnd() * n, r = (3 + rnd() * 6) * u, a = 0.02 + rnd() * 0.03;
    wrap(x, y, r, (px, py) => {
      const gr = d.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, `rgba(120, 96, 64, ${a})`);
      gr.addColorStop(1, 'rgba(120, 96, 64, 0)');
      d.fillStyle = gr; d.fillRect(px - r, py - r, 2 * r, 2 * r);
    });
  }
  const fibre = (g, colour, count, alpha) => {
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rnd() * n, y = rnd() * n, a = rnd() * Math.PI, len = (0.3 + rnd() * 1.3) * u, bend = (rnd() - 0.5) * 1.4;
      g.strokeStyle = `rgba(${colour}, ${alpha[0] + rnd() * alpha[1]})`;
      g.lineWidth = Math.max(0.6, (0.04 + rnd() * 0.07) * u);
      wrap(x, y, len, (px, py) => {
        g.beginPath(); g.moveTo(px, py);
        g.quadraticCurveTo(px + Math.cos(a + bend) * len * 0.5, py + Math.sin(a + bend) * len * 0.5, px + Math.cos(a) * len, py + Math.sin(a) * len);
        g.stroke();
      });
    }
  };
  fibre(d, '96, 74, 48', 900, [0.05, 0.08]);
  fibre(l, '255, 246, 226', 700, [0.05, 0.09]);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * n, y = rnd() * n, r = Math.max(0.5, (0.04 + rnd() * 0.06) * u);
    d.fillStyle = `rgba(70, 52, 32, ${0.08 + rnd() * 0.12})`;
    wrap(x, y, r, (px, py) => { d.beginPath(); d.arc(px, py, r, 0, Math.PI * 2); d.fill(); });
  }
  return { dark, light };
}

/**
 * The weave of the gate at `time`: a slow wander of a pixel or so, held for each exposure.
 */
function weaveAt(seed, time, u) {
  const t = onTwos(time), p = k => random(`${seed}-weave`, k) * Math.PI * 2;
  const dx = (Math.sin(t * 4.1 + p(0)) * 0.6 + Math.sin(t * 11.3 + p(1)) * 0.4) * 0.09 * u;
  const dy = (Math.sin(t * 3.3 + p(2)) * 0.6 + Math.sin(t * 9.7 + p(3)) * 0.4) * 0.13 * u;
  return [dx, dy];
}

/**
 * Sets up the table for one scene; call once from the first render. `type` is the HTML type
 * layer, which weaves with the sheet. Returns {g, C, F, w, h, u, seed, begin}: `begin(ground,
 * time)` lays the ground sheet, sets the weave and returns the context.
 */
export function sheet(canvas, { width, height, seed = 'spy', type = null } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const C = tokens(), F = frame(width, height);
  const tiles = fibreTiles(seed, F.u);
  const S = {
    g, C, F, w: width, h: height, u: F.u, seed, tiles,
    dark: g.createPattern(tiles.dark, 'repeat'), light: g.createPattern(tiles.light, 'repeat'),
    wx: 0, wy: 0,
    begin(ground = C.red, time = 0) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.shadowColor = 'transparent';
      g.fillStyle = ground; g.fillRect(0, 0, width, height);
      [S.wx, S.wy] = weaveAt(seed, time, F.u);
      g.setTransform(1, 0, 0, 1, S.wx, S.wy);
      texture(S, 1);
      if (type) type.style.transform = `translate(${S.wx.toFixed(2)}px, ${S.wy.toFixed(2)}px)`;
      return g;
    },
  };
  return S;
}

/**
 * A second table the size of the sheet for cut-outs that never change (a map, a backdrop):
 * draw them once in the layout with the returned object in place of the sheet, then lay its
 * `canvas` into each frame with drawImage. Its papers carry the same fibre.
 */
export function layer(S) {
  const canvas = document.createElement('canvas');
  canvas.width = S.w; canvas.height = S.h;
  const g = canvas.getContext('2d');
  return { ...S, g, canvas, dark: g.createPattern(S.tiles.dark, 'repeat'), light: g.createPattern(S.tiles.light, 'repeat') };
}

/** The paper's fibre over the current clip (or everything), in the current transform. */
function texture(S, k = 1) {
  const g = S.g, big = 4 * Math.max(S.w, S.h);
  g.save();
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = Math.min(1, k);
  g.fillStyle = S.dark; g.fillRect(-big, -big, 2 * big, 2 * big);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.8 * Math.min(1, k);
  g.fillStyle = S.light; g.fillRect(-big, -big, 2 * big, 2 * big);
  g.restore();
}

/**
 * Lays the current path down as a cut-out of `fill`: first its shadow (soft, down and to the
 * right; `lift` scales it: 0 = pasted flat, 1 = a sheet of card, 3 = held above the table),
 * then the paper with its fibre, in the current transform.
 */
export function cut(S, fill, { lift = 1, rule = 'nonzero', fibre = 1 } = {}) {
  const g = S.g, u = S.u;
  g.save();
  if (lift > 0) {
    g.shadowColor = `rgba(24, 12, 4, ${Math.min(0.55, 0.32 + 0.05 * lift)})`;
    // A thin dark occlusion seam separates the paper from its broader
    // cast shadow. The seam falls off as the sheet leaves the table.
    g.shadowBlur = (0.16 + 0.48 * lift) * u;
    g.shadowOffsetX = 0.18 * lift * u;
    g.shadowOffsetY = 0.28 * lift * u;
  }
  g.fillStyle = fill;
  g.fill(rule);
  g.restore();
  if (fibre > 0 || lift > 0) {
    g.save(); g.clip(rule);
    if (fibre > 0) texture(S, fibre);
    // The blade compresses the dyed surface and exposes a narrow rim of
    // lighter stock. A second dark seam gives high lifts a visible thickness.
    if (lift > 0) {
      const m = g.getTransform();
      const scale = Math.hypot(m.a, m.b) || 1;
      g.lineJoin = 'round';
      g.lineWidth = Math.min(.68, .21 + lift * .18) * u / scale;
      g.strokeStyle = 'rgba(255,235,184,.34)'; g.stroke();
      g.lineWidth *= .43; g.strokeStyle = 'rgba(40,18,6,.47)'; g.stroke();
    }
    g.restore();
  }
}

/**
 * Adds a hand-cut polygon to the current path: every edge wavers by up to `wobble` vmin, at
 * snips 5 vmin apart counted from the edge's start, so a growing edge keeps its old snips.
 */
export function scissorPath(g, pts, { key = 'cut', u = 10, wobble = 0.12 } = {}) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    if (i === 0) g.moveTo(ax, ay);
    const step = 5 * u, snips = Math.floor(len / step - 0.3);
    for (let s = 1; s <= snips; s++) {
      // Slightly different blades overlap once per snip.
      const d = (s + .29 * (random(key, 3007 + i * 211 + s) - .5)) * step;
      const j = (random(key, i * 211 + s) - .5) * 2 * wobble * u;
      if (s > 1 && Math.abs(j) > wobble * u * .48) {
        const f = (d - .14 * u) / len;
        g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f);
      }
      g.lineTo(ax + (bx - ax) * d / len + nx * j, ay + (by - ay) * d / len + ny * j);
    }
    g.lineTo(bx, by);
  }
  g.closePath();
}

/** Adds a hand-cut circle to the current path: short snips with a slight, even waver. */
export function scissorCircle(g, x, y, r, { key = 'disc', u = 10, wobble = 0.1, from = 0, to = Math.PI * 2, close = true } = {}) {
  const span = to - from, n = Math.max(12, Math.round((Math.abs(span) * r) / (1.6 * u)));
  const p = k => random(key, k) * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    if (i === n && Math.abs(span) >= Math.PI * 2 - 1e-6) break;
    const a = from + (span * i) / n;
    const rr = r + wobble * u * (Math.sin(3 * a + p(1)) * 0.5 + Math.sin(7 * a + p(2)) * 0.3 + (random(key, 10 + i) - 0.5) * 0.4);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  if (close) g.closePath();
}

/** Runs `draw` with the origin at (x, y), turned by `rot` radians and scaled by `scale`. */
export function at2(S, x, y, rot, draw, scale = 1) {
  const g = S.g;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (scale !== 1) g.scale(scale, scale);
  draw(g);
  g.restore();
}

// ---------------------------------------------------------------- cut-outs

/** A cut rectangle from its top-left corner. */
export function rect(S, x, y, w, h, fill, { lift = 1, key = 'rect', wobble = 0.1, fibre = 1 } = {}) {
  if (w <= 0 || h <= 0) return;
  const g = S.g;
  g.beginPath();
  scissorPath(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { key, u: S.u, wobble });
  cut(S, fill, { lift, fibre });
}
/** A cut rectangle w × h centred on (x, y), turned by `rot`. */
export function box(S, x, y, w, h, fill, { rot = 0, lift = 1, key = 'box', wobble = 0.1 } = {}) {
  if (w <= 0 || h <= 0) return;
  at2(S, x, y, rot, g => {
    g.beginPath();
    scissorPath(g, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], { key, u: S.u, wobble });
    cut(S, fill, { lift });
  });
}
/** A cut disc. */
export function disc(S, x, y, r, fill, { lift = 1, key = 'disc', wobble = 0.1, rot = 0 } = {}) {
  if (r <= 0) return;
  at2(S, x, y, rot, g => { g.beginPath(); scissorCircle(g, 0, 0, r, { key, u: S.u, wobble }); cut(S, fill, { lift }); });
}
/** A cut polygon in frame coordinates. */
export function shape(S, pts, fill, { lift = 1, key = 'shape', wobble = 0.1 } = {}) {
  if (pts.length < 3) return;
  const g = S.g;
  g.beginPath();
  scissorPath(g, pts, { key, u: S.u, wobble });
  cut(S, fill, { lift });
}

// ---------------------------------------------------------------- the film

/**
 * The film's grain, drawn into `canvas` (laid over everything in soft light): one tile of
 * noise made once, shown at a new seeded offset for each exposure, twelve a second, with a
 * faint flicker of the lamp. Returns {draw(time)}.
 */
export function film(canvas, { width, height, seed = 'film' } = {}) {
  const w = Math.ceil(width / 2), h = Math.ceil(height / 2);
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  const tile = document.createElement('canvas');
  tile.width = w; tile.height = h;
  const tg = tile.getContext('2d'), img = tg.createImageData(w, h), rnd = lcg(`${seed}-grain`);
  for (let i = 0; i < w * h; i++) {
    const v = 128 + ((rnd() + rnd() + rnd()) / 3 - 0.5) * 2 * 46;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  tg.putImageData(img, 0, 0);
  return {
    draw(time) {
      const step = Math.floor(time * 12 + 1e-6);
      const ox = Math.floor(random(`${seed}-x`, step) * w), oy = Math.floor(random(`${seed}-y`, step) * h);
      for (const dx of [0, -w]) for (const dy of [0, -h]) g.drawImage(tile, ox + dx, oy + dy);
      const f = (random(`${seed}-flicker`, step) - 0.5) * 0.05;
      g.fillStyle = f > 0 ? `rgba(255, 255, 255, ${f})` : `rgba(0, 0, 0, ${-f})`;
      g.fillRect(0, 0, w, h);
    },
  };
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** The font's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics(weight = 860) {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${weight} 1000px ${fontFamily('"Big Shoulders", sans-serif')}`;
  const m = c.measureText('HÄxg');
  metricsCache = {
    ascent: (m.fontBoundingBoxAscent || 1000) / 1000,
    descent: (m.fontBoundingBoxDescent || 260) / 1000,
    cap: (c.measureText('H').actualBoundingBoxAscent || 700) / 1000,
    x: (c.measureText('x').actualBoundingBoxAscent || 490) / 1000,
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
/** The top for a block of type whose last baseline should sit on `baseline` (px). */
export function lastBaselineAt(el, size, lineHeight, baseline) {
  const lines = Math.max(1, Math.round(el.offsetHeight / (size * lineHeight)));
  return baseline - (lines - 1) * size * lineHeight - baselineIn(size, lineHeight);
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
 * Sets `text` into `el` (*words* in the accent), fits it if `fit` is given (fitText options),
 * then groups the words into lines, each in its own mask (`.ln > .li`). A last line of one word
 * takes the word before it along where that adds no line. Rebuilt only when text, width, size
 * or fit change. Returns the lines (`.li`).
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
  if (lines.length > 1 && lines[lines.length - 1].length === 1 && pieces.length > 2) {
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
 * Lines slid out from behind their own left edge one after another from `at`, `gap` seconds
 * apart; from `out` (0 = stay) they slide on and away to the right, the first line first.
 */
export function slideLines(el, time, { at = 0, gap = BEAT / 4, dur = 0.45, out = 0, outGap = BEAT / 8, outDur = 0.35 } = {}) {
  const lines = [...el.querySelectorAll('.li')];
  lines.forEach((li, i) => {
    const k = ramp(time, at + i * gap, dur, E.outQuint);
    const o = out > 0 ? ramp(time, out + i * outGap, outDur, E.inCubic) : 0;
    const lw = li.offsetWidth, mw = li.parentElement.clientWidth, pad = 0.25 * li.offsetHeight;
    const x = o > 0 ? o * (mw + 0.06 * lw + pad) : -(1 - k) * (lw * 1.06 + pad);
    li.style.transform = Math.abs(x) < 0.01 ? '' : `translateX(${x.toFixed(2)}px)`;
  });
  return lines.length;
}

/** Positions an absolutely placed element in px. */
export function at(el, x, y, w) {
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
}

/**
 * A credit line wiped on from the left over `dur` seconds from `at`, wiped off to the right
 * from `out` (0 = stays).
 */
export function credit(el, time, { at = 0, dur = 0.35, out = 0, outDur = 0.3 } = {}) {
  const k = ramp(time, at, dur, E.outQuint);
  const o = out > 0 ? ramp(time, out, outDur, E.inCubic) : 0;
  el.style.clipPath = o > 0 ? `inset(-40% -10% -40% ${(o * 100).toFixed(2)}%)` : `inset(-40% ${((1 - k) * 100).toFixed(2)}% -40% -10%)`;
}

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Sets `text` into `el` as cut letters: every letter its own scrap (`.cl`), turned and lifted a
 * little at random (seeded by `key`), words kept whole (`.word`), *words* in the accent. Fitted
 * like setLines when `fit` is given. Rebuilt only when text, width or fit change. Returns the
 * letters in reading order.
 */
export function cutLetters(el, text, { key = 'title', fit = null, turn = 2.2, shift = 0.03 } = {}) {
  const k = `${text}\u0001${el.style.width}\u0001${fit ? JSON.stringify(fit) : el.style.fontSize}`;
  if (el.dataset.cut === k) return [...el.querySelectorAll('.cl')];
  delete el.dataset.source;
  let accent = false, n = 0;
  const words = String(text ?? '').split(/\s+/).filter(Boolean).map(word => {
    let html = '';
    for (const ch of word) {
      if (ch === '*') { accent = !accent; continue; }
      const r = (random(key, n) - 0.5) * 2 * turn, y = (random(key, 500 + n) - 0.5) * 2 * shift;
      const base = `translateY(${y.toFixed(3)}em) rotate(${r.toFixed(2)}deg)`;
      html += `<span class="cl${accent ? ' em' : ''}" data-base="${base}" style="transform:${base}">${escapeHtml(ch)}</span>`;
      n++;
    }
    return `<span class="word">${html}</span>`;
  });
  el.innerHTML = words.join(' ');
  if (fit) fitText(el, fit);
  el.dataset.cut = k;
  return [...el.querySelectorAll('.cl')];
}

/**
 * Cut letters pasted down one by one from `at`, `gap` seconds apart: each shows on its first
 * exposure a little big, as if still held above the table, and lies flat from the third. From
 * `out` (0 = stay) they are taken away in the same order, `outGap` apart.
 */
export function pasteLetters(el, time, { at = 0, gap = BEAT / 4, out = 0, outGap = BEAT / 10 } = {}) {
  const letters = [...el.querySelectorAll('.cl')];
  letters.forEach((c, i) => {
    const t0 = at + i * gap;
    let show = time >= t0;
    if (out > 0 && time >= out + i * outGap) show = false;
    const f = Math.floor((time - t0) * 12 + 1e-6);
    const s = !show ? 1 : f <= 0 ? 1.16 : f === 1 ? 1.06 : 1;
    c.style.visibility = show ? '' : 'hidden';
    c.style.transform = s === 1 ? c.dataset.base : `${c.dataset.base} scale(${s})`;
  });
  return letters.length;
}
