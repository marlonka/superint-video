// The diorama renderer: a small WebGL2 forward renderer that stands pixel art in a lit 3D world. Tiles,
// walls and roofs carry pixel textures (16 texels to a unit, sharp up close); people, trees and props are
// upright pixel sprites that cast their own shadows; one sun or moon with a soft shadow map, up to 16
// lamps, a sky by the hour, flat water, additive glows and light shafts; then the camera: depth of field,
// bloom, a filmic curve and a grade. Every frame is a pure function of the time and the state set before
// render().
// From this project's lowpoly-island renderer (presets/lowpoly-island/kit/engine.js), with a depth of
// field adapted from an earlier renderer in this project.
import { M, v3 } from './m.js';
import * as S from './shaders.js';

// pos 3, normal 3, uv 4 (u, v, layer, ao), tint 4 (linear rgb, emission), material 4 (flags, -, -, -)
export const STRIDE = 18;
const SINST = 20; // floats per sprite: foot+phase 4, size 4, rect 4, fx 4, tint 4

export class Engine {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h; this.canvas = canvas;
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is missing');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets are missing');
    gl.getExtension('OES_texture_float_linear');
    this.msaa = Math.min(o.msaa ?? 4, gl.getParameter(gl.MAX_SAMPLES));
    this.shadowSize = o.shadow ?? 2048; this.shadowSoft = o.soft ?? 1.6;
    this.items = [];
    this.time = 0;
    this.camera = { eye: [0, 10, 20], at: [0, 0, 0], up: [0, 1, 0], fov: .5, near: .3, far: 400, shift: null, focus: null, blur: 0, tilt: .5 };
    this.sun = { dir: v3.norm([.5, .7, .3]), color: [3, 2.8, 2.5], on: 1, center: [0, 0, 0], radius: 30 };
    this.env = {
      zen: [.2, .4, .8], hor: [.7, .8, .9], low: [.4, .45, .5], sunGlow: [.3, .25, .2], fogCol: [.7, .8, .9], fogDen: .01, fogH: .1,
      ambUp: [.3, .35, .45], ambDn: [.15, .13, .1], lamps: 0, stars: 0, moon: 0, moonDir: [0, .5, -1],
      deep: [.02, .08, .12], shallow: [.05, .25, .3],
    };
    this.grade = { exp: 1, bloom: .1, thresh: 1, knee: .6, sat: 1, contrast: 1, vig: .3, fade: 1, lift: [0, 0, 0], gain: [1, 1, 1] };
    this.lights = []; this.glows = []; this.beams = [];
    this._programs();
    this._targets();
    this._dynamic();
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
      tile: this._prog(S.VS_TILE, S.FS_TILE, 'tile'), tileD: this._prog(S.VS_TILE_DEPTH, S.FS_DEPTH, 'tile depth'),
      sprite: this._prog(S.VS_SPRITE, S.FS_SPRITE, 'sprite'), spriteD: this._prog(S.VS_SPRITE_DEPTH, S.FS_SPRITE_DEPTH, 'sprite depth'),
      water: this._prog(S.VS_WATER, S.FS_WATER, 'water'), sky: this._prog(S.VS_FULL, S.FS_SKY, 'sky'),
      glow: this._prog(S.VS_GLOW, S.FS_GLOW, 'glow'), beam: this._prog(S.VS_BEAM, S.FS_BEAM, 'beam'),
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
    const st = this.shadowTex = this._tex(gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.bindTexture(gl.TEXTURE_2D, st);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = this._fbo(null, st);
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
  // buffers refilled every frame: sprites (instanced quads), glows and shafts
  _dynamic() {
    const gl = this.gl;
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    this.spriteCap = 6000;
    this.spriteVao = gl.createVertexArray(); gl.bindVertexArray(this.spriteVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    this.spriteBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf); gl.bufferData(gl.ARRAY_BUFFER, this.spriteCap * SINST * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, SINST * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    gl.bindVertexArray(null);
    this.spriteData = new Float32Array(this.spriteCap * SINST); this.spriteN = 0;
    const layer = (cap, sizes) => {
      const stride = sizes.reduce((a, b) => a + b, 0);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, cap * 6 * stride * 4, gl.DYNAMIC_DRAW);
      sizes.reduce((off, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); return off + n; }, 0);
      gl.bindVertexArray(null);
      return { vao, vb, cap, stride, buf: new Float32Array(cap * 6 * stride), n: 0 };
    };
    this.glowL = layer(4000, [4, 4]);
    this.beamL = layer(64, [4, 4, 4]);
  }

  // ------------------------------------------------------------ resources
  // The tile textures: square RGBA layers (alpha below 1 glows), sampled sharp up close and smooth far off.
  setTiles(layers, size) {
    const gl = this.gl, t = this.tileTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    const levels = Math.floor(Math.log2(size)) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.SRGB8_ALPHA8, size, size, layers.length);
    layers.forEach((px, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, px));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }
  // The sprite sheet: one RGBA image, always sampled pixel for pixel.
  setAtlas(px, w, h) {
    const gl = this.gl, t = this.atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, w, h);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // A mesh of tiles (kind 'tile') or water ('water'); set .model to move it, .visible to hide it.
  mesh(geo, o = {}) {
    const gl = this.gl;
    if (!geo.idx.length) return { visible: false, model: M.id() };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    [3, 3, 4, 4, 4].reduce((off, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); return off + n; }, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const m = { vao, count: geo.idx.length, model: M.id(), visible: true, cast: o.cast ?? true, kind: o.kind ?? 'tile' };
    this.items.push(m); return m;
  }
  // Sprites for this frame: {at, w, h, rect, pivot, flip, phase, sway, glow, fade, unlit, tint, lampGlow, cast}
  setSprites(list) {
    const n = Math.min(this.spriteCap, list.length), b = this.spriteData;
    for (let i = 0; i < n; i++) {
      const s = list[i], o = i * SINST, r = s.rect, t = s.tint || [1, 1, 1];
      b[o] = s.at[0]; b[o + 1] = s.at[1]; b[o + 2] = s.at[2]; b[o + 3] = s.phase ?? 0;
      b[o + 4] = s.w; b[o + 5] = s.h; b[o + 6] = s.pivot ?? .5; b[o + 7] = s.flip ? -1 : 1;
      b[o + 8] = r[0]; b[o + 9] = r[1]; b[o + 10] = r[2]; b[o + 11] = r[3];
      b[o + 12] = s.sway ?? 0; b[o + 13] = s.glow ?? 1; b[o + 14] = s.fade ?? 1; b[o + 15] = s.unlit ? 1 : 0;
      b[o + 16] = t[0]; b[o + 17] = t[1]; b[o + 18] = t[2]; b[o + 19] = (s.lampGlow ? 1 : 0) + (s.cast === false ? 2 : 0);
    }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.subarray(0, n * SINST));
    this.spriteN = n;
  }
  _fill(L, rows) {
    const n = Math.min(L.cap, rows.length);
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) L.buf.set(rows[i], (i * 6 + k) * L.stride);
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, L.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.buf.subarray(0, n * 6 * L.stride));
    L.n = n;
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
    const s = this.sun, r = s.radius, c = s.center;
    const eye = v3.add(c, v3.mul(v3.norm(s.dir), r * 2.5));
    const up = Math.abs(s.dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0];
    return M.mul(M.ortho(-r, r, -r, r, r * .5, r * 4.5), M.lookAt(eye, c, up));
  }
  _light(p, VP, SVP) {
    const gl = this.gl, u = p.u, e = this.env, s = this.sun;
    const set3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
    const set1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VP);
    if (u.uSVP) gl.uniformMatrix4fv(u.uSVP, false, SVP);
    if (u.uModel) gl.uniformMatrix4fv(u.uModel, false, M.id());
    set1('uTime', this.time);
    set3('uEye', this.camera.eye); set3('uSunDir', v3.norm(s.dir)); set3('uSunCol', s.on ? s.color : [0, 0, 0]); set1('uSunOn', s.on ? 1 : 0);
    set1('uShadowTex', this.shadowSize / this.shadowSoft);
    set3('uZen', e.zen); set3('uHor', e.hor); set3('uLow', e.low); set3('uSunGlow', e.sunGlow); set3('uFogCol', e.fogCol);
    set1('uFogDen', e.fogDen); set1('uFogStart', e.fogStart ?? 0); set1('uFogH', e.fogH); set3('uAmbUp', e.ambUp); set3('uAmbDn', e.ambDn); set1('uLamps', e.lamps); set3('uLampCol', e.lampCol || [1, .6, .3]);
    set3('uDeep', e.deep); set3('uShallow', e.shallow);
    if (u.uL) {
      const L = this.lights.slice(0, S.MAXL), arr = new Float32Array(S.MAXL * 8);
      L.forEach((l, i) => arr.set([l.pos[0], l.pos[1], l.pos[2], l.radius ?? 6, l.color[0], l.color[1], l.color[2], l.k ?? .4], i * 8));
      gl.uniform4fv(u.uL, arr); gl.uniform1i(u.uNL, L.length);
    }
    if (u.uShadow) gl.uniform1i(u.uShadow, 0);
    if (u.uTex) gl.uniform1i(u.uTex, 1);
    if (u.uAtlas) gl.uniform1i(u.uAtlas, 2);
  }
  _meshes(p, kind, depth) {
    const gl = this.gl;
    for (const m of this.items) {
      if (!m.visible || !m.vao || m.kind !== kind || (depth && !m.cast)) continue;
      gl.uniformMatrix4fv(p.u.uModel, false, m.model);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }
  _spritesDraw(p, right, up) {
    if (!this.spriteN) return;
    const gl = this.gl;
    gl.uniform3fv(p.u.uRight, right); if (p.u.uUp) gl.uniform3fv(p.u.uUp, up);
    gl.bindVertexArray(this.spriteVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.spriteN);
    gl.bindVertexArray(null);
  }
  _full(p, fbo, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    gl.useProgram(p); gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render(t) {
    const gl = this.gl, w = this.w, h = this.h, cam = this.camera, e = this.env;
    this.time = t;
    const { V, P, VP } = this._view();
    const SVP = this._sunVP();
    const sd = v3.norm(this.sun.dir);
    const sunRight = v3.norm([sd[2], 0, -sd[0]]);
    const camRight = v3.norm([V[0], 0, V[8]]);
    const camUp = v3.norm(v3.mix([0, 1, 0], [V[1], V[5], V[9]], cam.tilt ?? .5));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tileTex || null);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex || null);
    // 1. the shadow of the sun or the moon
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (this.sun.on) {
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      { const p = this.P.tileD; gl.useProgram(p); this._light(p, SVP, SVP); this._meshes(p, 'tile', true); }
      { const p = this.P.spriteD; gl.useProgram(p); this._light(p, SVP, SVP); this._spritesDraw(p, sunRight, [0, 1, 0]); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    // 2. sky, world, sprites, water, then the light that adds
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    { const p = this.P.tile; gl.useProgram(p); this._light(p, VP, SVP); this._meshes(p, 'tile'); }
    // the sky last of the solid things, at the far plane: only what the world leaves open is shaded
    {
      gl.depthMask(false);
      const p = this.P.sky; gl.useProgram(p); this._light(p, VP, SVP);
      gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP));
      gl.uniform3fv(p.u.uMoonDir, v3.norm(e.moonDir)); gl.uniform1f(p.u.uStars, e.stars); gl.uniform1f(p.u.uMoon, e.moon);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
    }
    { const p = this.P.sprite; gl.useProgram(p); this._light(p, VP, SVP); this._spritesDraw(p, camRight, camUp); }
    { const p = this.P.water; gl.useProgram(p); this._light(p, VP, SVP); this._meshes(p, 'water'); }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (this.beams.length) {
      this._fill(this.beamL, this.beams);
      const p = this.P.beam; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uEye, cam.eye); gl.uniform1f(p.u.uTime, t);
      gl.bindVertexArray(this.beamL.vao); gl.drawArrays(gl.TRIANGLES, 0, this.beamL.n * 6);
    }
    if (this.glows.length) {
      this._fill(this.glowL, this.glows);
      const p = this.P.glow; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform3f(p.u.uRight, V[0], V[4], V[8]); gl.uniform3f(p.u.uUp, V[1], V[5], V[9]);
      gl.bindVertexArray(this.glowL.vao); gl.drawArrays(gl.TRIANGLES, 0, this.glowL.n * 6);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // 3. resolve colour and depth
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    this._post();
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  _post() {
    const gl = this.gl, w = this.w, h = this.h, g = this.grade, cam = this.camera;
    const hw = w >> 1, hh = h >> 1, s = h / 1080;
    const focus = cam.focus ?? v3.len(v3.sub(cam.at, cam.eye));
    const lens = [cam.near, cam.far, focus, (cam.blur || 0) * s], maxC = 30 * s;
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
      gl.uniform3fv(p.u.uLift, g.lift); gl.uniform3fv(p.u.uGain, g.gain);
      this._full(p, null, w, h);
      for (let i = 3; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    }
  }
  // Where a world point lands in the frame, in pixels (for labels and actors).
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }
}
