/**
 * The cast of cel-anime-80s, drawn as cels of the era on the rig in rig.js: long egg-shaped
 * faces with a pointed chin, almond eyes with a heavy upper lash line, a tall layered iris and
 * two catch lights, a nose that is a shadow and a tick, hair in pointed locks over a darker
 * underlayer with one band of shine, shoulder-padded jackets. Every shape is a flat colour with
 * one hard shadow away from the key light, sometimes a hard highlight, a thin rim of the scene's
 * back light, and a coloured line a shade darker than its fill (never black).
 *
 * Heads are designed facing the viewer and turned by projecting each feature over an ellipsoid
 * head, so the same face holds from the front (`look` 0) to three-quarter (`look` 1).
 *
 *   drawFigure(g, pose, who, { x, y, k, flip, light, wind, time })
 *
 * `who` is a CAST entry (or its name), `k` px per unit (a figure is about 100 units tall),
 * `light` a LIGHTS entry: the colour model of the shot (day, dusk, night, neon). Returns the
 * figure's bounding box in the drawing's coordinates.
 */
import { skeleton, BUILD, clamp, lerp, TAU, RAD, hash } from './rig.js';
import { path, poly, oval, circle, cel, stroke, ribbon, flutter, mix, mul, rgba, crescent as crescentOf } from './cel.js';

// ---------------------------------------------------------------- colour models

/**
 * The lighting of a shot. `key` tints what the key light falls on, `shade` the hard shadows,
 * `rim` is the back light's colour (null: none), `skin` the lit and shaded skin of that light,
 * `dir` the key light's direction on screen (it comes from there).
 */
export const LIGHTS = {
  day: { key: '#ffffff', shade: '#b6a6dc', rim: null, skin: ['#ffe2cc', '#eda592'], dir: [-0.8, -1] },
  dusk: { key: '#ffe4cc', shade: '#9a76c0', rim: '#ffa45c', skin: ['#ffd4b4', '#d88a8a'], dir: [-0.8, -1] },
  night: { key: '#b3b2e8', shade: '#6a5aa6', rim: '#ff5aa8', skin: ['#efcfd6', '#a687b8'], dir: [-0.8, -1] },
  neon: { key: '#d2b8ff', shade: '#6a4a9e', rim: '#4ae4ff', skin: ['#ecc8e6', '#a678b8'], dir: [0.8, -1] },
  sunset: { key: '#ffcfa8', shade: '#a2658f', rim: '#ffd27a', skin: ['#ffc8a0', '#c97a7e'], dir: [0.9, -0.7] },
  /** Against the sun: the figure dimmed, its shadow away from the sun and a hot rim on the side of the sun (`dir` points to the sun). */
  backlit: { key: '#b88aae', shade: '#7c5290', rim: '#ffd27a', skin: ['#dca6a6', '#a87090'], dir: [-0.8, -0.5], rimSide: -1, keep: 0.08 },
};

const model = (c, L) => {
  const lit = mix(mul(c, L.key), c, L.keep ?? 0.25);
  const sh = mul(lit, L.shade);
  return { f: lit, s: sh, l: mix(sh, '#1c0a26', 0.55), h: mix(lit, '#ffffff', 0.45) };
};

// ---------------------------------------------------------------- the cast

/**
 * Each character: build (proportions on top of rig.js's BUILD), colours in daylight, hair
 * style, clothes. Original designs, of no existing show.
 */
export const CAST = {
  aki: {
    name: 'Aki', build: { head: 15.6, neck: 2.8, sw: 8.4, hw: 3.9, hip: 7.6, torso: 27.2, thigh: 23.2, shin: 22.4, upper: 16.0, fore: 14.8 },
    skin: '#ffe0c9', hair: '#3b2f6e', shine: '#7a6cc4', iris: '#d0742e', brow: '#2c2050', lash: '#1e1434',
    jacket: '#f2b630', rib: '#2c8f8a', top: '#f4eee6', tee: '#34448c', legs: '#2e3a66', shoe: '#f2efe8', stripe: '#e2425c', phones: '#e2425c',
    style: 'bob', coat: 'bomber', lips: '#e0828a',
  },
  ren: {
    name: 'Ren', build: { head: 15.0, neck: 3.0, sw: 10.0, hw: 4.3, hip: 7.4, torso: 29.4, thigh: 24.6, shin: 24.0, upper: 17.0, fore: 16.0 },
    skin: '#f6d2b6', hair: '#8a4a2a', shine: '#d08850', iris: '#3a6b9a', brow: '#4a2412', lash: '#2a140c',
    jacket: '#6d8fd0', rib: '#2a3566', top: '#2b2340', legs: '#3a3046', shoe: '#5a3a2a', stripe: '#5a3a2a', scarf: '#ff6b5a',
    style: 'spikes', coat: 'long', lips: '#c87a72',
  },
  mio: {
    name: 'Mio', build: { head: 15.8, neck: 2.8, sw: 8.0, hw: 3.9, hip: 7.8, torso: 26.6, thigh: 22.6, shin: 22.0, upper: 15.6, fore: 14.6 },
    skin: '#f9d9c2', hair: '#c4344e', shine: '#ff7a8a', iris: '#2f8a5a', brow: '#7a1a2a', lash: '#3a0c18',
    jacket: '#f4f1ea', rib: '#3a3a5a', top: '#41c7c2', legs: '#4a3358', shoe: '#2a2a3a', stripe: '#ffd23f', tie: '#ffd23f', glasses: true,
    style: 'tail', coat: 'lab', lips: '#d06a78',
  },
};
export const castOf = who => (typeof who === 'string' ? CAST[who] || CAST.aki : who);
export const buildOf = who => ({ ...BUILD, ...castOf(who).build });

// ---------------------------------------------------------------- head geometry

const HEAD = { a: 0.42, b: 0.5, phi: 27 };
/** Projects a point of the front-view head (x, y, depth sign d: +1 face side, -1 back) to the turn v. */
function proj(x, y, d, v, a = HEAD.a, b = HEAD.b) {
  const f = clamp(1 - (x / a) ** 2, 0, 1), z = d * b * Math.sqrt(f);
  const ph = HEAD.phi * v * RAD;
  return [x * Math.cos(ph) + z * Math.sin(ph), y];
}
const projAll = (pts, v, a, b) => pts.map(p => { const q = proj(p[0], p[1], p[2] ?? 1, v, a, b); return p[3] ? [q[0], q[1], 1] : q; });

// the face outline: front and three-quarter, the same points (near temple → chin → far temple, over the top)
const FACE_FRONT = [[-0.405, -0.7], [-0.415, -0.48], [-0.37, -0.27], [-0.2, -0.08], [0, 0, 1], [0.2, -0.08], [0.37, -0.27], [0.415, -0.48], [0.405, -0.7], [0.3, -0.92], [0, -1.0], [-0.3, -0.92]];
const FACE_34 = [[-0.39, -0.7], [-0.42, -0.47], [-0.35, -0.25], [-0.1, -0.07], [0.13, 0.0, 1], [0.26, -0.075], [0.355, -0.21], [0.41, -0.39], [0.4, -0.62], [0.32, -0.9], [0.02, -1.0], [-0.3, -0.94]];
const faceOutline = v => FACE_FRONT.map((p, i) => { const q = FACE_34[i]; const o = [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; if (p[2]) o.push(1); return o; });

// ---------------------------------------------------------------- drawing helpers

/** Fills several shapes as one silhouette with a clean outer line: lines first (double), fills on top. */
function group(g, shapes, fill, line, lw, shadow = null) {
  g.strokeStyle = line; g.lineWidth = lw * 2; g.lineJoin = 'round'; g.lineCap = 'round';
  for (const s of shapes) g.stroke(s);
  g.fillStyle = fill;
  for (const s of shapes) g.fill(s);
  if (shadow) { g.save(); const U = new Path2D(); for (const s of shapes) U.addPath(s); g.clip(U); shadow(g); g.restore(); }
}
const cap = (a, b, r1, r2 = r1) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, nx = -dy / L, ny = dx / L;
  const P = new Path2D();
  const a0 = Math.atan2(ny, nx);
  P.moveTo(a[0] + nx * r1, a[1] + ny * r1); P.lineTo(b[0] + nx * r2, b[1] + ny * r2);
  P.arc(b[0], b[1], r2, a0, a0 + Math.PI, true);
  P.lineTo(a[0] - nx * r1, a[1] - ny * r1);
  P.arc(a[0], a[1], r1, a0 + Math.PI, a0, true);
  P.closePath();
  return P;
};
/** A tube along joints with widths at each joint (a sleeve, a trouser leg). */
const tube = (pts, ws) => {
  const spine = [], n = 6;
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n; spine.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t), lerp(ws[i], ws[i + 1], t)]); }
  spine.push([...pts[pts.length - 1], ws[ws.length - 1]]);
  const out = ribbon(spine.map(p => [p[0], p[1]]), u => { const i = Math.min(spine.length - 1, Math.round(u * (spine.length - 1))); return spine[i][2]; });
  return path(out, true, 0.6);
};

