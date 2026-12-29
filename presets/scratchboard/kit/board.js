// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * scratchboard medium, the board: white clay under a coat of black ink, scratched.
 *
 * A frame is the board as the knife has left it. The scene draws its strokes on one 2D canvas
 * (red = bare clay, green = clay tinted with the amber ink; black paint erases, which is how a
 * near silhouette hides what lies behind it) and the transparent inks laid over the scratches on
 * another; `render()` makes the board in one WebGL2 pass. The shader is the medium:
 * - The ink: a matte black with a faint warmth, the brush's streaks in it and a soft sheen where
 *   the lamp falls on the board.
 * - The clay: chalky white with a grain. Every scratch is a groove: the edge of the ink toward
 *   the light throws a hair of shadow into it, the far edge catches the light, and its walls are
 *   a little ragged where the clay crumbled.
 * - The inks: amber (and the other tints) lie only on the clay; the black stays black.
 * - Crumbs: a few loose flecks of clay on the black, fixed to the board.
 * - The grain of the film, stepping twelve times a second, and a lamp's falloff toward the corners.
 * - The exit: black ink brushed back over the board from the left, wet and glossy at its edge.
 *
 * The board's texture is anchored to the board (the camera moves it with the strokes).
 */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D SCR, TINT;
uniform vec2 R;
uniform vec3 cam;
uniform float U, gseed, cover, tintK, glow;
uniform vec3 boardC, clayC, accC;
out vec4 o;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
const vec2 LD = vec2(-.62, -.78);

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec2 uv = px / R;
  vec2 q = (px - cam.xy) / cam.z;     // board px
  vec2 s = q / U;                     // board vmin

  // the ink: matte, a faint cloud, the brush's long streaks, a sheen where the lamp falls
  float cloud = fbm(s * .25) - .5;
  float streak = vn(rot(.08) * s * vec2(.35, 6.)) - .5;
  vec2 vv = px / R - vec2(.38, .3);
  float sheen = exp(-dot(vv, vv) * 3.2);
  vec3 board = boardC * (1. + .1 * cloud + .05 * streak) + vec3(.022, .02, .017) * sheen;

  // the scratches: coverage, a little ragged at the walls
  vec2 p1 = 1. / R;
  vec4 m = texture(SCR, uv);
  float cr = min(1., m.r + m.g);
  float rag = vn(s * 34.) - .5;
  float cov = clamp(cr + rag * .35 * cr * (1. - cr) * 4., 0., 1.);
  // the groove: the wall toward the light is in shadow, the far wall catches it
  vec2 gi = vec2((texture(SCR, uv + vec2(p1.x, 0)).r + texture(SCR, uv + vec2(p1.x, 0)).g) - (texture(SCR, uv - vec2(p1.x, 0)).r + texture(SCR, uv - vec2(p1.x, 0)).g),
                 (texture(SCR, uv + vec2(0, p1.y)).r + texture(SCR, uv + vec2(0, p1.y)).g) - (texture(SCR, uv - vec2(0, p1.y)).r + texture(SCR, uv - vec2(0, p1.y)).g));
  float wall = clamp(dot(gi, normalize(LD)), -1., 1.);
  float grain = vn(s * 22.) * .6 + vn(s * 57. + 3.) * .4;
  vec3 clay = clayC * (.9 + .1 * grain) * (1. - .2 * max(0., wall)) * (1. + .08 * max(0., -wall));
  // The blade tears out tiny chips where it changes direction. Breaks
  // belong to the board, with an exposed chalk lip beside the darker pit.
  float lip = smoothstep(.22, 1., length(gi));
  float chip = smoothstep(.69, .93, vn(rot(.6) * s * vec2(7., 13.)));
  clay *= 1. + lip * (.08 * grain - .22 * chip);
  cov += (1. - cov) * lip * chip * (.19 + .51 * grain);
  // the amber ink on the clay
  float amb = clamp(m.g / max(.02, m.r + m.g), 0., 1.);
  clay = mix(clay, clay * accC * 1.08, amb);
  // the other inks, laid over the clay only
  vec4 w = texture(TINT, uv);
  if (w.a > .003) {
    float dens = w.a * (.85 + .3 * (vn(s * 1.4 + 9.) - .5)) * tintK;
    clay *= mix(vec3(1.), w.rgb, clamp(dens, 0., 1.));
  }
  vec3 col = mix(board, clay, cov);
  // a soft bloom of the brightest passages, as the eye sees white on black (very little)
  if (glow > 0.) {
    float b = 0.;
    // U already measures 1 vmin in pixels. Keep both rings local at 4K.
    for (int i = 0; i < 8; i++) {
      float a = float(i) * .785398;
      b += texture(SCR, uv + vec2(cos(a), sin(a)) * (.34 + .61 * float(i % 2)) * U * p1).r;
    }
    col += clayC * glow * .05 * b / 8.;
  }

  // crumbs of clay on the black
  vec2 cc = floor(s * 1.3), cf = fract(s * 1.3);
  float has = step(.93, h21(cc + 7.7));
  vec2 cp = .15 + .7 * vec2(h21(cc + 1.9), h21(cc + 4.3));
  float cd = length(cf - cp) / (.02 + .025 * h21(cc + 2.2));
  col = mix(col, clayC * .7, has * exp(-cd * cd * 2.) * (1. - cov) * .7);

  // the exit: black ink brushed back over from the left, its edge wet and glossy
  if (cover > 0.) {
    float wv = (vn(vec2(2., px.y / U * .09)) - .5) * 5. * U + (vn(vec2(7., px.y / U * .6)) - .5) * 1.2 * U;
    float edge = cover * (R.x + 14. * U) - px.x + wv;
    float c = smoothstep(-1.5, 1.5, edge);
    vec3 wet = boardC * .8 + vec3(.06, .055, .05) * exp(-max(0., edge) / (1.6 * U)) * (.6 + .4 * vn(vec2(px.y / U * 1.3, 3.)));
    col = mix(col, wet, c);
  }

  // Directional studio lamp across carved white kaolin clay + crisp velvety India-ink blacks
  vec2 uv2 = px / R;
  vec2 kd = (uv2 - vec2(.34, .30)) * vec2(R.x / R.y, 1.);
  col *= mix(.90, 1.07, exp(-dot(kd, kd) * .60));
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.95, .96, 1.04), vec3(1.04, 1.01, .95), smoothstep(.15, .85, luma));
  // film grain, twelve steps a second, and the lamp's falloff
  float g = h21(px * .73 + gseed * 17.31) + h21(px * .73 + gseed * 31.7 + 9.1) - 1.;
  col += g * .018;
  vec2 v2 = uv2 - .5;
  col *= 1. - .26 * dot(v2, v2) * 2.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/**
 * The board for a canvas of width × height (u = 1 vmin in px): `scr` (the strokes) and `tint`
 * (the inks) are the 2D contexts a scene draws on, `render()` makes the frame.
 */
