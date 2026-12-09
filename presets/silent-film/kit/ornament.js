/**
 * silent-film ornament: the borders of the title cards, drawn in white on black the way the
 * studios' lettering artists drew them. Two kinds: `deco`, geometric (stepped corners, a
 * sunburst fan, chevrons, quarter fans in the corners) and `nouveau`, organic (whiplash scrolls
 * with leaves and buds round a spiral, concave inner corners, a lily-like crest). Then a rule for
 * under a kicker, an emblem (a ring with a sun in it: no studio's mark) and a cartouche, the
 * shaped plate a title sits on. All drawn into a 2D context in grey; `u` is 1 vmin in px.
 */
import { TAU, grey } from './film.js';

const line = (g, pts, close = false) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };

/** Runs `draw` once per corner, the corner at the origin and the card towards +x, +y. */
function corners(g, x, y, w, h, draw) {
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.save(); g.translate(sx > 0 ? x : x + w, sy > 0 ? y : y + h); g.scale(sx, sy); draw(g, sx, sy); g.restore();
  }
}
/** Runs `draw` twice, mirrored about the vertical line x = cx. */
function pair(g, cx, draw) {
  for (const s of [1, -1]) { g.save(); g.translate(cx, 0); g.scale(s, 1); g.translate(-cx, 0); draw(g, s); g.restore(); }
}
/** A rectangle whose corners step inwards twice by s (the deco frame's line). */
function stepRect(x, y, w, h, s) {
  const c = [[0, 2 * s], [s, 2 * s], [s, s], [2 * s, s], [2 * s, 0]];
  const pts = [];
  const put = (sx, sy, ox, oy, rev) => { const q = c.map(([a, b]) => [ox + sx * a, oy + sy * b]); pts.push(...(rev ? q.reverse() : q)); };
  put(1, 1, x, y, false);
  put(-1, 1, x + w, y, true);
  put(-1, -1, x + w, y + h, false);
  put(1, -1, x, y + h, true);
  return pts;
}
/** A diamond centred on (x, y). */
function diamond(g, x, y, rx, ry = rx) { line(g, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], true); g.fill(); }
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

/** An Archimedean spiral from angle a0, `turns` turns inwards from radius r0 to r1. */
function spiral(cx, cy, r0, r1, a0, turns, dir = 1, n = 48) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + dir * t * turns * TAU, r = r0 + (r1 - r0) * t; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
/** An almond leaf from (x, y) along angle a, length l, width wd. */
function leaf(g, x, y, a, l, wd) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
  g.beginPath(); g.moveTo(x, y);
  g.bezierCurveTo(x + c * l * 0.3 + nx * wd, y + s * l * 0.3 + ny * wd, x + c * l * 0.75 + nx * wd * 0.8, y + s * l * 0.75 + ny * wd * 0.8, x + c * l, y + s * l);
  g.bezierCurveTo(x + c * l * 0.7 - nx * wd * 0.5, y + s * l * 0.7 - ny * wd * 0.5, x + c * l * 0.3 - nx * wd * 0.6, y + s * l * 0.3 - ny * wd * 0.6, x, y);
  g.fill();
}

/**
 * The border of a title card round (x, y, w, h). Leaves the space inside free; returns the
 * inner rectangle the text may use.
 */
export function cardFrame(g, x, y, w, h, { u, style = 'deco', ink = grey(0.84), faint = grey(0.62), paper = '#0b0b0b' } = {}) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'miter'; g.strokeStyle = ink; g.fillStyle = ink;
  const inner = style === 'nouveau' ? nouveau(g, x, y, w, h, u, ink, faint) : deco(g, x, y, w, h, u, ink, faint, paper);
  g.restore();
  return inner;
}

