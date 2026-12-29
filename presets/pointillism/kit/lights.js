// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * pointillism night: the medium's light. A frame is a dark ground with thousands of round dots
 * of light on it, each one pure colour; the eye mixes neighbours into the colours of things.
 *
 * A scene hands the dots of one frame to `L.dot()` (position, radius, colour, how soft, how much
 * halo) between `L.begin()` and `L.end(time, look)`. One WebGL2 pass then draws them as instanced
 * discs into a half-float light buffer, adding where they overlap: a sharp dot is a bead with a
 * crisp rim and a faint halo, a soft dot is the disc a lens makes of a point out of focus (flat,
 * a little brighter at the rim). Only light above a threshold is blurred into a pyramid, so the
 * bright dots bloom and the moon has a haze while the dim dots of the night sky stay separate
 * points and never turn to fog. The ground is laid under it all as a deep gradient, a tone curve
 * burns the brightest cores to white while their edges keep their colour, and a fine grain
 * steps twelve times a second. Everything is a pure function of the dots and the time.
 */

// ---------------------------------------------------------------- colour

/** sRGB hex → linear [r, g, b]. */
export function linear(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [16, 8, 0].map(s => Math.pow(((n >> s) & 255) / 255, 2.2));
}
const cache = new Map();
/** linear() with a cache (dots look their colours up every frame). */
export const lin = hex => { let c = cache.get(hex); if (!c) { c = linear(hex); cache.set(hex, c); } return c; };

// ---------------------------------------------------------------- shaders

