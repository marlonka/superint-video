// The shaders of the stage: a dark studio lit by strip lights, metal and lacquer that reflect them,
// glass that bends what lies behind it, a black floor that mirrors it all, and the camera's own
// depth of field, bloom and grade. Light is linear; the picture is graded and dithered once at the end.

export const MAXS = 12; // strip lights
export const MAXC = 8;  // things that throw a shadow (and, if glass, a caustic) onto the floor

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

// The studio as every surface sees it: a near-black room (the backdrop: a cove that is a little
// lighter behind the product, a halo where a backlight hits it) and the strip lights, each a narrow
// soft-edged band of directions. A rough surface sees each strip wider and dimmer.
const ENV = `
uniform vec4 uS[${MAXS * 3}];
uniform int uNS;
uniform vec3 uBgTop, uBgMid, uBgLow, uHaloCol;
uniform vec4 uHalo;
float band(float x, float h, float s) { return 1. - smoothstep(h - s, h + s, abs(x)); }
vec3 strip(int i, vec3 d, float rough) {
  vec4 a = uS[i * 3], b = uS[i * 3 + 1], k = uS[i * 3 + 2];
  float f = dot(d, a.xyz);
  if (f <= 0.) return vec3(0.);
  vec3 s = cross(a.xyz, b.xyz);
  float u = atan(dot(d, b.xyz), f), v = asin(clamp(dot(d, s), -1., 1.));
  float soft = k.w + rough * .5;
  float m = band(v, a.w, soft * .5 + .003) * band(u, b.w, soft + .03);
  return k.rgb * m * (a.w / (a.w + rough * .35));
}
vec3 backdrop(vec3 d) {
  vec3 c = mix(uBgMid, uBgTop, smoothstep(0., .75, d.y));
  c = mix(c, uBgLow, smoothstep(.02, -.3, d.y));
  c += uHaloCol * pow(max(dot(d, uHalo.xyz), 0.), uHalo.w);
  return c;
}
vec3 env(vec3 d, float rough) {
  vec3 c = backdrop(d);
  for (int i = 0; i < ${MAXS}; i++) { if (i >= uNS) break; c += strip(i, d, rough); }
  return c;
}
vec3 irradiance(vec3 n) {
  vec3 c = backdrop(n) * 2. + vec3(.004);
  for (int i = 0; i < ${MAXS}; i++) {
    if (i >= uNS) break;
    vec4 a = uS[i * 3], b = uS[i * 3 + 1], k = uS[i * 3 + 2];
    c += k.rgb * (a.w * b.w * 1.3) * max(dot(n, a.xyz) * .85 + .15, 0.);
  }
  return c;
}
float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
`;

// Meshes: position, normal, colour+ao, material. The mirror pass draws the same mesh flipped under
// the floor and shades it as the floor sees it.
export const VS_MESH = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat;
uniform mat4 uVP, uModel;
uniform float uMirror, uFloorY;
uniform vec2 uStretch; // parts above y = x move up by y (columns grow without stretching their rounds)
out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vCol; out vec4 vMat;
void main() {
  vec3 q = aPos; if (q.y > uStretch.x) q.y += uStretch.y;
  vec4 w = uModel * vec4(q, 1.);
  vW = w.xyz; vN = normalize(mat3(uModel) * aNor); vL = aPos; vCol = aCol; vMat = aMat;
  if (uMirror > .5) w.y = 2. * uFloorY - w.y;
  gl_Position = uVP * w;
}`;

export const FS_SOLID = HEAD + ENV + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vCol; in vec4 vMat;
uniform vec3 uEye; uniform float uMirror, uFloorY, uReflK, uReflFade, uFade, uGlowK, uGauge;
out vec4 o;
void main() {
  vec3 N = normalize(vN), V = normalize(uEye - vW);
  float rough = vMat.x, metal = vMat.y, emit = vMat.z, kind = vMat.w;
  vec3 base = vCol.rgb; float ao = vCol.a;
  if (kind > 1.5 && kind < 2.5) {            // spun: machining rings around the axis
    float r = length(vL.xz) * 900.;
    float g = h1(floor(r)) * .55 + h1(floor(r * .23)) * .45;
    rough = clamp(rough * (.7 + g * .7), .015, 1.); base *= .93 + g * .12;
  } else if (kind > 2.5 && kind < 3.5) {     // brushed: fine lines along the height
    float a = (atan(vL.z, vL.x) + 3.1416) * 520.;
    float g = h1(floor(a)) * .6 + h1(floor(a * .31)) * .4;
    rough = clamp(rough * (.75 + g * .5), .015, 1.); base *= .94 + g * .1;
  } else if (kind > 3.5 && kind < 4.5) {     // knurl: a fine diamond grip
    float a = atan(vL.z, vL.x) * 60., y = vL.y * 160.;
    float g = abs(fract((a + y) * .5) - .5) + abs(fract((a - y) * .5) - .5);
    N = normalize(N + (g - .5) * .35 * normalize(vec3(-vL.z, 0., vL.x)));
    rough = max(rough, .3);
  }
  if (kind > 4.5 && kind < 5.5) {            // gauge: a ring of light drawn up to uGauge of a turn
    float a = fract(atan(vL.x, vL.z) / 6.2832 + .5);
    if (a > uGauge) discard;
    emit *= 1. + 2.5 * smoothstep(uGauge - .04, uGauge, a);
  }
  float NdV = clamp(dot(N, V), 1e-3, 1.);
  vec3 F0 = mix(vec3(.04), base, metal);
  vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - NdV, 5.);
  vec3 spec = env(reflect(-V, N), rough) * F;
  float foot = mix(.45, 1., smoothstep(0., .22, vW.y - uFloorY));
  vec3 col;
  if (kind > .5 && kind < 1.5) {
    // liquid: light that enters it scatters and leaves warm, most where the eye looks through most of it
    float thru = .3 + .7 * pow(NdV, .8);
    col = base * (irradiance(N) * .15 + emit * thru) + spec;
  } else {
    col = base * (1. - metal) * irradiance(N) * foot + spec + base * emit * uGlowK;
  }
  col *= ao * uFade;
  if (uMirror > .5) col *= uReflK * exp(-max(vW.y - uFloorY, 0.) * uReflFade);
  o = vec4(col, 1.);
}`;

