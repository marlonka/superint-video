/**
 * one-bit-dither bits: the page every frame is set on, one bit a pixel.
 *
 * The frame is a grid of coarse pixels (`px` frame pixels each, 3 by default, so 640 × 360 at
 * 16:9), every one of them ink or paper and nothing between. A scene sets the grid from grey
 * pictures (`world()` for the renderer's dots, `dither()` for a grey buffer of its own, by
 * ordered Bayer or blue noise, or by error diffusion: Atkinson or Floyd–Steinberg), from type
 * (`text()`: letters set at the grid's size and cut at half their cover, never grey at the
 * edge) and from plain marks (`rect`, `frame`, `line`, `pattern`), then `present()` lays it on the
 * frame canvas in the two inks with hard square pixels.
 *
 * Coordinates are grid pixels; `u` is one vmin in grid pixels. `G.frameBox(box)` maps a grid
 * box to frame pixels for proxies and actors. Nothing here keeps state between frames.
 */
import { fontFamily } from '/runtime/scene.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
export const ramp = (t, a, b) => clamp((t - a) / ((b - a) || 1));

/** The two inks from the theme. */
export function inks() {
  const s = getComputedStyle(document.documentElement);
  const v = (n, d) => (s.getPropertyValue(n).trim() || d);
  return { paper: v('--paper', '#ece7da'), ink: v('--ink', '#141826') };
}
const rgb = hex => { const m = hex.replace('#', ''); const n = parseInt(m.length === 3 ? m.split('').map(c => c + c).join('') : m, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** The standard 8 × 8 Bayer threshold (0…63) at a cell. */
export function bayer(x, y) {
  const a = (x ^ y) & 7, b = y & 7;
  return ((a & 1) << 5) | ((b & 1) << 4) | ((a & 2) << 2) | ((b & 2) << 1) | ((a & 4) >> 1) | ((b & 4) >> 2);
}

/** A seeded hash in [0, 1). */
export function hash(...a) {
  let h = 2166136261;
  for (const v of a) { const s = String(v); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 0x9e3779b9; }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Turns a grey buffer (0 ink … 1 paper, `w` × `h`) into bits (1 paper, 0 ink) by `mode`:
 * 'bayer' and 'blue' (ordered, anchored to the buffer's own corner, so a still picture keeps its
 * dots), 'atkinson' (error diffusion that throws a quarter of the error away: open, contrasty
 * dots, as a wire photo), 'floyd' (Floyd–Steinberg, serpentine: smooth, fine grain).
 */
export function dither(grey, w, h, mode = 'atkinson', { blue = null } = {}) {
  const out = new Uint8Array(w * h);
  if (mode === 'bayer' || mode === 'blue') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = mode === 'blue' && blue ? (blue[(y & 63) * 64 + (x & 63)] + 0.5) / 256 : (bayer(x, y) + 0.5) / 64;
      out[y * w + x] = grey[y * w + x] > t ? 1 : 0;
    }
    return out;
  }
  const e = Float32Array.from(grey);
  for (let y = 0; y < h; y++) {
    const back = mode === 'floyd' && (y & 1);
    for (let k = 0; k < w; k++) {
      const x = back ? w - 1 - k : k, i = y * w + x;
      const v = e[i], b = v > 0.5 ? 1 : 0, err = v - b;
      out[i] = b;
      const put = (dx, dy, f) => { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy < h) e[yy * w + xx] += err * f; };
      if (mode === 'floyd') {
        const s = back ? -1 : 1;
        put(s, 0, 7 / 16); put(-s, 1, 3 / 16); put(0, 1, 5 / 16); put(s, 1, 1 / 16);
      } else {
        const f = 1 / 8;
        put(1, 0, f); put(2, 0, f); put(-1, 1, f); put(0, 1, f); put(1, 1, f); put(0, 2, f);
      }
    }
  }
  return out;
}

/** A grey picture from a renderer result: its tone as 0…1 floats (for error diffusion). */
export const toneOf = R => Float32Array.from(R.lum, v => v / 255);

