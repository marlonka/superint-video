/**
 * oscilloscope: the beam's own lettering. A single-stroke technical hand made for this preset:
 * monoline capitals, lower case, figures and signs built from straight strokes and circular
 * arcs on a small grid, the way a vector display or an engraving pen writes. No font file is
 * involved; the letters are this file.
 *
 * Units: the baseline at 0, the x-height at 0.7, capitals and figures at 1, descenders to -0.28
 * (y up). Each glyph is an advance width and a path in a small language:
 *   M x y              pen down at a point (a new stroke)
 *   L x y …            straight on
 *   A cx cy rx ry a b  an elliptical arc from angle a to b in degrees (counter-clockwise when
 *                      b > a), joined to the pen if it is down
 *   Q cx cy x y        a quadratic curve
 *   D x y              a dot (the beam rests a moment)
 *   ;                  pen up
 * Accented letters are composed from the base letter and the mark (NFD), so ä, é, ñ, č, å work
 * from one table. A character the hand does not know is written as a small box, never dropped.
 *
 * `setText()` sets a text into lines at the largest size that fits (with *accent* words slanted),
 * and returns strokes in writing order with each letter's index, so the beam can write a line
 * letter by letter (`written()`).
 */

const SRC = {
  // lower case
  a: [0.76, 'A .36 .35 .29 .35 0 360 ; M .65 .7 L .65 0'],
  b: [0.76, 'M .09 1 L .09 0 ; A .39 .35 .3 .35 180 540'],
  c: [0.7, 'A .38 .35 .3 .35 42 318'],
  d: [0.76, 'A .37 .35 .3 .35 0 360 ; M .67 1 L .67 0'],
  e: [0.74, 'M .08 .36 L .66 .36 A .37 .35 .29 .35 2 318'],
  f: [0.5, 'A .44 .8 .2 .2 62 180 L .24 0 ; M .05 .68 L .44 .68'],
  g: [0.76, 'A .37 .37 .3 .33 0 360 ; M .67 .7 L .67 -.04 A .38 -.04 .29 .24 0 -155'],
  h: [0.76, 'M .09 1 L .09 0 ; M .09 .42 A .38 .42 .29 .28 180 0 L .67 0'],
  i: [0.28, 'M .14 .7 L .14 0 ; D .14 .93'],
  j: [0.32, 'M .2 .7 L .2 -.1 A .03 -.1 .17 .18 0 -115 ; D .2 .93'],
  k: [0.68, 'M .09 1 L .09 0 ; M .6 .7 L .09 .25 ; M .28 .42 L .64 0'],
  l: [0.34, 'M .11 1 L .11 .15 A .26 .15 .15 .15 180 270'],
  m: [1.06, 'M .09 .7 L .09 0 ; M .09 .44 A .31 .44 .22 .26 180 0 L .53 0 ; M .53 .44 A .75 .44 .22 .26 180 0 L .97 0'],
  n: [0.76, 'M .09 .7 L .09 0 ; M .09 .42 A .38 .42 .29 .28 180 0 L .67 0'],
  o: [0.76, 'A .38 .35 .3 .35 90 450'],
  p: [0.76, 'M .09 .7 L .09 -.28 ; A .39 .35 .3 .35 180 540'],
  q: [0.76, 'A .37 .35 .3 .35 0 360 ; M .67 .7 L .67 -.28'],
  r: [0.52, 'M .09 .7 L .09 0 ; M .09 .4 A .35 .4 .26 .3 180 72'],
  s: [0.66, 'A .33 .52 .22 .18 28 270 A .33 .175 .245 .175 90 -152'],
  t: [0.54, 'M .24 .96 L .24 .15 A .39 .15 .15 .15 180 270 ; M .04 .7 L .48 .7'],
  u: [0.76, 'M .09 .7 L .09 .29 A .38 .29 .29 .29 180 360 ; M .67 .7 L .67 0'],
  v: [0.7, 'M .04 .7 L .35 0 L .66 .7'],
  w: [1.0, 'M .04 .7 L .27 0 L .5 .58 L .73 0 L .96 .7'],
  x: [0.68, 'M .07 .7 L .61 0 ; M .61 .7 L .07 0'],
  y: [0.72, 'M .04 .7 L .37 .02 ; M .68 .7 L .24 -.28'],
  z: [0.68, 'M .07 .7 L .61 .7 L .07 0 L .63 0'],
  'ß': [0.76, 'M .09 0 L .09 .76 A .32 .76 .23 .24 180 -62 A .39 .27 .27 .27 88 -152'],
  'ø': [0.76, 'A .38 .35 .3 .35 90 450 ; M .1 -.04 L .66 .74'],
  'æ': [1.14, 'A .34 .35 .27 .35 0 360 ; M .61 .7 L .61 0 ; M .61 .36 L 1.06 .36 A .79 .35 .27 .35 2 318'],
  'œ': [1.2, 'A .34 .35 .27 .35 90 450 ; M .61 .36 L 1.12 .36 A .86 .35 .26 .35 2 318'],
  'ł': [0.4, 'M .17 1 L .17 .15 A .32 .15 .15 .15 180 270 ; M .03 .44 L .33 .62'],
  'ð': [0.74, 'A .37 .33 .29 .33 0 360 ; M .66 .4 Q .62 .86 .3 1 ; M .24 .78 L .58 .96'],
  'þ': [0.76, 'M .09 1 L .09 -.28 ; A .39 .35 .3 .35 180 540'],
  'ı': [0.28, 'M .14 .7 L .14 0'],
  // capitals
  A: [0.82, 'M .04 0 L .41 1 L .78 0 ; M .17 .34 L .65 .34'],
  B: [0.82, 'M .1 0 L .1 1 L .44 1 A .44 .76 .24 .24 90 -90 L .1 .52 ; M .44 .52 L .48 .52 A .48 .26 .26 .26 90 -90 L .1 0'],
  C: [0.9, 'A .5 .5 .42 .5 48 312'],
  D: [0.92, 'M .1 0 L .1 1 L .38 1 A .38 .5 .44 .5 90 -90 L .1 0'],
  E: [0.78, 'M .71 1 L .1 1 L .1 0 L .72 0 ; M .1 .52 L .6 .52'],
  F: [0.74, 'M .7 1 L .1 1 L .1 0 ; M .1 .52 L .58 .52'],
  G: [0.98, 'A .5 .5 .42 .5 48 360 L .58 .5'],
  H: [0.88, 'M .1 1 L .1 0 ; M .78 1 L .78 0 ; M .1 .52 L .78 .52'],
  I: [0.26, 'M .13 1 L .13 0'],
  J: [0.66, 'M .56 1 L .56 .3 A .32 .3 .24 .3 0 -180'],
  K: [0.78, 'M .1 1 L .1 0 ; M .72 1 L .1 .38 ; M .31 .59 L .74 0'],
  L: [0.7, 'M .1 1 L .1 0 L .66 0'],
  M: [0.98, 'M .09 0 L .09 1 L .49 .3 L .89 1 L .89 0'],
  N: [0.88, 'M .1 0 L .1 1 L .78 0 L .78 1'],
  O: [1.0, 'A .5 .5 .43 .5 90 450'],
  P: [0.8, 'M .1 0 L .1 1 L .46 1 A .46 .74 .26 .26 90 -90 L .1 .48'],
  Q: [1.0, 'A .5 .5 .43 .5 90 450 ; M .6 .24 L .92 -.06'],
  R: [0.82, 'M .1 0 L .1 1 L .46 1 A .46 .74 .26 .26 90 -90 L .1 .48 ; M .42 .48 L .76 0'],
  S: [0.84, 'A .42 .75 .3 .25 30 270 A .42 .25 .33 .25 90 -150'],
  T: [0.8, 'M .04 1 L .76 1 ; M .4 1 L .4 0'],
  U: [0.88, 'M .1 1 L .1 .34 A .44 .34 .34 .34 180 360 L .78 1'],
  V: [0.84, 'M .04 1 L .42 0 L .8 1'],
  W: [1.16, 'M .04 1 L .31 0 L .58 .74 L .85 0 L 1.12 1'],
  X: [0.8, 'M .06 1 L .74 0 ; M .74 1 L .06 0'],
  Y: [0.8, 'M .04 1 L .4 .48 L .76 1 ; M .4 .48 L .4 0'],
  Z: [0.8, 'M .08 1 L .72 1 L .06 0 L .74 0'],
  'Ø': [1.0, 'A .5 .5 .43 .5 90 450 ; M .1 -.04 L .9 1.04'],
  'Æ': [1.2, 'M .04 0 L .5 1 L 1.12 1 ; M .5 1 L .58 0 L 1.14 0 ; M .56 .52 L 1.04 .52 ; M .2 .34 L .58 .34'],
  'Œ': [1.36, 'M .98 1 L .62 1 A .58 .5 .48 .5 90 270 L .98 0 ; M .62 1 L .62 0 ; M .62 .52 L .92 .52'],
  'Ł': [0.76, 'M .16 1 L .16 0 L .72 0 ; M .02 .4 L .38 .62'],
  'Đ': [0.94, 'M .12 0 L .12 1 L .4 1 A .4 .5 .44 .5 90 -90 L .12 0 ; M 0 .5 L .32 .5'],
  'Þ': [0.8, 'M .1 0 L .1 1 ; M .1 .8 L .46 .8 A .46 .56 .24 .24 90 -90 L .1 .32'],
  // figures, all one width so a counting number keeps its place
  0: [0.7, 'A .35 .5 .27 .5 90 450'],
  1: [0.7, 'M .15 .78 L .4 1 L .4 0'],
  2: [0.7, 'A .35 .73 .25 .27 158 -38 L .08 0 L .63 0'],
  3: [0.7, 'A .34 .77 .23 .23 150 -90 A .35 .27 .27 .27 90 -150'],
  4: [0.7, 'M .5 0 L .5 1 L .06 .3 L .66 .3'],
  5: [0.7, 'M .6 1 L .17 1 L .14 .57 A .35 .32 .27 .32 132 -150'],
  6: [0.7, 'M .56 .98 Q .14 .92 .09 .34 ; A .36 .31 .27 .31 180 540'],
  7: [0.7, 'M .07 1 L .64 1 L .26 0'],
  8: [0.7, 'A .35 .765 .22 .235 -90 270 ; A .35 .265 .27 .265 90 450'],
  9: [0.7, 'A .34 .69 .27 .31 0 360 ; M .61 .66 Q .56 .08 .14 .02'],
  // signs
  '.': [0.26, 'D .13 0'],
  ',': [0.26, 'M .15 .06 L .07 -.16'],
  ':': [0.26, 'D .13 .5 ; D .13 0'],
  ';': [0.28, 'D .14 .5 ; M .15 .06 L .07 -.16'],
  '!': [0.26, 'M .13 1 L .13 .28 ; D .13 0'],
  '?': [0.64, 'A .32 .74 .24 .26 160 -58 L .32 .28 ; D .32 0'],
  '¿': [0.64, 'A .32 .26 .24 .26 -20 238 L .32 .72 ; D .32 1'],
  '¡': [0.26, 'M .13 .7 L .13 -.02 ; D .13 .98'],
  '-': [0.52, 'M .08 .4 L .44 .4'],
  '‐': [0.52, 'M .08 .4 L .44 .4'],
  '‑': [0.52, 'M .08 .4 L .44 .4'],
  '–': [0.72, 'M .08 .4 L .64 .4'],
  '—': [1.0, 'M .06 .4 L .94 .4'],
  '−': [0.66, 'M .08 .45 L .58 .45'],
  '+': [0.66, 'M .33 .72 L .33 .18 ; M .06 .45 L .6 .45'],
  '=': [0.66, 'M .08 .6 L .58 .6 ; M .08 .3 L .58 .3'],
  '×': [0.66, 'M .1 .67 L .56 .23 ; M .56 .67 L .1 .23'],
  '÷': [0.66, 'M .08 .45 L .58 .45 ; D .33 .72 ; D .33 .18'],
  '±': [0.66, 'M .33 .82 L .33 .3 ; M .06 .56 L .6 .56 ; M .06 .06 L .6 .06'],
  '<': [0.66, 'M .56 .76 L .1 .45 L .56 .14'],
  '>': [0.66, 'M .1 .76 L .56 .45 L .1 .14'],
  '≤': [0.66, 'M .56 .84 L .1 .56 L .56 .28 ; M .1 .08 L .56 .08'],
  '≥': [0.66, 'M .1 .84 L .56 .56 L .1 .28 ; M .1 .08 L .56 .08'],
  '≈': [0.7, 'M .06 .56 Q .2 .7 .35 .56 Q .5 .42 .64 .56 ; M .06 .3 Q .2 .44 .35 .3 Q .5 .16 .64 .3'],
  '≠': [0.66, 'M .08 .6 L .58 .6 ; M .08 .3 L .58 .3 ; M .46 .8 L .2 .1'],
  '/': [0.54, 'M .05 -.1 L .5 1.04'],
  '\\': [0.54, 'M .05 1.04 L .5 -.1'],
  '|': [0.26, 'M .13 1.06 L .13 -.2'],
  '(': [0.4, 'A .42 .44 .3 .62 125 235'],
  ')': [0.4, 'A -.02 .44 .3 .62 55 -55'],
  '[': [0.4, 'M .32 1.04 L .12 1.04 L .12 -.14 L .32 -.14'],
  ']': [0.4, 'M .08 1.04 L .28 1.04 L .28 -.14 L .08 -.14'],
  '{': [0.42, 'M .34 1.04 Q .18 1.04 .2 .8 L .2 .62 Q .2 .46 .08 .45 Q .2 .44 .2 .28 L .2 .1 Q .18 -.14 .34 -.14'],
  '}': [0.42, 'M .08 1.04 Q .24 1.04 .22 .8 L .22 .62 Q .22 .46 .34 .45 Q .22 .44 .22 .28 L .22 .1 Q .24 -.14 .08 -.14'],
  "'": [0.24, 'M .12 1 L .12 .74'],
  '"': [0.4, 'M .12 1 L .12 .74 ; M .28 1 L .28 .74'],
  '′': [0.26, 'M .19 1 L .09 .72'],
  '″': [0.42, 'M .19 1 L .09 .72 ; M .35 1 L .25 .72'],
  '’': [0.26, 'M .17 1 L .1 .76'],
  '‘': [0.26, 'M .1 .76 L .17 1'],
  '‚': [0.26, 'M .15 .06 L .08 -.16'],
  '“': [0.44, 'M .1 .76 L .17 1 ; M .26 .76 L .33 1'],
  '”': [0.44, 'M .17 1 L .1 .76 ; M .33 1 L .26 .76'],
  '„': [0.44, 'M .15 .06 L .08 -.16 ; M .31 .06 L .24 -.16'],
  '«': [0.62, 'M .3 .64 L .08 .4 L .3 .16 ; M .54 .64 L .32 .4 L .54 .16'],
  '»': [0.62, 'M .08 .64 L .3 .4 L .08 .16 ; M .32 .64 L .54 .4 L .32 .16'],
  '‹': [0.38, 'M .3 .64 L .08 .4 L .3 .16'],
  '›': [0.38, 'M .08 .64 L .3 .4 L .08 .16'],
  '%': [0.82, 'A .21 .78 .13 .17 90 450 ; M .68 1 L .14 0 ; A .61 .22 .13 .17 90 450'],
  '‰': [1.1, 'A .21 .78 .13 .17 90 450 ; M .68 1 L .14 0 ; A .61 .22 .13 .17 90 450 ; A .9 .22 .13 .17 90 450'],
  '°': [0.4, 'A .2 .85 .12 .14 90 450'],
  '€': [0.88, 'A .52 .5 .38 .48 46 314 ; M .04 .6 L .56 .6 ; M .04 .4 L .52 .4'],
  '$': [0.72, 'A .36 .72 .25 .2 30 270 A .36 .32 .28 .2 90 -150 ; M .36 1.06 L .36 -.06'],
  '£': [0.74, 'A .5 .78 .2 .22 30 180 L .3 .08 L .2 0 L .7 0 ; M .1 .5 L .54 .5'],
  '¥': [0.8, 'M .04 1 L .4 .5 L .76 1 ; M .4 .5 L .4 0 ; M .16 .42 L .64 .42 ; M .16 .22 L .64 .22'],
  '#': [0.74, 'M .28 .96 L .2 .04 ; M .54 .96 L .46 .04 ; M .06 .66 L .7 .66 ; M .04 .34 L .68 .34'],
  '*': [0.6, 'M .3 .98 L .3 .52 ; M .1 .86 L .5 .64 ; M .5 .86 L .1 .64'],
  '&': [0.86, 'M .78 0 L .24 .62 A .36 .8 .16 .2 220 -40 L .14 .3 A .34 .26 .22 .26 160 330 L .82 .42'],
  '@': [1.0, 'A .5 .44 .14 .18 0 360 ; M .64 .62 L .64 .32 A .74 .32 .1 .12 180 360 A .5 .44 .42 .5 10 340'],
  '_': [0.7, 'M .02 -.14 L .68 -.14'],
  '·': [0.26, 'D .13 .45'],
  '•': [0.4, 'A .2 .45 .1 .1 90 450 ; D .2 .45'],
  '…': [0.82, 'D .14 0 ; D .41 0 ; D .68 0'],
  '~': [0.7, 'M .06 .4 Q .2 .62 .35 .45 Q .5 .28 .64 .5'],
  '^': [0.6, 'M .1 .7 L .3 1 L .5 .7'],
  '→': [1.0, 'M .06 .45 L .9 .45 ; M .66 .68 L .9 .45 L .66 .22'],
  '←': [1.0, 'M .94 .45 L .1 .45 ; M .34 .68 L .1 .45 L .34 .22'],
  '↑': [0.66, 'M .33 0 L .33 1 ; M .1 .76 L .33 1 L .56 .76'],
  '↓': [0.66, 'M .33 1 L .33 0 ; M .1 .24 L .33 0 L .56 .24'],
  '↗': [0.8, 'M .1 .04 L .7 .94 ; M .38 .9 L .7 .94 L .72 .6'],
  '↘': [0.8, 'M .1 .94 L .7 .04 ; M .72 .36 L .7 .04 L .38 .08'],
  '✓': [0.76, 'M .06 .44 L .28 .1 L .72 .9'],
  '✗': [0.7, 'M .1 .8 L .6 .1 ; M .6 .8 L .1 .1'],
  '²': [0.46, 'A .23 .9 .14 .13 158 -38 L .09 .56 L .38 .56'],
  '³': [0.46, 'A .22 .92 .13 .11 150 -90 A .23 .68 .15 .13 90 -150'],
  '¹': [0.36, 'M .08 .9 L .2 1 L .2 .56'],
  '½': [1.0, 'M .08 .9 L .2 1 L .2 .56 ; M .76 1 L .24 0 ; A .76 .34 .14 .13 158 -38 L .62 0 L .9 0'],
  '¼': [1.0, 'M .08 .9 L .2 1 L .2 .56 ; M .76 1 L .24 0 ; M .82 0 L .82 .44 L .58 .12 L .92 .12'],
  '¾': [1.0, 'A .22 .92 .13 .11 150 -90 A .23 .68 .15 .13 90 -150 ; M .76 1 L .24 0 ; M .82 0 L .82 .44 L .58 .12 L .92 .12'],
  '√': [0.86, 'M .04 .5 L .2 .58 L .4 0 L .7 1.04 L .86 1.04'],
  '∞': [0.98, 'A .27 .4 .2 .2 0 360 ; A .71 .4 .2 .2 180 540'],
  '∑': [0.8, 'M .72 1 L .08 1 L .44 .5 L .08 0 L .74 0'],
  '∫': [0.46, 'A .36 .9 .1 .1 30 180 L .26 .02 A .16 .02 .1 .1 0 -150'],
  '∆': [0.84, 'M .04 0 L .42 1 L .8 0 Z'],
  '∂': [0.72, 'A .34 .32 .26 .32 0 360 ; M .6 .4 Q .6 1 .16 .96'],
  'Ω': [0.92, 'M .06 0 L .3 0 L .28 .14 A .46 .56 .36 .44 -114 294 L .64 0 L .86 0'],
  'µ': [0.76, 'M .09 .7 L .09 -.28 ; M .09 .29 A .38 .29 .29 .29 180 360 ; M .67 .7 L .67 0'],
  'α': [0.8, 'A .34 .35 .27 .35 0 360 ; M .7 .7 Q .6 .2 .76 0'],
  'β': [0.76, 'M .09 -.28 L .09 .76 A .32 .76 .23 .24 180 -62 A .39 .27 .27 .27 88 -152'],
  'γ': [0.7, 'M .04 .7 L .35 .02 ; M .66 .7 L .3 -.28'],
  'δ': [0.72, 'A .36 .3 .28 .3 0 360 ; M .5 .58 L .18 .86 L .22 1 L .58 1'],
  'ε': [0.64, 'A .36 .5 .24 .2 30 270 A .36 .19 .27 .19 90 330'],
  'θ': [0.7, 'A .35 .5 .26 .5 90 450 ; M .1 .5 L .6 .5'],
  'λ': [0.72, 'M .1 1 L .2 1 L .66 0 ; M .38 .6 L .06 0'],
  'π': [0.84, 'M .06 .7 L .78 .7 ; M .26 .7 L .24 0 ; M .58 .7 L .6 .1 L .7 0'],
  'ρ': [0.76, 'M .09 -.28 L .09 .35 A .39 .35 .3 .35 180 540'],
  'σ': [0.78, 'A .36 .32 .28 .32 0 360 ; M .64 .5 L .64 .7 L .3 .7'],
  'τ': [0.64, 'M .04 .7 L .6 .7 ; M .32 .7 L .32 .14 A .46 .14 .14 .14 180 270'],
  'φ': [0.86, 'A .43 .35 .34 .35 0 360 ; M .43 1 L .43 -.28'],
  'ω': [1.0, 'M .1 .7 Q .02 .3 .12 .12 Q .22 -.04 .36 .06 Q .48 .16 .5 .42 Q .52 .16 .64 .06 Q .78 -.04 .88 .12 Q .98 .3 .9 .7'],
  'Δ': [0.84, 'M .04 0 L .42 1 L .8 0 Z'],
  'Σ': [0.8, 'M .72 1 L .08 1 L .44 .5 L .08 0 L .74 0'],
  'Φ': [0.96, 'A .48 .5 .4 .34 0 360 ; M .48 1 L .48 0'],
  'Ψ': [0.9, 'M .08 .9 L .08 .62 A .45 .62 .37 .32 180 360 L .82 .9 ; M .45 1 L .45 0'],
  'Λ': [0.84, 'M .04 0 L .42 1 L .8 0'],
  'Π': [0.88, 'M .1 0 L .1 1 L .78 1 L .78 0'],
  'Θ': [1.0, 'A .5 .5 .43 .5 90 450 ; M .26 .5 L .74 .5'],
  '©': [1.0, 'A .5 .5 .43 .5 90 450 ; A .52 .5 .2 .24 40 320'],
  '®': [1.0, 'A .5 .5 .43 .5 90 450 ; M .36 .24 L .36 .76 L .54 .76 A .54 .64 .12 .12 90 -90 L .36 .52 ; M .52 .52 L .66 .24'],
  '™': [0.98, 'M .04 1 L .38 1 ; M .21 1 L .21 .62 ; M .48 .62 L .48 1 L .66 .74 L .84 1 L .84 .62'],
  '§': [0.66, 'A .33 .82 .2 .15 20 270 A .33 .52 .22 .15 90 -90 A .33 .22 .2 .15 90 -160'],
  '¶': [0.7, 'M .62 0 L .62 1 L .34 1 A .34 .74 .26 .26 90 270 L .44 .48 ; M .46 1 L .46 0'],
  '†': [0.6, 'M .3 1 L .3 -.1 ; M .08 .72 L .52 .72'],
  ' ': [0.36, ''],
  ' ': [0.36, ''],
  ' ': [0.2, ''],
  ' ': [0.7, ''],
  ' ': [0.18, ''],
};

