/**
 * stained-glass motifs: windows and the things a glazier cuts. Every function draws into a hall
 * (kit/glass.js) in world units, y down, and is a pure function of its arguments: geometry is
 * built once (cached by its arguments) and drawn every frame.
 *
 *   stone:    wall, opening (a splayed reveal), column, sill, bars, tablet (a slate let into the
 *             wall with gilt letters), carve (letters cut in stone)
 *   windows:  lancet, roseWindow, roseTracery, border, mosaic, quarries, diaper, medallion,
 *             quatrefoilPts
 *   people:   person (stepped poses, grisaille face, robe and mantle with folds)
 *   world:    hills (cut into pieces with `cuts`), water, tree, building, town, ship, mill, sun,
 *             moon, star, cloud, bird, sheep
 *   emblems:  emblem(name) for steps and wheels: sun, moon, star, tree, sprout, sheaf, house,
 *             tower, ship, wheel, key, book, bell, lamp, hourglass, fish, bird, bee, heart, drop,
 *             flame, hill
 *   letters:  inscription (a band of matt with the letters scraped out), banderole (a white-glass
 *             scroll with painted letters), glassLetters (letters cut from glass and leaded)
 */
import { GLASS, ROOM, smooth, poly, circle, ellipse, ring, place, hash, mix, clamp, lerp, rgba, sampleCurve, drawText } from './glass.js';

const TAU = Math.PI * 2;
const memo = new Map();
/** Builds once per key (geometry that does not change between frames). */
export const cached = (key, build) => {
  if (!memo.has(key)) memo.set(key, build());
  return memo.get(key);
};

// ---------------------------------------------------------------- helpers

/** Points along a polyline every `step` units (closed: back to the start). */
export function resample(pts, step, closed = true) {
  if (!(step > 0)) return [];
  const src = closed ? [...pts, pts[0]] : pts;
  const out = [];
  let carry = 0;
  for (let i = 0; i < src.length - 1; i++) {
    const [x0, y0] = src[i], [x1, y1] = src[i + 1];
    const L = Math.hypot(x1 - x0, y1 - y0);
    let t = carry;
    while (t < L) { const k = t / L; out.push([lerp(x0, x1, k), lerp(y0, y1, k), Math.atan2(y1 - y0, x1 - x0)]); t += step; }
    carry = t - L;
  }
  return out;
}
/** A band between two closed outlines as one path (even-odd). */
export function bandPath(outer, inner) {
  const p = new Path2D();
  outer.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  [...inner].reverse().forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
const bounds = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};
/** Is a point inside a polygon (even-odd)? */
export function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// ---------------------------------------------------------------- stone

const STONE = ['#a79b85', '#9c907a', '#b1a58e', '#958972', '#a39680'];
/**
 * Dressed stone wall in ashlar courses over the visible part of [x0, x1] x [y0, y1]: blocks of
 * varied length and tone, set in mortar.
 */
export function wall(H, { x0 = -1e5, x1 = 1e5, y0 = -1e5, y1 = 0, course = 74, seed = 'wall', tint = 1 } = {}) {
  const v = H.view(), S = H.S;
  const X0 = Math.max(x0, v.x0 - 20), X1 = Math.min(x1, v.x1 + 20), Y0 = Math.max(y0, v.y0 - 20), Y1 = Math.min(y1, v.y1 + 20);
  if (X1 <= X0 || Y1 <= Y0) return;
  S.fillStyle = '#4a4238'; S.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  const r0 = Math.floor((Y0 - y1) / course) - 1, r1 = Math.ceil((Y1 - y1) / course);
  for (let r = r0; r <= r1; r++) {
    const top = y1 + r * course;
    if (top >= y1 || top + course <= Y0) continue;
    let x = Math.floor(X0 / 400) * 400 - hash(seed, 'o', r) * 180;
    let k = 0;
    while (x < X1) {
      const w = course * (1.5 + hash(seed, r, k) * 1.4);
      if (x + w > X0) {
        const t = STONE[Math.floor(hash(seed, 't', r, k) * STONE.length)];
        S.fillStyle = mix(t, '#000000', (1 - tint) + hash(seed, 'd', r, k) * 0.12);
        const bottom = Math.min(top + course, y1);
        S.fillRect(x + 2.5, top + 2.5, w - 5, bottom - top - 5);
      }
      x += w; k++;
    }
  }
}
/**
 * The opening a window sits in: its splayed reveal around the glass, in bands of stone that
 * step back to the glass (the light from the glass falls on them). pts(d) gives the outline
 * inset by d (negative = outside the glass).
 */
export function opening(H, pts, { depth = 70, tone = '#b3a68f' } = {}) {
  const S = H.S;
  const steps = [[-depth, mix(tone, '#000000', 0.32)], [-depth * 0.78, mix(tone, '#000000', 0.12)], [-depth * 0.5, tone], [-depth * 0.2, mix(tone, '#ffffff', 0.08)], [-6, mix(tone, '#000000', 0.45)]];
  for (const [d, c] of steps) { S.fillStyle = c; S.fill(poly(pts(d))); }
}
/** Iron saddle bars across an opening, every `every` units between y0 and y1. */
export function bars(H, x0, x1, y0, y1, every = 210, w = 8) {
  for (let y = y1 - every; y > y0 + every * 0.4; y -= every) H.bar(x0 - 10, y, x1 + 10, w);
}

// ---------------------------------------------------------------- windows

/**
 * A lancet window's geometry: x its axis, y the sill, w its width, top the apex. head
 * 'pointed' (two-centred arch, steep 1 = equilateral) or 'round'. Returns {x, y, w, top,
 * spring, pts(d)} where pts(d) is the outline inset by d (negative: outside).
 */
export function lancet(x, y, w, top, { head = 'pointed', steep = 1.1 } = {}) {
  const R = w * steep, cx = R - w / 2;
  const rise = head === 'round' ? w / 2 : Math.sqrt(R * R - cx * cx);
  const spring = top + rise;
  const pts = (d = 0, n = 16) => {
    const out = [[x - w / 2 + d, y - d]];
    if (head === 'round') {
      const r = w / 2 - d;
      for (let i = 0; i <= n * 2; i++) { const a = Math.PI + (i / (n * 2)) * Math.PI; out.push([x + Math.cos(a) * r, spring + Math.sin(a) * r]); }
    } else {
      const r = R - d, end = Math.acos(clamp(cx / r, -1, 1));
      for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * end; out.push([x + cx + Math.cos(a) * r, spring + Math.sin(a) * r]); }
      for (let i = 1; i <= n; i++) { const a = -end + (i / n) * end; out.push([x - cx + Math.cos(a) * r, spring + Math.sin(a) * r]); }
    }
    out.push([x + w / 2 - d, y - d]);
    return out;
  };
  return { x, y, w, top, spring, head, pts, path: (d = 0) => poly(pts(d)) };
}

/**
 * A border around an opening: an outer band of `band` glass with `pearl` pearls, and an inner
 * fillet of white glass with a painted vine. Returns the inset at which the field starts.
 */
export function border(H, win, { at = 0, band = 26, fillet = 12, color = GLASS.ruby, pearl = GLASS.white, vine = true, key = 'b' } = {}) {
  const geo = cached(`border:${key}:${win.x}:${win.y}:${win.w}:${win.top}:${at}:${band}:${fillet}`, () => {
    const o = win.pts(at), i1 = win.pts(at + band), i2 = win.pts(at + band + fillet);
    const mid = resample(win.pts(at + band / 2), band * 1.25);
    const cuts = resample(win.pts(at + band / 2), band * 3.4);
    const fil = resample(win.pts(at + band + fillet / 2), fillet * 1.4);
    return { o, i1, i2, mid, cuts, fil, bandP: bandPath(o, i1), filP: bandPath(i1, i2) };
  });
  // the band, cut into short lengths as a glazier would, each its own piece
  H.piece(geo.bandP, color, { lead: 0, id: `${key}-band` });
  for (const [x, y, a] of geo.cuts) {
    const nx = -Math.sin(a), ny = Math.cos(a);
    H.leadLine([[x - nx * band * 0.62, y - ny * band * 0.62], [x + nx * band * 0.62, y + ny * band * 0.62]], 4);
  }
  geo.mid.forEach(([x, y, angle], k) => {
    if (k % 3 === 1) {
      // The rectangular strips alternate pearl pairs with bevelled amber lozenges.
      const c = Math.cos(angle), s = Math.sin(angle);
      const points = [[-0.44, 0], [0, -0.31], [0.44, 0], [0, 0.31]]
        .map(([dx, dy]) => [x + band * (c * dx - s * dy), y + band * (s * dx + c * dy)]);
      H.piece(poly(points), GLASS.gold, { lead: 3.1, id: key + '-gem' + k });
      H.leadLine([points[1], points[3]], 1.7);
    } else H.piece(circle(x, y, band * 0.255), pearl, { lead: 3.2, id: key + '-p' + k });
  });
  // the fillet: white glass with a running vine painted on it
  H.piece(geo.filP, GLASS.white, {
    lead: 0, id: `${key}-fil`,
    paint: vine ? () => {
      const pts = geo.fil.map(([x, y, a], k) => { const s = Math.sin(k * 1.3) * fillet * 0.22; return [x - Math.sin(a) * s, y + Math.cos(a) * s]; });
      if (pts.length > 3) H.trace(pts, fillet * 0.16, { w0: 1, w1: 1, alpha: 0.75, per: 3 });
      geo.fil.forEach(([x, y, a], k) => { if (k % 2) H.dot(x + Math.cos(a + 1.2) * fillet * 0.2, y + Math.sin(a + 1.2) * fillet * 0.2, fillet * 0.13, ROOM.paint, 0.7); });
    } : null,
  });
  H.lead(poly(geo.o), 7); H.lead(poly(geo.i1), 4.5); H.lead(poly(geo.i2), 6);
  return at + band + fillet;
}

/**
 * The mosaic ground of a window: a lattice of small cobalt lozenges, each painted with a tiny
 * cross of four dots, and a ruby square at every crossing. Clipped to `clipPts`.
 */
export function mosaic(H, clipPts, { d = 34, color = GLASS.cobalt, dot = GLASS.ruby, key = 'm', paint = true } = {}) {
  const b = bounds(clipPts);
  const geo = cached(`mosaic:${key}:${b.x0}:${b.y0}:${b.x1}:${b.y1}:${d}`, () => {
    const cells = [], knots = [];
    const h = d / 2;
    for (let j = Math.floor(b.y0 / h) - 1; j <= Math.ceil(b.y1 / h) + 1; j++) {
      for (let i = Math.floor(b.x0 / h) - 1; i <= Math.ceil(b.x1 / h) + 1; i++) {
        const cx = i * h, cy = j * h;
        if ((i + j) & 1) { knots.push([cx, cy]); continue; }
        if (cx < b.x0 - d || cx > b.x1 + d || cy < b.y0 - d || cy > b.y1 + d) continue;
        cells.push({ x: cx, y: cy, p: poly([[cx, cy - h], [cx + h, cy], [cx, cy + h], [cx - h, cy]]), id: `${key}-${i}-${j}` });
      }
    }
    return { cells, knots: knots.filter(([x, y]) => x > b.x0 - d && x < b.x1 + d && y > b.y0 - d && y < b.y1 + d) };
  });
  H.clip(poly(clipPts), () => {
    for (const c of geo.cells) {
      H.piece(c.p, color, {
        id: c.id, lead: 3.6, vary: 0.16,
        paint: paint ? () => { const r = d * 0.09; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => H.dot(c.x + dx * d * 0.17, c.y + dy * d * 0.17, r, ROOM.paint, 0.55)); } : null,
      });
    }
    for (const [x, y] of geo.knots) H.piece(poly([[x, y - d * 0.15], [x + d * 0.15, y], [x, y + d * 0.15], [x - d * 0.15, y]]), dot, { lead: 3, id: `${key}-k-${x}-${y}` });
  });
}

