// The things on the desk, all of our own design, as geometry for desk.js (centimetres, each in its
// own frame; scenes place them with a model matrix). Devices are built facing +z with their screen
// up along +y, so one matrix stands them up, leans them back or lays them flat: a pane (a window
// as a thing: a slab of glass in a thin frame on a wooden foot), a slate (a hand-held screen in a
// soft coloured rim), a dial (a round screen in a puck). Props: a mug of coffee, pencils, a
// notebook with its band, sticky notes, a plant in a clay pot. Tokens are the
// small tiles that hop from app to app. No real device, maker or product.
import { Geo, KIND } from './desk.js';
import { M, v3, lin } from './m.js';

export const MAT = {
  alu: { col: lin('#c9cbce'), rough: .38, metal: 1 },
  aluDark: { col: lin('#6c7076'), rough: .42, metal: 1 },
  glassBlack: { col: lin('#0b0c0e'), rough: .1, metal: 0 },
  oakFoot: { col: lin('#c9a074'), rough: .5, metal: 0 },
  walnut: { col: lin('#5e3b25'), rough: .5, metal: 0 },
  ceramic: { col: lin('#efe9df'), rough: .18, metal: 0 },
  coffee: { col: lin('#2a160b'), rough: .05, metal: 0, kind: KIND.liquid },
  graphite: { col: lin('#2c2d30'), rough: .45, metal: .3 },
  wood: { col: lin('#e2b98b'), rough: .7, metal: 0 },
  brass: { col: lin('#c9a25a'), rough: .3, metal: 1 },
  rubber: { col: lin('#e58d86'), rough: .8, metal: 0 },
  paper: { col: lin('#f4f0e6'), rough: .85, metal: 0 },
  board: { col: lin('#2b3a4a'), rough: .7, metal: 0 },
  band: { col: lin('#1c1d20'), rough: .6, metal: 0 },
  terracotta: { col: lin('#b8653f'), rough: .8, metal: 0 },
  soil: { col: lin('#2e2219'), rough: 1, metal: 0 },
  leaf: { col: lin('#4f7a3a'), rough: .55, metal: 0, kind: KIND.leaf },
  leafEdge: { col: lin('#a7b65a'), rough: .55, metal: 0, kind: KIND.leaf },
};
/** A material with another colour. */
export const tint = (m, hex, extra = {}) => ({ ...m, col: lin(hex), ...extra });

/** Outline of a rounded rectangle centred on 0, counter-clockwise, `seg` points a corner. */
export function roundRect(w, h, r, seg = 8) {
  r = Math.min(r, w / 2, h / 2);
  const pts = [], cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [cx, cy, q] of cs) for (let k = 0; k <= seg; k++) { const a = (q + k / seg) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
export function circle(r, n = 48) { return Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }); }

/**
 * Extrudes a convex outline (xy) from z0 to z1 with a bevel `b` on both faces. `front` = material
 * of the front face (default m) and `uvRect` [x0, y0, x1, y1] maps it to uv (canvas: v down).
 */
