// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the diorama renderer: tiles and walls in pixel textures, upright pixel sprites, water,
// the sky by the hour, lamps, glows, light shafts, and the camera's post chain (depth of field, bloom,
// tone, grade). Light is linear; the picture is graded and dithered once at the end.
// The depth-of-field and bloom passes are adapted from an earlier renderer in this project; the
// forward lighting comes from presets/lowpoly-island/kit/shaders.js.

export const MAXL = 16;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler2DArray;
`;

// The light the world shares: sun or moon with its soft shadow, sky and ground, lamps, haze.
const LIGHT = `
uniform vec3 uEye, uSunDir, uSunCol, uAmbUp, uAmbDn, uZen, uHor, uLow, uSunGlow, uFogCol, uLampCol;
uniform float uSunOn, uShadowTex, uFogDen, uFogH, uFogStart, uLamps, uTime;
uniform vec4 uL[${MAXL * 2}];
uniform int uNL;
uniform sampler2DShadow uShadow;
uniform mat4 uSVP;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shadowAt(vec3 w, float bias) {
  vec4 s = uSVP * vec4(w, 1.);
  vec3 q = s.xyz / s.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  // 12-tap rotated Poisson PCF for velvety miniature diorama shadow penumbras.
  float r = 1.8 / uShadowTex, acc = 0.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) acc += texture(uShadow, vec3(q.xy + R * PD[i] * r, q.z - bias));
  return acc / 12.;
}
vec3 skyAt(vec3 d) {
  float y = d.y;
  vec3 c = y > 0. ? mix(uHor, uZen, 1. - exp(-y * 5.)) : mix(uHor, uLow, clamp(-y * 5., 0., 1.));
  float s = max(dot(d, uSunDir), 0.);
  c += uSunGlow * (pow(s, 5.) * .5 + pow(s, 40.) * .8);
  return c;
}
vec3 lamps(vec3 w, vec3 n, float wrap) {
  vec3 acc = vec3(0.);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 2];
    vec3 L = a.xyz - w; float d2 = dot(L, L), r2 = a.w * a.w;
    if (d2 > r2) continue;
    vec4 b = uL[i * 2 + 1];
    float q = d2 / r2, x = 1. - q * q;
    L *= inversesqrt(max(d2, 1e-6));
    acc += b.rgb * (x * x / (1. + d2 * b.w)) * mix(max(dot(n, L), 0.), 1., wrap);
  }
  return acc;
}
vec3 hazed(vec3 col, vec3 p) {
  float dist = length(p - uEye);
  float f = (1. - exp(-max(dist - uFogStart, 0.) * uFogDen)) * exp(-max(p.y, 0.) * uFogH);
  return mix(col, uFogCol, clamp(f, 0., .9));
}
`;

// ------------------------------------------------------------------ tiles, walls, roofs
// Vertex: pos, normal, uv (u, v, layer, ao), tint (rgb, emission), material (flags, rough, -, -).
// flags 1: the emission follows the lamps (windows at night); 2: water-wet sheen.
const VS_TILE_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aUv;
layout(location=3) in vec4 aTint;
layout(location=4) in vec4 aMat;
uniform mat4 uVP, uModel;
`;
export const VS_TILE = HEAD + VS_TILE_IN + `
out vec3 vW; out vec3 vN; out vec4 vUv; out vec4 vTint; out vec4 vMat;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vW = w.xyz; vN = normalize(mat3(uModel) * aNor); vUv = aUv; vTint = aTint; vMat = aMat;
  gl_Position = uVP * w;
}`;
export const VS_TILE_DEPTH = HEAD + VS_TILE_IN + `
void main() { gl_Position = uVP * (uModel * vec4(aPos, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

export const FS_TILE = HEAD + LIGHT + `
in vec3 vW; in vec3 vN; in vec4 vUv; in vec4 vTint; in vec4 vMat;
uniform sampler2DArray uTex;
uniform float uSel;
layout(location=0) out vec4 o;
void main() {
  vec4 tx = texture(uTex, vUv.xyz);
  vec3 alb = tx.rgb * vTint.rgb;
  int flags = int(vMat.x + .5);
  vec3 N = normalize(vN);
  float ndl = dot(N, uSunDir);
  float sh = uSunOn > 0. && ndl > 0. ? shadowAt(vW + N * .04, .0012 + .002 * (1. - ndl)) : 0.;
  vec3 amb = mix(uAmbDn, uAmbUp, N.y * .5 + .5) * vUv.w;
  vec3 col = alb * (uSunCol * max(ndl, 0.) * sh + amb + lamps(vW, N, .15));
  // a wet or polished surface takes a little of the sky
  if ((flags & 2) != 0) {
    vec3 V = normalize(uEye - vW), R = reflect(-V, N);
    float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    col += skyAt(R) * fr * .5;
  }
  // emission: the alpha of the texture marks what glows (glass of a window, embers), the tint scales it
  float e = clamp((1. - tx.a) * 2., 0., 1.) * vTint.a;
  if ((flags & 1) != 0) {
    // Bits 2–5 identify a lighting circuit shared by all texels of a window.
    float room = float((flags >> 2) & 15) / 15.;
    float lit = smoothstep(.06 + .55 * room, .36 + .6 * room, uLamps);
    vec3 glass = mix(vec3(1., .74, .55), vec3(.82, .96, 1.12), room);
    col += uLampCol * glass * (tx.rgb * 1.6 + .4) * e * lit * 2.;
  }
  else col += tx.rgb * e;
  o = vec4(hazed(col, vW), 1.);
}`;

// ------------------------------------------------------------------ sprites
// A sprite stands upright on its foot point and turns to the camera about the vertical (in the shadow pass
// it turns to the sun, so its shadow has its outline). Instance: foot + phase, size (w, h, pivot, flip),
// atlas rect, effects (sway, glow, fade, unlit), tint (rgb, glow follows the lamps).
const VS_SPRITE_IN = `
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 iPos;
layout(location=2) in vec4 iSize;
layout(location=3) in vec4 iRect;
layout(location=4) in vec4 iFx;
layout(location=5) in vec4 iTint;
uniform mat4 uVP;
uniform vec3 uRight, uUp;
uniform float uTime;
vec3 corner(vec3 right, vec3 up) {
  float x = (aQ.x - iSize.z) * iSize.x, y = aQ.y * iSize.y;
  // sway: the top moves, the foot stays; whole pixels would flicker, so it moves smoothly
  float s = sin(uTime * 1.6 + iPos.w) + .4 * sin(uTime * 2.7 + iPos.w * 1.9);
  vec3 p = iPos.xyz + right * x + up * y;
  p += right * (iFx.x * s * aQ.y * aQ.y);
  return p;
}
`;
export const VS_SPRITE = HEAD + VS_SPRITE_IN + `
out vec2 vT; out vec3 vW; out vec4 vFx; out vec4 vTint; out vec3 vN; out float vH;
void main() {
  vec3 p = corner(uRight, uUp);
  vec2 q = vec2(iSize.w < 0. ? 1. - aQ.x : aQ.x, aQ.y);
  vT = mix(iRect.xy, iRect.zw, vec2(q.x, 1. - q.y));
  vW = p; vFx = iFx; vTint = iTint; vH = aQ.y * iSize.y;
  vN = normalize(cross(uUp, uRight));
  gl_Position = uVP * vec4(p, 1.);
}`;
export const VS_SPRITE_DEPTH = HEAD + VS_SPRITE_IN + `
out vec2 vT; out float vF;
void main() {
  vec3 p = corner(uRight, vec3(0., 1., 0.));
  vec2 q = vec2(iSize.w < 0. ? 1. - aQ.x : aQ.x, aQ.y);
  vT = mix(iRect.xy, iRect.zw, vec2(q.x, 1. - q.y)); vF = iTint.a > 1.5 ? 0. : iFx.z;
  gl_Position = uVP * vec4(p, 1.);
}`;
export const FS_SPRITE_DEPTH = HEAD + `
in vec2 vT; in float vF; uniform sampler2D uAtlas;
void main() { if (texture(uAtlas, vT).a < .5 || vF < .5) discard; }`;
export const FS_SPRITE = HEAD + LIGHT + `
in vec2 vT; in vec3 vW; in vec4 vFx; in vec4 vTint; in vec3 vN; in float vH;
uniform sampler2D uAtlas;
layout(location=0) out vec4 o;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec4 tx = texture(uAtlas, vT);
  if (tx.a < .45) discard;
  // fading sprites leave in an ordered dither, as pixels would
  if (vFx.z < 1. && ign(gl_FragCoord.xy) > vFx.z) discard;
  vec3 alb = tx.rgb * vTint.rgb;
  // alpha between .5 and 1 marks pixels that glow (a lamp's glass, a flame): the lower, the brighter
  float e = clamp((1. - tx.a) * 2., 0., 1.) * 2.5 * vFx.y;
  if (mod(vTint.a, 2.) > .5) e *= uLamps;
  if (vFx.w > .5) { o = vec4(hazed(alb * (1. + e * 2.), vW), 1.); return; }
  vec3 N = normalize(vN + vec3(0., .55, 0.));
  float ndl = max(dot(N, uSunDir), 0.) * .55 + .45 * max(uSunDir.y, 0.);
  float sh = uSunOn > 0. ? shadowAt(vW + uSunDir * .35, .0025) : 0.;
  // the foot of a sprite sits in its own contact shade
  float foot = mix(.72, 1., smoothstep(0., .35, vH));
  vec3 amb = mix(uAmbDn, uAmbUp, .75);
  vec3 col = alb * (uSunCol * ndl * sh + amb * foot + lamps(vW + vec3(0., .1, 0.), N, .55));
  col += alb * e;
  o = vec4(hazed(col, vW), 1.);
}`;

// ------------------------------------------------------------------ water
// Flat water: the sky mirrored with Fresnel, ripples drawn on the texel grid (16 to a unit) so they read
// as pixels, the lamps as long broken streaks, and the bed seen through it near the eye.
export const VS_WATER = HEAD + VS_TILE_IN + `
out vec3 vW;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; gl_Position = uVP * w; }`;
export const FS_WATER = HEAD + LIGHT + `
in vec3 vW;
uniform vec3 uDeep, uShallow;
layout(location=0) out vec4 o;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 px = floor(vW.xz * 16.) / 16.;
  float t = uTime;
  float r = vn(px * vec2(.9, 2.6) + vec2(t * .35, t * .12)) * .6 + vn(px * vec2(2.1, 5.) - vec2(t * .5, -t * .2)) * .4;
  float crest = step(.66, r) * (1. - step(.74, r));
  float trough = step(r, .28);
  vec3 V = normalize(uEye - vW);
  vec3 N = normalize(vec3((r - .5) * .12, 1., (vn(px * 3. + t * .3) - .5) * .12));
  float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 R = reflect(-V, N);
  vec3 base = mix(uShallow, uDeep, .55 + .45 * trough);
  vec3 amb = mix(uAmbDn, uAmbUp, .8);
  float sh = uSunOn > 0. ? shadowAt(vW, .002) : 0.;
  vec3 col = base * (amb + uSunCol * max(uSunDir.y, 0.) * sh * .5);
  // Broken, travelling bands across the stream bed, quantised to its pixel grid.
  float stream = vn(px * vec2(1.7, 3.6) + vec2(.8, -.3) * t);
  float caustic = step(abs(stream - r), .052) * step(.3, r);
  col += sh * uSunCol * uShallow * (.3 * caustic);
  // the sky in it, held down: a stream should read as water, not as a strip of sky
  col = mix(col, skyAt(R) * .6, clamp(fr * 1.3, 0., .7));
  col += (uSunCol * .35 * sh + amb * .6) * crest * .6;
  // lamps: a streak toward the eye, broken by the ripples
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 2], b = uL[i * 2 + 1];
    vec3 m = vec3(a.x, 2. * vW.y - a.y, a.z);
    vec3 toM = normalize(m - uEye), toP = normalize(vW - uEye);
    vec3 side = normalize(cross(toM, vec3(0., 1., 0.)));
    float dx = dot(toP - toM, side), dy = dot(toP - toM, vec3(0., 1., 0.));
    float s = exp(-dx * dx * 9000.) * exp(-dy * dy * 160.) * (.35 + crest * 1.6 + step(.5, r) * .4);
    col += b.rgb * s * .05 * min(1., a.w / 6.);
  }
  // the sun's glitter on the crests
  vec3 H = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(N, H), 0.), 300.) * crest * sh * 4.;
  o = vec4(hazed(col, vW), 1.);
}`;

// ------------------------------------------------------------------ sky
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, .99999, 1.); }`;

