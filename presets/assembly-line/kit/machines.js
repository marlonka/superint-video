// The stations. Each kind of machine is a friendly block in side elevation whose moving part is
// signal yellow: a kneading hook, a press ram, an oven with a glowing window, a gang of blades, a
// box lowered over the item, a filling nozzle, a robot arm, a label pad, a camera with its scan line,
// a spray tunnel. Every machine has its counter and stop button on a blue panel and a stack light on
// top. A machine is drawn in two layers round the items: `back` (behind the belt) and `front` (over
// the item, where a tool comes down onto it or a housing hides it). (x, y) is the middle of the
// station on the top of the belt; heights are negative upward.
import { clamp, ramp, E, TAU, lerp } from './kit.js';
import { C, LW, rr, ink, tone, block, disc, bolt, vents, stackLight, stopButton, seg, segWidth, screen, dial, hazard, text, measure } from './draw.js';
import { drawBox, drawPart, drawLabel, atScale, BOXH, IS } from './items.js';

/** Words in a step's name that tell what kind of machine does it (German and English). */
const KEYS = [
  ['labeller', /etikett|label|beschrift|kennzeichn/],
  ['oven', /back|ofen|brenn|heiz|trockn|härt|röst|bake|oven|heat|dry|cure|roast|kiln|garen|dampf|steam|schmelz|melt/],
  ['mixer', /misch|mix|rühr|knet|teig|blend|stir|dough/],
  ['painter', /lackier|paint|färb|colou?r|coat|beschicht|glasur|glaze|spray|sprüh/],
  ['slicer', /schneid|säg|trenn|cut|slice|saw|zuschn|portion/],
  ['filler', /füll|fill|gieß|pour|dosier|dose|abfüll/],
  ['packer', /pack|karton|box|wrap|bag|beutel|versand|ship|palett|kiste/],
  ['press', /form|press|präg|bieg|stamp|stanz|mould|mold|shape|schmied|forge|verschließ|deckel|cap\b|seal|walz|roll/],
  ['robot', /montier|montage|bau|assembl|schraub|screw|weld|schweiß|füg|join|mount|bestück|setz|greif|pick|löt|solder|kleb|glue/],
  ['scanner', /prüf|test|kontroll|inspect|check|scan|mess|measure|wieg|weigh|qualit|sortier|sort|zähl|count/],
  ['washer', /wasch|spül|reinig|wash|clean|rinse|säuber|kühl|cool/],
  ['labeller', /druck|print|mark/],
];
const FALLBACK = ['robot', 'press', 'scanner', 'labeller'];

/** The kind of machine for a step: from `override` (a list prop) or from words in its name. */
export function kindsOf(names, override = []) {
  return names.map((name, i) => {
    const o = String(override[i] || '').trim().toLowerCase();
    if (KEYS.some(([k]) => k === o)) return o;
    const n = name.toLowerCase();
    const hit = KEYS.find(([, rx]) => rx.test(n));
    return hit ? hit[0] : FALLBACK[i % FALLBACK.length];
  });
}

// ---------------------------------------------------------------- shared parts

const seg4 = (n, d = 4) => String(Math.max(0, Math.floor(n)) % 10 ** d).padStart(d, '0');

/** The blue control panel: its counter (the station's count) and the stop button. (x, y) top left. */
export function panel(g, x, y, I, w = 17, h = 10.5) {
  block(g, x, y, w, h, { fill: C.panel, r: 1.2, top: 1, foot: 1.4 });
  const sw = w - 6.4, sh = 4.6;
  screen(g, x + 1.4, y + 1.6, sw, sh, .6);
  const dh = 2.9, digits = seg4(I.count || 0);
  const tw = segWidth(digits, dh);
  if ((I.run ?? 1) > .05) { g.globalAlpha = clamp(I.run ?? 1); seg(g, digits, x + 1.4 + (sw - tw) / 2 + .25, y + 1.6 + (sh - dh) / 2, dh); g.globalAlpha = 1; }
  else seg(g, digits, x + 1.4 + (sw - tw) / 2 + .25, y + 1.6 + (sh - dh) / 2, dh, { on: C.digitOff, glow: false });
  stopButton(g, x + w - 2.6, y + 3.9, 1.25);
  for (let i = 0; i < 3; i++) { rr(g, x + 1.6 + i * 3.1, y + h - 3, 2.2, 1.4, .4); g.fillStyle = i === 0 ? C.go : i === 1 ? C.panelLight : C.move; g.fill(); ink(g, LW.fine * .6); }
}

