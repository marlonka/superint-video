// The line: where its stations stand, how the camera frames it, and the flow of items through it.
// A line is laid out in rows like the lines of a text: in a wide frame one row holds every station,
// in a tall or square one the line breaks into rows stacked on decks, and an item that leaves one
// row on the right comes in on the next from the left. Every station is followed by a short stretch
// of belt where items can wait; a station that cannot pass its item on holds it (blocked) and one
// with nothing to work on waits (starved). The flow is worked out item by item from the release of
// each one, so where everything is at any second is a pure function of that second.
import { clamp, E } from './kit.js';
import { C, LW, rr, ink, tone, block } from './draw.js';

/** World geometry (units): slot pitch, margin to the first slot, row pitch, belt height over its deck. */
export const GEO = { PITCH: 72, EDGE: 44, ROWH: 116, BELT: 18, TOP: 86 };

/**
 * Where the slots of a line stand. n stations plus the end gate; `rows` from the format unless
 * given. Returns {rows, spr, slots: [{i, row, col, x, y}], box: world rect of the line itself}.
 */
export function layout(n, F, o = {}) {
  const slots = n + 1, rows = o.rows || (F.wide ? (slots > 7 ? 2 : 1) : slots > 8 ? 3 : 2);
  const spr = Math.ceil(slots / rows);
  const list = [];
  for (let i = 0; i < slots; i++) {
    const row = Math.floor(i / spr), col = i % spr;
    list.push({ i, row, col, x: GEO.EDGE + col * GEO.PITCH, y: row * GEO.ROWH, gate: i === n });
  }
  const w = (spr - 1) * GEO.PITCH + GEO.EDGE * 2;
  return { rows, spr, slots: list, n, box: { x0: 0, y0: -GEO.TOP, x1: w, y1: (rows - 1) * GEO.ROWH + GEO.BELT + 6 } };
}

/**
 * The camera: fits a world rect into a room of the frame (fractions [x0, y0, x1, y1]) and returns
 * the scale, the offset and the world rect the whole frame shows. `zoom` > 1 crops in on `focus`.
 */
export function fit(box, room, W, H, o = {}) {
  const rx0 = room[0] * W, ry0 = room[1] * H, rw = (room[2] - room[0]) * W, rh = (room[3] - room[1]) * H;
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  let s = Math.min(rw / bw, rh / bh) * (o.zoom || 1);
  const fx = o.focus ? o.focus[0] : (box.x0 + box.x1) / 2, fy = o.focus ? o.focus[1] : (box.y0 + box.y1) / 2;
  const cx = rx0 + rw / 2, cy = ry0 + rh / 2;
  const ox = fx - cx / s, oy = fy - cy / s;
  return { s, ox, oy, view: { x0: ox, y0: oy, x1: ox + W / s, y1: oy + H / s }, apply: g => g.setTransform(s, 0, 0, s, -ox * s, -oy * s) };
}

/** The path items follow: each row from beyond the left of the view to beyond its right. */
export function pathOf(L, view) {
  const xa = view.x0 - 26, xb = view.x1 + 26, len = xb - xa;
  const rows = [];
  for (let r = 0; r < L.rows; r++) rows.push({ S: r * len, xa, xb, y: r * GEO.ROWH });
  const sOf = sl => sl.row * len + (sl.x - xa);
  const at = s => {
    const r = clamp(Math.floor(s / len), 0, L.rows - 1);
    return { x: xa + (s - r * len), y: r * GEO.ROWH, row: r };
  };
  return { rows, len, total: len * L.rows, sOf, at };
}

/** Seconds a station of each kind works on one item. */
export const WORK = { mixer: 1.7, press: 1.25, oven: 1.9, slicer: 1.4, packer: 1.6, filler: 1.7, robot: 1.8, labeller: 1.2, scanner: 1.1, washer: 1.6, painter: 1.7 };
/** When in its work the tool strikes (the item changes), as a fraction. */
export const HIT = { mixer: .55, press: .42, oven: .5, slicer: .5, packer: .5, filler: .5, robot: .62, labeller: .45, scanner: .55, washer: .5, painter: .5 };

/**
 * The flow of items through the line. nodes: [{s, P(t) or number, kind}], the last is the end gate.
 * o: v (belt speed), gap (spacing on the belt), takt (release interval; default the slowest station
 * plus a little), start (first release, for a line that starts empty), warm (fill the line before
 * time 0), stop (no release after it), counts (base counts per node).
 */
