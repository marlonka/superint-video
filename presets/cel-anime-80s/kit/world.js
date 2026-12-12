/**
 * The painted places of cel-anime-80s. Backgrounds of the era were painted once in poster colour
 * and the cels slid over them: soft airbrushed skies, clouds lit from below, crisp buildings
 * with hundreds of lit windows, dry-brush highlights on edges. Here each place is painted once
 * per size into a plate (see plate() in cel.js), its light into the emissive twin so windows,
 * signs and the sun bloom on film. Painters take (g, e, R): the colour context, the light
 * context and a seeded generator; sizes are px of the plate.
 */
import { airbrush, vgrad, brushwork, rgba, mix, clamp, lerp, TAU, path, poly, cel, stroke } from './cel.js';

/** The light of a place: sky gradient, clouds, the three depths of buildings, their window light. */
export const MOODS = {
  dusk: {
    sky: [[0, '#1a1142'], [0.28, '#3b1d69'], [0.52, '#93347a'], [0.7, '#f0645e'], [0.84, '#ffa66e'], [1, '#ffe0a0']],
    cloud: ['#4a2370', '#7e3478'], lit: '#ff8f76', rim: '#ffd793', haze: '#ff9a6a',
    build: ['#8a4486', '#562a70', '#2e1849'], edge: '#ffb27a', win: [0.18, 0.3, 0.38], stars: 26,
  },
  night: {
    sky: [[0, '#05061a'], [0.4, '#111240'], [0.78, '#2a2163'], [1, '#55357a']],
    cloud: ['#15153d', '#262257'], lit: '#3f3478', rim: '#7c5cae', haze: '#5c357f',
    build: ['#2f2a5c', '#1d1942', '#110f2c'], edge: '#ff5aa8', win: [0.3, 0.45, 0.55], stars: 190,
  },
};
const WINDOWS = ['#ffc761', '#ffc761', '#ffe1a0', '#ffb24e', '#a8ecff', '#ff9ec8'];

// ---------------------------------------------------------------- sky

/**
 * A sky down to the horizon at `hy` px: the gradient, stars, the sun (optional {x, y, r}) and
 * banks of stratus lit from below.
 */
export function paintSky(g, e, R, w, h, mood = 'dusk', { hy = h * 0.8, sun = null, banks = 7, band = [0.18, 0.66], scale = 1 } = {}) {
  const M = MOODS[mood];
  vgrad(g, 0, 0, w, hy, M.sky);
  g.fillStyle = M.sky[M.sky.length - 1][1]; g.fillRect(0, hy - 1, w, h - hy + 1);
  // stars, the brightest with a cross
  for (let i = 0; i < M.stars; i++) {
    const x = R() * w, y = R() ** 1.6 * hy * 0.7, r = (0.6 + R() * 1.4) * scale, a = (1 - y / (hy * 0.75)) * (0.4 + R() * 0.6);
    g.fillStyle = rgba('#fff6e0', a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    e.fillStyle = rgba('#fff6e0', a * 0.6); e.beginPath(); e.arc(x, y, r * 2, 0, TAU); e.fill();
  }
  // a haze of light along the horizon
  airbrush(g, w * 0.5, hy, w * 0.75, hy * 0.28, M.haze, 0.35);
  if (sun) {
    airbrush(g, sun.x, sun.y, sun.r * 5, sun.r * 3.2, '#ffb36e', 0.45);
    airbrush(g, sun.x, sun.y, sun.r * 2.2, sun.r * 2.2, '#ffe2a0', 0.7, 0.2);
    g.fillStyle = '#fff1c8'; g.beginPath(); g.arc(sun.x, sun.y, sun.r, 0, TAU); g.fill();
    airbrush(e, sun.x, sun.y, sun.r * 2.6, sun.r * 2.6, '#ffd38a', 0.9, 0.3);
    airbrush(e, sun.x, sun.y, sun.r * 7, sun.r * 3, '#ff8a4a', 0.35);
  }
  // cloud banks: high ones thin and dark, low ones bigger, warmer and lit
  for (let i = 0; i < banks; i++) {
    const v = (i + R() * 0.6) / banks, by = lerp(band[0], band[1], v) * hy;
    const L = w * (0.16 + R() * 0.3), cx = ((i * 0.37 + R() * 0.3) % 1) * w * 1.1 - w * 0.05, r = (10 + R() * 24) * scale * (0.5 + v * 1.1);
    cloudBank(g, e, R, cx, by, L, r, M, v, scale, sun ? sun.x : null);
  }
  // high streaks of cirrus catching the last light
  for (let i = 0; i < 5; i++) {
    const y = (0.08 + R() * 0.22) * hy, x = R() * w, L = w * (0.2 + R() * 0.3);
    g.save(); g.translate(x, y); g.rotate(-0.03 + R() * 0.06);
    const gr = g.createLinearGradient(-L / 2, 0, L / 2, 0);
    gr.addColorStop(0, rgba(M.lit, 0)); gr.addColorStop(0.5, rgba(M.lit, 0.35)); gr.addColorStop(1, rgba(M.lit, 0));
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, L / 2, (2 + R() * 3) * scale, 0, 0, TAU); g.fill();
    g.restore();
  }
}

/**
 * A bank of cloud: puffs of very different sizes heaped along a line with a ragged, nearly flat
 * base, dark above and lit from below, a bright rim on the base nearest the sun (`sx`).
 */
function cloudBank(g, e, R, cx, by, L, r, M, v, scale, sx = null) {
  const C = new Path2D();
  let x = cx - L / 2;
  const puffs = [];
  while (x < cx + L / 2) {
    const u = (x - (cx - L / 2)) / L, k = Math.sin(Math.PI * clamp(u)) ** 0.7;
    const rr = r * (0.25 + 1.05 * k * (0.35 + R() * 0.75));
    puffs.push([x, by - rr * (0.35 + R() * 0.3), rr]);
    if (R() < 0.35 && rr > r * 0.5) puffs.push([x + rr * (R() - 0.5), by - rr * (1.1 + R() * 0.4), rr * (0.45 + R() * 0.3)]);
    x += rr * (0.55 + R() * 0.5);
  }
  for (const [px, py, pr] of puffs) { C.moveTo(px + pr, py); C.arc(px, py, pr, 0, TAU); }
  // a ragged base: a gentle wave rather than a ruler
  const base = new Path2D();
  base.moveTo(cx - L, by - r * 6);
  base.lineTo(cx + L, by - r * 6);
  for (let i = 0; i <= 24; i++) { const xx = cx + L - (i / 24) * L * 2; base.lineTo(xx, by + r * 0.08 + Math.sin(i * 1.7 + v * 9) * r * 0.08); }
  base.closePath();
  const shade = mix(M.cloud[0], M.cloud[1], v), lit = mix(M.lit, M.rim, v * 0.45);
  // painted on a layer of its own: a crisp lit base, the body airbrushed away into the sky above
  const top = Math.min(...puffs.map(p => p[1] - p[2])), hgt = by - top;
  const lay = document.createElement('canvas');
  lay.width = Math.ceil(L * 1.3); lay.height = Math.ceil(hgt + r * 1.2);
  const q = lay.getContext('2d'), ox = cx - L * 0.65, oy = top - r * 0.2;
  q.translate(-ox, -oy);
  q.save(); q.clip(base); q.clip(C);
  q.fillStyle = M.rim; q.fillRect(cx - L, by - r * 6 - hgt, L * 2, r * 7 + hgt);
  q.translate(0, -r * 0.1); q.fillStyle = lit; q.fill(C);
  q.translate(0, -r * 0.26); q.fillStyle = shade; q.fill(C);
  q.restore();
  q.globalCompositeOperation = 'destination-in';
  const fade = q.createLinearGradient(0, top, 0, by);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.45, 'rgba(0,0,0,0.75)'); fade.addColorStop(0.75, 'rgba(0,0,0,1)');
  q.fillStyle = fade; q.fillRect(ox, oy, lay.width, lay.height);
  g.drawImage(lay, ox, oy);
  if (sx !== null) {
    // the rim burns nearest the sun
    const d = Math.abs(cx - sx) / (L * 1.5);
    airbrush(e, clamp(sx, cx - L / 2, cx + L / 2), by, L * 0.35, r * 0.25, M.rim, 0.55 * clamp(1 - d));
  }
  airbrush(e, cx, by, L * 0.45, r * 0.3, M.lit, 0.18 * v);
}

// ---------------------------------------------------------------- buildings

/**
 * A row of buildings standing on `base` from x0 to x1: heights in [h0, h1], widths in [w0, w1],
 * flat colour `col` with a lit edge on the side the light comes from (`side` -1 left, 1 right),
 * window grids of `cell` px lit with probability `lit`. Returns the tops of the tallest roofs
 * ([x, y], for blinking lights).
 */
