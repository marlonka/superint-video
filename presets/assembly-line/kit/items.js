// The thing on the belt. It starts as raw stock and every station leaves a mark on it: the mixer
// turns flour into dough, the press shapes it, the oven browns it, the slicer cuts it, the packer
// boxes it. A state is a small record of numbers, so a change can be eased (the oven browns the loaf
// while it is inside) or snap at the moment the tool strikes. Items stand on the belt: (x, y) is the
// middle of their foot.
import { clamp, lerp, TAU } from './kit.js';
import { C, LW, rr, ink, tone, disc } from './draw.js';

const FOOD = { flour: '#f6f3ea', flourShade: '#e0d9c8', yolk: '#f7b21c', dough: '#f1deb6', doughShade: '#d9c08f', baked: '#d4913c', crust: '#a9652a', seed: '#fff4d8' };

/** The archetype names a station can have (see machines.js). */
export const KINDS = ['mixer', 'press', 'oven', 'slicer', 'packer', 'filler', 'robot', 'labeller', 'scanner', 'washer', 'painter'];

/** The raw stock a line starts from, read off its machines. */
export function rawOf(kinds) {
  const has = k => kinds.includes(k);
  if (has('mixer') || (has('oven') && has('slicer'))) return { form: kinds[0] === 'mixer' ? 'pile' : 'heap', family: 'food' };
  if (has('filler')) return { form: 'jar', family: 'jar' };
  return { form: 'blank', family: 'metal' };
}

const blankState = raw => ({ form: raw.form, family: raw.family, bake: 0, cuts: 0, part: 0, label: 0, tick: 0, shine: 0, paint: 0, fill: 0, lid: 0, glaze: 0 });

/** What one station does to an item: the new state, and which field it eases (null = it snaps). */
export function apply(st, kind) {
  const s = { ...st }, f = s.form;
  let eased = null;
  switch (kind) {
    case 'mixer': if (f === 'pile') s.form = 'heap'; else if (f === 'jar') s.fill = Math.max(s.fill, 0); break;
    case 'press':
      if (f === 'heap' || f === 'pile') s.form = 'loaf';
      else if (f === 'blank') s.form = 'plate';
      else if (f === 'plate') s.part = Math.max(s.part, 0), s.cuts = Math.max(s.cuts, 0), s.form = 'plate', s.lid = 1;
      else if (f === 'jar') s.lid = 1;
      break;
    case 'oven': s.bake = 1; eased = 'bake'; break;
    case 'slicer': if (f !== 'jar' && f !== 'box') s.cuts = 1; break;
    case 'filler': if (f === 'jar') { s.fill = 1; eased = 'fill'; } else if (s.family === 'food') { s.glaze = 1; eased = 'glaze'; } break;
    case 'robot': s.part = Math.min(2, s.part + 1); break;
    case 'labeller': s.label = 1; break;
    case 'scanner': s.tick = 1; break;
    case 'washer': s.shine = 1; eased = 'shine'; break;
    case 'painter': s.paint = 1; eased = 'paint'; break;
    case 'packer': s.form = 'box'; s.label = Math.max(s.label, 0); break;
  }
  return { state: s, eased };
}

/** The states along a line: states[0] is the raw stock, states[i + 1] the item after station i. */
export function statesOf(kinds) {
  const raw = rawOf(kinds), out = [blankState(raw)], eased = [];
  for (const k of kinds) { const r = apply(out[out.length - 1], k); out.push(r.state); eased.push(r.eased); }
  return { states: out, eased, raw };
}

/** The state of an item part way through station i: `p` 0..1 of the easing, snapped ones at `snap`. */
export function midState(from, to, eased, p, snapped) {
  if (!eased) return snapped ? to : from;
  return { ...from, [eased]: lerp(from[eased], to[eased], clamp(p)) };
}

/** Items are drawn in their own units, then scaled by IS onto the belt. */
export const IS = 1.22;
const H0 = st => ({ pile: 7.5, heap: 7.6, loaf: 8.8, blank: 6.4, plate: 3.6, jar: 13.2, box: 11.4 }[st.form] ?? 8);
const W0 = st => ({ pile: 6.8, heap: 6.9, loaf: 7.4, blank: 6.6, plate: 7.8, jar: 4.9, box: 7.6 }[st.form] ?? 7);
/** Height of an item above the belt, for tools that come down onto it. */
export const heightOf = st => H0(st) * IS;
/** Half its width. */
export const halfOf = st => W0(st) * IS;
/** The height of a shipping box on the belt. */
export const BOXH = 11.4 * IS;
/** Runs fn with the canvas scaled by IS about (x, y): for parts of items drawn by machines. */
export function atScale(g, x, y, fn) { g.save(); g.translate(x, y); g.scale(IS, IS); g.translate(-x, -y); fn(); g.restore(); }

