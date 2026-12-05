/**
 * blueprint drafting: the line conventions of an engineering drawing, drawn on by length.
 *
 * Everything is in sheet millimetres and drawn into the exposure of a sheet (`S` from
 * cyanotype.js). A line has a pen (`PEN`: outline, detail, thin, hair; widths in px at the
 * standard view) and may carry a dash pattern (`DASH`: centre, hidden, phantom). Every stroke
 * takes a progress `u` from 0 to 1 and is drawn on by arc length with the pen's head glowing at
 * the front; solids are filled with paper first so what lies behind them is hidden, the way a
 * draughtsman leaves out hidden edges. Dimensions, leaders, balloons, section hatching, centre
 * marks and revision clouds follow the drafting room's habits: extension lines that stop short
 * of the part, slender filled arrowheads, figures above the line.
 */
import { clamp, lerp } from './cyanotype.js';

export const TAU = Math.PI * 2;

/** Pen widths in px at the standard view (the sheet's 1:1): outlines, details, thin and hair lines. */
export const PEN = { outline: 3.1, detail: 2.1, thin: 1.45, hair: 1.05 };

/** Dash patterns in sheet mm: centre line (long, gap, dot, gap), hidden edge, phantom. */
export const DASH = { centre: [8, 1.4, 1.1, 1.4], hidden: [2.6, 1.3], phantom: [8, 1.3, 1, 1.3, 1, 1.3], dotted: [0.35, 1.25] };

// ---------------------------------------------------------------- geometry

/** Points of an arc (or a full circle) around (cx, cy). */
export function arcPts(cx, cy, r, a0 = 0, a1 = TAU, n = 0) {
  const m = n || Math.max(10, Math.ceil(Math.abs(a1 - a0) * Math.max(r, 2) / 1.2));
  const pts = [];
  for (let i = 0; i <= m; i++) { const a = a0 + ((a1 - a0) * i) / m; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
/** An ellipse's points (rx, ry, turned by rot). */
export function ellipsePts(cx, cy, rx, ry, rot = 0, a0 = 0, a1 = TAU, n = 0) {
  const m = n || Math.max(16, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry, 2) / 1.2));
  const c = Math.cos(rot), s = Math.sin(rot), pts = [];
  for (let i = 0; i <= m; i++) {
    const a = a0 + ((a1 - a0) * i) / m, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push([cx + c * x - s * y, cy + s * x + c * y]);
  }
  return pts;
}
/** The corners of a rectangle (clockwise from the top left). */
export const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** Moves, turns (radians, about the origin) and scales points. */
export function xform(pts, { x = 0, y = 0, rot = 0, s = 1 } = {}) {
  const c = Math.cos(rot) * s, sn = Math.sin(rot) * s;
  return pts.map(([px, py]) => [x + c * px - sn * py, y + sn * px + c * py]);
}
export function polyLength(pts, closed = false) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (closed && pts.length > 2) L += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
  return L;
}
/** The first `u` of a polyline by length: {pts, head}. */
export function trace(pts, u) {
  if (u >= 1) return { pts, head: null };
  if (u <= 0 || pts.length < 2) return { pts: [], head: null };
  const L = polyLength(pts) * u, out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + l >= L) {
      const k = (L - acc) / (l || 1), q = [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)];
      out.push(q);
      return { pts: out, head: q };
    }
    acc += l; out.push(pts[i]);
  }
  return { pts: out, head: pts[pts.length - 1] };
}

function pathOf(g, pts, closed) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (closed) g.closePath();
}

// ---------------------------------------------------------------- strokes

/**
 * Strokes a polyline in sheet mm, drawn on to `u` by length. `pen` is a PEN name or a width in
 * px; `dash` a DASH name or a pattern in mm; `alpha` dims construction lines; `nib: false`
 * hides the glowing head.
 */
