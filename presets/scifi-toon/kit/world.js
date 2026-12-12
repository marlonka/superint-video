/**
 * The places and things of scifi-toon, drawn in the show's way: flat colour, one shadow tone,
 * the thick ink line (it boils with everything else).
 *
 * Places are painted once per size into a plate (`S.plate`) and drawn whole: `labPlate` (a
 * garage lab: panelled wall, pegboard with tools, shelf of glowing jars, a porthole onto space,
 * a hanging lamp, a tiled floor), `planetPlate` (another world by day or night: a two-tone sky,
 * a ringed planet and moons, mesas, bulb trees and crystals, cratered ground) and `shipPlate`
 * (the bridge of a small ship: a wide window onto a nebula, riveted walls, consoles).
 *
 * Things that carry words or numbers: `monitor` (a chunky screen on legs; returns the glass for
 * the lettering), `sign` (a sun-yellow metal sign with bolts, on a post or on chains), `tag` (a
 * rounded label), `tube` and `rack` (test tubes whose liquid is a value), `button` and `console`
 * (big push buttons for steps), `gauge` (a dial for a number) and `portalView` (another world
 * seen through the portal's ring).
 */
import { PAL, path, poly, circle, oval, rounded, ink, cel, rgba, mix, shade, glow, sparkle, starfield, ring, clamp, lerp, TAU, held, drawingAt, rng } from './toon.js';

// ---------------------------------------------------------------- shared bits

/** The line width of the world at a size (thick: the show's line). */
export const lineOf = u => Math.max(2.2, 0.55 * u);

/** A bolt head. */
function bolt(g, x, y, r, lw) { ink(g, circle(x, y, r), { f: PAL.steel, lw: lw * 0.6 }); g.fillStyle = rgba(PAL.paper, 0.7); g.fill(circle(x - r * 0.3, y - r * 0.3, r * 0.3)); }

/** A wrench, a screwdriver and a coil of wire for the pegboard (size s px). */
function tool(g, kind, x, y, s, lw, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  if (kind === 'wrench') {
    const P = new Path2D();
    P.addPath(rounded(-s * 0.09, -s * 0.5, s * 0.18, s * 0.86, s * 0.08));
    P.addPath(circle(0, -s * 0.55, s * 0.2));
    ink(g, P, { f: PAL.steel, lw });
    ink(g, rounded(-s * 0.06, -s * 0.82, s * 0.12, s * 0.22, s * 0.04), { f: mix(PAL.tang, PAL.violet, 0.15), lw: lw * 0.8 });
  } else if (kind === 'driver') {
    ink(g, rounded(-s * 0.11, -s * 0.5, s * 0.22, s * 0.42, s * 0.1), { f: PAL.magenta, lw });
    ink(g, rounded(-s * 0.035, -s * 0.08, s * 0.07, s * 0.58, s * 0.03), { f: PAL.steel, lw: lw * 0.8 });
  } else {
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 2.4;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, -s * 0.05 * i, s * 0.3, s * 0.22, 0, 0, TAU); g.stroke(); }
    g.strokeStyle = PAL.cyan; g.lineWidth = lw * 1.1;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, -s * 0.05 * i, s * 0.3, s * 0.22, 0, 0, TAU); g.stroke(); }
  }
  g.restore();
}

/** A ringed planet: body colour, ring colour, radius r (the far half of the ring behind it). */
export function planet(g, x, y, r, { body = PAL.grape, band = PAL.lilac, ringCol = PAL.cyan, lw = 3, tilt = -0.32 } = {}) {
  g.save(); g.translate(x, y); g.rotate(tilt);
  g.strokeStyle = PAL.ink; g.lineWidth = r * 0.16 + 2 * lw;
  g.beginPath(); g.ellipse(0, 0, r * 1.75, r * 0.42, 0, Math.PI, TAU); g.stroke();
  g.strokeStyle = ringCol; g.lineWidth = r * 0.16; g.stroke();
  const B = circle(0, 0, r);
  cel(g, B, { f: body, s: shade(body, 0.28), so: [-r * 0.22, -r * 0.18], lw });
  g.save(); g.clip(B);
  g.fillStyle = rgba(band, 0.55);
  g.fill(oval(0, -r * 0.35, r * 1.2, r * 0.12)); g.fill(oval(0, r * 0.15, r * 1.2, r * 0.09));
  g.restore();
  ink(g, B, { l: PAL.ink, lw });
  g.strokeStyle = PAL.ink; g.lineWidth = r * 0.16 + 2 * lw;
  g.beginPath(); g.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI); g.stroke();
  g.strokeStyle = ringCol; g.lineWidth = r * 0.16; g.stroke();
  g.strokeStyle = rgba(PAL.paper, 0.55); g.lineWidth = r * 0.04;
  g.beginPath(); g.ellipse(0, 0, r * 1.68, r * 0.37, 0, 0.3, Math.PI - 0.3); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------- the lab

/** Where the lab's floor starts (the wall's foot), as a fraction of the height. */
export const labFloor = S => (S.F.tall ? 0.8 : S.F.square ? 0.78 : 0.79);

/**
 * Where the lab's wall things hang by default, per format (px): the porthole [x, y, r], the
 * pegboard [x, y, w, h], the shelf of jars [x, y, w] (null = none). A block passes its own when
 * its cast or its big prop would stand in front of them: nothing busy behind a head.
 */
export function labDecor(S) {
  const { W, H, F, u } = S;
  if (F.tall) return { port: [0.5 * W, 0.47 * H, 7 * u], peg: null, shelf: null };
  if (F.square) return { port: [0.5 * W, 0.54 * H, 5.5 * u], peg: null, shelf: null };
  return { port: [0.87 * W, 0.2 * H, 8.5 * u], peg: [0.03 * W, 0.1 * H, 0.21 * W, 0.17 * H], shelf: null };
}

