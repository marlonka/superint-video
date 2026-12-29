// Entry point: the runtime gives a frame, the film draws that moment of scenes/plan.js.
import { defineScene, fontFamily } from '/runtime/scene.js';
import { enableCinema } from '/runtime/cinema.js';
import { makeFilm } from './lib/film.js';
import { plan } from './plan.js';

enableCinema('print-press', { paper: 0.30, paperFibers: 0.35, relief: 0.22, keyLight: 0.12, vignette: 0.16, grain: 0.012, agx: 0.36 });

const canvas = document.getElementById('film');
const css = getComputedStyle(document.documentElement);
const token = name => css.getPropertyValue(name).trim();
const faces = ['600 20px Fraunces', '900 20px Fraunces', '700 20px "Courier Prime"', '700 20px Caveat', '700 20px Jost'];
let film = null, built = '', stage = null;

defineScene({
  props: {
    title: { type: 'text', default: '', label: 'Title on the first card' },
    // The check camera of `superint-video review --camera x,y,zoom`: a close-up of the finished frame, in frame pixels.
    camX: { type: 'number', default: 0, label: 'Check camera x' },
    camY: { type: 'number', default: 0, label: 'Check camera y' },
    camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
  },
  ready: Promise.all(faces.map(f => document.fonts.load(f))),
  render({ frame, width, height, props }) {
    // The serif is the film's main font: the user may choose another in Studio, and a change rebuilds the film.
    const serif = fontFamily('Fraunces, Georgia, serif');
    const key = `${width}x${height}|${serif}|${props.title}`;
    if (key !== built) {
      canvas.width = width; canvas.height = height;
      const look = {
        board: token('--board'), ink: token('--ink'), yellow: token('--yellow'), sheet: token('--sheet'), edge: token('--edge'),
        serif, typer: '"Courier Prime", monospace', marker: 'Caveat, cursive', poster: 'Jost, sans-serif',
      };
      film = makeFilm({ plan: plan(props), look, W: width, H: height });
      stage = new OffscreenCanvas(width, height);
      built = key;
    }
    const ctx = canvas.getContext('2d');
    if (!(props.camZ > 0)) return { actors: film.render(ctx, frame) };
    const actors = film.render(stage.getContext('2d'), frame), z = props.camZ;
    ctx.setTransform(z, 0, 0, z, width / 2 - props.camX * z, height / 2 - props.camY * z);
    ctx.drawImage(stage, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return { actors: actors.map(a => ({ ...a, x: (a.x - props.camX) * z + width / 2, y: (a.y - props.camY) * z + height / 2, w: a.w * z, h: a.h * z })) };
  },
});