/** A grey machine post from the deck up. */
const post = (g, x, top, bottom, w = 5) => block(g, x - w / 2, top, w, bottom - top, { fill: C.body, r: 1, top: 0, foot: 0, light: C.bodyLight });

/** A crown: the block across the top of a portal. */
function crown(g, x, y, hw, top, h) {
  block(g, x - hw, y + top, hw * 2, h, { fill: C.body, r: 2.2 });
  for (const dx of [-hw + 2.2, hw - 2.2]) { bolt(g, x + dx, y + top + 2.2, .6); bolt(g, x + dx, y + top + h - 2.2, .6); }
}

/** A portal frame: two posts behind the belt and a crown. Returns the crown's y range. */
function portal(g, x, y, I, o = {}) {
  const hw = o.hw ?? 21, top = o.top ?? -58, ch = o.ch ?? 14;
  post(g, x - hw + 3.4, y + top + ch - 1, y + 18, 5.4); post(g, x + hw - 3.4, y + top + ch - 1, y + 18, 5.4);
  // feet
  for (const dx of [-hw + 3.4, hw - 3.4]) { rr(g, x + dx - 4, y + 15.8, 8, 2.2, .6); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine); }
  crown(g, x, y, hw, top, ch);
  return { top: y + top, bottom: y + top + ch };
}

/** A smooth 0→1 that goes there and back: up over [a, b], holds, back over [c, d]. */
const travel = (p, a, b, c, d) => (p < 0 ? 0 : p < b ? ramp(p, a, b - a, E.inOut) : p < c ? 1 : 1 - ramp(p, c, d - c, E.inOut));

// ---------------------------------------------------------------- the kinds

const K = {};

// The mixer: a column with an arm over the belt; a spiral hook comes down into the flour and kneads it.
K.mixer = {
  top: -58,
  back(g, x, y, I) {
    block(g, x + 9, y - 48, 12, 66, { fill: C.body, r: 2 });
    vents(g, x + 11.6, y - 20, 3, .9, 6, 1.2);
    panel(g, x + 6.6, y - 40, I, 16.5, 10.5);
    rr(g, x + 7, y + 15.6, 16, 2.4, .6); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine);
  },
  front(g, x, y, I) {
    const p = I.work, down = travel(p, .04, .24, .82, .97), h = I.itemH ?? 7.5;
    const tip = lerp(y - 30, y - h * .45, down);
    // the shaft and the spiral hook, spinning while it is down
    const spin = (I.t * (p >= 0 ? 9 : 0)) % 1;
    rr(g, x - 1.4, y - 42, 2.8, tip - (y - 42) - 9, .6); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    g.beginPath();
    const turns = 2.4, len = 10.5;
    for (let i = 0; i <= 48; i++) {
      const u = i / 48, a = (u * turns + spin) * TAU, r = 4.2 * (1 - u * .4);
      const px = x + Math.sin(a) * r, py = tip - len + u * len;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.lineWidth = 2; g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    g.lineWidth = 1.1; g.strokeStyle = C.move; g.stroke();
    // the arm and the motor head
    block(g, x - 16, y - 58, 38, 14, { fill: C.body, r: 3 });
    block(g, x - 7, y - 46, 14, 4.6, { fill: C.move, r: 1.4, shade: C.moveShade, light: C.moveLight });
    rr(g, x - 13, y - 55, 13, 6, 1.2); g.fillStyle = C.panel; g.fill(); ink(g, LW.fine);
    vents(g, x - 11.6, y - 54, 4, .9, 4, 1.3);
    bolt(g, x + 18.5, y - 55, .7); bolt(g, x + 18.5, y - 47, .7);
  },
};

