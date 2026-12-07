// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// The radar scope: a plan-position display filmed close. One WebGL2 pass computes the round tube as a
// pure function of time: the sweep turns, and at every bearing the picture is what the beam found
// when it last passed (targets where they were then, rain cells, the coast's clutter, the range
// rings, the receiver's grass), glowing blue-white under the beam and fading to amber afterwards;
// the two rotations before still show as a faint trail. Around the tube the console (bezel with an
// engraved bearing scale, screws, legends) is a Canvas2D texture lit by the tube. Then the film's
// post chain (gl.js). Positions on the scope: x east, y north, 1 = the outer range ring.
import { HEAD, VS_FULL, context, program, Post } from './gl.js';

const MAXT = 16, MAXW = 4;

const FS = HEAD + `
in vec2 vUv;
uniform sampler2D uConsole;
uniform vec2 uRes, uC;
uniform float uR, uTime, uSweep0, uPeriod, uTau, uRings, uNoise, uLand, uLandSeed, uPower, uBright, uNT, uNW, uGlass, uSpill;
uniform vec4 uTa[${MAXT}], uTb[${MAXT}], uW[${MAXW}];
uniform vec4 uStrobe;   // the range strobe: grows to radius x with strength y between seconds z and w
uniform vec4 uCursor;   // the bearing cursor: bearing x, strength y, from second z
uniform vec2 uWind;
uniform vec3 uFresh, uGlow, uFace;
out vec4 o;
const float PI = 3.14159265, TAU = 6.2831853;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.07 + 7.3; a *= .5; } return s / .97; }
float wrapA(float a) { return mod(a + PI, TAU) - PI; }
// what the beam finds at (rho, theta) at the moment th
float echo(vec2 p, float rho, float th, float rot) {
  float e = 0.;
  for (int i = 0; i < ${MAXT}; i++) {
    if (float(i) >= uNT) break;
    vec4 a = uTa[i], b = uTb[i];
    if (th < b.w) continue;
    vec2 q = a.xy + a.zw * th;
    float rq = length(q);
    float dr = (rho - rq) / (.008 * b.y);
    float dt = wrapA(atan(p.x, p.y) - atan(q.x, q.y)) * max(rq, .04) / ((.014 + .008 * rq) * b.y);
    e += b.x * exp(-dr * dr - dt * dt);
  }
  // rain: cells of noisy echo drifting with the wind, a hard core in each
  for (int i = 0; i < ${MAXW}; i++) {
    if (float(i) >= uNW) break;
    vec4 w = uW[i];
    vec2 c = w.xy + uWind * th;
    // a front: long across the way it comes, narrow along it
    vec2 rad = normalize(c + 1e-4), tan2 = vec2(-rad.y, rad.x);
    vec2 dq = p - c;
    float d = length(vec2(dot(dq, tan2) / 1.9, dot(dq, rad) / .62)) / w.z;
    if (d > 1.6) continue;
    float n = fbm((p - uWind * th * .6) * 7. + float(i) * 13.1);
    float cell = smoothstep(1.25, .2, d + (n - .5) * .9);
    float sp = h21(floor(vec2(rho * 240., atan(p.x, p.y) * 150.)) + rot);
    e += w.w * cell * (.25 + .75 * smoothstep(.42, .8, n)) * (.25 + 1.1 * sp * sp);
  }
  // the coast: clutter where the land rises out of the sea, speckled per sweep
  if (uLand > 0.) {
    // land lies to one side (the seed turns it); the coast returns a thin band, the hills a few specks
    float side = smoothstep(-.2, .5, dot(p, vec2(sin(uLandSeed), cos(uLandSeed))) + (fbm(p * 1.3 + 9.) - .5) * .8);
    float l = fbm(p * 2.6 + uLandSeed) * .6 + side * .55;
    float coast = exp(-pow((l - .62) / .011, 2.)) * smoothstep(.25, .6, h21(floor(vec2(rho * 90., atan(p.x, p.y) * 70.)) + 4.));
    float hills = smoothstep(.7, .85, l) * smoothstep(.55, .75, fbm(p * 9. + 2.));
    float sp = h21(floor(vec2(rho * 300., atan(p.x, p.y) * 220.)) + rot * 1.7);
    e += uLand * (coast * (.35 + .9 * sp * sp) + hills * .6 * step(.6, sp)) * smoothstep(.05, .12, rho);
  }
  // range rings painted by the beam, the clutter round the mast at the centre
  float rr = rho * uRings;
  e += .55 * exp(-pow((rr - floor(rr + .5)) / (.0028 * uRings), 2.)) * step(.5, rr);
  e += 1.2 * exp(-rho * 26.) * (.5 + .5 * h21(floor(vec2(rho * 400., atan(p.x, p.y) * 90.)) + rot));
  // the operator's range strobe (a ring) and bearing cursor (a line), painted like echoes
  if (uStrobe.y > 0. && th > uStrobe.z) {
    float k = clamp((th - uStrobe.z) / max(uStrobe.w - uStrobe.z, .01), 0., 1.); k = 1. - pow(1. - k, 3.);
    e += uStrobe.y * exp(-pow((rho - uStrobe.x * k) / .0035, 2.));
  }
  if (uCursor.y > 0. && th > uCursor.z) { float db = abs(wrapA(atan(p.x, p.y) - uCursor.x)) * rho; e += uCursor.y * exp(-pow(db / .0028, 2.)) * step(.02, rho) * (.6 + .4 * step(.5, fract(rho * 40.))); }
  // receiver grass
  float g = h21(floor(vec2(rho * 520., atan(p.x, p.y) * 300.)) + rot * 3.1);
  e += uNoise * smoothstep(.985, 1., g) * 1.2;
  return e;
}
void main() {
  vec2 f = vUv * uRes;
  vec2 p = (f - uC) / uR;
  float rho = length(p);
  vec3 col;
  if (rho < 1.035) {
    float theta = atan(p.x, p.y);
    float sw = uSweep0 + TAU * uTime / uPeriod;
    float a = mod(sw - theta, TAU) / TAU * uPeriod;          // seconds since the beam was here
    float n0 = floor((uTime - a) / uPeriod);
    float lum = 0., fresh = 0.;
    for (int k = 0; k < 3; k++) {
      float age = a + float(k) * uPeriod;
      float th = uTime - age;
      float e = echo(p, rho, th, n0 - float(k));
      lum += e * exp(-age / uTau);
      fresh += e * exp(-age / .07) * 2.2;
    }
    // the beam's own line and the faint wedge of noise behind it
    float line = exp(-a / .012) * .55 + exp(-a / .35) * .05;
    fresh += line;
    vec3 c = uFace + (uGlow * lum + uFresh * fresh) * uPower * uBright;
    // glass: the tube darkens to its rim, a window's reflection, the cursor's engraved lines
    float rim = smoothstep(1.03, .82, rho);
    c *= .55 + .45 * rim;
    vec2 g = p - vec2(-.42, .46);
    c += vec3(.010, .014, .02) * exp(-dot(g, g) * 3.2) * uGlass;
    float lines = 0.;
    for (int k = 0; k < 6; k++) { float ang = float(k) * PI / 6.; float dl = abs(p.x * cos(ang) - p.y * sin(ang)); lines += exp(-pow(dl * uR / 1.1, 2.)); }
    c += vec3(.03, .04, .05) * lines * .35 * smoothstep(1., .96, rho) * uGlass;
    // the edge of the bezel's lip
    c = mix(c, vec3(.004, .005, .007), smoothstep(.995, 1.035, rho));
    col = c;
  } else {
    // the console: its texture, lit softly from above and by the tube's glow near the rim
    vec3 k = texture(uConsole, vec2(vUv.x, vUv.y)).rgb;
    k = pow(k, vec3(2.2));
    float sw = uSweep0 + TAU * uTime / uPeriod;
    float theta = atan(p.x, p.y);
    float near = exp(-(rho - 1.) * 5.);
    float toward = exp(-pow(wrapA(theta - sw) / .7, 2.));
    col = k * (.55 + .45 * smoothstep(1.4, -.6, p.y)) + k * uGlow * near * (.08 + .22 * toward) * uPower * uSpill;
  }
  o = vec4(col, 1.);
}`;

