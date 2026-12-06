// The stage renderer: a small WebGL2 renderer for product shots. A dark studio lit by strip lights
// (they are what metal and glass reflect), a black lacquer floor that mirrors what stands on it,
// glass that refracts the frame behind it in two passes (far wall, then near wall), soft contact
// shadows and caustics, multisampled edges, depth of field, bloom and a filmic grade. Every frame is
// a pure function of the time and the state set before render(): nothing carries over between frames.
// Structure after this project's miniature renderer (presets/miniature-3d/scenes/engine.js).
import { M, v3, lin } from './m.js';
import { STRIDE } from './geo.js';
import * as S from './shaders.js';

export class Stage {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.items = []; this.casters = []; this.strips = []; this.sprites = null;
    this.time = 0;
    this.camera = { eye: [0, 1.2, 6], at: [0, .8, 0], up: [0, 1, 0], fov: .45, near: .05, far: 120, shift: null, focus: null, blur: 0 };
    this.floor = { y: 0, color: lin('#101115'), refl: [.18, .75], rough: .3, sheen: .14, fade: [5, 16], center: [0, 0], pool: [0, 0, 2.4, .6], pool2: [0, 0, 1, 0], mirror: true, reflK: 1, reflFade: .9, visible: true };
    this.back = { top: lin('#07080b'), mid: lin('#0b0d12'), low: lin('#050608'), halo: [0, .2, -1, 6], haloCol: [0, 0, 0], show: 0 };
    this.grade = { exp: 1, bloom: .12, thresh: 1.4, knee: .7, sat: 1, contrast: 1.02, vig: .35, grain: .018, lift: [0, 0, 0], gain: [1, 1, 1], fade: 1 };
    this.fade = 1; // the light of the whole studio (title reveals and exits)
    this.glow = 1; // the products' own lights
    this._programs();
    this._targets();
    this.vaoFull = gl.createVertexArray();
    // the floor: one big quad
    const fv = gl.createVertexArray(); gl.bindVertexArray(fv);
    const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb);
    const R = 60; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-R, -R, -R, R, R, R, -R, -R, R, R, R, -R]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); this.floorVao = fv;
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
      solid: this._prog(S.VS_MESH, S.FS_SOLID, 'solid'), glass: this._prog(S.VS_MESH, S.FS_GLASS, 'glass'),
      floor: this._prog(S.VS_FLOOR, S.FS_FLOOR, 'floor'), back: this._prog(S.VS_FULL, S.FS_BACK, 'back'),
      sprite: this._prog(S.VS_SPRITE, S.FS_SPRITE, 'sprite'),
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
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    } else {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    }
    const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer ' + s);
    return f;
  }
  _targets() {
    const gl = this.gl, w = this.w, h = this.h, HDR = gl.R11F_G11F_B10F;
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
    let bw = hw, bh = hh;
    for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { const t = this._tex(HDR, bw, bh); this.bloomL.push({ t, f: this._fbo(t), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
  }

  // ------------------------------------------------------------ resources
  _vao(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    [3, 3, 4, 4].reduce((off, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); return off + n; }, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length };
  }
  // A solid mesh (lit by the studio) or, with o.glass, a glass one:
  // {tint, absorb, bend, disp, thin, thick, frost, rough, edge, glint}. Set .model to move it.
  mesh(geo, o = {}) {
    if (!geo.idx.length) return { visible: false, model: M.id() };
    const glass = o.glass ? { tint: lin(o.glass.tint ?? '#ffffff'), absorb: 1.2, bend: .35, disp: .012, thin: false, thick: .3, frost: 0, rough: .02, edge: .35, glint: 1, scatter: 0, ...o.glass } : null;
    if (glass && typeof glass.tint === 'string') glass.tint = lin(glass.tint);
    const m = { ...this._vao(geo), model: M.id(), visible: true, glass, mirror: o.mirror ?? true, cull: o.cull ?? true, fade: 1 };
    this.items.push(m); return m;
  }
  remove(m) { const i = this.items.indexOf(m); if (i >= 0) this.items.splice(i, 1); }
  // Soft discs facing the camera; set(list of [x, y, z, size, r, g, b, intensity]) per frame.
  spriteLayer(cap = 256) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, cap * 6 * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    const buf = new Float32Array(cap * 6 * 8);
    this.sprites = { vao, n: 0, set: list => {
      const n = Math.min(cap, list.length);
      for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) buf.set(list[i], (i * 6 + k) * 8);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * 48));
      this.sprites.n = n;
    } };
    return this.sprites;
  }

  // ------------------------------------------------------------ frame
  _view(mirror = false) {
    const c = this.camera, aspect = this.w / this.h;
    const V = M.lookAt(c.eye, c.at, c.up || [0, 1, 0]);
    const P = M.persp(c.fov, aspect, c.near, c.far);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    void mirror;
    return { V, P, VP: M.mul(P, V) };
  }
  _env(p) {
    const gl = this.gl, u = p.u, b = this.back;
    if (u.uS) {
      const arr = new Float32Array(S.MAXS * 12), L = this.strips.slice(0, S.MAXS);
      L.forEach((s, i) => {
        const c = v3.norm(s.dir), l0 = s.axis || [0, 1, 0];
        // the long axis, made perpendicular to the direction
        const l = v3.norm(v3.sub(l0, v3.mul(c, v3.dot(l0, c))));
        const col = lin(s.color || '#ffffff'), k = (s.power ?? 4) * this.fade;
        arr.set([c[0], c[1], c[2], s.width ?? .05, l[0], l[1], l[2], s.length ?? .6, col[0] * k, col[1] * k, col[2] * k, s.soft ?? .02], i * 12);
      });
      gl.uniform4fv(u.uS, arr); gl.uniform1i(u.uNS, L.length);
    }
    const f = this.fade;
    const set3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0] * f, v[1] * f, v[2] * f); };
    set3('uBgTop', b.top); set3('uBgMid', b.mid); set3('uBgLow', b.low); set3('uHaloCol', b.haloCol);
    if (u.uHalo) { const hd = v3.norm(b.halo.slice(0, 3)); gl.uniform4f(u.uHalo, hd[0], hd[1], hd[2], b.halo[3]); }
    if (u.uTime) gl.uniform1f(u.uTime, this.time);
  }
  _draw(p, filter, eye, { mirror = 0, back = 0 } = {}) {
    const gl = this.gl, u = p.u;
    gl.uniform3fv(u.uEye, eye);
    gl.uniform1f(u.uMirror, mirror);
    for (const m of this.items) {
      if (!m.visible || !m.vao || !filter(m)) continue;
      if (mirror && !m.mirror) continue;
      if (m.glass) {
        const g = m.glass;
        gl.uniform3fv(u.uTint, g.tint); gl.uniform1f(u.uAbsorb, g.absorb); gl.uniform1f(u.uBend, g.bend); gl.uniform1f(u.uDisp, g.disp);
        gl.uniform1f(u.uThin, g.thin ? 1 : 0); gl.uniform1f(u.uThick, g.thick); gl.uniform1f(u.uFrost, g.frost * this.h / 1080);
        gl.uniform1f(u.uRough, g.rough); gl.uniform1f(u.uEdge, g.edge); gl.uniform1f(u.uGlint, g.glint); gl.uniform1f(u.uBack, back); gl.uniform1f(u.uScatter, (g.scatter || 0) * this.fade);
      }
      if (u.uFade) gl.uniform1f(u.uFade, m.fade ?? 1);
      if (u.uGauge) gl.uniform1f(u.uGauge, m.gauge ?? 2);
      if (m.cull && !(m.glass && !back && mirror)) { gl.enable(gl.CULL_FACE); gl.cullFace(back ? gl.FRONT : gl.BACK); } else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform2fv(u.uStretch, m.stretch || [1e9, 0]);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }
  _full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  _resolve(depth) {
    const gl = this.gl, w = this.w, h = this.h;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (depth ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }
  render(t) {
    const gl = this.gl, w = this.w, h = this.h, F = this.floor, cam = this.camera;
    this.time = t;
    const { V, P, VP } = this._view();
    const eye = cam.eye, eyeM = [eye[0], 2 * F.y - eye[1], eye[2]];
    const ks = this.strips.find(s => s.key) || this.strips[0];
    const key = ks ? v3.norm(ks.dir) : [0, .5, 1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    // 1. the cove
    { const p = this.P.back; gl.useProgram(p); this._env(p); gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP)); gl.uniform1f(p.u.uShow, this.back.show);
      const sv = new Float32Array(S.MAXS); this.strips.slice(0, S.MAXS).forEach((s, i) => { sv[i] = s.bar ? 1 : 0; }); gl.uniform1fv(p.u.uSV, sv); gl.uniform1f(p.u.uFade, 1); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    const solid = this.P.solid, glass = this.P.glass;
    const common = p => {
      gl.useProgram(p); this._env(p);
      gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform1f(p.u.uFloorY, F.y); gl.uniform1f(p.u.uReflK, F.reflK); gl.uniform1f(p.u.uReflFade, F.reflFade);
      if (p.u.uGlowK) gl.uniform1f(p.u.uGlowK, this.glow);
    };
    // 2. what the floor mirrors
    if (F.visible && F.mirror) {
      gl.frontFace(gl.CW);
      common(solid); this._draw(solid, m => !m.glass, eyeM, { mirror: 1 });
      gl.frontFace(gl.CCW);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      common(glass); this._glassU(glass, V, P);
      this._draw(glass, m => !!m.glass, eyeM, { mirror: 1 });
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    // 3. the floor, blended over its mirror image
    if (F.visible) {
      const p = this.P.floor; gl.useProgram(p); this._env(p);
      const u = p.u;
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uFloorY, F.y); gl.uniform3fv(u.uEye, eye);
      gl.uniform3fv(u.uFloorCol, F.color); gl.uniform3fv(u.uKey, key);
      gl.uniform2f(u.uRefl, F.refl[0], F.refl[1]); gl.uniform2f(u.uFadeR, F.fade[0], F.fade[1]); gl.uniform2f(u.uFC, F.center[0], F.center[1]);
      gl.uniform4fv(u.uPool, [F.pool[0], F.pool[1], F.pool[2], F.pool[3] * this.fade]); gl.uniform4fv(u.uPool2, [F.pool2[0], F.pool2[1], F.pool2[2], F.pool2[3] * this.fade]);
      gl.uniform1f(u.uFloorRough, F.rough); gl.uniform1f(u.uSheen, F.sheen); gl.uniform1f(u.uFade, 1);
      const C = this.casters.slice(0, S.MAXC), arr = new Float32Array(S.MAXC * 8);
      C.forEach((c, i) => { const tn = lin(c.tint || '#ffffff'); arr.set([c.x, c.z, c.r, c.strength ?? 1, c.glass ? 1 : 0, tn[0], tn[1], tn[2]], i * 8); });
      gl.uniform4fv(u.uC, arr); gl.uniform1i(u.uNC, C.length);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.floorVao); gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
    }
    // 4. the solid things
    common(solid); this._draw(solid, m => !m.glass, eye);
    const hasGlass = this.items.some(m => m.visible && m.glass && m.vao);
    if (hasGlass) {
      // 5. glass: the far walls refract the frame so far, then the near walls refract that
      this._resolve(false);
      common(glass); this._glassU(glass, V, P);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(glass.u.uScene, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
      this._draw(glass, m => !!m.glass, eye, { back: 1 });
      this._resolve(false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
      gl.useProgram(glass); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene);
      this._draw(glass, m => !!m.glass, eye, { back: 0 });
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.disable(gl.CULL_FACE);
    // 6. specks of light
    if (this.sprites && this.sprites.n) {
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const p = this.P.sprite; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform3f(p.u.uRight, V[0], V[4], V[8]); gl.uniform3f(p.u.uUp, V[1], V[5], V[9]);
      gl.bindVertexArray(this.sprites.vao); gl.drawArrays(gl.TRIANGLES, 0, this.sprites.n * 6);
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST);
    this._resolve(true);
    this._post(P);
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  _glassU(p, V, P) {
    const gl = this.gl;
    gl.uniformMatrix4fv(p.u.uV, false, V); gl.uniform2f(p.u.uPk, P[0], P[5]); gl.uniform2f(p.u.uRes, this.w, this.h);
  }
  _post(P) {
    const gl = this.gl, w = this.w, h = this.h, g = this.grade, cam = this.camera;
    const hw = w >> 1, hh = h >> 1, s = h / 1080;
    const focus = cam.focus ?? v3.len(v3.sub(cam.at, cam.eye));
    const lens = [cam.near, cam.far, focus, (cam.blur || 0) * s], maxC = 26 * s;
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
    const B = this.bloomL;
    gl.activeTexture(gl.TEXTURE0);
    { const p = this.P.pre; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, dofOn ? this.dofT : this.scene); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, .5 / w, .5 / h); gl.uniform1f(p.u.uKnee, g.knee); gl.uniform1f(p.u.uThresh, g.thresh); this._full(p, B[0].f, B[0].w, B[0].h); }
    for (let i = 1; i < B.length; i++) { const p = this.P.down; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i - 1].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i - 1].w, 1 / B[i - 1].h); this._full(p, B[i].f, B[i].w, B[i].h); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = B.length - 1; i > 0; i--) { const p = this.P.up; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i].w, 1 / B[i].h); this._full(p, B[i - 1].f, B[i - 1].w, B[i - 1].h); }
    gl.disable(gl.BLEND);
    {
      const p = this.P.final; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.dofT); gl.uniform1i(p.u.uDof, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.uniform1i(p.u.uBloom, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.uniform1i(p.u.uDepth, 3);
      gl.uniform2f(p.u.uRes, w, h); gl.uniform4fv(p.u.uLens, lens); gl.uniform1f(p.u.uMaxC, maxC); gl.uniform1f(p.u.uDofOn, dofOn ? 1 : 0);
      gl.uniform1f(p.u.uExp, g.exp); gl.uniform1f(p.u.uBloomK, g.bloom / Math.max(1, B.length - 1) * 2);
      gl.uniform1f(p.u.uSat, g.sat); gl.uniform1f(p.u.uContrast, g.contrast); gl.uniform1f(p.u.uVig, g.vig); gl.uniform1f(p.u.uFade, g.fade);
      gl.uniform1f(p.u.uGrain, g.grain); gl.uniform1f(p.u.uTime, this.time);
      gl.uniform3fv(p.u.uLift, g.lift); gl.uniform3fv(p.u.uGain, g.gain);
      this._full(p, null, w, h);
      for (let i = 3; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    }
  }
  // Where a world point lands in the frame, in pixels (for labels and actors).
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
}
