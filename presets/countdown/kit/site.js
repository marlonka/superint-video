// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The launch site in WebGL2: one event, seen by many cameras at the same moment. Everything is
// made of a few instanced shapes (boxes, cylinders, a nose, engine bells, and beams between two
// points for lattice towers), lit by a low sun with a shadow map, by flood lights and by the
// engines' own fire. The fire is a soft volume worked out per pixel along each ray; steam and smoke
// are balls of soft density with turbulence from a baked noise volume, cut softly where they meet
// the ground, lit by the sun, the sky and the flame. A camera renders into its own rectangle of one
// canvas, so a wall of cells costs one canvas. Pure functions of the scene, the state and the
// camera: the same moment always gives the same picture.
import { M4, v3, rgb, hash } from './m.js';

export const MAT = { matte: 0, concrete: 1, steel: 2, paint: 3, ground: 4, emit: 5, water: 6, cladding: 7, trees: 8, bell: 9, dark: 10, glass: 11 };
/** sRGB hex → linear [r, g, b]. */
export const lin = h => rgb(h).map(c => Math.pow(c, 2.2));

const SHAPES = ['box', 'cyl', 'nose', 'bell', 'plume'];

/** Parts of a scene: shapes by centre, size and turn about y; beams by their two ends. */
export class Parts {
  constructor() { this.s = { box: [], cyl: [], nose: [], bell: [], plume: [], beam: [] }; }
  /** p centre, s size [w, h, d]; o: {yaw, mat, col, seed, emi (hex), k, group (0-7), ph (blink phase)}. */
  put(shape, p, s, o = {}) {
    const a = this.s[shape], c = o.raw || lin(o.col || '#808080'), e = o.ph != null ? [o.ph, 0, 0] : o.emi ? lin(o.emi) : [0, 0, 0];
    a.push(p[0], p[1], p[2], o.yaw || 0, s[0], s[1], s[2], (o.mat || 0) + 16 * (o.group || 0),
      c[0], c[1], c[2], o.seed ?? (a.length / 16 * .6180339) % 1, e[0], e[1], e[2], o.k ?? 1);
    return this;
  }
  box(p, s, o) { return this.put('box', p, s, o); }
  cyl(p, s, o) { return this.put('cyl', p, s, o); }
  nose(p, s, o) { return this.put('nose', p, s, o); }
  bell(p, s, o) { return this.put('bell', p, s, o); }
  plume(p, s, o) { return this.put('plume', p, s, o); }
  /** A square beam of thickness t from p0 to p1 (any direction). */
  beam(p0, p1, t, o = {}) {
    const c = lin(o.col || '#808080'), e = o.emi ? lin(o.emi) : [0, 0, 0], a = this.s.beam;
    a.push(p0[0], p0[1], p0[2], t, p1[0], p1[1], p1[2], (o.mat ?? MAT.steel) + 16 * (o.group || 0),
      c[0], c[1], c[2], o.seed ?? (a.length / 16 * .6180339) % 1, e[0], e[1], e[2], o.k ?? 1);
    return this;
  }
  done() { const o = {}; for (const k in this.s) o[k] = { data: new Float32Array(this.s[k]), n: this.s[k].length / 16 }; return o; }
}

/** The camera: {eye, at, fov (vertical, degrees), roll, near, far} for a w × h rectangle. */
export function camera(c, w, h) {
  const fwd = v3.norm(v3.sub(c.at, c.eye));
  let right = v3.norm(v3.cross(fwd, Math.abs(fwd[1]) > .999 ? [0, 0, 1] : [0, 1, 0]));
  let up = v3.cross(right, fwd);
  if (c.roll) { const a = c.roll * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); [right, up] = [v3.add(v3.mul(right, cs), v3.mul(up, sn)), v3.add(v3.mul(up, cs), v3.mul(right, -sn))]; }
  const fov = (c.fov || 40) * Math.PI / 180, aspect = w / h, near = c.near || .5, far = c.far || 9000;
  const vp = M4.mul(M4.perspective(fov, aspect, near, far), M4.view(c.eye, right, up, fwd)), tanY = Math.tan(fov / 2);
  const project = p => {
    const d = v3.sub(p, c.eye), z = v3.dot(d, fwd);
    return [w / 2 + v3.dot(d, right) / (z * tanY * aspect) * w / 2, h / 2 - v3.dot(d, up) / (z * tanY) * h / 2, z];
  };
  return { vp, eye: c.eye, right, up, fwd, tanY, aspect, near, far, project, w, h };
}

// ---------------------------------------------------------------- shaders

const HASH = `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
vec3 tone(vec3 c, float e){ c = vec3(1) - exp(-max(c, 0.) * e); return pow(c, vec3(1. / 2.2)); }
`;

