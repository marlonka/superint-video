/**
 * vintage-collage plates: the pictures of the collage, engraved in code (engrave.js) as plates in
 * an old book would show them, some coloured by hand, and cut out. A thing may be made of several
 * cut-outs joined by brass paper fasteners, so it moves the way a cut-out film moves: the basket
 * of a balloon swings, a bird's wing flaps, the hands of a watch turn, a jaw drops.
 *
 *   THINGS: balloon, bird, butterfly, gear, watch, hand, key, bulb, airship, cloud, sun, bust (a
 *   gentleman's silhouette in an oval frame), lady (the same for a lady), flyer (a flying machine
 *   of silk, wicker, brass and copper: its wings flap, its propeller turns, its rudder swings)
 *
 * figure(S, name, x, y, {r, a, pose, t, tint, ...}) draws one; `r` is about half its width.
 * Every thing has an idle motion (`t`), shot at twelve drawings a second; `pose` overrides it.
 */
import { TAU, clamp, lerp, hash, INK, mix, stepped } from './paper.js';
import { TONE as T, P, C, O, Oe, R, ring, along, cutout, resFor } from './engrave.js';

const wash = (G, o, path, color, alpha = 0.55, opt = {}) => { if (o.tint !== false) G.wash(path, color, { alpha, ...opt }); };
const clipped = (G, path, fn) => { G.c.save(); G.c.clip(path); fn(); G.c.restore(); };
/** The outline of a body of revolution from its profile [[r, y], …] (top to bottom). */
const revolveOutline = prof => P([...prof.map(([r, y]) => [r, y]), ...prof.slice().reverse().map(([r, y]) => [-r, y])]);
/** Meridians of a body of revolution: n lines across its front, with their crowding as gap. */
const meridians = (prof, n, cx = 0) => Array.from({ length: n }, (_, k) => {
  const ph = -Math.PI / 2 + ((k + 0.5) / n) * Math.PI;
  return prof.map(([r, y]) => [cx + r * Math.sin(ph), y, Math.cos(ph) * 1.15]);
});
/** A latitude of a body of revolution at height y: an arc bowed by `bow` of its radius. */
const latitude = (rf, y, bow = 0.12, n = 40, cx = 0) => {
  const r = rf(y);
  return along(-1, 1, n, s => [cx + s * r, y + bow * r * Math.sqrt(Math.max(0, 1 - s * s))]);
};

// ---------------------------------------------------------------- balloon

const balloonR = y => {
  if (y < -250 || y > 150) return 0;
  if (y <= -90) return 160 * Math.sqrt(Math.max(0, 1 - ((y + 90) / 160) ** 2));
  return 38 + 122 * Math.cos((((y + 90) / 240) * Math.PI) / 2) ** 1.25;
};
const balloonProf = [
  ...along(0, Math.PI / 2, 26, a => [160 * Math.sin(a), -90 - 160 * Math.cos(a)]),
  ...along(-90, 150, 30, y => [balloonR(y), y]).slice(1),
];
const balloon = {
  size: 340,
  order: ['basket', 'envelope'],
  move: t => { const s = stepped(t, 12); return { envelope: 0.025 * Math.sin(s * 1.1 + 1), basket: 0.1 * Math.sin(s * 2.3) }; },
  anchors: { top: ['envelope', [0, -250]], basket: ['basket', [0, 250]], foot: ['basket', [0, 278]] },
  parts: {
    envelope: {
      box: [-165, -255, 165, 172], pivot: [0, 0], at: [0, 0],
      draw(G, o) {
        const env = revolveOutline(balloonProf);
        G.paper(env);
        // gores in two colours
        const gores = 12;
        for (let j = 0; j < gores; j++) {
          const a0 = -Math.PI / 2 + (j / gores) * Math.PI, a1 = a0 + Math.PI / gores;
          const side = a => balloonProf.map(([r, y]) => [r * Math.sin(a), y]);
          const g = P([...side(a0), ...side(a1).reverse()]);
          if (j % 2 === 0) wash(G, o, g, INK.rose, 0.58, { dx: 1.2, dy: 0.8 });
        }
        // the crown cap and the band round the equator
        const cap = P([...latitude(balloonR, -226, 0.14, 30), [0, -250]]);
        wash(G, o, cap, INK.ochre, 0.6);
        const top = latitude(balloonR, -84, 0.13), bot = latitude(balloonR, -58, 0.13);
        const band = P([...top, ...bot.slice().reverse()]);
        G.paper(band);
        wash(G, o, band, INK.prussian, 0.62);
        // swags hanging under the band, with tassels
        const rb = balloonR(-58);
        const swags = [];
        for (let j = 0; j < 8; j++) {
          const a0 = -Math.PI / 2 + ((j + 0.5) / 9) * Math.PI, a1 = -Math.PI / 2 + ((j + 1.5) / 9) * Math.PI, am = (a0 + a1) / 2;
          const p0 = [rb * Math.sin(a0), -58 + 0.13 * rb * Math.cos(a0)], p1 = [rb * Math.sin(a1), -58 + 0.13 * rb * Math.cos(a1)];
          const depth = 46 * Math.cos(am) + 8;
          const s = new Path2D();
          s.moveTo(p0[0], p0[1]); s.lineTo(p1[0], p1[1]);
          s.quadraticCurveTo(rb * Math.sin(am) * 0.98, p0[1] / 2 + p1[1] / 2 + depth * 2, p0[0], p0[1]);
          s.box = [p0[0] - 2, -80, p1[0] + 2, -58 + depth * 1.4 + 10];
          swags.push({ s, p0, p1 });
          G.paper(s); wash(G, o, s, INK.ochre, 0.6);
        }
        // the engraving: lines down the gores, crossed by rings in the shadow
        const tone = T.scale(T.revolve(balloonR, 0, { k: 1.05, rim: 0.5 }), 0.8);
        G.flow(meridians(balloonProf, 74), { tone, max: 4.1, path: env });
        const rings = [];
        for (let y = -246; y < 150; y += 6.5) rings.push(latitude(balloonR, y, 0.12, 50));
        G.flow(rings, { tone, max: 2.5, path: env, gain: t => clamp((t - 0.56) / 0.4) });
        // seams, band, swags and the outline
        for (let j = 1; j < gores; j++) {
          const a = -Math.PI / 2 + (j / gores) * Math.PI;
          G.stroke(balloonProf.map(([r, y]) => [r * Math.sin(a), y]), 1.3);
        }
        G.line(P(top, false), 1.8, { heavy: 0 }); G.line(P(bot, false), 1.8, { heavy: 0 });
        for (let k = 1; k < 22; k++) { const p = top[Math.round((k / 22) * (top.length - 1))]; G.dot(p[0], p[1] + 13, 2.2); }
        for (const { s, p0 } of swags) {
          G.hatch(s, { tone: T.lin(0, -60, 0, 0, 0.55, 0.05), angle: 0.2, spacing: 5, cross: 1, cross2: 1 });
          G.line(s, 1.6, { heavy: 0.5 });
          G.stroke([p0, [p0[0], p0[1] + 18]], 1.4);
          const tas = Oe(p0[0], p0[1] + 24, 4, 7);
          G.paper(tas); G.line(tas, 1.3, { heavy: 0 });
        }
        const neck = Oe(0, 151, 40, 7);
        G.paper(neck); G.hatch(neck, { tone: 0.8, angle: 0, spacing: 3, cross: 1, cross2: 1 }); G.line(neck, 1.6);
        G.line(env, 2.6);
      },
    },
    basket: {
      box: [-90, 140, 90, 282], pivot: [0, 152], at: [0, 152], parent: 'envelope', pin: true,
      draw(G, o) {
        for (const [a, b] of [[-36, -58], [-13, -20], [13, 20], [36, 58]]) G.stroke([[a, 152], [b, 214]], 2);
        const body = new Path2D();
        body.moveTo(-60, 222); body.lineTo(60, 222); body.lineTo(54, 266); body.quadraticCurveTo(53, 276, 43, 276); body.lineTo(-43, 276); body.quadraticCurveTo(-53, 276, -54, 266); body.closePath();
        body.box = [-60, 222, 60, 276];
        G.paper(body); wash(G, o, body, INK.kraft, 0.65);
        G.hatch(body, { tone: T.add(T.cyl(-60, 250, 60, 250, 60), 0.2), angle: Math.PI / 2, spacing: 7.5, cross: 0.0, crossAngle: Math.PI / 2, cross2: 1, weight: 0.6, jitter: 0.6, seed: 'wicker' });
        G.line(body, 2);
        const rim = R(-66, 211, 66, 224);
        G.paper(rim); wash(G, o, rim, INK.kraft, 0.7);
        G.hatch(rim, { tone: 0.55, angle: 0.9, spacing: 4, cross: 1, cross2: 1 });
        G.line(rim, 1.8);
        for (const sx of [-1, 1]) {
          const x = sx * 72;
          G.stroke([[sx * 62, 222], [x, 240]], 1.4);
          const bag = C([[x - 10, 240], [x + 10, 240], [x + 14, 258], [x + 8, 268], [x - 8, 268], [x - 14, 258]]);
          G.paper(bag); wash(G, o, bag, INK.kraft, 0.5);
          G.hatch(bag, { tone: T.sphere(x, 256, 16), angle: 0.5, spacing: 3.5, cross: 0.6, cross2: 1 });
          G.line(bag, 1.5);
        }
      },
    },
  },
};

