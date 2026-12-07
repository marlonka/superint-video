// A whole plant for one scene: the stations named by the steps prop and the machines they get, laid
// out for the frame, the flow of items through them, and one draw call that paints the hall, the
// decks, the machines, the belt, the items, the signs and the lights at any second.
import { clamp, ramp, E, list } from './kit.js';
import { C, LW, rr, ink, tone, seg, segWidth, screen } from './draw.js';
import { layout, fit, pathOf, simulate, WORK, HIT, GEO, drawBelt, drawDeck, drawGate, beltRun } from './line.js';
import { statesOf, midState, heightOf, drawItem, drawPuff } from './items.js';
import { KIND, kindsOf, lightOf, sign } from './machines.js';
import { drawHall, drawClock } from './hall.js';

/** The props every scene with a line shares. */
export const LINE_PROPS = {
  steps: { type: 'text', default: 'Teig mischen | Formen | Backen | Schneiden | Verpacken', label: 'Stations of the line in order, | between (up to 8)' },
  machines: { type: 'text', default: '', label: 'Machine per station, | between: mixer, press, oven, slicer, packer, filler, robot, labeller, scanner, washer, painter (empty = read from the names)' },
  end: { type: 'text', default: 'Fertig', label: 'Sign over the end of the line' },
  color: { type: 'text', default: '#6c3fe0', label: "The product's colour (#rrggbb): its label, tape and paint, and the marked word" },
};
export const ACCENT = '#6c3fe0';

const PUFF = { mixer: '#fbf7ee', press: '#ffffff', slicer: '#fff3d6', packer: null, robot: null, labeller: null, scanner: null, oven: null, washer: null, painter: null, filler: null };

/**
 * Builds a plant. o: steps, machines (list props), F, W, H, room ([x0, y0, x1, y1] fractions),
 * rows, flow {warm, start, stop, slow, factor, slowAt, takt, until}, span (extra world units the
 * path reaches beyond the base view, for cameras that move), base (counts at time 0 of a warm line).
 */