// Glass. Back faces first (the far wall seen from inside: the light leaving it, or turned back by
// total internal reflection), then the front faces, which bend the picture behind them, split it
// a little into colours, tint it by the path through the glass and add the studio's reflection.
export const FS_GLASS = HEAD + ENV + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vCol; in vec4 vMat;
uniform sampler2D uScene; uniform vec2 uRes; uniform mat4 uV; uniform vec2 uPk;
uniform vec3 uEye, uTint;
uniform float uAbsorb, uBend, uDisp, uThin, uThick, uFrost, uRough, uEdge, uBack, uMirror, uFloorY, uReflK, uReflFade, uFade, uGlint, uScatter;
out vec4 o;
vec2 shift(vec3 d, float z) { vec3 v = mat3(uV) * d; return vec2(v.x * uPk.x, v.y * uPk.y) * .5 / z; }
vec3 scene(vec2 uv) { return texture(uScene, clamp(uv, vec2(.001), vec2(.999))).rgb; }
vec3 sceneAt(vec2 uv) {
  if (uFrost < .5) return scene(uv);
  vec3 s = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float fi = float(i) + .5, a = fi * 2.39996, r = sqrt(fi / 12.) * uFrost;
    s += scene(uv + vec2(cos(a), sin(a)) * r / uRes);
  }
  return s / 12.;
}
void main() {
  vec3 N = normalize(vN), V = normalize(uEye - vW), I = -V;
  vec2 uv = gl_FragCoord.xy / uRes;
  float z = max(-(uV * vec4(vW, 1.)).z, .05);
  vec3 col;
  if (uMirror > .5) {
    float c = clamp(abs(dot(N, V)), 0., 1.), F = .04 + .96 * pow(1. - c, 5.);
    col = env(reflect(I, N), uRough) * F * uReflK * exp(-max(vW.y - uFloorY, 0.) * uReflFade);
    o = vec4(col * uFade, 1.); return;
  }
  if (uBack > .5) {
    vec3 Ni = -N;
    float c = clamp(dot(Ni, V), 0., 1.);
    vec3 inner = env(reflect(I, Ni), uRough + .03);
    if (uThin > .5) {
      // a thin wall: the light passes straight through, a little is reflected
      float F = .04 + .96 * pow(1. - c, 5.);
      col = mix(sceneAt(uv), inner, F);
    } else {
      // the far side of solid glass: the light leaves it, bent, or is turned back by total internal
      // reflection and shows the other side of the room
      vec3 T = refract(I, Ni, 1.5);
      float tir = dot(T, T) < .01 ? 1. : 0.;
      float F = mix(.04 + .96 * pow(1. - c, 5.), 1., tir);
      vec3 behind = sceneAt(uv + shift(T - I, z) * uBend * .5 * (1. - tir));
      vec3 turned = mix(sceneAt(uv - shift(reflect(I, Ni) - I, z) * uBend * .35), inner, .45);
      col = mix(behind, turned, clamp(F, 0., 1.));
    }
    col *= exp(-uAbsorb * (vec3(1.) - uTint) * uThick);
    // light scattered inside a coloured body (a liquid): its own colour, brightest where it is thickest
    col += uTint * uScatter * (.35 + .65 * c) * (.6 + .4 * irradiance(Ni).g * 4.);
  } else {
    float c = clamp(dot(N, V), 0., 1.);
    float F = .04 + .96 * pow(1. - c, 5.);
    vec3 refl = env(reflect(I, N), uRough);
    vec3 tr = refract(I, N, 1. / (1.5 - uDisp)), tg = refract(I, N, 1. / 1.5), tb = refract(I, N, 1. / (1.5 + uDisp));
    vec3 behind = vec3(sceneAt(uv + shift(tr - I, z) * uBend).r, sceneAt(uv + shift(tg - I, z) * uBend).g, sceneAt(uv + shift(tb - I, z) * uBend).b);
    float path = uThin > .5 ? uThick * 2. / max(c, .12) : uThick * (1. + 1.6 * (1. - c));
    vec3 trans = exp(-uAbsorb * (vec3(1.) - uTint) * path) * (uThin > .5 ? 1. : mix(1., uEdge, pow(1. - c, 1.6)));
    col = behind * trans * (1. - F) + refl * F * uGlint;
  }
  o = vec4(col * uFade, 1.);
}`;

// The floor: black lacquer. It mirrors what stands on it (the mirror pass is already in the frame:
// the floor is blended over it), takes a pool of light, the soft shadows of what stands on it and the
// caustics that glass throws, and fades into the cove.
export const VS_FLOOR = HEAD + `
layout(location=0) in vec2 aP;
uniform mat4 uVP; uniform float uFloorY;
out vec3 vW;
void main() { vW = vec3(aP.x, uFloorY, aP.y); gl_Position = uVP * vec4(vW, 1.); }`;

export const FS_FLOOR = HEAD + ENV + `
in vec3 vW;
uniform vec3 uEye, uFloorCol, uKey;
uniform vec2 uRefl, uFadeR, uFC;
uniform vec4 uPool, uPool2;
uniform float uFloorRough, uSheen, uTime, uFade;
uniform vec4 uC[${MAXC * 2}];
uniform int uNC;
out vec4 o;
// A caustic: the bright folds where glass gathers light, with a soft glow and a fringe of colour.
float cusp(vec2 l, float y0) {
  float y = y0 + .55 * l.x * l.x;
  return exp(-pow((l.y - y) / .035, 2.)) * exp(-pow(l.x / .75, 4.));
}
float ripple(vec2 p, float t) {
  vec2 q = p;
  float s = 0.;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += .35 * vec2(sin(q.y * 2.3 + t * .7 + fi * 1.7), sin(q.x * 2.1 - t * .6 + fi * 2.3));
    s += pow(1. - abs(sin(q.x * 3.1 + fi) * sin(q.y * 2.7 - fi)), 9.);
  }
  return s / 3.;
}
void main() {
  vec3 N = vec3(0., 1., 0.), V = normalize(uEye - vW);
  float dist = length(vW.xz - uFC);
  float cover = 1. - smoothstep(uFadeR.x, uFadeR.y, dist);
  float pool = uPool.w * exp(-pow(length(vW.xz - uPool.xy) / uPool.z, 2.)) + uPool2.w * exp(-pow(length(vW.xz - uPool2.xy) / uPool2.z, 2.));
  vec3 lit = uFloorCol * (irradiance(N) * .5 + vec3(pool));
  float sh = 1.; vec3 caus = vec3(0.);
  vec2 kd = normalize(uKey.xz + vec2(1e-4, 0.));
  vec2 kp = vec2(-kd.y, kd.x);
  for (int i = 0; i < ${MAXC}; i++) {
    if (i >= uNC) break;
    vec4 a = uC[i * 2], b = uC[i * 2 + 1];   // x, z, radius, strength · glass, tint rgb
    vec2 q = vW.xz - a.xy;
    float d = length(q + kd * a.z * .3) / a.z;
    float core = exp(-d * d * 4.), soft = 1. - smoothstep(.25, 2., d);
    float s = mix(soft * .6 + core * .4, soft * .35 + core * .3, b.x) * a.w;
    sh *= 1. - clamp(s, 0., .97);
    if (b.x > .5) {
      vec2 c = q + kd * a.z * 1.05;
      vec2 l = vec2(dot(c, kp), dot(c, kd)) / a.z;
      float glow = exp(-pow(l.x / .55, 2.) - pow((l.y + .1) / .5, 2.));
      float tex = .75 + .5 * ripple(l * 2.2 + a.xy * 3., uTime);
      vec3 cu = vec3(cusp(l, -.1), cusp(l, -.12), cusp(l, -.14));
      caus += b.yzw * a.w * (glow * .5 * tex + cu * 2.2 * tex);
    }
  }
  lit *= sh;
  lit += caus * pool * 2.2;
  float NdV = max(V.y, 0.);
  float Fr = mix(uRefl.x, uRefl.y, pow(1. - NdV, 4.));
  vec3 sheen = env(reflect(-V, N), uFloorRough) * Fr * uSheen * (1. - smoothstep(uFadeR.x * .3, uFadeR.x * .8, dist));
  o = vec4(cover * (lit + sheen * sh) * uFade, 1. - cover + cover * Fr);
}`;

export const VS_FULL = HEAD + `
out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

