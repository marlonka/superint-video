/**
 * hologram-hud: the objects the projector can show, all built in code from the shapes in
 * mesh.js. Each stands on the emitter (y = 0, the disc has radius 1), fits inside the beam
 * (radius about 0.9, height under 1.9) and returns {name, data, rig, stages, callouts}:
 *
 *   rig(time, item)  the moving parts' matrices (a rotor turning, satellites on their orbits);
 *                    item.spin scales the speed, item.angle (if set) fixes the main rotation
 *   stages           four groups of parts for an assembly in steps (steps.html)
 *   callouts         four parts worth a label in an exploded view (exploded.html)
 *
 * MODELS maps the names a block's `model` prop accepts to their builders.
 */
import { Mesh, gearOutline, roundRect, ngon } from './mesh.js';
import { M, v3, TAU, hash, clamp } from './m.js';

// a small, fixed value noise for coastlines and city heights
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = t => t * t * (3 - 2 * t);
  const xf = f(x - xi), yf = f(y - yi), zf = f(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => h3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf), L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z * 2.03) * 0.27 + vnoise(x * 4.1, y * 4.1, z * 4.1) * 0.15 + vnoise(x * 8.3, y * 8.3, z * 8.3) * 0.08;

/** A rotation that turns +y onto `dir`. */
function alignY(dir) {
  const y = v3.norm(dir), x = v3.norm(Math.abs(y[1]) < 0.95 ? v3.cross(y, [0, 1, 0]) : v3.cross(y, [1, 0, 0])), z = v3.cross(x, y);
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, 0, 0, 0, 1];
}
const about = (p, m) => M.mul(M.T(p[0], p[1], p[2]), M.mul(m, M.T(-p[0], -p[1], -p[2])));

// ---------------------------------------------------------------- the projector itself

/** The emitter disc: rings, a tick ring and two rings of segments that turn against each other. */
export function emitter() {
  const g = new Mesh();
  g.part('base');
  g.circle(1.0, { seg: 160, w: 1.15 });
  g.circle(0.972, { seg: 160, w: 0.45 });
  g.ticks(0.9, 0.935, 144, { major: 12, r2: 0.958, w: 0.55 });
  g.circle(0.78, { seg: 128, w: 0.7 });
  g.circle(0.52, { seg: 128, w: 0.45, dash: 0.5, dashes: 64 });
  g.circle(0.25, { seg: 64, w: 1.0 });
  g.circle(0.19, { seg: 64, w: 0.55 });
  g.lathe([[0.25, 0.002], [0, 0.002]], { seg: 48, rings: [], meridians: 0 });
  for (let i = 0; i < 36; i++) { const a = TAU * i / 36; g.dot([0.22 * Math.cos(a), 0.004, 0.22 * Math.sin(a)], 0.55); }
  // rays of the projection: thin lines up from the rim, fading as they rise
  g.part('rays');
  for (let i = 0; i < 30; i++) {
    const a = TAU * (i + 0.5 * (i % 2)) / 30, r0 = 0.84, r1 = 1.0, top = 1.15 + 0.3 * ((i * 7) % 5) / 4;
    const P = s => [(r0 + (r1 - r0) * s) * Math.cos(a), top * s, (r0 + (r1 - r0) * s) * Math.sin(a)];
    const n = 6;
    for (let k = 0; k < n; k++) g.line(P(k / n), P((k + 1) / n), 0.34 * Math.pow(1 - k / n, 2));
  }
  g.part('spinA');
  for (let k = 0; k < 3; k++) g.circle(0.86, { seg: 28, from: k * TAU / 3, to: k * TAU / 3 + 1.25, w: 1.3 });
  g.part('spinB');
  g.circle(0.66, { seg: 120, w: 0.9, dash: 0.28, dashes: 12 });
  g.ticks(0.6, 0.64, 12, { w: 0.8, from: TAU / 24 });
  return { name: 'emitter', data: g.done(), rig: (t, it) => { const s = it.spin ?? 1; return { spinA: M.RY(t * 0.22 * s), spinB: M.RY(-t * 0.37 * s), rays: M.RY(t * 0.06 * s) }; } };
}

/** The scan ring: a unit circle with ticks; place it with T(0, y, 0) · S(r, 1, r). */
export function scanRing() {
  const g = new Mesh();
  g.part('ring');
  g.circle(1, { seg: 128, w: 1.7 });
  g.circle(0.955, { seg: 128, w: 0.6, dash: 0.55, dashes: 40 });
  g.ticks(0.86, 1.0, 8, { w: 1.2 });
  return { name: 'scan', data: g.done() };
}

/**
 * A ring gauge of light on the emitter: a dim scale of ticks and `n` arc segments (parts g0 …)
 * that a scene lights one after another; set their accent for amber.
 */