export function paintBuildings(g, e, R, x0, x1, base, { h0 = 80, h1 = 300, w0 = 40, w1 = 140, col = '#2e1849', edge = '#ffb27a', side = -1, cell = 7, lit = 0.3, haze = null, detail = 1, edgeA = 0.55 } = {}) {
  const tops = [];
  let x = x0 - R() * w1;
  while (x < x1) {
    const bw = w0 + R() * (w1 - w0), bh = h0 + (R() ** 1.3) * (h1 - h0), top = base - bh;
    const tone = mix(col, R() < 0.5 ? '#000000' : '#ffffff', 0.05 * R());
    g.fillStyle = tone; g.fillRect(x, top, bw, bh + 2);
    // a setback crown on some
    let crown = top;
    if (R() < 0.45 * detail && bw > w0 * 1.4) {
      const cw = bw * (0.4 + R() * 0.35), ch = (8 + R() * 30) * (cell / 7), cx = x + (bw - cw) * (0.2 + R() * 0.6);
      g.fillRect(cx, top - ch, cw, ch + 1); crown = top - ch;
      if (R() < .6) {
        const mast = (14 + R()*40)*cell/7, arm = (2 + R()*3)*cell/7;
        crown = top-ch-mast;
        const mx = cx + cw*.45;
        g.fillRect(mx,crown,Math.max(1.5,cell*.25),mast+1);
        for (const q of [.34,.58,.76]) g.fillRect(mx-arm,crown+mast*q,2*arm,Math.max(1,.15*cell));
      }
    } else if (R() < 0.4 * detail) {
      // a water tank or a sign frame on the roof
      const tw = cell * (2 + R() * 2), th = cell * (2 + R() * 1.5), tx = x + R() * (bw - tw);
      g.fillRect(tx, top - th, tw, th); g.fillRect(tx + tw * 0.1, top - th * 1.2, tw * 0.8, th * 0.25);
    }
    if (bh > (h1 - h0) * 0.55 + h0) tops.push([x + bw / 2, crown]);
    // the lit edge
    g.fillStyle = rgba(edge, edgeA);
    const ew = Math.max(1.5, bw * 0.06);
    g.fillRect(side < 0 ? x : x + bw - ew, top, ew, bh);
    g.fillStyle = rgba(edge, edgeA * 0.6); g.fillRect(x, top, bw, Math.max(1, cell * 0.2));
    // Side plane and two service floors put depth into the silhouette.
    const inset = Math.min(bw*.2,cell*3.1);
    g.fillStyle = rgba('#140c2e',.36);
    g.fillRect(side < 0 ? x+bw-inset : x, top, inset,bh);
    if(detail>.5 && bw>4*cell) {
      for (const y of [top+bh*.12,top+bh*.59]) {
        g.fillRect(x,y,bw,.61*cell);
        g.fillStyle = rgba(edge,.34); g.fillRect(x,y,bw,.18*cell);
        g.fillStyle = rgba('#140c2e',.36);
      }
    }
    // windows: floors lit in runs
    const cw = cell, chh = cell * 1.35, gx = Math.max(1, cell * 0.55), gy = Math.max(1, cell * 0.5);
    const cols = Math.floor((bw - gx * 2) / (cw + gx)), rows = Math.floor((bh - gy * 3) / (chh + gy));
    const ox = x + (bw - cols * (cw + gx) + gx) / 2;
    const style = R();
    for (let r = 0; r < rows; r++) {
      let run = R() < lit;
      for (let c = 0; c < cols; c++) {
        if (R() < 0.22) run = R() < lit * 1.1;
        const wx = ox + c * (cw + gx), wy = top + gy * 2 + r * (chh + gy);
        if (run) {
          const wc = WINDOWS[Math.floor(R() * WINDOWS.length)], a = 0.55 + R() * 0.45;
          g.fillStyle = mix(wc, tone, 0.15); g.globalAlpha = a; g.fillRect(wx, wy, cw, style < 0.3 ? chh * 0.55 : chh); g.globalAlpha = 1;
          e.fillStyle = rgba(wc, a * 0.9); e.fillRect(wx - 0.5, wy - 0.5, cw + 1, chh + 1);
        } else {
          g.fillStyle = rgba('#000000', 0.12); g.fillRect(wx, wy, cw, chh);
        }
      }
    }
    x += bw + (R() < 0.3 ? R() * cell * 2 : -R() * cell);
  }
  if (haze) { const gr = g.createLinearGradient(0, base - h1, 0, base); gr.addColorStop(0, rgba(haze, 0)); gr.addColorStop(1, rgba(haze, 0.45)); g.fillStyle = gr; g.fillRect(x0, base - h1 - 80, x1 - x0, h1 + 82); }
  return tops;
}

/** A whole skyline in three depths in front of a sky: far (hazy), mid, near. Returns the tall tops. */
export function paintSkyline(g, e, R, w, base, mood = 'dusk', { scale = 1, side = -1, far = 1, height = 1 } = {}) {
  const M = MOODS[mood], k = scale;
  const tops = [];
  paintBuildings(g, e, R, 0, w, base, { h0: 40 * k * height, h1: 260 * k * height, w0: 30 * k, w1: 90 * k, col: M.build[0], edge: M.edge, side, cell: 3.2 * k, lit: M.win[0], haze: M.haze, detail: 0.6 * far, edgeA: 0.35 });
  tops.push(...paintBuildings(g, e, R, 0, w, base + 6 * k, { h0: 30 * k * height, h1: 200 * k * height, w0: 40 * k, w1: 120 * k, col: M.build[1], edge: M.edge, side, cell: 4.4 * k, lit: M.win[1], detail: 0.9, edgeA: 0.45 }));
  tops.push(...paintBuildings(g, e, R, 0, w, base + 14 * k, { h0: 14 * k * height, h1: 120 * k * height, w0: 60 * k, w1: 170 * k, col: M.build[2], edge: M.edge, side, cell: 6 * k, lit: M.win[2], detail: 1, edgeA: 0.5 }));
  // below: the city at street level, roofs and lit windows packed down to the plate's edge
  const below = g.canvas.height - base - 12 * k;
  if (below > 0) {
    g.fillStyle = mix(M.build[2], '#000000', 0.2); g.fillRect(0, base + 12 * k, w, below + 2);
    paintBuildings(g, e, R, 0, w, g.canvas.height + 4, { h0: below * 0.5, h1: below * 0.95, w0: 50 * k, w1: 160 * k, col: mix(M.build[2], '#000000', 0.1), edge: M.edge, side, cell: 6.5 * k, lit: M.win[2] * 1.1, detail: 0.4, edgeA: 0.3 });
  }
  return tops;
}

// ---------------------------------------------------------------- a rooftop

/**
 * A rooftop the camera stands on: the roof running away to a parapet with a railing at `ry`,
 * a water tank on legs at `tank` (x px, or null), an antenna mast at `mast` (x, or null), lit
 * from the side of the sun. Colour from the mood. Returns the mast top (for its blinking light).
 */
