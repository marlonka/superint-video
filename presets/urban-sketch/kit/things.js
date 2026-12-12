/**
 * urban-sketch things: close studies and page furniture, built like the things in city.js
 * (`{seed, pts, make(V, u)}` for `compose()`): a doorway drawn from across the street, the
 * sketcher's kit lying on the page (fountain pen, a tin of half pans, a water brush), building
 * elevations for charts, and a hand-drawn street map with a route for steps. Page things take
 * page coordinates and ignore the view.
 */
import { random } from '/runtime/scene.js';
import { closed, ellipse, hatch, scribble, lerp, TAU, arrow } from './pen.js';
import { blot, mix, R, clamp, fbm1 } from './paper.js';
import { hull, SHADE, SUN, building, wallOf } from './city.js';

// ---------------------------------------------------------------- a doorway

/**
 * A doorway in a wall at depth z facing the sketcher, its middle at x: an arched door with a
 * fanlight, stone quoins round it and voussoirs over it, two steps, a lantern on a bracket, a
 * shuttered window with a box of flowers, a potted shrub. door: the door's pigment.
 */
export function doorway({ x = 0, z = 8, door = 'viridian', wall = 'ochre', flowers = 'vermilion', seed = 'door' } = {}) {
  const q3 = (s, y, dz = 0) => [x + s, y, z - dz];
  return {
    seed, pts: [q3(-3.4, 0), q3(3.2, 0), q3(-3.4, 4.6), q3(3.2, 4.6), q3(0, 0, 0.9)],
    make(V, u) {
      const ink = [], lead = [], fills = [];
      const q = (s, y, dz = 0) => V.p(q3(s, y, dz)), S = V.scale(q3(0, 1.5));
      const lw = clamp(0.03 * S, 0.14 * u, 0.3 * u);
      const L = (pts, o = {}) => ink.push([pts, { w: lw, ...o }]), Lf = (pts, o = {}) => ink.push([pts, { w: lw * 0.6, over: 0.2, ...o }]);
      const arc = (cx, cy, r, a0, a1, n = 16, dz = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return q(cx + Math.cos(a) * r, cy + Math.sin(a) * r, dz); });
      // pencil: the wall's foot, the axis, the springing line of the arch
      lead.push([[q(-4.5, 0), q(4.5, 0)], { w: 0.1 * u, over: 0 }], [[q(0, -0.3), q(0, 4.4)], { w: 0.1 * u, over: 0 }], [[q(-2.2, 2.5), q(2.2, 2.5)], { w: 0.1 * u, over: 0 }]);
      // the wall: no outline, its colour and a few courses that run out
      const wallPts = blot(-0.1, 2.15, 3.6, 2.45, { amp: 0.2, lobes: 5, seed: `${seed}wall` }).map(([s2, y2]) => q(s2, Math.max(0, y2)));
      fills.push({ pts: wallPts, pig: wall, d: 0.62, mottle: 0.6, charge: [['sienna', 0.4, 6, 5], ['ultramarine', 0.18, 3, 6], ['rose', 0.2, 2, 5]], grade: [0.55, 1.1], gradeX: [0.35, 1, 1, 0.45], from: 'top', amp: 1.4, drybrush: 0.2 });
      for (const [y, s0, s1] of [[0.9, -3.1, -2.2], [3.5, 1.7, 2.9], [4.05, -2.6, -1.5], [1.6, 2.1, 3]]) Lf([q(s0, y), q(s1, y)], { w: lw * 0.45 });
      // quoins up both jambs, voussoirs round the arch
      for (const side of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          const y0 = k * 0.42, y1 = y0 + 0.42, out = k % 2 ? 0.42 : 0.62, sIn = side * 1.05, sOut = side * (1.05 + out);
          L(closed([q(sIn, y0), q(sOut, y0), q(sOut, y1), q(sIn, y1)]), { w: lw * 0.55, over: 0.1 });
          fills.push({ pts: [q(sIn, y0 + 0.03), q(sOut, y0 + 0.03), q(sOut, y1 - 0.03), q(sIn, y1 - 0.03)], pig: mix(['ochre', 0.5], ['ultramarine', 0.25], ['sienna', 0.25]), d: 0.4 + 0.25 * random(seed, k + side * 9), mottle: 0.4, amp: 0.1 });
        }
      }
      const vn = 9;
      for (let k = 0; k <= vn; k++) {
        const a = Math.PI * k / vn;
        Lf([q(Math.cos(a) * 1.05, 2.5 + Math.sin(a) * 1.05), q(Math.cos(a) * 1.55, 2.5 + Math.sin(a) * 1.55)], { w: lw * 0.55 });
      }
      L(arc(0, 2.5, 1.55, 0, Math.PI, 20), { w: lw * 0.7 });
      // the opening and the door in it
      L([q(-1.05, 0), q(-1.05, 2.5), ...arc(0, 2.5, 1.05, Math.PI, 0, 20), q(1.05, 0)], { w: lw * 1.1 });
      const leafTop = 2.45;
      for (const [a, b] of [[-0.95, -0.02], [0.02, 0.95]]) {
        L(closed([q(a, 0.34), q(b, 0.34), q(b, leafTop), q(a, leafTop)]), { w: lw * 0.8, over: 0.1 });
        for (const [y0, y1] of [[0.55, 1.35], [1.55, 2.3]]) Lf(closed([q(a + 0.14, y0), q(b - 0.14, y0), q(b - 0.14, y1), q(a + 0.14, y1)]), { w: lw * 0.5 });
      }
      fills.push({ pts: [q(-0.97, 0.34), q(0.97, 0.34), q(0.97, leafTop), q(-0.97, leafTop)], pig: door, d: 1.05, mottle: 0.45, rim: 0.9, charge: [['indigo', 0.5, 4, 3, [0, 0.55, 1, 1]]], grade: [0.85, 1.15], from: 'top' });
      // the fanlight: dark glass behind radiating bars
      L(arc(0, 2.5, 0.95, 0, Math.PI, 16), { w: lw * 0.6 });
      for (let k = 1; k < 5; k++) { const a = Math.PI * k / 5; Lf([q(0, 2.5), q(Math.cos(a) * 0.95, 2.5 + Math.sin(a) * 0.95)], { w: lw * 0.45, over: 0 }); }
      fills.push({ pts: [q(-0.95, 2.5), ...arc(0, 2.5, 0.95, Math.PI, 0, 16)], pig: 'payne', d: 1.45, mottle: 0.35, grade: [0.7, 1.3] });
      // the shadow in the reveal: hatched and glazed
      const reveal = [q(-1.05, 0.34), q(-0.92, 0.34), q(-0.92, 2.45), ...arc(0, 2.5, 0.92, Math.PI, Math.PI * 0.45, 8), ...arc(0, 2.5, 1.05, Math.PI * 0.45, Math.PI, 8)];
      fills.push({ pts: reveal, pig: SHADE, d: 1.2, mottle: 0.35 });
      for (const l of hatch([q(-1.05, 0.4), q(-0.92, 0.4), q(-0.92, 2.4), q(-1.05, 2.4)], { angle: -1.0, gap: Math.max(0.35 * u, 0.06 * S), seed: `${seed}rv` })) Lf(l, { w: lw * 0.4, over: 0 });
      // two steps
      const step = (s0, s1, y0, y1, d0) => {
        const top = [q(s0, y1, d0), q(s1, y1, d0), q(s1, y1, 0), q(s0, y1, 0)], front = [q(s0, y0, d0), q(s1, y0, d0), q(s1, y1, d0), q(s0, y1, d0)];
        L([front[0], front[3], front[2], front[1]], { w: lw * 0.8 }); L([top[0], top[3]], { w: lw * 0.6 }); L([top[1], top[2]], { w: lw * 0.6 });
        fills.push({ pts: top, pig: mix(['ochre', 0.4], ['ultramarine', 0.3], ['sienna', 0.3]), d: 0.35, mottle: 0.4 }, { pts: front, pig: SHADE, d: 0.7, mottle: 0.4 });
      };
      step(-1.7, 1.7, 0, 0.17, 0.8); step(-1.45, 1.45, 0.17, 0.34, 0.42);
      // the lantern on its bracket
      const bx = 1.75, by = 3.25;
      L([q(bx - 0.15, by + 0.35), q(bx, by), q(bx, by, 0.5)], { w: lw * 0.7 });
      const lt = [q(bx - 0.14, by - 0.15, 0.5), q(bx + 0.14, by - 0.15, 0.5), q(bx + 0.18, by - 0.65, 0.5), q(bx - 0.18, by - 0.65, 0.5)];
      L(closed(lt), { w: lw * 0.7 }); L([q(bx - 0.24, by - 0.15, 0.5), q(bx, by - 0.02, 0.5), q(bx + 0.24, by - 0.15, 0.5)], { w: lw * 0.7 });
      fills.push({ pts: lt, pig: 'gamboge', d: 0.6 });
      // a shuttered window to the left with a box of flowers
      const w0 = -3.05, w1 = -2.05;
      L(closed([q(w0, 1.2), q(w1, 1.2), q(w1, 2.85), q(w0, 2.85)]), { w: lw * 0.8 });
      Lf([q(w0 - 0.15, 1.12), q(w1 + 0.2, 1.12)]);
      Lf([q((w0 + w1) / 2, 1.2), q((w0 + w1) / 2, 2.85)], { w: lw * 0.45 });
      fills.push({ pts: [q(w0 + 0.06, 1.25), q(w1 - 0.06, 1.25), q(w1 - 0.06, 2.8), q(w0 + 0.06, 2.8)], pig: 'payne', d: 1.4, mottle: 0.35, grade: [1.3, 0.6] });
      const sh = [q(w1 + 0.02, 1.2), q(w1 + 0.52, 1.2), q(w1 + 0.52, 2.85), q(w1 + 0.02, 2.85)];
      L(closed(sh), { w: lw * 0.6 });
      for (let k = 1; k < 5; k++) Lf([q(w1 + 0.06, 1.2 + k * 0.33), q(w1 + 0.47, 1.2 + k * 0.33)], { w: lw * 0.35, over: 0 });
      fills.push({ pts: sh, pig: door, d: 0.85, mottle: 0.4 });
      const box = [q(w0 - 0.1, 0.92, 0.2), q(w1 + 0.1, 0.92, 0.2), q(w1 + 0.1, 1.12, 0.2), q(w0 - 0.1, 1.12, 0.2)];
      L(closed(box), { w: lw * 0.6 });
      fills.push({ pts: box, pig: 'sienna', d: 0.9 });
      const fl = q((w0 + w1) / 2, 1.32, 0.2), fs = V.scale(q3(-2.5, 1.3));
      ink.push([scribble(fl[0], fl[1], 0.62 * fs, 0.2 * fs, { seed: `${seed}fl`, loops: 14 }), { w: lw * 0.45, over: 0, wob: 0.3 }]);
      fills.push({ pts: blot(fl[0], fl[1], 0.6 * fs, 0.2 * fs, { amp: 0.25, lobes: 6, seed: `${seed}flw` }), pig: 'sap', d: 1, mottle: 0.5, charge: [[flowers, 1.4, 6, 0.9]] });
      // a shrub in a pot to the right of the door
      const px = 2.35, pot = [q(px - 0.3, 0, 0.3), q(px + 0.3, 0, 0.3), q(px + 0.38, 0.55, 0.3), q(px - 0.38, 0.55, 0.3)];
      L(closed(pot), { w: lw * 0.8 });
      fills.push({ pts: pot, pig: 'sienna', d: 1, mottle: 0.4, charge: [['umber', 0.5, 2, 2]] });
      const pc = q(px, 1.15, 0.3), ps = V.scale(q3(px, 1.1, 0.3));
      ink.push([scribble(pc[0], pc[1], 0.55 * ps, 0.62 * ps, { seed: `${seed}pl`, loops: 16 }), { w: lw * 0.5, over: 0, wob: 0.3 }]);
      fills.push({ pts: blot(pc[0], pc[1], 0.55 * ps, 0.62 * ps, { amp: 0.2, lobes: 5, seed: `${seed}plw` }), pig: 'sap', d: 1.05, mottle: 0.55, charge: [['olive', 1, 5, 2.5, [0.3, 0.4, 1, 1]], ['gamboge', 0.6, 3, 2, [0, 0, 0.6, 0.5]]] });
      // the pavement and the shadow along the foot of the wall
      Lf([q(-4.2, 0, 1.1), q(4.2, 0, 1.1)], { w: lw * 0.5 });
      fills.push({ pts: [q(-3.6, 0, 0.05), q(3.4, 0, 0.05), q(3.1, 0, 1.2), q(-3.2, 0, 1.4)], pig: SHADE, d: 0.55, mottle: 0.5, amp: 0.8 });
      return { ink, lead, fills, sil: null, depth: V.depth(q3(0, 0)) };
    },
  };
}