function deco(g, x, y, w, h, u, ink, faint, paper) {
  const s = 2.0 * u, d = 1.15 * u, cx = x + w / 2;
  // the double line with stepped corners, a solid step in each notch
  g.lineWidth = 0.46 * u; line(g, stepRect(x, y, w, h, s), true); g.stroke();
  g.lineWidth = 0.16 * u; line(g, stepRect(x + d, y + d, w - 2 * d, h - 2 * d, s), true); g.stroke();
  corners(g, x, y, w, h, gg => {
    line(gg, [[0, 0], [1.45 * u, 0], [1.45 * u, 0.7 * u], [0.7 * u, 0.7 * u], [0.7 * u, 1.45 * u], [0, 1.45 * u]], true); gg.fill();
    diamond(gg, 2 * s + d + 0.2 * u, 2 * s + d + 0.2 * u, 0.42 * u);
  });
  // the inner line, open at the crest and the foot
  const i = 3.7 * u, ix = x + i, iy = y + i, iw = w - 2 * i, ih = h - 2 * i;
  const fanR = Math.min(7.6 * u, iw * 0.11), gapT = fanR + 1.0 * u, gapB = 3.9 * u;
  g.lineWidth = 0.15 * u; g.strokeStyle = faint;
  line(g, [[cx - gapT, iy], [ix, iy], [ix, iy + ih], [cx - gapB, iy + ih]]); g.stroke();
  line(g, [[cx + gapT, iy], [ix + iw, iy], [ix + iw, iy + ih], [cx + gapB, iy + ih]]); g.stroke();
  g.strokeStyle = ink;
  // quarter fans in the inner corners
  corners(g, ix, iy, iw, ih, gg => {
    const r = 6.2 * u;
    gg.lineWidth = 0.14 * u;
    for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI / 2, rr = k % 2 ? r * 0.82 : r; line(gg, [[Math.cos(a) * 1.5 * u, Math.sin(a) * 1.5 * u], [Math.cos(a) * rr, Math.sin(a) * rr]]); gg.stroke(); }
    gg.lineWidth = 0.3 * u; gg.beginPath(); gg.arc(0, 0, r + 0.5 * u, 0, Math.PI / 2); gg.stroke();
    gg.lineWidth = 0.13 * u; gg.beginPath(); gg.arc(0, 0, r + 1.2 * u, 0, Math.PI / 2); gg.stroke();
    gg.beginPath(); gg.arc(0, 0, r * 0.5, 0, Math.PI / 2); gg.stroke();
    gg.beginPath(); gg.moveTo(0, 0); gg.arc(0, 0, 1.1 * u, 0, Math.PI / 2); gg.closePath(); gg.fill();
  });
  // the sunburst hanging from the crest, with lines running off it on both sides
  g.lineWidth = 0.14 * u;
  for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI, rr = fanR * (k % 2 ? 0.74 : 1); line(g, [[cx + Math.cos(a) * 2.2 * u, iy + Math.sin(a) * 2.2 * u], [cx + Math.cos(a) * rr, iy + Math.sin(a) * rr]]); g.stroke(); }
  g.lineWidth = 0.34 * u; g.beginPath(); g.arc(cx, iy, fanR + 0.6 * u, 0, Math.PI); g.stroke();
  g.lineWidth = 0.13 * u; g.beginPath(); g.arc(cx, iy, fanR + 1.35 * u, 0, Math.PI); g.stroke();
  g.beginPath(); g.arc(cx, iy, fanR * 0.48, 0, Math.PI); g.stroke();
  g.beginPath(); g.moveTo(cx - 1.6 * u, iy); g.arc(cx, iy, 1.6 * u, 0, Math.PI); g.closePath(); g.fill();
  g.lineWidth = 0.16 * u; line(g, [[cx - gapT - 0.35 * u, iy], [cx + gapT + 0.35 * u, iy]]); g.stroke();
  pair(g, cx, gg => {
    gg.lineWidth = 0.14 * u;
    for (let k = 0; k < 3; k++) { const yy = iy + (1.0 + k * 0.9) * u, x0 = cx + fanR + 2.2 * u + k * 0.3 * u; line(gg, [[x0, yy], [x0 + (11 - k * 3.4) * u, yy]]); gg.stroke(); }
  });
  // chevrons on the sides, pointing in
  for (const sx of [1, -1]) {
    const bx = sx > 0 ? ix : ix + iw, my = iy + ih / 2;
    g.lineWidth = 0.17 * u;
    for (let k = 0; k < 3; k++) { const o = (0.7 + k * 1.1) * u, e = 2.0 * u - k * 0.4 * u; line(g, [[bx + sx * o, my - e], [bx + sx * (o + 1.3 * u), my], [bx + sx * o, my + e]]); g.stroke(); }
    diamond(g, bx, my, 0.55 * u, 0.95 * u);
  }
  // the emblem at the foot, lines running off it
  pair(g, cx, gg => {
    gg.lineWidth = 0.14 * u;
    for (let k = 0; k < 3; k++) { const yy = iy + ih - (1.0 + k * 0.9) * u, x0 = cx + 4.3 * u + k * 0.3 * u; line(gg, [[x0, yy], [x0 + (8 - k * 2.6) * u, yy]]); gg.stroke(); }
  });
  emblem(g, cx, iy + ih, 3.0 * u, { u, ink, back: paper });
  return { x: ix + 6.4 * u, y: iy + fanR + 2.6 * u, w: iw - 12.8 * u, h: ih - fanR - 7.6 * u };
}

