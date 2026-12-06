// The map renderer: a small WebGL2 forward renderer for a globe and the things drawn on it. The sky (or
// space) first, then the solid world (sea, land tiles, pins, ships) with the sun's soft shadow, then the
// light drawn on (routes, rings, city lights, the atmosphere) added on top, multisampled; then focus
// blur, bloom and the grade. Every frame is a pure function of the state set before render().
// From this project's data-sculpture renderer (presets/data-sculpture/kit/engine.js), which came from its
// brick-toy and glass-product renderers.
import { M, v3, lin } from './m.js';
import * as S from './shaders.js';

// pos 3, normal 3, colour 4 (linear rgb, alpha), material 4 (rough, kind, across, flags)
export const STRIDE = 14;
const INST = 24; // floats per instance: matrix 16, tint 4, extra 4

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 2048;
    this.items = [];
    this.camera = { eye: [0, 0, 300], at: [0, 0, 0], up: [0, 1, 0], fov: .5, near: 1, far: 2000, focus: 0, blur: 0 };
    // the sun: its direction (toward it), colour, the part of the world its shadow map covers
    this.sun = { dir: [-.5, .4, .7], color: [2.2, 2, 1.75], on: 1, center: [0, 0, 100], radius: 20, tan: .012, shadow: true };
    this.env = {
      zenith: lin('#1b3346'), horizon: lin('#c9a983'), space: 1, spaceCol: lin('#070b10'), up: [0, 1, 0], haze: 0,
      lineKm: 2, lines: 1, atm: [.35, .62, 1.1], deep: lin('#0b2232'), mid: lin('#123b4b'), shallow: lin('#2f6f72'), joint: lin('#121a1c'), time: 0, glow: 1, R: 100,
    };
    this.grade = { exp: 1, bloom: .08, thresh: 1.1, knee: .6, sat: 1.04, contrast: 1.04, vig: .25, fade: 1, fadeTo: [0, 0, 0], lift: [0, 0, 0], gain: [1, 1, 1] };
    this.clear = [0, 0, 0];
    this.coast = { tex: null, texR: null, win: [0, 0, 0, 0], on: 0 };
    this._programs();
    this._targets();
    this.vaoFull = gl.createVertexArray();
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
      coc: this._prog(S.VS_FULL, S.FS_COC, 'coc'), dof: this._prog(S.VS_FULL, S.FS_DOF, 'dof'),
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
    this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, gl.NEAREST);
    this.shadowFbo = this._fbo(null, this.shadowTex);
    const cmp = this.sCmp = gl.createSampler();
    gl.samplerParameteri(cmp, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.samplerParameteri(cmp, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const raw = this.sRaw = gl.createSampler();
    gl.samplerParameteri(raw, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.samplerParameteri(raw, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.samplerParameteri(raw, gl.TEXTURE_COMPARE_MODE, gl.NONE);
    for (const s of [cmp, raw]) { gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, HDR, w, h);
    const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.DEPTH_COMPONENT24, w, h);
    this.msFbo = this._fbo(c, d, true);
    this.scene = this._tex(HDR, w, h);
    this.depth = this._tex(gl.DEPTH_COMPONENT24, w, h, gl.NEAREST);
    this.sceneFbo = this._fbo(this.scene, this.depth);
    const hw = w >> 1, hh = h >> 1;
    this.cocT = this._tex(gl.RGBA16F, hw, hh); this.cocF = this._fbo(this.cocT);
    this.dofT = this._tex(gl.RGBA16F, hw, hh); this.dofF = this._fbo(this.dofT);
    this.bloomL = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { const t = this._tex(HDR, bw, bh); this.bloomL.push({ t, f: this._fbo(t, null), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
  }
  // The coast maps the sea and the land read: a whole-world one (equirectangular, RGBA: land cover, the
  // square root of the distance to the coast over 1600 km, mountain ranges, deserts) and, optionally, a
  // sharper one for a box [lon0, lat0, lon1, lat1].
  coastMaps(global, gw, gh, region = null, rw = 0, rh = 0, win = null) {
    const gl = this.gl;
    const up = (data, w, h, wrap) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.coast.tex = up(global, gw, gh, true);
    if (region) { this.coast.texR = up(region, rw, rh, false); this.coast.win = win; this.coast.on = 1; }
  }

  // ------------------------------------------------------------ resources
  _vao(geo, dynamic = 0, dynIdx = 0) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    if (dynamic) gl.bufferData(gl.ARRAY_BUFFER, dynamic * STRIDE * 4, gl.DYNAMIC_DRAW); else gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    if (dynamic) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, dynIdx * 4, gl.DYNAMIC_DRAW); else gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vb, ib, count: dynamic ? 0 : geo.idx.length };
  }
  // A mesh. pass: 'sky' (first, no depth), 'main' (solid) or 'add' (light, added, after the solid
  // world). cast: in the sun's shadow map; cull: back faces away; tint: [r, g, b, a] for the whole mesh.
  mesh(geo, o = {}) {
    if (!geo.idx.length) return { visible: false, model: M.id(), set() {}, tint: [1, 1, 1, 1] };
    const m = { ...this._vao(geo), model: M.id(), visible: true, pass: o.pass || 'main', cast: o.cast ?? false, cull: o.cull ?? true, inst: null, seed: o.seed ?? 0, tint: o.tint || [1, 1, 1, 1] };
    this.items.push(m); return m;
  }
  // A mesh whose shape changes every frame: update(geo) uploads it (up to cap vertices, 2 cap indices).
  dynamic(cap, o = {}) {
    const gl = this.gl, r = this._vao(null, cap, cap * 2);
    const m = { ...r, model: M.id(), visible: true, pass: o.pass || 'add', cast: o.cast ?? false, cull: o.cull ?? false, inst: null, seed: o.seed ?? 0, tint: o.tint || [1, 1, 1, 1] };
    m.update = geo => {
      const nv = Math.min(cap, geo.data.length / STRIDE), ni = Math.min(cap * 2, geo.idx.length);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(geo.data.slice(0, nv * STRIDE)));
      const idx = new Uint32Array(ni); for (let i = 0; i < ni; i++) idx[i] = Math.min(geo.idx[i], nv - 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, idx);
      m.count = ni;
    };
    this.items.push(m); return m;
  }
  // Many copies of one shape: set(list) per frame with {m, tint, x}.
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
        const it = list[i], o2 = i * INST, mm = it.m, tn = it.tint || [1, 1, 1, 1], x = it.x || [0, 0, 0, 0];
        for (let k = 0; k < 16; k++) buf[o2 + k] = mm[k];
        for (let k = 0; k < 4; k++) { buf[o2 + 16 + k] = tn[k] ?? 1; buf[o2 + 20 + k] = x[k] ?? 0; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * INST));
      m.inst.n = n;
    };
    m.set([]);
    return m;
  }

  // ------------------------------------------------------------ frame
  _view() {
    const c = this.camera, aspect = this.w / this.h;
    const V = M.lookAt(c.eye, c.at, c.up || [0, 1, 0]);
    const P = M.persp(c.fov, aspect, c.near, c.far);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  _sunVP() {
    const s = this.sun, r = s.radius, c = s.center, dir = v3.norm(s.dir);
    const eye = v3.add(c, v3.mul(dir, r * 3));
    const up = Math.abs(dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0];
    const V = M.lookAt(eye, c, up);
    return { VP: M.mul(M.ortho(-r, r, -r, r, r * .5, r * 6), V), dir, range: r * 5.5, rot: [V[0], V[1], V[2], V[4], V[5], V[6], V[8], V[9], V[10]] };
  }
  _drawItems(p, filter) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || !m.count || !filter(m)) continue;
      if (m.inst && !m.inst.n) continue;
      if (m.cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform1f(u.uInst, m.inst ? 1 : 0);
      if (u.uSeed) gl.uniform1f(u.uSeed, m.seed);
      if (u.uTint) gl.uniform4fv(u.uTint, m.tint);
      if (u.uLift) gl.uniform1f(u.uLift, m.lift || 0);
      if (u.uFlow) gl.uniform4fv(u.uFlow, m.flow || [100, 0, 0, 0]);
      if (u.uDraw) gl.uniform2f(u.uDraw, m.draw ? m.draw[0] : -1e9, m.draw ? m.draw[1] : 1e9);
      gl.bindVertexArray(m.vao);
      if (m.inst) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.inst.n);
      else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }
  _full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render() {
    const gl = this.gl, w = this.w, h = this.h, s = this.sun, E = this.env;
    const { VP } = this._view();
    const SS = this._sunVP(), shadowOn = s.on && s.shadow;
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
    // 1. the sun's shadow map
    if (shadowOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT);
      const p = this.P.depth; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, SS.VP);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
      this._drawItems(p, m => m.cast && m.pass === 'main');
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. sky, world, light into the multisampled frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(this.clear[0], this.clear[1], this.clear[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    {
      const p = this.P.main, u = p.u; gl.useProgram(p);
      const s3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
      const s1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSVP, false, SS.VP);
      if (u.uKeyRot) gl.uniformMatrix3fv(u.uKeyRot, false, SS.rot);
      s3('uEye', this.camera.eye); s3('uSunDir', SS.dir); s3('uSunCol', s.on ? s.color : [0, 0, 0]); s1('uSunOn', shadowOn ? 1 : 0);
      s3('uZenith', E.zenith); s3('uHorizon', E.horizon); s3('uUp', E.up); s3('uSpaceCol', E.spaceCol); s1('uSpace', E.space);
      s3('uAtm', E.atm); s3('uDeep', E.deep); s3('uMid', E.mid); s3('uShallow', E.shallow); s3('uJoint', E.joint);
      s1('uHaze', E.haze); if (u.uSpot) gl.uniform4fv(u.uSpot, E.spot || [0, 0, 0, 0]); s1('uFocus', this.camera.focus || v3.len(v3.sub(this.camera.at, this.camera.eye))); s1('uLineKm', E.lineKm); s1('uLines', E.lines); s1('uTime', E.time); s1('uR', E.R); s1('uGlow', E.glow); s1('uNOff', s.radius * .004);
      if (u.uShadowP) gl.uniform4f(u.uShadowP, 1 / this.shadowSize, SS.range, s.radius, s.tan);
      if (u.uWin) gl.uniform4fv(u.uWin, this.coast.win); s1('uWinOn', this.coast.on);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(0, this.sCmp); gl.uniform1i(u.uShadow, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(1, this.sRaw); gl.uniform1i(u.uShadowRaw, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.coast.tex); gl.uniform1i(u.uCoast, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.coast.texR || this.coast.tex); gl.uniform1i(u.uCoastR, 3);
      // the sky behind everything
      gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
      this._drawItems(p, m => m.pass === 'sky');
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      this._drawItems(p, m => m.pass === 'main');
      // light, added
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      this._drawItems(p, m => m.pass === 'add');
      gl.disable(gl.BLEND); gl.depthMask(true);
      for (let i = 0; i < 2; i++) gl.bindSampler(i, null);
    }
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    // 3. resolve
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // 4. focus blur
    const cam = this.camera, sc = h / 1080, hw = w >> 1, hh = h >> 1;
    const lens = [cam.near, cam.far, cam.focus || v3.len(v3.sub(cam.at, cam.eye)), (cam.blur || 0) * sc], maxC = 22 * sc;
    const dofOn = (cam.blur || 0) > .05;
    if (dofOn) {
      { const p = this.P.coc; gl.useProgram(p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.uniform1i(p.u.uDepth, 1);
        gl.uniform2f(p.u.uPx, 1 / w, 1 / h); gl.uniform4fv(p.u.uLens, lens); gl.uniform1f(p.u.uMaxC, maxC);
        this._full(p, this.cocF, hw, hh); }
      { const p = this.P.dof; gl.useProgram(p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cocT); gl.uniform1i(p.u.uSrc, 0);
        gl.uniform2f(p.u.uPx, 1 / hw, 1 / hh); gl.uniform1f(p.u.uR, maxC * .5);
        this._full(p, this.dofF, hw, hh); }
    }
    // 5. bloom
    const g = this.grade, B = this.bloomL;
    gl.activeTexture(gl.TEXTURE0);
    { const p = this.P.pre; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, dofOn ? this.dofT : this.scene); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, .5 / w, .5 / h); gl.uniform1f(p.u.uKnee, g.knee); gl.uniform1f(p.u.uThresh, g.thresh); this._full(p, B[0].f, B[0].w, B[0].h); }
    for (let i = 1; i < B.length; i++) { const p = this.P.down; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i - 1].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i - 1].w, 1 / B[i - 1].h); this._full(p, B[i].f, B[i].w, B[i].h); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = B.length - 1; i > 0; i--) { const p = this.P.up; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i].w, 1 / B[i].h); this._full(p, B[i - 1].f, B[i - 1].w, B[i - 1].h); }
    gl.disable(gl.BLEND);
    // 6. tone, grade, out
    {
      const p = this.P.final; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.uniform1i(p.u.uBloom, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.dofT); gl.uniform1i(p.u.uDof, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.uniform1i(p.u.uDepth, 3);
      gl.uniform2f(p.u.uRes, w, h); gl.uniform1f(p.u.uExp, g.exp); gl.uniform1f(p.u.uBloomK, g.bloom / Math.max(1, B.length - 1) * 2);
      gl.uniform1f(p.u.uSat, g.sat); gl.uniform1f(p.u.uContrast, g.contrast); gl.uniform1f(p.u.uVig, g.vig); gl.uniform1f(p.u.uFade, g.fade);
      gl.uniform3fv(p.u.uFadeTo, g.fadeTo); gl.uniform3fv(p.u.uLift, g.lift); gl.uniform3fv(p.u.uGain, g.gain);
      gl.uniform4fv(p.u.uLens, lens); gl.uniform1f(p.u.uMaxC, maxC); gl.uniform1f(p.u.uDofOn, dofOn ? 1 : 0);
      this._full(p, null, w, h);
      gl.activeTexture(gl.TEXTURE0);
    }
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  // Where a world point lands in the frame, in pixels; z > 1 is behind the camera.
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
}
