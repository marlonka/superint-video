/**
 * sketchnote hand: the note-taker's print, drawn as single strokes with a fineliner.
 *
 * Every letter is a list of pen strokes in writing order, made of lines, arcs and smooth curves
 * on a small grid: the baseline at 0, the x-height at 1, capitals and figures at 1.42,
 * descenders to -0.5 (y up). The pen then follows these strokes one after the other, so a
 * word is written, not wiped on. The glyphs started from the chalkboard preset's school print;
 * this hand sets them rounder and taller in the x-height for notes, and condensed for the
 * capitals of headings (`caps`), as a note-taker letters them. `layoutText()` sets a text into lines at a size, with the
 * small irregularities of a hand (each letter a little turned, scaled and lifted, the line
 * drifting) that stay the same on every frame because they come from the text's position.
 *
 * Accented letters are built from their base letter and the mark (NFD), so é, ñ, č and ů work
 * as well as ä, ö, ü and ß. A character the hand does not know is drawn as a small box, never
 * dropped. No font is involved: the hand is this file.
 */

// ---------------------------------------------------------------- glyphs

// M x y: pen down; L x y …: straight on; C x y …: a smooth curve through the points; A cx cy rx
// ry a0 a1: an arc (degrees, counter-clockwise positive, y up), joined to the pen if it is down;
// D x y: a dot; ';' lifts the pen.
const SRC = {
  a: [0.98, 'A .45 .5 .44 .5 28 386 ; M .91 1 L .91 0'],
  b: [0.98, 'M .06 1.5 L .06 0 ; A .52 .5 .44 .5 168 -168'],
  c: [0.84, 'A .46 .5 .43 .5 48 318'],
  d: [0.98, 'A .45 .5 .44 .5 28 386 ; M .91 1.5 L .91 0'],
  e: [0.92, 'M .05 .52 L .87 .52 A .46 .5 .41 .48 4 322'],
  f: [0.6, 'M .6 1.42 C .44 1.5 .28 1.44 .24 1.24 L .24 0 ; M .04 1 L .54 1'],
  g: [0.98, 'A .45 .5 .44 .5 28 386 ; M .91 1 L .91 -.18 C .82 -.42 .5 -.5 .16 -.4'],
  h: [0.92, 'M .06 1.5 L .06 0 ; M .06 .56 C .2 .88 .44 1 .66 .94 .84 .72 L .86 0'],
  i: [0.3, 'M .14 1 L .14 0 ; D .14 1.34'],
  j: [0.46, 'M .34 1 L .34 -.2 C .26 -.42 .08 -.48 -.08 -.38 ; D .34 1.34'],
  k: [0.84, 'M .06 1.5 L .06 0 ; M .74 1 L .08 .4 ; M .32 .62 L .8 0'],
  l: [0.34, 'M .12 1.5 L .12 .16 C .16 .04 .26 0 .34 .02'],
  m: [1.38, 'M .06 1 L .06 0 ; M .06 .6 C .16 .9 .34 1 .52 .92 .66 .7 L .67 0 ; M .67 .6 C .78 .9 .96 1 1.14 .92 1.28 .7 L 1.3 0'],
  n: [0.92, 'M .06 1 L .06 0 ; M .06 .58 C .2 .9 .44 1 .66 .94 .84 .72 L .86 0'],
  o: [0.98, 'A .49 .5 .45 .5 100 462'],
  p: [0.98, 'M .06 1 L .06 -.5 ; A .52 .5 .44 .5 168 -168'],
  q: [0.98, 'A .45 .5 .44 .5 28 386 ; M .91 1 L .91 -.5'],
  r: [0.62, 'M .06 1 L .06 0 ; M .06 .56 C .18 .86 .38 1 .6 .96'],
  s: [0.78, 'M .7 .88 C .52 1 .24 .99 .12 .84 .16 .64 .42 .53 .64 .43 .73 .24 .62 .06 .36 0 .06 .1'],
  t: [0.64, 'M .28 1.34 L .28 .18 C .34 .04 .48 0 .62 .05 ; M .04 1 L .58 1'],
  u: [0.92, 'M .06 1 L .06 .36 C .12 .1 .32 0 .54 .03 .74 .14 .86 .38 ; M .86 1 L .86 0'],
  v: [0.88, 'M .03 1 L .44 0 L .85 1'],
  w: [1.26, 'M .03 1 L .32 0 L .63 .84 L .94 0 L 1.23 1'],
  x: [0.84, 'M .06 1 L .8 0 ; M .78 1 L .04 0'],
  y: [0.88, 'M .03 1 L .47 .06 ; M .85 1 L .3 -.36 C .2 -.48 .06 -.48'],
  z: [0.82, 'M .07 1 L .77 1 L .05 0 L .8 0'],
  'ß': [0.94, 'M .06 0 L .06 1.1 C .14 1.4 .42 1.5 .62 1.38 .66 1.14 .42 .92 .72 .76 .82 .46 .7 .14 .44 .02 .24 .08'],
  A: [1.2, 'M .03 0 L .6 1.42 L 1.17 0 ; M .26 .52 L .94 .52'],
  B: [1.0, 'M .07 0 L .07 1.42 L .46 1.42 C .76 1.36 .8 1.1 .64 .86 .38 .76 L .07 .76 ; M .38 .76 C .8 .74 .94 .5 .88 .24 .66 .04 .4 0 L .07 0'],
  C: [1.18, 'A .68 .71 .6 .71 52 310'],
  D: [1.14, 'M .07 0 L .07 1.42 L .38 1.42 C .86 1.36 1.06 1.02 1.06 .7 .92 .22 .42 0 L .07 0'],
  E: [0.92, 'M .84 1.42 L .07 1.42 L .07 0 L .86 0 ; M .07 .74 L .68 .74'],
  F: [0.86, 'M .82 1.42 L .07 1.42 L .07 0 ; M .07 .74 L .64 .74'],
  G: [1.26, 'A .68 .71 .6 .71 52 352 L 1.27 .7 L .8 .7'],
  H: [1.1, 'M .07 1.42 L .07 0 ; M 1.03 1.42 L 1.03 0 ; M .07 .74 L 1.03 .74'],
  I: [0.32, 'M .14 1.42 L .14 0'],
  J: [0.8, 'M .68 1.42 L .68 .38 C .62 .1 .4 0 .2 .06 .05 .28'],
  K: [1.0, 'M .07 1.42 L .07 0 ; M .92 1.42 L .09 .54 ; M .4 .86 L .96 0'],
  L: [0.84, 'M .07 1.42 L .07 0 L .82 0'],
  M: [1.38, 'M .06 0 L .15 1.42 L .69 .42 L 1.23 1.42 L 1.32 0'],
  N: [1.14, 'M .07 0 L .07 1.42 L 1.07 0 L 1.07 1.42'],
  O: [1.38, 'A .69 .71 .63 .71 100 462'],
  P: [0.96, 'M .07 0 L .07 1.42 L .42 1.42 C .78 1.38 .92 1.18 .88 .94 .7 .72 .4 .68 L .07 .68'],
  Q: [1.38, 'A .69 .71 .63 .71 100 462 ; M .82 .36 L 1.3 -.08'],
  R: [1.02, 'M .07 0 L .07 1.42 L .42 1.42 C .78 1.38 .92 1.18 .88 .94 .7 .74 .4 .7 L .07 .7 ; M .44 .7 L .98 0'],
  S: [0.98, 'M .88 1.24 C .72 1.4 .42 1.45 .2 1.33 .13 1.07 .34 .87 .68 .71 .9 .48 .86 .18 .62 .02 .32 .02 .06 .18'],
  T: [1.02, 'M .03 1.42 L .99 1.42 ; M .51 1.42 L .51 0'],
  U: [1.12, 'M .07 1.42 L .07 .5 C .15 .12 .4 0 .58 0 .88 .1 1.03 .5 L 1.03 1.42'],
  V: [1.16, 'M .03 1.42 L .58 0 L 1.13 1.42'],
  W: [1.68, 'M .03 1.42 L .41 0 L .84 1.12 L 1.27 0 L 1.65 1.42'],
  X: [1.06, 'M .05 1.42 L 1.01 0 ; M 1.0 1.42 L .06 0'],
  Y: [1.06, 'M .03 1.42 L .53 .7 L 1.03 1.42 ; M .53 .7 L .53 0'],
  Z: [1.0, 'M .07 1.42 L .93 1.42 L .05 0 L .96 0'],
  0: [0.94, 'A .47 .71 .41 .71 100 462'],
  1: [0.62, 'M .1 1.06 L .46 1.42 L .46 0'],
  2: [0.9, 'M .08 1.12 C .2 1.36 .44 1.45 .66 1.36 .8 1.12 .7 .82 L .05 0 L .87 0'],
  3: [0.88, 'M .1 1.3 C .3 1.45 .6 1.43 .76 1.24 .7 .96 .4 .79 ; M .4 .79 C .74 .74 .87 .5 .81 .22 .56 .02 .28 0 .06 .14'],
  4: [0.98, 'M .54 1.42 L .06 .46 L .94 .46 ; M .72 .96 L .72 0'],
  5: [0.88, 'M .8 1.42 L .2 1.42 L .14 .82 C .38 .93 .63 .88 .8 .66 .81 .3 .6 .04 .32 0 .06 .14'],
  6: [0.92, 'M .74 1.4 C .44 1.3 .18 1.0 .09 .6 .13 .2 .4 0 .7 .06 .85 .32 .78 .62 .52 .76 .24 .66 .1 .46'],
  7: [0.88, 'M .06 1.42 L .85 1.42 L .3 0 ; M .28 .72 L .72 .72'],
  8: [0.9, 'M .46 .8 C .17 .9 .13 1.2 .3 1.4 .62 1.4 .76 1.16 .62 .9 .3 .7 .1 .4 .2 .1 .46 0 .74 .1 .82 .4 .62 .7 .46 .8'],
  9: [0.92, 'M .82 1.04 C .74 1.34 .46 1.44 .22 1.34 .1 1.06 .2 .8 .48 .72 .76 .84 .84 1.04 L .78 0'],
  '.': [0.28, 'D .13 .04'],
  ',': [0.3, 'M .18 .12 L .07 -.22'],
  ':': [0.3, 'D .14 .72 ; D .14 .04'],
  ';': [0.3, 'D .16 .72 ; M .18 .12 L .07 -.22'],
  '!': [0.32, 'M .15 1.42 L .15 .42 ; D .15 .04'],
  '?': [0.82, 'M .08 1.1 C .2 1.38 .46 1.45 .68 1.32 .74 1.06 .56 .84 .41 .66 L .41 .4 ; D .41 .04'],
  '-': [0.6, 'M .07 .56 L .53 .56'],
  '‐': [0.6, 'M .07 .56 L .53 .56'],
  '–': [0.86, 'M .07 .56 L .79 .56'],
  '—': [1.2, 'M .07 .56 L 1.13 .56'],
  '−': [0.9, 'M .08 .56 L .82 .56'],
  "'": [0.24, 'M .12 1.44 L .1 1.08'],
  '’': [0.26, 'M .16 1.44 L .08 1.12'],
  '‘': [0.26, 'M .16 1.12 L .08 1.44'],
  '‚': [0.26, 'M .16 .12 L .08 -.2'],
  '"': [0.42, 'M .11 1.44 L .1 1.08 ; M .31 1.44 L .3 1.08'],
  '“': [0.46, 'M .17 1.12 L .09 1.44 ; M .37 1.12 L .29 1.44'],
  '”': [0.46, 'M .17 1.44 L .09 1.12 ; M .37 1.44 L .29 1.12'],
  '„': [0.46, 'M .17 .12 L .09 -.2 ; M .37 .12 L .29 -.2'],
  '«': [0.74, 'M .36 .88 L .06 .54 L .36 .2 ; M .68 .88 L .38 .54 L .68 .2'],
  '»': [0.74, 'M .06 .88 L .36 .54 L .06 .2 ; M .38 .88 L .68 .54 L .38 .2'],
  '‹': [0.42, 'M .36 .88 L .06 .54 L .36 .2'],
  '›': [0.42, 'M .06 .88 L .36 .54 L .06 .2'],
  '(': [0.42, 'A .5 .52 .36 1.0 122 238'],
  ')': [0.42, 'A -.08 .52 .36 1.0 58 -58'],
  '[': [0.4, 'M .34 1.5 L .07 1.5 L .07 -.42 L .34 -.42'],
  ']': [0.4, 'M .06 1.5 L .33 1.5 L .33 -.42 L .06 -.42'],
  '/': [0.7, 'M .03 -.2 L .67 1.5'],
  '\\': [0.7, 'M .03 1.5 L .67 -.2'],
  '|': [0.26, 'M .13 1.5 L .13 -.36'],
  '_': [0.82, 'M .01 -.14 L .81 -.14'],
  '%': [1.12, 'A .25 1.14 .18 .26 100 462 ; M .96 1.42 L .16 0 ; A .86 .28 .18 .26 100 462'],
  '‰': [1.5, 'A .25 1.14 .18 .26 100 462 ; M .96 1.42 L .16 0 ; A .86 .28 .18 .26 100 462 ; A 1.26 .28 .18 .26 100 462'],
  '+': [0.9, 'M .45 .97 L .45 .13 ; M .06 .55 L .84 .55'],
  '±': [0.9, 'M .45 1.08 L .45 .4 ; M .08 .74 L .82 .74 ; M .08 .1 L .82 .1'],
  '=': [0.9, 'M .08 .75 L .82 .75 ; M .08 .35 L .82 .35'],
  '≈': [0.92, 'M .07 .78 C .3 .92 .6 .62 .85 .78 ; M .07 .38 C .3 .52 .6 .22 .85 .38'],
  '≠': [0.9, 'M .08 .75 L .82 .75 ; M .08 .35 L .82 .35 ; M .64 1.0 L .26 .1'],
  '<': [0.86, 'M .77 .96 L .1 .55 L .77 .14'],
  '>': [0.86, 'M .09 .96 L .76 .55 L .09 .14'],
  '≤': [0.86, 'M .77 1.06 L .1 .68 L .77 .3 ; M .1 .06 L .77 .06'],
  '≥': [0.86, 'M .09 1.06 L .76 .68 L .09 .3 ; M .09 .06 L .76 .06'],
  '×': [0.8, 'M .11 .9 L .69 .2 ; M .69 .9 L .11 .2'],
  '÷': [0.86, 'M .08 .55 L .78 .55 ; D .43 .92 ; D .43 .18'],
  '·': [0.3, 'D .15 .57'],
  '…': [0.96, 'D .13 .04 ; D .48 .04 ; D .83 .04'],
  '{': [0.5, 'M .44 1.46 C .28 1.42 .26 1.2 .25 .9 .2 .62 .06 .55 .2 .48 .25 .2 .26 -.1 .28 -.32 .44 -.36'],
  '}': [0.5, 'M .06 1.46 C .22 1.42 .24 1.2 .25 .9 .3 .62 .44 .55 .3 .48 .25 .2 .24 -.1 .22 -.32 .06 -.36'],
  'π': [1.02, 'M .04 .94 C .3 1.02 .66 .98 .98 1.02 ; M .3 1 L .27 0 ; M .7 1 L .72 .12 C .76 0 .86 -.02 .96 .06'],
  'Δ': [1.1, 'M .55 1.42 L .04 0 L 1.06 0 L .55 1.42'],
  'Ω': [1.22, 'M .08 0 L .42 0 L .42 .16 C .16 .34 .1 .86 .3 1.22 .61 1.42 .92 1.22 1.12 .86 1.06 .34 .8 .16 L .8 0 L 1.14 0'],
  'µ': [0.94, 'M .08 1 L .08 -.5 ; M .08 .42 C .14 .1 .4 0 .62 .1 .82 .34 ; M .84 1 L .84 .14 C .86 .03 .92 0 .98 .02'],
  '√': [1.12, 'M .02 .62 L .18 .72 L .44 0 L .72 1.5 L 1.12 1.5'],
  '∞': [1.3, 'M .65 .5 C .46 .76 .24 .82 .08 .64 .1 .36 .3 .2 .5 .28 .65 .5 .8 .72 1.0 .8 1.2 .64 1.22 .36 1.06 .2 .84 .26 .65 .5'],
  '•': [0.4, 'A .2 .57 .1 .1 100 462'],
  '°': [0.5, 'A .25 1.2 .16 .2 100 462'],
  '^': [0.66, 'M .08 .92 L .33 1.42 L .58 .92'],
  '~': [0.86, 'M .06 .5 C .24 .7 .44 .44 .62 .6 .8 .7'],
  '*': [0.62, 'M .31 1.42 L .31 .9 ; M .08 1.3 L .54 1.02 ; M .54 1.3 L .08 1.02'],
  '#': [1.0, 'M .36 1.36 L .26 .06 ; M .72 1.36 L .62 .06 ; M .08 .94 L .94 .94 ; M .06 .48 L .92 .48'],
  '&': [1.0, 'M .92 0 L .28 .86 C .18 1.06 .24 1.34 .44 1.42 .62 1.3 .6 1.08 .2 .7 .06 .38 .2 .08 .46 0 .74 .2 .86 .5'],
  '@': [1.36, 'A .66 .64 .26 .3 30 388 ; M .92 .9 L .92 .44 C .98 .26 1.16 .24 1.24 .44 1.24 .8 1.04 1.14 .66 1.24 .26 1.06 .1 .64 .26 .2 .66 0 1.0 .1'],
  '$': [0.9, 'M .8 1.14 C .66 1.28 .38 1.3 .2 1.18 .16 .96 .36 .8 .62 .66 .8 .46 .76 .22 .52 .1 .26 .12 .08 .24 ; M .46 1.46 L .46 -.12'],
  '€': [1.02, 'A .62 .71 .5 .71 56 304 ; M .03 .88 L .72 .88 ; M .03 .56 L .64 .56'],
  '£': [0.9, 'M .8 1.22 C .68 1.42 .4 1.44 .28 1.22 L .3 .3 C .26 .1 .14 0 .06 0 L .86 0 ; M .06 .7 L .62 .7'],
  '¥': [1.06, 'M .03 1.42 L .53 .7 L 1.03 1.42 ; M .53 .7 L .53 0 ; M .2 .6 L .86 .6 ; M .2 .34 L .86 .34'],
  '§': [0.8, 'M .66 1.3 C .52 1.44 .24 1.42 .18 1.24 .3 1.06 .56 .94 .7 .74 .56 .54 .3 .5 ; M .5 .9 C .24 .86 .1 .66 .24 .46 .5 .34 .64 .16 .56 -.02 .3 -.06 .12 .06'],
  '¿': [0.82, 'M .74 -.1 C .62 -.38 .36 -.45 .14 -.32 .08 -.06 .26 .16 .41 .34 L .41 .6 ; D .41 .96'],
  '¡': [0.32, 'M .15 -.42 L .15 .58 ; D .15 .96'],
  '→': [1.24, 'M .06 .56 L 1.14 .56 ; M .84 .84 L 1.17 .56 L .84 .28'],
  '←': [1.24, 'M 1.18 .56 L .1 .56 ; M .4 .84 L .07 .56 L .4 .28'],
  '↑': [0.8, 'M .4 -.1 L .4 1.36 ; M .12 1.06 L .4 1.4 L .68 1.06'],
  '↓': [0.8, 'M .4 1.4 L .4 -.06 ; M .12 .28 L .4 -.1 L .68 .28'],
  '↗': [1.0, 'M .08 .04 L .9 1.3 ; M .5 1.28 L .92 1.33 L .92 .9'],
  '↘': [1.0, 'M .08 1.3 L .9 .04 ; M .92 .42 L .92 0 L .5 .04'],
  '⇒': [1.3, 'M .06 .76 L 1.0 .76 ; M .06 .36 L 1.0 .36 ; M .84 1.02 L 1.22 .56 L .84 .1'],
  '↔': [1.4, 'M .1 .56 L 1.3 .56 ; M .38 .84 L .07 .56 L .38 .28 ; M 1.02 .84 L 1.33 .56 L 1.02 .28'],
  '✓': [1.06, 'M .06 .64 L .4 .14 L 1.0 1.32'],
  '✔': [1.06, 'M .06 .64 L .4 .14 L 1.0 1.32'],
  '✗': [0.96, 'M .08 1.2 L .88 .08 ; M .86 1.24 L .1 .06'],
  '✘': [0.96, 'M .08 1.2 L .88 .08 ; M .86 1.24 L .1 .06'],
  '²': [0.5, 'M .06 1.32 C .14 1.48 .34 1.5 .42 1.38 .38 1.24 L .06 .96 L .46 .96'],
  '³': [0.5, 'M .06 1.42 C .2 1.52 .42 1.46 .42 1.34 .26 1.24 ; M .26 1.24 C .44 1.2 .46 1.04 .3 .96 .06 1.0'],
  '¹': [0.36, 'M .06 1.32 L .22 1.46 L .22 .96'],
  '½': [1.1, 'M .06 1.32 L .22 1.46 L .22 .96 ; M .86 1.42 L .2 0 ; M .62 .44 C .7 .6 .9 .62 .98 .5 .94 .36 L .62 .08 L 1.02 .08'],
  'æ': [1.5, 'A .45 .5 .44 .5 28 386 ; M .91 1 L .91 0 ; M .92 .52 L 1.44 .52 C 1.42 .86 1.2 1 1.04 .96 ; M 1.44 .52 C 1.44 .2 1.24 0 .92 .1'],
  'Æ': [1.7, 'M .03 0 L .8 1.42 L 1.6 1.42 ; M .8 1.42 L .8 0 L 1.62 0 ; M .8 .74 L 1.42 .74 ; M .32 .52 L .8 .52'],
  'œ': [1.6, 'A .45 .5 .43 .5 100 462 ; M .92 .52 L 1.54 .52 A 1.2 .5 .34 .48 4 322'],
  'Œ': [1.9, 'A .69 .71 .63 .71 90 270 ; M .69 1.42 L 1.0 1.42 ; M .69 0 L 1.0 0 ; M 1.82 1.42 L 1.0 1.42 L 1.0 0 L 1.84 0 ; M 1.0 .74 L 1.62 .74'],
  'ø': [0.98, 'A .49 .5 .45 .5 100 462 ; M .9 1.04 L .08 -.04'],
  'Ø': [1.38, 'A .69 .71 .63 .71 100 462 ; M 1.28 1.5 L .1 -.08'],
  'ł': [0.48, 'M .2 1.5 L .2 .16 C .24 .04 .34 0 .42 .02 ; M .02 .6 L .42 .92'],
  'Ł': [0.9, 'M .16 1.42 L .16 0 L .88 0 ; M .02 .52 L .46 .9'],
  'đ': [0.98, 'A .45 .5 .44 .5 28 386 ; M .91 1.5 L .91 0 ; M .62 1.28 L 1.12 1.28'],
  'Đ': [1.2, 'M .13 0 L .13 1.42 L .44 1.42 C .92 1.36 1.12 1.02 1.12 .7 .98 .22 .48 0 L .13 0 ; M .01 .72 L .5 .72'],
  'ð': [0.98, 'M .3 1.36 C .6 1.2 .84 .9 .9 .56 .8 .16 .5 0 .2 .1 .06 .4 .2 .76 .5 .86 .8 .7 ; M .38 1.2 L .74 1.42'],
  'þ': [0.98, 'M .06 1.5 L .06 -.5 ; A .52 .5 .44 .5 168 -168'],
  'Þ': [0.96, 'M .07 0 L .07 1.42 ; M .07 1.12 L .42 1.12 C .76 1.1 .9 .9 .86 .7 .7 .46 .4 .42 L .07 .42'],
  'ı': [0.3, 'M .14 1 L .14 0'],
  'ȷ': [0.46, 'M .34 1 L .34 -.2 C .26 -.42 .08 -.48 -.08 -.38'],
};

