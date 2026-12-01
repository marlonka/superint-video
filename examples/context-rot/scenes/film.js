import { defineScene, fontFamily } from '/runtime/scene.js';
import { Stickwerk, GROUPS, FSTRIDE } from './lib/stickwerk.js';
import { Book } from './lib/stitches.js';
import { buildWorld } from './world.js';
import { makeStory } from './story.js';

const canvas = document.querySelector('#cloth');
const layer = new Float32Array(GROUPS * 16);
const floaters = new Float32Array(FSTRIDE * 32);
const look = {
  pitch: 4.6,
  hoop: [0, 0, 1180, 640],
  cloth: [0, 0, 1316, 776],
  linen: [0.150, 0.222, 0.445],
  vig: 0.26,
  grain: 0,
};
const profile = [[0, 0.25], [0.10, 1.65], [0.30, 2.45], [0.81, 2.8], [1, 3.2]];
const steel = [0.81, 0.82, 0.86];
const mix = (a, b, t) => a + (b - a) * t;
let renderer;
let book;
let story;
let builtKey;

function renderNeedle(needle) {
  if (!needle) return 0;
  let count = 0;
  const place = (from, to, startRadius, endRadius, color, metal) => {
    floaters.set([
      from[0], from[1], to[0], to[1], startRadius, endRadius,
      from[2], to[2], color[0], color[1], color[2], metal,
    ], count * FSTRIDE);
    count += 1;
  };
  const dx = Math.cos(needle.angle) * 112;
  const dy = Math.sin(needle.angle) * 112;
  const point = (fraction) => [
    needle.x + dx * fraction,
    needle.y + dy * fraction,
    mix(0.7, 23 + needle.lift * 15, fraction) * (1 - 0.86 * needle.lie) + needle.lift * 8,
  ];
  for (let i = 1; i < profile.length; i += 1) {
    const [u0, r0] = profile[i - 1];
    const [u1, r1] = profile[i];
    place(point(u0), point(u1), r0, r1, steel, i === profile.length - 1 ? 2 : 1);
  }
  const eye = point(0.91);
  const tip = [mix(eye[0] + 30, needle.anchor[0], needle.tension), mix(eye[1] + 45, needle.anchor[1], needle.tension)];
  const cx = (eye[0] + tip[0]) / 2 + 11;
  const cy = (eye[1] + tip[1]) / 2 + 24;
  let previous = eye;
  for (let step = 1; step <= 16; step += 1) {
    const u = step / 16;
    const v = 1 - u;
    const next = [
      v * v * eye[0] + 2 * v * u * cx + u * u * tip[0],
      v * v * eye[1] + 2 * v * u * cy + u * u * tip[1],
      Math.max(0.7, eye[2] * v * v),
    ];
    place(previous, next, 1.24, 1.24, needle.color, 0);
    previous = next;
  }
  return count;
}

defineScene({
  props: {
    title: { type: 'text', default: 'Context Rot', label: 'Filmtitel' },
    subtitle: { type: 'text', default: 'Warum KI im langen Chat den Faden verliert', label: 'Untertitel' },
    rule: { type: 'text', default: 'Nur intern', label: 'Freigabe auf dem Zettel' },
    greeting: { type: 'text', default: 'Liebe Kundinnen\nund Kunden,', label: 'Anrede im ersten Entwurf' },
    camX: { type: 'number', default: 0 },
    camY: { type: 'number', default: 0 },
    camZ: { type: 'number', default: 0 },
  },
  ready: document.fonts.load('780 40px Geist'),
  render({ time, frame, props, width, height }) {
    if (!renderer) renderer = new Stickwerk(canvas, width, height, { ss: 2 });
    const font = fontFamily('Geist, sans-serif');
    const key = JSON.stringify([font, props.title, props.subtitle, props.rule, props.greeting]);
    if (key !== builtKey) {
      book = new Book({ font });
      buildWorld(book, props);
      if (book.groups.length > GROUPS) throw new Error('Das Stickbild überschreitet das Gruppenlimit.');
      const { stitches, ink } = book.buffers();
      renderer.setStitches(stitches);
      renderer.setInk(ink);
      story = makeStory(book);
      builtKey = key;
    }
    for (const group of book.groups) {
      const [progress, x, y, angle, scale] = story.transform(group, time);
      const i = group.id * 4;
      layer[i] = group.n * progress;
      layer[i + 1] = 1;
      layer.set([x, y, angle, scale], GROUPS * 4 + i);
      layer.set(group.pivot ?? [0, 0], GROUPS * 8 + i);
    }
    const cam = props.camZ > 0 ? { x: props.camX, y: props.camY, zoom: props.camZ, rot: 0 } : story.camera(time);
    cam.zoom *= width / 1920;
    renderer.frame({
      cam, frame, look, groups: layer, floaters,
      nFloat: renderNeedle(story.needle(time)),
      light: [-0.52 + 0.035 * Math.sin(time * 0.21), -0.65 + 0.03 * Math.sin(time * 0.15), 0.61],
    });
  },
});
