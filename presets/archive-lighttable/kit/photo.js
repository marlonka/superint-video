/**
 * archive-lighttable photographs: the pictures on the plates, slides and strips.
 *
 * Every photograph in the archive is taken in the kit's own city (city.js) and then developed
 * here into the material it survives on. `photo(name, { kind, era, w, h, damage })` renders the
 * named view (`SHOTS`) of the city as it stood in the year `era`, softens it the way an old lens
 * did (sharp in the middle, soft and darker towards the corners), lays the tone curve of its time
 * on it (early plates burn the sky out to white), adds grain, and then makes it one of:
 *
 * - `negative`: a glass negative or a negative film: the tones reversed, the sky dense, the
 *   shadows clear, a warm grey silver;
 * - `positive`: a lantern slide or a black-and-white transparency: warm black shadows;
 * - `print`: a paper print in sepia, seen by reflected light;
 * - `colour`: a colour slide whose dyes have faded towards magenta.
 *
 * Glass is damaged the way old glass is: a corner where the emulsion has flaked off (clear), fine
 * scratches through the emulsion (clear), dust on the glass (dark), a dark band of silvering
 * along the edges. The result is a canvas of transmittance (for transparencies) or reflectance
 * (for prints), built once and cached: archive pictures do not change while you look at them.
 */
import { City, rng, cached, hourLight } from './city.js';

const SIZE = 1280;
let cam = null;
const camera = () => {
  if (!cam) { const c = document.createElement('canvas'); cam = new City(c, SIZE, SIZE, { seed: 'city' }); }
  return cam;
};

const sunwards = (eye, hour, turn = 0, tilt = 0) => {
  const s = hourLight(hour).sun, c = Math.cos(turn), n = Math.sin(turn);
  const d = [s[0] * c - s[2] * n, s[1] + tilt, s[0] * n + s[2] * c];
  return [eye[0] + d[0] * 1000, eye[1] + d[1] * 1000, eye[2] + d[2] * 1000];
};

/**
 * Where the archive's photographers stood. Each is a view of the city (see city.js `view`); the
 * hour is the light they had. Add your own the same way.
 */
export const SHOTS = {
  // over the river from the west, the morning haze lying in the streets
  river: { eye: [-1650, 250, 760], at: [400, 20, 120], fov: 0.6, hour: 8.4, cloud: 0.45, fog: 0.0006, traffic: 0.15 },
  // low on the water at evening, looking up the river at the bridges against the sun
  bridges: { eye: [700, 7, 352], at: sunwards([700, 7, 352], 18.7, 0.1, -0.1), fov: 0.62, hour: 18.7, cloud: 0.35, fog: 0.0007, traffic: 0.3 },
  // up the avenue from the quay at noon, people on the pavements
  avenue: { eye: [3, 6, 285], at: [0, 18, -300], fov: 0.78, hour: 11.6, cloud: 0.5, fog: 0.0006, traffic: 0.4, crowd: 160, upright: true, reach: 900 },
  // a crossing straight from above, people streaming over the zebras
  crossing: { eye: [-357, 78, 223], at: [-360, 0, 216], fov: 1.0, roll: 0.42, hour: 14.6, crowd: 260, crossing: [-360, 216], cycle: 28.8, reach: 200, shadowR: 200, traffic: 0.6 },
  // the towers from the pavement, straight up
  towers: { eye: [6, 1.6, -142], at: [10, 400, -150], fov: 1.3, hour: 13.2, cloud: 0.6, traffic: 0 },
  // across the river from the south bank to the centre: the skyline, for the city growing
  skyline: { eye: [560, 110, 455], at: [30, 55, -150], fov: 0.6, hour: 15.4, cloud: 0.4, fog: 0.00045, traffic: 0.2 },
  // high over the roofs towards the centre in the afternoon
  roofs: { eye: [900, 520, 1400], at: [0, 30, -100], fov: 0.62, hour: 15.2, cloud: 0.5, fog: 0.0005, traffic: 0.3 },
  // along the quay at the water's edge, the near bridge overhead
  quay: { eye: [-470, 3, 330], at: [-200, 10, 352], fov: 0.95, hour: 10.2, cloud: 0.4, crowd: 90, upright: true, reach: 400, traffic: 0.2 },
};

