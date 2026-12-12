/**
 * pictogram signs: the preset's own pictogram set, drawn on Canvas 2D from one construction.
 *
 * Every sign stands in a box 24 units high, x from -12 to 12, with its ground line at y = 0 (a few
 * vehicles run wider). It is built from discs, rings, round-capped lines, rounded boxes and rounded
 * polygons in one colour. A part is cut free of what it lies on by a knockout gap of one unit, the
 * stencil cut that makes the set one family; windows, doors, hubs and letters are holes. The gap
 * and the holes are erased to the layer below (draw signs on their own canvas above the ground),
 * or painted in `cut` when the sign lies on a plate on the same canvas.
 *
 * Signs that move take the clip time `t` and the beat `beat` (seconds) and move with the beat:
 * a walker puts a foot down on every beat, a cyclist pushes a pedal on every beat, a clock's hand
 * jumps on the beat, the sun's rays turn a notch, rain falls one drop length per beat.
 *
 *   draw(ctx, 'bus', x, y, size, { color, t, beat })   // x, y: ground centre in px; size: box height
 *
 * Names are English with German aliases (see ALIAS); `has(name)` says whether one exists.
 */

const TAU = Math.PI * 2;
/** The knockout gap in sign units (a 24th of the sign's height). */
export const GAP = 1;

// ---------------------------------------------------------------- shapes

const disc = (x, y, r) => ({ k: 0, x, y, r });
const ring = (x, y, r, w, a0 = 0, a1 = TAU) => ({ k: 1, x, y, r, w, a0, a1 });
const line = (w, ...p) => ({ k: 2, w, p });
const box = (x, y, w, h, r = 0) => ({ k: 3, x, y, w, h, r });
const poly = (r, ...p) => ({ k: 4, r, p });
const pie = (x, y, r, a0, a1) => ({ k: 5, x, y, r, a0, a1 });
/** A stroked open path traced by fn(ctx). */
const stroke = (w, fn) => ({ k: 6, w, fn });
/** A filled closed path traced by fn(ctx). */
const shape = fn => ({ k: 7, fn });

function roundPoly(ctx, p, r) {
  const n = p.length / 2;
  if (!r) {
    ctx.moveTo(p[0], p[1]);
    for (let i = 1; i < n; i++) ctx.lineTo(p[2 * i], p[2 * i + 1]);
    ctx.closePath();
    return;
  }
  ctx.moveTo((p[0] + p[2 * n - 2]) / 2, (p[1] + p[2 * n - 1]) / 2);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    ctx.arcTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2, r);
  }
  ctx.closePath();
}

function trace(ctx, s, g) {
  ctx.beginPath();
  switch (s.k) {
    case 0: ctx.arc(s.x, s.y, s.r + g, 0, TAU); ctx.fill(); break;
    case 1: ctx.lineWidth = s.w + 2 * g; ctx.arc(s.x, s.y, s.r, s.a0, s.a1); ctx.stroke(); break;
    case 2:
      ctx.lineWidth = s.w + 2 * g; ctx.moveTo(s.p[0], s.p[1]);
      for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i], s.p[i + 1]);
      ctx.stroke(); break;
    case 3: {
      const r = Array.isArray(s.r) ? s.r.map(v => v + g) : s.r + g;
      ctx.roundRect(s.x - g, s.y - g, s.w + 2 * g, s.h + 2 * g, r); ctx.fill(); break;
    }
    case 4: roundPoly(ctx, s.p, s.r); ctx.fill(); if (g) { ctx.lineWidth = 2 * g; ctx.stroke(); } break;
    case 5:
      ctx.moveTo(s.x, s.y); ctx.arc(s.x, s.y, s.r, s.a0, s.a1); ctx.closePath(); ctx.fill();
      if (g) { ctx.lineWidth = 2 * g; ctx.stroke(); } break;
    case 6: ctx.lineWidth = s.w + 2 * g; s.fn(ctx); ctx.stroke(); break;
    case 7: s.fn(ctx); ctx.fill(); if (g) { ctx.lineWidth = 2 * g; ctx.stroke(); } break;
  }
}

/** The pen a sign draws with: parts in a colour, cut free by the gap, and holes. */
class Pen {
  constructor(ctx, o) {
    this.ctx = ctx; this.cut = o.cut || null;
    this.c = o.color || '#fff'; this.tone = o.tone || this.c; this.accent = o.accent || this.c;
  }
  clear(shapes, g) {
    const ctx = this.ctx;
    if (this.cut) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ctx.strokeStyle = this.cut; }
    else { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = ctx.strokeStyle = '#000'; }
    for (const s of shapes) trace(ctx, s, g);
    ctx.globalCompositeOperation = 'source-over';
  }
  /** One part: the shapes are a union in one colour, cut free of what lies under them. */
  part(color, ...shapes) {
    this.clear(shapes, GAP);
    const ctx = this.ctx;
    ctx.fillStyle = ctx.strokeStyle = color;
    for (const s of shapes) trace(ctx, s, 0);
  }
  /** Shapes in a colour without a gap (joined to what they touch). */
  join(color, ...shapes) {
    const ctx = this.ctx;
    ctx.fillStyle = ctx.strokeStyle = color;
    for (const s of shapes) trace(ctx, s, 0);
  }
  /** Holes: windows, doors, hubs, letters. */
  hole(...shapes) { this.clear(shapes, 0); }
}

// ---------------------------------------------------------------- motion helpers

const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const fract = x => x - Math.floor(x);
/** Beats since 0, held between beats: each beat the value moves on by 1 in the first `move` of it. */
const stepped = (t, b, move = .3) => { const u = t / b, i = Math.floor(u); return i + sm((u - i) / move); };

/** Two-bone limb from (x, y): angles from straight down, positive = forward (+x). */
function limb(x, y, a1, l1, a2, l2) {
  const x1 = x + Math.sin(a1) * l1, y1 = y + Math.cos(a1) * l1;
  return [x, y, x1, y1, x1 + Math.sin(a2) * l2, y1 + Math.cos(a2) * l2];
}
/** Knee (or elbow) between a hip and a foot, bending forward. */
function ik(hx, hy, fx, fy, l1, l2, dir = 1) {
  const dx = fx - hx, dy = fy - hy, d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-3);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx) - dir * a;
  return [hx + Math.cos(base) * l1, hy + Math.sin(base) * l1];
}

// ---------------------------------------------------------------- people

const HEAD = 2.7, LEG = 2.6, ARM = 2.2;

