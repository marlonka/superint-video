// The contestants and the host: people of our own design, drawn flat with cel shading and lit
// by the stage (a warm key from the front, a rim in the colour of the light behind them). Only
// the upper body is drawn: they stand behind podiums and lecterns. Pure functions of arguments.
import { mixHex, shadeHex, hexA } from './led.js';

const TAU = Math.PI * 2;

/** The default cast: three contestants and a host (identities, not names: names come from props). */
export const CAST = [
  { skin: '#c98a62', hair: 'curly', hairCol: '#2a1a14', top: 'blazer', topCol: '#ff4f81', glasses: true, seed: 3 },
  { skin: '#f1c7a5', hair: 'short', hairCol: '#d9a441', top: 'sweater', topCol: '#22c7f0', beard: true, seed: 7 },
  { skin: '#8d5a3b', hair: 'bun', hairCol: '#1b1210', top: 'jacket', topCol: '#ff8a2b', earrings: true, seed: 11 },
  { skin: '#e3b08a', hair: 'long', hairCol: '#6b2f1e', top: 'sweater', topCol: '#8f6bff', seed: 13 },
];
export const HOST = { skin: '#d9a07a', hair: 'side', hairCol: '#3b2a22', top: 'suit', topCol: '#1d1838', tie: '#ffd23f', seed: 5 };

/** A person's look with colour `col` for their clothes (the podium colour), from cast slot i. */
export const lookOf = (i, col) => ({ ...CAST[i % CAST.length], topCol: col || CAST[i % CAST.length].topCol });

/** Eyes shut for 0.13 s every few seconds, at times of the person's own. */
export function blinkAt(seed, t) {
  const period = 3.1 + (seed % 5) * .37, ph = ((t + seed * .91) % period + period) % period;
  return ph < .13;
}

/**
 * Draws a person: (x, y) is the waist centre on screen, s px per metre. o: {look, mood
 * ('idle' | 'happy' | 'shock' | 'think' | 'sad' | 'talk'), arms ('down' | 'buzz' | 'cheer' |
 * 'think' | 'card' | 'point'), lift (0..1 of the arm move), lean (-1..1), turn (-1..1, where the
 * face looks), blink, talk (0..1 mouth open), rim (colour), rimSide (-1 left, 1 right), key (0..1)}.
 */
