/**
 * comic-history: the things on the table besides the map and the cast. Speech bubbles cut from
 * white paper with a tail to the speaker, cards of cream stock with a double rule for dates and
 * titles, tags on pins, a rubber stamp in red ink, the strokes of a slap when a piece is pasted
 * down, strips of tape, squared paper and torn paper bars for a chart. All of them are drawn in the canvas; the words on them are
 * HTML over the picture (show.js fits them), except the stamp, which is ink.
 */
import { PAL, rgba, shade, tint, poly, circle, shadowed, jag, rng, clamp, lerp, TAU, canvas, cached, cutRect } from './craft.js';

/** The outline of a rounded box as points (for cutting it by hand with jag()). */
function roundPts(x, y, w, h, r, n = 8) {
  r = Math.min(r, w / 2, h / 2);
  const pts = [], c = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}

/** Where the tail of a bubble round `box` aimed at `tail` (a point or a face) ends (px). */
export function tailEnd([x, y, w, h], tail, u) {
  const cx = x + w / 2, cy = y + h / 2;
  return Array.isArray(tail) ? [lerp(cx, tail[0], 0.9), lerp(cy, tail[1], 0.9)] : shortOf(cx, cy, tail, 0.9 * u);
}
/** Where a tail from (cx, cy) toward the mouth of face `F` meets its head or hat, less `gap`. */
function shortOf(cx, cy, F, gap) {
  const [mx, my] = F.mouth;
  const inHead = (px, py) => Math.hypot(px - F.x, py - F.y) < F.r * 1.08 + gap || (Math.abs(px - F.x) < F.r * 0.92 + gap && py > F.top - gap && py < F.y);
  for (let i = 0; i <= 60; i++) {
    const px = lerp(cx, mx, i / 60), py = lerp(cy, my, i / 60);
    if (inHead(px, py)) return [px, py];
  }
  return [mx, my];
}

/**
 * A speech bubble of white paper round the box [x, y, w, h] px, its tail running toward a point
 * [x, y] or a speaker's face (what faceOf() in cast.js returns; null for none). `grow` 0..1 pops it out of the tail's root; `shout` cuts the edge in spikes.
 * Returns the bubble's box.
 */
export function bubble(g, S, [x, y, w, h], tail, { seed = 'bubble', grow = 1, shout = false, col = PAL.paper } = {}) {
  if (grow <= 0) return [x, y, w, h];
  const { u } = S;
  const r = Math.min(h * 0.5, w * 0.28, 7 * u);
  const ring = shout
    ? jag(roundPts(x, y, w, h, r, 10), { seed, amp: 1.1 * u, step: 2.6 * u, fine: 0.9 })
    : jag(roundPts(x, y, w, h, r, 10), { seed, amp: 0.1 * u, step: 0.8 * u, fine: 0.3 });
  const body = poly(ring);
  let tailP = null, root = [x + w / 2, y + h];
  if (tail) {
    const cx = x + w / 2, cy = y + h / 2;
    // the tail stops a little short of the speaker: of a point, at nine tenths of the way; of a
    // face (from faceOf()), just before the head or its hat, so it never runs over them
    const [tx, ty] = tailEnd([x, y, w, h], tail, u);
    // the root on the edge facing the speaker, a little in from the corners
    const dx = tx - cx, dy = ty - cy;
    let bx, by;
    if (Math.abs(dy) * w > Math.abs(dx) * h) { by = dy > 0 ? y + h - 0.5 * u : y + 0.5 * u; bx = clamp(cx + dx * 0.35, x + r * 0.9, x + w - r * 0.9); }
    else { bx = dx > 0 ? x + w - 0.5 * u : x + 0.5 * u; by = clamp(cy + dy * 0.35, y + r * 0.7, y + h - r * 0.7); }
    root = [bx, by];
    const bw = Math.min(w * 0.2, h * 0.36, 3.6 * u), len = Math.hypot(tx - bx, ty - by) || 1;
    const nx = -(ty - by) / len, ny = (tx - bx) / len;
    const a = [bx + nx * bw / 2, by + ny * bw / 2], b = [bx - nx * bw / 2, by - ny * bw / 2];
    // a curved tail: it bends a little as a paper tail does
    const mid = [lerp(bx, tx, 0.55) + nx * bw * 0.35, lerp(by, ty, 0.55) + ny * bw * 0.35];
    tailP = new Path2D();
    tailP.moveTo(a[0], a[1]); tailP.quadraticCurveTo(mid[0] + nx * bw * 0.2, mid[1] + ny * bw * 0.2, tx, ty);
    tailP.quadraticCurveTo(mid[0] - nx * bw * 0.25, mid[1] - ny * bw * 0.25, b[0], b[1]); tailP.closePath();
  }
  const all = new Path2D(); all.addPath(body); if (tailP) all.addPath(tailP);
  g.save();
  if (grow < 1) { g.translate(root[0], root[1]); g.scale(grow, grow); g.translate(-root[0], -root[1]); }
  g.lineJoin = 'round';
  shadowed(g, p => { p.fillStyle = col; p.fill(all); }, { d: 0.55 * u, b: 1.1 * u, a: 0.3 });
  g.lineWidth = 0.5 * u; g.strokeStyle = rgba(PAL.ink, 0.7); g.stroke(body); if (tailP) g.stroke(tailP);
  g.fillStyle = col; g.fill(all);
  g.restore();
  return [x, y, w, h];
}

