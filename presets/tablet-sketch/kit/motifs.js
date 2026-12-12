/**
 * tablet-sketch motifs: food, kitchen things and a kitchen, each drawn as an illustrator draws
 * it on a tablet, layer by layer. Every motif returns a drawing:
 *
 *   { sketch: [...], ink: [...], flat: [...], shade: [...], light: [...], at: { named points } }
 *
 * the shapes of each layer (blue construction lines, the inked outline and details, flat fills
 * that drop in one by one, shadows over the fills, white highlights) and points for labels and
 * arrows. Hand them to `paint()` in brush.js, alone or several at once. Positions are canvas
 * px; (x, y) is the middle of an object's foot unless a motif says otherwise; `key` seeds the
 * hand's wobble so two motifs never wobble alike.
 */
import { TAU, lerp, unit, tokens, line, curve, poly, circle, fill, shade, light, Stroke } from './brush.js';
import { random } from '/runtime/scene.js';

const D = () => ({ sketch: [], ink: [], flat: [], shade: [], light: [], at: {} });
const K = (o, name) => `${o.key ?? 'm'}-${name}`;
/** Points of an ellipse from angle a0 to a1 (y grows downwards, so π…2π is the top half). */
export const ell = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 40, rot = 0) => {
  const c = Math.cos(rot), s = Math.sin(rot), p = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n), x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    p.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return p;
};
const sk = (o, name, extra = {}) => ({ layer: 'sketch', jitter: 1.8, key: K(o, name), ...extra });
const fine = (o, name, extra = {}) => ({ w: 0.42 * unit(), key: K(o, name), ...extra });
const rnd = (o, i) => random(K(o, 'r'), i);

/**
 * Puts drawing `d` behind something: the parts of its ink and sketch lines inside `outline`
 * (the closed outline of the thing in front, [[x, y], …]) are left out, as an illustrator
 * leaves them out. Fills need nothing: the front thing's fill drops in over them.
 */
export function behind(d, outline) {
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [xi, yi] = outline[i], [xj, yj] = outline[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (const L of ['ink', 'sketch']) {
    d[L] = d[L].flatMap(s => {
      const runs = [];
      let run = [];
      for (let i = 0; i < s.pts.length; i += 2) {
        const x = s.pts[i], y = s.pts[i + 1];
        if (inside(x, y)) { if (run.length > 1) runs.push(run); run = []; } else run.push([x, y]);
      }
      if (run.length > 1) runs.push(run);
      if (runs.length === 1 && runs[0].length * 2 === s.pts.length) return [s];
      return runs.map((r, k) => {
        const n = new Stroke(r.flat(), { jitter: 0, key: `${s.key}-c${k}` });
        n.w = s.w; n.color = s.color; n.layer = s.layer; n.mode = s.mode; n.alpha = s.alpha;
        return n;
      });
    });
  }
  return d;
}

/**
 * A round loaf on its base: crust, three scores with their open ears, flour on top. `raw`
 * makes it a ball of dough instead: pale, folded, no scores.
 */
export function loaf(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), rx = w / 2;
  // a full dome with round shoulders that tuck in at the foot
  const dome = Array.from({ length: 49 }, (_, i) => {
    const a = Math.PI + Math.PI * i / 48, sn = Math.abs(Math.sin(a));
    return [x + rx * Math.cos(a) * (0.93 + 0.07 * sn), y - h * Math.pow(sn, 0.8)];
  });
  const belly = ell(x, y - 0.01 * h, rx * 0.94, 0.06 * h, 0, Math.PI, 20);
  d.outline = [...dome, ...belly];
  d.sketch.push(circle(x, y - 0.03 * h, rx * 1.05, sk(o, 's1', { ry: h * 1.06, lap: 0.5 })), line(x - rx * 1.2, y + 0.05 * h, x + rx * 1.2, y + 0.03 * h, sk(o, 's2')), line(x, y - h * 1.1, x + 0.02 * rx, y + 0.1 * h, sk(o, 's3')));
  d.ink.push(curve(dome, { key: K(o, 'dome') }), curve(belly, fine(o, 'belly')));
  d.flat.push(fill([...dome, ...belly], { color: o.raw ? C.dough : C.crust, key: K(o, 'f'), at: [x - 0.2 * rx, y - 0.5 * h] }));
  if (o.raw) {
    // folds where the dough was tucked under, and a dusting of flour
    for (let i = 0; i < 2; i++) d.ink.push(curve(ell(x + (i ? 0.3 : -0.35) * rx, y - 0.05 * h, 0.32 * rx, 0.5 * h, (i ? 1.15 : 1.55) * Math.PI, (i ? 1.45 : 1.85) * Math.PI, 8), fine(o, `fold${i}`, { w: 0.34 * u })));
    d.shade.push(shade(ell(x + 0.7 * rx, y + 0.55 * h, 1.12 * rx, 1.02 * h, 0, TAU, 40), { key: K(o, 'sh'), alpha: 0.2 }));
    d.light.push(curve(ell(x - 0.04 * rx, y - 0.02 * h, rx * 0.78, h * 0.8, 1.18 * Math.PI, 1.42 * Math.PI, 10), { key: K(o, 'l1'), w: 0.6 * u }));
    d.at = { top: [x, y - h], left: [x - rx, y - 0.4 * h], right: [x + rx, y - 0.4 * h] };
    return d;
  }
  for (let i = 0; i < 3; i++) {
    const cx = x + (-0.46 + 0.46 * i) * rx, top = y - h * Math.sqrt(Math.max(0, 1 - ((cx - x) / rx) ** 2));
    const A = [cx - 0.16 * rx, top + 0.26 * h], B = [cx + 0.14 * rx, top + 0.07 * h], M = [(A[0] + B[0]) / 2 + 0.02 * rx, (A[1] + B[1]) / 2 + 0.03 * h];
    d.ink.push(curve([A, M, B], fine(o, `sc${i}`)));
    const ear = [A, [M[0] - 0.03 * rx, M[1] - 0.05 * h], B, [M[0] + 0.03 * rx, M[1] + 0.025 * h]];
    d.flat.push(fill(ear, { color: C.wheat, key: K(o, `ear${i}`), rough: 0.05 * u, offset: [0.15 * u, 0.1 * u] }));
  }
  d.shade.push(shade(ell(x + 0.7 * rx, y + 0.55 * h, 1.12 * rx, 1.02 * h, 0, TAU, 40), { key: K(o, 'sh'), alpha: 0.34 }));
  d.light.push(curve(ell(x - 0.04 * rx, y - 0.02 * h, rx * 0.8, h * 0.84, 1.16 * Math.PI, 1.4 * Math.PI, 10), { key: K(o, 'l1'), w: 0.7 * u }));
  d.light.push(curve(ell(x - 0.04 * rx, y - 0.02 * h, rx * 0.72, h * 0.74, 1.2 * Math.PI, 1.3 * Math.PI, 6), { key: K(o, 'l2'), w: 0.4 * u }));
  // Pair short, toasted scoring lines with pale edges, following the
  // curve of the crust. Keep both sets anchored to the same baked surface.
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const t = (i - 3.5 + .42 * row) / 4.8;
      const px = x + rx * t, py = y - (.29 + row * .155 - .18 * t * t) * h;
      const dx = rx * (.026 + .021 * rnd(o, i + row * 8));
      const dy = h * (.056 - .036 * t);
      const key = 'seed' + i + '-' + row;
      d.ink.push(curve([[px - dx, py], [px - dx, py - dy * .4], [px, py - dy]], fine(o, key, { w: .22 * u })));
      d.light.push(line(px - dx * .5, py + .17 * u, px + .25 * u, py - dy * .75, { key: K(o, key + 'rim'), w: .34 * u }));
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = lerp(1.25, 1.75, rnd(o, i)) * Math.PI, rr = 0.75 + 0.2 * rnd(o, i + 20);
    const px = x + Math.cos(a) * rx * rr, py = y + Math.sin(a) * h * rr;
    d.light.push(line(px, py, px + 0.25 * u, py + 0.1 * u, { key: K(o, `fl${i}`), w: 0.38 * u, jitter: 0 }));
  }
  d.at = { top: [x, y - h], left: [x - rx, y - 0.4 * h], right: [x + rx, y - 0.4 * h], crust: [x + 0.5 * rx, y - 0.6 * h] };
  return d;
}