// combining marks: [path in a box whose 0 is the top of the base letter, centred at x 0]
const MARKS = {
  0x308: 'D -.13 .2 ; D .13 .2',
  0x301: 'M -.06 .14 L .1 .3',
  0x300: 'M .06 .14 L -.1 .3',
  0x302: 'M -.15 .14 L 0 .3 L .15 .14',
  0x30c: 'M -.15 .3 L 0 .14 L .15 .3',
  0x303: 'M -.17 .16 Q -.09 .3 0 .22 Q .09 .14 .17 .28',
  0x30a: 'A 0 .25 .08 .08 90 450',
  0x304: 'M -.15 .2 L .15 .2',
  0x306: 'A 0 .3 .13 .12 200 340',
  0x307: 'D 0 .2',
  0x30b: 'M -.12 .14 L -.02 .3 ; M .08 .14 L .18 .3',
  0x328: 'A .1 -.1 .1 .1 90 240',
  0x327: 'M 0 0 L 0 -.08 A 0 -.14 .08 .07 90 -150',
};

// ---------------------------------------------------------------- parsing

const DEG = Math.PI / 180;

/** Turns a path string into strokes: [[x, y], …] lists; dots are one-point strokes. */
function parse(src, dx = 0, dy = 0, sx = 1) {
  const out = [];
  let cur = null;
  const tok = src.trim().split(/\s+/).filter(Boolean);
  let i = 0, op = null;
  const num = () => parseFloat(tok[i++]);
  const P = (x, y) => [dx + x * sx, dy + y];
  while (i < tok.length) {
    const t = tok[i];
    if (/^[MLAQDZ;]$/.test(t)) { op = t; i++; }
    if (op === ';') { cur = null; op = null; continue; }
    if (op === 'M') { cur = [P(num(), num())]; out.push(cur); op = 'L'; continue; }
    if (op === 'L') { const p = P(num(), num()); if (!cur) { cur = [p]; out.push(cur); } else cur.push(p); continue; }
    if (op === 'Z') { if (cur && cur.length > 1) cur.push(cur[0].slice()); op = null; continue; }
    if (op === 'D') { out.push([P(num(), num())]); cur = null; continue; }
    if (op === 'Q') {
      const c = P(num(), num()), e = P(num(), num());
      const s = cur ? cur[cur.length - 1] : e;
      if (!cur) { cur = [s]; out.push(cur); }
      for (let k = 1; k <= 10; k++) {
        const u = k / 10, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
        cur.push([a * s[0] + b * c[0] + d * e[0], a * s[1] + b * c[1] + d * e[1]]);
      }
      continue;
    }
    if (op === 'A') {
      const cx = num(), cy = num(), rx = num(), ry = num(), a0 = num(), a1 = num();
      const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 7));
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const a = (a0 + (a1 - a0) * k / n) * DEG;
        pts.push(P(cx + rx * Math.cos(a), cy + ry * Math.sin(a)));
      }
      if (cur) cur.push(...pts); else { cur = pts; out.push(cur); }
      continue;
    }
    i++; // unknown token: skip it
  }
  return out;
}

