/**
 * pen-plotter lettering: an upright technical alphabet drawn as single pen strokes, our own.
 *
 * Every character is a list of strokes on a small grid: the baseline at 0, capitals, figures and
 * ascenders at 1, the x-height at .72, descenders to -.26 (y up). Bowls are true ellipse arcs, joins
 * are straight, and nothing is filled: the plotter follows these strokes one after the other, so a
 * word is written, not printed. `layout()` sets a text into lines at a cap height in millimetres
 * (y down, as on the sheet); `strokes()` turns a layout into pen strokes; `outlined()` draws bold
 * display lettering the plotter's way, as nested outlines round each letter (like contour lines)
 * with the stroke itself in the middle.
 *
 * Accented letters are their base letter and the mark (NFD), so é, ñ, č, å, ő, ą and ż work as well
 * as ä, ö, ü and ß; æ, œ, ø, ł and đ are built from two letters or a letter and a stroke. Latin only:
 * a character it does not know is drawn as a small box, never dropped. No font is involved.
 */
import { isolines, soften, simplify } from './plot.js';

// M x y: pen down at; L x y …: straight on; C x y …: a smooth curve through the points; A cx cy rx ry
// a0 a1: an elliptic arc (degrees, counter-clockwise positive), joined to the pen if it is down;
// D x y: a dot; ';' lifts the pen.
const SRC = {
  A: [.68, 'M 0 0 L .34 1 L .68 0 ; M .12 .32 L .56 .32'],
  B: [.64, 'M .07 0 L .07 1 L .32 1 A .32 .755 .245 .245 90 -90 L .07 .51 ; M .32 .51 L .35 .51 A .35 .255 .255 .255 90 -90 L .07 0'],
  C: [.66, 'A .38 .5 .33 .5 46 314'],
  D: [.68, 'M .07 0 L .07 1 L .27 1 A .27 .5 .37 .5 90 -90 L .07 0'],
  E: [.6, 'M .56 1 L .07 1 L .07 0 L .56 0 ; M .07 .52 L .46 .52'],
  F: [.58, 'M .56 1 L .07 1 L .07 0 ; M .07 .52 L .46 .52'],
  G: [.7, 'A .38 .5 .33 .5 46 360 L .43 .5'],
  H: [.66, 'M .07 0 L .07 1 ; M .59 0 L .59 1 ; M .07 .52 L .59 .52'],
  I: [.14, 'M .07 0 L .07 1'],
  J: [.5, 'M .43 1 L .43 .27 A .25 .27 .18 .27 0 -165'],
  K: [.62, 'M .07 0 L .07 1 ; M .58 1 L .07 .42 ; M .25 .625 L .6 0'],
  L: [.56, 'M .07 1 L .07 0 L .54 0'],
  M: [.8, 'M .07 0 L .07 1 L .4 .28 L .73 1 L .73 0'],
  N: [.66, 'M .07 0 L .07 1 L .59 0 L .59 1'],
  O: [.76, 'A .38 .5 .34 .5 90 450'],
  P: [.6, 'M .07 0 L .07 1 L .32 1 A .32 .74 .26 .26 90 -90 L .07 .48'],
  Q: [.76, 'A .38 .5 .34 .5 90 450 ; M .45 .22 L .72 -.06'],
  R: [.62, 'M .07 0 L .07 1 L .32 1 A .32 .74 .26 .26 90 -90 L .07 .48 ; M .31 .48 L .6 0'],
  S: [.6, 'A .3 .75 .25 .25 20 270 A .3 .255 .265 .255 90 -160'],
  T: [.62, 'M .02 1 L .6 1 ; M .31 1 L .31 0'],
  U: [.66, 'M .07 1 L .07 .32 A .33 .32 .26 .32 180 360 L .59 1'],
  V: [.66, 'M .01 1 L .33 0 L .65 1'],
  W: [.9, 'M .01 1 L .23 0 L .45 .78 L .67 0 L .89 1'],
  X: [.62, 'M .03 1 L .59 0 ; M .59 1 L .03 0'],
  Y: [.64, 'M .01 1 L .32 .48 L .63 1 ; M .32 .48 L .32 0'],
  Z: [.6, 'M .05 1 L .56 1 L .04 0 L .57 0'],
  a: [.62, 'A .3 .36 .25 .36 0 360 ; M .55 .72 L .55 0'],
  b: [.62, 'M .07 1 L .07 0 ; A .32 .36 .25 .36 180 540'],
  c: [.58, 'A .32 .36 .27 .36 48 312'],
  d: [.62, 'A .3 .36 .25 .36 0 360 ; M .55 1 L .55 0'],
  e: [.6, 'M .05 .37 L .57 .37 A .31 .36 .26 .36 0 318'],
  f: [.46, 'A .36 .84 .16 .16 55 180 L .2 0 ; M .03 .72 L .42 .72'],
  g: [.62, 'A .3 .36 .25 .36 0 360 ; M .55 .72 L .55 -.04 A .3 -.04 .25 .22 0 -155'],
  h: [.62, 'M .07 1 L .07 0 ; M .07 .42 A .31 .42 .24 .3 180 0 L .55 0'],
  i: [.16, 'M .08 .72 L .08 0 ; D .08 .93'],
  j: [.3, 'M .22 .72 L .22 -.08 A .06 -.08 .16 .18 0 -110 ; D .22 .93'],
  k: [.56, 'M .07 1 L .07 0 ; M .52 .72 L .07 .27 ; M .23 .43 L .55 0'],
  l: [.26, 'M .08 1 L .08 .12 A .2 .12 .12 .12 180 270'],
  m: [.9, 'M .07 .72 L .07 0 ; M .07 .44 A .255 .44 .185 .28 180 0 L .44 0 ; M .44 .44 A .625 .44 .185 .28 180 0 L .81 0'],
  n: [.62, 'M .07 .72 L .07 0 ; M .07 .42 A .31 .42 .24 .3 180 0 L .55 0'],
  o: [.62, 'A .31 .36 .26 .36 90 450'],
  p: [.62, 'M .07 .72 L .07 -.26 ; A .32 .36 .25 .36 180 540'],
  q: [.62, 'A .3 .36 .25 .36 0 360 ; M .55 .72 L .55 -.26'],
  r: [.42, 'M .07 .72 L .07 0 ; M .07 .38 A .32 .38 .25 .34 180 75'],
  s: [.52, 'A .26 .54 .19 .18 25 270 A .26 .18 .21 .18 90 -155'],
  t: [.44, 'M .19 .96 L .19 .12 A .31 .12 .12 .12 180 270 L .4 0 ; M .03 .72 L .4 .72'],
  u: [.62, 'M .07 .72 L .07 .3 A .31 .3 .24 .3 180 360 ; M .55 .72 L .55 0'],
  v: [.56, 'M .01 .72 L .28 0 L .55 .72'],
  w: [.82, 'M .01 .72 L .2 0 L .41 .6 L .62 0 L .81 .72'],
  x: [.56, 'M .04 .72 L .52 0 ; M .52 .72 L .04 0'],
  y: [.58, 'M .02 .72 L .3 .02 ; M .56 .72 L .2 -.26'],
  z: [.56, 'M .05 .72 L .51 .72 L .05 0 L .52 0'],
  'ß': [.62, 'M .07 0 L .07 .8 A .28 .8 .21 .2 180 0 L .27 .54 A .3 .27 .27 .27 96 -112'],
  'ı': [.16, 'M .08 .72 L .08 0'],
  0: [.6, 'A .3 .5 .26 .5 90 450'],
  1: [.44, 'M .08 .78 L .32 1 L .32 0'],
  2: [.6, 'A .29 .72 .25 .28 165 -28 L .05 0 L .57 0'],
  3: [.6, 'A .29 .76 .22 .24 155 -90 A .29 .26 .27 .26 90 -155'],
  4: [.62, 'M .45 0 L .45 1 L .03 .3 L .6 .3'],
  5: [.6, 'M .54 1 L .14 1 L .11 .58 A .31 .31 .26 .31 130 -150'],
  6: [.6, 'M .5 .93 C .38 1 .16 .97 .07 .66 .05 .3 A .3 .3 .25 .3 180 540'],
  7: [.58, 'M .04 1 L .56 1 L .2 0'],
  8: [.6, 'A .3 .76 .2 .24 -90 270 ; A .3 .26 .26 .26 90 450'],
  9: [.6, 'A .3 .7 .25 .3 0 360 C .54 .3 .43 .04 .22 0 .08 .07'],
  ' ': [.36, ''],
  '.': [.18, 'D .09 .02'],
  ',': [.2, 'D .1 .03 ; M .12 .03 L .05 -.16'],
  ':': [.18, 'D .09 .02 ; D .09 .6'],
  ';': [.2, 'D .1 .6 ; D .1 .03 ; M .12 .03 L .05 -.16'],
  '-': [.42, 'M .05 .4 L .37 .4'],
  '‐': [.42, 'M .05 .4 L .37 .4'],
  '–': [.6, 'M .05 .4 L .55 .4'],
  '—': [.96, 'M .05 .4 L .91 .4'],
  '+': [.58, 'M .05 .42 L .53 .42 ; M .29 .18 L .29 .66'],
  '±': [.58, 'M .05 .5 L .53 .5 ; M .29 .26 L .29 .74 ; M .05 .08 L .53 .08'],
  '=': [.58, 'M .06 .3 L .52 .3 ; M .06 .54 L .52 .54'],
  '%': [.76, 'A .19 .82 .12 .17 90 450 ; M .64 1 L .12 0 ; A .57 .18 .12 .17 90 450'],
  '/': [.5, 'M .46 1.04 L .04 -.06'],
  '(': [.36, 'A .46 .4 .34 .7 116 244'],
  ')': [.36, 'A -.1 .4 .34 .7 64 -64'],
  '[': [.34, 'M .28 1.04 L .09 1.04 L .09 -.2 L .28 -.2'],
  ']': [.34, 'M .06 1.04 L .25 1.04 L .25 -.2 L .06 -.2'],
  '|': [.18, 'M .09 1.04 L .09 -.2'],
  "'": [.16, 'M .08 1 L .08 .74'],
  '’': [.18, 'M .12 1 L .06 .76'],
  '‘': [.18, 'M .06 .76 L .12 1'],
  '"': [.34, 'M .09 1 L .09 .74 ; M .25 1 L .25 .74'],
  '„': [.34, 'M .12 .06 L .06 -.16 ; M .28 .06 L .22 -.16'],
  '“': [.34, 'M .06 .78 L .12 1 ; M .22 .78 L .28 1'],
  '”': [.34, 'M .12 1 L .06 .78 ; M .28 1 L .22 .78'],
  '«': [.5, 'M .26 .62 L .06 .38 L .26 .14 ; M .46 .62 L .26 .38 L .46 .14'],
  '»': [.5, 'M .06 .62 L .26 .38 L .06 .14 ; M .26 .62 L .46 .38 L .26 .14'],
  '!': [.18, 'M .09 1 L .09 .3 ; D .09 .02'],
  '?': [.54, 'A .27 .76 .22 .22 160 -50 L .27 .36 L .27 .26 ; D .27 .02'],
  '°': [.3, 'A .15 .86 .1 .13 90 450'],
  '·': [.18, 'D .09 .42'],
  '•': [.3, 'A .15 .42 .08 .08 90 450 ; A .15 .42 .03 .03 90 450'],
  '×': [.5, 'M .07 .2 L .43 .6 ; M .43 .2 L .07 .6'],
  '*': [.4, 'M .2 1 L .2 .56 ; M .01 .9 L .39 .66 ; M .39 .9 L .01 .66'],
  '<': [.56, 'M .5 .68 L .06 .42 L .5 .16'],
  '>': [.56, 'M .06 .68 L .5 .42 L .06 .16'],
  '#': [.64, 'M .24 .92 L .18 .08 ; M .48 .92 L .42 .08 ; M .06 .66 L .6 .66 ; M .04 .34 L .58 .34'],
  '€': [.72, 'A .43 .5 .3 .5 50 310 ; M .02 .6 L .46 .6 ; M .02 .4 L .46 .4'],
  '$': [.6, 'A .3 .75 .25 .25 20 270 A .3 .255 .265 .255 90 -160 ; M .3 1.1 L .3 -.1'],
  '&': [.7, 'M .66 0 L .22 .58 C .14 .72 .16 .92 .29 .97 .4 .88 .38 .72 .26 .6 .1 .45 .06 .22 .18 .05 .38 .01 .55 .12 .64 .36'],
  '_': [.6, 'M 0 -.14 L .6 -.14'],
  '²': [.4, 'A .2 .86 .13 .14 165 -28 L .07 .6 L .34 .6'],
  '³': [.4, 'A .2 .9 .11 .1 155 -90 A .2 .69 .13 .11 90 -155'],
};