// combining marks (NFD): drawn about the letter's centre `c` above its top `t` (1 or 1.42) or
// at its foot; strokes in the same notation, with `c` and `t` filled in.
const MARKS = {
  '̀': (c, t) => `M ${c - 0.14} ${t + 0.44} L ${c + 0.08} ${t + 0.2}`,
  '́': (c, t) => `M ${c - 0.07} ${t + 0.2} L ${c + 0.15} ${t + 0.44}`,
  '̂': (c, t) => `M ${c - 0.19} ${t + 0.18} L ${c} ${t + 0.42} L ${c + 0.19} ${t + 0.18}`,
  '̃': (c, t) => `M ${c - 0.24} ${t + 0.24} C ${c - 0.1} ${t + 0.4} ${c + 0.08} ${t + 0.22} ${c + 0.24} ${t + 0.38}`,
  '̄': (c, t) => `M ${c - 0.22} ${t + 0.3} L ${c + 0.22} ${t + 0.3}`,
  '̆': (c, t) => `A ${c} ${t + 0.42} .2 .2 200 340`,
  '̇': (c, t) => `D ${c} ${t + 0.32}`,
  '̈': (c, t) => `D ${c - 0.17} ${t + 0.32} ; D ${c + 0.17} ${t + 0.32}`,
  '̊': (c, t) => `A ${c} ${t + 0.32} .12 .13 100 462`,
  '̋': (c, t) => `M ${c - 0.18} ${t + 0.2} L ${c - 0.04} ${t + 0.44} ; M ${c + 0.06} ${t + 0.2} L ${c + 0.2} ${t + 0.44}`,
  '̌': (c, t) => `M ${c - 0.19} ${t + 0.42} L ${c} ${t + 0.18} L ${c + 0.19} ${t + 0.42}`,
  '̦': (c) => `M ${c + 0.04} -.14 L ${c - 0.04} -.36`,
  '̧': (c) => `M ${c} 0 L ${c + 0.06} -.14 C ${c + 0.16} -.22 ${c + 0.12} -.36 ${c - 0.06} -.36`,
  '̨': (c) => `M ${c + 0.2} 0 C ${c + 0.04} -.12 ${c + 0.06} -.32 ${c + 0.24} -.34`,
};

