// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The renderer's shaders. Light is linear HDR until the last pass. Materials (the `kind` of a
// vertex): plain paint, facades with windows, paving, asphalt, shop glass, light sources, foliage,
// metal, lawn, roof tiles. A sun with a shadow map, a sky dome for the ambient light, up to 24
// lamps (point or spot), fog. Particles (smoke and light), then a bloom chain and the camera's
// look per view: exposure, grade, monochrome, noise, scanlines, a wide lens's barrel, softness,
// a coarse sensor, a freeze. Written for this preset family, after this project's simulation
// renderer (presets/simulation/kit/shaders.js).

export const KIND = { plain: 0, facade: 1, paving: 2, asphalt: 3, glass: 4, emit: 5, foliage: 6, metal: 7, lawn: 8, roof: 9, skin: 10, cloth: 11 };
export const NL = 24;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`;

const NOISE = `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ return h21(p.xy + p.z * 17.17); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
`;

// ------------------------------------------------------------------ the scene

export const VS_MAIN = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
layout(location=4) in vec4 iM0;
layout(location=5) in vec4 iM1;
layout(location=6) in vec4 iM2;
layout(location=7) in vec4 iM3;
layout(location=8) in vec4 iTint;
layout(location=9) in vec4 iX;
uniform mat4 uVP, uModel;
uniform float uInst;
out vec3 vP, vN, vL;
out vec4 vC, vMat, vX;
void main(){
  mat4 m = uInst > .5 ? mat4(iM0, iM1, iM2, iM3) : uModel;
  vec4 w = m * vec4(aPos, 1.);
  vP = w.xyz; vL = aPos;
  vN = normalize(mat3(m) * aNrm);
  vec4 tint = uInst > .5 ? iTint : vec4(1.);
  vC = vec4(aCol.rgb * tint.rgb, aCol.a);
  vMat = aMat;
  vX = uInst > .5 ? iX : vec4(0.);
  gl_Position = uVP * w;
}`;

