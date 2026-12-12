/**
 * one-line: the drawings. Each picture is one stroke through authored points in a 100 by 100
 * box (y down) that comes in along the ground at the left (0, 100) and leaves along it at the
 * right (100, 100), so any picture can follow any other on the same line and one can turn into
 * the next. '!' marks a corner, '~' a hairline. Every face here is invented for this preset.
 *
 * Places are wider and are built from parts (a street of houses, hills with a farm and trees,
 * a coast with a lighthouse and a boat), still as one stroke from the left edge to the right.
 */
import { through, ctrlOf, tremble, path, seedOf, hash, clamp, lerp } from './line.js';

// x y[flags], … in the 100 box
const P = {
  // One winding lock becomes a branch behind the ear, then turns back
  // through the bun. Both expressions share that contour exactly.
  // The hairlines along the stem are the return path of the pen.
  kopf: '0 100, 9 98.5, 18 94, 25 88, 30 81, 34 73, 36.5 65, 36.5 58, 32 51, 27.5 41, 28 31, 32 23, 40 16, 50 14, 58 16, 63 21, 54 22, 46 27, 44 34, 45 42, 42 46, 37 44.5, 35 38, 37 35, 40.5 35, 42 38, 40 40~, 39 38~, 38.5 40, 40 41, 41 45, 37.5 50, 37 56, 32 62, 24 63, 18 59, 16 53, 12 49, 4 48!, 8 54, 16 54, 15 46, 18 40, 23 37!, 23 43, 17 48~, 15 55~, 18 59, 23 60, 28 56, 27 49, 22 40, 21 29, 24 23, 27 21.5, 22 20, 17 15, 17 8, 24 3, 32 4, 36 10, 34 17, 26 19, 21 14, 22 10, 27 8, 31 11, 29 14~, 26 13~, 29 12, 34 13, 40.5 9.5, 47 7, 54 6.5, 61 8.5, 66 13.5, 69 20.5, 70 26.5, 70.2 29.5!, 63 27, 55 28!, 62 28, 68 31, 61 34, 56 33!, 61 36, 65 34.8, 65.5 32, 63 33, 64 35, 68 33.7, 70 34.2, 72.5 37.5, 75.4 41, 76.6 42.8!, 74.5 44.2, 72 44.8, 71.6 46.2, 72.9 48.4, 70.7 50!, 72.6 51.6, 71.4 53.8, 70.6 55, 71.8 57.6, 70.6 60.4, 67.5 61.8, 63.5 62.4, 60.6 64.2, 59.8 69, 60.6 75, 64 81, 71 86.5, 81 92, 91 97, 100 100',
  // the same face with her eye closed and a smile: the other drawing of the title
  kopf_b: '0 100, 9 98.5, 18 94, 25 88, 30 81, 34 73, 36.5 65, 36.5 58, 32 51, 27.5 41, 28 31, 32 23, 40 16, 50 14, 58 16, 63 21, 54 22, 46 27, 44 34, 45 42, 42 46, 37 44.5, 35 38, 37 35, 40.5 35, 42 38, 40 40~, 39 38~, 38.5 40, 40 41, 41 45, 37.5 50, 37 56, 32 62, 24 63, 18 59, 16 53, 12 49, 4 48!, 8 54, 16 54, 15 46, 18 40, 23 37!, 23 43, 17 48~, 15 55~, 18 59, 23 60, 28 56, 27 49, 22 40, 21 29, 24 23, 27 21.5, 22 20, 17 15, 17 8, 24 3, 32 4, 36 10, 34 17, 26 19, 21 14, 22 10, 27 8, 31 11, 29 14~, 26 13~, 29 12, 34 13, 40.5 9.5, 47 7, 54 6.5, 61 8.5, 66 13.5, 69 20.5, 70 26.5, 70.2 29.5!, 63 27, 55 28!, 62 28, 68 32, 61 35, 56 33!, 61 35.5, 65 34.8, 66 34, 62 35~, 64 35, 68 33.7, 70 34.2, 72.5 37.5, 75.4 41, 76.6 42.8!, 74.5 44.2, 72 44.8, 71.6 46.2, 72.9 48.2, 69.9 49.3!, 72.8 51.2, 71.5 53.8, 70.6 55, 71.8 57.6, 70.6 60.4, 67.5 61.8, 63.5 62.4, 60.6 64.2, 59.8 69, 60.6 75, 64 81, 71 86.5, 81 92, 91 97, 100 100',
  // a man in profile, looking left: short hair, a beard along the jaw
  kopf2: '0 100, 8 97.5, 17 92.5, 26 86.5, 33.5 80, 38.5 73, 40 66.5, 37 63.5, 32 62.5, 28.6 60.2, 27.2 56.4, 28 53.6, 29.2 52.6, 27.6 51.2, 29.6 49.6!, 27.4 48.2, 28.6 46.5, 28.6 45.4, 26.4 44.6, 22.8 42.6!, 24.6 38.6, 27.2 34.8, 29.8 33.9, 31.6 34.4, 35.4 33.2!, 32.4 31.8, 29.6 31.9, 29.2 29.4!, 29.4 24, 31.4 17.8, 34.2 13.5, 36 10.5, 39.5 10.5, 41 7.8, 45 8.5, 47.5 6, 51.5 7, 55 5.8, 58.5 7.8, 62.5 9.5, 66 13.5, 68.6 20, 69.8 28, 69 36, 67 43, 64.5 50, 63.8 58, 64.6 66, 68 74, 75 83, 85 91, 93 96.5, 100 100',
  // a child in profile, looking right: round head, a curl on top
  kind: '0 100, 11 98.5, 21 94.5, 29 88.5, 34 81.5, 36 74.5, 33 69.5, 28.5 62.5, 26.5 53.5, 27.5 44, 31.5 35.5, 38.5 29, 47.5 25.5, 52.5 24.5, 55.8 21.2, 54.2 17.4, 50.6 18.4, 51.4 22.6, 56 25.2, 62.5 27.5, 68 33, 70.6 39.5!, 67.8 41.4, 65.2 43!, 67.6 44.4, 70.2 44, 72.8 46.8, 73.6 49.4!, 71.6 50.6, 72.2 53, 70.4 54.4!, 71.6 55.8, 70.4 59, 67.6 61.6, 63.4 63, 60.6 65.6, 60.2 71, 63 78, 70 85, 80 91, 90 96, 100 100',
  // a light bulb: thread, glass, the filament hanging from the neck
  birne: '0 100, 20 100, 38 99.5, 41.5 97!, 58.5 95!, 41.5 91.5!, 58.5 89.5!, 41.5 86!, 58.5 84!, 41 81!, 40 76, 32 66, 25.5 53, 25 40, 30 29, 39.5 21.5, 50 19, 60.5 21.5, 70 29, 75 40, 74.5 53, 68 66, 60 76, 59 81!, 55.5 76, 53.5 66, 53 58, 56.5 53, 53.5 48.5, 49.5 52.5, 47 47.5, 44 51.5, 45.5 57, 49 58.5, 52 62, 54.5 73, 58.5 82!, 59.5 90, 57.5 97, 52 99.5, 62 100, 80 100, 100 100',
  // a house with a smoking chimney, a window and a door
  haus: '0 100, 10 100, 17 100!, 17 84!, 25 84!, 25 70!, 38 70!, 38 84!, 25 84!, 17 84!, 17 58!, 50 25!, 66 41!, 66 29!, 63.5 24.5, 66.5 19.5, 72 19.5, 74.5 24, 73 29!, 73 48!, 83 58!, 83 100!, 57 100!, 57 76!, 45 76!, 45 100!, 70 100, 100 100',
  // a tree: trunk and a crown of lobes
  baum: '0 100, 20 100, 40 99.5, 44.5 95!, 46 82, 45.5 70!, 37 69, 28 65.5, 23 57, 26 48!, 21 40, 25 30, 34 25!, 37 16, 46 11, 55 12.5, 61 18!, 70 17, 78 23, 80 32!, 86 39, 85 49, 79 55!, 79 63, 71 68.5, 61 69, 55 70!, 53.5 82, 55.5 95!, 60 99.5, 80 100, 100 100',
  // a heart
  herz: '0 100, 20 99, 38 96, 50 88!, 36 75, 25 62, 21.5 49, 25.5 38, 34.5 32.5, 44 34, 50 42!, 56 34, 65.5 32.5, 74.5 38, 78.5 49, 75 62, 64 75, 50 88!, 62 96, 80 99, 100 100',
  // an open book
  buch: '0 100, 6 97, 12 86!, 12 51!, 31 46, 50 54!, 50 88!, 31 82, 12 86!, 31 82, 50 88!, 69 82, 88 86!, 88 51!, 69 46, 50 54!, 50 88!, 58 97, 70 100, 100 100',
  // a cup on a saucer, steam rising
  tasse: '0 100, 14 99, 24 96.5, 31 95.5!, 30.5 78, 29 58!, 40 54.5, 47 54!, 44.5 47, 48 41, 52.5 36, 52 30, 48 25, 49 19.5!, 53.5 23.5, 56.5 29.5, 56.5 35.5, 52.5 41, 50 46.5, 51.5 54!, 61 54.5, 71 58!, 62 61.5, 50 62.5, 38 61.5, 29 58!, 40 61.5, 60 61.5, 71 58!, 69.5 66, 75 64, 82.5 65, 84 72.5, 78.5 79.5, 69 80, 67.5 95.5!, 78 96.5, 88 98.5, 100 100',
  // a seedling in a pot
  pflanze: '0 100, 20 100, 33 99.5!, 28 75!, 24.5 70.5!, 50 70.5, 50.5 58, 48 50, 38 42, 28.5 42.5!, 37 48.5, 47.5 51.5, 50 46, 51.5 38, 57.5 31, 68 26.5, 74.5 28!, 67 35.5, 55.5 38.5, 52 33, 51 25, 48.5 18, 51.5 13, 55.5 16, 53.5 21, 52 27, 51.5 45, 50.5 70.5, 75.5 70.5!, 72 75!, 67 99.5!, 80 100, 100 100',
  // a lighthouse on rocks
  leuchtturm: '0 100, 14 99, 26 95, 34 96!, 39 92, 42 90!, 43.5 51!, 41 51!, 41 45!, 45 45!, 45 38!, 50 31!, 55 38!, 55 45!, 59 45!, 59 51!, 56.5 51!, 58 90!, 44 88!, 43.5 79!, 57 77!, 56.5 66!, 43.5 64!, 43 56!, 56.5 54!, 58 90!, 61 92, 66 96!, 74 95, 86 99, 100 100',
  // a key standing on its bit
  schluessel: '0 100, 20 100, 44 99.5!, 44 92!, 48 92!, 48 88!, 44 88!, 44 84!, 49.5 84!, 49.5 52!, 42 48, 37 39, 39 28, 47 22, 56 22, 63 28, 64.5 38, 59.5 47, 52.5 52!, 52.5 99.5!, 70 100, 100 100',
};

