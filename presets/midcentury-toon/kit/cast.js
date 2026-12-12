/**
 * The cast of midcentury-toon, drawn on the rig in rig.js the way the 1950s studios drew people
 * once they gave up the round, rubbery look: angular heads and bodies built from a few flat
 * shapes, sticks for legs, small dot eyes, a nose that breaks the outline, a thin charcoal line,
 * and the colour printed a little off the line.
 *
 *   drawToon(g, pose, who, { x, y, k, flip, time, reg })
 *
 * `who` is a CAST entry or its name, `k` px per unit (Vera stands about 92 units, Wendell about
 * 70; heightOf() tells), feet at y = 0, `flip` -1 mirrors, `reg` the px offset of the colour from
 * the line (the stage's `S.reg`). Returns the figure's bounding box in px.
 *
 * The cast is this preset's own. Vera, who knows how things are done: tall and narrow, a long
 * neck, a black bob that flips out at the ends, red cat-eye glasses, a teal dress with an A-line
 * skirt and a mustard belt, red pointed flats, and a pointer she carries in her far hand. Wendell,
 * who is finding out: short and pear-shaped, a square head under a ginger flat-top, big ears, a
 * pencil behind one of them, a wedge of a nose, a mustard cardigan over a white shirt and a teal
 * tie, olive trousers and big brown shoes.
 */
import { skeleton, BUILD, clamp, lerp, TAU, RAD } from './rig.js';
import { PAL, path, poly, oval, circle, print, line, rgba, mix, shade, tint } from './paper.js';

export const CAST = {
  vera: {
    name: 'Vera', kind: 'vera',
    build: { head: 16, neck: 5.4, torso: 25, sw: 6.2, hw: 4.6, upper: 13.2, fore: 12.4, hand: 5.4, thigh: 19, shin: 19, ankle: 2.6, foot: 6.6 },
    face: { unit: 7.6, eyeX: 0.36, eyeY: -1.06, eyeRx: 0.2, eyeRy: 0.13, mouthY: -0.42, mouthW: 0.34 },
    skin: '#a7704c', dress: PAL.teal, belt: PAL.mustard, shoe: PAL.tomato, hair: PAL.ink, frames: PAL.tomato, stick: 25,
    // at rest the near hand sits on her hip, the far one holds the pointer down and forward
    pose: { nSh: -34, nEl: 92, nHand: 'fist', nWr: 0, fSh: 16, fEl: 34, fWr: 4, fHand: 'hold', look: 0.7, turn: 0.6 },
  },
  wendell: {
    name: 'Wendell', kind: 'wendell',
    build: { head: 19, neck: 1.2, torso: 20, sw: 7.2, hw: 7.4, upper: 10.6, fore: 9.6, hand: 5.6, thigh: 10.6, shin: 10.4, ankle: 2.6, foot: 8.8 },
    face: { unit: 9.4, eyeX: 0.3, eyeY: -1.02, eyeRx: 0.15, eyeRy: 0.18, mouthY: -0.3, mouthW: 0.52 },
    skin: '#f0c49c', top: PAL.mustard, shirt: '#fbf3df', tie: PAL.teal, legs: PAL.olive, shoe: '#6b4428', hair: '#b9572e',
    // at rest his arms hang a little away from the pear of his body
    pose: { nSh: -14, nEl: 18, fSh: 10, fEl: 20, look: 0.72, turn: 0.7 },
  },
};
export const castOf = who => (typeof who === 'string' ? CAST[who] || CAST.vera : who);
export const buildOf = who => ({ ...BUILD, ...castOf(who).build });

const MOUTH = '#4b1f1a', TONGUE = '#e0806b', BROW = '#6b3a1f';

// ---------------------------------------------------------------- limbs, hands and feet

/**
 * A tapered tube along a polyline (shoulder, elbow, wrist), `w0` wide at the start and `w1` at
 * the end, with a mitred, never rounded, joint: the outline of a limb.
 */