// The press: a portal with a hydraulic cylinder; the yellow ram comes down onto the item and shapes it.
K.press = {
  top: -66,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -58, ch: 15 });
    block(g, x - 5.5, c.top - 8, 11, 9, { fill: C.steelLight, r: 1.4 });
    rr(g, x - 7, c.top - 9, 14, 2.2, .7); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine);
    panel(g, x + 2, c.top + 2.2, I, 16, 10.5);
  },
  front(g, x, y, I) {
    const p = I.work, d = travel(p, .12, I.hit, .56, .86), h = I.itemH ?? 6;
    const bottom = lerp(y - 28, y - h - .1, d);
    rr(g, x - 1.6, y - 43, 3.2, bottom - 9 - (y - 43) + .5, .6); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    block(g, x - 10, bottom - 11, 20, 9, { fill: C.move, r: 1.6, shade: C.moveShade, light: C.moveLight });
    hazard(g, x - 9.4, bottom - 4.6, 18.8, 1.8, 0, 1.4);
    rr(g, x - 9, bottom - 2.6, 18, 2.6, .5); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine);
    rr(g, x - 10, bottom - 11, 20, 9, 1.6); ink(g);
  },
};

// The oven: a tunnel with a window; inside, the heating bars glow and the item browns.
const tunnel = { hw: 26, top: -40 };
function tunnelBack(g, x, y, I, glow, wall = '#3a2a22') {
  const { hw } = tunnel;
  // the inside: dark back wall, lit by the heat
  rr(g, x - hw + 2, y - 34, hw * 2 - 4, 34, 1); g.fillStyle = wall; g.fill();
  if (glow) {
    const gr = g.createLinearGradient(0, y - 34, 0, y);
    gr.addColorStop(0, glow + 'ff'); gr.addColorStop(1, glow + '00');
    g.globalAlpha = clamp(I.run ?? 1) * (.75 + .12 * Math.sin(I.t * 5.3)); g.fillStyle = gr; g.fillRect(x - hw + 2, y - 34, hw * 2 - 4, 34); g.globalAlpha = 1;
  }
}
function tunnelFront(g, x, y, I, o = {}) {
  const { hw, top } = tunnel;
  const wx0 = x - 13, wx1 = x + 13, wy0 = y - 31, wy1 = y - .6;
  const ex = 8.4, ey = y - 17; // the openings the belt runs through
  g.save();
  g.beginPath();
  rr(g, x - hw, y + top, hw * 2, 18 - top, 2.6);
  g.rect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.rect(x - hw - 1, ey, ex + 1, y + 2 - ey); g.rect(x + hw - ex, ey, ex + 1, y + 2 - ey);
  g.fillStyle = o.fill || C.body; g.fill('evenodd');
  g.restore();
  // bands, then outlines
  g.save(); g.beginPath(); rr(g, x - hw, y + top, hw * 2, 18 - top, 2.6); g.clip();
  g.fillStyle = C.bodyLight; g.fillRect(x - hw, y + top, hw * 2, 1.6);
  g.fillStyle = C.bodyShade; g.fillRect(x - hw, y + 15, hw * 2, 3);
  g.restore();
  // the strip curtains in the openings
  for (const sx of [x - hw, x + hw - ex]) {
    for (let i = 0; i < 4; i++) { rr(g, sx + .4 + i * 2.05, ey + .2, 1.8, y - ey - .6, .4); g.fillStyle = '#d3dfe3e6'; g.fill(); g.lineWidth = LW.fine * .5; g.strokeStyle = '#8fa1a8'; g.stroke(); }
    g.beginPath(); g.moveTo(sx, ey); g.lineTo(sx + ex, ey); ink(g, LW.fine);
  }
  // the window: glass with a sheen, a frame
  g.fillStyle = (o.glass || '#ffffff') + '1f'; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.fillStyle = '#ffffff30'; g.beginPath(); g.moveTo(wx0 + 2, wy0); g.lineTo(wx0 + 9, wy0); g.lineTo(wx0 + 3, wy1); g.lineTo(wx0 - 4 + 2, wy1); g.closePath(); g.save(); g.rect(wx0, wy0, wx1 - wx0, wy1 - wy0); g.clip(); g.fill(); g.restore();
  rr(g, wx0, wy0, wx1 - wx0, wy1 - wy0, 1.2); ink(g, LW.ink * 1.15);
  rr(g, x - hw, y + top, hw * 2, 18 - top, 2.6); ink(g);
  g.beginPath(); g.rect(x - hw, ey, ex, y - ey); g.rect(x + hw - ex, ey, ex, y - ey); ink(g, LW.fine);
  for (const dx of [-hw + 2.4, hw - 2.4]) bolt(g, x + dx, y + top + 2.4, .6);
}
K.oven = {
  top: -54,
  back(g, x, y, I) {
    tunnelBack(g, x, y, I, '#ff7a1a', '#4a2618');
    // heating bars glowing at the top of the inside
    for (let i = 0; i < 4; i++) { rr(g, x - 11 + i * 6.2, y - 31, 4.6, 1.6, .8); g.fillStyle = (I.run ?? 1) > .3 ? '#ffb347' : '#6b4a3a'; g.fill(); }
  },
  front(g, x, y, I) {
    tunnelFront(g, x, y, I, { glass: '#ffb070' });
    // the chimney and its heat
    block(g, x - 18, y - 52, 7, 13, { fill: C.steelLight, r: 1 });
    rr(g, x - 19.2, y - 54, 9.4, 2.6, .8); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine);
    if ((I.run ?? 1) > .2) for (let i = 0; i < 3; i++) {
      const ph = (I.t * .9 + i / 3) % 1, yy = y - 57 - ph * 14;
      g.globalAlpha = (1 - ph) * .5 * clamp(I.run ?? 1);
      g.beginPath(); g.moveTo(x - 14.5 + Math.sin(ph * 9 + i) * 1.5, yy); g.quadraticCurveTo(x - 12.5, yy - 2, x - 14.5 + Math.sin(ph * 9 + i + 2) * 1.5, yy - 4); ink(g, LW.fine * 1.3, C.steelShade);
      g.globalAlpha = 1;
    }
    // temperature dial and the panel
    dial(g, x + 18.5, y - 31.5, 3.6, (.62 + .03 * Math.sin(I.t * 1.7)) * TAU * (I.run ?? 1), { sweep: '#ffd2a8' });
    panel(g, x + 8.8, y - 38.6 + 13.6, I, 15.2, 10);
    vents(g, x - 22, y - 36, 4, .9, 4.6, 1.3);
  },
};