const PICTURES = {};
for (const [k, src] of Object.entries(P)) {
  PICTURES[k] = src.split(',').map(t => {
    const m = t.trim().match(/^(-?[\d.]+)\s+(-?[\d.]+)([!~^]*)$/);
    return [parseFloat(m[1]), parseFloat(m[2]), m[3] || ''];
  });
}

/** Picture names the props accept (German and English words for each). */
export const NAMES = {
  kopf: 'kopf', gesicht: 'kopf', frau: 'kopf', face: 'kopf', head: 'kopf', woman: 'kopf',
  kopf2: 'kopf2', mann: 'kopf2', man: 'kopf2', profil: 'kopf2',
  kind: 'kind', child: 'kind', kid: 'kind',
  birne: 'birne', idee: 'birne', gluehbirne: 'birne', 'glühbirne': 'birne', bulb: 'birne', idea: 'birne', lampe: 'birne',
  haus: 'haus', zuhause: 'haus', heim: 'haus', house: 'haus', home: 'haus',
  baum: 'baum', tree: 'baum', wald: 'baum',
  herz: 'herz', liebe: 'herz', heart: 'herz', love: 'herz',
  buch: 'buch', book: 'buch', lesen: 'buch', wissen: 'buch',
  tasse: 'tasse', kaffee: 'tasse', tee: 'tasse', cup: 'tasse', coffee: 'tasse', pause: 'tasse',
  pflanze: 'pflanze', keim: 'pflanze', saat: 'pflanze', plant: 'pflanze', seedling: 'pflanze', wachstum: 'pflanze', growth: 'pflanze',
  leuchtturm: 'leuchtturm', lighthouse: 'leuchtturm', orientierung: 'leuchtturm',
  schluessel: 'schluessel', 'schlüssel': 'schluessel', key: 'schluessel', loesung: 'schluessel', 'lösung': 'schluessel',
};