/** A mixing bowl with a band of colour round it and, if `dough` (0–1), dough rising over its rim. */
export function bowl(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), rx = w / 2, ry = 0.13 * h, rimY = y - h;
  const body = ell(x, rimY, rx, h * 0.96, 0, Math.PI, 36);
  d.sketch.push(circle(x, rimY, rx * 1.03, sk(o, 's1', { ry: ry * 1.2, lap: 0.4 })), circle(x, rimY, rx * 1.02, sk(o, 's2', { ry: h, a0: 0.1, lap: -3.1 })));
  if (o.dough) {
    const dome = ell(x, rimY + 0.02 * h, rx * 0.84, o.dough * h * 0.55, Math.PI, TAU, 30);
    d.ink.push(curve(dome, fine(o, 'dough')));
    d.flat.push(fill([...dome, ...ell(x, rimY, rx * 0.84, ry * 0.8, 0, Math.PI, 16)], { color: C.dough, key: K(o, 'fd') }));
    d.light.push(curve(ell(x - 0.12 * rx, rimY, rx * 0.6, o.dough * h * 0.45, 1.2 * Math.PI, 1.45 * Math.PI, 8), { key: K(o, 'ld'), w: 0.5 * u }));
    for (let i = 0; i < 4; i++) {
      const bx = x + (rnd(o, i) - 0.5) * rx, by = rimY - (0.15 + 0.3 * rnd(o, i + 9)) * o.dough * h * 0.55;
      d.ink.push(circle(bx, by, (0.5 + 0.4 * rnd(o, i + 4)) * u, fine(o, `b${i}`, { w: 0.3 * u, lap: 0.1 })));
    }
    d.at.dough = [x, rimY - o.dough * h * 0.55];
  }
  d.ink.push(curve(ell(x, rimY, rx, ry, Math.PI, TAU, 24), fine(o, 'rimb')), curve(ell(x, rimY, rx, ry, 0, Math.PI, 24), { key: K(o, 'rimf') }));
  d.ink.push(curve(body, { key: K(o, 'body') }), curve([[x - 0.26 * w, y - 0.02 * h], [x, y + 0.03 * h], [x + 0.26 * w, y - 0.02 * h]], fine(o, 'foot')));
  const band0 = 0.22, band1 = 0.36, at = (k, a0, a1, n) => ell(x, rimY + k * h, rx * Math.sqrt(1 - k * k) * 0.99, ry * 0.9, a0, a1, n);
  d.ink.push(curve(at(band0, 0, Math.PI, 20), fine(o, 'bd0')), curve(at(band1, 0, Math.PI, 20), fine(o, 'bd1')));
  d.flat.push(fill([...ell(x, rimY, rx, ry, 0, Math.PI, 16), ...body.slice().reverse()].reverse(), { color: o.colour ?? C.sky, key: K(o, 'fb'), at: [x - 0.3 * rx, y - 0.4 * h] }));
  d.flat.push(fill([...at(band0, 0, Math.PI, 16), ...at(band1, Math.PI, 0, 16)], { color: o.band ?? C.accent, key: K(o, 'fband'), rough: 0.06 * u }));
  if (!o.dough) d.flat.push(fill(ell(x, rimY, rx * 0.97, ry * 0.85, 0, TAU, 24), { color: C.paperShade, key: K(o, 'fin'), rough: 0.05 * u }));
  d.shade.push(shade(ell(x + 0.5 * rx, y - 0.25 * h, 0.7 * rx, 0.9 * h, 0, TAU, 30), { key: K(o, 'sh') }));
  d.light.push(curve(ell(x, rimY, rx * 0.86, h * 0.8, 0.62 * Math.PI, 0.86 * Math.PI, 8), { key: K(o, 'lb'), w: 0.55 * u }));
  d.at = { ...d.at, rim: [x, rimY], left: [x - rx, rimY + 0.3 * h], right: [x + rx, rimY + 0.3 * h], top: [x, rimY - (o.dough ?? 0) * h * 0.55] };
  return d;
}

