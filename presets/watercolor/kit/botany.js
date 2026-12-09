/**
 * watercolor botany: plants painted the way botanical studies are, on top of paint.js. Leaves in
 * two halves, the light one and the shaded one, with the vein left as a line of paper between
 * them; sprigs of leaves on a stem; and a flower painted petal by petal: every other petal first
 * so wet neighbours do not run together, each one wet with its deeper colour dropped in at the
 * heart, a back-run in a petal or two as they dry, then the dark centre, the stamens, the stem.
 * All seeded and pure functions of time.
 */
import { wash, lay, bloom, rough, blot, fillPts, strokePts, mix, R } from './paint.js';

/**
 * The outline of a leaf from its base (x, y) pointing at angle `ang`, `len` long and `wid` wide,
 * bending by `bend` (share of its length). half: 0 both halves, -1 the left, 1 the right (each
 * stopping `vein` px short of the midrib).
 */
export function leafShape(x, y, len, ang, wid, { bend = 0.12, half = 0, vein = 0, seed = 'lf' } = {}) {
  const n = 18, ca = Math.cos(ang), sa = Math.sin(ang);
  const at = (t, side) => {
    // along the midrib with a bend, out to the side by the half-width profile
    const along = t * len, off = Math.sin(Math.PI * t) * bend * len;
    const hw = (wid / 2) * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.75 * (1 + 0.08 * Math.sin(t * 13 + R(seed, 1, 0, 6)));
    const s = side * hw;
    return [x + ca * along - sa * (off + s), y + sa * along + ca * (off + s)];
  };
  const mid = (t, side) => {
    const along = t * len, off = Math.sin(Math.PI * t) * bend * len + side * vein / 2;
    return [x + ca * along - sa * off, y + sa * along + ca * off];
  };
  const out = [];
  if (half === 0) {
    for (let i = 0; i <= n; i++) out.push(at(i / n, 1));
    for (let i = n; i >= 0; i--) out.push(at(i / n, -1));
  } else {
    for (let i = 0; i <= n; i++) out.push(at(i / n, half));
    for (let i = n; i >= 0; i--) out.push(mid(i / n, half));
  }
  return out;
}

/**
 * A sprig: a stem from (x, y) at angle `ang`, `len` px long, with n leaves alternating along it,
 * smaller toward the tip; laid out from the base. Returns where its tip is.
 */
export function sprig(P, time, x, y, len, ang, { key = 'sprig', n = 7, pig = 'sap', dark = 'olive', stem = 'olive', bend = 0.15, at = 0, dur = 1 } = {}) {
  const { u } = P;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const pt = t => [x + ca * t * len - sa * Math.sin(Math.PI * t * 0.8) * bend * len, y + sa * t * len + ca * Math.sin(Math.PI * t * 0.8) * bend * len];
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const t = 0.12 + (i / n) * 0.85, side = i % 2 ? 1 : -1, [lx, ly] = pt(t);
    leaves.push({ lx, ly, a: ang + side * R(key, i, 0.55, 0.85), l: len * (0.34 - t * 0.16) * R(key, i + 10, 0.85, 1.1), seed: `${key}-l${i}` });
  }
  const tip = pt(1);
  leaves.push({ lx: tip[0], ly: tip[1], a: ang, l: len * 0.16, seed: `${key}-lt` });
  const box = [x - len * 1.3, y - len * 1.3, len * 2.6, len * 2.6];
  const St = wash(P, `${key}-stem`, box, g => {
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(pt(i / 20));
    strokePts(g, pts, { w: Math.max(1.5, len * 0.018), seed: `${key}-s`, tip0: 0.001, tip1: 0.4 });
  }, { pig: stem, d: 1.3, mottle: 0.25, rimW: 0.08 });
  const half = (side, k) => g => leaves.forEach(L => fillPts(g, leafShape(L.lx, L.ly, L.l, L.a, L.l * 0.42, { half: side, vein: Math.max(1, 0.18 * u), seed: L.seed, bend: 0.1 * k })));
  const A = wash(P, `${key}-a`, box, half(-1, 1), { pig: mix([pig, 0.75], ['gamboge', 0.25]), d: 0.8, mottle: 0.45, rimW: 0.14, charge: [['gamboge', 0.4, 4, 2]] });
  const B = wash(P, `${key}-b`, box, half(1, 1), { pig: mix([pig, 0.5], [dark, 0.5]), d: 1.1, mottle: 0.4, rimW: 0.14, charge: [['indigo', 0.35, 3, 2]] });
  lay(P, St, time, { at, dur: dur * 0.6, dry: 0.5, from: [x, y], wet: false });
  lay(P, A, time, { at: at + dur * 0.2, dur, dry: 0.9, from: [x, y] });
  lay(P, B, time, { at: at + dur * 0.45, dur, dry: 0.9, from: [x, y] });
  return tip;
}

