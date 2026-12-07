// Camera cells: the launch rendered by several cameras at one moment into rectangles of a 2D
// canvas, each finished with its camera's look: a broadcast camera's warmth and bloom, the
// high-speed camera on the mount, the wide lens on the tower, the long-range tracker in
// monochrome with its reticle, the onboard camera's dark round edge, the drone's clean picture.
import { World, scene, stateAt, CAMS, VEHICLE, paintLivery } from './launch.js';
import { hash, clamp } from './m.js';

function grainTile() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 128 + (hash(i * .713, 3.1) - .5) * 120; im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0); return c;
}

/** The looks: CSS filter, bloom, grain, vignette (0..1), round (onboard lens edge), mono. */
export const LOOKS = {
  broadcast: { filter: 'contrast(1.04) saturate(1.06)', bloom: .55, grain: .05, vignette: .28 },
  speed: { filter: 'contrast(1.14) saturate(.82) brightness(1.02)', bloom: .7, grain: .08, vignette: .4 },
  wide: { filter: 'contrast(1.06) saturate(.95)', bloom: .55, grain: .07, vignette: .5 },
  tracker: { filter: 'grayscale(1) contrast(1.45) brightness(1.04)', bloom: .45, grain: .14, vignette: .35, mono: true },
  onboard: { filter: 'contrast(1.1) saturate(.9)', bloom: .6, grain: .1, vignette: .3, round: true },
  clean: { filter: 'contrast(1.02) saturate(1.04)', bloom: .4, grain: .04, vignette: .2 },
};

export class Cells {
  constructor() { this.world = null; this.small = document.createElement('canvas'); this.tiny = document.createElement('canvas'); this.grain = null; }
  ensure() {
    if (this.world) return;
    this.world = new World();
    this.world.setLivery(paintLivery(document.createElement('canvas')), VEHICLE.height);
  }

  /**
   * Draws cells [{cam, x, y, w, h, t?, alpha?}] at moment t into the 2D context g (W × H).
   * Each cell is clipped to its rectangle. Returns the cells with their camera (for projecting).
   */
  draw(g, W, H, cells, { t = 0, light = 'morning', time = 0 } = {}) {
    this.ensure();
    const w = this.world, sc = scene(light);
    w.begin(W, H);
    // one after the other, rendered and finished at once: cells may overlap while they merge
    for (const c of cells) {
      if (c.w < 2 || c.h < 2) continue;
      const tt = c.t ?? t, st = stateAt(tt, light), C = CAMS[c.cam] || CAMS.pad;
      w.shadow(sc, st);
      const cam = C.cam(tt, c.w / c.h);
      if (c.zoom) cam.fov /= c.zoom;
      c.camera = w.view(sc, st, cam, c);
      this.finish(g, c, LOOKS[c.look || C.look], time);
    }
    return cells;
  }

  finish(g, c, L, time) {
    const src = this.world.canvas, { x, y, w, h } = c, a = c.alpha ?? 1;
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.globalAlpha = a; g.filter = L.filter || 'none';
    g.drawImage(src, x, y, w, h, x, y, w, h);
    g.filter = 'none';
    if (L.bloom > 0) {
      const w1 = Math.max(2, Math.round(w / 4)), h1 = Math.max(2, Math.round(h / 4)), w2 = Math.max(2, Math.round(w / 12)), h2 = Math.max(2, Math.round(h / 12));
      for (const [cv, ww, hh, f, k] of [[this.small, w1, h1, 'brightness(.8) contrast(2.6) blur(2px)', .5], [this.tiny, w2, h2, 'brightness(.85) contrast(2.2) blur(3px)', .7]]) {
        if (cv.width !== ww || cv.height !== hh) { cv.width = ww; cv.height = hh; }
        const q = cv.getContext('2d'); q.filter = (L.mono ? 'grayscale(1) ' : '') + f; q.clearRect(0, 0, ww, hh); q.drawImage(src, x, y, w, h, 0, 0, ww, hh); q.filter = 'none';
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = L.bloom * k * a; g.drawImage(cv, x, y, w, h);
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    }
    if (L.vignette > 0) {
      const r = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * .3, x + w / 2, y + h / 2, Math.hypot(w, h) * .62);
      r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(2,3,6,${L.vignette})`);
      g.fillStyle = r; g.fillRect(x, y, w, h);
    }
    if (L.round) {
      const r = g.createRadialGradient(x + w / 2, y + h / 2, Math.hypot(w, h) * .36, x + w / 2, y + h / 2, Math.hypot(w, h) * .52);
      r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(.7, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = r; g.fillRect(x, y, w, h);
    }
    if (L.grain > 0) {
      this.grain ||= grainTile();
      const f = Math.floor(time * 30), ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = L.grain * a;
      g.fillStyle = g.createPattern(this.grain, 'repeat');
      g.translate(x - ox, y - oy); g.fillRect(ox, oy, w, h); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }
}
