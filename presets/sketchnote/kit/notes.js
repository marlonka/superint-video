/**
 * sketchnote notes: what a note-taker draws on the page, as marks for page.js.
 *
 * A drawing (a "doodle") is {ink, fills, shade, knock}: fineliner strokes (page.js `line()`),
 * colour marker fills, grey marker shading and paper knockouts, all in page units. `put()` lays
 * one on a sequence in the note-taker's order: paper under it, the pen outline, the colour
 * marker, the grey shadow last.
 *
 * - Lettering (`letter()`): the hand in four styles: `note` (lower case, fine pen), `caps`
 *   (capitals, a heavier pen), `outline` (hollow capitals with a marker inside and a grey shadow
 *   on one side) and `label` (small spaced capitals); `banner()` letters capitals on a ribbon.
 * - Containers and connectors: `box`, `bubble`, `cloud`, `banner`, `tag`, `badge`, `arrow`,
 *   `fatArrow`, `dotted`, `swashUnder`, `sparks`, `divider`, `bracket`.
 * - Little things: `icon(name, …)` (about fifty icons, with German and English names) and
 *   `person(…)` (bean people in a dozen poses, with moods).
 * - Charts drawn by hand: `bars(…)`.
 */
import { hash, fit, setText, upper } from './hand.js';
import { line, marker, swash, length, bbox, shift, pathOf, resample, clamp, lerp, TAU, ribbon } from './page.js';

// ---------------------------------------------------------------- shapes (page units)

/** Points of an ellipse from angle a0 to a1 (radians, y down: positive turns clockwise). */
export function arc(cx, cy, rx, ry, a0 = 0, a1 = TAU, n = null) {
  const m = n ?? Math.max(8, Math.ceil(Math.abs(a1 - a0) / 0.12));
  const out = [];
  for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  return out;
}
/** A closed ellipse (polygon, no repeated end point). */
export const oval = (cx, cy, rx, ry, n = 48) => arc(cx, cy, rx, ry, 0, TAU, n).slice(0, -1);

/** A rounded rectangle as a polygon. */
export function rrect(x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0.01) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const p = [];
  const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + Math.PI / 2 * i / 6; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI);
  return p;
}

/** A cubic Bézier as points. */
export function bez(p0, p1, p2, p3, n = 24) {
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    o.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0], s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return o;
}

/** A smooth curve through points (Catmull-Rom). */
export function curve(p, sub = 8) {
  if (p.length < 3) return p.map(q => q.slice());
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(p[p.length - 1].slice());
  return out;
}

/** A closed smooth curve through points. */
export function loopCurve(p, sub = 8) {
  const n = p.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  return out;
}

/** A star (n points) as a polygon. */
export function starPts(cx, cy, r1, r2, n = 5, rot = -Math.PI / 2) {
  const p = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return p;
}

// ---------------------------------------------------------------- doodles

/** An empty drawing. */
export const doodle = () => ({ ink: [], fills: [], shade: [], knock: [], box: null });

/** Joins drawings (in order). */
export function join(...ds) {
  const out = doodle();
  for (const d of ds.flat()) {
    if (!d) continue;
    out.ink.push(...d.ink); out.fills.push(...d.fills); out.shade.push(...d.shade); out.knock.push(...d.knock);
  }
  return out;
}

/** Line widths of the pens, from the page's u (1 vmin). */
export const pens = u => ({ fine: 0.2 * u, pen: 0.27 * u, bold: 0.42 * u, marker: 1.5 * u });

/**
 * Lays a drawing on a sequence: paper under it first, then the pen in `dur` seconds, the colour
 * marker in `fillDur`, the grey shadow in `shadeDur`. Returns {start, end}.
 */
export function put(q, d, { dur = null, fillDur = null, shadeDur = null, gap = 0.05, z, speed } = {}) {
  const start = q.time;
  for (const k of d.knock) q.knock(k, { z });
  if (d.ink.length) q.pen(d.ink, { dur, gap, z, speed });
  if (d.fills.length) q.fill(d.fills, { dur: fillDur, gap: 0.06, z });
  if (d.shade.length) q.fill(d.shade, { dur: shadeDur, gap: 0.03, z });
  return { start, end: q.time };
}

// ---------------------------------------------------------------- lettering

/**
 * Letters `text` at page (x, y) (the top of the first line's capitals) in a style:
 * `note` (lower case, fine pen), `caps` (capitals, heavier pen), `outline` (hollow capitals
 * filled with a marker, grey shadow), `label` (small capitals, fine pen). `size` is the height
 * of the capitals; `width`, `lines`, `min` fit it; `align`; `colour` the marker inside outline
 * letters; `ink` ('ink' or 'note'). The words marked with *…* get the accent: in `note` and
 * `caps` a marker swash under them, in `outline` the second colour.
 * Writes it on `q` at `lps` letters a second (never longer than `most` s) and returns the set
 * text {box, lines, words, size, start, end}.
 */
export function letter(q, text, x, y, { style = 'note', size = 40, width = 1e5, lines = 1, min = null, align = 'left', colour = 'accent', ink = 'ink', lps = null, most = Infinity, seed = null, accent = true, z, u = q.u, gap = 0.05 } = {}) {
  const caps = style !== 'note';
  const xh = size / 1.42;
  const F = fit(text, { size: xh, min: (min ?? size * 0.62) / 1.42, width, lines, caps, leading: style === 'outline' ? 2.05 : null });
  const sd = String(seed ?? text).slice(0, 32);
  const T = setText(F, x, y, { align, seed: sd, slant: caps ? 0.02 : 0.06, jitter: style === 'outline' ? 0.7 : 1 });
  const cap = F.size * 1.42;
  T.cap = cap;
  T.box = { ...T.box, size: cap };
  const W = pens(u);
  if (style === 'outline') {
    const r = outline(q, T, { colour, u, lps: lps ?? 13, most, seed: sd, z, gap });
    Object.assign(T, r);
  } else {
    const w = style === 'caps' ? Math.max(W.pen, cap * 0.095) : style === 'label' ? Math.max(W.fine * 0.9, cap * 0.085) : Math.max(W.fine * 0.85, cap * 0.075);
    const r = q.write(T, { lps: lps ?? (style === 'caps' ? 12 : 20), most, w, z, gap });
    if (ink !== 'ink') for (const it of r.items) it.colour = ink;
    Object.assign(T, r);
    if (accent) {
      const marks = T.words.filter(wd => wd.accent);
      if (marks.length) {
        const fills = marks.map((wd, i) => swashUnder(wd, { colour, u, seed: `${sd}a${i}`, caps }));
        const f = q.fill(fills, { dur: Math.min(0.5, 0.18 * fills.length + 0.1), gap: 0.04, z });
        T.end = f.end;
      }
    }
  }
  return T;
}

/** A marker swash behind the lower half of a word (a highlight that does not cross it out). */
export function swashUnder(wd, { colour = 'accent', u = 10.8, seed = 'sw', caps = false } = {}) {
  const s = wd.size, h = caps ? s * 0.62 : s * 0.72;
  const y0 = wd.baseline + s * 0.08 - h * 0.35, y1 = wd.end + s * 0.08 - h * 0.35;
  const x0 = wd.x - s * 0.22, x1 = wd.x + wd.w + s * 0.28;
  const pts = [[x0, y0 + (hash(seed, 1) - 0.5) * s * 0.1], [lerp(x0, x1, 0.5), lerp(y0, y1, 0.5) - s * 0.05], [x1, y1 + (hash(seed, 2) - 0.5) * s * 0.12]];
  return swash(curve(pts, 6), { colour, w: h, seed, u });
}

// the skeleton of a set text as page polylines with lengths
function skeleton(T) {
  return T.strokes.map(s => {
    const pts = s.dot ? [[s.pts[0][0] - 0.01, s.pts[0][1]], [s.pts[1][0], s.pts[1][1]]] : s.pts;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] || 0.01, path: pathOf(pts, false), letter: s.letter };
  });
}
function partial(sk, L) {
  const p = new Path2D();
  p.moveTo(sk.pts[0][0], sk.pts[0][1]);
  for (let i = 1; i < sk.pts.length; i++) {
    if (sk.cum[i] <= L) p.lineTo(sk.pts[i][0], sk.pts[i][1]);
    else { const k = (L - sk.cum[i - 1]) / ((sk.cum[i] - sk.cum[i - 1]) || 1); p.lineTo(lerp(sk.pts[i - 1][0], sk.pts[i][0], k), lerp(sk.pts[i - 1][1], sk.pts[i][1], k)); break; }
  }
  return p;
}

/**
 * Hollow capitals: the pen goes round each letter (a ring the width of a fat stroke), then the
 * colour marker fills them, leaving a sliver of paper on the shadow side, then the grey marker
 * lays a shadow to the lower right. Three custom marks on `q`.
 */
function outline(q, T, { colour = 'accent', u = 10.8, lps = 13, most = Infinity, seed = 'o', z, gap = 0.05 }) {
  const cap = T.size * 1.42;
  const Wi = cap * 0.2, lw = Math.max(0.17 * u, cap * 0.034), Wo = Wi + 2 * lw;
  const sk = skeleton(T);
  const total = sk.reduce((a, s) => a + s.len, 0) || 1;
  const letters = new Set(T.strokes.map(s => s.letter)).size || 1;
  const dur = Math.min(letters / lps, most);
  const bx = T.box, pad = cap * 0.4;
  const area = [[bx.x - pad, bx.y - pad], [bx.x + bx.w + pad, bx.y - pad], [bx.x + bx.w + pad, bx.y + bx.h + pad], [bx.x - pad, bx.y + bx.h + pad]];
  const fillM = marker(area, { colour, w: Math.max(1.2 * u, cap * 0.2), angle: -0.95, loose: 0, seed: `${seed}f`, inset: -0.5 });
  const fillA = T.words.some(w => w.accent) ? marker(area, { colour: 'accent2', w: Math.max(1.2 * u, cap * 0.2), angle: -0.95, loose: 0, seed: `${seed}g`, inset: -0.5 }) : null;
  const shadeM = marker(area, { colour: 'grey', w: Math.max(1.2 * u, cap * 0.22), angle: 0.6, loose: 0, seed: `${seed}s`, inset: -0.5 });
  const d = cap * 0.075;
  const accentWord = sk.map(s => T.strokes.find(t => t.letter === s.letter)?.accent);
  // which strokes have been drawn by a progress k of the outline pass
  const drawn = (k) => {
    let L = k * total;
    const out = [];
    for (const s of sk) {
      if (L <= 0) break;
      out.push(L >= s.len ? s.path : partial(s, L));
      L -= s.len;
    }
    return out;
  };
  const screenBox = (P) => {
    const b = P.box(bx.x - pad * 1.5, bx.y - pad * 1.5, bx.w + pad * 3, bx.h + pad * 3);
    return [Math.floor(b.x), Math.floor(b.y), Math.ceil(b.w) + 2, Math.ceil(b.h) + 2];
  };
  const prep = (P, i) => {
    const c = P.scratch[i], g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const [x, y, w, h] = screenBox(P);
    g.clearRect(x, y, w, h);
    g.setTransform(P.z, 0, 0, P.z, P.ox, P.oy);
    g.lineCap = 'round'; g.lineJoin = 'round';
    return { c, g, box: [x, y, w, h] };
  };
  const blit = (P, s, op) => {
    const [x, y, w, h] = s.box;
    const g = P.g;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = op;
    if (w > 0 && h > 0) g.drawImage(s.c, x, y, w, h, x, y, w, h);
    g.restore();
  };
  const all = sk.map(s => s.path);
  // one path for all letters: destination-in must see them all at once
  const strokeAll = (g, paths, width, dx = 0, dy = 0) => {
    const comb = new Path2D();
    for (const p of paths) comb.addPath(p);
    g.save(); g.translate(dx, dy); g.lineWidth = width; g.strokeStyle = '#000';
    g.stroke(comb);
    g.restore();
  };
  const start = q.time + gap;
  q.time = start;
  // 1: the pen round every letter
  q.custom((P, k) => {
    const s = prep(P, 0), paths = drawn(k);
    s.g.lineWidth = Wo; s.g.strokeStyle = P.C.ink;
    for (const p of paths) s.g.stroke(p);
    s.g.globalCompositeOperation = 'destination-out';
    s.g.lineWidth = Wi;
    for (const p of paths) s.g.stroke(p);
    blit(P, s, 'source-over');
  }, { dur, z });
  // 2: the colour marker inside, a sliver of paper left on the lower right
  const fillAt = q.time;
  q.custom((P, k, time) => {
    const s = prep(P, 1);
    drawFillOn(s.g, fillM, k, P);
    s.g.globalCompositeOperation = 'destination-in';
    s.g.setTransform(P.z, 0, 0, P.z, P.ox, P.oy);
    const base = sk.filter((_, i) => !(fillA && accentWord[i])).map(x => x.path);
    strokeAll(s.g, base, Wi * 0.92, -Wi * 0.1, -Wi * 0.1);
    blit(P, s, 'multiply');
    if (fillA) {
      const s2 = prep(P, 1);
      drawFillOn(s2.g, fillA, k, P);
      s2.g.globalCompositeOperation = 'destination-in';
      s2.g.setTransform(P.z, 0, 0, P.z, P.ox, P.oy);
      strokeAll(s2.g, sk.filter((_, i) => accentWord[i]).map(x => x.path), Wi * 0.92, -Wi * 0.1, -Wi * 0.1);
      blit(P, s2, 'multiply');
    }
    void time;
  }, { dur: Math.min(0.9, 0.25 + dur * 0.35), z });
  // 3: the grey shadow, to the lower right of every letter
  q.custom((P, k) => {
    const s = prep(P, 2);
    drawFillOn(s.g, shadeM, k, P);
    s.g.globalCompositeOperation = 'destination-in';
    strokeAll(s.g, all, Wo, d, d);
    s.g.globalCompositeOperation = 'destination-out';
    strokeAll(s.g, all, Wo, 0, 0);
    blit(P, s, 'multiply');
  }, { dur: 0.45, z });
  return { start, end: q.time, fillAt, outline: { Wi, Wo } };
}