function tube(pts, w0, w1) {
  const n = pts.length, L = [], R = [];
  const nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; };
  for (let i = 0; i < n; i++) {
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    let v;
    if (i === 0) v = nrm(pts[0], pts[1]);
    else if (i === n - 1) v = nrm(pts[n - 2], pts[n - 1]);
    else {
      const a = nrm(pts[i - 1], pts[i]), b = nrm(pts[i], pts[i + 1]), m = [a[0] + b[0], a[1] + b[1]], ml = Math.hypot(m[0], m[1]) || 1;
      const k = Math.min(1.8, 1 / Math.max(0.3, (m[0] * a[0] + m[1] * a[1]) / ml));
      v = [m[0] / ml * k, m[1] / ml * k];
    }
    L.push([pts[i][0] + v[0] * w, pts[i][1] + v[1] * w]);
    R.push([pts[i][0] - v[0] * w, pts[i][1] - v[1] * w]);
  }
  return poly([...L, ...R.reverse()]);
}
/** The parts of a hand in hand units (the wrist at 0, fingers toward +y, thumb toward +x): angular mittens. */
function handShapes(kind) {
  switch (kind) {
    case 'fist': case 'hold':
      return [poly([[-1.9, 0.6], [1.7, 0.4], [2.2, 2.4], [1.8, 4.6], [-1.6, 4.8], [-2.2, 2.6]])];
    case 'point':
      return [poly([[-1.9, 0.6], [1.7, 0.4], [2.1, 2.4], [1.6, 4.4], [-1.6, 4.6], [-2.2, 2.6]]), poly([[0.2, 3.6], [1.5, 3.4], [1.1, 8.6], [0.5, 8.7]])];
    case 'open':
      return [poly([[-1.8, 0.4], [1.6, 0.4], [3.6, 2.0], [3.9, 2.8], [2.0, 2.6], [2.3, 5.6], [1.5, 7.0], [0.6, 4.4], [0.2, 7.4], [-0.7, 7.3], [-0.6, 4.6], [-1.5, 6.8], [-2.3, 6.4], [-2.0, 3.0]])];
    default:
      return [poly([[-1.7, 0.4], [1.6, 0.4], [2.0, 3.4], [1.2, 6.0], [-0.6, 6.4], [-1.9, 4.6]]), poly([[1.3, 1.4], [3.0, 3.0], [2.4, 3.8], [1.4, 3.0]])];
  }
}
/** A hand at the wrist `at`, along the arm's hand angle (rig degrees). Vera's far hand carries the pointer. */
function hand(g, at, angle, kind, size, lw, col, reg, stick = 0) {
  if (kind === 'pocket') return;
  g.save();
  g.translate(at[0], at[1]); g.rotate(-angle * RAD);
  const s = size / 6.6; g.scale(s, s);
  const L = lw / s, rg = [reg[0] / s, reg[1] / s];
  if (stick && (kind === 'hold' || kind === 'point' || kind === 'fist')) {
    // the pointer: a long thin wooden stick from the fist, a black tip
    const len = stick / s;
    print(g, poly([[0.55, -1.6], [1.15, -1.6], [0.95, len], [0.75, len]]), { f: PAL.wood, lw: L * 0.9, reg: rg });
    print(g, poly([[0.72, len - 2.2], [0.98, len - 2.2], [0.95, len], [0.75, len]]), { f: PAL.ink, lw: L * 0.6, reg: [0, 0] });
  }
  for (const P of handShapes(kind === 'point' && stick ? 'fist' : kind)) print(g, P, { f: col, lw: L, reg: rg });
  if (kind === 'fist' || kind === 'hold' || (kind === 'point' && stick)) line(g, path([[-1.2, 3.2], [0.2, 3.5], [1.4, 3.0]], false), L * 0.8);
  g.restore();
}
/** A pointed flat (Vera) or a big round-toed shoe (Wendell) on a leg. */
function shoe(g, Lg, W, lw, reg) {
  const dx = Lg.toe[0] - Lg.heel[0], dy = Lg.toe[1] - Lg.heel[1], d = Math.hypot(dx, dy) || 1;
  const ax = dx / d, ay = dy / d, nx = ay, ny = -ax;
  const F = (u, v, c) => { const p = [Lg.heel[0] + ax * u + nx * v, Lg.heel[1] + ay * u + ny * v]; if (c) p.push(c); return p; };
  if (W.kind === 'vera') {
    print(g, poly([F(-0.6, 0), F(-0.8, 2.6), F(1.6, 3.0), F(d * 0.7, 2.2), F(d + 2.6, 0.2), F(d + 2.4, -0.1)]), { f: W.shoe, lw, reg });
    return;
  }
  print(g, path([F(-1.4, -0.2, 1), F(-1.6, 3.2), F(0.6, 4.6, 1), F(d * 0.55, 4.4), F(d + 1.6, 3.4), F(d + 2.8, 1.4), F(d + 2.4, -0.2, 1)], true, 0.8), { f: W.shoe, lw, reg });
  print(g, poly([F(-1.4, -0.2), F(d + 2.5, -0.2), F(d + 2.5, 0.8), F(-1.5, 0.8)]), { f: shade(W.shoe, 0.4), lw: lw * 0.7, reg: [0, 0] });
  g.fillStyle = rgba(PAL.paper, 0.5); g.fill(oval(...F(d * 0.9, 3.0), 1.4, 0.55, Math.atan2(ay, ax) - 0.25));
}

// ---------------------------------------------------------------- faces

/**
 * An eye: the white, a dot of a pupil, the upper lid as a line (Vera's with a flick), shut and
 * happy as lines. `rx`, `ry` in face units.
 */
