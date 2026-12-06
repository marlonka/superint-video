// Pictures inside the app, all drawn in code: a page's cover (layered hills under a sky with a
// sun and slow clouds), a map of our own (land, a river, a lake, parks, blocks, streets, roads),
// a sparkline, and confetti for a job done. Canvas2D in window units.
import { clamp, mix, rng, outCubic, smooth } from './m.js';

const PAL = {
  dawn: { sky: ['#ffe0c9', '#f9c4c8', '#c9bcff'], sun: '#fff4d6', hills: ['#b7a9ff', '#8c7bf2', '#6452dc', '#4333b4'] },
  meadow: { sky: ['#e3f7ff', '#c8ecff', '#bfe6f5'], sun: '#fff6c2', hills: ['#a7e8c0', '#69cf9b', '#3cae7d', '#237f5e'] },
  sea: { sky: ['#ffeedd', '#d3e6ff', '#a9cdff'], sun: '#ffffff', hills: ['#94c2ff', '#5f9ef5', '#3a7ce0', '#2457b8'] },
  dusk: { sky: ['#ffe2cf', '#ffc2d9', '#d9b5ff'], sun: '#fff0d0', hills: ['#f5a3c7', '#d86aa6', '#a24a95', '#673078'] },
};
export const PALETTES = Object.keys(PAL);

