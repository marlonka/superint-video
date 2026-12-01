// Shader des Stickwerk-Renderers. Welt: x nach rechts, y nach unten, z zum Betrachter. Einheit: 1 = 1 Pixel bei Zoom 1.
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
`;

const VS_FULL = `#version 300 es
void main(){ float x = gl_VertexID == 1 ? 3. : -1.; float y = gl_VertexID == 2 ? 3. : -1.; gl_Position = vec4(x, y, 0., 1.); }`;

// Ein Stich ist ein Rechteck um seine Form; die Form selbst rechnet der Fragment-Shader.
const VS_STITCH = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aA;   // p0, p1 (Garn) | Mitte, Halbmass (Filz)
layout(location=2) in vec4 aB;   // Breite, Grundhoehe, Art, Zufall
layout(location=3) in vec4 aC;   // rgb, Glanz
layout(location=4) in vec4 aD;   // t0, t1, Gruppe, Merker
uniform sampler2D uGroups;
uniform vec4 uCam; uniform vec2 uHalf;
out vec2 vUV; out vec4 vP; out vec4 vCol; out vec4 vQ; out vec2 vT; out vec2 vHalf; out float vAlpha;
void main(){
  int g = int(aD.z + .5);
  vec4 g0 = texelFetch(uGroups, ivec2(g, 0), 0);
  vec4 g1 = texelFetch(uGroups, ivec2(g, 1), 0);
  vec4 g2 = texelFetch(uGroups, ivec2(g, 2), 0);
  float r = clamp((g0.x - aD.x) / max(aD.y - aD.x, 1e-4), 0., 1.);
  vUV = vec2(0.); vP = vec4(0.); vCol = aC; vQ = vec4(0.); vT = vec2(1., 0.); vHalf = vec2(0.); vAlpha = g0.y;
  if (r <= 0. || g0.y <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float cr = cos(g1.z), sr = sin(g1.z); mat2 R = mat2(cr, sr, -sr, cr);
  float sc = g1.w;
  vec2 p0 = R * ((aA.xy - g2.xy) * sc) + g2.xy + g1.xy;
  float style = aB.z;
  float hw = aB.x * .5 * sc;
  float pad = 1.2;
  vec2 c, t; float hl, hq, L = 0.;
  if (style < .5) {
    vec2 p1 = R * ((aA.zw - g2.xy) * sc) + g2.xy + g1.xy;
    p1 = mix(p0, p1, r);
    vec2 d = p1 - p0; L = length(d); t = L > 1e-5 ? d / L : vec2(1., 0.);
    c = (p0 + p1) * .5; hl = L * .5 + hw + pad; hq = hw + pad;
    vUV = vec2(aCorner.x * hl + L * .5, aCorner.y * hq);
  } else if (style < 1.5 || style > 2.5) {
    hw *= smoothstep(0., 1., r) * (style > 3.5 ? 1. : 1.);
    c = p0; t = vec2(1., 0.); hl = hw + pad; hq = hl; vUV = aCorner * hl;
  } else {
    t = R * vec2(1., 0.); c = p0;
    float rq = r - 1.;                                   // waechst von einem Punkt aus und schwingt 5 % ueber
    vec2 hf = aA.zw * sc * (1. + 2.2 * rq * rq * rq + 1.2 * rq * rq);
    hl = hf.x + pad; hq = hf.y + pad; vUV = aCorner * vec2(hl, hq); vHalf = hf;
  }
  vec2 n = vec2(-t.y, t.x);
  vec2 wp = c + t * aCorner.x * hl + n * aCorner.y * hq;
  vP = vec4(L, hw, style, aB.w); vQ = vec4(aB.y, aD.w, r, 0.); vT = t;
  vec2 v = wp - uCam.xy; float cc = cos(uCam.w), ss = sin(uCam.w);
  v = vec2(cc * v.x - ss * v.y, ss * v.x + cc * v.y) * uCam.z;
  gl_Position = vec4(v.x / uHalf.x, -v.y / uHalf.y, 0., 1.);
}`;

