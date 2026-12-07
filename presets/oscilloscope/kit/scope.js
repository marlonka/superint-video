// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * oscilloscope: the tube. A frame is the face of an analogue oscilloscope, filmed close: a
 * phosphor screen behind a glass faceplate with an etched graticule, set in a bezel (the panel
 * with its knobs is panel.js). Nothing on the screen is a raster. A single electron beam writes
 * everything: traces, figures, letters. Its light is computed here.
 *
 *  - The beam deposits energy along its path. A stretch it crosses slowly gets more light than
 *    one it crosses fast: flat tops and turning points glow, steep edges are faint, the ends and
 *    corners of a written stroke (where the beam stops and turns) are bright beads.
 *  - The light of a line is the line integral of a Gaussian spot (an erf along the line): no
 *    beads where samples join, and a soft halo round the sharp core. Up close the spot widens
 *    in pixels and keeps its brightness, as a real trace does under a lens.
 *  - Persistence is drawn, never accumulated: a scene hands over the beam's path of the last few
 *    hundred milliseconds with each point's age, and the phosphor's two components are lit from
 *    it: a fast green flash (the beam now) and a slow yellow-green afterglow that fades. So a
 *    trace that moves leaves a yellow-green ghost, a steady one stays green, and seeking back
 *    gives the same picture.
 *  - One WebGL2 pass then lays the light on the unlit phosphor, blooms it (a pyramid of blurs),
 *    lights the etched graticule (a faint warm edge light, plus the trace's own light scattered
 *    into the etching), adds the faceplate (a reflection that stays put while the glass moves
 *    under it, a vignette), and tones the brightest cores to white-green.
 *
 * Space: the instrument is measured in divisions of the graticule, origin at the screen centre,
 * y up. Planes lie at depths in divisions: the glass (z 0, the graticule), the phosphor a little
 * behind it (z PHOS), the panel in front (z PANEL). The camera is a pinhole at a lateral position
 * and a distance; so the graticule slides over the trace when the camera moves (parallax), and
 * the bezel over the screen.
 *
 *   const S = scope(canvas, { width, height });      // in once()
 *   S.begin(time, { x, y, zoom });                   // camera in divisions
 *   S.line([[x, y], …], { k, age, ends });           // a written stroke
 *   S.path([[x, y, fresh, slow], …]);                // explicit densities (a trace with history)
 *   S.dot(x, y, e, { fresh, slow });
 *   S.end(time, look);                                // draws the frame
 *
 * Every frame is a pure function of its arguments.
 */

// ---------------------------------------------------------------- planes and instrument

export const GLASS = 0, PHOS = 0.14, PANEL = -0.3;
const D0 = 10;            // camera distance at zoom 1, in divisions
const SIG = 0.0105;       // the beam spot's sigma, in divisions (about 1.1 px at 1080p)

/**
 * The instrument for a frame size: graticule divisions, the screen and panel geometry and the
 * default framing. Everything in divisions; `px` is pixels per division on the glass at zoom 1.
 */
export function instrument(W, H) {
  const a = W / H;
  const F = { wide: a > 1.2, tall: a < 0.8, square: a >= 0.8 && a <= 1.2 };
  let I;
  if (F.wide) {
    I = { cols: 12, rows: 8, px: W / 19.6, cam: { x: 2.5, y: 0 },
      face: [-7.9, -5.9, 12.6, 5.9] };
  } else if (F.tall) {
    I = { cols: 8, rows: 10, px: H / 16.8, cam: { x: 0, y: -1.45 },
      face: [-4.8, -9.9, 4.8, 6.6] };
  } else {
    I = { cols: 10, rows: 8, px: H / 11.15, cam: { x: 0, y: -0.82 },
      face: [-5.8, -6.4, 5.8, 4.95] };
  }
  const gx = I.cols / 2, gy = I.rows / 2;
  I.F = F;
  I.grat = [-gx, -gy, gx, gy];                       // the graticule (glass)
  I.phos = [-gx - 0.24, -gy - 0.24, gx + 0.24, gy + 0.24]; // the coated area (phosphor)
  I.open = [-gx - 0.42, -gy - 0.42, gx + 0.42, gy + 0.42]; // the bezel's opening (panel)
  I.r = 0.5;
  return I;
}

