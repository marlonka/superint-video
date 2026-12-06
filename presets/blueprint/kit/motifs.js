/**
 * blueprint motifs: the things this drawing draws, in sheet millimetres, each drawn on in
 * drafting order by a progress `u` (0→1): centre lines first, then outlines, details,
 * hatching. Machines and parts (gears, shafts, bearings, bolts, springs, pulleys), structures
 * (trusses, buildings, a harbour crane, a ship), the furniture of a sheet (border with zones,
 * title block, parts list, scale bar, north arrow) and the people of a drawing: scale figures.
 *
 * Every builder is a pure function of its arguments.
 */
import { clamp, lerp, stagger } from './cyanotype.js';
import { TAU, arcPts, rectPts, xform, stroke, strokes, solid, paperFill, hatch, centreMark, dot, ink, dim, arrowHead, polyLength, trace, breakLine } from './drafting.js';

// ---------------------------------------------------------------- gears

/**
 * The outline of a spur gear in front view: `teeth` teeth of module `m` mm around (cx, cy),
 * turned by `rot` radians (a tooth points along `rot`). Flanks bend like involutes.
 */
export function gearOutline(cx, cy, teeth, m, rot = 0) {
  const r = (m * teeth) / 2, ra = r + m, rf = r - 1.25 * m, rb = r * 0.94;
  const pitch = TAU / teeth, pts = [];
  // half-angles of the tooth at root, base, pitch and tip
  const hRoot = pitch * 0.3, hBase = pitch * 0.27, hPitch = pitch * 0.25, hTip = pitch * 0.15;
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * pitch;
    const prof = [[rf, -hRoot], [Math.max(rf, rb), -hBase], [r, -hPitch], [(r + ra) / 2, -(hPitch + hTip) / 2 * 0.98], [ra, -hTip],
      [ra, hTip], [(r + ra) / 2, (hPitch + hTip) / 2 * 0.98], [r, hPitch], [Math.max(rf, rb), hBase], [rf, hRoot]];
    for (const [rr, da] of prof) pts.push([cx + Math.cos(a + da) * rr, cy + Math.sin(a + da) * rr]);
    // the root between this tooth and the next
    for (let k = 1; k <= 3; k++) { const aa = a + hRoot + ((pitch - 2 * hRoot) * k) / 4; pts.push([cx + Math.cos(aa) * rf, cy + Math.sin(aa) * rf]); }
  }
  return pts;
}

/**
 * A spur gear in front view, drawn on in drafting order by `u`: centre lines, the pitch circle as
 * a chain line, the toothed outline, the hub, the bore with its keyway, and (for big gears)
 * lightening holes in the web. Returns the gear's measures {r, ra, rf, hub, bore}.
 */
export function gear(S, cx, cy, { teeth = 24, m = 3, rot = 0, u = 1, bore = 0, holes = -1, spokes = 0, centre = true } = {}) {
  const r = (m * teeth) / 2, ra = r + m, rf = r - 1.25 * m;
  const boreR = bore || Math.max(3, r * 0.16), hub = boreR * 2.1;
  const P = k => stagger(u, k, 5, 0.42);
  if (centre) centreMark(S, cx, cy, ra, { u: P(0) });
  stroke(S, arcPts(cx, cy, r, rot, rot + TAU), { pen: 'hair', dash: 'centre', u: P(1), nib: false });
  if (P(2) > 0) solid(S, gearOutline(cx, cy, teeth, m, rot), { pen: 'outline', u: P(2) });
  if (P(1) > 0) stroke(S, arcPts(cx, cy, r, rot, rot + TAU), { pen: 'hair', dash: 'centre', u: 1, nib: false });
  const w = P(3);
  if (w > 0) {
    const rimIn = rf - 1.6 * m;
    const nHoles = holes >= 0 ? holes : (r > 26 ? 6 : r > 16 ? 4 : 0);
    if (spokes > 0 && rimIn > hub + 6) {
      stroke(S, arcPts(cx, cy, rimIn, rot, rot + TAU), { pen: 'detail', u: w });
      for (let i = 0; i < spokes; i++) {
        const a = rot + (i * TAU) / spokes, c = Math.cos(a), s = Math.sin(a), wd = Math.max(1.6, r * 0.08);
        const l = [hub * 1.02, rimIn * 0.995];
        stroke(S, [[cx + c * l[0] - s * wd, cy + s * l[0] + c * wd], [cx + c * l[1] - s * wd, cy + s * l[1] + c * wd]], { pen: 'detail', u: w, nib: false });
        stroke(S, [[cx + c * l[0] + s * wd, cy + s * l[0] - c * wd], [cx + c * l[1] + s * wd, cy + s * l[1] - c * wd]], { pen: 'detail', u: w, nib: false });
      }
    } else if (nHoles > 0 && rimIn > hub + 5) {
      const hr = (rimIn - hub) * 0.36, hc = (rimIn + hub) / 2;
      stroke(S, arcPts(cx, cy, hc, rot, rot + TAU), { pen: 'hair', dash: 'centre', u: w, nib: false });
      for (let i = 0; i < nHoles; i++) {
        const a = rot + (i + 0.5) * (TAU / nHoles);
        stroke(S, arcPts(cx + Math.cos(a) * hc, cy + Math.sin(a) * hc, hr, a, a + TAU), { pen: 'detail', u: w, nib: false });
      }
    }
    stroke(S, arcPts(cx, cy, hub, rot, rot + TAU), { pen: 'detail', u: w });
  }
  const b = P(4);
  if (b > 0) {
    // the bore with its keyway (a slot at the top of the bore, turning with the gear)
    const kw = boreR * 0.5, kd = boreR * 0.32, a0 = Math.asin(Math.min(0.95, kw / 2 / boreR));
    const bp = arcPts(0, 0, boreR, -Math.PI / 2 + a0, -Math.PI / 2 + TAU - a0, 40);
    const key = [[-kw / 2, -Math.sqrt(boreR * boreR - (kw / 2) ** 2)], [-kw / 2, -boreR - kd], [kw / 2, -boreR - kd], [kw / 2, -Math.sqrt(boreR * boreR - (kw / 2) ** 2)]];
    const outline = xform([...bp.reverse(), ...key], { x: cx, y: cy, rot: rot + Math.PI / 2 });
    stroke(S, outline, { pen: 'outline', u: b, closed: true });
  }
  return { r, ra, rf, hub, bore: boreR };
}

/** The angle of gear 2 meshing with gear 1 (teeth t1, t2) placed at `phi` from gear 1's centre. */
export function meshAngle(rot1, t1, t2, phi = 0) {
  return phi + Math.PI + Math.PI / t2 - (rot1 - phi) * (t1 / t2);
}

/**
 * A spur gear cut along its axis (section A–A), the axis horizontal through (x, y): rim, web and
 * hub hatched, the teeth left unhatched with the pitch line as a chain line, the shaft drawn in
 * view through the bore with its key, and the axis as a centre line. Sizes come from `gear()`'s
 * measures; `b` is the face width, `s` a drawing scale. Drawn on by `u`.
 */
