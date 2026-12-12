/**
 * engraving motifs: the subjects of the plates, each one built as groups of burin lines on a
 * Plate (burin.js), with the shapes its washes are laid in.
 *
 * Every builder takes its place and size in sheet pixels and returns what a scene needs to
 * time and colour it: the names of its line groups (to `cut` them in order) and its wash
 * shapes. Nothing here is a copy of a known plate: the specimens are drawn from their geometry
 * (a spiral, a vane of barbs, a cap and its gills, a mountain's slope) and shaded the way an
 * engraver shades any form: lines along it, crossed in the dark, dots where it is soft.
 */
import { Region, TONE, FIELD, rule, flow, contour, cross, stipple, outline, stroke, clipLines, runsOf, widthAt, resample, spline, ellipsePts, bbox, rng, vn, clamp, lerp, smooth, TAU, mkLine, mkDot } from './burin.js';
import { wobble } from './engraving.js';

// ---------------------------------------------------------------- curves

/** Points along f(t), t from 0 to 1, about `step` px apart (n points at least). */
export function curveOf(f, n = 64) { const out = []; for (let i = 0; i <= n; i++) out.push(f(i / n)); return out; }
/** A polyline resampled to exactly n points (by arc length). */
export function toN(pts, n) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1] || 1, out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (L * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const f = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
    out.push([lerp(pts[j][0], pts[j + 1][0], clamp(f)), lerp(pts[j][1], pts[j + 1][1], clamp(f))]);
  }
  return out;
}
/** Marks lines with `k` (a number, or a function of the line): their place in a cutting order. */
export const tag = (lines, key) => { for (const L of lines) L.k = typeof key === 'function' ? key(L) : key; return lines; };
const quad = (a, c, b, n = 24) => curveOf(t => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]], n);

/**
 * Where a line has faded out (tone between `lo` and the line's threshold `hi`) the engraver goes
 * on in dots along it, closer and larger as the tone rises: `dots.out` collects them, `gap` the
 * spacing at the faint end (px), `r` [min, max] radius.
 */
function dotted(pts, tn, hi, { out, lo = 0.08, gap = 4, r: rad = [0.3, 0.75], elong = 1.5 }, rnd) {
  let acc = gap * rnd();
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), t = tn[i];
    acc += d;
    if (!(t > lo && t <= hi)) continue;
    const v = (t - lo) / Math.max(1e-6, hi - lo), g = gap * lerp(2.4, 0.8, v);
    if (acc < g) continue;
    acc = 0;
    if (rnd() > 0.35 + 0.65 * v) continue;
    const rr = lerp(rad[0], rad[1], v) * (0.8 + 0.4 * rnd());
    out.push(mkDot(x1, y1, rr * elong, rr, Math.atan2(y1 - y0, x1 - x0)));
  }
}

/**
 * Lines between two curves A and B (each from its start to its end, sampled alike): `count`
 * lines along them (at fractions between A and B), or with `across` lines from A to B, `count`
 * of them along the curves. Width follows `tone`; `jit` varies the spacing; `f0`, `f1` limit the
 * fractions; `dots` ({out, lo, gap, r}) carries the lines on in dots where they fade. The
 * engraver's way of following a form: the lines take the shape of its edges.
 */
