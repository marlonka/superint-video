/**
 * The world of midcentury-toon: the classroom (a wall of flat colour with the light from the
 * window lying on it as a pale shape of its own, a blackboard, a window onto a lollipop tree, an
 * atomic clock, a plant, a floor in tilted perspective), the dark room with the pull-down screen
 * and the audience's heads, the town under a boomerang sign, the sunburst, banners, cards, the
 * pictograms of a picture chart and the stamps of the right and the wrong way.
 *
 * Plates (what does not move) are painted once per layout with the dry brush and cached; what
 * moves is drawn every frame on threes. Positions are px in the frame; `u` is 1 vmin.
 */
import {
  PAL, field, roughRect, rect, poly, path, circle, oval, rounded, print, line, starburst, twinkle, kidney, boomerang,
  rays, rgba, mix, shade, tint, rng, clamp, lerp, TAU, RAD, held, drawingAt,
} from './paper.js';

const LW = S => S.lw;

// ---------------------------------------------------------------- the classroom

/**
 * A lollipop tree: a ball of foliage on a thin trunk, the colour off the line. `s` px tall.
 */
export function lollipop(g, x, y, s, { f = PAL.olive, reg = [0, 0], lw = 1.5 } = {}) {
  print(g, poly([[x - s * 0.025, y], [x - s * 0.018, y - s * 0.55], [x + s * 0.018, y - s * 0.55], [x + s * 0.025, y]]), { f: PAL.wood, reg, lw });
  print(g, oval(x, y - s * 0.68, s * 0.3, s * 0.32), { f, reg, lw });
  line(g, path([[x - s * 0.12, y - s * 0.7], [x - s * 0.04, y - s * 0.78], [x + s * 0.08, y - s * 0.74]], false), lw * 0.8);
}
/** A cone tree: a tall triangle of a fir, sliced by a few lines. */
export function cone(g, x, y, s, { f = PAL.teal, reg = [0, 0], lw = 1.5 } = {}) {
  print(g, poly([[x - s * 0.16, y - s * 0.1], [x, y - s], [x + s * 0.16, y - s * 0.1]]), { f, reg, lw });
  line(g, poly([[x, y - s * 0.1], [x, y]], false), lw);
  for (const k of [0.35, 0.6]) line(g, poly([[x - s * 0.16 * (1 - k * 0.9) * 0.7, y - s * (0.1 + 0.9 * k) + s * 0.04], [x, y - s * (0.1 + 0.9 * k) - s * 0.03], [x + s * 0.16 * (1 - k * 0.9) * 0.7, y - s * (0.1 + 0.9 * k) + s * 0.04]], false), lw * 0.7);
}
/** A flat cloud: three bumps on a level bottom. */
export function cloud(g, x, y, w, { f = PAL.paper, reg = [0, 0], lw = 0 } = {}) {
  const h = w * 0.32;
  const P = path([[x - w / 2, y, 1], [x - w * 0.42, y - h * 0.55], [x - w * 0.18, y - h * 0.8], [x + w * 0.02, y - h], [x + w * 0.24, y - h * 0.7], [x + w * 0.44, y - h * 0.45], [x + w / 2, y, 1]], true, 1);
  print(g, P, { f, reg, lw, l: lw ? PAL.ink : null });
}
/**
 * A sansevieria in a tapered pot: tall pointed leaves, banded, at (x, y) standing `s` px tall.
 */
