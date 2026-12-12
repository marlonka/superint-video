/**
 * manga-panels world: the places a chapter happens in, drawn the way a manga background is
 * drawn: ruled with a straightedge to one vanishing point, greys only as screentone, skies as a
 * cut dot gradation with outlined clouds. Each place is painted once per panel size into a plate
 * (`place()`), so a frame only copies it.
 *
 * Places: 'street' (a narrow shopping street with signs and power lines), 'roof' (a school roof:
 * fence, water tank, the city beyond), 'room' (a classroom or office: windows down the left,
 * a board at the back) and 'sky' (clouds only). Every place has a day and a night version.
 */
import { INK, PAPER, rng, canvas, cached, path, poly, oval, tone, fit, gradTone, stroke, taper, clamp, lerp, TAU, speedLines as speedLinesW, focusLines as focusLinesW } from './ink.js';

export const PLACES = ['street', 'roof', 'room', 'sky'];

// ---------------------------------------------------------------- helpers

/** A pinhole camera at eye height `eye` (m), focal `f` px, vanishing point (vx, hy). */
function camera(vx, hy, f, eye) {
  return (X, Y, Z) => [vx + (X * f) / Z, hy + ((eye - Y) * f) / Z];
}
const fillP = (g, pts, d) => { g.fillStyle = fit(g, typeof d === 'number' ? tone(d) : d); g.fill(poly(pts)); };
const line = (g, a, b, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };

/** A cumulus cloud: puffs heaped on a flat base, paper inside one ink outline, toned underneath. */
export function cloud(g, x, y, w, h, R, { lw = 2, shade = 0.28, night = false } = {}) {
  const n = 5 + Math.floor(R() * 3), puffs = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, s = Math.sin(Math.PI * t);
    const r = h * (0.3 + 0.42 * s) * (0.85 + R() * 0.3);
    puffs.push([x + (t - 0.5) * (w - r * 1.2), y - h * 0.5 * s * (0.8 + R() * 0.4) + r * 0.45, r]);
  }
  const U = new Path2D();
  for (const [px, py, r] of puffs) { U.moveTo(px + r, py); U.arc(px, py, r, 0, TAU); }
  let x0 = Infinity, x1 = -Infinity;
  for (const [px, py, r] of puffs) if (Math.abs(py - y) < r) { const d = Math.sqrt(r * r - (py - y) ** 2); x0 = Math.min(x0, px - d); x1 = Math.max(x1, px + d); }
  g.save(); g.beginPath(); g.rect(x - w * 2, y - h * 4, w * 4, h * 4); g.clip();
  const edge = night ? PAPER : INK;
  g.fillStyle = edge;
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(px, py, r + lw, 0, TAU); g.fill(); }
  g.fillStyle = night ? fit(g, tone(0.72)) : PAPER;
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
  g.clip(U);
  g.fillStyle = fit(g, tone(night ? 0.9 : shade));
  g.fillRect(x - w, y - h * 0.24, w * 2, h);
  for (const [px, py, r] of puffs) { g.save(); g.beginPath(); g.arc(px - r * 0.18, py - r * 0.2, r * 0.86, 0, TAU); g.clip(); g.restore(); }
  g.restore();
  if (x1 > x0) { g.strokeStyle = edge; g.lineWidth = lw * 1.2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
}

/** A sky over [x, y, w, h]: a dot gradation (day) or ink with stars (night), with clouds. */
export function paintSky(g, x, y, w, h, R, { night = false, u = 10, clouds = 3, d0 = 0.46, d1 = 0 } = {}) {
  if (night) {
    g.fillStyle = INK; g.fillRect(x, y, w, h);
    gradTone(g, x, y + h * 0.55, w, h * 0.45, 0.99, 0.7);
    g.fillStyle = PAPER;
    for (let i = 0; i < 90; i++) {
      const sx = x + R() * w, sy = y + R() * h * 0.7, r = (0.08 + R() * 0.18) * u;
      if (R() < 0.12) { taper(g, [[sx - r * 4, sy], [sx + r * 4, sy]], r * 0.9, PAPER); taper(g, [[sx, sy - r * 4], [sx, sy + r * 4]], r * 0.9, PAPER); }
      else { g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill(); }
    }
  } else gradTone(g, x, y, w, h, d0, d1, { ease: t => Math.pow(t, 0.8) });
  for (let i = 0; i < clouds; i++) {
    const cw = w * (0.22 + R() * 0.2), ch = cw * (0.26 + R() * 0.12);
    cloud(g, x + w * (0.12 + 0.76 * ((i + R() * 0.6) / Math.max(1, clouds))), y + h * (0.28 + R() * 0.5), cw, ch, R, { lw: 0.28 * u, night });
  }
}