export function between(A, B, { count = 12, across = false, tone = 0.5, thr = 0.06, wMin = 0.3, wMax = 1.6, gamma = 1, n = 80, taper = 6, swell = 0.2, jit = 0.15, f0 = 0, f1 = 1, keep = null, seed = 'bt', wobble = 0.2, dots = null } = {}) {
  const tf = typeof tone === 'function' ? tone : () => tone, r = rng(seed);
  const a = toN(A, n), b = toN(B, n), out = [];
  if (!across) {
    for (let k = 0; k < count; k++) {
      const f = lerp(f0, f1, (k + 0.5 + (r() - 0.5) * jit) / count), ph = r() * 10;
      const pts = a.map((p, i) => { const q = b[i], wb = (vn(i * 0.12 + ph, k) - 0.5) * wobble * 2; return [lerp(p[0], q[0], f) + wb * 0.5, lerp(p[1], q[1], f) + wb]; });
      const tn = pts.map(([x, y]) => (keep && !keep(x, y) ? -1 : tf(x, y)));
      runsOf(pts, tn.map(t => (t < 0 ? 0 : widthAt(t, { thr, wMin, wMax, gamma }))), out, { taper, swell });
      if (dots) dotted(pts, tn, thr, dots, r);
    }
  } else {
    const m = 40;
    for (let k = 0; k < count; k++) {
      const s = clamp((k + 0.5 + (r() - 0.5) * jit) / count) * (n - 1), i = Math.floor(s), u = s - i, i2 = Math.min(n - 1, i + 1);
      const pa = [lerp(a[i][0], a[i2][0], u), lerp(a[i][1], a[i2][1], u)], pb = [lerp(b[i][0], b[i2][0], u), lerp(b[i][1], b[i2][1], u)];
      const pts = [];
      for (let j = 0; j <= m; j++) { const f = lerp(f0, f1, j / m); pts.push([lerp(pa[0], pb[0], f), lerp(pa[1], pb[1], f)]); }
      runsOf(pts, pts.map(([x, y]) => (keep && !keep(x, y) ? 0 : widthAt(tf(x, y), { thr, wMin, wMax, gamma }))), out, { taper, swell });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the chambered shell

/**
 * A chambered shell cut through its middle (a nautilus in section), coiled round its pole at
 * (cx, cy), `R` the radius of the outer edge at the aperture, turned by `rot` (and mirrored with
 * `flip` −1). It grows by `W` a whorl, `perWhorl` septa to a turn, the last `living` of a turn
 * left open as the living chamber. Adds to plate P the groups `${id}-edge` (the outline),
 * `-wall` (the cut wall), `-septa`, `-siph` (the tube through the septa), `-hatch` (lines along
 * the septa in every chamber), `-cross` (the chambers' darks crossed), `-life`, `-lifex`,
 * `-dots` (the living chamber: lines along the whorl, crossed under the rim, dots where it
 * turns to the light). Lines carry `k`, their place in the shell's growth, so a film can cut
 * them in the order the animal built them: `cut(name, t0, t1, {order: L => L.k})`.
 * Returns {groups, washes: [{rings, pigment, alpha, from}], box, sil, chambers}.
 */
export function nautilus(P, { cx, cy, R, rot = 0, flip = 1, id = 'naut', perWhorl = 12, living = 0.36, wallT = 0.05, W = 3.1, seed = 'naut' } = {}) {
  const k = Math.log(W) / TAU, th1 = TAU * 4, a = R / Math.exp(k * th1);
  const rr = th => a * Math.exp(k * th);
  const pt = (th, f = 1) => { const r = rr(th) * (typeof f === 'function' ? f(th) : f), ang = th + rot; return [cx + flip * Math.cos(ang) * r, cy + Math.sin(ang) * r]; };
  const lip = th1, inner0 = th1 - TAU, thMin = th1 - TAU * 4.3;
  const step = th => Math.max(0.003, 2 / rr(th));
  // points along the spiral at radius factor f (a number or f(th)) from a0 to a1, either way
  const arc = (a0, a1, f = 1) => { const o = [], dir = a1 >= a0 ? 1 : -1; for (let th = a0; dir * (a1 - th) > 1e-9; th += dir * step(th)) o.push(pt(th, f)); o.push(pt(a1, f)); return o; };
  // the cut wall thins toward the lip
  const wallF = th => 1 - wallT * (1 - 0.55 * smooth(lip - 0.7, lip, th));
  const sp = Math.max(2.6, R * 0.0078);
  const Lx = -0.66, Ly = -0.75;
  // how far the shell's outside turns from the light here (0 lit … 1 in shadow)
  const away = (x, y) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return clamp(0.5 - 0.5 * (dx * Lx + dy * Ly) / l); };
  const groups = [], washes = [], r = rng(seed);

  // the silhouette: the last whorl's outer edge round to the lip, then the aperture, rounded at
  // the lip and bowed forward, back to the older whorl
  const tan = (th, f = 1) => { const p0 = pt(th - 0.01, f), p1 = pt(th + 0.01, f), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); return [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l]; };
  const Lp = pt(lip), Ip = pt(inner0), tl = tan(lip), ti = tan(inner0), inw = [(cx - Lp[0]) / R, (cy - Lp[1]) / R];
  const aperture = curveOf(t => {
    const P0 = Lp, P1 = [Lp[0] + tl[0] * R * 0.09 + inw[0] * R * 0.16, Lp[1] + tl[1] * R * 0.09 + inw[1] * R * 0.16], P2 = [Ip[0] + ti[0] * R * 0.2, Ip[1] + ti[1] * R * 0.2], P3 = Ip, s1 = 1 - t;
    return [0, 1].map(j => s1 * s1 * s1 * P0[j] + 3 * s1 * s1 * t * P1[j] + 3 * s1 * t * t * P2[j] + t * t * t * P3[j]);
  }, 48);
  const sil = [...arc(inner0, lip), ...aperture.slice(1, -1)];
  const silR = new Region([sil], { cell: 2 });

  // the septa, newest first: from the wall's inner face to the previous whorl, bowed back
  const thLast = lip - TAU * living, dth = TAU / perWhorl, septa = [];
  for (let i = 0; ; i++) {
    const th = thLast - i * dth;
    if (th - TAU < thMin || rr(th) * (wallF(th) - 1 / W) < 2.2) break;
    const A = pt(th, wallF), B = pt(th - TAU, 1), len = Math.hypot(A[0] - B[0], A[1] - B[1]);
    const q0 = pt(th, 0.6), q1 = pt(th - 0.05, 0.6), bl = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
    const back = [(q1[0] - q0[0]) / bl, (q1[1] - q0[1]) / bl];
    const M = [(A[0] + B[0]) / 2 + back[0] * len * 0.34, (A[1] + B[1]) / 2 + back[1] * len * 0.34];
    septa.push({ th, A, B, len, curve: quad(A, M, B, 30), mid: quad(A, M, B, 2)[1] });
  }
  const NS = septa.length, grow = i => NS - i;

  // the outline, heavier on the shaded side; the older whorls' outer face and the wall's inner face
  P.add(`${id}-edge`, [
    ...outline(sil, { w: Math.max(1.4, R * 0.0062), vary: 0.9, run: R * 0.6, pinch: 0.3, seed: `${seed}e` }),
    ...outline(arc(thMin, inner0, 1), { closed: false, w: Math.max(0.9, R * 0.0042), w0: 0.15, w1: 1, taper: 6, seed: `${seed}o` }),
    ...outline(arc(thMin, lip, wallF), { closed: false, w: Math.max(0.6, R * 0.0024), w0: 0.15, w1: 1, taper: 6, seed: `${seed}i` }),
  ]);

  // the cut wall: a few hairlines along it, only on the side turned from the light
  const wallOut = arc(thMin + 0.5, lip, 0.995), wallIn = arc(thMin + 0.5, lip, th => wallF(th) + 0.005);
  P.add(`${id}-wall`, between(wallOut, wallIn, { count: 2, n: Math.ceil(wallOut.length / 1.2), tone: (x, y) => away(x, y) * 0.9, thr: 0.42, wMin: 0.3, wMax: 1.1, seed: `${seed}w`, jit: 0.05, wobble: 0.05, taper: 10 }));

  // septa: thin walls, a little heavier where they meet the shell
  const sep = [];
  for (const [i, S] of septa.entries()) tag(stroke(S.curve, { w: clamp(S.len * 0.013, 0.55, 2.4), w0: 1, w1: 0.8, taper: 1.5, swell: -0.25 }), grow(i)).forEach(L => sep.push(L));
  P.add(`${id}-septa`, sep);

  // the chambers: lines along the septa, swelling in the shade under the rim toward the light;
  // the darkest passages crossed by lines along the whorl
  const hatch = [], crossL = [], chambers = [];
  for (let i = 0; i + 1 < NS; i++) {
    const S0 = septa[i], S1 = septa[i + 1];
    const ring = [...S0.curve, ...arc(S0.th - TAU, S1.th - TAU, 1).slice(1), ...S1.curve.slice().reverse().slice(1), ...arc(S1.th, S0.th, wallF).slice(1)];
    chambers.push(ring);
    const h = S0.len, w = Math.hypot(S0.mid[0] - S1.mid[0], S0.mid[1] - S1.mid[1]);
    const Rc = new Region([ring], { cell: clamp(h / 45, 0.5, 2), pad: 3 });
    const T = TONE.hollow(Rc, { depth: h * 0.55, k: 0.78, ao: 0.16, base: 0.1 });
    const spc = clamp(h * 0.032, 1.5, sp), wMax = clamp(h * 0.011, 0.5, 1.9);
    const n = 40, aa = toN(S0.curve, n), bb = toN(S1.curve, n), cnt = Math.max(1, Math.round(w / spc));
    const key = grow(i + 1);
    for (let j = 0; j < cnt; j++) {
      const f = (j + 0.5 + (r() - 0.5) * 0.3) / cnt;
      const pts = aa.map((p, q) => [lerp(p[0], bb[q][0], f), lerp(p[1], bb[q][1], f)]);
      tag(runsOf(resample(pts, 1.5), resample(pts, 1.5).map(([x, y]) => (Rc.inside(x, y) ? widthAt(T(x, y), { thr: 0.17, wMin: 0.22, wMax }) : 0)), [], { taper: Math.min(4, h * 0.05), swell: 0.25 }), key + f * 0.9).forEach(L => hatch.push(L));
    }
    // the second pass, along the whorl, from behind the older septum's bow to the newer one
    const ext = dth * 0.75, oc = arc(S1.th - ext, S0.th, wallF), ic = arc(S1.th - ext - TAU, S0.th - TAU, 1);
    const m = Math.max(1, Math.round(h / (spc * 1.15)));
    tag(between(oc, ic, { count: m, n: Math.max(12, Math.ceil(w / 1.5)), tone: T, thr: 0.5, wMin: 0.2, wMax: wMax * 0.7, keep: (x, y) => Rc.inside(x, y), seed: `${seed}c${i}`, jit: 0.2, wobble: 0.05, taper: 3, swell: 0.2 }), key + 0.95).forEach(L => crossL.push(L));
  }
  P.add(`${id}-hatch`, hatch); P.add(`${id}-cross`, crossL);

  // the living chamber: lines along the whorl, crossed under the rim, going on in dots toward
  // the light; the aperture is open, so nothing there shades it (the tone's region runs on)
  {
    const S0 = septa[0];
    const ring = [...arc(S0.th, lip, wallF), ...aperture.slice(1, -1), ...arc(inner0, S0.th - TAU, 1), ...S0.curve.slice().reverse().slice(1)];
    const LR = new Region([ring], { cell: 2 });
    const open = new Region([[...arc(S0.th, lip + 1.2, wallF), ...arc(inner0 + 1.2, S0.th - TAU, 1), ...S0.curve.slice().reverse().slice(1)]], { cell: 2 });
    // deeper toward the last septum, lighter toward the aperture
    const thOf = (x, y) => { let th = Math.atan2(y - cy, flip * (x - cx)) - rot; while (th < S0.th - 1) th += TAU; while (th > S0.th - 1 + TAU) th -= TAU; return th; };
    const T = TONE.add(TONE.hollow(open, { depth: R * 0.3, k: 0.82, ao: 0.12, base: 0.04 }), (x, y) => 0.2 * (1 - smooth(S0.th, lip + 0.3, thOf(x, y))));
    const ext = dth * 0.75, oc = arc(S0.th - ext, lip + 0.4, wallF), ic = arc(S0.th - ext - TAU, inner0 + 0.4, 1);
    const hgt = (S0.len + R * (wallF(lip) - 1 / W)) / 2, inL = (x, y) => LR.inside(x, y), dots = { out: [], lo: 0.1, gap: sp * 0.95, r: [0.3, 0.7] };
    P.add(`${id}-life`, between(oc, ic, { count: Math.round(hgt / sp), n: Math.ceil(oc.length / 1.3), tone: T, thr: 0.2, wMin: 0.22, wMax: Math.max(1.2, R * 0.0042), gamma: 1.2, keep: inL, seed: `${seed}l`, jit: 0.12, wobble: 0.15, taper: 12, swell: 0.3, dots }));
    P.add(`${id}-lifex`, between(oc, ic, { across: true, count: Math.round((R * 1.2) / (sp * 1.2)), tone: T, thr: 0.6, wMin: 0.22, wMax: Math.max(0.8, R * 0.0026), keep: inL, seed: `${seed}lx`, jit: 0.15, taper: 8, swell: 0.2 }));
    P.add(`${id}-dots`, dots.out);
    washes.push({ rings: [ring], pigment: '#deb3a2', alpha: 0.5, from: LR.deep });
  }

  // the siphuncle: a fine tube threading the septa near their middles, a collar at each
  const sip = [], mids = septa.map(S => S.curve[15]);
  if (mids.length > 2) tag(stroke(spline(mids.slice().reverse(), 2), { w: Math.max(0.7, R * 0.0034), w0: 0.3, w1: 1, taper: 3, swell: 0 }), 0).forEach(L => sip.push(L));
  for (const [i, S] of septa.entries()) { const c = S.curve[15], rad = Math.max(0.7, S.len * 0.03); tag(outline(ellipsePts(c[0], c[1], rad, rad * 0.7, Math.atan2(S.B[1] - S.A[1], S.B[0] - S.A[0]), 14), { w: Math.max(0.35, rad * 0.3), vary: 0.5, run: 1e9, seed: `${seed}n${i}` }), grow(i)).forEach(L => sip.push(L)); }
  P.add(`${id}-siph`, sip);

  // the washes: nacre in the chambers, a warm tint along the cut wall
  chambers.forEach((ring, i) => washes.push({ rings: [ring], pigment: ['#ebd6c4', '#f0dfcf', '#e6cdb9'][i % 3], alpha: 0.5, from: ring[0], k: grow(i + 1) }));
  washes.push({ rings: [[...arc(thMin + 0.5, lip, 1.002), ...arc(lip, thMin + 0.5, wallF)]], pigment: '#cfa37c', alpha: 0.42, from: pt(lip - 1, 1) });
  groups.push(`${id}-edge`, `${id}-wall`, `${id}-septa`, `${id}-siph`, `${id}-hatch`, `${id}-cross`, `${id}-life`, `${id}-lifex`, `${id}-dots`);
  return { groups, washes, box: bbox([sil]), sil, region: silR, chambers, pole: [cx, cy] };
}

// ---------------------------------------------------------------- the feather

/**
 * A flight feather from its quill at `base` to its tip at `tip`, the shaft bowed by `bow` (share
 * of its length, to the side of the first vane), the vanes `w1` and `w2` wide (shares of the
 * length), barred `bars` times, parted in a few places as worn feathers are. `sp` the spacing of
 * the barbs (px). Adds groups `${id}-shaft`, `-barbs` (each barb one burin line, swelling in the
 * bars and toward the shaft; `k` runs from quill to tip) and `-down` (the fluff at its foot).
 * Returns {groups, washes, box, at(s)}.
 */
export function feather(P, { base, tip, bow = 0.05, w1 = 0.15, w2 = 0.1, bars = 7, sp = 3.4, id = 'fea', seed = 'fea', pigment = '#c58a5a' } = {}) {
  const r = rng(seed), Ls = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
  const dx = (tip[0] - base[0]) / Ls, dy = (tip[1] - base[1]) / Ls, nx0 = -dy, ny0 = dx;
  const C = [(base[0] + tip[0]) / 2 + nx0 * bow * Ls, (base[1] + tip[1]) / 2 + ny0 * bow * Ls];
  const S = toN(quad(base, C, tip, 200), Math.ceil(Ls / 2));
  const N = S.length, at = s => { const f = clamp(s) * (N - 1), i = Math.min(N - 2, Math.floor(f)), u = f - i; return [lerp(S[i][0], S[i + 1][0], u), lerp(S[i][1], S[i + 1][1], u)]; };
  const tanAt = s => { const a = at(s - 0.004), b = at(s + 0.004), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const s0 = 0.17;
  const prof = s => Math.pow(smooth(s0 - 0.01, s0 + 0.17, s), 0.7) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, s - 0.5) / 0.5, 2.4)));
  const sides = [[1, w1], [-1, w2]];
  const rings = sides.map(([sg, wv], si) => {
    const ring = [];
    for (let i = 0; i <= 120; i++) ring.push(at(s0 + (1 - s0) * (i / 120)));
    for (let i = 120; i >= 0; i--) { const s = s0 + (1 - s0) * (i / 120), p = at(s), [tx, ty] = tanAt(s), w = Ls * wv * prof(s) * (1 + 0.04 * (vn(s * 40, si, 3) - 0.5)); ring.push([p[0] - ty * sg * w, p[1] + tx * sg * w]); }
    return ring;
  });
  const Lx = -0.66, Ly = -0.75;
  const barbs = [], tips = sides.map(() => []);
  sides.forEach(([sg, wv], si) => {
    const [tx0, ty0] = tanAt(0.5), facing = (-ty0 * sg) * Lx + (tx0 * sg) * Ly;
    // the vane dips toward the shaft and the side turned from the light is darker; the bars
    // cross it in chevrons; a little unevenness
    const T = (x, y, s, f) => {
      const sb = s + 0.1 * f, bar = smooth(0.45, 0.8, 0.5 + 0.5 * Math.sin(TAU * bars * (sb - 0.2)));
      const fade = (0.45 + 0.55 * smooth(s0, s0 + 0.16, s)) * (1 - 0.5 * smooth(0.86, 1, s));
      return clamp((0.3 + 0.2 * (1 - f) + (facing > 0 ? 0 : 0.1) + 0.55 * bar * smooth(0.24, 0.36, s) + (vn(x * 0.02, y * 0.02, 5 + si) - 0.5) * 0.16) * fade);
    };
    // where the vane parts: the barbs either side lean away from the gap, the next ones less
    const splits = [0.33, 0.5, 0.64, 0.79].map(v => v + (r() - 0.5) * 0.05), gap = 0.7 * sp * 3;
    for (let s = s0 + 0.004; s < 0.995;) {
      const alpha = lerp(1.4, 0.55, Math.pow(smooth(s0, 1, s), 0.55)), p = at(s), [tx, ty] = tanAt(s), w = Ls * wv * prof(s);
      let D = 0; for (const k of splits) { const e = (s - k) / 0.03; if (Math.abs(e) < 1) D += gap * 0.5 * Math.sign(e) * (1 - Math.abs(e)); }
      const len = w / Math.sin(alpha) + 6, pts = [], tn = [];
      for (let q = 0; q <= len * 1.15; q += 1.5) {
        const k = q / len, a = alpha + (D / len) * Math.pow(k, 1.6) - 0.09 * k * k;
        const bx = Math.cos(a) * tx - Math.sin(a) * ty * sg, by = Math.cos(a) * ty + Math.sin(a) * tx * sg;
        const x = p[0] + bx * q, y = p[1] + by * q, d = q * Math.sin(alpha), sl = s + (q * Math.cos(alpha)) / Ls;
        pts.push([x, y]);
        tn.push(d < Ls * wv * prof(sl) ? T(x, y, sl, clamp(d / Math.max(1, Ls * wv * prof(sl)))) : -1);
      }
      tag(runsOf(pts, tn.map(t => (t < 0 ? 0 : widthAt(t, { thr: 0.1, wMin: 0.35, wMax: Math.min(2.8, sp * 0.64), gamma: 1.3 }))), [], { taper: 10, swell: 0.3 }), s).forEach(L => barbs.push(L));
      let last = -1; tn.forEach((t, i) => { if (t > 0.1) last = i; });
      if (last > 0) tips[si].push(pts[Math.max(0, last - 2)]);
      s += sp / (Math.sin(alpha) * Ls) * (0.94 + 0.12 * r());
    }
  });
  // the shaft: a tube, its edges cut, heavier on its shaded side; the bare quill
  const shaft = [];
  for (const sg of [1, -1]) {
    const edge = [];
    for (let i = 0; i <= 200; i++) { const s = i / 200, p = at(s), [tx, ty] = tanAt(s), hw = Ls * lerp(0.0062, 0.0008, Math.pow(s, 0.8)); edge.push([p[0] - ty * sg * hw, p[1] + tx * sg * hw]); }
    tag(stroke(edge, { w: sg > 0 ? 0.9 : 1.7, w0: 1.2, w1: 0.4, taper: 12, swell: 0.1 }), 0).forEach(L => shaft.push(L));
  }
  for (let i = 0; i < 9; i++) { const s = 0.02 + i * 0.012, p = at(s), [tx, ty] = tanAt(s), hw = Ls * 0.0055; tag(stroke([[p[0] - ty * hw * 0.8, p[1] + tx * hw * 0.8], [p[0] + ty * hw * 0.8, p[1] - tx * hw * 0.8]], { w: 0.6, w0: 0.6, w1: 1, taper: 2 }), 0).forEach(L => shaft.push(L)); }
  // the down at the foot: soft wisps leaning out and up, each a long gentle curve
  const down = [];
  for (let i = 0; i < 34; i++) {
    const sg = i % 2 ? 1 : -1, s = lerp(0.09, s0 + 0.03, r()), p = at(s), [tx, ty] = tanAt(s);
    const a0 = lerp(0.45, 1.25, r()), len = Ls * lerp(0.05, 0.11, r()), curl = lerp(-0.5, 0.2, r()), cp = [];
    for (let k = 0; k <= 5; k++) { const f = k / 5, a = a0 + curl * f * f + 0.12 * Math.sin(i + f * 4), q = f * len; cp.push([p[0] + (Math.cos(a) * tx - Math.sin(a) * ty * sg) * q, p[1] + (Math.cos(a) * ty + Math.sin(a) * tx * sg) * q]); }
    tag(stroke(spline(cp, 2), { w: lerp(0.45, 0.8, r()), w0: 1, w1: 0.15, taper: 6 }), s).forEach(L => down.push(L));
  }
  P.add(`${id}-shaft`, shaft); P.add(`${id}-barbs`, barbs); P.add(`${id}-down`, down);
  // the wash keeps a little inside the barbs' tips, its edge as uneven as the brush
  const washes = tips.map((tp, i) => {
    const sh = []; for (let k = 0; k <= 60; k++) sh.push(at(s0 + 0.01 + (0.99 - s0) * (k / 60)));
    return { rings: [wobble([...sh, ...tp.slice().reverse()], 1.5, { seed: 7 + i, wl: 30 })], pigment, alpha: i ? 0.5 : 0.4, from: at(0.3) };
  });
  return { groups: [`${id}-shaft`, `${id}-barbs`, `${id}-down`], washes, box: bbox(rings), at };
}