export function board(canvas, { width, height, u }) {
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
  const scrC = mk(width, height), tintC = mk(width, height);
  const scr = scrC.getContext('2d'), tint = tintC.getContext('2d');
  const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const tScr = tex(0), tTint = tex(1);
  gl.uniform1i(U('SCR'), 0); gl.uniform1i(U('TINT'), 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const P = {
    W: width, H: height, u, scr, tint, cam: [0, 0, 1],
    /** Clears both layers and sets the camera [ox, oy, z] (board → screen) on them. */
    begin(cam = [0, 0, 1]) {
      P.cam = cam;
      for (const g of [scr, tint]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      scr.fillStyle = '#000'; scr.fillRect(0, 0, width, height);
      tint.clearRect(0, 0, width, height);
      for (const g of [scr, tint]) g.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]);
      scr.globalCompositeOperation = 'lighter';
    },
    /**
     * Makes the frame. inks {board, clay, accent}; time (for the grain); cover 0…1 (black ink
     * brushed back over from the left); tint (strength of the inks); glow (0 … 1).
     */
    render({ inks, time = 0, cover = 0, tint: tintK = 1, glow = 0.3 } = {}) {
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tScr); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scrC);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tTint); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tintC);
      gl.uniform2f(U('R'), width, height);
      gl.uniform3f(U('cam'), P.cam[0], P.cam[1], P.cam[2]);
      gl.uniform1f(U('U'), u);
      gl.uniform1f(U('gseed'), Math.floor(time * 12) % 997);
      gl.uniform1f(U('cover'), cover);
      gl.uniform1f(U('tintK'), tintK);
      gl.uniform1f(U('glow'), glow);
      gl.uniform3f(U('boardC'), ...hex(inks.board));
      gl.uniform3f(U('clayC'), ...hex(inks.clay));
      gl.uniform3f(U('accC'), ...hex(inks.accent));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // wait for the GPU, so the frame is complete when it is captured
    },
  };
  return P;
}