/**
 * A flower at (cx, cy), petals r px long, in `pig` with `heart` dropped in where the petals
 * meet and `edge` toward their rims; `centre` for the middle. Petals are laid one after another
 * from `at`, every other one first. Returns the time the flower is finished.
 */
export function flower(P, time, cx, cy, r, { key = 'fl', petals = 5, pig = 'crimson', heart = 'violet', edge = 'rose', base = null, centre = 'indigo', d = 1.3, tilt = 0.82, rot = -0.3, at = 0, step = 0.32, blooms = [1, 3] } = {}) {
  const { u } = P;
  const ang = i => rot + (i / petals) * Math.PI * 2;
  const shape = i => {
    // a broad petal, narrow at the heart, its rim ruffled; the flower seen a little from below
    // a rounded fan: narrow at the heart, widest two thirds out, the rim ruffled
    const a = ang(i), spread = ((Math.PI * 2) / petals) * 0.58, len = r * R(key, i, 0.9, 1.06);
    const side = s => {
      const out = [];
      for (let j = 1; j <= 10; j++) {
        const q = j / 10, rr = len * (0.08 + 0.78 * q), b = a + s * spread * (0.5 + 0.5 * Math.sin((Math.PI / 2) * Math.min(1, q * 1.25)));
        out.push([cx + Math.cos(b) * rr, cy + Math.sin(b) * rr * tilt]);
      }
      return out;
    };
    const rim = [];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24, b = a + spread * (1.02 - t * 2.04);
      const rr = len * (0.86 + 0.14 * Math.sin(Math.PI * t) ** 0.5) * (1 + 0.045 * Math.sin(t * 19 + R(key, i + 9, 0, 6)) + 0.025 * Math.sin(t * 43));
      rim.push([cx + Math.cos(b) * rr, cy + Math.sin(b) * rr * tilt]);
    }
    const pts = [[cx + Math.cos(a) * r * 0.05, cy + Math.sin(a) * r * 0.05 * tilt], ...side(1), ...rim, ...side(-1).reverse()];
    return rough(pts, { amp: 0.25 * u, step: 0.9 * u, seed: `${key}-p${i}` });
  };
  const box = [cx - r * 1.3, cy - r * 1.3, r * 2.6, r * 2.6];
  const order = [];
  for (let i = 0; i < petals; i += 2) order.push(i);
  for (let i = 1; i < petals; i += 2) order.push(i);
  const pathOf = (g, q) => { g.moveTo(q[0][0], q[0][1]); for (const p of q.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); };
  order.forEach((i, k) => {
    const t0 = at + k * step, a = ang(i);
    const S = wash(P, `${key}-p${i}`, box, g => {
      fillPts(g, shape(i));
      // a petal painted later tucks behind the ones painted before it; their rims make the seam
      if (k > 0) {
        g.globalCompositeOperation = 'destination-out';
        for (const j of order.slice(0, k)) fillPts(g, shape(j));
        g.globalCompositeOperation = 'source-over';
      }
    }, { pig: mix([pig, 0.8], [edge, 0.2]), d, mottle: 0.5, rimW: 0.32, bead: 0.4, charge: [[edge, 0.45, 4, r / u * 0.22], [pig, 0.5, 3, r / u * 0.18]] });
    // the heart of the petal, dropped in wet: it creeps outward, soft
    const Hh = wash(P, `${key}-h${i}`, box, g => {
      g.save(); g.beginPath(); pathOf(g, shape(i)); g.clip();
      fillPts(g, blot(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2 * tilt, r * 0.38, r * 0.3, { amp: 0.25, seed: `${key}-hh${i}` }));
      g.restore();
    }, { pig: heart, d: 1.0, mottle: 0.4, soft: r / u * 0.07 });
    // the dark blotch at the foot of the petal, dropped in last
    const Bs = base ? wash(P, `${key}-b${i}`, box, g => {
      g.save(); g.beginPath(); pathOf(g, shape(i)); g.clip();
      fillPts(g, blot(cx + Math.cos(a) * r * 0.14, cy + Math.sin(a) * r * 0.14 * tilt, r * 0.13, r * 0.1, { amp: 0.3, seed: `${key}-bb${i}` }));
      g.restore();
    }, { pig: base, d: 1.6, mottle: 0.4, soft: r / u * 0.025 }) : null;
    lay(P, S, time, { at: t0, dur: 0.45, dry: 1.6, from: [cx, cy] });
    lay(P, Hh, time, { at: t0 + 0.3, dur: 0.6, dry: 1.6, from: [cx, cy] });
    if (Bs) lay(P, Bs, time, { at: t0 + 0.6, dur: 0.4, dry: 1.2, from: [cx, cy] });
    if (blooms.includes(i)) bloom(P, cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68 * tilt, r * 0.22, time, { at: t0 + 1.0, grow: 1.1, k: 0.3, pig, d: 0.7, seed: `${key}-bl${i}` });
  });
  const done = at + order.length * step + 0.4;
  // the centre: a seed head with a dark star on it, and the stamens round it in a loose ring
  const C = wash(P, `${key}-c`, box, g => fillPts(g, blot(cx, cy, r * 0.13, r * 0.12 * tilt + r * 0.02, { amp: 0.12, lobes: 6, seed: `${key}-c`, n: 40 })), { pig: mix(['sap', 0.5], [centre, 0.5]), d: 1.3, mottle: 0.4, rimW: 0.12, charge: [['olive', 0.6, 2, r / u * 0.05]] });
  const Sm = wash(P, `${key}-s`, box, g => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      strokePts(g, [[cx, cy], [cx + Math.cos(a) * r * 0.1, cy + Math.sin(a) * r * 0.09 * tilt]], { w: Math.max(1.2, r * 0.016), seed: `${key}-st${i}`, tip0: 0.1, tip1: 0.6 });
    }
    for (let i = 0; i < 46; i++) {
      const a = R(key, i + 50, 0, Math.PI * 2), rr = r * R(key, i + 60, 0.17, 0.3), bend = R(key, i + 70, -0.15, 0.15);
      const ex = cx + Math.cos(a + bend) * rr, ey = cy + Math.sin(a + bend) * rr * tilt;
      const bx = cx + Math.cos(a) * r * 0.14, by = cy + Math.sin(a) * r * 0.13 * tilt;
      strokePts(g, [[bx, by], [(bx + ex) / 2 + Math.cos(a + 1.6) * bend * r * 0.05, (by + ey) / 2], [ex, ey]], { w: Math.max(0.9, r * 0.006), seed: `${key}-sm${i}`, tip0: 0.3, tip1: 0.2 });
      const ar = r * R(key, i + 80, 0.012, 0.022);
      fillPts(g, blot(ex, ey, ar, ar * 0.75, { amp: 0.25, seed: `${key}-sd${i}`, n: 10 }));
    }
  }, { pig: mix([centre, 0.75], ['violet', 0.25]), d: 2.4, mottle: 0.25, rimW: 0.06 });
  lay(P, C, time, { at: done, dur: 0.35, dry: 0.8, from: [cx, cy] });
  lay(P, Sm, time, { at: done + 0.3, dur: 0.5, dry: 0.4, from: [cx, cy], wet: false });
  return done + 0.8;
}

