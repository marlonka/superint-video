/**
 * The cast of scifi-toon, drawn on the rig in rig.js the way a TV sitcom cartoon draws its
 * stars: big heads, bulging eyes with small pupils that sit on the outline of the head, noodle
 * limbs that bend softly at the elbow and the knee, four-finger hands, everything in flat colour
 * with one shadow tone inside a thick ink line.
 *
 *   drawToon(g, pose, who, { x, y, k, flip, time, ground, shadow })
 *
 * `who` is a CAST entry or its name, `k` px per unit (Orla stands about 88 units, Bix about 62;
 * heightOf() tells), feet at y = 0, `flip` -1 mirrors. A soft shadow lies under the feet on
 * `ground`. Returns the figure's bounding box in px.
 *
 * The cast is this preset's own. Orla, a young space mechanic: a cloud of magenta curls, freckles,
 * a tangerine jumpsuit with a planet patch and a belt, violet boots, and a gizmo she pulls from
 * the belt. Bix, a small teal alien shaped like a gumdrop: two frog eyes on top that shoot up on
 * stalks when he is shocked, two antennae with glowing tips, spots, a pale belly, one tooth.
 */
import { skeleton, BUILD, clamp, lerp, TAU, RAD } from './rig.js';
import { PAL, path, poly, oval, circle, ink, cel, rgba, mix, shade, glow, rounded } from './toon.js';

const SKIN = '#b9784a';
export const CAST = {
  orla: {
    name: 'Orla', kind: 'human',
    build: { head: 15, neck: 3, torso: 21, sw: 7.4, hw: 5.2, upper: 12.5, fore: 11.5, hand: 6.2, thigh: 13.5, shin: 13, ankle: 3, foot: 8.4 },
    face: { unit: 14.5, eyeX: 0.33, eyeY: -0.12, eyeRx: 0.3, eyeRy: 0.36, mouthY: 0.5, mouthW: 0.46 },
    skin: SKIN, suit: PAL.tang, boot: PAL.violet, hair: PAL.magenta, arm: [4.4, 3.5], leg: 5,
    // at rest the near fist sits on her hip, the elbow out: a mechanic who knows what she is doing
    pose: { nSh: -40, nEl: 80, nHand: 'fist', nWr: 10 },
  },
  bix: {
    name: 'Bix', kind: 'alien',
    build: { head: 10, neck: 0.5, torso: 13, sw: 10.5, hw: 5.6, upper: 8, fore: 7.6, hand: 5.6, thigh: 7.5, shin: 7, ankle: 2.5, foot: 7.6 },
    face: { unit: 11, eyeX: 0.46, eyeY: -0.95, eyeRx: 0.4, eyeRy: 0.44, mouthY: 0.32, mouthW: 0.95 },
    skin: '#2cc5c3', belly: '#bdf4ea', spot: '#1d9aa5', arm: [3.5, 3.5], leg: 4.6,
    // at rest his arms hang a little out from his sides
    pose: { nSh: -22, nEl: 30, fSh: 16, fEl: 26 },
  },
};
export const castOf = who => (typeof who === 'string' ? CAST[who] || CAST.orla : who);
export const buildOf = who => ({ ...BUILD, ...castOf(who).build });

// ---------------------------------------------------------------- hands and feet

