/**
 * gilded-illumination folio: the illuminator's work on a page. Every function paints into a page
 * (kit/page.js) in world units, y down, and is a pure function of its arguments; geometry is
 * built once (cached) and painted every frame.
 *
 *   the book:   book (desk, vellum, one page or an open spread, the text blocks), ruling
 *   borders:    vine (an ink stem with sprays ending in gold ivy leaves and bezants), bar,
 *               frame (a gold band between coloured fillets), corner (a curling acanthus leaf)
 *   grounds:    ground (chequer, lozenge diaper, or burnished gold with punched rosettes)
 *   initials:   initial (a gold letter on a coloured panel, with a scene inside if asked),
 *               lombard (a painted letter with penwork flourishing), filler (a line filler)
 *   things:     roundel, quatrefoil, banner (a painted scroll with words), candle, quill
 */
import { page, PAINT, INK, ROOM, PIG, smooth, poly, circle, ring, rectPath, ellipse, place, hash, mix, clamp, lerp, rgba, setText, drawText, TAU } from './page.js';
import { cached } from './world.js';

export { cached };

// ---------------------------------------------------------------- the book

/**
 * The desk and the book on it: one page (spread: false) or an open spread centred on x, with the
 * top edge at y. Returns {pages: [{x0, y0, x1, y1, block, side}], gutter}; `block` is the text
 * area inside the margins (the medieval proportions: narrow inner and top, wide outer and foot).
 */
export function book(P, { x = 0, y = 0, w = 1000, h = 1420, spread = false } = {}) {
  P.desk();
  const pages = [];
  const make = (x0, side) => {
    const x1 = x0 + w, inner = w * 0.1, outer = w * 0.17;
    const bx0 = side === 'left' ? x0 + outer : x0 + inner, bx1 = side === 'left' ? x1 - inner : x1 - outer;
    pages.push({ x0, y0: y, x1, y1: y + h, side, block: { x0: bx0, y0: y + h * 0.085, x1: bx1, y1: y + h - h * 0.16 } });
  };
  if (spread) { make(x - w, 'left'); make(x, 'right'); P.sheet(x - w, y, x + w, y + h, { gutter: x }); }
  else { make(x - w / 2, 'right'); P.sheet(x - w / 2, y, x + w / 2, y + h); }
  return { pages, gutter: spread ? x : null };
}

/** Faint ruling in plummet across a text block, with the bounding lines running to the edges. */
export function ruling(P, b, { pitch = 60, y1 = b.y1, alpha = 0.16, pageY = [b.y0 - 200, b.y1 + 260] } = {}) {
  const A = P.A;
  A.save(); A.strokeStyle = `rgba(150,96,60,${alpha})`; A.lineWidth = Math.max(0.7 / P.cam.z, 1.1);
  A.beginPath();
  for (let yy = b.y0; yy <= y1 + 0.5; yy += pitch) { A.moveTo(b.x0 - 6, yy); A.lineTo(b.x1 + 6, yy); }
  for (const xx of [b.x0, b.x1]) { A.moveTo(xx, pageY[0]); A.lineTo(xx, pageY[1]); }
  A.stroke();
  A.restore();
}

// ---------------------------------------------------------------- borders

/** A gold ivy leaf: three pointed lobes on a short stalk, as a polygon at (x, y), size s, angle a. */
function ivyPts(x, y, s, a) {
  const pts = [[0, 0], [-0.32, -0.18], [-0.62, -0.12], [-0.5, -0.42], [-0.62, -0.78, 1], [-0.22, -0.66], [0, -1.02, 1], [0.22, -0.66], [0.62, -0.78, 1], [0.5, -0.42], [0.62, -0.12], [0.32, -0.18]];
  return place(pts.map(([px, py, c]) => (c ? [px * s, py * s, 1] : [px * s, py * s])), { a: a + Math.PI / 2, dx: x, dy: y });
}

/**
 * A vine: an ink stem along `pts` (two hairlines, as the penman drew it) with sprays curling off
 * both sides, each ending in a gold ivy leaf, a gold bezant with its three hairs, or a painted
 * leaf. `grow` 0 → 1 draws the stem from its start and opens the sprays as it passes them.
 */
