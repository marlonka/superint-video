/**
 * one-line: the hand that writes in the same line as the drawings. A joined, monoline, slightly
 * slanted script made for this preset: every lower-case letter begins where the one before it
 * left off and ends with a stroke that leads into the next, so a word, a line and a whole
 * title are one stroke. Where a pen would lift (the dot on an i, the two dots of an umlaut, the
 * bar of a t, the space between words, the turn to the next line) it skims the paper instead and
 * leaves a hairline. No font file is involved; the letters are this file.
 *
 * Units: em, y up; the baseline at 0, the x-height at .5, ascenders at about .95, capitals and
 * figures at .88 and .8, descenders to -.48. A glyph is an advance and a list of points the line
 * passes through: `x y` with '!' for a corner (the line turns sharply there), '~' for a hairline
 * (the pen skims) and '^' for a lighter touch; `o x y` is a dot, a tight little loop. The first
 * point of a letter is where the stroke from the letter before arrives, the last its way out.
 *
 * The setting (words, wrapping, balancing the lines, shrinking to fit) is adapted from the
 * vector lettering of an earlier style in this project; the letters and the joining are new.
 */
import { through, HAIR, clamp } from './line.js';

const SRC = {
  // lower case
  a: [0.56, '.14 .3~, .36 .49!, .24 .5, .11 .44, .04 .28, .06 .1, .16 0, .28 .03, .36 .16, .39 .5!, .38 .12, .42 .01, .5 .03, .56 .13'],
  b: [0.5, '.02 .14^, .12 .5, .2 .8, .2 .95, .14 .99, .09 .92, .08 .7, .07 .3, .08 .06, .16 0, .28 .02, .37 .14, .38 .32, .32 .45, .22 .47, .19 .41, .27 .39, .38 .42, .5 .45'],
  c: [0.44, '.14 .32~, .36 .46!, .3 .5, .17 .48, .07 .38, .04 .22, .09 .06, .2 0, .32 .03, .44 .13'],
  d: [0.58, '.14 .3~, .36 .49!, .24 .5, .11 .44, .04 .28, .06 .1, .16 0, .28 .03, .36 .16, .4 .5, .43 .94!, .39 .12, .43 .01, .51 .03, .58 .13'],
  e: [0.42, '.04 .12^, .18 .24, .3 .34, .34 .43, .29 .5, .19 .48, .09 .38, .05 .22, .1 .06, .21 0, .33 .03, .42 .13'],
  f: [0.36, '.02 .2^, .14 .52, .24 .8, .25 .94, .2 .99, .14 .95, .12 .8, .12 .5, .11 .1, .1 -.2, .07 -.42, .02 -.48, -.02 -.42, .02 -.28, .12 -.12, .22 -.02, .36 .12'],
  g: [0.54, '.14 .3~, .36 .49!, .24 .5, .11 .44, .04 .28, .06 .1, .16 0, .28 .03, .36 .16, .39 .5!, .38 0, .35 -.3, .28 -.46, .18 -.49, .11 -.42, .14 -.3, .26 -.16, .4 -.05, .48 .04, .54 .13'],
  h: [0.52, '.02 .14^, .12 .5, .2 .8, .2 .95, .14 .99, .09 .92, .08 .7, .07 .3, .06 0!, .1 .26, .18 .43, .28 .48, .35 .42, .36 .26, .36 .1, .4 .01, .47 .03, .52 .13'],
  i: [0.26, '.0 .26~, .1 .6~, o .15 .7, .11 .46~!, .1 .4, .1 .1, .13 .01, .19 .02, .26 .13'],
  j: [0.3, '.0 .26~, .12 .6~, o .18 .7, .14 .46~!, .14 .4, .13 0, .1 -.3, .05 -.46, -.02 -.48, -.05 -.4, .02 -.26, .14 -.12, .24 -.02, .3 .1'],
  k: [0.5, '.02 .14^, .12 .5, .2 .8, .2 .95, .14 .99, .09 .92, .08 .7, .07 .3, .06 0!, .1 .22, .2 .38, .3 .46, .36 .42, .32 .32, .2 .26, .12 .25!, .24 .2, .3 .08, .36 0, .44 .03, .5 .13'],
  l: [0.3, '.02 .14^, .12 .5, .2 .8, .2 .95, .14 .99, .09 .92, .08 .7, .08 .3, .1 .06, .16 0, .23 .02, .3 .13'],
  m: [0.72, '.0 .28~, .05 .46~, .08 .49!, .08 .44, .08 0!, .11 .3, .18 .45, .26 .48, .31 .4, .31 0!, .34 .3, .42 .45, .5 .48, .56 .41, .57 .2, .57 .08, .61 .01, .67 .03, .72 .13'],
  n: [0.52, '.0 .28~, .05 .46~, .08 .49!, .08 .44, .08 0!, .11 .3, .18 .45, .27 .48, .33 .41, .34 .2, .34 .08, .38 .01, .45 .03, .52 .13'],
  o: [0.48, '.14 .3~, .34 .49!, .22 .5, .1 .43, .04 .27, .06 .1, .16 0, .28 .02, .35 .14, .36 .33, .31 .46, .24 .49, .2 .44, .26 .39, .36 .41, .48 .45'],
  p: [0.5, '.0 .28~, .05 .46~, .08 .49!, .08 .44, .07 -.48!, .08 .1, .1 .3, .18 .45, .28 .49, .36 .4, .37 .2, .3 .04, .2 0, .12 .03, .09 .07!, .2 .05, .34 .07, .5 .14'],
  q: [0.56, '.14 .3~, .36 .49!, .24 .5, .11 .44, .04 .28, .06 .1, .16 0, .28 .03, .36 .16, .39 .5!, .38 -.48!, .42 -.36, .46 -.18, .5 -.02, .56 .13'],
  r: [0.44, '.0 .28~, .05 .44, .09 .55!, .14 .49, .19 .48, .25 .53!, .25 .44, .23 .24, .22 .02!, .29 .01, .37 .05, .44 .13'],
  s: [0.42, '.02 .2^, .16 .52!, .26 .34, .31 .18, .26 .04, .15 0, .06 .06!, .18 .03, .32 .06, .42 .13'],
  t: [0.36, '-.04 .38~, -.03 .49~!, .0 .5, .3 .52!, .2 .515~, .17 .6~, .19 .8~!, .17 .6, .15 .1, .17 .01, .25 .02, .36 .13'],
  u: [0.52, '.0 .28~, .05 .46~, .07 .5!, .06 .14, .11 .02, .2 0, .28 .06, .33 .2, .35 .5!, .34 .12, .38 .01, .45 .03, .52 .13'],
  v: [0.46, '.0 .28~, .05 .46~, .07 .5!, .14 .24, .2 .02!, .27 .3, .32 .47, .3 .42, .36 .41, .46 .45'],
  w: [0.64, '.0 .28~, .05 .46~, .07 .5!, .07 .14, .12 .02, .19 .02, .24 .12, .27 .34!, .29 .1, .34 .01, .41 .02, .46 .14, .48 .47, .46 .42, .52 .41, .64 .45'],
  x: [0.52, '.0 .28~, .04 .44~, .1 .5!, .19 .46, .25 .3, .27 .1, .32 .01, .4 .03, .43 .14~, .44 .34~, .44 .49~!, .3 .26, .09 0!, .3 -.02~, .46 .05~, .52 .13~'],
  y: [0.52, '.0 .28~, .05 .46~, .07 .5!, .06 .14, .11 .02, .2 0, .28 .06, .33 .2, .35 .5!, .34 0, .31 -.3, .25 -.45, .16 -.49, .09 -.43, .12 -.31, .24 -.16, .38 -.05, .46 .04, .52 .13'],
  z: [0.46, '.0 .3~, .04 .47~!, .06 .48, .36 .48!, .06 0!, .3 0, .38 .03, .46 .13'],
  'ß': [0.5, '.0 .14~, .04 .02~, .05 -.26!, .06 .2, .08 .7, .14 .93, .24 .99, .33 .94, .35 .82, .28 .68, .2 .64!, .32 .6, .4 .46, .4 .26, .34 .08, .24 0, .14 .03!, .28 .02, .42 .06, .5 .13'],
  // capitals
  A: [0.8, '.0 .02^, .16 .4, .3 .76, .36 .88!, .46 .5, .56 .12, .6 0!, .4 .2~, .15 .36~!, .5 .38, .7 .37, .76 .28~, .8 .13~'],
  B: [0.62, '.0 .78~, .1 .88!, .1 .4, .1 0!, .11 .4~, .12 .86~!, .3 .88, .44 .8, .44 .6, .3 .5, .14 .48!, .38 .46, .5 .34, .5 .14, .38 .02, .2 0, .1 .02!, .3 0~, .5 .04~, .62 .13'],
  C: [0.62, '.54 .74^, .46 .85, .32 .89, .16 .8, .06 .6, .04 .36, .1 .14, .24 .02, .4 0, .52 .06, .62 .14'],
  D: [0.72, '.0 .78~, .1 .88!, .1 .4, .1 0!, .11 .4~, .12 .86~!, .36 .88, .54 .74, .6 .44, .52 .16, .34 .02, .12 0!, .4 0~, .62 .05~, .72 .13'],
  E: [0.58, '.46 .76^, .38 .86, .24 .88, .12 .82, .1 .7, .18 .56, .28 .52!, .14 .48, .04 .36, .06 .14, .18 .02, .34 0, .46 .04, .58 .13'],
  F: [0.62, '.0 .78~, .06 .86~!, .08 .86, .58 .88!, .3 .87~!, .27 .5, .22 0!, .16 .2~, .12 .44~!, .46 .46!, .52 .3~, .62 .13~'],
  G: [0.68, '.54 .74^, .46 .85, .32 .89, .16 .8, .06 .6, .04 .36, .1 .14, .24 .02, .4 0, .52 .1, .56 .38!, .42 .38!, .58 .26~, .68 .13~'],
  H: [0.68, '.0 .78~, .1 .88!, .1 .4, .1 0!, .1 .2~, .1 .44~!, .56 .45!, .57 .7~, .58 .88~!, .57 .4, .55 .06, .6 .01, .68 .13'],
  I: [0.42, '.0 .78~, .02 .87~!, .04 .87, .34 .88!, .2 .88~!, .18 .5, .16 0!, .03 0~!, .05 0, .33 0, .42 .13'],
  J: [0.48, '.0 .78~, .04 .87~!, .06 .87, .4 .88!, .28 .88~!, .26 .4, .22 0, .14 -.3, .06 -.44, -.02 -.42, -.02 -.3, .1 -.14, .26 -.02, .48 .13'],
  K: [0.66, '.0 .78~, .1 .88!, .1 .4, .1 0!, .3 .5~, .54 .88~!, .12 .4!, .4 .12, .5 .02, .58 .03, .66 .13'],
  L: [0.6, '.0 .78~, .1 .88!, .1 .4, .1 .02!, .5 0, .6 .13'],
  M: [0.8, '.0 .02^, .08 .88!, .34 .2!, .6 .88!, .6 .4, .6 0!, .68 .03, .8 .13'],
  N: [0.68, '.0 .02^, .08 .88!, .5 0!, .54 .88!, .62 .7~, .68 .5~'],
  O: [0.68, '.36 .8~, .38 .87!, .24 .87, .12 .8, .04 .56, .06 .26, .18 .04, .34 0, .5 .08, .58 .32, .56 .6, .48 .8, .36 .88, .3 .84, .4 .8, .54 .79, .68 .74~'],
  P: [0.6, '.0 .78~, .1 .88!, .1 .4, .1 0!, .11 .4~, .12 .86~!, .34 .88, .5 .78, .5 .58, .36 .46, .12 .44!, .4 .3~, .6 .13~'],
  Q: [0.74, '.36 .8~, .38 .87!, .24 .87, .12 .8, .04 .56, .06 .26, .18 .04, .34 0, .5 .08, .58 .32, .56 .6, .48 .8, .36 .88~!, .34 .22~!, .52 .04, .62 -.04, .74 .1'],
  R: [0.68, '.0 .78~, .1 .88!, .1 .4, .1 0!, .11 .4~, .12 .86~!, .34 .88, .5 .78, .5 .58, .36 .46, .12 .44!, .3 .34, .46 .06, .54 0, .6 .03, .68 .13'],
  S: [0.62, '.52 .76^, .4 .87, .24 .88, .1 .8, .08 .64, .18 .52, .34 .44, .46 .32, .46 .14, .34 .02, .16 0, .04 .08!, .2 .03~, .44 .04~, .62 .13~'],
  T: [0.62, '.0 .78~, .02 .87~!, .04 .87, .6 .88!, .32 .88~!, .3 .5, .3 .08, .36 0, .46 .03, .56 .13'],
  U: [0.7, '.0 .78~, .06 .88!, .06 .3, .14 .04, .28 0, .42 .06, .5 .3, .52 .88!, .52 .1, .56 .01, .62 .03, .7 .13'],
  V: [0.66, '.0 .78~, .04 .88!, .3 0!, .56 .88!, .62 .74~, .66 .56~'],
  W: [0.9, '.0 .78~, .04 .88!, .2 0!, .38 .7!, .56 0!, .72 .88!, .8 .74~, .86 .56~'],
  X: [0.64, '.0 .78~, .04 .88!, .54 0!, .5 .44~, .56 .88~!, .06 0!, .3 -.02~, .56 .04~, .64 .13~'],
  Y: [0.64, '.0 .78~, .04 .88!, .2 .5, .3 .44, .42 .5, .54 .88!, .5 .2, .44 -.2, .34 -.44, .22 -.48, .16 -.4, .22 -.26, .38 -.12, .52 -.02, .64 .13'],
  Z: [0.6, '.0 .78~, .04 .87~!, .06 .87, .52 .88!, .04 0!, .5 0, .6 .13'],
  // figures, written at .8
  0: [0.5, '.3 .7~, .27 .8!, .12 .74, .04 .5, .06 .2, .16 .02, .28 0, .4 .08, .45 .32, .43 .58, .36 .76, .26 .8, .2 .77~, .36 .72~, .5 .6~'],
  1: [0.4, '.04 .56~, .08 .62^, .24 .8!, .23 .4, .22 .02!, .3 .06~, .4 .14~'],
  2: [0.5, '.06 .6^, .12 .74, .24 .8, .36 .76, .42 .62, .36 .44, .2 .24, .04 0!, .44 0!, .5 .06~'],
  3: [0.5, '.06 .72^, .18 .8, .32 .79, .4 .68, .36 .54, .22 .46!, .36 .42, .44 .28, .4 .1, .28 0, .14 .01, .04 .1'],
  4: [0.52, '.32 .8^!, .04 .24!, .46 .24!, .38 .4~, .36 .56~!, .35 .2, .34 0!, .44 .06~'],
  5: [0.5, '.42 .8^!, .14 .8!, .1 .46!, .22 .52, .34 .5, .44 .38, .44 .16, .34 .02, .18 0, .04 .08'],
  6: [0.5, '.4 .76^, .26 .8, .14 .7, .06 .48, .06 .2, .16 .02, .3 0, .42 .1, .44 .28, .36 .42, .22 .44, .1 .34'],
  7: [0.48, '.02 .7~, .05 .8!, .44 .8!, .32 .52, .22 .2, .2 0'],
  8: [0.5, '.36 .74^, .26 .8, .12 .76, .08 .62, .16 .5, .32 .4, .42 .24, .38 .06, .24 0, .1 .04, .06 .2, .14 .34, .3 .46, .4 .6, .36 .74'],
  9: [0.5, '.42 .62^, .34 .76, .2 .8, .08 .7, .08 .52, .2 .44, .34 .48, .42 .62!, .4 .3, .34 .1, .22 0, .08 .04'],
  // signs
  '.': [0.2, '.02 .12~, .05 .06~, o .08 .03, .14 .08~, .2 .13~'],
  ',': [0.22, '.02 .12~, .05 .06~, o .08 .03, .08 -.06, .03 -.18!, .12 -.04~, .22 .12~'],
  ':': [0.22, '.02 .3~, o .1 .42, .09 .2~, o .08 .03, .16 .08~, .22 .13~'],
  ';': [0.24, '.02 .3~, o .1 .42, .09 .2~, o .08 .03, .08 -.06, .03 -.18!, .14 -.04~, .24 .12~'],
  '!': [0.26, '.06 .7~, .14 .88^!, .1 .5, .09 .24!, .08 .12~, o .08 .03, .16 .08~, .26 .13~'],
  '?': [0.48, '.04 .62~, .08 .74^, .18 .86, .3 .88, .4 .8, .4 .66, .3 .52, .22 .42, .2 .24!, .19 .12~, o .19 .03, .3 .08~, .44 .13~'],
  '-': [0.4, '.02 .28~, .05 .31, .32 .32!, .4 .2~'],
  '‐': [0.4, '.02 .28~, .05 .31, .32 .32!, .4 .2~'],
  '–': [0.6, '.02 .28~, .05 .31, .52 .32!, .6 .2~'],
  '—': [0.86, '.02 .28~, .05 .31, .78 .32!, .86 .2~'],
  '+': [0.5, '.02 .3~, .04 .4!, .44 .4!, .26 .62~!, .24 .18!, .34 .1~, .5 .13~'],
  '=': [0.5, '.02 .44~, .04 .5!, .42 .5!, .06 .3~!, .44 .3!, .5 .2~'],
  '/': [0.42, '.0 -.06^, .42 .92!, .36 .5~, .42 .13~'],
  '(': [0.32, '.3 .96^, .17 .74, .1 .4, .14 .08, .28 -.18!, .3 -.04~, .32 .12~'],
  ')': [0.32, '.02 .96^, .16 .74, .2 .4, .16 .08, .04 -.18!, .2 -.06~, .32 .12~'],
  '%': [0.6, '.1 .52~, .04 .62, .06 .76, .16 .8, .24 .72, .22 .58, .14 .54, .12 .6~, .48 .82~!, .08 -.02!, .3 .1~, .42 .26, .52 .2, .52 .06, .42 .0, .34 .08, .38 .2, .5 .2~, .6 .13~'],
  '&': [0.7, '.56 .36^, .5 .2, .38 .04, .22 0, .08 .06, .04 .2, .12 .36, .3 .5, .38 .66, .34 .8, .24 .86, .16 .8, .16 .66, .26 .46, .44 .18, .56 .02, .64 .04, .7 .13'],
  '€': [0.62, '.5 .66~, .54 .76!, .46 .86, .32 .88, .18 .78, .1 .56, .1 .3, .18 .1, .32 0, .46 .02, .56 .12!, .3 .3~, .0 .5~!, .36 .5!, .04 .34~!, .32 .34!, .5 .24~, .62 .13~'],
  '°': [0.3, '.02 .62~, .08 .74~, .14 .86, .22 .86, .24 .76, .16 .72, .1 .78~, .2 .62~, .3 .5~'],
  '·': [0.2, '.02 .3~, o .1 .4, .14 .26~, .2 .13~'],
  '…': [0.5, '.02 .12~, o .08 .03, .16 .1~, o .22 .03, .3 .1~, o .36 .03, .44 .08~, .5 .13~'],
  '„': [0.36, '.02 .12~, o .08 .03, .07 -.06, .03 -.16!, .14 .06~, o .2 .03, .19 -.06, .15 -.16!, .26 .02~, .36 .13~'],
  '“': [0.36, '.02 .5~, .1 .62~, .06 .72, .1 .84, .14 .88!, o .1 .74, .16 .62~, .2 .72, .24 .84, .28 .88!, o .24 .74, .3 .5~, .36 .2~'],
  '”': [0.36, '.02 .7~, o .1 .84, .1 .74, .06 .64!, .14 .8~, o .24 .84, .24 .74, .2 .64!, .3 .4~, .36 .2~'],
  '"': [0.36, '.02 .7~, .1 .88!, .1 .66!, .2 .76~, .24 .88!, .24 .66!, .3 .4~, .36 .2~'],
  "'": [0.22, '.02 .7~, .1 .88!, .1 .66!, .16 .4~, .22 .2~'],
  '’': [0.22, '.02 .7~, o .1 .84, .1 .74, .06 .64!, .16 .4~, .22 .2~'],
  '‘': [0.22, '.02 .6~, .06 .72, .1 .84, .14 .88!, o .1 .74, .16 .4~, .22 .2~'],
  '×': [0.46, '.0 .28~, .04 .44~!, .06 .44, .34 .08!, .36 .24~, .36 .44~!, .34 .44, .06 .08!, .2 .04~, .36 .06~, .46 .13~'],
  ' ': [0.32, ''],
};