const store = new Map();
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** The city camera's picture of `name` in year `era`, w×h, black and white (or colour). */
function exposure(name, era, w, h, colour, over) {
  const key = `raw:${name}:${era}:${w}x${h}:${colour ? 1 : 0}:${over ? JSON.stringify(over) : ''}`;
  if (store.has(key)) return store.get(key);
  const v = { ...SHOTS[name], ...(over || {}) }, C = camera();
  C.begin(0);
  C.view({ rect: [0, 0, Math.min(w, SIZE), Math.min(h, SIZE)], t: 1200, exposure: 0.02, era: era || 0, ...v, colour, traffic: (era && era < 1925 ? 0 : 1) * (v.traffic ?? 0.4) });
  C.print({ exposure: 1, grain: 0, hal: 0.55, vig: 0, con: 0.22, soft: 0.25, weave: 0, flicker: 0, dust: 0, colour: colour ? 1 : 0 });
  const out = canvasOf(w, h);
  out.getContext('2d').drawImage(C.canvas, 0, 0, Math.min(w, SIZE), Math.min(h, SIZE), 0, 0, w, h);
  store.set(key, out);
  return out;
}

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * A photograph of the city on its material. `name` a key of SHOTS (or `view` for your own),
 * `kind` 'negative' | 'positive' | 'print' | 'colour', `era` the year it was taken (the city as it
 * stood then; also the tone of its time), `w`×`h` px, `damage` 0–1, `seed` for the damage.
 * Returns a cached canvas: transmittance for transparencies, reflectance for prints.
 */
export function photo(name, { kind = 'negative', era = 1931, w = 1200, h = 900, damage = 0.5, seed = '', view = null } = {}) {
  const key = `${name}:${kind}:${era}:${w}x${h}:${damage}:${seed}:${view ? JSON.stringify(view) : ''}`;
  return cached(`photo:${key}`, () => develop(exposure(name, era, w, h, kind === 'colour', view), { kind, era, damage, key }));
}

const developed = new WeakMap();
/**
 * Develops any picture onto the archive's materials, the same way as `photo`: `src` a canvas of
 * the scene as the eye saw it (draw your own subject with Canvas 2D: a shop front, a machine, a
 * product, a crowd), `kind`, `era`, `damage` as for photo. Cached per canvas and options, so
 * draw the source once (in a cached builder), not every frame.
 */
export function develop(src, { kind = 'negative', era = 1931, damage = 0.5, seed = '', key = null } = {}) {
  const k2 = `${kind}:${era}:${damage}:${seed}:${key || ''}`;
  let m = developed.get(src);
  if (!m) { m = new Map(); developed.set(src, m); }
  if (!m.has(k2)) m.set(k2, film(src, kind, era, damage, key || `dev:${k2}`));
  return m.get(k2);
}

