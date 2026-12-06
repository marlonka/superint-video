// The diorama renderer: a small WebGL2 forward renderer for a Memphis-design world on a floating plinth.
// One sun with a soft shadow map, flat colour lit in two tones (a lit side and a cool shadow side),
// patterns painted on every surface in its own coordinates (dots, stripes, squiggles, terrazzo...),
// seasons as uniforms (leaves, ground, water, snow), and ink outlines found in the frame from depth and
// normals. Every frame is a pure function of the time and the state set before render().
// From this project's brick-toy renderer (presets/brick-toy/kit/engine.js), with a second render target
// for the outlines and without the sky and the bloom.
import { M, v3, lin } from './m.js';
import * as S from './shaders.js';

// pos 3, normal 3, colour 4 (linear rgb, ao), pattern 4 (ink rgb, id), surface 4 (u, v, scale, flags),
// grow 4 (anchor xyz, t0), grow2 4 (t1, mode, sway, phase): shapes.js writes vertices in this layout
export const STRIDE = 26;
const INST = 24; // floats per instance: matrix 16, tint 4, timing 4

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 2048; this.shadowSoft = o.soft ?? 1.6;
    this.items = [];
    this.time = 0;
    this.camera = { eye: [0, 10, 20], at: [0, 0, 0], up: [0, 1, 0], fov: .5, near: .3, far: 600 };
    this.sun = { dir: v3.norm([.5, .7, .3]), center: [0, 0, 0], radius: 24 };
    // the look: set per frame from the season (world.js)
    this.look = {
      back: lin('#fde8ef'), back2: lin('#f7cfe0'), dot: 3.4,
      light: [1, 1, 1], shade: lin('#a99ccc'), ao: lin('#8e7fb4'),
      ground: lin('#bfe8c9'), ground2: lin('#a3dcb3'), field: lin('#bfe8a0'), field2: lin('#9fd47f'),
      water: lin('#7cc8f0'), water2: lin('#ffffff'), ice: 0, iceCol: lin('#d8ecfa'),
      leaf: [lin('#ff9ec7'), lin('#a7e08f'), lin('#ffd1e3')], leaf2: [lin('#ffffff'), lin('#7cc46a'), lin('#ff9ec7')],
      snow: 0, snowCol: lin('#fbfaff'), snowCol2: lin('#e4e0fa'),
      pal: ['#ff8fb1', '#ffd23f', '#5fd3b3', '#3d5afe', '#231d2e', '#ff6b5b'].map(lin),
      seasonK: [1, 0, 0, 0], wind: [1, 0, .3],
    };
    this.grade = { exp: 1, sat: 1, contrast: 1, fade: 1, fadeCol: [1, 1, 1], ink: lin('#231d2e'), line: 1.3, inkK: 1 };
    this.rise = 2.5;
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
      back: this._prog(S.VS_FULL, S.FS_BACK, 'back'), final: this._prog(S.VS_FULL, S.FS_FINAL, 'final'),
    };
  }
  _tex(ifmt, w, h, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter ?? gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter ?? gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  _fbo(colors, depth, rb) {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => {
      if (rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, c);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0);
    });
    if (depth) {
      if (rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    }
    if (!colors.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    else gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer ' + s);
    return f;
  }
  _targets() {
    const gl = this.gl, w = this.w, h = this.h, HDR = gl.R11F_G11F_B10F, ND = gl.RGBA16F;
    // shadow map of the sun
    const st = this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.bindTexture(gl.TEXTURE_2D, st);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = this._fbo([], st);
    // multisampled frame: colour, and normal + depth for the outlines; both resolved into textures
    const rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, f, w, h); return r; };
    this.msFbo = this._fbo([rb(HDR), rb(ND)], rb(gl.DEPTH_COMPONENT24), true);
    this.scene = this._tex(HDR, w, h); this.sceneFbo = this._fbo([this.scene], null);
    this.nd = this._tex(ND, w, h, gl.NEAREST); this.ndFbo = this._fbo([this.nd], null);
  }

  // ------------------------------------------------------------ resources
  _vao(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4, 4, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length };
  }
  // A mesh: static by default; set .model to move it, .visible to hide it.
  mesh(geo, o = {}) {
    if (!geo.idx.length) return { visible: false, model: M.id(), set() {} };
    const m = { ...this._vao(geo), model: M.id(), visible: true, cast: o.cast ?? true, cull: o.cull ?? true, late: o.late ?? false, inst: null };
    this.items.push(m); return m;
  }
  // Many copies of one shape: set(list) per frame with {m, tint, t0, t1, sway, phase}.
  instances(geo, cap, o = {}) {
    const gl = this.gl, m = this.mesh(geo, o);
    if (!m.vao) return m;
    gl.bindVertexArray(m.vao);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, cap * INST * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(7 + i); gl.vertexAttribPointer(7 + i, 4, gl.FLOAT, false, INST * 4, i * 16); gl.vertexAttribDivisor(7 + i, 1); }
    gl.bindVertexArray(null);
    const buf = new Float32Array(cap * INST);
    m.inst = { buf: ib, n: 0 };
    m.set = list => {
      const n = Math.min(cap, list.length);
      for (let i = 0; i < n; i++) {
        const it = list[i], o2 = i * INST, mm = it.m, tn = it.tint || [1, 1, 1, 1];
        for (let k = 0; k < 16; k++) buf[o2 + k] = mm[k];
        buf[o2 + 16] = tn[0]; buf[o2 + 17] = tn[1]; buf[o2 + 18] = tn[2]; buf[o2 + 19] = tn[3] ?? 1;
        buf[o2 + 20] = it.t0 ?? -1; buf[o2 + 21] = it.t1 ?? -1; buf[o2 + 22] = it.sway ?? 0; buf[o2 + 23] = it.phase ?? 0;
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
    const P = c.ortho ? M.ortho(-c.ortho * aspect, c.ortho * aspect, -c.ortho, c.ortho, c.near, c.far) : M.persp(c.fov, aspect, c.near, c.far);
    // a sideways lens shift keeps a subject off-centre without turning the camera
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  _sunVP() {
    const s = this.sun, r = s.radius, c = s.center;
    const eye = v3.add(c, v3.mul(v3.norm(s.dir), r * 2.5));
    const up = Math.abs(s.dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0];
    return M.mul(M.ortho(-r, r, -r, r, r * .5, r * 4.5), M.lookAt(eye, c, up));
  }
  _common(p, VP, V) {
    const gl = this.gl, u = p.u, L = this.look;
    const set3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
    const set1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VP);
    if (u.uV && V) gl.uniformMatrix4fv(u.uV, false, V);
    set1('uTime', this.time); set1('uRise', this.rise);
    set3('uEye', this.camera.eye); set3('uSunDir', v3.norm(this.sun.dir));
    set3('uLight', L.light); set3('uShade', L.shade); set3('uAoCol', L.ao);
    set3('uGround', L.ground); set3('uGround2', L.ground2); set3('uField', L.field); set3('uField2', L.field2);
    set3('uWater', L.water); set3('uWater2', L.water2); set1('uIce', L.ice); set3('uIceCol', L.iceCol);
    set1('uSnow', L.snow); set3('uSnowCol', L.snowCol); set3('uSnowCol2', L.snowCol2); set3('uWind', L.wind);
    if (u.uLeaf) gl.uniform3fv(u.uLeaf, L.leaf.flat());
    if (u.uLeaf2) gl.uniform3fv(u.uLeaf2, L.leaf2.flat());
    if (u.uPal) gl.uniform3fv(u.uPal, L.pal.flat());
    if (u.uSeasonK) gl.uniform1fv(u.uSeasonK, L.seasonK);
  }
  _drawItems(p, late = null) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || (late !== null && m.late !== late)) continue;
      if (m.inst && !m.inst.n) continue;
      if (m.cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform1f(u.uInst, m.inst ? 1 : 0);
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
  render(t) {
    const gl = this.gl, w = this.w, h = this.h, L = this.look;
    this.time = t;
    const { V, VP } = this._view();
    const SVP = this._sunVP();
    // 1. the sun's shadow (casters only)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    {
      const p = this.P.depth; gl.useProgram(p); this._common(p, SVP);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      const keep = this.items.map(m => m.visible);
      this.items.forEach(m => { if (!m.cast) m.visible = false; });
      this._drawItems(p);
      this.items.forEach((m, i) => { m.visible = keep[i]; });
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. the backdrop, then the world, into the multisampled frame (colour + normal/depth)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 1, 6e4]); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    {
      const p = this.P.back; gl.useProgram(p);
      gl.uniform2f(p.u.uRes, w, h); gl.uniform3fv(p.u.uBack, L.back); gl.uniform3fv(p.u.uBack2, L.back2); gl.uniform1f(p.u.uDot, L.dot);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    {
      const p = this.P.main; gl.useProgram(p); this._common(p, VP, V);
      gl.uniformMatrix4fv(p.u.uSVP, false, SVP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(p.u.uShadow, 0);
      gl.uniform1f(p.u.uShadowTex, this.shadowSize / this.shadowSoft);
      this._drawItems(p, false);
      // late things (falling petals, snow) draw colour only: no outlines round them
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      this._drawItems(p, true);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    // 3. resolve the samples: colour, then normal + depth
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo);
    gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.ndFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // 4. ink outlines, tone, grade, out
    {
      const g = this.grade, p = this.P.final; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.nd); gl.uniform1i(p.u.uND, 1);
      gl.uniform2f(p.u.uRes, w, h); gl.uniform1f(p.u.uExp, g.exp); gl.uniform1f(p.u.uSat, g.sat); gl.uniform1f(p.u.uContrast, g.contrast);
      gl.uniform1f(p.u.uFade, g.fade); gl.uniform3fv(p.u.uFadeCol, g.fadeCol);
      gl.uniform3fv(p.u.uInk, g.ink); gl.uniform1f(p.u.uLine, g.line * Math.min(w, h) / 1080); gl.uniform1f(p.u.uInkK, g.inkK);
      this._full(p, null, w, h);
    }
    // the frame is done when a pixel can be read back (a stale frame was captured otherwise)
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  // Where a world point lands in the frame, in pixels (for labels and actors).
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
}