// The washer: the same tunnel, cool inside, water raining from a row of nozzles.
K.washer = {
  top: -52,
  back(g, x, y, I) {
    tunnelBack(g, x, y, I, '#8fd3f0', '#1f3a4a');
    const on = I.work >= 0 ? travel(I.work, .05, .15, .85, .97) : 0;
    for (let i = 0; i < 5; i++) {
      const nx = x - 10 + i * 5;
      rr(g, nx - 1, y - 33, 2, 2.6, .5); g.fillStyle = C.steel; g.fill();
      if (on > 0) for (let j = 0; j < 4; j++) {
        const ph = (I.t * 2.6 + j / 4 + i * .37) % 1, yy = y - 30 + ph * 29;
        g.globalAlpha = on * (1 - ph * .4); g.fillStyle = '#e3f6ff'; rr(g, nx - .35 + (j % 2 ? .8 : -.8) * ph, yy, .7, 2.6, .35); g.fill();
      }
      g.globalAlpha = 1;
    }
  },
  front(g, x, y, I) {
    tunnelFront(g, x, y, I, { glass: '#bfe8ff' });
    block(g, x - 22, y - 50, 18, 11, { fill: C.panel, r: 2 });
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 19 + i * 5, y - 46); g.quadraticCurveTo(x - 17.8 + i * 5, y - 48.2, x - 16.6 + i * 5, y - 46); ink(g, LW.fine, '#ffffffcc'); }
    panel(g, x + 8.8, y - 25, I, 15.2, 10);
  },
};

// The painter: a booth; a spray gun rides up and down and the item takes the product's colour.
K.painter = {
  top: -54,
  back(g, x, y, I) {
    tunnelBack(g, x, y, I, null, '#d9dfe2');
    const on = I.work >= 0 ? travel(I.work, .05, .15, .85, .97) : 0;
    const gy = y - 20 + Math.sin(I.t * 4.2) * 7 * on;
    // the gun on its rail, its cone of paint
    rr(g, x - 11.2, y - 33, 1.4, 32, .5); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine * .7);
    if (on > .05) {
      g.globalAlpha = on * .55; g.fillStyle = I.accent;
      g.beginPath(); g.moveTo(x - 6.6, gy); g.lineTo(x + 2, gy - 6.5); g.lineTo(x + 2, gy + 6.5); g.closePath(); g.fill();
      for (let i = 0; i < 7; i++) { const ph = (I.t * 3 + i / 7) % 1; g.beginPath(); g.arc(x - 6 + ph * 9, gy + Math.sin(i * 2.3) * 6 * ph, .45, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    block(g, x - 12.4, gy - 2.2, 6.4, 4.4, { fill: C.move, r: 1, shade: C.moveShade, light: C.moveLight, lw: LW.fine * 1.2 });
  },
  front(g, x, y, I) {
    tunnelFront(g, x, y, I, { glass: '#ffffff' });
    // the extraction fan on the roof, turning
    block(g, x - 8, y - 50, 16, 11, { fill: C.body, r: 2 });
    const a = I.t * 6 * (I.run ?? 1);
    g.save(); g.beginPath(); g.arc(x, y - 44.5, 3.8, 0, TAU); g.fillStyle = C.screen; g.fill(); g.clip();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + Math.cos(a + i * TAU / 3) * 1.8, y - 44.5 + Math.sin(a + i * TAU / 3) * 1.8, 1.9, .8, a + i * TAU / 3, 0, TAU); g.fillStyle = C.steel; g.fill(); }
    g.restore(); g.beginPath(); g.arc(x, y - 44.5, 3.8, 0, TAU); ink(g, LW.fine);
    panel(g, x + 8.8, y - 25, I, 15.2, 10);
  },
};

