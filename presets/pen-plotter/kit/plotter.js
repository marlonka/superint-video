/**
 * pen-plotter machine: a flatbed pen plotter of our own, built from simple parts and seen by a camera.
 *
 * A sheet of drawing paper taped to a powder-coated bed; two aluminium rails along the near and the
 * far edge; a gantry beam across them from far to near, with end blocks, a belt and pulleys; a
 * carriage on the beam with the pen held in two clamp rings on its left side; a low pen station on
 * the left of the sheet with the other pens standing in it. The beam rides left and right, the
 * carriage near and far, the clamp lifts the pen 4.5 mm between lines. Units are centimetres, the
 * sheet's middle at the origin, y up; the plot is in millimetres from the sheet's top left corner
 * (x right, y toward the camera).
 *
 * makePlotter() builds it for a frame size; render(job, t, cam, o) poses it from the job, paints the
 * ink and renders. Cameras are {at, dist, el, az, fov, shift}: fit() frames a rectangle of the sheet,
 * close() looks at the pen, mixCam() blends two.
 */
import { Engine } from './engine.js';
import { Geo, box, lathe } from './forms.js';
import { M, v3, lin, clamp } from './m.js';
import { PENS, RACK, drawInk, stroke, rect } from './plot.js';
import { STRIDE } from './engine.js';

export const PAPER = '#f4f1ea', BED = '#3a3d42';
const D2R = Math.PI / 180;
const OFF = 3.4;   // the pen's axis lies this far (cm) left of the beam's middle
const LIFT = .45;  // how far the pen rises off the paper (cm)

// the sheet, its printed frame and the room for the drawing, per frame shape (mm)
export function sheetFor(w, h) {
  const a = w / h;
  const [SW, SH] = a > 1.2 ? [460, 290] : a < .8 ? [290, 460] : [360, 360];
  const m = 14, frame = [m, m, SW - 2 * m, SH - 2 * m], pad = 12;
  return { SW, SH, frame, area: [m + pad, m + pad, SW - 2 * (m + pad), SH - 2 * (m + pad)], wide: a > 1.2, tall: a < .8 };
}

// a copy of src's triangles into g, moved by m (a rotation and a translation)
function bake(g, src, m) {
  const base = g.data.length / STRIDE, d = src.data;
  for (let i = 0; i < d.length; i += STRIDE) {
    const p = M.point(m, [d[i], d[i + 1], d[i + 2]]), n = v3.norm(M.dir(m, [d[i + 3], d[i + 4], d[i + 5]]));
    g.data.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    for (let k = 6; k < STRIDE; k++) g.data.push(d[i + k]);
  }
  for (const k of src.idx) g.idx.push(base + k);
  return g;
}
const mat = (kind, rough, o = {}) => ({ kind, rough, ...o });
const ANOD = mat('anod', .42), STEEL = mat('steel', .22), ALU = mat('alu', .34, { axis: 'z', cell: .32 });
const dark = lin('#26282c'), anodCol = lin('#2c2e33');

// one pen, tip at the origin: steel nib, black cone, a band and the cap in its colour, a pale body
function penGeo(pen) {
  const g = new Geo(), col = lin(PENS[pen].cap), body = lin('#4f5258'), cone = lin('#2a2c31');
  lathe(g, [[0, 0], [.028, 0], [.034, .22], [.08, .3], [.11, .45], [0, .45]], STEEL, { seg: 16, aoFoot: 1 });
  lathe(g, [[0, .45], [.12, .45], [.3, .86, true], [.46, 1.26, true], [.5, 1.42], [0, 1.42]], mat('plastic', .45), { seg: 28, col: cone, aoFoot: 1 });
  lathe(g, [[0, 1.42], [.53, 1.42], [.54, 1.5, true], [.54, 2.1], [0, 2.1]], mat('plastic', .38), { seg: 28, col, aoFoot: 1 });
  lathe(g, [[0, 2.1], [.55, 2.1], [.55, 9.8], [0, 9.8]], mat('plastic', .5), { seg: 28, col: body, aoFoot: 1 });
  lathe(g, [[0, 9.8], [.6, 9.8], [.62, 9.92, true], [.62, 12.55, true], [.57, 12.92, true], [.36, 13.06, true], [0, 13.1]], mat('plastic', .34), { seg: 28, col, aoFoot: 1 });
  box(g, [.52, 10.4, -.13], [.74, 12.4, .13], STEEL, { ch: .05, aoFoot: 1 });
  return g;
}