// ---------------------------------------------------------------- bird

const swallowBody = () => {
  const p = new Path2D();
  p.moveTo(164, -2);
  p.quadraticCurveTo(140, -10, 130, -20);
  p.bezierCurveTo(120, -42, 82, -44, 52, -34);
  p.bezierCurveTo(12, -26, -36, -20, -72, -14);
  p.lineTo(-210, -38); p.lineTo(-206, -30);
  p.lineTo(-138, -2);
  p.lineTo(-200, 38); p.lineTo(-206, 46);
  p.lineTo(-66, 16);
  p.bezierCurveTo(-24, 38, 38, 42, 84, 30);
  p.bezierCurveTo(108, 24, 124, 14, 134, 6);
  p.quadraticCurveTo(144, 2, 164, -2);
  p.closePath();
  p.box = [-212, -46, 166, 48];
  return p;
};
const swallowWing = (k = 1) => {
  const p = new Path2D();
  const s = (x, y) => [46 + (x - 46) * k, -22 + (y + 22) * k];
  p.moveTo(...s(58, -16));
  p.bezierCurveTo(...s(30, -60), ...s(-52, -104), ...s(-178, -124));
  p.bezierCurveTo(...s(-150, -106), ...s(-110, -92), ...s(-84, -80));
  p.bezierCurveTo(...s(-56, -64), ...s(-22, -38), ...s(8, -4));
  p.closePath();
  p.box = [46 - 230 * k, -22 - 104 * k, 64, 2];
  return p;
};
const wingDraw = (dark = 0) => (G, o) => {
  const w = swallowWing(dark ? 0.94 : 1);
  G.paper(w);
  wash(G, o, w, INK.prussian, 0.55 + dark * 0.15);
  G.hatch(w, { tone: T.add(T.lin(40, -70, 20, -20, 0.55, 0.8), dark * 0.12), angle: 0.42, spacing: 4.6, cross: 0.72, cross2: 1, seed: `w${dark}` });
  for (let k = 0; k < 6; k++) {
    const u = 0.18 + k * 0.13;
    const a = [lerp(40, -150, u), lerp(-36, -112, u)], b = [lerp(20, -120, u) - 6, lerp(-10, -88, u) + 8];
    G.stroke([a, b], 1.3, { color: INK.page });
  }
  G.line(w, 1.8);
};
const bird = {
  size: 380,
  order: ['farwing', 'body', 'wing'],
  move: t => { const s = stepped(t, 12), f = Math.sin(s * 9); return { wing: -0.12 + 0.48 * f, farwing: -0.25 + 0.42 * Math.sin(s * 9 - 0.5), body: 0.03 * Math.sin(s * 9 + 1.2) }; },
  anchors: { beak: ['body', [164, -2]], tail: ['body', [-206, 0]] },
  parts: {
    farwing: { box: [-170, -124, 66, 4], pivot: [46, -22], at: [40, -26], parent: 'body', draw: wingDraw(1) },
    body: {
      box: [-212, -46, 166, 48], pivot: [0, 0], at: [0, 0],
      draw(G, o) {
        const b = swallowBody();
        G.paper(b);
        clipped(G, b, () => {
          wash(G, o, P([[-220, -60], [170, -60], [170, -6], [120, -6], [60, 2], [0, 2], [-80, -2], [-140, 0], [-220, 2], [-220, 60], [-130, 60], [-60, 0]]), INK.prussian, 0.62);
          wash(G, o, Oe(130, 6, 20, 15), INK.rose, 0.7);
          wash(G, o, Oe(138, -17, 9, 6), INK.rose, 0.7);
        });
        const tone = (x, y) => {
          const back = clamp((8 - y) / 46) * 0.9;
          const tail = x < -70 ? 0.78 : 0;
          const belly = clamp((y - 22) / 22) * 0.45;
          return Math.max(back, tail, belly);
        };
        G.hatch(b, { tone, angle: -0.1, spacing: 4.4, cross: 0.66, cross2: 0.9, seed: 'sw' });
        G.stroke([[164, -2], [134, -6]], 1.4);
        G.dot(118, -14, 5.5); G.dot(119.6, -15.6, 1.7, INK.page);
        G.line(b, 2);
      },
    },
    wing: { box: [-180, -128, 66, 4], pivot: [46, -22], at: [46, -22], parent: 'body', draw: wingDraw(0) },
  },
};

// ---------------------------------------------------------------- butterfly

const FORE = [[4, -30], [40, -92], [120, -146], [184, -138], [198, -112], [178, -62], [128, -16], [60, -2], [8, -8]];
const HIND = [[6, 2], [70, -2], [140, 24], [150, 74], [114, 124], [64, 128], [30, 92], [8, 34]];
/** The dark border of a wing: the wing less a copy of it drawn `w` in from the edge. */
const border = (pts, w, base = [6, -6]) => {
  const inner = pts.map(([x, y]) => { const dx = x - base[0], dy = y - base[1], d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - w / d); return [base[0] + dx * k, base[1] + dy * k]; });
  const p = C(pts);
  p.addPath(C(inner.slice().reverse()));
  return p;
};
const wingSide = (G, o) => {
  for (const [pts, hindWing] of [[HIND, true], [FORE, false]]) {
    const w = C(pts), band = border(pts, hindWing ? 26 : 34);
    G.paper(w);
    wash(G, o, w, INK.ochre, 0.62);
    wash(G, o, band, INK.prussian, 0.55, { dx: 1, dy: 0.6 });
    G.hatch(w, { tone: (x, y) => Math.max(clamp(1 - Math.hypot(x, y) / 90) * 0.75, 0.1), angle: hindWing ? 1.0 : -0.6, spacing: 4.2, cross: 0.6, cross2: 1, seed: hindWing ? 'bh' : 'bf' });
    G.hatch(band, { tone: 0.82, angle: hindWing ? -0.5 : 0.9, spacing: 3.8, cross: 0.55, cross2: 1, box: w.box, seed: hindWing ? 'bbh' : 'bbf' });
  }
  // veins
  for (const [x, y] of [[60, -100], [110, -132], [160, -128], [186, -104], [170, -66], [120, -24]]) G.stroke([[6, -14], [x * 0.55 + 6, y * 0.5 - 8], [x, y]], 1.3, { smooth: true });
  for (const [x, y] of [[96, 2], [138, 40], [136, 90], [100, 118], [60, 116]]) G.stroke([[8, 8], [x * 0.5 + 4, y * 0.5 + 4], [x, y]], 1.3, { smooth: true });
  // pale spots in the border and an eye on the hind wing
  for (const [x, y, r] of [[178, -116, 5.5], [160, -131, 4.5], [186, -95, 5], [170, -76, 4.5], [140, -140, 4], [134, 50, 4.5], [128, 96, 4.5], [96, 116, 4]]) G.dot(x, y, r, INK.page);
  const eye = O(98, 70, 18);
  G.paper(eye); wash(G, o, eye, INK.rose, 0.85);
  G.dot(98, 70, 10); G.dot(95, 67, 3.2, INK.page);
  G.line(eye, 1.4, { heavy: 0 });
  G.line(C(HIND), 1.9); G.line(C(FORE), 1.9);
};
const butterfly = {
  size: 400,
  order: ['left', 'right', 'body'],
  move: t => { const s = stepped(t, 12), f = 0.62 + 0.38 * Math.cos(s * 7); return { leftSx: f, rightSx: f, body: 0.02 * Math.sin(s * 3) }; },
  anchors: {},
  parts: {
    right: { box: [0, -150, 202, 132], pivot: [0, -10], at: [3, -10], parent: 'body', draw: wingSide },
    left: { box: [-202, -150, 0, 132], pivot: [0, -10], at: [-3, -10], parent: 'body', draw(G, o) { G.c.save(); G.c.scale(-1, 1); wingSide(G, o); G.c.restore(); } },
    body: {
      box: [-40, -140, 40, 100], pivot: [0, 0], at: [0, 0],
      draw(G) {
        for (const s of [-1, 1]) {
          G.stroke([[s * 4, -66], [s * 16, -100], [s * 30, -126]], 1.6, { smooth: true });
          G.dot(s * 31, -128, 4);
        }
        const th = Oe(0, -26, 12, 26), ab = Oe(0, 38, 9, 50), hd = O(0, -60, 11);
        for (const p of [ab, th, hd]) { G.paper(p); G.hatch(p, { tone: 0.7, angle: 0.3, spacing: 3.4, cross: 0.5, cross2: 1 }); G.line(p, 1.6); }
        for (let k = 0; k < 6; k++) G.stroke([[-8, 4 + k * 12], [8, 4 + k * 12]], 1.1, { color: INK.page });
      },
    },
  },
};

