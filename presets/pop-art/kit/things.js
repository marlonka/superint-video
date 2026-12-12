/**
 * pop-art things: the everyday objects pop art blew up, drawn the way a comic draws them: flat
 * colour, a heavy black line, a white shine and a patch of dots for shade. Every object fills a
 * box of radius r round (x, y) and takes its colours from a palette {ground, a, b, c} (SETS in
 * pop.js), so one picture can be printed again in shifted colours.
 *
 *   THINGS: bulb, rocket, phone, heart, star, bolt, eye, hand, cup, car, house, globe, lips,
 *           icecream
 *
 * Every function is a pure function of its arguments; `t` (seconds) moves the little things that
 * move: a flame, steam, a twinkle.
 */
import { POP, SETS, TAU, clamp, lerp, hash, poly, curve, circle, ellipse, rectPath, roundRect, starPts, stepped } from './pop.js';

export const THINGS = ['bulb', 'rocket', 'phone', 'heart', 'star', 'bolt', 'eye', 'hand', 'cup', 'car', 'house', 'globe', 'lips', 'icecream'];
/** Each thing in its own colours, for when it is printed once: primaries only. */
const nat = (a, b = POP.blue, c = POP.white) => ({ ground: POP.yellow, a, b, c });
export const NATURAL = {
  bulb: nat(POP.yellow), rocket: nat(POP.red, POP.sky), phone: nat(POP.red, POP.red), heart: nat(POP.red, POP.pink),
  star: nat(POP.yellow), bolt: nat(POP.yellow), eye: nat(POP.red, POP.blue), hand: nat(POP.red, POP.blue),
  cup: nat(POP.red, POP.blue), car: nat(POP.red, POP.blue, POP.sky), house: nat(POP.red, POP.blue), globe: nat(POP.yellow, POP.blue),
  lips: nat(POP.red), icecream: nat(POP.pink, POP.yellow, POP.white),
};

const memo = new Map();
/** Builds once per key (geometry that does not change between frames). */
export const cached = (key, build) => {
  if (!memo.has(key)) memo.set(key, build());
  return memo.get(key);
};

/**
 * Draws a thing. `pal` its palette, `t` time for what moves, `w` the line (default from r).
 * Returns the outline of its main body (for clipping or hit boxes).
 */
