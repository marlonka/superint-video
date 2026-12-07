/**
 * instruction-manual draft: the line renderer that draws every part, person and tool the way an
 * assembly manual prints them: flat fills in three values (top lightest), a thick ink contour
 * round each figure, firm outlines where one part stands in front of another, lighter creases
 * inside, hidden lines removed. From this project's cutaway preset (presets/cutaway/kit/draft.js),
 * without its sections and shade lines, with materials, round-shaded people and manual weights.
 *
 * How it works, every frame:
 *  1. A software depth pass at the canvas's full size writes, per pixel, the nearest surface's
 *     depth and a tag (which part, which triangle).
 *  2. The fill: each pixel takes its part's colour for the triangle's material, in one of three
 *     values by how the face turns to the light (top, front, side); curved surfaces of people
 *     take two (lit and shade), or one.
 *  3. The lines: each part's silhouettes, creases, material edges and marked lines are sampled
 *     along their length against the depth pass (a sample is seen when a pixel next to it belongs
 *     to the edge's own faces, or lies behind it) and stroked in their weight: the contour against
 *     the paper heaviest, outlines heavy, creases medium, details fine.
 *
 * Everything is a pure function of the frame's state; nothing is kept between frames but buffers.
 */
import { M, v3, clamp } from './m.js';

const KO = 1e5;          // depth key offset for orthographic views
const TRI = 262144;      // triangles per part in a tag

/** Line widths in px at 1080p. */
export const WEIGHT = { outer: 4.4, sil: 3.0, crease: 2.0, detail: 1.45, fine: 1.0 };