/** The pegboard with a wrench, a screwdriver and a coil hanging along its top. */
function pegboard(g, bx, by, bw, bh, u, lw) {
  ink(g, rounded(bx, by, bw, bh, 1.2 * u), { f: mix(PAL.tang, PAL.sun, 0.25), lw });
  g.fillStyle = shade(mix(PAL.tang, PAL.sun, 0.25), 0.4);
  for (let x = bx + 2 * u; x < bx + bw - u; x += 2.6 * u) for (let y = by + 2 * u; y < by + bh - u; y += 2.6 * u) g.fill(circle(x, y, 0.32 * u));
  const ts = Math.min(bw * 0.3, bh * 0.62), ty = by + bh * 0.58;
  tool(g, 'wrench', bx + bw * 0.2, ty, ts, lw * 0.8, -0.25);
  tool(g, 'driver', bx + bw * 0.48, ty, ts, lw * 0.8, 0.15);
  tool(g, 'coil', bx + bw * 0.77, ty, ts * 0.8, lw * 0.8);
}
/** A shelf with four jars of something glowing, from x to x + w at y. */
export function shelf(g, sx, sy, sw, u, lw = lineOf(u)) {
  const cols = [PAL.magenta, PAL.cyan, PAL.sun, PAL.mint];
  for (let i = 0; i < 4; i++) {
    const jw = sw * 0.17, jh = jw * (1.2 + 0.25 * (i % 2)), jx = sx + sw * (0.06 + i * 0.235);
    const jar = rounded(jx, sy - jh, jw, jh, jw * 0.25);
    ink(g, jar, { f: rgba(PAL.paper, 0.35), lw: lw * 0.8 });
    g.save(); g.clip(jar); g.fillStyle = cols[i]; g.fillRect(jx, sy - jh * (0.45 + 0.15 * (i % 3)), jw, jh); g.restore();
    ink(g, jar, { l: PAL.ink, lw: lw * 0.8 });
    ink(g, rounded(jx - jw * 0.06, sy - jh - jw * 0.22, jw * 1.12, jw * 0.26, jw * 0.08), { f: PAL.slate, lw: lw * 0.7 });
    g.fillStyle = rgba(PAL.paper, 0.6); g.fillRect(jx + jw * 0.18, sy - jh * 0.85, jw * 0.12, jh * 0.5);
  }
  ink(g, rounded(sx - 1 * u, sy, sw + 2 * u, 1.6 * u, 0.4 * u), { f: mix(PAL.tang, PAL.violet, 0.35), lw });
}

/** The garage lab, painted once per size and set of wall things (`decor`, see labDecor()). */
export function labPlate(S, decor = labDecor(S)) {
  const { W, H, F, u } = S;
  const key = 'lab:' + JSON.stringify(decor, (k, v) => (typeof v === 'number' ? Math.round(v) : v));
  return S.plate(key, W, H, (g, R) => {
    const lw = lineOf(u), fy = labFloor(S) * H;
    const wall = mix(PAL.violet, PAL.grape, 0.45);
    g.fillStyle = wall; g.fillRect(0, 0, W, fy);
    // wall panels with seams and rivets
    const pw = (F.tall ? 26 : 22) * u;
    g.fillStyle = rgba(PAL.lilac, 0.12);
    for (let x = 0, i = 0; x < W; x += pw, i++) if (i % 2) g.fillRect(x, 0, pw, fy);
    g.strokeStyle = shade(wall, 0.3); g.lineWidth = lw * 0.7;
    for (let x = pw; x < W; x += pw) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, fy); g.stroke(); }
    // a pipe along the ceiling
    const py = (F.tall ? 5 : 6) * u;
    ink(g, rounded(-2 * u, py - 1.6 * u, W + 4 * u, 3.2 * u, 1.6 * u), { f: PAL.steel, lw });
    g.fillStyle = rgba(PAL.paper, 0.45); g.fillRect(0, py - 1.0 * u, W, 0.5 * u);
    for (let x = pw * 0.5; x < W; x += pw) ink(g, rounded(x - 1.1 * u, py - 2.1 * u, 2.2 * u, 4.2 * u, 0.6 * u), { f: PAL.slate, lw: lw * 0.8 });
    // the porthole onto space, with a ringed planet in it
    if (decor.port) {
      const [hx, hy, hr] = decor.port;
      ink(g, circle(hx, hy, hr + 2.2 * u), { f: PAL.steel, lw });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; bolt(g, hx + Math.cos(a) * (hr + 1.1 * u), hy + Math.sin(a) * (hr + 1.1 * u), 0.5 * u, lw); }
      const glass = circle(hx, hy, hr);
      g.save(); g.clip(glass);
      g.fillStyle = PAL.night; g.fillRect(hx - hr, hy - hr, 2 * hr, 2 * hr);
      starfield(g, hx - hr, hy - hr, 2 * hr, 2 * hr, R, { n: 40, u });
      planet(g, hx + hr * 0.15, hy + hr * 0.2, hr * 0.36, { lw: lw * 0.8 });
      g.fillStyle = rgba(PAL.paper, 0.18); g.fill(poly([[hx - hr, hy - hr * 0.2], [hx - hr * 0.2, hy - hr], [hx + hr * 0.1, hy - hr], [hx - hr, hy + hr * 0.1]]));
      g.restore();
      ink(g, glass, { l: PAL.ink, lw });
    }
    if (decor.peg) pegboard(g, ...decor.peg, u, lw);
    if (decor.shelf) shelf(g, ...decor.shelf, u, lw);
    // the floor: tiles in perspective
    const floor = mix(PAL.violet, PAL.night, 0.45);
    g.fillStyle = floor; g.fillRect(0, fy, W, H - fy);
    g.fillStyle = shade(wall, 0.35); g.fillRect(0, fy - 1.2 * u, W, 1.2 * u);
    g.strokeStyle = PAL.ink; g.lineWidth = lw; g.beginPath(); g.moveTo(0, fy - 1.2 * u); g.lineTo(W, fy - 1.2 * u); g.moveTo(0, fy); g.lineTo(W, fy); g.stroke();
    g.strokeStyle = rgba(PAL.lilac, 0.22); g.lineWidth = lw * 0.6;
    for (let i = 1; i < 5; i++) { const y = fy + (H - fy) * (i / 5) ** 1.4; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let i = -10; i <= 10; i++) { const x0 = W / 2 + i * 9 * u, x1 = W / 2 + i * 16 * u; g.beginPath(); g.moveTo(x0, fy); g.lineTo(x1, H); g.stroke(); }
  });
}
/** The lab's lamp hanging from the ceiling, with its light (drawn every frame: it sways). */
export function lamp(g, S, x, time, { len = 14 } = {}) {
  const { u } = S, lw = lineOf(u), a = Math.sin(held(time, 12) * 1.6) * 0.05;
  const y0 = 0, y1 = len * u;
  const bx = x + Math.sin(a) * y1, by = Math.cos(a) * y1;
  g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(x, y0); g.lineTo(bx, by); g.stroke();
  glow(g, bx, by + 3 * u, 22 * u, PAL.sun, 0.55);
  g.save(); g.translate(bx, by); g.rotate(-a);
  ink(g, path([[-1.2 * u, 0, 1], [1.2 * u, 0, 1], [5.5 * u, 4.6 * u, 1], [-5.5 * u, 4.6 * u, 1]], true, 0.6), { f: PAL.magenta, lw });
  ink(g, oval(0, 4.9 * u, 2.2 * u, 1.1 * u), { f: PAL.sun, lw: lw * 0.8 });
  g.restore();
}