export function vine(P, pts, { key = 'vine', every = 70, reach = 70, grow = 1, leafSize = 26, gold = 0.65, colors = [PAINT.azure, PAINT.rose, PAINT.verdigris] } = {}) {
  const geo = cached(`vine:${key}:${JSON.stringify(pts)}:${every}:${reach}:${leafSize}:${gold}:${colors.join()}`, () => {
    const s = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
      for (let j = 0; j < n; j++) s.push([lerp(x0, x1, j / n), lerp(y0, y1, j / n)]);
    }
    s.push(pts[pts.length - 1]);
    const len = [0];
    for (let i = 1; i < s.length; i++) len.push(len[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
    const total = len[len.length - 1], sprays = [];
    for (let d = every * 0.6, k = 0; d < total - every * 0.3; d += every * (0.85 + hash(key, 'e', k) * 0.3), k++) {
      const i = len.findIndex(v => v >= d), [x, y] = s[i], [xa, ya] = s[Math.max(0, i - 1)], [xb, yb] = s[Math.min(s.length - 1, i + 1)];
      const ta = Math.atan2(yb - ya, xb - xa), side = k % 2 ? 1 : -1, r = reach * (0.7 + hash(key, 'r', k) * 0.45);
      // the spray: a curl out from the stem, turning back on itself
      const curl = [];
      for (let j = 0; j <= 14; j++) {
        const t = j / 14, ang = ta + side * (0.35 + t * 2.3), rr = r * (0.15 + t * 0.85) * (1 - t * 0.35);
        curl.push([x + Math.cos(ang) * rr * 0.9 + Math.cos(ta) * t * r * 0.35, y + Math.sin(ang) * rr * 0.9 + Math.sin(ta) * t * r * 0.35]);
      }
      const end = curl[curl.length - 1], prev = curl[curl.length - 3];
      const roll = hash(key, 'k', k);
      const kind = roll < gold * 0.62 ? 'ivy' : roll < gold ? 'bezant' : 'leaf';
      sprays.push({ d, curl, end, a: Math.atan2(end[1] - prev[1], end[0] - prev[0]), kind, color: colors[k % colors.length], side, k });
    }
    return { s, len, total, sprays };
  });
  const upto = geo.total * clamp(grow);
  const stem = geo.s.filter((_, i) => geo.len[i] <= upto);
  if (stem.length > 1) {
    P.trace(stem, 4.2, { w0: 0.5, w1: 0.2, alpha: 0.88, per: 1 });
    P.trace(stem.map(([x, y]) => [x + 5, y + 2]), 1.8, { w0: 0.4, w1: 0.2, alpha: 0.5, per: 1 });
  }
  for (const sp of geo.sprays) {
    const open = clamp((upto - sp.d) / (every * 0.8));
    if (open <= 0) continue;
    const n = Math.max(2, Math.round(sp.curl.length * open));
    P.trace(sp.curl.slice(0, n), 2.8, { w0: 0.7, w1: 0.3, alpha: 0.85, per: 3 });
    if (open < 1) continue;
    const [ex, ey] = sp.end, s = leafSize;
    // The pen trails a short cluster of berries down alternate curls.
    if (sp.k % 2 === 0) {
      const [x, y] = sp.curl[7];
      const tip = place([[0, 0], [s * 0.6, s * 0.4 * sp.side], [1.22 * s, s * 0.22 * sp.side]], { dx: x, dy: y, a: sp.a - sp.side * 1.8 });
      P.trace(tip, 2.4, { w0: 0.94, w1: 0.32 });
      for (let j = 0; j < 3; j++) {
        const a = sp.a + j * TAU / 3;
        const bx = tip[2][0] + Math.cos(a) * s * 0.2, by = tip[2][1] + Math.sin(a) * s * 0.2;
        P.piece(circle(bx, by, s * 0.15), sp.color, { lead: 1.8 });
        P.dot(bx - s * 0.046, by - s * 0.046, s * 0.052, PIG.white, 0.94);
      }
    }
    if (sp.kind === 'ivy') P.piece(smooth(ivyPts(ex, ey, s, sp.a), true, 0.35), ROOM.gold, { lead: 3, raise: 0.85, burnish: 0.9 });
    else if (sp.kind === 'bezant') {
      // Painted petals sit behind a raised and burnished gold centre.
      for (let j = 0; j < 5; j++) {
        const a = sp.a + j * TAU / 5;
        const cx = ex + Math.cos(a) * s * 0.43, cy = ey + Math.sin(a) * s * 0.43;
        P.piece(ellipse(cx, cy, s * 0.31, s * 0.245, a), sp.color, { lead: 2.2 });
        P.dot(cx, cy, s * 0.094, PIG.white, 0.95);
      }
      P.piece(circle(ex, ey, s * 0.32), ROOM.gold, { lead: 3, raise: 1, burnish: 1 });
      for (let h = -1; h <= 1; h++) {
        const a = sp.a + h * 0.55;
        P.trace([[ex + Math.cos(a) * s * 0.4, ey + Math.sin(a) * s * 0.4], [ex + Math.cos(a) * s * 0.95, ey + Math.sin(a) * s * 0.95 + 3]], 1.6, { w0: 0.8, w1: 0.1, alpha: 0.8 });
      }
    } else {
      const lp = place([[0, 0], [0.3, -0.25], [0.32, -0.62], [0, -1.05, 1], [-0.32, -0.62], [-0.3, -0.25]].map(([a, b, c]) => (c ? [a * s * 1.1, b * s * 1.3, 1] : [a * s * 1.1, b * s * 1.3])), { a: sp.a + Math.PI / 2, dx: ex, dy: ey });
      P.piece(smooth(lp, true, 0.5), sp.color, { lead: 3, id: `${key}-l${sp.k}` });
      P.scrape([[ex, ey], lerpPt(lp[3], [ex, ey], 0.25)], 2.2);
    }
  }
}
const lerpPt = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** A border bar from (x0, y0) to (x1, y1): a raised gold strip between two coloured fillets. */
export function bar(P, x0, y0, x1, y1, { w = 22, colors = [PAINT.azure, PAINT.rose], key = 'bar' } = {}) {
  const vertical = Math.abs(x1 - x0) < Math.abs(y1 - y0);
  const r = vertical ? rectPath(x0 - w / 2, y0, w, y1 - y0) : rectPath(x0, y0 - w / 2, x1 - x0, w);
  // fillets in alternating colours, with white hairlines
  const L = vertical ? y1 - y0 : x1 - x0, seg = w * 4.2, n = Math.max(1, Math.round(L / seg));
  for (let i = 0; i < n; i++) {
    const a = (i * L) / n, b = ((i + 1) * L) / n;
    const pr = vertical ? rectPath(x0 - w / 2, y0 + a, w, b - a) : rectPath(x0 + a, y0 - w / 2, b - a, w);
    P.piece(pr, colors[i % colors.length], { lead: 0, id: `${key}-${i}` });
  }
  const g = vertical ? rectPath(x0 - w * 0.2, y0, w * 0.4, y1 - y0) : rectPath(x0, y0 - w * 0.2, x1 - x0, w * 0.4);
  P.gold(g, { raise: 0.9, burnish: 0.95 });
  P.lead(r, 3.5); P.lead(g, 2.5);
}

/**
 * A miniature's frame: a band of raised gold between a coloured outer fillet and an inner one,
 * with white lines. Returns the inner rectangle.
 */
export function frame(P, x0, y0, x1, y1, { band = 26, outer = PAINT.rose, inner = PAINT.azure, key = 'fr' } = {}) {
  const f = band * 0.45;
  P.piece(bandRect(x0, y0, x1, y1, f), outer, { lead: 3, id: `${key}-o` });
  P.gold(bandRect(x0 + f, y0 + f, x1 - f, y1 - f, band), { raise: 0.85, burnish: 1 });
  P.lead(rectPath(x0 + f, y0 + f, x1 - x0 - 2 * f, y1 - y0 - 2 * f), 2.5);
  const i0 = f + band;
  P.piece(bandRect(x0 + i0, y0 + i0, x1 - i0, y1 - i0, f), inner, { lead: 3, id: `${key}-i` });
  const A = P.A;
  A.save(); A.strokeStyle = rgba(PAINT.white, 0.75); A.lineWidth = 1.6;
  A.strokeRect(x0 + f / 2, y0 + f / 2, x1 - x0 - f, y1 - y0 - f);
  A.strokeRect(x0 + i0 + f / 2, y0 + i0 + f / 2, x1 - x0 - 2 * i0 - f, y1 - y0 - 2 * i0 - f);
  A.restore();
  return { x0: x0 + i0 + f, y0: y0 + i0 + f, x1: x1 - i0 - f, y1: y1 - i0 - f };
}
/** The band between a rectangle and the one inset by t (the inner one wound the other way). */
const bandRect = (x0, y0, x1, y1, t) => {
  const p = new Path2D();
  p.rect(x0, y0, x1 - x0, y1 - y0);
  p.moveTo(x0 + t, y0 + t); p.lineTo(x0 + t, y1 - t); p.lineTo(x1 - t, y1 - t); p.lineTo(x1 - t, y0 + t); p.closePath();
  return p;
};

/** A curling acanthus leaf in a colour, modelled darker inside and lit with white, at (x, y). */
export function corner(P, x, y, s, { a = 0, color = PAINT.azure, key = 'ac' } = {}) {
  const pts = place([[0, 0], [0.35, -0.2], [0.75, -0.15], [1.0, -0.42], [0.82, -0.62], [0.95, -0.9, 1], [0.6, -0.78], [0.42, -1.02, 1], [0.2, -0.7], [-0.05, -0.95, 1], [-0.12, -0.5], [-0.3, -0.3]].map(([px, py, c]) => (c ? [px * s, py * s, 1] : [px * s, py * s])), { a, dx: x, dy: y });
  const path = smooth(pts, true, 0.45);
  P.piece(path, color, { lead: 3.5, id: key, paint: () => {
    P.shade(path, x, y, x + Math.cos(a - 0.8) * s, y + Math.sin(a - 0.8) * s, 0.55);
    P.scrape(place([[0.1 * s, -0.12 * s], [0.45 * s, -0.42 * s], [0.62 * s, -0.75 * s]], { a, dx: x, dy: y }), s * 0.06);
    P.scrape(place([[0.05 * s, -0.25 * s], [0.12 * s, -0.6 * s]], { a, dx: x, dy: y }), s * 0.05);
  } });
}

// ---------------------------------------------------------------- grounds

/**
 * A patterned ground clipped to `path` over the box b: 'chequer' (squares in two colours, gold
 * dots at the corners, white crosses), 'diaper' (lozenges with gold lines and white dots), or
 * 'gold' (burnished leaf with rosettes of punches).
 */
export function ground(P, path, b, { kind = 'chequer', a = PAINT.azure, c = PAINT.rose, d = 56, key = 'gr' } = {}) {
  P.clip(path, () => {
    if (kind === 'gold') {
      P.gold(rectPath(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0), { raise: 0.35, burnish: 1 });
      // rosettes of punches on a lattice
      const M = P.M, A = P.A;
      for (let y = b.y0 + d / 2, j = 0; y < b.y1 + d; y += d, j++) {
        for (let x = b.x0 + (j % 2 ? d / 2 : 0), i = 0; x < b.x1 + d; x += d, i++) {
          for (let k = 0; k < 7; k++) {
            const ang = (k / 6) * TAU, rr = k === 6 ? 0 : d * 0.16;
            const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
            M.fillStyle = 'rgb(255,40,255)'; M.beginPath(); M.arc(px, py, d * 0.045, 0, TAU); M.fill();
            A.fillStyle = 'rgba(80,52,14,.4)'; A.beginPath(); A.arc(px, py, d * 0.03, 0, TAU); A.fill();
          }
        }
      }
      return;
    }
    if (kind === 'diaper') {
      P.piece(rectPath(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0), a, { lead: 0, id: `${key}-g`, flat: true });
      const A = P.A, M = P.M, h = d / 2;
      // lozenges in two colours: rows half a lozenge apart, every other row shifted by half
      for (let j = -2, y = b.y0 - d; y < b.y1 + d; j++, y = b.y0 + j * h) {
        for (let x = b.x0 - d + (j & 1 ? h : 0); x < b.x1 + d; x += d) {
          A.fillStyle = vary2((j & 1) ? a : c, `${key}${Math.round(x)}:${j}`);
          A.fill(poly([[x, y - h], [x + h, y], [x, y + h], [x - h, y]]));
          P.dot(x, y, d * 0.06, PAINT.white, 0.85);
          for (let k = 0; k < 4; k++) P.dot(x + Math.cos(k * Math.PI / 2) * d * 0.15, y + Math.sin(k * Math.PI / 2) * d * 0.15, d * 0.028, PAINT.white, 0.8);
        }
      }
      // the gold lattice along the lozenges' edges
      const g = new Path2D(), span = (b.x1 - b.x0) + (b.y1 - b.y0) + 2 * d;
      for (let c0 = -span; c0 <= span; c0 += d) {
        const u = c0 + h;
        g.moveTo(b.x0 + u - span, b.y0 - span); g.lineTo(b.x0 + u + span, b.y0 + span);
        g.moveTo(b.x0 + u + span, b.y0 - span); g.lineTo(b.x0 + u - span, b.y0 + span);
      }
      A.save(); A.strokeStyle = ROOM.gold; A.lineWidth = d * 0.075; A.stroke(g); A.restore();
      M.save(); M.strokeStyle = 'rgb(255,110,235)'; M.lineWidth = d * 0.075; M.stroke(g); M.restore();
      A.save(); A.strokeStyle = rgba(INK.ink, 0.55); A.lineWidth = 0.9; A.stroke(g); A.restore();
      return;
    }
    // chequer
    for (let y = b.y0, j = 0; y < b.y1; y += d, j++) {
      for (let x = b.x0, i = 0; x < b.x1; x += d, i++) {
        P.piece(rectPath(x, y, d, d), (i + j) % 2 ? a : c, { lead: 0, id: `${key}-${i}-${j}`, vary: 0.05 });
        const cx = x + d / 2, cy = y + d / 2, r = d * 0.18;
        P.trace([[cx - r, cy], [cx + r, cy]], d * 0.05, { color: PAINT.white, alpha: 0.85, w0: 0.6, w1: 0.6 });
        P.trace([[cx, cy - r], [cx, cy + r]], d * 0.05, { color: PAINT.white, alpha: 0.85, w0: 0.6, w1: 0.6 });
      }
    }
    for (let y = b.y0, j = 0; y <= b.y1 + 1; y += d, j++) for (let x = b.x0; x <= b.x1 + 1; x += d) P.gold(circle(x, y, d * 0.09), { raise: 1, burnish: 1 });
  });
}
const vary2 = (hex, id) => mix(hex, hash('g', id) > 0.5 ? '#ffffff' : '#000000', hash('gv', id) * 0.06);

// ---------------------------------------------------------------- initials

/**
 * A gold initial on a painted panel: an outer frame in one colour with white penwork, an inner
 * field in another (or a scene: scene(box) is painted inside, behind the letter), the letter in
 * raised burnished gold outlined in ink. (x, y) is the panel's top-left, size its side.
 */
export function initial(P, ch, x, y, size, { outer = PAINT.rose, inner = PAINT.azure, scene = null, key = 'init', reveal = 1 } = {}) {
  const f = size * 0.085;
  const box = { x0: x + f, y0: y + f, x1: x + size - f, y1: y + size - f };
  P.piece(rectPath(x, y, size, size), outer, { lead: 4, id: `${key}-o` });
  // white penwork on the frame: a running scroll and dots
  for (let i = 0; i < 4; i++) {
    const s = cached(`ipw:${size}:${i}`, () => {
      const pts = [];
      for (let k = 0; k <= 48; k++) { const t = k / 48; pts.push([t, Math.sin(t * Math.PI * 8) * 0.22]); }
      return pts;
    });
    const L = size - f, ax = [x + f / 2, y + f / 2, x + size - f / 2, y + size - f / 2];
    const pts = s.map(([t, o]) => (i === 0 ? [ax[0] + t * L, ax[1] + o * f] : i === 1 ? [ax[2] + o * f, ax[1] + t * L] : i === 2 ? [ax[2] - t * L, ax[3] + o * f] : [ax[0] + o * f, ax[3] - t * L]));
    P.trace(pts, f * 0.13, { color: PAINT.white, alpha: 0.85, w0: 0.6, w1: 0.6, per: 1 });
  }
  const field = rectPath(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
  P.piece(field, inner, { lead: 3, id: `${key}-i` });
  if (scene) P.clip(field, () => scene(box));
  else {
    // white tracery on the field
    const n = 3, step = (box.x1 - box.x0) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = box.x0 + (i + 0.5) * step, cy = box.y0 + (j + 0.5) * step;
      for (let k = 0; k < 4; k++) P.dot(cx + Math.cos(k * Math.PI / 2 + 0.785) * step * 0.18, cy + Math.sin(k * Math.PI / 2 + 0.785) * step * 0.18, step * 0.035, PAINT.white, 0.85);
      P.dot(cx, cy, step * 0.05, PAINT.white, 0.9);
    }
  }
  if (reveal <= 0) return box;
  // the letter
  const A = P.A, M = P.M, fs = size * 0.84;
  A.save(); M.save();
  for (const c of [A, M]) { c.font = `400 ${fs}px "Superint Scriptorium", serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; }
  const m = A.measureText(ch), asc = m.actualBoundingBoxAscent, des = m.actualBoundingBoxDescent;
  // centre the glyph's ink, not its advance, in the panel
  const cx = x + size / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
  const base = y + size / 2 + (asc - des) / 2;
  A.globalAlpha = clamp(reveal);
  A.fillStyle = ROOM.gold; A.fillText(ch, cx, base);
  M.fillStyle = `rgb(255,255,${Math.round(255 * clamp(reveal))})`; M.fillText(ch, cx, base);
  A.globalAlpha = 1;
  A.lineJoin = 'round'; A.strokeStyle = INK.ink; A.lineWidth = Math.max(1.2, size * 0.011); A.strokeText(ch, cx, base);
  A.restore(); M.restore();
  return box;
}

/**
 * A painted (Lombardic) initial in `color` with penwork in `pen`: loops and hairlines round the
 * letter and a long flourish down the margin. (x, y) the letter's top-left (its top-right with
 * right: true), size its height.
 */
export function lombard(P, ch, x, y, size, { color = INK.blue, pen = INK.red, key = 'lb', tail = 1.6, reveal = 1, right = false } = {}) {
  const A = P.A, M = P.M;
  A.save(); M.save();
  for (const c of [A, M]) { c.font = `400 ${size * 1.22}px "Superint Scriptorium", serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; }
  const m = A.measureText(ch), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
  if (right) x -= w;
  const base = y + size;
  A.fillStyle = color; A.fillText(ch, x + m.actualBoundingBoxLeft, base);
  M.fillStyle = 'rgb(0,40,0)'; M.fillText(ch, x + m.actualBoundingBoxLeft, base);
  A.restore(); M.restore();
  // penwork: a frame of hairlines with pearls, and a flourish down the margin
  if (reveal <= 0) return { x0: x, y0: y, x1: x + w, y1: base };
  const g = cached(`lomb:${key}:${size}:${w}:${tail}:${x}:${y}`, () => {
    const out = [], pad = size * 0.12;
    const x0 = x - pad, y0 = y - pad, x1 = x + w + pad, y1 = base + pad;
    out.push({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], w: 1.6 });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      out.push({ dot: [lerp(x0, x1, t), y0 - size * 0.06], r: size * 0.022 });
      out.push({ dot: [x0 - size * 0.07, lerp(y0, y1, t)], r: size * 0.022 });
    }
    // the tail: a wavy hairline down the margin with small spirals off it
    const tx = x0 - size * 0.16, ty0 = y0, ty1 = y1 + size * tail;
    const wav = [];
    for (let k = 0; k <= 30; k++) { const t = k / 30; wav.push([tx + Math.sin(t * Math.PI * 6) * size * 0.05, lerp(ty0, ty1, t)]); }
    out.push({ pts: wav, w: 1.8 });
    for (let k = 1; k < 8; k++) {
      const t = k / 8, cy = lerp(ty0, ty1, t), side = k % 2 ? -1 : 1, sp = [];
      for (let j = 0; j <= 12; j++) { const a = j / 12 * TAU * 1.1, r = size * 0.11 * (1 - j / 14); sp.push([tx + side * size * 0.06 + side * Math.cos(a) * r, cy + Math.sin(a) * r]); }
      out.push({ pts: sp, w: 1.3 });
    }
    return out;
  });
  const n = Math.round(g.length * clamp(reveal));
  for (const it of g.slice(0, n)) {
    if (it.dot) P.dot(it.dot[0], it.dot[1], it.r, pen, 0.9);
    else P.trace(it.pts, it.w, { color: pen, alpha: 0.85, w0: 0.7, w1: 0.7, per: 2 });
  }
  return { x0: x, y0: y, x1: x + w, y1: base };
}

