// The captions that carry the story: one page of words at a time, each word coming up as it is
// spoken (from the times in words.json, or paced at the voice's speed), the key words under a bar
// of lime that wipes in with them and turns them ink. Pages break at sentence ends and never hold
// more than a few lines; the words keep their places while they arrive. Also the frame (safe
// band, margins), the small parts every block shares (tag, symbol label, source line, scrim) and
// German numbers. Pure functions of time.
import { clamp01, ease } from './kit.js';

export const PAL = { ground: '#0b0d12', ink: '#ffffff', mark: '#d7ff3a', markInk: '#0b0d12', down: '#ff5a47', dim: 'rgba(255,255,255,.74)', faint: 'rgba(255,255,255,.36)', line: 'rgba(255,255,255,.22)' };

/**
 * wide / tall / square, the vmin unit u (px), side margin mx, and the band words stay in: clear of
 * the top `top` and the bottom `bottom` pixels, where a phone's player puts its own controls.
 */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100, wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  return { W, H, u, wide, tall, square, mx: Math.round((wide ? 4.6 : 6.4) * u), top: Math.round(tall ? H * .1 : H * .075), bottom: Math.round(tall ? H * .155 : H * .085) };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);
/** The exit (0..1) of a block whose `out` prop is set. */
export const exitOf = (props, time, dur = .35) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