// The cove behind everything; the strip lights themselves show only when uShow > 0.
export const FS_BACK = HEAD + ENV + `
in vec2 vUv; uniform mat4 uInvVP; uniform float uShow, uFade; uniform float uSV[${MAXS}]; out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  vec3 c = backdrop(d);
  if (uShow > 0.) for (int i = 0; i < ${MAXS}; i++) { if (i >= uNS) break; c += strip(i, d, .01) * uShow * uSV[i]; }
  o = vec4(c * uFade, 1.);
}`;

// Sprites: soft discs facing the camera (dust in a beam, specks of light), added to the picture.
export const VS_SPRITE = HEAD + `
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aC;
uniform mat4 uVP; uniform vec3 uRight, uUp;
out vec2 vQ; out vec4 vC;
void main() {
  int k = gl_VertexID % 6;
  vec2 q = k == 0 ? vec2(-1, -1) : k == 1 ? vec2(1, -1) : k == 2 ? vec2(1, 1) : k == 3 ? vec2(-1, -1) : k == 4 ? vec2(1, 1) : vec2(-1, 1);
  vQ = q; vC = aC;
  gl_Position = uVP * vec4(aP.xyz + (uRight * q.x + uUp * q.y) * aP.w, 1.);
}`;
export const FS_SPRITE = HEAD + `
in vec2 vQ; in vec4 vC; out vec4 o;
void main() { float r = length(vQ); float a = exp(-r * r * 4.) * (1. - smoothstep(.8, 1., r)); o = vec4(vC.rgb * vC.a * a, 1.); }`;

