// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * engraving medium, the press: an intaglio print on a sheet of heavy wove paper.
 *
 * A frame is one impression. The scene draws the engraved lines (red = black ink, green = the
 * second ink) on one 2D canvas and the colourist's washes on another; `render()` prints them in
 * one WebGL2 pass. The shader is the medium:
 * - Paper: warm wove paper, felted fibres and a faint cloud, a few spots of foxing.
 * - The platemark: the copper plate was pressed into the damp sheet, so a rectangle with rounded
 *   corners sits a little lower, its bevelled edge catching the light on two sides and in shadow
 *   on the others; inside it the paper is pressed smooth and carries the plate tone, the thin
 *   film of ink the wiping left behind: streaked by the hand, heavier towards the plate's edges,
 *   and drawn out of the lines into a soft haze round the darkest passages.
 * - Ink: warm black, standing a hair proud of the paper. A fine line holds less ink and prints
 *   lighter, a broad one is full black with a few specks of paper where the tooth stood up.
 * - Washes: transparent watercolour laid by hand over the print: darker where the brush stopped
 *   and the pigment dried at the edge, granulating in the paper's tooth, a little uneven.
 * - The tissue guard: at the exit a sheet of tissue comes down over the plate from the top, and
 *   everything under it goes soft and pale.
 * - The lens (the signature block): a reading glass held over the sheet, its rim in brass, its
 *   glass bending the view at the edge, its shadow on the paper.
 *
 * The paper is anchored to the sheet (the camera moves it with the lines).
 */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D INK, WASH;
uniform vec2 R;
uniform vec3 cam;
uniform float U, depth, ptone, wseed, tissue, washK, inkK;
uniform vec4 plate, lens;
uniform vec3 paperC, inkC, accC;
out vec4 o;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
const vec3 L = vec3(-0.55, -0.62, 0.56);

