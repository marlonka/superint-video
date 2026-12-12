/**
 * swiss-motion motifs: what the posters show besides type. Fields that wipe across the sheet,
 * the shape that changes between circle and square, pictogram people, and the place: a city
 * crossing drawn the way the Swiss posters drew cities, in flat planes of black, greys and one
 * red, with a tram, a car and people moving through it.
 *
 * Everything draws into a sheet from swiss.js (`S.g`), in scene pixels; every function is a
 * pure function of its arguments and `time`.
 */
import { random } from '/runtime/scene.js';
import { rect, circle, poly, line, label, E, ramp } from './swiss.js';

// ---------------------------------------------------------------- colour

const rgb = hex => { const n = parseInt(String(hex).trim().replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mixes two hex colours (t = 0 → a, 1 → b). */
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(', ')})`;
}
/** A grey between the paper (0) and the ink (1): the tints a poster prints through a screen. */
export const tone = (S, t) => mix(S.C.paper, S.C.ink, t);

// ---------------------------------------------------------------- fields and shapes

/**
 * A field of colour that wipes across the sheet: `k` 0..1 of its extent, growing from `from`
 * ('top', 'bottom', 'left', 'right').
 */
export function field(S, { x = 0, y = 0, w = S.w, h = S.h, k = 1, from = 'top', fill }) {
  const v = Math.max(0, Math.min(1, k));
  if (v <= 0) return;
  const g = S.g;
  if (from === 'top') rect(g, x, y, w, h * v, fill);
  else if (from === 'bottom') rect(g, x, y + h * (1 - v), w, h * v, fill);
  else if (from === 'left') rect(g, x, y, w * v, h, fill);
  else rect(g, x + w * (1 - v), y, w * v, h, fill);
}

/** A square that rounds into a circle: `round` 0 = square, 1 = circle; centred on (x, y). */
export function shape(g, x, y, size, round, fill) {
  if (size <= 0) return;
  const r = (size / 2) * Math.max(0, Math.min(1, round));
  g.fillStyle = fill; g.beginPath();
  g.roundRect(x - size / 2, y - size / 2, size, size, r);
  g.fill();
}

// ---------------------------------------------------------------- people

/**
 * A pictogram person, the way signs draw people: a round head apart from the body, a torso,
 * thick limbs with round ends. Stands on (x, y), `h` tall. `walk` is the stride phase (radians,
 * 0 = standing), `dir` 1 faces right, -1 left; `bag` carries one, `sit` sits.
 */
export function person(g, x, y, h, { walk = 0, dir = 1, fill = '#000', bag = false, sit = false, child = false } = {}) {
  const s = child ? h / 0.8 : h;
  const head = 0.078 * s, limb = 0.085 * s, arm = 0.068 * s;
  const hipY = y - (sit ? 0.3 : 0.47) * s, shY = y - (child ? 0.62 : 0.79) * s * (sit ? 0.92 : 1);
  const legL = 0.44 * s;
  const sw = Math.sin(walk) * 0.42;
  g.save();
  g.translate(x, 0); g.scale(dir, 1); g.translate(-x, 0);
  // legs
  if (sit) {
    line(g, [[x - 0.02 * s, hipY], [x + 0.2 * s, hipY], [x + 0.2 * s, y]], limb, fill);
  } else {
    for (const side of [-1, 1]) {
      const a = sw * side;
      const knee = [x + Math.sin(a) * legL * 0.5, hipY + Math.cos(a) * legL * 0.5];
      const back = side * Math.sin(walk) < 0 ? 0.16 : 0;
      const foot = [knee[0] + Math.sin(a - back) * legL * 0.5, Math.min(y - limb / 2, knee[1] + Math.cos(a - back) * legL * 0.5)];
      line(g, [[x, hipY], knee, foot], limb, fill);
    }
  }
  // torso
  g.fillStyle = fill; g.beginPath();
  g.roundRect(x - 0.105 * s, shY - 0.02 * s, 0.21 * s, hipY - shY + 0.05 * s, 0.07 * s); g.fill();
  // arms
  for (const side of [-1, 1]) {
    const a = sit ? 0.5 : -sw * side * 0.9;
    const elbow = [x + Math.sin(a) * 0.19 * s, shY + 0.03 * s + Math.cos(a) * 0.19 * s];
    const hand = [elbow[0] + Math.sin(a + 0.25) * 0.17 * s, elbow[1] + Math.cos(a + 0.25) * 0.17 * s];
    line(g, [[x, shY + 0.03 * s], elbow, hand], arm, fill);
    if (bag && side === 1) rect(g, hand[0] - 0.06 * s, hand[1], 0.13 * s, 0.13 * s, fill);
  }
  // head, apart from the body
  circle(g, x + 0.01 * s, shY - head - 0.045 * s, head, fill);
  g.restore();
}

// ---------------------------------------------------------------- the city

/** A tram in side view: red body, a band of windows, a black skirt and a pantograph. */
export function tram(S, x, y, { len, hgt, dir = 1, wire = null, fill, door = 0 } = {}) {
  const g = S.g, u = S.u, C = S.C;
  const sec = 3, gap = 0.6 * u, sl = (len - gap * (sec - 1)) / sec;
  g.save();
  if (dir < 0) { g.translate(x + len / 2, 0); g.scale(-1, 1); g.translate(-(x + len / 2), 0); }
  const top = y - hgt;
  for (let i = 0; i < sec; i++) {
    const sx = x + i * (sl + gap);
    const nose = i === sec - 1 ? hgt * 0.22 : 0, tail = i === 0 ? hgt * 0.12 : 0;
    g.fillStyle = fill; g.beginPath();
    g.moveTo(sx + tail, top); g.lineTo(sx + sl - nose, top);
    g.quadraticCurveTo(sx + sl, top, sx + sl, top + nose * 1.4);
    g.lineTo(sx + sl, y); g.lineTo(sx, y); g.lineTo(sx, top + tail);
    g.quadraticCurveTo(sx, top, sx + tail, top); g.fill();
    // the window band, with mullions
    const wy = top + hgt * 0.16, wh = hgt * 0.36;
    rect(g, sx + hgt * 0.1, wy, sl - hgt * 0.1 - (nose ? hgt * 0.06 : hgt * 0.1), wh, C.ink);
    const panes = 4;
    for (let p = 0; p < panes; p++) {
      const px = sx + hgt * 0.13 + p * ((sl - hgt * 0.26) / panes);
      const width = (sl-hgt*.26)/panes - hgt*.05;
      rect(g,px,wy+hgt*.03,width,wh-hgt*.06,mix(C.paper,C.ink,.12));
      const xmid = px + width*.5, sill = wy+wh-hgt*.03;
      if (p!==1 && (i+p)%3!==1) {
        const r = Math.min(width*.26,hgt*.069);
        g.fillStyle = C.ink;
        g.beginPath(); g.arc(xmid,sill-r*2.03,r,0,Math.PI*2); g.fill();
        rect(g,xmid - r*1.35,sill-r*1.1,r*2.7,r*1.1,C.ink);
      }
      line(g,[[px+width*.11,wy+hgt*.17],[px+width*.5,wy+hgt*.062]],hgt*.029,C.paper);

    }
    // a door, opening a little when the tram stops
    const dx = sx + sl * 0.42;
    rect(g, dx, wy, hgt * 0.24, y - wy - hgt * 0.14, C.ink);
    rect(g, dx + hgt * 0.025, wy + hgt * 0.03, hgt * 0.085 - door * hgt * 0.05, y - wy - hgt * 0.22, mix(C.paper, C.ink, 0.12));
    rect(g, dx + hgt * 0.13 + door * hgt * 0.05, wy + hgt * 0.03, hgt * 0.085 - door * hgt * 0.05, y - wy - hgt * 0.22, mix(C.paper, C.ink, 0.12));
    // Side destination plate, twin headlamps and flanged wheels.
    const lamp = nose ? sx+sl-.12*hgt : sx+.03*hgt;
    if (nose || tail) rect(g,lamp,y-.32*hgt,hgt*.087,hgt*.065,C.paper);
    rect(g,sx+hgt*.12,top+.61*hgt,.32*hgt,.036*hgt,C.paper);
    for(const f of [.18,.82]) {
      g.fillStyle=C.ink;
      g.beginPath(); g.arc(sx+sl*f,y-.06*hgt,.087*hgt,0,Math.PI*2); g.fill();
    }
    rect(g, sx, y - hgt * 0.12, sl, hgt * 0.12, C.ink);
    if (i < sec - 1) rect(g, sx + sl, top + hgt * 0.2, gap, hgt * 0.7, C.ink);
  }
  // the pantograph, on the middle section, up to the wire
  if (wire !== null) {
    const px = x + sl * 1.5 + gap;
    const lw = Math.max(1, 0.22 * u);
    rect(g, px - hgt * 0.14, top - hgt * 0.04, hgt * 0.28, hgt * 0.04, C.ink);
    const mid = (top + wire) / 2;
    line(g, [[px - hgt * 0.1, top - hgt * 0.04], [px + hgt * 0.06, mid], [px - hgt * 0.04, wire]], lw, C.ink);
    line(g, [[px - hgt * 0.14, wire], [px + hgt * 0.12, wire]], lw * 1.4, C.ink, 'butt');
  }
  g.restore();
}

/**
 * A small car in side view: a light body (it has to read against black people and the grey
 * street), dark glass, black wheels. `x` is the left end of its box; `dir` -1 faces left.
 */
export function car(S, x, y, { len, dir = 1, body = null } = {}) {
  const g = S.g, C = S.C, hgt = len * 0.34;
  const paint = body ?? mix(C.paper, C.ink, 0.05);
  g.save();
  if (dir < 0) { g.translate(x + len / 2, 0); g.scale(-1, 1); g.translate(-(x + len / 2), 0); }
  g.fillStyle = paint; g.beginPath();
  g.roundRect(x, y - hgt * 0.62, len, hgt * 0.46, hgt * 0.12); g.fill();
  poly(g, [[x + len * 0.2, y - hgt * 0.6], [x + len * 0.32, y - hgt], [x + len * 0.7, y - hgt], [x + len * 0.84, y - hgt * 0.6]], paint);
  rect(g, x, y - hgt * 0.3, len, hgt * 0.05, mix(C.paper, C.ink, 0.45));
  const glass = mix(C.paper, C.ink, 0.8);
  poly(g, [[x + len * 0.27, y - hgt * 0.64], [x + len * 0.35, y - hgt * 0.92], [x + len * 0.5, y - hgt * 0.92], [x + len * 0.5, y - hgt * 0.64]], glass);
  poly(g, [[x + len * 0.53, y - hgt * 0.64], [x + len * 0.53, y - hgt * 0.92], [x + len * 0.67, y - hgt * 0.92], [x + len * 0.77, y - hgt * 0.64]], glass);
  for (const wx of [0.22, 0.78]) { circle(g, x + len * wx, y - hgt * 0.17, hgt * 0.17, C.ink); circle(g, x + len * wx, y - hgt * 0.17, hgt * 0.07, mix(C.paper, C.ink, 0.45)); }
  g.restore();
}

/**
 * The place: a city crossing in flat planes. Far hills, four buildings of different kinds (a
 * block with a window grid, a slab with ribbon windows on pillars, a tower with fins, a hall
 * with a sawtooth roof), the tram's catenary, a red tram gliding along the far track, a car the
 * other way, people crossing on the zebra and walking along, and close by a stop with its sign
 * and timetable, people waiting, a lamp and bollards.
 *
 * The street is laid out for a 16:9 picture as tall as `box`; narrower boxes show the part
 * around `focus` (0..1). The near things are placed in the box itself, so every format has a
 * foreground. `pan` is the camera's sideways travel in px (layers move by depth); `rise` (0..1
 * per building, from `time`) lets the buildings come up out of the ground line.
 */
export function crossing(S, box, { time = 0, pan = 0, seed = 'city', focus = 0.5, build = 0 } = {}) {
  const g = S.g, C = S.C, u = S.u;
  const { x: bx, y: by, w: bw, h: bh } = box;
  const cw = bh * (16 / 9);
  const T = t => mix(C.paper, C.ink, t);
  const Y = f => by + bh * f;
  const X = f => bx + (bw - cw) * focus + cw * f;      // the street, in its own 16:9 frame
  const V = f => bx + bw * f;                           // the near things, in the box
  const ground = Y(0.6), farCurb = Y(0.635), nearCurb = Y(0.87);
  // a tall frame shows a narrow slice of the street with a lot of sky: the slab and the tower
  // in it are built higher
  const narrow = bw < bh * 0.9;
  const layer = (depth, draw) => { g.save(); g.translate(-pan * depth, 0); draw(); g.restore(); };
  // a building comes up out of the ground line
  const up = (i, draw) => {
    const k = build > 0 ? ramp(time, build + i * 0.1, 0.75, E.outExpo) : 1;
    if (k <= 0) return;
    g.save(); g.beginPath(); g.rect(bx - cw, by - bh, bw + 2 * cw, ground - by + bh); g.clip();
    g.translate(0, (1 - k) * (ground - by)); draw(); g.restore();
  };

  g.save();
  g.beginPath(); g.rect(bx, by, bw, bh); g.clip();

  // far hills, the lightest plane
  layer(0.35, () => up(0, () => {
    const pts = [[X(-0.3), ground]];
    const n = 11;
    for (let i = 0; i <= n; i++) pts.push([X(-0.3 + (1.6 * i) / n), Y(0.36 + 0.09 * random(seed, i) - (i % 2 ? 0.05 : 0))]);
    pts.push([X(1.3), ground]);
    poly(g, pts, T(0.09));
  }));

  // the buildings
  layer(0.6, () => {
    up(1, () => {
      // a block with a window grid
      const b1 = { x: X(-0.12), y: Y(0.34), w: cw * 0.42, h: ground - Y(0.34) };
      rect(g, b1.x, b1.y, b1.w, b1.h, T(0.2));
      rect(g, b1.x, b1.y, b1.w, 0.5 * u, T(0.55));
      const fl = 6, bays = 11;
      const fh = (b1.h - 6 * u) / fl, bwid = b1.w / bays;
      for (let f = 0; f < fl - 1; f++) for (let b = 0; b < bays; b++) {
        rect(g, b1.x + b * bwid + bwid * 0.2, b1.y + 2 * u + f * fh + fh * 0.22, bwid * 0.6, fh * 0.56, T(0.62 + 0.18 * random(seed, 50 + f * bays + b)));
      }
      rect(g, b1.x, ground - fh * 0.9, b1.w, fh * 0.9, C.ink);
      for (let b = 0; b < bays; b += 2) rect(g, b1.x + b * bwid + bwid * 0.5, ground - fh * 0.9, 0.3 * u, fh * 0.9, T(0.35));
    });
    up(3, () => {
      // a tower with fins
      const b2 = { x: X(0.6), y: Y(narrow ? 0.02 : 0.12), w: cw * 0.13, h: ground - Y(narrow ? 0.02 : 0.12) };
      rect(g, b2.x, b2.y, b2.w, b2.h, T(0.42));
      rect(g, b2.x + b2.w * 0.62, b2.y, b2.w * 0.38, b2.h, T(0.56));
      for (let i = 0; i <= 7; i++) rect(g, b2.x + (b2.w * i) / 7 - 0.18 * u, b2.y, 0.36 * u, b2.h, C.ink);
      const floors = Math.round(b2.h / (bh * 0.03));
      for (let f = 1; f < floors; f++) rect(g, b2.x, b2.y + (b2.h * f) / floors, b2.w, 0.18 * u, T(0.7));
      rect(g, b2.x - 0.6 * u, b2.y - 1.2 * u, b2.w + 1.2 * u, 1.2 * u, C.ink);
    });
    up(2, () => {
      // a slab with ribbon windows on pillars
      const b3 = { x: X(0.3), y: Y(narrow ? 0.2 : 0.4), w: cw * 0.3, h: ground - Y(narrow ? 0.2 : 0.4) };
      const legs = bh * 0.044, body = b3.h - legs, storey = bh * 0.034;
      rect(g, b3.x, b3.y, b3.w, body, T(0.05));
      g.strokeStyle = T(0.55); g.lineWidth = Math.max(1, 0.15 * u); g.strokeRect(b3.x, b3.y, b3.w, body);
      const ribbons = Math.floor((body - bh * 0.016) / storey);
      for (let r = 0; r < ribbons; r++) rect(g, b3.x + 1.2 * u, b3.y + bh * 0.016 + r * storey, b3.w - 2.4 * u, bh * 0.015, C.ink);
      rect(g, b3.x, b3.y + body, b3.w, legs, T(0.68));
      for (let p = 0; p < 6; p++) rect(g, b3.x + 0.8 * u + (p * (b3.w - 2.6 * u)) / 5, b3.y + body, 1 * u, legs, C.ink);
    });
    up(4, () => {
      // a lower hall on the right, its roof a row of sheds
      const b4 = { x: X(0.76), y: Y(0.44), w: cw * 0.36, h: ground - Y(0.44) };
      rect(g, b4.x, b4.y, b4.w, b4.h, T(0.28));
      const sheds = 7;
      for (let s = 0; s < sheds; s++) {
        const sx = b4.x + (s * b4.w) / sheds;
        poly(g, [[sx, b4.y], [sx + b4.w / sheds, b4.y], [sx + b4.w / sheds, b4.y - 3.4 * u]], T(0.5));
        rect(g, sx + b4.w / sheds - 0.25 * u, b4.y - 3.4 * u, 0.5 * u, 3.4 * u, C.ink);
      }
      for (let i = 0; i < 9; i++) rect(g, b4.x + 1 * u + (i * (b4.w - 2 * u)) / 9, b4.y + b4.h * 0.2, (b4.w - 2 * u) / 9 - 1 * u, b4.h * 0.5, T(0.72));
    });
  });

  // the street
  rect(g, bx, ground, bw, farCurb - ground, T(0.16));
  rect(g, bx, farCurb, bw, nearCurb - farCurb, T(0.5));
  rect(g, bx, farCurb, bw, 0.35 * u, T(0.72));
  for (const ry of [0.68, 0.705, 0.775, 0.8]) rect(g, bx, Y(ry), bw, 0.32 * u, T(0.78));

  // the catenary, the zebra, the tram, the car, the people: the middle distance
  layer(1, () => {
    const wire = Y(0.36);
    for (const p of [-0.37, -0.05, 0.27, 0.59, 0.91, 1.23, 1.55]) {
      rect(g, X(p) - 0.35 * u, wire - 2.4 * u, 0.7 * u, ground - wire + 2.4 * u + (farCurb - ground) * 0.5, C.ink);
      line(g, [[X(p), wire - 2.2 * u], [X(p) + 7 * u, wire]], Math.max(1, 0.14 * u), C.ink, 'butt');
    }
    rect(g, X(-0.5), wire, cw * 2.2, Math.max(1, 0.16 * u), C.ink);
    // the zebra: stripes across the crossing, closer together as they go away
    const zx0 = X(0.47), zx1 = X(0.6), lean = 0.06 * cw;
    for (let i = 0; i < 7; i++) {
      const a = i / 7, b = (i + 0.55) / 7;
      const ya = nearCurb - (nearCurb - farCurb) * (1 - Math.pow(1 - a, 1.35)), yb = nearCurb - (nearCurb - farCurb) * (1 - Math.pow(1 - b, 1.35));
      const la = lean * a, lb = lean * b;
      poly(g, [[zx0 + la, ya], [zx1 + la * 0.6, ya], [zx1 + lb * 0.6, yb], [zx0 + lb, yb]], T(0.04));
    }
    // people on the far pavement, behind the tram
    const far = [
      { x: X(0.12) + cw * 0.01 * time, y: Y(0.625), h: bh * 0.12, dir: 1, speed: 5.8 },
      { x: X(0.86) - cw * 0.011 * time, y: Y(0.625), h: bh * 0.12, dir: -1, speed: 6 },
      { x: X(0.9) - cw * 0.008 * time, y: Y(0.63), h: bh * 0.1, dir: -1, speed: 7, child: true },
      { x: X(0.36) - cw * 0.009 * time, y: Y(0.625), h: bh * 0.12, dir: -1, speed: 6.4, bag: true },
    ];
    for (const p of far) person(g, p.x, p.y, p.h, { walk: time * p.speed, dir: p.dir, fill: C.ink, bag: p.bag, child: p.child });
    // the tram glides in on the far track and passes
    const tl = cw * 0.62, th = bh * 0.2;
    tram(S, X(-0.75) + cw * 0.19 * time, Y(0.69), { len: tl, hgt: th, wire, fill: C.red });
    // people on the crossing, in front of the tram
    const people = [
      { x: X(0.5) + cw * 0.014 * time, y: Y(0.72), h: bh * 0.15, dir: 1, speed: 6.2 },
      { x: X(0.57) - cw * 0.012 * time, y: Y(0.8), h: bh * 0.17, dir: -1, speed: 5.6, bag: true },
    ];
    for (const p of people) person(g, p.x, p.y, p.h, { walk: time * p.speed, dir: p.dir, fill: C.ink, bag: p.bag, child: p.child });
    // a car the other way on the near lane: it comes in and stops short of the zebra
    const ck = E.outQuart(Math.max(0, Math.min(1, (time - 0.3) / 3.4)));
    car(S, X(1.2) + (X(0.625) - X(1.2)) * ck, Y(0.845), { len: cw * 0.11, dir: -1 });
  });

  // the near pavement and what stands on it, placed in the box
  rect(g, bx, nearCurb, bw, by + bh - nearCurb, T(0.12));
  rect(g, bx, nearCurb, bw, 0.6 * u, T(0.6));
  layer(1.5, () => {
    // a lamp: a tall mast with a flat luminaire reaching over the street
    const lx = V(bw > bh * 1.2 ? 0.95 : 0.93);
    rect(g, lx - 0.5 * u, Y(0.12), 1 * u, by + bh - Y(0.12), C.ink);
    rect(g, lx - 9 * u, Y(0.12), 9.5 * u, 0.8 * u, C.ink);
    rect(g, lx - 11 * u, Y(0.12) - 0.2 * u, 3 * u, 1.3 * u, C.ink);
    // the stop: a pole, the sign, the timetable, and people waiting
    const sx = V(bw > bh * 1.2 ? 0.22 : 0.16);
    rect(g, sx - 0.45 * u, Y(0.5), 0.9 * u, by + bh - Y(0.5), C.ink);
    const sz = 6.4 * u;
    rect(g, sx - sz / 2, Y(0.5) - sz, sz, sz, C.red);
    label(g, 'H', sx, Y(0.5) - sz * 0.22, { size: sz * 0.78, weight: 760, fill: C.paper, align: 'center' });
    rect(g, sx + 0.45 * u, Y(0.6), 5.2 * u, 7 * u, C.paper);
    g.strokeStyle = C.ink; g.lineWidth = Math.max(1, 0.2 * u); g.strokeRect(sx + 0.45 * u, Y(0.6), 5.2 * u, 7 * u);
    for (let i = 0; i < 6; i++) rect(g, sx + 1.3 * u, Y(0.6) + 1.2 * u + i * 0.95 * u, (i % 3 === 2 ? 2.2 : 3.4) * u, 0.32 * u, C.ink);
    person(g, sx + 9 * u, Y(0.985), bh * 0.24, { fill: C.ink, dir: -1 });
    person(g, sx + 15 * u, Y(0.985), bh * 0.2, { fill: C.ink, dir: -1, bag: true });
    // bollards along the kerb: short posts with round tops
    for (let i = 0; i < 6; i++) {
      const px = V(0.42 + i * 0.075), pw = 1.8 * u;
      g.fillStyle = C.ink; g.beginPath();
      g.roundRect(px - pw / 2, Y(0.9), pw, Y(0.97) - Y(0.9), [pw / 2, pw / 2, 0, 0]); g.fill();
    }
  });
  g.restore();
}
