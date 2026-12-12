/**
 * silent-film stage: what the camera films, built like the painted sets of the twenties studios.
 * Houses are flats of canvas that lean and bend, their windows crooked, light and shadow painted
 * straight onto the walls and the street in hard wedges; a night sky with a moon and torn clouds;
 * a gas lamp; and people as drawn silhouettes, a walk at the camera's sixteen frames a second.
 * No face is ever drawn. Everything is drawn in greys into a 2D context; `u` is 1 vmin in px.
 */
import { TAU, clamp, lerp, rng, R, wobble, grey } from './film.js';

const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

/** Brush strokes over what the clip allows: the painted texture of a flat. */
export function brush(g, x, y, w, h, { u, seed, n = 80, dark = 0.16, light = 0.1, angle = -1.25, len = 5, width = 0.9 } = {}) {
  const r = rng(seed);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, l = (0.4 + r()) * len * u, a = angle + (r() - 0.5) * 0.5;
    g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${light * r()})` : `rgba(0,0,0,${dark * r()})`;
    g.lineWidth = (0.25 + r()) * width * u;
    g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a + 0.3) * l * 0.5, py + Math.sin(a + 0.3) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- the sky

/** A painted night sky: dark above, lighter towards the roofs, streaked with the brush. */
export function nightSky(g, W, H, { u, seed = 'sky', top = 0.07, low = 0.3, horizon = 0.6 } = {}) {
  const gr = g.createLinearGradient(0, 0, 0, H * horizon);
  gr.addColorStop(0, grey(top)); gr.addColorStop(1, grey(low));
  g.fillStyle = gr; g.fillRect(0, 0, W, H * horizon + 2);
  brush(g, 0, 0, W, H * horizon, { u, seed: `${seed}:b`, n: 160, dark: 0.12, light: 0.06, angle: -0.08, len: 14, width: 1.6 });
}

/** The moon: a pale disc with its seas, a halo the print will spread further. */
export function moon(g, x, y, r, { seed = 'moon' } = {}) {
  const halo = g.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2);
  halo.addColorStop(0, grey(0.75, 0.5)); halo.addColorStop(0.3, grey(0.6, 0.18)); halo.addColorStop(1, grey(0.5, 0));
  g.fillStyle = halo; g.fillRect(x - r * 3.3, y - r * 3.3, r * 6.6, r * 6.6);
  g.fillStyle = grey(0.97); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  const rr = rng(seed);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  for (let i = 0; i < 6; i++) { const a = rr() * TAU, d = rr() * r * 0.6, s = r * (0.14 + rr() * 0.22); g.fillStyle = grey(0.78, 0.45); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s * 0.8, rr() * 3, 0, TAU); g.fill(); }
  g.restore();
}

/** A torn cloud: a long ragged band, dark, its lower edge lit by the moon. Moves with dx. */
export function cloud(g, x, y, w, h, { seed = 'cloud', tone = 0.16, rim = 0.5, dx = 0 } = {}) {
  const r = rng(seed), n = 14, top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, xx = x + dx + t * w, e = Math.sin(Math.PI * t) ** 0.6;
    top.push([xx + (r() - 0.5) * w * 0.03, y - h * e * (0.5 + r() * 0.5)]);
    bot.push([xx + (r() - 0.5) * w * 0.05, y + h * 0.35 * e * (0.4 + r() * 0.6)]);
  }
  const pts = [...top, ...bot.reverse()];
  g.save();
  poly(g, pts); g.fillStyle = grey(tone); g.fill();
  g.clip();
  // the lit lower edge
  g.strokeStyle = grey(rim, 0.8); g.lineWidth = h * 0.12; g.lineJoin = 'round';
  g.beginPath(); bot.slice().reverse().forEach(([xx, yy], i) => (i ? g.lineTo(xx, yy - h * 0.05) : g.moveTo(xx, yy - h * 0.05))); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------- the houses

/**
 * A house flat. `x` (left at the base), `w`, `base` (the street line), `h` (to the eaves),
 * `lean` (horizontal shift of the top per unit of height), `slope` (the eaves' tilt), `roof`
 * ('gable', 'steep', 'flat', 'spire'), `roofH`, `peak` (apex across, 0–1), `tone` (the wall's
 * grey), `cols`, `rows`, `seed`. Returns its windows (quads with `lit`) and its outline.
 */
export function house(g, o, { u }) {
  const { x, w, base, h, lean = 0, slope = 0, roof = 'gable', roofH = h * 0.4, peak = 0.5, tone = 0.42, cols = 3, rows = 4, seed = 'h', door = true, shade = 0.5, chimney = true } = o;
  const r = rng(seed);
  // a point of the wall: s across (0–1), t up (0–1 to the eaves)
  const P = (s, t) => { const th = t * h * (1 + slope * (s - 0.5)); return [x + s * w + lean * th, base - th]; };
  const wall = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
  const eL = P(0, 1), eR = P(1, 1);
  const over = w * 0.05;
  const apex = [lerp(eL[0], eR[0], peak) + lean * roofH, lerp(eL[1], eR[1], peak) - roofH];
  // the roof behind the wall's top: dark, with a pale ridge line
  g.save();
  if (roof !== 'flat') {
    const rl = [eL[0] - over, eL[1] + over * 0.25], rr = [eR[0] + over, eR[1] + over * 0.25];
    if (chimney) {
      const cs = 0.2 + r() * 0.6, cx = lerp(rl[0], apex[0], cs) * (cs < 0.5 ? 1 : 1), cy = lerp(rl[1], apex[1], cs);
      const cw = w * 0.09, ch = roofH * (0.35 + r() * 0.3), tilt = (r() - 0.5) * 0.25;
      poly(g, [[cx - cw / 2, cy + 2], [cx + cw / 2, cy + 2], [cx + cw / 2 + tilt * ch, cy - ch], [cx - cw / 2 + tilt * ch, cy - ch]]);
      g.fillStyle = grey(0.12); g.fill();
      g.fillStyle = grey(0.2); g.fillRect(cx - cw * 0.65 + tilt * ch, cy - ch - w * 0.025, cw * 1.3, w * 0.03);
      o.smoke = [cx + tilt * ch, cy - ch - w * 0.02];
    }
    if (roof === 'spire') {
      const sp = [apex[0] + lean * roofH, apex[1] - roofH * 1.4];
      poly(g, [rl, [lerp(rl[0], rr[0], 0.32), lerp(rl[1], rr[1], 0.32) - roofH * 0.55], sp, [lerp(rl[0], rr[0], 0.68), lerp(rl[1], rr[1], 0.68) - roofH * 0.55], rr]);
    } else poly(g, [rl, apex, rr]);
    g.fillStyle = grey(0.1); g.fill();
    g.save(); g.clip();
    g.strokeStyle = grey(0.22, 0.8); g.lineWidth = 0.16 * u;
    for (let k = 1; k < 7; k++) { const t = k / 7; g.beginPath(); g.moveTo(lerp(rl[0], apex[0], t), lerp(rl[1], apex[1], t)); g.lineTo(lerp(rr[0], apex[0], t), lerp(rr[1], apex[1], t)); g.stroke(); }
    g.restore();
    g.strokeStyle = grey(0.45); g.lineWidth = 0.28 * u; g.beginPath(); g.moveTo(rl[0], rl[1]); g.lineTo(apex[0], apex[1]); g.stroke();
  } else {
    poly(g, [[eL[0] - over * 0.4, eL[1] + 2], [eR[0] + over * 0.4, eR[1] + 2], [eR[0] + over * 0.4, eR[1] - w * 0.05], [eL[0] - over * 0.4, eL[1] - w * 0.05]]);
    g.fillStyle = grey(0.14); g.fill();
  }
  // the wall
  poly(g, wall);
  const wg = g.createLinearGradient(eL[0], eL[1], x, base);
  wg.addColorStop(0, grey(tone * 0.78)); wg.addColorStop(1, grey(tone * 1.06));
  g.fillStyle = wg; g.fill();
  g.save(); poly(g, wall); g.clip();
  brush(g, Math.min(x, eL[0]) - w * 0.1, eL[1] - h * 0.1, w * 1.4, h * 1.3, { u, seed: `${seed}:br`, n: Math.round(30 + w / u * 2), angle: -1.35 + lean, len: 4, width: 0.8 });
  // the painted shadow: a hard wedge across one side
  const s0 = r() < 0.5 ? 0 : 1, sw = 0.35 + r() * 0.3;
  poly(g, s0 === 0 ? [P(-0.1, -0.1), P(sw, -0.1), P(sw * 0.35, 1.2), P(-0.1, 1.2)] : [P(1.1, -0.1), P(1 - sw, -0.1), P(1 - sw * 0.35, 1.2), P(1.1, 1.2)]);
  g.fillStyle = `rgba(0,0,0,${0.22 * shade})`; g.fill();
  g.restore();
  // the windows: crooked, some pointed, dark or lit
  const wins = [];
  const shape = r() < 0.4 ? 'pointed' : r() < 0.5 ? 'crooked' : 'tall';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (door && j === 0 && i === Math.floor(cols / 2)) continue;
    const s = (i + 0.5) / cols, t = (j + 0.55) / (rows + 0.15);
    const ww = 0.36 / cols, hh = 0.42 / (rows + 0.2), js = (r() - 0.5) * 0.04, jt = (r() - 0.5) * 0.04, k = (r() - 0.5) * 0.3;
    const q = [P(s - ww / 2 + js, t - hh / 2 + jt), P(s + ww / 2 + js, t - hh / 2 + jt + k * hh * 0.4), P(s + ww / 2 + js + k * ww * 0.2, t + hh / 2 + jt + k * hh * 0.3), P(s - ww / 2 + js, t + hh / 2 + jt)];
    if (shape === 'pointed') { const m = [(q[2][0] + q[3][0]) / 2, Math.min(q[2][1], q[3][1]) - hh * h * 0.45]; q.splice(3, 0, m); q.push(q.shift()); }
    wins.push({ q, lit: r() < 0.32, seed: `${seed}:w${i}:${j}` });
  }
  for (const wn of wins) window_(g, wn, { u, lit: wn.lit });
  // the door
  if (door) {
    const s = (Math.floor(cols / 2) + 0.5) / cols, dw = 0.22, dh = 0.26;
    const dq = [P(s - dw / 2, 0), P(s + dw / 2, 0), P(s + dw / 2, dh * 0.85), P(s, dh), P(s - dw / 2, dh * 0.85)];
    poly(g, dq); g.fillStyle = grey(0.06); g.fill();
    g.strokeStyle = grey(0.6, 0.6); g.lineWidth = 0.18 * u; g.stroke();
  }
  // the flat's drawn edge
  poly(g, wall); g.strokeStyle = grey(0.05, 0.85); g.lineWidth = 0.3 * u; g.stroke();
  g.restore();
  return { wins, wall, apex, P };
}

/** One window: dark glass, or lit with its cross of bars. */
export function window_(g, wn, { u, lit = wn.lit, glow = 1 } = {}) {
  const q = wn.q;
  poly(g, q);
  g.fillStyle = lit ? grey(0.9 * glow + 0.08 * (1 - glow)) : grey(0.07); g.fill();
  g.strokeStyle = grey(lit ? 0.18 : 0.38, 0.9); g.lineWidth = 0.22 * u; g.stroke();
  if (lit) {
    const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    g.save(); poly(g, q); g.clip();
    g.strokeStyle = grey(0.15); g.lineWidth = 0.28 * u;
    g.beginPath(); g.moveTo(cx, Math.min(...ys)); g.lineTo(cx, Math.max(...ys)); g.moveTo(Math.min(...xs), cy); g.lineTo(Math.max(...xs), cy); g.stroke();
    g.restore();
  }
}

// ---------------------------------------------------------------- the street and the lamp

/** The cobbled street from y0 down to the frame's foot, the pavement's edge drawn. */
export function street(g, W, H, y0, { u, seed = 'street', tone = 0.34 } = {}) {
  const gr = g.createLinearGradient(0, y0, 0, H);
  gr.addColorStop(0, grey(tone * 0.7)); gr.addColorStop(1, grey(tone));
  g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
  const r = rng(seed);
  g.save(); g.lineCap = 'round';
  let y = y0 + 0.9 * u, k = 0;
  while (y < H + 2 * u) {
    const s = 0.7 + (y - y0) / (H - y0 + 1) * 1.9, cw = 2.3 * u * s, ch = 0.9 * u * s;
    for (let x = -((k % 2) * cw) / 2; x < W + cw; x += cw) {
      g.fillStyle = grey(tone * (0.75 + r() * 0.5), 0.9);
      g.beginPath(); g.ellipse(x + (r() - 0.5) * 0.2 * cw, y, cw * 0.43, ch * 0.42, 0, 0, TAU); g.fill();
    }
    y += ch * 1.05; k++;
  }
  g.restore();
  // the kerb
  g.fillStyle = grey(0.5); g.fillRect(0, y0 - 0.5 * u, W, 0.7 * u);
  g.fillStyle = grey(0.12); g.fillRect(0, y0 + 0.2 * u, W, 0.35 * u);
}

/** A pool of painted light on the street round (x, y): a soft ellipse and hard white wedges. */
export function lightPool(g, x, y, w, h, { seed = 'pool', a = 0.55 } = {}) {
  const r = rng(seed), k = h / w;
  const gr = g.createRadialGradient(x, y, 0, x, y, w * 0.6);
  gr.addColorStop(0, `rgba(255,255,255,${a * 0.55})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.translate(x, y); g.scale(1, k); g.translate(-x, -y);
  g.fillStyle = gr; g.fillRect(x - w, y - w, w * 2, w * 2);
  g.fillStyle = `rgba(255,255,255,${a * 0.42})`;
  for (let i = 0; i < 7; i++) {
    const a0 = (i / 7) * TAU + r() * 0.5, l = w * (0.3 + r() * 0.3), sp = 0.07 + r() * 0.09;
    poly(g, [[x, y], [x + Math.cos(a0 - sp) * l, y + Math.sin(a0 - sp) * l], [x + Math.cos(a0 + sp) * l * 1.12, y + Math.sin(a0 + sp) * l * 1.12]]);
    g.fill();
  }
  g.restore();
}