// Marks over (and under) a letter, centred on it: from the decomposed character (NFD).
const MARKS = {
  '̈': 'D -.12 0 ; D .12 0',             // diaeresis
  '́': 'M -.05 -.02 L .09 .17',            // acute
  '̀': 'M -.09 .17 L .05 -.02',            // grave
  '̂': 'M -.13 -.02 L 0 .15 L .13 -.02',  // circumflex
  '̌': 'M -.13 .15 L 0 -.02 L .13 .15',   // caron
  '̃': 'M -.16 0 C -.08 .1 .08 -.04 .16 .06', // tilde
  '̊': 'A 0 .07 .07 .08 90 450',          // ring
  '̄': 'M -.13 .04 L .13 .04',            // macron
  '̧': 'M 0 0 L .05 -.1 L -.05 -.2',      // cedilla, under
  '̨': 'M .12 0 C .04 -.09 .07 -.18 .17 -.18', // ogonek, under
  '̆': 'A 0 .1 .11 .1 200 340',          // breve
  '̇': 'D 0 .03',                          // dot above
  '̋': 'M -.13 -.02 L -.05 .17 ; M .04 -.02 L .12 .17', // double acute
};
const UNDER = new Set(['̧', '̨']);
// letters drawn as two others run together (the second shifted by the first's width plus k)
const JOIN = { 'æ': ['a', 'e', -.1], 'Æ': ['A', 'E', -.26], 'œ': ['o', 'e', -.1], 'Œ': ['O', 'E', -.3] };
// letters drawn as another with a stroke across
const CROSS = {
  'ø': ['o', 'M .07 -.05 L .55 .77'], 'Ø': ['O', 'M .1 -.05 L .66 1.05'],
  'ł': ['l', 'M -.04 .42 L .22 .6'], 'Ł': ['L', 'M -.02 .4 L .26 .6'],
  'đ': ['d', 'M .36 .86 L .66 .86'], 'Đ': ['D', 'M -.03 .5 L .24 .5'], 'ħ': ['h', 'M -.02 .86 L .3 .86'],
};

