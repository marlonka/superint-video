/**
 * vintage-collage: the medium in code. A scrapbook of the age of steam, photographed flat on a
 * table: aged paper with stains and foxing, torn scraps of newsprint, ledgers, sheet music and
 * maps, engravings cut out with scissors (kit/engrave.js) and moved on brass paper fasteners,
 * typewritten strips, luggage tags, tickets, stamps and rubber-stamped postmarks, and titles
 * pasted together from letters cut out of different papers.
 *
 * A scene draws into one canvas with one camera (world units, y down, origin at the centre of
 * the frame). Every piece of paper casts a short soft shadow on what lies under it, so the
 * collage reads in layers; nothing glows and nothing is transparent but tape.
 *
 * Every function is a pure function of time and its arguments; textures and tears are seeded.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- numbers and time

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const E = {
  linear: t => t,
  outCubic: t => 1 - (1 - t) ** 3,
  inCubic: t => t * t * t,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
export const ramp = (time, at, dur, ease = E.outCubic) => ease(clamp((time - at) / Math.max(1e-6, dur)));
export const leave = (time, out, dur = 0.6, ease = E.inOutCubic) => (out > 0 ? 1 - ease(clamp((time - out) / dur)) : 1);
/** Time held in steps: cut-out animation is shot a few frames at a time. */
export const stepped = (time, fps = 12) => Math.floor(time * fps + 1e-6) / fps;
export const hash = (...k) => random(k.join(':'), 0);
const memo = new Map();
/** Builds once per key (text layouts, geometry that does not change between frames). */
export const cached = (key, build) => {
  if (!memo.has(key)) memo.set(key, build());
  return memo.get(key);
};
/**
 * A hinged piece let go at `at`: it swings from `from` towards 0 and settles like paper on a
 * pin (a damped swing). Returns the angle.
 */
export const swing = (time, at, from = 0.6, { period = 0.55, damp = 3.2 } = {}) => {
  if (time < at) return from;
  const t = time - at;
  return from * Math.exp(-damp * t) * Math.cos((TAU * t) / period);
};
/** A piece pasted down at `at`: 0 before, a short hop, then 1. */
export const paste = (time, at, dur = 0.25) => (time < at ? 0 : E.outBack(clamp((time - at) / dur)));

// ---------------------------------------------------------------- colour

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
export const INK = {
  paper: token('paper', '#e8dcbf'), page: token('page', '#f2ead6'), news: token('news', '#ddd3bb'), kraft: token('kraft', '#b8956a'),
  ink: token('ink', '#2a2119'), sepia: token('sepia', '#6b4a2e'), stamp: token('stamp', '#a23b2c'),
  rose: token('rose', '#c2756a'), ochre: token('ochre', '#c89c4f'), sage: token('sage', '#8b9670'), prussian: token('prussian', '#3e5a78'), brass: token('brass', '#b38b45'),
};
export const hexRgb = hex => {
  const h = String(hex).replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) || 0);
};
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `#${A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('')}`;
}
export const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };

// ---------------------------------------------------------------- geometry

export function poly(pts, closed = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
/** A smooth path through points: quadratic curves from midpoint to midpoint. */
export function curve(pts, closed = true) {
  const n = pts.length;
  if (n < 3) return poly(pts, closed);
  const p = new Path2D();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const s = mid(pts[n - 1], pts[0]);
    p.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const q = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
    p.closePath();
  } else {
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) { const q = mid(pts[i], pts[i + 1]); p.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
    p.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
  return p;
}
export function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; }
export function ellipse(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); return p; }
export function rectPath(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
/** The outline of a scrap torn out of a sheet: a rectangle whose sides wander and fray (seeded). */
export function tornPts(x0, y0, x1, y1, seed = 't', { rough = 7, step = 14, torn = [1, 1, 1, 1] } = {}) {
  const out = [];
  const side = (ax, ay, bx, by, k, rough2) => {
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / step));
    if (!len) return;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    let drift = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      drift = drift * 0.6 + (hash(seed, k, i) - 0.5) * rough2;
      const j = rough2 ? drift + (hash(seed, k, i, 'j') - 0.5) * rough2 * 0.6 : 0;
      out.push([lerp(ax, bx, u) + nx * j, lerp(ay, by, u) + ny * j]);
      // Short frayed tufts break the long tear at the scale of the paper fibres.
      if (rough2 && hash(seed, k, i, 'tuft') > .46) {
        const tip = j - (.21 + hash(seed, k, i, 'reach') * .52) * rough2;
        const f = u + .36 / n;
        out.push([lerp(ax, bx, f) + nx * tip, lerp(ay, by, f) + ny * tip]);
        out.push([lerp(ax, bx, f + .17 / n) + nx * j, lerp(ay, by, f + .17 / n) + ny * j]);
      }
    }
  };
  side(x0, y0, x1, y0, 0, torn[0] ? rough : 0);
  side(x1, y0, x1, y1, 1, torn[1] ? rough : 0);
  side(x1, y1, x0, y1, 2, torn[2] ? rough : 0);
  side(x0, y1, x0, y0, 3, torn[3] ? rough : 0);
  return out;
}

// ---------------------------------------------------------------- letters

export function words(text) {
  const out = [];
  String(text).split(/(\*[^*]+\*)/).forEach(part => {
    const em = part.startsWith('*') && part.endsWith('*') && part.length > 2;
    let body = em ? part.slice(1, -1) : part;
    const lead = !em && out.length && /^[^\s\p{L}\p{N}*]+/u.exec(body);
    if (lead) { const last = out[out.length - 1]; last.tail = (last.tail || '') + lead[0]; body = body.slice(lead[0].length); }
    body.split(/\s+/).filter(Boolean).forEach(w => out.push({ w, em }));
  });
  return out;
}
const full = w => w.w + (w.tail || '');
export const plainText = text => String(text).replace(/\*/g, '');