// ---------------------------------------------------------------- gear

const GEAR = { n: 14, tip: 122, root: 102, rim: 80, hub: 30, spokes: 5, hw: 10 };
const gearOutline = () => {
  const { n, tip, root } = GEAR, p = TAU / n, pts = [];
  for (let i = 0; i < n; i++) {
    const a = i * p - Math.PI / 2;
    for (const [da, r] of [[-0.5, root], [-0.3, root], [-0.17, tip], [0.17, tip], [0.3, root]]) pts.push([Math.cos(a + da * p) * r, Math.sin(a + da * p) * r]);
  }
  return P(pts);
};
const gearWindows = inset => {
  const { rim, hub, spokes, hw } = GEAR, out = new Path2D();
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * TAU + 0.3, a1 = ((i + 1) / spokes) * TAU + 0.3;
    const ro = rim - inset, ri = hub + 8 + inset, m = hw + inset;
    const pts = [
      ...along(a0 + Math.asin(m / ro), a1 - Math.asin(m / ro), 16, a => [Math.cos(a) * ro, Math.sin(a) * ro]),
      ...along(a1 - Math.asin(Math.min(0.99, m / ri)), a0 + Math.asin(Math.min(0.99, m / ri)), 6, a => [Math.cos(a) * ri, Math.sin(a) * ri]),
    ];
    out.addPath(P(pts));
  }
  return out;
};
const gear = {
  size: 250,
  order: ['wheel'],
  move: t => ({ wheel: stepped(t, 12) * 0.5 }),
  anchors: {},
  parts: {
    wheel: {
      box: [-124, -124, 124, 124], pivot: [0, 0], at: [0, 0], pin: true,
      holes: c => c.fill(gearWindows(4)),
      draw(G, o) {
        const body = gearOutline();
        G.paper(body);
        wash(G, o, body, INK.ochre, 0.55);
        const win = gearWindows(0);
        const metal = (x, y) => {
          const r = Math.hypot(x, y);
          const lip = r > GEAR.rim && r < GEAR.rim + 8 ? 0.25 : 0;
          return clamp(T.lin(-110, -110, 110, 110, 0.12, 0.62)(x, y) + lip);
        };
        G.hatch(body, { tone: metal, angle: 0.78, spacing: 4.6, cross: 0.55, cross2: 1, seed: 'gear' });
        // the windows were cut away; their shadowed inner edges remain
        G.c.save(); G.c.fillStyle = INK.ink; G.c.fill(win); G.c.restore();
        G.line(body, 2);
        G.line(O(0, 0, GEAR.root - 6), 1.2, { heavy: 0 });
        G.line(win, 1.8, { heavy: 0 });
        const hub = O(0, 0, GEAR.hub);
        G.paper(hub); wash(G, o, hub, INK.ochre, 0.55);
        G.hatch(hub, { tone: T.sphere(0, 0, GEAR.hub + 4), angle: 0.78, spacing: 3.6, cross: 0.6, cross2: 1 });
        G.line(hub, 1.8);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; G.dot(Math.cos(a) * 91, Math.sin(a) * 91, 3.2); G.dot(Math.cos(a) * 91 - 0.9, Math.sin(a) * 91 - 0.9, 1.1, INK.page); }
      },
    },
  },
};

// ---------------------------------------------------------------- watch

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const watch = {
  size: 260,
  order: ['case', 'hour', 'minute'],
  move: t => { const s = stepped(t, 12); return { minute: s * 0.9 + 0.4, hour: s * 0.075 + 2.1 }; },
  anchors: { centre: ['case', [0, 10]], crown: ['case', [0, -168]] },
  parts: {
    case: {
      box: [-128, -200, 128, 136], pivot: [0, 0], at: [0, 0],
      holes: c => c.fill(Oe(0, -170, 19, 16)),
      draw(G, o) {
        const cy = 10;
        const bow = new Path2D(); bow.ellipse(0, -170, 30, 27, 0, 0, TAU); bow.box = [-30, -197, 30, -143];
        G.paper(bow); wash(G, o, bow, INK.ochre, 0.6);
        G.hatch(bow, { tone: T.sphere(0, -170, 34), angle: 0.7, spacing: 3.4, cross: 0.6, cross2: 1 });
        G.line(bow, 1.8); G.line(Oe(0, -170, 19, 16), 1.6, { heavy: 0 });
        const pend = R(-11, -124, 11, -106), crown = R(-18, -146, 18, -122);
        for (const p of [pend, crown]) { G.paper(p); wash(G, o, p, INK.ochre, 0.6); G.hatch(p, { tone: T.cyl(0, -150, 0, -100, 18), angle: Math.PI / 2, spacing: 3.2, cross: 1, cross2: 1 }); G.line(p, 1.6); }
        for (let x = -14; x <= 14; x += 4) G.stroke([[x, -144], [x, -124]], 1.1);
        const cas = O(0, cy, 122);
        G.paper(cas); wash(G, o, ring(0, cy, 104, 122), INK.ochre, 0.6, { rule: 'evenodd' });
        const bezel = (x, y) => {
          const dx = x, dy = y - cy, r = Math.hypot(dx, dy) || 1;
          const s = clamp((r - 113) / 9, -1, 1), nz = Math.sqrt(1 - s * s);
          return clamp(1 - 1.25 * Math.max(0, (dx / r) * s * -0.5 + (dy / r) * s * -0.62 + nz * 0.6) + 0.08);
        };
        const circles = [];
        for (let r = 105; r <= 121.5; r += 3) circles.push(along(0, TAU, 120, a => [Math.cos(a) * r, cy + Math.sin(a) * r]));
        G.flow(circles, { tone: bezel, max: 2.6 });
        G.line(cas, 2.4);
        const dial = O(0, cy, 104);
        G.paper(dial, INK.page);
        G.hatch(dial, { tone: (x, y) => (Math.hypot(x - 7, y - cy - 9) > 100 ? 0.5 : 0), angle: 0.78, spacing: 3.6, cross: 1, cross2: 1 });
        G.line(dial, 1.6, { heavy: 0 });
        G.line(O(0, cy, 97), 1, { heavy: 0 }); G.line(O(0, cy, 86), 1.2, { heavy: 0 });
        for (let k = 0; k < 60; k++) {
          const a = (k / 60) * TAU, big = k % 5 === 0;
          G.stroke([[Math.sin(a) * (big ? 84 : 89), cy - Math.cos(a) * (big ? 84 : 89)], [Math.sin(a) * 97, cy - Math.cos(a) * 97]], big ? 2.6 : 1);
        }
        ROMAN.forEach((s, k) => { const a = (k / 12) * TAU; G.text(s, Math.sin(a) * 70, cy - Math.cos(a) * 70, 17, { a }); });
        G.line(O(0, cy + 46, 17), 1, { heavy: 0 });
        for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; G.stroke([[Math.sin(a) * 13, cy + 46 - Math.cos(a) * 13], [Math.sin(a) * 17, cy + 46 - Math.cos(a) * 17]], 0.9); }
        G.stroke([[0, cy + 46], [8, cy + 36]], 1.2);
      },
    },
    hour: {
      box: [-12, -58, 12, 16], pivot: [0, 0], at: [0, 10], parent: 'case',
      draw(G) {
        const p = new Path2D();
        p.moveTo(-2.2, 12); p.lineTo(-1.6, -26); p.lineTo(1.6, -26); p.lineTo(2.2, 12); p.closePath();
        p.moveTo(0, -54); p.lineTo(-4.5, -42); p.lineTo(4.5, -42); p.closePath();
        G.c.fillStyle = INK.prussian; G.c.fill(p);
        G.c.save(); G.c.strokeStyle = INK.prussian; G.c.lineWidth = 3; G.c.beginPath(); G.c.arc(0, -34, 7, 0, TAU); G.c.stroke(); G.c.restore();
        G.dot(0, 0, 7, INK.prussian);
      },
    },
    minute: {
      box: [-10, -88, 10, 18], pivot: [0, 0], at: [0, 10], parent: 'case', pin: true,
      draw(G) {
        const p = new Path2D();
        p.moveTo(-1.8, 14); p.lineTo(-1.2, -54); p.lineTo(1.2, -54); p.lineTo(1.8, 14); p.closePath();
        p.moveTo(0, -84); p.lineTo(-3.2, -70); p.lineTo(3.2, -70); p.closePath();
        p.moveTo(-1, -66); p.lineTo(1, -66); p.lineTo(1, -54); p.lineTo(-1, -54); p.closePath();
        G.c.fillStyle = INK.prussian; G.c.fill(p);
        G.c.save(); G.c.strokeStyle = INK.prussian; G.c.lineWidth = 2.4; G.c.beginPath(); G.c.arc(0, -62, 5.5, 0, TAU); G.c.stroke(); G.c.restore();
        G.dot(0, 0, 5, INK.prussian);
      },
    },
  },
};

