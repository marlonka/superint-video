/**
 * impasto oil: the medium in code. A frame is a stretched linen canvas, toned with a thin warm
 * ground, carrying oil paint that has body: every mark is a stroke of real thickness.
 *
 * The renderer (`easel()`, WebGL2) works in two passes.
 * 1. Strokes. Every mark is one instance of a bent ribbon, rasterised into two targets at a
 *    supersampled size: colour, and paint height with its gloss. A brush stroke is a set of
 *    bristle lanes: each lane carries its own load, so the stroke starts with a blob where the
 *    brush touched down, thins along its run and breaks into dry streaks where the lanes run
 *    out; the lanes cut grooves, and the paint pushed aside stands up as ridges along the
 *    edges. The brush drags the wet colour it passes through (`c2`) into its own load (`c`)
 *    in streaks, more toward the end of the stroke. A knife lays a flat, glossy plane with a
 *    straight slanted edge and a lip where it lifted off, and scrapes thin where it ran out.
 *    Dabs are thick blobs, the rigger draws thin lines, the scumble brush only catches the
 *    canvas's tooth. Heights pile up: a stroke laid over wet paint adds to it (the knife
 *    flattens what it passes), so worked passages and the lights stand highest.
 * 2. Light. The height field (plus the linen weave, which only shows where paint is thin) is
 *    lit by one raking key light from the upper left: a lambert term normalised so flat paint
 *    keeps its colour, a cool fill from the opposite side, the oil's sheen on the ridges facing
 *    the lamp, short cast shadows behind every ridge (marched toward the light in the height
 *    field) and occlusion in the grooves; then a varnish grade.
 *
 * Strokes are laid in time: each has `t0` and `dur`, and is revealed along its length as the
 * brush travels, so a scene is painted while you watch. Everything is a pure function of time,
 * the camera and the stroke lists, which come from seeded generators (`study.js`, `motifs.js`).
 *
 * Adapted in part from Lemo-Opuscar (https://github.com/lemomo-ai/lemo-opuscar), file
 * `styles/impasto/demo/engine/impasto.js` (MIT License, Copyright (c) 2026 SecondFirst Pty Ltd,
 * trading as LemoLab; see THIRD_PARTY_NOTICES.md): the stroke as an instanced triangle strip
 * bent along its length (the strip template, the bend offset and its tangent), the packed
 * per-stroke attribute layout, and the idea of painting colour and paint height into two
 * targets that a second pass lights. The stroke shading, the brush, knife, dab, rigger, scumble
 * and tube marks, the shape and text masks, plates, layers, ghosts and the light pass are
 * written for this preset.
 */
import { random, fontFamily } from '/runtime/scene.js';

// ---------------------------------------------------------------- strokes

/** Floats per stroke; see `Strokes.push` for the layout. */
export const F = 24;
export const BRUSH = 0, KNIFE = 1, DAB = 2, RIGGER = 3, SCUMBLE = 4, TUBE = 5;

