// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * colored-pencil medium: a plate drawn in coloured pencil on white paper with a tooth.
 *
 * A pencil does not paint: it leaves wax and pigment on the tops of the paper's grain and only
 * reaches into the valleys when it is pressed hard or laid again and again. So every stroke is
 * drawn twice, as pressure-weighted absorbance (`col`, the colour the pencils make together)
 * and as pressure (`prs`, how far down into the tooth they reached), additively on black. One
 * WebGL2 pass puts the plate together: at each pixel the paper's tooth height is compared with
 * the pressure; pigment sits on the peaks first and fills the valleys only under pressure, so a
 * light layer is a sparkle of colour on white and a burnished one is solid. Colours laid over
 * each other mix by absorbance, as layered pencil does.
 *
 * A drawing is a list of items (an outline, one layer of hatching on a region, a leader…), each
 * a list of strokes; `plate()` gives every stroke its time and keeps what is finished in a bake,
 * so a frame draws the bake and only the strokes in progress. Everything is a pure function of
 * time: a frame looks the same however it is reached.
 */
import { random, fontFamily } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (time, at, dur) => clamp((time - at) / Math.max(1e-6, dur));
export const ease = {
  out: k => 1 - (1 - k) ** 3,
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
};
export const R = (seed, i, a = 0, b = 1) => a + (b - a) * random(seed, i);
const wave = (seed, x) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(random(seed, i) * 2 - 1, random(seed, i + 1) * 2 - 1, u);
};
/** Smooth 1D noise in −1..1. */
export const fbm1 = (seed, x) => wave(seed, x) * 0.6 + wave(`${seed}b`, x * 2.3) * 0.28 + wave(`${seed}c`, x * 5.1) * 0.12;

// ---------------------------------------------------------------- the pencils

/**
 * The pencils: absorbance per unit of pressure in red, green and blue (how much of each the
 * pigment swallows). Pressed lightly they sparkle on the tooth; laid over each other they mix.
 */
export const PENCILS = {
  graphite: [1.05, 1.0, 0.95],
  sepia: [1.25, 1.45, 1.7],
  umber: [0.75, 1.0, 1.35],
  sienna: [0.35, 0.95, 1.4],
  ochre: [0.12, 0.42, 1.25],
  lemon: [0.02, 0.1, 1.25],
  orange: [0.02, 0.6, 1.5],
  vermilion: [0.05, 1.2, 1.45],
  crimson: [0.25, 1.45, 1.0],
  rose: [0.06, 0.75, 0.42],
  violet: [0.75, 1.1, 0.4],
  ultramarine: [1.2, 0.95, 0.2],
  sky: [0.9, 0.45, 0.18],
  teal: [1.2, 0.35, 0.6],
  leaf: [1.0, 0.35, 1.05],
  sap: [0.62, 0.2, 1.25],
  lime: [0.4, 0.12, 1.3],
  moss: [0.7, 0.4, 1.25],
  olive: [0.55, 0.5, 1.2],
  pine: [1.45, 0.85, 1.25],
  slate: [0.85, 0.75, 0.62],
  ink: [1.6, 1.75, 1.9],
};
const pigOf = p => (typeof p === 'string' ? PENCILS[p] || PENCILS.graphite : p || PENCILS.graphite);
/** Mixes pencils for one colour of stroke: [[name, share], …] (absorbances add). */
export function mix(...parts) {
  const k = [0, 0, 0];
  let t = 0;
  for (const [name, s] of parts) { const P = pigOf(name); for (let i = 0; i < 3; i++) k[i] += P[i] * s; t += s; }
  return k.map(v => v / t);
}
/** The paper: a warm white with a tooth. */
export const PAPER = '#f7f2e7';
const AMAX = 9, PMAX = 4.5;

// ---------------------------------------------------------------- the sheet

// Both additive plates are read back on every frame. Keep their raster
// path consistent across cache resets when seeking through a dense hatch.
const canvas2d = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true }) };
};
const lin = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255) ** 2.2); };