export function gaugeRing({ r = 1.13, n = 96 } = {}) {
  const g = new Mesh();
  g.part('scale');
  g.circle(r, { y: 0.012, seg: 192, w: 0.35 });
  g.ticks(r + 0.015, r + 0.045, 48, { y: 0.012, major: 4, r2: r + 0.07, w: 0.5 });
  for (let i = 0; i < n; i++) {
    g.part('g' + i);
    const a0 = -Math.PI / 2 + TAU * i / n, a1 = -Math.PI / 2 + TAU * (i + 0.82) / n;
    g.circle(r, { y: 0.013, seg: 3, from: a0, to: a1, w: 2.4 });
    g.circle(r - 0.025, { y: 0.013, seg: 3, from: a0, to: a1, w: 1.6 });
    g.circle(r - 0.05, { y: 0.013, seg: 3, from: a0, to: a1, w: 0.8 });
  }
  return { name: 'gauge', data: g.done(), n };
}

// ---------------------------------------------------------------- objects

/** A globe of light: meridians, a dotted land mass, a pin, two orbits with satellites. */
export function globe({ seed = 7 } = {}) {
  const g = new Mesh();
  const C = [0, 1.0, 0], R = 0.6;
  g.part('shell', { label: 'Hülle' });
  g.with(M.T(...C), () => g.sphere(R, { lat: 12, lon: 18, seg: 72, steps: 36, w: 0.42 }));
  g.part('land', { label: 'Land' });
  const N = 9000, pts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
    const p = [r * Math.cos(a), y, r * Math.sin(a)];
    pts.push({ p, v: fbm(p[0] * 1.7 + seed, p[1] * 1.7 + seed * 0.3, p[2] * 1.7) - 0.1 * Math.max(0, Math.abs(y) - 0.8) * 5 });
  }
  const sorted = pts.map(q => q.v).sort((a, b) => a - b), cut = sorted[Math.floor(N * 0.64)];
  g.with(M.T(...C), () => { for (const q of pts) if (q.v > cut) g.dot(v3.mul(q.p, R * 1.006), q.v > cut + 0.05 ? 1.0 : 0.78); });
  // the pin stands on the land point nearest to a fixed direction
  const want = v3.norm([0.55, 0.62, 0.56]);
  let best = null;
  for (const q of pts) if (q.v > cut + 0.03 && (!best || v3.dot(q.p, want) > v3.dot(best.p, want))) best = q;
  const dir = best ? best.p : want;
  g.part('pin', { label: 'Ort' });
  g.with(M.mul(M.T(...C), alignY(dir)), () => {
    g.line([0, R, 0], [0, R * 1.22, 0], 1.4);
    g.circle(0.035, { y: R * 1.002, seg: 32, w: 1.1 });
    g.circle(0.065, { y: R * 1.002, seg: 40, w: 0.6, dash: 0.4, dashes: 12 });
    g.dot([0, R * 1.22, 0], 1.6);
    g.anchor('pin', [0, R * 1.22, 0]);
  });
  g.part('axis');
  g.line([C[0], C[1] - R * 1.22, C[2]], [C[0], C[1] - R * 1.02, C[2]], 0.8);
  g.line([C[0], C[1] + R * 1.02, C[2]], [C[0], C[1] + R * 1.22, C[2]], 0.8);
  g.part('orbitA'); g.with(M.T(...C), () => g.circle(0.86, { seg: 140, w: 0.75, dash: 0.12, dashes: 70 }));
  g.part('orbitB'); g.with(M.T(...C), () => g.circle(0.97, { seg: 160, w: 0.5, dash: 0.6, dashes: 90 }));
  for (const nm of ['satA', 'satB']) {
    g.part(nm, { label: 'Satellit' });
    g.box([0, 0, 0], [0.03, 0.03, 0.045], { w: 1.1 });
    g.line([-0.085, 0, 0], [-0.02, 0, 0], 0.8); g.line([0.02, 0, 0], [0.085, 0, 0], 0.8);
    g.box([-0.06, 0, 0], [0.05, 0.002, 0.03], { w: 0.7, skin: 0.6 }); g.box([0.06, 0, 0], [0.05, 0.002, 0.03], { w: 0.7, skin: 0.6 });
    g.dot([0, 0, 0], 1.6);
    g.anchor(nm, [0, 0, 0]);
  }
  g.part('band');
  g.with(M.T(...C), () => { g.ticks(0.7, 0.73, 72, { major: 6, r2: 0.76, w: 0.5 }); g.circle(0.7, { seg: 120, w: 0.4 }); });
  const tilt = M.RZ(0.41), tiltA = M.mul(M.RX(0.5), M.RZ(-0.25)), tiltB = M.mul(M.RX(-0.32), M.RZ(0.55));
  return {
    name: 'globe', data: g.done(), center: C, radius: 1.0,
    rig(t, it) {
      const s = it.spin ?? 1, a = it.angle ?? t * 0.3 * s;
      const spin = about(C, M.mul(tilt, M.RY(a)));
      const sat = (tl, r, ph) => M.mul(M.T(...C), M.mul(tl, M.mul(M.RY(ph), M.T(r, 0, 0))));
      return {
        shell: spin, land: spin, pin: spin, axis: about(C, tilt),
        orbitA: about(C, tiltA), orbitB: about(C, tiltB),
        satA: sat(tiltA, 0.86, 0.6 + t * 0.45 * s), satB: sat(tiltB, 0.97, 2.6 - t * 0.3 * s),
      };
    },
    stages: [['shell', 'axis'], ['land'], ['orbitA', 'orbitB', 'satA', 'satB'], ['pin', 'band']],
    callouts: [['pin'], ['satA'], ['land'], ['orbitB']],
  };
}