/** One finger or thumb: a capsule from a to b, radius r. */
function capsule(a, b, r) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d * r, ny = dx / d * r, an = Math.atan2(dy, dx);
  const P = new Path2D();
  P.moveTo(a[0] + nx, a[1] + ny); P.lineTo(b[0] + nx, b[1] + ny);
  P.arc(b[0], b[1], r, an + Math.PI / 2, an - Math.PI / 2, true);
  P.lineTo(a[0] - nx, a[1] - ny);
  P.arc(a[0], a[1], r, an - Math.PI / 2, an + Math.PI / 2, true);
  P.closePath();
  return P;
}
/** The parts of a hand in hand units (the wrist at 0, fingers toward +y, thumb toward +x). */
function handShapes(kind, three) {
  const palm = oval(0, 2.6, 2.3, 2.3);
  if (kind === 'fist' || kind === 'hold') return [oval(0, 2.9, 2.6, 2.5), capsule([1.8, 2.3], [0.4, 3.9], 0.85)];
  if (kind === 'point') return [oval(-0.3, 2.9, 2.4, 2.3), capsule([1.0, 3.6], [1.2, 8.0], 0.85), capsule([1.9, 1.9], [2.6, 3.8], 0.8)];
  if (kind === 'open') return three
    ? [palm, capsule([-1.1, 3.8], [-2.4, 6.6], 0.9), capsule([0.5, 4.2], [0.9, 7.2], 0.9), capsule([1.9, 2.1], [3.8, 3.0], 0.85)]
    : [palm, capsule([-1.3, 3.7], [-2.7, 6.5], 0.85), capsule([-0.1, 4.1], [-0.2, 7.3], 0.88), capsule([1.1, 3.9], [2.1, 6.9], 0.85), capsule([1.8, 2.0], [3.8, 2.9], 0.8)];
  return three
    ? [palm, capsule([-0.9, 3.8], [-1.2, 6.2], 0.9), capsule([0.7, 3.9], [1.0, 6.3], 0.9), capsule([1.8, 2.0], [2.8, 4.0], 0.85)]
    : [palm, capsule([-1.2, 3.6], [-1.5, 6.1], 0.86), capsule([0, 3.9], [0.1, 6.6], 0.88), capsule([1.2, 3.6], [1.5, 6.0], 0.86), capsule([1.8, 2.0], [2.9, 4.0], 0.8)];
}
/** A hand at the wrist `at`, along the arm's hand angle (rig degrees); `hold` grips the gizmo. */
export function hand(g, at, angle, kind, size, lw, col, { three = false, gizmo = false, time = 0 } = {}) {
  g.save();
  g.translate(at[0], at[1]); g.rotate(-angle * RAD); g.scale(size / 6.6, size / 6.6);
  const L = lw * 6.6 / size;
  if (kind === 'hold' && gizmo) drawGizmo(g, L, time);
  const parts = handShapes(kind === 'pocket' ? 'relax' : kind, three);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = PAL.ink; g.lineWidth = L * 2;
  for (const P of parts) g.stroke(P);
  g.fillStyle = col;
  for (const P of parts) g.fill(P);
  g.restore();
}
/** Orla's gizmo, held in the fist: a stubby handset with a dial, a lamp and an aerial with a bead. */
function drawGizmo(g, L, time) {
  const lit = Math.floor(time * 8 + 1e-6) % 2;
  ink(g, rounded(-2.4, 3.2, 4.8, 7.6, 1.4), { f: PAL.steel, lw: L });
  ink(g, rounded(-1.6, 4.4, 3.2, 2.6, 0.6), { f: PAL.screen, lw: L * 0.7 });
  g.strokeStyle = PAL.cyan; g.lineWidth = L * 0.6; g.beginPath(); g.moveTo(-1.1, 5.9); g.lineTo(-0.4, 5.1); g.lineTo(0.3, 6.1); g.lineTo(1.0, 5.2); g.stroke();
  ink(g, circle(0, 8.6, 0.9), { f: lit ? PAL.magenta : PAL.pink, lw: L * 0.7 });
  g.strokeStyle = PAL.ink; g.lineWidth = L * 0.8; g.beginPath(); g.moveTo(1.4, 10.6); g.lineTo(2.2, 14.2); g.stroke();
  ink(g, circle(2.3, 14.6, 0.75), { f: PAL.sun, lw: L * 0.7 });
}
/** A limb from a through b to c: an inked tube of width w in colour col, soft at the joint. */
// Hold a clean band of shadow on the lower-right of moving limbs. Two
// round offset strokes stay inside the silhouette, including a bent elbow.
function tubePaint(g, P, w, col, lw) {
  g.strokeStyle = PAL.ink; g.lineWidth = w + 2 * lw; g.stroke(P);
  g.strokeStyle = shade(col, .29); g.lineWidth = w; g.stroke(P);
  g.save();
  g.translate(-.063 * w, -.1 * w);
  g.strokeStyle = col; g.lineWidth = .76 * w; g.stroke(P);
  g.restore();
}
function limb(g, a, b, c, w, col, lw) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const P = new Path2D(); P.moveTo(a[0], a[1]); P.quadraticCurveTo(b[0] + (b[0] - (a[0] + c[0]) / 2) * 0.15, b[1] + (b[1] - (a[1] + c[1]) / 2) * 0.15, c[0], c[1]);
  tubePaint(g, P, w, col, lw);
}
/** An arm in two colours (sleeve to the elbow, then skin), with a rolled cuff at the elbow. */
function arm2(g, A, W, lw) {
  const [wu, wf] = W.arm;
  if (W.kind === 'human') {
    g.lineCap = 'round';
    const forearm = new Path2D(), sleeve = new Path2D();
    forearm.moveTo(...A.e); forearm.lineTo(...A.w);
    sleeve.moveTo(...A.s); sleeve.lineTo(...A.e);
    tubePaint(g, forearm, wf, W.skin, lw);
    tubePaint(g, sleeve, wu, W.suit, lw);
    // the rolled cuff
    const dx = A.e[0] - A.s[0], dy = A.e[1] - A.s[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const c0 = [A.e[0] - ux * 1.6, A.e[1] - uy * 1.6];
    g.strokeStyle = PAL.ink; g.lineWidth = wu + 1.6 + 2 * lw; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(c0[0] - ux * 1.2, c0[1] - uy * 1.2); g.lineTo(c0[0] + ux * 1.2, c0[1] + uy * 1.2); g.stroke();
    g.strokeStyle = shade(W.suit, 0.18); g.lineWidth = wu + 1.6;
    g.beginPath(); g.moveTo(c0[0] - ux * 1.2 + ux * lw, c0[1] - uy * 1.2 + uy * lw); g.lineTo(c0[0] + ux * 1.2 - ux * lw, c0[1] + uy * 1.2 - uy * lw); g.stroke();
    g.lineCap = 'round';
  } else limb(g, A.s, A.e, A.w, wu, W.skin, lw);
}
/** Orla's boot: chunky, with a pale cuff stripe and a thick sole. */
function boot(g, Lg, W, lw) {
  const dx = Lg.toe[0] - Lg.heel[0], dy = Lg.toe[1] - Lg.heel[1], d = Math.hypot(dx, dy) || 1;
  const ax = dx / d, ay = dy / d, nx = ay, ny = -ax;
  const F = (u, v, c) => { const p = [Lg.heel[0] + ax * u + nx * v, Lg.heel[1] + ay * u + ny * v]; if (c) p.push(c); return p; };
  const L = d;
  const P = path([F(-1.6, -0.4, 1), F(-1.8, 3.4), F(-0.8, 6.6, 1), F(L * 0.42, 6.6, 1), F(L * 0.55, 4.6), F(L + 1.6, 3.6), F(L + 2.4, 1.2), F(L + 1.8, -0.4, 1)], true, 0.8);
  ink(g, P, { f: W.boot, lw });
  ink(g, poly([F(-1.7, -0.4), F(L + 1.9, -0.4), F(L + 2.1, 1.0), F(-1.8, 1.0)]), { f: PAL.ink, l: PAL.ink, lw: lw * 0.6 });
  g.strokeStyle = PAL.lilac; g.lineWidth = 1.3;
  const a = F(-0.9, 5.0), b = F(L * 0.42 - 0.2, 5.0);
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  g.fillStyle = rgba(PAL.paper, 0.55); g.fill(oval(...F(L * 0.95, 3.2), 1.5, 0.7, Math.atan2(ay, ax) - 0.2));
}
/** Bix's foot: a round pad with three toes. */
function pad(g, Lg, W, lw) {
  const dx = Lg.toe[0] - Lg.heel[0], dy = Lg.toe[1] - Lg.heel[1], d = Math.hypot(dx, dy) || 1;
  const ax = dx / d, ay = dy / d, nx = ay, ny = -ax;
  const F = (u, v) => [Lg.heel[0] + ax * u + nx * v, Lg.heel[1] + ay * u + ny * v];
  const parts = [oval(...F(d * 0.45, 2.0), d * 0.62, 2.4, Math.atan2(ay, ax)), circle(...F(d + 0.6, 1.2), 1.4), circle(...F(d - 0.6, 3.2), 1.35), circle(...F(d + 1.2, -0.3), 1.2)];
  g.strokeStyle = PAL.ink; g.lineWidth = lw * 2;
  for (const P of parts) g.stroke(P);
  g.fillStyle = W.skin;
  for (const P of parts) g.fill(P);
}

// ---------------------------------------------------------------- the face

const MOUTH = '#4a1238', TONGUE = '#ff6f9e';

/** An eye: white, a small pupil with a shine, the lid in the skin colour; shut and happy as arcs. */
function eye(g, cx, cy, rx, ry, P, { lw, skin, sgn }) {
  const kind = P.eyes || 'open', open = (P.pop || 0) > 0.15 ? Math.max(1.05, P.open ?? 1) : clamp(P.open ?? 1, 0, 1.45);
  g.strokeStyle = PAL.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'happy') {
    g.lineWidth = lw * 1.8;
    g.beginPath(); g.moveTo(cx - rx * 0.85, cy + ry * 0.15); g.quadraticCurveTo(cx, cy - ry * 0.85, cx + rx * 0.85, cy + ry * 0.15); g.stroke();
    return;
  }
  if (kind === 'wince') {
    g.lineWidth = lw * 1.8; const d = -sgn;
    g.beginPath(); g.moveTo(cx - d * rx * 0.8, cy - ry * 0.45); g.lineTo(cx + d * rx * 0.7, cy); g.lineTo(cx - d * rx * 0.8, cy + ry * 0.45); g.stroke();
    return;
  }
  if (kind === 'shut' || open < 0.15) {
    // the lid shut over the bulge: the eye keeps its shape, a line across it
    ink(g, oval(cx, cy, rx, ry), { f: skin, lw: lw * 1.2 });
    g.lineWidth = lw * 1.4; g.beginPath(); g.moveTo(cx - rx * 0.9, cy + ry * 0.12); g.quadraticCurveTo(cx, cy + ry * 0.45, cx + rx * 0.9, cy + ry * 0.12); g.stroke();
    return;
  }
  const h = ry * Math.min(1.35, Math.max(0.6, open)), yc = cy + (ry - h) * 0.4;
  const Eo = oval(cx, yc, rx, h);
  g.fillStyle = PAL.paper; g.fill(Eo);
  g.save(); g.clip(Eo);
  g.fillStyle = rgba('#8f7ccf', 0.28); g.fill(oval(cx + rx * 0.25, yc + h * 0.3, rx, h));
  const ps = (P.pupil ?? 1) * (1 - 0.35 * clamp(P.pop || 0));
  const px = cx + clamp(P.gx || 0, -1, 1) * rx * 0.45 + sgn * rx * 0.06, py = yc + clamp(P.gy || 0, -1, 1) * h * 0.42 + h * 0.05;
  const pr = Math.min(rx, h) * 0.3 * ps;
  g.fillStyle = PAL.ink; g.fill(circle(px, py, pr));
  g.fillStyle = PAL.paper; g.fill(circle(px - pr * 0.35, py - pr * 0.4, pr * 0.32));
  const lid = clamp(P.lid ?? 0, -0.3, 1);
  if (lid > 0.05) {
    const ly = yc - h + 2 * h * lid * 0.85;
    g.fillStyle = skin; g.fillRect(cx - rx * 1.5, yc - h * 1.5, rx * 3, ly - (yc - h * 1.5));
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 1.1;
    g.beginPath(); g.moveTo(cx - rx * 1.2, ly); g.lineTo(cx + rx * 1.2, ly); g.stroke();
  }
  g.restore();
  g.strokeStyle = PAL.ink; g.lineWidth = lw * 1.25; g.stroke(Eo);
}