/**
 * A glass jar with a lid, filled to `level` (0–1 of its height) with `content` (a colour; dough
 * by default, with bubbles in it), and a rubber band at `mark` (0–1) if given.
 */
export function jar(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), x0 = x - w / 2, x1 = x + w / 2, r = 0.16 * w, top = y - h, lid = 0.13 * h;
  const outline = [[x0, top + 0.06 * h], [x0, y - r], [x0 + r * 0.3, y - r * 0.3], [x0 + r, y], [x1 - r, y], [x1 - r * 0.3, y - r * 0.3], [x1, y - r], [x1, top + 0.06 * h]];
  d.sketch.push(poly([[x0 - 0.04 * w, y + 0.02 * h], [x0 - 0.02 * w, top - lid], [x1 + 0.03 * w, top - lid], [x1 + 0.02 * w, y + 0.03 * h], [x0 - 0.04 * w, y + 0.02 * h]], sk(o, 's1')), line(x, top - lid * 1.4, x, y + 0.06 * h, sk(o, 's2')));
  d.ink.push(curve(outline, { key: K(o, 'glass'), smooth: 2 }));
  const L = [[x0 - 0.03 * w, top], [x1 + 0.03 * w, top], [x1 + 0.03 * w, top - lid], [x0 - 0.03 * w, top - lid], [x0 - 0.03 * w, top]];
  d.ink.push(poly(L, { key: K(o, 'lid'), jitter: 0.6 }));
  for (let i = 1; i < 4; i++) d.ink.push(line(x0 + i * w / 4, top - lid * 0.85, x0 + i * w / 4, top - lid * 0.15, fine(o, `rib${i}`, { w: 0.3 * u })));
  d.flat.push(fill(L, { color: o.lidColour ?? C.plum, key: K(o, 'flid') }));
  d.flat.push(fill(outline, { color: C.sky, alpha: 0.32, key: K(o, 'fglass'), at: [x0 + 0.2 * w, top + 0.2 * h] }));
  const level = o.level ?? 0.5;
  if (level > 0) {
    const c = jarFill(x, y, w, h, level, o);
    d.flat.push(...c.flat); d.ink.push(...c.ink);
    d.at.level = c.at.level;
  }
  if (o.mark != null) {
    const my = y - o.mark * (h - 0.06 * h);
    d.ink.push(curve([[x0 - 0.02 * w, my], [x, my + 0.02 * h], [x1 + 0.02 * w, my]], { key: K(o, 'band'), color: C.accent, w: 0.75 * u }));
    d.at.mark = [x1, my];
  }
  d.shade.push(shade([[x1 - 0.22 * w, top], [x1 + 0.1 * w, top], [x1 + 0.1 * w, y + 0.05 * h], [x1 - 0.3 * w, y + 0.05 * h]], { key: K(o, 'sh'), alpha: 0.22 }));
  d.light.push(line(x0 + 0.16 * w, top + 0.14 * h, x0 + 0.14 * w, y - 0.22 * h, { key: K(o, 'l1'), w: 0.7 * u, jitter: 0.3 }));
  d.light.push(line(x0 + 0.27 * w, top + 0.16 * h, x0 + 0.26 * w, top + 0.3 * h, { key: K(o, 'l2'), w: 0.45 * u, jitter: 0.3 }));
  d.at = { ...d.at, top: [x, top - lid], left: [x0, y - h / 2], right: [x1, y - h / 2] };
  return d;
}

