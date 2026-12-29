// GLSL hashes here follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW),
// MIT License, Copyright (c)2014 David Hoskins; the licence text is in NOTICE.txt beside this style.
/**
 * woodcut medium, the press: what the carved block leaves on a sheet of paper.
 *
 * A frame is one impression. The scene draws the carved block as a mask (white where the wood
 * is cut away, black where it stands and takes ink) and up to two colour blocks (alpha where
 * the block carries colour) onto plain 2D canvases; `render()` prints them in one WebGL2 pass.
 * The shader is the medium: oil-based relief ink pressed into soft paper.
 *
 * - The colour blocks print first, each from its own plank (its grain runs its own way, its
 *   colour mottles and thins where the roller laid too little), each a little off register.
 * - The key block prints over them in black. Its edges tear a little where the wood was cut;
 *   the plank's grain shows in the solids (the soft early wood takes less ink than the hard late
 *   wood, open grain leaves fine pale streaks, the lines bend around knots); the roller leaves
 *   faint bands; where the ink runs thin only the tops of the paper's tooth take it; pressure
 *   squeezes a denser rim inside each edge and a faint halo outside it.
 * - The paper is laid paper with its own cloud and fibres; the block's relief bites into it, so
 *   under a raking light the cut-away lines stand up and the inked areas sit a fraction lower.
 *
 * Mode 'block' shows the plank itself, mirror-wise: pale fresh wood in the cuts with lit and
 * shaded walls, the standing surface under glossy black ink. A sheet can be laid over it (the
 * image ghosts through where it is rubbed) and turned over to show the print.
 *
 * The paper and the plank are anchored to the sheet (the camera moves them together); the ink's
 * own texture changes with each impression, about twelve times a second.
 *
 * The idea of a printing pass that tears the mask's edge with noise, streaks the solids with
 * grain, overprints a misregistered colour plate and has a second mode for the inked block
 * follows Lemo-Opuscar's `styles/woodcut/demo/engine/print.js` (MIT License, Copyright (c) 2026
 * SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md); its noise helpers are
 * adapted from there. The plank, knots, tooth, squash, bite, laid paper, two plates, sheet,
 * ghost, turn and roller are written for this preset.
 */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D M, C1, C2;
uniform vec2 R;
uniform vec3 cam;
uniform float U, mode, seed, imp, boil, edge, press, starve, grainAmt, grainAng, grainSp, squash, bite;
uniform vec2 reg1, reg2;
uniform float amt1, amt2, ang1, ang2;
uniform vec3 paperC, inkC, c1C, c2C, woodC;
uniform vec3 L;
uniform float gloss, sheet, ghost, rubX, turn, rollX, rollW;
uniform vec4 rollB, tableB, sheetB;
uniform float inkX;
uniform vec3 tableC;
out vec4 o;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// the plank: growth rings bent by a slow warp and around knots; returns (late wood 0…1, open grain 0…1)
vec2 plank(vec2 q, float ang, float sp, float sd){
  vec2 g = rot(ang) * q;
  float warp = (fbm(g * vec2(.0009, .0035) + sd) - .5) * 90. + (vn(g * vec2(.004, .02) + sd * 3.) - .5) * 9.;
  // knots: one in some cells of a coarse lattice, the rings flow round it
  vec2 cell = floor(g / vec2(1100., 520.));
  float knot = 0.;
  for (int k = 0; k < 4; k++){
    vec2 c = cell + vec2(float(k & 1), float(k >> 1)) - .5;
    float has = step(.6, h21(c + sd));
    vec2 kp = (c + vec2(h21(c + 3.1 + sd), h21(c + 7.7 + sd))) * vec2(1100., 520.);
    vec2 dv = (g - kp) * vec2(.28, 1.);
    float r = length(dv);
    float sz = 16. + 26. * h21(c + 11.3);
    // Curl continuously round the knot. The old sign flip split the grain
    // across its centre. Ease the bending out before the next lattice cell.
    float d = r / sz;
    float bend = has * (1. - smoothstep(.8, 3.55, d));
    warp -= bend * dv.y * 1.16 / (.8 + d * .48);
    knot += has * (1. - smoothstep(.7, 1.18, d)) * (.5 + .5 * cos(r * 1.45 + dv.x * .14));
  }
  float ring = fract((g.y + warp) / max(sp, .1) + .3 * fbm(g * vec2(.0012, .012) + sd));
  float late = smoothstep(.7, .86, ring) * (1. - smoothstep(.94, 1., ring));
  // open grain: a few long pale threads in the soft wood
  float fib = vn(g * vec2(.006, .28) + 7. + sd) * (.6 + .4 * vn(g * vec2(.002, .05) + 2. + sd));
  return vec2(max(late, knot), fib * (1. - .54 * knot));
}