const D2R = Math.PI / 180;
function arc(out, cx, cy, rx, ry, a0, a1) {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 7));
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D2R; out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
}
// a Catmull-Rom curve through the points, from the first
function curve(out, pts) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
}
/** Strokes (arrays of [x, y], y up) from the little path language above. */
export function parse(src, dx = 0, dy = 0) {
  const out = []; let cur = null;
  const tok = src.replace(/;/g, ' ; ').trim().split(/\s+/).filter(Boolean);
  let i = 0;
  const num = () => parseFloat(tok[i++]);
  const end = () => { if (cur && cur.length > 1) out.push(cur); cur = null; };
  while (i < tok.length) {
    const c = tok[i++];
    if (c === ';') end();
    else if (c === 'M') { end(); cur = [[num() + dx, num() + dy]]; }
    else if (c === 'L') { while (i < tok.length && !/^[A-Z;]$/.test(tok[i])) cur.push([num() + dx, num() + dy]); }
    else if (c === 'C') { const pts = [cur[cur.length - 1]]; while (i < tok.length && !/^[A-Z;]$/.test(tok[i])) pts.push([num() + dx, num() + dy]); curve(cur, pts); }
    else if (c === 'A') { const [cx, cy, rx, ry, a0, a1] = [num() + dx, num() + dy, num(), num(), num(), num()]; const pts = []; arc(pts, cx, cy, rx, ry, a0, a1); if (cur) cur.push(...pts); else cur = pts; }
    else if (c === 'D') { end(); const x = num() + dx, y = num() + dy, pts = []; arc(pts, x, y, .035, .035, 0, 360); out.push(pts); }
  }
  end();
  return out;
}