// ---------------------------------------------------------------- the rosette

/**
 * A guilloché rosette as a rose engine turns it, centred at (cx, cy), `R` its outer radius: an
 * outer rope of `K` interlaced waves in black (`${id}-rope`), an inner band of lobed waves in the
 * second ink (`${id}-petal`), rules and a ring of beads (`${id}-rim`). Every wave swells a little
 * on the side turned from the light, so the band seems to stand off the paper. The middle (to
 * `hole` of R) stays bare for a numeral. Returns {groups, hole}.
 */
export function rosette(P, { cx, cy, R, K = 26, n = 15, K2 = 36, n2 = 12, id = 'ros', seed = 'ros' } = {}) {
  const lt = Math.atan2(0.75, 0.66);
  // one turn of the engine from th0, a little past the start so the seam closes
  let seam = 0;
  const wave = (rad, w0, w1) => {
    const m = Math.max(240, Math.ceil((TAU * R) / 2)), pts = [], ws = [], th0 = (seam++ * 2.39996) % TAU;
    for (let i = 0; i <= m + 4; i++) { const th = th0 + (i / m) * TAU, rr = rad(th); pts.push([cx + Math.cos(th) * rr, cy + Math.sin(th) * rr]); ws.push(lerp(w0, w1, 0.5 + 0.5 * Math.cos(th - lt))); }
    return runsOf(pts, ws, [], { taper: 3, swell: 0, minLen: 1 });
  };
  const rope = [], petal = [], rim = [];
  for (let k = 0; k < K; k++) { const ph = (TAU * k) / K; wave(th => R * (0.885 + 0.08 * Math.sin(n * th + ph)), 0.3, 0.8).forEach(L => rope.push(L)); }
  for (let k = 0; k < K2; k++) { const ph = (TAU * k) / K2; wave(th => R * (0.63 + 0.1 * Math.sin(n2 * th + ph) + 0.028 * Math.sin(3 * n2 * th - 2 * ph)), 0.4, 0.95).forEach(L => petal.push(L)); }
  const circle = (f, w0, w1) => wave(() => R * f, w0, w1);
  for (const [f, a, b] of [[1.0, 0.7, 1.6], [1.018, 0.4, 0.8], [0.79, 0.5, 1.2], [0.775, 0.35, 0.7], [0.5, 0.6, 1.4], [0.485, 0.35, 0.7]]) circle(f, a, b).forEach(L => rim.push(L));
  const nb = Math.round((TAU * R * 1.065) / Math.max(5, R * 0.025));
  for (let i = 0; i < nb; i++) { const th = (i / nb) * TAU, rr = R * 1.065, d = Math.max(1, R * 0.0045) * (0.85 + 0.3 * (0.5 + 0.5 * Math.cos(th - lt))); rim.push(mkDot(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, d, d)); }
  P.add(`${id}-rope`, rope); P.add(`${id}-petal`, petal, { ink: 1 }); P.add(`${id}-rim`, rim);
  return { groups: [`${id}-rim`, `${id}-rope`, `${id}-petal`], hole: 0.46 };
}