// ---------------------------------------------------------------- hands

/**
 * Hand shapes in hand space: wrist at 0,0, fingers toward +y, thumb toward +x, in figure units.
 * Slender, with the fingers drawn as separate pieces under one outline.
 */
function handShapes(kind, s = 1) {
  const P = [], lines = [];
  const sc = pts => pts.map(p => [p[0] * s, p[1] * s, p[2]]);
  const fing = (x1, y1, x2, y2, r) => P.push(cap([x1 * s, y1 * s], [x2 * s, y2 * s], r * s, r * 0.86 * s));
  const palm = pts => P.push(path(sc(pts), true, 0.8));
  if (kind === 'fist' || kind === 'hold') {
    palm([[-1.5, -0.2], [-1.9, 1.8], [-1.8, 3.9], [-0.9, 4.9], [0.6, 5.1], [1.8, 4.4], [2.1, 2.4], [1.5, -0.2]]);
    fing(1.4, 1.2, 2.0, 3.4, 0.72); fing(2.0, 3.4, 0.9, 3.9, 0.62);
    lines.push(sc([[-1.6, 3.2], [-0.4, 3.0]]), sc([[-1.2, 4.4], [-0.2, 3.9]]));
  } else if (kind === 'point') {
    palm([[-1.5, -0.2], [-1.9, 1.9], [-1.6, 3.9], [-0.6, 4.6], [1.0, 4.6], [1.9, 3.6], [2.0, 1.8], [1.5, -0.2]]);
    fing(0.9, 3.4, 1.2, 8.6, 0.58);
    fing(1.5, 1.4, 2.3, 3.6, 0.6); fing(2.3, 3.6, 1.6, 4.4, 0.5);
    lines.push(sc([[-1.5, 3.5], [-0.2, 3.5]]), sc([[-1.1, 4.3], [0.2, 4.1]]));
  } else if (kind === 'open') {
    palm([[-1.6, -0.2], [-2.0, 2.0], [-1.8, 4.2], [1.6, 4.4], [2.0, 2.2], [1.5, -0.2]]);
    fing(-1.4, 3.8, -2.2, 6.6, 0.48); fing(-0.5, 4.1, -0.8, 7.7, 0.52); fing(0.5, 4.1, 0.6, 7.6, 0.52); fing(1.3, 3.8, 1.8, 6.6, 0.46);
    fing(1.4, 1.0, 3.3, 2.6, 0.62); fing(3.3, 2.6, 4.1, 3.9, 0.5);
  } else {
    // relaxed: fingers together and a little curled toward the palm
    palm([[-1.5, -0.2], [-1.9, 2.0], [-1.8, 4.0], [1.7, 4.2], [1.9, 2.0], [1.5, -0.2]]);
    fing(-1.25, 3.7, -1.5, 6.0, 0.5); fing(-0.4, 3.9, -0.55, 6.9, 0.52); fing(0.45, 3.9, 0.35, 6.8, 0.52); fing(1.2, 3.7, 1.05, 6.0, 0.48);
    fing(1.4, 1.2, 2.3, 3.5, 0.6); fing(2.3, 3.5, 2.1, 4.6, 0.5);
  }
  return { P, lines };
}
function drawHand(g, kind, at, angle, C, lw, size = 1, mirror = 1, sx = 1) {
  const { P, lines } = handShapes(kind, size);
  g.save(); g.translate(at[0], at[1]); g.rotate(-angle * RAD); g.scale(mirror, 1);
  group(g, P, C.f, C.l, lw * 0.9, gg => { gg.fillStyle = C.s; gg.fill(poly([[-3 * sx, 4.6 * size], [3, 3.4 * size], [3, 10 * size], [-3, 10 * size]])); });
  for (const l of lines) stroke(g, l, C.l, lw * 0.7);
  g.restore();
}

// ---------------------------------------------------------------- eyes, brows, mouth

function eye(g, o) {
  const { cx, cy, w, h, dir, P, C } = o;
  const open = clamp(P.open, 0, 1.35), lid = P.lid;
  const X = uu => cx + dir * uu * w / 2;
  const kind = P.eyes;
  const lw = o.lw;
  if (kind === 'happy') {
    // closed upward arcs: the eye smiles
    stroke(g, [[X(-1), cy + h * 0.15], [X(-0.2), cy - h * 0.38], [X(1), cy + h * 0.1]], C.lash, lw * 2.4);
    stroke(g, [[X(0.85), cy + h * 0.02], [X(1.25), cy - h * 0.28]], C.lash, lw * 1.6);
    return;
  }
  if (kind === 'wince') {
    stroke(g, [[X(1), cy - h * 0.4], [X(-0.7), cy + h * 0.05], [X(1), cy + h * 0.4]], C.lash, lw * 2.2);
    return;
  }
  if (kind === 'shut' || open < 0.08) {
    stroke(g, [[X(-1), cy + h * 0.05], [X(0), cy + h * 0.28], [X(1.05), cy - h * 0.02]], C.lash, lw * 2.4);
    stroke(g, [[X(0.95), cy], [X(1.25), cy - h * 0.18]], C.lash, lw * 1.4);
    return;
  }
  const inY = cy + h * 0.12, outY = cy - h * 0.06;
  const topY = cy - h * 0.55 * open + lid * h * 0.34;
  const botY = cy + h * 0.46 * Math.min(1, open + 0.2);
  const white = path([[X(-1), inY, 1], [X(-0.45), topY + h * 0.06], [X(0.35), topY], [X(1), outY, 1], [X(0.5), botY], [X(-0.45), botY - h * 0.03]]);
  g.save(); g.clip(white);
  g.fillStyle = C.white; g.fill(white);
  g.fillStyle = C.whiteShade; g.fillRect(cx - w, topY - h, w * 2, h * 1.2);
  const ps = P.pupil, iw = w * 0.24 * ps * o.irisW, ih = h * 0.47 * ps;
  const ix = cx + dir * w * 0.03 + P.gx * w * 0.16, iy = cy + h * 0.06 + P.gy * h * 0.16;
  const IR = oval(ix, iy, iw, ih);
  g.fillStyle = C.iris; g.fill(IR);
  g.save(); g.clip(IR);
  // Two curved paint holds, cut into the iris from under the upper lid.
  g.fillStyle = C.irisDark; g.fill(oval(ix, iy - ih * .9, iw * 1.65, ih * .95));
  g.fillStyle = C.irisDeep; g.fill(oval(ix, iy - ih, iw * 1.38, ih * .52));
  g.fillStyle = C.pupil; g.fill(oval(ix, iy + ih * 0.02, iw * 0.45, ih * 0.5));
  g.fillStyle = C.irisLight;
  const ray = (a, r) => [ix + iw * Math.cos(a) * r, iy + ih * Math.sin(a) * r];
  // Paint tapered spokes into the lower crescent. Stick to the iris as the gaze turns.
  for (const a of [.28, .54, .82, 2.24, 2.56, 2.81]) {
    g.beginPath(); g.moveTo(...ray(a, .54)); g.lineTo(...ray(a - .095, .92));
    g.lineTo(...ray(a + .095, .92)); g.fill();
  }
  g.fill(oval(ix, iy + ih * .85, iw * .75, ih * .3));
  g.restore();
  g.strokeStyle = C.lash; g.lineWidth = lw * 0.7; g.stroke(IR);
  g.fillStyle = '#ffffff';
  g.fill(oval(ix - dir * iw * 0.3 - iw * 0.08, iy - ih * 0.36, iw * 0.42, ih * 0.27, -0.45));
  g.fill(circle(ix + dir * iw * 0.42, iy + ih * 0.36, iw * 0.19));
  g.restore();
  // the lower lid, a thin line at the outer half
  stroke(g, [[X(0.98), outY + h * 0.14], [X(0.5), botY + h * 0.02], [X(0.05), botY + h * 0.04]], C.lid, lw * 0.75);
  // the upper lash line: heavy, thickest at the outer corner, flicked out
  const t = h * 0.2;
  const lash = path([[X(-1.04), inY + h * 0.02, 1], [X(-0.45), topY + h * 0.06 - t * 0.55], [X(0.35), topY - t * 0.75], [X(0.95), outY - t * 0.95], [X(1.28), outY - t * 2.0, 1],
    [X(1.04), outY + t * 0.45], [X(0.35), topY + t * 0.45], [X(-0.45), topY + h * 0.06 + t * 0.3], [X(-0.98), inY + t * 0.55, 1]]);
  g.fillStyle = C.lash; g.fill(lash);
  // the crease above
  stroke(g, [[X(-0.3), topY - h * 0.26], [X(0.45), topY - h * 0.3], [X(1.02), outY - h * 0.32]], C.lid, lw * 0.7);
}

