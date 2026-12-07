// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * satellite-briefing: the satellite's picture. One WebGL2 renderer for every scene of the preset.
 * The land (land.js gives its skeleton) is grown once per scene on the graphics card into a set
 * of fields: height, the lake's basin, the glacier's history (the year each place came out from
 * under the ice), towns with the year each street was built, forest and fields, marsh, the
 * sediment in the sea, and the distance to every river and road. A second pass lights it: the
 * slope of every texel and its shadow under a high and a low sun. Every frame then reads those
 * fields and makes the picture a sensor would: what each place reflects in six bands (blue,
 * green, red, near infrared and two shortwave infrared) and how warm it is, for the season and
 * the year asked, with crops that ripen, snow that comes and goes, fields of cumulus with their
 * shadows, haze, and detail drawn in the frame itself (field strips, tree crowns, roofs, streets),
 * so the picture stays sharp from 30 m down to a metre per pixel. The bands are then shown the
 * ways analysts show them: true colour, colour infrared, shortwave infrared, a vegetation index,
 * surface temperature, the lights at night, or one band alone; the scan can write the picture
 * line by line with its colours a moment apart, as a push-broom sensor does.
 *
 *   const S = stage(canvas, { width, height });          // in once()
 *   const E = S.earth(VALLEY, { rect, size });           // grows the land, once
 *   const v = S.view({ at: [x, y], km: 30, turn: 0.2 }); // the camera: km across the frame
 *   S.render(v, { earth: E, look: { year, season, mode, clouds, … } });
 *   S.project(v, [x, y]) → [px, py]                      // for the instruments
 *
 * Every frame is a pure function of its arguments: no state is carried from frame to frame.
 */
import { clamp, lin } from './m.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

const NOISE = `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// Value noise and its gradient: the four corner values blended with the quintic ease
// 6t^5 - 15t^4 + 10t^3 (whose derivative is 30t^2 (t - 1)^2), differentiated by the chain rule.
vec3 noised(vec2 x) {
  vec2 cell = floor(x), t = x - cell;
  vec2 s = t * t * t * (t * (t * 6.0 - 15.0) + 10.0), ds = 30.0 * t * t * (t - 1.0) * (t - 1.0);
  float c00 = hash12(cell), c10 = hash12(cell + vec2(1.0, 0.0));
  float c01 = hash12(cell + vec2(0.0, 1.0)), c11 = hash12(cell + vec2(1.0, 1.0));
  float lo = mix(c00, c10, s.x), hi = mix(c01, c11, s.x);
  vec2 slope = vec2(mix(c10 - c00, c11 - c01, s.y), hi - lo);
  return vec3(mix(lo, hi, s.y), slope * ds);
}
float vnoise(vec2 x) {
  vec2 i = floor(x), f = x - i, u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const mat2 ROT = mat2(1.6, -1.2, 1.2, 1.6);
float fbm(vec2 p, int oct) {
  float v = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; v += a * vnoise(p); n += a; a *= 0.5; p = ROT * p + 7.3; }
  return v / n;
}
`;

const VS_FULL = HEAD + `
layout(location=0) in vec2 aC;
void main() { gl_Position = vec4(aC * 2.0 - 1.0, 0.0, 1.0); }
`;

// ---------------------------------------------------------------- the skeleton

// For every texel of a coarse grid: where the river's line is (along it, beside it, its valley),
// and the nearest other water and road, signed, so the fine pass can draw them sharp.
const FS_SKEL = HEAD + `
uniform sampler2D uPoly;   // rows: 0 river (x, y, s, phase), 1 river (floor, valley, width, meander), 2 water (x, y, w, start), 3 roads
uniform ivec4 uN;          // vertices in each row
uniform vec4 uRect;
uniform vec2 uSize;
layout(location=0) out vec4 o0;   // s (km), beside (km, signed), phase, -
layout(location=1) out vec4 o1;   // floor (m), valley half width (km), half width (m), meander (m)
layout(location=2) out vec4 o2;   // water: beside (km), half width (m); road: beside (km), half width (m)
layout(location=3) out vec4 o3;   // along the nearest water and road (km)
float cr(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 p = mix(uRect.xy, uRect.zw, uv);
  float bd = 1e9; int bi = 0; float bt = 0.0; float bl = 0.0;
  for (int i = 0; i < 1024; i++) {
    if (i >= uN.x - 1) break;
    vec4 A = texelFetch(uPoly, ivec2(i, 0), 0), B = texelFetch(uPoly, ivec2(i + 1, 0), 0);
    vec2 ab = B.xy - A.xy, ap = p - A.xy;
    float t = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0);
    vec2 q = ap - ab * t; float d = dot(q, q);
    if (d < bd) { bd = d; bi = i; bt = t; bl = cr(ab, ap) < 0.0 ? -sqrt(d) : sqrt(d); }
  }
  vec4 A = texelFetch(uPoly, ivec2(bi, 0), 0), B = texelFetch(uPoly, ivec2(bi + 1, 0), 0);
  vec4 a1 = texelFetch(uPoly, ivec2(bi, 1), 0), b1 = texelFetch(uPoly, ivec2(bi + 1, 1), 0);
  o0 = vec4(mix(A.z, B.z, bt), bl, mix(A.w, B.w, bt), 0.0);
  o1 = mix(a1, b1, bt);
  vec4 res = vec4(9.0, 0.0, 9.0, 0.0); vec2 alg = vec2(0.0);
  for (int row = 2; row <= 3; row++) {
    int n = row == 2 ? uN.z : uN.w;
    float best = 1e9; float lat = 9.0; float w = 0.0; float al = 0.0;
    for (int i = 0; i < 1024; i++) {
      if (i >= n - 1) break;
      vec4 P = texelFetch(uPoly, ivec2(i, row), 0), Q = texelFetch(uPoly, ivec2(i + 1, row), 0);
      if (Q.w > 0.5) continue;               // Q starts a new line
      vec2 ab = Q.xy - P.xy, ap = p - P.xy;
      float t = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0);
      vec2 q = ap - ab * t; float d = dot(q, q);
      if (d < best) {
        best = d; w = mix(P.z, Q.z, t); al = (float(i) + t) * length(ab);
        bool end = (t <= 0.0 && P.w > 0.5) || (t >= 1.0 && (i + 2 >= n || texelFetch(uPoly, ivec2(i + 2, row), 0).w > 0.5));
        lat = end ? sqrt(d) : (cr(ab, ap) < 0.0 ? -sqrt(d) : sqrt(d));
      }
    }
    if (row == 2) { res.xy = vec2(lat, w); alg.x = al; } else { res.zw = vec2(lat, w); alg.y = al; }
  }
  o2 = res;
  o3 = vec4(alg, 0.0, 0.0);
}
`;

// ---------------------------------------------------------------- the fields