const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D colT, prsT;
uniform vec2 res;
uniform vec3 paper;
uniform float amax, pmax, scale, fade, lift, seed;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + seed); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
// the paper's tooth: a fine grain, a little longer one way, with a coarser swell under it
float tooth(vec2 q) {
  vec2 a = q * vec2(1.0, 0.82);
  return 0.5 * vn(a) + 0.27 * vn(a * 2.07 + 3.1) + 0.13 * vn(a * 4.3 + 7.7) + 0.1 * vn(q * 0.23 + 1.3);
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 uv = gl_FragCoord.xy / res;
  vec3 A = texture(colT, uv).rgb * amax;
  float P0 = texture(prsT, uv).r * pmax;
  float P = P0 * fade;
  vec2 q = px / (3.6 * scale);
  float t = tooth(q);
  // pigment sits on the peaks first; pressure (and layer on layer) pushes it into the valleys
  // Sheets retain a faint preferred grain. Burnishing closes its grooves.
  vec2 fibre = vec2(q.x + q.y * .38, q.y - q.x * .38);
  float flute = vn(fibre * vec2(.15, 2.8)) - .5;
  float thr = 0.99 - P * 0.64 + .14 * flute * (1. - smoothstep(.5, 1.65, P));
  float f = smoothstep(thr - 0.16, thr + 0.06, t);
  f = max(f, smoothstep(1.7, 3.0, P) * 0.92);
  vec3 a = A / max(P0, 1e-3);
  float amount = (0.74 + 1.18 * min(P, 2.6)) * f;
  // the paper, its tooth raking-lit from the upper left with studio warmth + subtle fiber sheen
  float tl = tooth(q + vec2(0.42, 0.42));
  vec2 kd = (uv - vec2(0.35, 0.65)) * vec2(res.x / res.y, 1.0);
  float studioLight = mix(0.93, 1.045, exp(-dot(kd, kd) * 0.55));
  vec3 base = paper * studioLight * (0.98 + 0.055 * (t - tl) + 0.018 * (vn(q * 0.07) - 0.5));
  vec3 c = base * exp(-a * amount * 1.08);
  // where pencil lies thick the wax sheen catches raking directional studio light
  float polish = smoothstep(1.75, 3.3, P) * smoothstep(-.25, .48, t - tl + .35 * flute);
  c += vec3(.036, .032, .026) * polish;
  // subtle cool-shadow / warm-highlight paper harmony
  float lum = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.96, .97, 1.03), vec3(1.03, 1.01, .97), smoothstep(.15, .85, lum));
  // lifted away at the end (an eraser's sweep): the drawing goes back into the paper
  c = mix(c, base, lift);
  vec3 srgb = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  srgb += (h21(px) + h21(px + 13.7) - 1.) / 255.;
  o = vec4(clamp(srgb, 0., 1.), 1.);
}`;

function pass(canvas, W, H) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) throw new Error('colored-pencil: WebGL2 is not available');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`colored-pencil: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const prg = gl.createProgram();
  gl.attachShader(prg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prg, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(prg, 0, 'p'); gl.linkProgram(prg);
  if (!gl.getProgramParameter(prg, gl.LINK_STATUS)) throw new Error(`colored-pencil: ${gl.getProgramInfoLog(prg)}`);
  const U = {}, n = gl.getProgramParameter(prg, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(prg, i); U[a.name] = gl.getUniformLocation(prg, a.name); }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const T = { colT: tex(), prsT: tex() };
  return (srcs, u) => {
    gl.useProgram(prg);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    Object.entries(T).forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, srcs[name]);
      gl.uniform1i(U[name], i);
    });
    gl.uniform2f(U.res, W, H);
    gl.uniform3f(U.paper, ...u.paper);
    for (const k of ['amax', 'pmax', 'scale', 'fade', 'lift', 'seed']) gl.uniform1f(U[k], u[k]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/**
 * The plate for a canvas of W × H: {W, H, u (a hundredth of the short side), F (wide, tall,
 * square), col, prs (the two contexts), begin(), end(time, {fade, lift}), box()}.
 */
export function sheet(canvas, { width: W, height: H, seed = 'plate' } = {}) {
  canvas.width = W; canvas.height = H;
  const run = pass(canvas, W, H);
  const col = canvas2d(W, H), prs = canvas2d(W, H);
  const aspect = W / H;
  return {
    W, H, seed, u: Math.min(W, H) / 100,
    F: { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 },
    col: col.g, prs: prs.g, canvases: { col, prs },
    begin() {
      for (const L of [col, prs]) {
        const g = L.g;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
      }
    },
    /** The paper pass. fade: 1 = all the pencil, toward 0 it sinks back into the tooth; lift: 0..1 wiped back to paper. */
    end(time, { paper = PAPER, fade = 1, lift = 0 } = {}) {
      run({ colT: col.c, prsT: prs.c }, { paper: lin(paper), amax: AMAX, pmax: PMAX, scale: Math.min(W, H) / 1080, fade, lift, seed: (random(seed, 1) * 10) % 7 });
    },
    box(x, y, w, h) { return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; },
  };
}

/** The CSS colours a stroke of pencil `pig` at pressure p writes into col and prs. */
const colStyle = (pig, p) => { const k = pigOf(pig); return `rgb(${k.map(v => Math.round(clamp(v * p / AMAX) * 255)).join(',')})`; };
const prsStyle = p => { const v = Math.round(clamp(p / PMAX) * 255); return `rgb(${v},${v},${v})`; };

// ---------------------------------------------------------------- strokes

/**
 * One stroke of pencil: a polyline with the pencil `pig`, pressure p (0.2 a whisper, 1 firm,
 * 2 hard), width w px; it eases on and off at its ends. Returns {pts, pig, p, w, len, cum}.
 */
export function line(pts, { pig = 'graphite', p = 1, w = 2, taper = 0.18, ramp = null } = {}) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, pig, p, w, taper, ramp, len: cum[cum.length - 1], cum };
}