export const FS_MAIN = HEAD + `
in vec3 vP, vN, vL;
in vec4 vC, vMat, vX;
uniform vec3 uEye, uSun, uSunCol, uSkyTop, uSkyHor, uGround;
uniform float uNight, uTime, uWet;
uniform vec4 uFog;          // colour rgb, density
uniform float uFogH;        // height falloff
uniform mat4 uSVP;
uniform sampler2DShadow uShadow;
uniform float uShadowTexel, uShadowOn;
uniform vec4 uLP[${NL}];    // position, range
uniform vec4 uLC[${NL}];    // colour, cos of the spot's outer angle (-2: a point lamp)
uniform vec4 uLD[${NL}];    // spot direction, cos of the inner angle
uniform int uNL;
out vec4 o;
${NOISE}
float shadowAt(vec3 p, vec3 n){
  vec4 s = uSVP * vec4(p + n * .06, 1.);
  vec3 q = s.xyz / s.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float t = uShadowTexel, a = 0.;
  a += texture(uShadow, vec3(q.xy + vec2(-.6, -.6) * t, q.z));
  a += texture(uShadow, vec3(q.xy + vec2(.6, -.6) * t, q.z));
  a += texture(uShadow, vec3(q.xy + vec2(-.6, .6) * t, q.z));
  a += texture(uShadow, vec3(q.xy + vec2(.6, .6) * t, q.z));
  return a * .25;
}
vec3 skyCol(vec3 d){
  float y = clamp(d.y, -1., 1.);
  vec3 c = mix(uSkyHor, uSkyTop, pow(max(y, 0.), .55));
  return y < 0. ? mix(uSkyHor, uGround, clamp(-y * 3., 0., 1.)) : c;
}
void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vP);
  vec3 base = vC.rgb;
  float ao = vC.a, rough = vMat.x, kind = vMat.y, p1 = vMat.z, p2 = vMat.w;
  float spec = .04, metal = 0.;
  vec3 emitC = vec3(0.);
  float seed = vX.x;
  // ---- materials
  if (kind > .5 && kind < 1.5) {
    // a facade: floors of 3.1 m, windows on a 2.7 m pitch, from 4 m up (the shops are their own)
    vec3 T = normalize(cross(vec3(0, 1, 0), N));
    float u = dot(vP, T) + seed * 7.3, v = vP.y;
    float isWall = step(abs(N.y), .5);
    vec2 cell = vec2(floor(u / 2.7), floor((v - 4.) / 3.1));
    vec2 f = vec2(fract(u / 2.7), fract((v - 4.) / 3.1));
    float win = isWall * step(4.4, v) * step(.2, f.x) * step(f.x, .8) * step(.18, f.y) * step(f.y, .78);
    float frame = isWall * step(4.4, v) * step(.17, f.x) * step(f.x, .83) * step(.15, f.y) * step(f.y, .81) * (1. - win);
    float r = h21(cell + seed * 13.1 + floor(p2 * 9.));
    // plaster, brick or stone in the wall itself
    float grain = vn(vP.xz * 3. + vP.y * 2.) * .5 + vn(vec2(u, v) * 9.) * .5;
    if (p1 > .5 && p1 < 1.5) { // brick courses
      float row = floor(v / .075), b = fract((u + mod(row, 2.) * .12) / .24), c = fract(v / .075);
      float joint = step(b, .06) + step(c, .12);
      base *= mix(.86 + .2 * h21(vec2(floor((u + mod(row, 2.) * .12) / .24), row)), .62, clamp(joint, 0., 1.));
    } else {
      base *= .9 + .14 * grain;
    }
    // a cornice line at each floor
    base *= 1. - .18 * isWall * step(fract((v - 4.) / 3.1), .04) * step(4., v);
    base = mix(base, base * .55, frame);
    if (win > .5) {
      // glass: the sky mirrored by day, a room behind it by night
      vec3 R = reflect(-V, N);
      float fr = .08 + .9 * pow(1. - max(dot(N, V), 0.), 4.);
      vec3 glass = skyCol(R) * (.12 + .5 * fr) * (.7 + .3 * h21(cell + 3.7));
      // a third of the rooms lit by night, most of them dimly: bulbs, a few cold screens
      float hb = h21(cell * 3.1 + seed);
      float lit = step(r, uNight * .3) * (.1 + .55 * hb * hb);
      float tone = fract(r * 7.);
      vec3 lampC = tone > .88 ? vec3(.5, .66, 1.) : mix(vec3(1., .55, .25), vec3(1., .8, .58), tone / .88);
      vec3 room = lampC * lit * (.55 + .8 * f.y);
      // drawn curtains glow warmer and softer
      float curtain = step(.62, fract(r * 13.));
      room = mix(room, room * vec3(1., .78, .55) * .55, curtain);
      emitC = room + glass;
      base = vec3(0.); spec = 0.;
    }
  } else if (kind > 1.5 && kind < 2.5) {
    // paving: flagstones (p2 0) or setts (p2 1), p1 the size in metres
    float s = max(p1, .1);
    vec2 q = vP.xz / s;
    if (p2 > .5) q.x += mod(floor(q.y), 2.) * .5;
    vec2 f = fract(q), id = floor(q);
    float j = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
    float joint = 1. - smoothstep(.02, .06, j);
    base *= (.86 + .22 * h21(id)) * (.92 + .1 * vn(vP.xz * 6.));
    base *= 1. - joint * .45;
    rough = mix(rough, .3, uWet);
  } else if (kind > 2.5 && kind < 3.5) {
    // asphalt: fine grain, darker in the wheel tracks, patches
    base *= .82 + .3 * vn(vP.xz * 9.) * vn(vP.xz * 1.3 + 4.);
    base *= .9 + .12 * fbm(vP.xz * .2);
    rough = mix(.85, .18, uWet);
    spec = mix(.03, .08, uWet);
  } else if (kind > 3.5 && kind < 4.5) {
    // shop glass: dark, mirrors the street, the shop lit behind it
    vec3 R = reflect(-V, N);
    float fr = .06 + .9 * pow(1. - max(dot(N, V), 0.), 4.);
    vec3 shop = base * (.25 + p1 * (1.6 + 1.6 * uNight)) * (.75 + .5 * vn(vP.xy * 1.3 + vP.zy));
    emitC = shop * (1. - fr) + skyCol(R) * fr * .9;
    base = vec3(.01); spec = 0.;
  } else if (kind > 4.5 && kind < 5.5) {
    // a light source: its colour times its strength (vertex or instance)
    emitC = base * max(p1, vX.y);
    base = vec3(0.); spec = 0.;
  } else if (kind > 5.5 && kind < 6.5) {
    // foliage: clumps of light and dark, a ragged edge where the crown turns away
    float c = vn(vP.xz * 1.7 + vP.y * 1.9) * .6 + vn(vP.xy * 4.1 + vP.z * 3.) * .4;
    float leaf = vn(vP.xy * 2.4 + vP.zx * 1.9) * .7 + vn(vP.xz * 6.1 + vP.y * 5.) * .3;
    if (abs(dot(N, V)) < .38 && leaf < .5) discard;
    base *= .5 + .7 * c;
    ao *= .55 + .45 * clamp((vP.y - p1) / 2.5, 0., 1.);
  } else if (kind > 6.5 && kind < 7.5) {
    metal = 1.; spec = .5;
  } else if (kind > 7.5 && kind < 8.5) {
    base *= .82 + .3 * vn(vP.xz * 2.3) * vn(vP.xz * .4 + 3.);
  } else if (kind > 8.5 && kind < 9.5) {
    // roof tiles
    vec3 T = normalize(cross(vec3(0, 1, 0), N));
    float u = dot(vP, T), v = dot(vP, normalize(cross(N, T)));
    float row = floor(v / .32);
    base *= (.8 + .25 * h21(vec2(floor((u + mod(row, 2.) * .15) / .3), row))) * (1. - .3 * step(fract(v / .32), .12));
  }
  // ---- light
  vec3 L = normalize(uSun);
  float ndl = max(dot(N, L), 0.);
  float sh = ndl > 0. ? (uShadowOn > .5 ? shadowAt(vP, N) : 1.) : 0.;
  vec3 amb = mix(uGround * .9, uSkyTop * .55 + uSkyHor * .45, N.y * .5 + .5);
  vec3 diff = uSunCol * ndl * sh + amb * ao;
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(N, H), 0.), mix(6., 220., 1. - rough)) * (1. - rough) * sh * ndl;
  vec3 specC = uSunCol * sp * mix(vec3(spec * 4.), base, metal);
  // a wet ground mirrors the sky
  if (kind > 1.5 && kind < 3.5 && uWet > 0.) {
    vec3 R = reflect(-V, N);
    float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    specC += skyCol(R) * fr * uWet * .7;
  }
  for (int i = 0; i < ${NL}; i++) {
    if (i >= uNL) break;
    vec3 d = uLP[i].xyz - vP; float r = length(d); vec3 l = d / max(r, 1e-3);
    float att = 1. / (1. + r * r / (uLP[i].w * uLP[i].w * .08));
    att *= clamp(1. - r / (uLP[i].w * 2.4), 0., 1.);
    if (uLC[i].w > -1.5) att *= smoothstep(uLC[i].w, uLD[i].w, dot(-l, uLD[i].xyz));
    float nl = max(dot(N, l), 0.);
    diff += uLC[i].rgb * nl * att;
    vec3 h = normalize(l + V);
    specC += uLC[i].rgb * pow(max(dot(N, h), 0.), mix(6., 160., 1. - rough)) * (1. - rough) * att * nl * mix(spec * 4., 1., metal);
    if (kind > 1.5 && kind < 3.5 && uWet > 0.) {
      // the lamp's streak on the wet ground
      vec3 R = reflect(-V, N);
      specC += uLC[i].rgb * pow(max(dot(R, l), 0.), 60.) * uWet * att * 3.;
    }
  }
  // paint can glow too (a lamp head, a lit sign): the instance's glow
  if (vX.y > 0. && (kind < 4.5 || kind > 5.5)) emitC += vC.rgb * vX.y;
  vec3 col = base * diff + specC + emitC;
  // ---- fog by distance, thinner with height
  float dist = length(uEye - vP);
  float fog = 1. - exp(-dist * uFog.a * exp(-max(vP.y, 0.) * uFogH));
  col = mix(col, uFog.rgb, clamp(fog, 0., 1.));
  o = vec4(col, 1.);
}`;