/** A workbench: a thick top from x to x + w at y, two legs down to the floor `ground`. */
export function bench(g, x, y, w, { u, ground }) {
  const lw = lineOf(u), top = 3.2 * u;
  for (const f of [0.08, 0.92]) ink(g, rounded(x + w * f - 1.4 * u, y + top - u, 2.8 * u, ground - y - top + u, 0.6 * u), { f: PAL.slate, lw });
  ink(g, rounded(x + w * 0.06, y + (ground - y) * 0.62, w * 0.88, 1.6 * u, 0.6 * u), { f: PAL.slate, lw: lw * 0.8 });
  cel(g, rounded(x, y, w, top, 1 * u), { f: mix(PAL.tang, PAL.violet, 0.3), s: shade(mix(PAL.tang, PAL.violet, 0.3), 0.25), so: [0, -1.2 * u], lw });
}
/** The bracket that holds a screen on the wall: two arms from the top edge up to the ceiling pipe. */
export function bracket(g, x, y, w, { u }) {
  const lw = lineOf(u);
  for (const f of [0.25, 0.75]) ink(g, rounded(x + w * f - 0.9 * u, -2 * u, 1.8 * u, y + 3 * u, 0.6 * u), { f: PAL.slate, lw });
}

// ---------------------------------------------------------------- another world

/** The horizon of the planet (fraction of the height). */
export const planetHorizon = S => (S.F.tall ? 0.66 : S.F.square ? 0.64 : 0.62);