/** A standing figure seen from the front; `arm`: 'up' raises the right arm (a wave or a vote). */
function front(d, o = {}) {
  const c = d.c;
  d.part(c, disc(0, -21.3, HEAD));
  if (o.skirt) d.part(c, poly(1.2, -3.3, -16.0, 3.3, -16.0, 4.9, -8.0, -4.9, -8.0), box(-3.4, -17.6, 6.8, 4.0, [3.0, 3.0, 0, 0]));
  else d.part(c, box(-3.4, -17.6, 6.8, 7.0, [3.0, 3.0, 1.0, 1.0]));
  const top = o.skirt ? -5.7 : -8.25;
  d.part(c, line(LEG, -1.8, top, -1.95, -1.3), line(LEG, 1.8, top, 1.95, -1.3));
  if (o.bare) return;
  d.part(c, line(ARM, -5.0, -15.6, -6.0, -10.0));
  if (o.arm === 'up') d.part(c, line(ARM, 5.0, -16.2, 7.2, -21.8));
  else if (o.cane) d.part(c, line(ARM, 5.0, -15.6, 6.8, -11.4), line(1.5, 6.6, -10.8, 8.4, -10.8, 8.4, -.75));
  else d.part(c, line(ARM, 5.0, -15.6, 6.0, -10.0));
  if (o.helmet) d.part(c, pie(0, -22.1, 3.1, Math.PI, TAU), line(1.1, -4.3, -22.1, 4.3, -22.1));
}

function child(d) {
  const c = d.c;
  d.part(c, disc(0, -13.7, 2.4));
  d.part(c, box(-2.6, -10.3, 5.2, 4.7, [2.4, 2.4, .7, .7]));
  d.part(c, line(2.2, -1.45, -3.55, -1.55, -1.1), line(2.2, 1.45, -3.55, 1.55, -1.1));
  d.part(c, line(1.9, -3.9, -8.9, -4.6, -5.6), line(1.9, 3.9, -8.9, 4.6, -5.6));
}

/**
 * A figure in profile, facing +x. `pose`: walk (default), run, stand; `phase` 0..1 is one stride
 * of two steps. Far limbs are drawn first in the tone, near ones over the body.
 */
function profile(d, phase, pose = 'walk', carry = null, step = 8.6) {
  const run = pose === 'run', still = pose === 'stand';
  // Keep the planted ankle moving backwards at street speed. Transfer weight
  // to the other foot on each beat, lift through the swing and solve the knee.
  const lean = run ? .24 : .03, T = 5.1, S = 5.1;
  const stride = still ? 0 : run ? 10.4 : Math.min(10, Math.abs(step));
  const contact = Math.sqrt((T + S) ** 2 - (stride / 2) ** 2);
  const rise = (T + S - contact) * Math.sin(TAU * (phase - .25)) ** 2;
  const hx = 0, hy = -contact - LEG / 2 - rise * (run ? .48 : .74);
  const sx = hx + Math.sin(lean) * 6.6, sy = hy - Math.cos(lean) * 6.6;
  const leg = ph => {
    const u = fract(ph - .25) * 2, swing = Math.max(0, u - 1);
    const fx = stride * (u <= 1 ? .5 - u : sm(swing) - .5);
    const fy = -LEG / 2 - (still ? 0 : run ? 4.6 : 1.3) * Math.sin(Math.PI * swing) ** 2;
    const knee = ik(hx, hy, fx, fy, T, S);
    return line(LEG, hx, hy, ...knee, fx, fy);
  };
  const arm = ph => { const v = (still ? 0 : run ? -.85 : -.5) * Math.sin(TAU * ph); return [v, v + (run ? 1.6 : .35)]; };
  const [na1, na2] = arm(phase), [fa1, fa2] = arm(phase + .5);
  // the legs are cut free of each other; the body and both arms are one silhouette over them; the head is cut free
  const tone = d.tone;
  d.part(tone, leg(phase + .5));
  d.part(d.c, leg(phase));
  d.join(tone, line(ARM, ...limb(sx, sy + .8, fa1, 4.0, fa2, 3.7)));
  d.join(d.c, line(5.2, hx, hy - .6, sx, sy + .9));
  let hand = null;
  if (carry === 'bag') {
    const p = limb(sx, sy + .8, 0, 4.0, 0, 3.6);
    d.join(d.c, line(ARM, ...p));
    hand = p;
  } else d.join(d.c, line(ARM, ...limb(sx, sy + .8, na1, 4.0, na2, 3.7)));
  d.part(d.c, disc(sx + .9 + Math.sin(lean) * 2, sy - 4.05, HEAD));
  if (hand) d.part(d.c, box(hand[4] - 2.6, hand[5] + .4, 5.2, 4.6, .8), ring(hand[4], hand[5] + .6, 1.4, .9, Math.PI, TAU));
}

/** A figure on a chair in profile, facing +x. */
function seated(d) {
  const c = d.c;
  d.part(c, line(1.6, -7.4, -18.0, -6.4, -9.0, 2.8, -9.0), line(1.6, -5.6, -9.0, -6.0, -.8), line(1.6, 2.0, -9.0, 2.4, -.8));
  d.part(c, line(5.0, -3.6, -11.6, -3.2, -16.0));
  d.part(c, disc(-2.4, -20.8, HEAD));
  d.part(c, line(LEG, -3.4, -11.4, 3.6, -11.4, 4.2, -1.35));
  d.part(c, line(ARM, -3.0, -15.6, -.8, -12.4, 2.6, -12.6));
}

// ---------------------------------------------------------------- vehicles

function wheels(d, xs, y, r) {
  for (const x of xs) d.part(d.c, disc(x, y, r));
  d.hole(...xs.map(x => disc(x, y, r * .32)));
}

// Cut the window first, then print the passengers into the aperture.
// At sign sizes the opening remains a simple knockout.
function passengers(d, o, bays, x, y) {
  if (o.simple) return;
  for (let i=0;i<bays;i++) {
    if (i%3===1) continue;
    const px=x+i*5.4;
    d.join(d.c,disc(px,y-2.27,.91),box(px-1.37,y-1.45,2.74,1.6,[1,1,0,0]));
  }
}

function bus(d, o) {
  const bays = Math.max(1, Math.round(o.bays ?? 3)), w = 7 + bays * 5.4 + 4.6, x0 = -w / 2;
  d.part(d.c, box(x0, -18.6, w, 15.0, [2.0, 4.6, 1.4, 1.4]));
  const win = [];
  for (let i = 0; i < bays; i++) win.push(box(x0 + 2.0 + i * 5.4, -16.2, 4.4, 4.8, .8));
  win.push(box(x0 + 2.0 + bays * 5.4, -16.2, 3.0, 9.6, .8));               // door
  win.push(box(x0 + w - 4.0, -16.2, 2.6, 6.6, [.8, 2.4, .8, .8]));           // windscreen
  d.hole(...win, line(.9, x0 + 2.0, -8.6, x0 + 2.0 + bays * 5.4 - 1.0, -8.6));
  passengers(d,o,bays,x0+4.2,-11.4);
  wheels(d, [x0 + 5.2, x0 + w - 6.6], -3.1, 3.1);
}