export function paintRooftop(g, e, R, w, h, mood = 'dusk', { ry = h * 0.72, scale = 1, side = -1, tank = null, mast = null } = {}) {
  const k = scale, night = mood === 'night';
  const wall = night ? '#1c1638' : '#3a2050', wallLit = night ? '#3a2c66' : '#c0587a', top = night ? '#4a3a7a' : '#ff9a78';
  const floor = night ? '#141029' : '#2a1640', floorLit = night ? '#2a2252' : '#6a2f62';
  // the roof floor with a sheen of sky near the parapet
  vgrad(g, 0, ry, w, h - ry, [[0, floorLit], [0.35, floor], [1, mix(floor, '#000000', 0.25)]]);
  // tar seams running toward the vanishing point
  g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 2 * k;
  for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(w / 2 + i * w * 0.07, ry + 8 * k); g.lineTo(w / 2 + i * w * 0.42, h); g.stroke(); }
  for (const t of [0.18, 0.42, 0.75]) { const y = ry + (h - ry) * t; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // the parapet: a low wall, its top lit
  const ph = 26 * k;
  g.fillStyle = wall; g.fillRect(0, ry - ph, w, ph + 2);
  g.fillStyle = wallLit; g.fillRect(0, ry - ph, w, 5 * k);
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(0, ry - 2 * k, w, 4 * k);
  // the railing: posts, a top rail and a middle rail
  const rh = 62 * k, gap = 64 * k, rail = night ? '#2c2450' : '#4a2a5e';
  g.fillStyle = rail;
  for (let x = (R() * gap) % gap; x < w; x += gap) g.fillRect(x, ry - ph - rh, 4 * k, rh);
  g.fillRect(0, ry - ph - rh, w, 6 * k); g.fillRect(0, ry - ph - rh * 0.5, w, 3.5 * k);
  g.fillStyle = top; g.fillRect(0, ry - ph - rh, w, 2.2 * k);
  // the water tank on its legs
  if (tank !== null) {
    const tw = 150 * k, th = 170 * k, tx = tank - tw / 2, ty = ry - ph - 60 * k - th;
    g.fillStyle = night ? '#120e26' : '#26143a';
    for (const lx of [0.12, 0.5, 0.88]) g.fillRect(tx + tw * lx - 4 * k, ty + th - 4, 8 * k, 60 * k + ph + 8);
    g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(tx + tw * 0.12, ty + th + 6); g.lineTo(tx + tw * 0.88, ty + th + 52 * k); g.moveTo(tx + tw * 0.88, ty + th + 6); g.lineTo(tx + tw * 0.12, ty + th + 52 * k); g.stroke(); g.restore();
    const body = path([[tx, ty + 18 * k], [tx + tw / 2, ty + 4 * k], [tx + tw, ty + 18 * k], [tx + tw, ty + th, 1], [tx, ty + th, 1]], true, 0.8);
    cel(g, body, { f: night ? '#2a2252' : '#5a2a68', s: night ? '#17122f' : '#341a4c', so: [side * 34 * k, 0], l: night ? '#0f0b22' : '#24102e', lw: 2.4 * k });
    g.fillStyle = rgba(night ? '#ff5aa8' : '#ffb27a', 0.75);
    g.fillRect(side < 0 ? tx + 2 * k : tx + tw - 7 * k, ty + 16 * k, 5 * k, th - 18 * k);
    for (const b of [0.32, 0.62, 0.9]) { g.fillStyle = rgba('#000000', 0.3); g.fillRect(tx, ty + th * b, tw, 3 * k); }
    // a ladder up its side
    g.strokeStyle = night ? '#120e26' : '#26143a'; g.lineWidth = 2.5 * k;
    const lx = side < 0 ? tx + tw * 0.75 : tx + tw * 0.2;
    g.beginPath(); g.moveTo(lx, ty + 10 * k); g.lineTo(lx, ry - ph); g.moveTo(lx + 16 * k, ty + 10 * k); g.lineTo(lx + 16 * k, ry - ph);
    for (let y = ty + 20 * k; y < ry - ph; y += 14 * k) { g.moveTo(lx, y); g.lineTo(lx + 16 * k, y); }
    g.stroke();
  }
  let mtop = null;
  if (mast !== null) {
    const mh = 420 * k, mb = ry - ph;
    g.strokeStyle = night ? '#120e26' : '#24102e'; g.lineWidth = 5 * k;
    g.beginPath(); g.moveTo(mast, mb); g.lineTo(mast, mb - mh); g.stroke();
    g.lineWidth = 2.5 * k;
    for (let i = 1; i <= 5; i++) { const y = mb - mh * (0.2 + i * 0.14), L = (60 - i * 8) * k; g.beginPath(); g.moveTo(mast - L, y); g.lineTo(mast + L, y); g.stroke(); g.beginPath(); g.moveTo(mast - L, y); g.lineTo(mast, y + 22 * k); g.lineTo(mast + L, y); g.stroke(); }
    mtop = [mast, mb - mh];
  }
  brushwork(g, 0, ry - ph - rh, w, h - ry + ph + rh, { seed: 'roof', n: 500, len: 50 * k, alpha: 0.05 });
  return { mast: mtop };
}

// ---------------------------------------------------------------- bokeh

/** City lights out of focus: soft discs with a brighter rim, as a long lens saw them at night. */
export function paintBokeh(g, e, R, x0, y0, w, h, { n = 40, r = [14, 60], cols = ['#ffc761', '#ff6fa8', '#7fd8ff', '#ffe1a0'], alpha = 0.5 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w, y = y0 + R() * h, rr = r[0] + R() ** 2 * (r[1] - r[0]), c = cols[Math.floor(R() * cols.length)], a = alpha * (0.4 + R() * 0.6);
    g.fillStyle = rgba(c, a * 0.5); g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
    g.strokeStyle = rgba(c, a * 0.7); g.lineWidth = Math.max(1, rr * 0.08); g.stroke();
    e.fillStyle = rgba(c, a * 0.6); e.beginPath(); e.arc(x, y, rr, 0, TAU); e.fill();
  }
}

// ---------------------------------------------------------------- a street, side on

/**
 * A row of shops seen side on, for a walk: a shop per `shopW` px (or random widths), its window
 * lit from inside with the goods in silhouette, glass glints, a striped awning, the window's
 * light thrown on the pavement as a hard-edged pool; upper floors with lit and dark windows;
 * power poles against the walls with wires sagging from pole to pole. `base` is the pavement
 * line in px of the plate, `scale` px per unit where a storey is 150 units. Returns the shops
 * as [x, w, top, groundTop].
 */
