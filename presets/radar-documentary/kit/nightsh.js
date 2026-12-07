// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// Shaders of the night station (night.js): the lit world (lamps with cones, the lightning as a
// shadowing light, wet ground that mirrors lamps as streaks), the storm sky, light shafts in the
// rain, the rain itself, the bolt and the lamp flares. Light is linear; post is in gl.js.
import { HEAD } from './gl.js';

export const MAXL = 16;

// Vertex layout of geo.js: pos, normal, colour+ao, material (rough, metal, emit, flags).
const VS_IN = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
uniform mat4 uVP, uModel;
`;

export const VS_MAIN = HEAD + VS_IN + `
uniform mat4 uSVP;
out vec3 vW; out vec3 vN; out vec4 vCol; out vec4 vMat; out vec4 vSh;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vW = w.xyz; vN = normalize(mat3(uModel) * aNor);
  vCol = aCol; vMat = aMat; vSh = uSVP * w;
  gl_Position = uVP * w;
}`;
export const VS_DEPTH = HEAD + VS_IN + `
void main() { gl_Position = uVP * (uModel * vec4(aPos, 1.)); }`;
export const FS_DEPTH = HEAD + `void main() {}`;

// The storm sky as a function of direction from the eye: a blue-black gradient, a town's glow on
// one horizon, a cloud deck lit from below by the station's lamps and from inside by lightning,
// stars in its gaps and grey rain curtains under it far off.
const SKY = `
uniform vec3 uEye, uZen, uHor, uTown, uGlowCol, uFlashCol, uBolt;
uniform vec2 uGlowAt, uWind;
uniform float uTime, uGlowR, uTownAz, uCloudBase, uCover, uStars, uFlash, uCurtain;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; mat2 R = mat2(.8, .6, -.6, .8); for (int i = 0; i < 5; i++) { s += a * vn(p); p = R * p * 2.03 + 11.7; a *= .5; } return s / .97; }
vec3 skyBase(vec3 d) {
  float y = d.y;
  vec3 c = y > 0. ? mix(uHor, uZen, 1. - exp(-y * 7.)) : uHor * mix(1., .55, clamp(-y * 8., 0., 1.));
  vec2 tz = vec2(sin(uTownAz), cos(uTownAz));
  float az = max(dot(normalize(d.xz + 1e-5), tz), 0.);
  c += uTown * pow(az, 3.) * exp(-max(y, 0.) * 14.);
  return c;
}
vec3 sky(vec3 d, float px) {
  vec3 c = skyBase(d);
  if (d.y > -.01) {
    float y = max(d.y, .004);
    // stars, only where the deck opens
    vec3 st = vec3(0.);
    if (uStars > 0.) {
      vec2 q = d.xz / (y + .35) * 260.;
      vec2 cell = floor(q), f = fract(q) - .5;
      float r = h21(cell);
      if (r > .93) {
        vec2 o = vec2(h21(cell + 7.1), h21(cell + 3.3)) - .5;
        float b = smoothstep(.16, .03, length(f - o * .6)) * (r > .992 ? 2.6 : .7) * (.5 + .5 * h21(cell + 1.7));
        st = vec3(.85, .9, 1.) * b * uStars * smoothstep(.02, .3, d.y);
      }
    }
    // the deck: where the ray meets the cloud base, warped noise drifting with the wind
    float t = (uCloudBase - uEye.y) / y;
    vec2 q = uEye.xz + d.xz * t;
    vec2 p = q / 1300. + uWind * uTime;
    float w = fbm(p * .6 + 3.1);
    float den = fbm(p * 1.1 + vec2(w * 1.6, -w * 1.2));
    float cov = smoothstep(1. - uCover - .1, 1. - uCover + .32, den);
    float lump = fbm(p * 3.7 - w * 2.);
    float relief = .2 + 2.2 * lump * lump;
    // light on the underside: the station's lamps, a town far off, the lightning inside
    float far = 1. - exp(-t / 14000.);
    vec3 lit = vec3(.016, .021, .033) * relief;
    lit += uGlowCol * exp(-length(q - uGlowAt) / uGlowR) * relief;
    vec2 tz = vec2(sin(uTownAz), cos(uTownAz));
    lit += uTown * .55 * pow(max(dot(normalize(d.xz + 1e-5), tz), 0.), 3.) * far;
    float fl = uFlash * (exp(-length(q - uBolt.xz) / 1500.) + .07) * (.3 + 1.2 * lump);
    lit += uFlashCol * fl;
    // a silver edge where the deck thins, then haze towards the horizon
    float edge = smoothstep(.15, .5, cov) * (1. - smoothstep(.5, .95, cov));
    lit += vec3(.02, .026, .04) * edge * (.4 + uFlash * 6.);
    vec3 cloud = mix(lit, skyBase(d) * 1.15 + uFlashCol * uFlash * .08, far * .75);
    c = mix(c + st * (1. - cov), cloud, cov * (1. - far * .35));
    // rain curtains hanging under the deck far off
    if (uCurtain > 0.) {
      float az2 = atan(d.x, d.z);
      float cur = fbm(vec2(az2 * 18., d.y * 2. + uTime * .05)) * fbm(vec2(az2 * 4.5 + 2., 1.7));
      float band = smoothstep(.16, .02, d.y) * smoothstep(-.01, .02, d.y);
      c += (vec3(.012, .015, .022) + uFlashCol * uFlash * .25 * exp(-length(q - uBolt.xz) / 4000.)) * smoothstep(.3, .6, cur) * band * uCurtain;
    }
  }
  return c;
}
`;

export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

export const FS_SKY = HEAD + SKY + `
in vec2 vUv; uniform mat4 uInvVP; uniform vec2 uRes; out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  o = vec4(sky(d, 1. / uRes.y), 1.);
}`;

// Lamps: a = (pos, range), b = (colour × power, glare), c = (spot axis, cos inner), d = (cos outer, -, -, -).
const LAMPS = `
uniform vec4 uL[${MAXL * 4}];
uniform int uNL;
float spotOf(int i, vec3 toP) {
  vec4 c = uL[i * 4 + 2], d = uL[i * 4 + 3];
  if (dot(c.xyz, c.xyz) < .5) return 1.;
  return smoothstep(d.x, c.w, dot(normalize(toP), c.xyz));
}
`;

export const FS_MAIN = HEAD + `precision highp sampler2DShadow;\n` + SKY + LAMPS + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec4 vSh;
uniform vec3 uFlashDir, uAmbUp, uAmbDn, uRight, uUp, uFogCol;
uniform float uShadowTex, uFogDen, uFogH, uPower, uFlashOn, uHalo, uWetK;
uniform sampler2DShadow uShadow;
layout(location=0) out vec4 o;
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shadowAt(float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float bias = .0007 + .002 * (1. - ndl), s = 0., r = 2.2 / uShadowTex;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 12; i++) s += texture(uShadow, vec3(q.xy + R * PD[i] * r, q.z - bias));
  return s / 12.;
}
// the glow of every lamp in the wet air between the eye and this point (point-light single scattering)
vec3 halos(vec3 dir, float tmax) {
  vec3 s = vec3(0.);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 4], b = uL[i * 4 + 1];
    vec3 C = a.xyz - uEye; float t0 = dot(C, dir); float h = max(length(C - dir * t0), .25);
    float k = (atan((tmax - t0) / h) - atan(-t0 / h)) / h * exp(-h / 7.);
    s += b.rgb * b.w * k;
  }
  return s * uHalo;
}
void main() {
  int flags = int(vMat.w + .5);
  vec3 alb = vCol.rgb; float ao = vCol.a;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 dv = vW - uEye; float dist = length(dv); vec3 dir = dv / dist, V = -dir;
  float rough = vMat.x, metal = vMat.y, e = vMat.z;
  if ((flags & 4) != 0) { o = vec4(alb * (1. + e), 1.); return; }
  float ndl = dot(N, uFlashDir);
  float sh = uFlashOn > 0. ? shadowAt(max(ndl, 0.)) : 0.;
  vec3 dif = vec3(0.), spe = vec3(0.);
  float sp = mix(400., 8., rough);
  // the lightning: a cold light from one side of the sky, with its shadows
  dif += uFlashCol * uFlash * max(ndl, 0.) * sh;
  spe += uFlashCol * uFlash * sh * pow(max(dot(N, normalize(uFlashDir + V)), 0.), sp) * (1. - rough) * 2.;
  // the night sky above and the dark ground below; a flash lights the whole deck overhead
  dif += (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uFlashCol * uFlash * .22 * clamp(N.y * .6 + .5, 0., 1.)) * ao;
  // lamps and floodlights
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 4], b = uL[i * 4 + 1];
    vec3 L = a.xyz - vW; float d = length(L); L /= d;
    float win = clamp(1. - pow(d / a.w, 4.), 0., 1.);
    float att = win * win / (1. + d * d) * spotOf(i, -L);
    float nl = dot(N, L);
    float wrap = (flags & 16) != 0 ? max(nl * .6 + .4, 0.) : max(nl, 0.);
    dif += b.rgb * att * wrap;
    spe += b.rgb * att * pow(max(dot(N, normalize(L + V)), 0.), sp) * (1. - rough) * 1.5 * step(0., nl);
  }
  vec3 col = dif * alb * (1. - metal * .6) + spe * mix(vec3(.6), alb, metal);
  if (rough < .7 && (flags & 8) == 0) {
    vec3 R = reflect(dir, N);
    float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    col += sky(normalize(vec3(R.x, max(R.y, .01), R.z)), .001) * fr * (1. - rough) * mix(1., 2., metal);
  }
  if ((flags & 1) != 0) col += alb * e * uPower; else col += alb * e;
  // rain on flat ground: a mirror where it pools, the lamps drawn out into streaks
  if ((flags & 8) != 0) {
    vec2 g = vW.xz;
    float pool = smoothstep(.42, .72, fbm(g * .09 + 3.)) * .85 + .15;
    float wet = pool * uWetK * ((flags & 16) != 0 ? .3 : 1.);
    float fres = .03 + .97 * pow(1. - max(V.y, 0.), 5.);
    vec3 R = reflect(dir, vec3(0., 1., 0.));
    vec3 refl = sky(normalize(vec3(R.x, max(R.y, .002), R.z)), .001) * .9;
    for (int i = 0; i < ${MAXL}; i++) {
      if (i >= uNL) break;
      vec4 a = uL[i * 4], b = uL[i * 4 + 1];
      if (b.w <= 0.) continue;
      vec3 Lm = vec3(a.x, 2. * vW.y - a.y, a.z);
      vec3 to = normalize(Lm - uEye);
      vec3 df = dir - to;
      float dx = dot(df, uRight), dy = dot(df, uUp);
      float sx = .0025 + .006 * pool, sy = .02 + .06 * (1. - pool * .6);
      float ripple = .75 + .25 * sin(vW.x * 7. + vW.z * 5. + uTime * 9.) * sin(vW.z * 6. - uTime * 7.);
      refl += b.rgb * b.w * exp(-dx * dx / (sx * sx) - dy * dy / (sy * sy)) * ripple * .06;
    }
    col = mix(col, col * .55, wet) + refl * fres * wet * 1.6;
  }
  // air: fog towards the horizon colour, the lightning brightening the rain, lamp halos
  float hgt = max(vW.y, 0.);
  float f = 1. - exp(-uFogDen * dist * exp(-hgt * uFogH));
  vec3 fc = uFogCol + uFlashCol * uFlash * .05;
  col = mix(col, fc, clamp(f, 0., 1.));
  col += halos(dir, dist);
  o = vec4(col, 1.);
}`;

