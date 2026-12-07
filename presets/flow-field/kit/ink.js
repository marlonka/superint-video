// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * flow-field: the sheet. A frame is a printed chart with thousands of streamlines on it, in one
 * of two inks:
 *
 *   paper  ink on heavy cotton paper: every line adds its colour's density, so lines darken
 *          where they overlap like real ink, and the paper's tooth, fibres and mottle show
 *          between them
 *   night  light on a deep blue-black ground: every line adds light, the bright part of it
 *          blooms, the strongest lines burn toward white
 *
 * A scene draws its printed world (coasts, relief, cartouches) once into a chart layer with
 * `S.chart()` (Canvas2D in world px), then per frame hands its lines to `S.lines()` and draws
 * with `S.end()`. One WebGL2 pass lays the lines as anti-aliased ribbons that swell and taper
 * (no double ink at the joints), then composites paper, chart and ink, or ground, chart and
 * light with bloom. A camera (centre, zoom, a little turn) moves the whole sheet together:
 * world px → screen px with `S.at()`. The paper is fixed to the world, never to the screen, so
 * nothing shimmers when the camera moves; nothing in the sheet changes unless the field does.
 *
 *   const S = sheet(canvas, { width, height, mode: 'paper' })
 *   S.chart({ x, y, w, h }, ctx => { ... }, { key: 'coast' })
 *   S.camera(x, y, zoom, turn); S.begin(); S.lines(L, style); S.end(time)
 */
import { clamp } from './field.js';

// ---------------------------------------------------------------- colour

/** sRGB hex → linear [r, g, b]. */
export function linear(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [16, 8, 0].map(s => Math.pow(((n >> s) & 255) / 255, 2.2));
}
const lcache = new Map();
export const lin = hex => { let c = lcache.get(hex); if (!c) { c = linear(hex); lcache.set(hex, c); } return c; };

/**
 * A colour ramp over values: stops [[value, '#hex'], …] in rising order. `stepped` keeps each
 * band one colour (thresholds that mean something: wind grades, limits); otherwise it blends.
 * Returns {at(v) → linear rgb, hex(v) → '#hex', stops}.
 */