/**
 * What is in a jar (see `jar()`) up to `level` (0–1 of its height): a fill in `content` (dough
 * by default, with bubbles of gas in it) and the line of its surface; `dome` lifts the
 * surface's middle. Returns a drawing.
 */
export function jarFill(x, y, w, h, level, o = {}) {
  const d = D(), C = tokens(), u = unit(), x0 = x - w / 2, x1 = x + w / 2, r = 0.16 * w;
  const ly = y - level * (h - 0.06 * h);
  const surf = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; surf.push([lerp(x1 - 0.02 * w, x0 + 0.02 * w, k), ly - Math.sin(k * Math.PI) * 0.05 * w - (o.dome ?? 0) * Math.sin(k * Math.PI) * 0.12 * w]); }
  const cont = [[x1 - 0.02 * w, ly], [x1 - 0.02 * w, y - r], [x1 - r * 0.32, y - r * 0.32 - 0.01 * h], [x1 - r, y - 0.015 * h], [x0 + r, y - 0.015 * h], [x0 + r * 0.32, y - r * 0.32 - 0.01 * h], [x0 + 0.02 * w, y - r], ...surf.slice().reverse()];
  d.flat.push(fill(cont, { color: o.content ?? C.dough, key: K(o, `fc${Math.round(level * 100)}`), offset: [0.15 * u, 0.12 * u], at: [x, ly + 0.02 * h] }));
  d.ink.push(curve(surf, fine(o, `surf${Math.round(level * 100)}`)));
  if (!o.content) {
    const n = Math.round(4 + level * 10);
    for (let i = 0; i < n; i++) {
      const bx = lerp(x0 + 0.15 * w, x1 - 0.15 * w, rnd(o, i)), by = lerp(ly + 0.06 * h, y - 0.08 * h, rnd(o, i + 40));
      if (by > ly + 0.03 * h) d.ink.push(circle(bx, by, (0.35 + 0.45 * rnd(o, i + 80)) * u * (0.8 + level * 0.5), fine(o, `bb${i}-${Math.round(level * 100)}`, { w: 0.26 * u, lap: 0.05 })));
    }
  }
  d.at.level = [x1, ly];
  return d;
}

/** An ear of wheat on its stalk, from its foot (x, y), `s` tall, leaning by `lean` (radians). */
export function wheat(x, y, s, o = {}) {
  const d = D(), C = tokens(), u = unit(), lean = o.lean ?? 0.12;
  const P = k => [x + Math.sin(lean) * s * k + Math.sin(k * 2.2) * 0.04 * s * Math.sign(lean || 1), y - Math.cos(lean) * s * k];
  const stalk = Array.from({ length: 9 }, (_, i) => P(i / 8));
  d.sketch.push(line(...P(0), ...P(1.05), sk(o, 's1')));
  d.ink.push(curve(stalk, fine(o, 'stalk')));
  const n = 6;
  for (let i = 0; i < n; i++) {
    const k = 0.58 + 0.4 * i / n, [px, py] = P(k), gs = 0.075 * s * (1 - 0.25 * i / n);
    for (const side of [-1, 1]) {
      const a = -Math.PI / 2 + lean + side * 0.55, cx = px + Math.cos(a) * gs * 0.55, cy = py + Math.sin(a) * gs * 0.55;
      const grain = ell(cx, cy, gs * 0.62, gs * 0.3, 0, TAU, 14, a);
      d.ink.push(curve(grain, fine(o, `g${i}${side}`, { w: 0.34 * u, smooth: 1 })));
      d.flat.push(fill(grain, { color: C.wheat, key: K(o, `fg${i}${side}`), rough: 0.04 * u, offset: [0.12 * u, 0.1 * u], dur: 0.08 }));
      if (i > 1) d.ink.push(line(cx + Math.cos(a) * gs * 0.6, cy + Math.sin(a) * gs * 0.6, cx + Math.cos(a - side * 0.25) * gs * 2.1, cy + Math.sin(a - side * 0.25) * gs * 2.1, fine(o, `aw${i}${side}`, { w: 0.22 * u, jitter: 0.4 })));
    }
  }
  d.at = { top: P(1), foot: [x, y] };
  return d;
}

/** A yeast cell budding: a round cell, a small bud, its nucleus. */
export function yeast(x, y, r, o = {}) {
  const d = D(), C = tokens(), u = unit(), a = o.bud ?? -0.7;
  const cell = ell(x, y, r, r * 0.86, 0, TAU, 30, 0.3), bx = x + Math.cos(a) * r * 1.18, by = y + Math.sin(a) * r * 1.05;
  const bud = ell(bx, by, r * 0.42, r * 0.38, 0, TAU, 18);
  d.sketch.push(circle(x, y, r * 1.08, sk(o, 's1', { lap: 0.5 })));
  d.ink.push(curve(cell, { key: K(o, 'cell'), smooth: 1 }), curve(bud, fine(o, 'bud', { smooth: 1 })));
  d.flat.push(fill(cell, { color: o.colour ?? C.wheat, key: K(o, 'fc') }), fill(bud, { color: o.colour ?? C.wheat, key: K(o, 'fb'), dur: 0.12 }));
  d.ink.push(circle(x - 0.15 * r, y + 0.1 * r, 0.24 * r, fine(o, 'nuc', { w: 0.32 * u })));
  d.flat.push(fill(ell(x - 0.15 * r, y + 0.1 * r, 0.24 * r, 0.24 * r, 0, TAU, 14), { color: C.crust, key: K(o, 'fn'), dur: 0.1, offset: [0.1 * u, 0.08 * u] }));
  d.shade.push(shade(ell(x + 0.45 * r, y + 0.4 * r, 0.9 * r, 0.75 * r, 0, TAU, 20), { key: K(o, 'sh') }));
  d.light.push(curve(ell(x, y, r * 0.72, r * 0.6, 1.1 * Math.PI, 1.45 * Math.PI, 6), { key: K(o, 'l'), w: 0.5 * u }));
  d.at = { top: [x, y - r], right: [x + r, y], bud: [bx, by] };
  return d;
}