function tram(d, o) {
  const bays = Math.max(1, Math.round(o.bays ?? 3)), w = 4 + bays * 5.4 + 3.4, x0 = -w / 2;
  d.part(d.c, line(1.1, -3.0, -17.6, 0, -21.0, 3.0, -17.6), line(1.4, -3.4, -21.6, 3.4, -21.6));
  d.part(d.c, box(x0, -17.6, w, 13.6, [3.8, 3.8, 1.2, 1.2]));
  const win = [];
  for (let i = 0; i < bays; i++) win.push(box(x0 + 2.4 + i * 5.4, -15.2, 4.4, 5.0, .8));
  d.hole(...win, box(x0 + w - 2.6, -15.2, 1.4, 5.0, [.6, 1.6, .6, .6]), box(x0 + .6, -15.2, 1.2, 5.0, [1.6, .6, .6, .6]));
  passengers(d,o,bays,x0+4.6,-10.2);
  for (const x of [x0 + 3.4, x0 + 6.6, x0 + w - 6.6, x0 + w - 3.4]) d.part(d.c, disc(x, -1.7, 1.7));
}

function train(d) {
  d.part(d.c, box(-11.8, -17.4, 23.4, 13.6, [2.0, 9.0, 1.4, 1.4]));
  d.hole(box(-10.0, -15.0, 4.6, 4.6, .8), box(-4.4, -15.0, 4.6, 4.6, .8), box(1.2, -15.0, 4.6, 4.6, .8),
    poly(.8, 6.8, -15.0, 8.4, -15.0, 10.9, -10.4, 6.8, -10.4), line(.9, -10.0, -7.6, 10.6, -7.6));
  for (const x of [-8.6, -5.4, 5.0, 8.2]) d.part(d.c, disc(x, -1.7, 1.7));
}

function trainFront(d) {
  d.part(d.c, line(2.0, -4.4, -2.6, -7.6, 0), line(2.0, 4.4, -2.6, 7.6, 0));
  d.part(d.c, box(-8.0, -23.2, 16.0, 19.8, [5.6, 5.6, 2.2, 2.2]));
  d.hole(box(-6.0, -20.6, 12.0, 7.0, [3.4, 3.4, .8, .8]), disc(-4.2, -8.4, 1.5), disc(4.2, -8.4, 1.5),
    line(1.0, -2.2, -8.4, 2.2, -8.4));
}

function car(d) {
  d.part(d.c, box(-11.4, -9.8, 22.8, 6.4, [2.4, 3.4, 1.4, 1.4]),
    poly(1.6, -7.4, -9.2, -4.8, -15.6, 3.4, -15.6, 7.8, -9.2));
  d.hole(poly(.6, -5.6, -10.6, -3.9, -14.2, -.5, -14.2, -.5, -10.6), poly(.6, .7, -10.6, .7, -14.2, 2.8, -14.2, 5.6, -10.6));
  wheels(d, [-6.4, 6.4], -2.9, 2.9);
}

function truck(d) {
  d.part(d.c, box(-11.8, -19.4, 15.4, 15.6, 1.2));
  d.part(d.c, box(4.6, -15.4, 7.2, 11.6, [1.4, 3.6, 1.4, 1.4]));
  d.hole(box(6.4, -13.4, 3.6, 4.4, [.6, 2.4, .6, .6]));
  wheels(d, [-8.0, -2.6, 7.6], -2.9, 2.8);
}

function bike(d, o = {}, rider = false) {
  const t = o.t || 0, b = o.beat || .5, r = 4.7, wy = -(r + .85), bb = [-.4, wy];
  d.part(d.c, ring(-6.7, wy, r, 1.7), ring(6.7, wy, r, 1.7));
  d.join(d.c, disc(-6.7, wy, 1.1), disc(6.7, wy, 1.1));
  const sc = [-2.9, -12.4], hd = [4.6, -12.6];
  d.part(d.c, line(1.6, -6.7, wy, ...bb, ...sc, -6.7, wy), line(1.6, ...sc, ...hd, ...bb), line(1.6, ...hd, 6.7, wy),
    line(1.6, ...hd, 3.9, -14.9, 6.0, -15.2), line(1.6, ...sc, -3.2, -13.8), line(1.9, -4.8, -14.1, -1.4, -14.1));
  if (!rider) return;
  // one turn of the crank every two beats: a push on every beat
  const a = TAU * (t / b) / 2, cr = 2.5;
  const pedal = k => [bb[0] + Math.cos(a + k * Math.PI) * cr, bb[1] + Math.sin(a + k * Math.PI) * cr];
  const hip = [-2.9, -15.6], sh = [1.4, -20.6];
  const legTo = (p, col) => { const kn = ik(hip[0], hip[1], p[0], p[1], 5.6, 5.4, -1); d.part(col, line(LEG, ...hip, ...kn, ...p)); };
  legTo(pedal(1), d.tone);
  d.join(d.c, line(5.0, hip[0] + .3, hip[1] - .3, ...sh), line(ARM, sh[0] + .2, sh[1] + .6, 3.0, -17.2, 4.4, -15.4));
  d.part(d.c, disc(sh[0] + 2.1, sh[1] - 3.6, HEAD));
  legTo(pedal(0), d.c);
}

function wheelchair(d) {
  const c = d.c;
  d.part(c, disc(6.6, -1.4, 1.4));
  d.part(c, line(1.5, 6.6, -1.4, 5.4, -6.2, -1.0, -6.2));
  d.part(c, ring(-1.4, -6.3, 5.4, 1.8));
  d.join(c, disc(-1.4, -6.3, 1.0));
  d.part(c, line(1.6, -5.6, -18.6, -5.0, -11.0, 2.6, -11.0));
  d.part(c, line(5.0, -2.2, -12.8, -2.8, -17.6));
  d.part(c, disc(-2.2, -22.3, HEAD));
  d.part(c, line(LEG, -1.4, -12.0, 4.4, -12.0, 5.4, -6.4));
  d.part(c, line(ARM, -2.6, -17.2, -.6, -13.0, 2.4, -12.8));
}

function pram(d) {
  const c = d.c;
  d.part(c, line(1.6, -6.0, -7.6, -8.8, -17.0, -11.0, -17.0));
  d.part(c, pie(1.0, -9.6, 7.8, 0, Math.PI), box(-6.8, -9.8, 15.6, 1.6, .4));
  d.part(c, pie(3.4, -10.6, 5.6, Math.PI, Math.PI * 1.5 + .2));
  d.part(c, line(1.4, -3.0, -3.2, -3.4, -1.9), line(1.4, 5.0, -3.2, 5.4, -1.9));
  wheels(d, [-4.0, 6.0], -2.0, 2.0);
}

