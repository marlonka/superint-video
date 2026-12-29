/**
 * Living-World WebGL2 Cinema Stage Engine for Superint Video.
 *
 * Turns a high-craft textless art plate into a living, breathing 60-300 FPS cinematic world:
 * - Smooth 2.5D depth-parallax camera dolly & gentle organic drift (deterministic pure function of time)
 * - Real-time GPU volumetric crepuscular light shafts (god-rays) from configurable light origin
 * - Real-time GPU animated water / reflective surface shimmer & caustics below `waterY`
 * - Real-time GPU multi-depth atmospheric bokeh particles (dust, fireflies, petals, embers, snow, rain, stars, sparkles)
 * - Physical medium finishing: raking-light paper/canvas/washi/slate/enamel relief, 35mm halation,
 *   anamorphic horizontal optical streak bloom, Troy Sobotka AgX highlight rolloff, split-tone
 *   cinema color harmony, optical vignette, luminance-weighted grain, and triangular anti-banding dither.
 * - Optional editorial title-safe atmospheric scrim so live `props.title` typography always reads cleanly.
 *
 * Zero-copy WebCodecs compatible (`preserveDrawingBuffer: true`, `antialias: false`).
 */

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_imgRes;
uniform float u_time;

// Camera & 2.5D parallax
uniform float u_zoom;
uniform vec2 u_pan;
uniform float u_parallax;

// Volumetric light shafts (god-rays)
uniform vec2 u_lightPos;
uniform vec3 u_lightColor;
uniform float u_rays;

// Animated water reflection / shimmer
uniform float u_waterY;
uniform float u_waterAmp;

// Atmospheric particles: 0=none, 1=dust, 2=fireflies, 3=petals, 4=embers, 5=snow, 6=rain, 7=stars, 8=sparkles
uniform int u_particleMode;
uniform float u_particleAmt;
uniform vec3 u_particleColor;

// Physical medium & cinema optics
uniform float u_paperFibers;
uniform float u_relief;
uniform float u_halation;
uniform float u_anamorphic;
uniform float u_grade;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_warmth;
uniform float u_vignette;
uniform float u_grain;
uniform float u_flicker;
uniform vec3 u_shadowTint;
uniform vec3 u_highlightTint;

// Editorial typography scrim: xy = center, z = strength, w = mode (0=none, 1=left, 2=top, 3=bottom, 4=radial, 5=top-left)
uniform vec4 u_scrim;
uniform vec3 u_scrimColor;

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
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5 * x4 * x2
         - 40.14 * x4 * x
         + 31.96 * x4
         - 6.868 * x2 * x
         + 0.4298 * x2
         + 0.1191 * x
         - 0.00232;
}

vec3 agxToneMap(vec3 col) {
  const mat3 agxMat = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104
  );
  const mat3 agxMatInv = mat3(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116
  );
  vec3 v = agxMat * max(col, vec3(0.0));
  v = clamp(log2(max(v, vec3(1e-5))), -12.47393, 4.026069);
  v = (v - (-12.47393)) / (4.026069 - (-12.47393));
  v = agxDefaultContrastApprox(v);
  v = agxMatInv * v;
  return clamp(v, 0.0, 1.0);
}

// Cover-fit UV mapping (matches CSS object-fit: cover, flips Y for WebGL texture coords)
vec2 coverUv(vec2 uv) {
  float screenAspect = u_res.x / max(1.0, u_res.y);
  float imgAspect = u_imgRes.x / max(1.0, u_imgRes.y);
  vec2 scale = vec2(1.0);
  if (screenAspect > imgAspect) {
    scale.y = imgAspect / screenAspect;
  } else {
    scale.x = screenAspect / imgAspect;
  }
  vec2 centered = (uv - 0.5) * scale + 0.5;
  return vec2(centered.x, 1.0 - centered.y);
}