/** The page. */
export class Bits {
  constructor(W, H, { px = 3 } = {}) {
    this.W = W; this.H = H; this.px = px;
    const w = this.w = Math.round(W / px), h = this.h = Math.round(H / px);
    this.u = Math.min(w, h) / 100;
    this.F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
    this.v = new Uint8Array(w * h).fill(1);
    this.small = document.createElement('canvas');
    this.small.width = w; this.small.height = h;
    this.sg = this.small.getContext('2d');
    this.img = this.sg.createImageData(w, h);
    this.tc = document.createElement('canvas');
    this.tc.width = w; this.tc.height = h;
    this.tg = this.tc.getContext('2d', { willReadFrequently: true });
  }

  clear(val = 1) { this.v.fill(val); return this; }
  set(x, y, val) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.v[(y | 0) * this.w + (x | 0)] = val; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.v[(y | 0) * this.w + (x | 0)] : 1; }

  /** A rectangle filled with `val` (1 paper, 0 ink, -1 inverts). */
  rect(x, y, w, h, val = 0) {
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(this.w, Math.round(x + w)), y1 = Math.min(this.h, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) {
      const r = yy * this.w;
      if (val < 0) for (let xx = x0; xx < x1; xx++) this.v[r + xx] ^= 1;
      else this.v.fill(val, r + x0, r + x1);
    }
    return this;
  }
  /** An outline `t` pixels thick. */
  frame(x, y, w, h, val = 0, t = 1) {
    this.rect(x, y, w, t, val); this.rect(x, y + h - t, w, t, val);
    this.rect(x, y + t, t, h - 2 * t, val); this.rect(x + w - t, y + t, t, h - 2 * t, val);
    return this;
  }
  /** A straight line `t` pixels thick (Bresenham with a square nib). */
  line(x0, y0, x1, y1, val = 0, t = 1, { dash = 0 } = {}) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    const o = Math.floor((t - 1) / 2);
    for (;;) {
      if (!dash || Math.floor(n / dash) % 2 === 0) this.rect(x0 - o, y0 - o, t, t, val);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      n++;
    }
    return this;
  }
  /** A tone as an ordered pattern: `level` 0 (paper) … 1 (ink), anchored to the page. */
  pattern(x, y, w, h, level, { mode = 'bayer', blue = null } = {}) {
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(this.w, Math.round(x + w)), y1 = Math.min(this.h, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const t = mode === 'blue' && blue ? (blue[(yy & 63) * 64 + (xx & 63)] + 0.5) / 256 : (bayer(xx, yy) + 0.5) / 64;
      this.v[yy * this.w + xx] = (1 - level) > t ? 1 : 0;
    }
    return this;
  }
  /** Inverts a box: ink becomes paper and paper ink. */
  invert(x, y, w, h) { return this.rect(x, y, w, h, -1); }

  /**
   * Lays a renderer result at (x, y): paper where the tone beats the pixel's threshold, ink
   * elsewhere, then the outlines. `rows` shows only the first rows (a scan), `clip` a box.
   */
  world(R, x = 0, y = 0, { lines = true, rows = R.h, clip = null } = {}) {
    const W = this.w;
    const cx0 = clip ? Math.max(0, Math.round(clip.x)) : 0, cy0 = clip ? Math.max(0, Math.round(clip.y)) : 0;
    const cx1 = clip ? Math.min(W, Math.round(clip.x + clip.w)) : W, cy1 = clip ? Math.min(this.h, Math.round(clip.y + clip.h)) : this.h;
    for (let j = 0; j < Math.min(rows, R.h); j++) {
      const yy = y + j;
      if (yy < cy0 || yy >= cy1) continue;
      for (let i = 0; i < R.w; i++) {
        const xx = x + i;
        if (xx < cx0 || xx >= cx1) continue;
        const k = j * R.w + i;
        let b = R.lum[k] === 255 || R.lum[k] > R.thr[k] ? 1 : 0;
        if (lines && R.edge[k]) b = R.edge[k] > 200 ? 0 : 1;
        this.v[yy * W + xx] = b;
      }
    }
    return this;
  }

  /** Lays ready bits (`b`, `w` × `h`) at (x, y); `rows` shows only the first rows. */
  blit(b, w, h, x, y, { rows = h, invert = false } = {}) {
    for (let j = 0; j < Math.min(rows, h); j++) {
      const yy = Math.round(y) + j;
      if (yy < 0 || yy >= this.h) continue;
      for (let i = 0; i < w; i++) {
        const xx = Math.round(x) + i;
        if (xx < 0 || xx >= this.w) continue;
        this.v[yy * this.w + xx] = invert ? 1 - b[j * w + i] : b[j * w + i];
      }
    }
    return this;
  }

  /**
   * The picture as coarse cells first: cells of 2^level pixels, each ink or paper by what most of
   * it is (level 0 is the picture itself). For a resolve: 5, 4, 3, 2, 1, 0 a few frames each.
   */
  coarse(b, w, h, x, y, level) {
    const c = 1 << Math.max(0, level | 0);
    if (c === 1) return this.blit(b, w, h, x, y);
    for (let cy = 0; cy < h; cy += c) for (let cx = 0; cx < w; cx += c) {
      let s = 0, n = 0;
      for (let j = cy; j < Math.min(h, cy + c); j++) for (let i = cx; i < Math.min(w, cx + c); i++) { s += b[j * w + i]; n++; }
      this.rect(x + cx, y + cy, Math.min(c, w - cx), Math.min(c, h - cy), s * 2 >= n ? 1 : 0);
    }
    return this;
  }

  // ---------------------------------------------------------------- type

  font(size, { face = 'main', weight = 700 } = {}) {
    const fam = face === 'mono' ? "'Courier Prime', monospace" : fontFamily("'Jost', sans-serif");
    return `${weight} ${Math.round(size)}px ${fam}`;
  }
  measure(text, size, o = {}) { this.tg.font = this.font(size, o); return this.tg.measureText(text).width; }

  /**
   * Breaks `text` into at most `lines` lines no wider than `width`, shrinking the size down to
   * `min` if it must. Words between asterisks are marked. Returns {size, lines: [{words, w}]}.
   */
  fit(text, { size, min = size * 0.6, width = 1e5, lines = 1, face = 'main', weight = 700 }) {
    const toks = [];
    String(text ?? '').split(/(\*[^*]+\*)/).forEach(part => {
      if (!part) return;
      const mark = part.startsWith('*') && part.endsWith('*') && part.length > 2;
      (mark ? part.slice(1, -1) : part).split(/\s+/).filter(Boolean).forEach(word => toks.push({ text: word, mark }));
    });
    let s = size, best = null;
    for (; s >= min - 0.01; s -= Math.max(0.5, s * 0.04)) {
      const sp = this.measure(' ', s, { face, weight });
      const L = [];
      let cur = null;
      for (const t of toks) {
        const tw = this.measure(t.text, s, { face, weight });
        if (cur && cur.w + sp + tw <= width) { cur.words.push({ ...t, w: tw }); cur.w += sp + tw; }
        else { cur = { words: [{ ...t, w: tw }], w: tw }; L.push(cur); }
      }
      best = { size: s, lines: L, space: sp };
      if (L.length <= lines && L.every(l => l.w <= width)) break;
    }
    // even the lines out: narrower until another line would be needed
    if (best.lines.length > 1) {
      const n = best.lines.length;
      let lo = Math.max(...best.lines.map(l => l.w)) * 0.5, hi = width;
      const wrapAt = wd => { const L = []; let cur = null; for (const t of best.lines.flatMap(l => l.words)) { if (cur && cur.w + best.space + t.w <= wd) { cur.words.push(t); cur.w += best.space + t.w; } else { cur = { words: [t], w: t.w }; L.push(cur); } } return L; };
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (wrapAt(m).length > n) lo = m; else hi = m; }
      const even = wrapAt(hi);
      if (even.length === n) best.lines = even;
    }
    return best;
  }

  /**
   * Sets text at (x, y) (the top of the line box) in `val` (0 ink, 1 paper), cut at half cover
   * so no edge is grey. `align` left/center/right; `chars` shows only the first characters (for
   * typing); marked words are set reversed on a bar; `halo` (grid pixels) rings letters and bars
   * in the other ink where they stand on a picture, `plate` (grid pixels) cuts a plate for every
   * line out of it. Returns {box, size, lines, count, lh}.
   */
  text(text, x, y, { size = 4 * this.u, min, width = 1e5, lines = 1, align = 'left', val = 0, face = 'main', weight = 700, lead = 1.18, chars = Infinity, marks = true, halo = 0, plate = 0 } = {}) {
    const F = this.fit(text, { size, min, width, lines, face, weight });
    const s = F.size, lh = Math.round(s * lead);
    if (plate > 0) {
      // a plate in the other ink under every line, as wide as the line: the words are cut out of
      // the picture rather than laid on its dots
      F.lines.forEach((L, li) => {
        const lx = align === 'center' ? x - L.w / 2 : align === 'right' ? x - L.w : x;
        this.rect(Math.round(lx - plate), Math.round(y + li * lh - plate * 0.6), Math.round(L.w + 2 * plate), Math.round(lh + plate * 1.2), 1 - val);
      });
    }
    const g = this.tg;
    g.font = this.font(s, { face, weight });
    g.textBaseline = 'alphabetic';
    const asc = Math.round(s * 0.8);
    let left = Infinity, right = -Infinity, shown = 0, count = 0;
    F.lines.forEach((L, li) => {
      const ly = Math.round(y + li * lh);
      let lx = align === 'center' ? x - L.w / 2 : align === 'right' ? x - L.w : x;
      left = Math.min(left, lx); right = Math.max(right, lx + L.w);
      L.words.forEach((wd, wi) => {
        const n = wd.text.length;
        count += n + 1;
        const visible = Math.max(0, Math.min(n, chars - shown));
        shown += n + 1;
        if (visible > 0) {
          const part = wd.text.slice(0, visible);
          const pw = visible === n ? wd.w : this.measure(part, s, { face, weight });
          if (wd.mark && marks) {
            const pad = Math.max(1, Math.round(s * 0.12)), by = ly - Math.round(s * 0.02), bh = lh - Math.round(s * 0.06);
            if (halo > 0) this.rect(lx - pad - halo, by - halo, pw + 2 * (pad + halo), bh + 2 * halo, 1 - val);
            this.rect(lx - pad, by, pw + 2 * pad, bh, val);
            this.glyphs(part, lx, ly + asc, 1 - val);
          } else this.glyphs(part, lx, ly + asc, val, halo);
        }
        lx += wd.w + F.space;
      });
    });
    const box = { x: left, y, w: right - left, h: F.lines.length * lh };
    return { box, size: s, lines: F.lines, count, lh };
  }

  /**
   * The letters of one run at a baseline, cut at half cover; a halo `halo` grid pixels wide in
   * the other ink keeps them clear of the dots behind.
   */
  glyphs(str, x, base, val, halo = 0) {
    const g = this.tg;
    const m = g.measureText(str);
    const x0 = Math.max(0, Math.floor(x - 2)), x1 = Math.min(this.w, Math.ceil(x + m.width + 3));
    const y0 = Math.max(0, Math.floor(base - m.actualBoundingBoxAscent - 2)), y1 = Math.min(this.h, Math.ceil(base + m.actualBoundingBoxDescent + 2));
    if (x1 <= x0 || y1 <= y0) return;
    g.clearRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#000';
    g.fillText(str, Math.round(x), Math.round(base));
    const bw = x1 - x0, bh = y1 - y0;
    const d = g.getImageData(x0, y0, bw, bh).data;
    if (halo > 0) {
      const r = halo, rr = r * r + r;
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        if (d[(j * bw + i) * 4 + 3] < 128) continue;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const X = x0 + i + dx, Y = y0 + j + dy;
          if (dx * dx + dy * dy <= rr && X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.v[Y * this.w + X] = 1 - val;
        }
      }
    }
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      if (d[(j * bw + i) * 4 + 3] >= 128) this.v[(y0 + j) * this.w + x0 + i] = val;
    }
  }

  /** Grid box → frame box (for proxies and actors). */
  frameBox(b) { return { x: b.x * this.px, y: b.y * this.px, w: b.w * this.px, h: b.h * this.px }; }

  /** Lays the bits on `canvas` (the frame's size) in the two inks, every bit a square. */
  present(canvas, { paper, ink } = inks(), cam = null) {
    if (canvas.width !== this.W || canvas.height !== this.H) { canvas.width = this.W; canvas.height = this.H; }
    const P = rgb(paper), I = rgb(ink);
    const d32 = new Uint32Array(this.img.data.buffer);
    const cp = (255 << 24) | (P[2] << 16) | (P[1] << 8) | P[0], ci = (255 << 24) | (I[2] << 16) | (I[1] << 8) | I[0];
    for (let i = 0; i < this.v.length; i++) d32[i] = this.v[i] ? cp : ci;
    this.sg.putImageData(this.img, 0, 0);
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (cam) {
      const sw = this.w / cam.z, sh = this.h / cam.z;
      g.fillStyle = paper; g.fillRect(0, 0, this.W, this.H);
      g.drawImage(this.small, cam.x / this.px - sw / 2, cam.y / this.px - sh / 2, sw, sh, 0, 0, this.W, this.H);
    } else g.drawImage(this.small, 0, 0, this.W, this.H);
  }

  /** Lays a transparent HTML text over its set words (Studio finds and retypes it). */
  proxy(el, box, text, size = null) {
    if (!el) return;
    if (text !== undefined && el.dataset.text !== text) { el.textContent = text; el.dataset.text = text; }
    if (!box) { el.style.display = 'none'; return; }
    const f = this.frameBox(box);
    el.style.display = '';
    el.style.left = `${f.x}px`; el.style.top = `${f.y}px`; el.style.width = `${Math.max(8, f.w)}px`; el.style.height = `${Math.max(8, f.h)}px`;
    el.style.fontSize = `${Math.max(6, (size ?? box.size ?? box.h / 1.3) * this.px * 0.9)}px`;
  }
}

