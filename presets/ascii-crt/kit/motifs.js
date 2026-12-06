/**
 * ascii-crt motifs: the subjects a terminal picture shows, painted as light into a negative
 * (ascii.js) and turned into characters there. Every painter takes the negative's 2D context and
 * works in its pixels (a cell is sx × sy of them, 4 × 10 by default, so pixels are square on
 * screen): white is the brightest phosphor, black the dark glass.
 *
 * Pictures that read as characters have big clear silhouettes, two or three tones and a lit
 * edge: far things dim and sparse, near things bright and dense, one light source, and dark
 * glass around the subject. The painters keep to that: a rim of light where a form turns to the
 * light, a darker side, the far planes lower in value.
 *
 * Every painter is a pure function of its arguments (and `time` where something moves).
 */
import { random } from '/runtime/scene.js';
import { grey } from './ascii.js';

const TAU = Math.PI * 2;
const fillV = (g, v) => { g.fillStyle = grey(v); };
const strokeV = (g, v, w) => { g.strokeStyle = grey(v); g.lineWidth = w; };

/** Linear gradient helper: lin(g, x0, y0, x1, y1, [[0, 0.2], [1, 0.8]]). */
export function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [k, v] of stops) gr.addColorStop(k, grey(v));
  return gr;
}
/** Radial gradient helper. */
export function rad(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [k, v] of stops) gr.addColorStop(k, grey(v));
  return gr;
}

// ---------------------------------------------------------------- sky

/**
 * Stars over the area {x, y, w, h}: `n` of them, mostly faint points, a few bright with a cross.
 * At `time` some twinkle (stepped, slowly). Returns nothing; paints light.
 */
export function stars(g, { x = 0, y = 0, w, h, n = 60, seed = 'stars', time = 0, bright = 0.12 } = {}) {
  const st = Math.floor(time * 3);
  for (let i = 0; i < n; i++) {
    const px = x + random(seed, i) * w, py = y + random(seed, i + 1000) * h;
    const big = random(seed, i + 2000) < bright;
    const tw = random(`${seed}-tw`, i * 7 + st) < 0.12 ? 0.45 : 1;
    const v = (big ? 0.95 : 0.35 + 0.35 * random(seed, i + 3000)) * tw;
    fillV(g, v);
    const s = big ? 2.2 : 1.2;
    g.fillRect(px - s / 2, py - s / 2, s, s);
    if (big) { fillV(g, v * 0.55); g.fillRect(px - 5, py - 0.5, 10, 1); g.fillRect(px - 0.5, py - 6, 1, 12); }
  }
}

/** A sky that brightens toward the horizon at `y1` (light pollution, dusk). */
export function skyGlow(g, { x = 0, w, y0, y1, top = 0, bottom = 0.18 } = {}) {
  g.fillStyle = lin(g, 0, y0, 0, y1, [[0, top], [1, bottom]]);
  g.fillRect(x, y0, w, y1 - y0);
}

/**
 * The moon at (x, y), radius r: a lit disc with a soft terminator (`phase` 0..1 lit from the
 * left), darker seas and a few craters, and a faint halo.
 */
