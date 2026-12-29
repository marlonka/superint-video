/**
 * archive-lighttable medium: an archive laid out on a light table and filmed from above.
 *
 * The table is a sheet of opal acrylic lit from below by fluorescent tubes: a cool white that is
 * brightest in the middle, with faint brighter bands where the tubes run under it. What lies on
 * it is seen in two lights. Transparencies (glass negatives, lantern slides, strips of film, the
 * film in a slide mount, acetate) are seen by the table's light coming through them: they are
 * multiplied onto the table, so their clear parts glow and their dense parts are dark. Opaque
 * things (cards, labels, slide mounts, binding tape, the loupe) are seen by the dim, warm light
 * of the room: matt, a shade darker than the table, with a soft shadow from the lamp.
 *
 * `Table` holds one scene's frame. `begin(time, { cam, light })` lays the table (and, with
 * `light` under 1, dims it: the tubes going out) and sets the camera over it (`cam` { x, y, z }:
 * the table point at the centre of the frame, as an offset from the middle, and the zoom). The
 * scene draws on `g` in table coordinates (the frame's pixels when the camera is at rest) with
 * the material builders below. `loupe({ x, y, r, mag })` puts the loupe down. `print({...})`
 * films it: the loupe's lens magnifies what is under it (with the barrel and the colour fringe
 * of a simple lens, and the acrylic skirt bending the light at its rim), the table's light
 * spreads a little over the dark edges round it, the top and bottom of the frame fall out of
 * focus as with a camera tilted over a desk, and the lens darkens the corners.
 *
 * Every function is a pure function of the time and its arguments; textures are generated once
 * and cached.
 */

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * t),
};
/** 0 → 1 from `at` over `dur` s, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));

/** A seeded generator (mulberry32 on a string hash). */
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth seeded noise in -1..1 along x. */
export function wobble(seed, x) {
  const R = rng(seed), a = R() * 100, b = R() * 100;
  return Math.sin(x * 1.7 + a) * 0.6 + Math.sin(x * 2.9 + b) * 0.4;
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const store = new Map();
/** Memoise a value by key (built once per size and seed). */
export function cached(key, build) { if (!store.has(key)) store.set(key, build()); return store.get(key); }

/** The colours of the table and what lies on it. */
export const INK = {
  table: '#f3f5f6', room: '#2b2622', ink: '#161616', grease: '#cf2b27', wax: '#f1c232', chalk: '#f4f1ea',
  card: '#ece4cf', label: '#f1ede2', tape: '#c8a56a', binding: '#1b1816', mount: '#e4e1d9', pencil: '#4b4a48',
};

// ---------------------------------------------------------------- the camera pass

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D B, O;
uniform vec2 R;
uniform vec4 lp;
uniform vec2 mb;
uniform vec2 focus;
uniform float lon, dofK, bloom, vig, fadeK, fadeW, lodO;
out vec4 o;
uint ihash(uint v){ v ^= v >> 16; v *= 0x7feb352du; v ^= v >> 15; v *= 0x846ca68bu; return v ^ (v >> 16); }
float rnd(uvec2 p){ return float(ihash(p.x + ihash(p.y))) / 4294967295.; }
vec3 tent(vec2 uv, float lod){
  vec2 ts = exp2(lod) / R;
  vec3 s = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float w = float((2 - abs(i)) * (2 - abs(j)));
    s += textureLod(B, uv + vec2(i, j) * ts, lod).rgb * w;
  }
  return s / 16.;
}
// the table as the camera sees it at px: sharp in the middle band, softer towards top and bottom
vec3 seen(vec2 px){
  vec2 uv = px / R;
  float off = max(0., max(focus.x - uv.y, uv.y - focus.y));
  float lod = dofK * 2.6 * smoothstep(.0, .22, off);
  if (lod < .05) return textureLod(B, uv, 0.).rgb;
  // A finite aperture keeps out-of-focus corners round. Use mip filtering
  // inside the footprint so even a perforation narrower than one tap survives.
  float radius = exp2(lod) - 1.;
  vec3 c = textureLod(B, uv, lod * .65).rgb * 2.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785398;
    vec2 sampleUV = uv + radius * vec2(cos(a), sin(a)) / R;
    c += textureLod(B, sampleUV, max(0., lod - .72)).rgb;
  }
  return c * .1;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  vec3 col;
  vec2 uv = px / R;
  vec4 ov;
  bool moving = length(mb) > .75;
  if (moving) {
    // the camera moving: the table smeared along the way it goes
    col = vec3(0.); ov = vec4(0.);
    for (int k = 0; k < 12; k++) {
      vec2 q = (px + mb * (float(k) / 11. - .5)) / R;
      col += textureLod(B, q, 1.).rgb; ov += textureLod(O, q, 1.);
    }
    col /= 12.; ov /= 12.;
  } else if (lon > .5) {
    vec2 d = px - lp.xy; float r = length(d) / lp.z;
    if (r < 1.) {
      // the lens: magnified, less so towards the rim (barrel), the colours parting at the rim
      vec2 n = d / max(length(d), 1e-3);
      float k = (1. + .22 * r * r) / lp.w;
      vec2 q = lp.xy + d * k;
      float ca = lp.z * .006 * r * r;
      col = vec3(seen(q + n * ca).r, seen(q).g, seen(q - n * ca).b);
      // Grazing reflection and the soft rectangular light above the stand.
      vec2 glass = d / lp.z;
      float edge = smoothstep(.7, 1., r);
      float softbox = 1. - smoothstep(.025, .09, abs(glass.y + .56 + .25 * glass.x + .23 * r * r));
      col *= 1.03 - .24 * edge;
      col = mix(col, vec3(.91,.97,1.), .085 * edge * edge + .09 * softbox * (1. - edge));
    } else if (r < 1.32) {
      // the clear acrylic skirt: the table seen through it, pulled in towards the lens
      float s = (r - 1.) / .32;
      vec2 q = lp.xy + d * (1. - .07 * (1. - s) * (1. - s));
      col = seen(q) * (1.03 + .04 * (1. - s));
    } else col = seen(px);
  } else col = seen(px);
  // the table's warm fluorescent light spills softly over dark slide mounts & sprocket borders
  vec3 gl = tent(uv, 4.) * .55 + tent(uv, 6.) * .45;
  col += bloom * .22 * max(gl - col, 0.) * dot(gl, vec3(.33)) * vec3(1.06, 1.0, .92);
  // the loupe's body and everything above the table, a little out of focus
  if (!moving) ov = textureLod(O, uv, lodO);
  col = col * (1. - ov.a) + ov.rgb;
  // Subtle museum light-table split-tone (cool steel shadows, warm tungsten transparency glow)
  float luma = dot(col, vec3(.2126, .7152, .0722));
  col *= mix(vec3(.95, .97, 1.04), vec3(1.04, 1.01, .96), smoothstep(.18, .85, luma));
  // the lens of the camera
  vec2 v = (uv - .5) * vec2(R.x / R.y, 1.);
  col *= 1. - (vig * 1.12) * smoothstep(.46, 1.2, length(v));
  col = mix(col, vec3(1.), fadeW);
  col *= 1. - fadeK;
  col += (rnd(uvec2(px)) + rnd(uvec2(px) + 17u) - 1.) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

/**
 * One scene's light table. The scene draws each frame between `begin(time, …)` and `print(…)` on
 * `g`, in table coordinates. `F` tells the format (wide, tall, square), `u` is 1 vmin in px,
 * `safe` the box where words may stand.
 */