const SKY_VS = `#version 300 es
out vec2 vNdc;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vNdc = p; gl_Position = vec4(p, 1., 1.); }`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc; out vec4 o;
uniform vec3 uR, uU, uF; uniform vec2 uTan; uniform float uExpo, uStars, uDisc;
uniform vec3 uZen, uHor, uLow, uSunDir, uGlow, uCloud;
${HASH}
void main(){
  vec3 d = normalize(uF + vNdc.x * uTan.x * uR + vNdc.y * uTan.y * uU);
  float h = d.y;
  vec3 c = h > 0. ? mix(uHor, uZen, pow(clamp(h * 2.4, 0., 1.), .5)) : mix(uHor, uLow, clamp(-h * 6., 0., 1.));
  float s = max(dot(d, uSunDir), 0.);
  c += uGlow * (pow(s, 5.) * .5 + pow(s, 48.) * 1.2) * smoothstep(-.1, .06, h);
  c += uGlow * uDisc * smoothstep(.99965, .9998, s) * 30.;
  // thin layers of cloud low over the horizon, streaks higher up
  float az = atan(d.x, -d.z);
  float band = smoothstep(.0, .04, h) * smoothstep(.22, .05, h);
  float cl = vn(vec2(az * 6., h * 30.)) * vn(vec2(az * 17. + 3., h * 64.));
  float st = smoothstep(.12, .35, h) * smoothstep(.75, .4, h) * smoothstep(.55, .8, vn(vec2(az * 2.2 + h * 3., h * 26.)));
  vec3 cc = uCloud * (1. + uGlow * pow(s, 3.) * 2.);
  c = mix(c, cc, band * smoothstep(.2, .55, cl) * .7 + st * .25);
  if (uStars > 0.) {
    vec3 dq = d * 600., q = floor(dq);
    float sv = step(.9984, h13(q)) * smoothstep(.03, .3, h) * (.4 + .6 * h13(q + 7.));
    // a point a pixel or two wide inside its cell: through a long lens the cell would show as a square
    float pw = length(fwidth(dq));
    vec3 v = dq - (q + .5 + (vec3(h13(q + 3.), h13(q + 5.), h13(q + 9.)) - .5) * .5);
    sv *= pw > .5 ? 1. : smoothstep(1.6 * pw, .5 * pw, length(v - d * dot(v, d)));
    c += sv * uStars * vec3(.85, .92, 1.);
  }
  o = vec4(tone(c, uExpo), 1.);
}`;

const GEO_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 iA;
layout(location=3) in vec4 iB;
layout(location=4) in vec4 iC;
layout(location=5) in vec4 iD;
uniform mat4 uVP, uModel;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec3 vR;
flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){
  vec3 lp = aPos * iB.xyz;
  vec3 ln = normalize(aNor / max(iB.xyz, vec3(1e-4)));
  float c = cos(iA.w), s = sin(iA.w);
  vec3 p = vec3(c * lp.x + s * lp.z, lp.y, -s * lp.x + c * lp.z) + iA.xyz;
  vec3 n = vec3(c * ln.x + s * ln.z, ln.y, -s * ln.x + c * ln.z);
  vR = p;
  vW = (uModel * vec4(p, 1.)).xyz; vN = mat3(uModel) * n;
  vL = aPos; vLN = aNor; vB = iB; vC = iC; vD = iD;
  gl_Position = uVP * vec4(vW, 1.);
}`;