// draws a marker fill onto a scratch context with the page transform (multiply onto clear
// pixels lays the colour; passes over passes darken)
function drawFillOn(g, f, k, P) {
  g.setTransform(P.z, 0, 0, P.z, P.ox, P.oy);
  const Mk = { grey: 0.42, accent: 0.62, accent2: 0.56, pale: 0.22 };
  const hex = P.C[f.colour === 'pale' ? 'grey' : f.colour] ?? P.C.accent;
  const a = Mk[f.colour] ?? 0.6;
  g.save();
  g.fillStyle = hex;
  const L = f.len * k, w = f.w;
  for (let i = 0; i < f.passes.length; i++) {
    const [c0, c1] = f.cum[i];
    if (c0 >= L) break;
    const [A, B0] = f.passes[i];
    const t = clamp((L - c0) / (c1 - c0 || 1));
    const B = [lerp(A[0], B0[0], t), lerp(A[1], B0[1], t)];
    const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    g.globalCompositeOperation = i ? 'multiply' : 'source-over';
    g.globalAlpha = a;
    g.beginPath();
    g.moveTo(A[0] + nx, A[1] + ny); g.lineTo(B[0] + nx, B[1] + ny); g.lineTo(B[0] - nx, B[1] - ny); g.lineTo(A[0] - nx, A[1] - ny);
    g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * Capitals on a ribbon banner: a band with folded tails behind it, the band in a colour marker,
 * the tails darker, the fold in grey. (cx, cy) is the band's centre; `w` its width (0 = from the
 * text), `size` the height of the capitals. Returns {box, text: T, start, end}.
 */
export function banner(q, text, cx, cy, { size = 40, w = 0, colour = 'accent', u = q.u, seed = 'banner', tails = true, lps = 20, most = 0.9, z, maxW = 1e5 } = {}) {
  const xh = size / 1.42;
  const F = fit(text, { size: xh, min: xh * 0.6, width: (w || maxW) - size * 1.6, lines: 1, caps: true });
  const cap = F.size * 1.42;
  const bw = w || F.width + cap * 1.8, bh = cap * 2.05;
  const x = cx - bw / 2, y = cy - bh / 2;
  const W = pens(u);
  const d = bh * 0.34, L = bh * 1.0, n = bh * 0.38, f = d * 0.8;
  const wave = (k) => Math.sin(k * Math.PI * 2) * bh * 0.035;
  const top = [], bot = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; top.push([x + bw * k, y + wave(k)]); bot.push([x + bw * k, y + bh + wave(k)]); }
  const band = [...top, ...bot.slice().reverse()];
  const dd = doodle();
  if (tails) {
    for (const side of [-1, 1]) {
      const ex = side < 0 ? x : x + bw, s = side;
      const tail = [[ex - s * 0.0, y + d], [ex - s * L, y + d], [ex - s * (L - n), y + d + bh / 2], [ex - s * L, y + d + bh], [ex - s * f, y + d + bh], [ex, y + bh]];
      const fold = [[ex, y + bh + wave(side < 0 ? 0 : 1)], [ex - s * f, y + d + bh], [ex, y + d + bh * 0.62]];
      dd.ink.push(line(tail.slice(0, 5), { w: W.pen, seed: `${seed}t${side}`, u }));
      dd.ink.push(line([tail[4], tail[5]], { w: W.pen, seed: `${seed}f${side}`, u }));
      dd.fills.push(marker(tail, { colour, w: W.marker * 1.1, angle: 0.9 * s, seed: `${seed}tm${side}`, loose: 0.6 }));
      dd.shade.push(marker(tail, { colour: 'grey', w: W.marker * 1.1, angle: -0.5 * s, seed: `${seed}ts${side}`, loose: 0.4 }));
      dd.shade.push(marker(fold, { colour: 'grey', w: W.marker * 0.7, angle: 1.2 * s, seed: `${seed}fs${side}`, loose: 0 }));
    }
  }
  const knockBand = band;
  const out = doodle();
  out.knock.push(knockBand);
  out.ink.push(line(band, { w: W.pen, closed: true, seed: `${seed}b`, u, lap: 0.03 }));
  out.fills.push(marker(band, { colour, w: W.marker * 1.2, angle: -0.35, seed: `${seed}bm`, loose: 0.8 }));
  // the shadow under the band's lower edge
  out.shade.push(marker(band, { colour: 'grey', w: W.marker * 0.9, angle: 0.15, seed: `${seed}bs`, clip: [shift(band, bh * 0.07, bh * 0.1), band], loose: 0 }));
  const start = q.time;
  if (tails) put(q, dd, { dur: 0.26, fillDur: 0.16, shadeDur: 0.06, z });
  put(q, { ...out, fills: [], shade: [] }, { dur: 0.3, z });
  const T = setText(F, cx, y + (bh - cap) / 2 + bh * 0.01, { align: 'center', seed, slant: 0.02 });
  T.cap = cap;
  T.box = { ...T.box, size: cap };
  q.write(T, { lps, most, w: Math.max(W.pen, cap * 0.105), z });
  q.fill([...out.fills], { dur: 0.3, z });
  q.fill(out.shade, { dur: 0.12, z });
  return { box: { x: x - (tails ? L : 0), y, w: bw + (tails ? 2 * L : 0), h: bh + (tails ? d : 0) }, band: { x, y, w: bw, h: bh }, text: T, start, end: q.time };
}

// ---------------------------------------------------------------- containers

/** A box with rounded corners, a grey shadow to the lower right and an optional fill. */
export function box(x, y, w, h, { r = null, u = 10.8, shadow = true, fill = null, seed = 'box', pen = null, knock = true, lap = 0.05 } = {}) {
  const W = pens(u), rr = r ?? Math.min(w, h) * 0.08;
  const shape = rrect(x, y, w, h, rr);
  const d = doodle();
  if (knock) d.knock.push(shape);
  d.ink.push(line(shape, { w: pen ?? W.pen, closed: true, seed, u, lap }));
  if (fill) d.fills.push(marker(shape, { colour: fill, w: clamp(Math.min(w, h) * 0.2, 1.8 * u, 3.6 * u), angle: -0.7, seed: `${seed}f`, loose: 1, inset: 0.3 }));
  if (shadow) {
    const s = Math.max(0.9 * u, Math.min(w, h) * 0.05);
    d.shade.push(marker(shift(shape, s, s), { colour: 'grey', w: W.marker, angle: -0.8, seed: `${seed}s`, clip: [shift(shape, s, s), shape], loose: 0, inset: -0.3 }));
  }
  d.box = { x, y, w, h };
  return d;
}

/** A speech bubble with its tail pointing at (tx, ty). */
export function bubble(x, y, w, h, tx, ty, { u = 10.8, seed = 'bub', shadow = true, fill = null, think = false } = {}) {
  const W = pens(u), d = doodle();
  let shape;
  if (think) {
    // a thought: a cloud and three little circles toward the thinker
    shape = cloudPts(x + w / 2, y + h / 2, w / 2, h / 2, seed);
    for (let i = 0; i < 3; i++) {
      const k = 0.35 + i * 0.22, r = Math.min(w, h) * (0.07 - i * 0.017);
      const cx = lerp(x + w * 0.3, tx, k), cy = lerp(y + h, ty, k);
      d.ink.push(line(oval(cx, cy, r, r * 0.9, 20), { w: W.fine, closed: true, seed: `${seed}c${i}`, u }));
    }
  } else {
    const r = Math.min(w, h) * 0.32;
    const base = rrect(x, y, w, h, r);
    // the tail leaves the edge nearest the speaker
    const bx = clamp(tx, x + r + w * 0.08, x + w - r - w * 0.08), tw = Math.min(w * 0.14, h * 0.4);
    const below = ty > y + h, above = ty < y;
    if (below || above) {
      const ey = below ? y + h : y;
      shape = [];
      // walk the rounded rectangle and insert the tail on the bottom (or top) edge
      const pts = base;
      let inserted = false;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q2 = pts[(i + 1) % pts.length];
        shape.push(p);
        if (!inserted && Math.abs(p[1] - ey) < 0.5 && Math.abs(q2[1] - ey) < 0.5 && ((below && p[0] > bx && q2[0] < bx) || (above && p[0] < bx && q2[0] > bx))) {
          const dir = below ? -1 : 1;
          shape.push([bx - dir * tw / 2, ey], [tx, ty], [bx + dir * tw / 2, ey]);
          inserted = true;
        }
      }
      if (!inserted) shape = base;
    } else {
      // a tail from the side
      const left = tx < x, ex = left ? x : x + w, by = clamp(ty, y + r, y + h - r);
      shape = [];
      const pts = base;
      let inserted = false;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q2 = pts[(i + 1) % pts.length];
        shape.push(p);
        if (!inserted && Math.abs(p[0] - ex) < 0.5 && Math.abs(q2[0] - ex) < 0.5 && ((left && p[1] > by && q2[1] < by) || (!left && p[1] < by && q2[1] > by))) {
          const dir = left ? -1 : 1;
          shape.push([ex, by - dir * tw / 2], [tx, ty], [ex, by + dir * tw / 2]);
          inserted = true;
        }
      }
      if (!inserted) shape = base;
    }
  }
  d.knock.push(shape);
  d.ink.push(line(shape, { w: W.pen, closed: true, seed, u, lap: 0.04 }));
  if (fill) d.fills.push(marker(shape, { colour: fill, w: W.marker * 1.4, angle: -0.6, seed: `${seed}f`, loose: 1, inset: 0.4 }));
  if (shadow) {
    const s = 0.8 * u;
    d.shade.push(marker(shift(shape, s, s), { colour: 'grey', w: W.marker, angle: -0.8, seed: `${seed}s`, clip: [shift(shape, s, s), shape], loose: 0, inset: -0.3 }));
  }
  d.box = { x, y, w, h };
  return d;
}

/** A bumpy cloud outline round an ellipse. */
export function cloudPts(cx, cy, rx, ry, seed = 'cl', bumps = null) {
  const n = bumps ?? Math.max(7, Math.round((rx + ry) / Math.min(rx, ry) * 4));
  const out = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    const p0 = [cx + rx * Math.cos(a0), cy + ry * Math.sin(a0)], p1 = [cx + rx * Math.cos(a1), cy + ry * Math.sin(a1)];
    const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], ch = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const am = (a0 + a1) / 2, bulge = ch * (0.38 + 0.14 * hash(seed, i));
    const c = [m[0] + Math.cos(am) * bulge, m[1] + Math.sin(am) * bulge];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, s = 1 - t;
      out.push([s * s * p0[0] + 2 * s * t * c[0] + t * t * p1[0], s * s * p0[1] + 2 * s * t * c[1] + t * t * p1[1]]);
    }
  }
  return out;
}

/** A thought cloud (no tail) with a shadow. */
export function cloud(x, y, w, h, { u = 10.8, seed = 'cloud', fill = null, shadow = true } = {}) {
  const W = pens(u), d = doodle();
  const shape = cloudPts(x + w / 2, y + h / 2, w * 0.44, h * 0.4, seed);
  d.knock.push(shape);
  d.ink.push(line(shape, { w: W.pen, closed: true, seed, u, lap: 0.03 }));
  if (fill) d.fills.push(marker(shape, { colour: fill, w: W.marker * 1.4, angle: -0.6, seed: `${seed}f`, inset: 0.4 }));
  if (shadow) { const s = 0.8 * u; d.shade.push(marker(shift(shape, s, s), { colour: 'grey', w: W.marker, seed: `${seed}s`, clip: [shift(shape, s, s), shape], loose: 0, inset: -0.3 })); }
  d.box = { x, y, w, h };
  return d;
}

/** A round badge with a number or a letter: a ring, the marker inside, the figure in caps. */
export function badge(q, text, cx, cy, r, { colour = 'accent', u = q.u, seed = 'badge', z } = {}) {
  const W = pens(u), d = doodle();
  const shape = oval(cx, cy, r, r * 0.96, 36);
  d.knock.push(shape);
  d.ink.push(line(shape, { w: W.pen, closed: true, seed, u, lap: 0.12 }));
  d.fills.push(marker(shape, { colour, w: Math.max(W.marker * 0.9, r * 0.55), angle: -0.7, seed: `${seed}f`, loose: 0.5, inset: 0.25 }));
  const s = r * 0.16;
  d.shade.push(marker(shift(shape, s, s), { colour: 'grey', w: W.marker * 0.8, seed: `${seed}s`, clip: [shift(shape, s, s), shape], loose: 0, inset: -0.3 }));
  const res = put(q, { ...d, shade: [] }, { dur: 0.22, fillDur: 0.16, z });
  const T = letter(q, String(text), cx, cy - r * 0.42, { style: 'caps', size: r * 0.84, align: 'center', width: r * 1.6, seed: `${seed}t`, lps: 20, most: 0.25, z, accent: false });
  q.fill(d.shade, { dur: 0.1, z });
  return { box: { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r }, text: T, start: res.start, end: q.time };
}

