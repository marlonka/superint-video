/**
 * The cast of rubber-hose, drawn on the rig in rig.js the way the cartoons of the early 1930s drew
 * their stars: bodies of simple round volumes inside one ink line, limbs that are a single bendy
 * hose of the same width from shoulder to wrist and from hip to ankle (no elbow, no knee), white
 * four-finger gloves with a rolled cuff and three stitches on the back, big round shoes with a
 * shine, and pie-cut eyes: a black pupil low in a white eye with a wedge cut out of it, like a
 * pie with a slice gone.
 *
 *   drawToon(g, pose, who, { x, y, k, flip, time, bpm, ground, shadow })
 *
 * `who` is a CAST entry or its name, `k` px per unit (a figure is about 80 units tall, feet at
 * y = 0; heightOf() tells), `flip` -1 mirrors it. A soft shadow lies under the feet on `ground`.
 * Returns the figure's bounding box in px.
 *
 * The cast is this preset's own: Lumi, a light bulb who stands on her screw base and whose glass
 * lights up when she has an idea, and Radi, a cathedral radio with its face on the cloth of the
 * arch, tracery windows and a tuning dial below it whose needle swings with the music, and a
 * tuning knob at each side.
 */
import { skeleton, BUILD, clamp, lerp, TAU, RAD } from './rig.js';
import { SEP, path, poly, oval, circle, ink, rgba, mix } from './film.js';

export const CAST = {
  lumi: {
    name: 'Lumi', kind: 'bulb', lashes: true, brow: 0.07,
    build: { head: 16.5, neck: 3, torso: 14, sw: 7, hw: 4.2, upper: 14.5, fore: 13.5, hand: 6.6, thigh: 14.5, shin: 13.5, ankle: 3, foot: 8.6 },
    face: { unit: 16.5, eyeX: 0.3, eyeY: -0.08, eyeRx: 0.17, eyeRy: 0.27, mouthY: 0.5, mouthW: 0.56 },
    arm: 2.5, leg: 2.9, shoe: 1.1,
  },
  radi: {
    name: 'Radi', kind: 'radio', lashes: false, brow: 0.11,
    build: { head: 11, neck: 1, torso: 21, sw: 14.6, hw: 6.4, upper: 15, fore: 14, hand: 7, thigh: 11.5, shin: 11, ankle: 3, foot: 9.4 },
    face: { unit: 10.8, eyeX: 0.43, eyeY: -0.12, eyeRx: 0.27, eyeRy: 0.4, mouthY: 0.62, mouthW: 0.74 },
    arm: 2.7, leg: 3.3, shoe: 1.22,
  },
};
export const castOf = who => (typeof who === 'string' ? CAST[who] || CAST.lumi : who);
export const buildOf = who => ({ ...BUILD, ...castOf(who).build });

const SHINE = '#fbf6ea';

// ---------------------------------------------------------------- hands and feet