export function slab(g, outline, z0, z1, m, { b = .15, front, back, uvRect } = {}) {
  const n = outline.length, inset = [];
  // outward normals at the points (averaged from the edges)
  const nrm = outline.map((p, i) => {
    const a = outline[(i - 1 + n) % n], c = outline[(i + 1) % n];
    const e0 = v3.norm([p[0] - a[0], p[1] - a[1], 0]), e1 = v3.norm([c[0] - p[0], c[1] - p[1], 0]);
    return v3.norm([e0[1] + e1[1], -(e0[0] + e1[0]), 0]);
  });
  outline.forEach((p, i) => inset.push([p[0] - nrm[i][0] * b, p[1] - nrm[i][1] * b]));
  const ring = (pts, z, ns) => pts.map((p, i) => g.vert([p[0], p[1], z], ns(i), m));
  // sides
  const s0 = ring(outline, z0 + b, i => nrm[i]), s1 = ring(outline, z1 - b, i => nrm[i]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(s0[i], s0[j], s1[j]); g.tri(s0[i], s1[j], s1[i]); }
  // bevels
  const bf0 = ring(outline, z1 - b, i => v3.norm([nrm[i][0], nrm[i][1], 1])), bf1 = ring(inset, z1, i => v3.norm([nrm[i][0], nrm[i][1], 1]));
  const bb0 = ring(outline, z0 + b, i => v3.norm([nrm[i][0], nrm[i][1], -1])), bb1 = ring(inset, z0, i => v3.norm([nrm[i][0], nrm[i][1], -1]));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    g.tri(bf0[i], bf0[j], bf1[j]); g.tri(bf0[i], bf1[j], bf1[i]);
    g.tri(bb0[i], bb1[j], bb0[j]); g.tri(bb0[i], bb1[i], bb1[j]);
  }
  // faces
  const fm = front ?? m, bm = back ?? m;
  const uvOf = p => uvRect ? [(p[0] - uvRect[0]) / (uvRect[2] - uvRect[0]), 1 - (p[1] - uvRect[1]) / (uvRect[3] - uvRect[1])] : [0, 0];
  const cF = g.vert([0, 0, z1], [0, 0, 1], fm, uvOf([0, 0])), cB = g.vert([0, 0, z0], [0, 0, -1], bm);
  const fr = inset.map(p => g.vert([p[0], p[1], z1], [0, 0, 1], fm, uvOf(p))), br = inset.map(p => g.vert([p[0], p[1], z0], [0, 0, -1], bm));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(cF, fr[i], fr[j]); g.tri(cB, br[j], br[i]); }
}
/** A flat face (fan) of a convex outline at z, facing +z, uv over uvRect. */
export function face(g, outline, z, m, uvRect) {
  const uvOf = p => [(p[0] - uvRect[0]) / (uvRect[2] - uvRect[0]), 1 - (p[1] - uvRect[1]) / (uvRect[3] - uvRect[1])];
  const c = g.vert([0, 0, z], [0, 0, 1], m, uvOf([0, 0])), r = outline.map(p => g.vert([p[0], p[1], z], [0, 0, 1], m, uvOf(p)));
  for (let i = 0; i < r.length; i++) g.tri(c, r[i], r[(i + 1) % r.length]);
}
/** A surface of revolution round y from a profile [[r, y], ...]; flat = facetted (a hexagonal pencil). */
export function lathe(g, prof, m, { seg = 40, flat = false, uv = false } = {}) {
  const rows = [];
  for (let j = 0; j < prof.length; j++) {
    const [r, y] = prof[j], a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    const nr = dy / l, ny = -dr / l;
    const row = [];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      row.push({ p: [c * r, y, s * r], n: [c * nr, ny, s * nr], t, uv: uv ? [k / seg, j / (prof.length - 1)] : [0, 0] });
    }
    rows.push(row);
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < seg; k++) {
    const A = rows[j][k], B = rows[j][k + 1], C = rows[j + 1][k + 1], D = rows[j + 1][k];
    if (flat) {
      const n = v3.norm(v3.cross(v3.sub(D.p, A.p), v3.sub(B.p, A.p)));
      const nn = v3.dot(n, [Math.cos((A.t + B.t) / 2), 0, Math.sin((A.t + B.t) / 2)]) < 0 ? v3.mul(n, -1) : n;
      g.quad(A.p, B.p, C.p, D.p, nn, m);
    } else {
      const a = g.vert(A.p, A.n, m, A.uv), b = g.vert(B.p, B.n, m, B.uv), c = g.vert(C.p, C.n, m, C.uv), d = g.vert(D.p, D.n, m, D.uv);
      g.tri(a, c, b); g.tri(a, d, c);
    }
  }
}
/** A disc at height y facing up (or down), radius r. */
export function disc(g, r, y, m, up = true, seg = 40) {
  const c = g.vert([0, y, 0], [0, up ? 1 : -1, 0], m, [.5, .5]);
  const ring = [];
  for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2; ring.push(g.vert([Math.cos(t) * r, y, Math.sin(t) * r], [0, up ? 1 : -1, 0], m, [.5 + Math.cos(t) * .5, .5 - Math.sin(t) * .5])); }
  for (let k = 0; k < seg; k++) up ? g.tri(c, ring[k + 1], ring[k]) : g.tri(c, ring[k], ring[k + 1]);
}
/** A tube bent along a polyline of points with radius r (a handle, a band). */
export function tube(g, pts, r, m, seg = 12) {
  // a frame carried along the path (parallel transport), so the tube never twists
  let u = null;
  const rows = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = v3.norm(v3.sub(b, a));
    if (!u) { const up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; u = v3.norm(v3.cross(t, up)); }
    else u = v3.norm(v3.sub(u, v3.mul(t, v3.dot(u, t))));
    const w = v3.cross(u, t);
    return Array.from({ length: seg + 1 }, (_, k) => { const q = k / seg * Math.PI * 2, n = v3.add(v3.mul(u, Math.cos(q)), v3.mul(w, Math.sin(q))); return g.vert(v3.add(p, v3.mul(n, r)), n, m); });
  });
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < seg; k++) { g.tri(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1]); g.tri(rows[i][k], rows[i + 1][k + 1], rows[i][k + 1]); }
}
/** Transforms a geometry's vertices in place by a matrix (to build a thing from parts). */
export function xform(g, m, from = 0) {
  const inv = M.invert(m), nm = [inv[0], inv[4], inv[8], inv[1], inv[5], inv[9], inv[2], inv[6], inv[10]];
  for (let o = from * 16; o < g.v.length; o += 16) {
    const p = M.point(m, [g.v[o], g.v[o + 1], g.v[o + 2]]);
    const n = v3.norm([nm[0] * g.v[o + 3] + nm[3] * g.v[o + 4] + nm[6] * g.v[o + 5], nm[1] * g.v[o + 3] + nm[4] * g.v[o + 4] + nm[7] * g.v[o + 5], nm[2] * g.v[o + 3] + nm[5] * g.v[o + 4] + nm[8] * g.v[o + 5]]);
    g.v[o] = p[0]; g.v[o + 1] = p[1]; g.v[o + 2] = p[2]; g.v[o + 3] = n[0]; g.v[o + 4] = n[1]; g.v[o + 5] = n[2];
  }
}
const mark = g => g.v.length / 16;

