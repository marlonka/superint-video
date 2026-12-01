// Stichbuch: macht aus Formen echte Stichfolgen. Jede Form wird gerastert und dann so gefuellt, wie man
// sie von Hand sticken wuerde: Plattstich in Reihen, Strahlenstich, Kettenstich, Rueckstich, Knoetchen.
// Alles ist deterministisch (eigene Zufallsfolge je Name), damit jedes Bild bei jedem Lauf gleich aussieht.
import { STRIDE } from './stickwerk.js';

export const PITCH = 6;        // Abstand der Leinenfaeden
export const FLOSS = 4.3;      // Breite eines Stickgarn-Stichs

export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function hex(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ Formen

export const circle = (cx, cy, r, n = 72) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };
export const ellipse = (cx, cy, rx, ry, n = 72) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; };
export function rrect(x, y, w, h, r = 0, n = 8) {
  r = Math.min(r, w / 2, h / 2); const p = [];
  const arc = (cx, cy, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  if (r <= 0) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
  return p;
}
export const arcPts = (cx, cy, r, a0, a1, n = 48) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };
export const move = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
export const scalePts = (pts, s, cx = 0, cy = 0) => pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);
export const rotPts = (pts, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };

/** Kubische Kurve durch Stuetzpunkte: [[x,y], [c1x,c1y,c2x,c2y,x,y], ...] */
export function curve(segs, n = 14) {
  const p = [segs[0].slice(0, 2)];
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i], [x0, y0] = p[p.length - 1];
    if (s.length === 2) { p.push([s[0], s[1]]); continue; }
    if (s.length === 4) { for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; p.push([u * u * x0 + 2 * u * t * s[0] + t * t * s[2], u * u * y0 + 2 * u * t * s[1] + t * t * s[3]]); } continue; }
    for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; p.push([u * u * u * x0 + 3 * u * u * t * s[0] + 3 * u * t * t * s[2] + t * t * t * s[4], u * u * u * y0 + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5]]); }
  }
  return p;
}

/** SVG-Pfad (M L H V C S Q Z, gross und klein) als Liste geschlossener oder offener Linienzuege. */
export function svg(d, n = 12) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || []; const out = []; let cur = null, i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, lx = 0, ly = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'M') { x = num() + (rel ? x : 0); y = num() + (rel ? y : 0); cur = [[x, y]]; out.push(cur); sx = x; sy = y; cmd = rel ? 'l' : 'L'; lx = x; ly = y; }
    else if (C === 'L') { x = num() + (rel ? x : 0); y = num() + (rel ? y : 0); cur.push([x, y]); lx = x; ly = y; }
    else if (C === 'H') { x = num() + (rel ? x : 0); cur.push([x, y]); lx = x; ly = y; }
    else if (C === 'V') { y = num() + (rel ? y : 0); cur.push([x, y]); lx = x; ly = y; }
    else if (C === 'C' || C === 'S') {
      let c1x, c1y;
      if (C === 'C') { c1x = num() + (rel ? x : 0); c1y = num() + (rel ? y : 0); } else { c1x = 2 * x - lx; c1y = 2 * y - ly; }
      const c2x = num() + (rel ? x : 0), c2y = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0);
      for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; cur.push([u * u * u * x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex, u * u * u * y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey]); }
      lx = c2x; ly = c2y; x = ex; y = ey;
    } else if (C === 'Q') {
      const cx = num() + (rel ? x : 0), cy = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0);
      for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; cur.push([u * u * x + 2 * u * t * cx + t * t * ex, u * u * y + 2 * u * t * cy + t * t * ey]); }
      lx = cx; ly = cy; x = ex; y = ey;
    } else if (C === 'Z') { x = sx; y = sy; lx = x; ly = y; }
    else throw new Error('SVG-Befehl ' + cmd);
  }
  return out;
}

