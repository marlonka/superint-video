// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * security-xray: the scanner. One WebGL2 renderer for every scene of the preset. A piece of
 * luggage is a set of solids in centimetres (boxes, rounded boxes, ellipsoids, cylinders), each
 * of one material, and the picture is what an X-ray machine with two energies makes of it: for
 * every pixel a ray goes through the bag and adds up, for each solid it crosses, the length of
 * its path times how strongly that material weakens a low and a high energy beam. Nothing is
 * shaded and nothing hides anything; where things overlap they darken each other. The display
 * turns the two sums into the operator's picture: the ratio of the two says what a thing is made
 * of (organic orange, mixed green, metal blue), the sum how much of it there is (pale to dark,
 * black where nothing came through). It can also show the picture in grey, as a negative, with
 * only organic or only metal in colour, the bag from outside, or lit on the dark as a 3D scan
 * is shown.
 *
 *   const S = stage(canvas, { width, height });          // in once()
 *   const bag = S.bag(build);                             // from bag.js, uploaded once
 *   const cam = S.scanner({ at: [x, z], span, roll });     // or S.orbit({ … }) for a 3D view
 *   S.render(cam, { bags: [{ bag, offset, rot, items }], look: { a, b, sweep, beam, loupe } });
 *   S.project(cam, [x, y, z]) → [px, py]                  // for the instruments
 *
 * Every frame is a pure function of its arguments: no state is carried from frame to frame.
 */
import { M, clamp, lin } from './m.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

// ---------------------------------------------------------------- materials

/**
 * How strongly each material weakens the beam, per centimetre: [low energy, high energy]. The
 * values are tuned for the display, in the order of the real ones: organic matter weakens both
 * energies about alike, metals weaken the low one far more.
 */
export const MAT = {
  air: [0, 0],
  outside: [0, 0],
  fabric: [0.055, 0.04],
  foam: [0.03, 0.022],
  paper: [0.17, 0.125],
  plastic: [0.21, 0.158],
  rubber: [0.25, 0.18],
  leather: [0.24, 0.175],
  water: [0.25, 0.18],
  food: [0.21, 0.155],
  wood: [0.12, 0.09],
  glass: [0.92, 0.42],
  alu: [1.08, 0.47],
  pcb: [0.95, 0.43],
  ferrite: [2.1, 0.8],
  cell: [3.2, 1.05],
  zinc: [11.5, 2.3],
  steel: [13.5, 2.5],
  brass: [13, 2.45],
  copper: [16, 2.75],
};

/** The display ramps of the three classes, light to dark, as stops [position, '#hex']. */
export const RAMPS = {
  organic: [[0, '#f6f3ee'], [0.12, '#f8dfc0'], [0.35, '#f3ad62'], [0.6, '#df7a24'], [0.8, '#9c4612'], [0.93, '#4a1d07'], [1, '#120805']],
  mixed: [[0, '#f3f5f0'], [0.12, '#dcefcc'], [0.35, '#9ed27e'], [0.6, '#4ea64a'], [0.8, '#23702f'], [0.93, '#0f3617'], [1, '#060d08']],
  metal: [[0, '#f1f4f8'], [0.12, '#d3e2fa'], [0.35, '#86aef0'], [0.6, '#3a6bd8'], [0.8, '#1c3d9c'], [0.93, '#0c1a4d'], [1, '#05070f']],
};
/** The class colours at middle density, for legends. */
export const CLASS_HEX = { organic: '#e8872d', mixed: '#4ea64a', metal: '#3a6bd8', opaque: '#0b0d10' };

function sampleRamp(stops, t) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, ca] = stops[i], [b, cb] = stops[i + 1];
  const k = clamp((t - a) / Math.max(b - a, 1e-6));
  const A = lin(ca), B = lin(cb);
  return A.map((v, j) => v + (B[j] - v) * k);
}
/** A ramp as a CSS gradient (for legends). */
export const rampCss = (name, dir = 'to right') => `linear-gradient(${dir}, ${RAMPS[name].map(([p, c]) => `${c} ${Math.round(p * 100)}%`).join(', ')})`;

// ---------------------------------------------------------------- shaders

// One instance per solid: its rigid frame (local to bag), half sizes, material and effects.
const VS_PRIM = HEAD + `
layout(location=0) in vec2 aC;
layout(location=1) in vec4 iR0;   // rows of the local-to-bag frame: rotation | translation
layout(location=2) in vec4 iR1;
layout(location=3) in vec4 iR2;
layout(location=4) in vec4 iS;    // half sizes x, y, z; corner radius
layout(location=5) in vec4 iM;    // mu low, mu high, type, item
layout(location=6) in vec4 iF;    // density (negative: hollow), grain amount, grain size, teeth per cm
uniform mat4 uVP;
uniform vec2 uPad;                // a pixel or two of margin around each solid, in clip units
uniform mat4 uBag;                // bag to world (rigid)
uniform sampler2D uItems;         // per item: (visible, selected, painted, -), (offset xyz, -)
flat out vec3 vI0; flat out vec3 vI1; flat out vec3 vI2; flat out vec3 vT;
flat out vec4 vS; flat out vec4 vM; flat out vec4 vF; flat out vec3 vItem;
void main() {
  int item = int(iM.w + 0.5);
  vec4 it0 = texelFetch(uItems, ivec2(item, 0), 0);
  vec4 it1 = texelFetch(uItems, ivec2(item, 1), 0);
  mat4 L = mat4(vec4(iR0.x, iR1.x, iR2.x, 0.0), vec4(iR0.y, iR1.y, iR2.y, 0.0), vec4(iR0.z, iR1.z, iR2.z, 0.0),
                vec4(iR0.w + it1.x, iR1.w + it1.y, iR2.w + it1.z, 1.0));
  mat4 Mf = uBag * L;
  mat3 R = mat3(Mf);
  mat3 Ri = transpose(R);
  vec3 t = Mf[3].xyz;
  vI0 = Ri[0]; vI1 = Ri[1]; vI2 = Ri[2]; vT = -(Ri * t);
  vS = iS; vM = iM; vF = iF; vItem = it0.xyz;
  if (it0.x <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 lo = vec2(1e9), hi = vec2(-1e9);
  bool behind = false;
  vec3 hs = iS.xyz + 0.02;
  for (int i = 0; i < 8; i++) {
    vec3 c = vec3((i & 1) == 0 ? -1.0 : 1.0, (i & 2) == 0 ? -1.0 : 1.0, (i & 4) == 0 ? -1.0 : 1.0) * hs;
    vec4 p = uVP * (Mf * vec4(c, 1.0));
    if (p.w <= 1e-4) { behind = true; break; }
    vec2 s = p.xy / p.w;
    lo = min(lo, s); hi = max(hi, s);
  }
  if (behind) { lo = vec2(-1.0); hi = vec2(1.0); }
  vec2 q = mix(lo - uPad, hi + uPad, aC);
  gl_Position = vec4(q, 0.0, 1.0);
}
`;

