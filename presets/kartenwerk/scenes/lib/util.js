// Small pure helpers. Nothing here touches the DOM, so the tools in tools/ can import it too.

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
/** 0 before `from`, 1 after `to`, smoothstep between. */
export const ramp = (v, from, to) => smooth((v - from) / (to - from || 1));

/** A stable float in [0, 1) from a string or number seed and an index. No state. */
export function rnd(seed, i = 0) {
  let h = 2166136261 ^ (i * 374761393);
  const s = String(seed);
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** A stable float in [-1, 1). */
export const rnd2 = (seed, i = 0) => rnd(seed, i) * 2 - 1;

/** Smooth 1D value noise in [-1, 1], period-free, from a seed. */
export function noise(seed, x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(rnd2(seed, i), rnd2(seed, i + 1), u);
}

/** Everything in this look is shot on twos: the frame an animation is evaluated at. */
export const twos = frame => Math.floor(frame / 2) * 2;
/** The slot of the boil: paper and ink change their jitter every 8 frames. */
export const boilSlot = frame => Math.floor(frame / 8);

/**
 * The slap a paper piece arrives with, on twos: 1.1, .98, 1. Returns null before `at`.
 * `lift` is how far the piece is still above the paper (1 on the first step, 0 once it lies).
 */
export function slap(frame, at) {
  const n = twos(frame) - twos(at);
  if (n < 0) return null;
  if (n < 2) return { scale: 1.1, lift: 1 };
  if (n < 4) return { scale: .98, lift: 0 };
  return { scale: 1, lift: 0 };
}

/** The boil of one piece in one slot: a small offset in px and a turn in degrees. */
export function boil(id, frame, px = 1.5, deg = .4) {
  const s = boilSlot(frame);
  return { x: rnd2(id + 'x', s) * px, y: rnd2(id + 'y', s) * px, a: rnd2(id + 'a', s) * deg };
}

/** A point on a polyline at a fraction of its length. Returns [x, y, angle]. */
export function along(points, t) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < points.length; i++) { const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); seg.push(d); total += d; }
  let want = clamp(t) * total;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? want / seg[i] : 0, a = points[i], b = points[i + 1];
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    want -= seg[i];
  }
  return [points[0][0], points[0][1], 0];
}

/** A quadratic curve from a to b as a polyline; `bend` is the height of the bow as a share of the distance (positive bows to the left of the direction of travel, which is up on a west-to-east line). */
export function bow(a, b, bend = .18, steps = 48) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const c = [mx + dy * bend * 2, my - dx * bend * 2];
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** A Catmull-Rom spline through points, as a polyline. */
export function spline(points, steps = 14) {
  if (points.length < 3) return points.slice();
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([
        .5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