// ---------------------------------------------------------------- the sketcher's kit (page coordinates)

/**
 * A fountain pen lying on the page from (x0, y0) (the nib) to (x1, y1): barrel, cap with its
 * clip, the nib with its slit. size: the barrel's width in px.
 */
export function fountainPen({ x0, y0, x1, y1, size = 30, body = 'indigo', seed = 'fp' }) {
  return {
    seed, pts: [],
    make(V, u) {
      const ink = [], fills = [];
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), ax = dx / len, ay = dy / len, nx = -ay, ny = ax;
      const at = (t, o) => [x0 + ax * t * len + nx * o * size, y0 + ay * t * len + ny * o * size];
      const barrel = [at(0.16, -0.42), at(0.6, -0.5), at(0.6, 0.5), at(0.16, 0.42)];
      const cap = [at(0.6, -0.52), at(0.98, -0.5), at(1, -0.3), at(1, 0.3), at(0.98, 0.5), at(0.6, 0.52)];
      const section = [at(0.08, -0.3), at(0.16, -0.42), at(0.16, 0.42), at(0.08, 0.3)];
      const nib = [at(0, 0), at(0.08, -0.28), at(0.08, 0.28)];
      ink.push([closed(barrel), { w: 0.2 * u }], [closed(cap), { w: 0.2 * u }], [closed(section), { w: 0.18 * u }], [closed(nib), { w: 0.16 * u }]);
      ink.push([[at(0.01, 0), at(0.06, 0)], { w: 0.1 * u, over: 0 }]);
      ink.push([[at(0.66, -0.62), at(0.94, -0.64), at(0.95, -0.5)], { w: 0.16 * u, over: 0 }]);
      for (const t of [0.62, 0.64]) ink.push([[at(t, -0.5), at(t, 0.5)], { w: 0.1 * u, over: 0 }]);
      fills.push({ pts: barrel, pig: body, d: 1.2, mottle: 0.35, grade: null, reserve: g => { g.beginPath(); const a = at(0.2, -0.25), b = at(0.56, -0.3), c = at(0.56, -0.12), d = at(0.2, -0.1); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill(); }, reserveDry: 0.1 });
      fills.push({ pts: cap, pig: body, d: 1.35, mottle: 0.35 }, { pts: section, pig: 'payne', d: 1.6 }, { pts: nib, pig: 'ochre', d: 0.9 });
      fills.push({ pts: [at(0.12, 0.55), at(1, 0.62), at(1.02, 0.95), at(0.12, 0.8)], pig: SHADE, d: 0.6, amp: 0.3 });
      return { ink, fills, depth: 0 };
    },
  };
}

/**
 * The tin of half pans, open on the page at (x, y) (top left), w wide: two rows of pans, each
 * with its colour rubbed and dabbed, a mixing well in the lid with puddles in it.
 */
export function paintbox({ x, y, w, pigs = ['gamboge', 'ochre', 'vermilion', 'crimson', 'sienna', 'umber', 'ultramarine', 'cerulean', 'viridian', 'sap', 'payne', 'violet'], seed = 'tin' }) {
  return {
    seed, pts: [],
    make(V, u) {
      const ink = [], fills = [];
      const h = w * 0.42, r = 0.05 * w, cols = Math.ceil(pigs.length / 2);
      const box = (x0, y0, ww, hh) => [[x0, y0], [x0 + ww, y0], [x0 + ww, y0 + hh], [x0, y0 + hh]];
      ink.push([closed(box(x, y, w, h)), { w: 0.22 * u, over: 0.4 }]);
      ink.push([closed(box(x + r * 0.4, y + r * 0.4, w - r * 0.8, h - r * 0.8)), { w: 0.12 * u, over: 0.2 }]);
      const pw = (w - r * 2) / cols, ph = (h - r * 2.6) / 2;
      pigs.forEach((pig, i) => {
        const cx = x + r + (i % cols) * pw, cy = y + r * 1.2 + Math.floor(i / cols) * (ph + r * 0.4);
        const pan = box(cx + pw * 0.08, cy, pw * 0.84, ph);
        ink.push([closed(pan), { w: 0.12 * u, over: 0.1 }]);
        fills.push({ pts: box(cx + pw * 0.14, cy + ph * 0.08, pw * 0.72, ph * 0.84), pig, d: 1.5 + 0.4 * random(seed, i), mottle: 0.5, rim: 1, drybrush: 0.2, amp: 0.08, reserve: g => { g.beginPath(); g.ellipse(cx + pw * 0.5, cy + ph * 0.45, pw * 0.18, ph * 0.14, -0.4, 0, TAU); g.fill(); }, reserveDry: 0.3 });
      });
      // the lid, open below, with puddles of mixed colour
      const ly = y + h + 0.08 * w;
      ink.push([closed(box(x, ly, w, h)), { w: 0.22 * u, over: 0.4 }]);
      const puddles = [['ultramarine', 0.25, 0.3], ['sienna', 0.55, 0.5], ['sap', 0.78, 0.35], [SHADE, 0.4, 0.68]];
      puddles.forEach(([pig, fx, fy], i) => fills.push({ pts: blot(x + w * fx, ly + h * fy, w * R(seed, i + 20, 0.09, 0.15), h * R(seed, i + 30, 0.12, 0.2), { amp: 0.3, lobes: 3, seed: `${seed}p${i}` }), pig, d: 0.9, mottle: 0.5, rim: 1.2 }));
      ink.push([[[x + w * 0.2, ly - 0.02 * w], [x + w * 0.2, ly + 0.02 * w]], { w: 0.18 * u, over: 0 }], [[[x + w * 0.8, ly - 0.02 * w], [x + w * 0.8, ly + 0.02 * w]], { w: 0.18 * u, over: 0 }]);
      fills.push({ pts: [[x + w * 0.04, y + h * 1.02], [x + w * 1.04, y + h * 0.98], [x + w * 1.05, y + h * 1.08], [x + w * 0.05, y + h * 1.1]], pig: SHADE, d: 0.6 });
      return { ink, fills, depth: 0 };
    },
  };
}