/** A double helix: two strands, the pairs between them, sparks for the atoms. */
export function helix() {
  const g = new Mesh();
  const y0 = 0.16, y1 = 1.78, R = 0.3, turns = 2.25, N = 200, off = 2.35;
  const path = ph => Array.from({ length: N + 1 }, (_, i) => { const s = i / N, a = s * turns * TAU + ph; return [R * Math.cos(a), y0 + (y1 - y0) * s, R * Math.sin(a)]; });
  g.part('strandA', { label: 'Strang A', explode: [-0.22, 0, 0] }); g.tube(path(0), 0.028, { sides: 6, rails: 2, w: 1 });
  path(0).forEach((p, i) => { if (i % 8 === 0) g.dot(p, 1.0); });
  g.part('strandB', { label: 'Strang B', explode: [0.22, 0, 0] }); g.tube(path(off), 0.028, { sides: 6, rails: 2, w: 1 });
  path(off).forEach((p, i) => { if (i % 8 === 4) g.dot(p, 1.0); });
  g.part('pairs', { label: 'Basenpaare' });
  const n = Math.round(turns * 10);
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) / n, a = s * turns * TAU, y = y0 + (y1 - y0) * s;
    const pa = [R * 0.92 * Math.cos(a), y, R * 0.92 * Math.sin(a)], pb = [R * 0.92 * Math.cos(a + off), y, R * 0.92 * Math.sin(a + off)];
    g.line(pa, v3.mix(pa, pb, 0.46), 0.95); g.line(v3.mix(pa, pb, 0.54), pb, 0.95);
    g.dot(v3.mix(pa, pb, 0.46), 0.8); g.dot(v3.mix(pa, pb, 0.54), 0.8);
    if (k === 12) g.anchor('pair', v3.mix(pa, pb, 0.5));
  }
  g.part('axis'); g.line([0, y0 - 0.06, 0], [0, y1 + 0.06, 0], 0.35);
  for (let y = y0; y <= y1 + 1e-6; y += (y1 - y0) / 8) g.ticks(0.0, 0.04, 4, { y, w: 0.4 });
  return {
    name: 'helix', data: g.done(), center: [0, 0.97, 0], radius: 0.95,
    rig(t, it) { const r = M.RY(it.angle ?? t * 0.45 * (it.spin ?? 1)); return { strandA: r, strandB: r, pairs: r, axis: r }; },
    stages: [['axis'], ['strandA'], ['strandB'], ['pairs']],
    callouts: [['strandA'], ['pairs'], ['strandB'], ['axis']],
  };
}

