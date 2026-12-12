/**
 * stick-figure world: places drawn in the same pen as the people, as point lists for pen.ink():
 * hills on the horizon, houses with roofs, doors and windows, a barn, trees, lamp posts, benches,
 * fences, fields, clouds and birds. Far things are drawn in pencil at a thinner width, near
 * things in ink; what stands in front of something (a house, a crown, a cloud) is filled with
 * paper by the block. Every builder is a pure function of its arguments and a seed, so a street
 * is the same in every frame.
 */
import { random } from '/runtime/scene.js';
import { TAU, lerp } from './rig.js';
import { spline, arc, frame, quad } from './pen.js';

/** A line of rolling hills from x0 to x1 around height y (amplitude amp px). */
export function hills(seed, x0, x1, y, amp, step = 40) {
  const n = Math.max(4, Math.ceil((x1 - x0) / step)), P = [];
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    const v = Math.sin(i * 0.55 + random(seed, 0) * 6) * 0.6 + (random(seed, i + 1) - 0.5) * 0.8;
    P.push([x, y - amp * (0.5 + 0.5 * v)]);
  }
  return spline(P, false, 6);
}

/**
 * A house in elevation standing on y: walls, a pitched or flat roof, a door, windows in rows,
 * sometimes a chimney. Returns {strokes, top} (strokes as point lists).
 */
export function building(seed, x, y, w, h, { door = true, roof = null } = {}) {
  const r = j => random(seed, j);
  const pitched = roof ? roof === 'pitched' : r(1) < 0.6, roofH = pitched ? h * (0.22 + 0.12 * r(2)) : 0, wall = h - roofH;
  const S = [];
  const body = pitched ? [[x, y], [x, y - wall], [x + w / 2, y - h], [x + w, y - wall], [x + w, y]] : [[x, y], [x, y - wall], [x + w, y - wall], [x + w, y]];
  if (pitched) S.push(body);
  else {
    S.push([[x, y], [x, y - wall], [x + w, y - wall], [x + w, y]]);
    S.push([[x - w * 0.03, y - wall], [x + w * 1.03, y - wall]]);
  }
  if (pitched && r(3) < 0.5) {
    const cx = x + w * (0.62 + 0.15 * r(4)), cw = w * 0.1, slope = (2 * roofH) / w;
    const yr = y - wall - (w - (cx - x)) * slope;
    S.push([[cx, yr + cw * slope * 0.5], [cx, y - h * 0.98], [cx + cw, y - h * 0.98], [cx + cw, yr]]);
  }
  // Dormer and eaves. Extra marks stop at the silhouette, leaving the
  // outline suitable for the paper knockout used by the street block.
  if (pitched && w>70) {
    S.push([[x,y-wall],[x+w,y-wall]]);
    S.push(arc(x+w*.5,y-wall-roofH*.31,Math.min(w*.075,roofH*.19),0,TAU,20));
  }
  const floors = Math.max(1, Math.round(wall / (w * 0.42 + 6)));
  const cols = Math.max(1, Math.round(w / Math.max(18, wall / floors * 0.9)));
  const fh = wall / floors, ww = Math.min(w / cols * 0.42, fh * 0.42), wh = Math.min(fh * 0.5, ww * 1.35);
  const dw = Math.min(w * 0.22, fh * 0.5), dh = Math.min(fh * 0.78, wall * 0.7);
  const dc = Math.floor(r(5) * cols);
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const cx = x + (w * (c + 0.5)) / cols, fy = y - fh * (f + 1);
    if (f === 0 && door && c === dc) {
      S.push([[cx - dw / 2, y], [cx - dw / 2, y - dh], [cx + dw / 2, y - dh], [cx + dw / 2, y]]);
      continue;
    }
    const wy = fy+(fh-wh)*.45;
    S.push(frame(cx-ww/2,wy,ww,wh,0));
    if (ww>15) {
      S.push([[cx,wy],[cx,wy+wh]]);
      S.push([[cx-ww*.65,wy+wh],[cx+ww*.65,wy+wh]]);
    }
  }
  // A single wash under the roof, folded down the unlit wall. Keep
  // it separate from body so a caller can knock out the distant layer.
  const shadow = [[x,y-wall],[x+w,y-wall],[x+w,y],[x+w*.85,y],[x+w*.82,y-wall*.88],[x,y-wall*.945]];
  return { strokes: S, top: y - h, body, shadow };
}

/** A tree: a trunk and a lumpy crown (round or tall), standing on y, h px high. */
export function tree(seed, x, y, h) {
  const tall = random(seed, 9) < 0.35;
  const th = h * (tall ? 0.3 : 0.4), cr = h * (tall ? 0.24 : 0.32);
  const cy = y - th - (tall ? h * 0.36 : cr * 0.82);
  const pts = [], n = 10;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * TAU;
    const rr = cr * (0.84 + 0.28 * random(seed, i));
    pts.push([x + Math.cos(a) * rr, cy + Math.sin(a) * rr * (tall ? 1.7 : 0.92)]);
  }
  return [[[x, y], [x, y - th]], spline(pts, true, 5)];
}

/** The crown of tree() alone, as a closed shape to fill. */
export const crownOf = T => T[1];

/** A street lamp: a post and a little head. */
export function lamp(x, y, h) {
  return [[[x, y], [x, y - h], [x + h * 0.12, y - h * 1.04]], frame(x + h * 0.08, y - h * 1.04, h * 0.1, h * 0.07, h * 0.02)];
}

/**
 * A park bench seen from the side: the seat `depth` px deep at height `seat` above y, the back
 * rising behind it on the side `back` (+1 right, -1 left), and its legs.
 */
