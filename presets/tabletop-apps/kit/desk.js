// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The desk, filmed low in morning light: a WebGL2 renderer for things on a wooden tabletop by a
// window. The sun comes in through the window's panes: their frame and the leaves of a plant
// outside lie over everything as soft shadow (the gobo), objects cast shadows that are sharp where
// they touch and soften with distance (a shadow map read with a blocker search and a wide filter),
// the sky fills the shade with cool light, the wood throws a warm bounce, glass and glaze mirror
// the bright window, and screens glow with their own pictures (Canvas2D, one texture each). Then
// depth of field, bloom and the grade (gl.js). Units are centimetres: x to the right, y up, z
// towards the viewer; the desk's top is y = 0.
import { HEAD, VS_FULL, context, program, msaaTarget2, Post } from './gl.js';
import { M, v3 } from './m.js';

export const STRIDE = 16;   // pos 3, normal 3, colour 3, rough, metal, kind, texture index, uv 2, spare

// kinds of surface
export const KIND = { std: 0, screen: 1, token: 2, decal: 3, leaf: 4, liquid: 5, desk: 6, glow: 7 };

const COMMON = `
uniform vec3 uEye, uSun, uSunCol, uSky, uBounce, uWinDir, uWinC, uWinU, uWinV;
uniform vec2 uWinSize; uniform float uTime, uLeaf, uGoboSoft;
uniform mat4 uLVP; uniform sampler2D uShadow; uniform float uPen, uRange;
uniform vec4 uDeskRect, uWall; uniform vec3 uWallLit;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// the room beyond the desk: a warm wall, the window bright to one side; also what glass mirrors
vec3 room(vec3 rd) {
  float w = max(dot(rd, uWinDir), 0.);
  vec3 c = mix(vec3(.30, .27, .24), vec3(.62, .58, .52), smoothstep(-.35, .45, rd.y));
  c += vec3(1., .96, .88) * (pow(w, 5.) * 1.6 + pow(w, 28.) * 5.);
  return c;
}
vec3 roomAvg() { return vec3(.5, .47, .43); }
// the window between the sun and a point: panes in a frame, mullions, leaves outside
float gobo(vec3 P) {
  float t = dot(uWinC - P, uSun);
  vec3 Q = P + uSun * t - uWinC;
  vec2 q = vec2(dot(Q, uWinU), dot(Q, uWinV));
  float s = .6 + t * uGoboSoft;
  vec2 h = uWinSize * .5;
  float open = smoothstep(-s, s, h.x - abs(q.x)) * smoothstep(-s, s, h.y - abs(q.y));
  float mv = smoothstep(-s, s, abs(q.x) - 2.6);
  float mh = smoothstep(-s, s, abs(q.y - h.y / 3.) - 2.2) * smoothstep(-s, s, abs(q.y + h.y / 3.) - 2.2);
  // leaves of a tree outside, in the upper part of the window, swaying a little
  vec2 lq = q * .055 + vec2(sin(uTime * .45) * .25, cos(uTime * .37) * .15);
  float n = fbm(lq) * .75 + fbm(lq * 2.3 + 3.) * .25;
  float region = smoothstep(-h.y * .95, -h.y * .25, q.y);
  float leaf = 1. - smoothstep(.5 - s * .006, .56 + s * .006, n) * region * uLeaf;
  return open * mv * mh * leaf;
}
// the shadow map read with a blocker search: contact shadows are sharp, far ones soft
const vec2 DISK[16] = vec2[16](vec2(-.94, -.4), vec2(.95, -.77), vec2(-.09, -.93), vec2(.34, .29), vec2(-.92, .46), vec2(-.38, -.04),
  vec2(.75, .35), vec2(.45, -.6), vec2(-.55, -.73), vec2(.12, .7), vec2(-.15, .4), vec2(.6, .86), vec2(-.69, .87), vec2(.19, -.36), vec2(.96, -.07), vec2(-.37, .86));
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float sunShadow(vec3 P, vec3 N) {
  vec4 q = uLVP * vec4(P + N * .12, 1.);
  vec3 s = q.xyz / q.w * .5 + .5;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2832; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float zr = s.z, bias = .0006, bs = 0., bn = 0.;
  for (int i = 0; i < 16; i++) { float d = texture(uShadow, s.xy + R * DISK[i] * .012).r; if (d < zr - bias) { bs += d; bn += 1.; } }
  if (bn < .5) return 1.;
  float zb = bs / bn, pen = clamp((zr - zb) * uRange * uPen / 250., .0004, .012);
  float lit = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 o = R * DISK[i] * pen;
    lit += texture(uShadow, s.xy + o).r >= zr - bias ? 1. : 0.;
    lit += texture(uShadow, s.xy - o * .5).r >= zr - bias ? 1. : 0.;
  }
  return lit / 32.;
}
float ggx(float NdH, float a) { float a2 = a * a, d = NdH * NdH * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
vec3 shadeStd(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float metal, float ao, float vis) {
  vec3 L = uSun, H = normalize(L + V);
  float NdL = max(dot(N, L), 0.), NdV = max(dot(N, V), 1e-3), NdH = max(dot(N, H), 0.);
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 F = F0 + (1. - F0) * pow(1. - NdV, 5.);
  float a = max(rough * rough, .002);
  vec3 spec = uSunCol * ggx(NdH, a) * NdL * vis * F * .25 / max(NdV * .5 + .5, .3);
  vec3 sky = uSky * (.55 + .45 * N.y) + uSky * 1.1 * max(dot(N, uWinDir), 0.);
  vec3 bounce = uBounce * (.35 + .65 * max(-N.y, 0.));
  vec3 diff = alb * (1. - metal) * (uSunCol * NdL * vis + (sky + bounce) * ao);
  vec3 R = reflect(-V, N);
  vec3 env = mix(room(R), roomAvg(), clamp(rough * 1.4, 0., 1.)) * F * ao * (1. - rough * .6);
  return diff + spec + env;
}
`;