/** A water brush: a clear barrel (left as paper, a little water in it), a black tip. */
export function waterbrush({ x0, y0, x1, y1, size = 24, seed = 'wb' }) {
  return {
    seed, pts: [],
    make(V, u) {
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), ax = dx / len, ay = dy / len, nx = -ay, ny = ax;
      const at = (t, o) => [x0 + ax * t * len + nx * o * size, y0 + ay * t * len + ny * o * size];
      const tip = [at(0, 0), at(0.1, -0.22), at(0.16, -0.3), at(0.16, 0.3), at(0.1, 0.22)];
      const ferrule = [at(0.16, -0.3), at(0.24, -0.4), at(0.24, 0.4), at(0.16, 0.3)];
      const barrel = [at(0.24, -0.5), at(1, -0.5), at(1, 0.5), at(0.24, 0.5)];
      const ink = [[closed(tip), { w: 0.15 * u }], [closed(ferrule), { w: 0.15 * u }], [closed(barrel), { w: 0.17 * u }], [[at(0.3, 0.1), at(0.9, 0.1)], { w: 0.1 * u, over: 0 }]];
      const fills = [{ pts: tip, pig: 'payne', d: 1.8 }, { pts: ferrule, pig: 'payne', d: 1.1 }, { pts: [at(0.26, 0.15), at(0.98, 0.15), at(0.98, 0.46), at(0.26, 0.46)], pig: 'cerulean', d: 0.35 }];
      return { ink, fills, depth: 0 };
    },
  };
}

// ---------------------------------------------------------------- elevations (charts)

/**
 * A building drawn flat from the front (an elevation) standing on the ground line at y, from x
 * to x + w and h high (page px): floors of windows, a door, a roof ('gable', 'flat', 'tower'
 * with a spire, 'dome'). wall: its pigment; mark: true for the one to look at.
 */
export function elevation({ x, y, w, h, roof = 'flat', wall = 'ochre', mark = false, seed = 'el', u0 = 10 }) {
  return {
    seed, pts: [],
    make(V, u) {
      const ink = [], fills = [];
      const lw = 0.22 * u, rh = roof === 'gable' ? w * 0.35 : roof === 'tower' ? w * 0.9 : roof === 'dome' ? w * 0.45 : w * 0.06;
      const body = [[x, y], [x + w, y], [x + w, y - h], [x, y - h]];
      ink.push([[body[0], body[3]], { w: lw }], [[body[1], body[2]], { w: lw }], [[[x - 0.15 * w, y - h], [x + w * 1.12, y - h]], { w: lw, over: 0.2 }]);
      fills.push({ pts: body, pig: mark ? 'vermilion' : wall, d: mark ? 0.85 : 0.6, mottle: 0.5, charge: mark ? [['crimson', 0.5, 4, 3]] : [['sienna', 0.3, 3, 3]], grade: [0.85, 1.15], from: 'bottom' });
      fills.push({ pts: [[x + w * 0.72, y], [x + w, y], [x + w, y - h], [x + w * 0.72, y - h]], pig: SHADE, d: 0.55, mottle: 0.4, amp: 0.1 });
      if (roof === 'gable') { const r = [[x - 0.06 * w, y - h], [x + w / 2, y - h - rh], [x + w * 1.06, y - h]]; ink.push([r, { w: lw }]); fills.push({ pts: r, pig: 'sienna', d: 0.9, mottle: 0.4 }); }
      if (roof === 'tower') { const r = [[x + w * 0.1, y - h], [x + w / 2, y - h - rh], [x + w * 0.9, y - h]]; ink.push([r, { w: lw }], [[[x + w / 2, y - h - rh], [x + w / 2, y - h - rh - 0.25 * w]], { w: lw * 0.7 }]); fills.push({ pts: r, pig: mix(['viridian', 0.6], ['ultramarine', 0.4]), d: 0.8 }); }
      if (roof === 'dome') { const dm = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [x + w / 2 + Math.cos(a) * w * 0.42, y - h - Math.sin(a) * rh]; }); ink.push([dm, { w: lw }], [[[x + w / 2, y - h - rh], [x + w / 2, y - h - rh - 0.2 * w]], { w: lw * 0.7 }]); fills.push({ pts: dm, pig: mix(['viridian', 0.5], ['cerulean', 0.5]), d: 0.8 }); }
      if (roof === 'flat') ink.push([[[x + w * 0.02, y - h - rh], [x + w * 0.98, y - h - rh]], { w: lw * 0.7 }], [[[x + w * 0.02, y - h], [x + w * 0.02, y - h - rh]], { w: lw * 0.6 }], [[[x + w * 0.98, y - h], [x + w * 0.98, y - h - rh]], { w: lw * 0.6 }]);
      // windows: floors of them, fewer where the building is narrow
      const fh = Math.max(3.2 * u0, Math.min(5 * u0, h / Math.max(1, Math.round(h / (4.2 * u0)))));
      const floors = Math.max(1, Math.floor((h - fh * 0.9) / fh)), cols = Math.max(1, Math.round(w / (3.2 * u0)));
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const cx = x + w * (c + 0.5) / cols, ww = Math.min(w / cols * 0.42, 1.6 * u0), wy = y - fh * (f + 1.15), wh = fh * 0.5;
          const win = [[cx - ww / 2, wy], [cx + ww / 2, wy], [cx + ww / 2, wy - wh], [cx - ww / 2, wy - wh]];
          // some windows drawn round, most just a dark dab with a sill under it
          const r = random(seed, f * 13 + c * 7 + 1);
          if (r < 0.35) ink.push([closed(win), { w: lw * 0.5, over: 0.15 }]);
          else if (r < 0.75) ink.push([[[cx - ww * 0.65, wy + 0.2 * u0], [cx + ww * 0.65, wy + 0.2 * u0]], { w: lw * 0.6, over: 0 }]);
          if (r > 0.08) fills.push({ pts: win, pig: mix(['payne', 0.7], ['indigo', 0.3]), d: 1 + 0.4 * random(seed, f * 5 + c), mottle: 0.3, grade: [0.6, 1.3], amp: 0.06, reserveDry: 0 });
        }
      }
      const dw = Math.min(w * 0.3, 2 * u0), door = [[x + w / 2 - dw / 2, y], [x + w / 2 - dw / 2, y - fh * 0.62], [x + w / 2 + dw / 2, y - fh * 0.62], [x + w / 2 + dw / 2, y]];
      ink.push([door, { w: lw * 0.7 }]);
      fills.push({ pts: door, pig: 'umber', d: 1.1 });
      return { ink, fills, sil: [[x - 0.1 * w, y], [x + w * 1.1, y], [x + w * 1.1, y - h - rh], [x - 0.1 * w, y - h - rh]], depth: 0 };
    },
  };
}

// ---------------------------------------------------------------- a sketch map (steps)

/**
 * A street map as a sketcher draws one in a travel journal, filling the box [x, y, w, h] (page
 * px): an uneven grid of streets (nodes in `grid.at(i, j)`), the blocks between them outlined
 * and washed, hatched where they are dense, a park, an open square with a fountain, a river
 * winding through with quays, three little buildings drawn standing up (a church, a tower, a
 * dome), all inside a ragged oval that leaves the corners as bare paper. Set `avoid` (page
 * points) before compose() to keep the little buildings off them.
 */