// ---------------------------------------------------------------- hand (the printer's fist)

const capsule = (ax, ay, bx, by, r) => {
  const a = Math.atan2(by - ay, bx - ax), p = new Path2D();
  p.arc(bx, by, r, a - Math.PI / 2, a + Math.PI / 2);
  p.arc(ax, ay, r, a + Math.PI / 2, a + (3 * Math.PI) / 2);
  p.closePath();
  p.box = [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r];
  return p;
};
const hand = {
  size: 420,
  order: ['hand'],
  move: t => { const s = stepped(t, 12); return { hand: 0.06 * Math.max(0, Math.sin(s * 5)) }; },
  anchors: { tip: ['hand', [190, -30]] },
  parts: {
    hand: {
      box: [-216, -78, 196, 70], pivot: [-150, 0], at: [-150, 0],
      draw(G, o) {
        const skin = (p, tone, angle) => {
          G.paper(p); wash(G, o, p, INK.rose, 0.22);
          G.hatch(p, { tone, angle, spacing: 3.8, cross: 0.62, cross2: 1, weight: 0.78 });
          G.line(p, 1.9);
        };
        // the sleeve and the turned-back cuff of a coat
        const sleeve = C([[-214, -60], [-180, -66], [-150, -62], [-146, 0], [-150, 62], [-182, 66], [-214, 60], [-210, 0]]);
        G.paper(sleeve); wash(G, o, sleeve, INK.prussian, 0.6);
        G.hatch(sleeve, { tone: T.add(T.cyl(-220, 0, -140, 0, 66), 0.3), angle: 1.45, spacing: 4, cross: 0.6, cross2: 0.9 });
        G.line(sleeve, 2);
        const cuffCoat = C([[-172, -62], [-150, -62], [-146, 0], [-150, 62], [-172, 64], [-168, 0]]);
        G.paper(cuffCoat); wash(G, o, cuffCoat, INK.prussian, 0.5);
        G.hatch(cuffCoat, { tone: T.add(T.cyl(-170, -70, -170, 70, 14), 0.1), angle: 0.2, spacing: 3.6, cross: 0.7, cross2: 1 });
        G.line(cuffCoat, 1.8);
        G.dot(-160, -26, 4.2); G.dot(-160, 20, 4.2);
        // the frill of the shirt cuff
        const fr = [[-150, -54]];
        for (let y = -54, i = 0; y <= 54; y += 9, i++) fr.push([i % 2 ? -124 : -132, y + 4.5]);
        fr.push([-150, 56]);
        const frill = P(fr);
        G.paper(frill); G.hatch(frill, { tone: T.lin(-150, 0, -124, 0, 0.4, 0.05), angle: 0.1, spacing: 3.2, cross: 1, cross2: 1 }); G.line(frill, 1.5);
        // curled fingers, back to front, then the back of the hand, the pointing finger, the thumb
        skin(capsule(-18, 44, 26, 44, 12), T.add(T.cyl(-18, 44, 26, 44, 12), 0.12), 0);
        skin(capsule(-16, 22, 40, 22, 13), T.add(T.cyl(-16, 22, 40, 22, 13), 0.08), 0);
        skin(capsule(-14, 0, 50, 0, 14), T.cyl(-14, 0, 50, 0, 14), 0);
        const back = C([[-132, -44], [-80, -54], [-20, -52], [6, -40], [4, 6], [-8, 46], [-60, 50], [-132, 44]]);
        skin(back, T.add(T.lin(-130, -50, -10, 50, 0.0, 0.5), 0.04), 0.35);
        const index = capsule(-4, -30, 172, -30, 15);
        skin(index, T.cyl(-4, -30, 172, -30, 15), 0);
        G.stroke([[70, -40], [74, -30], [70, -20]], 1.3, { smooth: true }); G.stroke([[124, -40], [127, -30], [124, -21]], 1.3, { smooth: true });
        const nail = C([[156, -42], [176, -40], [182, -32], [168, -36], [156, -38]]);
        G.paper(nail); G.line(nail, 1.3, { heavy: 0 });
        const thumb = capsule(-86, -50, 18, -48, 12);
        skin(thumb, T.add(T.cyl(-86, -50, 18, -48, 12), 0.05), 0.02);
        G.stroke([[4, -58], [14, -50], [6, -40]], 1.2, { smooth: true });
      },
    },
  },
};

// ---------------------------------------------------------------- key

const key = {
  size: 400,
  order: ['key'],
  move: t => ({ key: 0.04 * Math.sin(stepped(t, 12) * 2) }),
  anchors: { bit: ['key', [130, 40]], bow: ['key', [-150, 0]] },
  parts: {
    key: {
      box: [-200, -60, 190, 66], pivot: [-150, 0], at: [-150, 0],
      holes: c => { for (const [x, y] of [[-174, 0], [-140, -22], [-140, 22]]) c.fill(O(x, y, 9)); },
      draw(G, o) {
        const lobes = [[-174, 0], [-140, -22], [-140, 22]];
        const bow = new Path2D(); for (const [x, y] of lobes) { bow.moveTo(x + 28, y); bow.arc(x, y, 28, 0, TAU); }
        bow.box = [-202, -50, -112, 50];
        const shaft = R(-118, -10, 156, 10), tip = O(158, 0, 11);
        const bitPts = [[100, 10], [100, 58], [116, 58], [116, 42], [126, 42], [126, 58], [146, 58], [146, 30], [138, 30], [138, 20], [152, 20], [152, 10]];
        const bit = P(bitPts);
        const collar = Oe(-112, 0, 9, 20), bead = Oe(-30, 0, 8, 15);
        for (const p of [bow, shaft, tip, bit, collar, bead]) { G.paper(p); wash(G, o, p, INK.ochre, 0.55); }
        for (const [x, y] of lobes) G.hatch(O(x, y, 29), { tone: (px, py) => { const r = Math.hypot(px - x, py - y); return clamp(T.sphere(x, y, 30)(px, py) * 0.9 + (r < 14 ? 0.5 : 0)); }, angle: 0.75, spacing: 3.6, cross: 0.6, cross2: 1 });
        G.hatch(shaft, { tone: T.cyl(0, 0, 100, 0, 10), angle: 0, spacing: 3.2, cross: 0.6, cross2: 1 });
        G.hatch(bit, { tone: T.lin(100, 10, 152, 58, 0.25, 0.7), angle: 0.78, spacing: 3.6, cross: 0.6, cross2: 1 });
        for (const p of [collar, bead, tip]) G.hatch(p, { tone: T.sphere(p.box[0] / 2 + p.box[2] / 2, 0, (p.box[3] - p.box[1]) / 2 + 3), angle: 0.6, spacing: 3, cross: 0.6, cross2: 1 });
        G.line(bit, 1.8); G.line(shaft, 1.8); G.line(tip, 1.8); G.line(bow, 2);
        for (const [x, y] of lobes) G.line(O(x, y, 12), 1.5, { heavy: 0 });
        G.line(collar, 1.7); G.line(bead, 1.7);
      },
    },
  },
};

// ---------------------------------------------------------------- bulb