export function paintStreetSide(g, e, R, w, h, { base = h * 0.78, scale = 1, mood = 'dusk', shopW = null, x0 = 0, floors = [1, 3], wires = true } = {}) {
  const k = scale, night = mood === 'night', S = 150 * k;
  const ink = '#0a0718';
  const facades = night ? ['#2c2353', '#3a2150', '#203054', '#3e2448', '#263450'] : ['#7a3f6e', '#5c3a78', '#8a4a5e', '#4e3f7a', '#6e2f5e'];
  // a shop's light: top and bottom of the window
  const glows = night
    ? [['#ffd28c', '#e2744c'], ['#ffc6a6', '#cf5a7c'], ['#c4f2ff', '#3f94c4'], ['#ffe6ac', '#c47c40']]
    : [['#ffe8bc', '#f0a070'], ['#ffd8e2', '#e08aa8'], ['#dcf6ff', '#7ac0dc'], ['#fff0c8', '#e0b070']];
  const awnings = night ? [['#e8507e', '#f2e0c4'], ['#2fa8aa', '#f2e0c4'], ['#ec9a30', '#6a2242'], ['#7a4ad0', '#f2e0c4']] : [['#ff6f91', '#fff1d6'], ['#3fc6c8', '#fff1d6'], ['#ffb23f', '#7a2a4a']];
  const shops = [];
  let x = shopW ? x0 : -R() * 80 * k;
  // the ground floor is a shop 1.25 storeys tall: window and door, an awning, a fascia for a sign
  const gTop = base - 1.25 * S;
  const spill = [];
  while (x < w) {
    const bw = shopW ? lerp(shopW[0], shopW[1], R()) : (300 + R() * 260) * k;
    const up = floors[0] + Math.floor(R() * (floors[1] - floors[0] + 1));
    const top = gTop - up * S - 0.25 * S;
    const col = facades[Math.floor(R() * facades.length)];
    const deep = mix(col, ink, 0.5);
    // the facade: darker as it rises out of the shop light; the cornice; a pilaster in shadow
    vgrad(g, x, top, bw, base - top + 1, [[0, mix(col, ink, 0.3)], [0.65, col], [1, mix(col, '#ff9a7a', night ? 0.1 : 0.22)]]);
    g.fillStyle = mix(col, '#ffd8b0', night ? 0.2 : 0.4); g.fillRect(x, top, bw, 0.05 * S);
    g.fillStyle = rgba('#000000', 0.32); g.fillRect(x, top + 0.05 * S, bw, 0.035 * S);
    g.fillStyle = deep; g.fillRect(x + bw - 0.09 * S, top, 0.09 * S, base - top);
    g.fillStyle = rgba('#ff8ac0', night ? 0.25 : 0.35); g.fillRect(x + bw - 0.09 * S, gTop, 0.014 * S, base - gTop);
    // upper floors: most windows dark, some lit behind blinds or curtains; air conditioners
    for (let f = 0; f < up; f++) {
      const fy = gTop - (f + 1) * S, wy = fy + 0.22 * S, wh = 0.56 * S;
      const nwin = Math.max(1, Math.round(bw / (0.85 * S)));
      for (let i = 0; i < nwin; i++) {
        const cw = (bw - 0.09 * S) / nwin, ww = cw * 0.56, wx = x + i * cw + (cw - ww) / 2, lit = R() < (night ? 0.42 : 0.4);
        g.fillStyle = deep; g.fillRect(wx - 0.035 * S, wy - 0.035 * S, ww + 0.07 * S, wh + 0.07 * S);
        if (lit) {
          const [a, b] = R() < 0.8 ? ['#ffd690', '#f0965a'] : ['#bfe6ff', '#5a8ed8'];
          vgrad(g, wx, wy, ww, wh, [[0, a], [1, b]]);
          e.fillStyle = rgba(a, 0.5); e.fillRect(wx, wy, ww, wh);
          const sil = mix(b, '#2a0e30', 0.5);
          const kind = R();
          if (kind < 0.4) { g.fillStyle = rgba(sil, 0.55); for (let j = 0; j < 8; j++) g.fillRect(wx, wy + (j + 0.5) * wh / 8, ww, 0.022 * S); }
          else if (kind < 0.75) { g.fillStyle = sil; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + ww * 0.3, wy); g.quadraticCurveTo(wx + ww * 0.12, wy + wh * 0.5, wx + ww * 0.2, wy + wh); g.lineTo(wx, wy + wh); g.fill(); g.beginPath(); g.moveTo(wx + ww, wy); g.lineTo(wx + ww * 0.7, wy); g.quadraticCurveTo(wx + ww * 0.88, wy + wh * 0.5, wx + ww * 0.8, wy + wh); g.lineTo(wx + ww, wy + wh); g.fill(); }
          if (R() < 0.3) { g.fillStyle = rgba(sil, 0.8); const px = wx + ww * (0.35 + R() * 0.3); g.beginPath(); g.ellipse(px, wy + wh * 0.5, 0.06 * S, 0.075 * S, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(px, wy + wh + 0.02 * S, 0.15 * S, 0.22 * S, 0, Math.PI, TAU); g.fill(); }
        } else {
          vgrad(g, wx, wy, ww, wh, [[0, night ? '#0f0c28' : mix(col, ink, 0.6)], [1, night ? '#241e4a' : mix(col, ink, 0.35)]]);
          g.fillStyle = rgba('#b8a8ff', 0.1); g.beginPath(); g.moveTo(wx + ww * 0.25, wy); g.lineTo(wx + ww * 0.5, wy); g.lineTo(wx + ww * 0.15, wy + wh); g.lineTo(wx, wy + wh); g.lineTo(wx, wy + wh * 0.7); g.fill();
        }
        g.fillStyle = deep; g.fillRect(wx + ww / 2 - 0.012 * S, wy, 0.024 * S, wh);
        g.fillStyle = mix(col, '#ffd8b0', 0.22); g.fillRect(wx - 0.05 * S, wy + wh + 0.035 * S, ww + 0.1 * S, 0.025 * S);
        g.fillStyle = rgba('#000000', 0.3); g.fillRect(wx - 0.05 * S, wy + wh + 0.06 * S, ww + 0.1 * S, 0.035 * S);
      }
      if (R() < 0.45) {
        const ax = x + bw * (0.08 + R() * 0.55), ay = wy + wh * 0.74, aw = 0.38 * S, ah = 0.24 * S;
        g.fillStyle = night ? '#5e587e' : '#c8c0d0'; g.fillRect(ax, ay, aw, ah);
        g.fillStyle = night ? '#403a60' : '#8a809a'; g.fillRect(ax + aw * 0.7, ay, aw * 0.3, ah); g.fillRect(ax, ay + ah * 0.84, aw, ah * 0.16);
        g.fillStyle = rgba('#ff8ac0', night ? 0.25 : 0); g.fillRect(ax, ay + ah * 0.8, aw * 0.7, ah * 0.04);
        g.strokeStyle = night ? '#363052' : '#6a607a'; g.lineWidth = 0.014 * S; g.beginPath(); g.arc(ax + 0.2 * S, ay + 0.11 * S, 0.075 * S, 0, TAU); g.stroke();
        g.fillStyle = ink; g.fillRect(ax + 0.03 * S, ay + ah, 0.02 * S, 0.06 * S); g.fillRect(ax + aw - 0.05 * S, ay + ah, 0.02 * S, 0.06 * S);
      }
    }
    // a drainpipe down the wall
    g.fillStyle = mix(col, ink, 0.4); g.fillRect(x + bw * 0.03, top + 0.12 * S, 0.045 * S, gTop - top);
    g.fillStyle = rgba('#ffd8b0', 0.15); g.fillRect(x + bw * 0.03, top + 0.12 * S, 0.01 * S, gTop - top);
    // the ground floor: the fascia band for a sign
    g.fillStyle = mix(col, ink, 0.35); g.fillRect(x, gTop, bw, 0.22 * S);
    g.fillStyle = rgba('#000000', 0.35); g.fillRect(x, gTop + 0.22 * S, bw, 0.03 * S);
    // the shop window, lit from inside: the goods in silhouette, mullions, glints on the glass
    const sy = base - 0.85 * S, sx = x + 0.07 * bw, sw = bw * 0.86, ww = sw * 0.66, wh = 0.8 * S;
    const [l0, l1] = glows[Math.floor(R() * glows.length)];
    g.fillStyle = mix(col, ink, 0.62); g.fillRect(sx - 0.05 * S, sy - 0.05 * S, sw + 0.1 * S, base - sy + 0.05 * S);
    vgrad(g, sx, sy, ww, wh, [[0, l0], [1, l1]]);
    e.fillStyle = rgba(l0, 0.3); e.fillRect(sx, sy, ww, wh);
    const sil = mix(l1, '#260c2e', 0.5), sil2 = mix(l1, '#260c2e', 0.25);
    g.save(); g.beginPath(); g.rect(sx, sy, ww, wh); g.clip();
    const kind = Math.floor(R() * 4);
    if (kind === 0) { // shelves of goods
      for (let r = 0; r < 3; r++) {
        const ly = sy + (0.32 + r * 0.25) * wh;
        g.fillStyle = sil; g.fillRect(sx, ly, ww, 0.025 * S);
        let gx = sx + 0.03 * S;
        while (gx < sx + ww) { const gw = (0.05 + R() * 0.07) * S, gh = (0.06 + R() * 0.1) * S; g.fillStyle = R() < 0.5 ? sil : sil2; g.fillRect(gx, ly - gh, gw, gh); gx += gw + (0.01 + R() * 0.04) * S; }
      }
    } else if (kind === 1) { // a café: lamps hanging over a counter, people at it
      for (let j = 0; j < 3; j++) {
        const lx = sx + ww * (0.2 + j * 0.3), ly = sy + 0.22 * S;
        g.strokeStyle = sil; g.lineWidth = 0.01 * S; g.beginPath(); g.moveTo(lx, sy); g.lineTo(lx, ly); g.stroke();
        g.fillStyle = sil; g.beginPath(); g.arc(lx, ly + 0.05 * S, 0.07 * S, Math.PI, TAU); g.fill();
        g.fillStyle = '#fff4d8'; g.fillRect(lx - 0.05 * S, ly + 0.05 * S, 0.1 * S, 0.012 * S);
        e.fillStyle = rgba('#fff0c8', 0.9); e.beginPath(); e.arc(lx, ly + 0.06 * S, 0.06 * S, 0, TAU); e.fill();
      }
      g.fillStyle = sil; g.fillRect(sx, sy + wh * 0.7, ww, wh * 0.3);
      for (let j = 0; j < 2; j++) if (R() < 0.8) { const px = sx + ww * (0.25 + j * 0.42 + R() * 0.1); g.fillStyle = sil2; g.beginPath(); g.ellipse(px, sy + wh * 0.46, 0.06 * S, 0.072 * S, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(px, sy + wh * 0.72, 0.13 * S, 0.17 * S, 0, Math.PI, TAU); g.fill(); }
    } else if (kind === 2) { // a laundry: drums in a row
      const n = Math.max(2, Math.floor(ww / (0.3 * S)));
      for (let j = 0; j < n; j++) { const cx = sx + (j + 0.5) * ww / n, cy = sy + wh * 0.68; g.fillStyle = sil2; g.fillRect(cx - 0.13 * S, cy - 0.15 * S, 0.26 * S, 0.4 * S); g.fillStyle = sil; g.beginPath(); g.arc(cx, cy, 0.085 * S, 0, TAU); g.fill(); g.fillStyle = rgba(l0, 0.5); g.beginPath(); g.arc(cx - 0.02 * S, cy - 0.02 * S, 0.04 * S, 0, TAU); g.fill(); }
    } else { // a florist: pots on a stand, leaves fanning out of them; baskets hanging
      g.fillStyle = sil; g.fillRect(sx, sy + wh * 0.82, ww, wh * 0.18);
      const n = Math.max(3, Math.floor(ww / (0.22 * S)));
      for (let j = 0; j < n; j++) {
        const px = sx + (j + 0.5) * ww / n, py = sy + wh * 0.82, ph = (0.09 + R() * 0.05) * S;
        g.fillStyle = j % 2 ? sil : sil2;
        for (let l = 0; l < 7; l++) { const a = -Math.PI / 2 + (l - 3) * 0.32 + (R() - 0.5) * 0.2, len = (0.14 + R() * 0.12) * S; g.save(); g.translate(px, py - ph * 0.9); g.rotate(a); g.beginPath(); g.ellipse(len / 2, 0, len / 2, 0.022 * S, 0, 0, TAU); g.fill(); g.restore(); }
        g.fillStyle = sil; g.beginPath(); g.moveTo(px - 0.07 * S, py - ph); g.lineTo(px + 0.07 * S, py - ph); g.lineTo(px + 0.05 * S, py); g.lineTo(px - 0.05 * S, py); g.fill();
      }
      for (let j = 0; j < 2; j++) {
        const px = sx + ww * (0.28 + j * 0.44), py = sy + 0.2 * S;
        g.strokeStyle = sil; g.lineWidth = 0.008 * S; g.beginPath(); g.moveTo(px - 0.06 * S, py); g.lineTo(px, sy); g.lineTo(px + 0.06 * S, py); g.stroke();
        g.fillStyle = sil; g.beginPath(); g.arc(px, py, 0.07 * S, 0, Math.PI); g.fill();
        for (let l = 0; l < 5; l++) { g.fillStyle = sil2; g.beginPath(); g.ellipse(px - 0.07 * S + l * 0.035 * S, py + (0.06 + (l % 2) * 0.05) * S, 0.014 * S, (0.06 + (l % 3) * 0.03) * S, 0, 0, TAU); g.fill(); }
      }
    }
    // glints on the glass: two diagonal bars, the hallmark of a painted window
    g.fillStyle = rgba('#ffffff', 0.2);
    g.beginPath(); g.moveTo(sx + ww * 0.52, sy); g.lineTo(sx + ww * 0.66, sy); g.lineTo(sx + ww * 0.36, sy + wh); g.lineTo(sx + ww * 0.22, sy + wh); g.fill();
    g.fillStyle = rgba('#ffffff', 0.12);
    g.beginPath(); g.moveTo(sx + ww * 0.7, sy); g.lineTo(sx + ww * 0.74, sy); g.lineTo(sx + ww * 0.44, sy + wh); g.lineTo(sx + ww * 0.4, sy + wh); g.fill();
    g.restore();
    const panes = ww > 1.3 * S ? 3 : 2;
    g.fillStyle = mix(col, ink, 0.62);
    for (let i = 1; i < panes; i++) g.fillRect(sx + i * ww / panes - 0.016 * S, sy, 0.032 * S, wh);
    g.fillRect(sx, sy + wh * 0.18, ww, 0.025 * S);
    // the door, its pane lit
    const dx = sx + sw * 0.72, dw = sw * 0.24;
    g.fillStyle = mix(col, ink, 0.45); g.fillRect(dx, sy, dw, base - sy);
    vgrad(g, dx + dw * 0.14, sy + 0.07 * S, dw * 0.72, 0.42 * S, [[0, rgba(l0, 0.75)], [1, rgba(l1, 0.6)]]);
    e.fillStyle = rgba(l0, 0.2); e.fillRect(dx + dw * 0.14, sy + 0.07 * S, dw * 0.72, 0.42 * S);
    g.fillStyle = '#d8b060'; g.fillRect(dx + dw * 0.12, sy + 0.54 * S, 0.02 * S, 0.1 * S);
    g.fillStyle = rgba('#000000', 0.35); g.fillRect(dx + dw - 0.03 * S, sy, 0.03 * S, base - sy);
    // the sill
    g.fillStyle = mix(col, '#ffd8b0', 0.18); g.fillRect(sx - 0.05 * S, base - 0.05 * S, ww + 0.1 * S, 0.05 * S);
    spill.push([sx, ww, l1]);
    // the awning in stripes, its underside lit by the window
    const ay = base - 1.04 * S, ah = 0.2 * S;
    const aw = awnings[Math.floor(R() * awnings.length)];
    const n = Math.max(4, Math.round(sw / (0.18 * S)));
    for (let i = 0; i < n; i++) { const a0 = sx + i * sw / n, b0 = sx + (i + 1) * sw / n; g.fillStyle = aw[i % 2]; g.beginPath(); g.moveTo(a0, ay); g.lineTo(b0, ay); g.lineTo(b0 + 0.06 * S, ay + ah); g.lineTo(a0 + 0.06 * S, ay + ah); g.fill(); }
    g.fillStyle = rgba(ink, 0.35); g.fillRect(sx, ay, sw + 0.06 * S, 0.035 * S);
    g.fillStyle = rgba('#000000', 0.25); g.beginPath(); g.moveTo(sx + 0.06 * S, ay + ah * 0.55); g.lineTo(sx + sw + 0.06 * S, ay + ah * 0.55); g.lineTo(sx + sw + 0.06 * S, ay + ah); g.lineTo(sx + 0.06 * S, ay + ah); g.fill();
    g.fillStyle = mix(col, ink, 0.55); g.fillRect(sx + 0.06 * S, ay + ah, sw, 0.05 * S);
    g.fillStyle = rgba(l0, 0.55); g.fillRect(sx + 0.06 * S, ay + ah + 0.05 * S, sw, 0.012 * S);
    shops.push([x, bw, top, gTop]);
    // a vending machine by some doors
    if (R() < 0.3) {
      const vx = x + bw - 0.52 * S, vy = base - 0.8 * S, vw = 0.38 * S;
      g.fillStyle = night ? '#8c88b0' : '#e8e4f0'; g.fillRect(vx, vy, vw, 0.8 * S);
      g.fillStyle = night ? '#5c5880' : '#b8b4cc'; g.fillRect(vx + vw * 0.8, vy, vw * 0.2, 0.8 * S);
      g.fillStyle = night ? '#46426a' : '#a8a4bc'; g.fillRect(vx + 0.04 * S, vy + 0.52 * S, vw - 0.1 * S, 0.1 * S);
      vgrad(g, vx + 0.04 * S, vy + 0.05 * S, vw - 0.1 * S, 0.38 * S, [[0, '#d8f6ff'], [1, '#6ab8e0']]);
      e.fillStyle = rgba('#a8ecff', 0.35); e.fillRect(vx + 0.04 * S, vy + 0.05 * S, vw - 0.1 * S, 0.38 * S);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = ['#e8507e', '#ecb030', '#2fa8aa'][(i + j) % 3]; g.fillRect(vx + 0.07 * S + j * 0.085 * S, vy + 0.08 * S + i * 0.085 * S, 0.05 * S, 0.06 * S); }
      spill.push([vx, vw, '#7ad0ff']);
    }
    x += bw;
  }
  // the pavement, the kerb and the road
  g.fillStyle = night ? '#241c40' : '#6a4a6a'; g.fillRect(0, base, w, 0.26 * S);
  g.fillStyle = rgba('#000000', 0.22); for (let i = 0; i < w; i += 0.6 * S) g.fillRect(i, base, 0.02 * S, 0.26 * S);
  g.fillStyle = rgba('#000000', 0.18); g.fillRect(0, base + 0.12 * S, w, 0.015 * S);
  // each window throws its light on the pavement as a hard-edged pool
  g.save(); g.globalCompositeOperation = 'screen';
  for (const [sx, ww, c] of spill) {
    g.fillStyle = mix(c, '#000000', 0.55);
    g.beginPath(); g.moveTo(sx, base); g.lineTo(sx + ww, base); g.lineTo(sx + ww + 0.1 * S, base + 0.26 * S); g.lineTo(sx - 0.1 * S, base + 0.26 * S); g.fill();
    g.fillStyle = mix(c, '#000000', 0.78);
    g.beginPath(); g.moveTo(sx - 0.1 * S, base + 0.26 * S); g.lineTo(sx + ww + 0.1 * S, base + 0.26 * S); g.lineTo(sx + ww + 0.16 * S, base + 0.6 * S); g.lineTo(sx - 0.16 * S, base + 0.6 * S); g.fill();
  }
  g.restore();
  g.fillStyle = night ? '#4a3a6e' : '#b07a8a'; g.fillRect(0, base + 0.26 * S, w, 0.06 * S);
  g.fillStyle = rgba('#000000', 0.35); g.fillRect(0, base + 0.32 * S, w, 0.02 * S);
  vgrad(g, 0, base + 0.34 * S, w, h - base, [[0, night ? 'rgba(21, 16, 40, 0.9)' : 'rgba(58, 36, 64, 0.9)'], [1, night ? '#0c0a1c' : '#24162c']]);
  g.fillStyle = rgba('#fff1d6', 0.3); for (let i = 0; i < w; i += 1.5 * S) g.fillRect(i, base + 0.8 * S, 0.75 * S, 0.045 * S);
  // power poles against the walls, wires sagging from pole to pole
  if (wires) {
    const poles = [];
    for (let px = (0.6 + R() * 0.8) * S; px < w + 3 * S; px += (2.4 + R() * 0.8) * S) poles.push(px);
    const ty = gTop - 0.75 * S;
    for (let j = 0; j < 3; j++) {
      g.strokeStyle = rgba(ink, 0.85); g.lineWidth = (0.018 - j * 0.003) * S; g.beginPath();
      for (let i = 0; i + 1 < poles.length; i++) { const a0 = poles[i], b0 = poles[i + 1], y0 = ty - 0.1 * S + j * 0.09 * S; g.moveTo(a0, y0); g.quadraticCurveTo((a0 + b0) / 2, y0 + (0.28 + j * 0.06) * S, b0, y0); }
      g.stroke();
    }
    for (const px of poles) {
      g.fillStyle = mix('#2a2048', ink, 0.3); g.fillRect(px - 0.05 * S, ty - 2 * S, 0.1 * S, base - ty + 2 * S - 0.02 * S);
      g.fillStyle = rgba('#ff8ac0', 0.28); g.fillRect(px - 0.05 * S, ty - 2 * S, 0.016 * S, base - ty + 2 * S);
      g.fillStyle = ink; g.fillRect(px - 0.3 * S, ty - 0.14 * S, 0.6 * S, 0.04 * S);
      for (let j = -1; j <= 1; j++) { g.fillStyle = '#c8c0d8'; g.fillRect(px + j * 0.24 * S - 0.015 * S, ty - 0.19 * S, 0.03 * S, 0.05 * S); }
      if (R() < 0.45) { g.fillStyle = '#5a5478'; g.fillRect(px + 0.05 * S, ty + 0.1 * S, 0.16 * S, 0.26 * S); g.fillStyle = '#7a74a0'; g.fillRect(px + 0.05 * S, ty + 0.1 * S, 0.04 * S, 0.26 * S); }
    }
  }
  brushwork(g, 0, 0, w, h, { seed: 'street', n: 900, len: 0.4 * S, alpha: 0.04 });
  return shops;
}