// marks above a letter, drawn on the way into it: [points relative to the mark's centre]
const MARKS = {
  0x308: 'o -.09 0, .0 .02~, o .09 0', // diaeresis: two dots
  0x301: '-.05 -.04^, .07 .08!', // acute
  0x300: '-.07 .08^, .05 -.04!', // grave
  0x302: '-.09 -.04^, .0 .07!, .09 -.04!', // circumflex
  0x30c: '-.09 .07^, .0 -.04!, .09 .07!', // caron
  0x303: '-.1 -.02^, -.05 .04, .0 .0, .05 -.03, .1 .03', // tilde
  0x30a: '-.04 0, .0 .05, .05 0, .0 -.04, -.04 0', // ring
  0x304: '-.09 .0^, .09 .0!', // macron
};

const DOT = 0.032;
/** The weight of the stroke between words: the lightest touch. */
const SKIM = 0.26;

/** Parses a glyph's points into {x, y, c, h} in em (y up); `o x y` makes a dot. */
function parse(src, dx = 0, dy = 0) {
  const out = [];
  if (!src) return out;
  for (const tok of src.split(',')) {
    const t = tok.trim();
    if (!t) continue;
    if (t[0] === 'o') {
      const [, xs, ys] = t.split(/\s+/);
      const x = dx + parseFloat(xs), y = dy + parseFloat(ys), r = DOT;
      out.push(
        { x: x - r * 0.9, y: y - r * 0.4, c: false, h: 1 },
        { x: x - r * 0.3, y: y + r, c: false, h: 1 },
        { x: x + r, y: y + r * 0.2, c: false, h: 1 },
        { x: x + r * 0.2, y: y - r, c: false, h: 1 },
        { x: x - r * 0.8, y: y - r * 0.1, c: false, h: 1 },
      );
      continue;
    }
    const m = t.match(/^(-?[\d.]+)\s+(-?[\d.]+)([!~^]*)$/);
    if (!m) continue;
    const f = m[3] || '';
    out.push({ x: dx + parseFloat(m[1]), y: dy + parseFloat(m[2]), c: f.includes('!'), h: f.includes('~') ? HAIR : f.includes('^') ? 0.7 : 1 });
  }
  return out;
}