// the colour block's density at a print pixel
float plate(sampler2D C, vec2 px, vec2 reg, vec2 q, vec2 qi, float tooth, float ang, float a, float k){
  vec2 d = (vec2(vn(q * .37 + 31.), vn(q * .37 + 47.)) - .5) * 2. * edge / k;
  float c = texture(C, (px - reg + d) / R).a;
  c = smoothstep(.3, .7, c);
  vec2 pl = plank(q, ang, 18., 5. + ang);
  float dens = .94 + .06 * (fbm(qi * .009) - .5) * 2. - .07 * (1. - pl.x) - .2 * smoothstep(.62, .76, pl.y) * (1. - pl.x);
  dens -= starve * .45 * smoothstep(.5, .85, fbm(qi * .0055 + 9.));
  float cov = smoothstep(1. - dens - .14, 1. - dens + .14, tooth);
  return clamp(c * cov * (.82 + .18 * dens) * a, 0., 1.);
}

// one impression at screen pixel px, the mask read at mpx (mirrored for the block's face), sheet point q
vec3 printed(vec2 px, vec2 mpx, vec2 q, float k){
  vec2 qi = q + imp * vec2(131.7, 71.3) * boil;
  // the roller's flood at the exit: the plank (box rollB) behind it takes ink all over
  float flood = 0.;
  if (rollW > 0.) {
    float wv = (vn(vec2(px.y * .02, 3.)) - .5) * rollW * .18 + (vn(vec2(px.y * .35, 9.)) - .5) * rollW * .03;
    vec2 ee = (vec2(vn(q * .05 + 7.), vn(q * .05 + 13.)) - .5) * 6. / k;
    float inB = step(rollB.x, px.x + ee.x) * step(px.x + ee.x, rollB.z) * step(rollB.y, px.y + ee.y) * step(px.y + ee.y, rollB.w);
    flood = inB * (1. - smoothstep(rollX - rollW * .05, rollX + rollW * .01, px.x + wv));
  }
  // paper: laid lines, chain lines, cloud, fibres; its tooth (surface height)
  float cloud = fbm(q * .0042) - .5;
  float fib = vn(rot(.35) * q * vec2(.9, .035)) + vn(rot(-.8) * q * vec2(.7, .03)) - 1.;
  float tooth = clamp(vn(q * .85) * .55 + vn(q * 2.1 + 4.) * .3 + vn(q * .22) * .15, 0., 1.);
  vec3 col = paperC * (1. + .05 * cloud + .022 * fib + .016 * (h21(floor(q)) - .5));
  col *= 1. - .016 * smoothstep(.55, 1., sin(q.y * 6.2832 / 8.5)) - .022 * smoothstep(.985, 1., sin(q.x * 6.2832 / 270. + 1.));
  // the colour blocks
  float d1 = amt1 > 0. ? plate(C1, mpx, reg1, q, qi, tooth, ang1, amt1, k) * (1. - flood) : 0.;
  float d2 = amt2 > 0. ? plate(C2, mpx, reg2, q, qi, tooth, ang2, amt2, k) * (1. - flood) : 0.;
  col = mix(col, c2C * mix(vec3(1.), col / paperC, .35), d2);
  col = mix(col, c1C * mix(vec3(1.), col / paperC, .3), d1);
  // the key block: a torn edge
  vec2 d = ((vec2(vn(q * .33), vn(q * .33 + 19.7)) - .5) * 2.2 + (vec2(vn(qi * 1.3 + 5.), vn(qi * 1.3 + 9.)) - .5) * .8) * edge / k;
  // In the direction of the open grain the knife lifts long splinters.
  // Limit them to the edge of a channel so the centre remains clean.
  vec2 pl = plank(q, grainAng, grainSp, seed);
  vec2 axis = vec2(cos(grainAng), sin(grainAng));
  float split = smoothstep(.57, .81, pl.y) * (1. - pl.x);
  float m = texture(M, (mpx + d) / R).r;
  float chip = texture(M, (mpx + d + 2.8 * axis / k) / R).r;
  m += max(chip - m, 0.) * split * clamp(grainAmt, 0., 1.) * .79;
  float th = .5 + (vn(qi * .7 + 3.) - .5) * .3 * edge;
  float cut = smoothstep(th - .07, th + .07, m);
  float ink = max(1. - cut, flood);
  // ink film: plank grain, roller bands, starved patches
  float dens = press * (.985 + .015 * (fbm(qi * .006) - .5) * 2.);
  dens -= grainAmt * .06 * (1. - pl.x) * (.6 + .4 * vn(q * vec2(.01, .003) + 4.));
  dens -= grainAmt * .16 * smoothstep(.74, .86, pl.y) * (1. - pl.x);
  dens -= .018 * smoothstep(.2, 1., sin(q.y / 41. + fbm(q * .006) * 2.5));
  dens -= starve * .34 * smoothstep(.56, .86, fbm(qi * .0032 + 3.));
  float cov = max(smoothstep(1. - dens - .1, 1. - dens + .1, tooth), flood * .96);
  // squash: a denser rim inside the edge, a faint halo outside it
  float mb = textureLod(M, mpx / R, 1.6).r;
  float rim = (1. - cut) * smoothstep(.04, .5, mb);
  float halo = cut * (1. - textureLod(M, mpx / R, 1.1).r) * (1. - flood);
  float a = ink * cov * (.86 + .14 * dens) + squash * (.08 * rim * cov + .16 * halo * vn(qi * .9));
  vec3 inkCol = inkC * mix(vec3(1.), c1C / paperC, .14 * d1) * mix(vec3(1.), c2C / paperC, .1 * d2);
  col = mix(col, inkCol, clamp(a, 0., 1.));
  // the bite: under a raking light the cut lines stand up, the inked ground sits lower
  float e = 2.2 / k;
  float hx = textureLod(M, (mpx + vec2(e, 0)) / R, 1.2).r - textureLod(M, (mpx - vec2(e, 0)) / R, 1.2).r;
  float hy = textureLod(M, (mpx + vec2(0, e)) / R, 1.2).r - textureLod(M, (mpx - vec2(0, e)) / R, 1.2).r;
  if (mpx.x != px.x) hx = -hx;
  vec3 n = normalize(vec3(-hx * bite, -hy * bite, 1.));
  col *= 1. + .55 * (dot(n, L) - L.z * n.z) * (1. - flood);
  return col;
}