export function gearSection(S, x, y, { r, ra, rf, hub, bore, b = 14, web = 5, hubW = 0, shaft = 0, s = 1, u = 1, hatchAngle = 45 } = {}) {
  const R = v => v * s, hw = R(hubW || b * 1.6) / 2, bw = R(b) / 2, ww = R(web) / 2;
  const m = (ra - rf) / 2.25, rim = R(rf - 1.6 * m), sl = R(shaft || b * 4.2) / 2;
  const P = k => stagger(u, k, 5, 0.42);
  // the axis
  stroke(S, [[x - sl - 4, y], [x + sl + 4, y]], { pen: 'hair', dash: 'centre', u: P(0), nib: false });
  for (const sg of [-1, 1]) {
    // one half of the body: hub, web, rim as one outline, hatched
    const Y = v => y + sg * v;
    const body = [[x - hw, Y(R(bore))], [x - hw, Y(R(hub))], [x - ww, Y(R(hub))], [x - ww, Y(rim)], [x - bw, Y(rim)], [x - bw, Y(R(rf))],
      [x + bw, Y(R(rf))], [x + bw, Y(rim)], [x + ww, Y(rim)], [x + ww, Y(R(hub))], [x + hw, Y(R(hub))], [x + hw, Y(R(bore))]];
    if (P(1) > 0) solid(S, body, { pen: 'outline', u: P(1) });
    hatch(S, body, { angle: hatchAngle, gap: 1.6, u: P(3) });
    // the teeth beyond the root: tip line and flanks in view, pitch line as a chain line
    const teeth = [[x - bw, Y(R(rf))], [x - bw, Y(R(ra))], [x + bw, Y(R(ra))], [x + bw, Y(R(rf))]];
    stroke(S, teeth, { pen: 'outline', u: P(2) });
    stroke(S, [[x - bw - 2.4, Y(R(r))], [x + bw + 2.4, Y(R(r))]], { pen: 'hair', dash: 'centre', u: P(2), nib: false });
  }
  // the shaft through the bore, in view (shafts are never cut lengthwise), with its key
  const sh = [[x - sl, y - R(bore)], [x + sl, y - R(bore)], [x + sl, y + R(bore)], [x - sl, y + R(bore)]];
  if (P(4) > 0) {
    stroke(S, [[x - sl, y - R(bore)], [x - hw, y - R(bore)]], { pen: 'outline', u: P(4), nib: false });
    stroke(S, [[x + hw, y - R(bore)], [x + sl, y - R(bore)]], { pen: 'outline', u: P(4), nib: false });
    stroke(S, [[x - sl, y + R(bore)], [x - hw, y + R(bore)]], { pen: 'outline', u: P(4), nib: false });
    stroke(S, [[x + hw, y + R(bore)], [x + sl, y + R(bore)]], { pen: 'outline', u: P(4), nib: false });
    stroke(S, [sh[0], sh[3]], { pen: 'outline', u: P(4), nib: false });
    stroke(S, [sh[1], sh[2]], { pen: 'outline', u: P(4), nib: false });
    const kh = R(bore) * 0.34;
    stroke(S, rectPts(x - hw * 0.8, y - R(bore) - kh, hw * 1.6, kh), { pen: 'detail', closed: true, u: P(4), nib: false });
  }
  return { left: x - sl, right: x + sl, top: y - R(ra), bottom: y + R(ra) };
}

// ---------------------------------------------------------------- the sheet's furniture

/**
 * The drawing border: a thin trimming line, a thick frame inside it, and the zone ticks with
 * their numbers and letters, drawn on by `u`. (x, y, w, h) is the frame.
 */
export function border(S, x, y, w, h, { u = 1, zonesX = 8, zonesY = 6, margin = 7 } = {}) {
  const P = k => stagger(u, k, 3, 0.5);
  stroke(S, rectPts(x - margin, y - margin, w + 2 * margin, h + 2 * margin), { pen: 'hair', closed: true, u: P(0), nib: false });
  stroke(S, rectPts(x, y, w, h), { pen: 'outline', closed: true, u: P(1) });
  const z = P(2);
  if (z <= 0) return;
  for (let i = 1; i < zonesX; i++) {
    const zx = x + (w * i) / zonesX;
    stroke(S, [[zx, y - margin], [zx, y]], { pen: 'hair', u: z, nib: false });
    stroke(S, [[zx, y + h], [zx, y + h + margin]], { pen: 'hair', u: z, nib: false });
  }
  for (let i = 1; i < zonesY; i++) {
    const zy = y + (h * i) / zonesY;
    stroke(S, [[x - margin, zy], [x, zy]], { pen: 'hair', u: z, nib: false });
    stroke(S, [[x + w, zy], [x + w + margin, zy]], { pen: 'hair', u: z, nib: false });
  }
  if (z >= 1) {
    for (let i = 0; i < zonesX; i++) {
      const zx = x + (w * (i + 0.5)) / zonesX;
      S.text(String(i + 1), zx, y - margin / 2 + 1.3, { size: 3.2, align: 'center', alpha: 0.8 });
      S.text(String(i + 1), zx, y + h + margin / 2 + 1.3, { size: 3.2, align: 'center', alpha: 0.8 });
    }
    for (let i = 0; i < zonesY; i++) {
      const zy = y + (h * (i + 0.5)) / zonesY + 1.3;
      S.text('ABCDEFGHJK'[i], x - margin / 2, zy, { size: 3.2, align: 'center', alpha: 0.8 });
      S.text('ABCDEFGHJK'[i], x + w + margin / 2, zy, { size: 3.2, align: 'center', alpha: 0.8 });
    }
  }
}

/**
 * A title block with its rule lines and field names, drawn on by `u`, its bottom right corner at
 * (x1, y1). `rows` are lists of [field name, width share]; row heights in `heights` (mm).
 * Returns the cells as {name, x, y, w, h} for the values (lettered as HTML or with S.text).
 */
export function titleBlock(S, x1, y1, { w = 180, heights = [9, 9, 16, 9], rows = null, u = 1 } = {}) {
  const R = rows ?? [[['', 1], ['', 1], ['', 0.7], ['', 0.6]], [['', 1], ['', 1], ['', 1.3]], [['', 1]], [['', 1.6], ['', 0.4]]];
  const h = heights.reduce((a, b) => a + b, 0), x0 = x1 - w, y0 = y1 - h;
  const P = k => stagger(u, k, 3, 0.55);
  paperFill(S, rectPts(x0, y0, w, h));
  stroke(S, rectPts(x0, y0, w, h), { pen: 'outline', closed: true, u: P(0) });
  const cells = [];
  let y = y0;
  R.forEach((row, ri) => {
    const rh = heights[ri];
    if (ri > 0) stroke(S, [[x0, y], [x1, y]], { pen: 'thin', u: P(1), nib: false });
    const total = row.reduce((a, c) => a + c[1], 0);
    let x = x0;
    row.forEach(([name, share], ci) => {
      const cw = (w * share) / total;
      if (ci > 0) stroke(S, [[x, y], [x, y + rh]], { pen: 'thin', u: P(1), nib: false });
      if (P(2) > 0) S.text(name, x + 1.4, y + 2.9, { size: 2.1, alpha: 0.72, u: P(2), spacing: 0.08 });
      cells.push({ name, x, y, w: cw, h: rh });
      x += cw;
    });
    y += rh;
  });
  return { x: x0, y: y0, w, h, cells };
}

/** A scale bar: `n` alternating blocks of `step` mm with figures, from (x, y). */
export function scaleBar(S, x, y, { n = 5, step = 10, label = 'm', u = 1 } = {}) {
  const P = k => stagger(u, k, 2, 0.6);
  stroke(S, rectPts(x, y, n * step, 2), { pen: 'thin', closed: true, u: P(0), nib: false });
  if (P(1) > 0) {
    for (let i = 0; i < n; i += 2) ink(S, rectPts(x + i * step, y, step, 2), P(1));
    for (let i = 0; i <= n; i++) S.text(String(i * (label === 'm' ? 5 : 1)), x + i * step, y + 6, { size: 2.4, align: 'center', alpha: 0.85 * P(1) });
    S.text(label, x + n * step + 4, y + 2.2, { size: 2.4, alpha: 0.85 * P(1), caps: false });
  }
}

/** A north arrow at (x, y). */
export function northArrow(S, x, y, { r = 6, u = 1 } = {}) {
  stroke(S, arcPts(x, y, r), { pen: 'thin', u, nib: false });
  if (u < 1) return;
  ink(S, [[x, y - r * 1.25], [x + r * 0.32, y + r * 0.5], [x, y + r * 0.22]]);
  stroke(S, [[x, y - r * 1.25], [x - r * 0.32, y + r * 0.5], [x, y + r * 0.22]], { pen: 'thin', closed: true, nib: false });
  S.text('N', x, y - r * 1.45, { size: 3, align: 'center', weight: 600 });
}


// ---------------------------------------------------------------- drawing tricks

/**
 * Draws `fn` clipped to a rectangle that grows with `u` from one side (`from`: 'left', 'bottom',
 * 'top', 'right'), the pen's head running along the growing edge: the way a figure too
 * intricate to trace stroke by stroke is drawn on.
 */