/**
 * Sets text in world units: wraps it into lines no wider than `width`, shrinking from `size` to
 * `min` until it fits `lines` lines. Returns {lines: [{words, x, y, w}], size, cap, width, height,
 * ...}: y is the top of the first line's capitals; x the anchor by `align`.
 */
export function setText(ctx, text, { x = 0, y = 0, size, min = size * 0.6, width = 1e9, lines = 3, weight = 400, style = 'normal', align = 'left', track = 0, caps = false, gap = 1.2, family = '"Old Standard TT", serif' } = {}) {
  const fam = fontFamily(family);
  const ws = words(caps ? String(text).toUpperCase() : text);
  const font = s => `${style === 'italic' ? 'italic ' : ''}${weight} ${s}px ${fam}`;
  let s = size, out = null;
  for (; s >= min - 1e-6; s -= size * 0.04) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = font(s);
    ctx.letterSpacing = `${track * s}px`;
    const space = ctx.measureText(' ').width;
    const rows = [[]]; let lw = 0;
    for (const w of ws) {
      const ww = ctx.measureText(full(w)).width;
      const row = rows[rows.length - 1];
      if (row.length && lw + space + ww > width) { rows.push([w]); lw = ww; }
      else { row.push(w); lw += (row.length > 1 ? space : 0) + ww; }
    }
    const last = rows[rows.length - 1], prev = rows[rows.length - 2];
    if (rows.length > 1 && last.length === 1 && prev.length > 2) {
      const moved = [prev[prev.length - 1], ...last];
      if (ctx.measureText(moved.map(full).join(' ')).width <= width) { prev.pop(); rows[rows.length - 1] = moved; }
    }
    const m = ctx.measureText('HÄg'), cap = ctx.measureText('H').actualBoundingBoxAscent;
    const res = rows.map((row, i) => ({ words: row, w: ctx.measureText(row.map(full).join(' ')).width - track * s, y: y + i * s * gap }));
    ctx.restore();
    out = { lines: res, size: s, gap, cap, asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent, weight, style, track, family: fam, align, x, y, space, font: font(s) };
    if (rows.length <= lines && res.every(r => r.w <= width + 0.5)) break;
  }
  out.width = Math.max(...out.lines.map(l => l.w));
  out.height = (out.lines.length - 1) * out.size * out.gap + out.cap;
  out.lines.forEach(l => { l.x = align === 'left' ? x : align === 'right' ? x - l.w : x - l.w / 2; });
  return out;
}
/** Moves set text so its block is centred on (x, y) (or its top at y with `top`). */
export function centre(T, x, y, { top = false } = {}) {
  const dy = (top ? y : y - T.height / 2) - T.y, dx = x - T.x;
  T.lines.forEach(l => { l.y += dy; l.x += dx; });
  T.y += dy; T.x += dx;
  return T;
}
/** Draws set text word by word; `upto` how many words are typed yet, `each(word, x, base, w)` after each. */
export function drawText(ctx, T, { fill = () => '#000', upto = Infinity, each = null, dx = 0, dy = 0 } = {}) {
  ctx.save();
  ctx.font = T.font;
  ctx.letterSpacing = `${T.track * T.size}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  let k = 0;
  for (const l of T.lines) {
    let x = l.x + dx;
    for (const w of l.words) {
      if (k++ >= upto) { ctx.restore(); return; }
      const ww = ctx.measureText(full(w)).width, wl = ctx.measureText(w.w).width;
      const base = l.y + T.cap + dy;
      ctx.fillStyle = fill(w); ctx.fillText(w.w, x, base);
      if (w.tail) { ctx.fillStyle = fill({ ...w, em: false }); ctx.fillText(w.tail, x + wl, base); }
      if (each) each(w, x, base, wl);
      x += ww + T.space;
    }
  }
  ctx.restore();
}
const countWords = T => T.lines.reduce((n, l) => n + l.words.length, 0);

/** Lays a transparent HTML element with the words over where the kit wrote them (for Studio). */
export function proxy(el, S, T) {
  const shown = T.lines.map(l => l.words.map(full).join(' ')).join('\n');
  if (el.dataset.text !== shown) { el.textContent = shown; el.dataset.text = shown; }
  const z = S.cam.z;
  const [sx, sy] = S.toScreen(Math.min(...T.lines.map(l => l.x)), T.y + T.cap - T.asc);
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.style.fontFamily = T.family;
  el.style.fontSize = `${T.size * z}px`;
  el.style.fontWeight = T.weight;
  el.style.fontStyle = T.style || 'normal';
  el.style.lineHeight = `${T.size * T.gap * z}px`;
  el.style.letterSpacing = `${T.track}em`;
  el.style.textAlign = T.align;
  el.style.width = `${T.width * z + 2}px`;
}

/**
 * Sets text as a ransom note: every letter cut from a different paper, in a different face,
 * tilted a little. Returns {letters: [{ch, font, color, bg, x, y, w, h, a, em, i}], T} where T is
 * an ordinary layout of the same words (for proxy) and letters are in reading order.
 */
const FACES = [
  { f: '"Superint Fatface", serif', s: 1, st: '' },
  { f: '"Old Standard TT", serif', s: 1.08, st: '' },
  { f: '"Old Standard TT", serif', s: 1.08, st: 'italic ' },
  { f: '"Courier Prime", monospace', s: 1.0, st: '' },
];
export function setRansom(ctx, text, { x = 0, y = 0, size = 120, min = size * 0.5, width = 1200, lines = 2, align = 'center', seed = 'r', gap = 1.28 } = {}) {
  const papers = [
    [INK.page, INK.ink], [INK.news, INK.ink], [INK.ink, INK.page], [INK.ochre, INK.ink], [INK.prussian, INK.page], [INK.page, INK.stamp], [INK.kraft, INK.ink], [INK.rose, INK.page], [INK.stamp, INK.page],
  ];
  let fitSize = size, out = null, wrap = 0.8;
  for (let attempt = 0; attempt < 400; attempt++) {
    const last = attempt === 399;
    const T = setText(ctx, String(text), { x, y, size: fitSize, min: fitSize, width: width * wrap, lines: 99, align, family: '"Superint Fatface", serif', gap });
    const s = T.size, letters = [];
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    let k = 0;
    const rows = T.lines.map((l, li) => {
      const row = [];
      let cx = 0;
      l.words.forEach((w, wi) => {
        const chars = [...full(w)];
        chars.forEach((ch, ci) => {
          const fi = Math.floor(hash(seed, 'f', k) * FACES.length), F = FACES[fi];
          const first = ci === 0;
          const fs = s * F.s * (0.9 + hash(seed, 's', k) * 0.22) * (first ? 1.14 : 1);
          ctx.font = `${F.st}400 ${fs}px ${fontFamily(F.f)}`;
          const cw = ctx.measureText(ch).width;
          const pad = s * (0.07 + hash(seed, 'pd', k) * 0.08), bw = cw + pad * 2, bh = fs * (1.0 + hash(seed, 'h', k) * 0.14);
          const pi = w.em ? (hash(seed, 'e', k) < 0.6 ? 7 : 8) : Math.floor(hash(seed, 'p', k) * 7);
          const [bg, fg] = papers[pi];
          const tex = !w.em && pi === 1 && hash(seed, 't', k) < 0.7 ? 'news' : null;
          row.push({ ch, font: ctx.font, color: fg, bg, tex, w: bw, h: bh, x: cx, a: (hash(seed, 'a', k) - 0.5) * 0.2, dy: (hash(seed, 'y', k) - 0.5) * s * 0.12, em: w.em, li, i: k, fs, pad });
          cx += bw * 0.96;
          k++;
        });
        if (wi < l.words.length - 1) cx += s * 0.3;
      });
      return { row, width: cx, y: l.y };
    });
    ctx.restore();
    const widest = Math.max(...rows.map(r => r.width));
    if (!last && widest > width && T.lines.length < lines && wrap > 0.35) { wrap -= 0.06; continue; }
    if (!last && (widest > width || T.lines.length > lines) && fitSize > min) { fitSize = Math.max(min, fitSize * 0.95); wrap = 0.8; continue; }
    rows.forEach(r => {
      const x0 = align === 'left' ? x : align === 'right' ? x - r.width : x - r.width / 2;
      r.row.forEach(L => { L.x += x0; L.y = r.y + T.cap / 2 - L.h / 2 + L.dy; letters.push(L); });
    });
    T.width = widest;
    T.lines.forEach((l, i) => { const r = rows[i]; l.x = align === 'left' ? x : align === 'right' ? x - r.width : x - r.width / 2; l.w = r.width; });
    out = { letters, T };
    break;
  }
  return out;
}

// ---------------------------------------------------------------- textures

const textures = new Map();
const texture = (key, n, draw, m = n) => {
  if (!textures.has(key)) {
    const c = document.createElement('canvas'); c.width = n; c.height = m;
    draw(c.getContext('2d'), n, m);
    textures.set(key, c);
  }
  return textures.get(key);
};
/** Paper: fibres and mottling, mid-grey, for multiplying over a colour. */
export const grain = () => texture('grain', 512, (g, n) => {
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) {
    const x = hash('gx', i) * n, y = hash('gy', i) * n, r = 14 + hash('gr', i) * 70;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(120,100,70,${0.025 + hash('ga', i) * 0.035})`); gr.addColorStop(1, 'rgba(120,100,70,0)');
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = hash('fx', i) * n, y = hash('fy', i) * n, a = hash('fa', i) * Math.PI, l = 3 + hash('fl', i) * 14;
    g.strokeStyle = `rgba(110,90,60,${0.06 + hash('fo', i) * 0.12})`; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(90,70,40,${0.05 + hash('dn', i) * 0.1})`; g.fillRect(hash('dx', i) * n, hash('dy', i) * n, 1, 1); }
});
/** The grain as darkness only (warm black, alpha = how dark), to lay over cut-outs with source-atop. */
export const grainShade = () => texture('grainShade', 512, g => {
  g.drawImage(grain(), 0, 0);
  const d = g.getImageData(0, 0, 512, 512), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = (px[i] * 0.3 + px[i + 1] * 0.55 + px[i + 2] * 0.15) / 255;
    px[i] = 60; px[i + 1] = 42; px[i + 2] = 22; px[i + 3] = Math.round((1 - lum) * 255 * 1.1);
  }
  g.putImageData(d, 0, 0);
});
/** Newsprint: columns of grey lines of type with headings. */
const newsTex = () => texture('news', 420, (g, n) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  const colW = 130;
  for (let c = 0; c < 3; c++) {
    let y = 8;
    while (y < n - 6) {
      if (hash('nh', c, y) < 0.06) { g.fillStyle = 'rgba(40,30,20,.55)'; g.fillRect(c * 140 + 8, y, colW * (0.6 + hash('nw', c, y) * 0.4), 9); y += 16; continue; }
      let x = c * 140 + 8;
      while (x < c * 140 + 8 + colW) { const w = 6 + hash('ww', c, y, x) * 22; g.fillStyle = 'rgba(40,30,20,.32)'; g.fillRect(x, y, Math.min(w, c * 140 + 8 + colW - x), 3.2); x += w + 4; }
      y += 7;
    }
  }
});
const ledgerTex = () => texture('ledger', 256, (g, n) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(70,100,150,.45)'; g.lineWidth = 1.2;
  for (let y = 16; y < n; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); }
  g.strokeStyle = 'rgba(170,60,50,.45)';
  for (const x of [40, 46]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); }
});
const musicTex = () => texture('music', 300, (g, n) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(40,30,20,.5)'; g.lineWidth = 1.1;
  for (let s = 0; s < 3; s++) {
    const y0 = 20 + s * 100;
    for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(0, y0 + l * 9); g.lineTo(n, y0 + l * 9); g.stroke(); }
    for (let k = 0; k < 9; k++) {
      const x = 14 + k * 32 + hash('mx', s, k) * 8, yy = y0 + Math.floor(hash('my', s, k) * 9) * 4.5;
      g.fillStyle = 'rgba(40,30,20,.7)'; g.beginPath(); g.ellipse(x, yy, 4.6, 3.4, -0.4, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + 4, yy - 26); g.stroke();
    }
  }
});
const mapTex = () => texture('map', 360, (g, n) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(120,80,40,.4)'; g.lineWidth = 1;
  for (let k = 0; k < 9; k++) {
    const cx = hash('mcx', k) * n, cy = hash('mcy', k) * n;
    for (let r = 12; r < 90; r += 12) {
      g.beginPath();
      for (let a = 0; a <= 64; a++) { const t = (a / 64) * TAU, rr = r * (1 + 0.18 * Math.sin(t * 3 + k) + 0.08 * Math.sin(t * 7 + k)); const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr * 0.8; a ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(60,80,120,.35)'; g.setLineDash([6, 5]);
  for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, hash('ml', k) * n); g.bezierCurveTo(n * 0.3, hash('m1', k) * n, n * 0.6, hash('m2', k) * n, n, hash('m3', k) * n); g.stroke(); }
  g.setLineDash([]);
});
const TEX = { news: newsTex, ledger: ledgerTex, music: musicTex, map: mapTex };

// ---------------------------------------------------------------- the sheet

/**
 * The collage. `sheet(canvas, {width, height, seed})` → S with:
 *   S.F {wide, tall, square}, S.fw × S.fh the frame in world units, S.c the 2D context.
 *   begin(camera)                 clear and set the camera {x, y, z}
 *   ground()                      the aged sheet under everything: stains, foxing, dark edges
 *   torn(x0, y0, x1, y1, o)       a torn scrap: {color, tex, seed, a, lift, edge}
 *   sprite(sp, x, y, o)           a cut-out from engrave.js: {a, s, lift, flip}
 *   fastener(x, y, r)             a brass paper fastener (the hinge pin)
 *   tape(x, y, w, a)              a strip of old masking tape
 *   label(x0, y0, x1, y1, o)      a paper label: {kind: strip, tag, ticket, card; color}
 *   stamp(x, y, w, h, o)          a postage stamp with perforations: {color, value, sprite}
 *   postmark(x, y, r, o)          a rubber-stamped postmark in faded ink: {text, date, color}
 *   ransom(R, o)                  letters cut from different papers, pasted one by one
 *   write(T, o)                   typed or printed words: {color, em, upto, underline}
 *   clip(path, fn), group({x, y, a, s}, fn), end(time, o)
 */
export function sheet(canvas, { width: W, height: Hh, seed = 'collage' } = {}) {
  canvas.width = W; canvas.height = Hh;
  const c = canvas.getContext('2d');
  const aspect = W / Hh;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8 };
  F.square = !F.wide && !F.tall;
  const z0 = Math.min(W, Hh) / 1080;
  const S = { W, H: Hh, fw: W / z0, fh: Hh / z0, F, c, seed, z0, cam: { x: 0, y: 0, z: z0 } };
  const pat = (tex, scale = 1, rot = 0) => { const p = c.createPattern(tex, 'repeat'); p.setTransform(new DOMMatrix().rotate(rot).scale(scale)); return p; };

  S.toScreen = (x, y) => [W / 2 + (x - S.cam.x) * S.cam.z, Hh / 2 + (y - S.cam.y) * S.cam.z];
  S.toWorld = (sx, sy) => [S.cam.x + (sx - W / 2) / S.cam.z, S.cam.y + (sy - Hh / 2) / S.cam.z];
  S.view = () => { const [x0, y0] = S.toWorld(0, 0), [x1, y1] = S.toWorld(W, Hh); return { x0, y0, x1, y1 }; };
  S.begin = (cam = {}) => {
    S.cam = { x: cam.x || 0, y: cam.y || 0, z: z0 * (cam.z || 1) };
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
    c.shadowColor = 'transparent'; c.shadowBlur = 0;
    c.fillStyle = INK.paper; c.fillRect(0, 0, W, Hh);
    c.setTransform(S.cam.z, 0, 0, S.cam.z, W / 2 - S.cam.x * S.cam.z, Hh / 2 - S.cam.y * S.cam.z);
    c.lineJoin = 'round'; c.lineCap = 'round';
  };
  S.clip = (path, fn) => { c.save(); c.clip(path); try { fn(); } finally { c.restore(); } };
  S.group = (m, fn) => {
    c.save(); c.translate(m.x || 0, m.y || 0); if (m.a) c.rotate(m.a);
    if (m.s !== undefined || m.sx !== undefined) c.scale(m.sx ?? m.s ?? 1, m.sy ?? m.s ?? 1);
    if (m.alpha !== undefined) c.globalAlpha *= m.alpha;
    try { fn(); } finally { c.restore(); }
  };
  /** A soft shadow under whatever `fn` draws: `lift` in world units (how far it stands off). */
  S.lifted = (lift, fn) => {
    c.save();
    const z = S.cam.z;
    // The higher scrap casts a broader, paler shadow. A flush scrap has
    // no shadow even when the rostrum camera is close to the paper.
    c.shadowColor = lift > 0 ? rgba(INK.sepia, 0.62 / (1 + lift * 0.055)) : 'transparent';
    c.shadowBlur = (1 + lift * 1.23) * z;
    c.shadowOffsetX = lift * 0.93 * z; c.shadowOffsetY = lift * 1.4 * z;
    try { fn(); } finally { c.restore(); }
  };

  /** The sheet under everything: aged paper, darker towards the edges, a stain or two, foxing. */
  S.ground = ({ color = INK.paper, stains = 1, fox = 24 } = {}) => {
    const v = { x0: -S.fw, y0: -S.fh, x1: S.fw, y1: S.fh };
    c.fillStyle = color; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 1.4); c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.restore();
    // big soft blotches where the sheet aged unevenly
    for (let i = 0; i < 7; i++) {
      const x = (hash(S.seed, 'bx', i) - 0.5) * S.fw, y = (hash(S.seed, 'by', i) - 0.5) * S.fh, r = 180 + hash(S.seed, 'br', i) * 320;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(150,110,60,${0.02 + hash(S.seed, 'ba', i) * 0.03})`); g.addColorStop(1, 'rgba(150,110,60,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // a ring left by a cup, broken where it dried first
    for (let i = 0; i < stains; i++) {
      const x = (hash(S.seed, 'sx', i) - 0.5) * S.fw * 0.9, y = (hash(S.seed, 'sy', i) - 0.5) * S.fh * 0.9, r = 70 + hash(S.seed, 'sr', i) * 60;
      c.strokeStyle = 'rgba(140,95,45,.1)'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, r, r * 0.95, 0, 0.6, TAU - 0.9); c.stroke();
      c.strokeStyle = 'rgba(140,95,45,.05)'; c.lineWidth = 12; c.beginPath(); c.ellipse(x, y, r - 4, r * 0.95 - 4, 0, 1.2, TAU - 1.6); c.stroke();
    }
    // foxing: little rust spots, in clusters
    for (let i = 0; i < fox; i++) {
      const cl = Math.floor(i / 6), x = (hash(S.seed, 'fcx', cl) - 0.5) * S.fw + (hash(S.seed, 'fx', i) - 0.5) * 160, y = (hash(S.seed, 'fcy', cl) - 0.5) * S.fh + (hash(S.seed, 'fy', i) - 0.5) * 120;
      const r = 1.5 + hash(S.seed, 'fr', i) ** 2 * 6;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(150,90,35,${0.2 + hash(S.seed, 'fa', i) * 0.2})`); g.addColorStop(1, 'rgba(150,90,35,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  /** A torn scrap of paper. `tex` prints newsprint, ledger lines, sheet music or a map on it. */
  S.torn = (x0, y0, x1, y1, { color = INK.page, tex = null, ruled = null, seed = 't', a = 0, lift = 3, rough = 7, torn = [1, 1, 1, 1], alpha = 1 } = {}) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    S.group({ x: cx, y: cy, a, alpha }, () => {
      const w = x1 - x0, h = y1 - y0;
      const outer = poly(tornPts(-w / 2, -h / 2, w / 2, h / 2, seed, { rough, torn }));
      const inset = Math.min(w * .2, h * .2, rough * .82);
      const inner = poly(tornPts(-w / 2 + torn[3] * inset, -h / 2 + torn[0] * inset,
        w / 2 - torn[1] * inset, h / 2 - torn[2] * inset, seed, { rough: rough * .92, torn }));
      S.lifted(lift, () => { c.fillStyle = mix(color, '#ffffff', 0.55); c.fill(outer); });
      S.clip(outer, () => {
        // Keep the print inside the torn boundary, including the deepest notches.
        c.fillStyle = color; c.fill(torn.some(v => v) ? inner : outer);
        if (tex && TEX[tex]) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(TEX[tex](), 1, (hash(seed, 'tr') - 0.5) * 6); c.fill(outer); c.restore(); }
        if (ruled) {
          // an engraved sky: ruled lines, heavier towards the top
          const { spacing = 7, w0 = 3.4, w1 = 0.6, color: rc = INK.prussian, alpha: ra = 0.55 } = ruled;
          c.save(); c.globalAlpha = ra; c.fillStyle = rc;
          for (let y = -h / 2 + spacing / 2, k = 0; y < h / 2; y += spacing, k++) {
            const lw = lerp(w0, w1, clamp((y + h / 2) / h));
            if (lw < 0.25) continue;
            const ph = hash(seed, 'rl', k) * 6;
            c.beginPath(); c.moveTo(-w / 2 - 10, y - lw / 2);
            for (let x = -w / 2 - 10; x <= w / 2 + 10; x += 40) c.lineTo(x, y - lw / 2 + Math.sin(x / 90 + ph) * 0.8);
            for (let x = w / 2 + 10; x >= -w / 2 - 10; x -= 40) c.lineTo(x, y + lw / 2 + Math.sin(x / 90 + ph) * 0.8);
            c.closePath(); c.fill();
          }
          c.restore();
        }
        c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 1.1, 30); c.fill(outer); c.restore();
      });
    });
  };
  /** A cut-out (from engrave.js) laid down with its shadow. */
  S.sprite = (sp, x, y, { a = 0, s = 1, lift = 4, flip = false, alpha = 1 } = {}) => {
    if (!sp) return;
    S.group({ x, y, a, alpha }, () => {
      const k = s / sp.scale;
      const draw = () => c.drawImage(sp.canvas, sp.x0 * s, sp.y0 * s, sp.canvas.width * k, sp.canvas.height * k);
      if (flip) c.scale(-1, 1);
      if (lift > 0) S.lifted(lift, draw); else draw();
    });
  };
  /**
   * A rubber-stamp impression: `text` in capitals inside a double frame, the ink uneven (specks
   * where it did not take, one side pressed lighter), multiplied into the paper.
   */
  S.rubber = (x, y, text, { size = 64, color = INK.stamp, a = -0.1, alpha = 0.85, seed = 'rb' } = {}) => {
    const word = String(text || '').trim().toUpperCase();
    if (!word) return;
    const sp = cached(`rubber:${word}:${size}:${color}:${seed}`, () => {
      const font = `400 ${size}px ${fontFamily('"Superint Fatface", serif')}`, sc = 1.5;
      const m = document.createElement('canvas').getContext('2d');
      m.font = font; m.letterSpacing = `${size * 0.08}px`;
      const w = m.measureText(word).width + size * 1.2, h = size * 1.6;
      const cv = document.createElement('canvas'); cv.width = Math.ceil(w * sc); cv.height = Math.ceil(h * sc);
      const g = cv.getContext('2d'); g.scale(sc, sc);
      g.strokeStyle = color; g.fillStyle = color;
      g.lineWidth = size * 0.075; g.strokeRect(size * 0.12, size * 0.12, w - size * 0.24, h - size * 0.24);
      g.lineWidth = size * 0.028; g.strokeRect(size * 0.27, size * 0.27, w - size * 0.54, h - size * 0.54);
      g.font = font; g.letterSpacing = `${size * 0.08}px`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(word, w / 2 + size * 0.04, h / 2 + size * 0.05);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < Math.round(w * h * 0.012); i++) {
        g.globalAlpha = 0.45 + 0.55 * hash(seed, 'a', i);
        g.beginPath(); g.arc(hash(seed, 'x', i) * w, hash(seed, 'y', i) * h, 0.4 + 2.4 * hash(seed, 'r', i) ** 3, 0, TAU); g.fill();
      }
      const fade = g.createLinearGradient(0, 0, w, h * 0.4);
      fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.65, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.globalAlpha = 1; g.fillStyle = fade; g.fillRect(0, 0, w, h);
      return { cv, w, h };
    });
    S.group({ x, y, a, alpha }, () => { c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(sp.cv, -sp.w / 2, -sp.h / 2, sp.w, sp.h); c.restore(); });
  };
  /** A brass paper fastener: the pin a hinged piece turns on. */
  S.fastener = (x, y, r = 11) => {
    S.lifted(1.5, () => {
      const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#f3dc9a'); g.addColorStop(0.45, INK.brass); g.addColorStop(1, '#6e5222');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    });
    c.strokeStyle = 'rgba(60,40,10,.6)'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(x, y, r * 0.98, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,.5)'; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y, r * 0.62, 3.6, 4.9); c.stroke();
  };
  /** A strip of old masking tape: translucent cream, ends torn. */
  S.tape = (x, y, w, a = 0, { h = 46, color = '#e9dcb0' } = {}) => {
    S.group({ x, y, a }, () => {
      const p = poly(tornPts(-w / 2, -h / 2, w / 2, h / 2, `tape${Math.round(x)}${Math.round(y)}`, { rough: 5, step: 8, torn: [0, 1, 0, 1] }));
      c.save(); c.globalAlpha = 0.78; c.fillStyle = color; c.fill(p); c.globalAlpha = 0.25; c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 0.8); c.fill(p); c.restore();
    });
  };
  /**
   * A paper label. `kind`: 'strip' (a typewriter strip), 'tag' (a luggage tag with an eyelet
   * and string), 'ticket' (with a perforated stub), 'card' (an index card with a red rule).
   */
  S.label = (x0, y0, x1, y1, { kind = 'strip', color = INK.page, seed = 'l', a = 0, lift = 3, string = null } = {}) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0;
    if (kind === 'tag' && string) { c.strokeStyle = 'rgba(80,60,40,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + 24, cy); c.bezierCurveTo(x0 - 60, cy + 30, string[0] + 40, string[1] - 30, string[0], string[1]); c.stroke(); }
    S.group({ x: cx, y: cy, a }, () => {
      let p;
      if (kind === 'tag') { const k = Math.min(h * 0.32, 40); p = poly([[-w / 2 + k, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2 + k, h / 2], [-w / 2, h / 2 - k], [-w / 2, -h / 2 + k]]); }
      else if (kind === 'strip') p = poly(tornPts(-w / 2, -h / 2, w / 2, h / 2, seed, { rough: 3, step: 10, torn: [0, 1, 0, 1] }));
      else p = rectPath(-w / 2, -h / 2, w, h);
      S.lifted(lift, () => { c.fillStyle = color; c.fill(p); });
      S.clip(p, () => {
        if (kind === 'card') { c.strokeStyle = 'rgba(70,100,150,.35)'; c.lineWidth = 1.5; for (let y = -h / 2 + 70; y < h / 2; y += 34) { c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y); c.stroke(); } c.strokeStyle = 'rgba(170,60,50,.5)'; c.beginPath(); c.moveTo(-w / 2, -h / 2 + 46); c.lineTo(w / 2, -h / 2 + 46); c.stroke(); }
        c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 0.9, 20); c.fill(p); c.restore();
      });
      if (kind === 'tag') {
        const ex = -w / 2 + Math.min(h * 0.32, 40) * 0.9 + 6;
        c.fillStyle = INK.brass; c.beginPath(); c.arc(ex, 0, 13, 0, TAU); c.fill();
        c.fillStyle = INK.paper; c.beginPath(); c.arc(ex, 0, 6, 0, TAU); c.fill();
      }
      if (kind === 'ticket') {
        c.fillStyle = INK.paper;
        for (let y = -h / 2 + 6; y < h / 2; y += 14) { c.beginPath(); c.arc(w / 2 - 70, y, 3, 0, TAU); c.fill(); }
        c.strokeStyle = rgba(INK.stamp, 0.55); c.lineWidth = 3; c.strokeRect(-w / 2 + 12, -h / 2 + 12, w - 94, h - 24);
      }
    });
  };
  /** A postage stamp: perforated white margin, coloured frame, a vignette (a sprite), a value. */
  S.stamp = (x, y, w, h, { color = INK.stamp, value = '5', sprite = null, inner = null, a = 0, lift = 3 } = {}) => {
    S.group({ x, y, a }, () => {
      const p = new Path2D(); p.rect(-w / 2, -h / 2, w, h);
      const r = 6, step = 18;
      for (let px = -w / 2 + step / 2; px < w / 2; px += step) { p.moveTo(px + r, -h / 2); p.arc(px, -h / 2, r, 0, TAU); p.moveTo(px + r, h / 2); p.arc(px, h / 2, r, 0, TAU); }
      for (let py = -h / 2 + step / 2; py < h / 2; py += step) { p.moveTo(-w / 2 + r, py); p.arc(-w / 2, py, r, 0, TAU); p.moveTo(w / 2 + r, py); p.arc(w / 2, py, r, 0, TAU); }
      S.lifted(lift, () => { c.fillStyle = INK.page; c.fill(p, 'evenodd'); });
      const m = 16;
      c.fillStyle = color; c.fillRect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m);
      c.fillStyle = INK.page; c.fillRect(-w / 2 + m + 12, -h / 2 + m + 12, w - 2 * m - 24, h - 2 * m - 60);
      c.strokeStyle = INK.page; c.lineWidth = 2; c.strokeRect(-w / 2 + m + 5, -h / 2 + m + 5, w - 2 * m - 10, h - 2 * m - 10);
      const win = [-w / 2 + m + 12, -h / 2 + m + 12, w / 2 - m - 12, h / 2 - m - 48];
      if (sprite) S.clip(rectPath(win[0], win[1], win[2] - win[0], win[3] - win[1]), () => S.sprite(sprite, 0, -18, { s: (Math.min(w - 2 * m - 24, h - 2 * m - 60) * 0.9) / Math.max(sprite.w, sprite.h), lift: 0 }));
      if (inner) S.clip(rectPath(win[0], win[1], win[2] - win[0], win[3] - win[1]), () => inner(...win));
      c.fillStyle = INK.page; c.font = `400 ${h * 0.16}px ${fontFamily('"Superint Fatface", serif')}`; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
      c.fillText(String(value), w / 2 - m - 10, h / 2 - m - 12);
      c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 0.7); c.fillRect(-w / 2, -h / 2, w, h); c.restore();
    });
  };
  /** A postmark in faded ink: double ring, words round it, a date across, wavy cancel lines. */
  S.postmark = (x, y, r, { text = 'POST', date = '', color = INK.stamp, a = 0, alpha = 0.7 } = {}) => {
    S.group({ x, y, a, alpha }, () => {
      c.strokeStyle = color; c.fillStyle = color;
      c.lineWidth = r * 0.06; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
      c.lineWidth = r * 0.035; c.beginPath(); c.arc(0, 0, r * 0.66, 0, TAU); c.stroke();
      c.font = `400 ${r * 0.2}px ${fontFamily('"Courier Prime", monospace')}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const chars = [...String(text).toUpperCase()].slice(0, 22);
      chars.forEach((ch, i) => { const t = -Math.PI / 2 + (i - (chars.length - 1) / 2) * 0.24; c.save(); c.rotate(t + Math.PI / 2); c.fillText(ch, 0, -r * 0.83); c.restore(); });
      if (date) { c.font = `400 ${r * 0.24}px ${fontFamily('"Courier Prime", monospace')}`; c.fillText(String(date), 0, 0); }
      c.lineWidth = r * 0.05;
      for (let k = 0; k < 4; k++) { c.beginPath(); for (let i = 0; i <= 30; i++) { const px = r * 1.1 + i * r * 0.07, py = -r * 0.36 + k * r * 0.24 + Math.sin(i * 0.7) * r * 0.06; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
      // the ink never takes evenly: rub some of it out
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + hash('pm', i) * 0.5})`; c.beginPath(); c.arc((hash('pmx', i) - 0.3) * r * 3, (hash('pmy', i) - 0.5) * r * 2.2, 3 + hash('pmr', i) * r * 0.12, 0, TAU); c.fill(); }
    });
  };
  /** Ransom letters (from setRansom) pasted one by one: `shown` letters down, the next hopping on. */
  S.ransom = (R, { shown = Infinity, at = 0, rate = 14, time = 0 } = {}) => {
    R.letters.forEach(L => {
      const t0 = at + L.i / rate;
      if (time < t0 || L.i >= shown) return;
      const k = paste(time, t0, 0.18);
      S.group({ x: L.x + L.w / 2, y: L.y + L.h / 2, a: L.a, s: 0.7 + 0.3 * k }, () => {
        const p = poly(tornPts(-L.w / 2, -L.h / 2, L.w / 2, L.h / 2, `rl${L.i}`, { rough: 3.5, step: 9 }));
        S.lifted(2.2, () => { c.fillStyle = L.bg; c.fill(p); });
        c.save(); c.globalCompositeOperation = 'multiply';
        if (L.tex) { c.globalAlpha = 0.45; c.fillStyle = pat(TEX[L.tex](), 0.6, 0); c.fill(p); c.globalAlpha = 1; }
        c.fillStyle = pat(grain(), 0.8, L.i * 13); c.fill(p); c.restore();
        c.font = L.font; c.fillStyle = L.color; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillText(L.ch, 0, L.fs * 0.36);
      });
    });
  };
  /**
   * Typed or printed words: `color`, `em` for the marked word, `upto` words shown yet,
   * `underline` a red pencil line under the marked word.
   */
  S.write = (T, { color = INK.ink, em = INK.stamp, upto = Infinity, underline = true } = {}) => {
    const marks = [];
    drawText(c, T, { fill: w => (w.em ? em : color), upto, each: (w, x, base, wl) => { if (w.em) marks.push([x, base, wl]); } });
    if (underline) for (const [x, base, wl] of marks) {
      c.strokeStyle = rgba(INK.stamp, 0.85); c.lineWidth = Math.max(3, T.size * 0.07);
      c.beginPath(); c.moveTo(x - 4, base + T.size * 0.16); c.quadraticCurveTo(x + wl / 2, base + T.size * 0.24, x + wl + 6, base + T.size * 0.12); c.stroke();
    }
  };
  S.words = T => countWords(T);
  /**
   * Typewritten words: every letter struck on its own, a little off its line and not quite
   * evenly inked. `chars` how many keystrokes are typed yet (spaces count); marked words in
   * `em`, underlined in red pencil once they are typed. Returns the number of keystrokes.
   */
  S.type = (T, { chars = Infinity, color = INK.ink, em = INK.stamp, underline = true, seed = 'ty' } = {}) => {
    c.save();
    c.font = T.font; c.letterSpacing = '0px'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    let k = 0;
    const marks = [];
    for (const l of T.lines) {
      let x = l.x;
      for (const w of l.words) {
        const s = Array.from(w.w + (w.tail || '')), x0 = x, n = Array.from(w.w).length;
        let wEnd = x;
        s.forEach((ch, ci) => {
          if (k < chars) {
            c.globalAlpha = 0.74 + 0.26 * hash(seed, k);
            c.fillStyle = w.em && ci < n ? em : color;
            c.fillText(ch, x + (hash(seed, 'x', k) - 0.5) * T.size * 0.03, l.y + T.cap + (hash(seed, 'y', k) - 0.5) * T.size * 0.06);
          }
          x += c.measureText(ch).width + T.track * T.size;
          if (ci === n - 1) wEnd = x;
          k++;
        });
        if (w.em && k <= chars) marks.push([x0, l.y + T.cap, wEnd - x0]);
        x += T.space; k++;
      }
    }
    c.restore();
    if (underline) for (const [x, base, wl] of marks) {
      c.save(); c.strokeStyle = rgba(INK.stamp, 0.85); c.lineWidth = Math.max(3, T.size * 0.08); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 4, base + T.size * 0.2); c.quadraticCurveTo(x + wl / 2, base + T.size * 0.3, x + wl + 6, base + T.size * 0.14); c.stroke(); c.restore();
    }
    return k;
  };
  /**
   * A luggage tag held at its eyelet (x, y), by a string tied at `string` [x, y] or by a
   * fastener through the eyelet. `side` 'top': it hangs below the eyelet, `w` wide and `h` long;
   * 'left': it reaches `w` to the right of it, `h` high; 'right': `w` to the left of it. Turned by
   * `a` round the eyelet.
   * `write(cx, cy)` writes on it in tag space (the middle of the part below or beside the eyelet).
   */
  S.tag = (x, y, w, h, { a = 0, color = '#d9c39a', string = null, write = null, lift = 3, side = 'top' } = {}) => {
    if (string) { c.save(); c.strokeStyle = 'rgba(70,52,34,.9)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(string[0], string[1]); c.quadraticCurveTo((string[0] + x) / 2 + 8, Math.max(string[1], y) + 18, x, y); c.stroke(); c.restore(); }
    S.group({ x, y, a }, () => {
      const k = Math.min((side === 'top' ? w : h) * 0.28, 34), l = -k * 0.75;
      const sx = side === 'right' ? -1 : 1;
      const p = side === 'top'
        ? poly([[-w / 2 + k, l], [w / 2 - k, l], [w / 2, l + k], [w / 2, l + h], [-w / 2, l + h], [-w / 2, l + k]])
        : poly([[l, -h / 2 + k], [l + k, -h / 2], [l + w, -h / 2], [l + w, h / 2], [l + k, h / 2], [l, h / 2 - k]].map(([px, py]) => [px * sx, py]));
      S.lifted(lift, () => { c.fillStyle = color; c.fill(p); });
      S.clip(p, () => {
        c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = pat(grain(), 0.9, 40); c.fill(p); c.restore();
        c.strokeStyle = rgba(INK.sepia, 0.35); c.lineWidth = 2;
        if (side !== 'top') { c.beginPath(); c.moveTo(sx * (l + k + 16), -h / 2 + 12); c.lineTo(sx * (l + w - 12), -h / 2 + 12); c.stroke(); }
      });
      c.fillStyle = mix(color, '#ffffff', 0.25); c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill();
      c.fillStyle = INK.brass; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
      c.fillStyle = INK.paper; c.beginPath(); c.arc(0, 0, 5.5, 0, TAU); c.fill();
      if (write) side === 'top' ? write(0, l + k + (h - k) / 2) : write(sx * (l + k + (w - k) / 2 + 6), 4);
    });
  };
  /** Finish the frame: a breath of grain over everything, the edges a shade darker, the fade. */
  S.end = (time, { fade = 0, to = INK.paper, vignette = 0.35 } = {}) => {
    c.save();
    // Lay a final fine paper tooth over the dry engravings in sheet
    // coordinates. It follows the camera instead of floating over the frame.
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = .57;
    c.fillStyle = pat(grain(), .67, 9);
    const view = S.view(); c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    c.globalAlpha = 1;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (vignette > 0) {
      const g = c.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.35, W / 2, Hh / 2, Math.hypot(W, Hh) * 0.6);
      g.addColorStop(0, 'rgba(90,60,30,0)'); g.addColorStop(1, `rgba(90,60,30,${vignette})`);
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    }
    if (fade > 0) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = clamp(fade); c.fillStyle = to; c.fillRect(0, 0, W, Hh); }
    c.restore();
  };
  return S;
}