export function moon(g, x, y, r, { phase = 0.8, halo = 0.07, seed = 'moon' } = {}) {
  g.save();
  g.fillStyle = rad(g, x, y, r * 0.95, r * 1.9, [[0, halo], [1, 0]]);
  g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  g.fillStyle = rad(g, x - r * 0.35, y - r * 0.3, r * 0.1, r * 1.25, [[0, 1], [0.7, 0.86], [1, 0.6]]);
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  // seas
  for (let i = 0; i < 5; i++) {
    const a = random(seed, i) * TAU, d = r * (0.15 + 0.5 * random(seed, i + 9));
    const sr = r * (0.14 + 0.2 * random(seed, i + 19));
    fillV(g, 0.52 + 0.1 * random(seed, i + 29));
    g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, sr * 1.2, sr, a, 0, TAU); g.fill();
  }
  // craters: dark floors with a lit rim toward the light, many small, a few large
  for (let i = 0; i < 46; i++) {
    const a = random(seed, i + 200) * TAU, d = r * Math.sqrt(random(seed, i + 300)) * 0.92;
    const cr = r * (0.02 + 0.09 * random(seed, i + 400) ** 2.5);
    const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
    fillV(g, 0.38 + 0.2 * random(seed, i + 500));
    g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
    strokeV(g, 0.95, Math.max(1, cr * 0.35));
    g.beginPath(); g.arc(cx, cy, cr, Math.PI * 0.55, Math.PI * 1.45); g.stroke();
  }
  // the shadow side, behind a true terminator: half an ellipse from pole to pole, so a
  // gibbous moon bulges into its night and a crescent thins, never a bite out of a disc
  if (phase < 0.999) {
    const night = (k, a) => {
      g.fillStyle = grey(0.04); g.globalAlpha = a;
      g.beginPath();
      for (let i = 0; i <= 48; i++) { const t = -Math.PI / 2 + (i / 48) * Math.PI; g.lineTo(x + r * 1.02 * Math.cos(t), y + r * 1.02 * Math.sin(t)); }
      for (let i = 48; i >= 0; i--) { const t = -Math.PI / 2 + (i / 48) * Math.PI; g.lineTo(x + k * r * Math.cos(t), y + r * 1.02 * Math.sin(t)); }
      g.closePath(); g.fill();
    };
    const k = 2 * phase - 1;
    for (const d of [-0.09, -0.05]) night(k + d, 0.3);
    night(k, 1);
    g.globalAlpha = 1;
  }
  g.restore();
}

/** A closed blob around (x, y) of radius about r: its edge wobbles by a seeded sum of sines. */
function blob(g, x, y, r, seed, { rough = 0.32, sx = 1, sy = 1, rot = 0 } = {}) {
  const k = [2, 3, 5, 7].map((f, i) => [f, random(seed, i) * TAU, rough * (0.55 ** i) * (0.6 + 0.8 * random(seed, i + 9))]);
  g.beginPath();
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * TAU;
    let q = 1;
    for (const [f, ph, a] of k) q += a * Math.sin(f * t + ph);
    const px = Math.cos(t) * r * q * sx, py = Math.sin(t) * r * q * sy;
    const X = x + px * Math.cos(rot) - py * Math.sin(rot), Y = y + px * Math.sin(rot) + py * Math.cos(rot);
    if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
  }
  g.closePath();
}

/**
 * A planet at (x, y), radius r, lit from the upper left: oceans, a few continents, bands of
 * cloud, a lit limb and a soft terminator into the night side, a thin glow of atmosphere.
 * `turn` (0..1) moves the surface across the disc.
 */
export function planet(g, x, y, r, { seed = 'planet', turn = 0, ocean = 0.3, land = 0.62, cloud = 0.95, glow = 0.22 } = {}) {
  g.save();
  g.fillStyle = rad(g, x, y, r * 0.98, r * 1.22, [[0, glow], [1, 0]]);
  g.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  fillV(g, ocean); g.fillRect(x - r, y - r, 2 * r, 2 * r);
  // continents: big wobbly shapes, foreshortened toward the limb
  for (let i = 0; i < 5; i++) {
    const lon = (random(seed, i + 40) + turn) * TAU, lat = (random(seed, i + 50) - 0.5) * 2.2;
    const cx = Math.sin(lon) * Math.cos(lat * 0.7), cy = Math.sin(lat * 0.7);
    if (Math.cos(lon) < -0.1) continue;                       // on the far side
    const size = r * (0.18 + 0.22 * random(seed, i + 60));
    fillV(g, land * (0.85 + 0.3 * random(seed, i + 70)));
    blob(g, x + cx * r, y + cy * r, size, `${seed}-c${i}`, { sx: 0.35 + 0.65 * Math.max(0, Math.cos(lon)), rot: 0 });
    g.fill();
  }
  // clouds: soft bands and swirls
  g.globalAlpha = 0.75;
  for (let i = 0; i < 9; i++) {
    const cy = y + (random(seed, i + 80) - 0.5) * 1.7 * r, cx = x + (random(seed, i + 90) - 0.5) * 1.4 * r + turn * r * 0.6;
    fillV(g, cloud * (0.7 + 0.3 * random(seed, i + 100)));
    blob(g, cx, cy, r * (0.06 + 0.1 * random(seed, i + 110)), `${seed}-k${i}`, { sx: 2.6, sy: 0.45, rough: 0.4, rot: (random(seed, i + 120) - 0.5) * 0.5 });
    g.fill();
  }
  g.globalAlpha = 1;
  // light: bright toward the upper left, dark on the night side
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = rad(g, x - r * 0.45, y - r * 0.4, r * 0.05, r * 1.55, [[0, 1], [0.35, 0.92], [0.6, 0.5], [0.78, 0.1], [0.9, 0]]);
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalCompositeOperation = 'source-over';
  // the lit limb
  strokeV(g, 0.85, r * 0.035);
  g.beginPath(); g.arc(x, y, r * 0.985, Math.PI * 0.85, Math.PI * 1.62); g.stroke();
  g.restore();
}

