/**
 * silent-film newsreel map: the animated map of the twenties' newsreels. Black sea ruled with
 * fine lines, pale land, the borders dashed, the coasts edged with a bright line; the names of
 * the countries in spaced condensed capitals; a route that runs out dash by dash with an arrow at
 * its head, and the place ringed by circles that pulse out from it, its name on a tag.
 *
 * The outlines are the country shapes in atlas.js (Natural Earth, public domain, by way of
 * world-atlas, ISC; see there). Decoding and the projection follow this project's comic-history
 * preset (`kit/geo.js`): an equirectangular map with its longitudes shortened by the cosine of
 * the view's middle latitude.
 */
import { Q, ARCS, COUNTRIES } from './atlas.js';
import { grey, clamp, lerp, TAU } from './film.js';
import { GOTHIC, METRIC, letter, measure } from './type.js';

const RAD = Math.PI / 180;
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
let ARC = null;
function arcs() {
  if (ARC) return ARC;
  const val = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) val[A64.charCodeAt(i)] = i;
  ARC = ARCS.split('|').map(s => {
    const out = [];
    let z = 0, sh = 0, x = 0, y = 0, half = null;
    for (let i = 0; i < s.length; i++) {
      const v = val[s.charCodeAt(i)];
      z |= (v & 31) << sh;
      if (v & 32) { sh += 5; continue; }
      const d = z & 1 ? -((z + 1) >> 1) : z >> 1;
      z = 0; sh = 0;
      if (half === null) half = d;
      else { x += half; y += d; out.push([x * Q, y * Q]); half = null; }
    }
    return out;
  });
  return ARC;
}

/** German names of the countries a newsreel map names most (ISO 3166 numeric). */
const DE = {
  40: 'Österreich', 56: 'Belgien', 100: 'Bulgarien', 203: 'Tschechien', 208: 'Dänemark', 246: 'Finnland', 250: 'Frankreich', 276: 'Deutschland',
  300: 'Griechenland', 304: 'Grönland', 348: 'Ungarn', 352: 'Island', 372: 'Irland', 380: 'Italien', 528: 'Niederlande', 578: 'Norwegen',
  616: 'Polen', 642: 'Rumänien', 643: 'Russland', 724: 'Spanien', 752: 'Schweden', 756: 'Schweiz', 804: 'Ukraine', 826: 'Großbritannien',
  620: 'Portugal', 792: 'Türkei', 818: 'Ägypten', 12: 'Algerien', 434: 'Libyen', 504: 'Marokko', 788: 'Tunesien', 729: 'Sudan',
  231: 'Äthiopien', 404: 'Kenia', 710: 'Südafrika', 180: 'Kongo', 124: 'Kanada', 840: 'Vereinigte Staaten', 484: 'Mexiko', 76: 'Brasilien',
  32: 'Argentinien', 152: 'Chile', 604: 'Peru', 170: 'Kolumbien', 862: 'Venezuela', 156: 'China', 392: 'Japan', 356: 'Indien', 364: 'Persien',
  368: 'Irak', 682: 'Arabien', 36: 'Australien', 554: 'Neuseeland', 360: 'Indonesien', 398: 'Kasachstan', 496: 'Mongolei', 688: 'Serbien',
  191: 'Kroatien', 703: 'Slowakei', 705: 'Slowenien', 112: 'Belarus', 233: 'Estland', 428: 'Lettland', 440: 'Litauen', 192: 'Kuba',
};

let LIST = null;
/** Every country: { name, id, de, lab: [lon, lat], rings (of [lon, lat]), area }. */
export function countries() {
  if (LIST) return LIST;
  const A = arcs();
  const ringOf = idx => {
    const r = [];
    idx.forEach((i, k) => { const p = i >= 0 ? A[i] : A[~i].slice().reverse(); for (let j = k ? 1 : 0; j < p.length; j++) r.push(p[j]); });
    let off = 0;
    for (let j = 1; j < r.length; j++) {
      const d = r[j][0] + off - r[j - 1][0];
      if (d > 180) off -= 360; else if (d < -180) off += 360;
      if (off) r[j] = [r[j][0] + off, r[j][1]];
    }
    return r;
  };
  LIST = COUNTRIES.map(([name, id, lx, ly, , polys]) => {
    const rings = polys.flatMap(p => p.map(ringOf));
    let area = 0;
    for (const p of polys) { const r = ringOf(p[0]); let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); area += Math.abs(s / 2) * Math.cos(ly * RAD); }
    return { name, id, de: DE[id] || null, lab: [lx, ly], rings, area };
  });
  return LIST;
}
export const nameOf = (c, lang = 'de') => (String(lang).startsWith('de') && c.de ? c.de : c.name);

