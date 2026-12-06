// What every scene on the desk shares: the frame per format, the desk dressed with things (their
// contact shadows painted from their footprints), the camera aimed at a point or fitted round what
// matters and flown along keys, words on a screen found in the frame (for the transparent words
// Studio edits and for actors), and the arcs on which tokens hop from app to app.
import { bySize, clamp01 } from './kit.js';
import { Desk } from './desk.js';
import { deskTop } from './things.js';
import { M, v3, sampleKeys } from './m.js';

/** wide / tall / square, the vmin unit and the frame size. */
export function frameOf(width, height) {
  const a = width / height;
  return { wide: a > 1.2, tall: a < .8, square: a >= .8 && a <= 1.2, u: Math.min(width, height) / 100, W: width, H: height };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The desk on a canvas, made again when the frame size changes. */
export const stage = canvas => bySize(ctx => new Desk(canvas, ctx.width, ctx.height));

/** A thing's place on the desk: at [x, z] (cm), turned by ry (rad), lifted by y. */
export const place = (x, z, ry = 0, y = 0) => M.mul(M.T(x, y, z), M.RY(ry));

/**
 * The spec for Desk.build from a list of things { name, thing (from things.js), M, cast }, plus the
 * decal and token atlases. Each thing's footprint darkens the desk under it (contact shadow), and
 * each screen's corners are kept in world cm (layout.screens[name]).
 */
export function dress(list, { decal, tokens, desk = {} } = {}) {
  const screens = {};
  for (const it of list) if (it.thing.screen) screens[it.name] = { corners: it.thing.screen.map(p => M.point(it.M, p)), size: it.thing.size };
  const spec = () => ({
    things: [{ name: 'desk', geo: deskTop(desk).geo, cast: false }, ...list.map(it => ({ name: it.name, geo: it.thing.geo, M: it.M, cast: it.cast ?? it.thing.cast }))],
    ao(g) { for (const it of list) if (it.thing.foot) foot(g, it.thing.foot, it.M); },
    decal, tokens,
  });
  return { spec, screens };
}
function foot(g, f, m) {
  g.save(); g.transform(m[0], m[2], m[8], m[10], m[12], m[14]);
  const k = f.k ?? .8;
  if (f.circle) {
    g.fillStyle = `rgba(0,0,0,${k * .5})`; g.beginPath(); g.arc(0, 0, f.circle + .9, 0, 7); g.fill();
    g.fillStyle = `rgba(0,0,0,${k * .45})`; g.beginPath(); g.arc(0, 0, f.circle + .1, 0, 7); g.fill();
  } else {
    const [x0, z0, x1, z1] = f.rect;
    g.fillStyle = `rgba(0,0,0,${k * .5})`; g.beginPath(); g.roundRect(x0 - .9, z0 - .9, x1 - x0 + 1.8, z1 - z0 + 1.8, 1.5); g.fill();
    g.fillStyle = `rgba(0,0,0,${k * .45})`; g.beginPath(); g.roundRect(x0 - .1, z0 - .1, x1 - x0 + .2, z1 - z0 + .2, .8); g.fill();
  }
  g.restore();
}

/** Aims the camera at a world point from distance, elevation and azimuth (rad, 0 = from the front). */
export function aim(D, { at, dist, el, az = 0, fov = .5, focus, aperture = 14, maxBlur = 20 }) {
  const ce = Math.cos(el), se = Math.sin(el);
  const eye = [at[0] + Math.sin(az) * ce * dist, at[1] + se * dist, at[2] + Math.cos(az) * ce * dist];
  D.camera = { eye, at: at.slice(), fov, focus: focus ?? dist, aperture, maxBlur };
  return D.camera;
}
/** The frame-pixel bounds of world points. */
export function boundsOf(D, pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { const q = D.project(p); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/**
 * Fits the camera round world points: the target and distance at which their bounds fill the safe
 * part of the frame (fractions of width and height), seen from elevation el and azimuth az, moved
 * off centre by shift (fractions of the frame). Returns { at, dist }.
 */
export function fitTo(D, pts, { el, az = 0, fov = .5, safe = [.8, .8], shift = [0, 0] }) {
  let at = v3.mul(pts.reduce((a, p) => v3.add(a, p), [0, 0, 0]), 1 / pts.length), dist = 120;
  for (let k = 0; k < 10; k++) {
    const cam = aim(D, { at, dist, el, az, fov });
    const b = boundsOf(D, pts);
    const sc = Math.max(b.w / (D.w * safe[0]), b.h / (D.h * safe[1]));
    const dx = b.x + b.w / 2 - D.w * (.5 + shift[0]), dy = b.y + b.h / 2 - D.h * (.5 + shift[1]);
    const fwd = v3.norm(v3.sub(cam.at, cam.eye)), right = v3.norm(v3.cross(fwd, [0, 1, 0])), up = v3.cross(right, fwd);
    const wpp = 2 * dist * Math.tan(fov / 2) / D.h;
    at = v3.add(at, v3.add(v3.mul(right, dx * wpp), v3.mul(up, -dy * wpp)));
    dist *= Math.pow(sc, .85);
  }
  return { at, dist };
}
/** A camera flown along keys [{ t, eye: [..], at: [..] }] (a monotone curve through them). */
export function fly(D, keys, time, { fov = .5, focus, aperture = 14, maxBlur = 20 } = {}) {
  const v = sampleKeys(keys.map(k => ({ t: k.t, v: [...k.eye, ...k.at] })), time);
  const eye = v.slice(0, 3), at = v.slice(3, 6);
  D.camera = { eye, at, fov, focus: focus ?? v3.len(v3.sub(at, eye)), aperture, maxBlur };
  return D.camera;
}
/** The eye of an aim (without setting the camera). */
export function eyeOf({ at, dist, el, az = 0 }) {
  const ce = Math.cos(el), se = Math.sin(el);
  return [at[0] + Math.sin(az) * ce * dist, at[1] + se * dist, at[2] + Math.cos(az) * ce * dist];
}

/** A world point on a screen at (u, v), fractions from its top-left. */
export function onScreen(scr, u, v) {
  const [tl, tr, , bl] = scr.corners;
  return v3.add(tl, v3.add(v3.mul(v3.sub(tr, tl), u), v3.mul(v3.sub(bl, tl), v)));
}
/** Where a box drawn on a screen's canvas (px of a canvas cw × ch) lands in the frame. */
export function screenBox(D, scr, b, cw, ch) {
  const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => onScreen(scr, x / cw, y / ch));
  return boundsOf(D, pts);
}

/** Sets a transparent word element over the words it stands for (Studio edits the prop there). */
export function proxy(el, value, box, fontPx) {
  if (el.dataset.t !== value) { el.textContent = value; el.dataset.t = value; }
  Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${Math.max(8, box.w)}px`, height: `${Math.max(8, box.h)}px`, fontSize: `${Math.max(6, fontPx)}px` });
}
/** An actor from a frame box, clipped to the frame. */
export function actorOf(id, b, W, H) {
  const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h);
  return { id, x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
/** Fraction of the exit. */
export const exitOf = (time, out, dur = .8) => (out > 0 ? clamp01((time - out) / dur) : 0);

/**
 * A hop: from a to b (world cm) over the fraction p (0..1, eased here), rising `h` cm above the
 * higher end, spinning a little. Returns { p (position), up (a lean along the path), k }.
 */
export function hop(a, b, p, h = 12) {
  const k = p <= 0 ? 0 : p >= 1 ? 1 : p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const top = Math.max(a[1], b[1]) + h;
  // a parabola through a, the top and b
  const y = (1 - k) * (1 - k) * a[1] + 2 * (1 - k) * k * (2 * top - (a[1] + b[1]) / 2) + k * k * b[1];
  return { p: [a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k], k };
}
// Turning things in flight: quaternions from frames and back, and the shortest turn between them.
function quatOf(x, y, z) {
  const m00 = x[0], m11 = y[1], m22 = z[2], tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  const l = Math.hypot(...q); return q.map(v => v / l);
}
function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map(v => -v); d = -d; }
  if (d > .9995) { const q = a.map((v, i) => v + (b[i] - v) * t), l = Math.hypot(...q); return q.map(v => v / l); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((v, i) => v * wa + b[i] * wb);
}
function matOf(q, p, s = 1) {
  const [x, y, z, w] = q;
  return [(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * w) * s, 2 * (x * z - y * w) * s, 0,
    2 * (x * y - z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * w) * s, 0,
    2 * (x * z + y * w) * s, 2 * (y * z - x * w) * s, (1 - 2 * (x * x + y * y)) * s, 0, p[0], p[1], p[2], 1];
}
/** A screen's frame in the world: x to its right, y up its picture, n out of its glass. */
export function frameOfScreen(scr) {
  const [tl, tr, , bl] = scr.corners;
  const x = v3.norm(v3.sub(tr, tl)), y0 = v3.norm(v3.sub(tl, bl)), n = v3.norm(v3.cross(x, y0)), y = v3.cross(n, x);
  return { x, y, n };
}

/**
 * A token's flight from screen A at uv a to screen B at uv b: it rises out of A's glass, flies in
 * an arc `h` cm high, turning from A's face to B's (with `flip` whole somersaults on the way), lands
 * on B's glass and sinks into it (unless stay). Sets the thing `name`; returns { k, landed, gone }.
 */
export function flight(Dk, name, A, a, B, b, { time, t0, dur = 1, h = 10, flip = 0, stay = false, size = 1, landY = 0 }) {
  const fa = frameOfScreen(A), fb = frameOfScreen(B);
  const pa = onScreen(A, a[0], a[1]), pb = onScreen(B, b[0], b[1]);
  const land = t0 + dur;
  const up = clamp01((time - (t0 - .12)) / .22), sink = stay ? 0 : clamp01((time - (land + .12)) / .3);
  if (time < t0 - .12 || (!stay && time > land + .42)) { Dk.set(name, null); return { k: time < t0 ? 0 : 1, landed: time >= land, gone: time > land }; }
  const k = clamp01((time - t0) / dur);
  const A0 = v3.add(pa, v3.mul(fa.n, -.5 + .95 * up)), B0 = v3.add(pb, v3.mul(fb.n, .45 + landY - .95 * sink));
  const H = hop(A0, B0, k, h);
  let q = slerp(quatOf(fa.x, fa.y, fa.n), quatOf(fb.x, fb.y, fb.n), H.k);
  if (flip) {
    const ang = flip * Math.PI * 2 * H.k, c = Math.cos(ang / 2), s = Math.sin(ang / 2);
    // turn about the token's own x axis: q * (sin x, 0, 0, cos)
    const [x, y, z, w] = q;
    q = [w * s + x * c, y * c + z * s, z * c - y * s, w * c - x * s];
  }
  Dk.set(name, matOf(q, H.p, size));
  return { k, landed: time >= land, gone: false, p: H.p };
}
