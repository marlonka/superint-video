// The shots every scene of the board shares: a stage that builds the board once per layout, the
// camera framed on what matters and gliding in, the focus on the lettering, the strip light's sheen
// kept just beyond it, and a backdrop of a big chip whose lanes stream data across the far board.
import { bySize, ease } from './kit.js';
import { Board } from './board.js';
import { fit, orbit, fan, strokeIn, furnish, letter } from './pcb.js';
import { current } from './route.js';
import { v3 } from './m.js';

/** A stage on a canvas: (ctx, key, design) → the Board, built for `key` from design() once. */
export function stage(canvas) {
  const film = bySize(ctx => new Board(canvas, ctx.width, ctx.height));
  return (ctx, key, design) => {
    const B = film(ctx);
    if (B.layoutKey !== key) { B.layout = design(); B.layoutKey = key; }
    B.build(key, B.layout.spec);
    return B;
  };
}

/**
 * The standard shot: framed on `frame` (board mm) with cam = { el, az, fov, safe, shift }, a slow
 * glide in over `settle` seconds, the focus on `focus` ([x, y] mm), the strip light's sheen lying
 * across the board at `sheenAt` (board y, mm) or else where the frame shows the board at `sheenY`
 * (a fraction of the frame's height from the top), creeping nearer by `creep` mm a second. `out`
 * (0..1) pulls back. Returns the camera's { eye, at }.
 */
export function shoot(B, { frame, cam, time, out = 0, focus, sheenAt, sheenY = .1, creep = .4, glide = [-2, -1.5], push = .05, swing = .05, aperture = 60, settle = 10 }) {
  const e = ease.inOutCubic(Math.min(1, Math.max(0, time) / settle));
  if (!B.layout.cam) B.layout.cam = fit(B, frame, cam);
  const base = B.layout.cam;
  const o = orbit([base.at[0] + glide[0] * e, base.at[1] + glide[1] * e], base.dist * (1 - e * push) * (1 + out * .12), cam.el + e * .03 + out * .05, (cam.az ?? 0) + e * swing);
  const f = [focus[0], 0, focus[1]];
  B.camera = { ...o, fov: cam.fov, focus: v3.len(v3.sub(f, o.eye)), aperture, maxBlur: 24 };
  if (sheenAt == null && B.layout.sheenAt == null) {
    // where the frame (as framed, before the glide) shows the board near its top
    const keep = B.camera; B.camera = { ...orbit(base.at, base.dist, cam.el, cam.az ?? 0), fov: cam.fov };
    const q = B.unproject(B.w / 2, B.h * sheenY);
    B.layout.sheenAt = q ? q[1] : frame[1] - 30; B.camera = keep;
  }
  const sy = (sheenAt ?? B.layout.sheenAt) + time * creep;
  const vd = v3.norm(v3.sub(o.eye, [focus[0], 0, sy]));
  B.light.box = [-vd[0], vd[1], -vd[2]];
  return o;
}

/**
 * The far board: a big chip at (x, y) whose left pins take sixteen lanes from the left edge (from
 * `laneY`), whose top pins run to the top edge and right pins to the right edge. Returns the chip
 * and the lanes (for the current), each lane running towards the chip.
 */
export function backdrop(L, P, { x, y, W, laneY = 4, mark = ['OKTA·64', 'SV 2648 R7'], ref = 'U9', size = 20, n = 16 }) {
  const U = P.chip({ x, y, w: size, h: size, t: 2, kind: 'qfp', n, pitch: .8, mark, ref });
  const [top, right, bottom, left] = U.pins, lanes = [], outs = [];
  L.cu.strokeStyle = '#fff'; L.cu.lineCap = 'round'; L.cu.lineJoin = 'round';
  left.forEach((p, i) => { const path = fan(p, [-2, laneY + i * 1.4], [-1, 0], 3); strokeIn(L.cu, path, .3); lanes.push(path.slice().reverse()); });
  top.forEach((p, i) => { const path = fan(p, [p[0] + (i - (n - 1) / 2) * .7, -2], [0, -1], 2.5); strokeIn(L.cu, path, .28); if (i % 3 === 0) lanes.push(path.slice().reverse()); });
  right.forEach((p, i) => { const path = fan(p, [W + 2, y - size * .7 + i * 1.6], [1, 0], 3); strokeIn(L.cu, path, .28); outs.push(path); });
  bottom.forEach((p, i) => { const v = [p[0], p[1] + 2.6 + (i % 2) * 1.3]; strokeIn(L.cu, [p, v], .24); P.via(v[0], v[1], { ring: .55, d: .28 }); });
  return { U, lanes, outs, box: [U.body[0] - 4, 0, W, U.body[3] + 6] };
}

/** Holes, fiducials, the board's marking and a scatter of small parts away from `avoid`. */
export function finish(L, P, W, H, avoid, { seed = 5, n = 12, marking = 'SV·PCB-01  REV A' } = {}) {
  for (const [x, y] of [[5, 5], [W - 5, 5], [5, H - 5], [W - 5, H - 5]]) P.hole(x, y, 3.2);
  P.fiducial(10, H * .42); P.fiducial(W - 10, H * .62);
  furnish(L, P, [10, 10, W - 10, H - 10], avoid, { seed, n });
  letter(L, marking, { x: 12, y: H - 12, w: 70, size: 2, font: 'mono', weight: 700, track: .1, lines: 1 });
}

/** Data streaming along lanes (already flowing when the shot opens): pulses at uneven spacings. */
export function stream(g, lanes, time, k = 1, { glow = .05, speed = 30, w = .3 } = {}) {
  lanes.forEach((p, i) => current(g, p, time, { t0: -6 - (i % 5) * .37, speed: speed + (i % 3) * 6, w, k, glow, spacing: 18 + (i % 4) * 5, len: 3 }));
}