// Sample image with subtle 2.5D depth-parallax camera & optional water ripple
vec2 cameraUv(vec2 uv) {
  float t = u_time;
  // Gentle continuous dolly-in + slow organic sinusoidal sway
  float z = 1.0 + u_zoom * clamp(t * 0.14, 0.0, 1.5);
  vec2 drift = u_pan * clamp(t * 0.12, 0.0, 1.5)
             + vec2(sin(t * 0.34), cos(t * 0.27)) * (0.0045 * u_parallax);

  vec2 p = (uv - 0.5) / z + 0.5 + drift;

  // Pseudo-depth parallax: foreground (lower screen / darker silhouettes) shifts slightly faster than sky
  if (u_parallax > 0.001) {
    vec2 baseSample = clamp(coverUv(p), 0.002, 0.998);
    vec3 c0 = texture(u_tex, baseSample).rgb;
    float lum = dot(c0, vec3(0.299, 0.587, 0.114));
    // Lower screen & higher contrast edges read as nearer planes
    float depth = clamp((1.0 - uv.y) * 0.72 + (1.0 - lum) * 0.28, 0.0, 1.0);
    vec2 paraShift = vec2(
      sin(t * 0.42) * 0.0075 + u_pan.x * t * 0.025,
      cos(t * 0.31) * 0.0042
    ) * (depth - 0.4) * u_parallax;
    p += paraShift;
  }

  // Animated water ripple shimmer below u_waterY (in screen-top-down 0..1 coordinates; v_uv.y is bottom-up)
  float screenY = 1.0 - uv.y;
  if (u_waterY > 0.01 && u_waterAmp > 0.0001 && screenY > u_waterY) {
    float wDepth = clamp((screenY - u_waterY) / max(0.05, 1.0 - u_waterY), 0.0, 1.0);
    float fade = smoothstep(0.0, 0.12, wDepth);
    float wave1 = sin(screenY * 115.0 - t * 3.1 + uv.x * 14.0);
    float wave2 = sin(screenY * 190.0 + t * 2.3 - uv.x * 23.0);
    float rippleX = (wave1 * 0.65 + wave2 * 0.35) * u_waterAmp * fade * (0.55 + 0.65 * wDepth);
    float rippleY = sin(screenY * 80.0 - t * 2.5 + uv.x * 9.0) * u_waterAmp * 0.28 * fade;
    p += vec2(rippleX, rippleY);
  }

  return clamp(coverUv(p), 0.001, 0.999);
}