const cache = new Map();
/** A character as {w, strokes} in em units (cap height 1, y up). */
// spaces: the word space, the no-break space, the thin and narrow no-break spaces ("33 %"), the
// figure space; each is its advance in em, tracking included
const GAP = { ' ': .36, '\u00a0': .36, '\u2009': .2, '\u202f': .2, '\u2007': .6 };

export function glyph(ch) {
  if (cache.has(ch)) return cache.get(ch);
  let g;
  if (GAP[ch] !== undefined) g = { w: GAP[ch] - TRACK, strokes: [] };
  else if (SRC[ch]) g = { w: SRC[ch][0], strokes: parse(SRC[ch][1]) };
  else {
    const [base, ...marks] = ch.normalize('NFD');
    const b = base === 'i' || base === 'j' ? (base === 'i' ? SRC['ı'] : [.3, 'M .22 .72 L .22 -.08 A .06 -.08 .16 .18 0 -110']) : SRC[base];
    if (b && marks.length && marks.every(m => MARKS[m])) {
      const cap = /[A-Z0-9]/.test(base), strokes = parse(b[1]);
      const cx = base === 'i' ? .08 : base === 'j' ? .22 : b[0] / 2;
      marks.forEach(m => strokes.push(...parse(MARKS[m], cx, UNDER.has(m) ? 0 : cap ? 1.14 : .86)));
      g = { w: b[0], strokes };
    } else if (JOIN[ch]) {
      const [a, b2, k] = JOIN[ch], ga = glyph(a), gb = glyph(b2), dx = ga.w + k;
      g = { w: dx + gb.w, strokes: [...ga.strokes, ...gb.strokes.map(st => st.map(([x, y]) => [x + dx, y]))] };
    } else if (CROSS[ch]) g = { w: glyph(CROSS[ch][0]).w, strokes: [...glyph(CROSS[ch][0]).strokes, ...parse(CROSS[ch][1])] };
    else if (ch === 'ẞ') g = { w: .62, strokes: parse('M .07 0 L .07 .78 A .29 .78 .22 .22 180 0 L .32 .54 A .33 .27 .27 .27 96 -112') };
    else g = { w: .5, strokes: parse('M .06 0 L .06 .72 L .44 .72 L .44 0 L .06 0') };
  }
  cache.set(ch, g);
  return g;
}