function brow(g, o) {
  const { cx, cy, w, dir, P, C, lw } = o;
  const X = uu => cx + dir * uu * w / 2;
  const yi = cy - P.browIn * 0.06, yo = cy - P.browOut * 0.05 + 0.012;
  const arch = 0.022 + 0.01 * P.browOut;
  const b = ribbon([[X(-0.85), yi], [X(-0.2), (yi + yo) / 2 - arch], [X(0.55), yo - arch * 0.6], [X(1.1), yo + 0.02]], u => (1 - u * 0.75) * 0.034);
  g.fillStyle = C.brow; g.fill(path(b, true, 0.5));
}

function mouth(g, o) {
  const { cx, cy, w, P, C, lw, v } = o;
  const m = P.mouth, jaw = clamp(P.jaw, 0, 1.2);
  const hw = w / 2, L = cx - hw * (1 - 0.25 * v), R = cx + hw;
  const inside = (shape, teeth = false, tongue = true) => {
    g.fillStyle = C.mouth; g.fill(shape);
    g.save(); g.clip(shape);
    if (tongue) { g.fillStyle = C.tongue; g.fill(oval(cx + 0.01, cy + jaw * 0.07 + 0.02, hw * 0.7, 0.04)); }
    if (teeth) { g.fillStyle = '#ffffff'; g.fillRect(L - 0.1, cy - 0.06, R - L + 0.2, 0.05); }
    g.restore();
    g.strokeStyle = C.lip; g.lineWidth = lw * 0.9; g.stroke(shape);
  };
  switch (m) {
    case 'A': case 'shout': case 'laugh': case 'grin': {
      const h = (m === 'grin' ? 0.05 : m === 'laugh' ? 0.1 : 0.04 + 0.075 * jaw) + (m === 'shout' ? 0.04 : 0);
      const up = m === 'grin' || m === 'laugh' ? 0.025 : 0;
      inside(path([[L, cy - up, 1], [cx, cy + 0.004], [R, cy - up * 1.2, 1], [cx + hw * 0.4, cy + h * 0.85], [cx - hw * 0.3, cy + h * 0.9]]), m === 'grin' || m === 'laugh');
      break;
    }
    case 'E': inside(path([[L, cy, 1], [R, cy - 0.004, 1], [cx + hw * 0.3, cy + 0.035 + 0.02 * jaw], [cx - hw * 0.3, cy + 0.035 + 0.02 * jaw]]), true, false); break;
    case 'O': case 'o': {
      const r = hw * (m === 'o' ? 0.42 : 0.5);
      inside(oval(cx + hw * 0.08, cy + 0.02 + 0.02 * jaw, r, 0.03 + 0.045 * jaw + (m === 'o' ? 0.01 : 0)));
      break;
    }
    case 'teeth': {
      const sh = path([[L, cy, 1], [R, cy - 0.01, 1], [R - 0.01, cy + 0.04, 1], [L + 0.01, cy + 0.045, 1]]);
      g.fillStyle = '#ffffff'; g.fill(sh); g.strokeStyle = C.lip; g.lineWidth = lw; g.stroke(sh);
      stroke(g, [[L + 0.01, cy + 0.022], [R - 0.01, cy + 0.018]], C.lip, lw * 0.6);
      break;
    }
    case 'smile': stroke(g, [[L - 0.005, cy - 0.022], [cx, cy + 0.012], [R + 0.01, cy - 0.028]], C.lip, lw * 1.1); break;
    case 'smirk': stroke(g, [[L + 0.01, cy + 0.004], [cx, cy + 0.008], [R + 0.01, cy - 0.034]], C.lip, lw * 1.1); break;
    case 'frown': stroke(g, [[L, cy + 0.02], [cx, cy - 0.008], [R, cy + 0.024]], C.lip, lw * 1.1); break;
    case 'wavy': stroke(g, [[L, cy + 0.01], [L + (R - L) * 0.33, cy - 0.01], [L + (R - L) * 0.66, cy + 0.014], [R, cy - 0.006]], C.lip, lw * 1.05); break;
    case 'set': stroke(g, [[L, cy + 0.008], [R, cy + 0.004]], C.lip, lw * 1.2); break;
    default: stroke(g, [[L + 0.01, cy], [R - 0.005, cy - 0.003]], C.lip, lw * 1.05);
  }
}

// ---------------------------------------------------------------- hair

/**
 * Hair in head space as real depth: points [x, y, z, tip] with z toward the viewer (the
 * forehead's front is at z ≈ 0.55, the back of the skull at z ≈ -0.6). They turn with the head
 * like the features, so locks at the back swing out behind the head in three-quarter view and
 * the fringe slides with the face. `tip` marks a sharp point that streams in the wind.
 *  - `back`: the underside and the back of the hair, behind the face (the darker hair colour);
 *  - `front`: the locks over the face, drawn after it;
 *  - `shine`: the band of light across the crown.
 */
