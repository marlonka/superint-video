/**
 * instruction-manual page: what the manual prints round its drawings, on a 2D canvas over the
 * line drawing. Fat motion arrows in the action blue with an ink edge (straight, or bent round an
 * axis for a turn), dotted guide lines from a part to where it goes, the magnifier (a small circle
 * on the drawing, a big one beside it with the detail drawn closer, joined by two tangents), tick
 * and cross badges, the parts box with its counts, a part drawn at full size against a ruler, the
 * short strokes of a click. Sizes are in px at 1080p, scaled by px (the frame's short side / 1080).
 */
import { Draft } from './draft.js';
import { M, v3, clamp } from './m.js';

export const FONT = "'Jost', system-ui, sans-serif";
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ arrows

/**
 * A fat arrow along screen points pts (two or more): body width w, a head of 2.3 w, filled in
 * `fill` with an ink edge. p (0→1) grows it from its tail. Drawn as one closed outline.
 */
export function fatArrow(g, pts, { w = 22, fill = '#2563d9', ink = '#1d1d1f', px = 1, p = 1, edge = 2.6, head = 2.3 } = {}) {
  if (p <= 0.001 || pts.length < 2) return;
  // the length along, cut at p
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1] * clamp(p);
  if (total < 4 * px) return;
  const at = s => {
    let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const t = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  const W = w * px, hl = Math.min(W * head * 0.95, total * 0.6), hw = W * head / 2;
  const n = Math.max(2, Math.ceil((total - hl) / (6 * px)));
  const spine = [];
  for (let i = 0; i <= n; i++) spine.push(at(((total - hl) * i) / n));
  const tip = at(total), base = spine[spine.length - 1];
  const dir = v3.norm([tip[0] - base[0], tip[1] - base[1], 0]);
  const nrm = (i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
    const d = v3.norm([b[0] - a[0], b[1] - a[1], 0]);
    return [-d[1], d[0]];
  };
  const left = [], right = [];
  spine.forEach((q, i) => { const nn = i === spine.length - 1 ? [-dir[1], dir[0]] : nrm(i); left.push([q[0] + nn[0] * W / 2, q[1] + nn[1] * W / 2]); right.push([q[0] - nn[0] * W / 2, q[1] - nn[1] * W / 2]); });
  const nn = [-dir[1], dir[0]];
  g.save();
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (const q of left) g.lineTo(q[0], q[1]);
  g.lineTo(base[0] + nn[0] * hw, base[1] + nn[1] * hw);
  g.lineTo(tip[0], tip[1]);
  g.lineTo(base[0] - nn[0] * hw, base[1] - nn[1] * hw);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  g.lineJoin = 'round';
  g.fillStyle = fill; g.fill();
  g.strokeStyle = ink; g.lineWidth = edge * px; g.stroke();
  g.restore();
}

/** A straight fat arrow between two world points, as the camera sees them. */
export function arrow3(g, D, a, b, o = {}) {
  const A = D.project(a), B = D.project(b);
  fatArrow(g, [[A[0], A[1]], [B[0], B[1]]], o);
}

/**
 * A turning arrow: the arc of a circle of radius r (mm) round `axis` through `centre`, from angle
 * a0 to a1 (rad; the start direction is `ref`, turning by the right hand round the axis).
 */
export function turnArrow(g, D, centre, axis, r, a0, a1, o = {}) {
  const ax = v3.norm(axis);
  let u = o.ref ? v3.sub(o.ref, v3.mul(ax, v3.dot(o.ref, ax))) : v3.cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  u = v3.norm(u);
  const w = v3.cross(ax, u), pts = [], n = 28;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n), p = v3.add(centre, v3.add(v3.mul(u, Math.cos(a) * r), v3.mul(w, Math.sin(a) * r)));
    const q = D.project(p); pts.push([q[0], q[1]]);
  }
  fatArrow(g, pts, o);
}

