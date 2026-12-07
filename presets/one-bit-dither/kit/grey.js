// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * one-bit-dither grey world: the pictures before they become dots.
 *
 * A small WebGL2 renderer that marches rays through a world made of distance functions (a coast
 * with a lighthouse, a town round a tower, hills with a radio mast, a studio with one object on a
 * plinth) and lights it with one hard key light, soft sky light and real shadows. It does not show
 * the grey picture: for every pixel it hands back
 *
 *   lum   the tone, 0 (ink) … 255 (paper), after exposure, gamma and a contrast curve,
 *   thr   the dither threshold of that pixel,
 *   edge  255 where an outline in ink belongs, 128 where it is a paper rim on a dark thing,
 *   id    the material (0 is the sky),
 *
 * and bits.js turns them into two inks. The thresholds are fixed to the frame: a Bayer 8×8 cross
 * pattern for things people made, blue noise for water, sky light and leaves (each scene names
 * those in organic()). A still camera therefore keeps every dot from frame to frame, and what
 * moves in a picture moves in steps: the sea and the lighthouse beam change on eighths of a
 * second and hold in between, the stars are fixed to directions in the sky.
 *
 * `new Grey(w, h)`, then `grey.render({scene, eye, at, fov, sun, light, amb, time, p0, p1, tone,
 * dither, lines})` returns `{w, h, lum, thr, edge, id}` (rows from the top). Pure: the same
 * arguments give the same picture on every frame.
 */

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uEye, uAt;
uniform float uFov, uTime;
uniform vec4 uSun;      // xyz: direction to the key light, w: its strength
uniform vec4 uLamp;     // xyz: position of a point key light (studio), w: 1 when it is used
uniform vec4 uP0, uP1;  // scene parameters
uniform vec4 uTone;     // exposure, gamma, contrast low, contrast high
uniform float uAmb;     // sky light
uniform int uDither;    // 0 Bayer 8x8, 1 blue noise
uniform sampler2D uBlue;