const GLYPHS = new Map();
function glyph(ch) {
  let g = GLYPHS.get(ch);
  if (g) return g;
  if (SRC[ch]) g = { w: SRC[ch][0], strokes: parse(SRC[ch][1]) };
  else {
    const parts = [...ch.normalize('NFD')];
    const base = parts[0] && SRC[parts[0]] ? parts[0] : null;
    if (base && parts.length > 1) {
      const [w, src] = SRC[base];
      const strokes = parse(src);
      const cap = base === base.toUpperCase() && base !== base.toLowerCase();
      const top = cap ? 1.02 : (/[bdfhkl]/.test(base) ? 1.02 : 0.72);
      const cx = base === 'i' || base === 'j' ? (base === 'i' ? 0.14 : 0.2) : w / 2;
      if (base === 'i' || base === 'j') strokes.splice(strokes.findIndex(s => s.length === 1), 1);
      for (const m of parts.slice(1)) {
        const code = m.codePointAt(0);
        if (!MARKS[code]) continue;
        const below = code === 0x327 || code === 0x328;
        strokes.push(...parse(MARKS[code], cx, below ? 0 : top, 1));
      }
      g = { w, strokes };
    } else {
      // unknown: a small box with a cross, so a missing letter is seen, never dropped
      g = { w: 0.7, strokes: parse('M .1 0 L .6 0 L .6 1 L .1 1 L .1 0 ; M .1 0 L .6 1') };
    }
  }
  GLYPHS.set(ch, g);
  return g;
}

