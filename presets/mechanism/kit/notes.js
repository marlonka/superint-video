// Marks over the picture, drawn each frame on a 2D canvas above the WebGL one: leaders from a part's
// label to a dot on the part, arcs with an arrowhead that show which way a part turns (projected from
// a circle in the world, so they lie on the part), traces of a moving point, and the HTML labels that
// go with them (a dye chip, the part's name, a live readout). Labels are placed beside their anchor
// in a direction given with it, then kept inside the frame and off each other.
import { clamp, TAU } from './kit.js';

export class Marks {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); }
  begin(W, H) {
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, W, H);
    this.W = W; this.H = H; this.px = Math.min(W, H) / 1080;
    return this;
  }
  /** A leader from (bx, by) at the label to the dot at (ax, ay); k grows it from the label. */
  leader(ax, ay, bx, by, { dye = '#ef5527', ink = '#14161a', k = 1, alpha = 1 } = {}) {
    if (k <= 0 || alpha <= 0) return;
    const g = this.g, p = this.px, x = bx + (ax - bx) * clamp(k), y = by + (ay - by) * clamp(k);
    g.save(); g.globalAlpha = alpha;
    g.strokeStyle = ink; g.lineWidth = 1.5 * p; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, by); g.lineTo(x, y); g.stroke();
    if (k >= .98) {
      const r = 5.4 * p * clamp((k - .98) / .02 + .3);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ax, ay, r + 2.2 * p, 0, TAU); g.fill();
      g.fillStyle = dye; g.beginPath(); g.arc(ax, ay, r, 0, TAU); g.fill();
      g.strokeStyle = ink; g.lineWidth = 1.2 * p; g.beginPath(); g.arc(ax, ay, r + 2.2 * p, 0, TAU); g.stroke();
    }
    g.restore();
  }
  /**
   * The way a part turns: an arc of radius r round `centre` about `axis` (unit), from angle a0 over
   * `sweep` (sign = direction), drawn from points projected by `project`; k draws it on.
   */
  turn(project, centre, axis, r, a0, sweep, { dye = '#14161a', k = 1, alpha = 1, width = 2.2, head = 1 } = {}) {
    if (k <= 0 || alpha <= 0) return;
    const [u, v] = basis(axis), n = 48, pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + sweep * clamp(k) * i / n, c = Math.cos(a) * r, s = Math.sin(a) * r;
      pts.push(project([centre[0] + u[0] * c + v[0] * s, centre[1] + u[1] * c + v[1] * s, centre[2] + u[2] * c + v[2] * s]));
    }
    const g = this.g, p = this.px;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = dye; g.fillStyle = dye; g.lineWidth = width * p; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    if (head) {
      const [x1, y1] = pts[n], [x0, y0] = pts[n - 3], ang = Math.atan2(y1 - y0, x1 - x0), L = 12 * p * head;
      g.beginPath(); g.moveTo(x1 + Math.cos(ang) * L * .35, y1 + Math.sin(ang) * L * .35);
      g.lineTo(x1 - Math.cos(ang - .45) * L, y1 - Math.sin(ang - .45) * L);
      g.lineTo(x1 - Math.cos(ang + .45) * L, y1 - Math.sin(ang + .45) * L); g.closePath(); g.fill();
    }
    g.restore();
  }
  /** A trace of screen points (a point's path), fading towards its start. */
  trace(pts, { dye = '#14161a', alpha = 1, width = 2 } = {}) {
    if (pts.length < 2 || alpha <= 0) return;
    const g = this.g, p = this.px;
    g.save(); g.strokeStyle = dye; g.lineWidth = width * p; g.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      g.globalAlpha = alpha * (i / pts.length);
      g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    }
    g.restore();
  }
  /** A thin line (a datum, a centre line), dashed if asked. */
  line(x0, y0, x1, y1, { ink = '#14161a', alpha = 1, width = 1.2, dash = null } = {}) {
    const g = this.g, p = this.px;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = ink; g.lineWidth = width * p;
    if (dash) g.setLineDash(dash.map(d => d * p));
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore();
  }
}

/** Two unit vectors at right angles to the axis. */
export function basis(axis) {
  const a = axis, r = Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
  let u = [a[1] * r[2] - a[2] * r[1], a[2] * r[0] - a[0] * r[2], a[0] * r[1] - a[1] * r[0]];
  const l = Math.hypot(...u); u = u.map(x => x / l);
  const v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
  return [u, v];
}

/**
 * Places labels: each {el, x, y (the anchor, px), dir [dx, dy]} goes `dist` px from its anchor along
 * dir (right of the anchor if dx ≥ 0, else left), is kept `pad` px inside the frame and pushed off the
 * labels placed before it and off `avoid` rectangles. Returns each label's box and the point where its
 * leader starts.
 */
export function placeLabels(items, W, H, { dist = 90, pad = 24, avoid = [], gap = 8 } = {}) {
  const placed = [];
  for (const it of items) {
    const w = it.el.offsetWidth, h = it.el.offsetHeight, d = it.dist ?? dist;
    const [dx, dy] = it.dir; const l = Math.hypot(dx, dy) || 1;
    const right = dx >= 0;
    let cx = it.x + dx / l * d, cy = it.y + dy / l * d;
    let x = right ? cx : cx - w, y = cy - h * .3;
    const clampIn = () => { x = clamp(x, pad, W - pad - w); y = clamp(y, pad, H - pad - h); };
    clampIn();
    for (let k = 0; k < 24; k++) {
      const hit = [...placed.map(p => p.box), ...avoid].find(b => x < b[0] + b[2] + gap && x + w + gap > b[0] && y < b[1] + b[3] + gap && y + h + gap > b[1]);
      if (!hit) break;
      // move down (or up) past it, whichever is shorter
      const down = hit[1] + hit[3] + gap - y, up = y + h + gap - hit[1];
      y += down <= up ? down : -up;
      clampIn();
    }
    it.el.style.left = `${x}px`; it.el.style.top = `${y}px`;
    it.el.classList.toggle('right', !right);
    const sx = right ? x - 6 * (W / 1920) : x + w + 6 * (W / 1920), sy = y + Math.min(h * .5, 1.15 * parseFloat(getComputedStyle(it.el).fontSize) * .55);
    placed.push({ box: [x, y, w, h], start: [sx, sy], item: it });
  }
  return placed;
}

/** Sets a label's name and readout (only when they change) and its dye. */
export function label(el, name, read, dye) {
  const key = `${name}|${read}|${dye}`;
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  if (!el.firstChild) el.innerHTML = '<b></b><span></span>';
  el.firstChild.textContent = name;
  el.lastChild.textContent = read;
  el.lastChild.style.display = read ? '' : 'none';
  el.style.setProperty('--dye', dye);
}

/** min⁻¹ figures for a speed in turns per second, in the page's locale. */
export const rpm = (turnsPerSecond, lang = document.documentElement.lang || 'de') => {
  const v = Math.abs(turnsPerSecond * 60);
  return `${v.toLocaleString(lang, { maximumFractionDigits: v < 10 ? 1 : 0 })} min⁻¹`;
};
/** An angle in degrees, signed, one decimal. */
export const deg = (rad, lang = document.documentElement.lang || 'de') => `${(rad * 180 / Math.PI).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°`;
