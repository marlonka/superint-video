// The film: one map, the camera's flight across it, and the beats in the order they are drawn.
// Every frame number comes from a spoken word: cue('word'), cue('word', occurrence, ± frames).
// Offsets (dx, dy) are screen pixels at 1920 × 1080; positions on the map are [longitude, latitude].
//
// This is the sample: four sentences about Portugal, there to show every kind of beat. A new film
// replaces the map in coast.js, the camera and the beats, and keeps the files in lib/.
import { WORDS, FPS } from './cues.js';
import { cues } from './lib/words.js';
import { kmLabel } from './lib/geo.js';
import { BOUNDS, LAND, BORDERS, REGIONS, AT } from './coast.js';
import { hall, plane, sailingShip } from './lib/pieces.js';

const cue = cues(WORDS, FPS);

export function plan({ title } = {}) {
  const map = {
    bounds: BOUNDS,
    land: LAND,
    borders: BORDERS,
    regions: REGIONS,
    compass: [-15.6, 34.4],
    compassSize: 190,
    labels: [
      { text: 'Atlantischer Ozean', at: [-14.2, 37.6], kind: 'sea', size: 62 },
      { text: 'Mittelmeer', at: [3.4, 37.9], kind: 'sea', size: 58 },
      { text: 'Golf von Biskaya', at: [-5.2, 45.3], kind: 'sea', size: 46 },
      { text: 'Portugal', at: [-8.02, 39.95], size: 34, angle: -78 },
      { text: 'Spanien', at: [-3.4, 38.85], size: 58 },
      { text: 'Frankreich', at: [2.3, 46.7], size: 58 },
      { text: 'Marokko', at: [-6.4, 32.7], size: 46 },
      { text: 'Algerien', at: [3.0, 34.4], size: 52 },
      { text: 'Lissabon', at: AT.lisbon, kind: 'city', side: 'left' },
      { text: 'Madrid', at: AT.madrid, kind: 'city' },
      { text: 'Porto', at: AT.porto, kind: 'city', side: 'left' },
      { text: 'Sevilla', at: AT.sevilla, kind: 'city' },
      { text: 'Barcelona', at: AT.barcelona, kind: 'city', side: 'left' },
    ],
  };

  // Camera keys: where it looks from which frame on. A move takes `move` frames and starts on `at`.
  const camera = [
    { at: 0, lon: -11.5, lat: 39.6, zoom: .52 },                                  // home: the region
    { at: cue('Hauptstadt', 1, -4), lon: -9.02, lat: 38.72, zoom: 1.3, move: 24 },   // in on the city
    { at: cue('Von', 1, -6), lon: -6.4, lat: 39.6, zoom: .62, move: 26 },           // out: both ends of the story
    { at: cue('Und', 1, -6), lon: -5.4, lat: 39.9, zoom: .42, move: 26 },           // the whole board for the payoff
  ];

  const toCity = cue('Hauptstadt', 1, -4), toWide = cue('Von', 1, -6), toEnd = cue('Und', 1, -6);
  const beats = [
    // Sentence 1: the home region is painted on its name.
    { kind: 'paint', id: 'home', region: 'portugal', at: cue('Portugal') },
    { kind: 'title', id: 'card', at: 2, end: toCity - 2, fig: 1, text: title || 'Portugal' },
    { kind: 'arrow', id: 'edge', at: cue('Rand', 1, -2), end: toCity - 2, from: [-11.9, 38.3], to: AT.caboDaRoca, toDx: -24, bend: -.16, draw: 10 },
    { kind: 'note', id: 'edgeNote', at: cue('Rand', 1, 4), end: toCity - 2, pin: [-13.6, 38.55], text: 'hier hört\neuropa auf', size: 66, rot: -4 },

    // Sentence 2: in on the city. A tag on its name, a loop around it, the river drawn to the sea.
    { kind: 'ring', id: 'cityRing', at: cue('Lissabon', 1, 4), end: toWide, pin: AT.lisbon, rx: 44, ry: 36 },
    { kind: 'tag', id: 'cityTag', at: cue('Lissabon'), pin: AT.lisbon, dx: 96, dy: -64, text: 'Lissabon', rot: -3 },
    { kind: 'arrow', id: 'river', at: cue('Mündung', 1, -2), end: toWide, from: [-8.62, 39.14], via: [[-8.93, 38.9], [-9.02, 38.74], [-9.2, 38.655]], to: [-9.62, 38.6], draw: 14 },
    { kind: 'note', id: 'riverNote', at: cue('Tejo', 1, -2), end: toWide, pin: [-8.5, 38.93], text: 'der tejo', size: 60, rot: -5 },
    { kind: 'piece', id: 'ship', at: cue('Tejo', 1, 6), end: toWide, piece: sailingShip, size: 176, pin: [-9.86, 38.44], rot: -3 },
    { kind: 'splash', id: 'shipSplash', at: cue('Tejo', 1, 8), end: toWide, pin: [-9.86, 38.44], dy: -10, r0: 112, r1: 146, count: 5 },

    // Sentence 3: out wide. The other end of the story, a dashed line between the two, the distance computed.
    { kind: 'arrow', id: 'route', at: cue('rund', 1, -6), from: AT.lisbon, to: AT.madrid, bend: .2, gap: [30, 34], dashed: true, head: false, draw: 16 },
    { kind: 'piece', id: 'capital', at: cue('Madrid'), piece: hall, size: 132, pin: AT.madrid, dx: 96, dy: -54, rot: 2 },
    { kind: 'tag', id: 'capitalTag', at: cue('Madrid', 1, 4), pin: AT.madrid, dx: 96, dy: 34, text: 'Madrid', rot: 2 },
    { kind: 'ransom', id: 'distance', at: cue('500'), on: { id: 'route', t: .5 }, dy: -78, text: kmLabel(AT.lisbon, AT.madrid).toUpperCase(), size: 84 },
    { kind: 'piece', id: 'plane', at: cue('Luftlinie', 1, -2), end: toEnd + 4, piece: plane, size: 74, flip: true, along: { id: 'route', start: cue('Luftlinie', 1, 2), frames: 26 }, dy: -4 },

    // Sentence 4: the whole board. An X where the line crosses the border, and the closing sheet.
    { kind: 'cross', id: 'borderX', at: cue('einzige'), on: { id: 'route', t: .385 }, size: 22 },
    { kind: 'tag', id: 'borderTag', at: cue('einzige', 1, 6), on: { id: 'route', t: .385 }, dx: -14, dy: 56, text: 'Grenze', rot: -2 },
    { kind: 'sheet', id: 'payoff', at: cue('Strecke', 1, -2), line: 'Zwischen Lissabon und Madrid liegt nur eine', word: 'Grenze', wordAt: cue('Grenze') },
  ];

  return { map, camera, beats };
}
