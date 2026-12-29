// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * crayon medium, the paper: wax laid on a sheet with a tooth, a watercolour wash the wax resists,
 * cut-out pieces of paper that move over the page, and the page turned at the end.
 *
 * A scene draws its wax on 2D canvases: every stroke in its crayon's colour, its alpha the
 * pressure, so strokes laid over each other build up wax. `render()` makes the page in one WebGL2
 * pass. The shader is the medium:
 * - The paper: a warm drawing paper with a little mottling and a few fibres, and its tooth, a
 *   fine relief of hills and pits fixed to the sheet.
 * - The wax: it catches on the tooth's hills first. Light pressure leaves wax on the hills only,
 *   so the paper shows through in pits all over the stroke; pressure and strokes laid over each
 *   other fill the pits until the colour is solid. The wax has a faint sheen on its hills and a
 *   few crumbs at its edges, and every colour varies a little within a stroke.
 * - The wash (`P.wash`): watercolour brushed over the drawing. It stains the paper, settles in the
 *   pits, flows unevenly and dries darker at its edges; the wax sheds it, so whatever was drawn
 *   in wax, even in white, stays bright where the wash goes over it (crayon resist).
 * - Cut-outs (`P.cut(i, T)`, three of them): pieces of drawn paper cut round their drawing with a
 *   small margin, lying over the page and casting a soft shadow on it. Each has its own sheet, so
 *   its tooth moves and grows with it: a cut-out can walk across the page or fly at the camera
 *   without its texture swimming.
 * - The grain of the film, stepping twelve times a second, and a soft falloff toward the corners.
 * - The exit: the page is turned from the lower right corner; its back passes over the picture
 *   and a fresh sheet lies under it.
 */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D WAX, WASH, C1, C2, C3;
uniform vec2 R;
uniform vec3 cam, T1, T2, T3, on, al;
uniform float U, gseed, turn, tooth, washOn;
uniform vec3 paperC;
out vec4 o;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }

// the tooth at sheet point q (px): hills ~3 px across, a coarser swell, a few fibres
float toothAt(vec2 q){
  float t = .5 * vn(q * .42) + .3 * vn(q * 1.05 + 7.3) + .2 * vn(q * .17 + 3.1);
  float fib = vn(vec2(q.x * .03 + q.y * .011, q.y * .5 - q.x * .2));
  return clamp(t + .12 * (fib - .5), 0., 1.);
}

// the paper at sheet point q: a little mottling and a few fibres
vec3 paperAt(vec2 q, float salt){
  vec2 s = q / U + salt * 13.7;
  float mott = fbm(s * .35) - .5;
  return paperC * (1. + .035 * mott) - vec3(.02, .025, .035) * smoothstep(.62, .9, vn(s * vec2(.6, 7.) + 4.)) * .4;
}

// wax w laid on 'under' at sheet point q
vec3 waxOn(vec3 under, vec4 w, vec2 q){
  if (w.a < .004) return under;
  // the hand presses a little harder here and lighter there
  float h = toothAt(q * tooth), a = w.a * (.84 + .3 * vn(q / U * .11 + 5.));
  // it catches on the hills first; pressure and layers fill the pits
  float thr = 1.06 - a * 1.12;
  float c = smoothstep(thr - .07, thr + .07, h);
  // a colour is never quite even in a stroke
  vec3 col = w.rgb * (1. + .07 * (vn(q * .09 + 2.) - .5) + .05 * (vn(q * .6) - .5));
  // Light grazes the wax. Pressing a broad flat stroke seals the low points
  // and flattens the tooth, leaving a soft glint only on the burnished face.
  float burnish = smoothstep(.72, 1., a);
  float slope = h - toothAt(q * tooth - vec2(.57, .81));
  float ridges = smoothstep(.08, .38, slope) * smoothstep(.46, .78, h);
  col *= 1. + slope * (.26 - .17 * burnish);
  col += vec3(.136, .113, .09) * ridges * (.45 + burnish);
  c = mix(c, 1., .32 * burnish);
  // Flakes of soft wax break off where contact is patchy.
  float crumb = step(.985, h21(floor(q * .5) + 3.7)) * smoothstep(.05, .3, a) * (1. - smoothstep(.5, .8, a));
  c = clamp(max(c, crumb * .8), 0., 1.) * .98;
  return mix(under, col, c);
}

