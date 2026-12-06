// A Geneva drive lying on its plate: the driver (drive) turns steadily; its pin enters a slot of the
// wheel (motion), turns it by one step of 360°/n and leaves, and between the steps the driver's
// locking disc holds the wheel by one of its concave arcs, so the wheel cannot move. The crescent cut
// in the disc lets the wheel's horns pass while the pin drives. The angles come from geneva() in
// gears.js (closed form); the driver's own angle eases in and out. Built in the plate's plane (z up)
// and laid flat.
import { M } from './m.js';
import { Geo, latheZ, prism, rrect, hole, linkOutline, ccw, TAU } from './forms.js';
import { geneva } from './gears.js';
import { MAT, DYE, capScrew } from './machines.js';

const T = M.T, RZ = M.RZ, RX = M.RX;

/** The wheel's outline: n radial slots, concave locking arcs between them (counter-clockwise). */
function wheelOutline(n, a, rp, rl) {
  const step = TAU / n, k = Math.sin(Math.PI / n), r = a * k, R = a * Math.cos(Math.PI / n);
  const hw = rp + .6, s0 = a - r - rp * 1.25, ra = rl + .8;
  const out = [];
  // a stretch of the rim; `first`/`last` say whether its end points are new (no point may repeat, or
  // the ear clipping that fills the faces finds no ears)
  const rim = (b0, b1, first, last) => { const m = Math.max(2, Math.ceil(Math.abs(b1 - b0) / .04)); for (let i = first ? 0 : 1; i <= (last ? m : m - 1); i++) { const b = b0 + (b1 - b0) * i / m; out.push([Math.cos(b) * R, Math.sin(b) * R]); } };
  // where a locking arc meets the rim, seen from the wheel's centre
  const g = Math.acos((R * R + a * a - ra * ra) / (2 * R * a));
  for (let j = 0; j < n; j++) {
    const s = Math.PI + j * step, cs = Math.cos(s), sn = Math.sin(s), e = Math.asin(hw / R);
    const P = (x, y) => [x * cs - y * sn, x * sn + y * cs];
    // into the slot along its near edge, round its bottom, out along the far edge
    const xr = Math.sqrt(R * R - hw * hw);
    out.push(P(xr, -hw), P(s0, -hw));
    for (let i = 1; i < 12; i++) { const b = -Math.PI / 2 - i / 12 * Math.PI; out.push(P(s0 + Math.cos(b) * hw, Math.sin(b) * hw)); }
    out.push(P(s0, hw), P(xr, hw));
    // the rim to the locking arc, the arc (concave, centred where the driver stands when locked), the rim on
    const m = s + step / 2;
    rim(s + e, m - g, false, true);
    const C = [Math.cos(m) * a, Math.sin(m) * a];
    const p0 = [Math.cos(m - g) * R - C[0], Math.sin(m - g) * R - C[1]], p1 = [Math.cos(m + g) * R - C[0], Math.sin(m + g) * R - C[1]];
    let b0 = Math.atan2(p0[1], p0[0]), b1 = Math.atan2(p1[1], p1[0]);
    let d = b1 - b0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    for (let i = 1; i < 24; i++) { const b = b0 + d * i / 24; out.push([C[0] + Math.cos(b) * ra, C[1] + Math.sin(b) * ra]); }
    rim(m + g, s + step - e, true, false);
  }
  return ccw(out);
}

/** The driver's locking disc: a disc of radius rl with the crescent cut (radius R + clearance, centred a away along the pin). */
function lockOutline(rl, a, Rc) {
  const out = [];
  for (let i = 0; i < 180; i++) {
    const b = i / 180 * TAU, p = [Math.cos(b) * rl, Math.sin(b) * rl], d = Math.hypot(p[0] - a, p[1]);
    out.push(d < Rc ? [a + (p[0] - a) * Rc / d, p[1] * Rc / d] : p);
  }
  return ccw(out);
}