// Sky behind everything, plus the halos of the lamps along the whole ray.
export const FS_SKYPASS = HEAD + SKY + LAMPS + `
in vec2 vUv; uniform mat4 uInvVP; uniform vec2 uRes; uniform float uHalo; out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  vec3 c = sky(d, 1. / uRes.y);
  vec3 s = vec3(0.);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 la = uL[i * 4], lb = uL[i * 4 + 1];
    vec3 C = la.xyz - uEye; float t0 = dot(C, d); float h = max(length(C - d * t0), .25);
    s += lb.rgb * lb.w * (1.5708 - atan(-t0 / h)) / h * exp(-h / 7.);
  }
  o = vec4(c + s * uHalo, 1.);
}`;

// Light shafts: a cone mesh per floodlight; its front faces march the ray through the cone and add
// the light the rain scatters towards the eye (more when looking into the lamp).
export const VS_BEAM = HEAD + `
layout(location=0) in vec3 aPos;
uniform mat4 uVP, uModel;
out vec3 vW;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; gl_Position = uVP * w; }`;
export const FS_BEAM = HEAD + `
in vec3 vW;
uniform vec3 uEye, uApex, uAxis, uCol;
uniform float uCos, uLen, uTime, uK, uFlash;
out vec4 o;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 D = normalize(vW - uEye), CO = uEye - uApex;
  float du = dot(D, uAxis), cu = dot(CO, uAxis), c2 = uCos * uCos;
  float A = du * du - c2, B = 2. * (du * cu - c2 * dot(D, CO)), C = cu * cu - c2 * dot(CO, CO);
  float disc = B * B - 4. * A * C;
  if (disc < 0.) discard;
  float sq = sqrt(disc);
  float t0 = (-B - sq) / (2. * A), t1 = (-B + sq) / (2. * A);
  if (t0 > t1) { float x = t0; t0 = t1; t1 = x; }
  // keep the forward nappe and the beam's length
  float tf = length(vW - uEye);
  t0 = max(t0, 0.); t1 = min(t1, tf + uLen * 2.);
  if (t1 <= t0) discard;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float s = 0., dt = (t1 - t0) / 10.;
  for (int i = 0; i < 10; i++) {
    vec3 X = uEye + D * (t0 + (float(i) + j) * dt);
    vec3 r = X - uApex; float along = dot(r, uAxis), d = length(r);
    if (along <= 0. || along > uLen) continue;
    float edge = smoothstep(uCos, mix(uCos, 1., .55), along / d);
    float g = .55, ph = (1. - g * g) / pow(1. + g * g - 2. * g * dot(D, -r / d), 1.5);
    float rain = .6 + .8 * vn(vec2(X.x * 1.3 + X.z * .7, X.y * .25 + uTime * 3.)) * vn(vec2(X.z * .9, X.y * .08 + uTime * 1.2));
    s += edge * ph * rain / (1. + d * d * .02) * smoothstep(uLen, uLen * .7, along);
  }
  o = vec4(uCol * s * dt * uK, 1.);
}`;

