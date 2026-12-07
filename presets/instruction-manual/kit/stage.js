/**
 * instruction-manual stage: what every block does round its drawing. A parallel camera at the
 * manual's three-quarter angle fitted so the drawing fills the room the type leaves, the entrance
 * (the drawing comes on outline first, its faces after) and the exit (faces first, outline last).
 * From this project's cutaway preset (presets/cutaway/kit/stage.js).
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
 * Sets the camera that looks at `at` from azimuth az (radians, 0 = from +z, turning towards +x) and
 * elevation el, at the scale where the cloud fills rect [x, y, w, h] (px), centred in it. Parallel
 * by default, as a manual draws (ortho: false gives a perspective view).
 */
export function fitView(D, cloud, rect, { az = 0.55, el = 0.42, fov = 22, at = null, up = [0, 1, 0], ortho = true, zoom = 1 } = {}) {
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

const ORDER = { outer: 0, sil: 0.05, crease: 0.14, detail: 0.2, fine: 0.24, fill: 0.32 };

/**
 * The entrance as a reveal for Draft.render: s 0→1, the drawing comes on from the left (and a
 * little from the top), the outer contour ahead of the outlines, then the detail, then the
 * faces. null once it is all there.
 */
export function drawOn(s, W, H) {
  if (s >= 1) return null;
  return (x, y, layer) => {
    const u = ((x / W) * 0.75 + (y / H) * 0.25) * 0.62 + (ORDER[layer] ?? 0.2);
    return layer === 'fill' ? clamp((s - u) / 0.05) : s > u ? 1 : 0;
  };
}

/** The exit: s 0→1, the faces go first, the detail next, the outline last. */
export function wipeOff(s, W, H) {
  if (s <= 0) return null;
  return (x, y, layer) => {
    const u = ((x / W) * 0.75 + (y / H) * 0.25) * 0.62 + (0.32 - (ORDER[layer] ?? 0.2));
    return layer === 'fill' ? clamp((u - s) / 0.05) : s < u ? 1 : 0;
  };
}

/** Both at once (the smaller wins), or whichever is active. */
export function both(a, b) {
  if (!a) return b; if (!b) return a;
  return (x, y, l) => Math.min(a(x, y, l), b(x, y, l));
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
