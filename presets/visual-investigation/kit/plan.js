// The overhead plan: the same square the footage films, drawn from the site's own layout
// (site.plan), so the map and the pictures always agree. North is up, a metre is `s` px. Houses
// cast a short shadow to the south-east and grow lighter with height; the square keeps a faint
// grid of its paving; trees are crowns with a trunk. On it: every camera with its field of view,
// sightlines with their uncertainty, the red ring where they meet, measuring lines, a scale bar
// and a north arrow. Every function is a pure function of its arguments.
import { clamp01, ease } from './kit.js';
import { C, MONO, hexA } from './desk.js';

const TAU = Math.PI * 2;
const outBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/**
 * A view of the plan: the point (cx, cz) in metres at the centre of rect [x, y, w, h], s px per
 * metre.
 */
export function planView(rect, cx, cz, s) { return { rect, cx, cz, s }; }

/** A view that fits the box [x0, z0, x1, z1] (metres) into rect with a margin. */
export function fitView(rect, box, margin = .06) {
  const [x0, z0, x1, z1] = box, w = rect[2] * (1 - 2 * margin), h = rect[3] * (1 - 2 * margin);
  const s = Math.min(w / (x1 - x0), h / (z1 - z0));
  return planView(rect, (x0 + x1) / 2, (z0 + z1) / 2, s);
}

/** Plan metres → canvas px. */
export const toPx = (v, x, z) => [v.rect[0] + v.rect[2] / 2 + (x - v.cx) * v.s, v.rect[1] + v.rect[3] / 2 + (z - v.cz) * v.s];

/** The horizontal field of view (rad) of a camera with vertical fov and a frame aspect. */
export const hfov = (fov, asp = 16 / 9) => 2 * Math.atan(Math.tan(fov / 2) * asp);

/** Yaw on the plan (rad, 0 = north, clockwise) from a to b ([x, y, z] or [x, z]). */
export function yawOf(a, b) {
  const ax = a[0], az = a.length > 2 ? a[2] : a[1], bx = b[0], bz = b.length > 2 ? b[2] : b[1];
  return Math.atan2(bx - ax, -(bz - az));
}
const dirOf = yaw => [Math.sin(yaw), -Math.cos(yaw)];

/**
 * Draws the plan (site.plan) into view v on the 2D context g. p (0..1) reveals it: the ground
 * first, then the houses outward from the centre, then trees and things. o.dim darkens it
 * under other marks; o.where names the square.
 */
