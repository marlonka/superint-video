// How every scene films the device and marks it: the view per format (the device tilted toward the
// camera and leaned so its axis runs up the frame on a slant), the camera fitted to the parts in the
// rectangle the type leaves, the softbox from the upper left; the overall size drawn while the device
// is shut; the item numbers in a column beside the parts, each on a leader to its part.
import { v3 } from './m.js';
import { makeStudio, orbit, fit } from './studio.js';
import { speaker, mm } from './device.js';
import { spread } from './callouts.js';
import { ramp, E, clamp, bySize, hex, num } from './kit.js';
import { sweepRGB } from './frame.js';

/** The accent the device's cover and the marked words take unless a block's `color` says otherwise. */
export const ACCENT = '#2b3ddb';

/**
 * The studio and the device for a scene, built once per frame size and per model props (color,
 * screws, size): call it with the scene's context.
 */
export const rig = canvas => bySize(ctx => {
  const S = makeStudio(canvas, ctx.width, ctx.height, { soft: .3, depth: 1.1 });
  const D = speaker(S, { accent: hex(ctx.props.color, ACCENT), screws: num(ctx.props.screws, 6), scale: num(ctx.props.size, 86) / 86 });
  return { S, D };
}, ctx => `${ctx.props.color}|${ctx.props.screws}|${ctx.props.size}`);

/** The model props every block that shows the device shares. */
export const MODEL_PROPS = {
  size: { type: 'number', default: 86, min: 40, max: 200, label: 'Diameter of the device (mm); every dimension follows' },
  screws: { type: 'number', default: 6, min: 3, max: 8, label: 'Screws in the base (3–8)' },
  color: { type: 'text', default: ACCENT, label: 'Accent: the knit cover and the marked word (#rrggbb)' },
};

/** tilt: [toward the camera, leaned to the right (negative)], camera elevation, field of view. */
export const VIEW = {
  wide: { tilt: [.36, -.78], el: .12, az: 0, fov: .3, side: 1 },
  tall: { tilt: [.36, -.14], el: .12, az: 0, fov: .34, side: 1 },
  square: { tilt: [.36, -.5], el: .12, az: 0, fov: .32, side: 1 },
};

const mean = pts => v3.mul(pts.reduce((a, p) => v3.add(a, p), [0, 0, 0]), 1 / pts.length);

/**
 * Places the parts as the state says, fits the camera to the device opened by `frame` (0 shut … 1
 * apart; or to `hullState` when given) in `room` ([x0, y0, x1, y1], fractions of the frame), renders. Returns the placed state, the
 * camera, the device's axes as seen, and the projection to frame pixels.
 */
export function shoot(S, D, st0, { view, room, yaw = 0, frame = 1, fade = 1, only = null, tilt = view.tilt, light = 1, hullState = null } = {}) {
  const st = D.place(st0, { yaw, tilt, only });
  const hull = hullState ? D.hull(hullState, { tilt, only }) : [...D.hull(D.still(frame), { tilt, only }), ...D.hull(st0, { tilt, only })];
  const ctr = mean(hull);
  const cam = fit(S.E, orbit(ctr, 900, view.el, view.az, view.fov), hull, room);
  S.frame({ cam, center: ctr, radius: 300, keyAz: -52, keyEl: 56, light, fade, fadeTo: sweepRGB(), floor: 0 });
  return { st, cam, ax: D.axes(st, cam), proj: p => S.E.project(p) };
}

/** The spec line: {d} diameter, {h} height, {n} parts, {s} screws, from the model. */
export const specLine = (tpl, D) => String(tpl ?? '')
  .replace(/\{d\}/g, mm(D.size.diameter)).replace(/\{h\}/g, mm(D.size.height))
  .replace(/\{n\}/g, String(D.parts.length - 1 + D.screwCount)).replace(/\{s\}/g, String(D.screwCount));

/** Points round circles [y, R] (local mm) of a part, on the frame. */
export function rings(D, p, ax, proj, circles, n = 48) {
  const s = D.scale, pts = [];
  for (const [y, R] of circles) {
    const c = D.centre(p, y);
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; pts.push(proj(v3.add(c, v3.add(v3.mul(ax.u, Math.cos(t) * R * s), v3.mul(ax.w, Math.sin(t) * R * s))))); }
  }
  return pts;
}

/**
 * How far (mm) to move the dimension line between the 3D points A and B along dirV so that every
 * point of `pts` (frame px, the outline) stays behind it by `margin` px. Solved on the frame, so the
 * perspective is right.
 */