function nouveau(g, x, y, w, h, u, ink, faint) {
  const cx = x + w / 2;
  // the outer lines, rounded
  g.lineWidth = 0.44 * u; g.beginPath(); g.roundRect(x, y, w, h, 2.4 * u); g.stroke();
  g.lineWidth = 0.15 * u; g.beginPath(); g.roundRect(x + 1.05 * u, y + 1.05 * u, w - 2.1 * u, h - 2.1 * u, 1.7 * u); g.stroke();
  // the inner line: concave corners; at the crest it flows into the flower's stems
  const v = 1.45 * u, i = 3.4 * u, ix = x + i, iy = y + i, iw = w - 2 * i, ih = h - 2 * i, rc = 7.5 * v;
  g.lineWidth = 0.16 * u; g.strokeStyle = faint;
  g.beginPath();
  g.moveTo(cx + 6.0 * v, iy);
  g.lineTo(ix + iw - rc, iy);
  g.arc(ix + iw, iy, rc, Math.PI, Math.PI / 2, true);
  g.lineTo(ix + iw, iy + ih - rc);
  g.arc(ix + iw, iy + ih, rc, -Math.PI / 2, Math.PI, true);
  g.lineTo(cx + 4.5 * v, iy + ih);
  g.moveTo(cx - 4.5 * v, iy + ih);
  g.lineTo(ix + rc, iy + ih);
  g.arc(ix, iy + ih, rc, 0, -Math.PI / 2, true);
  g.lineTo(ix, iy + rc);
  g.arc(ix, iy, rc, Math.PI / 2, 0, true);
  g.lineTo(cx - 6.0 * v, iy);
  g.stroke();
  g.strokeStyle = ink;
  // the corner scrolls: two whiplash stems, one along each edge, wound into one spiral
  corners(g, ix, iy, iw, ih, gg => {
    const c0 = 3.0 * v;
    gg.lineWidth = 0.26 * u; gg.lineCap = 'round';
    for (const flip of [false, true]) {
      gg.save(); if (flip) { gg.transform(0, 1, 1, 0, 0, 0); }
      // stem from the edge, sweeping in to the spiral
      gg.beginPath(); gg.moveTo(15 * v, -0.6 * v);
      gg.bezierCurveTo(10 * v, -0.2 * v, 7.5 * v, 2.6 * v, c0 + 2.2 * v, c0 + 0.4 * v);
      gg.stroke();
      line(gg, spiral(c0, c0, 2.25 * v, 0.25 * v, -0.17, 0.9, -1)); gg.stroke();
      // leaves along the stem, and a bud at its far end
      leaf(gg, 10.2 * v, -0.25 * v, -0.5, 3.4 * v, 0.75 * v);
      leaf(gg, 7.6 * v, 1.9 * v, 0.15, 2.6 * v, 0.6 * v);
      dot(gg, 15.4 * v, -0.65 * v, 0.42 * v);
      gg.restore();
    }
    dot(gg, c0, c0, 0.5 * v);
    gg.lineWidth = 0.14 * u; gg.beginPath(); gg.arc(c0, c0, 3.4 * v, Math.PI * 0.95, Math.PI * 1.55); gg.stroke();
  });
  // the crest: a lily-like flower; its stems are the inner line, curling into spirals
  const ty = iy + 2.0 * v;
  pair(g, cx, gg => {
    gg.lineWidth = 0.24 * u;
    gg.beginPath(); gg.moveTo(cx, ty + 3.4 * v); gg.bezierCurveTo(cx + 1.6 * v, ty + 3.0 * v, cx + 3.0 * v, iy + 0.1 * v, cx + 6.0 * v, iy); gg.stroke();
    gg.lineWidth = 0.18 * u;
    line(gg, spiral(cx + 6.9 * v, iy + 1.25 * v, 1.25 * v, 0.2 * v, -Math.PI / 2, 0.85, 1)); gg.stroke();
    // the side petal
    gg.beginPath(); gg.moveTo(cx + 0.35 * v, ty + 2.4 * v);
    gg.bezierCurveTo(cx + 2.6 * v, ty + 1.6 * v, cx + 3.0 * v, ty - 1.4 * v, cx + 1.9 * v, ty - 2.3 * v);
    gg.bezierCurveTo(cx + 1.9 * v, ty - 1.0 * v, cx + 1.2 * v, ty + 0.6 * v, cx + 0.35 * v, ty + 2.4 * v);
    gg.fill();
    leaf(gg, cx + 0.6 * v, ty + 5.0 * v, 0.3, 3.4 * v, 0.66 * v);
  });
  // the middle petal and the stem
  g.beginPath(); g.moveTo(cx, ty + 2.6 * v);
  g.bezierCurveTo(cx + 1.0 * v, ty + 0.6 * v, cx + 0.8 * v, ty - 1.8 * v, cx, ty - 3.2 * v);
  g.bezierCurveTo(cx - 0.8 * v, ty - 1.8 * v, cx - 1.0 * v, ty + 0.6 * v, cx, ty + 2.6 * v);
  g.fill();
  g.lineWidth = 0.24 * u; line(g, [[cx, ty + 2.6 * v], [cx, ty + 6.4 * v]]); g.stroke();
  dot(g, cx, ty + 6.8 * v, 0.36 * v);
  // the foot: two mirrored waves and a dot
  const by = iy + ih;
  pair(g, cx, gg => {
    gg.lineWidth = 0.2 * u;
    gg.beginPath(); gg.moveTo(cx + 0.9 * v, by); gg.bezierCurveTo(cx + 2.2 * v, by - 1.6 * v, cx + 3.2 * v, by + 1.6 * v, cx + 4.5 * v, by); gg.stroke();
    leaf(gg, cx + 2.0 * v, by - 0.55 * v, -0.9, 1.6 * v, 0.42 * v);
  });
  dot(g, cx, by, 0.5 * v);
  return { x: ix + 6.0 * v, y: iy + 10.4 * v, w: iw - 12.0 * v, h: ih - 14.4 * v };
}