// the plank's face at screen pixel px, the mask read mirror-wise at mpx
vec3 block(vec2 px, vec2 mpx, vec2 q, float k){
  vec2 pl = plank(q, grainAng, grainSp, seed);
  float m = texture(M, mpx / R).r;
  float mb = textureLod(M, mpx / R, 2.2).r;
  float e = 3. / k;
  vec2 gm = vec2(textureLod(M, (mpx + vec2(e, 0)) / R, 2.).r - textureLod(M, (mpx - vec2(e, 0)) / R, 2.).r,
                 textureLod(M, (mpx + vec2(0, e)) / R, 2.).r - textureLod(M, (mpx - vec2(0, e)) / R, 2.).r);
  gm.x = -gm.x;
  vec3 wood = woodC * (.88 + .16 * pl.x + .06 * (pl.y - .5)) * (1. + .04 * (h21(floor(q)) - .5));
  wood *= .66 + .34 * smoothstep(.25, .95, mb);
  wood *= 1. + .9 * clamp(dot(gm, L.xy), -.45, .45);
  float sh = gloss * (pow(vn(rot(grainAng) * q * vec2(.0022, .3)), 3.) * .45 + .22 * (1. - smoothstep(0., 1.1, length((px / R - vec2(.3, .25)) * vec2(1.2, 1.6)))));
  // left of the brayer (inkX) the face carries fresh, glossy ink; right of it only the carver's dark stain
  float inked = 1. - smoothstep(inkX - 14. / k, inkX + 14. / k, px.x + (vn(vec2(px.y * .025, 5.)) - .5) * 36. / k);
  vec3 stain = mix(inkC, woodC, .24) * (.8 + .38 * pl.x);
  vec3 surf = mix(stain, inkC * (1. + .2 * pl.x) + vec3(sh) * vec3(.95, .92, .88), inked);
  return mix(surf, wood, smoothstep(.35, .65, m));
}