// Farbe, Normale, Hoehe und Fadenrichtung jedes Stichs. Art: 0 Garn, 1 Knoten, 2 Filz, 3 Perle.
const FS_GBUF = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vP; in vec4 vCol; in vec4 vQ; in vec2 vT; in vec2 vHalf; in float vAlpha;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oN;
${NOISE}
void main(){
  float L = vP.x, hw = vP.y, style = vP.z, seed = vP.w;
  float z = vQ.x, flags = vQ.y;
  vec3 alb = vCol.rgb; float gloss = min(vCol.a, .98);
  vec2 t = normalize(vT), n = vec2(-t.y, t.x);
  if (style < .5) {
    float u = vUV.x, v = vUV.y;
    float du = u < 0. ? u : (u > L ? u - L : 0.);
    float rr = length(vec2(du, v)) / hw;
    if (rr > 1.) discard;
    float hc = sqrt(1. - rr * rr);
    float fS = mod(flags, 2.), fE = mod(floor(flags * .5), 2.);
    float tS = mix(smoothstep(-hw, hw * 2.6, u), 1., fS);
    float tE = mix(smoothstep(-hw, hw * 2.6, L - u), 1., fE);
    float taper = tS * tE;
    vec2 e = rr > 1e-4 ? vec2(du, v) / (rr * hw) : vec2(0.);
    vec3 N = vec3(e * rr, hc + .08);
    N.x += (1. - tE) * .6 - (1. - tS) * .6;
    float q = v / hw;
    // verdrehte Einzelfaeden und feine Fasern
    float ph = q * 1.35 + u / (hw * 7.) + seed * 9.;
    float ply = sin(6.2832 * ph);
    N.y += -.13 * ply * hc;
    float fib = vn(vec2(q * 5. + seed * 31., u * .09 + seed * 7.));
    float fine = vn(vec2(q * 15. + seed * 13., u * .45 + seed * 3.));
    alb *= (.955 + .045 * cos(6.2832 * ph)) * (.92 + .13 * fib) * (.97 + .06 * fine);
    alb *= mix(.74, 1., taper);
    N.y += (fine - .5) * .12;
    N = normalize(N);
    oA = vec4(alb, (1. + gloss) / 4.);
    oN = vec4(t * N.x + n * N.y, z + hw * (.25 + 1.05 * hc) * mix(.30, 1., taper), atan(t.y, t.x));
  } else if (style < 1.5) {
    vec2 p = vUV; float rr = length(p) / hw; if (rr > 1.) discard;
    float hc = sqrt(1. - rr * rr);
    float ang = atan(p.y, p.x);
    float ph = rr * 2.3 - ang / 6.2832 + seed * 5.;
    vec2 e = rr > 1e-4 ? p / (rr * hw) : vec2(0.);
    vec3 N = vec3(e * rr * .95, hc + .12);
    N.xy += e * (-.34 * sin(6.2832 * ph)) * hc;
    N = normalize(N);
    alb *= (.88 + .12 * cos(6.2832 * ph)) * (.92 + .12 * vn(p * 1.3 + seed * 40.));
    alb *= mix(.72, 1., smoothstep(1., .72, rr));
    oA = vec4(alb, (1. + gloss) / 4.);
    oN = vec4(N.xy, z + hw * 1.3 * pow(hc, .75), ang + 1.5708);
  } else if (style < 2.5) {
    vec2 p = vUV; float rad = min(hw * 2., min(vHalf.x, vHalf.y));
    vec2 dd = abs(p) - vHalf + rad;
    float d = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.) - rad;
    if (d > 0.) discard;
    float bev = smoothstep(0., -1.8, d);
    float f1 = vn(p * 1.6 + seed * 50.), f2 = vn(p * 4.1 + seed * 20.), f3 = vn(p * 9. + seed * 9.);
    alb *= .86 + .14 * f1 + .10 * (f2 - .5) + .08 * (f3 - .5);
    vec2 gd = (dd.x > 0. && dd.y > 0.) ? normalize(dd) : (dd.x > dd.y ? vec2(1., 0.) : vec2(0., 1.));
    gd *= sign(p);
    vec3 N = normalize(vec3(gd * (1. - bev) * 1.1 + (vec2(f2, f3) - .5) * .5, 1.));
    oA = vec4(alb, 2. / 4.);
    oN = vec4(t * N.x + n * N.y, z + 2.4 * bev + .3 * f2, 0.);
  } else if (style > 3.5) {
    // Knopf mit vier Loechern: flache Scheibe, erhoehter Rand, Mulde in der Mitte
    vec2 p = vUV; float rr = length(p) / hw; if (rr > 1.) discard;
    vec2 ap = abs(p) / hw - .25;
    if (length(ap) < .105) discard;
    float rim = smoothstep(.62, .80, rr);
    float edge = smoothstep(1., .90, rr);
    float prof = (.55 + .45 * rim) * edge;
    vec2 e = rr > 1e-4 ? p / (rr * hw) : vec2(0.);
    float slope = (smoothstep(.62, .80, rr + .03) - smoothstep(.62, .80, rr - .03)) * 6. - (smoothstep(1., .90, rr - .02) - smoothstep(1., .90, rr + .02)) * 14.;
    vec3 N = normalize(vec3(-e * slope * .22, 1.));
    float ang = atan(p.y, p.x);
    alb *= .93 + .07 * vn(vec2(ang * 3. + seed * 9., rr * 9.)) ;
    alb *= mix(.80, 1., smoothstep(.08, .22, length(ap) - .105));
    oA = vec4(alb, (3. + min(gloss, .7)) / 4.);
    oN = vec4(N.xy, z + hw * .34 * prof, 0.);
  } else {
    vec2 p = vUV; float rr = length(p) / hw; if (rr > 1.) discard;
    float hc = sqrt(1. - rr * rr);
    vec2 e = rr > 1e-4 ? p / (rr * hw) : vec2(0.);
    float hole = smoothstep(.14, .26, rr);
    vec3 N = normalize(vec3(e * rr, hc + .05));
    alb *= mix(.30, 1., hole);
    oA = vec4(alb, (3. + gloss) / 4.);
    oN = vec4(N.xy, z + hw * 1.5 * hc * hole, 0.);
  }
}`;

// Vorzeichnung: weiche Striche, die in den Stoff einziehen.
const FS_INK = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vP; in vec4 vCol; in vec4 vQ; in vec2 vT; in vec2 vHalf; in float vAlpha;
out vec4 o;
void main(){
  float L = vP.x, hw = vP.y;
  float u = vUV.x, v = vUV.y;
  float du = u < 0. ? u : (u > L ? u - L : 0.);
  float d = length(vec2(du, v)) / hw;
  float a = smoothstep(1., .30, d) * vAlpha * vCol.a;
  o = vec4(vCol.rgb, a);
}`;

