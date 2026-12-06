/**
 * white-model studio: the table, the model on it and the projector above, built for a frame size
 * and filmed.
 *
 * A dark walnut table in a dark room. On it a base plate of white board, a metre square, and on the
 * plate a model in white plaster: an invented city at 1:1000 (city.js) or a country cut from board
 * (place). Units are centimetres of the model, the plate's middle at the origin, y up, the plate's top
 * at y = 0. A projector hangs above, a little towards the viewer, and casts the picture: the plan on
 * the ground (A.plan, a canvas over the plate), a colour and a rise for each building (A.paint), a
 * line of light (A.sweep) and the part it has lit (A.reveal).
 *
 * makeStudio() builds the room for a frame size; city(c) or slabs(list) put a model on the plate;
 * render(cam, o) films it. Cameras are {at, dist, el, az, fov, shift}: fit() frames the plate in a
 * part of the frame, close() looks at a point, mixCam() blends two.
 */
import { Engine, SIDE } from './engine.js';
import { Geo, prism, ball } from './forms.js';
import { M, v3, lin, clamp, mix } from './m.js';
import { inset, inside } from './geom.js';
import { PLATE } from './city.js';

const D2R = Math.PI / 180;
const mat = (kind, rough = .85, o = {}) => ({ kind, rough, ...o });
const PLASTER = mat('plaster'), BOARD = mat('plate', .85, { flags: 4 }), TABLE = mat('table', .5, { flags: 4 });
/** The plate's thickness (cm). */
export const BASE = 2.2;

// any CSS colour as #rrggbb (a prop may name a colour any way CSS knows)
let cx = null;
export function toHex(c) {
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  cx ??= document.createElement('canvas').getContext('2d');
  cx.fillStyle = '#000'; cx.fillStyle = c;
  const v = cx.fillStyle;
  if (v.startsWith('#')) return v;
  const m = v.match(/[\d.]+/g) || [0, 0, 0];
  return '#' + m.slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, '0')).join('');
}

/** The frame's shape and the part of it the model fills: wide (16:9), tall (9:16) or square. */
export function formatOf(w, h) {
  const a = w / h, wide = a > 1.2, tall = a < .8;
  // [left, top, right, bottom] as parts of the frame
  const zone = wide ? [.345, .02, 1.12, .98] : tall ? [-.06, .4, 1.06, .99] : [.43, .08, 1.14, .92];
  return { wide, tall, square: !wide && !tall, zone, w, h };
}

