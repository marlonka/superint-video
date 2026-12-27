// Everything made of paper: the texture that lies over every frame, halftone cut-outs with a
// scissor edge and a shadow, tags, the title card, the closing sheet, ransom letters, marker notes.
import { clamp, noise, rnd, rnd2 } from './util.js';

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const canvas = (w, h) => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));

// ---------------------------------------------------------------- texture

/** The paper every frame is printed on: clouds, fibres, creases, grain and a soft vignette. Multiply it over the frame. */
export function paperTexture(W, H, seed = 'paper') {
  const c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  // Clouds: two small fields of grey, blown up soft.
  for (const [cols, alpha] of [[9, .5], [34, .35]]) {
    const rows = Math.ceil((cols * H) / W), s = canvas(cols, rows), sg = s.getContext('2d'), d = sg.createImageData(cols, rows);
    for (let i = 0; i < cols * rows; i++) { const v = 236 + rnd(seed + cols, i) * 19; d.data.set([v, v, v - 2, 255], i * 4); }
    sg.putImageData(d, 0, 0);
    g.globalAlpha = alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(s, 0, 0, W, H);
  }
  g.globalAlpha = 1;
  // Fibres.
  g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = rnd(seed + 'fx', i) * W, y = rnd(seed + 'fy', i) * H, a = rnd(seed + 'fa', i) * Math.PI, l = 5 + rnd(seed + 'fl', i) * 24;
    g.strokeStyle = `rgba(60,52,44,${.03 + rnd(seed + 'fo', i) * .07})`;
    g.lineWidth = .6 + rnd(seed + 'fw', i) * .7;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * .5 + rnd2(seed + 'fc', i) * 5, y + Math.sin(a) * l * .5 + rnd2(seed + 'fd', i) * 5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // Creases: where the sheet was folded once. A dark line with a light one beside it.
  for (let i = 0; i < 3; i++) {
    const vertical = i !== 1, at = (.22 + rnd(seed + 'cr', i) * .56) * (vertical ? W : H), tilt = rnd2(seed + 'ct', i) * 18;
    for (const [off, col] of [[0, 'rgba(40,34,30,.085)'], [2.2, 'rgba(40,34,30,.03)'], [-1.6, 'rgba(255,255,255,.5)']]) {
      g.strokeStyle = col; g.lineWidth = 1.6;
      g.beginPath();
      if (vertical) { g.moveTo(at + off - tilt, 0); g.lineTo(at + off + tilt, H); } else { g.moveTo(0, at + off - tilt); g.lineTo(W, at + off + tilt); }
      g.stroke();
    }
  }
  // Grain.
  const img = g.getImageData(0, 0, W, H), d = img.data;
  let s = 2463534242;
  for (let i = 0; i < d.length; i += 4) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    const n = (((s >>> 0) % 1000) / 1000 - .5) * 15;
    d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  g.putImageData(img, 0, 0);
  // Vignette.
  const v = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, Math.hypot(W, H) * .56);
  v.addColorStop(0, 'rgba(70,58,44,0)'); v.addColorStop(1, 'rgba(70,58,44,.2)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  return c;
}

/** Dust and hairs on the glass: new ones every 8 frames. */
export function dust(ctx, W, H, slot, ink = '#1D1C20') {
  ctx.save();
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = .16 + rnd('da' + slot, i) * .3;
    ctx.beginPath(); ctx.arc(rnd('dx' + slot, i) * W, rnd('dy' + slot, i) * H, .7 + rnd('dr' + slot, i) * 1.5, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 2; i++) {
    const x = rnd('hx' + slot, i) * W, y = rnd('hy' + slot, i) * H, a = rnd('ha' + slot, i) * 6.28, l = 10 + rnd('hl' + slot, i) * 26;
    ctx.globalAlpha = .24; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + .9) * l * .6, y + Math.sin(a + .9) * l * .6, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- shadows and sheets

/** The shadow every paper piece throws: offset (5, 7), blurred 6, 32 %. `lift` 0..1 raises the piece off the sheet. */
export function shadow(ctx, u = 1, lift = 0, k = 1) {
  ctx.shadowColor = 'rgba(29,28,32,.32)';
  ctx.shadowOffsetX = 5 * u * k * (1 + lift * 1.6);
  ctx.shadowOffsetY = 7 * u * k * (1 + lift * 1.6);
  ctx.shadowBlur = 12 * u * k * (1 + lift);
}
export function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }

/** A sheet cut by hand: a rectangle whose corners and edges are a little off. Centred on 0, 0. */
export function sheetPath(ctx, w, h, seed, off = 1.6) {
  const j = i => rnd2(seed, i) * off, x = w / 2, y = h / 2;
  ctx.beginPath();
  ctx.moveTo(-x + j(0), -y + j(1));
  ctx.lineTo(j(2) * 8, -y + j(3) * .6);
  ctx.lineTo(x + j(4), -y + j(5));
  ctx.lineTo(x + j(6) * .6, j(7) * 6);
  ctx.lineTo(x + j(8), y + j(9));
  ctx.lineTo(j(10) * 8, y + j(11) * .6);
  ctx.lineTo(-x + j(12), y + j(13));
  ctx.lineTo(-x + j(14) * .6, j(15) * 6);
  ctx.closePath();
}

/** A sheet with its shadow. */
export function sheet(ctx, w, h, color, seed, u = 1, lift = 0, k = 1) {
  ctx.save();
  shadow(ctx, u, lift, k);
  ctx.fillStyle = color;
  sheetPath(ctx, w, h, seed, 1.6 * u);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- cut-outs

/**
 * A cut-out from a picture drawn in greys: a black-and-white print with a halftone screen
 * (5 px dots at 45°, mixed in at 34 %, contrast 1.25, grain), cut out with a 7 px white edge.
 * `piece` = {w, h, draw(ctx, w, h), halftone?: false for line art on cream paper}.
 * Returns a canvas with a margin `m` around the picture; draw it with shadow().
 */
export function cutout(piece, scale, seed, look) {
  const m = Math.ceil(14 * scale), W = Math.ceil(piece.w * scale) + 2 * m, H = Math.ceil(piece.h * scale) + 2 * m;
  const art = canvas(W, H), a = art.getContext('2d');
  a.translate(m, m); a.scale(scale, scale);
  piece.draw(a, piece.w, piece.h, look);
  a.setTransform(1, 0, 0, 1, 0, 0);
  if (piece.halftone !== false) halftone(a, W, H, scale, seed, look);

  const sil = canvas(W, H), s = sil.getContext('2d');
  s.drawImage(art, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = look.edge;
  s.fillRect(0, 0, W, H);
  const out = canvas(W, H), o = out.getContext('2d');
  // The scissors: the outline pushed out by about 7 px, never by quite the same amount.
  const edge = piece.edge ?? 7;
  if (edge) for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2, r = (edge + rnd2(seed + 'cut', i) * 1.7) * scale;
    o.drawImage(sil, Math.cos(ang) * r, Math.sin(ang) * r);
    if (i % 3 === 0) o.drawImage(sil, Math.cos(ang) * r * .5, Math.sin(ang) * r * .5);
  }
  o.drawImage(art, 0, 0);
  return { canvas: out, m, w: W, h: H };
}

function halftone(g, W, H, scale, seed, look) {
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const ink = rgb(look.ink), white = rgb(look.edge);
  const period = 5 * scale, c = Math.SQRT1_2 / period, aa = .7 / period;
  let s = 88172645 ^ Math.floor(rnd(seed) * 1e9) || 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!d[i + 3]) continue;
    let L = (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255;
    L = clamp((L - .5) * 1.25 + .5);
    const u = (x + y) * c, v = (y - x) * c, fu = u - Math.floor(u) - .5, fv = v - Math.floor(v) - .5;
    const dist = Math.hypot(fu, fv), r = .68 * Math.sqrt(1 - L);
    const dot = clamp((r - dist) / aa + .5);          // 1 inside a dot
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    const grain = (((s >>> 0) % 1000) / 1000 - .5) * .09;
    const val = clamp(L * .66 + (1 - dot) * .34 + grain);
    d[i] = ink[0] + (white[0] - ink[0]) * val; d[i + 1] = ink[1] + (white[1] - ink[1]) * val; d[i + 2] = ink[2] + (white[2] - ink[2]) * val;
  }
  g.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- type on paper

/** Break a text into lines no wider than `width`. Honours line breaks in the text. */
export function wrap(ctx, text, width) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/**
 * The squares of a ransom line: one cut-paper letter each, cycling three faces on three papers.
 * Returns {boxes: [{ch, x, w, h, dy, rot, face, paper, ink}], width, height}; x is the left edge.
 */
export function ransomLayout(ctx, text, size, seed, look) {
  const kinds = [
    { face: f => `900 ${f}px ${look.serif}`, paper: look.ink, ink: look.sheet, k: .8 },
    { face: f => `700 ${f}px ${look.poster}`, paper: look.sheet, ink: look.ink, k: .82 },
    { face: f => `700 ${f}px ${look.typer}`, paper: look.yellow, ink: look.ink, k: .8 },
    { face: f => `700 ${f}px ${look.poster}`, paper: look.ink, ink: look.yellow, k: .82 },
    { face: f => `900 ${f}px ${look.serif}`, paper: look.sheet, ink: look.ink, k: .8 },
    { face: f => `700 ${f}px ${look.poster}`, paper: look.yellow, ink: look.ink, k: .82 },
  ];
  const boxes = [];
  let x = 0, n = 0;
  const start = Math.floor(rnd(seed) * kinds.length);
  for (const ch of String(text)) {
    if (ch === ' ') { x += size * .34; continue; }
    const kind = kinds[(start + n * 5 + (rnd(seed + 'k', n) > .8 ? 1 : 0)) % kinds.length];
    const f = size * kind.k * (1 + rnd2(seed + 'f', n) * .06);
    ctx.font = kind.face(f);
    const gw = ctx.measureText(ch).width;
    const w = Math.max(gw + size * .26, size * .5), h = size * (1.02 + rnd2(seed + 'h', n) * .05);
    boxes.push({ ch, x, w, h, dy: rnd2(seed + 'y', n) * size * .05, rot: rnd2(seed + 'r', n) * 4.5, font: kind.face(f), paper: kind.paper, ink: kind.ink, n });
    x += w + size * .035;
    n++;
  }
  return { boxes, width: x - size * .035, height: size * 1.07 };
}

/** Draws ransom squares whose `shown(box)` gives {scale, lift} (or null while the letter has not landed). Origin: left edge, vertical middle. */
export function ransom(ctx, layout, seed, shown, u = 1) {
  for (const b of layout.boxes) {
    const st = shown(b);
    if (!st) continue;
    ctx.save();
    ctx.translate(b.x + b.w / 2 + (st.x || 0) * u, b.dy + (st.y || 0) * u);
    ctx.rotate(((b.rot + (st.a || 0)) * Math.PI) / 180);
    ctx.scale(st.scale, st.scale);
    sheet(ctx, b.w, b.h, b.paper, seed + b.n, u, st.lift, .7);
    ctx.fillStyle = b.ink; ctx.font = b.font; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const mt = ctx.measureText(b.ch), asc = mt.actualBoundingBoxAscent, desc = mt.actualBoundingBoxDescent;
    // Sit capitals and digits in the square's middle; keep punctuation where the face puts it.
    const tall = asc + desc > b.h * .38;
    ctx.fillText(b.ch, 0, tall ? (asc - desc) / 2 : b.h * .3);
    ctx.restore();
  }
}

/** A marker note written on from the left. `p` 0..1 over the whole text; lines are written one after another. */
export function note(ctx, lines, size, p, look, align = 'left') {
  ctx.font = `700 ${size}px ${look.marker}`;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = look.ink;
  // The handwriting face is a pen; a stroke around it makes it the felt marker.
  ctx.strokeStyle = look.ink; ctx.lineWidth = size * .05; ctx.lineJoin = 'round';
  const lh = size * 1.02, total = lines.reduce((n, l) => n + l.length, 0) || 1;
  const widths = lines.map(l => ctx.measureText(l).width), wide = Math.max(...widths);
  let done = 0;
  lines.forEach((line, i) => {
    const part = clamp((p * total - done) / (line.length || 1));
    done += line.length;
    if (part <= 0) return;
    const x = align === 'center' ? (wide - widths[i]) / 2 : align === 'right' ? wide - widths[i] : 0, y = i * lh;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - size * .2, y - size * 1.1, (widths[i] + size * .3) * part + size * .1, size * 1.6);
    ctx.clip();
    ctx.fillText(line, x, y);
    ctx.strokeText(line, x, y);
    ctx.restore();
  });
  return { width: wide, height: lh * (lines.length - 1) + size, lineHeight: lh };
}