/** Draws a stroke into the plate up to `upto` px of its length (all of it by default). */
export function draw(P, s, upto = Infinity, gs = [P.col, P.prs]) {
  const { pts, cum, len } = s;
  if (pts.length < 2 || len <= 0 || upto <= 0) return;
  const end = Math.min(len, upto);
  // Evaluate the pressure at fixed distances: extending a stroke must not
  // darken the part already on the page. A lifted tip barely grazes the tooth.
  const pieces = len < 24 ? 1 : Math.min(7, 2 + Math.floor(len / 95));
  const pressure = t => {
    const ease = s.taper > 0 && len >= 10 ? clamp(Math.min(t, (1 - t) / 0.8) / s.taper, 0.28, 1) : 1;
    return s.p * ease * (s.ramp ? lerp(s.ramp[0], s.ramp[1], t) : 1);
  };
  for (let k = 0; k < pieces; k++) {
    const a = k * len / pieces, b = (k + 1) * len / pieces;
    if (a >= end) break;
    const seg = sub(pts, cum, a, Math.min(b, end));
    const [x0, y0] = seg[0], [x1, y1] = b <= end ? seg[seg.length - 1] : pointAt(pts, cum, b);
    const middle = pressure((a + b) / (2 * len));
    const start = pressure(a / len), finish = pressure(b / len);
    const gradient = (start !== middle || finish !== middle) && Math.hypot(x1 - x0, y1 - y0) > 4;
    for (let layer = 0; layer < 2; layer++) {
      const g = gs[layer], style = layer ? prsStyle : p => colStyle(s.pig, p);
      if (gradient) {
        const ink = g.createLinearGradient(x0, y0, x1, y1);
        ink.addColorStop(0, style(start));
        ink.addColorStop(0.5, style(middle));
        ink.addColorStop(1, style(finish));
        g.strokeStyle = ink;
      } else g.strokeStyle = style(middle);
      // Overlapping round caps leave dark beads on additive pressure plates.
      g.lineCap = pieces > 1 ? 'butt' : 'round';
      g.lineWidth = s.w;
      g.beginPath(); g.moveTo(seg[0][0], seg[0][1]);
      for (let i = 1; i < seg.length; i++) g.lineTo(seg[i][0], seg[i][1]);
      g.stroke();
      g.lineCap = 'round';
    }
  }
}
/**
 * Takes the pencil back off the paper inside a polygon, on both layers: a reserve made after the
 * fact, so a small creature drawn over a coloured ground keeps its own colour. `amount` 0..1.
 */
export function erase(P, poly, amount = 1) {
  if (amount <= 0 || poly.length < 3) return;
  for (const g of [P.col, P.prs]) {
    g.save();
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(amount); g.fillStyle = '#000';
    g.beginPath(); g.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]);
    g.closePath(); g.fill();
    g.restore();
  }
}
function pointAt(pts, cum, d) {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const t = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
  return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)];
}

// the part of a polyline between lengths a and b
function sub(pts, cum, a, b) {
  const out = [pointAt(pts, cum, a)];
  for (let i = 1; i < pts.length - 1; i++) if (cum[i] > a && cum[i] < b) out.push(pts[i]);
  out.push(pointAt(pts, cum, b));
  return out;
}

// ---------------------------------------------------------------- shapes

/** Is (x, y) inside the polygon (or any of a list of them, even-odd)? */
export function inside(poly, x, y) {
  const polys = Array.isArray(poly[0][0]) ? poly : [poly];
  let c = false;
  for (const q of polys) {
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const a = q[i], b = q[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1e-9) + a[0]) c = !c;
    }
  }
  return c;
}
export function bounds(poly) {
  const all = Array.isArray(poly[0][0]) ? poly.flat() : poly;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of all) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}
