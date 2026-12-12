// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * found-footage medium: a camcorder tape, recorded at night in an empty building.
 *
 * Two passes make every frame. The camera: a ray marcher walks the building in metres (a car
 * park, a service corridor, a lift lobby, `SPACES`), lit only by its fluorescent fittings, each of
 * which can be on, off or flickering (`lit`, one level per fitting along the way). Concrete,
 * paint, linoleum, steel and paper get their own surfaces; wet patches on the car park floor
 * mirror the tubes; signs, notices and displays are decals painted from an atlas canvas
 * (`signs.js`). The camcorder sees it through a cheap wide lens, with auto exposure (`expo`), a
 * colour cast from the tubes (`wb`) and auto focus (`blur`), and records it at a low resolution.
 * The tape: the recording goes through the deck the way a home video does: luma bandwidth with
 * the edge-enhancement halo, chroma smeared and late to the right, time-base jitter, flagging at
 * the top, the head-switching tear at the bottom, noise that grows with the camera's gain,
 * dropouts, a tracking band when the tape is worn, CCD smear under bright lights, snow when the
 * tape runs out. The overlay (the camcorder's display and its title generator, `osd.js`) is
 * recorded into the signal before the tape degrades it, as a camcorder records its date.
 *
 * `Tape` holds one scene's frame: `begin(time, {...})` sets the camera and the building,
 * `decal()` puts signs up, `og` is the overlay canvas, `print({...})` records and plays it back.
 * Every function is a pure function of the time and its arguments.
 */

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * t),
};
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));

/** Seeded generator (mulberry32 over a string hash). */
export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashF = (seed, i) => { const r = rng(`${seed}:${i}`); return r(); };
/** Smooth value noise in -1..1 along x, seeded. */
export function wobble(seed, x) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return (hashF(seed, i) * (1 - s) + hashF(seed, i + 1) * s) * 2 - 1;
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const store = new Map();
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

/** The building's spaces. */
export const SPACES = { carpark: 0, corridor: 1, lobby: 2 };
const AXES = { '+x': 1, '-x': -1, '+y': 2, '-y': -2, '+z': 3, '-z': -3 };

