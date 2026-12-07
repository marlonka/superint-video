// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
// Documents on the desk, filmed close: one sheet of paper (a Canvas2D page from paper.js, as a
// mipmapped texture) laid on a dark desk or rising from a teleprinter's platen, lit by a warm lamp
// and a cold fill from the scope across the room, with a shallow depth of field (the page is sampled
// blurrier the further it lies from the focus), then the film's post chain (gl.js).
// Units are millimetres; x to the right, y up from the desk, z towards the viewer.
import { HEAD, VS_FULL, context, program, msaaTarget, Post } from './gl.js';
import { M, v3 } from './m.js';

const VS_SHEET = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec2 aUv;
uniform mat4 uVP; uniform vec3 uOff;
out vec3 vW; out vec3 vN; out vec2 vUv;
void main() { vW = aPos + uOff; vN = aNor; vUv = aUv; gl_Position = uVP * vec4(vW, 1.); }`;

const LIGHT = `
uniform vec3 uEye, uLamp, uLampCol, uLampAim, uFillDir, uFillCol, uAmb;
uniform float uFocus, uAperture, uPxPerMm, uCone;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 light(vec3 P, vec3 N, float rough) {
  vec3 L = uLamp - P; float d = length(L); L /= d;
  float pool = 1. / (1. + d * d * 2.2e-6);
  // the lamp's shade makes a pool with a soft rim
  pool *= mix(.08, 1., smoothstep(cos(uCone), cos(uCone * .45), dot(-L, normalize(uLampAim - uLamp))));
  vec3 c = uLampCol * max(dot(N, L), 0.) * pool;
  c += uFillCol * max(dot(N, uFillDir), 0.);
  c += uAmb;
  vec3 V = normalize(uEye - P), H = normalize(L + V);
  c += uLampCol * pool * pow(max(dot(N, H), 0.), mix(90., 8., rough)) * (1. - rough) * .35;
  return c;
}
// blur radius in pixels for a point at distance z (thin lens, focus at uFocus)
float coc(vec3 P) { float z = length(P - uEye); return abs(z - uFocus) / z * uAperture; }
`;

const FS_SHEET = HEAD + LIGHT + `
in vec3 vW; in vec3 vN; in vec2 vUv;
uniform sampler2D uPaper;
uniform vec2 uPaperPx;
uniform vec2 uScroll;
out vec4 o;
void main() {
  vec2 uv = vec2(vUv.x, vUv.y * uScroll.x + uScroll.y);
  if (uv.y < 0. || uv.y > 1.) discard;
  float b = coc(vW);
  // mip level from the blur in texels: texels per screen pixel × blur radius
  vec2 dx = dFdx(uv * uPaperPx), dy = dFdy(uv * uPaperPx);
  float tpp = max(length(dx), length(dy));
  float lod = log2(max(tpp * (1. + b * 1.6), 1.));
  vec4 t = textureLod(uPaper, uv, lod);
  if (t.a < .5) discard;
  vec3 N = normalize(vN); if (dot(N, uEye - vW) < 0.) N = -N;
  // cockled paper: a slow wave in the sheet's shading
  float ck = vn(uv * vec2(7., 9.)) - .5;
  N = normalize(N + vec3(ck * .06, 0., ck * .05));
  vec3 alb = pow(t.rgb, vec3(2.2));
  o = vec4(alb * light(vW, N, .85), 1.);
}`;

// The desk (or the machine's cover): painted steel with a hammered finish, darker away from the lamp.
const FS_DESK = HEAD + LIGHT + `
in vec2 vUv; uniform mat4 uInvVP, uVP; uniform vec2 uRes; uniform vec3 uDeskCol; uniform vec4 uSheet; uniform float uDeskY;
out vec4 o;
void main() {
  vec4 a = uInvVP * vec4(vUv * 2. - 1., -1., 1.), b = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 ro = a.xyz / a.w, rd = normalize(b.xyz / b.w - ro);
  float t = (uDeskY - ro.y) / rd.y;
  if (t < 0. || rd.y >= 0.) { o = vec4(uAmb * .2, 1.); gl_FragDepth = 1.; return; }
  vec3 P = ro + rd * t;
  vec4 cp = uVP * vec4(P, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
  float bl = coc(P);
  float detail = 1. / (1. + bl * .25);
  float n = (vn(P.xz * .9) - .5) * .5 + (vn(P.xz * 3.1) - .5) * .25 * detail;
  vec3 N = normalize(vec3(n * .12, 1., n * .1));
  vec3 alb = uDeskCol * (1. + n * .35);
  // the sheet's soft shadow on the desk, thrown away from the lamp
  vec2 sh = P.xz - (uLamp.xz - P.xz) * .012;
  vec2 q = abs(sh - uSheet.xy) - uSheet.zw;
  float dist = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float occ = 1. - .55 * smoothstep(9., -2., dist);
  o = vec4(alb * light(P, N, .55) * occ, 1.);
}`;

// Solid parts: the platen and its knobs, the ribbon (black over red), the print head, map pins, a pencil.
const FS_SOLID = HEAD + LIGHT + `
in vec3 vW; in vec3 vN; in vec2 vUv;
uniform vec3 uCol, uCol2, uOff; uniform float uRough, uMetal, uSplit, uType;
out vec4 o;
void main() {
  vec3 N = normalize(vN); if (dot(N, uEye - vW) < 0.) N = -N;
  vec3 base = vW.y < uSplit ? uCol2 : uCol;
  if (uType > 0.) {
    // the type cylinder: rows of raised characters around it, grooves between the rows
    vec3 q = vW - uOff;
    float a = atan(q.x, q.z - 9.), row = (q.y - uType) / 2.3, ri = floor(row), fr = fract(row);
    vec2 cell = vec2(a / 6.2832 * 30., ri);
    vec2 g = fract(cell) * vec2(3., 5.) / vec2(.8, .78);
    float on = step(.42, h21(floor(cell) * 7.1 + floor(g) * 1.3)) * step(g.x, 3.) * step(g.y, 5.);
    float groove = smoothstep(.0, .08, fr) * smoothstep(1., .9, fr);
    base *= mix(.45, 1., groove) * mix(.7, 1.08, on);
  }
  vec3 c = base * light(vW, N, 1.) * (1. - uMetal * .85);
  vec3 L = normalize(uLamp - vW), V = normalize(uEye - vW);
  c += uLampCol * pow(max(dot(N, normalize(L + V)), 0.), mix(120., 10., uRough)) * (1. - uRough) * .5;
  if (uMetal > 0.) {
    vec3 R = reflect(-V, N);
    vec3 env = mix(vec3(.004, .005, .007), vec3(.09, .1, .12), smoothstep(-.1, .7, R.y)) + uFillCol * .8 * max(dot(R, uFillDir), 0.);
    c += uMetal * base * 3. * (env + uLampCol * 1.5 * pow(max(dot(R, L), 0.), 60.));
  }
  o = vec4(c, 1.);
}`;

/** A grid mesh from a function (u, v) → [pos, normal, uv?]; uv from 0..1 unless given. */
function gridMesh(gl, nu, nv, f) {
  const data = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, [p, n, uv] = f(u, v);
    data.push(p[0], p[1], p[2], n[0], n[1], n[2], uv ? uv[0] : u, uv ? uv[1] : v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    idx.push(a, b, c, a, c, d);
  }
  return upload(gl, data, idx);
}

/** A box from corner a to corner b. */
function boxMesh(gl, a, b) {
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], data = [], idx = [];
  for (const [ax, sg] of faces) {
    const n = [0, 0, 0]; n[ax] = sg;
    const u = (ax + 1) % 3, v = (ax + 2) % 3, base = data.length / 8;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = [0, 0, 0]; p[ax] = sg > 0 ? b[ax] : a[ax]; p[u] = i ? b[u] : a[u]; p[v] = j ? b[v] : a[v];
      data.push(...p, ...n, i, j);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return upload(gl, data, idx);
}
function upload(gl, data, idx) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: idx.length };
}

/** A map pin standing at the origin: a needle and a lacquered head (r mm) on top. */
export function pinMesh(gl, r = 2.4, h = 8) {
  const head = gridMesh(gl, 20, 14, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI, n = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)];
    return [[n[0] * r, h + n[1] * r, n[2] * r], n];
  });
  const needle = gridMesh(gl, 8, 1, (u, v) => {
    const a = u * Math.PI * 2, rr = .32 * (v > .02 ? 1 : .2);
    return [[Math.sin(a) * rr, v * h, Math.cos(a) * rr], [Math.sin(a), 0, Math.cos(a)]];
  });
  return { head, needle };
}

/** A pencil lying on the paper with its tip at the origin, pointing along angle `ang` (radians, from +x towards +z), hexagonal, painted. */
export function pencilMesh(gl, ang = 0, len = 150, r = 3.6) {
  const cone = 18, c = Math.cos(ang), s = Math.sin(ang);
  // lay the pencil along -x from the tip, then turn it
  const turn = ([p, n]) => [[c * -p[0] - s * p[2], p[1], s * -p[0] + c * p[2]], [c * -n[0] - s * n[2], n[1], s * -n[0] + c * n[2]]];
  const body = gridMesh(gl, 6, 1, (u, v) => {
    const a = u * Math.PI * 2 + Math.PI / 6, x = cone + v * (len - cone);
    return turn([[x, r + Math.cos(a) * r, Math.sin(a) * r], [0, Math.cos(a), Math.sin(a)]]);
  });
  const wood = gridMesh(gl, 24, 1, (u, v) => {
    const a = u * Math.PI * 2, x = 3.5 + v * (cone - 3.5), rr = r * .95 * (x / cone);
    return turn([[x, r + Math.cos(a) * rr, Math.sin(a) * rr], v3.norm([-r / cone, Math.cos(a), Math.sin(a)])]);
  });
  const lead = gridMesh(gl, 16, 1, (u, v) => {
    const a = u * Math.PI * 2, x = v * 3.5, rr = r * .95 * (3.5 / cone) * v;
    return turn([[x, r + Math.cos(a) * rr, Math.sin(a) * rr], v3.norm([-.3, Math.cos(a), Math.sin(a)])]);
  });
  return { body, wood, lead };
}

export class Desk {
  constructor(canvas, w, h) {
    this.w = w; this.h = h;
    const gl = this.gl = context(canvas, w, h);
    this.post = new Post(gl, w, h);
    this.ms = msaaTarget(gl, w, h, 4);
    this.P = { sheet: program(gl, VS_SHEET, FS_SHEET, 'sheet'), desk: program(gl, VS_FULL, FS_DESK, 'desk'), solid: program(gl, VS_SHEET, FS_SOLID, 'solid') };
    this.vaoFull = gl.createVertexArray();
    this.tex = gl.createTexture();
    this.sheet = null; this.parts = [];
    this.camera = { eye: [0, 300, 300], at: [0, 0, 0], fov: .5, focus: 400, aperture: 14 };
    this.lamp = { pos: [-260, 420, -120], aim: [0, 0, 0], cone: .6, col: [2.0, 1.62, 1.18], fill: { dir: v3.norm([.6, .5, .7]), col: [.05, .08, .13] }, amb: [.012, .014, .02] };
    this.deskCol = [.03, .036, .042]; this.deskY = 0; this.sheetRect = [0, 0, 0, 0];
  }
  /**
   * The sheet's shape, W × H mm: 'flat' (lying on the desk, x 0..W, z 0..H with the top edge at z = 0)
   * or 'platen' (rising behind a roller at the bottom: the type line sits on the roller's top,
   * the page leans back by `lean`).
   */
  shape(kind, W, H, o = {}) {
    const key = [kind, W, H, JSON.stringify(o)].join('|');
    if (this.shapeKey === key) return;
    this.shapeKey = key;
    const gl = this.gl;
    if (kind === 'flat') {
      const curl = o.curl ?? 6;
      this.sheet = gridMesh(gl, 24, 32, (u, v) => {
        const x = u * W, z = v * H, lift = curl * (Math.pow(Math.max(0, u - .85) / .15, 2) * .5 + Math.pow(Math.max(0, .1 - v) / .1, 2) * .8);
        return [[x, .2 + lift, z], v3.norm([-curl * .01 * (u > .85 ? 1 : 0), 1, curl * .01 * (v < .1 ? 1 : 0)])];
      });
      this.sheetRect = [W / 2, H / 2, W / 2, H / 2];
      this.deskY = 0; this.parts = [];
    } else {
      // The page stands up from the platen: v = 0 is the top of the visible page, v = 1 the type line,
      // where the paper leaves the roller's front; it leans back from the vertical by a0 there and more
      // as it rises (k per mm). Below the type line it wraps the roller's front and goes under the
      // cover (v > 1: blank paper still to come). The print head and the ribbon sit in front of it.
      const a0 = o.lean ?? .22, k = o.curve ?? .0016, R = o.roller ?? 18, wrap = 30;
      const yc = R - R * Math.sin(a0), zc = -R * Math.cos(a0), r = R + .25;
      this.sheet = gridMesh(gl, 24, 64, (u, t) => {
        const x = u * W, st = t * (H + wrap);
        if (st <= H) {
          const s = H - st, a = a0 + k * s;   // s: distance up the page from the type line
          const y = R + (Math.sin(a) - Math.sin(a0)) / k, z = -(Math.cos(a0) - Math.cos(a)) / k;
          return [[x, y, z], [0, Math.sin(a), Math.cos(a)], [u, st / H]];
        }
        const psi = a0 - (st - H) / r;
        return [[x, yc + r * Math.sin(psi), zc + r * Math.cos(psi)], [0, Math.sin(psi), Math.cos(psi)], [u, st / H]];
      });
      this.sheetRect = [W / 2, -30, W / 2 + 40, 40];
      this.deskY = yc - R * .55;
      const roller = gridMesh(gl, 2, 64, (u, v) => {
        const a = v * Math.PI * 2, x = -70 + u * (W + 140);
        return [[x, yc + Math.sin(a) * R, zc + Math.cos(a) * R], [0, Math.sin(a), Math.cos(a)]];
      });
      const knobs = [-78, W + 70].map(x0 => gridMesh(gl, 2, 32, (u, v) => {
        const a = v * Math.PI * 2, x = x0 + u * 8;
        return [[x, yc + Math.sin(a) * R * .8, zc + Math.cos(a) * R * .8], [0, Math.sin(a), Math.cos(a)]];
      }));
      // the ribbon (black over red) runs across in front of the type line; the head rides on a rail
      const y0 = this.deskY, top = R - 1.2;
      const ribbon = boxMesh(gl, [-70, top - 6, 2.2], [W + 70, top, 2.6]);
      const hy0 = top - 12.5, hy1 = top - 1.2;
      const typeHead = gridMesh(gl, 40, 1, (u, v) => {
        const a = u * Math.PI * 2, y = hy0 + v * (hy1 - hy0);
        return [[Math.sin(a) * 4.6, y, 9 + Math.cos(a) * 4.6], [Math.sin(a), 0, Math.cos(a)]];
      });
      const cap = gridMesh(gl, 40, 2, (u, v) => {
        const a = u * Math.PI * 2, r = 4.6 * Math.min(1, v * 1.15), y = hy1 + (v > .87 ? 0 : .4 * (1 - v));
        return [[Math.sin(a) * r, y, 9 + Math.cos(a) * r], v3.norm([Math.sin(a) * .25 * v, 1, Math.cos(a) * .25 * v])];
      });
      const stem = gridMesh(gl, 16, 1, (u, v) => {
        const a = u * Math.PI * 2, y = y0 - 1 + v * (hy0 - y0 + 1);
        return [[Math.sin(a) * 1.6, y, 9 + Math.cos(a) * 1.6], [Math.sin(a), 0, Math.cos(a)]];
      });
      this.typeY = hy0;
      const carriage = boxMesh(gl, [-9, y0 - 4, 3], [9, y0 + 1.5, 20]);
      const rail = gridMesh(gl, 2, 16, (u, v) => {
        const a = v * Math.PI * 2, x = -70 + u * (W + 140);
        return [[x, y0 + 2 + Math.sin(a) * 2.4, 30 + Math.cos(a) * 2.4], [0, Math.sin(a), Math.cos(a)]];
      });
      this.parts = [
        { mesh: roller, col: [.010, .010, .011], rough: .45, metal: 0 },
        ...knobs.map(mesh => ({ mesh, col: [.02, .02, .022], rough: .35, metal: .4 })),
        { mesh: rail, col: [.22, .23, .25], rough: .2, metal: 1 },
        { mesh: ribbon, col: [.012, .011, .012], col2: [.32, .018, .016], split: top - 3, rough: .55, metal: 0 },
        { mesh: carriage, col: [.045, .048, .052], rough: .5, metal: .3, head: true },
        { mesh: stem, col: [.3, .31, .33], rough: .25, metal: 1, head: true, strike: true },
        { mesh: typeHead, col: [.36, .37, .4], rough: .2, metal: 1, head: true, strike: true, type: true },
        { mesh: cap, col: [.36, .37, .4], rough: .2, metal: 1, head: true, strike: true },
      ];
    }
  }
  /** Uploads the page (a canvas); mipmaps for the depth of field. */
  page(cv) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.pagePx = [cv.width, cv.height];
  }
  _view() {
    const c = this.camera, V = M.lookAt(c.eye, c.at, [0, 1, 0]), P = M.persp(c.fov, this.w / this.h, 5, 20000);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  /** A point of the page (mm in sheet space, from shape()) in frame pixels. */
  project(p) {
    const { VP } = this._view(), q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h];
  }
  _light(p) {
    const gl = this.gl, u = p.u, c = this.camera, L = this.lamp;
    gl.uniform3fv(u.uEye, c.eye); gl.uniform3fv(u.uLamp, L.pos); gl.uniform3fv(u.uLampCol, L.col);
    gl.uniform3fv(u.uLampAim, L.aim); gl.uniform1f(u.uCone, L.cone);
    gl.uniform3fv(u.uFillDir, L.fill.dir); gl.uniform3fv(u.uFillCol, L.fill.col); gl.uniform3fv(u.uAmb, L.amb);
    const focus = c.focus ?? v3.len(v3.sub(c.at, c.eye));
    gl.uniform1f(u.uFocus, focus); gl.uniform1f(u.uAperture, (c.aperture ?? 12) * this.h / 1080);
  }
  /**
   * scroll = [scale, offset]: which part of the page texture the sheet shows (v' = v × scale + offset).
   * head: the print head's x (mm) on the platen; strike: 0..1, how hard the type hits right now.
   */
  render({ scroll = [1, 0], grade = {}, time = 0, head = 0, strike = 0 } = {}) {
    const gl = this.gl, { VP } = this._view();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
    { const p = this.P.desk, u = p.u; gl.useProgram(p); this._light(p);
      gl.uniformMatrix4fv(u.uInvVP, false, M.invert(VP)); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform2f(u.uRes, this.w, this.h);
      gl.uniform3fv(u.uDeskCol, this.deskCol); gl.uniform4fv(u.uSheet, this.sheetRect); gl.uniform1f(u.uDeskY, this.deskY);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.depthFunc(gl.LEQUAL);
    for (const part of [...this.parts, ...(this.extra || [])]) {
      if (part.hide) continue;
      const p = this.P.solid, u = p.u; gl.useProgram(p); this._light(p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCol, part.col); gl.uniform3fv(u.uCol2, part.col2 ?? part.col);
      gl.uniform1f(u.uSplit, part.split ?? -1e9); gl.uniform1f(u.uRough, part.rough); gl.uniform1f(u.uMetal, part.metal);
      if (part.off) gl.uniform3fv(u.uOff, part.off);
      else gl.uniform3f(u.uOff, part.head ? head : 0, 0, part.strike ? -1.6 * strike : 0);
      gl.uniform1f(u.uType, part.type ? this.typeY : 0);
      gl.bindVertexArray(part.mesh.vao); gl.drawElements(gl.TRIANGLES, part.mesh.count, gl.UNSIGNED_INT, 0);
    }
    if (this.sheet) {
      const p = this.P.sheet, u = p.u; gl.useProgram(p); this._light(p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uOff, 0, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uPaper, 0);
      gl.uniform2f(u.uPaperPx, this.pagePx?.[0] ?? 1, this.pagePx?.[1] ?? 1); gl.uniform2f(u.uScroll, scroll[0], scroll[1]);
      gl.bindVertexArray(this.sheet.vao); gl.drawElements(gl.TRIANGLES, this.sheet.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
    this.post.resolve(this.ms);
    this.post.finish({ bloom: .25, thresh: 1.2, knee: .5, grain: .045, vig: .55, seed: Math.floor(time * 30), sat: .9, ...grade });
  }
}
