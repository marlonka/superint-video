// The investigation's desk: the layout per format, the words, and everything drawn over the
// footage on the 2D canvas (frames that draw themselves on, source tags, the burned-in clocks of
// the devices, annotation brackets, rings drawn by hand, marks, rulers, the dot grid of the desk).
// One discipline runs through it: a source keeps its colour on every panel, tag, wedge and track;
// red (--find) is only the finding. Every function is a pure function of its arguments.
import { fontFamily } from '/runtime/scene.js';
import { clamp01, between, ease, splitWords, fitText } from './kit.js';

export const C = {
  desk: '#0a0c0f', panel: '#12151a', panel2: '#191d23', rule: '#2b3139', ink: '#eceef0',
  mute: '#8e97a2', faint: '#4d5560', find: '#ff4438',
};
/** The main face for words drawn on the canvas: the film's font when one is chosen, else Chivo. */
export const font = () => fontFamily("'Chivo', system-ui, sans-serif");
export const MONO = "'Chivo Mono', ui-monospace, monospace";

// ---------------------------------------------------------------- layout

/**
 * wide / tall / square, the vmin unit u (px), the frame and its margins: 6.67 vmin at the sides
 * of 16:9 (72 px), 5.56 vmin elsewhere (60 px); the header line sits at my, the content below
 * `top`.
 */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100;
  const wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  const mx = Math.round((wide ? 6.67 : 5.56) * u), my = Math.round(5.56 * u);
  return { W, H, u, wide, tall, square, mx, my, top: Math.round(my + 6.2 * u), bottom: H - my };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The exit (0..1) of a block whose `out` prop is set: 0 until then. */
export const exitOf = (props, time, dur = .55) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

/** n cells of aspect `asp` in rect [x, y, w, h], as large as they fit with `gap`: their rects. */
export function wall(n, [x, y, w, h], gap, asp = 16 / 9, cols = 0) {
  let best = null;
  for (let c = 1; c <= n; c++) {
    if (cols && c !== cols) continue;
    const r = Math.ceil(n / c);
    const cw = Math.min((w - gap * (c - 1)) / c, ((h - gap * (r - 1)) / r) * asp);
    if (!best || cw > best.cw) best = { c, r, cw };
  }
  const { c, r, cw } = best, ch = cw / asp;
  const tw = c * cw + (c - 1) * gap, th = r * ch + (r - 1) * gap;
  const ox = x + (w - tw) / 2, oy = y + (h - th) / 2;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / c), inRow = Math.min(c, n - row * c), rowOff = (tw - (inRow * cw + (inRow - 1) * gap)) / 2;
    return [Math.round(ox + rowOff + (i % c) * (cw + gap)), Math.round(oy + row * (ch + gap)), Math.round(cw), Math.round(ch)];
  });
}

// ---------------------------------------------------------------- words (HTML)

/** Sets an element's text once per distinct value. */
export function text(el, value) {
  const v = String(value ?? '');
  if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; }
}

/**
 * A headline in `el`, fitted to `width` px and `lines`, its words rising into place `gap` apart
 * from `at` (no bounce: this is evidence); `out` (0..1) lifts them away. Returns the words.
 */