// ---------------------------------------------------------------- street

function paintStreet(g, w, h, R, { u, night }) {
  const hy = h * 0.46, vx = w * 0.53, f = h * 0.95, eye = 1.6;
  const P = camera(vx, hy, f, eye);
  const lw = 0.2 * u, lw2 = 0.12 * u;
  paintSky(g, 0, 0, w, hy + 2, R, { night, u, clouds: 2, d0: 0.42 });
  // the road and pavements
  const near = 2.2, far = 400;
  fillP(g, [P(-7.5, 0, near), P(7.5, 0, near), P(7.5, 0, far), P(-7.5, 0, far)], night ? 0.82 : 0.12);
  fillP(g, [P(-4.2, 0, near), P(4.2, 0, near), P(4.2, 0, far), P(-4.2, 0, far)], night ? 0.7 : 0.05);
  g.strokeStyle = night ? PAPER : INK;
  for (const X of [-4.2, 4.2]) line(g, P(X, 0, near), P(X, 0, far), lw);
  // the dashed centre line
  g.fillStyle = night ? PAPER : INK;
  for (let z = 5; z < 160; z += 7) fillP(g, [P(-0.12, 0, z), P(0.12, 0, z), P(0.12, 0, z + 3.2), P(-0.12, 0, z + 3.2)], night ? PAPER : INK);
  // A zebra crossing and offset shadows keep the paving in the same perspective.
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.91;
    fillP(g, [P(x - 0.31, 0, 4.45), P(x + 0.31, 0, 4.45), P(x + 0.31, 0, 6.4), P(x - 0.31, 0, 6.4)], night ? 0.28 : 0.33);
  }
  g.strokeStyle = night ? PAPER : INK;
  for (const side of [-1, 1]) {
    for (let z = 3; z < 40; z += 1.2) line(g, P(side * 4.2, 0, z), P(side * 7.5, 0, z), lw2);
    line(g, P(side * 5.2, 0, near), P(side * 5.2, 0, far), lw2);
  }
  // buildings, far to near, on both sides
  for (const side of [-1, 1]) {
    const Xf = 7.5 * side, blds = [];
    for (let z = 3.5; z < 230;) {
      const len = 7 + R() * 11, ht = side < 0 ? 9 + R() * 16 : 7 + R() * 12;
      blds.push({ za: z, zb: z + len, ht, floors: Math.max(2, Math.round(ht / 3.2)), sign: R() < 0.6, signZ: z + 1 + R() * (len - 2), awn: R() < 0.5 });
      z += len + (R() < 0.25 ? 1.2 : 0);
    }
    for (let i = blds.length - 1; i >= 0; i--) {
      const b = blds[i], Xo = Xf + side * 30;
      // the front face, toward us, seen where the nearer building is lower
      fillP(g, [P(Xf, 0, b.za), P(Xo, 0, b.za), P(Xo, b.ht, b.za), P(Xf, b.ht, b.za)], night ? INK : PAPER);
      g.strokeStyle = night ? PAPER : INK;
      line(g, P(Xf, b.ht, b.za), P(Xo, b.ht, b.za), lw);
      // the facade along the street
      const fac = [P(Xf, 0, b.za), P(Xf, b.ht, b.za), P(Xf, b.ht, b.zb), P(Xf, 0, b.zb)];
      fillP(g, fac, night ? INK : side < 0 ? 0.22 : PAPER);
      // windows: rows by floor, bays along the street
      const bays = Math.max(2, Math.round((b.zb - b.za) / 2.6));
      for (let fl = 1; fl < b.floors; fl++) {
        const y0 = fl * 3.1 + 0.8, y1 = y0 + 1.6;
        if (y1 > b.ht - 0.4) break;
        for (let k = 0; k < bays; k++) {
          const z0 = lerp(b.za, b.zb, (k + 0.2) / bays), z1 = lerp(b.za, b.zb, (k + 0.8) / bays);
          const q = [P(Xf, y0, z0), P(Xf, y1, z0), P(Xf, y1, z1), P(Xf, y0, z1)];
          const lit = R() < 0.55;
          fillP(g, q, night ? (lit ? PAPER : 0.85) : side < 0 ? 0.62 : 0.4);
          if (q[0][0] - q[3][0] > 6 || q[3][0] - q[0][0] > 6) { g.strokeStyle = night ? PAPER : INK; g.lineWidth = lw2; g.stroke(poly(q)); }
        }
      }
      // the shop at the bottom: a dark doorway and an awning
      const s0 = lerp(b.za, b.zb, 0.12), s1 = lerp(b.za, b.zb, 0.88);
      fillP(g, [P(Xf, 0, s0), P(Xf, 2.4, s0), P(Xf, 2.4, s1), P(Xf, 0, s1)], night ? PAPER : 0.78);
      if (b.za < 42) {
        const edge = night ? INK : PAPER;
        g.strokeStyle = edge;
        for (let j = 0; j < bays; j++) {
          const za = lerp(s0, s1, j / bays), zb = lerp(s0, s1, (j + 1) / bays);
          const z = f => lerp(za, zb, f);
          line(g, P(Xf, 0, za), P(Xf, 2.4, za), lw * 1.6);
          fillP(g, [P(Xf, 0.44, z(0.1)), P(Xf, 0.44, z(0.88)), P(Xf, 1.83, z(0.88)), P(Xf, 1.83, z(0.1))], night ? 0.2 : 0.55);
          line(g, P(Xf, 1.82, z(0.18)), P(Xf, 0.45, z(0.55)), lw * 1.35);
          line(g, P(Xf, 1.82, z(0.31)), P(Xf, 0.45, z(0.68)), lw2);
          for (let k = 0; k < 4; k++) {
            const h = 0.53 + ((j + k) % 3) * 0.12, m = 0.16 + k * 0.17;
            fillP(g, [P(Xf, 0.44, z(m)), P(Xf, h, z(m)), P(Xf, h, z(m + 0.12)), P(Xf, 0.44, z(m + 0.12))], INK);
          }
        }
        line(g, P(Xf, 2.01, s0), P(Xf, 2.01, s1), lw * 1.8);
      }
      if (b.awn) {
        const aw = [P(Xf, 2.9, s0), P(Xf - side * 1.3, 2.4, s0), P(Xf - side * 1.3, 2.4, s1), P(Xf, 2.9, s1)];
        fillP(g, aw, night ? 0.6 : PAPER);
        g.save(); g.clip(poly(aw)); g.strokeStyle = INK; g.lineWidth = lw * 0.8;
        for (let k = 1; k < 8; k++) { const z = lerp(s0, s1, k / 8); line(g, P(Xf, 3, z), P(Xf - side * 1.4, 2.3, z), lw * 0.8); }
        g.restore();
        g.strokeStyle = night ? PAPER : INK; g.lineWidth = lw; g.stroke(poly(aw));
      }
      g.strokeStyle = night ? PAPER : INK; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(poly(fac));
      // a sign board standing out from the wall, blank but for a few ink marks
      if (b.sign) {
        const z = b.signZ, sy0 = 3.4, sy1 = Math.min(b.ht - 0.6, 3.4 + 4 + R() * 3), sx1 = Xf - side * 1.1;
        const sg = [P(Xf, sy0, z), P(sx1, sy0, z), P(sx1, sy1, z), P(Xf, sy1, z)];
        fillP(g, sg, night ? (R() < 0.5 ? PAPER : 0.4) : PAPER);
        g.strokeStyle = INK; g.lineWidth = lw; g.stroke(poly(sg));
        const [ax, ay] = P((Xf + sx1) / 2, sy1 - 0.6, z), [bx, by] = P((Xf + sx1) / 2, sy0 + 0.6, z);
        const n = 2 + Math.floor(R() * 2);
        for (let k = 0; k < n; k++) {
          const t0 = (k + 0.2) / n, t1 = (k + 0.8) / n;
          taper(g, [[lerp(ax, bx, t0), lerp(ay, by, t0)], [lerp(ax, bx, t1), lerp(ay, by, t1)]], Math.max(1, Math.abs(P(Xf, 0, z)[0] - P(sx1, 0, z)[0]) * 0.32), INK);
        }
      }
    }
  }
  // power poles and the lines between them
  const poles = [];
  for (let z = 6; z < 140; z += 22) poles.push(z);
  g.strokeStyle = night ? PAPER : INK;
  for (const side of [-1, 1]) {
    const X = 4.8 * side;
    for (const z of poles) {
      const b = P(X, 0, z), t = P(X, 10.5, z), wpx = Math.max(1.2, (0.32 * f) / z);
      g.fillStyle = INK; g.fillRect(b[0] - wpx / 2, t[1], wpx, b[1] - t[1]);
      if (night) { g.lineWidth = Math.max(0.8, wpx * 0.12); g.strokeRect(b[0] - wpx / 2, t[1], wpx, b[1] - t[1]); }
      const c0 = P(X - side * 1.2, 9.6, z), c1 = P(X + side * 0.6, 9.6, z);
      line(g, c0, c1, Math.max(1, wpx * 0.6));
    }
    for (let i = 0; i < poles.length - 1; i++) for (const [dx, dy] of [[-0.9, 9.6], [0.4, 9.6], [0, 10.3]]) {
      const a = P(X + side * dx, dy, poles[i]), b = P(X + side * dx, dy, poles[i + 1]);
      const sag = Math.abs(a[1] - b[1]) * 0.2 + (b[0] - a[0]) * 0.04 + (0.6 * f) / poles[i + 1];
      g.lineWidth = Math.max(0.8, lw2 * (12 / poles[i]) ** 0.4); g.beginPath(); g.moveTo(a[0], a[1]);
      g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]); g.stroke();
    }
  }
  // wires across the street, from pole to pole
  for (const z of poles.slice(0, 3)) {
    const a = P(-4.8, 10.3, z), b = P(4.8, 10.3, z);
    g.lineWidth = Math.max(1, lw2 * 1.2); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + (b[0] - a[0]) * 0.08, b[0], b[1]); g.stroke();
  }
  return { hy, vx, floor: P(0, 0, 9)[1], P };
}

