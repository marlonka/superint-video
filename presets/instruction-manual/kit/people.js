/**
 * instruction-manual people: the fitters, faceless little people of our own design who do every
 * job the manual asks for. A big egg-shaped head without a face, the hair a cap of its own colour
 * with a crisp hairline (crop, bun, ponytail) or a safety helmet; a round barrel of a body in a
 * long-sleeved shirt with a hem, mitten hands with a thumb, trousers with turn-ups over flat shoes.
 * They are solids like every part, so they stand behind and in front of things correctly, and they
 * are posed by where their hands and feet go: arms and legs bend to reach (two-bone IK), the back
 * bends, the head turns to what they look at.
 *
 *   const f = fitter({ hair: 'bun', shirt: '#d5d3cc' });
 *   parts.push(...f.pose({ at: [0, 300], yaw: 0.4, hands: [[...], [...]], look: [...] }));
 *
 * Units are millimetres; y is up; a fitter facing yaw 0 looks along +z. A fitter stands about 1.65 m
 * tall, the head about a sixth of that: friendly, a little stocky.
 */
import { Solid } from './solid.js';
import { M, v3, frameY, at, clamp } from './m.js';

/** Body measures in mm. */
export const BODY = {
  hip: 845, hipW: 88, thigh: 385, shin: 380, ankle: 80,
  shoulder: 440, shoulderW: 148, neck: 505, headUp: 196,
  upper: 268, fore: 236, grip: 52,
  rThigh: 63, rShin: 54, rUpper: 45, rFore: 40,
};

/** Default colours: white skin as the paper's parts are white, greys for clothes. */
export const LOOK = { skin: '#ffffff', hairTone: '#57565c', shirt: '#ffffff', trousers: '#a3a098', shoes: '#57565c', helmet: '#ffffff' };

const cache = new Map();

/** The meshes of one fitter (built once per look). */
function meshes(hair) {
  if (cache.has(hair)) return cache.get(hair);
  const B = BODY, m = {};
  // head: an egg about an axis tilted back, the hair a cap above the hairline, a little proud of the face
  const head = new Solid(), tilt = -0.42, egg = [];
  const R = 128, chin = 142, crown = 138, hl = 34;
  const face = y => R * Math.sqrt(Math.max(0, 1 - (y / (y < 0 ? chin : crown)) ** 2)) * (y < 0 ? 1 - 0.1 * (-y / chin) ** 2 : 1);
  for (let i = 0; i <= 14; i++) { const y = -chin + (hl + chin) * (i / 14); egg.push([face(y), y]); }
  const capR = y => (R + 6) * Math.sqrt(Math.max(0, 1 - (y / (crown + 6)) ** 2));
  head.with(M.RX(tilt), () => {
    head.lathe([[0, -chin], ...egg.slice(1), [0, hl]], { seg: 56 });
    if (hair !== 'helmet' && hair !== 'bare') {
      const cap = [[0, hl - 3]], low = hl - 3;
      for (let i = 0; i <= 12; i++) { const y = low + (crown + 6 - low) * (i / 12); cap.push([capR(Math.min(y, crown + 5.9)), y]); }
      cap[cap.length - 1] = [0, crown + 6];
      head.mat(1, () => head.lathe(cap, { seg: 56 }));
    }
  });
  if (hair === 'bun') head.mat(1, () => head.with(M.T(0, 108, -96), () => head.sphere(50, { seg: 28, rings: 14 })));
  if (hair === 'pony') head.mat(1, () => { head.with(M.T(0, 70, -112), () => head.sphere(34, { seg: 24, rings: 12 })); head.link([0, 66, -122], [0, -95, -150], 30, { r2: 20, seg: 24, rings: 6 }); });
  if (hair === 'helmet') head.mat(2, () => {
    // a safety helmet: a dome with a ridge and a brim all round, longer at the front
    head.with(M.RX(-0.12), () => {
      head.lathe([[0, 52], [R + 10, 52], [R + 12, 70], [R + 4, 112], [R - 22, 160], [0, 172]], { seg: 56 });
      head.lathe([[0, 44], [R + 26, 44], [R + 28, 56], [0, 56]], { seg: 56 });
    });
  });
  m.head = head.build();
  const neck = new Solid(); neck.cyl(44, 150, { seg: 32 }); m.neck = neck.build();
  // body: a round barrel in a shirt, the hem a little proud of the trousers
  const torso = new Solid();
  torso.lathe([[0, 36], [150, 36], [153, 70], [157, 170], [160, 270], [157, 345], [148, 400], [132, 448], [105, 486], [66, 508], [0, 516]], { seg: 56 });
  m.torso = torso.build();
  const pelvis = new Solid();
  pelvis.lathe([[0, -92], [62, -88], [104, -64], [128, -26], [137, 18], [137, 80], [0, 80]], { seg: 56 });
  m.pelvis = pelvis.build();
  const upper = new Solid(); upper.capsule(B.rUpper, B.upper, { r2: B.rFore + 2, seg: 36, rings: 7 }); m.upper = upper.build();
  const fore = new Solid(); fore.capsule(B.rFore + 1, B.fore, { r2: B.rFore + 4, flat: true, seg: 36, rings: 7 }); m.fore = fore.build();
  // a mitten: the palm and fingers in one, a thumb to the side
  const hand = new Solid();
  hand.lathe([[0, -24], [29, -22], [35, 10], [37, 48], [33, 78], [22, 98], [0, 106]], { seg: 32 });
  hand.link([10, 8, 16], [24, 40, 40], 15, { r2: 13, seg: 20, rings: 5 });
  m.hand = hand.build();
  const thigh = new Solid(); thigh.capsule(B.rThigh, B.thigh, { r2: B.rShin + 3, seg: 40, rings: 8 }); m.thigh = thigh.build();
  const shin = new Solid(); shin.capsule(B.rShin + 2, B.shin, { r2: B.rShin + 6, flat: true, seg: 40, rings: 8 }); m.shin = shin.build();
  // a flat shoe, seen from the side and given its width: the ankle at (0, 80)
  const shoe = new Solid();
  shoe.with(M.T(0, 0, -46), () => shoe.extrude([[-52, 0], [128, 0], [154, 10], [165, 30], [158, 50], [130, 64], [70, 76], [30, 96], [-34, 96], [-52, 80], [-60, 40], [-58, 12]], { z0: 0, z1: 92 }));
  m.shoe = shoe.build();
  cache.set(hair, m);
  return m;
}

