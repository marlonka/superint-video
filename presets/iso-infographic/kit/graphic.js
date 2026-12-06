/**
 * iso-infographic: the infographic layer over the world. Pins on leader lines (a ring on the
 * thing, a vertical leader, a rule, spaced capitals and a number above the rule), type set on the
 * world's own planes (lying on the ground or standing like a wall, with depth), numbers standing
 * on plinths, the route of a flow with marching dashes and chevrons, tokens that travel it and
 * change at each station, Isotype rows, and the dot lattice of the page. Lines go into the `ink`
 * canvas over the world; every word is HTML so Studio can edit it.
 */
import { C30, TAU, clamp, lerp, seg, outCubic, back, mix, tones, rgb, css, along, pathLength, subpath } from './iso.js';
import { PAL, parcel, token, flat, ribbon } from './motifs.js';

// ---------------------------------------------------------------- the page

/** Fills the page and its dot lattice (on the plane z, every `step` metres), moving with the camera. */
export function page(iso, { z = -8, step = 4, color = PAL.ground, dots = PAL.lattice } = {}) {
  const g = iso.g, W = iso.W, H = iso.H;
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  if (iso.k * step < 7) return;
  // the world box the frame sees on that plane
  const c = [iso.unP(0, 0, z), iso.unP(W, 0, z), iso.unP(0, H, z), iso.unP(W, H, z)];
  const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs) / step) * step, x1 = Math.max(...xs), y0 = Math.floor(Math.min(...ys) / step) * step, y1 = Math.max(...ys);
  const r = Math.max(.9, Math.min(2.2, iso.k * .12));
  g.fillStyle = dots;
  g.beginPath();
  for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) {
    const [sx, sy] = iso.P(x, y, z);
    if (sx < -4 || sy < -4 || sx > W + 4 || sy > H + 4) continue;
    g.moveTo(sx + r, sy); g.arc(sx, sy, r, 0, TAU);
  }
  g.fill();
}

/**
 * Lays the page back over the world under the type, feathered: a camera riding along a long world
 * would otherwise run it under the heading. The page is repainted lattice and all (on the same
 * camera), so the world reads as fading into the paper. `box` is the type's [x, y, w, h]; the veil
 * reaches from it to the frame's top-left corner. Call it after `iso.flush()`.
 */
let veilC = null;
export function veil(iso, box, { u = 10, pad = 2.5, soft = 2.5, z = -8 } = {}) {
  const W = iso.W, H = iso.H;
  veilC = veilC || document.createElement('canvas');
  if (veilC.width !== W || veilC.height !== H) { veilC.width = W; veilC.height = H; }
  const g = veilC.getContext('2d'), keep = iso.g;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  iso.g = g; page(iso, { z }); iso.g = keep;
  g.globalCompositeOperation = 'destination-in';
  g.filter = `blur(${soft * u}px)`;
  g.fillStyle = '#000';
  g.fillRect(-10 * u, -10 * u, box[0] + box[2] + (pad + 10) * u, box[1] + box[3] + (pad + 10) * u);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
  keep.drawImage(veilC, 0, 0);
}
/** The box [x, y, w, h] the words of these elements cover (an element's own box may be wider). */
export function wordsBox(...els) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const r = document.createRange();
  for (const el of els) {
    if (!el || el.style.display === 'none' || !el.textContent.trim()) continue;
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (!b.width) continue;
      x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom);
    }
  }
  return x0 < x1 ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, 0, 0];
}
/** How far a screen box [x, y, w, h] is inside the frame (negative when it crosses an edge). */
export const inside = (b, W, H) => Math.min(b[0], b[1], W - b[0] - b[2], H - b[1] - b[3]);

// ---------------------------------------------------------------- pins on leader lines

/**
 * A pin: a ring on the world point `at`, a leader `rise` pixels up, a rule `run` pixels to the
 * right (negative: to the left), and the label element `el` (its `.cap` and `.num`) standing on
 * the rule. `p` 0→1 draws it on: ring, leader, rule, then the words rise out of the rule.
 * Returns the label's frame box for actors and for keeping other things clear of it.
 */