export function ramp(stops, { stepped = false } = {}) {
  const L = stops.map(([v, h]) => [v, lin(h), h]);
  const at = v => {
    if (v <= L[0][0]) return L[0][1];
    for (let i = 1; i < L.length; i++) {
      if (v < L[i][0]) {
        if (stepped) return L[i - 1][1];
        const t = (v - L[i - 1][0]) / (L[i][0] - L[i - 1][0]), a = L[i - 1][1], b = L[i][1];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
    }
    return L[L.length - 1][1];
  };
  const band = v => { let k = 0; for (let i = 0; i < L.length; i++) if (v >= L[i][0]) k = i; return k; };
  return { at, band, hex: v => L[band(v)][2], stops: L };
}

// ---------------------------------------------------------------- shaders

const LINE_VS = `#version 300 es
layout(location = 0) in vec2 p;
layout(location = 1) in vec2 e;   // across (px from the centre line), half width (px)
layout(location = 2) in vec4 c;   // colour (density on paper, light at night), alpha
uniform vec2 res;
out vec2 vE; out vec4 vC;
void main() {
  vE = e; vC = c;
  gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
}`;
const LINE_FS = `#version 300 es
precision highp float;
in vec2 vE; in vec4 vC;
out vec4 o;
void main() {
  // a ribbon thinner than a pixel keeps its weight: drawn a pixel wide, lighter
  float hw = max(vE.y, .55);
  float cov = clamp(hw + .5 - abs(vE.x), 0., 1.) * min(1., vE.y / .55);
  float a = vC.a * cov;
  o = vec4(vC.rgb * a, a);
}`;
const VS = `#version 300 es
layout(location = 0) in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
const DOWN = HEAD + `uniform sampler2D src; uniform vec2 px; uniform vec2 dst; uniform float thr;
vec3 T(vec3 c) { float l = max(c.r, max(c.g, c.b)); return c * max(l - thr, 0.) / max(l, 1e-4); }
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = T(texture(src, uv + vec2(-px.x, -px.y)).rgb) + T(texture(src, uv + vec2(px.x, -px.y)).rgb)
         + T(texture(src, uv + vec2(-px.x, px.y)).rgb) + T(texture(src, uv + vec2(px.x, px.y)).rgb);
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
const COMP = HEAD + `uniform sampler2D tInk, tChart, L1, L2, L3, L4, L5;
uniform vec2 res; uniform float night, u, inkK, vign, bloom, glow, expo, hasChart, fibre;
uniform vec3 paper, paperDeep, gTop, gBot;
uniform vec3 w2a, w2b;          // world = (dot(w2a, [x, y, 1]), dot(w2b, [x, y, 1])) for screen x, y (y down)
uniform vec4 chartBox;          // world x, y, w, h of the chart layer
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + 13.1; a *= .5; } return s; }
void main() {
  vec2 fc = gl_FragCoord.xy, sp = vec2(fc.x, res.y - fc.y), uv = fc / res;
  vec3 w3 = vec3(sp, 1.);
  vec2 wp = vec2(dot(w2a, w3), dot(w2b, w3));     // world px
  vec2 q = wp / u;                                 // world vmin
  vec3 ink = texture(tInk, uv).rgb;
  vec3 ch = vec3(night > .5 ? 0. : 1.);
  if (hasChart > .5) {
    vec2 cu = (wp - chartBox.xy) / chartBox.zw;
    if (cu.x >= 0. && cu.y >= 0. && cu.x <= 1. && cu.y <= 1.) ch = pow(texture(tChart, cu).rgb, vec3(2.2));
  }
  vec2 v = uv - .5; v.x *= res.x / res.y;
  float vg = 1. - vign * smoothstep(.35, 1.25, length(v));
  vec3 col;
  if (night < .5) {
    // cotton paper: a slow cloud in the sizing, long fibres along the sheet, a fine tooth lit from the upper left
    float cloud = fb(q * .11) - .5;
    float fib = fb(vec2(q.x * .45 + q.y * .12, q.y * 2.6)) - .5;
    float t0 = vn(q * 3.1), t1 = vn(q * 3.1 + vec2(.23, .23));
    float tooth = (t0 - t1) * .9 + (vn(q * 7.3) - .5) * .5;
    vec3 pa = mix(paper, paperDeep, clamp(.5 + cloud * 1.4, 0., 1.));
    pa *= 1. + fib * .028 * fibre + tooth * .035 * fibre;
    // the ink sinks into the paper: a touch of the tooth breaks it up
    vec3 dens = ink * inkK * (1. - .12 * fibre * clamp(tooth * 2. + .5, 0., 1.));
    col = pa * ch * exp(-dens);
    col *= vg;
  } else {
    vec3 g = mix(gBot, gTop, smoothstep(0., 1., uv.y));
    g *= 1. + (fb(q * .07) - .5) * .25;
    vec3 near = texture(L1, uv).rgb * .55 + texture(L2, uv).rgb * .45;
    vec3 mid = texture(L3, uv).rgb * .5 + texture(L4, uv).rgb * .5;
    vec3 far = texture(L5, uv).rgb;
    vec3 c = g + ch + ink + near * bloom + mid * glow + far * glow * .6;
    col = 1. - exp(-c * expo);
    col *= vg;
  }
  col = pow(max(col, 0.), vec3(1. / 2.2));
  col += (h12(fc) - .5) / 255.;   // dither, fixed to the screen: no banding, no shimmer
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

// ---------------------------------------------------------------- GL plumbing

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('flow-field: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('flow-field: EXT_color_buffer_float is not available');
  return gl;
}
function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`flow-field: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`flow-field: ${gl.getProgramInfoLog(p)}`);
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

