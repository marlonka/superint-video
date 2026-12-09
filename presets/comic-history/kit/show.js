/**
 * What every comic-history block shares: the stage (picture and lettering), the props every
 * block takes (the map, who plays whom, the exit), the cast acting on twos as cut-outs do, the
 * map laid out for a block, the way words are fitted into the bubble, card or tag drawn for
 * them and written on as they are said, and the torn sheets that wipe the picture away.
 */
import { stage, wipeOf, uncovered, at, clamp, held, E, PAL, sideColour, cached } from './craft.js';
import { setLines, setDisplay } from './letter.js';
import { CAST, buildOf, HATS, heightOf, hatHeight, faceOf } from './cast.js';
import { perform } from './rig.js';
import { find, mapOf } from './geo.js';
import { bubble, dateCard, tailEnd } from './world.js';

/** The stage of a block: `cv` the picture, `type` the lettering. */
export function filmOf($, { width: W, height: H }, seed) {
  return stage($('cv'), { width: W, height: H, seed, type: $('type') });
}

export const OUT = { type: 'number', default: 0, min: 0, label: 'Exit at (s, 0 = hold to the cut): torn sheets wipe the picture away' };
export const MAP = { type: 'text', default: 'Skandinavien', label: 'The map: a view (Europa, Skandinavien, Mitteleuropa, Balkan, Mittelmeer, Nahost, Afrika, Asien, Amerika, Welt …), countries to frame ("Dänemark, Schweden") or "lon0, lat0, lon1, lat1"' };
export const ROLES = {
  type: 'text', default: 'Dänemark+Norwegen: hugo, crown, red; Schweden: ida, crown, blue',
  label: 'Who plays whom, separated by ";": countries (+ joins) : the puppet (hugo, ida), the hat (crown, bicorne, tophat, kepi, cap, none) and the side colour (red, blue, green, gold, purple, orange, slate, teal, pink, brown)',
};
export const LANG = () => (document.documentElement.lang || 'de');

const FALLBACK = [{ who: 'hugo', hat: 'crown', coat: PAL.red }, { who: 'ida', hat: 'crown', coat: PAL.blue }];
/**
 * Reads the roles: which countries take which side colour, and the players (who, hat, coat,
 * countries), always two of them, in the order given. `big` lists every country of the story.
 */
