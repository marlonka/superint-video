// The channel: frame and margins, the house motion, and the graphics a news package is made of:
// the bug (mark and name), the ticker, straps with a tab, a headline and a subline, the sting (the
// channel's wipe between segments) and the picture the studio's LED wall shows. The house motion:
// a graphic wipes open from its blue edge, its words slide in behind it, it holds dead still
// while the picture moves, and it wipes shut toward the same edge. Pure functions of time.
import { clamp01, splitWords, fitText, ease } from './kit.js';
import { Film, set, shotOf, pictureOf, PICTURES, ANCHORS, BRAND } from './sets.js';
import { clamp, mix, hash } from './m.js';

export { Film, set, shotOf, pictureOf, PICTURES, ANCHORS, BRAND };

/** wide / tall / square, the vmin unit u (px) and the margins (5 vmin, 54 px at 1080p). */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100;
  const wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  return { W, H, u, wide, tall, square, mx: Math.round(5 * u), my: Math.round((tall ? 6 : 5) * u) };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);
/** The exit (0..1) of a block whose `out` prop is set. */
export const exitOf = (props, time, dur = .35) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

/** Sizes the canvases to the frame and returns their 2D contexts, cleared. */
export function canvases(W, H, ...cs) {
  return cs.map(c => {
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    return g;
  });
}
export function text(el, value) { const v = String(value ?? ''); if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; } }
export function html(el, value) { if (el.dataset.h !== value) { el.innerHTML = value; el.dataset.h = value; } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const markup = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
export const plain = s => String(s ?? '').replace(/\*/g, '');
export function place(el, x, y, size) { el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; if (size) el.style.fontSize = `${size}px`; }
/** German number with a real minus. */
export const num = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
export const list = value => String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);
export const numOf = s => parseFloat(String(s ?? '').trim().replace(/\s/g, '').replace('−', '-').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
export function actor(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
export const boxActor = (id, r) => ({ id, x: r.x, y: r.y, w: Math.max(0, r.w), h: Math.max(0, r.h) });

// ---------------------------------------------------------------- house motion

/** Wipes an element open from an edge in `dur` s from `at`, and shut on `out` (0..1). Returns the visible fraction. */
export function wipe(el, time, at, { dur = .32, out = 0, from = 'left' } = {}) {
  const p = ease.outCubic(clamp01((time - at) / dur)), v = p * (1 - ease.inOutCubic(clamp01(out)));
  const r = (1 - v) * 100;
  el.style.clipPath = from === 'left' ? `inset(-2% ${r}% -2% -2%)` : from === 'right' ? `inset(-2% -2% -2% ${r}%)` : from === 'top' ? `inset(-2% -2% ${r}% -2%)` : `inset(${r}% -2% -2% -2%)`;
  el.style.opacity = v > .001 ? 1 : 0;
  return v;
}
/** Words that slide in from the left behind a wipe, `gap` s apart. */
export function slideWords(el, value, time, at, { gap = .035 } = {}) {
  const words = splitWords(el, value);
  words.forEach((w, i) => {
    const p = ease.outCubic(clamp01((time - at - i * gap) / .3));
    w.style.opacity = p; w.style.transform = `translateX(${(1 - p) * -.45}em)`;
  });
  return words;
}
/** Fits text once per value and width: the largest size up to `size` (vmin) in at most `lines` lines. Returns px. */
export function fit(el, value, { size, min, width, lines = 3 }) {
  const k = `${value}|${width}|${size}|${lines}`;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`; el.style.fontSize = `${size}vmin`;
    const v = fitText(el, { max: size, min: min ?? size * .6, width, lines });
    el.dataset.fit = k; el.dataset.size = String(v);
  }
  el.style.fontSize = `${el.dataset.size}vmin`;
  return parseFloat(getComputedStyle(el).fontSize);
}
/** A number counting to its value with the decimals it ends on. */
export const counting = (p, to, d) => num(to * ease.outCubic(clamp01(p)), d);

// ---------------------------------------------------------------- the channel

const MARK = '<i class="mark"><b></b><b></b></i>';
export const CHANNEL = 'Lotse';

/** The bug: the mark, the channel's name, and "Live" where it is. */
export function bug(el, F, { name = CHANNEL, live = false, time = 0, at = .1, out = 0 } = {}) {
  html(el, `${MARK}<span class="name">${esc(name)}</span>${live ? '<span class="live">Live</span>' : ''}`);
  el.className = 'bug';
  el.style.fontSize = `${pick(F, { wide: 2.5, tall: 3.1, square: 2.9 }) * F.u}px`;
  place(el, F.W - F.mx - el.offsetWidth, F.my);
  wipe(el, time, at, { out, from: 'right' });
  return el;
}

/**
 * The ticker along the bottom: a blue label with the mark, then the items crawling right to left
 * with a red square between them. It rises in at `at` and drops on `out`. Returns its top (px).
 */
export function ticker(el, F, { label = 'Kurz gemeldet', items = [], time = 0, at = .2, out = 0, speed = 11 } = {}) {
  const key = `${label}|${items.join('|')}`;
  if (el.dataset.k !== key) {
    const run = items.map(s => { const m = s.match(/^([^:]{2,24}):\s*(.+)$/); return m ? `<b>${esc(m[1])}</b>${esc(m[2])}` : esc(s); }).join('<i></i>') + '<i></i>';
    el.innerHTML = `<div class="lab">${MARK}<span>${esc(label)}</span></div><div class="lane"><div class="run"><span class="a">${run}</span><span class="a">${run}</span></div></div>`;
    el.dataset.k = key; el.className = 'ticker';
  }
  const h = pick(F, { wide: 5.4, tall: 5.2, square: 5.6 }) * F.u;
  Object.assign(el.style, { left: '0px', width: `${F.W}px`, height: `${h}px`, fontSize: `${h * .44}px` });
  el.querySelector('.lab').style.paddingLeft = `${F.mx}px`;
  const p = ease.outCubic(clamp01((time - at) / .4)) * (1 - ease.inCubic(clamp01(out)));
  const top = F.H - (F.tall ? F.my * 1.4 : F.my * .55) - h;
  el.style.top = `${top + (1 - p) * (h + F.my)}px`;
  el.style.opacity = p > .001 ? 1 : 0;
  const run = el.querySelector('.run'), one = run.firstElementChild.offsetWidth || 1;
  run.style.transform = `translateX(${-((Math.max(0, time) * speed * F.u) % one)}px)`;
  return top;
}

/**
 * A strap: a tab (mark and kicker), the headline on paper, a subline on night blue. Built once
 * per value; laid out at x, with its bottom at `bottom`; `width` the headline's measure. The parts
 * wipe in one after another from `at` and shut together on `out`.
 */
export function strap(el, F, { tab, head, sub, x, bottom, width, size, lines = 2, time, at = .3, out = 0, gap = .45 }) {
  const key = `${tab}|${head}|${sub}`;
  if (el.dataset.k !== key) {
    el.innerHTML = `${tab ? `<div class="tabrow"><span class="tab">${MARK}<span></span></span></div>` : ''}<div class="head"></div>${sub ? `<div class="sub"></div>` : ''}`;
    el.className = 'strap'; el.dataset.k = key;
    if (tab) el.querySelector('.tab span').textContent = tab;
    if (sub) el.querySelector('.sub').innerHTML = markup(sub);
  }
  const headEl = el.querySelector('.head'), tabEl = el.querySelector('.tab'), subEl = el.querySelector('.sub');
  splitWords(headEl, head);                       // the words first, so the fit measures them
  headEl.style.boxSizing = 'border-box';          // and the measure includes the panel's padding
  const px = fit(headEl, head, { size, width, lines });
  // the paper hugs the longest line (a block as wide as the measure would leave a blank tail)
  const hk = `${key}|${px}|${width}`;
  if (headEl.dataset.hug !== hk) {
    headEl.style.width = `${width}px`;
    const ws = [...headEl.querySelectorAll('.word')], pr = parseFloat(getComputedStyle(headEl).paddingRight) || 0;
    const right = Math.max(0, ...ws.map(w => w.offsetLeft + w.offsetWidth)) - headEl.offsetLeft;
    headEl.dataset.hugW = String(Math.min(width, Math.ceil(right + pr + 1)));
    headEl.dataset.hug = hk;
  }
  headEl.style.width = `${headEl.dataset.hugW}px`;
  if (tabEl) { tabEl.style.fontSize = `${px * .5}px`; tabEl.parentElement.style.marginBottom = `${px * .12}px`; }
  if (subEl) { subEl.style.fontSize = `${Math.max(px * .46, 2.2 * F.u)}px`; subEl.style.maxWidth = `${width * .96}px`; subEl.style.display = 'table'; }
  el.style.width = `${width + 2 * px}px`;
  place(el, x, bottom - el.offsetHeight);
  const o = clamp01(out);
  if (tabEl) wipe(tabEl, time, at, { out: o });
  wipe(headEl, time, at + .12, { dur: .42, out: o });
  slideWords(headEl, head, time, at + .2, { gap: .03 });
  if (subEl) wipe(subEl, time, at + gap, { dur: .4, out: o });
  return { el, px, head: headEl, tab: tabEl, sub: subEl };
}

/** The source line, bottom right above the ticker (or wherever placed). */
export function source(el, F, value, { bottom, time = 0, at = .8, out = 0, right = true } = {}) {
  text(el, value); el.className = 'src';
  el.style.fontSize = `${pick(F, { wide: 1.45, tall: 1.9, square: 1.75 }) * F.u}px`;
  place(el, right ? F.W - F.mx - el.offsetWidth : F.mx, bottom - el.offsetHeight);
  el.style.opacity = clamp01((time - at) / .3) * (1 - clamp01(out * 2));
  return el;
}

// ---------------------------------------------------------------- the sting

/**
 * The channel's wipe on a canvas: a blue field with a slanted edge, a paper line and a signal line
 * leading it, the mark and name in the middle while it covers. p 0 → .5 covers from the left,
 * .5 → 1 uncovers to the right (0 and 1: nothing drawn). Not a flash: the field is dark blue.
 */
export function sting(g, W, H, p, { name = CHANNEL } = {}) {
  if (p <= 0 || p >= 1) return 0;
  const s = H * .32, cover = p <= .5, k = cover ? ease.inOutCubic(p / .5) : ease.inOutCubic((p - .5) / .5);
  const edge = mix(-s - W * .06, W + s * .5 + W * .06, k);
  const poly = (x0, x1, col) => {
    g.fillStyle = col; g.beginPath();
    g.moveTo(x0 + s / 2, 0); g.lineTo(x1 + s / 2, 0); g.lineTo(x1 - s / 2, H); g.lineTo(x0 - s / 2, H); g.closePath(); g.fill();
  };
  const u = Math.min(W, H) / 100;
  if (cover) {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, BRAND.deep); gr.addColorStop(1, '#1d26a8');
    poly(-W - s, edge, gr);
    poly(edge, edge + 1.6 * u, BRAND.blue); poly(edge + 1.6 * u, edge + 2.3 * u, BRAND.paper); poly(edge + 3.1 * u, edge + 3.6 * u, BRAND.signal);
  } else {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, BRAND.deep); gr.addColorStop(1, '#1d26a8');
    poly(edge, W + s * 2, gr);
    poly(edge - 1.6 * u, edge, BRAND.blue); poly(edge - 2.3 * u, edge - 1.6 * u, BRAND.paper); poly(edge - 3.6 * u, edge - 3.1 * u, BRAND.signal);
  }
  // the mark and name, where the field covers the centre
  const c = cover ? clamp01((edge - W / 2) / (W * .1)) : clamp01((W / 2 - edge) / (W * .1));
  if (c > 0) {
    g.save(); g.globalAlpha = c;
    const m = 7 * u, fs = 7.4 * u;
    g.font = `900 ${fs}px Archivo`; if ('fontStretch' in g) g.fontStretch = 'ultra-expanded';
    const tw = g.measureText(name.toUpperCase()).width, x0 = W / 2 - (m * 1.1 + 2.2 * u + tw) / 2, y0 = H / 2 - m * .55;
    g.fillStyle = BRAND.paper; g.fillRect(x0, y0, m * .55, m * 1.1);
    g.fillStyle = BRAND.signal; g.fillRect(x0 + m * .55, y0, m * .55, m * 1.1);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.fillText(name.toUpperCase(), x0 + m * 1.1 + 2.2 * u, H / 2 + .2 * u);
    g.restore(); if ('fontStretch' in g) g.fontStretch = 'normal';
  }
  return 1;
}

// ---------------------------------------------------------------- the LED wall

const WALL_W = 2048, WALL_H = 456;
/** The window on the wall where the picture shows (fraction of its width). */
export const WALL_PIC = [.5 - .222, .5 + .222];

/**
 * Paints the studio wall's graphics into a canvas (2048 × 456, the arc unrolled): the channel's
 * blue on the sides with slow light lines and the mark, and in the middle either the channel's
 * name large (mode 'brand') or a window for the picture with a headline band (mode 'story').
 */
export function paintWall(c, { mode = 'brand', name = CHANNEL, line = '', tab = '', head = '', time = 0, p = 1 } = {}) {
  if (c.width !== WALL_W) { c.width = WALL_W; c.height = WALL_H; }
  const g = c.getContext('2d'), W = WALL_W, H = WALL_H;
  g.clearRect(0, 0, W, H);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1360'); bg.addColorStop(1, '#070a33');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // light lines drifting along the wall
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const y = (hash(i, 1) * .9 + .05) * H, sp = 40 + hash(i, 2) * 90, len = 120 + hash(i, 3) * 380;
    const x = ((hash(i, 4) * W + time * sp) % (W + len)) - len;
    const gr = g.createLinearGradient(x, 0, x + len, 0); gr.addColorStop(0, 'rgba(70,90,255,0)'); gr.addColorStop(1, `rgba(120,140,255,${.25 + .35 * hash(i, 5)})`);
    g.fillStyle = gr; g.fillRect(x, y, len, 2 + hash(i, 6) * 2);
  }
  g.restore();
  // big outline marks on the sides
  g.strokeStyle = 'rgba(140,155,255,.22)'; g.lineWidth = 3;
  for (const cx of [W * .1, W * .9]) { const m = H * .5; g.strokeRect(cx - m, H * .25, m, m); g.strokeRect(cx, H * .25, m, m); }
  g.fillStyle = 'rgba(255,255,255,.08)';
  for (let i = 0; i < 40; i++) g.fillRect(W * .02 + i * W * .024, H * .92, W * .012, 3);
  const [a, b] = WALL_PIC, x0 = a * W, x1 = b * W, cw = x1 - x0;
  if (mode === 'story') {
    g.clearRect(x0, 0, cw, H);
    g.fillStyle = BRAND.blue; g.fillRect(x0 - 10, 0, 10, H); g.fillRect(x1, 0, 10, H);
    if (head) {
      const bh = H * .2, by = H - bh - H * .06, k = ease.outCubic(clamp01(p));
      g.fillStyle = BRAND.paper; g.fillRect(x0 + cw * .05, by, (cw * .9) * k, bh);
      g.save(); g.beginPath(); g.rect(x0 + cw * .05, by, cw * .9 * k, bh); g.clip();
      g.fillStyle = BRAND.ink || '#0b1020'; g.font = `800 ${bh * .52}px Archivo`; if ('fontStretch' in g) g.fontStretch = 'semi-condensed';
      g.textBaseline = 'middle'; g.fillStyle = '#0b1020'; g.fillText(plain(head), x0 + cw * .08, by + bh * .53, cw * .84);
      g.restore();
      if (tab) {
        g.font = `800 ${bh * .36}px Archivo`; if ('fontStretch' in g) g.fontStretch = 'condensed';
        const tw = g.measureText(tab.toUpperCase()).width + bh * .9;
        g.fillStyle = BRAND.blue; g.fillRect(x0 + cw * .05, by - bh * .62, tw * k, bh * .6);
        g.save(); g.beginPath(); g.rect(x0 + cw * .05, by - bh * .62, tw * k, bh * .6); g.clip();
        g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(tab.toUpperCase(), x0 + cw * .05 + bh * .45, by - bh * .32);
        g.restore();
      }
      if ('fontStretch' in g) g.fontStretch = 'normal';
    }
  } else {
    const k = ease.outCubic(clamp01(p));
    const m = H * .3, fs = H * .3;
    g.font = `900 ${fs}px Archivo`; if ('fontStretch' in g) g.fontStretch = 'ultra-expanded';
    const label = name.toUpperCase(), tw = g.measureText(label).width, tot = m * 1.1 + H * .08 + tw, sx = W / 2 - tot / 2, sy = H * .42 - m * .55;
    g.fillStyle = BRAND.paper; g.fillRect(sx + (1 - k) * -m, sy, m * .55, m * 1.1);
    g.fillStyle = BRAND.signal; g.fillRect(sx + m * .55 + (1 - k) * m, sy, m * .55, m * 1.1);
    g.save(); g.beginPath(); g.rect(sx + m * 1.1 + H * .04, 0, (tw + H * .08) * clamp01(k * 1.2 - .2), H); g.clip();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(label, sx + m * 1.1 + H * .08, H * .42 + H * .01);
    g.restore();
    if (line) {
      g.font = `600 ${H * .085}px Archivo`; if ('fontStretch' in g) g.fontStretch = 'semi-condensed';
      g.fillStyle = `rgba(200,208,255,${clamp01(k * 1.5 - .5)})`; g.textAlign = 'center';
      g.fillText(line.toUpperCase().split('').join(String.fromCharCode(8202)), W / 2, H * .78); g.textAlign = 'left';
    }
    if ('fontStretch' in g) g.fontStretch = 'normal';
  }
  return c;
}

/** Light-up of the studio's groups (wall lines, fins, desk, rings, ceiling) from 0 to 1. */
export const lightsOn = (time, at = 0) => [1, ...[0, .12, .3, .45, .2].map(d => ease.outCubic(clamp01((time - at - d) / .5)))];

/** A soft studio behind full-frame graphics: the side camera, out of focus and darkened. */
export function backdrop(film, g, W, H, time, wallC, { line = '', name = CHANNEL, blur = 1.1, dim = .55 } = {}) {
  paintWall(wallC, { mode: 'brand', name, line, time });
  film.draw(g, W, H, { set: 'studio', cam: shotOf('studio', W, H, time, { shot: 'side' }), time, wall: { canvas: wallC }, filter: `blur(${(blur * Math.min(W, H) / 100).toFixed(1)}px)`, bloom: .4 });
  g.fillStyle = `rgba(5,8,22,${dim})`; g.fillRect(0, 0, W, H);
}

/** "Name: 1,0921 +0,21" → {name, value, change}. */
export function quote(s) {
  const m = String(s).match(/^([^:]+):\s*(.*?)\s+([+−-]?\d[\d.,]*)\s*%?$/);
  if (!m) return { name: s, value: '', change: NaN };
  return { name: m[1].trim(), value: m[2].trim(), change: numOf(m[3]) };
}
/** A signed change with a real minus and a comma: +1,84 %. */
export const signed = (v, d = 2, unit = ' %') => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${num(Math.abs(v), d)}${unit}`;
