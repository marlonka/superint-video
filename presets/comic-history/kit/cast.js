/**
 * The cast of comic-history: two jointed paper puppets that lie on the map and play the parts of
 * the story. Every limb is a piece of card cut with scissors and pinned at the joints; a piece
 * throws a small hard shadow on the piece under it, the whole puppet a soft one on the map.
 * Paper does not stretch: no squash, no bend in a limb, only turns at the pins. Faces are
 * replacement pieces: a set of mouths, eyes and brows swapped on the drawing, as cut-out
 * animation does it.
 *
 *   drawPuppet(g, pose, who, { x, y, k, flip, time, hat, coat })
 *
 * `who` is a CAST name, `k` px per unit (Hugo stands about 81 units, Ida about 98 without a hat;
 * heightOf() tells), feet at y = 0, `flip` -1 mirrors, `hat` a costume (crown, bicorne, tophat,
 * kepi, cap, none), `coat` the colour of the side it plays. Returns its box in px.
 *
 * The cast is this preset's own. Hugo: short and round, a big bald head with a fringe of brown
 * hair round the back, a round rosy nose, a bushy walrus moustache, heavy brows, a barrel of a
 * coat and short legs in tall black boots. Ida: tall and thin, a long neck, an oval face with a
 * long pointed nose, thin arched brows and lashes, red lips, chestnut hair swept to one side and
 * a long braid tied with a red ribbon, a gold earring, a long fitted coat that flares to the
 * knee, thin legs and small boots. Either of them plays any country: the coat takes its colour
 * and the hat says who they are in this story.
 */
import { skeleton, BUILD, clamp, lerp, RAD, hash, drawingAt } from './rig.js';
import { PAL, path, poly, oval, circle, rgba, mix, shade, canvas, cached } from './craft.js';

export const CAST = {
  hugo: {
    name: 'Hugo', kind: 'hugo',
    build: { neck: 1.2, torso: 24.5, sw: 10.2, hw: 7.6, upper: 12.4, fore: 11.2, hand: 6.4, thigh: 12.6, shin: 11.6, ankle: 3, foot: 9.2 },
    head: { rx: 16.2, ry: 15.2, cy: 12.6 },
    skin: PAL.skin, hair: '#5b3a26', legs: '#3a3c46', boot: '#221e1c', coat: PAL.red,
    // at rest the near fist sits on his hip, the far arm hangs a little forward of the belly
    pose: { nSh: -38, nEl: 96, nHand: 'fist', nWr: 0, fSh: 18, fEl: 10, fHand: 'relax', look: 0.55, turn: 0.5 },
  },
  ida: {
    name: 'Ida', kind: 'ida',
    build: { neck: 5.4, torso: 26.5, sw: 7.4, hw: 5.6, upper: 14.6, fore: 13.4, hand: 5.8, thigh: 17.4, shin: 16.6, ankle: 2.8, foot: 7.8 },
    head: { rx: 12.4, ry: 15.4, cy: 13.4 },
    skin: '#e9b892', hair: '#7a3b22', legs: '#33313b', boot: '#2a2120', coat: PAL.blue,
    // at rest the hands are folded in front of her waist
    pose: { nSh: 20, nEl: 62, nHand: 'relax', nWr: 10, fSh: 8, fEl: 70, fHand: 'relax', look: 0.6, turn: 0.55 },
  },
};
export const castOf = who => (typeof who === 'string' ? CAST[who] || CAST.hugo : who);
export const buildOf = who => ({ ...BUILD, ...castOf(who).build });
/** The costumes: what a hat brings with it on the coat. */
export const HATS = ['crown', 'bicorne', 'tophat', 'kepi', 'cap', 'none'];
const TRIM = {
  crown: { buttons: true, sash: PAL.gold, ermine: true },
  bicorne: { buttons: true, epaulettes: true, belt: true, sash: '#f3ead6' },
  kepi: { buttons: true, epaulettes: true, belt: true },
  tophat: { lapels: true, shirt: true, tie: '#7a2b2b' },
  cap: { scarf: '#b8823a', patch: true },
  none: { buttons: true },
};
const MOUTH = '#4a1c16', TONGUE = '#e07a68', GOLD = PAL.brass, BLACK = '#25211f';

// ---------------------------------------------------------------- pieces

/**
 * A tapered piece along a polyline (shoulder, elbow, wrist), `w0` wide at the start and `w1` at
 * the end, with round ends: one cut of card per limb.
 */