export function plant(g, x, y, s, { reg = [0, 0], lw = 1.5, pot = PAL.tomato } = {}) {
  const leaves = [[-0.14, 0.72, -0.1], [-0.05, 1, -0.02], [0.05, 0.86, 0.05], [0.13, 0.66, 0.12], [-0.01, 0.6, 0.0]];
  for (const [dx, h, lean] of leaves) {
    const bx = x + dx * s, tip = [bx + lean * s, y - s * 0.3 - h * s * 0.7];
    print(g, path([[bx - s * 0.035, y - s * 0.28, 1], [bx - s * 0.04, y - s * 0.3 - h * s * 0.3], tip.concat(1), [bx + s * 0.04, y - s * 0.3 - h * s * 0.3], [bx + s * 0.035, y - s * 0.28, 1]], true, 0.7), { f: PAL.olive, reg, lw });
    g.strokeStyle = rgba(PAL.paper, 0.45); g.lineWidth = lw * 0.9;
    for (const k of [0.3, 0.5, 0.7]) { const yy = y - s * 0.3 - h * s * 0.7 * k; g.beginPath(); g.moveTo(bx - s * 0.025 + lean * s * k, yy); g.lineTo(bx + s * 0.02 + lean * s * k, yy - s * 0.015); g.stroke(); }
  }
  print(g, poly([[x - s * 0.17, y - s * 0.32], [x + s * 0.17, y - s * 0.32], [x + s * 0.12, y], [x - s * 0.12, y]]), { f: pot, reg, lw });
  line(g, poly([[x - s * 0.16, y - s * 0.26], [x + s * 0.16, y - s * 0.26]], false), lw * 0.8);
}
/** A window onto a lollipop tree and a cloud: the sky laid off the frame, the frame in line. */
export function windowView(g, [x, y, w, h], S, R, { tree = true } = {}) {
  const { u, reg } = S, lw = LW(S);
  field(g, rect(x + reg[0] * 2, y + reg[1] * 2, w, h), PAL.sky, R, { box: [x, y, w, h], u, angle: -4, amount: 0.6 });
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  cloud(g, x + w * 0.3, y + h * 0.36, w * 0.42, { reg });
  if (tree) {
    print(g, rect(x - 2, y + h * 0.78, w + 4, h * 0.3), { f: PAL.olive, l: null, reg });
    lollipop(g, x + w * 0.68, y + h * 0.95, h * 0.72, { reg, lw });
  }
  g.restore();
  // the frame and the bars
  g.lineJoin = 'miter';
  print(g, rect(x, y, w, h), { lw: lw * 2.2 });
  line(g, poly([[x + w / 2, y], [x + w / 2, y + h]], false), lw * 1.6);
  line(g, poly([[x, y + h * 0.42], [x + w, y + h * 0.42]], false), lw * 1.6);
  print(g, rect(x - 1.4 * u, y + h, w + 2.8 * u, 1.2 * u), { f: PAL.paper, lw, reg });
}
/** A blackboard in a wooden frame with a chalk tray: the board's inner box is [x, y, w, h]. */
export function blackboard(g, [x, y, w, h], S, R) {
  const { u, reg } = S, lw = LW(S), fr = 1.3 * u;
  print(g, rect(x - fr, y - fr, w + 2 * fr, h + 2 * fr), { f: PAL.wood, lw, reg });
  field(g, rect(x, y, w, h), PAL.board, R, { box: [x, y, w, h], u, angle: -3, amount: 1.4, light: 0.08, dark: 0.08 });
  // chalk dust where the board was wiped: pale, wide, uneven sweeps
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < 7; i++) {
    const cx = x + R() * w, cy = y + R() * h, L = (10 + R() * 22) * u;
    g.strokeStyle = rgba(PAL.paper, 0.035 + R() * 0.035); g.lineWidth = (3 + R() * 5) * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - L / 2, cy + (R() - 0.5) * 2 * u); g.quadraticCurveTo(cx, cy - (R() - 0.5) * 4 * u, cx + L / 2, cy); g.stroke();
  }
  g.restore();
  line(g, rect(x, y, w, h), lw);
  // the tray, two sticks of chalk and a felt eraser
  print(g, rect(x - fr * 1.6, y + h + fr * 0.6, w + fr * 3.2, 0.9 * u), { f: shade(PAL.wood, 0.15), lw, reg });
  print(g, rect(x + w * 0.12, y + h + fr * 0.6 - 0.55 * u, 2.6 * u, 0.55 * u), { f: PAL.paper, lw: lw * 0.8 });
  print(g, rect(x + w * 0.16, y + h + fr * 0.6 - 0.55 * u, 1.8 * u, 0.55 * u), { f: PAL.pink, lw: lw * 0.8 });
  print(g, rect(x + w * 0.78, y + h + fr * 0.6 - 1.1 * u, 4.2 * u, 1.1 * u), { f: PAL.navy, lw, reg });
  print(g, rect(x + w * 0.78, y + h + fr * 0.6 - 0.45 * u, 4.2 * u, 0.45 * u), { f: PAL.paper, lw: lw * 0.8 });
}
/**
 * The classroom plate: a wall of flat colour with the window's light lying across it as a pale
 * slanted shape, a rail, the floor in tilted perspective. `parts` places what hangs on the wall:
 * { board: [x, y, w, h], win: [x, y, w, h], plant: [x, y, s], wall, floor (px) }.
 */