export function makeStudio(canvas, w, h) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 4096, top: 1024 });
  const Fm = formatOf(w, h);
  // the room behind the table: the walnut in the room's dim light, which the table fades into
  E.clear = lin('#3b3632').map(c => c * .075);
  // the table and the plate
  {
    const g = new Geo(), wood = lin('#3b3632');
    prism(g, [[-400, -400], [400, -400], [400, 400], [-400, 400]], -BASE - 4, -BASE, TABLE, { col: wood, aoFoot: 1 });
    E.mesh(g, { cast: false });
  }
  // the projector: high above the plate, a little to the right and towards the viewer
  const pe = 52 * D2R, pa = -42 * D2R;
  E.proj.dir = [Math.sin(pa) * Math.cos(pe), Math.sin(pe), Math.cos(pa) * Math.cos(pe)];
  E.proj.power = 1.05;
  const white = lin('#f4f2ec'), board = lin('#efede7');
  let height = 0;

  // the plan: a canvas over the plate, 2048 px for its metre; layer() makes another of its kind
  const N = 2048;
  const layer = () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d');
    const pl = {
      cv, ctx, N, S: N / (2 * PLATE),
      /** [x, z] on the plate (cm) → canvas px */
      P: p => [(p[0] + PLATE) * N / (2 * PLATE), (p[1] + PLATE) * N / (2 * PLATE)],
      path(poly) { ctx.beginPath(); poly.forEach((p, i) => { const [x, y] = pl.P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); },
    };
    return pl;
  };
  const plan = layer(), cv = plan.cv;

  const A = {
    E, F: Fm, plan, buildings: [],
    /** A canvas like the plan's, to draw a layer on and lay over the plan (plan.js takes either). */
    layer,
    /** The white the projector casts where nothing else is (linear). */
    wash: [1, .97, .92],
    /** Puts the city (city.js) on the plate. */
    city(c) {
      E.drop(1);
      const g = new Geo(), b = new Geo();
      for (const piece of c.land) prism(g, piece, -BASE, 0, BOARD, { col: board, aoFoot: .9 });
      if (c.water.length) prism(g, c.water, -BASE, -.5, BOARD, { col: board, aoFoot: .7, footH: .4 });
      // bridges: thin decks over the water
      for (const s of c.bridges) {
        const d = [s.b[0] - s.a[0], s.b[1] - s.a[1]], l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l], n = [-u[1] * s.w / 2, u[0] * s.w / 2];
        const a = [s.a[0] - u[0] * .4, s.a[1] - u[1] * .4], e = [s.b[0] + u[0] * .4, s.b[1] + u[1] * .4];
        prism(g, [[a[0] - n[0], a[1] - n[1]], [e[0] - n[0], e[1] - n[1]], [e[0] + n[0], e[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], -.3, .03, PLASTER, { col: white, aoFoot: .8, footH: .2, bottom: true });
      }
      // parks: a low plinth with trees
      for (const p of c.parks) { const q = inset(p.poly, .3); if (q) prism(g, q, 0, .15, PLASTER, { col: white, aoFoot: .8, footH: .15 }); }
      for (const t of c.trees) {
        const y0 = c.parks.some(p => inside(p.poly, [t.x, t.z])) ? .15 : 0;
        prism(g, [[t.x - .05, t.z - .05], [t.x + .05, t.z - .05], [t.x + .05, t.z + .05], [t.x - .05, t.z + .05]], y0, y0 + .5, PLASTER, { col: white, aoFoot: .7, footH: .3 });
        ball(g, [t.x, y0 + .45 + t.r * .9, t.z], t.r, PLASTER, { col: white });
      }
      E.mesh(g);
      for (const bd of c.buildings) for (const p of bd.parts) prism(b, p.poly, p.y0, p.y1, PLASTER, { col: white, id: bd.id, round: bd.round && p.poly.length > 12 });
      E.mesh(b);
      A.buildings = c.buildings;
      height = Math.max(...c.buildings.map(x => x.h));
      A.clear();
      return A;
    },
    /**
     * Puts pieces on the bare plate: slabs {rings: [[x, z], ...][], y0 = 0, h (top), id, round} cut from
     * board, and balls {ball: [x, y, z], r, id}. A piece with an id takes its colour and its rise by it.
     */
    slabs(list) {
      E.drop(1); A.buildings = [];
      const g = new Geo();
      prism(g, [[-PLATE, -PLATE], [PLATE, -PLATE], [PLATE, PLATE], [-PLATE, PLATE]], -BASE, 0, BOARD, { col: board, aoFoot: .9 });
      for (const s of list) {
        if (s.ball) { ball(g, s.ball, s.r, PLASTER, { col: white, id: s.id || 0, seg: 20, rings: 12 }); continue; }
        for (const r of s.rings) prism(g, r, s.y0 || 0, s.h, PLASTER, { col: white, id: s.id || 0, aoFoot: .75, footH: .5, round: !!s.round });
      }
      E.mesh(g);
      height = Math.max(...list.map(s => (s.ball ? s.ball[1] + s.r : s.h)), 0);
      A.clear();
      return A;
    },
    /** Sets every building's colour to the wash and the plan to the wash. */
    clear() {
      const C = E.colours;
      for (let i = 0; i < SIDE * SIDE; i++) { C[i * 4] = A.wash[0]; C[i * 4 + 1] = A.wash[1]; C[i * 4 + 2] = A.wash[2]; C[i * 4 + 3] = 1; }
      E.setColours();
    },
    /**
     * A colour for each building: fn(building) → linear rgb, or null for the wash; a fourth value is
     * how far the building stands out of the plate (0 sunk, 1 whole; default 1).
     */
    paint(fn) {
      const C = E.colours;
      for (const b of A.buildings) {
        if (b.id >= SIDE * SIDE) continue;
        const c = fn(b) || A.wash;
        C[b.id * 4] = c[0]; C[b.id * 4 + 1] = c[1]; C[b.id * 4 + 2] = c[2]; C[b.id * 4 + 3] = c[3] ?? 1;
      }
      E.setColours();
    },
    /** Colours for numbered slabs (place): list of [id, rgb(, rise)]; a colour below zero takes the plan. */
    paintIds(list) {
      const C = E.colours;
      for (const [id, c] of list) { C[id * 4] = c[0]; C[id * 4 + 1] = c[1]; C[id * 4 + 2] = c[2]; C[id * 4 + 3] = c[3] ?? 1; }
      E.setColours();
    },
    /** The plan canvas to the projector (after drawing on it). */
    showPlan() { E.setPlan(cv, -PLATE, -PLATE, 2 * PLATE); },
    /** A sweep line: direction [x, z] in the plane, where it is (cm along it), width, colour (linear). */
    sweep(dir, pos, width = .7, color = [2.2, 2.1, 2]) { const l = Math.hypot(dir[0], dir[1]) || 1; Object.assign(E.sweep, { dir: [dir[0] / l, dir[1] / l], pos, width, color }); },
    /** The projector lights only where dir · p < pos (cm), with a soft edge; reveal() lights all. */
    reveal(dir = [1, 0], pos = 1e4, soft = .5) { const l = Math.hypot(dir[0], dir[1]) || 1; Object.assign(E.reveal, { dir: [dir[0] / l, dir[1] / l], pos, soft }); },
    camOf,
    /** Renders: cam from fit, close or mixCam; o: {focus: [x, y, z] (default the camera's target), blur, fade, power, room}. */
    render(c, o = {}) {
      const cm = camOf(c);
      Object.assign(E.camera, cm);
      E.camera.focus = v3.len(v3.sub(cm.eye, o.focus || cm.at)); E.camera.blur = o.blur ?? 2.4;
      E.proj.power = 1.05 * (o.power ?? 1);
      const r = o.room ?? 1;
      E.room.up = [.075 * r, .077 * r, .085 * r]; E.room.dn = [.02 * r, .02 * r, .023 * r];
      E.room.dir = v3.norm([.6, 1, .3]); E.room.col = [.04 * r, .041 * r, .046 * r];
      E.top.radius = PLATE + 8; E.top.y = Math.max(16, height + 2); E.top.range = E.top.y + BASE + 6; E.top.ao = 1.2; E.top.strength = .9;
      E.proj.radius = PLATE * 1.25 + height * .5;
      E.grade = { exp: o.exposure ?? 1, bloom: .06, thresh: 1.05, knee: .4, sat: 1.03, contrast: 1.03, vig: .28, fade: o.fade ?? 1, fadeTo: [.047, .027, .02], lift: [.003, .003, .004], gain: [1, .995, .985] };
      E.render();
    },
    /** Where a point [x, y, z] (or [x, z] on the plate) lands in the frame (px). */
    project(p) { return E.project(p.length === 3 ? p : [p[0], 0, p[1]]); },
    /** A camera that frames the plate (and what stands on it) in the part fr = [l, t, r, b] of the frame. */
    fit({ el = 31, az = 24, fov = .42, fr = Fm.zone, at = [0, 0, 0], half = PLATE } = {}) {
      const pts = [];
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const y of [-BASE, height * .6]) pts.push([at[0] + x * half, y, at[2] + z * half]);
      let c = { at, dist: half * 4, el, az, fov, shift: [0, 0] };
      const bb = cc => {
        Object.assign(E.camera, camOf(cc));
        const b = [1e9, 1e9, -1e9, -1e9];
        for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / w); b[1] = Math.min(b[1], y / h); b[2] = Math.max(b[2], x / w); b[3] = Math.max(b[3], y / h); }
        return b;
      };
      for (let i = 0; i < 6; i++) { const b = bb(c); c = { ...c, dist: c.dist * Math.max((b[2] - b[0]) / (fr[2] - fr[0]), (b[3] - b[1]) / (fr[3] - fr[1])) }; }
      const b = bb(c);
      c.shift = [(fr[0] + fr[2]) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (fr[1] + fr[3]) / 2];
      return c;
    },
    /** A camera close to a point [x, y, z] of the model. */
    close(at, { dist = 30, el = 24, az = 20, fov = .5 } = {}) { return { at, dist, el, az, fov, shift: [0, 0] }; },
  };
  function camOf(c) {
    const e = c.el * D2R, a = c.az * D2R;
    const eye = [c.at[0] + Math.cos(e) * Math.sin(a) * c.dist, c.at[1] + Math.sin(e) * c.dist, c.at[2] + Math.cos(e) * Math.cos(a) * c.dist];
    return { eye, at: c.at, up: [0, 1, 0], fov: c.fov, shift: c.shift || [0, 0], near: Math.max(.5, c.dist * .03), far: c.dist * 5 + 500 };
  }
  return A;
}

/** Two cameras blended: k = 0 is a, 1 is b. Distance blends on a log scale, so a pull-back is even. */
export function mixCam(a, b, k) {
  k = clamp(k);
  const L = (p, q) => mix(p, q, k);
  return { at: [0, 1, 2].map(i => L(a.at[i], b.at[i])), dist: Math.exp(L(Math.log(a.dist), Math.log(b.dist))), el: L(a.el, b.el), az: L(a.az, b.az), fov: L(a.fov, b.fov), shift: [L(a.shift[0], b.shift[0]), L(a.shift[1], b.shift[1])] };
}