const hexRGB = h => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixHex = (a, b, t) => { const A = hexRGB(a), B = hexRGB(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** The three values of a colour: as it is (top), a little darker (front), darker (side). */
export const tonesOf = (c, ink = '#1d1d1f', k = [0, 0.065, 0.15]) => k.map(t => mixHex(c, ink, t));

export class Draft {
  /** px: line scale (default: the canvas's short side / 1080), for insets drawn at another size. */
  constructor(canvas, W, H, { paper = '#f6f4ee', ink = '#1d1d1f', px = null } = {}) {
    this.W = W; this.H = H; this.n = W * H;
    this.px = px ?? Math.min(W, H) / 1080;
    canvas.width = W; canvas.height = H;
    this.canvas = canvas; this.g = canvas.getContext('2d');
    this.zb = new Float32Array(this.n); this.tb = new Int32Array(this.n); this.lb = new Float32Array(this.n);
    this.fillC = new OffscreenCanvas(W, H); this.fillG = this.fillC.getContext('2d');
    this.img = this.fillG.createImageData(W, H);
    this.paper = paper; this.ink = ink;
    this.scratch = new Map();
  }

  // ------------------------------------------------------------ camera

  /** Sets the camera: {eye, at, up, fov (degrees)} or {eye, at, up, ortho: px per mm}, shift [x, y] px. */
  camera(c) {
    const V = M.lookAt(c.eye, c.at, c.up || [0, 1, 0]);
    const sh = c.shift || [0, 0];
    this.cam = { ...c, V, cx: this.W / 2 + sh[0], cy: this.H / 2 + sh[1], persp: !c.ortho };
    this.cam.f = c.ortho ? c.ortho : (this.H / 2) / Math.tan(((c.fov || 24) * Math.PI) / 360);
    this.dist = v3.len(v3.sub(c.eye, c.at));
    return this.cam;
  }
  /** A world point to the screen: [x, y, depth key]. */
  project(p) {
    const C = this.cam, q = M.point(C.V, p);
    if (C.persp) { const iz = 1 / Math.max(1e-6, -q[2]); return [C.cx + C.f * q[0] * iz, C.cy - C.f * q[1] * iz, iz]; }
    return [C.cx + C.f * q[0], C.cy - C.f * q[1], KO + q[2]];
  }
  /** Screen px per mm at a world point (the scale of the drawing there). */
  scaleAt(p) {
    const C = this.cam;
    if (!C.persp) return C.f;
    const q = M.point(C.V, p);
    return C.f / Math.max(1e-6, -q[2]);
  }
  /** The view depth (mm in front of the eye) of a depth key. */
  depthOf(k) { return this.cam.persp ? 1 / k : KO - k; }
  /** Is a world point seen (not behind a surface)? `tol` in mm. */
  sees(p, tol = 0) {
    const [x, y, k] = this.project(p), ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.W || iy >= this.H) return false;
    const z = this.depthOf(k), t = tol || this.dist * 0.004;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = ix + dx, Y = iy + dy;
      if (X < 0 || Y < 0 || X >= this.W || Y >= this.H) continue;
      const kb = this.zb[Y * this.W + X];
      if (kb <= 0 || this.depthOf(kb) > z - t) return true;
    }
    return false;
  }
  /** The part index seen at a screen point (-1 for paper). */
  partAt(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.W || iy >= this.H) return -1;
    const t = this.tb[iy * this.W + ix];
    return t === 0 ? -1 : Math.floor((t - 1) / TRI);
  }

  // ------------------------------------------------------------ the frame

  /**
   * Renders one frame. parts: [{mesh (Solid.build()), m (world matrix), fill (colour, or a list
   * per material), values (the three values of material 0, given), tones (false: one value), cel
   * (people: lit and shade on curved surfaces), weight (line factor, ≤ 1), alpha}]. light: a direction in view space (from the upper left of
   * the viewer). reveal(x, y, layer) → 0..1 (optional): a sample is drawn when it is above 0.5,
   * the fill where the 'fill' layer is. paper: false leaves the canvas transparent under the fill.
   */
  render({ parts, light = [-0.3, 0.9, 0.3], reveal = null, paper = true, under = null }) {
    const { W, H, zb, tb } = this;
    zb.fill(0); tb.fill(0);
    const L = v3.norm(light);
    this._use = new Map();
    const P = this.prepared = [];
    parts.forEach((part, pi) => { if (part && part.mesh && (part.alpha ?? 1) > 0.001) P.push(this._prepare(part, pi, L)); });
    for (const q of P) this._raster(q);
    this._fill(P, reveal);
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    if (paper) { g.fillStyle = this.paper; g.fillRect(0, 0, W, H); } else g.clearRect(0, 0, W, H);
    if (under) under(g);
    g.drawImage(this.fillC, 0, 0);
    const runs = this._lines(P, reveal);
    this._stroke(runs);
    return runs;
  }

  // ------------------------------------------------------------ per part

  _prepare(part, pi, L) {
    const mesh = part.mesh, C = this.cam, nv = mesh.pos.length / 3, nt = mesh.tri.length / 3;
    // buffers per mesh, one set for each time the mesh is drawn in this frame (four dowels)
    const use = this._use.get(mesh) || 0, list = this.scratch.get(mesh) || [];
    this._use.set(mesh, use + 1); this.scratch.set(mesh, list);
    let s = list[use];
    if (!s) s = list[use] = { vx: new Float32Array(nv), vy: new Float32Array(nv), vz: new Float32Array(nv), sx: new Float32Array(nv), sy: new Float32Array(nv), k: new Float32Array(nv), lv: new Float32Array(nv), front: new Uint8Array(nt), tone: new Uint8Array(nt) };
    const MV = M.mul(C.V, part.m), pos = mesh.pos;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const X = MV[0] * x + MV[4] * y + MV[8] * z + MV[12], Y = MV[1] * x + MV[5] * y + MV[9] * z + MV[13], Z = MV[2] * x + MV[6] * y + MV[10] * z + MV[14];
      s.vx[i] = X; s.vy[i] = Y; s.vz[i] = Z;
      let sx, sy, k;
      if (C.persp) { const iz = 1 / Math.max(1e-4, -Z); sx = C.cx + C.f * X * iz; sy = C.cy - C.f * Y * iz; k = iz; }
      else { sx = C.cx + C.f * X; sy = C.cy - C.f * Y; k = KO + Z; }
      s.sx[i] = sx; s.sy[i] = sy; s.k[i] = k;
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    }
    // facing and tone per triangle (light in view space); round parts get the light per vertex
    const fn = mesh.fn, tri = mesh.tri, flag = mesh.flag;
    const toneOn = part.tones !== false, cel = !!part.cel && toneOn;
    if (cel) {
      const vn = mesh.vn;
      for (let i = 0; i < nv; i++) {
        const nx = vn[i * 3], ny = vn[i * 3 + 1], nz = vn[i * 3 + 2];
        s.lv[i] = (MV[0] * nx + MV[4] * ny + MV[8] * nz) * L[0] + (MV[1] * nx + MV[5] * ny + MV[9] * nz) * L[1] + (MV[2] * nx + MV[6] * ny + MV[10] * nz) * L[2];
      }
    }
    for (let t = 0; t < nt; t++) {
      const nx = fn[t * 3], ny = fn[t * 3 + 1], nz = fn[t * 3 + 2];
      const X = MV[0] * nx + MV[4] * ny + MV[8] * nz, Y = MV[1] * nx + MV[5] * ny + MV[9] * nz, Z = MV[2] * nx + MV[6] * ny + MV[10] * nz;
      const a = tri[t * 3];
      s.front[t] = C.persp ? (X * s.vx[a] + Y * s.vy[a] + Z * s.vz[a] < 0 ? 1 : 0) : (Z > 0 ? 1 : 0);
      let tn = 0;
      if (toneOn) {
        const d = X * L[0] + Y * L[1] + Z * L[2];
        if (!(flag[t] & 1)) tn = d > 0.5 ? 0 : d > -0.15 ? 1 : 2;
        else if (cel) tn = 3;
      }
      s.tone[t] = tn;
    }
    return { part, pi, mesh, s, MV, cel, box: [Math.max(0, Math.floor(x0) - 1), Math.max(0, Math.floor(y0) - 1), Math.min(this.W - 1, Math.ceil(x1) + 1), Math.min(this.H - 1, Math.ceil(y1) + 1)] };
  }

  // ------------------------------------------------------------ depth pass

  _raster(q) {
    if (q.box[0] > q.box[2] || q.box[1] > q.box[3]) return;
    const { W, zb, tb, lb } = this, { s, mesh, pi } = q, tri = mesh.tri, nt = tri.length / 3;
    const base = pi * TRI + 1;
    for (let t = 0; t < nt; t++) {
      if (s.front[t] !== 1) continue;
      const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
      const ax = s.sx[a], ay = s.sy[a], bx = s.sx[b], by = s.sy[b], cx = s.sx[c], cy = s.sy[c];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(q.box[0], Math.floor(Math.min(ax, bx, cx))), maxX = Math.min(q.box[2], Math.ceil(Math.max(ax, bx, cx)));
      const minY = Math.max(q.box[1], Math.floor(Math.min(ay, by, cy))), maxY = Math.min(q.box[3], Math.ceil(Math.max(ay, by, cy)));
      if (minX > maxX || minY > maxY) continue;
      const ia = 1 / area;
      const A0 = (by - cy) * ia, B0 = (cx - bx) * ia, C0 = ((cy - by) * bx - (cx - bx) * by) * ia;
      const A1 = (cy - ay) * ia, B1 = (ax - cx) * ia, C1 = ((ay - cy) * cx - (ax - cx) * cy) * ia;
      const ka = s.k[a], kb = s.k[b], kc = s.k[c];
      const Ak = A0 * ka + A1 * kb - (A0 + A1) * kc, Bk = B0 * ka + B1 * kb - (B0 + B1) * kc, Ck = C0 * ka + C1 * kb + (1 - C0 - C1) * kc;
      const tag = base + t, E = -2e-5, round = s.tone[t] === 3;
      const la = round ? s.lv[a] : 0, lB = round ? s.lv[b] : 0, lc = round ? s.lv[c] : 0;
      for (let y = minY; y <= maxY; y++) {
        const py = y + 0.5, row = y * W;
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const w0 = A0 * px + B0 * py + C0; if (w0 < E) continue;
          const w1 = A1 * px + B1 * py + C1; if (w1 < E || 1 - w0 - w1 < E) continue;
          const k = Ak * px + Bk * py + Ck, i = row + x;
          if (k > zb[i]) { zb[i] = k; tb[i] = tag; if (round) lb[i] = w0 * la + w1 * lB + (1 - w0 - w1) * lc; }
        }
      }
    }
  }

  // ------------------------------------------------------------ fill

  _fill(P, reveal) {
    const { W, H, tb, img } = this, data = img.data;
    const byPi = new Map();
    for (const q of P) {
      const p = q.part, fills = Array.isArray(p.fill) ? p.fill : [p.fill || '#ffffff'];
      const mats = fills.map(f => (p.tones === false ? [f, f, f] : tonesOf(f, this.ink, p.toneSteps)).map(hexRGB));
      if (p.values) mats[0] = p.values.map(hexRGB);
      byPi.set(q.pi, { q, a: p.alpha ?? 1, mats });
    }
    data.fill(0);
    const fr = reveal ? (x, y) => reveal(x, y, 'fill') : null;
    let last = null, lastPi = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, t = tb[i];
        if (t === 0) continue;
        const pi = Math.floor((t - 1) / TRI), tri = (t - 1) % TRI;
        if (pi !== lastPi) { last = byPi.get(pi); lastPi = pi; }
        const S = last; if (!S) continue;
        let tn = S.q.s.tone[tri];
        if (tn === 3) tn = this.lb[i] > -0.12 ? 0 : 1;
        const m = S.q.mesh.mat[tri], c = (S.mats[m] || S.mats[0])[tn];
        let a = S.a;
        if (fr) { a *= clamp(fr(x, y)); if (a <= 0) continue; }
        const o = i * 4;
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = a * 255;
      }
    }
    this.fillG.putImageData(img, 0, 0);
  }

  // ------------------------------------------------------------ lines

  _vis(x, y, z, tagA, tagB, part, tol) {
    // returns 0 hidden, 1 seen, 2 seen against paper
    const { W, H, zb, tb } = this, C = this.cam;
    const ix = Math.floor(x), iy = Math.floor(y);
    let seen = 0, paper = false;
    for (let dy = -1; dy <= 1; dy++) {
      const Y = iy + dy; if (Y < 0 || Y >= H) { paper = true; continue; }
      for (let dx = -1; dx <= 1; dx++) {
        const X = ix + dx; if (X < 0 || X >= W) { paper = true; continue; }
        const i = Y * W + X, t = tb[i];
        if (t === 0) { paper = true; seen = 1; continue; }
        if (t === tagA || t === tagB) { seen = 1; continue; }
        const zp = C.persp ? 1 / zb[i] : KO - zb[i];
        if (part >= 0 && Math.floor((t - 1) / TRI) === part && Math.abs(zp - z) < tol * 3) { seen = 1; continue; }
        if (zp > z + tol) seen = 1;
      }
    }
    return seen ? (paper ? 2 : 1) : 0;
  }

  /**
   * Samples a screen segment and adds its seen runs to `out[layer]`. Gaps of up to three samples
   * inside a seen run are bridged and seen slivers of four samples or fewer dropped, so an edge
   * that grazes a surface does not break into dashes.
   */
  _seg(out, ax, ay, ak, bx, by, bk, tagA, tagB, layer, part, reveal, w) {
    const C = this.cam, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < 0.25) return;
    const n = Math.max(1, Math.ceil(len / 1.25));
    const tol = C.persp ? this.dist * 0.0025 : 2.5 / C.f;
    const V = this._V && this._V.length > n ? this._V : (this._V = new Int8Array(Math.max(n + 1, 4096)));
    for (let i = 0; i <= n; i++) {
      const s = i / n, x = ax + dx * s, y = ay + dy * s;
      const k = ak + (bk - ak) * s;
      const z = C.persp ? 1 / k : KO - k;
      let v = this._vis(x, y, z, tagA, tagB, part, tol);
      if (v && reveal && reveal(x, y, layer) < 0.5) v = -1;
      V[i] = v;
    }
    if (n >= 4) {
      for (let i = 1; i < n; i++) {
        if (V[i] !== 0 || V[i - 1] <= 0) continue;
        let j = i; while (j <= n && V[j] === 0 && j - i < 4) j++;
        if (j <= n && j - i <= 3 && V[j] > 0) for (let k = i; k < j; k++) V[k] = V[i - 1];
      }
      for (let i = 0; i <= n; i++) {
        if (V[i] <= 0) continue;
        let j = i; while (j <= n && V[j] > 0) j++;
        if (j - i <= 4 && i > 0 && j <= n && V[i - 1] === 0 && V[j] === 0) for (let k = i; k < j; k++) V[k] = 0;
        i = j;
      }
    }
    let runStart = -1, runOuter = false;
    const flush = (i0, i1, outer) => {
      const s0 = i0 / n, s1 = i1 / n;
      const Lr = outer && layer === 'sil' ? 'outer' : layer;
      (out[Lr] ||= []).push(ax + dx * s0, ay + dy * s0, ax + dx * s1, ay + dy * s1, w);
    };
    for (let i = 0; i <= n; i++) {
      const v = V[i];
      if (v > 0) {
        if (runStart < 0) { runStart = i; runOuter = v === 2; }
        else if ((v === 2) !== runOuter && layer === 'sil') { flush(runStart, i, runOuter); runStart = i; runOuter = v === 2; }
      } else if (runStart >= 0) { flush(runStart, Math.max(runStart, i - 0.5), runOuter); runStart = -1; }
    }
    if (runStart >= 0 && runStart < n) flush(runStart, n, runOuter);
  }

  _lines(P, reveal) {
    const out = {};
    for (const q of P) {
      const { s, mesh, pi, part } = q;
      const w = (part.weight ?? 1) * (part.alpha ?? 1);
      const base = pi * TRI + 1;
      const E = mesh.edge, K = mesh.kind, WC = mesh.wcls, ne = K.length;
      const layerOfCrease = c => (c === 0 ? 'crease' : c === 1 ? 'detail' : 'fine');
      for (let e = 0; e < ne; e++) {
        const a = E[e * 4], b = E[e * 4 + 1], t0 = E[e * 4 + 2], t1 = E[e * 4 + 3];
        const f0 = s.front[t0], f1 = t1 >= 0 ? s.front[t1] : 0;
        let layer;
        if (K[e] === 2 || f0 !== f1) layer = 'sil';
        else if (K[e] === 1 && f0) layer = layerOfCrease(WC[e]);
        else continue;
        this._seg(out, s.sx[a], s.sy[a], s.k[a], s.sx[b], s.sy[b], s.k[b], base + t0, t1 >= 0 ? base + t1 : base + t0, layer, -1, reveal, w);
      }
      if (mesh.marks.length && part.marks !== false) this._marks(out, q, reveal, w);
    }
    return out;
  }

  /** Lines marked on a part's surface, seen where the part is. */
  _marks(out, q, reveal, w) {
    const { MV, pi } = q, C = this.cam;
    const proj = P => C.persp ? [C.cx + C.f * P[0] / -P[2], C.cy - C.f * P[1] / -P[2], 1 / -P[2]] : [C.cx + C.f * P[0], C.cy - C.f * P[1], KO + P[2]];
    for (const mk of q.mesh.marks) {
      const V = mk.pts.map(p => proj(M.point(MV, p)));
      const layer = mk.cls === 0 ? 'crease' : mk.cls === 1 ? 'detail' : 'fine';
      for (let i = 0; i + 1 < V.length; i++) {
        const A = V[i], B = V[i + 1];
        this._seg(out, A[0], A[1], A[2], B[0], B[1], B[2], 0, 0, layer, pi, reveal, w);
      }
    }
  }

  // ------------------------------------------------------------ stroking

  _stroke(runs) {
    const g = this.g, px = this.px;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = this.ink; g.globalAlpha = 1;
    for (const layer of ['fine', 'detail', 'crease', 'sil', 'outer']) {
      const r = runs[layer]; if (!r) continue;
      // group by weight factor so each group is one path
      const groups = new Map();
      for (let i = 0; i < r.length; i += 5) {
        const k = Math.round(r[i + 4] * 20);
        let p = groups.get(k); if (!p) { p = new Path2D(); groups.set(k, p); }
        p.moveTo(r[i], r[i + 1]); p.lineTo(r[i + 2], r[i + 3]);
      }
      for (const [k, p] of groups) {
        if (k <= 0) continue;
        const f = k / 20;
        g.lineWidth = WEIGHT[layer] * px * Math.min(1, Math.max(0.3, f));
        g.globalAlpha = Math.min(1, f);
        g.stroke(p);
      }
    }
    g.globalAlpha = 1;
  }
}
