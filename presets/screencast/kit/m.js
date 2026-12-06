// Small maths for the screencast: clamping, easing, springs, hashing and noise.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const outCubic = t => { const u = 1 - clamp(t); return 1 - u * u * u; };
export const inOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const outBack = (t, s = 1.6) => { t = clamp(t); const u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
/** A damped spring from 0 to 1, t seconds after it was let go (w: stiffness, z: damping). */
export const spring = (t, w = 14, z = .55) => {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
};
/** The ease of a hand on a mouse: it starts gently, travels fast and settles slowly into place. */
export const weighted = u => { u = clamp(u); const a = 6.5, n = 1 - (1 + a) * Math.exp(-a); return (1 - (1 + a * u) * Math.exp(-a * u)) / n; };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const hash2 = (a, b) => hash(a * 12.9898 + b * 78.233);
/** Smooth noise in one dimension, -1..1. */
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i), hash(i + 1), u) * 2 - 1; }
/** A seeded generator: the same sequence for the same seed. */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