// ---------------------------------------------------------------- roof

function paintRoof(g, w, h, R, { u, night }) {
  const hy = h * 0.6;
  const lw = 0.2 * u;
  paintSky(g, 0, 0, w, hy + 2, R, { night, u, clouds: 3, d0: 0.5 });
  // the city beyond: a far row in a light tone, a nearer row with window grids
  const rows = [{ d: night ? 0.75 : 0.18, top: 0.06, var: 0.08, win: false, y: hy }, { d: night ? 0.95 : 0.42, top: 0.12, var: 0.16, win: true, y: hy + h * 0.02 }];
  for (const r of rows) {
    let x = -w * 0.02;
    while (x < w) {
      const bw = w * (0.04 + R() * 0.07), bh = h * (r.top + R() * r.var);
      fillP(g, [[x, r.y], [x, r.y - bh], [x + bw, r.y - bh], [x + bw, r.y]], r.d);
      if (r.win) {
        g.fillStyle = night ? (R() < 0.5 ? PAPER : fit(g, tone(0.5))) : PAPER;
        const cols = Math.max(2, Math.round(bw / (1.6 * u))), rws = Math.max(2, Math.round(bh / (2.2 * u)));
        for (let a = 0; a < cols; a++) for (let b = 1; b < rws; b++) if (R() < (night ? 0.5 : 0.8)) g.fillRect(x + (a + 0.3) * bw / cols, r.y - bh + b * bh / rws, bw / cols * 0.4, bh / rws * 0.36);
        g.strokeStyle = night ? PAPER : INK; g.lineWidth = lw * 0.7; g.strokeRect(x, r.y - bh, bw, bh);
      }
      x += bw + (R() < 0.3 ? w * 0.01 : 0);
    }
  }
  // a lattice tower far off
  const tx = w * (0.7 + R() * 0.15), tb = hy + h * 0.02, tt = hy - h * 0.38;
  g.strokeStyle = night ? PAPER : INK; g.lineWidth = lw * 0.8;
  const tw = h * 0.05;
  const legL = [[tx - tw, tb], [tx - tw * 0.08, tt]], legR = [[tx + tw, tb], [tx + tw * 0.08, tt]];
  line(g, ...legL, lw); line(g, ...legR, lw);
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9, t1 = (i + 1) / 9;
    const a0 = [lerp(legL[0][0], legL[1][0], t0), lerp(tb, tt, t0)], b0 = [lerp(legR[0][0], legR[1][0], t0), lerp(tb, tt, t0)];
    const a1 = [lerp(legL[0][0], legL[1][0], t1), lerp(tb, tt, t1)], b1 = [lerp(legR[0][0], legR[1][0], t1), lerp(tb, tt, t1)];
    line(g, a0, b1, lw * 0.5); line(g, b0, a1, lw * 0.5); line(g, a0, b0, lw * 0.6);
  }
  line(g, [tx, tt], [tx, tt - h * 0.06], lw);
  // the roof floor in perspective and the fence
  const fy = hy + h * 0.06;
  fillP(g, [[0, fy], [w, fy], [w, h], [0, h]], night ? 0.85 : 0.1);
  g.strokeStyle = night ? PAPER : INK;
  for (let i = -8; i <= 8; i++) line(g, [w / 2 + i * w * 0.06, fy], [w / 2 + i * w * 0.2, h], lw * 0.5);
  // the fence: posts, rails and a chain-link mesh
  const ft = hy - h * 0.12, fb = fy + h * 0.02;
  g.save(); g.beginPath(); g.rect(0, ft, w, fb - ft); g.clip();
  g.strokeStyle = night ? PAPER : INK; g.lineWidth = Math.max(0.8, lw * 0.45);
  const m = 2.2 * u;
  for (let x = -h; x < w + h; x += m) { line(g, [x, ft], [x + (fb - ft), fb], g.lineWidth); line(g, [x + (fb - ft), ft], [x, fb], g.lineWidth); }
  g.restore();
  g.fillStyle = night ? PAPER : INK;
  g.fillRect(0, ft - lw * 2, w, lw * 3.4); g.fillRect(0, fb - lw * 2, w, lw * 3);
  for (let x = w * 0.04; x < w; x += w * 0.16) g.fillRect(x, ft - lw * 2, lw * 3.6, fb - ft + lw * 4);
  // a water tank on legs at one side
  const wx = w * (R() < 0.5 ? 0.1 : 0.82), wy = ft - h * 0.06, ww = h * 0.18, wh = h * 0.12;
  g.strokeStyle = INK;
  for (const lx of [-0.4, 0.4]) { g.fillStyle = night ? PAPER : INK; g.fillRect(wx + lx * ww - lw, wy, lw * 2.2, fb - wy); }
  const tank = [[wx - ww / 2, wy], [wx - ww / 2, wy - wh], [wx + ww / 2, wy - wh], [wx + ww / 2, wy]];
  fillP(g, tank, night ? 0.6 : PAPER);
  g.save(); g.clip(poly(tank)); g.fillStyle = fit(g, tone(night ? 0.9 : 0.35)); g.fillRect(wx + ww * 0.15, wy - wh, ww * 0.35, wh); g.restore();
  g.lineWidth = lw * 1.2; g.strokeStyle = night ? PAPER : INK; g.stroke(poly(tank));
  for (let i = 1; i < 3; i++) line(g, [wx - ww / 2, wy - wh * i / 3], [wx + ww / 2, wy - wh * i / 3], lw * 0.6);
  return { hy, vx: w / 2, floor: h * 0.94 };
}