// ------------------------------------------------------------------ two-bone reach

/** The middle joint of a two-bone limb from a towards t (lengths l1, l2), bent towards `pole`. */
export function reach(a, t, l1, l2, pole) {
  const d0 = v3.sub(t, a), d = clamp(v3.len(d0), Math.abs(l1 - l2) + 1, l1 + l2 - 0.5);
  const u = v3.norm(d0);
  let p = v3.sub(pole, v3.mul(u, v3.dot(pole, u)));
  p = v3.len(p) < 1e-4 ? v3.norm(v3.cross(u, [1, 0, 0])) : v3.norm(p);
  const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const mid = v3.add(a, v3.add(v3.mul(u, l1 * ca), v3.mul(p, l1 * sa)));
  return { mid, end: v3.add(a, v3.mul(u, d)) };
}

const rotY = a => M.RY(a), dirOf = (R, v) => M.dir(R, v);
const asTarget = h => (h == null ? null : Array.isArray(h) ? { at: h } : h);

/**
 * A fitter: pose(spec) → parts for the renderer. spec: {at: [x, z] (the floor under the pelvis),
 * yaw (0 = facing +z), drop (mm the pelvis is lowered: crouch, kneel), lean (forward bend of the
 * back, rad), side (lean to the side), twist (of the shoulders), hands: [left, right] (null: hangs;
 * [x, y, z] or {at, thumb (direction), dir (of the fingers)}: the point the palm holds), feet:
 * [left, right] (null: under the hip; [x, y, z] or {at, yaw, pitch}: the ankle), look: [x, y, z]
 * or null, nod (rad, + down), alpha}.
 */