export const FS_SKY = HEAD + LIGHT + `
in vec2 vUv;
uniform mat4 uInvVP;
uniform vec3 uMoonDir;
uniform float uStars, uMoon;
layout(location=0) out vec4 o;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., 1., 1.), b = uInvVP * vec4(vUv * 2. - 1., -1., 1.);
  vec3 d = normalize(a.xyz / a.w - b.xyz / b.w);
  vec3 c = skyAt(d);
  // two far ranges on the horizon, their ridges stepped like pixels, the nearer one darker
  float az = atan(d.x, d.z), q = floor(az * 260.) / 260.;
  float r1 = .05 + .035 * sin(q * 5.3 + 1.1) + .02 * sin(q * 13.7 + .4) + .008 * sin(q * 41. + 2.);
  float r2 = .028 + .022 * sin(q * 7.1 + 3.) + .012 * sin(q * 19.3 + 1.7) + .005 * sin(q * 53. + .3);
  float yq = floor(d.y * 260.) / 260.;
  vec3 far1 = mix(uFogCol, uZen, .25) * .92, far2 = mix(uFogCol, uZen * .6, .35) * .8;
  if (yq < r1 && d.y > -.02) c = mix(far1, c, smoothstep(.0, r1, yq) * .35);
  if (yq < r2 && d.y > -.02) c = mix(far2, far1, smoothstep(.0, r2, yq) * .3);
  // the sun's disc
  c += uSunGlow * 30. * smoothstep(.9994, .9997, dot(d, uSunDir)) * step(0., uSunDir.y + .05) * (1. - uStars);
  // stars on a grid of cells, twinkling (night only)
  if (uStars > 0. && d.y > 0.) {
    vec2 g = vec2(atan(d.x, d.z) * 90., d.y * 140.);
    vec2 cell = floor(g), f = fract(g) - .5;
    float h = h21(cell);
    if (h > .93) {
      float tw = .6 + .4 * sin(uTime * (1.5 + h * 3.) + h * 40.);
      float sz = h > .99 ? .3 : .18;
      c += vec3(.9, .92, 1.) * step(max(abs(f.x), abs(f.y)), sz) * tw * uStars * (h - .9) * 18. * smoothstep(0., .25, d.y);
    }
  }
  // the moon
  float md = dot(d, uMoonDir);
  c += vec3(1., .96, .85) * uMoon * (smoothstep(.9990, .9993, md) * 6. + pow(max(md, 0.), 300.) * .4);
  o = vec4(c, 1.);
}`;