/** A gas lamp on its post, foot at (x, y), `h` to the top of the lantern. Returns the flame. */
export function lamp(g, x, y, h, { u, glow = 1 } = {}) {
  const k = h / 40;
  g.save();
  g.fillStyle = grey(0.06); g.strokeStyle = grey(0.06); g.lineCap = 'round';
  // the foot, the post, the arm
  poly(g, [[x - 1.6 * k, y], [x + 1.6 * k, y], [x + 0.9 * k, y - 3 * k], [x - 0.9 * k, y - 3 * k]]); g.fill();
  g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(x, y - 2 * k); g.lineTo(x, y - h * 0.8); g.stroke();
  g.lineWidth = 0.45 * k; g.beginPath(); g.moveTo(x - 1.8 * k, y - h * 0.78); g.lineTo(x + 1.8 * k, y - h * 0.78); g.stroke();
  // the lantern: a glass box tapering down, a hat on top
  const ly = y - h * 0.8, lt = y - h;
  poly(g, [[x - 2.4 * k, lt + 2 * k], [x + 2.4 * k, lt + 2 * k], [x + 1.5 * k, ly], [x - 1.5 * k, ly]]);
  g.fillStyle = grey(0.75 + 0.22 * glow); g.fill();
  g.lineWidth = 0.35 * k; g.strokeStyle = grey(0.08); g.stroke();
  g.beginPath(); g.moveTo(x, lt + 2 * k); g.lineTo(x, ly); g.stroke();
  poly(g, [[x - 3.2 * k, lt + 2.2 * k], [x + 3.2 * k, lt + 2.2 * k], [x, lt - 0.8 * k]]); g.fillStyle = grey(0.06); g.fill();
  g.beginPath(); g.arc(x, lt - 1.1 * k, 0.6 * k, 0, TAU); g.fill();
  g.restore();
  return [x, (lt + 2 * k + ly) / 2];
}