function limb(pts, w0, w1) {
  const n = pts.length, L = [], R = [];
  const nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; };
  for (let i = 0; i < n; i++) {
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    let v;
    if (i === 0) v = nrm(pts[0], pts[1]);
    else if (i === n - 1) v = nrm(pts[n - 2], pts[n - 1]);
    else {
      const a = nrm(pts[i - 1], pts[i]), b = nrm(pts[i], pts[i + 1]), m = [a[0] + b[0], a[1] + b[1]], ml = Math.hypot(m[0], m[1]) || 1;
      const k = Math.min(1.6, 1 / Math.max(0.35, (m[0] * a[0] + m[1] * a[1]) / ml));
      v = [m[0] / ml * k, m[1] / ml * k];
    }
    L.push([pts[i][0] + v[0] * w, pts[i][1] + v[1] * w]);
    R.push([pts[i][0] - v[0] * w, pts[i][1] - v[1] * w]);
  }
  const P = new Path2D();
  P.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) P.lineTo(L[i][0], L[i][1]);
  const e = pts[n - 1], d1 = [e[0] - pts[n - 2][0], e[1] - pts[n - 2][1]], a1 = Math.atan2(d1[1], d1[0]);
  P.arc(e[0], e[1], w1 / 2, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
  for (let i = n - 1; i >= 0; i--) P.lineTo(R[i][0], R[i][1]);
  const s = pts[0], d0 = [pts[1][0] - s[0], pts[1][1] - s[1]], a0 = Math.atan2(d0[1], d0[0]);
  P.arc(s[0], s[1], w0 / 2, a0 - Math.PI / 2, a0 - Math.PI * 1.5, true);
  P.closePath();
  return P;
}
/** The hands in hand units (wrist at 0, fingers toward +y, thumb toward +x): paper mittens. */
function handShapes(kind) {
  switch (kind) {
    case 'fist': case 'hold':
      return { main: path([[-2.1, 0.3], [1.9, 0.3], [2.5, 2.6], [2.1, 4.9], [-1.8, 5.1], [-2.5, 2.7]]), lines: [[[-1.3, 3.4], [0.1, 3.8], [1.5, 3.3]]] };
    case 'point':
      return { main: path([[-2.1, 0.3], [1.9, 0.3], [2.4, 2.5], [2.0, 4.6], [-1.8, 4.8], [-2.5, 2.6]]), extra: path([[0.0, 3.4], [1.6, 3.3], [1.5, 9.4], [0.9, 10.0], [0.2, 9.5]]), lines: [] };
    case 'open':
      return { main: path([[-2.4, 0.2], [2.0, 0.2], [2.8, 3.6], [2.5, 7.2], [0.6, 8.2], [-1.6, 7.7], [-2.8, 3.8]]), extra: path([[1.4, 0.8], [4.4, 2.1], [4.6, 3.5], [2.2, 3.4]]), lines: [[[-0.9, 5.0], [-1.0, 7.4]], [[0.6, 5.2], [0.6, 7.9]]] };
    default:
      return { main: path([[-2.0, 0.2], [1.8, 0.2], [2.3, 3.0], [1.9, 5.8], [0, 6.8], [-1.7, 6.0], [-2.3, 3.2]]), extra: path([[1.2, 1.0], [3.4, 2.5], [3.2, 3.8], [1.6, 3.5]]), lines: [] };
  }
}

// ---------------------------------------------------------------- the figure

/** A puppet's offscreen sheet (one per name and slot), sized for `k`. */
function sheetOf(key, w, h) {
  const c = cached(`sheet:${key}`, () => canvas(w, h));
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  return c;
}
/** How tall a puppet stands without a hat, in units. */
export function heightOf(who) {
  const W = castOf(who), B = buildOf(W);
  return B.ankle + B.shin + B.thigh + B.torso + B.neck + W.head.cy + W.head.ry;
}
/** The units a hat adds on top. */
const HAT_H = { crown: 10, bicorne: 13, tophat: 22, kepi: 10, cap: 5, none: 0 };
export const hatHeight = hat => HAT_H[hat] ?? 0;

/**
 * Hand-placed: on every drawing (12 a second) each joint of a cut-out sits a hair differently,
 * as it does when an animator moves the pieces under the camera.
 */
function placed(P, seed, time) {
  const d = drawingAt(time, 12), j = (k, a) => (hash(seed, k, d) - 0.5) * 2 * a;
  return { ...P, nSh: P.nSh + j('ns', 0.9), nEl: P.nEl + j('ne', 1.2), fSh: P.fSh + j('fs', 0.9), fEl: P.fEl + j('fe', 1.2), tilt: P.tilt + j('t', 0.7), lean: P.lean + j('l', 0.35) };
}

/**
 * Draws a puppet in pose `P` (from perform() in rig.js) with its feet at (x, y) px, `k` px per
 * unit, `flip` -1 faces it left. `slot` keeps two puppets of the same name apart.
 */