const VS_OBJ = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUv;
uniform mat4 uVP, uModel; uniform mat3 uNrm;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec4 vMat; out vec2 vUv; out vec3 vL;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; vL = aPos; vN = uNrm * aNor; vCol = aCol; vMat = aMat; vUv = aUv; gl_Position = uVP * w; }`;

const VS_SHADOW = HEAD + `
layout(location=0) in vec3 aPos;
uniform mat4 uLVP, uModel;
void main() { gl_Position = uLVP * uModel * vec4(aPos, 1.); }`;
const FS_SHADOW = HEAD + `out vec4 o; void main() { o = vec4(1.); }`;

const FS_OBJ = HEAD + COMMON + `
in vec3 vW; in vec3 vN; in vec3 vCol; in vec4 vMat; in vec2 vUv; in vec3 vL;
uniform sampler2D uS0, uS1, uS2, uS3, uS4, uS5, uTok, uDecal, uAO;
uniform float uScrK[6]; uniform float uFade;
layout(location=0) out vec4 o; layout(location=1) out vec4 oDist;
vec3 toLin(vec3 c) { return pow(c, vec3(2.2)); }
vec4 scr(int i, vec2 uv) {
  if (i == 0) return texture(uS0, uv); if (i == 1) return texture(uS1, uv); if (i == 2) return texture(uS2, uv);
  if (i == 3) return texture(uS3, uv); if (i == 4) return texture(uS4, uv); return texture(uS5, uv);
}
float scrK(int i) { return i == 0 ? uScrK[0] : i == 1 ? uScrK[1] : i == 2 ? uScrK[2] : i == 3 ? uScrK[3] : i == 4 ? uScrK[4] : uScrK[5]; }
// oak, planks running across the frame: long warped grain, pores, planks of different tone, seams
vec3 oak(vec2 p, out float rough) {
  float pl = floor(p.y / 16.5), id = h21(vec2(pl, 3.));
  vec2 q = vec2(p.x + id * 300., p.y - pl * 16.5);
  float warp = fbm(vec2(q.x * .006, q.y * .05 + pl * 3.1)) * 16. + fbm(vec2(q.x * .025, q.y * .15 + pl)) * 4.;
  float band = abs(fract((q.y + warp) * .32) - .5) * 2.;
  float late = smoothstep(.6, .98, band) * (.6 + .4 * fbm(q * vec2(.02, .4)));
  float pores = fbm(q * vec2(.05, 1.4));
  float streak = fbm(vec2(q.x * .004, q.y * .4 + pl * 7.));
  vec3 light = vec3(.58, .40, .24), dark = vec3(.38, .235, .12);
  vec3 c = mix(light, dark, late * .38 + pores * .22 + streak * .25);
  c *= .86 + .24 * id;
  float seam = smoothstep(.0, .1, abs(fract(p.y / 16.5 + .5) - .5) * 16.5);
  c *= mix(.62, 1., seam);
  rough = .38 + pores * .18 + late * .08;
  return c;
}
void main() {
  vec3 V = normalize(uEye - vW), N = normalize(vN);
  int kind = int(vMat.z + .5), ti = int(vMat.w + .5);
  if (dot(N, V) < 0. && kind != 6) N = -N;
  vec3 alb = vCol; float rough = vMat.x, metal = vMat.y;
  float vis = sunShadow(vW, N) * gobo(vW);
  float ao = mix(.55, 1., smoothstep(0., 1.6, vW.y));
  vec3 c;
  if (kind == 1) {
    // a screen: its picture glows by its own light under a glass that mirrors the room and the sun
    vec4 t = scr(ti, vUv);
    vec3 em = toLin(t.rgb) * scrK(ti);
    float NdV = max(dot(N, V), 0.), F = .04 + .96 * pow(1. - NdV, 5.);
    vec3 R = reflect(-V, N);
    vec3 H = normalize(uSun + V);
    vec3 sun = uSunCol * ggx(max(dot(N, H), 0.), .03) * max(dot(N, uSun), 0.) * vis * F * .2;
    // the sun's light falling on the screen washes its blacks a little
    vec3 wash = uSunCol * max(dot(N, uSun), 0.) * vis * .035 + uSky * .02;
    vec3 sheen = vec3(1., .96, .9) * pow(max(dot(R, uWinDir), 0.), 5.) * .1;
    c = em * (1. - F) + room(R) * F * .9 + sun + wash + sheen;
  } else if (kind == 2) {
    vec4 t = texture(uTok, vUv);
    alb = mix(alb, toLin(t.rgb), t.a);
    c = shadeStd(vW, N, V, alb, mix(rough, .35, t.a), metal, 1., vis) + toLin(t.rgb) * t.a * .55;
  } else if (kind == 3) {
    vec4 t = texture(uDecal, vUv);
    alb = mix(alb, toLin(t.rgb), t.a);
    c = shadeStd(vW, N, V, alb, rough, 0., ao, vis);
  } else if (kind == 4) {
    // leaves: two-sided, the sun shines through them
    vec3 Nl = N;
    float tr = max(dot(-Nl, uSun), 0.) * vis;
    c = shadeStd(vW, Nl, V, alb, rough, 0., ao, vis) + mix(alb, vec3(.35, .5, .08), .5) * uSunCol * tr * 1.1;
  } else if (kind == 5) {
    c = shadeStd(vW, N, V, alb, .04, 0., 1., vis);
  } else if (kind == 6) {
    // the desk: oak, its contact shadows from the AO map
    float r; vec3 w = oak(vW.xz, r);
    if (vW.y < -.05) { w *= .7; r = .6; }
    vec2 auv = (vW.xz - uDeskRect.xy) / (uDeskRect.zw - uDeskRect.xy);
    float a = 1. - texture(uAO, auv).a * .8;
    c = shadeStd(vW, N, V, w, r, 0., a, vis * mix(.55, 1., a));
  } else if (kind == 7) {
    c = alb;
  } else {
    c = shadeStd(vW, N, V, alb, rough, metal, ao, vis);
  }
  o = vec4(c * uFade, 1.); oDist = vec4(length(uEye - vW));
}`;

// the room behind the desk: a plaster wall in shade at z = uWall.x, a tall window in it at the left
// (uWall.yz: its left and right edge, uWall.w: its sill), the morning sky and a tree beyond it
const FS_BG = HEAD + COMMON + `
in vec2 vUv; uniform mat4 uInvVP; uniform float uFade;
layout(location=0) out vec4 o; layout(location=1) out vec4 oDist;
vec3 wall(vec3 P, float t) {
  vec2 q = P.xy;
  float x0 = uWall.y, x1 = uWall.z, y0 = uWall.w, y1 = y0 + 170.;
  float e = 1.5;
  float inWin = smoothstep(x0 - e, x0 + e, q.x) * smoothstep(x1 + e, x1 - e, q.x) * smoothstep(y0 - e, y0 + e, q.y);
  // the frame: a mullion in the middle, a transom at two thirds, a deep reveal
  float mx = (x0 + x1) * .5, bar = 1. - smoothstep(2.2, 3.4, abs(q.x - mx));
  bar = max(bar, 1. - smoothstep(2.2, 3.4, abs(q.y - (y0 + 105.))));
  bar = max(bar, 1. - smoothstep(4., 6., min(min(q.x - x0, x1 - q.x), q.y - y0)));
  // outside: a bright morning sky, a tree in leaf against it, lit from behind
  float n = fbm(q * .028 + vec2(uTime * .02, 0.)) * .7 + fbm(q * .08 + 4.) * .3;
  float tree = smoothstep(.43, .5, n + (q.y - y0) * .0016 - (q.x - x0) * .0008);
  vec3 sky = mix(vec3(2.4, 2.35, 2.2), vec3(1.5, 1.75, 2.1), smoothstep(y0, y0 + 160., q.y));
  vec3 leaves = mix(vec3(.16, .22, .08), vec3(.9, 1.05, .45), smoothstep(.5, .7, n) * .7);
  vec3 outside = mix(sky, leaves, tree * .9);
  vec3 frame = vec3(.30, .28, .26);
  vec3 win = mix(outside, frame, bar);
  // the wall: warm plaster in shade, lighter near the window
  float d = max(max(x0 - q.x, q.x - x1), max(y0 - q.y, 0.));
  vec3 plaster = uWallLit * (.55 + .9 * exp(-max(q.x - x1, 0.) / 70.)) * (.85 + .15 * smoothstep(-20., 120., q.y));
  return mix(plaster, win, inWin);
}
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 ro = a.xyz / a.w, rd = normalize(b.xyz / b.w - ro);
  float t = rd.z < -1e-3 ? (uWall.x - ro.z) / rd.z : -1.;
  if (t > 0.) { o = vec4(wall(ro + rd * t, t) * uFade, 1.); oDist = vec4(t); }
  else { o = vec4(room(rd) * uFade, 1.); oDist = vec4(6000.); }
}`;

// The air: dust drifting through the sun (points, lit only where the window lets the sun through,
// each as wide as its own blur so out of focus it is a soft disc) and steam rising from a cup.
// Both add light; neither writes depth.
const VS_DUST = HEAD + `
layout(location=0) in vec4 aSeed;
uniform mat4 uVP; uniform vec3 uBoxC, uBoxS, uEyeD; uniform float uTimeD, uFocusD, uApD, uPxD;
out vec3 vP; out float vA;
void main() {
  vec3 r = aSeed.xyz, t = vec3(.011, .006, .008) * uTimeD;
  vec3 q = fract(r + t + .04 * vec3(sin(uTimeD * .5 + aSeed.w * 6.3), sin(uTimeD * .37 + aSeed.w * 4.1), cos(uTimeD * .43 + aSeed.w * 5.)));
  vec3 P = uBoxC + (q - .5) * uBoxS;
  vP = P;
  vec4 c = uVP * vec4(P, 1.);
  float d = length(P - uEyeD), coc = abs(d - uFocusD) / d * uApD;
  float sz = (.08 + .06 * aSeed.w) / d * uPxD;
  gl_PointSize = clamp(max(sz, coc * 2.), 1.5, 30.);
  vA = (sz * sz) / (gl_PointSize * gl_PointSize) * (.5 + aSeed.w);
  gl_Position = c;
}`;
const FS_DUST = HEAD + COMMON + `
in vec3 vP; in float vA; layout(location=0) out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q); if (r2 > 1.) discard;
  float disc = smoothstep(1., .75, r2);
  float lit = gobo(vP) * sunShadow(vP, uSun);
  float fwd = .4 + 1.4 * pow(max(dot(normalize(uEye - vP), -uSun), 0.), 3.);
  o = vec4(uSunCol * lit * fwd * vA * disc * 1.1, 1.);
}`;
const VS_STEAM = HEAD + `
layout(location=0) in vec2 aQ;
uniform mat4 uVP; uniform vec3 uBase, uRight; uniform vec2 uSize;
out vec2 vQ; out vec3 vP;
void main() { vQ = aQ; vec3 P = uBase + uRight * (aQ.x - .5) * uSize.x + vec3(0., aQ.y * uSize.y, 0.); vP = P; gl_Position = uVP * vec4(P, 1.); }`;
const FS_STEAM = HEAD + COMMON + `
in vec2 vQ; in vec3 vP; uniform float uK; layout(location=0) out vec4 o;
void main() {
  float y = vQ.y, x = vQ.x - .5;
  float sway = sin(y * 5. - uTime * 1.3) * .08 * y + fbm(vec2(y * 2. - uTime * .35, 3.)) * .2 * y - .1 * y;
  float w = .05 + .2 * y;
  float n = fbm(vec2((x - sway) * 6. / (.4 + y), y * 3.5 - uTime * .9));
  float dx = (x - sway) / w, core = exp(-dx * dx);
  float dens = core * (.25 + .75 * smoothstep(.38, .75, n)) * smoothstep(0., .15, y) * (1. - smoothstep(.45, 1., y));
  float lit = gobo(vP);
  float fwd = .5 + 2.5 * pow(max(dot(normalize(uEye - vP), -uSun), 0.), 2.);
  o = vec4((uSunCol * lit * fwd * .16 + vec3(.5, .47, .43) * .22) * dens * uK, 1.);
}`;

/** The geometry of one thing, in its own frame (cm); add() to a Desk spec's list. */
export class Geo {
  constructor() { this.v = []; this.i = []; }
  vert(p, n, m, uv = [0, 0]) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], m.col[0], m.col[1], m.col[2], m.rough ?? .5, m.metal ?? 0, m.kind ?? 0, m.tex ?? 0, uv[0], uv[1], 0);
    return this.v.length / STRIDE - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d, n, m, uv) {
    const U = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const i0 = this.vert(a, n, m, U[0]), i1 = this.vert(b, n, m, U[1]), i2 = this.vert(c, n, m, U[2]), i3 = this.vert(d, n, m, U[3]);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
}

export class Desk {
  constructor(canvas, w, h) {
    this.w = w; this.h = h;
    const gl = this.gl = context(canvas, w, h);
    this.post = new Post(gl, w, h);
    this.ms = msaaTarget2(gl, w, h, 4);
    this.P = { obj: program(gl, VS_OBJ, FS_OBJ, 'obj'), shadow: program(gl, VS_SHADOW, FS_SHADOW, 'shadow'), bg: program(gl, VS_FULL, FS_BG, 'bg'),
      dust: program(gl, VS_DUST, FS_DUST, 'dust'), steam: program(gl, VS_STEAM, FS_STEAM, 'steam') };
    // the dust: seeds for 260 motes in a box round the scene (set dust.box per shot)
    const seeds = new Float32Array(260 * 4); let z = 7;
    for (let i = 0; i < seeds.length; i++) { z = (z * 16807) % 2147483647; seeds[i] = (z - 1) / 2147483646; }
    this.vaoDust = gl.createVertexArray(); gl.bindVertexArray(this.vaoDust);
    const db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    this.vaoSteam = gl.createVertexArray(); gl.bindVertexArray(this.vaoSteam);
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    this.dust = { box: [0, 20, -8, 110, 40, 70], k: 1 };
    this.steam = [];   // [{ at: [x, y, z], w, h, k }]
    this.vaoFull = gl.createVertexArray();
    // the sun's shadow map
    const SM = this.smSize = 2048;
    this.smTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.smTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.smFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.smFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.smTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 0])); return t; };
    this.tex = { screens: [0, 1, 2, 3, 4, 5].map(tex), tok: tex(), decal: tex(), ao: tex() };
    this.screens = [];     // { cv, g, dirty } per screen index
    this.scrK = new Float32Array(6).fill(1);
    this.camera = { eye: [0, 30, 80], at: [0, 0, 0], fov: .5, focus: 80, aperture: 20 };
    // morning sun from the back left, through a window 150 cm away
    this.sun = { dir: v3.norm([-.64, .47, -.6]), col: [3.8, 3.05, 2.2], sky: [.27, .32, .41], bounce: [.17, .11, .065], leaf: 1, pen: .06, goboSoft: .016, win: [130, 150], dist: 170 };
    this.deskRect = [-110, -75, 110, 75];
    // the wall behind the desk (z) and its window (left edge, right edge, sill height)
    this.wall = { z: -80, win: [-190, -22, 16], lit: [.36, .305, .245] };
    this.key = '';
    this.objects = [];
  }

  /** A canvas for screen i (w × h px); draw on it and call dirty(i). */
  screen(i, w, h) {
    let s = this.screens[i];
    if (!s || s.cv.width !== w || s.cv.height !== h) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      s = this.screens[i] = { cv, g: cv.getContext('2d'), dirty: true };
    }
    return s;
  }
  dirty(i) { if (this.screens[i]) this.screens[i].dirty = true; }

  /**
   * Builds the desk once per `key`: spec() returns { things: [{ geo, name }], ao(g) (contact
   * shadows on the desk, drawn in cm on a canvas over deskRect), decal(g, W, H) (the static
   * atlas: notes, labels), tokens(g) (the token atlas, may be redrawn with tokensDirty) }.
   */
  build(key, spec) {
    if (key === this.key) return this;
    this.key = key;
    const gl = this.gl, S = spec();
    // contact shadows
    const [x0, z0, x1, z1] = this.deskRect, apx = 6;
    const ac = document.createElement('canvas'); ac.width = (x1 - x0) * apx; ac.height = (z1 - z0) * apx;
    const ag = ac.getContext('2d'); ag.setTransform(apx, 0, 0, apx, -x0 * apx, -z0 * apx); ag.fillStyle = '#000';
    S.ao?.(ag);
    const blur = document.createElement('canvas'); blur.width = ac.width; blur.height = ac.height;
    const bg = blur.getContext('2d'); bg.filter = `blur(${apx * 1.1}px)`; bg.drawImage(ac, 0, 0);
    this._upload(this.tex.ao, blur, true);
    // decal atlas
    const dc = document.createElement('canvas'); dc.width = 2048; dc.height = 1024;
    const dg = dc.getContext('2d'); S.decal?.(dg, dc.width, dc.height);
    this._upload(this.tex.decal, dc, true);
    this.tokCv = document.createElement('canvas'); this.tokCv.width = 2048; this.tokCv.height = 1024;
    this.tokG = this.tokCv.getContext('2d'); S.tokens?.(this.tokG, 2048, 1024); this.tokDirty = true;
    // meshes: one buffer, a range per thing
    const things = S.things ?? [];
    let n = 0; for (const t of things) n += t.geo.v.length;
    const V = new Float32Array(n), I = []; let o = 0, base = 0;
    this.objects = things.map(t => {
      V.set(t.geo.v, o); o += t.geo.v.length;
      const start = I.length; for (const k of t.geo.i) I.push(k + base); base += t.geo.v.length / STRIDE;
      return { name: t.name, start, count: I.length - start, M: t.M ?? M.id(), show: true, cast: t.cast !== false };
    });
    this.byName = Object.fromEntries(this.objects.map(x => [x.name, x]));
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
    const at = (loc, size, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, off * 4); };
    at(0, 3, 0); at(1, 3, 3); at(2, 3, 6); at(3, 4, 9); at(4, 2, 13);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return this;
  }
  _upload(t, cv, mip = false) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, 0x84FE, 8); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Places a thing: a model matrix, or hides it (null). */
  set(name, m) { const o = this.byName?.[name]; if (!o) return; if (m) { o.M = m; o.show = true; } else o.show = false; }

  _view() {
    const c = this.camera, V = M.lookAt(c.eye, c.at, [0, 1, 0]), P = M.persp(c.fov, this.w / this.h, c.near ?? 2, c.far ?? 3000);
    return { V, P, VP: M.mul(P, V) };
  }
  /** A world point (cm) in frame pixels, with its depth. */
  project(p) {
    const q = M.point(this._view().VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
  _sunMatrix() {
    const s = this.sun, c = [0, 0, -5];
    const eye = v3.add(c, v3.mul(s.dir, 220));
    const V = M.lookAt(eye, c, Math.abs(s.dir[1]) > .95 ? [0, 0, -1] : [0, 1, 0]);
    const P = M.ortho(-125, 125, -125, 125, 20, 420);
    return { LVP: M.mul(P, V), range: 400 };
  }
  _common(p, time) {
    const gl = this.gl, u = p.u, s = this.sun;
    gl.uniform3fv(u.uEye, this.camera.eye);
    gl.uniform3fv(u.uSun, s.dir); gl.uniform3fv(u.uSunCol, s.col); gl.uniform3fv(u.uSky, s.sky); gl.uniform3fv(u.uBounce, s.bounce);
    // the window: a plane square to the sun, its centre `dist` cm towards it
    const up = [0, 1, 0], U = v3.norm(v3.cross(up, s.dir)), Vv = v3.cross(s.dir, U);
    gl.uniform3fv(u.uWinC, v3.mul(s.dir, s.dist)); gl.uniform3fv(u.uWinU, U); gl.uniform3fv(u.uWinV, Vv);
    gl.uniform2fv(u.uWinSize, s.win);
    gl.uniform3fv(u.uWinDir, v3.norm([s.dir[0], s.dir[1] * .35, s.dir[2]]));
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uLeaf, s.leaf); gl.uniform1f(u.uGoboSoft, s.goboSoft);
    gl.uniform1f(u.uPen, s.pen); gl.uniform4fv(u.uDeskRect, this.deskRect);
    gl.uniform4fv(u.uWall, [this.wall.z, ...this.wall.win]); gl.uniform3fv(u.uWallLit, this.wall.lit);
  }
  /** One frame: { time, fade (0..1, light), grade (dim: 0..1 darker, or any grade value) }. Set camera, sun, things and screens before. */
  render({ time = 0, fade = 1, grade = {} } = {}) {
    const gl = this.gl, { VP } = this._view(), { LVP, range } = this._sunMatrix();
    // textures that changed
    this.screens.forEach((s, i) => { if (s?.dirty) { this._upload(this.tex.screens[i], s.cv, true); s.dirty = false; } });
    if (this.tokDirty) { this._upload(this.tex.tok, this.tokCv, true); this.tokDirty = false; }
    const draw = (p, uModel, uNrm) => {
      gl.bindVertexArray(this.vao);
      for (const o of this.objects) {
        if (!o.show) continue;
        if (uNrm === null && !o.cast) continue;
        gl.uniformMatrix4fv(uModel, false, o.M);
        if (uNrm) { const m = o.M, inv = M.invert(m); gl.uniformMatrix3fv(uNrm, false, [inv[0], inv[4], inv[8], inv[1], inv[5], inv[9], inv[2], inv[6], inv[10]]); }
        gl.drawElements(gl.TRIANGLES, o.count, gl.UNSIGNED_INT, o.start * 4);
      }
    };
    // the sun's view
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.smFbo); gl.viewport(0, 0, this.smSize, this.smSize);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    { const p = this.P.shadow; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uLVP, false, LVP); draw(p, p.u.uModel, null); }
    // the frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [6000, 0, 0, 1]); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    { const p = this.P.bg; gl.useProgram(p); this._common(p, time); gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP)); gl.uniform1f(p.u.uFade, fade); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    {
      const p = this.P.obj, u = p.u; gl.useProgram(p); this._common(p, time);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uLVP, false, LVP); gl.uniform1f(u.uRange, range);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.smTex); gl.uniform1i(u.uShadow, 0);
      const names = ['uS0', 'uS1', 'uS2', 'uS3', 'uS4', 'uS5'];
      names.forEach((nm, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex.screens[i]); gl.uniform1i(u[nm], 1 + i); });
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.tex.tok); gl.uniform1i(u.uTok, 7);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, this.tex.decal); gl.uniform1i(u.uDecal, 8);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.tex.ao); gl.uniform1i(u.uAO, 9);
      gl.uniform1fv(u.uScrK, this.scrK); gl.uniform1f(u.uFade, fade);
      draw(p, u.uModel, u.uNrm);
      gl.activeTexture(gl.TEXTURE0);
    }
    // the air: light added, depth tested, not written, only into the colour target
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    if (this.dust.k > 0) {
      const p = this.P.dust, u = p.u, c = this.camera; gl.useProgram(p); this._common(p, time);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uLVP, false, LVP); gl.uniform1f(u.uRange, range);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.smTex); gl.uniform1i(u.uShadow, 0);
      const b = this.dust.box;
      gl.uniform3fv(u.uBoxC, b.slice(0, 3)); gl.uniform3fv(u.uBoxS, b.slice(3, 6)); gl.uniform3fv(u.uEyeD, c.eye);
      gl.uniform1f(u.uTimeD, time); gl.uniform1f(u.uFocusD, c.focus ?? v3.len(v3.sub(c.at, c.eye)));
      gl.uniform1f(u.uApD, (c.aperture ?? 0) * Math.min(this.w, this.h) / 1080 * this.dust.k);
      gl.uniform1f(u.uPxD, this.h / (2 * Math.tan(c.fov / 2)));
      gl.bindVertexArray(this.vaoDust); gl.drawArrays(gl.POINTS, 0, Math.round(170 * Math.min(1, this.dust.k)));
    }
    if (this.steam.length) {
      const p = this.P.steam, u = p.u, c = this.camera; gl.useProgram(p); this._common(p, time);
      gl.uniformMatrix4fv(u.uVP, false, VP);
      const fwd = v3.norm(v3.sub(c.at, c.eye)), right = v3.norm(v3.cross(fwd, [0, 1, 0]));
      gl.bindVertexArray(this.vaoSteam);
      for (const st of this.steam) {
        gl.uniform3fv(u.uBase, st.at); gl.uniform3fv(u.uRight, right); gl.uniform2f(u.uSize, st.w ?? 9, st.h ?? 18); gl.uniform1f(u.uK, st.k ?? 1);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
    this.post.resolve2(this.ms);
    const c = this.camera;
    if ((c.aperture ?? 0) > 0) this.post.dof({ focus: c.focus ?? v3.len(v3.sub(c.at, c.eye)), aperture: c.aperture, maxR: c.maxBlur ?? 22 });
    const { dim = 0, ...rest } = grade;
    this.post.finish({ exp: .94 * (1 - dim), bloom: .35, thresh: 1.25, knee: .6, grain: .018, vig: .34, seed: Math.floor(time * 30), contrast: 1.07, sat: 1.04, lift: [.008, .007, .006], ...rest });
  }
}
