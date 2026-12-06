// Plane geometry for the model, in centimetres on the base plate: points are [x, z]. Polygons are
// lists of points, counter-clockwise or not; the clipping by a half-plane keeps convex polygons
// convex, and the ear cutter fills any simple polygon with triangles (a country too).

/** Signed area (positive when the points run x → z, i.e. counter-clockwise seen from below). */
export function area(P) {
  let s = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += (P[j][0] - P[i][0]) * (P[j][1] + P[i][1]);
  return s / 2;
}
export const absArea = P => Math.abs(area(P));

export function centroid(P) {
  let a = 0, x = 0, z = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const f = P[j][0] * P[i][1] - P[i][0] * P[j][1];
    a += f; x += (P[j][0] + P[i][0]) * f; z += (P[j][1] + P[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) return P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  return [x / (3 * a), z / (3 * a)];
}

export function perimeter(P) {
  let s = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
  return s;
}

/** The part of P where n · p >= c (Sutherland-Hodgman against one line). */
export function clipHalf(P, n, c) {
  const out = [], inside = p => n[0] * p[0] + n[1] * p[1] - c;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], da = inside(a), db = inside(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out.length >= 3 ? dedupe(out) : [];
}
export function dedupe(P, eps = 1e-6) {
  const out = [];
  for (const p of P) { const q = out[out.length - 1]; if (!q || Math.abs(q[0] - p[0]) > eps || Math.abs(q[1] - p[1]) > eps) out.push(p); }
  if (out.length > 1) { const a = out[0], b = out[out.length - 1]; if (Math.abs(a[0] - b[0]) <= eps && Math.abs(a[1] - b[1]) <= eps) out.pop(); }
  return out;
}

/** A convex polygon moved inwards by d on every side; null when it would vanish. */
export function inset(P, d) {
  const s = Math.sign(area(P)) || 1, n = P.length, L = [];
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    // the inward normal: to the left of a → b when the area is positive
    const nx = -dz / l * s, nz = dx / l * s;
    L.push({ p: [a[0] + nx * d, a[1] + nz * d], d: [dx / l, dz / l] });
  }
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const A = L[(i + L.length - 1) % L.length], B = L[i];
    const den = A.d[0] * B.d[1] - A.d[1] * B.d[0];
    if (Math.abs(den) < 1e-9) { out.push(B.p); continue; }
    const t = ((B.p[0] - A.p[0]) * B.d[1] - (B.p[1] - A.p[1]) * B.d[0]) / den;
    out.push([A.p[0] + A.d[0] * t, A.p[1] + A.d[1] * t]);
  }
  if (out.length < 3 || Math.sign(area(out)) !== s || absArea(out) < 1e-3) return null;
  // every side must still run the way it ran: otherwise a corner went through
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    if ((b[0] - a[0]) * L[i].d[0] + (b[1] - a[1]) * L[i].d[1] <= 0) return null;
  }
  return out;
}

/** Whether p is inside P (even-odd). */
export function inside(P, p) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Triangles (index triples) filling a simple polygon, by cutting ears. */
export function triangulate(P) {
  const n = P.length;
  if (n < 3) return [];
  const idx = [...Array(n).keys()];
  if (area(P) < 0) idx.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const tris = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = P[ia], b = P[ib], c = P[ic];
      if (cross(a, b, c) <= 1e-12) continue;
      let ok = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        const p = P[j];
        if (cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0) { ok = false; break; }
      }
      if (!ok) continue;
      tris.push([ia, ib, ic]); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
  return tris;
}

/** A rectangle of half sizes hu, hv round c, its sides along the unit vector e and its normal. */
export function rect(c, e, hu, hv) {
  const n = [-e[1], e[0]];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + e[0] * a * hu + n[0] * b * hv, c[1] + e[1] * a * hu + n[1] * b * hv]);
}

/** The unit direction of P's longest side. */
export function longest(P) {
  let best = 0, e = [1, 0];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > best) { best = l; e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  }
  return e;
}

/** How far P reaches along e: [min, max] of e · p. */
export function extent(P, e) {
  let lo = Infinity, hi = -Infinity;
  for (const p of P) { const s = p[0] * e[0] + p[1] * e[1]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
  return [lo, hi];
}