/** A label tag (a card with a punched hole and a string). */
export function tag(x, y, w, h, { u = 10.8, seed = 'tag', fill = 'accent' } = {}) {
  const W = pens(u), d = doodle();
  const n = h * 0.42;
  const shape = [[x + n, y], [x + w, y], [x + w, y + h], [x + n, y + h], [x, y + h / 2]];
  d.knock.push(shape);
  d.ink.push(line(shape, { w: W.pen, closed: true, seed, u }));
  d.ink.push(line(oval(x + n * 0.75, y + h / 2, h * 0.09, h * 0.09, 16), { w: W.fine, closed: true, seed: `${seed}h`, u }));
  if (fill) d.fills.push(marker(shape, { colour: fill, w: W.marker * 1.2, angle: -0.5, seed: `${seed}f`, inset: 0.4 }));
  d.box = { x, y, w, h };
  return d;
}

// ---------------------------------------------------------------- connectors

/**
 * A hand-drawn arrow from a to b, bowed by `bend` (a fraction of its length, + to the left),
 * with an open head. `head` 'v' (two strokes), 'tri' (a filled triangle), 'none'.
 */
export function arrow(a, b, { bend = 0.18, u = 10.8, seed = 'ar', head = 'v', w = null, size = null, dash = null } = {}) {
  const W = pens(u), d = doodle();
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const c1 = [lerp(a[0], b[0], 0.3) + nx * L * bend, lerp(a[1], b[1], 0.3) + ny * L * bend];
  const c2 = [lerp(a[0], b[0], 0.72) + nx * L * bend * 0.9, lerp(a[1], b[1], 0.72) + ny * L * bend * 0.9];
  const pts = bez(a, c1, c2, b, 28);
  const lw = w ?? W.pen;
  d.ink.push(line(pts, { w: lw, seed, u, dash: dash ? [dash * u, dash * u * 0.8] : null }));
  const e = pts[pts.length - 1], p = pts[pts.length - 4];
  const ang = Math.atan2(e[1] - p[1], e[0] - p[0]), hs = size ?? Math.max(1.6 * u, Math.min(3 * u, L * 0.16));
  if (head === 'v') {
    d.ink.push(line([[e[0] - Math.cos(ang - 0.5) * hs, e[1] - Math.sin(ang - 0.5) * hs], e, [e[0] - Math.cos(ang + 0.5) * hs, e[1] - Math.sin(ang + 0.5) * hs]], { w: lw, seed: `${seed}h`, u, wob: 0.4 }));
  } else if (head === 'tri') {
    const tri = [e, [e[0] - Math.cos(ang - 0.42) * hs, e[1] - Math.sin(ang - 0.42) * hs], [e[0] - Math.cos(ang + 0.42) * hs, e[1] - Math.sin(ang + 0.42) * hs]];
    d.ink.push(line(tri, { w: lw, closed: true, seed: `${seed}h`, u, wob: 0.3 }));
    d.fills.push(marker(tri, { colour: 'accent', w: hs * 0.5, seed: `${seed}hf`, loose: 0.2 }));
  }
  d.box = bbox(pts);
  return d;
}

/** A fat block arrow from a to b, outlined in pen and filled with a marker, with a shadow. */
export function fatArrow(a, b, { width = null, u = 10.8, seed = 'fa', colour = 'accent', shadow = true } = {}) {
  const W = pens(u), d = doodle();
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
  const t = width ?? Math.max(2.2 * u, L * 0.3), hl = Math.min(L * 0.5, t * 1.35), hw = t * 1.0;
  const P = (s, o) => [a[0] + ux * s + nx * o, a[1] + uy * s + ny * o];
  const shape = [P(0, -t / 2), P(L - hl, -t / 2), P(L - hl, -hw), P(L, 0), P(L - hl, hw), P(L - hl, t / 2), P(0, t / 2)];
  d.knock.push(shape);
  d.ink.push(line(shape, { w: W.pen, closed: true, seed, u, lap: 0.04, start: 0.02 }));
  d.fills.push(marker(shape, { colour, w: W.marker * 1.2, angle: Math.atan2(uy, ux) + 1.2, seed: `${seed}f`, inset: 0.3 }));
  if (shadow) { const s = 0.7 * u; d.shade.push(marker(shift(shape, s, s), { colour: 'grey', w: W.marker, seed: `${seed}s`, clip: [shift(shape, s, s), shape], loose: 0, inset: -0.3 })); }
  d.box = bbox(shape);
  return d;
}

/** A dotted path (the way something travels). */
export function dotted(pts, { u = 10.8, seed = 'dt', w = null, gap = 1.1 } = {}) {
  const W = pens(u), d = doodle();
  d.ink.push(line(pts, { w: w ?? W.pen, seed, u, dash: [gap * 0.55 * u, gap * u] }));
  return d;
}

/** Short strokes round a point that say "look here". */
export function sparks(cx, cy, r, { u = 10.8, seed = 'sp', from = -2.6, to = -0.5, n = 4, len = 0.55 } = {}) {
  const W = pens(u), d = doodle();
  for (let i = 0; i < n; i++) {
    const a = lerp(from, to, n > 1 ? i / (n - 1) : 0.5) + (hash(seed, i) - 0.5) * 0.12;
    const r0 = r * (1 + 0.08 * hash(seed, 'r', i)), r1 = r0 + r * len * (0.8 + 0.4 * hash(seed, 'l', i));
    d.ink.push(line([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], { w: W.pen, seed: `${seed}${i}`, u, wob: 0.3 }));
  }
  return d;
}

/** A divider: a row of dots, a wave or a plain line. */
export function divider(x0, x1, y, { u = 10.8, seed = 'dv', style = 'wave' } = {}) {
  const W = pens(u), d = doodle();
  if (style === 'wave') {
    const pts = [], n = Math.max(8, Math.round((x1 - x0) / (1.2 * u)));
    for (let i = 0; i <= n * 4; i++) { const k = i / (n * 4); pts.push([lerp(x0, x1, k), y + Math.sin(k * n * Math.PI) * 0.45 * u]); }
    d.ink.push(line(pts, { w: W.fine, seed, u, wob: 0.3 }));
  } else if (style === 'dots') d.ink.push(line([[x0, y], [x1, y]], { w: W.pen, seed, u, dash: [0.12 * u, 1.1 * u] }));
  else d.ink.push(line([[x0, y], [x1, y]], { w: W.fine, seed, u }));
  return d;
}

/** A curly bracket from (x, y0) to (x, y1) opening to the right (or left with dir −1). */
export function bracket(x, y0, y1, { u = 10.8, seed = 'br', dir = 1 } = {}) {
  const W = pens(u), d = doodle(), h = y1 - y0, b = Math.min(2.2 * u, h * 0.12) * dir, m = (y0 + y1) / 2;
  const pts = [...bez([x + b, y0], [x, y0], [x + b, m - b * 0.2], [x, m], 10), ...bez([x, m], [x + b, m + b * 0.2], [x, y1], [x + b, y1], 10).slice(1)];
  d.ink.push(line(pts, { w: W.pen, seed, u }));
  return d;
}

/** A loose ring round something (a number, a word): one quick loop of the pen and a marker. */
export function ring(cx, cy, rx, ry, { u = 10.8, seed = 'ring', colour = null } = {}) {
  const W = pens(u), d = doodle();
  const pts = arc(cx, cy, rx, ry, -2.4, -2.4 + TAU * 1.12, 60).map(([x, y], i, all) => {
    const k = i / (all.length - 1);
    return [x + (k - 0.5) * rx * 0.1, y + Math.sin(k * Math.PI) * ry * 0.04];
  });
  d.ink.push(line(pts, { w: W.pen, seed, u, wob: 0.6 }));
  if (colour) d.fills.push(swash(pts.slice(0, Math.round(pts.length * 0.9)), { colour, w: 0.9 * u, seed: `${seed}m`, u }));
  return d;
}

// ---------------------------------------------------------------- icons

// Icons are drawn in a unit square (−0.5…0.5, y down) and placed by icon(). Each returns
// {ink: [[pts, closed?]], fill: [[poly, colour]], shade: [[poly, 'crescent' | 'flat']]}.
const U = {
  c: (cx, cy, r, n = 40) => oval(cx, cy, r, r, n),
  e: (cx, cy, rx, ry, n = 40) => oval(cx, cy, rx, ry, n),
  a: (cx, cy, r, a0, a1) => arc(cx, cy, r, r, a0, a1),
  rr: (x, y, w, h, r = 0.04) => rrect(x, y, w, h, r),
  cv: (...p) => curve(p, 6),
  lc: (...p) => loopCurve(p, 6),
  b: (p0, p1, p2, p3) => bez(p0, p1, p2, p3, 14),
};
const K = (pts) => [pts, true];      // a closed outline
const O = (pts) => [pts, false];     // an open line
const PI = Math.PI;