export function streetMap(box, { seed = 'map', river = true, round = true, cells = 8.5 } = {}) {
  const [x, y, w, h] = box, tall = h > w;
  const c = Math.min(w, h) / cells;
  const ni = Math.ceil(w / c) + 2, nj = Math.ceil(h / c) + 2;
  const ox = x + (w - (ni - 1) * c) / 2, oy = y + (h - (nj - 1) * c) / 2;
  // the nodes: a grid bent a little and shaken, as an old town's streets are
  const at = (i, j) => {
    const px = ox + i * c, py = oy + j * c;
    const bend = Math.sin((px - x) / w * Math.PI * 1.2) * c * 0.35;
    return [px + fbm1(`${seed}x`, i * 0.7 + j * 3.1) * c * 0.22, py + bend + fbm1(`${seed}y`, j * 0.7 + i * 3.1) * c * 0.22];
  };
  const cx0 = x + w / 2, cy0 = y + h / 2;
  const within = (px, py, m = 0) => !round || ((px - cx0) / (w / 2)) ** 2 + ((py - cy0) / (h / 2)) ** 2 < (1 + 0.1 * fbm1(seed, Math.atan2(py - cy0, px - cx0) * 1.6)) ** 2 * (1 - m);
  const rv = [];
  if (river) {
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      rv.push(tall ? [x + w * (0.58 + 0.2 * Math.sin(t * 4.6 + 0.8) + fbm1(seed, t * 3) * 0.05), y - h * 0.05 + h * 1.1 * t] : [x - w * 0.05 + w * 1.1 * t, y + h * (0.6 + 0.16 * Math.sin(t * 4.4 + 0.6) + fbm1(seed, t * 3) * 0.04)]);
    }
  }
  const bw = c * 0.42;
  const dRiver = (px, py) => rv.reduce((m, p) => Math.min(m, Math.hypot(p[0] - px, p[1] - py)), 1e9);
  const near = (px, py, m = 1) => rv.length > 0 && dRiver(px, py) < bw + c * 0.5 * m;
  const T = {
    seed, pts: [], grid: { at, ni, nj, c }, river: rv, bw, within, near, avoid: [],
    make(V, u) {
      const ink = [], fills = [], lw = 0.17 * u;
      if (rv.length) {
        const inner = rv.filter(p => within(p[0], p[1], -0.08));
        const side = s => inner.map((p, i) => { const a = inner[Math.max(0, i - 1)], b = inner[Math.min(inner.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * bw * s, p[1] + dx / l * bw * s]; });
        const A = side(1), B = side(-1);
        ink.push([A, { w: lw * 1.1, over: 0.3 }], [B, { w: lw * 1.1, over: 0.3 }]);
        fills.push({ pts: [...A, ...B.slice().reverse()], pig: mix(['cerulean', 0.7], ['ultramarine', 0.3]), d: 0.8, mottle: 0.5, charge: [['ultramarine', 0.6, 6, 2]], amp: 0.4 });
        // the current, in a few flicks
        for (let k = 0; k < 10; k++) {
          const i = 2 + Math.floor(random(seed, k) * (inner.length - 4)), p = inner[i], q = inner[i + 1];
          if (!q) continue;
          const s2 = (random(seed, k + 20) - 0.5) * bw * 0.9, nx = -(q[1] - p[1]), ny = q[0] - p[0], nl = Math.hypot(nx, ny) || 1;
          ink.push([[[p[0] + nx / nl * s2, p[1] + ny / nl * s2], [q[0] + nx / nl * s2, q[1] + ny / nl * s2]], { w: lw * 0.45, over: 0 }]);
        }
      }
      // the blocks; some run across a lane and are twice as long (never over the walk)
      const blocks = [], taken = new Set(), used = T.used || new Set();
      const seg = (i, j, i2, j2) => used.has(`${i},${j}-${i2},${j2}`) || used.has(`${i2},${j2}-${i},${j}`);
      for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) {
        if (taken.has(`${i},${j}`)) continue;
        const r = random(seed, i * 17 + j * 5 + 3);
        // a block is dry land: its corners, edges and middle all clear of the water
        const wet = q => rv.length > 0 && [...q, ...q.map((p, k) => { const o = q[(k + 1) % 4]; return [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2]; }), [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]].some(p => dRiver(p[0], p[1]) < bw * 1.2);
        let i2 = i + 1, j2 = j + 1;
        if (r < 0.2 && i + 2 < ni && !taken.has(`${i + 1},${j}`) && !seg(i + 1, j, i + 1, j + 1) && !wet([at(i, j), at(i + 2, j), at(i + 2, j + 1), at(i, j + 1)])) { i2 = i + 2; taken.add(`${i + 1},${j}`); }
        else if (r > 0.82 && j + 2 < nj && !seg(i, j + 1, i + 1, j + 1) && !wet([at(i, j), at(i + 1, j), at(i + 1, j + 2), at(i, j + 2)])) { j2 = j + 2; taken.add(`${i},${j + 1}`); }
        const q = [at(i, j), at(i2, j), at(i2, j2), at(i, j2)];
        const m = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
        if (!within(m[0], m[1]) || wet(q)) continue;
        // streets are the gaps: wider along one avenue each way
        const wide = i === Math.floor(ni * 0.38) || j === Math.floor(nj * 0.3);
        const ins = c * (wide ? 0.15 : 0.09);
        const blk = q.map(p => { const dx = Math.sign(m[0] - p[0]), dy = Math.sign(m[1] - p[1]); return [p[0] + dx * ins, p[1] + dy * ins]; });
        blocks.push({ i, j, m, blk, k: random(seed, i * 31 + j * 7) });
      }
      // one open square near the middle, one park
      const byD = (px, py) => blocks.slice().sort((a, b) => Math.hypot(a.m[0] - px, a.m[1] - py) - Math.hypot(b.m[0] - px, b.m[1] - py));
      const square = byD(x + w * 0.3, y + h * 0.35)[0], park = byD(x + w * 0.72, y + h * (tall ? 0.85 : 0.82))[0];
      const avoid = T.avoid || [];
      const free = b => b !== square && b !== park && !avoid.some(p => Math.hypot(p[0] - b.m[0], p[1] - b.m[1]) < c * 1.1);
      const icons = [];
      for (const [kind, sx, sy] of [['church', 0.55, 0.22], ['tower', 0.18, 0.62], ['dome', 0.85, 0.42]]) {
        const b = byD(x + w * sx, y + h * sy).find(free);
        if (b && !icons.some(o => o.b === b)) icons.push({ kind, b });
      }
      for (const b of blocks) {
        const { blk, k, m } = b;
        if (b === square) {
          ink.push([ellipse(m[0], m[1], c * 0.13, c * 0.1, { laps: 1.1, n: 14 }), { w: lw * 0.7, over: 0 }], [ellipse(m[0], m[1], c * 0.05, c * 0.04, { laps: 1, n: 8 }), { w: lw * 0.6, over: 0 }]);
          for (let t = 0; t < 4; t++) { const a = t * Math.PI / 2 + 0.5; ink.push([[[m[0] + Math.cos(a) * c * 0.2, m[1] + Math.sin(a) * c * 0.17], [m[0] + Math.cos(a) * c * 0.32, m[1] + Math.sin(a) * c * 0.27]], { w: lw * 0.5, over: 0 }]); }
          fills.push({ pts: blk, pig: mix(['ochre', 0.5], ['gamboge', 0.5]), d: 0.2, mottle: 0.5, amp: 0.3, reserveDry: 0.5 });
          continue;
        }
        if (b === park) {
          fills.push({ pts: blk, pig: mix(['sap', 0.8], ['olive', 0.2]), d: 0.75, mottle: 0.6, charge: [['olive', 0.6, 3, 2.5]], amp: 0.45 });
          for (let t = 0; t < 6; t++) { const tx = lerp(blk[0][0], blk[2][0], R(seed, b.i * 10 + t, 0.2, 0.8)), ty = lerp(blk[0][1], blk[2][1], R(seed, b.j * 10 + t + 5, 0.2, 0.8)); ink.push([ellipse(tx, ty, c * 0.08, c * 0.075, { laps: 1.1, n: 10 }), { w: lw * 0.55, over: 0 }]); }
          ink.push([closed(blk), { w: lw * 0.5, over: 0.2 }]);
          continue;
        }
        ink.push([closed(blk), { w: lw, over: 0.3 }]);
        const pig = k < 0.45 ? mix(['ochre', 0.7], ['sienna', 0.3]) : k < 0.8 ? mix(['sienna', 0.55], ['rose', 0.15], ['ochre', 0.3]) : mix(['rose', 0.4], ['ochre', 0.6]);
        fills.push({ pts: blk, pig, d: 0.32 + 0.22 * random(seed, b.i * 13 + b.j), mottle: 0.5, amp: 0.25, reserveDry: 0.3 });
        // a lane through some blocks, hatching on the densest
        if (k > 0.62 && k < 0.8) {
          const t = R(seed, b.i + b.j * 9, 0.35, 0.65), across = random(seed, b.i * 5 + b.j) < 0.5;
          const [p0, p1, p2, p3] = across ? blk : [blk[1], blk[2], blk[3], blk[0]];
          ink.push([[[lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t)], [lerp(p3[0], p2[0], t), lerp(p3[1], p2[1], t)]], { w: lw * 0.55, over: 0 }]);
        }
        if (k > 0.8 && !icons.some(o => o.b === b)) for (const l of hatch(blk, { angle: -0.8, gap: Math.max(0.5 * u, c * 0.1), seed: `${seed}h${b.i},${b.j}` })) ink.push([l, { w: lw * 0.45, over: 0.1 }]);
      }
      // the little buildings, standing up on their blocks as on an old town plan
      for (const { kind, b } of icons) {
        const [mx, my] = b.m, s2 = c * 0.62, base = my + s2 * 0.42;
        const wall = [[mx - s2 * 0.32, base], [mx - s2 * 0.32, base - s2 * 0.55], [mx + s2 * 0.32, base - s2 * 0.55], [mx + s2 * 0.32, base]];
        fills.push({ pts: b.blk, pig: mix(['ochre', 0.6], ['gamboge', 0.4]), d: 0.18, amp: 0.25, reserveDry: 0.5 });
        if (kind === 'church') {
          const roof = [[mx - s2 * 0.4, base - s2 * 0.55], [mx, base - s2 * 0.95], [mx + s2 * 0.4, base - s2 * 0.55]];
          const tw = [[mx + s2 * 0.12, base - s2 * 0.55], [mx + s2 * 0.12, base - s2 * 1.15], [mx + s2 * 0.3, base - s2 * 1.15], [mx + s2 * 0.3, base - s2 * 0.55]];
          const sp = [[mx + s2 * 0.1, base - s2 * 1.15], [mx + s2 * 0.21, base - s2 * 1.6], [mx + s2 * 0.32, base - s2 * 1.15]];
          ink.push([wall, { w: lw }], [roof, { w: lw }], [tw, { w: lw * 0.9 }], [sp, { w: lw * 0.9 }]);
          fills.push({ pts: [...wall], pig: mix(['ochre', 0.7], ['sienna', 0.3]), d: 0.6, amp: 0.1 }, { pts: roof, pig: 'sienna', d: 0.9, amp: 0.08 }, { pts: sp, pig: mix(['viridian', 0.6], ['cerulean', 0.4]), d: 0.9, amp: 0.05 });
        } else if (kind === 'tower') {
          const tw = [[mx - s2 * 0.16, base], [mx - s2 * 0.16, base - s2 * 1.2], [mx + s2 * 0.16, base - s2 * 1.2], [mx + s2 * 0.16, base]];
          const top = [[mx - s2 * 0.22, base - s2 * 1.2], [mx - s2 * 0.22, base - s2 * 1.32], [mx + s2 * 0.22, base - s2 * 1.32], [mx + s2 * 0.22, base - s2 * 1.2]];
          ink.push([tw, { w: lw }], [closed(top), { w: lw * 0.9 }], [ellipse(mx, base - s2 * 0.95, s2 * 0.08, s2 * 0.08, { laps: 1, n: 8 }), { w: lw * 0.6, over: 0 }]);
          fills.push({ pts: tw, pig: mix(['ochre', 0.5], ['sienna', 0.5]), d: 0.7, amp: 0.08 }, { pts: [[mx + s2 * 0.04, base], [mx + s2 * 0.04, base - s2 * 1.2], [mx + s2 * 0.16, base - s2 * 1.2], [mx + s2 * 0.16, base]], pig: SHADE, d: 0.6, amp: 0.04 });
        } else {
          const dm = Array.from({ length: 11 }, (_, t) => { const a = Math.PI * (1 - t / 10); return [mx + Math.cos(a) * s2 * 0.3, base - s2 * 0.55 - Math.sin(a) * s2 * 0.38]; });
          ink.push([wall, { w: lw }], [dm, { w: lw }], [[[mx, base - s2 * 0.93], [mx, base - s2 * 1.1]], { w: lw * 0.7 }]);
          fills.push({ pts: wall, pig: mix(['ochre', 0.7], ['rose', 0.3]), d: 0.55, amp: 0.1 }, { pts: [...dm, [mx + s2 * 0.3, base - s2 * 0.55]], pig: mix(['viridian', 0.5], ['cerulean', 0.5]), d: 0.85, amp: 0.06 });
        }
      }
      return { ink, fills, depth: 0 };
    },
  };
  return T;
}