function eye(g, cx, cy, rx, ry, P, { lw, skin, sgn, almond }) {
  const kind = P.eyes || 'open', pop = clamp(P.pop || 0, 0, 1.5);
  const open = pop > 0.15 ? Math.max(1.1, P.open ?? 1) : clamp(P.open ?? 1, 0, 1.45);
  g.strokeStyle = PAL.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'happy') {
    g.lineWidth = lw * 1.5;
    g.beginPath(); g.moveTo(cx - rx, cy + ry * 0.3); g.quadraticCurveTo(cx, cy - ry * 1.4, cx + rx, cy + ry * 0.3); g.stroke();
    return;
  }
  if (kind === 'wince') {
    g.lineWidth = lw * 1.5; const d = -sgn;
    g.beginPath(); g.moveTo(cx - d * rx, cy - ry * 0.8); g.lineTo(cx + d * rx * 0.8, cy); g.lineTo(cx - d * rx, cy + ry * 0.8); g.stroke();
    return;
  }
  if (kind === 'shut' || open < 0.2) {
    g.lineWidth = lw * 1.4;
    g.beginPath(); g.moveTo(cx - rx, cy); g.quadraticCurveTo(cx, cy + ry * 0.7, cx + rx, cy); g.stroke();
    if (almond) { g.beginPath(); g.moveTo(cx + sgn * rx, cy); g.lineTo(cx + sgn * rx * 1.35, cy - ry * 0.5); g.stroke(); }
    return;
  }
  const big = 1 + 0.9 * pop + 0.35 * Math.max(0, open - 1);
  const h = ry * Math.max(0.35, Math.min(1.25, open)) * big, w = rx * big;
  const Eo = almond && pop < 0.3 ? path([[cx - w, cy], [cx - w * 0.2, cy - h * 1.05], [cx + w, cy - h * 0.15], [cx + w * 0.1, cy + h * 0.95]], true, 1) : oval(cx, cy, w, h);
  g.fillStyle = '#fbf3df'; g.fill(Eo);
  g.save(); g.clip(Eo);
  const ps = (P.pupil ?? 1) * (1 - 0.45 * clamp(pop));
  const px = cx + clamp(P.gx || 0, -1, 1) * w * 0.45 + sgn * w * 0.08, py = cy + clamp(P.gy || 0, -1, 1) * h * 0.4;
  const pr = Math.min(w, h) * (almond ? 0.62 : 0.7) * ps;
  g.fillStyle = PAL.ink; g.fill(circle(px, py, pr));
  const lid = clamp(P.lid ?? 0, -0.3, 1);
  if (lid > 0.12) {
    const ly = cy - h + 2 * h * lid * 0.8;
    g.fillStyle = skin; g.fillRect(cx - w * 1.5, cy - h * 1.6, w * 3, ly - (cy - h * 1.6));
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 1.2;
    g.beginPath(); g.moveTo(cx - w * 1.2, ly); g.lineTo(cx + w * 1.2, ly); g.stroke();
  }
  g.restore();
  g.strokeStyle = PAL.ink; g.lineWidth = lw; g.stroke(Eo);
  if (almond && pop < 0.3) {
    // the upper lid heavier, with a flick at the outer corner
    g.lineWidth = lw * 1.9;
    g.beginPath(); g.moveTo(cx - w, cy); g.quadraticCurveTo(cx - w * 0.2, cy - h * 1.25, cx + w, cy - h * 0.15); g.stroke();
    g.lineWidth = lw * 1.3;
    const ox = sgn > 0 ? cx + w : cx - w, oy = sgn > 0 ? cy - h * 0.15 : cy;
    g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + sgn * w * 0.45, oy - h * 0.7); g.stroke();
  }
}
/** The mouths, in face units: the speech shapes A, E, O, M and the faces of rig.js. Vera's lips are red. */
function mouth(g, kind, mx, my, mw, jaw, lw, { lips = null } = {}) {
  g.strokeStyle = PAL.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  const w2 = mw / 2;
  const stroke = (pts, w = 1.3) => { g.lineWidth = lw * w; g.stroke(path(pts, false)); };
  const hole = (P, tongue = true, teeth = false) => {
    if (lips) { g.save(); g.translate(0.012, 0.01); g.lineWidth = lw * 3; g.strokeStyle = lips; g.stroke(P); g.restore(); }
    g.fillStyle = MOUTH; g.fill(P);
    g.save(); g.clip(P);
    if (tongue) { g.fillStyle = TONGUE; g.fill(oval(mx + mw * 0.06, my + mw * 0.5, mw * 0.32, mw * 0.28)); }
    if (teeth) { g.fillStyle = '#fbf3df'; g.fillRect(mx - mw, my - mw, mw * 2, mw * 0.9); }
    g.restore();
    g.lineWidth = lw; g.strokeStyle = PAL.ink; g.stroke(P);
  };
  const closed = pts => {
    if (lips) { g.save(); g.lineWidth = lw * 3.2; g.strokeStyle = lips; g.stroke(path(pts.map(([x, y]) => [x + 0.015, y + 0.012]), false)); g.restore(); }
    stroke(pts);
  };
  switch (kind) {
    case 'smile': closed([[mx - w2, my - 0.05], [mx, my + 0.07], [mx + w2, my - 0.06]]); return;
    case 'grin': case 'laugh': {
      const d = (kind === 'laugh' ? 0.26 : 0.17) + 0.1 * jaw;
      hole(path([[mx - w2 * 1.05, my - 0.06, 1], [mx + w2 * 1.05, my - 0.07, 1], [mx + w2 * 0.4, my + d], [mx - w2 * 0.45, my + d * 0.9]], true, 0.8), true, kind === 'grin');
      return;
    }
    case 'o': hole(oval(mx, my + 0.04, 0.06 + 0.03 * jaw, 0.07 + 0.06 * jaw), false); return;
    case 'shout': hole(poly([[mx - w2 * 0.6, my - 0.04], [mx + w2 * 0.6, my - 0.05], [mx + w2 * 0.3, my + 0.12 + 0.2 * jaw], [mx - w2 * 0.35, my + 0.1 + 0.2 * jaw]])); return;
    case 'flat': closed([[mx - w2 * 0.6, my + 0.01], [mx + w2 * 0.6, my + 0.01]]); return;
    case 'frown': closed([[mx - w2 * 0.65, my + 0.08], [mx, my - 0.02], [mx + w2 * 0.65, my + 0.08]]); return;
    case 'wavy': stroke([[mx - w2 * 0.7, my + 0.03], [mx - w2 * 0.35, my - 0.03], [mx, my + 0.03], [mx + w2 * 0.35, my - 0.03], [mx + w2 * 0.7, my + 0.03]], 1.2); return;
    case 'teeth': {
      const P = poly([[mx - w2 * 0.75, my - 0.04], [mx + w2 * 0.75, my - 0.05], [mx + w2 * 0.65, my + 0.09 + 0.07 * jaw], [mx - w2 * 0.65, my + 0.09 + 0.07 * jaw]]);
      g.fillStyle = '#fbf3df'; g.fill(P); g.lineWidth = lw; g.stroke(P);
      g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(mx - w2 * 0.7, my + 0.025 + 0.035 * jaw); g.lineTo(mx + w2 * 0.7, my + 0.025 + 0.035 * jaw); g.stroke();
      return;
    }
    case 'set': closed([[mx - w2 * 0.55, my + 0.04], [mx - w2 * 0.4, my], [mx + w2 * 0.4, my], [mx + w2 * 0.55, my + 0.04]]); return;
    case 'smirk': closed([[mx - w2 * 0.5, my + 0.03], [mx + w2 * 0.1, my + 0.04], [mx + w2 * 0.6, my - 0.08]]); return;
    case 'A': hole(poly([[mx - w2 * 0.65, my - 0.04], [mx + w2 * 0.65, my - 0.05], [mx + w2 * 0.35, my + 0.06 + 0.16 * jaw], [mx - w2 * 0.4, my + 0.05 + 0.16 * jaw]])); return;
    case 'E': hole(poly([[mx - w2 * 0.8, my - 0.03], [mx + w2 * 0.8, my - 0.04], [mx + w2 * 0.5, my + 0.05 + 0.08 * jaw], [mx - w2 * 0.5, my + 0.05 + 0.08 * jaw]]), true, true); return;
    case 'O': hole(oval(mx, my + 0.04, w2 * 0.32, 0.07 + 0.09 * jaw)); return;
    case 'M': default: closed([[mx - w2 * 0.45, my], [mx + w2 * 0.45, my + 0.01]]);
  }
}
/** Brows: Vera's thin arches, Wendell's short thick bars; the inner end raised by browIn, the outer by browOut. */
function brows(g, eyes, ey, ry, P, lw, { thick, col }) {
  g.strokeStyle = col; g.lineCap = thick ? 'butt' : 'round';
  g.lineWidth = lw * (thick ? 4.2 : 1.5);
  for (const e of eyes) {
    const by = ey - ry * (thick ? 1.9 : 2.6) - 0.05, inner = [e.cx - e.sgn * e.rx * 0.9, by - 0.13 * (P.browIn || 0)], outer = [e.cx + e.sgn * e.rx * 1.25, by + 0.02 - 0.12 * (P.browOut || 0)];
    const mid = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - (thick ? 0.01 : 0.07)];
    g.beginPath(); g.moveTo(inner[0], inner[1]); g.quadraticCurveTo(mid[0], mid[1], outer[0], outer[1]); g.stroke();
  }
}
/** Sweat drops off the far side of the head (face units). */
function sweat(g, P, shift, lw, x0, y0) {
  if ((P.sweat || 0) <= 0.4) return;
  for (const [dx, dy, s] of [[x0, y0, 0.11], [x0 + 0.17, y0 + 0.28, 0.08]]) {
    const x = dx + shift, y = dy;
    print(g, path([[x, y - s * 1.9, 1], [x + s, y], [x, y + s], [x - s, y]], true, 1), { f: PAL.sky, lw: lw * 0.9 });
  }
}
/** The features of a face in face units (the figure faces +x, `shift` moves them with the look). */
function features(g, P, W, { lw, skin, shift }) {
  const Fc = W.face, vera = W.kind === 'vera', pop = clamp(P.pop || 0, 0, 1.5);
  const ey = Fc.eyeY - 0.08 * pop;
  const eyes = [-1, 1].map(sgn => ({ sgn, cx: sgn * Fc.eyeX * (sgn > 0 ? 1 - 0.3 * (shift / 0.2) : 1) + shift * 1.5, rx: Fc.eyeRx * (sgn > 0 ? 1 - 0.18 * (shift / 0.2) : 1) }));
  for (const e of eyes) eye(g, e.cx, ey, e.rx, Fc.eyeRy, P, { lw, skin, sgn: e.sgn, almond: vera });
  if (vera && pop < 0.3) {
    // cat-eye glasses: the frames sweep up at the outer corners
    for (const e of eyes) {
      const w = e.rx * 1.42, h = Fc.eyeRy * 1.6, s = e.sgn;
      const P2 = path([[e.cx - s * w, ey + h * 0.2], [e.cx - s * w * 0.9, ey - h * 0.7], [e.cx + s * w * 0.55, ey - h * 0.9], [e.cx + s * w * 1.22, ey - h * 1.45, 1], [e.cx + s * w * 1.02, ey + h * 0.2], [e.cx, ey + h * 0.8]], true, 0.9);
      g.strokeStyle = W.frames; g.lineWidth = lw * 1.6; g.stroke(P2);
    }
    const a = eyes[0], b = eyes[1];
    g.strokeStyle = W.frames; g.lineWidth = lw * 1.5;
    g.beginPath(); g.moveTo(a.cx + a.rx * 1.4, ey - Fc.eyeRy * 0.5); g.quadraticCurveTo((a.cx + b.cx) / 2, ey - Fc.eyeRy * 1.2, b.cx - b.rx * 1.4, ey - Fc.eyeRy * 0.5); g.stroke();
  }
  if (pop < 0.5) brows(g, eyes, ey, Fc.eyeRy, P, lw, { thick: !vera, col: vera ? PAL.ink : BROW });
  // the nose: Vera's a small tip, Wendell's a wedge that breaks the outline of his head
  const nx = shift * (vera ? 1.9 : 2.4);
  if (vera) {
    print(g, poly([[nx + 0.04, ey + 0.08], [nx + 0.2, -0.62], [nx + 0.02, -0.6]]), { f: shade(skin, 0.12), lw: lw * 0.9, reg: [0.02, 0.015] });
  } else {
    print(g, poly([[nx + 0.06, ey - 0.05], [nx + 0.7, -0.52], [nx + 0.58, -0.44], [nx + 0.05, -0.47]]), { f: mix(skin, PAL.coral, 0.35), lw: lw, reg: [0.03, 0.02] });
  }
  mouth(g, P.mouth || 'smile', nx * (vera ? 0.75 : 0.6) + (vera ? 0.02 : 0.12), Fc.mouthY + 0.05 * pop, Fc.mouthW * (1 + 0.25 * pop), clamp((P.jaw || 0) + 0.4 * pop, 0, 1.4), lw, { lips: vera ? PAL.tomato : null });
  if ((P.blush || 0) > 0.3) {
    g.fillStyle = rgba(PAL.coral, 0.5 * P.blush);
    for (const s of [-1, 1]) g.fill(oval(s * Fc.eyeX * 1.15 + shift * 1.3, Fc.mouthY - 0.2, 0.12, 0.06));
  }
  sweat(g, P, shift, lw, vera ? 0.9 : 1.0, vera ? -1.6 : -1.5);
}