/** A stem from (x0, y0) curving to (x1, y1) with a leaf or two, laid from the bottom. */
export function stem(P, time, x0, y0, x1, y1, { key = 'stem', pig = 'sap', dark = 'olive', w = null, leaves = 2, fade = false, at = 0, dur = 0.8 } = {}) {
  const { u } = P, ww = w ?? Math.max(2, 0.8 * u);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const pt = t => [x0 + (x1 - x0) * t + Math.sin(Math.PI * t) * len * 0.12, y0 + (y1 - y0) * t];
  const box = [Math.min(x0, x1) - len * 0.6, Math.min(y0, y1) - len * 0.2, Math.abs(x1 - x0) + len * 1.2, Math.abs(y1 - y0) + len * 0.4];
  const L = [];
  for (let i = 0; i < leaves; i++) {
    const t = 0.25 + i * 0.3, [lx, ly] = pt(t), side = i % 2 ? 1 : -1;
    L.push({ lx, ly, a: Math.atan2(y1 - y0, x1 - x0) + side * 0.75 + Math.PI, l: len * 0.3, seed: `${key}-l${i}` });
  }
  const St = wash(P, `${key}-s`, box, g => {
    const pts = [];
    for (let i = 0; i <= 24; i++) pts.push(pt(i / 24));
    strokePts(g, pts, { w: ww, seed: key, tip0: 0.001, tip1: 0.05, wobble: 0.2 });
  }, { pig: mix([pig, 0.6], [dark, 0.4]), d: 1.2, mottle: 0.3, rimW: 0.1, charge: [['sienna', 0.3, 2, 2]], grade: fade ? (y0 > y1 ? [1, 1, 0.9, 0] : [0, 0.9, 1, 1]) : null });
  const half = side => g => L.forEach(l => fillPts(g, leafShape(l.lx, l.ly, l.l, l.a + Math.PI, l.l * 0.32, { half: side, vein: Math.max(1, 0.2 * u), seed: l.seed, bend: -0.12 })));
  const A = wash(P, `${key}-a`, box, half(-1), { pig: mix([pig, 0.75], ['gamboge', 0.25]), d: 0.85, mottle: 0.45, rimW: 0.14 });
  const B = wash(P, `${key}-b`, box, half(1), { pig: mix([pig, 0.5], [dark, 0.5]), d: 1.15, mottle: 0.4, rimW: 0.14 });
  lay(P, St, time, { at, dur, dry: 0.8, from: 'bottom' });
  lay(P, A, time, { at: at + dur * 0.5, dur: dur * 0.8, dry: 0.9, from: 'bottom' });
  lay(P, B, time, { at: at + dur * 0.8, dur: dur * 0.8, dry: 0.9, from: 'bottom' });
}

