// The sources: cameras of our own that saw the event, each with a place, a way of moving and a
// look. A security camera on a wall (grey, soft, six pictures a second, interlaced), a phone on a
// balcony (colour, held by hand, sharpened, a little noise), a dashcam in a taxi (a wide bent lens,
// washed colour, the taxi's own motion), a door camera (a fisheye looking down) and a drone
// (straight down or at a slant). Each source has its own clock offset, the way real devices are a
// few seconds out, which the investigation corrects. Pure functions of the world time.
import { v3, clamp, wobble } from './m.js';
import { taxiAt, SPOTS, LAYOUT } from './site.js';

/** Looks per kind of camera (see engine.js NEUTRAL). */
export const LOOKS = {
  cctv: { mono: 1, tint: [.93, 1.02, 1.0], con: 1.22, exp: 1.22, noise: .085, lines: .14, soft: .55, vig: .32, barrel: .12, fill: 1, bloom: .09, thresh: 1.1, fps: 6.25, pix: 1.6 },
  phone: { sat: 1.12, con: 1.06, exp: 1.25, noise: .035, sharp: .45, vig: .15, bloom: .07, thresh: 1.2, fps: 30, ca: .3 },
  dash: { sat: .85, con: 1.1, exp: 1.35, noise: .05, barrel: .38, fill: 1, vig: .4, bloom: .12, thresh: 1, tint: [1.02, 1, .95], lift: [.012, .012, .016], fps: 30, ca: .8, pix: 1.2 },
  door: { sat: .7, con: 1.12, exp: 1.6, noise: .07, barrel: .95, fill: .55, vig: .55, bloom: .14, thresh: .9, tint: [1, .98, 1.05], fps: 15, ca: 1.2, pix: 1.4 },
  drone: { sat: 1.05, con: 1.08, exp: 1.3, noise: .025, sharp: .3, vig: .12, bloom: .06, fps: 30 },
  model: { sat: .9, con: 1.04, exp: 1.25, noise: 0, vig: .2, bloom: .05, fps: 30 },
};

/** A camera's clock: its time steps by its frame rate. */
export const shutter = (t, fps) => Math.floor(t * fps + 1e-6) / fps;

/** The default sources, A to D, with their colour code, kind, place and offset. */
export const SOURCES = {
  A: { kind: 'cctv', name: 'Überwachungskamera', place: 'Apotheke, Nordseite', eye: [-17, 6.2, -LAYOUT.FRONT.z + .4], at: [7, 0, 2], fov: .78, offset: -2.6, color: '#f2b233' },
  B: { kind: 'phone', name: 'Handyvideo', place: 'Balkon, Ostseite', eye: [LAYOUT.FRONT.x - .4, 10.4, -11], at: [11, .5, 4.5], fov: .74, offset: 0, color: '#4cc3d9', tall: true },
  C: { kind: 'dash', name: 'Dashcam', place: 'Taxi, Südstraße', fov: 1.05, offset: 1.4, color: '#9ad14b', moving: true },
  D: { kind: 'door', name: 'Türkamera', place: 'Bäckerei, Südostecke', eye: [27.5, 2.6, LAYOUT.FRONT.z - .3], at: [9, .4, 1], fov: 1.5, offset: -.8, color: '#c49bff' },
  E: { kind: 'drone', name: 'Drohne', place: 'über dem Südring', eye: [-4, 46, 44], at: [7, 0, 3], fov: .62, offset: 3.1, color: '#ff8fb1' },
};

/**
 * The sources a block shows, from a prop like
 * "A Überwachungskamera · Apotheke | B Handyvideo · Balkon": the letter picks the camera (place,
 * look, colour, clock offset), the words after it are its label (name · place). Unknown letters
 * are skipped; an empty prop gives A to D.
 */
