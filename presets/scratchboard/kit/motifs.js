/**
 * scratchboard motifs: what is scratched out of the black, each built as groups of strokes on a
 * board (knife.js) and, where it stands in front of something, its `mass`: the rings a near
 * silhouette paints black so that what lies behind it is hidden.
 *
 * Every builder takes its place and size in board pixels and returns what a scene needs: the
 * names of its stroke groups (to `cut` them in order), its mass and its ink shapes. Nothing here
 * copies a known picture: the moon, the ridges, the water, the trees, the owl, the geese and the
 * stones are drawn from their geometry and lit the way a scratchboard artist lights anything:
 * strokes along the form, wider where it is brighter, a rim of light along the edge toward the
 * moon, flecks where the light gives out.
 */
import { Region, TONE, flow, contour, stipple, outline, stroke, clipLines, runsOf, widthAt, resample, spline, ellipsePts, bbox, rng, vn, clamp, lerp, smooth, TAU, mkLine, mkDot } from './knife.js';

// ---------------------------------------------------------------- curves

/** Points along f(t), t from 0 to 1 (n + 1 of them). */
export function curveOf(f, n = 64) { const out = []; for (let i = 0; i <= n; i++) out.push(f(i / n)); return out; }
/** Marks lines with `k` (a number, or a function of the line): their place in a scratching order. */
export const tag = (lines, key) => { for (const L of lines) L.k = typeof key === 'function' ? key(L) : key; return lines; };
const fbm = (x, y, s = 0) => vn(x, y, s) * 0.5 + vn(x * 2.03 + 5.2, y * 2.03 + 1.3, s) * 0.3 + vn(x * 4.1 + 2.7, y * 4.1 + 8.1, s) * 0.2;
const nrm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
/** Light from the upper left as a unit vector toward the light (screen y down). */
export const LIT = nrm([-0.62, -0.78]);

/**
 * Strokes along a polyline `pts` whose width follows `light(x, y, i)` (0 none … 1 widest): one
 * stroke broken into runs where the light gives out. `wMax` the widest (px), `thr` the least
 * light that shows.
 */
export function along(pts, light, { thr = 0.08, wMin = 0.35, wMax = 1.8, gamma = 1, taper = 8, swell = 0.25, keep = null, out = [] } = {}) {
  runsOf(pts, pts.map(([x, y], i) => (keep && !keep(x, y) ? 0 : widthAt(light(x, y, i), { thr, wMin, wMax, gamma }))), out, { taper, swell });
  return out;
}

// ---------------------------------------------------------------- the moon