export function thing(S, name, x, y, r, { pal = null, t = 0, w = null } = {}) {
  const lw = w ?? Math.max(5, r * 0.075);
  const U = (px, py) => [x + px * r, y + py * r];
  const P = pts => poly(pts.map(([a, b]) => U(a, b)));
  const C = pts => curve(pts.map(([a, b]) => U(a, b)));
  const shade = (path, { dx = 0.5, dy = 0.5, rr = 0.85, color = POP.ink, dot = 0.2 } = {}) =>
    S.clip(path, () => S.dots(circle(x + dx * r, y + dy * r, rr * r), { color, step: Math.max(8, r * 0.075), r: dot }));
  const shine = (pts, wd = 0.07) => S.ink(curve(pts.map(([a, b]) => U(a, b)), false), Math.max(3, r * wd), '#ffffff');
  const skin = { color: POP.pink, step: Math.max(7, r * 0.06), r: 0.3 };
  const nm = THINGS.includes(name) ? name : 'star';
  pal = pal || NATURAL[nm];
  let body = null;

  if (nm === 'heart') {
    const h = new Path2D();
    const [bx, by] = U(0, 0.88);
    h.moveTo(bx, by);
    h.bezierCurveTo(...U(-1.02, 0.12), ...U(-1.02, -0.78), ...U(-0.5, -0.8));
    h.bezierCurveTo(...U(-0.16, -0.82), ...U(0, -0.56), ...U(0, -0.44));
    h.bezierCurveTo(...U(0, -0.56), ...U(0.16, -0.82), ...U(0.5, -0.8));
    h.bezierCurveTo(...U(1.02, -0.78), ...U(1.02, 0.12), bx, by);
    S.fill(h, pal.a); shade(h, { dx: 0.62, dy: 0.5, rr: 0.8 }); S.ink(h, lw);
    shine([[-0.72, -0.2], [-0.66, -0.52], [-0.42, -0.62]]);
    body = h;
  } else if (nm === 'star') {
    const s = poly(starPts(x, y + 0.06 * r, 0.42 * r, 0.98 * r, 5));
    S.fill(s, pal.a); shade(s, { dx: 0.6, dy: 0.6, rr: 0.7 }); S.ink(s, lw);
    shine([[-0.16, -0.5], [-0.05, -0.72]]);
    body = s;
  } else if (nm === 'bolt') {
    const b = P([[0.22, -0.98], [-0.52, 0.1], [-0.06, 0.1], [-0.3, 0.98], [0.56, -0.18], [0.08, -0.18], [0.4, -0.98]]);
    S.fill(b, pal.a); shade(b, { dx: 0.5, dy: 0.7, rr: 0.6 }); S.ink(b, lw);
    shine([[0.16, -0.82], [-0.28, 0.0]], 0.05);
    body = b;
  } else if (nm === 'bulb') {
    const cy = -0.22, R = 0.62, a0 = Math.PI / 2 + 0.58, a1 = Math.PI / 2 - 0.58;
    const g = new Path2D();
    g.moveTo(...U(-0.26, 0.46));
    g.arc(x, y + cy * r, R * r, a0, a1 + TAU, false);
    g.lineTo(...U(0.26, 0.46)); g.closePath();
    // the light round it, in short strokes
    const lit = 0.75 + 0.25 * Math.sin(stepped(t, 6) * 5);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + (i + 0.5) * (Math.PI / 9), r0 = 0.78 + 0.04 * lit, r1 = 0.98 + 0.06 * lit;
      S.ink(poly([[x + Math.cos(a) * r0 * r, y + (cy + Math.sin(a) * r0) * r], [x + Math.cos(a) * r1 * r, y + (cy + Math.sin(a) * r1) * r]], false), lw * 0.9);
    }
    S.fill(g, pal.a); shade(g, { dx: 0.4, dy: 0.2, rr: 0.55, color: POP.white, dot: 0.3 }); S.ink(g, lw);
    // A red coil and a paper-white centre live between the black support wires.
    for (const side of [-1, 1]) S.ink(poly([U(side * 0.105, 0.44), U(side * 0.105, 0.19), U(side * 0.23, -0.21)], false), lw * 0.52);
    const coil = poly(Array.from({ length: 10 }, (_, j) => U(-0.23 + j * 0.051, -0.21 - (j % 2) * 0.105)), false);
    S.ink(coil, lw * 0.76, POP.red);
    S.ink(coil, lw * 0.28 * lit, POP.white);
    for (let k = 0; k < 3; k++) S.shape(roundRect(...U(-0.3, 0.46 + k * 0.13), 0.6 * r, 0.13 * r, 0.05 * r), pal.b, { w: lw * 0.8 });
    S.shape(P([[-0.18, 0.85], [0.18, 0.85], [0.08, 0.96], [-0.08, 0.96]]), POP.ink, { w: lw * 0.6 });
    shine([[-0.42, -0.2], [-0.36, -0.48], [-0.16, -0.62]]);
    body = g;
  } else if (nm === 'rocket') {
    const fl = stepped(t, 10), k = 0.85 + 0.25 * hash('fl', Math.round(fl * 10));
    S.shape(P([[-0.2, 0.62], [0, 0.62 + 0.5 * k], [0.2, 0.62]]), POP.red, { w: lw });
    S.shape(P([[-0.11, 0.62], [0, 0.62 + 0.3 * k], [0.11, 0.62]]), POP.yellow, { w: lw * 0.6 });
    for (const sx of [-1, 1]) S.shape(P([[0.28 * sx, 0.12], [0.64 * sx, 0.56], [0.6 * sx, 0.8], [0.28 * sx, 0.56]]), pal.a, { w: lw });
    S.shape(P([[-0.2, 0.52], [0.2, 0.52], [0.25, 0.68], [-0.25, 0.68]]), POP.ink, { w: lw * 0.6 });
    const b = new Path2D();
    b.moveTo(...U(0, -0.98));
    b.bezierCurveTo(...U(0.32, -0.76), ...U(0.4, -0.22), ...U(0.3, 0.56));
    b.lineTo(...U(-0.3, 0.56));
    b.bezierCurveTo(...U(-0.4, -0.22), ...U(-0.32, -0.76), ...U(0, -0.98));
    S.fill(b, pal.c);
    S.clip(b, () => { S.fill(rectPath(...U(-1, -1), 2 * r, 0.56 * r), pal.a); });
    shade(b, { dx: 0.55, dy: 0.2, rr: 0.5 });
    S.ink(poly([U(-0.34, -0.44), U(0.34, -0.44)], false), lw * 0.8);
    S.ink(b, lw);
    S.shape(circle(x, y - 0.1 * r, 0.17 * r), pal.b, { w: lw * 0.9 });
    S.ink(curve([U(-0.09, -0.15), U(-0.06, -0.21), U(0.0, -0.22)], false), Math.max(3, r * 0.05), '#ffffff');
    shine([[-0.2, -0.62], [-0.24, -0.3]], 0.05);
    body = b;
  } else if (nm === 'phone') {
    const base = C([[-0.78, 0.8], [0.78, 0.8], [0.8, 0.8], [0.56, -0.02], [0.5, -0.06], [-0.5, -0.06], [-0.56, -0.02], [-0.8, 0.8]]);
    S.fill(base, pal.a); shade(base, { dx: 0.55, dy: 0.75, rr: 0.5 }); S.ink(base, lw);
    S.shape(circle(x, y + 0.4 * r, 0.33 * r), pal.c, { w: lw });
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.75 + (i / 9) * Math.PI * 1.5;
      S.shape(circle(x + Math.cos(a) * 0.22 * r, y + (0.4 + Math.sin(a) * 0.22) * r, 0.055 * r), POP.white, { w: lw * 0.5 });
    }
    S.shape(circle(x, y + 0.4 * r, 0.1 * r), pal.b, { w: lw * 0.7 });
    // the handset lying in its cradle
    const hs = new Path2D();
    hs.arc(x, y + 0.36 * r, 0.82 * r, Math.PI * 1.18, Math.PI * 1.82, false);
    hs.arc(x, y + 0.36 * r, 0.66 * r, Math.PI * 1.82, Math.PI * 1.18, true);
    hs.closePath();
    S.shape(hs, pal.b, { w: lw });
    for (const sx of [-1, 1]) S.shape(roundRect(...U(sx < 0 ? -0.98 : 0.58, -0.36), 0.4 * r, 0.26 * r, 0.12 * r), pal.b, { w: lw });
    shine([[-0.5, -0.3], [-0.2, -0.42]], 0.05);
    body = base;
  } else if (nm === 'eye') {
    const al = new Path2D();
    al.moveTo(...U(-0.95, 0.05));
    al.quadraticCurveTo(...U(0, -0.8), ...U(0.95, 0.05));
    al.quadraticCurveTo(...U(0, 0.72), ...U(-0.95, 0.05));
    S.fill(al, POP.white);
    S.clip(al, () => {
      const ir = circle(x + 0.04 * r, y + 0.04 * r, 0.38 * r);
      S.fill(ir, pal.b); S.dots(ir, { color: POP.ink, step: Math.max(7, r * 0.06), r: 0.2 }); S.ink(ir, lw * 0.7);
      S.fill(circle(x + 0.04 * r, y + 0.04 * r, 0.17 * r), POP.ink);
      S.fill(circle(x - 0.08 * r, y - 0.08 * r, 0.07 * r), POP.white);
      S.dots(ellipse(x, y - 0.5 * r, 1.2 * r, 0.42 * r), { color: POP.ink, step: Math.max(7, r * 0.06), r: 0.14 });
    });
    S.ink(al, lw);
    const lid = new Path2D(); lid.moveTo(...U(-0.95, 0.05)); lid.quadraticCurveTo(...U(0, -0.8), ...U(0.95, 0.05));
    S.ink(lid, lw * 1.9);
    for (let i = 0; i < 6; i++) {
      const u = 0.12 + i * 0.15, px = lerp(-0.95, 0.95, u), py = 0.05 - 1.7 * u * (1 - u) * 0.9;
      S.ink(curve([U(px, py - 0.02), U(px + 0.06, py - 0.16), U(px + 0.16, py - 0.24)], false), lw * 0.8);
    }
    const brow = new Path2D(); brow.moveTo(...U(-0.85, -0.62)); brow.quadraticCurveTo(...U(-0.1, -1.02), ...U(0.9, -0.66));
    S.ink(brow, lw * 2.2);
    body = al;
  } else if (nm === 'hand') {
    const parts = [
      roundRect(...U(-0.62, -0.36), 0.68 * r, 0.8 * r, 0.2 * r),
      roundRect(...U(-0.02, -0.12), 0.26 * r, 0.2 * r, 0.09 * r),
      roundRect(...U(-0.02, 0.07), 0.25 * r, 0.19 * r, 0.09 * r),
      roundRect(...U(-0.04, 0.25), 0.22 * r, 0.19 * r, 0.09 * r),
      roundRect(...U(-0.06, -0.36), 1.02 * r, 0.22 * r, 0.11 * r),
      roundRect(...U(-0.5, -0.54), 0.58 * r, 0.21 * r, 0.1 * r),
    ];
    S.shape(rectPath(...U(-0.96, -0.32), 0.38 * r, 0.74 * r), pal.b, { w: lw });
    S.ink(poly([U(-0.86, -0.32), U(-0.86, 0.42)], false), lw * 0.6);
    for (const p of parts) S.shape(p, POP.white, { w: lw, dots: skin });
    S.ink(curve([U(0.72, -0.3), U(0.8, -0.3), U(0.84, -0.25)], false), lw * 0.6);
    body = parts[0];
  } else if (nm === 'cup') {
    const ph = stepped(t, 8);
    for (let i = 0; i < 3; i++) {
      const sx = -0.25 + i * 0.25, pts = [];
      for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(U(sx + Math.sin(u * 5 + ph * 3 + i) * 0.07, -0.5 - u * 0.45)); }
      S.ink(curve(pts, false), lw * 0.8);
    }
    S.shape(ellipse(x, y + 0.6 * r, 0.9 * r, 0.16 * r), pal.c, { w: lw });
    const hd = new Path2D();
    hd.ellipse(x + 0.52 * r, y + 0.02 * r, 0.26 * r, 0.24 * r, 0, 0, TAU);
    hd.ellipse(x + 0.52 * r, y + 0.02 * r, 0.13 * r, 0.11 * r, 0, 0, TAU, true);
    S.shape(hd, pal.a, { w: lw });
    const b = new Path2D();
    b.moveTo(...U(-0.56, -0.36)); b.lineTo(...U(0.56, -0.36)); b.lineTo(...U(0.46, 0.36));
    b.quadraticCurveTo(...U(0.42, 0.54), ...U(0.24, 0.54)); b.lineTo(...U(-0.24, 0.54));
    b.quadraticCurveTo(...U(-0.42, 0.54), ...U(-0.46, 0.36)); b.closePath();
    S.fill(b, pal.a); shade(b, { dx: 0.62, dy: 0.4, rr: 0.6 }); S.ink(b, lw);
    S.shape(ellipse(x, y - 0.36 * r, 0.56 * r, 0.11 * r), POP.ink, { w: lw });
    S.fill(ellipse(x - 0.12 * r, y - 0.38 * r, 0.16 * r, 0.03 * r), POP.white);
    shine([[-0.38, -0.2], [-0.32, 0.28]], 0.06);
    body = b;
  } else if (nm === 'car') {
    for (let i = 0; i < 3; i++) S.ink(poly([U(-1.42 + i * 0.08, -0.22 + i * 0.2), U(-1.06, -0.22 + i * 0.2)], false), lw * 0.8);
    const b = new Path2D();
    b.moveTo(...U(-0.96, 0.26)); b.lineTo(...U(-0.96, 0.0));
    b.quadraticCurveTo(...U(-0.92, -0.14), ...U(-0.62, -0.16)); b.lineTo(...U(-0.4, -0.17));
    b.quadraticCurveTo(...U(-0.26, -0.52), ...U(0.04, -0.52)); b.lineTo(...U(0.3, -0.52));
    b.quadraticCurveTo(...U(0.5, -0.5), ...U(0.62, -0.16)); b.lineTo(...U(0.86, -0.12));
    b.quadraticCurveTo(...U(0.98, -0.06), ...U(0.98, 0.26)); b.closePath();
    S.fill(b, pal.a); shade(b, { dx: 0.3, dy: 0.7, rr: 0.7 }); S.ink(b, lw);
    S.shape(P([[0.1, -0.44], [0.3, -0.44], [0.47, -0.19], [0.1, -0.19]]), pal.c === POP.white ? POP.sky : pal.c, { w: lw * 0.8 });
    S.shape(P([[-0.32, -0.19], [-0.18, -0.44], [0.02, -0.44], [0.02, -0.19]]), pal.c === POP.white ? POP.sky : pal.c, { w: lw * 0.8 });
    S.ink(poly([U(-0.12, -0.36), U(-0.04, -0.26)], false), Math.max(3, r * 0.04), '#ffffff');
    S.ink(poly([U(0.2, -0.38), U(0.3, -0.26)], false), Math.max(3, r * 0.04), '#ffffff');
    S.shape(circle(x + 0.92 * r, y + 0.02 * r, 0.07 * r), POP.yellow, { w: lw * 0.6 });
    S.ink(poly([U(-0.96, 0.18), U(0.98, 0.18)], false), lw * 0.7);
    const spin = stepped(t, 12) * 9;
    for (const wx of [-0.56, 0.6]) {
      S.shape(circle(x + wx * r, y + 0.28 * r, 0.22 * r), POP.ink, { w: lw });
      S.shape(circle(x + wx * r, y + 0.28 * r, 0.1 * r), POP.white, { w: lw * 0.6 });
      S.ink(poly([U(wx + Math.cos(spin) * 0.06, 0.28 + Math.sin(spin) * 0.06), U(wx - Math.cos(spin) * 0.06, 0.28 - Math.sin(spin) * 0.06)], false), lw * 0.5);
    }
    shine([[-0.7, -0.06], [-0.45, -0.08]], 0.05);
    body = b;
  } else if (nm === 'house') {
    S.shape(rectPath(...U(0.3, -0.66), 0.18 * r, 0.4 * r), pal.a, { w: lw });
    const wall = rectPath(...U(-0.62, -0.12), 1.24 * r, 0.92 * r);
    S.fill(wall, pal.c); shade(wall, { dx: 0.7, dy: 0.7, rr: 0.6 }); S.ink(wall, lw);
    const roof = P([[-0.84, -0.06], [0, -0.84], [0.84, -0.06]]);
    S.shape(roof, pal.a, { w: lw });
    S.shape(rectPath(...U(-0.42, 0.34), 0.3 * r, 0.46 * r), pal.b, { w: lw });
    S.shape(circle(x - 0.18 * r, y + 0.58 * r, 0.03 * r), POP.yellow, { w: lw * 0.4 });
    const win = rectPath(...U(0.1, 0.08), 0.34 * r, 0.3 * r);
    S.shape(win, POP.yellow, { w: lw });
    S.ink(poly([U(0.27, 0.08), U(0.27, 0.38)], false), lw * 0.6); S.ink(poly([U(0.1, 0.23), U(0.44, 0.23)], false), lw * 0.6);
    shine([[-0.6, -0.12], [-0.2, -0.56]], 0.05);
    body = wall;
  } else if (nm === 'globe') {
    const g = circle(x, y, 0.86 * r);
    S.fill(g, pal.b);
    S.clip(g, () => {
      const land = [
        [[-0.7, -0.5], [-0.3, -0.62], [-0.1, -0.4], [-0.3, -0.1], [-0.2, 0.2], [-0.45, 0.5], [-0.6, 0.1], [-0.85, -0.1]],
        [[0.1, -0.7], [0.5, -0.6], [0.7, -0.3], [0.5, -0.1], [0.62, 0.2], [0.4, 0.6], [0.2, 0.3], [0.1, -0.1], [0.2, -0.4]],
        [[-0.1, 0.55], [0.2, 0.5], [0.3, 0.8], [0, 0.9]],
      ];
      for (const l of land) S.shape(C(l), pal.a, { w: lw * 0.8 });
      S.dots(circle(x + 0.55 * r, y + 0.5 * r, 0.8 * r), { color: POP.ink, step: Math.max(7, r * 0.065), r: 0.18 });
      for (const k of [-0.5, 0, 0.5]) S.ink(ellipse(x, y, Math.abs(k) * 0.86 * r + 0.02 * r, 0.86 * r), lw * 0.45);
      S.ink(poly([U(-1, 0), U(1, 0)], false), lw * 0.45);
    });
    S.ink(g, lw);
    shine([[-0.6, -0.2], [-0.48, -0.5], [-0.22, -0.66]]);
    body = g;
  } else if (nm === 'lips') {
    const top = new Path2D();
    top.moveTo(...U(-0.95, 0.02));
    top.bezierCurveTo(...U(-0.62, -0.34), ...U(-0.28, -0.52), ...U(0, -0.3));
    top.bezierCurveTo(...U(0.28, -0.52), ...U(0.62, -0.34), ...U(0.95, 0.02));
    top.quadraticCurveTo(...U(0, 0.1), ...U(-0.95, 0.02));
    const low = new Path2D();
    low.moveTo(...U(-0.95, 0.02));
    low.quadraticCurveTo(...U(0, 0.12), ...U(0.95, 0.02));
    low.bezierCurveTo(...U(0.6, 0.6), ...U(-0.6, 0.6), ...U(-0.95, 0.02));
    for (const p of [low, top]) { S.fill(p, pal.a); shade(p, { dx: 0.4, dy: 0.6, rr: 0.5 }); S.ink(p, lw); }
    S.ink(curve([U(-0.95, 0.02), U(-0.4, 0.12), U(0, 0.08), U(0.4, 0.12), U(0.95, 0.02)], false), lw * 1.4);
    shine([[-0.3, 0.3], [0, 0.36], [0.24, 0.3]], 0.07);
    shine([[-0.5, -0.18], [-0.3, -0.28]], 0.05);
    body = low;
  } else if (nm === 'icecream') {
    const cone = P([[-0.4, -0.06], [0.4, -0.06], [0, 0.98]]);
    S.fill(cone, pal.b);
    S.clip(cone, () => { for (let i = -6; i <= 6; i++) { S.ink(poly([U(i * 0.14 - 0.6, -0.1), U(i * 0.14 + 0.6, 1.1)], false), lw * 0.4); S.ink(poly([U(i * 0.14 + 0.6, -0.1), U(i * 0.14 - 0.6, 1.1)], false), lw * 0.4); } });
    S.ink(cone, lw);
    const sc = new Path2D();
    sc.moveTo(...U(-0.48, -0.06));
    sc.bezierCurveTo(...U(-0.62, -0.62), ...U(0.62, -0.62), ...U(0.48, -0.06));
    for (let i = 0; i < 4; i++) { const xa = 0.48 - i * 0.24; sc.quadraticCurveTo(...U(xa - 0.12, i % 2 ? 0.1 : 0.22), ...U(xa - 0.24, -0.04)); }
    sc.closePath();
    S.fill(sc, pal.a); shade(sc, { dx: 0.5, dy: 0.1, rr: 0.4 }); S.ink(sc, lw);
    S.ink(curve([U(0.06, -0.62), U(0.14, -0.8), U(0.26, -0.9)], false), lw * 0.6);
    S.shape(circle(x + 0.05 * r, y - 0.66 * r, 0.12 * r), POP.red, { w: lw * 0.8 });
    shine([[-0.3, -0.3], [-0.18, -0.44]], 0.05);
    body = sc;
  }
  return body;
}
