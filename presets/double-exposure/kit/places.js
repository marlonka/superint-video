/**
 * double-exposure places: the pictures of the second exposure, photographed in black and white.
 * Every place is built once per size from seeded noise as a stack of planes (sky, far ranges,
 * forest, water, the near shore), each a cached canvas, and drawn per frame with parallax:
 * `place.draw(g, time, cam)` with `cam = { pan, rise, zoom, cx, cy }` (pan and rise in px at
 * the nearest plane, zoom about (cx, cy)).
 *
 * The planes follow aerial perspective, which is what makes them read as a photograph: each
 * range is lighter and flatter than the one before it, darkest at its crest and paling into the
 * mist of its valley; forests are spruces whose tops make the crest jagged; water mirrors what
 * stands over it, broken by ripples and darker toward the viewer. What moves: mist drifting along
 * the valleys, a boat with its wake, smoke from a chimney, birds, lamps and windows lighting up,
 * cars' lights on a bridge.
 *
 * Values are greys (0 black … 1 white); the only colour is lamp light (TONE.lamp).
 */
import { TAU, clamp, lerp, smooth, rng, wobble, canvas, cached, grey, rgba, TONE, random } from './film.js';

// ---------------------------------------------------------------- noise and lines

/** 1D value noise in [0, 1], smooth, seeded. */
function vn(seed, x) { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(random(seed, i), random(seed, i + 1), s); }
/** A ridge profile: y at x for a range with crest `base`, height `amp` and roughness. */
function ridgeAt(seed, x, { base, amp, scale, sharp = 1.4, oct = 5 }) {
  let s = 0, a = 1, f = 1 / scale, n = 0;
  for (let o = 0; o < oct; o++) { const v = vn(`${seed}:${o}`, x * f); s += a * Math.pow(1 - Math.abs(v * 2 - 1), sharp); n += a; a *= 0.48; f *= 2.1; }
  return base - amp * (s / n);
}
function line(seed, x0, x1, step, o) { const pts = []; for (let x = x0; x <= x1 + step; x += step) pts.push([x, ridgeAt(seed, x, o)]); return pts; }

/** A spruce from its base (x, y), `h` tall, `w` wide at the bottom tier, tiers drooping. */
export function spruce(g, x, y, h, w, R) {
  const n = Math.max(3, Math.round(h / Math.max(2.2, w * 0.28)));
  g.moveTo(x, y - h);
  const side = s => {
    const pts = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, ty = y - h + h * Math.pow(t, 0.95) * 0.94, tw = (w / 2) * t * (0.75 + R() * 0.5);
      pts.push([x + s * tw, ty + h * 0.03 * (0.5 + R())], [x + s * tw * (0.25 + R() * 0.15), ty - h * 0.02]);
    }
    return pts;
  };
  const r = side(1), l = side(-1).reverse();
  for (const p of r) g.lineTo(p[0], p[1]);
  g.lineTo(x + w * 0.06, y); g.lineTo(x - w * 0.06, y);
  for (const p of l) g.lineTo(p[0], p[1]);
  g.closePath();
}

/** A broadleaf crown (a round tree) from its base. */
function crownTree(g, x, y, h, w, R) {
  g.moveTo(x - w * 0.04, y); g.lineTo(x - w * 0.04, y - h * 0.35);
  const k = 9, cy = y - h * 0.62;
  for (let i = 0; i <= k; i++) { const a = Math.PI + (i / k) * Math.PI, r = (0.5 + R() * 0.12); g.lineTo(x + Math.cos(a) * w * r, cy + Math.sin(a) * h * 0.4 * r * 1.6); }
  g.lineTo(x + w * 0.04, y - h * 0.35); g.lineTo(x + w * 0.04, y); g.closePath();
}