const BEAM_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 iA;
layout(location=3) in vec4 iB;
layout(location=4) in vec4 iC;
layout(location=5) in vec4 iD;
uniform mat4 uVP, uModel;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec3 vR;
flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main(){
  vec3 a = iA.xyz, b = iB.xyz, ax = b - a; float L = max(length(ax), 1e-4), t = iA.w;
  vec3 Y = ax / L;
  vec3 X = normalize(cross(Y, abs(Y.y) < .99 ? vec3(0, 1, 0) : vec3(1, 0, 0)));
  vec3 Z = cross(X, Y);
  vec3 p = a + Y * (aPos.y + .5) * L + X * aPos.x * t + Z * aPos.z * t;
  vR = p;
  vW = (uModel * vec4(p, 1.)).xyz; vN = mat3(uModel) * (X * aNor.x + Y * aNor.y + Z * aNor.z);
  vL = aPos; vLN = aNor; vB = vec4(t, L, t, iB.w); vC = iC; vD = iD;
  gl_Position = uVP * vec4(vW, 1.);
}`;

const NONE_FS = `#version 300 es
precision mediump float;
void main(){}`;

const GEO_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN; in vec3 vR;
flat in vec4 vB; flat in vec4 vC; flat in vec4 vD;
out vec4 o;
uniform vec3 uEye; uniform float uTime, uExpo;
uniform vec3 uSun, uSunCol, uSkyCol, uGndCol, uFogCol, uZen, uHor;
uniform vec2 uFog;
uniform vec4 uSpot[8]; uniform vec4 uSpotC[8]; uniform int uNSpot;
uniform float uGroup[8];
uniform sampler2D uLivery; uniform float uLiveryH;
uniform sampler2DShadow uShadow; uniform mat4 uLVP; uniform float uShadowOn, uShadowTexel;
uniform float uFrost, uThrust, uScorch, uWet;
${HASH}
const float TAU = 6.2831853;

vec3 skyAt(vec3 d){ return d.y > 0. ? mix(uHor, uZen, pow(clamp(d.y * 2.4, 0., 1.), .5)) : uHor * .45; }

float sunVis(vec3 p, vec3 N){
  if (uShadowOn < .5) return 1.;
  vec4 q = uLVP * vec4(p + N * .12, 1.);
  vec3 s = q.xyz / q.w * .5 + .5;
  if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float r = uShadowTexel, b = .00025, v = 0.;
  v += texture(uShadow, vec3(s.xy + vec2(-.7, -.3) * r, s.z - b));
  v += texture(uShadow, vec3(s.xy + vec2(.3, -.7) * r, s.z - b));
  v += texture(uShadow, vec3(s.xy + vec2(.7, .3) * r, s.z - b));
  v += texture(uShadow, vec3(s.xy + vec2(-.3, .7) * r, s.z - b));
  return v * .25;
}

vec3 shade(vec3 base, vec3 N, vec3 V, float spec, float gloss, float vis){
  float d = max(dot(N, uSun), 0.) * vis;
  vec3 c = base * (mix(uGndCol, uSkyCol, N.y * .5 + .5) + uSunCol * d);
  vec3 Hh = normalize(uSun + V);
  c += uSunCol * spec * pow(max(dot(N, Hh), 0.), gloss) * d * .5;
  for (int i = 0; i < 8; i++) {
    if (i >= uNSpot) break;
    vec3 L = uSpot[i].xyz - vW; float r = length(L); L /= r;
    float a = uSpotC[i].w / (1. + r * r / (uSpot[i].w * uSpot[i].w));
    float dl = max(dot(N, L), 0.);
    c += uSpotC[i].rgb * a * (base * dl + spec * .3 * pow(max(dot(N, normalize(L + V)), 0.), gloss) * dl);
  }
  return c;
}

void main(){
  int mat = int(vB.w) % 16, grp = int(vB.w) / 16;
  vec3 N = normalize(vN), V = normalize(uEye - vW);
  if (!gl_FrontFacing) N = -N;
  vec3 base = vC.rgb, emi = vec3(0); float seed = vC.a, k = vD.a, gain = uGroup[grp];
  vec3 lp = vL * vB.xyz, an = abs(vLN);
  float vis = sunVis(vW, N);
  vec3 c;

  if (mat == 1) {                       // concrete: slabs with seams, stains, soot round the mount
    vec2 t = vW.xz / k, f = abs(fract(t) - .5);
    float fw = fwidth(t.x) + fwidth(t.y);
    float seam = smoothstep(.47, .5, max(f.x, f.y)) * (1. - smoothstep(.05, .3, fw));
    float st = vn(vW.xz * .07 + seed * 13.) * .55 + vn(vW.xz * .6 + 4.) * .45;
    vec3 b = base * (.78 + .34 * st) * (1. - .3 * seam);
    if (an.y < .5) b *= .9 + .1 * vn(vec2(dot(vW.xz, vec2(.7)), vW.y) * 3.);
    float sc = uScorch * smoothstep(42., 8., length(vW.xz * vec2(.55, 1.))) * (.55 + .45 * vn(vW.xz * .25));
    b *= 1. - .75 * sc;
    b *= 1. - .35 * uWet * smoothstep(60., 20., length(vW.xz));
    c = shade(b, N, V, .12 + .5 * uWet, 20. + 40. * uWet, vis);
  } else if (mat == 2) {                // painted steel: a little dirt, a little shine
    vec3 b = base * (.86 + .28 * vn(vec2(vW.x + vW.z, vW.y) * 1.7 + seed * 9.));
    c = shade(b, N, V, .35, 30., vis);
  } else if (mat == 3) {                // the vehicle's paint, from the livery canvas
    float th = atan(-vR.x, -vR.z) / TAU + .5;
    vec3 b = pow(texture(uLivery, vec2(th, 1. - vR.y / uLiveryH)).rgb, vec3(2.2));
    float sp = .55, gl = 46.;
    if (uFrost > 0.) {                  // ice on the oxidiser tank, before engine start
      float fz = smoothstep(2.5, 4.5, vR.y) * smoothstep(19.5, 16.5, vR.y);
      float fr = smoothstep(.45, .72, vn(vec2(th * 44., vR.y * 1.4)) * .65 + vn(vec2(th * 170., vR.y * 6.)) * .35) * fz * uFrost;
      b = mix(b, vec3(.78, .83, .9), fr); sp *= 1. - .85 * fr;
    }
    c = shade(b, N, V, sp, gl, vis);
  } else if (mat == 4) {                // scrub land: dry grass, darker bushes, sand near the pad
    vec2 p = vW.xz;
    float n1 = vn(p * .006 + seed * 3.) * .6 + vn(p * .021 + 5.) * .4, n2 = vn(p * .11 + 9.), n3 = vn(p * .43);
    vec3 dry = vec3(.27, .24, .15), green = vec3(.14, .17, .085), sand = vec3(.42, .38, .29);
    vec3 b = mix(green, dry, smoothstep(.25, .8, n1));
    float bush = smoothstep(.58, .72, n2) * (1. - smoothstep(.12, .5, fwidth(p.x * .11) + fwidth(p.y * .11)));
    b = mix(b, vec3(.06, .08, .04), bush * .65);
    b = mix(b, sand, smoothstep(260., 110., length(p)) * .8);
    float far = smoothstep(.05, .4, fwidth(p.x * .43) + fwidth(p.y * .43));
    b *= mix(.82 + .36 * n3, 1., far);
    c = shade(b * base, N, V, .04, 8., vis);
  } else if (mat == 5) {                // emitter; seed 1 blinks
    float blink = seed > .999 ? .05 + .95 * step(.6, fract(uTime * .75 + vD.r)) : 1.;
    emi = base * k * blink; c = vec3(0);
  } else if (mat == 6) {                // the sea: slow swell, mirrors the sky, glitter under the sun
    vec2 p = vW.xz * vec2(.035, .11); float t = uTime * .3, e = .02;
    float h0 = vn(p + t) + .5 * vn(p * 2.9 - t * 1.4);
    float hx = vn(p + vec2(e, 0) + t) + .5 * vn((p + vec2(e, 0)) * 2.9 - t * 1.4);
    float hz = vn(p + vec2(0, e) + t) + .5 * vn((p + vec2(0, e)) * 2.9 - t * 1.4);
    float far = clamp(length(uEye - vW) / 2500., 0., 1.);
    vec3 Nw = normalize(vec3(-(hx - h0) / e * .04 * (1. - far * .8), 1., -(hz - h0) / e * .1 * (1. - far * .8)));
    vec3 R = reflect(-V, Nw); R.y = abs(R.y);
    float F = .02 + .98 * pow(1. - max(dot(Nw, V), 0.), 5.);
    c = base * mix(uGndCol, uSkyCol, .6) * .35 + skyAt(R) * mix(.25, 1., F);
    c += uSunCol * pow(max(dot(R, uSun), 0.), 300.) * 5. * vis;
  } else if (mat == 7) {                // cladding: corrugated sheet, vertical
    float along = an.z > .5 ? lp.x : lp.z;
    vec3 b = base * (.8 + .2 * (.5 + .5 * sin(along * TAU / .25)));
    b *= .85 + .15 * vn(vec2(along * .2, vW.y * .1) + seed * 7.);
    if (an.y > .5) b *= .75;
    c = shade(b, N, V, .3, 20., vis);
  } else if (mat == 8) {                // a line of trees: a ragged top, leaves in clumps
    float x = an.z > .5 ? lp.x : lp.z;
    float y = lp.y + vB.y * .5;
    float top = vB.y * (.5 + .32 * vn(vec2(x * .09, seed * 9.)) + .18 * vn(vec2(x * .6, seed * 3.)));
    if (y > top) discard;
    vec3 b = base * (.5 + .7 * vn(vec2(x * .45, y * .5) + seed * 5.)) * (.6 + .4 * y / vB.y);
    c = shade(b, N, V, .03, 8., vis);
  } else if (mat == 9) {                // engine bell: dark metal outside, hot inside when firing
    float s = .5 - vL.y;
    if (gl_FrontFacing) c = shade(base * (.8 + .2 * sin(atan(vL.x, vL.z) * 60.)), N, V, .8, 30., vis);
    else { c = shade(base * .3, N, V, .2, 10., vis); emi = vec3(1., .55, .25) * uThrust * (1.5 + 5. * (1. - s)); }
  } else if (mat == 10) {               // the dark: flame trench, doorways
    c = base * .05 + emi;
  } else if (mat == 11) {               // glass: mirrors the sky, lit from inside at night
    vec3 R = reflect(-V, N);
    float F = .06 + .94 * pow(1. - max(dot(N, V), 0.), 4.);
    c = shade(base, N, V, 1., 90., vis) + skyAt(R) * F * .6;
    emi = vD.rgb * k;
  } else {                              // matte
    vec3 b = base * (.9 + .1 * vn(vW.xz * 2.3 + vW.y * 3.1 + seed * 17.));
    c = shade(b, N, V, .1 * k, 24., vis);
  }

  // contact darkening near the ground for anything standing on it
  if (mat != 4 && mat != 6 && mat != 5 && an.y < .5 && vW.y < 3.) c *= mix(.6, 1., smoothstep(0., 2.5, vW.y));
  if (mat != 5 && mat != 9) emi += vD.rgb * (mat == 11 ? 0. : k);
  c += emi * gain;
  float dist = length(uEye - vW);
  float fog = (1. - exp(-uFog.x * dist)) * exp(-max(vW.y, 0.) * uFog.y);
  c = mix(c, uFogCol, clamp(fog, 0., 1.));
  o = vec4(tone(c, uExpo), 1.);
}`;