// ---------------------------------------------------------------- parts of an item

/** A shipping box: kraft board, the product's tape across the top, a white label. */
export function drawBox(g, x, y, o = {}) {
  const w = 15.2, h = 11.4, x0 = x - w / 2, y0 = y - h, acc = o.accent || '#6c3fe0';
  rr(g, x0, y0, w, h, 1.1); g.fillStyle = C.card; g.fill();
  g.save(); rr(g, x0, y0, w, h, 1.1); g.clip();
  g.fillStyle = C.cardLight; g.fillRect(x0, y0, w, 1.4);
  g.fillStyle = C.cardShade; g.fillRect(x0, y + -1.6, w, 1.6);
  g.fillStyle = acc; g.fillRect(x - 1.9, y0, 3.8, h * .42);
  g.restore();
  g.beginPath(); g.moveTo(x0, y0 + 2.2); g.lineTo(x0 + w, y0 + 2.2); ink(g, LW.fine * .8, tone(C.cardShade, -.2));
  if (o.label !== false) { rr(g, x + 1.2, y0 + 5.2, 5.4, 3.6, .5); g.fillStyle = C.paper; g.fill(); ink(g, LW.fine * .7);
    for (let i = 0; i < 5; i++) { g.fillStyle = C.ink; g.fillRect(x + 1.9 + i * .95, y0 + 6.1, i % 2 ? .35 : .55, 1.9); } }
  rr(g, x0, y0, w, h, 1.1); ink(g);
}

/** A mounted part (a blue housing with a knob), or for food a row of seeds. */
export function drawPart(g, x, top, n = 1, family = 'metal') {
  if (family === 'food') {
    for (let i = 0; i < 5 * n; i++) { const a = -2.4 + i * (4.8 / Math.max(1, 5 * n - 1)); g.beginPath(); g.ellipse(x + a * 1.2, top + .4 + Math.abs(a) * .28, .62, .38, .5, 0, TAU); g.fillStyle = FOOD.seed; g.fill(); ink(g, LW.fine * .55); }
    return;
  }
  rr(g, x - 4.2, top - 3.6, 8.4, 3.8, .9); g.fillStyle = C.panel; g.fill();
  g.save(); rr(g, x - 4.2, top - 3.6, 8.4, 3.8, .9); g.clip(); g.fillStyle = C.panelLight; g.fillRect(x - 4.2, top - 3.6, 8.4, .9); g.restore();
  rr(g, x - 4.2, top - 3.6, 8.4, 3.8, .9); ink(g, LW.fine * 1.2);
  if (n > 1) { rr(g, x - 1.3, top - 6.2, 2.6, 2.8, .8); g.fillStyle = C.move; g.fill(); ink(g, LW.fine); }
}

/** A label band: white, with the product's stripe and a few bars. */
export function drawLabel(g, x, yMid, w, h, acc) {
  rr(g, x - w / 2, yMid - h / 2, w, h, .5); g.fillStyle = C.paper; g.fill();
  g.fillStyle = acc; g.fillRect(x - w / 2 + .3, yMid - h / 2 + .3, w * .28, h - .6);
  for (let i = 0; i < 4; i++) { g.fillStyle = C.ink; g.fillRect(x + w * .08 + i * .8, yMid - h * .28, i % 2 ? .3 : .5, h * .56); }
  rr(g, x - w / 2, yMid - h / 2, w, h, .5); ink(g, LW.fine * .7);
}

/** The inspector's mark: a green disc with a white tick. */
export function drawTick(g, x, y, r = 2, k = 1) {
  if (k <= 0) return;
  const s = r * (k < 1 ? .6 + .4 * k + Math.sin(k * Math.PI) * .35 : 1);
  g.beginPath(); g.arc(x, y, s, 0, TAU); g.fillStyle = C.go; g.fill(); ink(g, LW.fine * .9);
  g.beginPath(); g.moveTo(x - s * .45, y + s * .02); g.lineTo(x - s * .1, y + s * .38); g.lineTo(x + s * .5, y - s * .35);
  g.lineWidth = s * .32; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}