export class Table {
  constructor(canvasEl, { width: W, height: H, seed = 'table' } = {}) {
    this.W = W; this.H = H; this.seed = seed;
    const aspect = W / H;
    this.F = { wide: aspect > 1.2, tall: aspect < 0.8, square: aspect >= 0.8 && aspect <= 1.2 };
    this.u = Math.min(W, H) / 100;
    const m = (this.F.tall ? 6.5 : 7) * this.u;
    this.safe = [m, m, W - 2 * m, H - 2 * m];
    this.base = canvas(W, H); this.g = this.base.getContext('2d');
    this.over = canvas(W, H); this.og = this.over.getContext('2d');
    this.layer = canvas(W, H); this.lg = this.layer.getContext('2d');
    this.time = 0; this.cam = { x: 0, y: 0, z: 1 }; this.light = 1; this.lens = null;
    canvasEl.width = W; canvasEl.height = H;
    const gl = this.gl = canvasEl.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is missing');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = this.prog = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.U = {};
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i); this.U[a.name] = gl.getUniformLocation(pr, a.name); }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = () => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.tB = tex(); this.tO = tex();
  }

  /** Table point → frame pixel. */
  S(x, y) { const c = this.cam; return [(x - this.W / 2 - c.x) * c.z + this.W / 2, (y - this.H / 2 - c.y) * c.z + this.H / 2]; }

  /**
   * Starts the frame at clip time `time`: the table (dimmed by `light` 0–1, the tubes off at 0)
   * under the camera `cam` { x, y, z }. `edge` lays the table's metal rim and the dark desk
   * beyond it on one side: { side: 'left' | 'right' | 'top' | 'bottom', at } (at in table px).
   */
  begin(time, { cam = { x: 0, y: 0, z: 1 }, light = 1, edge = null, blur = null } = {}) {
    this.time = time; this.cam = { x: 0, y: 0, z: 1, ...cam }; this.light = clamp(light); this.lens = null; this.blur = blur || [0, 0];
    const g = this.g, W = this.W, H = this.H, c = this.cam;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = '#e4e7e8'; g.fillRect(0, 0, W, H);
    const view = () => g.setTransform(c.z, 0, 0, c.z, W / 2 - (W / 2 + c.x) * c.z, H / 2 - (H / 2 + c.y) * c.z);
    view();
    // the opal acrylic: the tubes' light, and its colour when they are off
    const pad = Math.max(W, H) * 0.25, sf = this._surface();
    g.drawImage(sf, -pad, -pad, W + 2 * pad, H + 2 * pad);
    if (this.light < 1) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(58,58,60,${(1 - this.light) * 0.93})`; g.fillRect(0, 0, W, H); view(); }
    if (edge) this._edge(edge);
    const o = this.og; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H);
    return this;
  }

  _surface() {
    const W = this.W, H = this.H, pad = Math.max(W, H) * 0.25;
    return cached(`surface:${W}x${H}`, () => {
      const w = Math.ceil((W + 2 * pad) / 2), h = Math.ceil((H + 2 * pad) / 2), c = canvas(w, h), g = c.getContext('2d');
      const img = g.createImageData(w, h), p = img.data, R = rng('opal');
      const tubes = this.F.tall ? 3 : 4;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = x / w - 0.5, ny = y / h - 0.5;
        const fall = 1 - 0.045 * Math.min(1, (nx * nx * (this.F.tall ? 1.8 : 1) + ny * ny * (this.F.tall ? 0.7 : 1.4)) * 4);
        const band = this.F.tall ? Math.cos((nx + 0.5) * tubes * TAU) : Math.cos((ny + 0.5) * tubes * TAU);
        const v = fall * (0.985 + 0.012 * band) + (R() - 0.5) * 0.008;
        const i = (y * w + x) * 4;
        p[i] = 249 * v; p[i + 1] = 251 * v; p[i + 2] = 252 * v; p[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      return c;
    });
  }

  /** The table's rim (brushed aluminium) and the desk beyond it, on one side. */
  _edge({ side = 'left', at = 0 }) {
    const g = this.g, W = this.W, H = this.H, u = this.u, pad = Math.max(W, H) * 0.25, rim = 2.2 * u;
    g.save();
    const horiz = side === 'top' || side === 'bottom', sgn = side === 'left' || side === 'top' ? -1 : 1;
    // the desk: dark wood in the lamp's light
    g.fillStyle = INK.room;
    if (side === 'left') g.fillRect(-pad, -pad, at + pad, H + 2 * pad);
    if (side === 'right') g.fillRect(at, -pad, W + pad - at + pad, H + 2 * pad);
    if (side === 'top') g.fillRect(-pad, -pad, W + 2 * pad, at + pad);
    if (side === 'bottom') g.fillRect(-pad, at, W + 2 * pad, H + pad - at + pad);
    const R = rng('desk');
    g.globalAlpha = 0.18;
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = R() < 0.5 ? '#3d342d' : '#1f1b18'; g.lineWidth = (0.2 + R() * 0.6) * u;
      const o = R() * (horiz ? W : H);
      g.beginPath();
      if (horiz) { g.moveTo(-pad, side === 'top' ? at - R() * 20 * u : at + R() * 20 * u); g.lineTo(W + pad, side === 'top' ? at - R() * 20 * u : at + R() * 20 * u); }
      else { const x = side === 'left' ? at - R() * 20 * u : at + R() * 20 * u; g.moveTo(x, -pad); g.lineTo(x + (R() - 0.5) * 2 * u, H + pad); }
      g.stroke();
      void o;
    }
    g.globalAlpha = 1;
    // the rim: brushed metal with a bright edge where it meets the acrylic
    const r0 = sgn < 0 ? at - rim : at, gr = horiz ? g.createLinearGradient(0, r0, 0, r0 + rim) : g.createLinearGradient(r0, 0, r0 + rim, 0);
    gr.addColorStop(0, '#8d8f90'); gr.addColorStop(0.45, '#b9bbbb'); gr.addColorStop(0.8, '#9c9e9f'); gr.addColorStop(1, '#6f7273');
    g.fillStyle = gr;
    if (horiz) g.fillRect(-pad, r0, W + 2 * pad, rim); else g.fillRect(r0, -pad, rim, H + 2 * pad);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    const e = sgn < 0 ? at - 0.12 * u : at;
    if (horiz) g.fillRect(-pad, e, W + 2 * pad, 0.12 * u); else g.fillRect(e, -pad, 0.12 * u, H + 2 * pad);
    g.restore();
  }

  /** Puts the loupe down at table point (x, y): lens radius r (table px), magnification mag. */
  loupe({ x, y, r, mag = 2.2 }) { this.lens = { x, y, r, mag }; }

  /**
   * Films the table. `dof` 0–1 how far the top and bottom fall out of focus (`focus` [top, bottom]
   * of the sharp band, 0 top – 1 bottom of the frame: keep every word inside it), `bloom` the
   * table's light spreading over dark edges, `vig` the corners, `black` and `white` fades.
   * `keep` lists boxes on the table ([x, y, w, h], e.g. type's `box`) that must stay sharp.
   */
  print({ dof = 0.6, bloom = 1, vig = 0.13, black = 0, white = 0, focus = [0.2, 0.8], keep = [] } = {}) {
    const W = this.W, H = this.H, u = this.u, gl = this.gl, U = this.U;
    // the words stay sharp: widen the band over every box in `keep` ([x, y, w, h] on the table)
    focus = [...focus];
    for (const b of keep) {
      if (!b) continue;
      const t = this.S(b[0], b[1])[1] / H, bt = this.S(b[0], b[1] + b[3])[1] / H;
      focus[0] = Math.min(focus[0], t - 0.03); focus[1] = Math.max(focus[1], bt + 0.03);
    }
    const L = this.lens, o = this.og;
    let lp = [0, 0, 1, 1];
    if (L) {
      const [sx, sy] = this.S(L.x, L.y), r = L.r * this.cam.z;
      lp = [sx, sy, r, L.mag];
      this._loupeBody(o, sx, sy, r);
    }
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.base); gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tO);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.over); gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.B, 0); gl.uniform1i(U.O, 1);
    gl.uniform2f(U.R, W, H);
    gl.uniform4f(U.lp, ...lp); gl.uniform1f(U.lon, L ? 1 : 0); gl.uniform2f(U.mb, this.blur[0], this.blur[1]);
    gl.uniform1f(U.dofK, dof); gl.uniform2f(U.focus, focus[0], focus[1]); gl.uniform1f(U.bloom, bloom * (0.35 + 0.65 * this.light)); gl.uniform1f(U.vig, vig);
    gl.uniform1f(U.fadeK, clamp(black)); gl.uniform1f(U.fadeW, clamp(white)); gl.uniform1f(U.lodO, 0.6 * u / 10.8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    return this;
  }

  /** The loupe seen from above: a black ring round the lens, its top catching the lamp, the skirt's rim. */
  _loupeBody(o, x, y, r) {
    const u = this.u;
    o.save();
    // its shadow on the table from the lamp (faint: the table outshines it)
    o.fillStyle = 'rgba(20,18,16,0.10)'; o.filter = `blur(${1.6 * u}px)`;
    o.beginPath(); o.arc(x + 1.2 * u, y + 1.6 * u, r * 1.36, 0, TAU); o.arc(x + 1.2 * u, y + 1.6 * u, r * 1.3, 0, TAU, true); o.fill();
    o.filter = 'none';
    // the skirt's rim: a thin dark line and a bright one where the acrylic ends
    o.strokeStyle = 'rgba(30,34,36,0.45)'; o.lineWidth = 0.22 * u; o.beginPath(); o.arc(x, y, r * 1.32, 0, TAU); o.stroke();
    o.strokeStyle = 'rgba(255,255,255,0.7)'; o.lineWidth = 0.12 * u; o.beginPath(); o.arc(x, y, r * 1.32 - 0.25 * u, 0, TAU); o.stroke();
    // the ring that holds the lens
    const ring = 1.7 * u;
    const gr = o.createLinearGradient(x - r, y - r, x + r, y + r);
    gr.addColorStop(0, '#3a3a3c'); gr.addColorStop(0.35, '#151516'); gr.addColorStop(1, '#0c0c0d');
    o.fillStyle = gr; o.beginPath(); o.arc(x, y, r + ring, 0, TAU); o.arc(x, y, r, 0, TAU, true); o.fill();
    o.strokeStyle = 'rgba(255,255,255,0.28)'; o.lineWidth = 0.14 * u;
    o.beginPath(); o.arc(x, y, r + ring - 0.2 * u, Math.PI * 1.05, Math.PI * 1.55); o.stroke();
    o.strokeStyle = 'rgba(255,255,255,0.12)'; o.beginPath(); o.arc(x, y, r + 0.15 * u, Math.PI * 0.1, Math.PI * 0.4); o.stroke();
    // the room reflected in the lens: a soft bright crescent above, the lamp as a small hot arc
    const rf = o.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x - r * 0.2, y - r * 0.25, r * 1.05);
    rf.addColorStop(0, 'rgba(255,255,255,0.10)'); rf.addColorStop(0.6, 'rgba(255,255,255,0.03)'); rf.addColorStop(1, 'rgba(255,255,255,0)');
    o.fillStyle = rf; o.beginPath(); o.arc(x, y, r, 0, TAU); o.fill();
    o.strokeStyle = 'rgba(255,255,255,0.3)'; o.lineWidth = 0.7 * u; o.lineCap = 'round';
    o.beginPath(); o.arc(x, y, r * 0.8, Math.PI * 1.18, Math.PI * 1.36); o.stroke();
    o.strokeStyle = 'rgba(255,255,255,0.14)'; o.lineWidth = 0.35 * u;
    o.beginPath(); o.arc(x, y, r * 0.86, Math.PI * 0.2, Math.PI * 0.32); o.stroke();
    // the rim's inner edge: a dark bevel where it holds the glass
    o.strokeStyle = 'rgba(0,0,0,0.55)'; o.lineWidth = 0.25 * u; o.beginPath(); o.arc(x, y, r + 0.12 * u, 0, TAU); o.stroke();
    o.restore();
  }
}

/**
 * The camera leaving the layout: from `out` (s) it slides off sideways over the bare table, slow
 * at first, then fast (0.8 s), smeared by its own speed. Returns { dx, dy } to add to the camera
 * and `blur` for begin(). `dir` 1 leaves to the right (the layout goes left), -1 to the left.
 */
export function leave(time, out, W, H, { dir = 1, vertical = false, dur = 0.8 } = {}) {
  if (!(out > 0) || time <= out) return { dx: 0, dy: 0, blur: [0, 0] };
  const span = (vertical ? H : W) * 1.3 * dir, f = t => E.in(clamp((t - out) / dur)) * span;
  const d = f(time), v = (f(time + 0.004) - f(time - 0.004)) / 0.008 / 60;
  return vertical ? { dx: 0, dy: d, blur: [0, v] } : { dx: d, dy: 0, blur: [v, 0] };
}

// ---------------------------------------------------------------- materials

/** Places drawing in a frame: centre (x, y), turned by rot. */
function at(g, x, y, rot, draw) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); draw(); g.restore(); }

function wobblyRect(w, h, j, R, n = 6) {
  const pts = [];
  const side = (x0, y0, x1, y1) => { for (let i = 0; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + (R() - 0.5) * j, y0 + (y1 - y0) * t + (R() - 0.5) * j]); } };
  side(-w / 2, -h / 2, w / 2, -h / 2); side(w / 2, -h / 2, w / 2, h / 2); side(w / 2, h / 2, -w / 2, h / 2); side(-w / 2, h / 2, -w / 2, -h / 2);
  return pts;
}
const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

/** A soft shadow under an opaque thing lying on the table (the lamp is up and to the left). */
function lift(g, draw, u, k = 1) {
  g.save(); g.shadowColor = `rgba(18,14,10,${0.22 * k})`; g.shadowBlur = 1.4 * u * k; g.shadowOffsetX = 0.35 * u * k; g.shadowOffsetY = 0.5 * u * k;
  draw(); g.restore();
}

/**
 * A glass plate (a negative, or a positive with `kind` 'positive'): `img` the developed photograph
 * (transmittance), centre (x, y), width w (its height follows the picture), `rot`. `chip` takes a
 * corner off, `tape` lays a strip of paper tape along the bottom with `label` typed on it.
 */
export function plate(T, img, { x, y, w, rot = 0, chip = 1, tape = true, label = '', note = '', seed = 'plate' } = {}) {
  const g = T.g, u = T.u, h = w * img.height / img.width, R = rng(seed);
  at(g, x, y, rot, () => {
    // the glass outline, one corner chipped
    const c = chip ? (2 + R() * 2.4) * u : 0, out = [[-w / 2, -h / 2], [w / 2 - c, -h / 2], [w / 2 - c * 0.35, -h / 2 + c * 0.55], [w / 2, -h / 2 + c], [w / 2, h / 2], [-w / 2, h / 2]];
    g.save(); g.globalCompositeOperation = 'multiply';
    path(g, out); g.fillStyle = '#e7ece8'; g.fill();
    // the emulsion: the picture, inside a margin the coating did not quite reach
    const m = 0.9 * u, em = wobblyRect(w - 2 * m, h - 2 * m, 0.35 * u, R, 9);
    g.save(); path(g, out); g.clip(); path(g, em); g.clip();
    g.drawImage(img, -w / 2 + m * 0.6, -h / 2 + m * 0.6, w - m * 1.2, h - m * 1.2);
    g.restore();
    g.strokeStyle = 'rgba(70,58,48,0.35)'; g.lineWidth = 0.22 * u; path(g, em); g.stroke();
    g.restore();
    // the glass edge: light bending in its thickness
    path(g, out); g.strokeStyle = 'rgba(48,66,58,0.55)'; g.lineWidth = 0.26 * u; g.stroke();
    g.save(); path(g, out); g.clip(); path(g, out); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.5 * u; g.stroke(); g.restore();
    if (tape) {
      const th = 2.6 * u, tw = w * (0.42 + R() * 0.12), tx = -w / 2 + w * 0.06;
      lift(g, () => { g.fillStyle = INK.tape; g.fillRect(tx, h / 2 - th * 0.72, tw, th); }, u, 0.6);
      paperGrain(g, tx, h / 2 - th * 0.72, tw, th, u, `${seed}:tape`);
      if (label) typed(g, label, tx + 0.9 * u, h / 2 - th * 0.72 + th * 0.66, { size: 1.55 * u, seed: `${seed}:lab` });
    }
    if (note) hand(T, note, -w / 2 + w * 0.58, h / 2 - 0.5 * u, { size: 2.8 * u, color: INK.grease, seed: `${seed}:note`, progress: 1 });
  });
  return { w, h };
}

/**
 * A sheet of film (a large-format transparency, 4 × 5 inches and up): the picture to a thin black
 * border where the holder's rails masked it, the code notches cut in one edge, the film's slight
 * curl catching the light along one side. `img` the picture (transmittance), centre (x, y), width
 * w, `rot`.
 */
export function sheet(T, img, { x, y, w, rot = 0, seed = 'sheet' } = {}) {
  const g = T.g, u = T.u, h = w * img.height / img.width, b = 0.9 * u;
  void seed;
  at(g, x, y, rot, () => {
    const out = () => {
      g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2 - 6 * u, -h / 2);
      // the notch code: a V and a square, top edge near the right corner
      g.lineTo(w / 2 - 5.4 * u, -h / 2 + 0.7 * u); g.lineTo(w / 2 - 4.8 * u, -h / 2); g.lineTo(w / 2 - 3.6 * u, -h / 2); g.lineTo(w / 2 - 3.6 * u, -h / 2 + 0.6 * u); g.lineTo(w / 2 - 2.9 * u, -h / 2 + 0.6 * u); g.lineTo(w / 2 - 2.9 * u, -h / 2);
      g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.closePath();
    };
    const ix = -w / 2 + b, iy = -h / 2 + b * 1.3, iw = w - 2 * b, ih = h - 2.6 * b;
    g.save(); g.globalCompositeOperation = 'multiply';
    // the border the rails masked, black; the picture inside it
    out(); g.rect(ix, iy, iw, ih); g.fillStyle = '#100e0d'; g.fill('evenodd');
    g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
    g.drawImage(img, ix, iy, iw, ih);
    g.restore();
    // the film's edge, and its curl catching the light along the left side
    out(); g.strokeStyle = 'rgba(30,28,26,0.5)'; g.lineWidth = 0.12 * u; g.stroke();
    const gr = g.createLinearGradient(-w / 2, 0, -w / 2 + 2.2 * u, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, 2.2 * u, h);
  });
  return { w, h };
}

/**
 * A lantern slide: a positive on glass behind a black paper mask, bound with black tape, a white
 * label and the thumb spot that tells the projectionist which way up. `img` the positive.
 */
export function lantern(T, img, { x, y, w, rot = 0, label = '', number = '', window: win = 'rect', seed = 'lantern' } = {}) {
  const g = T.g, u = T.u, h = w * 0.82, R = rng(seed);
  at(g, x, y, rot, () => {
    const b = 1.1 * u, mw = w - 2 * b, mh = h - 2 * b;
    // the window in the mask, and the picture in it
    const ww = mw * 0.84, wh = mh * 0.78, wy = -mh * 0.04;
    const windowPath = () => {
      g.beginPath();
      if (win === 'arch') { g.moveTo(-ww / 2, wy + wh / 2); g.lineTo(-ww / 2, wy - wh / 2 + ww * 0.3); g.ellipse(0, wy - wh / 2 + ww * 0.3, ww / 2, ww * 0.3, 0, Math.PI, 0); g.lineTo(ww / 2, wy + wh / 2); g.closePath(); }
      else g.roundRect(-ww / 2, wy - wh / 2, ww, wh, (win === 'round' ? 3 : 0.8) * u);
    };
    g.save(); g.globalCompositeOperation = 'multiply'; windowPath(); g.clip();
    const s = Math.max(ww / img.width, wh / img.height);
    g.drawImage(img, -img.width * s / 2, wy - img.height * s / 2, img.width * s, img.height * s);
    g.restore();
    // the mask and the binding: opaque, black paper
    lift(g, () => {
      g.beginPath(); g.rect(-w / 2, -h / 2, w, h);
      if (win === 'arch') { g.moveTo(-ww / 2, wy + wh / 2); g.lineTo(ww / 2, wy + wh / 2); g.lineTo(ww / 2, wy - wh / 2 + ww * 0.3); g.ellipse(0, wy - wh / 2 + ww * 0.3, ww / 2, ww * 0.3, 0, 0, Math.PI, true); g.closePath(); }
      else g.roundRect(-ww / 2, wy - wh / 2, ww, wh, (win === 'round' ? 3 : 0.8) * u);
      g.fillStyle = '#1d1a17'; g.fill('evenodd');
    }, u, 0.8);
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 0.15 * u; g.strokeRect(-w / 2 + b, -h / 2 + b, w - 2 * b, h - 2 * b);
    // the label and the thumb spot
    if (label || number) {
      const lw = mw * 0.5, lh = 3.2 * u, lx = -lw / 2, ly = wy + wh / 2 + (mh / 2 - wy - wh / 2 - lh) / 2 + 0.1 * u;
      g.fillStyle = INK.label; g.fillRect(lx, ly, lw, lh);
      g.strokeStyle = 'rgba(40,30,20,0.35)'; g.lineWidth = 0.1 * u; g.strokeRect(lx + 0.35 * u, ly + 0.35 * u, lw - 0.7 * u, lh - 0.7 * u);
      paperGrain(g, lx, ly, lw, lh, u, `${seed}:label`);
      typed(g, `${number}${number && label ? '  ' : ''}${label}`, lx + 0.9 * u, ly + lh * 0.66, { size: 1.45 * u, seed: `${seed}:typed`, maxW: lw - 1.8 * u });
    }
    g.fillStyle = INK.label; g.beginPath(); g.arc(-w / 2 + b + 2 * u, h / 2 - b - 2 * u, 0.95 * u, 0, TAU); g.fill();
    void R;
  });
  return { w, h };
}

/**
 * A strip of film: `imgs` its frames (transmittance), centre (x, y), frame width fw, `rot`.
 * `stock` '35' (perforated, 36×24) or '120' (no perforations, 6×6); `positive` reversal film
 * (black rebate, bright edge print) or a negative (grey base, dark edge print); `first` the
 * number of the first frame; `code` the edge print beside the numbers (invented, never a maker).
 */
export function strip(T, imgs, { x, y, fw, rot = 0, stock = '35', positive = true, first = 1, code = 'ARCHIV', seed = 'strip', frames = null, cut = null } = {}) {
  const g = T.g, u = T.u, n = frames ?? imgs.length;
  const mm = stock === '35' ? fw / 36 : fw / 56;
  const fh = stock === '35' ? 24 * mm : 56 * mm, sh = stock === '35' ? 35 * mm : 61.5 * mm, pitch = stock === '35' ? 38 * mm : 60 * mm;
  const len = n * pitch + (stock === '35' ? 6 : 4) * mm;
  at(g, x, y, rot, () => {
    const x0 = -len / 2, base = positive ? '#151311' : '#cdd0cc';
    // cut with scissors `cut` px from its start, a little askew
    if (cut !== null) { const e = x0 + cut, k = 1.2 * mm; g.beginPath(); g.moveTo(x0 - 1, -sh); g.lineTo(e + k, -sh); g.lineTo(e - k, sh); g.lineTo(x0 - 1, sh); g.closePath(); g.clip(); }
    // the base with its perforations cut out
    g.save(); g.globalCompositeOperation = 'multiply';
    const fwid = stock === '35' ? 36 * mm : 56 * mm, fx0 = x0 + (stock === '35' ? 3 : 2) * mm;
    g.beginPath(); g.rect(x0, -sh / 2, len, sh);
    if (stock === '35') {
      const pw = 1.98 * mm, ph = 2.79 * mm, pp = 4.75 * mm, ry = sh / 2 - 3.4 * mm;
      for (let px = x0 + 1.6 * mm; px < x0 + len - pw; px += pp) for (const yy of [-ry - ph / 2, ry - ph / 2]) g.roundRect(px, yy, pw, ph, 0.45 * mm);
    }
    for (let i = 0; i < n; i++) if (imgs[i % imgs.length]) g.rect(fx0 + i * pitch, -fh / 2, fwid, fh);
    g.fillStyle = base; g.fill('evenodd');
    // the frames
    for (let i = 0; i < n; i++) {
      const img = imgs[i % imgs.length]; if (!img) continue;
      const fx = fx0 + i * pitch, fy = -fh / 2;
      g.save(); g.beginPath(); g.rect(fx, fy, fwid, fh); g.clip();
      const s = Math.max(fwid / img.width, fh / img.height);
      g.drawImage(img, fx + fwid / 2 - img.width * s / 2, fy + fh / 2 - img.height * s / 2, img.width * s, img.height * s);
      g.restore();
    }
    g.restore();
    // the edge print: frame numbers and an invented code
    const ey = stock === '35' ? sh / 2 - 1.05 * mm : sh / 2 - 1.45 * mm;
    g.save(); g.font = `700 ${Math.max(6, (stock === '35' ? 1.45 : 1.7) * mm)}px 'Courier Prime', monospace`; g.textBaseline = 'middle';
    g.fillStyle = positive ? 'rgba(236,226,196,0.85)' : 'rgba(40,36,32,0.75)';
    for (let i = 0; i < n; i++) {
      const fx = fx0 + i * pitch;
      g.fillText(`${first + i}`, fx + 4 * mm, ey);
      if (stock === '35') g.fillText(`▸ ${first + i}A`, fx + 22 * mm, ey);
      else g.fillText(`${code}  ${first + i}`, fx + 30 * mm, -sh / 2 + 1.6 * mm);
    }
    if (stock === '35') { g.globalAlpha = 0.7; g.fillText(`${code} ${String(first).padStart(2, '0')}`, x0 + 10 * mm, -sh / 2 + 1.05 * mm); }
    g.restore();
    // the cut ends and the edges catching the light
    g.strokeStyle = positive ? 'rgba(255,255,255,0.12)' : 'rgba(30,40,36,0.35)'; g.lineWidth = 0.12 * u; g.strokeRect(x0, -sh / 2, len, sh);
  });
  const fwid = stock === '35' ? 36 * mm : 56 * mm, c = Math.cos(rot), sn = Math.sin(rot);
  const frameAt = i => { const lx = -len / 2 + (stock === '35' ? 3 : 2) * mm + i * pitch + fwid / 2; return [x + lx * c, y + lx * sn]; };
  return { len, sh, pitch, mm, fh, fw: fwid, frameAt };
}

/**
 * A contact sheet: rolls of 35 mm film printed on paper at their own size and seen by the room's
 * light. The film's base and its perforations print black, the edge numbers white, the frames as
 * small positives. `imgs` the frames (reflectance; frame i uses imgs[i % n], each a little
 * differently framed, as consecutive exposures are); `rows` × `cols`; centre (x, y), width w,
 * `rot`. Returns `{ w, h, fw, fh, frameAt(i) }` (frame centres in table coordinates).
 */
export function contact(T, imgs, { x, y, w, rows = 6, cols = 6, rot = 0, first = 1, code = 'ARCHIV', seed = 'contact' } = {}) {
  const g = T.g, u = T.u, R = rng(seed);
  const sl = cols * 38 + 4, mg = 11, gap = 2.2, sw = sl + 2 * mg, shh = rows * (35 + gap) - gap + 2 * mg;
  const mm = w / sw, h = shh * mm, x0 = -w / 2 + mg * mm, y0 = -h / 2 + mg * mm;
  const off = Array.from({ length: rows * cols }, () => [(R() - 0.5) * 0.18, (R() - 0.5) * 0.18, 1 + R() * 0.12]);
  at(g, x, y, rot, () => {
    lift(g, () => { g.fillStyle = '#efece5'; g.fillRect(-w / 2, -h / 2, w, h); }, u, 1);
    for (let r = 0; r < rows; r++) {
      const sy = y0 + r * (35 + gap) * mm, dx = (R() - 0.5) * 1.2 * mm;
      // the strip: base and perforations print black, the holes a shade blacker
      g.fillStyle = '#1a1816'; g.fillRect(x0 + dx, sy, sl * mm, 35 * mm);
      g.fillStyle = '#090808';
      for (let px = x0 + dx + 1.6 * mm; px < x0 + dx + sl * mm - 2 * mm; px += 4.75 * mm) for (const yy of [sy + 2 * mm, sy + 30.2 * mm]) { g.beginPath(); g.roundRect(px, yy, 1.98 * mm, 2.79 * mm, 0.45 * mm); g.fill(); }
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, img = imgs[i % imgs.length], fx = x0 + dx + (2 + c * 38) * mm, fy = sy + 5.5 * mm;
        if (!img) continue;
        const [ox, oy, z] = off[i], s = Math.max(36 * mm / img.width, 24 * mm / img.height) * z;
        g.save(); g.beginPath(); g.rect(fx, fy, 36 * mm, 24 * mm); g.clip();
        g.drawImage(img, fx + 18 * mm - img.width * s / 2 + ox * 36 * mm, fy + 12 * mm - img.height * s / 2 + oy * 24 * mm, img.width * s, img.height * s);
        g.restore();
      }
      // the edge print, white on the black
      g.save(); g.font = `700 ${Math.max(5, 1.3 * mm)}px 'Courier Prime', monospace`; g.textBaseline = 'middle'; g.fillStyle = 'rgba(238,234,224,0.8)';
      for (let c = 0; c < cols; c++) { const fx = x0 + dx + (2 + c * 38) * mm, n = first + r * cols + c; g.fillText(`${n}`, fx + 3 * mm, sy + 33.8 * mm); g.fillText(`▸${n}A`, fx + 22 * mm, sy + 33.8 * mm); }
      g.globalAlpha = 0.6; g.fillText(`${code} ${r + 1}`, x0 + dx + 8 * mm, sy + 1.05 * mm);
      g.restore();
    }
    paperGrain(g, -w / 2, -h / 2, w, h, u, `${seed}:p`, 0.6);
    // the photographer's stamp in the margin
    typed(g, `KONTAKT ${code} · ${first}–${first + rows * cols - 1}`, -w / 2 + mg * mm, h / 2 - 3.6 * mm, { size: Math.max(6, 2.6 * mm), color: '#5a554c', seed: `${seed}:st` });
  });
  const c = Math.cos(rot), sn = Math.sin(rot);
  const frameAt = i => {
    const r = Math.floor(i / cols), cc = i % cols;
    const lx = x0 + (2 + cc * 38 + 18) * mm, ly = y0 + r * (35 + gap) * mm + 17.5 * mm;
    return [x + lx * c - ly * sn, y + lx * sn + ly * c];
  };
  return { w, h, mm, fw: 36 * mm, fh: 24 * mm, frameAt };
}

/**
 * A 35 mm slide in its mount: the film (a faded colour positive `img`) in the window, the mount
 * opaque, a note in pencil on it. Centre (x, y), mount width w, `rot`.
 */
export function slide(T, img, { x, y, w, rot = 0, note = '', portrait = false, card = false, seed = 'slide' } = {}) {
  const g = T.g, u = T.u, mm = w / 50;
  at(g, x, y, rot, () => {
    const ww = (portrait ? 23 : 35) * mm, wh = (portrait ? 35 : 23) * mm;
    g.save(); g.globalCompositeOperation = 'multiply';
    const s = Math.max(ww / img.width, wh / img.height);
    g.beginPath(); g.rect(-ww / 2, -wh / 2, ww, wh); g.clip();
    g.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    g.restore();
    lift(g, () => {
      g.beginPath(); g.roundRect(-w / 2, -w / 2, w, w, 2.2 * mm);
      g.roundRect(-ww / 2, -wh / 2, ww, wh, 0.8 * mm);
      g.fillStyle = card ? '#d8ccb1' : INK.mount; g.fill('evenodd');
    }, u, 0.9);
    // the mount's moulding: a bevel round the window and along the edge
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 0.6 * mm; g.beginPath(); g.roundRect(-ww / 2 - 1.2 * mm, -wh / 2 - 1.2 * mm, ww + 2.4 * mm, wh + 2.4 * mm, 1.4 * mm); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.35 * mm; g.beginPath(); g.roundRect(-w / 2 + 0.8 * mm, -w / 2 + 0.8 * mm, w - 1.6 * mm, w - 1.6 * mm, 1.8 * mm); g.stroke();
    paperGrain(g, -w / 2, -w / 2, w, w, u, `${seed}:mount`, 0.5);
    if (note) hand(T, note, -w / 2 + 3 * mm, w / 2 - 3.4 * mm, { size: 5.2 * mm, color: INK.pencil, seed: `${seed}:n`, progress: 1, wax: false, maxW: w - 6 * mm });
  });
}

/**
 * Paper on the table, seen by the room's light: an index card (`kind` 'card', ruled), a label
 * ('label'), or a sheet ('sheet'). Centre (x, y), w × h, `rot`. `draw(g)` draws on it in its own
 * coordinates (the card's top left at 0, 0).
 */
export function paper(T, { x, y, w, h, rot = 0, kind = 'card', color = null, seed = 'paper', draw = null } = {}) {
  const g = T.g, u = T.u;
  at(g, x, y, rot, () => {
    lift(g, () => { g.fillStyle = color || (kind === 'label' ? INK.label : INK.card); g.fillRect(-w / 2, -h / 2, w, h); }, u, kind === 'sheet' ? 0.7 : 1);
    paperGrain(g, -w / 2, -h / 2, w, h, u, `${seed}:grain`);
    if (kind === 'card') {
      const top = -h / 2 + Math.min(h * 0.2, 5.2 * u);
      g.strokeStyle = 'rgba(196,58,52,0.55)'; g.lineWidth = 0.16 * u; g.beginPath(); g.moveTo(-w / 2, top); g.lineTo(w / 2, top); g.stroke();
      g.strokeStyle = 'rgba(80,120,170,0.32)'; g.lineWidth = 0.1 * u;
      for (let yy = top + 3.1 * u; yy < h / 2 - 1 * u; yy += 3.1 * u) { g.beginPath(); g.moveTo(-w / 2, yy); g.lineTo(w / 2, yy); g.stroke(); }
    }
    if (draw) { g.save(); g.translate(-w / 2, -h / 2); draw(g); g.restore(); }
  });
}

/**
 * A strip of paper tape (kraft, or `color`), torn at both ends: centre (x, y), w × h, `rot`.
 * Returns nothing; type on it in its own frame with `draw(g)` (top left at 0, 0).
 */
export function tape(T, { x, y, w, h, rot = 0, color = INK.tape, seed = 'tape', draw = null } = {}) {
  const g = T.g, u = T.u, R = rng(seed);
  at(g, x, y, rot, () => {
    const pts = [], n = Math.max(4, Math.round(h / (0.45 * u)));
    for (let i = 0; i <= n; i++) pts.push([-w / 2 + (R() - 0.5) * 0.5 * u, -h / 2 + (h * i) / n]);
    for (let i = n; i >= 0; i--) pts.push([w / 2 + (R() - 0.5) * 0.5 * u, -h / 2 + (h * i) / n]);
    lift(g, () => {
      g.beginPath();
      for (let i = 0; i <= n; i++) { const [px, py] = pts[i]; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      for (let i = n + 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.closePath(); g.fillStyle = color; g.globalAlpha = 0.96; g.fill();
    }, u, 0.55);
    paperGrain(g, -w / 2, -h / 2, w, h, u, `${seed}:g`, 0.8);
    if (draw) { g.save(); g.translate(-w / 2, -h / 2); draw(g); g.restore(); }
  });
}

/**
 * A sheet of clear acetate lying on the table: almost invisible, a breath darker and cooler than
 * the table, seen by its cut edges (a dark line and a bright one where the light bends), one corner
 * notched, a few specks of dust and a fine scratch catching the light.
 */
export function acetate(T, { x, y, w, h, rot = 0, seed = 'acetate' } = {}) {
  const g = T.g, u = T.u, R = rng(seed), n = 1.4 * u;
  at(g, x, y, rot, () => {
    const outline = () => { g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2 - n, -h / 2); g.lineTo(w / 2, -h / 2 + n); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); };
    g.save(); g.globalCompositeOperation = 'multiply';
    const gr = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    gr.addColorStop(0, '#f9fbfb'); gr.addColorStop(0.55, '#fdfefe'); gr.addColorStop(1, '#f8fafa');
    outline(); g.fillStyle = gr; g.fill();
    g.restore();
    outline(); g.strokeStyle = 'rgba(52,66,72,0.34)'; g.lineWidth = 0.1 * u; g.stroke();
    g.save(); outline(); g.clip(); outline(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.3 * u; g.stroke(); g.restore();
    // dust and a scratch
    g.fillStyle = 'rgba(60,60,60,0.35)';
    for (let i = 0; i < 10; i++) { const r = (0.05 + R() ** 3 * 0.18) * u; g.beginPath(); g.arc((R() - 0.5) * w * 0.96, (R() - 0.5) * h * 0.94, r, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.1 * u;
    for (let i = 0; i < 2; i++) {
      const sx = (R() - 0.5) * w * 0.8, sy = (R() - 0.5) * h * 0.8, a = R() * TAU, l = (3 + R() * 8) * u;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(a + 0.2) * l / 2, sy + Math.sin(a + 0.2) * l / 2, sx + Math.cos(a) * l, sy + Math.sin(a) * l); g.stroke();
    }
  });
}

/**
 * A glassine envelope, the archive's sleeve for a plate: milky, so what lies in it shows through
 * hazy and pale; the flaps folded behind make darker bands where the paper lies double; a typed
 * label. Centre (x, y), w × h, `rot`; `mouth` 'top' or 'bottom', the open end. Draw it after what is in it.
 */
export function sleeve(T, { x, y, w, h, rot = 0, label = '', mouth = 'top', seed = 'sleeve' } = {}) {
  const g = T.g, u = T.u, fl = mouth === 'top' ? 1 : -1;
  at(g, x, y, rot, () => {
    g.save();
    g.fillStyle = 'rgba(250,250,247,0.5)'; g.fillRect(-w / 2, -h / 2, w, h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#f8f7f2'; g.fillRect(-w / 2, -h / 2, w, h);
    // the paper lying double: the side seams and the flap folded under, away from the mouth
    g.fillStyle = '#ecebe4';
    g.fillRect(-w / 2, -h / 2, 1.6 * u, h); g.fillRect(w / 2 - 1.6 * u, -h / 2, 1.6 * u, h);
    g.beginPath(); g.moveTo(-w / 2, fl * h / 2); g.lineTo(-w / 2, fl * h * 0.18); g.lineTo(-w * 0.1, fl * h * 0.06); g.lineTo(w * 0.1, fl * h * 0.06); g.lineTo(w / 2, fl * h * 0.18); g.lineTo(w / 2, fl * h / 2); g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(90,80,60,0.3)'; g.lineWidth = 0.12 * u; g.strokeRect(-w / 2, -h / 2, w, h);
    // the mouth: a thumb cut
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(0, -fl * h / 2, 3 * u, 1.4 * u, 0, fl > 0 ? 0 : Math.PI, fl > 0 ? Math.PI : TAU); g.fill();
    if (label) {
      const lw = Math.min(w * 0.6, 26 * u), lh = 3.4 * u, lx = -w / 2 + 2.6 * u, ly = fl > 0 ? h / 2 - lh - 2.4 * u : -h / 2 + 2.4 * u;
      g.fillStyle = INK.label; g.fillRect(lx, ly, lw, lh);
      paperGrain(g, lx, ly, lw, lh, u, `${seed}:l`);
      typed(g, label, lx + 1 * u, ly + lh * 0.68, { size: 1.6 * u, seed: `${seed}:t`, maxW: lw - 2 * u });
    }
  });
}

/**
 * A grease pencil (china marker) lying on the table: the paper wrapping with its spiral seam, the
 * pull string, the bare wax point. From `a` (its end) to `b` (its point), `color` the wax.
 */
const PENCILS = {
  red: { shadow: '#4d1512', wax: ['#7e1714', '#e0473f', '#f07a6f', '#b52520', '#5c100e'], paper: ['#6d1411', '#c8302a', '#e2564c', '#b8291f', '#5a0f0d'], seam: 'rgba(40,6,5,0.45)' },
  yellow: { shadow: '#5a4410', wax: ['#8a6512', '#e9b730', '#f6d670', '#c99a1c', '#6e500d'], paper: ['#7a5a10', '#d9a823', '#efc74c', '#c4951a', '#634a0c'], seam: 'rgba(60,40,5,0.45)' },
  black: { shadow: '#151414', wax: ['#0d0d0d', '#3a3a3a', '#5d5d5d', '#262626', '#080808'], paper: ['#111', '#2f2f2f', '#4a4a4a', '#262626', '#0b0b0b'], seam: 'rgba(0,0,0,0.6)' },
};
/** `kind` 'red', 'yellow' or 'black'. */
export function pencil(T, a, b, { kind = 'red', width = null, seed = 'pencil' } = {}) {
  const g = T.g, u = T.u, d = width ?? 1.7 * u, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const R = rng(seed), tip = d * 2.1, bare = d * 1.6, C = PENCILS[kind] || PENCILS.red;
  const stops = (gr, cs, at) => cs.forEach((c, i) => gr.addColorStop(at[i], c));
  at(g, a[0], a[1], ang, () => {
    const body = L - tip - bare;
    // shadow (the lamp is up and to the left)
    lift(g, () => { g.fillStyle = C.shadow; g.beginPath(); g.roundRect(0, -d / 2, body + bare, d, d * 0.2); g.moveTo(body + bare, -d * 0.42); g.lineTo(L, 0); g.lineTo(body + bare, d * 0.42); g.fill(); }, u, 1.1);
    // the bare wax and the point
    const wax = g.createLinearGradient(0, -d / 2, 0, d / 2);
    stops(wax, C.wax, [0, 0.3, 0.45, 0.7, 1]);
    g.fillStyle = wax; g.beginPath(); g.moveTo(body, -d * 0.44); g.lineTo(body + bare, -d * 0.42); g.quadraticCurveTo(L - tip * 0.2, -d * 0.06, L, 0); g.quadraticCurveTo(L - tip * 0.2, d * 0.06, body + bare, d * 0.42); g.lineTo(body, d * 0.44); g.closePath(); g.fill();
    // the wrapping: paper the colour of the wax, rolled in a spiral
    const pap = g.createLinearGradient(0, -d / 2, 0, d / 2);
    stops(pap, C.paper, [0, 0.22, 0.4, 0.62, 1]);
    g.fillStyle = pap; g.beginPath(); g.roundRect(0, -d / 2, body, d, [d * 0.25, 0, 0, d * 0.25]); g.fill();
    g.strokeStyle = C.seam; g.lineWidth = 0.09 * u;
    for (let x = d * 0.6; x < body - d * 0.3; x += d * 0.95) { g.beginPath(); g.moveTo(x, -d / 2); g.lineTo(x + d * 0.55, d / 2); g.stroke(); }
    // the torn edge of the paper where it was pulled off, and the string
    g.strokeStyle = 'rgba(255,230,220,0.55)'; g.lineWidth = 0.08 * u;
    g.beginPath(); g.moveTo(body, -d / 2);
    for (let i = 1; i <= 6; i++) g.lineTo(body + (R() - 0.5) * 0.25 * u, -d / 2 + (d * i) / 6);
    g.stroke();
    g.strokeStyle = 'rgba(250,240,230,0.75)'; g.lineWidth = 0.1 * u;
    g.beginPath(); g.moveTo(body * 0.55, -d / 2); g.bezierCurveTo(body * 0.6, -d * 0.9, body * 0.7, -d * 1.25, body * 0.78, -d * 1.05); g.stroke();
    // the wax point's shine
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 0.12 * u; g.beginPath(); g.moveTo(body + 0.2 * u, -d * 0.18); g.lineTo(L - tip * 0.4, -d * 0.05); g.stroke();
  });
}

/** The fibres and tooth of paper, laid over a rectangle. */
export function paperGrain(g, x, y, w, h, u, seed, k = 1) {
  const tile = cached('paper-tile', () => {
    const s = 256, c = canvas(s, s), p = c.getContext('2d'), img = p.createImageData(s, s), d = img.data, R = rng('paper');
    for (let i = 0; i < s * s; i++) { const v = (R() - 0.5) * 26; d[i * 4] = 128 + v; d[i * 4 + 1] = 128 + v; d[i * 4 + 2] = 128 + v; d[i * 4 + 3] = 255; }
    p.putImageData(img, 0, 0);
    p.globalAlpha = 0.35; p.strokeStyle = '#6a6a6a'; p.lineWidth = 0.6;
    for (let i = 0; i < 70; i++) { const x0 = R() * s, y0 = R() * s, a = R() * 6.28, l = 4 + R() * 14; p.beginPath(); p.moveTo(x0, y0); p.quadraticCurveTo(x0 + Math.cos(a + 0.5) * l * 0.5, y0 + Math.sin(a + 0.5) * l * 0.5, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); p.stroke(); }
    return c;
  });
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.35 * k;
  const pat = g.createPattern(tile, 'repeat');
  const R = rng(seed); g.translate(R() * 256, R() * 256); g.fillStyle = pat; g.fillRect(x - 256, y - 256, w + 512, h + 512);
  g.restore();
}

/** Typewritten text at (x, baseline y): each letter struck a little harder or softer. */
export function typed(g, text, x, y, { size, color = INK.ink, seed = 'typed', maxW = Infinity, shown = Infinity, weight = 400 } = {}) {
  const R = rng(seed);
  g.save(); g.font = `${weight} ${size}px 'Courier Prime', monospace`; g.textBaseline = 'alphabetic';
  let s = size, w = g.measureText(text).width;
  if (w > maxW) { s = size * maxW / w; g.font = `${weight} ${s}px 'Courier Prime', monospace`; }
  const adv = g.measureText('M').width;
  [...text].forEach((ch, i) => {
    const a = 0.72 + R() * 0.28, dx = (R() - 0.5) * 0.06 * s, dy = (R() - 0.5) * 0.08 * s;
    if (i >= shown) return;
    g.globalAlpha = a; g.fillStyle = color; g.fillText(ch, x + i * adv + dx, y + dy);
  });
  g.restore();
}

// ---------------------------------------------------------------- grease pencil

/** The wax of a grease pencil: it catches only on the high points, so a stroke is full of small gaps. */
function waxMask() {
  return cached('wax', () => {
    const s = 192, c = canvas(s, s), p = c.getContext('2d'), R = rng('wax');
    p.fillStyle = '#000';
    for (let i = 0; i < 900; i++) {
      const x = R() * s, y = R() * s, r = 0.4 + R() ** 2 * 1.6;
      p.globalAlpha = 0.35 + R() * 0.65; p.beginPath(); p.ellipse(x, y, r * (1 + R()), r, R() * 3, 0, TAU); p.fill();
    }
    return c;
  });
}

/** Points along a Catmull-Rom curve through `pts`, about every `every` px. */
export function curve(pts, { closed = false, every = 4 } = {}) {
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / every));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(closed ? pts[0] : pts[pts.length - 1]);
  return out;
}

/**
 * A grease-pencil stroke through `pts` (table coordinates), drawn on up to `progress` (0–1) of its
 * length: `w` the width, `color` the wax. Wax catches unevenly, so the stroke is speckled and its
 * edges are rough; it is a little heavier where the hand pressed at the start.
 */
export function grease(T, pts, { w = null, color = INK.grease, progress = 1, seed = 'grease', alpha = 0.95 } = {}) {
  if (progress <= 0 || pts.length < 2) return;
  const g = T.g, u = T.u, lw = w ?? 0.62 * u, L = T.lg, R = rng(seed);
  // the length to draw
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const end = cum[cum.length - 1] * clamp(progress);
  const P = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] <= end) P.push(pts[i]);
    else { const t = (end - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); P.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]); break; }
  }
  // the bounding box in the frame
  const tf = g.getTransform();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [px, py] of P) { const sx = tf.a * px + tf.c * py + tf.e, sy = tf.b * px + tf.d * py + tf.f; x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy); }
  const pad = lw * 2 * Math.abs(tf.a) + 4;
  x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad); x1 = Math.ceil(x1 + pad); y1 = Math.ceil(y1 + pad);
  L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(x0, y0, x1 - x0, y1 - y0);
  L.setTransform(tf);
  L.lineCap = 'round'; L.lineJoin = 'round'; L.strokeStyle = color; L.globalAlpha = 1;
  const line = (pp, ww) => { L.lineWidth = ww; L.beginPath(); pp.forEach(([px, py], i) => (i ? L.lineTo(px, py) : L.moveTo(px, py))); L.stroke(); };
  line(P, lw);
  // rough edges: the side of the wax point catching
  const rough = P.map(([px, py], i) => [px + (R() - 0.5) * lw * 0.35, py + (R() - 0.5) * lw * 0.35]);
  L.globalAlpha = 0.55; line(rough, lw * 0.9);
  L.globalAlpha = 1;
  // heavier where the stroke begins
  L.beginPath(); L.arc(P[0][0], P[0][1], lw * 0.62, 0, TAU); L.fillStyle = color; L.fill();
  // the gaps in the wax
  L.setTransform(1, 0, 0, 1, 0, 0);
  L.globalCompositeOperation = 'destination-out';
  const pat = L.createPattern(waxMask(), 'repeat');
  L.save(); L.translate((R() * 192) | 0, (R() * 192) | 0); L.fillStyle = pat; L.globalAlpha = 0.85; L.fillRect(x0 - 192, y0 - 192, x1 - x0 + 384, y1 - y0 + 384); L.restore();
  L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha;
  g.drawImage(T.layer, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  g.restore();
}

/** Grease-pencil marks, drawn on from `at` over `dur` s at the scene time `time`. Each returns its points. */
export const mark = {
  /** A ring round (x, y), rx × ry, the ends overlapping a little, as a hand draws it. */
  ring(T, x, y, rx, ry, { time = 0, at = 0, dur = 0.5, seed = 'ring', ...o } = {}) {
    const R = rng(seed), a0 = -2.2 + R() * 0.6, pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = a0 + t * TAU * 1.08, k = 1 + (R() - 0.5) * 0.03 + 0.05 * Math.sin(t * 5 + R());
      pts.push([x + Math.cos(a) * rx * k * (1 + 0.06 * t), y + Math.sin(a) * ry * k * (1 - 0.04 * t)]);
    }
    grease(T, curve(pts, { every: 3 }), { progress: ramp(time, at, dur, E.inOut), seed, ...o });
  },
  /** A tick at (x, y), size s. */
  tick(T, x, y, s, { time = 0, at = 0, dur = 0.25, seed = 'tick', ...o } = {}) {
    grease(T, curve([[x - s * 0.5, y - s * 0.05], [x - s * 0.15, y + s * 0.35], [x + s * 0.55, y - s * 0.55]], { every: 3 }), { progress: ramp(time, at, dur, E.out), seed, ...o });
  },
  /** A cross through (x, y), size s. */
  cross(T, x, y, s, { time = 0, at = 0, dur = 0.3, seed = 'cross', ...o } = {}) {
    grease(T, [[x - s / 2, y - s / 2], [x + s / 2, y + s / 2]], { progress: ramp(time, at, dur / 2, E.out), seed: `${seed}a`, ...o });
    grease(T, [[x + s / 2, y - s / 2], [x - s / 2, y + s / 2]], { progress: ramp(time, at + dur / 2, dur / 2, E.out), seed: `${seed}b`, ...o });
  },
  /** An arrow from a to b, its head drawn after the shaft. */
  arrow(T, a, b, { time = 0, at = 0, dur = 0.5, bend = 0.12, seed = 'arrow', head = null, ...o } = {}) {
    const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend;
    const shaft = curve([a, [mx, my], b], { every: 3 });
    grease(T, shaft, { progress: ramp(time, at, dur * 0.75, E.inOut), seed, ...o });
    const n = shaft.length, d0 = shaft[Math.max(0, n - 4)], ang = Math.atan2(b[1] - d0[1], b[0] - d0[0]), hs = head ?? T.u * 2.4;
    const p = ramp(time, at + dur * 0.75, dur * 0.25, E.out);
    grease(T, [[b[0] + Math.cos(ang + 2.6) * hs, b[1] + Math.sin(ang + 2.6) * hs], b, [b[0] + Math.cos(ang - 2.6) * hs, b[1] + Math.sin(ang - 2.6) * hs]], { progress: p, seed: `${seed}h`, ...o });
  },
  /** A line under (x0..x1, y), slightly wavy. */
  under(T, x0, x1, y, { time = 0, at = 0, dur = 0.35, seed = 'under', ...o } = {}) {
    const R = rng(seed);
    grease(T, curve([[x0, y + (R() - 0.5) * T.u * 0.4], [lerp(x0, x1, 0.5), y + (R() - 0.5) * T.u * 0.5], [x1, y + (R() - 0.5) * T.u * 0.4]], { every: 3 }), { progress: ramp(time, at, dur, E.inOut), seed, ...o });
  },
  /** Crop marks: an L at each corner of the box [x, y, w, h], each arm a fifth of the side. */
  corners(T, [x, y, w, h], { time = 0, at = 0, dur = 0.6, seed = 'crop', arm = 0.18, ...o } = {}) {
    const a = Math.min(w, h) * arm;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].forEach(([cx, cy, sx, sy], i) => {
      grease(T, [[cx + sx * a, cy], [cx, cy], [cx, cy + sy * a]], { progress: ramp(time, at + i * dur / 4, dur / 4, E.out), seed: `${seed}${i}`, ...o });
    });
  },
};

/**
 * Handwriting in grease pencil (or pencil, `wax` false) at table point (x, baseline y), in Caveat:
 * written on from left to right up to `progress`. Drawn through the scratch layer, so the gaps
 * in the wax show what lies under the writing.
 */
export function hand(T, text, x, y, { size, color = INK.grease, progress = 1, seed = 'hand', wax = true, maxW = Infinity, align = 'left', alpha = null } = {}) {
  if (progress <= 0 || !text) return;
  const g = T.g, L = T.lg, tf = g.getTransform(), R = rng(seed);
  g.save(); g.font = `700 ${size}px 'Caveat', cursive`;
  let s = size, w = g.measureText(text).width;
  if (w > maxW) { s = size * maxW / w; w = maxW; }
  g.restore();
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const box = [[x0 - s, y - s * 1.2], [x0 + w + s, y - s * 1.2], [x0 + w + s, y + s * 0.6], [x0 - s, y + s * 0.6]].map(([px, py]) => [tf.a * px + tf.c * py + tf.e, tf.b * px + tf.d * py + tf.f]);
  const bx0 = Math.floor(Math.min(...box.map(p => p[0]))) - 2, by0 = Math.floor(Math.min(...box.map(p => p[1]))) - 2;
  const bx1 = Math.ceil(Math.max(...box.map(p => p[0]))) + 2, by1 = Math.ceil(Math.max(...box.map(p => p[1]))) + 2;
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1; L.clearRect(bx0, by0, bx1 - bx0, by1 - by0);
  L.save(); L.setTransform(tf);
  L.beginPath(); L.rect(x0 - s, y - s * 1.4, (w + s) * clamp(progress) + s * 0.2, s * 2.2); L.clip();
  L.font = `700 ${s}px 'Caveat', cursive`; L.textBaseline = 'alphabetic'; L.fillStyle = color;
  L.fillText(text, x0 + (R() - 0.5) * 0.02 * s, y);
  L.restore();
  if (wax) {
    L.save(); L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'destination-out'; L.globalAlpha = 0.55;
    L.translate((R() * 192) | 0, (R() * 192) | 0); L.fillStyle = L.createPattern(waxMask(), 'repeat'); L.fillRect(bx0 - 192, by0 - 192, bx1 - bx0 + 384, by1 - by0 + 384);
    L.restore();
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha ?? (wax ? 0.94 : 0.8);
  g.drawImage(T.layer, bx0, by0, bx1 - bx0, by1 - by0, bx0, by0, bx1 - bx0, by1 - by0);
  g.restore();
}