// The slicer: a gang of blades in a yellow carriage comes down through the item, sawing.
K.slicer = {
  top: -66,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -58, ch: 15 });
    block(g, x - 14, c.top - 8, 9, 9, { fill: C.panel, r: 1.6 });
    vents(g, x - 12.4, c.top - 6, 3, .8, 4.8, 1.2);
    panel(g, x + 2, c.top + 2.2, I, 16, 10.5);
  },
  front(g, x, y, I) {
    const p = I.work, d = travel(p, .14, .5, .6, .86), h = I.itemH ?? 9;
    const cut = lerp(y - 27, y + .4, d), saw = d > .02 && d < .98 ? Math.sin(I.t * 70) * .55 : 0;
    rr(g, x - 1.6, y - 43, 3.2, cut - h * 0 - 17 - (y - 43), .6); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    // the blades: thin steel, pointed
    for (let i = 0; i < 5; i++) {
      const bx = x - 7.4 + i * 3.7 + saw;
      g.beginPath(); g.moveTo(bx - .55, cut - 12); g.lineTo(bx + .55, cut - 12); g.lineTo(bx + .55, cut - 1.2); g.lineTo(bx, cut); g.lineTo(bx - .55, cut - 1.2); g.closePath();
      g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine * .7);
    }
    block(g, x - 10.5, cut - 19, 21, 8, { fill: C.move, r: 1.6, shade: C.moveShade, light: C.moveLight });
    hazard(g, x - 10, cut - 13.6, 20, 1.8, 0, 1.4);
    rr(g, x - 10.5, cut - 19, 21, 8, 1.6); ink(g);
  },
};

// The packer: a box hangs in a suction head, is lowered over the item, and the item is boxed.
K.packer = {
  top: -66,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -58, ch: 15 });
    // the magazine of flat boxes on the crown
    for (let i = 0; i < 3; i++) { rr(g, x - 16 + i * .8, c.top - 3 - i * 2.2, 13, 2, .4); g.fillStyle = i % 2 ? C.card : C.cardLight; g.fill(); ink(g, LW.fine * .8); }
    panel(g, x + 2, c.top + 2.2, I, 16, 10.5);
  },
  front(g, x, y, I) {
    const p = I.work;
    const d = travel(p, .12, .5, .56, .82);
    const hasBox = p < 0 || p < .5 || p > .86;
    const fresh = p > .86 ? ramp(p, .86, .12, E.out) : 1;
    const bottom = lerp(y - 22, y, d);
    rr(g, x - 1.6, y - 43, 3.2, bottom - BOXH - 4 - (y - 43), .6); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    if (hasBox && p <= .5) atScale(g, x, bottom, () => drawBox(g, x, bottom, { accent: I.accent, label: false }));
    if (hasBox && p > .86) { g.save(); g.globalAlpha = fresh; const yb = bottom - (1 - fresh) * 6; atScale(g, x, yb, () => drawBox(g, x, yb, { accent: I.accent, label: false })); g.restore(); }
    // the suction head
    block(g, x - 9.5, bottom - BOXH - 4.2, 19, 4.2, { fill: C.move, r: 1.2, shade: C.moveShade, light: C.moveLight });
    for (let i = 0; i < 3; i++) { rr(g, x - 6.2 + i * 5.2, bottom - BOXH - .6, 2, 1, .3); g.fillStyle = C.ink; g.fill(); }
  },
};