/** The mouths, in face units: the speech shapes A, E, O, M and the faces of rig.js. */
function mouthShape(g, kind, mx, my, mw, jaw, lw, { tooth = false } = {}) {
  g.strokeStyle = PAL.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (pts, w = 1.4) => { g.lineWidth = lw * w; g.stroke(path(pts, false)); };
  const hole = (P, tongue = true, teeth = false) => {
    g.fillStyle = MOUTH; g.fill(P);
    g.save(); g.clip(P);
    if (tongue) { g.fillStyle = TONGUE; g.fill(oval(mx + mw * 0.08, my + mw * 0.55, mw * 0.36, mw * 0.32)); }
    if (teeth) { g.fillStyle = PAL.paper; g.fillRect(mx - mw, my - mw, mw * 2, mw * 0.95); }
    g.restore();
    if (tooth) { g.fillStyle = PAL.paper; g.fill(poly([[mx - mw * 0.2, my - 0.06], [mx - mw * 0.02, my - 0.06], [mx - mw * 0.11, my + 0.07]])); }
    g.lineWidth = lw * 1.2; g.strokeStyle = PAL.ink; g.stroke(P);
  };
  const w2 = mw / 2;
  switch (kind) {
    case 'smile':
      line([[mx - w2, my - 0.06], [mx, my + 0.1], [mx + w2, my - 0.06]]);
      if (tooth) { g.fillStyle = PAL.paper; ink(g, poly([[mx - w2 * 0.34, my + 0.045], [mx - w2 * 0.08, my + 0.075], [mx - w2 * 0.2, my + 0.17]]), { f: PAL.paper, lw: lw * 0.8 }); }
      return;
    case 'grin': case 'laugh': {
      const d = (kind === 'laugh' ? 0.3 : 0.2) + 0.12 * jaw, ww = kind === 'laugh' ? w2 * 1.05 : w2;
      hole(path([[mx - ww, my - 0.07, 1], [mx, my - 0.03], [mx + ww, my - 0.07, 1], [mx + ww * 0.55, my + d * 0.8], [mx, my + d], [mx - ww * 0.55, my + d * 0.8]], true, 0.9), true, kind === 'grin' && !tooth);
      return;
    }
    case 'o': hole(oval(mx, my + 0.05, 0.075 + 0.04 * jaw, 0.085 + 0.07 * jaw), false); return;
    case 'shout': hole(oval(mx, my + 0.12, w2 * 0.7, 0.13 + 0.22 * jaw)); return;
    case 'flat': line([[mx - w2 * 0.55, my + 0.02], [mx + w2 * 0.55, my + 0.02]]); return;
    case 'frown': line([[mx - w2 * 0.65, my + 0.1], [mx, my - 0.02], [mx + w2 * 0.65, my + 0.1]]); return;
    case 'wavy': line([[mx - w2 * 0.7, my + 0.03], [mx - w2 * 0.35, my - 0.03], [mx, my + 0.03], [mx + w2 * 0.35, my - 0.03], [mx + w2 * 0.7, my + 0.03]], 1.3); return;
    case 'teeth': {
      const P = path([[mx - w2 * 0.75, my - 0.05, 1], [mx + w2 * 0.75, my - 0.05, 1], [mx + w2 * 0.7, my + 0.1 + 0.08 * jaw, 1], [mx - w2 * 0.7, my + 0.1 + 0.08 * jaw, 1]], true, 0.5);
      ink(g, P, { f: PAL.paper, lw: lw * 1.2 });
      g.lineWidth = lw * 0.7;
      g.beginPath(); g.moveTo(mx - w2 * 0.72, my + 0.025 + 0.04 * jaw); g.lineTo(mx + w2 * 0.72, my + 0.025 + 0.04 * jaw); g.stroke();
      return;
    }
    case 'set': line([[mx - w2 * 0.55, my + 0.05], [mx - w2 * 0.4, my + 0.01], [mx + w2 * 0.4, my + 0.01], [mx + w2 * 0.55, my + 0.05]]); return;
    case 'smirk': line([[mx - w2 * 0.5, my + 0.03], [mx + w2 * 0.1, my + 0.05], [mx + w2 * 0.6, my - 0.08]]); return;
    case 'A': hole(path([[mx - w2 * 0.7, my - 0.04], [mx, my - 0.07], [mx + w2 * 0.7, my - 0.04], [mx + w2 * 0.45, my + 0.06 + 0.17 * jaw], [mx - w2 * 0.45, my + 0.06 + 0.17 * jaw]], true, 0.9)); return;
    case 'E': hole(path([[mx - w2 * 0.85, my - 0.04], [mx, my - 0.05], [mx + w2 * 0.85, my - 0.04], [mx + w2 * 0.5, my + 0.05 + 0.1 * jaw], [mx - w2 * 0.5, my + 0.05 + 0.1 * jaw]], true, 0.9), true, !tooth); return;
    case 'O': hole(oval(mx, my + 0.04, w2 * 0.34, 0.08 + 0.1 * jaw)); return;
    case 'M': default:
      line([[mx - w2 * 0.5, my], [mx, my + 0.04], [mx + w2 * 0.5, my]]);
  }
}

