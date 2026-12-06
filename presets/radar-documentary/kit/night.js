// The night renderer: a WebGL2 forward renderer for one station under a storm. Lamps and floodlights
// with cones, lightning as a cold light that throws shadows, wet ground mirroring the lamps, light
// shafts in the rain, the rain, the bolt, flares, then the film's post chain (gl.js). Every frame is
// a pure function of the time and the state set before render(): nothing carries over.
// Engine structure after this project's lowpoly-island renderer (kit/engine.js).
import { M, v3, lin } from './m.js';
import { STRIDE } from './geo.js';
import { context, program, texture, framebuffer, msaaTarget, Post } from './gl.js';
import * as S from './nightsh.js';

const RAIN = 9000;

export class Night {
  constructor(canvas, w, h, o = {}) {
    this.w = w; this.h = h;
    const gl = this.gl = context(canvas, w, h);
    this.post = new Post(gl, w, h);
    this.msFbo = msaaTarget(gl, w, h, o.msaa ?? 4);
    this.shadowSize = o.shadow ?? 2048;
    const st = this.shadowTex = texture(gl, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.bindTexture(gl.TEXTURE_2D, st);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = framebuffer(gl, null, st);
    this.P = {
      main: program(gl, S.VS_MAIN, S.FS_MAIN, 'main'), depth: program(gl, S.VS_DEPTH, S.FS_DEPTH, 'depth'),
      sky: program(gl, S.VS_FULL, S.FS_SKYPASS, 'sky'), beam: program(gl, S.VS_BEAM, S.FS_BEAM, 'beam'),
      rain: program(gl, S.VS_RAIN, S.FS_RAIN, 'rain'), ribbon: program(gl, S.VS_RIBBON, S.FS_RIBBON, 'ribbon'),
      sprite: program(gl, S.VS_SPRITE, S.FS_SPRITE, 'sprite'),
    };
    this.vaoFull = gl.createVertexArray();
    this.items = [];
    this.camera = { eye: [0, 2, 60], at: [0, 20, 0], up: [0, 1, 0], fov: .75, near: .5, far: 9000, shift: null };
    this.flash = { k: 0, dir: v3.norm([-.5, .6, -.4]), col: lin('#cfdcff'), pos: [-2000, 900, -3000], center: [0, 8, 0], radius: 70 };
    this.sky = {
      zen: lin('#020409'), hor: lin('#111d30'), town: lin('#33200f'), townAz: 2.3,
      glow: lin('#3c2410'), glowAt: [0, 0], glowR: 650, cloudBase: 950, cover: .72, stars: .6, wind: [.004, .0015], curtain: 1,
    };
    this.amb = { up: lin('#0a1220'), dn: lin('#050608') };
    this.fog = { den: .00055, h: .012, col: lin('#070c15') };
    this.lamps = [];
    this.power = 1; this.halo = .0012; this.wet = 1;
    this.rain = { amount: 1, fall: [1.2, -9, .6], len: .55, width: 1.1, z0: 1.5, z1: 140 };
    this.beams = [];
    this.ribbons = [];
    this.sprites = [];
    this._rainInit(); this._coneInit(); this._dyn();
  }

  // A mesh of geo.js triangles. kind 'main' is lit; set .model to move it, .visible to hide it.
  mesh(geo, o = {}) {
    const gl = this.gl;
    if (!geo.idx.length) return { visible: false, model: M.id() };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const sizes = [3, 3, 4, 4]; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const m = { vao, count: geo.idx.length, model: M.id(), visible: true, cast: o.cast ?? true, cull: o.cull ?? false };
    this.items.push(m);
    return m;
  }
  _rainInit() {
    const gl = this.gl, vao = this.rainVao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const corners = new Float32Array([-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]);
    const cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    const seeds = new Float32Array(RAIN * 4);
    let s = 12345;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < RAIN * 4; i++) seeds[i] = rnd();
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }
  _coneInit() {
    // a unit cone along +Z (apex at 0, radius 1 at z = 1), open at the far end
    const gl = this.gl, n = 40, pos = [];
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      pos.push(0, 0, 0, Math.cos(a0), Math.sin(a0), 1, Math.cos(a1), Math.sin(a1), 1);
    }
    const vao = this.coneVao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    this.coneCount = pos.length / 3;
  }
  _dyn() {
    const gl = this.gl;
    const mk = cap => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, cap * 32, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.bindVertexArray(null);
      return { vao, b, cap, buf: new Float32Array(cap * 8), n: 0 };
    };
    this.rib = mk(24000); this.spr = mk(6 * 256);
  }

  _view() {
    const c = this.camera, aspect = this.w / this.h;
    const V = M.lookAt(c.eye, c.at, c.up || [0, 1, 0]);
    const P = M.persp(c.fov, aspect, c.near, c.far);
    if (c.shift) { P[8] -= c.shift[0] * 2; P[9] -= c.shift[1] * 2; }
    return { V, P, VP: M.mul(P, V) };
  }
  _flashVP() {
    const f = this.flash, r = f.radius, c = f.center;
    const eye = v3.add(c, v3.mul(v3.norm(f.dir), r * 3));
    const up = Math.abs(f.dir[1]) > .98 ? [1, 0, 0] : [0, 1, 0];
    return M.mul(M.ortho(-r, r, -r, r, r * .5, r * 6), M.lookAt(eye, c, up));
  }
  /** The world direction through a point of the frame (sx, sy from the top left, 0..1). */
  rayAt(sx, sy) {
    const { VP } = this._view(), I = M.invert(VP);
    const a = M.point(I, [sx * 2 - 1, 1 - sy * 2, -1]), b = M.point(I, [sx * 2 - 1, 1 - sy * 2, 1]);
    return v3.norm(v3.sub(b, a));
  }
  // Where a world point lands in the frame, in pixels (for labels and actors), and its depth.
  project(p) {
    const { VP } = this._view();
    const q = M.point(VP, p);
    return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[2]];
  }

  _sky(p) {
    const gl = this.gl, u = p.u, s = this.sky, f = this.flash, set3 = (n, v) => { if (u[n]) gl.uniform3f(u[n], v[0], v[1], v[2]); };
    const set1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
    set3('uEye', this.camera.eye); set3('uZen', s.zen); set3('uHor', s.hor); set3('uTown', s.town); set3('uGlowCol', s.glow);
    set3('uFlashCol', f.col); set3('uBolt', f.pos);
    if (u.uGlowAt) gl.uniform2f(u.uGlowAt, s.glowAt[0], s.glowAt[1]);
    if (u.uWind) gl.uniform2f(u.uWind, s.wind[0], s.wind[1]);
    set1('uTime', this.time); set1('uGlowR', s.glowR); set1('uTownAz', s.townAz); set1('uCloudBase', s.cloudBase); set1('uCover', s.cover);
    set1('uStars', s.stars); set1('uFlash', f.k); set1('uCurtain', s.curtain);
  }
  _lamps(p) {
    const gl = this.gl, u = p.u;
    if (!u.uL) return;
    const L = this.lamps.slice(0, S.MAXL), arr = new Float32Array(S.MAXL * 16);
    L.forEach((l, i) => {
      const c = l.color, k = l.power ?? 1, d = l.dir ? v3.norm(l.dir) : [0, 0, 0];
      arr.set([l.pos[0], l.pos[1], l.pos[2], l.range ?? 40, c[0] * k, c[1] * k, c[2] * k, l.glare ?? 0,
        d[0], d[1], d[2], Math.cos(l.inner ?? .3), Math.cos(l.outer ?? .5), 0, 0, 0], i * 16);
    });
    gl.uniform4fv(u.uL, arr); gl.uniform1i(u.uNL, L.length);
  }
  _draw(p, VP, filter) {
    const gl = this.gl, u = p.u;
    for (const m of this.items) {
      if (!m.visible || !m.vao || !filter(m)) continue;
      if (m.cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(u.uModel, false, m.model);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }

  render(t, grade = {}) {
    const gl = this.gl, w = this.w, h = this.h;
    this.time = t;
    const { V, VP } = this._view();
    const right = [V[0], V[4], V[8]], up = [V[1], V[5], V[9]], fwd = [-V[2], -V[6], -V[10]];
    const FVP = this._flashVP();
    const flashOn = this.flash.k > .002;
    // 1. the lightning's shadow
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (flashOn) {
      const p = this.P.depth; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, FVP);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      this._draw(p, FVP, m => m.cast);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. sky, world, shafts, rain, bolt and flares into the multisampled frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFbo); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    {
      const p = this.P.sky; gl.useProgram(p); this._sky(p); this._lamps(p);
      gl.uniformMatrix4fv(p.u.uInvVP, false, M.invert(VP)); gl.uniform2f(p.u.uRes, w, h); gl.uniform1f(p.u.uHalo, this.halo);
      gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    {
      const p = this.P.main, u = p.u; gl.useProgram(p); this._sky(p); this._lamps(p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSVP, false, FVP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 0);
      gl.uniform1f(u.uShadowTex, this.shadowSize); gl.uniform1f(u.uFlashOn, flashOn ? 1 : 0);
      const fd = v3.norm(this.flash.dir);
      gl.uniform3f(u.uFlashDir, fd[0], fd[1], fd[2]);
      gl.uniform3fv(u.uAmbUp, this.amb.up); gl.uniform3fv(u.uAmbDn, this.amb.dn);
      gl.uniform3fv(u.uRight, right); gl.uniform3fv(u.uUp, up); gl.uniform3fv(u.uFogCol, this.fog.col);
      gl.uniform1f(u.uFogDen, this.fog.den); gl.uniform1f(u.uFogH, this.fog.h); gl.uniform1f(u.uPower, this.power);
      gl.uniform1f(u.uHalo, this.halo); gl.uniform1f(u.uWetK, this.wet);
      this._draw(p, VP, () => true);
    }
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // light shafts
    if (this.beams.length) {
      const p = this.P.beam, u = p.u; gl.useProgram(p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, this.camera.eye); gl.uniform1f(u.uTime, t);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.bindVertexArray(this.coneVao);
      for (const b of this.beams) {
        const ax = v3.norm(b.axis), r = Math.tan(b.angle) * b.len;
        const tmp = Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        const xa = v3.norm(v3.cross(tmp, ax)), ya = v3.cross(ax, xa);
        const model = [xa[0] * r, xa[1] * r, xa[2] * r, 0, ya[0] * r, ya[1] * r, ya[2] * r, 0, ax[0] * b.len, ax[1] * b.len, ax[2] * b.len, 0, b.apex[0], b.apex[1], b.apex[2], 1];
        gl.uniformMatrix4fv(u.uModel, false, model);
        gl.uniform3fv(u.uApex, b.apex); gl.uniform3fv(u.uAxis, ax); gl.uniform3fv(u.uCol, b.col);
        gl.uniform1f(u.uCos, Math.cos(b.angle)); gl.uniform1f(u.uLen, b.len); gl.uniform1f(u.uK, b.k ?? 1);
        // front faces where the eye is outside the cone, back faces where it is inside
        const inside = v3.dot(v3.norm(v3.sub(this.camera.eye, b.apex)), ax) > Math.cos(b.angle);
        gl.cullFace(inside ? gl.FRONT : gl.BACK);
        gl.drawArrays(gl.TRIANGLES, 0, this.coneCount);
      }
      gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE);
    }
    // rain
    if (this.rain.amount > 0) {
      const p = this.P.rain, u = p.u, r = this.rain; gl.useProgram(p); this._lamps(p);
      gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.uniform3fv(u.uEye, this.camera.eye); gl.uniform3fv(u.uFwd, fwd); gl.uniform3fv(u.uRight, right); gl.uniform3fv(u.uUp, up);
      gl.uniform3fv(u.uFlashCol, this.flash.col); gl.uniform3fv(u.uFall, r.fall);
      gl.uniform1f(u.uTime, t); gl.uniform1f(u.uLen, r.len); gl.uniform1f(u.uWidth, r.width / h);
      gl.uniform1f(u.uTan, Math.tan(this.camera.fov / 2)); gl.uniform1f(u.uAspect, w / h);
      gl.uniform1f(u.uZ0, r.z0); gl.uniform1f(u.uZ1, r.z1); gl.uniform1f(u.uFlash, this.flash.k); gl.uniform1f(u.uAmount, r.amount);
      gl.bindVertexArray(this.rainVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(RAIN * Math.min(1, r.amount * 1.5)));
    }
    // ribbons (the bolt): quads that face the camera along each polyline
    if (this.ribbons.length) {
      const R = this.rib, buf = R.buf; let n = 0;
      const push = (p, c, x) => { if (n + 1 > R.cap) return; buf.set([p[0], p[1], p[2], 1, c[0], c[1], c[2], x], n * 8); n++; };
      for (const rb of this.ribbons) {
        const pts = rb.pts;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], wa = rb.w[i] ?? rb.w, wb = rb.w[i + 1] ?? rb.w;
          const d = v3.norm(v3.sub(b, a));
          const toEye = v3.norm(v3.sub(this.camera.eye, a));
          const sd = v3.norm(v3.cross(d, toEye));
          const ka = rb.k ? rb.k[i] : 1, kb = rb.k ? rb.k[i + 1] : 1;
          const ca = v3.mul(rb.col, ka), cb = v3.mul(rb.col, kb);
          const a0 = v3.sub(a, v3.mul(sd, wa)), a1 = v3.add(a, v3.mul(sd, wa)), b0 = v3.sub(b, v3.mul(sd, wb)), b1 = v3.add(b, v3.mul(sd, wb));
          push(a0, ca, -1); push(a1, ca, 1); push(b1, cb, 1); push(a0, ca, -1); push(b1, cb, 1); push(b0, cb, -1);
        }
      }
      const p = this.P.ribbon; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * 8));
      gl.bindVertexArray(R.vao); gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    // flares
    if (this.sprites.length) {
      const R = this.spr, buf = R.buf; let n = 0;
      for (const s of this.sprites) { if (n + 6 > R.cap) break; for (let k = 0; k < 6; k++) { buf.set(s, n * 8); n++; } }
      const p = this.P.sprite; gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform3fv(p.u.uRight, right); gl.uniform3fv(p.u.uUp, up); gl.uniform3fv(p.u.uEye, this.camera.eye);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * 8));
      gl.bindVertexArray(R.vao); gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // 3. resolve, then the film's post
    this.post.resolve(this.msFbo);
    this.post.finish(grade);
  }
}