// The filler: a tank of the product with a sight glass; a nozzle dips into the jar and fills it.
K.filler = {
  top: -64,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -54, ch: 15 });
    // the tank on the crown, its sight glass showing the level
    block(g, x - 13, c.top - 10, 26, 10.5, { fill: C.steelLight, r: 3.6 });
    const lvl = .55 + .12 * Math.sin(I.t * .4);
    rr(g, x - 9, c.top - 8.2, 4, 6.6, 1); g.fillStyle = '#e6f1f5'; g.fill();
    g.save(); rr(g, x - 9, c.top - 8.2, 4, 6.6, 1); g.clip(); g.fillStyle = I.accent; g.fillRect(x - 9, c.top - 8.2 + 6.6 * (1 - lvl), 4, 6.6 * lvl); g.restore();
    rr(g, x - 9, c.top - 8.2, 4, 6.6, 1); ink(g, LW.fine);
    panel(g, x + 2, c.top + 2.2, I, 16, 10.5);
  },
  front(g, x, y, I) {
    const p = I.work, d = travel(p, .06, .2, .84, .96), h = I.itemH ?? 13;
    const tip = lerp(y - 26, y - h + 1.2, d);
    const flowing = p > .2 && p < .82;
    if (flowing) { g.fillStyle = I.accent; g.fillRect(x - .55, tip, 1.1, y - 1 - tip); }
    rr(g, x - 1.1, y - 39, 2.2, tip - (y - 39), .5); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    block(g, x - 4.2, tip - 13, 8.4, 5, { fill: C.move, r: 1.2, shade: C.moveShade, light: C.moveLight });
  },
};

// The robot: an arm on a pedestal picks a part from a bin and sets it on the item.
function arm(g, sx, sy, tx, ty, L1, L2) {
  const dx = tx - sx, dy = ty - sy, dist = Math.min(Math.hypot(dx, dy), L1 + L2 - .01);
  const a = Math.atan2(dy, dx), cosB = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
  const b = Math.acos(clamp(cosB, -1, 1));
  const ex = sx + Math.cos(a - b) * L1, ey = sy + Math.sin(a - b) * L1;
  const wx = sx + Math.cos(a) * dist, wy = sy + Math.sin(a) * dist;
  return { ex, ey, wx, wy };
}
function capsule(g, x0, y0, x1, y1, w, fill) {
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
  g.lineCap = 'round'; g.lineWidth = w + LW.ink * 2; g.strokeStyle = C.ink; g.stroke();
  g.lineWidth = w; g.strokeStyle = fill; g.stroke();
  g.lineWidth = w * .3; g.strokeStyle = tone(fill, .35); g.beginPath(); g.moveTo(x0, y0 - w * .22); g.lineTo(x1, y1 - w * .22); g.stroke();
}
K.robot = {
  top: -62,
  back(g, x, y, I) {
    // the pedestal behind the belt, and a cabinet with the bin of parts on it
    block(g, x - 25, y - 22, 12, 40, { fill: C.body, r: 1.6 });
    vents(g, x - 22.6, y - 16, 3, .8, 5, 1.2);
    block(g, x + 11, y - 20, 21, 38, { fill: C.body, r: 1.8 });
    panel(g, x + 12.5, y - 18.5, I, 18, 10.5);
    block(g, x + 13, y - 29, 15, 9, { fill: C.panel, r: 1.2 });
    for (let i = 0; i < 2; i++) atScale(g, x + 17.5 + i * 6, y - 28.6, () => drawPart(g, x + 17.5 + i * 6, y - 28.6, 1, I.item?.family === 'food' ? 'food' : 'metal'));
  },
  front(g, x, y, I) {
    const p = I.work, h = I.itemH ?? 7, fam = I.item?.family === 'food' ? 'food' : 'metal';
    const sx = x - 19, sy = y - 31;
    const home = [x - 4, y - 52], bin = [x + 20.5, y - 31.5], over = [x + 20.5, y - 44], item = [x, y - h - 4.6], above = [x, y - h - 18];
    const seq = [[0, home], [.12, over], [.2, bin], [.28, bin], [.36, over], [.52, above], [I.hit, item], [.7, item], [.78, above], [1, home]];
    let tx = home[0], ty = home[1];
    if (p >= 0) for (let i = 0; i < seq.length - 1; i++) {
      const [a, P] = seq[i], [b, Q] = seq[i + 1];
      if (p >= a && p <= b) { const u = E.inOut((p - a) / Math.max(1e-6, b - a)); tx = lerp(P[0], Q[0], u); ty = lerp(P[1], Q[1], u); break; }
    }
    const holding = p >= .26 && p < I.hit;
    const { ex, ey } = arm(g, sx, sy, tx, ty - 6.5, 21, 21);
    // the turret
    block(g, sx - 6.5, sy + 2.4, 13, 7, { fill: C.move, r: 2, shade: C.moveShade, light: C.moveLight });
    capsule(g, sx, sy, ex, ey, 5.2, C.move);
    capsule(g, ex, ey, tx, ty - 6.5, 4.2, C.move);
    disc(g, sx, sy, 3.1, { fill: C.steel, lw: LW.ink });
    disc(g, ex, ey, 2.6, { fill: C.steel, lw: LW.ink });
    // the wrist and the gripper hanging from it
    rr(g, tx - 1.2, ty - 7, 2.4, 3.6, .5); g.fillStyle = C.steel; g.fill(); ink(g, LW.fine);
    const open = holding ? 0 : 1.1;
    for (const s of [-1, 1]) { rr(g, tx + s * (2.2 + open) - .7, ty - 3.8, 1.4, 3.8, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine * .8); }
    rr(g, tx - 3.6 - open, ty - 4.6, 7.2 + open * 2, 1.4, .5); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine * .8);
    if (holding) { const py = ty + (fam === 'food' ? -.6 : 3.4 * IS); atScale(g, tx, py, () => drawPart(g, tx, py, 1, fam)); }
  },
};