const FS_FIELDS = HEAD + NOISE + `
uniform sampler2D uSk0, uSk1, uSk2, uSk3;
uniform vec4 uRect;
uniform vec2 uSize;
uniform vec4 uLake;        // level (m), depth (m), s from, s to (km)
uniform vec2 uSnout[8];    // year, s (km) of the glacier's snout
uniform vec4 uTown[8];     // x, y, radius (km), turn
uniform vec4 uTownB[8];    // oldest core (year), growth, -, -
uniform int uTownN;
uniform vec2 uApex;
layout(location=0) out vec4 o0;   // height (m), lake depth (m), marsh, -
layout(location=1) out vec4 o1;   // ice until (year - 2000), sediment, town, built (year - 2000)
layout(location=2) out vec4 o2;   // forest, fields, coast (km inland), -
layout(location=3) out vec4 o3;   // water: beside (m, signed near), half width (m); road: beside (m), half width (m)

float snoutAt(float y) {
  float s = uSnout[0].y;
  for (int i = 1; i < 8; i++) {
    if (y >= uSnout[i - 1].x && y <= uSnout[i].x) s = mix(uSnout[i - 1].y, uSnout[i].y, (y - uSnout[i - 1].x) / max(uSnout[i].x - uSnout[i - 1].x, 1.0));
    if (y > uSnout[i].x) s = uSnout[i].y;
  }
  return s;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 p = mix(uRect.xy, uRect.zw, uv);
  vec4 k0 = texture(uSk0, uv), k1 = texture(uSk1, uv), k2 = texture(uSk2, uv);
  float s = k0.x, l = k0.y, th = k0.z;
  float zf = k1.x, V = k1.y, rw = k1.z, A = k1.w;

  // the regions: peaks in the north-west, forested hills, the plain, the sea in the south-east
  float t = dot(p, vec2(-0.70710678, 0.70710678));
  float w1 = fbm(p / 16.0 + 9.2, 3);
  float tw = t + 8.0 * (w1 - 0.5);
  float mtn = smoothstep(3.0, 19.0, tw), hil = smoothstep(-14.0, 2.0, tw);
  float cw = fbm(p / 2.9 + 2.0, 3);
  float coast = tw + 25.0 + 2.6 * (cw - 0.5);   // km inland from the shore

  // relief: warped noise whose octaves fade where the slope summed so far is steep (the damped
  // sum Inigo Quilez describes for eroded terrain), so slopes drain into branching valleys
  vec2 q = p / 4.4 + vec2(3.7, 1.3) + 0.9 * vec2(w1 - 0.5, cw - 0.5);
  float a = 0.0, b = 0.5; vec2 d = vec2(0.0);
  for (int i = 0; i < 9; i++) { vec3 n = noised(q); d += n.yz; a += b * n.x / (1.0 + dot(d, d)); b *= 0.5; q = ROT * q; }
  float rel = (a - 0.2) * 1.8;
  float peak = pow(max(a - 0.1, 0.0), 1.35) * 2.6 - 0.25;
  rel = mix(rel, peak, mtn);
  float base = 2.0 + 5.0 * max(coast, 0.0) + 260.0 * hil + 1500.0 * mtn;
  float amp = 6.0 + 760.0 * hil + 1450.0 * mtn;
  float h = base + amp * rel;
  if (coast < 0.0) h = -0.3 - 8.0 * pow(-coast, 0.85) + 1.5 * (cw - 0.5);
  else h = mix(h, 0.6 + 3.0 * coast, smoothstep(0.6, 0.0, coast));

  // the river's valley: a U in the mountains, a floodplain below
  float x = abs(l) / max(V, 0.1);
  float wall = smoothstep(0.16, 1.25, x);
  wall = mix(wall, wall * wall * (3.0 - 2.0 * wall), mtn);
  float lk = clamp((s - uLake.z) / (uLake.w - uLake.z), 0.0, 1.0);
  float floorZ = mix(zf, uLake.x - uLake.y * pow(sin(3.14159 * lk), 0.6), smoothstep(uLake.z - 0.7, uLake.z + 0.3, s) * (1.0 - smoothstep(uLake.w - 0.3, uLake.w + 0.4, s)));
  float carved = floorZ + (h - floorZ) * wall + 2.0 * (cw - 0.5) * (1.0 - wall);
  if (x < 1.3) h = mix(h, min(h, carved), smoothstep(0.0, 1.6, s));

  // the side streams cut their own small valleys
  float ww = k2.y;
  float wl = k2.x * 1000.0;
  if (abs(wl) < 600.0) wl -= 1.3 * ww * sin(texture(uSk3, uv).x * 6283.2 / (22.0 * ww) + 1.7 * cw);
  h -= 150.0 * smoothstep(0.15, 0.6, hil) * exp(-wl * wl / (2.0 * 260.0 * 260.0));

  // the delta: levees along its arms, marsh between them
  float da = length(p - uApex);
  float delta = exp(-da * da / 42.0) * smoothstep(-3.0, 2.0, -coast + 1.0);
  float lev = 1.8 * exp(-max(abs(wl) - ww, 0.0) / 560.0) - 0.55 + 0.9 * (cw - 0.5);
  h = mix(h, max(h, lev), delta);
  float marsh = delta * smoothstep(2.2, 0.4, h) * step(-0.25, h);

  // a sand bar with a lagoon behind it, north-east of the delta
  float along = dot(p, vec2(0.70710678, 0.70710678));
  float bar = smoothstep(1.0, 2.5, along) * (1.0 - smoothstep(12.5, 14.5, along));
  float cb = coast + 0.8 + 0.2 * (vnoise(vec2(along * 1.3, 2.0)) - 0.5);
  float inlet = smoothstep(0.64, 0.7, vnoise(vec2(along * 0.9, 7.0)));
  if (bar > 0.0) {
    if (cb > 0.0 && coast < 0.1) h = mix(h, -0.8 - 0.9 * cw, bar);
    float ridge = (1.0 - smoothstep(0.08, 0.17, abs(cb - 0.06 * sin(along * 1.1)))) * (1.0 - inlet);
    h = mix(h, max(h, 1.8 + 1.5 * vnoise(p * 9.0)), ridge * bar);
  }

  // the lake the glacier leaves: water wherever the basin lies below its outlet
  float lakeD = (s > uLake.z - 0.4 && s < uLake.w + 0.6 && x < 1.3) ? uLake.x - h - 70.0 * smoothstep(uLake.w - 0.5, uLake.w + 0.1, s)
    - 300.0 * smoothstep(0.72, 1.08, x + 0.12 * (cw - 0.5)) - 300.0 * smoothstep(uLake.w + 0.1, uLake.w + 0.5, s) : -99.0;

  // the glacier: the year this place came out from under the ice
  float iceY = 1850.0;
  if (s < uLake.w + 1.6 && x < 0.95) {
    float wig = 1.0 + 0.16 * (vnoise(vec2(s * 1.7, l > 0.0 ? 3.0 : 8.0)) - 0.5);
    for (int k = 0; k <= 50; k++) {
      float y = 1850.0 + float(k) * 5.0;
      float sn = snoutAt(y);
      float W = 0.64 * V * wig * (1.0 - 0.3 * clamp((y - 1850.0) / 250.0, 0.0, 1.0)) * sqrt(clamp((sn - s) / 1.1, 0.0, 1.0));
      if (s > sn || abs(l) > W) break;
      iceY = y + 5.0;
    }
    if (iceY > 1850.0 && iceY < 2105.0) {
      float lo = iceY - 5.0, hi = iceY;
      for (int k = 0; k < 4; k++) {
        float y = 0.5 * (lo + hi);
        float sn = snoutAt(y);
        float W = 0.64 * V * wig * (1.0 - 0.3 * clamp((y - 1850.0) / 250.0, 0.0, 1.0)) * sqrt(clamp((sn - s) / 1.1, 0.0, 1.0));
        if (s > sn || abs(l) > W) hi = y; else lo = y;
      }
      iceY = 0.5 * (lo + hi);
    }
  }
  float tongue = iceY > 1850.0 ? 1.0 : 0.0;
  float hiIce = 2000.0 + (h - 3000.0 - 160.0 * (cw - 0.5)) * 0.9;
  if (hiIce > iceY) tongue = 0.0;
  iceY = max(iceY, hiIce);

  // the sea's sediment: a plume off the delta, drifting south-west, and a band along the shore
  vec2 wq = p + 2.4 * vec2(vnoise(p / 2.2), vnoise(p / 2.2 + 3.3)) - 1.2;
  float fil = fbm(wq / 0.8 + 5.1, 4);
  float plume = exp(-length((wq - uApex - vec2(2.6, -3.0)) * vec2(1.0, 0.75)) / 3.6);
  plume = smoothstep(0.2, 0.7, plume * (0.55 + 1.3 * (fil - 0.5)) * 1.7);
  float sed = clamp(plume + 0.4 * exp(coast / 0.5) * (0.4 + cw), 0.0, 1.0);

  // towns: grown out from an old core, along the roads, ragged at the edge
  float tn = fbm(p / 0.5 + 1.7, 3);
  float lr0 = k2.z * 1000.0;
  float town = 0.0, built = 2200.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uTownN) break;
    vec4 T = uTown[i]; vec4 Tb = uTownB[i];
    vec2 dp = (p - T.xy) / T.z;
    float rr = length(dp + 0.35 * vec2(w1 - 0.5, cw - 0.5) * 2.0);
    float dens = exp(-rr * rr * 1.2) * (0.55 + 0.9 * (tn - 0.5)) + 0.45 * exp(-abs(lr0) / 140.0) * exp(-rr * rr * 0.28);
    float by = mix(Tb.x, 2040.0, smoothstep(0.15, 1.35, rr + 0.35 * (tn - 0.5)));
    if (dens > town) { town = dens; built = by; }
  }

  // forest and fields
  float fn = fbm(p / 2.3 + 4.0, 4);
  float forest = smoothstep(0.43, 0.5, fn + 0.2 * hil + 0.1 * mtn - 0.2 * (1.0 - hil));
  float rip = exp(-max(abs(wl) - ww, 0.0) / 140.0) * (1.0 - hil * 0.7) * step(0.3, coast);
  forest = max(forest, rip * step(0.42, cw));
  float field = (1.0 - smoothstep(330.0, 600.0, h)) * smoothstep(0.2, 0.6, coast) * (1.0 - marsh);

  // nearest water (the river, its arms, the streams) and road, signed close by
  float mean = A * (sin(th + 2.4 * (vnoise(vec2(s * 0.45, 1.0)) - 0.5)) + 0.22 * sin(2.0 * th + 1.3));
  float latM = l * 1000.0 - mean;
  bool useMain = abs(latM) - rw < abs(wl) - ww;
  float lw = useMain ? latM : wl, wW = useMain ? rw : ww;
  if (abs(lw) > 400.0) lw = abs(lw);
  float lr = lr0; if (abs(lr) > 400.0) lr = abs(lr);

  o0 = vec4(h, lakeD, marsh, tongue);
  o1 = vec4(iceY - 2000.0, sed, clamp(town, 0.0, 1.0), built - 2000.0);
  o2 = vec4(forest, field, coast, 0.0);
  o3 = vec4(lw, wW, lr, k2.w);
}
`;

// ---------------------------------------------------------------- slope and shadow

const FS_LIGHT = HEAD + `
uniform sampler2D uF0;
uniform vec2 uSize;
uniform float uTexel;    // metres per texel
uniform vec4 uSunA;      // direction to the high sun (x, y), tan of its elevation, -
uniform vec4 uSunB;      // the low sun
out vec4 o;
float hAt(vec2 uv) { return max(texture(uF0, uv).x, 0.0); }
float shadow(vec2 uv, float h0, vec4 S) {
  float k = 0.0; float dist = 1.5;
  float occl = -1e9;
  for (int i = 0; i < 17; i++) {
    vec2 u2 = uv + S.xy * dist / uSize;
    if (u2.x < 0.0 || u2.y < 0.0 || u2.x > 1.0 || u2.y > 1.0) break;
    float rise = hAt(u2) - h0 - dist * uTexel * S.z;
    occl = max(occl, rise / (dist * uTexel));
    dist *= 1.45;
  }
  return 1.0 - smoothstep(-0.02, 0.05, occl);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize, e = 1.0 / uSize;
  float hc = hAt(uv);
  float hx = hAt(uv + vec2(e.x, 0.0)) - hAt(uv - vec2(e.x, 0.0));
  float hy = hAt(uv + vec2(0.0, e.y)) - hAt(uv - vec2(0.0, e.y));
  vec3 n = normalize(vec3(-hx / (2.0 * uTexel), -hy / (2.0 * uTexel), 1.0));
  o = vec4(n.xy, shadow(uv, hc, uSunA), shadow(uv, hc, uSunB));
}
`;

// ---------------------------------------------------------------- tiles of noise and cloud

// Tileable value noise: four seeds in four channels, for detail in every frame.
const FS_TILE = HEAD + `
uniform vec2 uSize;
uniform float uCells;
uniform int uKind;   // 0 detail, 1 cloud
out vec4 o;
float h(vec2 i, float s) { vec3 p3 = fract(vec3(i.xyx + s * 17.31) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 x, float s, float per) {
  vec2 i = floor(x), f = x - i, u = f * f * (3.0 - 2.0 * f);
  float a = h(mod(i, per), s), b = h(mod(i + vec2(1.0, 0.0), per), s), c = h(mod(i + vec2(0.0, 1.0), per), s), d = h(mod(i + vec2(1.0, 1.0), per), s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fb(vec2 x, float s, float per, int oct) {
  float v = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 7; i++) { if (i >= oct) break; v += a * vn(x, s + float(i), per); n += a; a *= 0.5; x *= 2.0; per *= 2.0; }
  return v / n;
}
float cells(vec2 x, float per) {
  vec2 i = floor(x), f = x - i; float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec2 o2 = vec2(float(k), float(j)); vec2 c = mod(i + o2, per);
    vec2 jit = vec2(h(c, 41.0), h(c, 87.0));
    best = min(best, length(o2 + 0.15 + 0.7 * jit - f));
  }
  return best;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 x = uv * uCells;
  if (uKind == 0) {
    o = vec4(fb(x, 1.0, uCells, 4), fb(x * 2.0, 9.0, uCells * 2.0, 3), fb(x * 4.0, 23.0, uCells * 4.0, 2), 1.0 - smoothstep(0.1, 0.62, cells(x * 8.0, uCells * 8.0)));
  } else {
    float big = fb(x, 3.0, uCells, 4);
    float cum = 1.0 - cells(x * 3.0, uCells * 3.0);
    float fine = fb(x * 8.0, 31.0, uCells * 8.0, 3);
    o = vec4(big, cum, fine, fb(x * 2.0, 57.0, uCells * 2.0, 4));
  }
}
`;

