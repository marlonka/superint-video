// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The world in WebGL2: a small renderer of boxes, enough for a virtual studio and for b-roll made
// in code. Every object is a box (centre, size, turn about the vertical, material, colour,
// emission), drawn instanced; the materials are worked out per pixel: lit facades with windows,
// corrugated containers, server racks with blinking lights, the studio's LED wall (a picture and
// graphics behind a pixel grid), a glossy floor and water that mirror the scene (a second pass
// mirrored about y = 0), plain emitters, glass. A sky behind, fog in front, a simple filmic curve.
// Pure functions of the scene, the camera and time: the same frame always gives the same picture.
import { M4, v3, rgb } from './m.js';

export const MAT = { matte: 0, facade: 1, container: 2, rack: 3, screen: 4, floor: 5, emit: 6, water: 7, glass: 8 };

/** sRGB hex → linear [r, g, b]. */
export const lin = h => rgb(h).map(c => Math.pow(c, 2.2));

/** A scene under construction: boxes(…) then done() gives {data, n}. */
export class Boxes {
  constructor() { this.a = []; }
  /** p centre [x, y, z], s size [w, h, d]; o: {yaw, mat, col (hex), seed, emi (hex), k (emission or
   * param), group (0-7, an emission gain the block sets), ph (an emitter's blink phase; seed 1 blinks)}. */
  box(p, s, o = {}) {
    const c = lin(o.col || '#808080'), e = o.ph != null ? [o.ph, 0, 0] : o.emi ? lin(o.emi) : [0, 0, 0];
    this.a.push(p[0], p[1], p[2], o.yaw || 0, s[0], s[1], s[2], (o.mat || 0) + 16 * (o.group || 0),
      c[0], c[1], c[2], o.seed ?? (this.a.length / 16) * .6180339 % 1, e[0], e[1], e[2], o.k ?? 1);
    return this;
  }
  get n() { return this.a.length / 16; }
  done() { return { data: new Float32Array(this.a), n: this.n }; }
}

/** The camera: {eye, at, fov (vertical, degrees), roll} → matrices, basis and a projector to pixels. */
export function camera(c, W, H) {
  const fwd = v3.norm(v3.sub(c.at, c.eye));
  let right = v3.norm(v3.cross(fwd, [0, 1, 0]));
  let up = v3.cross(right, fwd);
  if (c.roll) { const a = c.roll * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); [right, up] = [v3.add(v3.mul(right, cs), v3.mul(up, sn)), v3.add(v3.mul(up, cs), v3.mul(right, -sn))]; }
  const fov = (c.fov || 40) * Math.PI / 180, aspect = W / H;
  const P = M4.perspective(fov, aspect, c.near || .1, c.far || 4000), V = M4.view(c.eye, right, up, fwd);
  const vp = M4.mul(P, V), tanY = Math.tan(fov / 2);
  const project = p => {
    const d = v3.sub(p, c.eye), z = v3.dot(d, fwd);
    return [W / 2 + v3.dot(d, right) / (z * tanY * aspect) * W / 2, H / 2 - v3.dot(d, up) / (z * tanY) * H / 2, z];
  };
  return { vp, eye: c.eye, right, up, fwd, tanY, aspect, project, W, H };
}

const HASH = `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
vec3 tone(vec3 c, float e){ c = vec3(1) - exp(-c * e); return pow(c, vec3(1. / 2.2)); }
`;