export function person(g, x, y, s, o = {}) {
  const L = o.look || CAST[0];
  const skin = L.skin, top = L.topCol, rim = o.rim || '#ffffff', rs = o.rimSide ?? -1;
  const lean = (o.lean || 0) * .05, turn = Math.max(-1, Math.min(1, o.turn || 0));
  g.save();
  g.translate(x, y); g.scale(s, -s); // metres, y up
  g.lineJoin = 'round'; g.lineCap = 'round';
  const k = 1 / s; // one screen pixel in metres
  const shade = (c, a = .28) => mixHex(c, '#1a1030', a);
  const lit = c => mixHex(c, '#fff4e6', .08 * (o.key ?? 1));

  // arms behind the body first when they hang
  const arms = o.arms || 'down', lift = o.lift ?? 1;
  const sh = [[-.215 + lean, .47], [.215 + lean, .47]];
  if (arms === 'down') for (const [sx, sy] of sh) limb(g, [sx, sy], [sx * 1.12, .08], [sx * 1.08, -.18], top, skin, k, rim, rs);

  // torso
  const torso = new Path2D();
  torso.moveTo(-.19 + lean * .4, -.25); torso.lineTo(.19 + lean * .4, -.25);
  torso.bezierCurveTo(.2 + lean, .1, .25 + lean, .38, .2 + lean, .5);
  torso.quadraticCurveTo(lean, .56, -.2 + lean, .5);
  torso.bezierCurveTo(-.25 + lean, .38, -.2 + lean, .1, -.19 + lean * .4, -.25);
  cel(g, torso, lit(top), shade(top), rim, rs, k, .075);
  clothes(g, L, lean, k, shade, rim, rs);

  // neck and head
  const hx = lean * 1.15 + turn * .012, hy = .715;
  const neck = new Path2D(); neck.rect(-.052 + lean, .46, .104, .14);
  cel(g, neck, shade(skin, .18), shade(skin, .38), rim, rs, k, .03);
  if (L.top === 'blazer' || L.top === 'suit' || L.top === 'jacket') collar(g, L, lean, k);
  hairBack(g, L, hx, hy, k);
  const head = new Path2D();
  head.ellipse(hx, hy + .005, .098, .122, 0, 0, TAU);
  // ears
  for (const sgn of [-1, 1]) { const e = new Path2D(); e.ellipse(hx + sgn * .095 - turn * .01, hy - .005, .022, .032, 0, 0, TAU); cel(g, e, lit(skin), shade(skin, .3), rim, rs, k, .012); }
  cel(g, head, lit(skin), shade(skin, .26), rim, rs, k, .05);
  face(g, L, hx + turn * .03, hy, o, k);
  hairFront(g, L, hx, hy, turn, k, rim, rs);
  if (L.earrings) for (const sgn of [-1, 1]) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(hx + sgn * .097 - turn * .01, hy - .045, .011, 0, TAU); g.fill(); }

  // arms in front
  if (arms !== 'down') {
    const e = ease3(Math.max(0, Math.min(1, lift)));
    if (arms === 'cheer') for (const [sx, sy] of sh) { const sg = Math.sign(sx); limb(g, [sx, sy], [sx + sg * (.06 + .1 * e), .47 + .28 * e - .3 * (1 - e)], [sx + sg * (.03 + .12 * e), .5 + .55 * e - .6 * (1 - e)], top, skin, k, rim, rs, true); }
    else if (arms === 'buzz') {
      // the right hand comes up and slams down onto the buzzer in front
      const up = Math.sin(Math.min(1, lift) * Math.PI) * .32;
      limb(g, sh[0], [sh[0][0] * 1.1, .1], [sh[0][0] * 1.05, -.18], top, skin, k, rim, rs);
      limb(g, sh[1], [sh[1][0] + .1, .2 + up * .6], [.12 + lean, -.08 + up], top, skin, k, rim, rs, true);
    } else if (arms === 'think') {
      limb(g, sh[0], [sh[0][0] * 1.1, .1], [sh[0][0] * 1.05, -.18], top, skin, k, rim, rs);
      limb(g, sh[1], [sh[1][0] + .05, .16 + .1 * e], [hx + .04, hy - .11 * e - .3 * (1 - e)], top, skin, k, rim, rs, true);
    } else if (arms === 'card' || arms === 'point') {
      limb(g, sh[0], [sh[0][0] - .02, .2], [-.05 + lean, .2 + .02 * e], top, skin, k, rim, rs, true);
      if (arms === 'card') { g.save(); g.translate(-.03 + lean, .26); g.rotate(-.12); g.fillStyle = '#fffaf0'; g.fillRect(-.07, -.05, .14, .1); g.fillStyle = '#ffd23f'; g.fillRect(-.07, .035, .14, .015); g.restore(); }
      if (arms === 'point') limb(g, sh[1], [sh[1][0] + .16 * e, .4 + .02 * e], [sh[1][0] + .36 * e, .5 + .06 * e], top, skin, k, rim, rs, true);
      else limb(g, sh[1], [sh[1][0] * 1.1, .1], [sh[1][0] * 1.05, -.18], top, skin, k, rim, rs);
    }
  }
  g.restore();
}

const ease3 = x => 1 - Math.pow(1 - x, 3);

/**
 * Fill a path, then the cel shading: a crescent of shadow on the side turned away from the key
 * light (upper left), `depth` metres deep, and a thin rim in the colour of the light behind, on
 * side `rs`.
 */
function cel(g, path, base, dark, rim, rs, k, depth = .04) {
  g.fillStyle = base; g.fill(path);
  g.save(); g.clip(path);
  const crescent = (dx, dy) => { const m = new Path2D(); m.rect(-5, -5, 10, 10); m.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy])); return m; };
  g.fillStyle = dark; g.globalAlpha = .55; g.fill(crescent(-depth, depth * .45), 'evenodd');
  g.fillStyle = rim; g.globalAlpha = .9; g.fill(crescent(-rs * Math.max(3 * k, .007), -.002), 'evenodd');
  g.restore();
}

function limb(g, a, b, c, sleeve, skin, k, rim, rs, front = false) {
  g.save();
  g.strokeStyle = mixHex(sleeve, '#1a1030', front ? .05 : .3); g.lineWidth = .105;
  g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, c[0], c[1]); g.stroke();
  // a rim along the sleeve
  g.strokeStyle = hexA(rim, .55); g.lineWidth = .014;
  g.beginPath(); g.moveTo(a[0] + rs * .045, a[1]); g.quadraticCurveTo(b[0] + rs * .045, b[1], c[0] + rs * .04, c[1]); g.stroke();
  // the hand
  g.fillStyle = front ? skin : mixHex(skin, '#1a1030', .3); g.beginPath(); g.ellipse(c[0], c[1], .045, .05, 0, 0, TAU); g.fill();
  if (front) { g.fillStyle = mixHex(skin, '#1a1030', .3); g.beginPath(); g.ellipse(c[0] - rs * .015, c[1] - .01, .03, .035, 0, 0, TAU); g.fill(); }
  g.restore();
  void k;
}