/** A line filler: a bar of red and blue with white dots, from x0 to x1 at y, h tall. */
export function filler(P, x0, x1, y, h, { key = 'fill' } = {}) {
  if (x1 - x0 < h * 1.5) return;
  const n = Math.max(1, Math.round((x1 - x0) / (h * 2.2)));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    P.piece(rectPath(a, y - h / 2, b - a, h), i % 2 ? INK.red : INK.blue, { lead: 0, id: `${key}-${i}` });
    P.dot((a + b) / 2, y, h * 0.16, PAINT.white, 0.9);
  }
  P.lead(rectPath(x0, y - h / 2, x1 - x0, h), 2);
}

// ---------------------------------------------------------------- things

/** A round frame: a gold ring between fillets. Returns the inner radius. */
export function roundel(P, x, y, r, { band = 16, outer = PAINT.rose, inner = PAINT.azure, key = 'rd' } = {}) {
  const f = band * 0.5;
  P.piece(ring(x, y, r - f, r), outer, { lead: 3, id: `${key}-o` });
  P.gold(ring(x, y, r - f - band, r - f), { raise: 0.9, burnish: 1 });
  P.lead(circle(x, y, r - f), 2.5); P.lead(circle(x, y, r - f - band), 2.5);
  P.piece(ring(x, y, r - f * 2 - band, r - f - band), inner, { lead: 3, id: `${key}-i` });
  const A = P.A;
  A.save(); A.strokeStyle = rgba(PAINT.white, 0.75); A.lineWidth = 1.5;
  A.beginPath(); A.arc(x, y, r - f / 2, 0, TAU); A.stroke();
  A.beginPath(); A.arc(x, y, r - f * 1.5 - band, 0, TAU); A.stroke();
  A.restore();
  return r - f * 2 - band;
}

