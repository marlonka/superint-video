// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The board, filmed close: a WebGL2 renderer for one printed circuit board on a dark bench.
// The board's layers are Canvas2D maps in millimetres (copper, the mask's openings in gold and tin,
// silkscreen, drill holes, the parts' soft shadows) packed into two textures; one full-screen pass
// finds the board under each pixel and builds it from the bottom up: glass-fibre weave in the
// substrate, copper under a translucent green mask that is thinner and lighter where it drapes over
// the copper, gold and tinned pads where the mask is open, white silkscreen on top, plated holes,
// and a clear-coat sheen that mirrors the softbox. Components are meshes with their own materials.
// Current is light under the mask, drawn each frame into a map of its own. Anything on the board can
// wait for its moment: a reveal map holds, per texel, the time (in 1/25 s) at which it is printed,
// so lettering prints word by word and traces route themselves without redrawing the board. LEDs
// can light at their own moment the same way. Then depth of field, bloom and the grade (gl.js). Units are millimetres: board x to the right, board y down the board;
// in the world x, y up from the board, z = board y towards the viewer.
import { HEAD, VS_FULL, context, program, msaaTarget2, Post } from './gl.js';
import { M, v3, lin } from './m.js';

export const STRIDE = 16;   // pos 3, normal 3, colour 3, rough, metal, emit index + 1, flags, uv 2, spare

const LIGHT = `
uniform vec3 uEye, uKeyDir, uKeyCol, uBoxDir, uBoxCol, uAmbTop, uAmbBot;
uniform vec2 uBoxSize;
// the studio: a dark room, a long strip softbox above the far side of the board (its sheen is a
// band across the glossy mask), a key light low from the upper left
vec3 env(vec3 R, float rough) {
  vec3 c = mix(uAmbBot, uAmbTop, smoothstep(-.3, .9, R.y));
  vec3 bu = normalize(cross(uBoxDir, vec3(0, 1, 0))), bv = cross(bu, uBoxDir);
  float d = dot(R, uBoxDir);
  vec2 q = vec2(dot(R, bu), dot(R, bv)) / max(d, .05);
  vec2 sz = uBoxSize + rough * .7;
  float m = smoothstep(sz.x, sz.x * .7, abs(q.x)) * smoothstep(sz.y, sz.y * .45, abs(q.y)) * step(0., d);
  c += uBoxCol * m / (1. + rough * rough * 60.);
  // a large dim bounce overhead, so metals read as metal even away from the strip
  c += vec3(.16, .15, .14) * smoothstep(.25, .95, R.y);
  return c;
}
float ggx(float NdH, float a) { float a2 = a * a, d = NdH * NdH * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
vec3 shade(vec3 N, vec3 V, vec3 alb, float rough, float metal, float shadow) {
  vec3 L = uKeyDir, H = normalize(L + V);
  float NdL = max(dot(N, L), 0.), NdV = max(dot(N, V), 1e-3), NdH = max(dot(N, H), 0.);
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 F = F0 + (1. - F0) * pow(1. - NdV, 5.);
  vec3 amb = mix(uAmbBot, uAmbTop, N.y * .5 + .5) * 1.6;
  vec3 diff = alb * (1. - metal) * (uKeyCol * NdL * shadow + amb);
  float a = max(rough * rough, .003);
  vec3 spec = uKeyCol * ggx(NdH, a) * NdL * shadow * F * .3;
  return diff + spec + env(reflect(-V, N), rough) * F;
}
`;