export function drawPuppet(g, P0, who, { x = 0, y = 0, k = 6, flip = 1, time = 0, hat = 'none', coat = null, slot = 0, shadow = 1 } = {}) {
  const W = castOf(who), B = buildOf(W);
  const P = placed(P0, `${W.kind}:${slot}`, time);
  const J = skeleton(P, B);
  const hh = hatHeight(hat);
  // the sheet: the puppet is drawn on its own canvas, then laid on the map with its shadow
  const mw = 46, top = heightOf(who) + hh + 14, bot = 6;
  const sw = Math.ceil(2 * mw * k), shh = Math.ceil((top + bot) * k);
  const ox = Math.floor(x - mw * k), oy = Math.floor(y - top * k);
  const cv = sheetOf(`${W.kind}:${slot}`, sw, shh), p = cv.getContext('2d');
  p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, cv.width, cv.height);
  p.translate(x - ox, y - oy); p.scale(k * flip, k);
  p.lineJoin = 'round'; p.lineCap = 'round';
  // a hair of shadow under every piece, down and to the right on the page whichever way it faces
  const SH = [0.42, 0.55];
  const piece = (Q, f, { sh = true, edge = false } = {}) => {
    const m = sh ? p.getTransform().inverse() : null;
    if (sh) {
      p.save(); p.translate((m.a * SH[0] + m.c * SH[1]) * k, (m.b * SH[0] + m.d * SH[1]) * k);
      p.fillStyle = 'rgba(44, 26, 14, 0.3)'; p.fill(Q); p.restore();
    }
    p.fillStyle = f; p.fill(Q);
    if (sh && k >= 2.5) {
      // A sliver of exposed stock on the cut. Invert the part transform so the
      // light stays at page upper left even on rotated faces, hands and hats.
      const dx = (m.a + m.c) * k * .22, dy = (m.b + m.d) * k * .22;
      const strip = new Path2D(Q);
      strip.addPath(Q, { e: dx, f: dy });
      p.save(); p.clip(Q); p.fillStyle = 'rgba(255,244,204,.53)'; p.fill(strip, 'evenodd'); p.restore();
    }
    if (edge) { p.lineWidth = 0.22; p.strokeStyle = rgba(shade(f, 0.5), 0.5); p.stroke(Q); }
  };
  const line = (pts, w, col = BLACK, closed = false) => { p.lineWidth = w; p.strokeStyle = col; p.stroke(path(pts, closed)); };
  const coatCol = coat || W.coat, trim = TRIM[hat] || TRIM.none;
  const up = J.up, side = [-up[1], up[0]];
  const T = (s, h) => [J.pelvis[0] + side[0] * s + up[0] * h, J.pelvis[1] + side[1] * s + up[1] * h];
  const hugo = W.kind === 'hugo';

  // ------------------------------------------------ the arms (far one behind)
  const arm = (A, kind, far) => {
    const wA = hugo ? 5.4 : 4.4, wB = hugo ? 4.6 : 3.7;
    const col = far ? shade(coatCol, 0.18) : coatCol;
    piece(limb([A.s, A.e, A.w], wA, wB), col);
    // the cuff
    const dx = A.w[0] - A.e[0], dy = A.w[1] - A.e[1], d = Math.hypot(dx, dy) || 1;
    const c0 = [A.w[0] - dx / d * 2.2, A.w[1] - dy / d * 2.2];
    piece(limb([c0, A.w], wB + 0.6, wB + 0.6), far ? shade(cuffOf(coatCol, hat), 0.15) : cuffOf(coatCol, hat), { sh: false });
    if (trim.epaulettes && !far) epaulette(A.s, A.a1);
    hand(A.w, A.ah, kind, far);
  };
  const cuffOf = (c, h) => (h === 'crown' ? '#f6f0e2' : h === 'tophat' ? '#f6f0e2' : h === 'cap' ? shade(c, 0.3) : GOLD);
  const epaulette = (s, a) => {
    p.save(); p.translate(s[0], s[1]); p.rotate(-a * RAD * 0.25);
    piece(path([[-3.4, -1.4], [3.4, -1.4], [3.8, 0.6], [-3.8, 0.6]]), GOLD, { sh: true });
    for (let i = -3; i <= 3; i++) { p.fillStyle = shade(GOLD, 0.2); p.fillRect(i * 1.05 - 0.3, 0.4, 0.6, 1.6); }
    p.restore();
  };
  const hand = (at, angle, kind, far) => {
    if (kind === 'pocket') return;
    p.save();
    p.translate(at[0], at[1]); p.rotate(-angle * RAD);
    const s = B.hand / 6.6; p.scale(s, s);
    const H = handShapes(kind), col = far ? shade(W.skin, 0.1) : W.skin;
    if (H.extra && kind !== 'point') piece(H.extra, col);
    piece(H.main, col);
    if (H.extra && kind === 'point') piece(H.extra, col);
    p.lineWidth = 0.3; p.strokeStyle = rgba(shade(W.skin, 0.55), 0.8);
    for (const l of H.lines) p.stroke(path(l, false));
    p.restore();
  };
  arm(J.arms[1], P.fHand, true);

  // ------------------------------------------------ the legs and boots
  for (const i of [1, 0]) {
    const Lg = J.legs[i], far = i === 1;
    const legCol = far ? shade(W.legs, 0.2) : W.legs, bootCol = far ? shade(W.boot, 0.15) : W.boot;
    piece(limb([Lg.h, Lg.k, Lg.a], hugo ? 6.4 : 4.6, hugo ? 5.2 : 3.6), legCol);
    const b0 = [lerp(Lg.k[0], Lg.a[0], hugo ? 0.12 : 0.45), lerp(Lg.k[1], Lg.a[1], hugo ? 0.12 : 0.45)];
    piece(limb([b0, Lg.a], hugo ? 6.2 : 4.4, hugo ? 5.6 : 4.0), bootCol, { sh: false });
    // the foot
    const dx = Lg.toe[0] - Lg.heel[0], dy = Lg.toe[1] - Lg.heel[1], d = Math.hypot(dx, dy) || 1;
    const ax = dx / d, ay = dy / d, nx = ay, ny = -ax;
    const F = (u, v, c) => { const q = [Lg.heel[0] + ax * u + nx * v, Lg.heel[1] + ay * u + ny * v]; if (c) q.push(c); return q; };
    piece(path([F(-0.9, -0.2, 1), F(-1.1, 3.6), F(1.6, 4.8), F(d * 0.62, 3.2), F(d + 1.4, 2.4), F(d + 2.0, 0.8), F(d + 1.6, -0.2, 1)], true, 0.8), bootCol);
    p.fillStyle = rgba('#ffffff', 0.18); p.fill(oval(...F(d * 0.7, 2.2), 1.6, 0.5, Math.atan2(ay, ax) - 0.2));
    if (hugo) { p.fillStyle = rgba('#ffffff', 0.12); p.fill(limb([[b0[0] - 1.2, b0[1] + 1], [Lg.a[0] - 1.2, Lg.a[1] - 1]], 0.9, 0.7)); }
  }

  // ------------------------------------------------ the coat
  if (hugo) {
    const body = path([T(-8.6, 26.4), T(-11.6, 23.6), T(-13.4, 14.5), T(-13.8, 3.5), T(-12.6, -7.8, 1), T(13.2, -7.8, 1), T(15.6, 1.5), T(16.2, 10.5), T(13.6, 19.5), T(10.6, 24.6), T(7.4, 26.6)], true, 0.9);
    piece(body, coatCol);
    p.save(); p.clip(body);
    // a darker belly underneath
    p.fillStyle = rgba(shade(coatCol, 0.5), 0.14); p.fill(oval(...T(6, -6), 14, 6));
    if (trim.ermine) { piece(path([T(-12, 25), T(12, 25.5), T(13.6, 20.5), T(0, 18.6), T(-13, 20.5)]), '#f6f0e2'); for (const [s, h] of [[-8, 22.2], [-2, 21], [4, 21.4], [9.6, 22.6]]) { p.fillStyle = BLACK; p.fill(oval(...T(s, h), 0.6, 1.0)); } }
    if (trim.sash) piece(poly([T(-12.5, 22), T(-8.2, 23.8), T(15.5, 4.6), T(15.2, -0.6)]), trim.sash);
    if (trim.belt) { piece(poly([T(-14, 1.6), T(16.5, 1.6), T(16.5, -2.2), T(-14, -2.2)]), BLACK, { sh: true }); piece(oval(...T(11.6, -0.3), 2.3, 2.0), GOLD); }
    if (trim.lapels) { piece(poly([T(1.5, 25.5), T(9.8, 24.5), T(11.6, 10)]), '#f6f0e2'); piece(poly([T(3, 25), T(8.6, 24.2), T(6.6, 13.6)]), trim.tie || BLACK); piece(poly([T(-1, 25.6), T(5.4, 25.4), T(12.4, 9), T(7, 18)]), shade(coatCol, 0.3)); }
    if (trim.scarf) piece(path([T(-9, 25.8), T(9.5, 26.2), T(10.5, 22.6), T(-8.5, 22.2)]), trim.scarf);
    if (trim.patch) piece(path([T(-11, 8), T(-5.4, 8.4), T(-5.2, 2.6), T(-11.2, 2.2)]), shade(coatCol, 0.25));
    if (trim.buttons) for (const h of [20, 14.5, 9, 3.5]) piece(circle(...T(11.2 + (h < 12 ? 2.4 : 0), h), 1.05), GOLD);
    p.restore();
    // the collar
    piece(path([T(-6.2, 27.8), T(6.6, 27.8), T(7.4, 24.6), T(-6.8, 24.4)]), trim.ermine ? '#f6f0e2' : hat === 'tophat' ? '#f6f0e2' : cuffOf(coatCol, hat));
  } else {
    const body = path([T(-6.8, 26.8), T(-8.4, 24.2), T(-7.4, 15), T(-6.2, 6), T(-11.6, -14.6, 1), T(12.8, -14.6, 1), T(7.2, 6), T(8.2, 15.5), T(8.8, 24.2), T(6.6, 26.9)], true, 0.9);
    piece(body, coatCol);
    p.save(); p.clip(body);
    // the pleats of the skirt
    p.strokeStyle = rgba(shade(coatCol, 0.5), 0.45); p.lineWidth = 0.45;
    for (const s of [-4.5, 1.2, 6.6]) { p.beginPath(); p.moveTo(...T(s * 0.45, 2)); p.lineTo(...T(s, -14.2)); p.stroke(); }
    if (trim.ermine) piece(path([T(-8.6, 25.5), T(9, 25.5), T(9, 20.6), T(0, 19.6), T(-8.6, 20.6)]), '#f6f0e2');
    if (trim.sash) piece(poly([T(-8.6, 22.4), T(-5.4, 24.6), T(8.8, 5.6), T(8.2, 1.2)]), trim.sash);
    piece(poly([T(-7.2, 7.4), T(8.4, 7.4), T(8.4, 4.4), T(-7.2, 4.4)]), trim.belt ? BLACK : shade(coatCol, 0.35));
    if (trim.lapels) { piece(poly([T(0.8, 25.6), T(7.4, 24.8), T(7.8, 11)]), '#f6f0e2'); piece(poly([T(-0.6, 25.8), T(4.2, 25.6), T(8.6, 8), T(5.2, 17)]), shade(coatCol, 0.3)); }
    if (trim.scarf) piece(path([T(-7, 26.2), T(7.6, 26.4), T(8.2, 23), T(-6.6, 22.8)]), trim.scarf);
    if (trim.buttons) for (const h of [21.5, 17, 12.5]) piece(circle(...T(6.2, h), 0.8), GOLD, { sh: true });
    p.restore();
    // the collar: a white band at the neck
    piece(path([T(-4.4, 28.2), T(4.8, 28.2), T(5.4, 25.2), T(-4.8, 25)]), '#f6f0e2');
  }

  // ------------------------------------------------ the neck and head
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD;
  if (!hugo) piece(limb([J.neck, J.head], 4.6, 4.2), shade(W.skin, 0.12), { sh: false });
  p.save();
  p.translate(J.head[0], J.head[1]); p.rotate(ha); p.translate(0, -W.head.cy);
  drawHead(p, P, W, hat, coatCol, piece, line);
  p.restore();

  // ------------------------------------------------ the near arm in front
  arm(J.arms[0], P.nHand, false);

  // lay the sheet on the map with its shadow
  g.save();
  if (shadow) { g.shadowColor = 'rgba(38, 22, 12, 0.36)'; g.shadowBlur = 1.1 * k; g.shadowOffsetX = 1.1 * k; g.shadowOffsetY = 1.5 * k; }
  g.drawImage(cv, 0, 0, sw, shh, ox, oy, sw, shh);
  g.restore();
  const hgt = heightOf(who) + hh;
  return { x: x - (hugo ? 20 : 17) * k, y: y - hgt * k, w: (hugo ? 40 : 34) * k, h: hgt * k };
}

