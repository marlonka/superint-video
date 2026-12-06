// The parts on the board, all of our own: packages with invented markings, passives, an electrolytic
// can, LEDs, headers, a seven-segment display, a screw terminal, an inductor, a crystal, vias,
// fiducials and mounting holes. Each part is geometry for board.js (built here in world millimetres:
// x, y up, z = board y) and a footprint on the board's layers: copper and tinned or gold pads,
// silkscreen outline and reference designator, and a soft shadow away from the key light.
import { STRIDE } from './board.js';
import { lin } from './m.js';

const MAT = {
  epoxy: { col: lin('#121314'), rough: .55, metal: 0 },
  tin: { col: [.72, .73, .74], rough: .3, metal: 1 },
  gold: { col: [1, .74, .32], rough: .22, metal: 1 },
  ceramicR: { col: lin('#e9e4d8'), rough: .6, metal: 0 },
  resTop: { col: lin('#16171a'), rough: .5, metal: 0 },
  capC: { col: lin('#8a6a45'), rough: .55, metal: 0 },
  alu: { col: [.78, .79, .8], rough: .32, metal: 1 },
  sleeve: { col: lin('#1c2430'), rough: .35, metal: 0 },
  plastic: { col: lin('#141516'), rough: .5, metal: 0 },
  blue: { col: lin('#1f58b8'), rough: .45, metal: 0 },
  steel: { col: [.5, .51, .53], rough: .42, metal: 1 },
  ferrite: { col: lin('#2b2c2e'), rough: .6, metal: 0 },
  display: { col: lin('#1b1c1e'), rough: .35, metal: 0 },
};