/** A gas bubble: a ring with a pale fill and a glint. */
export function bubble(x, y, r, o = {}) {
  const d = D(), C = tokens(), u = unit();
  d.ink.push(circle(x, y, r, fine(o, 'r', { w: 0.34 * u, lap: 0.15 })));
  d.flat.push(fill(ell(x, y, r, r, 0, TAU, 16), { color: C.sky, alpha: 0.35, key: K(o, 'f'), dur: 0.08, rough: 0.03 * u, offset: [0.08 * u, 0.06 * u] }));
  d.light.push(curve(ell(x, y, r * 0.62, r * 0.62, 1.15 * Math.PI, 1.5 * Math.PI, 5), { key: K(o, 'l'), w: 0.4 * u, jitter: 0 }));
  return d;
}

/** A cup of coffee on its saucer (steam is added by the scene, in stop motion). */
export function cup(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), rx = w / 2, top = y - h;
  const body = [[x - rx, top], [x - rx * 0.92, y - 0.45 * h], [x - rx * 0.62, y - 0.06 * h], [x, y], [x + rx * 0.62, y - 0.06 * h], [x + rx * 0.92, y - 0.45 * h], [x + rx, top]];
  d.sketch.push(circle(x, top, rx * 1.05, sk(o, 's1', { ry: 0.2 * h })), line(x - rx * 1.6, y + 0.02 * h, x + rx * 1.6, y + 0.02 * h, sk(o, 's2')));
  d.ink.push(curve(ell(x, top, rx, 0.14 * h, 0, TAU, 28), { key: K(o, 'rim') }), curve(body, { key: K(o, 'body'), smooth: 2 }));
  const handle = ell(x + rx * 1.02, top + 0.38 * h, 0.3 * w, 0.24 * h, -1.45, 1.25, 16);
  d.ink.push(curve(handle, fine(o, 'handle', { w: 0.58 * u })));
  d.ink.push(curve(ell(x, y + 0.03 * h, rx * 1.55, 0.16 * h, -0.15 * Math.PI, 1.15 * Math.PI, 26), fine(o, 'saucer')));
  d.flat.push(fill([...ell(x, y + 0.03 * h, rx * 1.55, 0.16 * h, 0, TAU, 26)], { color: C.paperShade, key: K(o, 'fs') }));
  d.flat.push(fill([...ell(x, top, rx, 0.14 * h, 0, Math.PI, 14), ...body.slice().reverse()], { color: o.colour ?? C.accent, key: K(o, 'fb') }));
  d.flat.push(fill(ell(x, top + 0.02 * h, rx * 0.86, 0.1 * h, 0, TAU, 20), { color: C.crust, key: K(o, 'fc'), rough: 0.05 * u }));
  d.shade.push(shade(ell(x + 0.6 * rx, y - 0.4 * h, 0.7 * rx, 0.7 * h, 0, TAU, 20), { key: K(o, 'sh') }));
  d.light.push(line(x - rx * 0.7, top + 0.25 * h, x - rx * 0.58, y - 0.25 * h, { key: K(o, 'l'), w: 0.55 * u, jitter: 0.3 }));
  d.at = { top: [x, top], steam: [x, top - 0.1 * h] };
  return d;
}