// ---------------------------------------------------------------- Vera

function drawVera(g, J, P, W, B, lw, reg, frame) {
  const { T, Hf } = frame, Lt = B.torso, R = W.face.unit, look = clamp(P.look ?? 0.7, 0, 1.2), shift = 0.2 * look;
  // the skirt: an A-line from the waist to just under the knees, the hem level, pleats and dots
  const kn = J.legs.map(l => l.k), hemY = Math.max(kn[0][1], kn[1][1]) + 2.2;
  const hx0 = Math.min(kn[0][0], kn[1][0], J.pelvis[0] - 6) - 3.2, hx1 = Math.max(kn[0][0], kn[1][0], J.pelvis[0] + 6) + 3.4;
  const w0 = T(-4.4, 5.6), w1 = T(4.6, 5.6);
  const skirt = poly([w0, [hx0, hemY], [hx1, hemY], w1]);
  print(g, skirt, { f: W.dress, lw, reg });
  g.save(); g.clip(skirt);
  g.fillStyle = W.dress === PAL.teal ? PAL.aqua : tint(W.dress, 0.45);
  // The dots follow the cloth. Compress their width on the pleats.
  for (const [a, b] of [[0.25, 0.3], [0.6, 0.22], [0.42, 0.55], [0.8, 0.6], [0.15, 0.78], [0.55, 0.86], [0.9, 0.9], [0.32, 0.12]]) {
    const top = [lerp(w0[0], w1[0], a), lerp(w0[1], w1[1], a)], bot = [lerp(hx0, hx1, a), hemY];
    const p = [lerp(top[0], bot[0], b), lerp(top[1], bot[1], b)];
    const fold = Math.abs(Math.sin((a - .34) * Math.PI / .34));
    g.fill(oval(p[0] + reg[0], p[1] + reg[1], (.46 + .4 * fold) * (.8 + .4 * b), .82, Math.atan2(top[0] - bot[0], bot[1] - top[1])));
  }
  for (const a of [.34, .68]) {
    const crease = lerp(hx0, hx1, a + (a - .5) * .3);
    g.fillStyle = rgba(PAL.ink, .21);
    g.fill(poly([[lerp(w0[0], w1[0], a), lerp(w0[1], w1[1], a)], [crease, hemY], [crease - 2.1, hemY]]));
  }
  g.restore();
  for (const a of [0.34, 0.68]) line(g, poly([[lerp(w0[0], w1[0], a), lerp(w0[1], w1[1], a) + 2], [lerp(hx0, hx1, a + (a - 0.5) * 0.3), hemY - 0.4]], false), lw * 0.7);
  // the bodice: narrow at the waist, square at the shoulders
  const sw = B.sw;
  const body = poly([T(-4.3, 5.2), T(-5.4, Lt * 0.5), T(-sw - 0.9, Lt - 2.0), T(-sw + 0.2, Lt + 0.2), T(sw - 0.2, Lt + 0.2), T(sw + 1.0, Lt - 2.0), T(5.6, Lt * 0.55), T(4.5, 5.2)]);
  print(g, body, { f: W.dress, lw, reg });
  // the belt and its buckle
  print(g, poly([T(-4.5, 4.4), T(4.7, 4.4), T(4.6, 7.0), T(-4.4, 7.0)]), { f: W.belt, lw: lw * 0.9, reg });
  print(g, poly([T(0.4, 4.0), T(2.6, 4.0), T(2.6, 7.4), T(0.4, 7.4)]), { f: PAL.paper, lw: lw * 0.8, reg });
  // the neck, long
  const n0 = T(0.6, Lt - 1.4), n1 = Hf(0.1 * R, -0.3 * R);
  print(g, tube([n0, n1], 3.6, 3.1), { f: W.skin, lw, reg });
  // the collar: two rounded white wings
  for (const s of [-1, 1]) print(g, path([T(s * 0.2 + 0.6, Lt - 0.6, 1), T(s * 3.6 + 0.6, Lt + 0.4), T(s * 4.4 + 0.6, Lt - 2.2), T(s * 2.0 + 0.6, Lt - 3.4), T(s * 0.4 + 0.6, Lt - 2.6, 1)], true, 0.8), { f: '#fbf3df', lw: lw * 0.9, reg });
  // the head: the hair behind, the face, the fringe in front
  const C = Hf(0, -R);
  const back = path([Hf(0.9 * R, -0.78 * R), Hf(1.12 * R, -0.66 * R), Hf(1.42 * R, -0.78 * R, 1), Hf(1.2 * R, -0.5 * R), Hf(0.98 * R, -0.46 * R), Hf(0.86 * R, -0.62 * R), Hf(0.92 * R, -1.6 * R), Hf(0.35 * R, -2.42 * R), Hf(-0.7 * R, -2.25 * R), Hf(-1.12 * R, -1.3 * R), Hf(-1.0 * R, -0.62 * R), Hf(-1.45 * R, -0.36 * R, 1), Hf(-0.95 * R, -0.3 * R), Hf(-0.55 * R, -0.5 * R)], true, 1);
  print(g, back, { f: W.hair, lw, reg });
  const head = poly([Hf(0.26 * R, 0.04 * R), Hf(0.8 * R, -0.5 * R), Hf(0.9 * R, -1.25 * R), Hf(0.78 * R, -1.9 * R), Hf(0.12 * R, -2.2 * R), Hf(-0.7 * R, -1.95 * R), Hf(-0.9 * R, -1.25 * R), Hf(-0.6 * R, -0.42 * R)]);
  print(g, head, { f: W.skin, lw, reg });
  // a pearl at the ear
  print(g, circle(...Hf(-0.42 * R, -0.62 * R), 0.75), { f: '#fbf3df', lw: lw * 0.7 });
  g.save();
  g.translate(C[0], C[1]); g.rotate(frame.ha); g.scale(R, R); g.translate(0, 1);
  features(g, P, W, { lw: lw / R, skin: W.skin, shift });
  g.restore();
  // the fringe: cut straight across the brow, swept to the side
  const fx = shift * R * 0.5;
  const fringe = poly([Hf(-0.82 * R, -1.45 * R), Hf(-0.4 * R + fx, -1.52 * R), Hf(0.86 * R + fx * 0.6, -1.56 * R), Hf(0.95 * R, -1.75 * R), Hf(0.6 * R, -2.28 * R), Hf(-0.2 * R, -2.4 * R), Hf(-0.85 * R, -2.1 * R)]);
  print(g, fringe, { f: W.hair, lw, reg });
  line(g, poly([Hf(-0.1 * R, -2.25 * R), Hf(0.2 * R + fx, -1.66 * R)], false), lw * 0.6, '#5a4c44');
  return { C, R };
}