/** Another world, by day (a magenta-to-sun sky) or by night (deep violet, stars), painted once. */
export function planetPlate(S, { night = false, key = 'planet' } = {}) {
  const { W, H, F, u } = S;
  return S.plate(`${key}:${night ? 'n' : 'd'}`, W, H, (g, R) => {
    const lw = lineOf(u), hy = planetHorizon(S) * H;
    const sky = g.createLinearGradient(0, 0, 0, hy);
    if (night) { sky.addColorStop(0, PAL.night); sky.addColorStop(0.7, mix(PAL.night, PAL.violet, 0.6)); sky.addColorStop(1, mix(PAL.violet, PAL.magenta, 0.35)); }
    else { sky.addColorStop(0, mix(PAL.magenta, PAL.violet, 0.25)); sky.addColorStop(0.6, mix(PAL.magenta, PAL.tang, 0.55)); sky.addColorStop(1, mix(PAL.sun, PAL.tang, 0.3)); }
    g.fillStyle = sky; g.fillRect(0, 0, W, hy + 2);
    if (night) starfield(g, 0, 0, W, hy * 0.9, R, { n: Math.round(W * H / (u * u * 40)), u });
    // the big ringed planet and two moons
    const pp = F.tall ? [0.24 * W, 0.15 * H, 15 * u] : F.square ? [0.22 * W, 0.2 * H, 13 * u] : [0.1 * W, 0.15 * H, 10 * u];
    planet(g, pp[0], pp[1], pp[2], { body: night ? PAL.teal : PAL.grape, band: night ? PAL.mint : PAL.lilac, ringCol: night ? PAL.pink : PAL.cyan, lw });
    const mp = F.tall ? [[0.8 * W, 0.08 * H, 4 * u], [0.66 * W, 0.15 * H, 2.2 * u]] : F.square ? [[0.62 * W, 0.12 * H, 4.2 * u], [0.72 * W, 0.2 * H, 2.4 * u]] : [[0.37 * W, 0.09 * H, 3.8 * u], [0.3 * W, 0.19 * H, 2.1 * u]];
    for (const [mx, my, mr] of mp) {
      const M = circle(mx, my, mr);
      cel(g, M, { f: mix(PAL.paper, PAL.pink, 0.25), s: mix(PAL.pink, PAL.lilac, 0.5), so: [-mr * 0.3, -mr * 0.25], lw });
      g.fillStyle = rgba(PAL.lilac, 0.7); g.fill(circle(mx + mr * 0.25, my + mr * 0.15, mr * 0.22)); g.fill(circle(mx - mr * 0.3, my - mr * 0.1, mr * 0.14));
    }
    // mesas far away, then rounded hills
    const far = night ? mix(PAL.violet, PAL.night, 0.35) : mix(PAL.magenta, PAL.violet, 0.45);
    const mesas = [];
    let x = -5 * u;
    mesas.push([x, hy]);
    while (x < W + 10 * u) {
      const w = (8 + R() * 14) * u, h = (5 + R() * 10) * u;
      mesas.push([x + 1.5 * u, hy - h, 1], [x + w - 1.5 * u, hy - h, 1], [x + w, hy - h * 0.15]);
      x += w + R() * 6 * u;
    }
    mesas.push([W + 10 * u, hy, 1], [-5 * u, hy, 1]);
    const mesaPath = path(mesas, true, .4);
    ink(g, mesaPath, { f: far, lw: lw * .8 });
    // Sun-facing rock ledges stay inside the silhouette. Narrow vertical
    // planes pick out the pillars, with two strata crossing the whole range.
    g.save(); g.clip(mesaPath);
    for (let j = 1; j + 2 < mesas.length; j += 3) {
      const [x0, top] = mesas[j], x1 = mesas[j+1][0], w = x1-x0;
      g.fillStyle = rgba(PAL.navy,.21);
      g.fill(poly([[x1-.29*w,top],[x1,top],[x1+2*u,hy],[x1-.38*w,hy]]));
      g.fillStyle = rgba(PAL.sun,night ? .09 : .4);
      g.fill(poly([[x0-u,top],[x1,top],[x0+.2*w,top+.87*u],[x0,hy],[x0-1.6*u,hy]]));
    }
    for (const height of [3.8,5.6]) g.fillRect(0,hy-height*u,W,.4*u);
    g.restore();
    const hillC = night ? mix(PAL.violet, PAL.navy, 0.3) : mix(PAL.violet, PAL.grape, 0.5);
    const hills = [[-5 * u, hy + 2 * u]];
    for (let i = 0; i <= 6; i++) hills.push([(i / 6) * W, hy - (1.5 + 2.5 * Math.sin(i * 1.9 + 0.6)) * u]);
    hills.push([W + 5 * u, hy + 2 * u], [W + 5 * u, H + 5 * u, 1], [-5 * u, H + 5 * u, 1]);
    ink(g, path(hills, true, 1), { f: hillC, lw });
    // the ground with craters
    const ground = night ? mix(PAL.violet, PAL.night, 0.25) : mix(PAL.violet, PAL.magenta, 0.25);
    const gp = [[-5 * u, hy + 3 * u]];
    for (let i = 0; i <= 5; i++) gp.push([(i / 5) * W, hy + (2.5 + 1.2 * Math.sin(i * 2.3)) * u]);
    gp.push([W + 5 * u, hy + 3 * u], [W + 5 * u, H + 5 * u, 1], [-5 * u, H + 5 * u, 1]);
    ink(g, path(gp, true, 1), { f: ground, lw });
    for (let i = 0; i < 9; i++) {
      const cx = R() * W, cy = hy + (5 + R() * (H - hy) / u * 0.85) * u, cr = (1.6 + R() * 3.2) * u * (0.6 + 0.6 * (cy - hy) / (H - hy));
      ink(g, oval(cx, cy, cr, cr * 0.38), { f: shade(ground, 0.25), lw: lw * 0.7 });
      g.fillStyle = rgba(PAL.lilac, 0.25); g.fill(oval(cx + cr * 0.1, cy + cr * 0.12, cr * 0.75, cr * 0.2));
    }
    // Broken seams in the ground spread out towards the lower edge.
    for (let i=0;i<42;i++) {
      const depth = ((i*11)%43)/43, r = (.47+1.6*depth)*u;
      const x = ((i*17)%43)/43*W, y = hy+6*u+depth*(H-hy-6*u);
      g.fillStyle = rgba(PAL.navy,.3);
      g.fill(oval(x,y,r,.21*r)); g.fill(oval(x+1.6*r,y+.26*r,.23*r,.14*r));
      g.fillStyle = rgba(PAL.pink,.28);
      g.fill(oval(x-.3*r,y-.25*r,.66*r,.105*r));
    }
    // crystals and bulb trees on the hills
    const trees = F.wide ? [[0.05, 1.0], [0.37, 0.7], [0.95, 1.05]] : F.tall ? [[0.72, 0.85], [0.94, 1.0]] : [[0.76, 0.85], [0.95, 0.9]];
    for (const [tx, s] of trees) bulbTree(g, tx * W, hy + 1.5 * u, s * (F.wide ? 1 : 1.15) * u, lw, night);
    const crys = F.wide ? [[0.42, 0.8], [0.6, 1], [0.78, 0.7]] : [[0.35, 0.8], [0.62, 0.9]];
    for (const [cxx, s] of crys) crystal(g, cxx * W, hy + 2.2 * u, s * u, lw, night);
  });
}
/** A tree of another world: a bendy stem and a spotted bulb on top. */
function bulbTree(g, x, y, s, lw, night) {
  const top = [x + 3 * s, y - 20 * s];
  g.lineCap = 'round';
  g.strokeStyle = PAL.ink; g.lineWidth = 2.4 * s + 2 * lw;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 3 * s, y - 11 * s, top[0], top[1]); g.stroke();
  g.strokeStyle = night ? PAL.teal : PAL.mint; g.lineWidth = 2.4 * s; g.stroke();
  const B = path([[top[0] - 6 * s, top[1] + 1.5 * s], [top[0] - 5 * s, top[1] - 6 * s], [top[0] + 1 * s, top[1] - 8.5 * s], [top[0] + 6.5 * s, top[1] - 4 * s], [top[0] + 6 * s, top[1] + 2 * s], [top[0], top[1] + 3 * s]], true, 1);
  const c = night ? PAL.cyan : PAL.pink;
  cel(g, B, { f: c, s: shade(c, 0.3), so: [-1.6 * s, -1.2 * s], lw });
  g.fillStyle = night ? PAL.paper : PAL.magenta;
  for (const [dx, dy, r] of [[-2.5, -3, 1.1], [1.5, -5, 0.9], [3, -0.5, 1.0], [-1, 0.5, 0.7]]) g.fill(circle(top[0] + dx * s, top[1] + dy * s, r * s));
  if (night) glow(g, top[0], top[1] - 2 * s, 16 * s, PAL.cyan, 0.5);
}
/** A cluster of crystals. */
function crystal(g, x, y, s, lw, night) {
  const c = night ? PAL.mint : PAL.cyan;
  for (const [dx, h, w, a] of [[-3, 9, 2.4, -0.3], [0, 13, 3, 0.05], [3.2, 7.5, 2.2, 0.35]]) {
    g.save(); g.translate(x + dx * s, y); g.rotate(a);
    const P = poly([[-w * s, 0], [-w * s, -h * s * 0.75], [0, -h * s], [w * s, -h * s * 0.75], [w * s, 0]]);
    cel(g, P, { f: c, s: shade(c, .3), so: [-w * s * .9, 0], lw });
    const half = w*s, top = -h*s;
    g.fillStyle = rgba(PAL.paper,.79);
    g.fill(poly([[-half,top*.75],[0,top],[half,top*.75],[-half*.23,top*.65]]));
    g.fillStyle = rgba(PAL.paper,.43);
    g.fill(poly([[-half*.23,top*.65],[0,top*.66],[0,0],[-half*.28,0]]));
    g.fillStyle = rgba(PAL.navy,.18);
    g.fill(poly([[0,top*.65],[half,top*.75],[0,top*.35]]));
    g.restore();
  }
  if (night) glow(g, x, y - 6 * s, 14 * s, PAL.mint, 0.5);
}