/**
 * A pane: a window as a thing, a slab of glass `w` × `h` cm in a thin frame, standing on a wooden
 * foot and leaning back by `lean` rad. Returns { geo, screen: corners in its frame (top-left,
 * top-right, bottom-right, bottom-left) } for placing words.
 */
export function pane({ w = 36, h = 24, d = .9, r = 1.4, bezel = .7, frame = MAT.alu, screen = 0, lean = .2, foot = MAT.oakFoot }) {
  const g = new Geo(), sw = w - bezel * 2, sh = h - bezel * 2;
  const m0 = mark(g);
  slab(g, roundRect(w, h, r), -d / 2, d / 2, frame, { b: .22, front: MAT.glassBlack });
  face(g, roundRect(sw, sh, Math.max(.3, r - bezel * .7)), d / 2 + .015, { col: [1, 1, 1], rough: .1, metal: 0, kind: KIND.screen, tex: screen }, [-sw / 2, -sh / 2, sw / 2, sh / 2]);
  // the slab stands in the foot's slot: lift it so its lower edge sits 1.2 cm into the foot, lean it
  const T = M.mul(M.T(0, 1.6, 0), M.mul(M.RX(-lean), M.T(0, h / 2 - .2, 0)));
  xform(g, T, m0);
  // the foot: a long rounded block of oak with a slot
  const m1 = mark(g);
  slab(g, roundRect(Math.min(w * .55, 22), 5.2, 1.6), -1.4, 1.4, foot, { b: .35 });
  xform(g, M.mul(M.T(0, 0, .4), M.RX(-Math.PI / 2)), m1);
  // move the foot so its top is at y = 2.8 and its bottom on the desk
  for (let o = m1 * 16; o < g.v.length; o += 16) g.v[o + 1] += 1.4;
  const corners = [[-sw / 2, sh / 2, d / 2 + .02], [sw / 2, sh / 2, d / 2 + .02], [sw / 2, -sh / 2, d / 2 + .02], [-sw / 2, -sh / 2, d / 2 + .02]].map(p => M.point(T, p));
  const fw = Math.min(w * .55, 22) / 2;
  return { geo: g, screen: corners, size: [sw, sh], foot: { rect: [-fw, -2.2, fw, 3], k: .9 } };
}

/**
 * A slate: a hand-held screen in a thick soft rim of colour `rim`, lying flat (screen up, its top
 * away from the viewer) or, with `lean`, propped on a small stand. Returns { geo, screen, size }.
 */