/** The console round the tube, drawn once per layout: dark enamel, the bezel with its bearing scale. */
function drawConsole(cv, w, h, cx, cy, r, { legend = [] } = {}) {
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#1a2431'); grd.addColorStop(1, '#0b1119');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // fine brushed grain
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.globalAlpha = .05;
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() > .5 ? '#ffffff' : '#000000'; g.fillRect(rnd() * w, rnd() * h, rnd() * 60 + 10, 1); }
  g.globalAlpha = 1;
  // the bezel: a raised ring with a chamfer, the scale ring, the lip
  const ring = (r0, r1, c0, c1) => {
    const gr = g.createRadialGradient(cx, cy - r * .1, r0, cx, cy, r1);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.beginPath(); g.arc(cx, cy, r1, 0, Math.PI * 2); g.arc(cx, cy, r0, 0, Math.PI * 2, true); g.fillStyle = gr; g.fill();
  };
  ring(r * 1.03, r * 1.22, '#27313d', '#151c25');
  ring(r * 1.22, r * 1.255, '#3a4654', '#202832');
  ring(r * 1.0, r * 1.035, '#0a0d11', '#11161c');
  // the bearing scale engraved in the bezel: ticks every degree, figures every thirty
  g.strokeStyle = '#c9d2dc'; g.fillStyle = '#c9d2dc';
  for (let d = 0; d < 360; d++) {
    const a = d / 180 * Math.PI, L = d % 10 === 0 ? .055 : d % 5 === 0 ? .035 : .02;
    const sx = Math.sin(a), sy = -Math.cos(a);
    g.globalAlpha = d % 10 === 0 ? .85 : .5;
    g.lineWidth = Math.max(1, r * (d % 10 === 0 ? .0045 : .003));
    g.beginPath(); g.moveTo(cx + sx * r * 1.045, cy + sy * r * 1.045); g.lineTo(cx + sx * r * (1.045 + L), cy + sy * r * (1.045 + L)); g.stroke();
  }
  g.globalAlpha = .9;
  g.font = `400 ${Math.round(r * .052)}px 'JetBrains Mono', monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 30) {
    const a = d / 180 * Math.PI, rr = r * 1.155;
    g.save(); g.translate(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr); g.rotate(a);
    g.fillText(String(d).padStart(3, '0'), 0, 0); g.restore();
  }
  // screws
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2, x = cx + Math.sin(a) * r * 1.19, y = cy - Math.cos(a) * r * 1.19, sr = r * .018;
    const sg = g.createRadialGradient(x - sr * .3, y - sr * .3, 0, x, y, sr);
    sg.addColorStop(0, '#6b7683'); sg.addColorStop(1, '#232a33');
    g.globalAlpha = 1; g.fillStyle = sg; g.beginPath(); g.arc(x, y, sr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#11161c'; g.lineWidth = sr * .25; g.beginPath(); g.moveTo(x - sr * .7, y - sr * .2); g.lineTo(x + sr * .7, y + sr * .2); g.stroke();
  }
  // legends printed on the enamel (our own console, our own words)
  g.globalAlpha = .55; g.fillStyle = '#c9d2dc'; g.textAlign = 'left';
  g.font = `400 ${Math.round(r * .036)}px 'JetBrains Mono', monospace`;
  for (const L of legend) g.fillText(L.text, L.x, L.y);
  g.globalAlpha = 1;
}

export class Scope {
  constructor(canvas, w, h) {
    this.w = w; this.h = h;
    const gl = this.gl = context(canvas, w, h);
    this.post = new Post(gl, w, h);
    this.prog = program(gl, VS_FULL, FS, 'scope');
    this.vao = gl.createVertexArray();
    this.cv = document.createElement('canvas');
    this.tex = gl.createTexture();
    this.key = '';
  }
  /** Lays the tube out: centre and radius in px, and the console's legends. */
  layout(cx, cy, r, legend = []) {
    const key = [cx, cy, r, JSON.stringify(legend)].join('|');
    if (key === this.key) return;
    this.key = key; this.cx = cx; this.cy = cy; this.r = r;
    drawConsole(this.cv, this.w, this.h, cx, cy, r, { legend });
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Scope position (x east, y north) → pixels. */
  toPx(x, y) { return [this.cx + x * this.r, this.cy - y * this.r]; }
  /** The bearing of the sweep at `time` (radians from north, clockwise). */
  sweepAt(s, time) { return (s.sweep0 ?? 0) + Math.PI * 2 * time / (s.period ?? 4); }
  /** Seconds since the beam last passed the bearing of (x, y) at `time`. */
  ageAt(s, time, x, y) {
    const b = Math.atan2(x, y), sw = this.sweepAt(s, time), T = Math.PI * 2;
    return ((sw - b) % T + T) % T / T * (s.period ?? 4);
  }
  /**
   * One frame. s = { time, period, sweep0, tau, rings, targets: [{x, y, vx, vy, k, size, from}],
   * weather: [{x, y, r, k}], wind: [x, y], land, landSeed, noise, power, bright, grade }.
   */
  render(s) {
    const gl = this.gl, p = this.prog, u = p.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.post.sceneFbo); gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uConsole, 0);
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform2f(u.uC, this.cx, this.h - this.cy); gl.uniform1f(u.uR, this.r);
    gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uSweep0, s.sweep0 ?? 0); gl.uniform1f(u.uPeriod, s.period ?? 4);
    gl.uniform1f(u.uTau, s.tau ?? 2.2); gl.uniform1f(u.uRings, s.rings ?? 4); gl.uniform1f(u.uNoise, s.noise ?? .5);
    gl.uniform1f(u.uLand, s.land ?? 0); gl.uniform1f(u.uLandSeed, s.landSeed ?? 3.1);
    gl.uniform1f(u.uPower, s.power ?? 1); gl.uniform1f(u.uBright, s.bright ?? 1); gl.uniform1f(u.uGlass, s.glass ?? 1); gl.uniform1f(u.uSpill, s.spill ?? 1);
    const T = (s.targets || []).slice(0, MAXT), A = new Float32Array(MAXT * 4), B = new Float32Array(MAXT * 4);
    T.forEach((t, i) => { A.set([t.x, t.y, t.vx ?? 0, t.vy ?? 0], i * 4); B.set([t.k ?? 1, t.size ?? 1, 0, t.from ?? -1e9], i * 4); });
    gl.uniform4fv(u.uTa, A); gl.uniform4fv(u.uTb, B); gl.uniform1f(u.uNT, T.length);
    const Wx = (s.weather || []).slice(0, MAXW), WA = new Float32Array(MAXW * 4);
    Wx.forEach((c, i) => WA.set([c.x, c.y, c.r, c.k ?? 1], i * 4));
    gl.uniform4fv(u.uW, WA); gl.uniform1f(u.uNW, Wx.length);
    gl.uniform2f(u.uWind, ...(s.wind || [0, 0]));
    const st = s.strobe || {}, cu = s.cursor || {};
    gl.uniform4f(u.uStrobe, st.range ?? 0, st.k ?? 0, st.from ?? 0, st.to ?? 1);
    gl.uniform4f(u.uCursor, cu.bearing ?? 0, cu.k ?? 0, cu.from ?? 0, 0);
    const lin = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(c => Math.pow(c, 2.2)); };
    gl.uniform3fv(u.uFresh, s.fresh ?? lin('#cfe8ff')); gl.uniform3fv(u.uGlow, s.glow ?? lin('#ffae3d')); gl.uniform3fv(u.uFace, s.face ?? lin('#06090c'));
    gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.post.finish({ bloom: .9, thresh: .55, knee: .4, grain: .03, vig: .45, seed: Math.floor(s.time * 30), ...(s.grade || {}) });
  }
}

const WX = /gewitter|regen|schauer|sturm|wolke|front|hagel|schnee|storm|rain|shower|cloud|hail|snow/i;

/**
 * Echoes from a line like 'Gewitterfront: 300, 44; Frachtflug 412: 70, 30' (name: bearing in degrees,
 * range in the unit of the scope). Names that speak of weather become rain cells.
 */
export function parseEchoes(text) {
  return String(text ?? '').split(';').map(s => s.trim()).filter(Boolean).map((s, i) => {
    const m = s.match(/^(.*?)\s*[:|]\s*(-?[\d.,]+)\s*°?\s*[,/]\s*([\d.,]+)/);
    if (!m) return null;
    const num = v => parseFloat(v.replace(',', '.'));
    return { name: m[1].trim(), bearing: num(m[2]), range: num(m[3]), weather: WX.test(m[1]), i };
  }).filter(e => e && Number.isFinite(e.bearing) && Number.isFinite(e.range));
}

/** A tidy outer range for the rings: 1, 2, 2.5, 5 × 10^n above the largest range. */
export function niceRange(max, rings = 4) {
  const raw = Math.max(max * 1.12, 1e-6) / rings, e = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(k => k * e).find(v => v >= raw) || 10 * e;
  return { step, range: step * rings };
}
