// The mechanism studio renderer: a small WebGL2 forward renderer for machined parts on a paper sweep.
// One big softbox with a soft shadow map (penumbra by blocker distance), a height map of the set seen
// from the ceiling for the occlusion of the room light, instanced parts placed by the scenes,
// multisampled edges, a focus blur, a little bloom, and a neutral grade. New here: up to three section
// planes that cut the parts marked for it (in the shadow too) and show their cut faces, meshes rebuilt
// per frame (springs that compress, a hairspring that breathes), per-part tints, and a character atlas
// for printed flaps and drums. Every frame is a pure function of the state set before render().
// From this project's data-sculpture renderer (presets/data-sculpture/kit/engine.js), itself from the
// brick-toy and glass-product ones.
import { M, v3, lin } from './m.js';
import * as S from './shaders.js';

// pos 3, normal 3, colour 4 (linear rgb, ao), material 4 (rough, kind, groove cell, flags): forms.js
// writes vertices in this layout
export const STRIDE = 14;
const INST = 24; // floats per instance: matrix 16, tint 4, extra 4 (seed, a, b, c: the characters of a flap)

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 2048; this.topSize = o.top ?? 1024;
    this.items = [];
    this.camera = { eye: [0, 300, 800], at: [0, 50, 0], up: [0, 1, 0], fov: .5, near: 20, far: 9000, focus: 0, blur: 0 };
    // section planes [nx, ny, nz, c]: a cut part loses what lies where n·p > c for every plane
    this.clips = [];
    this.hatch = 2.2; this.shadowOffset = .3;
    this.ink = lin('#16181c'); this.flapInk = lin('#f4f1e8'); this.atlasP = [1, 1, 1, 0];
    // the softbox: where it hangs, its colour, the distance at which it gives that colour, its size
    this.key = { pos: [-600, 700, 500], at: [0, 0, 0], color: [3, 2.9, 2.75], on: 1, center: [0, 50, 0], radius: 400, tan: .22 };
    this.fill = { dir: [1, .4, .6], color: [.08, .085, .09] };
    this.room = { paper: lin('#e4ddd1'), ceil: lin('#8d8a84'), up: [.32, .32, .33], dn: [.2, .18, .15], boxCol: [6, 5.8, 5.5], box: .55 };
    this.top = { center: [0, 0, 0], radius: 400, y: 600, range: 700, ao: 30, strength: .9 };
    this.grade = { exp: 1, bloom: .04, thresh: 1.6, knee: .5, sat: 1, contrast: 1, vig: .18, fade: 1, fadeTo: [0, 0, 0], lift: [0, 0, 0], gain: [1, 1, 1] };
    this.clear = lin('#e4ddd1');
    this._programs();
    this._targets();
    this.vaoFull = gl.createVertexArray();
    // the atlas: one white pixel until a scene gives it characters
    this.atlasTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  }
  // Characters for printed flaps and drums: a canvas of cols × rows cells, white ink on black.
  atlas(canvas, cols, rows, strength = 1) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.atlasP = [cols, rows, strength, 0];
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
    // the softbox's shadow map, read twice: compared (filtered) and raw (for the blocker search)
    this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, gl.NEAREST);
    this.shadowFbo = this._fbo(null, this.shadowTex);
    this.topTex = this._tex(gl.DEPTH_COMPONENT24, this.topSize, this.topSize, gl.NEAREST);
    this.topFbo = this._fbo(null, this.topTex);
    const cmp = this.sCmp = gl.createSampler();
    gl.samplerParameteri(cmp, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.samplerParameteri(cmp, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(cmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const raw = this.sRaw = gl.createSampler();
    gl.samplerParameteri(raw, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.samplerParameteri(raw, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.samplerParameteri(raw, gl.TEXTURE_COMPARE_MODE, gl.NONE);
    for (const s of [cmp, raw]) { gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    // multisampled frame, resolved into a colour and a depth texture
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, HDR, w, h);
    const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.DEPTH_COMPONENT24, w, h);
    this.msFbo = this._fbo(c, d, true);
    this.scene = this._tex(HDR, w, h);
    this.depth = this._tex(gl.DEPTH_COMPONENT24, w, h, gl.NEAREST);
    this.sceneFbo = this._fbo(this.scene, this.depth);
    // focus blur at half size
    const hw = w >> 1, hh = h >> 1;
    this.cocT = this._tex(gl.RGBA16F, hw, hh); this.cocF = this._fbo(this.cocT);
    this.dofT = this._tex(gl.RGBA16F, hw, hh); this.dofF = this._fbo(this.dofT);
    // bloom chain
    this.bloomL = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { const t = this._tex(HDR, bw, bh); this.bloomL.push({ t, f: this._fbo(t, null), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
  }

  // ------------------------------------------------------------ resources
  _vao(geo, usage) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), usage ?? gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), usage ?? gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vb, ib, count: geo.idx.length };
  }
  // A mesh: static by default; set .model for a moving one. cast: in the shadow and the height map;
  // clip: cut by the section planes (its back faces then show the cut); tint: multiplies its colour;
  // seed: moves its finish. update(geo) gives it new triangles (a spring that compresses).
  mesh(geo, o = {}) {
    if (!geo.idx.length && !o.dynamic) return { visible: false, model: M.id(), set() {}, update() {} };
    const gl = this.gl;
    const m = { ...this._vao(geo, o.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW), model: M.id(), visible: true, cast: o.cast ?? true, cull: o.cull ?? true, clip: o.clip ?? false, tint: o.tint || [1, 1, 1, 1], inst: null, seed: o.seed ?? 0 };
    m.update = g => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.data), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.idx), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
      m.count = g.idx.length;
    };
    this.items.push(m); return m;
  }
  // Many copies of one shape: set(list) per frame with {m, tint, seed}.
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
        buf[o2 + 20] = it.seed ?? 0; buf[o2 + 21] = it.a ?? 0; buf[o2 + 22] = it.b ?? 0; buf[o2 + 23] = it.c ?? 0;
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
    // a sideways lens shift keeps a subject off-centre without turning the camera
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  _keyVP() {
    const k = this.key, r = k.radius, c = k.center;
    const dir = v3.norm(v3.sub(k.pos, k.at));
    const eye = v3.add(c, v3.mul(dir, r * 2.5));
    const up = Math.abs(dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0];
    const V = M.lookAt(eye, c, up);
    return { VP: M.mul(M.ortho(-r, r, -r, r, r * .5, r * 4.5), V), dir, range: r * 4, rot: [V[0], V[1], V[2], V[4], V[5], V[6], V[8], V[9], V[10]] };
  }
  _topVP() {
    const t = this.top, c = t.center, r = t.radius;
    return M.mul(M.ortho(-r, r, -r, r, 0, t.range), M.lookAt([c[0], t.y, c[2]], [c[0], t.y - 1, c[2]], [0, 0, -1]));
  }
  _drawItems(p, filter) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || !filter(m) || !m.count) continue;
      if (m.inst && !m.inst.n) continue;
      const cut = m.clip && this.clips.length > 0;
      // a cut part shows its inside, so its back faces are drawn
      if (m.cull && !cut) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform1f(u.uInst, m.inst ? 1 : 0);
      if (u.uClipOn) gl.uniform1f(u.uClipOn, cut ? 1 : 0);
      if (u.uTint) gl.uniform4fv(u.uTint, m.tint);
      if (u.uSeed) gl.uniform1f(u.uSeed, m.seed);
      gl.bindVertexArray(m.vao);
      if (m.inst) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.inst.n);
      else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }
  _clipU(p) {
    const gl = this.gl, u = p.u, c = this.clips.slice(0, 3), f = new Float32Array(12);
    c.forEach((q, i) => f.set(q, i * 4));
    if (u.uClip) gl.uniform4fv(u.uClip, f);
    if (u.uClipN) gl.uniform1i(u.uClipN, c.length);
    if (u.uClipOn) gl.uniform1f(u.uClipOn, 0);
  }
  _full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render() {
    const gl = this.gl, w = this.w, h = this.h, k = this.key, R = this.room;
    const { VP } = this._view();
    const KS = this._keyVP(), TVP = this._topVP();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
    // 1. the softbox's shadow map and the height map from the ceiling
    const depthPass = (fbo, size, vp) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT);
      const p = this.P.depth; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, vp); this._clipU(p);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
      this._drawItems(p, m => m.cast);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    if (k.on) depthPass(this.shadowFbo, this.shadowSize, KS.VP);
    depthPass(this.topFbo, this.topSize, TVP);
    // 2. the set into the multisampled frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(this.clear[0], this.clear[1], this.clear[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    {
      const p = this.P.main, u = p.u; gl.useProgram(p);
      const s3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
      const s1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSVP, false, KS.VP); gl.uniformMatrix4fv(u.uTopVP, false, TVP);
      this._clipU(p);
      s1('uHatch', this.hatch); s1('uShOff', this.shadowOffset); s3('uInk', this.ink); s3('uFlapInk', this.flapInk);
      if (u.uAtlasP) gl.uniform4fv(u.uAtlasP, this.atlasP);
      if (u.uKeyRot) gl.uniformMatrix3fv(u.uKeyRot, false, KS.rot);
      s3('uEye', this.camera.eye); s3('uKeyDir', KS.dir); s3('uKeyCol', k.on ? k.color : [0, 0, 0]); s3('uKeyPos', k.pos); s1('uKeyOn', k.on ? 1 : 0);
      const dc = v3.sub(k.center, k.pos); s1('uKeyFall', v3.dot(dc, dc));
      s3('uFillDir', this.fill.dir); s3('uFillCol', this.fill.color); s3('uAmbUp', R.up); s3('uAmbDn', R.dn);
      s3('uPaper', R.paper); s3('uCeil', R.ceil); s3('uBoxCol', k.on ? R.boxCol : [0, 0, 0]);
      if (u.uBox) gl.uniform4f(u.uBox, KS.dir[0], KS.dir[1], KS.dir[2], R.box);
      if (u.uShadowP) gl.uniform4f(u.uShadowP, 1 / this.shadowSize, KS.range, k.radius, k.tan);
      const t = this.top; if (u.uTopP) gl.uniform4f(u.uTopP, t.y, t.range, t.ao, t.strength);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(0, this.sCmp); gl.uniform1i(u.uShadow, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(1, this.sRaw); gl.uniform1i(u.uShadowRaw, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.topTex); gl.bindSampler(2, this.sRaw); gl.uniform1i(u.uTop, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex); if (u.uAtlas) gl.uniform1i(u.uAtlas, 3);
      this._drawItems(p, () => true);
      for (let i = 0; i < 3; i++) gl.bindSampler(i, null);
    }
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    // 3. resolve the samples (colour and depth)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // 4. focus blur
    const cam = this.camera, s = h / 1080, hw = w >> 1, hh = h >> 1;
    const lens = [cam.near, cam.far, cam.focus || v3.len(v3.sub(cam.at, cam.eye)), (cam.blur || 0) * s], maxC = 22 * s;
    const dofOn = (cam.blur || 0) > .05;
    gl.activeTexture(gl.TEXTURE0);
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
