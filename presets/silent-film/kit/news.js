/**
 * silent-film newspaper: the special edition the camera spins up to. A sheet of newsprint, a
 * little yellowed and folded, with its name in condensed capitals between rules, a line of
 * issue and price, the headline across the page in big condensed capitals (`*word*` set white on
 * a black bar), a deck in italic, and under it columns of small type (greyed: lines of word
 * lengths, never real text) round a picture in a halftone screen. No real paper's name or house
 * style: the masthead is the user's words. Built once per frame size and text, as a canvas.
 */
import { canvas, grey, rng, R, TAU, lerp, clamp } from './film.js';
import { GOTHIC, METRIC, fit, measure, letter, runs, plain, fontOf } from './type.js';
import { rule } from './ornament.js';

/** A headline line in condensed capitals; marked runs white on a black bar. Returns [x0, x1]. */
export function headline(g, str, x, y, size, { align = 'center', ink = grey(0.08), paper = grey(0.86), track = 0.015 } = {}) {
  const up = String(str).toUpperCase();
  const w = measure(up, size, { face: 'gothic', track });
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const x0 = cx;
  for (const r of runs(up)) {
    const rw = measure(r.t, size, { face: 'gothic', track });
    if (r.it) {
      const lead = r.t.length - r.t.trimStart().length, tail = r.t.length - r.t.trimEnd().length;
      const a = cx + measure(r.t.slice(0, lead), size, { face: 'gothic', track }), b = cx + rw - measure(r.t.slice(r.t.length - tail), size, { face: 'gothic', track });
      g.fillStyle = ink; g.fillRect(a - size * 0.08, y - size * METRIC.gothic.cap - size * 0.1, b - a + size * 0.16, size * (METRIC.gothic.cap + 0.2));
      letter(g, r.t, cx, y, size, { face: 'gothic', fill: paper, track });
    } else letter(g, r.t, cx, y, size, { face: 'gothic', fill: ink, track });
    cx += rw;
  }
  return [x0, x0 + w];
}

/** Turns a small picture into a halftone screen of dots on the paper. */
function halftone(src, cell, { paper = 0.86, ink = 0.08, angle = 0.785 } = {}) {
  const w = src.width, h = src.height, out = canvas(w, h), g = out.getContext('2d');
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  g.fillStyle = grey(paper); g.fillRect(0, 0, w, h);
  g.fillStyle = grey(ink);
  const c = Math.cos(angle), s = Math.sin(angle), n = Math.ceil(Math.hypot(w, h) / cell);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = (i * c - j * s) * cell + w / 2, y = (i * s + j * c) * cell + h / 2;
    if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
    const px = Math.min(w - 1, Math.max(0, Math.round(x))), py = Math.min(h - 1, Math.max(0, Math.round(y)));
    const v = d[(py * w + px) * 4] / 255, r = cell * 0.62 * Math.sqrt(clamp(1 - v));
    if (r > 0.15) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  }
  return out;
}