function clothes(g, L, lean, k, shade) {
  g.save();
  if (L.top === 'sweater') {
    // a round neckline with a rib and a stripe across the chest
    g.strokeStyle = shade(L.topCol, .35); g.lineWidth = .03;
    g.beginPath(); g.ellipse(lean, .5, .075, .045, 0, Math.PI, TAU); g.stroke();
    g.fillStyle = hexA('#ffffff', .22); g.fillRect(-.2 + lean, .22, .4, .035);
  } else if (L.top === 'blazer' || L.top === 'suit' || L.top === 'jacket') {
    // the shirt in the opening, lapels, buttons
    const shirt = L.top === 'suit' ? '#f4efe6' : L.top === 'jacket' ? '#2b2140' : '#fff4ec';
    g.fillStyle = shirt;
    g.beginPath(); g.moveTo(-.06 + lean, .52); g.lineTo(.06 + lean, .52); g.lineTo(lean + .005, .2); g.closePath(); g.fill();
    if (L.tie) { g.fillStyle = L.tie; g.beginPath(); g.moveTo(-.022 + lean, .5); g.lineTo(.022 + lean, .5); g.lineTo(.03 + lean, .3); g.lineTo(lean, .25); g.lineTo(-.03 + lean, .3); g.closePath(); g.fill(); }
    g.fillStyle = shade(L.topCol, .4);
    for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * .06 + lean, .52); g.lineTo(sg * .12 + lean, .5); g.lineTo(sg * .03 + lean, .2); g.lineTo(sg * .005 + lean, .2); g.closePath(); g.fill(); }
    g.fillStyle = hexA('#000000', .35); for (const yb of [.12, .03]) { g.beginPath(); g.arc(.035 + lean, yb, .01, 0, TAU); g.fill(); }
  }
  g.restore();
  void k;
}

function collar(g, L, lean) {
  g.save(); g.fillStyle = L.top === 'suit' ? '#f4efe6' : '#fff4ec';
  for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * .05 + lean, .56); g.lineTo(sg * .085 + lean, .5); g.lineTo(sg * .01 + lean, .49); g.closePath(); g.fill(); }
  g.restore();
}

function hairBack(g, L, x, y) {
  g.save(); g.fillStyle = mixHex(L.hairCol, '#000000', .25);
  if (L.hair === 'long') { g.beginPath(); g.moveTo(x - .12, y + .05); g.quadraticCurveTo(x - .15, y - .2, x - .13, y - .26); g.lineTo(x + .13, y - .26); g.quadraticCurveTo(x + .15, y - .2, x + .12, y + .05); g.closePath(); g.fill(); }
  if (L.hair === 'curly') for (let i = 0; i < 11; i++) { const a = Math.PI * (.05 + .9 * i / 10); g.beginPath(); g.arc(x + Math.cos(a) * .118, y + .02 + Math.sin(a) * .118, .052, 0, TAU); g.fill(); }
  if (L.hair === 'bun') { g.beginPath(); g.arc(x, y + .15, .055, 0, TAU); g.fill(); }
  g.restore();
}

function hairFront(g, L, x, y, turn, k, rim, rs) {
  g.save();
  const c = L.hairCol, path = new Path2D();
  if (L.hair === 'curly') {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + .76 * i / 8); path.moveTo(x + Math.cos(a) * .095 + .04, y + .03 + Math.sin(a) * .095); path.arc(x + Math.cos(a) * .095, y + .03 + Math.sin(a) * .095, .04, 0, TAU); }
  } else if (L.hair === 'short' || L.hair === 'side') {
    path.moveTo(x - .102, y + .02);
    path.bezierCurveTo(x - .11, y + .14, x - .03, y + .16, x + .04, y + .145);
    path.bezierCurveTo(x + .1, y + .13, x + .112, y + .07, x + .1, y + .02);
    if (L.hair === 'side') path.quadraticCurveTo(x + .02, y + .1, x - .07, y + .06);
    else path.quadraticCurveTo(x + .02, y + .075, x - .06, y + .085);
    path.closePath();
  } else if (L.hair === 'bun' || L.hair === 'long') {
    path.moveTo(x - .104, y);
    path.bezierCurveTo(x - .11, y + .15, x + .11, y + .15, x + .104, y);
    path.quadraticCurveTo(x + .07, y + .085, x - .01, y + .09);
    path.quadraticCurveTo(x - .07, y + .085, x - .104, y);
  }
  cel(g, path, c, mixHex(c, '#000000', .35), rim, rs, k, .035);
  // a sheen
  g.strokeStyle = hexA('#ffffff', .18); g.lineWidth = .012;
  g.beginPath(); g.arc(x - .02 + turn * .02, y + .06, .07, Math.PI * .6, Math.PI * .85); g.stroke();
  g.restore();
}