export function makePlotter(canvas, w, h, o = {}) {
  const S = sheetFor(w, h), { SW, SH } = S, hw = SW / 20, hh = SH / 20;
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048, top: 1024 });
  const paper = lin(o.paper || PAPER), bed = lin(o.bed || BED);
  E.clear = lin('#24262a');
  const X0 = -hw - 17, X1 = hw + 15, RZ = hh + 7.5;

  // the bed, the sheet and the tape at its corners
  const st = new Geo();
  box(st, [X0, -2.4, -RZ - 4.5], [X1, 0, RZ + 4.5], mat('powder', .6), { ch: .35, col: bed, aoFoot: 1 });
  box(st, [-hw, 0, -hh], [hw, .03, hh], mat('sheet', .88), { ch: .006, col: paper, aoFoot: 1 });
  const tape = box(new Geo(), [-3.4, 0, -1.15], [3.4, .016, 1.15], mat('tape', .8), { ch: .004, col: lin('#d9cca6'), aoFoot: 1 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bake(st, tape, M.mul(M.T(sx * (hw - .6), .03, sz * (hh - .6)), M.RY(sx * sz * 45 * D2R)));
  // the pen station: a low anodised plate on the left with a hole per pen
  const n = RACK.length, rx = -hw - 7.2, gap = 2.6, rz0 = -(n - 1) * gap / 2;
  box(st, [rx - 1.7, 0, rz0 - 2.2], [rx + 1.7, .5, -rz0 + 2.2], ANOD, { ch: .12, col: anodCol, aoFoot: .9 });
  for (let i = 0; i < n; i++) lathe(st, [[0, .5], [.72, .5], [.72, .505], [0, .505]], mat('rubber', .9), { seg: 24, x: rx, z: rz0 + i * gap, col: dark, aoFoot: 1 });
  E.mesh(st, { cast: true });

  // the rails, near and far: aluminium profiles with a slot in each face and a steel rod on top
  for (const s of [-1, 1]) {
    const r = new Geo();
    box(r, [X0 + 1, -1.25, -1.5], [X1 - 1, 1.25, 1.5], mat('alu', .34, { axis: 'x', cell: .28 }), { ch: .1, aoFoot: 1 });
    const rail = E.mesh(r); rail.model = M.T(0, 1.25, s * RZ);
    const rod = new Geo();
    bake(rod, lathe(new Geo(), [[0, X0 + 1.5], [.34, X0 + 1.5], [.34, X1 - 1.5], [0, X1 - 1.5]], STEEL, { seg: 20, aoFoot: 1 }), M.mul(M.T(0, 2.84, s * RZ), M.RZ(-Math.PI / 2)));
    E.mesh(rod);
  }

  // the gantry: beam, end blocks on the rails, belt and pulleys (moves along x)
  const bm = new Geo();
  box(bm, [-2, -2, -RZ], [2, 2, RZ], ALU, { ch: .12, aoFoot: 1 });
  const beam = E.mesh(bm);
  const gg = new Geo();
  for (const s of [-1, 1]) {
    box(gg, [-3.4, 3.2, s * RZ - 2.3], [3.4, 11.4, s * RZ + 2.3], ANOD, { ch: .2, col: anodCol, aoFoot: .85 });
    for (const sx of [-1, 1]) lathe(gg, [[0, 0], [.95, 0], [1.05, .1, true], [1.05, .45, true], [.95, .55], [0, .55]], mat('rubber', .7), { seg: 24, x: sx * 2.1, y: 2.9, z: s * RZ - s * 2.85, col: dark, aoFoot: 1 });
    lathe(gg, [[0, 10.6], [.85, 10.6], [.85, 11.5], [0, 11.5]], STEEL, { seg: 24, z: s * (RZ - 3.6), aoFoot: 1 });
  }
  box(gg, [-.55, 10.6, -RZ + 2.4], [.55, 10.72, RZ - 2.4], mat('rubber', .75), { ch: .02, col: dark, aoFoot: 1 });
  const gantry = E.mesh(gg);

  // the carriage on the beam (moves along z with the pen)
  const cg = new Geo();
  box(cg, [-2.55, 5.4, -3.1], [-2.0, 11.9, 3.1], ANOD, { ch: .1, col: anodCol, aoFoot: .9 });
  box(cg, [-2.55, 10.75, -3.1], [2.6, 12.3, 3.1], ANOD, { ch: .14, col: anodCol, aoFoot: .9 });
  box(cg, [2.05, 8.2, -3.1], [2.6, 12.3, 3.1], ANOD, { ch: .1, col: anodCol, aoFoot: .9 });
  for (const [yy, zz] of [[6.2, -2.4], [6.2, 2.4], [11.2, -2.4], [11.2, 2.4]]) bake(cg, lathe(new Geo(), [[0, 0], [.24, 0], [.24, .12], [0, .14]], STEEL, { seg: 12, aoFoot: 1 }), M.mul(M.T(-2.55, yy, zz), M.RZ(Math.PI / 2)));
  box(cg, [-4.7, 9.7, -1.25], [-2.55, 11.5, 1.25], mat('plastic', .55), { ch: .12, col: lin('#1d1f23'), aoFoot: 1 });
  // the top plate's four screws
  for (const [sx, sz] of [[-1.9, -2.4], [-1.9, 2.4], [1.95, -2.4], [1.95, 2.4]]) lathe(cg, [[0, 12.3], [.26, 12.3], [.26, 12.36], [.2, 12.42], [0, 12.42]], STEEL, { seg: 14, x: sx, z: sz, aoFoot: 1 });
  const carriage = E.mesh(cg);
  // the clamp that lifts with the pen: two rings round it, their arms, a thumb screw
  const kg = new Geo(), ring = [[.58, 0], [.84, 0], [.84, .8], [.58, .8], [.58, 0]];
  for (const yy of [3.1, 8.3]) {
    lathe(kg, ring, ANOD, { seg: 28, x: -OFF, y: yy, col: anodCol, aoFoot: 1 });
    box(kg, [-OFF + .8, yy + .05, -.55], [-2.5, yy + .85, .55], ANOD, { ch: .08, col: anodCol, aoFoot: 1 });
  }
  box(kg, [-OFF + .8, 3.1, -.55], [-2.56, 9.2, .55], ANOD, { ch: .08, col: anodCol, aoFoot: 1 });
  bake(kg, lathe(new Geo(), [[0, 0], [.3, 0], [.3, .7], [.42, .72], [.42, 1.2], [0, 1.2]], STEEL, { seg: 16, aoFoot: 1 }), M.mul(M.T(-OFF, 8.75, .95), M.RX(Math.PI / 2)));
  const clamp_ = E.mesh(kg);

  const pens = {};
  RACK.forEach((p, i) => { pens[p] = { mesh: E.mesh(penGeo(p)), slot: [rx, rz0 + i * gap] }; });

  // where things are on the sheet (mm)
  const toMM = (X, Z) => [(X + hw) * 10, (Z + hh) * 10];
  // home: beside the sheet (wide), or past its far right corner where the carriage, leaning into
  // the picture, covers nothing (tall and square, where the sheet fills the frame's width)
  const geo = { home: S.wide ? toMM(hw + 1.2, 0) : toMM(hw + 1.6, -hh - 1.7), slot: p => toMM(pens[p].slot[0], pens[p].slot[1]) };
  const world = (x, y, yy = .031) => [x / 10 - hw, yy, y / 10 - hh];

  // the pen as the job says: in the clamp over the sheet, or standing in the station
  function pose(st) {
    const tx = st.x / 10 - hw, tz = st.y / 10 - hh, bx = tx + OFF, lift = st.lift * LIFT - st.dip * .9;
    beam.model = M.T(bx, 8.6, 0); gantry.model = M.T(bx, 0, 0);
    carriage.model = M.T(bx, 0, tz); clamp_.model = M.T(bx, lift, tz);
    for (const p of RACK) {
      const P = pens[p];
      P.mesh.model = st.pen === p ? M.T(tx, lift + .03, tz) : M.T(P.slot[0], -.35, P.slot[1]);
    }
    return [tx, lift, tz];
  }

  const ink = document.createElement('canvas'); ink.width = w; ink.height = h;
  const g = ink.getContext('2d');
  const proj = () => {
    const V = E.VP, Y = .031;
    return (x, y) => {
      const X = x / 10 - hw, Z = y / 10 - hh, cw = V[3] * X + V[7] * Y + V[11] * Z + V[15];
      if (cw < .01) return null;
      return [((V[0] * X + V[4] * Y + V[8] * Z + V[12]) / cw * .5 + .5) * w, (.5 - (V[1] * X + V[5] * Y + V[9] * Z + V[13]) / cw * .5) * h];
    };
  };

  const P = {
    E, S, SW, SH, geo, world, pose,
    /** The printed frame of the sheet: a pale line with a millimetre scale along it, crop marks. */
    printed() {
      const [fx, fy, fw, fh] = S.frame, out = [stroke('print', rect(fx, fy, fw, fh))];
      for (let x = 10; x < fw; x += 10) { const l = x % 50 ? 1.6 : 3.2; out.push(stroke('print', [fx + x, fy, fx + x, fy + l]), stroke('print', [fx + x, fy + fh, fx + x, fy + fh - l])); }
      for (let y = 10; y < fh; y += 10) { const l = y % 50 ? 1.6 : 3.2; out.push(stroke('print', [fx, fy + y, fx + l, fy + y]), stroke('print', [fx + fw, fy + y, fx + fw - l, fy + y])); }
      for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [SW, 0, -1, 1], [0, SH, 1, -1], [SW, SH, -1, -1]]) {
        out.push(stroke('print', [cx + dx * 4, cy + dy * 9, cx + dx * 4, cy + dy * 4, cx + dx * 9, cy + dy * 4]));
      }
      return out;
    },
    /** Poses the machine at t, paints the ink, renders. cam from fit/close/mixCam; o: {focus: [x, y] mm or null for the pen, blur, fade, fadeTo, keyAz, keyEl} */
    render(job, t, c, o = {}) {
      const s = job.at(t), tip = pose(s);
      const cm = camOf(c);
      Object.assign(E.camera, cm);
      const f = o.focus ? world(o.focus[0], o.focus[1], 0) : tip;
      E.camera.focus = v3.len(v3.sub(cm.eye, f)); E.camera.blur = o.blur ?? 0;
      // the softbox above and to the left of the camera, the room's light from everywhere
      const d = v3.sub(cm.eye, cm.at), az = Math.atan2(d[0], d[2]) + (o.keyAz ?? -62) * D2R, el = (o.keyEl ?? 44) * D2R, R = 150;
      const center = [0, 2, 0], rad = Math.max(hw, hh) + 20;
      E.key.pos = v3.add(center, [Math.sin(az) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(az) * Math.cos(el) * R]);
      E.key.at = center; E.key.center = center; E.key.radius = rad; E.key.tan = .3;
      E.key.color = [.88, .83, .75]; E.key.on = 1;
      const fa = Math.atan2(d[0], d[2]) + 40 * D2R; E.fill.dir = [Math.sin(fa) * .8, .4, Math.cos(fa) * .8]; E.fill.color = [.05, .055, .06];
      E.room.paper = v3.mul(paper, .85); E.room.ceil = [.35, .36, .38]; E.room.up = [.53, .545, .58]; E.room.dn = v3.mul(paper, .2);
      E.room.boxCol = [4, 3.82, 3.5]; E.room.box = .6;
      E.top.center = [0, 0, 0]; E.top.radius = rad; E.top.y = 40; E.top.range = 60; E.top.ao = 2.6; E.top.strength = .85;
      E.grade = { exp: o.exposure ?? .98, bloom: .03, thresh: 1.5, knee: .5, sat: 1.04, contrast: 1.05, vig: .32, fade: o.fade ?? 1, fadeTo: o.fadeTo || [.957, .945, .918], lift: [.008, .007, .006], gain: [1.01, 1, .978] };
      drawInk(g, job, t, proj(), w, h);
      E.ink = ink;
      E.render();
      return s;
    },
    /** The frame of the sheet and, on its right, room for the parked gantry: what a reading shot shows. */
    readRect(extra = 34) { const [x, y, fw, fh] = S.frame; return [x - 2, y - 2, fw + 4 + extra, fh + 4]; },
    /** Where a sheet point lands in the frame (px). */
    project(x, y) { return E.project(world(x, y)); },
    /** The frame box (px) of a sheet rectangle [x, y, w, h] in mm. */
    box([x, y, bw, bh]) {
      const q = [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]].map(([a, b]) => E.project(world(a, b)));
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
      return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    },
    /** A camera that frames a rectangle of the sheet [x, y, w, h] (mm) in the part fr of the frame. */
    fit(r, { el = 62, az = -4, fov = .5, fr = [.04, .06, .96, .94] } = {}) {
      const pts = [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]]].map(([a, b]) => world(a, b, 0));
      const at = world(r[0] + r[2] / 2, r[1] + r[3] / 2, 0);
      let c = { at, dist: Math.max(r[2], r[3]) / 10 * 1.6, el, az, fov, shift: [0, 0] };
      const bb = cc => {
        Object.assign(E.camera, camOf(cc));
        const b = [1e9, 1e9, -1e9, -1e9];
        for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / w); b[1] = Math.min(b[1], y / h); b[2] = Math.max(b[2], x / w); b[3] = Math.max(b[3], y / h); }
        return b;
      };
      for (let i = 0; i < 4; i++) { const b = bb(c); c = { ...c, dist: c.dist * Math.max((b[2] - b[0]) / (fr[2] - fr[0]), (b[3] - b[1]) / (fr[3] - fr[1])) }; }
      const b = bb(c);
      c.shift = [(fr[0] + fr[2]) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (fr[1] + fr[3]) / 2];
      return c;
    },
    /** A camera close to a point of the sheet (mm). */
    close([x, y], { dist = 26, el = 40, az = -24, fov = .5 } = {}) { return { at: world(x, y, 0), dist, el, az, fov, shift: [0, 0] }; },
  };
  return P;
}