function ship(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5;
  d.part(d.c, box(1.4, -21.2, 3.0, 4.6, [.8, .8, 0, 0]));
  d.part(d.c, box(-6.0, -16.4, 11.8, 4.8, [1.2, 2.6, 0, 0]));
  d.hole(box(-4.4, -15.0, 2.2, 2.0, .5), box(-1.2, -15.0, 2.2, 2.0, .5), box(2.0, -15.0, 2.2, 2.0, .5));
  d.part(d.c, poly(1.0, -11.8, -11.2, 11.8, -11.2, 8.4, -4.4, -9.6, -4.4));
  waves(d, -1.6, 1, t, b, 1.5, 11);
}

function plane(d) {
  d.part(d.c, poly(.8, -11.6, -11.2, -1.6, -15.6, -1.6, -10.6, -11.6, -8.6), poly(.8, 11.6, -11.2, 1.6, -15.6, 1.6, -10.6, 11.6, -8.6));
  d.part(d.c, poly(.6, -5.4, -1.6, -1.2, -5.4, 1.2, -5.4, 5.4, -1.6, 5.4, -.4, -5.4, -.4));
  d.part(d.c, line(3.4, 0, -22.0, 0, -2.6));
}

// ---------------------------------------------------------------- buildings and places

function house(d) {
  d.part(d.c, line(2.2, 5.4, -15.2, 5.4, -19.4));
  d.part(d.c, box(-8.4, -12.4, 16.8, 12.4, [0, 0, .6, .6]));
  d.part(d.c, poly(1.0, -11.0, -12.2, 0, -21.6, 11.0, -12.2));
  d.hole(box(-1.8, -6.4, 3.6, 6.4, [1.8, 1.8, 0, 0]), box(-6.4, -10.2, 3.2, 3.2, .5), box(3.2, -10.2, 3.2, 3.2, .5));
}

function flats(d) {
  d.part(d.c, box(-7.8, -23.4, 15.6, 23.4, [1.0, 1.0, .6, .6]));
  const h = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) h.push(box(-5.6 + c * 4.0, -21.0 + r * 3.8, 3.2, 2.4, .4));
  d.hole(...h.slice(0, 13), box(-1.8, -3.4, 3.6, 3.4, [.6, .6, 0, 0]));
}

function tower(d) {
  d.part(d.c, box(-4.6, -24.0, 9.2, 24.0, [1.8, 1.8, .4, .4]));
  const h = [];
  for (let r = 0; r < 6; r++) h.push(line(.9, -2.6, -20.6 + r * 3.4, 2.6, -20.6 + r * 3.4));
  d.hole(...h);
  d.part(d.c, box(-10.6, -12.0, 4.8, 12.0, [.8, .8, .4, .4]), box(5.8, -15.4, 4.8, 15.4, [.8, .8, .4, .4]));
}

function school(d) {
  d.part(d.c, line(1.0, 0, -18.4, 0, -23.6), poly(.4, 0, -23.6, 4.6, -22.4, 0, -21.2));
  d.part(d.c, box(-11.2, -12.0, 22.4, 12.0, [0, 0, .6, .6]), poly(.8, -6.0, -11.6, 0, -18.0, 6.0, -11.6));
  d.hole(ring(0, -12.6, 2.0, 1.0), box(-2.4, -5.6, 4.8, 5.6, [2.4, 2.4, 0, 0]),
    box(-9.4, -10.0, 2.6, 3.0, .4), box(-5.6, -10.0, 2.6, 3.0, .4), box(3.0, -10.0, 2.6, 3.0, .4), box(6.8, -10.0, 2.6, 3.0, .4),
    box(-9.4, -5.6, 2.6, 3.0, .4), box(-5.6, -5.6, 2.6, 3.0, .4), box(3.0, -5.6, 2.6, 3.0, .4), box(6.8, -5.6, 2.6, 3.0, .4));
}

function hospital(d) {
  d.part(d.c, box(-10.6, -19.6, 21.2, 19.6, [1.2, 1.2, .6, .6]));
  d.hole(box(-5.0, -16.8, 10.0, 10.0, 1.4));
  d.part(d.c, line(2.2, -2.4, -14.4, -2.4, -9.2), line(2.2, 2.4, -14.4, 2.4, -9.2), line(2.0, -2.4, -11.8, 2.4, -11.8));
  d.hole(box(-8.8, -16.8, 2.4, 2.6, .4), box(6.4, -16.8, 2.4, 2.6, .4), box(-8.8, -12.0, 2.4, 2.6, .4), box(6.4, -12.0, 2.4, 2.6, .4),
    box(-2.6, -4.0, 5.2, 4.0, [.6, .6, 0, 0]));
}

function townhall(d) {
  d.part(d.c, poly(.8, -11.4, -16.0, 0, -22.4, 11.4, -16.0));
  d.part(d.c, box(-10.6, -15.4, 21.2, 2.2, .4));
  d.part(d.c, line(2.0, -7.6, -11.6, -7.6, -4.6), line(2.0, -2.6, -11.6, -2.6, -4.6), line(2.0, 2.6, -11.6, 2.6, -4.6), line(2.0, 7.6, -11.6, 7.6, -4.6));
  d.part(d.c, box(-11.6, -2.6, 23.2, 2.6, .4));
  d.hole(disc(0, -18.2, 1.5));
}

function library(d) {
  d.part(d.c, box(-10.0, -15.2, 4.4, 15.2, .8));
  d.part(d.c, box(-4.4, -19.0, 4.0, 19.0, .8));
  d.part(d.c, poly(.8, 1.0, -.9, 6.6, -17.6, 10.6, -16.4, 5.2, .3));
  d.hole(line(.9, -8.6, -12.4, -7.0, -12.4), line(.9, -3.2, -16.0, -1.6, -16.0));
}

function factory(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5;
  for (let i = 0; i < 3; i++) {
    const u = fract(t / (b * 2) + i / 3);
    d.part(d.tone, disc(6.6 + u * 4.0, -18.2 - u * 4.6, 1.0 + u * 1.5));
  }
  d.part(d.c, box(4.8, -17.0, 3.8, 17.0, [.6, .6, 0, 0]));
  d.part(d.c, poly(.6, -11.6, 0, -11.6, -10.4, -6.4, -14.2, -6.4, -10.4, -1.2, -14.2, -1.2, -10.4, 3.6, -14.2, 3.6, 0));
  d.hole(box(-9.6, -7.6, 3.0, 3.0, .4), box(-4.4, -7.6, 3.0, 3.0, .4), box(-2.0, -3.6, 3.6, 3.6, [.4, .4, 0, 0]));
}