export function stroke(S, pts, { pen = 'detail', u = 1, closed = false, dash = null, alpha = 1, nib = true, cap = 'round', offset = 0 } = {}) {
  if (!pts || pts.length < 2 || u <= 0) return;
  let P = pts, c = closed;
  let head = null;
  if (u < 1) { ({ pts: P, head } = trace(closed ? [...pts, pts[0]] : pts, u)); c = false; }
  if (P.length < 2) return;
  const g = S.g;
  g.strokeStyle = `rgba(255, 0, 0, ${alpha})`;
  g.lineWidth = S.lw(typeof pen === 'number' ? pen : PEN[pen]);
  g.lineCap = dash ? 'butt' : cap; g.lineJoin = 'round';
  g.setLineDash(dash ? (typeof dash === 'string' ? DASH[dash] : dash) : []);
  g.lineDashOffset = offset;
  pathOf(g, P, c);
  g.stroke();
  g.setLineDash([]);
  if (head && nib) S.nib(head[0], head[1]);
}

/** Several strokes drawn one after the other as one pen run: progress `u` shared by length. */
export function strokes(S, list, u = 1, opts = {}) {
  if (u <= 0) return;
  const lens = list.map(s => polyLength(s.pts ?? s, s.closed ?? opts.closed));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  list.forEach((s, i) => {
    const pts = s.pts ?? s, a = acc / total, b = (acc + lens[i]) / total;
    acc += lens[i];
    const k = clamp((u - a) / Math.max(1e-6, b - a));
    if (k > 0) stroke(S, pts, { ...opts, ...(s.pts ? s : {}), u: k, nib: (opts.nib ?? true) && k < 1 });
  });
}

/** Fills a closed outline with paper: whatever was drawn behind it is hidden. */
export function paperFill(S, pts) {
  const g = S.g;
  g.fillStyle = '#000';
  pathOf(g, pts, true);
  g.fill();
}

/** A solid part: paper inside (once it starts), its outline drawn on. */
export function solid(S, pts, { pen = 'outline', u = 1, fill = true, ...rest } = {}) {
  if (u <= 0) return;
  if (fill) paperFill(S, pts);
  stroke(S, pts, { pen, u, closed: true, ...rest });
}

/** A filled shape in line white (arrowheads, dots, solid markers). */
export function ink(S, pts, alpha = 1) {
  const g = S.g;
  g.fillStyle = `rgba(255, 0, 0, ${alpha})`;
  pathOf(g, pts, true);
  g.fill();
}

/** A dot in line white. */
export function dot(S, x, y, r = 0.55) {
  const g = S.g;
  g.fillStyle = '#f00';
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

/**
 * Section hatching inside a closed outline: parallel hair lines at `angle` degrees, `gap` mm
 * apart, laid on in a sweep as `u` goes 0→1. `cross` adds a second set at right angles.
 */
export function hatch(S, pts, { angle = 45, gap = 2.2, u = 1, pen = 'hair', cross = false, alpha = 0.95 } = {}) {
  if (u <= 0 || pts.length < 3) return;
  const g = S.g;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + gap;
  g.save();
  pathOf(g, pts, true);
  g.clip();
  g.strokeStyle = `rgba(255, 0, 0, ${alpha})`;
  g.lineWidth = S.lw(typeof pen === 'number' ? pen : PEN[pen]);
  g.lineCap = 'butt';
  const sets = cross ? [angle, angle + 90] : [angle];
  for (const deg of sets) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), n = Math.ceil((2 * R) / gap);
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      if (i / n > u) break;
      const t = -R + i * gap;
      g.moveTo(cx - s * t - c * R, cy + c * t - s * R);
      g.lineTo(cx - s * t + c * R, cy + c * t + s * R);
    }
    g.stroke();
  }
  g.restore();
}

/** A slender filled arrowhead with its point at p, pointing along `dir` (unit vector). */
export function arrowHead(S, p, dir, { len = 2.4, wide = 0.8 } = {}) {
  const [tx, ty] = dir, nx = -ty, ny = tx;
  ink(S, [p, [p[0] - tx * len + nx * wide / 2, p[1] - ty * len + ny * wide / 2], [p[0] - tx * len - nx * wide / 2, p[1] - ty * len - ny * wide / 2]]);
}

