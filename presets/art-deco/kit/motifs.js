/**
 * art-deco motifs: the ornament of the machine age, drawn into a hall (kit/deco.js) in world
 * units, y down. Every function is a pure function of its arguments; geometry that does not
 * change between frames is built once (cached).
 *
 *   outlines:  steppedRect, steppedBand, chevronPath, fanPath
 *   ornament:  frame (a bevelled metal frame with stepped corners), plaque (a lacquer panel in
 *              its frame), rule (a metal rule with a diamond), sunburst, fan, chevrons, column,
 *              diamond, studs
 *   buildings: tower (a skyscraper with setbacks, piers, windows and a crown)
 *   things:    emblem(name): sun, star, bolt, gear, globe, key, tower, ship, plane, train, book,
 *              crown (EMBLEMS)
 *   machines:  dial (a lift's floor indicator: an arc of numerals and a needle)
 */
import { DECO, METAL, LIGHT, smooth, poly, circle, ring, rectPath, hash, mix, clamp, lerp, TAU } from './deco.js';

const memo = new Map();
/** Builds once per key (geometry that does not change between frames). */
export const cached = (key, build) => {
  if (!memo.has(key)) memo.set(key, build());
  return memo.get(key);
};
const addPoly = (path, pts) => { pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); };
/** A direction for an angle measured from straight up, clockwise. */
const dir = a => [Math.sin(a), -Math.cos(a)];

// ---------------------------------------------------------------- outlines

/** The points of a rectangle whose corners are cut in `n` steps of `s` (clockwise). */
export function steppedRect(x0, y0, x1, y1, s = 20, n = 2) {
  s = Math.max(0, Math.min(s, (x1 - x0) / (2 * n + 0.01), (y1 - y0) / (2 * n + 0.01)));
  const corner = (cx, cy, sx, sy, rev) => {
    const c = [];
    for (let k = 0; k <= n; k++) {
      c.push([cx + sx * (n - k) * s, cy + sy * k * s]);
      if (k < n) c.push([cx + sx * (n - k) * s, cy + sy * (k + 1) * s]);
    }
    return rev ? c.reverse() : c;
  };
  if (!(n > 0) || s === 0) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return [...corner(x1, y0, -1, 1, false), ...corner(x1, y1, -1, -1, true), ...corner(x0, y1, 1, -1, false), ...corner(x0, y0, 1, 1, true)];
}
/** A band `band` wide between a stepped rectangle and the same shape inside it, as one path. */
export function steppedBand(x0, y0, x1, y1, band, s = 20, n = 2) {
  const p = new Path2D();
  addPoly(p, steppedRect(x0, y0, x1, y1, s, n));
  addPoly(p, steppedRect(x0 + band, y0 + band, x1 - band, y1 - band, s, n).reverse());
  return p;
}
/** A chevron (a V pointing down, or up with up: true), w wide, h high, t thick, centred at x, y. */
export function chevronPath(x, y, w, h, t, up = false) {
  const s = up ? -1 : 1;
  return poly([[x - w / 2, y - s * h / 2], [x, y + s * (h / 2 - t)], [x + w / 2, y - s * h / 2], [x + w / 2, y - s * (h / 2 - t)], [x, y + s * h / 2], [x - w / 2, y - s * (h / 2 - t)]]);
}
/** A wedge of a ring from angle a0 to a1 (from straight up, clockwise), radii r0 to r1. */
export function fanPath(x, y, r0, r1, a0, a1) {
  const p = new Path2D();
  p.arc(x, y, r1, a0 - Math.PI / 2, a1 - Math.PI / 2);
  p.arc(x, y, r0, a1 - Math.PI / 2, a0 - Math.PI / 2, true);
  p.closePath();
  return p;
}

// ---------------------------------------------------------------- ornament

/**
 * A metal frame with stepped corners and a thin inlaid line inside it. Returns the box inside
 * the line {x0, y0, x1, y1}. o: band, step, n (steps per corner), tint, finish, raise, line.
 */
