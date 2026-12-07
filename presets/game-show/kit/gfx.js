// The show's graphics, drawn on the canvas in front of the studio: plates, marquee frames of
// bulbs that chase by half beats, keycap tiles that press down when chosen, the beat timer, score
// bars, the stamp of a grade, the +points that fly. Pixels in, pure functions of their arguments.
import { bulb, dots, hexA, mixHex, shadeHex } from './led.js';
import { C } from './stage.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** A rounded rect path. */
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2))); }

/** Points every ~`step` px along a rounded rect's edge, clockwise from the top left. */
export function edgePoints(x, y, w, h, r, step) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const lines = [[x + r, y, x + w - r, y], [x + w, y + r, x + w, y + h - r], [x + w - r, y + h, x + r, y + h], [x, y + h - r, x, y + r]];
  const arcs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  const A = Math.PI / 2 * r, per = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 4 * A;
  const n = Math.max(4, Math.round(per / step)), pts = [];
  for (let k = 0; k < n; k++) {
    let s = per * k / n;
    for (let i = 0; i < 4; i++) {
      const [ax, ay, bx, by] = lines[i], L = Math.hypot(bx - ax, by - ay);
      if (s <= L) { pts.push([ax + (bx - ax) * s / (L || 1), ay + (by - ay) * s / (L || 1)]); break; }
      s -= L;
      if (s <= A) { const [cx, cy, a0] = arcs[i], a = a0 + s / (r || 1); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); break; }
      s -= A;
    }
  }
  return pts;
}

/**
 * A marquee frame: bulbs round a rounded rect, every third lit, the lit ones moving on by one each
 * half beat (clockwise). `all` (0..1) lights every bulb (the downbeat); `p` (0..1) how many are in.
 */
export function marquee(g, x, y, w, h, B, { r = 20, step = 26, size = 6, col = '#ffd8a0', all = 0, p = 1 } = {}) {
  const pts = edgePoints(x, y, w, h, r, step), ph = Math.floor(B.beat * 2), shown = Math.round(pts.length * clamp(p));
  pts.forEach(([px, py], k) => { if (k < shown) bulb(g, px, py, size, Math.max(all, ((k - ph) % 3 + 3) % 3 === 0 ? 1 : .16), col); });
}

/** A plate: a dark violet panel with a coloured edge and a soft drop shadow. */
export function plate(g, x, y, w, h, { r = 18, fill = '#1d1342', edge = C.gold, lw = 4, alpha = .94, shadow = 1 } = {}) {
  g.save();
  if (shadow) { g.shadowColor = 'rgba(5,3,13,.7)'; g.shadowBlur = h * .18; g.shadowOffsetY = h * .05; }
  g.globalAlpha = alpha; g.fillStyle = fill; rr(g, x, y, w, h, r); g.fill();
  g.restore();
  if (lw > 0) { g.save(); g.strokeStyle = edge; g.lineWidth = lw; rr(g, x + lw / 2, y + lw / 2, w - lw, h - lw, r - lw / 2); g.stroke(); g.restore(); }
}

/**
 * The show's frame for a block: a plate with a gold tab on its top left that carries the kicker.
 * `p` (0..1) unfolds it from the left; returns the tab's rect for the kicker's words.
 */
export function tabPlate(g, x, y, w, h, { tabW = 160, tabH = 40, r = 16, col = C.gold, fill = '#1a1040', p = 1, edge = 0 } = {}) {
  const k = clamp(p), ww = w * (.15 + .85 * k);
  g.save(); g.globalAlpha = clamp(k * 2);
  plate(g, x, y, ww, h, { r, fill, lw: edge, edge: col });
  // the gold bar along the top and the tab rising from it
  g.fillStyle = col; rr(g, x, y - tabH + r * .3, Math.min(tabW, ww), tabH, r * .7); g.fill();
  g.fillRect(x + r * .5, y, Math.max(0, ww - r), Math.max(3, r * .28));
  g.restore();
  return { x, y: y - tabH + r * .3, w: Math.min(tabW, ww), h: tabH };
}

/**
 * A keycap tile: a coloured top over a darker lip, like a big arcade key. `press` (0..1) pushes the
 * top down onto the lip; `lit` (0..1) makes it glow; `dim` (0..1) greys it (not chosen).
 */