const QUAD_VS = `#version 300 es
layout(location = 0) in vec2 q;
layout(location = 1) in vec4 a;   // x, y (px, y down), radius (px), softness 0…1
layout(location = 2) in vec4 b;   // linear colour × energy, halo
uniform vec2 res;
out vec2 vQ; out vec4 vB; out float vSoft; out float vAA;
void main() {
  float r = max(a.z, .8);
  // Include the complete antialiased edge even for an unglazed dab.
  float m = 1. + max(b.w * 1.3, min(.6, 1.1 / r + .14)) + a.w * .08;
  vQ = q * m;
  // a dot smaller than a pixel keeps its light: drawn a little larger, a little dimmer
  vB = vec4(b.rgb * min(1., (a.z * a.z) / (r * r)), b.w);
  vSoft = a.w;
  vAA = 1.1 / r;
  vec2 p = a.xy + q * r * m;
  gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
}`;
const QUAD_FS = `#version 300 es
precision highp float;
in vec2 vQ; in vec4 vB; in float vSoft; in float vAA;
out vec4 o;
void main() {
  float aa = clamp(vAA, .02, .6);
  // A loaded brush gives a resolved mark a pressed shoulder and two
  // bristle tracks. Hue sets the stroke direction independently of motion.
  float load = (1. - smoothstep(.13, .52, aa)) * (1. - vSoft);
  vec2 axis = vec2(1., (vB.r - vB.b) / max(.0001, vB.r + vB.g + vB.b) * .67);
  axis = normalize(axis);
  vec2 p = vec2(dot(vQ, axis), dot(vQ, vec2(-axis.y, axis.x)));
  float rake = sin(p.y * 10. + p.x * p.x * 2.);
  float stretch = 1. + load * .096;
  float d = length(p * vec2(1. / stretch, stretch)) + load * .037 * rake;
  d = max(d, 0.);
  // a bead: a crisp disc, a touch brighter in the middle
  float bead = (1. - smoothstep(1. - aa, 1. + aa, d)) * (1.12 - .3 * d * d);
  // out of focus: a flat disc with a soft edge and a brighter rim
  float edge = max(aa * 1.4, .2);
  float disc = (1. - smoothstep(1. - edge, 1., d)) * (.62 + .5 * smoothstep(.45, .93, d));
  // A shallow crescent on the lit edge gives resolved dots the body of
  // a dab of paint. Subpixel lights retain the original energy integral.
  float crescent = exp(-12. * dot(vQ + vec2(.37, .4), vQ + vec2(.37, .4)));
  bead *= 1. + (1. - smoothstep(.19, .48, aa)) * (.34 * crescent - .03);
  bead *= 1. + load * (.12 * rake - .11 * p.y);
  float core = mix(bead, disc, vSoft);
  float halo = vB.a * exp(-dot(vQ, vQ) * 2.4) * (1. - vSoft) * .55;
  o = vec4(vB.rgb * (core + halo), 1.);
}`;
const VS = `#version 300 es
layout(location = 0) in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;
// halves a level: four bilinear taps; the first one keeps only light above the threshold
const DOWN = HEAD + `uniform sampler2D src; uniform vec2 px; uniform vec2 dst; uniform float thr;
vec3 T(vec3 c) { float l = max(c.r, max(c.g, c.b)); return c * max(l - thr, 0.) / max(l, 1e-4); }
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = T(texture(src, uv + vec2(-px.x, -px.y)).rgb) + T(texture(src, uv + vec2(px.x, -px.y)).rgb)
         + T(texture(src, uv + vec2(-px.x, px.y)).rgb) + T(texture(src, uv + vec2(px.x, px.y)).rgb);
  o = vec4(c * .25, 1.);
}`;
// a 9-tap Gaussian along one axis, in five bilinear fetches
const BLUR = HEAD + `uniform sampler2D src; uniform vec2 dir; uniform vec2 dst;
void main() {
  vec2 uv = gl_FragCoord.xy / dst;
  vec3 c = texture(src, uv).rgb * .2270270;
  c += (texture(src, uv + dir * 1.3846154).rgb + texture(src, uv - dir * 1.3846154).rgb) * .3162162;
  c += (texture(src, uv + dir * 3.2307692).rgb + texture(src, uv - dir * 3.2307692).rgb) * .0702703;
  o = vec4(c, 1.);
}`;
const COMP = HEAD + `uniform sampler2D tLight, L1, L2, L3, L4, L5, L6;
uniform vec2 res; uniform float t, expo, bloom, glow, haze, grain, vign, lift;
uniform vec3 gTop, gBot, gGlow; uniform vec3 glowAt;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 fc = gl_FragCoord.xy, uv = fc / res;
  // the ground: deep at the top, a little warmer low down, and a faint glow where the scene says
  vec3 g = mix(gBot, gTop, smoothstep(0., 1., uv.y));
  vec2 q = (uv - glowAt.xy) * vec2(res.x / res.y, 1.);
  g += gGlow * exp(-dot(q, q) / max(glowAt.z * glowAt.z, 1e-4));
  vec3 L = texture(tLight, uv).rgb;
  vec3 near = texture(L1, uv).rgb * .5 + texture(L2, uv).rgb * .35 + texture(L3, uv).rgb * .15;
  vec3 mid = texture(L3, uv).rgb * .35 + texture(L4, uv).rgb * .4 + texture(L5, uv).rgb * .25;
  vec3 far = texture(L5, uv).rgb * .45 + texture(L6, uv).rgb * .55;
  // Roll off overlapping halos in dense passages so warm dots stay gold + subtle warm-red halation.
  vec3 halo = near * bloom * 1.15 + mid * glow * 1.15 + far * haze * 1.2;
  vec3 col = g * lift + L + halo / (1. + .55 * max(halo.r, max(halo.g, halo.b))) + far * vec3(1.0, .34, .12) * haze * .22;
  // Blend AgX with exponential curve so incandescent light dots burn creamy gold without losing hue.
  vec3 expC = 1. - exp(-col * expo);
  const mat3 ins = mat3(.842479,.042328,.042376, .078434,.878469,.078434, .079224,.079166,.879143);
  const mat3 outm = mat3(1.196879,-.052897,-.052972, -.098021,1.151903,-.098043, -.099030,-.098961,1.151074);
  vec3 x = max(ins * max(col * expo, 0.), vec3(1e-6));
  x = clamp((log2(x) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = x * x, x4 = x2 * x2;
  vec3 agxC = clamp(outm * (15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232), 0., 1.);
  vec2 v = uv - .5; v.x *= res.x / res.y;
  float vigK = 1. - (vign * 1.1) * smoothstep(.40, 1.2, length(v));
  col = mix(pow(clamp(expC * vigK, 0., 1.), vec3(1. / 2.2)), agxC * vigK, .60);
  float gr = h12(fc + vec2(floor(t * 12.) * 37.1, floor(t * 12.) * 11.7)) + h12(fc + vec2(floor(t * 12.) * 13.7, 7.1)) - 1.;
  col += gr * (grain * .72 * (.35 + col) + .45 / 255.);
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

// ---------------------------------------------------------------- the pass

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('pointillism: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('pointillism: EXT_color_buffer_float is not available');
  return gl;
}
function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`pointillism: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`pointillism: ${gl.getProgramInfoLog(p)}`);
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

/** The look of the night; scenes override single values. */
export const LOOK = {
  expo: 1.15, bloom: 0.8, glow: 0.42, haze: 0.3, thr: 0.45, grain: 0.03, vign: 0.42, lift: 1,
  top: '#05060f', bottom: '#0d0b21', glowColour: '#1a1030', glowAt: [0.5, 0.3, 0.0],
};

/**
 * The night for one scene; call once (in `once()`). Returns L with W, H, u (1 vmin in px),
 * F ({wide, tall, square}), begin(), dot(x, y, r, rgb, k, soft, halo), count() and
 * end(time, look) that draws the frame.
 */
export function lights(canvas, { width: W, height: H } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const P = { dots: program(gl, QUAD_VS, QUAD_FS), down: program(gl, VS, DOWN), blur: program(gl, VS, BLUR), comp: program(gl, VS, COMP) };
  // the full-screen triangle
  const tri = gl.createVertexArray(); gl.bindVertexArray(tri);
  const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // the dots: a quad, and one instance (8 floats) per dot
  const dv = gl.createVertexArray(); gl.bindVertexArray(dv);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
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
  let data = new Float32Array(8 * 65536), n = 0;
  const u = Math.min(W, H) / 100, aspect = W / H;
  const L = {
    W, H, u, F: { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 },
    begin() { n = 0; },
    count: () => n,
    /**
     * One dot: centre (x, y) in px, radius r px, linear colour rgb ([r, g, b]) times energy k,
     * softness 0 (a sharp bead) … 1 (a soft disc out of focus), halo (the faint glow round a
     * sharp bead, 0…1). Off-screen and dark dots are dropped.
     */
    dot(x, y, r, rgb, k = 1, soft = 0, halo = 0.35) {
      // (written so that a NaN anywhere drops the dot: one would spread through the bloom)
      if (!(k > 0.0005) || !(r > 0)) return;
      const m = r * (1 + Math.max(.18, halo * 1.3) + .08 * soft) + 2;
      if (!(x >= -m && y >= -m && x <= W + m && y <= H + m)) return;
      if (!(rgb[0] + rgb[1] + rgb[2] >= 0) || !(soft >= 0)) return;
      if (n * 8 + 8 > data.length) { const d2 = new Float32Array(data.length * 2); d2.set(data); data = d2; }
      const o = n * 8;
      data[o] = x; data[o + 1] = y; data[o + 2] = r; data[o + 3] = soft;
      data[o + 4] = rgb[0] * k; data[o + 5] = rgb[1] * k; data[o + 6] = rgb[2] * k; data[o + 7] = halo;
      n++;
    },
    /** Draws the frame: the dots, their bloom, the ground under them, the tone and the grain. */
    end(time, look = {}) {
      const o = { ...LOOK, ...look };
      // the dots, added up in linear light
      gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (n) {
        gl.useProgram(P.dots.p); gl.uniform2f(P.dots.U.res, W, H);
        gl.bindVertexArray(dv); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.DYNAMIC_DRAW);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      // the bright part of it blurred into a pyramid
      let src = light;
      levels.forEach((lv, i) => {
        gl.useProgram(P.down.p); bind(0, src.t);
        gl.uniform1i(P.down.U.src, 0); gl.uniform2f(P.down.U.px, 1 / src.w, 1 / src.h); gl.uniform2f(P.down.U.dst, lv.a.w, lv.a.h);
        gl.uniform1f(P.down.U.thr, i === 0 ? o.thr : 0);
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
      for (const k of ['expo', 'bloom', 'glow', 'haze', 'grain', 'vign', 'lift']) {
        if (!Number.isFinite(o[k])) throw new Error(`pointillism: ${k} is not a number`);
        gl.uniform1f(U[k], o[k]);
      }
      gl.uniform1f(U.t, time);
      gl.uniform3fv(U.gTop, lin(o.top)); gl.uniform3fv(U.gBot, lin(o.bottom)); gl.uniform3fv(U.gGlow, lin(o.glowColour));
      // glowAt: [x, y from the top, radius] as shares of the height
      gl.uniform3f(U.glowAt, o.glowAt[0], 1 - o.glowAt[1], o.glowAt[2]);
      pass(null);
      // drawn in software, the picture can still be on its way when the frame is captured:
      // reading one pixel back waits for it
    },
  };
  return L;
}
