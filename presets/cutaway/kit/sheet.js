/**
 * cutaway sheet: what the illustrator adds to the drawing by hand, on the same canvas after the
 * line renderer: callout balloons on straight leaders, dimension lines measured from the model
 * (extension lines, filled arrowheads, the figure on the line), centre lines in chain, the arrows
 * of a cutting plane. Sizes are in pixels of a 1080 frame and scale with `px` (the shorter side
 * of the frame / 1080); every function takes a 0..1 progress `p` so it can draw itself on.
 */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** A filled arrowhead with its tip at (x, y), pointing along `ang` (radians), 3:1 long. */
export function arrowHead(g, x, y, ang, len, ink) {
  const c = Math.cos(ang), s = Math.sin(ang), w = len / 3.2;
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x - c * len - s * w, y - s * len + c * w);
  g.lineTo(x - c * len + s * w, y - s * len - c * w);
  g.closePath(); g.fill();
}

/** A callout balloon: the ring draws on clockwise from the top, then the figure appears. */
export function balloon(g, x, y, r, label, { p = 1, ink, paper, accent = null, px = 1 } = {}) {
  if (p <= 0) return;
  const a = clamp(p / 0.6);
  g.save();
  g.lineWidth = 1.7 * px; g.strokeStyle = accent || ink; g.lineCap = 'round';
  if (a >= 1) { g.fillStyle = accent || paper; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + a * Math.PI * 2); g.stroke();
  if (p > 0.45) {
    g.globalAlpha = clamp((p - 0.45) / 0.3);
    g.fillStyle = accent ? paper : ink;
    g.font = `700 ${Math.round(r * 1.02)}px ${MONO}`;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(label), h = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent;
    g.fillText(label, x + r * 0.02, y + h / 2);
  }
  g.restore();
}

/**
 * A leader from the balloon at (bx, by) with radius r to the anchor (ax, ay): drawn from the
 * balloon towards the part, with a dot where it lands.
 */
export function leader(g, ax, ay, bx, by, r, { p = 1, ink, px = 1, dot = 3.2 } = {}) {
  if (p <= 0) return;
  const dx = ax - bx, dy = ay - by, L = Math.hypot(dx, dy) || 1;
  const sx = bx + (dx / L) * r, sy = by + (dy / L) * r, f = clamp(p / 0.85);
  g.save();
  g.strokeStyle = ink; g.lineWidth = 1.25 * px; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (ax - sx) * f, sy + (ay - sy) * f); g.stroke();
  if (p >= 0.85) {
    // a paper ring under the dot keeps it apart from the hatching it lands on
    const k = clamp((p - 0.85) / 0.15);
    g.fillStyle = '#f7f6f2'; g.beginPath(); g.arc(ax, ay, (dot + 1.6) * px * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink; g.beginPath(); g.arc(ax, ay, dot * px * k, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/**
 * A dimension between the screen points a and b (already offset to where the dimension line
 * goes), with extension lines from the features fa and fb: extension lines first, then the line
 * grows from its middle to both arrowheads, then the figure stands on it, read from below or
 * from the right.
 */
export function dimension(g, fa, fb, a, b, text, { p = 1, ink, paper, px = 1, size = 22, gap = 6, over = 9 } = {}) {
  if (p <= 0) return;
  g.save();
  g.strokeStyle = ink; g.lineCap = 'butt';
  const ext = (f, e, k) => {
    const dx = e[0] - f[0], dy = e[1] - f[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const s = [f[0] + ux * gap * px, f[1] + uy * gap * px], t = [e[0] + ux * over * px, e[1] + uy * over * px];
    g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k); g.stroke();
  };
  g.lineWidth = 0.95 * px;
  const pe = clamp(p / 0.35);
  if (fa) ext(fa, a, pe);
  if (fb) ext(fb, b, pe);
  const pd = clamp((p - 0.25) / 0.45);
  if (pd > 0) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const A = [mx + (a[0] - mx) * pd, my + (a[1] - my) * pd], B = [mx + (b[0] - mx) * pd, my + (b[1] - my) * pd];
    g.lineWidth = 1.05 * px;
    g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
    arrowHead(g, A[0], A[1], ang + Math.PI, 13 * px, ink);
    arrowHead(g, B[0], B[1], ang, 13 * px, ink);
  }
  const pt = clamp((p - 0.6) / 0.3);
  if (pt > 0 && text) {
    let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (ang > Math.PI / 2 + 0.01) ang -= Math.PI; else if (ang < -Math.PI / 2 + 0.01) ang += Math.PI;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    g.translate(mx, my); g.rotate(ang);
    g.globalAlpha = pt;
    g.font = `400 ${Math.round(size * px)}px ${MONO}`;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = paper;
    const w = g.measureText(text).width;
    g.fillRect(-w / 2 - 4 * px, -size * px * 0.98 - 5 * px, w + 8 * px, size * px * 0.98);
    g.fillStyle = ink;
    g.fillText(text, 0, -7 * px);
  }
  g.restore();
}

/** A centre line in chain (long dash, gap, dot, gap), drawn on from a towards b. */
export function centreLine(g, a, b, { p = 1, ink, px = 1, alpha = 0.85 } = {}) {
  if (p <= 0) return;
  g.save();
  g.strokeStyle = ink; g.globalAlpha = alpha; g.lineWidth = 0.9 * px; g.lineCap = 'butt';
  g.setLineDash([26 * px, 5 * px, 4 * px, 5 * px]);
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p); g.stroke();
  g.restore();
}

/**
 * The cutting plane's trace: thick short ends with arrows looking the way the section is seen
 * and its letter, joined by a thin chain. ends: [[x, y], [x, y]], look: the arrows' direction.
 */
export function cuttingPlane(g, a, b, look, letter, { p = 1, ink, accent, px = 1, size = 30 } = {}) {
  if (p <= 0) return;
  g.save();
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  centreLine(g, a, b, { p: clamp(p / 0.6), ink, px, alpha: 0.9 });
  const k = clamp((p - 0.4) / 0.4);
  if (k > 0) {
    g.strokeStyle = accent || ink; g.lineWidth = 3.6 * px; g.lineCap = 'butt';
    const e = 34 * px;
    for (const [P, s] of [[a, 1], [b, -1]]) {
      g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(P[0] + ux * e * s * k, P[1] + uy * e * s * k); g.stroke();
      const al = Math.atan2(look[1], look[0]), ex = P[0] + Math.cos(al) * 30 * px * k, ey = P[1] + Math.sin(al) * 30 * px * k;
      g.lineWidth = 1.4 * px; g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(ex, ey); g.stroke();
      arrowHead(g, ex, ey, al, 13 * px, accent || ink);
      g.globalAlpha = k; g.fillStyle = accent || ink;
      g.font = `700 ${Math.round(size * px)}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(letter, P[0] - ux * 26 * px * s + Math.cos(al) * 14 * px, P[1] - uy * 26 * px * s + Math.sin(al) * 14 * px);
      g.globalAlpha = 1; g.lineWidth = 3.6 * px;
    }
  }
  g.restore();
}
