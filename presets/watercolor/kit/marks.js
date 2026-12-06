/**
 * watercolor marks: the painter's marks a block is built from, on top of paint.js. Round washes
 * (disc), a ring brushed round a point, bars laid from the bottom up, a brushed line (rule),
 * drops flicked off the brush (spatter) and a field of colours run together wet in wet behind
 * words (wetField). Each builds its washes once (cached by key) and lays them at the time given;
 * all of them are seeded and pure functions of time.
 */
import { wash, lay, bloom, rough, blot, fillPts, strokePts, R } from './paint.js';

/** A round wash (a sun, a stop, a pool of colour) at (cx, cy), laid out from its middle. */
export function disc(P, time, cx, cy, r, { key = 'disc', pig = 'gamboge', d = 0.9, charge = [], soft = 0, at = 0, dur = 0.6, dry = 1.2, mottle = 0.45, amp = 0.06, lobes = 0, squash = 0.97 } = {}) {
  const S = wash(P, key, [cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2], g => fillPts(g, blot(cx, cy, r, r * squash, { amp, lobes, seed: key, n: 90 })), { pig, d, charge, soft, mottle, rimW: 0.3 });
  lay(P, S, time, { at, dur, dry, from: [cx - r * 0.2, cy - r * 0.2] });
  return S;
}

/** A ring brushed round (cx, cy) in one stroke, w px wide, from the top clockwise. */
export function ring(P, time, cx, cy, r, { key = 'ring', pig = 'crimson', d = 1.4, w = null, at = 0, dur = 0.6, dry = 0.8 } = {}) {
  const { u } = P, ww = w ?? Math.max(2, 0.7 * u);
  const S = wash(P, key, [cx - r - ww * 3, cy - r - ww * 3, (r + ww * 3) * 2, (r + ww * 3) * 2], g => {
    const pts = [];
    const n = 64, a0 = -Math.PI / 2 + R(key, 1, -0.2, 0.2);
    for (let i = 0; i <= n + 5; i++) {
      const a = a0 + (i / n) * Math.PI * 2, rr = r * (1 + R(key, 2, -0.03, 0.03) + (i / n) * 0.05);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    strokePts(g, pts, { w: ww, seed: key, tip0: 0.05, tip1: 0.12, wobble: 0.35 });
  }, { pig, d, mottle: 0.35, rimW: 0.12, drybrush: 0.05 });
  lay(P, S, time, { at, dur, dry, from: { sweep: [cx, cy], a0: -Math.PI / 2 - 0.3 }, wet: 0.4 });
  return S;
}

/** A bar of colour laid from the bottom (x, y0) up to h px, w px wide; its colour pools at the foot. */
export function bar(P, time, x, y0, w, h, { key = 'bar', pig = 'ultramarine', d = 1, charge = [], at = 0, dur = 0.7, dry = 1 } = {}) {
  const { u } = P;
  const S = wash(P, key, [x - u, y0 - h - 2 * u, w + 2 * u, h + 3 * u], g => fillPts(g, rough([[x, y0], [x, y0 - h], [x + w, y0 - h], [x + w, y0]], { amp: 0.35 * u, step: 1.1 * u, seed: key })), { pig, d, mottle: 0.45, charge, rimW: 0.3, bead: 1.4, grade: [0.8, 1.15] });
  lay(P, S, time, { at, dur, dry, from: 'bottom' });
  return S;
}

/** A line brushed from (x0, y0) to (x1, y1), w px wide (a rule, an underline, a baseline). */
export function rule(P, time, x0, y0, x1, y1, { key = 'rule', pig = 'sepia', d = 1.2, w = null, at = 0, dur = 0.5, sag = 0 } = {}) {
  const { u } = P, ww = w ?? Math.max(1.5, 0.35 * u);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
  const S = wash(P, key, [Math.min(x0, x1) - 2 * u, Math.min(y0, y1, my) - 2 * u, Math.abs(x1 - x0) + 4 * u, Math.abs(y1 - y0) + Math.abs(sag) + 4 * u], g => strokePts(g, [[x0, y0], [mx, my], [x1, y1]], { w: ww, seed: key, tip0: 0.04, tip1: 0.15, wobble: 0.3 }), { pig, d, mottle: 0.3, rimW: 0.08, drybrush: 0.06 });
  lay(P, S, time, { at, dur, dry: 0.5, from: x1 >= x0 ? 'left' : 'right', wet: false });
  return S;
}


/**
 * Spatter: drops flicked off a loaded brush across a cloud round (cx, cy) of radius rad, n of
 * them, bigger and fewer toward the middle. They land at once at `at`.
 */
export function spatter(P, time, cx, cy, rad, { key = 'spat', n = 30, pig = 'crimson', d = 1.4, at = 0, size = 0.45 } = {}) {
  const { u } = P;
  const S = wash(P, key, [cx - rad * 1.2, cy - rad * 1.2, rad * 2.4, rad * 2.4], g => {
    for (let i = 0; i < n; i++) {
      const a = R(key, i, 0, Math.PI * 2), q = Math.sqrt(R(key, i + 100)), rr = rad * q;
      const r = size * u * R(key, i + 200, 0.25, 1) * (1.2 - q * 0.8);
      fillPts(g, blot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, r, r * R(key, i + 300, 0.8, 1), { amp: 0.12, seed: `${key}-${i}`, n: 12 }));
    }
  }, { pig, d, mottle: 0.2, rimW: 0.06 });
  lay(P, S, time, { at, dur: 0.12, dry: 0.5, from: [cx, cy], wet: 0.5 });
}