/**
 * An aligned dimension from a to b, its line `off` mm to the left of a→b (negative: right).
 * Extension lines start `gap` mm from the part and pass the dimension line by 1.6 mm; the line
 * grows from its middle, the arrowheads land, then the figure is lettered above the line. Pass
 * `label: null` to letter the figure yourself (HTML). `from` gives the two points on the part the
 * extension lines start from, when the part's edge is not at a and b (they must lie on the
 * normals through a and b). Figures on upright lines read from the right, bottom to top. Returns
 * {mid, angle, a, b}: where the figure stands.
 */
export function dim(S, a, b, { off = 8, label = '', u = 1, size = 3.2, gap = 1.2, pen = 'hair', weight = 500, ext = true, arrows = true, caps = false, from = null } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L;
  const nx = ty, ny = -tx, sg = Math.sign(off) || 1;
  const A = [a[0] + nx * off, a[1] + ny * off], B = [b[0] + nx * off, b[1] + ny * off];
  const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  let ang = Math.atan2(ty, tx);
  if (ang > Math.PI / 2 - 0.01) ang -= Math.PI;
  if (ang < -Math.PI / 2 - 0.01) ang += Math.PI;
  const res = { mid, angle: ang, a: A, b: B };
  if (u <= 0) return res;
  const ue = clamp(u / 0.3), ul = clamp((u - 0.2) / 0.45), ut = clamp((u - 0.62) / 0.38);
  if (ext) {
    [a, b].forEach((p, i) => {
      const f = from ? from[i] : p;
      stroke(S, [[f[0] + nx * gap * sg, f[1] + ny * gap * sg], [p[0] + nx * (off + 1.6 * sg), p[1] + ny * (off + 1.6 * sg)]], { pen, u: ue, nib: false });
    });
  }
  if (ul > 0) {
    const h = ul / 2;
    stroke(S, [[mid[0] - tx * L * h, mid[1] - ty * L * h], [mid[0] + tx * L * h, mid[1] + ty * L * h]], { pen, nib: ul < 1 });
    if (ul >= 1 && arrows) { arrowHead(S, A, [-tx, -ty]); arrowHead(S, B, [tx, ty]); }
  }
  if (label && ut > 0) {
    const up = [Math.sin(ang), -Math.cos(ang)];
    S.text(label, mid[0] + up[0] * 1.2, mid[1] + up[1] * 1.2, { size, align: 'center', rot: ang, u: ut, weight, caps });
  }
  return res;
}

/** A leader from a point on a part (a dot there) to `to`, drawn on; `shelf` adds a short landing. */
export function leader(S, from, to, { u = 1, dot: withDot = true, arrow = false, shelf = 0, pen = 'hair' } = {}) {
  if (u <= 0) return;
  const pts = [from, to];
  if (shelf) pts.push([to[0] + shelf, to[1]]);
  stroke(S, pts, { pen, u, nib: u < 1 });
  if (withDot) dot(S, from[0], from[1], 0.6);
  if (arrow) {
    const dx = from[0] - to[0], dy = from[1] - to[1], L = Math.hypot(dx, dy) || 1;
    arrowHead(S, from, [dx / L, dy / L]);
  }
}

/** A part balloon: leader from the part to a circle of radius r at c, the number lettered in it. */
export function balloon(S, from, c, n, { r = 3.6, u = 1, size = 0 } = {}) {
  if (u <= 0) return;
  const dx = c[0] - from[0], dy = c[1] - from[1], L = Math.hypot(dx, dy) || 1;
  leader(S, from, [c[0] - (dx / L) * r, c[1] - (dy / L) * r], { u: clamp(u * 1.8) });
  const uc = clamp((u - 0.45) / 0.4);
  if (uc > 0) {
    paperFill(S, arcPts(c[0], c[1], r, 0, TAU, 40));
    stroke(S, arcPts(c[0], c[1], r, -Math.PI / 2, -Math.PI / 2 + TAU, 48), { pen: 'thin', u: uc, nib: uc < 1 });
  }
  if (u > 0.8) S.text(String(n), c[0], c[1] + (size || r * 0.95) * 0.36, { size: size || r * 0.95, align: 'center', weight: 600, spacing: 0 });
}

