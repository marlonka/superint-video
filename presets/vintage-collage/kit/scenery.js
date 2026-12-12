/**
 * vintage-collage scenery: engraved landscape strips for picture postcards and views, each cut
 * out as one piece so a scene can lay them in depth and slide them past each other:
 *
 *   mountains(key, {w, h, peaks, seed, tint})   a range with lit and shaded faces and snow
 *   hills(key, {w, h, seed, tint})               rolling hills with fields
 *   town(key, {w, h, seed})                      houses, a church spire, a factory chimney
 *   trees(key, {w, h, seed, n})                  a row of round trees and poplars
 *
 * Every strip stands on y = 0 (its foot) and reaches up to y = -h, x from -w/2 to w/2. Draw it
 * with `place(S, sprite)` inside a group. Built once per key; the same key gives the same strip.
 */
import { TAU, clamp, lerp, hash, INK, mix } from './paper.js';
import { TONE as T, P, O, R, along, cutout } from './engrave.js';

const noise = (x, seed, amp) => amp * (Math.sin(x / 23 + hash(seed, 1) * 6) * 0.55 + Math.sin(x / 9.7 + hash(seed, 2) * 6) * 0.3 + Math.sin(x / 4.1 + hash(seed, 3) * 6) * 0.15);

export function mountains(key, { w, h, peaks = 4, seed = 'm', tint = INK.prussian, scale = 1 } = {}) {
  const bumps = Array.from({ length: peaks }, (_, i) => ({ x: -w / 2 + (w * (i + 0.25 + 0.5 * hash(seed, 'px', i))) / peaks, top: h * (0.55 + 0.45 * hash(seed, 'ph', i)), half: (w / peaks) * (0.55 + 0.35 * hash(seed, 'pw', i)) }));
  const ridge = x => {
    let y = h * 0.18;
    for (const b of bumps) y = Math.max(y, b.top * Math.max(0, 1 - Math.abs(x - b.x) / b.half) ** 1.05);
    return -(y + noise(x, seed, Math.min(14, y * 0.12)));
  };
  return cutout(key, {
    box: [-w / 2, -h - 20, w / 2, 8], scale, margin: 5,
    draw(G) {
      const pts = along(-w / 2, w / 2, Math.round(w / 6), x => [x, ridge(x)]);
      const shape = P([...pts, [w / 2, 8], [-w / 2, 8]]);
      G.paper(shape);
      G.wash(shape, tint, { alpha: 0.42 });
      const tone = (x, y) => {
        const r = ridge(x), d = y - r, slope = ridge(x + 4) - ridge(x - 4);
        const snow = -r > h * 0.62 && d < 26 + 12 * Math.sin(x / 13) ? 0.2 : 1;
        return clamp(((slope > 0 ? 0.52 : 0.12) + 0.26 * clamp(d / h)) * snow);
      };
      G.hatch(shape, { tone, angle: 1.05, spacing: 4.6, cross: 0.72, cross2: 1, seed: `${seed}h` });
      // Patches of bare paper in the high corries. Broken strokes follow the
      // direction of each slope down from the snow line.
      G.c.save(); G.c.clip(shape);
      for (const b of bumps) {
        if (b.top < 0.58 * h) continue;
        const snow = along(b.x - b.half * 0.38, b.x + b.half * 0.38, 22, x => {
          const height = -0.68*b.top + noise(x, 'snow' + seed, 0.17 * h);
          return [x, height - 0.08 * h * Math.cos(x * 0.22)];
        });
        G.paper(P([[b.x - b.half * 0.38, -h], ...snow, [b.x + b.half * 0.38, -h]]));
        for (const [x, y] of snow) G.stroke([[x, y - 9], [x + 5, y + 7], [x + 11, y + 23]], 0.94);
      }
      G.c.restore();
      // the crests that divide light from shade, running down from each peak
      for (const b of bumps) {
        const crest = [];
        for (let k = 0, x = b.x, y = -b.top; k < 9 && y < -10; k++) { crest.push([x, y + 4]); x += 10 + 8 * hash(seed, 'cx', b.x, k); y += 18 + 10 * hash(seed, 'cy', b.x, k); }
        if (crest.length > 1) G.stroke(crest, 1.4);
      }
      G.stroke(pts, 2);
    },
  });
}

