/**
 * bauhaus-shapes medium: the workshop poster in motion.
 *
 * Everything is built from a primer of shapes (circle, square, triangle, half and quarter
 * circle, ring, bar) printed in flat red, yellow, blue and black on cream paper. A scene draws
 * on one Canvas2D sheet (`sheet()`); every shape goes through `ink()`, which lays the colour
 * down and then prints a faint mottle and a few specks of paper into it, in the shape's own
 * coordinates, so the texture travels and turns with the shape the way ink stays on its sheet.
 * A still layer of paper fibre (`paper()`) lies over the whole frame. Type is HTML over the
 * sheet, set in lines that are pushed in sideways out of their own masks (`setLines()`,
 * `slideLines()`).
 *
 * Motion is mechanical: things travel on straight paths and turn about pivots, arrive with a
 * short settle (`E.settle`), and keep a 100 BPM beat (`BEAT`).
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
 */
import { random, fontFamily } from '/runtime/scene.js';
import { splitWords, fitText } from './kit.js';

// ---------------------------------------------------------------- time

/** One beat at 100 BPM, in seconds. */
export const BEAT = 0.6;

/** Easings. `settle` arrives with a small overshoot, like a part that clicks into place. */
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  inQuart: t => t ** 4,
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  settle: t => { const c1 = 1.3, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

/** 0→1 from `at` over `dur` seconds (default: the settle). */
export function ramp(time, at, dur = 0.5, easing = E.settle) {
  if (time <= at) return 0;
  if (time >= at + dur) return 1;
  return easing((time - at) / dur);
}

/** In at `at`, out at `out` (0 = stays): 0→1, then 1→0. */
export function life(time, at, out = 0, { dur = 0.55, outDur = 0.4, easeIn = E.settle, easeOut = E.inQuart } = {}) {
  const k = ramp(time, at, dur, easeIn);
  return out > 0 ? Math.min(k, 1 - ramp(time, out, outDur, easeOut)) : k;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- the sheet

/** The theme's colours. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return { paper: v('paper', '#eee5cf'), ink: v('ink', '#1c1a17'), red: v('red', '#d23a26'), yellow: v('yellow', '#f1b51c'), blue: v('blue', '#1f4f9c'), grey: v('grey', '#8e877b') };
}

const rgb = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mixes two hex colours (t = 0 → a, 1 → b). */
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

/**
 * The ink's texture, one tile of each: `mottle` is the uneven take of a solid (soft, faint
 * clouds and a fine tooth), `salt` the few specks of paper that show through it.
 */
function inkTexture(seed, u) {
  const n = 512;
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  const g = c.getContext('2d');
  const wrap = (x, y, r, draw) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      draw(x + dx, y + dy);
    }
  };
  for (let i = 0; i < 90; i++) {
    const r = k => random(`${seed}-cloud`, i * 4 + k);
    const x = r(0) * n, y = r(1) * n, rad = (2 + r(2) * 5) * u, a = 0.018 + r(3) * 0.03;
    wrap(x, y, rad, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, `rgba(50, 36, 24, ${a})`);
      gr.addColorStop(1, 'rgba(50, 36, 24, 0)');
      g.fillStyle = gr; g.fillRect(px - rad, py - rad, 2 * rad, 2 * rad);
    });
  }
  for (let i = 0; i < 2600; i++) {
    const r = k => random(`${seed}-tooth`, i * 4 + k);
    const x = r(0) * n, y = r(1) * n, rad = Math.max(0.45, (0.04 + r(2) * 0.09) * u);
    g.fillStyle = `rgba(40, 28, 18, ${0.05 + r(3) * 0.08})`;
    wrap(x, y, rad, (px, py) => { g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill(); });
  }
  const salt = document.createElement('canvas');
  salt.width = n; salt.height = n;
  const s = salt.getContext('2d');
  for (let i = 0; i < 140; i++) {
    const r = k => random(`${seed}-salt`, i * 4 + k);
    const x = r(0) * n, y = r(1) * n, rad = Math.max(0.5, (0.04 + r(3) * 0.09) * u);
    s.fillStyle = `rgba(250, 244, 228, ${0.3 + r(2) * 0.45})`;
    wrap(x, y, rad, (px, py) => { s.beginPath(); s.arc(px, py, rad, 0, Math.PI * 2); s.fill(); });
  }
  // Sparse ink starvation along the roller direction. Wrap both ends of
  // each dry fibre so the tile stays seamless on long moving bands.
  for (let i = 0; i < 145; i++) {
    const r = k => random(seed + '-roller', i * 5 + k);
    const x = r(0) * n, y = r(1) * n, len = (.4 + r(2) ** 2 * 2.8) * u;
    const slope = (r(3) - .5) * .17 * len;
    s.fillStyle = 'rgba(255,244,215,' + (.09 + .24 * r(4)) + ')';
    wrap(x, y, len, (px, py) => {
      s.beginPath(); s.moveTo(px, py);
      s.quadraticCurveTo(px + len * .5, py + slope * .5 - .13 * u, px + len, py + slope);
      s.fill();
    });
  }
  return { mottle: c, salt };
}

