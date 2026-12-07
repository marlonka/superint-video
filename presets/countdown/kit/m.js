// Small maths for the launch: scalars, 3-vectors, 4 × 4 matrices (column-major, as WebGL wants
// them), smooth curves through keys, and a hash in place of random numbers. Pure functions.

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 3);
export const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

/** Column-major 4 × 4 matrices. */
export const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  },
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far);
    return o;
  },
  identity() { const o = new Float32Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  /** Turn by a about z, then move by p: the vehicle leaning over as it climbs. Returns [m, inverse]. */
  poseZ(p, a) {
    const c = Math.cos(a), s = Math.sin(a), m = new Float32Array(16), i = new Float32Array(16);
    m[0] = c; m[1] = s; m[4] = -s; m[5] = c; m[10] = 1; m[15] = 1; m[12] = p[0]; m[13] = p[1]; m[14] = p[2];
    i[0] = c; i[1] = -s; i[4] = s; i[5] = c; i[10] = 1; i[15] = 1;
    i[12] = -(c * p[0] + s * p[1]); i[13] = -(-s * p[0] + c * p[1]); i[14] = -p[2];
    return [m, i];
  },
  /** A view matrix from the camera's basis (right, up, forward) and eye. */
  view(eye, right, up, fwd) {
    const o = new Float32Array(16);
    o[0] = right[0]; o[4] = right[1]; o[8] = right[2]; o[12] = -v3.dot(right, eye);
    o[1] = up[0]; o[5] = up[1]; o[9] = up[2]; o[13] = -v3.dot(up, eye);
    o[2] = -fwd[0]; o[6] = -fwd[1]; o[10] = -fwd[2]; o[14] = v3.dot(fwd, eye);
    o[15] = 1;
    return o;
  },
};

/** Catmull-Rom through keys [[t, ...values]] at time t (clamped at the ends, uniform in time). */
export function keyed(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const h = k2[0] - k1[0], u = (t - k1[0]) / h, u2 = u * u, u3 = u2 * u;
  const out = [];
  for (let j = 1; j < k1.length; j++) {
    // tangents scaled to the segment length so uneven keys do not overshoot
    const m1 = i > 0 ? (k2[j] - k0[j]) / (k2[0] - k0[0]) * h : (k2[j] - k1[j]);
    const m2 = i + 2 < n ? (k3[j] - k1[j]) / (k3[0] - k1[0]) * h : (k2[j] - k1[j]);
    out.push((2 * u3 - 3 * u2 + 1) * k1[j] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[j] + (u3 - u2) * m2);
  }
  return out;
}

/** Hex colour → [r, g, b] in 0..1 (sRGB). */
export const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/** Hex colour with alpha → css rgba(). */
export const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${clamp(a)})`; };
/** Mixes two hex colours. */
export function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round((v + (B[i] - v) * clamp(t)) * 255).toString(16).padStart(2, '0')).join('');
}
export const shadeHex = (h, k) => (k >= 0 ? mixHex(h, '#ffffff', k) : mixHex(h, '#000000', -k));