export function drawPlan(g, plan, v, p = 1, o = {}) {
  if (p <= 0) return;
  const { rect } = v, s = v.s, P = (x, z) => toPx(v, x, z);
  g.save();
  g.beginPath(); g.rect(rect[0], rect[1], rect[2], rect[3]); g.clip();
  const a0 = clamp01(p * 3);
  g.globalAlpha = a0;
  // the ground: the carriageway everywhere, then pavements, side streets and the square
  g.fillStyle = '#0e1115'; g.fillRect(rect[0], rect[1], rect[2], rect[3]);
  const rectM = (b, fill) => { const a = P(b[0], b[1]), c = P(b[2], b[3]); g.fillStyle = fill; g.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); };
  for (const w of plan.walks) rectM(w, '#171b21');
  if (plan.square) {
    rectM(plan.square, '#1b2027');
    // the paving's grid, every 3.6 m
    const [x0, z0, x1, z1] = plan.square;
    if (s > 3) {
      g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1; g.beginPath();
      for (let x = x0; x <= x1 + 1e-6; x += 3.6) { const a = P(x, z0), b = P(x, z1); g.moveTo(Math.round(a[0]) + .5, a[1]); g.lineTo(Math.round(b[0]) + .5, b[1]); }
      for (let z = z0; z <= z1 + 1e-6; z += 3.6) { const a = P(x0, z), b = P(x1, z); g.moveTo(a[0], Math.round(a[1]) + .5); g.lineTo(b[0], Math.round(b[1]) + .5); }
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    const a = P(x0, z0), b = P(x1, z1); g.strokeRect(Math.round(a[0]) + .5, Math.round(a[1]) + .5, Math.round(b[0] - a[0]), Math.round(b[1] - a[1]));
  }
  // dashed centre lines of the ring
  if (plan.ring && plan.square) {
    const [rx0, rz0, rx1, rz1] = plan.ring, [sx0, sz0, sx1, sz1] = plan.square;
    const cx0 = (rx0 + sx0) / 2, cz0 = (rz0 + sz0) / 2, cx1 = (rx1 + sx1) / 2, cz1 = (rz1 + sz1) / 2;
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = Math.max(1, s * .12); g.setLineDash([s * 3, s * 3]);
    g.beginPath();
    const A = P(cx0, cz0), B = P(cx1, cz0), Cc = P(cx1, cz1), D = P(cx0, cz1);
    g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(Cc[0], Cc[1]); g.lineTo(D[0], D[1]); g.closePath(); g.stroke();
    g.setLineDash([]);
  }
  // houses: a shadow to the south-east, the block, lighter with height, an outline
  const order = plan.houses.map((h, i) => ({ h, i, d: Math.hypot(h.x - v.cx, h.z - v.cz) })).sort((a, b) => a.d - b.d);
  const maxD = order.length ? order[order.length - 1].d : 1;
  const corners = h => {
    const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), hw = h.w / 2, hd = h.d / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [h.x + a * c + b * sn, h.z - a * sn + b * c]);
  };
  for (const pass of [0, 1]) {
    for (const { h, d } of order) {
      const k = clamp01((p * 1.5 - .15 - d / maxD * .7) * 4);
      if (k <= 0) continue;
      const cs = corners(h);
      g.globalAlpha = k * (o.dim ? .75 : 1);
      g.beginPath();
      if (pass === 0) {
        const off = Math.min(6, h.h * .16) * s;
        cs.forEach(([x, z], i) => { const q = P(x, z); i ? g.lineTo(q[0] + off * .7, q[1] + off) : g.moveTo(q[0] + off * .7, q[1] + off); });
        g.closePath(); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
      } else {
        cs.forEach(([x, z], i) => { const q = P(x, z); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
        g.closePath();
        const l = Math.round(34 + Math.min(1, (h.h - 14) / 14) * 10 + (h.front ? 4 : 0));
        g.fillStyle = `rgb(${l},${l + 5},${l + 12})`; g.fill();
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.stroke();
        // the roof, where the plan is large enough: a ridge and its lit slope, or a parapet
        if (s > 4.5) {
          const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), L = (a, b) => P(h.x + a * c + b * sn, h.z - a * sn + b * c);
          if (h.roof === 'gable') {
            const along = h.w >= h.d, hw = h.w / 2, hd = h.d / 2;
            const half = along ? [L(-hw, 0), L(hw, 0), L(hw, hd), L(-hw, hd)] : [L(0, -hd), L(0, hd), L(hw, hd), L(hw, -hd)];
            g.beginPath(); half.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
            g.fillStyle = 'rgba(255,255,255,.035)'; g.fill();
            const r0 = along ? L(-hw, 0) : L(0, -hd), r1 = along ? L(hw, 0) : L(0, hd);
            g.strokeStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(r0[0], r0[1]); g.lineTo(r1[0], r1[1]); g.stroke();
          } else {
            const i0 = .8, hw = h.w / 2 - i0, hd = h.d / 2 - i0;
            g.beginPath(); [L(-hw, -hd), L(hw, -hd), L(hw, hd), L(-hw, hd)].forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
            g.strokeStyle = 'rgba(255,255,255,.07)'; g.stroke();
          }
        }
      }
    }
  }
  const late = clamp01((p - .55) / .45);
  g.globalAlpha = late;
  // trees: a crown and its trunk
  for (const [x, z, r] of plan.trees) {
    const q = P(x, z), R = r * s;
    g.fillStyle = 'rgba(96,128,96,.2)'; g.strokeStyle = 'rgba(150,180,140,.4)'; g.lineWidth = 1;
    g.beginPath(); g.arc(q[0], q[1], R, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = 'rgba(150,180,140,.55)'; g.beginPath(); g.arc(q[0], q[1], Math.max(1.2, s * .25), 0, TAU); g.fill();
  }
  // things on the square
  for (const t of plan.things) {
    const q = P(t.x, t.z);
    if (t.kind === 'fountain') {
      g.fillStyle = '#1c2a33'; g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1;
      g.beginPath(); g.arc(q[0], q[1], t.r * s, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(q[0], q[1], t.r * s * .3, 0, TAU); g.stroke();
      continue;
    }
    const fill = { kiosk: '#2d3c36', cabinet: '#6d7473', stop: '#2a3036', bench: '#3b3329' }[t.kind] || '#333';
    g.save(); g.translate(q[0], q[1]); g.rotate(-(t.yaw || 0));
    g.fillStyle = fill; g.fillRect(-t.w * s / 2, -t.d * s / 2, t.w * s, t.d * s);
    if (t.kind !== 'bench') { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.strokeRect(-t.w * s / 2, -t.d * s / 2, t.w * s, t.d * s); }
    g.restore();
  }
  // the square's name, spaced capitals
  // (centred on the part of the square that is in view, and left out where it does not fit)
  if (o.where && plan.square) {
    const q = P((plan.square[0] + plan.square[2]) / 2, plan.square[3] - 3.2);
    const size = Math.max(11, Math.min(22, s * 1.45)), name = o.where.toLocaleUpperCase('de-DE');
    const l = Math.max(P(plan.square[0], 0)[0], rect[0]) + size, r = Math.min(P(plan.square[2], 0)[0], rect[0] + rect[2]) - size;
    g.font = `500 ${size}px ${MONO}`; g.letterSpacing = `${size * .3}px`;
    if (g.measureText(name).width <= r - l) {
      g.globalAlpha = late * .55; g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, (l + r) / 2, q[1]);
    }
    g.letterSpacing = '0px';
  }
  g.restore();
}

/**
 * A camera on the plan: its field of view as a wedge that fades with distance, a dot, its letter.
 * cam: {eye, at, fov}, src: {id, color}; p reveals it, len is the wedge's reach in metres.
 */
export function drawCamera(g, v, cam, src, p, { asp = 16 / 9, len = 34, u = 10, label = true, wedge = 1 } = {}) {
  if (p <= 0) return;
  const e = toPx(v, cam.eye[0], cam.eye[2]), yaw = yawOf(cam.eye, cam.at);
  const half = hfov(cam.fov, asp) / 2 * (src.kind === 'door' ? 1.45 : src.kind === 'dash' ? 1.18 : 1);
  const k = ease.outCubic(clamp01(p * 1.4)), R = len * v.s * k;
  g.save();
  if (wedge > 0) {
    const grad = g.createRadialGradient(e[0], e[1], 0, e[0], e[1], Math.max(1, R));
    grad.addColorStop(0, hexA(src.color, .34 * wedge)); grad.addColorStop(1, hexA(src.color, 0));
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(e[0], e[1]);
    const a0 = yaw - half - Math.PI / 2, a1 = yaw + half - Math.PI / 2;
    g.arc(e[0], e[1], R, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = hexA(src.color, .55 * wedge); g.lineWidth = 1;
    for (const a of [a0, a1]) { g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(e[0] + Math.cos(a) * R * .55, e[1] + Math.sin(a) * R * .55); g.stroke(); }
  }
  // the camera: a dot with a dark rim
  const r = u * .62 * outBack(clamp01(p * 2));
  g.fillStyle = C.desk; g.beginPath(); g.arc(e[0], e[1], r + 2, 0, TAU); g.fill();
  g.fillStyle = src.color; g.beginPath(); g.arc(e[0], e[1], r, 0, TAU); g.fill();
  if (label && p > .3) {
    // the letter in a chip, set away from the view direction
    const d = dirOf(yaw), size = Math.round(u * 1.45), chip = Math.round(size * 1.5);
    const lx = e[0] - d[0] * u * 2.4 - chip / 2, ly = e[1] - d[1] * u * 2.4 - chip / 2;
    g.globalAlpha = clamp01((p - .3) * 3);
    g.fillStyle = src.color; g.fillRect(Math.round(lx), Math.round(ly), chip, chip);
    g.fillStyle = C.desk; g.font = `700 ${size}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(src.id, lx + chip / 2, ly + chip / 2 + size * .04);
  }
  g.restore();
}

/**
 * A sightline: from a camera at `eye` towards `to` (the bearing the frame shows), on past it by
 * `beyond` metres, with its uncertainty (± err degrees) as a pale wedge. p draws it on.
 */
export function drawSightline(g, v, eye, to, col, p, { err = 1.5, beyond = 14, w = 3, u = 10, a = 1 } = {}) {
  if (p <= 0) return null;
  const yaw = yawOf(eye, to), d = dirOf(yaw), dist = Math.hypot(to[0] - eye[0], (to[2] ?? to[1]) - (eye[2] ?? eye[1]));
  const L = (dist + beyond) * ease.inOutCubic(clamp01(p));
  const e = toPx(v, eye[0], eye[2] ?? eye[1]);
  const end = [e[0] + d[0] * L * v.s, e[1] + d[1] * L * v.s];
  g.save(); g.globalAlpha = a;
  // the wedge of what the frame cannot pin down
  const q = clamp01((p - .5) * 2);
  if (q > 0 && err > 0) {
    const e1 = yaw - err * Math.PI / 180, e2 = yaw + err * Math.PI / 180, R = L * v.s;
    g.fillStyle = hexA(col, .16 * q);
    g.beginPath(); g.moveTo(e[0], e[1]);
    g.lineTo(e[0] + Math.sin(e1) * R, e[1] - Math.cos(e1) * R); g.lineTo(e[0] + Math.sin(e2) * R, e[1] - Math.cos(e2) * R);
    g.closePath(); g.fill();
  }
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(end[0], end[1]); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(end[0], end[1]); g.stroke();
  // the tip: a small bar across the line while it travels
  if (p < 1) {
    const nx = -d[1], ny = d[0], t = u * .5;
    g.lineWidth = 2; g.beginPath(); g.moveTo(end[0] + nx * t, end[1] + ny * t); g.lineTo(end[0] - nx * t, end[1] - ny * t); g.stroke();
  }
  g.restore();
  return end;
}

/**
 * A measuring line from a to b (metres, [x, y, z]): end ticks, the line drawn on by p. Returns
 * the px of both ends and the middle.
 */
export function drawMeasure(g, v, a, b, p, { col = C.ink, u = 10, w = 2 } = {}) {
  const A = toPx(v, a[0], a[2]), B = toPx(v, b[0], b[2]);
  if (p <= 0) return { A, B, M: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] };
  const k = ease.inOutCubic(clamp01(p)), E = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L, t = u * .9;
  g.save(); g.lineCap = 'butt';
  for (const [c, lw] of [['rgba(0,0,0,.5)', w + 3], [col, w]]) {
    g.strokeStyle = c; g.lineWidth = lw; g.beginPath();
    g.moveTo(A[0] + nx * t, A[1] + ny * t); g.lineTo(A[0] - nx * t, A[1] - ny * t);
    g.moveTo(A[0], A[1]); g.lineTo(E[0], E[1]);
    if (k > .98) { g.moveTo(B[0] + nx * t, B[1] + ny * t); g.lineTo(B[0] - nx * t, B[1] - ny * t); }
    g.stroke();
  }
  g.restore();
  return { A, B, E, M: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], n: [nx, ny] };
}

/** The scale bar (0 – 10 – 20 m) at (x, y), its length from the view's scale; and a north arrow. */
export function drawScale(g, v, x, y, p, { u = 10, size = 13 } = {}) {
  if (p <= 0) return;
  const step = v.s * 10 > u * 7 ? 10 : v.s * 20 > u * 7 ? 20 : 50, w = step * v.s;
  g.save(); g.globalAlpha = clamp01(p);
  g.fillStyle = C.ink; g.fillRect(Math.round(x), Math.round(y), Math.round(w), 3);
  g.strokeStyle = C.ink; g.lineWidth = 1; g.strokeRect(Math.round(x + w) + .5, Math.round(y) + .5, Math.round(w), 2);
  g.font = `500 ${size}px ${MONO}`; g.fillStyle = C.mute; g.textBaseline = 'top'; g.textAlign = 'center';
  g.fillText('0', x, y + 8); g.fillText(String(step), x + w, y + 8); g.fillText(`${step * 2} m`, x + w * 2 + size * .6, y + 8);
  g.restore();
}
export function drawNorth(g, x, y, p, { u = 10, size = 14 } = {}) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  const h = u * 2.4;
  g.fillStyle = C.ink;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * .55, y + h); g.lineTo(x, y + h * .78); g.closePath(); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - u * .55, y + h); g.lineTo(x, y + h * .78); g.closePath(); g.stroke();
  g.font = `700 ${size}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.fillText('N', x, y - u * .35);
  g.restore();
}