/**
 * A view of the map that holds the given points [lon, lat] with room round them in a frame
 * box [x, y, w, h], at least `span` degrees wide. Returns the projection's numbers.
 */
export function viewOf(points, box, { span = 24, margin = 0.22 } = {}) {
  const lons = points.map(p => p[0]), lats = points.map(p => p[1]);
  let lon0 = Math.min(...lons), lon1 = Math.max(...lons), lat0 = Math.min(...lats), lat1 = Math.max(...lats);
  const latC = (lat0 + lat1) / 2, k = Math.cos(clamp(latC, -70, 70) * RAD);
  let w = Math.max((lon1 - lon0) * k, span * k), h = Math.max(lat1 - lat0, span * 0.35);
  w *= 1 + margin * 2; h *= 1 + margin * 2;
  const [bx, by, bw, bh] = box;
  const s = Math.min(bw / w, bh / h);
  return { lonC: (lon0 + lon1) / 2, latC, k, s, cx: bx + bw / 2, cy: by + bh / 2 };
}
/** The view `V` leaned in `z` times towards [lon, lat]. */
export function lean(V, z, [lon, lat], t = 1) {
  return { ...V, s: V.s * z, lonC: lerp(V.lonC, lon, t * (1 - 1 / z)), latC: lerp(V.latC, lat, t * (1 - 1 / z)) };
}
/** Where [lon, lat] lands in the frame. */
export const project = (V, lon, lat) => [V.cx + (lon - V.lonC) * V.k * V.s, V.cy - (lat - V.latC) * V.s];

let PATHS = null, PK = -1;
function paths(k) {
  if (PATHS && Math.abs(PK - k) < 1e-4) return PATHS;
  PATHS = countries().map(c => {
    const P = new Path2D();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const r of c.rings) {
      r.forEach(([lon, lat], i) => { const X = lon * k, Y = -lat; i ? P.lineTo(X, Y) : P.moveTo(X, Y); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); });
      P.closePath();
    }
    return { c, P, box: [x0, y0, x1, y1] };
  });
  PK = k;
  return PATHS;
}