const ICONS = {
  bulb: () => {
    const glass = [...U.a(0, -0.12, 0.29, 2.02, 7.4)];
    return {
      ink: [O(glass), O([[-0.12, 0.14], [-0.12, 0.31]]), O([[0.12, 0.14], [0.12, 0.31]]), O([[-0.13, 0.22], [0.13, 0.22]]), O([[-0.13, 0.31], [0.13, 0.31]]),
        O(U.a(0, 0.31, 0.1, 0, PI)), O([[-0.06, 0.13], [-0.06, -0.03], [-0.03, -0.1], [0, -0.03], [0.03, -0.1], [0.06, -0.03], [0.06, 0.13]]),
        ...[-2.6, -2.1, -1.57, -1.04, -0.54].map(a => O([[Math.cos(a) * 0.37, -0.12 + Math.sin(a) * 0.37], [Math.cos(a) * 0.48, -0.12 + Math.sin(a) * 0.48]]))],
      fill: [[[...glass, [0, 0.16]], 'accent']], shade: [[U.c(0, -0.12, 0.29), 'crescent']],
    };
  },
  clock: () => ({
    ink: [K(U.c(0, 0.02, 0.42)), O([[0, 0.02], [0, -0.26]]), O([[0, 0.02], [0.19, 0.11]]), ...[0, 1, 2, 3].map(k => { const a = k * PI / 2; return O([[Math.cos(a) * 0.33, 0.02 + Math.sin(a) * 0.33], [Math.cos(a) * 0.39, 0.02 + Math.sin(a) * 0.39]]); }),
      O([[-0.3, -0.42], [-0.18, -0.36]]), O([[0.3, -0.42], [0.18, -0.36]])],
    fill: [[U.c(0, 0.02, 0.42), 'accent2']], shade: [[U.c(0, 0.02, 0.42), 'crescent']],
  }),
  heart: () => {
    const h = [...U.b([0, -0.2], [-0.12, -0.44], [-0.5, -0.34], [-0.42, -0.04]), ...U.b([-0.42, -0.04], [-0.34, 0.16], [-0.1, 0.28], [0, 0.4]).slice(1),
      ...U.b([0, 0.4], [0.1, 0.28], [0.34, 0.16], [0.42, -0.04]).slice(1), ...U.b([0.42, -0.04], [0.5, -0.34], [0.12, -0.44], [0, -0.2]).slice(1)];
    return { ink: [K(h), O(U.a(-0.2, -0.16, 0.1, 3.6, 4.4))], fill: [[h, 'accent']], shade: [[h, 'crescent']] };
  },
  star: () => { const s = starPts(0, 0.04, 0.48, 0.21); return { ink: [K(s)], fill: [[s, 'accent']], shade: [[s, 'crescent']] }; },
  globe: () => {
    const land1 = U.lc([-0.26, -0.2], [-0.08, -0.3], [0.02, -0.16], [-0.06, 0.02], [-0.2, 0.06], [-0.3, -0.06]);
    const land2 = U.lc([0.12, 0.08], [0.3, 0.02], [0.34, 0.18], [0.2, 0.3], [0.08, 0.22]);
    return {
      ink: [K(U.c(0, 0, 0.42)), K(land1), K(land2), O(U.a(0, -0.62, 0.62, 1.06, 2.08)), O(U.a(0, 0.62, 0.62, 4.2, 5.22))],
      fill: [[U.c(0, 0, 0.42), 'accent2'], [land1, 'accent'], [land2, 'accent']], shade: [[U.c(0, 0, 0.42), 'crescent']],
    };
  },
  house: () => {
    const body = [[-0.32, -0.02], [0.32, -0.02], [0.32, 0.42], [-0.32, 0.42]];
    const roof = [[-0.44, 0.02], [0, -0.38], [0.44, 0.02]];
    return {
      ink: [K(body), O(roof), O([[0.17, -0.22], [0.17, -0.36], [0.27, -0.36], [0.27, -0.13]]), K([[-0.09, 0.16], [0.07, 0.16], [0.07, 0.42], [-0.09, 0.42]]), K([[0.14, 0.08], [0.26, 0.08], [0.26, 0.2], [0.14, 0.2]]), O([[0.2, 0.08], [0.2, 0.2]])],
      fill: [[[[-0.44, 0.02], [0, -0.38], [0.44, 0.02], [0.32, -0.02], [-0.32, -0.02]], 'accent'], [[[-0.09, 0.16], [0.07, 0.16], [0.07, 0.42], [-0.09, 0.42]], 'accent2']],
      shade: [[body, 'crescent']],
    };
  },
  chart: () => {
    const bars = [[-0.28, 0.14], [-0.04, -0.06], [0.2, -0.26]].map(([x, top]) => [[x, top], [x + 0.16, top], [x + 0.16, 0.4], [x, 0.4]]);
    return {
      ink: [O([[-0.42, -0.44], [-0.42, 0.4], [0.46, 0.4]]), ...bars.map(K), O([[-0.34, 0.0], [-0.08, -0.16], [0.08, -0.12], [0.36, -0.42]]), O([[0.22, -0.43], [0.36, -0.42], [0.35, -0.29]])],
      fill: bars.map(b => [b, 'accent']), shade: bars.map(b => [b, 'crescent']),
    };
  },
  coin: () => {
    const c = U.c(0, 0, 0.42);
    return {
      ink: [K(c), K(U.c(0, 0, 0.31)), O(U.a(0.04, 0, 0.17, 0.75, 5.53)), O([[-0.2, -0.04], [0.06, -0.04]]), O([[-0.2, 0.06], [0.04, 0.06]])],
      fill: [[c, 'accent']], shade: [[c, 'crescent']],
    };
  },
  leaf: () => {
    const shape = [...U.b([-0.38, 0.38], [-0.44, -0.1], [-0.05, -0.44], [0.4, -0.4]), ...U.b([0.4, -0.4], [0.44, 0.05], [0.1, 0.44], [-0.38, 0.38]).slice(1)];
    return {
      ink: [K(shape), O([[-0.46, 0.46], [-0.38, 0.38], [0.26, -0.26]]), O([[-0.12, 0.12], [-0.12, -0.12]]), O([[-0.12, 0.12], [0.1, 0.14]]), O([[0.06, -0.06], [0.06, -0.26]]), O([[0.06, -0.06], [0.26, -0.04]])],
      fill: [[shape, 'accent2']], shade: [[shape, 'crescent']],
    };
  },
  drop: () => {
    const d = [...U.b([0, -0.46], [0.12, -0.26], [0.32, -0.04], [0.32, 0.14]), ...U.a(0, 0.14, 0.32, 0, PI).slice(1), ...U.b([-0.32, 0.14], [-0.32, -0.04], [-0.12, -0.26], [0, -0.46]).slice(1)];
    return { ink: [K(d), O(U.a(0, 0.14, 0.2, 2.2, 2.9))], fill: [[d, 'accent2']], shade: [[d, 'crescent']] };
  },
  sun: () => ({
    ink: [K(U.c(0, 0, 0.21)), ...Array.from({ length: 9 }, (_, k) => { const a = k * TAU / 9 - 1.2; return O([[Math.cos(a) * 0.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.46, Math.sin(a) * 0.46]]); })],
    fill: [[U.c(0, 0, 0.21), 'accent']], shade: [[U.c(0, 0, 0.21), 'crescent']],
  }),
  cloud: () => { const c = cloudPts(0, 0.06, 0.4, 0.22, 'icl', 7); return { ink: [K(c)], fill: [[c, 'pale']], shade: [[c, 'crescent']] }; },
  gear: () => {
    const p = [];
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      for (const [da, r] of [[-0.2, 0.32], [-0.13, 0.44], [0.13, 0.44], [0.2, 0.32], [0.39, 0.32]]) p.push([Math.cos(a + da) * r, Math.sin(a + da) * r]);
    }
    return { ink: [K(p), K(U.c(0, 0, 0.12))], fill: [[p, 'pale']], shade: [[p, 'crescent']] };
  },
  book: () => {
    const left = [[0, -0.26], ...U.b([0, -0.26], [-0.16, -0.36], [-0.32, -0.36], [-0.46, -0.3]).slice(1), [-0.46, 0.32], ...U.b([-0.46, 0.32], [-0.3, 0.26], [-0.14, 0.28], [0, 0.36]).slice(1)];
    const right = left.map(([x, y]) => [-x, y]);
    return {
      ink: [K(left), K(right), ...[-0.18, -0.06, 0.06].map(y => O([[-0.38, y], [-0.08, y + 0.03]])), ...[-0.18, -0.06].map(y => O([[0.08, y + 0.03], [0.38, y]]))],
      fill: [[[[-0.5, 0.36], [0, 0.42], [0.5, 0.36], [0.5, 0.26], [-0.5, 0.26]], 'accent2'], [[[0.2, -0.33], [0.3, -0.34], [0.3, -0.12], [0.25, -0.17], [0.2, -0.12]], 'accent']],
      shade: [[right, 'crescent']],
    };
  },
  phone: () => {
    const b = U.rr(-0.22, -0.44, 0.44, 0.88, 0.08), s = U.rr(-0.16, -0.34, 0.32, 0.62, 0.02);
    return { ink: [K(b), K(s), K(U.c(0, 0.36, 0.035, 12)), O([[-0.05, -0.39], [0.05, -0.39]])], fill: [[s, 'accent2']], shade: [[b, 'crescent']] };
  },
  mail: () => {
    const r = [[-0.44, -0.26], [0.44, -0.26], [0.44, 0.3], [-0.44, 0.3]];
    return { ink: [K(r), O([[-0.44, -0.26], [0, 0.06], [0.44, -0.26]]), O([[-0.44, 0.3], [-0.1, 0.02]]), O([[0.44, 0.3], [0.1, 0.02]])], fill: [[r, 'accent']], shade: [[r, 'crescent']] };
  },
  magnifier: () => {
    const lens = U.c(-0.1, -0.1, 0.28), d = Math.SQRT1_2;
    const h = [[0.1 + 0.05 * d, 0.1 - 0.05 * d], [0.44 + 0.06 * d, 0.44 - 0.06 * d], [0.44 - 0.06 * d, 0.44 + 0.06 * d], [0.1 - 0.05 * d, 0.1 + 0.05 * d]];
    return { ink: [K(lens), K(U.c(-0.1, -0.1, 0.22)), K(h), O(U.a(-0.1, -0.1, 0.15, 3.6, 4.5))], fill: [[lens, 'accent2'], [h, 'accent']], shade: [[lens, 'crescent']] };
  },
  target: () => {
    const c1 = U.c(-0.04, 0.04, 0.42), c2 = U.c(-0.04, 0.04, 0.28), c3 = U.c(-0.04, 0.04, 0.13);
    return {
      ink: [K(c1), K(c2), K(c3), O([[0.46, -0.46], [-0.02, 0.02]]), O([[0.46, -0.46], [0.46, -0.32]]), O([[0.46, -0.46], [0.32, -0.46]]), O([[0.38, -0.38], [0.38, -0.26]]), O([[0.38, -0.38], [0.26, -0.38]])],
      fill: [[c1, 'accent'], [c3, 'accent']], shade: [[c1, 'crescent']], clipFill: [[c1, c2], null],
    };
  },
  flag: () => {
    const f = [[-0.3, -0.42], ...U.cv([-0.3, -0.42], [-0.06, -0.48], [0.14, -0.36], [0.4, -0.42]).slice(1), [0.4, -0.04], ...U.cv([0.4, -0.04], [0.14, 0.02], [-0.06, -0.1], [-0.3, -0.04]).slice(1)];
    return { ink: [O([[-0.32, 0.46], [-0.31, -0.46]]), K(f), O(U.e(-0.31, 0.46, 0.14, 0.03, 16))], fill: [[f, 'accent']], shade: [[f, 'crescent']] };
  },
  key: () => {
    const ring = U.c(-0.24, 0, 0.18);
    return { ink: [K(ring), K(U.c(-0.24, 0, 0.06, 16)), O([[-0.06, 0], [0.44, 0]]), O([[0.3, 0], [0.3, 0.15]]), O([[0.39, 0], [0.39, 0.11]])], fill: [[ring, 'accent']], shade: [[ring, 'crescent']] };
  },
  lock: () => {
    const b = U.rr(-0.3, -0.04, 0.6, 0.48, 0.07);
    return { ink: [O([[-0.19, -0.04], ...U.a(0, -0.16, 0.19, PI, TAU).slice(1, -1), [0.19, -0.04]]), K(b), K(U.c(0, 0.15, 0.05, 14)), O([[0, 0.19], [0, 0.3]])], fill: [[b, 'accent']], shade: [[b, 'crescent']] };
  },
  trophy: () => {
    const cup = [[-0.26, -0.38], [0.26, -0.38], ...U.b([0.26, -0.38], [0.26, -0.06], [0.12, 0.08], [0, 0.08]).slice(1), ...U.b([0, 0.08], [-0.12, 0.08], [-0.26, -0.06], [-0.26, -0.38]).slice(1)];
    const base = [[-0.18, 0.28], [0.18, 0.28], [0.18, 0.42], [-0.18, 0.42]];
    return {
      ink: [K(cup), O(U.a(-0.3, -0.24, 0.1, 1.2, 4.6)), O(U.a(0.3, -0.24, 0.1, -1.46, 1.94)), O([[-0.04, 0.08], [-0.05, 0.28]]), O([[0.04, 0.08], [0.05, 0.28]]), K(base)],
      fill: [[cup, 'accent'], [base, 'accent2']], shade: [[cup, 'crescent']],
    };
  },
  battery: () => {
    const b = U.rr(-0.42, -0.2, 0.76, 0.4, 0.05);
    const bars = [-0.34, -0.12, 0.1].map(x => [[x, -0.12], [x + 0.16, -0.12], [x + 0.16, 0.12], [x, 0.12]]);
    return { ink: [K(b), K([[0.34, -0.08], [0.43, -0.08], [0.43, 0.08], [0.34, 0.08]]), ...bars.map(K)], fill: bars.map(x => [x, 'accent2']), shade: [[b, 'crescent']] };
  },
  bolt: () => {
    const p = [[0.1, -0.47], [-0.24, 0.04], [-0.02, 0.04], [-0.12, 0.47], [0.26, -0.08], [0.03, -0.08], [0.18, -0.47]];
    return { ink: [K(p)], fill: [[p, 'accent']], shade: [[p, 'crescent']] };
  },
  tree: () => {
    const crown = cloudPts(0, -0.16, 0.36, 0.28, 'tree', 8);
    return { ink: [K(crown), O([[-0.06, 0.46], [-0.04, 0.06]]), O([[0.06, 0.46], [0.05, 0.06]]), O([[0.05, 0.16], [0.16, 0.04]]), O([[-0.18, 0.46], [0.2, 0.46]])], fill: [[crown, 'accent2']], shade: [[crown, 'crescent']] };
  },
  car: () => {
    const body = [[-0.46, 0.16], [-0.46, -0.02], [-0.3, -0.06], [-0.16, -0.26], [0.16, -0.26], [0.3, -0.06], [0.46, -0.02], [0.46, 0.16]];
    return {
      ink: [K(body), K(U.c(-0.26, 0.18, 0.11, 18)), K(U.c(0.26, 0.18, 0.11, 18)), K([[-0.12, -0.2], [-0.02, -0.2], [-0.02, -0.07], [-0.22, -0.07]]), K([[0.04, -0.2], [0.13, -0.2], [0.23, -0.07], [0.04, -0.07]])],
      fill: [[body, 'accent']], shade: [[body, 'crescent']],
    };
  },
  bike: () => ({
    ink: [K(U.c(-0.27, 0.16, 0.2, 28)), K(U.c(0.27, 0.16, 0.2, 28)), O([[-0.27, 0.16], [-0.04, 0.16], [0.17, -0.1], [-0.14, -0.1], [-0.04, 0.16]]), O([[0.17, -0.1], [0.27, 0.16]]), O([[0.14, -0.2], [0.17, -0.1]]), O([[0.08, -0.22], [0.22, -0.22]]), O([[-0.16, -0.18], [-0.12, -0.1]]), O([[-0.22, -0.18], [-0.08, -0.18]])],
    fill: [[U.c(-0.04, 0.16, 0.05, 12), 'accent']], shade: [],
  }),
  cup: () => {
    const body = [[-0.28, -0.14], [0.2, -0.14], [0.16, 0.36], [-0.24, 0.36]];
    return { ink: [K(body), O(U.a(0.26, 0.08, 0.13, -1.4, 1.5)), O(U.cv([-0.12, -0.24], [-0.06, -0.32], [-0.12, -0.42])), O(U.cv([0.04, -0.24], [0.1, -0.32], [0.04, -0.44])), O([[-0.34, 0.42], [0.26, 0.42]])], fill: [[body, 'accent']], shade: [[body, 'crescent']] };
  },
  pencil: () => {
    const d = [Math.SQRT1_2, -Math.SQRT1_2], n = [Math.SQRT1_2, Math.SQRT1_2], P = (s, o) => [d[0] * s + n[0] * o, d[1] * s + n[1] * o];
    const body = [P(-0.3, -0.09), P(0.42, -0.09), P(0.42, 0.09), P(-0.3, 0.09)];
    const tip = [P(-0.3, -0.09), P(-0.52, 0), P(-0.3, 0.09)];
    return { ink: [K(body), K(tip), O([P(0.3, -0.09), P(0.3, 0.09)]), O([P(-0.44, -0.03), P(-0.44, 0.03)])], fill: [[body, 'accent']], shade: [[body, 'crescent']] };
  },
  speech: () => {
    const b = [...U.rr(-0.42, -0.36, 0.84, 0.56, 0.16).slice(0, 14), [0.02, 0.2], [-0.2, 0.42], [-0.12, 0.2], ...U.rr(-0.42, -0.36, 0.84, 0.56, 0.16).slice(14)];
    return { ink: [K(b), O([[-0.26, -0.16], [0.26, -0.16]]), O([[-0.26, -0.02], [0.12, -0.02]])], fill: [[b, 'accent2']], shade: [[b, 'crescent']] };
  },
  question: () => {
    const c = U.c(0, 0, 0.44);
    return { ink: [K(c), O([...U.a(0, -0.1, 0.15, PI * 1.05, PI * 2.25), [0, 0.1]]), O([[0, 0.24], [0.005, 0.25]])], fill: [[c, 'accent']], shade: [[c, 'crescent']] };
  },
  warning: () => {
    const t = [[0, -0.44], [0.46, 0.38], [-0.46, 0.38]];
    return { ink: [K(t), O([[0, -0.16], [0, 0.12]]), O([[0, 0.24], [0.005, 0.25]])], fill: [[t, 'accent']], shade: [[t, 'crescent']] };
  },
  brain: () => {
    const b = cloudPts(0, -0.02, 0.4, 0.3, 'brain', 9);
    return { ink: [K(b), O([[0, -0.3], [0.01, 0.26]]), O(U.cv([-0.3, -0.04], [-0.18, -0.12], [-0.08, -0.02])), O(U.cv([-0.24, 0.12], [-0.12, 0.08], [-0.06, 0.16])), O(U.cv([0.08, -0.14], [0.18, -0.04], [0.3, -0.1])), O(U.cv([0.08, 0.1], [0.2, 0.16], [0.28, 0.08]))], fill: [[b, 'accent']], shade: [[b, 'crescent']] };
  },
  eye: () => {
    const e = [...U.b([-0.46, 0], [-0.2, -0.32], [0.2, -0.32], [0.46, 0]), ...U.b([0.46, 0], [0.2, 0.3], [-0.2, 0.3], [-0.46, 0]).slice(1)];
    const iris = U.c(0, -0.01, 0.17);
    return { ink: [K(e), K(iris), K(U.c(0, -0.01, 0.06, 14)), O([[-0.2, -0.3], [-0.24, -0.38]]), O([[0, -0.32], [0, -0.42]]), O([[0.2, -0.3], [0.24, -0.38]])], fill: [[iris, 'accent2']], shade: [[e, 'crescent']] };
  },
  mountain: () => {
    const m = [[-0.48, 0.36], [-0.14, -0.32], [0.06, 0.02], [0.22, -0.16], [0.48, 0.36]];
    const snow = [[-0.25, -0.1], [-0.14, -0.32], [-0.03, -0.1], [-0.08, -0.06], [-0.14, -0.12], [-0.2, -0.06]];
    return { ink: [K(m), O([[-0.25, -0.1], [-0.2, -0.06], [-0.14, -0.12], [-0.08, -0.06], [-0.03, -0.1]])], fill: [[m, 'pale'], [[[0.06, 0.02], [0.22, -0.16], [0.48, 0.36], [0.2, 0.36]], 'accent2']], shade: [[m, 'crescent']], cut: [snow] };
  },
  wave: () => {
    const w = (y, a) => Array.from({ length: 25 }, (_, i) => { const x = -0.46 + i * 0.92 / 24; return [x, y + Math.sin(i / 24 * TAU * 1.5 + a) * 0.07]; });
    const top = w(-0.12, 0), sea = [...top, [0.46, 0.4], [-0.46, 0.4]];
    return { ink: [O(top), O(w(0.08, 1.2)), O(w(0.28, 2.4))], fill: [[sea, 'accent2']], shade: [] };
  },
  fish: () => {
    const body = [...U.b([0.44, 0], [0.24, -0.26], [-0.08, -0.26], [-0.22, 0]), ...U.b([-0.22, 0], [-0.08, 0.26], [0.24, 0.26], [0.44, 0]).slice(1)];
    const tail = [[-0.2, 0], [-0.46, -0.2], [-0.4, 0], [-0.46, 0.2]];
    return { ink: [K(body), K(tail), K(U.c(0.26, -0.05, 0.035, 12)), O(U.a(0.3, 0.02, 0.14, 2.3, 3.9))], fill: [[body, 'accent'], [tail, 'accent']], shade: [[body, 'crescent']] };
  },
  bird: () => {
    const body = U.lc([-0.36, 0.06], [-0.1, -0.12], [0.14, -0.18], [0.3, -0.12], [0.28, 0.08], [0.06, 0.22], [-0.2, 0.18]);
    const wing = [[-0.12, -0.04], [0.1, -0.08], [-0.02, -0.38]];
    return { ink: [K(body), K(wing), O([[0.3, -0.12], [0.44, -0.08], [0.29, -0.02]]), K(U.c(0.2, -0.1, 0.025, 10)), O([[0.0, 0.2], [0.0, 0.36]]), O([[0.08, 0.18], [0.1, 0.36]])], fill: [[body, 'accent2'], [wing, 'accent2']], shade: [[body, 'crescent']] };
  },
  flower: () => {
    const petals = Array.from({ length: 6 }, (_, k) => { const a = k * TAU / 6 - PI / 2; return oval(Math.cos(a) * 0.17, -0.12 + Math.sin(a) * 0.17, 0.12, 0.08, 20).map(([x, y]) => { const dx = x - Math.cos(a) * 0.17, dy = y + 0.12 - Math.sin(a) * 0.17; return [Math.cos(a) * 0.17 + dx * Math.cos(a) - dy * Math.sin(a), -0.12 + Math.sin(a) * 0.17 + dx * Math.sin(a) + dy * Math.cos(a)]; }); });
    const leaf = [...U.b([0, 0.3], [0.1, 0.18], [0.26, 0.18], [0.3, 0.22]), ...U.b([0.3, 0.22], [0.24, 0.32], [0.1, 0.34], [0, 0.3]).slice(1)];
    return { ink: [...petals.map(K), K(U.c(0, -0.12, 0.08, 16)), O([[0, -0.04], [0.01, 0.46]]), K(leaf)], fill: [...petals.map(p => [p, 'accent']), [leaf, 'accent2']], shade: [] };
  },
  calendar: () => {
    const r = [[-0.4, -0.32], [0.4, -0.32], [0.4, 0.42], [-0.4, 0.42]];
    const head = [[-0.4, -0.32], [0.4, -0.32], [0.4, -0.12], [-0.4, -0.12]];
    const cells = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) cells.push(O([[-0.28 + i * 0.18, -0.02 + j * 0.15], [-0.26 + i * 0.18, -0.02 + j * 0.15]]));
    return { ink: [K(r), O([[-0.4, -0.12], [0.4, -0.12]]), O([[-0.2, -0.42], [-0.2, -0.24]]), O([[0.2, -0.42], [0.2, -0.24]]), ...cells, O(U.a(0.08, 0.13, 0.09, -2.4, 4.2))], fill: [[head, 'accent']], shade: [[r, 'crescent']] };
  },
  hourglass: () => {
    const g = [[-0.26, -0.38], [0.26, -0.38], [0.04, 0], [0.26, 0.38], [-0.26, 0.38], [-0.04, 0]];
    const sand = [[-0.2, 0.34], [0.2, 0.34], [0.0, 0.16]];
    return { ink: [K(g), O([[-0.34, -0.44], [0.34, -0.44]]), O([[-0.34, 0.44], [0.34, 0.44]]), O([[0, 0.02], [0, 0.18]])], fill: [[sand, 'accent'], [[[-0.12, -0.2], [0.12, -0.2], [0.02, -0.04], [-0.02, -0.04]], 'accent']], shade: [[g, 'crescent']] };
  },
  shield: () => {
    const s = U.lc([0, -0.44], [0.34, -0.32], [0.32, 0.08], [0, 0.44], [-0.32, 0.08], [-0.34, -0.32]);
    return { ink: [K(s), O([[-0.16, 0.0], [-0.04, 0.12], [0.18, -0.14]])], fill: [[s, 'accent2']], shade: [[s, 'crescent']] };
  },
  pin: () => {
    const p = [...U.a(0, -0.14, 0.28, 2.6, 6.82), ...U.b([0.24, 0.0], [0.18, 0.18], [0.04, 0.3], [0, 0.44]).slice(1), ...U.b([0, 0.44], [-0.04, 0.3], [-0.18, 0.18], [-0.24, 0.0]).slice(1)];
    return { ink: [K(p), K(U.c(0, -0.14, 0.1, 18))], fill: [[p, 'accent']], shade: [[U.e(0.02, 0.46, 0.16, 0.04, 20), 'flat']] };
  },
  rocket: () => {
    const body = [...U.b([0, -0.46], [0.16, -0.32], [0.18, -0.06], [0.15, 0.22]), [-0.15, 0.22], ...U.b([-0.15, 0.22], [-0.18, -0.06], [-0.16, -0.32], [0, -0.46]).slice(1)];
    const fl = [[-0.16, 0.04], [-0.32, 0.3], [-0.15, 0.22]], fr = [[0.16, 0.04], [0.32, 0.3], [0.15, 0.22]];
    const flame = [[-0.1, 0.24], [0, 0.48], [0.1, 0.24]];
    return { ink: [K(body), K(fl), K(fr), K(U.c(0, -0.12, 0.07, 16)), O(flame)], fill: [[fl, 'accent'], [fr, 'accent'], [flame, 'accent'], [U.c(0, -0.12, 0.07, 16), 'accent2']], shade: [[body, 'crescent']] };
  },
  people: () => {
    const bust = (x, y, s) => [U.c(x, y - 0.18 * s, 0.11 * s, 20), [...U.a(x, y + 0.2 * s, 0.22 * s, PI, TAU)]];
    const a = bust(-0.24, 0.08, 1), b = bust(0.24, 0.08, 1), c = bust(0, 0.02, 1.15);
    const sh = (p) => [...p, [p[p.length - 1][0], p[0][1]]];
    return { ink: [K(a[0]), O(a[1]), K(b[0]), O(b[1]), K(c[0]), O(c[1])], fill: [[sh(a[1]), 'accent2'], [sh(b[1]), 'accent2'], [sh(c[1]), 'accent']], shade: [] };
  },
  check: () => { const c = U.c(0, 0, 0.42); return { ink: [K(c), O([[-0.2, 0.02], [-0.05, 0.18], [0.24, -0.18]])], fill: [[c, 'accent2']], shade: [[c, 'crescent']] }; },
  cross: () => { const c = U.c(0, 0, 0.42); return { ink: [K(c), O([[-0.16, -0.16], [0.16, 0.16]]), O([[0.16, -0.16], [-0.16, 0.16]])], fill: [[c, 'accent']], shade: [[c, 'crescent']] }; },
  bee: (lift = 0) => {
    const body = U.e(-.04,.08,.3,.2);
    // Rotate the forewings about the thorax. A narrower pair sits behind.
    const wing = (length, a) => oval(0, -length/2, .085, length/2, 28).map(([x,y]) =>
      [.06 + x * Math.cos(a) - y * Math.sin(a), -.085 + x * Math.sin(a) + y * Math.cos(a)]);
    const A = wing(.38, -.93 + .25 * lift), B = wing(.31, -.13 + .22 * lift);
    const stripes = [-.21,-.055,.10].flatMap(x => [0,.03].map(dx =>
      O(U.cv([x+dx,-.083], [x-.09+dx,.076], [x+dx,.236]))));
    const legs = [-.12,.025,.17].map(x => O([[x,.267],[x-.027,.335],[x-.097,.343]]));
    const head = U.c(.319,-.004,.129,26);
    return {
      ink: [K(A), K(B), K(body), ...stripes, K(head), ...legs,
        O([[-.34,.1],[-.44,.12],[-.333,.063]]),
        O(U.cv([.36,-.1],[.38,-.24],[.46,-.28])), K(U.c(.46,-.28,.018,8)),
        O(U.cv([.3,-.1],[.26,-.24],[.3,-.3])), K(U.c(.3,-.3,.018,8)),
        K(U.c(.36,-.027,.023,12)), O(U.cv([.348,.045],[.39,.097],[.43,.042]))],
      fill: [[body,'accent'],[head,'accent'],[A,'accent2'],[B,'accent2']],
      shade: [[body,'crescent']],
    };
  },
  jar: () => {
    const j = U.rr(-0.28, -0.24, 0.56, 0.68, 0.1), lid = [[-0.22, -0.4], [0.22, -0.4], [0.22, -0.24], [-0.22, -0.24]];
    const label = U.rr(-0.18, -0.04, 0.36, 0.24, 0.03);
    return { ink: [K(j), K(lid), K(label), O([[-0.1, 0.08], [0.1, 0.08]])], fill: [[U.rr(-0.26, -0.12, 0.52, 0.54, 0.08), 'accent'], [lid, 'accent2']], shade: [[j, 'crescent']], cut: [label] };
  },
  plant: () => {
    const pot = [[-0.24, 0.1], [0.24, 0.1], [0.18, 0.46], [-0.18, 0.46]];
    const l1 = [...U.b([0, -0.1], [-0.1, -0.2], [-0.3, -0.24], [-0.38, -0.16]), ...U.b([-0.38, -0.16], [-0.3, -0.04], [-0.12, -0.04], [0, -0.1]).slice(1)];
    const l2 = l1.map(([x, y]) => [-x, y - 0.14]);
    return { ink: [K(pot), O([[-0.28, 0.1], [0.28, 0.1]]), O([[0, 0.1], [0, -0.3]]), K(l1), K(l2)], fill: [[pot, 'accent'], [l1, 'accent2'], [l2, 'accent2']], shade: [[pot, 'crescent']] };
  },
  factory: () => {
    const b = [[-0.46, 0.42], [-0.46, -0.04], [-0.22, -0.2], [-0.22, -0.04], [0.02, -0.2], [0.02, -0.04], [0.2, -0.16], [0.2, -0.4], [0.32, -0.4], [0.32, -0.08], [0.46, -0.08], [0.46, 0.42]];
    const smoke = cloudPts(0.3, -0.48, 0.13, 0.06, 'smk', 5);
    return { ink: [K(b), ...[-0.34, -0.12, 0.1, 0.3].map(x => K([[x, 0.12], [x + 0.1, 0.12], [x + 0.1, 0.24], [x, 0.24]])), K(smoke)], fill: [[b, 'accent2'], [smoke, 'pale']], shade: [[b, 'crescent']] };
  },
  truck: () => {
    const box2 = [[-0.46, -0.24], [0.12, -0.24], [0.12, 0.2], [-0.46, 0.2]], cab = [[0.12, -0.1], [0.32, -0.1], [0.46, 0.04], [0.46, 0.2], [0.12, 0.2]];
    return { ink: [K(box2), K(cab), K(U.c(-0.3, 0.24, 0.09, 16)), K(U.c(0.3, 0.24, 0.09, 16)), K([[0.2, -0.04], [0.3, -0.04], [0.38, 0.04], [0.2, 0.04]])], fill: [[box2, 'accent'], [cab, 'accent2']], shade: [[box2, 'crescent']] };
  },
  laptop: () => {
    const scr = U.rr(-0.32, -0.36, 0.64, 0.46, 0.03), inner = U.rr(-0.26, -0.3, 0.52, 0.34, 0.01);
    const base = [[-0.32, 0.12], [0.32, 0.12], [0.44, 0.3], [-0.44, 0.3]];
    return { ink: [K(scr), K(inner), K(base), O([[-0.08, 0.22], [0.08, 0.22]])], fill: [[inner, 'accent2'], [base, 'pale']], shade: [[scr, 'crescent']] };
  },
  apple: () => {
    const a = [...U.b([0, -0.22], [-0.2, -0.36], [-0.46, -0.24], [-0.4, 0.04]), ...U.b([-0.4, 0.04], [-0.34, 0.34], [-0.12, 0.46], [0, 0.38]).slice(1), ...U.b([0, 0.38], [0.12, 0.46], [0.34, 0.34], [0.4, 0.04]).slice(1), ...U.b([0.4, 0.04], [0.46, -0.24], [0.2, -0.36], [0, -0.22]).slice(1)];
    const leaf = [...U.b([0.02, -0.3], [0.08, -0.44], [0.22, -0.46], [0.28, -0.42]), ...U.b([0.28, -0.42], [0.2, -0.3], [0.1, -0.28], [0.02, -0.3]).slice(1)];
    return { ink: [K(a), O([[0, -0.22], [-0.02, -0.4]]), K(leaf)], fill: [[a, 'accent'], [leaf, 'accent2']], shade: [[a, 'crescent']] };
  },
  thermometer: () => {
    const t = [...U.a(0, -0.3, 0.09, PI, TAU), [0.09, 0.14], ...U.a(0, 0.26, 0.17, -1.02, 4.16).slice(1), [-0.09, 0.14]];
    return { ink: [K(t), ...[-0.24, -0.12, 0].map(y => O([[0.14, y], [0.24, y]]))], fill: [[[...U.c(0, 0.26, 0.11, 20)], 'accent'], [[[-0.04, 0.2], [0.04, 0.2], [0.04, -0.1], [-0.04, -0.1]], 'accent']], shade: [] };
  },
  atom: () => {
    const rot = (pts, a) => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    const o = U.e(0, 0, 0.46, 0.15);
    return { ink: [K(o), K(rot(o, PI / 3)), K(rot(o, -PI / 3)), K(U.c(0, 0, 0.07, 14))], fill: [[U.c(0, 0, 0.07, 14), 'accent'], [U.c(0.46, 0, 0.04, 10), 'accent2']], shade: [] };
  },
  puzzle: () => {
    const p = [[-0.36, -0.36], [-0.06, -0.36], ...U.a(0, -0.38, 0.09, 3.6, 5.82).map(([x, y]) => [x, y - 0.04]), [0.06, -0.36], [0.36, -0.36], [0.36, -0.06], ...U.a(0.42, 0, 0.09, -2.0, 2.0), [0.36, 0.06], [0.36, 0.36], [-0.36, 0.36]];
    return { ink: [K(p)], fill: [[p, 'accent2']], shade: [[p, 'crescent']] };
  },
  bag: () => {
    const b = [...U.b([-0.12, -0.18], [-0.44, 0.0], [-0.44, 0.42], [0, 0.42]), ...U.b([0, 0.42], [0.44, 0.42], [0.44, 0.0], [0.12, -0.18]).slice(1)];
    return { ink: [K(b), O([[-0.12, -0.18], [-0.2, -0.38], [0.2, -0.38], [0.12, -0.18]]), O([[-0.16, -0.18], [0.16, -0.18]]), O(U.a(0.04, 0.14, 0.13, 0.75, 5.53)), O([[-0.16, 0.1], [0.04, 0.1]]), O([[-0.16, 0.18], [0.02, 0.18]])], fill: [[b, 'accent']], shade: [[b, 'crescent']] };
  },
  wheat: () => {
    const grains = [];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const y = -0.3 + i * 0.13, cx = s * 0.08, g = U.e(cx, y, 0.07, 0.04, 14).map(([x, yy]) => { const dx = x - cx, dy = yy - y, a = s * -0.7; return [cx + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)]; });
      grains.push(g);
    }
    return { ink: [O([[0, -0.44], [0.02, 0.46]]), ...grains.map(K)], fill: grains.map(g => [g, 'accent']), shade: [] };
  },
  office: () => {
    const b = [[-0.3, -0.44], [0.3, -0.44], [0.3, 0.44], [-0.3, 0.44]];
    const win = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) win.push([[-0.2 + i * 0.15, -0.34 + j * 0.16], [-0.12 + i * 0.15, -0.34 + j * 0.16], [-0.12 + i * 0.15, -0.24 + j * 0.16], [-0.2 + i * 0.15, -0.24 + j * 0.16]]);
    return { ink: [K(b), ...win.map(K), K([[-0.06, 0.3], [0.06, 0.3], [0.06, 0.44], [-0.06, 0.44]])], fill: [[b, 'pale'], ...win.filter((_, i) => i % 3 !== 1).map(w => [w, 'accent'])], shade: [[b, 'crescent']] };
  },
  school: () => {
    const b = [[-0.42, -0.04], [0.42, -0.04], [0.42, 0.42], [-0.42, 0.42]], roof = [[-0.48, 0], [0, -0.28], [0.48, 0]];
    return { ink: [K(b), O(roof), O([[0, -0.28], [0, -0.46]]), K([[0, -0.46], [0.16, -0.42], [0, -0.37]]), K(U.c(0, -0.1, 0.06, 14)), K([[-0.08, 0.2], [0.08, 0.2], [0.08, 0.42], [-0.08, 0.42]]), ...[-0.3, 0.18].map(x => K([[x, 0.08], [x + 0.12, 0.08], [x + 0.12, 0.2], [x, 0.2]]))], fill: [[[...roof, [0.42, -0.04], [-0.42, -0.04]], 'accent'], [[[0, -0.46], [0.16, -0.42], [0, -0.37]], 'accent2']], shade: [[b, 'crescent']] };
  },
  boat: () => {
    const hull = [[-0.44, 0.12], [0.44, 0.12], [0.3, 0.32], [-0.32, 0.32]], sail = [[0.0, -0.44], [0.0, 0.06], [0.3, 0.06]], sail2 = [[-0.04, -0.34], [-0.04, 0.06], [-0.28, 0.06]];
    return { ink: [K(hull), K(sail), K(sail2), O(Array.from({ length: 13 }, (_, i) => [-0.48 + i * 0.08, 0.42 + Math.sin(i * 1.4) * 0.025]))], fill: [[hull, 'accent'], [sail, 'pale'], [sail2, 'accent2']], shade: [[hull, 'crescent']] };
  },
  plane: () => {
    const p = [[0.46, -0.02], [0.38, 0.03], [0.06, 0.03], [-0.14, 0.36], [-0.24, 0.36], [-0.12, 0.03], [-0.32, 0.03], [-0.4, 0.14], [-0.46, 0.14], [-0.42, -0.02], [-0.46, -0.18], [-0.4, -0.18], [-0.32, -0.07], [-0.12, -0.07], [-0.24, -0.4], [-0.14, -0.4], [0.06, -0.07], [0.38, -0.07]];
    return { ink: [K(p)], fill: [[p, 'accent2']], shade: [[p, 'crescent']] };
  },
  train: () => {
    const b = U.rr(-0.3, -0.42, 0.6, 0.72, 0.12), w = U.rr(-0.22, -0.32, 0.44, 0.26, 0.03);
    return { ink: [K(b), K(w), K(U.c(-0.15, 0.14, 0.05, 12)), K(U.c(0.15, 0.14, 0.05, 12)), O([[-0.2, 0.3], [-0.32, 0.46]]), O([[0.2, 0.3], [0.32, 0.46]]), O([[-0.4, 0.46], [0.4, 0.46]])], fill: [[b, 'accent'], [w, 'accent2']], shade: [[b, 'crescent']] };
  },
  hive: () => {
    // a woven skep: a dome of coils on a board, a dark door
    const dome = [[-0.4, 0.34], ...arc(0, 0.34, 0.4, 0.74, PI, TAU, 26).slice(1, -1), [0.4, 0.34]];
    const rings = [0.12, -0.08, -0.24].map(y => { const k = Math.sqrt(Math.max(0, 1 - ((0.34 - y) / 0.74) ** 2)); return O([[-0.4 * k, y], [0.4 * k, y + 0.01]]); });
    const door = [...arc(0, 0.3, 0.09, 0.09, PI, TAU, 10), [0.09, 0.34], [-0.09, 0.34]];
    return {
      ink: [K(dome), ...rings, K(door), O([[-0.48, 0.36], [0.48, 0.35]]), O([[-0.44, 0.44], [0.44, 0.43]])],
      fill: [[dome, 'accent']], shade: [[dome, 'crescent']], cut: [door],
    };
  },
  person: () => ({ ink: [], fill: [], shade: [], person: true }),
};