// signed distance to the plate's rounded rectangle (sheet px), negative inside
float sdPlate(vec2 q){
  vec2 c = (plate.xy + plate.zw) * .5, hs = (plate.zw - plate.xy) * .5;
  float rad = .9 * U;
  vec2 d = abs(q - c) - hs + rad;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - rad;
}
// the sheet's height: the pressed plate area sits lower, its edge a bevel
float sheetH(vec2 q){
  if (plate.z <= plate.x) return 0.;
  float sd = sdPlate(q), bev = 1.1 * U;
  return -depth * (1. - smoothstep(-bev, .15 * U, sd));
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  float z = cam.z;
  vec2 q = (px - cam.xy) / z;
  vec2 tpx = px;
  float inLens = 0., ld = 1e9;
  if (lens.w > 0.) {
    ld = length(px - lens.xy);
    if (ld < lens.z) {
      inLens = 1.;
      // the glass bends the view toward its rim
      float rr = ld / lens.z;
      tpx = lens.xy + (px - lens.xy) * (1. - .1 * rr * rr * rr);
      vec2 qc = (lens.xy - cam.xy) / z;
      q = qc + (tpx - lens.xy) / (z * lens.w);
    }
  }
  vec2 uv = tpx / R;
  vec2 s = q / U;
  float mag = inLens > 0. ? lens.w : 1.;

  // paper: felted fibres, a cloud, the tooth
  float cloud = fbm(s * .32) - .5;
  float fib = vn(rot(.6) * s * vec2(7., .7)) + vn(rot(-1.1) * s * vec2(6.5, .6)) + vn(rot(2.3) * s * vec2(8., .8)) - 1.5;
  float tooth = vn(s * 9.) * .6 + vn(s * 21. + 3.) * .4;
  float sd = plate.z > plate.x ? sdPlate(q) : 1e9;
  float inPlate = 1. - smoothstep(-.6 * U, 0., sd);
  float pressK = mix(1., .55, inPlate);
  vec3 col = paperC * (1. + .04 * cloud + pressK * (.02 * fib + .016 * (tooth - .5)));
  // A laid sheet catches light on the fine wires, and more strongly on the chain wires.
  vec2 laid = s + .024 * vec2(cloud, fib);
  vec2 phase = fract(laid * vec2(.157, 2.95));
  float chain = 1. - smoothstep(0., .023, abs(phase.x - .5));
  float wires = sin(6.283185 * phase.y) * (1. - smoothstep(.22, .55, fwidth(laid.y) * 2.95));
  col *= 1. + (.018 * wires - .029 * chain) * pressK;
  // foxing: a few small rust spots
  vec2 fc = floor(s * .2), ff = fract(s * .2);
  float has = step(.84, h21(fc + 3.7));
  vec2 cp = vec2(.2, .2) + .6 * vec2(h21(fc + 1.3), h21(fc + 5.1));
  float fd = length(ff - cp) / (.02 + .04 * h21(fc + 9.));
  col *= 1. - has * (.05 + .05 * vn(s * 2.)) * exp(-fd * fd * 1.6) * vec3(.6, 1., 1.6);

  // the platemark's relief, lit from the upper left
  float e = .25 * U, h0 = sheetH(q);
  vec2 gq = vec2(sheetH(q + vec2(e, 0)) - sheetH(q - vec2(e, 0)), sheetH(q + vec2(0, e)) - sheetH(q - vec2(0, e))) / (2. * e);
  vec3 n = normalize(vec3(-gq, 1.));
  col *= 1. + .75 * (dot(n, normalize(L)) - normalize(L).z);
  // the paper's tooth, lit
  col *= 1. + .05 * pressK * (vn(s * 9. + vec2(.06, .07)) - vn(s * 9.));

  // plate tone: the film of ink the wiping left, streaked, heavier toward the plate's edges
  vec4 m = texture(INK, uv);
  float halo = 0.;
  if (ptone > 0. && inPlate > 0.) {
    vec2 rad = vec2(.9 * U * z * mag) / R;
    for (int i = 0; i < 8; i++) { float a = float(i) * .785398; halo += texture(INK, uv + vec2(cos(a), sin(a)) * rad).r; }
    halo /= 8.;
    float wipe = fbm(rot(.5 + .4 * sin(s.y * .03)) * s * vec2(.18, 1.4) + wseed);
    float edge = smoothstep(-5. * U, -.6 * U, sd);
    float t = ptone * inPlate * (.55 + .9 * wipe + 1.1 * edge) + ptone * 3.2 * halo * inPlate;
    col = mix(col, col * mix(vec3(1.), inkC * 2.4 + .35, .5), clamp(t, 0., .25));
  }

  // the colourist's washes
  vec4 w = texture(WASH, uv);
  if (w.a > .003) {
    vec2 rad = vec2(.45 * U * z * mag) / R;
    float avg = 0.;
    for (int i = 0; i < 8; i++) { float a = float(i) * .785398 + .3; avg += texture(WASH, uv + vec2(cos(a), sin(a)) * rad).a; }
    avg /= 8.;
    float edgeW = clamp(w.a - avg, 0., 1.);
    float dens = w.a * (.86 + .28 * (vn(s * 1.6 + 9.) - .5)) * (.9 + .25 * (tooth - .5) * 2.) + edgeW * 1.1;
    col *= mix(vec3(1.), w.rgb, clamp(dens * washK, 0., 1.));
  }

  // the ink: a hair of spread, thin lines lighter, a few specks of paper in the broad ones
  vec2 p1 = 1. / R;
  float cb = (texture(INK, uv + vec2(p1.x, 0)).r + texture(INK, uv - vec2(p1.x, 0)).r + texture(INK, uv + vec2(0, p1.y)).r + texture(INK, uv - vec2(0, p1.y)).r) * .25;
  float cov = clamp(max(m.r, mix(m.r, cb, .35)), 0., 1.);
  // A trace of burr holds ink on one side of the groove. The tiny wisps
  // follow the wiping direction and stay on the plate under the loupe.
  vec2 wipeDir = normalize(vec2(1., .48 + .25 * sin(s.y * .03)));
  float burr = texture(INK, uv - wipeDir * .145 * U * z * mag / R).r;
  float catchInk = smoothstep(.27, .79, vn(rot(.48) * s * vec2(3.4, 17.)));
  cov += (1. - cov) * .28 * burr * catchInk;
  float dens = pow(cov, .85) * inkK;
  dens *= 1. - .22 * smoothstep(.9, 1., cb) * smoothstep(.6, .92, vn(s * 30. + 11.));
  // the ink stands proud: its edge toward the light catches it a little
  vec2 gi = vec2(texture(INK, uv + vec2(p1.x, 0)).r - texture(INK, uv - vec2(p1.x, 0)).r, texture(INK, uv + vec2(0, p1.y)).r - texture(INK, uv - vec2(0, p1.y)).r);
  // A line has relief even at 1x. The shoulder catches a thin glint and
  // casts a hair of shade on the opposite edge of the groove.
  float relief = clamp(dot(gi, -normalize(L.xy)), -1., 1.);
  col *= 1. + .085 * relief * smoothstep(.12, .78, cb);
  vec3 ink = inkC * (1. + (.23 + .35 * smoothstep(1.5, 4., mag * z)) * relief);
  col = mix(col, ink, clamp(dens, 0., 1.));
  float acc = pow(clamp(m.g, 0., 1.), .85) * inkK;
  col = mix(col, accC, clamp(acc, 0., 1.));

  // the lens: glass, rim and shadow
  if (lens.w > 0.) {
    float dsh = length(px - lens.xy - vec2(1.2, 1.7) * U);
    float shadow = (1. - smoothstep(lens.z * .92, lens.z + 3.2 * U, dsh)) * step(lens.z + 1.15 * U, ld);
    col *= 1. - .26 * shadow;
    if (ld < lens.z) {
      vec2 rel = (px - lens.xy) / lens.z;
      col *= vec3(.988, .994, 1.);
      col += .1 * exp(-pow(length(rel - vec2(-.42, -.48)) / .28, 2.)) + .05 * exp(-pow(length(rel - vec2(.5, .55)) / .18, 2.));
      col *= 1. - .18 * smoothstep(.8, 1., length(rel));
    }
    float ring = smoothstep(lens.z - .15 * U, lens.z + .05 * U, ld) * (1. - smoothstep(lens.z + 1.05 * U, lens.z + 1.2 * U, ld));
    vec2 dirr = normalize(px - lens.xy + 1e-4);
    float lit = dot(dirr, -normalize(L.xy)) * .5 + .5;
    float band = (ld - lens.z) / (1.1 * U);
    vec3 brass = vec3(.55, .41, .19) * (.55 + .7 * lit) * (1. + .35 * sin(band * 3.14159)) + .25 * pow(lit, 6.) * sin(band * 3.14159);
    col = mix(col, brass, ring);
  }

  // the tissue guard, laid over from the top
  if (tissue > 0.) {
    float wv = (vn(vec2(px.x / U * .08, 2.)) - .5) * 2.5 * U;
    float edge = tissue * (R.y + 6. * U) - px.y + wv;
    float cover = smoothstep(-1.2, 1.2, edge);
    vec3 tis = vec3(.965, .955, .93) * (1. + .03 * (fbm(px / U * .6) - .5) + .02 * (vn(rot(.3) * px / U * vec2(5., .5)) - .5));
    col = mix(col, tis, cover * .8);
    col *= 1. - .14 * (1. - cover) * exp(-max(0., -edge) / (1.4 * U));
    col *= 1. + .05 * cover * exp(-max(0., edge) / (.8 * U));
  }

  // a faint vignette, as the lamp falls on the sheet
  vec2 vv = px / R - .5;
  col *= 1. - .07 * dot(vv, vv) * 2.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/**
 * The press for a canvas of width × height (u = 1 vmin in px): `ink` and `wash` are the 2D
 * contexts a scene draws on (sheet coordinates under the camera after `begin(cam)`), `render()`
 * prints them.
 */
export function intaglio(canvas, { width, height, u }) {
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
  const inkC = mk(width, height), washC = mk(width, height);
  const ink = inkC.getContext('2d'), wash = washC.getContext('2d');
  const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const tInk = tex(0), tWash = tex(1);
  gl.uniform1i(U('INK'), 0); gl.uniform1i(U('WASH'), 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const P = {
    W: width, H: height, u, ink, wash, cam: [0, 0, 1],
    /** Clears both layers and sets the camera [ox, oy, z] (sheet → screen) on them. */
    begin(cam = [0, 0, 1]) {
      P.cam = cam;
      for (const g of [ink, wash]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      ink.fillStyle = '#000'; ink.fillRect(0, 0, width, height);
      wash.clearRect(0, 0, width, height);
      for (const g of [ink, wash]) g.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]);
      ink.globalCompositeOperation = 'lighter';
    },
    /**
     * Prints the frame. inks {paper, ink, accent}; plate [x0, y0, x1, y1] (sheet px, the
     * platemark; null = none); depth (px), tone (plate tone), tissue 0…1, lens [cx, cy, r, mag]
     * in screen px (null = none), wash (strength), inkK (ink strength, for fades).
     */
    render({ inks, plate = null, depth = 0.35 * u, tone = 0.05, tissue = 0, lens = null, wash = 1, inkK = 1, seed = 0 } = {}) {
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tInk); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, inkC);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tWash); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, washC);
      gl.uniform2f(U('R'), width, height);
      gl.uniform3f(U('cam'), P.cam[0], P.cam[1], P.cam[2]);
      gl.uniform1f(U('U'), u);
      gl.uniform1f(U('depth'), depth);
      gl.uniform1f(U('ptone'), tone);
      gl.uniform1f(U('wseed'), seed);
      gl.uniform1f(U('tissue'), tissue);
      gl.uniform1f(U('washK'), wash);
      gl.uniform1f(U('inkK'), inkK);
      gl.uniform4f(U('plate'), ...(plate || [1, 1, 0, 0]));
      gl.uniform4f(U('lens'), ...(lens || [0, 0, 0, 0]));
      gl.uniform3f(U('paperC'), ...hex(inks.paper));
      gl.uniform3f(U('inkC'), ...hex(inks.ink));
      gl.uniform3f(U('accC'), ...hex(inks.accent));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // wait for the GPU, so the frame is complete when it is captured
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
  return P;
}