export const TRACK = .1, SPACE = .36;
/** Width of a string in em (cap heights). */
export function measure(str) {
  let w = 0;
  for (const ch of str) w += glyph(ch).w + TRACK;
  return Math.max(0, w - TRACK);
}

/** Words of a text with their marking: "*word*" is the accent. Punctuation stays with its word. */
export function words(text) {
  const out = [];
  String(text ?? '').split(/(\*[^*]+\*)/).forEach(part => {
    const em = /^\*[^*]+\*$/.test(part), body = em ? part.slice(1, -1) : part;
    body.split(/[ \t\r\n]+/).forEach((w, i) => {
      if (!w) return;
      // punctuation glued to a marked word ("*Tanz*,") joins it on its line, in the plain pen
      if (!em && i === 0 && out.length && !/^[ \t\r\n]/.test(body)) { out[out.length - 1].tail = (out[out.length - 1].tail || '') + w; return; }
      out.push({ text: w, em });
    });
  });
  return out;
}

/**
 * Sets a text into lines: size is the cap height in mm, width the measure in mm. Shrinks to min until
 * it fits in `lines`. Returns {lines: [{y, w, words: [{text, em, tail, x, w}]}], size, w, h}; y are
 * baselines in mm from the top of the block, x from its left.
 */
export function layout(text, { size, min = size * .6, width, lines = 3, leading = 1.5, align = 'left', balance = true }) {
  const W = words(text);
  // lines from break points: words [b[i], b[i + 1]) on line i
  const set = (s, br) => br.slice(0, -1).map((a, i) => {
    const line = { w: 0, words: [] };
    for (const w of W.slice(a, br[i + 1])) {
      const ww = measure(w.text + (w.tail || '')) * s, x = line.words.length ? line.w + SPACE * s : 0;
      line.words.push({ ...w, x, w: ww }); line.w = x + ww;
    }
    return line;
  });
  // first fit: as many words on each line as it takes
  const greedy = (s) => {
    const br = [0]; let lw = -1;
    W.forEach((w, i) => {
      const ww = measure(w.text + (w.tail || '')) * s;
      if (lw >= 0 && lw + SPACE * s + ww > width) { br.push(i); lw = ww; } else lw = lw < 0 ? ww : lw + SPACE * s + ww;
    });
    br.push(W.length);
    return br;
  };
  // balanced: the same number of lines, as even as they can be (least squared slack), so that a
  // heading does not leave one word alone on a line
  const even = (s, k) => {
    const n = W.length, ws = W.map(w => measure(w.text + (w.tail || '')) * s);
    const span = (a, b) => ws.slice(a, b).reduce((t, x) => t + x, 0) + SPACE * s * (b - a - 1);
    let prev = [0, ...Array(n).fill(Infinity)];
    const from = [];
    for (let l = 1; l <= k; l++) {
      const cur = Array(n + 1).fill(Infinity), arg = Array(n + 1).fill(-1);
      for (let b = 1; b <= n; b++) for (let a = l - 1; a < b; a++) {
        const lw = span(a, b);
        if (prev[a] === Infinity || lw > width + 1e-6) continue;
        const c = prev[a] + (width - lw) ** 2;
        if (c < cur[b]) { cur[b] = c; arg[b] = a; }
      }
      prev = cur; from.push(arg);
    }
    if (prev[n] === Infinity) return null;
    const br = [n]; for (let l = k; l > 0; l--) br.unshift(from[l - 1][br[0]]);
    return br;
  };
  for (let s = size; ; s = Math.max(min, s * .94)) {
    let br = greedy(s);
    if (br.length - 1 <= lines || s <= min) {
      if (balance && br.length > 2) br = even(s, br.length - 1) || br;
      const out = set(s, br);
      out.forEach((l, i) => {
        l.y = s + i * s * leading;
        const dx = align === 'center' ? (width - l.w) / 2 : align === 'right' ? width - l.w : 0;
        l.words.forEach(w => { w.x += dx; }); l.x = dx;
      });
      return { lines: out, size: s, w: Math.max(0, ...out.map(l => l.w)), h: out.length ? s + (out.length - 1) * s * leading : 0, leading };
    }
  }
}

