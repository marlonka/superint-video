// Players, ball and goals, drawn in 2D through a camera from cams.js over the stadium. A player is
// a skeleton in metres (hips, knees, ankles, toes, spine, shoulders, elbows, wrists, head) posed
// by the stride's phase, a kick, a keeper's dive or a celebration, projected joint by joint and
// drawn as capsules in the kit's colours, far limbs first and darker. Each casts four faint
// shadows away from the floodlights and a contact shadow. Pure functions of state and camera.
import { v3, clamp, mix, smooth, hash, shadeHex, mixHex, rgba } from './m.js';
import { PITCH } from './match.js';

const LIGHTS = [[-58, 34, 57], [58, 34, 57], [-58, 34, -57], [58, 34, -57]];

/** The skeleton of a player in world space: {pel, hipL, hipR, kneeL, …, head, headR, fwd, right}. */
export function bodyOf(p) {
  const s = p.look.height / 1.8, h = p.heading;
  let fwd = [Math.cos(h), 0, Math.sin(h)], right = [Math.sin(h), 0, -Math.cos(h)];
  const k = clamp(p.speed / 7), ph = p.phase;
  // the stride: thighs swing, knees fold in the swing, the pelvis bobs, the trunk leans in
  const leg = side => {
    const q = ph + (side < 0 ? 0 : Math.PI);
    let th = k * (.12 + .62 * Math.sin(q)) + (1 - k) * .05 * side * Math.sin(p.t * 1.3 + p.look.seed);
    let kn = k * (.28 + 1.25 * Math.pow(Math.max(0, Math.cos(q - .5)), 1.4)) + (1 - k) * .14;
    return [th, kn];
  };
  let L = leg(-1), R = leg(1);
  let pelY = (.98 - .07 * k + .04 * k * Math.abs(Math.sin(ph))) * s, lean = .06 + .2 * k;
  const armSwing = side => -.62 * k * Math.sin(ph + (side < 0 ? 0 : Math.PI));
  let arm = { L: [armSwing(-1), .18 + .1 * k, .45 + 1.05 * k], R: [armSwing(1), .18 + .1 * k, .45 + 1.05 * k] };
  // a kick: back-swing, contact, follow-through; the other arm out for balance
  if (p.kick) {
    const u = (p.t - p.kick.t) / .38, w = smooth(-1.15, -.75, u) * (1 - smooth(.7, 1.2, u)), pw = p.kick.power;
    const th = u < -.25 ? mix(-.15, -.75, smooth(-1, -.3, u)) : u < .3 ? mix(-.75, 1.05 * pw, smooth(-.25, .3, u)) : mix(1.05 * pw, .2, smooth(.3, 1.1, u));
    const kn = u < -.25 ? mix(.6, 1.55, smooth(-1, -.3, u)) : mix(1.55, .12, smooth(-.25, .15, u));
    const kickL = p.kick.leg < 0;
    const K = [th, kn], P = [.12, .32];
    if (kickL) { L = blend2(L, K, w); R = blend2(R, P, w); } else { R = blend2(R, K, w); L = blend2(L, P, w); }
    const out = kickL ? 'R' : 'L';
    arm[out] = blend3(arm[out], [.2, 1.0, .5], w);
    lean = mix(lean, -.04, w);
  }
  let cele = 0;
  if (p.pose?.type === 'celebrate') { cele = smooth(0, .5, p.t - p.pose.t); arm.L = blend3(arm.L, [.1, 1.45, .15], cele); arm.R = blend3(arm.R, [.1, 1.45, .15], cele); lean = mix(lean, -.05, cele * .5); }
  let dive = 0, side = 1;
  if (p.pose?.type === 'dive') {
    dive = clamp((p.t - p.pose.t) / .35); side = p.pose.side;
    arm.L = blend3(arm.L, [0, 2.9, .1], smooth(0, .4, dive)); arm.R = blend3(arm.R, [0, 2.9, .1], smooth(0, .4, dive));
    L = blend2(L, [.1, .15], dive); R = blend2(R, [-.1, .15], dive);
  }
  // build in the player's own frame: f forward, u up, r right (metres)
  const P = (f, u, r) => [f, u, r];
  const pel = P(0, pelY, 0);
  const spine = [Math.sin(lean), Math.cos(lean)];
  const neck = P(spine[0] * .5 * s, pelY + spine[1] * .5 * s, 0);
  const head = P(neck[0] + spine[0] * .14 * s, neck[1] + spine[1] * .14 * s, 0);
  const J = { pel, neck, head };
  for (const [nm, sd, a] of [['L', -1, L], ['R', 1, R]]) {
    const hip = P(0, pelY - .02 * s, sd * .1 * s);
    const knee = P(hip[0] + Math.sin(a[0]) * .46 * s, hip[1] - Math.cos(a[0]) * .46 * s, hip[2] + sd * .01 * s);
    const sh = a[0] - a[1];
    const ankle = P(knee[0] + Math.sin(sh) * .45 * s, knee[1] - Math.cos(sh) * .45 * s, knee[2]);
    const toe = P(ankle[0] + Math.cos(sh * .5) * .2 * s, Math.max(.02, ankle[1] - .04 * s), ankle[2]);
    J['hip' + nm] = hip; J['knee' + nm] = knee; J['ankle' + nm] = ankle; J['toe' + nm] = toe;
    const ar = arm[nm];
    const shoulder = P(neck[0] - spine[0] * .05 * s, neck[1] - .05 * s, sd * .19 * s);
    // the arm: swing a (forward), abduction b (out to the side), elbow e
    const ua = [Math.sin(ar[0]) * Math.cos(ar[1]), -Math.cos(ar[0]) * Math.cos(ar[1]), sd * Math.sin(ar[1])];
    const elbow = v3.add(shoulder, v3.mul(ua, .29 * s));
    const fa = v3.norm(v3.add(ua, [Math.sin(ar[2]) * 1.2, Math.sin(ar[2]) * .5 * Math.sign(-ua[1] + .2), 0]));
    const wrist = v3.add(elbow, v3.mul(fa, .27 * s));
    J['sh' + nm] = shoulder; J['el' + nm] = elbow; J['wr' + nm] = wrist;
  }
  // a dive: the body rolls about the forward axis, pivoting on the feet, and leaves the ground
  if (dive > 0) {
    const ang = 1.35 * smooth(0, 1, dive) * side, ca = Math.cos(ang), sa = Math.sin(ang), lift = .45 * Math.sin(Math.PI * Math.min(1, dive * 1.2));
    for (const key in J) { const [f, u, r] = J[key]; J[key] = [f, u * ca + lift, r * ca + u * sa]; }
  }
  // to world space
  const W = {};
  for (const key in J) { const [f, u, r] = J[key]; W[key] = [p.x + fwd[0] * f + right[0] * r, u, p.z + fwd[2] * f + right[2] * r]; }
  W.headR = .105 * s; W.fwd = fwd; W.right = right; W.s = s;
  return W;
}