function shop(d) {
  d.part(d.c, box(-10.4, -12.8, 20.8, 12.8, [0, 0, .6, .6]));
  d.hole(box(-8.4, -9.4, 9.8, 6.8, .6), box(3.4, -9.4, 4.8, 9.4, [.6, .6, 0, 0]));
  d.part(d.c, box(-11.6, -19.4, 23.2, 3.6, [1.0, 1.0, 0, 0]), ...[0, 1, 2, 3].map(i => pie(-8.7 + i * 5.8, -15.8, 2.9, 0, Math.PI)));
}

function stop(d) {
  d.part(d.c, line(1.7, 0, -14.0, 0, -.85));
  d.part(d.c, box(-2.6, -12.4, 5.2, 5.4, .6));
  d.part(d.c, disc(0, -19.0, 5.0));
  d.hole(line(1.5, -1.9, -21.4, -1.9, -16.6), line(1.5, 1.9, -21.4, 1.9, -16.6), line(1.3, -1.9, -19.0, 1.9, -19.0));
  d.hole(line(.8, -1.4, -10.8, 1.4, -10.8), line(.8, -1.4, -8.6, 1.4, -8.6));
}

function bench(d) {
  d.part(d.c, line(2.0, -10.2, -12.6, 10.2, -12.6));
  d.part(d.c, line(2.2, -10.6, -7.4, 10.6, -7.4));
  d.part(d.c, line(1.8, -8.2, -6.0, -8.8, -.9), line(1.8, 8.2, -6.0, 8.8, -.9));
}

function lamp(d) {
  d.part(d.c, line(1.7, -3.0, -.85, -3.0, -19.2, -2.0, -21.4, 0, -21.8, 3.0, -21.8));
  d.part(d.accent, pie(3.0, -18.6, 3.4, Math.PI, TAU));
}

// ---------------------------------------------------------------- nature and weather

function cloudShapes(x, y0, s) {
  return [disc(x - 5.2 * s, y0 - 3.6 * s, 3.6 * s), disc(x - .4 * s, y0 - 6.4 * s, 5.4 * s), disc(x + 5.4 * s, y0 - 4.2 * s, 4.2 * s),
    box(x - 8.8 * s, y0 - 4.4 * s, 18.4 * s, 4.4 * s, [0, 0, 2.2 * s, 2.2 * s])];
}

function sun(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5, a0 = stepped(t, b * 2) * TAU / 16, y = -12;
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = a0 + i * TAU / 8;
    rays.push(line(2.0, Math.cos(a) * 7.6, y + Math.sin(a) * 7.6, Math.cos(a) * 10.4, y + Math.sin(a) * 10.4));
  }
  d.part(d.accent, ...rays);
  d.part(d.accent, disc(0, y, 5.2));
}

function cloud(d) { d.part(d.c, ...cloudShapes(0, -6.0, 1.15)); }

function rain(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5;
  for (let j = 0; j < 3; j++) {
    const u = fract(t / b + j * .37), x = -5.4 + j * 5.0 + (1 - u) * 1.2, y = -9.4 + u * 7.6;
    d.part(d.tone, line(1.7, x + .7, y - 1.6, x - .1, y + .9));
  }
  d.part(d.c, ...cloudShapes(.6, -11.8, 1.0));
}

function snow(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5;
  for (let j = 0; j < 5; j++) {
    const u = fract(t / (b * 2) + j * .41), x = -7.6 + j * 3.8 + Math.sin(TAU * (u + j * .3)) * .8, y = -9.6 + u * 8.6;
    d.part(d.tone, disc(x, y, 1.05));
  }
  d.part(d.c, ...cloudShapes(.6, -11.8, 1.0));
}

function storm(d) {
  d.part(d.accent, poly(.4, -1.0, -10.8, 3.6, -10.8, 1.0, -6.0, 4.4, -6.0, -2.8, .4, -.6, -4.4, -3.6, -4.4));
  d.part(d.c, ...cloudShapes(.4, -11.0, 1.0));
}

function wind(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5, k = Math.sin(TAU * t / (b * 4)) * .8;
  const curl = (y, x1, r) => stroke(2.0, ctx => { ctx.moveTo(-10.6, y); ctx.lineTo(x1, y); ctx.arc(x1, y - r, r, Math.PI / 2, -Math.PI * .9, true); });
  d.part(d.c, curl(-16.2, 4.0 + k, 2.6), curl(-11.0, 7.0 - k, 2.4), curl(-5.6, 2.0 + k * .6, 2.2));
}

function tree(d) {
  d.part(d.c, line(2.4, 0, -8.0, 0, -1.2));
  d.part(d.c, disc(-3.7, -12.6, 4.6), disc(3.7, -12.6, 4.6), disc(0, -17.2, 5.4), box(-3.7, -12.6, 7.4, 4.6, [0, 0, 2, 2]));
}

function fir(d) {
  d.part(d.c, line(2.2, 0, -5.2, 0, -1.1));
  d.part(d.c, poly(1.0, 0, -23.4, 6.6, -14.0, -6.6, -14.0), poly(1.0, 0, -18.4, 8.6, -6.6, -8.6, -6.6));
}

function waves(d, y, rows, t, b, w = 1.8, half = 10.4) {
  const ph = stepped(t, b, .45) * .5;
  const out = [];
  for (let r = 0; r < rows; r++) {
    const yy = y - r * 4.8;
    out.push(stroke(w, ctx => {
      const n = 48;
      for (let i = 0; i <= n; i++) {
        const x = -half + i / n * 2 * half, v = yy + Math.sin((x / 6.2 + ph + r * .5) * TAU) * 1.1;
        if (i) ctx.lineTo(x, v); else ctx.moveTo(x, v);
      }
    }));
  }
  d.part(d.c, ...out);
}

function water(d, o = {}) { waves(d, -4.4, 3, o.t || 0, o.beat || .5, 2.0); }

function drop(d) {
  d.part(d.c, shape(ctx => {
    ctx.moveTo(0, -21.6);
    ctx.bezierCurveTo(1.6, -17.2, 7.0, -12.6, 7.0, -8.0);
    ctx.arc(0, -8.0, 7.0, 0, Math.PI);
    ctx.bezierCurveTo(-7.0, -12.6, -1.6, -17.2, 0, -21.6);
  }));
  d.hole(ring(0, -8.0, 4.0, 1.4, Math.PI * .1, Math.PI * .55));
}

function leaf(d) {
  d.part(d.c, shape(ctx => {
    ctx.moveTo(-8.4, -2.0);
    ctx.bezierCurveTo(-9.4, -14.0, 0, -21.4, 9.6, -21.4);
    ctx.bezierCurveTo(9.6, -11.0, 3.0, -1.4, -8.4, -2.0);
  }));
  d.hole(line(1.1, -9.6, -.6, 4.8, -15.6));
}

