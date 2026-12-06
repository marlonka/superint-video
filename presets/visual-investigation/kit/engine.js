// The renderer: a small WebGL2 forward renderer that films one world from several cameras in one
// frame. Each view gets a rectangle of the frame, its own camera (perspective or straight down)
// and its own look (a security camera, a phone, a dashcam, a drone): the world is drawn into a
// multisampled HDR target, resolved, bloomed and graded into the view's rectangle. Outside the
// views the canvas stays transparent, so the desk behind it shows. One sun with a shadow map, a
// sky, up to 24 lamps, fog, particles (smoke and light). Every frame is a pure function of the
// state set before it. After this project's simulation renderer (presets/simulation/kit/engine.js).
import { M, v3, lin, clamp } from './m.js';
import * as S from './shaders.js';

// vertex: pos 3, normal 3, colour 4 (linear rgb, ao), material 4 (rough, kind, p1, p2)
export const STRIDE = 14;
const INST = 24; // matrix 16, tint 4, extra 4 (seed, glow, -, -)
const PART = 12; // position 3, size 1, colour 4, extra 4 (spin, kind, seed, stretch)

/** The camera's look: every value a view's `look` may set, at its neutral setting. */
export const NEUTRAL = {
  exp: 1, bloom: .05, thresh: 1.4, knee: .5, sat: 1, con: 1, vig: .2, mono: 0, noise: 0, lines: 0,
  barrel: 0, fill: 1, soft: 0, sharp: 0, freeze: 0, ca: 0, pix: 0, fade: 1, black: 0,
  tint: [1, 1, 1], lift: [0, 0, 0], fadeTo: [0, 0, 0], clip: null,
};

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 2048;
    this.items = [];
    this.rev = 0;
    // the world's light: the sun (towards it), the sky, fog, how much of the town is lit, wet ground
    this.sun = { dir: v3.norm([.4, .5, .3]), color: [3, 2.8, 2.5] };
    this.sky = { top: lin('#5d7fa8'), hor: lin('#b8c4d0'), ground: lin('#40403c') };
    this.fog = { color: lin('#9aa6b0'), density: .002, height: .02 };
    this.night = 0; this.wet = 0; this.cloud = .4; this.time = 0;
    this.lamps = [];
    this.shadow = { center: [0, 0, 0], radius: 80 };
    this.parts = [];
    this._programs();
    this._targets();
    this._particleBuffers();
    this.vaoFull = gl.createVertexArray();
    this.shadowKey = ''; this.SVP = M.id(); this.shadowOn = false;
  }

  // ------------------------------------------------------------ setup
  _prog(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader ${name}: ${gl.getShaderInfoLog(s)}`); return s; };
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program ${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); }
    p.u = u; return p;
  }
  _programs() {
    this.P = {
      main: this._prog(S.VS_MAIN, S.FS_MAIN, 'main'), depth: this._prog(S.VS_DEPTH, S.FS_DEPTH, 'depth'),
      sky: this._prog(S.VS_FULL, S.FS_SKY, 'sky'), part: this._prog(S.VS_PART, S.FS_PART, 'particles'),
      pre: this._prog(S.VS_FULL, S.FS_PRE, 'pre'), down: this._prog(S.VS_FULL, S.FS_DOWN, 'down'), up: this._prog(S.VS_FULL, S.FS_UP, 'up'),
      final: this._prog(S.VS_FULL, S.FS_FINAL, 'final'),
    };
  }
  _tex(ifmt, w, h, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter ?? gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter ?? gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  _fbo(color, depth, rb) {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (rb) {
      if (color) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    } else {
      if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    }
    if (!color) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer ' + s);
    return f;
  }
  _targets() {
    const gl = this.gl, w = this.w, h = this.h, HDR = gl.R11F_G11F_B10F;
    this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = this._fbo(null, this.shadowTex);
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, HDR, w, h);
    const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.DEPTH_COMPONENT24, w, h);
    this.msFbo = this._fbo(c, d, true);
    this.scene = this._tex(HDR, w, h);
    this.sceneFbo = this._fbo(this.scene, null);
    this.bloomL = [];
    let bw = Math.ceil(w / 2), bh = Math.ceil(h / 2);
    for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { const t = this._tex(HDR, bw, bh); this.bloomL.push({ t, f: this._fbo(t, null), w: bw, h: bh }); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
  }
  _particleBuffers() {
    const gl = this.gl;
    this.vaoP = gl.createVertexArray(); gl.bindVertexArray(this.vaoP);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    this.pCap = 4000;
    this.pBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferData(gl.ARRAY_BUFFER, this.pCap * PART * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, PART * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    gl.bindVertexArray(null);
    this.pData = new Float32Array(this.pCap * PART);
  }

  // ------------------------------------------------------------ resources
  _vao(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length };
  }
  /** A mesh, static unless .model is set. o.cast: it throws a shadow; o.cull: back faces culled. */
  mesh(geo, o = {}) {
    if (!geo.idx.length) return { visible: false, model: M.id(), set() {} };
    const m = { ...this._vao(geo), model: M.id(), visible: true, cast: o.cast ?? true, cull: o.cull ?? true, inst: null };
    this.items.push(m); return m;
  }
  /** Many copies of one shape: set(list) per frame with {m, tint, seed, glow}. */
  instances(geo, cap, o = {}) {
    const gl = this.gl, m = this.mesh(geo, o);
    if (!m.vao) return m;
    gl.bindVertexArray(m.vao);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, cap * INST * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, INST * 4, i * 16); gl.vertexAttribDivisor(4 + i, 1); }
    gl.bindVertexArray(null);
    const buf = new Float32Array(cap * INST);
    m.inst = { buf: ib, n: 0 };
    m.set = list => {
      const n = Math.min(cap, list.length);
      for (let i = 0; i < n; i++) {
        const it = list[i], o2 = i * INST, mm = it.m, tn = it.tint || [1, 1, 1, 1];
        for (let k = 0; k < 16; k++) buf[o2 + k] = mm[k];
        buf[o2 + 16] = tn[0]; buf[o2 + 17] = tn[1]; buf[o2 + 18] = tn[2]; buf[o2 + 19] = tn[3] ?? 1;
        buf[o2 + 20] = it.seed ?? 0; buf[o2 + 21] = it.glow ?? 0; buf[o2 + 22] = 0; buf[o2 + 23] = 0;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * INST));
      m.inst.n = n; this.rev++;
    };
    m.set([]);
    return m;
  }

  // ------------------------------------------------------------ frame
  /** Starts a frame: the canvas is cleared to transparent. */
  begin(time = 0) {
    const gl = this.gl;
    this.time = time;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return this;
  }
  _shadowPass() {
    // by night the moon is too faint for shadows worth a pass of their own
    this.shadowOn = Math.max(...this.sun.color) > .15;
    if (!this.shadowOn) return;
    const s = this.shadow, sun = v3.norm(this.sun.dir);
    const key = `${sun.map(v => v.toFixed(4))}|${s.center.map(v => v.toFixed(2))}|${s.radius}|${this.rev}`;
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const gl = this.gl, r = s.radius, c = s.center;
    const eye = v3.add(c, v3.mul(sun, r * 3));
    const up = Math.abs(sun[1]) > .98 ? [0, 0, -1] : [0, 1, 0];
    this.SVP = M.mul(M.ortho(-r, r, -r, r, r * .2, r * 6), M.lookAt(eye, c, up));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    const p = this.P.depth; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, this.SVP);
    this._drawItems(p, m => m.cast, true);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.shadowTexel = 1 / this.shadowSize;
  }
  _drawItems(p, filter, noCull) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || !filter(m)) continue;
      if (m.inst && !m.inst.n) continue;
      if (m.cull && !noCull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform1f(u.uInst, m.inst ? 1 : 0);
      gl.bindVertexArray(m.vao);
      if (m.inst) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.inst.n);
      else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
  _full(p, fbo, x, y, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(x, y, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * The camera of a view: {eye, at, up, fov (vertical, rad), near, far, roll, shift [x, y],
   * ortho (half height in metres: a camera looking straight down)} for a view w × h px.
   */
  camera(cam, w, h) {
    const fwd = v3.norm(v3.sub(cam.at, cam.eye));
    let up = cam.up || (Math.abs(fwd[1]) > .97 ? [0, 0, -1] : [0, 1, 0]);
    if (cam.roll) { const r = v3.norm(v3.cross(fwd, up)); up = v3.add(v3.mul(up, Math.cos(cam.roll)), v3.mul(r, Math.sin(cam.roll))); }
    const V = M.lookAt(cam.eye, cam.at, up);
    let P;
    if (cam.ortho) { const hh = cam.ortho, hw = hh * w / h; P = M.ortho(-hw, hw, -hh, hh, cam.near ?? 1, cam.far ?? 2000); }
    else P = M.persp(cam.fov ?? .8, w / h, cam.near ?? .3, cam.far ?? 2500);
    if (cam.shift) { P[8] -= cam.shift[0] * 2; P[9] -= cam.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V), eye: cam.eye, fwd, up };
  }

  /**
   * Films the world into the rectangle rect [x, y, w, h] (px, from the top left) with camera `cam`
   * and look `look` (see NEUTRAL). Returns the view, for project().
   */
  view(cam, rect, look = {}) {
    const gl = this.gl, W = this.w, H = this.h;
    const [rx, ry, rw, rh] = rect.map(Math.round);
    if (rw < 2 || rh < 2) return null;
    const L = { ...NEUTRAL, ...look };
    const C = this.camera(cam, rw, rh);
    this._shadowPass();
    // 1. the world into the multisampled frame, in its lower left corner
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, rw, rh);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, rw, rh);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const sun = v3.norm(this.sun.dir);
    const common = p => {
      const u = p.u, s3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
      s3('uSun', sun); s3('uSunCol', this.sun.color); s3('uSkyTop', this.sky.top); s3('uSkyHor', this.sky.hor); s3('uGround', this.sky.ground);
      s3('uEye', C.eye);
      if (u.uFog) gl.uniform4f(u.uFog, this.fog.color[0], this.fog.color[1], this.fog.color[2], this.fog.density);
      if (u.uNight) gl.uniform1f(u.uNight, this.night);
      if (u.uTime) gl.uniform1f(u.uTime, this.time);
    };
    // the sky
    { const p = this.P.sky; gl.useProgram(p); common(p); gl.disable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(C.VP)); gl.uniform1f(p.u.uCloud, this.cloud);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    {
      const p = this.P.main, u = p.u; gl.useProgram(p); common(p);
      gl.uniformMatrix4fv(u.uVP, false, C.VP); gl.uniformMatrix4fv(u.uSVP, false, this.SVP);
      gl.uniform1f(u.uWet, this.wet); gl.uniform1f(u.uFogH, this.fog.height); gl.uniform1f(u.uShadowTexel, this.shadowTexel ?? 1 / this.shadowSize);
      gl.uniform1f(u.uShadowOn, this.shadowOn ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 0);
      const n = Math.min(S.NL, this.lamps.length), LP = new Float32Array(S.NL * 4), LC = new Float32Array(S.NL * 4), LD = new Float32Array(S.NL * 4);
      for (let i = 0; i < n; i++) {
        const l = this.lamps[i];
        LP.set([l.pos[0], l.pos[1], l.pos[2], l.range ?? 12], i * 4);
        LC.set([l.color[0], l.color[1], l.color[2], l.dir ? Math.cos(l.outer ?? .6) : -2], i * 4);
        const d = l.dir ? v3.norm(l.dir) : [0, -1, 0];
        LD.set([d[0], d[1], d[2], l.dir ? Math.cos(l.inner ?? .3) : 1], i * 4);
      }
      gl.uniform4fv(u.uLP, LP); gl.uniform4fv(u.uLC, LC); gl.uniform4fv(u.uLD, LD); gl.uniform1i(u.uNL, n);
      this._drawItems(p, () => true);
    }
    // particles: smoke back to front, then light added
    if (this.parts.length) this._particles(C, common);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    // 2. resolve
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, rw, rh, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // 3. bloom over the view's part of the chain
    const B = this.bloomL, sizes = [];
    let vw = Math.ceil(rw / 2), vh = Math.ceil(rh / 2);
    for (let i = 0; i < B.length; i++) { sizes.push([vw, vh]); vw = Math.max(1, Math.ceil(vw / 2)); vh = Math.max(1, Math.ceil(vh / 2)); }
    const levels = sizes.filter(s => s[0] > 4 && s[1] > 4).length;
    gl.activeTexture(gl.TEXTURE0);
    {
      const p = this.P.pre; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
      gl.uniform2f(p.u.uPx, .5 / W, .5 / H); gl.uniform2f(p.u.uScale, rw / W, rh / H); gl.uniform2f(p.u.uMax, (rw - .5) / W, (rh - .5) / H);
      gl.uniform1f(p.u.uKnee, L.knee); gl.uniform1f(p.u.uThresh, L.thresh);
      this._full(p, B[0].f, 0, 0, sizes[0][0], sizes[0][1]);
    }
    for (let i = 1; i < levels; i++) {
      const p = this.P.down, s = B[i - 1]; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(p.u.uSrc, 0);
      gl.uniform2f(p.u.uPx, 1 / s.w, 1 / s.h); gl.uniform2f(p.u.uScale, sizes[i - 1][0] / s.w, sizes[i - 1][1] / s.h); gl.uniform2f(p.u.uMax, (sizes[i - 1][0] - .5) / s.w, (sizes[i - 1][1] - .5) / s.h);
      this._full(p, B[i].f, 0, 0, sizes[i][0], sizes[i][1]);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = levels - 1; i > 0; i--) {
      const p = this.P.up, s = B[i]; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(p.u.uSrc, 0);
      gl.uniform2f(p.u.uPx, 1 / s.w, 1 / s.h); gl.uniform2f(p.u.uScale, sizes[i][0] / s.w, sizes[i][1] / s.h); gl.uniform2f(p.u.uMax, (sizes[i][0] - .5) / s.w, (sizes[i][1] - .5) / s.h);
      this._full(p, B[i - 1].f, 0, 0, sizes[i - 1][0], sizes[i - 1][1]);
    }
    gl.disable(gl.BLEND);
    // 4. the look, into the view's rectangle of the canvas
    {
      const p = this.P.final, u = p.u; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(u.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.uniform1i(u.uBloom, 1);
      gl.uniform2f(u.uScale, rw / W, rh / H); gl.uniform2f(u.uMax, (rw - .5) / W, (rh - .5) / H);
      gl.uniform2f(u.uBMax, (sizes[0][0] - .5) / B[0].w, (sizes[0][1] - .5) / B[0].h);
      gl.uniform2f(u.uRes, rw, rh);
      const f1 = (n, v) => gl.uniform1f(u[n], v);
      f1('uExp', L.exp); f1('uBloomK', L.bloom * 2 / Math.max(1, levels - 1)); f1('uSat', L.sat); f1('uCon', L.con); f1('uVig', L.vig);
      f1('uMono', L.mono); f1('uNoise', L.noise); f1('uLines', L.lines); f1('uBarrel', L.barrel); f1('uFill', L.fill); f1('uSoft', L.soft);
      f1('uSharp', L.sharp); f1('uFreeze', L.freeze); f1('uCA', L.ca); f1('uStep', L.step ?? Math.floor(this.time * 12 + 1e-6) % 997);
      f1('uPix', L.pix); f1('uFade', L.fade); f1('uBlack', L.black);
      gl.uniform3fv(u.uTint, L.tint); gl.uniform3fv(u.uLift, L.lift); gl.uniform3fv(u.uFadeTo, L.fadeTo);
      // texture coordinates of the work targets have their origin at the bottom; the view's rect is from the top
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(rx, H - ry - rh, rw, rh);
      // look.clip [left, top, right, bottom] (0..1 of the view): only that part is shown (a wipe)
      if (L.clip) {
        const [c0, c1, c2, c3] = L.clip.map(v => clamp(v));
        const sx = Math.round(rx + c0 * rw), sw = Math.round(rx + c2 * rw) - sx, sy = Math.round(ry + c1 * rh), sh = Math.round(ry + c3 * rh) - sy;
        gl.enable(gl.SCISSOR_TEST); gl.scissor(sx, H - sy - sh, Math.max(0, sw), Math.max(0, sh));
      }
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
    }
    return { ...C, rect: [rx, ry, rw, rh], barrel: L.barrel, fill: L.fill };
  }

  _particles(C, common) {
    const gl = this.gl, list = this.parts, n = Math.min(this.pCap, list.length);
    const eye = C.eye, smoke = [], light = [];
    for (let i = 0; i < n; i++) (list[i].kind ? light : smoke).push(list[i]);
    smoke.sort((a, b) => v3.len(v3.sub(b.p, eye)) - v3.len(v3.sub(a.p, eye)));
    const all = smoke.concat(light), D = this.pData;
    all.forEach((q, i) => {
      const o = i * PART, c = q.c || [1, 1, 1];
      D[o] = q.p[0]; D[o + 1] = q.p[1]; D[o + 2] = q.p[2]; D[o + 3] = q.size;
      D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2]; D[o + 7] = q.a ?? 1;
      D[o + 8] = q.spin || 0; D[o + 9] = q.kind || 0; D[o + 10] = q.seed || 0; D[o + 11] = q.stretch || 0;
    });
    const p = this.P.part; gl.useProgram(p); common(p);
    const V = C.V, right = [V[0], V[4], V[8]], up = [V[1], V[5], V[9]];
    gl.uniformMatrix4fv(p.u.uVP, false, C.VP); gl.uniform3fv(p.u.uRight, right); gl.uniform3fv(p.u.uUp, up);
    gl.bindVertexArray(this.vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, all.length * PART));
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (smoke.length) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, smoke.length); }
    if (light.length) {
      gl.blendFunc(gl.ONE, gl.ONE);
      // instanced draws start at instance 0: shift the attribute pointers past the smoke
      for (let i = 0; i < 3; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, PART * 4, smoke.length * PART * 4 + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, light.length);
      for (let i = 0; i < 3; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, PART * 4, i * 16);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  /** Clears a rect [x, y, w, h] (px from the top left) of the canvas back to transparent. */
  clearRect([x, y, w, h]) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x), Math.round(this.h - y - h), Math.round(w), Math.round(h));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  }

  /** Waits until the frame is drawn (a stale frame can be captured otherwise). */
  end() {
    const gl = this.gl, px = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }

  /**
   * Where a world point lands in the frame (px from the top left) in view `v`, through its lens:
   * [x, y, depth, visible]. Points behind the camera report visible = false.
   */
  project(p, v) {
    const q = M.point(v.VP, p), [rx, ry, rw, rh] = v.rect;
    let x = q[0] * .5, y = -q[1] * .5;
    if (v.barrel) [x, y] = unbend(x, y, v.barrel, v.fill ?? 1, rw / rh);
    return [rx + (x + .5) * rw, ry + (y + .5) * rh, q[2], q[3] > 0];
  }
}

/**
 * The inverse of the lens bend in FS_FINAL: where a point that the straight picture shows at
 * (x, y) (centred, -.5 to .5) appears in the bent one.
 */
export function unbend(x, y, k, fill, asp) {
  const norm = 1 + k * .25 * (asp * asp + 1) * fill;
  let bx = x, by = y;
  for (let i = 0; i < 12; i++) {
    const r2 = (bx * asp) ** 2 + by ** 2, s = (1 + k * r2) / norm;
    bx = x / s; by = y / s;
  }
  return [bx, by];
}

/** Turns a box [x0, y0, x1, y1] of 8 world corners into the rect it covers in view `v`. */
export function screenBox(E, v, min, max) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true;
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]];
    const s = E.project(p, v);
    if (!s[3]) ok = false;
    x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]);
  }
  return ok ? [x0, y0, x1 - x0, y1 - y0] : null;
}

export { clamp };
