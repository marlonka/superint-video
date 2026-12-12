// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * The archive's city: the place every photograph in archive-lighttable was taken.
 *
 * From this project's own city-symphony renderer (presets/city-symphony/kit/city.js), with one
 * addition: `era` (a year) in a view rebuilds the city as it stood then. Towers lose the storeys
 * that were not yet built, glass facades are stone before the 1950s, and the road paint is gone
 * before the 1930s. The camera that took the pictures sees it the way city-symphony does: one
 * sun at the hour's height and bearing with a shadow map, a sky with cloud, cloud shadows,
 * facades with floors and windows, streets, a river with three bridges and its glitter,
 * traffic and crowds drawn out by the exposure, and a black-and-white print. `photo.js` turns
 * that print into an archive photograph (a glass negative, a lantern slide, a strip of film,
 * a faded colour slide).
 *
 * A grid of avenues (north-south, along z) and cross streets (along x), blocks filled with
 * buildings whose heights rise towards a downtown of setback towers, a river along the south
 * with three bridges. Every picture is a pure function of the view passed in.
 */
import { M, v3, clamp, mix } from './m.js';

// ---------------------------------------------------------------- layout (metres)

const AX = 120, AW = 26, SZ = 72, SW = 14, WALK = 4.5;
const NXA = 9, NZS = 14, NXO = 17, NZO = 27, RIVER = [338, 470], DT = [40, -130], WATER = -5.5;
export const LAYOUT = { AX, AW, SZ, SW, WALK, RIVER, X: NXA * AX, Z: NZS * SZ, XO: NXO * AX, ZO: NZO * SZ, downtown: DT, bridges: [-3, 0, 4].map(i => i * AX) };

/** A seeded generator (mulberry32 on a string hash). */
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const h1 = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/**
 * The buildings as boxes [cx, baseY, cz, seed, w, h, d, material]: 0 stone, 1 brick, 2 glass,
 * 3 steel (bridges, masts), 4 quay stone, 5 trees, 6 inclined steel (rise in the seed slot). Downtown blocks hold one or two towers on
 * podiums that step back in tiers and end in a crown and a mast; round them the blocks are cut
 * into lots of mid-rise and walk-ups; the outer districts are low and plain, with parks.
 */
function buildCity(seed) {
  const R = rng(seed), B = [];
  const push = (cx, by, cz, w, h, d, mat) => B.push(cx, by, cz, R(), w, h, d, mat);
  const park = (x0, x1, z0, z1, k = 0.75) => {
    for (let x = x0 + 5; x < x1 - 4; x += 8.5) for (let z = z0 + 5; z < z1 - 4; z += 8.5) {
      if (R() > k) continue;
      const sz = 6 + R() * 5;
      B.push(x + (R() - 0.5) * 4, 1.5 + R() * 1.5, z + (R() - 0.5) * 4, R(), sz, sz * (0.7 + R() * 0.3), sz, 5);
    }
  };
  const roof = (bx, bz, w, d, h) => {
    // machine rooms and a water tank on the roof
    const rw = Math.min(w * 0.5, 4 + R() * 6), rd = Math.min(d * 0.5, 4 + R() * 6);
    push(bx + (R() - 0.5) * (w - rw) * 0.8, h, bz + (R() - 0.5) * (d - rd) * 0.8, rw, 3 + R() * 3, rd, 0);
    if (R() < 0.35) push(bx + (R() - 0.5) * w * 0.5, h, bz + (R() - 0.5) * d * 0.5, 4.2, 6 + R() * 3, 4.2, 1);
  };
  const tower = (bx, bz, w, d, h, mat) => {
    // a podium, the shaft, set back in tiers, a crown, perhaps a mast
    const ph = 14 + R() * 16;
    push(bx, 0, bz, w, ph, d, mat === 2 ? 0 : mat);
    let tw = w * (0.66 + R() * 0.2), td = d * (0.66 + R() * 0.2), y = ph, left = h - ph;
    const tiers = h > 170 ? 3 : h > 110 ? 2 : 1;
    for (let k = 0; k < tiers; k++) {
      const th = k === tiers - 1 ? left : left * (0.5 + R() * 0.2);
      push(bx, y, bz, tw, th, td, mat);
      y += th; left -= th; tw *= 0.72 + R() * 0.12; td *= 0.72 + R() * 0.12;
    }
    if (h > 140 && R() < 0.75) {
      const ch = 8 + R() * 18;
      push(bx, y, bz, tw * 0.8, ch, td * 0.8, mat === 2 ? 0 : mat);
      y += ch;
      if (R() < 0.55) push(bx, y, bz, 1.2, 18 + R() * 36, 1.2, 3);
    } else roof(bx, bz, tw, td, y);
  };
  for (let ia = -NXO; ia < NXO; ia++) for (let is = -NZO; is < NZO; is++) {
    const x0 = ia * AX + AW / 2 + WALK, x1 = (ia + 1) * AX - AW / 2 - WALK;
    const z0 = is * SZ + SW / 2 + WALK, z1 = (is + 1) * SZ - SW / 2 - WALK;
    if (z1 > RIVER[0] - 14 && z0 < RIVER[1] + 14) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const dd = Math.hypot(cx - DT[0], (cz - DT[1]) * 1.15);
    // parks: one in the north-west, a square west of the centre, gardens on the south bank
    if ((ia >= -8 && ia <= -6 && is >= -12 && is <= -9) || (ia === -5 && is === -3) || (ia >= 1 && ia <= 2 && is === 7)) { park(x0, x1, z0, z1); continue; }
    if (ia < -NXA || ia >= NXA || is < -NZS || is >= NZS) {
      // the outer districts: low rows of houses and sheds, the odd slab, a park here and there
      if (R() < 0.07) { park(x0, x1, z0, z1, 0.5); continue; }
      const n = 1 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const a = mix(x0, x1, i / n) + 0.5, b = mix(x0, x1, (i + 1) / n) - 0.5, slab = R() < 0.05;
        const h = slab ? 35 + R() * 30 : 8 + R() * 14;
        push((a + b) / 2, 0, cz, b - a, h, z1 - z0, R() < 0.55 ? 1 : 0);
      }
      continue;
    }
    if (dd < 520) {
      // downtown: towers on podiums
      const nx = R() < 0.45 ? 1 : 2, peak = Math.exp(-((dd / 330) ** 2));
      for (let i = 0; i < nx; i++) {
        const lx0 = mix(x0, x1, i / nx) + 0.6, lx1 = mix(x0, x1, (i + 1) / nx) - 0.6;
        let h = (55 + 150 * peak) * (0.55 + R() * 0.75);
        if (R() < 0.25 * peak + 0.04) h *= 1.45 + R() * 0.5;
        const mat = R() < 0.42 ? 2 : R() < 0.75 ? 0 : 1;
        tower((lx0 + lx1) / 2, cz, lx1 - lx0, z1 - z0, clamp(h, 40, 340), mat);
      }
      continue;
    }
    // midtown and the walk-ups: lots of four to eight storeys, a slab or two
    const base = 15 + 38 * Math.exp(-((dd / 800) ** 2));
    const nx = 2 + Math.floor(R() * 3), nz = R() < 0.3 ? 1 : 2;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const lx0 = mix(x0, x1, i / nx) + 0.4, lx1 = mix(x0, x1, (i + 1) / nx) - 0.4;
      const lz0 = mix(z0, z1, k / nz) + 0.4, lz1 = mix(z0, z1, (k + 1) / nz) - 0.4;
      const w = lx1 - lx0, d = lz1 - lz0, bx = (lx0 + lx1) / 2, bz = (lz0 + lz1) / 2;
      let h = base * (0.55 + R() * 0.8);
      if (R() < 0.04) h *= 2.2;
      const mat = h > 60 && R() < 0.4 ? 2 : R() < 0.5 ? 1 : 0;
      push(bx, 0, bz, w, h, d, mat);
      if (R() < 0.7) roof(bx, bz, w, d, h);
    }
  }
  // the quays: stone walls down to the water
  for (const [z, d] of [[RIVER[0] - 1.5, 3], [RIVER[1] + 1.5, 3]]) B.push(0, WATER, z, 0.5, 2 * NXO * AX, -WATER, d, 4);
  // bridges: a deck level with the streets on piers, a pair of steel towers on the middle one
  for (const bx of LAYOUT.bridges) {
    B.push(bx, -1.2, (RIVER[0] + RIVER[1]) / 2, 0.5, AW + 2, 1.8, RIVER[1] - RIVER[0] + 6, 3);
    for (const z of [RIVER[0] + 34, (RIVER[0] + RIVER[1]) / 2, RIVER[1] - 34]) B.push(bx, WATER - 2, z, 0.5, AW - 4, -WATER + 0.8, 6, 4);
    for (const sx of [-1, 1]) B.push(bx + sx * (AW / 2 + 0.6), 0.6, (RIVER[0] + RIVER[1]) / 2, 0.5, 0.5, 1.1, RIVER[1] - RIVER[0] + 6, 3);
    // The main cables follow a parabola under the deck load. Straight backstays
    // run to each abutment. Hangers and cables share the same end coordinates.
    const z0 = RIVER[0] + 30, z1 = RIVER[1] - 30;
    for (const side of [-1, 1]) {
      const x = bx + side * (AW / 2 + 0.6);
      if (bx === 0) {
        const height = t => 55 - 4 * 39 * t * (1 - t);
        for (let j = 0; j < 20; j++) {
          const y = height(j / 20), next = height((j + 1) / 20);
          const dz = (z1 - z0) / 20, z = z0 + j * dz;
          B.push(x, (y + next) / 2, z + dz / 2, next - y, 0.7, 0.77, dz, 6);
          if (j) B.push(x, 1, z, 0.5, 0.28, y - 0.96, 0.28, 3);
        }
        B.push(x, 28, z0 - 15, 54, 0.7, 1, 30, 6);
        B.push(x, 28, z1 + 15, -54, 0.7, 1, 30, 6);
      } else {
        const dz = (RIVER[1] - RIVER[0]) / 22;
        B.push(x, 7.3, (z0 + z1) / 2, 0.5, 0.56, 0.51, 22 * dz, 3);
        for (let j = 0; j < 22; j++) {
          const z = RIVER[0] + j * dz;
          B.push(x, 4.4, z + dz / 2, j % 2 ? -6 : 6, 0.4, 0.5, dz, 6);
        }
      }
    }
    if (bx === 0) for (const z of [RIVER[0] + 30, RIVER[1] - 30]) {
      for (const sx of [-1, 1]) B.push(bx + sx * (AW / 2 + 0.6), 0.6, z, 0.5, 2.6, 58, 2.6, 3);
      for (const y of [44, 55]) B.push(bx, y, z, 0.5, AW + 3.8, 2.2, 2.2, 3);
    }
  }
  return new Float32Array(B);
}

