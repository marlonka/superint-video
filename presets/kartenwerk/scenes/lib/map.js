// The engraved map: sea in wavy lines with four lines along every coast, land in a diagonal hatch,
// the featured regions cross-hatched, a 6 px coastline, dashed borders, a dotted graticule, a
// compass rose and engraved names. Drawn in map pixels under the camera, so every weight is that
// of a printed sheet seen closer or from further away.
import { chaikin } from './geo.js';
import { rnd2 } from './util.js';

const COAST_LINES = [[48, 1.5], [32, 1.8], [19, 2.1], [8, 2.5]];   // distance from the shore, weight, in map px

/**
 * @param P       the projection
 * @param MAP     the plan's map: bounds, land, borders, regions, labels, compass
 * @param look    {board, ink, yellow, serif}: colours and the serif family for the names
 */
export function makeMap(P, MAP, look) {
  const { west, east, south, north } = P.bounds;
  const raw = (lon, lat) => [(lon - west) * P.c * P.k, (north - lat) * P.k];

  /** Rings or lines in degrees as one path in map pixels, smoothed like a line drawn by hand. */
  function path(lines, closed, passes = 3) {
    const out = new Path2D();
    for (const line of lines || []) {
      const pts = chaikin(line.map(P.project), passes, closed);
      pts.forEach(([x, y], i) => (i ? out.lineTo(x, y) : out.moveTo(x, y)));
      if (closed) out.closePath();
    }
    return out;
  }

  // Land: closed rings plotted by hand. Where a ring leaves the map, its closing corners lie far
  // outside the bounds, or the smoothing rounds them into a coast that does not exist.
  const land = path(MAP.land, true, MAP.smooth ?? 3);
  const borders = path(MAP.borders, false, MAP.smooth ?? 3);

  // Regions: rings in degrees. Paint and cross-hatch are cut to the land, so a region's side on
  // the sea may be plotted roughly, a little offshore.
  const regions = {};
  for (const [id, r] of Object.entries(MAP.regions || {})) {
    const rings = r.rings || [r.ring];
    let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
    for (const ring of rings) for (const p of ring) { const [x, y] = P.project(p); if (y < top) top = y; if (y > bottom) bottom = y; if (x < left) left = x; if (x > right) right = x; }
    regions[id] = { fill: path(rings, true, r.smooth ?? MAP.smooth ?? 3), top, bottom, left, right, hatch: r.hatch !== false };
  }

  function hatch(ctx, view, step, dir, weight) {
    // Lines x - dir*y = c, a step apart measured across them.
    const s = step * Math.SQRT2;
    const c0 = dir > 0 ? view.x0 - view.y1 : view.x0 + view.y0, c1 = dir > 0 ? view.x1 - view.y0 : view.x1 + view.y1;
    ctx.beginPath();
    for (let c = Math.floor(c0 / s) * s; c <= c1; c += s) {
      if (dir > 0) { ctx.moveTo(c + view.y0, view.y0); ctx.lineTo(c + view.y1, view.y1); }
      else { ctx.moveTo(c - view.y0, view.y0); ctx.lineTo(c - view.y1, view.y1); }
    }
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  function rose(ctx, [x, y], r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = look.ink; ctx.fillStyle = look.ink;
    ctx.lineWidth = 2.2;
    for (const k of [1, .93, .56]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, 7); ctx.stroke(); }
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .93, Math.sin(a) * r * .93); ctx.lineTo(Math.cos(a) * r * (i % 4 ? .87 : .8), Math.sin(a) * r * (i % 4 ? .87 : .8)); ctx.stroke(); }
    const point = (a, len, wide) => {
      // One half of every point is inked, the other left open: the engraver's way to make it stand.
      const tip = [Math.sin(a) * len, -Math.cos(a) * len], l = [Math.sin(a - Math.PI / 2) * wide, -Math.cos(a - Math.PI / 2) * wide], rr = [-l[0], -l[1]];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(l[0], l[1]); ctx.lineTo(tip[0], tip[1]); ctx.closePath(); ctx.fillStyle = look.ink; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(rr[0], rr[1]); ctx.lineTo(tip[0], tip[1]); ctx.closePath(); ctx.fillStyle = look.board; ctx.fill(); ctx.stroke();
    };
    for (let i = 0; i < 4; i++) point(Math.PI / 4 + (i * Math.PI) / 2, r * .62, r * .1);
    for (let i = 0; i < 4; i++) point((i * Math.PI) / 2, r * (i ? .9 : 1.12), r * .13);
    ctx.fillStyle = look.ink;
    ctx.font = `900 ${r * .3}px ${look.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('N', 0, -r * 1.2);
    ctx.restore();
  }

  function label(ctx, l) {
    const [x, y] = P.project(l.at);
    const sea = l.kind === 'sea', city = l.kind === 'city';
    const size = l.size || (sea ? 54 : city ? 26 : 40);
    ctx.save();
    ctx.translate(x, y);
    if (l.angle) ctx.rotate((l.angle * Math.PI) / 180);
    ctx.font = `${sea ? 'italic 600' : '600'} ${size}px ${look.serif}`;
    ctx.letterSpacing = `${l.spacing ?? size * (sea ? .42 : city ? .12 : .3)}px`;
    ctx.textBaseline = 'middle';
    const left = city && l.side === 'left';
    ctx.textAlign = city ? (left ? 'right' : 'left') : 'center';
    const text = city ? l.text : l.text.toUpperCase();
    const dx = city ? (left ? -20 : 20) : 0;
    if (city) {
      ctx.lineWidth = 3; ctx.strokeStyle = look.ink; ctx.fillStyle = look.board;
      ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = look.ink; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 7); ctx.fill();
    }
    // The engraver leaves the hatch out behind a name.
    ctx.lineJoin = 'round'; ctx.strokeStyle = look.board; ctx.lineWidth = size * .42;
    ctx.strokeText(text, dx, 0);
    ctx.fillStyle = look.ink;
    ctx.fillText(text, dx, 0);
    ctx.restore();
  }

  /** Draws the map for a camera {x, y, zoom} (map pixel in the frame's middle) into ctx (W × H). */
  function draw(ctx, cam, W, H) {
    const z = cam.zoom * (W / 1920);
    const view = { x0: cam.x - W / 2 / z, x1: cam.x + W / 2 / z, y0: cam.y - H / 2 / z, y1: cam.y + H / 2 / z };
    const thinnest = .9 / z;                       // no line gets thinner than this on screen
    const w = v => Math.max(v, thinnest);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = look.board;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(z, 0, 0, z, W / 2 - cam.x * z, H / 2 - cam.y * z);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // Sea: wavy lines 22 px apart.
    ctx.strokeStyle = look.ink; ctx.globalAlpha = .5; ctx.lineWidth = w(1.5);
    const dx = Math.max(10, 5 / z);
    ctx.beginPath();
    for (let row = Math.floor(view.y0 / 22) - 1; row <= view.y1 / 22 + 1; row++) {
      const y0 = row * 22, ph = row * 2.1;
      for (let x = Math.floor(view.x0 / dx) * dx, first = true; x <= view.x1 + dx; x += dx, first = false) {
        const y = y0 + 3.4 * Math.sin(x / 46 + ph) + 1.2 * Math.sin(x / 17 + ph * 1.7);
        first ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Graticule: a dotted line every ten degrees, on the sea only.
    ctx.globalAlpha = .62; ctx.lineWidth = w(2.6); ctx.setLineDash([.01, w(2.6) * 5.2]);
    ctx.beginPath();
    for (let lon = Math.ceil(west / 10) * 10; lon <= east; lon += 10) { const [x] = raw(lon, 0); ctx.moveTo(x, 0); ctx.lineTo(x, P.height); }
    for (let lat = Math.ceil(south / 10) * 10; lat <= north; lat += 10) { const [, y] = raw(0, lat); ctx.moveTo(0, y); ctx.lineTo(P.width, y); }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Coast: clear the waves next to the shore, then the lines that run along it.
    ctx.strokeStyle = look.board; ctx.lineWidth = 2 * 58; ctx.stroke(land);
    for (const [d, weight] of COAST_LINES) {
      if (d * z < 3) continue;
      const lw = w(weight);
      ctx.strokeStyle = look.ink; ctx.lineWidth = 2 * d + lw; ctx.stroke(land);
      ctx.strokeStyle = look.board; ctx.lineWidth = 2 * d - lw; ctx.stroke(land);
    }
    if (MAP.compass) rose(ctx, P.project(MAP.compass), MAP.compassSize || 150);

    // Land: board, then the hatch.
    ctx.fillStyle = look.board;
    ctx.fill(land);
    ctx.save();
    ctx.clip(land);
    ctx.strokeStyle = look.ink; ctx.globalAlpha = .46;
    hatch(ctx, view, 22, 1, w(1.5));
    ctx.restore();
    for (const r of Object.values(regions)) {
      if (!r.hatch) continue;
      ctx.save();
      ctx.clip(land);
      ctx.clip(r.fill);
      ctx.strokeStyle = look.ink; ctx.globalAlpha = .5;
      hatch(ctx, view, 13, 1, w(1.3));
      hatch(ctx, view, 13, -1, w(1.3));
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = look.ink;
    ctx.lineCap = 'butt'; ctx.lineWidth = w(4); ctx.setLineDash([22, 18]);
    ctx.stroke(borders);
    ctx.setLineDash([]); ctx.lineCap = 'round';
    ctx.lineWidth = w(6);
    ctx.stroke(land);

    for (const l of MAP.labels || []) label(ctx, l);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /**
   * Yellow paint on a region, multiplied so the hatch shows through. `p` 0..1 sweeps it in from the
   * south (or from `from`: 'south', 'north', 'west', 'east') with a ragged brush edge.
   */
  function paint(ctx, cam, W, H, id, p, seed = id, from = 'south') {
    const r = regions[id];
    if (!r) throw new Error(`plan.js: no region "${id}" in MAP.regions`);
    if (p <= 0) return;
    const z = cam.zoom * (W / 1920);
    ctx.save();
    ctx.setTransform(z, 0, 0, z, W / 2 - cam.x * z, H / 2 - cam.y * z);
    ctx.clip(land);
    ctx.clip(r.fill);
    if (p < 1) {
      const m = 40, x0 = r.left - m, x1 = r.right + m, y0 = r.top - m, y1 = r.bottom + m;
      const vertical = from === 'south' || from === 'north', n = 26;
      ctx.beginPath();
      if (vertical) {
        const edge = from === 'south' ? y1 - (y1 - y0) * p : y0 + (y1 - y0) * p, far = from === 'south' ? y1 : y0;
        ctx.moveTo(x0, far);
        for (let i = 0; i <= n; i++) ctx.lineTo(x0 + ((x1 - x0) * i) / n, edge + rnd2(seed + 'e', i) * 26);
        ctx.lineTo(x1, far);
      } else {
        const edge = from === 'west' ? x0 + (x1 - x0) * p : x1 - (x1 - x0) * p, far = from === 'west' ? x0 : x1;
        ctx.moveTo(far, y0);
        for (let i = 0; i <= n; i++) ctx.lineTo(edge + rnd2(seed + 'e', i) * 26, y0 + ((y1 - y0) * i) / n);
        ctx.lineTo(far, y1);
      }
      ctx.closePath();
      ctx.clip();
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = .9;
    ctx.fillStyle = look.yellow;
    ctx.fillRect(r.left - 60, r.top - 60, r.right - r.left + 120, r.bottom - r.top + 120);
    ctx.restore();
  }

  return { draw, paint, regions, width: P.width, height: P.height };
}
