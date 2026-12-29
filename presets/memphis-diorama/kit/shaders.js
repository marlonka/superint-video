// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the diorama renderer: flat colour lit in two tones, patterns painted in each surface's
// own coordinates, the season (leaves, ground, fields, water and ice, snow on what faces up), the
// patterned backdrop, and the post pass that inks the outlines from depth and normals. Light is linear;
// the picture is graded and dithered once at the end. From this project's brick-toy shaders.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see shapes.js): pos, normal, colour+ao, pattern ink+id, surface uv+scale+flags,
// grow anchor+t0, grow2. Instances add a model matrix (4 × vec4), a tint and their own timing.
const VS_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aPat;
layout(location=4) in vec4 aUv;
layout(location=5) in vec4 aGrow;
layout(location=6) in vec4 aGrow2;
layout(location=7) in vec4 iM0;
layout(location=8) in vec4 iM1;
layout(location=9) in vec4 iM2;
layout(location=10) in vec4 iM3;
layout(location=11) in vec4 iTint;
layout(location=12) in vec4 iTime;
uniform mat4 uVP, uModel;
uniform float uTime, uInst, uRise;
uniform float uSeasonK[4];
uniform vec3 uWind;
float springf(float t){ if (t <= 0.) return 0.; float w = 11., z = .5, wd = w * sqrt(1. - z * z);
  return 1. - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)); }