/** Herbs in a clay pot. */
export function plant(x, y, s, o = {}) {
  const d = D(), C = tokens(), u = unit(), pw = 0.5 * s, ph = 0.4 * s, top = y - ph;
  const pot = [[x - pw / 2, top + 0.12 * ph], [x - pw * 0.38, y], [x + pw * 0.38, y], [x + pw / 2, top + 0.12 * ph]];
  const rim = [[x - pw * 0.54, top], [x + pw * 0.54, top], [x + pw * 0.54, top + 0.16 * ph], [x - pw * 0.54, top + 0.16 * ph], [x - pw * 0.54, top]];
  d.sketch.push(poly([[x - pw * 0.6, top], [x - pw * 0.42, y], [x + pw * 0.42, y], [x + pw * 0.6, top]], sk(o, 's1')), circle(x, top - 0.35 * s, 0.32 * s, sk(o, 's2')));
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.36 + (rnd(o, i) - 0.5) * 0.15, L = s * (0.42 + 0.18 * rnd(o, i + 6)), bx = x + (i - 2.5) * 0.02 * s, by = top + 0.02 * s;
    const tip = [bx + Math.cos(a) * L, by + Math.sin(a) * L], nx = -Math.sin(a), ny = Math.cos(a), wd = 0.11 * s;
    const m = k => [bx + Math.cos(a) * L * k, by + Math.sin(a) * L * k];
    const leaf = [[bx, by], ...[0.25, 0.5, 0.75].map(k => [m(k)[0] + nx * wd * Math.sin(k * Math.PI), m(k)[1] + ny * wd * Math.sin(k * Math.PI)]), tip, ...[0.75, 0.5, 0.25].map(k => [m(k)[0] - nx * wd * Math.sin(k * Math.PI), m(k)[1] - ny * wd * Math.sin(k * Math.PI)])];
    leaves.push(leaf);
    d.ink.push(curve([...leaf, leaf[0]], fine(o, `lf${i}`, { smooth: 2 })), line(bx, by, m(0.78)[0], m(0.78)[1], fine(o, `mr${i}`, { w: 0.28 * u })));
    d.flat.push(fill(leaf, { color: C.leaf, key: K(o, `fl${i}`), dur: 0.12 }));
  }
  d.ink.push(poly(pot, { key: K(o, 'pot'), jitter: 0.7 }), poly(rim, { key: K(o, 'rim'), jitter: 0.6 }));
  d.flat.push(fill(pot, { color: C.crust, key: K(o, 'fp') }), fill(rim, { color: C.crust, key: K(o, 'fr') }));
  d.shade.push(shade([[x + 0.02 * pw, top], [x + pw * 0.6, top], [x + pw * 0.45, y + 0.02 * s], [x + 0.05 * pw, y + 0.02 * s]], { key: K(o, 'sh') }), shade(ell(x + 0.12 * s, top - 0.2 * s, 0.22 * s, 0.25 * s, 0, TAU, 16), { key: K(o, 'shl'), alpha: 0.2 }));
  d.light.push(line(x - pw * 0.36, top + 0.3 * ph, x - pw * 0.3, y - 0.15 * ph, { key: K(o, 'l'), w: 0.5 * u, jitter: 0.3 }));
  d.at = { top: [x, top - 0.55 * s], pot: [x + pw / 2, top + 0.4 * ph] };
  d.outline = [[x - pw * 0.54, top], [x + pw * 0.54, top], [x + pw * 0.4, y], [x - pw * 0.4, y]];
  return d;
}

/** A window (x, y is its top left) with sky, a cloud, the sill under it. */
export function window_(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), f = 0.05 * Math.min(w, h);
  const outer = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  d.sketch.push(poly([[x - f, y - f], [x + w + f, y - f], [x + w + f, y + h + f], [x - f, y + h + f], [x - f, y - f]], sk(o, 's1')), line(x + w / 2, y - 2 * f, x + w / 2, y + h + 2 * f, sk(o, 's2')));
  d.ink.push(poly(outer, { key: K(o, 'out'), jitter: 0.6 }));
  d.ink.push(poly([[x + f, y + f], [x + w - f, y + f], [x + w - f, y + h - f], [x + f, y + h - f], [x + f, y + f]], fine(o, 'in', { jitter: 0.6 })));
  d.ink.push(line(x + w / 2, y + f, x + w / 2, y + h - f, fine(o, 'mv')), line(x + f, y + h * 0.45, x + w - f, y + h * 0.45, fine(o, 'mh')));
  // the frame first, the sky over it
  d.flat.push(fill(outer, { color: C.light, key: K(o, 'ff'), dur: 0.1 }));
  d.flat.push(fill([[x + f, y + f], [x + w - f, y + f], [x + w - f, y + h - f], [x + f, y + h - f]], { color: C.sky, key: K(o, 'fs'), at: [x + w * 0.3, y + h * 0.3] }));
  const cx = x + w * 0.3, cy = y + h * 0.3, cr = 0.1 * w;
  const cl = [...ell(cx - cr, cy, cr, cr * 0.8, Math.PI * 0.5, Math.PI * 1.5, 8), ...ell(cx, cy - cr * 0.5, cr * 1.1, cr, Math.PI, TAU, 10), ...ell(cx + cr * 1.1, cy, cr * 0.9, cr * 0.75, Math.PI * 1.5, Math.PI * 2.5, 8)];
  d.ink.push(curve([...cl, cl[0]], fine(o, 'cloud', { smooth: 1 })));
  d.flat.push(fill(cl, { color: C.light, key: K(o, 'fc'), dur: 0.12, rough: 0.05 * u }));
  // A second view through the lower panes. Run two rooflines behind
  // the mullion and reserve the right pane for the potted plant.
  const widths = [[.064,.54,.27,.15],[.29,.62,.23,.09],[.54,.56,.27,.115],[.735,.62,.2,.11]];
  for (const [i,[tx,ty,tw,th]] of widths.entries()) {
    const key = 'neighbour'+i;
    const left = x+tx*w, bottom = y+h-f, base = y+(ty+th)*h;
    const ridge = [[left,base],[left+.38*tw*w,y+ty*h],[left+tw*w,base]];
    const walls = [[left,bottom],...ridge,[left+tw*w,bottom]];
    d.flat.push(fill(walls,{color:i%2?C.dough:C.wheat,key:K(o,key),rough:.06*u}));
    d.ink.push(poly(walls,fine(o,key+'edge',{w:.26*u})));
    d.flat.push(fill(ridge,{color:C.crust,key:K(o,key+'roof')}));
    for(let j=0;j<2;j++) {
      const px=left+tw*w*(.26+.4*j);
      d.ink.push(line(px,base+.048*h,px,base+.097*h,fine(o,key+'window'+j,{w:.64*u})));
    }
  }
  const sill = [[x - 0.08 * w, y + h], [x + w * 1.08, y + h], [x + w * 1.08, y + h + 0.06 * h], [x - 0.08 * w, y + h + 0.06 * h], [x - 0.08 * w, y + h]];
  d.ink.push(poly(sill, { key: K(o, 'sill'), jitter: 0.5 }));
  d.flat.push(fill(sill, { color: C.wheat, key: K(o, 'fsill') }));
  d.light.push(line(x + w * 0.62, y + h * 0.12, x + w * 0.78, y + h * 0.3, { key: K(o, 'g1'), w: 1.1 * u, jitter: 0.2 }), line(x + w * 0.66, y + h * 0.1, x + w * 0.86, y + h * 0.34, { key: K(o, 'g2'), w: 0.45 * u, jitter: 0.2 }));
  d.at = { sill: [x + w / 2, y + h + 0.03 * h], sky: [x + w * 0.75, y + h * 0.25] };
  return d;
}