/** One finger, thumb or bump of a glove: a capsule from a to b, radius r. */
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
/** Shapes of a glove in hand units (the wrist at 0, the fingers toward +y, the thumb toward +x). */
function gloveShapes(kind) {
  const palm = oval(0, 3.3, 2.45, 2.35), cuff = path([[-1.6, -0.9, 1], [1.6, -0.9, 1], [2.55, 1.7, 1], [-2.55, 1.7, 1]], true, 0.4);
  if (kind === 'fist' || kind === 'hold') return { cuff, parts: [oval(0, 3.6, 2.75, 2.6), oval(-1.35, 5.4, 0.95, 0.85), oval(0, 5.7, 0.95, 0.85), oval(1.35, 5.4, 0.95, 0.85), capsule([1.9, 3.0], [0.4, 4.3], 0.8)], gaps: [[[-0.68, 5.0], [-0.68, 5.9]], [[0.68, 5.0], [0.68, 5.9]]] };
  // pointing: the index finger out on the thumb's side, the thumb along it, the other two curled
  if (kind === 'point') return { cuff, parts: [oval(-0.3, 3.6, 2.6, 2.5), capsule([1.15, 4.3], [1.35, 8.9], 0.82), oval(-0.45, 5.45, 0.95, 0.85), oval(-1.75, 5.0, 0.9, 0.82), capsule([2.1, 2.5], [2.45, 4.3], 0.76)], gaps: [[[0.42, 5.0], [0.42, 6.0]]] };
  if (kind === 'open') return { cuff, parts: [palm, capsule([-1.2, 4.4], [-2.7, 7.3], 0.85), capsule([0, 4.6], [0, 7.9], 0.88), capsule([1.2, 4.4], [2.6, 7.2], 0.85), capsule([1.9, 2.7], [3.9, 3.5], 0.8)], gaps: [] };
  return { cuff, parts: [palm, capsule([-1.3, 4.3], [-1.6, 6.9], 0.88), capsule([0, 4.5], [0.15, 7.3], 0.9), capsule([1.3, 4.3], [1.7, 6.8], 0.88), capsule([1.9, 2.6], [3.0, 4.7], 0.8)], gaps: [[[-0.65, 4.9], [-0.75, 6.6]], [[0.65, 4.9], [0.8, 6.6]]] };
}
/** A white glove at the wrist `at`, pointing along the arm's hand angle (rig degrees). */
export function glove(g, at, angle, kind, size, lw) {
  g.save();
  g.translate(at[0], at[1]); g.rotate(-angle * RAD); g.scale(size / 6.6, size / 6.6);
  const L = lw * 6.6 / size;
  const { cuff, parts, gaps } = gloveShapes(kind);
  // the hand: a union of its parts, outlined once (a wide ink stroke under a paper fill)
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = SEP.ink; g.lineWidth = L * 2;
  for (const P of parts) g.stroke(P);
  g.fillStyle = SEP.paper;
  for (const P of parts) g.fill(P);
  g.strokeStyle = SEP.ink; g.lineWidth = L * 0.8;
  for (const [a, b] of gaps) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  // The rolled cuff casts one shadow down the entire palm. Clip against the
  // assembled glove so a reaching index finger keeps its white silhouette.
  const palm = new Path2D();
  for (const part of parts) palm.addPath(part);
  g.save(); g.clip(palm);
  g.fillStyle = rgba(SEP.ink, .17);
  g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(3, 1.1);
  g.quadraticCurveTo(-.5, 1.45, -2.6, 3.3); g.fill(); g.restore();
  // three stitches down the back
  g.lineWidth = L * 0.7;
  for (const x of [-0.85, 0, 0.85]) { g.beginPath(); g.moveTo(x * 0.9, 2.0); g.lineTo(x, 3.6); g.stroke(); }
  // the rolled cuff over the wrist
  ink(g, cuff, { f: SEP.paper, l: SEP.ink, lw: L });
  g.lineWidth = L * 0.7; g.beginPath(); g.moveTo(-2.1, 0.75); g.quadraticCurveTo(0, 1.25, 2.1, 0.75); g.stroke();
  g.restore();
}
/** A big round shoe on a leg of the skeleton, with a shine on the toe cap. */
function shoe(g, Lg, W, lw) {
  const dx = Lg.toe[0] - Lg.heel[0], dy = Lg.toe[1] - Lg.heel[1], d = Math.hypot(dx, dy) || 1;
  const ax = dx / d, ay = dy / d, nx = ay, ny = -ax, s = W.shoe || 1;
  const F = (u, v, c) => { const p = [Lg.heel[0] + ax * u * s + nx * v * s, Lg.heel[1] + ay * u * s + ny * v * s]; if (c) p.push(c); return p; };
  const L = d;
  const P = path([F(-1.4, 0.2, 1), F(-2.1, 2.5), F(-0.9, 4.3), F(L * 0.3, 4.3), F(L * 0.6, 5.5), F(L + 0.9, 6.5), F(L + 3.3, 4.8), F(L + 3.7, 1.5), F(L + 2.4, 0, 1), F(L * 0.45, -0.2)], true, 0.9);
  ink(g, P, { f: SEP.ink, l: SEP.ink, lw });
  // the shine on the toe cap
  const c = F(L + 1.2, 4.6);
  g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(ay, ax) - 0.3);
  g.fillStyle = SHINE; g.fill(oval(0, 0, 1.9 * s, 0.72 * s));
  g.fillStyle = rgba(SHINE, 0.5); g.fill(oval(-2.6 * s, 0.5 * s, 0.6 * s, 0.35 * s));
  g.restore();
  // the welt of the sole
  g.strokeStyle = SEP.dusk; g.lineWidth = lw * 0.8;
  const a = F(-1.3, 0.8), b = F(L + 2.9, 0.8);
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
}
/** A rubber hose from a through (near) b to c: one width, round ends, no joint. */
function hose(g, a, b, c, w) {
  const cx = 2 * b[0] - (a[0] + c[0]) / 2, cy = 2 * b[1] - (a[1] + c[1]) / 2;
  g.strokeStyle = SEP.ink; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(cx, cy, c[0], c[1]); g.stroke();
  // Brush a tapered reflection along the bend, following the hose normal.
  const flank = (t, r) => {
    const u = 1 - t, dx = u * (cx - a[0]) + t * (c[0] - cx), dy = u * (cy - a[1]) + t * (c[1] - cy);
    const scale = r * w / (Math.hypot(dx, dy) || 1);
    return [u * u * a[0] + 2 * t * u * cx + t * t * c[0] - dy * scale,
      u * u * a[1] + 2 * t * u * cy + t * t * c[1] + dx * scale];
  };
  g.fillStyle = rgba(SHINE, .36);
  g.beginPath();
  for (let i = 0; i <= 12; i++) g.lineTo(...flank(.17 + i * .048, .32));
  for (let i = 11; i > 0; i--) g.lineTo(...flank(.17 + i * .048, .32 - .15 * Math.sin(i * Math.PI / 12)));
  g.fill();
}

// ---------------------------------------------------------------- the face