/** The look of the two inks; scenes override single values in S.end(time, look). */
export const LOOKS = {
  paper: { paper: '#efe7d4', paperDeep: '#e4d8bd', inkK: 1, vign: 0.16, fibre: 1 },
  night: { top: '#050913', bottom: '#0b1525', inkK: 1, vign: 0.34, bloom: 0.55, glow: 0.35, thr: 0.12, expo: 1.25, fibre: 0 },
};

/**
 * The sheet for one scene; call once per size (in `once()`). Returns S with W, H, u (1 vmin in
 * px), F ({wide, tall, square}), mode, camera(), at(), back(), chart(), begin(), lines(), path(),
 * dot() and end().
 */
export function sheet(canvas, { width: W, height: H, mode = 'paper' } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const night = mode === 'night';
  const P = { line: program(gl, LINE_VS, LINE_FS), down: program(gl, VS, DOWN), blur: program(gl, VS, BLUR), comp: program(gl, VS, COMP) };
  const tri = gl.createVertexArray(); gl.bindVertexArray(tri);
  const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const lv = gl.createVertexArray(); gl.bindVertexArray(lv);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
  const ebo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bindVertexArray(null);
  const ink = target(gl, W, H);
  const levels = night ? [2, 4, 8, 16, 32].map(k => {
    const w = Math.max(1, Math.ceil(W / k)), h = Math.max(1, Math.ceil(H / k));
    return { a: target(gl, w, h), b: target(gl, w, h) };
  }) : [];
  const chartTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, chartTex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = tg => {
    if (tg) { gl.bindFramebuffer(gl.FRAMEBUFFER, tg.f); gl.viewport(0, 0, tg.w, tg.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); }
    gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const sync = new Uint8Array(4);
  let vdata = new Float32Array(8 * 262144), idata = new Uint32Array(6 * 262144), nv = 0, ni = 0;
  const grow = (v, i) => {
    if ((nv + v) * 8 > vdata.length) { const d = new Float32Array(Math.max(vdata.length * 2, (nv + v) * 8)); d.set(vdata); vdata = d; }
    if (ni + i > idata.length) { const d = new Uint32Array(Math.max(idata.length * 2, ni + i)); d.set(idata); idata = d; }
  };
  const u = Math.min(W, H) / 100, aspect = W / H;
  let chartBox = null, chartKey = null;
  // camera: world (x, y) at the screen centre, zoom, turn (radians)
  const cam = { x: W / 2, y: H / 2, z: 1, r: 0, c: 1, s: 0 };
  // scratch for one line's screen points
  let sx = new Float32Array(4096), sy = new Float32Array(4096);

  const S = {
    W, H, u, mode, night, gl,
    F: { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 },
    cam,
    /** Puts world (x, y) at the screen centre, magnified by zoom, turned by `turn` radians. */
    camera(x = W / 2, y = H / 2, zoom = 1, turn = 0) {
      cam.x = x; cam.y = y; cam.z = zoom; cam.r = turn; cam.c = Math.cos(turn); cam.s = Math.sin(turn);
      return S;
    },
    /** World px → screen px. */
    at(x, y) {
      const dx = (x - cam.x) * cam.z, dy = (y - cam.y) * cam.z;
      return [W / 2 + dx * cam.c - dy * cam.s, H / 2 + dx * cam.s + dy * cam.c];
    },
    /** Screen px → world px. */
    back(px, py) {
      const dx = (px - W / 2) / cam.z, dy = (py - H / 2) / cam.z;
      return [cam.x + dx * cam.c + dy * cam.s, cam.y - dx * cam.s + dy * cam.c];
    },
    /**
     * The printed world under the lines: `draw(ctx)` paints in world px over `box` (paper white
     * where nothing is printed; black at night, where it adds light). Drawn again only when
     * `key` changes. `scale` texels per world px (1.5 keeps it crisp under a push-in).
     */
    chart(box, draw, { key = 'chart', scale = 1.5 } = {}) {
      if (key === chartKey) return S;
      const tw = Math.min(4096, Math.ceil(box.w * scale)), th = Math.min(4096, Math.ceil(box.h * scale));
      const sc = Math.min(tw / box.w, th / box.h);
      const cv = new OffscreenCanvas(tw, th), ctx = cv.getContext('2d');
      ctx.fillStyle = night ? '#000' : '#fff'; ctx.fillRect(0, 0, tw, th);
      ctx.setTransform(sc, 0, 0, sc, -box.x * sc, -box.y * sc);
      draw(ctx, sc);
      gl.bindTexture(gl.TEXTURE_2D, chartTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D);
      chartBox = box; chartKey = key;
      return S;
    },
    begin() { nv = 0; ni = 0; return S; },
    /**
     * One polyline in world px as a ribbon: pts [x, y, …] (flat), and per point (or one value
     * for all) half width `w` in screen px, alpha `a`, colour `rgb` (linear). On paper the
     * colour is ink: its density is what goes down.
     */
    path(pts, { w = 1, a = 1, rgb = [0, 0, 0] } = {}) {
      const n = pts.length / 2;
      if (n < 2) return S;
      const W1 = typeof w === 'number' ? () => w : i => w[i], A1 = typeof a === 'number' ? () => a : i => a[i];
      const C1 = Array.isArray(rgb[0]) ? i => rgb[i] : () => rgb;
      return S.strip(n, i => pts[i * 2], i => pts[i * 2 + 1], W1, A1, C1);
    },
    /**
     * The workhorse: a ribbon through n points given by accessor functions (world x, y; half
     * width px; alpha; linear rgb). Used by path() and lines().
     */
    strip(n, fx, fy, fw, fa, fc) {
      if (n < 2) return S;
      if (n > sx.length) { sx = new Float32Array(n * 2); sy = new Float32Array(n * 2); }
      for (let i = 0; i < n; i++) {
        const dx = (fx(i) - cam.x) * cam.z, dy = (fy(i) - cam.y) * cam.z;
        sx[i] = W / 2 + dx * cam.c - dy * cam.s; sy[i] = H / 2 + dx * cam.s + dy * cam.c;
      }
      grow(n * 2, (n - 1) * 6);
      const v0 = nv;
      for (let i = 0; i < n; i++) {
        const i0 = i > 0 ? i - 1 : i, i1 = i < n - 1 ? i + 1 : i;
        let tx = sx[i1] - sx[i0], ty = sy[i1] - sy[i0];
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const hw = fw(i), e = hw + 1.2, a = fa(i), c = fc(i);
        const nxp = -ty * e, nyp = tx * e;
        let o = nv * 8;
        vdata[o] = sx[i] + nxp; vdata[o + 1] = sy[i] + nyp; vdata[o + 2] = e; vdata[o + 3] = hw;
        vdata[o + 4] = night ? c[0] : -Math.log(Math.max(c[0], 0.004)); vdata[o + 5] = night ? c[1] : -Math.log(Math.max(c[1], 0.004)); vdata[o + 6] = night ? c[2] : -Math.log(Math.max(c[2], 0.004)); vdata[o + 7] = a;
        o += 8;
        vdata[o] = sx[i] - nxp; vdata[o + 1] = sy[i] - nyp; vdata[o + 2] = -e; vdata[o + 3] = hw;
        vdata[o + 4] = vdata[o - 4]; vdata[o + 5] = vdata[o - 3]; vdata[o + 6] = vdata[o - 2]; vdata[o + 7] = a;
        nv += 2;
      }
      for (let i = 0; i < n - 1; i++) {
        const a = v0 + i * 2;
        idata[ni++] = a; idata[ni++] = a + 1; idata[ni++] = a + 2;
        idata[ni++] = a + 1; idata[ni++] = a + 3; idata[ni++] = a + 2;
      }
      return S;
    },
    /** A round dot (a bead on a track, a pin) in world px, radius r in screen px. */
    dot(x, y, r, rgb, a = 1) {
      const k = 10, pts = [];
      for (let i = 0; i <= k; i++) pts.push(x - r / cam.z + (2 * r / cam.z) * i / k, y);
      // a disc as a ribbon whose half width follows the circle
      return S.strip(k + 1, i => pts[i * 2], i => pts[i * 2 + 1], i => Math.max(0.01, r * Math.sqrt(Math.max(0, 1 - Math.pow(2 * i / k - 1, 2)))), () => a, () => rgb);
    },
    /**
     * Streamlines (from field.js `streams`) with a style:
     *   color(v) → linear rgb, by the free field's speed (or `value(l, p)` for something else)
     *   width(v) → half width px; alpha: base alpha; crowd: per-point factors from crowding()
     *   grow(l) → 0…1 how much of line l is drawn, from its seed out (1 = all)
     *   pulse: {clock, len, size, k, w, rgb, by}: strokes running along the lines downstream;
     *          clock advances in travel time, len is the spacing, size the share each stroke takes,
     *          by(v) → 0…1 how strongly they show by speed (faint in calm air)
     *   head: lines grow from their first point (upstream end) instead of out of their seed
     *   calm: [v0, v1] lines fade below v1 and vanish at v0 (an eye opens by fading)
     *   mask(x, y, p) → 0…1 (keep lines off type or out of a cartouche; p is the point index)
     */
    lines(L, st) {
      const { X, Y, V, T, per, steps, seeds: SD } = L;
      const Q = L.Q || V;
      const color = st.color, width = st.width || (() => 0.6), base = st.alpha ?? 0.8;
      const crowd = st.crowd, growF = st.grow, pulse = st.pulse, calm = st.calm, mask = st.mask, value = st.value;
      const pD = pulse ? pulse.size ?? 0.35 : 0;
      for (let l = 0; l < L.n; l++) {
        const g = growF ? clamp(growF(l, SD[l * 3], SD[l * 3 + 1])) : 1;
        if (g <= 0.002) continue;
        // lines grow from their seed both ways, or (head) from their first point downstream
        const span = Math.max(1, Math.round(g * (st.head ? per - 1 : steps)));
        const k0 = st.head ? 0 : steps - span, k1 = st.head ? span : steps + span, n = k1 - k0 + 1, o = l * per + k0;
        const ph = SD[l * 3 + 2];
        S.strip(n,
          i => X[o + i], i => Y[o + i],
          i => {
            const p = o + i, s = (i / (n - 1)), taper = 0.55 + 0.45 * Math.sin(Math.PI * s);
            let w = width(Q[p]) * taper;
            if (pulse) { const f = pfrac(T[p], pulse, ph); if (f < pD) w += (pulse.w ?? 0.6) * prof(f, pD); }
            return w;
          },
          i => {
            const p = o + i, s = i / (n - 1);
            let a = base * Math.pow(Math.sin(Math.PI * s), 0.7);
            if (crowd) a *= crowd[p];
            if (calm) a *= clamp((V[p] - calm[0]) / (calm[1] - calm[0]));
            if (mask) a *= mask(X[p], Y[p], p);
            if (pulse) { const f = pfrac(T[p], pulse, ph); if (f < pD) a = Math.min(1, a + (pulse.k ?? 0.5) * (pulse.by ? pulse.by(Q[p]) : 1) * prof(f, pD) * a / Math.max(base, 0.01)); }
            return a;
          },
          i => {
            const p = o + i, c = color(value ? value(l, p) : Q[p]);
            if (pulse && pulse.rgb) { const f = pfrac(T[p], pulse, ph); if (f < pD) { const t = prof(f, pD) * (pulse.by ? pulse.by(Q[p]) : 1); return [c[0] + (pulse.rgb[0] - c[0]) * t, c[1] + (pulse.rgb[1] - c[1]) * t, c[2] + (pulse.rgb[2] - c[2]) * t]; } }
            return c;
          });
      }
      return S;
    },
    /** Draws the frame: lines into the ink buffer, then paper (or ground), chart and ink. */
    end(time, look = {}) {
      const o = { ...LOOKS[mode], ...look };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ink.f); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (ni) {
        gl.useProgram(P.line.p); gl.uniform2f(P.line.U.res, W, H);
        gl.bindVertexArray(lv);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, vdata.subarray(0, nv * 8), gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idata.subarray(0, ni), gl.DYNAMIC_DRAW);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
        gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }
      if (night) {
        let src = ink;
        levels.forEach((lv2, i) => {
          gl.useProgram(P.down.p); bind(0, src.t);
          gl.uniform1i(P.down.U.src, 0); gl.uniform2f(P.down.U.px, 1 / src.w, 1 / src.h); gl.uniform2f(P.down.U.dst, lv2.a.w, lv2.a.h);
          gl.uniform1f(P.down.U.thr, i === 0 ? o.thr : 0);
          pass(lv2.a);
          gl.useProgram(P.blur.p); gl.uniform1i(P.blur.U.src, 0); gl.uniform2f(P.blur.U.dst, lv2.a.w, lv2.a.h);
          bind(0, lv2.a.t); gl.uniform2f(P.blur.U.dir, 1 / lv2.a.w, 0); pass(lv2.b);
          bind(0, lv2.b.t); gl.uniform2f(P.blur.U.dir, 0, 1 / lv2.a.h); pass(lv2.a);
          src = lv2.a;
        });
      }
      const { p, U } = P.comp; gl.useProgram(p);
      bind(0, ink.t); bind(1, chartTex);
      gl.uniform1i(U.tInk, 0); gl.uniform1i(U.tChart, 1);
      ['L1', 'L2', 'L3', 'L4', 'L5'].forEach((nm, i) => { bind(2 + i, night ? levels[i].a.t : ink.t); gl.uniform1i(U[nm], 2 + i); });
      gl.uniform2f(U.res, W, H);
      gl.uniform1f(U.night, night ? 1 : 0); gl.uniform1f(U.u, u);
      for (const k of ['inkK', 'vign', 'fibre']) gl.uniform1f(U[k], o[k] ?? 0);
      gl.uniform1f(U.bloom, o.bloom ?? 0); gl.uniform1f(U.glow, o.glow ?? 0); gl.uniform1f(U.expo, o.expo ?? 1);
      gl.uniform1f(U.hasChart, chartBox ? 1 : 0);
      if (chartBox) gl.uniform4f(U.chartBox, chartBox.x, chartBox.y, chartBox.w, chartBox.h);
      gl.uniform3fv(U.paper, lin(o.paper || '#efe7d4')); gl.uniform3fv(U.paperDeep, lin(o.paperDeep || '#e4d8bd'));
      gl.uniform3fv(U.gTop, lin(o.top || '#050913')); gl.uniform3fv(U.gBot, lin(o.bottom || '#0b1525'));
      // screen → world, the inverse of the camera
      const iz = 1 / cam.z;
      gl.uniform3f(U.w2a, cam.c * iz, cam.s * iz, cam.x - (W / 2 * cam.c + H / 2 * cam.s) * iz);
      gl.uniform3f(U.w2b, -cam.s * iz, cam.c * iz, cam.y - (-W / 2 * cam.s + H / 2 * cam.c) * iz);
      pass(null);
      // drawn in software, the frame can still be on its way when it is captured: reading one
      // pixel back waits for it
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sync);
      return S;
    },
  };
  return S;
}

// the running strokes: f = where a point sits in its stroke's cycle (0 tail … size head)
function pfrac(t, P, ph) {
  const f = ((t - P.clock) / P.len + ph) % 1;
  return f < 0 ? f + 1 : f;
}
function prof(f, D) {
  const x = f / D;
  return Math.pow(x, 1.6) * Math.min(1, (1 - x) * 9);
}