// ---------------------------------------------------------------- shaders

const COMMON = `
uniform vec3 uEye, uSun, uSunCol, uAmbUp, uAmbDn, uSkyTop, uSkyHor;
uniform float uNight, uTime, uFog, uCloud, uLit, uHaze, uGain;
uniform vec2 uWind;
uniform mat4 uShadowM;
uniform highp sampler2DShadow uShadow;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int k = 0; k < 4; k++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
float lamps(){ return smoothstep(.35, .8, uNight); }
vec3 skyAt(vec3 d){
  float y = clamp(d.y, -.2, 1.);
  float low = 1. - smoothstep(.0, .55, uSun.y);
  vec3 c = mix(uSkyHor, uSkyTop, pow(max(y, 0.), .5));
  float sg = max(dot(d, uSun), 0.);
  // the bright side of the sky round a low sun, the dark side opposite
  float side = dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(vec2(uSun.x, uSun.z) + 1e-5));
  c *= 1. + low * (1. - uNight) * (.55 * side) * exp(-max(y, 0.) * 3.);
  c += uSunCol * (.04 * pow(sg, 5.) + .2 * pow(sg, 40.) + 2. * pow(sg, 900.)) * (1. - uNight);
  return c;
}
float cloudShade(vec3 P){
  if (uCloud <= 0.) return 1.;
  float c = fbm((P.xz + uWind * uTime) / 700.);
  return 1. - uCloud * .75 * smoothstep(.45, .7, c);
}
float shadowAt(vec3 P, vec3 N){
  vec4 s = uShadowM * vec4(P + N * .8, 1.);
  vec3 q = s.xyz / s.w * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.;
  float t = 1. / 2048.;
  float v = texture(uShadow, vec3(q.xy + vec2(-t, -t) * .7, q.z - .0006)) + texture(uShadow, vec3(q.xy + vec2(t, -t) * .7, q.z - .0006))
          + texture(uShadow, vec3(q.xy + vec2(-t, t) * .7, q.z - .0006)) + texture(uShadow, vec3(q.xy + vec2(t, t) * .7, q.z - .0006));
  return v * .25;
}
vec3 fogged(vec3 c, vec3 P){
  vec3 d = P - uEye; float L = length(d);
  float k = uFog * (.3 + .7 * exp(-max(P.y, 0.) / 110.)) * uHaze;
  float f = 1. - exp(-max(L - 220., 0.) * k);
  vec3 dn = normalize(d);
  // haze lit by the sun: bright towards it, where the light scatters forwards
  float sg = max(dot(dn, uSun), 0.);
  vec3 fc = skyAt(normalize(vec3(dn.x, max(dn.y, 0.) * .3, dn.z))) + uSunCol * (.05 * pow(sg, 3.) + .22 * pow(sg, 16.)) * (1. - uNight);
  fc += vec3(1., .8, .55) * .05 * lamps();
  return mix(c, fc, f) * uGain;
}
`;