const FS_PRIM = HEAD + `
flat in vec3 vI0; flat in vec3 vI1; flat in vec3 vI2; flat in vec3 vT;
flat in vec4 vS; flat in vec4 vM; flat in vec4 vF; flat in vec3 vItem;
uniform mat4 uInvVP;
uniform vec4 uVp;                 // viewport x, y, w, h in px
uniform int uOrtho;
out vec4 o0;

float hsh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hsh(i), hsh(i + vec3(1, 0, 0)), f.x), mix(hsh(i + vec3(0, 1, 0)), hsh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hsh(i + vec3(0, 0, 1)), hsh(i + vec3(1, 0, 1)), f.x), mix(hsh(i + vec3(0, 1, 1)), hsh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec2 slab(float o, float d, float h) {
  if (abs(d) < 1e-7) return abs(o) <= h ? vec2(-1e9, 1e9) : vec2(1e9, -1e9);
  float a = (-h - o) / d, b = (h - o) / d;
  return vec2(min(a, b), max(a, b));
}
vec2 box(vec3 o, vec3 d, vec3 h) {
  vec2 x = slab(o.x, d.x, h.x), y = slab(o.y, d.y, h.y), z = slab(o.z, d.z, h.z);
  return vec2(max(max(x.x, y.x), z.x), min(min(x.y, y.y), z.y));
}
vec2 ellipsoid(vec3 o, vec3 d, vec3 r) {
  vec3 oo = o / r, dd = d / r;
  float a = dot(dd, dd), b = dot(oo, dd), c = dot(oo, oo) - 1.0;
  float h = b * b - a * c;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2((-b - h) / a, (-b + h) / a);
}
// a disc in 2D (centre c, radius r) along a 2D ray
vec2 disc2(vec2 o, vec2 d, vec2 c, float r) {
  vec2 oc = o - c;
  float a = dot(d, d);
  if (a < 1e-12) return dot(oc, oc) <= r * r ? vec2(-1e9, 1e9) : vec2(1e9, -1e9);
  float b = dot(oc, d), cc = dot(oc, oc) - r * r, h = b * b - a * cc;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2((-b - h) / a, (-b + h) / a);
}
vec2 cylinder(vec3 o, vec3 d, vec3 h) {
  vec2 a = disc2(o.xz / h.xz, d.xz / h.xz, vec2(0.0), 1.0);
  vec2 y = slab(o.y, d.y, h.y);
  return vec2(max(a.x, y.x), min(a.y, y.y));
}
vec2 uni(vec2 a, vec2 b) {
  if (a.x > a.y) return b; if (b.x > b.y) return a;
  return vec2(min(a.x, b.x), max(a.y, b.y));
}
// a box with its corners rounded in x and z
vec2 rbox(vec3 o, vec3 d, vec4 s) {
  float r = min(s.w, min(s.x, s.z));
  vec2 ox = vec2(o.x, o.z), dx = vec2(d.x, d.z);
  vec2 a = vec2(max(slab(ox.x, dx.x, s.x).x, slab(ox.y, dx.y, s.z - r).x), min(slab(ox.x, dx.x, s.x).y, slab(ox.y, dx.y, s.z - r).y));
  vec2 b = vec2(max(slab(ox.x, dx.x, s.x - r).x, slab(ox.y, dx.y, s.z).x), min(slab(ox.x, dx.x, s.x - r).y, slab(ox.y, dx.y, s.z).y));
  vec2 k = uni(a, b);
  k = uni(k, disc2(ox, dx, vec2(s.x - r, s.z - r), r));
  k = uni(k, disc2(ox, dx, vec2(-s.x + r, s.z - r), r));
  k = uni(k, disc2(ox, dx, vec2(s.x - r, -s.z + r), r));
  k = uni(k, disc2(ox, dx, vec2(-s.x + r, -s.z + r), r));
  vec2 y = slab(o.y, d.y, s.y);
  return vec2(max(k.x, y.x), min(k.y, y.y));
}

void main() {
  vec2 ndc = (gl_FragCoord.xy - uVp.xy) / uVp.zw * 2.0 - 1.0;
  vec4 p0 = uInvVP * vec4(ndc, -1.0, 1.0), p1 = uInvVP * vec4(ndc, 1.0, 1.0);
  vec3 ro = p0.xyz / p0.w, rd = normalize(p1.xyz / p1.w - ro);
  mat3 Ri = mat3(vI0, vI1, vI2);
  vec3 o = Ri * ro + vT, d = Ri * rd;
  // start the ray next to the solid: from 4 m away, single floats lose the edges of thin parts
  float t0 = -dot(o, d) / dot(d, d);
  o += d * t0;
  int type = int(vM.z + 0.5);
  vec2 t;
  if (type == 0) t = box(o, d, vS.xyz);
  else if (type == 1) t = ellipsoid(o, d, vS.xyz);
  else if (type == 2) t = cylinder(o, d, vS.xyz);
  else t = rbox(o, d, vS);
  if (uOrtho == 0) t.x = max(t.x, -t0);
  float chord = t.y - t.x;
  if (chord <= 0.0) discard;
  float dens = vF.x;
  vec3 mid = o + d * (0.5 * (t.x + t.y));
  if (vF.y > 0.0) {
    vec3 g = mid / max(vF.z, 1e-3);
    float n = vnoise(g) * 0.6 + vnoise(g * 2.13 + 3.7) * 0.4;
    dens *= max(0.0, 1.0 + vF.y * (n * 2.0 - 1.0));
  }
  if (vF.w > 0.0) dens *= step(0.5, fract(mid.y * vF.w));
  float c = chord * dens * vItem.x;
  // solids that weaken nothing are the bag's outside: their chord is its height, for the outside view
  float ghost = step(vM.x + vM.y, 0.0);
  o0 = vec4(vM.x * c, vM.y * c, vM.y * c * vItem.y, c * vItem.z * ghost);
}
`;