const FLAME_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=2) in vec4 iA;
layout(location=3) in vec4 iB;
layout(location=4) in vec4 iC;
layout(location=5) in vec4 iD;
uniform mat4 uVP, uModel, uModelInv; uniform vec3 uEye;
out vec3 vL; flat out vec3 vE; flat out vec4 vK;
void main(){
  vec3 lp = aPos * iB.xyz; float c = cos(iA.w), s = sin(iA.w);
  vec3 p = vec3(c * lp.x + s * lp.z, lp.y, -s * lp.x + c * lp.z) + iA.xyz;
  vec3 e = (uModelInv * vec4(uEye, 1.)).xyz - iA.xyz;
  vE = vec3(c * e.x - s * e.z, e.y, s * e.x + c * e.z) / iB.xyz;
  vL = aPos; vK = vec4(iC.rgb, iD.w);
  gl_Position = uVP * (uModel * vec4(p, 1.));
}`;

const FLAME_FS = `#version 300 es
precision highp float;
in vec3 vL; flat in vec3 vE; flat in vec4 vK;
out vec4 o;
uniform float uTime, uExpo;
${HASH}
float rad(float s){ return .5 * (.32 + .68 * pow(s, .5)); }
void main(){
  // the ray's closest approach to the axis, measured from this fragment rather than from the eye:
  // from far away the eye's large coordinates would cancel badly
  vec3 d = normalize(vL - vE);
  float dd = dot(d.xz, d.xz);
  float t = dd > 1e-4 ? -dot(vL.xz, d.xz) / dd : 0.;
  vec3 p = vL + d * t;
  float s = clamp(.5 - p.y, 0., 1.);
  float rr = length(p.xz) / rad(s);
  // thrust, visible length, seed in vK: (length, unused, seed) and w = intensity
  float len = max(vK.x, .02), k = vK.w;
  float along = smoothstep(len, len * .45, s) * smoothstep(0., .015 + vK.y, s);
  float core = exp(-rr * rr * 2.6);
  float spine = exp(-rr * rr * 14.) * smoothstep(.35, .0, s);
  float diamonds = 1. + .35 * smoothstep(.0, .5, sin(s * 64. - 1.)) * smoothstep(.3, .04, s);
  float fl = vn(vec2(s * 9. - uTime * 31., vK.z * 17.)) * .5 + vn(vec2(s * 23. - uTime * 53., vK.z * 5. + rr * 3.)) * .5;
  float I = (core * (.7 + .6 * fl) * diamonds + spine * 2.) * along * k;
  vec3 hot = vec3(1., .86, .62) * 4.4, mid = vec3(1., .46, .12) * 2.5, cool = vec3(.6, .22, .08) * .8;
  vec3 col = mix(hot, mid, smoothstep(.0, .5, rr * .85 + s * .8));
  col = mix(col, cool, smoothstep(.4, .95, s / len));
  vec3 c = col * I;
  o = vec4(tone(c, uExpo), 1.);
}`;

const SMOKE_VS = `#version 300 es
layout(location=0) in vec4 iS;
layout(location=1) in vec4 iP;
layout(location=2) in vec4 iQ;
uniform mat4 uVP; uniform vec3 uEye;
out vec3 vW; flat out vec4 vS; flat out vec4 vP; flat out vec4 vQ;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 toE = uEye - iS.xyz; float d = length(toE), r = iS.w; toE /= d;
  vec3 R = normalize(cross(abs(toE.y) > .99 ? vec3(1, 0, 0) : vec3(0, 1, 0), toE)), U = cross(toE, R);
  float k = d > r * 1.03 ? min(d / sqrt(d * d - r * r), 4.) : 0.;
  vW = iS.xyz + (R * q.x + U * q.y) * r * k * 1.02;
  vS = iS; vP = iP; vQ = iQ;
  gl_Position = k > 0. ? uVP * vec4(vW, 1.) : vec4(2., 2., 2., 1.);
}`;

const SMOKE_FS = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec3 vW; flat in vec4 vS; flat in vec4 vP; flat in vec4 vQ;
out vec4 o;
uniform vec3 uEye, uFwd; uniform sampler2D uDepth; uniform sampler3D uNoise;
uniform vec2 uFrame, uNF; uniform float uPix;
uniform vec3 uSun, uSunCol, uSkyCol, uGndCol, uFogCol; uniform vec2 uFog; uniform float uExpo, uTime;
uniform vec4 uFlame; uniform vec3 uFlameCol;
${HASH}
void main(){
  vec3 rd = normalize(vW - uEye);
  // all in offsets from the ray's closest approach to the centre: far away, t³ terms would cancel badly
  vec3 oc = uEye - vS.xyz; float r = vS.w, b = dot(oc, rd);
  vec3 cp = oc - rd * b; float p2 = dot(cp, cp), h = r * r - p2;
  if (h <= 0.) discard;
  h = sqrt(h);
  float t0 = max(-b - h, 0.), t1 = -b + h;
  float zb = texture(uDepth, gl_FragCoord.xy / uFrame).r * 2. - 1.;
  float ze = 2. * uNF.x * uNF.y / (uNF.y + uNF.x - zb * (uNF.y - uNF.x));
  float ts = ze / max(dot(rd, uFwd), 1e-3);
  t1 = min(t1, ts);
  if (t1 <= t0) discard;
  // optical depth of a soft ball (density 1 - d²/r²) between t0 and t1, in radii
  float u0 = t0 + b, u1 = t1 + b, k2 = 1. / (r * r);
  float tau = ((u1 - u0) * (1. - p2 * k2) - (u1 * u1 * u1 - u0 * u0 * u0) * k2 / 3.) / r;
  vec3 pm = uEye + rd * clamp(-b, t0, t1);   // on the plane through the centre: no rings
  vec3 sp = vec3(vP.z * 37.1, vP.z * 11.3, vP.z * 23.7);
  // fade each octave out before its texels get smaller than a pixel (no mipmaps for a float volume)
  float px = t0 * uPix * 64.;
  float s1 = r * 1.6 + 6., s2 = r * .45 + 2.;
  float n1 = mix(texture(uNoise, pm / s1 + sp).r, .5, smoothstep(.6, 2., px / s1));
  float n2 = mix(texture(uNoise, pm / s2 - sp + vec3(0., uTime * .015, 0.)).r, .5, smoothstep(.6, 2., px / s2));
  float n = n1 * .62 + n2 * .38;
  tau *= smoothstep(.22, .72, n) * 2.4;
  float a = 1. - exp(-tau * vP.x * 4.2);
  if (a < .004) discard;
  vec3 pe = uEye + rd * t0, Nn = normalize(pe - vS.xyz);
  vec3 Nb = normalize(Nn + (vec3(n1, n2, n1 * n2) - .45) * 1.2);
  float sunL = smoothstep(-.25, .9, dot(Nb, uSun)) * vQ.x;
  vec3 base = vec3(.9, .9, .91) * (.7 + .36 * n) * vQ.z;
  vec3 c = base * (mix(uGndCol, uSkyCol, Nb.y * .5 + .5) * vQ.y * .9 + uSunCol * sunL * .78);
  vec3 lf = uFlame.xyz - pe; float dl = length(lf);
  float fl = uFlame.w / (1. + dl * dl / 350.) * max(dot(Nb, lf / dl) * .6 + .4, 0.);
  c += uFlameCol * (fl * base + vP.y * max(1.2 - n, 0.));
  float fog = (1. - exp(-uFog.x * t0)) * exp(-max(pe.y, 0.) * uFog.y);
  c = mix(c, uFogCol, clamp(fog, 0., 1.));
  o = vec4(tone(c, uExpo) * a, a);
}`;