/**
 * A card of cream stock for a date or a title at [x, y, w, h], turned by `rot` (radians), with a
 * double rule and two strips of tape at its top corners (`taped` false for none).
 */
export function dateCard(g, S, [x, y, w, h], { rot = 0, seed = 'date', lift = 0, rule = true, taped = true, press = 1, col = PAL.cream } = {}) {
  const { u } = S;
  const cx = x + w / 2, cy = y + h / 2;
  g.save();
  g.translate(cx, cy); g.rotate(rot); g.scale(press, press);
  const P = cutRect(w, h, seed, u);
  shadowed(g, p => { p.fillStyle = col; p.fill(P); }, { d: (0.55 + 1.5 * lift) * u, b: (0.8 + 2 * lift) * u, a: 0.3 });
  g.fillStyle = col; g.fill(P);
  if (rule) {
    const m = Math.min(1.1 * u, h * 0.09), m2 = m + Math.max(0.45 * u, h * 0.035);
    g.strokeStyle = rgba(PAL.ink, 0.82);
    g.lineWidth = Math.max(1.2, 0.3 * u); g.strokeRect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m);
    g.lineWidth = Math.max(0.8, 0.11 * u); g.strokeRect(-w / 2 + m2, -h / 2 + m2, w - 2 * m2, h - 2 * m2);
  }
  if (taped) {
    const tw = Math.min(9 * u, w * 0.3), th = Math.min(2.8 * u, tw * 0.34);
    tapeAt(g, -w / 2 + tw * 0.18, -h / 2 + th * 0.1, tw, th, -0.62, `${seed}:a`);
    tapeAt(g, w / 2 - tw * 0.18, -h / 2 + th * 0.1, tw, th, 0.6, `${seed}:b`);
  }
  g.restore();
}
function tapeAt(g, x, y, w, h, rot, seed) {
  const R = rng(`tape:${seed}`);
  g.save();
  g.translate(x, y); g.rotate(rot);
  const teeth = 7, pts = [];
  for (let i = 0; i <= teeth; i++) pts.push([w / 2 - (i % 2 ? 0.06 * h * (2 + 3 * R()) : 0), -h / 2 + (h * i) / teeth]);
  for (let i = teeth; i >= 0; i--) pts.push([-w / 2 + (i % 2 ? 0.06 * h * (2 + 3 * R()) : 0), -h / 2 + (h * i) / teeth]);
  const P = poly(pts);
  g.fillStyle = 'rgba(70, 50, 30, 0.2)'; g.save(); g.translate(h * 0.06, h * 0.12); g.fill(P); g.restore();
  g.fillStyle = 'rgba(240, 230, 200, 0.86)'; g.fill(P);
  g.save(); g.clip(P); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-w / 2, -h * 0.32, w, h * 0.18);
  g.strokeStyle = 'rgba(150, 130, 95, 0.35)'; g.lineWidth = Math.max(1, h * 0.04); g.stroke(P); g.restore();
  g.restore();
}
/** A strip of tape at (x, y), `w` x `h` px, turned by `rot`; `press` > 1 is the drawing it slaps on. */
export function tapeStrip(g, x, y, w, h, rot, seed = 'tape', press = 1) {
  g.save(); g.translate(x, y); g.scale(press, press); tapeAt(g, 0, 0, w, h, rot, seed); g.restore();
}