float inBox(vec4 b, vec2 p){ return step(b.x, p.x) * step(p.x, b.z) * step(b.y, p.y) * step(p.y, b.w); }
float boxDist(vec4 b, vec2 p){ vec2 d = max(b.xy - p, p - b.zw); return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
// the bench the plank and the sheet lie on, darker in their shadow
vec3 bench(vec2 px, vec2 q, vec4 b, float k){
  vec2 pl = plank(q * .6, .04, 40., 9.3);
  vec3 c = tableC * (.82 + .28 * pl.x + .05 * (h21(floor(q * .5)) - .5));
  return c * (1. - .5 * exp(-max(boxDist(b, px + vec2(-5., -8.) / k), 0.) * k / 16.));
}
vec3 onBench(vec2 px, vec2 mir, vec2 q, float k){ return inBox(tableB, px) > .5 ? block(px, mir, q, k) : bench(px, q, tableB, k); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  float k = 10.8 / U;
  vec2 q = (px - cam.xy) / cam.z * k;
  vec2 mir = vec2(R.x - px.x, px.y);
  vec3 col;
  if (mode < .5) {
    col = inBox(sheetB, px) > .5 ? printed(px, px, q, k) : bench(px, q, sheetB, k);
  } else {
    col = onBench(px, mir, q, k);
    // a sheet laid over the block (inside sheetB), dropped from the top: its back, the image ghosting through where rubbed
    if (sheet > 0.) {
      float edgeY = sheetB.y + sheet * (sheetB.w - sheetB.y);
      float inX = step(sheetB.x, px.x) * step(px.x, sheetB.z);
      float on = step(sheetB.y, px.y) * step(px.y, edgeY) * inX;
      float shadow = (1. - smoothstep(edgeY, edgeY + 26. / k, px.y)) * (1. - on) * inX * step(px.y, sheetB.w + 26. / k);
      float tooth = vn(q * .85) * .55 + vn(q * 2.1 + 4.) * .3;
      float m = texture(M, mir / R).r;
      float gh = ghost * (1. - m) * (1. - smoothstep(rubX - 60. / k, rubX + 60. / k, px.x)) * (.75 + .25 * tooth);
      vec3 back = paperC * .97 * (1. + .04 * (fbm(q * .0042) - .5)) * (1. - .3 * gh);
      col = mix(col * (1. - .45 * shadow), back, on);
    }
    // the sheet turned over about its upright middle: its back, then its printed face
    if (turn > 0.) {
      float c = cos(turn), cx = (sheetB.x + sheetB.z) * .5, hw = (sheetB.z - sheetB.x) * .5;
      float xs = cx + (px.x - cx) / max(abs(c), 1e-3) * sign(c);
      if (abs(px.x - cx) <= hw * abs(c) && px.y >= sheetB.y && px.y <= sheetB.w) {
        vec2 sp = vec2(xs, px.y);
        vec2 sq = (sp - cam.xy) / cam.z * k;
        vec3 face;
        if (c > 0.) {
          float m = texture(M, vec2(R.x - xs, px.y) / R).r;
          face = paperC * .97 * (1. - .3 * ghost * (1. - m));
        } else {
          face = printed(sp, vec2(R.x - xs, px.y), sq, k);
        }
        col = face * (.78 + .22 * abs(c)) + vec3(.06) * (1. - abs(c)) * step(0., c);
      } else {
        float lift = 1. - abs(c);
        col = onBench(px, mir, q, k) * (1. - .35 * lift * (1. - smoothstep(0., hw, abs(px.x - cx) - hw * abs(c))));
      }
    }
  }
  // Directional workshop lamp across carved relief block & laid paper + warm highlight / rich ink depth.
  vec2 uv2 = px / R;
  vec2 kd = (uv2 - vec2(.34, .30)) * vec2(R.x / R.y, 1.);
  col *= mix(.92, 1.06, exp(-dot(kd, kd) * .58));
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.95, .96, 1.03), vec3(1.04, 1.01, .95), smoothstep(.16, .84, luma));
  col = clamp((col - .5) * 1.05 + .5, 0., 1.);
  vec2 v2 = uv2 - .5;
  col *= 1. - .14 * dot(v2, v2) * 2.;
  col += (vn(px * .7) - .5) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const SYNC = new Uint8Array(4);