const num = s => s.trim().split(/\s+/).map(Number);

function catmull(p, sub = 7) {
  if (p.length < 3) return p.map(q => q.slice());
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(p[p.length - 1].slice());
  return out;
}

/** Parses the glyph notation into strokes of points (glyph units, y up). */
export function parseStrokes(src) {
  const strokes = [];
  for (const part of src.split(';')) {
    const tok = part.trim().match(/[MLCAD]|-?\d*\.?\d+/g) || [];
    let cur = null, i = 0;
    const take = () => Number(tok[i++]);
    while (i < tok.length) {
      const cmd = tok[i++];
      if (cmd === 'M') { cur = [[take(), take()]]; strokes.push(cur); }
      else if (cmd === 'L') { while (i < tok.length && !/[A-Z]/.test(tok[i])) cur.push([take(), take()]); }
      else if (cmd === 'C') {
        const pts = [cur[cur.length - 1]];
        while (i < tok.length && !/[A-Z]/.test(tok[i])) pts.push([take(), take()]);
        cur.push(...catmull(pts).slice(1));
      } else if (cmd === 'A') {
        const [cx, cy, rx, ry, a0, a1] = [take(), take(), take(), take(), take(), take()];
        const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 9)), pts = [];
        for (let k = 0; k <= n; k++) {
          const a = ((a0 + (a1 - a0) * k / n) * Math.PI) / 180;
          pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
        }
        if (!cur) { cur = pts; strokes.push(cur); } else cur.push(...pts);
      } else if (cmd === 'D') {
        const [x, y] = [take(), take()];
        cur = [[x - 0.03, y + 0.035], [x + 0.035, y - 0.03]];
        cur.dot = true;
        strokes.push(cur);
        cur = null;
      }
    }
  }
  return strokes;
}