// ---------------------------------------------------------------- the medallion

/**
 * An oval medallion at (cx, cy), radii rx × ry: a bevelled frame between two rules (lines across
 * it, dark where the bevel turns from the light) and a ground of level lines, darker toward the
 * foot, that stop short of whatever `keep(x, y)` refuses (a numeral). Adds `${id}-frame` and
 * `${id}-ground`.
 */
export function medallion(P, { cx, cy, rx, ry, keep = null, sp = 3.2, id = 'med', seed = 'med' } = {}) {
  const n = Math.max(120, Math.ceil(((rx + ry) * Math.PI) / 2));
  const ring = f => ellipsePts(cx, cy, rx * f, ry * f, 0, n);
  const b = 0.13, Lx = -0.66, Ly = -0.75;
  const frameL = [
    ...outline(ring(1), { w: Math.max(1.2, rx * 0.012), vary: 0.9, run: rx * 2, pinch: 0.2, seed: `${seed}a` }),
    ...outline(ring(1 - b), { w: Math.max(0.8, rx * 0.007), vary: -0.6, run: rx * 2, pinch: 0.2, seed: `${seed}b` }),
    ...outline(ring(1 - b - 0.035), { w: Math.max(0.5, rx * 0.004), vary: 0.3, run: rx * 2, pinch: 0.3, seed: `${seed}c` }),
  ];
  // the bevel: short lines across the frame, swelling on the side turned from the light (and
  // the inner rule's side that faces it: the bevel slopes down inward)
  const o = ring(1 - 0.012), i = ring(1 - b + 0.012);
  const bev = between(o, i, { across: true, count: Math.round((Math.PI * (rx + ry) * (1 - b / 2)) / (sp * 1.1)), n, tone: (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, l = Math.hypot(dx, dy) || 1; return clamp(0.25 + 0.55 * (0.5 + 0.5 * (dx * -Lx + dy * -Ly) / l)); }, thr: 0.3, wMin: 0.3, wMax: Math.max(1.1, sp * 0.45), jit: 0.05, seed: `${seed}v`, taper: 2, swell: 0.2 });
  const inner = new Region([ring(1 - b - 0.06)], { cell: 1.5 });
  const ground = rule(inner, { angle: 0, spacing: sp, tone: (x, y) => clamp(0.32 + 0.3 * ((y - cy) / ry) + 0.12 * ((x - cx) / rx)), thr: 0.05, wMin: 0.3, wMax: Math.max(1.2, sp * 0.42), keep, taper: 4, swell: 0.15, seed: `${seed}g`, wobble: 0.1 });
  P.add(`${id}-frame`, [...frameL, ...bev]); P.add(`${id}-ground`, ground);
  return { groups: [`${id}-frame`, `${id}-ground`], ring: ring(1) };
}

// ---------------------------------------------------------------- the prism (a chart's column)

/**
 * A column standing on the ground line at (x, y) (its front face's lower left corner), `w` wide,
 * `h` high, `d` deep (drawn obliquely, up and to the right): its front face in upright lines,
 * the shaded side crossed, the top in a few light lines along it. `marked` crosses
 * the front face too. Adds `${id}-edge`, `-front`, `-side`, `-top`. Returns {front: ring, top:
 * y of the top}.
 */
export function prism(P, { x, y, w, h, d, sp = 3.2, marked = false, id = 'pr', seed = 'pr' } = {}) {
  const dy = d * 0.6, k = Math.max(2.6, sp);
  const front = [[x, y - h], [x + w, y - h], [x + w, y], [x, y]];
  const side = [[x + w, y - h], [x + w + d, y - h - dy], [x + w + d, y - dy], [x + w, y]];
  const top = [[x, y - h], [x + d, y - h - dy], [x + w + d, y - h - dy], [x + w, y - h]];
  const reg = r => new Region([r], { cell: 1.5, pad: 3 });
  const Rf = reg(front), Rs = reg(side), Rt = reg(top);
  const fT = (px, py) => clamp(0.3 + 0.22 * ((py - (y - h)) / Math.max(1, h)) + 0.1 * ((px - x) / w));
  const frontL = rule(Rf, { angle: Math.PI / 2, spacing: k, tone: fT, thr: 0.05, wMin: 0.35, wMax: k * 0.42, taper: 5, swell: 0.2, seed: `${seed}f`, wobble: 0.15 });
  if (marked) frontL.push(...rule(Rf, { angle: Math.PI / 2 + 1.1, spacing: k * 1.2, tone: (px, py) => fT(px, py) + 0.15, thr: 0.38, wMin: 0.25, wMax: k * 0.3, taper: 4, seed: `${seed}m`, wobble: 0.1 }));
  const sideL = [...rule(Rs, { angle: Math.PI / 2, spacing: k * 0.9, tone: 0.75, thr: 0.05, wMin: 0.4, wMax: k * 0.5, taper: 3, seed: `${seed}s`, wobble: 0.1 }), ...rule(Rs, { angle: -Math.atan2(dy, d), spacing: k * 1.1, tone: 0.65, thr: 0.2, wMin: 0.3, wMax: k * 0.32, taper: 3, seed: `${seed}t`, wobble: 0.1 })];
  const topL = rule(Rt, { angle: -Math.atan2(dy, d), spacing: k * 1.4, tone: 0.16, thr: 0.05, wMin: 0.25, wMax: k * 0.25, taper: 4, seed: `${seed}p`, wobble: 0.1 });
  const edge = [
    ...outline(front, { w: 1.1, vary: 0.8, run: 1e9, pinch: 0, seed: `${seed}e1` }),
    ...stroke([side[0], side[1], side[2]], { w: 1.3, w0: 0.6, w1: 1.2, taper: 2, swell: 0 }),
    ...stroke([top[0], top[1], top[2]], { w: 0.8, w0: 1, w1: 0.6, taper: 2, swell: 0 }),
  ];
  P.add(`${id}-edge`, edge); P.add(`${id}-front`, frontL); P.add(`${id}-side`, sideL); P.add(`${id}-top`, topL);
  return { groups: [`${id}-edge`, `${id}-front`, `${id}-side`, `${id}-top`], front, top: y - h - dy };
}

// ---------------------------------------------------------------- the landscape

/**
 * A mountain lake in a ruled frame `box` [x0, y0, x1, y1]: a sky of level lines, closer and
 * darker toward the top, round two clouds left white; a range of peaks whose faces turned from
 * the light are hatched down their slopes and crossed, their lit faces left as snow near the top;
 * wooded hills; the lake in level lines that carry the hills' and peaks' reflection and part for
 * the wind; a bank with pines in front. Groups `${id}-frame`, `-sky`, `-mount`, `-mountx`,
 * `-hills`, `-lake`, `-bank`, `-trees`. Returns {groups, washes}.
 */
