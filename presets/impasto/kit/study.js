/**
 * impasto study: how a picture becomes paint. A scene is first designed as a flat, value-planned
 * study (Canvas2D shapes on the plate, each tagged with how it is to be painted), then painted
 * from it the way a painter works alla prima: big brushes block in the masses, smaller ones go
 * back only where the paint still differs from the study (edges, details, turns of form), and
 * the lights go on last, thickest.
 *
 * Every shape has an order (later shapes stand in front). Strokes keep inside their shape on
 * the GPU (the shape map, `E.ids()`): the block-in may run under shapes in front of it (they
 * cover it later, as a painter cuts in), everything after it stays inside its own shape, so
 * silhouettes stay crisp. `spill` lets a shape's strokes cross into the shapes just behind it
 * (a cloud into its sky), which gives lost edges where the painter wants them.
 *
 * Shape options (Study.shape(path, fill, o)):
 * - dir: how strokes run: a number (degrees), 'h', 'v', 'edge' (along the shape's outline),
 *   'contour' (along the study's light and shadow), {around: [x, y]}, {radial: [x, y]} or a
 *   function (x, y) → radians; fallback: degrees where 'edge'/'contour' find nothing; aj:
 *   random turn in radians;
 * - type: BRUSH (default), KNIFE, DAB or SCUMBLE; max / min: the largest and smallest brush in
 *   vmin (half widths); len: stroke length multiplier; bend: random curvature;
 * - thick: paint height multiplier (lights are laid thicker than darks by themselves);
 *   gloss; pick: how much wet colour the brush drags; jit: broken colour (value jitter);
 * - detail: < 1 paints more small strokes, > 1 fewer; lights: 0..1 thick strokes on the
 *   brightest parts; spill; at / dur: a window of its own (seconds after the painting starts);
 * - manual: true makes a shape the painter fills by hand (letters, figures): no automatic strokes.
 *
 * Adapted in part from Lemo-Opuscar (https://github.com/lemomo-ai/lemo-opuscar), file
 * `styles/impasto/demo/engine/plate.js` (MIT License, Copyright (c) 2026 SecondFirst Pty Ltd,
 * trading as LemoLab; see THIRD_PARTY_NOTICES.md): a flat reference drawn twice with Canvas2D,
 * once in colour and once as a map of shape ids, each shape tagged with how it is painted, and
 * painted from it coarse to fine (after Hertzmann), smaller strokes only where the paint still
 * differs from the reference, with box means from integral images. The passes, their timing,
 * the edge cleanup, stroke directions, wet pick-up, lights and the keep-inside rules are
 * written for this preset.
 */
import { Strokes, BRUSH, KNIFE, DAB, SCUMBLE, rng, mixc } from './oil.js';

const DEG = Math.PI / 180;
// smooth 2D value noise in -1..1 (the ragged front of a pass)
const hh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
function wob(x, y) {
  let s = 0, a = 1;
  for (const f of [3, 7]) {
    const X = x * f, Y = y * f, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const v = (hh(ix, iy) * (1 - sx) + hh(ix + 1, iy) * sx) * (1 - sy) + (hh(ix, iy + 1) * (1 - sx) + hh(ix + 1, iy + 1) * sx) * sy;
    s += (v * 2 - 1) * a; a *= 0.5;
  }
  return s / 1.5;
}