export function slate({ w = 17, h = 22, d = 1.1, r = 2.4, bezel = 1.1, rim = tint(MAT.rubber, '#c97b5a', { rough: .7 }), screen = 0, lean = null }) {
  const g = new Geo(), sw = w - bezel * 2, sh = h - bezel * 2;
  const m0 = mark(g);
  slab(g, roundRect(w, h, r), -d / 2, d / 2, rim, { b: .45, front: MAT.glassBlack });
  face(g, roundRect(sw, sh, Math.max(.3, r - bezel * .8)), d / 2 + .015, { col: [1, 1, 1], rough: .1, metal: 0, kind: KIND.screen, tex: screen }, [-sw / 2, -sh / 2, sw / 2, sh / 2]);
  let T;
  if (lean == null) T = M.mul(M.T(0, d / 2, 0), M.RX(-Math.PI / 2));
  else {
    T = M.mul(M.T(0, .3, 0), M.mul(M.RX(-lean), M.T(0, h / 2, -d / 2)));
    // a stand behind: a bent strip of brushed metal
    const m1 = mark(g);
    const back = M.point(T, [0, -h * .02, -d / 2]);
    tube(g, [[-w * .3, .25, back[2] - 4], [-w * .3, back[1] * .5, back[2] - 1.2], [-w * .3, back[1], back[2]]], .25, MAT.aluDark);
    tube(g, [[w * .3, .25, back[2] - 4], [w * .3, back[1] * .5, back[2] - 1.2], [w * .3, back[1], back[2]]], .25, MAT.aluDark);
    void m1;
  }
  xform(g, T, m0);
  const corners = [[-sw / 2, sh / 2, d / 2 + .02], [sw / 2, sh / 2, d / 2 + .02], [sw / 2, -sh / 2, d / 2 + .02], [-sw / 2, -sh / 2, d / 2 + .02]].map(p => M.point(T, p));
  const foot = lean == null ? { rect: [-w / 2, -h / 2, w / 2, h / 2], k: .8 } : { rect: [-w / 2, -6, w / 2, 1.2], k: .5 };
  return { geo: g, screen: corners, size: [sw, sh], foot };
}

/** A dial: a round screen in a low puck of colour `body`, lying flat or tilted by `tilt`. */
export function dial({ r = 7, d = 2.4, bezel = .55, body = tint(MAT.ceramic, '#e9e3d8', { rough: .35 }), screen = 0, tilt = 0 }) {
  const g = new Geo();
  lathe(g, [[0, 0], [r - .6, 0], [r, .5], [r, d - .4], [r - .35, d]], body, { seg: 64 });
  disc(g, r - .35, d, MAT.glassBlack, true, 64);
  // the screen: a disc with uv over its square
  const rs = r - bezel, c = g.vert([0, d + .02, 0], [0, 1, 0], { col: [1, 1, 1], rough: .1, metal: 0, kind: KIND.screen, tex: screen }, [.5, .5]);
  const ring = [];
  for (let k = 0; k <= 72; k++) { const t = k / 72 * Math.PI * 2; ring.push(g.vert([Math.cos(t) * rs, d + .02, Math.sin(t) * rs], [0, 1, 0], { col: [1, 1, 1], rough: .1, metal: 0, kind: KIND.screen, tex: screen }, [.5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5])); }
  for (let k = 0; k < 72; k++) g.tri(c, ring[k + 1], ring[k]);
  const T = tilt ? M.mul(M.T(0, Math.sin(tilt) * r, 0), M.RX(tilt)) : M.id();
  if (tilt) {
    xform(g, T);
    // a cradle of oak under the front rim
    const zf = Math.cos(tilt) * r, m1 = g.v.length / 16;
    slab(g, roundRect(r * 1.15, 3.2, .9), 0, 1.5, MAT.oakFoot, { b: .3 });
    xform(g, M.mul(M.T(0, 0, zf + .2), M.RX(-Math.PI / 2)), m1);
    // two brass legs from the back of the puck to the desk
    for (const sx of [-1, 1]) {
      const top = M.point(T, [sx * r * .42, .1, -r * .3]), foot = [top[0] * 1.15, .3, top[2] - top[1] * .55];
      tube(g, [top, [top[0] * 1.07, top[1] * .5, (top[2] + foot[2]) / 2 - .4], foot], .28, MAT.brass, 10);
      disc(g, .55, .02, MAT.brass, true, 16);
      xform(g, M.T(foot[0], 0, foot[2]), g.v.length / 16 - 18);
    }
  }
  const corners = [[-rs, d + .03, -rs], [rs, d + .03, -rs], [rs, d + .03, rs], [-rs, d + .03, rs]].map(p => M.point(T, p));
  return { geo: g, screen: corners, size: [rs * 2, rs * 2], foot: tilt ? { rect: [-r * .6, Math.cos(tilt) * r - 1.4, r * .6, Math.cos(tilt) * r + 1.8], k: .8 } : { circle: r, k: .8 } };
}