// ---------------------------------------------------------------- the picture

const VS_VIEW = HEAD + `
layout(location=0) in vec4 aPos;    // clip position
layout(location=1) in vec4 aWorld;  // world x, y (km), along the scan 0..1, across 0..1
out vec2 vW; out vec2 vScan;
void main() { gl_Position = aPos; vW = aWorld.xy; vScan = aWorld.zw; }
`;

const FS_VIEW = HEAD + `
in vec2 vW; in vec2 vScan;
uniform sampler2D uF0, uF1, uF2, uF3, uL, uSk0, uSk1, uNoise, uCloud, uCrop;
uniform vec4 uRect;
uniform vec4 uTime;     // year, season (0 = new year), the glacier's snout this year (km along the river), the lake's far end (km)
uniform vec4 uSun;      // direction to the sun x, y, z; shadow: 0 high, 1 low
uniform vec4 uCl;       // cloud cover, drift x, drift y (km), cloud height (km)
uniform vec4 uLook;     // haze, exposure, saturation, grain
uniform float uMode[8]; // true colour, colour infrared, shortwave, vegetation, temperature, night, one band, grey
uniform vec4 uBand;     // band index (0 blue … 5 shortwave 2), tint r g b
uniform vec4 uScan;     // the scan's front (0..1 along), band spacing, glow, on
uniform vec4 uDay;      // terminator: point x, y (km), direction (rad), width (km)
uniform vec4 uTown[8];
uniform int uTownN;
uniform vec4 uPix;      // pixelation: ground sample (m, 0 = off), -, -, alpha
uniform vec3 uBg;
uniform vec4 uMark;     // a place singled out: x, y (km), radius (km), strength
out vec4 o;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
const mat2 CT = mat2(0.955, 0.296, -0.296, 0.955);
// a strip |x| < w seen through a pixel fw wide
float strip(float x, float w, float fw) { x = abs(x); return sat((min(x + 0.5 * fw, w) - max(x - 0.5 * fw, -w)) / fw); }
vec3 ramp5(float x, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e) {
  x = sat(x) * 4.0;
  return x < 1.0 ? mix(a, b, x) : x < 2.0 ? mix(b, c, x - 1.0) : x < 3.0 ? mix(c, d, x - 2.0) : mix(d, e, x - 3.0);
}
vec3 toLin(vec3 c) { return c * c; }

// reflectance: V blue, green, red; I near infrared, shortwave 1.6 µm, 2.2 µm; T surface temperature (°C)
vec3 V; vec3 I; float T;
void lay(vec3 v, vec3 i, float t, float a) { V = mix(V, v, a); I = mix(I, i, a); T = mix(T, t, a); }

// ---- fields: blocks of a kilometre or two, each with its own direction, cut into strips
float fields(vec2 pm, float fw, float season, float amount, vec4 z2) {
  vec2 g = pm / 1500.0; vec2 gi = floor(g), gf = g - gi;
  float d1 = 9.0, d2 = 9.0; vec2 bc = vec2(0.0), bo = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o2 = vec2(float(i), float(j)); vec2 c = gi + o2;
    vec2 dv = o2 + 0.2 + 0.6 * vec2(hash12(c + 0.1), hash12(c + 7.7)) - gf;
    float dd = dot(dv, dv);
    if (dd < d1) { d2 = d1; d1 = dd; bc = c; bo = dv; } else if (dd < d2) d2 = dd;
  }
  float border = (sqrt(d2) - sqrt(d1)) * 0.5 * 1500.0;
  float ang = hash12(bc + 3.3) * 3.14159;
  vec2 cs = vec2(cos(ang), sin(ang));
  vec2 lp = -bo * 1500.0;
  vec2 q = vec2(dot(lp, cs), dot(lp, vec2(-cs.y, cs.x)));
  float rowH = mix(90.0, 240.0, hash12(bc + 5.1));
  float row = floor(q.y / rowH);
  float colW = mix(110.0, 430.0, hash12(vec2(row, 3.1) + bc));
  float xx = q.x + hash12(vec2(row, 7.7) + bc) * colW;
  float col = floor(xx / colW);
  float fx = xx - col * colW, fy = q.y - row * rowH;
  float edge = min(min(fx, colW - fx), min(fy, rowH - fy));
  vec2 pid = vec2(col, row) + bc * 97.0;
  float id = hash12(pid + 0.37);
  float kind = id < 0.3 ? 0.0 : id < 0.5 ? 1.0 : id < 0.62 ? 2.0 : id < 0.82 ? 3.0 : id < 0.92 ? 4.0 : 5.0;
  vec4 st = texture(uCrop, vec2(season + 0.04 * (hash12(pid + 4.1) - 0.5), (kind + 0.5) / 8.0));
  float tone = hash12(pid + 9.1);
  vec3 bare = mix(vec3(0.04, 0.05, 0.062), vec3(0.085, 0.1, 0.122), tone);
  vec3 fv = st.x * vec3(0.022, 0.07, 0.028) * (0.75 + 0.5 * tone) + st.y * vec3(0.06, 0.118, 0.172) * (0.85 + 0.3 * tone) + st.z * bare + st.w * vec3(0.03, 0.19, 0.23);
  vec3 fi = st.x * vec3(0.47, 0.22, 0.09) + st.y * vec3(0.3, 0.36, 0.27) + st.z * vec3(0.17, 0.26, 0.23) * (0.8 + 0.4 * tone) + st.w * vec3(0.41, 0.24, 0.11);
  float ft = st.x * 25.0 + st.y * 31.0 + st.z * 37.0 + st.w * 27.0;
  float lines = 1.0 + 0.09 * sin(q.x * 6.2832 / 12.0) * sat(1.0 - fw / 6.0);
  fv *= lines * (0.93 + 0.14 * z2.g);
  lay(fv, fi, ft, amount);
  float hedge = max(strip(edge, 2.2, fw) * 0.65, strip(border, 5.5, fw));
  lay(vec3(0.032, 0.055, 0.038), vec3(0.3, 0.15, 0.07), 24.0, hedge * amount * 0.85);
  return hash12(pid + 6.6);
}

// ---- towns: districts, each with its own grain and turn, parted by main streets; inside, an old
// core of crooked blocks round the market and a green ring where its wall stood. Close up: roofs
// with a lit and a shaded slope, the shadows the buildings cast; from afar, each block's mean.
// The nearest point of a jittered grid (cell units): its cell, the offset from it, and the
// distance to the cell's border.
float voro(vec2 g, float jit, float seed, out vec2 cid, out vec2 rel) {
  vec2 gi = floor(g), gf = g - gi;
  float d1 = 9.0; vec2 mo = vec2(0.0), mr = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o2 = vec2(float(i), float(j));
    vec2 r = o2 + 0.5 + jit * (vec2(hash12(gi + o2 + seed), hash12(gi + o2 + seed + 7.7)) - 0.5) - gf;
    float dd = dot(r, r);
    if (dd < d1) { d1 = dd; mo = o2; mr = r; }
  }
  float bd = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    if (i == 0 && j == 0) continue;
    vec2 o2 = mo + vec2(float(i), float(j));
    vec2 r = o2 + 0.5 + jit * (vec2(hash12(gi + o2 + seed), hash12(gi + o2 + seed + 7.7)) - 0.5) - gf;
    bd = min(bd, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  cid = gi + mo; rel = -mr;
  return bd;
}

// what stands at a point of a town: kinds 0 closed blocks, 1 houses in gardens, 2 halls, 3 park,
// 4 terraces, 5 slabs of flats, 6 the old core, 7 the market square, 8 the green ring
struct Blk { float b, hgt, kind, rid, slope, street, wide, cov, frac, bh; vec2 key; };

float bldg(vec2 c, vec2 inner, float kind, vec2 bi, out float rid, out vec2 nrm) {
  rid = 0.0; nrm = vec2(0.0);
  if (min(c.x, c.y) < 0.0 || c.x > inner.x || c.y > inner.y) return 0.0;
  float yIn = min(c.y, inner.y - c.y), xIn = min(c.x, inner.x - c.x);
  if (kind < 0.5) {                 // a closed block: houses round a yard, a back wing here and there
    bool ax = yIn < xIn;
    float along = ax ? c.x : c.y;
    float lw = 11.0 + 7.0 * hash12(bi + (ax ? 2.2 : 4.4));
    float lot = floor(along / lw) + (ax ? (c.y < inner.y * 0.5 ? 0.0 : 50.0) : (c.x < inner.x * 0.5 ? 100.0 : 150.0));
    float dep = 10.0 + 6.0 * hash12(vec2(lot, 8.0) + bi);
    float dIn = min(xIn, yIn);
    rid = hash12(vec2(lot, 5.0) + bi);
    float out_ = dIn < dep * 0.5 ? 1.0 : -1.0;
    nrm = ax ? vec2(0.0, c.y < inner.y * 0.5 ? -out_ : out_) : vec2(c.x < inner.x * 0.5 ? -out_ : out_, 0.0);
    float wing = step(fract(along / lw), 0.45) * step(hash12(vec2(lot, 9.0) + bi), 0.3) * step(dIn, dep + 10.0);
    return max(step(dIn, dep), wing);
  }
  if (kind < 1.5) {                 // houses in gardens, two rows back to back
    float lw = 17.0 + 8.0 * hash12(bi + 2.2);
    float lid = floor(c.x / lw), lx = c.x - lid * lw;
    float row = c.y < inner.y * 0.5 ? 0.0 : 1.0;
    float yy = row < 0.5 ? c.y : inner.y - c.y;
    vec2 hid = vec2(lid, row) + bi;
    rid = hash12(hid);
    float hw = 4.0 + 2.5 * hash12(hid + 1.0), hd = 4.5 + 2.0 * hash12(hid + 3.0);
    float sx = (hash12(hid + 5.0) - 0.5) * max(lw - 2.0 * hw - 3.0, 0.0);
    float sy = 6.0 + 5.0 * hash12(hid + 6.0);
    float lxx = lx - lw * 0.5 - sx, yyy = yy - sy - hd;
    nrm = hash12(hid + 7.0) < 0.75 ? vec2(0.0, sign(yyy) * (row < 0.5 ? 1.0 : -1.0)) : vec2(sign(lxx), 0.0);
    return step(abs(lxx), hw) * step(abs(yyy), hd) * step(0.07, hash12(hid + 9.0));
  }
  if (kind < 2.5) {                 // halls, one to three to a block, a yard towards the street
    float n = 1.0 + floor(hash12(bi + 3.3) * 2.99);
    float cw = inner.x / n;
    float hi = floor(c.x / cw), hx = c.x - hi * cw;
    float hh = inner.y * (0.45 + 0.5 * hash12(vec2(hi, 1.0) + bi));
    rid = hash12(vec2(hi, 2.0) + bi);
    return step(3.0, hx) * step(hx, cw - 3.0) * step(c.y, hh) * step(3.0, yIn);
  }
  if (kind < 3.5) return 0.0;       // a park
  if (kind < 4.5) {                 // terraces: rows of joined houses
    float rows = max(2.0, floor(inner.y / 24.0));
    float rh = inner.y / rows;
    float r = floor(c.y / rh), ry = c.y - r * rh;
    rid = hash12(vec2(r, 3.0) + bi) * 0.85 + 0.15 * hash12(vec2(floor(c.x / 7.0), r) + bi);
    nrm = vec2(0.0, sign(ry - rh * 0.3));
    return step(abs(ry - rh * 0.3), 5.0) * step(3.0, xIn);
  }
  // slabs of flats with grass between
  float n = max(2.0, floor(inner.y / 36.0));
  float rh = inner.y / n;
  float ry = c.y - floor(c.y / rh) * rh;
  rid = 0.9 + 0.1 * hash12(vec2(floor(c.y / rh), 1.0) + bi);
  return step(abs(ry - rh * 0.5), 6.5) * step(7.0, xIn);
}

Blk blockAt(vec2 tp, vec4 Tn, float R, float seed, float fw, vec2 sd) {
  Blk k; k.b = 0.0; k.hgt = 0.0; k.rid = 0.0; k.slope = 0.0; k.street = 0.0; k.wide = 0.0; k.frac = 0.0;
  vec2 cid, rel;
  float CS = 58.0;
  float cb = voro(tp / CS, 0.9, seed, cid, rel) * CS;
  rel *= CS;
  vec2 cpt = tp - rel;
  float rc = length(cpt) / R;
  vec2 ctp;
  float coreR = 0.3 + 0.08 * (hash12(cid + 0.4) - 0.5);
  if (rc < coreR) {
    // the old core: crooked lanes, houses along them, the market in the middle
    float market = step(length(cpt), CS * 0.8);
    k.key = cid; k.bh = hash12(cid + seed);
    k.street = strip(cb, 3.2, fw);
    float dIn = cb - 3.2;
    float lw = 9.0 + 6.0 * hash12(cid + 4.1);
    float lot = floor(atan(rel.y, rel.x) * 24.0 / lw);
    k.rid = hash12(vec2(lot, 1.0) + cid) * 0.88;
    float dep = (13.0 + 6.0 * hash12(cid + 2.9)) * (0.8 + 0.45 * hash12(vec2(lot, 2.0) + cid));
    k.b = step(0.0, dIn) * step(dIn, dep) * (1.0 - market);
    float church = step(0.93, k.bh) * (1.0 - market);
    if (church > 0.5) { k.b = step(0.0, dIn) * step(abs(rel.y), 11.0) * step(abs(rel.x), 26.0); k.rid = 0.6; }
    k.slope = (dIn < dep * 0.5 ? 1.0 : -1.0) * dot(normalize(rel + 1e-4), sd);
    k.hgt = church > 0.5 ? 24.0 : 12.0 + 4.0 * hash12(vec2(lot, 3.0) + cid);
    k.kind = market > 0.5 ? 7.0 : 6.0;
    k.frac = 0.6;
    ctp = cpt;
  } else if (rc < coreR + 0.075 && R > 800.0) {
    // where the wall stood: a ring of green, a boulevard round it
    k.key = cid; k.bh = hash12(cid + seed);
    k.kind = 8.0;
    k.street = strip(cb, 2.2, fw) * step(0.7, hash12(cid + 6.1));
    ctp = cpt;
  } else {
    // a district: its own grid, turned its own way
    vec2 did, drel;
    float DS = 430.0;
    float db = voro(tp / DS, 0.8, seed + 3.1, did, drel) * DS;
    drel *= DS;
    vec2 dpt = tp - drel;
    float rD = length(dpt) / R;
    float hd = hash12(did + seed + 0.5), hk = hash12(did + seed + 2.7);
    float turn = Tn.w + (hd - 0.5) * 1.1 * smoothstep(0.3, 0.75, rD);
    float dk = rD < 0.62 ? (hk < 0.7 ? 0.0 : hk < 0.84 ? 5.0 : hk < 0.94 ? 1.0 : 3.0)
                         : (hk < 0.54 ? 1.0 : hk < 0.68 ? 4.0 : hk < 0.8 ? 5.0 : hk < 0.93 ? 2.0 : 3.0);
    vec2 bs = dk < 0.5 ? vec2(118.0, 82.0) : dk < 1.5 ? vec2(96.0, 54.0) : dk < 2.5 ? vec2(170.0, 115.0) : dk < 3.5 ? vec2(150.0, 110.0) : dk < 4.5 ? vec2(100.0, 58.0) : vec2(130.0, 100.0);
    bs *= 0.85 + 0.3 * hash12(did + seed + 4.4);
    vec2 cs = vec2(cos(turn), sin(turn)), cn = vec2(-cs.y, cs.x);
    vec2 lp = tp - dpt;
    vec2 q = vec2(dot(lp, cs), dot(lp, cn));
    vec2 bi = floor(q / bs), bf = q - bi * bs;
    vec2 qc = (bi + 0.5) * bs;
    ctp = dpt + qc.x * cs + qc.y * cn;
    k.key = bi + did * 31.0; k.bh = hash12(k.key + seed);
    k.kind = k.bh > 0.95 ? 3.0 : dk;
    float sw = k.kind < 0.5 || k.kind > 4.5 ? 4.5 : k.kind > 1.5 && k.kind < 2.5 ? 6.0 : 3.6;
    float de = min(min(bf.x, bs.x - bf.x), min(bf.y, bs.y - bf.y));
    k.street = strip(de, sw, fw);
    k.wide = strip(db, 6.5, fw);
    float m = sw + (k.kind < 0.5 ? 0.0 : 2.5);
    vec2 nrm;
    k.b = bldg(bf - m, bs - 2.0 * m, k.kind, k.key, k.rid, nrm) * step(9.0, db);
    k.slope = dot(nrm.x * cs + nrm.y * cn, sd);
    k.hgt = k.kind < 0.5 ? 15.0 : k.kind < 1.5 ? 7.0 : k.kind < 2.5 ? 10.0 : k.kind < 4.5 ? 8.0 : 26.0;
    k.frac = k.kind < 0.5 ? 0.5 : k.kind < 1.5 ? 0.2 : k.kind < 2.5 ? 0.62 : k.kind < 3.5 ? 0.0 : k.kind < 4.5 ? 0.34 : 0.24;
  }
  // a block stands where the town had reached by the year shown
  vec2 wc = Tn.xy + ctp / 1000.0;
  vec4 fb = texture(uF1, (wc - uRect.xy) / (uRect.zw - uRect.xy));
  k.cov = step(0.23, fb.z) * step(fb.w + 2000.0, uTime.x + 0.5);
  k.b *= step(0.5, k.cov);
  return k;
}

vec3 roofCol(float r, float kind) {   // reflectance in (blue, green, red)
  if (kind > 4.5 && kind < 5.5 || kind > 1.5 && kind < 2.5) return mix(vec3(0.085, 0.09, 0.095), vec3(0.2, 0.205, 0.205), fract(r * 7.31)) * (r > 0.85 ? 0.6 : 1.0);
  if (r > 0.94 && kind > 0.5 && kind < 1.5) return vec3(0.075, 0.045, 0.03);                      // solar panels
  return r < 0.44 ? vec3(0.055, 0.07, 0.15) * (0.82 + 0.36 * fract(r * 13.7))                   // clay tiles
       : r < 0.58 ? vec3(0.05, 0.058, 0.098)                                                     // brown
       : r < 0.82 ? vec3(0.064, 0.068, 0.075) * (0.75 + 0.5 * fract(r * 17.3))                   // slate, anthracite
       : vec3(0.115, 0.12, 0.126);                                                               // grey
}

void town(vec2 p, vec2 pm, float fw, inout float tcov, float tdens, vec3 sun, vec4 z1, vec4 z2, vec4 z3, out float lights) {
  lights = 0.0;
  vec4 Tn = uTown[0]; float best = 1e9;
  for (int i = 0; i < 8; i++) { if (i >= uTownN) break; float dd = length(p - uTown[i].xy) / uTown[i].z; if (dd < best) { best = dd; Tn = uTown[i]; } }
  float R = 1000.0 * Tn.z;
  float seed = fract(dot(Tn.xy, vec2(0.131, 0.173))) * 97.0;
  vec2 tp = pm - Tn.xy * 1000.0;
  float sxy = max(length(sun.xy), 1e-3);
  vec2 sd = sun.xy / sxy;
  float tanE = sun.z / sxy;
  Blk k = blockAt(tp, Tn, R, seed, fw, sd);
  tcov = k.cov;
  if (tcov <= 0.0) return;
  float kind = k.kind;
  float det = 1.0 - smoothstep(3.0, 9.0, fw);
  // the ground between the buildings
  float trees = smoothstep(0.42, 0.7, z3.a + 0.25 * (z2.r - 0.5));
  vec3 lawn = mix(vec3(0.045, 0.085, 0.052), vec3(0.03, 0.055, 0.034), trees);
  vec3 paved = vec3(0.085, 0.09, 0.095) * (0.9 + 0.2 * z2.g);
  vec3 ground = kind < 0.5 ? mix(paved, lawn, 0.35 + 0.4 * trees)
              : kind < 1.5 ? lawn
              : kind < 2.5 ? mix(vec3(0.1, 0.104, 0.108), vec3(0.075, 0.08, 0.084), z2.b)
              : kind < 3.5 ? mix(vec3(0.04, 0.09, 0.05), vec3(0.024, 0.05, 0.03), trees * 1.2)
              : kind < 4.5 ? mix(lawn, paved, 0.3)
              : kind < 5.5 ? mix(vec3(0.05, 0.09, 0.058), paved, 0.25)
              : kind < 6.5 ? mix(paved, lawn, 0.2 * trees)
              : kind < 7.5 ? vec3(0.12, 0.13, 0.14) * (0.92 + 0.16 * z2.g)
              : mix(vec3(0.035, 0.08, 0.045), vec3(0.02, 0.045, 0.028), smoothstep(0.35, 0.6, z3.a));
  // roofs and the shadows the buildings cast
  vec3 roof = roofCol(k.rid, kind) * (1.0 + 0.32 * k.slope * sxy);
  float sh = 0.0;
  if (det > 0.0) {
    for (int s = 0; s < 3; s++) {
      float dist = s == 0 ? 5.0 : s == 1 ? 12.0 : 24.0;
      Blk o = blockAt(tp + sd * dist, Tn, R, seed, fw, sd);
      sh = max(sh, o.b * step(dist * tanE, o.hgt));
    }
    sh *= 1.0 - k.b;
  }
  vec3 close = mix(ground * (1.0 - 0.58 * sh), roof, k.b);
  vec3 asphalt = vec3(0.07, 0.074, 0.08) * (0.94 + 0.12 * z2.r);
  float st = max(k.street, k.wide);
  close = mix(close, asphalt * (1.0 - 0.4 * sh), st);
  // from afar: each block's mean
  vec3 rMean = kind > 4.5 && kind < 5.5 || kind > 1.5 && kind < 2.5 ? vec3(0.13, 0.135, 0.14) : vec3(0.068, 0.078, 0.112);
  vec3 far = mix(ground, rMean, k.frac) * (0.86 + 0.28 * k.bh);
  far = mix(far, asphalt, st * 0.85);
  vec3 tv = mix(far, close, det) * (0.95 + 0.1 * z2.b);
  float isGreen = kind > 2.5 && kind < 3.5 || kind > 7.5 ? 1.0 : 0.0;
  vec3 ti = mix(tv.z * vec3(1.4, 1.7, 1.55), vec3(0.36, 0.2, 0.09), isGreen * (1.0 - k.b));
  lay(tv, ti, mix(40.0, 30.0, isGreen), tcov);
  // lights: lamps along the streets, brightest in the old core and on the main streets; from
  // afar a grain of lamps, close up the streets themselves
  float coreL = kind > 5.5 && kind < 7.5 ? 1.0 : 0.0;
  float lamp = hash12(floor(pm / max(16.0, fw * 1.3)) + 3.1);
  float level = (0.14 + 0.55 * coreL + 0.3 * k.wide + 0.16 * smoothstep(0.3, 0.9, tdens) + 0.12 * (kind > 1.5 && kind < 2.5 ? 1.0 : 0.0)) * (1.0 - 0.8 * isGreen);
  lights = tcov * level * mix(0.35 + 1.1 * lamp * lamp, 1.6 * k.street + 2.2 * k.wide + 0.3 * k.b * coreL + 0.08, det);
}

void main() {
  vec2 p = vW;
  float fw0 = max(length(fwidth(p * 1000.0)), 0.02);
  if (uPix.x > 0.0) p = (floor(p * 1000.0 / uPix.x) + 0.5) * uPix.x / 1000.0;
  float fw = max(fw0, uPix.x);
  vec2 pm = p * 1000.0;
  vec2 uv = (p - uRect.xy) / (uRect.zw - uRect.xy);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(uBg, uPix.w); return; }
  vec4 F0 = texture(uF0, uv), F1 = texture(uF1, uv), F2 = texture(uF2, uv), F3 = texture(uF3, uv), L = texture(uL, uv);
  float h = F0.x, lakeD = F0.y, marsh = F0.z;
  float iceY = F1.x + 2000.0, sed = F1.y, tdens = F1.z, built = F1.w + 2000.0;
  float forest = F2.x, field = F2.y, coast = F2.z;
  float year = uTime.x, season = uTime.y;
  vec3 n = vec3(L.xy, sqrt(max(1.0 - dot(L.xy, L.xy), 0.0)));
  float sl = length(L.xy);
  float hb = textureLod(uF0, uv, 4.5).x;
  vec3 sun = uSun.xyz;

  vec4 z0 = texture(uNoise, pm / 32000.0), z1 = texture(uNoise, pm / 4000.0 + 0.37), z2 = texture(uNoise, pm / 520.0 + 0.71);
  vec4 z3 = texture(uNoise, pm / 760.0 + 0.13);

  // ---- the ground: rock and scree, alpine grass, meadow
  float geo = z0.r * 0.55 + z1.g * 0.45;
  float hollow = sat((hb - h) / 120.0);
  vec3 rv = mix(vec3(0.05, 0.054, 0.06), vec3(0.12, 0.124, 0.13), geo) * (0.85 + 0.3 * z2.r) + vec3(0.0, 0.004, 0.01) * z0.g;
  rv = mix(rv, vec3(0.13, 0.134, 0.14), 0.4 * hollow * (1.0 - smoothstep(0.5, 0.75, sl)));
  V = rv; I = rv.z * vec3(1.35, 1.75, 1.5); T = 30.0;
  float green = smoothstep(0.24, 0.36, season) * (1.0 - smoothstep(0.78, 0.9, season));
  float autumn = smoothstep(0.7, 0.78, season) * (1.0 - smoothstep(0.84, 0.9, season));
  float tree = 1880.0 + 260.0 * (z1.b - 0.5);
  float alp = (1.0 - smoothstep(2250.0, 2600.0, h + 320.0 * (z1.r - 0.5))) * (1.0 - smoothstep(0.5, 0.7, sl));
  vec3 gv = mix(vec3(0.06, 0.072, 0.068), vec3(0.04, 0.08, 0.055), green), gi = mix(vec3(0.2, 0.26, 0.2), vec3(0.34, 0.23, 0.11), green);
  lay(gv * (0.82 + 0.36 * z2.a), gi, 27.0, alp * (0.5 + 0.5 * smoothstep(tree + 450.0, tree, h)));
  float low = 1.0 - smoothstep(tree - 200.0, tree + 100.0, h);
  vec3 mv = mix(vec3(0.056, 0.07, 0.06), vec3(0.038, 0.084, 0.046), 0.45 + 0.55 * green);
  lay(mv * (0.86 + 0.28 * z1.r), mix(vec3(0.24, 0.24, 0.16), vec3(0.38, 0.22, 0.1), green), 26.0, low * (1.0 - smoothstep(0.62, 0.82, sl)));

  // fields
  float fa = smoothstep(0.35, 0.6, field + 0.25 * (z1.g - 0.5)) * (1.0 - smoothstep(0.25, 0.4, sl));
  float parcel = -1.0;
  if (fa > 0.01) parcel = fields(pm, fw, season, fa, z2);

  // forest: canopy tone in stands, conifers higher up
  float fo = smoothstep(0.42, 0.58, forest + 0.22 * (z1.a - 0.5));
  if (parcel >= 0.0) fo = mix(fo, step(0.5, forest + 0.55 * (parcel - 0.5)), fa);
  // clearings: meadows on valley floors
  fo *= 1.0 - smoothstep(0.35, 0.8, hollow) * (1.0 - smoothstep(0.15, 0.3, sl)) * step(300.0, h);
  fo *= (1.0 - smoothstep(tree - 60.0, tree + 60.0, h)) * (1.0 - smoothstep(0.66, 0.84, sl));
  if (fo > 0.0) {
    float con = smoothstep(600.0, 1200.0, h + 300.0 * (z1.r - 0.5));
    con = sat(con + 0.9 * (z1.g - 0.5));
    vec3 bl = mix(vec3(0.045, 0.052, 0.056), vec3(0.022, 0.05, 0.026), green); bl = mix(bl, vec3(0.028, 0.045, 0.07), autumn);
    vec3 bi = mix(vec3(0.15, 0.19, 0.15), vec3(0.36, 0.17, 0.066), green); bi = mix(bi, vec3(0.28, 0.19, 0.1), autumn);
    vec3 tv = mix(bl, vec3(0.015, 0.028, 0.018), con), ti = mix(bi, vec3(0.2, 0.09, 0.034), con);
    float crown = mix(0.45 + 1.1 * z3.a, 1.0, sat(fw / 12.0 - 0.3));
    float stand = 0.72 + 0.56 * z1.b * (0.6 + 0.4 * z2.a);
    lay(tv * crown * stand, ti * crown * stand, 22.0, fo);
  }

  // towns
  float lights = 0.0;
  float tcov = 0.0;
  if (tdens > 0.12 && coast > 0.05) town(p, pm, fw, tcov, tdens, sun, z1, z2, z3, lights);

  // roads
  float road = strip(F3.z, F3.w, fw) * step(F3.z, 999.0);
  lay(vec3(0.062, 0.066, 0.07), vec3(0.08, 0.1, 0.1), 44.0, road * 0.95);
  lights = max(lights, road * 0.1 * step(0.45, hash12(floor(pm / 90.0) + 1.7)) * smoothstep(0.5, 0.1, tdens) + road * 0.45 * tcov);
  lights += 0.045 * smoothstep(0.12, 0.6, tdens) * step(0.05, coast);

  // the shore: sand and dunes, marsh in the delta
  float sand = (1.0 - smoothstep(1.4, 3.0, h + 1.2 * (z2.r - 0.5))) * step(-0.3, h) * (1.0 - smoothstep(0.05, 0.3, marsh)) * smoothstep(0.9, 0.25, coast);
  lay(vec3(0.2, 0.25, 0.29) * (0.9 + 0.2 * z2.g), vec3(0.34, 0.42, 0.36), 42.0, sand);
  lay(mix(vec3(0.026, 0.052, 0.04), vec3(0.04, 0.066, 0.06), z1.b), vec3(0.27, 0.15, 0.07), 24.0, sat(marsh * 1.6) * step(-0.1, h));

  // snow by the season: it stays longest in hollows and never holds on cliffs
  float snowLine = 1850.0 + 1150.0 * cos(6.2832 * (season - 0.62));
  float snow = smoothstep(snowLine - 60.0, snowLine + 60.0, h + 260.0 * (z1.b - 0.5) + 120.0 * (z2.b - 0.5) + 220.0 * hollow) * (1.0 - smoothstep(0.58, 0.76, sl + 0.12 * (z2.a - 0.5)));
  lay(vec3(0.74, 0.745, 0.735), vec3(0.6, 0.09, 0.045), -3.0, snow * (1.0 - 0.55 * fo));

  // the glacier: the valley tongue drawn from the river's line (a convex skin, smooth margins), the
  // icefields high up from the year each place came out from under the ice
  vec4 k = texture(uSk0, uv), k1 = texture(uSk1, uv);
  float ice = smoothstep(-1.5, 1.5, iceY - year) * (1.0 - F0.w);
  float tongue = 0.0;
  vec3 ni = n;
  if (F0.w > 0.0 && k.x < uTime.w + 1.6) {
    float W = 0.64 * k1.y * (1.0 + 0.16 * (z1.r - 0.5)) * (1.0 - 0.3 * sat((year - 1850.0) / 250.0)) * sqrt(sat((uTime.z - k.x) / 1.1));
    tongue = sat((W - abs(k.y)) * 1000.0 / fw + 0.5) * step(k.x, uTime.z);
    float yy = k.y * k.y / max(W * W, 1e-4);
    float prof = sqrt(max(1.0 - yy * yy, 0.0));
    vec3 P = vec3(pm, textureLod(uF0, uv, 2.5).x + 70.0 * W * prof);
    ni = normalize(cross(dFdx(P), dFdy(P)));
    if (ni.z < 0.0) ni = -ni;
    ice = max(ice, tongue);
  }
  if (ice > 0.0) {
    float up = smoothstep(2500.0, 2850.0, h + 160.0 * (z1.g - 0.5));
    float steep = smoothstep(0.08, 0.25, length(ni.xy));
    float Wt = max(0.64 * k1.y * (1.0 - 0.3 * sat((year - 1850.0) / 250.0)), 0.05);
    float lat = abs(k.y) / Wt;
    // crevasses: across the flow where it steepens, slanting at the margins
    float crev = smoothstep(0.78, 0.97, sin((k.x + 0.5 * lat * lat * Wt * sign(k.y)) * 6.2832 / 0.06 + 4.0 * z2.g)) * sat(1.0 - fw / 26.0) * (1.0 - 0.7 * up) * (0.45 + 0.55 * max(steep, smoothstep(0.6, 0.9, lat))) * tongue;
    // ogives: bands arched down-glacier; flow lines along it
    float og = sin((k.x - 0.55 * k.y * k.y / Wt) * 6.2832 / 0.16) * smoothstep(1.5, 4.0, uTime.z - k.x);
    float flow = 0.92 + 0.08 * sin(k.y * 6.2832 / 0.045 + 3.0 * z1.b);
    float mor = (1.0 - smoothstep(0.012, 0.035, abs(k.y - 0.18 - 0.04 * sin(k.x * 1.3)))) * (1.0 - up) * tongue;
    float lateral = smoothstep(0.72, 0.97, lat + 0.12 * (z2.b - 0.5)) * (1.0 - up) * tongue;
    vec3 iv = mix(vec3(0.215, 0.205, 0.172) * mix(1.0, flow * (1.0 + 0.06 * og * (0.4 + z1.r)), tongue) * (0.9 + 0.2 * z1.b), vec3(0.74, 0.745, 0.74), up) * (1.0 - 0.72 * crev);
    iv = mix(iv, vec3(0.085, 0.09, 0.095), mor * 0.8);
    iv = mix(iv, vec3(0.078, 0.084, 0.09) * (0.85 + 0.3 * z2.r), lateral * 0.75);
    float dirt = (1.0 - smoothstep(0.0, 2.6, uTime.z - k.x + 0.4 * (z2.g - 0.5))) * 0.68 * (1.0 - up) * tongue;
    iv = mix(iv, vec3(0.1, 0.105, 0.11) * (0.85 + 0.3 * z2.g), dirt);
    lay(iv * (0.95 + 0.1 * z2.r), mix(vec3(0.2, 0.025, 0.02), vec3(0.62, 0.08, 0.04), up), -1.0, ice);
    n = normalize(mix(n, ni, tongue));
  }

  // water: rivers, the lake, the sea
  float river = strip(F3.x, F3.y, fw) * step(F3.x, 999.0) * (1.0 - ice) * (1.0 - tcov * step(F3.y, 8.0));
  float lake = sat(lakeD / max(fw * 0.02, 0.4) + 0.5) * (1.0 - ice) * step(-50.0, lakeD);
  float grad = max(sl / max(n.z, 0.2), 0.002);
  float hs = h + 0.2 * (z2.b - 0.5);
  float sea = sat(0.5 - hs / (grad * fw));
  float wet = max(max(river, lake), sea);
  float waterLit = 0.0;
  if (wet > 0.0) {
    float dep = max(-h, 0.0) + 0.5;
    vec3 kw = vec3(0.05, 0.09, 0.45);
    vec3 deep = vec3(0.03, 0.014, 0.004), bot = vec3(0.17, 0.215, 0.24);
    vec3 sv = deep + (bot - deep) * exp(-2.0 * kw * dep);
    sv = mix(sv, mix(vec3(0.055, 0.088, 0.1), vec3(0.05, 0.08, 0.082), z2.g) * (0.9 + 0.2 * z1.g), sat(sed * 0.95));
    // the lake: milky with rock flour where the glacier feeds it, clearer turquoise further on
    vec3 lv = mix(vec3(0.125, 0.14, 0.09), vec3(0.085, 0.104, 0.042), sat((k.x - uTime.z) / 3.5 + 0.25 * (z1.g - 0.5)));
    lv = mix(lv * 1.18, lv, sat(lakeD / 12.0));
    vec3 rvv = vec3(0.045, 0.044, 0.024);
    float isLake = lake * (1.0 - sea), isRiver = river * (1.0 - sea) * (1.0 - isLake);
    vec3 wv = (sv * sea + lv * isLake + rvv * isRiver) / max(sea + isLake + isRiver, 1e-3);
    wv *= 1.0 + 0.05 * (z3.b - 0.5) * sat(1.0 - fw / 20.0);
    float wt = mix(mix(18.0, 7.0, isLake), 15.0, isRiver);
    lay(wv, vec3(0.012, 0.004, 0.002) + 0.04 * sed * vec3(1.0, 0.2, 0.1), wt, wet);
    waterLit = wet;
  }

  // ---- light: the sun, the sky, the shade of hollows
  float lam = max(dot(n, sun), 0.0);
  float shd = mix(L.z, L.w, uSun.w);
  float ao = clamp(1.0 + (h - hb) / 500.0, 0.55, 1.15);
  float direct = mix(lam, sun.z, waterLit) * shd;
  vec2 cp = CT * (p - uCl.yz) / 26.0;
  vec4 c0 = texture(uCloud, cp);
  float cn = c0.x * 0.5 + c0.y * 0.35 + c0.z * 0.15;
  float cov = uCl.x;
  float cloud = sat((cn - (1.0 - cov)) / 0.14);
  vec2 sp = CT * (p + sun.xy / max(sun.z, 0.15) * uCl.w - uCl.yz) / 26.0;
  vec4 c1 = texture(uCloud, sp);
  float cs = sat(((c1.x * 0.5 + c1.y * 0.35 + c1.z * 0.15) - (1.0 - cov)) / 0.14);
  direct *= 1.0 - 0.75 * cs;
  float sky = 0.17 * (0.55 + 0.45 * n.z) * ao;
  float E = (direct + sky) / (sun.z + 0.17);
  vec2 dd = vec2(cos(uDay.z), sin(uDay.z));
  float day = uDay.w > 0.0 ? smoothstep(-uDay.w, uDay.w, dot(p - uDay.xy, dd)) : 1.0;
  vec3 tint = mix(vec3(1.0, 0.5, 0.26), vec3(1.0), smoothstep(0.0, 0.7, day));
  vec3 rgb0 = V.zyx;
  vec3 Vl = V * E * tint.zyx;
  vec3 Il = I * E;
  T += 11.0 * (lam * shd - 0.5) * (1.0 - waterLit) - 6.5 * max(h, 0.0) / 1000.0 + 9.0 * cos(6.2832 * (season - 0.58)) - 6.0;

  // the cloud itself, lit from the sun's side
  vec2 sp2 = CT * (p + sun.xy * 0.3 - uCl.yz) / 26.0;
  vec4 c2 = texture(uCloud, sp2);
  float cn2 = c2.x * 0.5 + c2.y * 0.35 + c2.z * 0.15;
  float shadeC = clamp(0.84 + 2.4 * (cn2 - cn) + 0.2 * cloud, 0.5, 1.1);
  float ca = cloud * (0.72 + 0.28 * c0.z);
  Vl = mix(Vl, vec3(0.8, 0.8, 0.81) * shadeC, ca); Il = mix(Il, vec3(0.74, 0.56, 0.4) * shadeC, ca); T = mix(T, -28.0, ca);
  // haze: a veil of scattered blue
  Vl = Vl * (1.0 - 0.06 * uLook.x) + uLook.x * vec3(0.03, 0.018, 0.009);
  Il += uLook.x * vec3(0.003, 0.0, 0.0);

  // ---- the ways to show it
  vec3 rgb = Vl.zyx;
  vec3 col = vec3(0.0);
  float wsum = 0.0;
  if (uMode[0] > 0.0) { col += uMode[0] * rgb * 2.4; wsum += uMode[0]; }
  if (uMode[1] > 0.0) { col += uMode[1] * vec3(Il.x * 1.05, Vl.z * 2.5, Vl.y * 2.05); wsum += uMode[1]; }
  if (uMode[2] > 0.0) { col += uMode[2] * vec3(Il.y * 1.2, Il.x * 1.02, Vl.z * 2.4); wsum += uMode[2]; }
  if (uMode[3] > 0.0) {
    float nd = (Il.x - Vl.z) / max(Il.x + Vl.z, 1e-3);
    vec3 r = ramp5(nd * 1.15 + 0.1, toLin(vec3(0.16, 0.12, 0.1)), toLin(vec3(0.6, 0.45, 0.3)), toLin(vec3(0.86, 0.82, 0.42)), toLin(vec3(0.36, 0.64, 0.25)), toLin(vec3(0.05, 0.32, 0.12)));
    r = mix(r, toLin(vec3(0.06, 0.11, 0.24)), smoothstep(-0.05, -0.25, nd));
    col += uMode[3] * r * (0.75 + 0.25 * E); wsum += uMode[3];
  }
  if (uMode[4] > 0.0) {
    vec3 r = ramp5((T + 8.0) / 58.0, toLin(vec3(0.04, 0.03, 0.12)), toLin(vec3(0.36, 0.06, 0.5)), toLin(vec3(0.85, 0.2, 0.3)), toLin(vec3(0.99, 0.62, 0.14)), toLin(vec3(1.0, 0.96, 0.75)));
    col += uMode[4] * r; wsum += uMode[4];
  }
  float lit = lights * (1.0 - ca * 0.85);
  vec3 lampC = mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.84, 0.62), smoothstep(0.5, 1.0, lit));
  // the dark side: faint moonlit ground, a little brighter in the blue hour behind the terminator
  float dusk = uDay.w > 0.0 ? smoothstep(-5.0 * uDay.w, -uDay.w, dot(p - uDay.xy, dd)) : 0.0;
  vec3 nightC = rgb0 * (0.06 + 0.1 * dusk) * vec3(0.5, 0.66, 1.2) + lampC * lit * 1.25;
  if (uMode[5] > 0.0) { col += uMode[5] * nightC; wsum += uMode[5]; }
  if (uMode[6] > 0.0) {
    int bi = int(uBand.x + 0.5);
    float v = bi == 0 ? Vl.x : bi == 1 ? Vl.y : bi == 2 ? Vl.z : bi == 3 ? Il.x : bi == 4 ? Il.y : Il.z;
    float g = bi < 3 ? 2.6 : bi == 3 ? 1.2 : 1.6;
    col += uMode[6] * vec3(v * g) * uBand.yzw; wsum += uMode[6];
  }
  if (uMode[7] > 0.0) { col += uMode[7] * vec3(dot(rgb, vec3(0.3, 0.45, 0.25)) * 2.6); wsum += uMode[7]; }
  col /= max(wsum, 1e-3);
  col = mix(nightC, col, day);

  col *= uLook.y * 1.15;
  float lu = dot(col, vec3(0.25, 0.6, 0.15));
  col = max(vec3(0.0), lu + (col - lu) * uLook.z);
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
  col = pow(col, vec3(1.0 / 2.2));
  // a fixed sensor grain, tied to the ground
  col *= 1.0 + uLook.w * (hash12(floor(pm / max(fw, 0.5))) - 0.5);

  // the scan writes the picture line by line, its bands a moment apart
  vec3 m = vec3(1.0); float glow = 0.0;
  if (uScan.w > 0.0) {
    float a = vScan.x, f = uScan.x, ds = uScan.y;
    float px = max(fwidth(a), 1e-5);
    m = vec3(sat((f - a) / px), sat((f - ds - a) / px), sat((f - 2.0 * ds - a) / px));
    glow = uScan.z * (exp(-abs(a - f) / (1.6 * px)) + 0.18 * exp(-max(f - a, 0.0) / (30.0 * px)) * step(a, f));
  }
  vec3 outc = mix(uBg, col, m) + glow * vec3(0.75, 0.92, 1.0);
  float alpha = uPix.w;
  // written over another picture: what the scan has not reached stays clear
  if (uScan.w > 1.5) { outc = col * m + glow * vec3(0.75, 0.92, 1.0); alpha = clamp(max(max(m.r, m.b), glow), 0.0, 1.0); }
  if (uMark.w > 0.0) {
    float dm = length(p - uMark.xy) / uMark.z;
    outc *= mix(1.0, 0.42, uMark.w * smoothstep(1.0, 1.2, dm));
  }
  o = vec4(outc, alpha);
}
`;