export function clearOf(proj, A, B, dirV, pts, margin = 18) {
  let d = 0;
  for (let it = 0; it < 8; it++) {
    const L1 = proj(v3.add(A, v3.mul(dirV, d))), L2 = proj(v3.add(B, v3.mul(dirV, d))), L3 = proj(v3.add(A, v3.mul(dirV, d + 1)));
    const tx = L2[0] - L1[0], ty = L2[1] - L1[1], l = Math.hypot(tx, ty) || 1;
    let nx = -ty / l, ny = tx / l, an = (L3[0] - L1[0]) * nx + (L3[1] - L1[1]) * ny;
    if (an < 0) { nx = -nx; ny = -ny; an = -an; }
    let ex = -1e9;
    for (const q of pts) ex = Math.max(ex, (q[0] - L1[0]) * nx + (q[1] - L1[1]) * ny);
    ex += margin;
    if (ex <= .5) break;
    d += ex / Math.max(an, 1e-3);
  }
  return d;
}

/**
 * The overall size of the shut device: its diameter across the widest part of the body, the line
 * clear of the outline below it (or above it), and its height beside it, from the base plane to the
 * rim. Both read off the model.
 */
export function overall(C, D, st, ax, proj, { k = 1, alpha = 1, side = 1, below = true } = {}) {
  if (alpha <= 0 || k <= 0) return;
  const s = D.scale, base = D.part('bottom'), top = D.part('top'), m = 20 * C.px;
  const [p, y0, circles] = below ? [base, 2.5, [[2.5, 43], [0, 40.5], [-1.5, 33.6]]] : [top, 39, [[39, 43], [42.4, 42.4], [44.4, 40.5], [45, 37.5]]];
  const A = D.rim(p, ax, -1, y0, 43), B = D.rim(p, ax, 1, y0, 43), dirV = v3.mul(ax.a, below ? -1 : 1);
  const need = clearOf(proj, A, B, dirV, rings(D, p, ax, proj, circles), m);
  C.dim(proj, A, B, v3.mul(dirV, need), `⌀ ${mm(D.size.diameter)}`, { k: clamp(k * 1.4), alpha });
  const lo = D.centre(base, 0), hi = D.centre(top, 45), R = (43 + 12) * s * side;
  C.dim(proj, D.rim(base, ax, side, 0, 40.5), D.rim(top, ax, side, 45, 37.5), [v3.add(lo, v3.mul(ax.u, R)), v3.add(hi, v3.mul(ax.u, R))], mm(D.size.height), { k: clamp(k * 1.4 - .4), alpha });
}

const hits = (b, rects, pad = 8) => rects.some(r => b[0] < r[0] + r[2] + pad && b[0] + b[2] + pad > r[0] && b[1] < r[1] + r[3] + pad && b[1] + b[3] + pad > r[1]);
const inside = (b, F, m) => b[0] > m && b[1] > m && b[0] + b[2] < F.W - m && b[1] + b[3] < F.H - m;

/**
 * A part's own dimension, drawn the way its kind wants (across its face, or on extension lines on
 * one side), on whichever side or end keeps it inside the frame and off the `avoid` boxes (frame px).
 */
export function partDim(C, D, p, ax, proj, { k = 1, alpha = 1, avoid = [], F } = {}) {
  if (k <= 0 || alpha <= 0) return null;
  const ok = r => r && !hits(r.box, avoid) && (!F || inside(r.box, F, 2 * F.u));
  for (const side of [-1, 1]) {
    const d = D.dimOf(p, ax, { side });
    if (d.kind === 'across') {
      for (const [A, B] of [[d.A, d.B], [d.B, d.A]]) if (ok(C.across(proj, A, B, d.text, { dry: true }))) return C.across(proj, A, B, d.text, { k, alpha });
    } else if (ok(C.dim(proj, d.A, d.B, d.off, d.text, { dry: true }))) return C.dim(proj, d.A, d.B, d.off, d.text, { k, alpha });
  }
  const d = D.dimOf(p, ax, { side: -1 });
  return d.kind === 'across' ? C.across(proj, d.A, d.B, d.text, { k, alpha }) : C.dim(proj, d.A, d.B, d.off, d.text, { k, alpha });
}

/** Where each part's leader lands: the screw furthest to the side, or the part's rim on that side. */
export function anchorOf(D, p, ax, side = 1) {
  if (p.key === 'battery') {
    let best = null, bv = -1e9;
    for (const q of [[22, 9, 12], [22, 9, -12], [-20, 9, 12], [-20, 9, -12], [0, 9, 13], [0, 9, -13], [23, 9, 0], [-20, 9, 0]]) {
      const w = D.at(p, q), v = v3.dot(w, ax.u) * side;
      if (v > bv) { bv = v; best = w; }
    }
    return best;
  }
  if (p.key !== 'screws') return D.rim(p, ax, side, p.y, p.r * .97);
  let best = null, bv = -1e9;
  for (let k = 0; k < D.screwCount; k++) { const h = D.screwHead(k), v = v3.dot(h, ax.u) * side; if (v > bv) { bv = v; best = h; } }
  return best;
}