const VS_FULL = HEAD + `
layout(location=0) in vec2 aP;
void main() { gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }
`;

// the operator's picture
const FS_FINAL = HEAD + `
uniform sampler2D uAcc, uLoupeAcc, uRamp;
uniform vec2 uRes;
uniform vec3 uA0, uA1, uB0, uB1;   // display weights of state a and b: (colour, grey, negative), (organic, metal, outside)
uniform vec2 uC0, uC1;             // … and (glow, -): the colours lit on the dark, as a 3D scan is shown
uniform vec4 uSweep;               // screen normal xy, d (px), glow band (px): state b where dot(n, p) > d
uniform vec4 uBeam;                // screen normal xy, d (px), on: scanned where dot(n, p) < d
uniform vec4 uLoupe;               // centre px, radius px, on
uniform vec4 uKey;                 // the material key: x, y, w, h (px), 0 = none
uniform vec4 uLook;                // exposure, noise, sharpen, fade
uniform vec4 uLook2;               // selection dim, streaks, vignette, seed
uniform vec2 uShift;               // the image's travel on screen (px), so its grain travels with it
uniform float uCm;                 // centimetres per pixel (the outside view's slopes)
uniform vec3 uBg, uVoid, uPaint, uMark, uBeamCol;
out vec4 frag;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 rampAt(float row, float t) { return texture(uRamp, vec2(0.002 + clamp(t, 0.0, 1.0) * 0.996, (row + 0.5) / 4.0)).rgb; }
float density(vec2 a) { return 1.0 - exp(-(0.3 * max(a.x, 0.0) + 0.72 * max(a.y, 0.0)) * uLook.x); }
vec3 classW(vec2 a) {
  float R = max(a.x, 0.0) / max(a.y, 1e-3);
  float wO = 1.0 - smoothstep(1.62, 2.0, R);
  float wM = smoothstep(2.85, 3.6, R);
  return vec3(wO, max(0.0, 1.0 - wO - wM), wM);
}
vec3 colourOf(vec2 a) {
  float dn = density(a);
  vec3 w = classW(a);
  vec3 c = rampAt(0.0, dn) * w.x + rampAt(1.0, dn) * w.y + rampAt(2.0, dn) * w.z;
  return mix(uBg, c, smoothstep(0.0, 0.05, dn));
}
vec3 greyOf(vec2 a) {
  float g = exp(-(0.22 * max(a.x, 0.0) + 0.8 * max(a.y, 0.0)) * uLook.x * 0.95);
  return mix(vec3(0.004), uBg, pow(g, 1.15));
}
// the bag from outside: its height (the chord through its outside solids) lit from the upper left.
// The edges are rounded by reading the height at three widths, capped, so a step becomes a slope;
// fine relief (ribs, a lock) comes from the height close by. A soft shadow falls below right.
vec2 gUv, gPx;
float hAt(vec2 o) { return texture(uAcc, gUv + o * gPx).w; }
vec2 slope(float r, float cap) {
  return vec2(min(hAt(vec2(r, 0.0)), cap) - min(hAt(vec2(-r, 0.0)), cap), min(hAt(vec2(0.0, r)), cap) - min(hAt(vec2(0.0, -r)), cap)) / (2.0 * r * uCm);
}
vec3 outside(float h) {
  float R = 3.0 / max(uCm, 1e-4);
  vec2 g = (slope(R, 2.6) + slope(R * 0.6, 2.6) + slope(R * 0.3, 2.6)) / 3.0;
  vec2 f = vec2(hAt(vec2(1.5, 0.0)) - hAt(vec2(-1.5, 0.0)), hAt(vec2(0.0, 1.5)) - hAt(vec2(0.0, -1.5))) / (3.0 * uCm);
  g += f * min(1.0, 1.6 / max(length(f), 1e-3)) * 0.6;
  vec3 n = normalize(vec3(-g, 1.0));
  vec3 L = normalize(vec3(-0.55, 0.6, 0.75));
  float dif = max(dot(n, L), 0.0), spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
  vec3 face = uPaint * (0.34 + 0.78 * dif) + vec3(0.2) * spec;
  float on = smoothstep(0.02, 0.25, h);
  float sh = smoothstep(0.02, 0.6, hAt(vec2(-1.0, 1.0) * clamp(0.25 / max(uCm, 1e-4), 2.0, 16.0)));
  vec3 ground = uBg * (1.0 - 0.18 * sh);
  return mix(ground, face, on);
}
vec3 glowOf(vec2 a) {
  float dn = density(a);
  vec3 w = classW(a);
  vec3 c = vec3(1.0, 0.42, 0.08) * w.x + vec3(0.25, 0.85, 0.3) * w.y + vec3(0.22, 0.48, 1.0) * w.z;
  return uVoid * 0.55 + c * pow(dn, 0.75) * 1.25 + vec3(0.9, 0.95, 1.0) * smoothstep(0.9, 1.0, dn) * 0.35;
}
vec3 display(vec4 a, vec3 wa, vec3 wb, vec2 wc) {
  vec3 col = vec3(0.0);
  float ws = dot(wa, vec3(1.0)) + dot(wb, vec3(1.0)) + wc.x;
  if (wc.x > 0.0) col += glowOf(a.xy) * wc.x;
  if (wa.x > 0.0) col += colourOf(a.xy) * wa.x;
  vec3 gr = greyOf(a.xy);
  if (wa.y > 0.0) col += gr * wa.y;
  if (wa.z > 0.0) col += (uBg + vec3(0.004) - gr) * wa.z;
  if (wb.x > 0.0 || wb.y > 0.0) {
    vec3 w = classW(a.xy);
    vec3 c = colourOf(a.xy);
    vec3 pale = mix(uBg, gr, 0.55);
    float dn = density(a.xy);
    if (wb.x > 0.0) col += mix(pale, c, smoothstep(0.35, 0.9, w.x) * step(0.0, dn)) * wb.x;
    if (wb.y > 0.0) col += mix(pale, c, smoothstep(0.35, 0.9, w.z + 0.6 * smoothstep(0.92, 0.985, dn))) * wb.y;
  }
  if (wb.z > 0.0) col += outside(a.w) * wb.z;
  return col / max(ws, 1e-3);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 p = vec2(fc.x, uRes.y - fc.y);          // px, top-left origin
  vec2 uv = fc / uRes;
  vec2 px = 1.0 / uRes;
  gUv = uv; gPx = px;

  bool inLoupe = uLoupe.w > 0.5 && distance(p, uLoupe.xy) < uLoupe.z;
  vec4 a; vec4 blur;
  if (inLoupe) {
    vec2 lp = (p - uLoupe.xy) / uLoupe.z * 0.5 + 0.5;
    vec2 luv = vec2(lp.x, 1.0 - lp.y);
    vec2 lpx = 1.0 / vec2(textureSize(uLoupeAcc, 0));
    a = texture(uLoupeAcc, luv);
    blur = 0.25 * (texture(uLoupeAcc, luv + vec2(lpx.x, 0.0) * 1.5) + texture(uLoupeAcc, luv - vec2(lpx.x, 0.0) * 1.5) + texture(uLoupeAcc, luv + vec2(0.0, lpx.y) * 1.5) + texture(uLoupeAcc, luv - vec2(0.0, lpx.y) * 1.5));
  } else {
    a = texture(uAcc, uv);
    blur = 0.25 * (texture(uAcc, uv + vec2(px.x, 0.0) * 1.5) + texture(uAcc, uv - vec2(px.x, 0.0) * 1.5) + texture(uAcc, uv + vec2(0.0, px.y) * 1.5) + texture(uAcc, uv - vec2(0.0, px.y) * 1.5));
  }
  // the detector: a little soft, then sharpened as scanners do, and noisy where little comes through
  a += (a - blur) * uLook.z;
  a.xy = max(a.xy, vec2(0.0));
  vec2 gp = floor(p - uShift);
  float n = hash12(gp + uLook2.w) - 0.5;
  a.xy *= 1.0 + n * uLook.y * (0.6 + 0.25 * a.y);
  a.xy += n * uLook.y * 0.05;

  // two states, divided by the sweep
  float s = dot(uSweep.xy, p) - uSweep.z;
  float k = step(0.0, s);
  vec2 wc = mix(uC0, uC1, k);
  vec3 col = display(a, mix(uA0, uA1, k), mix(uB0, uB1, k), wc);

  // what is selected stays, the rest steps back
  if (uLook2.x > 0.0) {
    float f = clamp(a.z / max(a.y, 1e-4), 0.0, 1.0);
    vec3 back = mix(mix(uBg, uVoid * 0.55, wc.x), col, 0.28);
    col = mix(col, mix(back, col, smoothstep(0.15, 0.6, f)), uLook2.x);
  }

  // detector rows: each row of the array has its own small gain
  vec2 along = uBeam.xy;
  float row = floor(dot(p, vec2(-along.y, along.x)) / 2.0);
  col *= 1.0 + (hash12(vec2(row, 7.0)) - 0.5) * uLook2.y;

  // the line of the beam: scanned on one side, nothing yet on the other
  if (uBeam.w > 0.5) {
    float b = dot(uBeam.xy, p) - uBeam.z;
    vec3 voidc = uVoid * (0.9 + 0.1 * uv.y);
    col = mix(col, voidc, step(0.0, b));
    col += uBeamCol * (exp(-abs(b) / 1.2) * 0.9 + exp(-max(b, 0.0) / 26.0) * step(0.0, b) * 0.18);
  }

  // the sweep's band of light
  if (uSweep.w > 0.0) col = mix(col, uMark, exp(-abs(s) / uSweep.w) * 0.85);

  // the material key: what the two energies say (across) and how much there is (up)
  if (uKey.z > 0.0 && p.x > uKey.x && p.x < uKey.x + uKey.z && p.y > uKey.y && p.y < uKey.y + uKey.w) {
    vec2 q = (p - uKey.xy) / uKey.zw;
    float R = mix(1.2, 4.2, q.x);
    float dn = q.y;
    float ah = -log(max(1.0 - dn * 0.985, 1e-3)) / max(uLook.x, 1e-3) / (0.3 * R + 0.72);
    col = colourOf(vec2(ah * R, ah));
  }

  // the monitor
  vec2 vc = uv - 0.5;
  col *= 1.0 - uLook2.z * dot(vc, vc) * 1.2;
  col = mix(col, uVoid * 0.6, uLook.w);
  frag = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
}
`;

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('xray: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('xray: EXT_color_buffer_float is not available');
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_float_blend');
  return gl;
}
function program(gl, vs, fs, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`xray ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`xray ${name}: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}
function tex(gl, w, h, fmt, filter = gl.LINEAR) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