const GLYPHS = new Map();
/** A glyph: {w, pts, top} in em; unknown letters fall back to their base letter or a small box. */
export function glyph(ch) {
  let g = GLYPHS.get(ch);
  if (g) return g;
  if (SRC[ch]) g = { w: SRC[ch][0], pts: parse(SRC[ch][1]) };
  else {
    const parts = [...ch.normalize('NFD')];
    const base = parts[0];
    if (base && SRC[base] && parts.length > 1) {
      const [w, src] = SRC[base];
      const body = parse(src);
      const cap = base !== base.toLowerCase();
      const tall = /[bdfhklt]/.test(base);
      const top = cap ? 1.04 : tall ? 1.1 : 0.7;
      const cx = base === 'i' ? 0.16 : base === 'j' ? 0.18 : Math.min(w * 0.5, 0.32) + (cap ? 0.06 : 0.02);
      let pts = body;
      if (base === 'i' || base === 'j') {
        // the dot goes; the marks take its place
        const k = body.findIndex((p, i) => i > 0 && p.h === 1 && body[i - 1].h === HAIR && p.y > 0.6);
        pts = k > 0 ? [...body.slice(0, k), ...body.slice(k + 5)] : body;
      }
      const marks = [];
      for (const mk of parts.slice(1)) {
        const code = mk.codePointAt(0);
        if (MARKS[code]) marks.push(...parse(MARKS[code], cx, top));
      }
      if (marks.length) {
        // the stroke goes up to the marks first, then comes down into the letter
        const lead = { x: cx - 0.2, y: top - 0.16, c: false, h: HAIR };
        const back = { x: (marks[marks.length - 1].x + pts[Math.min(1, pts.length - 1)].x) / 2, y: (top + pts[Math.min(1, pts.length - 1)].y) / 2 + 0.04, c: false, h: HAIR };
        const first = pts[0];
        pts = [{ ...first, h: HAIR }, lead, ...marks, back, ...pts.slice(1)];
      }
      g = { w, pts };
    } else if (base && SRC[base]) g = { w: SRC[base][0], pts: parse(SRC[base][1]) };
    else {
      // unknown: a small open box, so a missing letter is seen, never dropped
      g = { w: 0.5, pts: parse('.02 .1~, .06 0!, .42 0!, .42 .7!, .06 .7!, .06 .04!, .3 .02~, .5 .13~') };
    }
  }
  g.top = Math.max(...g.pts.map(p => p.y), 0.5);
  g.bottom = Math.min(...g.pts.map(p => p.y), 0);
  GLYPHS.set(ch, g);
  return g;
}