// ---------------------------------------------------------------- the ship

/** The window of the ship's bridge (x, y, w, h). */
export function shipWindow(S, win = null) {
  const { W, H, F } = S;
  if (win) return win;
  return F.tall ? [0.06 * W, 0.08 * H, 0.88 * W, 0.4 * H] : F.square ? [0.07 * W, 0.08 * H, 0.86 * W, 0.46 * H] : [0.08 * W, 0.08 * H, 0.84 * W, 0.5 * H];
}
/**
 * The bridge of a small ship: riveted walls, a wide window onto a nebula and a planet, a deck.
 * `planet` [fx, fy, fr] places the planet in the window (fractions of it; null = none); `win`
 * [x, y, w, h] gives a block its own window (a taller one keeps heads against the stars) and
 * `deck` its own deck line in px; `struts` the window's mullions as fractions of its width.
 */
export function shipPlate(S, { planet: pl = [S.F.tall ? 0.72 : 0.78, 0.62, 0.2], win = null, deck: dk = null, struts = [1 / 3, 2 / 3] } = {}) {
  const { W, H, F, u } = S;
  const wk = win ? win.map(v => Math.round(v)).join(',') : '-';
  return S.plate(`ship:${pl ? pl.join(',') : '-'}:${wk}:${dk ? Math.round(dk) : '-'}:${struts.map(f => f.toFixed(3)).join(',')}`, W, H, (g, R) => {
    const lw = lineOf(u);
    const wall = mix(PAL.navy, PAL.violet, 0.3);
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    g.strokeStyle = shade(wall, 0.3); g.lineWidth = lw * 0.7;
    for (let y = 12 * u; y < H; y += 18 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = rgba(PAL.lilac, 0.3);
    for (let y = 12 * u; y < H; y += 18 * u) for (let x = 3 * u; x < W; x += 6 * u) g.fill(circle(x, y + 1.6 * u, 0.35 * u));
    const [wx, wy, ww, wh] = shipWindow(S, win), wr = 6 * u;
    ink(g, rounded(wx - 2.4 * u, wy - 2.4 * u, ww + 4.8 * u, wh + 4.8 * u, wr + 2 * u), { f: PAL.steel, lw });
    const glass = rounded(wx, wy, ww, wh, wr);
    g.save(); g.clip(glass);
    const sp = g.createLinearGradient(0, wy, 0, wy + wh);
    sp.addColorStop(0, PAL.night); sp.addColorStop(1, mix(PAL.night, PAL.violet, 0.5));
    g.fillStyle = sp; g.fillRect(wx, wy, ww, wh);
    // a nebula: soft blobs of magenta and cyan
    for (let i = 0; i < 7; i++) {
      const nx = wx + ww * (0.2 + R() * 0.6), ny = wy + wh * (0.25 + R() * 0.5), nr = (8 + R() * 12) * u, c = i % 2 ? PAL.magenta : PAL.cyan;
      const G = g.createRadialGradient(nx, ny, 0, nx, ny, nr); G.addColorStop(0, rgba(c, 0.32)); G.addColorStop(1, rgba(c, 0));
      g.fillStyle = G; g.fillRect(nx - nr, ny - nr, 2 * nr, 2 * nr);
    }
    starfield(g, wx, wy, ww, wh, R, { n: Math.round(ww * wh / (u * u * 30)), u });
    if (pl) planet(g, wx + ww * pl[0], wy + wh * pl[1], Math.min(ww, wh) * pl[2], { body: PAL.tang, band: PAL.sun, ringCol: PAL.lilac, lw });
    g.fillStyle = rgba(PAL.paper, 0.1); g.fill(poly([[wx, wy + wh * 0.55], [wx + ww * 0.3, wy], [wx + ww * 0.42, wy], [wx, wy + wh * 0.85]]));
    g.restore();
    ink(g, glass, { l: PAL.ink, lw });
    // struts across the window
    for (const f of struts) ink(g, rounded(wx + ww * f - 0.9 * u, wy - 0.5 * u, 1.8 * u, wh + u, 0.6 * u), { f: PAL.steel, lw: lw * 0.8 });
    // the deck
    const dy = dk || wy + wh + (F.tall ? 30 : 16) * u;
    const deck = mix(PAL.navy, PAL.night, 0.35);
    g.fillStyle = deck; g.fillRect(0, dy, W, H - dy);
    g.strokeStyle = PAL.ink; g.lineWidth = lw; g.beginPath(); g.moveTo(0, dy); g.lineTo(W, dy); g.stroke();
    g.strokeStyle = rgba(PAL.cyan, 0.25); g.lineWidth = lw * 0.6;
    for (let i = 1; i < 4; i++) { const y = dy + (H - dy) * (i / 4) ** 1.3; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  });
}
/** The deck line of the ship (where feet stand), px. */
export function shipDeck(S, win = null) { const [, wy, , wh] = shipWindow(S, win); return wy + wh + (S.F.tall ? 30 : 16) * S.u; }

// ---------------------------------------------------------------- things that carry words

/**
 * A chunky screen on two stubby legs: a tangerine housing, a steel bezel, the dark glass with a
 * faint scan glow, two knobs and an aerial. `on` 0–1 switches the glass on (a line that opens).
 * Returns the glass [x, y, w, h] for the lettering (`measure` only returns it, drawing nothing).
 */
export function monitor(g, x, y, w, h, { u, on = 1, time = 0, legs = true, housing = PAL.tang, measure = false, slim = false, aerial = true } = {}) {
  const lw = lineOf(u), pad = Math.min(w, h) * 0.09, knobs = Math.min(w, h) * 0.13;
  const foot = slim ? pad + knobs * 0.9 : pad, side = slim ? 0 : knobs * 1.6;
  if (measure || !g) return [x + pad, y + pad, w - 2 * pad - side, h - pad - foot];
  if (legs) for (const s of [0.2, 0.8]) ink(g, rounded(x + w * s - 1.2 * u, y + h - u, 2.4 * u, 5 * u, 0.8 * u), { f: PAL.slate, lw });
  // the aerial
  if (aerial) {
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + w * 0.72, y); g.lineTo(x + w * 0.8, y - 6 * u); g.stroke();
    ink(g, circle(x + w * 0.8, y - 6.5 * u, 1.1 * u), { f: drawingAt(time, 4) % 2 ? PAL.magenta : PAL.pink, lw: lw * 0.7 });
  }
  const box = rounded(x, y, w, h, 3 * u);
  cel(g, box, { f: housing, s: shade(housing, 0.22), so: [-1.4 * u, -1.4 * u], lw });
  const sx = x + pad, sy = y + pad, sw = w - 2 * pad - side, sh = h - pad - foot;
  ink(g, rounded(sx - 0.8 * u, sy - 0.8 * u, sw + 1.6 * u, sh + 1.6 * u, 2.4 * u), { f: PAL.steel, lw: lw * 0.8 });
  const glass = rounded(sx, sy, sw, sh, 1.8 * u);
  g.fillStyle = PAL.screen; g.fill(glass);
  if (on > 0) {
    g.save(); g.clip(glass);
    const oh = sh * clamp(on), oy = sy + (sh - oh) / 2;
    const G = g.createRadialGradient(sx + sw / 2, sy + sh / 2, 0, sx + sw / 2, sy + sh / 2, Math.max(sw, sh) * 0.7);
    G.addColorStop(0, mix(PAL.screen, PAL.teal, 0.45)); G.addColorStop(1, mix(PAL.screen, PAL.teal, 0.12));
    g.fillStyle = G; g.fillRect(sx, oy, sw, oh);
    g.fillStyle = rgba(PAL.cyan, 0.06);
    for (let yy = oy; yy < oy + oh; yy += 0.8 * u) g.fillRect(sx, yy, sw, 0.35 * u);
    if (on < 1) { g.fillStyle = rgba(PAL.paper, 0.8); g.fillRect(sx, sy + sh / 2 - 0.3 * u, sw, 0.6 * u); }
    g.restore();
  }
  g.fillStyle = rgba(PAL.paper, 0.12); g.fill(poly([[sx, sy + sh * 0.4], [sx + sw * 0.22, sy], [sx + sw * 0.32, sy], [sx, sy + sh * 0.62]]));
  ink(g, glass, { l: PAL.ink, lw: lw * 0.9 });
  // knobs: down the side, or along the foot of a slim one
  if (slim) {
    const ky = y + h - foot / 2 - pad * 0.15;
    for (const f of [0.78, 0.9]) {
      ink(g, circle(x + w * f, ky, knobs * 0.3), { f: PAL.sun, lw: lw * 0.7 });
      g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.5; g.beginPath(); g.moveTo(x + w * f, ky); g.lineTo(x + w * f + knobs * 0.18, ky - knobs * 0.18); g.stroke();
    }
    ink(g, rounded(x + w * 0.1, ky - knobs * 0.14, w * 0.22, knobs * 0.28, knobs * 0.1), { f: PAL.screen, lw: lw * 0.6 });
    return [sx, sy, sw, sh];
  }
  const kx = x + w - pad - knobs * 0.75;
  for (const f of [0.3, 0.62]) {
    ink(g, circle(kx, y + h * f, knobs * 0.42), { f: PAL.sun, lw: lw * 0.8 });
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.6; g.beginPath(); g.moveTo(kx, y + h * f); g.lineTo(kx + knobs * 0.25, y + h * f - knobs * 0.25); g.stroke();
  }
  ink(g, rounded(kx - knobs * 0.4, y + h * 0.82, knobs * 0.8, knobs * 0.35, knobs * 0.1), { f: PAL.screen, lw: lw * 0.6 });
  return [sx, sy, sw, sh];
}

/**
 * A sun-yellow metal sign with bolts in the corners and a hazard band along the bottom; `post`
 * stands it on a steel pole down to `ground` (at `postAt` of its width), `chains` hangs it from above.
 */
export function sign(g, x, y, w, h, { u, post = false, postAt = 0.5, ground = 0, chains = false, col = PAL.sun, hazard = true } = {}) {
  const lw = lineOf(u);
  if (post) ink(g, rounded(x + w * postAt - 1.3 * u, y + h * 0.5, 2.6 * u, ground - y - h * 0.5, 0.8 * u), { f: PAL.steel, lw });
  if (chains) {
    g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.7;
    for (const f of [0.2, 0.8]) { g.setLineDash([1.2 * u, 0.8 * u]); g.beginPath(); g.moveTo(x + w * f, y + u); g.lineTo(x + w * f, y - 60 * u); g.stroke(); }
    g.setLineDash([]);
  }
  const B = rounded(x, y, w, h, 2 * u);
  cel(g, B, { f: col, s: shade(col, 0.2), so: [-1.2 * u, -1.2 * u], lw });
  if (hazard) {
    const hb = Math.min(2.4 * u, h * 0.14);
    g.save(); g.clip(B);
    g.fillStyle = PAL.ink; g.fillRect(x, y + h - hb, w, hb);
    g.fillStyle = col;
    for (let sx = x - hb; sx < x + w + hb; sx += hb * 1.6) g.fill(poly([[sx, y + h], [sx + hb * 0.8, y + h], [sx + hb * 1.6, y + h - hb], [sx + hb * 0.8, y + h - hb]]));
    g.restore();
    ink(g, B, { l: PAL.ink, lw });
  }
  for (const [bx, by] of [[x + 1.6 * u, y + 1.6 * u], [x + w - 1.6 * u, y + 1.6 * u]]) bolt(g, bx, by, 0.55 * u, lw);
}
/** A rounded label (for kickers and names): fill `f`, the thick line. */
export function tag(g, x, y, w, h, { u, f = PAL.magenta } = {}) {
  cel(g, rounded(x, y, w, h, h / 2), { f, s: shade(f, 0.2), so: [-0.8 * u, -0.8 * u], lw: lineOf(u) });
}

/**
 * A test tube standing in a rack: glass from `top` to `bottom` at cx, radius r, filled with `col`
 * to `level` (0–1), bubbles rising on twos, a cork on top. `lit` makes it glow.
 */
export function tube(g, cx, top, bottom, r, level, { u, col = PAL.cyan, time = 0, seed = 't', lit = false } = {}) {
  const lw = lineOf(u);
  const P = new Path2D();
  P.moveTo(cx - r, top); P.lineTo(cx - r, bottom - r); P.arc(cx, bottom - r, r, Math.PI, 0, true); P.lineTo(cx + r, top); P.closePath();
  if (lit) glow(g, cx, bottom - (bottom - top) * level * 0.5, r * 5, col, 0.8);
  g.fillStyle = rgba(PAL.lilac, 0.28); g.fill(P);
  const fill = (bottom - top) * clamp(level), ly = bottom - fill;
  if (fill > 0.5) {
    g.save(); g.clip(P);
    g.fillStyle = col; g.fillRect(cx - r, ly, 2 * r, fill + 1);
    g.fillStyle = shade(col, 0.22); g.fillRect(cx + r * 0.35, ly, r * 0.65, fill + 1);
    g.fillStyle = mix(col, PAL.paper, 0.45); g.fill(oval(cx, ly, r, Math.min(r * 0.32, fill)));
    // bubbles
    const d = drawingAt(time, 12);
    for (let i = 0; i < 5; i++) {
      const R = rng(`${seed}:b${i}`), sp = 0.4 + R() * 0.5, ph = ((d / 12) * sp + R()) % 1;
      const by = bottom - r * 0.6 - ph * (fill - r * 0.4), bx = cx + (R() - 0.5) * r * 1.1 + Math.sin(ph * 9 + i) * r * 0.12;
      if (by > ly + r * 0.3) { g.strokeStyle = rgba(PAL.paper, 0.85); g.lineWidth = lw * 0.5; g.beginPath(); g.arc(bx, by, r * (0.1 + 0.08 * R()), 0, TAU); g.stroke(); }
    }
    g.restore();
  }
  g.strokeStyle = rgba(PAL.paper, 0.7); g.lineWidth = r * 0.22; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - r * 0.55, top + r * 1.2); g.lineTo(cx - r * 0.55, bottom - r * 1.2); g.stroke();
  ink(g, P, { l: PAL.ink, lw });
  ink(g, rounded(cx - r * 1.25, top - r * 0.35, r * 2.5, r * 0.7, r * 0.3), { f: PAL.steel, lw: lw * 0.9 });
}
/** The rack the tubes stand in: a board on two feet from x0 to x1 at height y. */
export function rack(g, x0, x1, y, { u } = {}) {
  const lw = lineOf(u);
  for (const x of [x0 + 2 * u, x1 - 2 * u]) ink(g, rounded(x - 1.2 * u, y, 2.4 * u, 6 * u, 0.6 * u), { f: PAL.slate, lw });
  cel(g, rounded(x0, y - 1.4 * u, x1 - x0, 2.8 * u, 1 * u), { f: PAL.tang, s: shade(PAL.tang, 0.25), so: [0, -1 * u], lw });
}