/** A wind turbine: foundation, tower, nacelle and a three-bladed rotor that turns. */
export function turbine() {
  const g = new Mesh();
  const top = 1.2, hub = [0, top + 0.02, 0.2];
  g.part('base', { label: 'Fundament', explode: [0, -0.16, 0] });
  g.cylinder(0.2, 0, 0.035, { seg: 48, meridians: 12 });
  g.ticks(0.2, 0.24, 24, { y: 0.002, w: 0.5 });
  g.part('tower', { label: 'Turm' });
  const tr = y => 0.068 + (0.036 - 0.068) * (y - 0.035) / (top - 0.06 - 0.035);
  g.lathe([[0.068, 0.035], [0.036, top - 0.06]], { seg: 28, meridians: 8, ringW: 0.9 });
  for (let y = 0.2; y < top - 0.1; y += 0.16) g.circle(tr(y), { y, seg: 28, w: 0.4 });
  g.part('nacelle', { label: 'Gondel', explode: [0, 0.2, -0.16] });
  g.with(M.mul(M.T(0, top + 0.02, 0), M.RX(Math.PI / 2)), () => g.lathe([[0, -0.2], [0.045, -0.19], [0.062, -0.12], [0.066, 0.0], [0.06, 0.13], [0.052, 0.18]], { seg: 28, meridians: 8 }));
  g.box([0, top + 0.095, -0.08], [0.05, 0.012, 0.07], { w: 0.6, skin: 0.5 });
  g.part('rotor', { label: 'Rotor', pivot: hub, explode: [0, 0.16, 0.42] });
  g.with(M.mul(M.T(...hub), M.RX(Math.PI / 2)), () => g.lathe([[0.058, -0.02], [0.058, 0.03], [0.042, 0.085], [0.0, 0.13]], { seg: 28, meridians: 6 }));
  for (let k = 0; k < 3; k++) {
    const phi = k * TAU / 3 + Math.PI / 2;
    const d = [Math.cos(phi), Math.sin(phi), 0], tg = [-Math.sin(phi), Math.cos(phi), 0], ax = [0, 0, 1];
    const sections = [];
    for (let i = 0; i <= 16; i++) {
      const s = i / 16, span = 0.05 + s * 0.58;
      const chord = 0.12 * (s < 0.16 ? 0.5 + 0.5 * s / 0.16 : 1 - 0.78 * (s - 0.16) / 0.84);
      const twist = 0.62 * (1 - s) + 0.06, th = 0.17 * chord * (1 - 0.45 * s);
      const sec = [];
      for (let j = 0; j < 10; j++) {
        const a = TAU * j / 10, ca = Math.cos(a);
        const x = 0.5 * chord * ca, y = th * Math.sin(a) * (ca > 0 ? 0.55 : 1);
        const cx = x * Math.cos(twist) - y * Math.sin(twist), cy = x * Math.sin(twist) + y * Math.cos(twist);
        sec.push(v3.add(v3.add(v3.add(hub, v3.mul(d, span)), v3.mul(tg, cx)), v3.mul(ax, cy + 0.03)));
      }
      sections.push(sec);
    }
    g.loft(sections, { every: 4, rails: [0, 5], w: 0.85 });
    if (k === 0) g.anchor('tip', sections[16][0]);
  }
  g.anchor('hub', v3.add(hub, [0, 0, 0.13]));
  return {
    name: 'turbine', data: g.done(), center: [0, 1.0, 0], radius: 0.95,
    rig(t, it) { const a = it.angle ?? -t * 1.4 * (it.spin ?? 1); return { rotor: about(hub, M.RZ(a)) }; },
    stages: [['base'], ['tower'], ['nacelle'], ['rotor']],
    callouts: [['rotor'], ['nacelle'], ['tower'], ['base']],
  };
}