const hex = s => { const n = parseInt(String(s).replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

/**
 * The press for one scene, on `canvas` (WebGL2). Returns P: `P.mask`, `P.plates[0]`,
 * `P.plates[1]` (2D contexts the size of the frame: draw the block on them each frame) and
 * `P.render(opts)`. Opts: mode ('print' | 'block'), cam [x, y, zoom] (where the sheet sits:
 * screen = sheet × zoom + [x, y]), imp (the impression's number: the ink's texture), boil (how
 * much that texture changes between impressions), edge, press, starve, grain, grainAng, grainSp,
 * squash, bite, reg [[x, y], [x, y]] (each colour block's offset in px), amt [a1, a2], ang
 * [a1, a2] (their planks' grain), inks {paper, ink, c1, c2, wood}, light [x, y, z], gloss,
 * sheet, ghost, rubX, turn, roll [x, w] (the roller's flood up to x px, w its edge's width)
 * over rollBox [x0, y0, x1, y1] (screen px; the plank). In block mode: inkX (the brayer: fresh ink left
 * of it, the carver's stain right of it), tableBox (the plank; the bench round it) and sheetBox
 * (the sheet that is laid and turned); in print mode sheetBox is the sheet on the bench.
 */
export function press(canvas, { width: W, height: H, u }) {
  canvas.width = W; canvas.height = H;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) throw new Error('woodcut: WebGL2 is needed for the press');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = unit => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const T = [tex(0), tex(1), tex(2)];
  const Uf = n => gl.getUniformLocation(pr, n);
  gl.uniform1i(Uf('M'), 0); gl.uniform1i(Uf('C1'), 1); gl.uniform1i(Uf('C2'), 2);
  const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
  const mask = layer(), plates = [layer(), layer()];
  const upload = (unit, c) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T[unit]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  return {
    W, H, u, mask, plates, canvas,
    /** Clears the three layers and sets the sheet → screen transform on them. */
    begin(cam = [0, 0, 1]) {
      for (const g of [mask, ...plates]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
      mask.fillStyle = '#fff'; mask.fillRect(0, 0, W, H);
      for (const g of [mask, ...plates]) g.setTransform(cam[2], 0, 0, cam[2], cam[0], cam[1]);
      this.cam = cam;
    },
    render(o = {}) {
      const inks = o.inks || {};
      gl.viewport(0, 0, W, H);
      upload(0, mask.canvas);
      const amt = o.amt || [1, 1];
      upload(1, plates[0].canvas); upload(2, plates[1].canvas);
      const cam = o.cam || this.cam || [0, 0, 1];
      gl.uniform2f(Uf('R'), W, H); gl.uniform3f(Uf('cam'), cam[0], cam[1], cam[2]); gl.uniform1f(Uf('U'), u);
      gl.uniform1f(Uf('mode'), o.mode === 'block' ? 1 : 0);
      gl.uniform1f(Uf('seed'), o.seed ?? 1.7); gl.uniform1f(Uf('imp'), o.imp ?? 0); gl.uniform1f(Uf('boil'), o.boil ?? 0.35);
      gl.uniform1f(Uf('edge'), o.edge ?? 1); gl.uniform1f(Uf('press'), o.press ?? 1); gl.uniform1f(Uf('starve'), o.starve ?? 0.35);
      gl.uniform1f(Uf('grainAmt'), o.grain ?? 1); gl.uniform1f(Uf('grainAng'), o.grainAng ?? 1.52); gl.uniform1f(Uf('grainSp'), o.grainSp ?? 26);
      gl.uniform1f(Uf('squash'), o.squash ?? 1); gl.uniform1f(Uf('bite'), o.bite ?? 0.9);
      const reg = o.reg || [[0, 0], [0, 0]];
      gl.uniform2f(Uf('reg1'), reg[0][0], reg[0][1]); gl.uniform2f(Uf('reg2'), reg[1][0], reg[1][1]);
      gl.uniform1f(Uf('amt1'), amt[0]); gl.uniform1f(Uf('amt2'), amt[1]);
      const ang = o.ang || [0.03, -0.45];
      gl.uniform1f(Uf('ang1'), ang[0]); gl.uniform1f(Uf('ang2'), ang[1]);
      gl.uniform3f(Uf('paperC'), ...hex(inks.paper || '#efe6d1')); gl.uniform3f(Uf('inkC'), ...hex(inks.ink || '#16110e'));
      gl.uniform3f(Uf('c1C'), ...hex(inks.c1 || '#c8402b')); gl.uniform3f(Uf('c2C'), ...hex(inks.c2 || '#dca33f'));
      gl.uniform3f(Uf('woodC'), ...hex(inks.wood || '#d6b88c'));
      const l = o.light || [-0.62, -0.5, 0.6], ll = Math.hypot(...l);
      gl.uniform3f(Uf('L'), l[0] / ll, l[1] / ll, l[2] / ll);
      gl.uniform1f(Uf('gloss'), o.gloss ?? 0.8); gl.uniform1f(Uf('sheet'), o.sheet ?? 0); gl.uniform1f(Uf('ghost'), o.ghost ?? 0);
      gl.uniform1f(Uf('rubX'), o.rubX ?? 1e6); gl.uniform1f(Uf('turn'), o.turn ?? 0);
      const roll = o.roll || [0, 0];
      gl.uniform1f(Uf('rollX'), roll[0]); gl.uniform1f(Uf('rollW'), roll[1]);
      const rb = o.rollBox || [0, 0, W, H], big = [-1e6, -1e6, 1e6, 1e6], tb = o.tableBox || big, sb = o.sheetBox || big;
      gl.uniform4f(Uf('rollB'), rb[0], rb[1], rb[2], rb[3]);
      gl.uniform4f(Uf('tableB'), tb[0], tb[1], tb[2], tb[3]); gl.uniform4f(Uf('sheetB'), sb[0], sb[1], sb[2], sb[3]);
      gl.uniform1f(Uf('inkX'), o.inkX ?? 1e6); gl.uniform3f(Uf('tableC'), ...hex(inks.table || '#3b2c21'));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // drawn in software, the print can still be on its way when the frame is captured: reading
      // one pixel back waits for it
      return canvas;
    },
  };
}