/** A pie-cut pupil: an ink oval with a wedge cut out toward the upper right. */
function pie(g, x, y, rx, ry) {
  const a0 = -1.32, a1 = -0.42, m = (a0 + a1) / 2;
  const P = new Path2D();
  P.moveTo(x + Math.cos(m) * rx * 0.08, y + Math.sin(m) * ry * 0.08);
  P.ellipse(x, y, rx, ry, 0, a1, a0 + TAU);
  P.closePath();
  g.fillStyle = SEP.ink; g.fill(P);
}

function eye(g, cx, cy, rx, ry, P, W, { lw, skin, sgn }) {
  const kind = P.eyes || 'open', open = (P.pop || 0) > 0.15 ? Math.max(1.05, P.open ?? 1) : clamp(P.open ?? 1, 0, 1.45);
  g.strokeStyle = SEP.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'happy') {
    g.lineWidth = lw * 2.2;
    g.beginPath(); g.moveTo(cx - rx * 1.05, cy + ry * 0.2); g.quadraticCurveTo(cx, cy - ry * 0.95, cx + rx * 1.05, cy + ry * 0.2); g.stroke();
    return;
  }
  if (kind === 'wince') {
    g.lineWidth = lw * 2.2;
    const d = -sgn;
    g.beginPath(); g.moveTo(cx - d * rx, cy - ry * 0.55); g.lineTo(cx + d * rx * 0.9, cy); g.lineTo(cx - d * rx, cy + ry * 0.55); g.stroke();
    return;
  }
  if (kind === 'shut' || open < 0.15) {
    g.lineWidth = lw * 2;
    g.beginPath(); g.moveTo(cx - rx * 1.05, cy + ry * 0.1); g.quadraticCurveTo(cx, cy + ry * 0.55, cx + rx * 1.05, cy + ry * 0.1); g.stroke();
    if (W.lashes) { g.lineWidth = lw * 1.3; g.beginPath(); g.moveTo(cx + sgn * rx * 0.95, cy + ry * 0.12); g.lineTo(cx + sgn * rx * 1.35, cy - ry * 0.05); g.stroke(); }
    return;
  }
  const h = ry * Math.min(1.4, Math.max(0.3, open));
  const yc = cy + (ry - h) * 0.45;
  const E = oval(cx, yc, rx, h);
  g.fillStyle = SEP.paper; g.fill(E);
  g.save(); g.clip(E);
  const ps = P.pupil ?? 1;
  const px = cx + clamp(P.gx || 0, -1, 1) * rx * 0.32, py = yc + h * 0.3 + clamp(P.gy || 0, -1, 1) * h * 0.24;
  pie(g, px, py, rx * 0.68 * ps, h * 0.6 * ps);
  // the upper lid comes down in the colour of the face
  const lid = clamp(P.lid ?? 0, -0.3, 1);
  if (lid > 0.04) {
    const ly = yc - h + 2 * h * lid * 0.8;
    g.fillStyle = skin; g.fillRect(cx - rx * 1.5, yc - h * 1.5, rx * 3, ly - (yc - h * 1.5));
    g.strokeStyle = SEP.ink; g.lineWidth = lw * 1.3;
    g.beginPath(); g.moveTo(cx - rx * 1.2, ly); g.lineTo(cx + rx * 1.2, ly); g.stroke();
  }
  g.restore();
  g.strokeStyle = SEP.ink; g.lineWidth = lw * 1.25; g.stroke(E);
  if (W.lashes) {
    g.lineWidth = lw * 1.3;
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + sgn * (0.55 + i * 0.32), x0 = cx + Math.cos(a) * rx, y0 = yc + Math.sin(a) * h;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * rx * 0.5, y0 + Math.sin(a) * h * 0.32); g.stroke();
    }
  }
}