/**
 * The head in head units (the centre at 0, x toward the face, y down): the hair behind, the ears,
 * the head, the hair in front, then the replacement face (cheeks, eyes, brows, nose, moustache,
 * mouth) and the hat.
 */
function drawHead(p, P, W, hat, coatCol, piece, line) {
  const { rx, ry } = W.head, hugo = W.kind === 'hugo';
  const look = clamp(P.look ?? 0.6, 0, 1.1), sh = look * (hugo ? 3.4 : 2.8), nodY = (P.nod || 0) * 1.6;
  const skin = W.skin, dark = shade(skin, 0.16);
  // behind: Ida's braid, hanging down her back to a red ribbon
  if (!hugo) {
    const bx = -rx * 0.7 - sh * 0.3;
    for (let i = 6; i >= 0; i--) {
      const t = i / 6, x = bx - rx * 0.18 * t, y = ry * (0.15 + 1.75 * t), r = 3.6 - 1.3 * t;
      piece(oval(x, y, r * 0.95, r * 1.25, (i % 2 ? 0.35 : -0.35)), i % 2 ? W.hair : shade(W.hair, 0.12));
    }
    piece(path([[bx - rx * 0.18 - 2.6, ry * 1.98], [bx - rx * 0.18 + 2.6, ry * 1.98], [bx - rx * 0.18 + 1.6, ry * 2.25], [bx - rx * 0.18 - 1.8, ry * 2.24]]), PAL.red);
    piece(path([[-rx * 0.2, -ry * 1.0], [-rx * 0.98, -ry * 0.55], [-rx * 1.12, ry * 0.25], [-rx * 0.7, ry * 0.45], [-rx * 0.3, 0]]), W.hair);
  }
  // the near ear (the far one is behind the head)
  const ex = -rx * (0.92 - 0.25 * look) + 0.5, ey = hugo ? 1 : 0;
  piece(oval(ex, ey, hugo ? 3.4 : 2.4, hugo ? 4 : 3.2), dark);
  p.fillStyle = rgba(shade(skin, 0.4), 0.5); p.fill(oval(ex + 0.4, ey, 1.2, 2));
  if (!hugo) piece(circle(ex, ey + 3.4, 0.9), GOLD, { sh: false });
  // the head
  const headP = oval(0, 0, rx, ry);
  piece(headP, skin);
  p.save(); p.clip(headP);
  p.fillStyle = rgba(shade(skin, 0.35), 0.16); p.fill(oval(rx * 0.25, ry * 0.65, rx * 1.1, ry * 0.5));
  p.restore();
  // hair in front
  if (hugo) {
    // a fringe round the back of the bald head, the top shining
    piece(path([[-rx * 0.98, -2.5], [-rx * 0.86, -ry * 0.62], [-rx * 0.48, -ry * 0.9], [-rx * 0.2, -ry * 0.78], [-rx * 0.6, -ry * 0.36], [-rx * 0.66, 3.6], [-rx * 0.9, 4.8]]), W.hair);
    piece(path([[rx * 0.62, -ry * 0.55], [rx * 0.9, -ry * 0.3], [rx * 0.98, 0], [rx * 0.82, -ry * 0.12]]), W.hair, { sh: false });
    p.fillStyle = rgba('#ffffff', 0.35); p.fill(oval(-rx * 0.05, -ry * 0.68, rx * 0.3, ry * 0.1, -0.2));
  } else {
    // chestnut hair parted at the side, swept over the brow toward the face, over the ear
    piece(path([[-rx * 1.04, 3], [-rx * 1.06, -ry * 0.48], [-rx * 0.62, -ry * 0.97], [rx * 0.15, -ry * 1.05], [rx * 0.78, -ry * 0.72], [rx * 1.02, -ry * 0.3], [rx * 0.7, -ry * 0.36], [rx * 0.2, -ry * 0.48], [-rx * 0.3, -ry * 0.62], [-rx * 0.58, -ry * 0.4], [-rx * 0.7, 2.2]]), W.hair);
    p.strokeStyle = rgba(shade(W.hair, 0.45), 0.6); p.lineWidth = 0.45;
    p.stroke(path([[-rx * 0.55, -ry * 0.86], [rx * 0.05, -ry * 0.9], [rx * 0.7, -ry * 0.6]], false));
    p.stroke(path([[-rx * 0.8, -ry * 0.5], [-rx * 0.2, -ry * 0.75], [rx * 0.5, -ry * 0.62]], false));
  }
  drawFace(p, P, W, { sh, nodY, piece, line });
  drawHat(p, hat, W, coatCol, piece, look);
}

