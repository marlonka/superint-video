/**
 * ornament-gold: the medium. A picture is painted twice with one set of calls, into a colour
 * layer (how everything looks in plain light) and a material layer (what is leaf, how high it
 * stands, how polished it is). panel.end() lights the two with one light that moves: paint
 * takes the light like a matt wall, leaf lies dark where it mirrors the room and flares where
 * it faces the light, square by square, and raised work throws a highlight and a shadow.
 *
 * Nothing is carried from frame to frame: a frame rendered alone equals the same frame rendered
 * in order.
 */

export const TAU = Math.PI * 2;

/** Materials: [metal, height, burnish], each 0 to 1. */
export const PAINT = [0, 0, 0];
/** Leaf laid flat and left matt: a broad, quiet sheen. Grounds and large fields. */
export const LEAF = [1, 0, 0.25];
/** Leaf polished with the stone: dark until it faces the light, then it flares. Accents. */
export const BURNISHED = [1, 0, 1];
/** Polished leaf on a raised ground: lines, studs and rims that stand above the picture. */
export const RAISED = [1, 0.75, 0.9];
/** Paint laid thick enough to stand above its neighbours: the rim of a plate, a contour. */
export const THICK = [0, 0.35, 0];

const matCss = ([m, h, b]) => `rgb(${Math.round(m * 255)},${Math.round(h * 255)},${Math.round(b * 255)})`;

/** The two layers and the calls that paint both at once. `u` is 1 vmin in pixels. */
export class Layer {
  constructor(w, h, u) {
    this.w = w; this.h = h; this.u = u;
    this.ca = document.createElement('canvas');
    this.cm = document.createElement('canvas');
    this.ca.width = this.cm.width = w;
    this.ca.height = this.cm.height = h;
    this.a = this.ca.getContext('2d');
    this.m = this.cm.getContext('2d');
  }
  both(fn) { fn(this.a); fn(this.m); return this; }
  save() { return this.both(c => c.save()); }
  restore() { return this.both(c => c.restore()); }
  /** Runs `fn` with both layers moved to (x, y), turned by `r` and scaled by `s`. */
  at(x, y, fn, { r = 0, s = 1, sx = s, sy = s } = {}) {
    this.save();
    this.both(c => { c.translate(x, y); if (r) c.rotate(r); if (sx !== 1 || sy !== 1) c.scale(sx, sy); });
    fn();
    return this.restore();
  }
  /** Runs `fn` with everything it paints clipped to `path`: how a pattern field gets its shape. */
  clip(path, fn, rule = 'nonzero') {
    this.save();
    this.both(c => c.clip(path, rule));
    fn();
    return this.restore();
  }
  /** Runs `fn` at opacity `a`. For things that arrive or leave; a settled picture is opaque. */
  alpha(a, fn) {
    if (a <= 0) return this;
    const before = this.a.globalAlpha;
    this.both(c => { c.globalAlpha = before * Math.min(1, a); });
    fn();
    return this.both(c => { c.globalAlpha = before; });
  }
  /** Runs `fn` in frame pixels, whatever the camera does: for plates under text that stays put. */
  frame(fn) {
    this.save();
    this.both(c => c.setTransform(1, 0, 0, 1, 0, 0));
    fn();
    return this.restore();
  }
  /** Fills the whole layer: the ground of a picture. */
  wipe(colour, mat = PAINT) {
    return this.frame(() => this.rect(0, 0, this.w, this.h, colour, mat));
  }
  fill(path, colour, mat = PAINT, rule = 'nonzero') {
    this.a.fillStyle = colour; this.a.fill(path, rule);
    this.m.fillStyle = matCss(mat); this.m.fill(path, rule);
    return this;
  }
  stroke(path, colour, width, mat = PAINT, { cap = 'round', join = 'round' } = {}) {
    const style = matCss(mat);
    this.both(c => { c.lineWidth = width; c.lineCap = cap; c.lineJoin = join; });
    this.a.strokeStyle = colour; this.a.stroke(path);
    this.m.strokeStyle = style; this.m.stroke(path);
    return this;
  }
  rect(x, y, w, h, colour, mat = PAINT) {
    this.a.fillStyle = colour; this.a.fillRect(x, y, w, h);
    this.m.fillStyle = matCss(mat); this.m.fillRect(x, y, w, h);
    return this;
  }
  disc(x, y, r, colour, mat = PAINT) {
    if (r <= 0) return this;
    const style = matCss(mat);
    this.a.fillStyle = colour; this.m.fillStyle = style;
    return this.both(c => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); });
  }
  ring(x, y, r, width, colour, mat = PAINT) {
    if (r <= 0) return this;
    const style = matCss(mat);
    this.a.strokeStyle = colour; this.m.strokeStyle = style;
    return this.both(c => { c.lineWidth = width; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); });
  }
  /**
   * A round stud of leaf standing above the picture, domed, so it carries one sharp highlight
   * and a dark side. The smallest and brightest accent this look has.
   */
  stud(x, y, r, colour, { height = 1, burnish = 1, metal = 1 } = {}) {
    if (r <= 0) return this;
    this.a.fillStyle = colour;
    this.a.beginPath(); this.a.arc(x, y, r, 0, TAU); this.a.fill();
    const g = this.m.createRadialGradient(x, y, 0, x, y, r);
    for (const [t, k] of [[0, 1], [0.45, 0.89], [0.75, 0.66], [0.92, 0.39], [1, 0]]) g.addColorStop(t, matCss([metal, height * k, burnish]));
    this.m.fillStyle = g;
    this.m.beginPath(); this.m.arc(x, y, r, 0, TAU); this.m.fill();
    return this;
  }
  /**
   * Paints into the colour layer only: the soft passes of a modelled form, after its
   * silhouette has been filled into both layers.
   */
  soft(fn) { fn(this.a); return this; }
  /** A second pair of layers of any size, painted once and stamped every frame. */
  bake(w, h, paint) {
    const sprite = new Layer(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)), this.u);
    paint(sprite);
    return sprite;
  }
  /** Stamps a baked sprite with its upper left corner at (x, y). */
  stamp(sprite, x, y, w = sprite.w, h = sprite.h) {
    this.a.drawImage(sprite.ca, x, y, w, h);
    this.m.drawImage(sprite.cm, x, y, w, h);
    return this;
  }
}