function mouthShape(g, kind, mx, my, mw, jaw, lw, skin) {
  g.strokeStyle = SEP.ink; g.fillStyle = SEP.ink; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (pts, w = 1.6) => { g.lineWidth = lw * w; g.stroke(path(pts, false)); };
  const hole = (P, tongue = true, teeth = false) => {
    g.fill(P);
    g.save(); g.clip(P);
    if (tongue) { g.fillStyle = SEP.mid; g.fill(oval(mx + mw * 0.06, my + mw * 0.5, mw * 0.32, mw * 0.3)); }
    if (teeth) { g.fillStyle = SEP.paper; g.fillRect(mx - mw, my - mw, mw * 2, mw * 0.94); }
    g.restore();
    g.lineWidth = lw * 1.3; g.strokeStyle = SEP.ink; g.stroke(P);
  };
  const w2 = mw / 2;
  switch (kind) {
    case 'smile':
      line([[mx - w2, my - 0.05], [mx, my + 0.11], [mx + w2, my - 0.05]]);
      line([[mx - w2 - 0.04, my - 0.1], [mx - w2 + 0.02, my - 0.01]], 1.1); line([[mx + w2 + 0.04, my - 0.1], [mx + w2 - 0.02, my - 0.01]], 1.1);
      return;
    case 'grin': case 'laugh': {
      const d = (kind === 'laugh' ? 0.3 : 0.2) + 0.12 * jaw, ww = kind === 'laugh' ? w2 * 1.08 : w2;
      hole(path([[mx - ww, my - 0.07, 1], [mx, my - 0.03], [mx + ww, my - 0.07, 1], [mx + ww * 0.55, my + d * 0.8], [mx, my + d], [mx - ww * 0.55, my + d * 0.8]], true, 0.9), true, kind === 'grin');
      return;
    }
    case 'o': hole(oval(mx, my + 0.05, 0.075 + 0.04 * jaw, 0.085 + 0.07 * jaw), false); return;
    case 'shout': hole(oval(mx, my + 0.1, w2 * 0.72, 0.12 + 0.2 * jaw)); return;
    case 'flat': line([[mx - w2 * 0.6, my + 0.02], [mx + w2 * 0.6, my + 0.02]]); return;
    case 'frown': line([[mx - w2 * 0.7, my + 0.1], [mx, my - 0.02], [mx + w2 * 0.7, my + 0.1]]); return;
    case 'wavy': line([[mx - w2 * 0.7, my + 0.03], [mx - w2 * 0.35, my - 0.03], [mx, my + 0.03], [mx + w2 * 0.35, my - 0.03], [mx + w2 * 0.7, my + 0.03]], 1.4); return;
    case 'teeth': {
      const P = path([[mx - w2 * 0.75, my - 0.05, 1], [mx + w2 * 0.75, my - 0.05, 1], [mx + w2 * 0.7, my + 0.1 + 0.08 * jaw, 1], [mx - w2 * 0.7, my + 0.1 + 0.08 * jaw, 1]], true, 0.5);
      ink(g, P, { f: SEP.paper, l: SEP.ink, lw: lw * 1.3 });
      g.lineWidth = lw * 0.8;
      g.beginPath(); g.moveTo(mx - w2 * 0.72, my + 0.025 + 0.04 * jaw); g.lineTo(mx + w2 * 0.72, my + 0.025 + 0.04 * jaw); g.stroke();
      for (const t of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(mx + t * w2, my - 0.05); g.lineTo(mx + t * w2, my + 0.1 + 0.08 * jaw); g.stroke(); }
      return;
    }
    case 'set': line([[mx - w2 * 0.6, my + 0.05], [mx - w2 * 0.45, my + 0.01], [mx + w2 * 0.45, my + 0.01], [mx + w2 * 0.6, my + 0.05]]); return;
    case 'smirk': line([[mx - w2 * 0.5, my + 0.03], [mx + w2 * 0.1, my + 0.05], [mx + w2 * 0.62, my - 0.08]]); return;
    case 'A': hole(path([[mx - w2 * 0.7, my - 0.04], [mx, my - 0.07], [mx + w2 * 0.7, my - 0.04], [mx + w2 * 0.45, my + 0.06 + 0.17 * jaw], [mx - w2 * 0.45, my + 0.06 + 0.17 * jaw]], true, 0.9)); return;
    case 'E': hole(path([[mx - w2 * 0.85, my - 0.04], [mx, my - 0.05], [mx + w2 * 0.85, my - 0.04], [mx + w2 * 0.5, my + 0.05 + 0.1 * jaw], [mx - w2 * 0.5, my + 0.05 + 0.1 * jaw]], true, 0.9), true, true); return;
    case 'O': hole(oval(mx, my + 0.04, w2 * 0.36, 0.08 + 0.1 * jaw)); return;
    case 'M': default:
      line([[mx - w2 * 0.55, my + 0.0], [mx, my + 0.04], [mx + w2 * 0.55, my + 0.0]]);
  }
}

/** The face in face units (1 = the face's unit, the figure faces +x). `skin` is the face's colour. */
function drawFace(g, P, W, { lw, skin }) {
  const Fc = W.face, look = clamp(P.look ?? 0.7, 0, 1.2), shift = 0.16 * look, pop = P.pop || 0;
  const big = W.kind === 'radio' ? 1 : 0.7;
  const ey = Fc.eyeY - 0.2 * pop * big, rx0 = Fc.eyeRx * (1 + 0.4 * pop * big), ry0 = Fc.eyeRy * (1 + 0.62 * pop * big);
  const eyes = [-1, 1].map(sgn => {
    const far = sgn > 0;
    return { sgn, cx: sgn * Fc.eyeX * (1 + 0.25 * pop) * (far ? 1 - 0.3 * look : 1 - 0.06 * look) + shift, rx: rx0 * (far ? 1 - 0.2 * look : 1) };
  });
  for (const e of eyes) eye(g, e.cx, ey, e.rx, ry0, P, W, { lw, skin, sgn: e.sgn });
  // brows: short and thick, the inner end raised by browIn, the outer by browOut
  if (!(pop > 0.5)) {
    g.strokeStyle = SEP.ink; g.lineCap = 'round'; g.lineWidth = lw * (W.brow > 0.09 ? 3.4 : 1.9);
    for (const e of eyes) {
      const by = ey - ry0 * 1.32 - 0.02, inner = [e.cx - e.sgn * e.rx * 0.75, by - 0.14 * (P.browIn || 0)], outer = [e.cx + e.sgn * e.rx * 0.95, by + 0.03 - 0.12 * (P.browOut || 0)];
      const mid = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - W.brow * 0.5];
      g.beginPath(); g.moveTo(inner[0], inner[1]); g.quadraticCurveTo(mid[0], mid[1], outer[0], outer[1]); g.stroke();
    }
  }
  mouthShape(g, P.mouth || 'smile', shift * 0.9, Fc.mouthY + 0.08 * pop, Fc.mouthW * (1 + 0.45 * pop), clamp((P.jaw || 0) + 0.4 * pop, 0, 1.4), lw, skin);
  // sweat: two drops flying off the far side of the head
  if ((P.sweat || 0) > 0.4) {
    for (const [dx, dy, s] of [[0.95, -0.55, 0.11], [1.12, -0.25, 0.08]]) {
      const x = dx + shift, y = dy;
      ink(g, path([[x, y - s * 1.9, 1], [x + s, y], [x, y + s], [x - s, y]], true, 1), { f: SHINE, l: SEP.ink, lw: lw * 1.1 });
    }
  }
}

