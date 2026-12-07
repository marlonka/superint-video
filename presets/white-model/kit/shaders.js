// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the model: white plaster on a white base plate on a dark table, in a dark room,
// lit by a projector. The projector's light is a picture: on a building, the colour given to that
// building (a texture read by its number); on everything else, the plan at that point (a canvas laid
// over the plate); a sweep line can run across both. It reaches only what faces it and what nothing
// shades from it (a sharp shadow map). The room adds a dim light from above, taken away where things
// stand close (a height map seen from the ceiling). Then a focus blur, a little bloom, tone and
// grade. From this project's simulation shaders (presets/simulation/kit/shaders.js).

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see forms.js): pos, normal, colour + ao, material (rough, kind, building, flags).
const VS_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
uniform mat4 uVP, uModel;
uniform sampler2D uCol;
// A building stands as high as its colour's alpha says: at 0 it is sunk into the plate, at 1 whole,
// so it can rise out of the plate (every pass places it the same way).
vec4 placed() {
  vec4 w = uModel * vec4(aPos, 1.);
  if (aMat.z > .5) {
    int i = int(aMat.z + .5);
    float g = texelFetch(uCol, ivec2(i % 64, i / 64), 0).a;
    if (g < .999) w.y = mix(-.6, w.y, max(g, 0.));
  }
  return w;
}
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP;
out vec3 vW; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec4 vSh;
void main() {
  vec4 w = placed();
  vW = w.xyz; vN = normalize(mat3(uModel) * aNor);
  vCol = aCol; vMat = aMat;
  vSh = uSVP * vec4(w.xyz + vN * .02, 1.);
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { gl_Position = uVP * placed(); }`;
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

export const MATERIALS = { plain: 0, plaster: 1, plate: 2, table: 3 };

export const FS_MAIN = HEAD + NOISE + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec4 vSh;
uniform vec3 uEye, uProjDir, uAmbUp, uAmbDn, uRoomDir, uRoomCol, uSweepCol, uPlanR, uClear;
uniform float uPower;
uniform vec4 uSweep;   // direction of the sweep in the plane, where it is (cm along it), its width (cm)
uniform vec4 uReveal;  // the projector lights only where dir · p < pos (direction, pos, softness in cm)
uniform vec2 uShadowP; // 1 / map size, half width of the map (cm)
uniform vec4 uTopP;    // height of the ceiling camera, its depth range, radius of the occlusion (cm), strength
uniform mat4 uTopVP;
uniform sampler2DShadow uShadow;
uniform sampler2D uTop, uPlan, uCol;
layout(location=0) out vec4 o;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));

// The projector's shadow: a point light far away makes a sharp edge, softened over a texel or two.
float shadowAt(float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float bias = .00015 + .0004 * (1. - ndl), s = 0.;
  float a = ign(gl_FragCoord.xy) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) s += texture(uShadow, vec3(q.xy + R * PD[i] * 1.3 * uShadowP.x, q.z - bias));
  return s / 12.;
}

// Light from the room, taken away by what stands close above: the ceiling camera's height map.
float topAO(vec3 p, vec3 n) {
  float R = uTopP.z, s = 0.;
  float side = 1. - clamp(n.y, 0., 1.);
  vec2 base = p.xz + n.xz * R * .55;
  float rr = R * (1. - .45 * side);
  float a = ign(gl_FragCoord.yx) * 6.2831;
  mat2 Ro = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) {
    vec2 sp = base + Ro * PD[i] * rr;
    vec4 c = uTopVP * vec4(sp.x, p.y, sp.y, 1.);
    vec2 uv = c.xy / c.w * .5 + .5;
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) continue;
    float h = uTopP.x - texture(uTop, uv).r * uTopP.y;
    s += clamp((h - p.y - .02) / (length(sp - p.xz) + R * .25), 0., 1.);
  }
  return 1. - uTopP.w * s / 12.;
}

// What the projector casts at a point: a building's own colour (below zero: the plan), or the plan;
// and the sweep line.
vec3 picture(vec3 p, float id) {
  vec3 c = vec3(-1.);
  if (id > .5) {
    int i = int(id + .5);
    c = texelFetch(uCol, ivec2(i % 64, i / 64), 0).rgb;
  }
  if (c.r < 0.) {
    vec2 uv = (p.xz - uPlanR.xy) * uPlanR.z;
    // past the plate the projector still spills a little light on the table
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return vec3(.07) * (1. - smoothstep(-uReveal.w, uReveal.w, dot(p.xz, uReveal.xy) - uReveal.z));
    c = texture(uPlan, uv).rgb;
  }
  float r = dot(p.xz, uReveal.xy) - uReveal.z;
  c *= 1. - smoothstep(-uReveal.w, uReveal.w, r);
  float s = (dot(p.xz, uSweep.xy) - uSweep.z) / uSweep.w;
  return c + uSweepCol * exp(-s * s);
}

void main() {
  int flags = int(vMat.w + .5), mat = int(vMat.y + .5);
  vec3 alb = vCol.rgb, N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float ao = vCol.a, sheen = 0.;
  if (mat == 1) {        // plaster: a white that is not quite even
    alb *= .97 + .05 * vnoise(vW * 3.1);
  } else if (mat == 2) { // the base plate: painted board, the faintest cloud
    alb *= .96 + .05 * fbm3(vec3(vW.xz * .2, vW.y));
  } else if (mat == 3) { // the table: dark wood, its grain along x, a soft sheen
    float gr = fbm3(vec3(vW.x * .02, vW.z * .9, 0.));
    alb *= .8 + .35 * gr;
    sheen = .35;
  }
  float occ = ao * ((flags & 4) != 0 ? 1. : topAO(vW, N));
  vec3 col = alb * (mix(uAmbDn, uAmbUp, N.y * .5 + .5) * occ + uRoomCol * max(dot(N, uRoomDir), 0.) * mix(occ, 1., .5));
  if ((flags & 2) == 0) {
    float ndl = max(dot(N, uProjDir), 0.);
    if (ndl > 0.) col += alb * picture(vW, vMat.z) * uPower * ndl * shadowAt(ndl);
  }
  if (sheen > 0.) {
    vec3 V = normalize(uEye - vW), Rv = reflect(-V, N);
    float f = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    col += vec3(.06, .06, .065) * f * sheen * smoothstep(-.1, .6, Rv.y);
  }
  // far off, the table goes into the dark of the room, so its edge is never seen
  if (mat == 3) col = mix(col, uClear, smoothstep(150., 330., length(vW.xz)));
  o = vec4(col, 1.);
}`;

// One triangle over the whole frame.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

// Depth of field, at half size: colour and the circle of confusion (signed: + behind the focus), then
// a gather over a golden-angle disc.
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

// Bloom: a soft-knee pre-filter, then down and up the chain.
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

// The camera's last step: focus blur mixed in by the circle of confusion, bloom, a neutral tone curve
// that keeps the projected colours, the grade, a vignette and dither.
export const FS_FINAL = HEAD + LENS + `
in vec2 vUv; uniform sampler2D uSrc, uDof, uBloom, uDepth; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uDofOn, uFade;
uniform vec3 uLift, uGain, uFadeTo;
out vec4 o;
// Khronos PBR Neutral: keeps the designed colours, rolls off only the highlights.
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