function mountain(d) {
  d.part(d.c, poly(1.0, -11.8, 0, -3.0, -18.4, 2.6, -8.6, 6.0, -13.4, 11.8, 0));
  d.hole(poly(.6, -5.0, -14.2, -3.0, -18.4, -1.0, -14.2, -3.0, -12.8));
}

// ---------------------------------------------------------------- objects

function letter(d) {
  d.part(d.c, box(-10.0, -18.6, 20.0, 13.6, 1.2));
  d.hole(line(1.0, -9.2, -17.6, 0, -10.6, 9.2, -17.6), line(1.0, -9.2, -5.8, -3.2, -10.8), line(1.0, 9.2, -5.8, 3.2, -10.8));
}

function form(d) {
  d.part(d.c, poly(.8, -7.6, -22.6, 3.4, -22.6, 7.6, -18.4, 7.6, -1.0, -7.6, -1.0));
  d.hole(poly(.3, 2.2, -22.4, 2.2, -17.2, 7.4, -17.2));
  d.hole(line(1.3, -4.6, -17.2, -.6, -17.2), line(1.3, -4.6, -13.0, 4.6, -13.0), line(1.3, -4.6, -9.0, 4.6, -9.0), line(1.3, -4.6, -5.0, 1.6, -5.0));
}

function key(d) {
  d.part(d.c, ring(-5.8, -12.0, 3.6, 2.6));
  d.part(d.c, line(2.6, -1.0, -12.0, 9.6, -12.0), line(2.2, 6.4, -12.0, 6.4, -8.4), line(2.2, 9.6, -12.0, 9.6, -9.0));
}

function clock(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5, y = -12;
  // the minute hand jumps one minute on every beat; the hour hand creeps
  const m = stepped(t, b, .18) / 60 * TAU + (o.minutes ?? 10) / 60 * TAU, h = m / 12 + (o.hours ?? 10) / 12 * TAU;
  d.part(d.c, ring(0, y, 9.6, 2.2));
  d.part(d.c, ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return line(1.4, Math.sin(a) * 6.4, y - Math.cos(a) * 6.4, Math.sin(a) * 7.0, y - Math.cos(a) * 7.0); }));
  d.part(d.c, line(1.9, 0, y, Math.sin(h) * 4.4, y - Math.cos(h) * 4.4));
  d.part(d.c, line(1.5, 0, y, Math.sin(m) * 6.6, y - Math.cos(m) * 6.6));
  d.part(d.c, disc(0, y, 1.6));
}

function money(d) {
  d.part(d.c, box(-10.6, -6.4, 13.2, 3.0, 1.5), box(-10.0, -10.2, 13.2, 3.0, 1.5), box(-10.8, -14.0, 13.2, 3.0, 1.5));
  d.part(d.c, disc(5.2, -9.6, 6.6));
  d.hole(ring(5.2, -9.6, 4.4, 1.0), line(1.3, 5.2, -12.2, 5.2, -7.0));
}

function bag(d) {
  d.part(d.c, ring(0, -15.0, 3.6, 1.7, Math.PI, TAU));
  d.part(d.c, poly(1.0, -7.4, -15.0, 7.4, -15.0, 8.6, -1.0, -8.6, -1.0));
  d.hole(disc(-3.6, -12.4, .9), disc(3.6, -12.4, .9));
}

function suitcase(d) {
  d.part(d.c, line(1.7, -3.0, -17.2, -3.0, -19.4, 3.0, -19.4, 3.0, -17.2));
  d.part(d.c, box(-9.4, -16.4, 18.8, 13.8, 1.8));
  d.hole(line(1.0, -4.6, -14.6, -4.6, -4.4), line(1.0, 4.6, -14.6, 4.6, -4.4));
  d.part(d.c, disc(-6.4, -1.3, 1.3), disc(6.4, -1.3, 1.3));
}

function phone(d) {
  d.part(d.c, box(-5.6, -23.0, 11.2, 22.0, 2.4));
  d.hole(box(-4.0, -20.6, 8.0, 15.4, .6), disc(0, -3.0, 1.0));
}

function bin(d) {
  d.part(d.c, line(1.5, -2.4, -20.2, -2.4, -21.6, 2.4, -21.6, 2.4, -20.2));
  d.part(d.c, box(-7.6, -19.6, 15.2, 2.6, .8));
  d.part(d.c, poly(.8, -6.4, -16.0, 6.4, -16.0, 5.4, -1.0, -5.4, -1.0));
  d.hole(line(1.0, -2.6, -13.4, -2.2, -3.6), line(1.0, 2.6, -13.4, 2.2, -3.6));
}

function bulb(d) {
  d.part(d.c, box(-3.0, -7.2, 6.0, 4.2, .6), box(-2.0, -3.0, 4.0, 2.0, [0, 0, 1.0, 1.0]));
  d.part(d.accent, shape(ctx => {
    ctx.arc(0, -15.2, 6.6, Math.PI * .78, Math.PI * .22);
    ctx.lineTo(3.0, -8.2); ctx.lineTo(-3.0, -8.2); ctx.closePath();
  }));
  d.hole(line(1.0, -1.8, -12.0, 0, -14.4, 1.8, -12.0));
}

function plug(d) {
  d.part(d.c, line(2.0, 0, -6.0, 0, -1.0));
  d.part(d.c, box(-6.0, -15.0, 12.0, 8.6, [1.0, 1.0, 4.0, 4.0]));
  d.part(d.c, line(2.0, -3.0, -16.0, -3.0, -21.0), line(2.0, 3.0, -16.0, 3.0, -21.0));
}

function bolt(d) {
  d.part(d.accent, poly(.6, 1.6, -23.4, -6.0, -10.0, -.6, -10.0, -2.6, -.6, 6.0, -14.4, .6, -14.4));
}

function heart(d) {
  d.part(d.c, shape(ctx => {
    ctx.moveTo(0, -2.0);
    ctx.bezierCurveTo(-4.0, -6.0, -10.4, -10.0, -10.4, -15.0);
    ctx.arc(-5.4, -15.4, 5.0, Math.PI, 0);
    ctx.arc(5.4, -15.4, 5.0, Math.PI, 0);
    ctx.bezierCurveTo(10.4, -10.0, 4.0, -6.0, 0, -2.0);
  }));
}