const bulbR = y => {
  if (y < -150 || y > 70) return 0;
  if (y <= -50) return 100 * Math.sqrt(Math.max(0, 1 - ((y + 50) / 100) ** 2));
  return 36 + 64 * Math.cos((((y + 50) / 120) * Math.PI) / 2) ** 1.4;
};
const bulbProf = [...along(0, Math.PI / 2, 22, a => [100 * Math.sin(a), -50 - 100 * Math.cos(a)]), ...along(-50, 70, 20, y => [bulbR(y), y]).slice(1)];
const bulb = {
  size: 300,
  order: ['rays', 'bulb'],
  move: t => ({ rays: stepped(t, 12) * 0.12, bulb: 0.03 * Math.sin(stepped(t, 12) * 2) }),
  anchors: { top: ['bulb', [0, -150]] },
  parts: {
    rays: {
      box: [-190, -190, 190, 190], pivot: [0, 0], at: [0, -50],
      draw(G, o) {
        const n = 28;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU, long = k % 2 === 0, r0 = 106, r1 = long ? 186 : 150, w = long ? 0.07 : 0.05;
          const ray = P([[Math.cos(a - w) * r0, Math.sin(a - w) * r0], [Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(a + w) * r0, Math.sin(a + w) * r0]]);
          G.paper(ray); wash(G, o, ray, INK.ochre, 0.55, { dx: 0.8, dy: 0.6 });
          G.hatch(ray, { tone: (x, y) => 0.2 + 0.35 * clamp((Math.hypot(x, y) - r0) / (r1 - r0)), angle: a, spacing: 3.6, cross: 1, cross2: 1, jitter: 0.1 });
          G.line(ray, 1.4, { heavy: 0.4 });
        }
      },
    },
    bulb: {
      box: [-104, -152, 104, 168], pivot: [0, 150], at: [0, 150], parent: 'rays',
      draw(G, o) {
        const glass = revolveOutline(bulbProf);
        G.paper(glass, '#f6f0e0');
        const gtone = (x, y) => {
          const r = bulbR(y); if (!(r > 1)) return 0;
          const s = Math.abs(x) / r;
          const win = ((x + 46) / 18) ** 2 + ((y + 86) / 34) ** 2 < 1 ? -1 : 0;
          return clamp(s ** 5 * 0.95 + (x > 0 ? 0.22 * s * s : 0) + win);
        };
        G.flow(meridians(bulbProf, 48), { tone: gtone, max: 4.2, path: glass });
        // the stem, the wires and the glowing coil
        G.stroke([[-10, 70], [-6, 20], [-4, -6]], 1.3, { smooth: true }); G.stroke([[10, 70], [6, 20], [4, -6]], 1.3, { smooth: true });
        G.stroke([[-4, -6], [-34, -56]], 1.4); G.stroke([[4, -6], [34, -56]], 1.4); G.stroke([[0, -6], [0, -58]], 1.2);
        const coil = [];
        for (let i = 0; i <= 80; i++) { const u = i / 80, x = lerp(-34, 34, u), ph = u * TAU * 7; coil.push([x + Math.cos(ph) * 2.6, -58 + Math.sin(ph) * 5 - Math.sin(u * Math.PI) * 6]); }
        if (o.tint !== false) {
          const g = G.c.createRadialGradient(0, -58, 4, 0, -58, 70);
          g.addColorStop(0, 'rgba(200,156,79,.75)'); g.addColorStop(0.5, 'rgba(200,156,79,.35)'); g.addColorStop(1, 'rgba(200,156,79,0)');
          G.c.save(); G.c.globalCompositeOperation = 'multiply'; G.c.clip(glass); G.c.fillStyle = g; G.c.fillRect(-90, -140, 180, 160); G.c.restore();
        }
        G.stroke(coil, 1.6);
        G.stroke([[-62, -112], [-70, -88], [-70, -60]], 2.2, { color: '#fffaf0', smooth: true });
        G.line(glass, 2.2);
        // the screw cap and the contact
        const base = P([[-38, 68], [38, 68], [36, 140], [-36, 140]]);
        G.paper(base); wash(G, o, base, INK.ochre, 0.6);
        G.hatch(base, { tone: T.cyl(0, 60, 0, 150, 38), angle: Math.PI / 2, spacing: 3.6, cross: 0.6, cross2: 1 });
        for (let k = 0; k < 5; k++) { const y = 80 + k * 13; G.stroke(along(-37, 37, 20, x => [x, y + 7 * Math.sqrt(Math.max(0, 1 - (x / 37) ** 2)) - (x / 37) * 4]), 2.4); }
        G.line(base, 1.9);
        const ins = P([[-28, 140], [28, 140], [20, 156], [-20, 156]]);
        G.paper(ins); G.hatch(ins, { tone: 0.92, angle: 0, spacing: 2.6, cross: 0.5, cross2: 1 }); G.line(ins, 1.6);
        const tip = Oe(0, 160, 11, 7);
        G.paper(tip); wash(G, o, tip, INK.ochre, 0.6); G.hatch(tip, { tone: 0.55, angle: 0.5, spacing: 2.6, cross: 1, cross2: 1 }); G.line(tip, 1.5);
      },
    },
  },
};

// ---------------------------------------------------------------- airship

const hullR = x => {
  if (x <= -240 || x >= 240) return 0;
  const front = x >= 30, u = front ? (x - 30) / 210 : (30 - x) / 270;
  return 64 * Math.max(0, 1 - u * u) ** (front ? 0.5 : 0.66);
};
const airship = {
  size: 520,
  order: ['hull', 'prop'],
  move: t => { const s = stepped(t, 12); return { hull: 0.02 * Math.sin(s * 0.9), prop: s * 9 }; },
  anchors: { nose: ['hull', [240, 0]], gondola: ['hull', [40, 88]] },
  parts: {
    hull: {
      box: [-252, -66, 244, 100], pivot: [0, 0], at: [0, 0],
      draw(G, o) {
        const xs = along(-239, 239, 120, x => x);
        // fins and gondola first (behind and under the hull)
        const fins = [P([[-238, -4], [-230, -62], [-190, -56], [-160, -26]]), P([[-238, 4], [-230, 62], [-190, 56], [-160, 26]])];
        for (const f of fins) { G.paper(f); wash(G, o, f, INK.stamp, 0.38); G.hatch(f, { tone: T.lin(-160, 0, -235, 0, 0.2, 0.7), angle: 0, spacing: 4, cross: 0.7, cross2: 1 }); G.line(f, 1.7); }
        G.paper(P([[10, 50], [80, 46], [86, 72], [6, 74]]));
        for (const [a, b] of [[14, 44], [40, 46], [62, 45], [82, 42]]) G.stroke([[a, b], [a + (a < 40 ? -4 : 4), 70]], 1.3);
        const gon = P([[-4, 68], [96, 68], [88, 88], [10, 92], [-2, 84]]);
        G.paper(gon); wash(G, o, gon, INK.kraft, 0.6);
        G.hatch(gon, { tone: T.lin(0, 68, 0, 92, 0.25, 0.75), angle: 0, spacing: 3.4, cross: 0.6, cross2: 1 });
        for (let k = 0; k < 6; k++) { const w = R(6 + k * 14, 72, 14 + k * 14, 80); G.paper(w, INK.ink); }
        G.line(gon, 1.6);
        const hull = P([...xs.map(x => [x, -hullR(x)]), ...xs.slice().reverse().map(x => [x, hullR(x)])]);
        G.paper(hull);
        wash(G, o, hull, INK.sage, 0.45);
        const tone = T.revolveX(hullR, 0, { k: 1.15, rim: 0.3 });
        const lines = Array.from({ length: 46 }, (_, k) => { const ph = -Math.PI / 2 + ((k + 0.5) / 46) * Math.PI; return xs.map(x => [x, hullR(x) * Math.sin(ph), Math.cos(ph) * 1.1]); });
        G.flow(lines, { tone, max: 4.4, path: hull });
        for (let x = -200; x < 230; x += 34) { const r = hullR(x); G.stroke(along(-1, 1, 20, s => [x + 5 * Math.sqrt(1 - s * s), s * r]), 1); }
        for (const ph of [-0.55, 0.55]) G.stroke(xs.map(x => [x, hullR(x) * Math.sin(ph)]), 1);
        G.line(hull, 2.2);
        G.stroke([[-246, 0], [-176, -5], [-160, 0], [-176, 5], [-246, 0]], 1.5);
      },
    },
    prop: {
      box: [-28, -28, 28, 28], pivot: [0, 0], at: [-12, 80], parent: 'hull', pin: true,
      draw(G, o) {
        for (const s of [-1, 1]) {
          const b = Oe(0, s * 15, 6, 14);
          G.paper(b); wash(G, o, b, INK.kraft, 0.6);
          G.hatch(b, { tone: 0.5, angle: 0, spacing: 2.6, cross: 1, cross2: 1 });
          G.line(b, 1.4);
        }
      },
    },
  },
};

// ---------------------------------------------------------------- cloud

const cloud = {
  size: 320,
  order: ['cloud'],
  move: t => ({ cloud: 0 }),
  anchors: {},
  parts: {
    cloud: {
      box: [-160, -100, 160, 44], pivot: [0, 0], at: [0, 0],
      draw(G) {
        const lobes = [[-112, -8, 40], [-62, -36, 50], [4, -52, 60], [74, -28, 48], [122, 0, 32]];
        const topY = x => Math.min(...lobes.map(([cx, cy, r]) => (Math.abs(x - cx) < r ? cy - Math.sqrt(r * r - (x - cx) ** 2) : 1e9)));
        const xs = along(-150, 152, 90, x => x).filter(x => topY(x) < 1e8);
        const bot = x => 28 + 5 * Math.sin(x / 26);
        const outline = P([...xs.map(x => [x, Math.min(topY(x), bot(x) - 4)]), ...xs.slice().reverse().map(x => [x, bot(x)])]);
        G.paper(outline);
        const tone = (x, y) => clamp((y - topY(x)) / 70 - 0.12) * 0.75 + (x > 40 ? 0.08 : 0);
        G.hatch(outline, { tone, angle: 0, spacing: 4.2, cross: 0.6, cross2: 1, bend: (u, o) => 1.6 * Math.sin(u / 40 + o / 30), jitter: 0.4 });
        for (const [cx, cy, r] of lobes) G.stroke(along(Math.PI * 1.08, Math.PI * 1.92, 24, a => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]).filter(([x, y]) => y <= topY(x) + 0.5), 1.8);
        G.line(outline, 1.4, { heavy: 0 });
      },
    },
  },
};

// ---------------------------------------------------------------- sun