export function classroom(S, parts = {}) {
  const { W, H, u } = S;
  const fy = parts.floor ?? 0.8 * H, wall = parts.wall || PAL.aqua;
  const key = `class:${JSON.stringify(parts)}`;
  return S.plate(key, W, H, (g, R) => {
    const lw = LW(S);
    field(g, rect(0, 0, W, fy), wall, R, { box: [0, 0, W, fy], u, angle: -6 });
    // the light from the window: a pale shape of its own, slanted, not bound by any line
    if (parts.light !== false) {
      const lx = parts.lightX ?? (parts.win ? parts.win[0] + parts.win[2] * 0.6 : W * 0.6), lw2 = parts.lightW ?? W * 0.26;
      g.fillStyle = rgba(tint(wall, 0.55), 0.55);
      g.fill(poly([[lx, 0], [lx + lw2, 0], [lx + lw2 + 0.32 * fy, fy], [lx + 0.32 * fy, fy]]));
    }
    // the rail and the skirting
    print(g, rect(-2, fy - 1.6 * u, W + 4, 1.6 * u), { f: shade(wall, 0.35), lw: 0 });
    line(g, poly([[0, fy - 1.6 * u], [W, fy - 1.6 * u]], false), lw);
    if (parts.rail) line(g, poly([[0, parts.rail], [W, parts.rail]], false), lw * 0.8, rgba(PAL.ink, 0.5));
    // the floor: boards in tilted perspective toward a point off to the side
    field(g, rect(0, fy, W, H - fy), parts.floorCol || PAL.mustard, R, { box: [0, fy, W, H - fy], u, angle: 0, amount: 0.8 });
    const vx = parts.vx ?? W * 0.62, vy = fy - H * 0.5;
    g.save(); g.beginPath(); g.rect(0, fy, W, H - fy); g.clip();
    for (let i = -6; i <= 6; i++) {
      const bx = vx + i * W * 0.16;
      line(g, poly([[vx + (bx - vx) * 0.36, fy], [vx + (bx - vx) * 1.9, H + 10]], false), lw * 0.8, rgba(PAL.ink, 0.45));
    }
    g.restore();
    if (parts.win) windowView(g, parts.win, S, R);
    if (parts.board) blackboard(g, parts.board, S, R);
    if (parts.plant) plant(g, parts.plant[0], parts.plant[1], parts.plant[2], { reg: S.reg, lw });
    if (parts.chart) pinnedSheet(g, parts.chart, S, R);
  });
}
/** An atomic clock on the wall: a small face in a ring of spikes with beads; the hands move on threes. */
export function clock(g, x, y, r, time, S) {
  const lw = LW(S), reg = S.reg;
  starburst(g, x, y, r * 1.9, { n: 6, col: PAL.wood, rot: 0.26, print: reg, stroke: lw * 0.8 });
  print(g, circle(x, y, r), { f: PAL.paper, lw: lw * 1.2, reg });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, r0 = r * (i % 3 ? 0.8 : 0.7);
    line(g, poly([[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9]], false), lw * (i % 3 ? 0.7 : 1.2));
  }
  const t = held(time, 8), m = (t / 60) * TAU * 6 + 1.2, h = m / 12 + 2.2;
  line(g, poly([[x, y], [x + Math.sin(h) * r * 0.48, y - Math.cos(h) * r * 0.48]], false), lw * 2);
  line(g, poly([[x, y], [x + Math.sin(m) * r * 0.76, y - Math.cos(m) * r * 0.76]], false), lw * 1.3);
  g.fillStyle = PAL.tomato; g.fill(circle(x, y, r * 0.08));
}

// ---------------------------------------------------------------- cards, banners, sheets

/** A card of cream stock with a coloured frame band, laid off its line: the inner box is [x, y, w, h]. */
export function card(g, [x, y, w, h], S, { f = PAL.paper, band = PAL.teal, pad = 1.2, lw = null } = {}) {
  const { u, reg } = S, L = lw ?? LW(S), p = pad * u;
  if (band) print(g, rect(x - p, y - p, w + 2 * p, h + 2 * p), { f: band, lw: L, reg });
  print(g, rect(x, y, w, h), { f, lw: L, reg: band ? [0, 0] : reg });
}
/**
 * A ribbon banner across [x, y, w, h]: the band with its ends folded back and cut in a swallow
 * tail. The lettering goes on the band.
 */