export class Study {
  /**
   * The study of the plate area (x, y, w, h) in plate px, drawn at `res` study px per plate px.
   * u: 1 vmin of the frame in px (brush sizes are in vmin).
   */
  constructor({ x = 0, y = 0, w, h, res = 0.5, u = 10.8 }) {
    this.box = [x, y, w, h]; this.res = res; this.u = u;
    this.pw = Math.max(1, Math.ceil(w * res)); this.ph = Math.max(1, Math.ceil(h * res));
    const mk = () => {
      const c = document.createElement('canvas'); c.width = this.pw; c.height = this.ph;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform(res, 0, 0, res, -x * res, -y * res);
      return g;
    };
    this.g = mk(); this.idg = mk();
    this.shapes = [null];
  }
  _style(k) { return `rgb(${k & 255},${(k >> 8) & 255},${(k * 37 + 11) & 255})`; }
  /** A shape: path(g) builds the path in plate px; fill is a CSS colour or g → style. */
  shape(path, fill, o = {}) {
    const k = this.shapes.length;
    this.shapes.push({ dir: 'edge', type: BRUSH, max: 5, min: 0.4, len: 1, thick: 1, gloss: 0.5, pick: 0.45, jit: 0.05, detail: 1, lights: 0, spill: 0, aj: 0.35, bend: 0.25, ...o, k });
    const g = this.g, d = this.idg;
    g.beginPath(); path(g); g.fillStyle = typeof fill === 'function' ? fill(g) : fill; g.fill(o.rule || 'nonzero');
    d.beginPath(); path(d); d.fillStyle = this._style(k); d.fill(o.rule || 'nonzero');
    return k;
  }
  /** Paints colour into the study only (light and shadow inside shapes already there). */
  tint(path, fill, comp = 'source-atop') {
    const g = this.g;
    g.save(); g.globalCompositeOperation = comp;
    g.beginPath(); path(g); g.fillStyle = typeof fill === 'function' ? fill(g) : fill; g.fill();
    g.restore();
  }
}

/** A line shape (a mast, a branch, a wire): path(g) builds it, stroked `width` plate px wide. */
Study.prototype.line = function line(path, style, width, o = {}) {
  const k = this.shapes.length;
  this.shapes.push({ dir: 'edge', type: BRUSH, max: 5, min: 0.4, len: 1, thick: 1, gloss: 0.5, pick: 0.45, jit: 0.05, detail: 1, lights: 0, spill: 0, aj: 0.2, bend: 0.2, ...o, k });
  for (const [g, s] of [[this.g, style], [this.idg, this._style(k)]]) {
    g.save(); g.beginPath(); path(g); g.lineWidth = width; g.lineCap = o.cap || 'round'; g.lineJoin = 'round';
    g.strokeStyle = s; g.stroke(); g.restore();
  }
  return k;
};

/**
 * Paints a study: returns {strokes, ids (canvas for E.ids), box, end} with every stroke timed
 * from `at` over `dur` seconds (the block-in first, then the smaller brushes, the lights last).
 * levels: brush half widths in vmin, coarse to fine; T: how far the paint may differ from the
 * study before a smaller brush goes back (0..255); sweep(x, y) → 0..1 the order across the
 * plate within a pass (default: top left to bottom right); speed: px a second the brush moves.
 */
