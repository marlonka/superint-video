// The telestrator's ink: marks that lie on the pitch in perspective, drawn on by a glowing pen.
// Every mark is built in metres on the grass (y = 0) and projected through the camera, so it sits
// under the players in every view, split screens included. One colour per meaning: yellow for the
// key player and his run, cyan for the ball (passes, lanes, shots), red for what the defence got
// wrong (gaps, lines, open space), white for measures. Pure functions of the marks and progress.
import { v3, clamp, mix, rgba, mixHex, smooth } from './m.js';

export const INK = { run: '#ffe03a', ball: '#3ee6ff', fault: '#ff3d5a', measure: '#f4f7fa' };

const core = c => mixHex(c, '#ffffff', .55);

/** Cuts a polyline (points of any dimension) at fraction p of its length; returns the points. */
export function cut(pts, p) {
  if (p >= 1) return pts.slice();
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const target = L[L.length - 1] * clamp(p), out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (L[i] >= target) { const u = (target - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); out.push(pts[i - 1].map((v, k) => v + (pts[i][k] - v) * u)); break; }
    out.push(pts[i]);
  }
  return out;
}

/** Length of a polyline. */
export const lengthOf = pts => pts.reduce((s, q, i) => (i ? s + Math.hypot(...q.map((v, k) => v - pts[i - 1][k])) : 0), 0);

export class Ink {
  /** g: the ink canvas; cam: the view's camera (its rect clips the marks). */
  constructor(g, cam) { this.g = g; this.cam = cam; }

  _begin(a = 1) {
    const g = this.g, [x, y, w, h] = this.cam.rect;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalAlpha = clamp(a);
    g.lineJoin = 'round'; g.lineCap = 'round';
  }
  _end() { this.g.restore(); }
  _P(x, z, y = 0) { return this.cam.project([x, y, z]); }
  _glow(col, k = 1) { const s = this.cam.scale([0, 0, 0]); this.g.shadowColor = rgba(col, .9); this.g.shadowBlur = Math.max(6, Math.min(26, this.cam.rect[3] * .012)) * k; }