export function landscape(P, { box, sp = 3.2, id = 'ls', seed = 'ls' } = {}) {
  const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0, r = rng(seed);
  const yh = y0 + h * 0.66, Hm = h * 0.44, Hh = h * 0.12;
  // the range: peaks and cols, each peak with an arête running down from it that parts the
  // face toward the light from the one away from it
  const cp = [[-0.03, 0.44], [0.08, 0.64], [0.17, 0.4], [0.235, 0.6], [0.26, 0.56], [0.3, 0.86], [0.385, 0.56], [0.43, 0.7], [0.45, 0.68], [0.5, 1.0], [0.6, 0.58], [0.71, 0.8], [0.76, 0.62], [0.8, 0.5], [0.9, 0.68], [1.03, 0.4]];
  const lin = fx => { let i = 0; while (i < cp.length - 2 && cp[i + 1][0] < fx) i++; const [a, ha] = cp[i], [b, hb] = cp[i + 1], t = clamp((fx - a) / (b - a)); const up = hb > ha; return lerp(ha, hb, up ? Math.pow(t, 1.25) : 1 - Math.pow(1 - t, 1.25)); };
  const crag = fx => 0.07 * (vn(fx * 16, 1, 3) - 0.5) + 0.04 * (1 - Math.abs(2 * vn(fx * 45, 2, 3) - 1) - 0.5) + 0.015 * (vn(fx * 140, 4, 3) - 0.5);
  const ridge = x => { const fx = (x - x0) / w; return yh - Hm * (lin(fx) + crag(fx)); };
  const forest = x => 2.2 * Math.abs(Math.sin(x * 0.55 + vn(x * 0.1, 8, 1) * 3)) * (0.5 + vn(x * 0.07, 9, 1));
  const hill = x => { const fx = (x - x0) / w; return yh - Hh * (0.3 + 0.5 * vn(fx * 5 + 2, 3, 5) + 0.2 * vn(fx * 13, 4, 5)) - forest(x); };
  const tops = cp.map(([fx, fh], i) => ({ i, fx, fh })).filter(({ i }) => i > 0 && i < cp.length - 1 && cp[i][1] > cp[i - 1][1] && cp[i][1] > cp[i + 1][1]);
  const arete = tops.map(({ fx, i }) => { const px = x0 + w * fx, py = ridge(px), k = 0.18 + 0.25 * vn(i, 5, 7); return { px, py, k, i }; });
  // the valleys between the peaks: from each col down, wandering a little
  const vals = arete.slice(0, -1).map((a, j) => { const b = arete[j + 1]; let cx = a.px, cy = -1e9; for (let x = a.px; x <= b.px; x += 2) { const y = ridge(x); if (y > cy) { cy = y; cx = x; } } return { cx, cy, k: (vn(j, 6, 7) - 0.5) * 0.5, j }; });
  const valX = (v, y) => v.cx + (y - v.cy) * v.k + 14 * (vn(y * 0.02, v.j, 4) - 0.5);
  const faceOf = (x, y) => {
    let k = 0; while (k < vals.length && x > valX(vals[k], y)) k++;
    const A = arete[k], xa = A.px + (y - A.py) * A.k + 6 * (vn(y * 0.03, A.i, 9) - 0.5);
    return { shadow: smooth(-3, 3, x - xa), A };
  };
  const xs = []; for (let x = x0; x <= x1 + 0.1; x += 2) xs.push(x);
  const mountRing = [[x0, yh], ...xs.map(x => [x, ridge(x)]), [x1, yh]];
  const hillRing = [[x0, yh + 1], ...xs.map(x => [x, hill(x)]), [x1, yh + 1]];
  const Rm = new Region([mountRing], { cell: 2 }), Rh = new Region([hillRing], { cell: 2 });
  // the bank in front, lower left, and its pines
  const bankTop = x => y1 - h * (0.2 * Math.pow(clamp(1 - (x - x0) / (w * 0.42)), 0.8) + 0.012 * vn(x * 0.05, 7, 2));
  const bankRing = [[x0, y1], ...xs.filter(x => x <= x0 + w * 0.43).map(x => [x, bankTop(x)]), [x0 + w * 0.43, y1]];
  const Rb = new Region([bankRing], { cell: 2 });
  // sky: two clouds kept white
  const clouds = [[0.24, 0.17, 1], [0.74, 0.11, 0.8]].map(([fx, fy, s]) => [0, 1, 2, 3, 4].map(k => [x0 + w * (fx + (k - 2) * 0.035 * s), y0 + h * (fy + (k % 2 ? -0.012 : 0.01) * s), h * (0.035 + 0.02 * (k === 2)) * s * (1 + 0.2 * r())]));
  // how deep in a cloud (0 outside, 1 in its heart): the lines thin out into it
  const cloudK = (x, y) => { let m = -1; for (const cl of clouds) { const base = Math.max(...cl.map(c => c[1])) + cl[2][2] * 0.3; if (y > base + 4) continue; for (const [cx, cy, cr] of cl) m = Math.max(m, 1 - Math.hypot(x - cx, (y - cy) * 1.5) / cr); } return m; };
  const skyRing = [[x0, y0], [x1, y0], ...xs.slice().reverse().map(x => [x, ridge(x)])];
  const Rs = new Region([skyRing], { cell: 2 });
  const sky = rule(Rs, { angle: 0, spacing: sp * 1.05, tone: (x, y) => clamp(0.45 - 0.38 * ((y - y0) / (yh - y0 - Hm * 0.5))) * (1 - smooth(-0.25, 0.2, cloudK(x, y))), thr: 0.06, wMin: 0.25, wMax: sp * 0.36, taper: 10, swell: 0.1, seed: `${seed}s`, wobble: 0.2, minLen: 6 });
  // mountains: lines down the fall line, heavier on the faces turned from the light, crossed in
  // their darks; the lit faces bare near the top, as snow; gullies streak both
  const mT = (x, y) => {
    const { shadow } = faceOf(x, y), dd = y - ridge(x);
    const valley = (x - (shadow > 0.5 ? 1 : -1) * dd * 0.5) / sp;
    const gully = vn(valley * 0.14, 3, 13) - 0.5;
    const crags = vn(valley * 0.47, dd / sp * 0.11, 42) - 0.5;
    const snow = (1 - shadow) * (1 - smooth(Hm * 0.06, Hm * 0.32, dd + (gully * 0.29 + crags * 0.16) * Hm));
    return clamp(((0.13 + 0.56 * shadow) * (1 - 0.25 * smooth(0, Hm * 0.9, dd)) + gully * (0.13 + 0.22 * shadow) + crags * 0.19) * (1 - snow) + 0.06);
  };
  const front = (x, y) => !Rh.inside(x, y);
  const mount = flow(Rm, (x, y) => (faceOf(x, y).shadow > 0.5 ? Math.atan2(1, 0.5) : Math.atan2(1, -0.62)), { spacing: sp * 1.15, tone: mT, thr: 0.1, wMin: 0.25, wMax: sp * 0.42, keep: front, seed: `${seed}m`, maxTurn: 0.5, taper: 8, swell: 0.25, wobble: 0.1 });
  const mountx = rule(Rm, { angle: -0.5, spacing: sp * 1.3, tone: (x, y) => mT(x, y) * faceOf(x, y).shadow, thr: 0.48, wMin: 0.25, wMax: sp * 0.28, keep: front, taper: 5, seed: `${seed}mx`, wobble: 0.15 });
  const mEdge = outline(xs.map(x => [x, ridge(x)]), { closed: false, w: 1.1, taper: 20, keep: front, seed: `${seed}me` });
  // hills: dark woods, lines along their shape, tree crowns dotted along the top
  const hTop = xs.map(x => [x, hill(x) + 1.5]), hBot = xs.map(x => [x, yh - 0.5]);
  const hills = [...between(hTop, hBot, { count: Math.max(3, Math.round(Hh * 0.55 / (sp * 0.95))), n: xs.length, tone: (x, y) => clamp(0.55 + 0.2 * vn(x * 0.03, y * 0.03, 9)), thr: 0.1, wMin: 0.4, wMax: sp * 0.5, seed: `${seed}h`, wobble: 0.3, jit: 0.2 }), ...outline(xs.map(x => [x, hill(x)]), { closed: false, w: 1.0, taper: 10, seed: `${seed}he` })];
  for (let x = x0 + 2; x < x1 - 2; x += sp * 1.6) { const yy = hill(x) + 1 + r() * Hh * 0.35, rr = lerp(0.8, 1.6, r()); hills.push(mkDot(x + (r() - 0.5) * sp, yy, rr, rr * 1.8, Math.PI / 2)); }
  // the lake: level lines, closer toward the far shore, with the reflections and the wind's lanes
  const lake = [], ly1 = y1;
  const nL = Math.round((ly1 - yh) / (sp * 1.25));
  const lanes = [[0.18, 0.5, 0.35], [0.42, 0.62, 0.85], [0.66, 0.2, 0.55]];
  for (let j = 1; j <= nL; j++) {
    const f = Math.pow(j / nL, 1.35), y = yh + (ly1 - yh) * f, pts = [], ws = [];
    for (let x = x0 + 1; x <= x1 - 1; x += 2) {
      if (Rb.inside(x, y)) { pts.push([x, y]); ws.push(0); continue; }
      const ripple = (vn(x / sp * 0.07, j, 11) - 0.5) * (0.8 + f * 4.5);
      const my = yh - (y - yh) * 1.05 + ripple * sp;
      const refl = Rh.inside(x, my) ? 0.62 : Rm.inside(x, my) ? 0.8 * mT(x, my) : 0;
      const lane = lanes.some(([ly, lx, lw]) => Math.abs(f - ly) < 0.012 && Math.abs((x - x0) / w - lx) < lw / 2);
      const t = lane ? 0 : clamp(0.1 + 0.25 * f + refl * (1 - 0.5 * f) + (vn(x * 0.01, j * 0.3, 12) - 0.5) * 0.12);
      pts.push([x, y]); ws.push(widthAt(t, { thr: 0.08, wMin: 0.3, wMax: sp * (0.3 + 0.25 * f) }));
    }
    runsOf(pts, ws, lake, { taper: 8, swell: 0.15 });
  }
  // the bank: lines along it, dark; its edge
  const bank = [...between(xs.filter(x => x <= x0 + w * 0.43).map(x => [x, bankTop(x) + 1]), xs.filter(x => x <= x0 + w * 0.43).map(x => [x, y1 - 1]), { count: Math.round(h * 0.2 / (sp * 0.95)), n: 200, tone: (x, y) => clamp(0.6 + 0.2 * (y - bankTop(x)) / (h * 0.2)), thr: 0.1, wMin: 0.4, wMax: sp * 0.5, keep: (x, y) => Rb.inside(x, y), seed: `${seed}b`, wobble: 0.4 }), ...outline(xs.filter(x => x <= x0 + w * 0.43).map(x => [x, bankTop(x)]), { closed: false, w: 1.3, taper: 12, seed: `${seed}be` })];
  // pines on the bank: a trunk and tiers of short down-swept strokes, heavier on the shaded side
  const trees = [];
  for (const [fx, fh] of [[0.045, 0.62], [0.11, 0.48], [0.175, 0.36], [0.235, 0.24]]) {
    const tx = x0 + w * fx, base = bankTop(tx) + h * 0.01, top = base - h * fh, th = base - top;
    trees.push(...stroke([[tx, base], [tx + (r() - 0.5) * 2, top]], { w: Math.max(1.4, th * 0.012), w0: 1, w1: 0.2, taper: 6 }));
    const tiers = Math.round(th / (sp * 2.1));
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers, y = top + th * 0.03 + f * th * 0.9, half = th * (0.03 + 0.17 * Math.pow(f, 0.9)) * (0.85 + 0.3 * r());
      for (const sg of [-1, 1]) {
        const n = Math.max(1, Math.round(half / (sp * 1.1)));
        for (let q = 0; q < n; q++) {
          const a = (q + 0.5) / n, sx = tx + sg * half * a * 0.25, ex = tx + sg * half * (0.35 + 0.65 * a);
          trees.push(...stroke([[sx, y + half * 0.05 * a], [ex, y + half * (0.18 + 0.12 * a) + (r() - 0.5) * 2]], { w: (sg > 0 ? 1.5 : 0.9) * (0.7 + 0.5 * f), w0: 1, w1: 0.25, taper: 3 }));
        }
      }
    }
  }
  const frameL = [...outline([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { w: 1.8, vary: 0.6, run: 1e9, pinch: 0, seed: `${seed}f` }), ...outline([[x0 - 7, y0 - 7], [x1 + 7, y0 - 7], [x1 + 7, y1 + 7], [x0 - 7, y1 + 7]], { w: 0.7, vary: 0.4, run: 1e9, pinch: 0, seed: `${seed}g` })];
  P.add(`${id}-frame`, frameL); P.add(`${id}-sky`, sky); P.add(`${id}-mount`, [...mEdge, ...mount]); P.add(`${id}-mountx`, mountx); P.add(`${id}-hills`, hills); P.add(`${id}-lake`, lake); P.add(`${id}-bank`, bank); P.add(`${id}-trees`, clipLines(trees, (x, y) => x > x0 + 1.5 && x < x1 - 1.5 && y > y0 + 1.5 && y < y1 - 1.5));
  const lakeRing = [[x0, yh], [x1, yh], [x1, y1], [x0, y1]];
  const washes = [
    { rings: [skyRing], pigment: '#b7cbe0', alpha: 0.5, from: [x0 + w * 0.5, y0] },
    { rings: [mountRing], pigment: '#bcb5c9', alpha: 0.4, from: [x0 + w * 0.5, yh - Hm] },
    { rings: [hillRing], pigment: '#98ad78', alpha: 0.5, from: [x0 + w * 0.3, yh] },
    { rings: [lakeRing], pigment: '#a2c2c6', alpha: 0.45, from: [x0 + w * 0.6, y1] },
    { rings: [bankRing], pigment: '#8d9a62', alpha: 0.5, from: [x0, y1] },
  ];
  return { groups: [`${id}-frame`, `${id}-sky`, `${id}-mount`, `${id}-mountx`, `${id}-hills`, `${id}-lake`, `${id}-bank`, `${id}-trees`], washes, yh };
}