export const VS_DEPTH = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=4) in vec4 iM0;
layout(location=5) in vec4 iM1;
layout(location=6) in vec4 iM2;
layout(location=7) in vec4 iM3;
uniform mat4 uVP, uModel;
uniform float uInst;
void main(){ mat4 m = uInst > .5 ? mat4(iM0, iM1, iM2, iM3) : uModel; gl_Position = uVP * m * vec4(aPos, 1.); }`;
export const FS_DEPTH = HEAD + `out vec4 o; void main(){ o = vec4(1.); }`;

// the sky behind everything: a gradient, the sun, a high thin cloud, stars at night
export const VS_FULL = HEAD + `
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
export const FS_SKY = HEAD + `
in vec2 vUv;
uniform mat4 uInvVP;
uniform vec3 uSun, uSunCol, uSkyTop, uSkyHor, uGround;
uniform float uNight, uCloud, uTime;
uniform vec4 uFog;
out vec4 o;
${NOISE}
void main(){
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  float y = d.y;
  vec3 c = mix(uSkyHor, uSkyTop, pow(clamp(y, 0., 1.), .5));
  float sd = max(dot(d, normalize(uSun)), 0.);
  c += uSunCol * (pow(sd, 900.) * 18. + pow(sd, 12.) * .25) * step(0., uSun.y + .05);
  // clouds on a high plane
  if (y > 0.) {
    vec2 q = d.xz / (y + .08) * 1.6 + vec2(uTime * .01, 0.);
    float cl = smoothstep(.45, .85, fbm(q * .7)) * uCloud * smoothstep(0., .25, y);
    vec3 cc = mix(uSkyHor * 1.2, uSunCol * .25 + uSkyHor, .4);
    c = mix(c, cc, cl * .7);
    // stars at night
    vec2 sp = d.xz / (y + .2) * 220.;
    float st = step(.9992, h21(floor(sp))) * uNight * smoothstep(.15, .6, y) * (1. - cl);
    c += vec3(st) * .6;
  } else {
    c = mix(uSkyHor, uGround, clamp(-y * 4., 0., 1.));
  }
  c = mix(c, uFog.rgb, .35 * exp(-max(y, 0.) * 12.));
  o = vec4(c, 1.);
}`;

