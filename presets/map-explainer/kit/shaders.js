// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the map: a globe of raised country tiles in a sea that is pale over the shelf and deep
// in the ocean, one low sun with soft shadows, the sky (or space) around it, an atmosphere on the limb,
// haze toward the horizon, and light that is drawn on: routes, rings and city lights, added in a second
// pass so they glow. Then a focus blur, bloom, tone and grade.
// The frame, shadow, focus blur, bloom and grade chain are this project's data-sculpture shaders
// (presets/data-sculpture/kit/shaders.js), which came from its brick-toy and glass-product renderers.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see globe.js): pos, normal, colour + alpha, material (rough, kind, across, flags).
// Instances add a model matrix (4 × vec4), a tint and an extra vec4.
const VS_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
layout(location=4) in vec4 iM0;
layout(location=5) in vec4 iM1;
layout(location=6) in vec4 iM2;
layout(location=7) in vec4 iM3;
layout(location=8) in vec4 iTint;
layout(location=9) in vec4 iX;
uniform mat4 uVP, uModel;
uniform float uInst, uSeed, uLift;
uniform vec4 uTint;
mat4 modelOf() { return uInst > .5 ? uModel * mat4(iM0, iM1, iM2, iM3) : uModel; }
// a tile's top and the top of its walls (flag 8) rise with the tile; the foot of the wall stays
vec4 placed(mat4 model) {
  vec4 w = model * vec4(aPos, 1.);
  if ((int(aMat.w + .5) & 8) != 0) w.xyz += normalize(w.xyz) * uLift;
  return w;
}
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP;
uniform float uNOff;
out vec3 vW; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec4 vTint; out vec4 vSh; out vec4 vX;
void main() {
  mat4 model = modelOf();
  vec4 w = placed(model);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  // the lift bit (8) differs between the foot and the top of a wall: keep it out of the interpolated flags
  vCol = aCol; vMat = vec4(aMat.xyz, float(int(aMat.w + .5) & 7));
  vTint = (uInst > .5 ? iTint : vec4(1.)) * uTint;
  vX = uInst > .5 ? iX : vec4(uSeed, 0., 0., 0.);
  vSh = uSVP * vec4(w.xyz + vN * uNOff, 1.);
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { gl_Position = uVP * placed(modelOf()); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

const NOISE = `
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

// The sky as everything sees it: space round the globe, or, close to the ground, a sky that is pale and
// warm at the horizon and deep overhead, with the sun's glow in it. uSpace mixes the two.
const SKY = `
uniform vec3 uSunDir, uSunCol, uZenith, uHorizon, uUp, uSpaceCol;
uniform float uSpace;
vec3 skyAt(vec3 d, vec3 up) {
  float e = dot(d, up), s = max(dot(d, uSunDir), 0.);
  vec3 sky = mix(uHorizon, uZenith, smoothstep(-.02, .55, e));
  sky += uSunCol * (pow(s, 6.) * .18 + pow(s, 90.) * .9) * smoothstep(-.1, .05, e);
  vec3 space = uSpaceCol * (1. + .6 * pow(s, 4.)) + uSunCol * pow(s, 400.) * 3.;
  return mix(sky, space, uSpace);
}
`;

// kinds: plain 0 (pins, ships, pillars), land 1, sea 2, line 3 (borders, rivers, drawn on the land),
// glow 4 (light drawn on: routes, rings; added), atmosphere 5 (added), sky 6, lights 7 (cities at night, added)
export const KINDS = { plain: 0, land: 1, sea: 2, line: 3, glow: 4, atmosphere: 5, sky: 6, lights: 7 };

export const FS_MAIN = HEAD + NOISE + SKY + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh; in vec4 vX;
uniform vec3 uEye, uAtm, uDeep, uMid, uShallow, uJoint;
uniform float uSunOn, uHaze, uTime, uR, uGlow, uLineKm, uLines;
uniform vec4 uFlow;    // light running along a line: wavelength km, km per second, amount, head length km
uniform vec2 uDraw;    // a line drawn from .x to .y km
uniform vec4 uSpot;    // the pool of light: centre (world), radius (units); radius 0 = none
uniform float uFocus;  // the distance from the eye to the place looked at
uniform sampler2DShadow uShadow;
uniform sampler2D uShadowRaw, uCoast, uCoastR;
uniform vec4 uShadowP; // 1 / map size, depth range, half width of the map, tan of the sun's half angle
uniform mat3 uKeyRot;
uniform vec4 uWin;     // the detailed coast map's box: lon0, lat0, lon1, lat1 (degrees)
uniform float uWinOn;
layout(location=0) out vec4 o;
vec2 vogel(int i, int n) { float r = sqrt((float(i) + .5) / float(n)); float a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }

// The sun's shadow, soft by the distance to what casts it (from the data-sculpture softbox).
float shadowAt(float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  vec3 nl = uKeyRot * normalize(vN);
  float nz = sign(nl.z) * max(abs(nl.z), .12);
  vec2 g = .5 * nl.xy / nz;
  float bias = .0004 + .0010 * (1. - ndl);
  float a = ign(gl_FragCoord.xy) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float perUv = 2. * uShadowP.z, zr = uShadowP.y;
  float search = uShadowP.w * 6. / perUv;
  float zb = 0., nb = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 off = R * vogel(i, 16) * search;
    float d = texture(uShadowRaw, q.xy + off).r, zq = q.z + dot(g, off) - bias;
    if (d < zq) { zb += zq - d; nb += 1.; }
  }
  if (nb < .5) return 1.;
  float pen = clamp((zb / nb) * zr * uShadowP.w / perUv, 1.2 * uShadowP.x, search);
  float s = 0.;
  for (int i = 0; i < 24; i++) {
    vec2 off = R * vogel(i, 24) * pen;
    s += texture(uShadow, vec3(q.xy + off, q.z + dot(g, off) - bias));
  }
  return s / 24.;
}

// The coast map at a point of the sphere: x land cover, y distance to the coast (km), z distance inside a
// mountain range (km), w deserts.
vec4 coastAt(vec3 n) {
  float lat = asin(clamp(n.y, -1., 1.)), lon = atan(n.x, n.z);
  vec4 c = texture(uCoast, vec2(lon / 6.2831853 + .5, .5 - lat / 3.1415927));
  if (uWinOn > .5) {
    vec2 ll = vec2(lon, lat) * 57.29578;
    if (ll.x < uWin.x - 180.) ll.x += 360.;
    vec2 uv = (ll - uWin.xy) / (uWin.zw - uWin.xy);
    if (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) {
      vec4 r = texture(uCoastR, vec2(uv.x, 1. - uv.y));
      float e = min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y));
      c = mix(c, r, smoothstep(0., .02, e));
    }
  }
  return vec4(c.x, c.y * c.y * 1600., c.z * 510., c.w);
}
// Ridged noise for the mountain ranges: octaves finer than a pixel fade out.
float ridged(vec3 p, float fw) {
  float s = 0., a = .5, f = .25, n = 0.;
  for (int i = 0; i < 5; i++) {
    float fade = 1. - smoothstep(.2, .5, f * fw);
    float r = 1. - abs(2. * vnoise(p * f + float(i) * 7.31) - 1.);
    s += a * r * r * fade; n += a;
    f *= 2.03; a *= .5;
  }
  return s / n;
}

void main() {
  int kind = int(vMat.y + .5) & 31, flags = int(vMat.w + .5) & 7;
  vec3 alb = vCol.rgb * vTint.rgb;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  vec3 up = normalize(vW);
  float dist = length(vW - uEye);
  float sunUp = dot(up, uSunDir);
  float day = smoothstep(-.18, .12, sunUp);

  if (kind == 6) { o = vec4(skyAt(normalize(vW - uEye), uUp), 1.); return; }
  if (kind == 5) {
    // the atmosphere: a rim of blue light on the lit limb, fading round to the night side
    float rim = 1. - max(dot(N, V), 0.);
    float lit = smoothstep(-.35, .45, dot(N, uSunDir));
    o = vec4(uAtm * pow(rim, 3.6) * (.1 + .9 * lit) * vCol.a, 1.);
    return;
  }
  if (kind == 4 || kind == 7) {
    // light drawn on: a bright core and a soft halo across the ribbon (vMat.z runs -1 .. 1); along it
    // (vMat.x: thousands of km so far) it is drawn up to uDraw.y with a bright head, and pulses of
    // light can run along it (uFlow: wavelength km, km per second, amount)
    float x = vMat.z, core = smoothstep(.5, .1, abs(x)), halo = exp(-x * x * 3.2);
    float km = vMat.x * 1000.;
    if (km < uDraw.x || km > uDraw.y) discard;
    float k = (core * 1.6 + halo * .55) * vCol.a * vTint.a * uGlow;
    if (uFlow.z > 0.) {
      float ph = fract(km / uFlow.x - uTime * uFlow.y / uFlow.x);
      k *= 1. - uFlow.z + uFlow.z * 2.2 * smoothstep(.55, 1., ph) * smoothstep(1., .95, ph) + uFlow.z * .35 * smoothstep(0., .9, ph);
    }
    float head = uFlow.w > 0. && uDraw.y < 1e8 ? smoothstep(uFlow.w, 0., uDraw.y - km) : 0.;
    k *= 1. + head * 2.5;
    if (kind == 7) k *= 1. - day;
    o = vec4(alb * k + vec3(1., .96, .88) * (head * .8 + .35 * vCol.a * vTint.a * uGlow * float(kind == 4)) * core * core, 1.);
    return;
  }

  vec4 cm = (kind == 1 || kind == 2) ? coastAt(up) : vec4(0.);
  float relief = 0., mtn = smoothstep(0., 26., cm.z);
  if (kind == 1 && dot(normalize(vN), up) > .9) {
    // low, rolling ground everywhere on the land, as a modeller would press it into the clay; it only
    // shows close in, where a pixel is finer than a few km
    vec3 P = up * 620.;
    float fw = length(fwidth(P)), on = 1. - smoothstep(.25, .9, fw);
    if (on > .01) {
      vec3 e1 = normalize(cross(vec3(0., 1., 0.), up) + vec3(1e-5, 0., 0.)), e2 = cross(up, e1);
      float e = max(.3, fw);
      vec3 Q = P * .1;
      float h0 = fbm3(Q) + .35 * fbm3(Q * 3.1 + 5.), h1 = fbm3(Q + e1 * e * .1) + .35 * fbm3((Q + e1 * e * .1) * 3.1 + 5.),
            h2 = fbm3(Q + e2 * e * .1) + .35 * fbm3((Q + e2 * e * .1) * 3.1 + 5.);
      N = normalize(N - (e1 * (h1 - h0) + e2 * (h2 - h0)) / e * .3 * on * (1. - mtn));
    }
  }
  if (kind == 1 && mtn > .01 && dot(normalize(vN), up) > .9) {
    // the mountain ranges: folds that run along the range (lines of equal distance inside it, broken up
    // by noise) and a ridged noise, drawn by the light alone (the tile stays flat)
    vec3 P = up * 620.;
    float fw = length(fwidth(P)), e = max(.12, fw);
    vec3 e1 = normalize(cross(vec3(0., 1., 0.), up) + vec3(1e-5, 0., 0.)), e2 = cross(up, e1);
    // the folds read from afar; close in they would look like a fingerprint, so the ridges take over
    float kmPx = fw * 10.3, foldOn = smoothstep(1.2, 3.2, kmPx) * (1. - smoothstep(4., 9., kmPx));
    float hgt[3];
    for (int k = 0; k < 3; k++) {
      vec3 o = k == 1 ? e1 * e : k == 2 ? e2 * e : vec3(0.);
      float dIn = k == 0 ? cm.z : coastAt(normalize(up + o / 620.)).z;
      vec3 Q = P + o;
      float warp = fbm3(Q * .22) * 3.2 + fbm3(Q * .9 - 1.7) * .7;
      float fold = 1. - abs(sin(3.14159 * (dIn / 14. + warp)));
      fold = fold * fold * (.35 + .65 * fbm3(Q * .7 + 3.1));
      float edge = smoothstep(-8., 60., dIn + (fbm3(Q * .45 + 9.) - .5) * 60.);
      // the range as a whole rises from its edges (seen from far), its ridges on top (seen up close)
      hgt[k] = mix(ridged(Q * .7, fw * .7) * .6, fold, .1 * foldOn) * edge + smoothstep(0., 170., dIn) * 3.2;
    }
    N = normalize(N - (e1 * (hgt[1] - hgt[0]) + e2 * (hgt[2] - hgt[0])) / e * 1.25);
    relief = hgt[0] - smoothstep(0., 170., cm.z) * 3.2;
  }
  // far off, the cut edges of the land shade like its top, so they do not shine through the haze
  if (kind == 1) N = normalize(mix(N, up, smoothstep(uFocus * 1.4, uFocus * 3., dist)));
  float sh = 1., ndl = dot(N, uSunDir);
  if (uSunOn > .5 && (flags & 1) == 0) sh = shadowAt(max(dot(normalize(vN), uSunDir), 0.));
  // a pool of light round the place looked at, as on a model under a lamp
  float pool = uSpot.w > 0. ? mix(.42, 1., 1. - smoothstep(uSpot.w * .35, uSpot.w * 1.5, length(vW - uSpot.xyz))) : 1.;
  sh *= pool;
  float hemi = dot(N, up) * .5 + .5;
  vec3 amb = mix(uHorizon * .3, uZenith * .75, hemi) * (.05 + .95 * day);
  vec3 col;

  if (kind == 2) {
    // the sea: turquoise over the shelf, blue further out, deep in the ocean, dark under the land
    vec4 c = cm;
    float dk = c.y;
    vec3 sea = mix(uShallow, uMid, smoothstep(1., 40., dk));
    sea = mix(sea, uDeep, smoothstep(40., 480., dk));
    sea *= .95 + .07 * fbm3(up * 180. + vX.x);
    // water lines along the coast, as an engraver drew the sea: close in at the shore, wider out,
    // gone where they would be finer than the picture
    float q = sqrt(max(dk, 0.) / uLineKm), fw = fwidth(q);
    float ln = 1. - smoothstep(.03, .03 + 1.5 * fw, abs(fract(q) - .5));
    ln *= (1. - smoothstep(2.2, 5.5, q)) * (1. - smoothstep(.12, .3, fw)) * step(1., q);
    sea = mix(sea, uShallow * 1.3 + .01, ln * .38 * uLines);
    sea = mix(sea, uJoint, smoothstep(.2, .65, c.x));
    // the foot of the land darkens the water right next to it
    sea *= mix(.62, 1., smoothstep(0., 2.2 * uLineKm, dk));
    // a slow swell, deterministic in time, that breaks up the sun's reflection close in
    vec3 p = vW * 40.;
    float near = 1. - smoothstep(.25, 1., length(fwidth(p)));
    vec3 nn = normalize(up + (vec3(vnoise(p + vec3(uTime * .3, 0., 0.)), vnoise(p.zxy + 7.1 + vec3(0., uTime * .25, 0.)), vnoise(p.yzx - 3.3)) - .5) * .09 * near);
    vec3 Rv = reflect(-V, nn);
    float F = .02 + .98 * pow(1. - max(dot(nn, V), 0.), 5.);
    float s = max(dot(Rv, uSunDir), 0.);
    col = sea * (uSunCol * max(ndl, 0.) * .5 * sh + amb * 1.1);
    col += skyAt(Rv, up) * F * .5 * day;
    col += uSunCol * (pow(s, mix(90., 300., near)) * mix(.22, 4., near) + pow(s, 12.) * .06) * sh * day * (1. - smoothstep(.2, .65, c.x));
  } else {
    if (kind == 1) {
      // land: a matte tile, its colour from the country, a fine grain; the cut edge catches the light
      // at its top and is darker below
      float wall = 1. - smoothstep(.55, .9, dot(normalize(vN), up));
      // the grain of the top follows the ground (the place on the globe, not the lifted height)
      vec3 gp = up * 100.;
      alb *= 1. + (1. - wall) * (.1 * fbm3(gp * 1.6 + vX.x) - .07 + .05 * (fbm3(gp * 9. - vX.x) - .5) + .025 * (vnoise(gp * 60.) - .5));
      // ranges in a greyer stone, lighter on the ridges; deserts a warmer sand
      alb *= mix(vec3(1.), vec3(.9, .87, .84) * (.82 + .4 * relief / max(mtn, .01)), mtn * (1. - wall));
      alb *= mix(vec3(1.), vec3(1.06, .95, .8), cm.w * (1. - wall));
      alb *= mix(1., .62, wall);
    }
    float rough = vMat.x;
    col = alb * (uSunCol * max(ndl, 0.) * sh + amb) * vCol.a;
    // a little sheen on the plain pieces (pins, ships)
    if (kind == 0) {
      vec3 H = normalize(uSunDir + V);
      col += uSunCol * pow(max(dot(N, H), 0.), mix(220., 12., rough)) * (1. - rough) * .6 * sh;
      col += skyAt(reflect(-V, N), up) * .06 * (1. - rough) * day;
    }
    if ((flags & 2) != 0) col = alb;
  }
  // haze toward the horizon
  if ((flags & 4) == 0) {
    float hz = 1. - exp(-dist * uHaze);
    vec3 hc = mix(uHorizon * (.35 + .65 * day), uAtm * .22 * (.1 + .9 * day), uSpace);
    col = mix(col, hc, hz);
  }
  o = vec4(col, 1.);
}`;

// One triangle over the whole frame.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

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
  for (int i = 0; i < 48; i++) {
    float fi = float(i) + .5, r = sqrt(fi / 48.) * uR, a = fi * 2.39996;
    vec4 s = texture(uSrc, vUv + vec2(cos(a), sin(a)) * r * uPx);
    float w = clamp(abs(s.a) - r + 1., 0., 1.);
    if (s.a > cc) w *= clamp(abs(cc) - r + 1., 0., 1.);
    acc += s.rgb * w; ws += w;
    if (s.a < cc - 1.) fg = max(fg, clamp(-s.a - r + 1., 0., 1.));
  }
  o = vec4(acc / ws, max(abs(cc), fg * 2.));
}`;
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

export const FS_FINAL = HEAD + LENS + `
in vec2 vUv; uniform sampler2D uSrc, uDof, uBloom, uDepth; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uDofOn, uFade;
uniform vec3 uLift, uGain, uFadeTo;
out vec4 o;
vec3 neutral(vec3 c) {
  const float start = .8 - .04, desat = .15;
  float x = min(c.r, min(c.g, c.b)); float off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
  float d = 1. - start, np = 1. - d * d / (peak + d - start); c *= np / peak;
  float g = 1. - 1. / (desat * (peak - np) + 1.); return mix(c, vec3(np), g);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  if (uDofOn > .5) {
    vec4 b = texture(uDof, vUv);
    float k = max(smoothstep(.7, 2.2, abs(cocAt(texture(uDepth, vUv).r))), smoothstep(.6, 1.6, b.a * 2.));
    c = mix(c, b.rgb, k);
  }
  c += texture(uBloom, vUv).rgb * uBloomK;
  c = neutral(c * uExp);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  c = (c - .5) * uContrast + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - uVig * smoothstep(.35, 1.25, length(q) / max(1., uRes.x / uRes.y) * 1.25);
  c = mix(uFadeTo, c, uFade);
  c += (ign(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