// ---------------------------------------------------------------- land and water

/**
 * A mountain ridge across [x0, x1] standing on `base`: a skyline around `y` with peaks up to
 * `amp` high, lit from the left: flanks that rise toward the right face the light (`light`),
 * the others are in shade (`shade`); the light flanks get a bright rim along the crest. Faces
 * are judged on the slope over about a tenth of the ridge, so they read as big planes.
 * Returns the crest points [[x, y]…].
 */
export function ridge(g, { x0 = 0, x1, y, amp, base, seed = 'ridge', light = 0.5, shade = 0.16, rim = 0.85, step = 4, peaks = 4, rough = 0.35 } = {}) {
  const pts = [];
  const n = Math.ceil((x1 - x0) / step) + 1;
  const P = Array.from({ length: peaks }, (_, i) => [x0 + ((i + 0.2 + 0.6 * random(seed, i)) / peaks) * (x1 - x0), 0.45 + 0.55 * random(seed, i + 10), 0.18 + 0.2 * random(seed, i + 20)]);
  for (let i = 0; i < n; i++) {
    const px = x0 + i * step;
    let hgt = 0.08;
    for (const [pxk, hk, wk] of P) hgt = Math.max(hgt, hk * (1 - Math.min(1, Math.abs(px - pxk) / ((x1 - x0) * wk))));
    hgt += (random(seed, i + 100) - 0.5) * rough * 0.08 + Math.sin(px * 0.11 + random(seed, 1) * 6) * rough * 0.04;
    pts.push([px, y - amp * hgt]);
  }
  const win = Math.max(2, Math.round(n / 22));
  const slope = i => { const a = pts[Math.max(0, i - win)], b = pts[Math.min(n - 1, i + win)]; return (b[1] - a[1]) / Math.max(1, b[0] - a[0]); };
  for (let i = 0; i < n - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const lit = slope(i) < 0;
    const v = lit ? light : shade;
    g.fillStyle = lin(g, 0, Math.min(ay, by), 0, base, [[0, v], [1, v * 0.45]]);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx + 0.8, by); g.lineTo(bx + 0.8, base); g.lineTo(ax, base); g.closePath(); g.fill();
  }
  // the crest: bright where it faces the light
  g.lineWidth = 2;
  for (let i = 0; i < n - 1; i++) {
    g.strokeStyle = grey(slope(i) < 0 ? rim : rim * 0.4);
    g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
  }
  return pts;
}

/**
 * Water from `y0` down to `y1` over [x, x + w]: dark, with broken horizontal glints that move
 * (stepped), and reflections of lights given as [{x, w, v}] (a column of glints under each).
 */
export function water(g, { x = 0, w, y0, y1, time = 0, seed = 'water', base = 0.05, glints = 0.3, lights = [] } = {}) {
  fillV(g, base);
  g.fillRect(x, y0, w, y1 - y0);
  const st = Math.floor(time * 6);
  const rows = Math.floor((y1 - y0) / 5);
  for (let j = 0; j < rows; j++) {
    const yy = y0 + 3 + j * 5;
    const depth = j / rows;
    const n = Math.round(w / 40);
    for (let i = 0; i < n; i++) {
      if (random(`${seed}-${st}`, j * 131 + i) > 0.42) continue;
      const gx = x + (i + random(`${seed}-x${st}`, j * 17 + i)) * (w / n);
      const gw = 6 + 22 * random(seed, j * 7 + i) * (0.6 + depth);
      fillV(g, glints * (0.4 + 0.6 * depth));
      g.fillRect(gx, yy, gw, 1.6);
    }
    for (const L of lights) {
      if (random(`${seed}-l${st}`, j * 13 + Math.round(L.x)) > 0.7) continue;
      const sway = (random(`${seed}-s${st}`, j * 3 + Math.round(L.x)) - 0.5) * L.w * 0.8;
      fillV(g, L.v * (1 - depth * 0.5));
      g.fillRect(L.x - L.w / 2 + sway, yy, L.w * (0.5 + 0.5 * random(seed, j + L.x)), 2);
    }
  }
}