/** One string as glyphs [{x0, x1, strokes: [[x, y], …]}] in mm (y down), its baseline at y. */
export function glyphs(str, x, y, size) {
  const out = [];
  let cx = x;
  for (const ch of str) {
    const g = glyph(ch);
    if (!g.strokes.length) { cx += (g.w + TRACK) * size; continue; }
    out.push({ x0: cx, x1: cx + g.w * size, strokes: g.strokes.map(s => s.map(([gx, gy]) => [cx + gx * size, y - gy * size])) });
    cx += (g.w + TRACK) * size;
  }
  return out;
}
/** One string as strokes [[x, y], …] in mm (y down), its baseline at y. */
export const textStrokes = (str, x, y, size) => glyphs(str, x, y, size).flatMap(g => g.strokes);

/**
 * A layout as strokes, placed with its top-left at (x, y): [{em, pts}] in writing order. Marked words
 * come with em: true (the scene gives them the accent pen); their punctuation does not.
 */
export function strokes(L, x, y) {
  const out = [];
  for (const l of L.lines) for (const w of l.words) {
    textStrokes(w.text, x + w.x, y + l.y, L.size).forEach(pts => out.push({ em: w.em, pts }));
    if (w.tail) textStrokes(w.tail, x + w.x + (measure(w.text) + TRACK) * L.size, y + l.y, L.size).forEach(pts => out.push({ em: false, pts }));
  }
  return out;
}

