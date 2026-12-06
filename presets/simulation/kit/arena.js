/**
 * simulation arena: the set and the creatures, built for a frame size and filmed.
 *
 * A round board of matt slate (45 cm from the middle to its edge), a scale printed round its edge and
 * fine rings on it, in a turned walnut rim, on a dark table under one big softbox. On the board the
 * creatures: our own small walkers, a long enamel shell with a seam down its back over a graphite
 * body, a short shield behind the head, two feelers, six legs that step in two alternating threes.
 * No eyes, no face.
 * The enamel's colour says what a creature is (its trait, its kind, whether it is ill). Pale grains
 * are their food. Units are centimetres, the board's middle at the origin, y up, the board's top at
 * y = 0.
 *
 * makeArena() builds it for a frame size; render(state, food, cam, o) poses the creatures from a
 * simulation step (sim.js) and renders. Cameras are {at, dist, el, az, fov, shift}: fit() frames the
 * board in a part of the frame, close() looks at a point on it, mixCam() blends two.
 */
import { Engine } from './engine.js';
import { Geo, lathe, ellipsoid, tube } from './forms.js';
import { M, v3, lin, clamp, mix } from './m.js';
import { F } from './sim.js';

export const R = 45, RIM = 2.6;
const D2R = Math.PI / 180;
const mat = (kind, rough, o = {}) => ({ kind, rough, ...o });
const ENAMEL = mat('enamel', .3), GRAPHITE = mat('graphite', .62, { flags: 8 });
const CS = 1.2; // the creatures' size: a body is 2.8 cm long at 1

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

/** The frame's shape and the part of it the board fills: wide (16:9), tall (9:16) or square. */
export function formatOf(w, h) {
  const a = w / h, wide = a > 1.2, tall = a < .8;
  // [left, top, right, bottom] as parts of the frame
  const zone = wide ? [.39, .05, .985, .95] : tall ? [-.03, .33, 1.03, .965] : [.42, .1, 1.06, .9];
  // for a block with a chart in its column: in 9:16 the board sits lower
  const low = tall ? [.03, .5, .97, .985] : zone;
  return { wide, tall, square: !wide && !tall, zone, low, w, h };
}

// the creature: shell, shield, head and feelers in one shape (head and feelers keep their graphite)
function creatureGeo() {
  const g = new Geo(), white = [1, 1, 1], shield = [.8, .8, .8], dark = lin('#2e2b29');
  ellipsoid(g, [0, .4, -.2], [.82, .5, 1.12], ENAMEL, { seg: 28, rings: 12, cut: -.22, col: white, aoFoot: .5 });
  ellipsoid(g, [0, .42, .78], [.6, .33, .4], ENAMEL, { seg: 24, rings: 8, cut: -.3, col: shield, aoFoot: .6 });
  ellipsoid(g, [0, .37, 1.2], [.34, .24, .29], GRAPHITE, { seg: 18, rings: 6, cut: -.4, col: dark, aoFoot: .6 });
  for (const s of [-1, 1]) {
    tube(g, [[s * .14, .46, 1.38], [s * .2, .54, 1.56], [s * .36, .62, 1.88], [s * .6, .6, 2.2], [s * .84, .52, 2.44]], .05, .03, GRAPHITE, { seg: 5, col: dark });
  }
  return g;
}
// one leg, the left ones as built, from the hip (at the origin) out along +x to the foot
function legGeo() {
  const g = new Geo();
  tube(g, [[0, 0, 0], [.26, .1, 0], [.52, .15, 0], [.76, .01, 0], [.95, -.19, 0], [1.05, -.27, 0]], .07, .033, GRAPHITE, { seg: 6, col: lin('#38332f') });
  return g;
}
function grainGeo() {
  return ellipsoid(new Geo(), [0, .08, 0], [.22, .14, .34], mat('grain', .5), { seg: 14, rings: 5, cut: -.55, col: lin('#ecdcbc'), aoFoot: .7 });
}
// hips: [x, z, base yaw (degrees, + is forward), size, group of the tripod]
const HIPS = [[.34, .5, 38, .92, 0], [.38, .1, -4, 1, 1], [.34, -.28, -42, 1.12, 0]];

/**
 * Builds the arena for a frame of w × h. palette: hex colours the creatures' colour value runs
 * through (0, 1, 2, ...: between two stops the colour is mixed).
 */