/** Punkte in gleichem Abstand entlang eines Linienzugs. */
export function resample(pts, step, closed = false) {
  const src = closed ? [...pts, pts[0]] : pts; let total = 0; const seg = [];
  for (let i = 1; i < src.length; i++) { const l = Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]); seg.push(l); total += l; }
  const n = Math.max(1, Math.round(total / step)), out = []; let si = 0, acc = 0;
  for (let k = 0; k <= n; k++) {
    const d = total * k / n;
    while (si < seg.length - 1 && acc + seg[si] < d) { acc += seg[si]; si++; }
    const t = seg[si] > 0 ? (d - acc) / seg[si] : 0;
    out.push([src[si][0] + (src[si + 1][0] - src[si][0]) * t, src[si][1] + (src[si + 1][1] - src[si][1]) * t]);
  }
  if (closed) out.pop();
  return out;
}
export const pathLength = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };

// ------------------------------------------------------------------ Maske

function makeCanvas(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Rastert Konturen (oder eine Zeichenfunktion) zu einer Maske, die man mit Weltkoordinaten abfragt. */
export function mask(contours, { sc = 3, pad = 3, rule = 'evenodd', draw = null, bbox = null } = {}) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  if (bbox) [x0, y0, x1, y1] = bbox;
  else for (const c of contours) for (const [x, y] of c) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const w = Math.ceil((x1 - x0) * sc) + pad * 2, h = Math.ceil((y1 - y0) * sc) + pad * 2;
  const cv = makeCanvas(Math.max(2, w), Math.max(2, h)), g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(sc, 0, 0, sc, pad - x0 * sc, pad - y0 * sc);
  g.fillStyle = '#fff';
  if (draw) draw(g);
  else { g.beginPath(); for (const c of contours) { c.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } g.fill(rule); }
  const data = g.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
  const a = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) a[i] = data[i * 4 + 3];
  const at = (x, y) => { const px = Math.round((x - x0) * sc + pad - .5), py = Math.round((y - y0) * sc + pad - .5); return px >= 0 && py >= 0 && px < W && py < H && a[py * W + px] > 127; };
  return { at, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, R: Math.hypot(x1 - x0, y1 - y0) / 2 + 2 };
}

/** Schneidet eine Gerade (Ursprung o, Richtung t) mit der Maske: Liste von [s0, s1]. */
function runsOn(m, ox, oy, tx, ty, s0, s1, ds = .25) {
  const out = []; let start = null;
  for (let s = s0; s <= s1 + 1e-6; s += ds) {
    const inside = m.at(ox + tx * s, oy + ty * s);
    if (inside && start === null) start = s;
    else if (!inside && start !== null) { out.push([start - ds * .5, s - ds * .5]); start = null; }
  }
  if (start !== null) out.push([start, s1]);
  return out;
}

// ------------------------------------------------------------------ Buch

export class Book {
  constructor({ font = 'Geist, sans-serif' } = {}) { this.s = []; this.k = []; this.groups = []; this.byName = {}; this.cur = null; this.T = null; this.font = font; }

  /** Alles, was fn anlegt, wird nach (x, y) verschoben, um rot gedreht und um sc vergroessert. */
  at(x, y, o, fn) {
    if (typeof o === 'function') { fn = o; o = {}; }
    const rot = o.rot || 0, sc = o.sc || 1, c = Math.cos(rot) * sc, s = Math.sin(rot) * sc, P = this.T;
    const m = { a: c, b: s, c: -s, d: c, e: x, f: y, sc, rot };
    this.T = P ? { a: P.a * m.a + P.c * m.b, b: P.b * m.a + P.d * m.b, c: P.a * m.c + P.c * m.d, d: P.b * m.c + P.d * m.d, e: P.a * m.e + P.c * m.f + P.e, f: P.b * m.e + P.d * m.f + P.f, sc: P.sc * sc, rot: P.rot + rot } : m;
    try { fn(); } finally { this.T = P; }
    return this;
  }
  _x(x, y) { const T = this.T; return T ? [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f] : [x, y]; }

  /** Beginnt eine Gruppe: eine Folge von Stichen mit eigenem Fortschritt und eigener Lage. */
  group(name, { ink = false, pivot = null } = {}) {
    if (this.byName[name]) throw new Error('Gruppe doppelt: ' + name);
    const g = { id: this.groups.length, name, n: 0, ink, bbox: [1e9, 1e9, -1e9, -1e9], path: [], pivot, rand: rng(name) };
    this.groups.push(g); this.byName[name] = g; this.cur = g; return g;
  }
  g(name) { const g = this.byName[name]; if (!g) throw new Error('Gruppe fehlt: ' + name); return g; }

