/**
 * cel-anime-80s: the medium in code. A 1980s cel cartoon photographed on film: background art
 * painted once (gradients, airbrushed clouds, lit windows) and only slid under the camera; cels on
 * top, flat colours with one hard-edged shadow and one hard-edged highlight inside coloured lines;
 * light that glows through the frame (windows, signs, the sun) and blooms with a warm halation;
 * film grain and a little gate weave at twelve drawings a second; speed lines, rain and impact
 * frames as the era drew them.
 *
 * A scene has one stage. World coordinates are px with the origin at the centre of the frame;
 * the camera moves on ones. `S.plate()` lays painted art (a colour canvas and an emissive twin),
 * `S.cel()` lays a cel layer drawn by a function, `S.light()` adds light, `S.end()` develops the
 * frame. Painting happens once per plate and size; a frame only places things.
 *
 * The crescent shading in `cel()` (a shape minus itself shifted toward the light) adapts
 * Lemo-Opuscar, styles/cel-anime-80s/demo/cel.js (MIT, Copyright (c) 2026 SecondFirst Pty Ltd,
 * trading as LemoLab).
 */
import { random } from '/runtime/scene.js';
import { clamp, lerp, hash, TAU, E, held, drawingAt } from './rig.js';

export { clamp, lerp, hash, TAU, E, held, drawingAt };

// ---------------------------------------------------------------- colour

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
const token = (name, fallback) => (css && css.getPropertyValue(`--${name}`).trim()) || fallback;
/** The palette (from theme.css). */
export const PAL = {
  zenith: token('zenith', '#160f3c'), violet: token('dusk-violet', '#4b2373'), rose: token('dusk-rose', '#c23f78'),
  horizon: token('horizon', '#ff8a4a'), sun: token('sun', '#ffd98c'), night: token('night', '#0c0d2b'),
  window: token('window', '#ffc761'), pink: token('neon-pink', '#ff3f8e'), cyan: token('neon-cyan', '#43e2ff'),
  line: token('line', '#2a1238'), cream: token('cream', '#fff3d6'), gold: token('gold', '#ffbf3c'),
};

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
/** Mixes two colours. */
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
/** Multiplies two colours, as a light of colour b falls on paint of colour a. */
export const mul = (a, b) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => (v * B[i]) / 255)); };
export const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };

// ---------------------------------------------------------------- shapes

/**
 * A smooth path through points ([x, y] or [x, y, 1] for a sharp corner): Catmull-Rom spans as
 * cubic curves. `closed` closes it.
 */
export function path(pts, closed = true, tension = 1) {
  const P = new Path2D(), n = pts.length;
  if (n < 2) return P;
  const at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  P.moveTo(pts[0][0], pts[0][1]);
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = tension / 6;
    let c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    let c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    if (p1[2] || (!closed && i === 0)) c1 = [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3];
    if (p2[2] || (!closed && i === spans - 1)) c2 = [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3];
    P.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
/** A path of straight sides. */
export const poly = (pts, closed = true) => { const P = new Path2D(); pts.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); if (closed) P.closePath(); return P; };
export const circle = (x, y, r) => { const P = new Path2D(); P.arc(x, y, r, 0, TAU); return P; };
export const oval = (x, y, rx, ry, a = 0) => { const P = new Path2D(); P.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU); return P; };

/** A band along a spine whose width at u (0 → 1) is `w(u)`; closed outline. */
export function ribbon(spine, w) {
  const L = [], R = [], n = spine.length;
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = w(i / (n - 1)) / 2;
    L.push([spine[i][0] - dy * h, spine[i][1] + dx * h]);
    R.push([spine[i][0] + dy * h, spine[i][1] - dx * h]);
  }
  return L.concat(R.reverse());
}

/** A spine that flutters in the wind from (x, y) along angle `a` (radians): a wave travelling to the tip. */
export function flutter(x, y, a, len, n, amp, waves, phase, droop = 0) {
  const out = [], c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), d = u * len;
    const off = Math.sin(u * waves * TAU - phase) * amp * u ** 0.8 + droop * u * u;
    out.push([x + c * d - s * off, y + s * d + c * off]);
  }
  return out;
}

// ---------------------------------------------------------------- the cel

