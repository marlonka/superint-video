/**
 * briefing-board study: what the wall is about. Three prototype wall consoles of our own design
 * for the outdoor unit of a heat pump, tested side by side and scored, and the geometry they are
 * made of, which the drawings (print.js) and the photographs (photos.js) both take from here, so a
 * drawing's dimensions and a photograph's shape are the same part.
 *
 * A console stands in x (out from the wall, 0 at the wall), y (up, 0 at the foot of its wall
 * plate) and z (across, 0 in its middle). Its parts are prisms: an outline with holes in one plane
 * ('xy' the side profile, 'xz' a top flange, 'zy' a wall flange), extruded between d0 and d1 along
 * the third axis. Units are millimetres.
 */
import { num, list, clamp } from './kit.js';

// ---------------------------------------------------------------- the options

export const OPTION_COLORS = ['#2f6fd6', '#e07b1c', '#2c9a6a'];

/** The three prototypes as tested (the defaults of every block). */
export const OPTIONS = [
  { key: 'A', kind: 'angle', name: 'Stahlwinkel', spec: 'Stahl, feuerverzinkt, geschweißt', mat: 'S235JR, feuerverzinkt', mass: 3.2, cost: 38, fail: 6.8, defl: 2.4, freq: 18, drawing: 'WK-A-01' },
  { key: 'B', kind: 'cast', name: 'Alu-Guss', spec: 'Aluminiumguss, gestrahlt, verrippt', mat: 'EN AC-AlSi7Mg0,3 T6', mass: 1.9, cost: 64, fail: 9.2, defl: 0.9, freq: 31, drawing: 'WK-B-02' },
  { key: 'C', kind: 'lattice', name: 'Gitterdruck', spec: 'PA12 mit Glasfaser, lasergesintert', mat: 'PA12-GF30, SLS', mass: 1.1, cost: 92, fail: 4.1, defl: 3.8, freq: 12, drawing: 'WK-C-03' },
];

/** The criteria and their weights (per cent), and each option's points from 1 to 5. */
export const CRITERIA = 'Tragkraft 25 | Steifigkeit 20 | Schwingung 20 | Gewicht 10 | Kosten 15 | Korrosion 10';
export const SCORES = { A: '3 3 3 2 5 2', B: '5 5 5 4 3 5', C: '2 2 1 5 2 4' };

/** Criteria from a prop: "Name weight | …" → [{name, weight}]. Weights are normalised to 100. */
export function criteriaOf(text) {
  const rows = list(text).map(s => { const m = s.match(/^(.*?)[\s:]+(\d+(?:[.,]\d+)?)\s*%?$/); return m ? { name: m[1].trim(), weight: num(m[2], 1) } : { name: s, weight: 1 }; });
  const sum = rows.reduce((a, r) => a + r.weight, 0) || 1;
  return rows.slice(0, 8).map(r => ({ ...r, w: r.weight / sum }));
}

/** Points from a prop ("3 3 5 …"), one per criterion, clamped to 1–5. */
export const pointsOf = (text, n) => {
  const p = String(text ?? '').split(/[\s,;|]+/).filter(Boolean).map(v => clamp(Math.round(num(v, 3)), 1, 5));
  return Array.from({ length: n }, (_, i) => p[i] ?? 3);
};

/**
 * The study from a block's props: options (names from `options`, the rest from OPTIONS), criteria,
 * points, weighted totals and the winner (the highest total, or `winner` when given).
 */
export function studyOf(props = {}) {
  const names = list(props.options ?? OPTIONS.map(o => o.name).join(' | '));
  const crit = criteriaOf(props.criteria ?? CRITERIA);
  const options = OPTIONS.map((o, i) => {
    const pts = pointsOf(props[`points${o.key}`] ?? SCORES[o.key], crit.length);
    const total = pts.reduce((a, p, j) => a + p * crit[j].w, 0);
    return { ...o, i, name: names[i] || o.name, color: OPTION_COLORS[i], pts, total };
  });
  let win = options.reduce((a, o) => (o.total > a.total ? o : a), options[0]);
  const forced = String(props.winner ?? '').trim().toUpperCase();
  if (forced && options.some(o => o.key === forced)) win = options.find(o => o.key === forced);
  return { options, crit, win };
}