/** A wobbly ellipse (a seed, a pebble, a cell) as a closed outline. */
export function blob(cx, cy, rx, ry, { amp = 0.08, seed = 'bl', n = 48, rot = 0 } = {}) {
  const out = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 1 + fbm1(seed, (i / n) * 6) * amp;
    const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r;
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}
/** A smooth curve through control points (Catmull-Rom), `step` px apart. */
export function spline(cp, step = 4, closed = false) {
  const out = [], n = cp.length;
  if (n < 3) return cp.slice();
  const get = i => (closed ? cp[(i + n) % n] : cp[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const k = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  if (!closed) out.push(cp[n - 1]);
  return out;
}
/**
 * A tube along a centre line (a root, a stem, a worm): the outline from widths w0 at the start
 * to w1 at the end. Returns {poly, left, right, spine, normals, widths}.
 */
export function tube(spine, w0, w1 = w0 * 0.2, { swell = 0, seed = 'tube', ws = null } = {}) {
  const n = spine.length, left = [], right = [], normals = [], widths = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const t = i / Math.max(1, n - 1), w = (ws ? ws[i] : lerp(w0, w1, t ** 0.8)) * (1 + swell * fbm1(seed, t * 5)) / 2;
    normals.push([nx, ny]); widths.push(w);
    left.push([spine[i][0] + nx * w, spine[i][1] + ny * w]); right.push([spine[i][0] - nx * w, spine[i][1] - ny * w]);
  }
  return { poly: [...left, ...right.slice().reverse()], left, right, spine, normals, widths };
}

// ---------------------------------------------------------------- hatching

/**
 * Parallel hatching over a region at `angle` (radians), lines `gap` px apart, broken into
 * strokes of up to `run` px that overlap a little, each with a slight tilt and bow; pressure
 * from tone(x, y) (0..1.5, default 1) times p. Lines that cross the region's edge stop there
 * (with `over` px of overshoot, as a quick hand leaves).
 */
export function hatch(poly, { angle = -0.9, gap = 6, run = 120, pig = 'graphite', p = 0.8, w = 2, tone = null, over = 0, jitter = 0.25, seed = 'h', keep = null, within = null, step: st = null } = {}) {
  const [x0, y0, x1, y1] = bounds(poly), out = [];
  const isIn = within || ((x, y) => inside(poly, x, y));
  const c = Math.cos(angle), s = Math.sin(angle), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const half = Math.hypot(x1 - x0, y1 - y0) / 2 + gap;
  let k = 0;
  for (let d = -half; d <= half; d += gap, k++) {
    const off = d + (random(seed, k) - 0.5) * gap * jitter;
    // sample along the line, keep the runs inside
    const step = st || Math.max(2, gap * 0.6), pts = [];
    let cur = null;
    for (let t = -half; t <= half; t += step) {
      const x = cx + c * t - s * off, y = cy + s * t + c * off;
      if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) { cur = null; continue; }
      const ok = isIn(x, y) && (!keep || keep(x, y));
      if (ok) { if (!cur) { cur = []; pts.push(cur); } cur.push([x, y]); } else cur = null;
    }
    for (const r of pts) {
      if (r.length < 2) continue;
      const L = Math.hypot(r[r.length - 1][0] - r[0][0], r[r.length - 1][1] - r[0][1]);
      const nRuns = Math.max(1, Math.round(L / run));
      for (let j = 0; j < nRuns; j++) {
        const a = j / nRuns, b = (j + 1) / nRuns;
        const ia = Math.floor(a * (r.length - 1)), ib = Math.ceil(b * (r.length - 1));
        const seg = r.slice(ia, ib + 1);
        if (seg.length < 2) continue;
        const pa = seg[0], pb = seg[seg.length - 1];
        const tilt = (random(seed, k * 31 + j) - 0.5) * 0.06, bow = (random(seed, k * 17 + j + 5) - 0.5) * gap * 0.5;
        const ext = over + gap * 0.3;
        const A2 = [pa[0] - c * ext * random(seed, k + j * 3), pa[1] - s * ext * random(seed, k + j * 3)], B2 = [pb[0] + c * ext * random(seed, k + j * 7), pb[1] + s * ext * random(seed, k + j * 7)];
        const mx = (A2[0] + B2[0]) / 2 - s * bow, my = (A2[1] + B2[1]) / 2 + c * bow;
        const pts2 = [A2, [mx, my], B2].map(([x, y]) => [x + (y - my) * tilt, y - (x - mx) * tilt]);
        const tv = tone ? tone(mx, my) : 1;
        if (tv <= 0.02) continue;
        // Follow a tonal change within a long stroke instead of stepping at its ends.
        const tiltP = tone && L / nRuns > 32
          ? clamp((tone(...pb) - tone(...pa)) / Math.max(2 * tv, 0.1), -0.65, 0.65)
          : 0;
        const pressure = p * tv * (0.92 + 0.16 * random(seed, k * 23 + j + 77));
        out.push(line(spline(pts2, 6), {
          pig, p: pressure, w, ramp: Math.abs(tiltP) > 0.09 ? [1 - tiltP, 1 + tiltP] : null,
        }));
      }
    }
  }
  return out;
}