// ---------------------------------------------------------------- display modes

const MODES = { colour: 0, grey: 1, negative: 2, organic: 3, metal: 4, outside: 5, glow: 6 };
/** Display weights: a mode name or an object of names to weights ({ colour: 0.5, grey: 0.5 }). */
export function display(m) {
  const w = [0, 0, 0, 0, 0, 0, 0];
  if (typeof m === 'string') w[MODES[m]] = 1; else for (const [k, v] of Object.entries(m || { colour: 1 })) w[MODES[k]] += v;
  return w;
}

const DEFAULT_LOOK = {
  bg: '#f4f4f1', void: '#161b1e', paint: '#2f6f86', mark: '#e3156b', beamCol: '#ffffff',
  exposure: 1, noise: 0.05, sharpen: 0.55, fade: 0, dim: 0, streaks: 0.022, vignette: 0.16,
};

// ---------------------------------------------------------------- the scanner

/** The renderer for one scene; make it in `once()`. */
export function stage(canvas, { width: W, height: H, seed = 'xray' } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const u = Math.min(W, H) / 100;
  const F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
  const P = { prim: program(gl, VS_PRIM, FS_PRIM, 'solids'), final: program(gl, VS_FULL, FS_FINAL, 'display') };
  const seedN = [...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000;

  const unitBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const fboOf = (t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; };
  const tAcc = tex(gl, W, H, gl.RGBA32F, gl.NEAREST), fAcc = fboOf(tAcc);
  const LS = Math.round(Math.min(W, H) * 0.5);
  const tLoupe = tex(gl, LS, LS, gl.RGBA32F, gl.NEAREST), fLoupe = fboOf(tLoupe);
  const blendable = !!gl.getExtension('EXT_float_blend');
  // without float blending, fall back to half floats (blendable everywhere)
  let accA = tAcc, accF = fAcc, loupeT = tLoupe, loupeF = fLoupe;
  if (!blendable) {
    accA = tex(gl, W, H, gl.RGBA16F, gl.NEAREST); accF = fboOf(accA);
    loupeT = tex(gl, LS, LS, gl.RGBA16F, gl.NEAREST); loupeF = fboOf(loupeT);
  }
  // nearest filtering on float targets; the display samples between them itself
  for (const t of [accA, loupeT]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }

  const rampTex = (() => {
    const N = 256, rows = ['organic', 'mixed', 'metal', 'metal'];
    const data = new Uint8Array(N * 4 * 4);
    rows.forEach((name, r) => {
      for (let i = 0; i < N; i++) {
        const c = sampleRamp(RAMPS[name], i / (N - 1)).map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
        data.set([c[0], c[1], c[2], 255], (r * N + i) * 4);
      }
    });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, N, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  })();

  const S = { W, H, u, F, gl };

  /**
   * Upload a bag from bag.js ({ data, n, items }); returns it with its GPU buffers and an item
   * texture (visible, selected, painted; offset) that each frame may change.
   */
  S.bag = (b) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, unitBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * 24), gl.STATIC_DRAW);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 96, i * 16); gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    const NI = 128;
    const itemTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, itemTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, NI, 2);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { ...b, vao, itemTex, NI, itemData: new Float32Array(NI * 2 * 4) };
  };

  /**
   * The scanner's own view: straight through the bag from below, without perspective. `at`
   * [x, z] is the world point in the middle of the frame, `span` the centimetres across the
   * frame's shorter side, `roll` turns the picture (radians; π/2 runs the belt down the frame),
   * `shift` moves it (in half frames). With `side` the second view of a dual-view scanner:
   * through the bag from the side, `at` then [x, y]. `clip` [x, y, w, h] in px keeps a view
   * to its part of the screen, so two views can share one frame.
   */
  S.scanner = ({ at = [0, 0], span = 80, roll = 0, shift = [0, 0], side = false, clip = null } = {}) => {
    const up = side ? [0, 1, 0] : [Math.sin(roll), 0, -Math.cos(roll)];
    const eye = side ? [at[0], at[1], 400] : [at[0], 400, at[1]];
    const view = M.lookAt(eye, side ? [at[0], at[1], 0] : [at[0], 0, at[1]], up);
    const half = span / 2, ax = W / Math.min(W, H), ay = H / Math.min(W, H);
    const o = M.id();
    o[0] = 1 / (half * ax); o[5] = 1 / (half * ay); o[10] = -2 / 800; o[14] = -1;
    o[12] = shift[0]; o[13] = shift[1];
    const vp = M.mul(o, view);
    return { ortho: true, view, proj: o, vp, inv: M.invert(vp), px: Math.min(W, H) / span, span, roll, at, side, clip };
  };
  /**
   * A scanner view that fits a stretch of belt into a box on screen: `center` [x, z] and
   * `size` [along, across] in cm (side view: [x, y] and [along, up]), `rect` [x, y, w, h] in
   * px; `roll` π/2 or −π/2 stands the belt upright. Returns the camera.
   */
  S.fit = (center, size, rect, { roll = 0, side = false, clip = null, zoom = 1 } = {}) => {
    const upright = Math.abs(Math.sin(roll)) > 0.7;
    const sw = upright ? size[1] : size[0], sh = upright ? size[0] : size[1];
    const px = Math.min(rect[2] / sw, rect[3] / sh) * zoom;
    const cx = rect[0] + rect[2] / 2, cy = rect[1] + rect[3] / 2;
    return S.scanner({ at: center, span: Math.min(W, H) / px, roll, side, clip, shift: [(cx - W / 2) / (W / 2), -(cy - H / 2) / (H / 2)] });
  };
  /** A 3D view around the bag: orbits `at` at azimuth `az` and elevation `el`, `dist` cm away. */
  S.orbit = ({ at = [0, 0, 0], az = 0, el = 0.5, dist = 200, fov = 30, shift = [0, 0], roll = 0 } = {}) => {
    const eye = [at[0] + dist * Math.sin(az) * Math.cos(el), at[1] + dist * Math.sin(el), at[2] + dist * Math.cos(az) * Math.cos(el)];
    const fwd = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]];
    let up = [0, 1, 0];
    if (Math.abs(el) > 1.45) up = [-Math.sin(az), 0, -Math.cos(az)];
    if (roll) { const f = Math.hypot(...fwd); const k = fwd.map(v => v / f); const c = Math.cos(roll), s = Math.sin(roll); const cr = [k[1] * up[2] - k[2] * up[1], k[2] * up[0] - k[0] * up[2], k[0] * up[1] - k[1] * up[0]]; up = up.map((v, i) => v * c + cr[i] * s); }
    const view = M.lookAt(eye, at, up);
    const proj = M.persp(fov * Math.PI / 180, W / H, Math.max(1, dist * 0.05), dist * 4);
    proj[8] = -shift[0]; proj[9] = -shift[1];
    const vp = M.mul(proj, view);
    return { ortho: false, view, proj, vp, inv: M.invert(vp), eye, at, dist, fov, px: (H / 2) / Math.tan(fov * Math.PI / 360) / dist };
  };

  /** A world point on screen: [x, y] in px (top-left origin) and w. */
  S.project = (cam, p) => {
    const m = cam.vp;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / w * 0.5 + 0.5) * W, (1 - (y / w * 0.5 + 0.5)) * H, w];
  };
  /** For the scanner's views: the belt point [x, z] (side view: [x, y]) under screen point [px, py]. */
  S.toWorld = (cam, px, py) => {
    const p = M.point(cam.inv, [px / W * 2 - 1, 1 - py / H * 2, 0]);
    return [p[0], cam.side ? p[1] : p[2]];
  };
  S.box = (x, y, w, h) => {
    const x0 = clamp(x, 0, W), y0 = clamp(y, 0, H), x1 = clamp(x + w, 0, W), y1 = clamp(y + h, 0, H);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.max(1, Math.round(x1 - x0)), h: Math.max(1, Math.round(y1 - y0)) };
  };

  // the pose of a bag in the world: translation and turn about its own centre
  const poseOf = (o) => {
    let m = M.T(...(o.offset || [0, 0, 0]));
    const r = o.rot || [0, 0, 0];
    if (r[1]) m = M.mul(m, M.RY(r[1]));
    if (r[0]) m = M.mul(m, M.RX(r[0]));
    if (r[2]) m = M.mul(m, M.RZ(r[2]));
    return m;
  };
  /** Where a point of a bag (bag coordinates) lands in the world for a pose { offset, rot }. */
  S.place = (o, p) => M.point(poseOf(o), p);

  /**
   * The box on screen around one item of a bag (by name or index), for markers. Uses the
   * corners of its solids, moved by the item's offset in `o.items`.
   */
  S.itemBox = (cam, o, id) => {
    const b = o.bag, k = typeof id === 'number' ? id : b.index[id];
    const it = b.items[k]; if (!it) return null;
    const off = (o.items && o.items[it.name] && o.items[it.name].offset) || [0, 0, 0];
    const pose = poseOf(o);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of it.corners) {
      const w = M.point(pose, [c[0] + off[0], c[1] + off[1], c[2] + off[2]]);
      const s = S.project(cam, w);
      x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };

  const setItems = (o) => {
    const b = o.bag, d = b.itemData;
    d.fill(0);
    const def = o.items?.all || {};
    for (let k = 0; k < b.items.length && k < b.NI; k++) {
      const it = b.items[k], s = { ...def, ...(o.items?.[it.name] || {}) };
      d[k * 4] = s.visible ?? 1; d[k * 4 + 1] = s.selected ?? 0; d[k * 4 + 2] = s.paint ?? it.paint ?? 0;
      const off = s.offset || [0, 0, 0];
      d[(b.NI + k) * 4] = off[0]; d[(b.NI + k) * 4 + 1] = off[1]; d[(b.NI + k) * 4 + 2] = off[2];
    }
    gl.bindTexture(gl.TEXTURE_2D, b.itemTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, b.NI, 2, gl.RGBA, gl.FLOAT, d);
  };

  const drawBags = (cam, bags, vp, inv, viewport) => {
    const U = P.prim.U;
    if (cam.clip) { const [x, y, w, h] = cam.clip; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x), Math.round(H - y - h), Math.round(w), Math.round(h)); }
    gl.useProgram(P.prim.p);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniformMatrix4fv(U.uInvVP, false, inv);
    gl.uniform4f(U.uVp, ...viewport);
    gl.uniform2f(U.uPad, 4 / viewport[2], 4 / viewport[3]);
    gl.uniform1i(U.uOrtho, cam.ortho ? 1 : 0);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
    for (const o of bags) {
      if (!o || !o.bag) continue;
      setItems(o);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.bag.itemTex); gl.uniform1i(U.uItems, 0);
      gl.uniformMatrix4fv(U.uBag, false, poseOf(o));
      gl.bindVertexArray(o.bag.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.bag.n);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  };

  /**
   * Draw a frame through one camera or a list of them (views with their `clip`). `bags`:
   * [{ bag, offset: [x, y, z], rot: [rx, ry, rz], items: { name: {
   * visible (0–1, fades its density), selected, paint, offset } , all: {…} } }]. `look`: { a, b (display modes, see
   * display()), sweep: { n: [x, y], d, glow } in px, beam: { n, d } in px (scanned where
   * n·p < d), loupe: { x, y, r, at: [x, z], zoom }, key: [x, y, w, h], shift: [x, y], and the
   * colours and amounts of DEFAULT_LOOK }.
   */
  S.render = (cams, { bags = [], look = {}, time = 0 } = {}) => {
    const L = { ...DEFAULT_LOOK, ...look };
    const list = Array.isArray(cams) ? cams : [cams], cam = list[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, accF);
    gl.viewport(0, 0, W, H);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    for (const c of list) drawBags(c, bags, c.vp, c.inv, [0, 0, W, H]);

    // the loupe: the same bags again through a narrower camera
    const lo = L.loupe;
    if (lo && lo.show !== 0 && cam.ortho) {
      const z = S.scanner({ at: lo.at, span: (2 * lo.r / cam.px) / (lo.zoom || 3), roll: cam.roll });
      // a square viewport: the loupe camera must be square too
      const half = z.span / 2, view = z.view, o = M.id();
      o[0] = 1 / half; o[5] = 1 / half; o[10] = -2 / 800; o[14] = -1;
      const vp = M.mul(o, view);
      gl.bindFramebuffer(gl.FRAMEBUFFER, loupeF);
      gl.viewport(0, 0, LS, LS);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      drawBags({ ortho: true }, bags, vp, M.invert(vp), [0, 0, LS, LS]);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const Fp = P.final, V = Fp.U;
    gl.useProgram(Fp.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, accA); gl.uniform1i(V.uAcc, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, loupeT); gl.uniform1i(V.uLoupeAcc, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rampTex); gl.uniform1i(V.uRamp, 2);
    gl.uniform2f(V.uRes, W, H);
    const A = display(L.a ?? L.mode ?? 'colour'), B = display(L.b ?? L.a ?? L.mode ?? 'colour');
    gl.uniform3f(V.uA0, A[0], A[1], A[2]); gl.uniform3f(V.uB0, A[3], A[4], A[5]);
    gl.uniform3f(V.uA1, B[0], B[1], B[2]); gl.uniform3f(V.uB1, B[3], B[4], B[5]);
    gl.uniform2f(V.uC0, A[6], 0); gl.uniform2f(V.uC1, B[6], 0);
    const sw = L.sweep;
    if (sw) { const n = sw.n || [1, 0], l = Math.hypot(n[0], n[1]) || 1; gl.uniform4f(V.uSweep, n[0] / l, n[1] / l, sw.d ?? 0, sw.glow ?? 0); } else gl.uniform4f(V.uSweep, 1, 0, 1e9, 0);
    const bm = L.beam;
    if (bm && bm.show !== 0) { const n = bm.n || [1, 0], l = Math.hypot(n[0], n[1]) || 1; gl.uniform4f(V.uBeam, n[0] / l, n[1] / l, bm.d ?? W, 1); } else gl.uniform4f(V.uBeam, (bm?.n || [1, 0])[0], (bm?.n || [1, 0])[1], 1e9, 0);
    if (lo && lo.show !== 0 && cam.ortho) gl.uniform4f(V.uLoupe, lo.x, lo.y, lo.r, 1); else gl.uniform4f(V.uLoupe, 0, 0, 0, 0);
    const key = L.key || [0, 0, 0, 0];
    gl.uniform4f(V.uKey, key[0], key[1], key[2], key[3]);
    gl.uniform4f(V.uLook, L.exposure, L.noise, L.sharpen, clamp(L.fade));
    gl.uniform4f(V.uLook2, L.dim, L.streaks, L.vignette, seedN);
    gl.uniform2f(V.uShift, ...(L.shift || [0, 0]));
    gl.uniform1f(V.uCm, 1 / cam.px);
    gl.uniform3fv(V.uBg, lin(L.bg)); gl.uniform3fv(V.uVoid, lin(L.void)); gl.uniform3fv(V.uPaint, lin(L.paint));
    gl.uniform3fv(V.uMark, lin(L.mark)); gl.uniform3fv(V.uBeamCol, lin(L.beamCol));
    gl.bindVertexArray(fullVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };

  /**
   * What the scanner measures along one ray, computed on the CPU from the same solids:
   * [low, high] for screen point [x, y] (px). For profiles and readings.
   */
  S.sample = (cam, bags, x, y) => {
    const ndc = [x / W * 2 - 1, 1 - y / H * 2];
    const p0 = M.point(cam.inv, [ndc[0], ndc[1], -1]), p1 = M.point(cam.inv, [ndc[0], ndc[1], 1]);
    const rd = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(...rd);
    rd[0] /= l; rd[1] /= l; rd[2] /= l;
    let lo = 0, hi = 0;
    for (const o of bags) {
      if (!o || !o.bag) continue;
      const pose = poseOf(o), inv = M.invert(pose);
      const ro = M.point(inv, p0), dd = M.dir(inv, rd);
      const r = traceBag(o, ro, dd, cam.ortho);
      lo += r[0]; hi += r[1];
    }
    return [lo, hi];
  };

  return S;
}

// ---------------------------------------------------------------- the same solids on the CPU

function slabJ(o, d, h) {
  if (Math.abs(d) < 1e-9) return Math.abs(o) <= h ? [-1e9, 1e9] : [1e9, -1e9];
  const a = (-h - o) / d, b = (h - o) / d;
  return [Math.min(a, b), Math.max(a, b)];
}
function discJ(ox, oz, dx, dz, cx, cz, r) {
  const px = ox - cx, pz = oz - cz, a = dx * dx + dz * dz;
  if (a < 1e-14) return px * px + pz * pz <= r * r ? [-1e9, 1e9] : [1e9, -1e9];
  const b = px * dx + pz * dz, c = px * px + pz * pz - r * r, h = b * b - a * c;
  if (h < 0) return [1e9, -1e9];
  const s = Math.sqrt(h);
  return [(-b - s) / a, (-b + s) / a];
}
const uniJ = (a, b) => (a[0] > a[1] ? b : b[0] > b[1] ? a : [Math.min(a[0], b[0]), Math.max(a[1], b[1])]);
const isect = (a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
function chordJ(type, o, d, s) {
  if (type === 0) return isect(isect(slabJ(o[0], d[0], s[0]), slabJ(o[1], d[1], s[1])), slabJ(o[2], d[2], s[2]));
  if (type === 1) {
    const oo = [o[0] / s[0], o[1] / s[1], o[2] / s[2]], dd = [d[0] / s[0], d[1] / s[1], d[2] / s[2]];
    const a = dd[0] * dd[0] + dd[1] * dd[1] + dd[2] * dd[2], b = oo[0] * dd[0] + oo[1] * dd[1] + oo[2] * dd[2], c = oo[0] * oo[0] + oo[1] * oo[1] + oo[2] * oo[2] - 1;
    const h = b * b - a * c; if (h < 0) return [1e9, -1e9];
    const q = Math.sqrt(h); return [(-b - q) / a, (-b + q) / a];
  }
  if (type === 2) return isect(discJ(o[0] / s[0], o[2] / s[2], d[0] / s[0], d[2] / s[2], 0, 0, 1), slabJ(o[1], d[1], s[1]));
  const r = Math.min(s[3], s[0], s[2]);
  let k = isect(slabJ(o[0], d[0], s[0]), slabJ(o[2], d[2], s[2] - r));
  k = uniJ(k, isect(slabJ(o[0], d[0], s[0] - r), slabJ(o[2], d[2], s[2])));
  for (const [cx, cz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) k = uniJ(k, discJ(o[0], o[2], d[0], d[2], cx * (s[0] - r), cz * (s[2] - r), r));
  return isect(k, slabJ(o[1], d[1], s[1]));
}
function traceBag(o, ro, rd, ortho) {
  const b = o.bag, D = b.data;
  let lo = 0, hi = 0;
  for (let i = 0; i < b.n; i++) {
    const j = i * 24, item = b.items[D[j + 19]];
    const st = { ...(o.items?.all || {}), ...(o.items?.[item.name] || {}) };
    if ((st.visible ?? 1) <= 0) continue;
    const off = st.offset || [0, 0, 0];
    // into the solid's frame: rows of R, then its translation (with the item's offset)
    const t = [D[j + 3] + off[0], D[j + 7] + off[1], D[j + 11] + off[2]];
    const q = [ro[0] - t[0], ro[1] - t[1], ro[2] - t[2]];
    const lo3 = [D[j] * q[0] + D[j + 4] * q[1] + D[j + 8] * q[2], D[j + 1] * q[0] + D[j + 5] * q[1] + D[j + 9] * q[2], D[j + 2] * q[0] + D[j + 6] * q[1] + D[j + 10] * q[2]];
    const ld = [D[j] * rd[0] + D[j + 4] * rd[1] + D[j + 8] * rd[2], D[j + 1] * rd[0] + D[j + 5] * rd[1] + D[j + 9] * rd[2], D[j + 2] * rd[0] + D[j + 6] * rd[1] + D[j + 10] * rd[2]];
    const c = chordJ(D[j + 18], lo3, ld, [D[j + 12], D[j + 13], D[j + 14], D[j + 15]]);
    if (!ortho) c[0] = Math.max(c[0], 0);
    const len = c[1] - c[0];
    if (len <= 0) continue;
    const dens = D[j + 20] * (st.visible ?? 1);
    lo += D[j + 16] * len * dens; hi += D[j + 17] * len * dens;
  }
  return [lo, hi];
}