export function simulate(nodes, o = {}) {
  const v = o.v || 30, g = o.gap || 21, N = nodes.length;
  const Pf = nodes.map(nd => typeof nd.P === 'function' ? nd.P : () => nd.P);
  const base = Math.max(...nodes.map((nd, j) => Pf[j](-1e9))) + g / v;
  const takt = o.takt || +(base + .18).toFixed(2);
  const reset = g / v;
  const Q = nodes.map((nd, j) => j + 1 < N ? Math.max(1, Math.floor((nodes[j + 1].s - nd.s) / g) - 1) : 1e9);
  const Q0 = Math.max(1, Math.floor(nodes[0].s / g) - 1);
  const span = nodes[N - 1].s / v + nodes.reduce((a, nd, j) => a + Pf[j](0), 0);
  const kMin = o.warm === false ? 0 : -Math.ceil((span + 8) / takt) - 2;
  const t0 = o.warm === false ? (o.start ?? .3) : 0;
  const kMax = Math.ceil(((o.until ?? 40) - t0) / takt) + 2;
  const items = [];
  const at = k => items[k - kMin];
  // item by item, front first: each one only waits on items ahead of it, which are final by then
  for (let k = kMin; k <= kMax; k++) {
    const R = t0 + k * takt;
    if (o.stop != null && R > o.stop) break;
    const it = { k, R, A: [], En: [], D: [], L: [] };
    // leaving the infeed: held while the stretch before the first station is full
    const p0 = at(k - Q0);
    it.L0 = Math.max(R, p0 ? p0.En[0] : -1e9);
    let leave = it.L0, sPrev = 0;
    for (let j = 0; j < N; j++) {
      const A = leave + (nodes[j].s - sPrev) / v;
      const p = at(k - 1);
      const En = Math.max(A, p ? p.L[j] + reset : -1e9);
      const D = En + Pf[j](En);
      // blocked: the item Q places ahead must have gone into the next node before this one may leave
      const ahead = j + 1 < N ? at(k - Q[j]) : null;
      const L = Math.max(D, ahead ? ahead.En[j + 1] : -1e9);
      it.A[j] = A; it.En[j] = En; it.D[j] = D; it.L[j] = L;
      leave = L; sPrev = nodes[j].s;
    }
    items.push(it);
  }
  const sEnd = nodes[N - 1].s;
  /** Free position of an item at t (before the chain keeps it a gap behind the one ahead). */
  const free = (it, t) => {
    if (t < it.L0) return -(it.L0 - t) * v;
    let leave = it.L0, sPrev = 0;
    for (let j = 0; j < N; j++) {
      if (t < it.En[j]) return Math.min(sPrev + (t - leave) * v, nodes[j].s);
      if (t < it.L[j]) return nodes[j].s;
      leave = it.L[j]; sPrev = nodes[j].s;
    }
    return sEnd + (t - leave) * v;
  };
  return {
    takt, v, gap: g, nodes, items, Q,
    /** Positions of all items at t, front first: [{k, s, it}]. */
    positions(t) {
      const out = [];
      let ahead = Infinity;
      for (const it of items) {
        if (it.R > t + 60) break;
        const s = Math.min(free(it, t), ahead - g);
        ahead = s;
        out.push({ k: it.k, s, it });
      }
      return out;
    },
    /** How far item `it` has got: -1 raw, j = done with node j (its state is after station j). */
    stage(it, t) { let j = -1; for (let q = 0; q < N; q++) if (t >= it.En[q] + Pf[q](it.En[q]) * (nodes[q].hit ?? .5)) j = q; return j; },
    /** What node j is doing at t. */
    node(j, t, P = Pf[j]) {
      let cur = null, done = 0, last = null, first = null, waiting = 0;
      for (const it of items) {
        if (first == null && it.En[j] != null) first = it;
        if (it.D[j] <= t) { done++; last = it; }
        if (it.En[j] <= t && t < it.L[j]) cur = it;
        if (it.A[j] <= t && t < it.En[j]) waiting++;
      }
      const work = cur ? clamp((t - cur.En[j]) / P(cur.En[j])) : -1;
      const blocked = cur ? t > cur.D[j] + .05 : false;
      const sinceLeft = last ? t - last.L[j] : Infinity;
      return { cur, work, blocked, done, waiting, sinceLeft, started: first ? t >= first.En[j] - .4 : false, first, last };
    },
  };
}

/** Belt offset at t: runs at v, eases to a stop over `dur` after `stopAt`. */
export function beltRun(t, v, stopAt = Infinity, dur = 1.2) {
  if (t <= stopAt) return t * v;
  const u = Math.min(t - stopAt, dur);
  return stopAt * v + v * (u - u * u / (2 * dur));
}

/**
 * A conveyor in side elevation from x0 to x1 with its belt top at y: the dark belt with its cleats
 * moving at the belt's offset, the steel side rail with roller ends turning, legs down to the deck.
 */