// ---------------------------------------------------------------- room

function paintRoom(g, w, h, R, { u, night }) {
  const hy = h * 0.44, vx = w * 0.56, f = h * 0.8, eye = 1.4;
  const P = camera(vx, hy, f, eye);
  const lw = 0.2 * u, X0 = -4.5, X1 = 5, Ht = 3.2, Zb = 14, Zn = 1.2;
  // walls, floor, ceiling
  fillP(g, [P(X0, 0, Zn), P(X1, 0, Zn), P(X1, 0, Zb), P(X0, 0, Zb)], night ? 0.55 : 0.16);
  fillP(g, [P(X0, Ht, Zn), P(X1, Ht, Zn), P(X1, Ht, Zb), P(X0, Ht, Zb)], night ? 0.7 : 0.08);
  fillP(g, [P(X1, 0, Zn), P(X1, Ht, Zn), P(X1, Ht, Zb), P(X1, 0, Zb)], night ? 0.6 : 0.1);
  fillP(g, [P(X0, 0, Zn), P(X0, Ht, Zn), P(X0, Ht, Zb), P(X0, 0, Zb)], night ? 0.5 : PAPER);
  fillP(g, [P(X0, 0, Zb), P(X1, 0, Zb), P(X1, Ht, Zb), P(X0, Ht, Zb)], night ? 0.5 : 0.05);
  g.strokeStyle = INK;
  // floor boards
  for (let x = X0; x <= X1; x += 0.6) line(g, P(x, 0, Zn), P(x, 0, Zb), lw * 0.45);
  // windows down the left wall, light falling through them onto the floor
  for (let z = 2.2; z < Zb - 1; z += 2.6) {
    const q = [P(X0, 0.9, z), P(X0, 2.8, z), P(X0, 2.8, z + 1.9), P(X0, 0.9, z + 1.9)];
    if (night) fillP(g, q, INK);
    else {
      g.save(); g.clip(poly(q)); gradTone(g, Math.min(q[0][0], q[2][0]), q[1][1], Math.abs(q[2][0] - q[0][0]) + 2, q[0][1] - q[1][1], 0.32, 0.04); g.restore();
      const lq = [P(X0, 0, z + 0.3), P(X0 + 2.6, 0, z + 1.2), P(X0 + 2.6, 0, z + 2.9), P(X0, 0, z + 2.1)];
      fillP(g, lq, PAPER);
    }
    g.lineWidth = lw * 1.2; g.strokeStyle = INK; g.stroke(poly(q));
    line(g, P(X0, 1.85, z), P(X0, 1.85, z + 1.9), lw * 0.8); line(g, P(X0, 0.9, z + 0.95), P(X0, 2.8, z + 0.95), lw * 0.8);
  }
  // the board on the back wall, with chalk marks
  const bd = [P(-2.6, 0.9, Zb - 0.01), P(2.6, 0.9, Zb - 0.01), P(2.6, 2.4, Zb - 0.01), P(-2.6, 2.4, Zb - 0.01)];
  fillP(g, bd, INK);
  const [b0, b1] = [bd[3], bd[1]];
  for (let i = 0; i < 5; i++) {
    const y = lerp(b0[1], b1[1], 0.2 + i * 0.15), x0 = lerp(b0[0], b1[0], 0.08 + R() * 0.1), x1 = lerp(b0[0], b1[0], 0.4 + R() * 0.5);
    taper(g, [[x0, y], [x1, y + (R() - 0.5) * 3]], Math.max(1, lw * 0.9), PAPER);
  }
  g.lineWidth = lw * 1.4; g.strokeStyle = INK; g.stroke(poly(bd));
  // ceiling lights
  for (let z = 3; z < Zb; z += 3.2) for (const x of [-1.6, 1.6]) {
    const q = [P(x - 0.6, Ht - 0.02, z), P(x + 0.6, Ht - 0.02, z), P(x + 0.6, Ht - 0.02, z + 0.4), P(x - 0.6, Ht - 0.02, z + 0.4)];
    fillP(g, q, night ? 0.3 : PAPER); g.lineWidth = lw; g.stroke(poly(q));
  }
  // desks: boxes in rows
  for (let z = 3.2; z < Zb - 2; z += 2.4) for (const x of [-2.2, 0.4, 3]) {
    const a = 0.75, d = 0.55, top = [P(x - a, 0.75, z), P(x + a, 0.75, z), P(x + a, 0.75, z + d), P(x - a, 0.75, z + d)];
    const front = [P(x - a, 0.75, z), P(x + a, 0.75, z), P(x + a, 0.1, z), P(x - a, 0.1, z)];
    fillP(g, front, night ? 0.8 : 0.45); fillP(g, top, night ? 0.4 : PAPER);
    g.lineWidth = lw * 0.9; g.strokeStyle = INK; g.stroke(poly(top)); g.stroke(poly(front));
  }
  // the corners of the room
  g.lineWidth = lw * 1.2;
  for (const [x, y] of [[X0, 0], [X1, 0], [X0, Ht], [X1, Ht]]) line(g, P(x, y, Zn), P(x, y, Zb), lw * 1.2);
  g.stroke(poly([P(X0, 0, Zb), P(X1, 0, Zb), P(X1, Ht, Zb), P(X0, Ht, Zb)]));
  return { hy, vx, floor: P(0, 0, 4)[1], P };
}