/** Brows: short thick strokes, the inner end raised by browIn, the outer by browOut. */
function brows(g, eyes, ey, ry, P, lw, col) {
  g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = lw * 2.4;
  for (const e of eyes) {
    const by = ey - ry * 1.22 - 0.03, inner = [e.cx - e.sgn * e.rx * 0.6, by - 0.14 * (P.browIn || 0)], outer = [e.cx + e.sgn * e.rx * 0.85, by + 0.03 - 0.12 * (P.browOut || 0)];
    const mid = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - 0.05];
    g.beginPath(); g.moveTo(inner[0], inner[1]); g.quadraticCurveTo(mid[0], mid[1], outer[0], outer[1]); g.stroke();
  }
}
/** Sweat drops flying off the far side of the head (face units). */
function sweat(g, P, shift, lw, x0 = 0.95, y0 = -0.55) {
  if ((P.sweat || 0) <= 0.4) return;
  for (const [dx, dy, s] of [[x0, y0, 0.12], [x0 + 0.18, y0 + 0.3, 0.09]]) {
    const x = dx + shift, y = dy;
    ink(g, path([[x, y - s * 1.9, 1], [x + s, y], [x, y + s], [x - s, y]], true, 1), { f: PAL.cyan, lw: lw * 1.0 });
  }
}