/**
 * Grisaille quarries: lozenges of pale glass, each with a painted leaf on a stem; the light
 * windows of a hall. Clipped to `clipPts`.
 */
export function quarries(H, clipPts, { d = 70, color = GLASS.white, key = 'q', leaf = true } = {}) {
  const b = bounds(clipPts);
  const geo = cached(`quarries:${key}:${b.x0}:${b.y0}:${b.x1}:${b.y1}:${d}`, () => {
    const out = [], hw = d * 0.42, hh = d * 0.6;
    for (let j = Math.floor(b.y0 / hh) - 1; j <= Math.ceil(b.y1 / hh) + 1; j++) {
      for (let i = Math.floor(b.x0 / hw) - 1; i <= Math.ceil(b.x1 / hw) + 1; i++) {
        if ((i + j) & 1) continue;
        const cx = i * hw, cy = j * hh;
        out.push({ x: cx, y: cy, p: poly([[cx, cy - hh], [cx + hw, cy], [cx, cy + hh], [cx - hw, cy]]), id: `${key}-${i}-${j}`, s: hash(key, i, j) > 0.5 ? 1 : -1 });
      }
    }
    return out;
  });
  H.clip(poly(clipPts), () => {
    for (const c of geo) {
      H.piece(c.p, color, {
        id: c.id, lead: 3.4, vary: 0.08,
        paint: leaf ? () => {
          const s = c.s, r = d * 0.2;
          H.trace([[c.x - s * r * 0.6, c.y + r * 1.3], [c.x, c.y + r * 0.2], [c.x + s * r * 0.2, c.y - r * 0.9]], d * 0.03, { w0: 0.6, w1: 0.2, alpha: 0.7 });
          H.G.fillStyle = rgba(ROOM.paint, 0.62);
          H.G.fill(smooth([[c.x + s * r * 0.2, c.y - r * 0.9, 1], [c.x + s * r * 0.95, c.y - r * 0.95], [c.x + s * r * 0.75, c.y - r * 0.2], [c.x + s * r * 0.15, c.y - r * 0.35]]));
          H.dot(c.x - s * r * 0.55, c.y - r * 0.1, d * 0.035, ROOM.paint, 0.6);
        } : null,
      });
    }
  });
}

/**
 * A medallion: an iron armature ring, a band of `band` glass with pearls, and inside a field
 * of `ground` glass. Returns {path, r} of the field: draw its scene clipped to it.
 */
export function medallion(H, x, y, r, { band = GLASS.ruby, ground = GLASS.cobalt, pearls = GLASS.white, key = 'md', shape = 'circle' } = {}) {
  const bw = r * 0.11;
  const outline = (rr) => (shape === 'quatrefoil' ? quatrefoilPts(x, y, rr) : Array.from({ length: 72 }, (_, i) => [x + Math.cos((i / 72) * TAU) * rr, y + Math.sin((i / 72) * TAU) * rr]));
  const o = outline(r), i1 = outline(r - bw);
  H.piece(bandPath(o, i1), band, { lead: 0, id: `${key}-band` });
  const mid = resample(outline(r - bw / 2), bw * 1.5);
  mid.forEach(([px, py], k) => { if (k % 2 === 0) H.piece(circle(px, py, bw * 0.26), pearls, { lead: 3, id: `${key}-pearl-${k}` }); });
  const field = outline(r - bw);
  H.piece(poly(field), ground, { lead: 0, id: `${key}-ground`, vary: 0.05 });
  H.lead(poly(o), 7); H.lead(poly(field), 5);
  H.S.lineWidth = 11; H.S.strokeStyle = '#1b1c1f'; H.S.stroke(poly(o));
  return { pts: field, path: poly(field), r: r - bw, x, y };
}
/** The outline of a quatrefoil of radius r about (x, y). */
export function quatrefoilPts(x, y, r, n = 96) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const rr = r * (0.78 + 0.22 * Math.abs(Math.cos(2 * a)) ** 0.6);
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
  });
}

/**
 * A rose window: a round opening with stone tracery. Returns {x, y, r, petals: [{pts, path,
 * a, cx, cy, r}], centre: {path, r}, rim: [{path}], tracery(H)} so a scene can glaze each
 * petal and draw the stone over the glass.
 */
export function roseWindow(x, y, r, n = 8, { centre = 0.27 } = {}) {
  return cached(`rose:${x}:${y}:${r}:${n}:${centre}`, () => {
    const rc = r * centre, r0 = r * (centre + 0.04), r1 = r * 0.83;
    const petals = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * TAU, half = (Math.PI / n) * 0.84;
      const pts = [];
      const steps = 10;
      for (let k = 0; k <= steps; k++) { const t = a - half + (k / steps) * half * 2; pts.push([x + Math.cos(t) * r0, y + Math.sin(t) * r0]); }
      // the petal's outer end: a round lobe
      const lobeR = Math.sin(half) * r1 * 0.98, lc = r1 - lobeR * 0.2;
      for (let k = 0; k <= 16; k++) {
        const t = a + half * 0.98 - (k / 16) * (half * 0.98 * 2);
        const pr = lerp(r1 * 0.86, r1, Math.sin((k / 16) * Math.PI));
        pts.push([x + Math.cos(t) * pr, y + Math.sin(t) * pr]);
      }
      void lc;
      const pr = r0 + (r1 - r0) * 0.56;
      petals.push({ pts: pts.reverse(), path: poly(pts), a, cx: x + Math.cos(a) * pr, cy: y + Math.sin(a) * pr, r: Math.min((r1 - r0) * 0.42, Math.sin(half) * pr * 0.9) });
    }
    const rim = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU, rr = r * 0.905;
      rim.push({ path: circle(x + Math.cos(a) * rr, y + Math.sin(a) * rr, Math.min(r * 0.075, rr * Math.sin(Math.PI / n) * 0.62)), x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, a });
    }
    return { x, y, r, n, petals, rim, centre: { path: circle(x, y, rc), r: rc, x, y } };
  });
}

/** The stone of a rose window: its frame, the spokes between the petals, the ring about the centre. */
export function roseTracery(H, R, { tone = '#b5a891' } = {}) {
  const S = H.S, { x, y, r, n } = R;
  S.fillStyle = mix(tone, '#000000', 0.15); S.fill(ring(x, y, r * 0.985, r * 1.14));
  S.fillStyle = tone; S.fill(ring(x, y, r * 0.985, r * 1.08));
  S.strokeStyle = mix(tone, '#000000', 0.25); S.lineWidth = r * 0.012; S.stroke(circle(x, y, r * 1.08));
  // the stone between the glass: everything in the disc that is not glazed
  const glazed = new Path2D();
  R.petals.forEach(p => glazed.addPath(p.path));
  R.rim.forEach(p => glazed.addPath(p.path));
  glazed.addPath(circle(x, y, R.centre.r));
  S.save();
  const disc = new Path2D(); disc.arc(x, y, r * 0.99, 0, TAU); disc.addPath(glazed);
  S.fillStyle = tone; S.fill(disc, 'evenodd');
  S.restore();
  S.strokeStyle = 'rgba(40,32,26,.35)'; S.lineWidth = r * 0.01;
  R.petals.forEach(p => S.stroke(p.path));
  S.stroke(circle(x, y, R.centre.r + r * 0.012));
}

// ---------------------------------------------------------------- people

/**
 * Poses: the upper arm's angle from straight down and the elbow's bend (radians; positive swings
 * forward and up), the lean of the body and the length of the stride, for the front (armF) and
 * the back arm (armB).
 */
export const POSES = {
  stand: { armF: [0.2, 1.05], armB: [0.08, 0.25], lean: 0, stride: 0 },
  speak: { armF: [0.42, 1.7], armB: [0.12, 0.5], lean: 0.02, stride: 0.1 },
  point: { armF: [1.35, 0.12], armB: [0.1, 0.3], lean: 0.04, stride: 0.2 },
  carry: { armF: [0.3, 1.3], armB: [0.25, 1.25], lean: -0.02, stride: 0 },
  raise: { armF: [2.65, 0.15], armB: [0.15, 0.4], lean: -0.03, stride: 0.05 },
  walk: { armF: [0.4, 0.55], armB: [-0.35, 0.3], lean: 0.05, stride: 0.6 },
  walk2: { armF: [-0.15, 0.4], armB: [0.38, 0.5], lean: 0.05, stride: -0.35 },
  work: { armF: [0.95, 0.5], armB: [0.75, 0.6], lean: 0.3, stride: 0.25 },
  hold: { armF: [0.55, 1.2], armB: [0.12, 0.4], lean: 0, stride: 0 },
  offer: { armF: [0.95, 0.75], armB: [0.85, 0.8], lean: 0.06, stride: 0.15 },
};

/**
 * A person in glass, the way the old glaziers cut figures: long, light on their feet, a head of
 * flesh-tint glass with the face painted (brows running into the nose, almond eyes with heavy
 * lids, looking where the figure acts), hair in its own piece painted in curls, a robe whose
 * long folds are painted in tapering strokes and matted on the shaded side, a mantle in a
 * second colour, wide sleeves with a cuff of gold glass, hands with painted fingers, painted
 * pearled bands at the hem and the neck.
 *   x, y: between the feet on the ground; h: height; face: 1 looks right, -1 left
 *   pose: a POSES name or {armF, armB, lean, stride}; robe, mantle (null: none), hair, skin,
 *   trim (cuffs and bands): colours; hold: 'staff' | 'book' | 'lamp' | 'basket' | 'tool' |
 *   'scroll' | 'bowl' | null; hood, hat (a colour), beard; key: a stable id
 * Returns {hand, back (the back hand), head, box} in world units.
 */