  _put(arr, x0, y0, x1, y1, w, z, style, seed, col, gloss, t0, t1, flags) {
    const g = this.cur, T = this.T;
    if (T) { [x0, y0] = this._x(x0, y0); if (style === 2) { x1 *= T.sc; y1 *= T.sc; } else [x1, y1] = this._x(x1, y1); w *= T.sc; }
    arr.push(x0, y0, x1, y1, w, z, style, seed, col[0], col[1], col[2], gloss, t0, t1, g.id, flags);
    this._last = [x0, y0, x1, y1];
    if (arr === this.s && style === 0 && !g.color) g.color = col;
    const b = g.bbox, pad = w / 2;
    if (style === 2) { b[0] = Math.min(b[0], x0 - x1); b[1] = Math.min(b[1], y0 - y1); b[2] = Math.max(b[2], x0 + x1); b[3] = Math.max(b[3], y0 + y1); }
    else { b[0] = Math.min(b[0], x0 - pad, x1 - pad); b[1] = Math.min(b[1], y0 - pad, y1 - pad); b[2] = Math.max(b[2], x0 + pad, x1 + pad); b[3] = Math.max(b[3], y0 + pad, y1 + pad); }
  }
  /** Ein Stich als eine Einheit des Fortschritts. */
  _stitch(x0, y0, x1, y1, o, col) {
    const g = this.cur, r = g.rand;
    this._put(this.s, x0, y0, x1, y1, o.w, o.z || 0, 0, r(), col, o.gloss ?? .55, g.n, g.n + 1, 0);
    g.path.push([g.n, g.n + 1, ...this._last]); g.n += 1;
  }
  /** Ein einzelner Stich von a nach b. */
  one(a, b, o = {}) { o.w = o.w || FLOSS * .8; this._stitch(a[0], a[1], b[0], b[1], o, this._col(o)); return this; }
  _col(o) {
    const r = this.cur.rand, list = o.shades || [o.color || '#888888'];
    let c = hex(list[Math.floor(r() * list.length) % list.length]);
    const j = (o.vary ?? .07) * (r() - .5) * 2;
    return [Math.min(1, Math.max(0, c[0] * (1 + j))), Math.min(1, Math.max(0, c[1] * (1 + j))), Math.min(1, Math.max(0, c[2] * (1 + j)))];
  }

  /** Plattstich: parallele Stiche im Winkel `angle` (Grad). Lange Reihen werden versetzt geteilt (max). */
  fill(contours, o = {}) {
    const m = o.mask || mask(contours, { rule: o.rule || 'evenodd' });
    const w = o.w = o.w || FLOSS, sp = o.gap || w * .86, max = o.max || 44, jit = o.jitter ?? .35, inset = o.inset ?? .2;
    const a = (o.angle ?? 0) * Math.PI / 180, tx = Math.cos(a), ty = Math.sin(a), nx = -ty, ny = tx;
    const K = Math.ceil(m.R / sp), r = this.cur.rand, rows = [];
    for (let k = -K; k <= K; k++) {
      const ox = m.cx + nx * k * sp, oy = m.cy + ny * k * sp;
      const runs = runsOn(m, ox, oy, tx, ty, -m.R, m.R);
      if (!runs.length) continue;
      const row = [];
      for (let [s0, s1] of runs) {
        s0 += inset; s1 -= inset; if (s1 - s0 < w * .45) continue;
        const cuts = [s0];
        if (s1 - s0 > max) {
          const off = ((k % 3 + 3) % 3) / 3;
          for (let mI = Math.ceil(s0 / max - off); (mI + off) * max < s1; mI++) { const c = (mI + off) * max + (r() - .5) * max * .16; if (c - s0 > max * .32 && s1 - c > max * .32) cuts.push(c); }
        }
        cuts.push(s1);
        for (let q = 0; q < cuts.length - 1; q++) row.push([cuts[q] + (q ? .25 : 0), cuts[q + 1] - (q < cuts.length - 2 ? .25 : 0), ox, oy]);
      }
      if ((rows.length & 1) && row.length) row.reverse();
      rows.push(row);
    }
    if (o.sortX) rows.sort((A, B) => (A[0] ? A[0][2] + tx * (A[0][0] + A[0][1]) / 2 : 0) - (B[0] ? B[0][2] + tx * (B[0][0] + B[0][1]) / 2 : 0));
    let flip = false;
    for (const row of rows) {
      for (const [s0, s1, ox, oy] of row) {
        const a0 = s0 + (r() - .5) * jit, a1 = s1 + (r() - .5) * jit, sh = (r() - .5) * .3;
        const p = [ox + tx * a0 + nx * sh, oy + ty * a0 + ny * sh, ox + tx * a1 + nx * sh, oy + ty * a1 + ny * sh];
        if (flip) this._stitch(p[2], p[3], p[0], p[1], o, this._col(o)); else this._stitch(p[0], p[1], p[2], p[3], o, this._col(o));
      }
      flip = !flip;
    }
    return this;
  }

