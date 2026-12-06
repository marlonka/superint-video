/**
 * The cast rig: one skeleton, one pose vocabulary and one acting script for every character of
 * this style. A character stands, talks, points, waves, shrugs, thinks, reacts and walks in any
 * block; cast.js draws it in this medium. Nothing here draws.
 *
 * Units: a figure is about 100 units tall, feet on the ground at y = 0, the top of the head near
 * y = -100, x to the right. A figure always faces +x here; cast.js mirrors it for `flip: -1`.
 * Angles in degrees. An arm angle is measured from straight down and grows toward the facing
 * direction (90 = straight forward, 180 = straight up, -90 = straight back); the elbow bends the
 * forearm further the same way. Legs are placed by their feet (two-bone IK, knees forward).
 *
 * Timing: `perform()` takes the clip time and holds it on the drawing, on twos by default (12
 * drawings a second), blinks and mouths on threes (8 a second). comic-history shoots its paper
 * puppets on twos (show.js), every beat moving in over two drawings, and cast.js places each
 * joint a hair differently on every drawing, as an animator's hands do under the camera.
 */
import { random } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const E = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
/** 0 → 1 from `at` over `dur` seconds. */
export const ramp = (time, at, dur = 0.5, ease = E.inOutCubic) => ease(clamp((time - at) / Math.max(1e-6, dur)));
/** A seeded number in [0, 1) for any keys. */
export const hash = (...k) => random(k.join(':'), 0);
/** The time of the drawing on screen when a thing is animated at `fps` drawings a second. */
export const held = (time, fps = 12) => Math.floor(time * fps + 1e-6) / fps;
/** The index of the drawing on screen at `fps` drawings a second. */
export const drawingAt = (time, fps = 12) => Math.floor(time * fps + 1e-6);
/** Smooth value noise in [-1, 1]. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return lerp(hash('n', seed, i) * 2 - 1, hash('n', seed, i + 1) * 2 - 1, s);
}

// ---------------------------------------------------------------- the pose

/**
 * A pose: every number blends, every string switches halfway. Body: `lean` (torso from upright,
 * + forward), `hipX`/`hipY` (pelvis shift, + down), `sq` (squash and stretch about the feet,
 * 1 = none), `turn` (body: 0 front, 1 three-quarter), `shrug` (0–1). Head: `tilt` (roll), `nod`
 * (-1 up … 1 down), `look` (head turn like `turn`). Arms n(ear)/f(ar): `Sh` shoulder, `El` elbow,
 * `Wr` wrist, `Hand` shape. Feet: `Fx` forward of the hip, `Fy` lift, `Fa` toe pitch. Face: `open`
 * (0 shut … 1.3 wide), `lid` (upper lid down 0–1), `gx`/`gy` gaze, `browIn`/`browOut` (+ up),
 * `mouth`, `jaw` (0–1), `pupil` (iris scale), `eyes` ('open', 'happy', 'shut', 'wince'),
 * `blush`, `sweat`, `wind` (hair and cloth in the wind, 0–1).
 */
export const REST = {
  lean: 0, hipX: 0, hipY: 0, hipTilt: 4, sq: 1, turn: 0.72, shrug: 0, breath: 0,
  tilt: 0, nod: 0, look: 0.72,
  nSh: 3, nEl: 14, nWr: 6, nHand: 'relax',
  fSh: -7, fEl: 13, fWr: 0, fHand: 'relax',
  nFx: 0.6, nFy: 0, nFa: 0, fFx: 3.4, fFy: 0, fFa: 0,
  open: 1, lid: 0.08, gx: 0, gy: 0, browIn: 0, browOut: 0, mouth: 'smile', jaw: 0, pupil: 1, eyes: 'open',
  blush: 0, sweat: 0, wind: 0, glow: 0, pop: 0,
};