// ---------------------------------------------------------------- roofs over the town (a strip)

/**
 * The roofs of a town as seen from a high window, in a strip box = [x, y, w, h]: a far row in
 * paler, bluer colour, a church tower (at share `tower` of the width, rising `rise` of h over
 * the strip) and a dome (`dome`) behind, and a near row of houses with terracotta and slate
 * roofs, chimneys with pots, a dormer here and there and a few dark windows. Walls fade toward
 * the strip's foot and their lines stop short of it. Returns three things for compose().
 */
export function roofline(box, { seed = 'roofs', tower = 0.68, dome = 0.24, rise = 0.55 } = {}) {
  const [x, y, w, h] = box, base = y + h;
  const TERRA = [mix(['sienna', 0.7], ['vermilion', 0.2], ['ochre', 0.1]), mix(['vermilion', 0.45], ['sienna', 0.45], ['crimson', 0.1]), mix(['sienna', 0.55], ['umber', 0.25], ['ochre', 0.2])];
  const SLATE = mix(['ultramarine', 0.45], ['payne', 0.35], ['violet', 0.2]);
  const WALLS = [mix(['ochre', 0.8], ['sienna', 0.2]), mix(['rose', 0.5], ['ochre', 0.5]), 'ochre', mix(['sap', 0.4], ['ochre', 0.6]), mix(['gamboge', 0.5], ['ochre', 0.5])];
  const row = (r, top, scale, d) => ({
    seed: `${seed}${r}`, pts: [],
    make(V, u) {
      const ink = [], fills = [], lw = 0.2 * u * (r ? 1 : 0.7), outline = [[x - w * 0.05, base + h]];
      let xx = x - w * 0.03, i = 0;
      while (xx < x + w * 1.01) {
        const k0 = r * 100 + i, q = (a, lo, hi) => R(seed, k0 + a, lo, hi);
        const rw = w * q(0, 0.07, 0.125) * scale, tall = random(seed, k0 + 5) < 0.2 ? 1.35 : 1;
        const ridge = top + h * (q(50, -0.04, 0.07) - (tall - 1) * 0.3), kind = random(seed, k0 + 70);
        const gable = kind < 0.32, slate = !gable && kind > 0.78;
        const eave = gable ? ridge + rw * q(31, 0.38, 0.5) : ridge + h * (slate ? 0.17 : q(32, 0.1, 0.15));
        const peak = [xx + rw * q(30, 0.4, 0.6), ridge];
        const hip = rw * (slate ? 0.08 : q(33, 0, 0.18));
        const roof = gable ? [[xx - rw * 0.03, eave], peak, [xx + rw * 1.03, eave]] : [[xx - rw * 0.03, eave], [xx + hip, ridge], [xx + rw - hip, ridge], [xx + rw * 1.03, eave]];
        outline.push(...roof);
        const run = base - h * q(60, 0.05, 0.3);
        ink.push([roof, { w: lw, over: 0.2 }]);
        ink.push([[[xx + rw * 0.02, eave + rw * 0.02], [xx + rw * 0.01, run]], { w: lw * 0.7, over: 0 }]);
        if (random(seed, k0 + 61) < 0.5) ink.push([[[xx + rw * 0.98, eave + rw * 0.02], [xx + rw * 0.99, run + h * 0.08]], { w: lw * 0.55, over: 0 }]);
        const pig = slate ? SLATE : TERRA[Math.floor(random(seed, k0 + 71) * 3)];
        // the roof: terracotta (or slate) laid wet, a darker drop near the ridge
        fills.push({ pts: roof, pig, d: d * (slate ? 0.8 : 1) * (0.8 + 0.35 * random(seed, k0 + 90)), mottle: 0.55, charge: [[slate ? 'payne' : 'umber', 0.45, 3, 2.5, [0, 0, 1, 0.5]]], amp: 0.22, from: 'top' });
        // tiles in a few quick strokes
        if (!slate) for (let k = 1; k < (r ? 3 : 2); k++) {
          const t = k / (r ? 3 : 2), yy = lerp(eave, ridge, t), lx = gable ? lerp(xx, peak[0], t) : lerp(xx, xx + hip, t), rx = gable ? lerp(xx + rw, peak[0], t) : lerp(xx + rw, xx + rw - hip, t);
          const a = lerp(lx, rx, q(80 + k, 0.05, 0.3)), b = lerp(lx, rx, q(84 + k, 0.55, 0.9));
          ink.push([[[a, yy], [b, yy + rw * 0.01]], { w: lw * 0.4, over: 0 }]);
        }
        if (r) {
          // the wall: a pale wash that thins toward the foot, its eave throwing a shadow
          fills.push({ pts: [[xx, eave], [xx + rw, eave], [xx + rw, base], [xx, base]], pig: WALLS[Math.floor(random(seed, k0 + 72) * WALLS.length)], d: q(73, 0.28, 0.45), mottle: 0.5, grade: [1, 0.1], amp: 0.25, reserveDry: 0.3 });
          fills.push({ pts: [[xx, eave], [xx + rw, eave], [xx + rw, eave + h * 0.05], [xx + rw * 0.5, eave + h * 0.065], [xx, eave + h * 0.04]], pig: SHADE, d: 0.6, mottle: 0.3, amp: 0.15 });
          // a few dark windows, some of them drawn round with the pen
          const cols = rw > w * 0.09 ? 3 : 2, ww = rw * 0.11, wh = h * 0.085;
          for (let f = 0; f < 2; f++) for (let c = 0; c < cols; c++) {
            if (random(seed, k0 + 200 + f * 7 + c) < 0.25) continue;
            const wx = xx + rw * (c + 0.5) / cols - ww / 2 + rw * 0.02, wy = eave + h * (0.12 + f * 0.2);
            if (wy + wh > run) continue;
            const pane = [[wx, wy], [wx + ww, wy], [wx + ww, wy + wh], [wx, wy + wh]];
            fills.push({ pts: pane, pig: mix(['payne', 0.6], ['indigo', 0.4]), d: 1.1 - f * 0.25, mottle: 0.3, amp: 0.06, reserveDry: 0 });
            if (random(seed, k0 + 300 + f * 7 + c) < 0.45) ink.push([[[wx - ww * 0.1, wy + wh], [wx - ww * 0.1, wy], [wx + ww * 1.1, wy], [wx + ww * 1.1, wy + wh]], { w: lw * 0.5, over: 0.1 }]);
            else ink.push([[[wx - ww * 0.2, wy + wh * 1.05], [wx + ww * 1.2, wy + wh * 1.05]], { w: lw * 0.6, over: 0 }]);
          }
        }
        // a chimney with its pots
        if (random(seed, k0 + 11) < (r ? 0.45 : 0.3)) {
          const t = gable ? q(13, 0.3, 0.6) : q(13, 0.15, 0.5), side = gable ? (random(seed, k0 + 14) < 0.5 ? 0 : 1) : 0;
          const cx = gable ? lerp(side ? xx + rw : xx, peak[0], t) - rw * 0.04 : xx + rw * q(12, 0.2, 0.75), cy = gable ? lerp(eave, ridge, t) : lerp(eave, ridge, 0.4);
          const ch = rw * q(15, 0.14, 0.26) + (cy - ridge), cw = rw * 0.09, top = cy - ch;
          const chim = [[cx, cy], [cx, top], [cx + cw, top], [cx + cw, cy]];
          ink.push([chim, { w: lw * 0.75, over: 0.05 }], [[[cx - cw * 0.18, top], [cx + cw * 1.18, top]], { w: lw * 0.9, over: 0 }]);
          for (const pk of [0.25, 0.7]) ink.push([[[cx + cw * pk, top], [cx + cw * pk, top - cw * 0.45]], { w: lw * 1.3, over: 0 }]);
          fills.push({ pts: chim, pig: mix(['sienna', 0.6], ['umber', 0.4]), d: 1, amp: 0.05, reserveDry: 0 });
          fills.push({ pts: [[cx + cw * 0.55, cy], [cx + cw * 0.55, top], [cx + cw, top], [cx + cw, cy]], pig: SHADE, d: 0.7, amp: 0.03 });
          outline.push([cx, cy], [cx, top - cw * 0.45], [cx + cw, top - cw * 0.45], [cx + cw, cy]);
        }
        // a dormer on a long roof, an aerial now and then
        if (r && !gable && random(seed, k0 + 21) < 0.5) {
          const dx = xx + rw * q(22, 0.35, 0.65), dy = lerp(eave, ridge, 0.3), dw = rw * 0.12, dh = (eave - ridge) * 0.55;
          const dor = [[dx - dw, dy + dh * 0.3], [dx - dw, dy - dh * 0.4], [dx, dy - dh * 0.85], [dx + dw, dy - dh * 0.4], [dx + dw, dy + dh * 0.3]];
          ink.push([dor, { w: lw * 0.6, over: 0 }]);
          fills.push({ pts: [[dx - dw * 0.6, dy + dh * 0.25], [dx - dw * 0.6, dy - dh * 0.3], [dx + dw * 0.6, dy - dh * 0.3], [dx + dw * 0.6, dy + dh * 0.25]], pig: 'payne', d: 1.2, amp: 0.04, reserveDry: 0 });
        }
        if (random(seed, k0 + 41) < (r ? 0.1 : 0.06)) {
          const ax = gable ? peak[0] : xx + rw * q(42, 0.3, 0.7), ay = ridge, ah = h * 0.16;
          ink.push([[[ax, ay], [ax, ay - ah]], { w: lw * 0.45, over: 0 }], [[[ax - rw * 0.12, ay - ah * 0.75], [ax + rw * 0.12, ay - ah * 0.75]], { w: lw * 0.4, over: 0 }], [[[ax - rw * 0.07, ay - ah * 0.95], [ax + rw * 0.07, ay - ah * 0.95]], { w: lw * 0.4, over: 0 }]);
        }
        xx += rw * (0.86 + 0.1 * random(seed, k0 + 40)); i++;
      }
      outline.push([x + w * 1.05, base + h]);
      return { ink, fills, sil: outline, depth: 10 - r * 5 };
    },
  });
  const landmarks = {
    seed: `${seed}t`, pts: [],
    make(V, u) {
      const ink = [], fills = [], lw = 0.2 * u;
      // the church tower: a plain shaft, a belfry with two openings, a clock, a green spire
      const tw = w * 0.042, tx = x + w * tower - tw / 2, tt = y - h * rise, sh = tw * 2.4, bel = tt + tw * 0.25;
      const body = [[tx, base], [tx, tt], [tx + tw, tt], [tx + tw, base]];
      const spire = [[tx - tw * 0.12, tt], [tx + tw / 2, tt - sh], [tx + tw * 1.12, tt]];
      ink.push([body, { w: lw }], [spire, { w: lw }], [[[tx - tw * 0.14, tt + tw * 0.08], [tx + tw * 1.14, tt + tw * 0.08]], { w: lw * 0.8, over: 0 }]);
      ink.push([[[tx + tw / 2, tt - sh], [tx + tw / 2, tt - sh - tw * 0.5]], { w: lw * 0.7 }], [ellipse(tx + tw / 2, tt - sh - tw * 0.55, tw * 0.07, tw * 0.07, { laps: 1, n: 8 }), { w: lw * 0.8, over: 0 }]);
      for (const k of [0.27, 0.73]) {
        const ox = tx + tw * k, op = [[ox - tw * 0.1, bel + tw * 0.75], [ox - tw * 0.1, bel + tw * 0.25], [ox, bel + tw * 0.12], [ox + tw * 0.1, bel + tw * 0.25], [ox + tw * 0.1, bel + tw * 0.75]];
        ink.push([op, { w: lw * 0.6, over: 0 }]);
        fills.push({ pts: op, pig: 'payne', d: 1.3, amp: 0.03, reserveDry: 0 });
      }
      const clock = bel + tw * 1.35;
      ink.push([ellipse(tx + tw / 2, clock, tw * 0.24, tw * 0.24, { laps: 1.1, n: 14 }), { w: lw * 0.6, over: 0 }], [[[tx + tw / 2, clock], [tx + tw * 0.62, clock - tw * 0.12]], { w: lw * 0.5, over: 0 }]);
      for (const k of [0.45, 0.8]) ink.push([[[tx + tw * 0.4, clock + (base - clock) * k * 0.5], [tx + tw * 0.4, clock + (base - clock) * k * 0.5 + tw * 0.45]], { w: lw * 0.6, over: 0 }]);
      fills.push({ pts: body, pig: mix(['ochre', 0.6], ['sienna', 0.4]), d: 0.65, mottle: 0.5, grade: [1, 0.35], from: 'top' });
      fills.push({ pts: [[tx + tw * 0.62, base], [tx + tw * 0.62, tt], [tx + tw, tt], [tx + tw, base]], pig: SHADE, d: 0.65, grade: [1, 0.4], from: 'top' });
      fills.push({ pts: spire, pig: mix(['viridian', 0.55], ['cerulean', 0.35], ['ultramarine', 0.1]), d: 0.9, mottle: 0.5, charge: [['ultramarine', 0.5, 2, 2, [0.5, 0.3, 1, 1]]], from: 'top' });
      // a dome on a drum, green with age
      const dx = x + w * dome, dr = w * 0.048, dy = y + h * 0.06, drum = h * 0.12;
      const dm = Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16); return [dx + Math.cos(a) * dr, dy - drum - Math.sin(a) * dr * 1.1]; });
      const drumP = [[dx - dr * 0.92, base], [dx - dr * 0.92, dy - drum], [dx + dr * 0.92, dy - drum], [dx + dr * 0.92, base]];
      ink.push([dm, { w: lw * 0.85 }], [drumP, { w: lw * 0.7, over: 0.05 }], [[[dx - dr * 1.08, dy - drum], [dx + dr * 1.08, dy - drum]], { w: lw * 0.8, over: 0 }]);
      ink.push([[[dx, dy - drum - dr * 1.1], [dx, dy - drum - dr * 1.55]], { w: lw * 0.6 }], [ellipse(dx, dy - drum - dr * 1.6, dr * 0.08, dr * 0.08, { laps: 1, n: 8 }), { w: lw * 0.7, over: 0 }]);
      for (const k of [-0.55, 0, 0.55]) ink.push([[[dx + dr * k, dy - drum * 0.75], [dx + dr * k, dy - drum * 0.35]], { w: lw * 0.9, over: 0 }]);
      for (const k of [-0.5, 0.5]) ink.push([[[dx + dr * k * 0.9, dy - drum - dr * 0.1], [dx + dr * k * 0.55, dy - drum - dr * 0.95]], { w: lw * 0.4, over: 0 }]);
      fills.push({ pts: [...dm, [dx + dr, dy - drum], [dx - dr, dy - drum]], pig: mix(['viridian', 0.45], ['cerulean', 0.4], ['ultramarine', 0.15]), d: 0.75, mottle: 0.5, charge: [['ultramarine', 0.6, 2, 2, [0.5, 0.4, 1, 1]]], reserve: g => { g.beginPath(); g.ellipse(dx - dr * 0.45, dy - drum - dr * 0.7, dr * 0.2, dr * 0.36, -0.5, 0, TAU); g.fill(); }, reserveDry: 0.2 });
      fills.push({ pts: drumP, pig: mix(['ochre', 0.7], ['rose', 0.3]), d: 0.4, grade: [1, 0.3], from: 'top' });
      fills.push({ pts: [[dx + dr * 0.3, base], [dx + dr * 0.3, dy - drum], [dx + dr * 0.92, dy - drum], [dx + dr * 0.92, base]], pig: SHADE, d: 0.55, grade: [1, 0.3] });
      return { ink, fills, sil: [body, spire, [...dm, [dx + dr * 0.92, base], [dx - dr * 0.92, base]]], depth: 7 };
    },
  };
  return [row(1, y + h * 0.4, 1, 0.95), landmarks, row(0, y + h * 0.18, 0.75, 0.5)];
}