// ---------------------------------------------------------------- the bodies

/** The light round Lumi's glass when she has an idea: a halo and rays flickering on twos (drawn behind her). */
function bulbGlow(g, C, R, glow, lw, time) {
  const hg = g.createRadialGradient(C[0], C[1], R * 0.8, C[0], C[1], R * 2.5);
  hg.addColorStop(0, rgba(SHINE, 0.95 * glow)); hg.addColorStop(0.45, rgba(SEP.paper, 0.5 * glow)); hg.addColorStop(1, rgba(SEP.paper, 0));
  g.fillStyle = hg; g.fill(circle(C[0], C[1], R * 2.5));
  const fl = Math.floor(time * 12 + 1e-6) % 2;
  g.strokeStyle = SEP.ink; g.lineCap = 'round'; g.lineWidth = lw * 1.8;
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (i - 6.5) * 0.36, long = (i + fl) % 2 === 0;
    if (Math.sin(a) > 0.35) continue;
    const r0 = R * 1.28, r1 = R * (long ? 1.75 : 1.5) * (0.6 + 0.4 * glow);
    g.beginPath(); g.moveTo(C[0] + Math.cos(a) * r0, C[1] + Math.sin(a) * r0); g.lineTo(C[0] + Math.cos(a) * r1, C[1] + Math.sin(a) * r1); g.stroke();
  }
}