const sun = {
  size: 340,
  order: ['sun'],
  move: t => ({ sun: stepped(t, 12) * 0.08 }),
  anchors: {},
  parts: {
    sun: {
      box: [-172, -172, 172, 172], pivot: [0, 0], at: [0, 0],
      draw(G, o) {
        const n = 16;
        for (let k = 0; k < n * 2; k++) {
          const a = (k / (n * 2)) * TAU, straight = k % 2 === 0;
          let ray;
          if (straight) ray = P([[Math.cos(a - 0.09) * 74, Math.sin(a - 0.09) * 74], [Math.cos(a) * 168, Math.sin(a) * 168], [Math.cos(a + 0.09) * 74, Math.sin(a + 0.09) * 74]]);
          else {
            const pts = [];
            const wf = i => 0.1 * (1 - i / 24) ** 0.8 + 0.004, wv = i => Math.sin((i / 24) * Math.PI * 2.2) * 0.07;
            for (let i = 0; i <= 24; i++) { const r = lerp(74, 146, i / 24); pts.push([Math.cos(a + wf(i) + wv(i)) * r, Math.sin(a + wf(i) + wv(i)) * r]); }
            for (let i = 24; i >= 0; i--) { const r = lerp(74, 146, i / 24); pts.push([Math.cos(a - wf(i) + wv(i)) * r, Math.sin(a - wf(i) + wv(i)) * r]); }
            ray = P(pts);
          }
          G.paper(ray); wash(G, o, ray, straight ? INK.ochre : INK.rose, 0.55, { dx: 0.8, dy: 0.6 });
          G.hatch(ray, { tone: (x, y) => 0.15 + 0.4 * clamp((Math.hypot(x, y) - 74) / 90) + (Math.sin(Math.atan2(y, x) - a) > 0 ? 0.25 : 0), angle: a, spacing: 3.4, cross: 1, cross2: 1, jitter: 0.1 });
          G.line(ray, 1.4, { heavy: 0.4 });
        }
        const disc = O(0, 0, 80);
        G.paper(disc); wash(G, o, disc, INK.ochre, 0.6);
        const circles = [];
        for (let r = 4; r < 80; r += 4.4) circles.push(along(0, TAU, Math.max(20, Math.round(r * 1.2)), a => [Math.cos(a) * r, Math.sin(a) * r]));
        G.flow(circles, { tone: T.sphere(0, 0, 84, { k: 1.4 }), max: 3.4, path: disc });
        G.line(disc, 2.2);
      },
    },
  },
};

// ---------------------------------------------------------------- flyer (an invention: a flying machine)

const flyR = x => (x <= -230 || x >= 230 ? 0 : 74 * Math.max(0, 1 - (x / 230) ** 2) ** (x < 0 ? 0.7 : 0.55));
const FLY_Y = -170;
/**
 * A bird's wing, raised and swept back from the shoulder at (0, 0): long feathers fanned from a
 * curved leading edge (each its own engraved shape with a quill), coverts over their roots.
 */
const WING = (() => {
  const K = 0.8, P0 = [0, 0], P1 = [16 * K, -210 * K], P2 = [-190 * K, -262 * K];
  const lead = u => [2 * u * (1 - u) * P1[0] + u * u * P2[0], 2 * u * (1 - u) * P1[1] + u * u * P2[1]];
  const spec = [[1, 214, 120, 24], [0.94, 201, 152, 26], [0.87, 188, 168, 28], [0.79, 176, 172, 29], [0.7, 165, 166, 30], [0.6, 152, 156, 30], [0.49, 142, 146, 30], [0.38, 134, 136, 30], [0.27, 128, 126, 30], [0.17, 124, 116, 30], [0.08, 121, 104, 30]];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = ([x, y]) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
  const feathers = spec.map(([u, deg, len0, w0], i) => {
    const a = (deg * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]], len = len0 * K, w = w0 * K, R0 = lead(u);
    const shaft = t => [R0[0] + d[0] * len * t - n[0] * len * 0.07 * Math.sin(Math.PI * t), R0[1] + d[1] * len * t - n[1] * len * 0.07 * Math.sin(Math.PI * t)];
    const hw = t => (w / 2) * (t < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)));
    const ts = along(0, 1, 18, t => t);
    const pts = [...ts.map(t => { const c = shaft(t); return [c[0] + n[0] * hw(t), c[1] + n[1] * hw(t)]; }), ...ts.slice().reverse().map(t => { const c = shaft(t); return [c[0] - n[0] * hw(t), c[1] - n[1] * hw(t)]; })];
    pts.forEach(grow);
    return { path: P(pts), a, d, R0, len, shaft, primary: i < 5 };
  });
  // the coverts: a band along the leading edge, its inner edge scalloped
  const us = along(0, 1, 12, u => u);
  const dirAt = u => { const f = feathers.reduce((m, q, i) => (Math.abs(spec[i][0] - u) < Math.abs(spec[m][0] - u) ? i : m), 0); return feathers[f].d; };
  const depth = u => (50 + 46 * (1 - u) ** 2) * K;
  const inner = us.map(u => { const p = lead(u), d = dirAt(u); return [p[0] + d[0] * depth(u), p[1] + d[1] * depth(u)]; });
  const cov = new Path2D();
  const e = along(0, 1, 30, u => lead(u));
  cov.moveTo(...e[0]); for (const q of e) cov.lineTo(...q);
  for (let i = inner.length - 1; i >= 0; i--) {
    const q = inner[i], p = i < inner.length - 1 ? inner[i + 1] : e[e.length - 1], d = dirAt(us[i]);
    cov.quadraticCurveTo((p[0] + q[0]) / 2 + d[0] * 9 * K, (p[1] + q[1]) / 2 + d[1] * 9 * K, q[0], q[1]);
  }
  cov.closePath();
  e.forEach(grow); inner.forEach(grow);
  return { feathers, cov, lead, inner, box: [box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4] };
})();
const flyWing = dark => (G, o) => {
  const tint = dark ? mix(INK.prussian, INK.ink, 0.2) : mix(INK.prussian, INK.page, 0.6);
  for (const f of WING.feathers) {
    G.paper(f.path); wash(G, o, f.path, tint, 0.45);
    const tone = (x, y) => clamp((f.primary ? 0.26 : 0.16) + dark * 0.28 + 0.42 * clamp(((x - f.R0[0]) * f.d[0] + (y - f.R0[1]) * f.d[1]) / f.len));
    G.hatch(f.path, { tone, angle: f.a, spacing: 3.2, cross: 0.72, cross2: 1, seed: `wf${f.len}` });
    G.stroke(along(0.12, 0.93, 10, t => f.shaft(t)), 1.5);
    G.line(f.path, 1.4);
  }
  G.paper(WING.cov); wash(G, o, WING.cov, tint, 0.45);
  G.hatch(WING.cov, { tone: (x, y) => clamp(0.2 + dark * 0.28 + 0.16 * clamp((y + 140) / 140)), angle: -0.75, spacing: 3.2, cross: 0.62, cross2: 0.95, seed: 'wc' });
  // two rows of small coverts inside the band, scalloped like roof tiles
  for (const f of [0.36, 0.68]) {
    const row = new Path2D(), pts = along(0.04, 0.97, 18, u => { const p = WING.lead(u), q = WING.inner[Math.round(u * 11)]; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f)]; });
    row.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1]; row.quadraticCurveTo((a[0] + b[0]) / 2 - dy * 0.45, (a[1] + b[1]) / 2 + dx * 0.45, b[0], b[1]); }
    G.c.strokeStyle = INK.ink; G.c.lineWidth = 1.4; G.c.stroke(row);
  }
  G.line(WING.cov, 1.6);
};
const flyer = {
  size: 560,
  order: ['farwing', 'rudder', 'envelope', 'gondola', 'boiler', 'prop', 'wing'],
  move: t => { const s = stepped(t, 12); return { wing: -0.2 + 0.26 * Math.sin(s * 8), farwing: -0.12 + 0.26 * Math.sin(s * 8 - 0.35), prop: s * 7, rudder: 0.12 * Math.sin(s * 1.6), gondola: 0.035 * Math.sin(s * 2.1), envelope: 0.015 * Math.sin(s * 1.2) }; },
  anchors: { wing: ['wing', [-96, -150]], prop: ['prop', [0, 0]], boiler: ['boiler', [-144, 8]], rudder: ['rudder', [-272, -170]], chimney: ['boiler', [-144, -102]] },
  parts: {
    envelope: {
      box: [-232, -248, 232, -92], pivot: [0, 0], at: [0, 0],
      draw(G, o) {
        const xs = along(-229, 229, 110, x => x);
        const hull = P([...xs.map(x => [x, FLY_Y - flyR(x)]), ...xs.slice().reverse().map(x => [x, FLY_Y + flyR(x)])]);
        G.paper(hull); wash(G, o, hull, INK.ochre, 0.5);
        const tone = T.scale(T.revolveX(flyR, FLY_Y, { k: 1.1 }), 0.85);
        const lines = Array.from({ length: 40 }, (_, k) => { const ph = -Math.PI / 2 + ((k + 0.5) / 40) * Math.PI; return xs.map(x => [x, FLY_Y + flyR(x) * Math.sin(ph), Math.cos(ph) * 1.1]); });
        G.flow(lines, { tone, max: 4, path: hull });
        // the net over the silk
        clipped(G, hull, () => {
          for (let k = -12; k <= 12; k++) {
            G.stroke(along(-1, 1, 30, u => { const x = k * 38 + u * 120; return [x, FLY_Y + flyR(x) * u * 1.02]; }), 1);
            G.stroke(along(-1, 1, 30, u => { const x = k * 38 - u * 120; return [x, FLY_Y + flyR(x) * u * 1.02]; }), 1);
          }
        });
        G.line(hull, 2.2);
      },
    },
    rudder: {
      box: [-306, -236, -214, -104], pivot: [-224, FLY_Y], at: [-224, FLY_Y], parent: 'envelope', pin: true,
      draw(G, o) {
        const r = P([[-222, FLY_Y - 10], [-286, FLY_Y - 62], [-304, FLY_Y + 2], [-286, FLY_Y + 60], [-222, FLY_Y + 10]]);
        G.paper(r); wash(G, o, r, INK.rose, 0.6);
        G.hatch(r, { tone: T.lin(-222, 0, -304, 0, 0.2, 0.6), angle: 0, spacing: 3.8, cross: 0.7, cross2: 1 });
        for (const y of [-40, 0, 40]) G.stroke([[-224, FLY_Y + y * 0.2], [-292, FLY_Y + y]], 1.4);
        G.line(r, 1.7);
      },
    },
    gondola: {
      box: [-232, -122, 226, 128], pivot: [0, -96], at: [0, -96], parent: 'envelope', pin: true,
      draw(G, o) {
        for (const [a, b] of [[-186, -192], [-70, -74], [40, 44], [124, 132]]) {
          const y0 = FLY_Y + flyR(a) - 6, strut = P([[a - 3, y0], [a + 3, y0], [b + 3, 42], [b - 3, 42]]);
          G.paper(strut); wash(G, o, strut, INK.kraft, 0.5); G.line(strut, 1.2, { heavy: 0 });
        }
        G.stroke([[196, 70], [234, 70]], 4);
        const hull = new Path2D();
        hull.moveTo(-196, 40); hull.lineTo(170, 40); hull.quadraticCurveTo(200, 36, 218, 8);
        hull.quadraticCurveTo(214, 80, 160, 112); hull.quadraticCurveTo(0, 126, -150, 116);
        hull.quadraticCurveTo(-196, 100, -206, 52); hull.closePath();
        hull.box = [-206, 8, 218, 124];
        G.paper(hull); wash(G, o, hull, INK.kraft, 0.62);
        G.hatch(hull, { tone: T.lin(0, 40, 0, 124, 0.2, 0.7), angle: 0.02, spacing: 3.8, cross: 0.62, cross2: 1 });
        clipped(G, hull, () => { for (const y of [62, 84, 104]) G.stroke(along(-210, 220, 20, x => [x, y + (x / 220) ** 2 * -14]), 1.6); });
        for (let x = -170; x < 160; x += 36) G.dot(x, 50, 2.6);
        G.line(hull, 2.2);
        const rail = R(-200, 34, 176, 44);
        G.paper(rail); wash(G, o, rail, INK.kraft, 0.7); G.hatch(rail, { tone: 0.55, angle: 0, spacing: 3, cross: 1, cross2: 1 }); G.line(rail, 1.6);
      },
    },
    boiler: {
      box: [-182, -110, -100, 46], pivot: [-144, 40], at: [-144, 40], parent: 'gondola', pin: false,
      draw(G, o) {
        const stack = P([[-153, -40], [-153, -88], [-160, -100], [-128, -100], [-135, -88], [-135, -40]]);
        G.paper(stack); wash(G, o, stack, INK.ink, 0.3); G.hatch(stack, { tone: T.cyl(-153, 0, -135, 0, 9), angle: Math.PI / 2, spacing: 2.8, cross: 0.8, cross2: 1 });
        G.stroke([[-160, -100], [-128, -100]], 2.4); G.line(stack, 1.4);
        const body = new Path2D(); body.moveTo(-178, 40); body.lineTo(-178, -14); body.quadraticCurveTo(-178, -44, -144, -46); body.quadraticCurveTo(-110, -44, -110, -14); body.lineTo(-110, 40); body.closePath(); body.box = [-178, -46, -110, 40];
        G.paper(body); wash(G, o, body, mix(INK.kraft, INK.stamp, 0.45), 0.6);
        G.hatch(body, { tone: T.cyl(-178, 0, -110, 0, 34), angle: Math.PI / 2, spacing: 3.4, cross: 0.6, cross2: 1 });
        for (const y of [-16, 12, 34]) { G.stroke([[-178, y], [-110, y]], 1.4); for (let x = -173; x < -110; x += 9) G.dot(x, y - 4, 1.6); }
        const gauge = O(-144, -2, 10); G.paper(gauge); G.line(gauge, 1.5, { heavy: 0 }); G.stroke([[-144, -2], [-138, -8]], 1.3);
        G.line(body, 2);
      },
    },
    prop: {
      box: [-48, -48, 48, 48], pivot: [0, 0], at: [238, 70], parent: 'gondola', pin: true,
      draw(G, o) {
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU, b = Oe(Math.cos(a) * 26, Math.sin(a) * 26, 22, 9, a);
          G.paper(b); wash(G, o, b, INK.kraft, 0.6);
          G.hatch(b, { tone: 0.45, angle: a + 0.6, spacing: 2.8, cross: 1, cross2: 1 });
          G.line(b, 1.4, { heavy: 0 });
        }
      },
    },
    farwing: { box: WING.box, pivot: [0, 0], at: [-4, FLY_Y - 52], parent: 'envelope', draw: flyWing(1) },
    wing: { box: WING.box, pivot: [0, 0], at: [22, FLY_Y - 34], parent: 'envelope', pin: true, draw: flyWing(0) },
  },
};