/** Glyph advance and strokes in em units, for drawing single signs (`glyphOf('→')`). */
export const glyphOf = ch => glyph(ch);

// ---------------------------------------------------------------- setting

export const METRIC = { cap: 1, x: 0.7, desc: 0.28, track: 0.07, space: 0.36, leading: 1.62 };

/** Splits `*accent*` markup into words: [{text, em}], spaces kept as breaks. */
export function words(text) {
  const out = [];
  String(text ?? '').split(/(\*[^*]+\*)/).forEach(part => {
    const em = /^\*[^*]+\*$/.test(part);
    const body = em ? part.slice(1, -1) : part;
    // only plain spaces break: no-break, narrow and figure spaces are letters without strokes
    body.split(/([ \t\r\n]+)/).forEach(bit => {
      if (!bit) return;
      if (/^[ \t\r\n]+$/.test(bit)) { out.push({ space: true, nl: bit.includes('\n') }); return; }
      const last = out[out.length - 1];
      // punctuation glued to an accent word stays with it
      if (last && !last.space) last.parts.push({ text: bit, em });
      else out.push({ parts: [{ text: bit, em }] });
    });
  });
  return out.filter(w => !w.space || w.nl).map(w => w.space ? { nl: true } : w);
}

const SLANT = 0.2;