export function reveal(S, x, y, w, h, u, fn, { from = 'left', nib = true } = {}) {
  if (u <= 0) return;
  if (u >= 1) { fn(); return; }
  const g = S.g;
  g.save();
  g.beginPath();
  let hx, hy;
  if (from === 'left') { g.rect(x - 2, y - 2, (w + 4) * u, h + 4); hx = x + w * u; hy = y + h * 0.5; }
  else if (from === 'right') { g.rect(x + w * (1 - u) - 2, y - 2, w * u + 4, h + 4); hx = x + w * (1 - u); hy = y + h * 0.5; }
  else if (from === 'top') { g.rect(x - 2, y - 2, w + 4, (h + 4) * u); hx = x + w * 0.5; hy = y + h * u; }
  else { g.rect(x - 2, y + h * (1 - u) - 2, w + 4, h * u + 4); hx = x + w * 0.5; hy = y + h * (1 - u); }
  g.clip();
  fn();
  g.restore();
  if (nib) S.nib(hx, hy, 0.6);
}

/**
 * A silhouette made of round-ended parts (capsules and discs), drawn as one outline: every part
 * first in line white a pen wider, then in paper, so only the outer contour of the union stays.
 * `parts` are {a: [x, y], b: [x, y], r} (a disc when b is missing).
 */
export function union(S, parts, { pen = 'thin', alpha = 1 } = {}) {
  const g = S.g, lw = S.lw(typeof pen === 'number' ? pen : ({ outline: 3.1, detail: 2.1, thin: 1.45, hair: 1.05 })[pen]);
  const draw = (extra, style) => {
    g.strokeStyle = style; g.fillStyle = style; g.lineCap = 'round';
    for (const q of parts) {
      if (q.b) { g.lineWidth = 2 * q.r + extra; g.beginPath(); g.moveTo(q.a[0], q.a[1]); g.lineTo(q.b[0], q.b[1]); g.stroke(); }
      else { g.beginPath(); g.arc(q.a[0], q.a[1], q.r + extra / 2, 0, TAU); g.fill(); }
    }
  };
  draw(2 * lw, `rgba(255, 0, 0, ${alpha})`);
  draw(0, '#000');
}

// ---------------------------------------------------------------- ground, water, sky

/** A ground line with earth hatching under it (short 45° strokes in a ragged band). */
export function ground(S, x0, x1, y, { u = 1, depth = 3.2, pen = 'outline', alpha = 1, key = 1 } = {}) {
  if (u <= 0) return;
  const xe = lerp(x0, x1, u);
  stroke(S, [[x0, y], [xe, y]], { pen, u: 1, alpha, nib: u < 1 });
  const g = S.g;
  g.strokeStyle = `rgba(255, 0, 0, ${0.8 * alpha})`;
  g.lineWidth = S.lw(1.05);
  g.beginPath();
  for (let x = x0 + 1; x < xe - 1; x += 1.6) {
    const d = depth * (0.55 + 0.45 * Math.abs(Math.sin(x * 0.37 + key)));
    g.moveTo(x, y + 0.6); g.lineTo(x - d * 0.7, y + d * 0.7 + 0.6);
  }
  g.stroke();
}

/** A water surface at y from x0 to x1: the level line, a ▽ mark and short lines under it, shifting with `t`. */
export function water(S, x0, x1, y, { u = 1, t = 0, mark = null, alpha = 1, rows = 3 } = {}) {
  if (u <= 0) return;
  const xe = lerp(x0, x1, u);
  // the surface: a gentle swell
  const pts = [];
  for (let x = x0; x <= xe; x += 2) pts.push([x, y + 0.35 * Math.sin(x * 0.11 - t * 1.6) + 0.2 * Math.sin(x * 0.31 + t * 2.3)]);
  stroke(S, pts, { pen: 'detail', alpha, nib: u < 1 });
  // short lines under the surface, drifting slowly
  for (let r = 1; r <= rows; r++) {
    const yy = y + r * 2.6, len = 9 - r * 1.6, gap = 14 + r * 5, shift = ((t * (4 + r)) % gap + gap) % gap;
    for (let x = x0 - gap + shift + r * 5; x < xe - len; x += gap) {
      if (x < x0) continue;
      stroke(S, [[x, yy], [x + len, yy]], { pen: 'hair', alpha: alpha * (0.85 - r * 0.15), nib: false });
    }
  }
  if (mark !== null && u >= 1) {
    const mx = mark;
    ink(S, [[mx - 2, y - 3.2], [mx + 2, y - 3.2], [mx, y - 0.4]], alpha);
    stroke(S, [[mx - 3.2, y - 3.2], [mx + 3.2, y - 3.2]], { pen: 'hair', nib: false, alpha });
  }
}

// ---------------------------------------------------------------- structures

/**
 * A Warren truss between x0 and x1, top chord at yT, bottom chord at yB, `bays` bays; drawn on
 * bay by bay to `u` (its far end grows to the right). Returns the x it has reached.
 */
export function truss(S, x0, x1, yT, yB, bays, { u = 1, pen = 'detail', alpha = 1, verticals = false } = {}) {
  if (u <= 0) return x0;
  const bw = (x1 - x0) / bays, reach = bays * u, full = Math.floor(reach), part = reach - full;
  const xe = x0 + bw * reach;
  stroke(S, [[x0, yB], [xe, yB]], { pen: 'outline', alpha, nib: u < 1 });
  const topEnd = x0 + bw * Math.min(bays - 0.5, Math.max(0.5, full - 0.5 + Math.min(1, part * 2)));
  if (topEnd > x0 + bw / 2) stroke(S, [[x0 + bw / 2, yT], [topEnd, yT]], { pen: 'outline', alpha, nib: false });
  for (let i = 0; i < Math.ceil(reach); i++) {
    const k = i < full ? 1 : part;
    const a = [x0 + i * bw, yB], m = [x0 + (i + 0.5) * bw, yT], b = [x0 + (i + 1) * bw, yB];
    stroke(S, [a, m, b], { pen, alpha, u: k, nib: k < 1 });
    if (verticals && k >= 1) stroke(S, [m, [m[0], yB]], { pen: 'thin', alpha, nib: false });
    if (k >= 1) for (const q of [a, m, b]) { const g = S.g; g.fillStyle = `rgba(255, 0, 0, ${alpha})`; g.beginPath(); g.arc(q[0], q[1], 0.7, 0, TAU); g.fill(); }
  }
  return xe;
}

/** A bearing symbol under (x, y): a triangle on hatched ground; `roller` adds two rollers. */
export function support(S, x, y, { u = 1, roller = false, size = 7 } = {}) {
  if (u <= 0) return;
  const h = size * 0.86, base = y + h + (roller ? size * 0.32 : 0);
  stroke(S, [[x, y], [x + size / 2, y + h], [x - size / 2, y + h]], { pen: 'detail', closed: true, u });
  if (roller && u >= 1) for (const dx of [-size * 0.25, size * 0.25]) stroke(S, arcPts(x + dx, y + h + size * 0.16, size * 0.15), { pen: 'thin', nib: false });
  if (u >= 1) ground(S, x - size * 0.9, x + size * 0.9, base, { pen: 'detail', depth: 2.4 });
}

/**
 * A building in elevation standing on y: `floors` rows of `cols` windows, a door, and a roof
 * ('flat' with a parapet, 'gable', 'saw' for a works hall); drawn on from the ground up by `u`.
 */
