// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The stadium in WebGL2: a floodlit pitch whose grass, mowing stripes, wear and markings are
// worked out per pixel (lines anti-aliased at any distance), LED boards round it, four stands of
// two tiers with a crowd painted once into a mipmapped texture, roofs with strips of floodlights,
// and a night sky. One draw per view into a rectangle of one canvas; players, ball and goals are
// drawn over it in 2D by figures.js with the same camera. A pure function of time and the view.
import { hash, clamp } from './m.js';

const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec3 aCol; layout(location=3) in float aKind;
uniform mat4 uVP;
out vec3 vPos; out vec2 vUv; out vec3 vCol; flat out int vKind;
void main(){ vPos = aPos; vUv = aUv; vCol = aCol; vKind = int(aKind + .5); gl_Position = uVP * vec4(aPos, 1.); }`;

const FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec2 vUv; in vec3 vCol; flat in int vKind;
uniform sampler2D uCrowd; uniform float uTime; uniform vec3 uEye; uniform float uBoard; uniform float uCheer; uniform float uSoft;
out vec4 o;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
// distance to the nearest pitch marking (centre lines), 105 x 68 m
float marks(vec2 p){
  float d = 1e3;
  vec2 q = vec2(abs(p.x), abs(p.y));
  d = min(d, seg(q, vec2(52.5, 0.), vec2(52.5, 34.)));
  d = min(d, seg(q, vec2(0., 34.), vec2(52.5, 34.)));
  d = min(d, seg(q, vec2(0., 0.), vec2(0., 34.)));
  d = min(d, abs(length(p) - 9.15));
  d = min(d, max(length(p) - .16, 0.));
  // penalty and goal areas, spots, arcs
  d = min(d, seg(q, vec2(36., 0.), vec2(36., 20.16)));
  d = min(d, seg(q, vec2(36., 20.16), vec2(52.5, 20.16)));
  d = min(d, seg(q, vec2(47., 0.), vec2(47., 9.16)));
  d = min(d, seg(q, vec2(47., 9.16), vec2(52.5, 9.16)));
  d = min(d, max(length(q - vec2(41.5, 0.)) - .16, 0.));
  float arc = abs(length(q - vec2(41.5, 0.)) - 9.15); if (q.x < 36.) d = min(d, arc);
  float corner = abs(length(q - vec2(52.5, 34.)) - 1.); if (q.x < 52.5 && q.y < 34.) d = min(d, corner);
  return d;
}
vec3 grass(vec2 p){
  float fw = length(fwidth(p));
  float st = mod(floor((p.x + 52.5) / 5.25), 2.);
  float cr = mod(floor((p.y + 34.) / 5.6667), 2.);
  vec3 dark = vec3(.118, .325, .135), light = vec3(.165, .405, .170);
  // the stripes read stronger looking along the mowing direction
  vec3 col = mix(dark, light, .82 * st + .18 * cr);
  float n1 = fbm(p * .07), n2 = vnoise(p * 1.9), n3 = vnoise(p * 7.);
  col *= .9 + .16 * n1;
  float fine = 1. - smoothstep(.04, .25, fw);
  col *= 1. + ((n2 - .5) * .09 + (n3 - .5) * .07) * fine;
  // wear in the goalmouths, round the centre and on the linesmen's strips
  float wear = exp(-(pow(abs(p.x) - 49.5, 2.) + p.y * p.y * .6) / 26.) + .45 * exp(-dot(p, p) / 18.)
    + .25 * exp(-pow(abs(p.y) - 34.8, 2.) / 1.2) * step(abs(p.x), 52.);
  col = mix(col, vec3(.33, .37, .2), clamp(wear * (.25 + .5 * n1), 0., .5));
  // floodlight: an even field, a little brighter in the middle, a touch cooler at the ends
  float pool = .93 + .1 * (1. - smoothstep(25., 70., length(p * vec2(.85, 1.25))));
  col *= pool;
  // the markings
  float d = marks(p), w = .06, aa = max(fw * .7, .004);
  float line = (1. - smoothstep(w - aa, w + aa, d)) * step(abs(p.x), 53.) * step(abs(p.y), 34.5);
  col = mix(col, vec3(.86, .9, .86), line * .93);
  return col;
}
vec3 board(vec2 uv){
  // abstract LED boards: chevrons sliding, a sweeping bar, two tones (no names, no marks)
  float t = uTime, mode = mod(floor((t + uBoard) / 7.), 3.);
  vec3 blue = vec3(.14, .34, .92), white = vec3(.92, .95, 1.), dark = vec3(.03, .05, .1);
  vec3 c;
  if (mode < .5) { float s = fract((uv.x - abs(uv.y - .5) * 1.2 - t * 3.) / 2.4); c = mix(blue, white * .9, smoothstep(.45, .5, s) - smoothstep(.95, 1., s)); }
  else if (mode < 1.5) { float s = fract(uv.x / 36. - t * .35); c = mix(dark, blue, .55) + white * .9 * exp(-pow((s - .5) * 30., 2.)); }
  else { c = mix(blue * .8, white * .85, step(.5, fract(uv.x / 14. + floor(t * 1.5) * .5))); }
  c = mix(c, white, uCheer * (.5 + .5 * sin(uv.x * .6 - t * 12.)) * .6);
  // the LED grid
  vec2 g = fract(uv * vec2(12., 14.)); c *= .78 + .22 * smoothstep(.1, .3, min(g.x, g.y));
  return c * 1.05;
}
void main(){
  vec3 c;
  if (vKind == 0) c = grass(vPos.xz);
  else if (vKind == 1) {
    vec2 uv = vUv; uv.y += uCheer * .004 * sin(uTime * 14. + floor(uv.x * 600.) * 1.7) * step(.5, h21(floor(uv * vec2(280., 40.))));
    // the crowd is far behind the focus on the pitch: a little soft, as through a long lens
    c = texture(uCrowd, uv, uSoft).rgb * vCol;
  }
  else if (vKind == 2) c = board(vUv);
  else if (vKind == 4) { vec2 g = fract(vUv * vec2(1.4, 1.)); float lamp = smoothstep(.42, .3, length(g - .5) ); c = mix(vCol * .18, vCol, lamp); }
  else if (vKind == 5) { vec2 g = fract(vUv); float lit = step(.35, h21(floor(vUv))) * smoothstep(.08, .14, min(min(g.x, 1. - g.x), min(g.y, 1. - g.y))); c = mix(vCol, vec3(.95, .82, .6), lit * .55); }
  else c = vCol;
  // night haze lit by the floodlights
  float dist = length(vPos - uEye);
  c = mix(c, vec3(.11, .14, .18), (1. - exp(-dist * .0032)) * .55);
  o = vec4(pow(clamp(c, 0., 1.), vec3(1.)), 1.);
}`;