export function keycap(g, x, y, w, h, col, { r = 16, press = 0, lit = 0, dim = 0, lip = Math.max(5, h * .13) } = {}) {
  const c = mixHex(col, '#3a3355', dim * .75), dy = press * lip * .75, top = h - lip;
  g.save();
  g.shadowColor = 'rgba(5,3,13,.6)'; g.shadowBlur = h * .2; g.shadowOffsetY = h * .06;
  g.fillStyle = shadeHex(c, -.55); rr(g, x, y + lip, w, top, r); g.fill();
  g.restore();
  if (lit > 0) { g.save(); g.shadowColor = hexA(mixHex(c, '#ffffff', .3), .9 * lit); g.shadowBlur = h * .5 * lit; g.fillStyle = hexA(c, lit); rr(g, x, y + dy, w, top, r); g.fill(); g.restore(); }
  const gr = g.createLinearGradient(0, y + dy, 0, y + dy + top);
  gr.addColorStop(0, mixHex(c, '#ffffff', .18 + .25 * lit)); gr.addColorStop(1, shadeHex(c, -.12));
  g.fillStyle = gr; rr(g, x, y + dy, w, top, r); g.fill();
  g.strokeStyle = hexA('#ffffff', .35 + .3 * lit); g.lineWidth = Math.max(1.5, h * .025);
  g.beginPath(); g.moveTo(x + r, y + dy + g.lineWidth); g.lineTo(x + w - r, y + dy + g.lineWidth); g.stroke();
  return { x, y: y + dy, w, h: top };
}

/**
 * The beat timer: a ring of `total` bulbs, one going out per beat, and the beats left in
 * dot-matrix figures in the middle. `left` (float) counts down; the last three beats turn red,
 * unless the clock was stopped (`frozen`, a buzzer): then it holds in `col`.
 */
export function beatTimer(g, cx, cy, R, total, left, B, { col = C.gold, frozen = false } = {}) {
  const n = Math.max(1, Math.round(total)), L = clamp(left, 0, n);
  const late = !frozen && L <= 3, c = late ? C.wrong : col;
  g.save();
  g.fillStyle = hexA('#120a2a', .92); g.beginPath(); g.arc(cx, cy, R * 1.22, 0, TAU); g.fill();
  g.strokeStyle = hexA(c, .55); g.lineWidth = R * .05; g.beginPath(); g.arc(cx, cy, R * 1.22, 0, TAU); g.stroke();
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + k / n * TAU, on = k < Math.ceil(L - 1e-6) ? (k === Math.ceil(L) - 1 ? .5 + .5 * (L - Math.floor(L) || 1) : 1) : .1;
    bulb(g, cx + Math.cos(a) * R, cy + Math.sin(a) * R, R * .085, on, c === C.wrong ? '#ff7a6a' : '#ffd8a0');
  }
  const s = String(Math.ceil(L - 1e-6)), d = R * .62 / 7 * (s.length > 1 ? .85 : 1);
  dots(g, s, cx, cy - d * 3.5, d, { on: mixHex(c, '#ffffff', .25), off: 'rgba(255,255,255,.06)', align: 'center', glow: .35 });
  g.restore();
}

/** A soft round glow (additive), for what has just been lit. */
export function glow(g, x, y, r, col, a = 1) {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(col, .55 * a)); gr.addColorStop(1, hexA(col, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
}

/** Rays of light behind something that has just won (a slow turning star of 16 beams). */
export function rays(g, x, y, r, col, t, a = 1) {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.rotate(t * .25);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, hexA(col, .45 * a)); gr.addColorStop(1, hexA(col, 0));
  g.fillStyle = gr;
  for (let i = 0; i < 16; i++) { const a0 = i / 16 * TAU; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a0, a0 + TAU / 40); g.closePath(); g.fill(); }
  g.restore();
}

/**
 * A rubber stamp (a grade, "richtig"): a ring in `col`, slammed down with a short scale from 1.6
 * and a little rotation; `p` (0..1) is the time since it landed in units of its fall.
 */
export function stampRing(g, x, y, r, col, p, { rot = -.12, lw = r * .12 } = {}) {
  if (p <= 0) return 1;
  const k = p < 1 ? 1.6 - .6 * p * p : 1, a = p < 1 ? p : 1;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.globalAlpha = a;
  g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.lineWidth = lw * .35; g.beginPath(); g.arc(0, 0, r * .8, 0, TAU); g.stroke();
  g.restore();
  return k;
}