const FS_BOARD = HEAD + LIGHT + `
in vec2 vUv;
uniform mat4 uInvVP, uVP;
uniform sampler2D uT0, uT1, uLight;
uniform vec2 uSize; uniform float uPx, uLightK, uBump, uRevealT, uSoft;
uniform vec3 uMaskFr4, uMaskCu, uSilk, uGold, uTin, uBench, uEdge;
layout(location=0) out vec4 o; layout(location=1) out vec4 oDist;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 ro = a.xyz / a.w, rd = normalize(b.xyz / b.w - ro);
  vec3 V = -rd;
  float t = -ro.y / rd.y;
  if (rd.y >= 0. || t < 0.) { o = vec4(uAmbTop * .2, 1.); oDist = vec4(1e4); gl_FragDepth = 1.; return; }
  vec3 P = ro + rd * t;
  vec2 bp = P.xz;
  bool on = bp.x >= 0. && bp.y >= 0. && bp.x <= uSize.x && bp.y <= uSize.y;
  if (!on) {
    // the board's edge faces (1.6 mm of glass-fibre laminate), then the bench under it
    float te = 1e9; vec3 Ne = vec3(0.);
    float tt = (uSize.y - ro.z) / rd.z; vec3 Q = ro + rd * tt;
    if (rd.z < 0. && tt > 0. && Q.y <= 0. && Q.y >= -1.6 && Q.x >= 0. && Q.x <= uSize.x) { te = tt; Ne = vec3(0, 0, 1); }
    tt = -ro.z / rd.z; Q = ro + rd * tt;
    if (rd.z > 0. && tt > 0. && tt < te && Q.y <= 0. && Q.y >= -1.6 && Q.x >= 0. && Q.x <= uSize.x) { te = tt; Ne = vec3(0, 0, -1); }
    tt = (uSize.x - ro.x) / rd.x; Q = ro + rd * tt;
    if (rd.x < 0. && tt > 0. && tt < te && Q.y <= 0. && Q.y >= -1.6 && Q.z >= 0. && Q.z <= uSize.y) { te = tt; Ne = vec3(1, 0, 0); }
    tt = -ro.x / rd.x; Q = ro + rd * tt;
    if (rd.x > 0. && tt > 0. && tt < te && Q.y <= 0. && Q.y >= -1.6 && Q.z >= 0. && Q.z <= uSize.y) { te = tt; Ne = vec3(-1, 0, 0); }
    if (te < 1e8) {
      P = ro + rd * te;
      float yy = -P.y, along = dot(P.xz, vec2(Ne.z, -Ne.x));
      // laminate: pale glass layers, a thin copper line and the green mask at the top and bottom
      float layers = .9 + .1 * sin(yy * 60.) + (h21(vec2(floor(along * 8.), floor(yy * 30.))) - .5) * .08;
      vec3 c = uEdge * layers;
      c = mix(c, uMaskFr4 * 1.6, smoothstep(.06, .03, yy) + smoothstep(1.54, 1.57, yy));
      c = mix(c, uGold * .55, smoothstep(.03, .045, yy) * smoothstep(.08, .065, yy));
      c = shade(Ne, V, c, .7, 0., 1.);
      o = vec4(c, 1.); oDist = vec4(length(P - uEye));
      vec4 cp = uVP * vec4(P, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
      return;
    }
    float tb = (-1.6 - ro.y) / rd.y; P = ro + rd * tb; bp = P.xz;
    vec2 q = abs(bp - uSize * .5 + vec2(-3., -4.)) - uSize * .5;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
    float sh = mix(.35, 1., smoothstep(-2., 14., d));
    // a dissipative mat: fine dots
    vec2 cell = fract(bp * 1.6) - .5;
    float dots = smoothstep(.2, .12, length(cell)) * .1 + (h21(floor(bp * 6.)) - .5) * .05;
    vec3 c = shade(vec3(0, 1, 0), V, uBench * (1. + dots), .62, 0., sh) * sh;
    o = vec4(c, 1.); oDist = vec4(length(P - uEye));
    vec4 cp = uVP * vec4(P, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
    return;
  }
  vec2 uv = bp / uSize;
  vec4 t0 = texture(uT0, uv), t1 = texture(uT1, uv);
  // what has been printed by now (the reveal map holds each texel's moment in 1/25 s)
  float ord = t1.a * 255.;
  float rv = ord < .5 ? 1. : smoothstep(ord - uSoft, ord, uRevealT);
  float cu = t0.r * rv, gold = t0.g * rv, tin = t0.b * rv, silk = t0.a * rv, drill = t1.r * rv, shad = t1.g;
  // the mask drapes over the copper: a slope at every trace edge (from the blurred copper)
  vec2 e = vec2(1.2 / uPx) / uSize;
  float hx = texture(uT1, uv + vec2(e.x, 0.)).b - texture(uT1, uv - vec2(e.x, 0.)).b;
  float hz = texture(uT1, uv + vec2(0., e.y)).b - texture(uT1, uv - vec2(0., e.y)).b;
  float sx = texture(uT0, uv + vec2(e.x, 0.)).a - texture(uT0, uv - vec2(e.x, 0.)).a;
  float sz = texture(uT0, uv + vec2(0., e.y)).a - texture(uT0, uv - vec2(0., e.y)).a;
  vec3 N = normalize(vec3(-(hx * uBump + sx * uBump * .5) * rv, 1., -(hz * uBump + sz * uBump * .5) * rv));
  // glass-fibre weave in the substrate, seen through the mask where there is no copper
  vec2 fw = fwidth(bp);
  float fade = 1. - smoothstep(.07, .2, max(fw.x, fw.y));
  float p = .46, ch = mod(floor(bp.x / p) + floor(bp.y / p), 2.);
  float warp = .5 + .5 * cos(fract(bp.y / p) * 6.2832), weft = .5 + .5 * cos(fract(bp.x / p) * 6.2832);
  float bundle = .5 + .5 * sin(bp.x * 1.3 + sin(bp.y * .7) * 2.) * sin(bp.y * 1.1);
  float weave = mix(1., .74 + .4 * mix(warp, weft, ch) + .08 * bundle, fade * (1. - cu));
  vec3 base = mix(uMaskFr4 * weave, uMaskCu, cu);
  float n = h21(floor(bp * 40.)) - .5;
  base *= 1. + n * .03;
  float shadow = 1. - shad;
  // the mask's own colour with its clear coat
  vec3 col = shade(N, V, base, .5, 0., shadow) * (1. - .55 * shad);
  float NdV = max(dot(N, V), 0.);
  float Fc = .04 + .96 * pow(1. - NdV, 5.);
  vec3 coat = env(reflect(-V, N), .03) * Fc;
  vec3 Hk = normalize(uKeyDir + V);
  coat += uKeyCol * ggx(max(dot(N, Hk), 0.), .015) * max(dot(N, uKeyDir), 0.) * Fc * shadow * .25;
  col = col * (1. - Fc) + coat;
  // openings: gold and tin finishes (metal, no mask), then the silkscreen, then holes
  float tn = h21(floor(bp * 22.)) - .5;
  vec3 Nt = normalize(N + vec3(tn * .08, 0., -tn * .06));
  vec3 g = shade(N, V, uGold, .24, 1., shadow);
  vec3 ti = shade(Nt, V, uTin, .3, 1., shadow);
  col = mix(col, g, gold);
  col = mix(col, ti, tin);
  vec3 s = shade(N, V, uSilk * (1. + n * .08), .75, 0., shadow) * (1. - .45 * shad);
  col = mix(col, s, silk);
  col = mix(col, vec3(.004, .005, .004), drill);
  // current: light in the copper, scattered by the mask
  vec3 L = texture(uLight, uv).rgb * uLightK;
  col += L * (1. - silk * .7);
  o = vec4(col, 1.); oDist = vec4(length(P - uEye));
  vec4 cp = uVP * vec4(P, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
}`;