// Where a corner is at this moment. mode 0: pops up about its anchor (spring); 1: rises from below;
// 3: grows upward from its anchor; 4: drops in and lands with a hop; 5: present only in its season
// (phase = season 0..3). Gone at t1; tops sway in the wind.
vec3 animate(vec3 p, out float alive, out mat4 model) {
  vec4 g = aGrow, g2 = aGrow2;
  model = uModel;
  if (uInst > .5) {
    model = uModel * mat4(iM0, iM1, iM2, iM3);
    g = vec4(0., 0., 0., iTime.x); g2 = vec4(iTime.y, aGrow2.y, aGrow2.z + iTime.z, aGrow2.w + iTime.w);
  }
  int mode = int(g2.y + .5);
  float k = 1.;
  if (mode == 5) k = uSeasonK[int(g2.w + .5) & 3];
  else {
    if (g.w > -.5) k = springf(uTime - g.w);
    if (g2.x > 0.) k *= 1. - smoothstep(g2.x, g2.x + .4, uTime);
  }
  alive = k;
  vec3 a = g.xyz, d = p - a;
  if (mode == 0 || mode == 5) p = a + d * max(k, 0.);
  else if (mode == 1) p.y -= (1. - clamp(k, 0., 1.2)) * uRise;
  else if (mode == 4) {
    float u = clamp((uTime - g.w) / .36, 0., 1.);
    p = a + d * mix(.6, 1., smoothstep(0., .3, u));
    p.y += (1. - u * u) * uRise;
    float b = uTime - g.w - .36;
    if (b > 0. && b < .22) p.y += .08 * uRise * sin(b / .22 * 3.14159);
    if (uTime < g.w) p = a;
  }
  else p = a + vec3(d.x, d.y * max(k, 0.), d.z);
  if (k <= .001) p = a;
  if (g2.z > 0. && mode != 5) {
    float h = max(p.y - a.y, 0.);
    float s = sin(uTime * 1.6 + g2.w + a.x * .7) + .45 * sin(uTime * 2.9 + g2.w * 1.7 + a.z);
    p.xz += uWind.xz * s * g2.z * h * h;
  }
  return p;
}
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP, uV;
out vec3 vW; out vec3 vN; out vec3 vVN; out float vD; out vec4 vCol; out vec4 vPat; out vec4 vUv; out vec4 vTint; out vec4 vSh;
void main() {
  float alive; mat4 model;
  vec3 p = animate(aPos, alive, model);
  vec4 w = model * vec4(p, 1.);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  vVN = mat3(uV) * vN;
  vD = -(uV * w).z;
  vCol = aCol; vPat = aPat; vUv = aUv; vTint = uInst > .5 ? iTint : vec4(1.);
  vSh = uSVP * vec4(w.xyz + vN * .04, 1.);
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { float alive; mat4 model; vec3 p = animate(aPos, alive, model); gl_Position = uVP * (model * vec4(p, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

// Patterns in a surface's own units (q = uv / scale): each returns its colour and how much of the pixel
// it covers, antialiased by the pixel's footprint fw. Terrazzo and sprinkles take their chips from the
// palette; the rest are drawn in the surface's ink colour.
const PATTERNS = `
uniform vec3 uPal[6];
uniform float uTime, uIce;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float cover(float d, float w) { return clamp(.5 - d / max(w, 1e-4), 0., 1.); }
vec4 pattern(int id, vec2 q, vec3 ink, float fw) {
  if (id == 1) { vec2 g = q; g.x += .5 * mod(floor(g.y), 2.); vec2 c = fract(g) - .5; return vec4(ink, cover(length(c) - .2, fw)); }
  if (id == 2) { float s = fract((q.x + q.y) * .5); return vec4(ink, cover(abs(s - .5) - .19, fw * .5)); }
  if (id == 3) { float s = fract(q.y); return vec4(ink, cover(abs(s - .5) - .25, fw)); }
  if (id == 4) { vec2 c = abs(fract(q) - .5); return vec4(ink, cover(.44 - max(c.x, c.y), fw)); }
  if (id == 5) { vec2 f = fract(q) - .5; float d = min(abs(f.x), abs(f.y)); return vec4(ink, cover(f.x * f.y > 0. ? -d : d, fw)); }
  if (id == 6) { float y = q.y + .17 * sin(q.x * 6.2832); return vec4(ink, cover(abs(fract(y) - .5) - .085, fw * 1.25)); }
  if (id == 7 || id == 9) {
    float sc = id == 7 ? 1.7 : 1.25; vec2 p = q * sc, i = floor(p); float best = 1e3; vec3 cc = ink;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 cell = i + vec2(x, y); float h1 = h21(cell), h2 = h21(cell + 5.3), h3 = h21(cell + 9.1);
      vec2 d = p - (cell + .22 + vec2(h1, h2) * .56);
      float a = h3 * 6.2832, dist;
      if (id == 7) { float th = atan(d.y, d.x); dist = length(d) - (.1 + .15 * h21(cell + 2.7)) * (1. + .3 * sin(3. * th + a)); }
      else { vec2 dir = vec2(cos(a), sin(a)); float t = clamp(dot(d, dir), -.2, .2); vec2 e = d - dir * t; dist = length(e + vec2(-dir.y, dir.x) * .05 * sin(t * 15.)) - .055; }
      if (dist < best) { best = dist; cc = uPal[int(h21(cell + 11.3) * 5.99)]; }
    }
    return vec4(cc, cover(best / sc, fw));
  }
  if (id == 8) { float y = q.y + abs(fract(q.x) - .5) * .9; return vec4(ink, cover(abs(fract(y) - .5) - .12, fw * 1.25)); }
  if (id == 10) {
    vec2 p = q; p.x += uTime * .3 * (1. - uIce);
    float y = p.y + .14 * sin(p.x * 4.4 + floor(p.y) * 1.7), row = floor(y);
    float dash = smoothstep(.4, .44, fract(p.x * .22 + h21(vec2(row, 3.))));
    return vec4(ink, cover(abs(fract(y) - .5) - .05, fw) * dash * (1. - uIce * .6));
  }
  return vec4(ink, 0.);
}
`;

// Shadow: a soft-edged lookup in the sun's map (a disc of taps).
const SHADOW = `
uniform highp sampler2DShadow uShadow; uniform float uShadowTex;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shadowAt(vec4 s) {
  vec3 p = s.xyz / s.w * .5 + .5;
  if (p.x <= 0. || p.x >= 1. || p.y <= 0. || p.y >= 1. || p.z >= 1.) return 1.;
  float r = 1. / uShadowTex, k = 0.;
  for (int i = 0; i < 12; i++) k += texture(uShadow, vec3(p.xy + PD[i] * r, p.z - .0006));
  return k / 12.;
}
`;

// flags: 1 leaves (colour from the season, variant in the pattern ink's red), 2 ground, 4 water,
// 8 never snowed on, 16 field, 64 unlit
export const FS_MAIN = HEAD + PATTERNS + SHADOW + `
in vec3 vW; in vec3 vN; in vec3 vVN; in float vD; in vec4 vCol; in vec4 vPat; in vec4 vUv; in vec4 vTint; in vec4 vSh;
uniform vec3 uEye, uSunDir, uLight, uShade, uAoCol, uGround, uGround2, uField, uField2, uWater, uWater2, uIceCol, uSnowCol, uSnowCol2;
uniform vec3 uLeaf[3], uLeaf2[3];
uniform float uSnow;
layout(location=0) out vec4 o;
layout(location=1) out vec4 o1;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  int flags = int(vUv.w + .5), id = int(vPat.w + .5);
  vec3 base = vCol.rgb * vTint.rgb, ink = vPat.rgb;
  if ((flags & 1) != 0) { int k = clamp(int(vPat.r * 2. + .5), 0, 2); base = uLeaf[k] * vTint.rgb; ink = uLeaf2[k]; }
  if ((flags & 2) != 0) { base = uGround; ink = uGround2; }
  if ((flags & 16) != 0) { base = uField; ink = uField2; }
  if ((flags & 4) != 0) { base = mix(uWater, uIceCol, uIce); ink = mix(uWater2, uWater2 * .9, uIce); }
  vec2 q = vUv.xy / max(vUv.z, 1e-3);
  vec4 pt = pattern(id, q, ink, length(fwidth(q)));
  vec3 c = mix(base, pt.rgb, pt.a);
  // snow settles on what faces up, in patches that grow with the amount
  float sn = 0.;
  if ((flags & 12) == 0 && uSnow > 0.) {
    float nz = vnoise(vW.xz * 1.1) * .65 + vnoise(vW.xz * 3.7) * .35;
    sn = smoothstep(.42, .6, N.y) * smoothstep(nz * .75, nz * .75 + .12, uSnow);
    vec2 qs = vW.xz * 2.4; vec4 sd = pattern(1, qs, uSnowCol2, length(fwidth(qs)));
    c = mix(c, mix(uSnowCol, sd.rgb, sd.a * .8), sn);
  }
  vec3 col = c;
  if ((flags & 64) == 0) {
    vec3 L = normalize(uSunDir), V = normalize(uEye - vW);
    float nl = dot(N, L);
    float lit = smoothstep(-.02, .1, nl) * shadowAt(vSh);
    col = c * mix(uShade, uLight, lit);
    col *= mix(.9, 1.04, clamp(nl * .5 + .5, 0., 1.));
    // Screen-printed shadow plates. UVs follow moving solids, derivative
    // filtering merges small dots into tone instead of crawling during travel.
    float falloff = 1. - smoothstep(-.48, .16, nl);
    vec2 printUV = vUv.xy * mat2(5., -3., 3., 5.);
    float footprint = max(length(fwidth(printUV)), .001);
    float dotRadius = .12 + .18 * falloff;
    float distanceToDot = length(fract(printUV) - .5);
    float dots = 1. - smoothstep(dotRadius - footprint * .4, dotRadius + footprint * .4, distanceToDot);
    dots = mix(dots, 3.14159 * dotRadius * dotRadius, smoothstep(.5, 1., footprint));
    col *= mix(vec3(1.), vec3(.59, .48, .77), dots * (1. - lit) * (1. - sn));
    col *= mix(uAoCol, vec3(1.), vCol.a);
    vec3 H = normalize(L + V);
    col += smoothstep(.982, .99, dot(N, H)) * lit * (1. - sn) * .3 * uLight;
  }
  o = vec4(col, 1.);
  o1 = vec4(normalize(vVN), vD);
}`;

// One triangle over the whole frame.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

// The backdrop: the season's flat colour with a grid of small dots, a little lighter in the middle.
export const FS_BACK = HEAD + `
in vec2 vUv; uniform vec2 uRes; uniform vec3 uBack, uBack2; uniform float uDot;
layout(location=0) out vec4 o;
layout(location=1) out vec4 o1;
void main() {
  float u = min(uRes.x, uRes.y) / 100.;
  vec2 g = (gl_FragCoord.xy - uRes * .5) / (u * uDot); g.x += .5 * mod(floor(g.y), 2.);
  float d = length(fract(g) - .5) * uDot * u - .3 * u;
  vec2 r = (vUv - .5) * vec2(uRes.x / uRes.y, 1.) / max(1., uRes.x / uRes.y);
  vec3 col = uBack * (1.035 - .12 * dot(r, r));
  col = mix(col, uBack2, clamp(.5 - d, 0., 1.));
  o = vec4(col, 1.);
  o1 = vec4(0., 0., 1., 6e4);
}`;

// Ink, tone and grade: an outline wherever depth jumps or the surface turns, then a neutral curve that
// keeps the designed colours, saturation, contrast, a fade to the backdrop colour and dither.
export const FS_FINAL = HEAD + `
in vec2 vUv; uniform sampler2D uSrc, uND; uniform vec2 uRes;
uniform float uExp, uSat, uContrast, uFade, uLine, uInkK;
uniform vec3 uFadeCol, uInk;
out vec4 o;
vec3 neutral(vec3 c) {
  const float start = .8 - .04, desat = .15;
  float x = min(c.r, min(c.g, c.b)); float off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
  float d = 1. - start, np = 1. - d * d / (peak + d - start); c *= np / peak;
  float g = 1. - 1. / (desat * (peak - np) + 1.); return mix(c, vec3(np), g);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float edgeAt(vec4 c0, vec2 off) {
  vec4 s = texture(uND, vUv + off / uRes);
  float dd = abs(s.w - c0.w) / max(min(s.w, c0.w), 1e-3);
  float dn = 1. - dot(s.xyz, c0.xyz);
  return max(smoothstep(.035, .08, dd), smoothstep(.18, .4, dn));
}
void main() {
  vec4 c0 = texture(uND, vUv);
  float r = uLine, e = 0.;
  e = max(e, edgeAt(c0, vec2(r, 0.))); e = max(e, edgeAt(c0, vec2(-r, 0.)));
  e = max(e, edgeAt(c0, vec2(0., r))); e = max(e, edgeAt(c0, vec2(0., -r)));
  e = max(e, .7 * edgeAt(c0, vec2(r, r) * .7071)); e = max(e, .7 * edgeAt(c0, vec2(-r, r) * .7071));
  e = max(e, .7 * edgeAt(c0, vec2(r, -r) * .7071)); e = max(e, .7 * edgeAt(c0, vec2(-r, -r) * .7071));
  vec3 c = texture(uSrc, vUv).rgb * uExp;
  c = mix(c, uInk, e * uInkK);
  c = neutral(c);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat * 1.07);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  c = (c - .5) * (uContrast * 1.05) + .5;
  // Tactile matte gallery risograph paper tooth + soft studio key illumination.
  vec2 keyD = (vUv - vec2(.38, .68)) * vec2(uRes.x / uRes.y, 1.);
  c *= mix(.94, 1.04, exp(-dot(keyD, keyD) * .55));
  float tooth = (ign(floor(gl_FragCoord.xy * .5)) - .5) * .022;
  c += tooth;
  c = mix(pow(uFadeCol, vec3(1. / 2.2)), c, uFade);
  c += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 11.3) - 1.) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