/** A big round push button in a steel collar; `lit` 0–1 lights it (and pushes it in a little). */
export function button(g, cx, cy, r, { u, lit = 0, col = PAL.magenta, press = 0 } = {}) {
  const lw = lineOf(u);
  ink(g, oval(cx, cy + r * 0.32, r * 1.35, r * 0.62), { f: PAL.slate, lw });
  ink(g, oval(cx, cy + r * 0.18, r * 1.18, r * 0.5), { f: PAL.steel, lw: lw * 0.8 });
  const h = r * (0.55 - 0.3 * press), c = lit > 0 ? mix(shade(col, 0.45), col, lit) : shade(col, 0.45);
  if (lit > 0) glow(g, cx, cy - h * 0.5, r * 3.4, col, lit);
  const P = new Path2D();
  P.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI); P.lineTo(cx - r, cy - h); P.ellipse(cx, cy - h, r, r * 0.42, 0, Math.PI, 0, true); P.closePath();
  ink(g, P, { f: shade(c, 0.2), lw });
  ink(g, oval(cx, cy - h, r, r * 0.42), { f: c, lw });
  g.fillStyle = rgba(PAL.paper, 0.5 + 0.3 * lit); g.fill(oval(cx - r * 0.35, cy - h - r * 0.12, r * 0.3, r * 0.1));
}
/**
 * A console desk: a slanted tangerine top and a slate front with a strip of lamps that blink on
 * fours. `deco` puts small buttons, a lever and a little screen with a running wave on the top
 * (leave it off when the block puts its own big buttons there).
 */