/** A burst of small puffs where a tool has just struck (age in seconds since). */
export function drawPuff(g, x, y, age, color = '#ffffff', n = 6, spread = 9) {
  if (!(age >= 0 && age < .55)) return;
  const k = age / .55;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i + .5) / n * Math.PI, d = spread * (.35 + .75 * (1 - (1 - k) ** 2)), r = (1.1 + (i % 3) * .45) * (1 - k * .7);
    g.globalAlpha = (1 - k) * .95;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .6, r, 0, TAU); g.fillStyle = color; g.fill(); ink(g, LW.fine * .6);
  }
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- the item

const mixHex = (a, b, t) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = [16, 8, 0].map(s => Math.round(lerp(A >> s & 255, B >> s & 255, clamp(t))));
  return `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`;
};

/** The body colour of an item: dough browns, steel blues, paint takes the product colour. */
function bodyColor(st, acc) {
  let c = st.family === 'food' ? (st.form === 'pile' ? FOOD.flour : FOOD.dough) : C.steel;
  if (st.bake > 0) c = st.family === 'food' ? (st.bake < .5 ? mixHex(FOOD.dough, '#e7b866', st.bake * 2) : mixHex('#e7b866', FOOD.baked, st.bake * 2 - 1)) : mixHex(c, '#7f92ad', st.bake);
  if (st.paint > 0) c = mixHex(c, acc, st.paint);
  if (st.shine > 0 && st.family !== 'food') c = mixHex(c, '#cdd6db', st.shine * .6);
  return c;
}

/**
 * Draws an item standing at (x, y). o: accent, squash (0..1, a tool's press), alpha.
 */
