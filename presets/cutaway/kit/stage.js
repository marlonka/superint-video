/**
 * cutaway stage: what every block does around its drawing. A camera fitted so the object fills
 * the room the type leaves, the entrance (the drawing comes on outline first, detail and hatching
 * after) and the exit (detail first, outline last), and the callouts: where a leader lands on a
 * part (a pixel of that part, a little inside its edges, read back from the rendered frame) and
 * where its balloon stands (outside the silhouette along the ray from the drawing's centre, apart
 * from its neighbours, its leader crossing none).
 */
import { M, v3 } from './m.js';
import { ramp, E } from './kit.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const KO = 1e5;

/** A point cloud of a thing (vertices of every part at rest, thinned) to fit cameras to. */
export function cloudOf(thing, n = 1800, skip = []) {
  if (thing._cloud) return thing._cloud;
  let total = 0;
  for (const p of thing.parts) if (!skip.includes(p.name)) total += p.mesh.pos.length / 3;
  const step = Math.max(1, Math.floor(total / n)), out = [];
  for (const p of thing.parts) {
    if (skip.includes(p.name)) continue;
    const P = p.mesh.pos, m = p.m0 || p.m;
    for (let i = 0; i < P.length / 3; i += step) out.push(M.point(m, [P[3 * i], P[3 * i + 1], P[3 * i + 2]]));
  }
  thing._cloud = out;
  return out;
}

/** The screen box of a cloud under the current camera: [x0, y0, x1, y1]. */
export function screenBox(D, cloud) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of cloud) {
    const [x, y] = D.project(p);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/**
 * Sets a perspective camera that looks at `at` from azimuth az (radians, 0 = from +z, turning
 * towards +x) and elevation el, at the distance where the cloud fills rect [x, y, w, h] (px),
 * centred in it. ortho: true gives a parallel view at the scale that fits.
 */
export function fitView(D, cloud, rect, { az = 0.5, el = 0.35, fov = 22, at = null, up = [0, 1, 0], ortho = false, zoom = 1 } = {}) {
  let c = at;
  if (!c) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of cloud) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i]); }
    c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
  }
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const [rx, ry, rw, rh] = rect;
  let rad = 0;
  for (const p of cloud) rad = Math.max(rad, v3.len(v3.sub(p, c)));
  let dist = (rad / Math.tan((fov * Math.PI) / 360)) * 1.1, scale = 1;
  const cam = (shift = [0, 0]) => (ortho
    ? D.camera({ eye: v3.add(c, v3.mul(dir, rad * 4)), at: c, up, ortho: scale, shift })
    : D.camera({ eye: v3.add(c, v3.mul(dir, dist)), at: c, up, fov, shift }));
  for (let it = 0; it < (ortho ? 2 : 5); it++) {
    cam();
    const [x0, y0, x1, y1] = screenBox(D, cloud);
    const k = Math.max((x1 - x0) / rw, (y1 - y0) / rh) / zoom;
    if (ortho) scale /= k; else dist *= k;
  }
  cam();
  const [x0, y0, x1, y1] = screenBox(D, cloud);
  return cam([rx + rw / 2 - (x0 + x1) / 2, ry + rh / 2 - (y0 + y1) / 2]);
}

// ------------------------------------------------------------------ entrance and exit

const ORDER = { outer: 0, sil: 0.05, cut: 0.1, crease: 0.14, detail: 0.2, fine: 0.24, shade: 0.28, hidden: 0.28, fill: 0.36 };

/**
 * The entrance as a reveal for Draft.render: s 0→1, the drawing comes on from the left (and a
 * little from the top), the outer contour ahead of the silhouettes and cuts, then the detail,
 * then the faces and the hatching. null once it is all there.
 */
export function drawOn(s, W, H) {
  if (s >= 1) return null;
  return (x, y, layer) => {
    const u = ((x / W) * 0.75 + (y / H) * 0.25) * 0.62 + (ORDER[layer] ?? 0.2);
    return layer === 'fill' ? clamp((s - u) / 0.05) : s > u ? 1 : 0;
  };
}

/** The exit: s 0→1, faces and hatching go first, the detail next, the outline last. */
export function wipeOff(s, W, H) {
  if (s <= 0) return null;
  return (x, y, layer) => {
    const u = ((x / W) * 0.75 + (y / H) * 0.25) * 0.62 + (0.36 - (ORDER[layer] ?? 0.2));
    return layer === 'fill' ? clamp((u - s) / 0.05) : s < u ? 1 : 0;
  };
}

/** Both at once (the smaller wins), or whichever is active. */
export function both(a, b) {
  if (!a) return b; if (!b) return a;
  return (x, y, l) => Math.min(a(x, y, l), b(x, y, l));
}

// ------------------------------------------------------------------ callouts

/** The world point seen at a pixel, from the depth buffer of the frame just rendered. */
export function unproject(D, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= D.W || iy >= D.H) return null;
  const k = D.zb[iy * D.W + ix];
  if (!k) return null;
  const C = D.cam, z = D.depthOf(k);
  const q = C.persp ? [((ix + 0.5 - C.cx) * z) / C.f, (-(iy + 0.5 - C.cy) * z) / C.f, -z] : [(ix + 0.5 - C.cx) / C.f, -(iy + 0.5 - C.cy) / C.f, -(KO - k)];
  return M.point(M.rigidInv(C.V), q);
}

const isCap = (D, x, y) => D.tb[Math.floor(y) * D.W + Math.floor(x)] < 0;