export function banner(g, [x, y, w, h], S, { f = PAL.tomato, back = null } = {}) {
  const { u, reg } = S, lw = LW(S), e = h * 0.9, d = h * 0.35;
  const bk = back || shade(f, 0.3);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? x - e : x + w + e, x1 = s < 0 ? x + h * 0.6 : x + w - h * 0.6;
    print(g, poly([[x0, y + d], [x1, y + d], [x1, y + h + d], [x0, y + h + d], [x0 + s * -h * 0.45, y + d + h / 2]]), { f: bk, lw, reg });
    print(g, poly([[s < 0 ? x + h * 0.6 : x + w - h * 0.6, y + h], [s < 0 ? x : x + w, y + h], [s < 0 ? x + h * 0.6 : x + w - h * 0.6, y + h + d]]), { f: shade(bk, 0.3), lw, reg });
  }
  print(g, rect(x, y, w, h), { f, lw, reg });
  void u;
}
/** A sheet of chart paper pinned to the wall by two tacks: [x, y, w, h], a band at the top `band` px high. */
export function pinnedSheet(g, [x, y, w, h, bandH = 0], S, R, { band = PAL.teal } = {}) {
  const { u, reg } = S, lw = LW(S);
  g.fillStyle = rgba(PAL.ink, 0.14); g.fill(rect(x + 0.8 * u, y + 0.9 * u, w, h));
  field(g, rect(x, y, w, h), PAL.paper, R || rng('sheet'), { box: [x, y, w, h], u, amount: 0.4, light: 0.06, dark: 0.04 });
  line(g, rect(x, y, w, h), lw);
  if (bandH > 0) print(g, rect(x, y, w, bandH), { f: band, lw, reg });
  for (const tx of [x + 2 * u, x + w - 2 * u]) print(g, circle(tx, y + 1.6 * u, 0.7 * u), { f: PAL.tomato, lw: lw * 0.8 });
}

// ---------------------------------------------------------------- the dark room

/**
 * The dark room with a pull-down screen: the wall in navy, the screen's sheet [x, y, w, h] on a
 * roller with a ring to pull, lit. Plate.
 */
export function screenRoom(S, scr) {
  const { W, H, u } = S;
  return S.plate(`screen:${scr.map(Math.round)}`, W, H, (g, R) => {
    const lw = LW(S), [x, y, w, h] = scr;
    field(g, rect(0, 0, W, H), PAL.navy, R, { box: [0, 0, W, H], u, angle: -8, light: 0.06, dark: 0.08 });
    // the light spilling round the screen onto the wall
    const G = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.3, x + w / 2, y + h / 2, Math.max(w, h) * 0.9);
    G.addColorStop(0, rgba(PAL.sky, 0.28)); G.addColorStop(1, rgba(PAL.sky, 0));
    g.fillStyle = G; g.fillRect(0, 0, W, H);
    // the roller and its brackets
    print(g, rounded(x - 2.2 * u, y - 2.6 * u, w + 4.4 * u, 2.2 * u, 1.1 * u), { f: PAL.teal, lw, reg: S.reg });
    for (const bx of [x - 2.6 * u, x + w + 1.4 * u]) print(g, rect(bx, y - 3.2 * u, 1.2 * u, 3.4 * u), { f: PAL.ink, lw });
    // the sheet: cream lit from in front, a black border
    print(g, rect(x, y, w, h), { f: '#fbf5e4', lw });
    g.lineWidth = 0.9 * u; g.strokeStyle = PAL.ink; g.strokeRect(x + 0.45 * u, y + 0.45 * u, w - 0.9 * u, h - 0.9 * u);
    // the pull and its ring
    print(g, rect(x + w / 2 - 2.4 * u, y + h, 4.8 * u, 1.1 * u), { f: PAL.wood, lw });
    line(g, poly([[x + w / 2, y + h + 1.1 * u], [x + w / 2, y + h + 3.2 * u]], false), lw);
    line(g, circle(x + w / 2, y + h + 4 * u, 0.8 * u), lw * 1.4);
  });
}
/**
 * The audience in front of the screen, as dark shapes: heads and shoulders seen from behind
 * (Wendell's flat-top and ears, a girl with a ponytail and a bow). `who` [{x, y, s, kind}];
 * the heads turn a little on threes (`time`).
 */