/** A number as the page prints it: decimal comma. */
export const de = (v, d = 1) => Number(v).toLocaleString('de', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------------------------------------------------------------- the tests

/**
 * The force over the deflection of an option's load test, from its stiffness (the deflection at
 * the service load of 1.5 kN) and its breaking load: elastic, then yielding (steel), or breaking
 * where it stands (cast), or softening (printed). Returns [[s mm, F kN], …] up to the break, and
 * the fall after it.
 */
export function loadCurve(o) {
  const k = 1.5 / o.defl, F = o.fail, pts = [];
  if (o.kind === 'angle') {
    const sy = (0.72 * F) / k, sEnd = sy * 2.6;
    for (let i = 0; i <= 40; i++) { const s = (sEnd * i) / 40; const f = s <= sy ? k * s : 0.72 * F + 0.28 * F * (1 - Math.exp(-(s - sy) / (sy * 0.55))); pts.push([s, Math.min(F, f)]); }
    pts.push([sEnd * 1.04, F * 0.86], [sEnd * 1.08, F * 0.55]);
  } else if (o.kind === 'cast') {
    const sb = (F / k) * 1.06;
    for (let i = 0; i <= 30; i++) { const s = (sb * i) / 30; pts.push([s, k * s * (1 - 0.06 * (s / sb) ** 3)]); }
    pts.push([sb * 1.01, 0.18 * F]);
  } else {
    const sb = (F / k) * 1.55;
    for (let i = 0; i <= 36; i++) { const s = (sb * i) / 36; pts.push([s, F * (1 - Math.exp(-(k * s) / F * 1.25)) / (1 - Math.exp(-1.25 * sb * k / F)) ]); }
    pts.push([sb * 1.03, 0.35 * F]);
  }
  return pts;
}

/** The point of the break on a load curve (its highest force). */
export const breakOf = pts => pts.reduce((a, p) => (p[1] > a[1] ? p : a), pts[0]);

/** The vibration test: amplitude (dB) of a console carrying the unit over frequency (Hz). */
export function response(o, f) {
  const f0 = o.freq, z = 0.06;
  const r = f / f0, h = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2);
  return 20 * Math.log10(h);
}

// ---------------------------------------------------------------- geometry

/** A rectangle outline (counter-clockwise) [u0, v0]–[u1, v1]. */
export const rectOutline = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** A slot (clockwise, a hole) along u, length l, width w, centred at (u, v). */
export function slot(u, v, l, w, n = 10) {
  const r = w / 2, pts = [];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; pts.push([u + (l / 2 - r) + Math.cos(a) * r, v + Math.sin(a) * r]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; pts.push([u - (l / 2 - r) + Math.cos(a) * r, v + Math.sin(a) * r]); }
  return pts.reverse();
}

/** A round hole (clockwise). */
export const roundHole = (r, u, v, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; }).reverse();

/** A convex polygon (counter-clockwise) moved inwards by d, its corners rounded with radius rc. */
export function inset(poly, d, rc = 0, steps = 5) {
  const n = poly.length, lines = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const nx = -dy / l, ny = dx / l; // left of travel = inside for ccw
    lines.push({ p: [a[0] + nx * (d + rc), a[1] + ny * (d + rc)], d: [dx / l, dy / l], n: [nx, ny] });
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const L1 = lines[(i + n - 1) % n], L2 = lines[i];
    const den = L1.d[0] * L2.d[1] - L1.d[1] * L2.d[0];
    const t = ((L2.p[0] - L1.p[0]) * L2.d[1] - (L2.p[1] - L1.p[1]) * L2.d[0]) / den;
    const c = [L1.p[0] + L1.d[0] * t, L1.p[1] + L1.d[1] * t];
    if (rc <= 0) { out.push(c); continue; }
    // round the corner: an arc of radius rc about c, from the previous edge's normal to the next's
    let a0 = Math.atan2(-L1.n[1], -L1.n[0]), a1 = Math.atan2(-L2.n[1], -L2.n[0]);
    while (a1 < a0) a1 += Math.PI * 2;
    for (let k = 0; k <= steps; k++) { const a = a0 + ((a1 - a0) * k) / steps; out.push([c[0] + Math.cos(a) * rc, c[1] + Math.sin(a) * rc]); }
  }
  return out;
}

const L = 450, H = 300;

/**
 * The parts of a console of `kind`: [{plane, outer, holes, d0, d1, role}], and its overall sizes,
 * the slots in its top (x of each), the holes in its wall plate (y of each) and their sizes.
 */