export function headline(el, value, { time, at = 0, gap = .045, size, min, width, lines = 3, out = 0 }) {
  const words = splitWords(el, value);
  const k = `${value}|${width}|${size}|${lines}`;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`;
    fitText(el, { max: size, min: min ?? size * .55, width, lines });
    el.dataset.fit = k;
  }
  words.forEach((w, i) => {
    const p = between(time, at + i * gap, at + i * gap + .5, ease.outCubic);
    const q = between(out, i / Math.max(1, words.length) * .4, i / Math.max(1, words.length) * .4 + .6, ease.inCubic);
    w.style.opacity = clamp01(p) * (1 - q);
    w.style.transform = `translateY(${(1 - p) * .28 - q * .2}em)`;
  });
  return words;
}

/** Fades an element up from `at` (and away on `out`). */
export function fade(el, time, at, { dur = .45, out = 0, rise = .35 } = {}) {
  const p = between(time, at, at + dur, ease.outCubic);
  el.style.opacity = clamp01(p) * (1 - out);
  el.style.transform = `translateY(${(1 - p) * rise - out * .2}em)`;
  return p;
}

/** Places an element (px), with an optional font size in px. */
export function place(el, x, y, size, o = {}) {
  el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
  if (size) el.style.fontSize = `${size}px`;
  if (o.width) el.style.width = `${Math.round(o.width)}px`;
  if (o.align === 'right') { el.style.left = 'auto'; el.style.right = `${Math.round(o.right)}px`; el.style.textAlign = 'right'; }
}

/** German number with a decimal comma. */
export const num = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
/** A signed seconds value: "−2,6 s", "+1,4 s", "±0,0 s". */
export const signed = (v, d = 1) => (Math.abs(v) < .5 * 10 ** -d ? '±' : v > 0 ? '+' : '−') + num(Math.abs(v), d) + ' s';

/** An actor box from an element. */
export function actor(id, el) {
  const b = el.getBoundingClientRect();
  return { id, x: b.left, y: b.top, w: b.width, h: b.height };
}
export const boxActor = (id, r) => r && { id, x: r[0], y: r[1], w: r[2], h: r[3] };

/** Numbers from a list like "-38, -37; -12" (decimal commas allowed when followed by a digit). */
export function numbers(value) {
  return String(value ?? '').replace(/(\d),(\d)/g, '$1.$2').split(/[;,\s]+/).map(parseFloat).filter(Number.isFinite);
}

// ---------------------------------------------------------------- ink (the 2D canvas)

const TAU = Math.PI * 2;
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
};
export { hexA };

/** The 2D canvas over the footage. */
export class Ink {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); }

  /** Clears the canvas for a frame of W × H. */
  begin(W, H) {
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    this.W = W; this.H = H;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.lineCap = 'butt'; g.lineJoin = 'miter'; g.globalAlpha = 1;
    return g;
  }

  /** The desk: a survey grid of small crosses every 8 vmin, left out under the panels (holes). */
  grid(F, holes = [], a = 1) {
    if (a <= 0) return;
    const g = this.g, s = F.u * 8, k = F.u * .32;
    g.save();
    g.beginPath(); g.rect(0, 0, this.W, this.H);
    for (const r of holes) if (r) g.rect(r[0] - 2, r[1] - 2, r[2] + 4, r[3] + 4);
    g.clip('evenodd');
    g.strokeStyle = `rgba(255,255,255,${.075 * a})`; g.lineWidth = 1;
    g.beginPath();
    const x0 = F.mx % s, y0 = F.my % s;
    for (let y = y0; y < this.H; y += s) for (let x = x0; x < this.W; x += s) {
      const X = Math.round(x) + .5, Y = Math.round(y) + .5;
      g.moveTo(X - k, Y); g.lineTo(X + k, Y); g.moveTo(X, Y - k); g.lineTo(X, Y + k);
    }
    g.stroke();
    g.restore();
  }

  /** A hairline from (x0, y) to (x1, y), drawn on from the left by p. */
  hline(x0, x1, y, p, col = C.rule, w = 1) {
    if (p <= 0) return;
    const g = this.g; g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x0, Math.round(y) + .5); g.lineTo(x0 + (x1 - x0) * clamp01(p), Math.round(y) + .5); g.stroke();
  }

  /**
   * A panel's frame: a hairline in the source's colour that runs round from the top left corner
   * (p 0..1), then corner ticks. `fill` paints the panel first (the plan, the timeline).
   */
  frame(r, col, p, { u = 10, w = 1, fill = null, ticks = true, a = 1 } = {}) {
    if (p <= 0) return;
    const g = this.g, [x, y, ww, hh] = r.map(Math.round);
    g.save(); g.globalAlpha = a;
    if (fill) { g.fillStyle = fill; g.globalAlpha = a * clamp01(p * 2.5); g.fillRect(x, y, ww, hh); g.globalAlpha = a; }
    const per = 2 * (ww + hh), L = per * ease.inOutCubic(clamp01(p * 1.25));
    g.strokeStyle = hexA(col, .55); g.lineWidth = w;
    g.setLineDash([L, per + 1]);
    g.beginPath(); g.moveTo(x - .5, y - .5); g.lineTo(x + ww + .5, y - .5); g.lineTo(x + ww + .5, y + hh + .5); g.lineTo(x - .5, y + hh + .5); g.closePath(); g.stroke();
    g.setLineDash([]);
    if (ticks) {
      const k = clamp01((p - .55) / .45), t = u * 1.3 * ease.outCubic(k), o = 2.5;
      if (k > 0) {
        g.strokeStyle = col; g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x - o, y - o + t); g.lineTo(x - o, y - o); g.lineTo(x - o + t, y - o);
        g.moveTo(x + ww + o - t, y - o); g.lineTo(x + ww + o, y - o); g.lineTo(x + ww + o, y - o + t);
        g.moveTo(x + ww + o, y + hh + o - t); g.lineTo(x + ww + o, y + hh + o); g.lineTo(x + ww + o - t, y + hh + o);
        g.moveTo(x - o + t, y + hh + o); g.lineTo(x - o, y + hh + o); g.lineTo(x - o, y + hh + o - t);
        g.stroke();
      }
    }
    g.restore();
  }

  /**
   * A source tag at (x, y) (its top left): a chip in the source's colour with the letter, the
   * name in ink, " · place" muted. size in px. The chip lands first, the words type on (p).
   * Returns its width. align 'right' puts its right edge at x.
   */
  tag(x, y, src, size, p, { place = true, align = 'left', a = 1 } = {}) {
    if (p <= 0) return 0;
    const g = this.g, chip = Math.round(size * 1.5);
    const name = src.name || '', where = place && src.place ? ` · ${src.place}` : '';
    g.save(); g.globalAlpha = a;
    g.font = `500 ${size}px ${MONO}`;
    const wName = g.measureText(name).width, wWhere = g.measureText(where).width;
    const total = chip + size * .6 + wName + wWhere;
    const X = align === 'right' ? x - total : x;
    const k = ease.outCubic(clamp01(p * 3));
    g.fillStyle = src.color;
    g.fillRect(Math.round(X), Math.round(y + chip * (1 - k) * .5), chip, Math.round(chip * k));
    if (k > .6) {
      g.fillStyle = C.desk; g.font = `700 ${Math.round(size * 1.02)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(src.id, X + chip / 2, y + chip / 2 + size * .04);
    }
    // the words type on, a character at a time
    const all = name + where, n = Math.floor(all.length * clamp01((p - .15) / .85) + 1e-6);
    if (n > 0) {
      g.font = `500 ${size}px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      const s1 = all.slice(0, Math.min(n, name.length)), s2 = n > name.length ? all.slice(name.length, n) : '';
      const tx = X + chip + size * .6, ty = y + chip / 2 + size * .04;
      g.fillStyle = C.ink; g.fillText(s1, tx, ty);
      if (s2) { g.fillStyle = C.mute; g.fillText(s2, tx + wName, ty); }
    }
    g.restore();
    return total;
  }

  /**
   * What the device burns into its own picture: its clock (the clock as the device has it, its
   * error included) and, for the dashcam, the speed. Drawn inside the view's rect `r`.
   */
  osd(r, src, ownClock, { speed = null, a = 1, frame = null } = {}) {
    if (a <= 0 || src.kind === 'phone' || src.kind === 'model') return;
    const g = this.g, [x, y, w, h] = r, s = Math.max(10, Math.round(Math.min(h, w * .5625) * (src.kind === 'cctv' ? .052 : .045)));
    g.save(); g.globalAlpha = a;
    g.font = `700 ${s}px ${MONO}`; g.textBaseline = 'alphabetic';
    const put = (t, X, Y, align = 'left') => {
      g.textAlign = align;
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(t, X + Math.max(1, s * .08), Y + Math.max(1, s * .08));
      g.fillStyle = 'rgba(242,242,236,.92)'; g.fillText(t, X, Y);
    };
    const m = s * .9;
    if (src.kind === 'cctv') { put(`CAM ${frame ?? '02'}`, x + m, y + m + s * .7); put(ownClock, x + m, y + h - m * .9); }
    else if (src.kind === 'dash') { put(ownClock + (speed != null ? `   ${String(Math.round(speed)).padStart(2, ' ')} KM/H` : ''), x + w / 2, y + h - m * 1.1, 'center'); }
    else if (src.kind === 'door') { put(ownClock, x + w - m * 2.4, y + m * 2.1 + s * .7, 'right'); }
    else if (src.kind === 'drone') { put(ownClock, x + m, y + h - m * .9); put('ALT 46 M', x + w - m, y + h - m * .9, 'right'); }
    g.restore();
  }

  /**
   * An annotation bracket round box [x, y, w, h]: four corners that close in from a wider box
   * (p 0..1) and then hold it. Returns the box it drew (padded).
   */
  bracket(b, col, p, { u = 10, pad = .7, w = 2.5, a = 1 } = {}) {
    if (!b || p <= 0) return null;
    const g = this.g, k = ease.outCubic(clamp01(p));
    const P = pad * u, x = b[0] - P, y = b[1] - P, ww = b[2] + 2 * P, hh = b[3] + 2 * P;
    const grow = (1 - k) * Math.max(ww, hh) * .45;
    const X0 = x - grow, Y0 = y - grow, X1 = x + ww + grow, Y1 = y + hh + grow;
    const L = Math.min(Math.min(ww, hh) * .32, u * 2.2);
    g.save(); g.globalAlpha = a * clamp01(p * 2);
    // a dark halo under the line keeps it readable on bright footage
    for (const [c, lw] of [['rgba(0,0,0,.45)', w + 2.5], [col, w]]) {
      g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'square';
      g.beginPath();
      g.moveTo(X0, Y0 + L); g.lineTo(X0, Y0); g.lineTo(X0 + L, Y0);
      g.moveTo(X1 - L, Y0); g.lineTo(X1, Y0); g.lineTo(X1, Y0 + L);
      g.moveTo(X1, Y1 - L); g.lineTo(X1, Y1); g.lineTo(X1 - L, Y1);
      g.moveTo(X0 + L, Y1); g.lineTo(X0, Y1); g.lineTo(X0, Y1 - L);
      g.stroke();
    }
    g.restore();
    return [x, y, ww, hh];
  }

  /**
   * A ring drawn by hand round (x, y): a little out of round, it starts at the upper left and
   * overshoots its start by a sixth (p 0..1), with a soft dark halo. ry for an ellipse.
   */
  ring(x, y, r, p, col = C.find, { u = 10, w = .34, seed = 1, ry = null, a = 1 } = {}) {
    if (p <= 0) return;
    const g = this.g, k = ease.inOutCubic(clamp01(p)), start = -2.2, sweep = TAU * 1.16 * k;
    const R = a0 => r * (1 + .045 * Math.sin(a0 * 2 + seed * 1.7) + .025 * Math.sin(a0 * 3 + seed * 4.1)) * (1 + .05 * (a0 - start) / TAU);
    const ky = (ry ?? r) / r;
    g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [c, lw] of [['rgba(0,0,0,.4)', w * u + 3], [col, w * u]]) {
      g.strokeStyle = c; g.lineWidth = lw;
      g.beginPath();
      const n = Math.max(8, Math.ceil(sweep / .06));
      for (let i = 0; i <= n; i++) {
        const a0 = start + sweep * i / n, rr = R(a0);
        const px = x + Math.cos(a0) * rr, py = y + Math.sin(a0) * rr * ky;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
    }
    g.restore();
  }

  /** A crosshair at (x, y): four ticks round a gap, drawn on by p. */
  cross(x, y, s, p, col = C.find, w = 2) {
    if (p <= 0) return;
    const g = this.g, k = ease.outCubic(clamp01(p)), gap = s * .35, L = s * k;
    g.save(); g.strokeStyle = col; g.lineWidth = w;
    g.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * gap, y + dy * gap); g.lineTo(x + dx * (gap + L), y + dy * (gap + L)); }
    g.stroke(); g.restore();
  }

  /**
   * The mark of the finding in a frame: a vertical red line through the view at x (a bearing),
   * dashed below the head, drawn down from the top (p).
   */
  vmark(x, y0, y1, p, { col = C.find, u = 10, a = 1 } = {}) {
    if (p <= 0) return;
    const g = this.g, k = ease.outCubic(clamp01(p)), X = Math.round(x) + .5;
    g.save(); g.globalAlpha = a;
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 4; g.beginPath(); g.moveTo(X, y0); g.lineTo(X, y0 + (y1 - y0) * k); g.stroke();
    g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([u * .7, u * .45]);
    g.beginPath(); g.moveTo(X, y0); g.lineTo(X, y0 + (y1 - y0) * k); g.stroke(); g.setLineDash([]);
    // a small head at the top
    g.fillStyle = col; const s = u * .55;
    g.beginPath(); g.moveTo(X - s, y0); g.lineTo(X + s, y0); g.lineTo(X, y0 + s * 1.2); g.closePath(); g.fill();
    g.restore();
  }

  /** A line from a to b, drawn on by p; dash [on, off] optional. */
  line(a, b, p, col, { w = 2, dash = null, alpha = 1, halo = false } = {}) {
    if (p <= 0) return;
    const g = this.g, k = clamp01(p), e = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    g.save(); g.globalAlpha = alpha; g.lineCap = 'round';
    if (halo) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); g.stroke(); }
    g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash(dash);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); g.stroke();
    g.restore();
    return e;
  }

  /** Text in the canvas: mono by default, size px, align, colour, alpha. Returns its width. */
  label(t, x, y, size, { col = C.mute, face = MONO, weight = 500, align = 'left', base = 'alphabetic', a = 1, spacing = 0 } = {}) {
    if (a <= 0 || !t) return 0;
    const g = this.g; g.save(); g.globalAlpha = a;
    g.font = `${weight} ${size}px ${face === 'main' ? font() : face}`; g.textAlign = align; g.textBaseline = base; g.fillStyle = col;
    if (spacing) g.letterSpacing = `${spacing}px`;
    g.fillText(t, x, y);
    const w = g.measureText(t).width;
    g.restore();
    return w;
  }

  /** A filled chip with text (a label on the footage): dark ground, a coloured edge. */
  chip(t, x, y, size, { col = C.ink, edge = C.find, a = 1, align = 'left', weight = 600, face = null } = {}) {
    if (a <= 0 || !t) return null;
    const g = this.g; g.save(); g.globalAlpha = a;
    g.font = `${weight} ${size}px ${face || font()}`;
    const w = g.measureText(t).width, ph = size * .45, pv = size * .32;
    const X = align === 'right' ? x - w - ph * 2 - 3 : align === 'center' ? x - (w + ph * 2 + 3) / 2 : x;
    g.fillStyle = 'rgba(10,12,15,.86)'; g.fillRect(X, y, w + ph * 2 + 3, size + pv * 2);
    g.fillStyle = edge; g.fillRect(X, y, 3, size + pv * 2);
    g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(t, X + 3 + ph, y + pv + size * .56);
    g.restore();
    return [X, y, w + ph * 2 + 3, size + pv * 2];
  }

  /**
   * A time ruler from x0 to x1 at y for seconds t0..t1: a tick a second, a label every `every`
   * seconds (fmt(t) gives its text), drawn on by p.
   */
  ruler(x0, x1, y, t0, t1, p, { u = 10, every = 1, minor = .5, fmt = t => String(t), col = C.mute, size = 14, mark = null } = {}) {
    if (p <= 0) return;
    const g = this.g, X = t => x0 + (t - t0) / (t1 - t0) * (x1 - x0);
    const reach = x0 + (x1 - x0) * ease.outCubic(clamp01(p));
    g.save();
    g.strokeStyle = C.rule; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0, Math.round(y) + .5); g.lineTo(reach, Math.round(y) + .5); g.stroke();
    g.font = `500 ${size}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'top';
    let lastRight = -1e9;
    for (let t = Math.ceil(t0 / minor) * minor; t <= t1 + 1e-6; t += minor) {
      const x = Math.round(X(t)) + .5; if (x > reach) break;
      const major = Math.abs(t / every - Math.round(t / every)) < 1e-6;
      g.strokeStyle = major ? C.faint : C.rule;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (major ? u * .9 : u * .5)); g.stroke();
      if (major) {
        // a label keeps inside the ruler's ends
        const s = fmt(Math.round(t * 1000) / 1000), w = g.measureText(s).width;
        const lx = Math.min(Math.max(x, x0 + w / 2), x1 - w / 2);
        // the marked moment's label (`mark`, a time) in red
        const hot = mark != null && Math.abs(t - mark) < 1e-6;
        if (lx - w / 2 > lastRight + size * .8) {
          g.fillStyle = hot ? C.find : col; if (hot) g.font = `700 ${size}px ${MONO}`;
          g.fillText(s, lx, y + u * 1.25); lastRight = lx + w / 2;
          if (hot) g.font = `500 ${size}px ${MONO}`;
        }
      }
    }
    g.restore();
  }

  /** Paints the desk's colour over a rect (to hide what lies under it on the GL canvas). */
  cover(r, a = 1) { if (r && a > 0) { const g = this.g; g.save(); g.globalAlpha = a; g.fillStyle = C.desk; g.fillRect(r[0], r[1], r[2], r[3]); g.restore(); } }
}

// ---------------------------------------------------------------- the header every block shares

/**
 * The header: the kicker at the top left, the shared clock (the one time all sources were set
 * to) at the top right, a hairline under both that draws on from the left. els: {kicker, clock}
 * elements; clockNow: the clock's text; label: the word before it.
 */
export function header(ink, F, els, { time, out = 0, kicker = '', clockNow, label = 'Synchronzeit', at = 0 }) {
  const size = (F.wide ? 1.62 : 1.95) * F.u;
  text(els.kicker, kicker);
  place(els.kicker, F.mx, F.my, size);
  fade(els.kicker, time, at + .1, { out });
  const html = `<span>${label}</span>${clockNow}`;
  if (els.clock.dataset.h !== html) { els.clock.innerHTML = html; els.clock.dataset.h = html; }
  els.clock.style.fontSize = `${size}px`;
  els.clock.style.right = `${F.mx}px`; els.clock.style.left = 'auto'; els.clock.style.top = `${F.my}px`;
  fade(els.clock, time, at + .2, { out });
  ink.hline(F.mx, F.W - F.mx, F.my + size * 2, between(time, at, at + .8, ease.inOutCubic) * (1 - out));
  return F.my + size * 2;
}