/** The replacement face. Every piece is chosen by the pose: no part bends. */
function drawFace(p, P, W, { sh, nodY, piece, line }) {
  const { rx, ry } = W.head, hugo = W.kind === 'hugo';
  const skin = W.skin;
  const eyeY = (hugo ? -1.6 : -2.2) + nodY, sp = hugo ? 5.4 : 4.4;
  const eyes = [[-sp + sh, eyeY, 0.92], [sp + sh * 1.1, eyeY, 1.0]];
  // the cheeks
  const blush = 0.42 + 0.5 * clamp(P.blush || 0);
  p.fillStyle = rgba(PAL.cheek, blush);
  for (const [x, , s] of eyes) p.fill(oval(x + (x < sh ? -1.4 : 1.2), eyeY + (hugo ? 5.4 : 5.2), (hugo ? 3.4 : 2.6) * s, (hugo ? 2.5 : 2.0) * s));
  // the eyes
  const kind = P.eyes || 'open', pop = clamp(P.pop || 0, 0, 1.5);
  const open = clamp(P.open ?? 1, 0, 1.4), erx = hugo ? 1.9 : 1.6, ery = hugo ? 2.6 : 2.4;
  const gx = clamp(P.gx || 0, -1, 1) * 0.6, gy = clamp(P.gy || 0, -1, 1) * 0.6;
  eyes.forEach(([x, y, s], i) => {
    const sgn = i ? 1 : -1;
    if (pop > 0.15 || (open > 1.15 && kind === 'open')) {
      // the big eyes of a start: a white with a small pupil
      const R = (hugo ? 3.6 : 3.2) * s * (1 + 0.35 * pop);
      piece(oval(x, y - 0.6, R, R * 1.12), '#fbf7ee');
      p.fillStyle = BLACK; p.fill(oval(x + gx * R * 0.4, y - 0.4 + gy * R * 0.4, R * 0.36 * (P.pupil ?? 1), R * 0.42 * (P.pupil ?? 1)));
      return;
    }
    if (kind === 'happy') { line([[x - erx * 1.2, y + 0.6], [x, y - 1.6], [x + erx * 1.2, y + 0.6]], 1.1); return; }
    if (kind === 'wince') { const d = -sgn; line([[x - d * erx * 1.2, y - 1.6], [x + d * erx, y], [x - d * erx * 1.2, y + 1.6]], 1.0); return; }
    if (kind === 'shut' || open < 0.25) { line([[x - erx * 1.15, y], [x, y + 0.7], [x + erx * 1.15, y]], 0.9); return; }
    const h = ery * s * Math.min(1, Math.max(0.35, open)) * (1 - 0.5 * clamp(P.lid || 0, 0, 0.8)), w = erx * s;
    p.fillStyle = BLACK; p.fill(oval(x + gx, y + gy + (ery - h) * 0.4, w, h));
    p.fillStyle = '#ffffff'; p.fill(circle(x + gx + w * 0.3, y + gy - h * 0.35, w * 0.32));
    if (!hugo) { p.lineWidth = 0.55; p.strokeStyle = BLACK; p.beginPath(); p.moveTo(x + sgn * w * 0.7, y - h * 0.6); p.lineTo(x + sgn * w * 1.6, y - h * 1.15); p.stroke(); }
  });
  // the brows: strips of card set by browIn / browOut (+ up)
  const bi = clamp(P.browIn || 0, -1.2, 1.2), bo = clamp(P.browOut || 0, -1.2, 1.2);
  eyes.forEach(([x, y, s], i) => {
    const sgn = i ? 1 : -1, len = (hugo ? 3.6 : 2.8) * s, by = y - (hugo ? 5.0 : 4.6) - 0.15 * (bi + bo);
    const inner = [x - sgn * len, by - bi * 1.5], outer = [x + sgn * len, by - bo * 1.5];
    const mid = [x, (inner[1] + outer[1]) / 2 - (hugo ? 0.5 : 0.9)];
    if (hugo) piece(limb([inner, mid, outer], 2.5, 2.0), W.hair);
    else { p.lineWidth = 1.15; p.strokeStyle = shade(W.hair, 0.25); p.stroke(path([inner, mid, outer], false)); }
  });
  // the nose
  const mx = sh * 1.15 + (hugo ? 0.8 : 1.2);
  if (hugo) piece(oval(mx + 1.2, eyeY + 4.4, 3.0, 2.6), mix(skin, PAL.cheek, 0.45));
  else piece(path([[mx - 1.2, eyeY + 0.2], [mx + 0.6, eyeY + 0.4], [mx + 5.6 + sh * 0.5, eyeY + 6.4, 1], [mx - 0.2, eyeY + 6.6]], true, 0.6), shade(skin, 0.08));
  // the mouth (a replacement piece), Hugo's under his moustache
  const my = eyeY + (hugo ? 9.6 : 9.4), mw = hugo ? 5.6 : 4.2;
  mouth(p, P.mouth || 'smile', mx + (hugo ? 1.0 : 0.4), my, mw, clamp(P.jaw || 0), piece, line, hugo);
  if (hugo) {
    const mo = path([[mx - 8.2, eyeY + 9.2], [mx - 6.2, eyeY + 5.8], [mx - 2, eyeY + 6.2], [mx + 1.2, eyeY + 5.2], [mx + 4.6, eyeY + 6], [mx + 9.2, eyeY + 5.8], [mx + 10.6, eyeY + 9.6], [mx + 6, eyeY + 8.8], [mx + 1.2, eyeY + 9.4], [mx - 3.4, eyeY + 8.6]], true, 0.9);
    piece(mo, W.hair);
    p.strokeStyle = rgba('#ffffff', 0.18); p.lineWidth = 0.35;
    p.stroke(path([[mx - 5.6, eyeY + 7.2], [mx - 1.4, eyeY + 7.0], [mx + 3.4, eyeY + 7.2], [mx + 7.6, eyeY + 7.4]], false));
  }
  // sweat
  if ((P.sweat || 0) > 0.3) {
    const x = rx * 0.72 + sh * 0.3, y = -ry * 0.46;
    piece(path([[x, y - 2.6, 1], [x + 1.3, y + 0.4], [x, y + 1.6], [x - 1.3, y + 0.4]]), '#a9d4e6');
  }
}