export function frame(H, x0, y0, x1, y1, { band = 16, step = 22, n = 2, tint = METAL.gold, finish = 1, raise = 0.55, line = true, gap = 12 } = {}) {
  H.metal(steppedBand(x0, y0, x1, y1, band, step, n), { tint, finish, raise, bevel: band * 0.45 });
  const g = band + gap;
  if (line) H.line(steppedRect(x0 + g, y0 + g, x1 - g, y1 - g, step * 0.7, n).concat([[x1 - g - n * step * 0.7, y0 + g]]), 3, { tint, finish, raise: 0.3 });
  return { x0: x0 + g + 8, y0: y0 + g + 8, x1: x1 - g - 8, y1: y1 - g - 8 };
}
/** A lacquer panel (`fill`, or marble with marble: {...}) in a frame; returns the inner box. */
export function plaque(H, x0, y0, x1, y1, { fill = DECO.lacquer, marble = null, gloss = 0.8, ...o } = {}) {
  const outline = poly(steppedRect(x0, y0, x1, y1, o.step ?? 22, o.n ?? 2));
  H.A.save(); H.A.filter = `blur(${Math.max(1, 14 * H.cam.z)}px)`; H.A.fillStyle = 'rgba(0,0,0,.55)'; H.A.fill(poly(steppedRect(x0 + 8, y0 + 16, x1 + 8, y1 + 16, o.step ?? 22, o.n ?? 2))); H.A.restore();
  if (marble) H.marble(outline, { ...marble, height: 0.08 });
  else H.fill(outline, fill, { gloss, height: 0.08 });
  return frame(H, x0, y0, x1, y1, o);
}
/** A metal rule from x0 to x1 at y with a diamond in the middle and studs at the ends. */
export function rule(H, x0, x1, y, { tint = METAL.gold, w = 4, d = 14 } = {}) {
  const xm = (x0 + x1) / 2;
  H.line([[x0, y], [xm - d * 1.6, y]], w, { tint }); H.line([[xm + d * 1.6, y], [x1, y]], w, { tint });
  diamond(H, xm, y, d, { tint });
  for (const x of [x0, x1]) H.metal(circle(x, y, w * 1.4), { tint, raise: 0.5, bevel: w });
}
/** A diamond (a square on its point) of half-diagonal r. */
export function diamond(H, x, y, r, { tint = METAL.gold, finish = 1, raise = 0.55 } = {}) {
  H.metal(poly([[x, y - r], [x + r, y], [x, y + r], [x - r, y]]), { tint, finish, raise, bevel: r * 0.5 });
}
/** Rays from (x, y) between angles a0 and a1 (from straight up, clockwise), r0 to r1 long. */
export function sunburst(H, x, y, { r0 = 60, r1 = 1200, n = 32, a0 = -Math.PI / 2, a1 = Math.PI / 2, tint = METAL.gold, width = 0.5, grow = 1, alt = true, raise = 0.22 } = {}) {
  const span = (a1 - a0) / n;
  for (let k = 0; k < n; k++) {
    const minor = alt && k % 2 === 1;
    const a = a0 + (k + 0.5) * span, hw = span * width * (minor ? 0.32 : 0.5);
    const rr = lerp(r0, r1, clamp(grow)) * (minor ? 0.8 : 1);
    if (rr <= r0 + 1) continue;
    const [ax, ay] = dir(a - hw), [bx, by] = dir(a + hw), [cx, cy] = dir(a);
    const p = poly([[x + ax * r0, y + ay * r0], [x + cx * rr * 1.004, y + cy * rr * 1.004], [x + bx * r0, y + by * r0]]);
    H.metal(p, { tint, finish: minor ? 0.55 : 1, raise, bevel: 3 });
  }
}
/**
 * A fan, the rising sun of the lobby: a half disc of r split into n blades from a0 to a1,
 * alternating metal and `fill`, with an arc of metal round it; `open` 0–1 unfolds the blades.
 */