// ---------------------------------------------------------------- setting

export const METRIC = { x: 0.5, asc: 0.98, cap: 0.88, desc: 0.48, space: 0.34, track: 0.02, leading: 1.72, slant: 0.2 };

/** Splits `*accent*` markup into words: [{parts: [{text, em}]}], explicit newlines kept. */
export function words(text) {
  const out = [];
  String(text ?? '').split(/(\*[^*]+\*)/).forEach(part => {
    const em = /^\*[^*]+\*$/.test(part);
    const body = em ? part.slice(1, -1) : part;
    body.split(/([ \t\r\n\u00a0\u2009\u202f]+)/).forEach(bit => {
      if (!bit) return;
      if (/^[ \t\r\n\u00a0\u2009\u202f]+$/.test(bit)) { out.push({ space: true, nl: bit.includes('\n') }); return; }
      const last = out[out.length - 1];
      if (last && !last.space) last.parts.push({ text: bit, em });
      else out.push({ parts: [{ text: bit, em }] });
    });
  });
  return out.filter(w => !w.space || w.nl).map(w => (w.space ? { nl: true } : w));
}

function wordWidth(w, track) {
  let x = 0;
  for (const p of w.parts) for (const ch of p.text) x += glyph(ch).w + track;
  return x - track;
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
      if (line.length && x + sp + ww > limit) { lines.push([w]); x = ww; } else { x += (line.length ? sp : 0) + ww; line.push(w); }
    }
    return lines.filter((l, i) => l.length || i === 0);
  };
  const widthOf = l => l.reduce((a, w, i) => a + wordWidth(w, track) + (i ? sp : 0), 0);
  let lines = greedy(maxW);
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