export function person(H, { x, y, h = 300, face = 1, pose = 'stand', robe = GLASS.ruby, mantle = GLASS.leaf, hair = GLASS.gold, skin = GLASS.flesh, trim = GLASS.gold, hold = null, key = 'p', hat = null, hood = false, beard = false } = {}) {
  const P = typeof pose === 'string' ? POSES[pose] || POSES.stand : pose;
  const s = h / 100, f = face;
  const L = ([lx, ly, c]) => (c ? [x + lx * s * f, y + ly * s, 1] : [x + lx * s * f, y + ly * s]);
  const LP = pts => pts.map(L);
  const lean = P.lean || 0, st = P.stride || 0;
  // a lean bends the body forward from the hips; the feet stay where they stand
  const tilt = q => [q[0] + lean * Math.max(0, -q[1] - 50), q[1], q[2]];
  const T = pts => LP(pts.map(tilt));
  const lw = Math.max(3, s * 1.25);
  const band = (pts, w = 2.6) => {
    // a painted band: two lines with pearls between them, along a local curve
    const a = sampleCurve(pts.map(tilt), 6), n = a.length;
    const off = (k, d) => a.map((q, i) => { const p0 = a[Math.max(0, i - 1)], p1 = a[Math.min(n - 1, i + 1)]; const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1; return [q[0] - (dy / l) * d * k, q[1] + (dx / l) * d * k]; });
    H.trace(LP(off(1, w / 2)), 0.42 * s, { w0: 1, w1: 1, alpha: 0.8, per: 2 });
    H.trace(LP(off(-1, w / 2)), 0.42 * s, { w0: 1, w1: 1, alpha: 0.8, per: 2 });
    for (let i = 1; i < n - 1; i += 2) H.dot(...L(a[i]), 0.55 * s, ROOM.paint, 0.75);
  };

  const arm = (side, [a1, a2], color) => {
    const [sx0, sy0] = tilt([side > 0 ? 6 : -6.5, -75.5]);
    const U = 19, Fo = 16.5;
    const ex = sx0 + Math.sin(a1) * U, ey = sy0 + Math.cos(a1) * U;
    const ang = a1 + a2, dx2 = Math.sin(ang), dy2 = Math.cos(ang);
    const wx = ex + dx2 * Fo, wy = ey + dy2 * Fo;
    const n1 = [Math.cos(a1), -Math.sin(a1)], n2 = [Math.cos(ang), -Math.sin(ang)];
    const sw = 4.7, ew = 3.8, cw = 5.4;
    // the sleeve: wide at the shoulder, narrow at the elbow, a bell at the cuff
    const sl = [[sx0 - n1[0] * sw, sy0 - n1[1] * sw], [ex - (n1[0] + n2[0]) * ew * 0.5, ey - (n1[1] + n2[1]) * ew * 0.5], [wx - dx2 * 2.6 - n2[0] * cw, wy - dy2 * 2.6 - n2[1] * cw, 1], [wx - dx2 * 2.6 + n2[0] * cw, wy - dy2 * 2.6 + n2[1] * cw, 1], [ex + (n1[0] + n2[0]) * ew * 0.62, ey + (n1[1] + n2[1]) * ew * 0.62], [sx0 + n1[0] * sw, sy0 + n1[1] * sw]];
    const sp = smooth(LP(sl), true, 0.45);
    H.piece(sp, side > 0 ? color : mix(color, '#000000', 0.14), {
      lead: lw, id: `${key}-arm${side}`,
      paint: () => {
        H.trace(LP([[sx0 + n1[0] * 1.2, sy0 + n1[1] * 1.2], [ex + n1[0] * 0.6, ey + n1[1] * 0.6], [wx - dx2 * 4 + n2[0] * 2.2, wy - dy2 * 4 + n2[1] * 2.2]]), 0.8 * s, { w0: 0.15, w1: 0.5, alpha: 0.7 });
        H.trace(LP([[ex - n2[0] * 1, ey - n2[1] * 1], [wx - dx2 * 4 - n2[0] * 2.8, wy - dy2 * 4 - n2[1] * 2.8]]), 0.6 * s, { w0: 0.2, w1: 0.5, alpha: 0.6 });
        const [ax, ay] = L([sx0 - n1[0] * sw, sy0 - n1[1] * sw]), [bx, by] = L([sx0 + n1[0] * sw, sy0 + n1[1] * sw]);
        H.shade(sp, ax, ay, bx, by, 0.35);
      },
    });
    // the cuff: a strip of gold glass
    const c0 = [wx - dx2 * 2.6, wy - dy2 * 2.6], c1 = [wx - dx2 * 0.4, wy - dy2 * 0.4];
    H.piece(poly(LP([[c0[0] - n2[0] * cw, c0[1] - n2[1] * cw], [c0[0] + n2[0] * cw, c0[1] + n2[1] * cw], [c1[0] + n2[0] * cw * 0.75, c1[1] + n2[1] * cw * 0.75], [c1[0] - n2[0] * cw * 0.75, c1[1] - n2[1] * cw * 0.75]])), trim, {
      lead: lw * 0.8, id: `${key}-cuff${side}`, paint: () => { for (let k = -1; k <= 1; k++) H.dot(...L([(c0[0] + c1[0]) / 2 + n2[0] * k * 2.4, (c0[1] + c1[1]) / 2 + n2[1] * k * 2.4]), 0.5 * s, ROOM.paint, 0.7); },
    });
    // the hand: a palm, a thumb, painted fingers
    const hx = wx + dx2 * 2.9, hy = wy + dy2 * 2.9;
    const rot = Math.atan2(dy2, f * dx2);
    const palm = smooth(LP([[wx - n2[0] * 2.3, wy - n2[1] * 2.3], [hx - n2[0] * 2.5 + dx2 * 1.8, hy - n2[1] * 2.5 + dy2 * 1.8], [hx + dx2 * 3.8, hy + dy2 * 3.8], [hx + n2[0] * 2.6 + dx2 * 1.6, hy + n2[1] * 2.6 + dy2 * 1.6], [wx + n2[0] * 2.4, wy + n2[1] * 2.4]]), true, 0.5);
    H.piece(palm, skin, {
      lead: lw * 0.75, id: `${key}-hand${side}`,
      paint: () => {
        for (let k = -1; k <= 1; k++) H.trace(LP([[hx + n2[0] * k * 1.25 + dx2 * 0.4, hy + n2[1] * k * 1.25 + dy2 * 0.4], [hx + n2[0] * k * 1.35 + dx2 * 3.2, hy + n2[1] * k * 1.35 + dy2 * 3.2]]), 0.38 * s, { alpha: 0.7, w0: 0.6, w1: 0.2 });
        H.trace(LP([[wx + n2[0] * 1.6, wy + n2[1] * 1.6], [hx + n2[0] * 2.4 - dx2 * 0.4, hy + n2[1] * 2.4 - dy2 * 0.4]]), 0.4 * s, { alpha: 0.55 });
      },
    });
    void rot;
    return [hx + dx2 * 1.5, hy + dy2 * 1.5, ang];
  };

  // the back arm first, behind the body
  const back = arm(-1, P.armB, robe);
  // feet: a stride parts the robe
  const footF = [4.5 + st * 13, -1.4], footB = [-4.5 - st * 8, -1.4];
  const shoe = (fx, fy, k) => H.piece(smooth(LP([[fx - 4.2, fy + 1.4, 1], [fx - 3.6, fy - 3.2], [fx + 2, fy - 3.4], [fx + 7.2, fy + 0.4], [fx + 3, fy + 1.7, 1]])), GLASS.umber, { lead: lw, id: `${key}-shoe${k}`, paint: () => H.trace(LP([[fx - 2.4, fy - 2], [fx + 4, fy - 1.2]]), 0.4 * s, { alpha: 0.5 }) });
  shoe(...footB, 'b'); shoe(...footF, 'f');
  // the robe: shoulders to the hem, wider at the foot
  const hemL = -14.5 - Math.max(0, -st) * 6, hemR = 14.5 + Math.max(0, st) * 8;
  const robeL = [[-10.2, -79, 1], [-8.6, -66], [-9.2, -52], [-11.4, -32], [hemL, -6.5, 1], [hemL * 0.5, -3.6], [0, -4.4], [hemR * 0.5, -3.3], [hemR, -7, 1], [12, -31], [9.6, -52], [9.2, -66], [10.2, -79, 1], [4, -81.5], [-4, -81.5]];
  const robeP = smooth(T(robeL));
  H.piece(robeP, robe, {
    lead: lw * 1.15, id: `${key}-robe`,
    paint: () => {
      const fl = (pts, w, o = {}) => H.trace(T(pts), w * s, { w0: 0.12, w1: 0.5, ...o });
      // long folds falling from the belt, looping folds over the hip, short ones at the hem
      fl([[-2.6, -50], [-3.8, -36], [-5.6, -20], [-7.4, -6]], 1.05);
      fl([[1.6, -50], [2.2, -34], [2.6, -18], [3.6, -5]], 1.05);
      fl([[6.4, -48], [8.2, -30], [10.6, -9]], 0.85);
      fl([[-6.4, -48], [-8.6, -30], [-11.8, -9]], 0.85);
      fl([[-0.6, -28], [-0.2, -16], [0.4, -6]], 0.7);
      fl([[-6, -60], [-1, -57.5], [5, -60]], 0.6, { w0: 0.4, w1: 0.4, alpha: 0.6 });
      fl([[-6.6, -66], [-1, -63], [5.4, -66]], 0.55, { w0: 0.4, w1: 0.4, alpha: 0.5 });
      // the belt, a pearled band at the hem and at the neck
      H.trace(T([[-9.3, -53.4], [0, -52], [9.3, -53.4]]), 1.7 * s, { w0: 1, w1: 1 });
      band([[hemL + 0.8, -9.4], [hemL * 0.5, -6.8], [0, -7.6], [hemR * 0.5, -6.6], [hemR - 0.8, -10]], 2.6);
      band([[-5.6, -79.6], [0, -77.2], [5.6, -79.6]], 2.2);
      // the matt on the shaded side and a scraped light down the lit side
      const [ax, ay] = L([-14, -40]), [bx, by] = L([5, -40]);
      H.shade(robeP, ax, ay, bx, by, 0.46);
      H.scrape(T([[5.2, -62], [6.6, -44], [7.8, -24]]), 0.9 * s, robe, 0.45);
    },
  });
  // the mantle: over the back shoulder, falling behind, caught at the front hip
  if (mantle) {
    const mL = [[-10.6, -79.5, 1], [-4, -82.4], [5, -79], [9, -62], [4.5, -47], [-5, -31], [-13.6, -15.5], [-16.6, -21], [-13.4, -48], [-12.2, -70]];
    const mP = smooth(T(mL));
    H.piece(mP, mantle, {
      lead: lw * 1.1, id: `${key}-mantle`,
      paint: () => {
        H.trace(T([[3, -76], [-2, -60], [-8, -42], [-13, -24]]), 1.1 * s, { w0: 0.15, w1: 0.55 });
        H.trace(T([[7, -64], [1, -50], [-6, -36]]), 0.9 * s, { w0: 0.15, w1: 0.55 });
        H.trace(T([[-7, -72], [-10, -54], [-12.4, -34]]), 0.8 * s, { w0: 0.2, w1: 0.5, alpha: 0.7 });
        band([[8.4, -62.5], [4.2, -47.6], [-5.2, -32], [-13.2, -17.4]], 2.2);
        const [ax, ay] = L([-14, -50]), [bx, by] = L([6, -60]);
        H.shade(mP, ax, ay, bx, by, 0.42);
      },
    });
  }
  // the head: flesh glass with the face painted on, tilted a little forward
  const hc = tilt([1.2, -90.5]);
  const [hx, hy] = L(hc);
  const q = (dx, dy) => [hc[0] + dx, hc[1] + dy];
  const headP = smooth(LP([q(-5.6, -1), q(-4.6, -6.8), q(0.6, -8.4), q(5.4, -5.6), q(6.3, 0.2), q(5.2, 3.6), q(4.6, 5.8), q(1.6, 8.2), q(-1.2, 8.3), q(-2.6, 10.6), q(-6.4, 10.1), q(-5.5, 4.5)]));
  H.piece(headP, skin, {
    lead: lw, id: `${key}-head`,
    paint: () => {
      const tr = (pts, w, o) => H.trace(LP(pts), w * s, o);
      // the matt that models the face, then the trace lines
      const [ax, ay] = L(q(-6, 2)), [bx, by] = L(q(2.4, -0.5));
      H.shade(headP, ax, ay, bx, by, 0.4);
      tr([q(-4.4, -2.6), q(-2.6, -3.7), q(-0.6, -3.2)], 0.72, { w0: 0.35, w1: 0.55 });
      tr([q(4.9, -2.8), q(3.1, -3.6), q(1.4, -2.8), q(0.9, 0.3), q(1.8, 2.8), q(3.3, 3.1)], 0.72, { w0: 0.35, w1: 0.6 });
      // almond eyes with heavy upper lids; pupils look the way the figure faces
      tr([q(-3.9, -1.1), q(-2.4, -2.05), q(-0.9, -1.3)], 0.62, { w0: 0.3, w1: 0.3 });
      tr([q(-3.6, -0.6), q(-2.4, -0.3), q(-1.1, -0.8)], 0.3, { w0: 0.3, w1: 0.3, alpha: 0.55 });
      H.dot(...L(q(-1.6, -1.2)), 0.66 * s);
      tr([q(2.4, -1.4), q(3.5, -2.05), q(4.6, -1.4)], 0.55, { w0: 0.3, w1: 0.3 });
      H.dot(...L(q(3.95, -1.3)), 0.58 * s);
      // nostril, mouth, chin
      tr([q(2.6, 3.0), q(3.4, 2.4)], 0.34, { alpha: 0.6 });
      tr([q(0.6, 5.1), q(1.8, 4.75), q(3.0, 5.0)], 0.6, { w0: 0.4, w1: 0.3 });
      tr([q(1.0, 6.0), q(2.1, 6.15)], 0.3, { alpha: 0.5 });
      tr([q(-0.6, 7.7), q(1.8, 7.6), q(3.7, 6.2)], 0.42, { w0: 0.2, w1: 0.2, alpha: 0.55 });
      // a scraped light on the cheek and the brow ridge
      H.scrape(LP([q(3.6, 0.8), q(4.2, 2.6)]), 0.6 * s, skin, 0.6);
      if (beard) for (let k = 0; k < 5; k++) tr([q(-2.4 + k * 1.2, 5.4), q(-1.6 + k * 1.3, 9.4)], 0.48, { alpha: 0.6 });
    },
  });
  // hair (or a hood) in its own piece, painted in curls
  if (hood) {
    const hp = smooth(LP([q(-8.5, 9), q(-8, -4), q(-3, -10.5), q(4, -10), q(7.4, -5), q(4.6, -5.6), q(-1, -6), q(-4.4, -1), q(-4.6, 6), q(-2, 11.5), q(-9, 13)]));
    H.piece(hp, mantle || robe, { lead: lw, id: `${key}-hood`, paint: () => { H.trace(LP([q(-6, -3), q(-6.6, 3), q(-6.2, 9)]), 0.8 * s); H.shade(hp, ...L(q(-9, 0)), ...L(q(-2, -6)), 0.4); } });
  } else {
    const hp = smooth(LP([q(-6.8, 6), q(-7.4, -3), q(-4, -8.9), q(1.5, -9.9), q(5.9, -7.2), q(6.6, -3.6), q(2.4, -4.9), q(-1.6, -3.8), q(-3.6, 0.5), q(-3.4, 6.4)]));
    H.piece(hp, hair, {
      lead: lw, id: `${key}-hair`,
      paint: () => {
        const curl = (cx, cy, r) => H.trace(LP([q(cx - r, cy + r * 0.2), q(cx - r * 0.2, cy - r), q(cx + r * 0.7, cy - r * 0.3), q(cx + r * 0.1, cy + r * 0.5)]), 0.5 * s, { alpha: 0.75, w0: 0.3, w1: 0.6 });
        curl(-4.8, 3.6, 1.6); curl(-5.4, -0.6, 1.7); curl(-3.6, -5, 1.6); curl(0.4, -7.2, 1.5); curl(4, -6.2, 1.3);
        H.trace(LP([q(3.6, -6.4), q(0.4, -5.4), q(-2.8, -2.6), q(-4.4, 2.2)]), 0.45 * s, { alpha: 0.6 });
        H.shade(hp, ...L(q(-7, 4)), ...L(q(2, -6)), 0.35);
      },
    });
  }
  if (hat) {
    H.piece(smooth(LP([q(-8.6, -5.4, 1), q(-5, -13.5), q(1, -15), q(5.6, -12), q(9, -5.6, 1)])), hat, { lead: lw, id: `${key}-hat`, paint: () => H.trace(LP([q(-8, -6.4), q(0, -7.6), q(8.4, -6.6)]), 0.7 * s, { w0: 1, w1: 1, alpha: 0.6 }) });
  }
  const front = arm(1, P.armF, robe);
  // what the front hand holds
  const [fx, fy] = front;
  const pc = (pts, color, id, o = {}) => H.piece(smooth(LP(pts), true, o.k ?? 0.5), color, { lead: lw * (o.lead ?? 1), id: `${key}-${id}`, paint: o.paint });
  if (hold === 'staff') {
    H.piece(poly(LP([[fx - 1.1, fy - 34], [fx + 1.1, fy - 34], [fx + 1.5, -1], [fx - 1.5, -1]])), GLASS.umber, { lead: lw * 0.8, id: `${key}-staff`, paint: () => H.trace(LP([[fx, fy - 30], [fx + 0.4, -4]]), 0.4 * s, { alpha: 0.5 }) });
    pc([[fx - 2.4, fy - 34], [fx, fy - 39], [fx + 2.4, fy - 34], [fx, fy - 32]], GLASS.gold, 'knob', { lead: 0.8 });
  } else if (hold === 'book') {
    pc([[fx - 5.5, fy - 9, 1], [fx + 6, fy - 7.4, 1], [fx + 5.2, fy + 3.2, 1], [fx - 6.2, fy + 1.4, 1]], GLASS.ruby, 'book', { paint: () => { H.trace(LP([[fx - 4, fy - 5.4], [fx + 4, fy - 4]]), 0.6 * s, { alpha: 0.7 }); for (const [a, b] of [[-3.6, -2], [3.8, -0.8]]) H.dot(...L([fx + a, fy + b]), 0.8 * s, GLASS.gold, 0.9); } });
  } else if (hold === 'lamp') {
    pc([[fx - 4, fy + 1], [fx - 4.6, fy - 6], [fx, fy - 9.4], [fx + 4.6, fy - 6], [fx + 4, fy + 1]], GLASS.gold, 'lamp', { paint: () => H.dot(...L([fx, fy - 4]), 1.4 * s, GLASS.white, 0.8) });
  } else if (hold === 'basket') {
    pc([[fx - 8, fy - 1, 1], [fx + 8, fy - 1, 1], [fx + 6, fy + 8], [fx - 6, fy + 8]], GLASS.amber, 'basket', { paint: () => { for (let k = -2; k <= 2; k++) H.trace(LP([[fx + k * 2.6, fy], [fx + k * 2.2, fy + 7]]), 0.5 * s, { alpha: 0.6 }); } });
    for (let k = -1; k <= 1; k++) H.piece(circle(...L([fx + k * 4, fy - 2.2]), 2.4 * s), k ? GLASS.ruby : GLASS.gold, { lead: lw * 0.6, id: `${key}-fruit${k}` });
  } else if (hold === 'tool') {
    H.piece(poly(LP([[fx - 1, fy - 2], [fx + 1, fy - 2], [fx + 9, fy + 36], [fx + 7, fy + 36]])), GLASS.umber, { lead: lw * 0.8, id: `${key}-shaft` });
    H.piece(poly(LP([[fx + 3, fy + 34], [fx + 13, fy + 33], [fx + 14, fy + 38], [fx + 4, fy + 39]])), GLASS.white, { lead: lw * 0.8, id: `${key}-blade` });
  } else if (hold === 'scroll') {
    pc([[fx - 2, fy - 3], [fx + 14, fy - 6], [fx + 16, fy + 1], [fx + 1, fy + 4]], GLASS.white, 'scroll', { paint: () => { for (let k = 0; k < 3; k++) H.trace(LP([[fx + 2, fy - 2 + k * 1.8], [fx + 12, fy - 4 + k * 1.8]]), 0.4 * s, { alpha: 0.5 }); } });
  } else if (hold === 'bowl') {
    pc([[fx - 7, fy - 2, 1], [fx + 7, fy - 2, 1], [fx + 4, fy + 4], [fx - 4, fy + 4]], GLASS.gold, 'bowl');
  }
  const box = { x: x - 18 * s, y: y - 100 * s, w: 36 * s, h: 100 * s };
  return { hand: L([fx, fy]), back: L([back[0], back[1]]), head: [hx, hy], box };
}