const ALIASES = {
  bulb: 'idea idee glühbirne gluehbirne lampe licht einfall inspiration kreativ creative',
  clock: 'time uhr zeit stunde stunden dauer minute minuten schnell fast',
  heart: 'love herz liebe gesundheit health gefühl gefuehl emotion',
  star: 'stern favorit best beste qualität quality',
  globe: 'world erde welt global planet international länder laender',
  house: 'home haus zuhause wohnung wohnen dorf',
  chart: 'growth diagramm wachstum statistik daten data zahlen numbers umsatz trend',
  coin: 'money euro geld münze muenze kosten cost preis price zahlen pay bezahlen',
  leaf: 'blatt natur nature öko oeko bio grün gruen umwelt environment',
  drop: 'water tropfen wasser regen rain flüssig fluessig',
  sun: 'sonne sommer summer wärme waerme heat solar licht',
  cloud: 'wolke wolken wetter weather himmel',
  gear: 'zahnrad technik settings einstellung einstellungen prozess process mechanik maschine machine',
  book: 'buch bücher buecher lesen read wissen knowledge lernen learn studium',
  phone: 'smartphone handy telefon app mobil mobile anruf call',
  mail: 'letter brief e-mail email post nachricht message newsletter',
  magnifier: 'search lupe suche suchen research forschung analyse analysis finden find',
  target: 'goal ziel zielscheibe fokus focus treffer',
  flag: 'fahne flagge meilenstein milestone',
  key: 'schlüssel schluessel lösung loesung solution zugang access',
  lock: 'schloss sicherheit security privat privacy datenschutz passwort password',
  trophy: 'pokal sieg win erfolg success gewinner winner gewinnen',
  battery: 'akku batterie laden charge speicher storage',
  bolt: 'energy energie strom power blitz elektrizität elektrizitaet electricity',
  tree: 'baum bäume baeume wald forest park holz wood allee obstbaum obstbäume hecke',
  car: 'auto verkehr traffic fahren drive',
  bike: 'bicycle fahrrad rad radfahren cycling',
  cup: 'coffee kaffee tasse pause break tee tea',
  pencil: 'stift bleistift schreiben write notiz notes zeichnen draw skizze sketch',
  speech: 'talk sprechen reden gespräch gespraech dialog feedback kommunikation communication chat sagen',
  question: 'frage fragen warum why wieso weshalb rätsel raetsel',
  warning: 'achtung warnung gefahr danger risiko risk vorsicht caution',
  brain: 'gehirn hirn denken think gedächtnis gedaechtnis memory kopf mind',
  eye: 'auge augen sehen see blick vision beobachten watch',
  mountain: 'berg berge alpen gipfel peak herausforderung challenge',
  wave: 'welle wellen meer sea ozean ocean küste kueste bach fluss see teich river lake strom',
  fish: 'fisch fische',
  bird: 'vogel vögel voegel fliegen',
  flower: 'blume blumen blüte blüten bluete blueten nektar nectar wiese wiesen blumenwiese garten',
  calendar: 'kalender datum date termin woche week tag day jahr year monat month',
  hourglass: 'sanduhr warten wait geduld patience deadline frist',
  shield: 'schild schutz protection sicher safe abwehr',
  pin: 'ort place location standort karte map adresse',
  rocket: 'rakete launch start raumfahrt space',
  people: 'team menschen gruppe group leute gemeinschaft community gesellschaft society wir',
  check: 'ok yes ja richtig right erledigt done fertig',
  cross: 'no nein falsch wrong fehler error mistake',
  bee: 'biene bienen insekt insekten insect sammlerin sammlerinnen arbeiterin',
  jar: 'glas honig honey vorrat honigglas',
  plant: 'pflanze pflanzen keim sprout wachsen grow topf samen seed',
  factory: 'fabrik industrie industry produktion production werk',
  truck: 'lkw lastwagen lieferung delivery transport logistik logistics',
  laptop: 'computer pc rechner digital internet online code software programm',
  apple: 'apfel obst fruit essen food ernährung ernaehrung',
  thermometer: 'temperatur temperature fieber klima climate hitze grad',
  atom: 'physik physics wissenschaft science chemie chemistry molekül molekuel',
  puzzle: 'teil piece zusammenhang baustein',
  bag: 'moneybag geldsack budget finanzen finance sparen save',
  wheat: 'weizen getreide grain landwirtschaft farm ernte harvest brot bread acker feld felder raps',
  office: 'büro buero firma company unternehmen gebäude gebaeude building stadt city',
  school: 'schule unterricht klasse bildung education uni universität universitaet',
  boat: 'boot schiff ship segeln hafen harbour harbor',
  plane: 'flugzeug fliegen flight reise travel urlaub',
  train: 'zug bahn bahnhof station',
  hive: 'bienenstock stock beehive hive bienenkorb imker imkerei',
};
const LOOKUP = new Map();
for (const [k, v] of Object.entries(ALIASES)) { LOOKUP.set(k, k); for (const w of v.split(/\s+/)) if (!LOOKUP.has(w)) LOOKUP.set(w, k); }

