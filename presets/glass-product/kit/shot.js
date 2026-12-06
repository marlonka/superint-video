// Shots on the stage: light rigs placed around the camera like a photographer's strip boxes, the
// sweep (one strip that travels across the product so its highlight runs over glass and metal),
// cameras that orbit and push in, and makeShow(), which sets up a stage with one product.
import { Stage } from './stage.js';
import { makeProduct } from './products.js';
import { M, v3, lin, clamp, smooth, mix, PI } from './m.js';

const rad = d => d * PI / 180;
// A direction from azimuth (around +y, 0 = +z) and elevation, in radians.
export const dirAt = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];

// The camera on an orbit around a target: dist, azimuth, elevation (radians), lens fov (vertical).
export function orbit(target, dist, az, el, { fov = .42, shift = null, blur = 0, focus = null } = {}) {
  const d = dirAt(az, el);
  return { eye: v3.add(target, v3.mul(d, dist)), at: target.slice(), fov, shift, blur, focus, az };
}

// Strip lights around the camera's azimuth (camAz): degrees left (-) or right (+) of the camera,
// elevation in degrees. The sweep strip travels from sweep[0] to sweep[1] degrees as p goes 0 → 1.
// light 0..1 dims the whole rig (reveals), warm 0..1 shifts the key toward tungsten, accent adds a
// coloured rim from behind.
// bars: [degrees off the back, …] adds tall thin strips behind the product that the camera sees
// (with show > 0 in frame()), soft in the depth of field: the studio's light wall. barEl and barLen
// set where they stand and how tall they are (shorter in 9:16 and 1:1, where the type is above).
export function rig(camAz, { light = 1, sweep = null, sweepP = 0, sweepPower = 14, key = 1, rims = 1, top = 1, fill = 1, warm = 0, accent = null, accentPower = 6, bars = null, barPower = 3, barEl = 4, barLen = .3 } = {}) {
  const at = (a, e) => dirAt(camAz + rad(a), rad(e));
  const keyCol = v3.mix(lin('#fff7ee'), lin('#ffd9a8'), warm);
  const S = [
    { key: true, dir: at(-58, 14), axis: [0, 1, 0], width: .07, length: .75, power: 5 * key * light, color: keyCol, soft: .025 },
    { dir: at(-38, 26), axis: [0, 1, 0], width: .26, length: .5, power: .9 * key * light, color: keyCol, soft: .14 },
    { dir: at(64, 18), axis: [0, 1, 0], width: .2, length: .45, power: .32 * fill * light, color: '#eef3ff', soft: .14 },
    { dir: at(150, 12), axis: [0, 1, 0], width: .028, length: .85, power: 8 * rims * light, color: '#f2f6ff', soft: .01 },
    { dir: at(-150, 12), axis: [0, 1, 0], width: .028, length: .85, power: 8 * rims * light, color: '#f2f6ff', soft: .01 },
    { dir: at(180, 7), axis: dirAt(camAz + PI / 2, 0), width: .03, length: 1.15, power: 3.5 * rims * light, color: '#e9eef6', soft: .03 },
    { dir: at(72, 8), axis: [0, 1, 0], width: .05, length: .6, power: 1.8 * fill * light, color: '#e6efff', soft: .03 },
    { dir: at(-10, 72), axis: dirAt(camAz + PI / 2, 0), width: .16, length: .4, power: 2.2 * top * light, color: '#ffffff', soft: .06 },
  ];
  if (accent) S.push({ dir: at(180, 22), axis: dirAt(camAz + PI / 2, 0), width: .05, length: .9, power: accentPower * light, color: accent, soft: .05 });
  if (bars) for (const b of bars) S.push({ bar: true, dir: at(180 + b, barEl), axis: [0, 1, 0], width: .004, length: barLen, power: barPower * light, color: '#f4f7fb', soft: .003 });
  if (sweep) {
    const a = mix(sweep[0], sweep[1], clamp(sweepP));
    // the sweep fades in and out at its ends, so it never pops
    const k = smooth(0, .12, sweepP) * (1 - smooth(.88, 1, sweepP));
    S.push({ dir: at(a, 8), axis: [0, 1, 0], width: .022, length: 1.1, power: sweepPower * k, color: '#ffffff', soft: .006 });
  }
  return S;
}

// One product on the dark stage. o: {product, metal, trim, glow, glass, liquid, sprites}.
export function makeShow(canvas, w, h, o = {}) {
  const S = new Stage(canvas, w, h, { msaa: 4 });
  const P = o.product === false ? null : makeProduct(S, o.product || 'speaker', o);
  const sprites = o.sprites ? S.spriteLayer(o.sprites) : null;
  return {
    S, P, sprites,
    // cam from orbit(); lights from rig(); pose for the product; stage: {halo, show, pool, fade}
    frame(t, { cam, lights, pose = {}, halo = .5, haloCol = '#3c4a5e', haloSize = 9, show = 0, pool = .55, fade = 1, glow = 1, extra = null } = {}) {
      S.camera = { ...S.camera, ...cam };
      S.strips = lights;
      S.fade = fade; S.glow = glow;
      if (P) P.place(pose);
      const b = S.back;
      const camDir = v3.norm(v3.sub(cam.eye, cam.at));
      b.halo = [-camDir[0], .1, -camDir[2], haloSize];
      b.haloCol = v3.mul(lin(haloCol), halo);
      b.show = show;
      S.floor.pool = [0, 0, 2.2, pool];
      S.casters = P ? P.casters() : [];
      if (extra) extra(S);
      S.render(t);
    },
  };
}

// The band of light that runs through a line of type (words from splitWords in a .gloss element):
// p 0 → 1 carries it from left of the line to past its right end.
export function gloss(words, lineWidth, p) {
  const band = -.5 * lineWidth + p * 2.2 * lineWidth;
  for (const w of words) {
    const tw = lineWidth * 3.2, x = w.offsetLeft;
    w.style.backgroundSize = `${tw}px 100%`;
    w.style.backgroundPosition = `${band - x - tw / 2}px 0`;
  }
}

// Keeps the product between two rows of the frame (pixels): steps the camera back if the product is
// taller than the room, then shifts the lens so its top is not above yMin (nor its foot below yMax).
// Used in 9:16 and 1:1, where the type sits above the product.
export function fitBetween(S, cam, pTop, pBot, yMin, yMax) {
  for (let k = 0; k < 4; k++) {
    S.camera = { ...S.camera, ...cam };
    const a = S.project(pTop)[1], b = S.project(pBot)[1];
    const need = (b - a) / (yMax - yMin);
    if (need > 1.002) { const d = v3.sub(cam.eye, cam.at); cam.eye = v3.add(cam.at, v3.mul(d, need)); continue; }
    const sh = cam.shift || [0, 0];
    if (a < yMin) cam.shift = [sh[0], sh[1] - (yMin - a) / S.h];
    else if (b > yMax) cam.shift = [sh[0], sh[1] + (b - yMax) / S.h];
    break;
  }
  return cam;
}

// Shifts the lens so a world point lands on row y (pixels): close-ups below the type.
export function pinTop(S, cam, p, y) {
  for (let k = 0; k < 2; k++) {
    S.camera = { ...S.camera, ...cam };
    const sh = cam.shift || [0, 0];
    cam.shift = [sh[0], sh[1] - (y - S.project(p)[1]) / S.h];
  }
  return cam;
}

export { clamp, smooth, mix, PI, M, v3, lin };