const VS_BLD = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iA; layout(location=3) in vec4 iB;
uniform mat4 uVP; uniform vec4 uClear;
out vec3 vP; out vec3 vN; out vec2 vF; flat out vec4 vB; flat out float vSeed;
void main(){
  vec3 s = iB.xyz;
  if (iA.w < 10. && iA.x > uClear.x && iA.x < uClear.z && iA.z > uClear.y && iA.z < uClear.w) s = vec3(0.);
  vec3 P = vec3(iA.x + aP.x * s.x, iA.y + aP.y * s.y, iA.z + aP.z * s.z);
  // Shear the unit box in Y and transform the normal by the inverse transpose.
  if (iB.w == 6.) P.y += aP.z * iA.w;
  vP = P; vN = aN;
  if (iB.w == 6.) vN.z -= aN.y * iA.w / max(.001, s.z);
  float u = abs(aN.x) > .5 ? (aP.z + .5) * s.z : (aP.x + .5) * s.x;
  vF = vec2(u, aP.y * s.y);
  vB = vec4(s, iB.w == 6. ? 3. : iB.w); vSeed = iA.w;
  gl_Position = uVP * vec4(P, 1.);
}`;

const FS_BLD = `#version 300 es
precision highp float;
${COMMON}
in vec3 vP; in vec3 vN; in vec2 vF; flat in vec4 vB; flat in float vSeed;
uniform float uTint; // 1 for colour stock: stone is buff, brick is red, glass is cool
out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uEye - vP);
  float mat = vB.w, sd = vSeed, H = vB.y;
  float sh = shadowAt(vP, N) * cloudShade(vP);
  float sun = max(dot(N, uSun), 0.) * sh;
  vec3 amb = mix(uAmbDn, uAmbUp, N.y * .5 + .5);
  vec3 col;
  if (mat > 4.5) {
    // a tree: a dark, broken crown
    vec2 q = vF / 2.2 + sd * 30.;
    float leaf = .5 + .5 * vnoise(q) * vnoise(q * 2.3 + 4.);
    float edge = smoothstep(0., .35, min(vF.x, (abs(N.x) > .5 ? vB.z : vB.x) - vF.x) / 3.) * smoothstep(0., 1.5, vF.y);
    col = .07 * leaf * (1. + .5 * N.y) * (uSunCol * sun * .8 + amb) * mix(.55, 1., edge);
  } else if (mat > 3.5) {
    // stone: the quay walls and the piers, big courses of blocks, wet and dark near the water
    float blk = step(.06, fract(vF.y / 1.1)) * step(.04, fract(vF.x / 2.3 + .5 * step(.5, fract(vF.y / 2.2))));
    float wet = smoothstep(1.6, 0., vF.y);
    col = (.3 + .08 * vnoise(vF * .7)) * (.82 + .18 * blk) * (1. - .6 * wet) * (uSunCol * sun + amb);
  } else if (mat > 2.5) {
    // steel: bridge decks, towers, masts; lamps along the bridge rails at night
    col = .16 * (uSunCol * sun + amb);
    col += vec3(1., .85, .65) * .8 * lamps() * step(.99, fract(vP.z / 9.)) * step(abs(N.y), .5) * step(H, 3.) * step(1.5, vF.y);
  } else if (N.y > .5) {
    // the roof: tar and gravel, a parapet round its edge
    float g = .07 + .07 * vnoise(vP.xz * .7) + .04 * hash12(floor(vP.xz * 3.)) + .05 * step(.6, fract(sd * 11.));
    col = g * (uSunCol * sun + amb);
  } else {
    float fh = 3.3 + floor(fract(sd * 3.7) * 4.) * .3;
    float cw = mat > 1.5 ? 1.7 : 2.7 + fract(sd * 7.3) * 1.;
    float wallA = mat < .5 ? .42 + .18 * fract(sd * 13.1) : mat < 1.5 ? .14 + .08 * fract(sd * 5.9) : .2;
    float base = vP.y - vF.y;
    float v = vF.y - (base > .5 ? 0. : 4.6);
    float fl = floor(v / fh), fv = fract(v / fh), ci = floor(vF.x / cw), fu = fract(vF.x / cw);
    float wx = mat > 1.5 ? .06 : .2 + .06 * fract(sd * 2.3), wy0 = mat > 1.5 ? .06 : .3, wy1 = mat > 1.5 ? .94 : .84;
    float faceW = abs(N.x) > .5 ? vB.z : vB.x;
    float inside = step(1.2, vF.x) * step(vF.x, faceW - 1.2) * step(0., v) * step(vF.y, H - 2.2);
    float win = inside * step(wx, fu) * step(fu, 1. - wx) * step(wy0, fv) * step(fv, wy1);
    // seen from far, the pattern is replaced by its average so it does not shimmer
    float fw = max(length(fwidth(vF)), 1e-4), far = smoothstep(.35, 1.1, fw / min(cw, fh));
    float cover = (1. - 2. * wx) * (wy1 - wy0) * step(H, 400.);
    win = mix(win, cover * inside, far);
    // the ground floor: shop windows under a band
    float shop = step(base, .5) * step(.5, vF.y) * step(vF.y, 3.9) * step(.12, fract(vF.x / 6.)) * step(fract(vF.x / 6.), .88) * step(1.5, vF.x) * step(vF.x, faceW - 1.5);
    shop = mix(shop, .5 * step(base, .5) * step(.5, vF.y) * step(vF.y, 3.9), far);
    // light reaching into the street canyon, less at the bottom
    float ao = mix(.35, 1., smoothstep(0., 40., vP.y));
    // the walls: courses and stains, a cornice at the top
    float course = mix(.92 + .08 * step(.08, fract(vF.y / fh)), .96, far);
    float stain = .85 + .3 * vnoise(vec2(vF.x * .15, vF.y * .04) + sd * 40.);
    float cornice = 1. + .3 * smoothstep(H - 2.3, H - 1.9, vF.y);
    vec3 hue = mat < .5 ? mix(vec3(1.12, 1., .8), vec3(1.02, .98, .92), fract(sd * 7.7)) : mat < 1.5 ? mix(vec3(1.45, .78, .58), vec3(1.25, .86, .7), fract(sd * 3.1)) : vec3(.9, .98, 1.08);
    vec3 wall = wallA * mix(vec3(1.), hue, uTint) * course * stain * cornice * (uSunCol * sun + amb * ao + vec3(.03, .027, .022) * lamps() * (1. - smoothstep(0., 60., vP.y) * .6));
    // glass mirrors the sky; at night a share of the windows is lit
    vec3 Rf = reflect(-V, N);
    float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
    float pane = hash12(vec2(fl + sd * 91., ci));
    vec3 glass = mix(vec3(.012), skyAt(Rf) * (.5 + .3 * pane), .15 + .7 * fr) * (mat > 1.5 ? 1.15 : .75);
    glass += uSunCol * pow(max(dot(Rf, uSun), 0.), 160.) * 2.5 * sh;
    // lit rooms: offices by whole floors, flats window by window; never two alike
    float share = uLit * (.5 + .9 * fract(sd * 17.));
    float lit = mat > 1.5 ? step(hash12(vec2(fl, sd * 53.)), share) * step(.25, hash12(vec2(ci, fl + sd))) : step(pane, share);
    float warm = (.25 + 1.5 * pow(hash12(vec2(ci * 1.7, fl + sd * 13.)), 2.)) * (.7 + .3 * smoothstep(wy0, wy1, fv));
    warm *= mix(1., .55 + .45 * step(.5, fract(fv * 9.)), step(.7, hash12(vec2(ci + 3., fl * 1.3 + sd))));
    float avg = share * .55;
    if (sd >= 10.) {
      // a tower of the chart: lit from the ground up to its share of the height, nearly every room
      float lf = (sd - 10.) * H, on = step(vF.y, lf);
      lit = on * step(.06, hash12(vec2(ci * 3.1, fl + 7.)));
      warm = (1. + .7 * hash12(vec2(ci, fl * 1.7))) * (.75 + .25 * smoothstep(wy0, wy1, fv));
      avg = .95 * on;
    }
    vec3 lamp = vec3(1., .86, .66) * mix(warm * lit, avg, far) * uNight;
    col = mix(wall, glass * ao + lamp, win);
    float bay = hash12(vec2(floor(vF.x / 6.), sd * 31.));
    col = mix(col, mix(vec3(.02), skyAt(Rf) * .3, fr) + vec3(1., .85, .6) * (.15 + 1.1 * step(.45, bay) * bay) * lamps(), shop);
    // the street lamps light the lowest floors
    col += vec3(1., .85, .62) * .3 * lamps() * exp(-vP.y / 6.) * wallA;
  }
  o = vec4(fogged(col, vP), 1.);
}`;

const VS_GND = `#version 300 es
layout(location=0) in vec2 aP;
uniform mat4 uVP; uniform float uGY;
out vec3 vP;
void main(){ vP = vec3(aP.x, uGY, aP.y); gl_Position = uVP * vec4(vP, 1.); }`;

const FS_GND = `#version 300 es
precision highp float;
${COMMON}
in vec3 vP; out vec4 o;
uniform vec4 uLay; // AX, AW, SZ, SW
uniform vec4 uLay2; // WALK, river z0, z1, extent
uniform float uPaint; // road paint: 1 today, 0 before there was any
uniform float uGY;   // 0 the land, below 0 the water
void main(){
  vec2 p = vP.xz; vec3 N = vec3(0, 1, 0), V = normalize(uEye - vP);
  float AX = uLay.x, AW = uLay.y, SZ = uLay.z, SW = uLay.w, WALK = uLay2.x;
  float ax = abs(mod(p.x + AX * .5, AX) - AX * .5), sz = abs(mod(p.y + SZ * .5, SZ) - SZ * .5);
  float sh = shadowAt(vP, N) * cloudShade(vP), sun = max(uSun.y, 0.) * sh;
  vec3 light = uSunCol * sun + uAmbUp * .9;
  float alb; vec3 col;
  bool onA = ax < AW * .5, onS = sz < SW * .5;
  bool river = p.y > uLay2.y && p.y < uLay2.z;
  bool outside = abs(p.x) > uLay2.w || abs(p.y) > uLay2.w * 1.1;
  float street = 0.;
  // paint on the road fades to nothing when a pixel is wider than a stripe
  float px = fwidth(p.x) + fwidth(p.y), mk = 1. - smoothstep(.12, .45, px);
  if (river != (uGY < 0.)) discard;
  if (river) {
    // the water: dark, mirroring the sky, the sun's glitter on the ripples
    vec2 q1 = p * .045 + vec2(uTime * .3, uTime * .1), q2 = p * .21 + vec2(-uTime * .5, uTime * .35), q3 = p * vec2(.9, 1.4) + vec2(uTime * .9, -uTime * .6);
    float e = .5;
    vec2 g1 = vec2(vnoise(q1 + vec2(e, 0)) - vnoise(q1 - vec2(e, 0)), vnoise(q1 + vec2(0, e)) - vnoise(q1 - vec2(0, e)));
    vec2 g2 = vec2(vnoise(q2 + vec2(e, 0)) - vnoise(q2 - vec2(e, 0)), vnoise(q2 + vec2(0, e)) - vnoise(q2 - vec2(0, e)));
    vec2 g3 = vec2(vnoise(q3 + vec2(e, 0)) - vnoise(q3 - vec2(e, 0)), vnoise(q3 + vec2(0, e)) - vnoise(q3 - vec2(0, e)));
    // seen from far the ripples average out into a smooth mirror; near, the small ones show
    float calm = smoothstep(.3, 3., px), fine = 1. - smoothstep(.05, .5, px);
    vec2 gs = g1 * .5 * (1. - calm * .7) + g2 * .45 * (1. - calm) + g3 * .55 * fine;
    vec3 n = normalize(vec3(gs.x * .3, 1., gs.y * .3));
    vec3 R = reflect(-V, n); R.y = abs(R.y);
    float fr = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.);
    // the banks' buildings darken the mirror near them
    float bank = min(p.y - uLay2.y, uLay2.z - p.y);
    col = mix(vec3(.01), skyAt(R) * mix(.3, 1., smoothstep(4., 60., bank)), .12 + .85 * fr);
    col += uSunCol * (pow(max(dot(R, uSun), 0.), 40.) * .5 + pow(max(dot(R, uSun), 0.), 900.) * 45.) * sh * (1. - uNight) * (1. - calm * .8);
    // from afar the countless small glints merge into one broad sheen towards the sun
    vec3 Hv = normalize(V + uSun); float ch = max(Hv.y, .05), t2 = (1. - ch * ch) / (ch * ch);
    col += uSunCol * exp(-t2 / .025) / (ch * ch * ch * ch) * .06 * fr * sh * (1. - uNight) * (.35 + .65 * calm);
    // the banks' lights trembling in it at night, drawn down into columns
    float c1 = step(.8, vnoise(vec2(p.x * 1.3, p.y * .05 + uTime * 1.5))) * (1. - calm);
    col += vec3(1., .85, .6) * lamps() * .3 * c1 * (exp(-max(p.y - uLay2.y, 0.) / 22.) + exp(-max(uLay2.z - p.y, 0.) / 22.));
  } else if (outside) {
    col = (.12 + .06 * vnoise(p * .02)) * light;
  } else if (onA || onS) {
    // asphalt, worn darker in the lanes; lane lines along the avenues; zebras at the corners
    alb = .075 + .03 * vnoise(p * .5) + .02 * vnoise(p * 3.);
    float paint = 0.;
    if (onA && !onS) {
      alb *= 1. - .25 * smoothstep(1.2, 0., abs(mod(ax, 3.5) - 1.75));
      paint += .3 * step(ax, .2) + .22 * step(abs(ax - 7.), .12) * step(.5, fract(p.y / 9.)) + .22 * step(abs(ax - 3.5), .12) * step(.5, fract(p.y / 9.));
      if (sz < SW * .5 + 4.5) paint += .42 * step(.5, fract(p.x / 1.1)) * step(ax, AW * .5 - .6);
    } else if (onS && !onA) {
      paint += .2 * step(sz, .12) * step(.5, fract(p.x / 7.));
      if (ax < AW * .5 + 4.5) paint += .42 * step(.5, fract(p.y / 1.1)) * step(sz, SW * .5 - .6);
    }
    col = (alb + paint * mk * uPaint + .015 * (1. - mk)) * light;
    street = 1.;
  } else if (ax < AW * .5 + WALK || sz < SW * .5 + WALK) {
    // the pavement: slabs, a kerb
    float slab = mix(step(.04, fract(p.x / 1.8)) * step(.04, fract(p.y / 1.8)), .95, 1. - mk);
    alb = (.24 + .05 * vnoise(p * .8)) * (.9 + .1 * slab);
    float kerb = step(min(abs(ax - AW * .5), abs(sz - SW * .5)), .3) * mk;
    col = mix(alb, .4, kerb) * light;
    street = 1.;
  } else {
    // the parks and the yards inside the blocks: grass and gravel
    alb = .1 + .06 * vnoise(p * .3) + .03 * vnoise(p * 2.);
    col = alb * light;
  }
  // pools of lamp light along the streets at night
  if (street > 0. && lamps() > 0.) {
    vec2 l = vec2(mod(p.x + 15., 30.) - 15., mod(p.y + 15., 30.) - 15.);
    float d = min(min(abs(ax - AW * .5 - 1.), abs(sz - SW * .5 - 1.)), 40.);
    float pool = exp(-d * d / 30.) * (exp(-l.y * l.y / 60.) * step(ax, AW * .5 + WALK + 2.) + exp(-l.x * l.x / 60.) * step(sz, SW * .5 + WALK + 2.));
    col += vec3(1., .85, .62) * .5 * lamps() * mix(pool, .12, 1. - mk);
  }
  o = vec4(fogged(col, vP), 1.);
}`;

const VS_SKY = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vQ;
void main(){ vQ = P[gl_VertexID]; gl_Position = vec4(P[gl_VertexID], 1., 1.); }`;