const HZ = (x, lift = 0.05) => 0.52 * Math.sqrt(Math.max(0, 1 - (x / 0.47) ** 2)) + lift;
const F = (x, y, tip = 0, lift = 0.05) => (tip ? [x, y, HZ(x, lift), 1] : [x, y, HZ(x, lift)]);
/** A band of shine across the crown: an arched top edge and a toothed lower edge. */
function shineBand(x0, x1, y, h, teeth, bulge = 0.06, z = 0.34) {
  const top = [], bot = [], n = teeth * 2;
  for (let i = 0; i <= 8; i++) { const u = i / 8, x = lerp(x0, x1, u); top.push([x, y - Math.sin(u * Math.PI) * bulge, z * Math.sqrt(Math.max(0, 1 - (x / 0.6) ** 2))]); }
  for (let i = n; i >= 0; i--) {
    const u = i / n, x = lerp(x0, x1, u);
    const yy = y - Math.sin(u * Math.PI) * bulge + h * (i % 2 ? 1.6 : 0.7) * Math.sin(Math.PI * clamp(u * 0.9 + 0.05));
    const q = [x, yy, z * Math.sqrt(Math.max(0, 1 - (x / 0.6) ** 2))];
    if (i % 2) q.push(1);
    bot.push(q);
  }
  return [...top, ...bot];
}
const HAIR = {
  // Aki: a chin-length bob, heavy fringe in five points, the ends flicked inward at the jaw
  bob: {
    back: [[
      [-0.6, -0.62, -0.08], [-0.6, -0.34, -0.14], [-0.58, -0.08, -0.2], [-0.62, 0.03, -0.18, 1], [-0.47, -0.06, -0.34], [-0.42, 0.05, -0.42, 1], [-0.27, -0.08, -0.52],
      [-0.1, -0.0, -0.6, 1], [0.02, -0.1, -0.62], [0.14, -0.0, -0.6, 1], [0.27, -0.08, -0.52], [0.42, 0.05, -0.42, 1], [0.47, -0.06, -0.34], [0.6, 0.03, -0.18, 1],
      [0.56, -0.08, -0.2], [0.57, -0.34, -0.14], [0.58, -0.62, -0.08], [0.5, -0.92, -0.12], [0.27, -1.08, -0.16], [0, -1.13, -0.2], [-0.27, -1.08, -0.16], [-0.5, -0.92, -0.12],
    ]],
    front: [[
      // near side lock, outer edge from its tip up over the crown
      [-0.6, -0.02, 0.0, 1], [-0.59, -0.3, 0.0], [-0.61, -0.6, -0.02], [-0.55, -0.86, -0.04], [-0.36, -1.04, -0.06], [-0.1, -1.12, -0.07], [0.16, -1.11, -0.07], [0.4, -1.0, -0.06],
      [0.55, -0.8, -0.04], [0.58, -0.56, -0.02], [0.56, -0.3, 0.0], [0.58, -0.02, 0.0, 1],
      // the far lock's ends and inner edge
      [0.5, -0.12, 0.06], [0.45, -0.02, 0.1, 1], [0.38, -0.13, 0.15], [0.3, -0.05, 0.2, 1], [0.35, -0.2, 0.2], [0.39, -0.42, 0.16], [0.42, -0.6, 0.13],
      // the fringe, far to near
      F(0.34, -0.54, 1), F(0.26, -0.67), F(0.17, -0.5, 1), F(0.08, -0.63), F(0.0, -0.46, 1), F(-0.09, -0.64), F(-0.18, -0.5, 1), F(-0.27, -0.67), F(-0.35, -0.55, 1),
      // the near lock's inner edge and ends
      [-0.42, -0.6, 0.13], [-0.39, -0.42, 0.16], [-0.35, -0.2, 0.2], [-0.3, -0.05, 0.2, 1], [-0.38, -0.13, 0.15], [-0.46, -0.02, 0.1, 1], [-0.51, -0.12, 0.06],
    ]],
    shine: shineBand(-0.4, 0.42, -0.86, 0.05, 6, 0.1),
  },
  // Ren: a shock of spikes swept back from a fringe of three long points
  spikes: {
    back: [[
      [-0.5, -0.84, -0.22], [-0.56, -0.55, -0.26], [-0.52, -0.34, -0.32], [-0.5, -0.14, -0.4, 1], [-0.33, -0.27, -0.5], [-0.2, -0.12, -0.56, 1], [-0.04, -0.27, -0.6],
      [0.1, -0.14, -0.58, 1], [0.24, -0.28, -0.52], [0.4, -0.16, -0.44, 1], [0.48, -0.34, -0.34], [0.56, -0.55, -0.26], [0.5, -0.84, -0.22], [0.28, -1.04, -0.22], [0, -1.1, -0.22], [-0.28, -1.04, -0.22],
    ]],
    front: [[
      [-0.46, -0.56, 0.06], [-0.7, -0.6, -0.24, 1], [-0.53, -0.74, -0.06], [-0.8, -0.9, -0.34, 1], [-0.54, -0.96, -0.1], [-0.66, -1.2, -0.38, 1], [-0.33, -1.08, -0.06],
      [-0.28, -1.36, -0.32, 1], [-0.06, -1.13, -0.02], [0.08, -1.38, -0.28, 1], [0.2, -1.11, 0.0], [0.44, -1.26, -0.26, 1], [0.44, -1.0, -0.02], [0.7, -1.0, -0.26, 1],
      [0.52, -0.82, 0.0], [0.66, -0.64, -0.2, 1], [0.46, -0.6, 0.08],
      F(0.4, -0.5, 1), F(0.3, -0.68), F(0.21, -0.45, 1), F(0.12, -0.66), F(0.03, -0.4, 1), F(-0.05, -0.65), F(-0.17, -0.47, 1), F(-0.27, -0.69), F(-0.38, -0.52, 1), [-0.44, -0.6, 0.14],
    ]],
    shine: shineBand(-0.38, 0.4, -0.9, 0.045, 5, 0.08),
  },
  // Mio: pulled up into a high ponytail, a swept fringe, a lock in front of each ear
  tail: {
    back: [[
      [-0.52, -0.8, -0.2], [-0.54, -0.5, -0.24], [-0.48, -0.3, -0.3], [-0.3, -0.24, -0.46], [0, -0.26, -0.56], [0.3, -0.24, -0.46], [0.48, -0.3, -0.3], [0.54, -0.5, -0.24],
      [0.52, -0.8, -0.2], [0.3, -1.04, -0.22], [0, -1.1, -0.24], [-0.3, -1.04, -0.22],
    ]],
    front: [
      [
        [-0.47, -0.5, 0.06], [-0.53, -0.76, -0.02], [-0.42, -0.98, -0.06], [-0.12, -1.1, -0.08], [0.2, -1.08, -0.07], [0.44, -0.94, -0.04], [0.53, -0.7, -0.01], [0.5, -0.44, 0.05],
        [0.47, -0.26, 0.07], [0.43, -0.1, 0.1, 1], [0.38, -0.3, 0.15], [0.42, -0.54, 0.14],
        F(0.37, -0.5, 1), F(0.27, -0.66), F(0.17, -0.48, 1), F(0.04, -0.66), F(-0.07, -0.5, 1), F(-0.17, -0.7), F(-0.3, -0.56, 1), [-0.41, -0.62, 0.15],
        [-0.39, -0.44, 0.16], [-0.36, -0.24, 0.19], [-0.32, -0.1, 0.2, 1], [-0.45, -0.24, 0.06], [-0.5, -0.4, 0.04],
      ],
    ],
    shine: shineBand(-0.38, 0.4, -0.87, 0.045, 5, 0.09),
    tie: [-0.12, -1.0, -0.78],
  },
};

// ---------------------------------------------------------------- the head