  /** Strahlenstich um (cx, cy): fuer runde Formen. r0 = freie Mitte. Jeder zweite Stich beginnt weiter aussen. */
  radial(contours, cx, cy, o = {}) {
    const m = o.mask || mask(contours), w = o.w = o.w || FLOSS, r0 = o.r0 || 0, rMax = o.rMax || m.R * 2;
    const rOut = o.rOut || Math.max(Math.hypot(m.x1 - cx, m.y1 - cy), Math.hypot(m.x0 - cx, m.y0 - cy));
    const n = o.count || Math.max(8, Math.round(2 * Math.PI * (o.rRef || rOut * .82) / (w * .9))), r = this.cur.rand, a0 = (o.start ?? -90) * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2 * (o.ccw ? -1 : 1), tx = Math.cos(a), ty = Math.sin(a);
      const inner = r0 + ((i & 1) && o.stagger !== 0 ? (o.stagger ?? 0.28) * (rOut - r0) : 0) + (r() - .5) * (o.jitter ?? 1.2);
      for (const [s0, s1] of runsOn(m, cx, cy, tx, ty, Math.max(0, inner), rMax)) {
        if (s1 - s0 < w * .45) continue;
        this._stitch(cx + tx * (s0 + .2), cy + ty * (s0 + .2), cx + tx * (s1 - .2), cy + ty * (s1 - .2), o, this._col(o));
      }
    }
    return this;
  }

  /** Rueckstich: kurze Stiche Ende an Ende entlang einer Linie. */
  back(pts, o = {}) {
    o.w = o.w || FLOSS * .8; const p = resample(pts, o.len || 10, o.closed), n = o.closed ? p.length : p.length - 1, gap = o.gapEnd ?? .35;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      this._stitch(a[0] + ux * gap, a[1] + uy * gap, b[0] - ux * gap, b[1] - uy * gap, o, this._col(o));
    }
    return this;
  }
  /** Vorstich: Stich, Luecke, Stich. fit = Luecken so verteilen, dass der letzte Stich genau am Ende der Linie endet. */
  run(pts, o = {}) {
    o.w = o.w || FLOSS * .8; const len = o.len || 9, p = resample(pts, 1, o.closed), total = p.length - 1; let gp = o.gap ?? 6;
    if (o.fit && !o.closed) { const n = Math.max(1, Math.round((total + gp) / (len + gp))); gp = n > 1 ? (total - n * len) / (n - 1) : 0; }
    for (let d = o.offset || 0; d + len <= total + 1e-6; d += len + gp) { const a = p[Math.round(d)], b = p[Math.min(total, Math.round(d + len))]; this._stitch(a[0], a[1], b[0], b[1], o, this._col(o)); }
    return this;
  }
  /** Stielstich: ueberlappende, leicht schraege Stiche, wirkt wie eine gedrehte Kordel. */
  stem(pts, o = {}) {
    o.w = o.w || FLOSS * .85; const p = resample(pts, o.len || 7, o.closed), n = p.length, sl = o.slant ?? 1.1, last = o.closed ? n : n - 2;
    for (let i = 0; i < last; i++) {
      const a = p[i % n], b = p[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      this._stitch(a[0] - nx * sl, a[1] - ny * sl, b[0] + nx * sl, b[1] + ny * sl, o, this._col(o));
    }
    return this;
  }
  /** Ein durchgehender Faden auf dem Stoff. units = wie viele Fortschritts-Einheiten er braucht. */
  tube(pts, o = {}) {
    const w = o.w || FLOSS * .8, g = this.cur, col = o.rgb || this._col(o), n = pts.length - 1, total = pathLength(pts), units = o.units ?? Math.max(1, total / 14), seed = g.rand();
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t0 = g.n + units * acc / total, t1 = g.n + units * (acc + l) / total; acc += l;
      const flags = (i > 0 || o.openStart ? 1 : 0) + (i < n - 1 || o.openEnd ? 2 : 0);
      this._put(this.s, a[0], a[1], b[0], b[1], w, o.z || 0, 0, seed + i * .37 % 1, col, o.gloss ?? .55, t0, t1, flags);
      g.path.push([t0, t1, ...this._last]);
    }
    g.n += units; return this;
  }
  /** Kettenstich: jedes Glied ist ein Tropfen, der im breiten Ende des vorigen beginnt. */
  chain(pts, o = {}) {
    const len = o.len || 12, w = o.w || FLOSS * .56, bulge = o.bulge ?? len * .36, p = resample(pts, len, o.closed), n = o.closed ? p.length : p.length - 1;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, nx = -uy, ny = ux;
      const col = this._col(o), ext = l * 1.30, loop = side => {
        const q = [];
        for (let k = 0; k <= 9; k++) { const t = k / 9, s = Math.pow(Math.sin(Math.PI * Math.pow(t, 1.55)), .8) * bulge * side; q.push([a[0] + ux * ext * t + nx * s, a[1] + uy * ext * t + ny * s]); }
        return q;
      };
      const A = loop(1), B = loop(-1).reverse();
      const g = this.cur, n0 = g.n;
      this.tube(A, { w, rgb: col, z: o.z, gloss: o.gloss, units: .5, openEnd: true });
      this.tube(B, { w, rgb: col, z: o.z, gloss: o.gloss, units: .5, openStart: true });
      g.n = n0 + 1;
    }
    return this;
  }
  /** Franzoesischer Knoten. */
  knot(x, y, o = {}) {
    const g = this.cur, d = o.d || 6.5;
    this._put(this.s, x, y, x, y, d, o.z || 0, 1, g.rand(), this._col(o), o.gloss ?? .6, g.n, g.n + 1, 0);
    g.path.push([g.n, g.n + 1, ...this._last]); g.n += 1; return this;
  }
  /** Glasperle. */
  bead(x, y, o = {}) {
    const g = this.cur, d = o.d || 7;
    this._put(this.s, x, y, x, y, d, o.z || 0, 3, g.rand(), hex(o.color || '#888888'), o.gloss ?? .9, g.n, g.n + 1, 0);
    g.path.push([g.n, g.n + 1, ...this._last]); g.n += 1; return this;
  }
  /** Knopf mit vier Loechern. Die Loecher liegen bei +-d/8. */
  button(x, y, o = {}) {
    const g = this.cur, d = o.d || 40;
    this._put(this.s, x, y, x, y, d, o.z || 0, 4, g.rand(), hex(o.color || '#888888'), o.gloss ?? .5, g.n, g.n + 1, 0);
    g.n += 1; return this;
  }
  /** Haken aus zwei Stichen. */
  check(x, y, s, o = {}) {
    o.w = o.w || FLOSS * .8;
    this._stitch(x - s * .55, y - s * .02, x - s * .12, y + s * .42, o, this._col(o));
    this._stitch(x - s * .14, y + s * .44, x + s * .62, y - s * .50, o, this._col(o));
    return this;
  }
  /** Blatt als einzelne Schlaufe mit Haltestich und Mittelrippe, wie man es von Hand stickt. */
  leaf(x, y, ang, len, o = {}) {
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, w = o.w || FLOSS * .62, q = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14, th = t * Math.PI * 2, rad = len * (.5 - .5 * Math.cos(th)), sd = Math.sin(th) * len * (o.wide || .27); q.push([x + ux * rad + nx * sd, y + uy * rad + ny * sd]); }
    this.tube(q, { w, color: o.color, shades: o.shades, z: o.z, units: 1 });
    this._stitch(x + ux * len * .18, y + uy * len * .18, x + ux * len * .86, y + uy * len * .86, { w: w * .9, z: o.z }, this._col(o));
    this._stitch(x + ux * (len - .5), y + uy * (len - .5), x + ux * (len + 3), y + uy * (len + 3), { w, z: (o.z || 0) + 1 }, this._col(o));
    return this;
  }
  /** Filzstueck (Mitte, halbe Breite/Hoehe, Eckenradius). Drehung ueber die Gruppe. */
  felt(cx, cy, hw, hh, o = {}) {
    const g = this.cur;
    this._put(this.s, cx, cy, hw, hh, o.r ?? 6, o.z || 0, 2, g.rand(), hex(o.color || '#888888'), 0, g.n, g.n + (o.units ?? 1), 0);
    g.n += (o.units ?? 1); return this;
  }
  /** Margeritenstich: Schlaufen als Bluetenblaetter. */
  daisy(cx, cy, o = {}) {
    const n = o.petals || 5, R = o.r || 12, w = o.w || FLOSS * .6, a0 = o.start ?? -Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, q = [];
      for (let k = 0; k <= 12; k++) { const t = k / 12, th = t * Math.PI * 2, rad = R * (.5 - .5 * Math.cos(th)), side = Math.sin(th) * R * .34; q.push([cx + ux * (rad + 1.5) + nx * side, cy + uy * (rad + 1.5) + ny * side]); }
      this.tube(q, { w, color: o.color, shades: o.shades, z: o.z, units: 1 });
      this._stitch(cx + ux * (R + .2), cy + uy * (R + .2), cx + ux * (R + 3.2), cy + uy * (R + 3.2), { w, z: (o.z || 0) + 1 }, this._col(o));
    }
    return this;
  }
  /** Kreuzstich nach einem Zeichenraster. Zeilen aus Zeichen; map ordnet Zeichen Farben zu. */
  cross(x, y, rows, o = {}) {
    const c = o.cell || PITCH * 2, w = o.w || FLOSS * .72, map = o.map || {}, order = [];
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (map[ch]) order.push([i, j, ch]); }));
    for (const [i, j, ch] of order) {
      const x0 = x + i * c, y0 = y + j * c, col = map[ch], e = c * .08;
      const oo = { w, z: o.z, color: Array.isArray(col) ? undefined : col, shades: Array.isArray(col) ? col : undefined, vary: o.vary ?? .05, gloss: o.gloss };
      this._stitch(x0 + e, y0 + c - e, x0 + c - e, y0 + e, oo, this._col(oo));
      this._stitch(x0 + e, y0 + e, x0 + c - e, y0 + c - e, { ...oo, z: (o.z || 0) + .8 }, this._col(oo));
    }
    return this;
  }
  _font(o) { const size = o.size || 40; return `${o.weight || 700} ${size}px ${o.family || this.font}`; }
  /** Breite eines Textes in Welteinheiten. */
  measure(str, o = {}) {
    const probe = makeCanvas(4, 4).getContext('2d'); probe.font = this._font(o);
    if ('letterSpacing' in probe) probe.letterSpacing = (o.tracking ?? (o.size || 40) * .04) + 'px';
    return probe.measureText(str).width;
  }
  _textMask(str, x, y, o) {
    const size = o.size || 40, font = this._font(o), wd = this.measure(str, o), al = o.align || 'center';
    const left = al === 'center' ? x - wd / 2 : al === 'right' ? x - wd : x;
    const bbox = [left - 4, y - size * 1.05, left + wd + 4, y + size * .35];
    const m = mask(null, { sc: o.sc || Math.max(4, Math.min(8, 150 / size)), bbox, draw: g => { g.font = font; if ('letterSpacing' in g) g.letterSpacing = (o.tracking ?? size * .04) + 'px'; g.textBaseline = 'alphabetic'; g.fillText(str, left, y); } });
    return { m, wd, left };
  }
  /** Gestickte Schrift: Buchstaben als leicht schraeger Plattstich, von links nach rechts. */
  text(str, x, y, o = {}) {
    this.cur.text = true;
    const size = o.size || 40, { m: m0, wd, left } = this._textMask(str, x, y, o);
    const m = o.keep ? { ...m0, at: (px, py) => o.keep(px, py) && m0.at(px, py) } : m0;
    const w = o.w || Math.max(1.7, Math.min(3.2, size / 13));
    this.fill(null, { mask: m, angle: o.angle ?? -24, w, gap: o.gap || w * .80, max: o.max || Math.max(9, size * .42), color: o.color, shades: o.shades, z: o.z, vary: o.vary ?? .05, jitter: .18, sortX: true, gloss: o.gloss ?? .6, inset: .05 });
    return { width: wd, left, right: left + wd };
  }
  /** Schrift mit dem Stift: feine waagrechte Striche, von links nach rechts geschrieben. */
  inkText(str, x, y, o = {}) {
    this.cur.text = true;
    const { m, wd, left } = this._textMask(str, x, y, { ...o, weight: o.weight || 500 });
    const g = this.cur, col = hex(o.color || '#e9eefb'), al = o.alpha ?? .8, step = o.step || 1.05, units = o.units ?? Math.max(1, wd / 30);
    for (let yy = m.y0; yy <= m.y1; yy += step) for (const [s0, s1] of runsOn(m, m.x0, yy, 1, 0, 0, m.x1 - m.x0, .3)) {
      const t0 = g.n + units * Math.max(0, (m.x0 + s0 - left) / wd), t1 = g.n + units * Math.min(1, (m.x0 + s1 - left) / wd) + .02;
      this._put(this.k, m.x0 + s0, yy, m.x0 + s1, yy, step * 1.25, 0, 0, 0, col, al, t0, t1, 0);
    }
    g.n += units; return { width: wd, left, right: left + wd };
  }
  /** Konturen mit dem Stift nachziehen. */
  outline(contours, o = {}) { for (const c of contours) this.ink(c, { closed: true, ...o }); return this; }

  // ---------------------------------------------------------------- Vorzeichnung

  /** Stiftlinie auf dem Stoff. dash = [an, aus] fuer gestrichelt. */
  ink(pts, o = {}) {
    const g = this.cur, w = o.w || 2.2, col = hex(o.color || '#e9eefb'), al = o.alpha ?? .8, p = resample(pts, 4, o.closed), src = o.closed ? [...p, p[0]] : p, speed = o.speed || 12;
    let d = 0;
    for (let i = 0; i < src.length - 1; i++) {
      const a = src[i], b = src[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const on = !o.dash || ((d % (o.dash[0] + o.dash[1])) < o.dash[0]);
      if (on) this._put(this.k, a[0], a[1], b[0], b[1], w, 0, 0, 0, col, al, g.n + d / speed, g.n + (d + l) / speed, 0);
      d += l;
    }
    g.n += d / speed; return this;
  }
  /** Weicher Farbfleck im Stoff (gefaerbtes Leinen). */
  dye(x, y, r, o = {}) {
    const g = this.cur;
    this._put(this.k, x, y, x + (o.dx || 0), y + (o.dy || 0), r * 2, 0, 0, 0, hex(o.color || '#c9d6f0'), o.alpha ?? .6, g.n, g.n + 1, 0);
    g.n += 1; return this;
  }

  // ---------------------------------------------------------------- Ausgabe

  buffers() { return { stitches: new Float32Array(this.s), ink: new Float32Array(this.k) }; }
  /** Wo die Nadel bei Fortschritt P einer Gruppe gerade ist: [x, y, dx, dy]. */
  tip(g, P) {
    const path = g.path; if (!path.length) return null;
    let lo = 0, hi = path.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (path[mid][1] < P) lo = mid + 1; else hi = mid; }
    const s = path[lo], t = Math.max(0, Math.min(1, (P - s[0]) / (s[1] - s[0])));
    return [s[2] + (s[4] - s[2]) * t, s[3] + (s[5] - s[3]) * t, s[4] - s[2], s[5] - s[3]];
  }
}
export { mixc };