export function consoleDesk(g, x, y, w, h, { u, time = 0, seed = 'c', deco = true } = {}) {
  const lw = lineOf(u), top = Math.min(h * 0.38, 9 * u);
  const topC = mix(PAL.tang, PAL.sun, 0.12);
  cel(g, path([[x, y + top, 1], [x + 2.4 * u, y, 1], [x + w - 2.4 * u, y, 1], [x + w, y + top, 1]], true, 0.5), { f: topC, s: shade(topC, 0.22), so: [0, -0.9 * u], lw });
  cel(g, rounded(x, y + top, w, h - top, 1.2 * u), { f: PAL.slate, s: shade(PAL.slate, 0.25), so: [-u, -u], lw });
  // the lamp strip
  const sy = y + top + Math.min(5 * u, (h - top) * 0.32);
  ink(g, rounded(x + 2 * u, sy - 1.6 * u, w - 4 * u, 3.2 * u, 1.6 * u), { f: PAL.screen, lw: lw * 0.7 });
  const d = drawingAt(time, 4), R = rng(seed), n = Math.max(3, Math.floor((w - 6 * u) / (4.4 * u)));
  for (let i = 0; i < n; i++) {
    const lx = x + 3 * u + (w - 6 * u) * ((i + 0.5) / n), on = (R() + d * 0.37 * (1 + i % 3)) % 1 > 0.45;
    const c = [PAL.sun, PAL.cyan, PAL.magenta][i % 3];
    g.fillStyle = on ? c : shade(c, 0.55); g.beginPath(); g.arc(lx, sy, 0.75 * u, 0, TAU); g.fill();
    if (on) glow(g, lx, sy, 2.6 * u, c, 0.45);
  }
  if (!deco) return;
  // on the top: three small buttons, a lever and a little screen with a running wave
  const my = y + top * 0.55;
  [[0.1, PAL.magenta], [0.19, PAL.sun], [0.28, PAL.cyan]].forEach(([f, c], i) => button(g, x + w * f, my, 1.5 * u, { u, lit: (d + i) % 3 === 0 ? 1 : 0, col: c }));
  const lx = x + w * 0.4, la = Math.sin(drawingAt(time, 12) * 0.5) * 0.15 - 0.35;
  ink(g, rounded(lx - 2.2 * u, my - 0.6 * u, 4.4 * u, 1.4 * u, 0.7 * u), { f: PAL.ink, lw: lw * 0.5 });
  g.lineCap = 'round'; g.strokeStyle = PAL.ink; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(lx, my); g.lineTo(lx + Math.sin(la) * 6 * u, my - Math.cos(la) * 6 * u); g.stroke();
  g.strokeStyle = PAL.steel; g.lineWidth = 0.7 * u; g.stroke();
  ink(g, circle(lx + Math.sin(la) * 6.4 * u, my - Math.cos(la) * 6.4 * u, 1.3 * u), { f: PAL.magenta, lw: lw * 0.7 });
  const qx = x + w * 0.5, qw = Math.min(w * 0.18, 16 * u), qh = top * 0.62, qy = y + top * 0.18;
  ink(g, rounded(qx, qy, qw, qh, 0.8 * u), { f: PAL.screen, lw: lw * 0.8 });
  g.save(); g.beginPath(); g.rect(qx, qy, qw, qh); g.clip();
  g.strokeStyle = PAL.cyan; g.lineWidth = 0.45 * u; g.beginPath();
  const ph = drawingAt(time, 12) * 0.6;
  for (let i = 0; i <= 24; i++) { const xx = qx + qw * i / 24, yy = qy + qh / 2 + Math.sin(i * 0.8 + ph) * qh * 0.28; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
  g.stroke(); g.restore();
}

/** A dial gauge: a round face with ticks and a needle at `v` (0–1). */
export function gauge(g, cx, cy, r, v, { u, label = true } = {}) {
  const lw = lineOf(u);
  cel(g, circle(cx, cy, r), { f: PAL.steel, s: shade(PAL.steel, 0.25), so: [-r * 0.12, -r * 0.12], lw });
  ink(g, circle(cx, cy, r * 0.8), { f: PAL.paper, lw: lw * 0.8 });
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  g.lineWidth = r * 0.14; g.lineCap = 'butt';
  for (const [f0, f1, c] of [[0, 0.6, PAL.mint], [0.6, 0.85, PAL.sun], [0.85, 1, PAL.magenta]]) { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r * 0.62, lerp(a0, a1, f0), lerp(a0, a1, f1)); g.stroke(); }
  g.strokeStyle = PAL.ink; g.lineWidth = lw * 0.55; g.lineCap = 'round';
  for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10), r0 = r * (i % 5 ? 0.66 : 0.58); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r * 0.76, cy + Math.sin(a) * r * 0.76); g.stroke(); }
  const a = lerp(a0, a1, clamp(v, -0.02, 1.03));
  g.strokeStyle = PAL.ink; g.lineWidth = r * 0.09 + lw; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68); g.stroke();
  g.strokeStyle = PAL.magenta; g.lineWidth = r * 0.09; g.stroke();
  ink(g, circle(cx, cy, r * 0.1), { f: PAL.ink, lw: lw * 0.5 });
}