/** The picture a prop word names (falls back to `fallback`). */
export function pictureName(word, fallback = 'birne') {
  const k = String(word ?? '').trim().toLowerCase().replace(/\s+/g, '');
  return NAMES[k] || (PICTURES[k] ? k : fallback);
}

export const hasPicture = k => !!PICTURES[k];

/**
 * A picture as dense points in scene pixels: its 100 box fitted to (x, y, s) where (x, y) is the
 * box's top-left and s its size; `flip` mirrors it (still left to right along the ground).
 * `tremor` is the hand's wobble in px.
 */
export function picture(name, { x = 0, y = 0, s = 100, sx = s, flip = false, tremor = 0, seed = name, step = 1.6 } = {}) {
  const src = PICTURES[name] || PICTURES.birne;
  const list = flip ? [...src].reverse().map(([px, py, f]) => [100 - px, py, f]) : src;
  const ctrl = ctrlOf(list.map(([px, py, f]) => [px * sx / 100, py * s / 100, f]), { x, y });
  const pts = through(ctrl, step);
  return tremor > 0 ? tremble(pts, { amp: tremor, wave: s * 0.22, seed }) : pts;
}

// ---------------------------------------------------------------- places

/**
 * A street, hills with a farm, or a coast, as control points from x0 to x1 along a ground line
 * at y: the place's one stroke. `h` is the height of its tallest part. Returns {ctrl, spots},
 * where spots are named points (a sun, a roof top) the scene may hang things on.
 */
