/**
 * Real-Time WebGL2 Procedural World Shader Engine for Superint Video.
 *
 * 100% pure-code GPU graphics (zero static raster images, works cleanly at any aspect ratio):
 * - `obsidian-glass`: Apple Keynote dark obsidian & iridescent liquid-glass caustic ribbons (`launch`)
 * - `apple-light-aurora`: Luminous light-mode frosted-glass architectural depth rings (`lernwerk`)
 * - `bauhaus-3d`: True 3D SDF-raymarched Dessau Bauhaus architectural sculpture with soft shadows (`bauhaus-shapes`)
 * - `swiss-kinetic`: Josef Müller-Brockmann stepped concrete bars & rotating orchestral fan arcs (`swiss-motion`)
 */

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const COMMON = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_fade;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec3 agxApprox(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}

vec3 agx(vec3 col) {
  vec3 lin = pow(max(col, vec3(0.0)), vec3(1.85));
  const mat3 m1 = mat3(
    0.84247906, 0.04232824, 0.04237565,
    0.07843360, 0.87846864, 0.07843360,
    0.07922375, 0.07916613, 0.87914297
  );
  const mat3 m2 = mat3(
    1.19687900, -0.05289685, -0.05297164,
    -0.09802088, 1.15190313, -0.09804345,
    -0.09902974, -0.09896118, 1.15107367
  );
  vec3 v = m1 * lin;
  v = clamp(log2(max(v, vec3(1e-5))), -12.47393, 4.026069);
  v = (v + 12.47393) / 16.5;
  vec3 mapped = clamp(m2 * agxApprox(v), 0.0, 1.0);
  float blackMask = smoothstep(0.002, 0.06, dot(col, vec3(0.299, 0.587, 0.114)));
  return mix(col * 0.85, mapped, blackMask);
}

float paperTooth(vec2 uv) {
  vec2 p = uv * u_res * 0.36;
  float f1 = vnoise(p * vec2(0.45, 2.2));
  float f2 = vnoise(p * vec2(2.3, 0.46) + 19.3);
  return (f1 * 0.55 + f2 * 0.45) - 0.5;
}

float filmDither() {
  float g1 = hash12(gl_FragCoord.xy + fract(u_time * 13.37) * 512.0);
  float g2 = hash12(gl_FragCoord.xy + fract(u_time * 29.71) * 512.0 + 47.0);
  return g1 + g2 - 1.0;
}