// ---------------------------------------------------------------- helpers

function gl2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl) throw new Error('satellite-briefing: WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('satellite-briefing: EXT_color_buffer_float is not available');
  if (!gl.getExtension('OES_texture_float_linear')) throw new Error('satellite-briefing: OES_texture_float_linear is not available');
  return gl;
}
function program(gl, vs, fs, name) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`satellite-briefing ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`satellite-briefing ${name}: ${gl.getProgramInfoLog(p)}`);
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
  return { p, U };
}
function texture(gl, w, h, fmt, { filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1, data = null } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const F = { rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] }[fmt];
  gl.texStorage2D(gl.TEXTURE_2D, levels, F[0], w, h);
  if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, F[1], F[2], data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

// The crop calendar: for six kinds of field, by month, how much is green, ripe, bare and in flower.
// 0 winter cereal, 1 maize, 2 rapeseed, 3 grass, 4 beet, 5 ploughed or fallow
const CROPS = [
  [[.35, 0, .65, 0], [.4, 0, .6, 0], [.6, 0, .4, 0], [.9, 0, .1, 0], [1, 0, 0, 0], [.65, .35, 0, 0], [0, 1, 0, 0], [0, .3, .7, 0], [0, 0, 1, 0], [.08, 0, .92, 0], [.22, 0, .78, 0], [.3, 0, .7, 0]],
  [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [.12, 0, .88, 0], [.55, 0, .45, 0], [1, 0, 0, 0], [1, 0, 0, 0], [.75, .25, 0, 0], [.2, .45, .35, 0], [0, .15, .85, 0], [0, 0, 1, 0]],
  [[.5, 0, .5, 0], [.55, 0, .45, 0], [.75, 0, .25, 0], [.5, 0, 0, .5], [.2, 0, 0, .8], [.7, .3, 0, 0], [.1, .7, .2, 0], [0, 0, 1, 0], [.3, 0, .7, 0], [.6, 0, .4, 0], [.6, 0, .4, 0], [.55, 0, .45, 0]],
  [[.6, .3, .1, 0], [.62, .28, .1, 0], [.8, .15, .05, 0], [.95, 0, .05, 0], [1, 0, 0, 0], [.6, .4, 0, 0], [.9, .1, 0, 0], [.75, .25, 0, 0], [.9, .1, 0, 0], [.85, .15, 0, 0], [.7, .3, 0, 0], [.62, .3, .08, 0]],
  [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [.2, 0, .8, 0], [.7, 0, .3, 0], [1, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0], [.8, 0, .2, 0], [.1, 0, .9, 0], [0, 0, 1, 0]],
  [[0, 0, 1, 0], [0, 0, 1, 0], [.05, 0, .95, 0], [.1, 0, .9, 0], [.2, 0, .8, 0], [.25, .1, .65, 0], [.2, .2, .6, 0], [.1, .2, .7, 0], [0, .1, .9, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
];

/** The ways to show the bands; a name or { name: weight, … } to turn one into another. */
const MODES = { true: 0, infrared: 1, swir: 2, ndvi: 3, thermal: 4, night: 5, band: 6, grey: 7 };
export function modes(m) {
  const w = new Float32Array(8);
  if (typeof m === 'string') w[MODES[m]] = 1; else for (const [k, v] of Object.entries(m || { true: 1 })) w[MODES[k]] += v;
  return w;
}
/** The six bands: name, centre wavelength (µm), tint for a plate of that band alone. */
export const BANDS = [
  { key: 'blue', um: 0.49, tint: '#7fa6ff' }, { key: 'green', um: 0.56, tint: '#7dffa1' }, { key: 'red', um: 0.665, tint: '#ff7d6e' },
  { key: 'nir', um: 0.84, tint: '#ffb7d8' }, { key: 'swir1', um: 1.61, tint: '#ffd27a' }, { key: 'swir2', um: 2.19, tint: '#ffe8b3' },
];

/** The sun the land's shadows are grown for: from the west-north-west, high (late spring) and low (winter). */
export const SUN = { az: 296, high: 33, low: 15 };

const DEFAULT_LOOK = {
  year: 2025, season: 0.42, mode: 'true', band: 0, tint: '#ffffff', sunAz: SUN.az, sunEl: SUN.high, lowSun: 0,
  clouds: 0.18, drift: [0, 0], cloudHeight: 1.6, haze: 0.4, exposure: 1, saturation: 1.12, grain: 0.035,
  scan: null, day: null, pixel: 0, mark: null, background: '#06090c',
};

// ---------------------------------------------------------------- the stage

/** The renderer for one scene; make it in `once()`. */
export function stage(canvas, { width: W, height: H } = {}) {
  canvas.width = W; canvas.height = H;
  const gl = gl2(canvas);
  const u = Math.min(W, H) / 100;
  const F = { wide: W / H > 1.2, tall: H / W > 1.2, square: Math.abs(W / H - 1) <= 0.2 };
  const P = {
    skel: program(gl, VS_FULL, FS_SKEL, 'skeleton'), fields: program(gl, VS_FULL, FS_FIELDS, 'fields'),
    light: program(gl, VS_FULL, FS_LIGHT, 'light'), tile: program(gl, VS_FULL, FS_TILE, 'tiles'), view: program(gl, VS_VIEW, FS_VIEW, 'picture'),
  };
  const unit = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unit);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quadBuf = gl.createBuffer();
  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, 4 * 8 * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  gl.bindVertexArray(null);
  const fbo = gl.createFramebuffer();

  const pass = (prog, targets, w, h, set) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    targets.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    for (let i = targets.length; i < 4; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, null, 0);
    gl.drawBuffers(targets.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
    set(prog.U);
    gl.bindVertexArray(fullVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const bind = (unitN, tex, loc) => { gl.activeTexture(gl.TEXTURE0 + unitN); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unitN); };

  // tiles shared by every land: detail noise and cloud
  const NT = 512, CT = 1024;
  const noiseTex = texture(gl, NT, NT, 'rgba8', { wrap: gl.REPEAT, levels: 10 });
  pass(P.tile, [noiseTex], NT, NT, U => { gl.uniform2f(U.uSize, NT, NT); gl.uniform1f(U.uCells, 16); gl.uniform1i(U.uKind, 0); });
  gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.generateMipmap(gl.TEXTURE_2D);
  const cloudTex = texture(gl, CT, CT, 'rgba8', { wrap: gl.REPEAT, levels: 11 });
  pass(P.tile, [cloudTex], CT, CT, U => { gl.uniform2f(U.uSize, CT, CT); gl.uniform1f(U.uCells, 6); gl.uniform1i(U.uKind, 1); });
  gl.bindTexture(gl.TEXTURE_2D, cloudTex); gl.generateMipmap(gl.TEXTURE_2D);
  const cropData = new Uint8Array(12 * 8 * 4);
  CROPS.forEach((k, r) => k.forEach((m, c) => m.forEach((v, j) => { cropData[(r * 12 + c) * 4 + j] = Math.round(v * 255); })));
  const cropTex = texture(gl, 12, 8, 'rgba8', { wrap: gl.REPEAT, data: cropData });

  const S = { W, H, u, F, gl };

  /**
   * Grows a land (land.js) on the card, once: `rect` [x0, y0, x1, y1] km of the part a scene
   * needs (default all of it; the land goes on past its edges), `size` texels along its longer
   * side. A smaller rect gives a sharper picture for the same cost.
   */
  S.earth = (land, { rect = land.rect, size = 2048 } = {}) => {
    const aspect = (rect[3] - rect[1]) / (rect[2] - rect[0]);
    const N = aspect > 1 ? [Math.round(size / aspect), size] : [size, Math.round(size * aspect)];
    const SK = [Math.min(512, N[0] >> 2), Math.min(512, N[1] >> 2)];
    // the lines into a data texture
    const PW = 1024;
    const poly = new Float32Array(PW * 4 * 4);
    land.main.forEach((r, i) => {
      poly.set([r[0], r[1], r[7], r[8]], i * 4);
      poly.set([r[2], r[3], r[4], r[5]], (PW + i) * 4);
    });
    let nw = 0;
    land.lines.forEach(l => l.forEach((r, k) => { poly.set([r[0], r[1], r[2], k === 0 ? 1 : 0], (2 * PW + nw) * 4); nw++; }));
    let nr = 0;
    land.roads.forEach(l => l.forEach((r, k) => { poly.set([r[0], r[1], r[2], k === 0 ? 1 : 0], (3 * PW + nr) * 4); nr++; }));
    const polyTex = texture(gl, PW, 4, 'rgba32f', { filter: gl.NEAREST, data: poly });
    const sk = [0, 1, 2, 3].map(() => texture(gl, SK[0], SK[1], 'rgba32f'));
    pass(P.skel, sk, SK[0], SK[1], U => {
      bind(0, polyTex, U.uPoly);
      gl.uniform4i(U.uN, land.main.length, 0, nw, nr);
      gl.uniform4f(U.uRect, ...rect); gl.uniform2f(U.uSize, SK[0], SK[1]);
    });
    const f = [0, 1, 2, 3].map(i => texture(gl, N[0], N[1], i === 0 ? 'rgba32f' : 'rgba16f', { levels: i === 0 ? 7 : 1 }));
    pass(P.fields, f, N[0], N[1], U => {
      sk.forEach((t, i) => bind(i, t, U[`uSk${i}`]));
      gl.uniform4f(U.uRect, ...rect); gl.uniform2f(U.uSize, N[0], N[1]);
      gl.uniform4f(U.uLake, land.lake.level, land.lake.depth, land.lake.s0, land.lake.s1);
      const sn = new Float32Array(16); land.snout.slice(0, 8).forEach((r, i) => sn.set(r, i * 2));
      gl.uniform2fv(U.uSnout, sn);
      const ta = new Float32Array(32), tb = new Float32Array(32);
      land.towns.slice(0, 8).forEach((t, i) => { ta.set([t[0], t[1], t[2], t[3]], i * 4); tb.set([t[4], t[5], 0, 0], i * 4); });
      gl.uniform4fv(U.uTown, ta); gl.uniform4fv(U.uTownB, tb); gl.uniform1i(U.uTownN, Math.min(8, land.towns.length));
      gl.uniform2f(U.uApex, ...land.at.apex);
    });
    gl.bindTexture(gl.TEXTURE_2D, f[0]); gl.generateMipmap(gl.TEXTURE_2D);
    const light = texture(gl, N[0], N[1], 'rgba16f');
    const texel = (rect[2] - rect[0]) * 1000 / N[0];
    const sunDir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a), Math.cos(a), Math.tan(e)]; };
    pass(P.light, [light], N[0], N[1], U => {
      bind(0, f[0], U.uF0);
      gl.uniform2f(U.uSize, N[0], N[1]); gl.uniform1f(U.uTexel, texel);
      gl.uniform4f(U.uSunA, ...sunDir(SUN.az, SUN.high), 0); gl.uniform4f(U.uSunB, ...sunDir(SUN.az, SUN.low), 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.finish();
    return { land, rect, N, f, light, sk, texel };
  };

  /**
   * The camera: `at` [x, y] km in the middle of `rect` (px, default the whole frame), `km`
   * across its width, `turn` (rad) the picture's turn (north up at 0).
   */
  S.view = ({ at = [0, 0], km = 30, turn = 0, rect = [0, 0, W, H] } = {}) => {
    const [rx, ry, rw, rh] = rect;
    const px = rw / km;               // px per km
    return { at, km, turn, rect, px, cx: rx + rw / 2, cy: ry + rh / 2 };
  };
  /** Where a ground point (km) lands on the screen. */
  S.project = (v, [x, y]) => {
    const c = Math.cos(v.turn), s = Math.sin(v.turn);
    const dx = (x - v.at[0]) * v.px, dy = -(y - v.at[1]) * v.px;
    return [v.cx + c * dx - s * dy, v.cy + s * dx + c * dy];
  };
  /** The ground point (km) under a screen point. */
  S.unproject = (v, [X, Y]) => {
    const c = Math.cos(v.turn), s = Math.sin(v.turn);
    const dx = X - v.cx, dy = Y - v.cy;
    const ux = c * dx + s * dy, uy = -s * dx + c * dy;
    return [v.at[0] + ux / v.px, v.at[1] - uy / v.px];
  };

  const setLook = (U, E, lk) => {
    const L = { ...DEFAULT_LOOK, ...lk };
    gl.uniform4f(U.uRect, ...E.rect);
    gl.uniform4f(U.uTime, L.year, ((L.season % 1) + 1) % 1, E.land.snoutAt(L.year), E.land.lake.s1);
    const a = L.sunAz * Math.PI / 180, e = L.sunEl * Math.PI / 180;
    gl.uniform4f(U.uSun, Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e), L.lowSun);
    gl.uniform4f(U.uCl, L.clouds, L.drift[0], L.drift[1], L.cloudHeight);
    gl.uniform4f(U.uLook, L.haze, L.exposure, L.saturation, L.grain);
    gl.uniform1fv(U.uMode, modes(L.mode));
    const tint = lin(L.tint);
    gl.uniform4f(U.uBand, L.band, ...tint);
    const sc = L.scan;
    gl.uniform4f(U.uScan, sc ? sc.front : 0, sc ? sc.spread ?? 0.012 : 0, sc ? sc.glow ?? 0.7 : 0, sc ? (sc.over ? 2 : 1) : 0);
    const d = L.day;
    gl.uniform4f(U.uDay, d ? d.at[0] : 0, d ? d.at[1] : 0, d ? d.dir : 0, d ? d.width : 0);
    const ta = new Float32Array(32);
    E.land.towns.slice(0, 8).forEach((t, i) => ta.set([t[0], t[1], t[2], t[3]], i * 4));
    gl.uniform4fv(U.uTown, ta); gl.uniform1i(U.uTownN, Math.min(8, E.land.towns.length));
    gl.uniform4f(U.uPix, L.pixel, 0, 0, 1);
    gl.uniform3f(U.uBg, ...lin(L.background).map(c => Math.pow(c, 1 / 2.2)));
    const m = L.mark;
    gl.uniform4f(U.uMark, m ? m.at[0] : 0, m ? m.at[1] : 0, m ? m.r : 1, m ? m.amount ?? 1 : 0);
  };

  /** Draws quads of ground: each { corners: 4 × [clipX, clipY, clipZ, w], world: 4 × [x, y, along, across] }. */
  const drawQuad = (Q) => {
    const d = new Float32Array(32);
    for (let i = 0; i < 4; i++) { d.set(Q.corners[i], i * 8); d.set(Q.world[i], i * 8 + 4); }
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  /** The quad of a flat view: its four screen corners (or those of `rect`) with the ground under them. */
  S.quadOf = (v, rect = v.rect) => {
    const [rx, ry, rw, rh] = rect;
    const pts = [[rx, ry + rh], [rx + rw, ry + rh], [rx, ry], [rx + rw, ry]];
    const scan = [[1, 0], [1, 1], [0, 0], [0, 1]];
    return {
      corners: pts.map(([x, y]) => [x / W * 2 - 1, 1 - y / H * 2, 0, 1]),
      world: pts.map((q, i) => [...S.unproject(v, q), ...scan[i]]),
    };
  };

  /** The ground rect [x0, y0, x1, y1] (km) under screen points `pts` of view `v`, with `pad` km round it. */
  S.groundOf = (v, pts, pad = 1) => {
    const g = pts.map(q => S.unproject(v, q));
    const xs = g.map(q => q[0]), ys = g.map(q => q[1]);
    return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
  };

  /**
   * A plate in space: the ground of view `v` (its rect) laid on a quad whose corners are given in
   * clip space by `mvp` from model points: `corner(i)` gives [x, y, z] for the corners in the
   * order bottom-left, bottom-right, top-left, top-right of the view's rect.
   */
  S.plateOf = (v, mvp, corner) => {
    const Q = S.quadOf(v);
    Q.corners = [0, 1, 2, 3].map(i => {
      const [x, y, z] = corner(i);
      return [0, 1, 2, 3].map(r => mvp[r] * x + mvp[r + 4] * y + mvp[r + 8] * z + mvp[r + 12]);
    });
    return Q;
  };

  /** A strip of ground from screen point a to b, `width` px across; the scan runs from a to b. */
  S.stripOf = (v, a, b, width) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * width / 2, ny = dx / L * width / 2;
    const pts = [[a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
    const scan = [[0, 0], [0, 1], [1, 0], [1, 1]];
    return {
      corners: pts.map(([x, y]) => [x / W * 2 - 1, 1 - y / H * 2, 0, 1]),
      world: pts.map((q, i) => [...S.unproject(v, q), ...scan[i]]),
      pts,
    };
  };

  /**
   * Draws the picture: `look` as DEFAULT_LOOK, `quads` (default the view's rectangle) each
   * with its own look on top: { corners, world, look }.
   */
  S.render = (v, { earth: E, look = {}, quads = null, clear = true } = {}) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    if (clear) {
      const bg = lin(look.background || DEFAULT_LOOK.background).map(c => Math.pow(c, 1 / 2.2));
      gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const U = P.view.U;
    gl.useProgram(P.view.p);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    E.f.forEach((t, i) => bind(i, t, U[`uF${i}`]));
    bind(4, E.light, U.uL); bind(5, E.sk[0], U.uSk0); bind(6, noiseTex, U.uNoise); bind(7, cloudTex, U.uCloud); bind(8, cropTex, U.uCrop); bind(9, E.sk[1], U.uSk1);
    for (const Q of quads || [S.quadOf(v)]) {
      setLook(U, E, { ...look, ...(Q.look || {}) });
      drawQuad(Q);
    }
  };

  S.box = (x, y, w, h) => {
    const x0 = clamp(x, 0, W), y0 = clamp(y, 0, H), x1 = clamp(x + w, 0, W), y1 = clamp(y + h, 0, H);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.max(1, Math.round(x1 - x0)), h: Math.max(1, Math.round(y1 - y0)) };
  };
  return S;
}