// ---------------------------------------------------------------- portraits (silhouettes, the jaw on a pin)

/**
 * A closed outline through points, smooth except at points marked [x, y, 1], which stay sharp
 * (a nose, a lip, the points of a collar).
 */
const outline = pts => {
  const n = pts.length, p = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  p.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i], m = mid(a, pts[(i + 1) % n]);
    if (a[2]) { p.lineTo(a[0], a[1]); p.lineTo(m[0], m[1]); } else p.quadraticCurveTo(a[0], a[1], m[0], m[1]);
  }
  p.closePath();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  p.box = [x0, y0, x1, y1];
  return p;
};
/** The oval frame a silhouette was mounted in: gilt moulding, a row of beads, a bow on top. */
const ovalFrame = {
  box: [-168, -246, 168, 210], pivot: [0, 0], at: [0, 0],
  draw(G, o) {
    const cy = -10;
    const outer = Oe(0, cy, 162, 206), inner = Oe(0, cy, 138, 182);
    G.paper(outer);
    const rim = new Path2D(); rim.addPath(outer); rim.ellipse(0, cy, 138, 182, 0, TAU, 0, true); rim.box = outer.box;
    wash(G, o, rim, INK.ochre, 0.62);
    const ringTone = (x, y) => {
      const u = Math.hypot(x / 150, (y - cy) / 194), s = clamp((u - 1) / 0.065, -1, 1), nz = Math.sqrt(1 - s * s), a = Math.atan2((y - cy) / 194, x / 150);
      return clamp(1 - 1.25 * Math.max(0, Math.cos(a) * s * -0.5 + Math.sin(a) * s * -0.62 + nz * 0.6) + 0.12);
    };
    const rings = [];
    for (let k = 0; k <= 7; k++) { const rx = 139 + k * 3.2, ry = 183 + k * 3.3; rings.push(along(0, TAU, 160, t => [Math.cos(t) * rx, cy + Math.sin(t) * ry])); }
    G.flow(rings, { tone: ringTone, max: 2.6 });
    for (let k = 0; k < 64; k++) { const t = (k / 64) * TAU; G.dot(Math.cos(t) * 150, cy + Math.sin(t) * 194, 2.4); G.dot(Math.cos(t) * 150 - 0.8, cy + Math.sin(t) * 194 - 0.8, 0.9, INK.page); }
    G.line(outer, 2.2); G.line(inner, 1.6, { heavy: 0 });
    G.paper(inner, '#efe6cf');
    G.hatch(inner, { tone: (x, y) => (Math.hypot(x / 138, (y - cy) / 182) > 0.955 ? 0.24 : 0.05), angle: 0.78, spacing: 4.2, cross: 1, cross2: 1, seed: 'oval' });
    // a ribbon bow on top
    const loops = [C([[0, -214], [-40, -244], [-62, -230], [-44, -212]]), C([[0, -214], [40, -244], [62, -230], [44, -212]])];
    const tails = [P([[-4, -212], [-30, -184], [-22, -180], [-14, -190], [0, -210]]), P([[4, -212], [30, -184], [22, -180], [14, -190], [0, -210]])];
    for (const l of [...tails, ...loops]) { G.paper(l); wash(G, o, l, INK.rose, 0.65); G.hatch(l, { tone: 0.35, angle: 0.5, spacing: 3.4, cross: 1, cross2: 1 }); G.line(l, 1.5); }
    const knot = Oe(0, -214, 9, 8); G.paper(knot); wash(G, o, knot, INK.rose, 0.7); G.hatch(knot, { tone: 0.6, angle: 0.5, spacing: 3, cross: 1, cross2: 1 }); G.line(knot, 1.5);
  },
};
const silhouette = (pts, seam = null) => (G) => {
  const p = outline(pts);
  G.c.fillStyle = INK.ink; G.c.fill(p);
  G.c.strokeStyle = INK.ink; G.c.lineWidth = 1.2; G.c.stroke(p);
  // the jaw reaches a little under the head along its cut, so no paper shows through the joint
  if (seam) G.stroke(seam, 6, { color: INK.ink });
};
/** A gentleman: hair brushed up at the front, a high collar and a cravat. */
const GENT = {
  head: [[-6, -162], [30, -158], [52, -146], [64, -132, 1], [58, -124], [66, -112], [70, -98], [68, -90, 1], [74, -80], [86, -66], [98, -54, 1], [92, -49], [80, -47, 1], [80, -41], [86, -35, 1], [74, -30, 1],
    [-2, -40, 1], [56, 16, 1],
    [44, 22], [46, 32], [44, 40, 1], [66, 50, 1], [56, 58], [68, 66], [60, 76, 1], [82, 88], [96, 112, 1], [60, 134], [0, 144], [-60, 134], [-98, 112, 1], [-86, 88], [-64, 66, 1], [-50, 40], [-52, 16], [-66, -6], [-84, -40], [-88, -80], [-74, -122], [-46, -150]],
  jaw: [[74, -30, 1], [84, -24, 1], [76, -16], [84, -4], [78, 8], [56, 16, 1], [-2, -40, 1]],
  ear: [-2, -40],
};
/** A lady: hair gathered in a bun, a ruffled collar. */
const LADY = {
  head: [[-10, -152], [26, -150], [50, -136], [58, -120, 1], [60, -106], [62, -94], [60, -86, 1], [66, -76], [80, -60], [86, -53, 1], [80, -49], [70, -47, 1], [72, -42], [77, -37, 1], [68, -33, 1],
    [-4, -44, 1], [52, 8, 1],
    [40, 16], [36, 30], [38, 50, 1], [52, 58, 1], [44, 64, 1], [58, 70, 1], [48, 77, 1], [62, 84, 1], [86, 100], [96, 116, 1], [60, 136], [0, 144], [-60, 136], [-96, 116, 1], [-86, 96], [-60, 72], [-46, 42], [-48, 16], [-62, 2], [-98, -6], [-122, -36], [-118, -78], [-92, -98], [-84, -122], [-52, -148]],
  jaw: [[68, -33, 1], [76, -28, 1], [70, -21], [74, -12], [70, -2], [52, 8, 1], [-4, -44, 1]],
  ear: [-4, -44],
};
const portrait = who => ({
  size: 330,
  order: ['frame', 'head', 'jaw'],
  move: t => ({ jaw: 0 }),
  anchors: { mouth: ['head', [90, -30]], top: ['frame', [0, -246]] },
  parts: {
    frame: ovalFrame,
    head: { box: [-124, -166, 100, 146], pivot: [0, 0], at: [0, 6], parent: 'frame', margin: 0, draw: silhouette(who.head) },
    jaw: { box: [-10, -50, 90, 24], pivot: who.ear, at: who.ear, parent: 'head', margin: 0, pin: true, draw: silhouette(who.jaw, [who.jaw[0], who.jaw[who.jaw.length - 1], who.jaw[who.jaw.length - 2]].map(([x, y]) => [x, y])) },
  },
});
const bust = portrait(GENT);
const lady = portrait(LADY);
/** How far a jaw drops while someone talks: syllables at about five a second, shot on twos. */
export const talk = (time, from = 0, to = Infinity) => {
  if (time < from || time > to) return 0;
  const s = stepped(time, 12);
  return 0.16 * Math.max(0, Math.sin(s * 15.7)) * (0.6 + 0.4 * Math.abs(Math.sin(s * 3.1)));
};

