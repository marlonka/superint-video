// The studio: a sheet of paper swept from the floor up into the wall, one big softbox above and to the
// side of the camera, a dim fill from the other side, and the light of the room. Scenes add their parts
// as meshes or instanced groups, set their transforms each frame and call frame(). Also the camera
// helpers (an orbit, and fit, which pulls a camera so that given points land in a rectangle of the
// frame). From this project's data-sculpture studio (presets/data-sculpture/kit/studio.js), in
// millimetres, with a cooler sweep and section planes.
import { Engine } from './engine.js';
import { M, v3, lin, mix, clamp } from './m.js';
import { Geo, sweep } from './forms.js';

const D2R = Math.PI / 180;

export const LIGHT = { key: [1.25, 1.2, 1.12], fill: [.11, .118, .13], up: [.4, .41, .43], box: [4.6, 4.5, 4.3] };

export function makeStudio(canvas, w, h, o = {}) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: o.shadow ?? 2048, top: 1024 });
  const paper = lin(o.paper || '#e6e8eb');
  E.clear = paper.map(c => c * .8);
  E.room.paper = paper.map(c => c * .92); E.room.ceil = paper.map(c => c * .45);
  E.room.up = LIGHT.up; E.room.dn = v3.mul(paper, .22); E.room.boxCol = LIGHT.box; E.room.box = o.box ?? .55;
  E.fill.color = LIGHT.fill;
  E.key.tan = o.soft ?? .16;
  E.grade = { exp: o.exposure ?? 1, bloom: .05, thresh: 1.3, knee: .5, sat: 1.02, contrast: 1.05, vig: .16, fade: 1, fadeTo: [0, 0, 0], lift: [0, .002, .006], gain: [.995, 1, 1.01] };
  const sheet = E.mesh(sweep(new Geo(), { col: paper, ...(o.sweep || {}) }), { cast: false });
  return {
    E, sheet,
    group: (geo, cap, opt) => E.instances(geo, cap, opt),
    mesh: (geo, opt) => E.mesh(geo, opt),
    // cam from orbit() or fit(); keyAz: degrees from the camera (negative: from its left), keyEl:
    // elevation; center/radius: the part of the set the shadow and the occlusion map cover (mm);
    // clips: section planes [nx, ny, nz, c].
    frame({ cam, keyAz = -50, keyEl = 42, keyDist = 3200, light = 1, center = [0, 60, 0], radius = 260, focus = 0, blur = 0, fade = 1, fadeTo = [0, 0, 0], clips = [] } = {}) {
      Object.assign(E.camera, cam, { focus: focus || cam.focus || 0, blur: blur || cam.blur || 0 });
      E.clips = clips;
      const d = v3.sub(E.camera.eye, E.camera.at), az = Math.atan2(d[0], d[2]) + keyAz * D2R, el = keyEl * D2R;
      E.key.pos = v3.add(center, [Math.sin(az) * Math.cos(el) * keyDist, Math.sin(el) * keyDist, Math.cos(az) * Math.cos(el) * keyDist]);
      E.key.at = center; E.key.center = center; E.key.radius = radius;
      E.key.color = v3.mul(LIGHT.key, light); E.key.on = light > .001 ? 1 : 0;
      const fa = Math.atan2(d[0], d[2]) - keyAz * .8 * D2R;
      E.fill.dir = [Math.sin(fa) * .8, .35, Math.cos(fa) * .8];
      E.top.center = center; E.top.radius = radius; E.top.y = center[1] + radius * 1.6; E.top.range = radius * 3; E.top.ao = radius * .08; E.top.strength = .55;
      E.shadowOffset = radius * .0012;
      E.grade.fade = fade; E.grade.fadeTo = fadeTo;
      E.render();
    },
  };
}

// The camera on an orbit: target, distance, elevation and azimuth (radians), vertical fov.
export function orbit(target, dist, el, az, fov = .42, shift = null) {
  const eye = [target[0] + Math.cos(el) * Math.sin(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.cos(az) * dist];
  return { eye, at: target, fov, shift, near: Math.max(5, dist * .05), far: dist * 12 + 4000 };
}

// Pull a camera in or out along its view, then shift its lens, so that the points land in the frame
// rectangle [x0, y0, x1, y1] (fractions of the frame, y down). A pure function of its inputs.
export function fit(E, cam, pts, [x0, y0, x1, y1]) {
  const box = c => {
    Object.assign(E.camera, c);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / E.w); b[1] = Math.min(b[1], y / E.h); b[2] = Math.max(b[2], x / E.w); b[3] = Math.max(b[3], y / E.h); }
    return b;
  };
  let c = { ...cam, shift: [0, 0] };
  for (let i = 0; i < 4; i++) {
    const b = box(c), f = Math.max((b[2] - b[0]) / (x1 - x0), (b[3] - b[1]) / (y1 - y0));
    c = { ...c, eye: v3.add(c.at, v3.mul(v3.sub(c.eye, c.at), f)) };
    const dist = v3.len(v3.sub(c.eye, c.at));
    c.near = Math.max(5, dist * .05); c.far = dist * 12 + 4000;
  }
  const b = box(c);
  c.shift = [(x0 + x1) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (y0 + y1) / 2];
  Object.assign(E.camera, c);
  return c;
}

// The corners of a box (for fit).
export const corners = ([x0, y0, z0], [x1, y1, z1]) => {
  const P = [];
  for (const X of [x0, x1]) for (const Y of [y0, y1]) for (const Z of [z0, z1]) P.push([X, Y, Z]);
  return P;
};

// A colour as sRGB 0..1 (for the grade's fade to the paper), and as a linear tint.
export const rgb = hex => { const n = parseInt(String(hex).replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const tint = hex => { const c = lin(hex); return [c[0], c[1], c[2], 1]; };
export { M, v3, lin, mix, clamp };