// ---------------------------------------------------------------- buildings

/**
 * A row of buildings from x0 to x1 standing on `ground`: heights up to `hmax`, flat roofs, some
 * with steps, aerials or a water tank; walls in `wall`, the lit edge `rim` on the side toward
 * the light; windows lit at random, switching on the beat (`time`). Returns [{x, w, top}] for
 * every building.
 */
export function skyline(g, { x0, x1, ground, hmax, hmin = hmax * 0.35, seed = 'city', wall = 0.12, rim = 0.4, win = 0.85, lit = 0.35, time = 0, cell = 4, tall = 0.25 } = {}) {
  const out = [];
  let x = x0;
  let i = 0;
  const st = Math.floor(time * 0.8);
  while (x < x1) {
    const w = cell * (5 + Math.floor(random(seed, i) * 9));
    const isTall = random(seed, i + 50) < tall;
    const hgt = hmin + (hmax - hmin) * (isTall ? 0.75 + 0.25 * random(seed, i + 60) : random(seed, i + 70) * 0.7);
    const top = ground - hgt;
    fillV(g, wall);
    g.fillRect(x, top, w, hgt);
    // roof furniture
    const r = random(seed, i + 80);
    if (r < 0.25) { g.fillRect(x + w * 0.2, top - cell * 2, w * 0.35, cell * 2); }
    else if (r < 0.4) { fillV(g, wall * 1.2); g.fillRect(x + w * 0.6, top - cell * 5, 1.5, cell * 5); fillV(g, 0.8); g.fillRect(x + w * 0.6 - 1, top - cell * 5 - 1.5, 3, 3); }
    else if (r < 0.5) { g.fillRect(x + w * 0.25, top - cell * 3, w * 0.3, cell * 2.2); g.fillRect(x + w * 0.3, top - cell * 0.8, 1.2, cell * 0.8); }
    // lit edge on the left
    fillV(g, rim);
    g.fillRect(x, top, 1.6, hgt);
    g.fillRect(x, top, w, 1.2);
    // windows on a grid
    const cols = Math.floor((w - cell * 2) / (cell * 2));
    const rows = Math.floor((hgt - cell * 3) / (cell * 2.5));
    for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
      const k = i * 997 + rr * 31 + cc;
      const on = random(`${seed}-w`, k) < lit;
      const flip = random(`${seed}-f`, k * 3 + st) < 0.04;
      if (on !== flip) {
        fillV(g, win * (0.7 + 0.3 * random(seed, k)));
        g.fillRect(x + cell * 1.4 + cc * cell * 2, top + cell * 2 + rr * cell * 2.5, cell * 0.95, cell * 1.3);
      }
    }
    out.push({ x, w, top });
    x += w + (random(seed, i + 90) < 0.3 ? cell * 2 : 0);
    i++;
  }
  return out;
}

// ---------------------------------------------------------------- machines

/**
 * A radio telescope: a dish of diameter `s` on a yoke and a pedestal, standing on `y` at x,
 * turned up by `aim` (radians from vertical, + to the right). The dish's bowl is lit from the
 * upper left, its rim is bright, struts lead to the feed horn, which blinks.
 */