// The labeller: a reel of labels turns as a yellow pad presses a label onto the item.
K.labeller = {
  top: -66,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -58, ch: 15 });
    panel(g, x - 18, c.top + 2.2, I, 16, 10.5);
    // the reel, turning while it feeds
    const a = (I.work >= 0 ? I.t * 4 : 0) + .3;
    const rx = x + 11, ry = c.top - 4;
    disc(g, rx, ry, 6.5, { fill: C.paper });
    g.beginPath(); g.arc(rx, ry, 4.2, 0, TAU); g.fillStyle = I.accent; g.globalAlpha = .9; g.fill(); g.globalAlpha = 1; ink(g, LW.fine);
    disc(g, rx, ry, 1.6, { fill: C.steel, lw: LW.fine });
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(rx + Math.cos(a + i * TAU / 3) * 1.6, ry + Math.sin(a + i * TAU / 3) * 1.6); g.lineTo(rx + Math.cos(a + i * TAU / 3) * 4, ry + Math.sin(a + i * TAU / 3) * 4); ink(g, LW.fine, C.paper); }
  },
  front(g, x, y, I) {
    const p = I.work, d = travel(p, .12, I.hit, .55, .85), h = I.itemH ?? 8;
    const bottom = lerp(y - 26, y - h * .26, d);
    rr(g, x - 1.4, y - 43, 2.8, bottom - 7 - (y - 43), .5); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine);
    if (p < I.hit) { const ly = bottom - 1.8 - h * .2; atScale(g, x, ly, () => drawLabel(g, x, ly, 8, 3, I.accent)); }
    block(g, x - 5.5, bottom - 7.6 - h * .2, 11, 4.4, { fill: C.move, r: 1.2, shade: C.moveShade, light: C.moveLight });
  },
};

