/**
 * cutaway draft: a line renderer for technical illustration. It draws closed solids (solid.js) as
 * a draughtsman would: outlines, creases and silhouettes found from the geometry, hidden lines
 * removed, a section that cuts the object open with its cut faces hatched at 45°, shade lines on
 * turned surfaces, all in vector line weights that mean something.
 *
 * How it works, every frame:
 *  1. A software depth pass at the frame's full size writes, per pixel, the nearest surface's
 *     depth and a tag (which part, which triangle). The section is a region R (the meet of one or
 *     two half-spaces, e.g. a quarter wedge); whatever lies in R is left out. Where the inside of a
 *     cut shell shows through, the pixel becomes the shell's cut face, at the exact depth where the
 *     view ray leaves R.
 *  2. The fill: paper for faces (flat faces turned from the light get one of two tones), the
 *     cut faces hatched at 45° in screen space, anchored to the part so hatching travels with it.
 *  3. The lines: each part's creases, its silhouettes against the light of this frame, the edges
 *     of its cut faces and the shade lines of its turned surfaces are sampled along their length
 *     against the depth pass (a sample is seen when a pixel next to it belongs to the edge's own
 *     faces, or lies behind it) and stroked in their weight: the outer contour heaviest, outlines
 *     and cut edges heavy, creases medium, details and shade lines fine.
 *
 * Everything is a pure function of the frame's state; nothing is kept between frames but buffers.
 */
import { M, v3, clamp } from './m.js';

const KO = 1e5;          // depth key offset for orthographic views
const TRI = 262144;      // triangles per part in a tag

/** Line widths in px at 1080p. */
export const WEIGHT = { outer: 3.1, sil: 2.25, cut: 2.25, crease: 1.4, detail: 1.05, fine: 0.8, shade: 0.72, hidden: 0.95, centre: 0.8, thin: 1.1 };