/** A mug of coffee: glazed ceramic, a handle, the coffee's dark mirror inside. */
export function mug({ r = 4.1, h = 9.4, glaze = MAT.ceramic }) {
  const g = new Geo();
  lathe(g, [[0, 0], [r - .5, 0], [r - .05, .35], [r, 1], [r, h - .25], [r - .18, h], [r - .42, h - .1], [r - .5, h - 1], [r - .55, 1.1], [0, .9]], glaze, { seg: 48 });
  disc(g, r - .52, h - 1.4, MAT.coffee, true, 40);
  const pts = []; for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + k / 16 * Math.PI; pts.push([r + .2 + Math.cos(a) * 2.6, h * .52 + Math.sin(a) * 2.9, 0]); }
  tube(g, pts, .55, glaze, 14);
  return { geo: g, foot: { circle: r, k: .9 } };
}

/** A pencil lying along x: painted hexagonal body, sharpened wood, graphite, a ferrule, an eraser. */
export function pencil({ len = 17.5, paint = tint(MAT.wood, '#2f5d8a', { rough: .35 }) }) {
  const g = new Geo(), R = .38;
  const m0 = mark(g);
  lathe(g, [[0, 0], [R, 0], [R, len - 2.6]], paint, { seg: 6, flat: true });
  lathe(g, [[R, len - 2.6], [.13, len - .6], [.05, len - .1], [0, len]], MAT.wood, { seg: 6, flat: true });
  lathe(g, [[.14, len - .62], [.04, len - .1], [0, len]], MAT.graphite, { seg: 12 });
  lathe(g, [[0, -1.6], [R * .95, -1.55], [R * .95, -.95]], MAT.rubber, { seg: 18 });
  lathe(g, [[R * 1.02, -1.0], [R * 1.02, .3]], MAT.brass, { seg: 18 });
  xform(g, M.mul(M.T(-len / 2, R * .87, 0), M.RZ(-Math.PI / 2)), m0);
  return { geo: g, foot: { rect: [-len / 2 - 1.6, -.35, len / 2, .35], k: .7 } };
}

/** A notebook lying closed: hard covers, the page block, an elastic band. */
export function notebook({ w = 14.5, h = 21, t = 1.6, cover = tint(MAT.board, '#3b4f45') }) {
  const g = new Geo();
  const m0 = mark(g);
  slab(g, roundRect(w, h, .5), 0, .22, cover, { b: .06 });
  slab(g, roundRect(w - .5, h - .6, .3), .22, t - .22, MAT.paper, { b: .02 });
  slab(g, roundRect(w, h, .5), t - .22, t, cover, { b: .06 });
  xform(g, M.RX(-Math.PI / 2), m0);
  // the band: round the cover, across, near the right edge
  const bx = w / 2 - 2.2, m1 = mark(g);
  slab(g, [[-.25, -h / 2 - .05], [.25, -h / 2 - .05], [.25, h / 2 + .05], [-.25, h / 2 + .05]], t, t + .08, MAT.band, { b: .01 });
  xform(g, M.mul(M.T(bx, 0, 0), M.RX(-Math.PI / 2)), m1);
  return { geo: g, foot: { rect: [-w / 2, -h / 2, w / 2, h / 2], k: .85 } };
}

/** A sticky note (uv = its rect in the decal atlas), a little curled at the free edge. */
export function sticky({ s = 7.6, paper = tint(MAT.paper, '#f6d65c', { kind: KIND.decal, rough: .9 }), uv }) {
  const g = new Geo(), n = 6;
  // a grid, its lower edge lifting a little
  const P = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -s / 2 + i / n * s, z = -s / 2 + j / n * s, lift = Math.pow(j / n, 3) * .35;
    P.push(g.vert([x, .02 + lift, z], [0, 1, -lift * .8], paper, [uv[0] + i / n * (uv[2] - uv[0]), uv[1] + j / n * (uv[3] - uv[1])]));
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; g.tri(a, a + n + 1, a + n + 2); g.tri(a, a + n + 2, a + 1); }
  return { geo: g, foot: { rect: [-s / 2, -s / 2, s / 2, s / 2], k: .25 } };
}