float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 x) {
  vec2 i = floor(x), f = fract(x), u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 x) {
  float s = 0., a = .5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(x); x = mat2(1.6, 1.2, -1.2, 1.6) * x; a *= .5; }
  return s;
}
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdCyl(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
// a tapered cylinder, radius r0 at the foot and r1 at the top, half height h (a bound, not exact)
float sdTaper(vec3 p, float r0, float r1, float h) {
  float r = mix(r0, r1, clamp(p.y / (2. * h) + .5, 0., 1.));
  return max((length(p.xz) - r) * (2. * h) / length(vec2(2. * h, r0 - r1)), abs(p.y) - h);
}
// a gable roof: ridge along x at height h over a base of half width w (z) and half length l
float sdGable(vec3 p, float w, float h, float l) {
  vec3 q = vec3(abs(p.x), p.y, abs(p.z));
  float s = (h * q.z + w * q.y - h * w) / length(vec2(h, w));
  return max(max(s, -q.y), q.x - l);
}
// a pyramid roof over a square base of half side w, height h
float sdPyr(vec3 p, float w, float h) {
  vec3 q = vec3(abs(p.x), p.y, abs(p.z));
  float m = max(q.x, q.z);
  return max((h * m + w * q.y - h * w) / length(vec2(h, w)), -q.y);
}
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

// ---------------------------------------------------------------- scenes

// Every scene gives: vec2 map(vec3 p) (distance, material), float albedo(float id, vec3 p),
// float emit(float id, vec3 p), float skyLum(vec3 rd), vec3 waterN(vec3 p) for material 2,
// float extra(vec3 ro, vec3 rd, float t) for light in the air (a beam). Materials: 1 ground,
// 2 water, 3 wall, 4 roof, 5 tower, 6 lantern glass, 7 rock, 8 tree, 9 metal, 10 plinth, 11 object.

const SKY = `
float stars(vec3 rd) {
  // single paper pixels on a night sky, fixed to the sky so they turn with it
  vec2 a = vec2(atan(rd.x, rd.z), asin(clamp(rd.y, -1., 1.))) * 260.;
  vec2 c = floor(a);
  float h = hash12(c + 3.1);
  return rd.y > .04 && h > .9965 ? 1. : 0.;
}
float skyBase(vec3 rd) {
  // by day a pale sky darkening upward with the sun's glare; by night ink, stars and the moon
  // (the key light's direction is the sun's or the moon's)
  float night = uP0.z, up = clamp(rd.y, 0., 1.), m = dot(rd, uSun.xyz);
  float day = mix(1.1, .55, pow(up, .7)) + .5 * pow(max(m, 0.), 24.) + (m > .9993 ? 3. : 0.);
  float dark = .03 * exp(-up * 6.) + stars(rd) * 2. + (m > .99945 ? 2.6 : 0.) + .16 * pow(max(m, 0.), 900.) + .04 * pow(max(m, 0.), 30.);
  return mix(day, dark, night);
}
`;

const SCENES = {
  coast: `
float top(vec2 x) { return 4.2 + .7 * vnoise(x * .17) + .3 * vnoise(x * .6); }
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 2.);
  // the island: a table of rock with cliffs, a little wider at the water
  vec2 e = p.xz - vec2(0., 2.);
  float plan = (length(e / vec2(17., 11.)) - 1.) * 11. + 2.4 * fbm(p.xz * .13 + p.y * .21) - 1.1 + min(p.y, 4.) * -.28;
  plan += .28 * sin(p.y * 3.6 + 2.5 * vnoise(p.xz * .4));
  float isl = max(plan * .6, p.y - top(p.xz));
  // boulders at the foot of the cliff
  for (int k = 0; k < 7; k++) {
    float a = -2.75 + float(k) * .43;
    vec3 c = vec3(17.6 * cos(a), -.2, 2. + 11.6 * sin(a)) + vec3(hash12(vec2(float(k), 1.)) * 2. - 1., 0., hash12(vec2(float(k), 2.)) * 1.6 - .8);
    float rr = .8 + .9 * hash12(vec2(float(k), 3.));
    isl = min(isl, (length((p - c) * vec3(1., 1.25, 1.)) - rr + .25 * vnoise(p.xz * 2.1 + p.y)) * .7);
  }
  r = U(r, vec2(isl, 7.));
  float t = top(vec2(3., -1.)) - .2;
  // the lighthouse: tower, gallery, lantern, cap
  vec3 q = p - vec3(3., t, -1.);
  float tower = sdTaper(q - vec3(0., 4.6, 0.), 1.35, .95, 4.6);
  float gal = sdCyl(q - vec3(0., 9.3, 0.), 1.38, .12);
  float lan = sdCyl(q - vec3(0., 10.05, 0.), .74, .62);
  float cap = max(length(q - vec3(0., 10.55, 0.)) - .9, -(q.y - 10.65));
  float spike = sdTaper(q - vec3(0., 11.75, 0.), .08, .01, .45);
  r = U(r, vec2(min(tower, gal), 5.));
  r = U(r, vec2(lan, 6.));
  r = U(r, vec2(min(cap, spike), 9.));
  // the keeper's house
  vec3 h = p - vec3(-4.5, top(vec2(-4.5, 2.)) - .3, 2.2);
  r = U(r, vec2(sdBox(h - vec3(0., 1.45, 0.), vec3(2.8, 1.45, 1.9)), 3.));
  r = U(r, vec2(sdGable(h - vec3(0., 2.9, 0.), 2.15, 1.55, 3.05), 4.));
  r = U(r, vec2(sdBox(h - vec3(1.6, 4.1, .6), vec3(.28, .7, .28)), 3.));
  return r;
}
float albedo(float id, vec3 p) {
  if (id == 7.) {
    // grass on the top, rock below it, darker and wet at the water
    if (p.y > top(p.xz) - .18) return .62 + .14 * vnoise(p.xz * 1.3);
    return .48 + .25 * fbm(p.xz * .9 + p.y * .7) - .28 * smoothstep(2.6, .4, p.y);
  }
  if (id == 5.) { float t = top(vec2(3., -1.)) - .2; return mod(floor((p.y - t) / 2.3), 2.) < .5 ? .93 : .16; }
  if (id == 3.) {
    // whitewashed walls with dark windows and a door
    vec3 h = p - vec3(-4.5, top(vec2(-4.5, 2.)) - .3, 2.2);
    vec2 w = vec2(abs(fract(h.x / 1.6 + .5) - .5) * 1.6, h.y - 1.6);
    bool win = abs(w.x) < .32 && abs(w.y) < .42 && abs(h.x) < 2.3;
    return win ? .06 : .88;
  }
  if (id == 4.) return .22;
  if (id == 9.) return .1;
  return .6;
}
float emit(float id, vec3 p) {
  if (id == 6.) return mix(.35, 2.4, uP0.z);
  if (id == 3. && uP0.z > .5) {
    // by night the keeper's windows are lit
    vec3 h = p - vec3(-4.5, top(vec2(-4.5, 2.)) - .3, 2.2);
    vec2 w = vec2(abs(fract(h.x / 1.6 + .5) - .5) * 1.6, h.y - 1.6);
    return abs(w.x) < .32 && abs(w.y) < .42 && abs(h.x) < 2.3 ? 1.4 : 0.;
  }
  return 0.;
}
vec3 waterN(vec3 p) {
  float t = floor(uTime * 8.) / 8.;
  vec2 g = vec2(0.);
  g += .035 * vec2(cos(p.x * .7 + t * 1.3), 0.) * .7;
  g += .03 * vec2(0., cos(p.z * .9 - t * 1.1)) * .9;
  g += .02 * vec2(cos((p.x + p.z) * 1.7 + t * 2.), cos((p.x + p.z) * 1.7 + t * 2.)) * 1.7;
  g += .012 * vec2(cos(p.x * 4.1 - p.z * 2.3 + t * 3.1) * 4.1, -cos(p.x * 4.1 - p.z * 2.3 + t * 3.1) * 2.3);
  return normalize(vec3(-g.x, 1., -g.y));
}
float skyLum(vec3 rd) { return skyBase(rd); }
bool organic(float id) { return id == 2. || id == 0.; }
float extra(vec3 ro, vec3 rd, float tmax) {
  if (uP0.z < .5) return 0.;
  // the beam of the lantern, turning: light in the air, strongest near the lamp
  float t0 = top(vec2(3., -1.)) - .2;
  vec3 L = vec3(3., t0 + 10.05, -1.);
  float a = floor(uTime * 8.) / 8. * uP1.x + uP1.y;
  float s = 0.;
  for (int k = 0; k < 1; k++) {
    vec3 b = normalize(vec3(cos(a), -.035, sin(a)));
    vec3 w = ro - L;
    float bb = dot(rd, b), d = dot(rd, w), e = dot(b, w);
    float den = 1. - bb * bb;
    if (den < 1e-4) continue;
    float tr = (bb * e - d) / den, tb = (e - bb * d) / den;
    if (tr < 0. || tr > tmax || tb < 0.) continue;
    float dist = length((ro + rd * tr) - (L + b * tb));
    float wdt = .3 + tb * .06;
    s += exp(-dist * dist / (wdt * wdt)) * (1.1 / (1. + tb * .035));
  }
  return s * .5;
}
`,
  town: `
vec2 house(vec3 p, vec2 cell, out float bound) {
  vec2 lc = p.xz - (cell + .5) * 9.;
  vec2 b = 4.5 - abs(lc);
  bound = min(b.x, b.y) + 1.;
  float h = hash12(cell * 1.7 + 4.);
  vec3 q = vec3(lc.x, p.y, lc.y);
  if (fract(h * 3.7) > .5) q.xz = q.zx;
  if (cell == vec2(0.)) {
    // the tower in the square
    float body = sdBox(q - vec3(0., 7., 0.), vec3(1.7, 7., 1.7));
    float belfry = sdBox(q - vec3(0., 14.6, 0.), vec3(1.9, .6, 1.9));
    float roof = sdPyr(q - vec3(0., 15.2, 0.), 1.95, 5.2);
    return U(vec2(min(body, belfry), 5.), vec2(roof, 4.));
  }
  float dist = length(cell + .5);
  if (dist > 5.2 || fract(h * 5.3) > .86) {
    // a tree where no house stands, none in the clearing p1 names (x, z, radius)
    if (length((cell + .5) * 9. - uP1.xy) < uP1.z) return vec2(1e3, 1.);
    vec3 t = q - vec3((h - .5) * 3., 0., (fract(h * 9.1) - .5) * 3.);
    float crown = length(t - vec3(0., 3.6, 0.)) - 1.8 - .2 * sin(t.x * 3.4) * sin(t.z * 3.1) * sin(t.y * 2.9);
    float trunk = sdCyl(t - vec3(0., 1., 0.), .24, 1.);
    return U(vec2(crown * .8, 8.), vec2(trunk, 9.));
  }
  float hw = 2.2 + 1.2 * h, hd = 1.8 + .9 * fract(h * 7.3), hh = 2.4 + 3.2 * fract(h * 13.1);
  float body = sdBox(q - vec3(0., hh * .5, 0.), vec3(hw, hh * .5, hd));
  float roof = sdGable(q - vec3(0., hh, 0.), hd + .25, 1.1 + 1.3 * fract(h * 2.9), hw + .25);
  return U(vec2(body, 3.), vec2(roof, 4.));
}
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.);
  vec2 cell = floor(p.xz / 9.);
  if (length(cell + .5) < 6.5 && p.y < 22.) {
    float bound;
    vec2 hsd = house(p, cell, bound);
    hsd.x = min(hsd.x, bound);
    r = U(r, hsd);
  }
  return r;
}
float albedo(float id, vec3 p) {
  if (id == 1.) {
    // the square and the streets are paved darker than the yards
    vec2 lc = abs(fract(p.xz / 9.) - .5) * 9.;
    float street = smoothstep(3.6, 4.2, max(lc.x, lc.y));
    float square = 1. - smoothstep(7., 8., length(p.xz - 4.5));
    return mix(.62, .3, max(street, square * .8)) + .08 * (vnoise(p.xz * 1.3) - .5);
  }
  if (id == 3.) {
    vec2 w = vec2(abs(fract((p.x + p.z) / 1.5) - .5) * 1.5, abs(fract(p.y / 2.2) - .5) * 2.2);
    return w.x < .34 && w.y < .48 && p.y > .9 ? .08 : .84;
  }
  if (id == 4.) return .2 + .1 * step(.5, fract(p.y * 3.));
  if (id == 5.) {
    vec2 w = vec2(abs(fract((p.x + p.z) / 1.3) - .5), p.y);
    return p.y > 13.6 && p.y < 15.4 && w.x < .2 ? .04 : .78;
  }
  if (id == 8.) return .22 + .14 * vnoise(p.xz * 2.5 + p.y * 2.);
  if (id == 9.) return .15;
  return .6;
}
float emit(float id, vec3 p) {
  if (uP0.z > .5 && id == 3.) {
    vec2 w = vec2(abs(fract((p.x + p.z) / 1.5) - .5) * 1.5, abs(fract(p.y / 2.2) - .5) * 2.2);
    float lit = step(.55, hash12(floor(vec2(p.x + p.z, p.y) / vec2(1.5, 2.2)) + 7.));
    return w.x < .34 && w.y < .48 && p.y > .9 ? lit * 1.4 : 0.;
  }
  return 0.;
}
vec3 waterN(vec3 p) { return vec3(0., 1., 0.); }
float skyLum(vec3 rd) { return skyBase(rd); }
bool organic(float id) { return id == 0. || id == 8.; }
float extra(vec3 ro, vec3 rd, float tmax) { return 0.; }
`,
  hills: `
const vec2 MAST = vec2(14., 30.);
float hgt(vec2 x) {
  vec2 m = x - MAST;
  return 22. * fbm(x * .008 + vec2(3.1, 1.7)) - 9. + 2.5 * vnoise(x * .04) + 8. * exp(-dot(m, m) / 1400.);
}
const float MH = 27.;
// a lattice mast: four legs leaning in, a ring and an X brace in every panel
float lattice(vec3 q) {
  float y = clamp(q.y, 0., MH);
  float w = mix(2.9, .5, y / MH), panel = 3.;
  vec2 a = abs(q.xz);
  float d = length(a - w) - .2;
  float side = min(a.x, a.y), yy = mod(q.y, panel);
  float off = abs(max(a.x, a.y) - w) - .08;
  float brace = abs(side - w * abs(2. * yy / panel - 1.)) / sqrt(1. + 4. * w * w / (panel * panel)) - .06;
  d = min(d, max(off, min(min(yy, panel - yy) - .07, brace)));
  return max(d * .8, max(q.y - MH, -q.y));
}
vec2 map(vec3 p) {
  vec2 r = vec2((p.y - hgt(p.xz)) * .6, 1.);
  float g = hgt(MAST) - .3;
  vec3 q = p - vec3(MAST.x, g, MAST.y);
  if (length(q.xz) < 8. && q.y < MH + 9.) {
    // the mast, a platform, a pole on top and a dish on the platform
    float m = lattice(q);
    m = min(m, sdTaper(q - vec3(0., MH + 3., 0.), .2, .07, 3.));
    m = min(m, sdBox(q - vec3(0., MH - 2.4, 0.), vec3(1.5, .1, 1.5)));
    vec3 d = q - vec3(0., MH - 5.5, -1.1);
    float dish = sdCyl(d.xzy, 1.15, .12) - .04;
    m = min(m, sdCyl(d.xzy - vec3(0., .55, 0.), .08, .45));
    r = U(r, vec2(m, 9.));
    r = U(r, vec2(dish * .9, 3.));
  }
  // a hut at the foot of the mast
  vec3 h = p - vec3(MAST.x - 7., hgt(MAST - vec2(7., -2.)) - .4, MAST.y + 2.);
  r = U(r, vec2(sdBox(h - vec3(0., 1.2, 0.), vec3(2., 1.2, 1.5)), 3.));
  r = U(r, vec2(sdGable(h - vec3(0., 2.4, 0.), 1.75, 1.2, 2.25), 4.));
  // trees in clumps on the slopes, none in the clearing p1 names (x, z, radius): where the eye stands
  vec2 c = floor(p.xz / 7.);
  vec2 o = (c + .5 + (vec2(hash12(c), hash12(c + 9.)) - .5) * .6) * 7.;
  float f = vnoise(c * .25) * hash12(c * 3.1);
  if (f > .4 && length(o - MAST) > 9. && length(o - uP1.xy) > uP1.z && p.y < 30.) {
    float y0 = hgt(o), s = .7 + .4 * hash12(c + 4.);
    vec3 t = (p - vec3(o.x, y0, o.y)) / s;
    float crown = (length(t - vec3(0., 3.1, 0.)) - 2.2 - .2 * sin(t.x * 2.7) * sin(t.y * 3.1) * sin(t.z * 2.3)) * .85;
    crown = min(crown, sdCyl(t - vec3(0., .8, 0.), .22, .9)) * s;
    vec2 lc = abs(p.xz - (c + .5) * 7.);
    float bound = 3.5 - max(lc.x, lc.y) + 1.6;
    r = U(r, vec2(min(crown, bound), 8.));
  }
  return r;
}
float albedo(float id, vec3 p) {
  if (id == 1.) {
    // fields in strips, a pale road that winds up to the mast
    float road = abs(p.x - (MAST.x - 12. + 18. * sin(p.z * .035 + 1.3)));
    float k = floor(dot(p.xz, vec2(.05, .018)) + .25 * vnoise(p.xz * .02));
    float field = .3 + .5 * hash12(vec2(k, 2.));
    return road < 1. && p.z < MAST.y ? .95 : field + .05 * (vnoise(p.xz * .9) - .5);
  }
  if (id == 3.) return .9;
  if (id == 4.) return .2;
  if (id == 8.) return .26;
  if (id == 9.) return .2;
  return .6;
}
float emit(float id, vec3 p) { return 0.; }
vec3 waterN(vec3 p) { return vec3(0., 1., 0.); }
float skyLum(vec3 rd) { return skyBase(rd); }
bool organic(float id) { return id == 0. || id == 8.; }
float extra(vec3 ro, vec3 rd, float tmax) { return 0.; }
`,
  studio: `
vec2 object(vec3 p) {
  int k = int(uP1.x + .5);
  vec3 q = p - vec3(0., 2.2, 0.);
  q.xz = rot(uP1.y + uTime * uP1.z) * q.xz;
  if (k == 1) { vec3 t = q - vec3(0., 1.25, 0.); t.yz = rot(1.15) * t.yz; vec2 a = vec2(length(t.xz) - 1.05, t.y); return vec2(length(a) - .34, 11.); }
  if (k == 2) {
    // a vase turned on a wheel: a profile of radius against height
    float y = q.y;
    float rad = y < 1.9 ? .4 + .58 * pow(sin(clamp(y / 1.9, 0., 1.) * 3.14159), 1.25) : .37 + .09 * smoothstep(2.3, 2.6, y);
    float body = max((length(q.xz) - rad) * .7, abs(y - 1.3) - 1.3);
    return vec2(max(body, -max(length(q.xz) - rad + .09, 2.2 - y)), 11.);
  }
  if (k == 3) { vec3 t = q - vec3(0., .95, 0.); t.xy = rot(.62) * t.xy; t.yz = rot(.62) * t.yz; return vec2(sdBox(t, vec3(.62)) - .05, 11.); }
  if (k == 4) {
    // three stones stacked
    float a = length((q - vec3(0., .42, 0.)) / vec3(1.05, .42, .9)) - 1.;
    float b = length((q - vec3(.12, 1.12, .05)) / vec3(.78, .32, .7)) - 1.;
    float c = length((q - vec3(-.05, 1.62, 0.)) / vec3(.5, .24, .46)) - 1.;
    return vec2(min(min(a * .42, b * .32), c * .24), 11.);
  }
  return vec2(length(q - vec3(0., 1.15, 0.)) - 1.15, 11.);
}
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, 1.);
  r = U(r, vec2(9. - p.z, 3.));
  r = U(r, vec2(sdBox(p - vec3(0., 1.1, 0.), vec3(1.55, 1.1, 1.55)) - .02, 10.));
  r = U(r, object(p));
  return r;
}
float albedo(float id, vec3 p) {
  if (id == 1.) return .55;
  if (id == 3.) return .5;
  if (id == 10.) return .82;
  if (id == 11.) return uP1.w > 0. ? uP1.w : .86;
  return .6;
}
float emit(float id, vec3 p) { return 0.; }
vec3 waterN(vec3 p) { return vec3(0., 1., 0.); }
float skyLum(vec3 rd) { return .02; }
bool organic(float id) { return id == 1. || id == 3.; }
float extra(vec3 ro, vec3 rd, float tmax) { return 0.; }
`,
};

const MAIN = `
in vec2 vUv;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;

vec3 normalAt(vec3 p) {
  vec2 e = vec2(.0015, 0.);
  return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x));
}
vec2 march(vec3 ro, vec3 rd, float far, int steps) {
  float t = .05;
  for (int i = 0; i < 220; i++) {
    if (i >= steps) break;
    vec2 h = map(ro + rd * t);
    if (h.x < .0007 * t) return vec2(t, h.y);
    t += h.x;
    if (t > far) break;
  }
  return vec2(-1., 0.);
}
float shadowTo(vec3 ro, vec3 rd, float far) {
  float res = 1., t = .04;
  for (int i = 0; i < 72; i++) {
    float h = map(ro + rd * t).x;
    res = min(res, 22. * h / t);
    t += clamp(h, .03, 1.2);
    if (res < .002 || t > far) break;
  }
  return clamp(res, 0., 1.);
}
float occlusion(vec3 p, vec3 n) {
  float o = 0., s = 1.;
  for (int i = 1; i <= 5; i++) {
    float h = .12 * float(i);
    o += (h - map(p + n * h).x) * s;
    s *= .7;
  }
  return clamp(1. - 1.6 * o, 0., 1.);
}
float light(vec3 p, vec3 n, float id) {
  float a = albedo(id, p);
  vec3 L = uSun.xyz; float far = 120., fall = 1.;
  if (uLamp.w > .5) {
    vec3 d = uLamp.xyz - p; far = length(d); L = d / far;
    // a spot: a pool of light round its axis
    fall = smoothstep(.86, .97, dot(-L, normalize(vec3(0., 2.2, 0.) - uLamp.xyz)));
  }
  float dif = max(dot(n, L), 0.);
  float sh = dif > 0. ? shadowTo(p + n * .02, L, far) : 0.;
  float ao = occlusion(p, n);
  return a * (uSun.w * dif * sh * fall + uAmb * (.55 + .45 * n.y) * ao) + emit(id, p);
}
float tone(float l) {
  float v = 1. - exp(-l * uTone.x);
  v = pow(v, 1. / uTone.y);
  return clamp((v - uTone.z) / (uTone.w - uTone.z), 0., 1.);
}
float bayer8(ivec2 c) {
  int x = c.x & 7, y = c.y & 7, a = x ^ y;
  return (float(((a & 1) << 5) | ((y & 1) << 4) | ((a & 2) << 2) | ((y & 2) << 1) | ((a & 4) >> 1) | ((y & 4) >> 2)) + .5) / 64.;
}
// the dot pattern: fixed to the frame, so a still picture keeps every dot; Bayer for things
// made, blue noise for water, sky light and foliage (scenes say which in organic())
float thresholdAt(ivec2 c, float id) {
  if (uDither == 1 || organic(id)) return (texelFetch(uBlue, c & 63, 0).r * 255. + .5) / 256.;
  return bayer8(c);
}
void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 q = (frag - .5 * uRes) / uRes.y;
  vec3 f = normalize(uAt - uEye), r = normalize(cross(f, vec3(0., 1., 0.))), up = cross(r, f);
  float k = tan(uFov * .5) * 2.;
  vec3 rd = normalize(f + (q.x * r + q.y * up) * k);
  vec3 ro = uEye;
  vec2 h = march(ro, rd, 400., 200);
  float lum, depth, id;
  vec3 n = vec3(0.), p = vec3(0.);
  if (h.x < 0.) {
    lum = skyLum(rd) + extra(ro, rd, 400.);
    depth = 1e4; id = 0.;
  } else {
    p = ro + rd * h.x; id = h.y; depth = h.x;
    n = normalAt(p);
    if (id == 2.) {
      // water: the sky and what stands by it in the waves, darker straight down
      vec3 wn = waterN(p);
      vec3 rr = reflect(rd, wn);
      float fr = .12 + .88 * pow(1. - max(dot(-rd, wn), 0.), 4.);
      vec2 g = march(p + wn * .05, rr, 160., 90);
      float refl = g.x < 0. ? skyLum(rr) : light(p + wn * .05 + rr * g.x, normalAt(p + wn * .05 + rr * g.x), g.y) * .8;
      lum = mix(.02 + .25 * uAmb, refl, fr) + extra(ro, rd, h.x);
      n = vec3(0., 1., 0.);
    } else {
      lum = light(p, n, id) + extra(ro, rd, h.x);
    }
  }
  float thr = thresholdAt(ivec2(frag), id);
  oA = vec4(tone(lum), depth, id, thr);
  oB = vec4(n, 0.);
}
`;

const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

// the outlines: where depth jumps or a crease runs, on the nearer side, in ink, or in paper where
// both sides are dark; packed with tone, threshold and material into the canvas for one read-back
const EDGE = `#version 300 es
precision highp float;
uniform sampler2D tA, tB;
uniform float uLines;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(tA, c, 0);
  vec3 N = texelFetch(tB, c, 0).xyz;
  float e = 0., other = 0.;
  if (A.y < 1e3 && uLines > 0.) {
    ivec2 offs[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
    for (int i = 0; i < 4; i++) {
      vec4 B = texelFetch(tA, c + offs[i], 0);
      vec3 M = texelFetch(tB, c + offs[i], 0).xyz;
      bool jump = B.y > A.y * 1.06 + .05;
      bool crease = i < 3 && i != 1 && B.y < 1e3 && abs(B.y - A.y) < A.y * .06 && (dot(N, M) < .72 || (B.z != A.z && B.z != 2. && A.z != 2.));
      if (jump || crease) { e = 1.; other = max(other, B.x); }
    }
  }
  // ink, unless both sides are dark: then a paper rim, as moonlight on an edge
  float edge = e > 0. ? (A.x > .42 || other > .5 ? 1. : .5) : 0.;
  o = vec4(A.x, A.w, edge, A.z / 255.);
}`;

let BLUE = null;
/** A 64×64 blue-noise threshold map (void and cluster), made once per page. */
export function blueNoise() {
  if (BLUE) return BLUE;
  const S = 64, N = S * S, sigma = 1.9;
  const K = new Float32Array(N);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = Math.min(x, S - x), dy = Math.min(y, S - y);
    K[y * S + x] = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
  }
  const E = new Float32Array(N), on = new Uint8Array(N), rank = new Uint16Array(N);
  const add = (i, s) => {
    const x0 = i % S, y0 = (i / S) | 0;
    for (let y = 0; y < S; y++) {
      const ky = ((y - y0 + S) % S) * S, ry = y * S;
      for (let x = 0; x < S; x++) E[ry + x] += s * K[ky + ((x - x0 + S) % S)];
    }
  };
  let seed = 0x2545f491;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const start = Math.round(N * 0.1);
  for (let n = 0; n < start;) { const i = Math.floor(rnd() * N); if (!on[i]) { on[i] = 1; add(i, 1); n++; } }
  const tightest = () => { let b = -1, v = -1; for (let i = 0; i < N; i++) if (on[i] && E[i] > v) { v = E[i]; b = i; } return b; };
  const loosest = () => { let b = -1, v = Infinity; for (let i = 0; i < N; i++) if (!on[i] && E[i] < v) { v = E[i]; b = i; } return b; };
  // spread the first points evenly
  for (let it = 0; it < N; it++) {
    const a = tightest(); on[a] = 0; add(a, -1);
    const b = loosest();
    if (b === a) { on[a] = 1; add(a, 1); break; }
    on[b] = 1; add(b, 1);
  }
  const keep = on.slice(), keepE = E.slice();
  // ranks below the start: take points away from the tightest clusters
  for (let r = start - 1; r >= 0; r--) { const a = tightest(); on[a] = 0; add(a, -1); rank[a] = r; }
  on.set(keep); E.set(keepE);
  // ranks above: fill the largest voids
  for (let r = start; r < N; r++) { const b = loosest(); on[b] = 1; add(b, 1); rank[b] = r; }
  BLUE = new Uint8Array(N);
  for (let i = 0; i < N; i++) BLUE[i] = Math.floor((rank[i] + 0.5) / N * 256);
  return BLUE;
}

