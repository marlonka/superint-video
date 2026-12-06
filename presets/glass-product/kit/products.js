// The things on the stage: two fictional products in glass and metal, made for this style and
// owned by no one, and the glass pieces the blocks build with (columns, spheres, a plinth).
// A product is a list of parts; place() sets every part's model matrix for a pose (where it stands,
// how far it is turned, how far each part has flown out of the assembly), casters() its shadows.
// Units: 1 = 10 cm. Every product stands on y = 0 and turns around its own axis.
import { M, v3, lin, PI } from './m.js';
import { Geo, KIND } from './geo.js';

// Finishes. Metal colours are the metal's own reflectance (sRGB hex).
export const FINISH = {
  aluminium: '#cfd3d9', champagne: '#e2c9a0', graphite: '#3a3e45', steel: '#b8bcc2', gold: '#f0cf8e', black: '#111216',
};
const GLASS = { clear: '#f3faf9', cool: '#e4f1f6', smoke: '#9aa3ab', amber: '#f2c98c', rose: '#f3cdd3' };
export const glassTint = n => GLASS[n] || n;

const P = (S, build, o) => { const g = new Geo(); build(g); return S.mesh(g, o); };

// ---------------------------------------------------------------- the speaker lamp
// A tall glass cylinder on a machined base: inside, a polished column with two fins and a driver at
// the top; a warm light ring where the glass meets the base, a small machined cap on top.
function speaker(S, o) {
  const metal = o.metal || FINISH.graphite, trim = o.trim || FINISH.champagne, glow = o.glow || '#ffc98a';
  const R = .6, H = 1.68;
  const base = P(S, g => {
    g.s({ c: metal, m: 1, r: .34, k: KIND.BRUSHED }).lathe([[.7, .035], [.7, .035], [.7, .15], [.7, .15]], 128);
    g.s({ c: metal, m: 1, r: .08, k: KIND.PLAIN }).lathe([[0, 0], [.66, 0], [.66, 0], [.7, .035], [.7, .035]], 128);
    g.s({ c: trim, m: 1, r: .06, k: KIND.PLAIN }).lathe([[.7, .15], [.7, .15], [.665, .185], [.665, .185]], 128);
    g.s({ c: metal, m: 1, r: .16, k: KIND.SPUN }).lathe([[.665, .185], [.665, .185], [.6, .185], [.6, .185], [.6, .175], [.6, .175], [0, .175]], 128);
  });
  const ring = P(S, g => { g.s({ c: glow, m: 0, r: .3, e: 7 }).at([0, .19, 0], () => g.torus(.57, .011, 128, 10)); });
  const core = P(S, g => {
    g.s({ c: FINISH.aluminium, m: 1, r: .1, k: KIND.BRUSHED }).at([0, .175, 0], () => g.cyl(.05, 1.2, { n: 48, top: false, bottom: false }));
    for (const y of [.62, 1.0]) g.s({ c: trim, m: 1, r: .14, k: KIND.SPUN }).at([0, y, 0], () => g.cyl(.4, .028, { n: 128, bevel: .01 }));
    // the driver: a dark dish in a polished surround, a domed centre
    g.at([0, 1.3, 0], () => {
      g.s({ c: trim, m: 1, r: .06, k: KIND.PLAIN }).lathe([[0, 0], [.44, 0], [.44, 0], [.46, .02], [.46, .02], [.46, .05], [.46, .05], [.42, .065], [.42, .065]], 128);
      g.s({ c: '#16181c', m: 0, r: .42, k: KIND.PLAIN }).lathe([[.42, .065], [.42, .065], [.15, .02], [.15, .02]], 128);
      g.s({ c: FINISH.aluminium, m: 1, r: .08, k: KIND.SPUN }).lathe([[.15, .02], [.15, .02], [.13, .05], [.07, .075], [0, .08]], 96);
    });
    g.s({ c: glow, m: 0, r: .3, e: 5 }).at([0, .8, 0], () => g.torus(.09, .012, 48, 8));
  });
  const shell = P(S, g => {
    const r = .1;
    g.lathe([[R - .015, .178], [R - .015, .178], [R, .193], [R, H - r], ...Geo.arc(R - r, H - r, r, 0, 90, 10).slice(1), [0, H]], 160);
  }, { glass: { tint: glassTint(o.glass || 'cool'), thin: true, thick: .04, bend: .1, absorb: 2.2, edge: .55, disp: .01 } });
  const cap = P(S, g => g.at([0, H, 0], () => {
    g.s({ c: trim, m: 1, r: .07, k: KIND.PLAIN }).lathe([[0, 0], [.26, 0], [.26, 0], [.28, .015], [.28, .015], [.28, .045], [.28, .045], [.265, .06], [.265, .06]], 128);
    g.s({ c: trim, m: 1, r: .18, k: KIND.SPUN }).lathe([[.265, .06], [.265, .06], [0, .06]], 128);
    g.s({ c: glow, m: 0, r: .3, e: 4 }).at([0, .061, 0], () => g.torus(.12, .006, 64, 6));
  }));
  return {
    name: 'speaker', height: H + .07, radius: .72, tint: glassTint(o.glass || 'cool'),
    parts: [
      { name: 'base', meshes: [base], ex: [0, -.2, 0], label: [.7, .1, 0], span: [0, .19] },
      { name: 'ring', meshes: [ring], ex: [0, .1, 0], label: [.6, .2, 0], span: [.18, .2] },
      { name: 'core', meshes: [core], ex: [0, .45, 0], label: [.4, 1.0, 0], span: [.175, 1.38] },
      { name: 'shell', meshes: [shell], ex: [0, 1.05, 0], label: [.6, 1.2, 0], span: [.178, H] },
      { name: 'cap', meshes: [cap], ex: [0, 1.7, 0], label: [.28, 1.72, 0], span: [H, H + .07] },
    ],
    focus: [0, 1.0, 0],
    shadows: [{ r: .75, glass: false, strength: .9 }, { r: .62, glass: true, strength: .5 }],
  };
}