const CACHE = new Map();
const CAPS = /[A-ZÀ-ÞĀ-ſ]|\p{Lu}|[0-9]/u;

/** One character as {w, strokes, top}: the base letter's strokes plus its marks. */
export function glyph(ch) {
  if (CACHE.has(ch)) return CACHE.get(ch);
  let g = null;
  if (SRC[ch]) {
    const [w, src] = SRC[ch];
    g = { w, strokes: parseStrokes(src) };
  } else {
    const parts = [...ch.normalize('NFD')];
    let base = parts[0];
    const marks = parts.slice(1).filter(m => MARKS[m]);
    if (marks.length && SRC[base]) {
      const above = marks.some(m => !['̦', '̧', '̨'].includes(m));
      if (above && base === 'i') base = 'ı';
      if (above && base === 'j') base = 'ȷ';
      const [w, src] = SRC[base];
      const t = CAPS.test(base) ? 1.42 : /[bdfhklt]/.test(base) ? 1.5 : 1;
      const c = base === 'ȷ' ? 0.34 : w / 2;
      g = { w, strokes: parseStrokes([src, ...marks.map(m => MARKS[m](c, t))].join(' ; ')) };
    } else if (ch === ' ' || ch === '\u00a0' || ch === '\u2009' || ch === '\u202f') {
      g = { w: ch === ' ' || ch === '\u00a0' ? 0.52 : 0.26, strokes: [] };
    } else if (ch === '\u2007') {
      g = { w: 0.9 + 0.16, strokes: [] };
    } else {
      // unknown: a small box, so a missing letter shows instead of vanishing
      g = { w: 0.8, strokes: parseStrokes('M .1 1.2 L .7 1.2 L .7 0 L .1 0 L .1 1.2'), unknown: true };
    }
  }
  CACHE.set(ch, g);
  return g;
}