/** A shelf from x0 to x1 at height y, on two brackets. */
export function shelf(x0, x1, y, o = {}) {
  const d = D(), C = tokens(), u = unit(), t = 1.6 * u;
  const plank = [[x0, y], [x1, y], [x1, y + t], [x0, y + t], [x0, y]];
  d.sketch.push(line(x0 - 3 * u, y, x1 + 3 * u, y, sk(o, 's1')));
  d.ink.push(poly(plank, { key: K(o, 'p'), jitter: 0.5 }));
  for (const [i, bx] of [x0 + 0.15 * (x1 - x0), x1 - 0.15 * (x1 - x0)].entries()) d.ink.push(poly([[bx, y + t], [bx, y + t + 4 * u], [bx + 3 * u * (i ? -1 : 1), y + t]], fine(o, `br${i}`, { jitter: 0.4 })));
  d.flat.push(fill(plank, { color: C.crust, key: K(o, 'f') }));
  d.light.push(line(x0 + 1 * u, y + 0.4 * u, x1 - 1 * u, y + 0.4 * u, { key: K(o, 'l'), w: 0.35 * u, jitter: 0.2 }));
  return d;
}

/** A pendant lamp hanging from `y0` (off the top), its shade's rim at (x, y). */
export function lamp(x, y, s, y0, o = {}) {
  const d = D(), C = tokens(), u = unit();
  const dome = ell(x, y, s / 2, 0.55 * s, Math.PI, TAU, 24);
  d.ink.push(line(x, y0, x, y - 0.55 * s, fine(o, 'cord', { w: 0.32 * u, jitter: 0.2 })));
  d.ink.push(curve([...dome, dome[0]], { key: K(o, 'shade') }));
  d.ink.push(curve(ell(x, y + 0.05 * s, 0.12 * s, 0.1 * s, -0.1, Math.PI + 0.1, 10), fine(o, 'bulb')));
  d.flat.push(fill(dome, { color: o.colour ?? C.wheat, key: K(o, 'f') }), fill(ell(x, y + 0.05 * s, 0.12 * s, 0.1 * s, 0, Math.PI, 10), { color: C.light, key: K(o, 'fb'), dur: 0.1 }));
  d.shade.push(shade(ell(x + 0.25 * s, y - 0.2 * s, 0.3 * s, 0.4 * s, 0, TAU, 14), { key: K(o, 'sh') }));
  d.light.push(curve(ell(x, y, s * 0.36, 0.42 * s, 1.15 * Math.PI, 1.4 * Math.PI, 6), { key: K(o, 'l'), w: 0.5 * u }));
  d.at = { bulb: [x, y + 0.1 * s] };
  return d;
}

/** A table top from x0 to x1 at height y with its two front legs going down by `legs`. */
export function table(x0, x1, y, legs, o = {}) {
  const d = D(), C = tokens(), u = unit(), t = 2.4 * u;
  const top = [[x0, y], [x1, y], [x1, y + t], [x0, y + t], [x0, y]];
  d.sketch.push(line(x0 - 4 * u, y, x1 + 4 * u, y, sk(o, 's1')));
  d.ink.push(poly(top, { key: K(o, 'top'), jitter: 0.5 }));
  const lg = [x0 + 3 * u, x1 - 5 * u].map((lx, i) => [[lx, y + t], [lx, y + t + legs], [lx + 2 * u, y + t + legs], [lx + 2 * u, y + t]]);
  lg.forEach((L, i) => { d.ink.push(poly(L, fine(o, `leg${i}`, { jitter: 0.4 }))); d.flat.push(fill(L, { color: C.crust, key: K(o, `fl${i}`), dur: 0.1 })); });
  d.flat.push(fill(top, { color: C.crust, key: K(o, 'f') }));
  d.light.push(line(x0 + 1.5 * u, y + 0.6 * u, x1 - 1.5 * u, y + 0.6 * u, { key: K(o, 'l'), w: 0.35 * u, jitter: 0.2 }));
  return d;
}