// ---------------------------------------------------------------- the flacon
// A heavy block of glass with rounded edges, a coloured liquid inside, a dip tube, a polished collar
// and a tall brushed cap.
function flacon(S, o) {
  const metal = o.metal || FINISH.champagne, liquid = o.liquid || '#e8a04c';
  const W = .92, H = 1.12, D = .52;
  const body = P(S, g => { g.at([0, H / 2, 0], () => g.rbox(W, H, D, .14, 7)); },
    { glass: { tint: glassTint(o.glass || 'clear'), thin: false, thick: .5, bend: .3, absorb: .9, edge: .45, disp: .008 } });
  // the liquid is glass too: a block of strongly tinted, slightly bending material inside the body
  const juice = P(S, g => g.at([0, .54, 0], () => g.rbox(W - .2, .8, D - .2, .08, 5)),
    { glass: { tint: liquid, thin: false, thick: .32, bend: .12, absorb: 3.2, edge: .7, disp: 0, glint: .6, scatter: .22 } });
  const tube = P(S, g => { g.s({ c: '#d5dae1', m: 1, r: .3 }).at([0, .16, 0], () => g.cyl(.008, H - .1, { n: 16 })); });
  const collar = P(S, g => g.at([0, H, 0], () => {
    g.s({ c: metal, m: 1, r: .05, k: KIND.PLAIN }).lathe([[0, 0], [.15, 0], [.15, 0], [.165, .015], [.165, .015], [.165, .075], [.165, .075], [.15, .09], [.15, .09], [0, .09]], 96);
  }));
  const cap = P(S, g => g.at([0, H + .09, 0], () => {
    const r = .27, h = .5;
    g.s({ c: metal, m: 1, r: .05, k: KIND.PLAIN }).lathe([[0, 0], [r - .02, 0], [r - .02, 0], [r, .02], [r, .02], [r, .07], [r, .07]], 128);
    g.s({ c: '#14151a', m: 0, r: .25, k: KIND.PLAIN }).lathe([[r, .07], [r, .07], [r - .004, .075], [r - .004, .085], [r, .09], [r, .09]], 128);
    g.s({ c: metal, m: 1, r: .26, k: KIND.BRUSHED }).lathe([[r, .09], [r, .09], [r, h - .03], [r, h - .03]], 128);
    g.s({ c: metal, m: 1, r: .05, k: KIND.PLAIN }).lathe([[r, h - .03], [r, h - .03], [r - .03, h], [r - .03, h]], 128);
    g.s({ c: metal, m: 1, r: .14, k: KIND.SPUN }).lathe([[r - .03, h], [r - .03, h], [0, h]], 128);
  }));
  return {
    name: 'flacon', height: H + .09 + .5, radius: .62, tint: glassTint(o.glass || 'clear'),
    parts: [
      { name: 'body', meshes: [body, tube], ex: [0, 0, 0], label: [W / 2, .8, 0], span: [0, H] },
      { name: 'juice', meshes: [juice], ex: [0, 0, 0], label: [W / 2 - .1, .45, 0], y0: .14, span: [.14, .94] },
      { name: 'collar', meshes: [collar], ex: [0, .4, 0], label: [.165, H + .05, 0], span: [H, H + .09] },
      { name: 'cap', meshes: [cap], ex: [0, .95, 0], label: [.27, H + .35, 0], span: [H + .09, H + .59] },
    ],
    focus: [0, .75, 0],
    shadows: [{ r: .62, glass: true, strength: .7 }, { r: .3, glass: false, strength: .4 }],
  };
}