export function rolesOf(text) {
  return cached(`roles:${text}`, () => {
    const colours = new Map(), players = [], big = [];
    const order = ['red', 'blue', 'green', 'gold', 'purple', 'orange'];
    String(text ?? '').split(';').map(s => s.trim()).filter(Boolean).forEach((part, i) => {
      const [lhs, rhs = ''] = part.split(':');
      const cs = lhs.split('+').map(s => find(s)).filter(Boolean);
      let who = '', hat = '', col = '';
      for (const t of rhs.split(/[,\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean)) {
        if (CAST[t]) who = t; else if (HATS.includes(t)) hat = t; else if (sideColour(t)) col = sideColour(t);
      }
      col ||= PAL[order[i % order.length]];
      for (const c of cs) { colours.set(c, col); big.push(c); }
      if (who && !players.some(p => p.who === who)) players.push({ who, hat: hat || 'none', coat: col, cs, name: lhs.trim() });
    });
    for (const f of FALLBACK) if (players.length < 2 && !players.some(p => p.who === f.who)) players.push({ ...f, cs: [], name: '' });
    return { colourOf: c => colours.get(c) || null, players, big };
  });
}
/** The player a prop names (a puppet's name or a country of its part), or the first. */
export function playerOf(R, v, fallback = 0) {
  const s = String(v ?? '').trim().toLowerCase();
  const byWho = R.players.find(p => p.who === s);
  if (byWho) return byWho;
  const c = find(s);
  if (c) { const byLand = R.players.find(p => p.cs.includes(c)); if (byLand) return byLand; }
  return R.players[fallback] || R.players[0];
}

/** The map of a block for its view prop, fitted into `fit` ([x, y, w, h] px; cached). */
export function mapFor(view, S, fit) {
  return cached(`map:${view}:${S.W}x${S.H}:${fit.map(v => Math.round(v)).join(',')}`, () => mapOf(view, S.W, S.H, { fit }));
}

/**
 * Acts a script (see perform() in rig.js) for a member of the cast in their build and resting
 * pose, on twos as cut-outs are shot: 12 drawings a second, a beat moving in over two drawings.
 */
export const act = (who, script, time) => perform({
  ...script,
  pose: { ...(CAST[who]?.pose || {}), ...(script.pose || {}) },
  beats: (script.beats || []).map(b => ({ in: 0.17, out: 0.17, ...(b.do === 'point' ? { tip: tipLength(who) } : {}), ...b })),
}, time, buildOf(who), { fps: 12 });
/** How far a pointing finger reaches past the wrist (units). */
export const tipLength = who => (CAST[who]?.build.hand || 6) * 1.48;

/**
 * The room a member of the cast takes standing with the feet at (x, y) px, `k` px a unit, hat
 * and all: [x, y, w, h] px, for keeping the names on the map and the stamps clear of them.
 */
export function standBox(who, hat, x, y, k) {
  const h = (heightOf(who) + hatHeight(hat) + 2) * k, w = (2 * (CAST[who]?.head.rx || 16) + 4) * k;
  return [x - w / 2, y - h, w, h];
}

/** Where a member of the cast's face is at rest (see faceOf() in cast.js): to set a bubble by, which stays put while the speaker acts. */
export function restFace(who, hat, x, y, k, flip = 1) {
  return faceOf(act(who, { seed: 'rest', beats: [] }, 0), who, { x, y, k, flip, hat });
}

/**
 * A paper piece put down at `at`, the way a cut-out is laid under the camera, on twos: nothing,
 * one drawing a little big and turned (still in the hand), then down. Returns the scale (0
 * before), a turn and `k` 0..1.
 */
export function laid(time, at0, { over = 1.08, turn = 0.03 } = {}) {
  const t = held(time, 12) - at0;
  if (t < 0) return { s: 0, r: 0, k: 0 };
  if (t < 0.084) return { s: over, r: turn, k: 0.5 };
  if (t < 0.168) return { s: 1 + (over - 1) * 0.3, r: turn * 0.3, k: 0.85 };
  return { s: 1, r: 0, k: 1 };
}
/** A slide across the table from offset 1 to 0 over `dur` from `at`, on twos, eased out. */
export function slide(time, at0, dur = 0.42) {
  const t = held(time, 12) - at0;
  if (t < 0) return 1;
  if (t >= dur) return 0;
  return 1 - E.outCubic(t / dur);
}

/**
 * Fits `text` into a box [x, y, w, h] (px) in `el`: the largest size up to `size` at which it
 * fits in at most `lines` lines and the box's height. Centred, or from the top left with `left`.
 * Returns the text's box [x, y, w, h, size].
 */
export function fitBox(el, text, [x, y, w, h], { size, lines = 3, weight = 700, lh = 1.1, display = false, min = size * 0.42, upper = false, spans = false, letters = false, left = false }) {
  let s = size, r;
  for (let i = 0; i < 12; i++) {
    r = display ? setDisplay(el, text, { size: s, width: w, lines, lh, min: Math.min(min, s), upper, weight, spans, letters }) : setLines(el, text, { size: s, width: w, lines, lh, weight, min: Math.min(min, s), upper, spans });
    if (r.h <= h || s <= min) break;
    s = Math.max(min, s * Math.min(0.95, Math.sqrt(h / r.h)));
  }
  const tw = Math.min(w, r.w * 1.03);
  const bx = left ? x : x + (w - tw) / 2, by = left ? y : y + (h - r.h) / 2;
  at(el, bx, by, tw);
  el.style.height = '';
  return [bx, by, tw, r.h, r.size];
}

/** Moves, turns and scales a lettering element with what it is printed on (about a point inside it). */
export function ride(el, dx, dy, k = 1, rot = 0, ox = '50%', oy = '50%') {
  el.style.transformOrigin = `${ox} ${oy}`;
  el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(4)}rad) scale(${Math.max(0, k).toFixed(3)})`;
  el.style.visibility = k > 0.02 ? 'visible' : 'hidden';
}

/**
 * Lets the words set in `el` appear as they are said: from `at`, `cps` letters a second, each
 * word there once its first letter is due, on twos. Returns 1 when all is there.
 */
export function writeOn(el, time, at0, cps = 15) {
  const words = [...el.querySelectorAll('.word')];
  const t = (held(time, 12) - at0) * cps;
  let n = 0, total = 0;
  for (const w of words) total += w.textContent.length + 1;
  for (const w of words) {
    w.style.visibility = t >= n ? 'visible' : 'hidden';
    n += w.textContent.length + 1;
  }
  return clamp(t / Math.max(1, total));
}

/**
 * The exit: torn sheets slide over the picture from `out`; null before. The lettering is clipped
 * to what is still uncovered, so no word floats over the sheets.
 */
export function exitWipe(S, time, out, cols = null) {
  const w = wipeOf(S, time, { out, cols });
  if (S.type) S.type.style.clipPath = w ? uncovered(S, w) : 'none';
  return w;
}
/** Hides the lettering once the wipe has covered the picture. */
export function lettering($, time, out) { $('type').style.visibility = out > 0 && time >= out + 0.8 ? 'hidden' : 'visible'; }

/**
 * A line said in a bubble: the text is fitted into `max` ([x, y, w, h] px, padded), the bubble cut
 * round it and set against the box's `align` corner ('br', 'bl', 'tr', 'tl' or 'c'), its tail to
 * `mouth`: a point [x, y] px, or the speaker's face from faceOf() (the tail then stops short of
 * the head and hat); null for none. It pops out of its tail at `at` - 0.17 s and the words come
 * as they are said at `cps`. Returns the bubble's box.
 */
export function speak(g, S, el, text, time, { max, align = 'c', mouth = null, at: at0 = 0, cps = 14, size, lines = 3, seed = 'say', shout = false }) {
  const box = sayBox(S, el, text, { max, align, size, lines });
  const pop = laid(time, at0 - 0.17, { over: 1.1, turn: 0 });
  if (pop.s <= 0) { el.style.visibility = 'hidden'; return box; }
  bubble(g, S, box, mouth, { seed, grow: pop.s, shout });
  el.style.visibility = 'visible';
  writeOn(el, time, at0, cps);
  return box;
}

/** The room a bubble round `box` takes with its tail to `tail` (a point or a face): two boxes, px. */
export function bubbleRoom(S, box, tail) {
  const { u } = S, [x, y, w, h] = box, [tx, ty] = tailEnd(box, tail, u), cx = x + w / 2, cy = y + h / 2;
  return [box, [Math.min(cx, tx) - 2 * u, Math.min(cy, ty) - 2 * u, Math.abs(tx - cx) + 4 * u, Math.abs(ty - cy) + 4 * u]];
}

/** The box [x, y, w, h] px of the bubble speak() cuts for `text` (it sets the words in `el`). */
export function sayBox(S, el, text, { max, align = 'c', size, lines = 3 }) {
  const { u } = S, px = 2.2 * u, py = 1.7 * u;
  const [mx, my, mw, mh] = max;
  const tb = fitBox(el, text, [mx + px, my + py, mw - 2 * px, mh - 2 * py], { size, lines, weight: 700, upper: true, spans: true });
  const bw = tb[2] + 2 * px, bh = tb[3] + 2 * py;
  const bx = align.includes('r') ? mx + mw - bw : align.includes('l') ? mx : mx + (mw - bw) / 2;
  const by = align.includes('b') ? my + mh - bh : align.includes('t') ? my : my + (mh - bh) / 2;
  el.style.left = `${(bx + px).toFixed(1)}px`; el.style.top = `${(by + py).toFixed(1)}px`;
  return [bx, by, bw, bh];
}

/** A date on a small card of cream stock with a double rule, taped at its corners. */
export function dateTag(g, S, el, text, box, { rot = -0.02, seed = 'date' } = {}) {
  if (!text) { el.style.visibility = 'hidden'; return null; }
  const { u } = S, [x, y, w, h] = box;
  dateCard(g, S, box, { rot, seed });
  const b = fitBox(el, text, [x + 1.8 * u, y + 1.5 * u, w - 3.6 * u, h - 3 * u], { size: h * 0.58, lines: 2, weight: 900, display: true, lh: 0.95 });
  ride(el, 0, 0, 1, rot, `${(x + w / 2 - b[0]).toFixed(1)}px`, `${(y + h / 2 - b[1]).toFixed(1)}px`);
  return box;
}