const SKY_VS = `#version 300 es
out vec2 vNdc;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vNdc = p; gl_Position = vec4(p, 1., 1.); }`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc; out vec4 o;
uniform vec3 uR, uU, uF; uniform vec2 uTan; uniform float uMirror, uExpo, uStars, uTime;
uniform vec3 uZen, uHor, uLow, uSunDir, uGlow, uCloud;
${HASH}
vec3 sky(vec3 d){
  float h = d.y;
  vec3 c = h > 0. ? mix(uHor, uZen, pow(clamp(h * 2.2, 0., 1.), .55)) : mix(uHor, uLow, clamp(-h * 8., 0., 1.));
  float s = max(dot(d, uSunDir), 0.);
  c += uGlow * (pow(s, 6.) * .55 + pow(s, 60.) * 1.4) * smoothstep(-.12, .05, h);
  float az = atan(d.x, -d.z);
  float band = smoothstep(.0, .05, h) * smoothstep(.32, .06, h);
  float cl = vn(vec2(az * 7., h * 34.)) * vn(vec2(az * 19. + 3., h * 70.));
  c = mix(c, uCloud, band * smoothstep(.18, .5, cl) * .75);
  if (uStars > 0.) { vec3 q = floor(d * 520.); float st = step(.9985, h13(q)) * smoothstep(.04, .3, h); c += st * uStars * vec3(.9, .95, 1.); }
  return c;
}
void main(){
  vec3 d = normalize(uF + vNdc.x * uTan.x * uR + vNdc.y * uTan.y * uU);
  if (uMirror < 0.) d.y = -d.y;
  o = vec4(tone(sky(d), uExpo), 1.);
}`;

const BOX_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 iA;
layout(location=3) in vec4 iB;
layout(location=4) in vec4 iC;
layout(location=5) in vec4 iD;
uniform mat4 uVP; uniform float uMirror;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN;
flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){
  vec3 lp = aPos * iB.xyz;
  float c = cos(iA.w), s = sin(iA.w);
  vW = vec3(c * lp.x + s * lp.z, lp.y, -s * lp.x + c * lp.z) + iA.xyz;
  vN = vec3(c * aNor.x + s * aNor.z, aNor.y, -s * aNor.x + c * aNor.z);
  vL = aPos; vLN = aNor; vB = iB; vC = iC; vD = iD;
  vec3 p = vW; if (uMirror < 0.) p.y = -p.y;
  gl_Position = uVP * vec4(p, 1.);
}`;

const BOX_FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN;
flat in vec4 vB; flat in vec4 vC; flat in vec4 vD;
out vec4 o;
uniform vec3 uEye; uniform float uTime, uMirror, uExpo;
uniform vec3 uSun, uSunCol, uSkyCol, uGndCol, uFogCol, uZen, uHor;
uniform vec2 uFog;
uniform vec4 uSpot[8]; uniform vec4 uSpotC[8]; uniform int uNSpot;
uniform float uGroup[8];
uniform sampler2D uRefl; uniform vec2 uRes; uniform float uReflOn;
uniform sampler2D uWallG; uniform sampler2D uWallP; uniform vec4 uWall; uniform vec2 uWallY; uniform float uWallPic, uWallGain;
${HASH}
const float TAU = 6.2831853;

vec3 skyAt(vec3 d){ return d.y > 0. ? mix(uHor, uZen, pow(clamp(d.y * 2.2, 0., 1.), .55)) : uHor * .5; }

vec3 shade(vec3 base, vec3 N, vec3 V, float spec, float gloss){
  float d = max(dot(N, uSun), 0.);
  vec3 c = base * (mix(uGndCol, uSkyCol, N.y * .5 + .5) + uSunCol * d);
  vec3 Hh = normalize(uSun + V);
  spec *= .3;
  c += uSunCol * spec * pow(max(dot(N, Hh), 0.), gloss) * d;
  for (int i = 0; i < 8; i++) {
    if (i >= uNSpot) break;
    vec3 L = uSpot[i].xyz - vW; float r = length(L); L /= r;
    float a = uSpotC[i].w / (1. + r * r / (uSpot[i].w * uSpot[i].w));
    float dl = max(dot(N, L), 0.);
    c += uSpotC[i].rgb * a * (base * dl + spec * pow(max(dot(N, normalize(L + V)), 0.), gloss) * dl);
  }
  return c;
}

vec3 mirror(vec2 off, float blur){
  vec2 uv = gl_FragCoord.xy / uRes + off;
  vec3 c = texture(uRefl, uv).rgb * .4;
  c += texture(uRefl, uv + vec2(blur, 0)).rgb * .15 + texture(uRefl, uv - vec2(blur, 0)).rgb * .15;
  c += texture(uRefl, uv + vec2(0, blur * 1.6)).rgb * .15 + texture(uRefl, uv - vec2(0, blur * 1.6)).rgb * .15;
  return pow(c, vec3(2.2)); // the reflection was stored tone-mapped: back to light, roughly
}

