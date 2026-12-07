// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The pictures under the captions, made in code: symbolic close-ups of the kind a news short
// cuts under its words, each a fragment shader with a slow camera and a real lens. Water with
// the sun on it, cracked dry earth in raking light, city lights at night out of focus, a field
// against a low sun, a printed report under a desk lamp with a marker going over one line, a
// time-lapse sky, and a map of an invented valley. Three passes: the shot at a reduced size
// (colour plus a signed circle of confusion), depth of field and tone, then the full-size
// finish (vignette, a touch of lens fringing, grain). Every picture is a pure function of time.

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uSeed; uniform vec4 uP, uQ;
out vec4 o;
const float PI = 3.14159265;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + 1.), u.x), u.y); }
float fbm(vec2 p, int n) { float s = 0., a = .5; for (int i = 0; i < 8; i++) { if (i >= n) break; s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
// signed blur in pass-A pixels: 0 at the focus distance, + behind it, - in front
float coc(float d, float focus, float far) { return clamp(far * (1. - focus / d), -14., 14.); }
vec4 enc(vec3 c, float k) { c = max(c, 0.); return vec4(c / (1. + c), clamp(k / 32. + .5, 0., 1.)); }
mat3 look(vec3 f) { vec3 r = normalize(cross(f, vec3(0, 1, 0))); return mat3(r, cross(r, f), f); }
vec3 dirOf(vec2 q, float fov, mat3 B) { return normalize(B * vec3(q, .5 / tan(fov * .5))); }
vec2 Q() { return (gl_FragCoord.xy - .5 * uRes) / uRes.y; }
`;

// ---------------------------------------------------------------- water: a lake in the late sun
const WATER = `
vec3 SUN;
vec3 sky(vec3 r) {
  float e = clamp(r.y, 0., 1.);
  vec3 c = mix(vec3(1.0, .70, .44), vec3(.16, .33, .68), pow(e, .42));
  c = mix(c, vec3(1.0, .80, .60), exp(-e * 24.) * .5);
  float s = max(dot(r, SUN), 0.);
  c += vec3(1., .6, .3) * (pow(s, 6.) * .3 + pow(s, 80.) * 1.2);
  c += vec3(1., .9, .72) * smoothstep(.99992, .99997, s) * 70.;
  return c;
}
float ridge(float az) { return .01 + .024 * fbm(vec2(az * 3.5 + 3., 1.), 3) + .004 * vn(vec2(az * 160., 2.)) + .002 * vn(vec2(az * 600., 3.)); }
vec3 shore(vec3 r, float top) {
  float k = clamp(asin(clamp(r.y, -1., 1.)) / max(top, 1e-3), 0., 1.);
  return mix(mix(vec3(.03, .035, .03), vec3(.09, .08, .06), k), sky(vec3(r.x, 0., r.z)) * .8, .32);
}
float wav(vec2 p, float t, float fp) {
  float h = 0.;
  for (int i = 0; i < 7; i++) {
    float fi = float(i), a = fi * 2.39 + .4, k = .55 * pow(1.62, fi), w = sqrt(9.81 * k), lam = 6.2832 / k;
    h += .05 / pow(1.7, fi) * (1. - smoothstep(lam * .1, lam * .45, fp)) * sin(dot(vec2(cos(a), sin(a)), p) * k - w * t + fi * 1.3);
  }
  return h + .011 * (fbm(p * 2.4 + vec2(t * .22, t * .09), 4) - .5) * (1. - smoothstep(.03, .16, fp));
}
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x;
  SUN = normalize(vec3(.3, .055, 1.));
  float fov = mix(.66, 1.02, smoothstep(1.5, .6, asp)), f = .5 / tan(fov * .5), hy = mix(.25, .33, smoothstep(1.5, .6, asp));
  vec3 ro = vec3(.4 * sin(t * .05), 1.2 + .025 * sin(t * .8), t * .45);
  float yaw = .27 + .005 * t, pit = -atan(hy / f) + .004 * sin(t * .6);
  vec3 d = dirOf(q, fov, look(vec3(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit))));
  vec3 col; float dist;
  float top = ridge(atan(d.x, d.z)), eH = -ro.y / 900.;
  if (d.y > eH) {
    if (asin(d.y) < top) { col = shore(d, top); dist = 900.; } else { col = sky(d); dist = 1e4; }
  } else {
    float tt = -ro.y / d.y; vec3 p = ro + d * tt; dist = tt;
    float fp = tt * (fov / uRes.y) / max(-d.y, .02), e = max(fp * .5, .01), h0 = wav(p.xz, t, fp);
    vec3 n = normalize(vec3(h0 - wav(p.xz + vec2(e, 0), t, fp), e, h0 - wav(p.xz + vec2(0, e), t, fp)));
    vec3 r = reflect(d, n); r.y = abs(r.y);
    float rt = ridge(atan(r.x, r.z));
    vec3 refl = asin(r.y) < rt ? shore(r, rt) : sky(r);
    float F = .02 + .98 * pow(1. - clamp(dot(n, -d), 0., 1.), 5.);
    vec3 body = vec3(.004, .018, .032) + vec3(.01, .045, .05) * max(dot(n, SUN), 0.);
    col = mix(body, refl, F);
    float s = max(dot(r, SUN), 0.);
    col += vec3(1., .78, .45) * (pow(s, 2600.) * 600. + pow(s, 50.) * .5) * F;
  }
  o = enc(col, coc(dist, 7., 8.));
}`;

// ---------------------------------------------------------------- earth: dry mud, cracked into plates
const EARTH = `
vec3 SUN;
vec4 vor(vec2 x) {
  vec2 n = floor(x), f = fract(x), mr = vec2(0.); float d1 = 8., d2 = 8., id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), r = g + h22(n + g) * .94 + .03 - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h12(n + g + 17.); mr = r; } else if (d < d2) d2 = d;
  }
  return vec4(sqrt(d2) - sqrt(d1), id, mr);
}
float hgt(vec2 p, float fp, out float crack, out float id) {
  vec2 wp = p * 8.; wp += .38 * vec2(fbm(wp * .8, 3), fbm(wp * .8 + 5.2, 3)) - .19;
  vec4 a = vor(wp); float e = a.x / 16.;
  float w = (.0013 + .0026 * h12(vec2(a.y * 57.1, 1.))) * (.45 + 1.1 * vn(p * 55.)), aa = max(fp, .0003);
  crack = 1. - smoothstep(w - aa, w + aa, e);
  vec4 b = vor(p * 24. + 4. + .2 * vec2(vn(p * 40.), vn(p * 40. + 3.)));
  float e2 = b.x / 48., w2 = .00045 * step(.7, h12(vec2(b.y * 13., 2.))) * smoothstep(.35, .65, vn(p * 25.));
  crack = max(crack, (1. - smoothstep(w2 - aa, w2 + aa, e2)) * (1. - smoothstep(.0004, .002, fp)) * .9);
  id = a.y;
  vec2 tilt = (h22(vec2(a.y * 31., 7.)) - .5) * .006;
  float plate = dot(tilt, a.zw) + .0022 * exp(-e / .006) - .0015 * exp(-dot(a.zw, a.zw) * 6.);
  return (plate + .0005 * fbm(p * 260., 3) * (1. - smoothstep(.0003, .002, fp))) * (1. - crack) - .012 * crack;
}
vec3 sky(vec3 r) {
  float e = clamp(r.y, 0., 1.), s = max(dot(r, SUN), 0.);
  vec3 c = mix(vec3(1.0, .84, .66), vec3(.5, .6, .76), pow(e, .6));
  return c + vec3(1., .74, .45) * (pow(s, 6.) * .5 + pow(s, 60.) * .9);
}
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x;
  SUN = normalize(vec3(-.9, .19, .38));
  float fov = mix(.7, 1.0, smoothstep(1.5, .6, asp)), f = .5 / tan(fov * .5), hy = mix(.36, .45, smoothstep(1.5, .6, asp));
  vec3 ro = vec3(t * .018, .3 + .004 * sin(t * .5), t * .006);
  float pit = -atan(hy / f), yaw = .08;
  vec3 d = dirOf(q, fov, look(vec3(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit))));
  vec3 col; float dist;
  if (d.y > -.004) { col = sky(d); dist = 1e4; }
  else {
    float tt = -ro.y / d.y; vec3 p = ro + d * tt; dist = tt;
    float fp = tt * (fov / uRes.y) / max(-d.y, .02), e = max(fp * .7, .0005), cr, id, c1, i1;
    float h0 = hgt(p.xz, fp, cr, id);
    vec3 n = normalize(vec3(h0 - hgt(p.xz + vec2(e, 0), fp, c1, i1), e, h0 - hgt(p.xz + vec2(0, e), fp, c1, i1)));
    float hs = hgt(p.xz + normalize(SUN.xz) * .006, fp, c1, i1);
    float sh = clamp(1. - (hs - h0 - .006 * SUN.y / length(SUN.xz)) * 220., .2, 1.);
    vec3 alb = mix(vec3(.56, .45, .34), vec3(.72, .63, .51), id) * (.86 + .26 * fbm(p.xz * 16., 3));
    alb = mix(alb, vec3(.36, .28, .21), smoothstep(.55, .8, fbm(p.xz * 2.1 + 9., 3)) * .4);
    alb *= 1. - .35 * smoothstep(.7, .9, vn(p.xz * 140.)) * (1. - smoothstep(.0003, .001, fp));
    float dif = max(dot(n, SUN), 0.) * sh;
    col = alb * (vec3(1.35, 1.0, .72) * dif * 2.0 + vec3(.30, .36, .48) * (.4 + .6 * n.y) * .5);
    col *= mix(1., .06, cr);
    col = mix(col, sky(vec3(d.x, 0., d.z)) * .88, 1. - exp(-tt * .075));
  }
  o = enc(col, coc(dist, .52, 10.));
}`;

// ---------------------------------------------------------------- lights: a city at night, out of focus
const LIGHTS = `
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x, px = 1. / uRes.y;
  vec3 col = mix(vec3(.0015, .002, .006), vec3(.008, .011, .026), smoothstep(-.5, .5, q.y));
  col += vec3(.07, .03, .012) * exp(-pow((q.y + .1) * 2.4, 2.)) * .3;
  float span = asp + .4;
  for (int i = 0; i < 110; i++) {
    float fi = float(i); vec3 r3 = h32(vec2(fi * 7.13 + uSeed, 3.1));
    bool band = h12(vec2(fi, 21.)) < .55;
    float z = band ? r3.z * .45 : r3.z, rad = mix(.008, .075, pow(z, 2.));
    float x = (r3.x - .5) * span - t * mix(.004, .028, z); x = mod(x + span * .5, span) - span * .5;
    vec2 c = vec2(x, band ? -.06 + (r3.y - .5) * .16 : (r3.y - .5) * 1.05);
    vec2 dv = q - c; float dl = length(dv);
    if (dl > rad * 1.2) continue;
    float a = atan(dv.y, dv.x) + fi, poly = cos(PI / 7.) / cos(mod(a, 2. * PI / 7.) - PI / 7.);
    float rr = rad * mix(1., poly, .16), edge = 1.3 * px;
    float disc = smoothstep(rr, rr - edge, dl);
    disc *= mix(1., smoothstep(rr * 1.12, rr * 1.12 - edge, length(dv + c * .26)), smoothstep(.32, .6, length(c)));
    float rim = smoothstep(rr * .72, rr * .98, dl) * disc;
    float hc = h12(vec2(fi, 9.));
    vec3 lc = hc < .42 ? vec3(1., .34, .04) : hc < .66 ? vec3(1., .74, .46) : hc < .8 ? vec3(1., .04, .03) : hc < .91 ? vec3(.06, .45, 1.) : vec3(.12, .9, .4);
    float I = pow(.02 / rad, .7) * (.4 + .6 * h12(vec2(fi, 4.))) * .5;
    col += lc * I * (disc * (.86 + .14 * vn(dv / rr * 4. + fi)) + rim * .7);
  }
  o = enc(col, 0.);
}`;

// ---------------------------------------------------------------- field: grain against a low sun
const FIELD = `
vec3 SUN;
vec3 sky(vec3 r) {
  float e = clamp(r.y, 0., 1.), s = max(dot(r, SUN), 0.);
  vec3 c = mix(vec3(1.15, .62, .28), vec3(.22, .30, .55), pow(e, .5));
  c += vec3(1.4, .7, .25) * (pow(s, 5.) * .45 + pow(s, 60.) * 1.3);
  return c + vec3(1.4, 1.1, .75) * smoothstep(.99985, .99993, s) * 60.;
}
float trees(float az) { return .006 + .012 * fbm(vec2(az * 9. + 1., 4.), 4) + .006 * smoothstep(.55, .8, vn(vec2(az * 30., 1.))); }
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x;
  SUN = normalize(vec3(.16, .045, 1.));
  float fov = mix(.66, 1.0, smoothstep(1.5, .6, asp)), f = .5 / tan(fov * .5), hy = mix(.2, .3, smoothstep(1.5, .6, asp));
  vec3 ro = vec3(.18, 1.55 + .02 * sin(t * .7), t * .7);
  float pit = -atan(hy / f), yaw = .04;
  vec3 d = dirOf(q, fov, look(vec3(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit))));
  vec3 col; float dist;
  float tr = trees(atan(d.x, d.z));
  if (d.y > -.0015) {
    float e = asin(d.y);
    col = sky(d); dist = 1e4;
    if (e < tr) { col = mix(vec3(.10, .055, .03), sky(vec3(d.x, 0., d.z)) * .7, .5 * (1. - e / tr) + .15); dist = 1500.; }
  } else {
    float tt = -ro.y / d.y; vec3 p = ro + d * tt; dist = tt;
    float fp = tt * (fov / uRes.y) / max(abs(d.x) + .02, .02), fz = tt * (fov / uRes.y) / max(-d.y, .01);
    float rx = p.x / .75, fr = fract(rx) - .5, id = floor(rx);
    float sharp = 1. - smoothstep(.12, .45, fp / .75);
    float dh = -.5 * PI / .75 * sin(fr * 2. * PI) * sharp;
    vec3 n = normalize(vec3(-dh * .5, 1., 0.));
    float tuft = vn(vec2(id * 7.3, p.z * 3.1)) * .6 + vn(vec2(id * 3.1 + fr * 9., p.z * 11.)) * .4 * (1. - smoothstep(.02, .1, fz));
    float plant = mix(.45, smoothstep(.3, .12, abs(fr)) * (.55 + .6 * tuft), sharp);
    vec3 soil = vec3(.34, .23, .15) * (.85 + .3 * vn(p.xz * 6.)), crop = mix(vec3(.62, .50, .20), vec3(.42, .44, .16), vn(vec2(id, p.z * .3)));
    vec3 alb = mix(soil, crop, clamp(plant, 0., 1.));
    float dif = max(dot(n, SUN), 0.), sh = mix(1., smoothstep(-.3, .2, fr * sign(SUN.x) + .1), sharp * .6);
    float back = pow(max(dot(normalize(vec3(d.x, 0., d.z)), SUN), 0.), 8.) * plant;
    col = alb * (vec3(1.5, 1.0, .6) * dif * sh * 2.2 + vec3(.3, .32, .42) * .35) + vec3(1.3, .75, .3) * back * .5;
    col = mix(col, sky(vec3(d.x, 0., d.z)) * .9, 1. - exp(-tt * .0045));
  }
  o = enc(col, coc(dist, 14., 7.));
}`;

// ---------------------------------------------------------------- paper: a printed report on a desk
const PAPER = `
uniform sampler2D uTex;
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x;
  float fov = mix(.62, .9, smoothstep(1.5, .6, asp));
  vec3 ro = vec3(-.07 + t * .0045, .08, -.09);
  float pit = -.58, yaw = .2;
  vec3 d = dirOf(q, fov, look(vec3(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit))));
  float tt = -ro.y / min(d.y, -1e-3); vec3 p = ro + d * tt;
  float an = .16; vec2 pp = mat2(cos(an), sin(an), -sin(an), cos(an)) * (p.xz - vec2(.0, .03));
  vec2 uv = vec2(pp.x / .21 + .5, .5 - pp.y / .297);
  bool on = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.;
  vec3 alb;
  if (on) {
    alb = texture(uTex, uv).rgb;
    // the marker over one line: x0, y0, x1, y1 in uQ, progress in uP.y
    float mx = mix(uQ.x, uQ.z, uP.y), wob = .0012 * sin(uv.x * 90.);
    float m = step(uQ.x, uv.x) * smoothstep(mx + .002, mx - .002, uv.x) * smoothstep(uQ.y - .001, uQ.y + .002, uv.y + wob) * smoothstep(uQ.w + .001, uQ.w - .002, uv.y + wob);
    alb *= mix(vec3(1.), vec3(.84, 1., .26), m * .92);
    alb *= .955 + .07 * fbm(uv * vec2(700., 990.), 2);
    float sh = smoothstep(-.004, .02, uv.x) * smoothstep(1.004, .98, uv.x);
    alb *= .85 + .15 * sh;
  } else {
    float g = fbm(vec2(p.x * 30., p.z * 300.), 3);
    alb = vec3(.13, .10, .08) * (.75 + .5 * g);
    vec2 e = max(-uv, uv - 1.); float edge = max(e.x, e.y) * .2;
    alb *= .55 + .45 * smoothstep(0., .012, edge);
  }
  vec3 L = vec3(-.12, .22, .26) - p; float dl = length(L); L /= dl;
  float lamp = max(L.y, 0.) / (1. + dl * dl * 40.);
  vec3 col = alb * (vec3(1., .85, .64) * lamp * 3.4 + vec3(.2, .25, .34) * .07);
  o = enc(col, coc(tt, .155, 11.));
}`;

// ---------------------------------------------------------------- sky: a time-lapse of fair-weather clouds
const SKY = `
uniform highp sampler3D uNoise;
vec3 SUN;
float den(vec3 p, float t) {
  vec3 w = p * .00024 + vec3(t * .024, 0., t * .01);
  float n = texture(uNoise, w).r * .6 + texture(uNoise, w * 2.7 + .31).r * .27 + texture(uNoise, w * 7.3 + .73).r * .13;
  float slab = smoothstep(1100., 1350., p.y) * smoothstep(2900., 1800., p.y);
  return clamp((n - .53 + uP.y * .08) * 5.5 * slab - (1. - slab) * .2, 0., 1.);
}
void main() {
  vec2 q = Q(); float asp = uRes.x / uRes.y, t = uT + uP.x;
  SUN = normalize(vec3(.35, .55, 1.));
  float fov = mix(.75, 1.05, smoothstep(1.5, .6, asp)), pit = mix(.5, .66, smoothstep(1.5, .6, asp)), yaw = .12 + .004 * t;
  vec3 d = dirOf(q, fov, look(vec3(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit))));
  float s = max(dot(d, SUN), 0.);
  vec3 sk = mix(vec3(.52, .66, .86), vec3(.06, .18, .5), pow(max(d.y, 0.), .5));
  sk += vec3(1., .9, .72) * (pow(s, 8.) * .25 + pow(s, 300.) * 1.6) + vec3(1., .96, .86) * smoothstep(.99985, .99995, s) * 40.;
  vec3 col = sk;
  if (d.y > .05) {
    float t0 = 1100. / d.y, t1 = min(2900. / d.y, 16000.), stp = (t1 - t0) / 22., T = 1.;
    vec3 acc = vec3(0.); float jit = .5 + .35 * (h12(gl_FragCoord.xy + uSeed) - .5);
    for (int i = 0; i < 22; i++) {
      vec3 p = d * (t0 + stp * (float(i) + jit));
      float dn = den(p, t);
      if (dn > .004) {
        float lt = exp(-den(p + SUN * 200., t) * 3.) * (.6 + .4 * smoothstep(1100., 2400., p.y));
        vec3 c = mix(vec3(.34, .39, .5), vec3(1.35, 1.27, 1.12), lt) + vec3(1., .86, .66) * pow(s, 6.) * lt * 1.4;
        float a = 1. - exp(-dn * stp * .006);
        acc += T * a * c; T *= 1. - a;
        if (T < .02) break;
      }
    }
    col = mix(acc + T * sk, sk, 1. - exp(-t0 * .00006));
  }
  o = enc(col, 0.);
}`;

// ---------------------------------------------------------------- map: an invented valley with its reservoir
// Map units are kilometres; MAP below holds the places the blocks put labels on.
export const MAP = { lake: [-.62, .16], dam: [.87, -.68], town: [1.9, -1.75], level: .31 };
const MAPFS = `
float valley(vec2 p) { return dot(p, normalize(vec2(.62, 1.))) + .45 * sin(p.y * .7 + 1.) - .15 * p.x; }
float terr(vec2 p) {
  float h = 360. + 300. * fbm(p * .3 + 3., 5), v = valley(p);
  return h - 210. * exp(-v * v / 1.9) - 40. * exp(-dot(p - vec2(-.35, .55), p - vec2(-.35, .55)) / 2.);
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
void main() {
  vec2 q = Q(); vec2 p = uQ.xy + q * uQ.z;
  float h = terr(p), px = uQ.z / uRes.y;
  vec2 g = vec2(terr(p + vec2(.01, 0.)) - h, terr(p + vec2(0., .01)) - h) / .01;
  float shade = clamp(.5 + dot(normalize(vec3(-g * .002, 1.)), normalize(vec3(-.6, .5, .6))) * .5, 0., 1.);
  vec3 col = mix(vec3(.060, .072, .090), vec3(.088, .100, .120), shade);
  col = mix(col, vec3(.07, .095, .08), smoothstep(.55, .62, fbm(p * 1.4 + 2., 4)) * smoothstep(420., 480., h) * .8);
  float ch = h / 25., cw = abs(fract(ch + .5) - .5) / max(fwidth(ch), 1e-4);
  col += vec3(1.) * (1. - smoothstep(.4, 1.3, cw)) * (abs(fract(h / 100. + .5) - .5) < .13 ? .07 : .035);
  // the dam across the valley; upstream of it the reservoir, full to 330 m, today only uP.y of the way
  vec2 dam = vec2(.87, -.68), dn = normalize(vec2(.32, .95)), dt = vec2(dn.y, -dn.x);
  float up = -dot(p - dam, dt), along = dot(p - dam, dn), full = 330., now = mix(262., full, uP.y);
  float basin = step(0., up) * smoothstep(7.5, 6.5, length(p - vec2(-.5, .8)));
  float wFull = basin * (1. - smoothstep(full - 1., full + 1., h)), wNow = basin * (1. - smoothstep(now - 1., now + 1., h));
  col = mix(col, vec3(.21, .18, .14), wFull * (1. - wNow) * .9);
  col = mix(col, mix(vec3(.10, .22, .32), vec3(.14, .30, .42), smoothstep(now - 40., now, h)), wNow);
  float shore = abs(h - now) / max(length(g) * px, 1e-4);
  col = mix(col, vec3(.42, .66, .82), wNow * (1. - smoothstep(.5, 1.6, shore)) * .8);
  // the river below the dam, on the valley floor
  float rv = abs(valley(p)) - .02;
  col = mix(col, vec3(.14, .30, .42), step(up, 0.) * (1. - smoothstep(-px, px, rv)));
  // the wall: as long as the valley is wide at the full level, ending in the hillsides
  float wall = (1. - smoothstep(px * .6, px * 1.8, abs(up + .01) - .016)) * (1. - smoothstep(full + 6., full + 14., h)) * step(abs(along), 1.6);
  col = mix(col, vec3(.80, .82, .84), wall);
  // the town by the river: a built-up patch, small blocks along a grid
  vec2 tc = vec2(1.9, -1.75), tp = p - tc; float tr = length(tp);
  col = mix(col, vec3(.12, .13, .15), (1. - smoothstep(.9, 1.15, tr + .12 * vn(tp * 4.))) * .7);
  vec2 cell = floor(tp / .09), fc = fract(tp / .09) - .5; vec3 rb = h32(cell + 5.);
  float bld = step(tr, 1.05 - .35 * rb.z) * step(.3, rb.x) * step(max(abs(fc.x) - .18 - .12 * rb.y, abs(fc.y) - .2 - .1 * rb.z), 0.);
  col = mix(col, vec3(.27, .29, .33), bld * .9);
  // roads: through the town, and from the town up to the dam on its own bank
  vec2 sw = dam - dn * .62;
  float rd = min(seg(p, vec2(-4., -3.2), tc), seg(p, tc, vec2(5., -.6)));
  rd = min(rd, min(seg(p, tc, vec2(1.25, -1.5)), seg(p, vec2(1.25, -1.5), sw)));
  col = mix(col, vec3(.55, .58, .64), 1. - smoothstep(px * .5, px * 1.6, rd - .006));
  o = enc(col, 0.);
}`;

const PLAIN = `
void main() { vec2 q = Q() - vec2(0., .22); o = enc(vec3(.040, .047, .066) + vec3(.026, .032, .05) * exp(-dot(q, q) * 2.2), 0.); }`;

// ---------------------------------------------------------------- the lens: depth of field and tone
const PASS_VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const DOF = `#version 300 es
precision highp float;
uniform sampler2D uA; uniform vec2 uRes; uniform float uR, uExp, uFlat; uniform vec3 uLift, uGain;
out vec4 o;
vec3 dec(vec4 s) { return s.rgb / max(1. - s.rgb, 1e-4); }
float kof(vec4 s) { return (s.a - .5) * 32.; }
void main() {
  vec2 px = 1. / uRes, uv = gl_FragCoord.xy * px;
  vec4 c0 = texture(uA, uv); vec3 acc = dec(c0); float k0 = kof(c0), ws = 1.;
  if (uR > .5) for (int i = 0; i < 40; i++) {
    float fi = float(i) + .5, rr = sqrt(fi / 40.) * uR, a = fi * 2.39996;
    vec4 s = texture(uA, uv + vec2(cos(a), sin(a)) * rr * px); float ks = kof(s);
    float w = smoothstep(rr - 1., rr + .5, abs(ks));
    if (ks > k0) w *= smoothstep(rr - 1., rr + .5, abs(k0));
    acc += dec(s) * w; ws += w;
  }
  vec3 c = acc / ws;
  if (uFlat < .5) c = pow(1. - exp(-c * uExp), vec3(1. / 2.2));
  o = vec4(c * uGain + uLift * (1. - c), 1.);
}`;

const FINISH = `#version 300 es
precision highp float;
uniform sampler2D uB; uniform vec2 uRes; uniform float uFrame, uGrain, uVig, uCA;
out vec4 o;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, c = uv - .5, a = c * vec2(uRes.x / uRes.y, 1.) / max(uRes.x / uRes.y, 1.);
  float r2 = dot(a, a) * 2.;
  vec2 ca = c * uCA * .003;
  vec3 col = vec3(texture(uB, uv + ca).r, texture(uB, uv).g, texture(uB, uv - ca).b);
  col *= 1. - uVig * smoothstep(.05, .95, r2);
  float l = dot(col, vec3(.3, .59, .11)), g = h12(gl_FragCoord.xy + vec2(uFrame * 37.17, uFrame * 11.31)) - .5;
  o = vec4(clamp(col + g * uGrain * (.3 + 2.8 * l * (1. - l)), 0., 1.), 1.);
}`;

// Each shot: its shader, the largest blur (pass-A px), exposure, grade, finish, and the scale it renders at.
const SHOT = {
  water: { fs: WATER, dof: 12, exp: 1.2, lift: [.018, .016, .028], gain: [1, .98, .95], grain: .05, vig: .5, ca: 1 },
  earth: { fs: EARTH, dof: 13, exp: 1.2, lift: [.04, .03, .025], gain: [1.02, .97, .9], grain: .055, vig: .55, ca: 1 },
  lights: { fs: LIGHTS, dof: 0, exp: 1.1, lift: [0, .003, .012], gain: [1, 1, 1], grain: .06, vig: .45, ca: .6 },
  field: { fs: FIELD, dof: 12, exp: 1.15, lift: [.04, .025, .02], gain: [1, .96, .88], grain: .05, vig: .5, ca: 1 },
  paper: { fs: PAPER, dof: 13, exp: 1.3, lift: [.025, .025, .035], gain: [1, .98, .94], grain: .05, vig: .6, ca: .8 },
  sky: { fs: SKY, dof: 0, exp: 1.05, lift: [.02, .025, .04], gain: [.98, 1, 1.02], grain: .04, vig: .35, ca: .5 },
  map: { fs: MAPFS, dof: 0, flat: true, lift: [0, 0, 0], gain: [1, 1, 1], grain: .025, vig: .25, ca: 0, scale: .75 },
  plain: { fs: PLAIN, dof: 0, flat: true, lift: [0, 0, 0], gain: [1, 1, 1], grain: .03, vig: .3, ca: 0 },
};
/** Shot names, English and German, as the `picture` prop takes them. */
const ALIAS = {
  water: 'water', wasser: 'water', see: 'water', lake: 'water',
  earth: 'earth', erde: 'earth', boden: 'earth', duerre: 'earth', dürre: 'earth', drought: 'earth',
  lights: 'lights', lichter: 'lights', stadt: 'lights', city: 'lights', nacht: 'lights', night: 'lights',
  field: 'field', feld: 'field', acker: 'field', ernte: 'field', harvest: 'field',
  paper: 'paper', papier: 'paper', bericht: 'paper', report: 'paper', dokument: 'paper', document: 'paper',
  sky: 'sky', himmel: 'sky', wolken: 'sky', clouds: 'sky', wetter: 'sky', weather: 'sky',
  map: 'map', karte: 'map', plain: 'plain', none: 'plain', keins: 'plain', ohne: 'plain', '': 'plain',
};
export const SHOTS = Object.keys(SHOT).filter(k => k !== 'map');
export const shotOf = name => ALIAS[String(name ?? '').trim().toLowerCase()] || 'plain';

// ---------------------------------------------------------------- the report on the desk (a canvas)

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A printed page of an invented report: lines of words as grey dashes, a chart, a table. */
function reportPage() {
  const W = 1024, H = 1448, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = rng(7), ink = a => `rgba(38,40,46,${a})`;
  g.fillStyle = '#f1eee7'; g.fillRect(0, 0, W, H);
  const words = (x, y, w, h, a) => { g.fillStyle = ink(a); let cx = x; while (cx < x + w - 12) { const ww = Math.min(18 + R() * 70, x + w - cx); g.fillRect(cx, y, ww, h); cx += ww + 9 + R() * 3; } };
  g.fillStyle = ink(.85); g.fillRect(86, 92, 28, 28); g.fillStyle = ink(.6); g.fillRect(124, 100, 150, 12);
  g.fillStyle = ink(.4); g.fillRect(86, 146, W - 172, 2);
  words(86, 196, 640, 34, .88); words(86, 244, 420, 34, .88);
  words(86, 304, 560, 15, .42);
  const lines = [];
  const col = (x, y0, w, n) => {
    let y = y0;
    for (let p = 0; p < n; p++) {
      const k = 4 + Math.floor(R() * 4);
      for (let i = 0; i < k; i++) { const lw = i === k - 1 ? w * (.35 + R() * .5) : w; words(x, y, lw, 11, .5); lines.push([x, y, lw]); y += 22; }
      y += 16;
    }
    return y;
  };
  col(86, 372, 404, 6);
  // a figure in the right column: bars, one darker
  const fx = 540, fy = 372, fw = 398, fh = 260;
  g.fillStyle = ink(.7); g.fillRect(fx, fy, 180, 12); g.fillStyle = ink(.35); g.fillRect(fx, fy + 22, 260, 9);
  const vals = [.82, .78, .7, .6, .5, .38, .31];
  vals.forEach((v, i) => { g.fillStyle = ink(i === vals.length - 1 ? .85 : .3); g.fillRect(fx + 8 + i * 54, fy + 50 + (fh - 70) * (1 - v), 36, (fh - 70) * v); });
  g.fillStyle = ink(.5); g.fillRect(fx, fy + fh - 20, fw, 2);
  col(540, fy + fh + 30, 398, 4);
  // a table at the foot
  let ty = 1180; g.fillStyle = ink(.6); g.fillRect(86, ty, W - 172, 2);
  for (let r = 0; r < 6; r++) { ty += 30; words(86, ty - 18, 240, 10, .45); for (let k = 0; k < 3; k++) words(470 + k * 150, ty - 18, 70, 10, .45); g.fillStyle = ink(.15); g.fillRect(86, ty, W - 172, 1); }
  g.fillStyle = ink(.4); g.fillRect(W / 2 - 10, H - 70, 20, 10);
  // the marker goes over the fourth line of the second paragraph
  const m = lines[Math.min(lines.length - 1, 9)];
  return { canvas: c, mark: [(m[0] - 6) / W, (m[1] - 5) / H, (m[0] + m[2] + 6) / W, (m[1] + 16) / H] };
}

// ---------------------------------------------------------------- a soft noise volume for the clouds

function noiseVolume(N = 64) {
  const R = rng(11), out = new Float32Array(N * N * N);
  let total = 0;
  for (const [f, amp] of [[4, .5], [8, .27], [16, .15], [32, .08]]) {
    const L = new Float32Array(f * f * f).map(() => R());
    const s = t => t * t * (3 - 2 * t), at = (x, y, z) => L[((z % f) * f + (y % f)) * f + (x % f)], l = (a, b, t) => a + (b - a) * t;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * f / N, fy = y * f / N, fz = z * f / N, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      const u = s(fx - ix), v = s(fy - iy), w = s(fz - iz);
      out[(z * N + y) * N + x] += amp * l(l(l(at(ix, iy, iz), at(ix + 1, iy, iz), u), l(at(ix, iy + 1, iz), at(ix + 1, iy + 1, iz), u), v),
        l(l(at(ix, iy, iz + 1), at(ix + 1, iy, iz + 1), u), l(at(ix, iy + 1, iz + 1), at(ix + 1, iy + 1, iz + 1), u), v), w);
    }
    total += amp;
  }
  return out.map(v => v / total);
}

// ---------------------------------------------------------------- the renderer

export class Shots {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, depth: false });
    if (!gl) throw new Error('WebGL2 is needed for the caption-news style');
    this.float = !!gl.getExtension('EXT_color_buffer_float');
    this.progs = {}; this.size = ''; this.vao = gl.createVertexArray();
    this.dof = this.prog(DOF); this.finish = this.prog(FINISH);
  }
  prog(fs) {
    const gl = this.gl, mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, PASS_VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  target(w, h) {
    const gl = this.gl, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, this.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  }
  textures(name) {
    const gl = this.gl;
    if (name === 'paper' && !this.page) {
      const pg = reportPage(); this.mark = pg.mark;
      this.page = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.page);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pg.canvas); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    if (name === 'sky' && !this.noise) {
      this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.noise);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, 64, 64, 64, 0, gl.RED, gl.FLOAT, noiseVolume(64));
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
  }
  /**
   * Draws shot `name` at second t into the 2D context g (W × H). opts: seed, params [x, y, z, w]
   * (water/earth/field/lights/sky: x = seconds into the take; paper: y = marker 0..1; sky: y =
   * more cloud; map: y = how full the reservoir is), view [cx, cy, km tall, 0] for the map.
   */
  draw(g, W, H, name, t, { seed = 0, params = [0, 0, 0, 0], view = [0, 0, 6, 0], frame = Math.round(t * 30), alpha = 1 } = {}) {
    const gl = this.gl, S = SHOT[name] || SHOT.plain, sc = S.scale ?? .62;
    const w = Math.max(16, Math.round(W * sc)), h = Math.max(16, Math.round(H * sc)), key = `${W}x${H}:${sc}`;
    if (this.size !== key) {
      this.size = key; this.canvas.width = W; this.canvas.height = H;
      for (const k of ['A', 'B']) if (this[k]) { gl.deleteTexture(this[k].tex); gl.deleteFramebuffer(this[k].fb); }
      this.A = this.target(w, h); this.B = this.target(w, h);
    }
    if (!this.progs[name]) this.progs[name] = this.prog(HEAD + S.fs);
    this.textures(name);
    const P = this.progs[name]; gl.bindVertexArray(this.vao); gl.disable(gl.BLEND);
    // pass A: the shot
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.A.fb); gl.viewport(0, 0, w, h); gl.useProgram(P.p);
    gl.uniform2f(P.u.uRes, w, h); gl.uniform1f(P.u.uT, t); gl.uniform1f(P.u.uSeed, seed);
    const pr = [...params];
    if (name === 'paper' && !(pr[1] > 0)) pr[1] = Math.max(0, Math.min(1, (t - 1.1) / 1.7)); // the marker goes over its line
    gl.uniform4f(P.u.uP, ...pr);
    gl.uniform4f(P.u.uQ, ...(name === 'paper' ? this.mark : view));
    if (P.u.uTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.page); gl.uniform1i(P.u.uTex, 0); }
    if (P.u.uNoise) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.uniform1i(P.u.uNoise, 1); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // pass B: depth of field, exposure, grade
    const D = this.dof; gl.bindFramebuffer(gl.FRAMEBUFFER, this.B.fb); gl.useProgram(D.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.A.tex); gl.uniform1i(D.u.uA, 0);
    gl.uniform2f(D.u.uRes, w, h); gl.uniform1f(D.u.uR, S.dof * Math.min(w, h) / 670); gl.uniform1f(D.u.uExp, S.exp ?? 1); gl.uniform1f(D.u.uFlat, S.flat ? 1 : 0);
    gl.uniform3f(D.u.uLift, ...S.lift); gl.uniform3f(D.u.uGain, ...S.gain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // pass C: full size, vignette, fringing, grain
    const C = this.finish; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(C.p);
    gl.bindTexture(gl.TEXTURE_2D, this.B.tex); gl.uniform1i(C.u.uB, 0);
    gl.uniform2f(C.u.uRes, W, H); gl.uniform1f(C.u.uFrame, frame); gl.uniform1f(C.u.uGrain, S.grain); gl.uniform1f(C.u.uVig, S.vig); gl.uniform1f(C.u.uCA, S.ca);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha; g.drawImage(this.canvas, 0, 0, W, H); g.globalAlpha = a0;
  }
}
