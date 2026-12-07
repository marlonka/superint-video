// The pictures on the LED wall: painters for the wall's canvas (w × h px, about 3.4 : 1), called
// every frame by the stage with the beat. The wall is the show's backdrop, never its text: words
// that must be read sit in the graphics layer. Pure functions of the beat and their arguments.
import { dots, hexA, mixHex } from './led.js';
import { C } from './stage.js';

const TAU = Math.PI * 2;

/** A sunburst: rays turning slowly round a centre, rings that leave it on every beat. */
export function burst(g, w, h, B, t, { a = C.magenta, b = C.violet, cx = w / 2, cy = h * .56, rays = 22, spin = .05, rings = true, glow = 1 } = {}) {
  const bg = g.createRadialGradient(cx, cy, 0, cx, cy, w * .62);
  bg.addColorStop(0, mixHex(b, '#ffffff', .1)); bg.addColorStop(.35, mixHex(b, '#120a2a', .45)); bg.addColorStop(1, '#0d0722');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.save(); g.translate(cx, cy); g.rotate(t * spin);
  for (let i = 0; i < rays; i++) {
    const a0 = i / rays * TAU, a1 = (i + .5) / rays * TAU;
    g.fillStyle = hexA(i % 2 ? a : mixHex(a, b, .5), .32);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, w, a0, a1); g.closePath(); g.fill();
  }
  g.restore();
  if (rings) for (let k = 0; k < 4; k++) {
    const f = (B.frac + k) / 4, r = f * w * .55;
    if (B.beat < k) continue;
    g.strokeStyle = hexA(mixHex(a, '#ffffff', .4), (1 - f) * .7); g.lineWidth = 10 * (1 - f) + 2;
    g.beginPath(); g.ellipse(cx, cy, r, r * .9, 0, 0, TAU); g.stroke();
  }
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, h * .55);
  core.addColorStop(0, hexA('#fff1dc', .55 * glow * (.6 + .4 * B.pulse))); core.addColorStop(1, hexA('#fff1dc', 0));
  g.fillStyle = core; g.fillRect(0, 0, w, h);
}

/** Bands of colour sliding sideways, a step per beat: the wall between moments. */
export function bands(g, w, h, B, t, { a = C.violet, b = C.magenta, n = 9 } = {}) {
  g.fillStyle = '#100828'; g.fillRect(0, 0, w, h);
  const step = Math.floor(B.beat) + Math.min(1, B.frac * 4), bw = w / n;
  for (let i = -1; i <= n; i++) {
    const x = (i + step * .5) % (n + 1) * bw - bw * .5;
    const gr = g.createLinearGradient(x, 0, x + bw, h);
    gr.addColorStop(0, hexA(i % 2 ? a : b, .5)); gr.addColorStop(1, hexA(i % 2 ? a : b, .08));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, h); g.lineTo(x + bw * .55, 0); g.lineTo(x + bw * 1.05, 0); g.lineTo(x + bw * .5, h); g.closePath(); g.fill();
  }
}

/** A field of dot-matrix figures: one big value in the middle, lit in `col`. */
export function figure(g, w, h, B, t, { text = '', col = C.gold, base = '#120a2a', p = 1 } = {}) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const s = String(text), d = Math.min(h * .78 / 7, w * .8 / Math.max(5, s.length * 6));
  dots(g, s, w / 2, (h - d * 7) / 2, d, { on: col, off: 'rgba(255,255,255,.06)', align: 'center', glow: .3, p });
}

/** The wall in one contestant's colour: a soft field with their initial in big dots. */
export function colourField(g, w, h, B, t, { col = C.magenta, mark = '' } = {}) {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, mixHex(col, '#120a2a', .35)); gr.addColorStop(1, mixHex(col, '#120a2a', .8));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 3; k++) {
    const f = (B.frac + k) / 3, x = w * (.1 + f * .8);
    g.fillStyle = hexA('#ffffff', .1 * (1 - Math.abs(f - .5) * 2)); g.fillRect(x - 40, 0, 80, h);
  }
  if (mark) dots(g, mark, w / 2, h * .16, h * .68 / 7, { on: hexA('#ffffff', .85), off: null, align: 'center', glow: .2 });
}