void main(){
  int mat = int(vB.w) % 16, grp = int(vB.w) / 16;
  if (uMirror < 0. && (vW.y < -.02 || mat == 5 || mat == 7)) discard;
  vec3 N = normalize(vN), V = normalize(uEye - vW);
  if (uMirror < 0.) { V = normalize(uEye - vec3(vW.x, -vW.y, vW.z)); V.y = -V.y; }
  vec3 base = vC.rgb, emi = vec3(0); float seed = vC.a, k = vD.a, gain = uGroup[grp];
  vec3 lp = vL * vB.xyz, an = abs(vLN);
  vec3 c;

  if (mat == 1) {                       // facade: floors of windows, some lit
    if (an.y > .5) { c = shade(base * .55, N, V, .1, 8.); }
    else {
      float u = an.x > .5 ? lp.z * sign(vLN.x) : -lp.x * sign(vLN.z), y = lp.y + vB.y * .5;
      float fw = 1.8 + floor(seed * 3.) * .5, fh = 3.4;
      vec2 cell = vec2(floor(u / fw), floor(y / fh)), f = vec2(fract(u / fw), fract(y / fh));
      float win = step(.14, f.x) * step(f.x, .86) * step(.2, f.y) * step(f.y, .84) * step(fh, y) * step(y, vB.y - 1.);
      float face = dot(vLN, vec3(1, 2, 3));
      float r = h13(vec3(cell, seed * 97.3 + face * 13.1));
      float band = step(.5, h13(vec3(0., cell.y, seed * 31.7 + face))) ;          // whole floors lit together
      float lit = step(r, k * mix(.55, 1.45, band)) * win;
      vec3 wc = mix(vec3(1., .6, .28), vec3(.7, .82, 1.), step(.7, h13(vec3(cell.yx, seed * 7.1 + 2.))));
      wc *= .35 + .8 * h13(vec3(cell, seed + 5.));
      vec3 R = reflect(-V, N);
      vec3 glass = skyAt(R) * (.08 + .5 * pow(1. - max(dot(N, V), 0.), 4.));
      c = shade(base * (1. - .55 * win), N, V, .2, 24.) + win * (1. - lit) * glass;
      emi = lit * wc * vD.rgb * 1.5;
      // windows smaller than a few pixels: their average, so distant towers do not shimmer
      float far = smoothstep(.22, .6, fwidth(u / fw) + fwidth(y / fh));
      emi = mix(emi, k * .32 * vec3(1., .7, .42) * vD.rgb * 1.5 * step(fh, y) * step(y, vB.y - 1.), far);
      c = mix(c, shade(base * .75, N, V, .2, 24.) + .2 * glass, far);
    }
  } else if (mat == 2) {                // container: corrugated steel, rails, a little dirt
    float along = an.z > .5 ? lp.x : lp.z;
    float corr = .5 + .5 * sin(along * TAU / .3);
    float rail = smoothstep(vB.y * .5 - .12, vB.y * .5 - .08, abs(lp.y));
    vec3 b = base * (.78 + .22 * corr) * (1. - .35 * rail);
    b *= .82 + .18 * vn(vW.xz * 1.7 + vW.y * 2.3 + seed * 40.);
    if (an.x > .5) b *= .85 + .15 * step(.5, fract(lp.z * 3.4));
    if (an.y > .5) b *= .7;
    c = shade(b, N, V, .25, 18.);
  } else if (mat == 3) {                // server rack: perforated door, rows of status lights on the front
    float front = step(.5, vLN.z);
    vec2 q = vec2(lp.x, lp.y + vB.y * .5);
    float perf = step(.35, length(fract(q * 38.) - .5));
    vec3 b = base * (front > 0. ? .55 + .45 * perf : .7) * (1. - .7 * smoothstep(vB.x * .5 - .03, vB.x * .5 - .01, abs(lp.x)));
    c = shade(b, N, V, .5, 40.);
    if (front > 0.) {
      vec2 cell = floor(q / vec2(.075, .0445));
      vec2 f = fract(q / vec2(.075, .0445));
      float dotm = smoothstep(.2, .1, length((f - vec2(.5, .5)) * vec2(1., 1.5)));
      float on = step(.62, h13(vec3(cell, seed * 53.))) * step(.08, q.y) * step(q.y, vB.y - .12) * step(abs(lp.x), vB.x * .5 - .06) * step(.3, h12(vec2(cell.y, seed * 11.)));
      float blink = step(.35, h13(vec3(cell, floor(uTime * (2. + 5. * h12(cell + seed)) + seed * 9.))));
      vec3 lc = mix(vec3(.2, 1., .45), vec3(.25, .55, 1.), step(.7, h12(cell * 1.7 + seed)));
      lc = mix(lc, vec3(1., .55, .15), step(.94, h12(cell.yx + seed * 3.)));
      emi = on * dotm * mix(.25, 1., blink) * lc * 3.2 * k;
    }
  } else if (mat == 4) {                // LED wall: picture + graphics behind a pixel grid
    vec2 d = vW.xz - uWall.xy;
    float th = atan(d.x, -d.y);
    vec2 uv = vec2((th + uWall.w) / (2. * uWall.w), (uWallY.y + uWallY.x - vW.y) / uWallY.y);
    float inner = vLN.z > .5 || abs(vLN.x) > .5 ? 1. : 0.;   // front and seams; back and edges dark
    vec3 pic = uWallPic > 0. ? pow(texture(uWallP, vec2((uv.x - .5) * 2.25 + .5, 1. - uv.y)).rgb, vec3(2.2)) : vec3(0);
    pic *= step(abs(uv.x - .5), .222);
    vec4 g = texture(uWallG, uv);
    vec3 s = mix(pic, pow(g.rgb, vec3(2.2)), g.a);
    vec2 px = uv * vec2(1536., 330.);
    vec2 fw = fwidth(px);
    vec2 gl2 = smoothstep(.5, .3, abs(fract(px) - .5));
    float grid = mix(.62 + .38 * gl2.x * gl2.y, 1., clamp(max(fw.x, fw.y) * 1.4, 0., 1.));
    // shown as it was painted: undo the filmic curve the frame will apply again, a little brighter
    c = base * .02 + inner * (-log(1. - clamp(s * 1.12, 0., .985)) / uExpo) * grid * uWallGain;
    c += inner * pow(1. - max(dot(N, V), 0.), 5.) * .02;
  } else if (mat == 5) {                // glossy floor with seams; mirrors the scene
    vec2 t = vW.xz / k;
    vec2 f = abs(fract(t) - .5);
    float seam = smoothstep(.485, .5, max(f.x, f.y));
    vec3 b = base * (1. - .3 * seam) * (.92 + .08 * vn(vW.xz * .7));
    c = shade(b, N, V, .6, 60.);
    float F = .05 + .95 * pow(1. - max(dot(N, V), 0.), 5.);
    float r = mix(.32, .85, F) * (1. - .6 * seam) * vD.r * uReflOn;
    c = mix(c, mirror(vec2(0), .0025), r) + c * .25 * r;
  } else if (mat == 6) {                // emitter
    float blink = seed > .999 ? .08 + .92 * step(.55, fract(uTime * .5 + vD.r)) : 1.;
    emi = base * k * blink;
    c = vec3(0);
  } else if (mat == 7) {                // water: slow ripples, mirrors the sky and the lights
    vec2 p = vW.xz * vec2(.09, .26);
    float t = uTime * .35;
    float e = .015;
    float h0 = vn(p + t) + .5 * vn(p * 2.7 - t * 1.3);
    float hx = vn(p + vec2(e, 0) + t) + .5 * vn((p + vec2(e, 0)) * 2.7 - t * 1.3);
    float hz = vn(p + vec2(0, e) + t) + .5 * vn((p + vec2(0, e)) * 2.7 - t * 1.3);
    vec3 Nw = normalize(vec3(-(hx - h0) / e * .05, 1., -(hz - h0) / e * .12));
    float F = .03 + .97 * pow(1. - max(dot(Nw, V), 0.), 5.);
    vec2 off = Nw.xz * vec2(.018, .045) / max(.3, length(uEye - vW) * .01);
    vec3 refl = mirror(off, .002);
    vec3 Hh = normalize(uSun + V);
    c = base * (mix(uGndCol, uSkyCol, .7)) * .5 + refl * mix(.45, 1., F) * k;
    c += uSunCol * pow(max(dot(Nw, Hh), 0.), 400.) * 6.;
  } else if (mat == 8) {                // glass: tinted, mirrors the sky
    vec3 R = reflect(-V, N);
    float F = .06 + .94 * pow(1. - max(dot(N, V), 0.), 4.);
    c = shade(base, N, V, 1., 120.) + skyAt(R) * F * .8;
    emi = vD.rgb * k;
  } else {                              // matte, with a little grain
    vec3 b = base * (.9 + .1 * vn(vW.xz * 2.3 + vW.y * 3.1 + seed * 17.));
    c = shade(b, N, V, .1 * k, 24.);
  }

  // contact darkening near the ground, for anything standing on it
  if (mat != 5 && mat != 7 && mat != 6 && an.y < .5) c *= mix(.55, 1., smoothstep(0., 1.4, vW.y));
  c += emi * gain;

  float dist = length(uEye - (uMirror < 0. ? vec3(vW.x, -vW.y, vW.z) : vW));
  float fog = (1. - exp(-uFog.x * dist)) * exp(-max(vW.y, 0.) * uFog.y);
  c = mix(c, uFogCol, clamp(fog, 0., 1.));
  o = vec4(tone(c, uExpo), 1.);
}`;

function cube() {
  const P = [], N = [];
  const f = (n, u, v) => {
    const c = (a, b) => [n[0] * .5 + u[0] * a + v[0] * b, n[1] * .5 + u[1] * a + v[1] * b, n[2] * .5 + u[2] * a + v[2] * b];
    const q = [c(-.5, -.5), c(.5, -.5), c(.5, .5), c(-.5, -.5), c(.5, .5), c(-.5, .5)];
    for (const p of q) { P.push(...p); N.push(...n); }
  };
  f([1, 0, 0], [0, 0, -1], [0, 1, 0]); f([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  f([0, 1, 0], [1, 0, 0], [0, 0, -1]); f([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  f([0, 0, 1], [1, 0, 0], [0, 1, 0]); f([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  return { P: new Float32Array(P), N: new Float32Array(N) };
}

export class World {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, depth: true });
    if (!gl) throw new Error('WebGL2 is needed for the news-package style');
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (vs, fs) => {
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    this.sky = prog(SKY_VS, SKY_FS); this.box = prog(BOX_VS, BOX_FS);
    const { P, N } = cube();
    this.vP = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vP); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW);
    this.vN = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vN); gl.bufferData(gl.ARRAY_BUFFER, N, gl.STATIC_DRAW);
    this.vaos = new WeakMap();
    this.dyn = this.vao(new Float32Array(16), gl.DYNAMIC_DRAW);
    this.emptyVao = gl.createVertexArray();
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.wallG = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.none = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.refls = new Map();
    this.pic = this.target(tex);
    this.tex = tex;
  }

  vao(data, usage) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vN); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / 16 };
  }

  target(tex) {
    const gl = this.gl;
    return { tex: tex(), fb: gl.createFramebuffer(), depth: gl.createRenderbuffer(), w: 0, h: 0 };
  }
  sizeTarget(t, w, h, mips) {
    const gl = this.gl;
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (mips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * Renders `scene` through `cam` into the canvas at W × H (or, with o.into = 'pic', into the
   * picture texture the studio wall shows). scene: {boxes: {data, n}, dynamic(t) → {data, n},
   * sky: {zen, hor, low, sun, glow, cloud, stars}, light: {sun, sunCol, sky, gnd}, fog: {col, d, h},
   * spots: [[x, y, z, r, hex, k]], exposure, refl}. o: {time, groups: [8 gains], spots (gain),
   * wall: {canvas, gain, pic (bool)}}.
   */
  render(scene, cam, W, H, o = {}) {
    const gl = this.gl;
    const into = o.into === 'pic' ? this.pic : null;
    if (into) this.sizeTarget(into, W, H, true);
    else if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const C = camera(cam, W, H);
    let st = this.vaos.get(scene.boxes);
    if (!st) { st = this.vao(scene.boxes.data); this.vaos.set(scene.boxes, st); }
    const dyn = scene.dynamic ? scene.dynamic(o.time || 0) : null;
    if (dyn && dyn.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.buf); gl.bufferData(gl.ARRAY_BUFFER, dyn.data, gl.DYNAMIC_DRAW); this.dyn.n = dyn.n; }
    if (o.wall && o.wall.canvas) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.wallG);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.wall.canvas);
    }
    const passes = scene.refl ? [-1, 1] : [1];
    for (const m of passes) {
      const w = Math.max(2, W >> 1), h = Math.max(2, H >> 1), key = `${w}x${h}`;
      if (!this.refls.has(key)) { const t = this.target(this.tex); this.sizeTarget(t, w, h); this.refls.set(key, t); }
      const refl = this.refls.get(key);
      if (m < 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, refl.fb); gl.viewport(0, 0, w, h); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.fb : null); gl.viewport(0, 0, W, H); }
      this.pass(scene, C, W, H, m, st, dyn && dyn.n ? this.dyn : null, { ...o, refl: m < 0 ? this.none : refl.tex, picTex: into ? this.none : this.pic.tex });
    }
    if (into) { gl.bindTexture(gl.TEXTURE_2D, into.tex); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return C;
  }

  pass(scene, C, W, H, mirror, st, dyn, o) {
    const gl = this.gl, S = scene.sky, L = scene.light, Fg = scene.fog, ex = scene.exposure || 1;
    const sun = v3.norm(L.sun);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.sky.p); const su = this.sky.u;
    gl.uniform3fv(su.uR, C.right); gl.uniform3fv(su.uU, C.up); gl.uniform3fv(su.uF, C.fwd);
    gl.uniform2f(su.uTan, C.tanY * C.aspect, C.tanY); gl.uniform1f(su.uMirror, mirror); gl.uniform1f(su.uExpo, ex);
    gl.uniform1f(su.uStars, S.stars || 0); gl.uniform1f(su.uTime, o.time || 0);
    gl.uniform3fv(su.uZen, lin(S.zen)); gl.uniform3fv(su.uHor, lin(S.hor)); gl.uniform3fv(su.uLow, lin(S.low || S.hor));
    gl.uniform3fv(su.uSunDir, v3.norm(S.sun || L.sun)); gl.uniform3fv(su.uGlow, lin(S.glow || '#000000')); gl.uniform3fv(su.uCloud, lin(S.cloud || S.hor));
    gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // boxes
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.useProgram(this.box.p); const u = this.box.u;
    gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform1f(u.uMirror, mirror);
    gl.uniform3fv(u.uEye, C.eye); gl.uniform1f(u.uTime, o.time || 0); gl.uniform1f(u.uExpo, ex);
    gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunCol, lin(L.sunCol).map(c => c * (L.sunK ?? 1)));
    gl.uniform3fv(u.uSkyCol, lin(L.sky).map(c => c * (L.amb ?? 1))); gl.uniform3fv(u.uGndCol, lin(L.gnd).map(c => c * (L.amb ?? 1)));
    gl.uniform3fv(u.uFogCol, lin(Fg.col)); gl.uniform2f(u.uFog, Fg.d, Fg.h || 0);
    gl.uniform3fv(u.uZen, lin(S.zen)); gl.uniform3fv(u.uHor, lin(S.hor));
    const sp = scene.spots || [], A = new Float32Array(32), B = new Float32Array(32), sg = o.spots ?? 1;
    sp.slice(0, 8).forEach((s, i) => { A.set([s[0], s[1], s[2], s[3]], i * 4); const c = lin(s[4]); B.set([c[0], c[1], c[2], s[5] * (typeof sg === 'number' ? sg : sg[i] ?? 1)], i * 4); });
    gl.uniform4fv(u.uSpot, A); gl.uniform4fv(u.uSpotC, B); gl.uniform1i(u.uNSpot, Math.min(8, sp.length));
    const gr = new Float32Array(8).fill(1); (o.groups || []).forEach((g, i) => { gr[i] = g; });
    gl.uniform1fv(u.uGroup, gr);
    gl.uniform2f(u.uRes, mirror < 0 ? W : W, mirror < 0 ? H : H); gl.uniform1f(u.uReflOn, mirror < 0 ? 0 : 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, o.refl); gl.uniform1i(u.uRefl, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.wallG); gl.uniform1i(u.uWallG, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, o.picTex); gl.uniform1i(u.uWallP, 3);
    const w = scene.wall || { cx: 0, cz: 0, r: 1, half: 1, y0: 0, h: 1 };
    gl.uniform4f(u.uWall, w.cx, w.cz, w.r, w.half); gl.uniform2f(u.uWallY, w.y0, w.h);
    gl.uniform1f(u.uWallPic, o.wall && o.wall.pic ? 1 : 0); gl.uniform1f(u.uWallGain, o.wall ? o.wall.gain ?? 1 : 1);
    gl.bindVertexArray(st.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, st.n);
    if (dyn) { gl.bindVertexArray(dyn.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, dyn.n); }
    gl.bindVertexArray(null);
  }
}