/**
 * Sets a text in the hand. `size` is the em in px (ascenders reach about one em, the x-height is
 * half). Shrinks from `size` to `min` until the text fits `width` in at most `lines` lines and
 * balances them. Returns the set: {size, lines: [{x, y, w}], letters: [{ch, x, y, w, em, line,
 * word}], box: {x, y, w, h}, leading} with (0, 0) at the left of the first baseline, y down.
 */
export function setScript(text, { size = 100, min = size * 0.5, width = 1000, lines = 2, align = 0, leading = METRIC.leading, track = METRIC.track } = {}) {
  const W = words(text);
  let s = size, set = null;
  for (; ; s = Math.max(min, s * 0.95)) {
    set = wrap(W, width / s, lines, track);
    if ((set.fits && set.lines.length <= lines) || s <= min) break;
  }
  const sp = METRIC.space, letters = [], out = [];
  let wi = 0;
  set.lines.forEach((line, li) => {
    const lw = set.widthOf(line) * s;
    const x0 = (width - lw) * align;
    const y = li * leading * s;
    let x = x0;
    line.forEach((w, k) => {
      if (k) x += sp * s;
      for (const p of w.parts) for (const ch of p.text) {
        const g = glyph(ch);
        letters.push({ ch, x, y, w: g.w * s, em: p.em, line: li, word: wi, g });
        x += (g.w + track) * s;
      }
      wi++;
    });
    out.push({ x: x0, y, w: lw });
  });
  const top = -METRIC.asc * s, bottom = (set.lines.length - 1) * leading * s + METRIC.desc * s;
  const x0 = Math.min(...out.map(l => l.x)), x1 = Math.max(...out.map(l => l.x + l.w));
  return { size: s, lines: out, letters, leading: leading * s, box: { x: x0, y: top, w: x1 - x0 + METRIC.slant * s * 0.6, h: bottom - top }, count: letters.length };
}