vec3 finish(vec3 col, float grainAmt, float vigAmt) {
  vec2 vc = (v_uv - 0.5) * vec2(1.12, 1.0);
  float v = smoothstep(0.32, 0.98, length(vc));
  col *= (1.0 - v * vigAmt);
  float tri = filmDither();
  col += vec3(tri * grainAmt * 0.045 + tri / 255.0);
  return clamp(col * u_fade, 0.0, 1.0);
}
`;

const SHADERS = {
  // LAUNCH — Apple Keynote obsidian & iridescent liquid-glass caustic ribbons
  'obsidian-glass': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.36;

  vec3 col = vec3(0.006, 0.007, 0.012);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float side = (i < 3) ? 1.0 : -1.0;
    float lane = mod(fi, 3.0);
    float yCurve = side * (0.35 + lane * 0.065)
                 + sin(p.x * (1.7 + lane * 0.42) + t * (0.85 + lane * 0.22) + fi * 1.4) * 0.105
                 + cos(p.x * 0.9 - t * 0.45 + fi) * 0.04;
    float d = abs(p.y - yCurve);
    float ribbonFill = smoothstep(0.06, 0.0, max(0.0, side * (yCurve - p.y))) * 0.10;
    float core = exp(-d * (64.0 - lane * 12.0));
    float aura = exp(-d * (14.0 - lane * 2.2));
    float phase = p.x * 2.4 + t * 0.65 + fi * 0.95;
    vec3 irid = 0.52 + 0.48 * cos(phase + vec3(0.0, 2.1, 4.2));
    vec3 spec = mix(vec3(0.66, 0.80, 1.0), irid, 0.62);
    col += spec * (core * 0.72 + aura * 0.14) * (1.0 - lane * 0.22) + vec3(0.025, 0.032, 0.055) * ribbonFill;
  }

  col += vec3(0.45, 0.68, 1.0) * exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 1.8) * 0.12;
  col = agx(col * 1.2);
  outColor = vec4(finish(col, 0.08, 0.36), 1.0);
}`,

  // LERNWERK — Luminous architectural frosted-glass light-mode studio
  'apple-light-aurora': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.32;

  vec3 col = mix(vec3(0.955, 0.960, 0.975), vec3(0.992, 0.990, 0.986), smoothstep(0.95, 0.0, length(p)));

  float w1 = sin(p.x * 2.1 + p.y * 1.4 + t) * 0.5 + 0.5;
  float w2 = cos(p.x * 1.6 - p.y * 2.2 - t * 0.8) * 0.5 + 0.5;
  vec3 glowA = vec3(0.84, 0.90, 1.0) * exp(-length(p - vec2(-0.55 + sin(t) * 0.08, 0.32)) * 1.7);
  vec3 glowB = vec3(0.99, 0.91, 0.85) * exp(-length(p - vec2(0.58 + cos(t * 0.8) * 0.08, -0.26)) * 1.6);
  vec3 glowC = vec3(0.88, 0.96, 0.95) * exp(-length(p - vec2(0.12, 0.42)) * 1.9);
  col = mix(col, glowA, 0.28 * w1);
  col = mix(col, glowB, 0.26 * w2);
  col = mix(col, glowC, 0.20);

  float r = length(p);
  for (int i = 0; i < 4; i++) {
    float rad = 0.28 + float(i) * 0.16 + sin(t + float(i)) * 0.008;
    float ring = exp(-abs(r - rad) * 280.0);
    col = mix(col, vec3(0.76, 0.80, 0.88), ring * 0.24);
  }

  vec2 gp = fract(p * 18.0) - 0.5;
  float dotMask = smoothstep(0.042, 0.015, length(gp));
  col = mix(col, vec3(0.74, 0.77, 0.84), dotMask * 0.18 * smoothstep(0.85, 0.2, r));

  outColor = vec4(finish(col, 0.04, 0.08), 1.0);
}`,

  // BAUHAUS-SHAPES — True 3D SDF-raymarched Dessau Bauhaus architectural relief sculpture on cotton paper
  'bauhaus-3d': `
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdCylinder(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdTriPrism(vec3 p, vec2 h) {
  vec3 q = abs(p);
  return max(q.z - h.y, max(q.x * 0.866025 + p.y * 0.5, -p.y) - h.x * 0.5);
}

vec2 mapBauhaus(vec3 p, float t) {
  vec2 res = vec2(p.z, 0.0);
  float bob1 = sin(t * 0.85) * 0.018;
  float bob2 = cos(t * 0.72) * 0.015;

  float dBlue = sdSphere(p - vec3(0.56, 0.12 + bob1, 0.20), 0.32);
  if (dBlue < res.x) res = vec2(dBlue, 1.0);

  vec3 py = p - vec3(0.18, -0.06 + bob2, 0.14);
  float ang = 0.04 * sin(t * 0.6);
  py.xy = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * py.xy;
  float dYellow = sdTriPrism(py, vec2(0.32, 0.14));
  if (dYellow < res.x) res = vec2(dYellow, 2.0);

  float dRed = sdBox(p - vec3(0.62, -0.34, 0.12), vec3(0.19, 0.16, 0.12)) - 0.008;
  if (dRed < res.x) res = vec2(dRed, 3.0);

  float dBar = sdBox(p - vec3(0.16, -0.19, 0.035), vec3(1.18, 0.014, 0.025));
  if (dBar < res.x) res = vec2(dBar, 4.0);

  float dCol = sdCylinder(p - vec3(0.39, 0.24, 0.09), 0.032, 0.09);
  if (dCol < res.x) res = vec2(dCol, 4.0);

  return res;
}

vec3 calcNormal(vec3 p, float t) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    mapBauhaus(p + e.xyy, t).x - mapBauhaus(p - e.xyy, t).x,
    mapBauhaus(p + e.yxy, t).x - mapBauhaus(p - e.yxy, t).x,
    mapBauhaus(p + e.yyx, t).x - mapBauhaus(p - e.yyx, t).x
  ));
}