export function pin(iso, ink, el, at, { p = 1, rise = 90, run = 120, signal = false, u = 10, ring = true, out = 0, plate = false } = {}) {
  const [ax, ay] = iso.P(...at);
  const q = clamp(p) * (1 - clamp(out));
  const g = ink;
  const lw = Math.max(1.4, u * .2);
  const dotP = outCubic(seg(q, 0, .22)), legP = outCubic(seg(q, .15, .5)), ruleP = outCubic(seg(q, .42, .75)), wordP = outCubic(seg(q, .6, 1));
  const top = ay - rise * legP, end = ax + run * ruleP;
  g.save();
  g.lineCap = 'butt'; g.strokeStyle = PAL.ink; g.lineWidth = lw;
  if (legP > 0) { g.beginPath(); g.moveTo(ax, ay - Math.sign(rise || 1) * u * .55); g.lineTo(ax, top); g.stroke(); }
  if (ruleP > 0) { g.beginPath(); g.moveTo(ax - (run > 0 ? lw / 2 : -lw / 2), ay - rise); g.lineTo(end, ay - rise); g.stroke(); }
  if (ring && dotP > 0) {
    const r = u * .55 * back(dotP);
    g.beginPath(); g.arc(ax, ay, r, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    if (signal) { g.beginPath(); g.arc(ax, ay, r * .45, 0, TAU); g.fillStyle = PAL.signal; g.fill(); }
  }
  g.restore();
  // the words stand on the rule: right-aligned to its end, or starting at it when the rule runs left
  el.classList.toggle('signal', !!signal);
  el.classList.toggle('plate', !!plate);
  const w = el.offsetWidth, h = el.offsetHeight;
  const lx = run >= 0 ? Math.max(ax + u * .7, ax + run - w) : ax + run;
  const ty = ay - rise - u * .55 - h;
  el.style.left = `${lx}px`; el.style.top = `${ty}px`;
  el.style.opacity = wordP > 0 ? 1 : 0;
  el.style.clipPath = `inset(-10% -10% ${(1 - wordP) * 100}% -10%)`;
  el.style.transform = `translateY(${(1 - wordP) * h * .9}px)`;
  return pinBox(ax, ay, w, h, rise, run, u);
}

/** Fills a pin label: kicker caps and a number with a unit (empty strings hide a line). */
export function pinText(el, cap, num, unit = '') {
  const key = `${cap}|${num}|${unit}`;
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  if (!el.querySelector('.num .v')) el.innerHTML = '<span class="cap"></span><span class="num"><span class="v"></span><small></small></span>';
  const c = el.querySelector('.cap'), n = el.querySelector('.num');
  c.textContent = cap; c.style.display = cap ? '' : 'none';
  n.style.display = num || unit ? '' : 'none';
  n.querySelector('.v').textContent = num;
  const sm = n.querySelector('small');
  sm.textContent = unit; sm.style.display = unit ? '' : 'none';
  sm.style.marginLeft = num ? '' : '0';
}

/**
 * Reads a pin prop: "Caption | 1.600 t" gives the caption, the number (the first word after the
 * bar) and the unit (the rest). No bar: a caption alone. Empty: null (no pin).
 */
export function parsePin(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const i = s.indexOf('|');
  if (i < 0) return { cap: s, num: '', unit: '' };
  const cap = s.slice(0, i).trim(), rest = s.slice(i + 1).trim();
  const m = rest.match(/^(\S+)\s*(.*)$/);
  return { cap, num: m ? m[1] : '', unit: m ? m[2] : '' };
}

// ---------------------------------------------------------------- keeping things clear of each other

/** The frame outline of a world box: its eight corners in pixels. */
export const corners = (iso, b) => {
  const out = [];
  for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) out.push(iso.P(X, Y, Z));
  return out;
};
// the axes that separate a projected box from a frame rectangle: frame x and y, and the normals of the projected x and y edges
const AXES = [[1, 0], [0, 1], [-.5, C30], [.5, C30]];
/** Whether the projected world box (its corners `pts`) comes within `m` pixels of the frame box r = [x, y, w, h]. */
export function meets(pts, r, m = 0) {
  const rc = [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]]];
  for (const [ax, ay] of AXES) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of pts) { const d = p[0] * ax + p[1] * ay; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const p of rc) { const d = p[0] * ax + p[1] * ay; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 + m <= b0 || b1 + m <= a0) return false;
  }
  return true;
}
const hit = (a, b, m = 0) => a[0] < b[0] + b[2] + m && b[0] < a[0] + a[2] + m && a[1] < b[1] + b[3] + m && b[1] < a[1] + a[3] + m;