/** A quadcopter: body, four arms with motors and propellers, battery, camera, landing skids. */
export function drone() {
  const g = new Mesh();
  const yB = 0.86;
  g.part('body', { label: 'Rahmen' });
  g.extrude(roundRect(0.34, 0.22, 0.06, 3), yB - 0.035, yB + 0.035, { w: 1 });
  g.with(M.mul(M.T(0, yB + 0.035, 0.01), M.S(1.55, 1, 1.0)), () => g.lathe([[0.1, 0], [0.092, 0.022], [0.065, 0.044], [0.0, 0.056]], { seg: 32, meridians: 6 }));
  for (const sx of [-1, 1]) g.line([sx * 0.06, yB + 0.036, 0.11], [sx * 0.11, yB + 0.036, 0.09], 0.7);
  const dirs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  dirs.forEach(([sx, sz], i) => {
    const d = v3.norm([sx, 0, sz * 0.82]);
    const p0 = [sx * 0.13, yB, sz * 0.075], p1 = v3.add(p0, v3.mul(d, 0.3)); p1[1] += 0.025;
    g.part('arm' + i, { label: 'Arm', explode: v3.mul(d, 0.16) });
    g.tube([p0, v3.mix(p0, p1, 0.5), p1], 0.017, { sides: 6, rails: 2, ringEvery: 1, w: 0.9 });
    g.part('motor' + i, { label: 'Motor', explode: [d[0] * 0.3, 0.06, d[2] * 0.3] });
    g.with(M.T(...p1), () => { g.cylinder(0.04, -0.032, 0.032, { seg: 24, meridians: 8 }); g.cylinder(0.012, 0.032, 0.05, { seg: 12, meridians: 0 }); });
    if (i === 0) g.anchor('motor', p1);
    const pc = [p1[0], p1[1] + 0.052, p1[2]];
    g.part('prop' + i, { label: 'Propeller', pivot: pc, explode: [d[0] * 0.34, 0.3, d[2] * 0.34] });
    g.with(M.T(...pc), () => {
      for (const s0 of [0, Math.PI]) {
        const dd = [Math.cos(s0), 0, Math.sin(s0)], tg = [-Math.sin(s0), 0, Math.cos(s0)];
        const secs = [];
        for (let k = 0; k <= 8; k++) {
          const s = k / 8, span = 0.02 + 0.15 * s, ch = 0.03 * (1 - 0.6 * s) + 0.006, tw = 0.5 * (1 - s) + 0.1;
          secs.push(Array.from({ length: 6 }, (_, j) => { const a = TAU * j / 6, x = 0.5 * ch * Math.cos(a), y = 0.004 * Math.sin(a); return v3.add(v3.add(v3.mul(dd, span), v3.mul(tg, x * Math.cos(tw))), [0, x * Math.sin(tw) * (sx * sz > 0 ? 1 : -1) + y, 0]); }));
        }
        g.loft(secs, { rails: [0, 3], w: 0.8 });
      }
      g.circle(0.172, { seg: 72, w: 0.35, dash: 0.5, dashes: 18 });
    });
  });
  g.part('battery', { label: 'Akku', explode: [0, 0.3, -0.06] });
  g.box([0, yB + 0.083, -0.04], [0.15, 0.04, 0.09], { w: 1 });
  for (let k = 1; k < 4; k++) g.line([-0.075 + 0.0375 * k, yB + 0.103, -0.085], [-0.075 + 0.0375 * k, yB + 0.103, 0.005], 0.45);
  g.part('gimbal', { label: 'Kamera', explode: [0, -0.2, 0.18] });
  g.with(M.T(0, yB - 0.07, 0.1), () => {
    g.sphere(0.034, { lat: 5, lon: 6, seg: 24, steps: 12, w: 0.7 });
    g.box([0, -0.03, 0.02], [0.055, 0.036, 0.042], { w: 0.9 });
    g.with(M.mul(M.T(0, -0.03, 0.041), M.RX(Math.PI / 2)), () => { g.circle(0.013, { seg: 20, w: 1.0 }); g.circle(0.007, { seg: 16, w: 0.7 }); });
  });
  g.part('legs', { label: 'Kufen', explode: [0, -0.24, 0] });
  for (const sx of [-1, 1]) {
    g.tube([[sx * 0.09, yB - 0.035, 0.05], [sx * 0.12, yB - 0.12, 0.05], [sx * 0.13, yB - 0.165, 0.05]], 0.008, { sides: 5, rails: 2, w: 0.7 });
    g.tube([[sx * 0.09, yB - 0.035, -0.06], [sx * 0.12, yB - 0.12, -0.06], [sx * 0.13, yB - 0.165, -0.06]], 0.008, { sides: 5, rails: 2, w: 0.7 });
    g.tube([[sx * 0.13, yB - 0.165, -0.14], [sx * 0.13, yB - 0.165, 0.13]], 0.009, { sides: 5, rails: 2, w: 0.8 });
  }
  const props = [0, 1, 2, 3].map(i => g.parts[g.index.get('prop' + i)].pivot);
  return {
    name: 'drone', data: g.done(), center: [0, 0.85, 0], radius: 0.62,
    rig(t, it) {
      const o = {}, s = it.spin ?? 1;
      props.forEach((p, i) => { o['prop' + i] = about(p, M.RY((i % 2 ? 1 : -1) * t * 17 * s + i)); });
      return o;
    },
    stages: [['body'], ['arm0', 'arm1', 'arm2', 'arm3', 'motor0', 'motor1', 'motor2', 'motor3'], ['prop0', 'prop1', 'prop2', 'prop3'], ['battery', 'gimbal', 'legs']],
    callouts: [['battery'], ['prop1'], ['motor0'], ['gimbal']],
  };
}