function drawHead(g, P, W, C, lw, time, light) {
  const v = clamp(P.look, 0, 1.1);
  const H = HAIR[W.style] || HAIR.bob;
  const wind = P.wind || 0;
  const ph = Math.floor(time * 12 + 1e-6) % 4;
  const cphi = Math.cos(HEAD.phi * v * RAD), sphi = Math.sin(HEAD.phi * v * RAD);
  const hp = p => [p[0] * cphi + p[2] * sphi, p[1]];
  // tips stream back (toward -x) in the wind, on a four-drawing cycle on twos
  const flow = pts => pts.map((p, i) => {
    const q = hp(p);
    if (p[3]) {
      if (wind > 0) {
        const k = wind * (0.09 + 0.05 * Math.sin(ph * Math.PI / 2 + i * 1.7));
        q[0] -= k * (1.2 - 0.4 * (p[2] > 0.3)); q[1] -= k * 0.35;
      }
      q.push(1);
    }
    return q;
  });
  const hairCel = { f: C.hair, s: C.hairDeep, so: [-0.07 * light.sx, -0.075], rim: C.rim ? { c: C.rim, d: [-0.03 * light.rx, -0.02] } : null, l: C.hairLine, lw: lw * 1.05 };
  // behind the head: the ponytail, then the back and underside of the hair
  if (W.style === 'tail') {
    const [tx, ty] = hp(H.tie);
    const sway = wind * (0.06 + 0.04 * Math.sin(ph * Math.PI / 2));
    const sp = flutter(tx, ty, Math.PI * lerp(0.86, 0.99, wind) + 0.06 * Math.sin(ph * Math.PI / 2) * (0.3 + wind), 1.12 + 0.22 * wind, 10, 0.05 + sway, 1.1, ph * Math.PI / 2, lerp(-0.95, -0.2, wind));
    const tail = ribbon(sp, u => 0.36 * (1 - u) ** 0.75 * (0.7 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 2.0))) + 0.015);
    cel(g, path(tail, true, 0.7), { ...hairCel, so: [-0.05 * light.sx, -0.06] });
  }
  for (const lock of H.back) cel(g, path(flow(lock)), { f: C.hairDeep, s: mix(C.hairDeep, '#0c0418', 0.35), so: [-0.05 * light.sx, -0.05], l: C.hairLine, lw: lw * 1.05 });
  if (W.style === 'tail') {
    const [tx, ty] = hp(H.tie);
    cel(g, oval(tx + 0.02, ty + 0.02, 0.07, 0.06, -0.5), { f: C.tie.f, s: C.tie.s, so: [-0.02 * light.sx, -0.02], l: C.tie.l, lw });
  }
  // the face, with its hard shadow away from the key light
  const face = path(faceOutline(v));
  cel(g, face, { f: C.skin, s: C.skinShade, so: [-0.11 * light.sx, -0.05], rim: C.rim ? { c: C.rim, d: [-0.025 * light.rx, -0.012] } : null, l: C.skinLine, lw: lw * 0.85 });
  // ears, where the hair leaves them uncovered
  if (W.style === 'spikes') {
    for (const side of [-1, 1]) {
      if (side === 1 && v > 0.35) continue;
      const ex = side * 0.425 * cphi - 0.03 * sphi, s = side;
      cel(g, path([[ex - s * 0.015, -0.5], [ex + s * 0.05, -0.51], [ex + s * 0.08, -0.41], [ex + s * 0.05, -0.29], [ex - s * 0.02, -0.28]]), { f: C.skin, s: C.skinShade, so: [0.025 * s, -0.02], l: C.skinLine, lw: lw * 0.8 });
      stroke(g, [[ex + s * 0.03, -0.46], [ex + s * 0.05, -0.39], [ex + s * 0.02, -0.33]], C.skinLine, lw * 0.6);
    }
  }
  // the fringe's shadow on the forehead
  g.save(); g.clip(face);
  g.fillStyle = C.skinShade;
  g.fill(path(flow(H.front[0]).map(p => [p[0] + 0.035 * light.sx, p[1] + 0.07, p[2]])));
  g.restore();
  // features: projected anchors
  const nod = P.nod * 0.035;
  const eyeY = -0.385 + nod, wN = 0.255 * lerp(1, 0.98, v), wF = 0.255 * lerp(1, 0.62, v);
  const [nx] = proj(-0.185, eyeY, 1, v), [fx] = proj(0.185, eyeY, 0.86, v);
  const eh = 0.155;
  for (const [x, w, d] of [[nx, wN, -1], [fx, wF, 1]]) {
    eye(g, { cx: x, cy: eyeY, w, h: eh, dir: d, P, C, lw: lw * 0.62, irisW: d === 1 ? lerp(1, 0.78, v) : 1 });
    brow(g, { cx: x + d * 0.01, cy: eyeY - 0.15, w: w * 1.05, dir: d, P, C, lw });
  }
  // the nose: a shadow plane and one tick
  const [tx] = proj(0, -0.22 + nod, 1.16, v);
  g.fillStyle = C.skinShade;
  g.fill(poly([[tx - 0.005, -0.31 + nod], [tx + 0.025 * (0.4 + v), -0.215 + nod], [tx - 0.03, -0.205 + nod]]));
  stroke(g, [[tx + 0.012, -0.24 + nod], [tx + 0.028, -0.212 + nod], [tx - 0.012, -0.2 + nod]], C.skinLine, lw * 0.6);
  // the mouth
  const [mx] = proj(0, -0.11 + nod, 0.66, v);
  mouth(g, { cx: mx, cy: -0.105 + nod * 1.2, w: lerp(0.14, 0.12, v), P, C, lw: lw * 0.6, v });
  // blush and sweat
  if (P.blush > 0.05) {
    g.fillStyle = rgba(C.blush, 0.35 * clamp(P.blush));
    g.fill(oval(nx - 0.01, -0.24, 0.07, 0.022)); g.fill(oval(fx - 0.01, -0.24, 0.05 * lerp(1, 0.6, v), 0.02));
  }
  if (W.glasses) {
    g.strokeStyle = C.frame; g.lineWidth = lw * 1.1;
    g.stroke(oval(nx, eyeY + 0.01, wN * 0.62, 0.11)); g.stroke(oval(fx, eyeY + 0.01, wF * 0.62, 0.11));
    stroke(g, [[nx + wN * 0.6, eyeY - 0.01], [fx - wF * 0.6, eyeY - 0.01]], C.frame, lw);
    // a glint across the near lens
    g.save(); g.clip(oval(nx, eyeY + 0.01, wN * 0.62, 0.11));
    g.fillStyle = rgba('#ffffff', 0.55);
    g.fill(poly([[nx - 0.12, eyeY - 0.02], [nx - 0.06, eyeY - 0.12], [nx - 0.02, eyeY - 0.12], [nx - 0.08, eyeY - 0.02]]));
    g.restore();
  }
  // the hair over the face (its rim light only outside the face), then its shine
  for (const lock of H.front) {
    const L = path(flow(lock));
    cel(g, L, { ...hairCel, rim: null, l: null });
    if (C.rim) {
      g.save(); g.clip(L);
      const out = new Path2D(); out.rect(-3, -3, 6, 6); out.addPath(face); g.clip(out, 'evenodd');
      g.fillStyle = C.rim; g.fill(crescentOf(L, [-0.03 * light.rx, -0.02]), 'evenodd');
      g.restore();
    }
    g.strokeStyle = C.hairLine; g.lineWidth = lw * 1.05; g.lineJoin = 'round'; g.stroke(L);
  }
  g.fillStyle = C.hairShine;
  g.fill(path(flow(H.shine)));
  if (P.sweat > 0.05) {
    const sx = 0.36 * cphi + 0.25 * sphi + 0.05, sy = -0.72;
    cel(g, path([[sx, sy - 0.11, 1], [sx + 0.05, sy - 0.01], [sx, sy + 0.04], [sx - 0.05, sy - 0.01]]), { f: '#cfefff', s: '#8fc7ef', so: [-0.015, -0.02], l: '#3d6fa8', lw: lw * 0.7 });
  }
}

// ---------------------------------------------------------------- the body

/**
 * The torso's frame: `at(s, d)` is the point `s` units across (near side negative) and `d`
 * units down from the neck's foot, along the leaning torso; `N(w, d)` and `Fr(w, d)` are the near
 * and far edges at half-width `w`, foreshortened by the turn.
 */
function frameOf(J) {
  const up = J.up, side = [-up[1], up[0]], t = J.turn;
  const at = (s, d) => [J.neck[0] + side[0] * s - up[0] * d, J.neck[1] + side[1] * s - up[1] * d];
  const kn = 1 - 0.04 * t, kf = 1 - 0.58 * t, cx = 2.4 * t;
  const N = (w, d, sharp) => { const q = at(cx - w * kn, d); if (sharp) q.push(1); return q; };
  const Fr = (w, d, sharp) => { const q = at(cx + w * kf, d); if (sharp) q.push(1); return q; };
  return { at, N, Fr, cx, t };
}

/** The outline of the jacket or coat body from the collar to the hem. */
function torsoShape(J, B, W) {
  const { N, Fr } = frameOf(J);
  const sw = B.sw, hip = B.hip, L = B.torso;
  if (W.coat === 'bomber') {
    const side = (E, far) => [E(2.6, -1.0), E(sw * 0.7, 1.4 + far), E(sw + 0.5, 3.8 + far), E(sw + 0.9, 6.4 + far * 0.6), E(sw - 0.2, 10.5), E(sw - 1.4 + far * 0.8, 15.5), E(hip + 0.2, L - 4.4), E(hip - 0.4, L - 1.8, true)];
    const n = side(N, 0), f = side(Fr, 0.9).reverse();
    return path([...n, N(hip - 1.4, L + 1.2, true), Fr(hip - 1.4, L + 1.2, true), ...f]);
  }
  if (W.coat === 'long') {
    const side = (E, far) => [E(2.4, -1.0), E(sw * 0.7, 1.4 + far), E(sw + 0.3, 3.8 + far), E(sw + 0.6, 6.4 + far * 0.6), E(sw - 0.6, 11.5), E(sw - 2.6, 18.5), E(hip - 0.4, L - 3), E(hip + 0.8, L + 2.5)];
    return path([...side(N, 0), N(hip + 0.6, L + 3.2, true), Fr(hip + 0.6, L + 3.2, true), ...side(Fr, 0.9).reverse()]);
  }
  const side = (E, far) => [E(2.2, -1.0), E(sw * 0.7, 1.4 + far), E(sw + 0.1, 3.8 + far), E(sw + 0.3, 6.2 + far * 0.6), E(sw - 0.9, 11.5), E(sw - 2.2, 18.5), E(hip - 0.2, L - 3), E(hip + 0.6, L + 2.2)];
  return path([...side(N, 0), N(hip + 0.5, L + 3, true), Fr(hip + 0.5, L + 3, true), ...side(Fr, 0.9).reverse()]);
}