export function building(S, x, y, w, h, { floors = 4, cols = 4, roof = 'flat', u = 1, alpha = 1, door = true, pen = 'detail', windows = true } = {}) {
  if (u <= 0) return;
  reveal(S, x - 2, y - h - w * 0.5, w + 4, h + w * 0.5 + 1, u, () => {
    let top = [[x, y - h], [x + w, y - h]];
    if (roof === 'gable') top = [[x - 1.5, y - h], [x + w / 2, y - h - w * 0.32], [x + w + 1.5, y - h]];
    if (roof === 'saw') { top = []; const n = Math.max(2, Math.round(w / 14)); for (let i = 0; i < n; i++) { const a = x + (w * i) / n, b = x + (w * (i + 1)) / n; top.push([a, y - h], [a, y - h - 5], [b, y - h]); } }
    const outline = [[x, y], ...top, [x + w, y]];
    solid(S, outline, { pen, alpha, nib: false });
    if (roof === 'flat') stroke(S, [[x - 0.8, y - h - 1.4], [x + w + 0.8, y - h - 1.4], [x + w + 0.8, y - h], [x - 0.8, y - h], [x - 0.8, y - h - 1.4]], { pen: 'thin', alpha, nib: false });
    const fh = (h - 4) / floors, cw = w / cols;
    if (windows) for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      if (door && f === floors - 1 && c === Math.floor(cols / 2)) continue;
      const wx = x + c * cw + cw * 0.28, wy = y - h + 3 + f * fh + fh * 0.22;
      stroke(S, rectPts(wx, wy, cw * 0.44, fh * 0.5), { pen: 'thin', closed: true, alpha, nib: false });
      stroke(S, [[wx + cw * 0.22, wy], [wx + cw * 0.22, wy + fh * 0.5]], { pen: 'hair', alpha: alpha * 0.8, nib: false });
    }
    if (door) { const dx = x + Math.floor(cols / 2) * cw + cw * 0.22; stroke(S, [[dx, y], [dx, y - fh * 0.78], [dx + cw * 0.56, y - fh * 0.78], [dx + cw * 0.56, y]], { pen: 'thin', alpha, nib: false }); }
  }, { from: 'bottom' });
}

/** An architect's tree on y: a trunk and a bumpy round crown, `h` mm tall. */
export function tree(S, x, y, h, { u = 1, alpha = 1, seed = 1 } = {}) {
  if (u <= 0) return;
  reveal(S, x - h * 0.45, y - h, h * 0.9, h + 1, u, () => {
    const cr = h * 0.33, cy = y - h + cr + 0.5;
    stroke(S, [[x, y], [x, cy + cr * 0.3]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[x, cy + cr * 0.6], [x - cr * 0.35, cy + cr * 0.1]], { pen: 'hair', alpha, nib: false });
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + seed, rr = cr * (0.55 + 0.12 * Math.sin(seed * 3 + i * 1.7));
      parts.push({ a: [x + Math.cos(a) * cr * 0.5, cy + Math.sin(a) * cr * 0.45], r: rr });
    }
    parts.push({ a: [x, cy], r: cr * 0.7 });
    union(S, parts, { pen: 'thin', alpha });
    stroke(S, arcPts(x - cr * 0.15, cy + cr * 0.05, cr * 0.42, -2.4, -0.9), { pen: 'hair', alpha: alpha * 0.8, nib: false });
  }, { from: 'bottom', nib: false });
}

/**
 * A scale figure standing on y, `h` mm tall (1.75 m at the drawing's scale), walking when
 * `walk` is a phase in turns (0, 0.5 … as the feet pass), facing `dir` (1 right, -1 left).
 * `pose`: 'stand', 'walk', 'point' (an arm raised towards dir), 'carry'.
 */
export function person(S, x, y, h, { walk = null, dir = 1, pose = 'stand', alpha = 1, u = 1 } = {}) {
  if (u <= 0) return;
  const k = h / 1.75, X = v => x + v * k * dir, Y = v => y - v * k;
  const sw = walk === null ? 0 : Math.sin(walk * TAU), sw2 = walk === null ? 0 : Math.cos(walk * TAU);
  const hip = [X(0), Y(0.92 + 0.02 * Math.abs(sw2))], sh = [X(0.02), Y(1.42)], head = [X(0.04), Y(1.6)];
  const leg = s => {
    const a = s * 0.34 * sw, knee = [hip[0] + Math.sin(a) * 0.46 * k * dir, hip[1] + Math.cos(a) * 0.46 * k];
    const lift = walk === null ? 0 : Math.max(0, -s * sw2) * 0.12;
    const foot = [knee[0] + Math.sin(a - lift) * 0.44 * k * dir, Math.min(y - 0.04 * k, knee[1] + Math.cos(a - lift) * 0.44 * k)];
    return [{ a: hip, b: knee, r: 0.075 * k }, { a: knee, b: foot, r: 0.062 * k }, { a: foot, b: [foot[0] + 0.12 * k * dir, foot[1]], r: 0.04 * k }];
  };
  const arm = (s, raise = 0) => {
    const a = raise || -s * 0.3 * sw, elbow = [sh[0] + Math.sin(a) * 0.3 * k * dir, sh[1] + Math.cos(a) * 0.3 * k];
    const b = raise ? a - 0.2 : a + 0.15;
    return [{ a: sh, b: elbow, r: 0.055 * k }, { a: elbow, b: [elbow[0] + Math.sin(b) * 0.28 * k * dir, elbow[1] + Math.cos(b) * 0.28 * k], r: 0.045 * k }];
  };
  const parts = [...leg(1), ...leg(-1), { a: hip, b: sh, r: 0.15 * k }, { a: [X(0.01), Y(1.28)], b: [X(0.03), Y(1.38)], r: 0.18 * k },
    ...arm(1, pose === 'point' ? 2.3 : 0), ...arm(-1), { a: [X(0.03), Y(1.5)], b: [X(0.035), Y(1.53)], r: 0.04 * k }, { a: head, r: 0.11 * k }];
  if (pose === 'carry') parts.push({ a: [X(0.22), Y(1.05)], b: [X(0.22), Y(1.2)], r: 0.12 * k });
  reveal(S, x - 0.6 * k, y - 1.8 * k, 1.2 * k, 1.85 * k, u, () => union(S, parts, { pen: 'thin', alpha }), { from: 'bottom', nib: false });
}

/** A car in elevation on y, `len` mm long, facing `dir`; the wheels turn with `roll` (radians). */
export function car(S, x, y, len, { dir = 1, roll = 0, alpha = 1, u = 1 } = {}) {
  if (u <= 0) return;
  const k = len / 4.4, X = v => x + v * k * dir, Y = v => y - v * k, r = 0.33 * k;
  reveal(S, x - len * 0.55, y - 1.6 * k, len * 1.1, 1.65 * k, u, () => {
    const body = [[X(-2.2), Y(0.35)], [X(-2.25), Y(0.8)], [X(-1.9), Y(0.95)], [X(-1.25), Y(1.0)], [X(-0.8), Y(1.42)], [X(0.55), Y(1.42)], [X(1.15), Y(0.98)], [X(2.0), Y(0.88)], [X(2.2), Y(0.62)], [X(2.15), Y(0.35)]];
    solid(S, body, { pen: 'detail', alpha, nib: false });
    stroke(S, [[X(-0.68), Y(0.98)], [X(-0.6), Y(1.32)], [X(-0.12), Y(1.32)], [X(-0.12), Y(0.98)]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[X(0.02), Y(0.98)], [X(0.02), Y(1.32)], [X(0.48), Y(1.32)], [X(0.95), Y(0.98)]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[X(-1.2), Y(0.62)], [X(1.6), Y(0.62)]], { pen: 'hair', alpha, nib: false });
    for (const wx of [-1.35, 1.35]) {
      const c = [X(wx), Y(0.33)];
      paperFill(S, arcPts(c[0], c[1], r * 1.08, 0, TAU, 24));
      stroke(S, arcPts(c[0], c[1], r, 0, TAU, 28), { pen: 'detail', alpha, nib: false });
      stroke(S, arcPts(c[0], c[1], r * 0.45, 0, TAU, 20), { pen: 'hair', alpha, nib: false });
      for (let i = 0; i < 3; i++) { const a = roll * dir + (i * TAU) / 3; stroke(S, [[c[0] + Math.cos(a) * r * 0.45, c[1] + Math.sin(a) * r * 0.45], [c[0] + Math.cos(a) * r * 0.9, c[1] + Math.sin(a) * r * 0.9]], { pen: 'hair', alpha, nib: false }); }
    }
  }, { from: dir > 0 ? 'left' : 'right', nib: false });
}

/**
 * A small cloud in outline (smoke, steam): three overlapping circles, only their outer contour
 * drawn, turned by `turn`.
 */