// ---------------------------------------------------------------- a street in the rain

/**
 * A street at night in the rain, in one-point perspective toward (vx, vy) with focal length `f`
 * px. Metres: X across the street, Y up from the ground, Z away from the eye (at 1.6 m). Painted
 * far to near: the sky and the city's glow, the wet road and pavements, the far city, the
 * buildings beyond a railway bridge, the bridge, the buildings before it with lit shops, awnings
 * and blade signs, lamp posts, and the wires. The ground mirrors every light as a smear broken by
 * ripples. The sign at index `live` is left out of the painting so a block can make it flicker
 * (see paintSign). Returns { signs, P, bridge: {z, y0, y1, x0, x1} }.
 */
export function paintRainStreet(g, e, R, w, h, { vx = w / 2, vy = h * 0.46, f = h * 0.72, words = ['BAR', 'CAFÉ', 'HOTEL', 'KINO', '24H', 'NUDELN', 'SALON', 'BÜCHER'], live = -1 } = {}) {
  const EYE = 1.6, XS = 7, XP = 5, ZB = 40, sc = h / 1080, ink = '#0a0718';
  const P = (X, Y, Z) => [vx + (f * X) / Z, vy + (f * (EYE - Y)) / Z];
  const quad = (c, pts) => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); };
  // the sky: dark above, the city's light on the low cloud at the far end
  vgrad(g, 0, 0, w, vy + 2, [[0, '#06061a'], [0.5, '#151440'], [0.82, '#3a2466'], [1, '#7a3a7a']]);
  airbrush(g, vx, vy, w * 0.45, h * 0.22, '#ff5aa8', 0.3);
  // the ground: wet asphalt that holds the glow of the sky near the horizon
  vgrad(g, 0, vy, w, h - vy, [[0, '#3a2656'], [0.12, '#1c1636'], [1, '#0c0a1e']]);
  // pavements and kerbs on both sides, the centre line
  for (const sx of [-1, 1]) {
    g.fillStyle = '#231c40'; quad(g, [P(sx * XS, 0, 0.6), P(sx * XP, 0, 0.6), P(sx * XP, 0, 400), P(sx * XS, 0, 400)]); g.fill();
    g.fillStyle = '#4a3a70'; quad(g, [P(sx * XP, 0.15, 0.6), P(sx * XP, 0, 0.6), P(sx * XP, 0, 400), P(sx * XP, 0.15, 400)]); g.fill();
    g.strokeStyle = rgba('#000000', 0.25); g.lineWidth = 1.2 * sc;
    for (let z = 2; z < 160; z *= 1.18) { const a0 = P(sx * XS, 0, z), b0 = P(sx * XP, 0, z); g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(b0[0], b0[1]); g.stroke(); }
  }
  g.fillStyle = rgba('#fff1d6', 0.5);
  for (let z = 1.2; z < 200; z += 6) { quad(g, [P(-0.08, 0, z), P(0.08, 0, z), P(0.08, 0, z + 3), P(-0.08, 0, z + 3)]); g.fill(); }
  // the far city beyond the end of the street
  paintBuildings(g, e, R, vx - 0.3 * f, vx + 0.3 * f, vy + (f * EYE) / 300, { h0: 0.03 * f, h1: 0.16 * f, w0: 0.02 * f, w1: 0.06 * f, col: '#241f4e', edge: '#ff5aa8', side: 1, cell: 2.4 * sc, lit: 0.55, detail: 0.4, edgeA: 0.3 });
  // the buildings along both sides
  const facades = ['#2c2353', '#3a2150', '#203054', '#3e2448', '#263450', '#33284e'];
  const blocks = [];
  for (const sx of [-1, 1]) {
    let z = 1.2;
    while (z < 260) {
      const d = 7 + R() * 10, hb = 9 + R() * (z < 60 ? 22 : 34);
      blocks.push({ sx, z0: z, z1: z + d, hb, col: facades[Math.floor(R() * facades.length)], shop: R() < 0.85, sign: R() < 0.75, seed: R() });
      z += d;
    }
  }
  const signs = [], lights = [];
  const paintBlock = (b, prev) => {
    const { sx, z0, z1, hb, col } = b, X = sx * XS;
    if ((f * XS) / z0 < 2) return;
    // the facade, darker as it rises
    const top = P(X, hb, z0), bot = P(X, 0, z0);
    const gr = g.createLinearGradient(0, top[1], 0, bot[1]);
    gr.addColorStop(0, mix(col, ink, 0.35)); gr.addColorStop(0.7, col); gr.addColorStop(1, mix(col, '#ff8ab0', 0.12));
    g.fillStyle = gr; quad(g, [P(X, 0, z0), P(X, hb, z0), P(X, hb, z1), P(X, 0, z1)]); g.fill();
    // a lit cornice along the roofline
    g.strokeStyle = rgba('#ff9ac8', 0.35); g.lineWidth = Math.max(1, (f * 0.12) / z0);
    const c0 = P(X, hb, z0), c1 = P(X, hb, z1); g.beginPath(); g.moveTo(c0[0], c0[1]); g.lineTo(c1[0], c1[1]); g.stroke();
    // the near side wall where this building stands taller than the one before it
    if (prev && prev.hb < hb && z0 > 2) {
      g.fillStyle = mix(col, ink, 0.25);
      const a0 = P(X, prev.hb, z0), b0 = P(X + sx * 14, hb, z0);
      g.fillRect(Math.min(a0[0], b0[0]), b0[1], Math.abs(b0[0] - a0[0]), a0[1] - b0[1]);
      // its windows face us
      const s = f / z0;
      for (let y = prev.hb + 2; y < hb - 2; y += 3.2) for (let xx = 1.5; xx < 13; xx += 2.6) if (R() < 0.4) {
        const p0 = P(X + sx * xx, y + 1.6, z0), c = WINDOWS[Math.floor(R() * WINDOWS.length)];
        g.fillStyle = rgba(c, 0.85); g.fillRect(p0[0] - (sx < 0 ? 1.2 * s : 0), p0[1], 1.2 * s, 1.5 * s);
        e.fillStyle = rgba(c, 0.6); e.fillRect(p0[0] - (sx < 0 ? 1.2 * s : 0), p0[1], 1.2 * s, 1.5 * s);
      }
    }
    // windows up the facade, floor by floor
    for (let y = 4.2; y < hb - 1.8; y += 3.2) {
      for (let zz = z0 + 0.8; zz + 1.4 < z1; zz += 2.4) {
        const q = [P(X, y, zz), P(X, y + 1.6, zz), P(X, y + 1.6, zz + 1.4), P(X, y, zz + 1.4)];
        if (Math.abs(q[2][0] - q[1][0]) < 1.2) continue;
        if (R() < 0.42) {
          const c = WINDOWS[Math.floor(R() * WINDOWS.length)];
          g.fillStyle = c; quad(g, q); g.fill();
          e.fillStyle = rgba(c, 0.65); quad(e, q); e.fill();
          if (R() < 0.4) { g.fillStyle = rgba('#2a1238', 0.35); quad(g, [q[0], P(X, y + 0.8, zz), P(X, y + 0.8, zz + 1.4), q[3]]); g.fill(); }
          if (y < 12 && zz > 4) lights.push([X, y + 0.8, zz + 0.7, c, 0.16]);
        } else { g.fillStyle = mix(col, ink, 0.55); quad(g, q); g.fill(); }
      }
    }
    // the shop at street level: a lit front, an awning we see from below, its valance
    if (b.shop) {
      const sc0 = [['#ffd28c', '#e2744c'], ['#ffc6a6', '#cf5a7c'], ['#c4f2ff', '#3f94c4'], ['#ffe6ac', '#c47c40']][Math.floor(R() * 4)];
      const za = z0 + 0.8, zb = z1 - 0.8;
      const q = [P(X, 0.2, za), P(X, 2.8, za), P(X, 2.8, zb), P(X, 0.2, zb)];
      const gq = g.createLinearGradient(0, q[1][1], 0, q[0][1]);
      gq.addColorStop(0, mix(sc0[0], col, 0.2)); gq.addColorStop(1, mix(sc0[1], ink, 0.35));
      g.fillStyle = gq; quad(g, q); g.fill();
      e.fillStyle = rgba(sc0[0], 0.4); quad(e, q); e.fill();
      // goods and people inside in silhouette, then the mullions
      g.fillStyle = rgba(mix(sc0[1], ink, 0.6), 0.5);
      if (za > 6) for (let zz = za + 0.4; zz < zb - 0.6; zz += 0.9 + R() * 1.2) { const hh = 0.6 + R() * 1.1; quad(g, [P(X, 0.2, zz), P(X, 0.2 + hh, zz), P(X, 0.2 + hh, zz + 0.45), P(X, 0.2, zz + 0.45)]); g.fill(); }
      else {
        // close up: shelves across the window and a glint on the glass
        for (const y of [0.9, 1.6, 2.2]) { quad(g, [P(X, y, za), P(X, y + 0.06, za), P(X, y + 0.06, zb), P(X, y, zb)]); g.fill(); }
        g.fillStyle = rgba('#ffffff', 0.14);
        const gz = lerp(za, zb, 0.3); quad(g, [P(X, 2.8, gz), P(X, 2.8, gz + 0.9), P(X, 0.2, gz + 2.2), P(X, 0.2, gz + 1.3)]); g.fill();
      }
      g.strokeStyle = mix(col, ink, 0.6); g.lineWidth = Math.max(1, (f * 0.1) / za);
      for (let zz = za + 3; zz < zb - 0.5; zz += 3) { const m0 = P(X, 0.2, zz), m1 = P(X, 2.8, zz); g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); g.stroke(); }
      lights.push([X, 1.5, (za + zb) / 2, sc0[0], 0.5, zb - za]);
      const aw = ['#e8507e', '#2fa8aa', '#ec9a30', '#7a4ad0'][Math.floor(R() * 4)];
      const ax = sx * (XS - 1.3);
      g.fillStyle = mix(aw, ink, 0.55); quad(g, [P(X, 3.3, za - 0.3), P(X, 3.3, zb + 0.3), P(ax, 2.85, zb + 0.3), P(ax, 2.85, za - 0.3)]); g.fill();
      g.fillStyle = aw; quad(g, [P(ax, 2.85, za - 0.3), P(ax, 2.85, zb + 0.3), P(ax, 2.5, zb + 0.3), P(ax, 2.5, za - 0.3)]); g.fill();
      g.fillStyle = rgba(sc0[0], 0.5); quad(g, [P(ax, 2.55, za - 0.3), P(ax, 2.55, zb + 0.3), P(ax, 2.5, zb + 0.3), P(ax, 2.5, za - 0.3)]); g.fill();
    }
  };
  const paintSide = (lo, hi) => {
    for (const sx of [-1, 1]) {
      const row = blocks.filter(b => b.sx === sx);
      for (let i = row.length - 1; i >= 0; i--) if (row[i].z0 >= lo && row[i].z0 < hi) paintBlock(row[i], row[i - 1]);
    }
  };
  paintSide(ZB, 1e9);
  // the railway bridge across the street
  const by0 = P(0, 7.8, ZB)[1], by1 = P(0, 6.2, ZB)[1];
  g.fillStyle = '#120e2a'; g.fillRect(0, by0, w, by1 - by0);
  g.fillStyle = rgba('#ff5aa8', 0.55); g.fillRect(0, by0, w, Math.max(1, 1.2 * sc));
  g.fillStyle = rgba('#000000', 0.4); g.fillRect(0, by1 - (by1 - by0) * 0.25, w, (by1 - by0) * 0.25);
  for (const X of [-XS - 0.5, XS - 0.3]) { const a0 = P(X, 6.2, ZB), s = f / ZB; g.fillStyle = '#120e2a'; g.fillRect(a0[0], a0[1], 0.8 * s, P(X, 0, ZB)[1] - a0[1]); }
  // the railing on the bridge
  g.strokeStyle = '#120e2a'; g.lineWidth = Math.max(1, sc);
  const ry = P(0, 9.2, ZB)[1]; g.beginPath(); g.moveTo(0, ry); g.lineTo(w, ry); g.stroke();
  for (let x = 0; x < w; x += (f * 2.5) / ZB) { g.beginPath(); g.moveTo(x, ry); g.lineTo(x, by0); g.stroke(); }
  paintSide(0, ZB);
  // Three pools of lantern light under the awning. The ribs and
  // reflection share the same perspective as the surrounding shops.
  for (const [side,near,count] of [[-1,6.6,5],[1,8.5,4]]) {
    for(let i=count-1;i>=0;i--) {
      const z=near + 1.23*i, x=side*6.28, r=.24*f/z;
      const [a,b]=P(x,2.31,z);
      g.fillStyle=ink;
      g.fillRect(a-.07*r,b-3.1*r,.14*r,2*r);
      g.fillRect(a-.6*r,b-1.6*r,1.2*r,3.2*r);
      g.beginPath(); g.ellipse(a,b,r,1.44*r,0,0,TAU);
      g.fillStyle='#ff5a47'; g.fill(); g.strokeStyle=ink; g.lineWidth=.11*r; g.stroke();
      g.fillStyle='#ffd38e';
      g.beginPath(); g.ellipse(a,b,.71*r,1.28*r,0,0,TAU); g.fill();
      g.strokeStyle=rgba('#8f3155',.71); g.lineWidth=.061*r;
      for(let j=-3;j<=3;j++) {
        const d=r*Math.sqrt(1-(j*.22)**2);
        g.beginPath(); g.moveTo(a-d,b+j*.31*r); g.quadraticCurveTo(a,b+(j*.31+.23)*r,a+d,b+j*.31*r); g.stroke();
      }
      airbrush(e,a,b,2*r,2.6*r,'#ff553b',.48);
      lights.push([x,2.31,z,'#ff613d',.54]);
    }
  }
  // blade signs and lamp posts, far to near
  const things = [];
  blocks.forEach(b => { if (b.sign && b.z0 > 1.6) things.push({ kind: 'sign', z: b.z0 + 0.6, b }); });
  const order = words.map(wd => [R(), wd]).sort((a0, b0) => a0[0] - b0[0]).map(q => q[1]);
  for (const sx of [-1, 1]) for (let z = 6; z < 120; z += 22) things.push({ kind: 'lamp', z: z + (sx > 0 ? 9 : 0), sx });
  things.sort((a0, b0) => b0.z - a0.z);
  let si = 0;
  for (const t of things) {
    if (t.kind === 'sign') {
      const { sx } = t.b, hs = 4 + t.b.seed * 3, y0 = 3.8 + t.b.seed * 2;
      const a0 = P(sx * XS, y0 + hs, t.z), b0 = P(sx * (XS - 1.15), y0, t.z);
      const x = Math.min(a0[0], b0[0]), y = a0[1], sw = Math.abs(b0[0] - a0[0]), sh = b0[1] - a0[1];
      if (sw < 3) continue;
      const c = ['#ff3f8e', '#43e2ff', '#ffd23f', '#ff7a3a', '#b48cff'][Math.floor(R() * 5)];
      const s = [x, y, sw, sh, c, order[si % order.length], t.z, sx];
      // the bracket that holds it off the wall
      const br = P(sx * XS, y0 + hs * 0.8, t.z), br2 = P(sx * XS, y0 + hs * 0.2, t.z);
      g.strokeStyle = ink; g.lineWidth = Math.max(1, (f * 0.06) / t.z); g.beginPath(); g.moveTo(br[0], br[1]); g.lineTo(x + sw / 2, br[1]); g.moveTo(br2[0], br2[1]); g.lineTo(x + sw / 2, br2[1]); g.stroke();
      if (si !== live) paintSign(g, e, s, 1);
      signs.push(s); si++;
      lights.push([sx * (XS - 0.6), y0 + hs / 2, t.z, c, 0.65, 0, hs]);
    } else {
      const { sx, z } = t, X = sx * (XP + 0.35), s = f / z;
      const a0 = P(X, 0.15, z), b0 = P(X, 6.4, z), hd = P(sx * (XP - 1.0), 6.3, z);
      g.strokeStyle = '#140f2a'; g.lineWidth = Math.max(1, 0.16 * s);
      g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(b0[0], b0[1]); g.quadraticCurveTo(b0[0], b0[1] - 0.3 * s, hd[0], hd[1]); g.stroke();
      g.fillStyle = '#fff4d8'; g.beginPath(); g.ellipse(hd[0], hd[1] + 0.1 * s, 0.35 * s, 0.12 * s, 0, 0, TAU); g.fill();
      airbrush(e, hd[0], hd[1] + 0.2 * s, 1.6 * s, 1.2 * s, '#ffe0a8', 0.9);
      airbrush(g, hd[0], hd[1] + 0.2 * s, 1.4 * s, 1.0 * s, '#ffe0a8', 0.25);
      lights.push([sx * (XP - 1.0), 6.3, z, '#ffe0a8', 0.35]);
      // its pool of light on the wet ground
      const pl = P(sx * (XP - 1.0), 0, z);
      g.save(); g.globalCompositeOperation = 'screen'; airbrush(g, pl[0], pl[1], 2.4 * s, 0.45 * s, '#6a5238', 0.7); g.restore();
    }
  }
  // the wet ground mirrors the lights: smears broken by ripples, in the colour and the light
  g.save(); g.globalCompositeOperation = 'screen';
  for (const [X, Y, Z, c, a, dz = 0, hy = 1.2] of lights) {
    if (Z < 1.4) continue;
    const s = f / Z, top = P(X, -0.1, Z)[1], len = Math.min(h - top, ((f * (Y + hy)) / Z) * 1.3);
    const x = P(X * 0.97, 0, Z)[0], wd = Math.max(1.5, dz ? Math.min(2.4 * s, (f * dz) / Z / Math.max(1, Math.abs(X) * 0.9)) : 0.45 * s);
    // a soft smear down the wet ground, then ripples that break it into bands
    const gr = g.createLinearGradient(0, top, 0, top + len);
    gr.addColorStop(0, rgba(c, a * 0.55)); gr.addColorStop(0.35, rgba(c, a * 0.3)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(x - wd / 2, top, wd, len);
    const step = Math.max(3, 0.35 * s);
    for (let r = step; r < len; r += step * (0.7 + R() * 0.8)) {
      const k = 1 - r / len;
      g.fillStyle = rgba(c, a * 0.35 * k); g.fillRect(x - wd * (0.5 + R() * 0.4), top + r, wd * (1 + R() * 0.8), Math.max(1, 0.06 * s));
    }
  }
  g.restore();
  // ripples: dark breaks across the smears
  g.fillStyle = rgba('#0c0a1e', 0.35);
  for (let i = 0; i < 140; i++) { const z = 1.5 + R() ** 1.6 * 60, X = (R() - 0.5) * 2 * XS, p = P(X, 0, z), ww = (f * (0.6 + R() * 1.6)) / z; g.fillRect(p[0] - ww / 2, p[1], ww, Math.max(1, (f * 0.025) / z)); }
  // Reflected lane studs and broken pools in the foreground. Project
  // the glints onto the asphalt so their spacing follows perspective.
  g.save();
  for (let i=0;i<42;i++) {
    const z = 2.2+i*.45;
    const [x,y] = P(Math.sin(i*13.9)*4.3,0,z), r = .22*f/z;
    g.strokeStyle = rgba(i%2 ? '#f689cc' : '#74bce0',.26);
    g.lineWidth = Math.max(.94,.009*f/z);
    g.beginPath(); g.ellipse(x,y,r,.13*r,0,.4,4.35); g.stroke();
    if (i%3) continue;
    for(const side of [-1,1]) {
      const [a,b] = P(3.9*side,0,z);
      g.fillStyle = rgba('#f59b77',.86);
      g.fillRect(a,b,.12*f/z,.032*f/z);
      airbrush(e,a,b,.19*f/z,.11*f/z,'#ffa066',.45);
    }
  }
  g.restore();
  // wires: along the street toward the far end, and across it
  g.strokeStyle = rgba(ink, 0.75);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a0 = P(sx * (XP - 0.6), 6.6 - i * 0.35, 1.0), b0 = P(sx * (XP - 0.6), 6.6 - i * 0.35, 200);
    g.lineWidth = Math.max(1, 2.4 * sc - i * 0.4 * sc); g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo(lerp(a0[0], b0[0], 0.4), lerp(a0[1], b0[1], 0.4) + 30 * sc, b0[0], b0[1]); g.stroke();
  }
  for (const z of [3.2, 11, 27]) { const a0 = P(-XS, 8.5, z), b0 = P(XS, 8.8, z); g.lineWidth = Math.max(1, (f * 0.03) / z); g.beginPath(); g.moveTo(a0[0], a0[1]); g.quadraticCurveTo((a0[0] + b0[0]) / 2, a0[1] + (f * 1.1) / z, b0[0], b0[1]); g.stroke(); }
  brushwork(g, 0, 0, w, h, { seed: 'rainst', n: 700, len: 40 * sc, alpha: 0.035 });
  const bx0 = P(-XS, 0, ZB)[0], bx1 = P(XS, 0, ZB)[0];
  return { signs, P, bridge: { z: ZB, y0: by0, y1: by1, x0: bx0, x1: bx1, top: P(0, 7.8, ZB)[1], train: P(0, 11, ZB)[1] } };
}