export function fitter(look = {}) {
  const L = { ...LOOK, ...look }, hair = look.hair || 'crop', mesh = meshes(hair), B = BODY;
  const part = (m, M4, fill, o = {}) => ({ mesh: m, m: M4, fill, cel: true, ...o });

  function solve(spec) {
    const yaw = spec.yaw || 0, Ry = rotY(yaw), lean = spec.lean || 0, side = spec.side || 0, twist = spec.twist || 0;
    const [x0, z0] = spec.at || [0, 0], y0 = B.hip - (spec.drop || 0);
    const pel = [x0, y0, z0];
    const Rp = M.of(Ry, M.RX(lean * 0.35));
    const Rt = M.of(Ry, M.RX(lean), M.RZ(side), M.RY(twist));
    const W = (R, o, v) => v3.add(o, dirOf(R, v));
    const fwd = dirOf(Ry, [0, 0, 1]), left = dirOf(Ry, [1, 0, 0]);
    // legs
    const legs = [1, -1].map((s, i) => {
      const hipJ = W(Rp, pel, [s * B.hipW, -12, 0]);
      const f = asTarget(spec.feet?.[i]) || { at: v3.add([x0, B.ankle, z0], v3.add(v3.mul(left, s * (B.hipW + 18)), v3.mul(fwd, 10))) };
      const ankle = f.at;
      const pole = f.knee || v3.add(v3.mul(fwd, 1), v3.mul(left, s * 0.18));
      const k = reach(hipJ, ankle, B.thigh, B.shin, pole);
      return { hipJ, knee: k.mid, ankle: k.end, yaw: f.yaw ?? yaw, pitch: f.pitch || 0 };
    });
    // arms
    const arms = [1, -1].map((s, i) => {
      const sh = W(Rt, pel, [s * B.shoulderW, B.shoulder, 0]);
      const h = asTarget(spec.hands?.[i]);
      let grip, dir, thumb;
      if (!h) {
        // hanging, a little forward and out, elbows soft
        grip = W(Rt, pel, [s * (B.shoulderW + 46), B.shoulder - B.upper - B.fore - B.grip + 34, 52]);
        dir = v3.norm(dirOf(Rt, [s * 0.12, -1, 0.18])); thumb = dirOf(Rt, [0, 0, 1]);
      } else {
        grip = h.at;
        dir = v3.norm(h.dir || v3.sub(grip, sh));
        thumb = h.thumb || [0, 1, 0];
      }
      const wristT = v3.sub(grip, v3.mul(dir, B.grip));
      const pole = h?.elbow || dirOf(Rt, [s * 0.75, -0.45, -0.55]);
      const k = reach(sh, wristT, B.upper, B.fore, pole);
      return { sh, elbow: k.mid, wrist: k.end, dir, thumb };
    });
    // head: on the neck, turned to what it looks at
    const nb = W(Rt, pel, [0, B.neck - 14, 0]);
    const lean2 = lean * 0.45;
    const Rn = M.of(Ry, M.RX(lean2), M.RZ(side * 0.5));
    let hc = W(Rn, nb, [0, B.headUp, 8]);
    let Rh = M.of(Rn, M.RX(spec.nod || 0));
    if (spec.look) {
      const d = v3.sub(spec.look, hc), hd = Math.hypot(d[0], d[2]);
      const ya = Math.atan2(d[0], d[2]), pa = -Math.atan2(d[1], hd);
      let dy = ya - yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      dy = clamp(dy, -1.1, 1.1);
      Rh = M.of(M.RY(yaw + dy), M.RX(clamp(pa, -0.6, 0.75) + (spec.nod || 0)));
    }
    hc = W(Rn, nb, [0, B.headUp, 8]);
    return { pel, Rp, Rt, Rn, Rh, legs, arms, nb, hc };
  }

  return {
    look: L, hair,
    /** The skeleton of a pose (joints in world space), for tools held in a hand. */
    solve,
    pose(spec) {
      const S = solve(spec), a = spec.alpha ?? 1, w = spec.weight ?? 1, o = { alpha: a, weight: w };
      const parts = [];
      const seg = (m, p, q, ref, fill) => parts.push(part(m, at(p, frameY(v3.sub(q, p), ref)), fill, o));
      parts.push(part(mesh.pelvis, at(S.pel, S.Rp), L.trousers, o));
      for (const g of S.legs) {
        seg(mesh.thigh, g.hipJ, g.knee, [0, 0, 1], L.trousers);
        seg(mesh.shin, g.knee, g.ankle, [0, 0, 1], L.trousers);
        const Rf = M.of(M.RY(g.yaw - Math.PI / 2), M.RZ(-g.pitch));
        parts.push(part(mesh.shoe, at(v3.sub(g.ankle, dirOf(Rf, [0, B.ankle, 0])), Rf), L.shoes, o));
      }
      parts.push(part(mesh.torso, at(S.pel, S.Rt), L.shirt, o));
      parts.push(part(mesh.neck, at(S.nb, S.Rn), L.skin, o));
      parts.push(part(mesh.head, at(S.hc, S.Rh), [L.skin, L.hairTone, L.helmet], o));
      for (const g of S.arms) {
        seg(mesh.upper, g.sh, g.elbow, [0, 0, 1], L.shirt);
        seg(mesh.fore, g.elbow, g.wrist, [0, 0, 1], L.shirt);
        parts.push(part(mesh.hand, at(g.wrist, frameY(g.dir, g.thumb)), L.skin, o));
      }
      return parts;
    },
  };
}