/** A ring of radius rr round (cx, cy) as points from a0, running on past its start by `over` px so a stroke along it shows no seam. */
const ringPts = (cx, cy, rr, a0, over = 10) => { const m = Math.max(24, Math.ceil((TAU * rr) / 2)), end = TAU + over / Math.max(rr, 1), pts = []; for (let i = 0; i <= Math.ceil(m * end / TAU); i++) { const a = a0 + Math.min(end, (i / m) * TAU); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return pts; };

/** How much the moon's light adds to the sky at distance d from the centre of a moon of radius R. */
export const moonGlow = (d, R) => { const e = Math.max(0, d - R); return 0.5 * Math.exp(-e / (0.45 * R)) + 0.3 * Math.exp(-e / (2.2 * R)); };
/** How much of the sky's stroke is left at distance d from the moon: none at its limb, all beyond its halo (k·R). */
const skyFrom = (d, R, k) => smooth(R * 1.03, R * k, d);

/**
 * A full moon at (cx, cy), radius R: its disc in close rings that widen until they nearly merge
 * (the maria where they stay thin), a few craters, a bright rim, and a halo of broken rings out
 * to about `halo`·R that thin and break as they go. Groups `${id}-disc`, `-halo`. Returns {groups,
 * glow: [cx, cy, R], halo} (pass glow and halo to `sky`).
 */
export function moon(P, { cx, cy, R, sp = 3, halo = 1.32, id = 'moon', seed = 'moon' } = {}) {
  const r = rng(seed), so = r() * 40;
  const craters = Array.from({ length: 4 }, () => { const a = r() * TAU, d = Math.sqrt(r()) * 0.75; return [cx + Math.cos(a) * d * R, cy + Math.sin(a) * d * R, R * lerp(0.05, 0.13, r())]; });
  const light = (x, y) => {
    const nx = (x - cx) / R, ny = (y - cy) / R, d = Math.hypot(nx, ny);
    const mare = smooth(0.5, 0.66, fbm(nx * 1.6 + so, ny * 1.6, 3)) * 0.5;
    let v = 0.97 - mare - 0.22 * Math.pow(d, 4);
    for (const [kx, ky, kr] of craters) {
      const ex = (x - kx) / kr, ey = (y - ky) / kr, e = Math.hypot(ex, ey);
      if (e < 1.25) v += e < 1 ? -0.2 * clamp(ex * -LIT[0] + ey * -LIT[1] + 0.2) : 0.12 * (1.25 - e) * 4 * clamp(-(ex * -LIT[0] + ey * -LIT[1]));
    }
    return clamp(v);
  };
  const disc = [];
  for (let rr = sp * 0.6; rr < R * 0.985; rr += sp) {
    const pts = ringPts(cx, cy, rr, r() * TAU);
    along(pts, light, { thr: 0.12, wMin: 0.4, wMax: sp * 0.92, gamma: 0.8, taper: 4, swell: 0.05, out: disc });
  }
  // the limb: a bright line all round, thinner on the far side
  const limb = []; for (let i = 0; i <= 360; i++) { const a = (i / 360) * TAU; limb.push([cx + Math.cos(a) * R * 0.992, cy + Math.sin(a) * R * 0.992]); }
  along(limb, x => 0.9, { thr: 0, wMin: sp * 0.5, wMax: sp * 0.5, taper: 0, swell: 0, out: disc });
  // the halo: rings from just outside the limb, as bright as the sky's glow at the same distance,
  // breaking up more and more as they go out while the sky's level strokes come in over them
  const hal = [];
  for (let rr = R + sp * 1.1, k = 0; rr < R * halo; rr += sp * (1.05 + 0.6 * ((rr - R) / (R * (halo - 1)))), k++) {
    const pts = ringPts(cx, cy, rr, r() * TAU), f = clamp((rr - R) / (R * (halo - 1))), ph = r() * 10;
    along(pts, (x, y, i) => (moonGlow(rr, R) + 0.12) * (1 - skyFrom(rr, R, halo)) * smooth(0.1 + 0.35 * f, 0.3 + 0.35 * f, vn(i * 0.05 + ph, k, 2) + 0.3),
      { thr: 0.08, wMin: 0.35, wMax: sp * 0.62, gamma: 1.1, taper: 10, swell: 0.3, out: hal });
  }
  P.add(`${id}-disc`, disc); P.add(`${id}-halo`, hal);
  return { groups: [`${id}-disc`, `${id}-halo`], glow: [cx, cy, R], halo };
}

/**
 * The sun on the horizon at (cx, cy), radius R: close rings, all of them bright, thinning only at
 * the limb. Group `${id}` in the amber ink (ink 1).
 */
export function sun(P, { cx, cy, R, sp = 3, id = 'sun', seed = 'sun' } = {}) {
  const r = rng(seed), out = [];
  for (let rr = sp * 0.6; rr < R; rr += sp) {
    const pts = ringPts(cx, cy, rr, r() * TAU);
    along(pts, () => 0.98 - 0.35 * Math.pow(rr / R, 6), { thr: 0.1, wMin: 0.4, wMax: sp * 0.95, taper: 4, swell: 0.05, out });
  }
  P.add(id, out, { ink: 1 });
  return { groups: [id], glow: [cx, cy, R] };
}

// ---------------------------------------------------------------- the sky

/**
 * A night sky over box [x0, y0, x1, y1]: long level strokes, a little wavy and broken, wider
 * toward the horizon at the box's foot and round the moon's glow [cx, cy, R] (they give way to
 * its halo, `halo` as `moon` returns it), stars as flecks where it is darkest. `keep(x, y)` may refuse places. Group `${id}`
 * (and `${id}-stars`).
 */
export function sky(P, { box, glow = null, halo = 0, sp = 3.4, id = 'sky', seed = 'sky', stars = 60, keep = null, low = 0.42, high = 0.06 } = {}) {
  const [x0, y0, x1, y1] = box, r = rng(seed), out = [], st = [];
  const light = (x, y) => {
    let v = lerp(high, low, Math.pow(clamp((y - y0) / (y1 - y0)), 1.8));
    if (glow) v += moonGlow(Math.hypot(x - glow[0], y - glow[1]), glow[2]);
    return clamp(v + (vn(x * 0.004, y * 0.02, 4) - 0.5) * 0.12);
  };
  const ok = (x, y) => (!keep || keep(x, y)) && (!glow || Math.hypot(x - glow[0], y - glow[1]) > glow[2] * 1.03);
  const near = (x, y) => (glow ? skyFrom(Math.hypot(x - glow[0], y - glow[1]), glow[2], halo || 1.1) : 1);
  for (let y = y0 + sp * 0.5, k = 0; y < y1; y += sp * (1 + 0.12 * (vn(k * 0.3, 1, 5) - 0.5)), k++) {
    const pts = [], ph = r() * 50, amp = sp * 0.18;
    for (let x = x0 - 4; x <= x1 + 4; x += 3) pts.push([x, y + Math.sin(x * 0.006 + ph) * amp + (vn(x * 0.01, k, 6) - 0.5) * amp]);
    along(pts, (x, yy) => light(x, yy) * near(x, yy) * smooth(0.18, 0.42, vn(x * 0.0035 + ph, k * 0.7, 7) + 0.15), { thr: 0.1, wMin: 0.35, wMax: sp * 0.62, gamma: 1.2, taper: 14, swell: 0.4, keep: ok, out });
  }
  for (let i = 0; i < stars; i++) {
    const x = lerp(x0, x1, r()), y = lerp(y0, lerp(y0, y1, 0.75), Math.pow(r(), 1.4));
    if (!ok(x, y) || light(x, y) > 0.3) continue;
    const s = lerp(0.5, 1.6, Math.pow(r(), 3)) * (sp / 3.4);
    st.push(mkDot(x, y, s, s));
    if (s > 1.2) { const c = s * 3.2; st.push(...stroke([[x - c, y], [x + c, y]], { w: 0.5, w0: 1, w1: 1, taper: c, swell: 0 }), ...stroke([[x, y - c], [x, y + c]], { w: 0.5, w0: 1, w1: 1, taper: c, swell: 0 })); }
  }
  P.add(id, out); P.add(`${id}-stars`, st);
  return { groups: [id, `${id}-stars`] };
}

// ---------------------------------------------------------------- ridges and hills

/**
 * A ridge from x0 to x1: its crest at `y(x)` (a function) or made from `base`, `height` and a
 * seed (peaks of fractal noise; `jag` how rough), down to `bottom`. Strokes follow the crest at
 * growing depth below it: a bright rim on the crest, then the faces turned to the light in
 * strokes that thin with depth, the faces turned away left black. Group `${id}`. Returns {mass:
 * [ring], crest(x), groups}.
 */
export function ridge(P, { x0, x1, y = null, base, height, bottom, sp = 3.4, jag = 0.5, scale = 1, rim = 1, face = 0.8, depthK = 1, peaks = false, id = 'ridge', seed = 'ridge', keep = null } = {}) {
  const r = rng(seed), so = r() * 100, span = x1 - x0;
  // creased noise for summits: sharp where the noise crosses its middle
  const crease = (x, f, s) => 1 - Math.abs(2 * vn((x / span) * f * scale + so, s * 0.37, 11 + s) - 1);
  const crest = y || (peaks
    ? x => base - height * clamp(0.06 + 0.94 * Math.pow(0.68 * crease(x, 3.4, 1) + 0.32 * crease(x, 8.5, 2), 1.7) + jag * 0.12 * (vn((x / span) * 30 * scale + so, 2, 12) - 0.5))
    : x => base - height * clamp(0.2 + 0.8 * smooth(0.28, 0.72, fbm((x / span) * 3.2 * scale + so, 0.3, 11)) + jag * 0.25 * (vn((x / span) * 14 * scale + so, 2, 12) - 0.5)));
  const ring = [];
  for (let x = x0; x <= x1; x += 4) ring.push([x, crest(x)]);
  ring.push([x1, bottom], [x0, bottom]);
  const slope = x => (crest(x + 3) - crest(x - 3)) / 6;
  const out = [], depth = (bottom - Math.min(...ring.map(p => p[1]))) * depthK;
  for (let d = sp * 0.35, k = 0; d < depth; d += sp * (1 + 0.02 * k), k++) {
    const pts = [], ph = r() * 30;
    for (let x = x0; x <= x1; x += 3) pts.push([x, crest(x) + d + (vn(x * 0.02, k, 13) - 0.5) * sp * 0.25]);
    along(pts, (x, yy) => {
      // the face toward the light (the upper left): the crest rises to the right
      const s = slope(x), facing = clamp(-s * 1.4 + 0.1), noise = vn(x * 0.03 + ph, k * 0.4, 14);
      // Keep related breaks in successive contour cuts. These seams travel
      // obliquely down a face like a scree slope in raking moonlight.
      const seam = vn((x + d * 0.61) / (sp * 5), d / (sp * 16), 51);
      const glaze = smooth(0.25, 0.72, 0.48 * noise + 0.52 * seam);
      const v = rim * Math.exp(-d / (sp * 1.85))
        + face * (0.17 + 0.83 * facing) * Math.exp(-d / (depth * 0.46)) * glaze;
      return yy > bottom ? 0 : clamp(v);
    }, { thr: 0.12, wMin: 0.35, wMax: sp * 0.6, gamma: 1.1, taper: 10, swell: 0.3, keep, out });
  }
  if (face > 0 && depth > 3 * sp) {
    // Drop tapered scratches across the contours on illuminated shoulders.
    for (let x = x0 + sp; x < x1 - sp; x += sp * (0.9 + r() * 1.3)) {
      const lit = clamp(-slope(x) + 0.2);
      if (lit < 0.18 || r() > lit * 0.8) continue;
      const len = Math.min((height ?? depth) * 0.38, depth * 0.29) * (0.32 + r() * 0.68);
      const pts = Array.from({ length: 10 }, (_, j) => {
        const d = j / 9 * len + sp * 0.8;
        return [x - d * 0.54 + vn(j / 4, x, 47) * sp, crest(x) + d];
      });
      along(pts, (a, b) => a < x0 || a > x1 || b > bottom || b < crest(a) ? 0 : face * lit,
        { thr: 0.15, wMin: 0.3, wMax: sp * 0.41, taper: sp * 2, swell: 0.24, keep, out });
    }
  }
  P.add(id, out);
  return { mass: [ring], crest, groups: [id] };
}

// ---------------------------------------------------------------- water

/**
 * Still water in box [x0, y0, x1, y1] seen from above its surface: level strokes that space out
 * toward the viewer, broken into ripples; under the moon at `mx` a path of long bright strokes
 * that widens toward the viewer, glitter at its edges. Group `${id}` (and `${id}-glitter`).
 */
export function water(P, { box, mx, sp = 3.4, path = 0.08, id = 'water', seed = 'water', keep = null, base = 0.12 } = {}) {
  const [x0, y0, x1, y1] = box, r = rng(seed), out = [], gl = [];
  for (let y = y0 + sp * 0.4, k = 0; y < y1; k++) {
    const f = (y - y0) / (y1 - y0), half = (x1 - x0) * path * (0.35 + 1.6 * f), pts = [], ph = r() * 40;
    for (let x = x0; x <= x1; x += 3) pts.push([x, y + Math.sin(x * 0.02 + ph) * sp * 0.12 * (1 + f)]);
    along(pts, (x, yy) => {
      const dx = Math.abs(x - mx) / half, inPath = Math.exp(-dx * dx * 1.6), rip = vn(x * (0.012 / (0.4 + f)) + ph, k * 0.5, 15);
      return clamp(base * (0.6 + f) * smooth(0.45, 0.75, rip) + 0.9 * inPath * smooth(0.25, 0.55, rip));
    }, { thr: 0.1, wMin: 0.35, wMax: sp * (0.45 + 0.35 * f), gamma: 1, taper: 8 + 10 * f, swell: 0.4, keep, out });
    // glitter: short flecks at the path's edges
    for (let i = 0; i < 3 + f * 6; i++) {
      const x = mx + (r() - 0.5) * half * 3.2, d = Math.abs(x - mx) / half;
      if (d < 0.6 || r() > Math.exp(-d * 0.6)) continue;
      const l = sp * (1 + 2.5 * f) * (0.5 + r());
      gl.push(...stroke([[x - l, y], [x + l, y]], { w: sp * (0.3 + 0.25 * f), w0: 1, w1: 1, taper: l, swell: 0.5 }));
    }
    y += sp * (0.85 + 1.9 * f * f);
  }
  P.add(id, out); P.add(`${id}-glitter`, keep ? clipLines(gl, keep) : gl);
  return { groups: [id, `${id}-glitter`] };
}

// ---------------------------------------------------------------- trees

/**
 * A conifer standing at (x, base), `h` tall, `w` wide at its foot: a black silhouette in tiers
 * of drooping branches, its edge toward the light (the left, `lit` −1; the right, 1) rimmed with
 * short strokes and needle flicks. Returns {mass: [ring], lines} (add the lines to a group).
 */
export function pine(P, { x, base, h, w, sp = 3, lit = -1, rimK = 1, seed = 'pine' } = {}) {
  const r = rng(seed), tiers = Math.max(6, Math.round(h / (w * 0.22))), left = [], right = [], T = [];
  const trunkW = w * 0.05, top = base - h;
  left.push([x - trunkW, base]);
  right.push([x + trunkW, base]);
  // tiers from the foot up: each a drooping skirt of branches, its tips ragged
  for (let i = tiers - 1; i >= 0; i--) {
    const f = (i + 1) / tiers, ty = top + h * 0.04 + (h * 0.9) * (i / tiers), tyN = top + h * 0.04 + (h * 0.9) * ((i + 1) / tiers);
    const half = w * 0.5 * (0.12 + 0.88 * Math.pow(f, 0.9)) * (0.85 + 0.3 * r());
    T.push([ty, tyN, half]);
    for (const [sg, arr] of [[-1, left], [1, right]]) {
      arr.push([x + sg * half * 0.25, tyN - (tyN - ty) * 0.05]);
      arr.push([x + sg * half * (0.95 + 0.1 * r()), tyN + (tyN - ty) * 0.25]);
      arr.push([x + sg * half * 0.7, tyN - (tyN - ty) * 0.2]);
      arr.push([x + sg * half * 0.82, tyN - (tyN - ty) * 0.1 + r() * 2]);
      arr.push([x + sg * half * 0.35, ty + (tyN - ty) * 0.35]);
    }
  }
  const tip = [x + (r() - 0.5) * 2, top];
  const ring = [...left, tip, ...right.slice().reverse()];
  // the rim: strokes along the edge toward the light, broken at every branch
  const lines = [], side = lit < 0 ? left : right;
  const edge = resample([...side.slice().reverse().slice(0, -1), tip].reverse(), 2);
  const span = bbox([ring]);
  along(edge, (px, py) => {
    const f = (py - top) / h;
    return clamp(rimK * (0.95 - 0.5 * f) * smooth(0.25, 0.5, vn(px * 0.05, py * 0.05, 16)) * smooth(0.12, 0.45, Math.abs(px - x) / (w * 0.5 * (0.15 + 0.85 * f))));
  }, { thr: 0.1, wMin: 0.35, wMax: sp * 0.55, taper: 5, swell: 0.2, out: lines });
  // Etch each tier with a cluster of snow-bright tips, leaving a dark trunk.
  for (const [ty, next, half] of T) {
    for (let j = 0; j < 5; j++) {
      const reach = half * (0.33 + 0.095 * j);
      const tipY = lerp(ty, next, 0.38 + 0.14 * j);
      const start = [x + lit * reach * 0.72, tipY - sp * (1 + r())];
      const tip = [x + lit * reach, tipY];
      if (rimK > 0) lines.push(...stroke([start, tip], { w: sp * rimK * 0.31, w0: 0.25, w1: 1, taper: 1.3, swell: 0.1 }));
    }
  }
  // needle flicks just inside the lit edge
  for (let i = 0; i < h / 6; i++) {
    const p = edge[Math.floor(r() * edge.length)], f = (p[1] - top) / h, a = (lit < 0 ? Math.PI : 0) + (r() - 0.5) * 0.9;
    const len = sp * lerp(1.5, 3.2, r()), inx = p[0] - lit * len * 0.9, iny = p[1] + (r() - 0.3) * 2;
    if (r() > 0.85 - 0.4 * f) continue;
    lines.push(...stroke([[inx, iny], [inx + Math.cos(a) * len * 0.15 + lit * len * 0.85, iny - len * 0.12]], { w: sp * 0.32, w0: 0.4, w1: 1, taper: 2, swell: 0.1 }));
  }
  // every tier's skirt: strokes drooping from the trunk out to its tips, brightest at the tips on
  // the lit side, a single thin one on the far side
  const Rp = new Region([ring], { cell: 1 });
  for (const [ty, tyN, half] of T) {
    const th = tyN - ty;
    for (const sg of [-1, 1]) {
      const lt = sg === Math.sign(lit || -1), nS = lt ? Math.max(2, Math.min(4, Math.round(th / (sp * 1.1)))) : 1;
      for (let j = 0; j < nS; j++) {
        const dy = j * sp * 1.05, ph = r() * 9;
        const pts = spline([[x + sg * half * 0.06, ty + th * 0.45 + dy * 0.5], [x + sg * half * 0.5, tyN - th * 0.1 + dy], [x + sg * half * 0.92, tyN + th * 0.2 + dy * 0.7]], 2);
        along(pts, (px, py, k) => (lt ? 0.9 : 0.4) * rimK * smooth(0.05, 0.85, k / pts.length) * (1 - 0.22 * j) * smooth(0.15, 0.45, vn(px * 0.06 + ph, py * 0.06, 17) + 0.15),
          { thr: 0.14, wMin: 0.3, wMax: sp * 0.45, taper: 4, swell: 0.25, keep: (px, py) => Rp.inside(px, py), out: lines });
      }
      // needles: short flicks hanging from the skirt, thicker toward the lit tips
      const m = Math.max(3, Math.round(half / (sp * 1.3)));
      for (let j = 0; j < m; j++) {
        const t = lerp(0.2, 0.95, (j + r()) / m), px = x + sg * half * lerp(0.06, 0.92, t), py = lerp(ty + th * 0.45, tyN + th * 0.2, t * t) - r() * th * 0.55;
        const v = (lt ? 0.85 : 0.3) * rimK * t * (0.7 + 0.3 * r()), len = sp * lerp(1.6, 3.4, r()), a = Math.PI / 2 - sg * lerp(0.5, 1.0, r());
        if (!Rp.inside(px, py) || r() > 0.4 + 0.6 * t) continue;
        const q = [[px, py], [px + Math.cos(a) * len, py + Math.sin(a) * len]];
        runsOf(q, [widthAt(v, { thr: 0.12, wMin: 0.3, wMax: sp * 0.42 }), widthAt(v, { thr: 0.12, wMin: 0.3, wMax: sp * 0.42 }) * 0.5], lines, { taper: len * 0.4, swell: 0.2, minLen: 1 });
      }
    }
  }
  return { mass: [ring], lines, box: span };
}

// ---------------------------------------------------------------- the owl

/**
 * An eagle-owl perched, facing us, its feet at (cx, cy), `H` tall from its ear tufts to its tail:
 * lit from the upper left. Its facial discs are fine strokes radiating from the eyes inside a
 * dark rim; the eyes are amber with black pupils and a fleck of light; the brows pale strokes in
 * a V over the beak; the breast short strokes falling down the body, broken by dark streaks;
 * the wings folded at its sides in rows of feathers; a rim of light along its left edge. Groups
 * `${id}-rim`, `-face`, `-brow`, `-body`, `-wing`, `-eyes` (amber), `-feet`. Returns {mass,
 * groups, eyes: [[x, y, r], …]}.
 */
export function owl(P, { cx, cy, H, sp = 3, id = 'owl', seed = 'owl' } = {}) {
  const r = rng(seed), u = H;
  const bodyC = [cx, cy - 0.3 * u], brx = 0.255 * u, bry = 0.295 * u;
  const headC = [cx, cy - 0.695 * u], hrx = 0.24 * u, hry = 0.175 * u;
  const eyes = [-1, 1].map(s => [cx + s * 0.09 * u, cy - 0.69 * u, 0.043 * u]);
  // the silhouette: an egg of a body, a broad head, feathered ear tufts, the tail below the feet
  const eggAt = a => { const c = Math.cos(a), s = Math.sin(a), k = s > 0 ? 1 + 0.12 * s : 1; return [bodyC[0] + c * brx * k, bodyC[1] + s * bry]; };
  const egg = curveOf(t => eggAt(t * TAU), 120);
  const head = curveOf(t => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a), flat = s < 0 ? 0.86 : 1; return [headC[0] + c * hrx, headC[1] + s * hry * flat]; }, 100);
  // a tuft: a feather bundle leaning out, its outer edge ragged
  const tuftPts = sg => {
    const b0 = [cx + sg * 0.115 * u, cy - 0.835 * u], b1 = [cx + sg * 0.195 * u, cy - 0.8 * u], tip = [cx + sg * 0.25 * u, cy - 0.985 * u];
    // the edges serrated: feather tips standing out of the bundle
    const saw = (t, k) => Math.pow((t * k) % 1, 1.6) * Math.sin(t * Math.PI) * 0.022 * u;
    const outer = curveOf(t => [lerp(b1[0], tip[0], t) + sg * Math.sin(t * Math.PI) * 0.018 * u + sg * saw(t, 5), lerp(b1[1], tip[1], t)], 40);
    const inner = curveOf(t => [lerp(tip[0], b0[0], t) - sg * Math.sin(t * Math.PI) * 0.03 * u - sg * saw(t, 4) * 0.6, lerp(tip[1], b0[1], t) + Math.sin(t * Math.PI) * 0.015 * u], 40);
    return { ring: [...outer, ...inner], tip, b0, b1 };
  };
  const tufts = [tuftPts(-1), tuftPts(1)];
  const tail = [[cx - 0.07 * u, cy - 0.04 * u], [cx, cy + 0.12 * u], [cx + 0.07 * u, cy - 0.04 * u]];
  const neck = [[cx - 0.2 * u, cy - 0.63 * u], [cx + 0.2 * u, cy - 0.63 * u], [cx + 0.195 * u, cy - 0.5 * u], [cx - 0.195 * u, cy - 0.5 * u]];
  const mass = [egg, head, tufts[0].ring, tufts[1].ring, tail, neck];
  const Rall = new Region([], { cell: 1, box: bbox(mass, 4), draw: g => { g.beginPath(); for (const m of mass) { g.moveTo(m[0][0], m[0][1]); for (const p of m) g.lineTo(p[0], p[1]); g.closePath(); } g.fill('nonzero'); } });
  // light: a round bird lit from the upper left, with the reflected light on the far rim
  const shapeL = (x, y) => {
    const inHead = y < cy - 0.56 * u, c = inHead ? headC : bodyC, rx = inHead ? hrx * 1.05 : brx * 1.05, ry = inHead ? hry * 1.3 : bry * 1.05;
    const nx = (x - c[0]) / rx, ny = (y - c[1]) / ry, d2 = Math.min(0.98, nx * nx + ny * ny), nz = Math.sqrt(1 - d2);
    return clamp(0.3 + 0.9 * Math.max(0, -nx * 0.62 - ny * 0.5 + nz * 0.5));
  };
  const discR = 0.128 * u, inDisc = (x, y) => eyes.some(([ex, ey]) => Math.hypot(x - ex, (y - ey) * 1.05) < discR) && y > cy - 0.84 * u;
  const offEye = (x, y) => !eyes.some(([qx, qy, qr]) => Math.hypot(x - qx, y - qy) < qr * 1.15);
  // ---- the facial discs: strokes radiating from each eye, fading toward the dark rim
  const face = [];
  for (const [ex, ey, er] of eyes) {
    const n = 64;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.04, pts = [];
      for (let q = er * 1.25; q < discR * 1.02; q += 1.5) pts.push([ex + Math.cos(a) * q, ey + Math.sin(a) * q * 0.96]);
      along(pts, (x, y, j) => { const f = j / pts.length; return clamp((0.35 + 0.6 * shapeL(x, y)) * (1 - 0.75 * smooth(0.78, 1, f))); }, { thr: 0.12, wMin: 0.3, wMax: sp * 0.42, taper: 6, swell: 0.3, keep: offEye, out: face });
    }
  }
  // ---- the brows: a V of pale feathers from beside the beak up over each eye toward the tufts,
  // short strokes laid along it, the band widening as it goes; the beak
  const brow = [];
  for (const s of [-1, 1]) {
    const path = resample(spline([[cx + s * 0.01 * u, cy - 0.66 * u], [cx + s * 0.06 * u, cy - 0.745 * u], [cx + s * 0.15 * u, cy - 0.79 * u], [cx + s * 0.21 * u, cy - 0.79 * u]], 2), 1.5);
    for (let j = 0; j < path.length - 2; j += Math.max(1, Math.round(sp * 0.45))) {
      const f = j / path.length, [px, py] = path[j], q = path[Math.min(path.length - 1, j + 2)], tx = q[0] - px, ty = q[1] - py, tl = Math.hypot(tx, ty) || 1;
      const band = lerp(0.008, 0.03, f) * u;
      for (let m = 0; m < 2; m++) {
        const o = (r() - 0.65) * 2 * band, x0 = px + (ty / tl) * o * s, y0 = py - Math.abs(tx / tl) * o, len = sp * lerp(2.2, 4.2, r());
        const v = (s < 0 ? 0.95 : 0.62) * (1 - 0.45 * f) * (0.75 + 0.25 * r());
        const pts = curveOf(t => [x0 + (tx / tl) * len * t, y0 + (ty / tl) * len * t - t * t * sp * 0.4], 5);
        runsOf(pts, pts.map((_, i) => widthAt(v, { thr: 0.1, wMin: 0.35, wMax: sp * 0.5 }) * (1 - 0.4 * (i / 5))), brow, { taper: len * 0.45, swell: 0.3, minLen: 1 });
      }
    }
  }
  brow.push(...stroke([[cx, cy - 0.68 * u], [cx - 0.022 * u, cy - 0.645 * u], [cx - 0.004 * u, cy - 0.595 * u]], { w: sp * 0.45, w0: 1, w1: 0.3, taper: 3, swell: 0.2 }));
  // ---- the eyes: amber, a black pupil, a fleck of light, a fine lit rim
  const eyeL = [], fleck = [];
  for (const [ex, ey, er] of eyes) {
    for (let q = er * 0.5; q < er; q += 1.1) { const pts = curveOf(t => [ex + Math.cos(t * TAU) * q, ey + Math.sin(t * TAU) * q], Math.ceil(q * 3)); along(pts, () => 0.95, { thr: 0, wMin: 0.9, wMax: 0.9, taper: 0, swell: 0, out: eyeL }); }
    fleck.push(mkDot(ex - er * 0.32, ey - er * 0.34, er * 0.16, er * 0.13));
    along(curveOf(t => [ex + Math.cos(t * TAU) * er * 1.08, ey + Math.sin(t * TAU) * er * 1.08], 60), (x, y) => 0.5 + 0.5 * clamp(-(x - ex) / er * 0.6 - (y - ey) / er * 0.8), { thr: 0.3, wMin: 0.3, wMax: sp * 0.3, taper: 4, swell: 0, out: fleck });
  }
  // ---- the breast: rows of short strokes, each a feather's tip, fanning out at the sides,
  // a pale bib under the face, dark shaft streaks down the middle of the feathers
  // the wings fold over the sides, wider toward the tail; their edge wavers
  const inWing = (x, y) => y > cy - 0.56 * u && Math.abs(x - bodyC[0]) > brx * (0.66 - 0.2 * smooth(cy - 0.56 * u, cy - 0.1 * u, y) + 0.06 * (vn(y * 0.05, 1, 33) - 0.5));
  const streak = (x, y) => smooth(0.6, 0.74, vn((x - cx) * 0.075, (y - cy) * 0.028, 21));
  const body = [];
  const Rbody = new Region([egg, neck], { cell: 1 });
  for (let y = cy - 0.6 * u, k = 0; y < cy - 0.015 * u; y += sp * 1.45, k++) {
    for (let x = bodyC[0] - brx * 1.1 + (k % 2) * sp * 0.6; x < bodyC[0] + brx * 1.1; x += sp * 1.15) {
      const y0 = y + (r() - 0.5) * sp * 0.8, x0 = x + (r() - 0.5) * sp * 0.3;
      if (!Rbody.inside(x0, y0) || inDisc(x0, y0) || inWing(x0, y0)) continue;
      const fan = (x0 - bodyC[0]) / brx, a = Math.PI / 2 - 0.55 * fan, len = sp * lerp(3, 5, r());
      const bib = Math.exp(-Math.pow((y0 - (cy - 0.56 * u)) / (0.07 * u), 2)) * 0.35;
      const v = clamp((shapeL(x0, y0) * 1.1 + bib) * (1 - 0.45 * streak(x0, y0)) * (0.85 + 0.3 * (r() - 0.5)));
      const w = widthAt(v, { thr: 0.16, wMin: 0.35, wMax: sp * 0.52, gamma: 1.1 });
      if (w <= 0) continue;
      const pts = curveOf(t => [x0 + Math.cos(a) * len * t + Math.sin(t * 3) * 0.3, y0 + Math.sin(a) * len * t], 6);
      if (!Rbody.inside(...pts[6])) continue;
      runsOf(pts, pts.map((_, i) => w * (1 - 0.3 * (i / 6))), body, { taper: len * 0.45, swell: 0.4, minLen: 1 });
    }
  }
  // the head round the discs: short strokes up and out from the face to the crown
  const headR = new Region([head], { cell: 1 });
  for (let y = headC[1] - hry * 1.05, k = 0; y < headC[1] + hry; y += sp * 1.6, k++) {
    for (let x = headC[0] - hrx + (k % 2) * sp * 0.55; x < headC[0] + hrx; x += sp * 1.1) {
      if (!headR.inside(x, y) || inDisc(x, y)) continue;
      const a = Math.atan2(y - (cy - 0.66 * u), x - cx), len = sp * lerp(1.8, 3, r());
      const v = clamp(shapeL(x, y) * 0.9 * (0.8 + 0.4 * (r() - 0.5))), w = widthAt(v, { thr: 0.18, wMin: 0.3, wMax: sp * 0.45 });
      if (w <= 0) continue;
      const pts = curveOf(t => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t], 5);
      runsOf(pts, pts.map(() => w), body, { taper: len * 0.45, swell: 0.3, minLen: 1 });
    }
  }
  // the tufts: feathers from the base toward the tip, close together, some stopping short, lit on
  // their left side
  const tuftL = [];
  for (const T of tufts) {
    const sg = Math.sign(T.tip[0] - cx), RT = new Region([T.ring], { cell: 1 }), n = Math.max(12, Math.round(Math.hypot(T.b1[0] - T.b0[0], T.b1[1] - T.b0[1]) / (sp * 0.85)));
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, b = [lerp(T.b0[0], T.b1[0], f), lerp(T.b0[1], T.b1[1], f) + sp], reach = lerp(0.6, 1.02, Math.pow(r(), 0.6)) * (1 - 0.25 * Math.abs(f - 0.6));
      const end = [lerp(b[0], T.tip[0], reach), lerp(b[1], T.tip[1], reach)], lit = sg < 0 ? f : 1 - f, ph = r() * 9;
      const pts = curveOf(t => [lerp(b[0], end[0], t) + sg * Math.sin(t * Math.PI) * 0.012 * u * (1 - f), lerp(b[1], end[1], t)], 24);
      along(pts, (x, y, i) => (0.3 + 0.62 * lit) * (sg < 0 ? 1 : 0.8) * (1 - 0.35 * (i / 24)) * smooth(0.15, 0.4, vn(i * 0.12 + ph, k, 34) + 0.15),
        { thr: 0.1, wMin: 0.35, wMax: sp * 0.5, taper: 7, swell: 0.3, keep: (x, y) => RT.inside(x, y), out: tuftL });
    }
  }
  // ---- the wings: folded along the sides, long feathers following the body's edge, lit on
  // the left, with a few rows of small coverts at the shoulder
  const wing = [];
  for (const s of [-1, 1]) {
    const a0 = s < 0 ? Math.PI * 1.2 : -Math.PI * 0.2, a1 = s < 0 ? Math.PI * 0.62 : Math.PI * 0.38;
    for (let k = 0; k < 9; k++) {
      const d = (k + 0.4) * sp * 1.25, pts = curveOf(t => { const p = eggAt(lerp(a0, a1, t)); const f = 1 - d / brx; return [bodyC[0] + (p[0] - bodyC[0]) * f, bodyC[1] + (p[1] - bodyC[1]) * (1 - d / bry * 0.35)]; }, 90);
      const ph = r() * 9;
      along(pts, (x, y, i) => {
        const base = s < 0 ? 0.95 - 0.05 * k : 0.45 - 0.03 * k, gap = smooth(0.2, 0.42, vn(i * 0.11 + ph, k, 32));
        return clamp(base * (0.55 + 0.45 * shapeL(x, y)) * gap);
      }, { thr: 0.1, wMin: 0.3, wMax: sp * 0.5, taper: 9, swell: 0.35, keep: (x, y) => Rall.inside(x, y), out: wing });
    }
    // coverts: small arcs, row by row, at the shoulder
    for (let row = 0; row < 3; row++) for (let j = 0; j < 3; j++) {
      const t = 0.12 + row * 0.1 + j * 0.03, p = eggAt(lerp(a0, a1, t)), q = [bodyC[0] + (p[0] - bodyC[0]) * (0.78 - j * 0.1), p[1]], fw = 0.05 * u;
      const pts = curveOf(v => [q[0] + (v - 0.5) * fw, q[1] + Math.sin(v * Math.PI) * fw * 0.35], 12);
      along(pts, () => (s < 0 ? 0.75 : 0.35), { thr: 0.1, wMin: 0.3, wMax: sp * 0.42, taper: 4, swell: 0.4, out: wing });
    }
  }
  // ---- the rim: light along the left edge of the whole bird, a hair on the right
  const rim = [];
  for (const m of [egg, head, tufts[0].ring, tufts[1].ring]) outline(m, { w: sp * 0.62, vary: 1, run: 60, pinch: 0.5, light: [-LIT[0], -LIT[1]], keep: (x, y) => !Rall.inside(x + (x < cx ? -3 : 3), y) && (x < cx + 0.05 * u || r() < 0.4), seed: `${seed}r` }).forEach(L => rim.push(L));
  // ---- the feet: talons over the branch
  const feet = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = cx + s * (0.05 + k * 0.022) * u, y0 = cy - 0.035 * u; feet.push(...stroke(spline([[x, y0], [x + s * 0.01 * u, cy - 0.005 * u], [x + s * 0.004 * u, cy + 0.02 * u]], 2), { w: sp * 0.55, w0: 1, w1: 0.2, taper: 4, swell: 0.2 })); }
  P.add(`${id}-rim`, rim); P.add(`${id}-face`, face); P.add(`${id}-brow`, [...brow, ...tuftL]); P.add(`${id}-body`, clipLines(body, offEye)); P.add(`${id}-wing`, wing);
  P.add(`${id}-eyes`, eyeL, { ink: 1 }); P.add(`${id}-fleck`, fleck); P.add(`${id}-feet`, feet);
  return { mass, groups: [`${id}-rim`, `${id}-face`, `${id}-brow`, `${id}-body`, `${id}-wing`, `${id}-eyes`, `${id}-fleck`, `${id}-feet`], eyes, box: bbox(mass) };
}