/**
 * Slides the camera's anchor along the frame direction `dir` until none of the world boxes
 * `boxes` comes within `margin` pixels of the frame boxes `keep` (the type). Returns the shift.
 */
export function clear(iso, boxes, keep, dir, { margin = 0, step = 3, max = 1600 } = {}) {
  const n = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / n * step, dy = dir[1] / n * step;
  const base = boxes.map(b => corners(iso, b));
  for (let i = 0; i * step <= max; i++) {
    const ox = dx * i, oy = dy * i;
    const bad = base.some(pts => { const q = pts.map(p => [p[0] + ox, p[1] + oy]); return keep.some(r => meets(q, r, margin)); });
    if (!bad) { iso.ax += ox; iso.ay += oy; return [ox, oy]; }
  }
  return [0, 0];
}

/**
 * Chooses a pin's leader: tries leaders up or down and rules right or left, short to long, and
 * keeps the first whose label stays inside the frame (less `edge`) and clear of the frame boxes
 * `avoid` and of the projected world boxes `solid`. Returns {rise, run, box, leg, plate}: `box`
 * is the label and its rule, `leg` the leader (push both onto `avoid` for the next pin); `plate`
 * is true when the words could not stay off the world and need their card (pass it to pin()).
 */
export function placePin(iso, el, at, { u = 10, avoid = [], solid = [], edge = null, rises = [6, 9, 13, 18, 24, 31], runs = [10, 16, 23, 31], ways = [[1, 1], [1, -1], [-1, 1], [-1, -1]], gap = 1, shifts = [] } = {}) {
  const [ax, ay] = iso.P(...at), w = el.offsetWidth, h = el.offsetHeight, E = edge ?? 4 * u;
  const W = iso.W, H = iso.H, solids = solid.map(b => corners(iso, b));
  let best = null;
  for (const [sr, sx] of ways) for (const r of rises) for (const q of runs) {
    // a label below its thing hangs clear of it, never beside it
    if (sr < 0 && r * u < h + 1.5 * u) continue;
    const rise = sr * r * u, run = sx * q * u;
    const box = pinBox(ax, ay, w, h, rise, run, u);
    // the leader: a thin box from the thing to the rule
    const leg = [ax - u * .4, Math.min(ay, ay - rise), u * .8, Math.abs(rise)];
    // the words must be inside the frame; the leader may start wherever the thing is
    const lx = run >= 0 ? Math.max(ax + u * .7, ax + run - w) : ax + run, ty = ay - rise - u * .55 - h;
    let cost = 0, over = 0;
    if (lx < E || ty < E || lx + w > W - E || ty + h > H - E) cost += 1e6;
    // where the camera will have carried the thing to while the pin stands (screen offsets)
    for (const [dx, dy] of shifts) if (lx + dx < E || ty + dy < E || lx + w + dx > W - E || ty + h + dy > H - E) cost += 1e5;
    for (const a of avoid) if (hit(box, a, gap * u) || hit(leg, a, 0)) cost += 1e4;
    for (const pts of solids) if (meets(pts, box, 0)) over++;
    cost += over * 1e2 + r + q * .5;
    if (!best || cost < best.cost) best = { rise, run, box, leg, cost, plate: over > 0 };
    if (cost < 1e2) return best;
  }
  return best;
}
/** The frame box [x, y, w, h] of a pin's label for a leader of `rise` and a rule of `run` pixels. */
export function pinBox(ax, ay, w, h, rise, run, u) {
  const lx = run >= 0 ? Math.max(ax + u * .7, ax + run - w) : ax + run;
  const ty = ay - rise - u * .55 - h;
  return [Math.min(lx, ax - u), ty, Math.max(w, Math.abs(run)) + u * 1.2, h + u * .6];
}