// ------------------------------------------------------------------ glows: halos, motes, fireflies, embers
// Each glow is a quad turned to the camera: centre + size, colour × intensity + shape (0 soft, 1 a square
// pixel with a halo, 2 a halo only).
export const VS_GLOW = HEAD + `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC;
uniform mat4 uVP; uniform vec3 uRight, uUp;
out vec2 vQ; out vec4 vC;
void main() {
  int k = gl_VertexID % 6;
  vec2 q = k == 0 ? vec2(-1, -1) : k == 1 ? vec2(1, -1) : k == 2 ? vec2(1, 1) : k == 3 ? vec2(-1, -1) : k == 4 ? vec2(1, 1) : vec2(-1, 1);
  vQ = q; vC = aC;
  gl_Position = uVP * vec4(aP.xyz + (uRight * q.x + uUp * q.y) * aP.w, 1.);
}`;
export const FS_GLOW = HEAD + `
in vec2 vQ; in vec4 vC; out vec4 o;
void main() {
  float r = length(vQ);
  float shape = vC.a;
  float a;
  if (shape < .5) a = exp(-r * r * 5.) * (1. - smoothstep(.85, 1., r));
  else if (shape < 1.5) { float sq = step(max(abs(vQ.x), abs(vQ.y)), .16); a = sq * 1.6 + exp(-r * r * 9.) * .45 * (1. - smoothstep(.8, 1., r)); }
  else a = exp(-r * r * 3.) * (1. - smoothstep(.7, 1., r)) * .6;
  o = vec4(vC.rgb * a, 1.);
}`;