// Schweber: Nadel und Arbeitsfaden ueber dem Stoff. Stuecke mit eigener Dicke und Hoehe an beiden Enden.
const VS_FLOAT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aA;   // p0, p1
layout(location=2) in vec4 aB;   // r0, r1, h0, h1
layout(location=3) in vec4 aC;   // rgb, Material (0 Garn, 1 Stahl, 2 Stahl mit Oehr)
uniform vec4 uCam; uniform vec2 uHalf; uniform vec3 uShadow;
out vec2 vUV; out vec4 vP; out vec4 vCol; out vec2 vH; out vec2 vT;
void main(){
  vec2 p0 = aA.xy + uShadow.xy * aB.z * uShadow.z, p1 = aA.zw + uShadow.xy * aB.w * uShadow.z;
  float hm = max(aB.z, aB.w);
  float soft = uShadow.z > .5 ? (1.6 + hm * .10) : (.6 + hm * .03);
  vec2 d = p1 - p0; float L = length(d); vec2 t = L > 1e-5 ? d / L : vec2(1., 0.); vec2 n = vec2(-t.y, t.x);
  float rm = max(aB.x, aB.y) + soft + 1.;
  vec2 c = (p0 + p1) * .5; float hl = L * .5 + rm;
  vec2 wp = c + t * aCorner.x * hl + n * aCorner.y * rm;
  vUV = vec2(aCorner.x * hl + L * .5, aCorner.y * rm);
  vP = vec4(L, aB.x, aB.y, aC.a); vCol = aC; vH = aB.zw; vT = t;
  vec2 v = wp - uCam.xy; float cc = cos(uCam.w), ss = sin(uCam.w);
  v = vec2(cc * v.x - ss * v.y, ss * v.x + cc * v.y) * uCam.z;
  gl_Position = vec4(v.x / uHalf.x, -v.y / uHalf.y, 0., 1.);
}`;

const FS_FLOAT_SHADOW = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vP; in vec4 vCol; in vec2 vH; in vec2 vT;
out vec4 o;
void main(){
  float L = vP.x; float tt = clamp(vUV.x / max(L, 1e-4), 0., 1.);
  float rad = mix(vP.y, vP.z, tt), h = mix(vH.x, vH.y, tt);
  float du = vUV.x < 0. ? vUV.x : (vUV.x > L ? vUV.x - L : 0.);
  float d = length(vec2(du, vUV.y)) - rad;
  float soft = .8 + h * .075;
  float a = smoothstep(soft, -soft * .6, d) * .80 * (rad * 2.4 / (rad * 2.4 + h * .035));
  o = vec4(a);
}`;