// ---------------------------------------------------------------- Orla

/** A cloud of curls round (cx, cy): bumps on an ellipse from angle a0 to a1. */
function curls(cx, cy, rx, ry, a0, a1, n, bump, close = null) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n), b = i % 2 ? 1 + bump : 1;
    pts.push([cx + Math.cos(a) * rx * b, cy + Math.sin(a) * ry * b]);
  }
  if (close) pts.push(...close);
  return path(pts, true, 1);
}

function orla(g, J, P, W, B, lw, frame, time) {
  const { T, Hf } = frame, Lt = B.torso, R = W.face.unit, look = clamp(P.look ?? 0.7, 0, 1.2);
  // the torso: a rounded jumpsuit with a collar, a planet patch and a belt
  const body = path([T(-W.build.hw - 1.2, -1.6, 1), T(-6.8, Lt * 0.55), T(-6.4, Lt - 0.4, 1), T(6.6, Lt - 0.4, 1), T(7.2, Lt * 0.55), T(W.build.hw + 1.4, -1.6, 1), T(0, -3.2)], true, 0.85);
  cel(g, body, { f: W.suit, s: shade(W.suit), so: [-2.6, -1.6], lw });
  // the collar: a V of the darker tone, the neck in it
  ink(g, path([T(-3.6, Lt - 0.2, 1), T(0, Lt - 4.6, 1), T(3.8, Lt - 0.2, 1)], false), { l: PAL.ink, lw: lw * 0.8 });
  ink(g, path([T(-4.4, Lt + 0.2, 1), T(-1.4, Lt - 2.6), T(-3.8, Lt - 4.4, 1)], true, 0.6), { f: shade(W.suit, 0.16), lw: lw * 0.8 });
  ink(g, path([T(4.6, Lt + 0.2, 1), T(1.6, Lt - 2.6), T(4.0, Lt - 4.4, 1)], true, 0.6), { f: shade(W.suit, 0.16), lw: lw * 0.8 });
  // the patch: a little cyan planet with a ring
  const pc = T(3.2, Lt * 0.6);
  ink(g, circle(pc[0], pc[1], 2.4), { f: PAL.night, lw: lw * 0.8 });
  ink(g, circle(pc[0], pc[1], 1.25), { f: PAL.cyan, l: null });
  g.strokeStyle = PAL.sun; g.lineWidth = 0.5; g.beginPath(); g.ellipse(pc[0], pc[1], 2.0, 0.6, -0.3, 0, TAU); g.stroke();
  // the belt with a pouch and a buckle
  const b0 = Lt * 0.12;
  ink(g, path([T(-W.build.hw - 1.4, b0 - 1.2, 1), T(W.build.hw + 1.6, b0 - 1.2, 1), T(W.build.hw + 1.4, b0 + 1.4, 1), T(-W.build.hw - 1.2, b0 + 1.4, 1)], true, 0.5), { f: PAL.ink, lw: lw * 0.6 });
  ink(g, rounded(...T(-1.4, b0 + 1.2), 2.8, 2.6, 0.5), { f: PAL.sun, lw: lw * 0.7 });
  const pp = T(-5.6, b0 - 0.6);
  ink(g, rounded(pp[0] - 1.8, pp[1] - 0.4, 3.6, 4.2, 0.9), { f: shade(W.suit, 0.32), lw: lw * 0.8 });
  // the neck
  const n0 = T(0, Lt - 1.5), n1 = Hf(0, 0.5);
  g.lineCap = 'round'; g.strokeStyle = PAL.ink; g.lineWidth = 4.6 + 2 * lw; g.beginPath(); g.moveTo(n0[0], n0[1]); g.lineTo(n1[0], n1[1]); g.stroke();
  g.strokeStyle = W.skin; g.lineWidth = 4.6; g.stroke();
  // the head: hair behind, the face, ears, the bangs in front
  const C = Hf(0, -R), shift = 0.16 * look;
  ink(g, curls(C[0] + 0.4, C[1] - 1.5, R * 1.22, R * 1.12, Math.PI * 0.75, Math.PI * 2.25, 15, 0.1), { f: shade(W.hair, 0.12), lw });
  const head = path([Hf(-0.9 * R, -R * 1.05), Hf(-0.82 * R, -R * 0.45), Hf(-0.55 * R, -R * 0.06), Hf(0, R * 0.1), Hf(0.58 * R, -R * 0.06), Hf(0.86 * R, -R * 0.45), Hf(0.92 * R, -R * 1.1), Hf(0.6 * R, -R * 1.85), Hf(0, -R * 2.02), Hf(-0.62 * R, -R * 1.82)], true, 1);
  // the near ear
  const ear = Hf((-0.88 + 0.25 * look) * R, -R * 0.88);
  ink(g, oval(ear[0], ear[1], R * 0.17, R * 0.23), { f: W.skin, lw });
  cel(g, head, { f: W.skin, s: shade(W.skin, 0.22), so: [-R * 0.16, -R * 0.12], lw: lw * 1.1 });
  // freckles
  g.fillStyle = shade(W.skin, 0.45);
  for (const s of [-1, 1]) for (const [fx, fy] of [[0.5, -0.38], [0.62, -0.46], [0.56, -0.3]]) { const p = Hf((s * fx + shift) * R, fy * R); g.beginPath(); g.arc(p[0], p[1], R * 0.035, 0, TAU); g.fill(); }
  // the face
  g.save();
  g.translate(C[0], C[1]); g.rotate(frame.ha); g.scale(R, R);
  face(g, P, W, { lw: lw / R, skin: W.skin, shift, nose: true, browCol: shade(W.hair, 0.55) });
  g.restore();
  // the fringe: curls over the top of the head down to the temples, a wavy edge over the brows
  const fx = shift * R * 0.45, fr = [Hf(-0.98 * R + fx, -1.28 * R)];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.08 + 0.84 * (i / 8)); fr.push(Hf(Math.cos(a) * 1.04 * R + fx, -R + Math.sin(a) * 1.1 * R)); }
  fr.push(Hf(0.98 * R + fx, -1.28 * R));
  for (const [x, y] of [[0.78, -1.52], [0.58, -1.7], [0.36, -1.6], [0.12, -1.76], [-0.12, -1.62], [-0.36, -1.78], [-0.6, -1.62], [-0.8, -1.7]]) fr.push(Hf(x * R + fx, y * R));
  ink(g, path(fr, true, 1), { f: W.hair, lw });
  // a few curls drawn into the hair
  g.strokeStyle = shade(W.hair, 0.35); g.lineWidth = lw * 0.8;
  for (const [x, y, r, a0] of [[-0.55, -1.92, 0.16, 0.2], [0.3, -1.98, 0.15, 0.4], [-1.05, -0.9, 0.16, -0.6], [1.08, -0.95, 0.15, 3.0]]) {
    const c = Hf(x * R + fx, y * R); g.beginPath(); g.arc(c[0], c[1], r * R, a0, a0 + 2.6); g.stroke();
  }
  return { C, R };
}