// the page itself: paper, the wash, the wax
vec3 base(vec2 px){
  vec2 uv = px / R, q = (px - cam.xy) / cam.z;
  vec3 col = paperAt(q, 0.);
  if (washOn > .5) {
    // the wet edge wanders a little
    vec2 s0 = q / U, wu = uv + (vec2(vn(s0 * .45), vn(s0 * .45 + 7.)) - .5) * 1.6 * U / R;
    vec4 wa = textureLod(WASH, wu, 0.);
    if (wa.a > .003) {
      // uneven flow, pigment in the pits, darker toward the wet edge where it dried
      float bl = textureLod(WASH, wu, 4.).a;
      float h = toothAt(q * tooth);
      float flow = fbm(q / U * .22 + 5.);
      float d = wa.a * (.74 + .42 * flow) * (1. + 1.1 * clamp(wa.a - bl, 0., 1.)) * (.84 + .32 * (1. - h));
      // Colour collects against the edge of a wax line in the same paper pits.
      vec2 dx = vec2(U * .23 / R.x, 0.), dy = vec2(0., U * .23 / R.y);
      float rim = max(max(textureLod(WAX, uv - dx, 0.).a, textureLod(WAX, uv + dx, 0.).a),
                      max(textureLod(WAX, uv - dy, 0.).a, textureLod(WAX, uv + dy, 0.).a));
      d *= 1. + .62 * rim * (1. - h);
      col *= pow(max(wa.rgb, vec3(.02)), vec3(clamp(d, 0., 1.5)));
    }
  }
  return waxOn(col, textureLod(WAX, uv, 0.), q);
}

// a cut-out piece of paper over 'col': its shadow, its margin, its own paper and wax
vec3 cutOut(sampler2D S, vec3 T, vec2 px, vec3 col, float salt, float alpha){
  vec2 uv = px / R;
  float z = T.z;
  float lm = log2(max(1., 2.2 * U * z)), ls = log2(max(1., 3. * U * z));
  float sh = textureLod(S, uv - vec2(.3, .75) * U * z / R, ls).a;
  vec4 w = textureLod(S, uv, 0.);
  float am = textureLod(S, uv, lm).a;
  float sheet = max(smoothstep(.06, .1, am), smoothstep(.02, .15, w.a)) * alpha;
  col *= 1. - .32 * alpha * smoothstep(.0, .35, sh) * (1. - sheet);
  if (sheet <= 0.) return col;
  vec2 q = (px - T.xy) / z;
  // the cut edge catches a little shade
  vec3 pc = paperAt(q, salt) * (1. - .09 * (1. - smoothstep(.1, .22, am)));
  return mix(col, waxOn(pc, w, q + salt * 97.), sheet);
}

vec3 scene(vec2 px){
  vec3 col = base(px);
  if (on.x > .5) col = cutOut(C1, T1, px, col, 1., al.x);
  if (on.y > .5) col = cutOut(C2, T2, px, col, 2., al.y);
  if (on.z > .5) col = cutOut(C3, T3, px, col, 3., al.z);
  return col;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec3 col;
  if (turn <= 0.) col = scene(px);
  else {
    // the page is turned from its lower right corner: a fold line sweeps up and over to the left;
    // beyond it lies a fresh sheet, on this side of it the page's back covers the picture
    vec2 n = normalize(vec2(1., .42));
    float span = dot(R, n) * 1.15;
    float d0 = span * (1. - turn) - span * .05;
    float d = dot(px, n) - d0;
    if (d > 0.) {
      // the fresh sheet, in the shadow of the lifted page near the fold
      col = paperAt(px + 9. * U, 4.) * (1. - .22 * exp(-d / (3. * U)));
    } else {
      vec2 src = px - 2. * d * n;          // where this point of the back came from
      bool back = src.x < R.x && src.y < R.y && src.x > 0. && src.y > 0.;
      if (back) {
        // the back of the page: paper, a faint ghost of the drawing through it, shaded by its curl
        vec3 ghost = scene(src);
        float curl = smoothstep(0., 18. * U, -d);
        col = mix(paperC * .97, ghost, .1) * (.86 + .14 * curl);
      } else col = scene(px);
    }
  }
  // sunlit studio desk illumination from upper-left + warm paper highlight / cool shadow contrast
  vec2 uv = px / R;
  vec2 kd = (uv - vec2(.34, .28)) * vec2(R.x / R.y, 1.);
  col *= mix(.93, 1.05, exp(-dot(kd, kd) * .55));
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.96, .97, 1.04), vec3(1.03, 1.01, .97), smoothstep(.18, .85, luma));
  col = clamp((col - .5) * 1.05 + .5, 0., 1.);
  // film grain, twelve steps a second, and a soft falloff
  float g = h21(px * .73 + gseed * 17.31) + h21(px * .73 + gseed * 31.1 + 7.1) - 1.;
  col += g * .014;
  vec2 v2 = uv - .5;
  col *= 1. - .16 * dot(v2, v2) * 2.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/**
 * The page for a canvas of width × height (u = 1 vmin in px): `wax` is the 2D context a scene
 * draws its strokes on, `useWash()` the one it brushes watercolour on (both under the page's
 * camera), `cut(i, T)` the context of cut-out i (0…2) with its own sheet → screen transform
 * T = [ox, oy, z]; `render()` makes the frame.
 */
