// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the plotter: a sheet of drawing paper on a powder-coated bed, the ink on it (drawn by
// plot.js into a layer the size of the frame, read here where the paper is seen), and the machine's
// parts (brushed and anodised aluminium, steel, plastic, rubber, crepe tape) under one big softbox. Its
// shadow is sharp where a thing touches the table and opens up further away (a blocker search, then a
// filter as wide as the penumbra), the light from the room is taken away where something stands close
// above (a height map seen from the ceiling), and the softbox is what the metal mirrors. Then a focus
// blur, a little bloom, tone and grade. From this project's data-sculpture shaders
// (presets/data-sculpture/kit/shaders.js), which are its brick-toy and glass-product ones.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see forms.js): pos, normal, colour + ao, material. Instances add a model matrix
// (4 × vec4), a tint and a seed that moves the grain, so no two pieces of wood are the same.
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
uniform float uInst, uSeed;
mat4 modelOf() { return uInst > .5 ? uModel * mat4(iM0, iM1, iM2, iM3) : uModel; }
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec4 vCol; out vec4 vMat; out vec4 vTint; out vec4 vSh; out float vSeed;
void main() {
  mat4 model = modelOf();
  vec4 w = model * vec4(aPos, 1.);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  vL = aPos; vLN = aNor;
  vCol = aCol; vMat = aMat;
  vTint = uInst > .5 ? iTint : vec4(1.);
  vSeed = uInst > .5 ? iX.x : uSeed;
  // the shadow is looked up a hair off the surface, along its normal
  vSh = uSVP * vec4(w.xyz + vN * .03, 1.);
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { gl_Position = uVP * (modelOf() * vec4(aPos, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

// Noise for the materials, in the object's own centimetres.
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

// The room as the shiny things see it: the lit paper below and behind, a darker ceiling, and the
// softbox, a soft-edged rectangle that blurs and dims with the roughness of what mirrors it.
const ROOM = `
uniform vec3 uPaper, uCeil, uBoxCol;
uniform vec4 uBox; // direction to the softbox, half width (tan)
vec3 room(vec3 d) {
  vec3 c = d.y < 0. ? uPaper : mix(uPaper * .72, uCeil, smoothstep(-.05, .6, d.y));
  // the room is lit from the softbox's side and darker on the other
  vec2 h = d.xz, k = uBox.xz;
  float side = dot(h, k) / max(length(h) * length(k), 1e-4);
  return c * (.55 + .55 * smoothstep(-1., 1., side));
}
float softbox(vec3 d, float rough) {
  vec3 bd = normalize(uBox.xyz), bx = normalize(cross(vec3(0., 1., 0.), bd)), by = cross(bd, bx);
  float f = dot(d, bd);
  if (f <= 0.) return 0.;
  vec2 q = vec2(dot(d, bx), dot(d, by)) / f;
  float e = .03 + rough * rough * 1.6, sx = uBox.w, sy = uBox.w * .72;
  return smoothstep(sx + e, sx - e, abs(q.x)) * smoothstep(sy + e, sy - e, abs(q.y)) / (1. + rough * rough * 9.);
}
`;

export const MATERIALS = { plain: 0, sheet: 1, alu: 2, anod: 3, steel: 4, plastic: 5, rubber: 6, tape: 7, powder: 8 };
export const AXIS = { x: 0, y: 32, z: 64 };

export const FS_MAIN = HEAD + NOISE + ROOM + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh; in float vSeed;
uniform vec3 uEye, uKeyDir, uKeyCol, uKeyPos, uFillDir, uFillCol, uAmbUp, uAmbDn;
uniform float uKeyFall, uKeyOn;
uniform sampler2DShadow uShadow;
uniform sampler2D uShadowRaw, uTop, uInk;
uniform vec2 uRes;
uniform vec4 uShadowP; // 1 / map size, depth range (cm), half width of the map (cm), tan of the softbox's half angle
uniform mat4 uTopVP;
uniform mat3 uKeyRot;  // world to the softbox's view, for the slope of a receiver in the map
uniform vec4 uTopP;    // height of the ceiling camera, its depth range, radius of the occlusion (cm), strength
layout(location=0) out vec4 o;
const vec2 PD[24] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598), vec2(.15,.25), vec2(-.45,.1),
  vec2(.3,-.2), vec2(-.1,-.25), vec2(.69,-.73), vec2(-.55,.83), vec2(.02,.97), vec2(-.97,.25), vec2(.78,.15), vec2(-.21,-.67), vec2(.36,.52), vec2(.62,-.29));
// a Vogel disc: n points spread evenly by the golden angle
vec2 vogel(int i, int n) { float r = sqrt((float(i) + .5) / float(n)); float a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }

// The softbox's shadow: blockers first (their mean depth), then a filter whose width is the penumbra of
// a light that size at that distance. The receiver's slope in the map moves each tap's reference depth,
// so a wide filter never shadows the table by itself.
float shadowAt(float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  vec3 nl = uKeyRot * normalize(vN);
  float nz = sign(nl.z) * max(abs(nl.z), .12);
  vec2 g = .5 * nl.xy / nz;
  float bias = .0006 + .0012 * (1. - ndl);
  float a = ign(gl_FragCoord.xy) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float cmPerUv = 2. * uShadowP.z, zcm = uShadowP.y;
  float search = uShadowP.w * 7. / cmPerUv;
  float zb = 0., nb = 0.;
  for (int i = 0; i < 20; i++) {
    vec2 off = R * vogel(i, 20) * search;
    float d = texture(uShadowRaw, q.xy + off).r, zr = q.z + dot(g, off) - bias;
    if (d < zr) { zb += zr - d; nb += 1.; }
  }
  if (nb < .5) return 1.;
  float pen = (zb / nb) * zcm * uShadowP.w / cmPerUv;
  pen = clamp(pen, 1.2 * uShadowP.x, search);
  float s = 0.;
  for (int i = 0; i < 36; i++) {
    vec2 off = R * vogel(i, 36) * pen;
    s += texture(uShadow, vec3(q.xy + off, q.z + dot(g, off) - bias));
  }
  return s / 36.;
}

// Light from the room, taken away by what stands close above: the ceiling camera's height map, read
// around the point (out along the normal for walls of things).
float topAO(vec3 p, vec3 n) {
  float R = uTopP.z, s = 0.;
  float side = 1. - clamp(n.y, 0., 1.);
  vec2 base = p.xz + n.xz * R * .55;
  float rr = R * (1. - .45 * side);
  float a = ign(gl_FragCoord.yx) * 6.2831;
  mat2 Ro = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) {
    vec2 o2 = Ro * PD[i] * rr, sp = base + o2;
    vec4 c = uTopVP * vec4(sp.x, p.y, sp.y, 1.);
    vec2 uv = c.xy / c.w * .5 + .5;
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) continue;
    float h = uTopP.x - texture(uTop, uv).r * uTopP.y;
    float dh = h - p.y - .04;
    s += clamp(dh / (length(sp - p.xz) + R * .25), 0., 1.);
  }
  return 1. - uTopP.w * s / 12.;
}

