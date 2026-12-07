// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the teardown studio: a device of our own design under one big softbox on a warm white
// sweep, its parts in moulded plastic, a knitted cover, a solder-masked board, anodised and brushed
// metal, blackened screws and rubber. Section planes can cut a part and show its hatched cap.
// From this project's mechanism preset (presets/mechanism/kit/shaders.js), itself built on the
// data-sculpture shaders; plastic, knit and solder mask are new here.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Vertex attributes (see forms.js): pos, normal, colour + ao, material. Instances add a model matrix
// (4 × vec4), a tint and four extras (seed, and the characters of a printed flap).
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
uniform vec4 uTint;
mat4 modelOf() { return uInst > .5 ? uModel * mat4(iM0, iM1, iM2, iM3) : uModel; }
`;

export const VS_MAIN = HEAD + VS_IN + `
out vec3 vW; out vec3 vN; out vec3 vT; out vec3 vL; out vec3 vLN; out vec4 vCol; out vec4 vMat; out vec4 vTint; out vec4 vX;
void main() {
  mat4 model = modelOf();
  vec4 w = model * vec4(aPos, 1.);
  vW = w.xyz;
  vN = normalize(mat3(model) * aNor);
  // the direction of the tool's marks: along an axis (brushed) or round z (turned)
  int mode = int(aMat.y + .5) >> 5;
  vec3 tl = mode == 0 ? vec3(1., 0., 0.) : mode == 1 ? vec3(0., 1., 0.) : mode == 2 ? vec3(0., 0., 1.) : vec3(-aPos.y, aPos.x, 0.) + vec3(1e-4, 0., 0.);
  vT = mat3(model) * normalize(tl);
  vL = aPos; vLN = aNor;
  vCol = aCol; vMat = aMat;
  vTint = uInst > .5 ? iTint : uTint;
  vX = uInst > .5 ? iX : vec4(uSeed, 0., 0., 0.);
  gl_Position = uVP * w;
}`;

// The section planes: the part of a cut part where every plane says "in front" is taken away, in the
// shadow map as well, so a cut part casts the shadow of what is left.
const CLIP = `
uniform vec4 uClip[3];
uniform int uClipN;
uniform float uClipOn;
bool cutAway(vec3 p) {
  if (uClipOn < .5 || uClipN < 1) return false;
  for (int i = 0; i < 3; i++) if (i < uClipN && dot(uClip[i].xyz, p) <= uClip[i].w) return false;
  return true;
}
`;

export const VS_DEPTH = HEAD + VS_IN + `
out vec3 vW;
void main() { vec4 w = modelOf() * vec4(aPos, 1.); vW = w.xyz; gl_Position = uVP * w; }`;
export const FS_DEPTH = HEAD + CLIP + `
in vec3 vW;
void main() { if (cutAway(vW)) discard; }`;

// Noise for the materials, in the part's own millimetres.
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

// The room as the shiny parts see it: the lit sweep below and behind, a darker ceiling, a dark flag
// on the side away from the softbox (so polished steel has an edge to show), and the softbox itself, a
// soft-edged rectangle that blurs and dims with the roughness of what mirrors it.
const ROOM = `
uniform vec3 uPaper, uCeil, uBoxCol;
uniform vec4 uBox; // direction to the softbox, half width (tan)
vec3 room(vec3 d) {
  vec3 c = d.y < 0. ? uPaper : mix(uPaper * .8, uCeil, smoothstep(-.05, .55, d.y));
  vec2 h = d.xz, k = uBox.xz;
  float side = dot(h, k) / max(length(h) * length(k), 1e-4);
  c *= .42 + .62 * smoothstep(-1., .9, side);
  // a black flag opposite the light, high up, and a tall strip light beside it that draws a line on the
  // edges of metal parts
  c *= 1. - .7 * smoothstep(-.35, -.75, side) * smoothstep(.05, .35, d.y);
  vec2 sd = normalize(vec2(-k.x * .5 - k.y * .87, k.x * .87 - k.y * .5) + 1e-5);
  float st = smoothstep(.975, .992, dot(normalize(h + 1e-5), -sd)) * smoothstep(-.05, .1, d.y) * smoothstep(.75, .45, d.y);
  c += uBoxCol * .55 * st;
  return c;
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

export const MATERIALS = { plain: 0, anod: 1, steel: 2, oxide: 3, blast: 4, sweep: 5, flap: 6, brass: 7, jewel: 8, rubber: 9, enamel: 10, drum: 11, plastic: 12, knit: 13, mask: 14 };
// how a finish runs: brushed along x, y or z, or turned in rings about the part's z axis
export const FINISH = { x: 0, y: 32, z: 64, turned: 96 };

export const FS_MAIN = HEAD + NOISE + ROOM + CLIP + `
in vec3 vW; in vec3 vN; in vec3 vT; in vec3 vL; in vec3 vLN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vX;
uniform vec3 uEye, uKeyDir, uKeyCol, uKeyPos, uFillDir, uFillCol, uAmbUp, uAmbDn;
uniform float uKeyFall, uKeyOn, uHatch, uShOff, uSweepSh;
uniform mat4 uSVP;
uniform sampler2DShadow uShadow;
uniform sampler2D uShadowRaw, uTop, uAtlas;
uniform vec4 uShadowP; // 1 / map size, depth range, half width of the map, tan of the softbox's half angle
uniform vec4 uAtlasP;  // columns, rows, ink strength, -
uniform vec3 uInk, uFlapInk;
uniform mat4 uTopVP;
uniform mat3 uKeyRot;  // world to the softbox's view, for the slope of a receiver in the map
uniform vec4 uTopP;    // height of the ceiling camera, its depth range, radius of the occlusion, strength
layout(location=0) out vec4 o;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
vec2 vogel(int i, int n) { float r = sqrt((float(i) + .5) / float(n)); float a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }

// The softbox's shadow: blockers first (their mean depth), then a filter whose width is the penumbra of
// a light that size at that distance.
float shadowAt(vec3 p, vec3 n, float ndl) {
  vec4 s4 = uSVP * vec4(p + n * uShOff, 1.);
  vec3 q = s4.xyz / s4.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  vec3 nl = uKeyRot * n;
  float nz = sign(nl.z) * max(abs(nl.z), .12);
  vec2 g = .5 * nl.xy / nz;
  float bias = .0005 + .001 * (1. - ndl);
  float a = ign(gl_FragCoord.xy) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float wPerUv = 2. * uShadowP.z, zw = uShadowP.y;
  float search = uShadowP.w * .18;
  float zb = 0., nb = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 off = R * vogel(i, 16) * search;
    float d = texture(uShadowRaw, q.xy + off).r, zr = q.z + dot(g, off) - bias;
    if (d < zr) { zb += zr - d; nb += 1.; }
  }
  if (nb < .5) return 1.;
  float pen = (zb / nb) * zw * uShadowP.w / wPerUv;
  pen = clamp(pen, 1.2 * uShadowP.x, search);
  float s = 0.;
  for (int i = 0; i < 28; i++) {
    vec2 off = R * vogel(i, 28) * pen;
    s += texture(uShadow, vec3(q.xy + off, q.z + dot(g, off) - bias));
  }
  return s / 28.;
}

// Light from the room, taken away by what stands close above (the ceiling camera's height map).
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
    float dh = h - p.y - R * .02;
    s += clamp(dh / (length(sp - p.xz) + R * .25), 0., 1.) * clamp(1.5 - dh / (R * 5.), 0., 1.);   // far above: no shade
  }
  return 1. - uTopP.w * s / 12.;
}

// A character from the atlas: cell k, at (u, v) inside it (v up). Ink 1, ground 0.
float glyph(float k, vec2 uv) {
  float cols = uAtlasP.x, rows = uAtlasP.y;
  if (k < 0. || uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.;
  k = floor(k + .5);                       // an index that arrives as 15.9999 must not read cell 15
  vec2 cell = vec2(k - cols * floor((k + .5) / cols), floor((k + .5) / cols));
  vec2 t = (cell + vec2(uv.x, 1. - uv.y)) / vec2(cols, rows);
  return texture(uAtlas, t).r;
}

// The finish of a machined surface: fine streaks along the tool's path (brushed along an axis, or
// turned: rings on the faces of a wheel, lines along its rim). Returns a value round 0.
float finish(int mode, vec3 L, vec3 LN, float seed) {
  float s;
  if (mode == 3) {
    float r = length(L.xy);
    if (abs(LN.z) > .7) s = vnoise(vec3(r * 9., seed, 0.)) * .65 + vnoise(vec3(r * 31., seed * 3., 1.)) * .35;
    else { float a = atan(L.y, L.x) * max(r, 1.); s = vnoise(vec3(a * 6., L.z * .4, seed)) * .6 + vnoise(vec3(a * 23., L.z, seed)) * .4; }
  } else {
    vec3 p = L + seed * 7.3;
    vec3 q = mode == 0 ? vec3(p.x * .05, p.y * 14., p.z * 14.) : mode == 1 ? vec3(p.x * 14., p.y * .05, p.z * 14.) : vec3(p.x * 14., p.y * 14., p.z * .05);
    s = vnoise(q) * .6 + vnoise(q * 3.3 + 5.1) * .4;
  }
  return s - .5;
}

void main() {
  if (cutAway(vW)) discard;
  int flags = int(vMat.w + .5);
  int kk = int(vMat.y + .5), mat = kk & 31, mode = kk >> 5;
  vec3 alb = vCol.rgb * vTint.rgb;
  float ao = vCol.a, rough = vMat.x, metal = 0., diffK = 1.;
  vec3 N = normalize(vN);
  vec3 P = vW;
  bool cap = false;
  if (!gl_FrontFacing) {
    N = -N;
    // the cut face: where the view ray leaves the region the planes took away
    if (uClipOn > .5 && uClipN > 0) {
      vec3 d = vW - uEye; float best = -1.; vec3 cn = N;
      for (int i = 0; i < 3; i++) {
        if (i >= uClipN) break;
        float den = dot(uClip[i].xyz, d);
        if (abs(den) < 1e-7) continue;
        float t = (uClip[i].w - dot(uClip[i].xyz, uEye)) / den;
        if (t <= 0. || t > 1.0001) continue;
        vec3 q = uEye + d * t;
        bool inside = true;
        for (int j = 0; j < 3; j++) if (j < uClipN && j != i && dot(uClip[j].xyz, q) < uClip[j].w - .01) inside = false;
        if (inside && t > best) { best = t; cn = uClip[i].xyz; }
      }
      if (best > 0.) { cap = true; P = uEye + d * best; N = normalize(cn); }
    }
  }
  vec3 V = normalize(uEye - P);
  float seed = vX.x;
  if (cap) {
    // a cut face: the part's colour lightened like bare metal, hatched at 45° in its own colour
    vec3 cu = normalize(cross(N, abs(N.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), cv = cross(N, cu);
    float s = dot(P, cu + cv) * .7071 / uHatch;
    float dl = abs(fract(s + .5) - .5), w = fwidth(s);
    float line = 1. - smoothstep(.1, .1 + w * 1.2 + .02, dl);
    alb = mix(mix(alb, vec3(.92, .93, .95), .42), alb * .62, line);
    rough = .55; metal = 0.; diffK = 1.;
    ao = 1.;
  } else if (mat == 1) {        // anodised aluminium: the dye over a bright metal
    float d = finish(mode, vL, vLN, seed);
    alb *= 1. + d * .1;
    rough = clamp(rough + d * .12, .05, 1.);
    metal = .78; diffK = .5;
  } else if (mat == 2) { // polished steel
    float d = finish(mode, vL, vLN, seed);
    alb = vec3(.62, .63, .65) * (1. + d * .06) * vCol.rgb;
    rough = clamp(rough + d * .05, .03, 1.);
    metal = 1.; diffK = 0.;
  } else if (mat == 3) { // blackened steel
    float d = finish(mode, vL, vLN, seed);
    alb = vec3(.05, .052, .056) * (1. + d * .3);
    rough = clamp(rough + d * .1, .1, 1.);
    metal = .5; diffK = .6;
  } else if (mat == 4) { // bead-blasted aluminium
    alb *= .96 + .05 * vnoise(vL * 3.1 + seed) + .03 * (vnoise(vL * 19.) - .5);
    metal = .35; diffK = .8;
  } else if (mat == 5) { // the sweep
    alb *= .985 + .025 * fbm3(vW * .004) + .012 * (vnoise(vW * .35) - .5);
  } else if (mat == 6) { // a printed flap: the face shows the top half of one character, the back the lower half of another
    bool front = vLN.z > 0.;
    float k = front ? vX.y : vX.z;
    vec2 uv = front ? vec2(vL.x + .5, .5 + vL.y) : vec2(vL.x + .5, .5 - vL.y);
    float g = glyph(k, uv) * smoothstep(.0, .02, abs(vLN.z) - .5);
    alb = mix(alb, uFlapInk, g * uAtlasP.z);
    rough = mix(rough, .45, g);
  } else if (mat == 11) { // a printed drum: ten figures round its x axis, blurred along the turn it makes while the shutter is open
    // figure k stands at -k tenths of a turn about x, so turning the drum by +a tenth brings the next up
    float f0 = -atan(vL.y, vL.z) / 6.2831853 * 10., bl = vX.y, g = 0.;
    if (abs(vLN.x) < .5) {
      for (int i = 0; i < 8; i++) {
        float f = f0 + bl * (float(i) / 7. - .5), k = floor(f + .5);
        g += glyph(mod(k, 10.), vec2(vL.x + .5, (.5 - (f - k)) * 1.12 - .06));
      }
      g /= 8.;
    }
    alb = mix(alb, uInk, g * uAtlasP.z);
    rough = mix(rough, .5, g);
  } else if (mat == 7) { // brass
    float d = finish(mode, vL, vLN, seed);
    alb = vec3(.86, .62, .26) * (1. + d * .12) * vCol.rgb;
    rough = clamp(rough + d * .1, .08, 1.);
    metal = 1.; diffK = 0.;
  } else if (mat == 8) { // ruby
    metal = 0.; diffK = .85;
  } else if (mat == 9) { // rubber
    alb *= .95 + .1 * vnoise(vL * 6.);
  } else if (mat == 10) { // enamel
    alb *= .99 + .015 * vnoise(vL * 2.);
  } else if (mat == 12) { // moulded plastic: a fine, even grain from the mould and a soft sheen
    alb *= .985 + .03 * (vnoise(vL * 2.3 + seed) - .5);
    rough = clamp(rough + .08 * (vnoise(vL * 7.5 + seed * 3.) - .5), .18, 1.);
  } else if (mat == 13) { // a knitted cover: columns of V-shaped stitches in a heathered yarn, fuzzy at grazing angles
    vec2 q = (abs(vLN.y) > .6 ? vL.xz : abs(vLN.x) > .6 ? vL.zy : vL.xy) / vec2(1.6, 1.2);
    vec2 cell = floor(q), f = fract(q);
    float cx = abs(f.x - .5);                                   // 0 on a column's centre line, .5 at its edges
    float loop = .5 + .5 * cos(6.2832 * (f.y + cx * 1.25));    // the loops stack up the column as chevrons
    float gap = smoothstep(0., .17, cx) * smoothstep(.5, .36, cx);
    float heather = fract(sin(dot(cell, vec2(12.9898, 78.233)) + seed * 7.) * 43758.5453);
    alb *= .6 + .42 * loop * gap + .12 * (heather - .5) + .05 * (vnoise(vL * 3. + seed) - .5);
    rough = .96;
  } else if (mat == 14) { // a solder mask over a board: a thin satin coat
    alb *= .97 + .04 * vnoise(vL * 1.7 + seed);
    rough = clamp(rough, .3, .6);
  }
  if ((flags & 2) != 0) { o = vec4(alb, 1.); return; }
  float aniso = mat == 1 ? .55 : mat == 2 ? 1. : mat == 7 ? .8 : mat == 3 ? .35 : 0.;
  float ndl = dot(N, normalize(uKeyDir));
  float sh = uKeyOn > 0. ? shadowAt(P, N, max(ndl, 0.)) : 0.;
  if (mat == 5) sh = mix(1., sh, uSweepSh);
  float occ = ao * ((flags & 4) != 0 ? 1. : topAO(P, N));
  vec3 dk = P - uKeyPos;
  float fall = uKeyFall / dot(dk, dk);
  vec3 key = uKeyCol * fall;
  vec3 diff = key * max(ndl, 0.) * sh;
  diff += (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uFillCol * max(dot(N, normalize(uFillDir)), 0.)) * occ;
  vec3 col = diff * alb * diffK;
  float ndv = max(dot(N, V), 0.);
  // reflections: the room and the softbox, with Fresnel; metals tint them with their colour
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 Fr = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - ndv, 5.);
  vec3 Rv = reflect(-V, N);
  float specOcc = mix(occ, 1., .3) * clamp(Rv.y * 2. + 1., .3, 1.);
  vec3 env = room(Rv) * mix(1., .5, rough) * specOcc;
  env += uBoxCol * fall * softbox(Rv, rough) * mix(.25, 1., sh);
  col += env * Fr * (1. - rough * .5);
  // the streak of light across the tool marks (Kajiya-Kay): a radial line on a turned face
  if (aniso > 0. && !cap && ndl > 0.) {
    vec3 Tw = vT - N * dot(N, vT);
    Tw = normalize(Tw + 1e-5);
    vec3 H = normalize(normalize(uKeyDir) + V);
    float th = dot(Tw, H), sn = sqrt(max(0., 1. - th * th));
    float p = mix(260., 40., rough);
    col += key * sh * aniso * pow(sn, p) * Fr * smoothstep(0., .25, ndl) * 2.2;
  }
  // a ruby's glow from within; the sheen of a knit at grazing angles
  if (mat == 8) col += alb * .25 * (uAmbUp + key * .2);
  if (mat == 13) col += alb * pow(1. - ndv, 3.) * .35 * (uAmbUp + key * max(ndl, 0.) * sh * .3);
  o = vec4(col, 1.);
}`;

// One triangle over the whole frame.
export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

// Depth of field at half size: colour and the circle of confusion (signed: + behind the focus), then a
// gather over a golden-angle disc.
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
// that keeps the dyes, the grade, a vignette and dither.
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
  c += (ign(gl_FragCoord.xy) - .5) / 255. * uFade;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