/** Draws sea, graticule, land, borders and coasts for view V into the frame (W x H). */
export function drawWorld(g, V, { u, W, H, highlight = null } = {}) {
  // the sea: near black, ruled with fine lines
  g.fillStyle = grey(0.1); g.fillRect(0, 0, W, H);
  g.fillStyle = grey(0.19);
  for (let y = 0; y < H; y += 0.85 * u) g.fillRect(0, y, W, Math.max(1, 0.14 * u));
  // the graticule, every ten degrees
  g.strokeStyle = grey(0.32); g.lineWidth = Math.max(1, 0.1 * u); g.setLineDash([0.4 * u, 0.6 * u]);
  g.beginPath();
  const lonA = V.lonC - V.cx / (V.k * V.s), lonB = V.lonC + (W - V.cx) / (V.k * V.s), latB = V.latC + V.cy / V.s, latA = V.latC - (H - V.cy) / V.s;
  for (let lo = Math.ceil(lonA / 10) * 10; lo <= lonB; lo += 10) { const [x] = project(V, lo, 0); g.moveTo(x, 0); g.lineTo(x, H); }
  for (let la = Math.ceil(latA / 10) * 10; la <= latB; la += 10) { const [, y] = project(V, 0, la); g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke(); g.setLineDash([]);
  const Ps = paths(V.k), s = V.s;
  const X0 = (lonA - 2) * V.k, X1 = (lonB + 2) * V.k, Y0 = -(latB + 2), Y1 = -(latA - 2);
  const vis = Ps.filter(p => p.box[2] > X0 && p.box[0] < X1 && p.box[3] > Y0 && p.box[1] < Y1);
  g.save();
  g.setTransform(s, 0, 0, s, V.cx - V.lonC * V.k * s, V.cy + V.latC * s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // the coasts' bright edge out in the sea, then the land
  const land = new Path2D();
  for (const v of vis) land.addPath(v.P);
  // Three concentric coastal contours as on a copperplate atlas. The land
  // covers their inland halves, including coincident borders between neighbours.
  for (const width of [2.9, 1.94, 1.1]) {
    g.strokeStyle = grey(0.46); g.lineWidth = (width * u) / s; g.stroke(land);
    g.strokeStyle = grey(0.12); g.lineWidth = ((width - 0.27) * u) / s; g.stroke(land);
  }
  g.strokeStyle = grey(0.1); g.lineWidth = (0.55 * u) / s; g.stroke(land);
  for (const v of vis) { g.fillStyle = highlight && highlight(v.c) ? grey(0.6) : grey(0.8); g.fill(v.P, 'evenodd'); }
  // borders dashed, coasts drawn
  g.strokeStyle = grey(0.3); g.lineWidth = (0.2 * u) / s; g.setLineDash([(0.6 * u) / s, (0.45 * u) / s]);
  for (const v of vis) g.stroke(v.P);
  g.setLineDash([]);
  g.restore();
  return vis.map(v => v.c);
}

/** The names of the larger countries in view, in spaced capitals, clear of `avoid` boxes. */
export function countryNames(g, V, list, { u, W, H, avoid = [], lang = 'de', ink = grey(0.4) } = {}) {
  const placed = [...avoid];
  const hit = (b) => placed.some(a => b[0] < a[0] + a[2] && b[0] + b[2] > a[0] && b[1] < a[1] + a[3] && b[1] + b[3] > a[1]);
  const big = list.filter(c => c.area * V.s * V.s > (W * H) * 0.006).sort((a, b) => b.area - a.area);
  for (const c of big.slice(0, 14)) {
    const [x, y] = project(V, c.lab[0], c.lab[1]);
    if (x < 4 * u || x > W - 4 * u || y < 4 * u || y > H - 4 * u) continue;
    const nm = nameOf(c, lang).toUpperCase();
    const size = clamp(Math.sqrt(c.area) * V.s * 0.09, 1.9 * u, 3.4 * u);
    const w = measure(nm, size, { face: 'gothic', track: 0.25 });
    const b = [x - w / 2 - u, y - size * 0.8, w + 2 * u, size * 1.1];
    if (hit(b) || b[0] < 2 * u || b[0] + b[2] > W - 2 * u) continue;
    placed.push(b);
    letter(g, nm, x, y, size, { face: 'gothic', align: 'center', fill: ink, track: 0.25 });
  }
}

/** The arc of a route from a to b (frame points), bowed to one side. Point and tangent at t. */
export function arcAt(a, b, t, bow = 0.2) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  let nx = dy / len, ny = -dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; }
  const c = [mx + nx * len * bow, my + ny * len * bow];
  const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1];
  const tx = 2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), ty = 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
  return [x, y, Math.atan2(ty, tx)];
}

/** The route drawn to progress p: dashes, white with a black edge, an arrow at its head. */
export function route(g, a, b, p, { u } = {}) {
  if (p <= 0) return null;
  const n = 90, pts = [];
  for (let i = 0; i <= n * p; i++) pts.push(arcAt(a, b, i / n));
  const head = arcAt(a, b, p);
  pts.push(head);
  const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'round';
  g.setLineDash([1.6 * u, 1.0 * u]);
  path(); g.strokeStyle = grey(0.03); g.lineWidth = 1.4 * u; g.stroke();
  path(); g.strokeStyle = grey(0.97); g.lineWidth = 0.7 * u; g.stroke();
  g.setLineDash([]);
  const [x, y, a0] = head, L = 2.8 * u;
  g.translate(x, y); g.rotate(a0);
  g.beginPath(); g.moveTo(L * 0.7, 0); g.lineTo(-L * 0.5, -L * 0.55); g.lineTo(-L * 0.2, 0); g.lineTo(-L * 0.5, L * 0.55); g.closePath();
  g.fillStyle = grey(0.97); g.fill(); g.strokeStyle = grey(0.03); g.lineWidth = 0.3 * u; g.stroke();
  g.restore();
  return head;
}

