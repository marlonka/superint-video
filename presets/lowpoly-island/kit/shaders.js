// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the island renderer: one lit material for every facet, the water, the sky, glows and the
// post chain (bloom, tone, grade). Light is linear; the picture is graded and dithered once at the end.

export const MAXL = 16;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see geo.js): pos, normal, colour+ao, material, grow anchor+t0, grow2.
// Instances add a model matrix (4 × vec4), a tint and their own timing.
const VS_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
layout(location=4) in vec4 aGrow;
layout(location=5) in vec4 aGrow2;
layout(location=6) in vec4 iM0;
layout(location=7) in vec4 iM1;
layout(location=8) in vec4 iM2;
layout(location=9) in vec4 iM3;
layout(location=10) in vec4 iTint;
layout(location=11) in vec4 iTime;
uniform mat4 uVP, uModel;
uniform float uTime, uInst, uRise;
uniform vec3 uWind;
float springf(float t){ if (t <= 0.) return 0.; float w = 11., z = .5, wd = w * sqrt(1. - z * z);
  return 1. - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)); }
// Where a corner is at this moment: grown in at t0 (scale, rise or drop), gone at t1, swaying in the wind.
vec3 animate(vec3 p, out float alive, out mat4 model) {
  vec4 g = aGrow, g2 = aGrow2;
  model = uModel;
  if (uInst > .5) {
    model = uModel * mat4(iM0, iM1, iM2, iM3);
    g = vec4(0., 0., 0., iTime.x); g2 = vec4(iTime.y, aGrow2.y, aGrow2.z + iTime.z, aGrow2.w + iTime.w);
  }
  float k = 1.;
  if (g.w > -.5) k = springf(uTime - g.w);
  if (g2.x > 0.) k *= 1. - smoothstep(g2.x, g2.x + .4, uTime);
  alive = k;
  vec3 a = g.xyz, d = p - a;
  int mode = int(g2.y + .5);
  if (mode == 0) p = a + d * max(k, 0.);
  else if (mode == 1) p.y -= (1. - clamp(k, 0., 1.2)) * uRise;
  else if (mode == 2) { p = a + d * max(k, 0.); p.y += (1. - clamp(k, 0., 1.)) * uRise * .7; }
  else p = a + vec3(d.x, d.y * max(k, 0.), d.z);
  if (k <= .001) p = a;
  if (g2.z > 0.) {
    float h = max(p.y - a.y, 0.);
    float s = sin(uTime * 1.7 + g2.w + a.x * .7) + .45 * sin(uTime * 3.1 + g2.w * 1.7 + a.z);
    p.xz += uWind.xz * s * g2.z * h * h;
  }
  return p;
}
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP;
out vec3 vW; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec4 vTint; out vec4 vSh;
void main() {
  float alive; mat4 model;
  vec3 p = animate(aPos, alive, model);
  vec4 w = model * vec4(p, 1.);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  vCol = aCol; vMat = aMat; vTint = uInst > .5 ? iTint : vec4(1.);
  vSh = uSVP * w;
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { float alive; mat4 model; vec3 p = animate(aPos, alive, model); gl_Position = uVP * (model * vec4(p, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

// The sky as a function of direction: gradient, sun and halo, moon, stars. The sky pass, the fog and
// the reflections in the water all read it, so the world always sits in its own sky.
const SKY = `
uniform vec3 uZen, uHor, uLow, uSunDir, uSunGlow, uSunDisk, uMoonDir;
uniform float uStars, uMoon, uSunSize;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 octa(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 o = d.y >= 0. ? d.xz : (1. - abs(d.zx)) * sign(d.xz); return o * .5 + .5; }
vec3 skyBase(vec3 d) {
  float y = d.y;
  vec3 c = y > 0. ? mix(uHor, uZen, 1. - exp(-y * 12.)) : mix(uHor, uLow, clamp(-y * 6., 0., 1.));
  float s = max(dot(d, uSunDir), 0.);
  c += uSunGlow * (pow(s, 6.) * .35 + pow(s, 48.) * .6) * smoothstep(-.25, .05, uSunDir.y + .02);
  return c;
}
vec3 sky(vec3 d, float px) {
  vec3 c = skyBase(d);
  float s = dot(d, uSunDir);
  c += uSunDisk * smoothstep(cos(uSunSize), cos(uSunSize * .8), s) * step(0., d.y + .01);
  if (uMoon > 0.) {
    float m = dot(d, uMoonDir);
    c += vec3(.75, .82, 1.) * uMoon * (smoothstep(cos(.032), cos(.026), m) * 3. + pow(max(m, 0.), 300.) * .5 + pow(max(m, 0.), 24.) * .05);
  }
  if (uStars > 0. && d.y > -.02) {
    vec2 q = octa(d) * 420.;
    vec2 cell = floor(q), f = fract(q) - .5;
    float r = h21(cell);
    if (r > .955) {
      vec2 o = vec2(h21(cell + 7.1), h21(cell + 3.3)) - .5;
      float rad = max(px * 420. * .9, .07);
      float b = smoothstep(rad, rad * .25, length(f - o * .6)) * (r > .993 ? 2.4 : .9) * (.6 + .4 * h21(cell + 1.7));
      c += vec3(.95, .93, 1.) * b * uStars * smoothstep(-.02, .25, d.y);
    }
  }
  return c;
}
`;

export const FS_MAIN = HEAD + SKY + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh;
uniform vec3 uEye, uSunCol, uAmbUp, uAmbDn, uFill, uLampCol;
uniform float uLamps, uSunOn, uShadowTex, uFogDen, uFogH, uFogTop, uWater;
uniform vec4 uL[${MAXL * 2}];
uniform int uNL;
uniform sampler2DShadow uShadow;
layout(location=0) out vec4 o;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shadowAt(vec3 n, float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float bias = .0006 + .0016 * (1. - ndl);
  float s = 0., r = 1.7 / uShadowTex;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) s += texture(uShadow, vec3(q.xy + R * PD[i] * r, q.z - bias));
  return s / 12.;
}
vec3 fogged(vec3 col, vec3 p) {
  vec3 d = p - uEye; float dist = length(d); vec3 v = d / dist;
  float hgt = max(p.y - uFogTop, 0.);
  float fd = uFogDen * dist * exp(-hgt * uFogH);
  float f = 1. - exp(-fd * fd);
  vec3 fc = skyBase(normalize(vec3(v.x, max(v.y, 0.) * .35 + .02, v.z)));
  return mix(col, fc, clamp(f, 0., 1.));
}
void main() {
  int flags = int(vMat.w + .5);
  vec3 alb = vCol.rgb;
  if ((flags & 2) != 0) alb *= vTint.rgb;
  float ao = vCol.a;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  if ((flags & 4) != 0) { o = vec4(fogged(alb * (1. + vMat.z), vW), 1.); return; }
  float ndl = dot(N, uSunDir);
  float sh = uSunOn > 0. ? shadowAt(N, max(ndl, 0.)) : 0.;
  vec3 col = vec3(0.);
  // sun
  float wrapL = (flags & 8) != 0 ? max(-ndl, 0.) * .35 : 0.;
  col += uSunCol * (max(ndl, 0.) * sh + wrapL * sh);
  // sky dome and the bounce from the ground, then a soft fill against the sun
  vec3 amb = mix(uAmbDn, uAmbUp, N.y * .5 + .5);
  amb += uFill * max(dot(N, normalize(vec3(-uSunDir.x, .25, -uSunDir.z))), 0.);
  col += amb * ao;
  // lamps
  vec3 lamp = vec3(0.);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 2], b = uL[i * 2 + 1];
    vec3 L = a.xyz - vW; float d = length(L); L /= d;
    float x = clamp(1. - pow(d / a.w, 4.), 0., 1.);
    lamp += b.rgb * (x * x / (1. + d * d * b.w)) * (max(dot(N, L), 0.) * .8 + .2);
  }
  col += lamp;
  col *= alb;
  // a little gloss + grazing sky-Fresnel rim and sunlit subsurface wrap on foliage
  float rough = vMat.x;
  float ndv = max(dot(N, V), 0.);
  float fres = pow(1. - ndv, 4.2);
  vec3 R = reflect(-V, N); R.y = max(R.y, 0.02);
  col += skyBase(R) * fres * (1. - rough * .65) * (.18 + .22 * ao) * mix(.55, 1., sh);
  if ((flags & 8) != 0 && uSunOn > 0.) {
    // Backlit sunlit translucency through leaves/foliage facets.
    float back = pow(max(dot(V, -uSunDir), 0.), 3.0) * max(1. - ndl, 0.) * .42;
    col += alb * uSunCol * vec3(1.15, 1.08, 0.72) * back * (.35 + .65 * sh);
  }
  if (rough < .8) {
    vec3 H = normalize(uSunDir + V);
    float sp = pow(max(dot(N, H), 0.), mix(260., 14., rough)) * (1. - rough) * 1.9;
    col += uSunCol * sp * sh;
  }
  // emission: lamps glow by night, other emitters always
  float e = vMat.z;
  if ((flags & 1) != 0) col += uLampCol * e * uLamps;
  else col += alb * e;
  // wet and darker just under the waterline
  if (uWater > -50. && vW.y < uWater + .03) col *= mix(.55, 1., smoothstep(uWater - .5, uWater + .03, vW.y));
  o = vec4(fogged(col, vW), 1.);
}`;

// Sky: one triangle over the whole frame, the view ray per pixel.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

export const FS_SKY = HEAD + SKY + `
in vec2 vUv; uniform mat4 uInvVP; uniform vec2 uRes; out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  float px = 1. / uRes.y;
  o = vec4(sky(d, px * 1.2), 1.);
}`;

// Water: a faceted sheet that moves with three sets of waves. Depth to the sea floor comes from the
// terrain's height map: clear turquoise in the shallows, deep blue beyond, a foam line that breathes.
const WAVES = `
uniform vec4 uWave; // amplitude, scale, speed, choppiness
float waveH(vec2 p, float t) {
  vec2 q = p * uWave.y; float s = uWave.z * t;
  return uWave.x * (.42 * sin(q.x * .9 + s * 1.25) + .34 * sin(q.y * .77 - s * 1.05 + 1.3)
    + .26 * sin((q.x + q.y) * 1.6 + s * 2.) + .18 * sin((q.x * 2.3 - q.y * 1.9) + s * 2.6));
}`;

// While an island is still rising (kit/world.js grow), the water ignores the land not yet risen: the
// shallows spread from the centre to radius uFront.w, the true coast (and its foam) only inside uFront.z.
const FRONT = `float front(vec2 xz, float d) {
  float r = length(xz - uFront.xy);
  d = mix(d, max(d, .7), smoothstep(uFront.z - .6, uFront.z, r));
  return mix(d, max(d, 6.), smoothstep(uFront.w - 1.5, uFront.w, r));
}`;
export const VS_WATER = HEAD + WAVES + `
layout(location=0) in vec2 aPos;  // x, z
layout(location=1) in vec2 aMid;  // the centre of this corner's triangle
uniform mat4 uVP; uniform float uTime, uLevel;
uniform sampler2D uHeight; uniform vec4 uHB; uniform vec4 uFront;
out vec3 vW; out float vDepth;
${FRONT}
float depthAt(vec2 xz) {
  vec2 hp = (xz - uHB.xy) / uHB.zw;
  return front(xz, uLevel - ((hp.x < 0. || hp.y < 0. || hp.x > 1. || hp.y > 1.) ? -20. : texture(uHeight, hp).r));
}
void main() {
  float depth = depthAt(aPos);
  float calm = smoothstep(-.1, 1.2, depth);
  vec3 p = vec3(aPos.x, uLevel + waveH(aPos, uTime) * mix(.25, 1., calm), aPos.y);
  vW = p; vDepth = depthAt(aMid);
  gl_Position = uVP * vec4(p, 1.);
}`;

export const FS_WATER = HEAD + SKY + WAVES + `
in vec3 vW; in float vDepth;
uniform vec3 uEye, uSunCol, uDeep, uShallow, uFoamCol, uLampCol, uAmbUp;
uniform float uTime, uLevel, uLamps, uFogDen, uFogH, uFogTop, uSunOn;
uniform sampler2D uHeight; uniform vec4 uHB; uniform vec4 uFront;
${FRONT}
uniform vec4 uL[${MAXL * 2}];
uniform int uNL;
layout(location=0) out vec4 o;
void main() {
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (N.y < 0.) N = -N;
  vec3 V = normalize(uEye - vW);
  vec2 hp = (vW.xz - uHB.xy) / uHB.zw;
  float floorY = (hp.x < 0. || hp.y < 0. || hp.x > 1. || hp.y > 1.) ? -20. : texture(uHeight, hp).r;
  float depth = uLevel - floorY;
  depth = front(vW.xz, depth);
  // the colour of the water body goes by the depth under the middle of each facet: a faceted lagoon
  float sh = smoothstep(.25, 1.9, vDepth);
  vec3 body = mix(uShallow, uDeep, sh * sh * (3. - 2. * sh));
  // light into the water body: sun and sky
  float ndl = max(dot(N, uSunDir), 0.);
  vec3 col = body * (uSunCol * (.35 + .65 * ndl) * .6 * uSunOn + uAmbUp * .9);
  // reflection of the sky, stronger at grazing angles
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
  col = mix(col, skyBase(R) * .9, clamp(fr, 0., 1.) * .45);
  // sun glints on facets that face it, and a glittering path under the moon
  vec3 H = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(N, H), 0.), 260.) * 2.4 * uSunOn;
  vec3 Hm = normalize(uMoonDir + V);
  col += vec3(.75, .82, 1.) * uMoon * pow(max(dot(N, Hm), 0.), 1400.) * 1.7;
  // the moon and the lamps on the water at night
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 2], b = uL[i * 2 + 1];
    vec3 L = a.xyz - vW; float d = length(L); L /= d;
    vec3 H2 = normalize(L + V);
    float x = clamp(1. - pow(d / (a.w * 1.5), 4.), 0., 1.);
    col += b.rgb * x * (pow(max(dot(N, H2), 0.), 260.) * .22 + .03 / (1. + d * d));
  }
  // foam where the sea meets land, in bands that run up the beach and back
  float fd = depth;
  float swell = sin(vW.x * 2.3 + .8 * uTime) * sin(vW.z * 1.8 - uTime);
  float band = sin(fd * 17. + uTime * 2.2 + swell) * .5 + .5;
  float foam = (1. - smoothstep(.02, .38, fd)) * (.35 + .65 * band);
  foam += (1. - smoothstep(.3, .72, fd)) * smoothstep(.81, 1., band) * .42;
  foam = max(foam, 1. - smoothstep(.0, .065, fd));
  // Refracted dual-layer sunlight caustics between crests fade into deeper water.
  float swell2 = sin(vW.x * 4.1 - 1.3 * uTime + 1.2) * cos(vW.z * 3.7 + 1.1 * uTime);
  float caustic = (pow(1. - abs(swell), 8.) + pow(1. - abs(swell2), 10.) * .65) * (1. - smoothstep(.35, 2.2, fd));
  col += uSunCol * uShallow * (.48 * caustic * (.35 + .65 * ndl) * uSunOn);
  foam *= step(.0, fd + .08);
  vec3 foamLit = uFoamCol * (uSunCol * (.4 + .6 * ndl) * uSunOn + uAmbUp * 1.1);
  col = mix(col, foamLit, clamp(foam, 0., 1.) * .9);
  float alpha = clamp(mix(.6, 1., smoothstep(.1, 1.4, min(depth, vDepth + .3))) + foam, 0., 1.);
  // fog
  vec3 d3 = vW - uEye; float dist = length(d3); vec3 v = d3 / dist;
  float fq = uFogDen * dist * exp(-max(vW.y - uFogTop, 0.) * uFogH);
  float f = 1. - exp(-fq * fq);
  vec3 fc = skyBase(normalize(vec3(v.x, max(v.y, 0.) * .35 + .02, v.z)));
  col = mix(col, fc, clamp(f, 0., 1.));
  o = vec4(col, alpha);
}`;

// Glows: unlit, added to the picture (beams, halos, sparks). Vertex alpha shapes them.
export const VS_GLOW = HEAD + VS_IN + `
out vec3 vW; out vec3 vN; out vec4 vCol; out vec4 vMat;
void main() {
  float alive; mat4 model; vec3 p = animate(aPos, alive, model);
  vec4 w = model * vec4(p, 1.);
  vW = w.xyz; vN = normalize(mat3(model) * aNor); vCol = aCol * vec4(uInst > .5 ? iTint.rgb : vec3(1.), uInst > .5 ? iTint.a : 1.); vMat = aMat;
  gl_Position = uVP * w;
}`;
export const FS_GLOW = HEAD + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat;
uniform vec3 uEye; uniform float uGlow, uFogDen, uLamps;
layout(location=0) out vec4 o;
void main() {
  vec3 V = normalize(uEye - vW);
  float edge = pow(abs(dot(normalize(vN), V)), 1.5);
  float dist = length(vW - uEye);
  float f = exp(-uFogDen * dist * .6);
  float lk = (int(vMat.w + .5) & 1) != 0 ? uLamps : 1.;
  o = vec4(vCol.rgb * vCol.a * vMat.z * uGlow * edge * f * lk, 1.);
}`;