export function puff(S, cx, cy, r, { alpha = 1, turn = 0, pen = 'thin' } = {}) {
  if (alpha <= 0.01) return;
  const c = Math.cos(turn) * 0.25, s = Math.sin(turn) * 0.25;
  const disks = [[cx - 0.55 * r, cy + (0.12 + s) * r, 0.58 * r], [cx + c * r, cy - 0.24 * r, 0.74 * r], [cx + 0.62 * r, cy + (0.08 - s) * r, 0.52 * r]];
  disks.forEach(([x, y, rr], i) => {
    let run = [];
    const flush = () => { if (run.length > 1) stroke(S, run, { pen, alpha, nib: false }); run = []; };
    for (let j = 0; j <= 40; j++) {
      const a = (j / 40) * TAU, p = [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
      const inside = disks.some(([ox, oy, orr], o) => o !== i && Math.hypot(p[0] - ox, p[1] - oy) < orr - 0.05);
      if (inside) flush(); else run.push(p);
    }
    flush();
  });
}
/**
 * A ship in elevation floating at water line y, `len` mm long, bow towards `dir`: hull with a
 * sheer, the waterline, portholes, a superstructure with windows, a funnel and a mast; smoke
 * curls from the funnel by `t`.
 */
export function ship(S, x, y, len, { dir = 1, t = 0, alpha = 1, u = 1, smoke = true } = {}) {
  if (u <= 0) return;
  const k = len / 10, X = v => x + v * k * dir, Y = v => y - v * k;
  reveal(S, x - len * 0.55, y - 4.2 * k, len * 1.1, 5 * k, u, () => {
    const hull = [[X(-4.6), Y(1.25)], [X(-4.8), Y(0.6)], [X(-4.3), Y(-0.55)], [X(3.6), Y(-0.55)], [X(4.6), Y(0.2)], [X(5.0), Y(1.45)]];
    solid(S, hull, { pen: 'outline', alpha, nib: false });
    stroke(S, [[X(-4.5), Y(0)], [X(4.15), Y(0)]], { pen: 'hair', alpha, nib: false, dash: 'hidden' });
    for (let i = 0; i < 7; i++) stroke(S, arcPts(X(-3.3 + i * 1.05), Y(0.75), 0.13 * k, 0, TAU, 12), { pen: 'hair', alpha, nib: false });
    const sup = [[X(-3.2), Y(1.3)], [X(-3.2), Y(2.3)], [X(-1.0), Y(2.3)], [X(-1.0), Y(2.95)], [X(0.4), Y(2.95)], [X(0.4), Y(2.3)], [X(1.2), Y(2.3)], [X(1.2), Y(1.3)]];
    solid(S, sup, { pen: 'detail', alpha, nib: false });
    for (let i = 0; i < 6; i++) stroke(S, rectPts(Math.min(X(-2.9 + i * 0.62), X(-2.9 + i * 0.62 + 0.36)), Y(2.0), 0.36 * k, 0.4 * k), { pen: 'hair', closed: true, alpha, nib: false });
    stroke(S, [[X(-0.85), Y(2.62)], [X(0.25), Y(2.62)]], { pen: 'thin', alpha, nib: false });
    const fun = [[X(-2.6), Y(2.3)], [X(-2.75), Y(3.6)], [X(-1.85), Y(3.6)], [X(-1.7), Y(2.3)]];
    solid(S, fun, { pen: 'detail', alpha, nib: false });
    stroke(S, [[X(-2.72), Y(3.3)], [X(-1.78), Y(3.3)]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[X(2.6), Y(1.3)], [X(2.6), Y(3.4)]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[X(2.6), Y(3.3)], [X(4.4), Y(1.45)]], { pen: 'hair', alpha, nib: false });
  }, { from: dir > 0 ? 'right' : 'left', nib: false });
  if (smoke && u >= 1) {
    // smoke: small clouds rising from the funnel, growing and thinning as they drift back
    for (let i = 0; i < 5; i++) {
      const age = ((t * 0.28 + i / 5) % 1), r = (0.32 + age * 0.95) * k;
      puff(S, X(-2.2 - age * 3.6), Y(3.95 + age * 2.4 - age * age * 0.7), r, { alpha: alpha * Math.pow(1 - age, 1.3) * 0.95, turn: i * 1.7 + age });
    }
  }
}

/**
 * A harbour portal crane standing on y: legs, machine house, a jib at `luff` radians above the
 * horizontal towards `dir`, the hook hanging at `drop` mm below the jib's head. Returns the
 * jib's head and the bottom of the hook, {head, hook}, for a load to hang from.
 */
export function crane(S, x, y, h, { dir = 1, luff = 0.32, drop = 20, alpha = 1, u = 1 } = {}) {
  const k = h / 10, X = v => x + v * k * dir, Y = v => y - v * k;
  // the jib's pivot and head: returned so a load can hang from the hook
  const pv = [X(0.2), Y(6.1)], L = 9.2 * k;
  const head = [pv[0] + Math.cos(luff) * L * dir, pv[1] - Math.sin(luff) * L];
  const hook = [head[0], head[1] + drop + 0.62 * k];
  if (u <= 0) return { head, hook };
  reveal(S, x - 9 * k, y - 15 * k, 18 * k, 15.2 * k, u, () => {
    // the portal legs
    stroke(S, [[X(-1.6), Y(0)], [X(-0.6), Y(4.2)], [X(0.6), Y(4.2)], [X(1.6), Y(0)]], { pen: 'detail', alpha, nib: false });
    stroke(S, [[X(-1.1), Y(2.1)], [X(1.1), Y(2.1)]], { pen: 'thin', alpha, nib: false });
    stroke(S, [[X(-1.6), Y(0)], [X(0.6), Y(4.2)]], { pen: 'hair', alpha, nib: false });
    stroke(S, [[X(1.6), Y(0)], [X(-0.6), Y(4.2)]], { pen: 'hair', alpha, nib: false });
    // the machine house and the tower
    solid(S, rectPts(Math.min(X(-1.1), X(1.1)), Y(5.6), 2.2 * k, 1.4 * k), { pen: 'detail', alpha, nib: false });
    stroke(S, [[X(-0.4), Y(5.6)], [X(-0.2), Y(8.2)], [X(0.2), Y(8.2)], [X(0.4), Y(5.6)]], { pen: 'detail', alpha, nib: false });
    // the jib: a lattice from the pivot to its head
    const n = 7, off = 0.42 * k, nx = Math.sin(luff) * dir, ny = Math.cos(luff);
    const top = i => [lerp(pv[0], head[0], i / n) - nx * off * (1 - i / n), lerp(pv[1], head[1], i / n) - ny * off * (1 - i / n)];
    const bot = i => [lerp(pv[0], head[0], i / n) + nx * off * (1 - i / n), lerp(pv[1], head[1], i / n) + ny * off * (1 - i / n)];
    stroke(S, Array.from({ length: n + 1 }, (_, i) => top(i)), { pen: 'detail', alpha, nib: false });
    stroke(S, Array.from({ length: n + 1 }, (_, i) => bot(i)), { pen: 'detail', alpha, nib: false });
    for (let i = 0; i < n; i++) stroke(S, [top(i), bot(i + 1)], { pen: 'hair', alpha, nib: false });
    stroke(S, [[X(0), Y(8.2)], head], { pen: 'hair', alpha, nib: false });
    stroke(S, [[X(0), Y(8.2)], [X(-1.6), Y(6.4)]], { pen: 'hair', alpha, nib: false });
    stroke(S, [[X(0.2), Y(6.1)], [X(-1.9), Y(6.1)]], { pen: 'thin', alpha, nib: false });
    solid(S, rectPts(Math.min(X(-2.3), X(-1.3)), Y(6.25), 1 * k, 0.95 * k), { pen: 'thin', alpha, nib: false });
    // rope and hook
    stroke(S, [head, [head[0], head[1] + drop]], { pen: 'hair', alpha, nib: false });
    stroke(S, arcPts(head[0] - 0.25 * k * dir, head[1] + drop + 0.3 * k, 0.32 * k, -0.2, Math.PI + 0.6), { pen: 'thin', alpha, nib: false });
  }, { from: 'bottom', nib: false });
  return { head, hook };
}

/**
 * One leaf of a bascule bridge: a truss deck of `len` mm hinged at (px, py), opened by `open`
 * radians, reaching towards `dir`; a counterweight behind the hinge. Returns the tip.
 */
export function vessel(S, x, y, w, h, { u = 1, level = -1, t = 0 } = {}) {
  const r = w / 2, head = w * 0.25, body = h - 2 * head;
  const P = k => stagger(u, k, 3, 0.5);
  const outline = [...arcPts(x, y - body / 2, r, Math.PI, TAU, 24).map(([a, b]) => [a, y - body / 2 - (y - body / 2 - b) * (head / r)]),
    ...arcPts(x, y + body / 2, r, 0, Math.PI, 24).map(([a, b]) => [a, y + body / 2 + (b - y - body / 2) * (head / r)])];
  if (P(0) > 0) solid(S, outline, { pen: 'outline', u: P(0) });
  if (P(1) > 0) {
    stroke(S, [[x - r, y - body / 2], [x + r, y - body / 2]], { pen: 'hair', u: P(1), nib: false });
    stroke(S, [[x - r, y + body / 2], [x + r, y + body / 2]], { pen: 'hair', u: P(1), nib: false });
    for (const sx of [-1, 1]) stroke(S, [[x + sx * r * 0.7, y + body / 2 + head * 0.7], [x + sx * r * 0.85, y + h / 2 + 5]], { pen: 'detail', u: P(1), nib: false });
    stroke(S, [[x, y - h / 2], [x, y - h / 2 - 3]], { pen: 'detail', u: P(1), nib: false });
  }
  if (level >= 0 && P(2) > 0) {
    const ly = y + body / 2 - body * level;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const xx = x - r + (w * i) / 12; pts.push([xx, ly + 0.25 * Math.sin(xx * 0.8 + t * 3)]); }
    stroke(S, pts, { pen: 'thin', u: P(2), dash: 'hidden', nib: false });
    if (P(2) >= 1) { ink(S, [[x + r * 0.45 - 1.4, ly - 2.4], [x + r * 0.45 + 1.4, ly - 2.4], [x + r * 0.45, ly - 0.3]]); }
  }
  return { top: y - h / 2, bottom: y + h / 2 + 5, left: x - r, right: x + r };
}