/** Miniature ocean liner on a route. The bow points in the direction of travel. */
export function liner(g, [x, y, angle], t, u) {
  g.save(); g.translate(x, y); g.scale(Math.sign(Math.cos(angle)) * u, u);
  g.rotate(0.026 * Math.sin(t * 3.8));
  g.lineJoin = 'round';
  g.fillStyle = grey(0.94); g.strokeStyle = grey(0.09); g.lineWidth = 0.39;
  g.beginPath(); g.moveTo(-10, -1.6); g.lineTo(10, -2.4); g.lineTo(8, 0.3); g.lineTo(-8, 0.3); g.closePath();
  g.fill(); g.stroke();
  g.fillRect(-6.9, -3.72, 13, 1.86);
  for (const mast of [-7.8, 7.2]) g.fillRect(mast, -7, 0.26, 5);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = grey(0.1); g.fillRect(-6.4 + i * 1.24, -3.37, 0.72, 0.76);
  }
  for (const funnel of [-3.5, 0.7]) {
    g.fillStyle = grey(0.9); g.fillRect(funnel, -6.5, 1.6, 3.2);
    g.fillStyle = grey(0.48); g.fillRect(funnel, -6, 1.6, 0.8);
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.78 + i / 8) % 1;
      g.fillStyle = grey(0.93, 0.79 * (1 - k)); g.beginPath();
      g.arc(funnel + 0.8 - k * 7.5, -6.8 - k * 3.5, 0.39 + 0.81 * k, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
}

/** The place: a dot ringed by circles that pulse out from it (pure function of time). */
export function ring(g, x, y, t, { u } = {}) {
  g.save();
  for (let k = 0; k < 3; k++) {
    const ph = ((t * 0.7 + k / 3) % 1), r = (1.6 + ph * 7) * u;
    g.strokeStyle = grey(0.97, 0.85 * (1 - ph)); g.lineWidth = 0.35 * u;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  }
  g.fillStyle = grey(0.03); g.beginPath(); g.arc(x, y, 1.35 * u, 0, TAU); g.fill();
  g.fillStyle = grey(0.97); g.beginPath(); g.arc(x, y, 0.85 * u, 0, TAU); g.fill();
  g.restore();
}

/**
 * A place's name on a tag under its dot (or beside it: side 1 right, -1 left), kept inside the
 * frame (W x H). Returns the tag's box and where its words stand.
 */
export function tag(g, x, y, text, { u, size = 3.4 * u, side = 0, dark = true, W = Infinity, H = Infinity } = {}) {
  const T = String(text || '').toUpperCase();
  const w = measure(T, size, { face: 'gothic', track: 0.12 }) + 2.4 * u, h = size * METRIC.gothic.cap + 2.0 * u;
  let bx = side > 0 ? x + 2.4 * u : side < 0 ? x - 2.4 * u - w : x - w / 2;
  let by = side ? y - h / 2 : y + 3.2 * u;
  bx = clamp(bx, 1.5 * u, W - w - 1.5 * u); by = clamp(by, 1.5 * u, H - h - 1.5 * u);
  g.save();
  const ax = side ? (side > 0 ? bx : bx + w) : clamp(x, bx + 0.8 * u, bx + w - 0.8 * u), ay = side ? y : by;
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.strokeStyle = dark ? grey(0.04) : grey(0.95); g.lineWidth = 0.4 * u; g.stroke();
  g.fillStyle = dark ? grey(0.04) : grey(0.95); g.fillRect(bx, by, w, h);
  g.strokeStyle = dark ? grey(0.9) : grey(0.05); g.lineWidth = 0.2 * u; g.strokeRect(bx + 0.45 * u, by + 0.45 * u, w - 0.9 * u, h - 0.9 * u);
  const ty = by + h / 2 + size * METRIC.gothic.cap / 2;
  letter(g, T, bx + 1.2 * u, ty, size, { face: 'gothic', fill: dark ? grey(0.96) : grey(0.05), track: 0.12 });
  g.restore();
  return { x: bx, y: by, w, h, tx: bx + 1.2 * u, ty, size };
}