export function makeArena(canvas, w, h) {
  const E = new Engine(canvas, w, h, { msaa: 4, shadow: 2048, top: 1024 });
  const Fm = formatOf(w, h);
  const ground = lin('#121417'), board = lin('#2c3137'), wood = lin('#4e3b2d'), table = lin('#1c1e22');
  E.clear = ground;
  // the table, the board and its rim
  {
    const g = new Geo();
    lathe(g, [[400, -2.6], [0, -2.6]], mat('table', .82), { seg: 64, col: table, aoFoot: 1 });
    E.mesh(g, { cast: false });
    const b = new Geo();
    lathe(b, [[R + RIM - .3, -2.6], [R + RIM, -2.3, true], [R + RIM, -.2]], mat('wood', .5), { seg: 128, col: v3.mul(wood, .8), aoFoot: .7, footH: .6 });
    lathe(b, [[R + RIM, -.2], [R + RIM, 1.0, true], [R + RIM - .35, 1.42, true], [R + .35, 1.42, true], [R, 1.0, true], [R, 0]], mat('wood', .45), { seg: 128, col: wood, aoFoot: .9 });
    lathe(b, [[R, 0], [0, 0]], mat('board', .78), { seg: 128, col: board, aoFoot: 1 });
    E.mesh(b, { cast: true });
  }
  const bodies = E.instances(creatureGeo(), 330), legs = E.instances(legGeo(), 330 * 6, { cull: false }), grains = E.instances(grainGeo(), 600);
  let palette = ['#ff6a3d'].map(lin), cscale = 1;

  const camOf = c => {
    const e = c.el * D2R, a = c.az * D2R;
    const eye = [c.at[0] + Math.cos(e) * Math.sin(a) * c.dist, c.at[1] + Math.sin(e) * c.dist, c.at[2] + Math.cos(e) * Math.cos(a) * c.dist];
    return { eye, at: c.at, up: [0, 1, 0], fov: c.fov, shift: c.shift || [0, 0], near: Math.max(.5, c.dist * .04), far: c.dist * 6 + 400 };
  };
  const colourOf = c => {
    const n = palette.length - 1, k = clamp(Math.floor(c), 0, Math.max(0, n - 1)), f = n ? clamp(c - k) : 0;
    return n ? v3.mix(palette[k], palette[k + 1], f) : palette[0];
  };

  const A = {
    E, F: Fm, R,
    /** The colours a creature's colour value runs through (hex); the value is multiplied by scale first. */
    palette(list, scale = 1) { palette = list.map(c => lin(toHex(c))); cscale = scale; },
    /** Lays a canvas over the board: it covers the square of side `size` (cm) round the middle. */
    print(cv, size = 2 * R) { E.setPrint(cv, -size / 2, -size / 2, size); },
    /** How strongly the board's own rings, scale and centre mark are printed. */
    marks(rings = .16, scale = .55, centre = .4) { Object.assign(E.board, { rings, scale, centre }); },
    /**
     * Poses the creatures and grains and renders. st: sim.at(t); food: sim.food(t); cam from fit,
     * close or mixCam; o: {focus: [x, z] on the board (default the camera's target), blur, fade, t}.
     */
    render(st, food, c, o = {}) {
      const cm = camOf(c);
      Object.assign(E.camera, cm);
      const f = o.focus ? [o.focus[0], 0, o.focus[1]] : cm.at;
      E.camera.focus = v3.len(v3.sub(cm.eye, f)); E.camera.blur = o.blur ?? 1;
      // the creatures
      const B = [], L = [], buf = st ? st.buf : null;
      if (buf) for (let i = 0; i < st.n; i++) {
        const p = i * F, s = buf[p + 4];
        if (s <= .001) continue;
        const x = buf[p], z = buf[p + 1], hd = buf[p + 2], ph = buf[p + 3], grey = buf[p + 7];
        const tint = colourOf(buf[p + 5] * cscale), glow = buf[p + 6];
        const cyc = ph * Math.PI * 2, bob = .025 * Math.abs(Math.sin(cyc)) * (1 - grey);
        const m = M.mul(M.T(x, bob * s, z), M.mul(M.RY(hd + .035 * Math.sin(cyc) * (1 - grey)), M.S(s * CS)));
        B.push({ m, tint: [...tint, 1], seed: i * 1.37, glow, grey });
        // the legs: two threes in turn; a leg swings forward lifted, and pushes back on the ground;
        // a dying creature draws its legs in
        for (let side = -1; side <= 1; side += 2) for (let k = 0; k < 3; k++) {
          const [hx, hz, yaw, size, grp] = HIPS[k];
          const q = cyc + ((grp + (side > 0 ? 1 : 0)) % 2) * Math.PI;
          const swing = Math.sin(q) * 20 * D2R, lift = Math.max(0, Math.cos(q)) * 16 * D2R * Math.min(1, ph * 4);
          const curl = grey * 55 * D2R;
          let lm = M.mul(M.T(hx, .27, hz), M.mul(M.RY(yaw * D2R + swing * (1 - grey) - curl * .4), M.mul(M.RZ(lift + curl), M.S(size))));
          if (side > 0) lm = M.mul(M.S(-1, 1, 1), lm);
          L.push({ m: M.mul(m, lm), seed: i, grey });
        }
      }
      bodies.set(B); legs.set(L);
      grains.set((food || []).map((g, k) => ({ m: M.mul(M.T(g.x, 0, g.z), M.mul(M.RY(g.rot), M.S(g.s))), seed: k * .7 })));
      // the softbox high above the board, ahead and to the left of the camera
      const d = v3.sub(cm.eye, cm.at), az = Math.atan2(d[0], d[2]) + (o.keyAz ?? -38) * D2R, el = (o.keyEl ?? 64) * D2R, KR = 190;
      const center = [0, 0, 0];
      E.key.pos = v3.add(center, [Math.sin(az) * Math.cos(el) * KR, Math.sin(el) * KR, Math.cos(az) * Math.cos(el) * KR]);
      E.key.at = center; E.key.center = center; E.key.radius = R + RIM + 6; E.key.tan = .2;
      E.key.color = [1.02, .99, .94]; E.key.on = 1;
      const fa = Math.atan2(d[0], d[2]) + 50 * D2R; E.fill.dir = [Math.sin(fa) * .8, .45, Math.cos(fa) * .8]; E.fill.color = [.02, .024, .03];
      E.room.paper = v3.mul(table, 1.2); E.room.ceil = [.05, .055, .06]; E.room.up = [.13, .14, .16]; E.room.dn = [.02, .02, .022];
      E.room.boxCol = [5, 4.85, 4.6]; E.room.box = .42;
      E.top.center = [0, 0, 0]; E.top.radius = R + RIM + 4; E.top.y = 12; E.top.range = 16; E.top.ao = 1.1; E.top.strength = .9;
      E.board.r = R;
      E.grade = { exp: o.exposure ?? 1, bloom: .05, thresh: 1.2, knee: .5, sat: 1.04, contrast: 1.04, vig: .3, fade: o.fade ?? 1, fadeTo: [.071, .078, .09], lift: [.004, .005, .007], gain: [1, 1, 1.01] };
      E.render();
    },
    /** Where a board point [x, z] (or [x, y, z]) lands in the frame (px). */
    project(p) { return E.project(p.length === 3 ? p : [p[0], 0, p[1]]); },
    camOf,
    /** A camera that frames the board (with its rim) in the part fr = [l, t, r, b] of the frame. */
    fit({ el = 58, az = 0, fov = .52, fr = Fm.zone, at = [0, 0, 0], radius = R + RIM } = {}) {
      const pts = [];
      for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; pts.push([at[0] + Math.cos(a) * radius, 1.4, at[2] + Math.sin(a) * radius]); }
      let c = { at, dist: radius * 3.2, el, az, fov, shift: [0, 0] };
      const bb = cc => {
        Object.assign(E.camera, camOf(cc));
        const b = [1e9, 1e9, -1e9, -1e9];
        for (const p of pts) { const [x, y] = E.project(p); b[0] = Math.min(b[0], x / w); b[1] = Math.min(b[1], y / h); b[2] = Math.max(b[2], x / w); b[3] = Math.max(b[3], y / h); }
        return b;
      };
      for (let i = 0; i < 5; i++) { const b = bb(c); c = { ...c, dist: c.dist * Math.max((b[2] - b[0]) / (fr[2] - fr[0]), (b[3] - b[1]) / (fr[3] - fr[1])) }; }
      const b = bb(c);
      c.shift = [(fr[0] + fr[2]) / 2 - (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (fr[1] + fr[3]) / 2];
      return c;
    },
    /** A camera close to a board point [x, z]. */
    close([x, z], { dist = 22, el = 34, az = -20, fov = .5 } = {}) { return { at: [x, .5, z], dist, el, az, fov, shift: [0, 0] }; },
  };
  return A;
}

/** Two cameras blended: k = 0 is a, 1 is b. Distance blends on a log scale, so a pull-back is even. */
export function mixCam(a, b, k) {
  k = clamp(k);
  const L = (p, q) => mix(p, q, k);
  return { at: [0, 1, 2].map(i => L(a.at[i], b.at[i])), dist: Math.exp(L(Math.log(a.dist), Math.log(b.dist))), el: L(a.el, b.el), az: L(a.az, b.az), fov: L(a.fov, b.fov), shift: [L(a.shift[0], b.shift[0]), L(a.shift[1], b.shift[1])] };
}