// ---------------------------------------------------------------- the plate

/**
 * A place painted at w × h px into a cached canvas: `kind` (PLACES), `night`, `u` (1 vmin in px
 * of the stage), `seed`. Returns { cv, hy, vx, floor } (the horizon, the vanishing point's x and
 * a floor line for figures, in plate px).
 */
export function place(kind, w, h, { night = false, u = 10, seed = 'place' } = {}) {
  const k = PLACES.includes(kind) ? kind : 'street';
  const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h));
  return cached(`place:${k}:${night ? 1 : 0}:${W}x${H}:${u.toFixed(2)}:${seed}`, () => {
    const cv = canvas(W, H), g = cv.getContext('2d'), R = rng(`${seed}:${k}`);
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    let info;
    if (k === 'street') info = paintStreet(g, W, H, R, { u, night });
    else if (k === 'roof') info = paintRoof(g, W, H, R, { u, night });
    else if (k === 'room') info = paintRoom(g, W, H, R, { u, night });
    else { paintSky(g, 0, 0, W, H, R, { night, u, clouds: 4, d0: 0.5, d1: 0.05 }); info = { hy: H, vx: W / 2, floor: H }; }
    return { cv, ...info };
  });
}
/** Draws a place plate into a panel (origin at the panel's centre), covering the panel. */
export function drawPlace(g, pl, w, h) { g.drawImage(pl.cv, -w / 2, -h / 2, w, h); }