export function hills(key, { w, h, seed = 'h', tint = INK.sage, scale = 1 } = {}) {
  const ridge = x => -(h * 0.55 + h * 0.3 * Math.sin(x / (w * 0.17) + hash(seed, 1) * 6) + h * 0.15 * Math.sin(x / (w * 0.07) + hash(seed, 2) * 6));
  return cutout(key, {
    box: [-w / 2, -h - 10, w / 2, 8], scale, margin: 5,
    draw(G) {
      const pts = along(-w / 2, w / 2, Math.round(w / 8), x => [x, ridge(x)]);
      const shape = P([...pts, [w / 2, 8], [-w / 2, 8]]);
      G.paper(shape);
      G.wash(shape, tint, { alpha: 0.5 });
      const tone = (x, y) => clamp(0.12 + 0.35 * clamp((y - ridge(x)) / h) + (ridge(x + 4) - ridge(x - 4) > 0 ? 0.22 : 0));
      G.hatch(shape, { tone, angle: 0.12, spacing: 4.4, cross: 0.66, cross2: 1, bend: u => 6 * Math.sin(u / 60), seed: `${seed}h` });
      // hedges between fields
      for (let k = 0; k < 7; k++) {
        const x0 = -w / 2 + (w * (k + hash(seed, 'f', k))) / 7, y0 = ridge(x0) + 14 + h * 0.3 * hash(seed, 'fy', k);
        G.stroke(along(0, 1, 12, u => [x0 + u * 140, y0 + u * 26 + Math.sin(u * 9) * 2]), 2.4);
      }
      G.stroke(pts, 2);
    },
  });
}

/** One house: a front wall, a gable roof (or flat), windows, a door; returns nothing. */
function house(G, x, w, hh, rh, { roof = INK.rose, wall = INK.page, seed = 0 } = {}) {
  const wallP = R(x, -hh, x + w, 0);
  G.paper(wallP, wall === INK.page ? INK.page : mix(wall, INK.page, 0.5));
  G.hatch(wallP, { tone: T.lin(x, 0, x + w, 0, 0.06, 0.4), angle: Math.PI / 2, spacing: 4, cross: 1, cross2: 1, seed: `w${seed}` });
  const roofP = P([[x - 8, -hh], [x + w / 2, -hh - rh], [x + w + 8, -hh]]);
  G.paper(roofP); G.wash(roofP, roof, { alpha: 0.6 });
  G.hatch(roofP, { tone: 0.5, angle: 0.35 + (seed % 2) * 0.1, spacing: 3.6, cross: 0.7, cross2: 1, seed: `r${seed}` });
  G.line(roofP, 1.6, { heavy: 0.5 }); G.line(wallP, 1.6, { heavy: 0.5 });
  if (seed % 3 && w > 46) {
    const shaft = R(x + w * 0.71, -hh - rh * 0.91, x + w * 0.84, -hh - rh * 0.49);
    G.paper(shaft); G.line(shaft, 1.5);
    G.stroke([[x + w * 0.69, -hh - rh * 0.9], [x + w * 0.86, -hh - rh * 0.9]], 3);
  }
  G.stroke([[x, -hh + 3], [x + w, -hh + 3]], 2.8);
  const rows = Math.max(1, Math.floor((hh - 30) / 34)), cols = Math.max(1, Math.floor(w / 30));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = x + (w * (c + 0.5)) / cols - 6, wy = -hh + 16 + r * 34;
    if (hash('win', seed, r, c) < 0.15) continue;
    G.c.fillStyle = INK.ink; G.c.fillRect(wx, wy, 12, 16);
    G.c.fillStyle = INK.page; G.c.fillRect(wx + 5, wy, 1.7, 16); G.c.fillRect(wx, wy + 6, 12, 1.6);
    G.stroke([[wx - 2, wy + 17], [wx + 14, wy + 17]], 2.5);
  }
  G.c.fillStyle = INK.ink; G.c.fillRect(x + w * 0.5 - 7, -24, 14, 24);
}