export function fan(H, x, y, r, { n = 9, a0 = -Math.PI / 2, a1 = Math.PI / 2, tint = METAL.gold, fill = DECO.emerald, open = 1, hub = 0.22, jewel = r > 165 } = {}) {
  const span = (a1 - a0) / n, shown = n * clamp(open);
  for (let k = 0; k < n; k++) {
    const f = clamp(shown - k);
    if (f <= 0) break;
    const p = fanPath(x, y, r * hub, r * (0.86 + 0.14 * f), a0 + k * span, a0 + (k + 1) * span);
    if (k % 2 === 0) H.metal(p, { tint, finish: 0.95, raise: 0.3, bevel: 5 });
    else H.fill(p, fill, { gloss: 0.8, height: 0.12 });
    if (jewel && f > 0.2) {
      const a = a0 + (k + 0.5) * span, radius = (0.73 + 0.11 * f) * r;
      const centre = [x + Math.sin(a) * radius, y - Math.cos(a) * radius];
      studs(H, [centre], Math.min(9, radius * span * 0.145), { tint, glow: 0.7 * f });
    }
  }
  if (open > 0.98) {
    H.metal(fanPath(x, y, r, r + 12, a0, a1), { tint, raise: 0.5, bevel: 5 });
    H.metal(fanPath(x, y, Math.max(0, r * hub - 10), r * hub, a0, a1), { tint, raise: 0.5, bevel: 4 });
  }
}
/** n chevrons stacked downwards from (x, y), each w wide, h high, `gap` apart; `shown` 0–n. */
export function chevrons(H, x, y, w, h, { n = 3, gap = 0.7, t = 0.28, tint = METAL.gold, up = false, shown = n } = {}) {
  for (let k = 0; k < Math.min(n, Math.ceil(shown)); k++) {
    H.metal(chevronPath(x, y + (up ? -1 : 1) * k * h * gap, w, h, h * t, up), { tint, raise: 0.4, bevel: 3, finish: k % 2 ? 0.6 : 1 });
  }
}
/** A fluted pilaster from y0 to y1, w wide, with a stepped capital and base. */
export function column(H, x, y0, y1, w, { tint = METAL.brass, flutes = 5 } = {}) {
  H.metal(rectPath(x - w / 2, y0, w, y1 - y0), { tint, finish: 0.6, raise: 0.4, bevel: 5 });
  for (let i = 1; i < flutes; i++) {
    const fx = x - w / 2 + (i / flutes) * w;
    H.groove([[fx, y0 + 30], [fx, y1 - 30]], Math.max(2, w / flutes * 0.32), { base: 0.4, depth: 0.25 });
  }
  for (const [yy, s] of [[y0, -1], [y1, 1]]) {
    for (let k = 0; k < 3; k++) {
      const ww = w * (1.2 + k * 0.22), hh = 12;
      H.metal(rectPath(x - ww / 2, yy + s * (k * hh) - (s < 0 ? hh : 0), ww, hh), { tint, raise: 0.5, bevel: 3 });
    }
  }
}
/** A row of small metal studs (rivets, bulbs) along a line. */
export function studs(H, pts, r, { tint = METAL.gold, glow = 0 } = {}) {
  for (const [x, y] of pts) {
    H.metal(circle(x, y, r), { tint, raise: 0.55, bevel: r * 0.8 });
    if (glow > 0) H.glow(circle(x, y, r * 0.8), LIGHT.lamp, glow, r * 0.6);
  }
}

// ---------------------------------------------------------------- buildings

/**
 * A skyscraper on the ground at y: w wide and h high to the top of its last setback, with
 * `setbacks` tiers each narrower, piers in metal, windows (lit: 0–1 of them light up, by a
 * seeded order), a crown of arches and a spire. o: tint (the trim), body (its colour), key.
 */
