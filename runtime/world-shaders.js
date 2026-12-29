/**
 * Real-Time WebGL2 Procedural World Shader Engine for Superint Video.
 *
 * Renders museum-grade, cinema-lit 60-300 FPS procedural worlds directly on the GPU:
 * - True 3D SDF raymarching (Bauhaus relief sculpture, Apple Keynote obsidian liquid glass)
 * - Volumetric light beams & atmospheric haze (concert stage, noir venetian blinds, cathedral/vaudeville spotlights)
 * - Authentic printmaking & halftone optical physics (Lichtenstein Ben-Day CMYK, Tokyo 3-ink Risograph, WPA Silkscreen)
 * - HD-2D quantized pixel-art + modern volumetric god-rays (Sea of Stars dawn citadel)
 * - Stylized animation & film media (Studio Trigger sci-fi vista, Norman McLaren 35mm scratch film, Wayang parchment)
 * - Architectural & studio surfaces (Otl Aicher porcelain enamel, university slate chalkboard, Scandinavian glassboard)
 *
 * Zero external image assets required; works identically at 16:9, 9:16, and 1:1; zero-copy WebCodecs compatible.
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

const float PI = 3.14159265359;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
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

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

vec3 agxApprox(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}

vec3 agx(vec3 col) {
  // Convert linear HDR luminance cleanly without lifting deep blacks to gray!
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
  // Preserve deep true obsidian blacks where input luminance is near zero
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
  // 1. LAUNCH — Apple Keynote / Stripe razor-sharp obsidian & iridescent liquid-glass ribbons
  'obsidian-glass': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.36;

  // True deep Apple-keynote obsidian black studio void
  vec3 col = vec3(0.006, 0.007, 0.012);

  // Sculpted upper & lower sweeping iridescent dark-glass folds framing the center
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

  // Subtle horizontal anamorphic optical horizon line
  col += vec3(0.45, 0.68, 1.0) * exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 1.8) * 0.12;

  col = agx(col * 1.2);
  outColor = vec4(finish(col, 0.08, 0.36), 1.0);
}`,

  // 2. LERNWERK — Luminous Apple / Swiss light-mode architectural studio frosted-glass aurora
  'apple-light-aurora': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.32;

  // Warm ceramic pearl studio backdrop
  vec3 col = mix(vec3(0.955, 0.960, 0.975), vec3(0.992, 0.990, 0.986), smoothstep(0.95, 0.0, length(p)));

  // Soft sculptural glass refraction arcs & pastel daylight caustics
  float w1 = sin(p.x * 2.1 + p.y * 1.4 + t) * 0.5 + 0.5;
  float w2 = cos(p.x * 1.6 - p.y * 2.2 - t * 0.8) * 0.5 + 0.5;
  vec3 glowA = vec3(0.84, 0.90, 1.0) * exp(-length(p - vec2(-0.55 + sin(t) * 0.08, 0.32)) * 1.7);
  vec3 glowB = vec3(0.99, 0.91, 0.85) * exp(-length(p - vec2(0.58 + cos(t * 0.8) * 0.08, -0.26)) * 1.6);
  vec3 glowC = vec3(0.88, 0.96, 0.95) * exp(-length(p - vec2(0.12, 0.42)) * 1.9);
  col = mix(col, glowA, 0.28 * w1);
  col = mix(col, glowB, 0.26 * w2);
  col = mix(col, glowC, 0.20);

  // Subtle concentric architectural depth rings around center
  float r = length(p);
  for (int i = 0; i < 4; i++) {
    float rad = 0.28 + float(i) * 0.16 + sin(t + float(i)) * 0.008;
    float ring = exp(-abs(r - rad) * 280.0);
    col = mix(col, vec3(0.76, 0.80, 0.88), ring * 0.24);
  }

  // Ultra-subtle architectural dot grid
  vec2 gp = fract(p * 18.0) - 0.5;
  float dotMask = smoothstep(0.042, 0.015, length(gp));
  col = mix(col, vec3(0.74, 0.77, 0.84), dotMask * 0.18 * smoothstep(0.85, 0.2, r));

  outColor = vec4(finish(col, 0.04, 0.08), 1.0);
}`,

  // 3. BAUHAUS-SHAPES — True 3D Raymarched Dessau Bauhaus architectural relief sculpture on cotton paper
  'bauhaus-3d': `
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdCylinder(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdTriPrism(vec3 p, vec2 h) {
  vec3 q = abs(p);
  return max(q.z - h.y, max(q.x * 0.866025 + p.y * 0.5, -p.y) - h.x * 0.5);
}

vec2 mapBauhaus(vec3 p, float t) {
  // Paper relief plane at z = 0
  vec2 res = vec2(p.z, 0.0);
  float bob1 = sin(t * 0.85) * 0.018;
  float bob2 = cos(t * 0.72) * 0.015;

  // Large ultramarine Bauhaus sphere/disc (upper right)
  float dBlue = sdSphere(p - vec3(0.56, 0.12 + bob1, 0.20), 0.32);
  if (dBlue < res.x) res = vec2(dBlue, 1.0);

  // Cadmium yellow architectural pyramid/prism (center-right)
  vec3 py = p - vec3(0.18, -0.06 + bob2, 0.14);
  float ang = 0.04 * sin(t * 0.6);
  py.xy = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * py.xy;
  float dYellow = sdTriPrism(py, vec2(0.32, 0.14));
  if (dYellow < res.x) res = vec2(dYellow, 2.0);

  // Vermilion red architectural monolith block (lower right)
  float dRed = sdBox(p - vec3(0.62, -0.34, 0.12), vec3(0.19, 0.16, 0.12)) - 0.008;
  if (dRed < res.x) res = vec2(dRed, 3.0);

  // Matte obsidian drafting bar running across horizontal axis
  float dBar = sdBox(p - vec3(0.16, -0.19, 0.035), vec3(1.18, 0.014, 0.025));
  if (dBar < res.x) res = vec2(dBar, 4.0);

  // Small brushed steel vertical accent column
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

  // Orthographic-feel architectural studio camera with subtle parallax shift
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
  // Subtle ambient occlusion
  float ao = clamp(mapBauhaus(hit + n * 0.08, t).x / 0.08, 0.25, 1.0);

  vec3 base = vec3(0.95, 0.93, 0.88);
  if (mat < 0.5) {
    // Warm museum cotton drafting paper with delicate architectural compass arc & grid hairlines
    float grid = smoothstep(0.003, 0.001, abs(fract(p.x * 6.0) - 0.5))
               + smoothstep(0.003, 0.001, abs(fract(p.y * 6.0) - 0.5));
    float arc1 = smoothstep(0.0035, 0.001, abs(length(p - vec2(0.42, 0.04)) - 0.44));
    float arc2 = smoothstep(0.0025, 0.0008, abs(length(p - vec2(0.18, -0.06)) - 0.58));
    base -= vec3(0.05, 0.05, 0.06) * clamp(grid * 0.22 + (arc1 + arc2) * 0.55, 0.0, 0.55);
  } else if (mat < 1.5) {
    base = vec3(0.07, 0.26, 0.62); // Dessau Ultramarine
  } else if (mat < 2.5) {
    base = vec3(0.95, 0.72, 0.06); // Bauhaus Cadmium Yellow
  } else if (mat < 3.5) {
    base = vec3(0.84, 0.16, 0.12); // Bauhaus Vermilion
  } else {
    base = vec3(0.09, 0.095, 0.11); // Brushed Obsidian Steel
  }

  vec3 halfV = normalize(lightDir - rd);
  float spec = pow(max(dot(n, halfV), 0.0), 28.0) * (mat > 0.5 ? 0.18 : 0.02);

  vec3 col = base * (0.42 * ao + 0.68 * diff * (0.35 + 0.65 * sh)) + vec3(1.0, 0.97, 0.92) * spec * sh;
  col *= (1.0 + paperTooth(v_uv) * (mat < 0.5 ? 0.07 : 0.035));
  outColor = vec4(finish(col, 0.08, 0.12), 1.0);
}`,

  // 4. SWISS-MOTION — Josef Müller-Brockmann International Typographic Style architectural poster
  'swiss-kinetic': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Warm museum Swiss poster cream stock
  vec3 cream = vec3(0.952, 0.942, 0.916);
  vec3 red = vec3(0.865, 0.115, 0.095);
  vec3 ink = vec3(0.065, 0.068, 0.075);

  vec3 col = cream;

  // Bold modular Swiss signal-red upper architectural band
  float splitY = 0.54;
  if (uv.y > splitY) {
    col = red;
    // Subtle diagonal architectural light gradient across red field
    col *= (0.94 + 0.12 * smoothstep(0.0, 1.0, uv.x * 0.6 + uv.y * 0.4));
  }

  // Stepped modernist concrete rhythm bars on right edge
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float bx = 0.62 + fi * 0.058;
    float bh = 0.14 + fi * 0.055 + sin(t * 0.8 + fi * 0.7) * 0.015;
    if (uv.x > bx && uv.x < bx + 0.036 && uv.y > splitY && uv.y < splitY + bh) {
      col = mix(col, ink, 0.92);
    }
  }

  // Iconic Müller-Brockmann concentric acoustic/orchestral fan arcs sweeping from lower-right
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
    // Highlight two signature red kinetic spokes
    float redSpoke = smoothstep(0.95, 0.98, cos(ang * 3.0 - 0.8 - t * 0.2));
    col = mix(col, mix(ink, red, redSpoke * 0.92), fan);

    // Architectural Swiss hairline grid
    float gx = smoothstep(0.0018, 0.0005, abs(fract(uv.x * 12.0) - 0.5));
    float gy = smoothstep(0.0018, 0.0005, abs(fract(uv.y * 8.0) - 0.5));
    col = mix(col, ink, (gx + gy) * 0.055);
  }

  // Crisp Swiss black structural horizon rule
  col = mix(col, ink, smoothstep(0.0045, 0.0015, abs(uv.y - splitY)));

  col *= (1.0 + paperTooth(uv) * 0.065);
  outColor = vec4(finish(col, 0.10, 0.10), 1.0);
}`,

  // 5. SPY-TITLES — Saul Bass / Maurice Binder 1960s espionage cinema noir venetian blinds & skyline
  'spy-noir': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  vec3 crimson = vec3(0.76, 0.14, 0.09);
  vec3 noir = vec3(0.045, 0.042, 0.048);
  vec3 amber = vec3(1.0, 0.80, 0.45);

  // Textured 1960s Saul Bass lithograph crimson sky with spotlight pool
  float spot = exp(-length(p - vec2(0.36 + sin(t * 0.35) * 0.08, 0.06)) * 1.45);
  vec3 col = mix(crimson * 0.65, crimson * 1.18 + amber * 0.12, spot);

  // Sweeping diagonal venetian-blind shadow slashes across the wall
  float blindCoord = (p.y * 1.6 - p.x * 0.35) * 14.0 + sin(t * 0.4) * 0.6;
  float blind = smoothstep(-0.15, 0.15, sin(blindCoord));
  col *= mix(0.38, 1.0, blind);

  // Towering 1960s noir European skyline silhouette across the lower third & right
  float bx = floor(uv.x * 26.0);
  float bh = 0.14 + hash12(vec2(bx, 7.3)) * 0.24 + smoothstep(0.45, 0.95, uv.x) * 0.22;
  float bldg = step(uv.y, bh);
  // Tiny warm lit espionage windows in the dark buildings
  vec2 winUv = fract(vec2(uv.x * 104.0, uv.y * 54.0));
  float winHash = hash12(floor(vec2(uv.x * 104.0, uv.y * 54.0)));
  float winLit = bldg * step(0.84, winHash) * step(0.28, winUv.x) * step(winUv.x, 0.72) * step(0.25, winUv.y) * step(winUv.y, 0.75);
  col = mix(col, noir, bldg);
  col += amber * winLit * 0.85;

  // Signature Saul Bass obsidian horizontal cinema title-band across middle
  float band = smoothstep(0.34, 0.345, uv.y) * smoothstep(0.66, 0.655, uv.y);
  col = mix(col, noir, band * 0.92);

  // Mysterious backlit noir spotlight cone on right side
  vec2 lPos = vec2(0.54, 0.34);
  vec2 ld = p - lPos;
  float cone = smoothstep(0.55, 0.0, abs(ld.x + ld.y * 0.18)) * smoothstep(0.05, -0.75, ld.y) * exp(-length(ld) * 1.4);
  col += vec3(1.0, 0.86, 0.62) * cone * 0.22;

  // Animated noir eyes / camera aperture shimmer on right side of band
  for (int e = 0; e < 2; e++) {
    vec2 ec = vec2(0.42 + float(e) * 0.16, 0.0);
    vec2 ed = (p - ec) * vec2(1.0, 2.3);
    float eye = smoothstep(0.058, 0.048, length(ed));
    float glance = sin(t * 0.9) * 0.018;
    float pupil = smoothstep(0.025, 0.018, length(p - (ec + vec2(glance, 0.0))));
    col = mix(col, vec3(0.96, 0.93, 0.86), eye * band);
    col = mix(col, noir, pupil * eye * band);
  }

  col *= (1.0 + paperTooth(uv) * 0.08);
  outColor = vec4(finish(agx(col * 1.1), 0.22, 0.28), 1.0);
}`,

  // 6. SILHOUETTE-RHYTHM — Electric Cowboy Bebop / Apple kinetic concert stage spotlights
  'concert-stage': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Vibrant emerald-mint to electric-turquoise radiant stage gradient
  vec3 topCol = vec3(0.10, 0.82, 0.58);
  vec3 midCol = vec3(0.12, 0.62, 0.88);
  vec3 deepCol = vec3(0.04, 0.14, 0.32);
  vec3 col = mix(deepCol, mix(midCol, topCol, smoothstep(0.28, 0.88, uv.y)), smoothstep(0.0, 0.45, uv.y));

  // Pulsing concentric vinyl-groove soundwave arcs centered behind dancer (right side)
  vec2 beatC = vec2(0.32, -0.02);
  float r = length(p - beatC);
  float pulse = fract(r * 5.5 - t * 0.85);
  float ring = exp(-abs(pulse - 0.5) * 26.0) * smoothstep(1.2, 0.1, r);
  col += vec3(0.55, 1.0, 0.88) * ring * 0.32;

  // Volumetric sweeping concert spotlight beams from upper right & lower right
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 src = vec2(-0.65 + fi * 0.52, 0.65);
    float ang = -1.15 - fi * 0.22 + sin(t * (0.7 + fi * 0.18) + fi * 2.0) * 0.22;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 rel = p - src;
    float along = max(0.0, dot(rel, dir));
    float perp = abs(dot(rel, vec2(-dir.y, dir.x)));
    float beam = exp(-perp * (8.5 / (0.28 + along * 0.65))) * exp(-along * 0.75);
    vec3 bc = (i % 2 == 0) ? vec3(0.45, 1.0, 0.82) : vec3(1.0, 0.90, 0.45);
    col += bc * beam * 0.34;
  }

  // Stylized nocturnal metropolis skyline silhouette along the bottom
  float bx = floor(uv.x * 38.0);
  float bh = 0.09 + hash12(vec2(bx, 3.1)) * 0.15;
  float city = step(uv.y, bh);
  col = mix(col, vec3(0.05, 0.12, 0.24), city * 0.88);
  // Crisp cyan horizon rim glow
  col += vec3(0.38, 0.95, 1.0) * exp(-abs(uv.y - bh) * 75.0) * 0.25;

  // Floating backlit concert stage haze motes
  vec2 mq = p * 8.0 - vec2(t * 0.25, t * 0.18);
  vec2 id = floor(mq), f = fract(mq) - 0.5;
  vec2 rnd = hash22(id);
  if (rnd.x > 0.65) {
    float d = length(f - (rnd - 0.5) * 0.5);
    col += vec3(0.85, 1.0, 0.94) * exp(-d * d * 180.0) * 0.45;
  }

  outColor = vec4(finish(agx(col * 1.15), 0.10, 0.18), 1.0);
}`,

  // 7. SCIFI-TOON — Studio Trigger / Spider-Verse retro-futurist orbital spaceport & twin-sun vista
  'scifi-vista': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Deep cosmic indigo-violet space with vibrant painted magenta & cyan nebulae
  vec3 col = mix(vec3(0.07, 0.04, 0.20), vec3(0.18, 0.08, 0.36), smoothstep(0.0, 0.85, uv.y));
  float n1 = fbm(p * 2.6 + vec2(t * 0.05, -t * 0.03));
  float n2 = fbm(p * 4.2 - vec2(t * 0.04, t * 0.02));
  col += vec3(0.95, 0.24, 0.58) * smoothstep(0.45, 0.85, n1) * 0.42;
  col += vec3(0.15, 0.88, 0.98) * smoothstep(0.50, 0.88, n2) * 0.38;

  // Crisp twinkling starfield
  vec2 sq = p * 26.0;
  vec2 sid = floor(sq), sf = fract(sq) - 0.5;
  vec2 sr = hash22(sid);
  if (sr.x > 0.72) {
    float tw = 0.5 + 0.5 * sin(t * (2.5 + sr.y * 4.0) + sr.x * 20.0);
    col += vec3(0.92, 0.96, 1.0) * exp(-dot(sf - (sr - 0.5) * 0.5, sf - (sr - 0.5) * 0.5) * 260.0) * tw;
  }

  // Colossal ringed gas giant rising on upper-right horizon
  vec2 pc = vec2(0.42, 0.10);
  vec2 dp = p - pc;
  float pr = length(dp);
  if (pr < 0.28) {
    float band = sin((dp.y * 28.0 + fbm(dp * 9.0) * 2.8));
    vec3 pCol = mix(vec3(0.98, 0.45, 0.26), vec3(1.0, 0.82, 0.38), band * 0.5 + 0.5);
    // Stylized cel-shaded terminator + cyan atmospheric rim light
    float lit = smoothstep(-0.08, 0.14, dot(normalize(vec3(dp, sqrt(max(0.0, 0.28 * 0.28 - pr * pr)))), normalize(vec3(-0.6, 0.5, 0.6))));
    pCol *= mix(0.28, 1.08, lit);
    float rim = smoothstep(0.20, 0.28, pr);
    pCol += vec3(0.35, 0.92, 1.0) * rim * 0.75;
    col = mix(col, pCol, smoothstep(0.282, 0.275, pr));
  }
  // Glowing orbital ring tilted across the gas giant
  vec2 rp = mat2(0.94, 0.34, -0.34, 0.94) * dp;
  float rDist = length(vec2(rp.x, rp.y * 3.8));
  float ringMask = smoothstep(0.34, 0.36, rDist) * smoothstep(0.52, 0.49, rDist);
  if (rp.y < 0.0 || pr > 0.28) {
    col = mix(col, vec3(0.48, 0.95, 1.0), ringMask * 0.72);
  }

  // Streaking luminous starships crossing the twilight sky
  for (int s = 0; s < 3; s++) {
    float fs = float(s);
    float sx = mod(-0.9 + t * (0.28 + fs * 0.09) + fs * 0.75, 2.2) - 1.1;
    float sy = 0.24 - fs * 0.12 + sx * 0.08;
    vec2 sd = p - vec2(sx, sy);
    float trail = smoothstep(0.0, -0.28, sd.x) * exp(-abs(sd.y) * 140.0) * smoothstep(-0.30, -0.02, sd.x);
    float head = exp(-length(sd) * 65.0);
    col += mix(vec3(0.35, 0.95, 1.0), vec3(1.0, 0.42, 0.85), mod(fs, 2.0)) * (trail * 0.85 + head * 1.6);
  }

  // Jagged alien crystal moonscape silhouette & glowing neon crystal spires on lower-right
  float ridge = 0.16 + 0.08 * sin(uv.x * 7.0 + 1.2) + 0.05 * fbm(vec2(uv.x * 12.0, 2.0)) + smoothstep(0.45, 0.95, uv.x) * 0.14;
  float ground = step(uv.y, ridge);
  col = mix(col, vec3(0.11, 0.06, 0.26), ground);
  // Glowing neon rim along alien ridge
  col += vec3(0.98, 0.38, 0.78) * exp(-abs(uv.y - ridge) * 90.0) * 0.65;

  // Stylized Spider-Verse halftone dots in shadows
  vec2 ht = fract(v_uv * u_res * 0.08) - 0.5;
  float dots = smoothstep(0.24, 0.18, length(ht));
  col *= (1.0 - dots * 0.07 * (1.0 - smoothstep(0.2, 0.7, uv.y)));

  outColor = vec4(finish(agx(col * 1.12), 0.10, 0.22), 1.0);
}`,

  // 8. PIXEL-RPG — Sea of Stars / Octopath Traveler HD-2D golden-dawn pixel citadel + volumetric god-rays
  'hd2d-citadel': `
void main() {
  // Quantize scene to crisp 384x216 16-bit pixel art grid, then layer HD-2D volumetric lighting!
  vec2 pxRes = vec2(384.0, 216.0);
  vec2 puv = (floor(v_uv * pxRes) + 0.5) / pxRes;
  float t = u_time;

  // Luminous sunrise pixel sky (deep indigo -> rose-coral -> golden apricot)
  vec3 skyTop = vec3(0.18, 0.19, 0.46);
  vec3 skyMid = vec3(0.76, 0.36, 0.44);
  vec3 skyLow = vec3(1.00, 0.78, 0.46);
  vec3 col = mix(skyLow, mix(skyMid, skyTop, smoothstep(0.56, 0.98, puv.y)), smoothstep(0.36, 0.70, puv.y));

  // Radiant rising pixel sun at (0.68, 0.52)
  vec2 sunP = vec2(0.68, 0.54);
  float sDist = length((puv - sunP) * vec2(16.0 / 9.0, 1.0));
  col += vec3(1.0, 0.90, 0.55) * smoothstep(0.32, 0.04, sDist) * 0.55;
  col = mix(col, vec3(1.0, 0.96, 0.80), step(sDist, 0.065));

  // Fluffy backlit dawn pixel clouds drifting slowly
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float cx = fract(0.16 + fi * 0.27 + t * (0.008 + fi * 0.002));
    float cy = 0.76 + sin(fi * 2.4) * 0.09;
    vec2 cd = (puv - vec2(cx, cy)) * vec2(4.2, 13.5);
    float puff = length(cd) - 0.42 - 0.12 * sin(cd.x * 5.0 + fi);
    if (puff < 0.0) {
      vec3 cCol = mix(vec3(0.92, 0.56, 0.58), vec3(1.0, 0.92, 0.78), smoothstep(-0.35, 0.15, cd.y));
      col = cCol;
    }
  }

  // Far lavender-indigo snow-capped pixel mountain range
  float mFar = 0.44 + 0.16 * abs(sin(puv.x * 8.2 + 0.8)) + 0.07 * sin(puv.x * 19.0);
  if (puv.y < mFar) {
    float snow = step(mFar - 0.045, puv.y);
    float shade = step(0.0, cos(puv.x * 8.2 + 0.8));
    vec3 mCol = mix(vec3(0.28, 0.24, 0.48), vec3(0.46, 0.36, 0.58), shade);
    col = mix(mCol, vec3(0.98, 0.86, 0.80), snow * (0.65 + 0.35 * shade));
  }

  // Mid emerald-teal mountain hills & shimmering lake at y = 0.22..0.38
  float lakeTop = 0.38;
  float lakeBot = 0.21;
  if (puv.y < lakeTop) {
    // Mirror shimmering water with animated pixel glints
    float ripple = sin(puv.y * 160.0 - t * 3.5 + puv.x * 24.0);
    vec3 water = mix(vec3(0.14, 0.26, 0.48), vec3(0.26, 0.48, 0.64), smoothstep(lakeBot, lakeTop, puv.y));
    float sunCol = exp(-abs(puv.x - sunP.x) * 14.0) * smoothstep(0.2, 0.9, ripple);
    col = water + vec3(1.0, 0.85, 0.52) * sunCol * 0.75;
  }

  // Grand sunlit fairytale white-stone citadel with red-tiled spires perched on island (x = 0.18..0.42)
  float island = 0.38 + 0.04 * sin((puv.x - 0.14) * 10.0) * step(0.14, puv.x) * step(puv.x, 0.46);
  if (puv.x > 0.14 && puv.x < 0.46 && puv.y < island && puv.y > 0.33) {
    col = vec3(0.22, 0.46, 0.32);
  }
  // Castle keep + 3 crimson-spired towers
  for (int tw = 0; tw < 3; tw++) {
    float tx = 0.22 + float(tw) * 0.075;
    float twW = (tw == 1) ? 0.026 : 0.018;
    float twH = (tw == 1) ? 0.15 : 0.105;
    float baseY = 0.38;
    // Stone tower shaft
    if (abs(puv.x - tx) < twW && puv.y >= baseY && puv.y < baseY + twH) {
      float sideLit = step(tx - twW * 0.2, puv.x);
      col = mix(vec3(0.62, 0.58, 0.68), vec3(0.95, 0.90, 0.84), sideLit);
      // Glowing warm arched windows
      if (abs(puv.x - tx) < 0.005 && fract((puv.y - baseY) * 28.0) > 0.55) {
        col = vec3(1.0, 0.86, 0.42);
      }
    }
    // Pointed crimson roof spire
    float roofY = puv.y - (baseY + twH);
    if (roofY >= 0.0 && roofY < 0.065 && abs(puv.x - tx) < twW * 1.35 * (1.0 - roofY / 0.065)) {
      col = mix(vec3(0.65, 0.16, 0.22), vec3(0.92, 0.28, 0.26), step(tx, puv.x));
    }
  }
  // Connecting castle battlement wall
  if (puv.x > 0.21 && puv.x < 0.38 && puv.y >= 0.38 && puv.y < 0.445) {
    col = vec3(0.84, 0.80, 0.78);
  }

  // Lush animated foreground grassy cliff & swaying emerald pixel foliage
  float cliff = 0.21 + 0.04 * sin(puv.x * 9.0) + smoothstep(0.62, 0.92, puv.x) * 0.10;
  if (puv.y < cliff) {
    float topGrass = step(cliff - 0.032, puv.y);
    float blade = sin(puv.x * 140.0 + sin(t * 2.2 + puv.x * 18.0));
    vec3 dirt = vec3(0.18, 0.14, 0.22);
    vec3 grass = mix(vec3(0.14, 0.44, 0.28), vec3(0.36, 0.74, 0.38), step(0.1, blade));
    col = mix(dirt, grass, topGrass);
  }

  // Modern HD-2D continuous-resolution volumetric sunrise god-rays & floating fireflies!
  vec2 delta = (v_uv - sunP) * vec2(16.0 / 9.0, 1.0);
  float ang = atan(delta.y, delta.x);
  float rays = (0.55 + 0.45 * sin(ang * 11.0 + t * 0.3)) * exp(-length(delta) * 1.35);
  col += vec3(1.0, 0.84, 0.50) * rays * 0.24;

  // Glowing HD-2D dawn fireflies drifting across foreground
  vec2 fq = vec2(v_uv.x * 16.0 / 9.0, v_uv.y) * 6.5 - vec2(t * 0.08, t * 0.12);
  vec2 fid = floor(fq), ff = fract(fq) - 0.5;
  vec2 fr = hash22(fid);
  if (fr.x > 0.58) {
    float fd = length(ff - (fr - 0.5) * 0.5);
    float pulse = pow(0.5 + 0.5 * sin(t * 2.8 + fr.y * 25.0), 2.0);
    col += vec3(1.0, 0.92, 0.58) * exp(-fd * fd * 120.0) * pulse * 0.75;
  }

  outColor = vec4(finish(agx(col * 1.08), 0.06, 0.20), 1.0);
}`,

  // 9. POP-ART — Roy Lichtenstein / Warhol gallery screenprint with rotated Ben-Day halftones
  'lichtenstein-pop': `
float benDay(vec2 px, float angle, float pitch, float radius) {
  float c = cos(angle), s = sin(angle);
  vec2 r = mat2(c, -s, s, c) * px;
  vec2 f = fract(r / pitch) - 0.5;
  return smoothstep(radius + 0.05, radius - 0.05, length(f));
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  vec3 cobalt = vec3(0.08, 0.36, 0.86);
  vec3 cyan = vec3(0.24, 0.74, 0.98);
  vec3 yellow = vec3(1.0, 0.86, 0.08);
  vec3 crimson = vec3(0.92, 0.16, 0.14);
  vec3 ink = vec3(0.05, 0.05, 0.06);
  vec3 paper = vec3(0.98, 0.96, 0.91);

  // Cobalt sky with bold rotated Ben-Day cyan halftone dots
  float dSky = benDay(gl_FragCoord.xy, 0.52, 11.0, 0.32);
  vec3 col = mix(cobalt, cyan, dSky * 0.65);

  // Rotating dramatic comic radial action rays
  float ang = atan(p.y, p.x);
  float rays = smoothstep(0.15, 0.22, sin(ang * 14.0 + t * 0.35));
  col = mix(col, paper, rays * 0.14);

  // Bold mid-century Manhattan skyscraper skyline silhouette across lower quarter
  float bx = floor(uv.x * 20.0);
  float bh = 0.12 + hash12(vec2(bx, 11.4)) * 0.18;
  float bldg = step(uv.y, bh);
  col = mix(col, ink, bldg);
  vec2 wuv = fract(vec2(uv.x * 80.0, uv.y * 40.0));
  float wLit = bldg * step(0.65, hash12(floor(vec2(uv.x * 80.0, uv.y * 40.0))))
             * step(0.22, wuv.x) * step(wuv.x, 0.78) * step(0.24, wuv.y) * step(wuv.y, 0.76);
  col = mix(col, yellow, wLit);

  // Iconic jagged Lichtenstein double starburst centered in frame
  float r = length(p * vec2(0.84, 1.12));
  float spike = 0.56 + 0.16 * abs(sin(ang * 7.5 - t * 0.18));
  float outerBurst = smoothstep(spike + 0.008, spike - 0.008, r);
  float outerOutline = smoothstep(spike + 0.022, spike + 0.008, r);
  float innerSpike = 0.43 + 0.13 * abs(sin(ang * 7.5 - t * 0.18 + 0.22));
  float innerBurst = smoothstep(innerSpike + 0.008, innerSpike - 0.008, r);
  float innerOutline = smoothstep(innerSpike + 0.020, innerSpike + 0.008, r);

  col = mix(col, ink, outerOutline);
  col = mix(col, yellow, outerBurst);
  col = mix(col, ink, innerOutline);
  float dRed = benDay(gl_FragCoord.xy, -0.35, 9.0, 0.28);
  col = mix(col, mix(crimson, yellow * 0.95 + crimson * 0.35, dRed * 0.32), innerBurst);

  col *= (1.0 + paperTooth(uv) * 0.055);
  outColor = vec4(finish(col, 0.08, 0.10), 1.0);
}`,

  // 10. RISOGRAPH — Authentic Tokyo 3-ink fluorescent pink, teal & sunflower Risograph overprint
  'riso-terrace': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Warm uncoated cream cotton Risograph paper
  vec3 paper = vec3(0.968, 0.954, 0.916);
  // 3 authentic Risograph soy inks (subtractive multiply blending!)
  vec3 inkYellow = vec3(1.0, 0.84, 0.16);
  vec3 inkPink   = vec3(1.0, 0.26, 0.56);
  vec3 inkTeal   = vec3(0.05, 0.56, 0.62);

  // Subtle authentic print plate micro-misregistration offsets
  vec2 uvY = uv + vec2(0.0022, -0.0018);
  vec2 uvP = uv + vec2(-0.0024, 0.0016);
  vec2 uvT = uv + vec2(0.0012, 0.0020);

  // Stochastic Risograph soy-ink grain
  float gY = 0.82 + 0.32 * vnoise(gl_FragCoord.xy * 0.42);
  float gP = 0.82 + 0.32 * vnoise(gl_FragCoord.xy * 0.44 + 41.0);
  float gT = 0.82 + 0.32 * vnoise(gl_FragCoord.xy * 0.40 + 83.0);

  // Right-side art print composition (x > 0.44) leaving clean tactile cream paper on left for title
  float artMaskY = smoothstep(0.425, 0.432, uvY.x) * smoothstep(0.965, 0.958, uvY.x) * smoothstep(0.06, 0.067, uvY.y) * smoothstep(0.94, 0.933, uvY.y);
  float artMaskP = smoothstep(0.425, 0.432, uvP.x) * smoothstep(0.965, 0.958, uvP.x) * smoothstep(0.06, 0.067, uvP.y) * smoothstep(0.94, 0.933, uvP.y);
  float artMaskT = smoothstep(0.425, 0.432, uvT.x) * smoothstep(0.965, 0.958, uvT.x) * smoothstep(0.06, 0.067, uvT.y) * smoothstep(0.94, 0.933, uvT.y);

  // Yellow plate: luminous sunlit sky & sunlit foreground terrace hill
  float hill1Y = 0.36 + 0.08 * sin(uvY.x * 7.2 + 0.6);
  float yellowCov = artMaskY * mix(0.85, 0.38, smoothstep(0.35, 0.92, uvY.y));
  yellowCov = max(yellowCov, artMaskY * step(uvY.y, hill1Y) * 0.82);

  // Fluorescent pink plate: oversized glowing setting sun & warm terraced rooftops
  vec2 sunC = vec2(0.75, 0.62 + sin(t * 0.3) * 0.015);
  float sunMask = smoothstep(0.165, 0.160, length((uvP - sunC) * vec2(16.0 / 9.0, 1.0)));
  float pinkCov = artMaskP * sunMask * 0.92;
  // Distant sunset blush band
  pinkCov = max(pinkCov, artMaskP * exp(-abs(uvP.y - 0.46) * 9.0) * 0.32);

  // Teal plate: layered Mediterranean hills, slender cypress trees & coastal cove
  float hill2T = 0.44 + 0.07 * sin(uvT.x * 9.0 - 1.4);
  float hill1T = 0.34 + 0.07 * sin(uvT.x * 7.2 + 0.6);
  float tealCov = artMaskT * step(uvT.y, hill2T) * 0.48;
  tealCov = max(tealCov, artMaskT * step(uvT.y, hill1T) * 0.88);
  // Stylized cypress tree silhouettes rising along ridge
  for (int c = 0; c < 4; c++) {
    float cx = 0.50 + float(c) * 0.115;
    float cy = 0.36 + 0.06 * sin(cx * 7.2 + 0.6);
    vec2 cd = (uvT - vec2(cx, cy + 0.075)) * vec2(34.0, 8.2);
    tealCov = max(tealCov, artMaskT * smoothstep(0.55, 0.48, length(cd)) * 0.95);
  }

  // Subtractive ink-over-paper multiply mixing (creates authentic emerald & deep plum overprints!)
  vec3 col = paper;
  col *= mix(vec3(1.0), inkYellow, clamp(yellowCov * gY, 0.0, 0.92));
  col *= mix(vec3(1.0), inkPink, clamp(pinkCov * gP, 0.0, 0.92));
  col *= mix(vec3(1.0), inkTeal, clamp(tealCov * gT, 0.0, 0.92));

  // Signature Risograph ink color registration swatches along lower-left margin
  if (uv.y > 0.06 && uv.y < 0.08 && uv.x > 0.06 && uv.x < 0.22) {
    float idx = floor((uv.x - 0.06) / 0.04);
    vec3 sw = (idx < 0.5) ? inkPink : (idx < 1.5 ? inkTeal : (idx < 2.5 ? inkYellow : vec3(0.12, 0.16, 0.48)));
    col = sw;
  }

  col *= (1.0 + paperTooth(uv) * 0.08);
  outColor = vec4(finish(col, 0.12, 0.08), 1.0);
}`,

  // 11. SILKSCREEN-POSTER — WPA National Park 6-color hand-pulled silkscreen Alpine glacier poster
  'wpa-glacier': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // 6 authentic WPA hand-pulled silkscreen ink layers
  vec3 skyPale   = vec3(0.84, 0.91, 0.92);
  vec3 sunGold   = vec3(0.96, 0.78, 0.42);
  vec3 sunCream  = vec3(0.99, 0.94, 0.80);
  vec3 mtnLight  = vec3(0.94, 0.92, 0.86);
  vec3 mtnShadow = vec3(0.32, 0.48, 0.58);
  vec3 lakeTeal  = vec3(0.16, 0.40, 0.48);
  vec3 pineDark  = vec3(0.08, 0.22, 0.20);
  vec3 shoreWarm = vec3(0.84, 0.64, 0.42);

  // Geometric sunburst rays radiating from upper-right alpine sun
  vec2 sunC = vec2(0.74, 0.74);
  vec2 sd = (uv - sunC) * vec2(16.0 / 9.0, 1.0);
  float ang = atan(sd.y, sd.x);
  float ray = step(0.0, sin(ang * 14.0 + t * 0.12));
  vec3 col = mix(skyPale, sunGold, ray * 0.45);
  col = mix(col, sunCream, smoothstep(0.11, 0.105, length(sd)));

  // Dramatic angular snow-capped Alpine glacier massif
  float p1 = 0.42 + 0.24 * max(0.0, 1.0 - abs(uv.x - 0.34) * 3.8);
  float p2 = 0.42 + 0.31 * max(0.0, 1.0 - abs(uv.x - 0.58) * 3.2);
  float p3 = 0.42 + 0.22 * max(0.0, 1.0 - abs(uv.x - 0.84) * 3.6);
  float ridge = max(max(p1, p2), p3);
  if (uv.y < ridge) {
    // Faceted sunlit vs shadowed mountain planes
    float facet = step(0.0, sin(uv.x * 26.0 + uv.y * 8.0));
    col = mix(mtnShadow, mtnLight, facet * smoothstep(0.38, 0.60, uv.y) + 0.15);
  }

  // Deep slate-teal glacier fjord lake with geometric crisp water reflection bars
  float lakeY = 0.41;
  if (uv.y < lakeY) {
    float wave = step(0.72, sin(uv.y * 120.0 - t * 1.8 + sin(uv.x * 16.0)));
    col = mix(lakeTeal, skyPale, wave * 0.32 * smoothstep(0.18, lakeY, uv.y));
    // Sunlit warm gravel far shoreline
    if (uv.y > lakeY - 0.025 && uv.x > 0.35 && uv.x < 0.78) col = shoreWarm;
  }

  // Foreground dark evergreen pine forest framing left & bottom
  float forest = 0.16 + 0.08 * pow(max(0.0, 1.0 - uv.x * 2.4), 1.5);
  for (int i = 0; i < 6; i++) {
    float px = 0.04 + float(i) * 0.055;
    float ph = 0.22 + hash12(vec2(float(i), 2.1)) * 0.18;
    float py = uv.y - 0.12;
    if (py >= 0.0 && py < ph && abs(uv.x - px) < 0.032 * (1.0 - py / ph)) {
      col = pineDark;
    }
  }
  if (uv.y < forest) col = pineDark;

  // Heavy archival silkscreen tooth
  col *= (1.0 + paperTooth(uv) * 0.075);
  outColor = vec4(finish(col, 0.12, 0.12), 1.0);
}`,

  // 12. SCRATCH-FILM — Norman McLaren / Len Lye hand-scratched 35mm glowing celluloid cinema
  'mclaren-celluloid': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Deep warm espresso-black 35mm celluloid emulsion with subtle projector lamp flicker
  float flk = 1.0 + 0.04 * (sin(t * 37.0) * 0.6 + cos(t * 73.0) * 0.4);
  vec3 col = vec3(0.042, 0.026, 0.018) * flk;

  // Radiant hand-scratched golden-amber moon orb (upper right)
  vec2 mc = vec2(0.46, 0.24);
  float md = length(p - mc);
  float moon = smoothstep(0.115, 0.105, md);
  float moonHalo = exp(-md * 5.2);
  col += vec3(1.0, 0.64, 0.22) * moonHalo * 0.65;
  col = mix(col, vec3(1.0, 0.88, 0.55) * (0.85 + 0.15 * fbm(p * 32.0)), moon);

  // Kinetic dancing hand-scratched luminous filament curves (etched right into the emulsion!)
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float yLine = -0.18 + fi * 0.11 + sin(p.x * (3.2 + fi * 0.8) + t * (1.4 + fi * 0.35) + fi * 2.0) * 0.14;
    float d = abs(p.y - yLine);
    float scratch = exp(-d * 190.0) * (0.45 + 0.55 * vnoise(vec2(p.x * 24.0 + t * 2.0, fi * 9.0)));
    float glow = exp(-d * 24.0);
    col += vec3(1.0, 0.78, 0.38) * scratch * 0.9 + vec3(0.95, 0.42, 0.14) * glow * 0.20;
  }

  // Hand-scratched tall meadow grass blades shimmering along the bottom edge
  float gx = floor(uv.x * 160.0);
  float gh = 0.08 + hash12(vec2(gx, 4.2)) * 0.12 + 0.015 * sin(t * 3.0 + gx);
  float bladeX = abs(fract(uv.x * 160.0) - 0.5);
  float blade = step(uv.y, gh) * smoothstep(0.18, 0.04, bladeX);
  col += vec3(0.96, 0.76, 0.42) * blade * 0.55;

  // Authentic 35mm film sprocket holes running vertically down both outer rails
  if (uv.x < 0.045 || uv.x > 0.955) {
    col = vec3(0.02, 0.015, 0.012);
    float sy = fract(uv.y * 8.0 + t * 1.6);
    float sx = (uv.x < 0.5) ? (uv.x / 0.045) : ((1.0 - uv.x) / 0.045);
    if (sx > 0.22 && sx < 0.78 && sy > 0.22 && sy < 0.72) {
      col = vec3(0.32, 0.24, 0.16);
    }
  }

  outColor = vec4(finish(agx(col * 1.15), 0.28, 0.32), 1.0);
}`,

  // 13. SHADOW-PUPPET — Indonesian Wayang / Lotte Reiniger backlit glowing parchment theater
  'wayang-screen': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Warm oil-lamp backlit translucent animal parchment screen
  vec2 lamp = vec2(0.08, 0.04);
  float lDist = length(p - lamp);
  float flicker = 0.96 + 0.04 * sin(t * 6.5) * cos(t * 11.3);
  float pTex = fbm(uv * 10.0) * 0.14 + paperTooth(uv) * 0.08;
  vec3 col = mix(vec3(0.46, 0.22, 0.06), vec3(0.99, 0.88, 0.62), exp(-lDist * 1.15)) * flicker;
  col *= (0.94 + pTex);

  // Subtle volumetric warm oil-lamp rays
  float ang = atan(p.y - lamp.y, p.x - lamp.x);
  col += vec3(1.0, 0.80, 0.38) * (0.5 + 0.5 * sin(ang * 10.0 + t * 0.2)) * exp(-lDist * 1.6) * 0.16;

  // Intricate filigree shadow-carved Wayang gunungan mountain & banyan tree silhouettes
  vec3 shadowCol = vec3(0.10, 0.05, 0.02);
  // Stylized scalloped Wayang mountain ridge along bottom
  float mtn = 0.14 + 0.14 * pow(max(0.0, 1.0 - abs(uv.x - 0.44) * 2.8), 1.4)
            + 0.10 * pow(max(0.0, 1.0 - abs(uv.x - 0.22) * 3.5), 1.5);
  if (uv.y < mtn) {
    // Delicate carved filigree light perforations inside the leather shadow!
    float fil = smoothstep(0.24, 0.18, length(fract(uv * vec2(32.0, 18.0)) - 0.5));
    col = mix(shadowCol, vec3(0.88, 0.58, 0.18), fil * 0.35 * step(0.08, uv.y));
  }
  // Ornate sprawling banyan tree framing the far right edge
  float trunk = smoothstep(0.042, 0.036, abs(uv.x - 0.86 - 0.02 * sin(uv.y * 10.0))) * step(uv.y, 0.68);
  float canopy = smoothstep(0.28, 0.26, length((p - vec2(0.62, 0.24)) * vec2(0.85, 1.15)) - 0.04 * sin(ang * 14.0));
  float treeMask = max(trunk, canopy);
  col = mix(col, shadowCol, treeMask * 0.94);

  // Ornate horizontal wooden theater stage runner along bottom
  if (uv.y < 0.065) col = vec3(0.16, 0.07, 0.03);

  // Floating warm oil-lamp embers
  vec2 eq = p * 7.0 - vec2(t * 0.05, t * 0.22);
  vec2 eid = floor(eq), ef = fract(eq) - 0.5;
  vec2 er = hash22(eid);
  if (er.x > 0.62) {
    float ed = length(ef - (er - 0.5) * 0.5);
    col += vec3(1.0, 0.72, 0.24) * exp(-ed * ed * 140.0) * 0.72;
  }

  outColor = vec4(finish(agx(col * 1.08), 0.14, 0.28), 1.0);
}`,

  // 14. RUBBER-HOSE — 1930s Fleischer / Cuphead Art Deco vaudeville proscenium theater stage
  'fleischer-stage': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  float flk = 0.97 + 0.03 * sin(t * 29.0);
  // Warm aged sepia-cream 1930s painted animation board backdrop
  vec3 col = mix(vec3(0.46, 0.39, 0.30), vec3(0.90, 0.84, 0.72), exp(-length(p * vec2(0.8, 1.1)) * 1.15)) * flk;

  // Dual volumetric brass footlight spotlight cones crossing upward through dusty air
  for (int i = 0; i < 2; i++) {
    float side = (i == 0) ? -1.0 : 1.0;
    vec2 src = vec2(side * 0.58, -0.58);
    vec2 dir = normalize(vec2(-side * 0.45 + sin(t * 0.4 + side) * 0.08, 1.0));
    vec2 rel = p - src;
    float along = max(0.0, dot(rel, dir));
    float perp = abs(dot(rel, vec2(-dir.y, dir.x)));
    float cone = exp(-perp * (6.2 / (0.25 + along * 0.85))) * exp(-along * 0.75);
    col += vec3(1.0, 0.92, 0.72) * cone * 0.28;
  }

  // Draped sepia velvet side theater curtains framing left & right edges
  float foldL = 0.13 + 0.025 * sin(uv.y * 22.0 + t * 0.5) + 0.06 * smoothstep(0.3, 1.0, uv.y);
  float foldR = 0.87 - 0.025 * sin(uv.y * 22.0 - t * 0.5) - 0.06 * smoothstep(0.3, 1.0, uv.y);
  if (uv.x < foldL || uv.x > foldR) {
    float pleat = 0.5 + 0.5 * sin(uv.x * 130.0);
    col = mix(vec3(0.14, 0.10, 0.07), vec3(0.28, 0.21, 0.15), pleat) * flk;
  }

  // Ornate Art Deco proscenium arch valance across top
  float arch = 0.90 + 0.06 * abs(p.x);
  if (uv.y > arch) col = vec3(0.18, 0.13, 0.09);

  // Hardwood theater stage floorboards at bottom
  if (uv.y < 0.11) {
    float plank = 0.85 + 0.15 * sin(uv.y * 180.0);
    col = vec3(0.26, 0.19, 0.13) * plank;
  }

  col *= (1.0 + paperTooth(uv) * 0.09);
  outColor = vec4(finish(agx(col * 1.04), 0.24, 0.34), 1.0);
}`,

  // 15. PICTOGRAM — Otl Aicher Munich 1972 Olympic cobalt porcelain-enamel architectural wall
  'munich-enamel': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Otl Aicher architectural Munich 1972 porcelain cobalt enamel
  vec3 cobalt = vec3(0.06, 0.28, 0.56);
  vec3 cobaltHi = vec3(0.11, 0.38, 0.68);
  vec3 col = mix(cobalt * 0.82, cobaltHi, smoothstep(0.0, 1.0, uv.x * 0.55 + uv.y * 0.45));

  // Crisp modular 3D-lit beveled architectural porcelain enamel wall panels
  vec2 tile = fract(uv * vec2(12.0, 6.75));
  float bevelHi = smoothstep(0.04, 0.01, tile.x) + smoothstep(0.96, 0.99, tile.y);
  float bevelLo = smoothstep(0.96, 0.99, tile.x) + smoothstep(0.04, 0.01, tile.y);
  col += vec3(0.12, 0.20, 0.32) * bevelHi * 0.26;
  col -= vec3(0.04, 0.08, 0.14) * bevelLo * 0.34;

  // Raking diagonal sunlit architectural light shaft across the enamel station wall
  float sunBand = exp(-pow((uv.x * 0.72 + uv.y * 0.55 - 0.72 - sin(t * 0.25) * 0.05) * 3.8, 2.0));
  col += vec3(0.45, 0.68, 0.92) * sunBand * 0.18;

  // Subtle architectural grid dots
  vec2 dp = fract(uv * vec2(48.0, 27.0)) - 0.5;
  col += vec3(0.32, 0.58, 0.86) * smoothstep(0.08, 0.03, length(dp)) * 0.12;

  outColor = vec4(finish(col, 0.05, 0.18), 1.0);
}`,

  // 16. CHALKBOARD — Authentic university lecture slate chalkboard with classroom window sunbeam & dust
  'slate-lecture': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Authentic deep emerald-charcoal mineral slate with organic erased-chalk clouds
  float smudge = fbm(uv * vec2(5.5, 3.8)) * 0.65 + fbm(uv * vec2(14.0, 9.0)) * 0.35;
  vec3 slate = mix(vec3(0.075, 0.115, 0.102), vec3(0.145, 0.195, 0.175), smudge);
  // Subtle horizontal eraser wipe streaks
  float wipe = vnoise(vec2(uv.x * 3.5, uv.y * 42.0));
  slate += vec3(0.035, 0.042, 0.038) * smoothstep(0.55, 0.95, wipe) * 0.55;

  // Warm diagonal classroom window sunlight shaft cutting across upper right
  float beam = exp(-pow((uv.x * 0.65 + uv.y * 0.55 - 0.88 - sin(t * 0.22) * 0.03) * 3.2, 2.0));
  vec3 col = slate + vec3(0.28, 0.26, 0.20) * beam * 0.22;

  // Fine mineral slate micro-tooth
  col *= (1.0 + paperTooth(uv) * 0.08);

  // Floating sunlit chalk dust motes drifting lazily in the window beam
  vec2 dq = p * 7.2 - vec2(t * 0.06, -t * 0.05);
  vec2 did = floor(dq), df = fract(dq) - 0.5;
  vec2 dr = hash22(did);
  if (dr.x > 0.55) {
    float dd = length(df - (dr - 0.5) * 0.5);
    col += vec3(0.96, 0.95, 0.88) * exp(-dd * dd * 170.0) * (0.20 + 0.45 * beam);
  }

  // Warm oak wooden chalk tray along bottom edge
  if (uv.y < 0.035) {
    float wood = 0.82 + 0.18 * vnoise(vec2(uv.x * 45.0, uv.y * 8.0));
    col = vec3(0.32, 0.21, 0.12) * wood;
  }

  outColor = vec4(finish(col, 0.12, 0.24), 1.0);
}`,

  // 17. WHITEBOARD — Sun-drenched Scandinavian design studio glass/enamel whiteboard
  'studio-glassboard': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Crisp bright architectural studio porcelain-glass whiteboard
  vec3 col = mix(vec3(0.925, 0.940, 0.955), vec3(0.985, 0.988, 0.992), smoothstep(0.0, 0.85, uv.y));

  // Soft diagonal Scandinavian studio window sheen reflection
  float sheen = exp(-pow((uv.x * 0.78 - uv.y * 0.45 - 0.24 + sin(t * 0.2) * 0.03) * 4.5, 2.0));
  col += vec3(0.04, 0.045, 0.05) * sheen;

  // Subtle architectural alignment dot grid
  vec2 gp = fract(uv * vec2(40.0, 22.5)) - 0.5;
  col = mix(col, vec3(0.76, 0.80, 0.86), smoothstep(0.06, 0.02, length(gp)) * 0.35);

  // Sleek anodized aluminum marker rail at bottom
  if (uv.y < 0.022) {
    col = mix(vec3(0.62, 0.66, 0.70), vec3(0.84, 0.87, 0.90), uv.y / 0.022);
  }

  outColor = vec4(finish(col, 0.03, 0.07), 1.0);
}`,

  // 18. TEXT-FLASH-CUTS — A24 / Virgil Abloh brutalist monochrome architectural chiaroscuro
  'a24-chiaroscuro': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Dramatic dark gallery concrete & bright stark editorial light slash
  float concrete = fbm(uv * 11.0) * 0.08 + paperTooth(uv) * 0.04;
  float slash = smoothstep(0.495, 0.505, uv.x + 0.06 * sin(t * 0.35));
  vec3 darkSide = vec3(0.045, 0.046, 0.052) + concrete * 0.5;
  vec3 lightSide = vec3(0.945, 0.942, 0.928) - concrete * 0.4;

  // Architectural window-mullion shadow bars inside the dark concrete gallery
  float winX = smoothstep(0.06, 0.02, abs(fract((uv.x - 0.54) * 6.0) - 0.5));
  float winY = smoothstep(0.05, 0.02, abs(fract(uv.y * 3.0) - 0.5));
  float mullion = max(winX, winY);
  vec3 col = mix(lightSide, darkSide, slash);
  if (slash > 0.5) {
    // Soft moonlight glow spilling through stark architectural window grid
    float glow = exp(-length((uv - vec2(0.76, 0.55)) * vec2(1.4, 1.0)) * 2.2);
    col += vec3(0.22, 0.24, 0.28) * glow * (1.0 - mullion * 0.85);
  }

  outColor = vec4(finish(col, 0.16, 0.16), 1.0);
}`,

  // 19. ONE-LINE — Henri Matisse / Picasso museum gallery cotton paper & organic gouache fields
  'matisse-gallery': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Heavy warm French Arches cotton museum paper under raking gallery light
  vec3 col = mix(vec3(0.948, 0.932, 0.900), vec3(0.978, 0.966, 0.938), smoothstep(0.0, 1.0, uv.y * 0.6 + (1.0 - uv.x) * 0.4));

  // Organic translucent Matisse gouache color fields with deckled paint-bloom edges
  vec2 b1 = p - vec2(-0.42, 0.06);
  float r1 = length(b1 * vec2(1.15, 0.92)) - 0.26 - 0.035 * fbm(b1 * 6.0 + t * 0.08);
  float m1 = smoothstep(0.015, -0.015, r1);
  col = mix(col, vec3(0.84, 0.36, 0.22), m1 * 0.86);

  vec2 b2 = p - vec2(0.46, -0.18);
  float r2 = length(b2 * vec2(0.90, 1.20)) - 0.24 - 0.04 * fbm(b2 * 5.0 - t * 0.06);
  float m2 = smoothstep(0.018, -0.018, r2);
  col = mix(col, vec3(0.46, 0.58, 0.48), m2 * 0.52);

  vec2 b3 = p - vec2(-0.18, -0.32);
  float r3 = length(b3 * vec2(0.80, 1.35)) - 0.16 - 0.03 * fbm(b3 * 7.0);
  col = mix(col, vec3(0.92, 0.74, 0.36), smoothstep(0.015, -0.015, r3) * 0.48);

  col *= (1.0 + paperTooth(uv) * 0.095);
  outColor = vec4(finish(col, 0.08, 0.10), 1.0);
}`,

  // 20. MANGA-PANELS — Shonen Jump / Vagabond inked monochrome manga splash with speedlines & screentones
  'shonen-splash': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Crisp warm off-white Japanese manga manuscript paper
  vec3 paper = vec3(0.962, 0.955, 0.935);
  vec3 ink = vec3(0.055, 0.055, 0.062);

  // Authentic 45-degree Japanese screentone halftone sky gradient
  vec2 rpx = mat2(0.707, -0.707, 0.707, 0.707) * gl_FragCoord.xy;
  vec2 sf = fract(rpx / 7.5) - 0.5;
  float toneGrad = smoothstep(0.32, 0.96, uv.y) * 0.36;
  float dotMask = smoothstep(toneGrad + 0.04, toneGrad - 0.04, length(sf));
  vec3 col = mix(paper, ink, dotMask * 0.55);

  // Dramatic kinetic radial action speedlines focusing toward center-right
  vec2 focus = vec2(0.36, 0.06);
  vec2 d = p - focus;
  float ang = atan(d.y, d.x);
  float dist = length(d);
  float lineNoise = vnoise(vec2(ang * 48.0, 3.0 + floor(t * 8.0) * 0.05));
  float speed = smoothstep(0.62, 0.85, lineNoise) * smoothstep(0.28, 0.82, dist);
  col = mix(col, ink, speed * 0.82);

  // Inked towering Tokyo skyline & overpass silhouette across bottom right
  float bx = floor(uv.x * 32.0);
  float bh = 0.14 + hash12(vec2(bx, 5.2)) * 0.24 * smoothstep(0.25, 0.85, uv.x);
  if (uv.y < bh) {
    col = ink;
    vec2 w = fract(vec2(uv.x * 128.0, uv.y * 64.0));
    if (hash12(floor(vec2(uv.x * 128.0, uv.y * 64.0))) > 0.78 && w.x > 0.25 && w.x < 0.75 && w.y > 0.25 && w.y < 0.75) {
      col = paper;
    }
  }

  // Crisp manga panel border frame & diagonal dynamic panel slash
  float border = step(uv.x, 0.022) + step(0.978, uv.x) + step(uv.y, 0.032) + step(0.968, uv.y);
  col = mix(col, ink, clamp(border, 0.0, 1.0));

  col *= (1.0 + paperTooth(uv) * 0.06);
  outColor = vec4(finish(col, 0.08, 0.08), 1.0);
}`,

  // 21. SKETCHNOTE — Warm sunlit Moleskine dot-grid studio sketchbook with pastel watercolor washes
  'moleskine-desk': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Warm cream dot-grid Moleskine journal page with soft studio daylight
  vec3 col = mix(vec3(0.945, 0.928, 0.892), vec3(0.985, 0.975, 0.948), smoothstep(0.0, 1.0, uv.y * 0.65 + (1.0 - uv.x) * 0.35));

  // Subtle pastel watercolor highlighter blooms (teal & warm amber) behind ideation zone
  float w1 = exp(-length((uv - vec2(0.75, 0.56)) * vec2(1.4, 1.0)) * 3.0);
  float w2 = exp(-length((uv - vec2(0.26, 0.28)) * vec2(1.2, 1.4)) * 3.4);
  col = mix(col, vec3(0.99, 0.86, 0.42), w1 * 0.28);
  col = mix(col, vec3(0.46, 0.82, 0.78), w2 * 0.18);

  // Crisp Moleskine bullet-journal dot grid
  vec2 dg = fract(uv * vec2(44.0, 24.75)) - 0.5;
  col = mix(col, vec3(0.62, 0.59, 0.54), smoothstep(0.085, 0.035, length(dg)) * 0.45);

  // Soft diagonal afternoon sunlight beam across desk
  float sun = exp(-pow((uv.x * 0.65 + uv.y * 0.55 - 0.80 - sin(t * 0.2) * 0.03) * 3.8, 2.0));
  col += vec3(0.04, 0.035, 0.02) * sun;

  col *= (1.0 + paperTooth(uv) * 0.085);
  outColor = vec4(finish(col, 0.07, 0.09), 1.0);
}`,

  // 22. TABLET-SKETCH — Sunlit artisan botanical Procreate studio paper with warm window-slat light
  'procreate-studio': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Warm artisan cold-press linen tablet canvas
  vec3 col = mix(vec3(0.928, 0.896, 0.838), vec3(0.972, 0.950, 0.908), smoothstep(0.0, 1.0, uv.y * 0.5 + (1.0 - uv.x) * 0.5));

  // Soft dappled morning window-blind sunlight bands sweeping gently across the sketchbook
  float slat = smoothstep(-0.25, 0.35, sin((uv.x * 0.55 - uv.y * 0.85) * 18.0 + t * 0.14));
  col += vec3(0.055, 0.042, 0.022) * slat * smoothstep(0.0, 0.8, uv.x);

  // Subtle warm watercolor wash cloud behind right-side illustration
  float wash = exp(-length((uv - vec2(0.73, 0.46)) * vec2(1.3, 1.1)) * 2.6);
  col = mix(col, vec3(0.94, 0.78, 0.54), wash * 0.24);

  col *= (1.0 + paperTooth(uv) * 0.10);
  outColor = vec4(finish(col, 0.08, 0.12), 1.0);
}`,

  // 23. STICK-FIGURE — Crisp architectural cream drafting studio sheet with cobalt & coral washes
  'blueprint-sketch': `
void main() {
  vec2 uv = v_uv;
  float t = u_time;

  // Clean warm drafting paper
  vec3 col = mix(vec3(0.952, 0.946, 0.928), vec3(0.986, 0.982, 0.970), smoothstep(0.0, 1.0, uv.y));

  // Crisp subtle 1cm architectural drafting grid
  vec2 g1 = abs(fract(uv * vec2(32.0, 18.0)) - 0.5);
  float fine = max(smoothstep(0.028, 0.008, g1.x), smoothstep(0.028, 0.008, g1.y));
  col = mix(col, vec3(0.24, 0.46, 0.82), fine * 0.08);

  // Lively cobalt & warm-coral translucent studio watercolor accents
  float b1 = exp(-length((uv - vec2(0.22, 0.22 + sin(t * 0.3) * 0.02)) * vec2(1.2, 1.4)) * 3.0);
  float b2 = exp(-length((uv - vec2(0.80, 0.72 + cos(t * 0.3) * 0.02)) * vec2(1.2, 1.4)) * 3.0);
  col = mix(col, vec3(0.26, 0.56, 0.96), b1 * 0.12);
  col = mix(col, vec3(0.98, 0.52, 0.36), b2 * 0.12);

  col *= (1.0 + paperTooth(uv) * 0.07);
  outColor = vec4(finish(col, 0.06, 0.08), 1.0);
}`,

  // 24. COMIC-HISTORY — Franco-Belgian ligne claire antique maritime parchment chart & cerulean ocean
  'ligne-claire-chart': `
void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time;

  // Luminous ligne-claire cerulean maritime map ocean
  vec3 sea = mix(vec3(0.54, 0.76, 0.84), vec3(0.66, 0.84, 0.90), smoothstep(0.0, 1.0, uv.y));
  // Subtle nautical latitude/longitude rhumb lines
  float rhumb = 0.0;
  vec2 compC = vec2(0.42, -0.18);
  vec2 cd = p - compC;
  float ang = atan(cd.y, cd.x);
  rhumb = max(rhumb, smoothstep(0.015, 0.004, abs(sin(ang * 8.0))) * 0.14);
  rhumb = max(rhumb, smoothstep(0.004, 0.001, abs(length(cd) - 0.24)) * 0.25);
  rhumb = max(rhumb, smoothstep(0.003, 0.001, abs(length(cd) - 0.38)) * 0.18);
  vec3 col = mix(sea, vec3(0.18, 0.34, 0.44), rhumb);

  // Stylized warm ochre & sage cartographic coastline landmass on the right half
  float landN = fbm(uv * vec2(4.2, 5.2) + vec2(1.4, 2.2));
  float coast = smoothstep(0.56, 0.62, uv.x + (landN - 0.5) * 0.28);
  vec3 landCol = mix(vec3(0.88, 0.82, 0.66), vec3(0.74, 0.80, 0.62), smoothstep(0.35, 0.72, landN));
  // Crisp black-ink ligne claire coastal contour + shallow water wave rings
  float edge = exp(-abs((uv.x + (landN - 0.5) * 0.28) - 0.59) * 140.0);
  float waveRing = exp(-abs((uv.x + (landN - 0.5) * 0.28) - 0.55) * 160.0);
  col = mix(col, landCol, coast);
  col = mix(col, vec3(0.16, 0.18, 0.20), edge * 0.72);
  col = mix(col, vec3(0.95, 0.96, 0.94), waveRing * 0.45);

  // Subtle parchment map fold crease & archival paper tooth
  float fold = exp(-abs(uv.x - 0.5) * 65.0) * 0.07;
  col -= vec3(fold);
  col *= (1.0 + paperTooth(uv) * 0.085);
  outColor = vec4(finish(col, 0.08, 0.12), 1.0);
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