/**
 * The exit: from `out` seconds a scan head runs down the frame in 0.5 s and leaves paper behind it
 * (0 = no exit). Call after everything is set, before present().
 */
export function scanOut(G, time, out, { dur = 0.5 } = {}) {
  if (!(out > 0) || time < out) return;
  const k = ease.in(clamp((time - out) / dur));
  const row = Math.round(k * (G.h + 4));
  G.rect(0, 0, G.w, row, 1);
  if (k < 1) G.rect(0, row, G.w, 2, 0);
}

/**
 * A scan head over a picture being received: rows above `row` are shown, the head is a band of
 * two inverted rows, and a tick runs in the margin. Returns nothing; draws on G.
 */
export function scanHead(G, x, y, w, row, { margin = 0 } = {}) {
  G.invert(x, y + row, w, 2);
  if (margin) G.rect(x - margin - 3, y + row - 1, 3, 4, 0);
}

/**
 * Set lines coming in as if scanned: line `i` of a text() result shows its rows from the top
 * down, from `start + i * gap` over `dur` seconds; rows not yet in are set back to `ground`.
 */
export function lineScan(G, T, time, start, { gap = 0.12, dur = 0.2, ground = 1 } = {}) {
  if (!T) return;
  const m = Math.round(T.size * 0.16) + 1;
  T.lines.forEach((L, i) => {
    const k = ramp(time, start + i * gap, start + i * gap + dur);
    if (k >= 1) return;
    const y0 = T.box.y + i * T.lh, shown = Math.round(k * T.lh);
    const top = shown === 0 && i === 0 ? y0 - m : y0 + shown;
    G.rect(T.box.x - m, top, T.box.w + 2 * m, y0 + T.lh + (i === T.lines.length - 1 ? m : 0) - top, ground);
  });
}