export function bench(x, y, depth, seat, back = 1) {
  const xb = x + (back * depth) / 2, xf = x - (back * depth) / 2, top = y - seat * 2.05;
  return [
    [[xf - back * depth * 0.08, y - seat], [xb, y - seat]],
    [[xb, y], [xb, y - seat], [xb + back * depth * 0.12, top]],
    [[xf, y], [xf, y - seat]],
    [[xb - back * depth * 0.05, y - seat * 1.45], [xb + back * depth * 0.07, y - seat * 1.45]],
  ];
}

/** A fence of posts and two rails from x0 to x1. */
export function fence(x0, x1, y, h, gap) {
  const S = [[[x0, y - h * 0.4], [x1, y - h * 0.4]], [[x0, y - h * 0.8], [x1, y - h * 0.8]]];
  for (let x = x0; x <= x1 + 0.5; x += gap) S.push([[x, y], [x, y - h]]);
  return S;
}

/** A cloud: the outline of three to five overlapping puffs on a soft base, w px wide. */
export function cloud(seed, x, y, w) {
  const n = 3 + Math.floor(random(seed, 1) * 3), bumps = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, r = (w / n) * (0.7 + 0.3 * random(seed, i + 2)) * (1 - 0.3 * Math.abs(t - 0.5) * 2);
    bumps.push({ x: x + w * t, r });
  }
  const P = [];
  const m = 48;
  for (let k = 0; k <= m; k++) {
    const px = x + (w * k) / m;
    let top = y;
    for (const b of bumps) {
      const dx = px - b.x;
      if (Math.abs(dx) < b.r) top = Math.min(top, y - b.r * 0.3 - Math.sqrt(b.r * b.r - dx * dx) * 0.9);
    }
    P.push([px, top]);
  }
  P.push(...quad([x + w, y], [x + w * 0.5, y + w * 0.05], [x, y], 12));
  P.push(P[0]);
  return P;
}

/** A bird: two wing strokes, flapping with `phase`. */
export function bird(x, y, s, phase) {
  const f = Math.sin(phase) * 0.5;
  return [quad([x - s, y - s * (0.2 + f)], [x - s * 0.45, y - s * (0.55 + f)], [x, y], 6), quad([x, y], [x + s * 0.45, y - s * (0.55 + f)], [x + s, y - s * (0.2 + f)], 6)];
}

/**
 * A patchwork of fields between x0 and x1, from y0 (far edge) down to y1 (near edge): edges
 * that run toward one vanishing point above the middle, and inside each field furrows either
 * running toward it too or lying across, closer together with distance.
 */
export function fields(seed, x0, x1, y0, y1) {
  const S = [], vx = (x0 + x1) / 2, shrink = 0.55;
  const top = xb => vx + (xb - vx) * shrink;
  const edges = [x0];
  for (let i = 0; edges[edges.length - 1] < x1; i++) edges.push(edges[edges.length - 1] + (y1 - y0) * (2.2 + 2.4 * random(seed, 10 + i)));
  S.push([[top(x0), y0], [top(edges[edges.length - 1]), y0]]);
  edges.forEach((xb, i) => {
    S.push([[xb, y1], [top(xb), y0]]);
    if (i === edges.length - 1) return;
    const xe = edges[i + 1], kind = random(seed, 40 + i);
    if (kind < 0.45) {
      const n = 5 + Math.floor(random(seed, 60 + i) * 4);
      for (let j = 1; j < n; j++) { const x = lerp(xb, xe, j / n); S.push([[x, y1], [top(x), y0]]); }
    } else if (kind < 0.85) {
      const n = 4 + Math.floor(random(seed, 80 + i) * 3);
      for (let j = 1; j < n; j++) {
        const t = (j / n) ** 1.6, y = lerp(y0, y1, t), s = lerp(shrink, 1, t);
        S.push([[vx + (xb - vx) * s, y], [vx + (xe - vx) * s, y]]);
      }
    }
  });
  return S;
}

/** A barn standing on y: low walls under a wide gable, a big braced door, a hay hatch. */
export function barn(seed, x, y, w, h) {
  const wall = h * 0.52, mid = x + w / 2, over = w * 0.04;
  const body = [[x, y], [x, y - wall], [mid, y - h], [x + w, y - wall], [x + w, y]];
  const dw = w * 0.36, dh = wall * 0.82, dx = mid - dw / 2;
  const S = [
    [[x, y], [x, y - wall], [x + w, y - wall], [x + w, y]],
    [[x - over, y - wall + over * 0.9], [mid, y - h], [x + w + over, y - wall + over * 0.9]],
    [[dx, y], [dx, y - dh], [dx + dw, y - dh], [dx + dw, y]],
    [[dx, y], [dx + dw, y - dh]], [[dx + dw, y], [dx, y - dh]],
    frame(mid - w * 0.07, y - wall - (h - wall) * 0.62, w * 0.14, (h - wall) * 0.34, 0),
  ];
  if (random(seed, 1) < 0.6) S.push(frame(x + w * 0.08, y - wall * 0.62, w * 0.1, wall * 0.22, 0));
  // A single wash under the roof, folded down the unlit wall. Keep
  // it separate from body so a caller can knock out the distant layer.
  const shadow = [[x,y-wall],[x+w,y-wall],[x+w,y],[x+w*.85,y],[x+w*.82,y-wall*.88],[x,y-wall*.945]];
  return { strokes: S, top: y - h, body, shadow };
}

/** The sun: a ring and short rays. */
export function sun(x, y, r) {
  const S = [arc(x, y, r, 0, TAU, 40)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    S.push([[x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35], [x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7]]);
  }
  return S;
}