export const crescent = (P, d) => { const Q = new Path2D(); Q.addPath(P); Q.addPath(P, new DOMMatrix().translate(d[0], d[1])); return Q; };
/**
 * Paints one cel shape: the flat colour `f`; the hard shadow `s`, either the crescent the shape
 * leaves when shifted toward the light by `so` or the extra shapes `sh`; the hard highlight `h`
 * (crescent `ho` or shapes `hi`); a rim of light `rim: {c, d}` on the side away from the key;
 * then the coloured line `l` of width `lw`. Returns the Path2D.
 */
export function cel(g, shape, o) {
  const P = shape instanceof Path2D ? shape : path(shape);
  if (o.f) { g.fillStyle = o.f; g.fill(P); }
  const any = o.so || o.ho || o.rim || o.sh || o.hi || o.inside;
  if (any) {
    g.save();
    g.clip(P);
    if (o.so && o.s) { g.fillStyle = o.s; g.fill(crescent(P, o.so), 'evenodd'); }
    if (o.sh && o.s) { g.fillStyle = o.s; for (const x of o.sh) g.fill(x instanceof Path2D ? x : path(x)); }
    if (o.ho && o.h) { g.fillStyle = o.h; g.fill(crescent(P, o.ho), 'evenodd'); }
    if (o.hi && o.h) { g.fillStyle = o.h; for (const x of o.hi) g.fill(x instanceof Path2D ? x : path(x)); }
    if (o.rim && o.rim.c) { g.fillStyle = o.rim.c; g.fill(crescent(P, o.rim.d), 'evenodd'); }
    if (o.inside) o.inside(g, P);
    g.restore();
  }
  if (o.l) { g.strokeStyle = o.l; g.lineWidth = o.lw || 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(P); }
  return P;
}
/** A coloured line along points (open), or a Path2D. */
export function stroke(g, pts, col, lw = 2, closed = false) {
  const P = pts instanceof Path2D ? pts : path(pts, closed);
  g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(P);
  return P;
}

// ---------------------------------------------------------------- canvases

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

const cache = new Map();
/** Builds something once per key (keys hold the size), so Studio switching formats gets new art. */
export function cached(key, build) {
  if (!cache.has(key)) {
    if (cache.size > 60) cache.delete(cache.keys().next().value);
    cache.set(key, build());
  }
  return cache.get(key);
}

/** A seeded generator for painting. */
export function rng(seed) {
  let s = Math.floor(random(String(seed), 0) * 4294967295) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- painting background art

/** A soft airbrushed spot. */
export function airbrush(g, x, y, rx, ry, col, a = 1, hard = 0) {
  if (rx <= 0 || ry <= 0) return;
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, rgba(col, a)); gr.addColorStop(clamp(hard, 0, 0.98), rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
}
/** A vertical gradient over a rectangle from stops [[offset, colour], …]. */
export function vgrad(g, x, y, w, h, stops) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  for (const [o, c] of stops) gr.addColorStop(clamp(o), c);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
/**
 * The hand of the background painter over what is already painted (source-atop): short
 * horizontal strokes of poster colour a shade lighter and darker, so a flat area reads as paint.
 */
export function brushwork(g, x, y, w, h, { seed = 'bw', n = 900, len = 60, alpha = 0.05, light = '#ffffff', dark = '#000000', tilt = 0 } = {}) {
  const R = rng(seed);
  g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, py = y + R() * h, L = len * (0.4 + R()), a = tilt + (R() - 0.5) * 0.12;
    g.strokeStyle = rgba(R() < 0.5 ? light : dark, alpha * (0.4 + R() * 0.6));
    g.lineWidth = 2 + R() * 7;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); g.stroke();
  }
  g.restore();
}

/**
 * Background art painted once: `paint(g, e, R)` paints colour into `g` (w × h px) and light into
 * `e` (the same coordinates, a quarter of the resolution). The emissive twin is black wherever
 * the colour plate is opaque, so a near plate hides the light of a far one.
 */
export function plate(key, w, h, paint) {
  return cached(`plate:${key}:${Math.round(w)}x${Math.round(h)}`, () => {
    const color = canvas(w, h), light = canvas(w / 4, h / 4);
    const g = color.getContext('2d'), e = light.getContext('2d');
    e.scale(light.width / w, light.height / h);
    const R = rng(key);
    paint(g, e, R);
    const emi = canvas(light.width, light.height), m = emi.getContext('2d');
    m.drawImage(color, 0, 0, emi.width, emi.height);
    m.globalCompositeOperation = 'source-in'; m.fillStyle = '#000'; m.fillRect(0, 0, emi.width, emi.height);
    m.globalCompositeOperation = 'source-over'; m.drawImage(light, 0, 0);
    return { color, emi, w, h };
  });
}