// ---------------------------------------------------------------- the world

/**
 * Rolling ground in bands of green glass with painted tufts of grass and flowers, from y
 * (its crest line, a list of [x, y] points) down to `bottom`.
 */
export function hills(H, crest, bottom, { color = GLASS.leaf, key = 'hills', flowers = true, tufts = true, cuts = 0 } = {}) {
  const pts = [...crest, [crest[crest.length - 1][0], bottom, 1], [crest[0][0], bottom, 1]];
  const path = smooth(pts.map((p, i) => (i === 0 || i === crest.length - 1 ? [p[0], p[1], 1] : p)), true, 0.5);
  const b = bounds(crest);
  const paint = () => {
    const n = Math.round((b.x1 - b.x0) / 34);
    for (let i = 0; i < n; i++) {
      const tx = b.x0 + (i + 0.5) * ((b.x1 - b.x0) / n) + (hash(key, i) - 0.5) * 18;
      const cy = crestY(crest, tx);
      const ty = cy + 14 + hash(key, 'y', i) * Math.max(10, (bottom - cy) * 0.7);
      if (tufts) for (let k = -1; k <= 1; k++) H.trace([[tx + k * 3, ty], [tx + k * 6.5, ty - 11 - Math.abs(k) * -2]], 2.1, { w0: 0.9, w1: 0.1, alpha: 0.7 });
      if (flowers && hash(key, 'f', i) > 0.6) H.dot(tx + 9, ty - 6, 2.4, hash(key, 'c', i) > 0.5 ? GLASS.gold : GLASS.white, 0.85);
    }
    H.shade(path, b.x0, bottom, b.x0, b.y0 + 40, 0.38);
  };
  if (!(cuts > 0)) {
    H.piece(path, color, { lead: 6, id: key, vary: 0.08, paint });
    return;
  }
  // a wide field is never one sheet: cut it into `cuts + 1` pieces along wavering lead lines,
  // each piece its own shade of the colour
  const lines = cached(`hcuts:${key}:${b.x0}:${b.x1}:${bottom}:${cuts}`, () => Array.from({ length: cuts }, (_, i) => {
    const x = b.x0 + ((i + 1) / (cuts + 1)) * (b.x1 - b.x0) + (hash(key, 'cx', i) - 0.5) * (b.x1 - b.x0) / (cuts + 1) * 0.5;
    const top = crestY(crest, x) - 30, lean = (hash(key, 'cl', i) - 0.5) * 0.9, bend = 16 + hash(key, 'cb', i) * 22;
    return Array.from({ length: 25 }, (_, k) => { const t = k / 24; return [x + lean * t * (bottom - top) + Math.sin(t * 3.2 + i * 1.7) * bend, lerp(top, bottom + 30, t)]; });
  }));
  const L = [[[b.x0 - 200, b.y0 - 200], [b.x0 - 200, bottom + 200]], ...lines.map(l => [[l[0][0], b.y0 - 200], ...l, [l[l.length - 1][0], bottom + 200]]), [[b.x1 + 200, b.y0 - 200], [b.x1 + 200, bottom + 200]]];
  for (let i = 0; i <= cuts; i++) {
    const cell = poly([...L[i], ...[...L[i + 1]].reverse()]);
    H.clip(cell, () => H.piece(path, color, { lead: 6, id: `${key}-${i}`, vary: 0.1, paint }));
  }
  H.clip(path, () => { for (const l of lines) H.leadLine(l, 5); });
}
const crestY = (crest, x) => {
  for (let i = 0; i < crest.length - 1; i++) {
    const [x0, y0] = crest[i], [x1, y1] = crest[i + 1];
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0 || 1));
  }
  return crest[x < crest[0][0] ? 0 : crest.length - 1][1];
};

/**
 * Water in bands of blue and white glass with painted wave lines, between x0 and x1 from y0
 * down to y1. `t` (stepped time) moves the wave lines and the white crests.
 */
export function water(H, x0, x1, y0, y1, { t = 0, color = GLASS.sky, deep = GLASS.cobalt, key = 'water', rows = 3 } = {}) {
  const h = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const top = y0 + r * h;
    const wave = k => top + Math.sin(k * 0.035 + r * 1.7 + t * 1.6) * h * 0.12;
    const crest = []; for (let xx = x0; xx <= x1 + 1; xx += (x1 - x0) / 12) crest.push([xx, wave(xx)]);
    const pts = [...crest, [x1, y1, 1], [x0, y1, 1]];
    H.piece(smooth(pts, true, 0.4), r % 2 ? deep : color, {
      lead: 5, id: `${key}-${r}`, vary: 0.06,
      paint: () => {
        for (let k = 0; k < 6; k++) {
          const wx = x0 + ((k + 0.3 + (r % 2) * 0.5 + t * 0.4) % 6) * ((x1 - x0) / 6);
          const wy = top + h * 0.45;
          H.trace([[wx - 26, wy + 3], [wx - 12, wy - 5], [wx, wy], [wx + 12, wy - 5], [wx + 26, wy + 3]], 2.4, { alpha: 0.6 });
        }
      },
    });
  }
}