const VS_PART = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUv;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec4 vMat; out vec2 vUv;
void main() { vW = aPos; vN = aNor; vCol = aCol; vMat = aMat; vUv = aUv; gl_Position = uVP * vec4(aPos, 1.); }`;

const FS_PART = HEAD + LIGHT + `
in vec3 vW; in vec3 vN; in vec3 vCol; in vec4 vMat; in vec2 vUv;
uniform sampler2D uAtlas, uDisplay;
uniform float uEmit[16]; uniform vec3 uEmitCol[16]; uniform float uRevealT, uPower;
layout(location=0) out vec4 o; layout(location=1) out vec4 oDist;
void main() {
  vec3 V = normalize(uEye - vW), N = normalize(vN);
  if (dot(N, V) < 0.) N = -N;
  vec3 alb = vCol; float rough = vMat.x, metal = vMat.y;
  int flags = int(vMat.w + .5);
  vec3 em = vec3(0.);
  if ((flags & 1) != 0) { vec4 m = texture(uAtlas, vUv); alb = mix(alb, m.rgb, m.a); rough = mix(rough, .75, m.a); }
  // a display's face: smoked glass over segments that glow by their own light
  if ((flags & 2) != 0) { vec3 d = texture(uDisplay, vUv).rgb; em += pow(d, vec3(2.2)) * 7.; alb = vec3(.018, .012, .012); rough = .12; }
  int ei = int(vMat.z + .5) - 1;
  if (ei >= 0) { float k = uEmit[ei]; em += uEmitCol[ei] * k * 4.; alb = mix(alb, uEmitCol[ei], min(k, 1.) * .5); }
  // LEDs that light at their own moment (emit = −moment in 1/25 s), dimmed by the board's power
  if (vMat.z < -.5) { float k = smoothstep(-vMat.z, -vMat.z + 2., uRevealT) * uPower; em += vCol * 11. * k; alb = mix(alb, vCol * 2.6, min(k, 1.) * .6); }
  // parts sit close to the board: a little occlusion low down
  float ao = mix(.45, 1., smoothstep(0., .8, vW.y));
  vec3 c = shade(N, V, alb, rough, metal, 1.) * ao + em;
  o = vec4(c, 1.); oDist = vec4(length(uEye - vW));
}`;

export class Board {
  constructor(canvas, w, h) {
    this.w = w; this.h = h;
    const gl = this.gl = context(canvas, w, h);
    this.post = new Post(gl, w, h);
    this.ms = msaaTarget2(gl, w, h, 4);
    this.P = { board: program(gl, VS_FULL, FS_BOARD, 'board'), part: program(gl, VS_PART, FS_PART, 'part') };
    this.vaoFull = gl.createVertexArray();
    this.tex = { t0: gl.createTexture(), t1: gl.createTexture(), light: gl.createTexture(), atlas: gl.createTexture(), display: gl.createTexture() };
    this.key = '';
    this.camera = { eye: [0, 200, 200], at: [0, 0, 0], fov: .5, focus: 250, aperture: 20 };
    this.light = {
      key: v3.norm([-.62, .5, -.6]), keyCol: [1.3, 1.24, 1.12],
      box: v3.norm([.05, .62, -.78]), boxCol: [7, 7.1, 7.3], boxSize: [.7, .055],
      ambTop: [.014, .017, .02], ambBot: [.003, .0035, .004],
    };
    this.look = {
      maskFr4: lin('#0b3a1c'), maskCu: lin('#1d5a24'), silk: lin('#eef0e8'), gold: [1.0, .74, .32], tin: [.72, .73, .74], bench: lin('#14181c'), edge: lin('#b9b48a'),
      bump: 2.2, lightK: 3, soft: 3,
    };
    this.emit = new Float32Array(16); this.emitCol = new Float32Array(48);
  }

  /**
   * Builds the board once per `key`: spec() returns { W, H, px, lpx, draw(L), pour, clear, after }.
   * draw(L) draws into L.cu, L.gold, L.tin, L.silk, L.drill, L.shadow (Canvas2D contexts in mm,
   * white where the layer is) and L.rv (grey = the moment a thing is printed, in 1/25 s; none =
   * there from the start), and returns the parts (makeParts(L)) whose pads, silkscreen and
   * shadows it drew. pour(g) draws a copper pour's region (cleared round all copper by `clear`
   * mm); after(L) draws what goes on top of the pour (stitching vias).
   */
  build(key, spec) {
    if (key === this.key) return this;
    this.key = key;
    const S = spec(), gl = this.gl;
    const { W, H, px } = S;
    this.W = W; this.H = H; this.px = px;
    const cw = Math.round(W * px), ch = Math.round(H * px);
    const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(px, 0, 0, px, 0, 0); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; return g; };
    const L = { cu: mk(), gold: mk(), tin: mk(), silk: mk(), drill: mk(), shadow: mk(), rv: mk(), px, W, H, keyDir: this.light.key };
    // the marking atlas for the parts' tops (laser marks)
    const at = document.createElement('canvas'); at.width = 4096; at.height = 2048;
    L.atlas = at.getContext('2d'); L.atlasNext = [0, 0, 0];
    const made = S.draw(L);
    const geo = (made?.list ?? made ?? []).map(p => p.data ?? p);
    // a copper pour: the region in L.pour, cleared by `clear` mm round every copper feature drawn so far
    if (S.pour) {
      const pc = mk(); S.pour(pc);
      const cl = S.clear ?? .45, dil = mk();
      dil.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; dil.drawImage(L.cu.canvas, Math.cos(a) * cl * px, Math.sin(a) * cl * px); }
      dil.drawImage(L.cu.canvas, 0, 0);
      pc.setTransform(1, 0, 0, 1, 0, 0); pc.globalCompositeOperation = 'destination-out'; pc.drawImage(dil.canvas, 0, 0);
      pc.globalCompositeOperation = 'source-over';
      L.cu.save(); L.cu.setTransform(1, 0, 0, 1, 0, 0); L.cu.drawImage(pc.canvas, 0, 0); L.cu.restore();
    }
    S.after?.(L);
    // pack the layers: t0 = copper, gold, tin, silk; t1 = drill, shadow, blurred copper
    const read = g => g.getImageData(0, 0, cw, ch).data;
    const blur = document.createElement('canvas'); blur.width = cw; blur.height = ch;
    const bg = blur.getContext('2d', { willReadFrequently: true }); bg.filter = `blur(${Math.max(1, px * .12)}px)`; bg.drawImage(L.cu.canvas, 0, 0);
    const sb = document.createElement('canvas'); sb.width = cw; sb.height = ch;
    const sg = sb.getContext('2d', { willReadFrequently: true }); sg.filter = `blur(${px * .9}px)`; sg.drawImage(L.shadow.canvas, 0, 0);
    const [cu, go, ti, si, dr, sh, cb, rv] = [read(L.cu), read(L.gold), read(L.tin), read(L.silk), read(L.drill), sg.getImageData(0, 0, cw, ch).data, bg.getImageData(0, 0, cw, ch).data, read(L.rv)];
    const A = new Uint8Array(cw * ch * 4), B = new Uint8Array(cw * ch * 4);
    for (let i = 0, j = 3; i < cw * ch; i++, j += 4) {
      const o = i * 4;
      A[o] = cu[j]; A[o + 1] = go[j]; A[o + 2] = ti[j]; A[o + 3] = si[j];
      B[o] = dr[j]; B[o + 1] = sh[j] * .8; B[o + 2] = cb[j]; B[o + 3] = rv[j] ? rv[j - 3] : 0;
    }
    const up = (t, data, w, h) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameterf(gl.TEXTURE_2D, 0x84FE, 8);   // anisotropic filtering where available
    };
    gl.getExtension('EXT_texture_filter_anisotropic');
    up(this.tex.t0, A, cw, ch); up(this.tex.t1, B, cw, ch);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, at);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, 0x84FE, 8);
    // the current's own map, redrawn each frame at a lower resolution
    this.lpx = S.lpx ?? 5;
    const lc = document.createElement('canvas'); lc.width = Math.round(W * this.lpx); lc.height = Math.round(H * this.lpx);
    this.lightCv = lc; this.lightG = lc.getContext('2d');
    const dc = document.createElement('canvas'); dc.width = 1024; dc.height = 256;
    this.displayCv = dc; this.displayG = dc.getContext('2d');
    // meshes
    let n = 0; for (const d of geo) n += d.v.length;
    const V = new Float32Array(n); let o = 0; const I = []; let base = 0;
    for (const d of geo) { V.set(d.v, o); o += d.v.length; for (const k of d.i) I.push(k + base); base += d.v.length / STRIDE; }
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
    const at4 = (loc, size, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, off * 4); };
    at4(0, 3, 0); at4(1, 3, 3); at4(2, 3, 6); at4(3, 4, 9); at4(4, 2, 13);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.count = I.length;
    return this;
  }

  _view() {
    const c = this.camera, V = M.lookAt(c.eye, c.at, [0, 1, 0]), P = M.persp(c.fov, this.w / this.h, c.near ?? 3, c.far ?? 6000);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  /** A board point (mm, board y down; optional height) in frame pixels, with its depth. */
  project(x, y, h = 0) {
    const q = M.point(this._view().VP, [x, h, y]);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
  /** The board point (mm, board y down) under a frame pixel, or null if that ray misses the board's plane. */
  unproject(px, py) {
    const I = M.invert(this._view().VP), nx = px / this.w * 2 - 1, ny = 1 - py / this.h * 2;
    const a = M.point(I, [nx, ny, -1]), b = M.point(I, [nx, ny, 1]);
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    if (d[1] >= 0) return null;
    const t = -a[1] / d[1];
    return [a[0] + d[0] * t, a[2] + d[2] * t];
  }
  /** The current's canvas for this frame, cleared, in board millimetres. */
  lightCanvas() {
    const g = this.lightG;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.lightCv.width, this.lightCv.height);
    g.setTransform(this.lpx, 0, 0, this.lpx, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalCompositeOperation = 'lighter';
    return g;
  }
  _lights(p) {
    const gl = this.gl, u = p.u, Lt = this.light;
    gl.uniform3fv(u.uEye, this.camera.eye);
    gl.uniform3fv(u.uKeyDir, Lt.key); gl.uniform3fv(u.uKeyCol, Lt.keyCol);
    gl.uniform3fv(u.uBoxDir, Lt.box); gl.uniform3fv(u.uBoxCol, Lt.boxCol); gl.uniform2fv(u.uBoxSize, Lt.boxSize);
    gl.uniform3fv(u.uAmbTop, Lt.ambTop); gl.uniform3fv(u.uAmbBot, Lt.ambBot);
  }
  /**
   * One frame. o = { time, reveal (moment in 1/25 s; defaults to time × 25), power (LEDs lit by
   * moment), grade }; set camera, light and emit before, draw the current with lightCanvas().
   */
  render({ time = 0, reveal = time * 25, power = 1, grade = {} } = {}) {
    const gl = this.gl, { VP } = this._view(), L = this.look;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [1e4, 0, 0, 1]); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
    // upload the current's map
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex.light);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.lightCv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    {
      const p = this.P.board, u = p.u; gl.useProgram(p); this._lights(p);
      gl.uniformMatrix4fv(u.uInvVP, false, M.invert(VP)); gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.t0); gl.uniform1i(u.uT0, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.t1); gl.uniform1i(u.uT1, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex.light); gl.uniform1i(u.uLight, 2);
      gl.uniform2f(u.uSize, this.W, this.H); gl.uniform1f(u.uPx, this.px); gl.uniform1f(u.uLightK, L.lightK); gl.uniform1f(u.uBump, L.bump);
      gl.uniform1f(u.uRevealT, reveal); gl.uniform1f(u.uSoft, L.soft);
      gl.uniform3fv(u.uMaskFr4, L.maskFr4); gl.uniform3fv(u.uMaskCu, L.maskCu); gl.uniform3fv(u.uSilk, L.silk);
      gl.uniform3fv(u.uGold, L.gold); gl.uniform3fv(u.uTin, L.tin); gl.uniform3fv(u.uBench, L.bench); gl.uniform3fv(u.uEdge, L.edge);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.depthFunc(gl.LEQUAL);
    if (this.count) {
      const p = this.P.part, u = p.u; gl.useProgram(p); this._lights(p);
      gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.atlas); gl.uniform1i(u.uAtlas, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.display);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.displayCv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.uniform1i(u.uDisplay, 1);
      gl.uniform1fv(u.uEmit, this.emit); gl.uniform3fv(u.uEmitCol, this.emitCol);
      gl.uniform1f(u.uRevealT, reveal); gl.uniform1f(u.uPower, power);
      gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
    this.post.resolve2(this.ms);
    const c = this.camera;
    if ((c.aperture ?? 0) > 0) this.post.dof({ focus: c.focus ?? v3.len(v3.sub(c.at, c.eye)), aperture: c.aperture, maxR: c.maxBlur ?? 16 });
    this.post.finish({ bloom: .55, thresh: 1.1, knee: .6, grain: .022, vig: .42, seed: Math.floor(time * 30), contrast: 1.06, ...grade });
  }
}