// ------------------------------------------------------------------ particles

export const VS_PART = HEAD + `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iP;    // position, size
layout(location=2) in vec4 iC;    // colour (linear), alpha
layout(location=3) in vec4 iX;    // spin, kind (0 smoke, 1 light), seed, stretch
uniform mat4 uVP;
uniform vec3 uRight, uUp;
out vec2 vQ; out vec4 vC; out vec4 vX; out vec3 vP;
void main(){
  float a = iX.x, c = cos(a), s = sin(a);
  vec2 q = vec2(c * aQ.x - s * aQ.y, s * aQ.x + c * aQ.y);
  vec3 p = iP.xyz + (uRight * q.x + uUp * q.y * (1. + iX.w)) * iP.w;
  vQ = aQ; vC = iC; vX = iX; vP = p;
  gl_Position = uVP * vec4(p, 1.);
}`;
export const FS_PART = HEAD + `
in vec2 vQ; in vec4 vC; in vec4 vX; in vec3 vP;
uniform vec3 uSun, uSunCol, uSkyTop, uSkyHor;
uniform vec4 uFog;
uniform vec3 uEye;
out vec4 o;
${NOISE}
void main(){
  float r = length(vQ);
  if (vX.y < .5) {
    // smoke: a soft puff with a ragged edge, lit a little from the sun's side
    float n = fbm(vQ * 2.2 + vX.z * 17.);
    float a = smoothstep(1., .25, r + (n - .5) * .7) * vC.a;
    if (a < .003) discard;
    vec3 lit = vC.rgb * (mix(uSkyHor, uSkyTop, .5) * .9 + uSunCol * .35 * (.6 + .4 * dot(normalize(vec3(vQ, .6)), normalize(vec3(.4, .7, .5)))));
    float dist = length(uEye - vP);
    lit = mix(lit, uFog.rgb, clamp(1. - exp(-dist * uFog.a), 0., 1.));
    o = vec4(lit * a, a);
  } else {
    // light: a hot core and a falloff, added
    float a = exp(-r * r * 5.) + .4 * exp(-r * r * 40.);
    a *= smoothstep(1., .7, r);
    o = vec4(vC.rgb * a * vC.a, 0.);
  }
}`;

// ------------------------------------------------------------------ post (per view)

