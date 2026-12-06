// The model's renderer: a small WebGL2 forward renderer for a white model on a table in a dark room,
// lit by a projector. The projector is a light that carries a picture: on the ground of the model it
// casts the plan (a canvas in plate centimetres, setPlan), on each building the colour given to it
// (setColours, by the building's number; its alpha is how far the building stands out of the
// plate), and a sweep line can run across both. Walls that face away from it stay dark, and what
// stands in its way casts a sharp shadow. The room adds a little soft light, taken away where things
// stand close (a height map seen from the ceiling). Multisampled edges, a focus blur, a little bloom
// and a neutral grade. Every frame is a pure function of the state set before render(). From this
// project's simulation renderer (presets/simulation/kit/engine.js).
import { M, v3, lin } from './m.js';
import * as S from './shaders.js';

// pos 3, normal 3, colour 4 (linear rgb, ao), material 4 (rough, kind, building, flags)
export const STRIDE = 14;
/** How many buildings can carry a colour of their own (the side of the colour texture, squared). */
export const SIDE = 64;

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 4096; this.topSize = o.top ?? 1024;
    this.items = [];
    this.camera = { eye: [0, 60, 120], at: [0, 0, 0], up: [0, 1, 0], fov: .5, near: 2, far: 900, focus: 0, blur: 0 };
    // the projector: where it shines from (a direction), how bright, the area its shadow map covers
    this.proj = { dir: v3.norm([.3, 1.6, .8]), power: 1, center: [0, 0, 0], radius: 62 };
    // the sweep: a line of light across the model (direction in the plane, position, width, colour)
    this.sweep = { dir: [1, 0], pos: -1e4, width: .6, color: [0, 0, 0] };
    // the part the projector lights: where dir · p < pos (all of it by default)
    this.reveal = { dir: [1, 0], pos: 1e4, soft: .5 };
    this.room = { up: [.1, .1, .11], dn: [.03, .03, .032], dir: v3.norm([-.5, 1, .3]), col: [.05, .05, .052] };
    this.top = { center: [0, 0, 0], radius: 60, y: 30, range: 40, ao: 1.4, strength: .85 };
    this.grade = { exp: 1, bloom: .05, thresh: 1.05, knee: .4, sat: 1, contrast: 1.02, vig: .25, fade: 1, fadeTo: [0, 0, 0], lift: [0, 0, 0], gain: [1, 1, 1] };
    this.clear = lin('#0d0e10');
    this.planRect = [-50, -50, 100];
    this._programs();
    this._targets();
    this.vaoFull = gl.createVertexArray();
    // the plan the projector casts on the ground, and a colour per building
    this.planTex = gl.createTexture();
    this.colours = new Float32Array(SIDE * SIDE * 4);
    this.colTex = this._tex(gl.RGBA16F, SIDE, SIDE, gl.NEAREST);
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
    this.topTex = this._tex(gl.DEPTH_COMPONENT24, this.topSize, this.topSize, gl.NEAREST);
    this.topFbo = this._fbo(null, this.topTex);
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

  // ------------------------------------------------------------ resources
  /** A static mesh from forms.js. cast: in the projector's shadow and the height map. */
  mesh(geo, o = {}) {
    const gl = this.gl;
    if (!geo.idx.length) return { visible: false };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    [3, 3, 4, 4].reduce((off, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); return off + n; }, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const m = { vao, count: geo.idx.length, visible: true, cast: o.cast ?? true, model: M.id() };
    this.items.push(m); return m;
  }
  /** Takes away the meshes made after the first `keep` (a new model on the same table). */
  drop(keep) {
    const gl = this.gl;
    for (const m of this.items.splice(keep)) if (m.vao) gl.deleteVertexArray(m.vao);
  }
  /** The plan the projector casts: a canvas over the square [x0, z0] .. [x0 + size, z0 + size] (cm). */
  setPlan(canvas, x0 = -50, z0 = -50, size = 100) {
    const gl = this.gl, t = this.planTex; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    this.planRect = [x0, z0, size];
  }
  /** The colours in this.colours (linear rgb + a, per building number) to the projector. */
  setColours() {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.colTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIDE, SIDE, gl.RGBA, gl.FLOAT, this.colours);
  }

  // ------------------------------------------------------------ frame
  _view() {
    const c = this.camera, aspect = this.w / this.h;
    const V = M.lookAt(c.eye, c.at, c.up || [0, 1, 0]);
    const P = M.persp(c.fov, aspect, c.near, c.far);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  _projVP() {
    const p = this.proj, r = p.radius, c = p.center, dir = v3.norm(p.dir);
    const eye = v3.add(c, v3.mul(dir, r * 2));
    const V = M.lookAt(eye, c, Math.abs(dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0]);
    return { VP: M.mul(M.ortho(-r, r, -r, r, r * .2, r * 4), V), dir };
  }
  _topVP() {
    const t = this.top, c = t.center, r = t.radius;
    return M.mul(M.ortho(-r, r, -r, r, 0, t.range), M.lookAt([c[0], t.y, c[2]], [c[0], t.y - 1, c[2]], [0, 0, -1]));
  }
  _drawItems(p, filter) {
    const gl = this.gl;
    gl.enable(gl.CULL_FACE);
    for (const m of this.items) {
      if (!m.visible || !filter(m)) continue;
      gl.uniformMatrix4fv(p.u.uModel, false, m.model);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }
  _full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render() {
    const gl = this.gl, w = this.w, h = this.h, R = this.room, pj = this.proj, sw = this.sweep;
    const { VP } = this._view();
    const PS = this._projVP(), TVP = this._topVP();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
    // 1. the projector's shadow map and the height map from the ceiling
    const depthPass = (fbo, size, vp) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT);
      const p = this.P.depth; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, vp);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.colTex); gl.uniform1i(p.u.uCol, 3);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      this._drawItems(p, m => m.cast);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    depthPass(this.shadowFbo, this.shadowSize, PS.VP);
    depthPass(this.topFbo, this.topSize, TVP);
    // 2. the model into the multisampled frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(this.clear[0], this.clear[1], this.clear[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    {
      const p = this.P.main, u = p.u; gl.useProgram(p);
      const s3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSVP, false, PS.VP); gl.uniformMatrix4fv(u.uTopVP, false, TVP);
      s3('uEye', this.camera.eye); s3('uProjDir', PS.dir); gl.uniform1f(u.uPower, pj.power); s3('uClear', this.clear);
      s3('uAmbUp', R.up); s3('uAmbDn', R.dn); s3('uRoomDir', v3.norm(R.dir)); s3('uRoomCol', R.col);
      gl.uniform4f(u.uSweep, sw.dir[0], sw.dir[1], sw.pos, Math.max(.01, sw.width)); s3('uSweepCol', sw.color);
      const rv = this.reveal; gl.uniform4f(u.uReveal, rv.dir[0], rv.dir[1], rv.pos, Math.max(.01, rv.soft));
      gl.uniform2f(u.uShadowP, 1 / this.shadowSize, pj.radius);
      const t = this.top; gl.uniform4f(u.uTopP, t.y, t.range, t.ao, t.strength);
      const pr = this.planRect; gl.uniform3f(u.uPlanR, pr[0], pr[1], 1 / pr[2]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(0, this.sCmp); gl.uniform1i(u.uShadow, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.topTex); gl.bindSampler(1, this.sRaw); gl.uniform1i(u.uTop, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.planTex); gl.uniform1i(u.uPlan, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.colTex); gl.uniform1i(u.uCol, 3);
      this._drawItems(p, () => true);
      gl.bindSampler(0, null); gl.bindSampler(1, null);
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
  /** Where a world point lands in the frame, in pixels (for labels and actors). */
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
}