// Sprites: soft discs facing the camera (fireflies, lamp halos, sparkles), added to the picture.
export const VS_SPRITE = HEAD + `
layout(location=0) in vec4 aP;   // xyz, size (world units)
layout(location=1) in vec4 aC;   // rgb, intensity
uniform mat4 uVP; uniform vec3 uRight, uUp;
out vec2 vQ; out vec4 vC;
void main() {
  int k = gl_VertexID % 6;
  vec2 q = k == 0 ? vec2(-1, -1) : k == 1 ? vec2(1, -1) : k == 2 ? vec2(1, 1) : k == 3 ? vec2(-1, -1) : k == 4 ? vec2(1, 1) : vec2(-1, 1);
  vQ = q; vC = aC;
  vec3 p = aP.xyz + (uRight * q.x + uUp * q.y) * aP.w;
  gl_Position = uVP * vec4(p, 1.);
}`;
export const FS_SPRITE = HEAD + `
in vec2 vQ; in vec4 vC; layout(location=0) out vec4 o;
void main() { float r = length(vQ); float a = exp(-r * r * 4.) * (1. - smoothstep(.8, 1., r)); o = vec4(vC.rgb * vC.a * a, 1.); }`;

// Post: bloom (a soft-knee pre-filter, down and up), then tone, grade, vignette and dither.
export const FS_PRE = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uKnee, uThresh; out vec4 o;
void main() {
  vec3 c = vec3(0.);
  c += texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb; c += texture(uSrc, vUv + uPx * vec2(1, -1)).rgb;
  c += texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb; c += texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  c *= .25;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThresh + uKnee, 0., 2. * uKnee); soft = soft * soft / (4. * uKnee + 1e-4);
  float k = max(soft, br - uThresh) / max(br, 1e-4);
  o = vec4(c * k, 1.);
}`;
export const FS_DOWN = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * .25;
  c += texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb * .1875; c += texture(uSrc, vUv + uPx * vec2(1, -1)).rgb * .1875;
  c += texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb * .1875; c += texture(uSrc, vUv + uPx * vec2(1, 1)).rgb * .1875;
  o = vec4(c, 1.);
}`;
export const FS_UP = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uK; out vec4 o;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 4.;
  c += (texture(uSrc, vUv + uPx * vec2(-1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(1, 0)).rgb + texture(uSrc, vUv + uPx * vec2(0, -1)).rgb + texture(uSrc, vUv + uPx * vec2(0, 1)).rgb) * 2.;
  c += texture(uSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(1, -1)).rgb + texture(uSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(uSrc, vUv + uPx * vec2(1, 1)).rgb;
  o = vec4(c / 16. * uK, 1.);
}`;
export const FS_FINAL = HEAD + `
in vec2 vUv; uniform sampler2D uSrc, uBloom; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uFade;
uniform vec3 uLift, uGain;
out vec4 o;
// Troy Sobotka AgX highlight rolloff blended with PBR Neutral for rich sky/water fidelity.
vec3 agx(vec3 v) {
  const mat3 ins = mat3(.842479,.042328,.042376, .078434,.878469,.078434, .079224,.079166,.879143);
  const mat3 outm = mat3(1.196879,-.052897,-.052972, -.098021,1.151903,-.098043, -.099030,-.098961,1.151074);
  vec3 x = max(ins * max(v, 0.), vec3(1e-6));
  x = clamp((log2(x) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = x * x, x4 = x2 * x2;
  vec3 y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  return clamp(outm * y, 0., 1.);
}
vec3 neutral(vec3 c) {
  const float start = .8 - .04, desat = .15;
  float x = min(c.r, min(c.g, c.b)); float off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
  float d = 1. - start, np = 1. - d * d / (peak + d - start); c *= np / peak;
  float g = 1. - 1. / (desat * (peak - np) + 1.); return mix(c, vec3(np), g);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec2 centered = vUv - .5;
  vec2 ca = centered * dot(centered, centered) * 1.6 / uRes;
  vec3 base = vec3(texture(uSrc, vUv + ca).r, texture(uSrc, vUv).g, texture(uSrc, vUv - ca).b);
  vec3 bloom = texture(uBloom, vUv).rgb;
  // Optical bloom + warm red-gold atmospheric halation on sun & lamps.
  vec3 c = base + bloom * uBloomK * 1.35 * vec3(1.08, .98, .88);
  c *= uExp;
  // Cool twilight shadow tint / warm sunlit highlight split-tone before filmic rolloff.
  float linL = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.94, .97, 1.07), vec3(1.06, 1.01, .94), smoothstep(.15, 1.1, linL));
  vec3 linMapped = pow(max(neutral(c), 0.), vec3(1. / 2.2));
  c = mix(linMapped, agx(c), .55);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat * 1.06);
  c = (c - .5) * (uContrast * 1.05) + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = centered * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - (uVig * 1.15) * smoothstep(.32, 1.25, length(q) / max(1., uRes.x / uRes.y) * 1.25);
  c *= uFade;
  c += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 19.3) - 1.) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