export function dish(g, x, y, s, { aim = -0.5, time = 0, light = 0.85 } = {}) {
  const r = s / 2;
  const hub = [x, y - s * 0.62];
  // pedestal and yoke
  fillV(g, 0.32);
  g.beginPath(); g.moveTo(x - s * 0.17, y); g.lineTo(x - s * 0.07, hub[1] + s * 0.1); g.lineTo(x + s * 0.07, hub[1] + s * 0.1); g.lineTo(x + s * 0.17, y); g.closePath(); g.fill();
  fillV(g, 0.6); g.fillRect(x - s * 0.17, y - 2, s * 0.34, 2);
  fillV(g, 0.5); g.fillRect(x - s * 0.17, y - s * 0.02, 1.5, s * 0.02);
  g.save();
  g.translate(hub[0], hub[1]);
  g.rotate(aim);
  // the bowl: an ellipse seen at an angle, lit at its upper-left inner face
  g.fillStyle = lin(g, -r, -r * 0.4, r, r * 0.3, [[0, light], [0.55, light * 0.62], [1, light * 0.22]]);
  g.beginPath(); g.ellipse(0, -r * 0.18, r, r * 0.42, 0, Math.PI, TAU); g.ellipse(0, -r * 0.18, r, r * 0.2, 0, 0, Math.PI); g.fill();
  // the panels of the surface
  strokeV(g, light * 0.3, 1);
  for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * r * 0.26, -r * 0.18 - Math.sqrt(Math.max(0, 1 - (k * 0.26) ** 2)) * r * 0.42); g.lineTo(k * r * 0.18, -r * 0.18 + r * 0.14); g.stroke(); }
  // rim
  strokeV(g, 1, 2);
  g.beginPath(); g.ellipse(0, -r * 0.18, r, r * 0.42, 0, Math.PI * 1.02, TAU * 0.99); g.stroke();
  // struts and feed
  strokeV(g, 0.6, 1.4);
  g.beginPath(); g.moveTo(-r * 0.75, -r * 0.3); g.lineTo(0, -r * 1.25); g.lineTo(r * 0.75, -r * 0.3); g.moveTo(0, -r * 0.05); g.lineTo(0, -r * 1.25); g.stroke();
  const pulse = Math.floor(time * 1.5) % 2 === 0 ? 1 : 0.45;
  fillV(g, pulse); g.beginPath(); g.arc(0, -r * 1.27, 2.6, 0, TAU); g.fill();
  g.restore();
}

/**
 * A lighthouse standing on `y` at x, `s` tall: a tapering tower with bands, a gallery, the lamp
 * room and a beam that turns (`time`, a turn every `period` s) and sweeps the sky as a cone of
 * light. Returns the lamp's position.
 */
export function lighthouse(g, x, y, s, { time = 0, period = 6, beam = 0.5, reach = 6 } = {}) {
  const top = y - s, wb = s * 0.2, wt = s * 0.12;
  const lamp = [x, top - s * 0.1];
  // the beam: a cone toward the turning direction, foreshortened when it points at us
  const ang = (time / period) * TAU;
  const dir = Math.cos(ang), facing = Math.sin(ang);
  if (beam > 0) {
    const len = s * reach * (0.35 + 0.65 * Math.abs(dir));
    const spread = s * 0.16 + Math.max(0, facing) * s * 0.3;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(lamp[0], lamp[1], lamp[0] + Math.sign(dir || 1) * len, lamp[1]);
    gr.addColorStop(0, grey(beam)); gr.addColorStop(1, grey(0));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(lamp[0], lamp[1] - 2); g.lineTo(lamp[0] + Math.sign(dir || 1) * len, lamp[1] - spread); g.lineTo(lamp[0] + Math.sign(dir || 1) * len, lamp[1] + spread * 0.7); g.lineTo(lamp[0], lamp[1] + 2); g.closePath(); g.fill();
    g.restore();
  }
  // tower with bands, lit on the left
  for (let k = 0; k < 6; k++) {
    const y0 = y - (s * k) / 6, y1 = y - (s * (k + 1)) / 6;
    const w0 = wb + (wt - wb) * (k / 6), w1 = wb + (wt - wb) * ((k + 1) / 6);
    const v = k % 2 ? 0.75 : 0.3;
    g.fillStyle = lin(g, x - w0 / 2, 0, x + w0 / 2, 0, [[0, v], [1, v * 0.35]]);
    g.beginPath(); g.moveTo(x - w0 / 2, y0); g.lineTo(x - w1 / 2, y1); g.lineTo(x + w1 / 2, y1); g.lineTo(x + w0 / 2, y0); g.closePath(); g.fill();
  }
  // gallery, lamp room and cap
  fillV(g, 0.55); g.fillRect(x - wt * 0.85, top - 2, wt * 1.7, 2.5);
  fillV(g, 1); g.fillRect(x - wt * 0.4, top - s * 0.15, wt * 0.8, s * 0.13);
  fillV(g, 0.45);
  g.beginPath(); g.moveTo(x - wt * 0.55, top - s * 0.15); g.lineTo(x, top - s * 0.24); g.lineTo(x + wt * 0.55, top - s * 0.15); g.closePath(); g.fill();
  fillV(g, 0.7); g.fillRect(x - 0.6, top - s * 0.3, 1.2, s * 0.06);
  return lamp;
}