/**
 * A tree as glass trees are cut: a trunk that forks, and leaves like great palmettes, each its
 * own piece of green or olive glass with the veins painted on. `sway` (stepped) leans the crown.
 */
export function tree(H, x, y, h, { key = 'tree', crown = [GLASS.leaf, GLASS.olive], trunk = GLASS.umber, sway = 0, fruit = null } = {}) {
  const s = h / 100;
  const sw = (ly) => sway * (-ly) * s * 0.04;
  const trunkP = smooth([[x - 3.6 * s, y, 1], [x - 2.4 * s, y - 30 * s], [x - 9 * s + sw(-46), y - 48 * s], [x - 7 * s + sw(-50), y - 51 * s], [x + sw(-40), y - 40 * s], [x + 7 * s + sw(-50), y - 52 * s], [x + 9.4 * s + sw(-48), y - 49 * s], [x + 2.4 * s, y - 30 * s], [x + 3.6 * s, y, 1]], true, 0.4);
  H.piece(trunkP, trunk, { lead: 5, id: `${key}-trunk`, paint: () => { H.trace([[x - 1, y - 4 * s], [x - 0.5, y - 26 * s], [x - 5 * s, y - 44 * s]], 1.2 * s, { alpha: 0.55 }); H.shade(trunkP, x - 4 * s, y, x + 3 * s, y, 0.35); } });
  const leaves = [[-9, -64, -0.35, 15], [9, -64, 0.35, 15], [0, -82, 0, 20], [-21, -74, -0.8, 18], [21, -74, 0.8, 18], [-29, -55, -1.4, 16], [29, -55, 1.4, 16]];
  leaves.forEach(([lx, ly, a, r], k) => {
    const cx = x + lx * s + sw(ly), cy = y + ly * s, R = r * s;
    const c = Math.cos(a), si = Math.sin(a);
    // local u across the leaf, v along it from the stem (v < 0) to the tip, turned by a
    const P = (u, v) => [cx + u * c * R + v * si * R, cy + u * si * R - v * c * R];
    // a palmette: narrow at the stem, three lobes at the tip (local: v up along the leaf)
    const outline = [[0, -1.05, 1], [-0.55, -0.6], [-0.7, 0.1], [-0.62, 0.62], [-0.3, 0.55], [-0.24, 0.98], [0, 0.72], [0.24, 0.98], [0.3, 0.55], [0.62, 0.62], [0.7, 0.1], [0.55, -0.6]];
    const pts = outline.map(([u, v, hard]) => { const q = P(u, v); return hard ? [q[0], q[1], 1] : q; });
    const leaf = smooth(pts, true, 0.5);
    H.piece(leaf, crown[(k + (k > 4 ? 1 : 0)) % crown.length], {
      lead: 4.5, id: `${key}-leaf${k}`, vary: 0.14,
      paint: () => {
        H.trace([P(0, -0.9), P(0, -0.2), P(0, 0.6)], 0.09 * R, { w0: 0.8, w1: 0.2, alpha: 0.7 });
        for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) H.trace([P(0, -0.45 + j * 0.35), P(sd * 0.38, -0.2 + j * 0.4)], 0.06 * R, { w0: 0.8, w1: 0.1, alpha: 0.6 });
        const [ax, ay] = P(0, -1), [bx, by] = P(0, 0.9);
        H.shade(leaf, ax, ay, bx, by, 0.4);
      },
    });
  });
  if (fruit) [[-11, -78], [12, -80], [-20, -60], [21, -61], [0, -66]].forEach(([fx, fy], k) => H.piece(circle(x + fx * s + sw(fy), y + fy * s, 3.4 * s), fruit, { lead: 3, id: `${key}-fruit${k}`, paint: () => H.dot(x + fx * s + sw(fy) - 1 * s, y + fy * s - 1 * s, 0.8 * s, GLASS.white, 0.6) }));
  return { box: { x: x - 36 * s, y: y - h, w: 72 * s, h } };
}

/**
 * A building of white and gold glass with painted masonry, a red or blue roof with painted
 * tiles, arched windows and a door. kind: 'house' | 'tower' | 'hall'. `lit` lights its windows
 * from inside (a lamp's colour), so it glows at night.
 */
export function building(H, x, y, w, h, { kind = 'house', wallC = GLASS.white, roof = GLASS.ruby, key = 'bld', lit = 0 } = {}) {
  const roofH = kind === 'tower' ? w * 0.9 : w * 0.55;
  const body = poly([[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y]]);
  H.piece(body, wallC, {
    lead: 5, id: `${key}-wall`, vary: 0.08,
    paint: () => {
      for (let yy = y - 14; yy > y - h; yy -= 14) H.trace([[x - w / 2 + 2, yy], [x + w / 2 - 2, yy]], 0.9, { w0: 1, w1: 1, alpha: 0.35 });
      H.shade(body, x + w / 2, y, x - w / 4, y - h, 0.3);
    },
  });
  if (kind === 'tower') {
    // crenellations
    const n = 3, cw = w / (2 * n - 1);
    for (let i = 0; i < n; i++) H.piece(poly([[x - w / 2 + i * 2 * cw, y - h], [x - w / 2 + i * 2 * cw, y - h - cw * 0.9], [x - w / 2 + (i * 2 + 1) * cw, y - h - cw * 0.9], [x - w / 2 + (i * 2 + 1) * cw, y - h]]), wallC, { lead: 4, id: `${key}-cren${i}` });
    H.piece(poly([[x - w * 0.32, y - h - cw * 0.9], [x, y - h - cw * 0.9 - roofH], [x + w * 0.32, y - h - cw * 0.9]]), roof, { lead: 5, id: `${key}-roof`, paint: () => roofTiles(H, x, y - h - cw * 0.9, w * 0.32, roofH) });
  } else {
    H.piece(poly([[x - w / 2 - w * 0.08, y - h], [x, y - h - roofH], [x + w / 2 + w * 0.08, y - h]]), roof, { lead: 5, id: `${key}-roof`, paint: () => roofTiles(H, x, y - h, w / 2 + w * 0.08, roofH) });
  }
  // windows and a door
  const win = (wx, wy, ww, wh, k) => {
    const p = smooth([[wx - ww / 2, wy + wh / 2, 1], [wx - ww / 2, wy - wh / 4], [wx, wy - wh / 2], [wx + ww / 2, wy - wh / 4], [wx + ww / 2, wy + wh / 2, 1]], true, 0.4);
    H.piece(p, lit > 0 ? GLASS.gold : GLASS.deep, { lead: 3.4, id: `${key}-win${k}` });
    if (lit > 0) H.lamp(wx, wy, ww * 2.2, lit, [1, 0.66, 0.3]);
  };
  const rows = Math.max(1, Math.floor((h - w * 0.5) / (w * 0.55)));
  for (let r = 0; r < rows; r++) win(x, y - h + w * 0.35 + r * w * 0.55, w * 0.26, w * 0.32, r);
  if (kind !== 'tower' || h > w * 2) H.piece(smooth([[x - w * 0.16, y, 1], [x - w * 0.16, y - w * 0.32], [x, y - w * 0.42], [x + w * 0.16, y - w * 0.32], [x + w * 0.16, y, 1]], true, 0.4), GLASS.umber, { lead: 4, id: `${key}-door` });
  return { box: { x: x - w / 2, y: y - h - roofH, w, h: h + roofH } };
}
function roofTiles(H, x, base, half, rh) {
  for (let r = 1; r < 5; r++) {
    const yy = base - (rh * r) / 5, hw = half * (1 - r / 5);
    for (let k = -3; k <= 3; k++) {
      const tx = x + (k / 3.4) * hw;
      H.trace([[tx - hw * 0.14, yy], [tx, yy + rh * 0.08], [tx + hw * 0.14, yy]], 1.1, { w0: 0.6, w1: 0.6, alpha: 0.5 });
    }
  }
}

/** A walled town on a rise: towers and houses of white and gold glass with red and blue roofs. */
export function town(H, x, y, w, { key = 'town', lit = 0, bank = 0.16 } = {}) {
  const items = cached(`town:${key}:${w}`, () => {
    const out = []; const n = 6;
    for (let i = 0; i < n; i++) {
      const kind = i === 2 ? 'tower' : i === 4 ? 'tower' : 'house';
      const bw = kind === 'tower' ? w * 0.11 : w * (0.13 + hash(key, i) * 0.05);
      out.push({ dx: -w / 2 + (i + 0.5) * (w / n) + (hash(key, 'x', i) - 0.5) * w * 0.04, kind, bw, bh: kind === 'tower' ? w * 0.34 : w * (0.12 + hash(key, 'h', i) * 0.08), roof: hash(key, 'r', i) > 0.5 ? GLASS.ruby : GLASS.cobalt, wallC: hash(key, 'w', i) > 0.6 ? GLASS.gold : GLASS.white });
    }
    return out;
  });
  // A low terraced bank carries the ramparts over dips in the horizon.
  const depth = w * bank;
  if (depth > 0) {
    const ground = (u, v) => [x + w * u, y + depth * v];
    const bankEdge = [ground(-0.5, -0.1), ground(0.5, -0.1), ground(0.57, 0.66),
      ground(0.35, 0.86), ground(-0.13, 1), ground(-0.58, 0.82)];
    H.piece(poly(bankEdge), GLASS.olive, { lead: 4, id: `${key}-bank` });
    H.piece(poly([ground(-0.05, 0), ground(0.005, 0), ground(0.06, 0.25),
      ground(0.065, 0.4), ground(0.01, 0.74), ground(0.015, 0.94), ground(-0.105, 0.97),
      ground(-0.075, 0.73), ground(0, 0.36)]), GLASS.white, { lead: 2, id: `${key}-road` });
  }
  // the town wall
  H.piece(poly([[x - w / 2 - 10, y], [x - w / 2 - 10, y - w * 0.07], [x + w / 2 + 10, y - w * 0.07], [x + w / 2 + 10, y]]), GLASS.white, { lead: 5, id: `${key}-wall`, paint: () => { for (let k = 0; k < 12; k++) H.trace([[x - w / 2 + (k / 12) * w, y - w * 0.07], [x - w / 2 + (k / 12) * w, y - w * 0.035]], 1.2, { alpha: 0.4 }); } });
  items.filter(b => b.kind !== 'tower').forEach((b, i) => building(H, x + b.dx, y - w * 0.07, b.bw, b.bh, { kind: b.kind, roof: b.roof, wallC: b.wallC, key: `${key}-${i}`, lit }));
  items.filter(b => b.kind === 'tower').forEach((b, i) => building(H, x + b.dx, y - w * 0.05, b.bw, b.bh, { kind: 'tower', roof: GLASS.cobalt, key: `${key}-t${i}`, lit }));
  const half = Math.max(w / 2 + 10, depth > 0 ? 0.58 * w : 0);
  return { box: { x: x - half, y: y - w * 0.5, w: 2 * half, h: w * 0.5 + depth } };
}

/**
 * A ship: a hull of umber glass with painted planks, a mast and a square sail in `sail` glass
 * with a painted emblem stripe. `rock` (stepped) tips it on the waves.
 */