/** A wooden board for bread (x, y is the middle of its foot), with a handle. */
export function breadBoard(x, y, w, o = {}) {
  const d = D(), C = tokens(), u = unit(), h = 2.2 * u;
  const B = [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 + 0.06 * w, y - h * 0.6], [x + w / 2 + 0.16 * w, y - h * 0.6], [x + w / 2 + 0.16 * w, y], [x - w / 2, y], [x - w / 2, y - h]];
  d.ink.push(poly(B, { key: K(o, 'b'), jitter: 0.5 }));
  d.flat.push(fill(B, { color: C.wheat, key: K(o, 'f') }));
  return d;
}

/**
 * A slice of bread standing up (x, y is the middle of its foot): its crust round a pale crumb
 * with holes, the crown wider than the body; `butter` puts a pat on it.
 */
export function slice(x, y, w, h, o = {}) {
  const d = D(), C = tokens(), u = unit(), rx = w / 2, cy = y - 0.62 * h;
  const crown = ell(x, cy, rx, 0.38 * h, Math.PI, TAU, 28);
  const P = [[x - 0.84 * rx, y], [x - 0.86 * rx, y - 0.56 * h], [x - rx * 0.98, cy + 0.02 * h], ...crown, [x + rx * 0.98, cy + 0.02 * h], [x + 0.86 * rx, y - 0.56 * h], [x + 0.84 * rx, y]];
  const mid = [x, y - 0.5 * h], inset = (k, kv) => P.map(([px, py]) => [mid[0] + (px - mid[0]) * k, mid[1] + (py - mid[1]) * kv]);
  const crumb = inset(0.84, 0.86);
  d.outline = P;
  d.sketch.push(poly([[x - rx, y], [x - rx, cy], [x + rx, cy], [x + rx, y], [x - rx, y]], sk(o, 's1')), circle(x, cy, rx * 1.02, sk(o, 's2', { ry: 0.4 * h, lap: -2.6 })));
  d.ink.push(curve([...P, P[0]], { key: K(o, 'out'), smooth: 2 }), curve([...crumb, crumb[0]], fine(o, 'crumb', { smooth: 2, w: 0.32 * u })));
  d.flat.push(fill(P, { color: C.crust, key: K(o, 'fc') }), fill(crumb, { color: C.dough, key: K(o, 'fm'), rough: 0.06 * u }));
  for (let i = 0; i < 9; i++) {
    const hx = x + (rnd(o, i) - 0.5) * 1.2 * rx, hy = y - (0.18 + 0.62 * rnd(o, i + 30)) * h, hr = (0.35 + 0.5 * rnd(o, i + 60)) * u;
    // no holes under the butter
    if (o.butter && Math.abs(hx - (x - 0.1 * rx)) < 0.55 * rx && Math.abs(hy - (y - 0.42 * h)) < 0.24 * h) continue;
    d.ink.push(curve(ell(hx, hy, hr * 1.4, hr, 0, TAU, 10, rnd(o, i + 90) - 0.5), fine(o, `h${i}`, { w: 0.26 * u, smooth: 1 })));
  }
  d.shade.push(shade(ell(x + 0.75 * rx, y - 0.4 * h, 0.4 * rx, 0.7 * h, 0, TAU, 20), { key: K(o, 'sh'), alpha: 0.22 }));
  d.light.push(curve(ell(x, cy, rx * 0.86, 0.3 * h, 1.15 * Math.PI, 1.42 * Math.PI, 8), { key: K(o, 'l'), w: 0.55 * u }));
  if (o.butter) {
    const bx = x - 0.1 * rx, by = y - 0.42 * h, bw2 = 0.42 * rx, bh2 = 0.16 * h, a = -0.12;
    const pat = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [bx + sx * bw2 * Math.cos(a) - sy * bh2 * Math.sin(a), by + sx * bw2 * Math.sin(a) + sy * bh2 * Math.cos(a)]);
    d.ink.push(curve([...pat, pat[0]], fine(o, 'butter', { smooth: 1 })));
    d.flat.push(fill(pat, { color: C.marker, key: K(o, 'fb'), dur: 0.14 }));
    d.shade.push(shade([pat[2], pat[3], [pat[3][0], pat[3][1] + 0.05 * h], [pat[2][0], pat[2][1] + 0.05 * h]], { key: K(o, 'shb'), alpha: 0.25 }));
    d.light.push(line(pat[0][0] + 0.2 * bw2, pat[0][1] + 0.35 * bh2, pat[1][0] - 0.5 * bw2, pat[1][1] + 0.35 * bh2, { key: K(o, 'lb'), w: 0.45 * u, jitter: 0.2 }));
    d.at.butter = [bx, by];
  }
  d.at = { ...d.at, top: [x, cy - 0.38 * h], left: [x - rx, cy], right: [x + rx, cy] };
  return d;
}

/** Steam over a cup, for stop motion: three wavy rising lines at step `k`. */
export function steam(x, y, s, k, o = {}) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const px = x + (i - 1) * 0.3 * s, ph = k * 0.9 + i * 1.7, P = [];
    for (let j = 0; j <= 8; j++) { const q = j / 8; P.push([px + Math.sin(q * 5 + ph) * 0.08 * s * (0.4 + q), y - q * s * (0.75 + 0.15 * Math.sin(ph))]); }
    out.push(curve(P, { key: `${o.key ?? 'st'}-${i}-${k % 6}`, jitter: 0.3 }));
  }
  return out;
}