/** A plant in a clay pot: long upright leaves, a little bent, two-sided. */
export function plant({ r = 5.2, h = 9, leaves = 9, seed = 3 }) {
  const g = new Geo();
  lathe(g, [[0, 0], [r * .78, 0], [r, h], [r + .35, h], [r + .35, h + .9], [r - .25, h + .9], [r - .55, h - .3]], MAT.terracotta, { seg: 40 });
  disc(g, r - .5, h - .4, MAT.soil, true, 32);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let k = 0; k < leaves; k++) {
    const a = k / leaves * Math.PI * 2 + rnd() * .5, lean = .12 + rnd() * .3, L = 13 + rnd() * 12, W = 1.6 + rnd() * .9;
    const base = [Math.cos(a) * r * .35, h - .5, Math.sin(a) * r * .35], dir = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
    const rows = [];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, bend = lean * t * t * L * .6;
      const c = v3.add(base, v3.add(v3.mul(dir, bend + t * lean * 3), [0, t * L, 0]));
      const wd = W * Math.sin(Math.PI * Math.min(1, t * 1.15 + .08)) * (1 - t * .55);
      const fold = v3.mul(dir, -wd * .18);
      const m = j > 6 ? MAT.leafEdge : MAT.leaf;
      const nrm = v3.norm(v3.add(dir, [0, -.25, 0]));
      rows.push([g.vert(v3.add(v3.add(c, v3.mul(side, -wd / 2)), fold), nrm, m), g.vert(c, nrm, m), g.vert(v3.add(v3.add(c, v3.mul(side, wd / 2)), fold), nrm, m)]);
    }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { g.tri(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1]); g.tri(rows[j][i], rows[j + 1][i + 1], rows[j][i + 1]); }
  }
  return { geo: g, foot: { circle: r * .8, k: .9 } };
}

/** A token: a small rounded tile (uv = its face in the token atlas) that hops from app to app. */
export function token({ s = 4.6, t = .7, r = 1.1, uv, edge = tint(MAT.ceramic, '#ffffff', { rough: .3 }) }) {
  const g = new Geo();
  const uvRect = [-s / 2, -s / 2, s / 2, s / 2];
  const m0 = mark(g);
  slab(g, roundRect(s, s, r), -t / 2, t / 2, edge, { b: .14 });
  // the face, a hair above the front, with its picture from the atlas
  const fm = { col: [1, 1, 1], rough: .3, metal: 0, kind: KIND.token };
  const ol = roundRect(s - .3, s - .3, r - .15), c = g.vert([0, 0, t / 2 + .01], [0, 0, 1], fm, [(uv[0] + uv[2]) / 2, (uv[1] + uv[3]) / 2]);
  const ring = ol.map(p => g.vert([p[0], p[1], t / 2 + .01], [0, 0, 1], fm, [uv[0] + (p[0] - uvRect[0]) / s * (uv[2] - uv[0]), uv[1] + (1 - (p[1] - uvRect[1]) / s) * (uv[3] - uv[1])]));
  for (let i = 0; i < ring.length; i++) g.tri(c, ring[i], ring[(i + 1) % ring.length]);
  void m0;
  return { geo: g };
}

/** The desk: a thick oak top, wider than any view, its top at y = 0. */
export function deskTop({ w = 220, d = 150, t = 4 }) {
  const g = new Geo(), m = { col: [1, 1, 1], rough: .45, metal: 0, kind: KIND.desk };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], m);
  g.quad([x0, -t, z1], [x1, -t, z1], [x1, 0, z1], [x0, 0, z1], [0, 0, 1], m);
  g.quad([x1, -t, z1], [x1, -t, z0], [x1, 0, z0], [x1, 0, z1], [1, 0, 0], m);
  g.quad([x0, -t, z0], [x0, -t, z1], [x0, 0, z1], [x0, 0, z0], [-1, 0, 0], m);
  g.quad([x1, -t, z0], [x0, -t, z0], [x0, 0, z0], [x1, 0, z0], [0, 0, -1], m);
  return { geo: g, cast: false };
}