const blend2 = (a, b, w) => [mix(a[0], b[0], w), mix(a[1], b[1], w)];
const blend3 = (a, b, w) => [mix(a[0], b[0], w), mix(a[1], b[1], w), mix(a[2], b[2], w)];

/** A player's box on screen: {x, y, w, h, head: [x, y], foot: [x, y], depth}. */
export function playerBox(cam, p) {
  const B = bodyOf(p), pts = ['head', 'toeL', 'toeR', 'wrL', 'wrR', 'ankleL', 'ankleR'].map(k => cam.project(B[k]));
  const hp = cam.project(B.head), r = B.headR * cam.scale(B.head);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x0 = Math.min(...xs) - r, x1 = Math.max(...xs) + r, y0 = hp[1] - r, y1 = Math.max(...ys) + 2;
  const foot = cam.project([p.x, 0, p.z]);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, head: [hp[0], hp[1] - r], foot: [foot[0], foot[1]], depth: foot[2] };
}

/** Draws one player. o: {mono (0..1 drained), glow, alpha}. */
export function drawPlayer(g, cam, p, o = {}) {
  const B = bodyOf(p), kit = p.look.kit, look = p.look, s = B.s;
  const centre = cam.depth([p.x, .9, p.z]);
  const segs = [];
  const seg = (a, b, r, col, z = 0) => segs.push({ a: B[a] || a, b: B[b] || b, r: r * s, col, z });
  const lerpJ = (a, b, t) => v3.mix(B[a], B[b], t);
  for (const n of ['L', 'R']) {
    const mid = lerpJ('hip' + n, 'knee' + n, .58), sock = lerpJ('knee' + n, 'ankle' + n, .12);
    seg('hip' + n, mid, .088, kit.shorts);
    seg(mid, 'knee' + n, .066, look.skin);
    seg(sock, 'ankle' + n, .056, kit.socks);
    seg('knee' + n, sock, .06, look.skin);
    seg('ankle' + n, 'toe' + n, .05, look.boots);
    const sleeve = lerpJ('sh' + n, 'el' + n, .55);
    seg('sh' + n, sleeve, .058, kit.shirt);
    seg(sleeve, 'el' + n, .045, look.gloves ? kit.shirt : look.skin);
    seg('el' + n, 'wr' + n, .04, look.gloves ? kit.shirt : look.skin);
    seg('wr' + n, 'wr' + n, .055, look.gloves ? '#e8edf2' : look.skin);
  }
  seg('neck', 'head', .05, look.skin);
  const torso = { torso: true, z: 0, col: kit.shirt };
  // project, sort far to near
  const P = segs.map(q => {
    const a = cam.project(q.a), b = cam.project(q.b);
    return { ...q, A: a, Bp: b, d: (a[2] + b[2]) / 2, w: Math.max(.8, q.r * cam.scale(q.a) * 2) };
  });
  const T = ['hipL', 'hipR', 'shL', 'shR', 'pel', 'neck'].map(k => cam.project(B[k]));
  torso.d = cam.depth(v3.mix(B.pel, B.neck, .5));
  const items = [...P, torso].sort((a, b) => b.d - a.d);
  const mono = o.mono || 0;
  const col = (c, far) => {
    let x = far ? shadeHex(c, -.28) : c;
    if (mono > 0) { const [r, gg, bb] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const l = Math.round(.3 * r + .59 * gg + .11 * bb); x = mixHex(x, '#' + [l, l, l].map(v => v.toString(16).padStart(2, '0')).join(''), mono); }
    return x;
  };
  const sc = cam.scale([p.x, 1, p.z]);
  g.save();
  if (o.alpha != null) g.globalAlpha = o.alpha;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // a dark edge round the figure, so it reads on the grass
  g.strokeStyle = 'rgba(8,14,10,.55)';
  for (const q of P) { g.lineWidth = q.w + Math.max(1, sc * .025); g.beginPath(); g.moveTo(q.A[0], q.A[1]); g.lineTo(q.Bp[0], q.Bp[1]); g.stroke(); }
  torsoPath(g, T, B, cam, s); g.lineWidth = Math.max(1, sc * .025); g.stroke();
  for (const q of items) {
    if (q.torso) {
      torsoPath(g, T, B, cam, s);
      const gr = g.createLinearGradient(0, T[5][1], 0, T[4][1]);
      gr.addColorStop(0, col(shadeHex(kit.shirt, .12))); gr.addColorStop(1, col(shadeHex(kit.shirt, -.12)));
      g.fillStyle = gr; g.fill();
      // the side away from the light
      const sx0 = Math.min(T[2][0], T[3][0]), sx1 = Math.max(T[2][0], T[3][0]);
      if (sx1 - sx0 > 4) { const sg = g.createLinearGradient(sx0, 0, sx1, 0); sg.addColorStop(0, 'rgba(255,255,255,.08)'); sg.addColorStop(.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = sg; g.fill(); }
      // trim at the collar and the hem
      g.strokeStyle = col(kit.trim); g.lineWidth = Math.max(.6, .03 * s * sc);
      g.beginPath(); g.moveTo(T[2][0], T[2][1]); g.lineTo(T[5][0], T[5][1] + .02 * sc); g.lineTo(T[3][0], T[3][1]); g.stroke();
      number(g, cam, p, B, kit, col);
      continue;
    }
    const far = q.d > centre + .04;
    g.strokeStyle = col(q.col, far); g.lineWidth = q.w;
    g.beginPath(); g.moveTo(q.A[0], q.A[1]); g.lineTo(q.Bp[0], q.Bp[1]); g.stroke();
    // light from above along the limb, so it reads round
    if (q.w > 3) {
      const o = q.w * .2;
      g.strokeStyle = col(shadeHex(q.col, far ? .06 : .2), false); g.lineWidth = q.w * .42;
      g.beginPath(); g.moveTo(q.A[0], q.A[1] - o); g.lineTo(q.Bp[0], q.Bp[1] - o); g.stroke();
    }
  }
  // the head: skin, hair on the side away from the face
  const hp = cam.project(B.head), hr = Math.max(1.2, B.headR * cam.scale(B.head));
  g.fillStyle = 'rgba(8,14,10,.55)'; g.beginPath(); g.arc(hp[0], hp[1], hr + Math.max(.5, sc * .012), 0, Math.PI * 2); g.fill();
  g.fillStyle = col(look.skin); g.beginPath(); g.arc(hp[0], hp[1], hr, 0, Math.PI * 2); g.fill();
  const face = cam.project(v3.add(B.head, v3.mul(B.fwd, .2)));
  const fx = face[0] - hp[0], fy = face[1] - hp[1], fl = Math.hypot(fx, fy) || 1, toward = -v3.dot(B.fwd, cam.fwd);
  g.save(); g.beginPath(); g.arc(hp[0], hp[1], hr, 0, Math.PI * 2); g.clip();
  g.fillStyle = col(look.hair);
  const cover = look.style === 'buzz' ? .45 : look.style === 'curly' ? 1.05 : .8;
  const back = toward > .3 ? .25 : toward < -.3 ? 1.6 : .9;
  g.beginPath(); g.arc(hp[0] - fx / fl * hr * (back - .3) * .6, hp[1] - hr * (1.15 - cover * .55), hr * (cover + (toward < -.3 ? .6 : 0)), 0, Math.PI * 2); g.fill();
  g.restore();
  if (look.style === 'curly') { g.fillStyle = col(look.hair); g.beginPath(); g.arc(hp[0], hp[1] - hr * .45, hr * .78, Math.PI, 0); g.fill(); }
  g.restore();
}

function torsoPath(g, T, B, cam, s) {
  // shoulders a little wider than the hips; the outline goes round the four corners
  const [hL, hR, sL, sR] = T;
  const grow = (a, b, k) => [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k];
  const SL = grow(sL, sR, .18), SR = grow(sR, sL, .18), HL = grow(hL, hR, .32), HR = grow(hR, hL, .32);
  // seen from the side the torso still has depth: widen by the body's depth across the view
  const side = Math.abs(v3.dot(B.fwd, cam.right)), d = .14 * s * cam.scale(B.pel) * side;
  // round over the shoulders, a little in at the waist
  const mS = [(SL[0] + SR[0]) / 2, (SL[1] + SR[1]) / 2], lift = Math.hypot(SR[0] - SL[0], SR[1] - SL[1]) * .14;
  const mH = [(HL[0] + HR[0]) / 2, (HL[1] + HR[1]) / 2];
  g.beginPath();
  g.moveTo(SL[0] - d, SL[1] + lift * .6);
  g.quadraticCurveTo(mS[0], mS[1] - lift, SR[0] + d, SR[1] + lift * .6);
  g.quadraticCurveTo((SR[0] + HR[0]) / 2 + d * .5, (SR[1] + HR[1]) / 2, HR[0] + d * .8, HR[1]);
  g.quadraticCurveTo(mH[0], mH[1] + lift * .25, HL[0] - d * .8, HL[1]);
  g.quadraticCurveTo((SL[0] + HL[0]) / 2 - d * .5, (SL[1] + HL[1]) / 2, SL[0] - d, SL[1] + lift * .6);
  g.closePath();
}

function number(g, cam, p, B, kit, col) {
  // the shirt number on the back, when the back is to the camera
  const away = v3.dot(B.fwd, cam.fwd);
  if (away < .35) return;
  const c = cam.project(v3.mix(B.pel, B.neck, .62)), sc = cam.scale(B.neck);
  const size = .2 * B.s * sc;
  if (size < 5) return;
  const a = cam.project(B.shL), b = cam.project(B.shR), [l, r] = a[0] < b[0] ? [a, b] : [b, a];
  const squash = clamp(Math.abs(v3.dot(B.right, cam.right)) * 1.2, .35, 1);
  g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(r[1] - l[1], r[0] - l[0])); g.scale(squash, 1);
  g.fillStyle = col(kit.number); g.globalAlpha *= clamp((away - .35) * 3);
  g.font = `800 ${size}px 'Saira Condensed', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(p.no), 0, 0);
  g.restore();
}

/** Four floodlight shadows and a contact shadow under a player (or the ball). */
export function shadow(g, cam, x, z, h = 1.8, r = .32, a = 1) {
  for (const L of LIGHTS) {
    const dx = x - L[0], dz = z - L[2], dist = Math.hypot(dx, dz) || 1, len = h * dist / (L[1] - h);
    const ux = dx / dist, uz = dz / dist, px = -uz, pz = ux;
    const q = [[x + px * r, 0, z + pz * r], [x + ux * len + px * r * .6, 0, z + uz * len + pz * r * .6], [x + ux * len - px * r * .6, 0, z + uz * len - pz * r * .6], [x - px * r, 0, z - pz * r]].map(cam.project);
    g.fillStyle = `rgba(4,18,6,${.13 * a})`;
    g.beginPath(); q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.fill();
  }
  const c = cam.project([x, 0, z]), e = cam.project([x + r * 1.2, 0, z]), f = cam.project([x, 0, z + r * 1.2]);
  const rx = Math.max(1, Math.hypot(e[0] - c[0], e[1] - c[1])), ry = Math.max(.6, Math.hypot(f[0] - c[0], f[1] - c[1]));
  g.fillStyle = `rgba(4,16,6,${.32 * a})`; g.beginPath(); g.ellipse(c[0], c[1], Math.max(rx, ry), Math.min(rx, ry), 0, 0, Math.PI * 2); g.fill();
}

/** The ball and its shadow. */
export function drawBall(g, cam, b, t, o = {}) {
  const c = cam.project(b), r = Math.max(1.4, .11 * cam.scale(b));
  const s = cam.project([b[0], 0, b[2]]);
  g.fillStyle = `rgba(4,16,6,${.45 / (1 + b[1] * .8)})`; g.beginPath(); g.ellipse(s[0], s[1], r * 1.1, r * .55, 0, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(c[0] - r * .35, c[1] - r * .4, r * .1, c[0], c[1], r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, o.mono ? '#9aa0a6' : '#b9c2c8');
  g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], r, 0, Math.PI * 2); g.fill();
  if (r > 3) {
    g.fillStyle = 'rgba(30,36,44,.6)';
    for (let k = 0; k < 3; k++) { const a = t * 9 + k * 2.1; g.beginPath(); g.arc(c[0] + Math.cos(a) * r * .5, c[1] + Math.sin(a * .7) * r * .45, r * .22, 0, Math.PI * 2); g.fill(); }
  }
}

/** The goals as depth-sorted pieces: posts, bar, the net's panels. */
function goalPieces(side) {
  const x = side * PITCH.hx, back = side * (PITCH.hx + 2), G = PITCH.goal, H = PITCH.bar;
  return [
    { kind: 'net', pts: [[x, H, -G], [back, H * .82, -G], [back, 0, -G], [x, 0, -G]] },
    { kind: 'net', pts: [[x, H, G], [back, H * .82, G], [back, 0, G], [x, 0, G]] },
    { kind: 'net', pts: [[back, H * .82, -G], [back, H * .82, G], [back, 0, G], [back, 0, -G]] },
    { kind: 'net', pts: [[x, H, -G], [x, H, G], [back, H * .82, G], [back, H * .82, -G]] },
    { kind: 'post', a: [x, 0, -G], b: [x, H, -G] },
    { kind: 'post', a: [x, 0, G], b: [x, H, G] },
    ...[0, 1, 2, 3].map(k => ({ kind: 'post', a: [x, H, -G + 2 * G * k / 4], b: [x, H, -G + 2 * G * (k + 1) / 4] })),
  ];
}

function drawGoalPiece(g, cam, q, mono) {
  if (q.kind === 'post') {
    const a = cam.project(q.a), b = cam.project(q.b), w = Math.max(1.2, .12 * cam.scale(q.a));
    g.lineCap = 'round'; g.strokeStyle = 'rgba(10,14,12,.5)'; g.lineWidth = w + 1.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.strokeStyle = '#f4f6f4'; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    return;
  }
  // a net panel: a grid of thin lines every 0.3 m
  const [p0, p1, p2, p3] = q.pts, n = 12;
  g.strokeStyle = 'rgba(235,240,236,.28)'; g.lineWidth = .8;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = cam.project(v3.mix(p0, p1, u)), b = cam.project(v3.mix(p3, p2, u));
    g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    const c = cam.project(v3.mix(p0, p3, u)), d = cam.project(v3.mix(p1, p2, u));
    g.moveTo(c[0], c[1]); g.lineTo(d[0], d[1]);
  }
  g.stroke();
}

/**
 * Everything that stands on the pitch, through camera `cam`: shadows first, then players, ball
 * and goal pieces from far to near. o: {skip: Set of ids, only: Set of ids, mono, noBall}.
 */
export function drawPitchLife(g, cam, S, o = {}) {
  const ps = S.players.filter(p => (!o.skip || !o.skip.has(p.id)) && (!o.only || o.only.has(p.id)));
  g.save();
  const [rx, ry, rw, rh] = cam.rect;
  g.beginPath(); g.rect(rx, ry, rw, rh); g.clip();
  for (const p of ps) shadow(g, cam, p.x, p.z, p.look.height);
  const items = ps.map(p => ({ d: cam.depth([p.x, .9, p.z]), draw: () => drawPlayer(g, cam, p, o) }));
  if (!o.noBall && !o.only) items.push({ d: cam.depth(S.ball) - .3, draw: () => drawBall(g, cam, S.ball, S.t, o) });
  if (!o.only) for (const side of [-1, 1]) for (const q of goalPieces(side)) {
    const c = q.pts ? v3.mul(q.pts.reduce((a, b) => v3.add(a, b), [0, 0, 0]), 1 / q.pts.length) : v3.mix(q.a, q.b, .5);
    items.push({ d: cam.depth(c), draw: () => drawGoalPiece(g, cam, q, o.mono) });
  }
  items.sort((a, b) => b.d - a.d).forEach(i => i.draw());
  g.restore();
}