// Multi-layer GPU atmospheric particles in screen aspect space
vec3 renderParticles(vec2 uv, float t) {
  if (u_particleMode == 0 || u_particleAmt <= 0.001) return vec3(0.0);
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec3 acc = vec3(0.0);

  if (u_particleMode == 6) {
    // Diagonal rain streaks (3 depth layers)
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float scale = 16.0 + fl * 11.0;
      vec2 q = p * vec2(scale, scale * 0.28);
      q.x += q.y * 0.22;
      q.y += t * (10.5 + fl * 4.5);
      vec2 id = floor(q);
      vec2 f = fract(q);
      vec2 r = hash22(id + fl * 37.1);
      if (r.x > 0.72) {
        float xDist = abs(f.x - r.y);
        float streak = smoothstep(0.055, 0.0, xDist) * smoothstep(0.0, 0.2, f.y) * smoothstep(1.0, 0.55, f.y);
        acc += u_particleColor * streak * (0.18 + 0.14 * r.x) * (1.0 - fl * 0.2);
      }
    }
    return acc * u_particleAmt;
  }

  if (u_particleMode == 7 || u_particleMode == 8) {
    // Organic non-grid twinkling stars or 4-point sparkles (rotated multi-octave cells, zero square lattice)
    const mat2 rotA = mat2(0.866, -0.5, 0.5, 0.866);
    const mat2 rotB = mat2(0.573, 0.819, -0.819, 0.573);
    for (int layer = 0; layer < 2; layer++) {
      float fl = float(layer);
      float grid = (u_particleMode == 7) ? (13.0 + fl * 9.0) : (6.5 + fl * 4.5);
      vec2 rp = (layer == 0 ? rotA * p : rotB * p);
      vec2 q = rp * grid + vec2(t * (0.03 + fl * 0.02), fl * 7.3);
      vec2 id = floor(q);
      vec2 f = fract(q) - 0.5;
      vec2 r = hash22(id + fl * 91.3);
      if (r.x > 0.78) {
        vec2 center = (r - 0.5) * 0.74;
        vec2 d = f - center;
        float tw = 0.35 + 0.65 * sin(t * (2.0 + r.y * 3.5) + r.x * 29.0);
        float dist = length(d);
        float core = exp(-dist * dist * (u_particleMode == 7 ? 320.0 : 160.0));
        float cross = 0.0;
        if (u_particleMode == 8) {
          float sx = exp(-abs(d.x) * 42.0) * exp(-abs(d.y) * 9.0);
          float sy = exp(-abs(d.y) * 42.0) * exp(-abs(d.x) * 9.0);
          cross = (sx + sy) * 0.55;
        }
        acc += u_particleColor * (core + cross) * tw * (0.45 + 0.55 * r.y);
      }
    }
    return acc * u_particleAmt;
  }

  // Soft drifting bokeh motes: 1=dust, 2=fireflies, 3=petals, 4=embers, 5=snow (rotated non-grid cells)
  const mat2 mRot0 = mat2(0.94, -0.34, 0.34, 0.94);
  const mat2 mRot1 = mat2(0.64, 0.77, -0.77, 0.64);
  const mat2 mRot2 = mat2(-0.50, 0.87, -0.87, -0.50);
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float grid = 3.8 + fl * 2.6;
    vec2 vel = vec2(0.08, 0.05);
    if (u_particleMode == 2) vel = vec2(0.05, 0.09);          // fireflies rise lazily
    else if (u_particleMode == 3) vel = vec2(-0.24, -0.18);   // petals drift diagonally down
    else if (u_particleMode == 4) vel = vec2(0.09, 0.34);     // embers rise fast
    else if (u_particleMode == 5) vel = vec2(-0.08, -0.26);   // snow falls gently

    vec2 baseP = p - vel * t * (0.75 + fl * 0.32);
    vec2 q = (layer == 0 ? mRot0 * baseP : (layer == 1 ? mRot1 * baseP : mRot2 * baseP)) * grid;
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    vec2 r = hash22(id + fl * 53.7);
    if (r.x > 0.64) {
      vec2 wobble = vec2(
        sin(t * (1.1 + r.y * 1.4) + r.x * 19.0),
        cos(t * (0.9 + r.x * 1.3) + r.y * 23.0)
      ) * 0.16;
      vec2 d = f - (r - 0.5) * 0.62 + wobble;

      float pulse = 0.65 + 0.35 * sin(t * (1.8 + r.y * 2.6) + r.x * 31.0);
      if (u_particleMode == 2) pulse = pow(0.5 + 0.5 * sin(t * (2.4 + r.y * 2.0) + r.x * 40.0), 2.2);

      float shape = 0.0;
      if (u_particleMode == 3) {
        // Rotating soft petal ellipse
        float ang = t * (1.2 + r.y) + r.x * 6.28;
        float ca = cos(ang), sa = sin(ang);
        vec2 rd = mat2(ca, -sa, sa, ca) * d;
        rd.x *= 0.52;
        shape = smoothstep(0.075, 0.018, length(rd));
      } else {
        float rad = (u_particleMode == 2 || u_particleMode == 4) ? 0.044 : (u_particleMode == 5 ? 0.062 : 0.050);
        rad *= (0.65 + 0.55 * r.y) * (1.10 - fl * 0.22);
        float dist = length(d);
        float core = smoothstep(rad, rad * 0.15, dist);
        float halo = exp(-dist * dist / max(1e-4, rad * rad * 2.4)) * (u_particleMode == 2 || u_particleMode == 4 ? 0.78 : 0.30);
        shape = core * 0.68 + halo;
      }

      // Soft depth fade
      acc += u_particleColor * shape * pulse * (0.50 - fl * 0.10);
    }
  }
  return acc * u_particleAmt;
}