function drawArm(g, A, B, C, lw, handKind, light, W, sleeve = 1) {
  const s = A.s, e = A.e, w = A.w;
  const ws = W.coat === 'bomber' ? [6.2, 5.0, 4.3] : W.coat === 'lab' ? [5.4, 4.6, 4.4] : [5.8, 4.7, 4.3];
  const sl = tube([s, e, w], ws.map(x => x * sleeve));
  cel(g, sl, { f: C.coat.f, s: C.coat.s, so: [-1.3 * light.sx, -1.2], rim: C.rim ? { c: C.rim, d: [-0.45 * light.rx, -0.35] } : null, l: C.coat.l, lw });
  const dx = w[0] - e[0], dy = w[1] - e[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  // Tension creases fan from inside the bend, opening as the wrist turns.
  const bend = ((s[0] - e[0]) * uy - (s[1] - e[1]) * ux) / (Math.hypot(s[0] - e[0], s[1] - e[1]) || 1);
  const F = (along, across) => [e[0] + ux * along + uy * across * bend, e[1] + uy * along - ux * across * bend];
  g.save(); g.clip(sl); g.fillStyle = C.coat.s;
  for (const i of [0, 1]) {
    g.beginPath(); g.moveTo(...F(i * 2, 2.7)); g.lineTo(...F(2.6 + i * 1.3, -.9 + .7 * i));
    g.lineTo(...F(.9 + i * 2, 2.7)); g.fill();
  }
  g.restore();
  stroke(g, [[e[0] - uy * 1.2 - ux * 0.6, e[1] + ux * 1.2 - uy * 0.6], [e[0] + ux * 0.8, e[1] + uy * 0.8]], C.coat.l, lw * 0.7);
  if (handKind === 'pocket') {
    // the hand is in a pocket: the cuff goes into a pocket mouth of the trousers or the coat
    const pc = C.coat;
    const q = [w[0] - ux * 2.2, w[1] - uy * 2.2];
    cel(g, path([[q[0] - 2.6, q[1] - 1.0, 1], [q[0] + 2.4, q[1] - 1.8, 1], [q[0] + 2.7, q[1] + 2.6, 1], [q[0] - 2.3, q[1] + 3.0, 1]]), { f: pc.f, s: pc.s, so: [-0.8 * light.sx, -0.6], l: pc.l, lw });
    stroke(g, [[q[0] - 2.4, q[1] - 0.8], [q[0] + 2.2, q[1] - 1.6]], pc.l, lw * 1.4);
    return;
  }
  if (W.coat === 'bomber' || W.coat === 'lab') {
    const c0 = [w[0] - ux * 2.0, w[1] - uy * 2.0];
    cel(g, cap(c0, [w[0] - ux * 0.2, w[1] - uy * 0.2], ws[2] * 0.5, ws[2] * 0.48), { f: C.rib.f, s: C.rib.s, so: [-0.6 * light.sx, -0.6], l: C.rib.l, lw });
  }
  drawHand(g, handKind, [w[0] - ux * 0.3, w[1] - uy * 0.3], A.ah, C.skinM, lw, 1.0, 1, light.sx);
}

function drawLeg(g, Lg, B, C, lw, light, W, near = false, turn = 0.7) {
  const ws = W.coat === 'long' ? [8.6, 5.4, 4.8] : [8.4, 5.1, 4.4];
  const tr = tube([Lg.h, Lg.k, Lg.a], ws);
  cel(g, tr, { f: C.legs.f, s: C.legs.s, so: [-1.4 * light.sx, -1], rim: C.rim ? { c: C.rim, d: [-0.4 * light.rx, -0.3] } : null, l: C.legs.l, lw });
  stroke(g, [[Lg.k[0] - 1.2, Lg.k[1] - 0.4], [Lg.k[0] + 0.4, Lg.k[1] + 0.8]], C.legs.l, lw * 0.6);
  // the shoe, from the heel to the toe, on the ankle's angle
  const a = Lg.fa * RAD, ca = Math.cos(a), sa = Math.sin(a);
  const F = (x, y, sharp) => { const q = [Lg.a[0] + x * ca + y * sa, Lg.a[1] + B.ankle + (-x * sa + y * ca)]; if (sharp) q.push(1); return q; };
  const ft = B.foot * (near ? 1 - 0.22 * turn : 1);
  if (W.coat === 'long') {
    const boot = path([F(-2.3, -6.4), F(-2.6, -2.4), F(-2.6, 0.4, true), F(ft - 0.4, 0.4, true), F(ft + 0.4, -0.9), F(ft - 1.4, -2.4), F(2.4, -3.2), F(2.1, -6.4, true)]);
    cel(g, boot, { f: C.shoe.f, s: C.shoe.s, so: [-0.8 * light.sx, -0.9], h: C.shoe.h, ho: [0.5 * light.sx, 0.5], l: C.shoe.l, lw });
    stroke(g, [F(-2.5, -0.3), F(ft - 0.2, -0.3)], C.shoe.l, lw * 0.8);
  } else {
    const shoe = path([F(-2.1, -5.2), F(-2.6, -2.4), F(-2.6, 0.5, true), F(ft - 0.2, 0.5, true), F(ft + 0.6, -0.7), F(ft - 0.6, -2.3), F(3.0, -3.0), F(2.0, -5.4, true)]);
    cel(g, shoe, { f: C.shoe.f, s: C.shoe.s, so: [-0.8 * light.sx, -0.9], l: C.shoe.l, lw });
    // the sole and the stripe
    cel(g, path([F(-2.6, -0.6, true), F(ft + 0.3, -0.6, true), F(ft - 0.2, 0.5, true), F(-2.6, 0.5, true)]), { f: C.sole.f, l: C.shoe.l, lw: lw * 0.8 });
    stroke(g, [F(-1.4, -2.0), F(1.6, -3.2), F(ft - 1.6, -1.6)], C.stripe, lw * 1.6);
  }
}

/**
 * Draws a character. Options: x, y (feet, px), k (px per unit), flip (1 faces right, -1 left),
 * light (LIGHTS entry or name), time (clip time, for hair and cloth cycles), bust (skip the legs).
 */
export function drawFigure(g, P, who, { x = 0, y = 0, k = 6, flip = 1, light = 'dusk', time = 0, bust = false } = {}) {
  const W = castOf(who), B = buildOf(W);
  const Lm = typeof light === 'string' ? LIGHTS[light] || LIGHTS.dusk : light;
  const sx = Math.sign(Lm.dir[0] * flip) || -1;
  const ll = { sx: -sx, rx: -sx * (Lm.rimSide || 1) };
  const C = colours(W, Lm);
  const J = skeleton(P, B);
  const lw = clamp(0.36 * k, 1.3, 3.6) / k;
  const wind = P.wind || 0;
  const ph = Math.floor(time * 12 + 1e-6) % 4;
  g.save();
  g.translate(x, y); g.scale(k * flip, k);
  const sq = P.sq || 1; g.scale(1 / Math.sqrt(sq), sq);
  const fr = frameOf(J), { at, N, Fr, cx } = fr;
  const L = B.torso;
  // behind the figure: the scarf's second end, lifted by the wind
  const scarfTail = (root, back) => {
    const sway = Math.sin(ph * Math.PI / 2);
    const a = back ? Math.PI * (0.94 + 0.04 * sway) : lerp(Math.PI * 0.53, Math.PI * 0.95, wind) + 0.05 * sway * (0.3 + wind);
    const len = back ? 6 + 12 * wind : 15 + 3 * wind;
    const sp = flutter(root[0], root[1], a, len, 9, 0.35 + 1.4 * wind, 1.1, ph * Math.PI / 2, back ? -1.5 * (1 - wind) : -2.2 * wind);
    const P = ribbon(sp, u => 3.4 - 0.7 * u);
    const end = P.length / 2;
    // a cut end with a short fringe
    P.splice(end, 0, [sp[8][0] + (sp[8][0] - sp[7][0]) * 0.25, sp[8][1] + (sp[8][1] - sp[7][1]) * 0.25 + 0.6, 1]);
    cel(g, path(P, true, 0.6), { f: C.scarf.f, s: C.scarf.s, so: [-0.9 * ll.sx, -0.7], rim: C.rim ? { c: C.rim, d: [-0.35 * ll.rx, -0.3] } : null, l: C.scarf.l, lw });
  };
  if (W.scarf && wind > 0.15) scarfTail([J.neck[0] - 2.4, J.neck[1] + 0.6], true);
  // the far arm, behind the body
  drawArm(g, J.arms[1], B, C, lw, P.fHand, ll, W, 0.94);
  // an open coat: its back hangs behind the legs, its near front panel in front of the near leg
  const coated = W.coat === 'long' || W.coat === 'lab';
  let skirt = null;
  if (coated) {
    const kn = J.legs.map(l => l.k), deep = W.coat === 'long' ? 6 : -1;
    const lo = Math.min(kn[0][0], kn[1][0]) - 4.4, hi = Math.max(kn[0][0], kn[1][0]) + 3.2;
    const bottom = Math.max(kn[0][1], kn[1][1]) + deep;
    const fl = wind * (1.6 + 0.9 * Math.sin(ph * Math.PI / 2));
    skirt = { lo: lo - fl * 2.6, hi: hi + fl * 0.3, bottom, fl, kn };
    const back = path([N(B.hip + 0.6, L - 5), Fr(B.hip + 0.3, L - 5), [skirt.hi + 0.4, bottom - 1.4, 1], [lerp(skirt.lo, skirt.hi, 0.5), bottom - 0.4], [skirt.lo, bottom + fl * 0.5, 1]]);
    cel(g, back, { f: mix(C.coat.s, C.coat.l, 0.25), l: C.coat.l, lw });
  }
  if (!bust) {
    drawLeg(g, J.legs[1], B, C, lw, ll, W);
    // the seat of the trousers, between the hips
    const seat = path([N(B.hip - 0.6, L - 5), Fr(B.hip - 0.6, L - 5), [J.hips[1][0] + 3.0, J.hips[1][1] + 2.2], at(cx + 0.6, L + 5.6, true), [J.hips[0][0] - 3.4, J.hips[0][1] + 2.4]]);
    cel(g, seat, { f: C.legs.f, s: C.legs.s, so: [-1.2 * ll.sx, -1], l: C.legs.l, lw });
    drawLeg(g, J.legs[0], B, C, lw, ll, W, true, J.turn);
  }
  if (coated) {
    const { lo, bottom, fl, kn } = skirt;
    const front = [kn[0][0] + 1.4 - fl * 0.6, bottom - 0.6];
    const panel = path([N(B.hip + 0.9, L - 6), at(cx + 1.4, L - 4.5), [front[0], front[1], 1], [lerp(lo, front[0], 0.5), bottom + 0.5 + fl * 0.3], [lo, bottom + fl * 0.5, 1]]);
    cel(g, panel, { f: C.coat.f, s: C.coat.s, so: [-1.8 * ll.sx, -1.0], h: C.coat.h, ho: [0.8 * ll.sx, 0.5], rim: C.rim ? { c: C.rim, d: [-0.5 * ll.rx, -0.4] } : null, l: C.coat.l, lw });
    stroke(g, [at(cx - 2.6, L - 1), [lerp(lo, front[0], 0.42), bottom - 0.2]], C.coat.l, lw * 0.7);
  }
  // the body of the jacket or coat
  const torso = torsoShape(J, B, W);
  // folds: hard wedges of shadow where the cloth gathers (under the arm, above the hem or belt)
  const fold = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return poly([[a[0] - dy / d * w, a[1] + dx / d * w], b, [a[0] + dy / d * w, a[1] - dx / d * w]]); };
  const folds = [fold(N(B.sw - 0.4, 5.5), N(B.sw - 3.4, 12.5), 1.1)];
  if (W.coat === 'bomber') folds.push(fold(N(B.hip + 0.6, L - 1.6), N(B.hip - 1.2, L - 6.5), 1.0), fold(at(cx + 3.6, L - 1.6), at(cx + 4.6, L - 6.2), 0.8), fold(Fr(B.hip, L - 1.6), Fr(B.hip - 1.6, L - 5.4), 0.8));
  else if (W.coat === 'long') folds.push(fold(N(B.sw - 2.2, 20), N(B.sw - 3.0, 25.5), 1.0), fold(at(cx + 2.4, 20), at(cx + 3.4, 25), 0.8));
  else folds.push(fold(N(B.sw - 1.0, 20), N(B.sw - 2.6, 26), 0.9));
  cel(g, torso, { f: C.coat.f, s: C.coat.s, so: [-3.4 * ll.sx, -1.2], sh: folds, h: C.coat.h, ho: [1.0 * ll.sx, 0.7], rim: C.rim ? { c: C.rim, d: [-0.5 * ll.rx, -0.35] } : null, l: C.coat.l, lw });
  if (W.coat === 'bomber') {
    // the tee in the open front (striped, so it never reads as skin), the zip edge, the rib hem, a pocket seam
    const stripes = C.tee ? tg => { tg.fillStyle = C.tee.f; for (let d = 2.2; d < L - 2; d += 3.3) tg.fill(poly([at(cx - 4, d), at(cx + 4, d), at(cx + 4, d + 1.35), at(cx - 4, d + 1.35)])); } : null;
    cel(g, path([at(cx - 2.4, -0.4), at(cx + 2.4, -0.4), at(cx + 2.9, 9), at(cx + 2.1, L - 2.2, true), at(cx - 1.7, L - 2.2, true), at(cx - 2.5, 9)]), { f: C.top.f, s: C.top.s, so: [-0.9 * ll.sx, -0.6], inside: stripes, l: C.top.l, lw });
    cel(g, path([N(B.hip + 0.1, L - 1.8, true), Fr(B.hip + 0.1, L - 1.8, true), Fr(B.hip - 0.1, L + 1.2, true), N(B.hip - 0.1, L + 1.2, true)]), { f: C.rib.f, s: C.rib.s, so: [-0.8 * ll.sx, -0.6], l: C.rib.l, lw });
    stroke(g, [at(cx + 2.9, 1.5), at(cx + 3.3, L - 2)], C.coat.l, lw * 0.9);
    stroke(g, [at(cx - 2.6, 1.5), at(cx - 2.3, L - 2)], C.coat.l, lw * 0.9);
    stroke(g, [N(B.sw - 1.6, 12.5), N(B.sw - 2.0, 19)], C.coat.l, lw * 0.75);
    stroke(g, [N(B.sw + 0.4, 3.2), N(B.sw - 0.2, 7.8)], C.coat.l, lw * 0.6);
  } else if (W.coat === 'long') {
    cel(g, path([at(cx - 2.3, -0.6), at(cx + 2.1, -0.6), at(cx + 2.4, 9), at(cx + 1.4, 17, true), at(cx - 1.6, 17, true), at(cx - 2.4, 9)]), { f: C.top.f, s: C.top.s, so: [-0.7 * ll.sx, -0.6], l: C.top.l, lw });
    cel(g, path([at(cx - 2.6, -0.4), at(cx - 6.2, 3.4), at(cx - 4.6, 7.6), at(cx - 1.4, 17, true)]), { f: C.coat.f, s: C.coat.s, so: [-0.7 * ll.sx, -0.6], h: C.coat.h, ho: [0.5 * ll.sx, 0.4], l: C.coat.l, lw });
    cel(g, path([at(cx + 2.3, -0.4), at(cx + 4.6, 3.6), at(cx + 3.8, 7.6), at(cx + 1.4, 17, true)]), { f: C.coat.f, s: C.coat.s, so: [-0.7 * ll.sx, -0.6], l: C.coat.l, lw });
    // the belt
    cel(g, path([N(B.sw - 2.0, 17.6, true), Fr(B.sw - 2.0, 17.6, true), Fr(B.sw - 2.1, 19.8, true), N(B.sw - 2.1, 19.8, true)]), { f: C.rib.f, s: C.rib.s, so: [-0.6 * ll.sx, -0.5], l: C.rib.l, lw });
    cel(g, path([at(cx - 1.2, 17.3, true), at(cx + 1.4, 17.3, true), at(cx + 1.4, 20.1, true), at(cx - 1.2, 20.1, true)]), { f: '#d8c58a', l: C.rib.l, lw: lw * 0.8 });
  } else {
    cel(g, path([at(cx - 2.4, -0.4), at(cx + 2.3, -0.4), at(cx + 2.6, 13, true), at(cx - 2.7, 13, true)]), { f: C.top.f, s: C.top.s, so: [-0.7 * ll.sx, -0.6], l: C.top.l, lw });
    stroke(g, [at(cx + 2.6, 12), at(cx + 2.4, L + 2.6)], C.coat.l, lw * 0.9);
    cel(g, path([N(B.sw - 1.4, 11, true), N(B.sw - 4.4, 11, true), N(B.sw - 4.4, 14.4, true), N(B.sw - 1.4, 14.4, true)]), { f: C.coat.f, l: C.coat.l, lw: lw * 0.8 });
    stroke(g, [N(B.sw - 3.6, 10), N(B.sw - 3.4, 12.2)], '#e2425c', lw * 1.2);
  }
  // the neck with the jaw's hard shadow
  const hb = J.head, nb = J.neck;
  const neck = path([[hb[0] - 1.7, hb[1] - 2.4], [hb[0] + 1.6, hb[1] - 2.6], [nb[0] + 2.1 + cx * 0.3, nb[1] + 0.8, true], [nb[0] - 2.3, nb[1] + 0.8, true]]);
  cel(g, neck, { f: C.skin, s: C.skinShade, sh: [path([[hb[0] - 2.2, hb[1] - 4], [hb[0] + 2.8, hb[1] - 4.2], [hb[0] + 2.4, hb[1] + 0.4], [hb[0] - 0.4, hb[1] + 1.6], [hb[0] - 2.2, hb[1] + 0.6]])], l: C.skinLine, lw: lw * 0.85 });
  // the collar over the neck's foot
  if (W.coat === 'bomber') {
    cel(g, path([at(-3.4, -0.9), at(-1.6, 1.6), at(1.8, 1.5), at(3.4, -1.0), at(4.6, 1.2, true), at(cx + 2.8, 3.4), at(0.4, 2.8), at(-2.6, 3.4), at(-5.2, 1.2, true)]), { f: C.rib.f, s: C.rib.s, so: [-0.6 * ll.sx, -0.5], l: C.rib.l, lw });
    if (W.phones) {
      // headphones resting round the neck
      stroke(g, [at(-3.8, 0.4), at(-1.4, 2.6), at(2.2, 2.6), at(4.0, 0.2)], C.phonesBand.l, lw * 3.2);
      stroke(g, [at(-3.8, 0.4), at(-1.4, 2.6), at(2.2, 2.6), at(4.0, 0.2)], C.phonesBand.f, lw * 1.6);
      cel(g, oval(...at(-4.2, 1.2), 1.4, 1.8, -0.3), { f: C.phones.f, s: C.phones.s, so: [-0.4 * ll.sx, -0.4], l: C.phones.l, lw });
      cel(g, oval(...at(4.6, 1.0), 1.1, 1.7, 0.3), { f: C.phones.f, s: C.phones.s, so: [-0.4 * ll.sx, -0.4], l: C.phones.l, lw });
    }
  } else if (W.coat === 'long') {
    if (W.scarf) {
      const wrap = path([at(-4.2, -0.6), at(-2.6, -2.4), at(0.6, -2.6), at(3.6, -1.6), at(4.4, 0.6), at(3.2, 2.6), at(0.2, 3.4), at(-3.0, 3.0), at(-4.6, 1.4)]);
      cel(g, wrap, { f: C.scarf.f, s: C.scarf.s, so: [-1.0 * ll.sx, -0.9], h: C.scarf.h, ho: [0.6 * ll.sx, 0.6], rim: C.rim ? { c: C.rim, d: [-0.3 * ll.rx, -0.25] } : null, l: C.scarf.l, lw });
      stroke(g, [at(-3.4, 0.4), at(-0.6, 1.4), at(2.8, 0.6)], C.scarf.l, lw * 0.7);
      scarfTail(at(-2.0, 2.0), false);
    } else {
      cel(g, path([at(-3.2, -1.6), at(-2, 1.2), at(1.8, 1.2), at(3.0, -1.6), at(3.0, 1.6, true), at(0, 2.4), at(-3.2, 1.8, true)]), { f: C.top.f, s: C.top.s, so: [-0.5 * ll.sx, -0.5], l: C.top.l, lw });
    }
  } else {
    cel(g, path([at(-3.0, -0.8), at(-4.6, 2.6), at(-2.2, 6, true), at(0, 1.6)]), { f: C.coat.f, s: C.coat.s, so: [-0.5 * ll.sx, -0.5], l: C.coat.l, lw });
    cel(g, path([at(2.6, -0.8), at(4.0, 2.6), at(2.0, 6, true), at(0.2, 1.6)]), { f: C.coat.f, s: C.coat.s, so: [-0.5 * ll.sx, -0.5], l: C.coat.l, lw });
  }
  // the head
  g.save();
  g.translate(J.head[0], J.head[1]); g.rotate((J.headAngle + P.nod * 5) * RAD);
  g.scale(B.head, B.head); g.translate(0.02, 0.13);
  drawHead(g, P, W, C, lw / B.head, time, ll);
  g.restore();
  // the near arm in front
  drawArm(g, J.arms[0], B, C, lw, P.nHand, ll, W, 1);
  g.restore();
  return { x: x - 16 * k, y: y - 108 * k, w: 32 * k, h: 110 * k };
}

