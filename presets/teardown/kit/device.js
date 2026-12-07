// The invented device of the teardown and the order it comes apart in: a round speaker of our own
// design, 86 mm across and 45 mm high (without its rubber foot). Every part is one body built where it sits in the assembly
// (the screws are copies of one), with its item number (the order it comes off in), how far it travels along the device's axis to
// its place in the exploded view, its extent, and the dimension the callouts draw on it. A program
// runs it: the screws back out first, turning by their pitch, and drop away; the parts lift off one by
// one from the top and settle; later they go back in the reverse order, the screws last. Every
// position is a pure function of time. Units mm, y up; `scale` makes the whole design larger or
// smaller, and every dimension it reports scales with it.
import { M, v3, clamp } from './m.js';
import { Geo, box, lathe, prism, circle, hole, ccw, TAU } from './forms.js';

const T = M.T, RY = M.RY, RX = M.RX, RZ = M.RZ;
export const MAT = {
  plastic: { kind: 'plastic', rough: .4 },
  plasticD: { kind: 'plastic', rough: .5 },
  cone: { kind: 'plastic', rough: .82 },
  knit: { kind: 'knit', rough: .95 },
  mask: { kind: 'mask', rough: .42 },
  alu: { kind: 'anod', rough: .2, finish: 'turned' },
  steel: { kind: 'steel', rough: .14, finish: 'turned' },
  oxide: { kind: 'oxide', rough: .35, finish: 'turned' },
  rubber: { kind: 'rubber', rough: .75 },
  foil: { kind: 'blast', rough: .42 },
  ceramic: { kind: 'enamel', rough: .4 },
};
export const COL = { shell: '#e9e9e6', graphite: '#34373b', mask: '#1d2738', alu: '#d2d4d7', aluDark: '#6c7076', foil: '#c9cbce', rubber: '#2a2b2e', ceramic: '#d9d1bf', white: '#f3f2ee', paper: '#b9b1a3' };
const eio = x => (x <= 0 ? 0 : x >= 1 ? 1 : x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Millimetres the way a drawing writes them, in the page's locale: 86, 29,2, 2,5. */
export const mm = (v, lang = document.documentElement.lang || 'de') => (Math.round(v * 10) / 10).toLocaleString(lang, { maximumFractionDigits: 1 });

/**
 * The speaker. Options: c (the centre of its base, mm), accent (the knit cover), screws (3–8, on a
 * circle of 38), scale (1 = 86 mm across). Returns its parts and the functions that pose and measure it.
 */
export function speaker(S, { c = [0, 260, 0], accent = '#2b3ddb', screws: nS = 6, scale = 1 } = {}) {
  const P = [];
  const part = (id, key, geo, o = {}) => { const mesh = geo ? S.mesh(geo, o.mesh || {}) : null; const p = { id, key, mesh, qty: 1, travel: 0, ...o }; P.push(p); return p; };
  nS = Math.round(clamp(nS, 3, 8));
  // 1 · pan-head machine screws M2,5 × 16 from below, the thread cut at its pitch
  const pitch = .45, sg = new Geo(), prof = [[0, -2.2], [2.3, -2.2], [2.6, -1.8], [2.6, -.6], [2.25, 0], [1.25, 0]];
  for (let y = .25; y < 15.6; y += pitch) prof.push([1.02, y], [1.25, y + pitch / 2]);
  prof.push([.9, 16], [0, 16]);
  lathe(sg, prof, MAT.oxide, { col: '#ffffff', seg: 20 });
  const screwGroup = S.group(sg, 8);
  const SEAT = 2.2;   // the heads sit flush in counterbores in the floor
  const screwAt = Array.from({ length: nS }, (_, k) => { const a = (k + .5) / nS * TAU; return [Math.cos(a) * 38, SEAT, Math.sin(a) * 38]; });
  part(1, 'screws', null, { qty: nS, r: 2.6, y: SEAT - 1.1, lo: 0, hi: SEAT + 16, spec: s => `M${mm(2.5 * s)} × ${mm(16 * s)}`, dim: { kind: 'axial', lo: SEAT, hi: SEAT + 16, r: 1.25 } });
  // 8 · the lower shell in graphite plastic with its bosses and the rubber foot
  const bg = new Geo();
  lathe(bg, [[0, 0], [40.5, 0], [43, 2.5], [43, 15], [41.2, 15], [41.2, 2], [0, 2]], MAT.plasticD, { col: COL.graphite, seg: 96 });
  for (const [x, , z] of screwAt) bg.with(T(x, 0, z), () => lathe(bg, [[1.5, 2], [3.4, 2], [3.4, 15], [1.5, 15], [1.5, 2]], MAT.plasticD, { col: COL.graphite, seg: 20 }));
  lathe(bg, [[27, -1.5], [33, -1.5], [33.6, -1], [33.6, 0], [27, 0], [27, -1.5]], MAT.rubber, { col: COL.rubber, seg: 72 });
  part(8, 'bottom', bg, { r: 43, y: 8, lo: -1.5, hi: 15, spec: s => `⌀ ${mm(86 * s)}`, dim: { kind: 'dia', r: 43, y: 15 } });
  // 7 · a pouch cell with its tabs
  const cg = new Geo();
  box(cg, [-25, 3, -15], [25, 9, 15], MAT.foil, { ch: 1.4, col: COL.foil });
  box(cg, [-25.6, 3.6, -15.6], [-21, 8.4, 15.6], MAT.plastic, { ch: .8, col: COL.white });
  box(cg, [23, 6, -5], [31, 6.4, -1], MAT.steel, { ch: .1, col: '#ffffff' });
  box(cg, [23, 6, 1], [31, 6.4, 5], MAT.steel, { ch: .1, col: '#ffffff' });
  part(7, 'battery', cg, { travel: 30, r: 25.6, y: 6, lo: 3, hi: 9, spec: s => `${mm(50 * s)} × ${mm(30 * s)} × ${mm(6 * s)}`, dim: { kind: 'len', a: [-25, 9, 0], b: [25, 9, 0] } });
  // 6 · the board: a solder-masked disc with a few parts of its own on top
  const pg = new Geo(), top = 13.6;
  pg.with(M.mul(T(0, 12, 0), RX(-Math.PI / 2)), () => prism(pg, ccw(circle(33, 96)), [hole(1.7, 28, 0, 16), hole(1.7, -14, 24.2, 16), hole(1.7, -14, -24.2, 16)], 0, 1.6, MAT.mask, { col: COL.mask, crease: .3 }));
  box(pg, [-6.5, top, -6.5], [6.5, top + 1.3, 6.5], MAT.oxide, { ch: .3, col: '#ffffff' });
  box(pg, [11, top, -15], [18, top + 1, -8], MAT.oxide, { ch: .25, col: '#ffffff' });
  box(pg, [-19, top, 7], [-12.5, top + 1.2, 10.5], MAT.steel, { ch: .4, col: '#ffffff' });
  box(pg, [-7, top, 17], [7, top + 4, 23.5], MAT.plastic, { ch: .5, col: COL.white });
  box(pg, [12, top, 6], [17, top + 3, 11], MAT.plasticD, { ch: .8, col: COL.graphite });
  const pas = [[-10, -12], [-8, -15], [-5, -12], [0, -16], [4, -12], [8, -18], [20, 2], [22, -2], [-22, -3], [-24, 1], [2, 11], [-2, 12]];
  pas.forEach(([x, z], i) => box(pg, [x - .9, top, z - .45], [x + .9, top + .7, z + .45], MAT.ceramic, { ch: .12, col: i % 3 ? COL.ceramic : '#3a3b3f' }));
  part(6, 'board', pg, { travel: 54, r: 33, y: 12.8, lo: 12, hi: 17.6, spec: s => `⌀ ${mm(66 * s)}`, dim: { kind: 'dia', r: 33, y: 13.6 } });
  // 5 · the driver: magnet between steel plates, basket, cone, dust cap, surround
  const dg = new Geo();
  lathe(dg, [[0, 15], [11.2, 15], [11.2, 16.6], [0, 16.6]], MAT.steel, { col: '#ffffff', seg: 48 });
  lathe(dg, [[0, 16.6], [11, 16.6], [11, 21.2], [0, 21.2]], MAT.oxide, { col: '#ffffff', seg: 48 });
  lathe(dg, [[0, 21.2], [11.2, 21.2], [11.2, 22.8], [0, 22.8]], MAT.steel, { col: '#ffffff', seg: 48 });
  lathe(dg, [[27, 30.2], [30, 30.2], [30, 32.4], [27, 32.4], [27, 30.2]], MAT.alu, { col: COL.aluDark, seg: 72 });
  for (let k = 0; k < 4; k++) dg.with(M.mul(RY(k * TAU / 4 + TAU / 8), M.mul(T(10.5, 22.2, 0), RZ(.43))), () => box(dg, [0, -.9, -2.2], [19.6, .9, 2.2], MAT.alu, { ch: .3, col: COL.aluDark }));
  lathe(dg, [[9.5, 23.5], [26.6, 30.7], [26.6, 31.4], [9.5, 24.3], [9.5, 23.5]], MAT.cone, { col: COL.paper, seg: 72 });
  lathe(dg, [[0, 24.4], [9.9, 24.4], [8.6, 26.2], [5.2, 27.3], [0, 27.6]], MAT.cone, { col: COL.graphite, seg: 48 });
  const sur = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; sur.push([28.2 + Math.cos(a) * 1.8, 31.2 + Math.sin(a) * 1.8]); } sur.push(sur[0]);
  lathe(dg, sur, MAT.rubber, { col: COL.rubber, seg: 72 });
  part(5, 'driver', dg, { travel: 78, r: 30, y: 30, lo: 15, hi: 33, spec: s => `⌀ ${mm(60 * s)}`, dim: { kind: 'dia', r: 30, y: 31.3 } });
  // 4 · the frame: a turned aluminium ring with the ledge the driver sits on
  const fg = new Geo();
  lathe(fg, [[36, 14], [40.6, 14], [40.6, 33.2], [39.8, 34], [29.4, 34], [29.4, 32.4], [36, 32.4], [36, 14]], MAT.alu, { col: COL.alu, seg: 96 });
  for (let k = 0; k < 3; k++) fg.with(RY(k * TAU / 3 + TAU / 12), () => {
    box(fg, [30.5, 14, -3.2], [36.4, 16.2, 3.2], MAT.alu, { ch: .5, col: COL.alu });
    fg.with(T(33, 16.2, 0), () => lathe(fg, [[0, 0], [2.1, 0], [2.1, .5], [1.6, 1], [0, 1]], MAT.oxide, { col: '#ffffff', seg: 16 }));
  });
  part(4, 'frame', fg, { travel: 124, r: 40.6, y: 24, lo: 14, hi: 34, spec: s => `⌀ ${mm(81.2 * s)}`, dim: { kind: 'dia', r: 40.6, y: 34 } });
  // 3 · the upper shell in fog-white plastic
  const tg = new Geo();
  lathe(tg, [[41.2, 15], [43, 15], [43, 39], [42.4, 42.4], [40.5, 44.4], [37.5, 45], [34, 45], [33.6, 44.6], [33.6, 42], [39.6, 41.4], [41.2, 39.4], [41.2, 15]], MAT.plastic, { col: COL.shell, seg: 96 });
  tg.with(M.mul(RY(-.9), T(0, 31, 42.7)), () => box(tg, [-5.5, -1.8, 0], [5.5, 1.8, 1.3], MAT.plasticD, { ch: .6, col: COL.graphite }));
  part(3, 'top', tg, { travel: 166, r: 43, y: 30, lo: 15, hi: 45, spec: s => `⌀ ${mm(86 * s)} × ${mm(30 * s)}`, dim: { kind: 'axial', lo: 15, hi: 45, r: 43 } });
  // 2 · the knitted cover in the accent
  const kg = new Geo();
  lathe(kg, [[0, 41.6], [33.3, 41.6], [33.3, 43.4], [32.4, 44.1], [24, 44.5], [12, 44.7], [0, 44.75]], MAT.knit, { col: accent, seg: 96 });
  part(2, 'cover', kg, { travel: 196, r: 33.3, y: 43.4, lo: 41.6, hi: 44.75, spec: s => `⌀ ${mm(66.6 * s)}`, dim: { kind: 'dia', r: 33.3, y: 43.4 } });

  // item numbers follow the order the parts come off: the screws, then from the top down, the base last
  P.sort((a, b) => a.id - b.id);
  const byKey = Object.fromEntries(P.map(p => [p.key, p]));
  const lifts = [2, 3, 4, 5, 6, 7].map(id => P[id - 1]);
  const THREAD = 16, FALL = 22;

  /**
   * The teardown as a state: open = when the screws start backing out; close = when the parts start
   * back (Infinity: they stay apart); gap = seconds between parts; dur = one part's travel. The parts
   * lift top first and go back bottom first; the screws come out first and go in last.
   */
  const program = (t, { open = .6, close = Infinity, gap = .42, dur = .9, unscrew = 1.1, drop = .55 } = {}) => {
    const tl = open + unscrew + drop * .6, n = lifts.length;
    const back = close + (n - 1) * gap + dur;
    let u, d;
    if (t < back) { u = clamp((t - open) / unscrew); d = eio((t - open - unscrew) / drop); }
    else { const r = t - back; d = 1 - eio(r / drop); u = 1 - clamp((r - drop) / unscrew); }
    const lift = {}, k = {};
    lifts.forEach((p, i) => {
      const a = eio((t - tl - i * gap) / dur), b = eio((t - close - (n - 1 - i) * gap) / dur);
      k[p.key] = Math.min(a, 1 - b); lift[p.key] = k[p.key] * p.travel;
    });
    k.screws = (THREAD * u + FALL * d) / (THREAD + FALL);
    return { lift, k, out: THREAD * u + FALL * d, turn: THREAD * u, opened: tl + (n - 1) * gap + dur, lifted: i => tl + i * gap + dur, back, shut: back + drop + unscrew };
  };
  /** The state with everything apart (k = 1) or together (k = 0). */
  const still = (k = 1) => ({ lift: Object.fromEntries(lifts.map(p => [p.key, k * p.travel])), k: Object.fromEntries([...lifts.map(p => [p.key, k]), ['screws', k]]), out: k * (THREAD + FALL), turn: k * THREAD });

  const baseOf = ({ yaw = 0, tilt = [0, 0], dy = 0 } = {}) => M.of(T(c[0], c[1] + dy, c[2]), RZ(tilt[1]), RX(tilt[0]), RY(yaw), M.S(scale));
  const modelOf = (p, st, base) => M.mul(base, T(0, p.key === 'screws' ? -st.out : (st.lift[p.key] || 0), 0));
  /** Puts the parts where a state says (o: yaw, tilt [toward the camera, sideways], dy: raised by mm, only: keys shown). */
  const place = (st, o = {}) => {
    const base = baseOf(o), only = o.only || null;
    for (const p of P) {
      p.model = modelOf(p, st, base); p.on = !only || only.includes(p.key);
      if (p.mesh) { p.mesh.model = p.model; p.mesh.visible = p.on; }
    }
    const sc = P[0];
    screwGroup.set(sc.on ? screwAt.map(([x, y, z]) => ({ m: M.mul(sc.model, M.mul(T(x, y, z), RY(-st.turn / pitch * TAU))) })) : []);
    return { ...st, base, axis: v3.norm(M.dir(base, [0, 1, 0])) };
  };
  /**
   * Puts every part where `model(p)` says and every screw where `screwModel(k)` says (world matrices,
   * scale included; null hides that screw): for layouts that are not along the axis, like parts laid
   * out on the table.
   */
  const placeFree = (model, screwModel) => {
    for (const p of P) { p.model = model(p); p.on = true; if (p.mesh) { p.mesh.model = p.model; p.mesh.visible = true; } }
    screwGroup.set(screwAt.map((_, k) => screwModel(k)).filter(Boolean).map(m => ({ m })));
  };
  /** Points round every part's extent in a state (for fitting the camera; independent of the yaw). */
  const hull = (st, o = {}) => {
    const base = baseOf({ ...o, yaw: 0 }), pts = [];
    for (const p of P) {
      if (o.only && !o.only.includes(p.key)) continue;
      const m = modelOf(p, st, base), r = p.key === 'screws' ? 40.6 : p.r;
      for (const y of [p.lo, p.hi]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pts.push(M.point(m, [Math.cos(a) * r, y, Math.sin(a) * r])); }
    }
    return pts;
  };
  /**
   * The device's frame as the camera sees it: a its axis; u across it, square to the line of sight, so
   * that c ± r·u are on the outline of a round part (towards the right of the frame for +u).
   */
  const axes = (st, cam) => {
    const a = st.axis, f = v3.norm(v3.sub(M.point(st.base, [0, 60, 0]), cam.eye)), R = v3.norm(v3.cross(f, [0, 1, 0]));
    let u = v3.norm(v3.cross(a, f));
    if (v3.dot(u, R) < 0) u = v3.mul(u, -1);
    return { a, u, f, w: v3.cross(a, u) };
  };
  const centre = (p, y = p.y) => M.point(p.model, [0, y, 0]);
  /** A point of a part (its own coordinates), where it is now. */
  const at = (p, q) => M.point(p.model, q);
  /** A point on a part's rim at height y, on the right (side 1) or left (side −1) of the frame. */
  const rim = (p, ax, side = 1, y = p.y, r = p.r) => v3.add(centre(p, y), v3.mul(ax.u, side * r * scale));
  /** Where a screw's head is now. */
  const screwHead = k => M.point(P[0].model, [screwAt[k][0], SEAT - 1.1, screwAt[k][2]]);
  /**
   * The dimension a part carries, read off the model: {kind, A, B, off, text}. A diameter or a length
   * is measured across the face the camera sees (A at the end toward −u); an axial length stands on
   * the side `side` with extension lines, `off` the vector from the measured points to its line.
   */
  const dimOf = (p, ax, { reach = 9, side = -1 } = {}) => {
    const d = p.dim, s = scale;
    if (d.kind === 'dia') return { kind: 'across', A: rim(p, ax, -1, d.y, d.r), B: rim(p, ax, 1, d.y, d.r), text: `⌀ ${mm(2 * d.r * s)}` };
    if (d.kind === 'axial') {
      if (p.key === 'screws') {
        const k = screwAt.reduce((b, q, i) => (v3.dot(M.dir(p.model, q), ax.u) * side > v3.dot(M.dir(p.model, screwAt[b]), ax.u) * side ? i : b), 0);
        const at = y => M.point(p.model, [screwAt[k][0], y, screwAt[k][2]]);
        return { kind: 'ext', A: at(d.lo), B: at(d.hi), off: v3.mul(ax.u, side * (d.r + reach) * s), text: mm((d.hi - d.lo) * s) };
      }
      return { kind: 'ext', A: rim(p, ax, side, d.lo, d.r), B: rim(p, ax, side, d.hi, d.r), off: v3.mul(ax.u, side * reach * s), text: mm((d.hi - d.lo) * s) };
    }
    let A = M.point(p.model, d.a), B = M.point(p.model, d.b);
    if (v3.dot(v3.sub(A, B), ax.u) > 0) [A, B] = [B, A];
    return { kind: 'across', A, B, text: mm(v3.len(v3.sub(d.b, d.a)) * s) };
  };
  /** The device's overall size, from the model: diameter and height (screws home). */
  const size = { diameter: 86 * scale, height: 45 * scale, foot: 1.5 * scale };
  return { parts: P, part: k => byKey[k], lifts, program, still, place, placeFree, hull, axes, centre, at, rim, dimOf, screwHead, size, scale, c, screwCount: nS };
}