/** The boxes of a layout's words in mm, [{x, y, w, h, em}], for halos and actors. */
export function boxes(L, x, y) {
  const out = [];
  for (const l of L.lines) for (const w of l.words) out.push({ x: x + w.x, y: y + l.y - L.size * 1.05, w: w.w, h: L.size * 1.35, em: w.em });
  return out;
}

/**
 * Bold display lettering, drawn as nested outlines: each letter's stroke is `weight` cap heights
 * thick; the plotter draws its outline, then outlines inside it every `gap` mm, then the middle
 * line, so the letter fills with lines like a hill on a contour map. Returns [{em, rings: [[[x, y],
 * …], …]}] per word, outermost first, in mm with the layout's top-left at (x, y). res: px per mm of
 * the masks it traces.
 */
export function outlined(L, x, y, { weight = .16, gap = 1.1, res = 7 } = {}) {
  const out = [];
  const W = weight * L.size;
  for (const l of L.lines) for (const w of l.words) {
    const G = glyphs(w.text + (w.tail || ''), x + w.x, y + l.y, L.size), segs = G.flatMap(g => g.strokes);
    const bx = x + w.x - W, by = y + l.y - L.size * 1.25 - W, bw = w.w + 2 * W, bh = L.size * 1.6 + 2 * W;
    const cw = Math.ceil(bw * res), ch = Math.ceil(bh * res);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const per = G.map(() => []);
    const home = r => { // the glyph a ring belongs to: the one its middle lies over
      let x0 = Infinity, x1 = -Infinity;
      for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); }
      const m = (x0 + x1) / 2; let best = 0, bd = Infinity;
      G.forEach((q, i) => { const d = m < q.x0 ? q.x0 - m : m > q.x1 ? m - q.x1 : 0; if (d < bd) { bd = d; best = i; } });
      return best;
    };
    // widths from the full stroke inwards: the outline, then one every gap, down to a thin core
    for (let k = 0; W - 2 * k * gap > gap * .9; k++) {
      const lw = W - 2 * k * gap;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch);
      g.setTransform(res, 0, 0, res, -bx * res, -by * res);
      g.strokeStyle = '#fff'; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const s of segs) { g.beginPath(); s.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
      const img = g.getImageData(0, 0, cw, ch).data, grid = new Float32Array(cw * ch);
      for (let i = 0; i < cw * ch; i++) grid[i] = img[i * 4] / 255;
      isolines({ grid, nx: cw, ny: ch, cell: 1 / res, box: { x: bx, y: by } }, .5)
        .forEach(r => { const s = simplify(soften(r, 1), .04); if (s.length >= 8) per[home(s)].push(s); });
    }
    // the middle of each letter: its own strokes
    G.forEach((q, i) => q.strokes.forEach(s => per[i].push(s.flat())));
    out.push({ em: w.em, rings: per.flat() });
  }
  return out;
}