/**
 * A branch from a to b (the far end thinner), `th` thick at a: a black mass, its upper edge lit,
 * bark in strokes along it that break into flecks, a twig or two. Returns {mass, lines}.
 */
export function branch({ a, b, th, sp = 3, seed = 'branch', twigs = 2 } = {}) {
  const r = rng(seed), L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, nx = -dy, ny = dx;
  const at = (t, o) => { const w = th * lerp(1, 0.45, t) * 0.5, bend = Math.sin(t * Math.PI) * th * 0.6; return [a[0] + dx * L * t + nx * (o * w + bend), a[1] + dy * L * t + ny * (o * w + bend)]; };
  const top = curveOf(t => at(t, -1), 80), bot = curveOf(t => at(t, 1), 80);
  const ring = [...top, ...bot.slice().reverse()], lines = [];
  for (let k = 0; k < Math.max(3, th / (sp * 1.1)); k++) {
    const o = -0.92 + k * (sp * 1.1) / (th * 0.5), ph = r() * 9;
    if (o > 0.6) break;
    const pts = curveOf(t => at(t, o + (vn(t * 8 + ph, k, 24) - 0.5) * 0.1), 120);
    along(pts, (x, y, i) => clamp(0.98 * Math.exp(-(o + 1) * 1.9) * smooth(0.3, 0.6, vn(i * 0.22 + ph, k * 1.7, 25) + 0.12) * (0.75 + 0.5 * vn(i * 0.05, k, 26))), { thr: 0.1, wMin: 0.35, wMax: sp * 0.6, taper: 6, swell: 0.35, out: lines });
  }
  for (let i = 0; i < twigs; i++) {
    const t = lerp(0.35, 0.85, r()), p = at(t, -0.6), a2 = Math.atan2(dy, dx) - lerp(0.5, 0.9, r()), len = th * lerp(1.5, 3, r());
    const tw = [p, [p[0] + Math.cos(a2) * len * 0.5, p[1] + Math.sin(a2) * len * 0.5 - th * 0.2], [p[0] + Math.cos(a2) * len, p[1] + Math.sin(a2) * len]];
    lines.push(...stroke(spline(tw, 2), { w: sp * 0.45, w0: 1, w1: 0.15, taper: 6 }));
  }
  return { mass: [ring], lines };
}