// fine streaks along an axis (brushed metal), faded to their mean where they are finer than a pixel
float brushed(vec3 L, int axis, float seed) {
  vec3 s = axis == 0 ? vec3(1.5, 160., 160.) : axis == 1 ? vec3(160., 1.5, 160.) : vec3(160., 160., 1.5);
  vec3 p = L * s + seed * 7.;
  float f = vnoise(p) * .7 + vnoise(p * 2.1) * .3;
  return mix(f, .5, smoothstep(.4, 1.2, length(fwidth(p)) * .5));
}

void main() {
  int flags = int(vMat.w + .5);
  int kk = int(vMat.y + .5), mat = kk & 31, axis = kk >> 5;
  vec3 alb = vCol.rgb * vTint.rgb;
  float ao = vCol.a, rough = vMat.x, metal = 0., sheen = 0.;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  vec3 L = vL;
  if (mat == 1) {        // the sheet: paper, and the ink drawn on it (a layer in screen space)
    vec3 ink = texture(uInk, gl_FragCoord.xy / uRes).rgb;
    vec2 sp = vW.xz;
    float fw = length(fwidth(sp));
    float cloud = fbm3(vec3(sp * 3.1, 2.));
    float tooth = mix(vnoise(vec3(sp * 70., 5.)), .5, smoothstep(.006, .02, fw));
    alb *= .972 + .04 * cloud + .03 * (tooth - .5);
    vec3 a = clamp(1. - ink, 0., 1.);
    float m = max(a.r, max(a.g, a.b));
    // the ink sinks into the paper's valleys, and dries a little lighter on its peaks
    a *= .92 + .16 * (1. - tooth);
    alb *= 1. - a;
    rough = mix(rough, .5, m * .6);
  } else if (mat == 2) { // aluminium, brushed along the part; a slot down the middle of each face of a profile
    float br = brushed(L, axis, vSeed);
    alb *= .92 + .14 * br;
    metal = 1.;
    rough = clamp(rough + .1 * (br - .5), .15, .9);
    if (vMat.z > 0.) {
      vec3 an = abs(normalize(vLN));
      float across = axis == 0 ? (an.y > .7 ? L.z : L.y) : axis == 1 ? (an.x > .7 ? L.z : L.x) : (an.x > .7 ? L.y : L.x);
      float d = abs(across), w = vMat.z, px = fwidth(across) + 1e-4;
      float slot = 1. - smoothstep(w - px, w + px, d);
      float lip = smoothstep(w - px * 2. - .05, w - .05, d) * slot;
      alb *= mix(1., .16, slot - lip * .7); ao *= mix(1., .45, slot);
      rough = mix(rough, .7, slot);
    }
  } else if (mat == 3) { // black anodised aluminium
    alb *= .9 + .12 * brushed(L, axis, vSeed);
    metal = .85;
  } else if (mat == 4) { // polished steel
    metal = 1.;
  } else if (mat == 5) { // plastic, a little speckled
    alb *= .97 + .05 * vnoise(L * 40. + vSeed);
  } else if (mat == 6) { // rubber
    alb *= .95 + .1 * vnoise(L * 30.);
  } else if (mat == 7) { // crepe tape: fine creases across its length, a little see-through
    float cr = vnoise(vec3(L.x * 3., L.z * 60., vSeed));
    alb *= .93 + .1 * cr;
  } else if (mat == 8) { // powder-coated steel
    float fw = length(fwidth(vW.xz));
    alb *= .96 + .05 * fbm3(vW * .4) + mix(.06 * (vnoise(vW * 45.) - .5), 0., smoothstep(.01, .04, fw));
  }
  if ((flags & 2) != 0) { o = vec4(alb, 1.); return; }
  float ndl = dot(N, normalize(uKeyDir));
  float sh = uKeyOn > 0. ? shadowAt(max(ndl, 0.)) : 0.;
  float occ = ao * ((flags & 4) != 0 ? 1. : topAO(vW, N));
  // the softbox falls off with distance: brighter where it is near, which shades the sweep
  vec3 dk = vW - uKeyPos;
  float fall = uKeyFall / dot(dk, dk);
  vec3 key = uKeyCol * fall;
  vec3 diff = key * max(ndl, 0.) * sh;
  diff += (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uFillCol * max(dot(N, normalize(uFillDir)), 0.)) * occ;
  vec3 col = diff * alb * (1. - metal);
  // felt lifts its edges with a soft sheen
  float ndv = max(dot(N, V), 0.);
  col += sheen * pow(1. - ndv, 3.) * (key * max(ndl, 0.) * sh * .5 + uAmbUp * occ) * (alb * .6 + .08);
  // reflections: the room and the softbox, with Fresnel; dimmed where the softbox is hidden
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 Fr = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - ndv, 5.);
  vec3 Rv = reflect(-V, N);
  float specOcc = mix(occ, 1., .25) * clamp(Rv.y * 2. + 1., .3, 1.);
  vec3 env = room(Rv) * mix(1., .45, rough) * specOcc * (1. + .35 * metal);
  env += uBoxCol * fall * softbox(Rv, rough) * sh;
  col += env * Fr * (1. - rough * .55);
  o = vec4(col, 1.);
}`;

// One triangle over the whole frame.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

// Depth of field, at half size: first colour and the circle of confusion (signed: + behind the focus),
// then a gather over a golden-angle disc (from this project's glass-product shaders).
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
// that keeps the colours of the materials, the grade, a vignette and dither.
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