const FS_FLOAT = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vP; in vec4 vCol; in vec2 vH; in vec2 vT;
uniform vec3 uL;
out vec4 o;
void main(){
  float L = vP.x, mat = vP.w; float tt = clamp(vUV.x / max(L, 1e-4), 0., 1.);
  float rad = mix(vP.y, vP.z, tt), h = mix(vH.x, vH.y, tt);
  float du = vUV.x < 0. ? vUV.x : (vUV.x > L ? vUV.x - L : 0.);
  float d = length(vec2(du, vUV.y)) - rad;
  float fe = .28 + h * .016;
  float a = smoothstep(fe, -fe, d);
  if (a <= 0.003) discard;
  float q = clamp(vUV.y / max(rad, 1e-4), -1., 1.);
  float hc = sqrt(max(0., 1. - q * q));
  vec2 t = normalize(vT), n = vec2(-t.y, t.x);
  vec3 N = normalize(vec3(n * q, hc + .05));
  float nl = dot(N, uL);
  vec3 col;
  if (mat < .5) {
    float ph = q * 1.35 + vUV.x / (rad * 7.);
    col = vCol.rgb * (.58 + .52 * max(nl, 0.)) * (.93 + .07 * cos(6.2832 * ph));
    col += .10 * pow(max(nl, 0.), 10.);
  } else {
    // polierter Stahl spiegelt: oben der helle Raum, an den Flanken der blaue Stoff, dazu der Glanzstrich des Lichts
    vec3 R = vec3(n * (2. * hc * q), 2. * hc * hc - 1.);
    vec3 room = mix(vec3(.52, .57, .66), vec3(.90, .92, .96), smoothstep(.0, 1., R.z));
    col = mix(vec3(.11, .15, .31), room, smoothstep(-.35, .30, R.z));
    float rl = max(dot(R, uL), 0.);
    col += vec3(1., .98, .93) * (pow(rl, 14.) * .45 + pow(rl, 80.) * .7);
    col *= .84 + .16 * hc;
    if (mat > 1.5) {            // Oehr: ein Schlitz kurz vor dem stumpfen Ende
      float slot = smoothstep(.07, .02, abs(tt - .58) - .30) * smoothstep(.46, .30, abs(q));
      col = mix(col, vec3(.10, .09, .09), slot * .92);
    }
  }
  o = vec4(col, a);
}`;

// Licht: hier entstehen Stoff, Spannrahmen und Tisch; dazu Schatten und Kontaktschatten aus der Hoehe.
const FS_LIGHT = `#version 300 es
precision highp float;
uniform sampler2D uAlb, uNH, uInk, uFsh;
uniform vec4 uCam; uniform vec2 uRes; uniform float uSS;
uniform vec3 uL; uniform float uPitch;
uniform vec4 uHoop;    // Spannrahmen: Mitte x, y, halbe Breite, halbe Hoehe innen (0 = kein Rahmen)
uniform vec4 uCloth;   // Mitte x, y, halbe Breite, halbe Hoehe des Stoffstuecks
uniform vec3 uLinen; uniform float uExposure; uniform float uDebug;
out vec4 o;
const float PI = 3.14159265;
const float FW = 62., FR = 84.;      // Breite der Rahmenleiste, Eckenradius innen
${NOISE}
vec2 toWorld(vec2 f){ vec2 v = vec2(f.x - .5 * uRes.x, .5 * uRes.y - f.y) / (uCam.z * uSS); float c = cos(uCam.w), s = sin(uCam.w); return uCam.xy + vec2(c * v.x + s * v.y, -s * v.x + c * v.y); }
vec2 toUV(vec2 w){ vec2 v = w - uCam.xy; float c = cos(uCam.w), s = sin(uCam.w); v = vec2(c * v.x - s * v.y, s * v.x + c * v.y) * uCam.z * uSS; return vec2(v.x + .5 * uRes.x, .5 * uRes.y - v.y) / uRes; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }

// Leinwandbindung. Hoehe in Welteinheiten (Oberkante bei 0). info: Fadenkennung, quer -1..1, entlang, Deckung (0 = Loch)
float weave(vec2 p, out vec4 info){
  vec2 c = p / uPitch; vec2 i = floor(c); vec2 f = fract(c) - .5;
  const float gw = .45, A = .07, B = .21;
  float sgn = 1. - 2. * mod(i.x + i.y, 2.);
  float wq = f.x / gw, sq = f.y / gw;
  bool wOn = abs(wq) < 1., sOn = abs(sq) < 1.;
  float idW = h21(vec2(i.x, 3.)), idS = h21(vec2(i.y, 91.));
  float hW = wOn ? A * sgn * cos(PI * f.y) + B * pow(1. - wq * wq, .42) + .012 * cos(wq * 9. + idW * 20.) : -1.;
  float hS = sOn ? -A * sgn * cos(PI * f.x) + B * pow(1. - sq * sq, .42) + .012 * cos(sq * 9. + idS * 20.) : -1.;
  float h;
  if (!wOn && !sOn) { info = vec4(0., 0., 0., 0.); return -(A + B) * uPitch * 2.2; }
  if (hW > hS) { h = hW; info = vec4(idW, wq, c.y, 1.); }
  else { h = hS; info = vec4(idS * .999 + 1., sq, c.x, 1.); }
  return (h - (A + B)) * uPitch;
}
float weaveH(vec2 p){ vec4 i; return weave(p, i); }

// Spannrahmen: Abstand von der Innenkante (aussen positiv) und Richtung nach aussen
float hoopR(vec2 p, out vec2 dir){
  vec2 d = p - uHoop.xy; vec2 q = abs(d) - (uHoop.zw - FR);
  vec2 s = vec2(d.x < 0. ? -1. : 1., d.y < 0. ? -1. : 1.);
  if (q.x > 0. && q.y > 0.) { dir = normalize(q) * s; return length(q) - FR; }
  if (q.x > q.y) { dir = vec2(s.x, 0.); return q.x - FR; }
  dir = vec2(0., s.y); return q.y - FR;
}
// Querschnitt der Leiste: zwei Fasen, dazwischen eine flache Stufe
float hoopProfile(float r){
  if (r <= 0. || r >= FW) return -20.;
  float e = min(r, FW - r);
  return 10.5 * smoothstep(0., 4.5, e) + 2.4 * smoothstep(10., 13.5, e);
}
// Raendelschrauben in den vier Ecken
vec2 knobAt(vec2 p){ vec2 d = p - uHoop.xy; vec2 s = vec2(d.x < 0. ? -1. : 1., d.y < 0. ? -1. : 1.); return p - (uHoop.xy + s * (uHoop.zw - FR + (FR + FW * .5) * .7071)); }
float knobH(vec2 kd){ float r = length(kd); if (r > 21.) return -20.; return 13. + 6.5 * smoothstep(21., 17.5, r) + 1.6 * smoothstep(9., 7., r); }
float hoopH(vec2 p){ if (uHoop.z < 1.) return -20.; vec2 d; return max(hoopProfile(hoopR(p, d)), knobH(knobAt(p))); }
float clothD(vec2 p){ vec2 d = abs(p - uCloth.xy) - uCloth.zw; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }

float sceneH(vec2 q){ return max(textureLod(uNH, toUV(q), 0.).z, hoopH(q)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

float shadow(vec2 p, float h0, float far){
  vec2 dir = normalize(uL.xy); float tanE = uL.z / length(uL.xy);
  float jit = ign(gl_FragCoord.xy), occ = 0.;
  for (int i = 0; i < 20; i++) {
    float s = far * pow((float(i) + jit) / 20., 1.7) + .12;
    float hr = h0 + s * tanE;
    float hq = sceneH(p + dir * s);
    occ = max(occ, clamp((hq - hr) / (.30 + s * .22), 0., 1.));
  }
  return 1. - occ;
}
float contact(vec2 p, float h0){
  float jit = ign(gl_FragCoord.xy + 7.), a = 0.;
  for (int i = 0; i < 8; i++) {
    float ang = (float(i) + jit) * .7853982; vec2 d = vec2(cos(ang), sin(ang));
    a += clamp((sceneH(p + d * 1.3) - h0) / 1.6, 0., 1.) + clamp((sceneH(p + d * 3.6) - h0) / 4.2, 0., 1.) * .8;
  }
  return a / 14.4;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = toWorld(gl_FragCoord.xy);
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(uAlb, px, 0); vec4 NH = texelFetch(uNH, px, 0);
  float mf = A.a * 4. + .02; float mat = floor(mf); float gloss = fract(mf);
  vec3 alb, N; float h, spec = 0., aniso = 0., ta = 0., far = 9., rough = 30., metal = 0.;
  float hh = hoopH(p);
  float pxw = 1. / (uCam.z * uSS);
  float tableShade = 1.;
  if (mat > .5) {
    alb = lin(A.rgb); N = vec3(NH.xy, sqrt(max(0., 1. - dot(NH.xy, NH.xy)))); h = NH.z; ta = NH.w;
    if (mat < 1.5) { aniso = .14 + .72 * gloss; }
    else if (mat > 2.5) { spec = .9; rough = 90.; }
  } else if (hh > 0.) {
    // Messing, laengs gebuerstet
    vec2 rd; float r = hoopR(p, rd); vec2 tg = vec2(-rd.y, rd.x);
    vec2 kd = knobAt(p); float kh = knobH(kd);
    float al = dot(p, tg);
    float streak = vn(vec2(al * .024, r * 3.2)) * .45 + vn(vec2(al * .006, r * 11.)) * .55;
    float band = vn(vec2(al * .0017, 4.));
    float eg = min(r, FW - r);
    vec3 brass = mix(vec3(.66, .50, .25), vec3(.86, .70, .40), streak) * mix(.86, 1.10, band);
    brass *= 1. - .30 * smoothstep(1.5, 0., abs(eg - 11.7));          // feine Nut an der Stufe
    float e = .6; float dh = (hoopProfile(r + e) - hoopProfile(r - e)) / (2. * e);
    N = normalize(vec3(-rd * clamp(dh, -3., 3.) * .75 + rd * (streak - .5) * .12, 1.));
    ta = atan(tg.y, tg.x);
    if (kh > hoopProfile(r)) {
      float kr = length(kd), ka = atan(kd.y, kd.x);
      vec2 kn = kr > 1e-3 ? kd / kr : vec2(0.);
      float knurl = sin(ka * 28.) * smoothstep(12.5, 15., kr) * smoothstep(21., 19.5, kr);
      float slope = 1.5 * smoothstep(17., 21., kr) - .9 * (smoothstep(6.5, 8., kr) - smoothstep(8., 9.5, kr));
      N = normalize(vec3(kn * slope + vec2(-kn.y, kn.x) * knurl * .7, 1.));
      brass = mix(vec3(.70, .51, .22), vec3(.92, .75, .40), vn(vec2(ka * 2.5 + 7., kr * .5)));
      ta = ka + 1.5708;
    }
    alb = lin(brass); h = hh; far = 3.; metal = 1.;
  } else {
    float cd = clothD(p);
    if (cd < 0.) {
      // Stoff: Indigo, zur Mitte hin etwas heller gefaerbt
      vec4 info; h = weave(p, info);
      float e = max(.22, pxw * .8);
      float hx = weaveH(p + vec2(e, 0.)), hy = weaveH(p + vec2(0., e));
      vec2 gr = clamp(vec2(hx - h, hy - h) / e, -2.2, 2.2);
      N = normalize(vec3(-gr * .62, 1.));
      float warp = step(info.x, .9995), id = fract(info.x);
      float slub = vn(vec2(info.z * .30 + id * 40., id * 9.));
      float fibre = .5 + .5 * cos(info.y * 9. + id * 20.);
      float fade = smoothstep(.10, 1.08, length((p - uHoop.xy) / max(uHoop.zw, vec2(1.))));
      vec3 base = uLinen * mix(1.16, .80, fade) * (.95 + .10 * vn(p * .0035 + 5.));
      vec3 thread = base * (.90 + .20 * id) * (.94 + .10 * slub) * (.96 + .06 * fibre);
      thread = mix(thread * vec3(.92, .97, 1.06), thread * vec3(1.08, 1.05, .98), warp);   // Kette und Schuss leicht verschieden
      float pit = smoothstep(-.30 * uPitch, -.02 * uPitch, h);
      alb = lin(thread) * mix(.20, 1., info.w) * mix(.58, 1., pit);
      float lod = smoothstep(.085, .34, pxw / uPitch);
      N = normalize(mix(N, vec3(0., 0., 1.), lod)); alb = mix(alb, lin(base) * .84, lod);
      if (uHoop.z > 1.) {
        vec2 hd; float ro = hoopR(p, hd);
        if (ro > -26. && ro < 90.) far = 24.;            // die Leiste wirft einen langen Schatten
        if (ro > FW) {                                    // ausserhalb liegt der Stoff locker
          float w1 = vn(p * .006 + 3.), w2 = vn(p * .013 + 9.);
          vec2 g = vec2(vn(p * .006 + vec2(.05, 0.) + 3.) - w1, vn(p * .006 + vec2(0., .05) + 3.) - w1) * 3.;
          N = normalize(N + vec3(g, 0.)); alb *= .95 + .06 * w2;
        }
      }
      vec4 ink = textureLod(uInk, uv, 0.);
      if (ink.a > .002) { vec3 ic = ink.rgb / ink.a; float ch = min(ink.a, 1.) * (.62 + .30 * info.w * pit); alb = mix(alb, lin(ic), ch * .82); }   // Kreide bleibt auf den Faeden liegen
      spec = .05; rough = 14.;
      // Saum: umgeschlagen und mit goldenem Garn abgesteppt
      float ci = -cd;
      if (ci < 27.) {
        vec2 dq = abs(p - uCloth.xy) - uCloth.zw; bool sx = dq.x > dq.y; float al = sx ? p.y : p.x;
        float fold = smoothstep(22., 20., ci);
        h += 1.2 * fold; alb *= mix(1., 1.10, fold) * (1. - .30 * smoothstep(1.6, 0., abs(ci - 21.)));
        float ph = fract(al / 12.);
        if (abs(ci - 11.) < 1.8 && ph < .64) {
          float q = (ci - 11.) / 1.8, u2 = (ph / .64) * 2. - 1.;
          alb = lin(vec3(.92, .76, .40)) * (.85 + .15 * sqrt(max(0., 1. - q * q)));
          N = normalize(vec3((sx ? vec2(q * .8, u2 * u2 * u2 * .7) : vec2(u2 * u2 * u2 * .7, q * .8)), 1.));
          h += 1.4; spec = .35; rough = 30.;
        }
      }
    } else {
      // Tischplatte: heller Stein mit feinen Sprenkeln
      float s1 = vn(p * .0038 + 11.), s2 = vn(p * .019 + 3.), s3 = vn(p * .11);
      float sp = h21(floor(p * .75));
      vec3 stone = mix(vec3(.775, .765, .745), vec3(.86, .85, .83), s1 * .65 + s2 * .35);
      stone *= 1. + .035 * (s3 - .5);
      stone = mix(stone, vec3(.50, .49, .48), .55 * step(.985, sp));
      stone = mix(stone, vec3(.93, .92, .90), .5 * step(sp, .012));
      alb = lin(stone); N = normalize(vec3((s2 - .5) * .03, (s3 - .5) * .05, 1.));
      h = -4.; spec = .10; rough = 20.;
      vec2 so = -normalize(uL.xy) * 10.;
      float cdS = clothD(p + so);
      tableShade = 1. - .58 * smoothstep(13., -7., cdS);
      alb *= 1. - .25 * smoothstep(6., 0., cd);            // Kontaktschatten an der Stoffkante
    }
  }
  float href = max(h, 0.);                        // der Stoff liegt fuer Schatten auf Hoehe 0
  float sh = shadow(p, href, far) * tableShade;
  float ao = 1. - .85 * contact(p, href);
  float fsh = textureLod(uFsh, uv, 0.).r;
  sh *= 1. - fsh;
  vec3 V = vec3(0., 0., 1.), H = normalize(uL + V);
  float diff = max(dot(N, uL), 0.);
  vec3 amb = vec3(.47, .49, .54), sun = vec3(1.08, 1.02, .90);
  vec3 c = alb * (amb * ao * (1. - .25 * fsh) + sun * diff * sh);
  if (metal > .5) {
    vec3 T = vec3(cos(ta), sin(ta), 0.);
    // das Licht ist eine grosse Flaeche schraeg ueber dem Rahmen: der Glanz wandert die Leiste entlang
    vec3 Lm = normalize(vec3(uHoop.xy + uHoop.zw * vec2(-.5, -1.2), 1500.) - vec3(p, h));
    // der Blick kommt von der Kamera: so wandert der Glanz mit ihr mit und ist auch im Makro im Bild
    vec3 Vm = normalize(vec3(uCam.xy - p, 1500. / uCam.z));
    vec3 Hm = normalize(Lm + Vm);
    float th = dot(T, Hm); float nh = max(dot(N, Hm), 0.);
    float sA = pow(max(0., 1. - th * th), 40.) * pow(nh, 8.);
    float sB = pow(max(0., 1. - th * th), 6.) * pow(nh, 3.);          // breiter, matter Schimmer der gebuersteten Flaeche
    float dm = max(dot(N, Lm), 0.);
    c = alb * (amb * ao * .62 + sun * dm * sh * .46);
    c += sun * alb * (sA * 2.3 + sB * .55) * sh + sun * vec3(1., .95, .85) * pow(nh, 90.) * .5 * sh;
  }
  if (aniso > 0.) {
    vec3 T = vec3(cos(ta), sin(ta), 0.);
    float th = dot(T, H); float s1 = pow(max(0., 1. - th * th), 34.) * pow(max(dot(N, H), 0.), 2.5);
    c += sun * s1 * aniso * sh * mix(alb, vec3(1.), .42) * 1.05;
  }
  if (spec > 0.) c += sun * spec * pow(max(dot(N, H), 0.), rough) * sh;
  c *= uExposure;
  o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
  if (uDebug > .5) o = vec4(vec3(uDebug < 1.5 ? sh : uDebug < 2.5 ? ao : uDebug < 3.5 ? h * .2 + .5 : fsh), 1.);
}`;

const FS_OUT = `#version 300 es
precision highp float;
uniform sampler2D uLit; uniform vec2 uRes; uniform float uFrame, uGrain, uVig;
out vec4 o;
${NOISE}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = textureLod(uLit, uv, 0.).rgb;
  vec2 q = (uv - .5) * vec2(1., .80);
  c *= 1. - uVig * smoothstep(.30, .78, length(q));
  c = mix(c, c * c * (3. - 2. * c), .30);
  c += (h21(gl_FragCoord.xy + uFrame * 17.13) - .5) * uGrain;
  o = vec4(c, 1.);
}`;

export const SH = { VS_FULL, VS_STITCH, FS_GBUF, FS_INK, VS_FLOAT, FS_FLOAT_SHADOW, FS_FLOAT, FS_LIGHT, FS_OUT };