export function ship(H, x, y, w, { key = 'ship', sail = GLASS.white, stripe = GLASS.ruby, rock = 0 } = {}) {
  H.group({ x, y, a: rock * 0.06 }, () => {
    const s = w / 100;
    const hull = smooth([[-50 * s, -14 * s, 1], [-34 * s, 4 * s], [30 * s, 4 * s], [50 * s, -16 * s, 1], [38 * s, -12 * s], [-40 * s, -10 * s]], true, 0.4);
    H.piece(hull, GLASS.umber, { lead: 5, id: `${key}-hull`, paint: () => { for (let k = 0; k < 2; k++) H.trace([[-42 * s, (-6 + k * 5) * s], [0, (-3 + k * 5) * s], [42 * s, (-9 + k * 5) * s]], 1.2, { alpha: 0.6 }); } });
    H.piece(poly([[-1.6 * s, -12 * s], [-1.2 * s, -82 * s], [1.2 * s, -82 * s], [1.6 * s, -12 * s]]), GLASS.umber, { lead: 3.6, id: `${key}-mast` });
    const sp = smooth([[-26 * s, -74 * s, 1], [26 * s, -74 * s, 1], [30 * s, -48 * s], [24 * s, -22 * s, 1], [-24 * s, -22 * s, 1], [-30 * s, -48 * s]], true, 0.35);
    H.piece(sp, sail, { lead: 5, id: `${key}-sail`, paint: () => { H.shade(sp, -30 * s, -48 * s, 10 * s, -48 * s, 0.3); } });
    H.piece(poly([[-27 * s, -56 * s], [27 * s, -56 * s], [27.6 * s, -46 * s], [-27.6 * s, -46 * s]]), stripe, { lead: 4, id: `${key}-stripe` });
    H.piece(poly([[-1.5 * s, -82 * s], [14 * s, -88 * s], [-1.5 * s, -93 * s]]), GLASS.ruby, { lead: 3, id: `${key}-flag` });
  });
  return { box: { x: x - w / 2, y: y - w * 0.95, w, h: w * 0.95 } };
}

/** A post mill on its mound: a white body with a red roof, four lattice sails turned by `turn` (radians, stepped). */
export function mill(H, x, y, h, { key = 'mill', turn = 0 } = {}) {
  const s = h / 100;
  H.piece(poly([[x - 4 * s, y], [x - 2 * s, y - 40 * s], [x + 2 * s, y - 40 * s], [x + 4 * s, y]]), GLASS.umber, { lead: 4, id: `${key}-post` });
  const body = poly([[x - 13 * s, y - 34 * s], [x - 13 * s, y - 62 * s], [x + 13 * s, y - 62 * s], [x + 13 * s, y - 34 * s]]);
  H.piece(body, GLASS.white, { lead: 5, id: `${key}-body`, paint: () => { for (let k = 1; k < 4; k++) H.trace([[x - 12 * s, y - (34 + k * 7) * s], [x + 12 * s, y - (34 + k * 7) * s]], 0.8 * s, { alpha: 0.4 }); H.shade(body, x + 13 * s, y, x - 5 * s, y, 0.3); } });
  H.piece(poly([[x - 16 * s, y - 62 * s], [x, y - 76 * s], [x + 16 * s, y - 62 * s]]), GLASS.ruby, { lead: 5, id: `${key}-roof` });
  const hx = x, hy = y - 56 * s;
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * Math.PI) / 2;
    const c = Math.cos(a), si = Math.sin(a);
    const p = (along, across) => [hx + c * along * s - si * across * s, hy + si * along * s + c * across * s];
    const sail = poly([p(6, -1.4), p(46, -1.4), p(46, 8.5), p(12, 8.5)]);
    H.piece(sail, GLASS.white, { lead: 3.6, id: `${key}-sail${k}`, paint: () => { for (let j = 0; j < 4; j++) H.trace([p(14 + j * 9, -1), p(14 + j * 9, 8)], 0.7 * s, { alpha: 0.6 }); H.trace([p(12, 4), p(46, 4)], 0.7 * s, { alpha: 0.6 }); } });
  }
  H.piece(circle(hx, hy, 3.2 * s), GLASS.gold, { lead: 3, id: `${key}-hub` });
  return { box: { x: x - 50 * s, y: y - 104 * s, w: 100 * s, h: 104 * s } };
}

/** The sun: a gold disc with a ring of rays cut as alternating gold and white wedges. */
export function sun(H, x, y, r, { key = 'sun', turn = 0, rays = 16 } = {}) {
  for (let k = 0; k < rays; k++) {
    const a = turn + (k / rays) * TAU, b = a + (TAU / rays) * 0.5, m = (a + b) / 2;
    const p = poly([[x + Math.cos(a) * r * 1.06, y + Math.sin(a) * r * 1.06], [x + Math.cos(m) * r * 1.62, y + Math.sin(m) * r * 1.62], [x + Math.cos(b) * r * 1.06, y + Math.sin(b) * r * 1.06]]);
    H.piece(p, k % 2 ? GLASS.gold : GLASS.amber, { lead: 4, id: `${key}-ray${k}` });
  }
  const d = circle(x, y, r);
  H.piece(d, GLASS.gold, { lead: 6, id: `${key}-disc`, paint: () => { H.shade(d, x + r, y + r, x - r * 0.3, y - r * 0.3, 0.25); H.trace(Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * TAU) * r * 0.72, y + Math.sin((i / 12) * TAU) * r * 0.72]), r * 0.05, { w0: 1, w1: 1, alpha: 0.4 }); } });
  return { box: { x: x - r * 1.6, y: y - r * 1.6, w: r * 3.2, h: r * 3.2 } };
}
/** A crescent moon of white glass. */
export function moon(H, x, y, r, { key = 'moon' } = {}) {
  const p = new Path2D(); p.arc(x, y, r, -Math.PI * 0.62, Math.PI * 0.62, true); p.arc(x + r * 0.42, y, r * 0.82, Math.PI * 0.6, -Math.PI * 0.6, false); p.closePath();
  H.piece(p, GLASS.white, { lead: 5, id: key, paint: () => H.shade(p, x - r, y, x, y, 0.3) });
}
/** A five-pointed star of gold glass. */
export function star(H, x, y, r, { key = 'star', color = GLASS.gold } = {}) {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  H.piece(poly(pts), color, { lead: 3.4, id: key });
}
/** A cloud: three white lobes on a flat base. */
export function cloud(H, x, y, w, { key = 'cloud' } = {}) {
  const p = smooth([[x - w / 2, y, 1], [x - w * 0.42, y - w * 0.16], [x - w * 0.2, y - w * 0.22], [x - w * 0.05, y - w * 0.34], [x + w * 0.18, y - w * 0.3], [x + w * 0.3, y - w * 0.18], [x + w * 0.46, y - w * 0.12], [x + w / 2, y, 1]], true, 0.5);
  H.piece(p, GLASS.white, { lead: 4, id: key, paint: () => { H.trace([[x - w * 0.3, y - w * 0.08], [x - w * 0.08, y - w * 0.18], [x + w * 0.12, y - w * 0.1]], w * 0.02, { alpha: 0.45 }); H.shade(p, x, y, x, y - w * 0.3, 0.3); } });
}
/** A bird in flight (wings up or down by `flap`, stepped). */
export function bird(H, x, y, w, { key = 'bird', flap = 0, color = GLASS.white, face = 1 } = {}) {
  const s = w / 40, up = flap % 2 === 0;
  const L = pts => pts.map(([a, b]) => [x + a * s * face, y + b * s]);
  H.piece(smooth(L([[-12, 0], [-4, -3], [8, -3], [16, -1], [10, 2], [-6, 3]])), color, { lead: 3, id: `${key}-body`, paint: () => H.dot(...L([[12, -1.5]])[0], 0.9 * s) });
  H.piece(smooth(L(up ? [[-3, -2], [-8, -16], [6, -22], [4, -2]] : [[-3, 1], [-12, 12], [2, 14], [4, 1]])), mix(color, GLASS.sky, 0.25), { lead: 3, id: `${key}-wing` });
}
/** A sheep: a white fleece with painted curls, dark head and legs. */
export function sheep(H, x, y, w, { key = 'sheep', face = 1, graze = 0 } = {}) {
  const s = w / 40;
  const L = pts => pts.map(([a, b]) => [x + a * s * face, y + b * s]);
  for (const lx of [-11, -5, 6, 12]) H.piece(poly(L([[lx - 1.4, -7], [lx + 1.4, -7], [lx + 1.2, 0], [lx - 1.2, 0]])), GLASS.umber, { lead: 2.6, id: `${key}-leg${lx}` });
  const body = smooth(L([[-17, -12], [-14, -21], [-4, -24], [8, -23], [17, -18], [18, -10], [10, -6], [-12, -6]]));
  H.piece(body, GLASS.white, { lead: 4, id: `${key}-fleece`, paint: () => { for (let k = 0; k < 7; k++) { const [cx, cy] = L([[-12 + k * 4.4, -14 - (k % 2) * 4]])[0]; H.trace([[cx - 2 * s, cy], [cx, cy - 2 * s], [cx + 2 * s, cy]], 0.8 * s, { alpha: 0.5 }); } } });
  H.piece(smooth(L(graze ? [[15, -16], [22, -10], [24, -5], [19, -6], [14, -11]] : [[15, -19], [22, -22], [25, -17], [20, -14], [15, -14]])), GLASS.umber, { lead: 3, id: `${key}-head` });
}

// ---------------------------------------------------------------- emblems

/**
 * A small picture in glass for a step, a petal or a wheel, centred at (x, y) and about r in
 * radius. name: one of EMBLEMS. t: stepped time for the ones that move.
 */