/** The mouths in head units: closed ones are strips of dark card, open ones a dark hole. */
function mouth(p, kind, mx, my, mw, jaw, piece, line0, hugo) {
  let line = line0;
  const w2 = mw / 2;
  const hole = (P, tongue = true, teeth = false) => {
    piece(P, MOUTH);
    p.save(); p.clip(P);
    if (tongue) { p.fillStyle = TONGUE; p.fill(oval(mx + mw * 0.08, my + mw * 0.55, mw * 0.4, mw * 0.32)); }
    if (teeth) { p.fillStyle = '#fbf7ee'; p.fillRect(mx - mw, my - mw, mw * 2, mw * 0.62); }
    p.restore();
  };
  const lw = hugo ? 1.05 : 0.95;
  if (!hugo) { const l0 = line; line = (pts, w) => l0(pts, w * 1.15, '#a3352b'); }
  switch (kind) {
    case 'smile': line([[mx - w2, my - 0.6], [mx, my + 0.9], [mx + w2, my - 0.7]], lw); return;
    case 'smirk': line([[mx - w2 * 0.8, my + 0.4], [mx + w2 * 0.2, my + 0.5], [mx + w2, my - 1.0]], lw); return;
    case 'set': line([[mx - w2 * 0.7, my + 0.3], [mx + w2 * 0.7, my + 0.1]], lw * 1.1); return;
    case 'grin': case 'laugh': {
      const d = (kind === 'laugh' ? 3.6 : 2.4) + 1.4 * jaw;
      hole(path([[mx - w2 * 1.1, my - 0.8, 1], [mx + w2 * 1.1, my - 0.9, 1], [mx + w2 * 0.45, my + d], [mx - w2 * 0.5, my + d * 0.92]], true, 0.8), true, kind === 'grin');
      return;
    }
    case 'o': hole(oval(mx, my + 0.6, 1.1 + 0.6 * jaw, 1.4 + 1.2 * jaw), false); return;
    case 'shout': hole(path([[mx - w2 * 0.75, my - 0.6], [mx + w2 * 0.75, my - 0.7], [mx + w2 * 0.4, my + 2.4 + 2.6 * jaw], [mx - w2 * 0.45, my + 2.2 + 2.6 * jaw]], true, 0.7)); return;
    case 'flat': line([[mx - w2 * 0.65, my + 0.2], [mx + w2 * 0.65, my + 0.2]], lw); return;
    case 'frown': line([[mx - w2 * 0.7, my + 1.2], [mx, my - 0.3], [mx + w2 * 0.7, my + 1.2]], lw); return;
    case 'wavy': line([[mx - w2 * 0.75, my + 0.4], [mx - w2 * 0.38, my - 0.4], [mx, my + 0.4], [mx + w2 * 0.38, my - 0.4], [mx + w2 * 0.75, my + 0.4]], lw * 0.9); return;
    case 'teeth': {
      const Q = path([[mx - w2 * 0.85, my - 0.6, 1], [mx + w2 * 0.85, my - 0.7, 1], [mx + w2 * 0.7, my + 1.6 + 1.2 * jaw, 1], [mx - w2 * 0.7, my + 1.6 + 1.2 * jaw, 1]], true);
      piece(Q, '#fbf7ee'); p.lineWidth = 0.35; p.strokeStyle = BLACK; p.stroke(Q);
      p.beginPath(); p.moveTo(mx - w2 * 0.8, my + 0.5 + 0.6 * jaw); p.lineTo(mx + w2 * 0.8, my + 0.5 + 0.6 * jaw); p.stroke();
      return;
    }
    // speech: the shapes for a, e, o and the shut mouth of a consonant
    case 'A': hole(path([[mx - w2 * 0.8, my - 0.6], [mx + w2 * 0.8, my - 0.7], [mx + w2 * 0.45, my + 1.6 + 2.6 * jaw], [mx - w2 * 0.5, my + 1.5 + 2.6 * jaw]], true, 0.8)); return;
    case 'E': hole(path([[mx - w2 * 1.0, my - 0.5], [mx + w2 * 1.0, my - 0.6], [mx + w2 * 0.6, my + 1.0 + 1.4 * jaw], [mx - w2 * 0.6, my + 1.0 + 1.4 * jaw]], true, 0.8), false, true); return;
    case 'O': hole(oval(mx, my + 0.7, 1.4 + 0.5 * jaw, 1.6 + 1.6 * jaw)); return;
    case 'M': line([[mx - w2 * 0.6, my + 0.2], [mx + w2 * 0.6, my + 0.1]], lw); return;
    default: line([[mx - w2, my - 0.6], [mx, my + 0.9], [mx + w2, my - 0.7]], lw);
  }
}