// ---------------------------------------------------------------- the hand

/** A small hash of numbers: the same arguments give the same value in 0…1. */
export function hash(...v) {
  let h = 2166136261;
  for (const x of v) {
    const s = typeof x === 'number' ? Math.round(x * 1000) : String(x);
    const str = String(s);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= 0x9e37; h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

// a smooth field over a letter: the hand's slow tremor, the same every frame
function wave(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h = (i, j) => hash(seed, ix + i, iy + j);
  return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sy) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sy - 0.5;
}

const TRACK = 0.17;           // space between letters, in x-heights
const SPACE = 0.52;           // a word space
const CONDENSE = 0.84;        // capitals in a heading are lettered narrow

/** Splits text with *accents* into words: [{text, accent}], glued punctuation stays on its word. */
export function words(text) {
  const out = [];
  let accent = false;
  for (const bit of String(text ?? '').split(/(\*)/)) {
    if (bit === '*') { accent = !accent; continue; }
    const parts = bit.split(/([ \t\n\r\f\v]+)/);
    parts.forEach((p, i) => {
      if (!p) return;
      if (/^[ \t\n\r\f\v]+$/.test(p)) { out.push({ space: true }); return; }
      const prev = out[out.length - 1];
      if (prev && !prev.space && i === 0) prev.parts.push({ text: p, accent });
      else out.push({ parts: [{ text: p, accent }] });
    });
  }
  // a number keeps its unit on its line: "4 °C", "9 %", "0,5 ‰" (joined by a narrow no-break space)
  const merged = [];
  for (const w of out.filter(x => !x.space)) {
    const prev = merged[merged.length - 1], text = w.parts.map(p => p.text).join('');
    if (prev && /\d$/.test(prev.parts.map(p => p.text).join('')) && /^[°%‰]/.test(text)) {
      prev.parts.push({ text: ' ', accent: prev.parts[prev.parts.length - 1].accent && w.parts[0].accent }, ...w.parts);
    } else merged.push({ parts: [...w.parts] });
  }
  return merged.map(w => ({ parts: w.parts, text: w.parts.map(p => p.text).join('') }));
}

/** A text as a heading letters it: capitals (ß stays ẞ-free: SS), `*` marks kept. */
export const upper = text => String(text ?? '').toLocaleUpperCase('de-DE');

/** Width of a string in x-heights (no hand variation); `cx` condenses the letters. */
export function measure(str, cx = 1, track = TRACK) {
  let w = 0;
  const chars = [...String(str)];
  chars.forEach((ch, i) => { w += glyph(ch).w * cx + (i < chars.length - 1 ? track : 0); });
  return w;
}

/**
 * Sets `text` into lines no wider than `width` (page units) at x-height `size`, shrinking the
 * size down to `min` until it fits in `lines` lines. With `caps` the text is lettered in
 * capitals, condensed, and `size` is still the x-height (the capitals stand 1.42 of it).
 * Returns {size, lines: [{words, width}], width, height, lineHeight, caps}.
 */
export function fit(text, { size, min = size * 0.6, width, lines = 3, leading = null, caps = false, balance = true }) {
  const ws = words(caps ? upper(text) : text);
  const cx = caps ? CONDENSE : 1, track = caps ? TRACK * 1.25 : TRACK, space = caps ? SPACE * 1.1 : SPACE;
  const lead = leading ?? (caps ? 1.95 : 2.3);
  let s = size, best = null;
  for (; s >= min - 1e-6; s *= 0.96) {
    const L = [];
    let cur = [], cw = 0;
    for (const w of ws) {
      const ww = measure(w.text, cx, track) * s, add = (cur.length ? (space + track) * s : 0) + ww;
      if (cur.length && cw + add > width) { L.push({ words: cur, width: cw }); cur = [w]; cw = ww; }
      else { cur.push(w); cw += add; }
    }
    if (cur.length) L.push({ words: cur, width: cw });
    // a last line of one short word takes the word before it along when the line above keeps two
    if (L.length > 1 && L[L.length - 1].words.length === 1 && L[L.length - 2].words.length > 2) {
      const a = L[L.length - 2], b = L[L.length - 1], moved = a.words[a.words.length - 1];
      const mw = measure(moved.text, cx, track) * s, nb = mw + (space + track) * s + b.width;
      if (nb <= width) { a.words.pop(); a.width -= mw + (space + track) * s; b.words.unshift(moved); b.width = nb; }
    }
    best = { size: s, lines: L };
    // a short word alone on a line that is not the last reads as a mistake: smaller, then
    const lone = L.some((l, i) => i < L.length - 1 && l.words.length === 1 && l.words[0].text.length <= 3);
    if (L.length <= lines && Math.max(...L.map(l => l.width)) <= width + 0.5 && !lone) break;
  }
  // even lines: the narrowest measure that still takes the same number of lines (no lone
  // short word at the end or the start of a paragraph)
  if (balance && best.lines.length > 1) {
    const n = best.lines.length, s2 = best.size;
    const breakAt = wd => {
      const L = [];
      let cur = [], cw = 0;
      for (const w of ws) {
        const ww = measure(w.text, cx, track) * s2, add = (cur.length ? (space + track) * s2 : 0) + ww;
        if (cur.length && cw + add > wd) { L.push({ words: cur, width: cw }); cur = [w]; cw = ww; }
        else { cur.push(w); cw += add; }
      }
      if (cur.length) L.push({ words: cur, width: cw });
      return L;
    };
    let wd = Math.max(...best.lines.map(l => l.width)), keep = best.lines;
    for (let i = 0; i < 30; i++) {
      wd *= 0.97;
      const L = breakAt(wd);
      if (L.length > n) break;
      keep = L;
    }
    best = { size: s2, lines: keep };
  }
  const lh = best.size * lead;
  const top = caps ? 1.42 : 1.42;
  return { ...best, caps, cx, track, space, width: Math.max(0, ...best.lines.map(l => l.width)), lineHeight: lh, height: lh * (best.lines.length - 1) + best.size * top };
}

/**
 * Lays out a fitted text (from `fit()`) at page (x, y) = the top of the first line's capitals,
 * and turns every letter into strokes in page coordinates (y down) with the hand's
 * irregularities. `align` 'left' | 'center' | 'right'. Returns {strokes, words, lines, box}:
 * strokes carry their letter index, word index and accent flag; words and lines carry boxes
 * (x, y, w, h, baseline) for underlines, swashes and frames.
 */
export function setText(F, x, y, { align = 'left', seed = 'hand', slant = 0.05, drift = 1, jitter = 1 } = {}) {
  const s = F.size, strokes = [], wordsOut = [], linesOut = [];
  const cx = F.cx ?? 1, track = F.track ?? TRACK, space = F.space ?? SPACE;
  let letter = 0, wi = 0;
  F.lines.forEach((line, li) => {
    const base = y + s * 1.42 + li * F.lineHeight;
    const x0 = align === 'center' ? x - line.width / 2 : align === 'right' ? x - line.width : x;
    // the line drifts a little up or down towards its end, as on a page without lines
    const tilt = (hash(seed, 'tilt', li) - 0.5) * 0.016 * drift;
    let px = x0;
    const lineBox = { x: x0, y: base - s * 1.42, w: line.width, h: s * 1.92, baseline: base, end: base + line.width * tilt, size: s, words: [] };
    line.words.forEach((w, wj) => {
      if (wj) px += (space + track) * s;
      const wx = px;
      let top = Infinity, bottom = -Infinity, accent = w.parts.some(p => p.accent), first = strokes.length;
      for (const part of w.parts) {
        const chars = [...part.text];
        chars.forEach((ch, ci) => {
          const g = glyph(ch);
          const r = (k) => hash(seed, letter, k) - 0.5;
          const sc = 1 + r(1) * 0.06 * jitter, rot = r(2) * 0.045 * jitter, lift = r(3) * 0.045 * s * jitter;
          const by = base + (px - x0) * tilt + lift;
          const ox = px, gw = g.w * cx, cxg = gw / 2;
          for (const st of g.strokes) {
            const pts = st.map(([gx0, gy0]) => {
              const gx = gx0 * cx + wave(gx0 * 1.6, gy0 * 1.6, `${seed}x${letter}`) * 0.06 * jitter;
              const gy = gy0 + wave(gx0 * 1.6 + 7, gy0 * 1.6, `${seed}y${letter}`) * 0.06 * jitter;
              const dx = (gx - cxg) * sc, dy = gy * sc;
              const rx = dx * Math.cos(rot) - dy * Math.sin(rot), ry = dx * Math.sin(rot) + dy * Math.cos(rot);
              const X = ox + (cxg + rx + ry * slant) * s, Y = by - ry * s;
              top = Math.min(top, Y); bottom = Math.max(bottom, Y);
              return [X, Y];
            });
            strokes.push({ pts, dot: !!st.dot, letter, word: wi, line: li, accent: part.accent, size: s, unknown: !!g.unknown });
          }
          px += gw * s + (ci < chars.length - 1 || part !== w.parts[w.parts.length - 1] ? track * s : 0);
          letter++;
        });
      }
      const wb = { x: wx, y: Math.min(top, base - s * 1.42), w: px - wx, h: Math.max(bottom, base) - Math.min(top, base - s * 1.42), baseline: base + (wx - x0) * tilt, end: base + (px - x0) * tilt, accent, line: li, text: w.text, first, last: strokes.length, size: s };
      wordsOut.push(wb);
      lineBox.words.push(wb);
      wi++;
    });
    linesOut.push(lineBox);
  });
  const box = linesOut.length
    ? { x: Math.min(...linesOut.map(l => l.x)), y: linesOut[0].y, w: F.width, h: F.height }
    : { x, y, w: 0, h: 0 };
  return { strokes, words: wordsOut, lines: linesOut, box, size: s, caps: !!F.caps };
}