// Every post pass reads only the part of its source the view filled: uv is clamped to uMax.
export const FS_PRE = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx, uMax, uScale; uniform float uThresh, uKnee; out vec4 o;
vec3 tap(vec2 uv){ return texture(uSrc, min(uv, uMax)).rgb; }
void main(){
  vec2 uv = vUv * uScale;
  vec3 c = (tap(uv + vec2(-uPx.x, -uPx.y)) + tap(uv + vec2(uPx.x, -uPx.y)) + tap(uv + vec2(-uPx.x, uPx.y)) + tap(uv + vec2(uPx.x, uPx.y))) * .25;
  float l = max(c.r, max(c.g, c.b));
  float k = clamp(l - uThresh + uKnee, 0., 2. * uKnee); k = k * k / (4. * uKnee + 1e-4);
  o = vec4(c * max(k, l - uThresh) / max(l, 1e-4), 1.);
}`;
export const FS_DOWN = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx, uMax, uScale; out vec4 o;
vec3 tap(vec2 uv){ return texture(uSrc, clamp(uv, vec2(0.), uMax)).rgb; }
void main(){
  vec2 uv = vUv * uScale;
  vec3 c = tap(uv) * .5;
  c += (tap(uv + vec2(-uPx.x, -uPx.y)) + tap(uv + vec2(uPx.x, -uPx.y)) + tap(uv + vec2(-uPx.x, uPx.y)) + tap(uv + vec2(uPx.x, uPx.y))) * .125;
  o = vec4(c, 1.);
}`;
export const FS_UP = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx, uMax, uScale; out vec4 o;
vec3 tap(vec2 uv){ return texture(uSrc, clamp(uv, vec2(0.), uMax)).rgb; }
void main(){
  vec2 uv = vUv * uScale;
  vec3 c = tap(uv) * 4.;
  c += tap(uv + vec2(uPx.x, 0)) * 2. + tap(uv - vec2(uPx.x, 0)) * 2. + tap(uv + vec2(0, uPx.y)) * 2. + tap(uv - vec2(0, uPx.y)) * 2.;
  c += tap(uv + uPx) + tap(uv - uPx) + tap(uv + vec2(uPx.x, -uPx.y)) + tap(uv + vec2(-uPx.x, uPx.y));
  o = vec4(c / 16., 1.);
}`;

// The camera's look. uv is the view's own 0..1; the scene sits at uv * uScale of the work texture.
export const FS_FINAL = HEAD + `
in vec2 vUv;
uniform sampler2D uSrc, uBloom;
uniform vec2 uScale, uMax, uBMax, uRes;
uniform float uExp, uBloomK, uSat, uCon, uVig, uMono, uNoise, uLines, uBarrel, uFill, uSoft, uSharp, uFreeze, uCA, uStep, uPix, uFade, uBlack;
uniform vec3 uTint, uLift, uFadeTo;
out vec4 o;
${NOISE}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 tap(vec2 uv){ return texture(uSrc, clamp(uv * uScale, vec2(0.), uMax)).rgb; }
vec3 tapB(vec2 uv){ return texture(uBloom, clamp(uv * uScale, vec2(0.), uBMax)).rgb; }
void main(){
  vec2 uv = vUv;
  // a wide lens bends the picture (barrel); the view was rendered wider to fill the corners
  vec2 c = uv - .5; float asp = uRes.x / uRes.y;
  vec2 cc = vec2(c.x * asp, c.y);
  float r2 = dot(cc, cc);
  vec2 bent = .5 + c * (1. + uBarrel * r2) / (1. + uBarrel * .25 * (asp * asp + 1.) * uFill);
  // a coarse sensor: the picture sampled on fewer pixels
  if (uPix > 0.) bent = (floor(bent * uRes / uPix) + .5) * uPix / uRes;
  vec2 px = 1. / uRes;
  vec3 col;
  if (uCA > 0.) {
    vec2 dir = (bent - .5) * uCA * .006;
    col = vec3(tap(bent + dir).r, tap(bent).g, tap(bent - dir).b);
  } else col = tap(bent);
  if (uSoft > 0. || uSharp > 0.) {
    vec3 bl = (tap(bent + vec2(px.x, 0)) + tap(bent - vec2(px.x, 0)) + tap(bent + vec2(0, px.y)) + tap(bent - vec2(0, px.y))) * .25;
    col = mix(col, bl, clamp(uSoft, 0., 1.));
    col += (col - bl) * uSharp;
  }
  col += tapB(bent) * uBloomK;
  col *= uExp;
  col = aces(col);
  // grade
  float l = dot(col, vec3(.2126, .7152, .0722));
  col = mix(vec3(l), col, uSat);
  col = (col - .5) * uCon + .5;
  // monochrome (CCTV, a freeze), then the camera's tint
  float lm = dot(col, vec3(.3, .59, .11));
  col = mix(col, vec3(lm), max(uMono, uFreeze));
  col = col * uTint + uLift;
  col *= 1. - uFreeze * .22;
  // scanlines / interlace
  if (uLines > 0.) col *= 1. - uLines * (.5 + .5 * sin(gl_FragCoord.y * 3.14159));
  // vignette
  col *= 1. - uVig * smoothstep(.2, .95, length(c * vec2(1., 1.1)) * 1.25);
  // noise, a new pattern per step of the camera's clock
  if (uNoise > 0.) {
    float n = h21(floor(gl_FragCoord.xy / max(1., uPix * .5)) + uStep * 17.31) - .5;
    col += n * uNoise * (1.2 - lm);
  }
  // outside the bent picture the lens shows black
  float inside = step(0., bent.x) * step(bent.x, 1.) * step(0., bent.y) * step(bent.y, 1.);
  col *= inside;
  col = mix(uFadeTo, col, uFade);
  col *= 1. - uBlack;
  o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.);
}`;