export function parseSources(value, fallback = 'ABCD') {
  const out = [];
  const parts = String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);
  for (const p of parts) {
    const m = p.match(/^([A-Ea-e])\b[\s:.)\-–]*(.*)$/);
    if (!m) continue;
    const id = m[1].toUpperCase(), base = SOURCES[id];
    if (!base || out.some(o => o.id === id)) continue;
    const [name, place] = m[2] ? m[2].split(/\s+[·•]\s+/) : [];
    out.push({ ...base, id, name: name?.trim() || base.name, place: place?.trim() ?? (name ? '' : base.place) });
  }
  if (!out.length) for (const id of fallback) out.push({ ...SOURCES[id], id });
  return out;
}

/** The hour of the day a clock text stands for: "21:47:09" → 21.786. The footage's light follows it. */
export function hourOf(clock) {
  const [h, m, s] = String(clock ?? '').split(':').map(v => parseFloat(String(v).replace(',', '.')));
  return Number.isFinite(h) ? h + (m || 0) / 60 + (s || 0) / 3600 : 21.8;
}

/** A source's look at the site's light: its automatic exposure, plus `extra` (freeze, clip …). */
export function lookOf(s, site, extra = {}) {
  const L = LOOKS[s.kind];
  return { ...L, exp: L.exp * (site.exposure ?? 1), ...extra };
}

/**
 * The camera of source `s` at world time t: {eye, at, fov, roll}. The phone shakes in the hand,
 * the dashcam rides the taxi, the others stand still (a mast camera sways a hair in the wind).
 */
export function cameraOf(s, t, o = {}) {
  const k = o.shake ?? 1;
  if (s.kind === 'dash') {
    const c = taxiAt(t), f = [Math.sin(c.yaw), 0, Math.cos(c.yaw)], side = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
    const eye = [c.x + f[0] * .5 - side[0] * .25, 1.32 + (c.moving ? wobble(31, t * 9) * .008 : 0), c.z + f[2] * .5 - side[2] * .25];
    // looks a little left of straight ahead, towards the square
    const yaw = c.yaw + .42 + (o.pan ?? 0);
    return { eye, at: [eye[0] + Math.sin(yaw) * 20, eye[1] - .3 + c.pitch * -20, eye[2] + Math.cos(yaw) * 20], fov: s.fov, roll: c.pitch * .3 };
  }
  let eye = [...s.eye], at = [...s.at];
  if (s.kind === 'phone') {
    // a hand: slow drift, a faster tremor, a jolt at the bang
    const jolt = t > .35 && t < 1.4 ? Math.sin((t - .35) * 9) * Math.exp(-(t - .35) * 3.5) * .5 : 0;
    eye = v3.add(eye, [wobble(5, t * .6) * .05 * k, wobble(6, t * .7) * .04 * k + jolt * .06, wobble(7, t * .5) * .05 * k]);
    at = v3.add(at, [wobble(8, t * .9) * .35 * k + wobble(9, t * 3.1) * .05 * k, wobble(10, t * .8) * .25 * k + jolt * .9, wobble(11, t * .7) * .3 * k]);
    return { eye, at, fov: s.fov * (o.zoom ?? 1), roll: wobble(12, t * .5) * .03 * k };
  }
  return { eye, at, fov: s.fov * (o.zoom ?? 1), roll: 0 };
}

/** Clock text for a world time: base hh:mm:ss + t, as "21:47:12" or with tenths. */
export function clockText(base, t, { tenths = false, frames = 0 } = {}) {
  const [h, m, s] = base.split(':').map(Number);
  let total = h * 3600 + m * 60 + (s || 0) + t;
  total = ((total % 86400) + 86400) % 86400;
  const hh = Math.floor(total / 3600), mm = Math.floor(total % 3600 / 60), ss = Math.floor(total % 60);
  const pad = n => String(n).padStart(2, '0');
  let out = `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
  if (tenths) out += `,${Math.floor((total % 1) * 10)}`;
  if (frames) out += `:${pad(Math.floor((total % 1) * frames))}`;
  return out;
}

/** Bearing from a point to another on the plan, in degrees from north, clockwise. */
export const bearing = (a, b) => ((Math.atan2(b[0] - a[0], -(b[2] - a[2])) * 180 / Math.PI) + 360) % 360;

export { SPOTS };