/** The outline of a quatrefoil (four lobes) of radius r as points. */
export function quatrefoil(x, y, r, n = 120) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = 0.72 + 0.28 * Math.abs(Math.cos(2 * a));
    pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  return pts;
}

/**
 * A painted scroll carrying words (T from setText, centred): white with modelled curls at both
 * ends, ink letters, accents in red.
 */
export function banner(P, T, { pad = 0.55, reveal = 1, key = 'bn' } = {}) {
  const h = T.height + T.size * pad * 2, x0 = T.x - T.width / 2 - T.size * 0.9, x1 = T.x + T.width / 2 + T.size * 0.9;
  const y0 = T.y - T.size * pad, y1 = y0 + h, r = h * 0.38;
  const body = smooth([[x0, y0 + 6, 1], [lerp(x0, x1, 0.5), y0 - 6], [x1, y0 + 6, 1], [x1, y1 + 6, 1], [lerp(x0, x1, 0.5), y1 - 6], [x0, y1 + 6, 1]], true, 0.6);
  P.piece(body, PAINT.white, { lead: 4, id: `${key}-b`, paint: () => { P.shade(body, x0, y1, x0, y0, 0.25); } });
  for (const [ex, sg] of [[x0, -1], [x1, 1]]) {
    const curl = ellipse(ex + sg * r * 0.25, y0 + h * 0.5 + 6, r * 0.6, h * 0.55);
    P.piece(curl, mix(PAINT.white, '#c9b28c', 0.45), { lead: 4, id: `${key}-c${sg}`, paint: () => P.shade(curl, ex + sg * r, y1, ex, y0, 0.4) });
    P.leadLine([[ex + sg * r * 0.25, y0 + h * 0.2], [ex + sg * r * 0.5, y0 + h * 0.55], [ex + sg * r * 0.2, y0 + h * 0.85]], 3, false);
  }
  P.write(T, { reveal });
  return { x0, y0, x1, y1 };
}