/** A cover: a sky, a sun with its glow, slow clouds and four layers of hills, clipped round. */
export function cover(g, x, y, w, h, { palette = 'dawn', seed = 1, r = 18, time = 0 } = {}) {
  const P = PAL[palette] ?? PAL.dawn, R = rng(seed);
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  const sky = g.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, P.sky[2]); sky.addColorStop(.55, P.sky[1]); sky.addColorStop(1, P.sky[0]);
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  const sx = x + w * (.62 + R() * .2), sy = y + h * (.38 + R() * .1), sr = h * .17;
  const glow = g.createRadialGradient(sx, sy, sr * .5, sx, sy, sr * 4);
  glow.addColorStop(0, 'rgba(255,250,235,.75)'); glow.addColorStop(1, 'rgba(255,250,235,0)');
  g.fillStyle = glow; g.fillRect(x, y, w, h);
  g.fillStyle = P.sun; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
  // clouds drift slowly
  g.fillStyle = 'rgba(255,255,255,.72)';
  for (let i = 0; i < 3; i++) {
    const cw = w * (.1 + R() * .08), cx = x + ((R() * w + time * (6 + i * 3)) % (w + cw * 2)) - cw, cy = y + h * (.15 + R() * .25);
    g.beginPath(); g.ellipse(cx, cy, cw * .5, cw * .14, 0, 0, 7); g.ellipse(cx - cw * .15, cy - cw * .08, cw * .22, cw * .15, 0, 0, 7); g.ellipse(cx + cw * .12, cy - cw * .1, cw * .26, cw * .19, 0, 0, 7); g.fill();
  }
  P.hills.forEach((c, i) => {
    const base = y + h * (.5 + i * .13), amp = h * (.09 - i * .012), f1 = 1 + R() * 1.4, f2 = 2.4 + R() * 2, ph = R() * 6.28;
    const gr = g.createLinearGradient(x, base - amp, x, y + h);
    gr.addColorStop(0, c); gr.addColorStop(1, mixHex(c, '#1d1b2e', .12));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y + h);
    for (let k = 0; k <= 48; k++) { const u = k / 48; g.lineTo(x + u * w, base - Math.sin(u * 6.28 * f1 + ph) * amp - Math.sin(u * 6.28 * f2 + ph * 2) * amp * .35); }
    g.lineTo(x + w, y + h); g.closePath(); g.fill();
  });
  g.restore();
}
function mixHex(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], t))).join(',')})`;
}

/**
 * Our own map in a rect: land, a river and a lake, parks, blocks between streets, two main roads,
 * names as greeked bars. The map is 1000 × 1000 map units; `at` [mx, my] is the map point in the
 * rect's centre and `z` how many wu one map unit is. Returns a function from map to window units.
 */
export function mapArt(g, x, y, w, h, { seed = 5, at = [500, 500], z = 1, r = 18 } = {}) {
  const R = rng(seed), M = (mx, my) => [x + w / 2 + (mx - at[0]) * z, y + h / 2 + (my - at[1]) * z];
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  g.fillStyle = '#eef2e6'; g.fillRect(x, y, w, h);
  g.translate(x + w / 2 - at[0] * z, y + h / 2 - at[1] * z); g.scale(z, z);
  // blocks between streets
  for (let i = -9; i < 22; i++) for (let j = -9; j < 23; j++) {
    const bx = i * 82 + (j % 2) * 18, by = j * 70, bw = 62 + R() * 8, bh = 50 + R() * 6;
    g.fillStyle = R() < .14 ? '#cdeec4' : '#f7f4ec'; g.beginPath(); g.roundRect(bx, by, bw, bh, 7); g.fill();
  }
  // parks
  g.fillStyle = '#c3e9b8';
  for (let i = 0; i < 9; i++) { const px = -380 + R() * 1760, py = -320 + R() * 1640; g.beginPath(); g.ellipse(px, py, 60 + R() * 50, 40 + R() * 40, R() * 3, 0, 7); g.fill(); }
  // the river and the lake
  const river = [[-900, 180], [-520, 330], [-200, 300], [120, 260], [300, 380], [470, 330], [640, 470], [820, 430], [1200, 560], [1500, 470], [1900, 640]];
  g.strokeStyle = '#a9d2ff'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [lw, c] of [[54, '#bfe0ff'], [40, '#a9d2ff']]) {
    g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(...river[0]);
    for (let i = 1; i < river.length - 1; i++) g.quadraticCurveTo(river[i][0], river[i][1], (river[i][0] + river[i + 1][0]) / 2, (river[i][1] + river[i + 1][1]) / 2);
    g.lineTo(...river[river.length - 1]); g.stroke();
  }
  g.fillStyle = '#a9d2ff'; g.beginPath(); g.ellipse(250, 720, 120, 70, -.3, 0, 7); g.fill();
  // main roads
  for (const [pts, ww] of [[[[-900, 600], [400, 620], [1900, 480]], 22], [[[560, -800], [610, 400], [500, 1700]], 20], [[[-700, -200], [200, 60], [1700, -120]], 16]]) {
    for (const [lw, c] of [[ww + 6, '#f0c674'], [ww, '#ffe3a3']]) {
      g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1], ...pts[2]); g.stroke();
    }
  }
  // names
  g.fillStyle = 'rgba(93,90,115,.28)';
  for (let i = 0; i < 26; i++) { const nx = -500 + R() * 2000, ny = -400 + R() * 1800; g.beginPath(); g.roundRect(nx, ny, 50 + R() * 40, 10, 5); g.fill(); }
  g.restore();
  return M;
}

/** A sparkline through values (0..1) in a rect, drawn up to p, with a soft area below. */
export function sparkline(g, x, y, w, h, vals, p, color = '#5b4cf0') {
  const n = vals.length - 1, end = clamp(p) * n;
  const pt = i => [x + i / n * w, y + h - vals[Math.min(n, Math.max(0, i))] * h];
  const at = t => { const i = Math.floor(t), f = t - i; if (i >= n) return pt(n); const a = pt(i), b = pt(i + 1); return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };
  if (end <= 0) return;
  const path = () => { g.moveTo(...pt(0)); for (let i = 1; i <= Math.floor(end); i++) g.lineTo(...pt(i)); g.lineTo(...at(end)); };
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, color + '55'); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.beginPath(); path(); g.lineTo(at(end)[0], y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
  g.strokeStyle = color; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); path(); g.stroke();
  const [ex, ey] = at(end); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 6, 0, 7); g.fill(); g.strokeStyle = color; g.lineWidth = 3.5; g.stroke();
}

/**
 * Confetti from (x, y) set off at t0: `n` small pieces in the app's colours thrown up in a fan,
 * falling and turning, gone after two seconds. Window units.
 */
export function confetti(g, x, y, t0, time, { n = 46, seed = 3, spread = 1, power = 1 } = {}) {
  const t = time - t0;
  if (t <= 0 || t > 2.2) return;
  const R = rng(seed), cols = ['#5b4cf0', '#ffc53d', '#1fb487', '#2f8cff', '#e5488c', '#ff6b57'];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (R() - .5) * 1.9 * spread, v = (380 + R() * 420) * power, spin = (R() - .5) * 14, c = cols[i % cols.length], kind = R();
    const px = x + Math.cos(a) * v * t * (1 - t * .25), py = y + Math.sin(a) * v * t + 620 * t * t;
    const fade = 1 - smooth(1.4, 2.2, t);
    g.save(); g.globalAlpha *= fade * outCubic(t * 8); g.translate(px, py); g.rotate(spin * t + i);
    g.fillStyle = c;
    if (kind < .5) { g.scale(1, Math.cos(t * 9 + i)); g.fillRect(-6, -3.5, 12, 7); }
    else if (kind < .8) { g.beginPath(); g.arc(0, 0, 4.5, 0, 7); g.fill(); }
    else { g.strokeStyle = c; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 8, 0, 2.2); g.stroke(); }
    g.restore();
  }
}