/** Centre lines through a circle's centre, overshooting it by 2.4 mm. */
export function centreMark(S, x, y, r, { u = 1, rot = 0, over = 2.4 } = {}) {
  const R = r + over, c = Math.cos(rot), s = Math.sin(rot);
  stroke(S, [[x - c * R, y - s * R], [x + c * R, y + s * R]], { pen: 'hair', dash: 'centre', u, nib: false });
  stroke(S, [[x + s * R, y - c * R], [x - s * R, y + c * R]], { pen: 'hair', dash: 'centre', u, nib: false });
}

/**
 * A revision cloud around a rectangle (x, y, w, h): scallops of about `arc` mm, drawn on in one
 * run; `tag` puts a revision triangle with that number at its top right corner.
 */
export function cloud(S, x, y, w, h, { u = 1, arc = 4.2, tag = '', pen = 'thin' } = {}) {
  if (u <= 0) return;
  const corners = rectPts(x, y, w, h), pts = [];
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % 4], L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(2, Math.round(L / arc)), tx = (bx - ax) / L, ty = (by - ay) / L, nx = ty, ny = -tx;
    for (let j = 0; j < n; j++) {
      const s0 = (j / n) * L, s1 = ((j + 1) / n) * L, m = (s0 + s1) / 2, r = (s1 - s0) / 2;
      const base = Math.atan2(-ty, -tx);
      for (let k = 0; k <= 8; k++) {
        const a = base + (Math.PI * k) / 8;
        const px = ax + tx * m + Math.cos(a) * r, py = ay + ty * m + Math.sin(a) * r;
        pts.push([px + nx * 0.15 * r, py + ny * 0.15 * r]);
      }
    }
  }
  stroke(S, pts, { pen, u, closed: true });
  if (tag && u >= 1) revTag(S, x + w, y, tag);
}

/** A revision triangle with its number. */
export function revTag(S, x, y, n, { size = 5.6 } = {}) {
  const h = size * 0.87;
  paperFill(S, [[x, y - h * 0.66], [x + size / 2, y + h * 0.34], [x - size / 2, y + h * 0.34]]);
  stroke(S, [[x, y - h * 0.66], [x + size / 2, y + h * 0.34], [x - size / 2, y + h * 0.34]], { pen: 'thin', closed: true, nib: false });
  S.text(String(n), x, y + h * 0.22, { size: size * 0.42, align: 'center', weight: 600, spacing: 0 });
}

/** A break line (zigzag) across a part, from a to b. */
export function breakLine(S, a, b, { u = 1, teeth = 1 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
  const m = L / 2, z = 1.6;
  const pts = [a, [a[0] + tx * (m - z), a[1] + ty * (m - z)]];
  for (let i = 0; i < teeth; i++) {
    pts.push([a[0] + tx * (m - z / 2) + nx * z * 1.6, a[1] + ty * (m - z / 2) + ny * z * 1.6]);
    pts.push([a[0] + tx * (m + z / 2) - nx * z * 1.6, a[1] + ty * (m + z / 2) - ny * z * 1.6]);
  }
  pts.push([a[0] + tx * (m + z), a[1] + ty * (m + z)], b);
  stroke(S, pts, { pen: 'thin', u, nib: false });
}

/** A section cutting line A–A: thick ends with arrows looking along `look`, thin chain between. */
export function cuttingPlane(S, a, b, letter = 'A', { u = 1, look = [0, -1], size = 4 } = {}) {
  if (u <= 0) return;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, tx = dx / L, ty = dy / L;
  stroke(S, [a, b], { pen: 'hair', dash: 'phantom', u, nib: false });
  for (const [p, s] of [[a, 1], [b, -1]]) {
    stroke(S, [p, [p[0] + tx * 5 * s, p[1] + ty * 5 * s]], { pen: 'outline', u: clamp(u * 2), nib: false });
    if (u >= 0.6) {
      const q = [p[0] + look[0] * 6, p[1] + look[1] * 6];
      stroke(S, [p, q], { pen: 'thin', nib: false });
      arrowHead(S, q, look, { len: 2.6, wide: 1 });
      S.text(letter, q[0] + look[0] * 2.5 - tx * 3.5 * s, q[1] + look[1] * 2.5 + size * 0.36, { size, align: 'center', weight: 600, spacing: 0 });
    }
  }
}