// ---------------------------------------------------------------- Bix

function bix(g, J, P, W, B, lw, frame, time) {
  const { T, Hf } = frame, Lt = B.torso, R = W.face.unit, look = clamp(P.look ?? 0.7, 0, 1.2), shift = 0.14 * look;
  const pop = clamp(P.pop || 0, 0, 1.5);
  // the gumdrop: wide at the bottom, bending with the head at the top
  const hb = 15.4, top = 22;
  const pts = [T(-hb + 0.6, -2.0, 1), T(-hb - 0.4, Lt * 0.42), T(-hb + 2.8, Lt * 1.02)];
  for (let i = 1; i <= 5; i++) { const t = i / 6, a = Math.PI * (1 - t); pts.push(Hf(Math.cos(a) * 10.6, -Math.sin(a) * top * 0.92 - 1.5)); }
  pts.push(T(hb - 2.8, Lt * 1.02), T(hb + 0.4, Lt * 0.42), T(hb - 0.6, -2.0, 1), T(0, -3.9));
  const body = path(pts, true, 1);
  // antennae behind, their tips glowing and springing about
  for (const s of [-1, 1]) {
    const base = Hf(s * 4.6 + shift * R, -top + 1.5), sw = Math.sin(time * 3.1 + s) * 1.4 - (J.tilt || 0) * 0.15;
    const tip = Hf(s * 9.2 + sw + shift * R, -top - 12.5 - Math.cos(time * 2.4 + s) * 0.8);
    const mid = Hf(s * 5.2 + sw * 0.4 + shift * R, -top - 7);
    g.lineCap = 'round'; g.strokeStyle = PAL.ink; g.lineWidth = 1.6 + 2 * lw;
    g.beginPath(); g.moveTo(base[0], base[1]); g.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]); g.stroke();
    g.strokeStyle = W.skin; g.lineWidth = 1.6; g.stroke();
    glow(g, tip[0], tip[1], 7, PAL.sun, 0.9);
    ink(g, circle(tip[0], tip[1], 2.1), { f: PAL.sun, lw });
    g.fillStyle = PAL.paper; g.fill(circle(tip[0] - 0.6, tip[1] - 0.7, 0.6));
  }
  cel(g, body, { f: W.skin, s: shade(W.skin, 0.25), so: [-3.2, -2.2], lw: lw * 1.1 });
  g.save(); g.clip(body);
  // the belly and the spots
  g.fillStyle = W.belly; g.fill(oval(...T(1 + shift * 6, Lt * 0.32), 8.6, 9.6));
  g.fillStyle = W.spot;
  for (const [sx, sy, sr] of [[-10.5, Lt * 0.75, 1.6], [-8.4, Lt * 1.12, 1.1], [10.8, Lt * 0.55, 1.3], [11.4, Lt * 0.95, 0.9], [-11.6, Lt * 0.22, 1.0]]) g.fill(circle(...T(sx, sy), sr));
  g.restore();
  ink(g, body, { l: PAL.ink, lw: lw * 1.1 });
  // the face on the upper body; the eyes sit on top (and rise on stalks in a take)
  const C = Hf(0, -top * 0.5);
  g.save();
  g.translate(C[0], C[1]); g.rotate(frame.ha); g.scale(R, R);
  face(g, P, W, { lw: lw / R, skin: W.skin, shift, nose: false, tooth: true, stalk: pop, browCol: PAL.ink });
  g.restore();
  return { C, R };
}