export const EMBLEMS = ['sun', 'moon', 'star', 'tree', 'sprout', 'sheaf', 'house', 'tower', 'ship', 'wheel', 'key', 'book', 'bell', 'lamp', 'hourglass', 'fish', 'bird', 'bee', 'heart', 'drop', 'flame', 'hill'];
export function emblem(H, name, x, y, r, { key = `em-${name}`, t = 0 } = {}) {
  const s = r / 50;
  const P = pts => pts.map(([a, b, c]) => (c ? [x + a * s, y + b * s, 1] : [x + a * s, y + b * s]));
  const pc = (pts, color, id, o = {}) => H.piece(smooth(P(pts), o.closed ?? true, o.k ?? 0.5), color, { lead: o.lead ?? 4, id: `${key}-${id}`, paint: o.paint });
  const pl = (pts, color, id, o = {}) => H.piece(poly(P(pts)), color, { lead: o.lead ?? 4, id: `${key}-${id}`, paint: o.paint });
  const tr = (pts, w, o = {}) => H.trace(P(pts), w * s, o);
  switch (name) {
    case 'sun': sun(H, x, y, 24 * s, { key, turn: t * 0.2, rays: 12 }); break;
    case 'moon': moon(H, x, y, 34 * s, { key }); star(H, x - 22 * s, y - 20 * s, 7 * s, { key: `${key}-s` }); break;
    case 'star': star(H, x, y, 40 * s, { key }); break;
    case 'tree': tree(H, x, y + 44 * s, 90 * s, { key, fruit: GLASS.ruby }); break;
    case 'sprout':
      pc([[-30, 40, 1], [-26, 26], [0, 20], [26, 26], [30, 40, 1]], GLASS.umber, 'soil', { paint: () => tr([[-20, 32], [-8, 30], [6, 33], [20, 30]], 1.6, { alpha: 0.5 }) });
      pl([[-2, 22], [-1.5, -10], [1.5, -10], [2, 22]], GLASS.leaf, 'stem');
      pc([[0, -6, 1], [-14, -22], [-30, -18], [-20, -6], [-4, -2]], GLASS.leaf, 'leafL', { paint: () => tr([[-2, -5], [-22, -15]], 1.2, { alpha: 0.6 }) });
      pc([[0, -12, 1], [12, -32], [30, -30], [22, -14], [4, -8]], GLASS.olive, 'leafR', { paint: () => tr([[2, -11], [22, -26]], 1.2, { alpha: 0.6 }) });
      break;
    case 'sheaf':
      for (let k = -3; k <= 3; k++) pl([[k * 4 - 1.4, 40], [k * 7 - 1, -12], [k * 7 + 1, -12], [k * 4 + 1.4, 40]], GLASS.gold, `stalk${k}`, { lead: 2.6 });
      for (let k = -3; k <= 3; k++) pc([[k * 7, -10], [k * 8 - 5, -26], [k * 8.6, -40], [k * 8 + 5, -26]], k % 2 ? GLASS.gold : GLASS.amber, `ear${k}`, { lead: 3, paint: () => { for (let j = 0; j < 3; j++) tr([[k * 8 - 3, -16 - j * 7], [k * 8 + 3, -16 - j * 7]], 1, { alpha: 0.5 }); } });
      pl([[-16, 8], [16, 8], [16, 15], [-16, 15]], GLASS.ruby, 'band');
      break;
    case 'house': building(H, x, y + 36 * s, 62 * s, 44 * s, { kind: 'house', key }); break;
    case 'tower': building(H, x, y + 44 * s, 34 * s, 64 * s, { kind: 'tower', key, roof: GLASS.cobalt }); break;
    case 'ship': water(H, x - 46 * s, x + 46 * s, y + 18 * s, y + 46 * s, { t, key: `${key}-w`, rows: 2 }); ship(H, x, y + 22 * s, 80 * s, { key, rock: Math.sin(t * 2) }); break;
    case 'wheel': {
      const teeth = 12, a0 = t * 0.4;
      const pts = [];
      for (let k = 0; k < teeth * 2; k++) { const a = a0 + (k / (teeth * 2)) * TAU; const rr = k % 2 ? 34 : 42; pts.push([Math.cos(a - 0.12) * rr, Math.sin(a - 0.12) * rr, 1], [Math.cos(a + 0.12) * rr, Math.sin(a + 0.12) * rr, 1]); }
      H.piece(poly(P(pts)), GLASS.gold, { lead: 4, id: `${key}-rim`, paint: () => H.shade(poly(P(pts)), x + 40 * s, y + 40 * s, x - 10 * s, y - 10 * s, 0.35) });
      for (let k = 0; k < 6; k++) { const a = a0 + (k / 6) * TAU + 0.26; H.piece(circle(x + Math.cos(a) * 21 * s, y + Math.sin(a) * 21 * s, 7 * s), GLASS.deep, { lead: 3, id: `${key}-hole${k}` }); }
      H.piece(circle(x, y, 9 * s), GLASS.ruby, { lead: 4, id: `${key}-hub` });
      break;
    }
    case 'key':
      H.piece(ring(x - 22 * s, y, 9 * s, 18 * s), GLASS.gold, { lead: 4, id: `${key}-bow` });
      pl([[-5, -4], [40, -4], [40, 4], [-5, 4]], GLASS.gold, 'shank');
      pl([[24, 4], [30, 4], [30, 18], [24, 18]], GLASS.amber, 'bit1');
      pl([[33, 4], [40, 4], [40, 13], [33, 13]], GLASS.amber, 'bit2');
      break;
    case 'book':
      pc([[-38, -26, 1], [0, -20], [38, -26, 1], [38, 28, 1], [0, 34], [-38, 28, 1]], GLASS.white, 'pages', { k: 0.3, paint: () => { for (let k = 0; k < 5; k++) { tr([[-30, -12 + k * 8], [-6, -8 + k * 8]], 1.2, { alpha: 0.55 }); tr([[6, -8 + k * 8], [30, -12 + k * 8]], 1.2, { alpha: 0.55 }); } } });
      pl([[-1.6, -20], [1.6, -20], [1.6, 34], [-1.6, 34]], GLASS.ruby, 'spine', { lead: 3 });
      pc([[-42, 28, 1], [0, 36], [42, 28, 1], [42, 34, 1], [0, 42], [-42, 34, 1]], GLASS.ruby, 'cover', { k: 0.3 });
      break;
    case 'bell': {
      const b = [[-30, 30, 1], [-24, 16], [-20, -14], [-12, -30], [0, -34], [12, -30], [20, -14], [24, 16], [30, 30, 1]];
      H.group({ x, y: y - 36 * s, a: Math.sin(t * 3) * 0.12 }, () => {
        const pts = b.map(([a, c, h]) => (h ? [a * s, (c + 36) * s, 1] : [a * s, (c + 36) * s]));
        H.piece(smooth(pts), GLASS.gold, { lead: 5, id: `${key}-body`, paint: () => { H.shade(smooth(pts), -30 * s, 0, 10 * s, 0, 0.4); H.trace([[-26 * s, 56 * s], [26 * s, 56 * s]], 1.6 * s, { alpha: 0.5 }); } });
        H.piece(circle(0, 70 * s, 6 * s), GLASS.umber, { lead: 3, id: `${key}-clapper` });
      });
      H.piece(ring(x, y - 40 * s, 3 * s, 8 * s), GLASS.umber, { lead: 3, id: `${key}-loop` });
      break;
    }
    case 'lamp':
      pc([[-26, 22, 1], [-34, 10], [-14, 2], [22, 2], [36, 6], [26, 22, 1]], GLASS.amber, 'body', { paint: () => H.shade(smooth(P([[-26, 22], [-34, 10], [-14, 2], [22, 2], [36, 6], [26, 22]])), x, y + 22 * s, x, y, 0.35) });
      pc([[-4, 2], [-8, -14], [0, -36], [8, -14], [4, 2]], GLASS.gold, 'flame', { paint: () => tr([[0, -2], [0, -22]], 2.2, { color: GLASS.white, alpha: 0.7 }) });
      H.lamp(x, y - 14 * s, 60 * s, 0.6, [1, 0.7, 0.35]);
      break;
    case 'hourglass':
      pl([[-30, -40], [30, -40], [30, -33], [-30, -33]], GLASS.umber, 'top');
      pl([[-30, 33], [30, 33], [30, 40], [-30, 40]], GLASS.umber, 'base');
      pc([[-22, -33, 1], [22, -33, 1], [4, 0], [22, 33, 1], [-22, 33, 1], [-4, 0]], GLASS.white, 'glass', { k: 0.2 });
      pc([[-14, -22 + clamp(t * 0.1) * 18, 1], [14, -22 + clamp(t * 0.1) * 18, 1], [2, -2]], GLASS.gold, 'sandT', { k: 0.2 });
      pc([[-18, 32, 1], [0, 32 - 12 - clamp(t * 0.1) * 10], [18, 32, 1]], GLASS.gold, 'sandB', { k: 0.3 });
      break;
    case 'fish':
      pc([[-36, 0], [-14, -16], [16, -12], [30, 0], [16, 12], [-14, 14]], GLASS.sky, 'body', { paint: () => { H.dot(x + 20 * s, y - 3 * s, 2.2 * s); for (let k = 0; k < 4; k++) tr([[-14 + k * 8, -6], [-10 + k * 8, 0], [-14 + k * 8, 6]], 1, { alpha: 0.5 }); } });
      pl([[-34, 0], [-48, -14], [-46, 14]], GLASS.cobalt, 'tail');
      break;
    case 'bird': bird(H, x, y, 80 * s, { key, flap: Math.floor(t * 4) }); break;
    case 'bee':
      pc([[-26, 0], [-14, -14], [14, -14], [28, 0], [14, 14], [-14, 14]], GLASS.gold, 'body', { paint: () => { for (let k = -1; k <= 1; k++) tr([[k * 9, -14], [k * 9 + 2, 14]], 4.2, { w0: 0.7, w1: 0.7, alpha: 0.85 }); } });
      pc([[-6, -10], [-20, -36], [0, -40], [4, -12]], GLASS.white, 'wingL', { lead: 3 });
      pc([[4, -10], [10, -38], [28, -30], [10, -8]], GLASS.white, 'wingR', { lead: 3 });
      H.piece(circle(x + 30 * s, y - 2 * s, 7 * s), GLASS.umber, { lead: 3, id: `${key}-head` });
      break;
    case 'heart': pc([[0, 36, 1], [-34, 4], [-30, -22], [-12, -28], [0, -14, 1], [12, -28], [30, -22], [34, 4]], GLASS.ruby, 'heart', { paint: () => H.scrape(P([[-22, -14], [-14, -20]]), 3 * s, GLASS.ruby) }); break;
    case 'drop': pc([[0, -42, 1], [-24, 4], [-20, 26], [0, 36], [20, 26], [24, 4]], GLASS.sky, 'drop', { paint: () => H.scrape(P([[-10, 6], [-8, 18]]), 4 * s, GLASS.white) }); break;
    case 'flame':
      pc([[0, -44, 1], [-24, -2], [-22, 24], [0, 36], [22, 24], [26, -4], [10, -16]], GLASS.amber, 'outer');
      pc([[0, -14, 1], [-10, 8], [-8, 22], [0, 28], [8, 22], [10, 6]], GLASS.gold, 'inner');
      break;
    case 'hill':
      pc([[-44, 36, 1], [-18, -18], [0, -30], [20, -10], [44, 36, 1]], GLASS.leaf, 'hill', { paint: () => tr([[-30, 20], [-10, 8], [10, 16]], 1.4, { alpha: 0.5 }) });
      pc([[-8, -30, 1], [0, -40], [8, -30, 1]], GLASS.white, 'snow');
      break;
    default: star(H, x, y, 30 * s, { key });
  }
}

// ---------------------------------------------------------------- letters

/**
 * A banderole: a scroll of white glass with a roll at each end around set text T (setText),
 * the letters painted on it in near-black grisaille, the accent words in red paint. Returns its
 * outline: {pts, x0, x1, y0, y1}.
 */
export function banderole(H, T, { pad = 0.5, color = GLASS.white, ink = '#0d0804', em = '#8c0d14', reveal = 1, key = 'scroll', sag = 0.06 } = {}) {
  const h = T.height + T.size * pad * 1.6, r = Math.max(10, h * 0.13);
  const w = T.width + T.size * pad * 2.2 + r * 1.4;
  const cx = T.align === 'left' ? T.x + T.width / 2 : T.align === 'right' ? T.x - T.width / 2 : T.x;
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = T.y - T.size * pad * 0.8, y1 = y0 + h;
  const dy = h * sag;
  const pts = [[x0, y0 + dy * 0.2, 1], [cx, y0 + dy], [x1, y0 + dy * 0.2, 1], [x1, y1 - dy * 0.2, 1], [cx, y1 + dy], [x0, y1 - dy * 0.2, 1]];
  const body = smooth(pts, true, 0.5);
  H.piece(body, color, {
    lead: 6, id: `${key}-body`, vary: 0.04,
    paint: () => {
      H.shade(body, cx, y1 + dy, cx, y0, 0.16);
      // shadows of the rolls on the sheet
      H.shade(body, x0, 0, x0 + h * 0.5, 0, 0.3); H.shade(body, x1, 0, x1 - h * 0.5, 0, 0.3);
      drawText(H.G, T, { fill: w2 => (w2.em ? em : rgba(ink, 0.97)), reveal, dy: dy * 0.55 });
    },
  });
  // a roll at each end: a cylinder of the scroll's back, painted with the spiral of its edge
  for (const ex of [x0 - r * 0.25, x1 + r * 0.25]) {
    const top = y0 + dy * 0.2 - r * 0.9, bot = y1 - dy * 0.2 + r * 0.9;
    const roll = smooth([[ex - r, top + r * 0.5], [ex, top], [ex + r, top + r * 0.5], [ex + r, bot - r * 0.5], [ex, bot], [ex - r, bot - r * 0.5]], true, 0.6);
    H.piece(roll, mix(color, GLASS.gold, 0.35), {
      lead: 6, id: `${key}-roll${ex < cx ? 0 : 1}`,
      paint: () => {
        H.shade(roll, ex + r, 0, ex - r * 0.4, 0, 0.45);
        for (const [yy, sg] of [[top + r * 0.55, 1], [bot - r * 0.55, -1]]) H.trace([[ex - r * 0.7, yy], [ex, yy - sg * r * 0.38], [ex + r * 0.55, yy], [ex, yy + sg * r * 0.25], [ex - r * 0.2, yy]], r * 0.14, { alpha: 0.7 });
      },
    });
  }
  return { pts, x0: x0 - r, x1: x1 + r, y0: y0 - r, y1: y1 + dy + r };
}