float softShadow(vec3 ro, vec3 rd, float t) {
  float res = 1.0, d = 0.02;
  for (int i = 0; i < 28; i++) {
    float h = mapBauhaus(ro + rd * d, t).x;
    res = min(res, 6.5 * h / d);
    d += clamp(h, 0.015, 0.18);
    if (res < 0.01 || d > 2.5) break;
  }
  return clamp(res, 0.0, 1.0);
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  vec3 ro = vec3(p.x * 1.15 + sin(t * 0.28) * 0.025, p.y * 1.15 + cos(t * 0.22) * 0.015, 1.9);
  vec3 rd = normalize(vec3(p * 0.08, -1.0));

  float dist = 0.0;
  float mat = 0.0;
  for (int i = 0; i < 64; i++) {
    vec2 h = mapBauhaus(ro + rd * dist, t);
    mat = h.y;
    if (h.x < 0.001 || dist > 3.5) break;
    dist += h.x;
  }

  vec3 hit = ro + rd * dist;
  vec3 n = calcNormal(hit, t);
  vec3 lightDir = normalize(vec3(-0.62, 0.58, 0.85));
  float diff = max(dot(n, lightDir), 0.0);
  float sh = softShadow(hit + n * 0.004, lightDir, t);
  float ao = clamp(mapBauhaus(hit + n * 0.08, t).x / 0.08, 0.25, 1.0);

  vec3 base = vec3(0.95, 0.93, 0.88);
  if (mat < 0.5) {
    float grid = smoothstep(0.003, 0.001, abs(fract(p.x * 6.0) - 0.5))
               + smoothstep(0.003, 0.001, abs(fract(p.y * 6.0) - 0.5));
    float arc1 = smoothstep(0.0035, 0.001, abs(length(p - vec2(0.42, 0.04)) - 0.44));
    float arc2 = smoothstep(0.0025, 0.0008, abs(length(p - vec2(0.18, -0.06)) - 0.58));
    base -= vec3(0.05, 0.05, 0.06) * clamp(grid * 0.22 + (arc1 + arc2) * 0.55, 0.0, 0.55);
  } else if (mat < 1.5) {
    base = vec3(0.07, 0.26, 0.62);
  } else if (mat < 2.5) {
    base = vec3(0.95, 0.72, 0.06);
  } else if (mat < 3.5) {
    base = vec3(0.84, 0.16, 0.12);
  } else {
    base = vec3(0.09, 0.095, 0.11);
  }

  vec3 halfV = normalize(lightDir - rd);
  float spec = pow(max(dot(n, halfV), 0.0), 28.0) * (mat > 0.5 ? 0.18 : 0.02);

  vec3 col = base * (0.42 * ao + 0.68 * diff * (0.35 + 0.65 * sh)) + vec3(1.0, 0.97, 0.92) * spec * sh;
  col *= (1.0 + paperTooth(v_uv) * (mat < 0.5 ? 0.07 : 0.035));
  outColor = vec4(finish(col, 0.08, 0.12), 1.0);
}`,

  // SWISS-MOTION — Josef Müller-Brockmann stepped architectural bars & rotating orchestral fan arcs
  'swiss-kinetic': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  vec3 cream = vec3(0.952, 0.942, 0.916);
  vec3 red = vec3(0.865, 0.115, 0.095);
  vec3 ink = vec3(0.065, 0.068, 0.075);

  vec3 col = cream;

  float splitY = 0.54;
  if (uv.y > splitY) {
    col = red;
    col *= (0.94 + 0.12 * smoothstep(0.0, 1.0, uv.x * 0.6 + uv.y * 0.4));
  }

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float bx = 0.62 + fi * 0.058;
    float bh = 0.14 + fi * 0.055 + sin(t * 0.8 + fi * 0.7) * 0.015;
    if (uv.x > bx && uv.x < bx + 0.036 && uv.y > splitY && uv.y < splitY + bh) {
      col = mix(col, ink, 0.92);
    }
  }

  vec2 fanC = vec2(aspect * 0.42, -0.44);
  vec2 d = p - fanC;
  float dist = length(d);
  float ang = atan(d.y, d.x);
  if (uv.y < splitY + 0.002) {
    float rayPhase = ang * 18.0 - t * 0.55;
    float spoke = smoothstep(0.18, 0.24, sin(rayPhase));
    float ringBand = smoothstep(0.16, 0.17, dist) * smoothstep(0.72, 0.71, dist);
    float innerRing = smoothstep(0.17, 0.176, dist) * smoothstep(0.32, 0.314, dist);
    float outerRing = smoothstep(0.35, 0.356, dist) * smoothstep(0.68, 0.674, dist);
    float fan = spoke * max(innerRing, outerRing) * ringBand;
    float redSpoke = smoothstep(0.95, 0.98, cos(ang * 3.0 - 0.8 - t * 0.2));
    col = mix(col, mix(ink, red, redSpoke * 0.92), fan);

    float gx = smoothstep(0.0018, 0.0005, abs(fract(uv.x * 12.0) - 0.5));
    float gy = smoothstep(0.0018, 0.0005, abs(fract(uv.y * 8.0) - 0.5));
    col = mix(col, ink, (gx + gy) * 0.055);
  }

  col = mix(col, ink, smoothstep(0.0045, 0.0015, abs(uv.y - splitY)));

  col *= (1.0 + paperTooth(uv) * 0.065);
  outColor = vec4(finish(col, 0.10, 0.10), 1.0);
}`,
};

function compile(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`world-shaders compile error: ${info}`);
  }
  return s;
}

/**
 * Mounts a full-bleed real-time WebGL2 procedural world shader behind live DOM typography.
 */
export function mountWorldShader(name, { container = document.body, zIndex = '0', directCanvas = false } = {}) {
  const fragBody = SHADERS[name];
  if (!fragBody) throw new Error(`Unknown world shader: ${name}`);

  const canvas = document.createElement('canvas');
  canvas.className = 'world-shader-canvas';
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'block',
    zIndex,
    pointerEvents: 'none',
  });
  container.prepend(canvas);

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (directCanvas && gl) window.__superintDirectCanvas = canvas;

  let prog = null, vao = null, uRes = null, uTime = null, uFade = null;
  if (gl) {
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, COMMON + fragBody);
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`world-shaders link error (${name}): ${gl.getProgramInfoLog(prog)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uRes = gl.getUniformLocation(prog, 'u_res');
    uTime = gl.getUniformLocation(prog, 'u_time');
    uFade = gl.getUniformLocation(prog, 'u_fade');
  }

  function render({ width, height, time }, fade = 1) {
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!gl) return;
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uFade, fade);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { render, canvas };
}

export const WORLD_SHADER_NAMES = Object.freeze(Object.keys(SHADERS));