export function paintStudy(st, { levels = [4.8, 2.6, 1.4, 0.75, 0.42], T = 13, seed = 'study', at = 0, dur = 3, sweep = null, speed = 2600, cover = 1 } = {}) {
  const { pw: W, ph: H, res, u } = st;
  const [bx, by] = st.box;
  const R = rng(seed);
  const shapes = st.shapes, ns = shapes.length;
  // ---- the shape map, cleaned of anti-aliased edge pixels (they take a neighbour's shape)
  const idd = st.idg.getImageData(0, 0, W, H).data;
  const ids = new Int32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = idd[i * 4], g = idd[i * 4 + 1], b = idd[i * 4 + 2], k = r | (g << 8);
    ids[i] = idd[i * 4 + 3] > 250 && k > 0 && k < ns && b === ((k * 37 + 11) & 255) ? k : -1;
  }
  // two rings at most, each read from the one before (an edge pixel, not a gap between shapes)
  const edge = new Uint8Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
    const prev = ids.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (prev[i] >= 0) continue;
      let best = -1;
      if (x > 0 && prev[i - 1] > best) best = prev[i - 1];
      if (x < W - 1 && prev[i + 1] > best) best = prev[i + 1];
      if (y > 0 && prev[i - W] > best) best = prev[i - W];
      if (y < H - 1 && prev[i + W] > best) best = prev[i + W];
      if (best >= 0) { ids[i] = best; edge[i] = 1; }
    }
  }
  for (let i = 0; i < W * H; i++) if (ids[i] < 0) ids[i] = 0;
  const idc = document.createElement('canvas'); idc.width = W; idc.height = H;
  const ig = idc.getContext('2d');
  const im = ig.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { im.data[i * 4] = ids[i] & 255; im.data[i * 4 + 1] = ids[i] >> 8; im.data[i * 4 + 3] = 255; }
  ig.putImageData(im, 0, 0);
  // ---- the study's colours (0..1) and their luminance, with integral images for box means
  const cd = st.g.getImageData(0, 0, W, H).data;
  const ref = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { ref[i * 3] = cd[i * 4] / 255; ref[i * 3 + 1] = cd[i * 4 + 1] / 255; ref[i * 3 + 2] = cd[i * 4 + 2] / 255; }
  const integral = f => {
    const I = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += f(y * W + x); I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    return I;
  };
  const IL = integral(i => ref[i * 3] * 0.3 + ref[i * 3 + 1] * 0.59 + ref[i * 3 + 2] * 0.11);
  const IC = [0, 1, 2].map(c => integral(i => ref[i * 3 + c]));
  const boxOf = (I, x, y, r) => {
    const x0 = Math.max(0, Math.floor(x - r)), y0 = Math.max(0, Math.floor(y - r)), x1 = Math.min(W, Math.ceil(x + r + 1)), y1 = Math.min(H, Math.ceil(y + r + 1));
    const a = Math.max(1, (x1 - x0) * (y1 - y0));
    return (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / a;
  };
  const boxMean = (x, y, r) => boxOf(IL, x, y, r);
  const idAt = (x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= W || y >= H ? -1 : ids[y * W + x]; };
  // mean colour of a shape around a point (study px)
  const gmean = (x, y, r, k) => {
    let s0 = 0, s1 = 0, s2 = 0, n = 0;
    const step = Math.max(1, r / 3);
    for (let yy = -r; yy <= r; yy += step) for (let xx = -r; xx <= r; xx += step) {
      const px = (x + xx) | 0, py = (y + yy) | 0;
      if (idAt(px, py) !== k || edge[py * W + px]) continue;
      const i = (py * W + px) * 3; s0 += ref[i]; s1 += ref[i + 1]; s2 += ref[i + 2]; n++;
    }
    if (!n) {
      // nothing of the shape this close but its edge: the nearest solid pixel of it
      for (let rr = 1; rr < 40; rr++) for (const [dx, dy] of [[rr, 0], [-rr, 0], [0, rr], [0, -rr], [rr, rr], [-rr, -rr], [rr, -rr], [-rr, rr]]) {
        const px = (x + dx) | 0, py = (y + dy) | 0;
        if (idAt(px, py) === k && !edge[py * W + px]) { const i = (py * W + px) * 3; return [ref[i], ref[i + 1], ref[i + 2]]; }
      }
      const px = Math.min(W - 1, Math.max(0, x | 0)), py = Math.min(H - 1, Math.max(0, y | 0)), i = (py * W + px) * 3; return [ref[i], ref[i + 1], ref[i + 2]];
    }
    return [s0 / n, s1 / n, s2 / n];
  };
  // ---- what is painted so far (colour + coverage), to find where smaller brushes must go
  const cur = new Float32Array(W * H * 3), cov = new Uint8Array(W * H), zb = new Int32Array(W * H);
  const raster = (load, cx, cy, len, wid, ang, col, k, strict, spill) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const hx = len / 2, hy = wid / 2, ext = Math.abs(hx * ca) + Math.abs(hy * sa), eyt = Math.abs(hx * sa) + Math.abs(hy * ca);
    const x0 = Math.max(0, Math.floor(cx - ext)), x1 = Math.min(W - 1, Math.ceil(cx + ext));
    const y0 = Math.max(0, Math.floor(cy - eyt)), y1 = Math.min(H - 1, Math.ceil(cy + eyt));
    const a1 = (Math.min(0.92, load * 0.78) - 0.5) * len;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy, a = dx * ca + dy * sa, b = -dx * sa + dy * ca;
      if (a < -hx * 0.9 || a > a1 || Math.abs(b) > hy * 0.82) continue;
      const i = y * W + x, o = ids[i];
      if (o < k - spill || (strict && o > k) || zb[i] > k) continue;
      cur[i * 3] = col[0]; cur[i * 3 + 1] = col[1]; cur[i * 3 + 2] = col[2]; cov[i] = 1; zb[i] = k;
    }
  };
  // ---- direction of a stroke at a point
  const probe = (x, y, r, k) => {
    // the outline: which way the shape's border lies
    let vx = 0, vy = 0, hits = 0;
    for (let a = 0; a < 16; a++) {
      const an = (a / 16) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
      for (const f of [0.6, 1.2, 2]) {
        if (idAt(x + c * r * f, y + s * r * f) !== k) { vx += c / f; vy += s / f; hits++; break; }
      }
    }
    return { vx, vy, hits };
  };
  const angleFor = (p, x, y, r) => {
    const d = p.dir;
    const fb = () => (p.fallback ?? 0) * DEG + (R() - 0.5) * 0.8;
    let a;
    if (typeof d === 'number') a = d * DEG;
    else if (d === 'h') a = 0;
    else if (d === 'v') a = Math.PI / 2;
    else if (typeof d === 'function') a = d(bx + x / res, by + y / res);
    else if (d && d.around) a = Math.atan2(by + y / res - d.around[1], bx + x / res - d.around[0]) + Math.PI / 2;
    else if (d && d.radial) a = Math.atan2(by + y / res - d.radial[1], bx + x / res - d.radial[0]);
    else if (d === 'contour') {
      const s = Math.max(1.5, r * 0.8);
      const gx = boxMean(x + s, y, s) - boxMean(x - s, y, s), gy = boxMean(x, y + s, s) - boxMean(x, y - s, s);
      a = Math.hypot(gx, gy) > 0.012 ? Math.atan2(gy, gx) + Math.PI / 2 : null;
      if (a === null) { const e = probe(x, y, r * 2, p.k); a = e.hits ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : fb(); }
    } else {
      const e = probe(x, y, r * 2.2, p.k);
      a = e.hits && Math.hypot(e.vx, e.vy) > 0.4 ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : fb();
    }
    return a + (R() - 0.5) * p.aj * 2;
  };
  const sw = sweep || ((x, y) => (x / W) * 0.3 + (y / H) * 0.7);   // background to foreground, top down
  // ---- the passes
  const list = []; // {lv, k, x, y, ...}
  const rad = levels.map(l => l * u * res);
  const finest = rad[rad.length - 1];
  const blur = new Float32Array(W * H * 3);
  for (let lv = 0; lv < rad.length; lv++) {
    const r0 = rad[lv];
    const step = Math.max(1.5, r0 * 1.35);
    const cells = [];
    // the study as this brush can see it: blurred to half its width (a big brush paints the
    // mass of a gradient, not its every step)
    const br = Math.max(1, r0 * 0.5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) blur[i + c] = boxOf(IC[c], x, y, br);
    }
    for (let gy = 0; gy < H; gy += step) for (let gx = 0; gx < W; gx += step) {
      // the worst point of the cell
      let err = 0, n = 0, worst = -1, wx = gx, wy = gy;
      const x1 = Math.min(W, gx + step), y1 = Math.min(H, gy + step), sub = Math.max(1, Math.floor(step / 5));
      for (let y = Math.floor(gy); y < y1; y += sub) for (let x = Math.floor(gx); x < x1; x += sub) {
        const i = y * W + x; if (!ids[i]) continue;
        const p = shapes[ids[i]];
        if (p.manual) continue;
        let e;
        if (!cov[i]) e = 1;
        else e = (Math.abs(cur[i * 3] - blur[i * 3]) + Math.abs(cur[i * 3 + 1] - blur[i * 3 + 1]) + Math.abs(cur[i * 3 + 2] - blur[i * 3 + 2])) / 3;
        err += e; n++;
        if (e > worst) { worst = e; wx = x; wy = y; }
      }
      if (!n) continue;
      err /= n;
      cells.push([gx, gy, err, worst, wx, wy]);
    }
    for (const [gx, gy, err, worst, wx, wy] of cells) {
      const cx0 = lv === 0 ? gx + step * (0.1 + R() * 0.8) : wx * 0.75 + (gx + step / 2) * 0.25;
      const cy0 = lv === 0 ? gy + step * (0.1 + R() * 0.8) : wy * 0.75 + (gy + step / 2) * 0.25;
      let cx = cx0, cy = cy0;
      let k = idAt(cx, cy);
      if (k <= 0 || shapes[k].manual) { cx = wx; cy = wy; k = idAt(cx, cy); }
      if (k <= 0) continue;
      const p = shapes[k];
      if (p.manual) continue;
      const maxR = p.max * u * res, minR = p.min * u * res;
      if (r0 > maxR * 1.01 && lv < rad.length - 1) {
        // too big for this shape: only paint it here if no bigger brush could
        continue;
      }
      if (r0 < minR * 0.99 && lv > 0) continue;
      const first = lv === 0 || !rad.slice(0, lv).some(rr => rr <= maxR * 1.01);
      const thr = (T / 255) * p.detail;
      if (!first && err < thr && worst < thr * 3) continue;
      // the brush: a little bigger or smaller than the pass, as a hand would
      const r = Math.min(r0, maxR) * (lv === 0 ? 0.7 + R() * 0.7 : 0.8 + R() * 0.45);
      const ang = angleFor(p, cx, cy, r);
      const wid = 2 * r * (0.85 + R() * 0.3);
      let len = wid * (p.type === DAB ? 0.9 + R() * 0.4 : (1.5 + R() * 1.3) * p.len);
      if (p.type === KNIFE) len *= 1.1;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const col0 = gmean(cx, cy, Math.max(1, r * 0.45), k);
      const j = 1 + (R() - 0.5) * p.jit * 2, hj = [(R() - 0.5) * 0.02, (R() - 0.5) * 0.02, (R() - 0.5) * 0.02];
      const col = col0.map((v, i) => Math.min(1, Math.max(0, v * j + hj[i])));
      // the wet colour it drags: what is under its tail (painted so far, else the study)
      const tx = Math.round(cx - ca * len * 0.55), ty = Math.round(cy - sa * len * 0.55);
      let pickup = col;
      if (tx >= 0 && ty >= 0 && tx < W && ty < H) {
        const i = ty * W + tx;
        // only paint that is already there (this shape's or one behind it) can be dragged
        if (cov[i] && zb[i] <= k) pickup = [cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2]];
        else if (ids[i] <= k && ids[i] > 0) pickup = [ref[i * 3], ref[i * 3 + 1], ref[i * 3 + 2]];
      }
      const strict = !first;
      const load = p.type === KNIFE ? 0.8 + R() * 0.35 : 0.75 + R() * 0.45;
      raster(load, cx, cy, len, wid, ang, col, k, strict, p.spill);
      const y = col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11;
      list.push({
        lv, k, x: bx + cx / res, y: by + cy / res, ang, len: len / res, wid: wid / res, c: col, c2: pickup,
        // fat over lean: the block-in is thin, later passes thicker, and light paint thicker than dark
        type: p.type, hgt: p.thick * (0.45 + y * 0.9) * [0.5, 0.78, 0.95, 1.05, 1.1, 1.1][Math.min(lv, 5)], gloss: p.gloss * (first ? 0.7 : 1), pick: p.pick,
        bend: (R() - 0.5) * p.bend, group: strict ? k + 0.5 : k, spill: p.spill, seed: R() * 1000,
        load, taper: p.type === BRUSH ? R() * 0.35 : 0,
      });
    }
  }
  // ---- the lights: thick strokes where a shape is lightest and lighter than around it (a lit
  // edge, a glint, the top of a cloud), laid last and thickest, along the shape's direction
  for (const p of shapes) {
    if (!p || !p.lights || p.manual) continue;
    const rl = Math.min(rad[Math.min(2, rad.length - 1)] * 1.2, p.max * u * res);
    let lo = 1, hi = 0, area = 0;
    const pts = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const i = y * W + x; if (ids[i] !== p.k) continue;
      const l = ref[i * 3] * 0.3 + ref[i * 3 + 1] * 0.59 + ref[i * 3 + 2] * 0.11;
      lo = Math.min(lo, l); hi = Math.max(hi, l); area++;
      pts.push([x, y, l]);
    }
    if (!area) continue;
    const cut = hi - Math.max(0.02, (hi - lo) * 0.25);
    const bright = pts.filter(q => q[2] >= cut && q[2] > boxMean(q[0], q[1], rl * 3) + 0.01);
    if (!bright.length) continue;
    const n = Math.min(Math.round(bright.length * 4 / (rl * rl * 3)), Math.round((area * 4 * p.lights) / (rl * rl * 10)) + 1);
    for (let m = 0; m < n; m++) {
      const [x, y] = bright[Math.floor(R() * bright.length)];
      const r = rl * (0.65 + R() * 0.5);
      const ang = angleFor(p, x, y, r);
      const col = mixc(gmean(x, y, Math.max(1, r * 0.5), p.k), [1, 0.97, 0.9], 0.06 + R() * 0.08);
      list.push({
        lv: levels.length, k: p.k, x: bx + x / res, y: by + y / res, ang, len: (2 * r * (1.4 + R() * 1.2) * p.len) / res, wid: (2 * r * (0.75 + R() * 0.3)) / res,
        c: col, c2: col, type: p.type === KNIFE ? KNIFE : p.type === DAB ? DAB : BRUSH, hgt: p.thick * (1.7 + R() * 0.7), gloss: Math.min(1, p.gloss + 0.2),
        pick: 0.15, bend: (R() - 0.5) * 0.3, group: p.k + 0.5, spill: 0, seed: R() * 1000, load: 0.95 + R() * 0.25, taper: 0.25,
      });
    }
  }
  // ---- timing: the block-in, then each smaller pass, the lights last; within a pass back to
  // front across the plate. Shapes with a window of their own keep to it.
  const nl = levels.length + 1;
  const win = lv => { const a = [0, 0.3, 0.5, 0.66, 0.78, 0.88][Math.min(lv, 5)], b = [0.36, 0.58, 0.74, 0.84, 0.92, 1][Math.min(lv, 5)]; return [a, lv >= nl - 1 ? 1 : b]; };
  const groups = new Map();
  for (const s of list) {
    const p = shapes[s.k];
    const key = `${p.at !== undefined ? s.k : 'all'}:${s.lv}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  for (const [key, arr] of groups) {
    const [owner, lvs] = key.split(':');
    const lv = Number(lvs);
    const [w0, w1] = win(lv);
    const p = owner === 'all' ? null : shapes[Number(owner)];
    const a0 = p ? p.at : at, d0 = p ? (p.dur ?? dur * 0.5) : dur;
    // shape by shape, across the plate along the sweep, its front ragged as a painter's is
    arr.forEach(s => { const qx = (s.x - bx) * res, qy = (s.y - by) * res; s.key = (s.k / ns) * 0.5 + (sw(qx, qy) + wob(qx / W, qy / H) * 0.14) * 0.42 + R() * 0.07; });
    arr.sort((a, b) => a.key - b.key);
    arr.forEach((s, i) => {
      s.t0 = a0 + d0 * (w0 + ((w1 - w0) * i) / Math.max(1, arr.length));
      s.dur = Math.min(0.32, Math.max(0.05, s.len / speed));
    });
  }
  // ---- draw order: every shape's block-in (which may run under shapes in front) back to
  // front, then the strokes that keep inside their shapes as they are laid
  const lv0 = list.filter(s => s.group === s.k).sort((a, b) => a.k - b.k || a.t0 - b.t0);
  const rest = list.filter(s => s.group !== s.k).sort((a, b) => a.t0 - b.t0);
  const out = new Strokes(list.length + 8);
  for (const s of [...lv0, ...rest]) out.push(s);
  return { strokes: out, ids: idc, box: st.box.slice(), end: out.end(), count: list.length };
}

export { BRUSH, KNIFE, DAB, SCUMBLE };