// The scanner: a camera looks down; its red line sweeps the item and the screen shows OK.
K.scanner = {
  top: -66,
  back(g, x, y, I) {
    const c = portal(g, x, y, I, { top: -58, ch: 15 });
    panel(g, x + 2, c.top + 2.2, I, 16, 10.5);
    // the verdict screen
    screen(g, x - 18, c.top + 2.6, 15, 9.4, .8);
    const ok = I.work >= I.hit || (I.work < 0 && I.hitAge < 1.4);
    if (ok) text(g, 'OK', x - 10.5, c.top + 7.5, { size: 6, weight: 900, align: 'center', color: '#7dffa8' });
    else if (I.work >= 0) { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x - 13.6 + i * 3.1, c.top + 7.3, .7, 0, TAU); g.fillStyle = (Math.floor(I.t * 6) % 3) === i ? C.digit : C.digitOff; g.fill(); } }
  },
  front(g, x, y, I) {
    const p = I.work, h = I.itemH ?? 8;
    // the camera head
    block(g, x - 6, y - 43.5, 12, 9, { fill: C.screen, r: 1.6, light: '#2c3c44', shade: '#0b1216' });
    disc(g, x, y - 34.2, 2.6, { fill: '#2f6fbf', lw: LW.fine * 1.2 });
    g.beginPath(); g.arc(x - .7, y - 34.9, .7, 0, TAU); g.fillStyle = '#ffffffb0'; g.fill();
    if (p >= 0 && p < .9) {
      const on = travel(p, .02, .12, .8, .9);
      g.globalAlpha = .16 * on; g.fillStyle = '#ff5a4a';
      g.beginPath(); g.moveTo(x - 2, y - 32); g.lineTo(x + 2, y - 32); g.lineTo(x + 9, y); g.lineTo(x - 9, y); g.closePath(); g.fill();
      g.globalAlpha = on;
      const sy = y - h - 1 + (h + 1) * (.5 - .5 * Math.cos(p * TAU * 2.2));
      g.beginPath(); g.moveTo(x - 8.5, sy); g.lineTo(x + 8.5, sy); g.strokeStyle = '#ff3b2e'; g.lineCap = 'round';
      g.globalAlpha = .25 * on; g.lineWidth = 1.8; g.stroke(); g.globalAlpha = on; g.lineWidth = .55; g.stroke();
      g.globalAlpha = 1;
    }
  },
};

/** The kinds' tops (for signs and lights) and the order of drawing. */
export const KIND = K;
export const topOf = kind => (K[kind] || K.press).top;

/** The stack light on a machine: on its right shoulder. */
export function lightOf(g, kind, x, y, state) {
  const top = topOf(kind);
  const lx = kind === 'mixer' ? x + 18 : kind === 'robot' ? x + 30 : ['oven', 'washer', 'painter'].includes(kind) ? x + 21 : x + 17;
  const ly = kind === 'mixer' ? y - 58 : kind === 'robot' ? y - 20 : ['oven', 'washer', 'painter'].includes(kind) ? y - 40 : kind === 'filler' ? y - 54 : y - 58;
  stackLight(g, lx, ly, state, 9);
  void top;
}

/**
 * A station sign on the rail: a blue plate with a white number disc and the step's name. `lit`
 * 0..1 brightens it (the step being told); returns its width.
 */
export function sign(g, x, y, num, name, o = {}) {
  const size = o.size || 5, lit = o.lit ?? 1, dim = o.dim ?? 0;
  const tw = measure(g, name, size, { weight: 900 }), dr = size * .78;
  const w = tw + dr * 2 + size * 1.9, h = size * 2.05, x0 = x - w / 2;
  // hangers
  for (const dx of [-w * .32, w * .32]) { g.beginPath(); g.moveTo(x + dx, y - h / 2 - (o.hang ?? 5)); g.lineTo(x + dx, y - h / 2); ink(g, LW.fine * 1.1, C.steelShade); }
  const base = o.end ? C.go : o.alarm > .5 ? C.stop : C.panel, fill = dim > 0 ? tone(base, .55 * dim) : base;
  block(g, x0, y - h / 2, w, h, { fill, r: h * .22, top: h * .14, foot: h * .16 });
  if (lit > 0 && o.glow) { g.globalAlpha = clamp(lit); rr(g, x0 - 1.2, y - h / 2 - 1.2, w + 2.4, h + 2.4, h * .3); ink(g, .9, C.move); g.globalAlpha = 1; }
  const dx = x0 + size * .55 + dr;
  disc(g, dx, y, dr, { fill: o.active ? C.move : C.paper, lw: LW.fine * 1.2, bands: false });
  if (o.end) {
    g.beginPath(); g.moveTo(dx - dr * .45, y + dr * .02); g.lineTo(dx - dr * .1, y + dr * .38); g.lineTo(dx + dr * .5, y - dr * .36);
    g.lineWidth = dr * .3; g.strokeStyle = dim > .5 ? tone(C.go, .5) : C.go; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  } else text(g, String(num), dx, y + size * .04, { size: size * .95, weight: 900, align: 'center', color: C.ink });
  text(g, name, dx + dr + size * .55, y + size * .06, { size, weight: 900, color: dim > .5 ? tone(o.end ? C.go : C.panel, .9) : '#ffffff' });
  return w;
}

export { travel };
