// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the arena: a round board of matt slate with its printed scale (drawn here, sharp at
// any distance) and a printed layer of its own (a canvas laid on the board: a country, a word), a
// turned wooden rim, a dark table, and on the board the creatures (enamel shells over a graphite
// body, pale grains to eat), under one big softbox. Its shadow is sharp where a thing touches the
// board and opens up further away (a blocker search, then a filter as wide as the penumbra), the light
// from the room is taken away where something stands close above (a height map seen from the
// ceiling), and the softbox is what the enamel mirrors. Then a focus blur, a little bloom, tone and
// grade. From this project's pen-plotter shaders (presets/pen-plotter/kit/shaders.js), which are its
// data-sculpture ones.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see forms.js): pos, normal, colour + ao, material. Instances add a model matrix
// (4 × vec4), a tint (the creature's colour) and extras: a seed, a glow, a grey (fading out).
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
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vAx; out vec4 vCol; out vec4 vMat; out vec4 vTint; out vec4 vSh; out vec4 vX;
void main() {
  mat4 model = modelOf();
  vec4 w = model * vec4(aPos, 1.);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  vL = aPos; vAx = normalize(mat3(model) * vec3(1., 0., 0.));
  vCol = aCol; vMat = aMat;
  vTint = uInst > .5 ? iTint : vec4(1.);
  vX = uInst > .5 ? iX : vec4(uSeed, 0., 0., 0.);
  // the shadow is looked up a hair off the surface, along its normal
  vSh = uSVP * vec4(w.xyz + vN * .03, 1.);
  gl_Position = uVP * w;
}`;

export const VS_DEPTH = HEAD + VS_IN + `
void main() { gl_Position = uVP * (modelOf() * vec4(aPos, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

// Noise for the materials, in centimetres.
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

// The room as the shiny things see it: the dark table below, a darker ceiling, and the softbox, a
// soft-edged rectangle that blurs and dims with the roughness of what mirrors it.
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

export const MATERIALS = { plain: 0, board: 1, wood: 2, enamel: 3, graphite: 4, grain: 5, table: 6 };

export const FS_MAIN = HEAD + NOISE + ROOM + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vAx; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh; in vec4 vX;
uniform vec3 uEye, uKeyDir, uKeyCol, uKeyPos, uFillDir, uFillCol, uAmbUp, uAmbDn;
uniform float uKeyFall, uKeyOn;
uniform sampler2DShadow uShadow;
uniform sampler2D uShadowRaw, uTop, uPrint;
uniform vec4 uShadowP; // 1 / map size, depth range (cm), half width of the map (cm), tan of the softbox's half angle
uniform mat4 uTopVP;
uniform mat3 uKeyRot;  // world to the softbox's view, for the slope of a receiver in the map
uniform vec4 uTopP;    // height of the ceiling camera, its depth range, radius of the occlusion (cm), strength
uniform vec4 uBoard;   // radius of the board (cm), strength of the rings, of the scale, of the centre mark
uniform vec4 uPrintR;  // the printed layer: its left and far edge on the board (cm), 1 / its size (cm), on
uniform vec3 uChalk;   // the colour the board is printed in
layout(location=0) out vec4 o;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
// a Vogel disc: n points spread evenly by the golden angle
vec2 vogel(int i, int n) { float r = sqrt((float(i) + .5) / float(n)); float a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }

// The softbox's shadow: blockers first (their mean depth), then a filter whose width is the penumbra of
// a light that size at that distance. The receiver's slope in the map moves each tap's reference depth,
// so a wide filter never shadows the board by itself.
float shadowAt(float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  vec3 nl = uKeyRot * normalize(vN);
  float nz = sign(nl.z) * max(abs(nl.z), .12);
  vec2 g = .5 * nl.xy / nz;
  float bias = .0005 + .001 * (1. - ndl);
  float a = ign(gl_FragCoord.xy) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float cmPerUv = 2. * uShadowP.z, zcm = uShadowP.y;
  float search = uShadowP.w * 4. / cmPerUv;
  float zb = 0., nb = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 off = R * vogel(i, 16) * search;
    float d = texture(uShadowRaw, q.xy + off).r, zr = q.z + dot(g, off) - bias;
    if (d < zr) { zb += zr - d; nb += 1.; }
  }
  if (nb < .5) return 1.;
  float pen = (zb / nb) * zcm * uShadowP.w / cmPerUv;
  pen = clamp(pen, 1.2 * uShadowP.x, search);
  float s = 0.;
  for (int i = 0; i < 28; i++) {
    vec2 off = R * vogel(i, 28) * pen;
    s += texture(uShadow, vec3(q.xy + off, q.z + dot(g, off) - bias));
  }
  return s / 28.;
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
    float dh = h - p.y - .03;
    s += clamp(dh / (length(sp - p.xz) + R * .25), 0., 1.);
  }
  return 1. - uTopP.w * s / 12.;
}

// a line of width w (cm) at distance d (cm), px the size of a pixel there: thinner than a pixel, it
// fades instead of breaking up
float line(float d, float w, float px) {
  float ww = max(w, px);
  return w / ww * (1. - smoothstep(ww * .5 - px * .5, ww * .5 + px * .5, abs(d)));
}
// the board's printed scale: fine rings every 10 cm, a band of degree ticks inside the rim, a cross at
// the middle
float scaleMarks(vec2 p, float px) {
  float r = length(p), R = uBoard.x, a = 0.;
  float dr = (fract(r / 10. + .5) - .5) * 10.;
  a = max(a, line(dr, .06, px) * uBoard.y * smoothstep(4., 6., r) * (1. - smoothstep(R - 5., R - 4.2, r)));
  float band = R - 1.4;
  a = max(a, line(r - band, .07, px) * uBoard.z);
  a = max(a, line(r - (band - 2.6), .05, px) * uBoard.z * .6);
  float deg = atan(p.y, p.x) * 57.29578, arc = r * .0174533;
  float d2 = (fract(deg / 2. + .5) - .5) * 2. * arc, d10 = (fract(deg / 10. + .5) - .5) * 10. * arc;
  float inShort = smoothstep(band - .9 - px, band - .9, r) * (1. - smoothstep(band, band + px, r));
  float inLong = smoothstep(band - 2.6 - px, band - 2.6, r) * (1. - smoothstep(band, band + px, r));
  a = max(a, max(line(d2, .05, px) * inShort, line(d10, .08, px) * inLong) * uBoard.z);
  float cr = step(max(abs(p.x), abs(p.y)), 1.4) * step(1e-3, uBoard.w);
  a = max(a, max(line(p.x, .06, px), line(p.y, .06, px)) * cr * uBoard.w);
  return a;
}

void main() {
  int flags = int(vMat.w + .5), mat = int(vMat.y + .5);
  vec3 alb = vCol.rgb * ((flags & 8) != 0 ? vec3(1.) : vTint.rgb);
  float ao = vCol.a, rough = vMat.x, metal = 0., wrap = 0., coat = 0.;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  vec3 L = vL;
  if (mat == 1) {        // the board: matt slate, a little clouded, and its print
    vec2 p = vW.xz;
    float px = length(fwidth(p));
    float cloud = fbm3(vec3(p * .35, 3.)), fine = mix(vnoise(vec3(p * 9., 1.)), .5, smoothstep(.04, .12, px));
    alb *= .9 + .16 * cloud + .07 * (fine - .5);
    float a = scaleMarks(p, px);
    vec3 pc = uChalk;
    if (uPrintR.w > .5) {
      vec2 uv = (p - uPrintR.xy) * uPrintR.z;
      if (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) {
        vec4 t = texture(uPrint, uv);
        if (t.a > a) { pc = t.rgb; a = t.a; }
      }
    }
    // the print is a little worn: it takes the cloud of the board
    alb = mix(alb, pc, a * (.82 + .18 * fine));
    rough = mix(rough, .55, a);
  } else if (mat == 2) { // the rim: turned ash, its rings round the board, under a thin lacquer
    float r = length(vW.xz);
    float wob = fbm3(vec3(vW.xz * .15, vW.y * .4)) * 1.4;
    float ring = fract(r * 1.7 + wob);
    float late = smoothstep(.0, .25, ring) * (1. - smoothstep(.45, .9, ring));
    alb *= .9 + .12 * late + .06 * vnoise(vec3(r * 30., vW.y * 4., atan(vW.z, vW.x) * 3.));
    coat = .5;
  } else if (mat == 3) { // the shell: enamel, a seam down the middle of the back, fine ridges beside it
    float sx = L.x, px = fwidth(sx) + 1e-4;
    float back = smoothstep(.15, .35, L.y) * (1. - smoothstep(.62, .8, L.z));
    float seam = line(sx, .045, px) * back;
    float ridge = sin(sx * 36.) * (1. - smoothstep(.02, .05, px)) * back * (1. - seam);
    N = normalize(N + vAx * ridge * .07);
    alb *= 1. - seam * .62;
    alb = mix(alb, vec3(dot(alb, vec3(.3, .59, .11))) * .42, vX.z);
    coat = 1.; rough = mix(rough, .5, vX.z);
  } else if (mat == 4) { // graphite: the head, the legs and feelers, a dark satin
    alb *= .95 + .1 * vnoise(L * 40. + vX.x);
  } else if (mat == 5) { // a grain: pale, a little translucent
    alb *= .93 + .1 * vnoise(L * 9. + vX.x * 3.);
    wrap = .45;
  } else if (mat == 6) { // the table: dark linoleum
    vec2 p = vW.xz;
    float px = length(fwidth(p));
    alb *= .9 + .14 * fbm3(vec3(p * .08, 7.)) + mix(.05 * (vnoise(vec3(p * 4., 2.)) - .5), 0., smoothstep(.1, .4, px));
  }
  if ((flags & 2) != 0) { o = vec4(alb, 1.); return; }
  float ndl = dot(N, normalize(uKeyDir));
  float sh = uKeyOn > 0. ? shadowAt(max(ndl, 0.)) : 0.;
  float occ = ao * ((flags & 4) != 0 ? 1. : topAO(vW, N));
  // the softbox falls off with distance: brighter where it is near, which pools the light on the board
  vec3 dk = vW - uKeyPos;
  float fall = uKeyFall / dot(dk, dk);
  vec3 key = uKeyCol * fall;
  float lit = wrap > 0. ? max((ndl + wrap) / (1. + wrap), 0.) : max(ndl, 0.);
  vec3 diff = key * lit * sh;
  diff += (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uFillCol * max(dot(N, normalize(uFillDir)), 0.)) * occ;
  vec3 col = diff * alb * (1. - metal);
  // reflections: the room and the softbox, with Fresnel; a clear coat adds a sharp one over the colour
  float ndv = max(dot(N, V), 0.);
  vec3 Rv = reflect(-V, N);
  float specOcc = mix(occ, 1., .25) * clamp(Rv.y * 2. + 1., .3, 1.);
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 Fr = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - ndv, 5.);
  vec3 env = room(Rv) * mix(1., .45, rough) * specOcc;
  env += uBoxCol * fall * softbox(Rv, rough) * sh;
  col += env * Fr * (1. - rough * .55);
  if (coat > 0.) {
    float cr = .07, Fc = .04 + .96 * pow(1. - ndv, 5.);
    vec3 ce = room(Rv) * specOcc + uBoxCol * fall * softbox(Rv, cr) * sh;
    col += ce * Fc * coat;
  }
  // a creature that glows (one that is ill) carries its own light
  col += vTint.rgb * vX.y * .75 * ((flags & 8) != 0 ? .15 : 1.);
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