/** Faces: what each part of the face does for a feeling. Mix into a pose with `{...pose, ...FACE.x}`. */
export const FACE = {
  neutral: { mouth: 'flat', browIn: 0, browOut: 0, lid: 0.1, open: 1, pupil: 1, eyes: 'open', jaw: 0, blush: 0, sweat: 0 },
  smile: { mouth: 'smile', browIn: 0.1, browOut: 0.05, lid: 0.14, open: 1, pupil: 1, eyes: 'open', jaw: 0, blush: 0.25, sweat: 0 },
  happy: { mouth: 'grin', browIn: 0.35, browOut: 0.2, lid: 0, open: 1, pupil: 1, eyes: 'happy', jaw: 0.6, blush: 0.6, sweat: 0 },
  laugh: { mouth: 'laugh', browIn: 0.45, browOut: 0.25, lid: 0, open: 1, pupil: 1, eyes: 'happy', jaw: 1, blush: 0.7, sweat: 0 },
  surprised: { mouth: 'o', browIn: 0.9, browOut: 0.75, lid: -0.1, open: 1.22, pupil: 0.72, eyes: 'open', jaw: 0.55, blush: 0, sweat: 0 },
  shock: { mouth: 'shout', browIn: 1, browOut: 0.9, lid: -0.15, open: 1.3, pupil: 0.5, eyes: 'open', jaw: 0.9, blush: 0, sweat: 1 },
  angry: { mouth: 'teeth', browIn: -1, browOut: 0.35, lid: 0.32, open: 0.95, pupil: 0.85, eyes: 'open', jaw: 0.35, blush: 0, sweat: 0 },
  sad: { mouth: 'frown', browIn: 0.8, browOut: -0.45, lid: 0.38, open: 0.9, pupil: 1, eyes: 'open', jaw: 0, gy: 0.35, blush: 0, sweat: 0 },
  worried: { mouth: 'wavy', browIn: 0.75, browOut: -0.2, lid: 0.12, open: 1.05, pupil: 0.9, eyes: 'open', jaw: 0.15, blush: 0, sweat: 1 },
  determined: { mouth: 'set', browIn: -0.7, browOut: 0.15, lid: 0.3, open: 1, pupil: 0.95, eyes: 'open', jaw: 0, blush: 0, sweat: 0 },
  smug: { mouth: 'smirk', browIn: -0.1, browOut: 0.45, lid: 0.45, open: 1, pupil: 1, eyes: 'open', jaw: 0, blush: 0.2, sweat: 0 },
  thinking: { mouth: 'flat', browIn: 0.35, browOut: -0.1, lid: 0.2, open: 1, pupil: 1, eyes: 'open', gx: 0.5, gy: -0.6, jaw: 0, blush: 0, sweat: 0 },
  wince: { mouth: 'teeth', browIn: 0.6, browOut: -0.3, lid: 0, open: 1, pupil: 1, eyes: 'wince', jaw: 0.3, blush: 0, sweat: 1 },
};

/** Blends two poses: numbers linearly, strings at the halfway point. */
export function mixPose(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return { ...a, ...b };
  const out = { ...a };
  for (const k in b) {
    const x = a[k], y = b[k];
    out[k] = typeof y === 'number' && typeof x === 'number' ? x + (y - x) * t : (t < 0.5 ? (x ?? y) : y);
  }
  return out;
}

// ---------------------------------------------------------------- the skeleton

/** The proportions of a figure: lengths in units (see cast.js for each character's). */
export const BUILD = {
  head: 14.6, neck: 4.2, torso: 28.8, sw: 9.2, hw: 6.8, upper: 16.2, fore: 14.2, hand: 7,
  thigh: 24.2, shin: 23.4, ankle: 3.4, foot: 8.2,
};