// ---------------------------------------------------------------- type on the world's planes

const PLANES = {
  // text direction u and down-the-text v as world unit vectors
  left: [[1, 0, 0], [0, 0, -1]],      // standing, facing +y (the left face), reading along +x
  right: [[0, -1, 0], [0, 0, -1]],    // standing, facing +x (the right face), reading along −y
  ground: [[1, 0, 0], [0, 1, 0]],     // lying, reading along +x
  groundY: [[0, -1, 0], [1, 0, 0]],   // lying, reading along −y
};
const NORMALS = { left: [0, -1, 0], right: [-1, 0, 0], ground: [0, 0, 1], groundY: [0, 0, 1] };
const scr = v => [(v[0] - v[1]) * C30, (v[0] + v[1]) * .5 - v[2]];

/**
 * Sets the element `el` on a plane of the world with its top-left corner at the world point `at`:
 * `plane` 'left', 'right', 'ground' or 'groundY'. Its font size must be set in px at `K` px a
 * metre (so a 30 px font is 3 m tall at K = 10). `depth` metres of solid extrusion behind it
 * (behind the wall, under the ground type) in `side` colour, as stacked text shadows.
 */
export function onPlane(iso, el, plane, at, { K = 10, depth = 0, side = null, scale = 1 } = {}) {
  const [u, v] = PLANES[plane], k = iso.k * scale;
  const su = scr(u), sv = scr(v);
  const m = [su[0] * k / K, su[1] * k / K, sv[0] * k / K, sv[1] * k / K];
  const [ox, oy] = iso.P(...at);
  el.style.transform = `matrix(${m.map(n => n.toFixed(5)).join(',')},${ox.toFixed(2)},${oy.toFixed(2)})`;
  el.style.left = '0px'; el.style.top = '0px';
  if (depth > 0) {
    const key = `${plane}|${depth}|${side}|${K}`;
    if (el.dataset.ext !== key) {
      el.dataset.ext = key;
      // the extrusion direction in the element's own pixels
      const n = NORMALS[plane], sn = scr(n);
      const det = su[0] * sv[1] - sv[0] * su[1];
      const lx = (sn[0] * sv[1] - sv[0] * sn[1]) / det * K, ly = (su[0] * sn[1] - sn[0] * su[1]) / det * K;
      const steps = Math.max(1, Math.round(depth * K * 1.2)), list = [];
      for (let i = 1; i <= steps; i++) { const f = i / steps * depth; list.push(`${(lx * f).toFixed(2)}px ${(ly * f).toFixed(2)}px 0 ${side}`); }
      el.style.textShadow = list.join(',');
    }
  } else el.style.textShadow = '';
}

// ---------------------------------------------------------------- plinths and numbers

/**
 * A plinth: a square pedestal of side `w` and height `h` on the world point (x, y, z), in colour
 * c (queued into the world). Returns the top centre and the world point for type standing on it.
 */
export function plinth(iso, { x, y, z = 0, w = 6, d = null, h = 1.6, c = PAL.white, rise = 1, dim, on = null } = {}) {
  const D = d ?? w;
  const hh = h * rise;
  iso.add([x - w / 2, y - D / 2, z, x + w / 2, y + D / 2, z + hh], (g, I) => {
    I.box(x - w / 2, y - D / 2, z, x + w / 2, y + D / 2, z + hh, c, { edge: 1 });
    I.box(x - w / 2 - .25, y - D / 2 - .25, z + hh - .02, x + w / 2 + .25, y + D / 2 + .25, z + hh + .25, c, { edge: 1 });
  }, { dim });
  if (on) on.shade([[x - w / 2, y - D / 2], [x + w / 2, y - D / 2], [x + w / 2, y + D / 2], [x - w / 2, y + D / 2]], hh);
  return { top: [x, y, z + hh + .25], front: [x - w / 2, y + D / 2 + .25, z + hh + .25] };
}