function book(d) {
  d.part(d.c, poly(.6, -1.0, -3.0, -11.0, -5.4, -11.0, -19.0, -1.0, -16.6), poly(.6, 1.0, -3.0, 11.0, -5.4, 11.0, -19.0, 1.0, -16.6));
  d.hole(line(.9, -8.6, -14.6, -3.4, -13.4), line(.9, -8.6, -11.0, -3.4, -9.8), line(.9, 8.6, -14.6, 3.4, -13.4), line(.9, 8.6, -11.0, 3.4, -9.8));
}

function cup(d, o = {}) {
  const t = o.t || 0, b = o.beat || .5;
  for (let i = 0; i < 2; i++) {
    const u = fract(t / (b * 2) + i * .5), x = -2.4 + i * 4.6, y = -15.6 - u * 4.0;
    d.part(d.tone, line(1.4, x + Math.sin(u * TAU) * .8, y, x - Math.sin(u * TAU) * .8, y - 2.4));
  }
  d.part(d.c, ring(7.2, -8.8, 2.6, 1.8, -Math.PI / 2, Math.PI / 2));
  d.part(d.c, box(-7.6, -13.2, 14.4, 12.2, [.6, .6, 4.4, 4.4]));
}

function bed(d) {
  d.part(d.c, line(2.0, -10.8, -14.4, -10.8, -.9), line(2.0, 10.8, -8.6, 10.8, -.9));
  d.part(d.c, box(-10.0, -6.8, 20.8, 3.6, .6));
  d.part(d.c, disc(-6.2, -10.0, 2.4));
  d.part(d.c, box(-2.8, -11.4, 12.6, 4.0, [2.0, 1.0, .4, .4]));
}

function pin(d) {
  d.part(d.c, shape(ctx => {
    ctx.moveTo(0, -.8);
    ctx.bezierCurveTo(-2.8, -6.0, -8.0, -10.0, -8.0, -15.4);
    ctx.arc(0, -15.4, 8.0, Math.PI, 0);
    ctx.bezierCurveTo(8.0, -10.0, 2.8, -6.0, 0, -.8);
  }));
  d.hole(disc(0, -15.4, 3.2));
}

function ticket(d) {
  d.part(d.c, box(-11.0, -16.8, 22.0, 11.6, 1.0));
  d.hole(disc(-11.0, -11.0, 2.0), disc(11.0, -11.0, 2.0), ...[0, 1, 2, 3].map(i => disc(4.2, -14.8 + i * 2.6, .55)),
    line(1.2, -7.0, -13.2, 0, -13.2), line(1.2, -7.0, -9.4, -2.0, -9.4));
}

function calendar(d) {
  d.part(d.c, box(-9.6, -19.0, 19.2, 17.8, 1.4));
  d.hole(line(1.0, -9.6, -14.6, 9.6, -14.6));
  const h = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) h.push(box(-7.2 + c * 3.8, -12.0 + r * 3.4, 2.6, 2.2, .4));
  d.hole(...h);
  d.part(d.c, line(1.8, -5.0, -21.4, -5.0, -17.4), line(1.8, 5.0, -21.4, 5.0, -17.4));
}

function arrow(d, o = {}) {
  const a = (o.dir ?? 0) * Math.PI / 180, ca = Math.cos(a), sa = -Math.sin(a), y = -12;
  const P = (x, v) => [x * ca - v * sa, y + x * sa + v * ca];
  d.part(d.c, line(3.6, ...P(-9.4, 0), ...P(3.0, 0)), poly(1.0, ...P(1.2, -8.0), ...P(10.0, 0), ...P(1.2, 8.0)));
}

function yes(d) { d.part(d.c, line(3.4, -8.0, -12.2, -2.8, -6.6, 8.4, -18.6)); }
function no(d) { d.part(d.c, line(3.4, -7.0, -19.0, 7.0, -5.0), line(3.4, 7.0, -19.0, -7.0, -5.0)); }

function group(d) {
  const ctx = d.ctx;
  for (const x of [-6.4, 6.4]) {
    ctx.save(); ctx.translate(x, 0); ctx.scale(.86, .86); front(d, { bare: true }); ctx.restore();
  }
  front(d);
}

// ---------------------------------------------------------------- the set

/**
 * A foot lands on every beat: the stride poses (phase .25 and .75) fall on whole beats. With gait
 * 'beat' (the default, for a sign that walks on the spot) the figure holds each stride and changes
 * legs in the first quarter of the beat, like the walking sign of a crossing light; with 'smooth'
 * (for a figure that travels) it walks through.
 */
const beatPhase = o => {
  const u = (o.t || 0) / (o.beat || .5) + (o.phase || 0) * 2;
  if (o.gait === 'smooth') return u / 2 + .25;
  const i = Math.floor(u);
  return .25 + .5 * (i + sm((u - i) / .24));
};

const SIGNS = {
  person: d => front(d),
  woman: d => front(d, { skirt: true }),
  child: child,
  elder: d => front(d, { cane: true }),
  worker: d => front(d, { helmet: true }),
  wave: d => front(d, { arm: 'up' }),
  group,
  walk: (d, o) => profile(d, beatPhase(o), 'walk', null, o.step),
  run: (d, o) => profile(d, beatPhase(o), 'run'),
  stand: (d, o) => profile(d, 0, 'stand'),
  shopper: (d, o) => profile(d, beatPhase(o), 'walk', 'bag', o.step),
  sit: d => seated(d),
  wheelchair,
  pram,
  bike: d => bike(d),
  cyclist: (d, o) => { const ctx = d.ctx; ctx.save(); ctx.scale(.92, .92); bike(d, o, true); ctx.restore(); },
  bus, tram, train, metro: trainFront, car, truck, ship, plane,
  house, flats, tower, school, hospital, townhall, library, factory, shop, stop, bench, lamp,
  sun, cloud, rain, snow, storm, wind, tree, fir, water, drop, leaf, mountain,
  letter, form, key, clock, money, bag, suitcase, phone, bin, bulb, plug, bolt, heart, book, cup, bed, pin,
  ticket, calendar, arrow, yes, no,
};