/**
 * The item numbers: a balloon for every part named in ks, on a line parallel to the device's
 * axis beside it, spread along that line so that none touch, each on a leader to its part. ks: key →
 * 0…1 (how far its balloon is drawn); on: key → 0…1 (filled: the item being talked about); clear: px
 * between the farthest anchor and the line. Returns each balloon's centre by key.
 */
export function itemBalloons(C, D, st, ax, proj, { ks, on = {}, alpha = 1, side = 1, F, clear = 6, r = 17, margin = 4 } = {}) {
  const p = C.px, items = [];
  // every part named in ks keeps its place in the layout, drawn or not, so none jumps when another comes or goes
  for (const part of D.parts) {
    if (!(part.key in ks) || !part.on) continue;
    items.push({ part, k: ks[part.key], a: proj(anchorOf(D, part, ax, side)) });
  }
  if (!items.some(i => i.k > 0)) return {};
  // the axis on the frame, and the side of it the balloons stand on
  const c0 = D.centre(D.part('bottom'), 0), o = proj(c0), o2 = proj(v3.add(c0, v3.mul(ax.a, 100)));
  let sx = o2[0] - o[0], sy = o2[1] - o[1]; const l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l;
  let nx = -sy, ny = sx; if (nx * side < 0) { nx = -nx; ny = -ny; }
  const along = a => (a[0] - o[0]) * sx + (a[1] - o[1]) * sy, across = a => (a[0] - o[0]) * nx + (a[1] - o[1]) * ny;
  const off = Math.max(...items.map(i => across(i.a))) + clear * F.u + r * p;
  // the stretch of that line inside the frame
  const m = margin * F.u + r * p, at = t => [o[0] + sx * t + nx * off, o[1] + sy * t + ny * off];
  let lo = -1e5, hi = 1e5;
  for (const [d, q, a, b] of [[sx, o[0] + nx * off, m, F.W - m], [sy, o[1] + ny * off, m, F.H - m]]) {
    if (Math.abs(d) < 1e-6) continue;
    const t0 = (a - q) / d, t1 = (b - q) / d;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  }
  const ts = spread(items.map(i => along(i.a)), 2 * r * p + 9 * p, lo, hi);
  const out = {};
  items.forEach((it, i) => {
    if (it.k <= 0) return;
    const [bx, by] = at(ts[i]), kk = clamp(it.k);
    C.leader(it.a[0], it.a[1], bx, by, { r, k: clamp(kk * 1.6 - .2), alpha });
    C.balloon(bx, by, String(it.part.id), { r, k: clamp(kk * 1.5), alpha, on: on[it.part.key] || 0 });
    out[it.part.key] = [bx, by];
  });
  return out;
}

/** When each part's balloon starts, for a teardown program: as the part arrives in its place. */
export function arrivals(D, st, plan) {
  const t = {};
  t.screws = plan.open + (plan.unscrew ?? 1.1) + (plan.drop ?? .55) * .8;
  D.lifts.forEach((p, i) => { t[p.key] = st.lifted(i) - .2; });
  t.bottom = st.lifted(D.lifts.length - 1) + .05;
  return t;
}
/** Balloon progress for every part at time t. */
export const balloonKs = (time, at, dur = .45) => Object.fromEntries(Object.entries(at).map(([k, a]) => [k, ramp(time, a, dur, E.out)]));

/** The default names of the eight items, in the page's language. */
export const NAMES = 'Schrauben | Stoffbezug | Gehäuse | Rahmen | Treiber | Platine | Akku | Bodenschale';

/**
 * The parts list in `el` (an <ol class="bom">): a header row from `cols`, then a row per item with
 * its number, its name from `names`, the quantity and the size read off the model. Built once per
 * content; returns the item rows in order.
 */
export function bomList(el, D, names, cols) {
  const rows = D.parts.map((p, i) => [String(p.id), names[i] || p.key, String(p.qty), p.spec(D.scale)]);
  const key = JSON.stringify([rows, cols]);
  if (el.dataset.k !== key) {
    el.innerHTML = '';
    const li = (cells, cls) => {
      const r = document.createElement('li'); if (cls) r.className = cls;
      ['pos', 'name', 'qty', 'size'].forEach((c, j) => { const s = document.createElement('span'); s.className = c; s.textContent = cells[j] ?? ''; r.appendChild(s); });
      el.appendChild(r); return r;
    };
    li(cols, 'head');
    rows.forEach(r => li(r));
    el.dataset.k = key;
  }
  return [...el.children].slice(1);
}