// Depth of field, at half size: first colour and the circle of confusion (signed: + behind the focus),
// then a gather over a golden-angle disc in which bright points open into discs.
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
    w *= 1. + min(dot(s.rgb, vec3(.3, .5, .2)), 2.) * .1;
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

// The camera's last step: depth of field mixed in by the circle of confusion, bloom, a filmic tone
// curve, the grade, a vignette, fine grain that changes 12 times a second, and dither.
export const FS_FINAL = HEAD + LENS + `
in vec2 vUv; uniform sampler2D uSrc, uDof, uBloom, uDepth; uniform vec2 uRes;
uniform float uExp, uBloomK, uSat, uContrast, uVig, uGrain, uTime, uDofOn, uFade;
uniform vec3 uLift, uGain;
out vec4 o;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  if (uDofOn > .5) {
    vec4 b = texture(uDof, vUv);
    float k = max(smoothstep(.7, 2.2, abs(cocAt(texture(uDepth, vUv).r))), smoothstep(.6, 1.6, b.a * 2.));
    c = mix(c, b.rgb, k);
  }
  c += texture(uBloom, vUv).rgb * uBloomK;
  c = aces(c * uExp);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  c = pow(max(c, 0.), vec3(1. / 2.2));
  c = (c - .5) * uContrast + .5;
  c = c * uGain + uLift * (1. - c);
  vec2 q = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
  c *= 1. - uVig * smoothstep(.3, 1.2, length(q) / max(1., uRes.x / uRes.y) * 1.2);
  c *= uFade;
  float g = hh(floor(gl_FragCoord.xy) + floor(uTime * 12.) * vec2(17.13, 29.71)) - .5;
  c += g * uGrain * (1. - l * .6);
  c += (ign(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