// ---------------------------------------------------------------- geese

/**
 * A goose in flight seen from the side at (x, y), `s` long from bill to tail, heading `dir` (1
 * right, −1 left), its wings at phase `ph` (one beat from 0 to 1: up, down, up): body, neck and
 * head, the near wing and a little of the far one. Drawn each frame (`drawGoose`), since its wings
 * move.
 */
export function goose(x, y, s, ph, { dir = 1 } = {}) {
  const d = dir, b = Math.sin(ph * TAU), lift = b * 0.55, P2 = (px, py) => [x + d * px * s, y + py * s];
  const body = curveOf(t => { const a = t * TAU, c = Math.cos(a), sn = Math.sin(a); return P2(c * 0.3 + 0.02, sn * (c > 0 ? 0.07 : 0.085) + (c < 0 ? -0.01 * c : 0)); }, 36);
  const neck = [P2(0.22, -0.045), P2(0.42, -0.07), P2(0.5, -0.085), P2(0.56, -0.07), P2(0.5, -0.055), P2(0.42, -0.04), P2(0.24, 0.03)];
  const tail = [P2(-0.24, -0.03), P2(-0.4, -0.02), P2(-0.38, 0.02), P2(-0.22, 0.05)];
  // the wing: from the shoulder out to its tip, up or down with the beat, swept back
  const wing = (k, off) => { const tipY = -lift * 0.95 * k - 0.02, mid = -lift * 0.5 * k; return [P2(0.12 + off, -0.04), P2(0.02 + off, mid * 0.9 - 0.03), P2(-0.12 + off, tipY), P2(-0.2 + off, tipY + 0.06 * Math.sign(lift || 1)), P2(-0.1 + off, mid * 0.6 + 0.02), P2(-0.06 + off, 0.01)]; };
  return { mass: [body, neck, tail, wing(0.8, -0.05), wing(1, 0)], s, edge: [neck.slice(0, 4), body.slice(19, 34)] };
}
/** Draws a goose (from `goose`) onto the stroke layer g: black mass, then its lit edges. */
export function drawGoose(g, G, { lw = 1.2, rim = 1 } = {}) {
  g.save();
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  g.beginPath(); for (const m of G.mass) { g.moveTo(m[0][0], m[0][1]); for (const p of m) g.lineTo(p[0], p[1]); g.closePath(); } g.fill('nonzero');
  if (rim > 0) {
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,0,0,${rim})`; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
    const W1 = G.mass[4];
    g.beginPath(); g.moveTo(W1[0][0], W1[0][1]); g.lineTo(W1[1][0], W1[1][1]); g.lineTo(W1[2][0], W1[2][1]);
    for (const e of G.edge) { g.moveTo(e[0][0], e[0][1]); for (const p of e) g.lineTo(p[0], p[1]); }
    g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- reeds

/**
 * Reeds and rushes standing along [x0, x1] from `base`, up to `h` tall: thin black blades that
 * bend as they rise, lit along their left edge, some with a bulrush head in short strokes, a few
 * long leaves arching out. Returns {mass, lines}.
 */
export function reeds({ x0, x1, base, h, n = 14, sp = 3, seed = 'reeds', lean = 0.08 } = {}) {
  const r = rng(seed), mass = [], lines = [];
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + r() * 0.8) / n), hh = h * lerp(0.5, 1, r()), leaf = r() < 0.3;
    const bend = ((r() - 0.35) * 0.3 + lean) * hh * (leaf ? 2.2 : 1), w = sp * lerp(2.4, 3.8, r()) * (leaf ? 1.3 : 1);
    const spine = t => [x + bend * t * t, base - hh * t * (leaf ? 1 - 0.25 * t : 1)];
    const half = t => w * (leaf ? Math.sin(Math.PI * lerp(0.08, 1, t)) * 0.9 + 0.1 : 1 - 0.85 * t);
    const left = curveOf(t => { const [px, py] = spine(t); return [px - half(t), py]; }, 30);
    const right = curveOf(t => { const [px, py] = spine(1 - t); return [px + half(1 - t), py]; }, 30);
    mass.push([...left, ...right]);
    const ph = r() * 9;
    along(left.map(([px, py]) => [px + sp * 0.3, py]), (px, py, k) => 0.9 * smooth(0.05, 0.45, k / 30) * smooth(0.2, 0.5, vn(k * 0.15 + ph, i, 41) + 0.25), { thr: 0.1, wMin: 0.3, wMax: sp * 0.42, taper: 6, swell: 0.2, out: lines });
    if (!leaf && r() < 0.5) {
      // a bulrush head: a long capsule, lit on its left in short upright strokes
      const [hx, hy] = spine(lerp(0.7, 0.82, r())), hl = hh * 0.09, hw = w * 1.9;
      const head = curveOf(t => { const a = t * TAU; return [hx + Math.cos(a) * hw, hy + Math.sin(a) * hl]; }, 40);
      mass.push(head);
      for (let k = 0; k < 5; k++) {
        const o = -0.8 + k * 0.32, ext = Math.sqrt(Math.max(0, 1 - o * o)) * hl * 0.9;
        along(curveOf(t => [hx + o * hw, hy - ext + t * 2 * ext], 12), (px, py, j) => (0.95 - 0.55 * (k / 4)) * (0.6 + 0.4 * Math.sin(Math.PI * j / 12)), { thr: 0.15, wMin: 0.3, wMax: sp * 0.45, taper: 3, swell: 0.3, out: lines });
      }
      // the spike above it
      const [ax, ay] = spine(0.9), [bx, by] = spine(1);
      lines.push(...stroke([[hx, hy - hl], [ax, ay], [bx, by]], { w: sp * 0.3, w0: 1, w1: 0.1, taper: 3, swell: 0 }));
    }
  }
  return { mass, lines };
}

// ---------------------------------------------------------------- stones and the stream

/**
 * A stone lying in water at (cx, cy), rx × ry, lit from the upper left: its top in strokes
 * that follow its round, thinning into flecks toward the shade, a dark waterline. Returns {mass,
 * lines, ring}.
 */
export function stone({ cx, cy, rx, ry, sp = 3, seed = 'stone' } = {}) {
  const r = rng(seed), so = r() * 10;
  const ring = curveOf(t => { const a = t * TAU, k = 1 + 0.08 * (vn(Math.cos(a) * 1.5 + so, Math.sin(a) * 1.5, 26) - 0.5) * 2; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.75 : 1)]; }, 90);
  const R = new Region([ring], { cell: 1 }), lines = [];
  const light = TONE.inv(TONE.ellipsoid(cx, cy, rx, ry * 1.1, 0, { k: 1.1, rim: 0.4 }));
  // (each ring traced at most once round: half the girth each way from its seed)
  contour(R, { spacing: sp * 1.05, maxLen: Math.PI * (rx + ry) * 0.55, tone: (x, y) => clamp((0.16 + 0.9 * light(x, y)) * (0.8 + 0.3 * vn(x * 0.04, y * 0.04, 27))), thr: 0.14, wMin: 0.3, wMax: sp * 0.55, taper: 6, swell: 0.3, seed: `${seed}c` }).forEach(L => lines.push(L));
  stipple(R, { spacing: sp * 1.2, tone: (x, y) => { const v = light(x, y); return v > 0.12 && v < 0.35 ? 0.6 : 0; }, thr: 0.3, r: [0.4, 0.8], seed: `${seed}d` }).forEach(L => lines.push(L));
  return { mass: [ring], lines, ring, R };
}
/**
 * A stream across box [x0, y0, x1, y1], flowing to the right: strokes along the current that bend
 * round the `stones` ([{cx, cy, rx, ry}]) and break into ripples, brighter in a band of light.
 * Group `${id}`.
 */
export function stream(P, { box, stones = [], sp = 3.4, id = 'stream', seed = 'stream', light = null } = {}) {
  const [x0, y0, x1, y1] = box, r = rng(seed), out = [];
  const lf = light || ((x, y) => 0.35 + 0.35 * Math.exp(-Math.pow((y - (y0 + y1) / 2) / ((y1 - y0) * 0.3), 2)));
  for (let y = y0 + sp * 0.5, k = 0; y < y1; y += sp * 1.05, k++) {
    const pts = [], ph = r() * 30;
    for (let x = x0; x <= x1; x += 3) {
      let yy = y + Math.sin(x * 0.01 + ph) * sp * 0.3;
      // round a stone the current parts: above it up, below it down, most at the stone and
      // fading smoothly away from it (further downstream than upstream)
      const y0 = yy;
      for (const s of stones) { const dx = (x - s.cx) / (s.rx * (x > s.cx ? 2.2 : 1.3)), dy = (y0 - s.cy) / (s.ry * 1.25); yy += Math.tanh(dy * 1.5) * s.ry * 0.85 * Math.exp(-dx * dx - dy * dy * 0.35); }
      pts.push([x, yy]);
    }
    along(pts, (x, yy) => {
      let v = lf(x, yy) * smooth(0.3, 0.6, vn(x * 0.012 + ph, k * 0.6, 28));
      for (const s of stones) { const d = Math.hypot((x - s.cx) / s.rx, (yy - s.cy) / s.ry); v *= smooth(1.0, 1.3, d); v += 0.3 * Math.exp(-Math.pow((d - 1.4) / 0.5, 2)) * (x > s.cx ? 1 : 0.4); }
      return clamp(v);
    }, { thr: 0.12, wMin: 0.3, wMax: sp * 0.55, taper: 10, swell: 0.4, out });
  }
  P.add(id, out);
  return { groups: [id] };
}

// ---------------------------------------------------------------- light bursts

/**
 * A burst of light round (cx, cy): `n` strokes radiating from radius r0 to r1, every other one
 * shorter, widest at their root and tapering out, a little uneven. Group `${id}`.
 */
export function burst(P, { cx, cy, r0, r1, n = 120, sp = 3, id = 'burst', seed = 'burst', keep = null, sy = 1 } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (r() - 0.5) * (TAU / n) * 0.4, len = (r1 - r0) * (i % 2 ? lerp(0.45, 0.75, r()) : lerp(0.8, 1, r())), pts = [];
    for (let q = 0; q <= len; q += 2) pts.push([cx + Math.cos(a) * (r0 + q), cy + Math.sin(a) * (r0 + q) * sy]);
    along(pts, (x, y, j) => (1 - j / pts.length) * 0.95, { thr: 0.06, wMin: 0.3, wMax: sp * 0.7, gamma: 1.2, taper: 6, swell: 0.1, keep, out });
  }
  P.add(id, out);
  return { groups: [id] };
}