/** The hats, on top of the head (head units). */
function drawHat(p, hat, W, coatCol, piece, look) {
  const { rx, ry } = W.head, hugo = W.kind === 'hugo';
  const top = -ry;
  switch (hat) {
    case 'crown': {
      const w = rx * (hugo ? 0.72 : 0.78), b = top + (hugo ? 3.2 : 4.6), h = hugo ? 10.5 : 9.5;
      p.save(); p.translate(0, b); p.rotate(hugo ? -0.1 : 0.06);
      const pts = [[-w, 0, 1], [w, 0, 1], [w * 1.08, -h, 1], [w * 0.5, -h * 0.45, 1], [0, -h * 1.12, 1], [-w * 0.5, -h * 0.45, 1], [-w * 1.08, -h, 1]];
      piece(poly(pts), GOLD);
      piece(poly([[-w, 0], [w, 0], [w * 1.02, -2.6], [-w * 1.02, -2.6]]), shade(GOLD, 0.18), { sh: false });
      for (const [x, y, c] of [[-w * 0.55, -1.3, PAL.red], [0, -1.3, PAL.blue], [w * 0.55, -1.3, PAL.red]]) piece(circle(x, y, 1.0), c, { sh: false });
      for (const [x, y] of [[-w * 1.08, -h], [0, -h * 1.12], [w * 1.08, -h]]) piece(circle(x, y, 1.1), '#f6f0e2', { sh: false });
      p.restore();
      return;
    }
    case 'bicorne': {
      const w = rx * 1.25, b = top + 5.2;
      p.save(); p.translate(rx * 0.05, b); p.rotate(-0.04);
      const P = path([[-w, 1.2, 1], [-w * 0.55, -6.4], [0, -11.6], [w * 0.55, -6.4], [w, 1.2, 1], [0, -0.2]], true, 0.9);
      piece(P, BLACK);
      p.lineWidth = 0.7; p.strokeStyle = GOLD; p.stroke(path([[-w * 0.92, 0.6], [-w * 0.5, -5.8], [0, -10.8], [w * 0.5, -5.8], [w * 0.92, 0.6]], false, 0.9));
      piece(circle(w * 0.08 + look * 2, -6.4, 3.4), '#f6f0e2');
      piece(circle(w * 0.08 + look * 2, -6.4, 2.3), coatCol, { sh: false });
      piece(circle(w * 0.08 + look * 2, -6.4, 1.0), '#f6f0e2', { sh: false });
      p.restore();
      return;
    }
    case 'tophat': {
      const w = rx * 0.66, b = top + 4.4, h = 20;
      p.save(); p.translate(rx * 0.06, b); p.rotate(hugo ? 0.06 : -0.05);
      piece(path([[-w * 0.92, -1, 1], [w * 0.92, -1, 1], [w * 1.04, -h, 1], [-w * 1.04, -h, 1]], true), BLACK);
      piece(poly([[-w * 0.94, -1.2], [w * 0.94, -1.2], [w * 0.96, -4.6], [-w * 0.96, -4.6]]), shade(coatCol, 0.25), { sh: false });
      piece(oval(0, -0.4, w * 1.6, 1.8), BLACK);
      p.fillStyle = rgba('#ffffff', 0.14); p.fillRect(-w * 0.6, -h + 1.4, w * 0.24, h - 7);
      p.restore();
      return;
    }
    case 'kepi': {
      const w = rx * 0.74, b = top + 4.6;
      p.save(); p.translate(rx * 0.04, b); p.rotate(0.1);
      piece(poly([[-w, 0], [w * 0.9, 0], [w * 0.76, -9.2], [-w * 0.82, -10]]), coatCol);
      piece(poly([[-w, 0], [w * 0.9, 0], [w * 0.86, -3], [-w * 0.98, -3]]), BLACK, { sh: false });
      piece(path([[w * 0.5, -0.4, 1], [w * 1.55, 0.6], [w * 1.2, 2], [w * 0.4, 1.4, 1]], true), BLACK);
      p.strokeStyle = GOLD; p.lineWidth = 0.5; p.beginPath(); p.moveTo(-w * 0.8, -9.6); p.lineTo(w * 0.76, -8.9); p.stroke();
      p.restore();
      return;
    }
    case 'cap': {
      const w = rx * 1.0, b = top + 6.2;
      p.save(); p.translate(rx * 0.04, b); p.rotate(0.05);
      piece(path([[-w, 0.6, 1], [-w * 0.8, -5], [0, -7.4], [w * 0.8, -5.2], [w * 1.04, -0.4]], true, 0.9), '#8a6a4a');
      piece(path([[w * 0.2, -0.6, 1], [w * 1.42, 0.2], [w * 1.3, 2.0], [w * 0.2, 1.4, 1]], true), '#6a4f36');
      p.strokeStyle = rgba('#000000', 0.18); p.lineWidth = 0.35;
      for (let i = -3; i <= 3; i++) { p.beginPath(); p.moveTo(i * w * 0.24, -6.4); p.lineTo(i * w * 0.3, 0); p.stroke(); }
      p.restore();
      return;
    }
    default:
  }
}

/** Where a puppet's face is (px): the centre of the head, its radius and the top of the head (with the hat). */
export function faceOf(P, who, { x = 0, y = 0, k = 6, flip = 1, hat = 'none' } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD;
  const cx = J.head[0] + Math.sin(ha) * W.head.cy, cy = J.head[1] - Math.cos(ha) * W.head.cy;
  return { x: x + cx * k * flip, y: y + cy * k, r: W.head.rx * k, top: y + (cy - W.head.ry - hatHeight(hat)) * k, mouth: [x + (cx + 2) * k * flip, y + (cy + 8) * k] };
}
/** Where the tip of the pointing finger is (px). */
export function tipOf(P, who, { x = 0, y = 0, k = 6, flip = 1, arm = 'far' } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const A = J.arms[arm === 'far' ? 1 : 0], a = A.ah * RAD, s = B.hand / 6.6;
  const lx = 0.9 * s, ly = 9.8 * s;
  const px = A.w[0] + lx * Math.cos(-a) - ly * Math.sin(-a), py = A.w[1] + lx * Math.sin(-a) + ly * Math.cos(-a);
  return { x: x + px * k * flip, y: y + py * k };
}
