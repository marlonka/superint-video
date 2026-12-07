// Item numbers and dimension lines over the picture, drawn each frame on a 2D canvas above the WebGL
// one, the way a drawing office annotates an exploded view: a balloon with the item number on a thin
// leader that ends in a dot on the part; dimension lines between extension lines, with slender filled
// arrowheads and the value in millimetres read off the model, the line broken round its figure. Every
// line and figure has a halo in the sweep colour so it stays legible where it crosses a part. Where
// they go comes from the 3D model (projected points), never from the layout.
import { clamp, TAU } from './kit.js';

const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
/** The frame box [x, y, w, h] round some points and a figure of w × h centred at `at`. */
const boxOf = (pts, at, w, h) => {
  const xs = [...pts.map(q => q[0]), at[0] - w / 2, at[0] + w / 2], ys = [...pts.map(q => q[1]), at[1] - h / 2, at[1] + h / 2];
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
};

export class Callouts {
  constructor(canvas, { ink = '#17181b', paper = '#efeeeb', accent = '#2b3ddb' } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.ink = ink; this.paper = paper; this.accent = accent;
  }
  begin(W, H) {
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, W, H);
    this.W = W; this.H = H; this.px = Math.min(W, H) / 1080;
    return this;
  }
  font(size, weight = 400) { return `${weight} ${size * this.px}px 'JetBrains Mono', ui-monospace, monospace`; }
  /** A polyline with a halo under it. */
  stroke(pts, { width = 1.2, alpha = 1, ink = this.ink, halo = 3.2, dash = null } = {}) {
    if (alpha <= 0 || pts.length < 2) return;
    const g = this.g, p = this.px;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
    if (halo > 0) { g.globalAlpha = alpha * .8; g.strokeStyle = this.paper; g.lineWidth = (width + halo) * p; path(); g.stroke(); }
    g.globalAlpha = alpha; g.strokeStyle = ink; g.lineWidth = width * p;
    if (dash) g.setLineDash(dash.map(d => d * p));
    path(); g.stroke(); g.restore();
  }
  /** A slender filled arrowhead with its tip at (x, y), pointing along (dx, dy). */
  arrow(x, y, dx, dy, { len = 13, half = 3.1, alpha = 1, ink = this.ink, k = 1 } = {}) {
    if (alpha <= 0 || k <= 0) return;
    const g = this.g, p = this.px, [ux, uy] = unit(dx, dy), L = len * p * k, h = half * p * k;
    g.save();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * L - uy * h, y - uy * L + ux * h); g.lineTo(x - ux * L * .86, y - uy * L * .86); g.lineTo(x - ux * L + uy * h, y - uy * L - ux * h); g.closePath();
    g.globalAlpha = alpha * .8; g.strokeStyle = this.paper; g.lineWidth = 3 * p; g.lineJoin = 'round'; g.stroke();
    g.globalAlpha = alpha; g.fillStyle = ink; g.fill(); g.restore();
  }
  /** Text with a halo; align 'left' | 'center' | 'right', middle baseline. Returns its width in px. */
  text(x, y, s, { size = 19, weight = 400, align = 'center', alpha = 1, ink = this.ink, halo = 5 } = {}) {
    const g = this.g;
    g.save(); g.font = this.font(size, weight); g.textAlign = align; g.textBaseline = 'middle';
    const w = g.measureText(s).width;
    if (alpha > 0) {
      if (halo > 0) { g.globalAlpha = alpha * .9; g.strokeStyle = this.paper; g.lineWidth = halo * this.px; g.lineJoin = 'round'; g.strokeText(s, x, y); }
      g.globalAlpha = alpha; g.fillStyle = ink; g.fillText(s, x, y);
    }
    g.restore();
    return w;
  }
  measure(s, size = 19, weight = 400) { const g = this.g; g.save(); g.font = this.font(size, weight); const w = g.measureText(s).width; g.restore(); return w; }
  /**
   * A dimension between the 3D points A and B, its line moved off them by the 3D vector `off` (or
   * drawn between the two 3D points `off` = [A2, B2] when the extension lines differ in length):
   * extension lines leave a small gap at the part and run a little past the dimension line; the line
   * grows from its middle; the arrowheads land on the extension lines; the figure sits in a break of
   * the line, upright. When the figure and both arrowheads do not fit between the extension lines,
   * the arrows point in from outside and the figure stands beside them. k draws it on (0…1).
   */
  dim(project, A, B, off, text, { k = 1, alpha = 1, gap = 5, over = 8, size = 19, ink = this.ink, dry = false } = {}) {
    if (!dry && (k <= 0 || alpha <= 0)) return null;
    if (dry) { alpha = 0; k = 1; }
    const p = this.px, a = project(A), b = project(B), ends = Array.isArray(off[0]);
    const a2 = project(ends ? off[0] : [A[0] + off[0], A[1] + off[1], A[2] + off[2]]), b2 = project(ends ? off[1] : [B[0] + off[0], B[1] + off[1], B[2] + off[2]]);
    const ke = clamp(k / .4), kd = clamp((k - .25) / .45), kt = clamp((k - .55) / .35);
    for (const [s, e] of [[a, a2], [b, b2]]) {
      const [ux, uy] = unit(e[0] - s[0], e[1] - s[1]), L = Math.hypot(e[0] - s[0], e[1] - s[1]);
      const s0 = [s[0] + ux * gap * p, s[1] + uy * gap * p], len = (L - gap * p + over * p) * ke;
      this.stroke([s0, [s0[0] + ux * len, s0[1] + uy * len]], { width: 1, alpha, ink });
    }
    const L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]), [ux, uy] = unit(b2[0] - a2[0], b2[1] - a2[1]);
    const m = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2], tw = this.measure(text, size), th = size * p * .9;
    const brk = Math.min(Math.abs(ux) > 1e-3 ? (tw / 2 + 7 * p) / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-3 ? (th / 2 + 5 * p) / Math.abs(uy) : 1e9);
    const inside = L > 2 * brk + 30 * p;
    if (kd > 0) {
      if (inside) {
        const h = L / 2 * kd;
        if (h > brk) {
          this.stroke([[m[0] - ux * h, m[1] - uy * h], [m[0] - ux * brk, m[1] - uy * brk]], { width: 1.25, alpha, ink });
          this.stroke([[m[0] + ux * brk, m[1] + uy * brk], [m[0] + ux * h, m[1] + uy * h]], { width: 1.25, alpha, ink });
        }
        const ka = clamp((kd - .85) / .15);
        this.arrow(a2[0], a2[1], -ux, -uy, { alpha, ink, k: ka }); this.arrow(b2[0], b2[1], ux, uy, { alpha, ink, k: ka });
      } else {
        const t = 22 * p * kd;
        this.stroke([a2, b2], { width: 1.25, alpha, ink });
        this.stroke([[a2[0] - ux * t, a2[1] - uy * t], a2], { width: 1.25, alpha, ink });
        this.stroke([b2, [b2[0] + ux * t, b2[1] + uy * t]], { width: 1.25, alpha, ink });
        const ka = clamp((kd - .7) / .3);
        this.arrow(a2[0], a2[1], ux, uy, { alpha, ink, k: ka }); this.arrow(b2[0], b2[1], -ux, -uy, { alpha, ink, k: ka });
      }
    }
    let at = m;
    if (!inside) { const t = 22 * p + tw / 2 + 8 * p; at = Math.abs(ux) > Math.abs(uy) ? [b2[0] + ux * t, b2[1] + uy * t] : [m[0] + tw / 2 + 12 * p, m[1]]; }
    this.text(at[0], at[1], text, { size, alpha: alpha * kt, ink });
    return { a: a2, b: b2, at, w: tw, h: size * p, box: boxOf([a, b, a2, b2], at, tw, size * p) };
  }
  /**
   * A measure across a face: the line from A to B (3D, A the end the figure goes beyond) with an
   * arrowhead on each end touching the outline from inside, carried on past A to the figure. k draws it.
   */
  across(project, A, B, text, { k = 1, alpha = 1, size = 19, ink = this.ink, gap = 12, dry = false } = {}) {
    if (!dry && (k <= 0 || alpha <= 0)) return null;
    if (dry) { alpha = 0; k = 1; }
    const p = this.px, a = project(A), b = project(B), [ux, uy] = unit(a[0] - b[0], a[1] - b[1]);
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2;
    const kd = clamp(k / .6), kt = clamp((k - .5) / .4), tw = this.measure(text, size), th = size * p;
    const h = L * kd, ext = (gap * p) * kt;
    this.stroke([[m[0] - ux * h, m[1] - uy * h], [m[0] + ux * (h + (kd >= 1 ? ext : 0)), m[1] + uy * (h + (kd >= 1 ? ext : 0))]], { width: 1.25, alpha, ink });
    const ka = clamp((kd - .8) / .2);
    this.arrow(a[0], a[1], ux, uy, { alpha, ink, k: ka }); this.arrow(b[0], b[1], -ux, -uy, { alpha, ink, k: ka });
    const half = Math.abs(ux) * tw / 2 + Math.abs(uy) * th / 2, d = gap * p + 6 * p + half;
    const at = [a[0] + ux * d, a[1] + uy * d];
    this.text(at[0], at[1], text, { size, alpha: alpha * kt, ink });
    return { at, w: tw, h: th, box: boxOf([a, b], at, tw, th) };
  }
  /** A balloon: a circle with the item number; `on` fills it with the ink (the item being talked about). */
  balloon(x, y, s, { r = 17, k = 1, alpha = 1, on = 0, size = 15 } = {}) {
    if (k <= 0 || alpha <= 0) return;
    const g = this.g, p = this.px, R = r * p;
    g.save();
    g.globalAlpha = alpha * clamp(k * 2); g.fillStyle = this.paper; g.beginPath(); g.arc(x, y, R + 1.5 * p, 0, TAU); g.fill();
    if (on > 0) { g.globalAlpha = alpha * on; g.fillStyle = this.ink; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); }
    // the ring draws on from the top; faint while it is short, so a frame never shows a stray dash
    g.globalAlpha = alpha * clamp(k * 3); g.strokeStyle = this.ink; g.lineWidth = 1.5 * p;
    g.beginPath(); g.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(k)); g.stroke();
    g.font = this.font(size, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = alpha * clamp((k - .5) / .5);
    g.fillStyle = on > .5 ? this.paper : this.ink; g.fillText(s, x, y + .5 * p);
    g.restore();
  }
  /** A leader from the balloon at (bx, by) (radius r) to the part at (ax, ay), ending in a dot; k grows it. */
  leader(ax, ay, bx, by, { r = 17, k = 1, alpha = 1, dot = 2.6 } = {}) {
    if (k <= 0 || alpha <= 0) return;
    const p = this.px, [ux, uy] = unit(ax - bx, ay - by), sx = bx + ux * r * p, sy = by + uy * r * p;
    const L = Math.hypot(ax - sx, ay - sy) * clamp(k);
    if (Math.hypot(ax - bx, ay - by) <= r * p) return;
    this.stroke([[sx, sy], [sx + ux * L, sy + uy * L]], { width: 1.1, alpha: alpha * clamp(k * 4) });
    if (k >= 1) {
      const g = this.g; g.save();
      g.globalAlpha = alpha * .85; g.fillStyle = this.paper; g.beginPath(); g.arc(ax, ay, (dot + 1.6) * p, 0, TAU); g.fill();
      g.globalAlpha = alpha; g.fillStyle = this.ink; g.beginPath(); g.arc(ax, ay, dot * p, 0, TAU); g.fill(); g.restore();
    }
  }
  /** A thin line between two screen points (centre lines dashed long-short). */
  line(a, b, o = {}) { this.stroke([a, b], o); }
}