const FS_SKY = `#version 300 es
precision highp float;
${COMMON}
in vec2 vQ; out vec4 o;
uniform mat4 uInvVP;
void main(){
  vec4 a = uInvVP * vec4(vQ, -1., 1.), b = uInvVP * vec4(vQ, 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  vec3 c = skyAt(d);
  if (d.y > .01) {
    // a sheet of cloud high over the city, driven by the wind of the time-lapse
    float t = (1600. - uEye.y) / d.y;
    vec2 q = (uEye.xz + d.xz * t + uWind * uTime * 2.) / 2600.;
    float n = fbm(q * 1.6) * .7 + fbm(q * 5.1 + 3.) * .3;
    float dens = smoothstep(.56 - uCloud * .3, .92 - uCloud * .25, n);
    float sg = max(dot(d, uSun), 0.), thin = 1. - smoothstep(.1, .7, dens);
    // grey bellies, edges lit silver where the sun shines through them
    vec3 cc = (uAmbUp * .8 + uSunCol * .1 * max(uSun.y, .1)) * (.7 + .45 * thin) + uSunCol * pow(sg, 7.) * (.25 + .9 * thin);
    cc = mix(cc, vec3(.03, .03, .032) + vec3(1., .8, .55) * .06 * exp(-d.y * 5.), uNight);
    c = mix(c, cc, dens * smoothstep(.01, .1, d.y));
  }
  // the city's glow on the haze at night
  c += vec3(1., .8, .55) * .12 * uNight * exp(-max(d.y, 0.) * 14.);
  o = vec4(c * uGain, 1.);
}`;

const VS_STREAK = `#version 300 es
layout(location=0) in vec2 aC;          // corner: x along (0..1), y across (-1..1)
layout(location=2) in vec4 iA;          // x0, z0, x1, z1
layout(location=3) in vec4 iB;          // y, width (< 0: a standing figure that tall), light (night), dark (day)
uniform mat4 uVP; uniform vec3 uEye; uniform float uFocal;
out vec2 vC; out vec2 vK; flat out float vFig; flat out float vLen; flat out float vW;
void main(){
  vec3 a = vec3(iA.x, iB.x, iA.y), b = vec3(iA.z, iB.x, iA.w);
  vec3 dir = b - a; float L = length(dir); dir = L > 1e-4 ? dir / L : vec3(1, 0, 0);
  vec3 P = mix(a, b, aC.x);
  if (iB.y < 0.) {
    // a person: an upright card facing the camera, stretched along the way walked
    float h = -iB.y, w = h * .27;
    vec3 v = P - uEye; vec3 hz = normalize(vec3(-v.z, 0., v.x));
    P += hz * (aC.x * 2. - 1.) * w * .5 + vec3(0., (aC.y * .5 + .5) * h, 0.);
    float sweep = abs(dot(b - a, hz));
    vC = vec2((aC.x * 2. - 1.) * (1. + sweep / w), aC.y * .5 + .5); vK = iB.zw; vFig = 1. + sweep / w; vLen = 0.; vW = w;
  } else {
    vec3 side = normalize(cross(dir, P - uEye));
    // never thinner than a pixel and a half: a far trail is widened and dimmed by as much
    float dist = max(length(P - uEye), 1.), w = max(iB.y, 1.6 * dist / uFocal), k = iB.y / w;
    P += side * aC.y * w * .5 - dir * w * .5 * (1. - 2. * aC.x);
    // along the trail in metres, the same for every vertex of it, so its ends fade the same everywhere
    vLen = L + iB.y; vW = max(iB.y, .3); vC = vec2(aC.x * vLen, aC.y); vK = iB.zw * vec2(k, k); vFig = 0.;
  }
  gl_Position = uVP * vec4(P, 1.);
}`;

const FS_STREAK = `#version 300 es
precision highp float;
in vec2 vC; in vec2 vK; flat in float vFig; flat in float vLen; flat in float vW; out vec4 o;
uniform float uNight, uGain;
void main(){
  float a, ah;
  if (vFig > 0.) {
    // a figure smeared by the exposure: a body, a head, thinning out along the smear
    float x = abs(vC.x), y = vC.y, sm = vFig;
    float body = smoothstep(sm, sm - .35, x) * smoothstep(1.0, .86, y) * step(.0, y);
    float neck = smoothstep(.8, .76, y) + smoothstep(.82, .86, y) * smoothstep(1.0, .94, y) * .9;
    a = ah = body * mix(.55, 1., neck) / sm;
  } else {
    // light falls off softly across a trail; a body (a car, a person from above) has an edge
    float e = min(vC.x, vLen - vC.x) * 2. / vW;
    // a flat core with a soft edge, so trails that overlap grow brighter, not wider
    a = smoothstep(1., .3, abs(vC.y)) * smoothstep(0., 1., e);
    ah = smoothstep(1., .55, abs(vC.y)) * smoothstep(0., .6, e);
  }
  // premultiplied: light adds (night), the dark body of a car or a person darkens (day)
  vec3 add = vec3(1., .9, .78) * vK.x * a * uNight * uGain;
  float dark = clamp(vK.y * ah, 0., 1.) * (1. - uNight * .85);
  o = vec4(add + vec3(.01) * dark, dark);
}`;