// ---------------------------------------------------------------- film

function noiseTile(seed, size, amp) {
  const c = canvas(size, size), g = c.getContext('2d'), img = g.createImageData(size, size), R = rng(seed);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (R() + R() + R() - 1.5) * amp;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
let tiles = null;
const grainTiles = () => (tiles ??= [0, 1, 2].map(i => noiseTile(`grain${i}`, 256, 150)));

// ---------------------------------------------------------------- the stage

/**
 * The stage of one scene: `canvas` is the frame, `type` (optional) the HTML layer that weaves
 * with it. `F` tells the format (wide, tall, square) and `u` is 1 vmin in px.
 */
export function stage(cv, { width: W, height: H, seed = 'stage', type = null } = {}) {
  cv.width = W; cv.height = H;
  const out = cv.getContext('2d');
  const celC = canvas(W, H), cg = celC.getContext('2d');
  const ew = Math.ceil(W / 4), eh = Math.ceil(H / 4);
  const emi = canvas(ew, eh), eg = emi.getContext('2d');
  const b1 = canvas(ew, eh), b1g = b1.getContext('2d');
  const b2 = canvas(Math.ceil(W / 16), Math.ceil(H / 16)), b2g = b2.getContext('2d');
  const b3 = canvas(Math.ceil(W / 16), Math.ceil(H / 16)), b3g = b3.getContext('2d');
  const aspect = W / H;
  const F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
  const u = Math.min(W, H) / 100;
  let cam = { x: 0, y: 0, z: 1 }, time = 0;

  const view = (g, par = 1, extra = null) => {
    const z = 1 + (cam.z - 1) * par;
    g.setTransform(z, 0, 0, z, W / 2 - cam.x * par * z, H / 2 - cam.y * par * z);
    if (extra) g.transform(...extra);
  };
  const viewE = par => {
    const z = 1 + (cam.z - 1) * par;
    eg.setTransform((z * ew) / W, 0, 0, (z * eh) / H, ((W / 2 - cam.x * par * z) * ew) / W, ((H / 2 - cam.y * par * z) * eh) / H);
  };
  const S = {
    W, H, F, u, seed, out, cv,
    get cam() { return cam; },
    get time() { return time; },
    /** Starts a frame: the camera (world px at the frame centre, zoom), cleared layers. */
    begin(t, { x = 0, y = 0, z = 1 } = {}) {
      time = t; cam = { x, y, z };
      out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over'; out.filter = 'none';
      out.fillStyle = PAL.night; out.fillRect(0, 0, W, H);
      eg.setTransform(1, 0, 0, 1, 0, 0); eg.globalAlpha = 1; eg.globalCompositeOperation = 'source-over';
      eg.fillStyle = '#000'; eg.fillRect(0, 0, ew, eh);
      return S;
    },
    /** World point → screen px for a layer with parallax `par`. */
    toScreen(x, y, par = 1) { const z = 1 + (cam.z - 1) * par; return [W / 2 + (x - cam.x * par) * z, H / 2 + (y - cam.y * par) * z]; },
    /** The zoom a layer with parallax `par` is seen at. */
    zoomAt(par = 1) { return 1 + (cam.z - 1) * par; },
    /** Lays painted art `p` (from plate()) with its top left at world (x, y), `s` px per plate px. */
    plate(p, { x = 0, y = 0, par = 1, s = 1, alpha = 1, light = 1 } = {}) {
      out.save(); view(out, par); out.globalAlpha = alpha; out.drawImage(p.color, x, y, p.w * s, p.h * s); out.restore();
      eg.save(); viewE(par); eg.globalAlpha = alpha * light; eg.drawImage(p.emi, x, y, p.w * s, p.h * s); eg.restore();
      return S;
    },
    /** Paints directly into the frame in world coordinates (painted art that moves, a wash). */
    paint(fn, { par = 1 } = {}) { out.save(); view(out, par); fn(out); out.restore(); return S; },
    /**
     * A cel layer: `fn(g)` draws in world coordinates. The cel hides the light behind it. Options:
     * `par` parallax, `sweep` a band of light across the cel ({x, w, a, c, alpha} in world px),
     * `alpha`, `glow` (0–1) adds the cel itself to the light.
     */
    cel(fn, { par = 1, sweep = null, alpha = 1, glow = 0 } = {}) {
      cg.setTransform(1, 0, 0, 1, 0, 0); cg.globalAlpha = 1; cg.globalCompositeOperation = 'source-over'; cg.clearRect(0, 0, W, H);
      cg.save(); view(cg, par); fn(cg); cg.restore();
      if (sweep) {
        cg.save(); view(cg, par); cg.globalCompositeOperation = 'source-atop';
        const { x, w, a = -0.35, c = '#ffffff', alpha: sa = 0.35 } = sweep;
        cg.translate(x, 0); cg.rotate(a);
        const gr = cg.createLinearGradient(-w / 2, 0, w / 2, 0);
        gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.35, rgba(c, sa)); gr.addColorStop(0.65, rgba(c, sa)); gr.addColorStop(1, rgba(c, 0));
        cg.fillStyle = gr; cg.fillRect(-w / 2, -H * 3, w, H * 6);
        cg.restore();
      }
      out.save(); out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = alpha; out.drawImage(celC, 0, 0); out.restore();
      eg.save(); eg.setTransform(1, 0, 0, 1, 0, 0); eg.globalAlpha = alpha;
      if (glow > 0) { eg.globalCompositeOperation = 'source-over'; eg.globalAlpha = alpha * glow; eg.drawImage(celC, 0, 0, ew, eh); }
      else { eg.globalCompositeOperation = 'destination-out'; eg.drawImage(celC, 0, 0, ew, eh); eg.globalCompositeOperation = 'source-over'; eg.fillStyle = '#000'; }
      eg.restore();
      if (glow <= 0) {
        // the hidden light turns black, not transparent: the bloom reads the colour
        eg.save(); eg.globalCompositeOperation = 'destination-over'; eg.fillStyle = '#000'; eg.fillRect(0, 0, ew, eh); eg.restore();
      }
      return S;
    },
    /** Adds light (signs, lamps, a sun) drawn by `fn(e)` in world coordinates into the glow. */
    light(fn, { par = 1 } = {}) {
      eg.save(); viewE(par);
      eg.globalCompositeOperation = 'lighter'; fn(eg); eg.restore();
      return S;
    },
    /**
     * Develops the frame: bloom and halation from the light, the film black, grain and weave at
     * twelve exposures a second, a vignette. `impact` (0/1) prints the frame as its negative,
     * `flash` (0–1) burns it toward white, `fade` (0–1) to the film black.
     */
    end({ bloom = 1, grain = 1, weave = 1, vignette = 1, impact = 0, flash = 0, fade = 0, mono = 0, tint = null } = {}) {
      out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1;
      if (bloom > 0) {
        b1g.globalCompositeOperation = 'source-over'; b1g.filter = 'blur(2.2px)'; b1g.clearRect(0, 0, ew, eh); b1g.drawImage(emi, 0, 0); b1g.filter = 'none';
        b2g.globalCompositeOperation = 'source-over'; b2g.filter = 'none'; b2g.clearRect(0, 0, b2.width, b2.height); b2g.drawImage(emi, 0, 0, b2.width, b2.height);
        b3g.filter = 'blur(3px)'; b3g.clearRect(0, 0, b3.width, b3.height); b3g.drawImage(b2, 0, 0); b3g.filter = 'none';
        b3g.globalCompositeOperation = 'multiply'; b3g.fillStyle = '#ff9a6a'; b3g.fillRect(0, 0, b3.width, b3.height); b3g.globalCompositeOperation = 'source-over';
        out.globalCompositeOperation = 'lighter';
        out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'high';
        out.globalAlpha = 0.55 * bloom; out.drawImage(b1, 0, 0, W, H);
        out.globalAlpha = 0.7 * bloom; out.drawImage(b3, 0, 0, W, H);
        out.globalAlpha = 0.3 * bloom; out.drawImage(emi, 0, 0, W, H);
        out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
      }
      if (mono > 0) { out.globalCompositeOperation = 'saturation'; out.globalAlpha = mono; out.fillStyle = '#808080'; out.fillRect(0, 0, W, H); out.globalAlpha = 1; }
      // a colour wash over the print ([colour, amount]): the hue of a freeze frame
      if (tint && tint[1] > 0) { out.globalCompositeOperation = 'color'; out.globalAlpha = clamp(tint[1]); out.fillStyle = tint[0]; out.fillRect(0, 0, W, H); out.globalAlpha = 1; }
      if (impact > 0) { out.globalCompositeOperation = 'difference'; out.fillStyle = '#ffffff'; out.fillRect(0, 0, W, H); }
      out.globalCompositeOperation = 'source-over';
      if (flash > 0) { out.fillStyle = rgba('#fff8ea', clamp(flash)); out.fillRect(0, 0, W, H); }
      if (vignette > 0) {
        const r = Math.hypot(W, H) / 2, vg = out.createRadialGradient(W / 2, H / 2, r * 0.45, W / 2, H / 2, r * 1.05);
        vg.addColorStop(0, 'rgba(20,8,40,0)'); vg.addColorStop(1, `rgba(20,8,40,${0.55 * vignette})`);
        out.globalCompositeOperation = 'multiply'; out.fillStyle = vg; out.fillRect(0, 0, W, H); out.globalCompositeOperation = 'source-over';
      }
      // the film black: nothing in a print is darker than the base
      out.globalCompositeOperation = 'lighten'; out.fillStyle = '#0d0a1f'; out.fillRect(0, 0, W, H);
      const d = drawingAt(time, 12);
      if (grain > 0) {
        const T = grainTiles()[d % 3], ox = Math.floor(hash(seed, 'gx', d) * 256), oy = Math.floor(hash(seed, 'gy', d) * 256);
        out.globalCompositeOperation = 'overlay'; out.globalAlpha = 0.16 * grain;
        const s = Math.max(1, Math.round(Math.min(W, H) / 1080 * 1.5 * 100) / 100);
        out.save(); out.scale(s, s);
        for (let y = -oy; y < H / s; y += 256) for (let x = -ox; x < W / s; x += 256) out.drawImage(T, x, y);
        out.restore();
        out.globalAlpha = 1;
      }
      out.globalCompositeOperation = 'source-over';
      if (fade > 0) { out.fillStyle = rgba('#0d0a1f', clamp(fade)); out.fillRect(0, 0, W, H); }
      // gate weave on the whole print, type included
      const wx = weave * (hash(seed, 'wx', d) - 0.5) * 1.6 * (W / 1920), wy = weave * (hash(seed, 'wy', d) - 0.5) * 2.2 * (H / 1080);
      const tf = weave > 0 ? `translate(${wx.toFixed(2)}px, ${wy.toFixed(2)}px) scale(1.004)` : '';
      cv.style.transform = tf;
      if (type) type.style.transform = tf;
      return S;
    },
  };
  return S;
}