/** A small rule: a line, a diamond and a line, with dots at the ends. */
export function rule(g, cx, y, w, { u, ink = grey(0.8) } = {}) {
  g.save(); g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
  g.lineWidth = 0.14 * u;
  line(g, [[cx - w / 2, y], [cx - 1.1 * u, y]]); g.stroke();
  line(g, [[cx + 1.1 * u, y], [cx + w / 2, y]]); g.stroke();
  diamond(g, cx, y, 0.55 * u, 0.55 * u);
  dot(g, cx - w / 2 - 0.5 * u, y, 0.22 * u); dot(g, cx + w / 2 + 0.5 * u, y, 0.22 * u);
  g.restore();
}

/** The emblem at a card's foot: a double ring round an eight-pointed sun. No studio's mark. */
export function emblem(g, cx, cy, r, { u, ink = grey(0.84), back = '#0b0b0b' } = {}) {
  g.save(); g.strokeStyle = ink; g.fillStyle = back;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  g.lineWidth = 0.22 * u; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  g.lineWidth = 0.1 * u; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, TAU); g.stroke();
  g.fillStyle = ink;
  g.beginPath();
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU - Math.PI / 2, rr = k % 2 ? r * 0.26 : r * (k % 4 ? 0.52 : 0.66); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
  g.fillStyle = back; dot(g, cx, cy, r * 0.13);
  g.restore();
}