/** The pixel of part pi nearest (hx, hy) that lies a little inside it (on its cut face if cap). */
export function landOn(D, pi, hx, hy, { search = 90, inset = 5, cap = false } = {}) {
  let best = null, bd = 1e18, loose = null, ld = 1e18;
  const ok = (x, y) => D.partAt(x, y) === pi && (!cap || isCap(D, x, y));
  for (let dy = -search; dy <= search; dy += 2) {
    for (let dx = -search; dx <= search; dx += 2) {
      const d = dx * dx + dy * dy;
      if (d > search * search || d >= bd) continue;
      const x = hx + dx, y = hy + dy;
      if (!ok(x, y)) continue;
      if (d < ld) { ld = d; loose = [x, y]; }
      if (ok(x + inset, y) && ok(x - inset, y) && ok(x, y + inset) && ok(x, y - inset)) { bd = d; best = [x, y]; }
    }
  }
  return best || loose;
}

const cross2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const crosses = (a, b, c, d) => cross2(a, b, c) * cross2(a, b, d) < 0 && cross2(c, d, a) * cross2(c, d, b) < 0;

/**
 * Callouts for the frame just rendered. items: [{pi, hint: world point near where the leader
 * should land, cap}]; returns [{i, A (world point), a: [x, y], b: [x, y]}] in item order (null
 * for an item whose part is not seen). centre: the drawing's centre on screen; keep: [x0, y0, x1,
 * y1] the balloons stay in; avoid: boxes they keep out of (the type); dirs (optional): a fixed
 * screen direction per item instead of the ray from the centre.
 */
export function callouts(D, items, { centre, r, gap = 30, keep, avoid = [], dirs = null, clear = 22 }) {
  const res = items.map((it, i) => {
    const [hx, hy] = D.project(it.hint);
    const a = landOn(D, it.pi, hx, hy, { cap: it.cap, search: it.search || 90 });
    if (!a) return null;
    const A = unproject(D, a[0], a[1]);
    let dx, dy;
    if (dirs && dirs[i]) [dx, dy] = dirs[i]; else { dx = a[0] - centre[0]; dy = a[1] - centre[1]; }
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    // walk out until a run of paper, then stand the balloon beyond it
    let run = 0, x = a[0], y = a[1], s = 0;
    for (; s < 2400; s += 3) {
      x = a[0] + dx * s; y = a[1] + dy * s;
      if (x < keep[0] || y < keep[1] || x > keep[2] || y > keep[3]) break;
      run = D.partAt(x, y) < 0 ? run + 3 : 0;
      if (run >= clear) break;
    }
    const t = s - run + gap + r;
    return { i, A, a, b: [a[0] + dx * t, a[1] + dy * t], d: [dx, dy] };
  });
  const live = res.filter(Boolean), min = r * 2 + r * 0.7;
  const push = () => {
    for (let it = 0; it < 60; it++) {
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const P = live[i].b, Q = live[j].b, dx = Q[0] - P[0], dy = Q[1] - P[1], d = Math.hypot(dx, dy) || 0.01;
        if (d < min) { const k = (min - d) / 2 / d; P[0] -= dx * k; P[1] -= dy * k; Q[0] += dx * k; Q[1] += dy * k; }
      }
      for (const c of live) {
        for (const [x0, y0, x1, y1] of avoid) {
          const X0 = x0 - r * 1.4, Y0 = y0 - r * 1.4, X1 = x1 + r * 1.4, Y1 = y1 + r * 1.4, [x, y] = c.b;
          if (x > X0 && x < X1 && y > Y0 && y < Y1) {
            const m = [x - X0, X1 - x, y - Y0, Y1 - y], k = m.indexOf(Math.min(...m));
            if (k === 0) c.b[0] = X0; else if (k === 1) c.b[0] = X1; else if (k === 2) c.b[1] = Y0; else c.b[1] = Y1;
          }
        }
        c.b[0] = clamp(c.b[0], keep[0] + r, keep[2] - r); c.b[1] = clamp(c.b[1], keep[1] + r, keep[3] - r);
      }
    }
  };
  push();
  for (let pass = 0; pass < 4; pass++) {
    let swapped = false;
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      if (crosses(live[i].a, live[i].b, live[j].a, live[j].b)) { const t = live[i].b; live[i].b = live[j].b; live[j].b = t; swapped = true; }
    }
    if (!swapped) break;
    push();
  }
  return res;
}

// ------------------------------------------------------------------ every block

/**
 * The exit from `out` (0 = none): gone (type, 0→1 in 0.35 s), k (furniture, 1→0 in 0.3 s), s (the
 * drawing's wipe, 0→1 in 0.75 s; at 1 the frame is bare paper).
 */
export function exits(t, out) {
  if (!(out > 0)) return { gone: 0, k: 1, s: 0 };
  return { gone: ramp(t, out, 0.35, E.in), k: 1 - ramp(t, out, 0.3), s: clamp((t - out) / 0.75) };
}
/** Sets the exit on HTML type: fades and lifts a little. */
export function typeOut(els, gone) {
  for (const el of els) { if (!el) continue; el.style.opacity = 1 - gone; el.style.transform = gone ? `translateY(${-gone * 1.4}vmin)` : ''; }
}
/** Bare paper: the frame after the exit. */
export function paperOnly(D) {
  const g = D.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = D.paper; g.fillRect(0, 0, D.W, D.H);
}
/** A part made to stand out in the accent: faces in the colour, its cut face in the colour with dark hatching. */
export function lit(part, accent, on) {
  if (!part.base) part.base = { fill: part.fill, cap: part.cap };
  if (on) { part.fill = accent; part.cap = { ...(part.base.cap || {}), fill: accent, ink: '#5a1c0c' }; }
  else { part.fill = part.base.fill; part.cap = part.base.cap; }
}