function face(g, L, x, y, o, k) {
  const mood = o.mood || 'idle', blink = !!o.blink;
  g.save();
  const ink = '#24152a';
  // brows
  const up = mood === 'shock' ? .02 : mood === 'sad' ? .004 : 0, tilt = mood === 'sad' ? .012 : mood === 'think' ? -.01 : 0;
  g.strokeStyle = mixHex(L.hairCol, '#000000', .2); g.lineWidth = .016;
  for (const sg of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + sg * .025, y + .047 + up + (sg > 0 ? tilt : -tilt) * .3);
    g.lineTo(x + sg * .062, y + .043 + up + (mood === 'think' && sg > 0 ? .012 : 0) - (mood === 'sad' ? .012 : 0));
    g.stroke();
  }
  // eyes
  for (const sg of [-1, 1]) {
    const ex = x + sg * .043, ey = y + .012;
    if (blink || mood === 'happy') {
      g.strokeStyle = ink; g.lineWidth = .011;
      g.beginPath(); if (mood === 'happy') g.arc(ex, ey - .006, .014, Math.PI * .15, Math.PI * .85); else { g.moveTo(ex - .014, ey); g.lineTo(ex + .014, ey); } g.stroke();
    } else {
      const r = mood === 'shock' ? .016 : .0125;
      g.fillStyle = '#fffaf4'; g.beginPath(); g.ellipse(ex, ey, r * 1.15, r * 1.3, 0, 0, TAU); g.fill();
      g.fillStyle = ink; g.beginPath(); g.ellipse(ex + (o.turn || 0) * .005, ey - .002, r * .72, r * .9, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex + .004, ey + .004, r * .28, 0, TAU); g.fill();
    }
  }
  if (L.glasses) {
    g.strokeStyle = '#1d1420'; g.lineWidth = .009;
    for (const sg of [-1, 1]) { g.beginPath(); g.roundRect(x + sg * .043 - .028, y - .008, .056, .042, .012); g.stroke(); }
    g.beginPath(); g.moveTo(x - .015, y + .012); g.lineTo(x + .015, y + .012); g.stroke();
  }
  // nose
  g.fillStyle = mixHex(L.skin, '#3a1e1a', .35);
  g.beginPath(); g.moveTo(x + .004, y - .005); g.quadraticCurveTo(x + .018, y - .03, x + .002, y - .036); g.quadraticCurveTo(x - .006, y - .03, x + .004, y - .005); g.fill();
  // cheeks
  g.fillStyle = hexA('#ff6b6b', .18); for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(x + sg * .058, y - .032, .02, .012, 0, 0, TAU); g.fill(); }
  // beard
  if (L.beard) {
    g.fillStyle = mixHex(L.hairCol, '#000000', .1); g.globalAlpha = .92;
    g.beginPath(); g.moveTo(x - .092, y - .01); g.quadraticCurveTo(x - .085, y - .125, x, y - .128); g.quadraticCurveTo(x + .085, y - .125, x + .092, y - .01);
    g.quadraticCurveTo(x + .05, y - .06, x, y - .062); g.quadraticCurveTo(x - .05, y - .06, x - .092, y - .01); g.fill(); g.globalAlpha = 1;
  }
  // mouth
  const my = y - .062, open = Math.max(0, Math.min(1, o.talk || 0));
  g.fillStyle = '#5a1e2a'; g.strokeStyle = '#5a1e2a'; g.lineWidth = .011;
  if (mood === 'happy' || mood === 'talk' && open > .3) {
    const h = mood === 'happy' ? .036 : .012 + .022 * open;
    g.beginPath(); g.moveTo(x - .036, my + .008); g.quadraticCurveTo(x, my + .012, x + .036, my + .008); g.quadraticCurveTo(x + .03, my - h, x, my - h); g.quadraticCurveTo(x - .03, my - h, x - .036, my + .008); g.fill();
    g.fillStyle = '#fffaf4'; g.beginPath(); g.moveTo(x - .03, my + .006); g.quadraticCurveTo(x, my + .01, x + .03, my + .006); g.lineTo(x + .026, my - .004); g.quadraticCurveTo(x, my - .002, x - .026, my - .004); g.closePath(); g.fill();
  } else if (mood === 'shock') {
    g.beginPath(); g.ellipse(x, my - .006, .016, .022, 0, 0, TAU); g.fill();
  } else if (mood === 'sad') {
    g.beginPath(); g.arc(x, my - .03, .03, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  } else if (mood === 'think') {
    g.beginPath(); g.moveTo(x - .02, my - .002); g.quadraticCurveTo(x + .01, my + .004, x + .028, my + .008); g.stroke();
  } else {
    g.beginPath(); g.arc(x, my + .022, .032, Math.PI * .28, Math.PI * .72); g.stroke();
  }
  g.restore();
  void k;
}