// ---------------------------------------------------------------- flows

/**
 * The route of a flow painted on a tile (a decal): a band in the signal colour along the path up to
 * the fraction `p` of its length, marching dashes in white along it (the flow's speed), chevrons
 * every `every` metres pointing downstream.
 */
export function route(G, path, { p = 1, t = 0, w = 1.1, color = PAL.signal, speed = 2.4, every = 9, lift = .04, s1 = null } = {}) {
  G.decal((I, g) => {
    const L = pathLength(path), end = s1 ?? L * clamp(p);
    if (end < .05) return;
    // only on this surface
    const z = G.z, [x0, y0, x1, y1] = G.rect || [G.x0, G.y0, G.x1, G.y1];
    g.save();
    g.beginPath(); [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => I.P(q[0], q[1], z)).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.clip();
    const part = subpath(path, 0, end).map(q => [q[0], q[1], z + lift]);
    I.line(part, color, Math.max(2, w * I.k), { cap: 'round' });
    I.line(part, '#ffffff', Math.max(1, w * I.k * .28), { dash: [1.1 * I.k, 1.5 * I.k], offset: -t * speed * I.k, a: .9 });
    for (let s = every * .5; s < end - 1.5; s += every) {
      const a = along(path, s), d = a.d, n = [-d[1], d[0]];
      const tip = [a.p[0] + d[0] * .9, a.p[1] + d[1] * .9, z + lift + .01];
      const l = [a.p[0] - d[0] * .5 + n[0] * w * 1.1, a.p[1] - d[1] * .5 + n[1] * w * 1.1, z + lift + .01];
      const r = [a.p[0] - d[0] * .5 - n[0] * w * 1.1, a.p[1] - d[1] * .5 - n[1] * w * 1.1, z + lift + .01];
      I.face([l, tip, r, [a.p[0] - d[0] * .1, a.p[1] - d[1] * .1, z + lift + .01]], color, 1, .5);
    }
    g.restore();
  });
}

/** The route of a flow in the air (a line over the world in the ink canvas): elevated links between tiles. */
export function airRoute(iso, ink, path, { p = 1, t = 0, color = PAL.signal, w = 3, speed = 2.4, dashW = 1 } = {}) {
  const L = pathLength(path), s1 = L * clamp(p);
  if (s1 < .05) return;
  const pts = subpath(path, 0, s1).map(q => iso.P(...q));
  const g = ink;
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
  g.strokeStyle = color; g.lineWidth = w; g.stroke();
  g.setLineDash([iso.k * 1.1, iso.k * 1.5]); g.lineDashOffset = -t * speed * iso.k;
  g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, w * .3 * dashW); g.stroke();
  g.restore();
}

/**
 * Tokens travelling a path: the i-th token is at s = speed × t − i × spacing (only those on the
 * path are drawn, up to `count`). `kind(i, s)` says what a token is at a distance (so it can change
 * at a station: a raw thing becomes a product); it returns {type: 'parcel' | 'ball', color, size}.
 */
export function tokens(iso, path, t, { speed = 3, spacing = 6, count = 40, kind = () => ({ type: 'parcel', color: PAL.sand, size: 1.1 }), lift = 0, dim, start = 0, hide = null } = {}) {
  const L = pathLength(path);
  const head = speed * Math.max(0, t - start);
  for (let i = 0; i < count; i++) {
    const s = head - i * spacing;
    if (s < 0) break;
    if (s > L) continue;
    if (hide && hide(s, i)) continue;
    const a = along(path, s), k = kind(i, s);
    const z = a.p[2] + lift;
    if (k.type === 'ball') token(iso, { x: a.p[0], y: a.p[1], z, r: (k.size || 1) * .5, c: k.color, dim });
    else parcel(iso, { x: a.p[0], y: a.p[1], z, s: k.size || 1.1, c: k.color, dim });
  }
}