export function canvases(W, H, ...cs) {
  return cs.map(c => {
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    return g;
  });
}
export function text(el, value) { const v = String(value ?? ''); if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; } }
export function html(el, value) { if (el.dataset.h !== value) { el.innerHTML = value; el.dataset.h = value; } }
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const plain = s => String(s ?? '').replace(/\*/g, '');
export function place(el, x, y, size) { el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; if (size) el.style.fontSize = `${size}px`; }
export function actor(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
export const boxActor = (id, r) => ({ id, x: r.x, y: r.y, w: Math.max(0, r.w), h: Math.max(0, r.h) });
export const list = value => String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);
/** German number with a real minus. */
export const num = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
export const numOf = s => parseFloat(String(s ?? '').trim().replace(/\s/g, '').replace('−', '-').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
export const decimalsOf = s => { const m = String(s ?? '').match(/,(\d+)/); return m ? m[1].length : 0; };

// ---------------------------------------------------------------- words and when they are said

/** The units of a caption: words, and *marked phrases* kept whole (with glued punctuation). */
export function unitsOf(value) {
  const out = [], re = /\*([^*]+)\*(\S*)|(\S+)/g, s = String(value ?? '');
  let m;
  while ((m = re.exec(s))) {
    if (m[1] !== undefined) out.push({ text: m[1].trim() + (m[2] || ''), tail: '', mark: true });   // punctuation goes under the marker
    else out.push({ text: m[3], tail: '', mark: false });
  }
  return out;
}
const wordsIn = u => u.text.split(/\s+/).filter(Boolean);

/**
 * Start and end (clip seconds) of every unit: `times` gives one start per spoken word, in order
 * (copied from audio/words.json, minus the clip's start); words without a time follow at `cps`
 * letters a second from the last known one, the first from `at`.
 */
export function timesOf(units, times, at = .3, cps = 15) {
  const given = String(times ?? '').trim() ? String(times).trim().split(/[\s;|]+/).map(v => parseFloat(v.replace(',', '.'))) : [];
  let k = 0, clock = at;
  return units.map(u => {
    const ws = wordsIn(u), starts = ws.map(w => {
      const s = Number.isFinite(given[k]) ? given[k] : clock; k++;
      clock = s + (w.length + 1) / cps;
      return s;
    });
    return { start: starts[0] ?? clock, end: clock };
  });
}

/** The end of the last word of a caption (when its last page is complete). */
export const spokenBy = (value, times, at, cps) => { const T = timesOf(unitsOf(value), times, at, cps); return T.length ? T[T.length - 1].end : at; };

const unitHTML = u => u.mark
  ? `<span class="w"><span class="mk"><span class="bar"></span><span class="t">${esc(u.text)}</span><span class="k" aria-hidden="true">${esc(u.text)}</span></span>${esc(u.tail)}</span>`
  : `<span class="w">${esc(u.text)}</span>`;

/**
 * A caption in an element (.cap): `layout` once per text and size, then `draw` every frame. Pages
 * break after a sentence, hold at most `lines` lines and share lines evenly; a short sentence
 * shares its page with the next one when both fit.
 */
export class Caption {
  constructor(el) { this.el = el; this.key = ''; this.pages = []; }
  layout(value, { size, width, lines = 3, align = 'center', times = '', at = .3, cps = 15, minScale = .62 }) {
    const key = [value, size, width, lines, align, times, at, cps].join('|');
    if (key === this.key) return this;
    this.key = key;
    const el = this.el, units = unitsOf(value);
    el.classList.toggle('left', align === 'left');
    el.style.width = `${Math.round(width)}px`;
    // the longest word decides the size
    let fs = size;
    el.style.fontSize = `${fs}px`;
    el.innerHTML = `<div class="pg">${units.map(unitHTML).join(' ')}</div>`;
    const widest = Math.max(1, ...[...el.querySelectorAll('.w')].map(s => s.offsetWidth));
    if (widest > width) { fs = Math.max(size * minScale, size * width / widest * .98); el.style.fontSize = `${fs}px`; }
    this.size = fs;
    // sentences, then each sentence's lines as the browser breaks them
    const sentences = [];
    let cur = [];
    units.forEach((u, i) => { cur.push(i); if (/[.!?:;]["“”»«)]*$/.test(u.text + u.tail) && i < units.length - 1) { sentences.push(cur); cur = []; } });
    if (cur.length) sentences.push(cur);
    const pages = [];
    for (const s of sentences) {
      el.innerHTML = `<div class="pg" style="text-wrap: wrap">${s.map(i => unitHTML(units[i])).join(' ')}</div>`;
      const spans = [...el.querySelectorAll('.w')], rows = [];
      let last = -1e9;
      spans.forEach((sp, j) => { if (sp.offsetTop > last + 2) { rows.push([]); last = sp.offsetTop; } rows[rows.length - 1].push(s[j]); });
      const n = Math.ceil(rows.length / lines), per = Math.ceil(rows.length / n);
      for (let p = 0; p < n; p++) pages.push({ units: rows.slice(p * per, (p + 1) * per).flat(), rows: Math.min(per, rows.length - p * per), breaks: [] });
    }
    // a one-line sentence shares a page with the next when both fit
    for (let p = 0; p < pages.length - 1; p++) {
      const A = pages[p], B = pages[p + 1];
      if (A.rows === 1 && A.rows + B.rows <= lines && !A.merged) {
        A.breaks.push(A.units.length); A.units.push(...B.units); A.rows += B.rows; A.merged = true;
        pages.splice(p + 1, 1);
      }
    }
    el.innerHTML = pages.map(P => `<div class="pg">${P.units.map((i, j) => (P.breaks.includes(j) ? '<br>' : j ? ' ' : '') + unitHTML(units[i])).join('')}</div>`).join('');
    const spans = [...el.querySelectorAll('.w')];
    this.units = units; this.pages = pages.map(P => P.units); this.pgEls = [...el.querySelectorAll('.pg')];
    this.T = timesOf(units, times, at, cps);
    this.parts = units.map((u, i) => ({ el: spans[i], bar: spans[i].querySelector('.bar'), t: spans[i].querySelector('.t'), k: spans[i].querySelector('.k'), mk: spans[i].querySelector('.mk') }));
    for (const p of this.parts) if (p.mk) { p.w = p.t.offsetWidth; p.pad = (p.mk.offsetWidth - p.w) / 2; }
    return this;
  }
  /** The page index being spoken at `time` (-1 before the first word). */
  pageAt(time) {
    let cur = -1;
    this.pages.forEach((P, k) => { if (time >= this.T[P[0]].start - .03) cur = k; });
    return cur;
  }
  /**
   * Shows the page being spoken at `time`. pop: seconds a word takes to come up. hold: page index
   * to keep (for blocks that freeze a page). Returns the page element shown, or null.
   */
  draw(time, { out = 0, pop = .13, hold = null } = {}) {
    const cur = hold ?? Math.max(0, this.pageAt(time));   // before the first word: page one, its words not yet up
    this.pgEls.forEach((p, k) => { p.style.display = k === cur ? '' : 'none'; });
    this.el.style.opacity = 1 - ease.inCubic(out);
    this.el.style.transform = out ? `translateY(${out * .35}em)` : '';
    if (!this.pages.length) return null;
    for (const i of this.pages[cur]) {
      const p = this.parts[i], T = this.T[i], e = ease.outCubic(clamp01((time - T.start) / pop));
      p.el.style.opacity = e;
      p.el.style.transform = e < 1 ? `translateY(${(1 - e) * .16}em) scale(${.93 + .07 * e})` : '';
      if (p.mk) this.wipe(p, ease.outCubic(clamp01((time - T.start - .03) / Math.max(.22, T.end - T.start - .05))));
    }
    return this.pgEls[cur];
  }
  /** The marker on unit p at progress b: the bar grows from the left and the words under it turn ink. */
  wipe(p, b) {
    p.bar.style.transform = `scaleX(${b})`;
    const f = clamp01((b * (p.w + 2 * p.pad) - p.pad) / p.w) * 100;
    p.k.style.clipPath = `inset(-30% ${100 - f}% -30% 0)`;
    p.t.style.clipPath = `inset(-30% 0 -30% ${f}%)`;
  }
  /** The marked units of the page shown, with their boxes (for blocks that move the marker on). */
  marks(cur) { return (this.pages[cur] || []).filter(i => this.units[i].mark).map(i => this.parts[i]); }
}

// ---------------------------------------------------------------- the small parts every block shares

/** The topic tag, top left: wipes on from the left at `at`, off with the exit. */
export function kicker(el, F, value, { time, at = .15, out = 0, size }) {
  text(el, String(value ?? '').toUpperCase()); el.style.display = value ? '' : 'none';
  el.style.fontSize = `${size}px`;
  const p = ease.outCubic(clamp01((time - at) / .3));
  el.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
  el.style.opacity = 1 - out;
}
/** "Symbolbild" at the top right when the picture is symbolic. */
export function symbol(el, F, value, { time, at = .3, out = 0, size }) {
  text(el, value); el.style.display = value ? '' : 'none';
  el.style.fontSize = `${size}px`;
  el.style.opacity = clamp01((time - at) / .4) * (1 - out);
}
/** The source line: says where the figures come from, and that examples are examples. */
export function source(el, value, { time, at = .6, out = 0, size }) {
  text(el, value); el.style.display = value ? '' : 'none';
  el.style.fontSize = `${size}px`;
  el.style.opacity = clamp01((time - at) / .4) * (1 - out);
}
/** A soft dark band behind words, from y0 to y1 (px), at `alpha` in its middle. */
export function scrim(el, y0, y1, alpha = .45, out = 0) {
  el.style.top = `${Math.round(y0)}px`; el.style.height = `${Math.max(0, Math.round(y1 - y0))}px`;
  el.style.background = `linear-gradient(to bottom, rgba(6,8,12,0), rgba(6,8,12,${alpha}) 28%, rgba(6,8,12,${alpha}) 72%, rgba(6,8,12,0))`;
  el.style.opacity = 1 - out * .6;
}

/**
 * Dims the picture behind a block that carries more than a caption: evenly in tall and square
 * frames, from the left in a wide one (where the words sit on the left) unless `even`.
 */
export function veil(el, F, alpha = .55, out = 0, even = !F.wide) {
  el.style.top = '0'; el.style.height = `${F.H}px`;
  el.style.background = !even
    ? `linear-gradient(to right, rgba(6,8,12,${alpha}) 0%, rgba(6,8,12,${alpha * .9}) 45%, rgba(6,8,12,${alpha * .35}) 80%, rgba(6,8,12,${alpha * .25}))`
    : `rgba(6,8,12,${alpha})`;
  el.style.opacity = 1 - out * .6;
}

/** Tag top left, picture label top right, source line bottom left: the frame round every block. */
export function chrome(F, { kick, sym, src }, props, { time, out = 0, symbolOn = true, srcAt = .6 }) {
  const u = F.u;
  if (kick) { kicker(kick, F, props.kicker, { time, out, size: pick(F, { wide: 2.2, tall: 2.9, square: 2.6 }) * u }); place(kick, F.mx, F.top); }
  if (sym) {
    symbol(sym, F, symbolOn ? props.symbol : '', { time, out, size: pick(F, { wide: 1.5, tall: 2, square: 1.8 }) * u });
    const kh = kick && props.kicker ? kick.offsetHeight : sym.offsetHeight;
    place(sym, F.W - F.mx - sym.offsetWidth, F.top + (kh - sym.offsetHeight) / 2);
  }
  if (src) { source(src, props.source, { time, at: srcAt, out, size: pick(F, { wide: 1.6, tall: 2.2, square: 2 }) * u }); place(src, F.mx, F.H - F.bottom - src.offsetHeight); }
}
/** Is this picture a photograph-like shot (then it is labelled symbolic)? */
export const isPicture = shot => shot !== 'plain' && shot !== 'map';