// ---------------------------------------------------------------- a harbour (place)

/**
 * Tall narrow houses along a quay, their gables to the water: from x0 to x1 metres, fronts at
 * z, each 4.5–7.5 m wide, 10–17 m to the eaves, steep gables, walls in harbour colours.
 * Returns {things, fronts} where fronts lists [x0, x1, h, wall] for the reflections.
 */
export function quayHouses({ x: [x0, x1], z, seed = 'quay', detail = 1 } = {}) {
  const things = [], fronts = [];
  const walls = [mix(['ochre', 0.8], ['sienna', 0.2]), mix(['crimson', 0.55], ['sienna', 0.45]), mix(['ultramarine', 0.3], ['payne', 0.3], ['cerulean', 0.4]), mix(['gamboge', 0.6], ['ochre', 0.4]), mix(['sienna', 0.7], ['umber', 0.3]), mix(['sap', 0.5], ['ochre', 0.5]), mix(['rose', 0.5], ['ochre', 0.5])];
  let x = x0, i = 0;
  while (x < x1) {
    const w = R(seed, i, 4.5, 7.5), h = R(seed, i + 40, 9.5, 14.5), wall = walls[Math.floor(random(seed, i + 80) * walls.length)];
    const roof = random(seed, i + 90) < 0.75 ? 'ridge' : 'flat';
    things.push(building({ x: [x, x + w], z: [z, z + 11], h, roof, pitch: R(seed, i + 60, 1.1, 1.6), wall, roofPig: random(seed, i + 70) < 0.6 ? 'sienna' : mix(['payne', 0.6], ['ultramarine', 0.4]), shutters: null, shop: random(seed, i + 30) < 0.3 ? ['vermilion', 'viridian', 'ultramarine'][i % 3] : false, balconies: 0, chimneys: 1, detail: detail * (1 - Math.min(0.6, (x - x0) / Math.max(1, x1 - x0) * 0.5)), seed: `${seed}${i}` }));
    fronts.push([x, x + w, h + (roof === 'ridge' ? w / 2 * 1.3 : 0.9), wall, z]);
    x += w + (random(seed, i + 20) < 0.15 ? 1.2 : 0); i++;
  }
  return { things, fronts };
}

/**
 * The harbour water from the near bank (z0) to the quay wall (z1), the wall (q metres high) in
 * stone along it, and the houses' reflections (fronts from quayHouses) broken into bands by the
 * ripples; a few ripple lines in pen. Lies under everything (depth far).
 */