// ---------------------------------------------------------------- the mushroom

/**
 * A field mushroom standing at (cx, base), `Hm` high: its cap cut in lines down the dome from
 * the crown to the rim (each one swelling on its shaded side: the taille), the
 * gills under it radiating from the stem and crossed where the cap shades them (the cross
 * hatch), the stem laid in dots (the stipple), grass at its foot. Groups `${id}-cap`, `-gills`,
 * `-gillx`, `-stem`, `-edge`, `-grass`. Returns {groups, washes, spots: {line, cross, dots}}.
 */
export function mushroom(P, { cx, base, Hm, sp = 3.2, id = 'mu', seed = 'mu' } = {}) {
  const r = rng(seed), rc = Hm * 0.52, hc = Hm * 0.36, yc = base - Hm * 0.62, drop = rc * 0.2;
  const rsT = Hm * 0.09, rsB = Hm * 0.12, ys = yc + drop * 0.55;
  // the cap: a dome, seen a little from above; its rim an ellipse's front half
  const capTop = [], rim = [];
  for (let i = 0; i <= 120; i++) { const a = Math.PI + (i / 120) * Math.PI; capTop.push([cx + rc * Math.cos(a) * (1 + 0.04 * Math.sin(a * 3)), yc + hc * Math.sin(a)]); }
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI; rim.push([cx + rc * Math.cos(a), yc + drop * Math.sin(a) * 0.5]); }
  const capRing = [...capTop, ...rim.slice(1, -1)];
  const Rcap = new Region([capRing], { cell: 1.5 });
  const capT = (x, y) => { const nx = (x - cx) / rc, ny = (y - (yc - hc * 0.15)) / (hc * 1.15), d2 = nx * nx + ny * ny, nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2))); return clamp(0.78 * (1 - Math.max(0, nx * -0.6 + ny * -0.68 + nz * 0.42)) + 0.06); };
  // meridians from the crown down to the rim, evenly spaced across the cap; where they crowd
  // toward the crown every other one stops short, as an engraver lets them drop out
  const cap = [], nM = Math.round((2 * rc) / (sp * 1.7));
  for (let k = 0; k < nM; k++) {
    const ph = Math.acos(1 - (2 * (k + 0.5)) / nM), pts = [], th0 = 0.12 + (k % 2 ? 0.3 : 0) + (k % 4 === 1 ? 0.2 : 0);
    for (let i = 0; i <= 80; i++) { const th = th0 + (i / 80) * (Math.PI / 2 - th0); pts.push([cx - rc * Math.sin(th) * Math.cos(ph), yc - hc * Math.cos(th) + drop * 0.5 * Math.sin(th) * Math.sin(ph)]); }
    runsOf(pts, pts.map(([x, y]) => (Rcap.inside(x, y) ? widthAt(capT(x, y), { thr: 0.1, wMin: 0.35, wMax: sp * 0.62, gamma: 1.1 }) : 0)), cap, { taper: 16, swell: 0.4 });
  }
  // the gills: a crescent under the rim, lines radiating from the stem's top
  const under = [];
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI; under.push([cx + rc * 0.97 * Math.cos(a), yc + drop * Math.sin(a) * 1.25 + 2]); }
  const gillRing = [...rim, ...under.slice().reverse()];
  const Rg = new Region([gillRing], { cell: 1 });
  const gT = (x, y) => clamp(0.3 + 0.35 * (1 - Math.abs(x - cx) / rc) + 0.15 * ((x - cx) / rc));
  const gills = [], gillx = [], nG = Math.round((Math.PI * rc) / (sp * 0.9));
  for (let k = 0; k < nG; k++) {
    const a = Math.PI * (k + 0.5) / nG, ex = cx + rc * Math.cos(a), ey = yc + drop * Math.sin(a) * 1.3, pts = [];
    for (let i = 0; i <= 30; i++) { const f = i / 30; pts.push([lerp(cx, ex, f), lerp(ys - drop * 0.15, ey, f)]); }
    runsOf(pts, pts.map(([x, y]) => (Rg.inside(x, y) ? widthAt(gT(x, y), { thr: 0.1, wMin: 0.3, wMax: sp * 0.32 }) : 0)), gills, { taper: 4, swell: 0.2 });
  }
  for (let j = 1; j <= 5; j++) { const f = j / 6, pts = []; for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI; pts.push([cx + rc * 0.97 * Math.cos(a), yc + drop * Math.sin(a) * (0.5 + 0.75 * f) + f]); } runsOf(pts, pts.map(([x, y]) => (Rg.inside(x, y) ? widthAt(gT(x, y) - 0.05, { thr: 0.55, wMin: 0.25, wMax: sp * 0.3 }) : 0)), gillx, { taper: 6 }); }
  // the stem: a little swollen at its foot, in dots: denser on the shaded side and under the cap
  const stemL = [], stemR = [];
  for (let i = 0; i <= 40; i++) { const f = i / 40, y = lerp(ys, base, f), rr = lerp(rsT, rsB, f) * (1 + 0.35 * smooth(0.7, 1, f) * Math.sin(Math.PI * (f - 0.7) / 0.3 * 0.5 + 0.2)); stemL.push([cx - rr, y]); stemR.push([cx + rr, y]); }
  const stemRing = [...stemL, ...stemR.slice().reverse()];
  const Rs = new Region([stemRing], { cell: 1 });
  const sT = (x, y) => { const f = clamp((y - ys) / (base - ys)), rr = lerp(rsT, rsB, f), n = clamp((x - cx) / rr, -1, 1); return clamp(0.12 + 0.5 * (0.5 + 0.5 * n) + 0.45 * (1 - smooth(0, 0.22, f)) + 0.1 * smooth(0.85, 1, f)); };
  // the cap's shadow on the top of the stem is crossed; lower down the stem turns to dots
  const fOf = y => clamp((y - ys) / (base - ys)), shT = (x, y) => clamp(sT(x, y) * (1 - smooth(0.22, 0.4, fOf(y))) + 0.12 * (1 - fOf(y)));
  const stem = stipple(Rs, { spacing: sp * 0.95, tone: (x, y) => sT(x, y) * smooth(0.24, 0.42, fOf(y)), thr: 0.1, r: [0.35, 1.05], gamma: 1.1, seed: `${seed}d` });
  const stemx = [...rule(Rs, { angle: 0.5, spacing: sp * 1.25, tone: shT, thr: 0.2, wMin: 0.3, wMax: sp * 0.36, taper: 4, swell: 0.2, seed: `${seed}x1`, wobble: 0.1 }), ...rule(Rs, { angle: -0.55, spacing: sp * 1.35, tone: shT, thr: 0.42, wMin: 0.25, wMax: sp * 0.3, taper: 4, swell: 0.2, seed: `${seed}x2`, wobble: 0.1 })];
  const edge = [...outline(capRing, { w: 1.2, vary: 0.9, run: rc, seed: `${seed}e` }), ...outline(stemL, { closed: false, w: 0.6, taper: 6, seed: `${seed}l` }), ...outline(stemR, { closed: false, w: 1.3, taper: 6, seed: `${seed}r` }), ...outline(under, { closed: false, w: 0.7, taper: 10, seed: `${seed}u` })];
  // grass at the foot, and its shadow on the ground to the right
  const grass = [];
  for (let i = 0; i < 26; i++) {
    const gx = cx + (r() - 0.5) * rc * 2.2, gh = Hm * lerp(0.05, 0.16, r()) * (1 - 0.5 * Math.abs(gx - cx) / (rc * 1.1)), lean = (r() - 0.5) * 0.8, gy = base + (r() - 0.3) * 4;
    grass.push(...stroke(spline([[gx, gy], [gx + lean * gh * 0.4, gy - gh * 0.55], [gx + lean * gh, gy - gh]], 2), { w: lerp(0.8, 1.6, r()), w0: 1, w1: 0.1, taper: 6 }));
  }
  for (let j = 0; j < 6; j++) { const y = base + 1.5 + j * sp * 0.9, l = rc * (1.4 - j * 0.18); grass.push(...stroke([[cx - l * 0.4, y], [cx + l * 0.2, y], [cx + l, y]], { w: 1.1 - j * 0.12, w0: 0.4, w1: 0.3, taper: l * 0.3, swell: 0.6 })); }
  P.add(`${id}-edge`, edge); P.add(`${id}-cap`, cap); P.add(`${id}-gills`, gills); P.add(`${id}-gillx`, [...gillx, ...stemx]); P.add(`${id}-stem`, stem); P.add(`${id}-grass`, grass);
  const washes = [
    { rings: [capRing], pigment: '#c98a5c', alpha: 0.55, from: [cx - rc * 0.3, yc - hc * 0.6] },
    { rings: [gillRing], pigment: '#d9b9a0', alpha: 0.5, from: [cx, yc] },
    { rings: [stemRing], pigment: '#eadcc0', alpha: 0.6, from: [cx, base] },
  ];
  return { groups: [`${id}-edge`, `${id}-cap`, `${id}-gills`, `${id}-gillx`, `${id}-stem`, `${id}-grass`], washes, spots: { line: [cx + rc * 0.45, yc - hc * 0.45], cross: [cx + rsT * 0.15, lerp(ys, base, 0.13)], dots: [cx + rsT * 0.2, lerp(ys, base, 0.62)] } };
}