/** Three meshing gears on a plate: they turn at the ratio of their teeth. */
export function gears() {
  const g = new Mesh();
  const yG = 0.8, th = 0.035;
  const defs = [
    { name: 'gearA', c: [-0.3, 0.08], r0: 0.33, r1: 0.39, n: 24, spokes: 6 },
    { name: 'gearB', r0: 0.21, r1: 0.27, n: 16, spokes: 5 },
    { name: 'gearC', r0: 0.12, r1: 0.18, n: 10, spokes: 0 },
  ];
  const pitch = d => (d.r0 + d.r1) / 2;
  const at = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  defs[1].c = at(defs[0].c, pitch(defs[0]) + pitch(defs[1]) + 0.004, -0.35);
  defs[2].c = at(defs[1].c, pitch(defs[1]) + pitch(defs[2]) + 0.004, 1.2);
  g.part('plate', { label: 'Platte', explode: [0, -0.2, 0] });
  const xs = defs.flatMap(d => [d.c[0] - d.r1, d.c[0] + d.r1]), zs = defs.flatMap(d => [d.c[1] - d.r1, d.c[1] + d.r1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const pw = Math.max(...xs) - Math.min(...xs) + 0.16, pd = Math.max(...zs) - Math.min(...zs) + 0.16;
  g.with(M.T(cx, 0, cz), () => {
    g.extrude(roundRect(pw, pd, 0.07, 3), 0.16, 0.21, { w: 0.9 });
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { g.circle(0.018, { y: 0.212, seg: 16, w: 0.7 }); g.dot([sx * (pw / 2 - 0.05), 0.212, sz * (pd / 2 - 0.05)], 1.0); }
    g.grid(pw - 0.12, pd - 0.12, 12, 8, { y: 0.211, w: 0.22 });
  });
  g.part('shafts', { label: 'Wellen' });
  for (const d of defs) g.with(M.T(d.c[0], 0, d.c[1]), () => g.cylinder(0.028, 0.21, yG + th + 0.05, { seg: 16, meridians: 4 }));
  for (const d of defs) {
    g.part(d.name, { label: 'Zahnrad', explode: [0, 0.16 + 0.1 * defs.indexOf(d), 0] });
    g.extrude(gearOutline(d.r0, d.r1, d.n), yG - th, yG + th, { hole: 0.04, w: 0.9 });
    if (d.spokes) {
      g.circle(d.r0 * 0.74, { y: yG + th + 0.001, seg: 64, w: 0.6 });
      g.circle(d.r0 * 0.74, { y: yG - th - 0.001, seg: 64, w: 0.4 });
      for (let k = 0; k < d.spokes; k++) { const a = TAU * k / d.spokes; g.line([0.06 * Math.cos(a), yG + th + 0.001, 0.06 * Math.sin(a)], [d.r0 * 0.74 * Math.cos(a), yG + th + 0.001, d.r0 * 0.74 * Math.sin(a)], 0.6); }
    }
    g.anchor(d.name, [d.r1 * 0.7, yG + th, 0]);
  }
  // phases so the teeth mesh: a tooth's centre sits at 0.32 of its pitch, a gap's at 0.82
  const s = defs.map(d => TAU / d.n);
  const dir = (a, b) => Math.atan2(b.c[1] - a.c[1], b.c[0] - a.c[0]);
  const ph = [dir(defs[0], defs[1]) - 0.32 * s[0]];
  ph[1] = dir(defs[1], defs[0]) - 0.82 * s[1];
  const fB = (((dir(defs[1], defs[2]) - ph[1]) / s[1]) % 1 + 1) % 1;
  const fC = ((1.14 - fB) % 1 + 1) % 1;
  ph[2] = dir(defs[2], defs[1]) - fC * s[2];
  return {
    name: 'gears', data: g.done(), center: [cx, 0.62, cz], radius: Math.max(pw, pd) * 0.62,
    rig(t, it) {
      const w = it.angle ?? t * 0.55 * (it.spin ?? 1);
      const rot = [ph[0] + w, ph[1] - w * defs[0].n / defs[1].n, ph[2] + w * defs[0].n / defs[2].n];
      const o = {};
      defs.forEach((d, i) => { o[d.name] = M.mul(M.T(d.c[0], 0, d.c[1]), M.RY(-rot[i])); });
      return o;
    },
    stages: [['plate'], ['shafts', 'gearA'], ['gearB'], ['gearC']],
    callouts: [['gearA'], ['gearB'], ['gearC'], ['plate']],
  };
}

/** A two-stage rocket with fairing, fins and engine bell; it turns slowly about its axis. */
export function rocket() {
  const g = new Mesh();
  const R = 0.1;
  g.part('engine', { label: 'Triebwerk', explode: [0, -0.22, 0] });
  g.lathe([[0.078, 0.06], [0.064, 0.1], [0.044, 0.15], [0.036, 0.18], [0.05, 0.2], [0.07, 0.205]], { seg: 32, meridians: 10 });
  g.part('lower', { label: 'Erste Stufe', explode: [0, -0.06, 0] });
  g.lathe([[R * 0.95, 0.205], [R, 0.24], [R, 0.98]], { seg: 40, meridians: 8 });
  for (let y = 0.36; y < 0.97; y += 0.12) g.circle(R, { y, seg: 40, w: 0.35 });
  g.part('fins', { label: 'Flossen', explode: [0, -0.14, 0] });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const P = (r, y) => [r * c, y, r * s];
    const q = [P(R, 0.24), P(R + 0.11, 0.2), P(R + 0.11, 0.3), P(R, 0.48)];
    g.quad(q[0], q[1], q[2], q[3], [-s, 0, c]);
    g.poly(q, { closed: true, w: 0.9 });
  }
  g.part('upper', { label: 'Zweite Stufe', explode: [0, 0.12, 0] });
  g.lathe([[R, 1.0], [R, 1.44]], { seg: 40, meridians: 8 });
  g.circle(R * 1.04, { y: 0.99, seg: 40, w: 0.9 }); g.circle(R * 1.04, { y: 1.0, seg: 40, w: 0.5 });
  for (let y = 1.1; y < 1.43; y += 0.11) g.circle(R, { y, seg: 40, w: 0.35 });
  g.part('nose', { label: 'Nutzlast', explode: [0, 0.34, 0] });
  const ogive = [];
  for (let i = 0; i <= 10; i++) { const s = i / 10; ogive.push([R * Math.pow(1 - s * s, 0.62) * (1 - 0.04 * s), 1.46 + 0.42 * s]); }
  g.lathe(ogive, { seg: 40, meridians: 8, rings: [0, 3, 6, 10] });
  g.circle(R * 1.03, { y: 1.455, seg: 40, w: 0.9 });
  g.anchor('nose', [0, 1.88, 0]);
  return {
    name: 'rocket', data: g.done(), center: [0, 0.95, 0], radius: 0.98,
    rig(t, it) { const r = M.RY(it.angle ?? t * 0.3 * (it.spin ?? 1)); return { engine: r, lower: r, fins: r, upper: r, nose: r }; },
    stages: [['engine', 'fins'], ['lower'], ['upper'], ['nose']],
    callouts: [['nose'], ['upper'], ['lower'], ['engine']],
  };
}

export const MODELS = { globe, helix, turbine, drone, gears, rocket };
/** The builder for a `model` prop; unknown names fall back to `fallback`. */
export const modelFor = (name, fallback = 'globe') => (MODELS[String(name).trim().toLowerCase()] || MODELS[fallback])();

// ---------------------------------------------------------------- places and data

/**
 * A city on a round tile: blocks of buildings that rise towards the centre, a river, a park and
 * one building marked with a pin of light. `seed` changes the town.
 */
export function city({ seed = 3 } = {}) {
  const g = new Mesh();
  const rnd = (i, j, k = 0) => hash(i * 17.13 + j * 3.71 + k * 0.917 + seed * 11.3);
  const river = x => 0.24 * Math.sin(x * 2.9 + 0.7 + seed) - 0.18;
  const park = [-0.36, 0.34, 0.16];
  g.part('tile', { label: 'Karte' });
  g.circle(0.98, { y: 0.02, seg: 160, w: 1.0 });
  g.circle(0.945, { y: 0.02, seg: 160, w: 0.4 });
  g.ticks(0.945, 0.98, 72, { y: 0.02, major: 6, r2: 1.01, w: 0.5 });
  // streets: a grid clipped to the tile
  const cell = 0.13, n = 7;
  for (let i = -n; i <= n; i++) {
    const x = i * cell;
    if (Math.abs(x) >= 0.92) continue;
    const zz = Math.sqrt(0.92 * 0.92 - x * x);
    g.line([x, 0.021, -zz], [x, 0.021, zz], 0.28); g.line([-zz, 0.021, x], [zz, 0.021, x], 0.28);
  }
  g.part('river', { label: 'Fluss' });
  for (const off of [-0.055, 0.055]) {
    const pts = [];
    for (let k = 0; k <= 60; k++) { const x = -0.95 + 1.9 * k / 60, z = river(x) + off; if (x * x + z * z < 0.93 * 0.93) pts.push([x, 0.022, z]); }
    g.poly(pts, { w: 0.9 });
  }
  for (let k = 0; k < 70; k++) { const x = -0.9 + 1.8 * k / 70, z = river(x) + (hash(k + seed) - 0.5) * 0.06; if (x * x + z * z < 0.9 * 0.9) g.dot([x, 0.023, z], 0.45); }
  g.part('park', { label: 'Park' });
  g.circle(park[2], { y: 0.022, seg: 48, w: 0.5 });
  g.with(M.T(park[0], 0, park[1]), () => { for (let k = 0; k < 40; k++) { const a = hash(k * 3.3 + seed) * TAU, r = Math.sqrt(hash(k * 7.1 + seed)) * park[2] * 0.9; g.dot([r * Math.cos(a), 0.03 + 0.02 * hash(k), r * Math.sin(a)], 0.7); } });
  g.part('blocks', { label: 'Häuser' });
  let target = null;
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const cx = (i + 0.5) * cell, cz = (j + 0.5) * cell, r = Math.hypot(cx, cz);
    if (r > 0.86) continue;
    if (Math.abs(cz - river(cx)) < 0.11) continue;
    if (Math.hypot(cx - park[0], cz - park[1]) < park[2] + 0.04) continue;
    const k = rnd(i, j) < 0.35 ? 2 : 1;
    for (let b = 0; b < k; b++) {
      const w = (k === 2 ? 0.045 : 0.085) + 0.015 * rnd(i, j, b + 1), d = 0.07 + 0.02 * rnd(j, i, b + 2);
      const ox = k === 2 ? (b ? 0.025 : -0.025) : 0;
      const tall = Math.exp(-(r * r) / 0.12);
      const h = 0.03 + 0.07 * rnd(i, j, 5 + b) ** 2 + 0.36 * tall * rnd(i, j, 9 + b) ** 1.5;
      const isTarget = !target && i === -2 && j === -1;
      if (isTarget) { target = { c: [cx, 0.02, cz], w: 0.085, d: 0.085, h: Math.max(h, 0.22) }; continue; }
      g.box([cx + ox, 0.02 + h / 2, cz], [w, h, d], { w: 0.6, skin: 0.7 });
    }
  }
  target ??= { c: [-0.2, 0.02, -0.06], w: 0.085, d: 0.085, h: 0.22 };
  g.part('target', { label: 'Ziel' });
  g.box([target.c[0], 0.02 + target.h / 2, target.c[2]], [target.w, target.h, target.d], { w: 1.0, skin: 1 });
  for (let y = 0.05; y < target.h; y += 0.03) g.line([target.c[0] - target.w / 2, 0.02 + y, target.c[2] + target.d / 2], [target.c[0] + target.w / 2, 0.02 + y, target.c[2] + target.d / 2], 0.35);
  g.part('pin', { label: 'Pin', pivot: [target.c[0], 0, target.c[2]] });
  const top = 0.02 + target.h, py = 0.95;
  g.line([target.c[0], top + 0.01, target.c[2]], [target.c[0], py - 0.07, target.c[2]], 1.3);
  g.with(M.T(target.c[0], py, target.c[2]), () => {
    const o = [[0, 0.07, 0], [0.045, 0, 0], [0, 0, 0.045], [-0.045, 0, 0], [0, 0, -0.045], [0, -0.07, 0]];
    for (const a of [1, 2, 3, 4]) { g.line(o[0], o[a], 1.2); g.line(o[5], o[a], 1.2); g.line(o[a], o[a % 4 + 1], 0.9); }
    g.dot([0, 0, 0], 2.0);
  });
  g.with(M.T(target.c[0], 0.021, target.c[2]), () => { g.circle(0.11, { seg: 48, w: 0.9 }); g.circle(0.17, { seg: 64, w: 0.5, dash: 0.5, dashes: 16 }); });
  g.anchor('pin', [target.c[0], py, target.c[2]]);
  g.anchor('site', [target.c[0], top, target.c[2]]);
  return {
    name: 'city', data: g.done(), center: [0, 0.3, 0], radius: 1.0, target,
    rig(t, it) { return { pin: about([target.c[0], 0, target.c[2]], M.RY(t * 0.8)) }; },
  };
}