/**
 * Draws a blade sign: a dark box, a neon border, its word in letters one above the other. Into
 * the colour (g) and the light (e); either may be null. `on` 0–1.
 */
export function paintSign(g, e, s, on = 1) {
  const [x, y, w, h, c, word] = s;
  const letters = [...String(word)].slice(0, 6), lh = (h - w * 0.4) / Math.max(4, letters.length);
  const font = `italic 900 ${Math.max(4, Math.round(Math.min(lh * 0.86, w * 0.8)))}px 'Kanit', sans-serif`;
  if (g) {
    g.fillStyle = '#16122c'; g.fillRect(x, y, w, h);
    g.strokeStyle = on > 0.5 ? mix(c, '#ffffff', 0.45) : mix(c, '#16122c', 0.7); g.lineWidth = Math.max(1, w * 0.06); g.strokeRect(x + w * 0.1, y + w * 0.1, w * 0.8, h - w * 0.2);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    letters.forEach((ch, i) => { g.fillStyle = on > 0.5 ? mix(c, '#ffffff', 0.75) : mix(c, '#16122c', 0.65); g.fillText(ch, x + w / 2, y + w * 0.2 + lh * (i + 0.5)); });
  }
  if (e && on > 0.5) {
    e.strokeStyle = rgba(c, on); e.lineWidth = Math.max(1, w * 0.1); e.strokeRect(x + w * 0.1, y + w * 0.1, w * 0.8, h - w * 0.2);
    e.font = font; e.textAlign = 'center'; e.textBaseline = 'middle'; e.fillStyle = rgba(c, on);
    letters.forEach((ch, i) => e.fillText(ch, x + w / 2, y + w * 0.2 + lh * (i + 0.5)));
  }
}