/**
 * Sets up the sheet for one scene; call once from the first render. Returns
 * {g, C, F, w, h, u, seed, begin}: `begin(fill)` clears the frame to the paper (or a colour)
 * and returns the context.
 */
export function sheet(canvas, { width, height, seed = 'bauhaus' } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const C = tokens(), F = frame(width, height);
  const tex = inkTexture(seed, F.u);
  const S = {
    g, C, F, w: width, h: height, u: F.u, seed,
    mottle: g.createPattern(tex.mottle, 'repeat'), salt: g.createPattern(tex.salt, 'repeat'),
    begin(fill = C.paper) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = fill; g.fillRect(0, 0, width, height);
      return g;
    },
  };
  return S;
}

/**
 * Prints the current path in `fill`: the colour, then a faint mottle and paper specks inside it,
 * in the current transform (so the texture moves with the shape). `mottle` scales the texture
 * (0 = flat).
 */
export function ink(S, fill, { mottle = 1, rule = 'nonzero' } = {}) {
  const g = S.g;
  g.fillStyle = fill;
  g.fill(rule);
  if (mottle <= 0 || fill === S.C.paper) return;
  g.save();
  g.clip(rule);
  const big = 4 * Math.max(S.w, S.h);
  g.globalCompositeOperation = 'multiply';
  const opacity = g.globalAlpha * clamp(mottle);
  g.globalAlpha = opacity;
  g.fillStyle = S.mottle; g.fillRect(-big, -big, 2 * big, 2 * big);
  g.globalCompositeOperation = 'source-over';
  // Slight ink compression where the roller meets a plate edge.
  g.strokeStyle = '#572e13';
  g.lineJoin = 'round'; g.lineWidth = S.u * .3;
  g.globalAlpha = .15 * opacity; g.stroke();
  g.globalAlpha = .6 * opacity;
  g.fillStyle = S.salt; g.fillRect(-big, -big, 2 * big, 2 * big);
  g.restore();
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

// ---------------------------------------------------------------- the primer

/** A disc of radius r centred on (x, y). */
export function circle(S, x, y, r, fill, { rot = 0, mottle = 1 } = {}) {
  if (r <= 0) return;
  at2(S, x, y, rot, g => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); ink(S, fill, { mottle }); });
}
/** A rectangle w × h centred on (x, y), turned by rot. */
export function box(S, x, y, w, h, fill, { rot = 0, mottle = 1 } = {}) {
  if (w <= 0 || h <= 0) return;
  at2(S, x, y, rot, g => { g.beginPath(); g.rect(-w / 2, -h / 2, w, h); ink(S, fill, { mottle }); });
}
/** A rectangle from its top-left corner (no turn): fields, walls, bars. */
export function rect(S, x, y, w, h, fill, { mottle = 1 } = {}) {
  if (w <= 0 || h <= 0) return;
  const g = S.g;
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); ink(S, fill, { mottle }); g.restore();
}
/** An equilateral triangle of side s centred on its centroid (x, y), point up at rot 0. */
export function triangle(S, x, y, s, fill, { rot = 0, mottle = 1 } = {}) {
  if (s <= 0) return;
  const h = s * Math.sqrt(3) / 2;
  at2(S, x, y, rot, g => {
    g.beginPath(); g.moveTo(0, -h * 2 / 3); g.lineTo(s / 2, h / 3); g.lineTo(-s / 2, h / 3); g.closePath();
    ink(S, fill, { mottle });
  });
}
/** A right triangle with its right angle at (x, y), legs w (along +x) and h (along -y). */
export function wedge(S, x, y, w, h, fill, { rot = 0, mottle = 1 } = {}) {
  at2(S, x, y, rot, g => { g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(0, -h); g.closePath(); ink(S, fill, { mottle }); });
}
/** A half disc on its diameter: centre of the diameter at (x, y), round side up at rot 0. */
export function semi(S, x, y, r, fill, { rot = 0, mottle = 1 } = {}) {
  if (r <= 0) return;
  at2(S, x, y, rot, g => { g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.closePath(); ink(S, fill, { mottle }); });
}
/** A quarter disc with its corner at (x, y), filling the quadrant up and right at rot 0. */
export function quarter(S, x, y, r, fill, { rot = 0, mottle = 1 } = {}) {
  if (r <= 0) return;
  at2(S, x, y, rot, g => { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -Math.PI / 2, 0); g.closePath(); ink(S, fill, { mottle }); });
}
/** A ring of outer radius r and width w. */
export function ring(S, x, y, r, w, fill, { mottle = 1 } = {}) {
  if (r <= 0) return;
  at2(S, x, y, 0, g => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.arc(0, 0, Math.max(0, r - w), 0, Math.PI * 2, true); ink(S, fill, { mottle }); });
}
/** A bar of width `wd` from (x0, y0) to (x1, y1), square ends. */
export function bar(S, x0, y0, x1, y1, wd, fill, { mottle = 1 } = {}) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len <= 0) return;
  at2(S, x0, y0, Math.atan2(y1 - y0, x1 - x0), g => { g.beginPath(); g.rect(0, -wd / 2, len, wd); ink(S, fill, { mottle }); });
}
/** An arc band of width wd along radius r from a0 to a1 (radians). */
export function arc(S, x, y, r, a0, a1, wd, fill, { mottle = 1 } = {}) {
  if (a1 === a0) return;
  at2(S, x, y, 0, g => { g.beginPath(); g.arc(0, 0, r + wd / 2, a0, a1); g.arc(0, 0, Math.max(0, r - wd / 2), a1, a0, true); g.closePath(); ink(S, fill, { mottle }); });
}
/** A thin line (rules, cables), no texture. */
export function line(S, pts, width, stroke, cap = 'butt') {
  const g = S.g;
  g.save(); g.strokeStyle = stroke; g.lineWidth = width; g.lineCap = cap; g.lineJoin = 'miter';
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
}
/** Canvas text in the film's font (labels inside pictures). */
export function label(S, text, x, y, { size = 10, weight = 700, fill = '#000', align = 'left', base = 'alphabetic', rot = 0 } = {}) {
  const g = S.g;
  g.save(); g.translate(x, y); if (rot) g.rotate(rot);
  g.font = `${weight} ${size.toFixed(1)}px ${fontFamily('"Outfit", sans-serif')}`;
  g.fillStyle = fill; g.textAlign = align; g.textBaseline = base;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * The paper's fibre, specks and a fine formation, drawn once into a canvas that lies over the
 * whole frame in multiply. Still: the paper does not move.
 */
export function paper(canvas, { width, height, seed = 'paper', strength = 1 } = {}) {
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const u = Math.min(width, height) / 100;
  g.fillStyle = '#fff'; g.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i++) {
    const x = random(seed, i * 4) * width, y = random(seed, i * 4 + 1) * height, r = (5 + random(seed, i * 4 + 2) * 16) * u;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(140, 118, 86, ${(0.01 + random(seed, i * 4 + 3) * 0.014) * strength})`);
    gr.addColorStop(1, 'rgba(140, 118, 86, 0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.lineCap = 'round';
  const n = Math.round((width * height) / 650);
  for (let i = 0; i < n; i++) {
    const r = k => random(seed, 1000 + i * 6 + k);
    const x = r(0) * width, y = r(1) * height, a = r(2) * Math.PI, l = (0.25 + r(3) * 1.2) * u;
    g.strokeStyle = `rgba(110, 92, 66, ${(0.035 + r(4) * 0.07) * strength})`;
    g.lineWidth = Math.max(0.6, (0.05 + r(5) * 0.08) * u);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.7) * l * 0.5, y + Math.sin(a + 0.7) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < n / 12; i++) {
    const r = k => random(seed, 90000 + i * 3 + k);
    g.fillStyle = `rgba(80, 64, 44, ${(0.06 + r(2) * 0.1) * strength})`;
    g.beginPath(); g.arc(r(0) * width, r(1) * height, Math.max(0.5, 0.07 * u), 0, Math.PI * 2); g.fill();
  }
}

// ---------------------------------------------------------------- type

let metricsCache = null;
/** The font's vertical metrics in em (ascent, descent, cap height, x-height), measured once. */
export function metrics(weight = 800) {
  if (metricsCache) return metricsCache;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${weight} 1000px ${fontFamily('"Outfit", sans-serif')}`;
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
 * Sets `text` into `el` (*words* in red), fits it if `fit` is given (fitText options), then
 * groups the words into lines, each in its own mask (`.ln > .li`). The browser breaks the lines
 * (balanced for headlines, see theme.css); a last line of one word still takes the word before
 * it along where that adds no line. Rebuilt only when text, width, size or fit change. Returns
 * the lines (`.li`).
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
 * Lines pushed in from the left out of their masks one after another from `at`, `gap` seconds
 * apart, settling into place; from `out` (0 = stay) they are pushed on and out to the right,
 * the first line first.
 */
export function slideLines(el, time, { at = 0, gap = BEAT / 4, dur = 0.55, out = 0, outGap = BEAT / 8, outDur = 0.4 } = {}) {
  const lines = [...el.querySelectorAll('.li')];
  const s = -1;
  lines.forEach((li, i) => {
    const k = ramp(time, at + i * gap, dur, E.settle);
    const o = out > 0 ? ramp(time, out + i * outGap, outDur, E.inCubic) : 0;
    // in: from just outside the line's own start (plus a little for ink that overhangs the
    // advance, as tight figures do); out: across the whole mask and past it
    const lw = li.offsetWidth, mw = li.parentElement.clientWidth, pad = 0.25 * li.offsetHeight;
    const x = o > 0 ? -s * o * (mw + 0.06 * lw + pad) : s * (1 - k) * (lw * 1.06 + pad);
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
 * A kicker tag (`.tag`) wiped in from the left over `dur` seconds from `at`, and wiped away to
 * the right from `out` (0 = stays).
 */
export function tag(el, time, { at = 0, dur = 0.4, out = 0, outDur = 0.3 } = {}) {
  const k = ramp(time, at, dur, E.outQuint);
  const o = out > 0 ? ramp(time, out, outDur, E.inCubic) : 0;
  el.style.clipPath = o > 0 ? `inset(-1px -1px -1px ${(o * 100).toFixed(2)}%)` : `inset(-1px ${((1 - k) * 100).toFixed(2)}% -1px -1px)`;
}

/**
 * Covers the frame with `fill` (default paper) from one side ('left', 'right', 'top',
 * 'bottom'), `k` = 0 nothing to 1 all: the clean exit of a picture.
 */
export function wipe(S, k, { from = 'right', fill } = {}) {
  if (k <= 0) return;
  const { w, h } = S, f = fill ?? S.C.paper;
  const opts = { mottle: f === S.C.paper ? 0 : 1 };
  if (from === 'left') rect(S, 0, 0, w * k, h, f, opts);
  else if (from === 'right') rect(S, w * (1 - k), 0, w * k + 1, h, f, opts);
  else if (from === 'top') rect(S, 0, 0, w, h * k, f, opts);
  else rect(S, 0, h * (1 - k), w, h * k + 1, f, opts);
}