// ---------------------------------------------------------------- the wreath

/**
 * A wreath of two leafy sprays on an oval about (cx, cy), radii rx × ry, their stems crossed at
 * the foot and tied there with a ribbon whose two tails fall away with a twist; the top is left
 * open by `gap` (radians). `n` nodes to a spray, a leaf outside and a smaller one inside at each,
 * smaller toward the tip, and a pair of berries at every third node. Every leaf: its outline and
 * midrib, lines along the half turned from the light that swell by the midrib, a few fine ones
 * on the lit half that go on in dots, and on the leaves in shade a second layer across, like
 * veins. Lines carry `k` (0 at the foot, 1 at the tips). Groups `${id}-stem`, `-leaf`
 * (outlines, midribs), `-shade` (the lines along), `-cross`, `-berry`, `-ribbon` (its edges),
 * `-ribbonx` (its lines). Returns {groups, washes, knot, box}.
 */
export function laurel(P, { cx, cy, rx, ry, gap = 0.62, n = 16, size = 0.36, sp = 3.2, id = 'lau', seed = 'lau' } = {}) {
  const r = rng(seed), R = Math.min(rx, ry), Lx = -0.66, Ly = -0.75;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], nrm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  // ---- the ribbon first: everything else passes behind it
  const knot = [cx, cy + ry * 1.025], W0 = R * 0.082, rib = [], ribx = [], ribRings = [];
  const tails = [-1, 1].map(s => {
    const cp = [[0.02, 0.02], [0.12, 0.1], [0.26, 0.13], [0.4, 0.13], [0.52, 0.2], [0.58, 0.31], [0.56, 0.42]].map(([a, b]) => [knot[0] + s * R * a, knot[1] + R * b]);
    const C = toN(spline(cp, 2), 130), m = C.length;
    // the band turns over once on its way down: seen edge-on it narrows, never quite to nothing
    const tw = u => { const c = Math.cos(Math.PI * smooth(0.42, 0.7, u)); return Math.sign(c || 1) * Math.max(0.16, Math.abs(c)); }, A = [], B = [], Nn = [];
    for (let i = 0; i < m; i++) {
      const u = i / (m - 1), a = C[Math.max(0, i - 1)], b = C[Math.min(m - 1, i + 1)], [tx, ty] = nrm(sub(b, a)), w = W0 * tw(u) * (1 + 0.15 * u) * 0.5;
      Nn.push([-ty, tx]); A.push([C[i][0] - ty * w, C[i][1] + tx * w]); B.push([C[i][0] + ty * w, C[i][1] - tx * w]);
    }
    // the swallowtail: a notch cut into the end
    const [tx, ty] = nrm(sub(C[m - 1], C[m - 4])), notch = [C[m - 1][0] - tx * W0 * 0.55, C[m - 1][1] - ty * W0 * 0.55];
    return { s, C, A, B, Nn, tw, notch };
  });
  const kh = R * 0.08, kw = R * 0.05, kring = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, c = Math.cos(a), sn = Math.sin(a); kring.push([knot[0] + kw * Math.sign(c) * Math.pow(Math.abs(c), 0.5), knot[1] + kh * Math.sign(sn) * Math.pow(Math.abs(sn), 0.5)]); }
  for (const T of tails) ribRings.push([...T.A, T.notch, ...T.B.slice().reverse()]);
  ribRings.push(kring);
  const Rrib = new Region(ribRings, { cell: 1.5 });
  const free = (x, y) => !Rrib.inside(x, y);
  for (const T of tails) {
    const m = T.C.length;
    // its edges, heavier where the band turns from the light; the end notched
    for (const E of [T.A, T.B]) stroke(E, { w: sp * 0.36, w0: 1.1, w1: 0.8, taper: 3, swell: 0.1 }).forEach(L => rib.push(L));
    stroke([T.A[m - 1], T.notch, T.B[m - 1]], { w: sp * 0.3, w0: 1, w1: 1, taper: 2, swell: 0 }).forEach(L => rib.push(L));
    // lines along the band: few and fine on its face, close and dark on its back after the twist
    const nl = Math.max(4, Math.round(W0 / (sp * 0.95)));
    for (let k = 0; k < nl; k++) {
      const f = (k + 0.5) / nl - 0.5, pts = [], ws = [];
      for (let i = 0; i < m; i++) {
        const u = i / (m - 1), c = T.tw(u), w = W0 * c * (1 + 0.15 * u), p = [T.C[i][0] + T.Nn[i][0] * f * w, T.C[i][1] + T.Nn[i][1] * f * w];
        // face: shaded toward one edge (the band curls) and toward the twist; back: dark all over
        const tn = c > 0 ? clamp(0.2 + 0.4 * clamp(0.5 - f * (T.s > 0 ? 1 : -1)) + 0.45 * (1 - smooth(0.2, 0.85, Math.abs(c)))) : clamp(0.68 + 0.22 * (1 - smooth(0.16, 0.8, -c)) + 0.1 * Math.abs(f));
        pts.push(p); ws.push(u > 0.985 ? 0 : widthAt(tn, { thr: 0.2, wMin: 0.3, wMax: sp * 0.55, gamma: 1.1 }));
      }
      runsOf(pts, ws, ribx, { taper: 5, swell: 0.2 });
    }
    // the back crossed, short lines from edge to edge
    for (let i = 4; i < m - 3; i += 3) {
      const u = i / (m - 1), c = T.tw(u);
      if (c > -0.25) continue;
      ribx.push(...stroke([T.A[i], T.B[Math.min(m - 1, i + 2)]], { w: sp * 0.22, w0: 1, w1: 1, taper: 2, swell: 0.4 }));
    }
  }
  // the knot: a band wound round the stems, lines along it darker at its sides
  outline(kring, { w: sp * 0.38, vary: 0.8, run: 40, light: [Lx, Ly], seed: `${seed}k` }).forEach(L => rib.push(L));
  rule(new Region([kring], { cell: 1 }), { angle: Math.PI / 2, spacing: sp * 0.95, tone: TONE.cyl(knot[0], knot[1] - kh, knot[0], knot[1] + kh, kw, { k: 1.1 }), thr: 0.12, wMin: 0.3, wMax: sp * 0.5, taper: 4, wobble: 0.1, seed: `${seed}kn` }).forEach(L => ribx.push(L));
  tag(rib, 0); tag(ribx, 0);
  // ---- the sprays
  const stems = [], leafL = [], shadeL = [], crossL = [], berryL = [], leaves = [], washRings = [], berryRings = [];
  const Ep = (s, t) => {
    const th = Math.PI / 2 + s * lerp(-0.075, Math.PI - gap / 2, t), rho = 1 + 0.05 * Math.pow(1 - smooth(0, 0.14, t), 2);
    return [cx + rho * rx * Math.cos(th), cy + rho * ry * Math.sin(th)];
  };
  for (const s of [1, -1]) {
    const S = curveOf(t => Ep(s, t), 160);
    tag(clipLines(stroke(S, { w: sp * 1.05, w0: 1, w1: 0.3, taper: 1, swell: 0.1 }), free, { taper: 1 }), 0).forEach(L => stems.push(L));
    const tan = t => nrm(sub(Ep(s, t + 0.004), Ep(s, t - 0.004)));
    const outw = t => { const p = Ep(s, t); return nrm([(p[0] - cx) / rx, (p[1] - cy) / ry]); };
    for (let i = 0; i < n; i++) {
      const t = 0.1 + 0.85 * Math.pow(i / (n - 1), 0.95);
      for (const side of [1, -1]) {
        const tt = side > 0 ? t : t + 0.32 / n, d = tan(tt), o = outw(tt), B = Ep(s, tt);
        if (tt > 0.985) continue;
        const a = (side > 0 ? 0.52 : 0.44) + (r() - 0.5) * 0.16;
        const dir = nrm([d[0] * Math.cos(a) + side * o[0] * Math.sin(a), d[1] * Math.cos(a) + side * o[1] * Math.sin(a)]);
        const Ll = size * R * (1 - 0.45 * tt) * (side > 0 ? 1 : 0.78) * (0.88 + 0.24 * r()), Wl = Ll * 0.17;
        leaves.push({ s, side, tt, B, dir, d, Ll, Wl, z: -tt + (side > 0 ? 0.01 : 0) });
      }
      // a pair of berries in the axil of every third node, outside
      if (i % 3 === 2) {
        const d = tan(t), o = outw(t), B = Ep(s, t), rb = R * 0.034;
        for (const [fo, fd] of [[1.25, 0.6], [2.6, 1.7]]) berryRings.push({ c: [B[0] + o[0] * rb * fo + d[0] * rb * fd, B[1] + o[1] * rb * fo + d[1] * rb * fd], r: rb * (fo > 2 ? 0.88 : 1) });
      }
    }
    // the tip: a last leaf straight on
    const tE = 0.985, d = tan(tE), B = Ep(s, tE);
    leaves.push({ s, side: 0, tt: 1, B, dir: d, d, Ll: size * R * 0.5, Wl: size * R * 0.5 * 0.17, z: -1.1 });
  }
  // every leaf's shape: a midrib bowing toward the stem's way, widest a little below the middle
  const pw = s => (Math.pow(Math.max(0, s), 0.55) * Math.pow(Math.max(0, 1 - s), 0.9)) / 0.3816;
  for (const Lf of leaves) {
    const { B, dir, d, Ll, Wl } = Lf, dd = d[0] * dir[0] + d[1] * dir[1];
    let q = [d[0] - dd * dir[0], d[1] - dd * dir[1]]; q = Math.hypot(q[0], q[1]) < 1e-3 ? [0, 0] : nrm(q);
    const B0 = [B[0] + dir[0] * Ll * 0.05, B[1] + dir[1] * Ll * 0.05], mm = 44, M = [], Nm = [], hw = [];
    for (let i = 0; i <= mm; i++) { const s = i / mm; M.push([B0[0] + Ll * (dir[0] * s + q[0] * 0.13 * s * s), B0[1] + Ll * (dir[1] * s + q[1] * 0.13 * s * s)]); hw.push(Wl * pw(s)); }
    for (let i = 0; i <= mm; i++) { const [tx, ty] = nrm(sub(M[Math.min(mm, i + 1)], M[Math.max(0, i - 1)])); Nm.push([-ty, tx]); }
    const ring = []; for (let i = 0; i <= mm; i++) ring.push([M[i][0] + Nm[i][0] * hw[i], M[i][1] + Nm[i][1] * hw[i]]);
    for (let i = mm; i >= 0; i--) ring.push([M[i][0] - Nm[i][0] * hw[i], M[i][1] - Nm[i][1] * hw[i]]);
    Object.assign(Lf, { M, Nm, hw, ring, bb: bbox([ring], 2), B0 });
  }
  leaves.forEach(Lf => { Lf.R = new Region([Lf.ring], { cell: 1 }); });
  for (const Lf of leaves) {
    const { M, Nm, hw, ring, bb, tt, side, B0 } = Lf, mm = M.length - 1, kk = tt;
    const front = leaves.filter(o => o !== Lf && o.z > Lf.z && o.bb[0] < bb[2] && o.bb[2] > bb[0] && o.bb[1] < bb[3] && o.bb[3] > bb[1]);
    const keep = (x, y) => free(x, y) && !front.some(o => o.R.inside(x, y));
    // how far into the wreath's shade it sits: the lower right, and the inner leaves
    const mid = M[Math.round(mm * 0.4)], pos = nrm([mid[0] - cx, mid[1] - cy]), dark = clamp(0.5 + 0.5 * (pos[0] * -Lx + pos[1] * -Ly) * 0.9 + (side < 0 ? 0.15 : 0));
    const own = [];
    outline(ring, { w: sp * 0.34, vary: 0.85, run: 50, pinch: 0.3, light: [Lx, Ly], keep, seed: `${seed}o${leaves.indexOf(Lf)}` }).forEach(L => own.push(L));
    const rib0 = []; for (let i = 0; i <= Math.round(mm * 0.92); i++) rib0.push(M[i]);
    runsOf([B0, ...rib0], [B0, ...rib0].map(([x, y], i) => (keep(x, y) ? sp * 0.3 * lerp(1.1, 0.25, i / rib0.length) : 0)), own, { taper: 6, swell: 0.1 });
    tag(own, kk).forEach(L => leafL.push(L));
    // the halves: which one turns from the light
    const nMid = Nm[Math.round(mm * 0.4)];
    for (const sg of [1, -1]) {
      const facing = sg * nMid[0] * Lx + sg * nMid[1] * Ly, shadow = facing < 0;
      const base = shadow ? 0.58 + 0.32 * dark : 0.14 + 0.16 * dark, nl = Math.max(2, Math.round(Lf.Wl / (sp * 0.9))), out = [], dots = [];
      for (let k = 0; k < nl; k++) {
        const f = (k + 0.55) / nl;
        if (!shadow && f < 0.45) continue;
        const pts = [], tn = [];
        for (let i = 0; i <= mm; i++) {
          const s = i / mm, x = M[i][0] + sg * Nm[i][0] * hw[i] * f, y = M[i][1] + sg * Nm[i][1] * hw[i] * f;
          pts.push([x, y]);
          // the lines stop where the leaf narrows too much to hold them apart
          const room = (hw[i] / nl) / (sp * 0.42);
          tn.push(!keep(x, y) || room < 1 ? -1 : clamp(base * (shadow ? 1.15 - 0.45 * f : 1.4 - 0.9 * f) * (0.55 + 0.45 * Math.sin(Math.PI * clamp(s * 1.1)))));
        }
        runsOf(pts, tn.map(t => (t < 0 ? 0 : widthAt(t, { thr: 0.14, wMin: 0.3, wMax: sp * 0.66, gamma: 1.1 }))), out, { taper: 8, swell: 0.3 });
        if (!shadow) dotted(pts, tn, 0.14, { out: dots, lo: 0.04, gap: sp * 0.9, r: [0.35, 0.7] }, r);
      }
      tag(out, kk).forEach(L => shadeL.push(L)); tag(dots, kk).forEach(L => shadeL.push(L));
      // in the wreath's shade the dark half is crossed, short lines from the midrib out like veins
      if (shadow && dark > 0.45) {
        const nv = Math.round((Lf.Ll * 0.8) / (sp * 1.5)), veins = [];
        for (let k = 0; k < nv; k++) {
          const s0 = 0.1 + 0.75 * ((k + 0.5) / nv), i0 = Math.round(s0 * mm), i1 = Math.min(mm, Math.round((s0 + 0.1) * mm));
          const a = M[i0], b = [M[i1][0] + sg * Nm[i1][0] * hw[i1] * 0.92, M[i1][1] + sg * Nm[i1][1] * hw[i1] * 0.92];
          const pts = curveOf(u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], 10);
          const v = clamp((dark - 0.45) * 1.8) * (0.6 + 0.4 * Math.sin(Math.PI * s0));
          runsOf(pts, pts.map(([x, y], j) => (keep(x, y) ? sp * 0.26 * v * (1 - 0.6 * j / 10) : 0)), veins, { taper: 3, swell: 0.2 });
        }
        tag(veins, kk).forEach(L => crossL.push(L));
      }
    }
    washRings.push(ring);
  }
  // berries: a ring, dots denser toward the shade, a speck of light left bare
  // berries sit in front of the leaves but behind the ribbon and the first leaves at the foot;
  // one those would partly hide is left out (its wash would show through them)
  const hidden = b => { let k = 0; for (let j = 0; j < 12; j++) { const a = (j / 12) * TAU, x = b.c[0] + Math.cos(a) * b.r * 0.7, y = b.c[1] + Math.sin(a) * b.r * 0.7; if (!free(x, y) || leaves.some(o => o.z > -0.2 && o.R.inside(x, y))) k++; } return k > 1; };
  const berries = berryRings.filter(b => !hidden(b));
  for (const b of berries) {
    const [x0, y0] = b.c, rb = b.r, ring = ellipsePts(x0, y0, rb, rb, 0, 40), Rb = new Region([ring], { cell: 0.75 });
    const keep = (x, y) => free(x, y) && !leaves.some(o => o.z > -0.2 && o.R.inside(x, y));
    const kk = clamp(Math.hypot(x0 - knot[0], y0 - knot[1]) / (R * 2.4));
    tag(outline(ring, { w: sp * 0.32, vary: 0.9, run: 30, light: [Lx, Ly], keep, seed: `${seed}b${x0 | 0}` }), kk).forEach(L => berryL.push(L));
    tag(stipple(Rb, { spacing: sp * 0.46, tone: TONE.sphere(x0, y0, rb, { k: 1.2, rim: 0.4, amb: -0.12 }), thr: 0.1, r: [0.35, 0.95], keep, seed: `${seed}bd${x0 | 0}` }), kk).forEach(L => berryL.push(L));
  }
  P.add(`${id}-ribbon`, rib); P.add(`${id}-ribbonx`, ribx);
  P.add(`${id}-stem`, stems); P.add(`${id}-leaf`, leafL); P.add(`${id}-shade`, shadeL); P.add(`${id}-cross`, crossL); P.add(`${id}-berry`, berryL);
  const washes = [
    { rings: washRings, pigment: '#8fa86a', alpha: 0.5, from: knot },
    { rings: berries.map(b => ellipsePts(b.c[0], b.c[1], b.r * 0.95, b.r * 0.95, 0, 24)), pigment: '#6e7fa6', alpha: 0.55, from: knot },
    { rings: ribRings, pigment: '#d77a68', alpha: 0.45, from: knot },
  ];
  return { groups: [`${id}-ribbon`, `${id}-ribbonx`, `${id}-stem`, `${id}-leaf`, `${id}-shade`, `${id}-cross`, `${id}-berry`], washes, knot, box: bbox([...washRings, ...ribRings], 0) };
}