/** Geometry in board.js's vertex layout. */
class Geo {
  constructor() { this.v = []; this.i = []; }
  vert(p, n, m, uv = [0, 0], flags = 0) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], m.col[0], m.col[1], m.col[2], m.rough, m.metal, m.emit ?? 0, flags | (m.flags ?? 0), uv[0], uv[1], 0);
    return this.v.length / STRIDE - 1;
  }
  quad(a, b, c, d, n, m, uv, flags = 0) {
    const U = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const i0 = this.vert(a, n, m, U[0], flags), i1 = this.vert(b, n, m, U[1], flags), i2 = this.vert(c, n, m, U[2], flags), i3 = this.vert(d, n, m, U[3], flags);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
  /** An axis-aligned box in world mm (x, y up, z); `top` = uv rect [u0, v0, u1, v1] and flags for the top face. */
  box(x0, y0, z0, x1, y1, z1, m, top) {
    const q = (a, b, c, d, n, uv, f) => this.quad(a, b, c, d, n, m, uv, f);
    const tu = top && [[top.r[0], top.r[1]], [top.r[2], top.r[1]], [top.r[2], top.r[3]], [top.r[0], top.r[3]]];
    q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], tu, top ? top.flags : 0);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  }
  /** A box with its top edges chamfered by c (moulded packages catch a highlight there). */
  cbox(x0, y0, z0, x1, y1, z1, c, m, top) {
    const q = (a, b, cc, d, n, uv, f) => this.quad(a, b, cc, d, n, m, uv, f);
    const y2 = y1 - c, s = .7071;
    const tu = top && [[top.r[0], top.r[1]], [top.r[2], top.r[1]], [top.r[2], top.r[3]], [top.r[0], top.r[3]]];
    q([x0 + c, y1, z0 + c], [x1 - c, y1, z0 + c], [x1 - c, y1, z1 - c], [x0 + c, y1, z1 - c], [0, 1, 0], tu, top ? top.flags : 0);
    q([x0, y2, z1], [x1, y2, z1], [x1 - c, y1, z1 - c], [x0 + c, y1, z1 - c], [0, s, s]);
    q([x1, y2, z0], [x0, y2, z0], [x0 + c, y1, z0 + c], [x1 - c, y1, z0 + c], [0, s, -s]);
    q([x1, y2, z1], [x1, y2, z0], [x1 - c, y1, z0 + c], [x1 - c, y1, z1 - c], [s, s, 0]);
    q([x0, y2, z0], [x0, y2, z1], [x0 + c, y1, z1 - c], [x0 + c, y1, z0 + c], [-s, s, 0]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y2, z1], [x0, y2, z1], [0, 0, 1]);
    q([x1, y0, z0], [x0, y0, z0], [x0, y2, z0], [x1, y2, z0], [0, 0, -1]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y2, z0], [x1, y2, z1], [1, 0, 0]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y2, z1], [x0, y2, z0], [-1, 0, 0]);
  }
  /** An upright cylinder; `cap` = { m, r: uv rect, flags } for the top disc. */
  cyl(cx, cz, r, y0, y1, m, seg = 28, cap) {
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
      const n0 = [Math.sin(a0), 0, Math.cos(a0)], n1 = [Math.sin(a1), 0, Math.cos(a1)];
      const i0 = this.vert([cx + n0[0] * r, y0, cz + n0[2] * r], n0, m), i1 = this.vert([cx + n1[0] * r, y0, cz + n1[2] * r], n1, m);
      const i2 = this.vert([cx + n1[0] * r, y1, cz + n1[2] * r], n1, m), i3 = this.vert([cx + n0[0] * r, y1, cz + n0[2] * r], n0, m);
      this.i.push(i0, i1, i2, i0, i2, i3);
    }
    if (cap !== false) {
      const cm = cap?.m ?? m, R = cap?.r, f = cap?.flags ?? 0;
      const uvOf = (dx, dz) => R ? [R[0] + (dx / r * .5 + .5) * (R[2] - R[0]), R[1] + (dz / r * .5 + .5) * (R[3] - R[1])] : [0, 0];
      const c = this.vert([cx, y1, cz], [0, 1, 0], cm, uvOf(0, 0), f);
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
        const p0 = [Math.sin(a0) * r, Math.cos(a0) * r], p1 = [Math.sin(a1) * r, Math.cos(a1) * r];
        const i0 = this.vert([cx + p0[0], y1, cz + p0[1]], [0, 1, 0], cm, uvOf(p0[0], p0[1]), f), i1 = this.vert([cx + p1[0], y1, cz + p1[1]], [0, 1, 0], cm, uvOf(p1[0], p1[1]), f);
        this.i.push(c, i0, i1);
      }
    }
  }
  /** A dome (half sphere, flattened by `k`) on the board. */
  dome(cx, cz, r, y0, k, m, seg = 20) {
    const rows = 8, idx = [];
    for (let j = 0; j <= rows; j++) {
      const b = j / rows * Math.PI / 2, row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2, n = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
        row.push(this.vert([cx + n[0] * r, y0 + n[1] * r * k, cz + n[2] * r], [n[0], n[1] / Math.max(k, .2), n[2]], m));
      }
      idx.push(row);
    }
    for (let j = 0; j < rows; j++) for (let s = 0; s < seg; s++) this.i.push(idx[j][s], idx[j][s + 1], idx[j + 1][s + 1], idx[j][s], idx[j + 1][s + 1], idx[j + 1][s]);
  }
}