/** A sunburst: ink rays from a point to the edges of [x, y, w, h], the classic background of a cheer. */
export function sunburst(g, cx, cy, x, y, w, h, { n = 28, d = 1, seed = 'sun' } = {}) {
  const R = rng(seed), r = Math.hypot(w, h) * 1.2;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = d >= 1 ? INK : fit(g, tone(d));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.02, b = a + (TAU / n) * 0.5;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); g.fill();
  }
  g.restore();
}
/** Floating bubbles and sparkles (the soft background of a happy or tender moment). */
export function bubbles(g, x, y, w, h, R, { u = 10, n = 14 } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < n; i++) {
    const bx = x + R() * w, by = y + R() * h, r = (1.2 + R() * 4) * u;
    g.strokeStyle = INK; g.lineWidth = Math.max(1, 0.18 * u);
    g.beginPath(); g.arc(bx, by, r, 0, TAU); g.stroke();
    g.beginPath(); g.arc(bx, by, r * 0.72, -2.4, -1.5); g.stroke();
  }
  g.restore();
}
/**
 * The background a feeling gets in a close-up, the way manga shows a mood: bubbles for joy,
 * speed lines for resolve, gloom lines hanging from the top for worry, focus lines for a shock,
 * a light tone for calm. `kind` from moodOf(); drawn over [x, y, w, h], boiling on twos.
 */