// ---------------------------------------------------------------- colour

/** sRGB hex → linear [r, g, b]. */
export function linear(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [16, 8, 0].map(s => Math.pow(((n >> s) & 255) / 255, 2.2));
}

/** The look of the tube; scenes override single values. */
export const LOOK = {
  fresh: '#39ff8a',      // P31 under the beam: green
  slow: '#b4ff2e',       // the afterglow: yellow-green
  hot: '#f2fff4',        // overdriven cores burn towards white
  ground: '#040706',     // the unlit phosphor
  lit: '#0b120f',        // the phosphor where the room's light falls on it
  scale: '#e6dccb',      // the graticule's edge light
  expo: 1.3, bloom: 0.5, glow: 0.1, haze: 0.025,
  illum: 0.055,          // graticule edge light
  scatter: 0.55,         // trace light scattered into the etching
  reflect: 0.05,         // the faceplate's reflection
  vign: 0.35,
  power: 1,              // 0 dark, 1 on
};

// ---------------------------------------------------------------- shaders

const SEG_VS = `#version 300 es
layout(location = 0) in vec2 q;            // corner: x 0…1 along, y -1…1 across
layout(location = 1) in vec4 ab;           // a.x a.y b.x b.y (px, y down)
layout(location = 2) in vec4 fs;           // fresh at a, fresh at b, slow at a, slow at b (peak density)
layout(location = 3) in vec4 dk;           // dot fresh, dot slow (energy, px of line), sigma px, halo
uniform vec2 res;
out vec2 vP; out float vL; out vec4 vFS; out vec4 vDK;
void main() {
  vec2 a = ab.xy, b = ab.zw, d = b - a;
  float L = length(d);
  vec2 t = L > 1e-4 ? d / L : vec2(1., 0.), n = vec2(-t.y, t.x);
  float ext = dk.z * 2.6 * 3.2 + 1.;
  vec2 p = a + t * (q.x * (L + 2. * ext) - ext) + n * q.y * ext;
  vP = vec2(dot(p - a, t), dot(p - a, n));
  vL = L; vFS = fs; vDK = dk;
  gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
}`;
const SEG_FS = `#version 300 es
precision highp float;
in vec2 vP; in float vL; in vec4 vFS; in vec4 vDK;
out vec4 o;
float erf1(float x) {
  float s = sign(x); x = abs(x);
  float t = 1. / (1. + .3275911 * x);
  float y = 1. - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * exp(-x * x);
  return s * y;
}
float lineK(float s, float qn, float L, float sg) {
  return exp(-qn * qn / (2. * sg * sg)) * .5 * (erf1((L - s) / (1.41421 * sg)) + erf1(s / (1.41421 * sg)));
}
float dotK(float r2, float sg) { return exp(-r2 / (2. * sg * sg)) / (2.50663 * sg); }
void main() {
  float sc = vDK.z, sh = sc * 2.6, hk = vDK.w;
  float s = vP.x, qn = vP.y, L = vL;
  float u = clamp(s / max(L, 1e-3), 0., 1.);
  float rf = mix(vFS.x, vFS.y, u), rs = mix(vFS.z, vFS.w, u);
  float line = L > 1e-3 ? lineK(s, qn, L, sc) + hk * lineK(s, qn, L, sh) : 0.;
  float r2 = s * s + qn * qn;
  float dt = dotK(r2, sc) + hk * dotK(r2, sh);
  o = vec4(rf * line + vDK.x * dt, rs * line + vDK.y * dt, 0., 1.);
}`;
const VS = `#version 300 es
layout(location = 0) in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
const DOWN = HEAD + `uniform sampler2D src; uniform vec2 px; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv + vec2(-px.x, -px.y)).rgb + texture(src, uv + vec2(px.x, -px.y)).rgb
         + texture(src, uv + vec2(-px.x, px.y)).rgb + texture(src, uv + vec2(px.x, px.y)).rgb;
  o = vec4(c * .25, 1.);
}`;
const BLUR = HEAD + `uniform sampler2D src; uniform vec2 dir; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv).rgb * .2270270;
  c += (texture(src, uv + dir * 1.3846154).rgb + texture(src, uv - dir * 1.3846154).rgb) * .3162162;
  c += (texture(src, uv + dir * 3.2307692).rgb + texture(src, uv - dir * 3.2307692).rgb) * .0702703;
  o = vec4(c, 1.);
}`;
const COMP = HEAD + `uniform sampler2D tLight, L1, L2, L3, L4, L5, L6;
uniform vec2 res;
uniform vec4 camG;   // glass: centre x, centre y (div at frame centre), px per div, -
uniform vec4 camP;   // phosphor: same
uniform vec4 grat;   // half cols, half rows, rise lines at ±, line px
uniform vec4 phos;   // coated area half w, half h, corner radius, -
uniform vec3 cFresh, cSlow, cHot, cGround, cLit, cScale;
uniform float expo, bloom, glow, haze, illum, scatter, reflect, vign, power;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// distance in px to the etched marks of the graticule at glass point g (div)
float etch(vec2 g, float k, float w) {
  vec2 h = grat.xy;
  if (abs(g.x) > h.x + .02 || abs(g.y) > h.y + .02) return 0.;
  // division lines, the frame a little stronger
  vec2 f = abs(g - floor(g + .5)) * k;
  float lines = max(exp(-f.x * f.x / (2. * w * w)), exp(-f.y * f.y / (2. * w * w))) * .62;
  vec2 e = (h - abs(g)) * k;
  float frame = max(exp(-e.x * e.x / (2. * w * w)), exp(-e.y * e.y / (2. * w * w)));
  // the centre axes and their fifth-division ticks
  vec2 c = abs(g) * k;
  float axes = max(exp(-c.x * c.x / (2. * w * w)), exp(-c.y * c.y / (2. * w * w)));
  vec2 tk = abs(g * 5. - floor(g * 5. + .5)) / 5. * k;
  float tx = exp(-tk.x * tk.x / (2. * w * w)) * step(abs(g.y), .1);
  float ty = exp(-tk.y * tk.y / (2. * w * w)) * step(abs(g.x), .1);
  // the 0 % and 100 % lines for rise times, dashed
  float rl = 0.;
  for (int i = 0; i < 2; i++) {
    float y = i == 0 ? grat.z : -grat.z;
    float dy = abs(g.y - y) * k;
    float dash = step(.5, fract(g.x * 5. + .25));
    rl = max(rl, exp(-dy * dy / (2. * w * w)) * dash * .7);
  }
  return max(max(lines, frame), max(max(axes, max(tx, ty)), rl));
}
void main() {
  vec2 fc = gl_FragCoord.xy, uv = fc / res;
  vec2 pf = vec2(fc.x - res.x * .5, fc.y - res.y * .5);   // px from the frame centre, y up
  vec2 g = camG.xy + pf / camG.z;                           // glass point (div)
  vec2 p = camP.xy + pf / camP.z;                           // phosphor point (div)
  // the coated area of the tube
  float dPh = rbox(p, phos.xy, phos.z) * camP.z;
  float coat = 1. - ss(-1.5, 1.5, dPh);
  // the unlit phosphor: dark, a little lighter where the room's light falls, a still grain
  vec2 v = uv - vec2(.36, .72);
  vec3 ground = mix(cGround, cLit, ss(1.1, .0, length(v * vec2(res.x / res.y, 1.))) * .7);
  float grain = h12(floor(p * 260.)) - .5;
  ground *= 1. + grain * .16;
  // the beam's light and its bloom
  vec3 Lt = texture(tLight, uv).rgb;
  vec3 near = texture(L1, uv).rgb * .5 + texture(L2, uv).rgb * .35 + texture(L3, uv).rgb * .15;
  vec3 mid = texture(L3, uv).rgb * .35 + texture(L4, uv).rgb * .4 + texture(L5, uv).rgb * .25;
  vec3 far = texture(L5, uv).rgb * .45 + texture(L6, uv).rgb * .55;
  vec3 B = Lt + near * bloom + mid * glow + far * haze;
  vec3 light = (cFresh * B.r + cSlow * B.g) * power;
  // the etching on the glass: lit from its edge, and by the trace behind it
  float w = max(.55, .0072 * camG.z);
  float m = etch(g, camG.z, w);
  vec3 sc = texture(L2, uv).rgb * .6 + texture(L3, uv).rgb * .4;
  vec3 etchLight = m * (cScale * illum + (cFresh * sc.r + cSlow * sc.g) * scatter * power);
  vec3 col = ground * coat + light * coat + etchLight * coat;
  // tone: cores burn towards white
  col = 1. - exp(-col * expo);
  float lum = max(col.r, max(col.g, col.b));
  col = mix(col, cHot, ss(.86, 1.2, lum + (B.r * power) * .02) * .35);
  // the faceplate: a broad soft reflection that stays put while the glass moves under it,
  // darker towards the tube's corners
  float refl = ss(.95, .25, length((uv - vec2(.3, .86)) * vec2(1., 1.6))) * reflect;
  refl += ss(.06, .0, abs(uv.y - .9 + uv.x * .18)) * reflect * .35;
  col += vec3(.75, .85, .82) * refl * coat;
  float dEdge = clamp(-dPh / (phos.y * camP.z), 0., 1.);
  col *= mix(1. - vign, 1., ss(0., .5, dEdge));
  col = pow(max(col, 0.), vec3(1. / 2.2));
  col += (h12(fc + 17.) - .5) / 255.;
  o = vec4(col, 1.);
}`;

// ---------------------------------------------------------------- the pass

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('oscilloscope: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('oscilloscope: EXT_color_buffer_float is not available');
  return gl;
}
function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`oscilloscope: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`oscilloscope: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}
function target(gl, w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}

/** The phosphor's two components for a point of the beam's path `age` seconds old. */
export const TAU = { fresh: 0.045, slow: 0.42, slowK: 0.42 };
export function aged(k, age = 0) {
  const a = Math.max(0, age);
  return [k * Math.exp(-a / TAU.fresh), k * TAU.slowK * Math.exp(-a / TAU.slow)];
}
/** A line the beam keeps redrawing (text, a held figure): steady fresh light and some glow. */
export const steady = k => [k, k * TAU.slowK * 0.8];

/**
 * The tube for one scene; call once per size (in a cache keyed by size). Returns S with W, H,
 * I (instrument()), begin(), line(), path(), dot(), toPx(), scale(), energy() and end().
 */
export function scope(canvas, { width: W, height: H } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const P = { seg: program(gl, SEG_VS, SEG_FS), down: program(gl, VS, DOWN), blur: program(gl, VS, BLUR), comp: program(gl, VS, COMP) };
  const tri = gl.createVertexArray(); gl.bindVertexArray(tri);
  const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const sv = gl.createVertexArray(); gl.bindVertexArray(sv);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
  gl.bindVertexArray(null);
  const light = target(gl, W, H);
  const levels = [2, 4, 8, 16, 32, 64].map(k => {
    const w = Math.max(1, Math.ceil(W / k)), h = Math.max(1, Math.ceil(H / k));
    return { a: target(gl, w, h), b: target(gl, w, h) };
  });
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = tg => {
    if (tg) { gl.bindFramebuffer(gl.FRAMEBUFFER, tg.f); gl.viewport(0, 0, tg.w, tg.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const sync = new Uint8Array(4);
  let data = new Float32Array(12 * 32768), n = 0, energy = 0, ex = 0, ey = 0;
  const I = instrument(W, H);
  let cam = { x: I.cam.x, y: I.cam.y, zoom: 1 };

  /** px per division on plane z with the current camera (a pinhole D0 / zoom in front of the glass). */
  const kz = (z = PHOS) => I.px * D0 / (D0 / cam.zoom + z);
  const toPx = (x, y, z = PHOS) => { const k = kz(z); return [W / 2 + (x - cam.x) * k, H / 2 - (y - cam.y) * k]; };

  function push(ax, ay, bx, by, fa, fb, sa, sb, df, ds, sig, halo) {
    if (n * 12 + 12 > data.length) { const d2 = new Float32Array(data.length * 2); d2.set(data); data = d2; }
    const o = n * 12;
    data[o] = ax; data[o + 1] = ay; data[o + 2] = bx; data[o + 3] = by;
    data[o + 4] = fa; data[o + 5] = fb; data[o + 6] = sa; data[o + 7] = sb;
    data[o + 8] = df; data[o + 9] = ds; data[o + 10] = sig; data[o + 11] = halo;
    n++;
  }
  const margin = 40;
  const off = (x, y) => x < -margin || y < -margin || x > W + margin || y > H + margin;

  const S = {
    W, H, I, F: I.F, u: Math.min(W, H) / 100,
    get cam() { return cam; },
    scale: kz, toPx,
    /** Starts a frame with the camera {x, y, zoom} (divisions; zoom 1 frames the instrument). */
    begin(time, c = {}) {
      cam = { x: c.x ?? I.cam.x, y: c.y ?? I.cam.y, zoom: c.zoom ?? 1 };
      n = 0; energy = 0; ex = 0; ey = 0;
    },
    /**
     * Explicit light along a polyline on the phosphor: points [x, y, fresh, slow] in divisions
     * with peak densities (a line of density 1 is about as bright as a written letter).
     * `sig` scales the spot, `halo` is the halo's share.
     */
    path(pts, { sig = 1, halo = 0.16 } = {}) {
      if (pts.length < 2) return;
      const k = kz(PHOS), sg = Math.max(0.55, SIG * k * sig);
      let [ax, ay] = toPx(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const [bx, by] = toPx(b[0], b[1]);
        if (!(a[2] + a[3] + b[2] + b[3] > 1e-4) || (off(ax, ay) && off(bx, by)) || !Number.isFinite(bx + by)) { ax = bx; ay = by; continue; }
        push(ax, ay, bx, by, a[2], b[2], a[3], b[3], 0, 0, sg, halo);
        const L = Math.hypot(bx - ax, by - ay);
        const e = (a[2] + b[2] + a[3] + b[3]) * 0.5 * L;
        energy += e; ex += e * (ax + bx) / 2; ey += e * (ay + by) / 2;
        ax = bx; ay = by;
      }
    },
    /** A dot: energy e in divisions of equivalent line, split into fresh and slow light. */
    dot(x, y, e, { fresh = 1, slow = 0.3, sig = 1, halo = 0.2 } = {}) {
      const [px, py] = toPx(x, y);
      if (off(px, py) || !(e > 0)) return;
      const k = kz(PHOS), sg = Math.max(0.55, SIG * k * sig);
      push(px, py, px, py, 0, 0, 0, 0, e * k * fresh, e * k * slow, sg, halo);
      energy += e * k; ex += e * k * px; ey += e * k * py;
    },
    /**
     * A stroke the beam writes and keeps redrawing: density k along it, the beam slowing into
     * corners and resting at the ends (bright beads). `age` > 0 dims it into the afterglow;
     * `boost` adds fresh light (a stroke just written).
     */
    line(pts, { k = 1, age = 0, boost = 0, ends = 0.05, corners = 0.035, sig = 1, halo = 0.16, slowK = 1 } = {}) {
      if (!pts || !pts.length) return;
      const [f0, s0] = age > 0 ? aged(k, age) : steady(k);
      const f = f0 * (1 + boost), s = s0 * slowK;
      if (pts.length === 1) { S.dot(pts[0][0], pts[0][1], ends * 2.4 * k, { fresh: f / Math.max(k, 1e-6), slow: s / Math.max(k, 1e-6), sig }); return; }
      // speed: slower near the ends of the stroke (the beam accelerates away from a rest)
      const len = [0];
      for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const Lt = len[len.length - 1], ramp = 0.06;
      const out = pts.map((p, i) => {
        const e = Math.exp(-len[i] / ramp) + Math.exp(-(Lt - len[i]) / ramp);
        const m = 1 + 0.7 * e;
        return [p[0], p[1], f * m, s * m];
      });
      S.path(out, { sig, halo });
      const kk = f / Math.max(k, 1e-6), kS = s / Math.max(k, 1e-6);
      if (ends > 0) {
        S.dot(pts[0][0], pts[0][1], ends * k, { fresh: kk, slow: kS, sig });
        S.dot(pts[pts.length - 1][0], pts[pts.length - 1][1], ends * k, { fresh: kk, slow: kS, sig });
      }
      if (corners > 0) for (let i = 1; i < pts.length - 1; i++) {
        const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1];
        const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
        if (la < 1e-6 || lb < 1e-6) continue;
        const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))));
        if (turn > 0.5) S.dot(pts[i][0], pts[i][1], corners * k * (turn / Math.PI), { fresh: kk, slow: kS, sig });
      }
    },
    /** Light put on the screen this frame, and where its middle is (px), for the bezel's spill. */
    energy: () => ({ e: energy, x: energy > 0 ? ex / energy : W / 2, y: energy > 0 ? ey / energy : H / 2 }),
    count: () => n,
    /** Draws the frame. */
    end(time, look = {}) {
      const o = { ...LOOK, ...look };
      gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (n) {
        gl.useProgram(P.seg.p); gl.uniform2f(P.seg.U.res, W, H);
        gl.bindVertexArray(sv); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 12), gl.DYNAMIC_DRAW);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      let src = light;
      levels.forEach(lv => {
        gl.useProgram(P.down.p); bind(0, src.t);
        gl.uniform1i(P.down.U.src, 0); gl.uniform2f(P.down.U.px, 0.5 / src.w, 0.5 / src.h); gl.uniform2f(P.down.U.dst, lv.a.w, lv.a.h);
        pass(lv.a);
        gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.src, 0); gl.uniform2f(P.blur.U.dst, lv.a.w, lv.a.h);
        bind(0, lv.a.t); gl.uniform2f(P.blur.U.dir, 1 / lv.a.w, 0); pass(lv.b);
        bind(0, lv.b.t); gl.uniform2f(P.blur.U.dir, 0, 1 / lv.a.h); pass(lv.a);
        src = lv.a;
      });
      const { p, U } = P.comp; gl.useProgram(p);
      bind(0, light.t); levels.forEach((lv, i) => bind(1 + i, lv.a.t));
      ['tLight', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6'].forEach((nm, i) => gl.uniform1i(U[nm], i));
      gl.uniform2f(U.res, W, H);
      gl.uniform4f(U.camG, cam.x, cam.y, kz(GLASS), 0);
      gl.uniform4f(U.camP, cam.x, cam.y, kz(PHOS), 0);
      gl.uniform4f(U.grat, I.cols / 2, I.rows / 2, I.rows / 2 - 1.5, 0);
      gl.uniform4f(U.phos, (I.phos[2] - I.phos[0]) / 2, (I.phos[3] - I.phos[1]) / 2, 0.42, 0);
      for (const [u, c] of [['cFresh', o.fresh], ['cSlow', o.slow], ['cHot', o.hot], ['cGround', o.ground], ['cLit', o.lit], ['cScale', o.scale]]) gl.uniform3fv(U[u], linear(c));
      for (const k of ['expo', 'bloom', 'glow', 'haze', 'illum', 'scatter', 'reflect', 'vign', 'power']) {
        if (!Number.isFinite(o[k])) throw new Error(`oscilloscope: ${k} is not a number`);
        gl.uniform1f(U[k], o[k]);
      }
      pass(null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
    },
  };
  return S;
}

/** One tube per page, rebuilt when the frame size changes (Studio may switch formats). */
export function tubeFor(cache, canvas, width, height) {
  const key = `${width}x${height}`;
  if (cache.key !== key) { cache.key = key; cache.S = scope(canvas, { width, height }); }
  return cache.S;
}