/** The development itself: tone, lens, grain, then the material and its wear. */
function film(src, kind, era, damage, key) {
  const w = src.width, h = src.height;
  const old = era ? sm(1950, 1900, era) : 0;
  // the lens: a softer copy for the corners
  const c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.filter = `blur(${(1.2 + old * 1.6) * w / 1200}px)`; g.drawImage(src, 0, 0); g.filter = 'none';
  const B = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h); g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h), A = img.data;
  const R = rng(`grain:${key}`), vig = 0.22 + old * 0.25, ga = 0.05 + old * 0.025;
  for (let y = 0; y < h; y++) {
    const dy = y / h - 0.5;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, dx = x / w - 0.5, r2 = (dx * dx + dy * dy) * 4;
      const soft = sm(0.35, 1.6, r2) * (0.55 + old * 0.45);
      let r = (A[i] + (B[i] - A[i]) * soft) / 255, gg = (A[i + 1] + (B[i + 1] - A[i + 1]) * soft) / 255, b = (A[i + 2] + (B[i + 2] - A[i + 2]) * soft) / 255;
      let v = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      // early plates were blind to blue: the sky burns out; then the curve of the time
      v = v + (1 - v) * old * 0.55 * sm(0.5, 0.85, v);
      const con = 1.08 + old * 0.12;
      v = Math.max(0, Math.min(1, (v - 0.5) * con + 0.5));
      const fall = 1 - vig * Math.pow(r2, 1.4) * 0.5;
      const n = (R() + R() - 1) * ga * (0.35 + 2.6 * v * (1 - v));
      v = Math.max(0, Math.min(1, v * fall + n));
      let o;
      if (kind === 'negative') {
        const t = 0.1 + 0.82 * Math.pow(1 - v, 1.1);
        o = [t, t * 0.985, t * 0.95];
      } else if (kind === 'positive') {
        const t = 0.035 + 0.93 * Math.pow(v, 1.05);
        o = [t, Math.pow(t, 1.04), Math.pow(t, 1.13)];
      } else if (kind === 'print') {
        const p = 0.07 + 0.86 * Math.pow(v, 1.1);
        o = [p * 0.97, Math.pow(p, 1.06) * 0.93, Math.pow(p, 1.18) * 0.84];
      } else {
        // colour slide: the colours of the day a little stronger, then faded: the cyan dye
        // has gone first, so the whole picture leans warm and magenta and its black lifts
        const k = v / Math.max(1e-4, 0.2126 * r + 0.7152 * gg + 0.0722 * b);
        r *= k; gg *= k; b *= k;
        // (the younger the film, the less it has faded)
        const f = Math.max(0, Math.min(1, (1998 - (era || 1965)) / 34)), s = 1.2 + 0.25 * f, m = v;
        r = Math.max(0, m + (r - m) * s); gg = Math.max(0, m + (gg - m) * s); b = Math.max(0, m + (b - m) * s);
        const faded = [0.075 + 0.9 * Math.pow(r, 0.9), 0.05 + 0.86 * Math.pow(gg, 1.04), 0.08 + 0.8 * Math.pow(b, 0.97)];
        const fresh = [0.03 + 0.95 * r, 0.03 + 0.95 * gg, 0.035 + 0.94 * b];
        o = faded.map((c, j) => fresh[j] + (c - fresh[j]) * f);
      }
      A[i] = Math.max(0, Math.min(255, o[0] * 255)); A[i + 1] = Math.max(0, Math.min(255, o[1] * 255)); A[i + 2] = Math.max(0, Math.min(255, o[2] * 255)); A[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (damage > 0) wear(g, w, h, kind, damage, rng(`wear:${key}`));
  return c;
}

/** What time does to the material: flaking, scratches, dust and silvering on glass; dust on slides; scuffs on prints. */
function wear(g, w, h, kind, k, R) {
  const s = Math.min(w, h) / 100;
  g.save();
  if (kind === 'negative' || kind === 'positive') {
    // silvering: a dark band along the edges, uneven
    for (let i = 0; i < 4; i++) {
      const horiz = i < 2, at = i % 2 ? 1 : 0;
      const gr = horiz ? g.createLinearGradient(0, at * h, 0, at ? h - 7 * s : 7 * s) : g.createLinearGradient(at * w, 0, at ? w - 7 * s : 7 * s, 0);
      gr.addColorStop(0, `rgba(40,34,30,${0.35 * k})`); gr.addColorStop(1, 'rgba(40,34,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    // a corner where the emulsion has flaked off: clear glass, a ragged rim
    const cx = R() < 0.5 ? 0 : w, cy = R() < 0.5 ? 0 : h, rr = (6 + R() * 8) * s * k;
    g.fillStyle = 'rgba(250,250,246,0.96)'; g.beginPath();
    for (let j = 0; j <= 24; j++) {
      const a = (j / 24) * Math.PI * 2, r = rr * (0.6 + R() * 0.5) * (j % 3 ? 1 : 0.8);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      j ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.fill();
    // flecks of emulsion gone near it
    for (let j = 0; j < 30 * k; j++) {
      const a = R() * Math.PI * 2, r = rr * (1 + R() * 0.9), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, f = (0.15 + R() * 0.5) * s;
      g.beginPath(); g.ellipse(x, y, f, f * (0.5 + R() * 0.5), R() * 3, 0, Math.PI * 2); g.fill();
    }
    // scratches through the emulsion
    g.strokeStyle = 'rgba(250,250,246,0.7)'; g.lineCap = 'round';
    for (let j = 0; j < 2 + 5 * k; j++) {
      const x0 = R() * w, y0 = R() * h, a = R() * Math.PI * 2, l = (8 + R() * 30) * s;
      g.lineWidth = Math.max(0.8, (0.05 + R() * 0.12) * s);
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.cos(a + 0.2) * l * 0.5, y0 + Math.sin(a + 0.2) * l * 0.5, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); g.stroke();
    }
  }
  // dust on the glass or the film: dark specks, a fibre
  g.fillStyle = 'rgba(30,26,24,0.55)';
  for (let j = 0; j < 12 + 30 * k; j++) {
    const x = R() * w, y = R() * h, f = (0.08 + R() ** 3 * 0.45) * s;
    g.beginPath(); g.ellipse(x, y, f, f * (0.6 + R() * 0.4), R() * 3, 0, Math.PI * 2); g.fill();
  }
  if (R() < 0.7 * k) {
    g.strokeStyle = 'rgba(30,26,24,0.45)'; g.lineWidth = Math.max(0.8, 0.06 * s);
    const x0 = R() * w, y0 = R() * h, l = (4 + R() * 6) * s, a = R() * 6.28;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + Math.cos(a) * l * 0.5, y0 + Math.sin(a) * l * 0.5, x0 + Math.cos(a + 1.3) * l * 0.7, y0 + Math.sin(a + 1.1) * l * 0.7, x0 + Math.cos(a + 0.5) * l, y0 + Math.sin(a + 0.6) * l); g.stroke();
  }
  g.restore();
}