/** A centrifugal pump symbol: a circle with its outlet tangent at the top; the impeller turns with `spin`. */
export function pump(S, x, y, r, { u = 1, spin = 0, dir = 1 } = {}) {
  const P = k => stagger(u, k, 3, 0.5);
  if (P(0) > 0) solid(S, arcPts(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU), { pen: 'outline', u: P(0) });
  if (P(1) > 0) {
    stroke(S, [[x + r * dir, y - r], [x, y - r]], { pen: 'outline', u: P(1), nib: false });
    stroke(S, [[x - r * 0.75, y + r * 0.7], [x - r * 1.1, y + r * 1.35], [x + r * 1.1, y + r * 1.35], [x + r * 0.75, y + r * 0.7]], { pen: 'detail', u: P(1), nib: false });
  }
  if (P(2) > 0) {
    for (let i = 0; i < 5; i++) {
      const a = spin + (i * TAU) / 5;
      stroke(S, arcPts(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, r * 0.42, a + 2.3, a + 3.3), { pen: 'thin', u: P(2), nib: false });
    }
    stroke(S, arcPts(x, y, r * 0.14), { pen: 'thin', u: P(2), nib: false });
  }
}

/** A heat exchanger symbol: a circle crossed by a zigzag tube. */
export function exchanger(S, x, y, r, { u = 1 } = {}) {
  const P = k => stagger(u, k, 2, 0.6);
  if (P(0) > 0) solid(S, arcPts(x, y, r, Math.PI / 2, Math.PI / 2 + TAU), { pen: 'outline', u: P(0) });
  if (P(1) > 0) stroke(S, [[x - r * 1.35, y + r * 0.35], [x - r * 0.55, y + r * 0.35], [x - r * 0.25, y - r * 0.45], [x + r * 0.1, y + r * 0.45], [x + r * 0.45, y - r * 0.45], [x + r * 0.7, y - r * 0.05], [x + r * 1.35, y - r * 0.05]], { pen: 'detail', u: P(1) });
}

/** A gate valve symbol (two triangles point to point) on a horizontal or vertical run. */
export function valve(S, x, y, { size = 4, u = 1, vertical = false, open = 1 } = {}) {
  if (u <= 0) return;
  const a = size / 2, pts = vertical ? [[x - a, y - a], [x + a, y - a], [x - a, y + a], [x + a, y + a]] : [[x - a, y - a], [x + a, y + a], [x + a, y - a], [x - a, y + a]];
  paperFill(S, [pts[0], pts[1], pts[2], pts[3]]);
  stroke(S, [...pts, pts[0]], { pen: 'detail', u, nib: false });
  if (u >= 1) {
    stroke(S, vertical ? [[x - a * 0.2, y], [x - a * 1.7, y]] : [[x, y], [x, y - a * 1.7]], { pen: 'thin', nib: false });
    stroke(S, vertical ? [[x - a * 1.7, y - a * 0.7], [x - a * 1.7, y + a * 0.7]] : [[x - a * 0.7, y - a * 1.7], [x + a * 0.7, y - a * 1.7]], { pen: 'thin', nib: false });
    if (open < 1) ink(S, vertical ? [[x - a, y - a], [x + a, y - a], [x, y]] : [[x - a, y - a], [x - a, y + a], [x, y]], 1 - open);
  }
}

/**
 * A pipe run through `pts`, drawn on by `u`; once drawn, chevrons travel along it with `t`
 * (`flow` mm a second), the way a flow sheet shows what moves.
 */
export function pipe(S, pts, { u = 1, t = 0, flow = 14, spacing = 16, pen = 'outline' } = {}) {
  stroke(S, pts, { pen, u });
  if (u < 1) return;
  const L = polyLength(pts);
  const shift = ((t * flow) % spacing + spacing) % spacing;
  for (let d = shift + 4; d < L - 4; d += spacing) {
    const { head } = trace(pts, d / L), back = trace(pts, Math.max(0, d - 1) / L).head;
    if (!head || !back) continue;
    const dx = head[0] - back[0], dy = head[1] - back[1], l = Math.hypot(dx, dy) || 1;
    arrowHead(S, head, [dx / l, dy / l], { len: 2.4, wide: 1.6 });
  }
}

/** An instrument or equipment tag: a circle with a dividing line and two short lines of lettering. */
export function tagBubble(S, x, y, top, bottom, { r = 4.6, u = 1 } = {}) {
  if (u <= 0) return;
  paperFill(S, arcPts(x, y, r, 0, TAU, 30));
  stroke(S, arcPts(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU, 40), { pen: 'thin', u });
  if (u >= 1) {
    stroke(S, [[x - r, y], [x + r, y]], { pen: 'hair', nib: false });
    S.text(top, x, y - 1.1, { size: 2.3, align: 'center', weight: 600, spacing: 0.02 });
    S.text(bottom, x, y + 3.1, { size: 2.3, align: 'center', weight: 600, spacing: 0.02 });
  }
}

// ---------------------------------------------------------------- parts on an axis (side views)

/**
 * Parts of an assembly seen from the side with the axis horizontal through y, each placed at x
 * (its middle): the upper half cut and hatched, the lower half in view. `u` draws a part on;
 * `fill` (default: as soon as it starts) lays its paper down first, so whatever lies behind it
 * is never drawn: draw the parts back to front and pass `fill: true` for all of them from the
 * start, and the hidden lines are left out the way a draughtsman leaves them out. Each returns
 * its extent {left, right, top, bottom}.
 */