/**
 * Spreads positions apart along one line: each item wants `want`; neighbours keep at least `gap`;
 * all stay within [lo, hi]. Keeps the order of the wants. Returns the positions in the input order.
 */
export function spread(wants, gap, lo = -Infinity, hi = Infinity) {
  const idx = wants.map((_, i) => i).sort((i, j) => wants[i] - wants[j]);
  const pos = idx.map(i => wants[i]), n = pos.length;
  // clusters that overlap move as one, centred on their mean want
  let groups = pos.map((w, i) => ({ s: i, e: i, c: w }));
  const width = g => (g.e - g.s) * gap;
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 1; i < groups.length; i++) {
      const A = groups[i - 1], B = groups[i];
      if (A.c + width(A) / 2 + gap > B.c - width(B) / 2) {
        const s = A.s, e = B.e; let sum = 0; for (let k = s; k <= e; k++) sum += pos[k];
        groups.splice(i - 1, 2, { s, e, c: sum / (e - s + 1) }); merged = true; break;
      }
    }
  }
  const out = new Array(n);
  for (const g of groups) {
    let c = g.c; const half = width(g) / 2;
    c = Math.max(lo + half, Math.min(hi - half, c));
    for (let k = g.s; k <= g.e; k++) out[k] = c - half + (k - g.s) * gap;
  }
  // a final pass in case the bounds pushed groups into each other
  for (let k = 1; k < n; k++) out[k] = Math.max(out[k], out[k - 1] + gap);
  for (let k = n - 2; k >= 0; k--) out[k] = Math.min(out[k], out[k + 1] - gap);
  const res = new Array(n); idx.forEach((i, k) => { res[i] = out[k]; });
  return res;
}