// ---------------------------------------------------------------- a train at dusk

/**
 * The inside of a commuter train, painted with holes where the windows are: a cream wall with
 * a teal band, windows with round corners, a long bench, a pole, the top rail for the straps,
 * blank coloured posters. Returns the windows ([x, y, w, h]) and the strap rail's height.
 */
export function paintTrain(g, e, R, w, h, { scale = 1, wins = 3, top = h * 0.16, bottom = h * 0.6 } = {}) {
  const k = scale;
  // the wall
  vgrad(g, 0, 0, w, h, [[0, '#e8dcc8'], [0.55, '#d8c8b0'], [1, '#b8a890']]);
  g.fillStyle = '#3a8f8a'; g.fillRect(0, bottom + 10 * k, w, 26 * k);
  g.fillStyle = '#c8b898'; g.fillRect(0, bottom + 36 * k, w, h - bottom);
  // the ceiling and the rail for the straps
  g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, w, top * 0.55);
  g.fillStyle = '#fff8e8'; g.fillRect(0, top * 0.2, w, 10 * k);
  e.fillStyle = rgba('#fff8e8', 0.12); e.fillRect(0, top * 0.2, w, 10 * k);
  const railY = top * 0.62;
  g.fillStyle = '#9a9aa8'; g.fillRect(0, railY, w, 7 * k);
  // posters above the windows: colour fields, no words
  for (let x = 40 * k; top - railY > 70 * k && x < w; x += 330 * k) {
    const pc = [['#ff6f91', '#ffd23f'], ['#3fc6c8', '#fff1d6'], ['#7a5cff', '#ff9ec8']][Math.floor(R() * 3)];
    g.fillStyle = '#b8a890'; g.fillRect(x - 4 * k, railY + 16 * k, 250 * k, top - railY - 22 * k);
    g.fillStyle = pc[0]; g.fillRect(x, railY + 20 * k, 242 * k, top - railY - 30 * k);
    g.fillStyle = pc[1]; g.beginPath(); g.arc(x + 70 * k, railY + 20 * k + (top - railY - 30 * k) / 2, (top - railY - 30 * k) * 0.32, 0, TAU); g.fill();
    g.fillRect(x + 130 * k, railY + 36 * k, 90 * k, 10 * k); g.fillRect(x + 130 * k, railY + 56 * k, 70 * k, 8 * k);
  }
  // the windows: holes with rounded corners and a frame
  const out = [];
  const ww = w / wins, pad = ww * 0.06, r = 28 * k;
  for (let i = 0; i < wins; i++) {
    const x = i * ww + pad, y = top, W2 = ww - pad * 2, H2 = bottom - top;
    out.push([x, y, W2, H2]);
    g.save();
    g.fillStyle = '#8a8a98'; g.beginPath(); g.roundRect(x - 10 * k, y - 10 * k, W2 + 20 * k, H2 + 20 * k, r + 8 * k); g.fill();
    g.fillStyle = '#c4c4d0'; g.beginPath(); g.roundRect(x - 4 * k, y - 4 * k, W2 + 8 * k, H2 + 8 * k, r + 3 * k); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.roundRect(x, y, W2, H2, r); g.fill();
    g.restore();
    // a rubber seal line and the latch
    g.strokeStyle = rgba('#000000', 0.35); g.lineWidth = 3 * k; g.beginPath(); g.roundRect(x, y, W2, H2, r); g.stroke();
    g.fillStyle = '#8a8a98'; g.fillRect(x + W2 * 0.46, y + H2 * 0.5 - 3 * k, W2 * 0.08, 6 * k);
  }
  // the bench along the wall
  const sy = bottom + 60 * k;
  g.fillStyle = '#8a2a4a'; g.beginPath(); g.roundRect(-20 * k, sy, w + 40 * k, 70 * k, 18 * k); g.fill();
  g.fillStyle = '#a8385a'; g.fillRect(-20 * k, sy, w + 40 * k, 14 * k);
  g.fillStyle = '#5a1a32'; g.fillRect(-20 * k, sy + 58 * k, w + 40 * k, 12 * k);
  g.fillStyle = '#6a6a78'; g.fillRect(0, sy + 70 * k, w, h - sy);
  for (let x = 0; x < w; x += 46 * k) { g.fillStyle = rgba('#000000', 0.18); g.fillRect(x, sy + 74 * k, 30 * k, h - sy); }
  brushwork(g, 0, 0, w, h, { seed: 'train', n: 600, len: 50 * k, alpha: 0.035 });
  return { windows: out, railY: railY + 7 * k };
}