void main() {
  vec2 uv = v_uv;
  vec2 texUv = cameraUv(uv);
  vec2 px = 1.0 / max(u_res, vec2(1.0));

  vec3 baseSrgb = texture(u_tex, texUv).rgb;
  vec3 col = srgbToLinear(baseSrgb);

  // 1. Subtle animated water specular sparkle on shimmering water plane
  float screenY = 1.0 - uv.y;
  if (u_waterY > 0.01 && u_waterAmp > 0.0001 && screenY > u_waterY) {
    float wDepth = clamp((screenY - u_waterY) / max(0.05, 1.0 - u_waterY), 0.0, 1.0);
    float glisten = pow(max(0.0, sin(uv.x * 65.0 + sin(screenY * 90.0 - u_time * 2.8) * 3.0 + u_time * 1.7)), 14.0);
    float lightAlign = exp(-pow((uv.x - u_lightPos.x) * 2.8, 2.0));
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += u_lightColor * glisten * lightAlign * smoothstep(0.0, 0.18, wDepth) * (0.14 + 0.42 * lum);
  }

  // 2. Volumetric crepuscular god-rays from u_lightPos (screen-space radial light integration)
  if (u_rays > 0.001) {
    vec2 lightUv = vec2(u_lightPos.x, 1.0 - u_lightPos.y);
    vec2 delta = (uv - lightUv);
    float distToLight = length(delta * vec2(u_res.x / max(1.0, u_res.y), 1.0));
    vec2 stepUv = (lightUv - uv) / 14.0;
    vec2 cur = uv;
    float accum = 0.0;
    float weight = 1.0;
    for (int i = 0; i < 14; i++) {
      cur += stepUv;
      vec3 s = srgbToLinear(texture(u_tex, cameraUv(cur)).rgb);
      float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
      accum += max(0.0, l - 0.32) * weight;
      weight *= 0.90;
    }
    accum /= 7.0;
    // Animated angular sunbeam shafts
    float ang = atan(delta.y, delta.x);
    float shafts = 0.55 + 0.45 * sin(ang * 9.0 + u_time * 0.25) * cos(ang * 5.0 - u_time * 0.18);
    float falloff = exp(-distToLight * 1.15);
    col += u_lightColor * (accum * 0.72 + 0.16 * shafts) * falloff * u_rays;
  }

  // 3. 35mm optical halation (warm red-orange emulsion scatter around bright highlights)
  if (u_halation > 0.001) {
    vec3 glow = vec3(0.0);
    float rad = 6.5;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.78539816;
      vec2 off = vec2(cos(a), sin(a)) * px * rad;
      vec3 s1 = srgbToLinear(texture(u_tex, clamp(texUv + off, 0.001, 0.999)).rgb);
      vec3 s2 = srgbToLinear(texture(u_tex, clamp(texUv + off * 2.1, 0.001, 0.999)).rgb);
      glow += max(s1 - vec3(0.55), vec3(0.0)) * 0.65 + max(s2 - vec3(0.62), vec3(0.0)) * 0.35;
    }
    glow /= 8.0;
    col += glow * vec3(1.25, 0.62, 0.26) * u_halation * 0.55;
  }

  // 4. Anamorphic horizontal optical flare streaks on peak highlights
  if (u_anamorphic > 0.001) {
    vec3 streak = vec3(0.0);
    for (int i = 1; i <= 5; i++) {
      float fi = float(i);
      float w = 1.0 - fi / 6.0;
      vec2 dx = vec2(px.x * fi * 9.0, 0.0);
      vec3 a = srgbToLinear(texture(u_tex, clamp(texUv + dx, 0.001, 0.999)).rgb);
      vec3 b = srgbToLinear(texture(u_tex, clamp(texUv - dx, 0.001, 0.999)).rgb);
      streak += (max(a - vec3(0.72), vec3(0.0)) + max(b - vec3(0.72), vec3(0.0))) * w;
    }
    col += streak * vec3(0.72, 0.88, 1.25) * u_anamorphic * 0.22;
  }

  // 5. Physical raking-light edge/brush relief (catches impasto ridges, papercut edges, carvings)
  if (u_relief > 0.001) {
    vec3 cR = srgbToLinear(texture(u_tex, clamp(texUv + vec2(px.x * 1.8, 0.0), 0.001, 0.999)).rgb);
    vec3 cL = srgbToLinear(texture(u_tex, clamp(texUv - vec2(px.x * 1.8, 0.0), 0.001, 0.999)).rgb);
    vec3 cU = srgbToLinear(texture(u_tex, clamp(texUv + vec2(0.0, px.y * 1.8), 0.001, 0.999)).rgb);
    vec3 cD = srgbToLinear(texture(u_tex, clamp(texUv - vec2(0.0, px.y * 1.8), 0.001, 0.999)).rgb);
    float gx = dot(cR - cL, vec3(0.2126, 0.7152, 0.0722));
    float gy = dot(cU - cD, vec3(0.2126, 0.7152, 0.0722));
    float slope = (gx * 0.72 - gy * 0.69);
    col *= (1.0 + clamp(slope * 1.65, -0.22, 0.26) * u_relief);
  }

  // 6. Raking-light anisotropic cotton/washi/canvas paper fibers
  if (u_paperFibers > 0.001) {
    vec2 fp = uv * u_res * 0.34;
    float f1 = vnoise(fp * vec2(0.45, 2.2));
    float f2 = vnoise(fp * vec2(2.3, 0.48) + 17.3);
    float tooth = (f1 * 0.55 + f2 * 0.45) - 0.5;
    float dx = vnoise((fp + vec2(1.4, 0.0)) * vec2(0.45, 2.2)) - f1;
    col *= (1.0 + (tooth * 0.075 + dx * 0.09) * u_paperFibers);
  }

  // 7. Living GPU atmospheric bokeh particles
  col += renderParticles(uv, u_time);

  // 8. Subtle vintage projector lamp flicker (for silent-film, rubber-hose, scratch-film)
  if (u_flicker > 0.001) {
    float flk = (sin(u_time * 37.7) * 0.5 + sin(u_time * 79.3) * 0.35 + cos(u_time * 113.0) * 0.15);
    col *= (1.0 + flk * 0.055 * u_flicker);
  }

  // 9. Exposure, warmth, split-tone cinema harmony, saturation & AgX filmic rolloff
  col *= u_exposure;
  col *= vec3(1.0 + u_warmth * 0.14, 1.0 + u_warmth * 0.03, 1.0 - u_warmth * 0.14);

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 split = mix(u_shadowTint, u_highlightTint, smoothstep(0.08, 0.78, luma));
  col *= mix(vec3(1.0), split, 0.55);

  vec3 gray = vec3(dot(col, vec3(0.2126, 0.7152, 0.0722)));
  col = mix(gray, col, u_saturation);

  // Contrast around mid-gray in linear space
  col = pow(max(col, vec3(0.0)), vec3(u_contrast));

  // Blend linear->sRGB with Troy Sobotka AgX highlight rolloff
  vec3 srgbDirect = linearToSrgb(col);
  vec3 srgbAgx = agxToneMap(col * 1.12);
  vec3 outSrgb = mix(srgbDirect, srgbAgx, clamp(u_grade, 0.0, 1.0));

  // 10. Editorial title-safe atmospheric scrim (keeps dynamic DOM title crisp & effortless to read)
  float sMode = u_scrim.w;
  float sAmt = u_scrim.z;
  if (sAmt > 0.001 && sMode > 0.5) {
    float mask = 0.0;
    if (sMode < 1.5) {
      // 1 = soft left-side editorial scrim
      mask = smoothstep(0.62, 0.0, uv.x);
    } else if (sMode < 2.5) {
      // 2 = soft top-band scrim
      mask = smoothstep(0.46, 0.98, uv.y);
    } else if (sMode < 3.5) {
      // 3 = soft bottom-band scrim
      mask = smoothstep(0.52, 0.0, uv.y);
    } else if (sMode < 4.5) {
      // 4 = centered radial spotlight scrim
      float d = length((uv - u_scrim.xy) * vec2(1.0, 1.35));
      mask = smoothstep(0.68, 0.0, d);
    } else {
      // 5 = top-left corner radial scrim
      vec2 tl = vec2(u_scrim.x, 1.0 - u_scrim.y);
      float d = length((uv - tl) * vec2(0.95, 1.45));
      mask = smoothstep(0.75, 0.0, d);
    }
    outSrgb = mix(outSrgb, u_scrimColor, mask * sAmt);
  }

  // 11. Optical lens vignette
  if (u_vignette > 0.001) {
    vec2 vc = (uv - 0.5) * vec2(1.12, 1.0);
    float v = smoothstep(0.32, 0.96, length(vc));
    outSrgb *= (1.0 - v * u_vignette * 0.65);
  }

  // 12. Luminance-weighted organic film grain + triangular anti-banding dither
  float g1 = hash12(gl_FragCoord.xy + fract(u_time * 13.37) * 512.0);
  float g2 = hash12(gl_FragCoord.xy + fract(u_time * 29.71) * 512.0 + 47.0);
  float tri = (g1 + g2 - 1.0);
  if (u_grain > 0.001) {
    float lum = dot(outSrgb, vec3(0.299, 0.587, 0.114));
    float midWeight = 0.45 + 0.55 * (1.0 - abs(lum * 2.0 - 1.0));
    outSrgb += vec3(tri * u_grain * 0.065 * midWeight);
  }
  outSrgb += vec3(tri / 255.0);

  outColor = vec4(clamp(outSrgb, 0.0, 1.0), 1.0);
}`;

const PARTICLE_MODES = {
  none: 0,
  dust: 1,
  fireflies: 2,
  petals: 3,
  embers: 4,
  snow: 5,
  rain: 6,
  stars: 7,
  sparkles: 8,
};

const SCRIM_MODES = {
  none: 0,
  left: 1,
  top: 2,
  bottom: 3,
  radial: 4,
  'top-left': 5,
};

function compile(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`stage-fx shader error: ${info}`);
  }
  return s;
}

function hexOrRgb(v, fallback) {
  if (Array.isArray(v) && v.length >= 3) return [v[0], v[1], v[2]];
  if (typeof v === 'string' && v.startsWith('#')) {
    const d = v.slice(1);
    const full = d.length === 3 ? d.replace(/./g, c => c + c) : d;
    const n = parseInt(full, 16);
    if (!Number.isNaN(n)) return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  return fallback;
}

/**
 * Mounts a full-bleed WebGL2 Living-World Stage behind a scene's live DOM typography.
 *
 * Returns `{ ready, render(ctx), canvas }` where `ready` is a Promise resolving once the
 * backdrop image is decoded and uploaded to the GPU (pass it to `defineScene({ ready, ... })`
 * so headless capture & Studio wait for the plate before frame 0!).
 */
export function mountLivingStage(options = {}) {
  const {
    src,
    container = document.body,
    canvas: existingCanvas = null,
    zIndex = '0',
    zoom = 0.075,
    pan = [0.012, -0.006],
    parallax = 0.85,
    lightPos = [0.76, 0.22],
    lightColor = [1.0, 0.90, 0.72],
    rays = 0.28,
    waterY = 0.0,
    waterAmp = 0.0,
    particles = 'dust',
    particleAmt = 0.45,
    particleColor = [1.0, 0.94, 0.82],
    paperFibers = 0.0,
    relief = 0.12,
    halation = 0.22,
    anamorphic = 0.0,
    grade = 0.48,
    exposure = 1.02,
    contrast = 1.03,
    saturation = 1.05,
    warmth = 0.0,
    vignette = 0.28,
    grain = 0.16,
    flicker = 0.0,
    shadowTint = [0.97, 0.99, 1.04],
    highlightTint = [1.03, 1.0, 0.96],
    scrim = 'none',
    scrimPos = [0.22, 0.28],
    scrimAmt = 0.0,
    scrimColor = [0.04, 0.05, 0.08],
    directCanvas = false,
  } = options;

  const canvas = existingCanvas || document.createElement('canvas');
  if (!existingCanvas) {
    canvas.className = 'living-stage-canvas';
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
  }

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });

  if (directCanvas && gl) {
    window.__superintDirectCanvas = canvas;
  }

  // Fallback to 2D canvas if WebGL2 is unavailable
  const fallback2d = gl ? null : canvas.getContext('2d');

  let prog = null, vao = null, tex = null, locs = {};
  let imgW = 1920, imgH = 1080, imgEl = null;

  if (gl) {
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`stage-fx link error: ${gl.getProgramInfoLog(prog)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 placeholder until image loads
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([16, 18, 24, 255]));

    const names = [
      'u_tex', 'u_res', 'u_imgRes', 'u_time',
      'u_zoom', 'u_pan', 'u_parallax',
      'u_lightPos', 'u_lightColor', 'u_rays',
      'u_waterY', 'u_waterAmp',
      'u_particleMode', 'u_particleAmt', 'u_particleColor',
      'u_paperFibers', 'u_relief', 'u_halation', 'u_anamorphic',
      'u_grade', 'u_exposure', 'u_contrast', 'u_saturation', 'u_warmth',
      'u_vignette', 'u_grain', 'u_flicker', 'u_shadowTint', 'u_highlightTint',
      'u_scrim', 'u_scrimColor',
    ];
    for (const n of names) locs[n] = gl.getUniformLocation(prog, n);
  }

  const ready = new Promise((resolve, reject) => {
    if (!src) { resolve(); return; }
    const img = new Image();
    img.decoding = 'sync';
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgEl = img;
      imgW = img.naturalWidth || 1920;
      imgH = img.naturalHeight || 1080;
      if (gl && tex) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      }
      resolve();
    };
    img.onerror = () => reject(new Error(`stage-fx failed to load backdrop: ${src}`));
    img.src = src;
  });

  const lc = hexOrRgb(lightColor, [1.0, 0.90, 0.72]);
  const pc = hexOrRgb(particleColor, [1.0, 0.94, 0.82]);
  const st = hexOrRgb(shadowTint, [0.97, 0.99, 1.04]);
  const ht = hexOrRgb(highlightTint, [1.03, 1.0, 0.96]);
  const sc = hexOrRgb(scrimColor, [0.04, 0.05, 0.08]);
  const pMode = typeof particles === 'number' ? particles : (PARTICLE_MODES[particles] ?? 0);
  const sMode = typeof scrim === 'number' ? scrim : (SCRIM_MODES[scrim] ?? 0);

  function render({ width, height, time }, overrides = null) {
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    if (!gl) {
      if (fallback2d && imgEl) {
        const s = Math.max(w / imgW, h / imgH) * (1 + zoom * Math.min(1.5, time * 0.14));
        const dw = imgW * s, dh = imgH * s;
        fallback2d.drawImage(imgEl, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      return;
    }

    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(locs.u_tex, 0);
    gl.uniform2f(locs.u_res, w, h);
    gl.uniform2f(locs.u_imgRes, imgW, imgH);
    gl.uniform1f(locs.u_time, time);

    gl.uniform1f(locs.u_zoom, overrides?.zoom ?? zoom);
    const curPan = overrides?.pan ?? pan;
    gl.uniform2f(locs.u_pan, curPan[0], curPan[1]);
    gl.uniform1f(locs.u_parallax, overrides?.parallax ?? parallax);

    const curLight = overrides?.lightPos ?? lightPos;
    gl.uniform2f(locs.u_lightPos, curLight[0], curLight[1]);
    gl.uniform3f(locs.u_lightColor, lc[0], lc[1], lc[2]);
    gl.uniform1f(locs.u_rays, overrides?.rays ?? rays);

    gl.uniform1f(locs.u_waterY, overrides?.waterY ?? waterY);
    gl.uniform1f(locs.u_waterAmp, overrides?.waterAmp ?? waterAmp);

    gl.uniform1i(locs.u_particleMode, pMode);
    gl.uniform1f(locs.u_particleAmt, overrides?.particleAmt ?? particleAmt);
    gl.uniform3f(locs.u_particleColor, pc[0], pc[1], pc[2]);

    gl.uniform1f(locs.u_paperFibers, paperFibers);
    gl.uniform1f(locs.u_relief, relief);
    gl.uniform1f(locs.u_halation, halation);
    gl.uniform1f(locs.u_anamorphic, anamorphic);
    gl.uniform1f(locs.u_grade, grade);
    gl.uniform1f(locs.u_exposure, overrides?.exposure ?? exposure);
    gl.uniform1f(locs.u_contrast, contrast);
    gl.uniform1f(locs.u_saturation, saturation);
    gl.uniform1f(locs.u_warmth, warmth);
    gl.uniform1f(locs.u_vignette, vignette);
    gl.uniform1f(locs.u_grain, grain);
    gl.uniform1f(locs.u_flicker, flicker);
    gl.uniform3f(locs.u_shadowTint, st[0], st[1], st[2]);
    gl.uniform3f(locs.u_highlightTint, ht[0], ht[1], ht[2]);

    gl.uniform4f(locs.u_scrim, scrimPos[0], scrimPos[1], overrides?.scrimAmt ?? scrimAmt, sMode);
    gl.uniform3f(locs.u_scrimColor, sc[0], sc[1], sc[2]);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { ready, render, canvas };
}

export const STAGE_PARTICLE_MODES = Object.freeze(Object.keys(PARTICLE_MODES));
export const STAGE_SCRIM_MODES = Object.freeze(Object.keys(SCRIM_MODES));