export function tower(H, x, y, w, h, { setbacks = 3, tint = METAL.gold, body = DECO.onyx, lit = 0, spire = 0.3, key = 'tw', windows = true, crown = true } = {}) {
  const tiers = Math.max(1, setbacks);
  const g = cached(`tw:${key}:${x}:${y}:${w}:${h}:${tiers}`, () => {
    const out = [];
    let top = y, ww = w;
    for (let i = 0; i < tiers; i++) {
      const th = (tiers === 1 ? 1 : i === 0 ? 0.55 : 0.45 / (tiers - 1)) * h;
      out.push({ x0: x - ww / 2, x1: x + ww / 2, y0: top - th, y1: top });
      top -= th; ww *= 0.72;
    }
    return out;
  });
  g.forEach((t, i) => {
    const p = rectPath(t.x0, t.y0, t.x1 - t.x0, t.y1 - t.y0);
    H.fill(p, mix(body, '#000000', i * 0.08), { gloss: 0.4, height: 0.1 + i * 0.02, id: `${key}-b${i}` });
    // piers: metal strips running up the face
    const np = Math.max(2, Math.round((t.x1 - t.x0) / 46));
    for (let k = 0; k <= np; k++) {
      const px = lerp(t.x0 + 4, t.x1 - 4, k / np);
      H.line([[px, t.y1], [px, t.y0 + 4]], k === 0 || k === np ? 5 : 3, { tint, finish: 0.8, raise: 0.3 });
    }
    // A fluted centre bay leads into a stepped capital. Leave the sides in shade.
    const centre = (t.x0 + t.x1) / 2;
    if (t.x1 - t.x0 > 66) {
      for (const side of [-1, 1]) {
        H.line([[centre + side * 4, t.y1], [centre + side * 4, t.y0 + 14],
          [centre + side * 12, t.y0 + 6]], 2.7, { tint, finish: 0.95, raise: 0.42 });
      }
      H.metal(poly([[centre, t.y0 + 4], [centre + 5, t.y0 + 11], [centre, t.y0 + 17], [centre - 5, t.y0 + 11]]),
        { tint, raise: 0.4, bevel: 1.8 });
    }
    // windows between the piers
    if (windows) {
      const rows = Math.max(1, Math.floor((t.y1 - t.y0 - 20) / 26));
      for (let r = 0; r < rows; r++) for (let k = 0; k < np; k++) {
        const wx0 = lerp(t.x0 + 4, t.x1 - 4, k / np) + 7, wx1 = lerp(t.x0 + 4, t.x1 - 4, (k + 1) / np) - 7, wy = t.y1 - 16 - r * 26;
        if (wx1 - wx0 < 4) continue;
        const on = hash(key, 'w', i, r, k) < lit;
        const wp = rectPath(wx0, wy - 12, wx1 - wx0, 12);
        H.fill(wp, on ? '#f6d48c' : '#141a22', { gloss: 0.6, height: 0.08, grain: false, vary: 0 });
        if (on) H.glow(wp, LIGHT.lamp, 0.46 + hash(key, 'g', i, r, k) * 0.45);
        if (wx1 - wx0 > 15) {
          const mullion = (wx0 + wx1) / 2;
          H.fill(rectPath(mullion - 1.6, wy - 12, 3.2, 12), '#161922', { height: 0.15, gloss: 0.55 });
        }
      }
    }
    // the ledge of each setback
    H.metal(rectPath(t.x0 - 6, t.y0 - 6, t.x1 - t.x0 + 12, 10), { tint, raise: 0.45, bevel: 3 });
  });
  const t = g[g.length - 1], cx = (t.x0 + t.x1) / 2, cw = t.x1 - t.x0;
  if (crown) {
    // stacked arches with sunburst windows, then the needle
    for (let k = 0; k < 3; k++) {
      const r = cw * (0.5 - k * 0.13), cy = t.y0 - k * cw * 0.16;
      const arch = new Path2D(); arch.arc(cx, cy, r, Math.PI, 0); arch.closePath();
      H.metal(arch, { tint: k % 2 ? METAL.chrome : tint, finish: 1, raise: 0.4 + k * 0.05, bevel: 4 });
      for (let j = 1; j < 6; j++) {
        const a = -Math.PI / 2 + (j / 6) * Math.PI, [dx, dy] = dir(a);
        H.groove([[cx + dx * r * 0.35, cy + dy * r * 0.35], [cx + dx * r * 0.88, cy + dy * r * 0.88]], 3, { base: 0.4, depth: 0.25 });
      }
    }
  }
  if (spire > 0) {
    const sh = h * spire, sy = t.y0 - (crown ? cw * 0.45 : 0);
    H.metal(poly([[cx - cw * 0.06, sy], [cx, sy - sh], [cx + cw * 0.06, sy]]), { tint: METAL.chrome, finish: 1, raise: 0.5, bevel: 3 });
  }
  return { top: t.y0, x: cx, w: cw };
}

// ---------------------------------------------------------------- things

/** The emblems: names of small pictures in metal for steps and dials. */
export const EMBLEMS = ['sun', 'star', 'bolt', 'gear', 'globe', 'key', 'tower', 'ship', 'plane', 'train', 'book', 'crown'];
/**
 * A small picture in metal, centred at (x, y) and about r in radius, on whatever ground is
 * there. o: tint, alt (a second metal), t (time, for the ones that turn).
 */