/**
 * A rubber stamp in red ink at (x, y): `text` in capitals in a double frame, turned by `rot`,
 * the ink broken where the stamp did not touch. `press` 0..1 (0 the stamp is not there yet).
 */
export function stamp(g, S, x, y, text, { size = 4, rot = -0.18, col = PAL.red, press = 1, seed = 'stamp' } = {}) {
  if (press <= 0) return;
  const im = inked(S, text, size, col, seed);
  g.save();
  g.translate(x, y); g.rotate(rot);
  const s = press < 1 ? 1 + 0.25 * (1 - press) : 1;
  g.scale(s, s);
  g.globalAlpha = 0.86 * clamp(press * 1.5);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(im, -im.width / 2, -im.height / 2);
  g.restore();
}
/** The box [x, y, w, h] px a stamp of `text` at (x, y) covers, upright. */
export function stampBox(S, x, y, text, { size = 4, col = PAL.red, seed = 'stamp' } = {}) {
  const im = inked(S, text, size, col, seed);
  return [x - im.width / 2, y - im.height / 2, im.width, im.height];
}
/** The inked face of a stamp (cached). */
function inked(S, text, size, col, seed) {
  const { u } = S, fs = size * u;
  return cached(`stamp:${text}:${Math.round(fs)}:${col}:${seed}`, () => {
    const m = document.createElement('canvas').getContext('2d');
    m.font = `900 ${fs}px Fraunces, Georgia, serif`; m.letterSpacing = `${(fs * 0.08).toFixed(1)}px`;
    const tw = m.measureText(text.toUpperCase()).width, pad = fs * 0.5;
    const w = Math.ceil(tw + 2 * pad + fs * 0.3), h = Math.ceil(fs * 1.7);
    const c = canvas(w + 8, h + 8), p = c.getContext('2d');
    p.translate(4, 4);
    p.strokeStyle = col; p.fillStyle = col;
    p.lineWidth = fs * 0.12; p.beginPath(); p.roundRect(fs * 0.06, fs * 0.06, w - fs * 0.12, h - fs * 0.12, fs * 0.22); p.stroke();
    p.lineWidth = fs * 0.04; p.beginPath(); p.roundRect(fs * 0.24, fs * 0.24, w - fs * 0.48, h - fs * 0.48, fs * 0.14); p.stroke();
    p.font = m.font; p.letterSpacing = m.letterSpacing; p.textAlign = 'center'; p.textBaseline = 'middle';
    p.fillText(text.toUpperCase(), w / 2 + fs * 0.04, h / 2 + fs * 0.06);
    // where the rubber did not touch the paper
    p.globalCompositeOperation = 'destination-out';
    const R = rng(`ink:${seed}:${text}`);
    for (let i = 0; i < (w * h) / (fs * fs) * 14; i++) {
      const r = fs * (0.02 + R() * 0.07);
      p.globalAlpha = 0.4 + R() * 0.6;
      p.beginPath(); p.arc(R() * w, R() * h, r, 0, TAU); p.fill();
    }
    p.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) { p.beginPath(); p.ellipse(R() * w, R() * h, fs * (0.6 + R()), fs * (0.15 + R() * 0.2), R() * TAU, 0, TAU); p.fill(); }
    return c;
  });
}

/** The strokes of a slap round a point: short lines that fly out for two drawings (`k` 0..1). */
export function slap(g, S, x, y, r, k, { n = 8, col = PAL.ink, seed = 'slap' } = {}) {
  if (k <= 0 || k >= 1) return;
  const { u } = S, R = rng(`slap:${seed}`);
  g.save();
  g.strokeStyle = rgba(col, 0.8); g.lineCap = 'round'; g.lineWidth = 0.5 * u;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.4, r0 = r * (1 + 0.3 * k), r1 = r0 + (1.6 + R() * 1.6) * u * (1 - k * 0.4);
    g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke();
  }
  g.restore();
}