// ---------------------------------------------------------------- Wendell

function drawWendell(g, J, P, W, B, lw, reg, frame) {
  const { T, Hf } = frame, Lt = B.torso, R = W.face.unit, look = clamp(P.look ?? 0.7, 0, 1.2), shift = 0.2 * look;
  const pop = clamp(P.pop || 0, 0, 1.5), hw = B.hw;
  // the shirt front and tie under the cardigan
  print(g, poly([T(-2.6, Lt * 0.4), T(-2.4, Lt + 0.8), T(3.4, Lt + 0.8), T(3.4, Lt * 0.4)]), { f: W.shirt, lw, reg });
  print(g, poly([T(0.6, Lt - 1.0), T(1.6, Lt - 1.0), T(1.9, Lt * 0.42), T(1.1, Lt * 0.34), T(0.3, Lt * 0.42)]), { f: W.tie, lw: lw * 0.8, reg });
  // the cardigan: a pear, narrow at the shoulders, wide at the hips, open down the front
  const half = (s, open) => poly([T(s * (B.sw + 0.6), Lt - 0.2), T(s * open, Lt + 0.4), T(s * open * 0.7 + 1.0, Lt * 0.36), T(s * 0.6 + 1.0, Lt * 0.1), T(s * 0.6 + 1.0, -2.8), T(s * (hw + 2.4), -2.6), T(s * (hw + 3.4), Lt * 0.32), T(s * (B.sw + 1.6), Lt - 2.6)]);
  print(g, half(-1, 2.6), { f: W.top, lw, reg });
  print(g, half(1, 3.6), { f: W.top, lw, reg });
  // A pair of knitted lozenges repeat on the moving, angled cardigan front.
  g.save(); g.clip(half(-1, 2.6));
  for (const s of [-7.8, -4.4]) {
    for (const h of [Lt * .44, Lt * .44 + 6, Lt * .44 + 12]) {
      g.fillStyle = rgba(PAL.paper, s < -6 ? .24 : .13);
      g.fill(poly([T(s - 1.65, h), T(s, h - 2.8), T(s + 1.65, h), T(s, h + 2.8)]));
      line(g, poly([T(s - 1.65, h + 2.8), T(s + 1.65, h - 2.8)], false), lw * .64, rgba(PAL.ink, .55));
    }
  }
  g.restore();
  // buttons and a pocket
  for (const h of [Lt * 0.3, Lt * 0.14, -0.6]) print(g, circle(...T(2.4, h), 0.85), { f: '#6b4428', lw: lw * 0.7, reg: [0, 0] });
  line(g, poly([T(-hw - 0.6, Lt * 0.12), T(-3.4, Lt * 0.12), T(-3.4, Lt * 0.02)], false), lw * 0.8);
  // the ribbed hem
  line(g, poly([T(-hw - 2.5, -1.2), T(0.4, -1.4)], false), lw * 0.7);
  // the head: ears and the pencil, the block of a head, the flat-top
  const C = Hf(0, -R);
  // the pencil behind the ear
  const pa = Hf(-0.95 * R, -1.45 * R), pb = Hf(-0.25 * R, -0.62 * R);
  print(g, tube([pa, pb], 1.4, 1.4), { f: PAL.mustard, lw: lw * 0.8, reg });
  print(g, circle(pa[0], pa[1], 0.9), { f: PAL.pink, lw: lw * 0.7, reg });
  const head = poly([Hf(0.32 * R, 0.06 * R), Hf(0.9 * R, -0.18 * R), Hf(0.98 * R, -1.0 * R), Hf(0.92 * R, -1.72 * R), Hf(-0.86 * R, -1.75 * R), Hf(-0.98 * R, -0.9 * R), Hf(-0.66 * R, -0.08 * R)]);
  print(g, head, { f: W.skin, lw, reg });
  // the near ear, out at the back of the head: a half moon with one fold
  const ear = path([Hf(-0.84 * R, -1.12 * R, 1), Hf(-1.12 * R, -1.02 * R), Hf(-1.18 * R, -0.78 * R), Hf(-1.0 * R, -0.56 * R), Hf(-0.8 * R, -0.58 * R, 1)], true, 1);
  print(g, ear, { f: W.skin, lw, reg });
  line(g, path([Hf(-0.9 * R, -0.98 * R), Hf(-1.04 * R, -0.84 * R), Hf(-0.94 * R, -0.68 * R)], false), lw * 0.8);
  g.save();
  g.translate(C[0], C[1]); g.rotate(frame.ha); g.scale(R, R); g.translate(0, 1);
  features(g, P, W, { lw: lw / R, skin: W.skin, shift });
  g.restore();
  // the flat-top: a block of ginger bristle; it jumps clear of the head in a take
  const lift = 0.55 * R * pop;
  const top = poly([Hf(-0.96 * R, -1.5 * R - lift), Hf(-0.9 * R, -2.28 * R - lift), Hf(0.94 * R, -2.32 * R - lift), Hf(1.0 * R, -1.58 * R - lift), Hf(0.66 * R, -1.62 * R - lift), Hf(0.6 * R, -1.78 * R - lift), Hf(-0.6 * R, -1.7 * R - lift)]);
  print(g, top, { f: W.hair, lw, reg });
  g.strokeStyle = shade(W.hair, 0.4); g.lineWidth = lw * 0.8;
  for (let i = 0; i < 9; i++) {
    const x = (-0.8 + i * 0.2) * R, a = Hf(x, -2.26 * R - lift), b = Hf(x + 0.03 * R, -2.08 * R - lift);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  if (pop > 0.3) {
    // the take: lines where the hair was
    g.strokeStyle = PAL.ink; g.lineWidth = lw;
    for (const x of [-0.6, 0, 0.6]) { const a = Hf(x * R, -1.82 * R), b = Hf(x * R, -1.82 * R - lift * 0.7); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  }
  return { C, R };
}

// ---------------------------------------------------------------- the figure

/**
 * Draws a member of the cast in pose `P` (from perform() in rig.js) with its feet at (x, y) px,
 * `k` px per unit; `flip` -1 faces it left. A flat shadow lies under the feet (`shadow` false for
 * none, `ground` px when the floor is not at y).
 */
export function drawToon(g, P, who, { x = 0, y = 0, k = 6, flip = 1, time = 0, reg = null, ground = null, shadow = true, shadowCol = null } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const lw = clamp(0.34 * k, 1.5, 3.4) / k;
  const rp = reg || [0.5 * k, 0.35 * k], rg = [rp[0] / k * flip, rp[1] / k];
  g.save();
  g.translate(x, y); g.scale(k * flip, k);
  if (shadow) {
    const gy = ground == null ? 0 : (ground - y) / k, lift = Math.max(0, gy - Math.max(J.legs[0].a[1], J.legs[1].a[1]) - B.ankle);
    const s = clamp(1 - lift / 50, 0.3, 1), ax = (J.legs[0].a[0] + J.legs[1].a[0]) / 2, spread = Math.abs(J.legs[0].a[0] - J.legs[1].a[0]);
    g.fillStyle = shadowCol || rgba(PAL.ink, 0.2);
    g.fill(oval(ax + 2, gy + 0.3, (spread / 2 + (W.kind === 'wendell' ? 13 : 10)) * s, 1.6 * s));
  }
  const sq = P.sq || 1; g.scale(1 / Math.sqrt(sq), sq);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const up = J.up, side = [-up[1], up[0]];
  const T = (s, h) => [J.pelvis[0] + side[0] * s + up[0] * h, J.pelvis[1] + side[1] * s + up[1] * h];
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD, ca = Math.cos(ha), sa = Math.sin(ha);
  const Hf = (hx, hy, c) => { const p = [J.head[0] + hx * ca - hy * sa, J.head[1] + hx * sa + hy * ca]; if (c) p.push(c); return p; };
  const frame = { T, Hf, ha };
  const vera = W.kind === 'vera';
  const armDraw = (A, kind, far) => {
    if (vera) {
      // a sleeve to the elbow, then the forearm
      print(g, tube([A.e, A.w], 2.0, 1.6), { f: W.skin, lw, reg: rg });
      print(g, tube([A.s, A.e], 3.4, 2.6), { f: W.dress, lw, reg: rg });
    } else {
      print(g, tube([A.s, A.e, A.w], 3.6, 3.0), { f: W.top, lw, reg: rg });
      if (kind !== 'pocket') {
        const dx = A.w[0] - A.e[0], dy = A.w[1] - A.e[1], d = Math.hypot(dx, dy) || 1, c = [A.w[0] - dx / d * 1.1, A.w[1] - dy / d * 1.1];
        print(g, tube([c, A.w], 3.4, 3.3), { f: shade(W.top, 0.18), lw: lw * 0.8, reg: rg });
      }
    }
    hand(g, A.w, A.ah, kind, B.hand, lw, W.skin, rg, far && vera ? W.stick : 0);
  };
  // behind: the far arm; then the legs and shoes
  armDraw(J.arms[1], P.fHand, true);
  for (const i of [1, 0]) {
    const Lg = J.legs[i];
    if (vera) print(g, tube([Lg.h, Lg.k, Lg.a], 2.4, 1.6), { f: W.skin, lw, reg: rg });
    else print(g, tube([Lg.h, Lg.k, [Lg.a[0], Lg.a[1] + 1.2]], 4.8, 4.2), { f: W.legs, lw, reg: rg });
    shoe(g, Lg, W, lw, rg);
  }
  if (!vera) {
    // the seat of the trousers between the legs
    print(g, poly([[J.hips[0][0] - 2.2, J.hips[0][1] - 2], [J.hips[1][0] + 2.2, J.hips[1][1] - 2], [J.hips[1][0] + 1.6, J.hips[1][1] + 2.6], [J.hips[0][0] - 1.6, J.hips[0][1] + 2.6]]), { f: W.legs, lw, reg: rg });
  }
  if (vera) drawVera(g, J, P, W, B, lw, rg, frame); else drawWendell(g, J, P, W, B, lw, rg, frame);
  // in front: the near arm
  armDraw(J.arms[0], P.nHand, false);
  g.restore();
  const hgt = heightOf(who);
  return { x: x - (vera ? 16 : 19) * k, y: y - hgt * k * (P.sq || 1), w: (vera ? 32 : 38) * k, h: hgt * k * (P.sq || 1) };
}
/** How tall a member of the cast stands, in units (multiply by `k` for px). */
export function heightOf(who) {
  const W = castOf(who), B = buildOf(W);
  return B.ankle + B.shin + B.thigh + B.torso + B.neck + (W.kind === 'vera' ? 2.42 : 2.32) * W.face.unit;
}

/**
 * Where a figure drawn with these options has its face: the centre of the face, its unit (half
 * its width) and the top of the head, in the caller's px (for close-ups, signs and effects).
 */
export function faceOf(P, who, { x = 0, y = 0, k = 6, flip = 1 } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const sq = P.sq || 1, sx = k * flip / Math.sqrt(sq), sy = k * sq;
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD;
  const at = h => [J.head[0] - Math.sin(ha) * h, J.head[1] + Math.cos(ha) * h];
  const c = at(-W.face.unit), t = at(-(W.kind === 'vera' ? 2.42 : 2.32) * W.face.unit);
  return { x: x + c[0] * sx, y: y + c[1] * sy, head: W.face.unit * k, top: y + t[1] * sy };
}

/** Where the tip of Vera's pointer is (px), or her far hand's when she holds none. */
export function tipOf(P, who, { x = 0, y = 0, k = 6, flip = 1 } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const sq = P.sq || 1, sx = k * flip / Math.sqrt(sq), sy = k * sq;
  const A = J.arms[1], a = A.ah * RAD, s = B.hand / 6.6, len = W.stick ? W.stick : B.hand;
  // the hand's local +y runs along the arm (rotated by -angle in hand())
  const lx = 0.85 * s, ly = len;
  const px = A.w[0] + lx * Math.cos(-a) - ly * Math.sin(-a), py = A.w[1] + lx * Math.sin(-a) + ly * Math.cos(-a);
  return { x: x + px * sx, y: y + py * sy };
}