/** The colour model of a character under a light. */
export function colours(W, L) {
  const m = c => model(c, L);
  const [skin, skinShade] = L.skin;
  const skinM = { f: skin, s: skinShade, l: mix(skinShade, '#3a1420', 0.5) };
  const hairM = model(W.hair, L);
  return {
    skin, skinShade, skinLine: mix(skinShade, '#3a1420', 0.55), skinM,
    hair: hairM.f, hairDeep: mix(hairM.s, '#120a24', 0.25), hairLine: mix(hairM.s, '#0c0418', 0.6), hairShine: mix(mul(W.shine, L.key), hairM.f, 0.25),
    iris: mul(W.iris, L.key), irisDark: mix(mul(W.iris, L.key), '#140a20', 0.45), irisDeep: mix(W.iris, '#0a0614', 0.7), irisLight: mix(mul(W.iris, L.key), '#ffffff', 0.45),
    pupil: mix(W.iris, '#0a0510', 0.8), white: mix('#ffffff', L.key, 0.3), whiteShade: mix(mix('#ffffff', L.key, 0.3), skinShade, 0.45),
    lash: W.lash, lid: mix(skinShade, '#3a1420', 0.5), brow: W.brow, lip: mix(W.lips, '#5a1428', 0.45), mouth: '#5a1828', tongue: '#d4606c', blush: '#ff6a8a', frame: '#2a2440',
    coat: m(W.jacket), rib: m(W.rib), top: m(W.top), tee: W.tee ? m(W.tee) : null, legs: m(W.legs), shoe: m(W.shoe), sole: m(W.sole || '#e8e2d8'), stripe: mul(W.stripe, L.key),
    scarf: W.scarf ? m(W.scarf) : null, phones: m(W.phones || '#e2425c'), phonesBand: m('#2a2a3a'), tie: m(W.tie || '#ffd23f'),
    rim: L.rim,
  };
}