// ---------------------------------------------------------------- the camera: the building

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const SCENE = `#version 300 es
precision highp float;
uniform vec2 R;
uniform vec3 cp;
uniform mat3 cm;
uniform float fov, T, expo, haze, wet, letter, lamp;
uniform int space;
uniform float lit[32];
uniform vec3 wb;
uniform vec4 X;
uniform sampler2D A;
uniform vec4 dP[16], dS[16], dU[16];
uniform int dn;
uniform vec4 FK, DR, PL;
uniform vec3 PC;
out vec4 o;

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float box(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float lv(float k){ return lit[int(mod(k, 32.))]; }
float gT = 1.;
float lodAt(float texPerM){ return max(0., log2(gT * 2. * fov / R.y * texPerM)); }

// the car park: an aisle along z between rows of pillars, bays beyond them, beams every 7.5 m,
// battens hung below the beams in three rows
vec2 mCar(vec3 p){
  float d = p.y, m = 1.;
  float c = 2.68 - p.y; if (c < d) { d = c; m = 2.; }
  float w = 8.4 - abs(p.x); if (w < d) { d = w; m = 3.; }
  float e = X.x - p.z; if (e < d) { d = e; m = 6.; }
  float s = p.z - X.y; if (s < d) { d = s; m = 3.; }
  float bz = p.z - 7.5 * floor(p.z / 7.5 + .5);
  float b = box(vec3(p.x, p.y - 2.47, bz), vec3(9., .22, .21)); if (b < d) { d = b; m = 2.; }
  float pl = box(vec3(abs(p.x) - 3.45, p.y - 1.2, bz), vec3(.26, 1.3, .26)) - .012; if (pl < d) { d = pl; m = 4.; }
  float fz = p.z - 3.75 * (floor(p.z / 3.75) + .5);
  float fx = p.x - 5.6 * clamp(floor(p.x / 5.6 + .5), -1., 1.);
  float f = box(vec3(fx, p.y - 2.15, fz), vec3(.085, .05, .62)); if (f < d) { d = f; m = 5.; }
  return vec2(d, m);
}
// the service corridor: 2.5 m wide, doors set into the walls every 6 m, side to side
vec2 mCor(vec3 p){
  float d = p.y, m = 1.;
  float c = 2.6 - p.y; if (c < d) { d = c; m = 2.; }
  float k = floor(p.z / 6. + .5), wz = p.z - 6. * k, sd = mod(k, 2.) < .5 ? 1. : -1.;
  float w = 1.25 - abs(p.x);
  float rc = box(vec3(p.x - sd * 1.37, p.y - 1.05, wz), vec3(.12, 1.05, .52));
  w = max(w, -rc);
  if (w < d) { d = w; m = 3.; }
  float e = X.x - p.z; if (e < d) { d = e; m = 6.; }
  float s = p.z - X.y; if (s < d) { d = s; m = 6.; }
  return vec2(d, m);
}
// the lift lobby: a room with two lift doors in its far wall
vec2 mLob(vec3 p){
  float d = p.y, m = 1.;
  float c = 2.7 - p.y; if (c < d) { d = c; m = 2.; }
  float w = 2.8 - abs(p.x); if (w < d) { d = w; m = 3.; }
  float e = X.x - p.z;
  float dr = box(vec3(abs(p.x) - 1.3, p.y - 1.05, p.z - X.x), vec3(.52, 1.05, .05));
  e = max(e, -dr); if (e < d) { d = e; m = 6.; }
  float s = p.z - X.y; if (s < d) { d = s; m = 3.; }
  return vec2(d, m);
}
vec2 map(vec3 p){ return space == 0 ? mCar(p) : space == 1 ? mCor(p) : mLob(p); }
vec3 nrm(vec3 p){ vec2 e = vec2(.0015, 0.);
  return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x)); }
vec2 march(vec3 ro, vec3 rd, float far, int n){
  float t = .02;
  for (int i = 0; i < 140; i++) { if (i >= n) break; vec2 h = map(ro + rd * t); if (h.x < .0012 * t) return vec2(t, h.y); t += h.x * .95; if (t > far) break; }
  return vec2(-1., 0.);
}
float shadow(vec3 ro, vec3 rd, float far){
  float r = 1., t = .04;
  for (int i = 0; i < 28; i++) { if (t > far) break; float h = map(ro + rd * t).x; r = min(r, 6. * h / t); t += clamp(h, .03, .4); if (r < .02) break; }
  return clamp(r, 0., 1.);
}
float occl(vec3 p, vec3 n){ float s = 0., w = 1.; for (int i = 1; i <= 4; i++) { float h = .05 * float(i * i); s += w * (h - map(p + n * h).x); w *= .55; } return clamp(1. - 1.5 * s, 0., 1.); }

// one fitting's light at p: a tube of length 2a along z from c, opal diffuser facing down
vec3 TUBE = vec3(.92, 1., .9);
float fit(vec3 p, vec3 n, vec3 c, float a){
  float s = 0.;
  for (int i = 0; i < 2; i++) {
    vec3 v = c + vec3(0., 0., (float(i) - .5) * a) - p; float d2 = max(dot(v, v), .02); vec3 l = v * inversesqrt(d2);
    s += max(dot(n, l), 0.) * (.25 + .75 * max(l.y, 0.)) / d2;
  }
  return s * .5;
}
vec3 light(vec3 p, vec3 n, bool sh){
  float E = 0.;
  if (space == 0) {
    float k0 = floor(p.z / 3.75), rp = clamp(floor(p.x / 5.6 + .5), -1., 1.);
    for (int j = -2; j <= 2; j++) for (int r = -1; r <= 1; r++) {
      float k = k0 + float(j), L = lv(k) * (r == 0 ? 1. : .55) * (k == FK.x && float(r) == FK.y ? FK.z : 1.); if (L <= .001) continue;
      vec3 c = vec3(5.6 * float(r), 2.06, 3.75 * (k + .5));
      float f = fit(p, n, c, 1.1) * L;
      if (sh && n.y > -.5 && float(r) == rp && abs(j) <= 1 && f > .002) { vec3 v = c - p; f *= .2 + .8 * shadow(p + n * .02, normalize(v), length(v) - .35); }
      E += f;
    }
    E *= 3.2;
  } else if (space == 1) {
    float k0 = floor(p.z / 3.);
    for (int j = -2; j <= 2; j++) {
      float k = k0 + float(j), L = lv(k); if (L <= .001) continue;
      vec3 c = vec3(0., 2.42, 3. * (k + .5));
      float f = fit(p, n, c, .9) * L;
      if (sh && n.y > -.5 && abs(j) <= 1 && f > .002) { vec3 v = c - p; f *= .2 + .8 * shadow(p + n * .02, normalize(v), length(v) - .35); }
      E += f;
    }
    E *= 2.4;
  } else {
    for (int j = 0; j < 4; j++) {
      float L = lv(float(j)); if (L <= .001) continue;
      vec3 c = vec3(j < 2 ? -1.3 : 1.3, 2.68, X.x - 1.2 - 2.6 * float(j % 2));
      E += fit(p, n, c, .9) * L * 2.6;
    }
  }
  // one more light of its own colour: the glow of an exit sign
  vec3 g = vec3(0.);
  if (PL.w > 0.) { vec3 v = PL.xyz - p; float d2 = max(dot(v, v), .05); g = PC * PL.w * max(dot(n, v * inversesqrt(d2)), 0.) / d2; }
  // the camera's own lamp: a hard cone from the lens
  if (lamp > 0.) { vec3 v = cp - p; float d2 = max(dot(v, v), .04); vec3 l = v * inversesqrt(d2); g += vec3(1., .93, .8) * lamp * smoothstep(.72, .96, dot(-l, cm[2])) * max(dot(n, l), 0.) / d2; }
  return TUBE * E + g;
}

// the decals: signs, notices and displays from the atlas
vec4 decal(vec3 p, vec3 n, out float em, out float shade){
  em = 0.; shade = 1.;
  for (int i = 0; i < 16; i++) {
    if (i >= dn) break;
    vec4 P = dP[i], S = dS[i];
    int ax = int(P.w);
    vec3 N = ax == 1 ? vec3(1, 0, 0) : ax == -1 ? vec3(-1, 0, 0) : ax == 3 ? vec3(0, 0, 1) : ax == -3 ? vec3(0, 0, -1) : ax == 2 ? vec3(0, 1, 0) : vec3(0, -1, 0);
    if (dot(n, N) < .6) continue;
    vec3 q = p - P.xyz;
    if (abs(dot(q, N)) > .05) continue;
    vec3 U = abs(N.y) > .5 ? vec3(1, 0, 0) : normalize(cross(N, vec3(0, 1, 0)));
    vec3 V = abs(N.y) > .5 ? vec3(0, 0, N.y) : vec3(0, 1, 0);
    vec2 uv = vec2(dot(q, U), dot(q, V));
    // a sheet of paper throws a soft shadow down and to the right
    if (S.w < .5) { vec2 sq = abs(uv - vec2(.012, -.018)) - S.xy; float sd = length(max(sq, 0.)) + min(max(sq.x, sq.y), 0.); shade = min(shade, mix(.55, 1., smoothstep(-.004, .02, sd))); }
    vec2 f = uv / S.xy;
    if (abs(f.x) > 1. || abs(f.y) > 1.) continue;
    vec4 r = dU[i];
    vec4 c = textureLod(A, vec2(mix(r.x, r.z, f.x * .5 + .5), mix(r.w, r.y, f.y * .5 + .5)), lodAt((r.z - r.x) * 2048. / (2. * S.x)));
    em = S.z;
    return c;
  }
  return vec4(0.);
}

// pillar numbers: stencilled digits from the atlas's first row
float digitAt(vec2 f, float d){ vec2 t = vec2((d + clamp(f.x, .02, .98)) / 16., (1. - clamp(f.y, .02, .98)) * (128. / 2048.)); return textureLod(A, t, lodAt(640.)).a; }

// drops falling from the ceiling into the puddles: rings spreading from a few points, DR = (on,
// period, ring speed, strength); returns the tilt of the water's surface
vec2 ripple(vec2 q){
  vec2 c = floor(q / 2.2), f = q - (c + .5) * 2.2;
  float h = hash(c + 17.3); if (h > .45 || DR.x < .5) return vec2(0.);
  f -= (vec2(hash(c + 3.1), hash(c + 5.7)) - .5) * 1.2;
  float ph = fract(T / DR.y + h * 7.), r = length(f), R = ph * DR.z * DR.y, d = r - R;
  float w = sin(d * 28.) * exp(-d * d * 40.) * (1. - ph) * DR.w;
  return r > 1e-3 ? f / r * w : vec2(0.);
}
vec3 bump = vec3(0.);
vec3 surface(vec3 p, vec3 n, float m, out vec3 em, out float gloss){
  em = vec3(0.); gloss = 0.;
  vec3 a = vec3(.4);
  if (space == 0) {
    vec2 cq = abs(n.y) > .5 ? p.xz : abs(n.x) > .5 ? p.zy : p.xy;
    float con = fbm(cq * 1.3) * .5 + fbm(cq * 6.) * .2;
    if (m == 1.) {
      a = vec3(.22, .22, .21) * (.75 + .5 * con);
      float stain = smoothstep(.5, .75, fbm(p.xz * .45 + 3.)); a *= 1. - .45 * stain;
      // tyre marks along the aisle and oil under where the cars stood
      a *= 1. - .25 * smoothstep(.3, 0., abs(abs(p.x) - .8 - .2 * sin(p.z * .15))) * step(abs(p.x), 3.) * smoothstep(.35, .6, fbm(p.xz * vec2(3., .3)));
      a *= 1. - .4 * step(3.6, abs(p.x)) * smoothstep(.62, .8, fbm(p.xz * 1.6 + 9.));
      float bay = step(3.2, abs(p.x)) * step(abs(p.x), 8.) * step(abs(p.z - 2.5 * floor(p.z / 2.5 + .5)), .055);
      float edge = step(abs(abs(p.x) - 3.05), .05) * step(.5, fract(p.z / 2.2));
      float paint = max(bay, edge) * (.75 + .25 * step(.3, fbm(p.xz * 9.)));
      // Dried, chipped paint keeps its ragged edge in the puddle reflection.
      float chips = vn(p.xz * 29.) * .57 + vn(p.xz * 8.) * .43;
      a = mix(a, vec3(.78, .78, .74), paint * smoothstep(.19, .46, chips));
      vec2 seam = abs(fract((p.xz + vec2(1.7, 2.4)) / vec2(2.5, 3.75)) - .5);
      a *= .52 + .48 * smoothstep(.001, .007, min(seam.x, seam.y));
      float pud = smoothstep(.5, .6, fbm(p.xz * .3 + vec2(1.7, 4.2)));
      gloss = .06 + .7 * wet * pud;
      if (pud > .1) { vec2 rr = ripple(p.xz) * pud; bump = vec3(rr.x, 0., rr.y); }
    } else if (m == 2.) {
      a = vec3(.5, .5, .48) * (.75 + .35 * con);
      a *= .9 + .1 * step(.04, abs(fract(p.x / 1.2) - .5));
    } else if (m == 3. || m == 6.) {
      a = vec3(.44, .44, .42) * (.78 + .35 * con);
      float band = step(.95, p.y) * step(p.y, 1.4);
      a = mix(a, X.z > .5 ? vec3(.06, .28, .3) : vec3(.07, .16, .42), band);
      a = mix(a, vec3(.75), step(1.4, p.y) * step(p.y, 1.47));
      vec2 ties = fract(cq / vec2(1.2, .8)) - .5;
      float hole = length(ties * vec2(1.2, .8));
      a *= .45 + .55 * smoothstep(.015, .034, hole);
      a *= 1. - .3 * smoothstep(.48, .5, abs(ties.x));
      a *= 1. - .45 * smoothstep(.56, .82, vn(cq * vec2(8., .42))) * smoothstep(1.2, 2.3, p.y);
    } else if (m == 4.) {
      a = vec3(.46, .46, .44) * (.8 + .3 * con);
      float band = step(p.y, 1.3);
      a = mix(a, X.z > .5 ? vec3(.06, .3, .32) : vec3(.08, .18, .46), band);
      a = mix(a, vec3(.8, .8, .76), step(1.3, p.y) * step(p.y, 1.37));
      // hazard stripes round the foot
      float hz = step(p.y, .18) * step(.5, fract((p.x + p.z + p.y) * 3.));
      a = mix(a, vec3(.75, .62, .1), step(p.y, .18)); a = mix(a, vec3(.03), hz);
      // Concrete peeks through at scraped arrises. Rust follows the form ties.
      float corner = max(abs(abs(p.x) - 3.45), abs(mod(p.z + 3.75, 7.5) - 3.75));
      float scrape = vn(vec2((p.x + p.z) * 21., p.y * 6.)) * .7 + vn(cq * 54.) * .3;
      a = mix(a, vec3(.49, .46, .38), smoothstep(.48, .82, scrape) * smoothstep(.19, .27, corner));
      float drip = smoothstep(.58, .78, vn(cq * vec2(24., 1.7)));
      a *= 1. - .31 * drip * smoothstep(.95, 2.48, p.y);
      // the bay number on the faces towards the aisle and along it
      float k = floor(p.z / 7.5 + .5), num = X.w + k * 2. + (p.x > 0. ? 1. : 0.);
      vec2 f; float fw = .155;
      f = vec2(dot(p - vec3(sign(p.x) * 3.45, 0., 7.5 * k), vec3(-n.z, 0., n.x)), p.y);
      f = vec2((f.x + 1.5 * fw) / fw, (f.y - .52) / .34);
      float g = 0.;
      if (f.y > 0. && f.y < 1.) {
        if (f.x > 0. && f.x < 1.) g = digitAt(f, 10. + letter);
        else if (f.x > 1. && f.x < 2.) g = digitAt(f - vec2(1., 0.), floor(mod(num, 100.) / 10.));
        else if (f.x > 2. && f.x < 3.) g = digitAt(f - vec2(2., 0.), mod(num, 10.));
      }
      a = mix(a, vec3(.85, .85, .82), g * .95);
    } else if (m == 5.) {
      float k = floor(p.z / 3.75);
      a = vec3(.75);
      float rp = clamp(floor(p.x / 5.6 + .5), -1., 1.);
      if (n.y < .5 && p.y < 2.17) { float L = lv(k) * (k == FK.x && rp == FK.y ? FK.z : 1.); em = TUBE * L * 7.; a = vec3(.9); }
    }
  } else if (space == 1) {
    if (m == 1.) {
      a = vec3(.15, .17, .18) * (.85 + .3 * fbm(p.xz * 3.)) + .08 * step(.93, hash(floor(p.xz * 90.)));
      a = mix(a, vec3(.52, .1, .08), step(abs(p.x - .5), .04));
      gloss = .12;
    } else if (m == 2.) {
      a = vec3(.62, .62, .6);
      vec2 g = abs(fract(p.xz / .6) - .5); a *= .85 + .15 * step(.47, 1. - max(g.x, g.y));
      float k = floor(p.z / 3.), lz = p.z - 3. * (k + .5);
      if (abs(p.x) < .3 && abs(lz) < .62) { float L = lv(k); em = TUBE * L * 5.5 * (.85 + .15 * step(.1, abs(fract(p.x * 12.) - .5))); a = vec3(.9); }
    } else {
      float k = floor(p.z / 6. + .5), wz = p.z - 6. * k, sd = mod(k, 2.) < .5 ? 1. : -1.;
      float al = m == 6. ? p.x : p.z;
      if (m == 3. && abs(p.x) > 1.26) { a = vec3(.28, .31, .33) * (.9 + .15 * fbm(vec2(wz * 8., p.y * 2.))); if (p.y < .3) a = vec3(.3); gloss = .1; }
      else if (m == 3. && p.x * sd > 0. && abs(wz) < .66 && abs(wz) > .5 && p.y < 2.2) a = vec3(.2, .22, .23);
      else {
        a = p.y < 1.1 ? vec3(.09, .14, .11) : vec3(.4, .39, .34);
        a = mix(a, vec3(.08), step(abs(p.y - 1.11), .015));
        a *= (.9 + .16 * fbm(vec2(al, p.y) * 4.)) * (.8 + .36 * fbm(vec2(al, p.y) * 1.1 + 5.));
        // where trolleys and shoulders brushed the wall, water run down from the ceiling, kicks at the foot
        a *= 1. - .25 * smoothstep(.07, 0., abs(p.y - .92)) * (.4 + .6 * fbm(vec2(al * 3., 1.)));
        a *= 1. - .35 * smoothstep(.55, .85, vn(vec2(al * 5., p.y * .3 + 3.))) * smoothstep(1.2, 2.55, p.y);
        a *= 1. - .4 * smoothstep(.58, .8, fbm(vec2(al * 6., p.y * 9.))) * step(p.y, .4);
        gloss = p.y < 1.1 ? .14 : 0.;
      }
    }
  } else {
    if (m == 1.) {
      a = vec3(.36, .35, .33) * (.85 + .25 * fbm(p.xz * 6.)) + .1 * step(.9, hash(floor(p.xz * 60.)));
      vec2 g = abs(fract(p.xz / .5) - .5); a *= .9 + .1 * step(.02, .5 - max(g.x, g.y));
      gloss = .18;
    } else if (m == 2.) {
      a = vec3(.62); vec2 g = abs(fract(p.xz / .6) - .5); a *= .86 + .14 * step(.47, 1. - max(g.x, g.y));
      for (int j = 0; j < 4; j++) { vec3 c = vec3(j < 2 ? -1.3 : 1.3, 2.7, X.x - 1.2 - 2.6 * float(j % 2)); if (abs(p.x - c.x) < .3 && abs(p.z - c.z) < .6) { em = TUBE * lv(float(j)) * 5.5; a = vec3(.9); } }
    } else if (m == 6. && p.z > X.x + .01) {
      // brushed steel doors, smudged where hands push them, kicked at the foot
      a = vec3(.42, .43, .44) * (.9 + .15 * vn(vec2(p.x * 3., p.y * 90.))); gloss = .3;
      a *= .7 + .3 * step(.012, abs(abs(p.x) - 1.3));
      a *= 1. - .3 * smoothstep(.55, .8, fbm(p.xy * vec2(5., 3.))) * smoothstep(1.7, .9, p.y);
      a *= 1. - .3 * smoothstep(.3, 0., p.y) * smoothstep(.45, .7, fbm(p.xy * 9.));
    } else {
      vec2 cq = abs(n.x) > .5 ? p.zy : p.xy;
      a = vec3(.47, .45, .39) * (.9 + .12 * fbm(cq * 3.)) * (.82 + .3 * fbm(cq * .9 + 4.));
      a *= 1. - .3 * smoothstep(.6, .85, fbm(cq * vec2(6., 10.))) * step(p.y, .5);
      if (p.y < .12) a = vec3(.16);
    }
  }
  float dem, dsh; vec4 dc = decal(p, n, dem, dsh);
  a *= dsh;
  if (dc.a > 0.) {
    vec3 c = pow(dc.rgb / max(dc.a, 1e-3), vec3(2.2));
    if (dem > 0.) { em += c * dc.a * dem; a = mix(a, vec3(.03), dc.a); }
    else a = mix(a, c, dc.a);
  }
  return a;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * R) / R.y;
  vec3 rd = normalize(cm * vec3(uv * 2. * fov, 1.));
  vec2 h = march(cp, rd, 75., 130);
  vec3 col = vec3(0.);
  float t = h.x < 0. ? 75. : h.x;
  if (h.x > 0.) {
    gT = h.x;
    vec3 p = cp + rd * h.x, n = nrm(p), em; float gl; bump = vec3(0.);
    vec3 a = surface(p, n, h.y, em, gl);
    col = a * (light(p, n, true) * occl(p, n) + .006) + em;
    if (gl > 0.) {
      vec3 r = reflect(rd, normalize(n + bump));
      float fr = gl * (.25 + .75 * pow(1. - max(dot(-rd, n), 0.), 4.));
      vec2 h2 = march(p + n * .01, r, 30., 60);
      vec3 rc = vec3(0.);
      if (h2.x > 0.) { gT = h.x + h2.x; vec3 q = p + r * h2.x, qn = nrm(q), qe; float qg; vec3 qa = surface(q, qn, h2.y, qe, qg); rc = qa * light(q, qn, false) * .8 + qe; rc *= exp(-.05 * h2.x); }
      col = mix(col, rc, fr);
    }
  }
  col = mix(col, vec3(.02, .022, .02), 1. - exp(-haze * t));
  col *= expo * wb;
  col = col / (1. + .12 * col);
  o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + T) - .5) / 128., 1.);
}`;