const MAKERS = { speaker, flacon };
export const PRODUCTS = Object.keys(MAKERS);

// Builds a product on the stage. o: {metal, trim, glow, glass, liquid} (hex or a FINISH / glass name).
export function makeProduct(S, kind = 'speaker', o = {}) {
  const fix = v => (v && FINISH[v]) || v;
  const p = (MAKERS[kind] || speaker)(S, { ...o, metal: fix(o.metal), trim: fix(o.trim) });
  // pose: where it stands, its turn, scale, and how far each part is out of the assembly
  // (explode: a number for all parts or {name: 0..1}); lift raises the whole product.
  // grow: {name: 0..1} fills a part upward from its foot (the liquid of the flacon).
  p.place = ({ pos = [0, 0, 0], turn = 0, scale = 1, explode = 0, lift = 0, tilt = 0, visible = null, grow = null } = {}) => {
    const base = M.mul(M.T(pos[0], pos[1] + lift, pos[2]), M.mul(M.RY(turn), M.mul(M.RZ(tilt), M.S(scale))));
    for (const part of p.parts) {
      const k = typeof explode === 'number' ? explode : (explode[part.name] ?? 0);
      const e = part.ex;
      let m = M.mul(base, M.T(e[0] * k, e[1] * k, e[2] * k));
      const gk = grow ? grow[part.name] : undefined;
      if (gk !== undefined) { const y0 = part.y0 || 0; m = M.mul(m, M.mul(M.T(0, y0, 0), M.mul(M.S(1, Math.max(gk, .001), 1), M.T(0, -y0, 0)))); }
      const vis = visible ? visible[part.name] ?? true : true;
      for (const mesh of part.meshes) { mesh.model = m; mesh.visible = vis !== false && vis > 0; mesh.fade = typeof vis === 'number' ? vis : 1; }
    }
    p.pose = { pos, turn, scale, explode, lift };
    return p;
  };
  // where a point of a part is in the world for the current pose (labels, focus)
  p.at = (part, local = null) => {
    const q = p.parts.find(x => x.name === part) || p.parts[0];
    const { pos, turn, scale, explode, lift } = p.pose || { pos: [0, 0, 0], turn: 0, scale: 1, explode: 0, lift: 0 };
    const k = typeof explode === 'number' ? explode : (explode[q.name] ?? 0);
    const l = local || q.label;
    const c = Math.cos(turn), s = Math.sin(turn);
    const x = (l[0] + q.ex[0] * k) * scale, y = (l[1] + q.ex[1] * k) * scale, z = (l[2] + q.ex[2] * k) * scale;
    return [pos[0] + x * c + z * s, pos[1] + lift + y, pos[2] - x * s + z * c];
  };
  // the lowest and highest point of the product for a pose's explode
  p.bounds = (explode = 0) => {
    let lo = 1e9, hi = -1e9;
    for (const part of p.parts) {
      const k = typeof explode === 'number' ? explode : (explode[part.name] ?? 0), e = part.ex[1] * k;
      lo = Math.min(lo, part.span[0] + e); hi = Math.max(hi, part.span[1] + e);
    }
    return [lo, hi];
  };
  p.casters = () => {
    const { pos, scale, lift } = p.pose || { pos: [0, 0, 0], scale: 1, lift: 0 };
    const off = Math.max(0, 1 - lift * 1.5);
    return p.shadows.map(c => ({ x: pos[0], z: pos[2], r: c.r * scale * (1 + lift * .6), glass: c.glass, strength: c.strength * off, tint: p.tint }));
  };
  p.place();
  return p;
}