// Rain: thin streaks spread through the view (more far off), lit by the lamps they pass and by the
// lightning; a streak is brightest when a lamp shines towards the eye through it.
export const VS_RAIN = HEAD + LAMPS + `
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aSeed;
uniform mat4 uVP;
uniform vec3 uEye, uFwd, uRight, uUp, uFlashCol, uFall;
uniform float uTime, uLen, uWidth, uTan, uAspect, uZ0, uZ1, uFlash, uAmount;
out vec3 vC; out float vX;
void main() {
  float z = uZ0 * pow(uZ1 / uZ0, aSeed.x);
  float span = 1. + 2. * uLen / z;
  float sx = (aSeed.y * 2. - 1.) * uTan * uAspect * 1.15, sy = (aSeed.z * 2. - 1.) * uTan * 1.15;
  // fall through a slab of the view, wrapping: the drop's own phase keeps it from lining up
  float H = 2.4 * uTan * z;
  float fall = mod(aSeed.w * H + uTime * length(uFall), H) - H * .5;
  vec3 base = uEye + uFwd * z + uRight * sx * z + uUp * sy * z;
  vec3 fd = normalize(uFall);
  vec3 P = base - fd * fall;
  vec3 head = P, tail = P - fd * uLen;
  vec3 X = mix(head, tail, aCorner.y);
  // light at the drop
  vec3 c = vec3(.004, .005, .008) + uFlashCol * uFlash * .05;
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec4 a = uL[i * 4], b = uL[i * 4 + 1];
    vec3 L = a.xyz - X; float d = length(L);
    float win = clamp(1. - pow(d / a.w, 4.), 0., 1.);
    float ph = .25 + 2.2 * pow(max(dot(normalize(uEye - X), -L / d), 0.), 6.);
    c += b.rgb * win * win / (1. + d * d) * spotOf(i, -L) * ph * .5;
  }
  vC = c * uAmount * clamp(z / 6., .2, 1.) * (.6 + .4 * fract(aSeed.w * 7.31));
  vX = aCorner.x;
  vec4 clip = uVP * vec4(X, 1.);
  // a screen-space width of about a pixel or two
  vec4 ch = uVP * vec4(head, 1.), ct = uVP * vec4(tail, 1.);
  vec2 sd = normalize(ch.xy / ch.w - ct.xy / ct.w + 1e-6);
  vec2 nrm = vec2(-sd.y, sd.x);
  clip.xy += nrm * aCorner.x * uWidth * clip.w;
  gl_Position = clip;
}`;
export const FS_RAIN = HEAD + `
in vec3 vC; in float vX; out vec4 o;
void main() { o = vec4(vC * (1. - vX * vX), 1.); }`;