export function town(key, { w, h, seed = 't', scale = 1 } = {}) {
  return cutout(key, {
    box: [-w / 2, -h - 10, w / 2, 6], scale, margin: 5,
    draw(G) {
      // the factory chimney with its smoke, and the church tower, behind the houses
      const cx = -w / 2 + w * 0.78;
      const chim = P([[cx - 16, 0], [cx - 10, -h * 0.86], [cx + 10, -h * 0.86], [cx + 16, 0]]);
      G.paper(chim); G.wash(chim, INK.stamp, { alpha: 0.35 });
      G.hatch(chim, { tone: T.cyl(cx, 0, cx, -h, 16), angle: Math.PI / 2, spacing: 3.4, cross: 0.7, cross2: 1 });
      for (let k = 0; k < 6; k++) G.stroke([[cx - 12 + k * 0.6, -h * 0.2 - k * h * 0.12], [cx + 12 - k * 0.6, -h * 0.2 - k * h * 0.12]], 1.2);
      G.line(chim, 1.6);
      const tx = -w / 2 + w * 0.32, tw = 54, th = h * 0.62;
      const tower = R(tx - tw / 2, -th, tx + tw / 2, 0);
      G.paper(tower); G.hatch(tower, { tone: T.lin(tx - tw / 2, 0, tx + tw / 2, 0, 0.1, 0.55), angle: Math.PI / 2, spacing: 3.6, cross: 1, cross2: 1 });
      G.line(tower, 1.6);
      const spire = P([[tx - tw / 2 - 6, -th], [tx, -h], [tx + tw / 2 + 6, -th]]);
      G.paper(spire); G.wash(spire, INK.sage, { alpha: 0.55 });
      G.hatch(spire, { tone: T.lin(tx - 20, 0, tx + 20, 0, 0.25, 0.75), angle: 1.35, spacing: 3.4, cross: 0.7, cross2: 1 });
      G.line(spire, 1.6);
      G.line(O(tx, -th + 40, 13), 1.6, { heavy: 0 });
      G.stroke([[tx, -th + 40], [tx, -th + 30]], 1.6); G.stroke([[tx, -th + 40], [tx + 7, -th + 44]], 1.6);
      G.stroke([[tx, -h], [tx, -h - 18]], 1.6); G.stroke([[tx - 7, -h - 11], [tx + 7, -h - 11]], 1.6);
      G.c.fillStyle = INK.ink;
      for (let k = 0; k < 2; k++) G.c.fillRect(tx - 6, -th + 70 + k * 46, 12, 26);
      // two rows of houses
      const roofs = [INK.rose, INK.prussian, INK.stamp, INK.kraft];
      const walls = [INK.page, INK.ochre, INK.page, INK.rose];
      for (const [row, top, size] of [[0, 0, 0.72], [1, 0, 1]]) {
        let x = -w / 2 + 6 + row * 24;
        let k = 0;
        while (x < w / 2 - 70) {
          const hw = (56 + 44 * hash(seed, row, k)) * size, hh = (46 + 50 * hash(seed, 'h', row, k)) * size * (row ? 1 : 1.25);
          if (row === 0 && Math.abs(x + hw / 2 - tx) < 50) { x += hw * 0.6; k++; continue; }
          G.c.save(); G.c.translate(0, top - (row ? 0 : 18));
          house(G, x, hw, hh, hw * (0.42 + 0.2 * hash(seed, 'r', row, k)), { roof: roofs[(k + row) % 4], wall: walls[(k * 3 + row) % 4], seed: row * 31 + k });
          G.c.restore();
          x += hw * (row ? 0.98 : 0.9) + 4;
          k++;
        }
      }
    },
  });
}

export function trees(key, { w, h, seed = 'tr', n = 7, scale = 1 } = {}) {
  return cutout(key, {
    box: [-w / 2, -h - 10, w / 2, 6], scale, margin: 5,
    draw(G) {
      // the bank they stand on
      const bank = P([...along(-w / 2, w / 2, Math.round(w / 20), x => [x, -26 - 10 * Math.sin(x / 70 + hash(seed, 'b') * 6) - 6 * Math.sin(x / 23)]), [w / 2, 6], [-w / 2, 6]]);
      G.paper(bank); G.wash(bank, INK.sage, { alpha: 0.55 });
      G.hatch(bank, { tone: (x, y) => clamp(0.25 + (y + 30) / 60), angle: 0.05, spacing: 4, cross: 0.7, cross2: 1, seed: `${seed}b` });
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + (w * (k + 0.5 + (hash(seed, 'x', k) - 0.5) * 0.5)) / n;
        const poplar = hash(seed, 'p', k) < 0.3;
        const th = h * (0.7 + 0.3 * hash(seed, 'h', k));
        const trunk = R(x - 5, -th * 0.42, x + 5, 0);
        G.paper(trunk); G.hatch(trunk, { tone: 0.7, angle: Math.PI / 2, spacing: 2.6, cross: 1, cross2: 1 }); G.line(trunk, 1.2, { heavy: 0 });
        const crown = new Path2D();
        let cy;
        if (poplar) { cy = -th * 0.62; crown.ellipse(x, cy, 26, th * 0.4, 0, 0, TAU); crown.box = [x - 26, cy - th * 0.4, x + 26, cy + th * 0.4]; }
        else {
          cy = -th * 0.66;
          const r = th * 0.26;
          for (const [dx, dy, rr] of [[0, -r * 0.4, r], [-r * 0.75, r * 0.15, r * 0.75], [r * 0.75, r * 0.2, r * 0.78], [0, r * 0.35, r * 0.8]]) { crown.moveTo(x + dx + rr, cy + dy); crown.arc(x + dx, cy + dy, rr, 0, TAU); }
          crown.box = [x - r * 1.6, cy - r * 1.45, x + r * 1.6, cy + r * 1.2];
        }
        G.paper(crown); G.wash(crown, INK.sage, { alpha: 0.62 });
        const R0 = poplar ? 40 : th * 0.42;
        G.hatch(crown, { tone: T.sphere(x, cy, R0, { k: 1.15 }), angle: poplar ? 1.45 : 0.75, spacing: 3.6, cross: 0.55, cross2: 0.85, jitter: 1.4, seed: `c${k}` });
        G.line(crown, 1.5, { heavy: 0.7 });
      }
      G.line(bank, 1.6, { heavy: 0 });
    },
  });
}