/** Seeded fast generator (mulberry32) from a string key: rng() → [0, 1). */
export function rng(key) {
  let h = 2166136261;
  const s = String(key);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A growable list of strokes. push({x, y, ang, len, wid, c, c2, seed, type, t0, dur, alpha,
 * hgt, bend, taper, load, group, gloss, pick, spill}):
 * - x, y, ang (radians), len, wid: the stroke's centre, direction and size in plate px;
 * - c, c2: the brush's load and the wet colour it drags in ([r, g, b] 0..1); pick 0..1 how much;
 * - type: BRUSH, KNIFE, DAB, RIGGER or SCUMBLE; seed: its own bristles;
 * - t0, dur: when the brush starts and how long it travels (dur 0 = laid at once);
 * - hgt: paint thickness (1 a loaded brush, 2-3 impasto lights, 0.3 a thin lay-in);
 * - bend: curvature (share of the length), taper: a narrower start (0..1), load: how far the
 *   paint lasts (1 = the whole stroke, 0.6 breaks into dry streaks after 60 %);
 * - group, spill: the study shape the stroke belongs to (-1 none) and how many shapes behind it
 *   it may cover (its edges stay crisp at 0); gloss: how wet and shiny it is.
 */
export class Strokes {
  constructor(cap = 512) { this.a = new Float32Array(cap * F); this.n = 0; }
  push(o) {
    if ((this.n + 1) * F > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const a = this.a, i = this.n++ * F, c = o.c || [1, 1, 1], c2 = o.c2 || c;
    a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.ang || 0; a[i + 3] = Math.max(0.5, o.len);
    a[i + 4] = Math.max(0.5, o.wid); a[i + 5] = c[0]; a[i + 6] = c[1]; a[i + 7] = c[2];
    a[i + 8] = c2[0]; a[i + 9] = c2[1]; a[i + 10] = c2[2]; a[i + 11] = o.seed ?? (this.n * 7.31) % 997;
    a[i + 12] = o.type ?? BRUSH; a[i + 13] = o.t0 ?? -1e6; a[i + 14] = o.dur ?? 0; a[i + 15] = o.alpha ?? 1;
    a[i + 16] = o.hgt ?? 1; a[i + 17] = o.bend ?? 0; a[i + 18] = o.taper ?? 0; a[i + 19] = o.load ?? 1;
    a[i + 20] = o.group ?? -1; a[i + 21] = o.gloss ?? 0.5; a[i + 22] = o.pick ?? 0.5; a[i + 23] = o.spill ?? 0;
    return this;
  }
  /** Appends every stroke of another list. */
  add(s) { for (let k = 0; k < s.n; k++) { this.push({}); this.a.set(s.a.subarray(k * F, k * F + F), (this.n - 1) * F); } return this; }
  data() { return this.a.subarray(0, this.n * F); }
  clear() { this.n = 0; return this; }
  /** Shifts the strokes' start times: t0 → at + t0 * k. */
  retime(at, k = 1) { for (let i = 0; i < this.n; i++) this.a[i * F + 13] = at + this.a[i * F + 13] * k; return this; }
  /** Last time a stroke is still being laid. */
  end() { let e = -1e6; for (let i = 0; i < this.n; i++) e = Math.max(e, this.a[i * F + 13] + this.a[i * F + 14]); return e; }
}

// ---------------------------------------------------------------- colour

/** '#rrggbb' → [r, g, b] in 0..1. */
export const hex = h => { const n = parseInt(String(h).replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const toHex = c => `#${c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export const css = c => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
/** Mixes two colours (0 = a, 1 = b). */
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Value step: k < 1 darker, > 1 lighter toward white. */
export const tone = (c, k) => (k <= 1 ? c.map(v => v * k) : mixc(c, [1, 1, 1], Math.min(1, k - 1)));
export const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/**
 * The palette: oil pigments as they come from the tube (sRGB). Mix them with `paint()`:
 * paint('ultramarine', ['white', 0.6]) → ultramarine with 60 % white.
 */
export const OIL = {
  white: '#f4eee0', // titanium, warm
  naples: '#efd08a',
  lemon: '#f2d33a',
  cadYellow: '#f2b11f',
  cadOrange: '#e5701e',
  cadRed: '#c8331e',
  vermilion: '#d84a24',
  crimson: '#8f1d31',
  rose: '#c9566e',
  violet: '#5a3f86',
  ultramarine: '#273a93',
  cobalt: '#2f5db0',
  cerulean: '#3d8bbd',
  turquoise: '#2a9c99',
  viridian: '#1d6b57',
  sap: '#4d7a29',
  olive: '#6b6a2a',
  ochre: '#c58f2e',
  sienna: '#9a4a22',
  umber: '#4b2e1d',
  payne: '#2a3340',
  ivory: '#1d1b1f',
};
/** A colour mixed on the palette: a pigment name or hex, then [name, share] pairs mixed in. */
export function paint(base, ...parts) {
  let c = hex(OIL[base] || base);
  for (const [name, t] of parts) c = mixc(c, hex(OIL[name] || name), t);
  return c;
}

// ---------------------------------------------------------------- shaders

const SEGS = 12;

const VS = `#version 300 es
layout(location=0) in vec2 aC;
layout(location=1) in vec4 a0; // x y ang len
layout(location=2) in vec4 a1; // wid r g b
layout(location=3) in vec4 a2; // r2 g2 b2 seed
layout(location=4) in vec4 a3; // type t0 dur alpha
layout(location=5) in vec4 a4; // hgt bend taper load
layout(location=6) in vec4 a5; // group gloss pick spill
uniform vec4 uCam;   // plate point at the screen centre, zoom, rotation
uniform vec2 uView;  // screen size (output px)
uniform vec3 uLay;   // layer: offset x, y and scale (plate → plate)
uniform float uT;
out vec2 vUV; out vec2 vPx; out vec2 vP; out vec2 vM;
flat out vec3 vC1; flat out vec3 vC2;
flat out vec4 vA; flat out vec4 vB; flat out vec4 vD;
void main() {
  float u = aC.x, v = aC.y;
  float len = a0.w, wid = a1.x, bend = a4.y;
  float ext = min(wid * .5, len * .6) + 2.;
  float el = len + 2. * ext;
  float s = (u - .5) * el;
  vec2 d = vec2(cos(a0.z), sin(a0.z)), n = vec2(-d.y, d.x);
  float k = s / max(len, 1e-3);
  float off = bend * len * (.25 - k * k);
  vec2 tn = normalize(d + n * (-2. * bend * k));
  vec2 nn = vec2(-tn.y, tn.x);
  float margin = 1.3;
  vec2 p = a0.xy + d * s + n * off + nn * v * wid * .5 * margin;
  vec2 lp = p * uLay.z + uLay.xy;
  vP = lp; vM = p;
  float sc = uCam.z, cr = cos(uCam.w), sr = sin(uCam.w);
  vec2 q = lp - uCam.xy;
  q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * sc + uView * .5;
  gl_Position = vec4(q / uView * 2. - 1., 0., 1.);
  gl_Position.y = -gl_Position.y;
  if (uT < a3.y || a3.w <= 0.) gl_Position = vec4(2., 2., 2., 1.);   // not laid yet: no fragments
  vUV = vec2(s / max(len, 1e-3) + .5, v * margin);
  vPx = vec2(len, wid) * sc * uLay.z;
  vC1 = a1.yzw; vC2 = a2.xyz;
  vA = vec4(a2.w, a3.x, a3.y, a3.z);   // seed type t0 dur
  vB = vec4(a3.w, a4.x, a4.z, a4.w);   // alpha hgt taper load
  vD = a5;                              // group gloss pick spill
}`;

const NOISE = `
float h1(float n) { return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// the linen: warp and weft threads with slubs, over and under (height 0..1); p in plate px
float weave(vec2 p, float pitch) {
  vec2 g = p / pitch;
  vec2 c = floor(g), f = fract(g);
  float slubX = n1(g.y * .23 + c.x * 7.13) * .5 + .5, slubY = n1(g.x * .21 + c.y * 3.71) * .5 + .5;
  float warp = (1. - pow(abs(f.x - .5) * 2., 2.)) * slubX;
  float weft = (1. - pow(abs(f.y - .5) * 2., 2.)) * slubY;
  float over = mod(c.x + c.y, 2.);
  float a = mix(warp, weft, over), b = mix(weft, warp, over);
  return max(a, b * .72) * (.85 + h2(c) * .3);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUV; in vec2 vPx; in vec2 vP; in vec2 vM;
flat in vec3 vC1; flat in vec3 vC2;
flat in vec4 vA; flat in vec4 vB; flat in vec4 vD;
uniform float uT, uAlpha, uHgt, uGrey, uPitch;
uniform sampler2D uIds; uniform vec4 uIdBox; uniform float uUseIds;
uniform sampler2D uTxt; uniform vec4 uTxtBox; uniform float uUseTxt, uGhost;
layout(location=0) out vec4 oC;
layout(location=1) out vec4 oH;
${NOISE}
// whether the shape map keeps this stroke out of here (its shape's edges stay crisp)
// letters (group -2, emphasised -3) keep inside their glyphs in the text mask, crisp
bool outside() {
  if (vD.x < -1.5) {
    if (uUseTxt < .5) return false;
    vec2 tu = (vM - uTxtBox.xy) / uTxtBox.zw;
    if (tu.x < 0. || tu.y < 0. || tu.x > 1. || tu.y > 1.) return true;
    vec4 m = texture(uTxt, tu);
    return m.r < .45 || (vD.x < -2.5 ? m.g < .45 : m.g > .55);
  }
  if (uUseIds < .5 || vD.x < 0.) return false;
  float grp = floor(vD.x + .01);
  bool strict = fract(vD.x) > .25;
  vec2 jp = vP + (vec2(n2(vP * .09 + 3.1), n2(vP * .09 + 7.7)) - .5) * 4.;
  vec2 iu = (jp - uIdBox.xy) / uIdBox.zw;
  if (iu.x < 0. || iu.y < 0. || iu.x > 1. || iu.y > 1.) return false;
  vec4 idc = texture(uIds, iu);
  float order = floor(idc.r * 255. + .5) + floor(idc.g * 255. + .5) * 256.;
  return order < grp - vD.w - .5 || (strict && order > grp + .5);
}
void main() {
  float seed = vA.x; int type = int(vA.y + .5);
  float t0 = vA.z, dur = vA.w;
  if (uT < t0) discard;
  float u = vUV.x, v = vUV.y, av = abs(v);
  float L = max(vPx.x, 1.), W = max(vPx.y, 1.);
  float alpha = vB.x * uAlpha, hgt = vB.y * uHgt, taper = vB.z, load = vB.w;
  float pick = vD.z;
  // the brush travels along the stroke: what it has not reached is not painted yet
  float lr = dur <= 0. ? 9. : clamp((uT - t0) / dur, 0., 1.);
  float lay = lr * 1.12;
  float wm = mix(1. - taper, 1., ss(0., .55, u));            // narrower where the stroke starts
  float aw = av / max(wm, .08);
  float cov = 0., h = 0., mixT = 0., keep = .55, gloss = vD.y, val = 1.;
  float aa = 1.;
  if (type == 0 || type == 4) {
    // ---- bristle brush (type 4: scumbled, the paint only catches the tooth)
    float lanes = max(3., W / 4.5);
    float b = (v * .5 + .5) * lanes;
    float lane = floor(b);
    float lh = h1(lane * 1.37 + seed * 3.1);
    float side = (1. + (n1(u * L / 26. + seed * 5.3) - .5) * .16 + (n1(u * L / 7. + seed * 2.1) - .5) * .06 - aw) * W * .5;
    float startR = (u + (n1(v * 3.1 + seed) - .5) * .05) * L;               // rounded touch-down
    float laneEnd = load * (.8 + n1(b * .55 + seed * 1.3) * .32) + (n1(lane * .7 + seed) - .5) * .06;  // the bristles run out unevenly
    float endD = (laneEnd - u) * L;
    cov = clamp(side / aa + .5, 0., 1.) * clamp((startR + W * .25 * (1. - av * av)) / aa + .5, 0., 1.) * clamp(endD / aa + .5, 0., 1.);
    // where the brush is now: a rounded, bristly tip
    lay = lr * (1.12 + W / L * .45 + 3. / L) - (1. - sqrt(max(0., 1. - av * av))) * W / L * .45 - (n1(b * 1.7 + seed) - .5) * 6. / L;
    if (cov <= 0. || u > lay || outside()) discard;
    // dry streaks toward the end of a lane: bristles skip
    float dryz = ss(laneEnd - .28, laneEnd, u);
    float skip = n2(vec2(b * 1.1 + seed, u * L / 45.));
    cov *= step(dryz * .92, skip * .9 + .08);
    // bristle marks: irregular grooves in two sizes, stretched along the stroke
    float br1 = n2(vec2(v * W / 7. + seed * 13.1, u * L / 140. + seed));
    float br2 = n2(vec2(v * W / 2.6 + seed * 5.7, u * L / 60.));
    // Bundles of hog bristles splay near the heel, then drag together. Ease
    // out the fine furrows when a distant dab is narrower than a few pixels.
    float spacing = max(2.8, W / 13.);
    float comb = v * W / spacing * (1. + .18 * u) + 1.4 * br1;
    float bristle = pow(abs(sin(comb * 3.14159)), 5.) - .34;
    float rake = ss(7., 26., W) * (.35 + .65 * br2) * bristle;
    float marks = (br1 - .5) * .55 + (br2 - .5) * .3 + .24 * rake;
    // height: a loaded body that thins along the run, a blob at the touch-down, paint pushed up
    // along the edges (more on one side), a small pile where the bristles lift off
    float body = mix(.8, .36, ss(0., max(load, .2), u));
    float blob = (1. - ss(.0, .2, u)) * .38 * (1. - av * .6);
    float sideK = .55 + .45 * sign(v) * (h1(seed * 9.7) - .5) * 2.;
    float ridge = ss(.66, .95, av) * (1. - ss(.95, 1.14, av)) * .26 * sideK * (.3 + n1(u * L / 50. + seed * 3.) * .9) * h1(seed * 6.1);
    float lift = ss(laneEnd - .08, laneEnd - .015, u) * (1. - ss(laneEnd - .015, laneEnd + .02, u)) * .22;
    h = body + blob + ridge + lift + marks * (.35 + body * .5);
    float bead = ss(0., 3.2, side);
    h *= mix(.3, 1., bead); keep *= bead;
    mixT = ss(.15, 1.05, u + (n1(b * .6 + seed * 2.7) - .5) * 1.1) * pick;
    mixT = max(mixT, ss(.8, .9, n1(b * .37 + seed * .3)) * pick * .8);   // a few streaks carry it all along
    // A streak of the second colour stays down in the furrow.
    mixT = clamp(mixT - .23 * pick * rake, 0., 1.);
    val = 1. + (br1 - .5) * .11 + (lh - .5) * .05 + .066 * rake;
    if (type == 4) {
      float tooth = weave(vP, uPitch) * .75 + n2(vP * .35 + seed) * .35;
      cov *= ss(.48, .62, tooth + (1. - u) * .12);
      h *= .35; keep = .3;
    }
  } else if (type == 1) {
    // ---- palette knife: a flat plane with a slanted heel, ragged sides where the paint squeezed
    // out from under the blade, chatter where it skipped, a lip where it lifted
    float skew = (h1(seed * 4.7) - .5) * 1.2;
    float us = u + skew * v * W / L * .5;
    float wob = (n1(us * L / 45. + seed * 7.) - .5) * (4. + W * .05) + (n1(us * L / 9. + seed * 3.) - .5) * (1.5 + W * .015);
    float side = (1. - aw) * W * .5 + wob;
    float st = us * L + (n1(v * 2.3 + seed) - .5) * min(W, L) * .18;
    float runout = ss(load - .18, load + .25, us);
    float streak = n2(vec2(v * W / 6. + seed * 17., us * L / 90.)) * .7 + n2(vec2(v * W / 2.5 + seed, us * L / 35.)) * .3;
    float en = (1.02 - us) * L;
    cov = clamp(side / aa + .5, 0., 1.) * clamp(st / aa + .5, 0., 1.) * clamp(en / aa + .5, 0., 1.);
    if (cov <= 0. || u > lay || outside()) discard;
    cov *= step(runout * .85, streak);
    // thin where the blade pressed hardest: the ground's tooth comes through in streaks
    float scrapeT = ss(.62, .92, n2(vec2(v * W / 14. + seed * 3., us * L / 260.))) * .5;
    cov *= 1. - scrapeT * .55 * ss(.5, .85, weave(vP, uPitch) * .6 + streak * .6);
    float lip = ss(load - .14, load - .02, us) * (1. - ss(load - .02, load + .06, us)) * .55;
    float heel = (1. - ss(0., .05, us)) * .3;
    float tilt = ss(.3, .98, v * sign(h1(seed * 2.3) - .5)) * .3;
    float rim = ss(0., 2.5, side) * (1. - ss(2.5, 7. + W * .03, side)) * .45;
    float chatter = (n1(us * L / 16. + seed * 1.3) - .5) * .22 + (n2(vec2(us * L / 5., v * W / 40. + seed)) - .5) * .08;
    h = .5 + lip + heel + tilt + rim + chatter + (streak - .5) * .14 - runout * .3 - scrapeT * .3;
    // A blade rolls a narrow rope along the loaded side while scraping
    // a shallow trough beside it. Both break up as the knife runs dry.
    float edgeRoll = (1. - runout) * ss(6., 21., W) * (.34 + tilt * 2.);
    float curl = side / max(1.6, .055 * W);
    float roll = exp(-1.6 * (curl - 1.) * (curl - 1.)) - .44 * exp(-.9 * (curl - 2.4) * (curl - 2.4));
    h = max(.035, h + edgeRoll * roll * (.33 + streak * .25));
    float bead = ss(0., 1.6, side);
    h *= mix(.4, 1., bead);
    // the dragged colour in long streaks, and in patches where the blade turned
    float drag = n2(vec2(v * W / 9. + seed * 5., us * L / 420.)) * .65 + n2(vec2(v * W / 30. + seed, us * L / 160.)) * .35;
    mixT = ss(.4, .78, drag + us * .22) * pick;
    val = 1. + (streak - .5) * .05 + edgeRoll * roll * .09;
    keep = .92; gloss = gloss * 1.3 + .15;
  } else if (type == 2) {
    // ---- dab: a thick touch of paint with a peak and a twist
    vec2 q = vec2((u - .5) * L, v * W * .5);
    vec2 r2 = q / vec2(L * .5 + W * .25, W * .5);
    float r = length(r2);
    float an = atan(r2.y, r2.x);
    float wob = (n1(an * 2.2 + seed * 11.) - .5) * .22;
    cov = clamp((1. + wob - r) * min(L, W) * .5 / aa + .5, 0., 1.);
    if (cov <= 0. || u > lay || outside()) discard;
    float twist = sin(an * 2. + r * 7. + seed) * .12 * r;
    h = .55 + (1. - r * r) * .55 + twist + ss(.6, .9, r) * (1. - ss(.9, 1.05, r)) * .25;
    float bead = ss(0., .18, 1. + wob - r);
    h *= mix(.3, 1., bead); keep *= bead;
    mixT = ss(.3, 1., n2(q / 5. + seed) * .7 + r * .5) * pick;
    val = 1. + (n2(q / 3. + seed) - .5) * .08;
  } else if (type == 5) {
    // ---- paint straight from the tube: a round worm of colour with the nozzle's fine ridges
    float prof = sqrt(max(0., 1. - av * av));
    float side = (1. - aw) * W * .5;
    float st = u * L + W * .5 * prof, en = (1. - u) * L + W * .5 * prof;
    cov = clamp(side / aa + .5, 0., 1.) * clamp(st / aa + .5, 0., 1.) * clamp(en / aa + .5, 0., 1.);
    lay = lr * (1.12 + W / L * .5) - (1. - prof) * W / L * .5;
    if (cov <= 0. || u > lay || outside()) discard;
    h = .35 + prof * 1.15 + cos(v * 8. + (n1(u * L / 40. + seed) - .5) * 2.) * .05;
    val = 1. + (prof - .7) * .06;
    mixT = 0.; gloss = gloss * 1.4 + .25; keep = .85;
  } else {
    // ---- rigger: a thin line, round, tapering at both ends
    float hw = W * .5 * (.55 + .45 * sin(clamp(u, 0., 1.) * 3.1416));
    float x = max(max(-u, u - 1.) * L, 0.);
    float dist = length(vec2(x, av * W * .5));
    cov = clamp((hw - dist) / aa + .5, 0., 1.) * step(u, load + (n1(seed) - .5) * .05);
    if (cov <= 0. || u > lay || outside()) discard;
    h = .45 + (1. - ss(0., hw, dist)) * .35;
    mixT = u * pick;
  }
  cov *= 1. - ss(lay - .06, lay, u);                          // not reached yet
  float a = cov * alpha;
  if (a < .003) discard;
  vec3 col = mix(vC1, vC2, clamp(mixT, 0., 1.)) * val;
  float g = dot(col, vec3(.3, .59, .11));
  col = mix(col, vec3(g), uGrey);
  oC = vec4(col * a, a);
  oH = vec4(h * hgt * a, gloss * a, 0., keep * a);
  // a ghost: only the relief of paint since painted over (a pentimento), no colour
  if (uGhost > 0.) { oC = vec4(0.); oH = vec4(h * hgt * a * uGhost, gloss * a * uGhost * .5, 0., keep * a * uGhost * .8); }
}`;

// the bare canvas: its linen relief goes into the height target (blue), and every stroke laid
// over it covers a share of it, so the weave only shows where paint is thin
const GFS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform vec2 uView; uniform vec4 uCam; uniform float uPitch; uniform vec3 uGround;
layout(location=0) out vec4 oC;
layout(location=1) out vec4 oH;
${NOISE}
void main() {
  vec2 q = (vec2(vUV.x, 1. - vUV.y) * uView - uView * .5) / uCam.z;
  float cr = cos(-uCam.w), sr = sin(-uCam.w);
  vec2 p = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) + uCam.xy;
  float w = weave(p, uPitch);
  oC = vec4(uGround * (.94 + w * .1), 0.);
  oH = vec4(0., 0., w, 0.);
}`;

// a cached plate (static paint, fully laid) put back on the canvas through the camera
const BVS = `#version 300 es
layout(location=0) in vec2 p;
uniform vec4 uCam; uniform vec2 uView; uniform vec4 uBox; uniform vec3 uLay;
out vec2 vUV;
void main() {
  vec2 lp = (uBox.xy + p * uBox.zw) * uLay.z + uLay.xy;
  float sc = uCam.z, cr = cos(uCam.w), sr = sin(uCam.w);
  vec2 q = lp - uCam.xy;
  q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * sc + uView * .5;
  gl_Position = vec4(q / uView * 2. - 1., 0., 1.);
  gl_Position.y = -gl_Position.y;
  vUV = vec2(p.x, 1. - p.y);
}`;
const BFS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D tPC, tPH;
layout(location=0) out vec4 oC;
layout(location=1) out vec4 oH;
void main() { oC = texture(tPC, vUV); oH = texture(tPH, vUV); }`;

const QVS = `#version 300 es
layout(location=0) in vec2 p; out vec2 vUV;
void main() { vUV = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// the light: relief, sheen, shadows, linen, varnish
const LFS = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o;
uniform sampler2D tC, tH;
uniform vec2 uTexel;     // one internal texel
uniform vec2 uView;      // output size
uniform float uWeave, uRelief, uSpec, uShine, uShadow, uAO, uAmb, uFill, uFade, uVig, uWarm, uLow;
uniform vec3 uL, uLightCol, uFillCol, uGround;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float paintH(vec2 uv) { return texture(tH, uv).r; }
float H(vec2 uv) { vec4 h = texture(tH, uv); return h.r * uRelief + h.b * uWeave; }
void main() {
  vec2 uv = vUV, t = uTexel;
  vec4 c = texture(tC, uv);
  vec4 hg = texture(tH, uv);
  float hc = H(uv);
  // normals at two scales: the fine one (bristle marks) shades, the broad one (the body of
  // the strokes, ridges, blobs) carries the sheen
  float hl = H(uv - vec2(t.x, 0.)), hr = H(uv + vec2(t.x, 0.)), hu = H(uv - vec2(0., t.y)), hd = H(uv + vec2(0., t.y));
  float hl2 = H(uv - vec2(3. * t.x, 0.)), hr2 = H(uv + vec2(3. * t.x, 0.)), hu2 = H(uv - vec2(0., 3. * t.y)), hd2 = H(uv + vec2(0., 3. * t.y));
  vec2 gf = vec2(hr - hl, hd - hu) * .5;
  vec2 gb = vec2(hr2 - hl2, hd2 - hu2) / 6.;
  vec3 N = normalize(vec3(-(gf * .55 + gb * .9), 1.));
  vec3 Nb = normalize(vec3(-gb * 1.3, 1.));
  vec3 L = normalize(uL);
  float lam = max(dot(N, L), 0.) / max(L.z, .2);
  // short shadows: march toward the lamp, anything higher than the ray casts one
  vec2 dir = L.xy / max(.0001, length(L.xy)) * t;
  // The lamp's elevation shortens the cast shadow. Under a vertical lamp
  // the ray rises straight out of the paint, leaving contact shading only.
  float rise = .085 * max(L.z, .08) / max(length(L.xy), .001);
  float sh = 1.;
  for (int i = 1; i <= 6; i++) {
    float k = float(i * i) * .3 + float(i) * .9;
    float hk = H(uv + dir * k);
    sh = min(sh, 1. - ss(.0, 1., (hk - hc - k * rise) * 3.) * .85);
  }
  sh = mix(1., sh, uShadow);
  // grooves and hollows sit in shadow
  float blur = (hl2 + hr2 + hu2 + hd2) * .25;
  float ao = clamp(1. - (blur - hc) * uAO, .62, 1.08);
  vec3 albedo = c.rgb;
  float dif = mix(1., lam, .9) * sh;
  float fillL = max(dot(N, normalize(vec3(-L.x, -L.y, .9))), 0.);
  vec3 col = albedo * (uAmb + (1. - uAmb) * dif) * ao * uLightCol + albedo * fillL * uFill * uFillCol;
  // the oil's sheen on the body of the strokes that faces the lamp; thick, fresh paint shines most
  vec3 Hv = normalize(L + vec3(0., 0., 1.));
  float nh = max(dot(Nb, Hv), 0.);
  float gl = clamp(hg.g / max(hg.a, .05), 0., 1.6);
  float thick = ss(.25, 1.6, paintH(uv));
  float spec = (pow(nh, uShine) + pow(nh, uShine * .2) * .08) * uSpec * gl * (.25 + thick) * sh;
  // A thin wet lip catches the light on the side of a raised stroke.
  float crest = ss(.01, .28, hc - blur);
  float glint = pow(max(dot(N, Hv), 0.), uShine * 1.75) * crest * thick;
  col += (spec + uSpec * glint * gl * sh) * uLightCol;
  // varnish: warm tungsten lights, cool skylight bounce in deep paint crevices, and subtle subsurface
  // linseed translucency on thin raised warm ridges
  float y = dot(col, vec3(.3, .59, .11));
  float sss = ss(.15, 1.1, paintH(uv)) * (1. - sh) * .12;
  col += albedo * albedo * uLightCol * sss;
  col += albedo * uFillCol * (1. - sh) * .055 * ao;
  col = mix(col, col * vec3(1.035, 1.005, .945), uWarm * ss(.38, 1., y));
  col = mix(vec3(uLow), vec3(1.), col);
  vec2 q = vUV - .5; q.x *= uView.x / uView.y;
  col *= 1. - uVig * ss(.45, 1.25, length(q));
  col = mix(uGround, col, uFade);
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  o = vec4(clamp(col + dither * .7, 0., 1.), 1.);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`impasto: ${gl.getShaderInfoLog(s)}`);
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`impasto: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}

/** The light the easel uses unless a scene says otherwise. */
export const LIGHT = {
  light: [-0.62, 0.5, 0.6], // from the upper left (x right, y up), raking
  lightCol: [1.0, 0.975, 0.93], fillCol: [0.75, 0.85, 1.0], fill: 0.1, amb: 0.5,
  relief: 1.6, weave: 0.5, spec: 0.35, shine: 40, shadow: 0.7, ao: 0.8,
  vig: 0.18, warm: 0.6, low: 0.0, fade: 1, ground: '#8a5532', pitch: 4.2,
};

/**
 * The easel for one scene canvas: easel(canvas, {width, height, ss}) → E with
 * E.begin(ground), E.draw(batch | Strokes, opts), E.finish(light), E.batch(strokes) and the
 * plate/camera helpers. `ss` is the supersampling of the stroke pass (1.5 by default).
 */
export function easel(canvas, { width: W, height: H, ss = 1.5 } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) throw new Error('impasto: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('impasto: EXT_color_buffer_float is not available');
  const IW = Math.round(W * ss), IH = Math.round(H * ss);
  const SP = program(gl, VS, FS), LP = program(gl, QVS, LFS), GP = program(gl, QVS, GFS), BP = program(gl, BVS, BFS);
  const quad01 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad01); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const tmpl = [];
  for (let i = 0; i <= SEGS; i++) { const u = i / SEGS; tmpl.push(u, -1, u, 1); }
  const strip = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tmpl), gl.STATIC_DRAW);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const texture = (ifmt, fmt, type, w, h, filter = gl.LINEAR) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const tC = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, IW, IH);
  const tH = texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, IW, IH);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tC, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tH, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('impasto: the paint targets are not complete');
  const idTex = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 1, 1, gl.NEAREST);
  const txtTex = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 1, 1, gl.LINEAR);
  const textUniforms = U => {
    gl.uniform1f(U.uUseTxt, E.txtBox ? 1 : 0);
    if (E.txtBox) gl.uniform4f(U.uTxtBox, ...E.txtBox);
  };
  const vaoFor = (data, dynamic) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, F * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, count: data.length / F, cap: data.length / F };
  };
  let dyn = vaoFor(new Float32Array(F * 2048), true);
  const blit = (P, layer = null) => {
    const [bx, by, bw, bh] = P.box;
    if (!P.cache) {
      const pw = Math.min(8192, Math.round(bw * ss)), ph = Math.min(8192, Math.round(bh * ss));
      const pc = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pw, ph), ph16 = texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, pw, ph);
      const pf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, pf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pc, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, ph16, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, pw, ph);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);   // no linen of its own: it covers the canvas's
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(SP.p);
      const U = SP.U;
      gl.uniform2f(U.uView, bw, bh);
      gl.uniform4f(U.uCam, bx + bw / 2, by + bh / 2, 1, 0);
      gl.uniform3f(U.uLay, 0, 0, 1);
      gl.uniform1f(U.uT, 1e6); gl.uniform1f(U.uAlpha, 1); gl.uniform1f(U.uHgt, 1); gl.uniform1f(U.uGrey, 0); gl.uniform1f(U.uGhost, 0);
      gl.uniform1f(U.uPitch, LIGHT.pitch * E.u / 10.8);
      textUniforms(U);
      const box = P.ids;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, idTex); gl.uniform1i(U.uIds, 0);
      gl.uniform1f(U.uUseIds, box ? 1 : 0);
      if (box) gl.uniform4f(U.uIdBox, box[0], box[1], box[2], box[3]);
      gl.bindVertexArray(P.batch.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGS + 1) * 2, P.batch.count);
      gl.bindVertexArray(null);
      P.cache = { pc, ph: ph16, pf };
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, IW, IH);
      gl.uniform2f(U.uView, W, H);
    }
    gl.useProgram(BP.p);
    gl.uniform4f(BP.U.uCam, cam.x, cam.y, cam.zoom, cam.rot); gl.uniform2f(BP.U.uView, W, H); gl.uniform4f(BP.U.uBox, bx, by, bw, bh);
    gl.uniform3f(BP.U.uLay, layer?.x ?? 0, layer?.y ?? 0, layer?.scale ?? 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.cache.pc); gl.uniform1i(BP.U.tPC, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, P.cache.ph); gl.uniform1i(BP.U.tPH, 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad01); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(SP.p);
    gl.activeTexture(gl.TEXTURE0);
  };
  const sync = new Uint8Array(4);
  let cam = { x: W / 2, y: H / 2, zoom: 1, rot: 0 };
  const E = {
    W, H, ss, gl, u: Math.min(W, H) / 100,
    F: { wide: W / H > 1.2, tall: W / H < 0.8, square: W / H >= 0.8 && W / H <= 1.2 },
    /** A static list of strokes uploaded once: E.batch(strokes) → batch. */
    batch(s) { const data = s instanceof Strokes ? s.data() : s; return vaoFor(data.length ? data : new Float32Array(F), false); },
    /** The study's shape map, so strokes keep inside their shapes (see study.js). */
    ids(canvas, box) {
      gl.bindTexture(gl.TEXTURE_2D, idTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      E.idBox = box;
    },
    idBox: null,
    /**
     * The text mask (letterMask canvases, or an atlas of them) over the box [x, y, w, h] of
     * mask space: letter strokes (group -2, emphasised -3) keep inside its glyphs. Mask space
     * is where the strokes are before a draw's `layer` moves them.
     */
    text(canvas, box) {
      gl.bindTexture(gl.TEXTURE_2D, txtTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      E.txtBox = box;
    },
    txtBox: null,
    /** Where the camera looks: the plate point at the centre of the screen, its zoom and roll. */
    camera(c = {}) { cam = { x: c.x ?? W / 2, y: c.y ?? H / 2, zoom: c.zoom ?? 1, rot: c.rot ?? 0 }; return cam; },
    /** Plate point → screen point under the current camera. */
    toScreen(x, y) {
      const cr = Math.cos(cam.rot), sr = Math.sin(cam.rot), qx = x - cam.x, qy = y - cam.y;
      return [(cr * qx - sr * qy) * cam.zoom + W / 2, (sr * qx + cr * qy) * cam.zoom + H / 2];
    },
    /** Starts a frame on the toned canvas. */
    begin(ground = LIGHT.ground) {
      const g = hex(ground);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, IW, IH);
      gl.disable(gl.BLEND);
      gl.useProgram(GP.p);
      gl.uniform2f(GP.U.uView, W, H); gl.uniform4f(GP.U.uCam, cam.x, cam.y, cam.zoom, cam.rot);
      gl.uniform1f(GP.U.uPitch, LIGHT.pitch * E.u / 10.8); gl.uniform3fv(GP.U.uGround, g);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(SP.p);
      gl.uniform2f(SP.U.uView, W, H);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, txtTex); gl.uniform1i(SP.U.uTxt, 3);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, idTex); gl.uniform1i(SP.U.uIds, 0);
    },
    /**
     * Draws strokes at time t: a batch (static) or a Strokes list (uploaded now).
     * opts: t, alpha, hgt (thickness multiplier), grey (0..1, the paint as greys), layer
     * {x, y, scale} (moves a whole group of strokes, plate → plate), clip (use the study's
     * shape map, default true when one is set).
     */
    draw(what, { t = 0, alpha = 1, hgt = 1, grey = 0, layer = null, clip = true, n = null, ghost = 0 } = {}) {
      if (what && what.plate) {
        // a plate: painted live while its strokes are being laid, then from its cache
        if (t < what.end || alpha !== 1 || hgt !== 1 || grey !== 0 || ghost) return E.draw(what.batch, { t, alpha, hgt, grey, layer, clip, n, ghost });
        return blit(what, layer);
      }
      let b = what;
      if (what instanceof Strokes) {
        if (!what.n) return;
        if (what.n > dyn.cap) dyn = vaoFor(new Float32Array(F * Math.ceil(what.n * 1.5)), true);
        gl.bindBuffer(gl.ARRAY_BUFFER, dyn.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, what.data());
        b = { vao: dyn.vao, count: what.n };
      }
      const U = SP.U;
      gl.uniform4f(U.uCam, cam.x, cam.y, cam.zoom, cam.rot);
      gl.uniform3f(U.uLay, layer?.x ?? 0, layer?.y ?? 0, layer?.scale ?? 1);
      gl.uniform1f(U.uT, t); gl.uniform1f(U.uAlpha, alpha); gl.uniform1f(U.uHgt, hgt); gl.uniform1f(U.uGrey, grey); gl.uniform1f(U.uGhost, ghost);
      gl.uniform1f(U.uPitch, LIGHT.pitch * E.u / 10.8);
      textUniforms(U);
      const box = E.idBox;
      gl.uniform1f(U.uUseIds, clip && box ? 1 : 0);
      if (box) gl.uniform4f(U.uIdBox, box[0], box[1], box[2], box[3]);
      gl.bindVertexArray(b.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGS + 1) * 2, n ?? b.count);
      gl.bindVertexArray(null);
    },
    /**
     * A plate: static strokes over the plate area box [x, y, w, h], drawn live while they are
     * laid and, from `end` on, from a cache made once (the same picture, much faster).
     */
    plate(strokes, box, end = null) {
      const batch = E.batch(strokes);
      return { plate: true, batch, box, end: end ?? (strokes instanceof Strokes ? strokes.end() : 0), cache: null, ids: E.idBox };
    },
    /** Lights the paint and puts it on the screen. light: overrides of LIGHT. */
    finish(light = {}) {
      const o = { ...LIGHT, ...light };
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      const U = LP.U;
      gl.useProgram(LP.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tC); gl.uniform1i(U.tC, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tH); gl.uniform1i(U.tH, 1);
      gl.uniform2f(U.uTexel, 1 / IW, 1 / IH); gl.uniform2f(U.uView, W, H);
      gl.uniform3fv(U.uL, o.light); gl.uniform3fv(U.uLightCol, o.lightCol); gl.uniform3fv(U.uFillCol, o.fillCol);
      gl.uniform3fv(U.uGround, hex(o.groundOut || o.ground));
      for (const [k, v] of [['uWeave', o.weave], ['uRelief', o.relief * ss], ['uSpec', o.spec], ['uShine', o.shine], ['uShadow', o.shadow], ['uAO', o.ao], ['uAmb', o.amb], ['uFill', o.fill], ['uFade', o.fade], ['uVig', o.vig], ['uWarm', o.warm], ['uLow', o.low]]) gl.uniform1f(U[k], v);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    box(x, y, w, h) { return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; },
  };
  return E;
}

// ---------------------------------------------------------------- hand-laid strokes

/**
 * Strokes along a path (a list of [x, y]): one brush stroke per segment of about `step` px,
 * overlapping, each bent to follow the path, so a line of paint follows a curve (a branch, a
 * rope, a letter's stem, a road). opts as Strokes.push plus w (width), step, at and speed
 * (px per second the brush travels), jitter (colour), taper (0..1 thinner toward the end).
 */
export function along(S, pts, { w = 10, step = null, c, c2 = null, type = BRUSH, at = 0, speed = 1800, hgt = 1, pick = 0.4, gloss = 0.5, group = -1, spill = 0, taper = 0, seed = 'al', load = 1, jitter = 0.03 } = {}) {
  if (pts.length < 2) return S;
  const R = rng(seed);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  if (total < 0.5) return S;
  const st = step ?? Math.max(w * 2.2, 6);
  const n = Math.max(1, Math.round(total / st));
  const at2 = d => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const a = pts[i - 1], b = pts[i], k = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  for (let k = 0; k < n; k++) {
    const d0 = (k / n) * total, d1 = Math.min(total, ((k + 1) / n) * total + st * 0.35);
    const p0 = at2(d0), p1 = at2(d1), pm = at2((d0 + d1) / 2);
    const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    // bend from how far the middle of the path lies off the chord
    const off = (pm[0] - mx) * -Math.sin(ang) + (pm[1] - my) * Math.cos(ang);
    const j = 1 + (R() - 0.5) * jitter * 2;
    const wk = w * (1 - taper * (k / Math.max(1, n - 1)));
    S.push({
      x: mx, y: my, ang, len: len + wk * 0.3, wid: wk, c: c.map(v => v * j), c2: c2 || c,
      type, t0: at + d0 / speed, dur: (d1 - d0) / speed, hgt: hgt * (0.85 + R() * 0.3), bend: -off / Math.max(1, len) * 4,
      pick, gloss, group, spill, seed: R() * 1000, load,
    });
  }
  return S;
}

/**
 * The exit: the painter scrapes the canvas back with a broad knife, diagonal pulls from one
 * side to the other in the ground colour dragging what was there into streaks (col: the
 * ground, c2: a darker earth). From `at` over `dur` seconds; the last pull covers everything.
 */
export function scrape(S, { W, H, at, dur = 0.7, col = hex(LIGHT.ground), c2 = null, seed = 'scrape' }) {
  const R = rng(seed);
  const n = 6, band = Math.hypot(W, H) / n;
  const ang = -0.42;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // pulls across the frame, stacked along the normal of the pull direction
  for (let i = 0; i < n + 1; i++) {
    const k = (i + 0.5) / (n + 1) - 0.5;
    const cx = W / 2 - sa * k * Math.hypot(W, H) * 1.05, cy = H / 2 + ca * k * Math.hypot(W, H) * 1.05;
    S.push({
      x: cx, y: cy, ang: ang + (R() - 0.5) * 0.06, len: Math.hypot(W, H) * 1.15, wid: band * 1.55,
      c: col.map(v => v * (0.97 + R() * 0.06)), c2: c2 || col.map(v => v * 0.7), pick: 0.55, type: KNIFE,
      hgt: 0.55, gloss: 0.6, load: 1.4, seed: R() * 999, t0: at + (i / (n + 1)) * dur * 0.75, dur: dur * 0.3,
    });
  }
  return S;
}

// ---------------------------------------------------------------- type in paint

const MASKS = new Map();
/**
 * Paints words: the glyphs of `font` at `size` px are drawn into a mask, and brush strokes
 * that follow the letters' stems are laid inside it (each stroke as wide as the stem under it,
 * turned along it), the letters' edges cut crisp by the mask. Returns the Strokes and the mask
 * texture's box for E.ids(), so letters keep inside their glyphs.
 * spec: {lines: [[text, emphasised], ...] per line, x, y (first baseline), size, pitch, align,
 * font, c, cEm, at, speed}
 */
export function letterMask({ lines, size, pitch, font, align = 'left' }) {
  const key = JSON.stringify([lines, size, pitch, font, align]);
  if (MASKS.has(key)) return MASKS.get(key);
  const pad = Math.ceil(size * 0.3);
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `${size}px ${font}`;
  const widths = lines.map(runs => runs.reduce((s, [t]) => s + g.measureText(t).width, 0));
  const w = Math.ceil(Math.max(1, ...widths)) + pad * 2;
  const h = Math.ceil(pitch * (lines.length - 1) + size * 1.35) + pad * 2;
  c.width = w; c.height = h;
  g.font = `${size}px ${font}`;
  g.textBaseline = 'alphabetic';
  // red: every glyph; green: emphasised glyphs
  const mw = Math.max(...widths);
  const offs = widths.map(wd => (align === 'center' ? (mw - wd) / 2 : align === 'right' ? mw - wd : 0));
  lines.forEach((runs, li) => {
    let x = pad + offs[li];
    const y = pad + size * 1.02 + li * pitch;
    for (const [t, em] of runs) {
      g.fillStyle = em ? '#ffff00' : '#ff0000';
      g.fillText(t, x, y);
      x += g.measureText(t).width;
    }
  });
  const data = g.getImageData(0, 0, w, h).data;
  const m = { canvas: c, w, h, pad, widths, offs, data, base: pad + size * 1.02, size, pitch, n: lines.length };
  MASKS.set(key, m);
  return m;
}

/** Text with *emphasis* → runs [[text, emphasised], ...]. */
export function runs(str) {
  const out = [];
  String(str).split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; const em = p.startsWith('*') && p.endsWith('*') && p.length > 2; out.push([em ? p.slice(1, -1) : p, em]); });
  return out;
}
export const plain = str => String(str).replace(/\*/g, '');

const MEASURE = document.createElement('canvas').getContext('2d');
export function measure(str, size, font) { MEASURE.font = `${size}px ${font}`; return MEASURE.measureText(plain(str)).width; }

/** Greedy line breaking by measured width; keeps *emphasis* marks paired per line. */
export function wrap(str, size, maxW, font) {
  const words = String(str).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  let open = false;
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (cur && measure(test, size, font) > maxW) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  // re-pair emphasis marks that a break split
  return lines.map(l => {
    let s = open ? `*${l}` : l;
    const marks = (s.match(/\*/g) || []).length;
    if (marks % 2) { s += '*'; open = true; } else open = false;
    return s.replace(/\*\*/g, '');
  });
}

/**
 * Lays brush strokes inside a letter mask: a distance field gives each point the half width
 * of the stem it lies in, the field's gradient the direction across it, so strokes run along
 * the stems and are as wide as they are. Every glyph pixel is covered. Returns Strokes in mask
 * coordinates shifted to (x0, y0) on the plate; times from `at` at `speed` glyph widths a second.
 */
export function letterStrokes(m, { x0 = 0, y0 = 0, c, cEm = null, at = 0, dur = 1, seed = 'lt', hgt = 1.3, gloss = 0.7, pick = 0.25, group = null, cDrag = null } = {}) {
  const { w, h, data, pad, pitch, n: nl, widths, offs } = m;
  const inside = new Uint8Array(w * h), em = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { inside[i] = data[i * 4] > 110 ? 1 : 0; em[i] = data[i * 4 + 1] > 110 ? 1 : 0; }
  // two-pass chamfer distance to the outside
  const D = new Float32Array(w * h).fill(1e6);
  for (let i = 0; i < w * h; i++) if (!inside[i]) D[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!D[i]) continue;
    let d = D[i];
    if (x > 0) d = Math.min(d, D[i - 1] + 1);
    if (y > 0) d = Math.min(d, D[i - w] + 1);
    if (x > 0 && y > 0) d = Math.min(d, D[i - w - 1] + 1.414);
    if (x < w - 1 && y > 0) d = Math.min(d, D[i - w + 1] + 1.414);
    D[i] = d;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!D[i]) continue;
    let d = D[i];
    if (x < w - 1) d = Math.min(d, D[i + 1] + 1);
    if (y < h - 1) d = Math.min(d, D[i + w] + 1);
    if (x < w - 1 && y < h - 1) d = Math.min(d, D[i + w + 1] + 1.414);
    if (x > 0 && y < h - 1) d = Math.min(d, D[i + w - 1] + 1.414);
    D[i] = d;
  }
  const R = rng(seed);
  const S = new Strokes(2048);
  const covered = new Uint8Array(w * h);
  // ridge points of the distance field first (the stems' middles), widest first
  const cand = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, d = D[i];
    if (d < 1.5) continue;
    if (d >= D[i - 1] && d >= D[i + 1] && d >= D[i - w] && d >= D[i + w]) cand.push([d + R() * 0.5, x, y]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  const grad = (x, y) => {
    const i = y * w + x;
    return [(D[i + 1] || 0) - (D[i - 1] || 0), (D[i + w] || 0) - (D[i - w] || 0)];
  };
  const lay = (x, y, d) => {
    // direction along the stem: across the gradient of a slightly wider neighbourhood
    let gx = 0, gy = 0;
    const r = Math.max(2, Math.round(d * 1.2));
    for (const [ox, oy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      const xx = Math.min(w - 2, Math.max(1, x + ox)), yy = Math.min(h - 2, Math.max(1, y + oy));
      const g = grad(xx, yy); gx += Math.abs(g[0]); gy += Math.abs(g[1]);
    }
    // stems: where the field changes across x the stem runs vertically
    const ang = gx > gy * 1.15 ? Math.PI / 2 : gy > gx * 1.15 ? 0 : Math.atan2(gy, gx) + Math.PI / 2;
    // follow the stem both ways while it keeps its width: one stroke for its straight run
    const dx = Math.cos(ang), dy = Math.sin(ang), reach = [0, 0];
    for (const [k, sg] of [[0, 1], [1, -1]]) {
      for (let q = 1; q < d * 9; q++) {
        const xx = Math.round(x + dx * q * sg), yy = Math.round(y + dy * q * sg);
        if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= h - 1 || D[yy * w + xx] < Math.max(1.2, d * 0.6)) break;
        reach[k] = q;
      }
    }
    x += Math.round(dx * (reach[0] - reach[1]) / 2); y += Math.round(dy * (reach[0] - reach[1]) / 2);
    const len = Math.max(d * 2.6, reach[0] + reach[1] + d * 1.2, 4);
    const wid = d * 2.5 + 2;
    const isEm = em[y * w + x];
    const col = isEm && cEm ? cEm : c;
    const j = 1 + (R() - 0.5) * 0.08;
    // line by line, left to right, the way a sign painter letters
    const li = Math.max(0, Math.min(nl - 1, Math.floor((y - pad) / pitch)));
    const f = (li + Math.min(1, Math.max(0, (x - pad - offs[li]) / Math.max(1, widths[li])))) / nl;
    S.push({
      x: x0 + x, y: y0 + y, ang: ang + (R() - 0.5) * 0.12 + (R() < 0.5 ? Math.PI : 0), len, wid,
      c: col.map(v => v * j), c2: cDrag || col.map(v => Math.min(1, v * 1.12)), pick,
      type: BRUSH, hgt: hgt * (0.85 + R() * 0.3), gloss, group: group ?? (isEm ? -3 : -2), load: 1.05 + R() * 0.2, seed: R() * 1000,
      t0: at + f * dur * 0.88 + R() * dur * 0.06, dur: Math.min(0.2, dur * 0.25),
    });
    // mark what this stroke covers
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const rx = Math.ceil(len / 2 + wid / 2);
    for (let yy = Math.max(0, y - rx); yy < Math.min(h, y + rx); yy++) for (let xx = Math.max(0, x - rx); xx < Math.min(w, x + rx); xx++) {
      const dx = xx - x, dy = yy - y;
      const a = dx * ca + dy * sa, b = -dx * sa + dy * ca;
      if (Math.abs(a) <= len * 0.45 && Math.abs(b) <= wid * 0.42) covered[yy * w + xx] = 1;
    }
  };
  for (const [, x, y] of cand) { const i = y * w + x; if (!covered[i]) lay(x, y, D[i]); }
  // whatever glyph pixel is still bare gets a small stroke
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const i = y * w + x;
    if (inside[i] && !covered[i]) lay(x, y, Math.max(1.5, D[i]));
  }
  return S;
}

/**
 * A transparent HTML stand-in for words painted on the canvas, at the same place and size, so
 * Studio can find and edit them (`data-prop` on el).
 */
export function proxy(el, x, y, lines, { size = 80, pitch = null, align = 'left', ascent = 0.92 } = {}) {
  if (!el) return;
  const Pt = pitch || size * 1.2;
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = `${Pt}px`;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y - Pt / 2 - ascent * size / 2)}px`;
  el.style.textAlign = align;
  el.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
  el.textContent = lines.map(plain).join('\n');
}

/** The face painted words are cut from: the film's font when one is chosen, else Young Serif. */
export const FACE = () => fontFamily("'Young Serif', Georgia, serif");

/** Cap height of Young Serif (share of the size), and where its baseline sits in a CSS line box. */
export const CAP = 0.75, BASE_IN_BOX = 0.34;

/**
 * Words in paint, fitted to a box: wraps `text` (with *emphasis*) to at most `lines` lines of
 * width `w` at the largest size from `max` down to `min` px, and lays the letter strokes.
 * x is the left edge (the centre for align 'center', the right edge for 'right'), top the cap
 * top of the first line. Returns the lines, size, pitch, the box the words take
 * [x, y, w, h] (cap top to last baseline), the mask and its box (for E.text) and the strokes,
 * timed from 0 over `dur` (draw them with t = time - start).
 */
export function words({ text, x, top, w, max, min = max * 0.45, lines: most = 2, align = 'left', leading = 1.06, c, cEm = null, dur = 1.4, seed = 'w', hgt = 1.35, gloss = 0.8, font = FACE() }) {
  let size = max, lines;
  for (;;) {
    lines = wrap(text, size, w, font);
    if ((lines.length <= most && Math.max(...lines.map(l => measure(l, size, font))) <= w) || size <= min) break;
    size *= 0.95;
  }
  size = Math.round(size);
  // balance the lines: the narrowest width that still needs no more lines
  if (lines.length > 1) {
    let lo = w * 0.4, hi = w;
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(text, size, mid, font).length <= lines.length) hi = mid; else lo = mid; }
    lines = wrap(text, size, hi + 1, font);
  }
  const pitch = Math.round(size * leading);
  const m = letterMask({ lines: lines.map(runs), size, pitch, font, align });
  const tw = Math.max(...lines.map(l => measure(l, size, font)));
  const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  const base = top + size * CAP;
  const ox = Math.round(left - m.pad), oy = Math.round(base - m.base);
  const opts = { c, cEm, at: 0, dur, seed: `${seed}${text}`, hgt, gloss };
  const strokes = letterStrokes(m, { x0: ox, y0: oy, ...opts });
  return { text, lines, size, pitch, x, left, base, top, align, box: [left, top, tw, (lines.length - 1) * pitch + size * CAP], mask: m, maskBox: [ox, oy, m.w, m.h], strokes, opts };
}

/**
 * Several painted texts in one scene: their masks are stacked into one atlas (the easel has
 * one text mask), each text's strokes laid in its part of it, and each gets a plate and the
 * layer that puts it back where it stands. Draw with E.draw(item.plate, {t, layer: item.layer}).
 */
export function atlas(E, list) {
  const aw = Math.max(...list.map(T => T.mask.w)), ah = list.reduce((a, T) => a + T.mask.h, 0);
  const c = document.createElement('canvas'); c.width = aw; c.height = ah;
  const g = c.getContext('2d');
  let oy = 0;
  const out = list.map(T => {
    g.drawImage(T.mask.canvas, 0, oy);
    const S = letterStrokes(T.mask, { x0: 0, y0: oy, ...T.opts });
    const item = { ...T, plate: E.plate(S, [0, oy, T.mask.w, T.mask.h]), layer: { x: T.maskBox[0], y: T.maskBox[1] - oy, scale: 1 } };
    oy += T.mask.h;
    return item;
  });
  E.text(c, [0, 0, aw, ah]);
  return out;
}

/** Puts the stand-in for painted words where the camera shows them. */
export function stand(el, E, T) {
  const z = E.camera().zoom;
  const ax = T.align === 'center' ? T.left + T.box[2] / 2 : T.align === 'right' ? T.left + T.box[2] : T.left;
  const [sx, sy] = E.toScreen(ax, T.base);
  proxy(el, sx, sy, T.lines, { size: T.size * z, pitch: T.pitch * z, align: T.align, ascent: BASE_IN_BOX * 2 });
}

/** The screen box of a plate box [x, y, w, h] under the camera, for actors. */
export function screenBox(E, [x, y, w, h]) {
  const z = E.camera().zoom, [sx, sy] = E.toScreen(x, y);
  return { x: Math.round(sx), y: Math.round(sy), w: Math.round(w * z), h: Math.round(h * z) };
}

export { random, fontFamily };