// ---------------------------------------------------------------- the tape

const TAPE = `#version 300 es
precision highp float;
uniform sampler2D S, O;
uniform vec2 R, SR;
uniform float lh, T, fr, gain, track, trackY, snow, drop, blur, black, white, sat, jit, head, smear, bloom, vig, roll;
out vec4 o;
uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(float a, float b, float c){ return float(ihash(uint(int(a) + 4096) ^ ihash(uint(int(b) + 65536) ^ ihash(uint(int(c) + 77))))) / 4294967295.; }
const vec3 W = vec3(.299, .587, .114);
vec3 scene(vec2 px, float lod){
  vec2 c = px / R - .5; float k = R.x / R.y; vec2 q = c * vec2(k, 1.);
  c *= (1. + .045 * dot(q, q)) * .955;
  return textureLod(S, vec2(c.x + .5, .5 - c.y), lod).rgb;
}
vec3 sig(vec2 px){
  vec3 s = scene(px, blur);
  vec4 ov = texture(O, clamp(px / R, 0., 1.));
  return s * (1. - ov.a) + ov.rgb;
}
void main(){
  vec2 fc = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  // vertical hold: the picture rolls, the blanking bar between two pictures passes through
  float blank = 0.;
  if (roll != 0.) { float yy = mod(fc.y + roll * R.y * 1.06, R.y * 1.06); blank = step(R.y, yy); fc.y = min(yy, R.y - 1.); }
  float line = floor(fc.y / lh), lines = R.y / lh, ly = line / lines, F = fr;
  // timing: jitter per line, a slow skew, flagging at the top, the head switch at the bottom
  // Lines in the same scan group share a timing error. Independent
  // high-frequency jitter alone makes verticals look torn on every field.
  float bandLine = line / 11.;
  float phaseLag = mix(rnd(floor(bandLine), F, 47.), rnd(floor(bandLine) + 1., F, 47.), smoothstep(0., 1., fract(bandLine)));
  float dx = jit * ((rnd(line, F, 1.) - .5) * .63 + (phaseLag - .5) * .77) * lh;
  dx += jit * sin(line * .021 + T * 1.7) * .35 * lh;
  float top = smoothstep(.035, 0., ly); dx += top * top * (3. + 5. * rnd(F, 7., 3.)) * lh;
  float hs = smoothstep(.972, .985, ly) * head; dx += hs * (5. + 9. * rnd(line, F, 2.)) * lh;
  // the tracking band
  float bw = .025 + .04 * track, tb = track > 0. ? exp(-pow((ly - trackY) / bw, 2.)) * track : 0.;
  dx += tb * (rnd(line, F, 4.) - .25) * 26. * lh;
  vec2 px = vec2(fc.x + dx, (line + .5) * lh);
  // luma: limited bandwidth, and the deck's edge enhancement leaves a halo
  float s1 = .85 * lh;
  vec3 c0 = sig(px), cl = sig(px - vec2(s1, 0.)), cr = sig(px + vec2(s1, 0.)), cl2 = sig(px - vec2(2.6 * s1, 0.)), cr2 = sig(px + vec2(2.6 * s1, 0.));
  float Y = dot(c0, W) * .5 + (dot(cl, W) + dot(cr, W)) * .25;
  float Yw = (dot(cl2, W) + dot(cr2, W) + dot(cl, W) + dot(cr, W)) * .25;
  Y += .55 * (Y - Yw);
  // chroma: smeared and late
  vec3 cc = vec3(0.); float ws = 0.;
  for (int i = -3; i <= 3; i++) { float w = 1. - abs(float(i)) / 4.; cc += sig(px + vec2((float(i) * 2.4 + 2.2) * lh, 0.)) * w; ws += w; }
  cc /= ws;
  float I = dot(cc, vec3(.596, -.274, -.322)), Q = dot(cc, vec3(.211, -.523, .312));
  // Imperfect luma/chroma separation. A sharp edge leaves a weak
  // alternating colour fringe, with a phase shared by neighbouring lines.
  float slope = dot(cr - cl, W);
  float phase = (line + F) * 3.141593 + (phaseLag - .5) * .4;
  vec2 leaked = .072 * slope * vec2(cos(phase), sin(phase));
  float knee = 1. - .57 * smoothstep(.76, 1.05, Y);
  I = (I + leaked.x) * sat * knee;
  Q = (Q + leaked.y) * sat * knee;
  // CCD smear: a bright light bleeds a stripe down its column; bloom round the tubes
  float sm = 0.;
  for (int i = 0; i < 8; i++) { vec3 s = scene(vec2(px.x, (float(i) + .5) / 8. * R.y), 4.5); sm += max(dot(s, W) - .82, 0.); }
  Y += smear * sm * .5;
  // Lens veiling is strongest near a bright fitting. Preserve the edge
  // of overlaid characters by taking the scatter from the scene alone.
  vec3 local = scene(px, 2.5);
  float glare = smoothstep(.37, .88, dot(local, W));
  Y += bloom * glare * .22 * (1. - clamp(Y, 0., 1.));
  vec3 g = scene(px, 4.) + scene(px, 5.5) * .7;
  Y += bloom * max(dot(g, W) * .6 - .35, 0.);
  // noise that grows with the gain: streaky luma grain, blotchy chroma
  float gx = px.x / (1.3 * lh), n0 = rnd(floor(gx), line, F), n1 = rnd(floor(gx) + 1., line, F);
  Y += (mix(n0, n1, fract(gx)) - .5) * (.05 + .13 * gain);
  float cx = px.x / (14. * lh);
  I += (mix(rnd(floor(cx), floor(line / 2.), F + 9.), rnd(floor(cx) + 1., floor(line / 2.), F + 9.), fract(cx)) - .5) * (.03 + .1 * gain);
  Q += (mix(rnd(floor(cx), floor(line / 2.), F + 19.), rnd(floor(cx) + 1., floor(line / 2.), F + 19.), fract(cx)) - .5) * (.03 + .1 * gain);
  // dropouts: short white streaks with a tail
  if (rnd(line, F, 11.) < drop) {
    float x0 = rnd(line, F, 12.) * R.x, len = (8. + 50. * rnd(line, F, 13.)) * lh, u = (fc.x - x0) / len;
    if (u > 0. && u < 1.) Y = mix(Y, .92, (1. - u) * (.6 + .4 * rnd(floor(fc.x / lh), line, F)));
  }
  // the tracking band carries noise of its own
  if (tb > .05) { float sn = rnd(floor(fc.x / (2. * lh)), line, F + 3.); Y = mix(Y, step(.6, sn) * .95, tb * .75 * step(.25, rnd(line, F, 6.))); I *= 1. - tb; Q *= 1. - tb; }
  // the head switch: the bottom lines are torn and discoloured
  Y = mix(Y, Y * .7 + .12 * rnd(floor(fc.x / (3. * lh)), line, F), hs * .6);
  // snow: no signal
  if (snow > 0.) {
    float sx = fc.x / (1.4 * lh), sn = mix(rnd(floor(sx), line, F + 31.), rnd(floor(sx) + 1., line, F + 31.), fract(sx));
    float band = .75 + .25 * sin(ly * 9. + T * 21.);
    Y = mix(Y, sn * band * .9 + .05, snow); I *= 1. - snow; Q *= 1. - snow;
  }
  float Yc = clamp(Y, 0., 1.); Y = mix(Y, Yc * Yc * (3. - 2. * Yc), .4);
  vec3 c = vec3(Y + .956 * I + .621 * Q, Y - .272 * I - .647 * Q, Y - 1.106 * I + 1.703 * Q);
  c = .04 + .93 * c;
  vec2 v = fc / R - .5; c *= 1. - vig * dot(v * vec2(1.1, 1.3), v * vec2(1.1, 1.3)) * 2.2;
  c *= .955 + .045 * smoothstep(0., .45, abs(fract(fc.y / lh) - .5));
  c = mix(c, vec3(.02), blank);
  c = mix(c, vec3(0.), black); c = mix(c, vec3(1.), white);
  c += (rnd(fc.x, fc.y, F + 1.) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

export class Tape {
  constructor(canvasEl, { width: W, height: H, seed = 'tape' } = {}) {
    this.W = W; this.H = H; this.seed = seed;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.u = Math.min(W, H) / 100;
    const m = (this.F.tall ? 6 : 6.5) * this.u;
    this.safe = [m, m, W - 2 * m, H - 2 * m];
    // the recording: about 0.4 of the output, the line height of a home video
    const k = 432 / Math.min(W, H);
    this.SW = Math.round(W * k); this.SH = Math.round(H * k);
    this.lh = 2.25 * this.u / 10.8;
    this.over = canvas(W, H); this.og = this.over.getContext('2d');
    this.atlas = canvas(2048, 2048); this.ag = this.atlas.getContext('2d');
    this.atlasDirty = true;
    canvasEl.width = W; canvasEl.height = H;
    const gl = this.gl = canvasEl.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is missing');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = fs => {
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const U = {};
      for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(pr, a.name); }
      return { pr, U };
    };
    this.P1 = prog(SCENE); this.P2 = prog(TAPE);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    for (const P of [this.P1, this.P2]) { const loc = gl.getAttribLocation(P.pr, 'p'); if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); } }
    const tex = (mip) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.tS = tex(true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.SW, this.SH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tS, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.tO = tex(false); this.tA = tex(true);
    this.decals = [];
  }

  /**
   * Starts the frame at clip time `time`. `space` 'carpark' | 'corridor' | 'lobby'; `cam` { pos:
   * [x, y, z], yaw, pitch, roll (radians; yaw 0 looks along +z), fov (vertical, degrees) };
   * `lit` a function of the fitting index along the way (0 off – 1 on); `expo` the camera's
   * exposure; `wb` its colour balance; `end`, `start` the z of the far and near walls; `level`
   * the letter of the pillar numbers (0 = A) and `first` the first bay number; `teal` the car
   * park's paint; `wet` the puddles; `haze` dust in the air; `flick` { k, row (-1, 0, 1), level } one
   * car park fitting on its own; `drips` { period, speed, amp } drops ringing out in the puddles;
   * `glow` { at, color, power } one more small light, the glow of an exit sign; `lamp` the power of
   * the camera's own lamp (0 = off).
   */
  begin(time, { space = 'carpark', cam, lit = () => 1, expo = 1, wb = [0.95, 1, 0.93], end = 60, start = -20, level = 1, first = 11, teal = 0, wet = 1, haze = 0.02, flick = null, drips = null, glow = null, lamp = 0 } = {}) {
    this.time = time; this.space = SPACES[space] ?? 0;
    const c = { pos: [0, 1.55, 0], yaw: 0, pitch: 0, roll: 0, fov: 52, ...cam };
    this.cam = c;
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cr = Math.cos(c.roll), sr = Math.sin(c.roll);
    const f = [sy * cp, sp, cy * cp];
    const r = [cy, 0, -sy];
    const up = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const r2 = r.map((v, i) => v * cr + up[i] * sr), u2 = up.map((v, i) => v * cr - r[i] * sr);
    this.basis = { r: r2, u: u2, f };
    this.tanF = Math.tan((c.fov * Math.PI) / 360);
    this.lit = Array.from({ length: 32 }, (_, i) => clamp(lit(i)));
    this.params = { expo, wb, end, start, level, first, teal, wet, haze };
    this.FK = flick ? [flick.k, flick.row, clamp(flick.level), 0] : [-99, -99, 1, 0];
    this.DR = drips ? [1, drips.period || 1.6, drips.speed || 0.35, drips.amp || 0.25] : [0, 1, 0, 0];
    this.PL = glow ? [...glow.at, glow.power ?? 0.2] : [0, 0, 0, 0]; this.PC = glow ? glow.color || [0.15, 1, 0.5] : [0, 0, 0];
    this.lamp = lamp;
    this.decals = [];
    const o = this.og; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, this.W, this.H);
    return this;
  }

  /** World point → frame pixel (before the lens), or null behind the camera. */
  project([x, y, z]) {
    const { r, u, f } = this.basis, p = this.cam.pos, d = [x - p[0], y - p[1], z - p[2]];
    const zc = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (zc <= 0.01) return null;
    const xc = d[0] * r[0] + d[1] * r[1] + d[2] * r[2], yc = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
    const k = this.H / (2 * this.tanF * zc);
    const sx = xc * k / this.H, sy = -yc * k / this.H;
    // the lens's barrel, as the tape pass samples it: scene = out (1 + 0.045 |out|²) 0.955
    let ox = sx, oy = sy;
    for (let i = 0; i < 4; i++) { const b = (1 + 0.045 * (ox * ox + oy * oy)) * 0.955; ox = sx / b; oy = sy / b; }
    return [this.W / 2 + ox * this.H, this.H / 2 + oy * this.H];
  }

  /**
   * Puts a sign up: `at` its centre [x, y, z] on a surface facing `face` ('+x', '-x', '+z', '-z',
   * '+y', '-y'), `w` x `h` metres, showing the atlas region `img` ({ x, y, w, h } in atlas px).
   * `emit` > 0 makes it glow (displays, exit signs); `paper` gives it a shadow on the wall.
   */
  decal({ at, face = '-z', w, h, img, emit = 0, paper = false }) {
    if (this.decals.length >= 16) return;
    this.decals.push({ at, face: AXES[face], w, h, img, emit, paper });
  }

  /** The screen box of a decal (for actors and ghosts), through the camera. */
  decalBox({ at, face = '-z', w, h }) {
    const ax = AXES[face], N = Math.abs(ax) === 1 ? [Math.sign(ax), 0, 0] : Math.abs(ax) === 3 ? [0, 0, Math.sign(ax)] : [0, Math.sign(ax), 0];
    const U = Math.abs(N[1]) > 0.5 ? [1, 0, 0] : [-N[2], 0, N[0]];
    const V = Math.abs(N[1]) > 0.5 ? [0, 0, N[1]] : [0, 1, 0];
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.project(at.map((v, i) => v + U[i] * a * w / 2 + V[i] * b * h / 2))).filter(Boolean);
    if (!pts.length) return [0, 0, 0, 0];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
  }

  /**
   * Records the frame and plays it back. `gain` the camera's gain (noise), `track` the tracking
   * band's strength and `trackY` its height (0 top – 1 bottom), `snow` no signal, `drop` the
   * chance of a dropout per line, `blur` the focus (0 sharp), `jit` time-base jitter, `head` the
   * head-switching tear, `smear` CCD smear under bright lights, `bloom`, `vig`, `sat`, and the
   * fades `black`, `white`.
   */
  print({ gain = 0.25, track = 0, trackY = 0.8, snow = 0, drop = 0.004, blur = 0, jit = 1, head = 1, smear = 0.6, bloom = 0.5, vig = 0.25, sat = 0.85, black = 0, white = 0, roll = 0 } = {}) {
    const gl = this.gl, P = this.params, c = this.cam, b = this.basis;
    // the camera
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.SW, this.SH);
    gl.useProgram(this.P1.pr); let U = this.P1.U;
    if (this.atlasDirty) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tA);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas); gl.generateMipmap(gl.TEXTURE_2D);
      this.atlasDirty = false;
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tA); gl.uniform1i(U.A, 1);
    gl.uniform2f(U.R, this.SW, this.SH);
    gl.uniform3f(U.cp, ...c.pos);
    gl.uniformMatrix3fv(U.cm, false, [...b.r, ...b.u, ...b.f]);
    gl.uniform1f(U.fov, this.tanF); gl.uniform1f(U.T, this.time); gl.uniform1f(U.expo, P.expo); gl.uniform1f(U.haze, P.haze); gl.uniform1f(U.wet, P.wet);
    gl.uniform1i(U.space, this.space);
    gl.uniform1fv(U.lit, this.lit);
    gl.uniform3f(U.wb, ...P.wb);
    gl.uniform4f(U.X, P.end, P.start, P.teal, P.first);
    const n = this.decals.length, dP = new Float32Array(64), dS = new Float32Array(64), dU = new Float32Array(64);
    this.decals.forEach((d, i) => {
      dP.set([...d.at, d.face], i * 4); dS.set([d.w / 2, d.h / 2, d.emit, d.paper ? 0 : 1], i * 4);
      dU.set([d.img.x / 2048, d.img.y / 2048, (d.img.x + d.img.w) / 2048, (d.img.y + d.img.h) / 2048], i * 4);
    });
    gl.uniform4fv(U.dP, dP); gl.uniform4fv(U.dS, dS); gl.uniform4fv(U.dU, dU); gl.uniform1i(U.dn, n);
    gl.uniform1f(U.letter, P.level);
    gl.uniform4f(U.FK, ...this.FK); gl.uniform4f(U.DR, ...this.DR); gl.uniform4f(U.PL, ...this.PL); gl.uniform3f(U.PC, ...this.PC); gl.uniform1f(U.lamp, this.lamp);
    gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tS); gl.generateMipmap(gl.TEXTURE_2D);
    // the tape
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H);
    gl.useProgram(this.P2.pr); U = this.P2.U;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tS); gl.uniform1i(U.S, 0);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tO);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.over); gl.uniform1i(U.O, 2);
    const fr = Math.floor(this.time * 30 + 0.001);
    gl.uniform2f(U.R, this.W, this.H); gl.uniform2f(U.SR, this.SW, this.SH);
    gl.uniform1f(U.lh, this.lh); gl.uniform1f(U.T, this.time); gl.uniform1f(U.fr, fr);
    gl.uniform1f(U.gain, gain); gl.uniform1f(U.track, track); gl.uniform1f(U.trackY, trackY); gl.uniform1f(U.snow, clamp(snow)); gl.uniform1f(U.drop, drop);
    gl.uniform1f(U.blur, blur); gl.uniform1f(U.black, clamp(black)); gl.uniform1f(U.white, clamp(white)); gl.uniform1f(U.sat, sat);
    gl.uniform1f(U.jit, jit); gl.uniform1f(U.head, head); gl.uniform1f(U.smear, smear); gl.uniform1f(U.bloom, bloom); gl.uniform1f(U.vig, vig); gl.uniform1f(U.roll, roll);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
  }
}

// ---------------------------------------------------------------- the camera operator

/**
 * A handheld camera held at `pos`, `yaw`, `pitch`, `roll`: the hand's tremor (`amp` its size)
 * and, with `walk` (0 standing – 1 walking, fade it for a stop), the step's bob and sway.
 * Returns { pos, yaw, pitch, roll } for begin(). Pure in time.
 */
export function handheld(seed, time, { pos = [0, 1.55, 0], yaw = 0, pitch = 0, roll = 0, walk = 0, amp = 1 } = {}) {
  const s = clamp(walk), ph = time * 1.85 * TAU;
  const bob = s * (Math.abs(Math.sin(ph / 2)) - 0.64) * 0.035, sway = s * Math.sin(ph / 2) * 0.018;
  const tx = wobble(`${seed}x`, time * 0.9) * 0.012 + wobble(`${seed}X`, time * 3.1) * 0.004;
  const ty = wobble(`${seed}y`, time * 0.8) * 0.01 + wobble(`${seed}Y`, time * 2.7) * 0.003;
  return {
    pos: [pos[0] + (sway + tx) * amp, pos[1] + (bob + ty) * amp, pos[2]],
    yaw: yaw + (wobble(`${seed}a`, time * 0.55) * 0.02 + wobble(`${seed}A`, time * 2.3) * 0.006 + s * Math.sin(ph / 2) * 0.008) * amp,
    pitch: pitch + (wobble(`${seed}b`, time * 0.6) * 0.014 + wobble(`${seed}B`, time * 2.9) * 0.005 + s * Math.sin(ph) * 0.006) * amp,
    roll: roll + (wobble(`${seed}c`, time * 0.5) * 0.02 + s * Math.sin(ph / 2) * 0.01) * amp,
  };
}

/**
 * The camera's automatic exposure following `target(t)` (the brightness it wants to correct, 1
 * = normal) with the lag and the overshoot of a cheap camcorder: it hunts. Returns { expo, gain }:
 * the exposure to film with and the electronic gain that brings up the noise.
 */
export function autoExposure(time, target, { lag = 0.35, hunt = 0.35 } = {}) {
  let e = 1 / Math.max(0.05, target(-1)), v = 0;
  const dt = 1 / 60, w = TAU / (lag * 2.2), z = 1 - hunt;
  for (let t = -1; t < time; t += dt) {
    const want = 1 / Math.max(0.05, target(t));
    const a = w * w * (want - e) - 2 * z * w * v; v += a * dt; e += v * dt;
  }
  const expo = clamp(e, 0.4, 12);
  return { expo, gain: clamp((expo - 1) / 5, 0, 1) };
}

/** Auto focus hunting after `at`: in and out of focus a few times, sharp by `at + dur`. */
export function focusHunt(time, at, { dur = 0.9, depth = 2.6 } = {}) {
  const t = (time - at) / dur;
  if (t < 0 || t > 1) return 0;
  return depth * Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) ** 1.4;
}

/** A tube that will not start: on, off, a stutter, at the flicker of a dying starter. */
export function flicker(seed, time, { rate = 1 } = {}) {
  const k = Math.floor(time * 30 * rate), r = rng(`${seed}:${Math.floor(k / 9)}`)(), q = rng(`${seed}::${k}`)();
  if (r < 0.55) return 1;
  if (r < 0.75) return q < 0.5 ? 0.15 : 1;
  return q < 0.25 ? 1 : 0.08;
}

/**
 * The recording stops at `out` (s): the picture tears into a tracking band, rolls and falls into
 * snow, then black, within about 0.7 s: a camcorder's edit point. Spread the result into print().
 */
export function stopAt(time, out) {
  if (!(out > 0) || time < out) return {};
  const t = time - out;
  return { track: clamp(t / 0.18), trackY: 0.55 + 0.4 * Math.sin(t * 9), roll: t > 0.12 ? -E.in(clamp((t - 0.12) / 0.5)) * 0.35 : 0, snow: ramp(t, 0.22, 0.25, E.linear), black: ramp(t, 0.5, 0.2, E.linear), drop: 0.08 };
}