/**
 * A field of colour laid wet in wet round (cx, cy), w × h: a pale first pigment with the others
 * dropped into it at different sides so they run together (pigs: [[pig, density], ...], the
 * second toward the lower right, the third toward the lower left), its outer edge ragged and
 * hard where it dried; a back-run blooms near its edge as it dries (bloomAt, 0 = none).
 */
export function wetField(P, time, cx, cy, w, h, { key = 'field', pigs = [['cerulean', 0.3], ['rose', 0.25], ['gamboge', 0.2]], at = 0, dur = 0.9, dry = 3, bloomAt = 0 } = {}) {
  const { u } = P;
  const S = wash(P, key, [cx - w * 0.62, cy - h * 0.66, w * 1.24, h * 1.32], g => {
    const pts = [];
    for (let i = 0; i < 90; i++) {
      // a rounded rectangle (superellipse) with a wandering edge
      const a = (i / 90) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const k = 1 + 0.07 * Math.sin(a * 3 + R(key, 1, 0, 6)) + 0.04 * Math.sin(a * 7 + R(key, 2, 0, 6));
      pts.push([cx + Math.sign(c) * Math.abs(c) ** 0.45 * (w / 2) * k, cy + Math.sign(sn) * Math.abs(sn) ** 0.45 * (h / 2) * k]);
    }
    fillPts(g, rough(pts, { amp: 1.1 * u, step: 1.6 * u, seed: key }));
  }, {
    pig: pigs[0][0], d: pigs[0][1], mottle: 0.5, rimW: 0.35, bead: 1,
    charge: pigs.slice(1).map(([pg, dd], j) => [pg, dd, 7, (Math.min(w, h) / u) * 0.18, j === 0 ? [0.45, 0.35, 1, 1] : [0, 0.45, 0.55, 1]]),
  });
  lay(P, S, time, { at, dur, dry, from: [cx - w * 0.3, cy - h * 0.3] });
  if (bloomAt > 0) bloom(P, cx + w * 0.36, cy - h * 0.28, Math.min(w, h) * 0.16, time, { at: bloomAt, grow: 1.2, k: 0.3, pig: pigs[0][0], d: pigs[0][1] * 0.8, seed: `${key}-bl` });
  return S;
}