function bulb(g, J, P, W, B, lw, frame, time) {
  const { T, Hf } = frame, R = W.face.unit, Lt = B.torso, glow = clamp(P.glow || 0);
  const C = Hf(0, -R);
  // the screw base: a ridged metal cylinder, the black insulator, the contact
  const tip = path([T(-2.2, -1.9, 1), T(2.2, -1.9, 1), T(1.6, -3.7), T(-1.6, -3.7)], true, 0.8);
  ink(g, tip, { f: SEP.mid, l: SEP.ink, lw });
  ink(g, path([T(-5.2, 1.2, 1), T(5.2, 1.2, 1), T(4.2, -2.1, 1), T(-4.2, -2.1, 1)], true, 0.6), { f: SEP.ink, l: SEP.ink, lw });
  const ridges = [];
  const n = 4;
  for (let i = 0; i <= n * 2; i++) { const h = 0.8 + (i / (n * 2)) * (Lt - 0.8), w = i % 2 ? 6.0 : 6.7; ridges.push([w, h]); }
  const outline = [...ridges.map(([w, h]) => T(-w, h)), ...ridges.slice().reverse().map(([w, h]) => T(w, h))];
  const base = path(outline, true, 0.8);
  const lg = g.createLinearGradient(...T(-6.7, Lt / 2), ...T(6.7, Lt / 2));
  lg.addColorStop(0, SEP.wash); lg.addColorStop(0.22, SEP.cream); lg.addColorStop(0.42, SEP.wash); lg.addColorStop(0.75, SEP.mid); lg.addColorStop(1, SEP.dusk);
  ink(g, base, { f: lg, l: SEP.ink, lw });
  g.strokeStyle = SEP.ink; g.lineWidth = lw * 0.8;
  for (let i = 1; i < n; i++) {
    const h = 0.8 + (i / n) * (Lt - 0.8);
    const a = T(-6.2, h + 0.6), m = T(0, h - 0.5), b = T(6.2, h - 0.9);
    g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1] + 0.6, b[0], b[1]); g.stroke();
  }
  // the glass: a round bulb that narrows into the base, bending with the head
  const pts = [T(-6.1, Lt - 0.3), Hf(-0.4 * R, 0.05 * R), Hf(-0.62 * R, -0.3 * R)];
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.82 + (i / 12) * 1.36); pts.push(Hf(Math.cos(a) * R, -R + Math.sin(a) * R)); }
  pts.push(Hf(0.62 * R, -0.3 * R), Hf(0.4 * R, 0.05 * R), T(6.1, Lt - 0.3));
  const glass = path(pts, true, 0.9);
  const gg = g.createRadialGradient(C[0] - R * 0.3, C[1] - R * 0.35, R * 0.2, C[0], C[1], R * 1.15);
  gg.addColorStop(0, SHINE); gg.addColorStop(0.62, mix(SEP.paper, SHINE, glow)); gg.addColorStop(1, mix(SEP.cream, SEP.paper, glow));
  ink(g, glass, { f: gg, l: null });
  // the filament at the top of the glass: a coil between two posts, dark when off, white hot when lit
  const coil = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, th = t * TAU * 4.5; coil.push(Hf((-0.17 + 0.34 * t + 0.035 * Math.cos(th)) * R, (-1.64 + 0.045 * Math.sin(th)) * R)); }
  const posts = [[Hf(-0.17 * R, -1.62 * R), Hf(-0.05 * R, -1.4 * R)], [Hf(0.17 * R, -1.62 * R), Hf(0.05 * R, -1.4 * R)]];
  if (glow > 0.02) { g.strokeStyle = rgba(SHINE, glow); g.lineWidth = lw * 5; g.lineJoin = 'round'; g.stroke(poly(coil, false)); }
  g.strokeStyle = glow > 0.5 ? SEP.dusk : SEP.ink; g.lineJoin = 'round';
  g.lineWidth = lw * 0.8; for (const [a, b] of posts) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.lineWidth = lw * 0.75; g.stroke(poly(coil, false));
  ink(g, oval(...Hf(0, -1.38 * R), 0.075 * R, 0.05 * R), { f: SEP.wash, l: SEP.ink, lw: lw * 0.7 });
  // shine on the glass, then the outline over everything
  g.save(); g.clip(glass);
  g.strokeStyle = SHINE; g.lineCap = 'round'; g.lineWidth = R * 0.11;
  g.beginPath(); g.arc(C[0], C[1], R * 0.78, Math.PI * 1.12 + (J.headAngle * RAD), Math.PI * 1.42 + (J.headAngle * RAD)); g.stroke();
  g.restore();
  g.strokeStyle = SEP.ink; g.lineWidth = lw * 1.35; g.stroke(glass);
  // the rim where the glass meets the base
  ink(g, path([T(-6.9, Lt - 1.1, 1), T(6.9, Lt - 1.1, 1), T(6.5, Lt + 0.9, 1), T(-6.5, Lt + 0.9, 1)], true, 0.5), { f: SEP.mid, l: SEP.ink, lw });
  return { C, R, skin: SHINE };
}