/**
 * Hatching that follows the form: streamlines of a direction field angleAt(x, y) inside a
 * region, seeded `gap` px apart across it and kept about that far apart, as an engraver or a
 * botanical illustrator lays strokes along a leaf's veins or round a seed.
 */
export function flow(poly, angleAt, { gap = 6, pig = 'graphite', p = 0.8, w = 2, tone = null, run = 140, seed = 'f', maxLen = 4000, keep = null } = {}) {
  const [x0, y0, x1, y1] = bounds(poly), out = [];
  const cell = gap * 0.8, cols = Math.ceil((x1 - x0) / cell) + 1, rows = Math.ceil((y1 - y0) / cell) + 1;
  const taken = new Uint8Array(cols * rows);
  const idx = (x, y) => Math.floor((y - y0) / cell) * cols + Math.floor((x - x0) / cell);
  const near = (x, y) => {
    const ci = Math.floor((x - x0) / cell), ri = Math.floor((y - y0) / cell);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = ci + dx, r = ri + dy; if (c >= 0 && r >= 0 && c < cols && r < rows && taken[r * cols + c]) return true; }
    return false;
  };
  let k = 0;
  for (let gy = y0 + gap * 0.5; gy < y1; gy += gap) {
    for (let gx = x0 + gap * 0.5; gx < x1; gx += gap) {
      const sx = gx + (random(seed, k) - 0.5) * gap * 0.6, sy = gy + (random(seed, k + 1) - 0.5) * gap * 0.6; k += 2;
      if (!inside(poly, sx, sy) || near(sx, sy) || (keep && !keep(sx, sy))) continue;
      const trace = dir => {
        const pts = [];
        let x = sx, y = sy, L = 0;
        for (let i = 0; i < 400 && L < maxLen; i++) {
          const a = angleAt(x, y) + (dir < 0 ? Math.PI : 0), st = gap * 0.5;
          const nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st;
          if (!inside(poly, nx, ny) || (keep && !keep(nx, ny)) || (i > 2 && near(nx, ny))) break;
          pts.push([nx, ny]); x = nx; y = ny; L += st;
        }
        return pts;
      };
      const back = trace(-1).reverse(), fwd = trace(1);
      const all = [...back, [sx, sy], ...fwd];
      if (all.length < 3) continue;
      for (const q of all) { const i = idx(q[0], q[1]); if (i >= 0 && i < taken.length) taken[i] = 1; }
      // broken into strokes a hand would make
      const per = Math.max(3, Math.round(run / (gap * 0.5)));
      for (let a = 0; a < all.length - 1; a += per) {
        const seg = all.slice(Math.max(0, a - 1), Math.min(all.length, a + per + 1));
        if (seg.length < 2) continue;
        const m = seg[Math.floor(seg.length / 2)], tv = tone ? tone(m[0], m[1]) : 1;
        if (tv <= 0.02) continue;
        out.push(line(seg, { pig, p: p * tv, w }));
      }
    }
  }
  return out;
}

/** Lines along a tube (a root, a stem): `n` strands from edge to edge, darker on the shadow side. */
export function strands(T, { n = 5, pig = 'umber', p = 0.9, w = 2, light = [-0.6, -0.8], from = 0, to = 1, seed = 's' } = {}) {
  const out = [], m = T.spine.length;
  for (let k = 0; k < n; k++) {
    const o = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
    const pts = [];
    const i0 = Math.floor(from * (m - 1)), i1 = Math.ceil(to * (m - 1));
    for (let i = i0; i <= i1; i++) {
      const [nx, ny] = T.normals[i], w2 = T.widths[i] * 0.88;
      const j = (random(seed, k * 13 + Math.floor(i / 6)) - 0.5) * 0.12;
      pts.push([T.spine[i][0] + nx * w2 * (o + j), T.spine[i][1] + ny * w2 * (o + j)]);
    }
    // the side away from the light gets more pressure
    const [nx, ny] = T.normals[Math.floor((i0 + i1) / 2)];
    const side = -(nx * light[0] + ny * light[1]) * o;
    const tv = clamp(0.55 + side * 0.6, 0.2, 1.3);
    for (let a = 0; a < pts.length - 1; a += 30) {
      const seg = pts.slice(a, Math.min(pts.length, a + 32));
      if (seg.length > 1) out.push(line(seg, { pig, p: p * tv, w }));
    }
  }
  return out;
}