/** A candle on the desk: wax, a pool of melted wax, and (if lit) a flame that gives light. */
export function candle(P, x, y, h, { lit = 1, t = 0, w = 46 } = {}) {
  const wax = smooth([[x - w / 2, y, 1], [x - w / 2, y - h, 1], [x - w * 0.15, y - h - 6], [x + w * 0.2, y - h + 4], [x + w / 2, y - h, 1], [x + w / 2, y, 1]], true, 0.5);
  P.piece(ellipse(x, y, w * 1.6, w * 0.45), mix('#6a4a2a', '#c9a36a', 0.4), { lead: 3, id: 'cn-dish' });
  P.piece(wax, '#eadcb8', { lead: 3, id: 'cn-wax', paint: () => P.shade(wax, x + w / 2, y, x - w / 2, y, 0.35) });
  P.trace([[x, y - h - 2], [x + 1, y - h - 14]], 3, { w0: 1, w1: 1, color: '#1a120c' });
  if (lit <= 0) return;
  const s = lit, sway = Math.sin(t * 6.3) * 2 + Math.sin(t * 13.7) * 1.2;
  const flame = smooth([[x, y - h - 8], [x + 9 * s, y - h - 26 * s], [x + sway, y - h - 60 * s, 1], [x - 9 * s, y - h - 26 * s]], true, 0.6);
  P.flame(flame, '#ffd889');
  P.flame(ellipse(x, y - h - 20 * s, 4.5 * s, 9 * s), '#fff6dc');
}

