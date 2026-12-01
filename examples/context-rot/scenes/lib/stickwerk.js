// Stickwerk: der Renderer dieses Films. Leinen, Garn, Knoten, Filz, Nadel und Rahmen werden pro Bild
// gerechnet, nichts ist ein Foto. Jeder Stich ist eine eigene kleine Form mit Hoehe, Glanz und Schatten.
//
// Ablauf pro Bild (alles in doppelter Aufloesung, am Ende verkleinert):
//   1  Tinte        Vorzeichnung auf dem Stoff
//   2  G-Buffer     alle Stiche: Farbe, Normale, Hoehe, Fadenrichtung
//   3  Schweber     Schatten von Nadel und Arbeitsfaden
//   4  Licht        Stoff, Rahmen und Tisch werden hier gerechnet; Schatten und Kontakt aus der Hoehe
//   5  Schweber     Nadel und Arbeitsfaden selbst
//   6  Ausgabe      verkleinern, Vignette, Korn
import { SH } from './shaders.js';

export const GROUPS = 512;      // Platz fuer Stichgruppen (Fortschritt, Lage)
export const STRIDE = 16;       // Zahlen pro Stich
export const FSTRIDE = 12;      // Zahlen pro Schweber-Stueck

export class Stickwerk {
  constructor(canvas, width, height, { ss = 2 } = {}) {
    this.canvas = canvas; this.w = width; this.h = height; this.ss = ss;
    canvas.width = width; canvas.height = height;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 fehlt');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float-Rendertargets fehlen');
    gl.getExtension('OES_texture_float_linear');
    this.W = width * ss; this.H = height * ss;
    this.P = {
      gbuf: this._prog(SH.VS_STITCH, SH.FS_GBUF, 'gbuf'),
      ink: this._prog(SH.VS_STITCH, SH.FS_INK, 'ink'),
      fsh: this._prog(SH.VS_FLOAT, SH.FS_FLOAT_SHADOW, 'fsh'),
      fcol: this._prog(SH.VS_FLOAT, SH.FS_FLOAT, 'fcol'),
      light: this._prog(SH.VS_FULL, SH.FS_LIGHT, 'light'),
      out: this._prog(SH.VS_FULL, SH.FS_OUT, 'out'),
    };
    // Ziele
    this.tAlb = this._tex(this.W, this.H, gl.RGBA8, gl.LINEAR);
    this.tNH = this._tex(this.W, this.H, gl.RGBA16F, gl.LINEAR);
    this.tInk = this._tex(this.W, this.H, gl.RGBA8, gl.LINEAR);
    this.tFsh = this._tex(this.w, this.h, gl.RGBA8, gl.LINEAR);
    this.tLit = this._tex(this.W, this.H, gl.RGBA8, gl.LINEAR);
    this.fG = this._fbo([this.tAlb, this.tNH]);
    this.fInk = this._fbo([this.tInk]);
    this.fFsh = this._fbo([this.tFsh]);
    this.fLit = this._fbo([this.tLit]);
    // Gruppen: Zeile 0 Fortschritt/Deckkraft, Zeile 1 Versatz/Drehung/Massstab, Zeile 2 Drehpunkt
    this.tGroups = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tGroups);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, GROUPS, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    // Geometrie
    const corner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corner);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.corner = corner;
    this.stitch = this._instanced(STRIDE, 4); this.inkB = this._instanced(STRIDE, 4); this.float = this._instanced(FSTRIDE, 3);
    this.vaoFull = gl.createVertexArray();
    this.nStitch = 0; this.nInk = 0;
  }
  _sh(type, src, name) {
    const gl = this.gl, s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader ${name}: ${gl.getShaderInfoLog(s)}`);
    return s;
  }
  _prog(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    const a = this._sh(gl.VERTEX_SHADER, vs, name + '.vs'), b = this._sh(gl.FRAGMENT_SHADER, fs, name + '.fs');
    gl.attachShader(p, a); gl.attachShader(p, b);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Programm ${name}: ${gl.getProgramInfoLog(p)} | vs: ${gl.getShaderInfoLog(a)} | fs: ${gl.getShaderInfoLog(b)} | verloren: ${gl.isContextLost()} | Fehler: ${gl.getError()}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); }
    p.u = u; return p;
  }
  _tex(w, h, ifmt, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  _fbo(colors) {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer unvollstaendig');
    return f;
  }
  _instanced(stride, nAttr) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < nAttr; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    gl.bindVertexArray(null);
    return { vao, buf };
  }
  setStitches(data) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.stitch.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); this.nStitch = data.length / STRIDE; }
  setInk(data) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.inkB.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); this.nInk = data.length / STRIDE; }

  _bind(p, name, tex, unit) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u[name], unit); }
  _full() { const gl = this.gl; gl.bindVertexArray(this.vaoFull); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // S: {cam:{x,y,zoom,rot}, groups:Float32Array(GROUPS*16), light:[x,y,z], floaters:Float32Array, nFloat, frame, look:{...}}
  frame(S) {
    const gl = this.gl, { cam } = S, P = this.P;
    const camV = [cam.x, cam.y, cam.zoom, cam.rot || 0];
    gl.bindTexture(gl.TEXTURE_2D, this.tGroups);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GROUPS, 4, gl.RGBA, gl.FLOAT, S.groups);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const L = S.light, ll = Math.hypot(L[0], L[1], L[2]); const Ln = [L[0] / ll, L[1] / ll, L[2] / ll];
    const look = Object.assign({ pitch: 9, hoop: [0, 0, 0, 0], cloth: [0, 0, 1e6, 1e6], linen: [0.845, 0.80, 0.70], grain: 0.014, vig: 0.22, exposure: 1 }, S.look || {});

    // 1 Tinte
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fInk); gl.viewport(0, 0, this.W, this.H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.nInk) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P.ink); this._bind(P.ink, 'uGroups', this.tGroups, 0);
      gl.uniform4fv(P.ink.u.uCam, camV); gl.uniform2f(P.ink.u.uHalf, this.w / 2, this.h / 2);
      gl.bindVertexArray(this.inkB.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nInk);
      gl.disable(gl.BLEND);
    }
    // 2 G-Buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.viewport(0, 0, this.W, this.H);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    if (this.nStitch) {
      gl.useProgram(P.gbuf); this._bind(P.gbuf, 'uGroups', this.tGroups, 0);
      gl.uniform4fv(P.gbuf.u.uCam, camV); gl.uniform2f(P.gbuf.u.uHalf, this.w / 2, this.h / 2);
      gl.bindVertexArray(this.stitch.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nStitch);
    }
    // 3 Schatten der Schweber
    const nF = S.nFloat || 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fFsh); gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (nF) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.float.buf); gl.bufferData(gl.ARRAY_BUFFER, S.floaters.subarray(0, nF * FSTRIDE), gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.fsh); gl.uniform4fv(P.fsh.u.uCam, camV); gl.uniform2f(P.fsh.u.uHalf, this.w / 2, this.h / 2);
      gl.uniform3f(P.fsh.u.uShadow, -Ln[0] / Ln[2], -Ln[1] / Ln[2], 1);
      gl.bindVertexArray(this.float.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nF);
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    }
    // 4 Licht
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fLit); gl.viewport(0, 0, this.W, this.H);
    gl.useProgram(P.light);
    this._bind(P.light, 'uAlb', this.tAlb, 0); this._bind(P.light, 'uNH', this.tNH, 1); this._bind(P.light, 'uInk', this.tInk, 2); this._bind(P.light, 'uFsh', this.tFsh, 3);
    gl.uniform4fv(P.light.u.uCam, camV); gl.uniform2f(P.light.u.uRes, this.W, this.H); gl.uniform1f(P.light.u.uSS, this.ss);
    gl.uniform3fv(P.light.u.uL, Ln); gl.uniform1f(P.light.u.uPitch, look.pitch);
    gl.uniform4fv(P.light.u.uHoop, look.hoop); gl.uniform4fv(P.light.u.uCloth, look.cloth); gl.uniform3fv(P.light.u.uLinen, look.linen);
    gl.uniform1f(P.light.u.uExposure, look.exposure); gl.uniform1f(P.light.u.uDebug, S.debug || 0);
    this._full();
    // 5 Schweber
    if (nF) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P.fcol); gl.uniform4fv(P.fcol.u.uCam, camV); gl.uniform2f(P.fcol.u.uHalf, this.w / 2, this.h / 2);
      gl.uniform3f(P.fcol.u.uShadow, 0, 0, 0); gl.uniform3fv(P.fcol.u.uL, Ln);
      gl.bindVertexArray(this.float.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nF);
      gl.disable(gl.BLEND);
    }
    // 6 Ausgabe
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(P.out); this._bind(P.out, 'uLit', this.tLit, 0);
    gl.uniform2f(P.out.u.uRes, this.w, this.h); gl.uniform1f(P.out.u.uFrame, S.frame || 0);
    gl.uniform1f(P.out.u.uGrain, look.grain); gl.uniform1f(P.out.u.uVig, look.vig);
    this._full();
    gl.bindVertexArray(null);
  }
}