// The bolt and anything else drawn as glowing ribbons: (pos, width) per vertex, (colour) per vertex.
export const VS_RIBBON = HEAD + `
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aC;
uniform mat4 uVP;
out vec4 vC;
void main() { vC = aC; gl_Position = uVP * vec4(aP.xyz, 1.); }`;
export const FS_RIBBON = HEAD + `
in vec4 vC; out vec4 o;
void main() { float x = vC.a; o = vec4(vC.rgb * exp(-x * x * 5.), 1.); }`;

// Flares: soft discs that face the camera, a hot core in a wide halo.
export const VS_SPRITE = HEAD + `
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aC;
uniform mat4 uVP; uniform vec3 uRight, uUp, uEye;
out vec2 vQ; out vec3 vC;
void main() {
  int k = gl_VertexID % 6;
  vec2 q = k == 0 ? vec2(-1, -1) : k == 1 ? vec2(1, -1) : k == 2 ? vec2(1, 1) : k == 3 ? vec2(-1, -1) : k == 4 ? vec2(1, 1) : vec2(-1, 1);
  vQ = q; vC = aC.rgb * aC.a;
  // pulled towards the eye by its own size, so the ground and the housing do not cut the flare
  vec3 c = aP.xyz + normalize(uEye - aP.xyz) * min(aP.w * 1.2, length(uEye - aP.xyz) * .5);
  gl_Position = uVP * vec4(c + (uRight * q.x + uUp * q.y) * aP.w, 1.);
}`;
export const FS_SPRITE = HEAD + `
in vec2 vQ; in vec3 vC; out vec4 o;
void main() { float r = length(vQ); if (r > 1.) discard; o = vec4(vC * (exp(-r * r * 60.) * 1.6 + exp(-r * r * 9.) * .25 + exp(-r * 3.5) * .05) , 1.); }`;
