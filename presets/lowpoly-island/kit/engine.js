// The island renderer: a small WebGL2 forward renderer for faceted worlds. One sun with a soft shadow
// map, a sky dome that also colours the fog and the water's reflections, up to 16 lamps, multisampled
// edges, bloom, and a grade that keeps the designed colours. Every frame is a pure function of the time
// and the state set before render(): nothing carries over from one frame to the next.
// Structure after this project's miniature renderer (presets/miniature-3d/scenes/engine.js), rebuilt lean
// enough that a full-HD frame takes well under a second in software GL.
import { M, v3, lin } from './m.js';
import { STRIDE } from './geo.js';
import * as S from './shaders.js';

const INST = 24; // floats per instance: matrix 16, tint 4, timing 4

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
    this.items = []; this.sprites = null; this.waterObj = null;
    this.time = 0;
    this.camera = { eye: [0, 10, 20], at: [0, 0, 0], up: [0, 1, 0], fov: .6, near: .3, far: 1200 };
    this.sun = { dir: v3.norm([.5, .7, .3]), color: [3, 2.8, 2.5], on: 1, center: [0, 0, 0], radius: 30 };
    this.env = {
      zen: lin('#3d8fd6'), hor: lin('#bfe3f2'), low: lin('#7fb0c8'), sunGlow: [1, .8, .5], sunDisk: [30, 26, 20], sunSize: .03,
      moonDir: v3.norm([-.4, .5, -.7]), moon: 0, stars: 0,
      ambUp: lin('#8fb4d9'), ambDn: lin('#a08c64'), fill: [0, 0, 0], lamps: 0, lampCol: [6, 3.6, 1.6],
      fogDen: .004, fogH: .08, fogTop: 0, water: -100, wind: [1, 0, .3],
    };
    this.grade = { exp: 1, bloom: .06, thresh: 1.1, knee: .6, sat: 1, contrast: 1, vig: .25, fade: 1, lift: [0, 0, 0], gain: [1, 1, 1] };
    this.lights = [];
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
      sky: this._prog(S.VS_FULL, S.FS_SKY, 'sky'), water: this._prog(S.VS_WATER, S.FS_WATER, 'water'),
      glow: this._prog(S.VS_GLOW, S.FS_GLOW, 'glow'), sprite: this._prog(S.VS_SPRITE, S.FS_SPRITE, 'sprite'),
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
    // shadow map of the sun
    const st = this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.bindTexture(gl.TEXTURE_2D, st);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = this._fbo(null, st);
    // multisampled frame, resolved into a texture
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, HDR, w, h);
    const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.DEPTH_COMPONENT24, w, h);
    this.msFbo = this._fbo(c, d, true);
    this.scene = this._tex(HDR, w, h); this.sceneFbo = this._fbo(this.scene, null);
    // bloom chain
    this.bloomL = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { const t = this._tex(HDR, bw, bh); this.bloomL.push({ t, f: this._fbo(t, null), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
  }

  // ------------------------------------------------------------ resources
  _vao(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length };
  }
  // A mesh: static by default; set .model for a moving one. kind 'main' (lit) or 'glow' (added light).
  mesh(geo, o = {}) {
    if (!geo.idx.length) return { visible: false, model: M.id() };
    const m = { ...this._vao(geo), model: M.id(), visible: true, cast: o.cast ?? true, cull: o.cull ?? true, kind: o.kind ?? 'main', inst: null, glow: o.glow ?? 1 };
    this.items.push(m); return m;
  }
  // Many copies of one shape: set(list) per frame with {m, tint, t0, t1, sway, phase}.
  instances(geo, cap, o = {}) {
    const gl = this.gl, m = this.mesh(geo, o);
    if (!m.vao) return { set() {} };
    gl.bindVertexArray(m.vao);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, cap * INST * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(6 + i); gl.vertexAttribPointer(6 + i, 4, gl.FLOAT, false, INST * 4, i * 16); gl.vertexAttribDivisor(6 + i, 1); }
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
  // The sea: a faceted sheet (a jittered triangle grid, finer near the land) over a height map of the
  // floor, so the shallows, the foam and the calm near the beach come from the real terrain.
  water({ level = 0, extent = [-60, -60, 60, 60], cell = 1.2, heightAt, mapSize = 256, wave = [.12, 1, 1, 1], deep = '#155c8c', shallow = '#3cc8c0', foam = '#f4fbff', focus = [0, 0], r0: o_r0 }) {
    const gl = this.gl, [x0, z0, x1, z1] = extent;
    const map = new Float32Array(mapSize * mapSize);
    for (let j = 0; j < mapSize; j++) for (let i = 0; i < mapSize; i++) map[j * mapSize + i] = heightAt(x0 + (i + .5) / mapSize * (x1 - x0), z0 + (j + .5) / mapSize * (z1 - z0));
    const ht = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ht);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, mapSize, mapSize, 0, gl.RED, gl.FLOAT, map);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // triangles: one lattice of jittered equilateral cells, warped so that the cells stay small near the
    // land and grow without a seam towards the horizon
    const pos = [], R0 = o_r0 ?? Math.min(x1 - x0, z1 - z0) * .5, G = cell * 3.2;
    const Q = R0 + 6.4 * G, nx = Math.ceil(2 * Q / cell), nz = Math.ceil(2 * Q / (cell * .866));
    const P = (i, j) => {
      const k = i * 7919 + j * 104729;
      let x = (i + (j & 1) * .5) * cell - Q + (Math.sin(k) * .5) * cell * .38, z = j * cell * .866 - Q + (Math.cos(k * 1.3) * .5) * cell * .38;
      const r = Math.hypot(x, z);
      if (r > R0) { const r2 = Math.min(900, R0 + (Math.exp((r - R0) / G) - 1) * G); x *= r2 / r; z *= r2 / r; }
      return [focus[0] + x, focus[1] + z];
    };
    // every corner also carries its triangle's centre, so a whole facet takes one colour of the shallows
    const tri = (p, q, r) => { const cx = (p[0] + q[0] + r[0]) / 3, cz = (p[1] + q[1] + r[1]) / 3; for (const v of [p, q, r]) pos.push(v[0], v[1], cx, cz); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), d = P(i + 1, j + 1);
      if (j & 1) { tri(a, c, d); tri(a, d, b); } else { tri(a, c, b); tri(b, c, d); }
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);
    this.waterObj = { front: [0, 0, 1e6, 1e6], vao, count: pos.length / 4, ht, hb: [x0, z0, x1 - x0, z1 - z0], level, wave, deep: lin(deep), shallow: lin(shallow), foam: lin(foam), visible: true, inner: [x0, z0, x1, z1] };
    this.env.water = level;
    return this.waterObj;
  }
  // Soft discs facing the camera; set(list of [x, y, z, size, r, g, b, intensity]) per frame.
  spriteLayer(cap = 512) {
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
  _common(p, VP) {
    const gl = this.gl, u = p.u, e = this.env, s = this.sun;
    const set3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
    const set1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VP);
    set1('uTime', this.time); set1('uRise', this.rise);
    set3('uEye', this.camera.eye); set3('uSunDir', v3.norm(s.dir)); set3('uSunCol', s.on ? s.color : [0, 0, 0]); set1('uSunOn', s.on ? 1 : 0);
    set3('uZen', e.zen); set3('uHor', e.hor); set3('uLow', e.low); set3('uSunGlow', e.sunGlow); set3('uSunDisk', e.sunDisk); set1('uSunSize', e.sunSize);
    set3('uMoonDir', v3.norm(e.moonDir)); set1('uMoon', e.moon); set1('uStars', e.stars);
    set3('uAmbUp', e.ambUp); set3('uAmbDn', e.ambDn); set3('uFill', e.fill); set1('uLamps', e.lamps); set3('uLampCol', e.lampCol);
    set1('uFogDen', e.fogDen); set1('uFogH', e.fogH); set1('uFogTop', e.fogTop); set1('uWater', e.water); set3('uWind', e.wind);
    if (u.uL) {
      const L = this.lights.slice(0, S.MAXL), arr = new Float32Array(S.MAXL * 8);
      L.forEach((l, i) => { arr.set([l.pos[0], l.pos[1], l.pos[2], l.radius ?? 6, l.color[0], l.color[1], l.color[2], l.k ?? .4], i * 8); });
      gl.uniform4fv(u.uL, arr); gl.uniform1i(u.uNL, L.length);
    }
  }
  _drawItems(p, VP, filter) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || !filter(m)) continue;
      if (m.inst && !m.inst.n) continue;
      if (m.cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.uniform1f(u.uInst, m.inst ? 1 : 0);
      if (u.uGlow) gl.uniform1f(u.uGlow, m.glow);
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
    const gl = this.gl, w = this.w, h = this.h;
    this.time = t;
    const { V, P, VP } = this._view();
    const SVP = this._sunVP();
    // 1. the sun's shadow
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (this.sun.on) {
      const p = this.P.depth; gl.useProgram(p); this._common(p, SVP);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      this._drawItems(p, SVP, m => m.cast && m.kind === 'main');
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. sky, world, water, glows into the multisampled frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    { const p = this.P.sky; gl.useProgram(p); this._common(p, VP); gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP)); gl.uniform2f(p.u.uRes, w, h); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    {
      const p = this.P.main; gl.useProgram(p); this._common(p, VP);
      gl.uniformMatrix4fv(p.u.uSVP, false, SVP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(p.u.uShadow, 0);
      gl.uniform1f(p.u.uShadowTex, this.shadowSize);
      this._drawItems(p, VP, m => m.kind === 'main');
    }
    gl.disable(gl.CULL_FACE);
    const W = this.waterObj;
    if (W && W.visible) {
      const p = this.P.water; gl.useProgram(p); this._common(p, VP);
      gl.uniform1f(p.u.uLevel, W.level); gl.uniform4fv(p.u.uWave, W.wave); gl.uniform4fv(p.u.uHB, W.hb); gl.uniform4fv(p.u.uFront, W.front);
      gl.uniform3fv(p.u.uDeep, W.deep); gl.uniform3fv(p.u.uShallow, W.shallow); gl.uniform3fv(p.u.uFoamCol, W.foam);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, W.ht); gl.uniform1i(p.u.uHeight, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(W.vao); gl.drawArrays(gl.TRIANGLES, 0, W.count);
      gl.disable(gl.BLEND);
    }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    {
      const p = this.P.glow; gl.useProgram(p); this._common(p, VP);
      this._drawItems(p, VP, m => m.kind === 'glow');
    }
    if (this.sprites && this.sprites.n) {
      const p = this.P.sprite; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform3f(p.u.uRight, V[0], V[4], V[8]); gl.uniform3f(p.u.uUp, V[1], V[5], V[9]);
      gl.bindVertexArray(this.sprites.vao); gl.drawArrays(gl.TRIANGLES, 0, this.sprites.n * 6);
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    // 3. resolve the samples
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    // 4. bloom
    const g = this.grade, B = this.bloomL;
    gl.activeTexture(gl.TEXTURE0);
    { const p = this.P.pre; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, .5 / w, .5 / h); gl.uniform1f(p.u.uKnee, g.knee); gl.uniform1f(p.u.uThresh, g.thresh); this._full(p, B[0].f, B[0].w, B[0].h); }
    for (let i = 1; i < B.length; i++) { const p = this.P.down; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i - 1].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i - 1].w, 1 / B[i - 1].h); this._full(p, B[i].f, B[i].w, B[i].h); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = B.length - 1; i > 0; i--) { const p = this.P.up; gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, B[i].t); gl.uniform1i(p.u.uSrc, 0); gl.uniform2f(p.u.uPx, 1 / B[i].w, 1 / B[i].h); gl.uniform1f(p.u.uK, 1); this._full(p, B[i - 1].f, B[i - 1].w, B[i - 1].h); }
    gl.disable(gl.BLEND);
    // 5. tone, grade, out
    {
      const p = this.P.final; gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(p.u.uSrc, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].t); gl.uniform1i(p.u.uBloom, 1);
      gl.uniform2f(p.u.uRes, w, h); gl.uniform1f(p.u.uExp, g.exp); gl.uniform1f(p.u.uBloomK, g.bloom / Math.max(1, B.length - 1) * 2);
      gl.uniform1f(p.u.uSat, g.sat); gl.uniform1f(p.u.uContrast, g.contrast); gl.uniform1f(p.u.uVig, g.vig); gl.uniform1f(p.u.uFade, g.fade);
      gl.uniform3fv(p.u.uLift, g.lift); gl.uniform3fv(p.u.uGain, g.gain);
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