/** A quill held over the page, its nib at (x, y): a feather painted in white and umber. */
export function quill(P, x, y, { s = 1, a = -0.9 } = {}) {
  // drawn along its own shaft: u from the nib up, v across (the wide side of the vane is +v)
  const dir = [0.164, -0.986], nrm = [0.986, 0.164];
  const at = (u, v, c) => (c ? [dir[0] * u + nrm[0] * v, dir[1] * u + nrm[1] * v, 1] : [dir[0] * u + nrm[0] * v, dir[1] * u + nrm[1] * v]);
  const T = pts => place(pts, { a: a + 0.9, s, dx: x, dy: y });
  const bell = (u, p) => Math.pow(Math.sin(Math.PI * clamp((u - 110) / 335)), p);
  const wide = u => 38 * bell(u, 0.7), narrow = u => 15 * bell(u, 0.9);
  const vaneP = [at(110, 0, 1)];
  for (let u = 125; u <= 430; u += 20) vaneP.push(at(u, wide(u)));
  vaneP.push(at(446, 2, 1));
  for (let u = 430; u >= 125; u -= 20) vaneP.push(at(u, -narrow(u)));
  const vane = T(vaneP), barrel = T([at(0, 0, 1), at(16, -2.8), at(120, -3.4), at(120, 3.4), at(16, 2.8)]);
  // its shadow on the page, soft and off to the side: the quill is held above the vellum
  const A = P.A, off = pts => pts.map(([px, py, c]) => (c ? [px + 46 * s, py + 34 * s, 1] : [px + 46 * s, py + 34 * s]));
  A.save(); A.filter = `blur(${Math.max(1, 7 * P.cam.z)}px)`; A.fillStyle = 'rgba(45,28,12,.32)';
  A.fill(smooth(off(vane), true, 0.5)); A.fill(poly(off(barrel)));
  A.restore();
  // the barrel, clear horn with the nib stained by the ink
  P.piece(poly(barrel), mix(PAINT.white, PAINT.ochre, 0.3), { lead: 2.4, id: 'quill-barrel' });
  P.piece(poly(T([at(0, 0), at(5, -1.6), at(24, -3), at(24, 3), at(5, 1.6)])), INK.ink, { lead: 0, id: 'quill-nib' });
  // the vane, its barbs running up and out from the shaft
  const path = smooth(vane, true, 0.5);
  P.piece(path, PAINT.white, { lead: 2.6, id: 'quill', paint: () => {
    P.shade(path, ...T([at(260, -20)])[0], ...T([at(260, 40)])[0], 0.3);
    for (let u = 122; u < 430; u += 9) {
      P.trace(T([at(u, 0), at(u + 30, wide(u + 30))]), 1.1, { color: '#8a7a64', alpha: 0.42, w0: 0.6, w1: 0.2 });
      P.trace(T([at(u, 0), at(u + 16, -narrow(u + 16))]), 1, { color: '#8a7a64', alpha: 0.38, w0: 0.6, w1: 0.2 });
    }
  } });
  P.trace(T([at(18, 0), at(442, 1)]), 2.4, { color: '#a8977a', alpha: 0.85, w0: 0.9, w1: 0.2 });
}

export { page, setText, drawText, PIG };
