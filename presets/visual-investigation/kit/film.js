// Filming the sources: the world for a scene (an engine on the canvas and the site, rebuilt when
// the frame size changes), one source filmed into a rect at its own frame rate with its own
// look, what its device burns into the picture, and small stills from the footage kept once made
// (the filmstrips of the timeline). Pure functions of the world time and the props.
import { Engine } from './engine.js';
import { Site, taxiAt } from './site.js';
import { LOOKS, lookOf, shutter, cameraOf, clockText } from './cams.js';
import { bySize } from './kit.js';

/** The world of a scene: `const W = world(canvas)`, then `const { E, site } = W(ctx)` per frame. */
export function world(canvas, o = {}) {
  return bySize(ctx => {
    const E = new Engine(canvas, ctx.width, ctx.height, o);
    return { E, site: new Site(E, {}) };
  });
}

/**
 * Films source `src` at world time t into rect [x, y, w, h]: the world as it was at the camera's
 * last frame (its own frame rate), its camera (o.cam: zoom, pan, shake), its look (o.look:
 * freeze, clip, fade …). o.hold films a fixed moment instead. Returns the view (for E.project)
 * with the moment `t` it shows, or null.
 */
export function film(E, site, src, t, rect, o = {}) {
  const fps = LOOKS[src.kind].fps;
  const tt = o.hold != null ? o.hold : shutter(t, fps);
  site.update(tt, { self: src.kind === 'dash' ? 'taxi' : null });
  const cam = cameraOf(src, tt, o.cam || {});
  const v = E.view(cam, rect, lookOf(src, site, o.look || {}));
  return v && Object.assign(v, { t: tt, cam, src });
}

/** The clock a source's device shows at world time t (its error included), as it burns it in. */
export const ownClock = (base, src, t) => clockText(base, t + (src.offset || 0));

/** The taxi's speed (km/h) at world time t, for the dashcam's burned-in line. */
export const taxiSpeed = t => Math.abs(taxiAt(t + .05).x - taxiAt(t - .05).x) / .1 * 3.6;

/**
 * Small stills from the footage, made once per source, moment and size, then reused: the
 * filmstrips of the timeline. get() films into the top left corner of the canvas, copies the
 * picture out and clears the corner again.
 */
export class Stills {
  constructor() { this.map = new Map(); }
  get(E, site, src, t, w, h, o = {}) {
    w = Math.round(w); h = Math.round(h);
    const k = `${src.id}|${t.toFixed(3)}|${w}x${h}|${site.hour}|${o.key || ''}`;
    let c = this.map.get(k);
    if (c) return c;
    c = document.createElement('canvas'); c.width = w; c.height = h;
    film(E, site, src, t, [0, 0, w, h], { hold: t, look: o.look });
    E.end();
    c.getContext('2d').drawImage(E.canvas, 0, 0, w, h, 0, 0, w, h);
    E.clearRect([0, 0, w, h]);
    this.map.set(k, c);
    return c;
  }
}