/** A dotted guide line between two world points: where a part travels to its place. */
export function guide(g, D, a, b, { ink = '#1d1d1f', px = 1, p = 1, alpha = 1 } = {}) {
  if (p <= 0.001) return;
  const A = D.project(a), B = D.project(b);
  g.save();
  g.globalAlpha *= alpha * 0.9;
  g.strokeStyle = ink; g.lineWidth = 2.6 * px; g.lineCap = 'round';
  g.setLineDash([0.1, 9 * px]);
  g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(A[0] + (B[0] - A[0]) * p, A[1] + (B[1] - A[1]) * p); g.stroke();
  g.restore();
}

/** The short strokes of a click (or a press): three ticks fanned round a point, out of the way of a. */
export function click(g, x, y, { r = 26, px = 1, ink = '#1d1d1f', p = 1, a = -Math.PI / 4 } = {}) {
  if (p <= 0.001) return;
  g.save();
  const a0 = g.globalAlpha;
  g.strokeStyle = ink; g.lineWidth = 3.2 * px; g.lineCap = 'round';
  const k = clamp(p * 1.4), R0 = r * px * (0.5 + 0.25 * k), R1 = r * px * (0.5 + 0.6 * k);
  for (const da of [-0.62, 0, 0.62]) {
    const c = Math.cos(a + da), s = Math.sin(a + da);
    g.globalAlpha = a0 * clamp(1.6 - p * 1.1);
    g.beginPath(); g.moveTo(x + c * R0, y + s * R0); g.lineTo(x + c * R1, y + s * R1); g.stroke();
  }
  g.restore();
}

// ------------------------------------------------------------------ badges and boxes

/** A tick (ok) or a cross in a round badge with an ink edge, scaled by p (0→1, a small pop). */
export function badge(g, x, y, r, ok, { px = 1, ink = '#1d1d1f', okFill = '#2b9348', noFill = '#d63a2f', p = 1 } = {}) {
  if (p <= 0.001) return;
  const s = p < 1 ? 1 + 0.12 * Math.sin(p * Math.PI) : 1, R = r * s * Math.min(1, p * 1.6);
  g.save();
  g.translate(x, y);
  g.beginPath(); g.arc(0, 0, R, 0, TAU);
  g.fillStyle = ok ? okFill : noFill; g.fill();
  g.strokeStyle = ink; g.lineWidth = 3.2 * px; g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = R * 0.2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  if (ok) { g.moveTo(-R * 0.42, R * 0.02); g.lineTo(-R * 0.1, R * 0.34); g.lineTo(R * 0.46, -R * 0.3); }
  else { g.moveTo(-R * 0.34, -R * 0.34); g.lineTo(R * 0.34, R * 0.34); g.moveTo(R * 0.34, -R * 0.34); g.lineTo(-R * 0.34, R * 0.34); }
  g.stroke();
  g.restore();
}