export function paper(canvas, { width, height, u }) {
  canvas.width = width; canvas.height = height;
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = name => gl.getUniformLocation(pr, name);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  // five sheets: the wax of the page, its wash, three cut-outs (all but the wax with mipmaps, for margins, shadows and wet edges)
  const names = ['WAX', 'WASH', 'C1', 'C2', 'C3'];
  const sheets = names.map((name, i) => {
    const c = mk(width, height), tex = gl.createTexture(), mip = i > 0;
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U(name), i);
    return { c, g: c.getContext('2d'), tex, mip, used: false, T: [0, 0, 1], a: 1 };
  });
  const clear = (S, T) => { const g = S.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, width, height); g.setTransform(T[2], 0, 0, T[2], T[0], T[1]); };
  const P = {
    W: width, H: height, u, cam: [0, 0, 1],
    wax: sheets[0].g, wash: sheets[1].g,
    /** Clears every sheet and sets the camera [ox, oy, z] (sheet → screen) on the wax and the wash. */
    begin(cam = [0, 0, 1]) {
      P.cam = cam;
      clear(sheets[0], cam);
      for (const S of sheets) S.used = S === sheets[0];
    },
    /** The wash's 2D context for this frame (under the page's camera). */
    useWash() { const S = sheets[1]; if (!S.used) { clear(S, P.cam); S.used = true; } return S.g; },
    /** Cut-out i (0…2) for this frame with its sheet → screen transform T and its opacity: returns its 2D context. */
    cut(i, T = [0, 0, 1], alpha = 1) {
      const S = sheets[2 + i];
      if (!S.used) { clear(S, T); S.used = true; }
      S.T = T; S.a = alpha; S.g.setTransform(T[2], 0, 0, T[2], T[0], T[1]);
      return S.g;
    },
    /** Makes the frame: paper colour, time (for the grain), turn 0…1 (the page turned at the exit), tooth (its scale). */
    render({ paper: paperHex = '#f6efe0', time = 0, turn = 0, tooth = 1 } = {}) {
      gl.viewport(0, 0, width, height);
      sheets.forEach((S, i) => {
        if (!S.used) return;
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, S.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S.c);
        if (S.mip) gl.generateMipmap(gl.TEXTURE_2D);
      });
      const [, , c1, c2, c3] = sheets;
      gl.uniform2f(U('R'), width, height);
      gl.uniform3f(U('cam'), P.cam[0], P.cam[1], P.cam[2]);
      gl.uniform3f(U('T1'), ...c1.T); gl.uniform3f(U('T2'), ...c2.T); gl.uniform3f(U('T3'), ...c3.T);
      gl.uniform3f(U('on'), +c1.used, +c2.used, +c3.used);
      gl.uniform3f(U('al'), c1.a, c2.a, c3.a);
      gl.uniform1f(U('washOn'), +sheets[1].used);
      gl.uniform1f(U('U'), u);
      gl.uniform1f(U('gseed'), Math.floor(time * 12) % 997);
      gl.uniform1f(U('turn'), turn);
      gl.uniform1f(U('tooth'), tooth * Math.max(0.75, Math.min(1.25, 1080 / Math.min(width, height))));
      gl.uniform3f(U('paperC'), ...hex(paperHex));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // wait for the GPU, so the frame is complete when it is captured
    },
  };
  return P;
}