export function place(kind, { x0, x1, y, h, seed = 'place', u = 10.8 }) {
  const sd = seedOf(`${seed}:${kind}`);
  const R = i => hash(sd, i);
  const C = [];
  const put = (x, yy, f = '') => C.push([x, yy, f]);
  const spots = {};
  const W = x1 - x0;
  let i = 0;
  put(x0, y);
  if (kind === 'stadt') {
    // a row of houses and blocks of different heights, windows drawn on the way up the walls,
    // one tall tower with a spire, a tree between two of them
    let x = x0 + W * 0.04;
    put(x, y);
    const n = Math.max(5, Math.round(W / (h * 0.62)));
    const bw = (W * 0.92) / n;
    const tower = Math.floor(n * (0.45 + 0.2 * R(i++)));
    for (let k = 0; k < n; k++) {
      const isTower = k === tower;
      // now and then a tree takes a house's place
      if (!isTower && k > 0 && k < n - 1 && Math.abs(k - tower) > 1 && R(i++) < 0.24) {
        const tx = x + bw / 2, tr = Math.min(bw * 0.36, h * 0.22);
        put(tx - tr * 0.1, y, '!');
        put(tx - tr * 0.1, y - tr * 1.2);
        put(tx - tr * 0.85, y - tr * 1.75);
        put(tx - tr * 0.55, y - tr * 2.6);
        put(tx + tr * 0.25, y - tr * 2.75);
        put(tx + tr * 0.9, y - tr * 2.05);
        put(tx + tr * 0.1, y - tr * 1.2);
        put(tx + tr * 0.1, y, '!');
        x += bw;
        continue;
      }
      const w = bw * (0.8 + 0.14 * R(i++));
      const hh = isTower ? h : h * (0.42 + 0.4 * R(i++));
      const roof = isTower ? 'spire' : R(i++) < 0.45 ? 'gable' : 'flat';
      const top = y - hh;
      // left wall up, with a window on the way
      put(x, y, '!');
      const wy = y - hh * (0.34 + 0.12 * R(i++)), ws = Math.min(w * 0.26, hh * 0.16);
      if (!isTower && hh > h * 0.5) {
        put(x, wy + ws * 0.5, '!');
        put(x + w * 0.28, wy + ws * 0.5, '!');
        put(x + w * 0.28, wy - ws * 0.5, '!');
        put(x + w * 0.28 + ws, wy - ws * 0.5, '!');
        put(x + w * 0.28 + ws, wy + ws * 0.5, '!');
        put(x + w * 0.28, wy + ws * 0.5, '!');
        put(x, wy + ws * 0.5, '!');
      }
      if (isTower) {
        // The minute hand doubles as the way into the clock face.
        const cx = x+w*.5, cy = top + w*.91, r = w*.212;
        put(x,cy,'!'); put(cx,cy,'!');
        put(cx+r*.35,cy+r*.47,'~'); put(cx,cy,'!');
        for(let j=0;j<=16;j++) {
          const a = (j/8-.5)*Math.PI;
          put(cx+Math.cos(a)*r,cy+Math.sin(a)*r,'');
        }
        put(cx-r,cy-r,'~'); put(x,cy-r,'!');
      }
      if (roof === 'gable') {
        put(x, top + w * 0.3, '!');
        put(x+w*.16,top+w*.165,'!');
        put(x+w*.16,top-w*.06,'!');
        put(x+w*.27,top-w*.06,'!');
        put(x+w*.27,top+w*.073,'!');
        put(x + w / 2, top - w * 0.12, '!');
        put(x + w, top + w * 0.3, '!');
      } else if (roof === 'spire') {
        put(x, top + w * 0.6, '!');
        put(x + w * 0.2, top + w * 0.6, '!');
        put(x + w * 0.2, top + w * 0.25, '!');
        put(x + w / 2, top - w * 0.9, '!');
        spots.spire = [x + w / 2, top - w * 0.9];
        put(x + w * 0.8, top + w * 0.25, '!');
        put(x + w * 0.8, top + w * 0.6, '!');
        put(x + w, top + w * 0.6, '!');
      } else {
        put(x, top, '!');
        put(x+w*.57,top,'!');
        put(x+w*.57,top-w*.25,'!');
        put(x+w*.39,top-w*.25,'!');
        put(x+w*.75,top-w*.25,'!');
        put(x+w*.57,top-w*.25,'!');
        put(x+w*.57,top,'!');
        put(x + w, top, '!');
      }
      put(x + w, y, '!');
      // Double back along each threshold without lifting the nib.
      const ax=x+w*.74, ay=y-Math.min(w*.23,hh*.2);
      put(ax+w*.125,y,'!');
      put(ax+w*.125,ay);
      put(ax,ay-w*.085);
      put(ax-w*.125,ay);
      put(ax-w*.125,y,'!');
      x += bw;
    }
    spots.sun = [x0 + W * (0.72 + 0.1 * R(i++)), y - h * 1.25];
  } else if (kind === 'kueste') {
    // the sea in long low waves, a lighthouse on a rock, a boat with a sail
    const lx = x0 + W * (0.66 + 0.08 * R(i++));
    const bx = x0 + W * (0.26 + 0.08 * R(i++));
    let x = x0;
    const wave = h * 0.1;
    const step = h * 0.5;
    const sea = y - h * 0.04;
    let boat = false, tower = false;
    while (x < x1 - step) {
      const nx = x + step;
      if (!boat && x > bx - step * 1.2) {
        boat = true;
        // the boat: hull, mast, sail
        const bw2 = h * 0.42;
        put(bx - bw2 * 0.6, sea, '!');
        put(bx - bw2 * 0.45, sea + wave * 0.5, '!');
        put(bx + bw2 * 0.45, sea + wave * 0.5, '!');
        put(bx + bw2 * 0.6, sea, '!');
        put(bx - bw2 * 0.05, sea, '!');
        put(bx - bw2 * 0.05, sea - h * 0.72, '!');
        put(bx + bw2 * 0.45, sea - h * 0.12, '!');
        put(bx - bw2 * 0.05, sea - h * 0.12, '!');
        put(bx - bw2 * 0.05, sea, '!');
        put(bx + bw2 * 0.7, sea);
        spots.boat = [bx, sea - h * 0.4];
        x = Math.max(x + step * 0.3, bx + bw2 * 0.7);
        continue;
      }
      if (!tower && x > lx - step * 1.2) {
        tower = true;
        const lw = h * 0.16, top = y - h;
        put(lx - lw * 2.2, y - h * 0.08);
        put(lx - lw * 1.6, y - h * 0.16, '!');
        put(lx - lw * 0.62, y - h * 0.2, '!');
        put(lx - lw * 0.45, top + lw * 1.4, '!');
        put(lx - lw * 0.62, top + lw * 1.4, '!');
        put(lx - lw * 0.62, top + lw * 0.9, '!');
        put(lx - lw * 0.38, top + lw * 0.9, '!');
        put(lx - lw * 0.38, top + lw * 0.3, '!');
        put(lx, top - lw * 0.25, '!');
        spots.light = [lx, top + lw * 0.6];
        put(lx + lw * 0.38, top + lw * 0.3, '!');
        put(lx + lw * 0.38, top + lw * 0.9, '!');
        put(lx + lw * 0.62, top + lw * 0.9, '!');
        put(lx + lw * 0.62, top + lw * 1.4, '!');
        put(lx + lw * 0.45, top + lw * 1.4, '!');
        put(lx + lw * 0.62, y - h * 0.2, '!');
        put(lx + lw * 1.7, y - h * 0.15, '!');
        put(lx + lw * 2.3, y - h * 0.06);
        x = Math.max(x + step * 0.3, lx + lw * 2.3);
        continue;
      }
      // a wave: up, a curl, down
      put(x + step * 0.46, sea - wave * (0.6 + 0.4 * R(i++)));
      put(x + step * 0.62, sea - wave * 0.45);
      put(nx, sea);
      x = nx;
    }
    spots.sun = [x0 + W * (0.45 + 0.08 * R(i++)), y - h * 0.95];
  } else {
    // land: rolling hills, a farmhouse, a row of trees, a pine, a fence
    const hx = x0 + W * (0.52 + 0.1 * R(i++));
    let x = x0;
    const hill = (to, hh) => { put((x + to) / 2, y - hh); put(to, y - hh * 0.25); x = to; };
    hill(x0 + W * 0.18, h * 0.34);
    // two round trees
    for (let k = 0; k < 2; k++) {
      const tx = x + h * 0.22, tr = h * (0.16 + 0.04 * R(i++)), gy = y - h * 0.22;
      put(tx - tr * 0.1, gy, '!');
      put(tx - tr * 0.1, gy - tr * 1.1);
      put(tx - tr * 0.8, gy - tr * 1.7);
      put(tx - tr * 0.4, gy - tr * 2.5);
      put(tx + tr * 0.3, gy - tr * 2.6);
      put(tx + tr * 0.85, gy - tr * 1.9);
      put(tx + tr * 0.1, gy - tr * 1.1);
      put(tx + tr * 0.1, gy, '!');
      x = tx + tr;
      put(x, gy);
    }
    hill(hx - h * 0.5, h * 0.3);
    // the farmhouse
    {
      const w = h * 0.62, hh = h * 0.42, gy = y - h * 0.12;
      put(hx - w / 2, gy, '!');
      put(hx - w / 2, gy - hh, '!');
      put(hx, gy - hh - w * 0.42, '!');
      spots.roof = [hx, gy - hh - w * 0.42];
      put(hx + w / 2, gy - hh, '!');
      put(hx + w / 2, gy, '!');
      put(hx + w * 0.12, gy, '!');
      put(hx + w * 0.12, gy - hh * 0.55, '!');
      put(hx - w * 0.12, gy - hh * 0.55, '!');
      put(hx - w * 0.12, gy, '!');
      put(hx + w * 0.5, gy);
      x = hx + w * 0.5;
    }
    // a fence: posts as small ticks along the ground
    const fx = x + h * 0.15;
    for (let k = 0; k < 5; k++) {
      const px = fx + k * h * 0.16, gy = y - h * 0.1;
      put(px, gy, '!');
      put(px, gy - h * 0.14, '!');
      put(px + h * 0.02, gy - h * 0.1, '!');
      put(px + h * 0.14, gy - h * 0.1, '!');
      x = px + h * 0.14;
    }
    put(x + h * 0.06, y - h * 0.1);
    // a pine on the last hill
    const px = x0 + W * 0.9;
    hill(px - h * 0.2, h * 0.38);
    const py = y - h * 0.38;
    put(px - h * 0.02, py, '!');
    put(px - h * 0.02, py - h * 0.06, '!');
    put(px - h * 0.17, py - h * 0.06, '!');
    put(px - h * 0.07, py - h * 0.22, '!');
    put(px - h * 0.13, py - h * 0.22, '!');
    put(px, py - h * 0.46, '!');
    put(px + h * 0.13, py - h * 0.22, '!');
    put(px + h * 0.07, py - h * 0.22, '!');
    put(px + h * 0.17, py - h * 0.06, '!');
    put(px + h * 0.02, py - h * 0.06, '!');
    put(px + h * 0.02, py, '!');
    put(px + h * 0.15, y - h * 0.22);
    spots.sun = [x0 + W * (0.3 + 0.1 * R(i++)), y - h * 0.95];
  }
  put(x1, y);
  return { ctrl: ctrlOf(C), spots };
}

/** Dense points for a place (see place()), with the hand's tremor. */
export function placePts(kind, opts) {
  const { ctrl, spots } = place(kind, opts);
  const pts = through(ctrl, 1.8);
  return { pts: tremble(pts, { amp: (opts.u || 10.8) * 0.09, wave: (opts.u || 10.8) * 9, seed: `${opts.seed}:t` }), spots };
}

export { clamp, lerp, path };