const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB;
uniform mat4 uVP; uniform vec4 uClear;
void main(){
  vec3 s = iB.xyz;
  if (iA.w < 10. && iA.x > uClear.x && iA.x < uClear.z && iA.z > uClear.y && iA.z < uClear.w) s = vec3(0.);
  vec3 P = vec3(iA.x + aP.x * s.x, iA.y + aP.y * s.y, iA.z + aP.z * s.z);
  if (iB.w == 6.) P.y += aP.z * iA.w;
  gl_Position = uVP * vec4(P, 1.);
}`;
const FS_DEPTH = `#version 300 es
precision mediump float; void main(){}`;

const VS_FULL = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
void main(){ gl_Position = vec4(P[gl_VertexID], 0., 1.); }`;

const FS_PRINT = `#version 300 es
precision highp float;
uniform sampler2D uHdr, uOver;
uniform vec2 uR;
uniform vec3 uWeave;
uniform float uStep, uExp, uGrain, uHal, uVig, uBlack, uWhite, uFlick, uSoft, uCon, uColour;
out vec4 o;
uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(uvec3 p){ return float(ihash(p.x + ihash(p.y + ihash(p.z)))) / 4294967295.; }
float grainAt(vec2 px, uint f){
  vec2 q = px / 1.6; vec2 i = floor(q), t = fract(q); t = t * t * (3. - 2. * t);
  uvec2 c = uvec2(ivec2(i) + 8192);
  float a = rnd(uvec3(c, f)), b = rnd(uvec3(c + uvec2(1, 0), f)), cc = rnd(uvec3(c + uvec2(0, 1), f)), d = rnd(uvec3(c + uvec2(1, 1), f));
  return (mix(mix(a, b, t.x), mix(cc, d, t.x), t.y) - .5) * 1.6 + (rnd(uvec3(uvec2(px), f + 977u)) - .5) * .6;
}
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y), c = uR * .5, d = px - c;
  float cs = cos(uWeave.z), sn = sin(uWeave.z);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + c - uWeave.xy;
  vec2 uv = vec2(q.x / uR.x, 1. - q.y / uR.y);
  vec3 s0 = texture(uHdr, uv).rgb, s1 = textureLod(uHdr, uv, 1.).rgb;
  float L = lum(mix(s0, s1, uSoft)) * uExp * uFlick;
  // halation: bright light spreading into the emulsion around it
  // (several taps of two blurred levels, so the glow is round and has no blocks in it)
  float hb = 0.; vec2 px3 = 8. / uR, px5 = 32. / uR;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 o = vec2(float(i), float(j));
    float k = (i == 0 && j == 0) ? .25 : (i == 0 || j == 0) ? .125 : .0625;
    hb += k * (lum(textureLod(uHdr, uv + o * px3 * .9, 3.).rgb) * .45 + lum(textureLod(uHdr, uv + o * px5 * .9, 5.).rgb) * .55);
  }
  L += uHal * max(hb * uExp - .55, 0.) * .5;
  // the same in colour, for colour stock (uColour)
  vec3 C = max(mix(s0, s1, uSoft) * uExp * uFlick + uHal * max(hb * uExp - .55, 0.) * .5, 0.);
  C = clamp((C * (2.51 * C + .03)) / (C * (2.43 * C + .59) + .14), 0., 1.);
  C = mix(C, C * C * (3. - 2. * C), uCon);
  // the print's curve: a toe, a long shoulder, then contrast
  L = max(L, 0.);
  L = (L * (2.51 * L + .03)) / (L * (2.43 * L + .59) + .14);
  L = clamp(L, 0., 1.);
  L = mix(L, L * L * (3. - 2. * L), uCon);
  // what is printed with the picture: type, gutters, dust
  vec4 ov = texture(uOver, vec2(q.x / uR.x, q.y / uR.y));
  L = mix(L, lum(ov.rgb), ov.a);
  // grain, strongest in the middle tones
  float g = grainAt(px, uint(uStep)), gk = uGrain * g * (.02 + .16 * L * (1. - L));
  L += gk;
  vec2 v = (px / uR - .5) * vec2(uR.x / uR.y, 1.);
  float vig = 1. - uVig * smoothstep(.45, 1.25, length(v) * 1.1);
  L *= vig;
  L = mix(L, .94, uWhite);
  L *= 1. - uBlack;
  // silver toning: the black a little lifted and cool, the white a little warm
  vec3 col = vec3(.035, .036, .04) + L * vec3(.95, .938, .912);
  col = mix(col, (C + gk) * vig * (1. - uBlack), uColour);
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

// ---------------------------------------------------------------- the sun and the hour

/** Light for an hour of the day (0–24): sun direction and colour, sky, ambient, night 0–1, lit windows. */
export function hourLight(hour) {
  const t = ((hour % 24) + 24) % 24;
  const day = clamp((t - 5.0) / 1.3) * clamp((20.7 - t) / 1.3);
  const az = ((t - 6) / 13) * Math.PI;                     // east at 6, south at 12.5, west at 19
  const elR = Math.sin(((t - 5.5) / 14.2) * Math.PI) * 0.95;
  const el = Math.max(elR, 0.035);
  const sun = v3.norm([Math.cos(az), el, Math.sin(az) * 0.55 + 0.25]);
  const low = 1 - clamp(el / 0.4);                         // warm and low near the ends of the day
  const night = 1 - day;
  const s = 6 * clamp(elR / 0.08) * day;
  const sunCol = [s, s * (1 - 0.1 * low), s * (1 - 0.25 * low)];
  const top = [0.15 * day + 0.004, 0.23 * day + 0.006, 0.42 * day + 0.012];
  const hor = [0.68 * day + 0.035 * night, 0.72 * day + 0.035 * night, 0.78 * day + 0.045 * night].map(v => v * (1 - 0.35 * low * day));
  const ambUp = top.map((v, i) => v * 1.6 + hor[i] * 0.2 + 0.004), ambDn = hor.map(v => v * 0.3);
  const lit = night > 0 ? (t > 12 ? 0.6 - clamp((t - 22) / 4) * 0.4 : 0.2 + clamp((t - 4) / 2) * 0.12) : 0;
  return { sun, sunCol, top, hor, ambUp, ambDn, night, lit: Math.max(lit, night * 0.2), day };
}

// ---------------------------------------------------------------- traffic and crowds

/**
 * Cars as segments of light: each lane a stream of cars at a steady speed; a car at time t is
 * drawn from where it was at t − exposure to where it is, so a long exposure pulls it out into
 * a trail. A trail's light per metre does not depend on the exposure (a lamp leaves the same
 * light wherever it passes); its darkness by day thins out the longer it is (the car stood on
 * each spot for only part of the exposure). Only lanes near `focus` within `reach` m are emitted.
 */
function traffic(out, t, exposure, focus, reach, rate = 1, bodies = true, quiet = null) {
  const L = 2 * NZS * SZ, Lx = 2 * NXA * AX;
  const emit = (x0, z0, x1, z1, y, w, light, k = 1) => {
    const len = Math.hypot(x1 - x0, z1 - z0) + 4.5, zm = (z0 + z1) / 2;
    light *= k;
    if (zm > RIVER[0] - 4 && zm < RIVER[1] + 4) y += 0.65; // on a bridge deck
    // the body of the car (a dark smear by day), and its two lamps (two lines of light at night)
    if (bodies) out.push(x0, z0, x1, z1, y, 1.7, 0, 0.85 * Math.min(1, 4.5 / len));
    const along = z1 !== z0, ox = along ? 0.68 : 0, oz = along ? 0 : 0.68;
    out.push(x0 - ox, z0 - oz, x1 - ox, z1 - oz, y - 0.1, w, light, 0, x0 + ox, z0 + oz, x1 + ox, z1 + oz, y - 0.1, w, light, 0);
  };
  for (let ia = -NXA + 1; ia < NXA; ia++) {
    const x = ia * AX; if (Math.abs(x - focus[0]) > reach) continue;
    for (const [off, dir] of [[-9, -1], [-5.5, -1], [-2, -1], [2, 1], [5.5, 1], [9, 1]]) {
      const n = Math.round(26 * rate), sp = 11 + h1(ia, off) * 7;
      for (let k = 0; k < n; k++) {
        const ph = h1(ia, off, k) * L, s1 = ((ph + dir * sp * t) % L + L) % L - L / 2, s0 = s1 - dir * sp * exposure;
        if (Math.abs(s1 - focus[1]) > reach && Math.abs(s0 - focus[1]) > reach) continue;
        if (Math.max(s0, s1) > RIVER[0] - 6 && Math.min(s0, s1) < RIVER[1] + 6 && !LAYOUT.bridges.includes(x)) continue;
        // a quiet stretch [x0, z0, x1, z1]: the cars pass under it, as through a tunnel
        let a = Math.min(s0, s1), b = Math.max(s0, s1);
        if (quiet && x + off > quiet[0] && x + off < quiet[2] && b > quiet[1] && a < quiet[3]) {
          if (a >= quiet[1] && b <= quiet[3]) continue;
          if (quiet[1] - a > b - quiet[3]) b = quiet[1]; else a = quiet[3];
        }
        const toward = dir > 0; // driving south, towards the camera of most shots: headlights
        emit(x + off, toward ? a : b, x + off, toward ? b : a, toward ? 0.75 : 0.95, 0.24, toward ? 9 : 2.6, 0.45 + 1.1 * h1(k, ia, off * 3));
      }
    }
  }
  for (let is = -NZS + 1; is < NZS; is++) {
    const z = is * SZ; if (Math.abs(z - focus[1]) > reach || (z > RIVER[0] - 20 && z < RIVER[1] + 20)) continue;
    for (const [off, dir] of [[-3, -1], [3, 1]]) {
      const n = Math.round(14 * rate), sp = 8 + h1(is, off) * 5;
      for (let k = 0; k < n; k++) {
        const ph = h1(is, off, k + 50) * Lx, s1 = ((ph + dir * sp * t) % Lx + Lx) % Lx - Lx / 2, s0 = s1 - dir * sp * exposure;
        if (Math.abs(s1 - focus[0]) > reach) continue;
        emit(s0, z + off, s1, z + off, 0.8, 0.24, 4.5, 0.45 + 1.1 * h1(k, is, off * 5));
      }
    }
  }
}

/**
 * People near `focus`: walkers on the pavements, smeared by the exposure (`upright` cards for
 * shots from the street, flat dots for shots from above); and, at a crossing (`crossing` [x,
 * z]), crowds that wait at the kerbs and stream over the zebras when their light changes, the
 * avenue's crossings in the first half of each `cycle` s, the street's in the second.
 */
function crowd(out, t, exposure, focus, n, crossing, cycle = 4, upright = false, sun = [0, 1, 0], day = 1, reach = 900) {
  const R = rng('crowd'), ex = Math.min(exposure, 1.2);
  // seen from above, each one also throws a shadow away from the sun
  const sy = Math.max(sun[1], 0.12), shx = (-sun[0] / sy) * 1.7, shz = (-sun[2] / sy) * 1.7, shade = 0.5 * day * (sun[1] > 0.05 ? 1 : 0);
  const put = (x0, z0, x1, z1, dark = 0.9) => {
    if (upright) { out.push(x0, z0, x1, z1, 0, -1.72, 0, dark); return; }
    if (shade > 0) out.push(x1, z1, x1 + shx, z1 + shz, 0.05, 0.55, 0, shade);
    out.push(x0, z0, x1, z1, 0.9, 0.7, 0, dark);
  };
  for (let i = 0; i < n; i++) {
    const ia = Math.round((focus[0] + (R() - 0.5) * Math.min(600, reach * 1.2)) / AX), side = R() < 0.5 ? -1 : 1, x = ia * AX + side * (AW / 2 + 0.8 + R() * (WALK - 1.6));
    const dir = R() < 0.5 ? -1 : 1, sp = 1.1 + R() * 0.6, span = Math.min(900, reach * 1.6), z1 = focus[1] + (((R() * span + dir * sp * t) % span + span) % span) - span / 2;
    if (z1 > RIVER[0] - 15 && z1 < RIVER[1] + 15) continue;
    if (Math.abs((((z1 + SZ / 2) % SZ) + SZ) % SZ - SZ / 2) < SW / 2) continue; // not standing in the street
    put(x, z1 - dir * sp * ex, x, z1);
  }
  if (crossing) {
    const [cx, cz] = crossing, ph = ((t % cycle) + cycle) % cycle / cycle;
    for (let i = 0; i < (crossing[2] ?? 200); i++) {
      const Rp = rng(`x${i}`), across = i % 2 === 0, half = across ? ph * 2 : ph * 2 - 1;
      const from = Rp() < 0.5 ? -1 : 1, zebra = Rp() < 0.5 ? -1 : 1, lane = (Rp() - 0.5) * 3.8;
      const start = Rp() * 0.22, dur = 0.5 + Rp() * 0.25, back = (across ? AW : SW) / 2 + 0.8 + Rp() * 4.5, arrive = Rp() * 0.9, crowdX = (Rp() - 0.5) * 4.5;
      // in the other half of the cycle they gather at the kerb, one by one, and wait
      const other = across ? half - 1 : half + 1;
      if (((across && half > 1) || (!across && half < 0)) && other < arrive) continue;
      const prog = half < 0 || half > 1 ? 0 : clamp((half - start) / dur), prev = half < 0 || half > 1 ? 0 : clamp((half - ex / (cycle / 2) - start) / dur);
      if (prog >= 1) continue;
      // a knot of people at the kerb, waiting; then the stream over; then gone into the far crowd
      if (across) {
        const z = cz + zebra * (SW / 2 + 2.25) + lane;
        const xA = cx + from * back, xB = cx - from * back;
        put(mix(xA, xB, prev), z + crowdX * (1 - prev), mix(xA, xB, prog), z + crowdX * (1 - prog), 0.95);
      } else {
        const x = cx + zebra * (AW / 2 + 2.25) + lane;
        const zA = cz + from * back, zB = cz - from * back;
        put(x + crowdX * (1 - prev), mix(zA, zB, prev), x + crowdX * (1 - prog), mix(zA, zB, prog), 0.95);
      }
    }
  }
}

/** The street lamps near `focus`: points of light along both kerbs of every avenue and street. */
function streetLamps(out, focus, reach, power) {
  for (let ia = -NXO + 1; ia < NXO; ia++) {
    const x = ia * AX; if (Math.abs(x - focus[0]) > reach) continue;
    for (let z = Math.ceil((focus[1] - reach) / 30) * 30; z < focus[1] + reach; z += 30) {
      if (z > RIVER[0] - 8 && z < RIVER[1] + 8) continue;
      for (const sx of [-1, 1]) { const lx = x + sx * (AW / 2 + 0.8), lz = z + sx * 15; out.push(lx, lz, lx, lz, 8.5, 0.45, power, 0); }
    }
  }
  for (let is = -NZO + 1; is < NZO; is++) {
    const z = is * SZ; if (Math.abs(z - focus[1]) > reach || (z > RIVER[0] - 10 && z < RIVER[1] + 10)) continue;
    for (let x = Math.ceil((focus[0] - reach) / 30) * 30 + 15; x < focus[0] + reach; x += 30) {
      for (const sz of [-1, 1]) { const lz = z + sz * (SW / 2 + 0.8); out.push(x, lz, x, lz, 7, 0.4, power * 0.7, 0); }
    }
  }
}

// ---------------------------------------------------------------- the renderer

const STRIP = 12;

const BOX = (() => {
  // a unit box on the ground: x, z in −0.5…0.5, y in 0…1; five faces with outward normals
  const P = [], faces = [
    [[0, 1, 0], [[-.5, 1, -.5], [-.5, 1, .5], [.5, 1, .5], [.5, 1, -.5]]],
    [[0, 0, 1], [[-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]]],
    [[0, 0, -1], [[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5]]],
    [[1, 0, 0], [[.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5]]],
    [[-1, 0, 0], [[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5]]],
  ];
  for (const [n, q] of faces) for (const i of [0, 1, 2, 0, 2, 3]) P.push(...q[i], ...n);
  return new Float32Array(P);
})();

export class City {
  constructor(canvas, W, H, { seed = 'city' } = {}) {
    this.W = W; this.H = H; this.canvas = canvas;
    canvas.width = W; canvas.height = H;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    this.u = Math.min(W, H) / 100;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.bld = buildCity(seed); this.nBld = this.bld.length / 8;
    this._programs(); this._buffers(); this._targets();
    this.over = document.createElement('canvas'); this.over.width = W; this.over.height = H;
    this.g = this.over.getContext('2d');
    this.shadowKey = null;
  }

  _prog(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`); return s; };
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    p.u = u; return p;
  }
  _programs() {
    this.P = { bld: this._prog(VS_BLD, FS_BLD, 'buildings'), gnd: this._prog(VS_GND, FS_GND, 'ground'), sky: this._prog(VS_SKY, FS_SKY, 'sky'), streak: this._prog(VS_STREAK, FS_STREAK, 'streaks'), depth: this._prog(VS_DEPTH, FS_DEPTH, 'depth'), print: this._prog(VS_FULL, FS_PRINT, 'print') };
  }
  _buffers() {
    const gl = this.gl;
    // buildings: the box and its instances
    this.vaoB = gl.createVertexArray(); gl.bindVertexArray(this.vaoB);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, BOX, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, (this.nBld + 64) * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(3, 1);
    // the shadow pass draws the same instances unsorted
    this.vaoD = gl.createVertexArray(); gl.bindVertexArray(this.vaoD);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    this.ibD = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibD); gl.bufferData(gl.ARRAY_BUFFER, (this.nBld + 64) * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(3, 1);
    // the ground: one big quad
    this.vaoG = gl.createVertexArray(); gl.bindVertexArray(this.vaoG);
    const E = 6000, gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-E, -E, -E, E, E, E, -E, -E, E, E, E, -E]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    // streaks: a quad and its instances
    this.vaoS = gl.createVertexArray(); gl.bindVertexArray(this.vaoS);
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    // a ribbon of STRIP pieces, so a long trail that passes the camera bends smoothly instead of twisting
    const strip = [];
    for (let i = 0; i < STRIP; i++) { const a = i / STRIP, b = (i + 1) / STRIP; strip.push(a, -1, b, -1, b, 1, a, -1, b, 1, a, 1); }
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    this.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferData(gl.ARRAY_BUFFER, 24000 * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(3, 1);
    this.vaoF = gl.createVertexArray();
    gl.bindVertexArray(null);
  }
  _targets() {
    const gl = this.gl, W = this.W, H = this.H;
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    this.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, W, H);
    this.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, W, H);
    this.fbMS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbMS);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msD);
    const levels = Math.floor(Math.log2(Math.max(W, H))) + 1;
    this.hdr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.hdr); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbHdr = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbHdr); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.hdr, 0);
    const S = this.shadowSize = 2048;
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbSh = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSh);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.ovTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ovTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Starts a frame at clip time `time`: clears the picture and the overlay. */
  begin(time) {
    const gl = this.gl;
    this.time = time; this.step = Math.floor(time * 12 + 1e-6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbMS);
    gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, this.W, this.H);
    gl.clearColor(0.004, 0.004, 0.005, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.clearRect(0, 0, this.W, this.H);
    return this;
  }

  _shadow(L, c, r, clear) {
    const key = `${L.sun.map(v => v.toFixed(4)).join(',')}|${c.map(v => Math.round(v)).join(',')}|${Math.round(r)}|${clear.join(',')}${this.extraKey || ''}`;
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const gl = this.gl, S = this.shadowSize;
    const at = [c[0], 0, c[1]], eye = v3.add(at, v3.mul(L.sun, 3000));
    const view = M.lookAt(eye, at, Math.abs(L.sun[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0]);
    this.shadowM = M.mul(M.ortho(-r, r, -r, r, 200, 6400), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSh); gl.viewport(0, 0, S, S); gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(this.P.depth); gl.uniformMatrix4fv(this.P.depth.u.uVP, false, this.shadowM); gl.uniform4fv(this.P.depth.u.uClear, clear);
    const base = this.now || this.bld, all = this.extra && this.extra.length ? Float32Array.from([...base, ...this.extra]) : base;
    gl.bindVertexArray(this.vaoD); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibD); gl.bufferSubData(gl.ARRAY_BUFFER, 0, all);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, all.length / 8);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.shadowTexel = (2 * r) / S;
  }

  /**
   * One shot into the rectangle `rect` [x, y, w, h] (px, top left) of the frame. Camera `eye`,
   * `at`, `fov` (vertical, rad), `roll`; `hour` of the day; `t` the time of the city (traffic,
   * clouds, water: give it time × a time-lapse factor); `exposure` how long the shutter stays
   * open in city seconds (light trails); `cloud` cover 0–1; `haze`; `traffic` 0–1; `crowd`
   * people near the focus; `crossing` [x, z] for the pulsing crossing; `extra` boxes
   * ([cx, by, cz, seed, w, h, d, mat] × n) and `clear` [x0, z0, x1, z1] to empty a plot for them;
   * `quiet` [x0, z0, x1, z1] keeps the avenues free of cars there (under a label);
   * `mirror` true flips the picture left to right.
   */
  view(o) {
    const gl = this.gl, W = this.W, H = this.H;
    const [rx, ry, rw, rh] = o.rect || [0, 0, W, H];
    const L = hourLight(o.hour ?? 12), t = o.t ?? this.time;
    const extra = o.extra || [];
    this.extra = extra; this.extraKey = extra.length ? `|${extra.length}:${Array.from(extra).map(v => Math.round(v * 10)).join(',')}` : '';
    this.now = this._era(o.era); this.extraKey += `|era${o.era || 0}`;
    const clear = o.clear || [1e9, 1e9, -1e9, -1e9];
    const sc = o.shadowAt || [o.at[0], o.at[2]], sr = o.shadowR ?? clamp(v3.len(v3.sub(o.eye, o.at)) * 1.5, 220, 1700);
    this._shadow(L, sc, sr, clear);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbMS);
    gl.enable(gl.SCISSOR_TEST);
    const vy = H - ry - rh;
    gl.viewport(rx, vy, rw, rh); gl.scissor(rx, vy, rw, rh);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const eye = o.eye, at = o.at, fwd = v3.norm(v3.sub(at, eye));
    // looking steeply down, north is up in the frame; `roll` turns the picture about its centre
    let up = Math.abs(fwd[1]) > 0.9 ? [0, 0, -1] : [0, 1, 0];
    if (o.roll) { const r = v3.norm(v3.cross(fwd, up)); up = v3.add(v3.mul(up, Math.cos(o.roll)), v3.mul(r, Math.sin(o.roll))); }
    let proj = M.persp(o.fov ?? 0.8, rw / rh, 2, 9000);
    if (o.mirror) proj = M.mul(M.S(-1, 1, 1), proj);
    const VP = M.mul(proj, M.lookAt(eye, at, up));
    this.lastVP = VP; this.lastRect = [rx, ry, rw, rh];
    gl.frontFace(o.mirror ? gl.CW : gl.CCW);
    const common = p => {
      const u = p.u;
      gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uSunCol, L.sunCol);
      gl.uniform3fv(u.uAmbUp, L.ambUp); gl.uniform3fv(u.uAmbDn, L.ambDn); gl.uniform3fv(u.uSkyTop, L.top); gl.uniform3fv(u.uSkyHor, L.hor);
      gl.uniform1f(u.uNight, L.night); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uFog, o.fog ?? 0.00042); gl.uniform1f(u.uCloud, o.cloud ?? 0.5);
      gl.uniform1f(u.uLit, o.lit ?? L.lit); gl.uniform1f(u.uHaze, o.haze ?? 1); gl.uniform1f(u.uGain, o.gain ?? 1);
      gl.uniform2fv(u.uWind, o.wind || [6, 2]);
      if (u.uShadowM) gl.uniformMatrix4fv(u.uShadowM, false, this.shadowM);
      if (u.uShadow) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0); }
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND);
    // buildings, nearest first, so the far ones are hidden before they are shaded
    {
      const p = this.P.bld; gl.useProgram(p); common(p);
      gl.uniform4fv(p.u.uClear, clear); gl.uniform1f(p.u.uTint, o.colour ? 1 : 0);
      const all = extra.length ? Float32Array.from([...this.now, ...extra]) : this.now, n = all.length / 8;
      const keys = new Array(n);
      for (let i = 0; i < n; i++) { const j = i * 8; keys[i] = [(all[j] - eye[0]) ** 2 + (all[j + 2] - eye[2]) ** 2, i]; }
      keys.sort((a, b) => a[0] - b[0]);
      const sorted = new Float32Array(n * 8);
      keys.forEach(([, i], k) => sorted.set(all.subarray(i * 8, i * 8 + 8), k * 8));
      gl.bindVertexArray(this.vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sorted);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, n);
      gl.disable(gl.CULL_FACE);
    }
    // the ground
    {
      const p = this.P.gnd; gl.useProgram(p); common(p);
      gl.uniform4f(p.u.uLay, AX, AW, SZ, SW); gl.uniform4f(p.u.uLay2, WALK, RIVER[0], RIVER[1], NXO * AX + 60); gl.uniform1f(p.u.uPaint, o.era && o.era < 1932 ? 0 : 1);
      gl.bindVertexArray(this.vaoG);
      gl.uniform1f(p.u.uGY, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.uniform1f(p.u.uGY, WATER + 0.8); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    // the sky, only where nothing stands
    {
      const p = this.P.sky; gl.useProgram(p); common(p);
      gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP));
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.bindVertexArray(this.vaoF); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LESS);
    }
    // traffic and people, drawn out by the exposure
    {
      const S = [], focus = o.focus || [at[0], at[2]], reach = o.reach ?? 900, ex = o.exposure ?? 0.05;
      // the dark bodies of cars by day only read from above; from the street they would float
      if ((o.traffic ?? 1) > 0) traffic(S, t, ex, focus, reach, o.traffic ?? 1, o.bodies ?? eye[1] > 25, o.quiet);
      if (o.crowd || o.crossing) crowd(S, t, ex, focus, o.crowd || 0, o.crossing, o.cycle, o.upright, L.sun, L.day, reach);
      if (L.night > 0.3) streetLamps(S, focus, reach, 7 * clamp((L.night - 0.3) / 0.4));
      if (o.streaks) S.push(...o.streaks);
      const n = Math.min(24000, S.length / 8);
      if (n > 0) {
        const p = this.P.streak; gl.useProgram(p);
        gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uEye, eye); gl.uniform1f(p.u.uNight, Math.max(L.night, o.lights ?? 0));
        gl.uniform1f(p.u.uFocal, (proj[5] * rh) / 2); gl.uniform1f(p.u.uGain, o.gain ?? 1);
        gl.bindVertexArray(this.vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(S.slice(0, n * 8)));
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * STRIP, n);
        gl.disable(gl.BLEND); gl.depthMask(true);
      }
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.frontFace(gl.CCW);
    return { VP, rect: [rx, ry, rw, rh] };
  }

  /**
   * The buildings as they stood in the year `era` (all of them without one): nothing above the
   * height a city of that year had reached, glass facades in stone before the 1950s.
   */
  _era(era) {
    if (!era) return this.bld;
    this.eras = this.eras || new Map();
    if (!this.eras.has(era)) {
      const cap = era < 1900 ? 24 : era < 1940 ? 24 + (era - 1900) * 2.4 : era < 1980 ? 120 + (era - 1940) * 3.2 : 1e9;
      const out = [];
      for (let i = 0; i < this.bld.length; i += 8) {
        const b = Array.from(this.bld.subarray(i, i + 8));
        if (b[1] >= cap) continue;
        if (b[1] + b[5] > cap) b[5] = cap - b[1];
        if (b[7] === 2 && era < 1955) b[7] = 0;
        out.push(...b);
      }
      this.eras.set(era, Float32Array.from(out));
    }
    return this.eras.get(era);
  }

  /**
   * The `k`-th tallest shaft (a box over 60 m, by its top) within `radius` m of `near` [x, z]: [cx, by, cz, w, h, d].
   * For shots that need to find a facade.
   */
  tower(near, radius = 400, k = 0, mat = -1) {
    const B = this.bld, found = [];
    for (let i = 0; i < B.length; i += 8) {
      if (B[i + 7] > 2.5 || (mat >= 0 && B[i + 7] !== mat) || B[i + 5] < 60 || Math.hypot(B[i] - near[0], B[i + 2] - near[1]) > radius) continue;
      found.push([B[i], B[i + 1], B[i + 2], B[i + 4], B[i + 5], B[i + 6]]);
    }
    found.sort((a, b) => (b[1] + b[4]) - (a[1] + a[4]));
    return found[Math.min(k, found.length - 1)];
  }

  /** Where a world point lands in the frame (px, top left) for the last view (or `v`). */
  project(p, v = { VP: this.lastVP, rect: this.lastRect }) {
    const q = M.point(v.VP, p), [rx, ry, rw, rh] = v.rect;
    return [rx + (q[0] * 0.5 + 0.5) * rw, ry + (0.5 - q[1] * 0.5) * rh, q[2]];
  }

  /** Dust on the film: white specks (dirt on the negative), the odd black one, a hair, a scratch. */
  dust(amount = 1) {
    if (amount <= 0) return;
    const g = this.g, W = this.W, H = this.H, u = this.u, R = rng(`dust:${this.step}`);
    g.save();
    const n = Math.floor(R() * 4 * amount + (R() < 0.3 ? 2 : 0));
    for (let i = 0; i < n; i++) {
      const x = R() * W, y = R() * H, s = (0.05 + R() ** 2 * 0.26) * u, light = R() < 0.75;
      g.fillStyle = light ? 'rgba(250,248,242,0.85)' : 'rgba(8,8,8,0.7)';
      g.beginPath(); const k = 5 + Math.floor(R() * 3);
      for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2, r = s * (0.55 + R() * 0.7); j ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    const Rh = rng(`hair:${Math.floor(this.time / 1.4)}`);
    if (Rh() < 0.22 * amount) {
      const x0 = (Rh() < 0.5 ? Rh() * 0.12 : 0.88 + Rh() * 0.12) * W, y0 = (0.1 + Rh() * 0.8) * H, l = (4 + Rh() * 7) * u, a0 = Rh() * 6.28;
      g.strokeStyle = 'rgba(245,242,235,0.55)'; g.lineWidth = Math.max(1, 0.09 * u); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + Math.cos(a0) * l * 0.4, y0 + Math.sin(a0) * l * 0.4, x0 + Math.cos(a0 + 1.5) * l * 0.7, y0 + Math.sin(a0 + 1.2) * l * 0.8, x0 + Math.cos(a0 + 0.6) * l, y0 + Math.sin(a0 + 0.9) * l); g.stroke();
    }
    const Rs = rng(`scratch:${Math.floor(this.time / 3.1)}`);
    if (Rs() < 0.35 * amount) {
      const x = (0.08 + Rs() * 0.84) * W + Math.sin(this.time * 1.9 + Rs() * 9) * 0.003 * W;
      g.strokeStyle = 'rgba(240,238,232,0.22)'; g.lineWidth = Math.max(1, 0.07 * u);
      g.beginPath(); g.moveTo(x, -2); g.lineTo(x + (R() - 0.5) * 2, H + 2); g.stroke();
    }
    g.restore();
  }

  /**
   * Prints the frame: resolves the picture, prints the overlay into it, and films it as a
   * black-and-white print (or in colour, `colour` 1). `exposure` (1 normal), `grain`, `hal`
   * (halation), `vig`, `con`, `soft`, `weave`, `flicker`, `dust`, `white` and `black` (fades).
   */
  print({ exposure = 1, grain = 1, hal = 0.7, vig = 0.35, con = 0.25, soft = 0.3, weave = 1, flicker = 1, dust = 0.7, white = 0, black = 0, colour = 0 } = {}) {
    this.dust(dust);
    const gl = this.gl, W = this.W, H = this.H;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbMS); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbHdr);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, this.hdr); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, this.ovTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.over);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const p = this.P.print; gl.useProgram(p);
    const R = rng(`gate:${this.step}`), k = this.u / 10.8, t = this.time;
    const wob = (s, x) => Math.sin(x * 1.7 + s) * 0.6 + Math.sin(x * 2.9 + s * 2.1) * 0.4;
    gl.uniform2f(p.u.uR, W, H);
    gl.uniform3f(p.u.uWeave, (wob(1, t) * 0.7 + (R() - 0.5) * 0.7) * weave * k, (wob(4, t * 0.8) * 1.1 + (R() - 0.5) * 1.0) * weave * k, (R() - 0.5) * 0.0005 * weave);
    gl.uniform1f(p.u.uStep, this.step % 4096);
    gl.uniform1f(p.u.uExp, exposure); gl.uniform1f(p.u.uGrain, grain); gl.uniform1f(p.u.uHal, hal); gl.uniform1f(p.u.uVig, vig);
    gl.uniform1f(p.u.uCon, con); gl.uniform1f(p.u.uSoft, soft); gl.uniform1f(p.u.uColour, colour);
    gl.uniform1f(p.u.uFlick, 1 + (R() - 0.5) * 0.05 * flicker + wob(7, t * 2.2) * 0.015 * flicker);
    gl.uniform1f(p.u.uWhite, clamp(white)); gl.uniform1f(p.u.uBlack, clamp(black));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.hdr); gl.uniform1i(p.u.uHdr, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ovTex); gl.uniform1i(p.u.uOver, 1);
    gl.bindVertexArray(this.vaoF); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return this;
  }
}

/** Panels of a split screen: `n` cells of the frame W×H as rects, with gutters of `gap` px. */
export function panels(W, H, cols, rows, gap = 0) {
  const out = [];
  const cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([Math.round(c * (cw + gap)), Math.round(r * (ch + gap)), Math.round(cw), Math.round(ch)]);
  return out;
}

const store = new Map();
/** Memoise a value by key (built once per size and seed). */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }
