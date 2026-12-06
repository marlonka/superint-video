// True kinematics, as pure functions of an input angle or of time. Involute gears (external and
// internal) with their outlines, ratios and the tooth phase that lets two wheels mesh; gear trains,
// planetary sets (the Willis relation and the assembly condition); a slider-crank and a four-bar
// linkage in closed form; a Geneva drive; cams for roller followers from a motion law; a deadbeat
// escapement whose wheel steps while the pendulum swings. Angles are radians, lengths millimetres.
import { M } from './m.js';
import { polarRing, tube, prism, circle, hole, TAU } from './forms.js';

export const DEG = Math.PI / 180;
/** The involute function: inv(a) = tan a − a. */
export const inv = a => Math.tan(a) - a;

/**
 * The outline of an external involute gear: z teeth of module m, pressure angle alpha, addendum and
 * dedendum in modules, the thickness at the pitch circle less `backlash` modules. Points run
 * counter-clockwise, tooth 0 centred on +x, every point seen once round the centre.
 */
export function gearOutline(z, m, { alpha = 20 * DEG, add = 1, ded = 1.25, backlash = .05, steps = 7, tip = 3, root = 4 } = {}) {
  const r = m * z / 2, rb = r * Math.cos(alpha), ra = r + add * m, rf = r - ded * m;
  const psi = (Math.PI / 2 - backlash) / z;
  const half = rho => psi + inv(alpha) - inv(Math.acos(Math.min(1, rb / rho)));
  const r0 = Math.max(rb, rf);
  const flank = [];
  if (rf < rb) flank.push([rf, half(rb)]);
  for (let i = 0; i <= steps; i++) { const t = i / steps, rho = r0 + (ra - r0) * t * t; flank.push([rho, half(rho)]); }
  const pts = [], pitch = TAU / z;
  const hRoot = flank[0][1];
  for (let k = 0; k < z; k++) {
    const c = k * pitch;
    for (const [rho, h] of flank) pts.push([rho * Math.cos(c - h), rho * Math.sin(c - h)]);
    const hT = flank[flank.length - 1][1];
    for (let i = 1; i < tip; i++) { const a = c - hT + (2 * hT) * i / tip; pts.push([ra * Math.cos(a), ra * Math.sin(a)]); }
    for (let i = flank.length - 1; i >= 0; i--) { const [rho, h] = flank[i]; pts.push([rho * Math.cos(c + h), rho * Math.sin(c + h)]); }
    const a0 = c + hRoot, a1 = c + pitch - hRoot;
    for (let i = 1; i < root; i++) { const a = a0 + (a1 - a0) * i / root; pts.push([rf * Math.cos(a), rf * Math.sin(a)]); }
  }
  return pts;
}

/** Radii of a gear: pitch, base, tip, root. */
export const radii = (z, m, alpha = 20 * DEG) => ({ r: m * z / 2, rb: m * z / 2 * Math.cos(alpha), ra: m * z / 2 + m, rf: m * z / 2 - 1.25 * m });

/**
 * The angle of gear B (zB teeth) in mesh with gear A (zA, at angle phiA), B's centre seen from A's in
 * direction beta. At phiA = beta a tooth of A points at B, and B shows A a gap.
 */
export const meshAngle = (phiA, zA, zB, beta) => beta + Math.PI + Math.PI / zB - (zA / zB) * (phiA - beta);

/**
 * A gear as a mesh, about z, centred on the origin, from z = −w/2 to w/2. Big wheels get a rim, a thin
 * web cut into `spokes` arms and a hub; small ones are solid. bore: the hole for the arbor.
 */