export function harbour({ x: [x0, x1], z: [z0, z1], q = 1.3, fronts = [], page = [1920, 1080], seed = 'water' } = {}) {
  return {
    seed, pts: [], knock: false, lift: false,
    make(V, u) {
      const ink = [], fills = [];
      const yw = -q, P2 = p => V.p(p), [PW, PH] = page;
      // a line along the quay at height y, only where it is on the page (and in front of us)
      const along = y => {
        const out = [];
        for (let i = 0; i <= 80; i++) {
          const xx = lerp(x0, x1, i / 80);
          if (V.depth([xx, y, z1]) < 2) continue;
          const p = P2([xx, y, z1]);
          if (p[0] > -0.15 * PW && p[0] < 1.15 * PW) out.push(p);
        }
        return out;
      };
      const top = along(0), foot = along(yw);
      if (top.length < 2 || foot.length < 2) return { ink, fills, depth: 1e6 };
      // the quay wall: a strip of stone between the water and the street on top
      fills.push({ pts: [...top, ...foot.slice().reverse()], pig: mix(['umber', 0.5], ['ochre', 0.3], ['ultramarine', 0.2]), d: 0.75, mottle: 0.55, charge: [['sap', 0.4, 4, 2]], amp: 0.3, reserveDry: 0.1 });
      ink.push([[top[0], top[top.length - 1]], { w: 0.22 * u, over: 0.2 }], [[foot[0], foot[foot.length - 1]], { w: 0.18 * u, over: 0.2 }]);
      for (let k = 0; k < 30; k++) {
        const xx = lerp(x0, x1, random(seed, k)), yy = yw * R(seed, k + 50, 0.25, 0.75);
        if (V.depth([xx, yy, z1]) < 2) continue;
        const a = P2([xx, yy, z1]), b = P2([xx + R(seed, k + 90, 0.6, 1.4), yy, z1]);
        if (a[0] > 0 && a[0] < PW) ink.push([[a, b], { w: 0.1 * u, over: 0 }]);
      }
      // the water: a wash darkening toward us, streaks of paper left where it catches the sky
      const L0 = foot[0], L1 = foot[foot.length - 1], bottom = PH * 1.04;
      const water = [...foot, [L1[0], bottom], [L0[0], bottom]];
      const yq = Math.min(L0[1], L1[1]);
      fills.push({ pts: water, pig: mix(['cerulean', 0.55], ['ultramarine', 0.35], ['sap', 0.1]), d: 0.7, mottle: 0.5, grade: [0.6, 1.35], from: 'top', amp: 0.6, charge: [['ultramarine', 0.6, 6, 3]],
        reserve: g => { for (let k = 0; k < 14; k++) { const yy = yq + (k + 0.5) * (bottom - yq) / 14, xx = lerp(Math.min(L0[0], L1[0]), Math.max(L0[0], L1[0]), random(seed, k + 200)); g.beginPath(); g.ellipse(xx, yy, u * R(seed, k + 220, 3, 9), 0.18 * u * (1 + k * 0.08), 0, 0, Math.PI * 2); g.fill(); } }, reserveDry: 0.2, rim: 0.6 });
      // the reflections: each front mirrored in the water, fading downward, its edges wavering,
      // cut across by streaks of paper where the ripples catch the sky
      fronts.forEach(([a, b, h, wall, zf = z1], i) => {
        const yt = 2 * yw - 0.1, yb = 2 * yw - h * 0.85;
        const quad = [P2([a + 0.15, yt, zf]), P2([b - 0.15, yt, zf]), P2([b - 0.4, yb, zf]), P2([a + 0.4, yb, zf])];
        if (quad.some(p => p[1] > PH * 1.3 || p[0] < -0.2 * PW || p[0] > 1.2 * PW)) { if (quad.every(p => p[0] < -0.1 * PW || p[0] > 1.1 * PW)) return; }
        const top = quad[0][1], bot = Math.min(quad[3][1], PH * 1.1), x0q = Math.min(quad[0][0], quad[3][0]) - u, x1q = Math.max(quad[1][0], quad[2][0]) + u;
        fills.push({ pts: quad, pig: wall, d: 0.85, mottle: 0.5, grade: [1, 0.2], from: 'top', soft: 0.25, amp: 0.8, rim: 0.3,
          reserve: g => { for (let k = 0; k < 9; k++) { const yy = top + (bot - top) * (0.12 + 0.1 * k + 0.03 * random(seed, i * 30 + k)), xx = lerp(x0q, x1q, random(seed, i * 30 + k + 9)); g.beginPath(); g.ellipse(xx, yy, (x1q - x0q) * R(seed, i * 30 + k + 18, 0.25, 0.6), 0.16 * u * (1 + k * 0.15), 0, 0, Math.PI * 2); g.fill(); } }, reserveDry: 0.1 });
      });
      // ripples in pen, short and flat, more of them near the quay
      for (let k = 0; k < 85; k++) {
        const xx = lerp(x0 * 0.4, x1 * 0.6, random(seed, k + 300)), zz = lerp(z1 - 1, z0 + 6, random(seed, k + 320) ** 1.6), l = R(seed, k + 340, 0.8, 2.2);
        if (V.depth([xx, yw, zz]) < 2) continue;
        const a = P2([xx, yw, zz]), b = P2([xx + l, yw, zz]);
        if (a[0] > 0 && a[0] < PW && a[1] < PH) ink.push([[a, [(a[0] + b[0]) / 2, a[1] + 0.25 * u], b], { w: 0.12 * u, over: 0 }]);
      }
      return { ink, fills, depth: 1e6 };
    },
  };
}

/** A small boat on the water at (x, z) along x, `len` metres: a hull, a cabin or a mast, its reflection. */
export function boat({ x, z, len = 6, pig = 'vermilion', mast = true, q = 1.3, seed = `bt${x},${z}` } = {}) {
  const yw = -q;
  return {
    seed, pts: [[x, yw, z], [x + len, yw + (mast ? 7 : 1.6), z]],
    make(V, u) {
      const ink = [], fills = [], P2 = p => V.p(p), lw = 0.22 * u;
      const hh = 0.8, sheer = t => yw + hh * (1 + 0.35 * (2 * t - 1) ** 2);
      const deck = Array.from({ length: 9 }, (_, i) => P2([x + len * i / 8, sheer(i / 8), z]));
      const keel = [P2([x + len * 0.92, yw - 0.05, z]), P2([x + len * 0.1, yw - 0.05, z])];
      const hull = [...deck, ...keel];
      ink.push([deck, { w: lw }], [[deck[8], keel[0], keel[1], deck[0]], { w: lw * 0.9, over: 0.1 }]);
      fills.push({ pts: hull, pig, d: 1, mottle: 0.4, charge: [['crimson', 0.4, 2, 1.5]], amp: 0.12 });
      const band = [P2([x + len * 0.04, yw + hh * 0.9, z]), P2([x + len * 0.98, yw + hh * 1.05, z]), P2([x + len * 0.96, yw + hh * 0.75, z]), P2([x + len * 0.08, yw + hh * 0.62, z])];
      fills.push({ pts: band, pig: 'ochre', d: 0.25, amp: 0.05 });
      // Hull fittings share the projection with the quay, even off axis.
      const rail = (t, rise) => P2([x + t * len, sheer(t) + rise, z]);
      ink.push([deck.map((_, i) => rail(i / 8, -0.22)), { w: lw * 0.58, over: 0 }]);
      for (const t of [0.18, 0.74, 0.86]) {
        const fender = [rail(t - 0.019, 0.08), rail(t + 0.02, 0.08), rail(t + 0.03, -0.47), rail(t - 0.012, -0.49)];
        fills.push({ pts: fender, pig: 'indigo', d: 1.5, amp: 0.03 });
        ink.push([fender, { w: lw * 0.5, over: 0 }]);
      }
      if (mast) {
        const m0 = P2([x + len * 0.45, sheer(0.45), z]), m1 = P2([x + len * 0.45, yw + 7, z]);
        const pennant = [m1, P2([x + len * 0.26, yw + 6.72, z]), P2([x + len * 0.45, yw + 6.43, z])];
        fills.push({ pts: pennant, pig: 'vermilion', d: 2, amp: 0.035 });
        ink.push([pennant, { w: lw * 0.44, over: 0 }]);
        const canvas = [rail(0.465, 0.47), rail(0.465, 5.18), rail(0.78, 1.68), rail(0.82, 0.66)];
        fills.push({ pts: canvas, pig: 'ochre', d: 0.46, charge: [['sienna', 0.58, 2, 1.5]], amp: 0.18 });
        ink.push([[...canvas, canvas[0]], { w: lw * 0.76, over: 0.11 }],
          [[rail(0.465, 1.52), rail(0.765, 1.67)], { w: lw * 0.44, over: 0 }]);
        ink.push([[m0, m1], { w: lw * 0.8 }], [[m1, P2([x + len * 0.95, sheer(0.95), z])], { w: lw * 0.4, over: 0 }], [[m1, P2([x + len * 0.05, sheer(0.05), z])], { w: lw * 0.4, over: 0 }]);
      } else {
        const cab = [P2([x + len * 0.35, sheer(0.35), z]), P2([x + len * 0.35, yw + 2.1, z]), P2([x + len * 0.7, yw + 2.1, z]), P2([x + len * 0.7, sheer(0.7), z])];
        ink.push([cab, { w: lw * 0.8 }]);
        for (const t of [0.397, 0.545]) {
          const pane = [rail(t, 0.5), rail(t, 1.06), rail(t + 0.11, 1.06), rail(t + 0.11, 0.5)];
          fills.push({ pts: pane, pig: 'indigo', d: 1.2, amp: 0.05 });
        }
        fills.push({ pts: cab, pig: 'ochre', d: 0.35, amp: 0.05 });
      }
      // its reflection: the hull's colour under it, broken
      for (let k = 0; k < 3; k++) {
        const ya = yw - 0.1 - k * 0.32, yb = ya - 0.22, s = (random(seed, k) - 0.5) * 0.4;
        fills.push({ pts: [P2([x + len * 0.12 + s, ya, z]), P2([x + len * 0.9 + s, ya, z]), P2([x + len * (0.82 - k * 0.08) + s, yb, z]), P2([x + len * (0.2 + k * 0.08) + s, yb, z])], pig, d: 0.5 - k * 0.12, amp: 0.08, rim: 0.3 });
      }
      return { ink, fills, sil: hull, depth: V.depth([x + len / 2, yw, z]) };
    },
  };
}