/**
 * The cartouche a title sits on: a dark plate with concave corners and pointed ends, a double
 * border, a small diamond at each point. Returns the inner box.
 */
export function cartouche(g, x, y, w, h, { u, ink = grey(0.86), fill = grey(0.04, 0.94), point = 2.4 } = {}) {
  const p = point * u, rc = Math.min(2.8 * u, h * 0.22);
  const shape = (o) => {
    const X = x + o, Y = y + o, Wd = w - 2 * o, Ht = h - 2 * o, r = Math.max(0.4 * u, rc - o * 0.6), q = Math.max(0, p - o * 0.9);
    g.beginPath();
    g.moveTo(X + r, Y);
    g.lineTo(X + Wd - r, Y);
    g.arc(X + Wd, Y, r, Math.PI, Math.PI / 2, true);
    g.lineTo(X + Wd + q, Y + Ht / 2);
    g.lineTo(X + Wd, Y + Ht - r);
    g.arc(X + Wd, Y + Ht, r, -Math.PI / 2, Math.PI, true);
    g.lineTo(X + r, Y + Ht);
    g.arc(X, Y + Ht, r, 0, -Math.PI / 2, true);
    g.lineTo(X - q, Y + Ht / 2);
    g.lineTo(X, Y + r);
    g.arc(X, Y, r, Math.PI / 2, 0, true);
    g.closePath();
  };
  g.save();
  shape(0); g.fillStyle = fill; g.fill();
  g.strokeStyle = ink; g.lineWidth = 0.3 * u; g.stroke();
  shape(0.8 * u); g.lineWidth = 0.12 * u; g.stroke();
  g.fillStyle = ink;
  diamond(g, x - p - 0.9 * u, y + h / 2, 0.5 * u, 0.5 * u); diamond(g, x + w + p + 0.9 * u, y + h / 2, 0.5 * u, 0.5 * u);
  g.restore();
  return { x: x + 2 * u, y: y + 1.4 * u, w: w - 4 * u, h: h - 2.8 * u };
}

/** A flourish under a word: a line that swells, curls into a spiral at each end, a diamond in the middle. */
export function flourish(g, cx, y, w, { u, ink = grey(0.85) } = {}) {
  g.save(); g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
  pair(g, cx, gg => {
    const x1 = cx + w / 2;
    gg.lineWidth = 0.3 * u;
    gg.beginPath(); gg.moveTo(cx + 1.6 * u, y);
    gg.bezierCurveTo(cx + w * 0.18, y - 1.4 * u, cx + w * 0.3, y + 1.4 * u, x1 - 2.6 * u, y);
    gg.stroke();
    gg.lineWidth = 0.22 * u;
    line(gg, spiral(x1 - 1.6 * u, y - 1.0 * u, 1.05 * u, 0.15 * u, Math.PI * 0.6, 0.9, -1)); gg.stroke();
    leaf(gg, cx + w * 0.22, y - 0.2 * u, -0.5, 2.6 * u, 0.55 * u);
    leaf(gg, cx + w * 0.3, y + 0.5 * u, 0.45, 2.0 * u, 0.45 * u);
  });
  diamond(g, cx, y, 1.0 * u, 0.8 * u);
  g.restore();
}