export function gear(g, z, m, w, mat, { bore = m * 1.2, spokes = z >= 30 ? 5 : 0, web = .45, col, internal = false, rim = 0, holes = 0 } = {}) {
  const { r, rf } = radii(z, m);
  if (internal) {
    // an internal gear: its gaps are the teeth of an external gear with addendum and dedendum swapped
    const o = gearOutline(z, m, { add: 1.25, ded: 1, backlash: -.05 });
    return polarRing(g, o, rim || r + 3.2 * m, -w / 2, w / 2, mat, { col, inner: true });
  }
  const outline = gearOutline(z, m);
  if (holes) {
    // a rim, a recessed web with round lightening holes, a hub
    const rimIn = rf - 1.4 * m, hubR = bore + 1.6 * m, hr = (rimIn - hubR) * .36, hc = (rimIn + hubR) / 2, tw = w * .62;
    polarRing(g, outline, rimIn, -w / 2, w / 2, mat, { col });
    tube(g, bore, hubR, -w / 2, w / 2, mat, { col, seg: 40 });
    const hs = [hole(hubR - .01, 0, 0, 32)];
    for (let k = 0; k < holes; k++) { const a = k / holes * TAU + Math.PI / holes; hs.push(hole(hr, Math.cos(a) * hc, Math.sin(a) * hc, 24)); }
    prism(g, circle(rimIn + .01, 72), hs, -tw / 2, tw / 2, mat, { col, crease: .9 });
    return g;
  }
  if (!spokes) return polarRing(g, outline, bore, -w / 2, w / 2, mat, { col });
  const rimIn = rf - Math.max(1.6 * m, r * .09), hubR = Math.max(bore + 1.8 * m, r * .2), tw = w * web;
  polarRing(g, outline, rimIn, -w / 2, w / 2, mat, { col });
  tube(g, bore, hubR, -w / 2, w / 2, mat, { col, seg: 40 });
  // the arms: each a slightly tapered bar from the hub into the rim
  const armW0 = Math.max(1.4 * m, r * .13), armW1 = armW0 * .72;
  for (let k = 0; k < spokes; k++) {
    const a = k / spokes * TAU + Math.PI / spokes;
    g.with(M.RZ(a), () => prism(g, [[hubR * .8, -armW0 / 2], [rimIn + m * .4, -armW1 / 2], [rimIn + m * .4, armW1 / 2], [hubR * .8, armW0 / 2]], [], -tw / 2, tw / 2, mat, { col, crease: .2 }));
  }
  return g;
}

/** A ratio as text: 1 : 4,5 (the locale of the page). */
export const ratioText = (x, lang = document.documentElement.lang || 'de') => {
  const v = x >= 1 ? x : 1 / x, s = Number(v).toLocaleString(lang, { maximumFractionDigits: v < 10 ? 2 : 1 });
  return x >= 1 ? `${s} : 1` : `1 : ${s}`;
};

/**
 * A planetary set: sun zs, planets zp (n of them), ring zr = zs + 2 zp. The ring stands still; the
 * carrier turns by c. Returns the sun's angle and each planet's angle and centre (Willis, with the
 * tooth phase that the assembly condition (zs + zr) / n = whole number makes possible for all).
 */
export function planetary({ zs, zp, n = 3, m }) {
  const zr = zs + 2 * zp, a = m * (zs + zp) / 2;
  if ((zs + zr) % n) throw new Error(`planetary: (zs + zr) / n must be whole (${zs}, ${zr}, ${n})`);
  return {
    zs, zp, zr, n, a,
    // carrier angle c, ring angle (fixed: 0)
    at(c, ring = 0) {
      const sun = c + ((zp + 1) * Math.PI - zr * (ring - c)) / zs;
      const planets = [];
      for (let k = 0; k < n; k++) {
        const b = c + k / n * TAU;
        planets.push({ x: Math.cos(b) * a, y: Math.sin(b) * a, phi: b + (zr / zp) * (ring - b), beta: b });
      }
      return { sun, planets, carrier: c, ring };
    },
    // the sun turns (1 + zr / zs) times for each turn of the carrier
    ratio: 1 + zr / zs,
  };
}

/** Slider-crank: crank r at angle th, rod l, slider on the x axis offset e. Slider x and rod angle. */
export function sliderCrank(th, r, l, e = 0) {
  const px = r * Math.cos(th), py = r * Math.sin(th);
  const dy = e - py, dx = Math.sqrt(Math.max(0, l * l - dy * dy));
  return { x: px + dx, pin: [px, py], rod: Math.atan2(dy, dx) };
}

/**
 * Four-bar linkage: ground pivots O2 = (0, 0) and O4 = (a, 0), crank b at angle th, coupler c, rocker d.
 * Returns the joint positions and angles (open branch, or crossed with sign −1), null if it cannot close.
 */