// ---------------------------------------------------------------- on the spot (signature)

/**
 * A clock tower standing on the ground from x0..x1, z0..z1 (metres), h to the eaves, a steep
 * pyramid roof `roofH` high with a finial: a clock on each face that shows, two arched openings
 * of the belfry over it, a shadow side, a green roof.
 */
export function clockTower({ x: [x0, x1], z: [z0, z1], h = 26, roofH = 8, wall = mix(['ochre', 0.7], ['sienna', 0.3]), roofPig = mix(['viridian', 0.55], ['cerulean', 0.35], ['ultramarine', 0.1]), seed = 'tower' } = {}) {
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], apex = [(x0 + x1) / 2, h + roofH, (z0 + z1) / 2];
  return {
    seed, pts: [...corners.map(([x, z]) => [x, 0, z]), ...corners.map(([x, z]) => [x, h, z]), apex],
    make(V, u) {
      const ink = [], lead = [], fills = [], P2 = q => V.p(q);
      const lw = 0.26 * u;
      const faces = [];
      if (z0 > 0) faces.push(wallOf([x0, z0], [x1, z0]));
      if (x0 > 0) faces.push(wallOf([x0, z1], [x0, z0]));
      if (x1 < 0) faces.push(wallOf([x1, z0], [x1, z1]));
      for (const f of faces) {
        const q = (s, y) => P2(f.at(s, y));
        const sun = f.n[0] * SUN[0] + f.n[2] * SUN[2], dark = clamp((0.6 - sun) * 1.15, 0, 1.15);
        const poly = [q(0, 0), q(f.len, 0), q(f.len, h), q(0, h)];
        lead.push([[q(-2, h), q(f.len + 2, h)], { w: 0.1 * u, over: 0 }], [[q(f.len / 2, -1), q(f.len / 2, h + roofH + 2)], { w: 0.09 * u, over: 0 }]);
        fills.push({ pts: poly, pig: wall, d: 0.6, mottle: 0.5, grade: [0.8, 1.05], charge: [['sienna', 0.3, 3, 3]], from: 'top' });
        if (dark > 0.08) fills.push({ pts: poly, pig: SHADE, d: 0.85 * dark, mottle: 0.5, from: 'top' });
        ink.push([[q(0, h + 0.2), q(0, 0)], { w: lw }], [[q(f.len, h + 0.2), q(f.len, 0)], { w: lw }], [[q(-0.3, h), q(f.len + 0.3, h)], { w: lw }], [[q(-0.25, h - 0.7), q(f.len + 0.25, h - 0.7)], { w: lw * 0.6 }]);
        // string courses, the clock, the belfry's two arched openings
        for (const y of [h * 0.35, h * 0.62]) ink.push([[q(0, y), q(f.len, y)], { w: lw * 0.5, over: 0.2 }]);
        const cy = h * 0.72, cr = Math.min(f.len * 0.3, 1.6);
        const clock = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU * 1.06 - 1.6; return q(f.len / 2 + Math.cos(a) * cr, cy + Math.sin(a) * cr); });
        ink.push([clock, { w: lw * 0.8, over: 0 }], [[q(f.len / 2, cy), q(f.len / 2 + cr * 0.15, cy + cr * 0.7)], { w: lw * 0.7, over: 0 }], [[q(f.len / 2, cy), q(f.len / 2 + cr * 0.5, cy - cr * 0.2)], { w: lw * 0.7, over: 0 }]);
        fills.push({ pts: clock, pig: mix(['gamboge', 0.6], ['ochre', 0.4]), d: 0.35, amp: 0.05, reserveDry: 0 });
        for (const k of [0.3, 0.7]) {
          const ox = f.len * k, ow = f.len * 0.12, y0 = h * 0.82, y1 = h - 1.2;
          const arch = [q(ox - ow, y0), q(ox - ow, y1 - ow), q(ox - ow * 0.7, y1 - ow * 0.3), q(ox, y1), q(ox + ow * 0.7, y1 - ow * 0.3), q(ox + ow, y1 - ow), q(ox + ow, y0)];
          ink.push([arch, { w: lw * 0.7, over: 0 }]);
          fills.push({ pts: arch, pig: 'payne', d: 1.4, amp: 0.04, reserveDry: 0 });
        }
        // a tall window low down, a door at the foot of the front
        const wx = f.len / 2, ww = f.len * 0.1;
        const win = [q(wx - ww, h * 0.42), q(wx - ww, h * 0.55), q(wx + ww, h * 0.55), q(wx + ww, h * 0.42)];
        ink.push([win, { w: lw * 0.6, over: 0 }]); fills.push({ pts: win, pig: 'payne', d: 1.1, amp: 0.04 });
        // the roof face over this wall
        const rf = [q(-0.3, h), q(f.len + 0.3, h), P2(apex)];
        ink.push([rf, { w: lw }]);
        fills.push({ pts: rf, pig: roofPig, d: 0.95 * (1 + dark * 0.4), mottle: 0.5, charge: [['ultramarine', 0.6, 2, 2.5, [0.4, 0.3, 1, 1]]], from: 'top' });
      }
      const top = P2(apex), fin = P2([apex[0], apex[1] + 2.2, apex[2]]);
      ink.push([[top, fin], { w: lw * 0.8 }], [[P2([apex[0] - 0.4, apex[1] + 1.3, apex[2]]), P2([apex[0] + 0.4, apex[1] + 1.3, apex[2]])], { w: lw * 0.6, over: 0 }]);
      const sil = hull([...corners.map(([x, z]) => P2([x, 0, z])), ...corners.map(([x, z]) => P2([x, h, z])), top]);
      return { ink, lead, fills, sil, depth: V.depth([(x0 + x1) / 2, 0, z0]) };
    },
  };
}

/** A fountain on the square at (x, z): a round stone basin r metres across, a column, a bowl. */
export function fountain({ x, z, r = 2.4, seed = `fn${x},${z}` } = {}) {
  const ring = (y, rr, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]; });
  return {
    seed, pts: [[x - r, 0, z - r], [x + r, 2.6, z + r]],
    make(V, u) {
      const P2 = q => V.p(q), lw = 0.22 * u;
      const rim = ring(0.7, r).map(P2), foot = ring(0, r).map(P2), water = ring(0.62, r * 0.92).map(P2);
      const front = foot.filter((_, i) => i <= 14), rimFront = rim.filter((_, i) => i <= 14);
      const col = [P2([x - 0.18, 0.7, z]), P2([x - 0.18, 2.1, z]), P2([x + 0.18, 2.1, z]), P2([x + 0.18, 0.7, z])];
      const bowl = ring(2.1, 0.75, 16).map(P2);
      const ink = [[rim, { w: lw, over: 0 }], [front, { w: lw * 0.8, over: 0 }], [[rimFront[0], front[0]], { w: lw * 0.8 }], [[rimFront[14], front[14]], { w: lw * 0.8 }], [col, { w: lw * 0.8 }], [bowl, { w: lw * 0.8, over: 0 }]];
      // a few arcs of falling water
      for (const a of [0.4, 1.6, 2.8]) ink.push([[P2([x + Math.cos(a) * 0.7, 2.1, z + Math.sin(a) * 0.7]), P2([x + Math.cos(a) * 1.3, 1.5, z + Math.sin(a) * 1.3]), P2([x + Math.cos(a) * 1.6, 0.75, z + Math.sin(a) * 1.6])], { w: lw * 0.45, over: 0 }]);
      const fills = [
        { pts: [...rimFront, ...front.slice().reverse()], pig: mix(['ochre', 0.5], ['umber', 0.2], ['ultramarine', 0.3]), d: 0.6, mottle: 0.5 },
        { pts: water, pig: mix(['cerulean', 0.7], ['ultramarine', 0.3]), d: 0.7, mottle: 0.5, reserveDry: 0.2 },
        { pts: col, pig: mix(['ochre', 0.6], ['umber', 0.4]), d: 0.6 },
      ];
      return { ink, fills, sil: hull([...rim, ...foot, ...col, ...bowl]), depth: V.depth([x, 0, z]) };
    },
  };
}

/**
 * The sketcher's construction in pencil: the eye level across the page with a mark at each end,
 * the two vanishing points as small crosses (vps: [[dx, dz], ...] directions), and rays from the
 * given world corners toward them. Drawn first, under everything; stays visible under the washes.
 */
export function guides({ corners = [], vps = [[1, 0], [0, 1]], span = [-0.05, 1.05], width = 1920, seed = 'guides' } = {}) {
  return {
    seed, pts: [], knock: false, lift: false,
    make(V, u) {
      const lead = [], hz = V.horizon;
      lead.push([[[width * span[0], hz], [width * span[1], hz]], { w: 0.17 * u, over: 0, d: 1.4 }]);
      for (const [dx, dz] of vps) {
        const p = V.vp(dx, dz);
        if (!Number.isFinite(p[0]) || Math.abs(p[0]) > width * 3) continue;
        lead.push([[[p[0] - 1.4 * u, hz - 1.4 * u], [p[0] + 1.4 * u, hz + 1.4 * u]], { w: 0.17 * u, over: 0, d: 1.5 }], [[[p[0] - 1.4 * u, hz + 1.4 * u], [p[0] + 1.4 * u, hz - 1.4 * u]], { w: 0.17 * u, over: 0, d: 1.5 }]);
        for (const c of corners) {
          const q = V.p(c);
          lead.push([[q, [lerp(q[0], p[0], 0.97), lerp(q[1], p[1], 0.97)]], { w: 0.11 * u, over: 0, d: 1 }]);
        }
      }
      return { lead, ink: [], fills: [], depth: 3e6 };
    },
  };
}