export function plant(o) {
  const names = list(o.steps).slice(0, 8);
  if (!names.length) names.push('Station');
  const kinds = kindsOf(names, list(o.machines));
  const n = names.length;
  const L = layout(n, o.F, { rows: o.rows });
  const cam = fit(L.box, o.room, o.W, o.H);
  const span = o.span || 0;
  const pv = o.pathView || { x0: cam.view.x0 - span, x1: cam.view.x1 + span, y0: cam.view.y0, y1: cam.view.y1 };
  const P = pathOf(L, pv);
  const fl = o.flow || {};
  const nodes = L.slots.map((sl, j) => {
    if (j === n) return { s: P.sOf(sl), P: .12, hit: .5, kind: 'gate' };
    const k = kinds[j], w = WORK[k] * (fl.pace || 1);
    const Pj = fl.slow === j ? (t => (t >= (fl.slowAt ?? 0) ? w * (fl.factor || 2.4) : w)) : w;
    return { s: P.sOf(sl), P: Pj, hit: HIT[k], kind: k };
  });
  const sim = simulate(nodes, { warm: fl.warm, start: fl.start, stop: fl.stop, takt: fl.takt, until: fl.until ?? 40, v: fl.v, gap: fl.gap });
  const { states, eased } = statesOf(kinds);
  const base = fl.warm === false ? 0 : o.zero ? -sim.node(n, 0).done : (o.base ?? 1184);
  // per-station bases: a line that starts counting at zero shows every counter at zero at time 0
  const bases = names.map((_, j) => (o.zero ? -sim.node(j, 0).done : base));
  const cols = [];
  for (let m = -3; m < 12; m++) cols.push(GEO.EDGE + GEO.PITCH * (.5 + 2 * m));

  /** The state of an item at t, with the squash and puff of a tool that has just struck it. */
  function look(it, t) {
    for (let q = 0; q < n; q++) {
      if (t < it.En[q]) return { st: states[q] };
      if (t < it.L[q]) {
        const Pq = it.D[q] - it.En[q], hitT = it.En[q] + Pq * HIT[kinds[q]];
        if (eased[q]) return { st: midState(states[q], states[q + 1], eased[q], ramp(t, it.En[q] + Pq * .08, Pq * .84, E.inOut)) };
        const age = t - hitT;
        return { st: age >= 0 ? states[q + 1] : states[q], age, kind: kinds[q] };
      }
    }
    return { st: states[n] };
  }

  /** What station j is doing at t, for its machine, light and counter. */
  function info(j, t, opt = {}) {
    const q = sim.node(j, t), cur = q.cur, k = kinds[j];
    const Pj = cur ? cur.D[j] - cur.En[j] : WORK[k];
    const work = cur ? clamp((t - cur.En[j]) / Pj) : -1;
    const lk = cur ? look(cur, t) : null;
    const lastHit = q.last ? q.last.En[j] + (q.last.D[j] - q.last.En[j]) * HIT[k] : -Infinity;
    const curHit = cur ? cur.En[j] + Pj * HIT[k] : -Infinity;
    const hitAge = t - (curHit <= t ? curHit : lastHit);
    let run = 1;
    if (fl.warm === false) run = q.first ? ramp(t, q.first.En[j] - 1.1, .5) : 0;
    if (opt.off != null) run *= 1 - ramp(opt.rt ?? t, opt.off, .4);
    let light = null;
    if (run > .5) {
      const starving = !cur && q.last && q.sinceLeft > sim.takt - WORK[k] * (fl.pace || 1) + .55;
      light = 'go';
      if (q.blocked || starving) light = 'wait';
      if (fl.slow === j && t > (fl.slowAt ?? 0) + .6 && q.waiting >= 1) light = 'stop';
    }
    return { t, work, hit: HIT[k], hitAge, itemH: lk ? heightOf(lk.st) : undefined, item: lk ? lk.st : null, light, count: bases[j] + q.done, run, done: q.done, waiting: q.waiting, blocked: q.blocked };
  }

  /** The count past the end gate at t (with the base). */
  const ist = t => base + sim.node(n, t).done;
  const firstPass = sim.items.map(it => it.D[n]).filter(d => d > 0).sort((a, b) => a - b)[0] ?? sim.takt;
  /** What the line should have made by t at its takt (equal to ist while it keeps up). */
  const soll = t => ist(0) + (t >= firstPass ? Math.floor((t - firstPass) / sim.takt) + 1 : 0);

  /**
   * Draws the plant at t. d: g, dpr, cam (default the fitted one), accent, lit (station index whose
   * sign is lit, or -1), dim (0..1 other signs fade), signs (0..1 per station: how far each sign
   * has come in), clock (column index or null), windows, off (per-station time it powers down),
   * beltStop (time the belt stops), labels (true).
   */
  function draw(d) {
    const { g, dpr, t } = d, c = d.cam || cam, s = c.s * dpr, view = c.view, acc = d.accent || ACCENT;
    g.setTransform(s, 0, 0, s, -c.ox * s, -c.oy * s);
    drawHall(g, view, { rows: L.rows, cols, windows: d.windows, pipes: d.pipes, t, crane: d.crane });
    for (let r = 0; r < L.rows; r++) drawDeck(g, view.x0 - 2, view.x1 + 2, r * GEO.ROWH + GEO.BELT, { ground: r === L.rows - 1, depth: view.y1 - (r * GEO.ROWH + GEO.BELT) + 4 });
    const off = beltRun(t, sim.v, d.beltStop ?? Infinity);
    const pos = sim.positions(t);
    const infos = names.map((_, j) => info(j, t, { off: d.off ? d.off[j] : null, rt: d.realT }));
    for (let r = 0; r < L.rows; r++) {
      const y = r * GEO.ROWH;
      const here = L.slots.filter(sl => sl.row === r);
      // sign rail under the roof or the deck above
      g.fillStyle = C.steelLight; g.fillRect(view.x0 - 2, y - 85.5, view.x1 - view.x0 + 4, 2.2);
      g.beginPath(); g.moveTo(view.x0 - 2, y - 85.5); g.lineTo(view.x1 + 2, y - 85.5); g.moveTo(view.x0 - 2, y - 83.3); g.lineTo(view.x1 + 2, y - 83.3); ink(g, LW.fine * 1.2);
      if (d.clock != null) { const cx = cols[3 + d.clock]; if (cx > view.x0 - 10 && cx < view.x1 + 10 && r === 0) drawClock(g, cx, y - 73, 6.6, d.realT ?? t); }
      for (const sl of here) if (!sl.gate) KIND[kinds[sl.i]].back(g, sl.x, y, { ...infos[sl.i], accent: acc });
      drawBelt(g, view.x0 - 6, view.x1 + 6, y, off);
      const gate = here.find(sl => sl.gate);
      // items on this row
      for (const p of pos) {
        if (p.s < -5) continue;
        const at = P.at(p.s);
        if (at.row !== r || at.x < view.x0 - 20 || at.x > view.x1 + 20) continue;
        const lk = look(p.it, t);
        const sq = lk.age != null && lk.age >= 0 && lk.age < .3 && (lk.kind === 'press' || lk.kind === 'mixer') ? Math.sin(lk.age / .3 * Math.PI) * .55 : 0;
        drawItem(g, at.x, y, lk.st, { accent: acc, squash: sq });
        if (lk.age != null && PUFF[lk.kind]) drawPuff(g, at.x, y - 1, lk.age, PUFF[lk.kind]);
      }
      for (const sl of here) if (!sl.gate) { KIND[kinds[sl.i]].front(g, sl.x, y, { ...infos[sl.i], accent: acc }); lightOf(g, kinds[sl.i], sl.x, y, infos[sl.i].light); }
      if (gate) {
        const gq = sim.node(n, t), flash = gq.last ? 1 - ramp(t, gq.last.D[n], .45) : 0;
        drawGate(g, gate.x, y, { flash });
        // the count over the gate
        const cnt = String(ist(t) % 10000).padStart(4, '0'), dh = 5;
        const w = segWidth(cnt, dh) + 4;
        screen(g, gate.x - w / 2, y - 39, w, dh + 3.6, 1);
        seg(g, cnt, gate.x - w / 2 + 2.2, y - 39 + 1.8, dh, { on: flash > .05 ? '#7dffa8' : C.digit });
        rr(g, gate.x - .9, y - 30.4, 1.8, 4.4, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine);
      }
      // signs
      if (d.labels !== false) for (const sl of here) {
        const k = d.signs ? clamp(d.signs[sl.i] ?? 1) : 1;
        if (k <= 0) continue;
        const isEnd = sl.gate, name = isEnd ? (d.end ?? 'Fertig') : names[sl.i];
        const lit = d.lit === sl.i;
        const dim = d.lit != null && (d.dimAhead ? sl.i > d.lit : d.lit >= 0 && !lit) ? (d.dim ?? .6) : 0;
        g.save();
        const drop = (1 - E.back(k)) * 9;
        g.globalAlpha = clamp(k * 2);
        g.translate(0, -drop);
        let size = 5;
        g.font = `900 ${size}px 'Nunito', sans-serif`;
        const tw = g.measureText(name).width;
        if (tw + size * 3.5 > GEO.PITCH - 16) size *= (GEO.PITCH - 16) / (tw + size * 3.5);
        sign(g, sl.x, y - 75, isEnd ? '✓' : sl.i + 1, name, { size, lit: lit ? 1 : 0, glow: lit, active: lit, dim, end: isEnd, alarm: d.alarm === sl.i ? d.alarmK ?? 1 : 0 });
        g.restore();
      }
    }
    return { infos, ist: ist(t), soll: soll(t) };
  }

  /** A station's place in frame pixels (for type placed beside it). */
  const toFrame = (j, dy = 0, c = cam) => { const sl = L.slots[j]; return [(sl.x - c.ox) * c.s, (sl.y + dy - c.oy) * c.s]; };

  /** A camera with scale s (frame px per unit) that puts world point w at frame point f. */
  const camAt = (w, f, sc) => { const ox = w[0] - f[0] / sc, oy = w[1] - f[1] / sc; return { s: sc, ox, oy, view: { x0: ox, y0: oy, x1: ox + o.W / sc, y1: oy + o.H / sc } }; };
  /** World point of slot j at height dy over the belt. */
  const slotAt = (j, dy = 0) => { const sl = L.slots[Math.max(0, Math.min(L.slots.length - 1, j))]; return [sl.x, sl.y + dy]; };

  /** The frame y of the roof beam over the first row (with the fitted camera). */
  const roofY = (c = cam) => (-GEO.TOP - 30 - c.oy) * c.s;
  return { names, kinds, n, L, cam, P, sim, nodes, states, info, ist, soll, draw, toFrame, camAt, slotAt, roofY, base, fit: (room, f) => fit(L.box, room, o.W, o.H, f) };
}

export { tone, rr, ink, C, LW };