/**
 * The set text as one stroke, placed with its first baseline's left at (ox, oy): control points
 * for every letter, joined; hairline travel between words and from the end of a line through
 * the gap below it to the start of the next. Returns {ctrl, at: [ctrl index of each letter's
 * first point], ends: [ctrl index after each letter]}.
 */
export function strokeOf(set, ox = 0, oy = 0) {
  const s = set.size, sl = METRIC.slant;
  const ctrl = [], at = [], ends = [];
  const put = (L, p) => ({ x: ox + L.x + (p.x + p.y * sl) * s, y: oy + L.y - p.y * s, c: p.c, h: p.h });
  let prev = null;
  set.letters.forEach((L, k) => {
    const pts = L.g.pts;
    if (!pts.length) { at.push(ctrl.length); ends.push(ctrl.length); return; }
    const first = put(L, pts[0]);
    if (prev) {
      const lastP = ctrl[ctrl.length - 1];
      if (L.line !== prev.line) {
        // to the next line: down below the line just written, back left through the gap, in
        const gap = oy + prev.y + (set.leading * 0.36);
        const right = lastP.x + 0.06 * s, left = first.x - 0.22 * s;
        ctrl.push({ x: right, y: oy + prev.y + 0.14 * s, c: false, h: SKIM });
        ctrl.push({ x: Math.max(left + 0.2 * s, right - 0.45 * s), y: gap, c: false, h: SKIM });
        ctrl.push({ x: Math.min(right - 0.2 * s, left + 0.45 * s), y: gap + 0.03 * s, c: false, h: SKIM });
        ctrl.push({ x: left, y: Math.min(first.y - 0.05 * s, gap + 0.22 * s), c: false, h: SKIM });
      } else if (L.word !== prev.word) {
        // across the space between words: a shallow dip, or over the top of a tall first letter
        const mx = (lastP.x + first.x) / 2;
        const high = pts[0].y > 0.55;
        ctrl.push({ x: mx, y: oy + L.y - (high ? 0.62 : 0.24) * s, c: false, h: SKIM });
      }
    }
    at.push(ctrl.length);
    for (const p of pts) ctrl.push(put(L, p));
    ends.push(ctrl.length);
    prev = L;
  });
  return { ctrl, at, ends };
}