/**
 * Ready poses by name, for a fitter standing at `at` facing `yaw`: 'stand' (arms hanging), 'hips'
 * (hands on hips), 'point' (the left arm out towards the world point `to`), 'wave' (the left hand
 * up), 'carry' (holding a board level in front: `hold` = the two world points the hands grip),
 * 'squat' (down on the heels, hands low in front or at `hold`), 'lift' (squatting, a board's edge
 * at `hold` lifted). A `hold` entry is a world point or a whole hand spec ({at, dir, thumb, elbow}). o: {at, yaw, look, nod, to, hold, …} — any pose field in o.pose wins.
 */
export function stance(name, o = {}) {
  const yaw = o.yaw || 0, [x0, z0] = o.at || [0, 0];
  const fwd = [Math.sin(yaw), 0, Math.cos(yaw)], left = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const P = (l, y, f) => [x0 + left[0] * l + fwd[0] * f, y, z0 + left[2] * l + fwd[2] * f];
  const Dn = (l, y, f) => v3.norm([left[0] * l + fwd[0] * f, y, left[2] * l + fwd[2] * f]);
  const spec = { at: [x0, z0], yaw, look: o.look, nod: o.nod, alpha: o.alpha, weight: o.weight };
  const hip = s => ({ at: P(s * 196, 955, -14), dir: Dn(-s * 0.35, -0.25, 0.9), thumb: Dn(0, 0.2, -1), elbow: Dn(s, -0.1, -0.2) });
  if (name === 'hips') spec.hands = [hip(1), hip(-1)];
  if (name === 'point' || name === 'wave') {
    const sh = P(BODY.shoulderW, BODY.hip + BODY.shoulder, 0);
    const to = name === 'wave' ? P(700, 2150, 250) : o.to || P(500, 1650, 900);
    const d = v3.norm(v3.sub(to, sh));
    spec.hands = [{ at: v3.add(sh, v3.mul(d, 520)), dir: name === 'wave' ? Dn(0.15, 1, 0.1) : d, thumb: name === 'wave' ? Dn(0, 0, 1) : [0, 1, 0], elbow: Dn(0.6, -0.8, 0) }, o.other === 'hips' ? hip(-1) : null];
  }
  if (name === 'carry') {
    const [a, b] = o.hold || [P(330, 990, 330), P(-330, 990, 330)];
    spec.hands = [[a, -0.4], [b, 0.4]].map(([h, s]) => (h && h.at ? h : { at: h, thumb: [0, 1, 0], dir: Dn(s, -0.3, 0.8) }));
    spec.lean = -0.05;
  }
  if (name === 'squat' || name === 'lift') {
    spec.drop = 420; spec.lean = 0.55;
    spec.feet = [{ at: P(150, 80, 120) }, { at: P(-150, 80, 70) }];
    const [a, b] = o.hold || [P(110, 300, 450), P(-110, 300, 470)];
    spec.hands = [a, b].map(h => (h && h.at ? h : { at: h, thumb: name === 'lift' ? [0, 1, 0] : undefined }));
  }
  return { ...spec, ...(o.pose || {}) };
}