export class Grey {
  constructor(w, h) {
    this.w = w; this.h = h;
    const c = this.canvas = document.createElement('canvas');
    c.width = w; c.height = h;
    const gl = this.gl = c.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    this.progs = new Map();
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.tA = tex(); this.tB = tex();
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tA, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.tB, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // blue noise for organic dots
    this.blue = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.blue);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, blueNoise());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.edgeProg = this.link(VERT, EDGE);
    this.px = new Uint8Array(w * h * 4);
  }

  link(vs, fs) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n').slice(0, 4000));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  program(scene) {
    if (!this.progs.has(scene)) {
      if (!SCENES[scene]) throw new Error(`Unknown picture: ${scene}`);
      this.progs.set(scene, this.link(VERT, COMMON + SKY + SCENES[scene] + MAIN));
    }
    return this.progs.get(scene);
  }

  /**
   * Renders the world and returns {w, h, lum, thr, edge, id} (Uint8Array each, rows from the top).
   * `sun` {az, el, power}; `light` {x, y, z} for a point key light (studio) or null; `p0` and
   * `p1` [4] the scene's parameters (p0.z = night); `tone` [exposure, gamma, low, high];
   * `dither` 'bayer' or 'blue'; `lines` false to leave out the outlines.
   */
  render({ scene = 'coast', eye, at, fov = 0.8, sun = { az: 0.6, el: 0.25, power: 1.3 }, light = null, amb = 0.34, time = 0, p0 = [0, 0, 0, 0], p1 = [0, 0, 0, 0], tone = [1.6, 1.6, 0.08, 0.9], dither = 'bayer', lines = true }) {
    const gl = this.gl, { w, h } = this;
    const P = this.program(scene);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(P.p);
    gl.bindVertexArray(this.vao);
    const u = P.u;
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uAt, at);
    gl.uniform1f(u.uFov, fov); gl.uniform1f(u.uTime, time);
    const ce = Math.cos(sun.el);
    gl.uniform4f(u.uSun, ce * Math.sin(sun.az), Math.sin(sun.el), ce * Math.cos(sun.az), sun.power ?? 1.3);
    gl.uniform4f(u.uLamp, light?.x ?? 0, light?.y ?? 0, light?.z ?? 0, light ? 1 : 0);
    gl.uniform4fv(u.uP0, p0); gl.uniform4fv(u.uP1, p1);
    gl.uniform4fv(u.uTone, tone);
    gl.uniform1f(u.uAmb, amb);
    gl.uniform1i(u.uDither, dither === 'blue' ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.blue);
    gl.uniform1i(u.uBlue, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // outlines and packing, into the canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const E = this.edgeProg;
    gl.useProgram(E.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tA); gl.uniform1i(E.u.tA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tB); gl.uniform1i(E.u.tB, 1);
    gl.uniform1f(E.u.uLines, lines ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, this.px);
    const n = w * h, lum = new Uint8Array(n), thr = new Uint8Array(n), edge = new Uint8Array(n), id = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4, dst = y * w;
      for (let x = 0; x < w; x++) {
        const s = src + x * 4;
        lum[dst + x] = this.px[s]; thr[dst + x] = this.px[s + 1]; edge[dst + x] = this.px[s + 2]; id[dst + x] = this.px[s + 3];
      }
    }
    return { w, h, lum, thr, edge, id };
  }
}