/**
 * Dense points for a set text and, for every letter, the index of its first and last dense
 * point (for timing and for boxes): {pts, from: [], to: []}.
 */
export function scriptPts(set, ox = 0, oy = 0, step = 1.6) {
  const { ctrl, at, ends } = strokeOf(set, ox, oy);
  const { pts, idx } = throughIdx(ctrl, step);
  return { pts, from: at.map(i => idx[Math.min(i, idx.length - 1)] ?? 0), to: ends.map(i => idx[Math.max(0, Math.min(i, idx.length) - 1)] ?? 0) };
}

/** through() that also tells where each control point landed in the dense list. */
export function throughIdx(ctrl, step) {
  // split at corners the same way through() does, keeping indices
  const pts = through(ctrl, step);
  // walk the dense list and find each control point in order (they are passed through exactly)
  const idx = new Array(ctrl.length);
  let j = 0;
  for (let i = 0; i < ctrl.length; i++) {
    const c = ctrl[i];
    let best = j, bd = Infinity;
    for (let k = j; k < Math.min(pts.length, j + 400); k++) {
      const d = Math.abs(pts[k][0] - c.x) + Math.abs(pts[k][1] - c.y);
      if (d < bd) { bd = d; best = k; if (d < 1e-6) break; }
    }
    idx[i] = best;
    j = best;
  }
  return { pts, idx };
}

/** Boxes round the accent words of a set placed at (ox, oy): [{x, y, w, h}]. */
export function accentBoxes(set, ox = 0, oy = 0) {
  const out = [];
  let cur = null;
  set.letters.forEach((L, k) => {
    if (!L.em) { cur = null; return; }
    if (!cur || cur.word !== L.word) {
      cur = { word: L.word, line: L.line, x0: L.x, x1: L.x + L.w, y: L.y, k, last: k };
      out.push(cur);
    } else { cur.x1 = L.x + L.w; cur.last = k; }
  });
  const s = set.size;
  return out.map(c => ({ x: ox + c.x0 + 0.05 * s, y: oy + c.y - 0.62 * s, w: c.x1 - c.x0 + 0.1 * s, h: 0.86 * s, k: c.k, last: c.last }));
}

/** Text without the `*accent*` marks. */
export const plain = text => String(text ?? '').replace(/\*/g, '');

/** The share of a set's lines a time has written, for pacing: letters per second at a size. */
export const writeSeconds = (set, cps = 16) => clamp(set.count / cps, 0.6, 3.2);