/** The icon for a word ("Wasser", "idea", "kaffee"), or `fallback` when none fits. */
export function iconName(word, fallback = 'star') {
  const w = String(word ?? '').toLocaleLowerCase('de-DE').trim();
  if (!w) return fallback;
  if (ICONS[w]) return w;
  if (LOOKUP.has(w)) return LOOKUP.get(w);
  for (const part of w.split(/[^a-zäöüß-]+/)) if (LOOKUP.has(part)) return LOOKUP.get(part);
  // a compound noun: "Regenwasser" ends in "wasser"
  for (const [k, v] of LOOKUP) if (k.length >= 4 && w.endsWith(k)) return v;
  return fallback;
}

/** Every icon's name. */
export const iconNames = () => Object.keys(ICONS).filter(n => n !== 'person');

/**
 * An icon at (cx, cy), `s` wide, as a drawing: the pen outline, its marker fills (colour
 * names may be swapped with `swap: {accent: 'accent2'}`), a grey crescent on its shadow side.
 */
export function icon(name, cx, cy, s, { u = 10.8, seed = null, swap = null, pen = null, shade = true, lift = 0 } = {}) {
  const key = ICONS[name] ? name : iconName(name);
  const def = key === 'bee' ? ICONS.bee(lift) : ICONS[key]();
  const sd = seed ?? `${key}${cx.toFixed(0)}${cy.toFixed(0)}`;
  const W = pens(u);
  const map = ([x, y]) => [cx + x * s, cy + y * s];
  const d = doodle();
  const lw = pen ?? clamp(s * 0.03, W.fine, W.bold);
  def.ink.forEach(([pts, closed], i) => d.ink.push(line(pts.map(map), { w: lw, closed, seed: `${sd}i${i}`, u: Math.min(u, s * 0.12), lap: 0.08 })));
  const mw = clamp(s * 0.13, 0.8 * u, 2.6 * u);
  def.fill.forEach(([pts, colour], i) => {
    const c = swap?.[colour] ?? colour;
    const clipSpec = def.clipFill?.[i];
    const poly = pts.map(map);
    const cut = def.cut ? def.cut.map(p => p.map(map)) : null;
    // the marker sits a little up and left of the line, as a quick fill does
    const off = shift(poly, -s * 0.02, -s * 0.015);
    d.fills.push(marker(off, { colour: c, w: mw, angle: -0.75 + (hash(sd, i) - 0.5) * 0.3, seed: `${sd}f${i}`, loose: 0.8, inset: 0.15, clip: clipSpec ? clipSpec.map(p => p.map(map)) : cut ? [poly, ...cut] : null }));
  });
  if (shade) def.shade.forEach(([pts, mode], i) => {
    const poly = pts.map(map);
    if (mode === 'flat') d.shade.push(marker(poly, { colour: 'grey', w: mw, seed: `${sd}s${i}`, loose: 0.3 }));
    else { const dd = s * 0.07; d.shade.push(marker(poly, { colour: 'grey', w: mw, angle: 0.7, seed: `${sd}s${i}`, clip: [poly, shift(poly, -dd, -dd)], loose: 0, inset: -0.4 })); }
  });
  d.box = { x: cx - s / 2, y: cy - s / 2, w: s, h: s };
  d.name = key;
  return d;
}

