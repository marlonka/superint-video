// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the studio: things made by hand from honest materials (oiled walnut and maple with
// their grain, painted wood, wool felt, brushed brass, plaster, birch plywood, the paper sweep) under one
// big softbox. Its shadow is sharp where a thing touches the table and opens up further away (a blocker
// search, then a filter as wide as the penumbra), the light from the room is taken away where something
// stands close above (a height map of the set seen from the ceiling), and the softbox is what the oiled
// and metal surfaces mirror. Then a focus blur, a little bloom on the brass, tone and grade.
// The frame, shadow, bloom and grade chain are this project's brick-toy shaders
// (presets/brick-toy/kit/shaders.js); the focus blur is its glass-product one (presets/glass-product).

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

export const MATERIALS = { plain: 0, walnut: 1, maple: 2, painted: 3, felt: 4, brass: 5, paper: 6, plaster: 7, ply: 8, clay: 9, cork: 10 };
export const AXIS = { x: 0, y: 32, z: 64 };

export const FS_MAIN = HEAD + NOISE + ROOM + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh; in float vSeed;
uniform vec3 uEye, uKeyDir, uKeyCol, uKeyPos, uFillDir, uFillCol, uAmbUp, uAmbDn;
uniform float uKeyFall, uKeyOn;
uniform sampler2DShadow uShadow;
uniform sampler2D uShadowRaw, uTop;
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
  // the receiver's plane in the map: depth changes with uv by its normal seen from the softbox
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

// Wood: growth rings around the trunk's axis, far off one side so long faces show soft curving bands and
// end faces show the rings; pores as fine streaks along the grain. Fades to its mean where a ring is
// thinner than a pixel.
float woodGrain(vec3 L, int axis, float seed, float ringW, out float pores, out float fig) {
  vec3 p = L + vec3(seed * 13.1, seed * 7.7, seed * 5.3);
  float t; vec2 q;
  if (axis == 0) { t = p.x; q = p.yz; } else if (axis == 1) { t = p.y; q = p.xz; } else { t = p.z; q = p.xy; }
  vec2 c = vec2(9. + fract(seed * 3.7) * 8., -6. - fract(seed * 5.1) * 8.);
  float warp = fbm3(vec3(t * .06, q * .25)) * .6 + vnoise(vec3(t * .5, q * 1.2)) * .06;
  float r = (length(q + c) + warp) / ringW;
  float x = fract(r), fw = fwidth(r);
  float prof = smoothstep(.2, .85, x) * (1. - smoothstep(1. - max(fw, .05), 1., x));
  pores = smoothstep(.65, .92, vnoise(vec3(t * 2.5, q * 30.)));
  fig = fbm3(vec3(t * .15, q * .9));
  return mix(prof, .45, smoothstep(.3, .9, fw));
}

void main() {
  int flags = int(vMat.w + .5);
  int kk = int(vMat.y + .5), mat = kk & 31, axis = kk >> 5;
  vec3 alb = vCol.rgb * vTint.rgb;
  float ao = vCol.a, rough = vMat.x, metal = 0., sheen = 0.;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  vec3 L = vL;
  float pores = 0.;
  float fig = .5;
  // on an end face (the cut across the grain) the rings are quieter and the wood a little darker
  vec3 aN = abs(normalize(vLN));
  float endF = smoothstep(.6, .9, axis == 0 ? aN.x : axis == 1 ? aN.y : aN.z);
  if (mat == 1) {        // walnut, oiled
    float gr = woodGrain(L, axis, vSeed, .26, pores, fig) * (1. - .55 * endF);
    alb *= mix(vec3(.17, .1, .058), vec3(.092, .052, .03), gr * .85) * (.82 + .36 * fig) * (1. - .2 * pores) * (1. - .14 * endF);
  } else if (mat == 2) { // maple, oiled
    float gr = woodGrain(L, axis, vSeed, .32, pores, fig) * (1. - .5 * endF);
    alb *= mix(vec3(.72, .57, .37), vec3(.62, .47, .29), gr * .8) * (.92 + .16 * fig) * (1. - .08 * pores) * (1. - .1 * endF);
  } else if (mat == 3) { // painted wood: the grain still shows through the paint
    float gr = woodGrain(L, axis, vSeed, .32, pores, fig);
    alb *= .94 + .07 * (1. - gr) - .03 * pores + .04 * (fig - .5);
  } else if (mat == 4) { // wool felt
    alb *= .9 + .14 * fbm3(L * 7. + vSeed) + .08 * (vnoise(L * 55.) - .5);
    sheen = .55;
  } else if (mat == 5) { // brushed brass
    alb *= vec3(.98, .7, .25) * (.88 + .2 * vnoise(vec3(L.x * 1.5, L.y * 70., L.z * 70.) + vSeed));
    metal = 1.;
  } else if (mat == 6) { // the paper sweep
    alb *= .975 + .045 * fbm3(vW * .035) + .02 * (vnoise(vW * 2.5) - .5);
  } else if (mat == 7) { // plaster
    alb *= .96 + .06 * fbm3(L * 1.5 + vSeed) - .1 * smoothstep(.93, .99, vnoise(L * 9.));
  } else if (mat == 8) { // birch plywood, laser-cut: quiet grain on the faces, the cut edge burnt dark
    float gr = woodGrain(L, axis, vSeed, .45, pores, fig);
    vec3 face = mix(vec3(.80, .66, .46), vec3(.72, .57, .38), gr * .3) * (.95 + .1 * fig);
    float edge = 1. - smoothstep(.55, .8, abs(N.y));
    // the plies show faintly through the char, and only where they are wider than a pixel or two
    float py = vW.y / .31, plyLine = (1. - smoothstep(.25, .6, fwidth(py))) * smoothstep(.1, 0., abs(fract(py) - .5) - .36);
    vec3 burnt = mix(vec3(.2, .115, .06), vec3(.3, .19, .11), plyLine * .8) * (.85 + .3 * vnoise(vW * vec3(4., 1., 4.) + vSeed));
    alb *= mix(face, burnt, edge);
    rough = mix(rough, .8, edge);
  } else if (mat == 9) { // clay, fired: speckled
    alb *= .92 + .1 * fbm3(L * 2. + vSeed) - .22 * smoothstep(.9, .97, vnoise(L * 14.));
  } else if (mat == 10) { // cork
    alb *= vec3(.5, .33, .19) * (.8 + .3 * vnoise(vW * 5. + vSeed) - .3 * smoothstep(.7, .9, vnoise(vW * 14. + 3.)));
  }
  // grooves (base-ten blocks): lines every vMat.z centimetres across the faces, set into the wood
  if (vMat.z > 0.) {
    vec3 cell = L / vMat.z, f = abs(fract(cell + .5) - .5) * vMat.z;
    vec3 an = abs(N);
    float d = an.x > .7 ? min(f.y, f.z) : an.y > .7 ? min(f.x, f.z) : min(f.x, f.y);
    float wpx = fwidth(d) * 1.2 + .001;
    float gv = 1. - smoothstep(.025, .025 + wpx + .02, d);
    alb *= 1. - .55 * gv; ao *= 1. - .35 * gv;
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