export function audience(g, heads, S, time) {
  const sil = mix(PAL.navy, '#0f1a24', 0.6), lw = LW(S);
  for (const hd of heads) {
    const { x, y, s, kind } = hd, d = drawingAt(time, 8), tilt = (Math.floor((d + (hd.phase || 0)) / 12) % 3 - 1) * 0.04;
    g.save(); g.translate(x, y); g.rotate(tilt);
    g.fillStyle = sil;
    // shoulders
    g.fill(path([[-s * 1.3, s * 4, 1], [-s * 1.25, s * 1.0], [-s * 1.0, s * 0.35], [-s * 0.4, s * 0.12], [s * 0.4, s * 0.12], [s * 1.0, s * 0.35], [s * 1.25, s * 1.0], [s * 1.3, s * 4, 1]], true, 0.8));
    if (kind === 'wendell') {
      g.fill(poly([[-s * 0.5, s * 0.2], [-s * 0.56, -s * 0.45], [-s * 0.52, -s * 0.98], [s * 0.52, -s * 0.98], [s * 0.56, -s * 0.45], [s * 0.5, s * 0.2]]));
      for (const e of [-1, 1]) g.fill(oval(e * s * 0.62, -s * 0.4, s * 0.15, s * 0.22));
      g.strokeStyle = rgba(PAL.sky, 0.35); g.lineWidth = lw;
      g.beginPath(); g.moveTo(-s * 0.52, -s * 0.98); g.lineTo(s * 0.52, -s * 0.98); g.stroke();
    } else {
      g.fill(oval(0, -s * 0.42, s * 0.48, s * 0.56));
      g.fill(path([[s * 0.2, -s * 0.85], [s * 0.62, -s * 0.95], [s * 0.86, -s * 0.6], [s * 0.78, -s * 0.2], [s * 0.66, -s * 0.5], [s * 0.34, -s * 0.7]], true, 1));
      g.fillStyle = mix(PAL.tomato, sil, 0.45);
      g.fill(poly([[s * 0.2, -s * 0.92], [s * 0.42, -s * 1.1], [s * 0.44, -s * 0.8]]));
      g.fill(poly([[s * 0.2, -s * 0.92], [s * 0.0, -s * 1.12], [s * 0.0, -s * 0.8]]));
    }
    // the rim of light from the screen on the top of the head
    g.strokeStyle = rgba(PAL.sky, 0.4); g.lineWidth = lw * 1.2;
    g.beginPath(); g.arc(0, -s * 0.42, s * 0.5, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    g.restore();
  }
}
/** The projector's beam from (px, py) widening to the screen [x, y, w, h], with motes, flickering on twos. */
export function beam(g, [px, py], [x, y, w, h], time, S) {
  const d = drawingAt(time, 12), fl = 0.85 + 0.15 * ((d * 7919) % 5) / 4;
  g.save();
  // the beam is seen in the air, not on the sheet
  const M = new Path2D(); M.rect(-1e4, -1e4, 2e4, 2e4); M.rect(x, y, w, h);
  g.clip(M, 'evenodd');
  g.globalCompositeOperation = 'lighter';
  const G = g.createLinearGradient(px, py, x + w / 2, y + h / 2);
  G.addColorStop(0, rgba(PAL.paper, 0.3 * fl)); G.addColorStop(1, rgba(PAL.paper, 0.06 * fl));
  g.fillStyle = G;
  g.beginPath(); g.moveTo(px - 0.6 * S.u, py); g.lineTo(x + w * 0.04, y + h * 0.04); g.lineTo(x + w * 0.96, y + h * 0.04); g.lineTo(x + w * 0.96, y + h * 0.96); g.lineTo(x + w * 0.04, y + h * 0.96); g.lineTo(px + 0.6 * S.u, py); g.closePath(); g.fill();
  const R = rng(`motes:${Math.floor(d / 2)}`);
  g.fillStyle = rgba(PAL.paper, 0.55);
  for (let i = 0; i < 14; i++) {
    const t = R(), sx = lerp(px, x + w * (0.1 + 0.8 * R()), t), sy = lerp(py, y + h * (0.1 + 0.8 * R()), t);
    g.fill(circle(sx, sy, (0.1 + R() * 0.16) * S.u));
  }
  g.restore();
}

// ---------------------------------------------------------------- the town

/** A house of flat shapes: the walls and the roof laid off a thin line drawing, a door, windows. */
export function house(g, x, y, w, h, S, { wall = PAL.coral, roof = PAL.navy, tilt = 0.12, door = PAL.teal } = {}) {
  const { reg, u } = S, lw = LW(S), rh = h * 0.55;
  print(g, poly([[x, y], [x, y - h], [x + w, y - h - w * tilt], [x + w, y]]), { f: wall, lw, reg });
  print(g, poly([[x - w * 0.08, y - h + w * 0.01], [x + w * 0.34, y - h - rh], [x + w * 1.1, y - h - w * tilt * 1.1 - rh * 0.25], [x + w * 1.08, y - h - w * tilt + w * 0.02]]), { f: roof, lw, reg });
  // Print the eave and a single angled shadow plane on the wall.
  g.fillStyle = mix(wall,PAL.navy,.26);
  g.fill(poly([[x,y-h],[x+w,y-h-w*tilt],[x+w,y],[x+w*.85,y],[x+w*.87,y-h*.85-w*tilt],[x,y-h*.93]]));
  print(g, rect(x + w * 0.16, y - h * 0.48, w * 0.2, h * 0.48), { f: door, lw, reg });
  print(g, circle(x+w*.3,y-h*.21,w*.022), { f:PAL.mustard,lw:lw*.8,reg });
  print(g,poly([[x+w*.085,y-h*.46],[x+w*.39,y-h*.51],[x+w*.41,y-h*.44],[x+w*.1,y-h*.41]]),{ f:PAL.paper,lw,reg });
  for (const [wx, wy] of [[0.55, 0.7], [0.55, 0.38]]) {
    if (wy < 0.5 && w < 9 * u) continue;
    print(g, rect(x + w * wx, y - h * wy - h * 0.06, w * 0.24, h * 0.2), { f: PAL.paper, lw, reg });
    const sillY = y + h*(.14-wy);
    g.fillStyle = mix(roof,PAL.paper,.61);
    g.fill(poly([[x+w*wx,sillY],[x+w*(wx+.23),sillY-.18*h],[x+w*(wx+.23),sillY]]));
    line(g,poly([[x+w*(wx-.035),sillY],[x+w*(wx+.28),sillY]],false),lw*1.6);
    line(g, poly([[x + w * (wx + 0.12), y - h * wy - h * 0.06], [x + w * (wx + 0.12), y - h * wy + h * 0.14]], false), lw * 0.8);
  }
  // a chimney
  print(g, rect(x + w * 0.66, y - h - rh * 0.62 - w * tilt * 0.6, w * 0.1, rh * 0.3), { f: shade(wall, 0.25), lw, reg });
}
/**
 * The town plate: a sky of flat colour with a sun laid off its circle, hills, a row of houses and
 * trees on a level street drawn in tilted perspective. `parts`: { ground (px), houses [[x, w, h,
 * wall, roof]], trees [[x, s, kind]], sun [x, y, r], sky }.
 */
export function town(S, parts) {
  const { W, H, u } = S, gy = parts.ground;
  return S.plate(`town:${JSON.stringify(parts)}`, W, H, (g, R) => {
    const lw = LW(S), reg = S.reg;
    field(g, rect(0, 0, W, gy), parts.sky || PAL.pink, R, { box: [0, 0, W, gy], u, angle: -5 });
    if (parts.sun) {
      const [sx, sy, sr] = parts.sun;
      field(g, circle(sx + reg[0] * 2, sy + reg[1] * 2, sr), PAL.mustard, R, { box: [sx - sr, sy - sr, 2 * sr, 2 * sr], u, angle: 20 });
      line(g, circle(sx, sy, sr), lw);
    }
    for (const [cx, cy, cw] of parts.clouds || []) cloud(g, cx, cy, cw, { reg });
    // far hills: a soft band of olive, the line only on top
    const hills = [[0, gy]];
    for (let i = 0; i <= 8; i++) hills.push([(W * i) / 8, gy - H * (0.06 + 0.05 * Math.sin(i * 1.7 + 0.5))]);
    hills.push([W, gy]);
    field(g, path(hills, true, 0.9), mix(PAL.olive, PAL.paper, 0.25), R, { box: [0, gy - H * 0.12, W, H * 0.12], u });
    for (const [x, s, kind] of parts.trees || []) (kind === 'cone' ? cone : lollipop)(g, x, gy - 0.4 * u, s, { reg, lw, f: kind === 'cone' ? PAL.teal : PAL.olive });
    for (const [x, w, h, wall, roof, tilt] of parts.houses || []) house(g, x, gy, w, h, S, { wall, roof, tilt: tilt ?? 0.12 });
    // the street: pavement, kerb, road in tilted perspective with a dashed middle
    field(g, rect(0, gy, W, H - gy), mix(PAL.sky, PAL.navy, 0.35), R, { box: [0, gy, W, H - gy], u, angle: 0, amount: 0.6 });
    print(g, rect(-2, gy, W + 4, (H - gy) * 0.26), { f: tint(PAL.mustard, 0.25), lw, reg });
    // Kerb joints follow the diagonal of the street.
    for(let i=0;i<17;i++) {
      const x = i*W/16;
      line(g,poly([[x,gy],[x+2*u,gy+(H-gy)*.26]],false),lw*.6);
    }
    g.fillStyle = PAL.paper;
    const ry = gy + (H - gy) * 0.62;
    for (let i = 0; i < 9; i++) {
      const x0 = -W * 0.05 + i * W * 0.14;
      g.fill(poly([[x0, ry], [x0 + W * 0.07, ry - (H - gy) * 0.02], [x0 + W * 0.075, ry + (H - gy) * 0.04], [x0 + W * 0.005, ry + (H - gy) * 0.06]]));
    }
  });
}
/**
 * A boomerang sign on a slanted pole, a starburst on top: the period's road sign. The panel is
 * [x, y, w, h] (where the name goes), `lean` slants the pole; lamps round the panel blink on threes.
 */
export function googie(g, [x, y, w, h], S, time, { pole = 0, foot = null, f = PAL.paper, band = PAL.teal, lean = 0.08 } = {}) {
  const { u, reg } = S, lw = LW(S);
  const fy = foot ?? y + h * 3;
  const px = x + w * 0.5 + pole;
  // the pole, slanted, in two colours
  print(g, poly([[px - 1.2 * u, fy], [px - 1.0 * u + lean * (fy - y), y + h], [px + 1.0 * u + lean * (fy - y), y + h], [px + 1.2 * u, fy]]), { f: PAL.tomato, lw, reg });
  // the boomerang behind the panel, its arms out past the corners
  const bw = Math.min(w * 0.6, h * 2.2);
  print(g, boomerang(x + w * 0.1, y + h * 0.32, bw, -0.5), { f: band, lw, reg });
  // the panel
  print(g, rounded(x, y, w, h, h * 0.18), { f, lw: lw * 1.2, reg });
  g.strokeStyle = PAL.tomato; g.lineWidth = 0.5 * u; g.strokeRect(x + 0.9 * u, y + 0.9 * u, w - 1.8 * u, h - 1.8 * u);
  // the star on its own stalk off the top corner, kept inside the frame
  const sx = x + w * 0.9, sy = Math.max(y - h * 0.42, h * 0.32 + 1.2 * u);
  line(g, poly([[sx, y], [sx, sy]], false), lw * 1.6);
  starburst(g, sx, sy, h * 0.5, { n: 4, col: PAL.mustard, rot: drawingAt(time, 8) % 2 ? 0.2 : 0, print: reg, stroke: lw });
  // bulbs along the bottom, chasing on threes
  const d = drawingAt(time, 8), n = Math.max(5, Math.round(w / (4 * u)));
  for (let i = 0; i < n; i++) {
    const bx = x + (w * (i + 0.5)) / n, on = (i + d) % 3 === 0;
    print(g, circle(bx, y + h + 0.9 * u, 0.6 * u), { f: on ? PAL.mustard : shade(PAL.mustard, 0.35), lw: lw * 0.7 });
  }
}

// ---------------------------------------------------------------- the chart's pictograms

/**
 * A pictogram (isotype): a flat silhouette in `col`, `s` px tall, standing on (x, y). `kind`:
 * person, house, car, coin, tree, drop, bolt, book, heart, clock, phone.
 */
export function icon(g, kind, x, y, s, col) {
  g.save(); g.translate(x, y); g.scale(s / 10, s / 10);
  g.fillStyle = col;
  switch (kind) {
    case 'house': g.fill(poly([[-4, 0], [-4, -5.6], [0, -9.4], [4, -5.6], [4, 0], [1.2, 0], [1.2, -3], [-1.2, -3], [-1.2, 0]])); break;
    case 'car': g.fill(path([[-5, -1.2, 1], [-5, -3.6, 1], [-2.6, -4, 1], [-1.4, -6.6, 1], [2.2, -6.6, 1], [3.4, -4, 1], [5, -3.6, 1], [5, -1.2, 1]], true, 0.4)); g.fill(circle(-2.6, -1.2, 1.4)); g.fill(circle(2.8, -1.2, 1.4)); break;
    case 'coin': g.fill(oval(0, -4.6, 3.9, 4.4)); g.fillStyle = rgba('#fbf3df', 0.55); g.fill(oval(0, -4.6, 2.5, 3.0)); g.fillStyle = col; g.fill(rect(-0.5, -6.6, 1, 4)); break;
    case 'tree': g.fill(rect(-0.6, -3.5, 1.2, 3.5)); g.fill(oval(0, -6.4, 3.4, 3.6)); break;
    case 'drop': g.fill(path([[0, -9.6, 1], [3.4, -4.2], [2.8, -1], [0, 0], [-2.8, -1], [-3.4, -4.2]], true, 1)); break;
    case 'bolt': g.fill(poly([[1.6, -9.6], [-3.2, -3.8], [-0.2, -3.8], [-1.8, 0], [3.4, -5.8], [0.4, -5.8]])); break;
    case 'book': g.fill(poly([[-4.6, -1], [-4.6, -8.2], [0, -7.2], [4.6, -8.2], [4.6, -1], [0, 0]])); g.fillStyle = rgba('#fbf3df', 0.6); g.fill(rect(-0.25, -7, 0.5, 6.8)); break;
    case 'heart': g.fill(path([[0, -1, 1], [-4.2, -5], [-3.6, -8.2], [-1, -8.4], [0, -6.8, 1], [1, -8.4], [3.6, -8.2], [4.2, -5]], true, 1)); break;
    case 'phone': g.fill(path([[-2.6, 0, 1], [-2.6, -9.6, 1], [2.6, -9.6, 1], [2.6, 0, 1]], true, 0.3)); g.fillStyle = rgba('#fbf3df', 0.55); g.fill(rect(-1.8, -8.4, 3.6, 6.2)); g.fill(circle(0, -1.1, 0.55)); break;
    case 'clock': g.fill(circle(0, -4.8, 4.4)); g.strokeStyle = '#fbf3df'; g.lineWidth = 0.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -7.4); g.lineTo(0, -4.8); g.lineTo(1.8, -3.8); g.stroke(); break;
    default:
      // a person: a round head, shoulders, a body narrowing to two legs
      g.fill(circle(0, -8.4, 1.5));
      g.fill(poly([[-2.6, -6.4], [2.6, -6.4], [2.9, -3.0], [1.7, -3.0], [1.5, 0], [0.25, 0], [0, -2.6], [-0.25, 0], [-1.5, 0], [-1.7, -3.0], [-2.9, -3.0]]));
  }
  g.restore();
}
export const ICONS = ['person', 'house', 'car', 'coin', 'tree', 'drop', 'bolt', 'book', 'heart', 'clock', 'phone'];