/** The scenes a block can ask for, and words that lead to them (German and English). */
export const PICTURES = ['coast', 'town', 'hills', 'studio'];
const WORDS = {
  coast: ['küste', 'leuchtturm', 'meer', 'insel', 'hafen', 'see', 'strand', 'coast', 'lighthouse', 'sea', 'island', 'harbour', 'harbor', 'shore'],
  town: ['stadt', 'dorf', 'haus', 'häuser', 'turm', 'markt', 'platz', 'town', 'city', 'village', 'house', 'tower', 'square'],
  hills: ['land', 'berg', 'hügel', 'feld', 'antenne', 'funk', 'mast', 'sender', 'radio', 'signal', 'hills', 'mountain', 'field', 'antenna', 'mast', 'country'],
  studio: ['objekt', 'ding', 'kugel', 'vase', 'stein', 'würfel', 'ring', 'object', 'thing', 'sphere', 'stone', 'cube'],
};
/** A picture name from a prop: a scene's own name, or a word that leads to one. */
export function pictureFor(text, fallback = 'coast') {
  const s = String(text ?? '').toLowerCase().trim();
  if (PICTURES.includes(s)) return s;
  for (const [k, ws] of Object.entries(WORDS)) if (ws.some(w => s.split(/[^a-zäöüß]+/).some(t => t === w || (w.length > 3 && t.endsWith(w))))) return k;
  return fallback;
}
/** The object on the plinth for a word: 0 sphere, 1 ring, 2 vase, 3 cube, 4 stones. */
export function objectFor(text) {
  const s = String(text ?? '').toLowerCase();
  if (/ring|torus|kreis/.test(s)) return 1;
  if (/vase|krug|gefäß|vessel|jug/.test(s)) return 2;
  if (/würfel|kiste|cube|box|block/.test(s)) return 3;
  if (/stein|stone|balance|gleichgewicht/.test(s)) return 4;
  return 0;
}