// ------------------------------------------------------------------ light shafts
// A shaft is a long quad that turns about its own axis to face the camera: soft at its sides, fading in
// from the top and out toward the ground, with slow bands of dust moving down it.
export const VS_BEAM = HEAD + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC;
uniform mat4 uVP; uniform vec3 uEye;
out vec2 vQ; out vec4 vC; out float vS;
void main() {
  int k = gl_VertexID % 6;
  vec2 q = k == 0 ? vec2(-1, 0) : k == 1 ? vec2(1, 0) : k == 2 ? vec2(1, 1) : k == 3 ? vec2(-1, 0) : k == 4 ? vec2(1, 1) : vec2(-1, 1);
  vec3 axis = aB.xyz - aA.xyz;
  vec3 mid = (aA.xyz + aB.xyz) * .5;
  vec3 side = normalize(cross(axis, uEye - mid));
  float w = mix(aA.w, aB.w, q.y);
  vec3 p = mix(aA.xyz, aB.xyz, q.y) + side * q.x * w;
  vQ = q; vC = aC; vS = length(axis);
  gl_Position = uVP * vec4(p, 1.);
}`;
export const FS_BEAM = HEAD + `
in vec2 vQ; in vec4 vC; in float vS;
uniform float uTime;
out vec4 o;
void main() {
  float side = 1. - smoothstep(.25, 1., abs(vQ.x));
  float along = smoothstep(0., .25, vQ.y) * (1. - smoothstep(.55, 1., vQ.y));
  float bands = .75 + .25 * sin(vQ.y * vS * 1.3 - uTime * .6 + vC.a * 7.) * sin(vQ.x * 3. + vC.a);
  o = vec4(vC.rgb * side * side * along * bands, 1.);
}`;

// ------------------------------------------------------------------ depth of field (half size)
const LENS = `
uniform vec4 uLens; // near, far, focus distance, blur at infinity (full-size px)
uniform float uMaxC;
float linz(float d) { float n = uLens.x, f = uLens.y; return 2. * n * f / (f + n - (d * 2. - 1.) * (f - n)); }
float cocAt(float d) { return clamp(uLens.w * (1. - uLens.z / linz(d)), -uMaxC, uMaxC); }
`;
export const FS_COC = HEAD + LENS + `
in vec2 vUv; uniform sampler2D uSrc, uDepth; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv + uPx * vec2(-.5, -.5)).rgb + texture(uSrc, vUv + uPx * vec2(.5, -.5)).rgb
         + texture(uSrc, vUv + uPx * vec2(-.5, .5)).rgb + texture(uSrc, vUv + uPx * vec2(.5, .5)).rgb;
  float d = min(min(texture(uDepth, vUv + uPx * vec2(-.5, -.5)).r, texture(uDepth, vUv + uPx * vec2(.5, -.5)).r),
                min(texture(uDepth, vUv + uPx * vec2(-.5, .5)).r, texture(uDepth, vUv + uPx * vec2(.5, .5)).r));
  o = vec4(min(c * .25, vec3(40.)), cocAt(d) * .5);
}`;
export const FS_DOF = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uR; out vec4 o;
void main() {
  vec4 c0 = texture(uSrc, vUv);
  float cc = c0.a;
  vec3 acc = c0.rgb; float ws = 1., fg = 0.;
  for (int i = 0; i < 28; i++) {
    float fi = float(i) + .5, r = sqrt(fi / 28.) * uR, a = fi * 2.39996;
    vec4 s = texture(uSrc, vUv + vec2(cos(a), sin(a)) * r * uPx);
    float w = clamp(abs(s.a) - r + 1., 0., 1.);
    if (s.a > cc) w *= clamp(abs(cc) - r + 1., 0., 1.);
    w *= 1. + min(dot(s.rgb, vec3(.3, .5, .2)), 3.) * .25;
    acc += s.rgb * w; ws += w;
    if (s.a < cc - 1.) fg = max(fg, clamp(-s.a - r + 1., 0., 1.));
  }
  o = vec4(acc / ws, max(abs(cc), fg * 2.));
}`;