function wordWidth(w, track) {
  let x = 0;
  for (const p of w.parts) for (const ch of p.text) x += glyph(ch).w + track;
  return x - track;
}

/**
 * Sets a text in lines. Sizes are cap heights in px. Shrinks from `size` down to `min` until the
 * text fits `width` in at most `lines` lines; balances the lines; returns
 * {size, lines: [{x, y, w, letters}], box: [x, y, w, h], letters: [{ch, x, y, k, em, strokes}]}
 * with positions relative to (0, 0) = the left of the first baseline, y down.
 * `align`: 0 left, 0.5 centre, 1 right. `upper` sets capitals.
 */
export function setText(text, { size = 60, min = size * 0.5, width = 1000, lines = 2, align = 0, leading = METRIC.leading, track = METRIC.track, upper = false, slantEm = true } = {}) {
  const src = upper ? String(text ?? '').toUpperCase() : String(text ?? '');
  const W = words(src);
  let s = size, set = null;
  for (; ; s = Math.max(min, s * 0.95)) {
    set = wrap(W, width / s, lines, track);
    if ((set.fits && set.lines.length <= lines) || s <= min) break;
  }
  return place(set, s, { align, leading, track, slantEm, width });
}

function wrap(W, maxW, maxLines, track) {
  const sp = METRIC.space;
  const greedy = limit => {
    const lines = [[]];
    let x = 0;
    for (const w of W) {
      if (w.nl) { lines.push([]); x = 0; continue; }
      const ww = wordWidth(w, track);
      const line = lines[lines.length - 1];
      if (line.length && x + sp + ww > limit) { lines.push([w]); x = ww; }
      else { x += (line.length ? sp : 0) + ww; line.push(w); }
    }
    return lines.filter((l, i) => l.length || i === 0);
  };
  const widthOf = l => l.reduce((a, w, i) => a + wordWidth(w, track) + (i ? sp : 0), 0);
  let lines = greedy(maxW);
  // balance: the narrowest limit that keeps the same number of lines
  if (lines.length > 1 && !W.some(w => w.nl)) {
    let lo = Math.max(...W.filter(w => !w.nl).map(w => wordWidth(w, track))), hi = maxW;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      if (greedy(mid).length <= lines.length) hi = mid; else lo = mid;
    }
    lines = greedy(hi);
  }
  const fits = lines.every(l => widthOf(l) <= maxW + 1e-6) && lines.length <= maxLines;
  return { lines, fits, widthOf };
}