// ---------------------------------------------------------------- meshes

function cube() {
  const P = [], N = [];
  const f = (n, u, v) => {
    const c = (a, b) => [n[0] * .5 + u[0] * a + v[0] * b, n[1] * .5 + u[1] * a + v[1] * b, n[2] * .5 + u[2] * a + v[2] * b];
    for (const p of [c(-.5, -.5), c(.5, -.5), c(.5, .5), c(-.5, -.5), c(.5, .5), c(-.5, .5)]) { P.push(...p); N.push(...n); }
  };
  f([1, 0, 0], [0, 0, -1], [0, 1, 0]); f([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  f([0, 1, 0], [1, 0, 0], [0, 0, -1]); f([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  f([0, 0, 1], [1, 0, 0], [0, 1, 0]); f([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  return { P: new Float32Array(P), N: new Float32Array(N) };
}

/** A surface of revolution about y: profile [[r, y], …] from bottom to top, n sides; caps optional. */
function lathe(prof, n, { bottom = false, top = false } = {}) {
  const P = [], N = [];
  const nrm = prof.map((q, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  const at = (i, j) => { const th = j / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); return { p: [prof[i][0] * s, prof[i][1], prof[i][0] * c], n: [nrm[i][0] * s, nrm[i][1], nrm[i][0] * c] }; };
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j);
    for (const v of [a, b, c, a, c, d]) { P.push(...v.p); N.push(...v.n); }
  }
  const cap = (y, r, up) => {
    for (let j = 0; j < n; j++) {
      const t0 = j / n * Math.PI * 2, t1 = (j + 1) / n * Math.PI * 2;
      const A = [0, y, 0], B = [r * Math.sin(t0), y, r * Math.cos(t0)], C = [r * Math.sin(t1), y, r * Math.cos(t1)];
      for (const v of up ? [A, B, C] : [A, C, B]) { P.push(...v); N.push(0, up ? 1 : -1, 0); }
    }
  };
  if (bottom) cap(prof[0][1], prof[0][0], false);
  if (top) cap(prof[prof.length - 1][1], prof[prof.length - 1][0], true);
  return { P: new Float32Array(P), N: new Float32Array(N) };
}

const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const MESHES = {
  box: cube,
  cyl: () => lathe([[.5, -.5], [.5, .5]], 28, { bottom: true, top: true }),
  nose: () => lathe(range(14, s => [.5 * Math.pow(Math.max(0, 1 - Math.pow(s, 1.9)), .62), s - .5]), 28, { bottom: true }),
  bell: () => lathe(range(8, s => [.5 * (.4 + .6 * Math.pow(1 - s, .62)), s - .5]), 24),
  plume: () => lathe(range(16, s => [.5 * (.32 + .68 * Math.pow(1 - s, .5)) * Math.pow(Math.max(0, 1 - Math.pow(1 - s, 6)), .35), s - .5]), 20, { top: true }),
};

/** A 64³ volume of smooth noise that tiles, for the turbulence of steam and smoke. */
function noiseVolume(N = 64) {
  const out = new Float32Array(N * N * N), acc = new Float32Array(N * N * N);
  let total = 0;
  for (const [f, amp] of [[4, .5], [8, .28], [16, .15], [32, .07]]) {
    const L = new Float32Array(f * f * f);
    for (let i = 0; i < L.length; i++) L[i] = hash(i * .7311 + f, i % 61 * .173, f * 3.1);
    const s = t => t * t * (3 - 2 * t), g = (x, y, z) => L[((z % f) * f + (y % f)) * f + (x % f)];
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * f / N, fy = y * f / N, fz = z * f / N, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      const u = s(fx - ix), v = s(fy - iy), w = s(fz - iz);
      const l = (a, b, t) => a + (b - a) * t;
      const val = l(l(l(g(ix, iy, iz), g(ix + 1, iy, iz), u), l(g(ix, iy + 1, iz), g(ix + 1, iy + 1, iz), u), v),
        l(l(g(ix, iy, iz + 1), g(ix + 1, iy, iz + 1), u), l(g(ix, iy + 1, iz + 1), g(ix + 1, iy + 1, iz + 1), u), v), w);
      acc[(z * N + y) * N + x] += val * amp;
    }
    total += amp;
  }
  for (let i = 0; i < acc.length; i++) out[i] = Math.max(0, Math.min(1, (acc[i] / total - .5) * 1.9 + .5));
  return out;
}

// ---------------------------------------------------------------- the renderer

export class World {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, depth: true });
    if (!gl) throw new Error('WebGL2 is needed for the countdown style');
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (vs, fs) => {
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    this.P = {
      sky: prog(SKY_VS, SKY_FS), geo: prog(GEO_VS, GEO_FS), beam: prog(BEAM_VS, GEO_FS),
      geoZ: prog(GEO_VS, NONE_FS), beamZ: prog(BEAM_VS, NONE_FS), flame: prog(FLAME_VS, FLAME_FS), smoke: prog(SMOKE_VS, SMOKE_FS),
    };
    this.mesh = {};
    for (const [k, f] of Object.entries({ ...MESHES, beam: cube })) {
      const { P, N } = f(), bp = gl.createBuffer(), bn = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, N, gl.STATIC_DRAW);
      this.mesh[k] = { bp, bn, count: P.length / 3 };
    }
    this.batches = new WeakMap();
    this.dyn = {};
    this.empty = gl.createVertexArray();
    const tex2 = (filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    // livery (a canvas, set later), shadow map, scene depth, noise volume
    this.livery = tex2(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([230, 230, 230, 255]));
    this.liveryH = 50;
    this.SM = 2048;
    this.shadowTex = tex2(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SM, this.SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    this.depthTex = tex2(gl.NEAREST); this.depthFb = gl.createFramebuffer(); this.depthSize = '';
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, 64, 64, 64, 0, gl.RED, gl.FLOAT, noiseVolume(64));
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.puffBuf = gl.createBuffer(); this.puffVao = gl.createVertexArray();
    gl.bindVertexArray(this.puffVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffBuf);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    this.shadowKey = null;
  }

  /** The vehicle's paint: a canvas wrapped round it (u: round, from behind; v: top to bottom), h metres tall. */
  setLivery(canvas, h) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.livery);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.liveryH = h;
  }

  vaoFor(shape, data, usage, cache) {
    const gl = this.gl, m = this.mesh[shape];
    let b = cache;
    if (!b) {
      b = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    b.n = data.length / 16;
    return b;
  }
  /** Uploaded once per parts object (static), or every call into a reused buffer (dynamic, by key). */
  batch(parts, key) {
    const gl = this.gl;
    if (!key) {
      let st = this.batches.get(parts);
      if (!st) { st = {}; for (const s of [...SHAPES, 'beam']) if (parts[s].n) st[s] = this.vaoFor(s, parts[s].data, gl.STATIC_DRAW); this.batches.set(parts, st); }
      return st;
    }
    const cache = this.dyn[key] || (this.dyn[key] = {}), st = {};
    for (const s of [...SHAPES, 'beam']) if (parts[s] && parts[s].n) st[s] = cache[s] = this.vaoFor(s, parts[s].data, gl.DYNAMIC_DRAW, cache[s]);
    return st;
  }

  /** Sizes the canvas to the frame; call once per frame before view(). */
  begin(W, H, clear = '#000000') {
    const gl = this.gl;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const key = `${W}x${H}`;
    if (this.depthSize !== key) {
      gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, W, H, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depthTex, 0);
      this.depthSize = key;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, W, H); const c = rgb(clear); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.W = W; this.H = H;
  }

  /** The batches of a state: the static set, the vehicle (moved by its model matrix), the moving parts. */
  lists(scene, st) {
    const I = M4.identity();
    const out = [{ b: this.batch(scene.parts), m: I }];
    if (st.vehicle) out.push({ b: this.batch(st.vehicle.parts), m: st.vehicle.model });
    if (st.dyn) out.push({ b: this.batch(st.dyn, 'dyn'), m: I });
    return out;
  }
  drawLists(lists, vp, zOnly, setU) {
    const gl = this.gl;
    for (const { b, m } of lists) for (const s of [...SHAPES, 'beam']) {
      if (!b[s] || s === 'plume') continue;
      const P = s === 'beam' ? (zOnly ? this.P.beamZ : this.P.beam) : (zOnly ? this.P.geoZ : this.P.geo);
      gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniformMatrix4fv(P.u.uModel, false, m);
      if (!zOnly && setU) setU(P);
      if (s === 'bell') gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(b[s].vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.mesh[s].count, b[s].n);
    }
    gl.bindVertexArray(null);
  }

  /** The sun's shadow map for this moment (once per frame: every camera sees the same moment). */
  shadow(scene, st) {
    const gl = this.gl, L = scene.light;
    if (!L.shadow) { this.lvp = null; return; }
    const key = `${st.key}`;
    if (this.shadowKey === key) return;
    this.shadowKey = key;
    const sun = v3.norm(L.sun), [cx, cy, cz] = L.shadow.centre || [0, 25, 0], ext = L.shadow.extent || [160, 110];
    const eye = v3.add([cx, cy, cz], v3.mul(sun, 600));
    const C = camera({ eye, at: [cx, cy, cz], fov: 30 }, 1, 1);
    const P = new Float32Array(16), n = 50, f = 1400;
    P[0] = 1 / ext[0]; P[5] = 1 / ext[1]; P[10] = -2 / (f - n); P[14] = -(f + n) / (f - n); P[15] = 1;
    this.lvp = M4.mul(P, M4.view(eye, C.right, C.up, C.fwd));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb); gl.viewport(0, 0, this.SM, this.SM); gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.cullFace(gl.FRONT);
    this.drawLists(this.lists(scene, st), this.lvp, true);
    gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /**
   * Renders the moment `st` of `scene` through camera `cam` into rectangle r = {x, y, w, h} (pixels,
   * top left) of the canvas. scene: {parts, sky, light, fog, exposure}; st: {key, time, vehicle:
   * {parts, model, inv}, dyn, flames: parts, puffs: {data, n}, spots, flame: {pos, k}, frost, thrust, scorch}.
   */
  view(scene, st, cam, r) {
    const gl = this.gl, W = this.W, H = this.H;
    const C = camera(cam, r.w, r.h), S = scene.sky, L = scene.light, ex = (scene.exposure || 1) * (cam.exposure || 1);
    const Fg = { ...scene.fog, d: scene.fog.d * (cam.fog ?? 1) };
    const vx = Math.round(r.x), vy = Math.round(H - r.y - r.h), vw = Math.round(r.w), vh = Math.round(r.h);
    const lists = this.lists(scene, st);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(vx, vy, vw, vh); gl.viewport(vx, vy, vw, vh);
    // depth for the soft edges of the smoke
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthFb);
    gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.cullFace(gl.BACK);
    this.drawLists(lists, C.vp, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const sk = this.P.sky; gl.useProgram(sk.p);
    gl.uniform3fv(sk.u.uR, C.right); gl.uniform3fv(sk.u.uU, C.up); gl.uniform3fv(sk.u.uF, C.fwd);
    gl.uniform2f(sk.u.uTan, C.tanY * C.aspect, C.tanY); gl.uniform1f(sk.u.uExpo, ex);
    gl.uniform1f(sk.u.uStars, S.stars || 0); gl.uniform1f(sk.u.uDisc, S.disc || 0);
    gl.uniform3fv(sk.u.uZen, lin(S.zen)); gl.uniform3fv(sk.u.uHor, lin(S.hor)); gl.uniform3fv(sk.u.uLow, lin(S.low || S.hor));
    gl.uniform3fv(sk.u.uSunDir, v3.norm(S.sun || L.sun)); gl.uniform3fv(sk.u.uGlow, lin(S.glow || '#000000')); gl.uniform3fv(sk.u.uCloud, lin(S.cloud || S.hor));
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the solid world
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    const sun = v3.norm(L.sun), sunCol = lin(L.sunCol).map(c => c * (L.sunK ?? 1));
    const sky = lin(L.sky).map(c => c * (L.amb ?? 1)), gnd = lin(L.gnd).map(c => c * (L.amb ?? 1)), fogCol = lin(Fg.col);
    const sp = [...(scene.spots || []), ...(st.spots || [])].slice(0, 8), A = new Float32Array(32), B = new Float32Array(32);
    sp.forEach((s, i) => { A.set([s[0], s[1], s[2], s[3]], i * 4); const c = lin(s[4]); B.set([c[0], c[1], c[2], s[5]], i * 4); });
    const gr = new Float32Array(8).fill(1); (st.groups || []).forEach((g, i) => { gr[i] = g; });
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.livery);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    const setU = P => {
      const u = P.u;
      gl.uniform3fv(u.uEye, C.eye); gl.uniform1f(u.uTime, st.time || 0); gl.uniform1f(u.uExpo, ex);
      gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunCol, sunCol); gl.uniform3fv(u.uSkyCol, sky); gl.uniform3fv(u.uGndCol, gnd);
      gl.uniform3fv(u.uFogCol, fogCol); gl.uniform2f(u.uFog, Fg.d, Fg.h || 0);
      gl.uniform3fv(u.uZen, lin(S.zen)); gl.uniform3fv(u.uHor, lin(S.hor));
      gl.uniform4fv(u.uSpot, A); gl.uniform4fv(u.uSpotC, B); gl.uniform1i(u.uNSpot, sp.length); gl.uniform1fv(u.uGroup, gr);
      gl.uniform1i(u.uLivery, 4); gl.uniform1f(u.uLiveryH, this.liveryH);
      gl.uniform1i(u.uShadow, 5); gl.uniform1f(u.uShadowOn, this.lvp ? 1 : 0); gl.uniform1f(u.uShadowTexel, 1 / this.SM);
      if (this.lvp) gl.uniformMatrix4fv(u.uLVP, false, this.lvp);
      gl.uniform1f(u.uFrost, st.frost || 0); gl.uniform1f(u.uThrust, st.thrust || 0); gl.uniform1f(u.uScorch, st.scorch ?? 1); gl.uniform1f(u.uWet, st.wet || 0);
    };
    this.drawLists(lists, C.vp, false, setU);
    gl.disable(gl.CULL_FACE);
    // smoke behind the fire, the fire, smoke in front of it
    const puffs = st.puffs && st.puffs.n ? this.sortPuffs(st.puffs, C.eye) : null;
    const fd = st.flame && st.flame.k > 0 ? v3.len(v3.sub(st.flame.pos, C.eye)) : 0;
    let split = puffs ? puffs.n : 0;
    if (puffs && fd) { split = 0; while (split < puffs.n && puffs.dist[split] > fd) split++; }
    const smoke = (from, to) => { if (puffs && to > from) this.drawPuffs(puffs, from, to, C, scene, st, ex); };
    scene = { ...scene, fog: Fg };
    smoke(0, split);
    if (st.flames && st.vehicle && st.flame && st.flame.k > 0) this.drawFlames(st, C, ex);
    smoke(split, puffs ? puffs.n : 0);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.SCISSOR_TEST);
    return C;
  }

  drawFlames(st, C, ex) {
    const gl = this.gl, F = this.P.flame, b = this.batch(st.flames, 'flame');
    if (!b.plume) return;
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
    gl.useProgram(F.p);
    gl.uniformMatrix4fv(F.u.uVP, false, C.vp); gl.uniformMatrix4fv(F.u.uModel, false, st.vehicle.model); gl.uniformMatrix4fv(F.u.uModelInv, false, st.vehicle.inv);
    gl.uniform3fv(F.u.uEye, C.eye); gl.uniform1f(F.u.uTime, st.time || 0); gl.uniform1f(F.u.uExpo, ex);
    gl.bindVertexArray(b.plume.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.mesh.plume.count, b.plume.n);
    gl.bindVertexArray(null); gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LESS);
  }

  /** Puffs far to near for this eye. puffs.data: 12 floats each (x, y, z, r, density, glow, seed, -, sun, sky, tint, -). */
  sortPuffs(p, eye) {
    const n = p.n, d = new Float32Array(n), idx = new Uint16Array(n);
    for (let i = 0; i < n; i++) { const o = i * 12; d[i] = Math.hypot(p.data[o] - eye[0], p.data[o + 1] - eye[1], p.data[o + 2] - eye[2]); idx[i] = i; }
    idx.sort((a, b) => d[b] - d[a]);
    const data = new Float32Array(n * 12), dist = new Float32Array(n);
    for (let i = 0; i < n; i++) { data.set(p.data.subarray(idx[i] * 12, idx[i] * 12 + 12), i * 12); dist[i] = d[idx[i]]; }
    return { data, dist, n };
  }

  drawPuffs(p, from, to, C, scene, st, ex) {
    const gl = this.gl, S = this.P.smoke, L = scene.light, Fg = scene.fog;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(S.p);
    gl.uniformMatrix4fv(S.u.uVP, false, C.vp); gl.uniform3fv(S.u.uEye, C.eye); gl.uniform3fv(S.u.uFwd, C.fwd);
    gl.uniform2f(S.u.uFrame, this.W, this.H); gl.uniform2f(S.u.uNF, C.near, C.far); gl.uniform1f(S.u.uPix, 2 * C.tanY / C.h);
    gl.uniform3fv(S.u.uSun, v3.norm(L.sun)); gl.uniform3fv(S.u.uSunCol, lin(L.sunCol).map(c => c * (L.sunK ?? 1)));
    gl.uniform3fv(S.u.uSkyCol, lin(L.sky).map(c => c * (L.amb ?? 1))); gl.uniform3fv(S.u.uGndCol, lin(L.gnd).map(c => c * (L.amb ?? 1)));
    gl.uniform3fv(S.u.uFogCol, lin(Fg.col)); gl.uniform2f(S.u.uFog, Fg.d, Fg.h || 0); gl.uniform1f(S.u.uExpo, ex); gl.uniform1f(S.u.uTime, st.time || 0);
    const f = st.flame || { pos: [0, 0, 0], k: 0 };
    gl.uniform4f(S.u.uFlame, f.pos[0], f.pos[1], f.pos[2], f.k * (f.light ?? 6)); gl.uniform3fv(S.u.uFlameCol, lin('#ff8a3a'));
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.uniform1i(S.u.uNoise, 6);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.depthTex); gl.uniform1i(S.u.uDepth, 7);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.puffBuf); gl.bufferData(gl.ARRAY_BUFFER, p.data.subarray(from * 12, to * 12), gl.DYNAMIC_DRAW);
    gl.bindVertexArray(this.puffVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }
}