/** A soft cloud of mist: many faint ellipses, cached by key. */
function mistBand(key, w, h, seed, density = 1) {
  return cached(`mist:${key}:${w}x${h}`, () => {
    const c = canvas(w, h), g = c.getContext('2d'), R = rng(seed);
    for (let i = 0; i < 70 * density; i++) {
      const x = R() * w, y = h * (0.35 + R() * 0.4), rx = w * (0.04 + R() * 0.09), ry = h * (0.12 + R() * 0.2);
      const gr = g.createRadialGradient(x, y, 0, x, y, rx);
      gr.addColorStop(0, 'rgba(255,255,255,0.11)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
    return c;
  });
}

// ---------------------------------------------------------------- a place: planes with parallax

class Place {
  constructor(W, H, { margin = 0.22 } = {}) {
    this.W = W; this.H = H; this.mx = Math.round(W * margin); this.my = Math.round(H * 0.08);
    this.planes = []; this.live = [];
  }
  /** A plane at depth d (0 sky … 1 nearest), painted once by paint(g, ox, oy, R) on a canvas with margins. */
  plane(key, d, paint, seed) {
    const W = this.W, H = this.H, mx = this.mx, my = this.my;
    const c = cached(`plane:${key}:${W}x${H}`, () => {
      const cv = canvas(W + mx * 2, H + my * 2), g = cv.getContext('2d');
      g.translate(mx, my); paint(g, rng(`${seed}:${key}`)); return cv;
    });
    this.planes.push({ c, d });
    return c;
  }
  /** Something drawn per frame between planes: fn(g, time) in place px, at depth d. */
  living(d, fn) { this.live.push({ d, fn }); }
  draw(g, time, { pan = 0, rise = 0, zoom = 1, cx = this.W / 2, cy = this.H / 2 } = {}) {
    const items = [...this.planes.map(p => ({ ...p, k: 0 })), ...this.live.map(l => ({ ...l, k: 1 }))].sort((a, b) => a.d - b.d || a.k - b.k);
    g.save();
    g.translate(cx, cy); g.scale(zoom, zoom); g.translate(-cx, -cy);
    for (const it of items) {
      const ox = -pan * it.d, oy = -rise * it.d;
      if (it.k === 0) g.drawImage(it.c, ox - this.mx, oy - this.my);
      else { g.save(); g.translate(ox, oy); it.fn(g, time); g.restore(); }
    }
    g.restore();
  }
}

// ---------------------------------------------------------------- the valley

/**
 * Light and shade on a range: every summit has a face turned from the sun, under the crest that
 * runs down from it to the next saddle, parted from the lit face by a spur that runs diagonally
 * down from the summit. The shade is deepest under the crest and fades on the way down, so the
 * faces read as planes of rock and never as curtains.
 */
function shadeRange(g, pts, base, sunSide, k, u, R, win) {
  const n = pts.length, peaks = [];
  // only the summits: highest within `win` points either side
  for (let i = 1; i < n - 1; i++) {
    let top = true;
    for (let q = Math.max(0, i - win); q <= Math.min(n - 1, i + win) && top; q++) if (pts[q][1] < pts[i][1]) top = false;
    if (top) peaks.push(i);
  }
  g.save();
  g.filter = `blur(${(0.3 * u).toFixed(1)}px)`;
  for (const i of peaks) {
    const [px, py] = pts[i], drop = base - py;
    if (drop < 3 * u) continue;
    const dir = -sunSide;
    // follow the crest away from the sun down to its saddle
    let lowest = i;
    for (let q = i; q > 0 && q < n - 1 && Math.abs(q - i) < win * 1.6; q += dir) { if (pts[q][1] > pts[lowest][1]) lowest = q; if (pts[q][1] < pts[lowest][1] - drop * 0.25) break; }
    const j = lowest, [sx, sy] = pts[j];
    if (Math.abs(sx - px) < 2 * u) continue;
    // the spur: from the summit down and out toward the saddle's side
    const reach = drop * (0.5 + R() * 0.25), end = [px + (sx - px) * (0.3 + R() * 0.25), py + reach];
    const spur = [];
    for (let s2 = 0; s2 <= 10; s2++) { const t = s2 / 10; spur.push([lerp(px, end[0], t * t * 0.4 + t * 0.6) + (R() - 0.5) * u * 0.35 * t, py + reach * t]); }
    const face = new Path2D(); face.moveTo(px, py);
    for (let q = i; q !== j; q += dir) face.lineTo(pts[q][0], pts[q][1]);
    face.lineTo(sx, sy);
    face.lineTo(lerp(sx, end[0], 0.5), lerp(sy, end[1], 0.7) + reach * 0.15);
    for (let s2 = spur.length - 1; s2 >= 0; s2--) face.lineTo(spur[s2][0], spur[s2][1]);
    face.closePath();
    const gr = g.createLinearGradient(0, py, 0, py + reach * 1.1);
    gr.addColorStop(0, grey(0, 0.2 * k)); gr.addColorStop(0.5, grey(0, 0.1 * k)); gr.addColorStop(1, grey(0, 0));
    g.fillStyle = gr; g.fill(face);
    // the lit flank beside the spur
    const gl = g.createLinearGradient(0, py, 0, py + reach * 0.7);
    gl.addColorStop(0, grey(1, 0.12 * k)); gl.addColorStop(1, grey(1, 0));
    g.strokeStyle = gl; g.lineWidth = 0.4 * u;
    g.beginPath(); spur.forEach((p, q) => (q ? g.lineTo(p[0] - dir * 0.35 * u, p[1]) : g.moveTo(p[0] - dir * 0.35 * u, p[1]))); g.stroke();
  }
  g.restore();
}

/**
 * A mountain valley with a lake, seen across the water: sky with a low sun, three ranges paling
 * into mist with light and shade down their faces, a dark spruce forest on the near shore with a
 * few tall trees rising out of it, a cabin with a lit window and smoke, a boat drawing its wake,
 * reeds in front. `hz` is the waterline (fraction of H); `hour` 'morning' (high key, mist) or
 * 'dusk' (a darker sky, the sun and the window warm) or 'night' (a moon for the sun, stars, the
 * window the only warm light); `sun` x fraction or null; `tall` the x
 * fractions and heights (fractions of H) of the tallest spruces.
 */
export function valley(W, H, { seed = 'valley', hz = 0.62, hour = 'morning', sun = 0.7, sunY = null, cabin = 0.24, boat = true, peaks = 1, tall = [[0.2, 0.2], [0.8, 0.24]] } = {}) {
  const key = `${seed}:${hz}:${hour}:${sun}:${sunY}:${cabin}:${peaks}:${JSON.stringify(tall)}`;
  const P = new Place(W, H);
  const u = Math.min(W, H) / 100, wx = W + P.mx * 2, y0 = hz * H;
  const night = hour === 'night', dusk = hour === 'dusk' || night;
  const T = night
    ? { skyTop: 0.13, skyLow: 0.42, ranges: [0.36, 0.27, 0.18], mist: 0.46, forest: 0.05, near: 0.03, cloud: 0.36 }
    : dusk
    ? { skyTop: 0.36, skyLow: 0.86, ranges: [0.64, 0.5, 0.34], mist: 0.78, forest: 0.09, near: 0.05, cloud: 0.5 }
    : { skyTop: 0.6, skyLow: 0.94, ranges: [0.8, 0.65, 0.47], mist: 0.92, forest: 0.11, near: 0.06, cloud: 0.98 };
  const sunX = sun == null ? null : sun * W, sy = sunY != null ? sunY * H : y0 - (dusk ? 0.16 : 0.3) * H;
  const side = sunX == null || sunX > W * 0.5 ? 1 : -1;
  // the sky: a gradient, high soft cloud, the sun and its glow
  P.plane(`${key}:sky`, 0.02, (g, R) => {
    const gr = g.createLinearGradient(0, -P.my, 0, y0);
    gr.addColorStop(0, grey(T.skyTop)); gr.addColorStop(0.6, grey(lerp(T.skyTop, T.skyLow, 0.7))); gr.addColorStop(1, grey(T.skyLow));
    g.fillStyle = gr; g.fillRect(-P.mx, -P.my, wx, y0 + P.my + 2);
    for (let i = 0; i < 46; i++) {
      const x = -P.mx + R() * wx, y = -P.my + Math.pow(R(), 0.8) * (y0 * 0.62 + P.my), rx = (6 + R() * 20) * u, ry = rx * (0.1 + R() * 0.12);
      const lightCloud = R() < 0.6;
      const c = g.createRadialGradient(x, y, 0, x, y, rx);
      c.addColorStop(0, lightCloud ? grey(T.cloud, 0.28) : grey(T.skyTop * 0.8, 0.2)); c.addColorStop(1, grey(0.5, 0));
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = c; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
    if (sunX != null) {
      const r = (night ? 3 : dusk ? 3.8 : 3.2) * u;
      if (night) {
        // stars, and the moon: a pale disc in a cool halo
        for (let i = 0; i < 160; i++) { const x = -P.mx + R() * wx, y = -P.my + R() * (y0 * 0.7 + P.my), a = 0.25 + R() ** 3 * 0.75; g.fillStyle = grey(1, a); g.fillRect(x, y, Math.max(1, 0.13 * u * (0.6 + R())), Math.max(1, 0.13 * u * (0.6 + R()))); }
        const halo = g.createRadialGradient(sunX, sy, 0, sunX, sy, r * 9);
        halo.addColorStop(0, grey(0.95, 0.5)); halo.addColorStop(0.25, grey(0.8, 0.16)); halo.addColorStop(1, grey(0.8, 0));
        g.fillStyle = halo; g.fillRect(sunX - r * 9, sy - r * 9, r * 18, r * 18);
        g.fillStyle = '#f4efe4'; g.beginPath(); g.arc(sunX, sy, r, 0, TAU); g.fill();
        g.fillStyle = grey(0.78, 0.35); g.beginPath(); g.arc(sunX - r * 0.3, sy - r * 0.2, r * 0.28, 0, TAU); g.arc(sunX + r * 0.35, sy + r * 0.3, r * 0.2, 0, TAU); g.fill();
      } else {
        const glow = g.createRadialGradient(sunX, sy, 0, sunX, sy, r * 12);
        glow.addColorStop(0, rgba(dusk ? TONE.lamp : '#fff3dc', dusk ? 0.75 : 0.85)); glow.addColorStop(0.18, rgba(dusk ? TONE.lamp : '#fff3dc', 0.32)); glow.addColorStop(1, grey(1, 0));
        g.fillStyle = glow; g.fillRect(sunX - r * 12, sy - r * 12, r * 24, r * 24);
        g.fillStyle = dusk ? TONE.core : '#fffaf0'; g.beginPath(); g.arc(sunX, sy, r, 0, TAU); g.fill();
      }
    }
  }, seed);
  // three ranges, far to near, paling into the valley's mist
  const ranges = [
    { d: 0.08, base: y0 - 0.17 * H * peaks, amp: 0.2 * H * peaks, scale: 0.3 * W, sharp: 1.9, tone: T.ranges[0] - 0.04, fall: 0.16 * H, trees: 0 },
    { d: 0.16, base: y0 - 0.08 * H * peaks, amp: 0.15 * H * peaks, scale: 0.2 * W, sharp: 1.5, tone: T.ranges[1], fall: 0.13 * H, trees: 0.3 },
    { d: 0.3, base: y0 - 0.03 * H, amp: 0.11 * H * peaks, scale: 0.15 * W, sharp: 1.25, tone: T.ranges[2], fall: 0.1 * H, trees: 0.85 },
  ];
  ranges.forEach((r, i) => {
    const o = { base: r.base, amp: r.amp, scale: r.scale, sharp: r.sharp };
    P.plane(`${key}:range${i}`, r.d, (g, R) => {
      const pts = line(`${seed}:r${i}`, -P.mx, W + P.mx, 4, o);
      const top = Math.min(...pts.map(p => p[1]));
      const gr = g.createLinearGradient(0, top, 0, y0 + 2);
      gr.addColorStop(0, grey(r.tone - 0.05)); gr.addColorStop(clamp((r.base - top) / (y0 - top + 1)), grey(r.tone));
      gr.addColorStop(1, grey(lerp(r.tone, T.mist, 0.8)));
      g.fillStyle = gr;
      const shape = new Path2D(); shape.moveTo(pts[0][0], y0 + 4); for (const p of pts) shape.lineTo(p[0], p[1]); shape.lineTo(pts[pts.length - 1][0], y0 + 4); shape.closePath();
      g.fill(shape);
      g.save(); g.clip(shape);
      shadeRange(g, pts, y0, sunX != null && sunX < W / 2 ? -1 : 1, 1.25 - i * 0.25, u, R, Math.round(r.scale * 0.22 / 4));
      // forest texture down the nearer faces
      if (i === 2) {
        for (let k = 0; k < 2400; k++) {
          const x = -P.mx + R() * wx, yc = ridgeAt(`${seed}:r${i}`, x, o), y = yc + Math.pow(R(), 1.4) * (y0 - yc);
          g.fillStyle = grey(r.tone - 0.1 + R() * 0.08, 0.35 * (1 - (y - yc) / (y0 - yc + 1)));
          const th = (0.35 + R() * 0.5) * u; g.beginPath(); spruce(g, x, y, th, th * 0.45, R); g.fill();
        }
      }
      // mist at the foot
      const m = g.createLinearGradient(0, y0 - r.fall * 0.7, 0, y0 + 2);
      m.addColorStop(0, grey(T.mist, 0)); m.addColorStop(1, grey(T.mist, 0.7));
      g.fillStyle = m; g.fillRect(-P.mx, y0 - r.fall * 0.7, wx, r.fall * 0.7 + 2);
      g.restore();
      // trees along the crest: their tops make it jagged
      if (r.trees > 0) {
        g.fillStyle = grey(r.tone - 0.07);
        const th = (0.45 + i * 0.55) * u, step = th * 0.32;
        g.beginPath();
        for (let x = -P.mx; x < W + P.mx; x += step * (0.6 + R() * 0.8)) {
          const y = ridgeAt(`${seed}:r${i}`, x, o);
          if (R() < r.trees) spruce(g, x, y + th * 0.3, th * (0.6 + R() * 0.9), th * 0.42, R);
        }
        g.fill();
      }
    }, seed);
    // mist drifting along the valley in front of each range
    if (i > 0) {
      const mb = mistBand(`${key}:${i}`, Math.round(wx * 1.6), Math.round(0.16 * H), `${seed}:mist${i}`, 1.2);
      P.living(r.d + 0.01, (g, t) => {
        const off = ((t * (5 + i * 4) * u) % (wx * 0.6));
        g.save(); g.globalAlpha = dusk ? 0.5 : 0.85;
        g.drawImage(mb, -P.mx - off, y0 - 0.12 * H - (2 - i) * 0.03 * H); g.restore();
      });
    }
  });
  // the forest on the near shore: dense spruces, dark, with a few tall ones rising out of it
  const slope = x => y0 - 0.015 * H - 0.07 * H * vn(`${seed}:fs`, x / (0.12 * W)) - 0.03 * H * vn(`${seed}:fs2`, x / (0.035 * W));
  P.plane(`${key}:forest`, 0.5, (g, R) => {
    g.fillStyle = grey(T.forest + 0.05);
    g.beginPath(); g.moveTo(-P.mx, y0 + 2); for (let x = -P.mx; x <= W + P.mx; x += 6) g.lineTo(x, slope(x) + 1.5 * u); g.lineTo(W + P.mx, y0 + 2); g.closePath(); g.fill();
    for (let row = 0; row < 3; row++) {
      const th = (2.4 + row * 1.6) * u;
      g.fillStyle = grey(T.forest + 0.1 - row * 0.05);
      g.beginPath();
      for (let x = -P.mx; x < W + P.mx; x += th * 0.22 * (0.6 + R() * 0.8)) {
        const y = slope(x) + row * 1.3 * u + R() * 0.8 * u;
        spruce(g, x, Math.min(y0, y + th * 0.3), th * (0.55 + R() * 0.8), th * 0.4, R);
      }
      g.fill();
    }
    // the tall ones: groups of old spruces that stand far above the rest
    g.fillStyle = grey(T.forest - 0.02);
    for (const [fx, fh] of tall) {
      g.beginPath();
      for (let k = 0; k < 7; k++) {
        const x = fx * W + (R() - 0.5) * 9 * u, h = fh * H * (0.45 + R() * 0.55);
        spruce(g, x, y0 + 0.5 * u, h, h * (0.2 + R() * 0.06), R);
      }
      g.fill();
    }
    const m = g.createLinearGradient(0, y0 - 0.035 * H, 0, y0 + 2);
    m.addColorStop(0, grey(T.mist, 0)); m.addColorStop(1, grey(T.mist, 0.6));
    g.fillStyle = m; g.fillRect(-P.mx, y0 - 0.035 * H, wx, 0.035 * H + 2);
  }, seed);
  // the lake: the sky and the shore mirrored, broken and darkened toward us
  P.plane(`${key}:lake`, 0.6, (g, R) => {
    const above = canvas(wx, y0 + P.my), a = above.getContext('2d');
    a.translate(P.mx, P.my);
    for (const pl of P.planes) a.drawImage(pl.c, -P.mx, -P.my);
    const h = H - y0 + P.my;
    for (let y = 0; y < h; y += 2) {
      const src = y0 + P.my - 1 - y * 0.95;
      if (src < 0) break;
      const off = Math.sin(y * 0.11 + vn(`${seed}:rip`, y * 0.03) * 5) * (0.15 + y / h * 1.1) * u * 0.3;
      g.drawImage(above, 0, src, wx, 2, -P.mx + off, y0 + y, wx, 2.4);
    }
    const dk = g.createLinearGradient(0, y0, 0, H + P.my);
    dk.addColorStop(0, grey(0, 0.1)); dk.addColorStop(0.35, grey(0, 0.38)); dk.addColorStop(1, grey(0, 0.78));
    g.fillStyle = dk; g.fillRect(-P.mx, y0, wx, h);
    for (let i = 0; i < 320; i++) {
      const y = y0 + Math.pow(R(), 1.6) * h, x = -P.mx + R() * wx, l = (1 + R() * 7) * u * (0.4 + (y - y0) / (H - y0));
      g.fillStyle = R() < 0.6 ? grey(1, 0.06 + 0.08 * R()) : grey(0, 0.1);
      g.fillRect(x, y, l, Math.max(1, 0.12 * u * (0.5 + (y - y0) / (H - y0))));
    }
    g.fillStyle = grey(T.mist, 0.22); g.fillRect(-P.mx, y0 - 1, wx, Math.max(1.5, 0.12 * u));
  }, seed);
  // the sun's path on the water, glittering
  if (sunX != null) {
    P.living(0.61, (g, t) => {
      const R = rng(`${seed}:glit:${Math.floor(t * 12)}`);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 70; i++) {
        const fy = Math.pow(R(), 1.5), y = y0 + fy * (H - y0) * 0.8, spread = (1 + fy * 7) * u;
        const x = sunX + (R() - 0.5) * spread * 2;
        g.fillStyle = night ? grey(0.95, 0.45 * (1 - fy)) : dusk ? rgba(TONE.lamp, 0.45 * (1 - fy)) : grey(1, 0.4 * (1 - fy));
        g.fillRect(x, y, (0.6 + R() * 2.2) * u * (0.5 + fy), Math.max(1, 0.12 * u));
      }
      g.restore();
    });
  }
  // Light through a break in the clouds drifts across the distant ridges.
  if (!night && sunX != null) P.living(0.38, (g, t) => {
    const R = rng(seed + '-light');
    for (let i = 0; i < 10; i++) {
      const foot = sunX - side * (0.25 + 0.95 * R() + 0.14 * Math.sin(t * 0.8)) * (y0 - sy);
      const width = u * (1.2 + 11 * R()), a = 0.032 + R() * 0.045;
      const light = g.createLinearGradient(0, sy, 0, y0);
      light.addColorStop(0, grey(1, 0)); light.addColorStop(0.64, grey(1, a)); light.addColorStop(1, grey(1, 0));
      g.fillStyle = light; g.beginPath(); g.moveTo(sunX, sy);
      g.lineTo(foot - width, y0); g.lineTo(foot + width, y0); g.fill();
    }
  });
  // a cabin on the shore with a lit window and smoke
  if (cabin != null) {
    const cx = cabin * W, cy = y0 - 0.004 * H, s = 3.15 * u;
    P.living(0.52, (g, t) => {
      g.fillStyle = grey(0.08);
      g.beginPath(); g.moveTo(cx - s * 1.5, cy); g.lineTo(cx - s * 1.5, cy - s); g.lineTo(cx - s * 0.1, cy - s * 1.95); g.lineTo(cx + s * 1.3, cy - s); g.lineTo(cx + s * 1.3, cy); g.closePath(); g.fill();
      g.fillRect(cx + s * 0.5, cy - s * 2.0, s * 0.32, s * 0.7);
      g.fillRect(cx - s * 2.2, cy - s * 0.12, s * 4.4, s * 0.14);
      // Timber landing stage, posts and their irregular reflected edges.
      g.fillRect(cx + 1.2*s, cy - 0.08*s, 4.7*s, 0.17*s);
      for (let i = 0; i < 4; i++) {
        const px = cx + (2 + 1.2 * i) * s;
        g.fillStyle = grey(0.11); g.fillRect(px, cy - s * 0.5, s * 0.11, s * 0.8);
        for (let j = 0; j < 5; j++) {
          g.fillStyle = grey(0.05, 0.48 - 0.08 * j);
          g.fillRect(px + Math.sin(j * 6.7 + i + t * 3) * s * 0.1, cy + (0.32 + j * 0.12) * s, s * 0.23, s * 0.09);
        }
      }
      const lit = dusk ? 1 : 0.85;
      g.fillStyle = rgba(TONE.lamp, lit); g.fillRect(cx - s * 0.85, cy - s * 0.74, s * 0.52, s * 0.44);
      g.fillStyle = rgba(TONE.core, lit * 0.85); g.fillRect(cx - s * 0.78, cy - s * 0.68, s * 0.38, s * 0.32);
      g.fillStyle = grey(0.08); g.fillRect(cx - s * 0.62, cy - s * 0.74, s * 0.06, s * 0.44);
      const glow = g.createRadialGradient(cx - s * 0.6, cy - s * 0.5, 0, cx - s * 0.6, cy - s * 0.5, s * 2.6);
      glow.addColorStop(0, rgba(TONE.lamp, 0.3 * lit)); glow.addColorStop(1, rgba(TONE.lamp, 0));
      g.fillStyle = glow; g.fillRect(cx - s * 3.2, cy - s * 3.2, s * 6.4, s * 6.4);
      g.fillStyle = rgba(TONE.lamp, 0.4 * lit);
      for (let k = 0; k < 6; k++) g.fillRect(cx - s * 0.85 + Math.sin(t * 2 + k) * s * 0.2, cy + s * (0.3 + k * 0.32), s * 0.52 * (1 - k * 0.12), Math.max(1, s * 0.08));
      for (let k = 0; k < 9; k++) {
        const life = ((t * 0.16 + k / 9) % 1), px = cx + s * 0.66 + life * s * 5 + Math.sin(life * 5 + k) * s * 0.4, py = cy - s * 2.1 - life * s * 7;
        const r = s * (0.25 + life * 1.3), a = (1 - life) * 0.18;
        const sg = g.createRadialGradient(px, py, 0, px, py, r); sg.addColorStop(0, grey(0.9, a)); sg.addColorStop(1, grey(0.9, 0));
        g.fillStyle = sg; g.fillRect(px - r, py - r, r * 2, r * 2);
      }
    });
  }
  // a rowing boat crossing slowly, its wake opening behind it
  if (boat) {
    P.living(0.7, (g, t) => {
      const bx = W * (0.44 + 0.026 * t), by = y0 + (H - y0) * 0.3 + Math.sin(t * 2.2) * u * 0.2, s = 2.6 * u;
      g.strokeStyle = grey(1, 0.18); g.lineWidth = Math.max(1, 0.12 * u);
      for (let k = 1; k < 7; k++) { const d = k * s * 2.2; g.globalAlpha = 1 - k / 7; g.beginPath(); g.moveTo(bx - s * 1.4 - d, by + d * 0.12); g.lineTo(bx - s * 1.6, by + 0.2 * s); g.lineTo(bx - s * 1.4 - d, by - d * 0.04 + s * 0.3); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = grey(0.06);
      g.beginPath(); g.moveTo(bx - s * 1.9, by - s * 0.3); g.lineTo(bx + s * 1.9, by - s * 0.45); g.quadraticCurveTo(bx + s * 1.4, by + s * 0.25, bx, by + s * 0.25); g.quadraticCurveTo(bx - s * 1.3, by + s * 0.25, bx - s * 1.9, by - s * 0.3); g.fill();
      const st = Math.sin(t * 2.2) * 0.25;
      g.beginPath(); g.ellipse(bx + st * s * 0.4, by - s * 1.25, s * 0.28, s * 0.3, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(bx - s * 0.35, by - s * 0.3); g.lineTo(bx - s * 0.25 + st * s * 0.5, by - s * 1.05); g.lineTo(bx + s * 0.3 + st * s * 0.5, by - s * 1.0); g.lineTo(bx + s * 0.4, by - s * 0.3); g.fill();
      g.strokeStyle = grey(0.06); g.lineWidth = 0.18 * u;
      g.beginPath(); g.moveTo(bx - s * 1.8 - st * s, by + s * 0.3); g.lineTo(bx + s * 0.6, by - s * 0.75); g.stroke();
      g.fillStyle = grey(0.95, 0.14); g.fillRect(bx - s * 1.8, by + s * 0.35, s * 3.6, Math.max(1, 0.1 * u));
    });
  }
  // the near shore: a dark bank and reeds at the bottom edge, nearest of all
  P.plane(`${key}:near`, 1, (g, R) => {
    const by = H + P.my * 0.2;
    g.fillStyle = grey(T.near);
    g.beginPath(); g.moveTo(-P.mx, H + P.my);
    for (let x = -P.mx; x <= W + P.mx; x += 8) g.lineTo(x, by - (0.025 + 0.02 * vn(`${seed}:nb`, x / (0.08 * W))) * H);
    g.lineTo(W + P.mx, H + P.my); g.closePath(); g.fill();
    g.strokeStyle = grey(T.near); g.lineCap = 'round';
    for (let i = 0; i < 170; i++) {
      const x = -P.mx + R() * wx, h = (2 + R() * 6.5) * u, lean = (R() - 0.3) * 0.5;
      g.lineWidth = (0.12 + R() * 0.2) * u;
      g.beginPath(); g.moveTo(x, by - 0.02 * H); g.quadraticCurveTo(x + lean * h * 0.4, by - 0.02 * H - h * 0.6, x + lean * h, by - 0.02 * H - h); g.stroke();
    }
  }, seed);
  void side;
  P.horizon = y0; P.sun = sunX == null ? null : [sunX, sy];
  return P;
}

// ---------------------------------------------------------------- the city at dusk

/**
 * A city across a river at dusk: a far skyline in haze, towers whose windows light up one by
 * one, a bridge with its lamps and the lights of cars crossing, the river mirroring it all.
 * `hz` is the waterline (fraction of H); `lit` 0–1 how many windows are on (animate it).
 */
export function city(W, H, { seed = 'city', hz = 0.66, bridge = true, sky = 0.5, scale = 1 } = {}) {
  const key = `${seed}:${hz}:${bridge}:${sky}:${scale}`;
  const P = new Place(W, H, { margin: 0.18 });
  const u = Math.min(W, H) / 100, wx = W + P.mx * 2, y0 = hz * H;
  P.plane(`${key}:sky`, 0.02, (g, R) => {
    const gr = g.createLinearGradient(0, -P.my, 0, y0);
    gr.addColorStop(0, grey(sky * 0.75)); gr.addColorStop(0.7, grey(lerp(sky, 0.92, 0.6))); gr.addColorStop(1, grey(0.9));
    g.fillStyle = gr; g.fillRect(-P.mx, -P.my, wx, y0 + P.my + 2);
    const glow = g.createRadialGradient(W * 0.62, y0, 0, W * 0.62, y0, W * 0.5);
    glow.addColorStop(0, rgba(TONE.lamp, 0.22)); glow.addColorStop(1, rgba(TONE.lamp, 0));
    g.fillStyle = glow; g.fillRect(-P.mx, -P.my, wx, y0 + P.my);
    for (let i = 0; i < 14; i++) {
      const x = -P.mx + R() * wx, y = R() * y0 * 0.5, rx = (12 + R() * 28) * u, ry = rx * 0.08;
      const c = g.createRadialGradient(x, y, 0, x, y, rx); c.addColorStop(0, grey(0.45, 0.25)); c.addColorStop(1, grey(0.45, 0));
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = c; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
  }, seed);
  // buildings as rows: far (hazy, few lights) and near (darker, windows)
  const rows = [
    { d: 0.12, tone: 0.62, hMin: 0.04, hMax: 0.14, wMin: 2.5, wMax: 6, gap: 0.2, win: 0.2, towers: 0.08 },
    { d: 0.3, tone: 0.36, hMin: 0.06, hMax: 0.26, wMin: 3.5, wMax: 8, gap: 0.15, win: 0.5, towers: 0.18 },
  ];
  const windows = [];
  rows.forEach((r, ri) => {
    P.plane(`${key}:row${ri}`, r.d, (g, R) => {
      let x = -P.mx;
      while (x < W + P.mx) {
        const w = (r.wMin + R() * (r.wMax - r.wMin)) * u, tower = R() < r.towers;
        const h = (tower ? r.hMax * (0.9 + R() * 0.5) : r.hMin + R() * (r.hMax - r.hMin) * 0.6) * H * scale;
        const top = y0 - h - (ri ? 0 : 0.01 * H);
        g.fillStyle = grey(r.tone + (R() - 0.5) * 0.05);
        g.beginPath();
        const style = R();
        if (tower && style < 0.35) { // a stepped top with a mast
          g.rect(x, top + 0.04 * h, w, h); g.rect(x + w * 0.15, top, w * 0.7, h); g.rect(x + w * 0.45, top - 0.12 * h, w * 0.1, 0.13 * h);
        } else if (tower && style < 0.6) { // a spire
          g.rect(x, top, w, h); g.moveTo(x + w * 0.2, top); g.lineTo(x + w * 0.5, top - 0.22 * h); g.lineTo(x + w * 0.8, top);
        } else if (style < 0.12) { // a dome
          g.rect(x, top, w, h); g.moveTo(x + w * 0.1, top); g.arc(x + w * 0.5, top, w * 0.4, Math.PI, 0);
        } else g.rect(x, top, w, h + 2);
        g.fill();
        // windows: a grid, some lit (recorded so they can switch on), the rest a shade darker
        const cw2 = Math.max(2, 0.5 * u * (ri ? 1 : 0.6)), ch = cw2 * 1.3, gx = cw2 * 2, gy = ch * 1.9;
        for (let yy = top + gy; yy < y0 - gy * 0.6; yy += gy) for (let xx = x + gx * 0.6; xx < x + w - gx * 0.5; xx += gx) {
          if (R() < r.win) windows.push({ x: xx, y: yy, w: cw2, h: ch, d: r.d, on: R(), warm: 0.5 + R() * 0.5 });
          else if (ri) { g.fillStyle = grey(r.tone - 0.06); g.fillRect(xx, yy, cw2, ch); }
        }
        x += w + r.gap * u * R() * 3;
      }
      // haze at the foot
      const m = g.createLinearGradient(0, y0 - 0.06 * H, 0, y0);
      m.addColorStop(0, grey(0.8, 0)); m.addColorStop(1, grey(0.8, ri ? 0.35 : 0.55));
      g.fillStyle = m; g.fillRect(-P.mx, y0 - 0.06 * H, wx, 0.06 * H);
    }, seed);
  });
  // windows switching on (lit = share of windows on), drawn per frame at their plane's depth
  for (const d of [0.12, 0.3]) {
    P.living(d + 0.001, (g, t) => {
      const lit = P.lit ?? 1;
      for (const w of windows) {
        if (w.d !== d || w.on > lit) continue;
        const a = clamp((lit - w.on) * 8) * (d < 0.2 ? 0.55 : 0.95);
        g.fillStyle = rgba(TONE.lamp, a * w.warm); g.fillRect(w.x, w.y, w.w, w.h);
        g.fillStyle = rgba(TONE.core, a * 0.6 * w.warm); g.fillRect(w.x + w.w * 0.2, w.y + w.h * 0.2, w.w * 0.6, w.h * 0.6);
      }
    });
  }
  // the river: the city mirrored, streaked with the windows' light
  P.plane(`${key}:river`, 0.45, (g, R) => {
    const above = canvas(wx, y0 + P.my), a = above.getContext('2d');
    a.translate(P.mx, P.my);
    for (const pl of P.planes) a.drawImage(pl.c, -P.mx, -P.my);
    const h = H - y0 + P.my;
    for (let y = 0; y < h; y += 2) {
      const src = y0 + P.my - 1 - y * 0.85;
      if (src < 0) break;
      const off = Math.sin(y * 0.33 + vn(`${seed}:rip`, y * 0.07) * 7) * (0.4 + y / h * 3) * u * 0.35;
      g.drawImage(above, 0, src, wx, 2, -P.mx + off, y0 + y, wx, 2.4);
    }
    const dk = g.createLinearGradient(0, y0, 0, H + P.my);
    dk.addColorStop(0, grey(0, 0.15)); dk.addColorStop(1, grey(0, 0.7));
    g.fillStyle = dk; g.fillRect(-P.mx, y0, wx, h);
  }, seed);
  // light on the water: streaks under the lit windows, trembling
  P.living(0.46, (g, t) => {
    const lit = P.lit ?? 1, R = rng(`${seed}:wat:${Math.floor(t * 12)}`);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const w of windows) {
      if (w.d < 0.2 || w.on > lit || w.on > 0.55) continue;
      const len = (y0 - w.y) * 0.5;
      for (let k = 0; k < 5; k++) {
        const yy = y0 + (y0 - w.y) * 0.85 * (0.15 + k * 0.17) + R() * 2;
        if (yy > H) break;
        g.fillStyle = rgba(TONE.lamp, 0.16 * w.warm * (1 - k / 5));
        g.fillRect(w.x - u * 0.3 + Math.sin(t * 3 + w.x + k) * u * 0.3, yy, w.w + u * 0.6 * (1 + k * 0.4), Math.max(1, 0.12 * u));
      }
      void len;
    }
    g.restore();
  });
  // the bridge: a deck on piers and two cables, lamps, and cars' lights crossing
  if (bridge) {
    const by = y0 - 0.035 * H, d = 0.62;
    P.plane(`${key}:bridge`, d, (g, R) => {
      g.fillStyle = grey(0.1); g.strokeStyle = grey(0.1);
      g.fillRect(-P.mx, by, wx, 0.012 * H);
      const towers = [W * 0.22, W * 0.72];
      for (const tx of towers) { g.fillRect(tx - 0.6 * u, by - 0.2 * H, 1.2 * u, 0.2 * H + (y0 - by) + 1); g.fillRect(tx - 1.4 * u, by - 0.2 * H, 2.8 * u, 0.8 * u); }
      g.lineWidth = Math.max(1, 0.16 * u);
      const cable = (x0, x1, sag) => { g.beginPath(); g.moveTo(x0, by - 0.2 * H); g.quadraticCurveTo((x0 + x1) / 2, by - 0.2 * H + sag, x1, by - 0.2 * H); g.stroke(); };
      cable(towers[0], towers[1], 0.34 * H); cable(-P.mx, towers[0], 0.26 * H); cable(towers[1], W + P.mx, 0.26 * H);
      g.lineWidth = Math.max(1, 0.07 * u);
      for (let x = -P.mx; x < W + P.mx; x += 1.6 * u) {
        const seg = x < towers[0] ? [-P.mx, towers[0], 0.26] : x < towers[1] ? [towers[0], towers[1], 0.34] : [towers[1], W + P.mx, 0.26];
        const t = (x - seg[0]) / (seg[1] - seg[0]), yc = by - 0.2 * H + seg[2] * H * 2 * t * (1 - t) * 1;
        g.beginPath(); g.moveTo(x, yc); g.lineTo(x, by); g.stroke();
      }
      for (let x = -P.mx; x < W + P.mx; x += 6 * u) { g.fillStyle = TONE.core; g.fillRect(x, by - 0.9 * u, 0.35 * u, 0.35 * u); }
    }, seed);
    P.living(d + 0.001, (g, t) => {
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const dir = i % 2 ? 1 : -1, sp = (5 + random(`${seed}:car`, i) * 4) * u, ph = random(`${seed}:carp`, i) * wx;
        const x = -P.mx + (((ph + dir * sp * t) % wx) + wx) % wx, y = by + (dir > 0 ? 0.3 : 0.6) * u;
        const col = dir > 0 ? rgba(TONE.core, 0.85) : 'rgba(255,90,60,0.7)';
        const tr = g.createLinearGradient(x, y, x - dir * 5 * u, y);
        tr.addColorStop(0, col); tr.addColorStop(1, 'rgba(255,200,150,0)');
        g.fillStyle = tr; g.fillRect(Math.min(x, x - dir * 5 * u), y - 0.12 * u, 5 * u, 0.28 * u);
      }
      g.restore();
    });
  }
  // the near quay: a dark wall and railing at the bottom of the frame, lamp posts
  P.plane(`${key}:quay`, 1, (g, R) => {
    const qy = H - 0.05 * H;
    g.fillStyle = grey(0.05); g.fillRect(-P.mx, qy, wx, H + P.my - qy);
    g.strokeStyle = grey(0.05); g.lineWidth = Math.max(1, 0.25 * u);
    g.beginPath(); g.moveTo(-P.mx, qy - 2.4 * u); g.lineTo(W + P.mx, qy - 2.4 * u); g.stroke();
    g.lineWidth = Math.max(1, 0.18 * u);
    for (let x = -P.mx; x < W + P.mx; x += 2.2 * u) { g.beginPath(); g.moveTo(x, qy); g.lineTo(x, qy - 2.4 * u); g.stroke(); }
    for (let x = -P.mx + 9 * u; x < W + P.mx; x += 24 * u) {
      g.fillStyle = grey(0.05); g.fillRect(x - 0.25 * u, qy - 12 * u, 0.5 * u, 12 * u);
      g.beginPath(); g.ellipse(x, qy - 12.3 * u, 0.9 * u, 0.6 * u, 0, 0, TAU); g.fill();
      const gl = g.createRadialGradient(x, qy - 12 * u, 0, x, qy - 12 * u, 4 * u); gl.addColorStop(0, rgba(TONE.core, 0.95)); gl.addColorStop(0.2, rgba(TONE.lamp, 0.4)); gl.addColorStop(1, rgba(TONE.lamp, 0));
      g.fillStyle = gl; g.fillRect(x - 4 * u, qy - 16 * u, 8 * u, 8 * u);
    }
  }, seed);
  P.horizon = y0; P.lit = 1;
  return P;
}