/** Rotates a local footprint point (quarter turns) and moves it to (x, y). */
const place = (x, y, rot) => (lx, ly) => {
  const r = ((rot % 4) + 4) % 4;
  const [a, b] = r === 0 ? [lx, ly] : r === 1 ? [-ly, lx] : r === 2 ? [-lx, -ly] : [ly, -lx];
  return [x + a, y + b];
};
/** A local rectangle → board rectangle [x0, y0, x1, y1] after rotation. */
const rectOf = (T, x0, y0, x1, y1) => { const a = T(x0, y0), b = T(x1, y1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };

/**
 * The parts factory for one board build: every call draws the part's footprint on L at once and
 * keeps its geometry in `list` for board.js. L.key is the key light (shadows fall away from it).
 */
export function makeParts(L) {
  const list = [];
  const key = L.keyDir ?? [-.55, .75, -.25];
  const shOff = h => [-key[0] / key[1] * h * .9, -key[2] / key[1] * h * .9];
  const add = g => { list.push({ data: g }); return g; };
  // the marking atlas: a row cursor over a 4096 × 2048 canvas, at most 40 px a millimetre
  const A = L.atlas, cur = L.atlasNext, AW = A.canvas.width, AH = A.canvas.height;
  const slot = (w, h) => {
    const s = Math.min(40, 560 / Math.max(w, h)), pw = Math.round(w * s), ph = Math.round(h * s);
    if (cur[0] + pw > AW) { cur[0] = 0; cur[1] += cur[2] + 4; cur[2] = 0; }
    if (cur[1] + ph > AH) throw new Error('circuit-board: the marking atlas is full');
    const r = { x: cur[0], y: cur[1], w: pw, h: ph };
    cur[0] += pw + 4; cur[2] = Math.max(cur[2], ph);
    return { ...r, uv: [r.x / AW, r.y / AH, (r.x + pw) / AW, (r.y + ph) / AH], s };
  };
  const pad = (layer, r) => { L.cu.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); L[layer].fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); };
  const shadow = (r, h, round = 0) => {
    const o = shOff(h), g = L.shadow;
    g.globalAlpha = Math.min(1, .55 + h * .04);
    g.beginPath(); g.roundRect ? g.roundRect(r[0] + o[0] * .5, r[1] + o[1] * .5, r[2] - r[0] + Math.abs(o[0]) * .5, r[3] - r[1] + Math.abs(o[1]) * .5, round) : g.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    g.fill(); g.globalAlpha = 1;
  };
  const silkText = (t, x, y, size, align = 'center') => {
    const g = L.silk; g.font = `700 ${size}px 'JetBrains Mono'`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y);
  };
  const mark = (w, h, lines, { dot = true, size = .26, light = 'rgba(178,182,186,.9)' } = {}) => {
    const S = slot(w, h), g = A;
    g.save(); g.translate(S.x, S.y); g.scale(S.s, S.s);
    g.fillStyle = light; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.min(h / (lines.length + 1.2), w / Math.max(...lines.map(l => l.length), 1) / .62) * (size / .26) ;
    lines.forEach((l, i) => { g.font = `${i === 0 ? 700 : 400} ${fs}px 'JetBrains Mono'`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.25); });
    if (dot) { g.beginPath(); g.arc(Math.min(w, h) * .14, Math.min(w, h) * .14, Math.min(w, h) * .055, 0, Math.PI * 2); g.fillStyle = 'rgba(200,204,208,.55)'; g.fill(); }
    g.restore();
    return S.uv;
  };
  const P = {
    list,
    /** A moulded package: kind 'qfp' (leads on four sides), 'soic' (two sides) or 'qfn' (no leads). */
    chip({ x, y, w = 10, h = 10, t = 1.4, kind = 'qfp', n = 12, pitch = .5, mark: mk = ['SVX', '4021'], ref = 'U1', rot = 0, refAt = 'top' }) {
      const g = new Geo(), T = place(x, y, rot);
      const body = rectOf(T, -w / 2, -h / 2, w / 2, h / 2);
      const swap = rot % 2 === 1;
      const uv = mark(swap ? h : w, swap ? w : h, mk);
      // top uv rect follows the rotation: draw marks upright for rot 0, rotate the mapping otherwise
      const top = { r: rot % 4 === 2 ? [uv[2], uv[3], uv[0], uv[1]] : uv, flags: 1 };
      g.cbox(body[0], .12, body[1], body[2], t, body[3], Math.min(.3, t * .2), MAT.epoxy, top);
      const sides = kind === 'qfp' ? [0, 1, 2, 3] : kind === 'soic' ? [1, 3] : [0, 1, 2, 3];
      const pins = [[], [], [], []];   // the outer end of each pad, per side (top, right, bottom, left before rotation)
      const leadW = kind === 'soic' ? .42 : .22, reach = kind === 'qfn' ? .25 : 1.05;
      for (const s of sides) {
        const along = (s % 2 === 0) ? w : h, edge = (s % 2 === 0) ? h / 2 : w / 2;
        for (let k = 0; k < n; k++) {
          const o = (k - (n - 1) / 2) * pitch;
          // local frame: side 0 = top (−y), 1 = right (+x), 2 = bottom (+y), 3 = left (−x)
          const loc = (a, b) => s === 0 ? [o + a, -edge - b] : s === 1 ? [edge + b, o + a] : s === 2 ? [o + a, edge + b] : [-edge - b, o + a];
          const lr = (b0, b1, a = leadW / 2) => { const p0 = T(...loc(-a, b0)), p1 = T(...loc(a, b1)); return [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]; };
          const pd = lr(kind === 'qfn' ? -.55 : .05, reach + .55, (kind === 'soic' ? .6 : .3) / 2);
          pad('tin', pd);
          pins[s].push(T(...loc(0, reach + .5)));
          if (kind !== 'qfn') {
            const sh = lr(0, .38), ft = lr(.38, reach);
            g.box(sh[0], t * .42, sh[1], sh[2], t * .42 + .14, sh[3], MAT.tin);
            const vt = lr(.32, .46);
            g.box(vt[0], .02, vt[1], vt[2], t * .42 + .14, vt[3], MAT.tin);
            g.box(ft[0], .02, ft[1], ft[2], .16, ft[3], MAT.tin);
          } else {
            const ft = lr(-.02, reach);
            g.box(ft[0], .02, ft[1], ft[2], .1, ft[3], MAT.tin);
          }
        }
      }
      // silkscreen: corner marks clear of the pads, pin 1, the designator
      const m = (kind === 'qfn' ? .6 : 1.9), sx = w / 2 + m, sy = h / 2 + (kind === 'soic' ? .4 : m), c = Math.min(w, h) * .18;
      const S = L.silk; S.lineWidth = .15;
      for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = T(ax * sx, ay * sy), q1 = T(ax * (sx - c), ay * sy), q2 = T(ax * sx, ay * (sy - c));
        S.beginPath(); S.moveTo(q1[0], q1[1]); S.lineTo(p[0], p[1]); S.lineTo(q2[0], q2[1]); S.stroke();
      }
      const d1 = T(-sx - .5, -sy - .5); S.beginPath(); S.arc(d1[0], d1[1], .28, 0, Math.PI * 2); S.fill();
      if (ref) { const rp = refAt === 'top' ? T(0, -sy - 1.3) : T(0, sy + 1.3); silkText(ref, rp[0], rp[1], 1.1); }
      shadow(rectOf(T, -w / 2 - (kind === 'qfn' ? 0 : .8), -h / 2 - (kind === 'qfn' ? 0 : .8), w / 2 + (kind === 'qfn' ? 0 : .8), h / 2 + (kind === 'qfn' ? 0 : .8)), t, .4);
      add(g);
      return { body, T, pins };
    },
    /** A chip resistor ('R'), capacitor ('C') or inductor ('L') in 0603, 0805 or 1206. */
    passive({ x, y, kind = 'R', size = '0805', rot = 0, code = '', ref = '' }) {
      const [l, w, t] = { '0402': [1, .5, .35], '0603': [1.6, .8, .45], '0805': [2, 1.25, .5], '1206': [3.2, 1.6, .55] }[size];
      const g = new Geo(), T = place(x, y, rot), cap = Math.min(.45, l * .22);
      const body = rectOf(T, -l / 2 + cap, -w / 2, l / 2 - cap, w / 2);
      if (kind === 'R') {
        const uv = code ? mark(rot % 2 ? w : l - 2 * cap, rot % 2 ? l - 2 * cap : w, [code], { dot: false, light: 'rgba(235,236,232,.92)' }) : null;
        g.box(body[0], .03, body[1], body[2], t - .04, body[3], MAT.ceramicR);
        g.box(body[0], t - .05, body[1], body[2], t, body[3], MAT.resTop, uv && { r: uv, flags: 1 });
      } else g.box(body[0], .03, body[1], body[2], t, body[3], kind === 'C' ? MAT.capC : MAT.ferrite);
      for (const sgn of [-1, 1]) {
        const e = rectOf(T, sgn < 0 ? -l / 2 : l / 2 - cap, -w / 2, sgn < 0 ? -l / 2 + cap : l / 2, w / 2);
        g.box(e[0], .02, e[1] - .01, e[2], t + .01, e[3] + .01, MAT.tin);
        pad('tin', rectOf(T, sgn < 0 ? -l / 2 - .35 : l / 2 - cap * .6, -w / 2 - .12, sgn < 0 ? -l / 2 + cap * .6 : l / 2 + .35, w / 2 + .12));
      }
      if (ref) { const rp = T(0, -w / 2 - .95); silkText(ref, rp[0], rp[1], .75); }
      shadow(rectOf(T, -l / 2, -w / 2, l / 2, w / 2), t, .2);
      add(g);
      return { T, ends: [T(-l / 2 - .1, 0), T(l / 2 + .1, 0)] };
    },
    /** An aluminium electrolytic can on its black base, scored top, polarity in silkscreen. */
    ecap({ x, y, r = 3.15, h = 5.6, ref = 'C1' }) {
      const g = new Geo(), b = r + .3;
      g.box(x - b, 0, y - b, x + b, .9, y + b, MAT.plastic);
      const S = slot(2 * r, 2 * r), a = A;
      a.save(); a.translate(S.x, S.y); a.scale(S.s, S.s);
      // the vent: a scored cross, a little darker than the can
      a.strokeStyle = 'rgba(120,122,126,.7)'; a.lineWidth = .12;
      a.beginPath(); a.moveTo(r * .45, r * .45); a.lineTo(r * 1.55, r * 1.55); a.moveTo(r * 1.55, r * .45); a.lineTo(r * .45, r * 1.55); a.stroke();
      a.restore();
      // the aluminium can shows only on top; the sleeve covers its side up to the rolled rim
      g.cyl(x, y, r * .96, h - .4, h, MAT.alu, 36, { r: S.uv, flags: 1 });
      g.cyl(x, y, r, .9, h - .4, MAT.sleeve, 36, { m: MAT.sleeve });
      for (const s of [-1, 1]) pad('tin', [x + s * (r - .2) - .7, y - .8, x + s * (r - .2) + .7, y + .8]);
      const Sg = L.silk; Sg.lineWidth = .15;
      Sg.beginPath(); Sg.moveTo(x - b - .4 + 1.2, y - b - .4); Sg.lineTo(x + b + .4, y - b - .4); Sg.lineTo(x + b + .4, y + b + .4); Sg.lineTo(x - b - .4 + 1.2, y + b + .4); Sg.lineTo(x - b - .4, y + b + .4 - 1.2); Sg.lineTo(x - b - .4, y - b - .4 + 1.2); Sg.closePath(); Sg.stroke();
      silkText('+', x - b - 1.2, y - b + .4, 1.3);
      if (ref) silkText(ref, x, y + b + 1.3, 1.1);
      shadow([x - b, y - b, x + b, y + b], h, r);
      add(g);
    },
    /** A small LED that lights with emit slot `emit` (0..15), or at its own moment `on` (1/25 s). */
    led({ x, y, rot = 0, col = lin('#ff5a2a'), emit = 0, on = 0, ref = '', polarity = true }) {
      const g = new Geo(), T = place(x, y, rot), l = 2, w = 1.25;
      const m = { col: col.map(c => c * .35), rough: .15, metal: 0, emit: on > 0 ? -on : emit + 1 };
      const b = rectOf(T, -l / 2 + .4, -w / 2, l / 2 - .4, w / 2);
      g.box(b[0], .03, b[1], b[2], .45, b[3], { col: [.8, .78, .72], rough: .5, metal: 0 });
      const c = T(0, 0);
      g.dome(c[0], c[1], .55, .45, .8, m);
      for (const sgn of [-1, 1]) {
        const e = rectOf(T, sgn < 0 ? -l / 2 : l / 2 - .4, -w / 2, sgn < 0 ? -l / 2 + .4 : l / 2, w / 2);
        g.box(e[0], .02, e[1], e[2], .46, e[3], MAT.tin);
        pad('tin', rectOf(T, sgn < 0 ? -l / 2 - .35 : l / 2 - .25, -w / 2 - .12, sgn < 0 ? -l / 2 + .25 : l / 2 + .35, w / 2 + .12));
      }
      // polarity: a small bar on the cathode side
      const Sg = L.silk, p0 = T(-l / 2 - .7, -w / 2 - .2), p1 = T(-l / 2 - .7, w / 2 + .2);
      if (polarity) { Sg.lineWidth = .18; Sg.beginPath(); Sg.moveTo(p0[0], p0[1]); Sg.lineTo(p1[0], p1[1]); Sg.stroke(); }
      if (ref) { const rp = T(0, -w / 2 - .95); silkText(ref, rp[0], rp[1], .75); }
      shadow(rectOf(T, -l / 2, -w / 2, l / 2, w / 2), .9, .3);
      add(g);
      return { T, ends: [T(-l / 2 - .1, 0), T(l / 2 + .1, 0)] };
    },
    /** A pin header: black base, gold pins, through-hole rings under it. */
    header({ x, y, n = 4, rows = 1, pitch = 2.54, h = 8.5, rot = 0, ref = 'J1' }) {
      const g = new Geo(), T = place(x, y, rot), W = n * pitch, D = rows * pitch;
      const b = rectOf(T, -W / 2, -D / 2, W / 2, D / 2);
      g.cbox(b[0], 0, b[1], b[2], 2.5, b[3], .25, MAT.plastic);
      for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
        const c = T(-W / 2 + (i + .5) * pitch, -D / 2 + (j + .5) * pitch);
        g.box(c[0] - .32, 2.5, c[1] - .32, c[0] + .32, h, c[1] + .32, MAT.gold);
        L.cu.beginPath(); L.cu.arc(c[0], c[1], .85, 0, Math.PI * 2); L.cu.fill();
        L.gold.beginPath(); L.gold.arc(c[0], c[1], .85, 0, Math.PI * 2); L.gold.fill();
      }
      const Sg = L.silk; Sg.lineWidth = .15; Sg.strokeRect(b[0] - .3, b[1] - .3, b[2] - b[0] + .6, b[3] - b[1] + .6);
      const p1 = T(-W / 2 - .9, -D / 2 + pitch / 2); silkText('1', p1[0], p1[1], 1);
      if (ref) { const rp = T(0, -D / 2 - 1.4); silkText(ref, rp[0], rp[1], 1.1); }
      shadow(b, h * .5, .3);
      add(g);
    },
    /**
     * A seven-segment display module whose face shows the display canvas region `face` (uv). Its pins
     * stand in two rows under the body (returned, for the traces that feed them).
     */
    display({ x, y, w, h, t = 6, face = [0, 0, 1, 1], ref = 'DS1', pins = 8 }) {
      const g = new Geo();
      g.cbox(x - w / 2, 0, y - h / 2, x + w / 2, t, y + h / 2, .35, MAT.display, { r: face, flags: 2 });
      const rows = [[], []];
      for (let i = 0; i < pins; i++) for (const [k, sy] of [[0, -1], [1, 1]]) {
        const px = x - (pins - 1) / 2 * 2.54 + i * 2.54, py = y + sy * (h / 2 - 2.2);
        L.cu.beginPath(); L.cu.arc(px, py, .8, 0, Math.PI * 2); L.cu.fill();
        L.drill.beginPath(); L.drill.arc(px, py, .4, 0, Math.PI * 2); L.drill.fill();
        rows[k].push([px, py]);
      }
      const Sg = L.silk; Sg.lineWidth = .18; Sg.strokeRect(x - w / 2 - .6, y - h / 2 - .6, w + 1.2, h + 1.2);
      if (ref) silkText(ref, x - w / 2 + 1.5, y + h / 2 + 1.6, 1.2, 'left');
      shadow([x - w / 2, y - h / 2, x + w / 2, y + h / 2], t, .5);
      add(g);
      return { pins: rows };
    },
    /** A screw terminal block (n ways, 5 mm), blue, wires in from the front (+z). */
    terminal({ x, y, n = 2, ref = 'X1' }) {
      const g = new Geo(), W = n * 5, D = 7.6, Hh = 9.6;
      g.cbox(x - W / 2, 0, y - D / 2, x + W / 2, Hh, y + D / 2, .5, MAT.blue);
      for (let i = 0; i < n; i++) {
        const cx = x - W / 2 + (i + .5) * 5;
        const S = slot(3.4, 3.4), a = A;
        a.save(); a.translate(S.x, S.y); a.scale(S.s, S.s); a.fillStyle = 'rgba(30,30,32,.9)'; a.fillRect(.25, 1.45, 2.9, .5); a.restore();
        g.cyl(cx, y - .6, 1.7, Hh - .6, Hh + .15, MAT.steel, 24, { r: S.uv, flags: 1 });
        g.box(cx - 1.6, 1.2, y + D / 2 - .1, cx + 1.6, 4.4, y + D / 2 + .02, { col: [.01, .01, .012], rough: .8, metal: 0 });
        L.cu.beginPath(); L.cu.arc(cx, y, 1.3, 0, Math.PI * 2); L.cu.fill();
      }
      if (ref) silkText(ref, x, y - D / 2 - 1.4, 1.2);
      shadow([x - W / 2, y - D / 2, x + W / 2, y + D / 2], Hh * .6, .5);
      add(g);
    },
    /** A moulded power inductor with its value code. */
    inductor({ x, y, s = 6, h = 3.2, code = '4R7', ref = 'L1' }) {
      const g = new Geo(), uv = mark(s, s, [code], { dot: false, light: 'rgba(170,172,176,.85)' });
      g.cbox(x - s / 2, 0, y - s / 2, x + s / 2, h, y + s / 2, .5, MAT.ferrite, { r: uv, flags: 1 });
      for (const sg of [-1, 1]) pad('tin', [x + sg * s / 2 - (sg > 0 ? 1.2 : 0) - (sg < 0 ? .5 : 0), y - s * .3, x + sg * s / 2 + (sg > 0 ? .5 : 0) + (sg < 0 ? 1.2 : 0), y + s * .3]);
      if (ref) silkText(ref, x, y + s / 2 + 1.3, 1.1);
      shadow([x - s / 2, y - s / 2, x + s / 2, y + s / 2], h, .8);
      add(g);
    },
    /** A crystal in a low metal can (marked with its frequency). */
    crystal({ x, y, l = 11, w = 4.6, h = 3.4, code = '16.000', ref = 'Y1', rot = 0 }) {
      const g = new Geo(), T = place(x, y, rot), b = rectOf(T, -l / 2, -w / 2, l / 2, w / 2);
      const uv = mark(rot % 2 ? w : l, rot % 2 ? l : w, [code], { dot: false, light: 'rgba(60,62,66,.8)' });
      g.cbox(b[0], 0, b[1], b[2], h, b[3], 1.1, MAT.steel, { r: uv, flags: 1 });
      for (const sg of [-1, 1]) { const p = T(sg * (l / 2 - 1.5), 0); pad('tin', [p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1]); }
      if (ref) { const rp = T(0, -w / 2 - 1.2); silkText(ref, rp[0], rp[1], 1.1); }
      shadow(b, h, 1.2);
      add(g);
    },
    /** A via: copper ring under the mask (tented) or open in gold. */
    via(x, y, { d = .3, ring = .6, open = false } = {}) {
      L.cu.beginPath(); L.cu.arc(x, y, ring / 2, 0, Math.PI * 2); L.cu.fill();
      if (open) { L.gold.beginPath(); L.gold.arc(x, y, ring / 2, 0, Math.PI * 2); L.gold.fill(); L.drill.beginPath(); L.drill.arc(x, y, d / 2, 0, Math.PI * 2); L.drill.fill(); }
      else { L.drill.globalAlpha = .35; L.drill.beginPath(); L.drill.arc(x, y, d / 2, 0, Math.PI * 2); L.drill.fill(); L.drill.globalAlpha = 1; }
    },
    fiducial(x, y) { L.cu.beginPath(); L.cu.arc(x, y, .5, 0, Math.PI * 2); L.cu.fill(); L.gold.beginPath(); L.gold.arc(x, y, .5, 0, Math.PI * 2); L.gold.fill(); L.silk.lineWidth = .12; L.silk.beginPath(); L.silk.arc(x, y, 1.4, 0, Math.PI * 2); L.silk.stroke(); },
    /** A plated mounting hole with a ring of vias. */
    hole(x, y, d = 3.2) {
      for (const g of [L.cu, L.gold]) { g.beginPath(); g.arc(x, y, d * .95, 0, Math.PI * 2); g.fill(); }
      L.drill.beginPath(); L.drill.arc(x, y, d / 2, 0, Math.PI * 2); L.drill.fill();
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; P.via(x + Math.cos(a) * d * .75, y + Math.sin(a) * d * .75, { d: .25, ring: .4, open: true }); }
    },
  };
  return P;
}