/**
 * Another world seen through the portal: `paint(g)` draws it clipped to the circle (r px at
 * cx, cy), then the ring goes round it. `open` 0–1 scales the hole as it opens.
 */
export function portalView(g, S, cx, cy, r, time, paint, { open = 1 } = {}) {
  const rr = r * clamp(open, 0, 1.2);
  if (rr < 1) return;
  g.save();
  g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.clip();
  paint(g);
  // light at the rim on the inside
  const G = g.createRadialGradient(cx, cy, rr * 0.7, cx, cy, rr);
  G.addColorStop(0, rgba(PAL.pink, 0)); G.addColorStop(1, rgba(PAL.pink, 0.45));
  g.fillStyle = G; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
  g.restore();
  ring(g, cx, cy, rr, time, S.u);
  // sparks thrown off the rim
  const d = drawingAt(time, 8);
  for (let i = 0; i < 6; i++) {
    const R = rng(`spark:${i}:${Math.floor(d / 2)}`), a = R() * TAU, k = (d % 2) * 0.3 + R() * 0.6;
    sparkle(g, cx + Math.cos(a) * rr * (1.12 + 0.18 * k), cy + Math.sin(a) * rr * (1.12 + 0.18 * k), (0.9 + 0.8 * R()) * S.u, { col: i % 2 ? PAL.sun : PAL.paper, lw: 0.22 * S.u });
  }
}