export function emblem(H, name, x, y, r, { tint = METAL.gold, alt = METAL.chrome, t = 0 } = {}) {
  const s = r / 50;
  const P = pts => pts.map(([a, b]) => [x + a * s, y + b * s]);
  const m = (path, o = {}) => H.metal(path, { tint: o.tint ?? tint, finish: o.finish ?? 1, raise: o.raise ?? 0.5, bevel: (o.bevel ?? 4) * s });
  const gr = (pts, w, o = {}) => H.groove(P(pts), w * s, { base: o.base ?? 0.5, depth: 0.25 });
  switch (name) {
    case 'sun': {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + t * 0.3, [dx, dy] = dir(a), [ex, ey] = dir(a + 0.1), [fx, fy] = dir(a - 0.1);
        const l = k % 2 ? 40 : 48;
        m(poly([[x + fx * 22 * s, y + fy * 22 * s], [x + dx * l * s, y + dy * l * s], [x + ex * 22 * s, y + ey * 22 * s]]), { finish: k % 2 ? 0.6 : 1, raise: 0.35 });
      }
      m(circle(x, y, 22 * s), { raise: 0.6, bevel: 7 });
      gr([[-10, 4], [0, 9], [10, 4]], 2.4, { base: 0.6 });
      break;
    }
    case 'star': {
      const pts = [];
      for (let k = 0; k < 10; k++) { const [dx, dy] = dir((k / 10) * TAU); const rr = k % 2 ? 19 : 46; pts.push([dx * rr, dy * rr]); }
      m(poly(P(pts)), { bevel: 9 });
      for (let k = 0; k < 5; k++) { const [dx, dy] = dir((k / 5) * TAU); gr([[0, 0], [dx * 40, dy * 40]], 1.6, { base: 0.35 }); }
      break;
    }
    case 'bolt': m(poly(P([[8, -48], [-22, 6], [-2, 6], [-12, 48], [24, -10], [4, -10], [16, -48]])), { bevel: 5 }); break;
    case 'gear': {
      const pts = [];
      for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU + t * 0.4; const tooth = Math.floor(k / 2.5) % 2 === 0; const [dx, dy] = dir(a); pts.push([dx * (tooth ? 46 : 37), dy * (tooth ? 46 : 37)]); }
      const p = poly(P(pts)); p.moveTo(x + 15 * s, y); p.arc(x, y, 15 * s, 0, TAU, true);
      m(p, { tint: alt, bevel: 5 });
      m(ring(x, y, 9 * s, 15 * s), { raise: 0.3 });
      break;
    }
    case 'globe': {
      m(circle(x, y, 44 * s), { tint: alt, bevel: 10 });
      for (const k of [-0.5, 0, 0.5]) gr([[-44 * Math.cos(Math.asin(k)), k * 44], [44 * Math.cos(Math.asin(k)), k * 44]], 2);
      for (const k of [0.35, 0.75]) { const e = new Path2D(); e.ellipse(x, y, 44 * s * k, 44 * s, 0, 0, TAU); H.groove(e, 2 * s, { base: 0.5, depth: 0.25 }); }
      gr([[0, -44], [0, 44]], 2);
      m(fanPath(x, y, 48 * s, 54 * s, 0.35, Math.PI - 0.35), { raise: 0.35 });
      m(rectPath(x - 20 * s, y + 52 * s, 40 * s, 6 * s), { raise: 0.4, bevel: 2 });
      break;
    }
    case 'key': {
      const bow = ring(x - 22 * s, y, 9 * s, 22 * s);
      m(bow, { bevel: 5 });
      m(rectPath(x - 2 * s, y - 5 * s, 50 * s, 10 * s), { bevel: 3 });
      m(rectPath(x + 30 * s, y + 5 * s, 7 * s, 14 * s), { bevel: 2 }); m(rectPath(x + 40 * s, y + 5 * s, 7 * s, 20 * s), { bevel: 2 });
      break;
    }
    case 'tower':
      m(poly(P([[-16, 48], [-16, -10], [-10, -10], [-10, -26], [-5, -26], [-5, -38], [0, -52], [5, -38], [5, -26], [10, -26], [10, -10], [16, -10], [16, 48]])), { bevel: 4 });
      for (const k of [-8, 0, 8]) gr([[k, 44], [k, -6]], 1.8);
      break;
    case 'ship':
      m(poly(P([[-50, 8], [44, 8], [36, 26], [-42, 26]])), { tint: alt, bevel: 4 });
      m(rectPath(x - 34 * s, y - 6 * s, 60 * s, 14 * s), { bevel: 3 });
      for (const k of [-18, 2, 22]) m(poly(P([[k - 6, -6], [k - 4, -34], [k + 6, -34], [k + 6, -6]])), { tint: k === 2 ? tint : alt, bevel: 3 });
      gr([[-46, 16], [40, 16]], 1.6, { base: 0.5 });
      break;
    case 'plane':
      m(poly(P([[-48, 0], [-30, -6], [36, -6], [48, 0], [36, 6], [-30, 6]])), { tint: alt, bevel: 4 });
      m(poly(P([[-6, -6], [-14, -40], [4, -40], [12, -6]])), { bevel: 3 });
      m(poly(P([[-6, 6], [-14, 40], [4, 40], [12, 6]])), { bevel: 3 });
      m(poly(P([[-44, -2], [-50, -18], [-40, -18], [-34, -4]])), { bevel: 2 });
      break;
    case 'train':
      m(smooth(P([[-36, 40], [-36, -14], [-26, -38], [0, -46], [26, -38], [36, -14], [36, 40]]), true, 0.4), { tint: alt, bevel: 6 });
      for (let k = 0; k < 5; k++) gr([[-28 + k * 3, 8 + k * 7], [28 - k * 3, 8 + k * 7]], 2.2);
      m(rectPath(x - 22 * s, y - 30 * s, 44 * s, 16 * s), { raise: 0.3 });
      H.glow(circle(x, y - 38 * s, 5 * s), LIGHT.lamp, 1, 3);
      break;
    case 'book':
      m(poly(P([[-46, -30], [-4, -24], [-4, 36], [-46, 30]])), { bevel: 4 });
      m(poly(P([[46, -30], [4, -24], [4, 36], [46, 30]])), { bevel: 4 });
      for (let k = 0; k < 4; k++) { gr([[-38, -14 + k * 12], [-12, -10 + k * 12]], 1.6); gr([[12, -10 + k * 12], [38, -14 + k * 12]], 1.6); }
      break;
    case 'crown':
      m(poly(P([[-42, 30], [-46, -22], [-22, 2], [0, -40], [22, 2], [46, -22], [42, 30]])), { bevel: 5 });
      m(rectPath(x - 42 * s, y + 24 * s, 84 * s, 12 * s), { tint: alt, raise: 0.6 });
      for (const k of [-46, 0, 46]) m(circle(x + k * s, y + (k ? -24 : -42) * s, 6 * s), { tint: alt, raise: 0.6 });
      break;
    default:
      m(circle(x, y, 30 * s));
  }
}