// ---------------------------------------------------------------- figure

export const THINGS = { balloon, bird, butterfly, gear, watch, hand, key, bulb, airship, cloud, sun, bust, lady, flyer };
export const THING_NAMES = Object.keys(THINGS).filter(k => THINGS[k].order.length);

/** The bounds of a thing at rest, in its own units: [x0, y0, x1, y1]. */
export function extent(th) {
  if (typeof th === 'string') th = THINGS[th] || THINGS.balloon;
  if (th.extent) return th.extent;
  const off = id => { const p = th.parts[id], o = p.parent ? off(p.parent) : [0, 0]; return [o[0] + p.at[0] - p.pivot[0], o[1] + p.at[1] - p.pivot[1]]; };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of th.order) { const [dx, dy] = off(id), b = th.parts[id].box; x0 = Math.min(x0, b[0] + dx); y0 = Math.min(y0, b[1] + dy); x1 = Math.max(x1, b[2] + dx); y1 = Math.max(y1, b[3] + dy); }
  th.extent = [x0, y0, x1, y1];
  return th.extent;
}

/**
 * Draws a thing at (x, y): `r` about half its width (or `s` its scale, or `fit` [w, h] a box it
 * fills, centred on (x, y)), turned by `a`.
 * `t` drives its idle motion; `pose` sets part angles ({wing: 0.3}) and squashes ({leftSx: 0.5}).
 * `tint` false prints it plain, `lift` how far it stands off the sheet, `pins` false hides the
 * fasteners; `hide` lists parts not drawn (yet), `offset` {part: [dx, dy]} moves a part off its
 * joint. Returns {at(part, [x, y]) → world point, anchor(name) → world point}.
 */
export function figure(S, name, x, y, { r = null, s = null, fit = null, a = 0, pose = {}, t = 0, tint = true, lift = 5, pins: showPins = true, flip = false, alpha = 1, hide = [], offset = {} } = {}) {
  const th = THINGS[name] && THINGS[name].order.length ? THINGS[name] : THINGS.balloon;
  const ex = extent(th);
  let k = s ?? (r ? r / (th.size / 2) : 1);
  let ox = 0, oy = 0;
  if (fit) { k = Math.min(fit[0] / (ex[2] - ex[0]), fit[1] / (ex[3] - ex[1])); ox = -(ex[0] + ex[2]) / 2; oy = -(ex[1] + ex[3]) / 2; }
  const ps = { ...(th.move ? th.move(t) : {}), ...pose };
  const base = new DOMMatrix().translate(x, y).rotate((a * 180) / Math.PI).scale(flip ? -k : k, k).translate(ox, oy);
  const M = {};
  const mat = id => {
    if (M[id]) return M[id];
    const p = th.parts[id];
    const off = offset[id] || [0, 0];
    let m = (p.parent ? mat(p.parent) : base).translate(p.at[0] + off[0], p.at[1] + off[1]).rotate(((ps[id] || 0) * 180) / Math.PI);
    if (ps[`${id}Sx`] !== undefined) m = m.scale(ps[`${id}Sx`], 1);
    M[id] = m.translate(-p.pivot[0], -p.pivot[1]);
    return M[id];
  };
  const res = resFor(S, k);
  const c = S.c;
  const pins = [];
  for (const id of th.order) {
    if (hide.includes(id)) continue;
    const p = th.parts[id], m = mat(id);
    const sp = cutout(`${name}:${id}:${tint ? 1 : 0}`, { box: p.box, scale: res, margin: p.margin ?? 6, draw: G => p.draw(G, { tint }), holes: p.holes || null });
    c.save();
    c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (alpha < 1) c.globalAlpha *= alpha;
    const kk = 1 / sp.scale;
    const draw = () => c.drawImage(sp.canvas, sp.x0, sp.y0, sp.canvas.width * kk, sp.canvas.height * kk);
    if (lift > 0) S.lifted(lift * (p.parent ? 0.8 : 1), draw); else draw();
    c.restore();
    if (p.pin) pins.push(m.transformPoint(new DOMPoint(p.pivot[0], p.pivot[1])));
  }
  if (showPins && alpha >= 1) for (const q of pins) S.fastener(q.x, q.y, Math.max(6, 11 * Math.sqrt(k)));
  return {
    at: (id, [px, py]) => { const q = mat(id).transformPoint(new DOMPoint(px, py)); return [q.x, q.y]; },
    anchor: nm => { const an = th.anchors[nm]; if (!an) return [x, y]; const q = mat(an[0]).transformPoint(new DOMPoint(an[1][0], an[1][1])); return [q.x, q.y]; },
    k,
  };
}
