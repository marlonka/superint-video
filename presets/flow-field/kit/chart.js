/**
 * flow-field: the printed world under the lines. Everything here is drawn in Canvas2D, in world
 * px, into the sheet's chart layer (ink.js `S.chart()`), so it moves with the camera and is
 * printed once per layout. The look is an engraved chart: a pale wash on land, relief in thin
 * contours with hachures down the steep slopes, a coast drawn as a firm line with a fine water
 * line beside it, shallow water as a lighter tint, a ruled neatline with ticks round the sheet.
 *
 *   const land = coast({ seed, box, at: [x, y], r, ... })   // an invented island or coast
 *   printLand(ctx, land, ink)                               // wash, relief, coast, water line
 *   neatline(ctx, box, ink)                                 // the sheet's ruled border
 *   section(ctx, shape, ink)                                // a solid in plan, hatched (a pier, a tower)
 *
 * Every place drawn here is invented (noise with a seed); nothing is a real map. Labels that a
 * user edits are HTML (see the blocks), pinned to world points with `S.at()`.
 */
import { fbm, noise3, seedOf, clamp, smooth, lerp } from './field.js';

/** The inks of the two sheets: what the chart prints in (sRGB hex). */
export const INKS = {
  paper: { ink: '#1d2733', line: '#2b3644', land: '#e2d3b2', landDeep: '#d3c098', shallow: '#e6e6d8', sea: '#ffffff', relief: '#6b5a3e', water: '#4d6a78', faint: '#9a8f7a', rule: '#26303c', red: '#b8371f' },
  night: { ink: '#c7d6e4', line: '#8fa6b9', land: '#0f1a27', landDeep: '#142233', shallow: '#071019', sea: '#000000', relief: '#3e5468', water: '#40667f', faint: '#2a3b4c', rule: '#7f95a8', red: '#ff7a52' },
};

// ---------------------------------------------------------------- land

/**
 * An invented coast: height in metres over the box from noise, raised round the centres in
 * `at` ([[x, y, r], …] px: islands or a mainland's bulge) and lowered toward `sea` (a
 * direction [dx, dy] where open water lies, or null). Returns {h(x, y), box, grid} with the
 * heights sampled every `cell` px for contours.
 */
export function coast({ seed = 'coast', box, at = [], sea = null, peak = 900, cell = 6, rough = 1 }) {
  const sd = seedOf(seed);
  const h = (x, y) => {
    let m = -1;
    for (const [cx, cy, r] of at) {
      const d = Math.hypot(x - cx, y - cy) / r;
      m = Math.max(m, 1 - d * d);
    }
    if (sea) {
      const [dx, dy, ox, oy, k] = sea;
      m = Math.max(m, -((x - ox) * dx + (y - oy) * dy) / k);
    }
    const n = fbm(x / 420, y / 420, 0.5, sd, 5) * 1.15 * rough + fbm(x / 120, y / 120, 2.5, sd + 9, 3) * 0.22 * rough;
    const s = m + n * 0.9;
    return s > 0 ? peak * Math.pow(s, 1.25) * (0.75 + 0.5 * (noise3(x / 260, y / 260, 7.7, sd) * 0.5 + 0.5)) : s * 160;
  };
  const nx = Math.ceil(box.w / cell) + 1, ny = Math.ceil(box.h / cell) + 1;
  const grid = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid[j * nx + i] = h(box.x + i * cell, box.y + j * cell);
  return { h, box, cell, nx, ny, grid };
}

/**
 * Contour lines of a sampled field at `level`: marching squares, joined into polylines
 * [[x, y, x, y, …], …] in world px.
 */