export const parts = {
  /**
   * A stepped shaft in view: a list of [length, diameter] from left to right, with chamfers.
   * `keyway` {step, len, depth} cuts a keyway into the top of that step, in its middle.
   */
  shaft(S, x, y, { steps = [[34, 16], [8, 24], [52, 20], [22, 16]], u = 1, keyway = null, fill = u > 0 } = {}) {
    const L = steps.reduce((a, s) => a + s[0], 0), x0 = x - L / 2;
    const top = [], bot = [];
    let cx = x0;
    steps.forEach(([l, d], i) => {
      const c = i === 0 || i === steps.length - 1 ? 0.8 : 0;
      top.push([cx + (i === 0 ? c : 0), y - d / 2]);
      if (keyway && keyway.step === i) {
        const k0 = cx + (l - keyway.len) / 2, k1 = k0 + keyway.len, kd = y - d / 2 + keyway.depth;
        top.push([k0, y - d / 2], [k0, kd], [k1, kd], [k1, y - d / 2]);
      }
      top.push([cx + l - (i === steps.length - 1 ? c : 0), y - d / 2]);
      bot.push([cx + (i === 0 ? c : 0), y + d / 2], [cx + l - (i === steps.length - 1 ? c : 0), y + d / 2]);
      cx += l;
    });
    const d0 = steps[0][1] / 2, dn = steps[steps.length - 1][1] / 2;
    const outline = [[x0, y - d0 + 0.8], ...top, [x0 + L, y - dn + 0.8], [x0 + L, y + dn - 0.8], ...bot.reverse(), [x0, y + d0 - 0.8]];
    const P = k => stagger(u, k, 3, 0.5);
    if (fill) paperFill(S, outline);
    stroke(S, [[x0 - 4, y], [x0 + L + 4, y]], { pen: 'hair', dash: 'centre', u: P(0), nib: false });
    stroke(S, outline, { pen: 'outline', closed: true, u: P(1) });
    if (P(2) > 0) {
      let sx = x0;
      steps.forEach(([l, d], i) => { if (i > 0) stroke(S, [[sx, y - Math.min(d, steps[i - 1][1]) / 2], [sx, y + Math.min(d, steps[i - 1][1]) / 2]], { pen: 'thin', u: P(2), nib: false }); sx += l; });
      for (const ex of [x0 + 0.8, x0 + L - 0.8]) stroke(S, [[ex, y - (ex < x ? d0 : dn) + 0.8], [ex, y + (ex < x ? d0 : dn) - 0.8]], { pen: 'thin', u: P(2), nib: false });
    }
    const dmax = Math.max(...steps.map(s => s[1]));
    return { left: x0, right: x0 + L, top: y - dmax / 2, bottom: y + dmax / 2 };
  },
  /** A deep-groove ball bearing: rings cut and hatched against each other with the ball between, the lower half the plain outer ring. */
  bearing(S, x, y, { d = 20, D = 42, B = 12, u = 1, fill = u > 0 } = {}) {
    const P = k => stagger(u, k, 3, 0.5), r = d / 2, R = D / 2, m = (r + R) / 2, ball = (R - r) * 0.32, c = 0.8;
    const Y = v => y - v;
    const inner = [[x - B / 2, Y(r)], [x + B / 2, Y(r)], [x + B / 2, Y(m - ball * 0.55)], [x - B / 2, Y(m - ball * 0.55)]];
    const outer = [[x - B / 2, Y(m + ball * 0.55)], [x + B / 2, Y(m + ball * 0.55)], [x + B / 2, Y(R)], [x - B / 2, Y(R)]];
    const view = [[x - B / 2, y], [x - B / 2, y + R - c], [x - B / 2 + c, y + R], [x + B / 2 - c, y + R], [x + B / 2, y + R - c], [x + B / 2, y]];
    const ballPts = arcPts(x, Y(m), ball, -Math.PI / 2, Math.PI * 1.5, 28);
    if (fill) { paperFill(S, view); paperFill(S, inner); paperFill(S, outer); paperFill(S, ballPts); }
    stroke(S, view, { pen: 'outline', u: P(0) });
    stroke(S, inner, { pen: 'outline', closed: true, u: P(0) });
    stroke(S, outer, { pen: 'outline', closed: true, u: P(0) });
    stroke(S, ballPts, { pen: 'detail', u: P(1), nib: false });
    hatch(S, inner, { angle: 45, gap: 1.3, u: P(2) });
    hatch(S, outer, { angle: -45, gap: 1.3, u: P(2) });
    stroke(S, [[x - B / 2 - 3, y], [x + B / 2 + 3, y]], { pen: 'hair', dash: 'centre', u: P(0), nib: false });
    return { left: x - B / 2, right: x + B / 2, top: y - R, bottom: y + R };
  },
  /**
   * A V-belt pulley with `grooves` grooves: cut, hub, web and rim hatched as one body; in view
   * below, the rim's face with the grooves notched into its edge and their edges seen side on.
   */
  pulley(S, x, y, { d = 20, D = 70, B = 26, hubD = 34, web = 6, grooves = 2, keyway = 0, u = 1, fill = u > 0 } = {}) {
    const P = k => stagger(u, k, 3, 0.5), r = d / 2, R = D / 2, rh = hubD / 2, rimIn = R - 9, hb = B / 2 - 1;
    const gw = B / grooves, gd = 6, gx = [0.28, 0.42, 0.58, 0.72];
    // the rim's edge from left to right with the grooves notched in, on side sg
    const rim = sg => {
      const pts = [];
      for (let i = 0; i < grooves; i++) {
        const a = x - B / 2 + i * gw;
        pts.push([a, y + sg * R], [a + gw * gx[0], y + sg * R], [a + gw * gx[1], y + sg * (R - gd)], [a + gw * gx[2], y + sg * (R - gd)], [a + gw * gx[3], y + sg * R]);
      }
      pts.push([x + B / 2, y + sg * R]);
      return pts;
    };
    const Y = v => y - v;
    // cut through the axis, the hub's keyway (`keyway` deep) runs along the top of the bore
    const cut = [[x - hb, Y(r + keyway)], [x - hb, Y(rh)], [x - web / 2, Y(rh)], [x - web / 2, Y(rimIn)], [x - B / 2, Y(rimIn)], ...rim(-1), [x + B / 2, Y(rimIn)], [x + web / 2, Y(rimIn)], [x + web / 2, Y(rh)], [x + hb, Y(rh)], [x + hb, Y(r + keyway)]];
    const view = [[x - B / 2, y], ...rim(1), [x + B / 2, y]];
    if (fill) { paperFill(S, view); paperFill(S, cut); }
    stroke(S, view, { pen: 'outline', u: P(0) });
    stroke(S, cut, { pen: 'outline', closed: true, u: P(0) });
    if (P(1) > 0) {
      for (let i = 0; i < grooves; i++) {
        const a = x - B / 2 + i * gw;
        gx.forEach((f, j) => stroke(S, [[a + gw * f, y + (j === 1 || j === 2 ? R - gd : R)], [a + gw * f, y]], { pen: 'thin', u: P(1), nib: false }));
      }
    }
    hatch(S, cut, { angle: 45, gap: 1.6, u: P(2) });
    stroke(S, [[x - B / 2 - 3, y], [x + B / 2 + 3, y]], { pen: 'hair', dash: 'centre', u: P(0), nib: false });
    return { left: x - B / 2, right: x + B / 2, top: y - R, bottom: y + R };
  },
  /** A feather key from the side, as it sits in a keyway at the top of a shaft: a bar with chamfered edges. */
  key(S, x, y, { len = 14, h = 6, u = 1, fill = u > 0 } = {}) {
    const c = 0.6, a = x - len / 2, b = x + len / 2, t = y - h / 2, bt = y + h / 2;
    const out = [[a + c, t], [b - c, t], [b, t + c], [b, bt - c], [b - c, bt], [a + c, bt], [a, bt - c], [a, t + c]];
    if (fill) paperFill(S, out);
    stroke(S, out, { pen: 'outline', closed: true, u });
    return { left: a, right: b, top: t, bottom: bt };
  },
  /** A plain washer: the upper half cut and hatched, the lower half its edge in view. */
  washer(S, x, y, { d = 17, D = 30, s = 3, u = 1, fill = u > 0 } = {}) {
    const cut = [[x - s / 2, y - d / 2], [x + s / 2, y - d / 2], [x + s / 2, y - D / 2], [x - s / 2, y - D / 2]];
    const view = [[x - s / 2, y], [x - s / 2, y + D / 2], [x + s / 2, y + D / 2], [x + s / 2, y]];
    if (fill) { paperFill(S, view); paperFill(S, cut); }
    stroke(S, view, { pen: 'outline', u });
    stroke(S, cut, { pen: 'outline', closed: true, u });
    hatch(S, cut, { angle: -45, gap: 1.1, u: clamp(u * 2 - 1) });
    return { left: x - s / 2, right: x + s / 2, top: y - D / 2, bottom: y + D / 2 };
  },
  /** A hexagon nut in view across its corners: three faces with their chamfer arcs. */
  nut(S, x, y, { s = 24, m = 13, u = 1, fill = u > 0 } = {}) {
    const e = s / Math.cos(Math.PI / 6), h = e / 2;
    const P = k => stagger(u, k, 2, 0.6);
    if (fill) paperFill(S, rectPts(x - m / 2, y - h, m, 2 * h));
    stroke(S, rectPts(x - m / 2, y - h, m, 2 * h), { pen: 'outline', closed: true, u: P(0) });
    if (P(1) > 0) {
      for (const yy of [-h / 2, h / 2]) stroke(S, [[x - m / 2, y + yy], [x + m / 2, y + yy]], { pen: 'detail', u: P(1), nib: false });
      // the chamfer seen on each face: a shallow arc at both ends
      for (const [a, b] of [[-h, -h / 2], [-h / 2, h / 2], [h / 2, h]]) {
        const c = 0.16 * (b - a);
        for (const sx of [-1, 1]) {
          const pts = [];
          for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([x + sx * (m / 2 - c * Math.sin(Math.PI * t)), y + a + (b - a) * t]); }
          stroke(S, pts, { pen: 'thin', u: P(1), nib: false });
        }
      }
    }
    return { left: x - m / 2, right: x + m / 2, top: y - h, bottom: y + h };
  },
};