// ---------------------------------------------------------------- stamps and marks

/**
 * A rubber stamp: a ring and a mark (`no` a cross, `yes` a tick) in one ink, a little patchy, at
 * (x, y) with radius r, turned by `rot`; `k` scales it for the slam.
 */
export function stamp(g, x, y, r, kind, { col = kind === 'no' ? PAL.tomato : PAL.teal, rot = -0.2, k = 1, seed = 'st' } = {}) {
  if (k <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
  g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = r * 0.12; g.stroke(circle(0, 0, r));
  g.lineWidth = r * 0.04; g.stroke(circle(0, 0, r * 0.82));
  g.lineWidth = r * 0.2;
  g.beginPath();
  if (kind === 'no') { g.moveTo(-r * 0.42, -r * 0.42); g.lineTo(r * 0.42, r * 0.42); g.moveTo(r * 0.42, -r * 0.42); g.lineTo(-r * 0.42, r * 0.42); }
  else { g.moveTo(-r * 0.45, r * 0.02); g.lineTo(-r * 0.12, r * 0.36); g.lineTo(r * 0.5, -r * 0.4); }
  g.stroke();
  // where the stamp did not take: specks of the card showing through
  const R = rng(seed);
  g.fillStyle = 'rgba(242,228,196,0.85)';
  for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * r * 1.05; g.fill(circle(Math.cos(a) * d, Math.sin(a) * d, r * (0.015 + R() * 0.04))); }
  g.restore();
}
/** A number in a ring for a step: the disc laid off its ring. */
export function disc(g, x, y, r, S, { f = PAL.tomato } = {}) {
  print(g, circle(x, y, r), { f, lw: LW(S) * 1.2, reg: S.reg });
}

export { kidney, boomerang, starburst, twinkle, rays, clamp, lerp, RAD };