/** The picture on the page: a crowd in a square at dusk, a lamp lit over them. */
function photo(w, h, seed) {
  const c = canvas(w, h), g = c.getContext('2d'), r = rng(seed);
  const sk = g.createLinearGradient(0, 0, 0, h);
  sk.addColorStop(0, grey(0.55)); sk.addColorStop(0.6, grey(0.82)); sk.addColorStop(1, grey(0.5));
  g.fillStyle = sk; g.fillRect(0, 0, w, h);
  // the houses round the square
  let x = -w * 0.05;
  while (x < w) {
    const bw = w * (0.12 + r() * 0.12), bh = h * (0.35 + r() * 0.3);
    g.fillStyle = grey(0.25 + r() * 0.15); g.fillRect(x, h * 0.75 - bh, bw, bh + h);
    g.beginPath(); g.moveTo(x - bw * 0.05, h * 0.75 - bh); g.lineTo(x + bw * 0.5, h * 0.75 - bh - bw * 0.5); g.lineTo(x + bw * 1.05, h * 0.75 - bh); g.fill();
    for (let k = 0; k < 6; k++) { g.fillStyle = r() < 0.5 ? grey(0.95) : grey(0.15); g.fillRect(x + bw * (0.15 + (k % 3) * 0.27), h * 0.75 - bh * (0.85 - Math.floor(k / 3) * 0.35), bw * 0.13, bh * 0.14); }
    x += bw * 1.02;
  }
  // a lamp standard with its light
  const lx = w * (0.62 + r() * 0.15);
  const gl = g.createRadialGradient(lx, h * 0.3, 0, lx, h * 0.3, h * 0.35);
  gl.addColorStop(0, grey(1, 0.95)); gl.addColorStop(1, grey(1, 0));
  g.fillStyle = gl; g.fillRect(0, 0, w, h);
  g.fillStyle = grey(0.1); g.fillRect(lx - w * 0.006, h * 0.3, w * 0.012, h);
  // the crowd: heads and shoulders, darker in front
  for (let row = 0; row < 4; row++) {
    const y = h * (0.72 + row * 0.1), s = h * (0.05 + row * 0.022);
    for (let xx = -s; xx < w + s; xx += s * (1.1 + r() * 0.5)) {
      g.fillStyle = grey(0.32 - row * 0.07 + r() * 0.06);
      g.beginPath(); g.ellipse(xx, y + s * 1.2, s * 1.1, s * 1.3, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(xx + (r() - 0.5) * s * 0.3, y, s * 0.5, 0, TAU); g.fill();
      if (r() < 0.6) { g.beginPath(); g.ellipse(xx, y - s * 0.35, s * 0.7, s * 0.18, 0, 0, TAU); g.fill(); }
    }
  }
  return c;
}

/** Greyed type: lines of word lengths in a column, paragraphs indented. */
function greyed(g, x, y, w, h, size, seed, ink = grey(0.42)) {
  const r = rng(seed), pitch = size * 1.3;
  g.fillStyle = ink;
  let yy = y + size, para = 0;
  while (yy < y + h) {
    let xx = x + (para === 0 ? size * 1.2 : 0);
    const end = r() < 0.12 ? x + w * (0.3 + r() * 0.5) : x + w;
    while (xx < end - size * 0.5) {
      const ww = Math.min(end - xx, size * (0.6 + r() * 2.4));
      g.fillRect(xx, yy - size * 0.5, ww, size * 0.36);
      if (r() < 0.25) g.fillRect(xx + ww * r(), yy - size * 0.72, size * 0.12, size * 0.22);
      xx += ww + size * 0.3;
    }
    para = end < x + w ? 0 : para + 1;
    yy += pitch;
  }
}

/**
 * The page: `width` px wide, as tall as `height`. `masthead`, `dateline`, `text` (the
 * headline), `deck`. `lines` caps the headline's lines. Returns the canvas and where the
 * words stand on it (for the proxies).
 */
export function page({ width: pw, height: ph, masthead, dateline, text, deck, lines = 3, cols = 4, u, seed = 'page' }) {
  const c = canvas(pw, ph), g = c.getContext('2d'), r = rng(seed);
  // newsprint, a little yellowed, darker at the edges, the fold across it
  g.fillStyle = grey(0.85); g.fillRect(0, 0, pw, ph);
  const vg = g.createRadialGradient(pw * 0.5, ph * 0.35, pw * 0.2, pw * 0.5, ph * 0.4, pw * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = vg; g.fillRect(0, 0, pw, ph);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; g.fillRect(r() * pw, r() * ph, (0.5 + r() * 3) * u * 0.3, 0.12 * u); }
  const m = pw * 0.045, x0 = m, x1 = pw - m, cw = x1 - x0, cx = pw / 2;
  let y = m * 0.9;
  // the masthead between rules
  g.fillStyle = grey(0.1);
  g.fillRect(x0, y, cw, 0.35 * u); y += 0.75 * u; g.fillRect(x0, y, cw, 0.12 * u);
  const mh = String(masthead || '').trim().toUpperCase();
  const ms = Math.min(pw * 0.095, (cw * 0.84) / Math.max(1, measure(mh, 100, { face: 'gothic', track: 0.12 }) / 100));
  y += ms * METRIC.gothic.cap + 1.4 * u;
  letter(g, mh, cx, y, ms, { face: 'gothic', align: 'center', fill: grey(0.08), track: 0.12 });
  // little ears either side of the name
  for (const sx of [-1, 1]) {
    const ex = cx + sx * (cw / 2 - cw * 0.06);
    g.strokeStyle = grey(0.2); g.lineWidth = 0.14 * u;
    g.strokeRect(ex - cw * 0.05, y - ms * 0.72, cw * 0.1, ms * 0.68);
    greyed(g, ex - cw * 0.043, y - ms * 0.68, cw * 0.086, ms * 0.56, ms * 0.08, `${seed}:ear${sx}`, grey(0.35));
  }
  y += 1.5 * u;
  g.fillStyle = grey(0.1); g.fillRect(x0, y, cw, 0.12 * u); y += 0.4 * u;
  const ds = Math.max(1.4 * u, ms * 0.13);
  const dl = String(dateline || '').trim();
  y += ds * 1.25;
  letter(g, dl, cx, y, ds, { align: 'center', fill: grey(0.15), track: 0.08 });
  y += ds * 0.6; g.fillRect(x0, y, cw, 0.35 * u); y += 0.35 * u + 0.25 * u; g.fillRect(x0, y, cw, 0.12 * u);
  // the headline
  y += 2.2 * u;
  const H = fit(String(text).toUpperCase(), pw * 0.14, cw * 0.98, { face: 'gothic', track: 0.015, lines, min: pw * 0.045 });
  const pitch = H.size * 0.98;
  const head = [];
  H.lines.forEach((l, i) => { const yy = y + H.size * METRIC.gothic.cap + i * pitch; const [a, b] = headline(g, l, cx, yy, H.size); head.push({ l, y: yy, a, b }); });
  y += H.size * METRIC.gothic.cap + (H.lines.length - 1) * pitch + 2.4 * u;
  // the deck
  const dk = String(deck || '').trim();
  let D = null;
  if (dk) {
    D = fit(`*${dk.replace(/\*/g, '')}*`, pw * 0.032, cw * 0.9, { lines: 2, min: pw * 0.022 });
    D.lines.forEach((l, i) => letter(g, l, cx, y + D.size * 0.75 + i * D.size * 1.2, D.size, { align: 'center', fill: grey(0.12) }));
    D.y = y + D.size * 0.75;
    y += D.size * 0.75 + (D.lines.length - 1) * D.size * 1.2 + D.size * 0.45 + 1.6 * u;
  }
  rule(g, cx, y, cw * 0.3, { u, ink: grey(0.2) });
  y += 2.4 * u;
  // the columns of small type round a picture
  const gap = cw * 0.025, colW = (cw - gap * (cols - 1)) / cols, ts = Math.max(0.8 * u, colW * 0.036);
  const pc = cols >= 3 ? 1 : 0, pspan = cols >= 3 ? 2 : 1;
  const px = x0 + pc * (colW + gap), pwid = colW * pspan + gap * (pspan - 1), phh = pwid * 0.62;
  for (let k = 0; k < cols; k++) {
    const xx = x0 + k * (colW + gap);
    if (k > 0) { g.fillStyle = grey(0.4); g.fillRect(xx - gap / 2 - 0.05 * u, y, 0.1 * u, ph - y - m); }
    if (k >= pc && k < pc + pspan) {
      // a small head over the column, then type under the picture
      greyed(g, xx, y + phh + 3.2 * u, colW, ph - y - phh - 3.2 * u - m, ts, `${seed}:c${k}b`);
    } else {
      g.fillStyle = grey(0.12); g.fillRect(xx + colW * 0.1, y + 0.4 * u, colW * 0.8, ts * 1.1);
      greyed(g, xx, y + ts * 2.6, colW, ph - y - ts * 2.6 - m, ts, `${seed}:c${k}`);
    }
  }
  const pic = halftone(photo(Math.round(pwid), Math.round(phh), `${seed}:photo`), Math.max(2.5, 0.42 * u));
  g.drawImage(pic, px, y);
  g.strokeStyle = grey(0.15); g.lineWidth = 0.15 * u; g.strokeRect(px, y, pwid, phh);
  g.fillStyle = grey(0.3); g.fillRect(px, y + phh + 1.1 * u, pwid * 0.7, ts * 0.55);
  // the fold
  const fy = ph * 0.5;
  const fg = g.createLinearGradient(0, fy - 1.2 * u, 0, fy + 1.2 * u);
  fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(0.45, 'rgba(0,0,0,0.16)'); fg.addColorStop(0.55, 'rgba(255,255,255,0.18)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fg; g.fillRect(0, fy - 1.2 * u, pw, 2.4 * u);
  return { canvas: c, head, hsize: H.size, hpitch: pitch, deck: D, mast: { y: m * 0.9 + 0.75 * u + ms * METRIC.gothic.cap + 1.4 * u, size: ms, text: mh }, date: { text: dl, size: ds } };
}