/**
 * A shaft's cross-section with a keyway at the top, drawn at its own scale: radius r, the
 * keyway kw wide and kd deep. Hatched, with centre lines. Returns its extent.
 */
export function shaftSection(S, x, y, { r = 10, kw = 6, kd = 3.5, u = 1, hatchAngle = 45, gap = 1.6 } = {}) {
  if (u <= 0) return { left: x - r, right: x + r, top: y - r, bottom: y + r };
  const P = k => stagger(u, k, 3, 0.5), a = Math.asin(kw / 2 / r), yk = y - Math.sqrt(r * r - (kw / 2) ** 2);
  const pts = [...arcPts(x, y, r, -Math.PI / 2 + a, Math.PI * 1.5 - a, 72), [x - kw / 2, yk], [x - kw / 2, y - r + kd], [x + kw / 2, y - r + kd], [x + kw / 2, yk]];
  paperFill(S, pts);
  stroke(S, pts, { pen: 'outline', closed: true, u: P(0) });
  hatch(S, pts, { angle: hatchAngle, gap, u: P(1) });
  centreMark(S, x, y, r, { u: P(2), over: 3 });
  return { left: x - r, right: x + r, top: y - r, bottom: y + r };
}

/**
 * A bolted joint in section, the bolt upright through two plates: the plates cut and hatched
 * against each other and broken off at both ends, the bolt, washer and nut in view (as a
 * draughtsman leaves them uncut), the thread's root lines, the clearance in the hole. `s`
 * scales it (an M12 at s = 1, about 70 mm across); centred where the plates meet on the axis.
 */
export function boltJoint(S, x, y, { s = 1, u = 1 } = {}) {
  const P = k => stagger(u, k, 6, 0.4), T = pts => xform(pts, { x, y, s });
  const t = 10, w = 34, hole = 6.6, d = 6, root = 5.05, head = [-10, -t - 8], nutY = [t + 2.5, t + 13.3], end = t + 17;
  // the centre line, then the plates' outlines (their ends broken), with the hole through them
  stroke(S, T([[0, head[1] - 4], [0, end + 4]]), { pen: 'hair', dash: 'centre', u: P(0), nib: false });
  const plates = [[-w, -t, -hole, 0], [hole, -t, w, 0], [-w, 0, -hole, t], [hole, 0, w, t]];
  plates.forEach(([a, b, c, e], i) => {
    const r = T([[a, b], [c, b], [c, e], [a, e]]);
    paperFill(S, r);
    stroke(S, a < 0 ? [r[3], r[2], r[1], r[0]] : [r[1], r[0], r[3], r[2]], { pen: 'outline', u: stagger(P(1), i, 4, 0.4) });
    breakLine(S, T([[a < 0 ? a : c, b]])[0], T([[a < 0 ? a : c, e]])[0], { u: stagger(P(1), i, 4, 0.4) });
  });
  // the bolt: hexagon head across its corners, the shank down through the hole
  const headPts = T([[-10, head[1]], [10, head[1]], [10, -t], [-10, -t]]);
  paperFill(S, headPts);
  stroke(S, headPts, { pen: 'outline', closed: true, u: P(2) });
  const shank = T([[-d, -t], [-d, end - 0.8], [-d + 0.8, end], [d - 0.8, end], [d, end - 0.8], [d, -t]]);
  paperFill(S, shank);
  stroke(S, shank, { pen: 'outline', u: P(2) });
  // washer and nut, in view
  const washer = T([[-12, t], [12, t], [12, nutY[0]], [-12, nutY[0]]]);
  const nut = T([[-10, nutY[0]], [10, nutY[0]], [10, nutY[1]], [-10, nutY[1]]]);
  paperFill(S, washer); paperFill(S, nut);
  stroke(S, washer, { pen: 'outline', closed: true, u: P(3) });
  stroke(S, nut, { pen: 'outline', closed: true, u: P(3) });
  // faces of head and nut, and their chamfers
  if (P(4) > 0) {
    for (const [y0, y1, top] of [[head[1], -t, true], [nutY[0], nutY[1], false]]) {
      for (const fx of [-5, 5]) stroke(S, T([[fx, y0], [fx, y1]]), { pen: 'detail', u: P(4), nib: false });
      for (const [a, b] of [[-10, -5], [-5, 5], [5, 10]]) {
        const pts = [];
        for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([a + (b - a) * k, (top ? y0 : y1) + (top ? 1 : -1) * 0.16 * (b - a) * Math.sin(Math.PI * k)]); }
        stroke(S, T(pts), { pen: 'thin', u: P(4), nib: false });
      }
    }
  }
  // the thread: its root lines and where it ends, on the shank between plate and washer, and below the nut
  stroke(S, T([[-d, 4], [d, 4]]), { pen: 'outline', u: P(5), nib: false });
  for (const sx of [-root, root]) {
    stroke(S, T([[sx, 4], [sx, t]]), { pen: 'thin', u: P(5), nib: false });
    stroke(S, T([[sx, nutY[1]], [sx, end]]), { pen: 'thin', u: P(5), nib: false });
  }
  // the cut plates hatched against each other
  for (const [i, [a, b, c, e]] of plates.entries()) hatch(S, T([[a, b], [c, b], [c, e], [a, e]]), { angle: i < 2 ? 45 : -45, gap: 1.5, u: P(5) });
  return { left: x - w * s, right: x + w * s, top: y + head[1] * s, bottom: y + end * s };
}

// ---------------------------------------------------------------- the stamp

/**
 * A rubber stamp in the sheet's one red: a double frame around `text` and an optional second
 * line, turned by `rot`, pressed with `u` (0 lifted, 1 down: it lands a little large and
 * settles). Drawn into the stamp channel, so its ink sits on top of the lines.
 */
export function stamp(S, x, y, text, { line2 = '', rot = -0.12, u = 1, size = 7 } = {}) {
  if (u <= 0) return null;
  const g = S.g, sc = 1 + 0.25 * (1 - clamp(u * 1.4)), alpha = clamp(u * 3);
  const w = S.textWidth(text, { size, weight: 600, spacing: 0.12 }) + size * 1.6, h = size * (line2 ? 2.5 : 1.75);
  g.save();
  g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = `rgba(0, 255, 0, ${alpha})`;
  g.lineWidth = 0.9; g.strokeRect(-w / 2, -h / 2, w, h);
  g.lineWidth = 0.35; g.strokeRect(-w / 2 + 1.2, -h / 2 + 1.2, w - 2.4, h - 2.4);
  g.fillStyle = `rgba(0, 255, 0, ${alpha})`;
  g.font = `600 ${size}px ${S.family()}`;
  g.letterSpacing = `${(size * 0.12).toFixed(2)}px`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(String(text).toUpperCase(), size * 0.06, line2 ? -h / 2 + size * 1.42 : size * 0.36);
  if (line2) {
    g.font = `600 ${size * 0.5}px ${S.family()}`;
    g.letterSpacing = `${(size * 0.05).toFixed(2)}px`;
    g.fillText(String(line2).toUpperCase(), 0, h / 2 - size * 0.42);
  }
  g.restore();
  return { w, h };
}

export { clamp, lerp, stagger, arrowHead, dim, dot };