const dir = a => [Math.sin(a * RAD), Math.cos(a * RAD)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const rot = (v, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A two-bone chain from `a` reaching for `t`, the middle joint bent toward +x (or -x with bend = -1). */
export function reach(a, t, l1, l2, bend = 1) {
  const d = Math.min(dist(a, t), l1 + l2 - 1e-4), base = Math.atan2(t[1] - a[1], t[0] - a[0]);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), off = Math.acos(c);
  const k1 = [a[0] + Math.cos(base + off) * l1, a[1] + Math.sin(base + off) * l1];
  const k2 = [a[0] + Math.cos(base - off) * l1, a[1] + Math.sin(base - off) * l1];
  const mid = (k1[0] - k2[0]) * bend >= 0 ? k1 : k2;
  const end = [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d];
  return [mid, end];
}

/**
 * The joints of a pose for a build: pelvis, neck (base), head pivot (under the chin) and the
 * head's angle; shoulders, elbows, wrists and hand angles; hips, knees, ankles and toes. Arrays
 * are [near, far]. The figure faces +x; the near side is toward -x in a three-quarter view.
 */
export function skeleton(P, B = BUILD) {
  const legLen = B.thigh + B.shin;
  const stand = legLen + B.ankle;
  const pelvis = [P.hipX, -stand + P.hipY];
  const up = [Math.sin(P.lean * RAD), -Math.cos(P.lean * RAD)];
  const chestLen = B.torso * (1 + 0.012 * P.breath);
  const neck = add(pelvis, up, chestLen);
  const t = clamp(P.turn, 0, 1.2);
  const swN = B.sw * (1 - 0.1 * t), swF = B.sw * (1 - 0.5 * t);
  const sy = 2.4 - 2.4 * P.shrug;
  const tilt = P.hipTilt || 0;
  const shoulder = [add(neck, rot([-swN, sy], P.lean - tilt * 0.6)), add(neck, rot([swF, sy], P.lean - tilt * 0.6))];
  const headUp = rot([0, -1], P.lean * 0.5 + P.tilt * 0.4);
  const head = add(neck, headUp, B.neck);
  const headAngle = P.lean * 0.65 + P.tilt;
  const arm = (s, sh, el, wr) => {
    const e = add(s, dir(sh), B.upper), w = add(e, dir(sh + el), B.fore);
    return { s, e, w, a1: sh, a2: sh + el, ah: sh + el + wr };
  };
  const arms = [arm(shoulder[0], P.nSh + P.lean, P.nEl, P.nWr), arm(shoulder[1], P.fSh + P.lean, P.fEl, P.fWr)];
  const hwN = B.hw * (1 - 0.12 * t), hwF = B.hw * (1 - 0.45 * t);
  const hips = [add(pelvis, rot([-hwN, 0], P.lean * 0.3 + tilt)), add(pelvis, rot([hwF, 0], P.lean * 0.3 + tilt))];
  const leg = (h, fx, fy, fa, restX) => {
    const ankle = [restX + fx, -B.ankle - fy];
    const [knee, an] = reach(h, ankle, B.thigh, B.shin, 1);
    const toeA = fa * RAD;
    const toe = [an[0] + Math.cos(toeA) * B.foot, an[1] + B.ankle - Math.sin(toeA) * B.foot * 0.9];
    const heel = [an[0] - B.foot * 0.28 * Math.cos(toeA), an[1] + B.ankle + Math.sin(toeA) * B.foot * 0.28];
    return { h, k: knee, a: an, toe, heel, fa };
  };
  const legs = [leg(hips[0], P.nFx, P.nFy, P.nFa, -hwN + P.hipX * 0.2), leg(hips[1], P.fFx, P.fFy, P.fFa, hwF + P.hipX * 0.2)];
  return { pelvis, neck, head, headAngle, up, shoulder, arms, hips, legs, lean: P.lean, turn: t, tilt };
}

/** The angles that point an arm from a shoulder at a target (both in figure units). */
export function aim(shoulder, target, lean = 0) {
  const dx = target[0] - shoulder[0], dy = target[1] - shoulder[1];
  return Math.atan2(dx, dy) / RAD - lean;
}

// ---------------------------------------------------------------- faces in time

/**
 * How far the eyes are open at `time` for a character who blinks every `every` seconds on
 * average: a blink is three drawings on twos (half, shut, half) at seeded moments.
 */
export function blinkAt(seed, time, every = 3.4) {
  let t = 0.6 + hash(seed, 'b0') * every;
  for (let k = 1; t <= time + 0.01 && k < 400; k++) {
    const d = time - t;
    if (d >= 0 && d < 0.25) return [0.45, 0, 0.5][Math.min(2, Math.floor(d * 12))];
    t += every * (0.55 + 0.9 * hash(seed, 'b', k));
  }
  return 1;
}

const VOWEL = { a: 'A', ä: 'E', e: 'E', i: 'E', o: 'O', ö: 'O', u: 'O', ü: 'O', y: 'E' };
/**
 * Lip flaps for a line of text spoken from `at` at `cps` letters a second, one mouth drawing per
 * 1/`fps` s from the letters spoken in it: open for a, wide for e and i, round for o and u,
 * shut for a run of consonants and at pauses. Returns { mouth, jaw, talking }.
 */
export function speech(text, time, { at = 0, cps = 15, fps = 8 } = {}) {
  const s = String(text || '').toLowerCase().replace(/\*/g, '');
  const dur = s.length / cps;
  if (time < at || time >= at + dur) return { mouth: null, jaw: 0, talking: false };
  const i = Math.floor((time - at) * fps + 1e-6);
  const a = Math.floor((i / fps) * cps), b = Math.max(a + 1, Math.floor(((i + 1) / fps) * cps));
  const chunk = s.slice(a, b);
  let v = null;
  for (const ch of chunk) if (VOWEL[ch]) { v = VOWEL[ch]; break; }
  if (!v || /[.,!?;:]/.test(chunk)) return { mouth: 'M', jaw: 0.05, talking: true };
  const jaw = v === 'A' ? 0.95 : v === 'O' ? 0.7 : 0.5;
  return { mouth: v, jaw: jaw * (0.8 + 0.2 * hash(s.length, i)), talking: true };
}
/** How long a line takes at `cps`. */
export const speechLength = (text, cps = 15) => String(text || '').replace(/\*/g, '').length / cps;

// ---------------------------------------------------------------- acting

/**
 * The actions a script can give a character. Each returns the part of the pose it changes at
 * local time `t` (seconds since it began, already held on the drawing) and the block's options
 * `o`; `base` is the pose so far. Arm actions use the far arm when the target lies ahead and the
 * near arm otherwise, unless `o.arm` says 'near' or 'far'.
 */
export const ACTIONS = {
  /** Standing: weight on one leg, a slow breath, a small sway. */
  stand(t, o, base) {
    const br = Math.sin(t * 1.7 + (o.phase || 0));
    return { breath: br, hipX: 0.25 * Math.sin(t * 0.6 + (o.phase || 0)), nSh: base.nSh + br * 0.8, fSh: base.fSh - br * 0.6 };
  },
  /** A walk cycle on the spot; the block moves the figure by `walkSpeed()` units a second. */
  walk(t, o) {
    const T = o.period || 0.96, S = o.stride || 26, ph = ((t / T) % 1 + 1) % 1;
    const foot = p => {
      const q = (p % 1 + 1) % 1;
      if (q < 0.5) return [S / 2 - (q / 0.5) * S, 0, 0];
      const s = (q - 0.5) / 0.5, e = 0.5 - 0.5 * Math.cos(Math.PI * s);
      return [-S / 2 + e * S, Math.sin(Math.PI * s) * (o.lift || 4.6), s < 0.5 ? -18 * Math.sin(Math.PI * s * 2) : 10 * Math.sin(Math.PI * (s - 0.5) * 2)];
    };
    const n = foot(ph), f = foot(ph + 0.5);
    const bob = 1.1 * (0.5 + 0.5 * Math.cos(ph * TAU * 2));
    const swing = Math.sin(ph * TAU);
    return {
      nFx: n[0], nFy: n[1], nFa: n[2], fFx: f[0], fFy: f[1], fFa: f[2],
      hipY: bob, hipTilt: 2.5 * swing, lean: 4 + (o.lean || 0), nSh: -swing * 17, nEl: 16 + 14 * Math.max(0, -swing), fSh: swing * 15 - 4, fEl: 16 + 16 * Math.max(0, swing),
      tilt: -1.5 * swing,
    };
  },
  /**
   * Points at `o.to` (figure units): a pull back, a strike past the mark, a settle, a hold. With
   * `o.tip` (how far the pointing tip reaches past the wrist: a finger, a pointer) the elbow bends
   * just so far that the tip lands on the mark when it is within reach.
   */
  point(t, o, base, B) {
    const J = skeleton(base, B);
    const far = o.arm ? o.arm === 'far' : o.to[0] > J.neck[0];
    const s = J.shoulder[far ? 1 : 0];
    let a = aim(s, o.to, base.lean) - (o.tip ? 0 : 4), bend = 6;
    if (o.tip) {
      const d = Math.hypot(o.to[0] - s[0], o.to[1] - s[1]), U = B.upper, Lf = B.fore + o.tip;
      if (d < U + Lf - 0.5) {
        const th = Math.acos(clamp((d * d - U * U - Lf * Lf) / (2 * U * Lf), -1, 1));
        bend = th / RAD; a -= Math.asin(clamp((Lf * Math.sin(th)) / Math.max(1e-6, d), -1, 1)) / RAD;
      }
    }
    const k = t < 0.08 ? -0.12 * (t / 0.08) : t < 0.2 ? lerp(-0.12, 1.1, E.outCubic((t - 0.08) / 0.12)) : lerp(1.1, 1, E.inOutCubic(clamp((t - 0.2) / 0.14)));
    const rest = far ? base.fSh : base.nSh;
    const sh = lerp(rest, a, k), el = lerp(far ? base.fEl : base.nEl, bend, clamp(k));
    const side = far ? 'f' : 'n';
    // until the strike the hand keeps the shape it had
    return { [side + 'Sh']: sh, [side + 'El']: el, [side + 'Wr']: 0, [side + 'Hand']: k > 0.4 ? 'point' : (far ? base.fHand : base.nHand), look: o.look ?? base.look, lean: base.lean + (o.to[1] < -80 ? -2 : 1.5) };
  },
  /** Waves with the arm that is free: up, then the forearm swings at three swings a second. */
  wave(t, o) {
    const side = o.arm === 'near' ? 'n' : 'f';
    const sw = Math.sin(t * TAU * 1.6) * 24;
    const up = E.outCubic(clamp(t / 0.25));
    return { [side + 'Sh']: (side === 'n' ? -1 : 1) * lerp(10, 132, up), [side + 'El']: (side === 'n' ? -1 : 1) * (28 + sw * up), [side + 'Hand']: 'open', [side + 'Wr']: 0 };
  },
  /** Both arms up, fists: a cheer that bounces on the drawing (`o.v`: the arms in a V, lower and wider). */
  cheer(t, o = {}) {
    const b = Math.abs(Math.sin(t * TAU * 1.4));
    const up = E.outBack(clamp(t / 0.25)), A = o.v ? 122 : 150;
    return { nSh: lerp(REST.nSh, -A, up), nEl: -22, fSh: lerp(REST.fSh, A, up), fEl: 22, nHand: 'fist', fHand: 'fist', hipY: -1.5 * b * up, sq: 1 + 0.03 * b * up, nod: -0.25 * up };
  },
  /** Shoulders up, forearms out, palms up. */
  shrug(t) {
    const k = E.outBack(clamp(t / 0.3));
    return { shrug: k, nSh: lerp(REST.nSh, -24, k), nEl: lerp(REST.nEl, -62, k), fSh: lerp(REST.fSh, 26, k), fEl: lerp(REST.fEl, 62, k), nHand: 'open', fHand: 'open', tilt: 6 * k };
  },
  /** A fist at the chin, the other arm down, the head tipped, the eyes up, the mouth shut tight. */
  think(t, o, P) {
    const k = E.inOutCubic(clamp(t / 0.35));
    return {
      nSh: lerp(REST.nSh, 34, k), nEl: lerp(REST.nEl, 136, k), nWr: 10 * k, nHand: 'fist', fSh: lerp(P.fSh, -4, k), fEl: lerp(P.fEl, 16, k), fHand: 'relax',
      tilt: -7 * k, nod: 0.15 * k, gx: 0.5 * k, gy: -0.6 * k, browIn: lerp(P.browIn, 0.35, k), browOut: lerp(P.browOut, -0.1, k), lid: lerp(P.lid, 0.2, k), blush: lerp(P.blush, 0, k),
      ...(k > 0.5 ? { mouth: 'flat' } : {}),
    };
  },
  /** Talking with the hands: an open hand that beats on the stressed words. */
  gesture(t, o) {
    const beat = Math.max(0, Math.sin(t * TAU * (o.rate || 1.3)));
    const k = E.outCubic(clamp(t / 0.25));
    const side = o.arm === 'far' ? 'f' : 'n', rest = side === 'n' ? REST.nSh : REST.fSh;
    return { [side + 'Sh']: lerp(rest, 22 + 6 * beat, k), [side + 'El']: lerp(side === 'n' ? REST.nEl : REST.fEl, 74 + 12 * beat, k), [side + 'Hand']: 'open', nod: 0.12 * beat * k };
  },
  /** Hands in the pockets, elbows out a little: cool, waiting. */
  pockets(t) {
    const k = E.inOutCubic(clamp(t / 0.3));
    return { nSh: lerp(REST.nSh, -7, k), nEl: lerp(REST.nEl, 40, k), fSh: lerp(REST.fSh, -16, k), fEl: lerp(REST.fEl, 44, k), nHand: k > 0.5 ? 'pocket' : 'relax', fHand: k > 0.5 ? 'pocket' : 'relax', nWr: 0, fWr: 0 };
  },
  /** Holds something in front at chest height with the near hand. */
  hold(t) {
    const k = E.outCubic(clamp(t / 0.3));
    return { nSh: lerp(REST.nSh, 18, k), nEl: lerp(REST.nEl, 78, k), nHand: 'hold' };
  },
  /** One or more nods. */
  nod(t, o) {
    const n = o.times || 2;
    return { nod: t < n * 0.33 ? 0.55 * Math.max(0, Math.sin((t / 0.33) * Math.PI)) : 0 };
  },
  /** A start: crouch on the anticipation drawing, spring up, eyes wide, both hands up beside the head, then hold. */
  surprise(t) {
    const a = t < 0.1 ? t / 0.1 : 0, up = t < 0.1 ? 0 : t < 0.3 ? E.outCubic((t - 0.1) / 0.2) : 1, land = t < 0.3 ? 0 : E.outBack(clamp((t - 0.3) / 0.25));
    const air = t < 0.1 ? 0 : t < 0.3 ? Math.sin(((t - 0.1) / 0.2) * Math.PI * 0.5) : Math.cos(clamp((t - 0.3) / 0.15) * Math.PI * 0.5);
    return {
      ...FACE.surprised, hipY: 2.4 * a - 2.6 * air, sq: 1 - 0.05 * a + 0.05 * air * (1 - land), lean: -7 * up, nod: -0.3 * up,
      nSh: lerp(REST.nSh, -40, up), nEl: lerp(REST.nEl, -125, up), fSh: lerp(REST.fSh, 42, up), fEl: lerp(REST.fEl, 125, up), nHand: 'open', fHand: 'open',
    };
  },
  /** Shock: leaning back, hands up at the chest, sweat. */
  shock(t) {
    const k = E.outBack(clamp(t / 0.2));
    return { ...FACE.shock, lean: -9 * k, nSh: lerp(REST.nSh, 32, k), nEl: lerp(REST.nEl, 118, k), fSh: lerp(REST.fSh, 38, k), fEl: lerp(REST.fEl, 104, k), nHand: 'open', fHand: 'open', hipY: 0.6 * k };
  },
  /** Laughing: the head back, the shoulders shaking on the drawing. */
  laugh(t) {
    const sh = Math.sin(t * TAU * 3);
    return { ...FACE.laugh, nod: -0.25, shrug: 0.25 + 0.15 * sh, hipY: 0.4 * sh, tilt: 4, nSh: 14, nEl: 62, nHand: 'fist' };
  },
  /** Slumped: the head down, the shoulders dropped. */
  slump(t) {
    const k = E.inOutCubic(clamp(t / 0.4));
    return { ...FACE.sad, lean: 6 * k, nod: 0.45 * k, shrug: -0.4 * k, nSh: 2, fSh: -2, nEl: 4, fEl: 4 };
  },
  /** A fist pumped forward, determined. */
  resolve(t) {
    const k = E.outBack(clamp(t / 0.25));
    return { ...FACE.determined, nSh: lerp(REST.nSh, 40, k), nEl: lerp(REST.nEl, 92, k), nHand: 'fist', lean: 3 * k };
  },
  /** Turns the head (and the eyes) toward `o.look` (0 front … 1 three-quarter), gaze `o.gx`, `o.gy`. */
  look(t, o, base) {
    const k = E.inOutCubic(clamp(t / 0.25));
    return { look: lerp(base.look, o.look ?? base.look, k), gx: lerp(base.gx, o.gx ?? 0, k), gy: lerp(base.gy, o.gy ?? 0, k) };
  },
  /**
   * A bouncy idle: the knees give on every beat and the body lands in a squash, the head rocks
   * from side to side over two beats, the arms swing loose. `o.bpm` (120), `o.amp` (1).
   */
  bounce(t, o) {
    const b = (t * (o.bpm || 120)) / 60, ph = b - Math.floor(b), amp = o.amp ?? 1;
    const d = (0.5 + 0.5 * Math.cos(TAU * ph)) ** 2;
    const rock = Math.sin(Math.PI * b);
    return { hipY: 3.6 * d * amp, sq: 1 - 0.065 * d * amp + 0.025 * (1 - d) * amp, tilt: 6 * rock * amp, hipX: 1.2 * rock * amp, nSh: 6 + 10 * rock * amp, fSh: -8 - 10 * rock * amp, nEl: 26, fEl: 24, nod: 0.12 * d * amp };
  },
  /** The strut: a walk in time with the music, one step a beat, knees high, chest out, a bounce in every step. */
  strut(t, o, base, B) {
    const per = 120 / (o.bpm || 120);
    const w = ACTIONS.walk(t, { ...o, period: per, stride: o.stride || 22, lift: o.lift || 8.5 }, base, B);
    const ph = ((t / per) % 1 + 1) % 1, bob = Math.abs(Math.sin(ph * TAU));
    return { ...w, hipY: 2.4 - 4.2 * bob, lean: -5 + (o.lean || 0), nSh: w.nSh * 2.3, fSh: w.fSh * 2.3 - 4, nEl: 42, fEl: 42, tilt: w.tilt * 3, sq: 1 + 0.045 * bob - 0.05 * (1 - bob) };
  },
  /**
   * The take: a squash on the anticipation drawing, a stretch up with the eyes popping out of the
   * head and the arms flung up, a shake while it holds, then a settle with the eyes still big.
   */
  take(t) {
    const a = clamp(t / 0.1), up = t < 0.1 ? 0 : E.outBack(clamp((t - 0.1) / 0.14)), settle = E.inOutCubic(clamp((t - 0.75) / 0.3));
    const shake = t > 0.24 && t < 0.75 ? Math.sin(t * TAU * 9) : 0;
    const pop = (1 - 0.6 * settle) * up;
    return {
      ...FACE.shock, pop, hipY: 4 * a * (1 - up) - 5 * up * (1 - settle), sq: t < 0.1 ? 1 - 0.14 * a : 1 + 0.2 * up * (1 - settle) + 0.02 * shake, lean: -6 * up, tilt: 3 * shake,
      nSh: lerp(REST.nSh, -118, up), nEl: -30 * up, fSh: lerp(REST.fSh, 124, up), fEl: 30 * up, nHand: 'open', fHand: 'open', nFy: 3 * up * (1 - settle), fFy: 5 * up * (1 - settle),
    };
  },
  /** Ta-da: one arm flung up, the other out toward the thing (up toward it with `o.up`), a heel kicked up behind, the chin up. */
  present(t, o) {
    const k = E.outBack(clamp(t / 0.25));
    return { ...FACE.happy, eyes: 'open', nSh: lerp(REST.nSh, o.up ? -150 : -128, k), nEl: -16 * k, fSh: lerp(REST.fSh, o.up ? 150 : 98, k), fEl: (o.up ? 6 : 18) * k, nHand: 'open', fHand: 'open', nFy: 6 * k, nFx: lerp(REST.nFx, -6, k), nFa: -20 * k, nod: (o.up ? -0.45 : -0.2) * k, lean: -3 * k, gy: o.up ? -0.7 * k : 0 };
  },
  /** A Charleston on the beat: a heel kicks out on every beat, the other leg each time, the arms swing the other way. */
  dance(t, o) {
    const b = (t * (o.bpm || 120)) / 60, side = Math.floor(b) % 2, ph = b - Math.floor(b);
    const kick = Math.sin(Math.PI * ph), n = side === 0 ? kick : 0, f = side === 1 ? kick : 0;
    return {
      ...FACE.happy, eyes: 'open', nFx: REST.nFx - 9 * n, nFy: 7 * n, nFa: -25 * n, fFx: REST.fFx + 8 * f, fFy: 8 * f, fFa: 20 * f,
      nSh: 6 + 55 * (f - n), fSh: -8 + 55 * (n - f), nEl: 50, fEl: 50, nHand: 'open', fHand: 'open', hipY: 2.4 * (1 - kick), tilt: 8 * (n - f), sq: 1 - 0.045 * (1 - kick),
    };
  },
  /** A hop: a crouch, the legs tucked in the air for `o.air` s (the block moves the figure), a squash on landing. */
  hop(t, o) {
    const air = o.air || 0.4, c = 0.08;
    if (t < c) { const k = t / c; return { hipY: 4 * k, sq: 1 - 0.1 * k, nSh: 20, fSh: -20 }; }
    if (t < c + air) { const k = (t - c) / air, s = Math.sin(Math.PI * k); return { hipY: -2, sq: 1.08 - 0.08 * k, nFy: 9 * s, fFy: 11 * s, nFx: -2, fFx: 5, nSh: -100, fSh: 110, nEl: -20, fEl: 20, nHand: 'open', fHand: 'open' }; }
    const k = clamp((t - c - air) / 0.18);
    return { hipY: 4.5 * (1 - k), sq: 1 - 0.13 * (1 - k), nSh: lerp(-40, REST.nSh, k), fSh: lerp(40, REST.fSh, k) };
  },
  /**
   * A bow from the waist: one hand at the belly, the other sweeping out, held for `o.hold` s, then
   * up again. With `o.keep` the hands stay as they are (the far arm keeps its slant to the
   * ground) and the bow is `o.lean` degrees deep.
   */
  bow(t, o, base) {
    const d = o.hold ?? 0.6, k = t < 0.3 ? E.inOutCubic(t / 0.3) : t < 0.3 + d ? 1 : 1 - E.inOutCubic(clamp((t - 0.3 - d) / 0.3));
    const face = k > 0.4 ? { eyes: 'happy', mouth: 'smile' } : {};
    if (o.keep) { const lean = (o.lean ?? 18) * k; return { lean, nod: 0.5 * k, fSh: base.fSh - lean, ...face }; }
    return { lean: 26 * k, nod: 0.5 * k, nSh: lerp(REST.nSh, 40, k), nEl: lerp(REST.nEl, 92, k), fSh: lerp(REST.fSh, 72, k), fEl: lerp(REST.fEl, -8, k), fHand: 'open', ...face };
  },
  /** The idea: a finger up beside the head, the eyes wide, a grin; a bulb lights up (`glow`). */
  idea(t) {
    const k = E.outBack(clamp(t / 0.2));
    return { ...FACE.happy, eyes: 'open', open: 1.12, fSh: lerp(REST.fSh, 118, k), fEl: lerp(REST.fEl, 48, k), fHand: 'point', glow: clamp(k), nod: -0.15 * k, hipY: -1.5 * k };
  },
  /**
   * Weightless: the body drifts and turns slowly, the legs dangle bent, the arms paddle a little
   * (`o.phase` offsets it). The block moves the figure up and down.
   */
  float(t, o) {
    const s = Math.sin(t * 1.9 + (o.phase || 0)), c = Math.cos(t * 1.3 + (o.phase || 0));
    return { lean: 6 * s, tilt: 5 * c, nSh: 40 + 14 * s, nEl: 50 + 10 * c, fSh: -30 - 14 * c, fEl: 46 + 10 * s, nHand: 'open', fHand: 'open', nFx: -3 + 2 * s, nFy: 7 + 2 * c, nFa: -25, fFx: 5 - 2 * c, fFy: 4 + 2 * s, fFa: 15, hipY: -2 };
  },
  /**
   * Uses a gadget held out in the far hand toward `o.to` (figure units; straight ahead without
   * it): the arm comes up in 0.2 s, kicks back on each `o.fire` time (local s) and settles.
   */
  use(t, o, base, B) {
    const J = skeleton(base, B), s = J.shoulder[1];
    const a = o.to ? aim(s, o.to, base.lean) : 84;
    const k = E.outCubic(clamp(t / 0.2));
    let kick = 0;
    for (const f of o.fire || []) { const d = t - f; if (d >= 0 && d < 0.3) kick = Math.max(kick, d < 0.06 ? d / 0.06 : 1 - (d - 0.06) / 0.24); }
    return { fSh: lerp(base.fSh, a - 6 + 10 * kick, k), fEl: lerp(base.fEl, 10 + 18 * kick, k), fWr: -6 * kick, fHand: 'hold', lean: base.lean - 3 * kick, gx: 0.4 * k };
  },
  /** Changes the face to `o.face` (a FACE name), with a one-drawing in-between. */
  face(t, o) { return FACE[o.face] || {}; },
};

/**
 * Acts a script at `time`. `script` is { base: 'stand' | 'walk', face: FACE name, seed, wind,
 * beats: [{ at, do, dur?, ...options }] }. A beat lasts `dur` seconds (default: until the end),
 * eases in over `in` (default 0.12 s) and out over 0.16 s. `talk` beats carry `text` (and `cps`)
 * and move the mouth; every other `do` is an ACTIONS name. Time is held on twos, the mouth and
 * blinks on threes. Returns the pose.
 */
export function perform(script, time, B = BUILD, { fps = 12 } = {}) {
  const t = held(time, fps);
  const seed = script.seed || 'cast';
  let P = { ...REST, ...(FACE[script.face || 'smile']), ...(script.pose || {}), wind: script.wind || 0 };
  const baseName = script.base || 'stand';
  P = { ...P, ...ACTIONS[baseName](t, { ...script, phase: hash(seed, 'ph') * 6 }, P, B) };
  let talking = null;
  for (const beat of script.beats || []) {
    if (t < beat.at) continue;
    const local = t - beat.at;
    const dur = beat.dur ?? Infinity;
    if (beat.do === 'talk') {
      if (local < speechLength(beat.text, beat.cps) + 0.05) talking = beat;
      continue;
    }
    const fn = ACTIONS[beat.do];
    if (!fn) continue;
    const inT = beat.in ?? 0.12, outT = beat.out ?? 0.16;
    let w = clamp(local / Math.max(1e-6, inT));
    if (local > dur) w = Math.min(w, 1 - clamp((local - dur) / outT));
    if (w <= 0) continue;
    // reactions and faces own their timing: they switch on the drawing, they do not fade in
    if (['surprise', 'shock', 'face', 'laugh', 'cheer', 'take', 'hop'].includes(beat.do) && local <= dur) w = 1;
    P = mixPose(P, fn(Math.min(local, dur), beat, P, B), w);
  }
  P.open *= blinkAt(seed, held(time, 8), script.blink || 3.4);
  if (talking) {
    const m = speech(talking.text, held(time, 8), { at: talking.at, cps: talking.cps || 15 });
    if (m.talking) { P.mouth = m.mouth; P.jaw = m.jaw; }
  }
  return P;
}

/** How fast a figure walks (units a second) for a walk beat's period and stride, so feet never slide. */
export const walkSpeed = (o = {}) => (2 * (o.stride || 26)) / (o.period || 0.96);
/** How fast a figure struts (units a second) at `bpm` with `stride`. */
export const strutSpeed = (o = {}) => (2 * (o.stride || 22)) / (120 / (o.bpm || 120));