export function fourBar(th, a, b, c, d, sign = 1) {
  const A = [b * Math.cos(th), b * Math.sin(th)];
  const dx = a - A[0], dy = -A[1], e = Math.hypot(dx, dy);
  if (e > c + d || e < Math.abs(c - d)) return null;
  const al = Math.atan2(dy, dx), be = Math.acos((c * c + e * e - d * d) / (2 * c * e));
  const ph = al - sign * be;
  const B = [A[0] + c * Math.cos(ph), A[1] + c * Math.sin(ph)];
  return { A, B, coupler: ph, rocker: Math.atan2(B[1], B[0] - a) };
}

/**
 * A Geneva drive with n slots: the driver turns by th (its pin enters a slot at th = −π/2 + π/n and
 * leaves at π/2 − π/n, measured from the line of centres). Returns the wheel's angle (whole steps of
 * 2π/n), smooth while the pin drives and locked between. Centre distance a = r / sin(π/n).
 */
export function geneva(th, n) {
  const half = Math.PI / 2 - Math.PI / n, step = TAU / n;
  const turns = Math.floor((th + Math.PI) / TAU), local = th - turns * TAU;
  let w = turns * step;
  if (local > -half && local < half) {
    const k = Math.sin(Math.PI / n);
    w += Math.atan2(k * Math.sin(local), 1 - k * Math.cos(local)) + step / 2;
  } else if (local >= half) w += step;
  return w;
}

/**
 * Motion laws for cams: cycloidal rise over [0, 1] (no jump in acceleration). A program is a list of
 * {at, len, rise} spans in turns; lift(u) is the follower's lift at cam turn u.
 */
export const cycloidal = s => (s <= 0 ? 0 : s >= 1 ? 1 : s - Math.sin(TAU * s) / TAU);
export function camLift(program, u, h) {
  u = ((u % 1) + 1) % 1;
  let y = 0;
  for (const p of program) {
    const s = (((u - p.at) % 1) + 1) % 1;
    if (s < p.len) y += p.rise * cycloidal(s / p.len);
    else if (s < p.len + p.hold) y += p.rise;
    else if (s < p.len * 2 + p.hold) y += p.rise * (1 - cycloidal((s - p.len - p.hold) / p.len));
  }
  return y * h;
}
/**
 * The outline of a disc cam for a roller follower (radius rr) on a line through the cam's centre: the
 * pitch curve is base + lift, and the cam is its inner offset by the roller (the envelope).
 */
export function camOutline(liftAt, base, rr, n = 180) {
  const pitch = [];
  for (let i = 0; i < n; i++) {
    const u = i / n, th = -u * TAU, rho = base + rr + liftAt(u);
    pitch.push([rho * Math.cos(th + Math.PI / 2), rho * Math.sin(th + Math.PI / 2)]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pitch[(i + n - 1) % n], b = pitch[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    // pitch runs clockwise; its outward normal is to the left of travel
    out.push([pitch[i][0] + dy / l * rr, pitch[i][1] - dx / l * rr]);
  }
  return out.reverse();
}

/**
 * A deadbeat escapement in time: the pendulum swings A sin(2π t / T). Each time it passes the middle a
 * pallet gives way: the wheel turns half a tooth pitch while the pendulum is fast (the impulse, `imp`
 * of the half swing round the middle), then a tooth drops onto the other pallet and the wheel rests
 * until the next pass. One tooth per period. Pure function of t.
 */
export function escapement(t, { T = 2, A = 5 * DEG, teeth = 30, imp = .22 } = {}) {
  const pend = A * Math.sin(TAU * t / T);
  const halfT = T / 2, k = Math.floor((t + T / 4) / halfT), s = (t + T / 4 - k * halfT) / halfT;
  const a = .5 - imp / 2, x = Math.min(1, Math.max(0, (s - a) / imp));
  const e = x * x * (3 - 2 * x);
  const step = TAU / teeth / 2;
  return { pend, wheel: -(k + e) * step, tick: k, since: (s - a - imp) * halfT, moving: x > 0 && x < 1 };
}

/** A shaft that turns at a speed that ramps: starts at s0, settles to s1 (turns per second); turns so far. */
export const rampTurns = (t, s0, s1, k = 1.6) => s1 * t + (s0 - s1) * (1 - Math.exp(-k * t)) / k;

export { circle, hole };