// ---------------------------------------------------------------- people

const POSES = {
  //            right elbow, right hand,   left elbow,     left hand,      legs
  stand: { r: [[0.22, -0.5], [0.25, -0.36]], l: [[-0.22, -0.5], [-0.25, -0.36]] },
  wave: { r: [[0.3, -0.74], [0.38, -0.94]], l: [[-0.22, -0.5], [-0.25, -0.36]], waves: true },
  point: { r: [[0.33, -0.63], [0.52, -0.66]], l: [[-0.28, -0.5], [-0.17, -0.42]] },
  cheer: { r: [[0.3, -0.8], [0.36, -1.0]], l: [[-0.3, -0.8], [-0.36, -1.0]], mood: 'wow' },
  think: { r: [[0.24, -0.5], [0.07, -0.73]], l: [[-0.06, -0.46], [0.2, -0.5]], mood: 'neutral', thinking: true },
  present: { r: [[0.32, -0.66], [0.48, -0.8]], l: [[-0.22, -0.5], [-0.25, -0.36]] },
  shrug: { r: [[0.28, -0.54], [0.38, -0.68]], l: [[-0.28, -0.54], [-0.38, -0.68]], mood: 'neutral' },
  sign: { r: [[0.24, -0.84], [0.2, -1.04]], l: [[-0.24, -0.84], [-0.2, -1.04]] },
  walk: { r: [[0.2, -0.5], [0.3, -0.4]], l: [[-0.18, -0.52], [-0.26, -0.4]], walk: true },
  carry: { r: [[0.26, -0.5], [0.34, -0.58]], l: [[0.0, -0.5], [0.18, -0.56]] },
};

/**
 * A bean person: a round head with a face, a body like a bean in a marker colour, arms and
 * legs in single pen lines. Feet at (x, y), `h` tall. `pose` one of stand, wave, point, cheer,
 * think, present, shrug, sign, walk, carry; `mood` happy, neutral, wow, sad; `hair` none,
 * spiky, bob, bun, cap; `colour` the marker of the body; `flip` mirrors left to right.
 * Returns a drawing whose `hand` is where the right hand is (for a sign, a pointer, a thing).
 */
export function person(x, y, h, { pose = 'stand', mood = null, hair = null, colour = 'accent2', flip = false, u = 10.8, seed = 'p' } = {}) {
  const P = POSES[pose] ?? POSES.stand;
  const fx = flip ? -1 : 1;
  const map = ([px, py]) => [x + px * h * fx, y + py * h];
  const W = pens(u), lw = clamp(h * 0.028, W.fine, W.pen * 1.2);
  const d = doodle();
  const L = (pts, s, closed = false) => d.ink.push(line(pts.map(map), { w: lw, closed, seed: `${seed}${s}`, u: Math.min(u, h * 0.1), lap: 0.1, wob: 0.6 }));
  const head = U.c(0, -0.84, 0.13, 30);
  const body = loopCurve([[-0.09, -0.712], [0, -0.722], [0.09, -0.712], [0.14, -0.665], [0.168, -0.56], [0.196, -0.43], [0.172, -0.335], [0, -0.308], [-0.172, -0.335], [-0.196, -0.43], [-0.168, -0.56], [-0.14, -0.665]], 4);
  d.knock.push(body.map(map), head.map(map));
  // legs: planted feet, or a stride
  if (P.walk) {
    L([[-0.07, -0.32], [-0.13, -0.15], [-0.2, 0]], 'll'); L([[-0.2, 0], [-0.27, 0.0]], 'lf');
    L([[0.07, -0.32], [0.1, -0.15], [0.16, 0]], 'rl'); L([[0.16, 0], [0.24, -0.01]], 'rf');
  } else {
    L([[-0.07, -0.32], [-0.09, 0]], 'll'); L([[-0.09, 0], [-0.17, 0]], 'lf');
    L([[0.07, -0.32], [0.09, 0]], 'rl'); L([[0.09, 0], [0.17, 0]], 'rf');
  }
  L(body, 'b', true);
  L(head, 'h', true);
  // arms from the shoulders, with a small round hand
  for (const side of ['r', 'l']) {
    const sx = side === 'r' ? 0.135 : -0.135;
    const [el, hd] = P[side];
    L([[sx, -0.655], el, hd], side);
    L(U.c(hd[0], hd[1], 0.028, 10), `${side}h`, true);
  }
  // the face looks the way the person feels
  const m = mood ?? P.mood ?? 'happy';
  L([[-0.05, -0.865], [-0.048, -0.85]], 'e1'); L([[0.045, -0.865], [0.047, -0.85]], 'e2');
  if (m === 'happy') L(U.a(0, -0.84, 0.055, 0.5, 2.64), 'm');
  else if (m === 'wow') L(U.e(0, -0.79, 0.03, 0.035, 14), 'm', true);
  else if (m === 'sad') L(U.a(0, -0.75, 0.05, -2.5, -0.64), 'm');
  else L([[-0.035, -0.785], [0.035, -0.79]], 'm');
  // hair
  const hs = hair ?? ['spiky', 'bob', 'bun', 'none', 'cap'][Math.floor(hash(seed, 'hair') * 5)];
  if (hs === 'spiky') L([[-0.1, -0.93], [-0.07, -1.02], [-0.03, -0.96], [0.01, -1.04], [0.04, -0.96], [0.09, -1.01], [0.1, -0.93]], 'hs');
  else if (hs === 'bob') L([...U.a(0, -0.86, 0.155, 2.9, 6.5)], 'hb');
  else if (hs === 'bun') { L(U.c(0, -1.02, 0.055, 16), 'hn', true); L(U.a(0, -0.86, 0.14, 3.6, 5.8), 'hl'); }
  else if (hs === 'cap') { L([[-0.13, -0.9], ...U.a(0, -0.9, 0.13, PI, TAU).slice(1), [0.22, -0.9]], 'hc'); }
  if (P.waves) { L([[0.46, -0.98], [0.5, -0.9]], 'w1'); L([[0.48, -1.06], [0.55, -1.0]], 'w2'); }
  if (P.thinking) { L(U.c(0.24, -1.06, 0.03, 10), 't1', true); L(U.c(0.32, -1.16, 0.045, 12), 't2', true); }
  // the marker on the body, a ground shadow
  const bodyW = body.map(map);
  d.fills.push(marker(shift(bodyW, -h * 0.012, -h * 0.01), { colour, w: clamp(h * 0.09, 0.8 * u, 2.2 * u), angle: -1.1, seed: `${seed}bf`, loose: 0.6, inset: 0.1 }));
  const dd = h * 0.03;
  d.shade.push(marker(bodyW, { colour: 'grey', w: clamp(h * 0.07, 0.7 * u, 1.8 * u), angle: 0.6, seed: `${seed}bs`, clip: [bodyW, shift(bodyW, -dd * fx, -dd)], loose: 0, inset: -0.4 }));
  d.shade.push(marker(U.e(0.02, 0.01, 0.24, 0.03, 18).map(map), { colour: 'grey', w: clamp(h * 0.04, 0.5 * u, 1.2 * u), angle: 0, seed: `${seed}g`, loose: 0.3, strength: 0.7 }));
  d.box = { x: x - 0.4 * h, y: y - 1.08 * h, w: 0.8 * h, h: 1.08 * h };
  d.hand = map(P.r[1]);
  d.handL = map(P.l[1]);
  d.head = map([0, -0.84]);
  return d;
}

// ---------------------------------------------------------------- charts

/** A value with its unit, the German way ("80 %", "2,5 kg"). */
export function valueText(v, unit = '', { decimals = null, locale = 'de-DE' } = {}) {
  const d = decimals ?? (Math.abs(v) < 10 && Math.round(v) !== v ? 1 : 0);
  const n = Number(v).toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const un = String(unit ?? '').trim();
  return un ? `${n} ${un}` : n;
}

/**
 * A bar chart drawn by hand in the page box `B` {x, y, w, h}: a base line, bars outlined in pen
 * and filled with a marker (the largest in the accent, the rest in the second colour), a grey
 * shadow beside each, the value over each bar in capitals and its label in the note hand. With
 * `horizontal` the bars run to the right, label above, value at the end. Lays it on `q` bar by
 * bar and returns {bars: [{x, y, w, h, item}], labels, values, top, start, end}.
 */