/** The face in face units (1 = the face's unit, the figure faces +x). */
function face(g, P, W, { lw, skin, shift, nose = false, tooth = false, stalk = 0, browCol = PAL.ink }) {
  const Fc = W.face, pop = clamp(P.pop || 0, 0, 1.5), alien = W.kind === 'alien';
  const lift = alien ? 0.75 * stalk : 0.12 * pop;
  const ey = Fc.eyeY - lift, rx0 = Fc.eyeRx * (1 + 0.32 * pop), ry0 = Fc.eyeRy * (1 + 0.42 * pop);
  const eyes = [-1, 1].map(sgn => ({ sgn, cx: sgn * Fc.eyeX * (1 + 0.12 * pop) * (sgn > 0 ? 1 - 0.18 * (shift / 0.16) : 1) + shift * 1.6, rx: rx0 * (sgn > 0 ? 1 - 0.12 * (shift / 0.16) : 1) }));
  if (alien && stalk > 0.02) {
    // stalks from the top of the head up to the eyes
    for (const e of eyes) {
      g.strokeStyle = PAL.ink; g.lineWidth = 0.2 + 2 * lw; g.lineCap = 'round';
      g.beginPath(); g.moveTo(e.cx * 0.8, Fc.eyeY + 0.25); g.lineTo(e.cx, ey + ry0 * 0.6); g.stroke();
      g.strokeStyle = skin; g.lineWidth = 0.2; g.stroke();
    }
  }
  if (alien) {
    // the lids are the body's colour: a bump round each eye
    for (const e of eyes) ink(g, oval(e.cx, ey + ry0 * 0.08, e.rx * 1.14, ry0 * 1.12), { f: skin, lw: lw * 1.1 });
  }
  for (const e of eyes) eye(g, e.cx, ey, e.rx, ry0, P, { lw, skin, sgn: e.sgn });
  if (!alien && !(pop > 0.5)) brows(g, eyes, ey, ry0, P, lw, browCol);
  if (alien && !(pop > 0.5) && Math.abs(P.browIn || 0) > 0.3) brows(g, eyes, ey + 0.02, ry0 * 0.98, P, lw * 0.85, browCol);
  if (nose) {
    const nx = shift * 2.2 + 0.05, ny = Fc.eyeY + Fc.eyeRy * 1.05;
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 1.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(nx - 0.06, ny - 0.02); g.quadraticCurveTo(nx + 0.14, ny + 0.1, nx + 0.02, ny + 0.17); g.stroke();
  }
  mouthShape(g, P.mouth || 'smile', shift * 1.4, Fc.mouthY + 0.06 * pop, Fc.mouthW * (1 + 0.3 * pop), clamp((P.jaw || 0) + 0.4 * pop, 0, 1.4), lw, { tooth });
  if ((P.blush || 0) > 0.3) {
    g.fillStyle = rgba(PAL.magenta, 0.28 * P.blush);
    for (const s of [-1, 1]) g.fill(oval(s * Fc.eyeX * 1.25 + shift * 1.4, Fc.mouthY - 0.12, 0.13, 0.07));
  }
  sweat(g, P, shift, lw, alien ? 1.0 : 0.95, alien ? -0.9 : -0.55);
}

// ---------------------------------------------------------------- the figure

/**
 * Draws a member of the cast in pose `P` (from perform() in rig.js) with its feet at (x, y) px,
 * `k` px per unit; `flip` -1 faces it left. `time` drives what moves on its own (antennae, the
 * gizmo's lamp). A soft shadow lies on the ground under the feet (`ground` px, default y; it
 * shrinks as the figure leaves it; `shadow` false for none).
 */