/** A rounded box with a heavy ink edge, filled with paper (a parts box, a panel). */
export function box(g, x, y, w, h, { px = 1, ink = '#1d1d1f', fill = '#ffffff', r = 14, edge = 3.6, alpha = 1 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath(); g.roundRect(x, y, w, h, r * px);
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.strokeStyle = ink; g.lineWidth = edge * px; g.stroke();
  g.restore();
}

/** A count as a manual prints it: "4×" in Jost, its baseline at y. */
export function count(g, n, x, y, size, { ink = '#1d1d1f', align = 'left', alpha = 1 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.font = `700 ${size}px ${FONT}`; g.fillStyle = ink; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(`${n}×`, x, y);
  g.restore();
}

// ------------------------------------------------------------------ drawings of single parts

const icons = new Map();

/**
 * A single part drawn on its own (for a parts box): rendered once per mesh, size and angle into a
 * small canvas, the part fitted into it with a margin. Returns the canvas.
 */
export function icon(mesh, size, { px = 1, az = 0.6, el = 0.5, up = [0, 1, 0], turn = null, fill = '#ffffff', values = null, key = '' } = {}) {
  const k = `${key}|${size}|${px}|${az}|${el}|${turn}`;
  if (icons.has(k)) return icons.get(k);
  const S = Math.round(size), c = new OffscreenCanvas(S, S), D = new Draft(c, S, S, { px });
  const m = turn ? M.mul(M.RZ(turn[0] || 0), M.RX(turn[1] || 0)) : M.id();
  const b = mesh.box, pts = [];
  for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) pts.push(M.point(m, [x, y, z]));
  const cx = pts.reduce((a, p) => v3.add(a, p), [0, 0, 0]).map(v => v / pts.length);
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  D.camera({ eye: v3.add(cx, v3.mul(dir, 1000)), at: cx, up, ortho: 1 });
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pts) { const q = D.project(p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const sc = (S * 0.8) / Math.max(x1 - x0, y1 - y0);
  D.camera({ eye: v3.add(cx, v3.mul(dir, 1000)), at: cx, up, ortho: sc });
  D.render({ parts: [{ mesh, m, fill, values, weight: 0.85 }], paper: false });
  icons.set(k, c);
  return c;
}

// ------------------------------------------------------------------ the magnifier

/**
 * The magnifier: draws `view` (a canvas with the detail, from lensView) into a circle of radius R
 * at (cx, cy), the small circle of radius r round the spot (sx, sy) on the drawing, and the two
 * tangents that join them. p 0→1 opens it: the small ring first, then the tangents, then the lens.
 */
export function lens(g, view, sx, sy, r, cx, cy, R, { px = 1, ink = '#1d1d1f', paper = '#ffffff', p = 1 } = {}) {
  if (p <= 0.001) return;
  const k1 = clamp(p / 0.3), k2 = clamp((p - 0.25) / 0.35), k3 = clamp((p - 0.45) / 0.55);
  g.save();
  g.lineCap = 'round'; g.strokeStyle = ink;
  // small ring
  g.lineWidth = 3.2 * px;
  g.beginPath(); g.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + TAU * k1); g.stroke();
  // the tangents (outer common tangents of the two circles)
  if (k2 > 0) {
    const dx = cx - sx, dy = cy - sy, d = Math.hypot(dx, dy);
    if (d > R + r) {
      // the normal of each tangent makes an angle acos((r - R) / d) with the line between the centres
      const base = Math.atan2(dy, dx), off = Math.acos((r - R) / d);
      g.lineWidth = 2.4 * px;
      for (const sgn of [-1, 1]) {
        const c = Math.cos(base + sgn * off), sn = Math.sin(base + sgn * off);
        const ax = sx + c * r, ay = sy + sn * r, bx = cx + c * R, by = cy + sn * R;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * k2, ay + (by - ay) * k2); g.stroke();
      }
    }
  }
  if (k3 > 0) {
    const rr = R * (0.6 + 0.4 * (1 - (1 - k3) ** 3));
    g.save();
    g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.closePath();
    g.fillStyle = paper; g.fill();
    g.clip();
    g.globalAlpha *= clamp(k3 * 1.5);
    g.drawImage(view, cx - R, cy - R, 2 * R, 2 * R);
    g.restore();
    g.lineWidth = 4.6 * px;
    g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
  }
  g.restore();
}

/**
 * The detail inside a magnifier: the same parts drawn again, centred on the world point `focus`,
 * `zoom` times closer than the main drawing (D), into a square canvas of side 2R. The inset's
 * lines keep the main drawing's weights. Returns {c (the canvas), D (its renderer)}.
 */
export function lensView(D, parts, focus, zoom, R, { cache = null, raise = 0, from = null } = {}) {
  const S = Math.round(2 * R);
  const k = cache || {};
  if (!k.D || k.S !== S) { k.c = new OffscreenCanvas(S, S); k.D = new Draft(k.c, S, S, { px: D.px, paper: D.paper, ink: D.ink }); k.S = S; }
  const C = D.cam, eye = C.eye, at = C.at;
  let dir = v3.norm(v3.sub(eye, at));
  // `raise` looks a little more from above than the main drawing (rad), to see into a hole;
  // `from` (a world direction towards the eye) looks from elsewhere, to show the back of the thing
  if (from) dir = v3.norm(from);
  else if (raise) { const el = Math.asin(clamp(dir[1], -1, 1)) + raise, az = Math.atan2(dir[0], dir[2]); dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; }
  k.D.camera({ eye: v3.add(focus, v3.mul(dir, v3.len(v3.sub(eye, at)))), at: focus, up: C.up || [0, 1, 0], ortho: C.f * zoom });
  k.D.render({ parts, paper: true });
  return k;
}