const VS_SKY = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
out vec2 vP; void main(){ vP = P[gl_VertexID]; gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 vP; uniform float uHor; out vec4 o;
void main(){ float y = vP.y * .5 + .5; vec3 top = vec3(.012, .02, .035), hor = vec3(.07, .09, .12);
  o = vec4(mix(hor, top, smoothstep(uHor - .1, 1.2, y)), 1.); }`;

// the stadium's shape, in metres
export const STAND = { side: { z0: 43, z1: 62, y0: 1.6, y1: 13.5, uz0: 66, uz1: 84, uy0: 16.5, uy1: 30, roofZ: 57, roofY: 34, len: 66 }, end: { x0: 61, x1: 78, ux0: 82, ux1: 96, len: 46 } };

export class Arena {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, depth: true });
    if (!gl) throw new Error('WebGL2 is missing');
    this.prog = this._prog(VS, FS); this.sky = this._prog(VS_SKY, FS_SKY);
    this._geometry();
    this._crowd();
    this.vaoSky = gl.createVertexArray();
  }

  _prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name] = gl.getUniformLocation(p, inf.name); }
    p.u = u; return p;
  }

  _geometry() {
    const V = [];
    // a quad from four corners (a, b, c, d in order), with uv per corner, colour and kind
    const quad = (a, b, c, d, uv, col, kind) => {
      const P = [a, b, c, d], T = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) V.push(...P[k], ...T[k], ...col, kind);
    };
    const G = [.1, .12, .11];
    // the ground round the pitch, then the grass to the boards
    quad([-110, -.02, -110], [110, -.02, -110], [110, -.02, 110], [-110, -.02, 110], null, [.06, .07, .07], 3);
    quad([-62, 0, -42], [62, 0, -42], [62, 0, 42], [-62, 0, 42], null, [1, 1, 1], 0);
    // boards: far and near touchline, behind the goals
    const bh = .95;
    quad([-54, 0, 40], [54, 0, 40], [54, bh, 40], [-54, bh, 40], [[0, 0], [108, 0], [108, 1], [0, 1]], [1, 1, 1], 2);
    quad([54, 0, -40], [-54, 0, -40], [-54, bh, -40], [54, bh, -40], [[0, 0], [108, 0], [108, 1], [0, 1]], [1, 1, 1], 2);
    for (const s of [-1, 1]) quad([s * 57.5, 0, -32 * s], [s * 57.5, 0, 32 * s], [s * 57.5, bh, 32 * s], [s * 57.5, bh, -32 * s], [[0, 0], [64, 0], [64, 1], [0, 1]], [1, 1, 1], 2);
    // the backs of the boards seen from the stands
    const S = STAND.side, E = STAND.end;
    for (const s of [-1, 1]) {
      // side stands (s = 1 the far side): wall, lower tier, glass band, upper tier, roof
      const z = v => v * s, L = S.len;
      quad([-L, 0, z(S.z0 - .2)], [L, 0, z(S.z0 - .2)], [L, S.y0, z(S.z0 - .2)], [-L, S.y0, z(S.z0 - .2)], null, [.09, .1, .12], 3);
      quad([-L, S.y0, z(S.z0)], [L, S.y0, z(S.z0)], [L, S.y1, z(S.z1)], [-L, S.y1, z(S.z1)], [[0, 0], [2 * L / 140, 0], [2 * L / 140, .62], [0, .62]], [.78, .8, .84], 1);
      quad([-L, S.y1, z(S.z1)], [L, S.y1, z(S.z1)], [L, S.uy0, z(S.z1 + .4)], [-L, S.uy0, z(S.z1 + .4)], [[0, 0], [2 * L / 4.5, 0], [2 * L / 4.5, 1], [0, 1]], [.1, .12, .15], 5);
      quad([-L, S.uy0, z(S.z1 + .4)], [L, S.uy0, z(S.z1 + .4)], [L, S.uy0, z(S.uz0)], [-L, S.uy0, z(S.uz0)], null, [.05, .06, .07], 3);
      quad([-L, S.uy0, z(S.uz0)], [L, S.uy0, z(S.uz0)], [L, S.uy1, z(S.uz1)], [-L, S.uy1, z(S.uz1)], [[.3, .38], [.3 + 2 * L / 140, .38], [.3 + 2 * L / 140, 1], [.3, 1]], [.5, .52, .56], 1);
      // the roof: underside, fascia with the floodlight strip
      quad([-L - 2, S.roofY, z(S.roofZ)], [L + 2, S.roofY, z(S.roofZ)], [L + 2, S.roofY - 1.5, z(S.uz1 + 3)], [-L - 2, S.roofY - 1.5, z(S.uz1 + 3)], null, [.035, .04, .05], 3);
      quad([-L - 2, S.roofY - .2, z(S.roofZ)], [L + 2, S.roofY - .2, z(S.roofZ)], [L + 2, S.roofY + 2.2, z(S.roofZ)], [-L - 2, S.roofY + 2.2, z(S.roofZ)], null, [.07, .08, .1], 3);
      quad([-L + 2, S.roofY - .25, z(S.roofZ - .05)], [L - 2, S.roofY - .25, z(S.roofZ - .05)], [L - 2, S.roofY + .55, z(S.roofZ - .05)], [-L + 2, S.roofY + .55, z(S.roofZ - .05)], [[0, 0], [2 * (L - 2) / 1.6, 0], [2 * (L - 2) / 1.6, 1], [0, 1]], [1, .97, .9], 4);
      // end stands (s = 1 behind the goal at +x)
      const x = v => v * s, M = E.len;
      quad([x(E.x0 - .2), 0, -M], [x(E.x0 - .2), 0, M], [x(E.x0 - .2), S.y0, M], [x(E.x0 - .2), S.y0, -M], null, [.09, .1, .12], 3);
      quad([x(E.x0), S.y0, -M], [x(E.x0), S.y0, M], [x(E.x1), S.y1 - 1.5, M], [x(E.x1), S.y1 - 1.5, -M], [[.5, 0], [.5 + 2 * M / 140, 0], [.5 + 2 * M / 140, .55], [.5, .55]], [.74, .76, .8], 1);
      quad([x(E.x1), S.y1 - 1.5, -M], [x(E.x1), S.y1 - 1.5, M], [x(E.ux0), S.uy0 - 1, M], [x(E.ux0), S.uy0 - 1, -M], null, [.06, .07, .08], 3);
      quad([x(E.ux0), S.uy0 - 1, -M], [x(E.ux0), S.uy0 - 1, M], [x(E.ux1), S.uy1 - 3, M], [x(E.ux1), S.uy1 - 3, -M], [[.1, .4], [.1 + 2 * M / 140, .4], [.1 + 2 * M / 140, .95], [.1, .95]], [.48, .5, .54], 1);
      quad([x(E.x0 - 4), S.roofY - 2, -M - 2], [x(E.x0 - 4), S.roofY - 2, M + 2], [x(E.ux1 + 2), S.roofY - 3.5, M + 2], [x(E.ux1 + 2), S.roofY - 3.5, -M - 2], null, [.035, .04, .05], 3);
      quad([x(E.x0 - 4), S.roofY - 2.25, -M + 2], [x(E.x0 - 4), S.roofY - 2.25, M - 2], [x(E.x0 - 4), S.roofY - 1.45, M - 2], [x(E.x0 - 4), S.roofY - 1.45, -M + 2], [[0, 0], [2 * (M - 2) / 1.6, 0], [2 * (M - 2) / 1.6, 1], [0, 1]], [1, .97, .9], 4);
    }
    // corners: a dark fill between the stands
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      quad([sx * 58, 0, sz * 43], [sx * 66, 0, sz * 43], [sx * 66, 18, sz * 70], [sx * 58, 18, sz * 70], null, [.05, .055, .065], 3);
      quad([sx * 61, 0, sz * 41], [sx * 61, 0, sz * 46], [sx * 80, 16, sz * 46], [sx * 80, 16, sz * 41], null, [.05, .055, .065], 3);
    }
    const gl = this.gl;
    this.count = V.length / 9;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    const sizes = [3, 2, 3, 1]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, off * 4); off += n; });
    gl.bindVertexArray(null);
  }

  /** The crowd, painted once: rows of seats, people in coats and the home team's blue, an away block in white. */
  _crowd() {
    const W = 4096, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#1a1d22'; g.fillRect(0, 0, W, H);
    const rowH = 25, seatW = 14.6, rows = Math.floor(H / rowH), cols = Math.floor(W / seatW);
    const coats = ['#2a2f38', '#3b4250', '#1d2027', '#4a4f5a', '#5a4a3e', '#22324f', '#6b6f78'];
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      g.fillStyle = '#2c3036'; g.fillRect(0, y + rowH - 4, W, 4);
      g.fillStyle = '#121925'; g.fillRect(0, y + rowH - 9, W, 5);
      for (let k = 0; k < cols; k++) {
        const x = k * seatW + (r % 2) * 3, h = hash(k, r), h2 = hash(k, r, 3);
        const away = x > W * .78 && x < W * .9;
        if (h < .07) { g.fillStyle = '#1b2d52'; g.fillRect(x + 2, y + 10, seatW - 4, 10); continue; }
        const coat = away ? (h2 < .7 ? '#e9ecef' : '#18213a') : h2 < .42 ? '#2456e8' : h2 < .5 ? '#f0f2f5' : coats[Math.floor(hash(k, r, 5) * coats.length)];
        const lift = Math.floor(hash(k, r, 7) * 4);
        g.fillStyle = coat; g.fillRect(x + 2.5, y + 7 - lift, seatW - 5, 15);
        g.fillStyle = ['#f0c8a6', '#dfab84', '#c58a61', '#9c6b48', '#6f4a33'][Math.floor(hash(k, r, 9) * 5)];
        g.beginPath(); g.arc(x + seatW / 2, y + 4.5 - lift, 3.6, 0, Math.PI * 2); g.fill();
        if (hash(k, r, 11) < .5) { g.fillStyle = ['#17100c', '#2d1e15', '#4a3121', '#77542f'][Math.floor(hash(k, r, 13) * 4)]; g.beginPath(); g.arc(x + seatW / 2, y + 3.4 - lift, 3.6, Math.PI, 0); g.fill(); }
        if (!away && hash(k, r, 15) < .12) { g.fillStyle = '#2456e8'; g.fillRect(x + 1, y + 10 - lift, seatW - 2, 3); }
      }
    }
    const gl = this.gl, t = this.crowdTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }

  /**
   * Renders views into a canvas of W × H: views [{cam}] where cam (cams.js) carries rect, eye
   * and viewProj. o: {time, cheer (0..1, the crowd and boards after a goal)}. Returns the canvas.
   */
  render(W, H, views, o = {}) {
    const gl = this.gl, c = this.canvas;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    for (const v of views) {
      const cam = v.cam, [x, y, w, h] = cam.rect;
      const X = Math.round(x), Y = Math.round(H - y - h), Wd = Math.round(w), Hd = Math.round(h);
      gl.viewport(X, Y, Wd, Hd); gl.scissor(X, Y, Wd, Hd);
      gl.clearColor(.02, .03, .045, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.sky); gl.uniform1f(this.sky.u.uHor, clamp(.5 + cam.horizon, -1, 2)); gl.bindVertexArray(this.vaoSky); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const p = this.prog; gl.useProgram(p);
      gl.uniformMatrix4fv(p.u.uVP, false, cam.viewProj);
      gl.uniform1f(p.u.uTime, o.time || 0); gl.uniform3fv(p.u.uEye, cam.eye); gl.uniform1f(p.u.uBoard, o.board ?? 0); gl.uniform1f(p.u.uCheer, o.cheer || 0); gl.uniform1f(p.u.uSoft, v.soft ?? o.soft ?? 1.2);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.crowdTex); gl.uniform1i(p.u.uCrowd, 0);
      gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.count);
    }
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
    return c;
  }
}