export function drawItem(g, x, y, st, o = {}) {
  const acc = o.accent || '#6c3fe0', sq = o.squash || 0;
  g.save();
  if (o.alpha != null) g.globalAlpha *= o.alpha;
  g.translate(x, y); g.scale(IS * (1 + sq * .22), IS * (1 - sq * .26)); g.translate(-x, -y);
  if (st.form === 'box') {
    drawBox(g, x, y, { accent: acc });
    if (st.tick > 0) drawTick(g, x + 5.2, y - 11.4 + 1.6, 1.8, st.tick);
    g.restore(); return;
  }
  const body = bodyColor(st, acc), shade = tone(body, -.17), light = tone(body, .4);
  const h = H0(st), hw = W0(st), top = y - h;
  // shape path per form
  const path = () => {
    g.beginPath();
    switch (st.form) {
      case 'pile': g.moveTo(x - hw, y); g.bezierCurveTo(x - hw * .6, y - h * .2, x - hw * .35, top, x, top); g.bezierCurveTo(x + hw * .35, top, x + hw * .6, y - h * .2, x + hw, y); g.closePath(); break;
      case 'heap': g.moveTo(x - hw, y); g.bezierCurveTo(x - hw, y - h * 1.02, x + hw, y - h * 1.02, x + hw, y); g.closePath(); break;
      case 'loaf': {
        const r = 2.4; g.moveTo(x - hw, y); g.lineTo(x - hw, top + h * .45);
        g.bezierCurveTo(x - hw, top - .6, x + hw, top - .6, x + hw, top + h * .45); g.lineTo(x + hw, y - r * .2); g.closePath(); break;
      }
      case 'blank': rr(g, x - hw, top, hw * 2, h, 1.1); break;
      case 'plate': rr(g, x - hw, top, hw * 2, h, .9); break;
      case 'jar': rr(g, x - hw, top + 1.6, hw * 2, h - 1.6, 1.6); break;
      default: rr(g, x - hw, top, hw * 2, h, 1);
    }
  };
  if (st.form === 'jar') {
    // glass: a pale fill, the liquid, a shine, a neck and maybe a lid
    path(); g.fillStyle = '#e6f1f5'; g.fill();
    if (st.fill > 0) {
      g.save(); path(); g.clip();
      const ly = y - .9 - (h - 3.6) * st.fill;
      g.fillStyle = acc; g.fillRect(x - hw, ly, hw * 2, y - ly);
      g.fillStyle = tone(acc, .35); g.fillRect(x - hw, ly, hw * 2, .9);
      g.restore();
    }
    g.save(); path(); g.clip(); g.fillStyle = '#ffffffa0'; g.fillRect(x - hw + 1, top + 3, 1.1, h - 5.4); g.restore();
    if (st.label > 0) drawLabel(g, x, y - h * .42, hw * 2 + .3, 4.2 * st.label, acc);
    path(); ink(g);
    rr(g, x - hw * .7, top, hw * 1.4, 2, .6); g.fillStyle = st.lid ? acc : '#e6f1f5'; g.fill(); ink(g, LW.fine);
    if (st.lid) { rr(g, x - hw * .78, top - .5, hw * 1.56, 2.3, .7); g.fillStyle = tone(acc, -.1); g.fill(); ink(g, LW.fine); }
  } else {
    path(); g.fillStyle = body; g.fill();
    g.save(); path(); g.clip();
    g.fillStyle = shade; g.fillRect(x - hw - 1, y - Math.min(2.2, h * .28), hw * 2 + 2, 3);
    if (st.form !== 'pile') { g.fillStyle = light; g.beginPath(); g.ellipse(x - hw * .35, top + h * .3, hw * .45, h * .16, -.15, 0, TAU); g.fill(); }
    if (st.family === 'food' && st.bake > .35) {
      // the crust darkens toward the top, the scored cuts open pale
      g.fillStyle = mixHex(FOOD.baked, FOOD.crust, 1) + Math.round(clamp((st.bake - .35) / .65) * 140).toString(16).padStart(2, '0');
      g.beginPath(); g.ellipse(x, top + h * .15, hw * 1.1, h * .42, 0, 0, TAU); g.fill();
    }
    if (st.cuts > 0 && st.form !== 'pile') {
      const n = st.form === 'plate' ? 2 : 4;
      for (let i = 1; i <= n; i++) { const xx = x - hw + i * (hw * 2) / (n + 1); g.fillStyle = st.family === 'food' ? '#fff3d6' : tone(body, .5); g.fillRect(xx - .35, top - 1, .7, h + 2); }
    }
    if (st.glaze > 0) { g.fillStyle = acc; g.beginPath(); g.ellipse(x, top + .8, hw * .95, 2.2 * st.glaze, 0, 0, TAU); g.fill(); }
    g.restore();
    if (st.form === 'pile') {
      // flour with an egg yolk on top: raw ingredients
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x - 3.5 + i * 1.8, y - 1.6 - (i % 2) * 1.2, .35, 0, TAU); g.fillStyle = FOOD.flourShade; g.fill(); }
      g.beginPath(); g.ellipse(x + .4, top + 1.3, 2.3, 1.5, 0, 0, TAU); g.fillStyle = FOOD.yolk; g.fill(); ink(g, LW.fine * .8);
    }
    if (st.form === 'loaf' && st.family === 'food' && st.bake > .5 && !(st.cuts > 0)) {
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 3.6 - 1.2, top + 2.6); g.quadraticCurveTo(x + i * 3.6, top + 1.4, x + i * 3.6 + 1.3, top + 1.2); ink(g, LW.fine * 1.3, '#f6d9a0'); }
    }
    if (st.form === 'plate' && st.lid) { g.beginPath(); g.ellipse(x, top + h * .5, 2.6, h * .26, 0, 0, TAU); g.fillStyle = tone(body, -.3); g.fill(); }
    if (st.label > 0) drawLabel(g, x + hw * .15, y - h * .48, Math.min(hw * 1.2, 9) * st.label, Math.min(3.4, h * .5), acc);
    path(); ink(g);
    if (st.part > 0) drawPart(g, x, top, st.part, st.family);
    if (st.shine > 0) {
      for (const [dx, dy, r] of [[-hw * .5, -h * .7, 1.6], [hw * .55, -h * .35, 1.1]]) {
        const s = r * st.shine; g.beginPath(); g.moveTo(x + dx, y + dy - s); g.lineTo(x + dx + s * .25, y + dy - s * .25); g.lineTo(x + dx + s, y + dy); g.lineTo(x + dx + s * .25, y + dy + s * .25);
        g.lineTo(x + dx, y + dy + s); g.lineTo(x + dx - s * .25, y + dy + s * .25); g.lineTo(x + dx - s, y + dy); g.lineTo(x + dx - s * .25, y + dy - s * .25); g.closePath(); g.fillStyle = '#fff'; g.fill(); ink(g, LW.fine * .5);
      }
    }
  }
  if (st.tick > 0) drawTick(g, x + hw - .8, top - .4, 1.7, st.tick);
  g.restore();
}

export { disc };