function place(set, s, { align, leading, track, slantEm, width }) {
  const sp = METRIC.space;
  const letters = [];
  const lines = [];
  let k = 0;
  set.lines.forEach((line, li) => {
    const lw = set.widthOf(line) * s;
    const x0 = (width - lw) * align;
    const y = li * leading * s;
    let x = x0;
    const start = letters.length;
    line.forEach((w, wi) => {
      if (wi) x += sp * s;
      for (const p of w.parts) for (const ch of p.text) {
        const g = glyph(ch);
        const em = p.em;
        const strokes = g.strokes.map(st => st.map(([gx, gy]) => {
          const sx = em && slantEm ? gx + gy * SLANT : gx;
          return [x + sx * s, y - gy * s];
        }));
        letters.push({ ch, x, y, w: g.w * s, k: k++, em, strokes, line: li });
        x += (g.w + track) * s;
      }
    });
    lines.push({ x: x0, y, w: lw, from: start, to: letters.length });
  });
  const top = -s * 1.0, bottom = (set.lines.length - 1) * leading * s + METRIC.desc * s;
  const x0 = Math.min(...lines.map(l => l.x)), x1 = Math.max(...lines.map(l => l.x + l.w));
  return { size: s, lines, letters, box: [x0, top, x1 - x0, bottom - top], leading: leading * s, count: letters.length };
}