export const moodOf = face => ({ smile: 'bubbles', happy: 'bubbles', laugh: 'bubbles', determined: 'speed', angry: 'speed', smug: 'speed',
  sad: 'gloom', worried: 'gloom', wince: 'gloom', surprised: 'focus', shock: 'focus' })[face] || 'calm';
export function paintMood(g, kind, x, y, w, h, { time = 0, u = 10, seed = 'mood', cx = x + w / 2, cy = y + h / 2, rx = w * 0.2, ry = h * 0.2 } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind === 'bubbles') {
    gradTone(g, x, y, w, h, 0.24, 0.04);
    bubbles(g, x, y, w, h, rng(`${seed}:bub`), { u, n: Math.round(w * h / (u * u * 160)) + 6 });
  } else if (kind === 'speed') {
    g.fillStyle = fit(g, tone(0.1)); g.fillRect(x, y, w, h);
    speedLinesW(g, x, y, w, h, { a: -0.18, n: Math.round(h / u * 1.3), time, width: 0.42 * u, seed });
  } else if (kind === 'gloom') {
    gradTone(g, x, y, w, h, 0.5, 0.05, { ease: t => clamp(t * 1.4) });
    const R = rng(`${seed}:gl:${Math.floor(time * 6 + 1e-6) % 3}`);
    for (let i = 0; i < w / (0.9 * u); i++) {
      const lx = x + (i + R() * 0.6) * 0.9 * u, len = h * (0.25 + R() * 0.45);
      taper(g, [[lx, y - 2], [lx, y + len]], (0.18 + R() * 0.2) * u);
    }
  } else if (kind === 'focus') {
    focusLinesW(g, cx, cy, { rx, ry, r1: Math.hypot(w, h), n: 150, time, width: 1.1, seed });
  } else {
    gradTone(g, x, y, w, h, 0.16, 0.02);
  }
  g.restore();
}
export { stroke, clamp };