const hexRGB = h => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixHex = (a, b, t) => { const A = hexRGB(a), B = hexRGB(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

export class Draft {
  constructor(canvas, W, H, { paper = '#f7f6f2', ink = '#16171a', tone = ['#f7f6f2', '#ebeae4', '#dcdbd3'] } = {}) {
    this.W = W; this.H = H; this.n = W * H;
    this.px = Math.min(W, H) / 1080;
    canvas.width = W; canvas.height = H;
    this.canvas = canvas; this.g = canvas.getContext('2d');
    this.zb = new Float32Array(this.n); this.tb = new Int32Array(this.n); this.fz = new Float32Array(this.n);
    this.fillC = new OffscreenCanvas(W, H); this.fillG = this.fillC.getContext('2d');
    this.img = this.fillG.createImageData(W, H);
    this.paper = paper; this.ink = ink; this.tone = tone;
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
    return t === 0 ? -1 : t < 0 ? -t - 1 : Math.floor((t - 1) / TRI);
  }

  // ------------------------------------------------------------ the frame

  /**
   * Renders one frame. parts: [{mesh (Solid.build()), m (world matrix), cut (true: the section
   * cuts it), fill, tone, cap: {fill, hatch (deg, 0 = none), gap, ink, cross}, weight, alpha,
   * shade (true: shade lines), hidden (true: hidden edges dashed)}]. cut: {planes: [[nx, ny, nz,
   * c], ...]}, the region n·p > c of every plane is taken away. light: a world direction.
   * reveal(x, y, layer) → 0..1 (optional): a sample is drawn when it is above 0.5, the fill where
   * the 'fill' layer is.
   */
  render({ parts, cut = null, light = [-0.55, 0.62, 0.56], worldLight = false, reveal = null, paper = true, extra = null }) {
    const { W, H, zb, tb } = this, C = this.cam;
    zb.fill(0); tb.fill(0);
    // the light comes from the upper left of the viewer, as in an illustrator's drawing
    const L = v3.norm(worldLight ? M.dir(C.V, light) : light);
    const R3 = [C.V[0], C.V[1], C.V[2], C.V[4], C.V[5], C.V[6], C.V[8], C.V[9], C.V[10]];
    const planes = (cut?.planes || []).map(([nx, ny, nz, c]) => {
      const n = [R3[0] * nx + R3[3] * ny + R3[6] * nz, R3[1] * nx + R3[4] * ny + R3[7] * nz, R3[2] * nx + R3[5] * ny + R3[8] * nz];
      return [n[0], n[1], n[2], c + n[0] * C.V[12] + n[1] * C.V[13] + n[2] * C.V[14]];
    });
    this.planes = planes;
    const P = this.prepared = [];
    parts.forEach((part, pi) => { if (part && part.mesh && (part.alpha ?? 1) > 0.001) P.push(this._prepare(part, pi, planes, L)); });
    for (const q of P) this._raster(q, planes);
    // fill
    this._fill(P, reveal);
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (paper) { g.globalAlpha = 1; g.fillStyle = this.paper; g.fillRect(0, 0, W, H); }
    if (extra?.under) extra.under(g);
    g.drawImage(this.fillC, 0, 0);
    // lines
    const runs = this._lines(P, planes, L, reveal);
    this._stroke(runs);
    return runs;
  }

  // ------------------------------------------------------------ per part

  _prepare(part, pi, planes, L) {
    const mesh = part.mesh, C = this.cam, nv = mesh.pos.length / 3, nt = mesh.tri.length / 3;
    let s = this.scratch.get(mesh);
    if (!s || s.n < nv) {
      s = { n: nv, vx: new Float32Array(nv), vy: new Float32Array(nv), vz: new Float32Array(nv), sx: new Float32Array(nv), sy: new Float32Array(nv), k: new Float32Array(nv), d: [0, 1, 2].map(() => new Float32Array(nv)), front: new Uint8Array(nt), tone: new Uint8Array(nt) };
      this.scratch.set(mesh, s);
    }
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
      for (let j = 0; j < planes.length; j++) s.d[j][i] = planes[j][0] * X + planes[j][1] * Y + planes[j][2] * Z - planes[j][3];
    }
    // does the section reach it at all?
    let cutHere = !!part.cut && planes.length > 0, gone = false;
    if (cutHere) {
      let anyIn = false, allIn = true;
      for (let i = 0; i < nv; i++) {
        let inside = true;
        for (let j = 0; j < planes.length; j++) if (s.d[j][i] <= 0) { inside = false; break; }
        if (inside) anyIn = true; else allIn = false;
      }
      if (!anyIn) cutHere = false;
      else if (allIn) gone = true;
    }
    // facing and flat tone per triangle (light in view space)
    const fn = mesh.fn, tri = mesh.tri, flag = mesh.flag;
    const toneOn = part.tone !== false;
    for (let t = 0; t < nt; t++) {
      const nx = fn[t * 3], ny = fn[t * 3 + 1], nz = fn[t * 3 + 2];
      const X = MV[0] * nx + MV[4] * ny + MV[8] * nz, Y = MV[1] * nx + MV[5] * ny + MV[9] * nz, Z = MV[2] * nx + MV[6] * ny + MV[10] * nz;
      const a = tri[t * 3];
      s.front[t] = C.persp ? (X * s.vx[a] + Y * s.vy[a] + Z * s.vz[a] < 0 ? 1 : 0) : (Z > 0 ? 1 : 0);
      let tn = 0;
      if (toneOn && !(flag[t] & 1)) { const d = X * L[0] + Y * L[1] + Z * L[2]; tn = d > 0.35 ? 0 : d > -0.25 ? 1 : 2; }
      s.tone[t] = tn;
    }
    const origin = M.point(MV, [0, 0, 0]);
    const o = C.persp ? [C.cx + C.f * origin[0] / -origin[2], C.cy - C.f * origin[1] / -origin[2]] : [C.cx + C.f * origin[0], C.cy - C.f * origin[1]];
    return { part, pi, mesh, s, MV, cutHere, gone, box: [Math.max(0, Math.floor(x0) - 1), Math.max(0, Math.floor(y0) - 1), Math.min(this.W - 1, Math.ceil(x1) + 1), Math.min(this.H - 1, Math.ceil(y1) + 1)], origin: o };
  }

  // ------------------------------------------------------------ depth pass

  _raster(q, planes) {
    if (q.gone || q.box[0] > q.box[2] || q.box[1] > q.box[3]) return;
    const { W, zb, tb, fz } = this, C = this.cam, { s, mesh, pi, cutHere } = q, tri = mesh.tri, nt = tri.length / 3;
    const np = cutHere ? planes.length : 0;
    const [bx0, by0, bx1, by1] = q.box;
    if (cutHere) for (let y = by0; y <= by1; y++) fz.fill(0, y * W + bx0, y * W + bx1 + 1);
    const base = pi * TRI + 1, capTag = -(pi + 1);
    const PA = [0, 0, 0], PB = [0, 0, 0], PC = [0, 0, 0], CP = planes.slice(0, np);
    for (let pass = 0; pass < (cutHere ? 2 : 1); pass++) {
      for (let t = 0; t < nt; t++) {
        const front = s.front[t] === 1;
        if (pass === 0 ? !front : front) continue;
        const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
        const ax = s.sx[a], ay = s.sy[a], bx = s.sx[b], by = s.sy[b], cx = s.sx[c], cy = s.sy[c];
        const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (Math.abs(area) < 1e-9) continue;
        let minX = Math.max(q.box[0], Math.floor(Math.min(ax, bx, cx))), maxX = Math.min(q.box[2], Math.ceil(Math.max(ax, bx, cx)));
        let minY = Math.max(q.box[1], Math.floor(Math.min(ay, by, cy))), maxY = Math.min(q.box[3], Math.ceil(Math.max(ay, by, cy)));
        if (minX > maxX || minY > maxY) continue;
        const ia = 1 / area;
        const A0 = (by - cy) * ia, B0 = (cx - bx) * ia, C0 = ((cy - by) * bx - (cx - bx) * by) * ia;
        const A1 = (cy - ay) * ia, B1 = (ax - cx) * ia, C1 = ((ay - cy) * cx - (ax - cx) * cy) * ia;
        const ka = s.k[a], kb = s.k[b], kc = s.k[c];
        const Ak = A0 * ka + A1 * kb - (A0 + A1) * kc, Bk = B0 * ka + B1 * kb - (B0 + B1) * kc, Ck = C0 * ka + C1 * kb + (1 - C0 - C1) * kc;
        if (np) {
          // R is convex: a triangle with its three corners inside it is gone
          let all = true;
          for (const v of [a, b, c]) { for (let j = 0; j < np; j++) if (s.d[j][v] <= 0) { all = false; break; } if (!all) break; }
          if (all) continue;
          const f = C.persp;
          for (let j = 0; j < np; j++) {
            const d = s.d[j], qa = f ? d[a] * ka : d[a], qb = f ? d[b] * kb : d[b], qc = f ? d[c] * kc : d[c];
            PA[j] = A0 * qa + A1 * qb - (A0 + A1) * qc; PB[j] = B0 * qa + B1 * qb - (B0 + B1) * qc; PC[j] = C0 * qa + C1 * qb + (1 - C0 - C1) * qc;
          }
        }
        const tag = base + t, E = -2e-5;
        for (let y = minY; y <= maxY; y++) {
          const py = y + 0.5, row = y * W;
          for (let x = minX; x <= maxX; x++) {
            const px = x + 0.5;
            const w0 = A0 * px + B0 * py + C0; if (w0 < E) continue;
            const w1 = A1 * px + B1 * py + C1; if (w1 < E || 1 - w0 - w1 < E) continue;
            const k = Ak * px + Bk * py + Ck;
            if (np) {
              let inside = true;
              for (let j = 0; j < np; j++) { let d = PA[j] * px + PB[j] * py + PC[j]; if (C.persp) d /= k; if (d <= 0) { inside = false; break; } }
              if (inside) continue;
            }
            const i = row + x;
            if (pass === 0) {
              if (cutHere && k > fz[i]) fz[i] = k;
              if (k > zb[i]) { zb[i] = k; tb[i] = tag; }
            } else {
              // the inside of a cut shell: the cut face, where the ray leaves R
              if (fz[i] > k) continue;
              const kc2 = this._capKey(px, py, CP);
              if (kc2 <= k || kc2 <= 0) continue;
              if (kc2 > zb[i]) { zb[i] = kc2; tb[i] = capTag; }
            }
          }
        }
      }
    }
  }

  /** The depth key where the view ray through (px, py) leaves R; 0 when it does not. */
  _capKey(px, py, planes) {
    const C = this.cam;
    let ox = 0, oy = 0, dx, dy;
    if (C.persp) { dx = (px - C.cx) / C.f; dy = -(py - C.cy) / C.f; }
    else { ox = (px - C.cx) / C.f; oy = -(py - C.cy) / C.f; dx = 0; dy = 0; }
    let lo = -Infinity, hi = Infinity;
    for (const p of planes) {
      const nd = p[0] * dx + p[1] * dy - p[2], no = p[0] * ox + p[1] * oy, r = p[3] - no;
      if (nd > 1e-12) lo = Math.max(lo, r / nd);
      else if (nd < -1e-12) hi = Math.min(hi, r / nd);
      else if (r >= 0) return 0;
    }
    if (!(hi < Infinity) || hi <= lo || hi <= 0) return 0;
    return C.persp ? 1 / hi : KO - hi;
  }

  // ------------------------------------------------------------ fill

  _fill(P, reveal) {
    const { W, H, tb, img } = this, data = img.data;
    const byPi = new Map();
    for (const q of P) {
      const p = q.part, a = p.alpha ?? 1;
      const face = hexRGB(p.fill || this.paper);
      const tones = (p.tones || this.tone).map((t, i) => i === 0 ? face : (p.fill ? hexRGB(mixHex(p.fill, '#000000', i * 0.07)) : hexRGB(t)));
      const cap = p.cap || {};
      const capFill = hexRGB(cap.fill || p.capFill || (p.fill || this.paper));
      const hatchInk = hexRGB(cap.ink || this.ink);
      const ang = ((cap.hatch ?? 45) * Math.PI) / 180;
      byPi.set(q.pi, {
        q, a, tones, capFill, hatchInk, hatch: cap.hatch !== 0, cos: Math.cos(ang), sin: Math.sin(ang),
        gap: (cap.gap || 7.5) * this.px, hw: ((cap.width || 0.95) * this.px) / 2, cross: !!cap.cross, ox: q.origin[0], oy: q.origin[1],
      });
    }
    data.fill(0);
    const fr = reveal ? (x, y) => reveal(x, y, 'fill') : null;
    let last = null, lastTag = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, t = tb[i];
        if (t === 0) continue;
        let pi, cap = false, tri = 0;
        if (t < 0) { pi = -t - 1; cap = true; } else { pi = Math.floor((t - 1) / TRI); tri = (t - 1) % TRI; }
        if (t !== lastTag) { last = byPi.get(pi); lastTag = t; }
        const S = last; if (!S) continue;
        let r, g, b;
        if (!cap) { const c = S.tones[S.q.s.tone[tri]]; r = c[0]; g = c[1]; b = c[2]; }
        else {
          r = S.capFill[0]; g = S.capFill[1]; b = S.capFill[2];
          if (S.hatch) {
            const px = x + 0.5 - S.ox, py = y + 0.5 - S.oy;
            let u = px * S.cos + py * S.sin, d = Math.abs(u - S.gap * Math.round(u / S.gap));
            let cov = clamp(S.hw + 0.5 - d);
            if (S.cross) { u = -px * S.sin + py * S.cos; d = Math.abs(u - S.gap * Math.round(u / S.gap)); cov = Math.max(cov, clamp(S.hw + 0.5 - d)); }
            if (cov > 0) { r += (S.hatchInk[0] - r) * cov; g += (S.hatchInk[1] - g) * cov; b += (S.hatchInk[2] - b) * cov; }
          }
        }
        let a = S.a;
        if (fr) { a *= clamp(fr(x, y)); if (a <= 0) continue; }
        const o = i * 4;
        data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a * 255;
      }
    }
    this.fillG.putImageData(img, 0, 0);
  }

  // ------------------------------------------------------------ lines

  _vis(x, y, z, tagA, tagB, part, rel) {
    // returns 0 hidden, 1 seen, 2 seen against paper
    const { W, H, zb, tb } = this, C = this.cam;
    const ix = Math.floor(x), iy = Math.floor(y);
    let seen = 0, paper = false;
    const tol = rel;
    for (let dy = -1; dy <= 1; dy++) {
      const Y = iy + dy; if (Y < 0 || Y >= H) { paper = true; continue; }
      for (let dx = -1; dx <= 1; dx++) {
        const X = ix + dx; if (X < 0 || X >= W) { paper = true; continue; }
        const i = Y * W + X, t = tb[i];
        if (t === 0) { paper = true; seen = 1; continue; }
        if (t === tagA || t === tagB) { seen = 1; continue; }
        if (part >= 0) {
          // shade lines and fold lines: any pixel of the part at the same depth
          const p = t < 0 ? -t - 1 : Math.floor((t - 1) / TRI);
          if (p === part) { const zp = C.persp ? 1 / zb[i] : KO - zb[i]; if (Math.abs(zp - z) < tol * 3) { seen = 1; continue; } }
        }
        const zp = C.persp ? 1 / zb[i] : KO - zb[i];
        if (zp > z + tol) seen = 1;
      }
    }
    return seen ? (paper ? 2 : 1) : 0;
  }

  /**
   * Samples a screen segment and adds its seen runs to `out[layer]`. Gaps of a sample or two
   * inside a seen run are bridged and seen slivers of under four pixels dropped, so an edge that
   * grazes a surface does not break into dashes.
   */
  _seg(out, ax, ay, ak, bx, by, bk, tagA, tagB, layer, part, reveal, w, hiddenOut) {
    const C = this.cam, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < 0.25) return;
    const n = Math.max(1, Math.ceil(len / 1.25));
    const tol = this.dist * 0.0025;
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
      // bridge hidden gaps of one or two samples between seen samples
      for (let i = 1; i < n; i++) {
        if (V[i] !== 0 || V[i - 1] <= 0) continue;
        let j = i; while (j <= n && V[j] === 0 && j - i < 3) j++;
        if (j <= n && j - i <= 2 && V[j] > 0) for (let k = i; k < j; k++) V[k] = V[i - 1];
      }
      // drop seen slivers of three samples or fewer that touch hidden samples on both sides
      for (let i = 0; i <= n; i++) {
        if (V[i] <= 0) continue;
        let j = i; while (j <= n && V[j] > 0) j++;
        if (j - i <= 3 && i > 0 && j <= n && V[i - 1] === 0 && V[j] === 0) for (let k = i; k < j; k++) V[k] = 0;
        i = j;
      }
    }
    let runStart = -1, runOuter = false, hidStart = -1;
    const flush = (i0, i1, outer) => {
      const s0 = i0 / n, s1 = i1 / n;
      const L = outer && layer === 'sil' ? 'outer' : layer;
      (out[L] ||= []).push(ax + dx * s0, ay + dy * s0, ax + dx * s1, ay + dy * s1, w);
    };
    for (let i = 0; i <= n; i++) {
      const v = V[i];
      if (v > 0) {
        if (runStart < 0) { runStart = i; runOuter = v === 2; }
        else if ((v === 2) !== runOuter && layer === 'sil') { flush(runStart, i, runOuter); runStart = i; runOuter = v === 2; }
        if (hidStart >= 0) { (hiddenOut.hidden ||= []).push(ax + dx * hidStart / n, ay + dy * hidStart / n, ax + dx * i / n, ay + dy * i / n, w); hidStart = -1; }
      } else {
        if (runStart >= 0) { flush(runStart, Math.max(runStart, i - 0.5), runOuter); runStart = -1; }
        if (v === 0 && hiddenOut && hidStart < 0) hidStart = i;
        if (v !== 0 && hidStart >= 0) { (hiddenOut.hidden ||= []).push(ax + dx * hidStart / n, ay + dy * hidStart / n, ax + dx * i / n, ay + dy * i / n, w); hidStart = -1; }
      }
    }
    if (runStart >= 0 && runStart < n) flush(runStart, n, runOuter);
    if (hidStart >= 0 && hidStart < n && hiddenOut) (hiddenOut.hidden ||= []).push(ax + dx * hidStart / n, ay + dy * hidStart / n, bx, by, w);
  }

  _lines(P, planes, L, reveal) {
    const out = {};
    const C = this.cam;
        for (const q of P) {
      if (q.gone) continue;
      const { s, mesh, pi, part, cutHere } = q;
      const w = (part.weight ?? 1) * (part.alpha ?? 1);
      const base = pi * TRI + 1, capTag = -(pi + 1);
      const E = mesh.edge, K = mesh.kind, WC = mesh.wcls, ne = K.length;
      const hid = part.hidden ? out : null;
      const layerOfCrease = c => (c === 0 ? 'crease' : c === 1 ? 'detail' : 'fine');
      for (let e = 0; e < ne; e++) {
        const a = E[e * 4], b = E[e * 4 + 1], t0 = E[e * 4 + 2], t1 = E[e * 4 + 3];
        const f0 = s.front[t0], f1 = t1 >= 0 ? s.front[t1] : 0;
        let layer;
        if (K[e] === 2) layer = 'sil';
        else if (f0 !== f1) layer = 'sil';
        else if (K[e] === 1 && (f0 || hid)) layer = layerOfCrease(WC[e]);
        else continue;
        let s0 = 0, s1 = 1;
        let segs = [[0, 1]];
        if (cutHere) {
          // keep what lies outside R
          let lo = 0, hi = 1, inside = true;
          for (let j = 0; j < planes.length; j++) {
            const da = s.d[j][a], db = s.d[j][b];
            if (da > 0 && db > 0) continue;
            if (da <= 0 && db <= 0) { inside = false; break; }
            const r = da / (da - db);
            if (da > 0) hi = Math.min(hi, r); else lo = Math.max(lo, r);
          }
          if (inside && lo < hi) {
            segs = [];
            if (lo > 1e-6) segs.push([0, lo]);
            if (hi < 1 - 1e-6) segs.push([hi, 1]);
          }
        }
        for ([s0, s1] of segs) {
          const P0 = this._lerpS(s, a, b, s0), P1 = this._lerpS(s, a, b, s1);
          this._seg(out, P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], base + t0, t1 >= 0 ? base + t1 : base + t0, layer, -1, reveal, w, hid && layer !== 'sil' && !f0 ? hid : hid);
        }
      }
      // the edges of the cut faces
      if (cutHere) {
        const tri = mesh.tri, nt = tri.length / 3;
        for (let t = 0; t < nt; t++) {
          const v = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]];
          for (let j = 0; j < planes.length; j++) {
            const d = s.d[j];
            const pts = [];
            for (let k = 0; k < 3; k++) {
              const A = v[k], B = v[(k + 1) % 3], da = d[A], db = d[B];
              if ((da > 0) !== (db > 0)) { const r = da / (da - db); pts.push([A, B, r]); }
            }
            if (pts.length !== 2) continue;
            // clip to the other planes' insides (the boundary of R)
            let r0 = 0, r1 = 1, keep = true;
            for (let m = 0; m < planes.length && keep; m++) {
              if (m === j) continue;
              const o = s.d[m];
              const oa = this._lerpArr(o, pts[0][0], pts[0][1], pts[0][2]), ob = this._lerpArr(o, pts[1][0], pts[1][1], pts[1][2]);
              if (oa <= 0 && ob <= 0) { keep = false; break; }
              if (oa <= 0) r0 = Math.max(r0, oa / (oa - ob)); else if (ob <= 0) r1 = Math.min(r1, oa / (oa - ob));
            }
            if (!keep || r1 <= r0) continue;
            const A = this._lerpS(s, pts[0][0], pts[0][1], pts[0][2]), B = this._lerpS(s, pts[1][0], pts[1][1], pts[1][2]);
            const ax = A[0] + (B[0] - A[0]) * r0, ay = A[1] + (B[1] - A[1]) * r0, ak = A[2] + (B[2] - A[2]) * r0;
            const bx = A[0] + (B[0] - A[0]) * r1, by = A[1] + (B[1] - A[1]) * r1, bk = A[2] + (B[2] - A[2]) * r1;
            this._seg(out, ax, ay, ak, bx, by, bk, base + t, capTag, 'cut', pi, reveal, w, null);
          }
        }
        // the fold where two section planes meet inside the material
        for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) this._fold(out, q, planes, i, j, reveal, w);
      }
      // shade lines on turned surfaces, in the light's frame
      if (part.shade !== false && mesh.lathes.length) this._shade(out, q, planes, L, reveal, w);
      // lines marked on the surface
      if (mesh.marks.length && part.marks !== false) this._marks(out, q, planes, reveal, w);
    }
    return out;
  }

  _lerpS(s, a, b, r) { return [s.sx[a] + (s.sx[b] - s.sx[a]) * r, s.sy[a] + (s.sy[b] - s.sy[a]) * r, s.k[a] + (s.k[b] - s.k[a]) * r]; }
  _lerpArr(d, a, b, r) { return d[a] + (d[b] - d[a]) * r; }

  /** Where the two section planes meet, inside the material: a crease of the cut face. */
  _fold(out, q, planes, i0, i1, reveal, w) {
    const p0 = planes[i0], p1 = planes[i1];
    const n0 = p0.slice(0, 3), n1 = p1.slice(0, 3), D = v3.cross(n0, n1), dl = v3.dot(D, D);
    if (dl < 1e-10) return;
    const d = v3.mul(D, 1 / Math.sqrt(dl));
    // a point on both planes: (c0 (n1 × D) + c1 (D × n0)) / |D|²
    const o = v3.mul(v3.add(v3.mul(v3.cross(n1, D), p0[3]), v3.mul(v3.cross(D, n0), p1[3])), 1 / dl);
    // intersect the line o + t d (view space) with the part's triangles
    const { s, mesh } = q, tri = mesh.tri, nt = tri.length / 3, hits = [];
    for (let t = 0; t < nt; t++) {
      const i0 = tri[t * 3], i1 = tri[t * 3 + 1], i2 = tri[t * 3 + 2];
      const A = [s.vx[i0], s.vy[i0], s.vz[i0]], B = [s.vx[i1], s.vy[i1], s.vz[i1]], Cc = [s.vx[i2], s.vy[i2], s.vz[i2]];
      const e1 = v3.sub(B, A), e2 = v3.sub(Cc, A), pv = v3.cross(d, e2), det = v3.dot(e1, pv);
      if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det, tv = v3.sub(o, A), u = v3.dot(tv, pv) * inv;
      if (u < 0 || u > 1) continue;
      const qv = v3.cross(tv, e1), vv = v3.dot(d, qv) * inv;
      if (vv < 0 || u + vv > 1) continue;
      hits.push(v3.dot(e2, qv) * inv);
    }
    hits.sort((x, y) => x - y);
    // keep what lies inside the other planes
    const others = planes.filter((_, k) => k !== i0 && k !== i1);
    const C = this.cam, pi = q.pi;
    const proj = p => C.persp ? [C.cx + C.f * p[0] / -p[2], C.cy - C.f * p[1] / -p[2], 1 / -p[2]] : [C.cx + C.f * p[0], C.cy - C.f * p[1], KO + p[2]];
    for (let i = 0; i + 1 < hits.length; i += 2) {
      let t0 = hits[i], t1 = hits[i + 1];
      for (const P of others) {
        const da = v3.dot(P, v3.add(o, v3.mul(d, t0))) - P[3], db = v3.dot(P, v3.add(o, v3.mul(d, t1))) - P[3];
        if (da <= 0 && db <= 0) { t1 = t0; break; }
        if (da <= 0) t0 = t0 + (t1 - t0) * (da / (da - db)); else if (db <= 0) t1 = t0 + (t1 - t0) * (da / (da - db));
      }
      if (t1 - t0 < 1e-6) continue;
      const A = proj(v3.add(o, v3.mul(d, t0))), B = proj(v3.add(o, v3.mul(d, t1)));
      this._seg(out, A[0], A[1], A[2], B[0], B[1], B[2], -(pi + 1), -(pi + 1), 'cut', pi, reveal, w, null);
    }
  }

  /** Lines marked on a part's surface, clipped by the section and seen where the part is. */
  _marks(out, q, planes, reveal, w) {
    const { MV, pi } = q, C = this.cam;
    const proj = P => C.persp ? [C.cx + C.f * P[0] / -P[2], C.cy - C.f * P[1] / -P[2], 1 / -P[2]] : [C.cx + C.f * P[0], C.cy - C.f * P[1], KO + P[2]];
    const dd = (p, P) => P[0] * p[0] + P[1] * p[1] + P[2] * p[2] - P[3];
    for (const mk of q.mesh.marks) {
      const V = mk.pts.map(p => M.point(MV, p));
      const layer = mk.cls === 1 ? 'detail' : 'fine';
      for (let i = 0; i + 1 < V.length; i++) {
        const A = V[i], B = V[i + 1];
        let r0 = 0, r1 = 1;
        if (q.cutHere) {
          let lo = 0, hi = 1, inside = true;
          for (const P of planes) {
            const da = dd(A, P), db = dd(B, P);
            if (da > 0 && db > 0) continue;
            if (da <= 0 && db <= 0) { inside = false; break; }
            const r = da / (da - db); if (da > 0) hi = Math.min(hi, r); else lo = Math.max(lo, r);
          }
          if (inside && lo < hi) { if (lo <= 1e-6 && hi >= 1 - 1e-6) continue; if (lo > 1e-6) r1 = lo; else r0 = hi; }
        }
        const PA = proj(v3.mix(A, B, r0)), PB = proj(v3.mix(A, B, r1));
        this._seg(out, PA[0], PA[1], PA[2], PB[0], PB[1], PB[2], 0, 0, layer, pi, reveal, w, null);
      }
    }
  }

  /**
   * Shade lines: meridians of turned surfaces at even steps of angle round the axis, drawn where
   * the surface faces the eye and turns from the light, heavier where it is darker. Even steps in
   * angle crowd together towards the silhouette, as an illustrator's lines do. Lines that would
   * crowd closer than a pixel and a half fade out.
   */
  _shade(out, q, planes, L, reveal, w) {
    const { MV, part, pi } = q, C = this.cam;
    const step = ((part.shadeStep ?? 5) * Math.PI) / 180, b0 = part.shadeFrom ?? 0.12;
    const proj = P => C.persp ? [C.cx + C.f * P[0] / -P[2], C.cy - C.f * P[1] / -P[2], 1 / -P[2]] : [C.cx + C.f * P[0], C.cy - C.f * P[1], KO + P[2]];
    const dd = (p, P) => P[0] * p[0] + P[1] * p[1] + P[2] * p[2] - P[3];
    for (const la of q.mesh.lathes) {
      const LM = M.mul(MV, la.m);
      const ax = v3.norm(M.dir(LM, [0, 1, 0])), o = M.point(LM, [0, 0, 0]);
      const e = C.persp ? v3.norm(v3.mul(o, -1)) : [0, 0, 1];
      let ep = v3.sub(e, v3.mul(ax, v3.dot(e, ax)));
      if (v3.len(ep) < 1e-3) continue; // seen end on
      ep = v3.norm(ep);
      const side = v3.cross(ax, ep);
      const scale = C.persp ? C.f / Math.max(1e-3, -o[2]) : C.f;
      const pr = la.prof, n = pr.length, N = Math.round((2 * Math.PI) / step);
      for (let j = 0; j < N; j++) {
        const ph = (j + 0.5) * step - Math.PI;
        const cph = Math.cos(ph), sph = Math.sin(ph);
        const dir = [ep[0] * cph + side[0] * sph, ep[1] * cph + side[1] * sph, ep[2] * cph + side[2] * sph];
        for (let i = 0; i < n; i++) {
          if (!la.smooth[i]) continue;
          const pa = pr[i], pb = pr[(i + 1) % n];
          if (pa[0] < 1e-6 && pb[0] < 1e-6) continue;
          // the surface's normal in the profile plane: (dy, -dr) for a profile wound outwards
          let nr = pb[1] - pa[1], ny = -(pb[0] - pa[0]);
          const nl = Math.hypot(nr, ny) || 1; nr /= nl; ny /= nl;
          if (la.flip) { nr = -nr; ny = -ny; }
          const nrm = [dir[0] * nr + ax[0] * ny, dir[1] * nr + ax[1] * ny, dir[2] * nr + ax[2] * ny];
          const mid = v3.add(v3.add(o, v3.mul(ax, (pa[1] + pb[1]) / 2)), v3.mul(dir, (pa[0] + pb[0]) / 2));
          const toEye = C.persp ? v3.norm(v3.mul(mid, -1)) : [0, 0, 1];
          const facing = v3.dot(nrm, toEye);
          if (facing <= 0.02) continue;
          const b = v3.dot(nrm, L);
          if (b > b0) continue;
          const dark = clamp((b0 - b) / (b0 + 0.75));
          // crowding: the projected gap to the next line at this radius
          const gap = scale * Math.max(pa[0], pb[0]) * step * Math.abs(v3.dot(v3.cross(ax, dir), toEye));
          const fade = clamp((gap - 1.3) / 1.6);
          if (fade <= 0.02) continue;
          // thin out the half-lit band: every other line there
          if (dark < 0.18 && j % 2) continue;
          const A = v3.add(v3.add(o, v3.mul(ax, pa[1])), v3.mul(dir, pa[0]));
          const B = v3.add(v3.add(o, v3.mul(ax, pb[1])), v3.mul(dir, pb[0]));
          let r0 = 0, r1 = 1;
          if (q.cutHere) {
            let lo = 0, hi = 1, inside = true;
            for (const P of planes) {
              const da = dd(A, P), db = dd(B, P);
              if (da > 0 && db > 0) continue;
              if (da <= 0 && db <= 0) { inside = false; break; }
              const r = da / (da - db); if (da > 0) hi = Math.min(hi, r); else lo = Math.max(lo, r);
            }
            if (inside && lo < hi) { if (lo <= 1e-6 && hi >= 1 - 1e-6) continue; if (lo > 1e-6) r1 = lo; else r0 = hi; }
          }
          const PA = proj(v3.mix(A, B, r0)), PB = proj(v3.mix(A, B, r1));
          this._seg(out, PA[0], PA[1], PA[2], PB[0], PB[1], PB[2], 0, 0, 'shade', pi, reveal, w * (0.45 + 0.55 * dark) * fade, null);
        }
      }
    }
  }

  // ------------------------------------------------------------ stroking

  _stroke(runs) {
    const g = this.g, px = this.px;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = this.ink; g.globalAlpha = 1;
    const order = ['shade', 'fine', 'detail', 'crease', 'cut', 'sil', 'outer'];
    for (const layer of order) {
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
        g.lineWidth = WEIGHT[layer] * px * Math.min(1, Math.max(0.35, f));
        g.globalAlpha = Math.min(1, f);
        g.stroke(p);
      }
    }
    if (runs.hidden) {
      g.setLineDash([5 * px, 3.5 * px]); g.lineCap = 'butt';
      g.lineWidth = WEIGHT.hidden * px; g.globalAlpha = 0.8;
      const p = new Path2D(), r = runs.hidden;
      for (let i = 0; i < r.length; i += 5) { p.moveTo(r[i], r[i + 1]); p.lineTo(r[i + 2], r[i + 3]); }
      g.stroke(p); g.setLineDash([]);
    }
    g.globalAlpha = 1;
  }
}