// ---------------------------------------------------------------- the light

const VERT = `#version 300 es
in vec2 p; out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const LIT = `#version 300 es
precision highp float;
uniform sampler2D uA, uM;
uniform vec2 uRes;
uniform vec3 uCam;     // the world point at the frame centre, and the zoom
uniform vec4 uLight;   // x, y in frame pixels, height in pixels, strength
uniform float uAmb, uLeaf, uU;
in vec2 vUv; out vec4 o;

uint hash(uint x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
float h2(ivec2 p, uint s) { return float(hash(uint(p.x) * 0x9e3779b1U ^ hash(uint(p.y) * 0x85ebca6bU + s))) * (1.0 / 4294967295.0); }
float vn(vec2 p, uint s) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); ivec2 c = ivec2(i);
  return mix(mix(h2(c, s), h2(c + ivec2(1, 0), s), f.x), mix(h2(c + ivec2(0, 1), s), h2(c + ivec2(1, 1), s), f.x), f.y);
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 wp = (px - 0.5 * uRes) / uCam.z + uCam.xy;
  vec3 A = texture(uA, vUv).rgb;
  vec3 M = texture(uM, vUv).rgb;
  float metal = M.r, burn = M.b;

  // Relief: the height in the material layer, and the edge of every leaf, which stands a
  // leaf's thickness above the paint beside it.
  vec2 e = 1.25 / uRes;
  vec3 ml = texture(uM, vUv - vec2(e.x, 0.0)).rgb, mr = texture(uM, vUv + vec2(e.x, 0.0)).rgb;
  vec3 mu = texture(uM, vUv + vec2(0.0, e.y)).rgb, md = texture(uM, vUv - vec2(0.0, e.y)).rgb;
  vec2 grad = vec2((mr.g + mr.r * 0.1) - (ml.g + ml.r * 0.1), (md.g + md.r * 0.1) - (mu.g + mu.r * 0.1));

  // Leaf: squares laid by hand, each at its own small tilt, the rows a little out of line.
  vec2 lp = mat2(0.9994, -0.0349, 0.0349, 0.9994) * wp / uLeaf;
  lp.x += h2(ivec2(int(floor(lp.y)), 7), 5u) * 0.8;
  ivec2 cell = ivec2(floor(lp)); vec2 f = fract(lp);
  vec2 tilt = vec2(h2(cell, 1u), h2(cell, 2u)) - 0.5;
  float tone = h2(cell, 3u);
  float seam = 1.0 - smoothstep(0.0, 0.035, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
  // The tooth of the ground under paint and leaf, wrinkles in the leaf, and its fine grain.
  float w1 = vn(wp / (uU * 2.3), 11u), w2 = vn(wp / (uU * 0.22), 12u);
  vec2 wr = vec2(vn(wp / (uU * 1.6) + 3.1, 13u), vn(wp / (uU * 1.6) - 7.7, 14u)) - 0.5;
  vec2 fine = vec2(vn(wp / (uU * 0.32), 15u), vn(wp / (uU * 0.32) + 5.3, 16u)) - 0.5;

  vec2 nxy = -grad * 2.4 + metal * (tilt * mix(0.085, 0.15, burn) + wr * 0.06 + fine * 0.05);
  vec3 N = normalize(vec3(nxy, 1.0));

  vec3 Lv = vec3(uLight.xy - px, uLight.z);
  vec3 L = normalize(Lv);
  float att = uLight.w / (1.0 + dot(Lv.xy, Lv.xy) / (uLight.z * uLight.z * 7.0));
  float diff = max(dot(N, L), 0.0);
  float nh = max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0);

  // Paint shows the tooth of its ground; skin and modelled things (burnish on paint) are smooth.
  vec3 paint = A * (uAmb + (1.0 - uAmb) * 1.1 * diff * att) * (1.0 + (0.06 * w2 + 0.03 * w1 - 0.045) * (1.0 - 0.8 * burn));

  // Matt leaf scatters the light and keeps its tone; polished leaf mirrors the dim room and
  // is dark until it faces the light.
  float matt = 1.0 - burn;
  float sheen = pow(nh, mix(5.0, 70.0, burn));
  float glint = pow(nh, 260.0);
  float worn = 1.0 - 0.1 * seam * (0.4 + 0.6 * w1);
  vec3 body = A * mix(0.46, 0.80, matt) * (0.78 + 0.3 * diff * att) * (0.965 + 0.07 * tone) * worn * (0.965 + 0.04 * w1 + 0.03 * w2);
  vec3 shine = (A * 1.05 + vec3(0.2, 0.13, 0.03)) * sheen * att * mix(0.21, 1.15, burn) * (0.8 + 0.4 * tone)
             + vec3(1.0, 0.93, 0.74) * glint * burn * att * 1.5;
  vec3 c = mix(paint, body + shine, metal);
  // Brighter than white turns to a warm white instead of clipping to lemon, and glows:
  // only glints on polished leaf get there.
  float top = max(c.r, max(c.g, c.b));
  float over = smoothstep(1.0, 1.8, top);
  if (top > 1.0) c = mix(c / top, vec3(1.0, 0.965, 0.86), clamp((top - 1.0) * 0.7, 0.0, 0.9));
  o = vec4(c, over);
}`;

const BRIGHT = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uTexel;
in vec2 vUv; out vec4 o;
void main() {
  vec3 c = texture(uT, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uT, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture(uT, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uT, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  float a = texture(uT, vUv + uTexel * vec2(-1.0, -1.0)).a + texture(uT, vUv + uTexel * vec2(1.0, -1.0)).a
          + texture(uT, vUv + uTexel * vec2(-1.0, 1.0)).a + texture(uT, vUv + uTexel * vec2(1.0, 1.0)).a;
  o = vec4(c * 0.25 * a * 0.25, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uStep;
in vec2 vUv; out vec4 o;
void main() {
  vec3 c = texture(uT, vUv).rgb * 0.227027;
  c += (texture(uT, vUv + uStep * 1.3846).rgb + texture(uT, vUv - uStep * 1.3846).rgb) * 0.316216;
  c += (texture(uT, vUv + uStep * 3.2308).rgb + texture(uT, vUv - uStep * 3.2308).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

const FINAL = `#version 300 es
precision highp float;
uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uBloom, uVignette, uDim;
in vec2 vUv; out vec4 o;
void main() {
  vec3 c = texture(uT, vUv).rgb + texture(uB, vUv).rgb * uBloom;
  vec2 q = (vUv - 0.5) * vec2(uRes.x / max(uRes.x, uRes.y), uRes.y / max(uRes.x, uRes.y)) * 2.0;
  c *= 1.0 - uVignette * smoothstep(0.45, 1.25, length(q));
  o = vec4(c * uDim, 1.0);
}`;

function compose(canvas, w, h) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = fragment => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const uniforms = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      uniforms[name] = gl.getUniformLocation(p, name);
    }
    return { p, u: uniforms };
  };
  const texture = (tw, th, filter = gl.LINEAR) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (tw) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (tw, th) => {
    const t = texture(tw, th), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w: tw, h: th };
  };
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const lit = program(LIT), bright = program(BRIGHT), blur = program(BLUR), final = program(FINAL);
  const texA = texture(0), texM = texture(0);
  const full = target(w, h);
  const bw = Math.max(2, Math.round(w / 4)), bh = Math.max(2, Math.round(h / 4));
  const b1 = target(bw, bh), b2 = target(bw, bh);
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pass = (prog, to) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null);
    gl.viewport(0, 0, to ? to.w : w, to ? to.h : h);
    gl.useProgram(prog.p);
  };
  const draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  return (layer, cam, { light, amb, leaf, bloom, vignette, dim }) => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    bind(0, texA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.ca);
    bind(1, texM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.cm);

    pass(lit, full);
    gl.uniform1i(lit.u.uA, 0); gl.uniform1i(lit.u.uM, 1);
    gl.uniform2f(lit.u.uRes, w, h);
    gl.uniform3f(lit.u.uCam, cam.x, cam.y, cam.z);
    gl.uniform4f(lit.u.uLight, light.x, light.y, light.h, light.strength ?? 1);
    gl.uniform1f(lit.u.uAmb, amb); gl.uniform1f(lit.u.uLeaf, leaf * layer.u); gl.uniform1f(lit.u.uU, layer.u);
    draw();

    if (bloom > 0) {
      pass(bright, b1); bind(0, full.t); gl.uniform1i(bright.u.uT, 0); gl.uniform2f(bright.u.uTexel, 1 / w, 1 / h); draw();
      for (const spread of [1, 2.2]) {
        pass(blur, b2); bind(0, b1.t); gl.uniform1i(blur.u.uT, 0); gl.uniform2f(blur.u.uStep, spread / bw, 0); draw();
        pass(blur, b1); bind(0, b2.t); gl.uniform1i(blur.u.uT, 0); gl.uniform2f(blur.u.uStep, 0, spread / bh); draw();
      }
    }
    pass(final, null);
    bind(0, full.t); bind(1, b1.t);
    gl.uniform1i(final.u.uT, 0); gl.uniform1i(final.u.uB, 1);
    gl.uniform2f(final.u.uRes, w, h);
    gl.uniform1f(final.u.uBloom, bloom); gl.uniform1f(final.u.uVignette, vignette); gl.uniform1f(final.u.uDim, dim);
    draw();
  };
}

/**
 * The panel of a scene: `const P = panel(canvas, {width, height})`, once. Every frame:
 * `P.begin(camera)`, paint back to front, `P.end({light})`.
 *
 * - `P.F` is the format: `wide`, `tall` or `square`. Each gets its own composition.
 * - The camera `{x, y, z}` puts the world point (x, y) at the frame centre at zoom z; leave it
 *   out for the frame itself. The picture is one plane: the camera moves over it, never round.
 * - The light `{x, y, h, strength}` stands at (x, y) in frame pixels, `h` pixels above the
 *   picture. Move the light, not the gold.
 */
export function panel(canvas, { width, height }) {
  const P = new Layer(width, height, Math.min(width, height) / 100);
  canvas.width = width; canvas.height = height;
  P.canvas = canvas;
  P.F = width > height * 1.2 ? 'wide' : height > width * 1.2 ? 'tall' : 'square';
  P.cam = { x: width / 2, y: height / 2, z: 1 };
  let lightUp = null, plain = null;
  try { lightUp = compose(canvas, width, height); } catch (error) { console.error(error); }
  // Without WebGL2 the picture still shows, in plain light.
  if (!lightUp) plain = canvas.getContext('2d');

  P.begin = (cam = {}) => {
    P.cam = { x: cam.x ?? width / 2, y: cam.y ?? height / 2, z: cam.z ?? 1 };
    P.both(c => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.shadowColor = 'transparent';
      c.filter = 'none';
      c.clearRect(0, 0, width, height);
      c.setTransform(P.cam.z, 0, 0, P.cam.z, width / 2 - P.cam.x * P.cam.z, height / 2 - P.cam.y * P.cam.z);
    });
    return P;
  };
  /** A point of the frame in world units, and back. */
  P.toWorld = (x, y) => [(x - width / 2) / P.cam.z + P.cam.x, (y - height / 2) / P.cam.z + P.cam.y];
  P.toFrame = (x, y) => [(x - P.cam.x) * P.cam.z + width / 2, (y - P.cam.y) * P.cam.z + height / 2];
  /** Moves the text layer (`.ui`) with the camera, so every line stays on its plate. */
  P.follow = el => {
    const k = (canvas.offsetWidth || width) / width;
    el.style.transform = `translate(${(width / 2 - P.cam.x * P.cam.z) * k}px, ${(height / 2 - P.cam.y * P.cam.z) * k}px) scale(${P.cam.z})`;
  };
  P.end = ({ light = { x: width * 0.3, y: height * 0.2, h: 0.55 * Math.max(width, height) }, amb = 0.68, leaf = 6, bloom = 0.9, vignette = 0.2, dim = 1 } = {}) => {
    if (lightUp) lightUp(P, P.cam, { light, amb, leaf, bloom, vignette, dim });
    else { plain.globalAlpha = 1; plain.drawImage(P.ca, 0, 0); if (dim < 1) { plain.globalAlpha = 1 - dim; plain.fillStyle = '#000'; plain.fillRect(0, 0, width, height); } }
    return P;
  };
  return P;
}

// ---------------------------------------------------------------- paths

/** A Path2D from points: `poly([[x, y], …])`, closed unless `open`. */
export function poly(points, open = false) {
  const path = new Path2D();
  points.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
  if (!open) path.closePath();
  return path;
}
export function rectPath(x, y, w, h, r = 0) {
  const path = new Path2D();
  if (r > 0) path.roundRect(x, y, w, h, r); else path.rect(x, y, w, h);
  return path;
}
export function circle(x, y, r) {
  const path = new Path2D();
  path.arc(x, y, r, 0, TAU);
  return path;
}
export function ellipse(x, y, rx, ry, rotation = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, rotation, 0, TAU);
  return path;
}
/**
 * A smooth closed (or open) curve through points, for silhouettes: robes, hair, hills.
 * `tension` 0 gives corners, 0.5 a round, even curve.
 */
export function smooth(points, { open = false, tension = 0.5 } = {}) {
  const path = new Path2D(), n = points.length;
  const at = i => open ? points[Math.max(0, Math.min(n - 1, i))] : points[(i + n) % n];
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < (open ? n - 1 : n); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = tension / 3;
    path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
  }
  if (!open) path.closePath();
  return path;
}
/** A path moved, turned and scaled: `place(path, x, y, {r, s})`. */
export function place(path, x, y, { r = 0, s = 1, sx = s, sy = s } = {}) {
  const out = new Path2D(), c = Math.cos(r), n = Math.sin(r);
  out.addPath(path, new DOMMatrix([c * sx, n * sx, -n * sy, c * sy, x, y]));
  return out;
}

// ---------------------------------------------------------------- plates

/** Where a DOM element lies, in the panel's frame pixels. */
export function boxOf(P, el) {
  const c = P.canvas.getBoundingClientRect(), r = el.getBoundingClientRect(), k = P.w / c.width;
  return { x: (r.left - c.left) * k, y: (r.top - c.top) * k, w: r.width * k, h: r.height * k };
}

/**
 * Where the lettering inside `root` lies in the picture: the box round its words (the spans of
 * kit.splitWords) and every element marked `data-ink`, tight, however the lines broke. It
 * reads layout positions, so neither the camera nor words still rising into place move it.
 */
export function inkBox(P, root) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const k = P.w / (P.canvas.offsetWidth || P.w);
  for (const el of root.matches('.word, [data-ink]') ? [root] : root.querySelectorAll('.word, [data-ink]')) {
    if (!el.offsetWidth) continue;
    let x = 0, y = 0;
    for (let node = el; node && node !== document.body; node = node.offsetParent) {
      x += node.offsetLeft; y += node.offsetTop;
      // A `.pin` group is centred on its point by a transform, which layout positions leave out.
      if (node.classList.contains('pin')) { x -= node.classList.contains('from-left') ? 0 : node.offsetWidth / 2; y -= node.offsetHeight / 2; }
    }
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + el.offsetWidth); y1 = Math.max(y1, y + el.offsetHeight);
  }
  if (x1 < x0) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: (x0 - P.canvas.offsetLeft) * k, y: (y0 - P.canvas.offsetTop) * k, w: (x1 - x0) * k, h: (y1 - y0) * k };
}

/**
 * The plate under a block of text: a flat rectangle of black or ivory with a hairline of
 * raised leaf and a stud in each corner. Text never stands on leaf or on a pattern field.
 * `box` is in picture pixels (inkBox, boxOf); `p` unrolls the plate from its middle, 0 to 1.
 * Returns the plate's own box.
 */
export function plate(P, box, { tone = 'black', padX = 4.2, padY = 2.8, p = 1, studs = true, colours } = {}) {
  if (p <= 0 || box.w <= 0) return null;
  const u = P.u, c = colours ?? PLATE[tone];
  const w = (box.w + padX * 2 * u) * Math.min(1, p), h = box.h + padY * 2 * u;
  const x = box.x + box.w / 2 - w / 2, y = box.y - padY * u;
  P.rect(x, y, w, h, c.field, THICK);
  const inset = 0.75 * u, line = 0.22 * u;
  if (w > inset * 4) {
    P.stroke(rectPath(x + inset, y + inset, w - inset * 2, h - inset * 2), c.line, line, RAISED, { join: 'miter' });
    if (studs && p >= 1) for (const [sx, sy] of [[x + inset, y + inset], [x + w - inset, y + inset], [x + inset, y + h - inset], [x + w - inset, y + h - inset]]) {
      P.rect(sx - 0.55 * u, sy - 0.55 * u, 1.1 * u, 1.1 * u, c.field, THICK);
      P.stud(sx, sy, 0.42 * u, c.line);
    }
  }
  return { x, y, w, h };
}
const PLATE = {
  black: { field: '#17110b', line: '#c9a23e' },
  ivory: { field: '#efe6cf', line: '#c9a23e' },
};
