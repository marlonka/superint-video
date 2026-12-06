// Traces and the current in them. The router is deterministic and octilinear, as a board's traces
// are: every path runs at 0°, 90° or 45°, a straight run first, then one diagonal, then straight
// again, so the same data always lays out the same board. Buses run in parallel at a fixed pitch.
// The current is light drawn each frame into the board's light map: a front that runs out along a
// path, a steady glow behind it, and pulses that travel at the path's speed.

/** An octilinear path from a to b: straight along the longer axis, one 45° run, straight again. */
export function route(a, b, { first = 'auto', bend = .5 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < 1e-6 || ay < 1e-6) return [a, b];
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const horiz = first === 'h' || (first === 'auto' && ax >= ay);
  let pts;
  if (horiz) {
    if (ax <= ay) pts = [a, [a[0], b[1] - sy * ax], b];
    else { const run = ax - ay, s0 = run * bend; pts = [a, [a[0] + sx * s0, a[1]], [b[0] - sx * (run - s0), b[1]], b]; }
  } else if (ay <= ax) pts = [a, [b[0] - sx * ay, a[1]], b];
  else { const run = ay - ax, s0 = run * bend; pts = [a, [a[0], a[1] + sy * s0], [b[0], b[1] - sy * (run - s0)], b]; }
  // a bend of 0 or 1 leaves a run of no length: drop it, so every segment has a direction
  return join(pts);
}

/** Joins paths end to start (dropping repeated points). */
export function join(...paths) {
  const out = [];
  for (const p of paths) for (const q of p) { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-6) out.push(q); }
  return out;
}

/** Offsets a polyline sideways by d (positive to the left of travel), mitred at the joints. */
export function offset(pts, d) {
  const n = pts.length, out = [];
  const nrm = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
  for (let i = 0; i < n; i++) {
    const n0 = i > 0 ? nrm(pts[i - 1], pts[i]) : nrm(pts[0], pts[1]);
    const n1 = i < n - 1 ? nrm(pts[i], pts[i + 1]) : n0;
    let mx = n0[0] + n1[0], my = n0[1] + n1[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const k = d / Math.max(.3, mx * n1[0] + my * n1[1]);
    out.push([pts[i][0] + mx * k, pts[i][1] + my * k]);
  }
  return out;
}

export function length(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }

/** The part of a polyline from distance s0 to s1. */
export function sub(pts, s0, s1) {
  const out = []; let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t0 = (s0 - s) / l, t1 = (s1 - s) / l;
    if (t1 > 0 && t0 < 1) {
      const u0 = Math.max(0, t0), u1 = Math.min(1, t1);
      const p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0], p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
      if (!out.length) out.push(p0);
      out.push(p1);
    }
    s += l;
  }
  return out;
}

/** The point at distance s along a polyline. */
export function at(pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + l >= s) { const t = (s - acc) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    acc += l;
  }
  return pts[pts.length - 1];
}

const clamp01 = v => Math.max(0, Math.min(1, v));
const stroke = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };

/** Draws a trace on the copper layer. */
export function trace(L, pts, w = .3) { L.cu.lineWidth = w; stroke(L.cu, pts); }

// the light of the current: a white-hot core in a warm amber halo, against the green of the mask
const CORE = [255, 246, 222], HALO = [255, 186, 92];

/**
 * The current on a path at `time`: the front reaches distance (time − t0) × speed; behind it the
 * trace glows (k) and pulses run along it (spacing, length in mm). `w` is the trace's width.
 */
export function current(g, pts, time, { t0 = 0, speed = 40, w = .3, k = 1, glow = .22, spacing = 9, len = 2.2, pulse = 1 } = {}) {
  if (time < t0 || k <= 0) return 0;
  const L = length(pts), front = Math.min(L, (time - t0) * speed);
  const lit = sub(pts, 0, front);
  if (lit.length < 2) return front / L;
  // a halo f times as wide as a thin trace; on a wide trace it spills only a little past the copper,
  // and a pulse is a band straight across it
  const hw = f => w + Math.min(w * (f - 1), 1.4);
  g.lineCap = w > 1.2 ? 'butt' : 'round';
  g.lineWidth = hw(2.6); g.strokeStyle = `rgba(${HALO},${glow * .35 * k})`; stroke(g, lit);
  g.lineWidth = w * .9; g.strokeStyle = `rgba(${CORE},${glow * k})`; stroke(g, lit);
  // the front itself, brightest; once it has arrived it sinks into whatever it reached
  const fk = k * clamp01(1 - ((time - t0) * speed - L) / (speed * .35));
  if (fk > 0) {
    const fp = sub(pts, Math.max(0, front - len * 1.4), front);
    g.lineWidth = hw(3); g.strokeStyle = `rgba(${HALO},${.5 * fk})`; stroke(g, fp);
    g.lineWidth = w * 1.1; g.strokeStyle = `rgba(${CORE},${.95 * fk})`; stroke(g, fp);
  }
  // pulses behind the front
  if (pulse > 0) {
    const ph = ((time - t0) * speed) % spacing;
    for (let s = front - ph - spacing * .5; s > 0; s -= spacing) {
      const q = sub(pts, Math.max(0, s - len), s);
      if (q.length < 2) continue;
      g.lineWidth = hw(2.4); g.strokeStyle = `rgba(${HALO},${.32 * k * pulse})`; stroke(g, q);
      g.lineWidth = w; g.strokeStyle = `rgba(${CORE},${.8 * k * pulse})`; stroke(g, q);
    }
  }
  g.lineCap = 'round';
  return front / L;
}

/** A soft glow round a point (a pad or a part taking the current, an LED's spill), radius r mm. */
export function spot(g, x, y, r, k = 1, col = HALO) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${col === HALO ? CORE : col},${.9 * k})`); gr.addColorStop(.35, `rgba(${col},${.35 * k})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