/** German (and a few English) words for the signs. */
export const ALIAS = {
  mensch: 'person', mann: 'person', menschen: 'group', leute: 'group', gruppe: 'group', frau: 'woman', kind: 'child',
  senior: 'elder', seniorin: 'elder', alt: 'elder', arbeiter: 'worker', arbeit: 'worker', winken: 'wave',
  gehen: 'walk', fußgänger: 'walk', laufen: 'run', rennen: 'run', stehen: 'stand', einkaufen: 'shopper', sitzen: 'sit',
  rollstuhl: 'wheelchair', kinderwagen: 'pram', rad: 'bike', fahrrad: 'bike', radfahrer: 'cyclist', radfahren: 'cyclist',
  straßenbahn: 'tram', zug: 'train', bahn: 'metro', ubahn: 'metro', 'u-bahn': 'metro', sbahn: 'metro', auto: 'car',
  lkw: 'truck', lastwagen: 'truck', schiff: 'ship', fähre: 'ship', boat: 'ship', flugzeug: 'plane',
  haus: 'house', wohnung: 'house', wohnhaus: 'house', wohnblock: 'flats', hochhaus: 'tower', büro: 'tower', schule: 'school',
  krankenhaus: 'hospital', klinik: 'hospital', rathaus: 'townhall', amt: 'townhall', bürgeramt: 'townhall', bibliothek: 'library',
  bücherei: 'library', fabrik: 'factory', industrie: 'factory', laden: 'shop', geschäft: 'shop', bahnhof: 'metro', station: 'metro',
  haltestelle: 'stop', bank: 'bench', parkbank: 'bench', laterne: 'lamp', sonne: 'sun', wolke: 'cloud', regen: 'rain',
  schnee: 'snow', gewitter: 'storm', blitz: 'bolt', strom: 'bolt', baum: 'tree', tanne: 'fir', wasser: 'water', welle: 'water',
  tropfen: 'drop', blatt: 'leaf', berg: 'mountain', brief: 'letter', post: 'letter', formular: 'form', antrag: 'form',
  dokument: 'form', schlüssel: 'key', uhr: 'clock', zeit: 'clock', geld: 'money', münze: 'money', tasche: 'bag',
  koffer: 'suitcase', handy: 'phone', telefon: 'phone', müll: 'bin', mülltonne: 'bin', tonne: 'bin', lampe: 'bulb',
  idee: 'bulb', energie: 'bolt', stecker: 'plug', herz: 'heart', gesundheit: 'heart', buch: 'book', tasse: 'cup',
  kaffee: 'cup', bett: 'bed', ort: 'pin', karte: 'pin', fahrkarte: 'ticket', ticket: 'ticket', termin: 'calendar',
  kalender: 'calendar', pfeil: 'arrow', ja: 'yes', haken: 'yes', nein: 'no', kreuz: 'no', people: 'group', flat: 'flats',
};

/** Where a sign's picture lies in its box, top and bottom in units, where it is not about -24 to 0. */
const BOUNDS = {
  child: [-16.1, 0], worker: [-25.2, 0], run: [-22.8, 0], wheelchair: [-25, 0], cyclist: [-24.8, 0], pram: [-17.8, 0],
  bike: [-16, 0], bus: [-18.6, 0], tram: [-22.3, 0], train: [-17.4, 0], metro: [-23.2, 1], car: [-15.6, 0], truck: [-19.4, 0],
  ship: [-21.2, .3], plane: [-23.7, -.4], house: [-21.3, 0], flats: [-23.4, 0], townhall: [-22.3, 0], hospital: [-19.6, 0],
  library: [-19, .2], factory: [-23.3, 0], shop: [-19.4, 0], bench: [-13.6, 0], lamp: [-22.7, 0], sun: [-23.4, -.6],
  cloud: [-19.6, -6], rain: [-23.6, -2], snow: [-23.6, -1.5], storm: [-22.8, -.7], wind: [-22.4, -4.6], tree: [-22.6, 0],
  fir: [-22.7, 0], water: [-16.1, -2.3], drop: [-21.6, -1], leaf: [-21.4, -1.9], mountain: [-17.1, 0], letter: [-18.6, -5],
  form: [-22.6, -1], key: [-16.9, -7.1], clock: [-22.7, -1.3], money: [-16.2, -3], bag: [-19.5, -1], suitcase: [-20.3, 0],
  phone: [-23, -1], bin: [-22.4, -1], bulb: [-21.8, -1], plug: [-22, 0], bolt: [-21.2, -3.2], heart: [-20.4, -2],
  book: [-18.9, -3.1], cup: [-20.7, -1], bed: [-15.4, .1], pin: [-23.4, -.8], ticket: [-16.8, -5.2], calendar: [-22.3, -1.2],
  arrow: [-18.8, -5.2], yes: [-20.3, -4.9], no: [-20.7, -3.3],
};

const norm = name => { const k = String(name || '').trim().toLowerCase(); return SIGNS[k] ? k : ALIAS[k] || null; };
/** The sign's canonical name for a word, or null. */
export const signOf = norm;
export const has = name => !!norm(name);
/** Every sign name (canonical). */
export const NAMES = Object.keys(SIGNS);

/** How wide a sign's picture is, as a part of its box (for spacing signs in a row). */
const WIDTH = {
  person: .6, woman: .6, child: .47, elder: .68, worker: .6, wave: .65, group: .78, walk: .6, run: .75, stand: .3, shopper: .6,
  sit: .6, wheelchair: .64, pram: .86, bike: 1.02, cyclist: .95, bus: 1.16, tram: .98, train: .97, metro: .72, car: .95, truck: .98,
  ship: .98, plane: .97, house: .78, flats: .65, tower: .88, school: .93, hospital: .88, townhall: .97, library: .85, factory: .95,
  shop: .97, stop: .42, bench: .97, lamp: .45, sun: .95, cloud: .89, rain: .78, snow: .8, storm: .78, wind: .92, tree: .69,
  fir: .64, water: .95, drop: .58, leaf: .75, mountain: .94, letter: .83, form: .63, key: .9, clock: .89, money: .94, bag: .71,
  suitcase: .78, phone: .47, bin: .63, bulb: .55, plug: .5, bolt: .46, heart: .87, book: .92, cup: .76, bed: .98, pin: .67,
  ticket: .92, calendar: .8, arrow: .86, yes: .82, no: .72,
};
/** The width of a sign's picture as a part of its box height. */
export const widthOf = name => WIDTH[norm(name)] ?? .9;

/** A sign's picture in its box: [top, bottom] in units (y up is negative). */
export const bounds = name => BOUNDS[norm(name)] || [-24, 0];

/** Draws a sign so the middle of its picture is at (cx, cy); size as for draw(). */
export function drawIn(ctx, name, cx, cy, size, o = {}) {
  const [a, b] = bounds(name);
  draw(ctx, name, cx, cy - (a + b) / 2 * size / 24, size, o);
}

/**
 * Draws a sign with its ground centre at (x, y), `size` px high (the 24-unit box). Options: color,
 * tone (far limbs, rain), accent (sun, lamp light, bulb, bolt), cut (colour of the plate under it,
 * else gaps and holes are erased), t and beat (motion), phase, step (walk distance per beat in 24-unit coordinates), flip (face left), dir (arrow, deg),
 * bays (bus and tram length).
 */
export function draw(ctx, name, x, y, size, o = {}) {
  const fn = SIGNS[norm(name) || 'person'];
  const k = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(o.flip ? -k : k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  fn(new Pen(ctx, o), { simple:size < 90, ...o });
  ctx.restore();
}