// ---------------------------------------------------------------- what the era draws

/**
 * Focus lines (radial speed lines) round a point, thin white wedges from `r0` outward, redrawn
 * as one of three drawings that change on twos.
 */
export function focusLines(g, cx, cy, { r0 = 200, r1 = 3000, n = 110, col = '#ffffff', alpha = 0.85, seed = 'fl', time = 0, width = 1 } = {}) {
  const dr = drawingAt(time, 12) % 3, R = rng(`${seed}:${dr}`);
  g.save(); g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, w = (0.003 + R() * 0.014) * width, r = r0 * (0.85 + R() * 0.6);
    g.globalAlpha = alpha * (0.45 + R() * 0.55);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.lineTo(cx + Math.cos(a - w) * r1, cy + Math.sin(a - w) * r1); g.lineTo(cx + Math.cos(a + w) * r1, cy + Math.sin(a + w) * r1);
    g.fill();
  }
  g.restore();
}
/** Horizontal speed streaks across a band, three drawings on twos, sliding at `speed` px a second. */
export function streaks(g, x0, y0, w, h, { n = 60, cols = ['#ffffff'], alpha = 0.6, seed = 'st', time = 0, speed = 2400, thick = 6 } = {}) {
  const dr = drawingAt(time, 12) % 3, R = rng(`${seed}:${dr}`);
  g.save();
  for (let i = 0; i < n; i++) {
    const y = y0 + R() * h, L = w * (0.15 + R() * 0.5), x = x0 + ((R() * (w + L) - held(time, 12) * speed * (0.6 + R() * 0.8)) % (w + L) + w + L) % (w + L) - L;
    const c = cols[Math.floor(R() * cols.length)], th = 1 + R() * thick;
    const gr = g.createLinearGradient(x, 0, x + L, 0);
    gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.4, rgba(c, alpha * (0.4 + R() * 0.6))); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x, y - th / 2, L, th);
  }
  g.restore();
}
/** Rain: streaks slanting by `slant`, a cycle of three drawings on twos. */
export function rain(g, x0, y0, w, h, { n = 260, slant = 0.18, len = [30, 90], col = '#cfe0ff', alpha = 0.32, seed = 'rain', time = 0, width = 1.6 } = {}) {
  const dr = drawingAt(time, 12) % 3, R = rng(`${seed}:${dr}`);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (w + h * slant), y = y0 + R() * h, L = len[0] + R() * (len[1] - len[0]), near = R();
    g.strokeStyle = rgba(col, alpha * (0.35 + near * 0.65)); g.lineWidth = 0.7 + near * width;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - slant * L, y + L); g.stroke();
  }
  g.restore();
}
/** Splashes on wet ground between y0 and y1 (smaller far away), three drawings on twos. */
export function splashes(g, x0, w, y0, y1, { n = 40, col = '#d8e6ff', alpha = 0.5, seed = 'sp', time = 0, size = 1 } = {}) {
  const dr = drawingAt(time, 12) % 3, R = rng(`${seed}:${dr}`);
  g.save(); g.strokeStyle = rgba(col, alpha); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const y = y0 + R() * (y1 - y0), s = size * (0.4 + ((y - y0) / Math.max(1, y1 - y0)) * 1.2), x = x0 + R() * w;
    g.lineWidth = 1.2 * s;
    g.beginPath(); g.ellipse(x, y, 9 * s, 2.6 * s, 0, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(x - 4 * s, y - 1); g.lineTo(x - 7 * s, y - 8 * s); g.moveTo(x, y - 2); g.lineTo(x, y - 11 * s); g.moveTo(x + 4 * s, y - 1); g.lineTo(x + 7 * s, y - 8 * s); g.stroke();
  }
  g.restore();
}
/** A four-pointed star glint (on a title, a lens, an eye), size r, opening with `k` 0–1. */
export function glint(g, x, y, r, k = 1, col = '#ffffff') {
  if (k <= 0) return;
  const s = r * k;
  g.save(); g.translate(x, y); g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, -s); g.quadraticCurveTo(s * 0.08, -s * 0.08, s, 0); g.quadraticCurveTo(s * 0.08, s * 0.08, 0, s);
  g.quadraticCurveTo(-s * 0.08, s * 0.08, -s, 0); g.quadraticCurveTo(-s * 0.08, -s * 0.08, 0, -s); g.fill();
  g.rotate(Math.PI / 4); const t = s * 0.45;
  g.beginPath(); g.moveTo(0, -t); g.lineTo(t * 0.12, 0); g.lineTo(0, t); g.lineTo(-t * 0.12, 0); g.closePath(); g.fill();
  g.restore();
}

// ---------------------------------------------------------------- type

let met = null;
/** Font metrics of the display face and the text face, per px of size. */
export function metrics() {
  if (met) return met;
  const c = document.createElement('canvas').getContext('2d');
  const m = (font, s) => { c.font = font; const a = c.measureText(s), h = c.measureText('H'); return { ascent: a.fontBoundingBoxAscent / 100, descent: a.fontBoundingBoxDescent / 100, cap: h.actualBoundingBoxAscent / 100 }; };
  met = { display: m("italic 900 100px 'Kanit'", 'Ag'), text: m("700 100px 'Jost'", 'Ag') };
  return met;
}
/** Where the cap height sits inside a line box of `size` px and line height `lh` (px from its top). */
export function capTopIn(size, lh, face = 'display') {
  const f = metrics()[face];
  return (lh * size - (f.ascent + f.descent) * size) / 2 + f.ascent * size - f.cap * size;
}
/** Places an absolutely positioned element at (x, y) px, optionally `w` px wide. */
export function at(el, x, y, w) {
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  if (w !== undefined) el.style.width = `${w.toFixed(1)}px`;
}