/** Shading for a rounded form: 1 on the side away from a light at the upper left, low on the lit side. */
export const roundTone = (cx, cy, rx, ry, { light = [-0.62, -0.78], lo = 0.25, hi = 1.25 } = {}) => (x, y) => {
  const nx = (x - cx) / rx, ny = (y - cy) / ry, r = Math.min(1, Math.hypot(nx, ny));
  const d = nx * light[0] + ny * light[1];
  return clamp(lerp(lo, hi, (1 - d) / 2) * (0.75 + 0.35 * r), 0, hi);
};

/**
 * The outline of a form with a sharp pencil: a few strokes rather than one, overlapping, the
 * line lighter on the lit side and a little broken.
 */
export function outline(pts, { pig = 'sepia', p = 1.2, w = 2, closed = true, light = [-0.62, -0.78], run = 160, seed = 'o', gaps = 0.05 } = {}) {
  const path = closed ? [...pts, pts[0]] : pts, out = [];
  const L = line(path, {}), n = Math.max(1, Math.round(L.len / run));
  for (let k = 0; k < n; k++) {
    if (random(seed, k) < gaps) continue;
    const a = Math.max(0, (k / n) * L.len - 4), b = Math.min(L.len, ((k + 1) / n) * L.len + 4);
    const seg = sub(path, L.cum, a, b);
    if (seg.length < 2) continue;
    const m = seg[Math.floor(seg.length / 2)], nn = seg[Math.min(seg.length - 1, Math.floor(seg.length / 2) + 1)];
    const dx = nn[0] - m[0], dy = nn[1] - m[1], l = Math.hypot(dx, dy) || 1;
    const lit = clamp(0.5 - 0.5 * ((-dy / l) * light[0] + (dx / l) * light[1]), 0, 1);
    out.push(line(densify(seg, 4), { pig, p: p * (0.55 + 0.6 * lit), w }));
  }
  return out;
}
function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 1; j <= k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  return out;
}

// ---------------------------------------------------------------- the plate over time

/**
 * Gives each item of each group a share of the group's time by how much pencil it holds:
 * groups = [[items, t0, t1], …]. Returns all the items with their at and dur.
 */
export function timeline(groups) {
  const out = [];
  for (const [items, t0, t1] of groups) {
    const lens = items.map(it => it.strokes.reduce((a, s) => a + s.len, 0) + 40);
    const tot = lens.reduce((a, b) => a + b, 0) || 1;
    let t = t0;
    items.forEach((it, i) => { const d = ((t1 - t0) * lens[i]) / tot; it.at = t; it.dur = Math.max(1e-3, d); t += d; out.push(it); });
  }
  return out;
}

/**
 * Lays out a drawing in time. items: [{strokes, at?, dur?}]; each item without its own time
 * gets a share of [t0, t1] by how much pencil it holds, in order. Inside an item the strokes
 * follow one another. Returns {items, draw(time)}: draw puts the finished items (baked once,
 * rebuilt only when the time goes back) and the strokes in progress into the plate.
 */
export function plate(P, items, t0 = 0, t1 = 4) {
  const free = items.filter(it => it.at === undefined);
  if (free.length) timeline([[free, t0, t1]]);
  for (const it of items) {
    let acc = 0;
    const L = Math.max(1, it.strokes.reduce((a, s) => a + s.len, 0));
    for (const s of it.strokes) { s.a = it.at + (it.dur * acc) / L; acc += s.len; s.b = it.at + (it.dur * acc) / L; }
  }
  // pencil adds up the same in any order, so what is finished can be baked in order of finishing
  const byEnd = items.slice().sort((a, b) => a.at + a.dur - (b.at + b.dur));
  const bake = { col: canvas2d(P.W, P.H), prs: canvas2d(P.W, P.H), n: 0 };
  const reset = () => {
    for (const L of [bake.col, bake.prs]) {
      const g = L.g;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, P.W, P.H);
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    }
    bake.n = 0;
  };
  reset();
  return {
    items,
    end: Math.max(...items.map(it => it.at + it.dur)),
    draw(time) {
      let n = 0;
      while (n < byEnd.length && byEnd[n].at + byEnd[n].dur <= time) n++;
      if (n < bake.n) reset();
      for (let i = bake.n; i < n; i++) for (const s of byEnd[i].strokes) draw(P, s, Infinity, [bake.col.g, bake.prs.g]);
      bake.n = n;
      for (const [g, c] of [[P.col, bake.col.c], [P.prs, bake.prs.c]]) g.drawImage(c, 0, 0);
      for (let i = n; i < byEnd.length; i++) {
        const it = byEnd[i];
        if (it.at > time) continue;
        for (const s of it.strokes) {
          if (s.a > time) break;
          draw(P, s, s.b <= time ? Infinity : (s.len * (time - s.a)) / Math.max(1e-6, s.b - s.a));
        }
      }
    },
  };
}