function radio(g, J, P, W, B, lw, frame, time, bpm) {
  const { T, Hf } = frame, Lt = B.torso, turn = clamp(J.turn, 0, 1);
  const hw = 15.2, top = 24, bot = -2.4;  // the half-width, the arch's height over the shoulders, the bottom
  // the cabinet: straight sides, a pointed arch over the shoulders that bends with the head
  const archPts = (s, w = hw - 0.2, h = top) => {
    const out = [];
    for (let i = 1; i <= 6; i++) { const t = i / 7; out.push(Hf(s * w * (1 - t ** 1.6), -(Math.sin(t * Math.PI / 2) ** 0.8) * h)); }
    return out;
  };
  const left = archPts(-1), right = archPts(1).reverse();
  const peak = Hf(0, -top - 0.6);
  const cabPts = [T(-hw, bot, 1), T(-hw, Lt * 0.5), T(-hw + 0.2, Lt), ...left, [peak[0], peak[1], 1], ...right, T(hw - 0.2, Lt), T(hw, Lt * 0.5), T(hw, bot, 1)];
  const cab = path(cabPts, true, 0.9);
  // the side that turns toward us: lit from the upper left, so lighter than the front
  if (turn > 0.05) {
    const d = 6.5 * turn, lift = 0.22 * d;
    const edge = [T(-hw, bot - 2.4), T(-hw, Lt * 0.5), T(-hw + 0.2, Lt), ...left.slice(0, 5)];
    const back = edge.map(p => [p[0] - d, p[1] - lift]).reverse();
    ink(g, path([...edge.map((p, i) => (i === 0 ? [p[0], p[1], 1] : p)), ...back.map((p, i) => (i === back.length - 1 ? [p[0], p[1], 1] : p))], true, 0.7), { f: SEP.mid, l: SEP.ink, lw });
    g.strokeStyle = rgba(SEP.dusk, 0.7); g.lineWidth = lw * 0.7;
    const a = T(-hw - d * 0.5, bot - 1), b = T(-hw - d * 0.5, Lt + 2);
    g.beginPath(); g.moveTo(a[0], a[1] - lift * 0.5); g.lineTo(b[0], b[1] - lift * 0.5); g.stroke();
  }
  const wood = g.createLinearGradient(...T(-hw, Lt / 2), ...T(hw, Lt / 2));
  wood.addColorStop(0, SEP.dusk); wood.addColorStop(0.45, mix(SEP.dusk, SEP.deep, 0.6)); wood.addColorStop(1, SEP.deep);
  ink(g, cab, { f: wood, l: null });
  // a lighter bevel inside the edge, then the line
  g.save(); g.clip(cab);
  g.strokeStyle = rgba(SEP.wash, 0.55); g.lineWidth = 2.6; g.stroke(cab);
  g.strokeStyle = mix(SEP.dusk, SEP.deep, 0.5); g.lineWidth = 1.4; g.stroke(cab);
  g.restore();
  g.strokeStyle = SEP.ink; g.lineWidth = lw * 1.3; g.stroke(cab);
  // the plinth it stands on
  ink(g, path([T(-hw - 1.3, bot + 0.2, 1), T(hw + 1.3, bot + 0.2, 1), T(hw + 1.0, bot - 2.4, 1), T(-hw - 1.0, bot - 2.4, 1)], true, 0.5), { f: SEP.deep, l: SEP.ink, lw });
  g.strokeStyle = rgba(SEP.wash, 0.6); g.lineWidth = 0.6;
  { const a = T(-hw - 0.6, bot - 0.5), b = T(hw + 0.6, bot - 0.5); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  // the cloth grille that is the face, inside a carved arch
  const fy = -top * 0.36;  // the face's centre in head units
  const pw = 10.6, pb = 8.6;
  const panel = [T(-pw, Lt - pb, 1)];
  for (let i = 0; i <= 6; i++) { const t = i / 6; panel.push(Hf(-pw * (1 - t ** 1.7), -(Math.sin(t * Math.PI / 2) ** 0.85) * (top - 3.4))); }
  for (let i = 5; i >= 0; i--) { const t = i / 6; panel.push(Hf(pw * (1 - t ** 1.7), -(Math.sin(t * Math.PI / 2) ** 0.85) * (top - 3.4))); }
  panel.push(T(pw, Lt - pb, 1));
  const cloth = path(panel, true, 0.85);
  ink(g, cloth, { f: SEP.cream, l: SEP.ink, lw: lw * 1.1 });
  g.save(); g.clip(cloth);
  g.strokeStyle = rgba(SEP.wash, 0.45); g.lineWidth = lw * 0.45;
  for (let y = -top; y < Lt; y += 1.5) { const a = Hf(-pw, y), b = Hf(pw, y); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.restore();
  // the carved tracery under the mouth: three little pointed windows, the speaker behind them
  for (const s of [-1, 0, 1]) {
    const cx = s * 5.6, w = s ? 2.0 : 2.4, b0 = Lt - pb + 0.9, h0 = s ? 4.3 : 5.2;
    const win = path([T(cx - w, b0, 1), T(cx - w, b0 + h0 * 0.55), T(cx, b0 + h0, 1), T(cx + w, b0 + h0 * 0.55), T(cx + w, b0, 1)], true, 0.8);
    ink(g, win, { f: SEP.dusk, l: SEP.ink, lw: lw * 0.9 });
    g.strokeStyle = rgba(SEP.ink, 0.6); g.lineWidth = lw * 0.6;
    const a = T(cx, b0), m = T(cx, b0 + h0 * 0.8); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(m[0], m[1]); g.stroke();
  }
  // the dial: a half-moon window whose needle swings with the beat, and two knobs
  const dc = T(0, Lt - pb - 4.6);
  const dial = new Path2D();
  dial.moveTo(dc[0] - 4.6, dc[1] + 0.6); dial.arc(dc[0], dc[1] + 0.6, 4.6, Math.PI, 0); dial.closePath();
  ink(g, dial, { f: SEP.paper, l: SEP.ink, lw });
  g.strokeStyle = SEP.ink; g.lineWidth = lw * 0.6;
  for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI, r0 = i % 2 ? 3.7 : 3.3; g.beginPath(); g.moveTo(dc[0] + Math.cos(a) * r0, dc[1] + 0.6 + Math.sin(a) * r0); g.lineTo(dc[0] + Math.cos(a) * 4.3, dc[1] + 0.6 + Math.sin(a) * 4.3); g.stroke(); }
  const b = (Math.floor(time * 12 + 1e-6) / 12) * (bpm / 60);
  const needle = -Math.PI / 2 + 0.75 * Math.sin(Math.PI * b) + J.lean * 0.5 * RAD;
  g.lineWidth = lw * 1.1; g.beginPath(); g.moveTo(dc[0], dc[1] + 0.6); g.lineTo(dc[0] + Math.cos(needle) * 3.9, dc[1] + 0.6 + Math.sin(needle) * 3.9); g.stroke();
  for (const s of [-1, 1]) {
    const kc = T(s * 9.8, Lt - pb - 4.2);
    ink(g, circle(kc[0], kc[1], 2.3), { f: SEP.mid, l: SEP.ink, lw });
    g.fillStyle = SEP.cream; g.fill(oval(kc[0] - 0.7, kc[1] - 0.7, 0.75, 0.55));
  }
  // the finial on the peak
  const fc = Hf(0, -top - 2.2);
  ink(g, oval(fc[0], fc[1], 1.9, 1.7), { f: SEP.dusk, l: SEP.ink, lw });
  g.fillStyle = SEP.wash; g.fill(oval(fc[0] - 0.55, fc[1] - 0.55, 0.55, 0.4));
  return { C: Hf(0, fy), R: W.face.unit, skin: SEP.cream };
}

// ---------------------------------------------------------------- the figure

/**
 * Draws a character of the cast in pose `P` (from perform() in rig.js) with its feet at (x, y)
 * px, `k` px per unit; `flip` -1 faces it left. `time` drives the details that move on their own
 * (the needle, the rays), `bpm` the music's beat. A soft shadow lies on the ground under the feet
 * (`ground` px, default y; it shrinks as the figure leaves it; `shadow` false for none).
 */
export function drawToon(g, P, who, { x = 0, y = 0, k = 6, flip = 1, time = 0, bpm = 120, ground = null, shadow = true } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const lw = clamp(0.5 * k, 1.6, 5) / k;
  g.save();
  g.translate(x, y); g.scale(k * flip, k);
  if (shadow) {
    const gy = ground == null ? 0 : (ground - y) / k, lift = Math.max(0, gy - Math.max(J.legs[0].a[1], J.legs[1].a[1]) - B.ankle);
    const s = clamp(1 - lift / 70, 0.3, 1), ax = (J.legs[0].a[0] + J.legs[1].a[0]) / 2, spread = Math.abs(J.legs[0].a[0] - J.legs[1].a[0]);
    g.fillStyle = rgba(SEP.ink, 0.3 * s);
    g.beginPath(); g.ellipse(ax + 2, gy + 0.4, (spread / 2 + 14) * s, 2.4 * s, 0, 0, TAU); g.fill();
  }
  const sq = P.sq || 1; g.scale(1 / Math.sqrt(sq), sq);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const up = J.up, side = [-up[1], up[0]];
  const T = (s, h, c) => { const p = [J.pelvis[0] + side[0] * s + up[0] * h, J.pelvis[1] + side[1] * s + up[1] * h]; if (c) p.push(c); return p; };
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD, ca = Math.cos(ha), sa = Math.sin(ha);
  const Hf = (hx, hy, c) => { const p = [J.head[0] + hx * ca - hy * sa, J.head[1] + hx * sa + hy * ca]; if (c) p.push(c); return p; };
  const frame = { T, Hf };
  const armW = W.arm, legW = W.leg;
  const arm = (A, hand) => { hose(g, A.s, A.e, A.w, armW); glove(g, A.w, A.ah, hand, B.hand, lw); };
  if (W.kind === 'bulb' && (P.glow || 0) > 0.02) bulbGlow(g, Hf(0, -W.face.unit), W.face.unit, clamp(P.glow), lw, time);
  // behind: the far arm; then the legs and shoes
  arm(J.arms[1], P.fHand);
  for (const i of [1, 0]) { const Lg = J.legs[i]; hose(g, Lg.h, Lg.k, Lg.a, legW); shoe(g, Lg, W, lw); }
  // the body and the face
  const body = W.kind === 'radio' ? radio(g, J, P, W, B, lw, frame, time, bpm) : bulb(g, J, P, W, B, lw, frame, time);
  g.save();
  g.translate(body.C[0], body.C[1]); g.rotate(ha); g.scale(body.R, body.R);
  drawFace(g, P, W, { lw: lw / body.R, skin: body.skin });
  g.restore();
  // in front: the near arm
  arm(J.arms[0], P.nHand);
  g.restore();
  const hgt = heightOf(who);
  return { x: x - 24 * k, y: y - hgt * k * (P.sq || 1), w: 48 * k, h: hgt * k * (P.sq || 1) };
}

/** How tall a member of the cast stands, in units (multiply by `k` for px). */
export function heightOf(who) {
  const W = castOf(who), B = buildOf(W);
  return W.kind === 'radio' ? B.torso + 30 + B.thigh + B.shin + B.ankle : B.torso + B.neck + 2 * W.face.unit + B.thigh + B.shin + B.ankle;
}

/**
 * Where a figure drawn with these options has its face: the centre of the face, its unit (half
 * its width) and the top of the head, in the caller's px (for close-ups, signs and lines).
 */
export function faceOf(P, who, { x = 0, y = 0, k = 6, flip = 1 } = {}) {
  const W = castOf(who), B = buildOf(W), J = skeleton(P, B);
  const sq = P.sq || 1, sx = k * flip / Math.sqrt(sq), sy = k * sq;
  const ha = (J.headAngle + (P.nod || 0) * 7) * RAD;
  const off = W.kind === 'radio' ? -24 * 0.36 : -W.face.unit;
  const top = W.kind === 'radio' ? -26.5 : -2 * W.face.unit;
  const at = h => [J.head[0] - Math.sin(ha) * h, J.head[1] + Math.cos(ha) * h];
  const c = at(off), t = at(top);
  return { x: x + c[0] * sx, y: y + c[1] * sy, head: W.face.unit * k, top: y + t[1] * sy };
}