// ---------------------------------------------------------------- glass pieces for the blocks

// A glass column for charts: a rounded square prism of height h (scaled per frame), and an inner
// light that fills it for the highlighted value.
export function glassColumn(S, { w = .62, tint = 'cool', fill = '#ffd08a' } = {}) {
  // built .2 tall; taller columns stretch only their middle (the vertex shader moves the top half up)
  const glass = P(S, g => g.at([0, .1, 0], () => g.rbox(w, .2, w, .08, 5)), { glass: { tint: glassTint(tint), thin: false, thick: .35, bend: .45, absorb: 1.1, edge: .3, disp: .02 } });
  const core = P(S, g => g.s({ c: fill, m: 0, r: .1, e: 1.6, k: KIND.LIQUID }).at([0, .1, 0], () => g.rbox(w - .22, .2, w - .22, .05, 3)));
  const foot = P(S, g => g.s({ c: FINISH.graphite, m: 1, r: .2, k: KIND.SPUN }).cyl(w * .62, .02, { n: 64, bevel: .006 }));
  const put = (m, x, y, z, h, turn) => {
    const k = Math.min(1, h / .2);
    m.model = M.mul(M.T(x, y, z), M.mul(M.RY(turn), M.S(1, Math.max(k, .001), 1)));
    m.stretch = [.1, Math.max(0, h - .2)];
  };
  return {
    set(x, z, h, { fillK = 0, turn = 0, visible = true } = {}) {
      put(glass, x, .02, z, h, turn);
      put(core, x, .1, z, Math.max(h * fillK - .16, 0), turn);
      foot.model = M.mul(M.T(x, 0, z), M.RY(turn));
      glass.visible = visible && h > .01; core.visible = visible && fillK > .01 && h * fillK > .2; foot.visible = visible;
    },
    meshes: [glass, core, foot],
  };
}

// A glass sphere (solid, strongly refracting): set(x, y, z, r).
export function glassSphere(S, { tint = 'clear' } = {}) {
  const m = P(S, g => g.sphere(1, 72, 36), { glass: { tint: glassTint(tint), thin: false, thick: .9, bend: 1.1, absorb: .8, edge: .2, disp: .025 } });
  return { mesh: m, set(x, y, z, r, vis = true) { m.model = M.mul(M.T(x, y, z), M.S(r)); m.visible = vis && r > .001; } };
}

// A round plinth of black stone with a polished top and an inlaid ring of metal.
export function plinth(S, { r = 1.15, h = .32, stone = '#17181c', inlay = FINISH.champagne } = {}) {
  return P(S, g => {
    g.s({ c: stone, m: 0, r: .38, k: KIND.PLAIN }).lathe([[r, 0], [r, 0], [r, h - .02], [r, h - .02]], 128);
    g.s({ c: stone, m: 0, r: .06, k: KIND.PLAIN }).lathe([[r, h - .02], [r, h - .02], [r - .02, h], [r - .02, h], [r * .86 + .006, h], [r * .86 + .006, h]], 128);
    g.s({ c: inlay, m: 1, r: .08, k: KIND.SPUN }).lathe([[r * .86 + .006, h], [r * .86 + .006, h], [r * .86 - .006, h], [r * .86 - .006, h]], 128);
    g.s({ c: stone, m: 0, r: .06, k: KIND.PLAIN }).lathe([[r * .86 - .006, h], [r * .86 - .006, h], [0, h]], 128);
  });
}

export { PI, v3, lin };