/**
 * Shapes kept free of pencil (a root's pale body in the hatched soil, a vein in a leaf): fill
 * polygons or stroke lines into it, then ask has(x, y).
 */
export function mask(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  let data = null;
  const path = pts => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); };
  return {
    poly(pts, grow = 0) { data = null; path(pts); g.closePath(); g.fill(); if (grow > 0) { g.lineWidth = grow * 2; g.stroke(); } return this; },
    line(pts, w) { data = null; g.lineWidth = w; path(pts); g.stroke(); return this; },
    /** Words as a shape (a big numeral to be hatched in), baseline at y. */
    text(str, x, y, size, weight = 700, align = 'left') { data = null; g.font = font(size, weight); g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(str, x, y); g.textAlign = 'left'; return this; },
    has(x, y) {
      if (!data) data = g.getImageData(0, 0, W, H).data;
      const xi = x | 0, yi = y | 0;
      return xi >= 0 && yi >= 0 && xi < W && yi < H && data[(yi * W + xi) * 4] > 90;
    },
  };
}

/** A small scribbled loop (a crumb of soil, a seed's speck): a spiral of `turns` round (cx, cy). */
export function curl(cx, cy, r, { turns = 1.6, seed = 'c', pig = 'sepia', p = 0.7, w = 1.5 } = {}) {
  const pts = [], n = Math.max(8, Math.round(turns * 14)), a0 = R(seed, 1, 0, TAU);
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * TAU, rr = r * (0.55 + 0.45 * Math.sin(t * Math.PI)) * (1 + fbm1(seed, t * 4) * 0.25);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]);
  }
  return line(pts, { pig, p, w });
}

// ---------------------------------------------------------------- the hand

export const FACE = () => fontFamily("'Kalam', cursive");
/** Kalam's vertical metrics (em). */
export const METRIC = { asc: 1.063, desc: 0.531, x: 0.52, cap: 0.73 };
const font = (size, weight = 300) => `${weight} ${size}px ${FACE()}`;
let MEAS = null;
/** The width of a string written at `size` px in `weight` (300 or 700). */
export function measure(str, size, weight = 300) {
  if (!MEAS) MEAS = canvas2d(4, 4).g;
  MEAS.font = font(size, weight);
  return MEAS.measureText(String(str)).width;
}
/** `*word*` runs: [{t, em}]. */
export function runs(str) {
  const out = [];
  String(str).split('*').forEach((t, i) => { if (t) out.push({ t, em: i % 2 === 1 }); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');
/** Breaks marked text into lines no wider than maxW; a marked word never breaks. */
export function wrap(str, size, maxW, weight = 300) {
  const words = [];
  let em = false, word = '', seg = '';
  const flushSeg = () => { if (seg) { word += em ? `*${seg}*` : seg; seg = ''; } };
  const flushWord = () => { flushSeg(); if (word) { words.push(word); word = ''; } };
  for (const ch of String(str)) {
    if (ch === '*') { flushSeg(); em = !em; } else if (/\s/.test(ch)) flushWord(); else seg += ch;
  }
  flushWord();
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(plain(next), size, weight) > maxW) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.map(l => l.replace(/\* \*/g, ' '));
}
function wrapEven(str, size, maxW, weight) {
  const lines = wrap(str, size, maxW, weight);
  if (lines.length < 2) return lines;
  let lo = maxW * 0.4, hi = maxW;
  for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(str, size, mid, weight).length > lines.length) lo = mid; else hi = mid; }
  return wrap(str, size, hi, weight);
}
/** Sets text into at most `lines` lines no wider than maxW, shrinking from size to min: {size, lines}. */
export function fit(str, size, maxW, { lines = 2, min = size * 0.6, weight = 300 } = {}) {
  let s = size, L = wrapEven(str, s, maxW, weight);
  while ((L.length > lines || Math.max(...L.map(l => measure(plain(l), s, weight))) > maxW) && s > min) { s *= 0.94; L = wrapEven(str, s, maxW, weight); }
  return { size: s, lines: L };
}

/**
 * Words lettered with a sharp pencil: one line of marked text on baseline y from x (align
 * 'left', 'center', 'right') at `size` px, weight 300 (labels, notes) or 700 (titles), pencil
 * `pig` pressed at p. Written from left to right from `at` over `dur` seconds. Marked words
 * (`*word*`) are lettered in `mark` and get one quick stroke of the same pencil under them.
 * Returns {x, w, end}.
 */