/** The camera for the engine from {at, dist, el, az (degrees), fov, shift}. */
export function camOf(c) {
  const e = c.el * D2R, a = c.az * D2R;
  const eye = [c.at[0] + Math.cos(e) * Math.sin(a) * c.dist, c.at[1] + Math.sin(e) * c.dist, c.at[2] + Math.cos(e) * Math.cos(a) * c.dist];
  return { eye, at: c.at, up: [0, 1, 0], fov: c.fov, shift: c.shift || [0, 0], near: Math.max(.5, c.dist * .04), far: c.dist * 8 + 300 };
}
/** Two cameras blended: k = 0 is a, 1 is b. Distance blends on a log scale, so a pull-back is even. */
export function mixCam(a, b, k) {
  k = clamp(k);
  const L = (p, q) => p + (q - p) * k;
  return { at: [0, 1, 2].map(i => L(a.at[i], b.at[i])), dist: Math.exp(L(Math.log(a.dist), Math.log(b.dist))), el: L(a.el, b.el), az: L(a.az, b.az), fov: L(a.fov, b.fov), shift: [L(a.shift[0], b.shift[0]), L(a.shift[1], b.shift[1])] };
}
/** Where the pen has been lately (mm): an average over the last `span` seconds, for a camera that follows it calmly. */
export function follow(job, t, span = .8, n = 10) {
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { const s = job.at(t - span * i / (n - 1)); x += s.x; y += s.y; }
  return [x / n, y / n];
}
