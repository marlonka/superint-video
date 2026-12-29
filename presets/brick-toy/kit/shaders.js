// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The shaders of the brick renderer: glossy plastic (colour under a clear coat that mirrors the sky and
// the sun), the sky, glows and the post chain (bloom, tone, grade). Light is linear; the picture is graded
// and dithered once at the end. From this project's lowpoly-island shaders, without the sea and the night.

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
  else if (mode == 4) {
    // a brick dropped onto its studs: it appears a little above, falls faster and faster, lands with a
    // short hop (the click), and never sinks into the brick below
    float u = clamp((uTime - g.w) / .34, 0., 1.);
    p = a + d * mix(.55, 1., smoothstep(0., .3, u));
    p.y += (1. - u * u) * uRise;
    float b = uTime - g.w - .34;
    if (b > 0. && b < .2) p.y += .07 * uRise * sin(b / .2 * 3.14159);
  }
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

// The sky as a function of direction: gradient, sun and halo. The sky pass, the haze and the reflections
// in the plastic all read it, so the world always sits in its own sky.
const SKY = `
uniform vec3 uZen, uHor, uLow, uSunDir, uSunGlow, uSunDisk;
uniform float uSunSize;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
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
  return c;
}
`;

export const FS_MAIN = HEAD + SKY + `
in vec3 vW; in vec3 vN; in vec4 vCol; in vec4 vMat; in vec4 vTint; in vec4 vSh;
uniform vec3 uEye, uSunCol, uAmbUp, uAmbDn, uFill, uLampCol;
uniform vec3 uGround;
uniform vec4 uWin;
uniform float uLamps, uSunOn, uShadowTex, uFogDen, uFogH, uFogTop, uGroundY, uGloss;
uniform vec4 uL[${MAXL * 2}];
uniform int uNL;
uniform sampler2DShadow uShadow;
layout(location=0) out vec4 o;
const vec2 PD[16] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598), vec2(.15,.25), vec2(-.45,.1), vec2(.3,-.2), vec2(-.1,-.25));
float shadowAt(vec3 n, float ndl) {
  vec3 q = vSh.xyz / vSh.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float bias = .0006 + .0016 * (1. - ndl);
  float s = 0., r = 1.7 / uShadowTex;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 16; i++) s += texture(uShadow, vec3(q.xy + R * PD[i] * r, q.z - bias));
  return s / 16.;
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
  // Along the table the studio light rolls off toward the sweep. Keep ink
  // contrast in the top faces instead of clipping the plastic to white.
  if (vMat.x > .5) {
    vec2 delta = vW.xz / vec2(24., 20.);
    col *= mix(vec3(1.), vec3(.51, .63, .78), smoothstep(.16, 2.6, dot(delta, delta)));
  }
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
  // the clear coat of the plastic: the sky (and the table below the horizon) mirrored with Fresnel, and a
  // sharp highlight of the sun; vMat.x is the roughness (0.18 for glossy bricks, 0.6 for the table)
  float rough = vMat.x;
  if (rough < .9) {
    float ndv = max(dot(N, V), 0.);
    float fr = .045 + .955 * pow(1. - ndv, 5.);
    vec3 R = reflect(-V, N);
    vec3 env = R.y > 0. ? skyBase(R) : mix(uGround * (uAmbUp * .6 + uSunCol * .25), skyBase(vec3(R.x, 0., R.z)), exp(R.y * 9.));
    // the big soft window behind the build that the plastic mirrors (never seen directly)
    vec3 wd = normalize(uWin.xyz);
    vec3 wx = normalize(cross(vec3(0., 1., 0.), wd)), wy = cross(wd, wx);
    float wu = dot(R, wx), wv = dot(R, wy), wf = dot(R, wd);
    if (wf > 0.) {
      // A three-pane studio softbox. A frosted tabletop reflects a broad wash,
      // polished ABS resolves the dividers and a cool strip along each chamfer.
      float blur = .016 + rough * rough * .44;
      float pane = (1. - smoothstep(.52 - blur, .52 + blur, abs(wu)))
                 * (1. - smoothstep(.22 - blur, .22 + blur, abs(wv)));
      float bars = smoothstep(0., blur + .012, abs(abs(wu) - .17));
      env += vec3(1., .96, .88) * uWin.w * pane * mix(.2, 1., bars);
    }
    float rim = (1. - smoothstep(.025, .14, abs(wv - .32))) * smoothstep(.4, .85, abs(wu));
    env += vec3(.54, .79, 1.) * uWin.w * rim * max(0., 1. - 1.9 * rough);
    float occl = mix(1., ao, .7) * mix(.35, 1., sh * .5 + .5 * clamp(R.y * 3. + .5, 0., 1.));
    col += env * fr * (1. - rough) * uGloss * occl;
    vec3 H = normalize(uSunDir + V);
    float fh = .06 + .94 * pow(1. - max(dot(V, H), 0.), 5.);
    float sp = pow(max(dot(N, H), 0.), mix(420., 30., rough)) * mix(10., .4, rough);
    col += uSunCol * sp * sh * fh * uGloss;
  }
  // emission: lamps glow by night, other emitters always
  float e = vMat.z;
  if ((flags & 1) != 0) col += uLampCol * e * uLamps;
  else col += alb * e;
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
// Macro product-photography AgX + PBR Neutral blend: creamy ABS specular highlights, deep clean shadows.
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
  vec2 ca = centered * dot(centered, centered) * 1.4 / uRes;
  vec3 base = vec3(texture(uSrc, vUv + ca).r, texture(uSrc, vUv).g, texture(uSrc, vUv - ca).b);
  vec3 c = base + texture(uBloom, vUv).rgb * uBloomK * 1.3 * vec3(1.06, .99, .92);
  c *= uExp;
  float linL = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.95, .97, 1.05), vec3(1.04, 1.01, .96), smoothstep(.15, 1.1, linL));
  vec3 linMapped = pow(max(neutral(c), 0.), vec3(1. / 2.2));
  c = mix(linMapped, agx(c), .50);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat * 1.05);
  c = (c - .5) * (uContrast * 1.04) + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = centered * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - (uVig * 1.15) * smoothstep(.32, 1.25, length(q) / max(1., uRes.x / uRes.y) * 1.25);
  c *= uFade;
  c += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 13.7) - 1.) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