export function write(P, str, x, y, time, { size = 40, weight = 300, pig = 'ink', p = 2.6, align = 'left', at = 0, dur = null, mark = 'vermilion' } = {}) {
  const text = plain(str), total = measure(text, size, weight);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const dd = dur ?? clamp(text.length * 0.04, 0.25, 1.6);
  const pr = prog(time, at, dd);
  if (pr <= 0) return { x: x0, w: total, end: at + dd };
  for (const g of [P.col, P.prs]) {
    g.save();
    if (pr < 1) { g.beginPath(); const fx = x0 - size * 0.3 + pr * (total + size * 0.6); g.rect(x0 - size, y - size * 2, fx - x0 + size, size * 3); g.clip(); }
    g.font = font(size, weight); g.textBaseline = 'alphabetic';
  }
  let cx = x0;
  for (const r of runs(str)) {
    const w = measure(r.t, size, weight), pig2 = r.em ? mark : pig;
    if (r.em) {
      // one quick stroke of the accent pencil under the word
      const y0 = y + size * 0.16, sd = `mk${r.t}`;
      const pts = spline([[cx - size * 0.06, y0 + size * 0.02], [cx + w * 0.45, y0 + size * (0.05 + 0.03 * random(sd, 1))], [cx + w + size * 0.12, y0 - size * 0.04]], 4);
      draw(P, line(pts, { pig: mark, p: 1.6, w: Math.max(2, size * 0.075), ramp: [1.15, 0.7] }));
    }
    P.col.fillStyle = colStyle(pig2, p); P.prs.fillStyle = prsStyle(p);
    P.col.fillText(r.t, cx, y); P.prs.fillText(r.t, cx, y);
    cx += w;
  }
  for (const g of [P.col, P.prs]) g.restore();
  return { x: x0, w: total, end: at + dd };
}

/**
 * Big words or figures lettered in outline with a sharp pencil (to be hatched in after):
 * the outline is drawn from left to right from `at` over `dur` seconds. Returns {x, w}.
 */
export function letter(P, str, x, y, time, { size = 200, weight = 700, pig = 'sepia', p = 1.4, lw = 2, align = 'left', at = 0, dur = 0.9 } = {}) {
  const total = measure(str, size, weight);
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const pr = ease.inOut(prog(time, at, dur));
  if (pr <= 0) return { x: x0, w: total };
  for (const [g, style] of [[P.col, colStyle(pig, p)], [P.prs, prsStyle(p)]]) {
    g.save();
    if (pr < 1) { g.beginPath(); g.rect(x0 - size, y - size * 2, size + pr * (total + size * 0.2), size * 3); g.clip(); }
    g.font = font(size, weight); g.textBaseline = 'alphabetic'; g.lineWidth = lw; g.lineJoin = 'round';
    g.strokeStyle = style; g.strokeText(str, x0, y);
    g.restore();
  }
  return { x: x0, w: total };
}

/**
 * A label on a leader, as on a natural-history plate: a fine line from the text to a small
 * ring on the thing it names, drawn from the thing outward, the words written after it.
 * to: [x, y] on the thing; at: [x, y] where the text's baseline starts (side 'left' or 'right'
 * of the line's end). Returns {strokes, text: {x, y, align}}.
 */
export function leader(to, at, { side = 'right', size = 30, pig = 'graphite', w = 1.6, seed = 'ld' } = {}) {
  const [tx, ty] = to, [ax, ay] = at;
  const ex = ax + (side === 'right' ? -size * 0.3 : size * 0.3), ey = ay - size * 0.3;
  const mx = lerp(tx, ex, 0.55) + (random(seed, 1) - 0.5) * size * 0.4, my = lerp(ty, ey, 0.55) + (random(seed, 2) - 0.5) * size * 0.3;
  const ring = blob(tx, ty, size * 0.09, size * 0.09, { amp: 0.05, seed: `${seed}r`, n: 14 });
  return {
    strokes: [line(spline([[tx, ty], [mx, my], [ex, ey]], 5), { pig, p: 1.3, w }), line([...ring, ring[0]], { pig, p: 1.6, w: w * 1.2 })],
    text: { x: ax, y: ay, align: side === 'right' ? 'left' : 'right' },
  };
}

/** Lays an HTML element (with data-prop) over lettered words: same face and size, transparent ink. */
export function proxy(el, x, y, lines, { size = 40, pitch = null, align = 'left', weight = 300 } = {}) {
  if (!el) return;
  const Pt = pitch || size * 1.2;
  const content = (METRIC.asc + METRIC.desc) * size;
  el.style.fontSize = `${size}px`;
  el.style.fontWeight = String(weight);
  el.style.lineHeight = `${Pt}px`;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - ((Pt - content) / 2 + METRIC.asc * size))}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}