/**
 * A rocket on its pad at x standing on `y`, `s` tall: a lit body with a dark side, fins, a
 * nose cone, a gantry beside it, and a cloud of steam at the base that billows (`time`).
 * `lift` raises it (in px) with a flame under it.
 */
export function rocket(g, x, y, s, { time = 0, lift = 0, steam = 1, seed = 'rocket' } = {}) {
  const w = s * 0.13, by = y - lift;
  // gantry: a lattice tower to the right
  const gx = x + w * 1.9;
  strokeV(g, 0.34, 1.2);
  g.strokeRect(gx, y - s * 0.95, s * 0.09, s * 0.95);
  for (let k = 0; k < 14; k++) { const yy = y - (s * 0.95 * k) / 14; g.beginPath(); g.moveTo(gx, yy); g.lineTo(gx + s * 0.09, yy - s * 0.068); g.stroke(); }
  g.beginPath(); g.moveTo(gx, y - s * 0.7); g.lineTo(x + w * 0.5, y - s * 0.7); g.moveTo(gx, y - s * 0.45); g.lineTo(x + w * 0.5, y - s * 0.45); g.stroke();
  if (lift > 0) {
    // flame: bright core, flickering length (stepped)
    const fl = 0.8 + 0.4 * random(seed, Math.floor(time * 12));
    g.fillStyle = lin(g, 0, by, 0, by + s * 0.35 * fl, [[0, 1], [1, 0]]);
    g.beginPath(); g.moveTo(x - w * 0.42, by); g.quadraticCurveTo(x, by + s * 0.42 * fl, x + w * 0.42, by); g.fill();
  }
  // body, lit from the left
  g.fillStyle = lin(g, x - w / 2, 0, x + w / 2, 0, [[0, 0.95], [0.45, 0.75], [1, 0.2]]);
  g.fillRect(x - w / 2, by - s * 0.78, w, s * 0.72);
  // nose
  g.beginPath(); g.moveTo(x - w / 2, by - s * 0.78); g.quadraticCurveTo(x - w * 0.45, by - s * 0.93, x, by - s); g.quadraticCurveTo(x + w * 0.45, by - s * 0.93, x + w / 2, by - s * 0.78); g.closePath(); g.fill();
  // bands and window
  fillV(g, 0.15); g.fillRect(x - w / 2, by - s * 0.5, w, s * 0.025); g.fillRect(x - w / 2, by - s * 0.25, w, s * 0.02);
  fillV(g, 0.08); g.beginPath(); g.arc(x - w * 0.05, by - s * 0.66, w * 0.18, 0, TAU); g.fill();
  // fins
  fillV(g, 0.55);
  g.beginPath(); g.moveTo(x - w / 2, by - s * 0.2); g.lineTo(x - w * 1.15, by - s * 0.02); g.lineTo(x - w / 2, by - s * 0.06); g.fill();
  fillV(g, 0.25);
  g.beginPath(); g.moveTo(x + w / 2, by - s * 0.2); g.lineTo(x + w * 1.15, by - s * 0.02); g.lineTo(x + w / 2, by - s * 0.06); g.fill();
  // steam: puffs around the base that grow and drift (stepped)
  if (steam > 0) {
    const st = Math.floor(time * 8);
    for (let k = 0; k < 16; k++) {
      const side = k % 2 ? 1 : -1;
      const age = ((time * 0.35 + random(seed, k)) % 1);
      const px = x + side * (w * 0.8 + age * s * 0.55 * (0.6 + 0.6 * random(seed, k + 20))) + (random(`${seed}-${st}`, k) - 0.5) * 2;
      const py = y - s * 0.03 - age * s * 0.12 * random(seed, k + 40);
      const pr = s * (0.04 + 0.1 * age) * (0.7 + 0.5 * random(seed, k + 60));
      g.fillStyle = rad(g, px - pr * 0.3, py - pr * 0.3, 0, pr, [[0, 0.75 * steam * (1 - age * 0.6)], [1, 0.1 * steam]]);
      g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    }
  }
  return { x: x - w * 1.2, y: by - s, w: w * 2.4 + s * 0.09 + w, h: s };
}