  /** A ribbon of width w (m) along ground points [[x, z]], tapered from `taper` at the start. */
  _ribbon(pts, w, taper = 1) {
    if (pts.length < 2) return null;
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const k = mix(taper, 1, smooth(0, .35, i / (pts.length - 1)));
      const hw = w / 2 * k;
      L.push(this._P(pts[i][0] - dz * hw, pts[i][1] + dx * hw)); R.push(this._P(pts[i][0] + dz * hw, pts[i][1] - dx * hw));
    }
    return [...L, ...R.reverse()];
  }
  _fill(poly) { const g = this.g; g.beginPath(); poly.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); }

  /** The pen's head: a bright dot where the ink is being laid. */
  pen(x, z, col, y = 0) {
    // the pen's size follows the distance, but a close camera does not get a lamp
    const g = this.g, c = this._P(x, z, y), r = clamp(.35 * this.cam.scale([x, y, z]), 3, this.cam.rect[3] * .011);
    const gr = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], r * 3.2);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.25, rgba(col, .8)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], r * 3.2, 0, Math.PI * 2); g.fill();
  }

  /** A ring on the grass round a player's feet, drawn on clockwise. */
  ring(x, z, { r = 1.15, col = INK.run, p = 1, a = 1, w = .17, fill = .14 } = {}) {
    if (p <= 0 || a <= 0) return;
    this._begin(a);
    const g = this.g, n = 64, a0 = -Math.PI * .6, span = Math.PI * 2 * clamp(p);
    const outer = [], inner = [];
    for (let i = 0; i <= n; i++) { const t = a0 + span * i / n; outer.push(this._P(x + Math.cos(t) * (r + w / 2), z + Math.sin(t) * (r + w / 2))); inner.push(this._P(x + Math.cos(t) * (r - w / 2), z + Math.sin(t) * (r - w / 2))); }
    if (fill > 0 && p >= 1) {
      const disc = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; disc.push(this._P(x + Math.cos(t) * r, z + Math.sin(t) * r)); }
      g.fillStyle = rgba(col, fill * smooth(0, 1, a)); this._fill(disc);
    }
    this._glow(col); g.fillStyle = col; this._fill([...outer, ...inner.reverse()]);
    g.shadowBlur = 0; g.fillStyle = core(col);
    const o2 = [], i2 = [];
    for (let i = 0; i <= n; i++) { const t = a0 + span * i / n; o2.push(this._P(x + Math.cos(t) * (r + w * .18), z + Math.sin(t) * (r + w * .18))); i2.push(this._P(x + Math.cos(t) * (r - w * .18), z + Math.sin(t) * (r - w * .18))); }
    this._fill([...o2, ...i2.reverse()]);
    if (p < 1) { const t = a0 + span; this.pen(x + Math.cos(t) * r, z + Math.sin(t) * r, col); }
    this._end();
  }

  /** A run: a tapered band along ground points with an arrowhead, drawn on from the start. */
  run(pts, { col = INK.run, p = 1, a = 1, w = .36, head = 1.7, dash = 0 } = {}) {
    if (p <= 0 || a <= 0 || pts.length < 2) return null;
    this._begin(a);
    const g = this.g, total = lengthOf(pts), body = cut(pts, clamp(p) * Math.max(0, 1 - head * .55 / total));
    const draw = (w2, fillCol, glow) => {
      if (glow) this._glow(col); else g.shadowBlur = 0;
      g.fillStyle = fillCol;
      if (dash > 0) {
        let s = 0; const segs = [];
        for (let i = 1; i < body.length; i++) segs.push([body[i - 1], body[i]]);
        let acc = 0, on = true, cur = [body[0]];
        for (const [u, v] of segs) {
          const l = Math.hypot(v[0] - u[0], v[1] - u[1]); let pos = 0;
          while (pos < l) {
            const rem = (on ? dash : dash * .6) - acc, step = Math.min(rem, l - pos);
            pos += step; acc += step;
            const q = [u[0] + (v[0] - u[0]) * pos / l, u[1] + (v[1] - u[1]) * pos / l];
            if (on) cur.push(q);
            if (acc >= (on ? dash : dash * .6) - 1e-6) { if (on && cur.length > 1) { const r = this._ribbon(cur, w2, 1); if (r) this._fill(r); } on = !on; acc = 0; cur = [q]; }
          }
        }
        if (on && cur.length > 1) { const r = this._ribbon(cur, w2, 1); if (r) this._fill(r); }
      } else { const r = this._ribbon(body, w2, .35); if (r) this._fill(r); }
    };
    draw(w, col, true); draw(w * .38, core(col), false);
    const end = body[body.length - 1];
    if (p >= 1 - 1e-6) {
      // the arrowhead lies on the grass, pointing along the last stretch
      const q = pts[pts.length - 1], b = cut(pts, Math.max(0, 1 - head / total)), pv = b[b.length - 1];
      let dx = q[0] - pv[0], dz = q[1] - pv[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const base = [q[0] - dx * head, q[1] - dz * head], hw = head * .42;
      const tri = [this._P(q[0], q[1]), this._P(base[0] - dz * hw, base[1] + dx * hw), this._P(base[0] - dx * head * -.15, base[1] - dz * head * -.15), this._P(base[0] + dz * hw, base[1] - dx * hw)];
      this._glow(col); g.fillStyle = col; this._fill(tri);
      g.shadowBlur = 0; g.fillStyle = core(col);
      const s2 = .45, mid = [(q[0] + base[0]) / 2, (q[1] + base[1]) / 2];
      this._fill([this._P(q[0] - dx * head * .2, q[1] - dz * head * .2), this._P(mid[0] - dz * hw * s2, mid[1] + dx * hw * s2), this._P(mid[0] + dz * hw * s2, mid[1] - dx * hw * s2)]);
    } else this.pen(end[0], end[1], col);
    this._end();
    return this._P(end[0], end[1]);
  }

  /** The ball's path: dashes along 3D points; a lofted ball also leaves a faint line on the grass. */
  pass(pts3, { col = INK.ball, p = 1, a = 1, w = .22, dash = 1.1 } = {}) {
    if (p <= 0 || a <= 0 || pts3.length < 2) return null;
    this._begin(a);
    const g = this.g, body = cut(pts3, p), lofted = pts3.some(q => q[1] > .5);
    if (lofted) {
      g.strokeStyle = rgba(col, .35); g.lineWidth = Math.max(1, w * .6 * this.cam.scale(pts3[0]));
      g.beginPath(); body.forEach((q, i) => { const c = this._P(q[0], q[2]); i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]); }); g.stroke();
    }
    // dashes, each its own width by distance
    let acc = 0, on = true;
    const strokeSeg = (u, v, width, color) => { const A = this.cam.project(u), B = this.cam.project(v); g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); };
    const segs = [];
    for (let i = 1; i < body.length; i++) {
      const u = body[i - 1], v = body[i], l = v3.len(v3.sub(v, u)); let pos = 0;
      while (pos < l - 1e-6) {
        const lim = on ? dash : dash * .55, step = Math.min(lim - acc, l - pos);
        const A = v3.mix(u, v, pos / l), B = v3.mix(u, v, (pos + step) / l);
        if (on) segs.push([A, B]);
        pos += step; acc += step;
        if (acc >= lim - 1e-6) { on = !on; acc = 0; }
      }
    }
    this._glow(col);
    for (const [A, B] of segs) strokeSeg(A, B, Math.max(1.5, w * this.cam.scale(A)), col);
    g.shadowBlur = 0;
    for (const [A, B] of segs) strokeSeg(A, B, Math.max(.8, w * .4 * this.cam.scale(A)), core(col));
    const end = body[body.length - 1];
    if (p < 1) this.pen(end[0], end[2], col, end[1]);
    else {
      // a small ring where the ball arrives
      const c = pts3[pts3.length - 1];
      this._end(); this.ring(c[0], c[2], { r: .55, col, w: .12, fill: 0, a }); this._begin(a);
    }
    this._end();
    return this._P(end[0], end[2], end[1]);
  }

  /** A passing lane: a corridor on the grass from a to b, its edges brighter. */
  lane(a2, b2, { col = INK.ball, p = 1, a = 1, w = 3.6 } = {}) {
    if (p <= 0 || a <= 0) return null;
    this._begin(a);
    const g = this.g, e = [mix(a2[0], b2[0], clamp(p)), mix(a2[1], b2[1], clamp(p))];
    let dx = e[0] - a2[0], dz = e[1] - a2[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const hw = w / 2, quad = [[a2[0] - dz * hw * .4, a2[1] + dx * hw * .4], [e[0] - dz * hw, e[1] + dx * hw], [e[0] + dz * hw, e[1] - dx * hw], [a2[0] + dz * hw * .4, a2[1] - dx * hw * .4]];
    const P = quad.map(q => this._P(q[0], q[1]));
    const A = this._P(a2[0], a2[1]), E = this._P(e[0], e[1]);
    const gr = g.createLinearGradient(A[0], A[1], E[0], E[1]); gr.addColorStop(0, rgba(col, .08)); gr.addColorStop(1, rgba(col, .3));
    g.fillStyle = gr; this._fill(P);
    this._glow(col, .6); g.strokeStyle = rgba(col, .85); g.lineWidth = Math.max(1.2, .1 * this.cam.scale([e[0], 0, e[1]]));
    g.beginPath(); g.moveTo(P[0][0], P[0][1]); g.lineTo(P[1][0], P[1][1]); g.moveTo(P[3][0], P[3][1]); g.lineTo(P[2][0], P[2][1]); g.stroke();
    if (p < 1) this.pen(e[0], e[1], col);
    this._end();
    return E;
  }

  /** A measure between two points on the grass: a line with end ticks. Returns its middle on screen. */
  measure(a2, b2, { col = INK.measure, p = 1, a = 1, w = .12, inset = .9 } = {}) {
    if (p <= 0 || a <= 0) return null;
    this._begin(a);
    const g = this.g;
    let dx = b2[0] - a2[0], dz = b2[1] - a2[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const A = [a2[0] + dx * inset, a2[1] + dz * inset], B = [b2[0] - dx * inset, b2[1] - dz * inset];
    // drawn out from the middle to both ends
    const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], k = clamp(p);
    const e1 = [mix(m[0], A[0], k), mix(m[1], A[1], k)], e2 = [mix(m[0], B[0], k), mix(m[1], B[1], k)];
    const r = this._ribbon([e1, e2], w, 1);
    this._glow(col, .7); g.fillStyle = col; this._fill(r);
    g.shadowBlur = 0;
    if (k >= 1) for (const [q, s] of [[A, 1], [B, -1]]) {
      const t = .7, tick = this._ribbon([[q[0] - dz * t, q[1] + dx * t], [q[0] + dz * t, q[1] - dx * t]], w, 1);
      g.fillStyle = col; this._fill(tick);
      const hd = .8, aw = .45, tri = [this._P(q[0], q[1]), this._P(q[0] + dx * hd * s - dz * aw, q[1] + dz * hd * s + dx * aw), this._P(q[0] + dx * hd * s + dz * aw, q[1] + dz * hd * s - dx * aw)];
      this._fill(tri);
    }
    this._end();
    return this._P(m[0], m[1]);
  }

  /**
   * A measuring tape along ground points [[x, z]]: a thin line drawn on to fraction p with a tick
   * every `every` metres. Returns the ticks passed so far on screen: [{m, x, y}].
   */
  tape(pts, { col = INK.measure, p = 1, a = 1, w = .14, every = 5 } = {}) {
    if (p <= 0 || a <= 0 || pts.length < 2) return [];
    this._begin(a);
    const g = this.g, body = cut(pts, p), ticks = [];
    const r = this._ribbon(body, w, 1);
    this._glow(col, .6); g.fillStyle = col; if (r) this._fill(r);
    g.shadowBlur = 0;
    let acc = 0, next = every;
    for (let i = 1; i < body.length; i++) {
      const u = body[i - 1], v = body[i], l = Math.hypot(v[0] - u[0], v[1] - u[1]);
      while (acc + l >= next) {
        const k = (next - acc) / l, q = [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
        const dx = (v[0] - u[0]) / l, dz = (v[1] - u[1]) / l, t = .55;
        g.fillStyle = col; this._fill(this._ribbon([[q[0] - dz * t, q[1] + dx * t], [q[0] + dz * t, q[1] - dx * t]], w, 1));
        const c = this._P(q[0] - dz * 1.6, q[1] + dx * 1.6); ticks.push({ m: next, x: c[0], y: c[1] });
        next += every;
      }
      acc += l;
    }
    // the start: a short bar across
    const [a0, a1] = [pts[0], pts[1]], l0 = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1, dx = (a1[0] - a0[0]) / l0, dz = (a1[1] - a0[1]) / l0;
    this._fill(this._ribbon([[a0[0] - dz * .9, a0[1] + dx * .9], [a0[0] + dz * .9, a0[1] - dx * .9]], w * 1.4, 1));
    const e = body[body.length - 1];
    if (p < 1) this.pen(e[0], e[1], col);
    this._end();
    return ticks;
  }

  /** A gap between two defenders: a red double arrow and a faint band of the open space. */
  gap(a2, b2, { col = INK.fault, p = 1, a = 1 } = {}) {
    if (p <= 0 || a <= 0) return null;
    this._begin(a * .9);
    const g = this.g, k = smooth(0, 1, p);
    // the open corridor between them, towards their goal
    const dir = [1, 0], depth = 7 * k;
    const quad = [a2, b2, [b2[0] + dir[0] * depth, b2[1]], [a2[0] + dir[0] * depth, a2[1]]].map(q => this._P(q[0], q[1]));
    const gr = g.createLinearGradient(quad[0][0], quad[0][1], quad[3][0], quad[3][1]);
    gr.addColorStop(0, rgba(col, .2)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; this._fill(quad);
    this._end();
    return this.measure(a2, b2, { col, p, a, w: .14 });
  }

  /** A line across the pitch through points [[x, z]] (a back line), with a tick at each. */
  line(pts, { col = INK.fault, p = 1, a = 1, w = .16, extend = 6 } = {}) {
    if (p <= 0 || a <= 0 || pts.length < 2) return;
    const s = pts.slice().sort((u, v) => u[1] - v[1]);
    const f = s[0], l = s[s.length - 1];
    let dx = l[0] - f[0], dz = l[1] - f[1]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    const all = [[f[0] - dx * extend, f[1] - dz * extend], ...s, [l[0] + dx * extend, l[1] + dz * extend]];
    this._begin(a);
    const g = this.g, body = cut(all, p), r = this._ribbon(body, w, 1);
    this._glow(col); g.fillStyle = col; this._fill(r);
    g.shadowBlur = 0; g.fillStyle = core(col); this._fill(this._ribbon(body, w * .35, 1));
    this._end();
  }

  /** An area on the grass: a soft fill and a dashed edge. */
  zone(poly, { col = INK.fault, p = 1, a = 1 } = {}) {
    if (p <= 0 || a <= 0) return;
    this._begin(a * smooth(0, 1, p));
    const g = this.g, P = poly.map(q => this._P(q[0], q[1]));
    g.fillStyle = rgba(col, .18); this._fill(P);
    g.strokeStyle = rgba(col, .9); g.lineWidth = Math.max(1.2, .1 * this.cam.scale([poly[0][0], 0, poly[0][1]]));
    g.setLineDash([10, 7]); g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.stroke(); g.setLineDash([]);
    this._end();
  }

  /** A spotlight from above onto a player: a cone of light and a bright disc on the grass. */
  spot(x, z, { p = 1, a = 1, r = 1.35, top = 14 } = {}) {
    if (p <= 0 || a <= 0) return;
    this._begin(a * smooth(0, 1, p));
    const g = this.g, T = this._P(x, z, top), n = 40, disc = [];
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; disc.push(this._P(x + Math.cos(t) * r, z + Math.sin(t) * r)); }
    const xs = disc.map(q => q[0]), L = Math.min(...xs), R = Math.max(...xs), B = Math.max(...disc.map(q => q[1]));
    const cy = disc.reduce((s, q) => s + q[1], 0) / n;
    g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(0, T[1], 0, cy);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.16)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(T[0] - (R - L) * .06, T[1]); g.lineTo(T[0] + (R - L) * .06, T[1]); g.lineTo(R, cy); g.lineTo(L, cy); g.closePath(); g.fill();
    const cg = g.createRadialGradient((L + R) / 2, cy, 0, (L + R) / 2, cy, (R - L) / 2);
    cg.addColorStop(0, 'rgba(255,255,255,.3)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cg; this._fill(disc);
    g.globalCompositeOperation = 'source-over';
    this._end();
  }
}