export function genevaDrive(S, { c = [0, 0, 0], n = 6, a = 120, rp = 7, yaw = 0, dyes = {} } = {}) {
  const D = { driver: DYE.drive, wheel: DYE.motion, ...dyes };
  const k = Math.sin(Math.PI / n), r = a * k, R = a * Math.cos(Math.PI / n), rl = r * .66;
  const h = 10;                                     // the wheel's and the locking disc's thickness
  // the wheel, its hub and shaft
  const wg = new Geo();
  const lighten = Array.from({ length: n }, (_, j) => { const b = Math.PI + (j + .5) * TAU / n; return hole(7, Math.cos(b) * R * .5, Math.sin(b) * R * .5, 28); });
  prism(wg, wheelOutline(n, a, rp, rl), [hole(9, 0, 0, 32), ...lighten], 0, h, MAT.anod, { col: D.wheel, crease: .35 });
  latheZ(wg, [[0, -4], [9, -4], [9, h + 2], [16, h + 2], [16, h + 9], [9, h + 10], [0, h + 10]], MAT.anod, { col: D.wheel, seg: 40 });
  const wheel = S.mesh(wg);
  // the driver: the locking disc, the crank with its pin on top of it, a hub
  const dg = new Geo();
  prism(dg, lockOutline(rl, a, R + 2.2), [hole(9, 0, 0, 32)], 0, h, MAT.anod, { col: D.driver, crease: .35 });
  dg.with(T(0, 0, h), () => prism(dg, ccw(linkOutline(r, 17, rp + 5)), [], 0, 6, MAT.anod, { col: D.driver }));
  latheZ(dg, [[0, -4], [9, -4], [9, h + 6], [13, h + 6], [13, h + 14], [0, h + 14]], MAT.anod, { col: D.driver, seg: 36 });
  dg.with(T(r, 0, 0), () => latheZ(dg, [[0, 1], [rp, 1], [rp, h + 6], [rp + 2.2, h + 7], [rp + 2.2, h + 9], [0, h + 9.5]], MAT.steel, { col: '#ffffff', seg: 28 }));
  const driver = S.mesh(dg);
  // the plate under both, bearing bosses, screws
  const xl = -(r + rp + 5) - 22, xr = a + R + 20, cx = (xl + xr) / 2, PW = xr - xl, PH = 2 * R + 40;
  const pg = new Geo();
  prism(pg, rrect(PW, PH, 14, cx, 0), [], -16, -4, MAT.blast, { col: DYE.frame });
  for (const x of [0, a]) pg.with(T(x, 0, 0), () => latheZ(pg, [[0, -4], [22, -4], [22, -2], [19, -1], [0, -1]], MAT.brass, { col: '#ffffff', seg: 40 }));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pg.with(T(cx + sx * (PW / 2 - 16), sy * (PH / 2 - 16), -4), () => capScrew(pg, 4.2));
  const plate = S.mesh(pg);
  const lay = M.mul(M.RY(yaw), RX(-Math.PI / 2));   // laid flat, then turned about the vertical (9:16: the wheel behind the driver)
  const place = m => M.mul(T(...c), M.mul(lay, m));
  plate.model = place(M.id());
  // pose(th): the driver's angle (0: pin deepest in a slot); the wheel turns the other way
  const pose = th => {
    const w = TAU / n / 2 - geneva(th, n);
    driver.model = place(RZ(th));
    wheel.model = place(M.mul(T(a, 0, 0), RZ(w)));
    return { w, pin: [r * Math.cos(th), r * Math.sin(th)] };
  };
  const Wp = (x, y, z = 0) => M.point(place(M.id()), [x, y, z]);
  const bounds = [Wp(cx - PW / 2, -PH / 2, -16), Wp(cx + PW / 2, -PH / 2, -16), Wp(cx - PW / 2, PH / 2, -16), Wp(cx + PW / 2, PH / 2, -16), Wp(0, 0, h + 14), Wp(a, 0, h + 10)];
  return { pose, bounds, a, r, R, n, Wp, centre: Wp(a / 2, 0, 0) };
}