// ---------------------------------------------------------------- people and things

/**
 * A person standing or walking on `y` at x, `s` tall, as a silhouette lit along one side:
 * `phase` (0..1) drives a walking stride (0 = standing), `dir` 1 faces right. `v` is the
 * silhouette's light, `rim` the edge toward the light.
 */
export function person(g, x, y, s, { phase = 0, dir = 1, v = 0.55, rim = 0.95, coat = false } = {}) {
  const head = s * 0.12, sh = y - s * 0.8, hip = y - s * 0.47;
  const sw = Math.sin(phase * TAU) * (phase ? 1 : 0);
  g.save();
  g.translate(x, 0); g.scale(dir, 1);
  fillV(g, v); strokeV(g, v, s * 0.085); g.lineCap = 'round';
  // legs
  const legs = [sw, -sw];
  for (const L of legs) {
    g.beginPath(); g.moveTo(0, hip); g.lineTo(L * s * 0.14, y - s * 0.22); g.lineTo(L * s * 0.2 + (L < 0 ? -s * 0.02 : 0), y - 1); g.stroke();
  }
  // body (a coat flares)
  g.beginPath();
  g.moveTo(-s * 0.1, sh); g.lineTo(s * 0.1, sh);
  g.lineTo(s * (coat ? 0.14 : 0.08), hip + (coat ? s * 0.18 : 0)); g.lineTo(-s * (coat ? 0.14 : 0.08), hip + (coat ? s * 0.18 : 0));
  g.closePath(); g.fill();
  // arms
  g.lineWidth = s * 0.07;
  g.beginPath(); g.moveTo(s * 0.06, sh + s * 0.03); g.lineTo(s * 0.06 - sw * s * 0.12, hip); g.stroke();
  g.beginPath(); g.moveTo(-s * 0.06, sh + s * 0.03); g.lineTo(-s * 0.06 + sw * s * 0.12, hip); g.stroke();
  // head
  g.beginPath(); g.arc(s * 0.01, sh - head * 1.05, head, 0, TAU); g.fill();
  // rim light on the front
  strokeV(g, rim, Math.max(1, s * 0.03));
  g.beginPath(); g.arc(s * 0.01, sh - head * 1.05, head, -1.2, 1.0); g.stroke();
  g.beginPath(); g.moveTo(s * 0.1, sh); g.lineTo(s * 0.08, hip); g.stroke();
  g.restore();
}

/**
 * A train of `cars` carriages running on `y` from x (its nose, pointing right), each `len`
 * long and `h` tall, with lit windows and a headlight.
 */
export function train(g, x, y, { cars = 4, len = 60, h = 14, v = 0.35, win = 0.95, gap = 3 } = {}) {
  for (let k = 0; k < cars; k++) {
    const cx = x - (k + 1) * (len + gap);
    fillV(g, v);
    g.beginPath();
    if (k === 0) { g.moveTo(cx, y - h); g.lineTo(cx + len - h * 0.6, y - h); g.quadraticCurveTo(cx + len, y - h, cx + len, y - h * 0.3); g.lineTo(cx + len, y); g.lineTo(cx, y); }
    else g.rect(cx, y - h, len, h);
    g.fill();
    fillV(g, v * 1.8); g.fillRect(cx, y - h, len - (k === 0 ? h * 0.6 : 0), 1.2);
    fillV(g, win);
    const n = Math.floor(len / 9);
    for (let i = 0; i < n; i++) g.fillRect(cx + 3 + i * 9, y - h * 0.75, 5, h * 0.32);
  }
  fillV(g, 1); g.fillRect(x - 3, y - h * 0.4, 3, 3);
}