export function drawToon(g, P, who, { x = 0, y = 0, k = 6, flip = 1, time = 0, ground = null, shadow = true, gizmo = true } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const lw = clamp(0.62 * k, 2.4, 6.5) / k;
  g.save();
  g.translate(x, y); g.scale(k * flip, k);
  if (shadow) {
    const gy = ground == null ? 0 : (ground - y) / k, lift = Math.max(0, gy - Math.max(J.legs[0].a[1], J.legs[1].a[1]) - B.ankle);
    const s = clamp(1 - lift / 60, 0.25, 1), ax = (J.legs[0].a[0] + J.legs[1].a[0]) / 2, spread = Math.abs(J.legs[0].a[0] - J.legs[1].a[0]);
    g.fillStyle = rgba(PAL.night, 0.3 * s);
    g.beginPath(); g.ellipse(ax + 1.5, gy + 0.4, (spread / 2 + (W.kind === 'alien' ? 15 : 12)) * s, 2.2 * s, 0, 0, TAU); g.fill();
  }
  const sq = P.sq || 1; g.scale(1 / Math.sqrt(sq), sq);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const up = J.up, side = [-up[1], up[0]];
  const T = (s, h, c) => { const p = [J.pelvis[0] + side[0] * s + up[0] * h, J.pelvis[1] + side[1] * s + up[1] * h]; if (c) p.push(c); return p; };
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD, ca = Math.cos(ha), sa = Math.sin(ha);
  const Hf = (hx, hy, c) => { const p = [J.head[0] + hx * ca - hy * sa, J.head[1] + hx * sa + hy * ca]; if (c) p.push(c); return p; };
  const frame = { T, Hf, ha };
  const alien = W.kind === 'alien';
  const armDraw = (A, kind, far) => {
    arm2(g, A, W, lw);
    hand(g, A.w, A.ah, kind, B.hand, lw, alien ? mix(W.skin, PAL.paper, 0.18) : W.skin, { three: alien, gizmo: gizmo && !alien, time });
  };
  // behind: the far arm; then the legs and feet
  armDraw(J.arms[1], P.fHand, true);
  for (const i of [1, 0]) {
    const Lg = J.legs[i];
    limb(g, Lg.h, Lg.k, Lg.a, W.leg, alien ? W.skin : W.suit, lw);
    if (alien) pad(g, Lg, W, lw); else boot(g, Lg, W, lw);
  }
  // the body and the head
  if (alien) bix(g, J, P, W, B, lw, frame, time); else orla(g, J, P, W, B, lw, frame, time);
  // in front: the near arm
  armDraw(J.arms[0], P.nHand, false);
  g.restore();
  const hgt = heightOf(who);
  return { x: x - 22 * k, y: y - hgt * k * (P.sq || 1), w: 44 * k, h: hgt * k * (P.sq || 1) };
}

/** How tall a member of the cast stands, in units (multiply by `k` for px). */
export function heightOf(who) {
  const W = castOf(who), B = buildOf(W);
  return W.kind === 'alien' ? B.ankle + B.shin + B.thigh + B.torso + B.neck + 22 + 14 : B.ankle + B.shin + B.thigh + B.torso + B.neck + 2.05 * W.face.unit + 2.5;
}

/**
 * Where a figure drawn with these options has its face: the centre of the face, its unit (half
 * its width) and the top of the head, in the caller's px (for close-ups, signs and effects).
 */
export function faceOf(P, who, { x = 0, y = 0, k = 6, flip = 1 } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const sq = P.sq || 1, sx = k * flip / Math.sqrt(sq), sy = k * sq;
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD;
  const off = W.kind === 'alien' ? -11 : -W.face.unit;
  const top = W.kind === 'alien' ? -27 : -2.1 * W.face.unit;
  const at = h => [J.head[0] - Math.sin(ha) * h, J.head[1] + Math.cos(ha) * h];
  const c = at(off), t = at(top);
  return { x: x + c[0] * sx, y: y + c[1] * sy, head: W.face.unit * k, top: y + t[1] * sy };
}

/**
 * Where a zap leaves a figure drawn with these options, in px: the bead on the aerial of Orla's
 * gizmo (in her far hand), or the tip of Bix's front antenna.
 */
export function zapFrom(P, who, { x = 0, y = 0, k = 6, flip = 1, time = 0 } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const sq = P.sq || 1, sx = k * flip / Math.sqrt(sq), sy = k * sq;
  let p;
  if (W.kind === 'alien') {
    const ha = (J.headAngle + (P.nod || 0) * 7) * RAD, ca = Math.cos(ha), sa = Math.sin(ha);
    const look = clamp(P.look ?? 0.7, 0, 1.2), sw = Math.sin(time * 3.1 + 1) * 1.4 - (J.tilt || 0) * 0.15;
    const hx = 9.2 + sw + 0.14 * look * W.face.unit, hy = -22 - 12.5 - Math.cos(time * 2.4 + 1) * 0.8;
    p = [J.head[0] + hx * ca - hy * sa, J.head[1] + hx * sa + hy * ca];
  } else {
    const A = J.arms[1], a = A.ah * RAD, s = B.hand / 6.6;
    p = [A.w[0] + s * (2.3 * Math.cos(a) + 14.6 * Math.sin(a)), A.w[1] + s * (-2.3 * Math.sin(a) + 14.6 * Math.cos(a))];
  }
  return [x + p[0] * sx, y + p[1] * sy];
}