// ---------------------------------------------------------------- machines

/**
 * A lift's floor indicator: an arc of `labels` round (x, y) at radius r, a needle that points
 * at `at` (a fractional index), the numeral it points at lit. Returns the needle's tip.
 */
export function dial(H, x, y, r, labels, at, { tint = METAL.brass, font = '"Superint Marquee", serif', size = 44 } = {}) {
  const n = labels.length, a0 = -Math.PI * 0.42, a1 = Math.PI * 0.42;
  const ang = i => (n > 1 ? lerp(a0, a1, i / (n - 1)) : 0);
  H.metal(fanPath(x, y, r * 1.08, r * 1.3, a0 - 0.22, a1 + 0.22), { tint, finish: 0.7, raise: 0.45, bevel: 8 });
  H.fill(fanPath(x, y, r * 0.2, r * 1.08, a0 - 0.22, a1 + 0.22), DECO.ivory, { gloss: 0.35, height: 0.12 });
  for (let i = 0; i < n; i++) {
    const [dx, dy] = dir(ang(i)), on = Math.abs(at - i) < 0.5;
    const cx = x + dx * r * 0.86, cy = y + dy * r * 0.86;
    if (on) H.glow(circle(cx, cy, size * 0.62), LIGHT.lamp, 0.55, size * 0.35);
    for (const c of [H.A, H.M]) { c.save(); c.font = `400 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; }
    H.A.fillStyle = on ? DECO.cinnabar : DECO.ink; H.A.fillText(labels[i], cx, cy + size * 0.06);
    H.M.fillStyle = 'rgb(0,20,60)'; H.M.fillText(labels[i], cx, cy + size * 0.06);
    H.A.restore(); H.M.restore();
    const [tx, ty] = [x + dx * r * 1.0, y + dy * r * 1.0], [ux, uy] = [x + dx * r * 1.06, y + dy * r * 1.06];
    H.line([[tx, ty], [ux, uy]], 3, { tint: DECO.ink, finish: 0, raise: 0.2 });
  }
  const a = lerp(a0, a1, n > 1 ? clamp(at / (n - 1)) : 0.5), [dx, dy] = dir(a), [nx, ny] = [-dy, dx];
  const tip = [x + dx * r * 0.7, y + dy * r * 0.7];
  H.metal(poly([[x - nx * 9, y - ny * 9], tip, [x + nx * 9, y + ny * 9], [x - dx * 26, y - dy * 26]]), { tint: '#3a3029', finish: 0.6, raise: 0.6, bevel: 3 });
  H.metal(circle(x, y, 18), { tint, raise: 0.7, bevel: 8 });
  return tip;
}