/**
 * A bar chart of light: one bar per value on a plate with a back wall of guide lines. Bars grow
 * with item.grow[i] (0..1). `height` is the tallest bar.
 */
export function bars(values, { height = 1.25, width = 1.55, depth = 0.24 } = {}) {
  const g = new Mesh();
  const n = Math.max(1, values.length), max = Math.max(...values.map(v => Math.abs(v)), 1e-9);
  const pitch = width / n, bw = pitch * 0.6, y0 = 0.1;
  const xs = values.map((_, i) => -width / 2 + pitch * (i + 0.5));
  g.part('plate', { label: 'Achse' });
  g.extrude(roundRect(width + 0.16, depth + 0.3, 0.05, 2), y0 - 0.03, y0, { w: 0.8 });
  xs.forEach(x => g.line([x, y0 + 0.001, depth / 2 + 0.1], [x, y0 + 0.001, depth / 2 + 0.14], 0.8));
  g.part('wall', { label: 'Raster' });
  const z = -depth / 2 - 0.08;
  for (let k = 0; k <= 4; k++) { const y = y0 + height * k / 4; g.line([-width / 2 - 0.05, y, z], [width / 2 + 0.05, y, z], k === 0 ? 0.7 : 0.3); }
  g.line([-width / 2 - 0.05, y0, z], [-width / 2 - 0.05, y0 + height, z], 0.5);
  const tops = [];
  values.forEach((v, i) => {
    const hgt = Math.max(0.004, height * Math.abs(v) / max);
    g.part('bar' + i, { label: String(i + 1), pivot: [xs[i], y0, 0] });
    g.box([xs[i], y0 + hgt / 2, 0], [bw, hgt, depth], { w: 1, skin: 1 });
    g.dot([xs[i], y0 + hgt, 0], 1.2);
    g.anchor('top' + i, [xs[i], y0 + hgt, 0]);
    g.anchor('foot' + i, [xs[i], y0, depth / 2 + 0.14]);
    tops.push(y0 + hgt);
  });
  return {
    name: 'bars', data: g.done(), center: [0, y0 + height / 2, 0], radius: width * 0.62, xs, tops,
    rig(t, it) {
      const o = {};
      values.forEach((_, i) => { const k = Math.max(1e-3, it.grow?.[i] ?? 1); o['bar' + i] = about([xs[i], y0, 0], M.S(1, k, 1)); });
      return o;
    },
  };
}