export function drawBelt(g, x0, x1, y, off, o = {}) {
  const rail = 5.2, leg = GEO.BELT;
  // legs and feet
  for (let x = Math.ceil((x0 + 8) / 34) * 34 - 8; x < x1; x += 34) {
    rr(g, x - 1.3, y + rail - 1, 2.6, leg - rail + 1, .6); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine);
    rr(g, x - 2.6, y + leg - 1.4, 5.2, 1.4, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine);
  }
  // the belt (its top run shows over the rail)
  rr(g, x0, y - .2, x1 - x0, 2.4, .9); g.fillStyle = C.belt; g.fill();
  g.save(); g.beginPath(); g.rect(x0, y - .3, x1 - x0, 2.6); g.clip();
  g.fillStyle = C.cleat;
  const step = 6, ph = ((off % step) + step) % step;
  for (let x = x0 - step + ph; x < x1 + step; x += step) g.fillRect(x, y + .2, 1.6, 1.4);
  g.restore();
  // the rail
  block(g, x0, y + 1.6, x1 - x0, rail - 1.6, { fill: C.steelLight, r: .8, top: .7, foot: .9, lw: LW.ink });
  // roller ends turning with the belt
  const rStep = 12, rp = (((off) % rStep) + rStep) % rStep;
  for (let x = x0 + 6; x < x1 - 3; x += rStep) {
    const cx = x, cy = y + 3.3;
    g.beginPath(); g.arc(cx, cy, 1.15, 0, Math.PI * 2); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine * .7);
    const a = (off / 1.15) % (Math.PI * 2);
    g.beginPath(); g.moveTo(cx - Math.cos(a) * 1, cy - Math.sin(a) * 1); g.lineTo(cx + Math.cos(a) * 1, cy + Math.sin(a) * 1); ink(g, LW.fine * .6);
  }
  // direction chevrons painted on the rail
  if (o.arrows !== false) for (let x = x0 + 30; x < x1 - 10; x += 96) {
    g.beginPath(); g.moveTo(x - 1.2, y + 2.5); g.lineTo(x + .4, y + 3.3); g.lineTo(x - 1.2, y + 4.1); ink(g, LW.fine * .9, tone(C.steelShade, -.2));
  }
  void rp;
}

/** The floor of a row: the hall floor under the last row, a steel deck with a striped edge above it. */
export function drawDeck(g, x0, x1, y, o = {}) {
  if (o.ground) {
    g.fillStyle = C.floor; g.fillRect(x0, y, x1 - x0, o.depth ?? 200);
    g.fillStyle = tone(C.floor, .25); g.fillRect(x0, y, x1 - x0, 1.2);
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); ink(g, LW.ink);
    g.fillStyle = C.move; g.fillRect(x0, y + 5, x1 - x0, 1.6);
    g.beginPath(); g.moveTo(x0, y + 5); g.lineTo(x1, y + 5); g.moveTo(x0, y + 6.6); g.lineTo(x1, y + 6.6); ink(g, LW.fine * .6, tone(C.floor, -.3));
    return;
  }
  const th = 5.5;
  g.fillStyle = C.steelLight; g.fillRect(x0, y, x1 - x0, th);
  // the grating's bars
  g.fillStyle = tone(C.steel, -.05);
  for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) g.fillRect(x, y + 1.6, .7, th - 1.6);
  const ex = 2.6;
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.moveTo(x0, y + th); g.lineTo(x1, y + th); ink(g, LW.ink);
  // the striped kick plate along its front
  const hz = { x: x0, y: y + th, w: x1 - x0, h: ex };
  g.save(); g.beginPath(); g.rect(hz.x, hz.y, hz.w, hz.h); g.clip();
  g.fillStyle = C.move; g.fillRect(hz.x, hz.y, hz.w, hz.h); g.fillStyle = C.ink;
  for (let u = Math.floor(x0 / 5) * 5; u < x1 + 5; u += 5) { g.beginPath(); g.moveTo(u, hz.y + hz.h); g.lineTo(u + 2.5, hz.y + hz.h); g.lineTo(u + 2.5 + hz.h, hz.y); g.lineTo(u + hz.h, hz.y); g.closePath(); g.fill(); }
  g.restore();
  g.beginPath(); g.moveTo(x0, y + th + ex); g.lineTo(x1, y + th + ex); ink(g, LW.ink);
  // a beam under it
  g.fillStyle = tone(C.wall, -.12); g.fillRect(x0, y + th + ex, x1 - x0, 3.2);
  g.beginPath(); g.moveTo(x0, y + th + ex + 3.2); g.lineTo(x1, y + th + ex + 3.2); ink(g, LW.fine);
}

/** The light gate at the end of the line: two posts, a beam that breaks when an item passes, the count. */
export function drawGate(g, x, y, o = {}) {
  const flash = o.flash || 0, h = 26;
  for (const dx of [-11, 11]) {
    block(g, x + dx - 1.8, y - h, 3.6, h + GEO.BELT, { fill: C.steelLight, r: .8 });
    rr(g, x + dx - 2.2, y - h - 1.6, 4.4, 2.2, .6); g.fillStyle = C.ink; g.fill();
    rr(g, x + dx - 1.4, y - 8.6, 2.8, 4.2, .6); g.fillStyle = C.screen; g.fill(); ink(g, LW.fine);
  }
  // the beam
  const by = y - 6.5;
  g.globalAlpha = .55 + .45 * flash;
  g.beginPath(); g.moveTo(x - 9.4, by); g.lineTo(x + 9.4, by); g.lineWidth = .6 + flash * .5; g.strokeStyle = flash > .1 ? C.go : C.stop; g.stroke();
  g.globalAlpha = 1;
}

export { E };