export function contour(land, level) {
  const { grid, nx, ny, cell, box } = land;
  const segs = [];
  const P = (i, j) => grid[j * nx + i];
  const ip = (a, b) => (level - a) / (b - a);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    const k = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
    if (k === 0 || k === 15) continue;
    const x = box.x + i * cell, y = box.y + j * cell;
    const T = [x + ip(a, b) * cell, y], R = [x + cell, y + ip(b, c) * cell], B = [x + ip(d, c) * cell, y + cell], Lf = [x, y + ip(a, d) * cell];
    const add = (p, q) => segs.push([p, q]);
    switch (k) {
      case 1: case 14: add(Lf, B); break;
      case 2: case 13: add(B, R); break;
      case 3: case 12: add(Lf, R); break;
      case 4: case 11: add(T, R); break;
      case 5: add(Lf, T); add(B, R); break;
      case 6: case 9: add(T, B); break;
      case 7: case 8: add(Lf, T); break;
      case 10: add(T, R); add(Lf, B); break;
    }
  }
  // join segments that share ends into polylines
  const key = p => `${Math.round(p[0] * 8)},${Math.round(p[1] * 8)}`;
  const ends = new Map();
  segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); (ends.get(k) || ends.set(k, []).get(k)).push(i); } });
  const used = new Uint8Array(segs.length), out = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1]];
    for (const dir of [1, 0]) {
      for (;;) {
        const tip = dir ? line[line.length - 1] : line[0];
        const next = (ends.get(key(tip)) || []).find(k => !used[k]);
        if (next === undefined) break;
        used[next] = 1;
        const s = segs[next], far = key(s[0]) === key(tip) ? s[1] : s[0];
        if (dir) line.push(far); else line.unshift(far);
      }
    }
    out.push(line.flat());
  }
  return out;
}

/** Chaikin-smooths a flat polyline twice (marching squares leaves corners at the cells). */
export function soften(flat, rounds = 2) {
  let p = flat;
  for (let r = 0; r < rounds; r++) {
    const n = p.length / 2, closed = n > 3 && Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 0.5;
    const q = closed ? [] : [p[0], p[1]];
    for (let i = 0; i < n - 1; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[i * 2 + 2], y1 = p[i * 2 + 3];
      q.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25, x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75);
    }
    if (closed) q.push(q[0], q[1]); else q.push(p[p.length - 2], p[p.length - 1]);
    p = q;
  }
  return p;
}

function stroke(ctx, flat) {
  ctx.beginPath();
  ctx.moveTo(flat[0], flat[1]);
  for (let i = 2; i < flat.length; i += 2) ctx.lineTo(flat[i], flat[i + 1]);
  ctx.stroke();
}

/** Fills the land (h > 0) from the sampled grid as a mask of cells, smoothed by the coast line. */
function landPath(ctx, land) {
  const lines = contour(land, 0).map(l => soften(l));
  ctx.beginPath();
  for (const l of lines) {
    ctx.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]);
  }
  return lines;
}

/**
 * Prints the land: a wash (deeper on high ground), relief contours every `step` m with an index
 * contour every fifth, hachures down the steepest slopes, then the coast as a firm line with a
 * thin water line beside it and a pale band of shallow water. `ink` is INKS.paper or INKS.night;
 * `u` is 1 vmin in px (line weights scale with it); `sparse` keeps the hachures to the steepest
 * slopes (under a busy field of lines).
 */