/** A small boat at (x, y) on the water line, `s` long, with a cabin light and a mast lamp. */
export function boat(g, x, y, s, { v = 0.45, dir = 1 } = {}) {
  g.save(); g.translate(x, y); g.scale(dir, 1);
  fillV(g, v);
  g.beginPath(); g.moveTo(-s / 2, -s * 0.12); g.lineTo(s / 2, -s * 0.16); g.lineTo(s * 0.38, 0); g.lineTo(-s * 0.42, 0); g.closePath(); g.fill();
  fillV(g, v * 0.8); g.fillRect(-s * 0.18, -s * 0.32, s * 0.3, s * 0.18);
  fillV(g, 0.95); g.fillRect(-s * 0.12, -s * 0.27, s * 0.07, s * 0.06); g.fillRect(s * 0.0, -s * 0.27, s * 0.07, s * 0.06);
  fillV(g, v); g.fillRect(-s * 0.02, -s * 0.62, 1.2, s * 0.32);
  fillV(g, 1); g.fillRect(-s * 0.02 - 1, -s * 0.64, 3, 3);
  g.restore();
}

/** A tree on `y` at x, `s` tall: a trunk and a rounded crown lit from the upper left. */
export function tree(g, x, y, s, { seed = 'tree', v = 0.5 } = {}) {
  fillV(g, v * 0.5); g.fillRect(x - s * 0.04, y - s * 0.4, s * 0.08, s * 0.4);
  for (let k = 0; k < 7; k++) {
    const a = random(seed, k) * TAU, d = s * 0.16 * random(seed, k + 9);
    const cx = x + Math.cos(a) * d, cy = y - s * 0.62 + Math.sin(a) * d * 0.8;
    const r = s * (0.16 + 0.1 * random(seed, k + 19));
    g.fillStyle = rad(g, cx - r * 0.4, cy - r * 0.4, 0, r * 1.2, [[0, v * 1.4], [1, v * 0.4]]);
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  }
}

// ---------------------------------------------------------------- sprites

/**
 * Line art made of characters, for things too small for a picture to carry (people, vehicles,
 * houses): draw them with ascii.js `sprite()`. Each is a list of lines; spaces are transparent.
 * All are drawn facing right; `sprite(…, {flip: true})` mirrors them.
 */
export const SPRITES = {
  /** A person: standing, two steps of a walk (alternate them on the beat), waving. */
  person: [" o", "/|\\", "/ \\"],
  walk1: [" o", "/|\\", " |\\"],
  walk2: [" o", "(|\\", "/ >"],
  wave: [" o/", "/|", "/ \\"],
  /** A person at a desk with a terminal. */
  desk: ["        .-----.", "  o     |>_   |", " /|\\_   '-----'", " / \\ |===|=====|"],
  house: ["   /\\", "  /  \\", " /____\\", " |[]  |", " |__[]|"],
  tree: ["  .:%%:.", " :%%%%%%:", "  ':%%:'", "    ||"],
  pine: ["  ^", " /:\\", "/:::\\", " /:\\", "/:::\\", "  |"],
  car: ["  ____", " /|_||\\`.__", "(   _    _\\", "='-(_)--(_)'"],
  /** A locomotive (nose to the right) and a carriage, to chain behind it. */
  loco: [" ___________", "|[] [] []  \\__", "|_____________>", "  O  O    O  O"],
  carriage: [" ____________", "|[] [] [] [] |", "|____________|", "  O  O  O  O"],
  boat: ["    |\\", "    | \\", " ___|__\\_", " \\_o_o__/"],
  rocket: ["   /\\", "  /  \\", "  |()|", "  |  |", " /|  |\\", "/_|__|_\\", "  /\\/\\"],
  dish: ["   ._.-~~-._", " .'    |    '.", "/      |      \\", "'.____.:.____.'", "      /|\\", "     / | \\", "    /__|__\\"],
  terminal: [" .------------.", " | >_         |", " |            |", " '------------'", "   _|______|_", "  [__________]"],
  factory: ["        ( )  ( )", "         ||   ||", " /\\/\\/\\  ||   ||", "|[] []|__||___||_", "|[] []|[]  []  []|", "|_____|__________|"],
};