/**
 * The strokes of a set text written up to `p` letters (fractional: the letter being written is
 * drawn along its strokes up to that share of its length). Returns {strokes: [[x, y], …][],
 * pen: [x, y] | null} in the set's coordinates shifted by (ox, oy), scaled by `k`.
 */
export function written(set, p, { ox = 0, oy = 0, k = 1, em = null } = {}) {
  const strokes = [], ems = [];
  let pen = null;
  const n = set.letters.length;
  const full = Math.floor(Math.max(0, p));
  for (const L of set.letters) {
    if (L.k > full || p <= 0) break;
    const map = ([x, y]) => [ox + x * k, oy + y * k];
    if (L.k < full) { for (const st of L.strokes) { strokes.push(st.map(map)); ems.push(L.em); } continue; }
    // the letter being written: by its length
    const f = p - full;
    if (f <= 0 || L.k >= n) break;
    const len = st => st.reduce((a, q, i) => i ? a + Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]) : a, 0) || 0.01;
    const total = L.strokes.reduce((a, st) => a + len(st), 0);
    let left = f * total;
    for (const st of L.strokes) {
      const l = len(st);
      if (left >= l) { strokes.push(st.map(map)); ems.push(L.em); left -= l; continue; }
      const part = [st[0]];
      for (let i = 1; i < st.length && left > 0; i++) {
        const d = Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]);
        if (d <= left) { part.push(st[i]); left -= d; } else {
          const u = left / d;
          part.push([st[i - 1][0] + (st[i][0] - st[i - 1][0]) * u, st[i - 1][1] + (st[i][1] - st[i - 1][1]) * u]);
          left = 0;
        }
      }
      strokes.push(part.map(map)); ems.push(L.em);
      pen = map(part[part.length - 1]);
      break;
    }
    break;
  }
  return { strokes, ems, pen };
}