/** How many tokens have arrived at the end of the path by time t (for a counter). */
export function arrived(path, t, { speed = 3, spacing = 6, start = 0, count = 1e9 } = {}) {
  const L = pathLength(path), head = speed * Math.max(0, t - start);
  return Math.max(0, Math.min(count, Math.floor((head - L) / spacing) + 1));
}

// ---------------------------------------------------------------- Isotype

/**
 * An Isotype block: `n` unit things in rows on the ground from (x, y), `cols` to a row along x,
 * `pitch` metres apart, each drawn by `draw(iso, x, y, i)`; `shown` (0–n, fractional) pops them in
 * one by one with an overshoot.
 */
export function isotype(iso, { x, y, z = 0, n = 10, cols = 5, pitch = 1.6, shown = null, draw }) {
  const m = shown == null ? n : shown;
  for (let i = 0; i < n; i++) {
    const pop = clamp(m - i);
    if (pop <= 0) continue;
    draw(iso, x + (i % cols) * pitch, y + Math.floor(i / cols) * pitch, z, i, back(pop));
  }
}

/** The frame extent of world boxes at 1 px a metre with the camera on the origin: [x0, y0, x1, y1]. */
export function extent(boxes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) {
    const [sx, sy] = scr([X, Y, Z]);
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  return [x0, y0, x1, y1];
}

/**
 * A view of the world that fits the boxes into the frame room [x0, y0, x1, y1] (pixels): `c` the
 * point (in unit frame space, see extent) that lands on the room's centre, `k` the zoom.
 */
export function view(boxes, room, { kmax = 60 } = {}) {
  const e = extent(boxes);
  const k = Math.min((room[2] - room[0]) / (e[2] - e[0]), (room[3] - room[1]) / (e[3] - e[1]), kmax);
  return { c: [(e[0] + e[2]) / 2, (e[1] + e[3]) / 2], k };
}
/** A view centred on a world point at zoom k. */
export const viewOn = (p, k) => ({ c: scr(p), k });
/** Blends two views (the zoom in even steps, so a push-in feels steady). */
export const blendViews = (a, b, t) => ({ c: [lerp(a.c[0], b.c[0], t), lerp(a.c[1], b.c[1], t)], k: Math.exp(lerp(Math.log(a.k), Math.log(b.k), t)) });
/** Puts a view on the camera: its point on the centre of the frame room. */
export function look(iso, v, room) {
  iso.camera({ x: 0, y: 0, z: 0, k: v.k }, [(room[0] + room[2]) / 2 - v.c[0] * v.k, (room[1] + room[3]) / 2 - v.c[1] * v.k]);
}

/** A world point's frame position, for HTML placed beside the world. */
export const at = (iso, p) => iso.P(...p);

/** Fits the camera: the zoom and centre that put the world box `b` [x0, y0, z0, x1, y1, z1] inside the frame room [l, t, r, b] (fractions). */
export function fit(iso, b, room, { margin = 0, zmin = .5, zmax = 80 } = {}) {
  const [x0, y0, z0, x1, y1, z1] = b;
  const corners = [];
  for (const X of [x0, x1]) for (const Y of [y0, y1]) for (const Z of [z0, z1]) corners.push(scr([X, Y, Z]));
  const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const W = (room[2] - room[0]) * iso.W - 2 * margin, H = (room[3] - room[1]) * iso.H - 2 * margin;
  const k = clamp(Math.min(W / w, H / h), zmin, zmax);
  // the world centre of the box's frame box
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const at = [(room[0] + room[2]) / 2 * iso.W, (room[1] + room[3]) / 2 * iso.H];
  // a world point on z = 0 whose projection is (cx, cy) in unit space: solve x − y = cx / C30, (x + y) / 2 = cy
  const X = (cx / C30 + 2 * cy) / 2, Y = (2 * cy - cx / C30) / 2;
  return { cam: { x: X, y: Y, z: 0, k }, at };
}