// ------------------------------------------------------------------ bloom
export const FS_PRE = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uKnee, uThresh; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb
         + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  c = min(c * .25, vec3(60.));
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThresh + uKnee, 0., 2. * uKnee); soft = soft * soft / (4. * uKnee + 1e-4);
  o = vec4(c * max(soft, br - uThresh) / max(br, 1e-4), 1.);
}`;
export const FS_DOWN = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * .25;
  c += (texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb
      + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb) * .1875;
  o = vec4(c, 1.);
}`;
export const FS_UP = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 4.;
  c += (texture(uSrc, vUv + uPx * vec2(-1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(0, -1)).rgb + texture(uSrc, vUv + uPx * vec2(0, 1)).rgb) * 2.;
  c += texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  o = vec4(c / 16., 1.);
}`;

// ------------------------------------------------------------------ the last step
// Depth of field mixed in by the circle of confusion, bloom, a filmic curve, the grade (split toning:
// cool shadows, warm lights), a vignette and dither.
export const FS_FINAL = HEAD + LENS + `
in vec2 vUv; uniform sampler2D uSrc, uDof, uBloom, uDepth; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uDofOn, uFade;
uniform vec3 uLift, uGain;
out vec4 o;
vec3 agx(vec3 v) {
  const mat3 ins = mat3(.842479,.042328,.042376, .078434,.878469,.078434, .079224,.079166,.879143);
  const mat3 outm = mat3(1.196879,-.052897,-.052972, -.098021,1.151903,-.098043, -.099030,-.098961,1.151074);
  vec3 x = max(ins * max(v, 0.), vec3(1e-6));
  x = clamp((log2(x) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = x * x, x4 = x2 * x2;
  vec3 y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  return clamp(outm * y, 0., 1.);
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec2 centered = vUv - .5;
  vec2 ca = centered * dot(centered, centered) * 2.0 / uRes;
  vec3 c = vec3(texture(uSrc, vUv + ca).r, texture(uSrc, vUv).g, texture(uSrc, vUv - ca).b);
  if (uDofOn > .5) {
    vec4 b = texture(uDof, vUv);
    float k = max(smoothstep(.6, 2., abs(cocAt(texture(uDepth, vUv).r))), smoothstep(.6, 1.6, b.a * 2.));
    c = mix(c, b.rgb, k);
  }
  // Warm red-orange lantern halation + HD-2D optical bloom.
  c += texture(uBloom, vUv).rgb * uBloomK * 1.25 * vec3(1.10, .96, .84);
  c *= uExp;
  float linL = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.93, .96, 1.08), vec3(1.07, 1.01, .92), smoothstep(.14, 1.15, linL));
  vec3 mapped = mix(pow(max(aces(c), 0.), vec3(1. / 2.2)), agx(c), .65);
  float l = dot(mapped, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), mapped, uSat * 1.06);
  c = (c - .5) * (uContrast * 1.05) + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = centered * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - (uVig * 1.12) * smoothstep(.32, 1.25, length(q) / max(1., uRes.x / uRes.y) * 1.25);
  c *= uFade;
  c += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 17.1) - 1.) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