/** The glow round a flame, breathing a little: a soft light the print turns into halation. */
export function glowAt(g, x, y, r, a = 0.6) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.25, `rgba(255,255,255,${a * 0.4})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Puffs of smoke from a chimney at (x, y), drifting with the wind. Pure function of time. */
export function smoke(g, x, y, s, time, { seed = 'smoke', tone = 0.55, wind = 1 } = {}) {
  for (let i = 0; i < 7; i++) {
    const age = (time * 0.35 + i / 7) % 1, rr = R(seed, i + Math.floor(time * 0.35 + i / 7) * 7);
    const px = x + age * s * 5 * wind + Math.sin(age * 5 + rr * 6) * s * 0.4, py = y - age * s * 3.4;
    g.fillStyle = grey(tone, 0.35 * (1 - age) * Math.min(1, age * 6));
    g.beginPath(); g.ellipse(px, py, s * (0.35 + age * 1.1), s * (0.28 + age * 0.7), 0.3, 0, TAU); g.fill();
  }
}

// ---------------------------------------------------------------- people

/**
 * A walking figure in silhouette, side on: a long coat, a flat cap. Feet at (x, y), height h,
 * `phase` the walk (one stride per TAU; null stands still), `dir` 1 to the right, -1 to the left.
 * `step` (0–1) lifts the legs as on a stair (0 = flat). Returns the figure's box. No face: a
 * silhouette.
 */
export function walker(g, x, y, h, phase, { dir = 1, tone = 0.04, step = 0, coat = true, alpha = 1 } = {}) {
  g.save();
  g.translate(x, y); g.scale(dir, 1);
  g.fillStyle = grey(tone, alpha); g.strokeStyle = grey(tone, alpha); g.lineCap = 'round'; g.lineJoin = 'round';
  const bob = phase === null ? 0 : Math.abs(Math.cos(phase)) * 0.012 * h;
  const hip = [0, -0.5 * h - bob + 0.012 * h];
  const th = 0.255 * h, sh = 0.255 * h;
  const still = phase === null;
  const legs = [0, 1].map(i => {
    const p = still ? 0 : phase + i * Math.PI;
    const a = still ? (i ? -0.06 : 0.07) : 0.4 * Math.sin(p) + step * 0.25 * Math.max(0, Math.sin(p));
    const knee = still ? 0.04 : 0.08 + 0.75 * Math.max(0, Math.sin(p + 1.25)) ** 1.5 + step * 0.5 * Math.max(0, Math.sin(p));
    const kx = hip[0] + Math.sin(a) * th, ky = hip[1] + Math.cos(a) * th;
    const b = a - knee, ax = kx + Math.sin(b) * sh, ay = ky + Math.cos(b) * sh;
    return { kx, ky, ax, ay, b, front: Math.sin(p) };
  });
  // the far leg first, a little lighter
  for (const L of legs.slice().sort((p, q) => p.front - q.front)) {
    g.lineWidth = 0.075 * h;
    g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo(L.kx, L.ky); g.lineTo(L.ax, L.ay); g.stroke();
    // the shoe
    const fa = L.b * 0.4;
    poly(g, [[L.ax - 0.03 * h, L.ay - 0.02 * h], [L.ax + Math.cos(fa) * 0.1 * h, L.ay + Math.sin(fa) * 0.1 * h - 0.012 * h], [L.ax + Math.cos(fa) * 0.1 * h, L.ay + Math.sin(fa) * 0.1 * h + 0.018 * h], [L.ax - 0.035 * h, L.ay + 0.02 * h]]); g.fill();
  }
  // the body, leaning into the walk
  const lean = 0.07;
  const shY = -0.81 * h - bob, shX = Math.sin(lean) * 0.31 * h;
  if (coat) {
    const fl = legs[0].kx, bl = legs[1].kx;
    const hemF = Math.max(fl, bl) * 0.8 + 0.06 * h, hemB = Math.min(fl, bl) * 0.8 - 0.06 * h;
    poly(g, [[shX - 0.08 * h, shY], [shX + 0.075 * h, shY + 0.01 * h], [0.09 * h, -0.55 * h - bob], [hemF, -0.27 * h - bob], [(hemF + hemB) / 2, -0.25 * h - bob], [hemB, -0.28 * h - bob], [-0.1 * h, -0.55 * h - bob]]);
    g.fill();
  } else {
    poly(g, [[shX - 0.075 * h, shY], [shX + 0.07 * h, shY], [0.07 * h, hip[1]], [-0.07 * h, hip[1]]]); g.fill();
  }
  // the arms swing against the legs
  const arm = i => {
    const p = phase === null ? 0 : phase + i * Math.PI, a = phase === null ? (i ? -0.05 : 0.08) : -0.42 * Math.sin(p), e = a + (phase === null ? 0.12 : 0.25 + 0.25 * Math.max(0, -Math.sin(p)));
    const ex = shX + Math.sin(a) * 0.17 * h, ey = shY + 0.02 * h + Math.cos(a) * 0.17 * h;
    const hx = ex + Math.sin(e) * 0.16 * h, hy = ey + Math.cos(e) * 0.16 * h;
    g.lineWidth = 0.062 * h; g.beginPath(); g.moveTo(shX, shY + 0.03 * h); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
    g.beginPath(); g.arc(hx, hy, 0.028 * h, 0, TAU); g.fill();
  };
  arm(1); arm(0);
  // the head, the collar turned up, the cap with its peak
  const hx = shX + 0.025 * h, hy = shY - 0.095 * h;
  poly(g, [[shX - 0.06 * h, shY + 0.02 * h], [shX + 0.06 * h, shY + 0.02 * h], [hx + 0.045 * h, hy + 0.06 * h], [hx - 0.04 * h, hy + 0.06 * h]]); g.fill();
  g.beginPath(); g.ellipse(hx, hy, 0.058 * h, 0.066 * h, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(hx - 0.005 * h, hy - 0.045 * h, 0.072 * h, 0.032 * h, -0.08, 0, TAU); g.fill();
  poly(g, [[hx + 0.03 * h, hy - 0.04 * h], [hx + 0.115 * h, hy - 0.03 * h], [hx + 0.11 * h, hy - 0.016 * h], [hx + 0.03 * h, hy - 0.02 * h]]); g.fill();
  g.restore();
  return { x: x - 0.16 * h, y: y - h * 1.02, w: 0.32 * h, h: h * 1.03 };
}

// ---------------------------------------------------------------- a street of houses

/**
 * A street of crooked houses standing on `base`, from x0 to x1: a far row in dark silhouette
 * with a few lit windows, then a near row of flats. `limit(x)` is the highest point (a y) a roof
 * may reach at x, so a title or the moon stays clear. Returns the near houses.
 */
export function town(g, W, H, { u, seed = 'town', base, x0 = -0.04 * W, x1 = W * 1.04, limit = () => 0, minH, maxH, minW, maxW, far = true, tone = 0.42 }) {
  const r = rng(seed);
  const top = (a, b) => { let m = -Infinity; for (let k = 0; k <= 8; k++) m = Math.max(m, limit(lerp(a, b, k / 8))); return m; };
  if (far) {
    // the far row: roofs and towers behind, flat dark grey, a few lit windows
    let x = x0;
    g.save();
    while (x < x1) {
      const w = lerp(minW * 0.7, maxW * 0.9, r());
      const room = base - top(x - w * 0.2, x + w * 1.2) - 0.02 * H;
      const h = Math.max(0.05 * H, Math.min(room * 0.92, lerp(minH * 1.05, maxH * 1.15, r())));
      const peak = r() < 0.6 ? Math.min(w * 0.7, Math.max(0, room - h)) : 0, lean = (r() - 0.5) * 0.2;
      const t = base - h;
      poly(g, [[x, base], [x + w, base], [x + w + lean * h, t], [x + w / 2 + lean * (h + peak), t - peak], [x + lean * h, t]]);
      g.fillStyle = grey(0.17 + r() * 0.05); g.fill();
      g.strokeStyle = grey(0.1); g.lineWidth = 0.2 * u; g.stroke();
      for (let k = 0; k < 3; k++) if (r() < 0.45) {
        const s = 0.2 + r() * 0.6, tt = 0.25 + r() * 0.55, ww = w * 0.08, hh = h * 0.06;
        const wx = x + s * w + lean * h * tt, wy = base - tt * h;
        g.fillStyle = grey(0.8); g.fillRect(wx, wy, ww, hh);
      }
      x += w * (0.75 + r() * 0.3);
    }
    g.restore();
  }
  const near = [];
  let x = x0, i = 0;
  while (x < x1) {
    const w = lerp(minW, maxW, r());
    const lean = (r() - 0.5) * 0.15, slope = (r() - 0.5) * 0.2;
    let roof = ['steep', 'steep', 'gable', 'flat', 'spire'][Math.floor(r() * 5)];
    const roofH = roof === 'steep' ? w * (0.75 + r() * 0.35) : roof === 'gable' ? w * (0.4 + r() * 0.2) : roof === 'spire' ? w * 0.5 : 0;
    const extra = roof === 'spire' ? roofH * 2.4 : roofH * 1.05;
    const room = base - top(x - w * 0.1, x + w * 1.1) - 0.01 * H;
    let h = lerp(minH, maxH, r());
    if (h + extra > room) { h = room - extra; if (h < minH * 0.7) { roof = 'flat'; h = Math.min(lerp(minH, maxH, r()), room - 0.02 * H); } }
    h = Math.max(0.08 * H, h);
    const cols = Math.max(1, Math.round(w / (7.5 * u))), rows = Math.max(2, Math.round(h / (9 * u)));
    const o = { x, w, base, h, lean, slope, roof, roofH: roof === 'flat' ? 0 : roofH, peak: 0.35 + r() * 0.3, tone: tone * (0.8 + r() * 0.35), cols, rows, seed: `${seed}:${i}`, shade: 0.6 + r() * 0.5, chimney: roof !== 'spire' && r() < 0.7, door: r() < 0.8 };
    o.built = house(g, o, { u });
    near.push(o);
    x += w * (0.96 + r() * 0.06); i++;
  }
  return near;
}

// ---------------------------------------------------------------- an alley in perspective

/**
 * A crooked alley at night, seen from the street like a painted set: the houses on both sides
 * lean in over it and run to a far house that closes it, their gables pointed or stepped, the
 * windows crooked, light and shadow painted on the walls in hard wedges; cobbles; a gas lamp on
 * the right-hand pavement. World units are metres: X across (0 the middle of the street), Y up,
 * Z away from the camera; `F` is the focal length in px, `E` the eye height, (vx, vy) the
 * vanishing point. Returns the projection, the lamp, the lit windows and what a walker needs.
 */
export function alley(g, W, H, o) {
  const { u, seed = 'alley', vx, vy, F, E, L = 3.5, R = 3.5, zFar = 42, lampZ = 7, moonAt = null, hMin = 8, hMax = 14, tone = [0.6, 0.3] } = o;
  const r = rng(seed);
  const S = (X, Y, Z) => [vx + (F * X) / Z, vy + (F * (E - Y)) / Z];
  const quad = pts => { poly(g, pts); };
  // the sky: dark, brushed, rays of painted moonlight
  nightSky(g, W, H, { u, seed: `${seed}:sky`, top: 0.03, low: 0.2, horizon: 1 });
  if (moonAt) {
    const [mx, my, mr] = moonAt;
    g.save();
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.42 + (r() - 0.5) * 0.15, l = Math.max(W, H), sp = 0.035 + r() * 0.03;
      poly(g, [[mx, my], [mx + Math.cos(a - sp) * l, my + Math.sin(a - sp) * l], [mx + Math.cos(a + sp) * l, my + Math.sin(a + sp) * l]]);
      g.fillStyle = 'rgba(255,255,255,0.045)'; g.fill();
    }
    g.restore();
    moon(g, mx, my, mr);
    cloud(g, mx - mr * 3.2, my + mr * 0.5, mr * 5.2, mr * 0.9, { seed: `${seed}:cl`, tone: 0.1, rim: 0.62 });
  }
  // the street: a dark floor that falls away into the night
  const zN = 0.9;
  const floor = [S(-L - 2, 0, zN), S(R + 2, 0, zN), S(R + 2, 0, zFar), S(-L - 2, 0, zFar)];
  quad(floor);
  const fg = g.createLinearGradient(0, H, 0, vy);
  fg.addColorStop(0, grey(0.36)); fg.addColorStop(0.55, grey(0.2)); fg.addColorStop(1, grey(0.07));
  g.fillStyle = fg; g.fill();
  // cobbles, in rows that close up with distance
  g.save(); quad([S(-L + 1.1, 0, zN), S(R - 1.1, 0, zN), S(R - 1.1, 0, zFar), S(-L + 1.1, 0, zFar)]); g.clip();
  for (let Z = 1.6, k = 0; Z < zFar; Z *= 1.035, k++) {
    const ry = Math.max(0.6, (F * E * 0.12) / (Z * Z)), off = (k % 2) * 0.21;
    if (ry < 0.5) break;
    for (let X = -L + 1.1 + off; X < R - 1.1; X += 0.42) {
      const [x, y] = S(X + (r() - 0.5) * 0.05, 0, Z), rx = (F * 0.18) / Z;
      g.fillStyle = grey((0.2 + r() * 0.16) * Math.min(1, 6 / Z + 0.35));
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
    }
  }
  g.restore();
  // the pavements and kerbs
  for (const side of [-1, 1]) {
    const a = side < 0 ? -L : R, b = side < 0 ? -L + 1.1 : R - 1.1;
    quad([S(a, 0.12, zN), S(b, 0.12, zN), S(b, 0.12, zFar), S(a, 0.12, zFar)]);
    g.fillStyle = grey(0.3); g.fill();
    g.strokeStyle = grey(0.62); g.lineWidth = 0.3 * u; g.beginPath(); g.moveTo(...S(b, 0.12, zN)); g.lineTo(...S(b, 0.12, zFar)); g.stroke();
    g.strokeStyle = grey(0.16, 0.8); g.lineWidth = 0.16 * u;
    for (let Z = 1.4; Z < zFar; Z += 1.4) { g.beginPath(); g.moveTo(...S(a, 0.12, Z)); g.lineTo(...S(b, 0.12, Z)); g.stroke(); }
  }
  // the lamp's pool of light on the floor, and the hard wedges painted round it
  const lampX = R - 0.45;
  {
    const [cx, cy] = S(lampX - 1.2, 0, lampZ), rx = (F * 4.5) / lampZ, ry = (F * E * 4.5) / (lampZ * lampZ);
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
    gr.addColorStop(0, 'rgba(255,255,255,0.42)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(cx, cy); g.scale(1, Math.min(1, ry / rx)); g.translate(-cx, -cy); g.fillStyle = gr; g.fillRect(cx - rx, cy - rx, rx * 2, rx * 2); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.2)';
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * (0.55 + k * 0.17 + (r() - 0.5) * 0.06), l = 3.5 + r() * 3, sp = 0.05 + r() * 0.05;
      quad([S(lampX, 0.01, lampZ), S(lampX + Math.cos(a - sp) * l, 0.01, lampZ + Math.sin(a - sp) * l), S(lampX + Math.cos(a + sp) * l * 1.1, 0.01, lampZ + Math.sin(a + sp) * l * 1.1)]);
      g.fill();
    }
  }
  // light at the end of the alley: a lit haze over a square beyond, the roofs and a tower on
  // the far side of it dark against the glow
  {
    const Z = zFar;
    const [gx, gy] = S(0, 4, Z), gr0 = (F * 22) / Z;
    const gl = g.createRadialGradient(gx, gy, 0, gx, gy, gr0);
    gl.addColorStop(0, grey(1, 1)); gl.addColorStop(0.18, grey(0.92, 0.9)); gl.addColorStop(0.5, grey(0.62, 0.38)); gl.addColorStop(1, grey(0.5, 0));
    g.fillStyle = gl; g.fillRect(gx - gr0, gy - gr0, gr0 * 2, gr0 * 2);
    const Zs = Z + 14, tx = (r() < 0.5 ? -1 : 1) * (3 + r() * 3);
    const sky = [S(-30, 0, Zs)];
    for (let X = -30; X <= 30; X += 3 + r() * 3) { const hh = 6 + r() * 5; sky.push(S(X, hh, Zs), S(X + 1.5, hh + (r() < 0.5 ? 3.5 : 0), Zs)); }
    sky.push(S(30, 0, Zs));
    quad(sky); g.fillStyle = grey(0.13); g.fill();
    quad([S(tx - 1.4, 0, Zs + 4), S(tx + 1.4, 0, Zs + 4), S(tx + 1.3, 20, Zs + 4), S(tx, 29, Zs + 4), S(tx - 1.3, 20, Zs + 4)]);
    g.fillStyle = grey(0.1); g.fill();
    for (let k = 0; k < 6; k++) { const X = -12 + r() * 24, Y = 2 + r() * 4; quad([S(X - 0.4, Y, Zs), S(X + 0.4, Y, Zs), S(X + 0.4, Y + 1.3, Zs), S(X - 0.4, Y + 1.3, Zs)]); g.fillStyle = grey(0.95); g.fill(); }
    // the haze spills over the floor towards us
    const [, fy0] = S(0, 0, Z), [, fy1] = S(0, 0, Z * 0.3);
    const sp = g.createLinearGradient(0, fy0, 0, fy1);
    sp.addColorStop(0, grey(0.9, 0.7)); sp.addColorStop(1, grey(0.85, 0));
    quad([S(-L - 2, 0.01, Z + 2), S(R + 2, 0.01, Z + 2), S(R + 2, 0.01, Z * 0.3), S(-L - 2, 0.01, Z * 0.3)]); g.fillStyle = sp; g.fill();
  }
  // the houses, far to near, both sides
  const fronts = [];
  for (const side of [-1, 1]) {
    let Z = 1.2;
    while (Z < zFar - 2) {
      const len = 4.5 + r() * 4.5, Z1 = Math.min(zFar - 2, Z + len);
      fronts.push({ side, Z0: Z, Z1, h: lerp(hMin, hMax, r()) * (side > 0 ? 0.85 : 1), lx: 0.03 + r() * 0.09, lz: (r() - 0.5) * 0.12, gable: ['point', 'point', 'step', 'flat'][Math.floor(r() * 4)], gh: 3 + r() * 4, peak: 0.35 + r() * 0.3, seed: `${seed}:${side}:${fronts.length}`, tone: tone[side < 0 ? 0 : 1] * (0.85 + r() * 0.3) });
      Z = Z1;
    }
  }
  fronts.sort((a, b) => b.Z0 - a.Z0);
  const lit = [];
  for (const f of fronts) lit.push(...front(g, f));
  function front(g, f) {
    const wall = f.side < 0 ? -L : R, inward = -f.side;
    // a point on the front: s along it (0 near, 1 far), y metres up
    const P = (s, y) => S(wall + inward * f.lx * y, y, f.Z0 + s * (f.Z1 - f.Z0) + f.lz * y);
    const top = s => f.h;
    const outline = [P(0, 0), P(1, 0), P(1, f.h)];
    if (f.gable === 'point') outline.push(P(f.peak, f.h + f.gh));
    else if (f.gable === 'step') { const n = 4; for (let k = 1; k <= n; k++) { const a = k / (2 * n + 1), y0 = f.h + (f.gh * (k - 1)) / n, y1 = f.h + (f.gh * k) / n; outline.push(P(1 - a, y0), P(1 - a, y1)); } for (let k = n; k >= 1; k--) { const a = k / (2 * n + 1), y0 = f.h + (f.gh * (k - 1)) / n, y1 = f.h + (f.gh * k) / n; outline.push(P(a, y1), P(a, y0)); } }
    else outline.push(P(0.75, f.h + 0.6), P(0.4, f.h + 0.3));
    outline.push(P(0, f.h));
    quad(outline);
    g.fillStyle = grey(f.tone * (f.Z0 < 2.5 ? 0.6 : 1)); g.fill();
    g.save(); quad(outline); g.clip();
    const bb = outline.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
    // the night darkens a front with distance and towards its top
    const dk = clamp(1 - 6 / f.Z0, 0, 0.85);
    const vg = g.createLinearGradient(0, bb[1], 0, bb[3]);
    vg.addColorStop(0, `rgba(0,0,0,${0.35 + dk * 0.4})`); vg.addColorStop(1, `rgba(0,0,0,${dk * 0.55})`);
    g.fillStyle = vg; g.fillRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]);
    brush(g, bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1], { u, seed: `${f.seed}:br`, n: Math.min(140, 20 + Math.round((bb[2] - bb[0]) / u)), angle: -1.45, len: 5, width: 1.0, dark: 0.22, light: 0.08 });
    // painted light near the lamp on the far side, painted shadow wedges elsewhere
    const rr = rng(`${f.seed}:paint`);
    if (f.side < 0 && f.Z1 > lampZ - 3 && f.Z0 < lampZ + 7) {
      g.fillStyle = 'rgba(255,255,255,0.36)';
      const s0 = clamp((lampZ - 2 - f.Z0) / (f.Z1 - f.Z0), -0.2, 0.9);
      quad([P(s0, 0), P(s0 + 0.55, 0), P(s0 + 0.35, 4.2), P(s0 + 0.5, 6.5), P(s0 + 0.12, 3.6)]); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.16)';
      quad([P(s0 - 0.2, 0), P(s0 + 0.85, 0), P(s0 + 0.7, 7.5), P(s0 + 0.1, 5)]); g.fill();
    } else {
      g.fillStyle = 'rgba(0,0,0,0.38)';
      const s0 = rr() * 0.6;
      quad([P(s0, -1), P(s0 + 0.18, -1), P(s0 + 0.5, f.h + f.gh), P(s0 + 0.3, f.h + f.gh)]); g.fill();
      if (rr() < 0.6) { const s1 = 0.5 + rr() * 0.4; quad([P(s1, f.h * 0.3), P(s1 + 0.25, f.h * 0.4), P(s1 + 0.05, f.h * 1.2)]); g.fill(); }
    }
    g.restore();
    // windows: crooked, pointed, some lit
    const out = [];
    const cols = Math.max(1, Math.round((f.Z1 - f.Z0) / 2.4)), rows = Math.max(2, Math.floor((f.h - 1) / 2.9));
    const shape = rr() < 0.45 ? 'point' : rr() < 0.5 ? 'rhomb' : 'tall';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const s = (i + 0.5) / cols, y = 1.4 + j * 2.9 + (j === 0 ? 0.3 : 0), ww = Math.min(0.32, 0.9 / (f.Z1 - f.Z0)) * 0.9, hh = 1.5;
      if (j === 0 && i === Math.floor(cols / 2) && (f.Z1 - f.Z0) > 3 && f.Z0 > 2.5) {
        quad([P(s - ww * 0.7, 0), P(s + ww * 0.7, 0), P(s + ww * 0.7, 2.3), P(s, 2.9), P(s - ww * 0.7, 2.3)]);
        g.fillStyle = grey(0.04); g.fill(); continue;
      }
      const tw = (rr() - 0.5) * 0.4, q = shape === 'rhomb'
        ? [P(s - ww / 2, y + tw), P(s + ww / 2, y - tw), P(s + ww / 2, y + hh - tw * 0.4), P(s - ww / 2, y + hh + tw)]
        : shape === 'point'
          ? [P(s - ww / 2, y), P(s + ww / 2, y + tw * 0.3), P(s + ww / 2, y + hh * 0.8), P(s, y + hh * 1.25), P(s - ww / 2, y + hh * 0.8)]
          : [P(s - ww / 2, y), P(s + ww / 2, y + tw * 0.4), P(s + ww / 2 + tw * 0.1, y + hh), P(s - ww / 2, y + hh + tw * 0.3)];
      const isLit = rr() < 0.3;
      const wn = { q, lit: isLit, Z: f.Z0 };
      window_(g, wn, { u: u * Math.min(1, 5 / f.Z0 + 0.25) });
      out.push(wn);
    }
    quad(outline); g.strokeStyle = grey(0.03, 0.9); g.lineWidth = Math.max(1, 0.35 * u * Math.min(1, 6 / f.Z0)); g.stroke();
    return out;
  }
  const lampFoot = S(lampX, 0.12, lampZ), lampTop = S(lampX, 4.0, lampZ);
  return { S, F, E, L, R, lamp: { X: lampX, Z: lampZ, foot: lampFoot, h: lampFoot[1] - lampTop[1] }, wins: lit };
}

/**
 * A walker crossing the alley at depth Z, from X0 to X1 at 1.25 m/s from time `start`, his
 * shadow thrown by the lamp across the cobbles. Returns his screen box.
 */
export function crossing(g, A, time, { Z, X0, X1, speed = 1.0, start = 0, clip = null } = {}) {
  const dir = Math.sign(X1 - X0) || 1;
  const X = X0 + dir * Math.min(Math.abs(X1 - X0), Math.max(0, time - start) * speed);
  const [fx, fy] = A.S(X, 0.12, Z), h = (A.F * 1.75) / Z;
  const phase = time * (TAU / (1.1 / speed));
  // the shadow: from the feet away from the lamp, as long as the lamp is high
  const k = 1.75 / (4.0 - 1.75);
  const tx = X + (X - A.lamp.X) * k, tz = Z + (Z - A.lamp.Z) * k;
  const [sx, sy] = A.S(tx, 0.12, tz);
  g.save();
  if (clip) { clip(g); g.clip(); }
  g.translate(fx, fy); g.transform(0.95, 0, -(sx - fx) / h, -(sy - fy) / h, 0, 0);
  walker(g, 0, 0, h, phase, { dir, tone: 0, alpha: 0.5 });
  g.restore();
  return walker(g, fx, fy, h, phase, { dir, tone: 0.03 });
}

/** Two planes of rain. Fixed seeds let every drop fall on the same cobble after a seek. */
export function rain(g, W, H, t, { u, lamp, seed = 'rain' }) {
  const rand = rng(seed);
  const [x, y] = lamp.foot;
  g.save();
  // Broken lamp reflection, clipped by the paving at the foot of the post.
  for (let i = 0; i < 80; i++) {
    const z = rand(), width = (0.25 + 4 * z) * u;
    g.fillStyle = grey(1, (0.1 + 0.43 * rand()) * (1 - 0.6 * z));
    g.fillRect(x + (rand() - 0.64) * width * 3 + u * Math.sin(i + 8 * t), y + (H - y) * z, width, u * 0.19);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 370; i++) {
    const depth = 0.24 + 0.76 * rand(), end = H * (0.7 + 0.34 * depth);
    const cycle = (rand() + t * (0.85 + depth * 0.87)) % 1;
    const px = rand() * (W + H * 0.22) - cycle * H * 0.22;
    const py = cycle * end, l = depth * u * 3;
    const glow = Math.max(0, 1 - Math.hypot(px - x, py - y + lamp.h * 0.8) / lamp.h);
    g.strokeStyle = grey(1, 0.08 + depth * 0.23 + glow * 0.48);
    g.lineWidth = Math.max(0.65, depth * 0.19 * u);
    g.beginPath();
    if (cycle < 0.95) { g.moveTo(px, py); g.lineTo(px + l * 0.24, py - l); }
    else {
      const r = (cycle - 0.95) * depth * 38 * u;
      g.ellipse(px, end * 0.95, r, r * 0.17, 0, 0, TAU);
    }
    g.stroke();
  }
  g.restore();
}