export function printLand(ctx, land, ink, { u = 10.8, step = 100, hachure = true, wash = true, shallow = true, sparse = false } = {}) {
  const { box } = land;
  const coastLines = contour(land, 0).map(l => soften(l));
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // shallow water: the coast drawn wide and pale under everything
  if (shallow) {
    ctx.strokeStyle = ink.shallow; ctx.lineWidth = 2.4 * u;
    for (const l of coastLines) stroke(ctx, l);
    ctx.strokeStyle = ink.water; ctx.globalAlpha = 0.5; ctx.lineWidth = 0.08 * u; ctx.setLineDash([0.5 * u, 0.5 * u]);
    for (const l of contour(land, -45).map(l2 => soften(l2))) stroke(ctx, l);
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  // the land's wash, from the sampled heights (a cell raster, smoothed by drawing it small and scaling up)
  if (wash) {
    const { nx, ny, grid, cell } = land;
    const img = new ImageData(nx, ny);
    const lo = hexRgb(ink.land), hi = hexRgb(ink.landDeep), sea = hexRgb(ink.sea);
    for (let c = 0; c < nx * ny; c++) {
      const v = grid[c], t = clamp(v / 900), k = v > 0 ? 1 : 0;
      const col = k ? lo.map((a, i) => lerp(a, hi[i], Math.pow(t, 0.8))) : sea;
      img.data[c * 4] = col[0]; img.data[c * 4 + 1] = col[1]; img.data[c * 4 + 2] = col[2]; img.data[c * 4 + 3] = k ? 255 : 0;
    }
    const cv = new OffscreenCanvas(nx, ny); cv.getContext('2d').putImageData(img, 0, 0);
    ctx.save();
    landPath(ctx, land); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, box.x - cell / 2, box.y - cell / 2, nx * cell, ny * cell);
    ctx.restore();
  }
  // hachures: short strokes down the fall line where the land is steep
  if (hachure) {
    const sd = 1234;
    ctx.strokeStyle = ink.relief; ctx.lineWidth = 0.07 * u;
    const gap = (sparse ? 0.85 : 0.55) * u;
    for (let y = box.y; y < box.y + box.h; y += gap) for (let x = box.x; x < box.x + box.w; x += gap) {
      const jx = x + (noise3(x * 0.13, y * 0.13, 1.1, sd)) * gap * 0.6, jy = y + (noise3(x * 0.13, y * 0.13, 4.2, sd)) * gap * 0.6;
      const h0 = land.h(jx, jy);
      if (h0 < 30) continue;
      const e = 2, gx = (land.h(jx + e, jy) - land.h(jx - e, jy)) / (2 * e), gy = (land.h(jx, jy + e) - land.h(jx, jy - e)) / (2 * e);
      const g = Math.hypot(gx, gy);
      const steep = smooth(sparse ? 1.6 : 0.9, 4.5, g);
      if (steep < (sparse ? 0.2 : 0.08)) continue;
      const len = (0.35 + 0.9 * steep) * u;
      ctx.globalAlpha = (0.25 + 0.65 * steep) * (sparse ? 0.7 : 1);
      ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(jx - gx / g * len, jy - gy / g * len); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // relief contours, the index contour firmer
  for (let lv = step; lv < 3000; lv += step) {
    const ls = contour(land, lv);
    if (!ls.length) break;
    const index = (lv / step) % 5 === 0;
    ctx.strokeStyle = ink.relief; ctx.globalAlpha = index ? 0.75 : 0.42; ctx.lineWidth = (index ? 0.11 : 0.065) * u;
    for (const l of ls) stroke(ctx, soften(l));
  }
  ctx.globalAlpha = 1;
  // the coast: a firm line, and a fine water line a little way out
  ctx.strokeStyle = ink.water; ctx.lineWidth = 0.06 * u; ctx.globalAlpha = 0.8;
  for (const l of contour(land, -14).map(l2 => soften(l2))) stroke(ctx, l);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ink.line; ctx.lineWidth = 0.17 * u;
  for (const l of coastLines) stroke(ctx, l);
  ctx.restore();
  return coastLines;
}

/** The sheet's border: a heavy outer rule, a fine inner rule, ticks every `tick` px between. */
export function neatline(ctx, box, ink, { u = 10.8, tick = 0, inset = 1.4 } = {}) {
  const { x, y, w, h } = box, g = inset * u;
  ctx.save();
  ctx.strokeStyle = ink.rule;
  ctx.lineWidth = 0.28 * u; ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = 0.08 * u; ctx.strokeRect(x + g, y + g, w - 2 * g, h - 2 * g);
  if (tick > 0) {
    ctx.lineWidth = 0.08 * u;
    for (let t = x + g + tick; t < x + w - g - 1; t += tick) {
      ctx.beginPath(); ctx.moveTo(t, y); ctx.lineTo(t, y + g); ctx.moveTo(t, y + h); ctx.lineTo(t, y + h - g); ctx.stroke();
    }
    for (let t = y + g + tick; t < y + h - g - 1; t += tick) {
      ctx.beginPath(); ctx.moveTo(x, t); ctx.lineTo(x + g, t); ctx.moveTo(x + w, t); ctx.lineTo(x + w - g, t); ctx.stroke();
    }
    // alternate segments of the frame band filled, as on an old chart
    ctx.fillStyle = ink.rule;
    let k = 0;
    for (let t = x + g; t < x + w - g - 1; t += tick, k++) if (k % 2) { ctx.fillRect(t, y + g * 0.38, Math.min(tick, x + w - g - t), g * 0.24); ctx.fillRect(t, y + h - g * 0.62, Math.min(tick, x + w - g - t), g * 0.24); }
    k = 0;
    for (let t = y + g; t < y + h - g - 1; t += tick, k++) if (k % 2) { ctx.fillRect(x + g * 0.38, t, g * 0.24, Math.min(tick, y + h - g - t)); ctx.fillRect(x + w - g * 0.62, t, g * 0.24, Math.min(tick, y + h - g - t)); }
  }
  ctx.restore();
}

/** A compass star at (x, y), `r` px: eight points, the north one marked. */
export function compass(ctx, x, y, r, ink, { u = 10.8 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ink.rule; ctx.lineWidth = 0.07 * u;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 4, L = i % 2 ? r * 0.55 : r, wd = i % 2 ? r * 0.08 : r * 0.13;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L);
      ctx.lineTo(Math.cos(a + side * Math.PI / 2) * wd, Math.sin(a + side * Math.PI / 2) * wd);
      ctx.closePath();
      ctx.fillStyle = side > 0 ? ink.rule : (ink === INKS.night ? '#000' : '#fff');
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

/** A scale bar from (x, y), `len` px, in `parts` alternating blocks. */
export function scalebar(ctx, x, y, len, ink, { u = 10.8, parts = 4 } = {}) {
  ctx.save();
  const hgt = 0.45 * u;
  ctx.strokeStyle = ink.rule; ctx.fillStyle = ink.rule; ctx.lineWidth = 0.07 * u;
  for (let i = 0; i < parts; i++) {
    const x0 = x + len * i / parts;
    if (i % 2 === 0) ctx.fillRect(x0, y, len / parts, hgt); else ctx.strokeRect(x0, y, len / parts, hgt);
  }
  ctx.strokeRect(x, y, len, hgt);
  ctx.restore();
}

/**
 * A solid seen in plan, cut and hatched (a bridge pier, a tower, a wing section): `shape` is a
 * Path2D in world px. Diagonal hatching at `gap` px inside a firm outline, a soft shadow on
 * the lee side.
 */
export function section(ctx, shape, ink, { u = 10.8, gap = 0.45, angle = -45, fill = null } = {}) {
  const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), R = 60 * u;
  ctx.save();
  ctx.fillStyle = fill || (ink === INKS.night ? '#0a1420' : '#f6f0e2');
  ctx.fill(shape);
  ctx.clip(shape);
  ctx.strokeStyle = ink.line; ctx.lineWidth = 0.06 * u; ctx.globalAlpha = 0.7;
  const bb = shapeBox(shape);
  ctx.beginPath();
  const cx = bb ? bb[0] : 0, cy = bb ? bb[1] : 0;
  for (let t = -R; t < R; t += gap * u) { ctx.moveTo(cx - s * t - c * R, cy + c * t - s * R); ctx.lineTo(cx - s * t + c * R, cy + c * t + s * R); }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = ink.ink; ctx.lineWidth = 0.2 * u; ctx.lineJoin = 'round';
  ctx.stroke(shape);
  ctx.restore();
}
// Path2D keeps no bounds; shapes made by `shapes` below carry theirs
function shapeBox(shape) { return shape.__c || null; }

/** Plan shapes for obstacles, as Path2D with their centre (pier, tower, wing, bluff body). */
export const shapes = {
  /** A bridge pier: a long round-ended block with a pointed cutwater upstream (flow to +x). */
  pier(x, y, len, wid) {
    const p = new Path2D(), r = wid / 2;
    p.moveTo(x - len / 2 - r * 1.2, y);
    p.lineTo(x - len / 2 + r * 0.2, y - r);
    p.lineTo(x + len / 2 - r, y - r);
    p.arc(x + len / 2 - r, y, r, -Math.PI / 2, Math.PI / 2);
    p.lineTo(x - len / 2 + r * 0.2, y + r);
    p.closePath();
    p.__c = [x, y];
    return p;
  },
  /** A round column. */
  column(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); p.__c = [x, y]; return p; },
  /** A square tower turned by `turn` degrees. */
  tower(x, y, side, turn = 0) {
    const p = new Path2D(), a = turn * Math.PI / 180, h = side / 2;
    const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([px, py]) => [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)]);
    p.moveTo(...pts[0]); pts.slice(1).forEach(q => p.lineTo(...q)); p.closePath();
    p.__c = [x, y];
    return p;
  },
  /** A wing section (NACA 00xx-like, `thick` of the chord), nose upstream (to -x), pitched by `pitch` degrees. */
  wing(x, y, chord, thick = 0.14, pitch = 6) {
    const p = new Path2D(), a = pitch * Math.PI / 180, top = [], bot = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, xc = (1 - Math.cos(t * Math.PI)) / 2;
      const yt = 5 * thick * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
      top.push([xc, -yt]); bot.push([xc, yt]);
    }
    const pts = [...top, ...bot.reverse()].map(([px, py]) => {
      const qx = (px - 0.35) * chord, qy = py * chord;
      return [x + qx * Math.cos(a) - qy * Math.sin(a), y + qx * Math.sin(a) + qy * Math.cos(a)];
    });
    p.moveTo(...pts[0]); pts.slice(1).forEach(q => p.lineTo(...q)); p.closePath();
    p.__c = [x, y];
    return p;
  },
};

/** '#rrggbb' → [r, g, b] 0…255. */
export function hexRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