/** A tag of cream card on a pin: its box [x, y, w, h] and the pin at its left end. */
export function tag(g, S, [x, y, w, h], { rot = 0, col = PAL.cream } = {}) {
  const { u } = S;
  g.save();
  g.translate(x, y + h / 2); g.rotate(rot);
  const P = poly([[0, -h / 2], [w, -h / 2], [w, h / 2], [0, h / 2], [-h * 0.42, 0]]);
  shadowed(g, p => { p.fillStyle = col; p.fill(P); }, { d: 0.45 * u, b: 0.8 * u, a: 0.3 });
  g.fillStyle = col; g.fill(P);
  g.fillStyle = rgba(PAL.ink, 0.18); g.fill(circle(-h * 0.08, 0, h * 0.12));
  g.restore();
  return [x - h * 0.42, y, w + h * 0.42, h];
}

/** Squared paper for a chart: a sheet of graph paper at [x, y, w, h] with a soft shadow. */
export function graphSheet(g, S, [x, y, w, h], { rot = 0, seed = 'graph' } = {}) {
  const { u } = S;
  g.save();
  g.translate(x + w / 2, y + h / 2); g.rotate(rot);
  const P = cutRect(w, h, seed, u);
  shadowed(g, p => { p.fillStyle = PAL.paper; p.fill(P); }, { d: 0.7 * u, b: 1.2 * u, a: 0.3 });
  g.fillStyle = PAL.paper; g.fill(P);
  g.save(); g.clip(P);
  const step = 2.2 * u;
  g.strokeStyle = rgba(PAL.blue, 0.14); g.lineWidth = Math.max(1, 0.08 * u);
  g.beginPath();
  for (let gx = -w / 2; gx <= w / 2; gx += step) { g.moveTo(gx, -h / 2); g.lineTo(gx, h / 2); }
  for (let gy = -h / 2; gy <= h / 2; gy += step) { g.moveTo(-w / 2, gy); g.lineTo(w / 2, gy); }
  g.stroke();
  g.restore();
  g.restore();
}

/**
 * A bar of paper torn from a sheet of `col`, from (x, y) `len` px long and `w` px thick
 * (horizontal), its far end torn. Returns the end's x.
 */
export function tornBar(g, S, x, y, len, w, col, { seed = 'bar', lift = 0 } = {}) {
  const { u } = S;
  if (len <= 0.5) return x;
  const end = jag([[x + len, y], [x + len, y + w]], { seed: `${seed}:end`, amp: 0.55 * u, step: 0.5 * u, closed: false, fine: 0.8 });
  const top = jag([[x, y], [x + len, y]], { seed: `${seed}:top`, amp: 0.08 * u, step: 1.2 * u, closed: false, fine: 0.3 });
  const bot = jag([[x + len, y + w], [x, y + w]], { seed: `${seed}:bot`, amp: 0.08 * u, step: 1.2 * u, closed: false, fine: 0.3 });
  const P = poly([...top, ...end.slice(1), ...bot.slice(1)]);
  // the white of the tear at the end
  const E = poly([...end.map(([px, py]) => [px + 0.35 * u, py]), [x + len - 0.3 * u, y + w], [x + len - 0.3 * u, y]]);
  shadowed(g, p => { p.fillStyle = col; p.fill(P); p.fillStyle = PAL.paper; p.fill(E); }, { d: (0.45 + lift) * u, b: (0.7 + lift) * u, a: 0.3 });
  g.fillStyle = PAL.paper; g.fill(E);
  g.fillStyle = col; g.fill(P);
  g.fillStyle = rgba(tint(col, 0.5), 0.35); g.fillRect(x, y + w * 0.1, len - 0.8 * u, w * 0.14);
  g.fillStyle = rgba(shade(col, 0.5), 0.25); g.fillRect(x, y + w * 0.8, len - 0.8 * u, w * 0.2);
  return x + len;
}