export function bars(q, items, B, { unit = '', u = q.u, seed = 'bars', horizontal = false, decimals = null, z, per = 0.55 } = {}) {
  const W = pens(u), n = Math.max(1, items.length);
  const max = Math.max(...items.map(it => Math.abs(it.value)), 1e-9);
  const top = items.reduce((b, it, i) => (Math.abs(it.value) > Math.abs(items[b].value) ? i : b), 0);
  const start = q.time, out = { bars: [], labels: [], values: [], top };
  const valSize = horizontal ? clamp(B.h / n * 0.26, 2.2 * u, 4.6 * u) : clamp(B.w / n * 0.2, 2.2 * u, 5 * u);
  const labSize = horizontal ? clamp(B.h / n * 0.17, 1.9 * u, 3 * u) : clamp(B.w / n * 0.11, 1.9 * u, 3 * u);
  if (!horizontal) {
    const labH = labSize * 2 * 1.6 + 1.5 * u, valH = valSize * 1.9;
    const base = B.y + B.h - labH, full = base - (B.y + valH);
    const slot = B.w / n, bw = Math.min(slot * 0.56, 16 * u);
    put(q, { ...doodle(), ink: [line([[B.x - 1.5 * u, base], [B.x + B.w + 1.5 * u, base + 0.2 * u]], { w: W.pen, seed: `${seed}base`, u })] }, { dur: 0.35, z });
    items.forEach((it, i) => {
      const h = Math.max(0.6 * u, full * Math.abs(it.value) / max);
      const x = B.x + slot * (i + 0.5) - bw / 2, y = base - h;
      const d = doodle(), shape = [[x, base], [x, y], [x + bw, y], [x + bw, base]];
      d.knock.push(shape);
      d.ink.push(line(shape, { w: W.pen, seed: `${seed}b${i}`, u, lap: 0 }));
      d.fills.push(marker(shift(shape, -0.25 * u, -0.2 * u), { colour: i === top ? 'accent' : 'accent2', w: clamp(bw * 0.3, 1.4 * u, 3.2 * u), angle: -1.05, seed: `${seed}f${i}`, loose: 0.7, inset: 0.2 }));
      const s = Math.min(1.2 * u, bw * 0.12), sh = [[x + bw, y + s], [x + bw + s, y + s], [x + bw + s, base], [x + bw, base]];
      d.shade.push(marker(sh, { colour: 'grey', w: s * 1.6, angle: 1.3, seed: `${seed}s${i}`, loose: 0, inset: -0.2 }));
      put(q, d, { dur: per * 0.45, fillDur: per * 0.4, shadeDur: 0.08, z });
      const V = letter(q, valueText(it.value, unit, { decimals }), x + bw / 2, y - valSize * 1.55, { style: 'caps', size: valSize, align: 'center', width: slot * 1.1, lps: 18, most: 0.3, seed: `${seed}v${i}`, z, accent: false });
      const Lb = letter(q, it.label, x + bw / 2, base + 1.3 * u, { style: 'note', size: labSize, align: 'center', width: slot * 0.94, lines: 2, lps: 30, most: 0.4, seed: `${seed}l${i}`, z, accent: false });
      out.bars.push({ x, y, w: bw, h, item: it }); out.values.push(V); out.labels.push(Lb);
    });
  } else {
    const valW = valSize * 4.6, row = B.h / n, bh = Math.min(row * 0.38, 9 * u), full = B.w - valW;
    put(q, { ...doodle(), ink: [line([[B.x, B.y - 1 * u], [B.x - 0.2 * u, B.y + B.h + 0.5 * u]], { w: W.pen, seed: `${seed}base`, u })] }, { dur: 0.35, z });
    items.forEach((it, i) => {
      const len = Math.max(0.6 * u, full * Math.abs(it.value) / max);
      const ly = B.y + row * i + row * 0.1, y = ly + labSize * 1.42 + 1.1 * u, x = B.x;
      const Lb = letter(q, it.label, x + 1.2 * u, ly, { style: 'note', size: labSize, width: B.w - 2 * u, lines: 1, lps: 30, most: 0.4, seed: `${seed}l${i}`, z, accent: false });
      const d = doodle(), shape = [[x, y], [x + len, y], [x + len, y + bh], [x, y + bh]];
      d.knock.push(shape);
      d.ink.push(line(shape, { w: W.pen, seed: `${seed}b${i}`, u, lap: 0 }));
      d.fills.push(marker(shift(shape, -0.2 * u, -0.25 * u), { colour: i === top ? 'accent' : 'accent2', w: clamp(bh * 0.32, 1.4 * u, 3 * u), angle: -0.5, seed: `${seed}f${i}`, loose: 0.7, inset: 0.2 }));
      const s = Math.min(1.1 * u, bh * 0.14), sh = [[x + s, y + bh], [x + len + s, y + bh], [x + len + s, y + bh + s], [x + s, y + bh + s]];
      d.shade.push(marker(sh, { colour: 'grey', w: s * 1.6, angle: 0.2, seed: `${seed}s${i}`, loose: 0, inset: -0.2 }));
      put(q, d, { dur: per * 0.45, fillDur: per * 0.4, shadeDur: 0.08, z });
      const V = letter(q, valueText(it.value, unit, { decimals }), x + len + 1.6 * u, y + (bh - valSize) / 2, { style: 'caps', size: valSize, width: valW, lps: 18, most: 0.3, seed: `${seed}v${i}`, z, accent: false });
      out.bars.push({ x, y, w: len, h: bh, item: it }); out.values.push(V); out.labels.push(Lb);
    });
  }
  out.start = start; out.end = q.time;
  return out;
}

// ---------------------------------------------------------------- a note

/** The size a text will take in a lettering style, without laying it: {w, h, n, size}. */
export function textSize(text, { style = 'note', size = 40, width = 1e5, lines = 1, min = null } = {}) {
  const caps = style !== 'note', xh = size / 1.42;
  const F = fit(text, { size: xh, min: (min ?? size * 0.62) / 1.42, width, lines, caps, leading: style === 'outline' ? 2.05 : null });
  return { w: F.width, h: F.height, n: F.lines.length, size: F.size * 1.42 };
}

const KINDS = ['banner', 'bubble', 'box', 'ring', 'cloud', 'plain'];

/**
 * One note of a page in the page box `B` {x, y, w, h}: a heading, an icon and a line or two of
 * text, in a container that changes from note to note: `banner` (a card with the heading on a
 * ribbon over its top edge), `bubble` (the text in a speech bubble from the icon), `box` (a
 * card with a grey shadow), `ring` (the icon in a marker ring, outlined heading), `cloud` (a
 * thought cloud round the icon), `plain` (outlined heading over a wavy rule). Laid on `q` in
 * the note-taker's order: container, heading, icon, text, colour, shadow (at the pace of `q`).
 * Returns the parts and {box, start, end}.
 */
export function note(q, { heading = '', icon: ic = '', text = '' }, B, { u = q.u, kind = 'box', colour = 'accent', seed = 'note', z } = {}) {
  const pace = 1;
  const start = q.time;
  const side = B.w / B.h > 1.28;
  const pad = clamp(Math.min(B.w, B.h) * 0.075, 1.6 * u, 3.2 * u);
  const ts = clamp(side ? Math.min(B.w * 0.05, B.h * 0.1) : Math.min(B.w * 0.07, B.h * 0.06), 2 * u, 3.2 * u);
  const headStyle = kind === 'ring' || kind === 'plain' || kind === 'cloud' ? 'outline' : 'caps';
  const hs = headStyle === 'outline' ? ts * 1.75 : ts * 1.45;
  const name = (ic && iconName(ic, null)) || iconName(heading, null) || iconName(text, 'star');
  const other = colour === 'accent' ? 'accent2' : 'accent';
  const res = { kind, B, start, shade: null };
  const P = t => Math.max(0.05, t * pace);
  // the container: where the note goes on the page
  let inner = { x: B.x + pad, y: B.y + pad, w: B.w - 2 * pad, h: B.h - 2 * pad };
  if (kind === 'banner') {
    const bs = hs * 0.86, bh = bs * 2.05;
    const bx = box(B.x, B.y + bh * 0.5, B.w, B.h - bh * 0.5, { u, seed: `${seed}bx`, r: 1.4 * u });
    put(q, { ...bx, fills: [], shade: [] }, { dur: P(0.45), z });
    res.shade = bx.shade;
    const bn = banner(q, heading, B.x + B.w / 2, B.y + bh * 0.5, { size: bs, colour, u, seed: `${seed}bn`, maxW: B.w * 0.78, lps: 12 / pace, most: P(0.9), z });
    res.heading = bn.text; res.banner = bn;
    inner = { x: B.x + pad, y: B.y + bh * 1.15, w: B.w - 2 * pad, h: B.h - bh * 1.15 - pad };
  } else {
    if (kind === 'box') {
      const bx = box(B.x, B.y, B.w, B.h, { u, seed: `${seed}bx`, r: 1.4 * u });
      put(q, { ...bx, fills: [], shade: [] }, { dur: P(0.45), z });
      res.shade = bx.shade;
    }
    if (heading) {
      const ht = headStyle === 'caps' && !heading.includes('*') ? `*${heading}*` : heading;
      const al = side || kind === 'box' ? 'left' : 'center';
      res.heading = letter(q, ht, al === 'left' ? inner.x : inner.x + inner.w / 2, inner.y, { style: headStyle, size: hs, width: inner.w, lines: 1, min: hs * 0.55, colour, align: al, lps: 12 / pace, most: P(1), seed: `${seed}h`, z });
      const hb = res.heading.box;
      let used = hb.h + (headStyle === 'outline' ? 2.2 : 1.8) * u;
      if (kind === 'plain') {
        put(q, divider(al === 'left' ? hb.x : inner.x + inner.w * 0.15, al === 'left' ? hb.x + Math.max(hb.w, inner.w * 0.6) : inner.x + inner.w * 0.85, hb.y + hb.h + 1.3 * u, { u, seed: `${seed}dv` }), { dur: P(0.25), z });
        used += 1.2 * u;
      }
      inner = { ...inner, y: inner.y + used, h: inner.h - used };
    }
  }
  // the icon and the text share what is left: side by side in a wide note, stacked in a tall one
  const bubbleIp = kind === 'bubble' ? 1.5 * u : 0;
  let iconBox, textAt, textW, tz = null;
  if (side) {
    const s = clamp(Math.min(inner.h * 0.96, inner.w * 0.34), 8 * u, 40 * u);
    textW = inner.w - s - 2.4 * u - bubbleIp * 2;
    tz = text ? textSize(text, { style: 'note', size: ts, width: textW, lines: 4, min: ts * 0.75 }) : null;
    iconBox = { x: inner.x, y: inner.y + (inner.h - s) / 2, w: s, h: s };
    const th = tz ? tz.h : 0;
    textAt = { x: inner.x + s + 2.4 * u + bubbleIp, y: inner.y + Math.max(0, (inner.h - th) / 2), align: 'left' };
  } else {
    textW = inner.w - bubbleIp * 2;
    tz = text ? textSize(text, { style: 'note', size: ts, width: textW, lines: 4, min: ts * 0.75 }) : null;
    const th = tz ? tz.h + 1.8 * u + bubbleIp * 2 + (kind === 'bubble' ? 1.6 * u : 0) : 0;
    const s = clamp(Math.min(inner.w * 0.72, inner.h - th), 8 * u, 40 * u);
    const block = s + th, y0 = inner.y + Math.max(0, (inner.h - block) * 0.42);
    iconBox = { x: inner.x + (inner.w - s) / 2, y: y0, w: s, h: s };
    textAt = { x: inner.x + inner.w / 2, y: y0 + s + 1.8 * u + bubbleIp + (kind === 'bubble' ? 1.6 * u : 0), align: 'center' };
  }
  if (kind === 'cloud') {
    const c = cloud(iconBox.x - iconBox.w * 0.16, iconBox.y - iconBox.h * 0.12, iconBox.w * 1.32, iconBox.h * 1.24, { u, seed: `${seed}cl` });
    put(q, { ...c, fills: [], shade: [] }, { dur: P(0.4), z });
    res.shade = c.shade;
  }
  const scale = kind === 'cloud' ? 0.74 : kind === 'ring' ? 0.8 : 0.92;
  const I = icon(name, iconBox.x + iconBox.w / 2, iconBox.y + iconBox.h / 2, iconBox.w * scale, { u, seed: `${seed}i`, swap: colour === 'accent' ? null : { accent: 'accent2', accent2: 'accent' } });
  put(q, I, { dur: P(0.7), fillDur: P(0.32), shadeDur: 0.14, z });
  res.icon = I; res.iconName = name;
  if (kind === 'ring') {
    const cx = iconBox.x + iconBox.w / 2, cy = iconBox.y + iconBox.h / 2;
    put(q, ring(cx, cy, iconBox.w * 0.56, iconBox.h * 0.54, { u, seed: `${seed}rg`, colour: other }), { dur: P(0.35), fillDur: 0.25, z });
  }
  if (text && tz) {
    if (kind === 'bubble') {
      const bw = tz.w + bubbleIp * 2, bh = tz.h + bubbleIp * 2;
      const bx = textAt.align === 'center' ? textAt.x - bw / 2 : textAt.x - bubbleIp, by = textAt.y - bubbleIp;
      const tail = side ? [iconBox.x + iconBox.w * 0.92, iconBox.y + iconBox.h * 0.5] : [iconBox.x + iconBox.w * 0.62, iconBox.y + iconBox.h * 0.94];
      const bb = bubble(bx, by, bw, bh, tail[0], tail[1], { u, seed: `${seed}bb` });
      put(q, { ...bb, fills: [], shade: [] }, { dur: P(0.45), z });
      res.shade = bb.shade;
    }
    res.text = letter(q, text, textAt.x, textAt.y, { style: 'note', size: ts, width: textW, lines: 4, min: ts * 0.75, align: textAt.align, lps: 24 / pace, most: P(1.6), colour: other, seed: `${seed}t`, z });
  }
  if (res.shade) q.fill(res.shade, { dur: 0.2, z });
  res.iconBox = iconBox;
  res.box = { x: B.x, y: B.y, w: B.w, h: B.h };
  res.end = q.time;
  return res;
}
export const noteKinds = KINDS;