// ------------------------------------------------------------------ full size

/**
 * A screw drawn from the side at full size (1:1): `mmPx` px per mm on screen, its point at (x, y)
 * pointing down, length len under the head, shank radius r, head 'pan' or 'flat'. The thread as
 * slanted strokes, a ruler in mm beside it. p 0→1 draws it on.
 */
export function screwAtScale(g, x, y, mmPx, { len = 16, r = 2, head = 'pan', px = 1, ink = '#1d1d1f', fill = '#ffffff', p = 1, ruler = true } = {}) {
  if (p <= 0.001) return;
  const R = r * 2.05, s = mmPx;
  const out = [[0, 0], [r * 0.4, 0.8], [r, r * 2.2], [r, len]];
  if (head === 'flat') out.push([R, len + R * 0.8], [R, len + R * 0.95]);
  else out.push([R, len], [R, len + r * 0.5], [R * 0.86, len + r * 1.1], [R * 0.55, len + r * 1.45], [0, len + r * 1.55]);
  const full = [...out, ...out.slice().reverse().map(([u, v]) => [-u, v])];
  g.save();
  g.translate(x, y);
  g.globalAlpha *= clamp(p * 2);
  g.beginPath();
  full.forEach(([u, v], i) => { const X = u * s, Y = -v * s; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.lineJoin = 'round'; g.strokeStyle = ink; g.lineWidth = 3 * px; g.stroke();
  // the thread: slanted strokes across the shank
  g.lineWidth = 1.6 * px; g.lineCap = 'round';
  const pitch = Math.max(0.8, r * 0.8);
  for (let v = r * 2.4; v < len - r * 0.4; v += pitch) { g.beginPath(); g.moveTo(-r * s, -v * s); g.lineTo(r * s, -(v + pitch * 0.5) * s); g.stroke(); }
  // the head's line where it meets the shank
  g.lineWidth = 2 * px; g.beginPath(); g.moveTo(-R * s, -len * s); g.lineTo(R * s, -len * s); g.stroke();
  if (ruler) {
    // a ruler beside it: a tick every mm, longer every 5, numbered every 10
    const rx = (R + 2.2) * s, top = len + (head === 'flat' ? R : r * 1.55);
    g.lineWidth = 1.6 * px;
    g.beginPath(); g.moveTo(rx, 0); g.lineTo(rx, -top * s * clamp(p * 1.4)); g.stroke();
    for (let v = 0; v <= top * clamp(p * 1.4) + 0.01; v += 1) {
      const l = v % 10 === 0 ? 5.2 : v % 5 === 0 ? 3.6 : 2;
      g.beginPath(); g.moveTo(rx, -v * s); g.lineTo(rx + l * s * 0.5 * Math.max(1, 3 / s), -v * s); g.stroke();
    }
  }
  g.restore();
}

/**
 * A part's tag as a parts list prints it: its letter in a ringed circle of radius r at (x, y), the
 * count beside it ("2×"; none when n is 0). p 0→1 pops it in.
 */
export function tag(g, x, y, letter, n, r, { px = 1, ink = '#1d1d1f', fill = '#ffffff', p = 1, side = 1 } = {}) {
  if (p <= 0.001) return;
  const s = p < 1 ? E3(p) : 1;
  g.save();
  g.globalAlpha *= clamp(p * 2);
  g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = fill; g.fill();
  g.strokeStyle = ink; g.lineWidth = 3 * px; g.stroke();
  g.fillStyle = ink; g.font = `700 ${r * 1.15}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, 0, r * 0.06);
  if (n) { g.font = `700 ${r * 1.2}px ${FONT}`; g.textAlign = side > 0 ? 'left' : 'right'; g.fillText(`${n}×`, side * r * 1.35, r * 0.06); }
  g.restore();
}
const E3 = t => 1 + 1.7 * (t - 1) ** 3 + 0.7 * (t - 1) ** 2;