/**
 * Letters cut into the stone: a dark cut with a lit lower lip, optionally gilded (the accent
 * words always are). Drawn on the surface layer, lit by the room.
 */
export function carve(H, T, { gilt = false, reveal = 1, depth = 0.05 } = {}) {
  const d = T.size * depth;
  drawText(H.S, T, { fill: () => 'rgba(236,226,206,0.85)', reveal, dx: d * 0.5, dy: d });
  drawText(H.S, T, { fill: w => (gilt || w.em ? '#d7a43c' : '#2a231c'), reveal });
  drawText(H.S, T, { fill: w => (gilt || w.em ? 'rgba(255,226,150,0.45)' : 'rgba(0,0,0,0)'), reveal, dx: -d * 0.25, dy: -d * 0.35 });
}

/**
 * Letters cut from glass and leaded: each glyph a piece of `color` glass (accent words in
 * `em`), the counters filled by what is behind. Glyph outlines leaded at `lead` width.
 */
export function glassLetters(H, T, { color = GLASS.gold, em = GLASS.ruby, lead = 0.07, reveal = 1 } = {}) {
  const lw = T.size * lead;
  // hide the leads under the letters, then the letters, then their came
  H.S.save(); H.S.globalCompositeOperation = 'destination-out';
  drawText(H.S, T, { fill: () => '#000', reveal });
  H.S.restore();
  drawText(H.G, T, { fill: w => (w.em ? em : color), reveal });
  drawText(H.S, T, { fill: null, stroke: () => ROOM.lead, lineWidth: lw, reveal });
}

/**
 * An inscription the way glass painters letter: a band of white glass covered with a dark matt,
 * the letters scraped out of it so the light comes through them, the accent words stained
 * yellow with silver stain, a scraped dot between the words. T from setText (in the band).
 * Returns the band's path.
 */
export function inscription(H, T, { x0, x1, y0, y1, glass = GLASS.white, stain = '#f3c23f', matt = 0.985, reveal = 1, key = 'ins', lead = 7, dots = true, ends = true } = {}) {
  const p = poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  H.piece(p, glass, {
    lead, id: key, vary: 0.03,
    paint: G => {
      G.globalAlpha = matt; G.fillStyle = '#100803'; G.fill(p); G.globalAlpha = 1;
      const r = T.size * 0.07;
      drawText(G, T, {
        fill: w => (w.em ? stain : glass), reveal,
        each: dots ? (w, x, base, ww, last) => { if (!last) H.dot(x + ww + T.space / 2, base - T.cap * 0.42, r, glass, 0.95); } : null,
      });
      // a scraped rule above and below the letters, and a rosette at each end
      const m = (y1 - y0) * 0.1;
      for (const yy of [y0 + m, y1 - m]) H.trace([[x0 + m * 1.5, yy], [x1 - m * 1.5, yy]], Math.max(1.2, T.size * 0.035), { color: glass, alpha: 0.75, w0: 1, w1: 1, per: 2 });
      if (ends) {
        for (const ex of [x0 + (y1 - y0) * 0.45, x1 - (y1 - y0) * 0.45]) {
          const ey = (y0 + y1) / 2, rr = Math.min((y1 - y0) * 0.22, T.size * 0.4);
          if (Math.abs(ex - (x0 + x1) / 2) < T.width / 2 + rr * 1.6) continue;
          for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; H.dot(ex + Math.cos(a) * rr * 0.62, ey + Math.sin(a) * rr * 0.62, rr * 0.34, k % 2 ? stain : glass, 0.95); }
          H.dot(ex, ey, rr * 0.3, stain, 0.95);
        }
      }
    },
  });
  return p;
}

/** An engaged column against the wall: a round shaft from y1 (base) up to y0 with a capital and a base. */
export function column(H, x, y0, y1, w = 44, { tone = '#b2a58d' } = {}) {
  const S = H.S;
  const shaft = (xa, xb, ya, yb) => {
    const g = S.createLinearGradient(xa, 0, xb, 0);
    g.addColorStop(0, mix(tone, '#000000', 0.55)); g.addColorStop(0.35, mix(tone, '#ffffff', 0.06)); g.addColorStop(0.7, mix(tone, '#000000', 0.12)); g.addColorStop(1, mix(tone, '#000000', 0.6));
    S.fillStyle = g; S.fillRect(xa, ya, xb - xa, yb - ya);
  };
  shaft(x - w / 2, x + w / 2, y0, y1);
  // base: a plinth and a torus
  S.fillStyle = mix(tone, '#000000', 0.25); S.fillRect(x - w * 0.95, y1 - w * 0.55, w * 1.9, w * 0.55);
  shaft(x - w * 0.8, x + w * 0.8, y1 - w * 0.9, y1 - w * 0.55);
  // capital: a bell with crocket leaves and an abacus
  const cy = y0;
  S.fillStyle = mix(tone, '#000000', 0.18);
  S.beginPath(); S.moveTo(x - w / 2, cy); S.quadraticCurveTo(x - w * 0.6, cy - w * 0.6, x - w * 1.05, cy - w * 1.05); S.lineTo(x + w * 1.05, cy - w * 1.05); S.quadraticCurveTo(x + w * 0.6, cy - w * 0.6, x + w / 2, cy); S.closePath(); S.fill();
  for (const sx of [-1, 1]) { S.fillStyle = mix(tone, '#ffffff', 0.05); S.beginPath(); S.ellipse(x + sx * w * 0.82, cy - w * 0.92, w * 0.24, w * 0.18, 0, 0, TAU); S.fill(); }
  S.fillStyle = mix(tone, '#000000', 0.05); S.fillRect(x - w * 1.15, cy - w * 1.3, w * 2.3, w * 0.28);
  S.fillStyle = mix(tone, '#000000', 0.45); S.fillRect(x - w * 1.15, cy - w * 1.04, w * 2.3, w * 0.05);
}

/**
 * The sill under a window and the plain stone below it down to the floor (the dado), where
 * words can be carved: a sloped sill (its lit top), a band of smooth stone, a plinth.
 */
export function sill(H, x0, x1, y, floor = 0, { tone = '#b5a891' } = {}) {
  const S = H.S, h = 24;
  S.fillStyle = mix(tone, '#000000', 0.1); S.fillRect(x0, y, x1 - x0, floor - y);
  // joints of the dado's smooth stone
  S.fillStyle = 'rgba(40,32,24,.35)';
  const n = Math.max(2, Math.round((x1 - x0) / 260));
  for (let i = 1; i < n; i++) S.fillRect(x0 + ((x1 - x0) * i) / n - 1.5, y + h, 3, floor - y - h);
  // the sill's sloped top, lighter, and its shadowed lip
  const g = S.createLinearGradient(0, y - 6, 0, y + h);
  g.addColorStop(0, mix(tone, '#ffffff', 0.18)); g.addColorStop(0.55, tone); g.addColorStop(1, mix(tone, '#000000', 0.45));
  S.fillStyle = g; S.fillRect(x0 - 16, y - 6, x1 - x0 + 32, h + 6);
  // the plinth at the floor
  S.fillStyle = mix(tone, '#000000', 0.32); S.fillRect(x0 - 10, floor - 18, x1 - x0 + 20, 18);
  S.fillStyle = mix(tone, '#ffffff', 0.06); S.fillRect(x0 - 10, floor - 18, x1 - x0 + 20, 3);
}

/**
 * A slate tablet set into the stone with letters cut and gilded: T from setText (drawn on the
 * surface layer). The dark slate makes gilt letters read in any light. Returns the tablet's box.
 */
export function tablet(H, T, { pad = 0.55, reveal = 1, tone = '#2b2723' } = {}) {
  const S = H.S, p = T.size * pad;
  const x0 = Math.min(...T.lines.map(l => l.x)) - p * 1.6, x1 = Math.max(...T.lines.map(l => l.x + l.w)) + p * 1.6;
  const y0 = T.y - p, y1 = T.y + T.height + p;
  S.fillStyle = mix(tone, '#ffffff', 0.18); S.fillRect(x0 - p * 0.3, y0 - p * 0.3, x1 - x0 + p * 0.6, y1 - y0 + p * 0.6);
  S.fillStyle = tone; S.fillRect(x0, y0, x1 - x0, y1 - y0);
  S.strokeStyle = 'rgba(215,164,60,.55)'; S.lineWidth = Math.max(1, T.size * 0.04);
  S.strokeRect(x0 + p * 0.35, y0 + p * 0.35, x1 - x0 - p * 0.7, y1 - y0 - p * 0.7);
  carve(H, T, { gilt: true, reveal, depth: 0.03 });
  return { x0, y0, x1, y1 };
}

/**
 * A diapered ground: square quarries of `color` glass, each painted with a scroll of vine and
 * two leaves (the scrolls alternate), leaded in a grid. Clipped to `clipPts`.
 */
export function diaper(H, clipPts, { d = 90, color = GLASS.ruby, key = 'dp' } = {}) {
  const b = bounds(clipPts);
  const geo = cached(`diaper:${key}:${b.x0}:${b.y0}:${b.x1}:${b.y1}:${d}`, () => {
    const out = [];
    for (let j = Math.floor(b.y0 / d) - 1; j <= Math.ceil(b.y1 / d); j++) {
      for (let i = Math.floor(b.x0 / d) - 1; i <= Math.ceil(b.x1 / d); i++) {
        out.push({ x: i * d, y: j * d, p: poly([[i * d, j * d], [(i + 1) * d, j * d], [(i + 1) * d, (j + 1) * d], [i * d, (j + 1) * d]]), id: `${key}-${i}-${j}`, m: (i + j) & 1 ? 1 : -1 });
      }
    }
    return out;
  });
  H.clip(poly(clipPts), () => {
    for (const c of geo) {
      H.piece(c.p, color, {
        id: c.id, lead: 4.2, vary: 0.12,
        paint: () => {
          const cx = c.x + d / 2, cy = c.y + d / 2, r = d * 0.3, m = c.m;
          const sp = Array.from({ length: 9 }, (_, k) => { const a = k * 0.78 * m, rr = r * (1 - k * 0.09); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
          H.trace(sp, d * 0.06, { w0: 0.9, w1: 0.25, alpha: 0.85 });
          H.trace([[cx - r * m, cy], [c.x + (m > 0 ? 0 : d), c.y + d * 0.25]], d * 0.045, { w0: 0.8, w1: 0.8, alpha: 0.8 });
          H.G.fillStyle = rgba(ROOM.paint, 0.8);
          H.G.fill(smooth([[cx + r * 0.1, cy - r * 1.05, 1], [cx + r * 0.75 * m, cy - r * 1.5], [cx + r * 0.9 * m, cy - r * 0.95]]));
          H.G.fill(smooth([[cx - r * 0.2, cy + r * 1.05, 1], [cx - r * 0.8 * m, cy + r * 1.45], [cx - r * 0.95 * m, cy + r * 0.85]]));
          H.dot(cx, cy, d * 0.04, ROOM.paint, 0.7);
        },
      });
    }
  });
}
