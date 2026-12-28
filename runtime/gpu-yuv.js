/**
 * GPU-accelerated sRGB -> BT.1886 (gamma 2.4) -> limited-range BT.709 YUV420p (I420) packer.
 * Packs a W x H canvas directly into a (W/4) x (3*H/2) RGBA8 framebuffer whose raw bytes are a
 * valid FFmpeg `rawvideo -pix_fmt yuv420p` frame (3.11 MB at 1080p vs 8.29 MB RGBA, zero PNG,
 * zero CPU zscale). Requires W % 8 === 0 and H % 4 === 0.
 */

const VS = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform ivec2 uSize;
uniform vec3 uBg;
uniform float uOpacity;
out vec4 oOut;

vec3 toBt1886(vec3 c) {
  vec3 lin = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
  return pow(max(lin, vec3(0.0)), vec3(1.0 / 2.4));
}

vec3 samplePixel(int x, int y) {
  vec2 uv = (vec2(float(x) + 0.5, float(y) + 0.5)) / vec2(uSize);
  vec4 s = texture(uSrc, uv);
  vec3 c = mix(uBg, s.rgb, clamp(s.a * uOpacity, 0.0, 1.0));
  return toBt1886(clamp(c, 0.0, 1.0));
}

float luma(vec3 rgb) {
  float y = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  return (16.0 + 219.0 * y) / 255.0;
}

vec2 chromaBlock(int ux, int uy) {
  int x0 = ux * 2;
  int y0 = uy * 2;
  vec3 avg = 0.25 * (
    samplePixel(x0, y0) +
    samplePixel(x0 + 1, y0) +
    samplePixel(x0, y0 + 1) +
    samplePixel(x0 + 1, y0 + 1)
  );
  float y = dot(avg, vec3(0.2126, 0.7152, 0.0722));
  float cb = (avg.b - y) / 1.8556;
  float cr = (avg.r - y) / 1.5748;
  return vec2((128.0 + 224.0 * cb) / 255.0, (128.0 + 224.0 * cr) / 255.0);
}

void main() {
  int W = uSize.x;
  int H = uSize.y;
  int fboW = W / 4;
  int halfW = W / 2;
  int chromaRows = H / 4;
  int fx = int(gl_FragCoord.x);
  int fy = int(gl_FragCoord.y);

  if (fy < H) {
    int x = fx * 4;
    oOut = vec4(
      luma(samplePixel(x, fy)),
      luma(samplePixel(x + 1, fy)),
      luma(samplePixel(x + 2, fy)),
      luma(samplePixel(x + 3, fy))
    );
    return;
  }

  bool isU = fy < H + chromaRows;
  int row = isU ? (fy - H) : (fy - H - chromaRows);
  int base = (row * fboW + fx) * 4;
  float v0, v1, v2, v3;
  for (int i = 0; i < 4; i++) {
    int idx = base + i;
    int ux = idx % halfW;
    int uy = idx / halfW;
    vec2 uv = chromaBlock(ux, uy);
    float val = isU ? uv.x : uv.y;
    if (i == 0) v0 = val;
    else if (i == 1) v1 = val;
    else if (i == 2) v2 = val;
    else v3 = val;
  }
  oOut = vec4(v0, v1, v2, v3);
}`;

/** Parse `#rgb`, `#rrggbb`, or `rgb(...)` CSS colour into [0..1] sRGB triple. */
export function parseRgb(css) {
  const s = String(css || '#101113').trim();
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16) / 255, parseInt(h[1] + h[1], 16) / 255, parseInt(h[2] + h[2], 16) / 255];
    }
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
  return [16 / 255, 17 / 255, 19 / 255];
}

function srgbToBt1886Scalar(c) {
  const lin = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return Math.max(0, lin) ** (1 / 2.4);
}

/** Build a solid-colour BT.709 limited-range YUV420p frame for empty/gap frames. */
export function solidYuv420p(width, height, bgCss) {
  const [r0, g0, b0] = parseRgb(bgCss);
  const r = srgbToBt1886Scalar(r0), g = srgbToBt1886Scalar(g0), b = srgbToBt1886Scalar(b0);
  const yf = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const cb = (b - yf) / 1.8556;
  const cr = (r - yf) / 1.5748;
  const Y = Math.max(0, Math.min(255, Math.round(16 + 219 * yf)));
  const U = Math.max(0, Math.min(255, Math.round(128 + 224 * cb)));
  const V = Math.max(0, Math.min(255, Math.round(128 + 224 * cr)));
  const yLen = width * height;
  const cLen = (width >> 1) * (height >> 1);
  const out = new Uint8Array(yLen + cLen * 2);
  out.fill(Y, 0, yLen);
  out.fill(U, yLen, yLen + cLen);
  out.fill(V, yLen + cLen);
  return out;
}

let cached = null;

function createPacker(width, height) {
  const fboW = width >> 2;
  const fboH = height + (height >> 1);
  const target = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(fboW, fboH)
    : Object.assign(document.createElement('canvas'), { width: fboW, height: fboH });
  const gl = target.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(`gpu-yuv shader: ${gl.getShaderInfoLog(s)}`);
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`gpu-yuv link: ${gl.getProgramInfoLog(prog)}`);
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uSrc = gl.getUniformLocation(prog, 'uSrc');
  const uSize = gl.getUniformLocation(prog, 'uSize');
  const uBg = gl.getUniformLocation(prog, 'uBg');
  const uOpacity = gl.getUniformLocation(prog, 'uOpacity');
  const vao = gl.createVertexArray();

  return {
    width,
    height,
    fboW,
    fboH,
    byteLen: fboW * fboH * 4,
    encode(sourceCanvas, bgRgb, opacity) {
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.viewport(0, 0, fboW, fboH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
      gl.uniform1i(uSrc, 0);
      gl.uniform2i(uSize, width, height);
      gl.uniform3f(uBg, bgRgb[0], bgRgb[1], bgRgb[2]);
      gl.uniform1f(uOpacity, opacity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const out = new Uint8Array(fboW * fboH * 4);
      gl.readPixels(0, 0, fboW, fboH, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return out;
    },
  };
}

/**
 * Encodes `sourceCanvas` into a tightly packed BT.709 limited-range `yuv420p` Uint8Array.
 * Returns null if dimensions are unsupported or WebGL2 is unavailable.
 */
export function encodeCanvasToYuv420p(sourceCanvas, width, height, bgCss = '#101113', opacity = 1) {
  if (!sourceCanvas || width <= 0 || height <= 0 || (width & 7) !== 0 || (height & 3) !== 0) {
    return null;
  }
  if (!cached || cached.width !== width || cached.height !== height) {
    cached = createPacker(width, height);
  }
  if (!cached) return null;
  try {
    return cached.encode(sourceCanvas, parseRgb(bgCss), opacity);
  } catch {
    return null;
  }
}