export function consoleOf(kind) {
  if (kind === 'angle') {
    const t = 4, W = 40, z0 = -20, z1 = 20;
    const slots = [170, 390], holes = [55, 245];
    const brace = (() => {
      // a flat bar 30 × 6 from the foot of the wall angle to under the arm
      const a = [t + 30, 62], b = [330, H - 38], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * 15, ny = dx / l * 15;
      return [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]];
    })();
    return {
      kind, L, H, W, slots, holes, slot: [30, 12], hole: 11,
      parts: [
        { plane: 'zy', outer: rectOutline(z0, 0, z1, H), holes: holes.map(y => slot(-4, y, 11, 11).map(([u, v]) => [u, v])), d0: 0, d1: t, role: 'wall' },
        { plane: 'xy', outer: rectOutline(0, 0, W, H - t), holes: [], d0: z1 - t, d1: z1, role: 'web' },
        { plane: 'xz', outer: rectOutline(0, z0, L, z1), holes: slots.map(x => slot(x, -4, 30, 12)), d0: H - t, d1: H, role: 'top' },
        { plane: 'xy', outer: rectOutline(t, H - W, L, H - t), holes: [], d0: z1 - t, d1: z1, role: 'web' },
        { plane: 'xy', outer: brace, holes: [], d0: z1 - 10, d1: z1 - 4, role: 'brace' },
      ],
    };
  }
  if (kind === 'cast') {
    const W = 50, z0 = -25, z1 = 25, tf = 10, tw = 10;
    const slots = [175, 385], holes = [45, 255];
    // the side profile: a triangle with a hollowed hypotenuse, its arm tapering to the tip
    const outer = [[tw, 18], [tw + 30, 18]];
    for (let i = 0; i <= 14; i++) { const u = i / 14, x = tw + 30 + (L - 22 - tw - 30) * u, y = 18 + (H - tf - 26 - 18) * (u ** 1.35); outer.push([x, y]); }
    outer.push([L, H - tf - 12], [L, H - tf], [tw, H - tf]);
    const pocket = inset([[tw + 10, 40], [L - 90, H - tf - 48], [tw + 10, H - tf - 10]], 22, 16);
    const pocketRim = inset([[tw + 10, 40], [L - 90, H - tf - 48], [tw + 10, H - tf - 10]], 12, 10);
    return {
      kind, L, H, W, slots, holes, slot: [30, 12], hole: 11,
      parts: [
        { plane: 'zy', outer: rectOutline(z0, 0, z1, H), holes: holes.map(y => roundHole(5.5, 0, y)), d0: 0, d1: tw, role: 'wall' },
        { plane: 'xz', outer: rectOutline(0, z0, L, z1), holes: slots.map(x => slot(x, 0, 30, 12)), d0: H - tf, d1: H, role: 'top' },
        { plane: 'xy', outer, holes: [pocketRim.slice().reverse()], d0: -11, d1: 11, role: 'rim' },
        { plane: 'xy', outer: pocketRim, holes: [pocket.slice().reverse()], d0: -4, d1: 4, role: 'web' },
        { plane: 'xy', outer: [[tw, 18], [tw + 26, 18], [tw + 26, 40], [tw, 60]], holes: [], d0: z0 + 2, d1: z1 - 2, role: 'foot' },
      ],
      pocket, pocketRim, profile: outer,
    };
  }
  // the printed lattice: a truss of 22 mm bars with five triangular openings, 30 mm thick
  const W = 44, z0 = -22, z1 = 22, tf = 8, tw = 8, b = 11;
  const slots = [175, 385], holes = [40, 260];
  const T = [[tw, H - tf], [160, H - tf], [305, H - tf], [L, H - tf]];
  const hy = x => 16 + ((H - tf - 16) * (x - tw)) / (L - tw);
  const Hn = [[tw, 16], [160, hy(160)], [305, hy(305)]];
  const tris = [[Hn[0], T[1], T[0]], [Hn[0], Hn[1], T[1]], [Hn[1], T[2], T[1]], [Hn[1], Hn[2], T[2]], [Hn[2], T[3], T[2]]];
  const openings = tris.map(tr => inset(ccwOf(tr), b, 7).reverse());
  const outer = [[tw, 16], [L, H - tf - 18], [L, H - tf], [tw, H - tf]];
  return {
    kind, L, H, W, slots, holes, slot: [30, 12], hole: 11,
    parts: [
      { plane: 'zy', outer: rectOutline(z0, 0, z1, H), holes: holes.map(y => roundHole(5.5, 0, y)), d0: 0, d1: tw, role: 'wall' },
      { plane: 'xz', outer: rectOutline(0, z0, L, z1), holes: slots.map(x => slot(x, 0, 30, 12)), d0: H - tf, d1: H, role: 'top' },
      { plane: 'xy', outer, holes: openings, d0: -15, d1: 15, role: 'truss' },
    ],
    openings,
  };
}

function ccwOf(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? pts.slice().reverse() : pts;
}

/**
 * A part's outline seen in a view: 'front' (x right, y up), 'top' (x right, z down the page) or
 * 'side' (z right, y up). Returns {outer, holes} (holes only where the view looks at them face on).
 */
export function viewOf(part, view) {
  const xs = (pts, i) => pts.map(p => p[i]);
  const span = (pts, i) => [Math.min(...xs(pts, i)), Math.max(...xs(pts, i))];
  const R = (u0, u1, v0, v1) => ({ outer: rectOutline(u0, v0, u1, v1), holes: [] });
  const { plane, outer, holes, d0, d1 } = part;
  if (view === 'front') {
    if (plane === 'xy') return { outer, holes };
    if (plane === 'xz') { const [a, b] = span(outer, 0); return R(a, b, d0, d1); }
    const [a, b] = span(outer, 1); return R(d0, d1, a, b);
  }
  if (view === 'top') {
    if (plane === 'xz') return { outer, holes };
    if (plane === 'xy') { const [a, b] = span(outer, 0); return R(a, b, d0, d1); }
    const [a, b] = span(outer, 0); return R(d0, d1, a, b);
  }
  if (plane === 'zy') return { outer, holes };
  if (plane === 'xy') { const [a, b] = span(outer, 1); return R(d0, d1, a, b); }
  const [a, b] = span(outer, 1); return R(a, b, d0, d1);
}
