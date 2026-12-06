/**
 * editorial-data maps: the locator map of a news graphic. Land in a pale warm grey on the paper
 * (the sea is the paper itself), the borders as fine lines of paper running through it, the
 * country of the story in the highlight colour, its neighbours named in small spaced capitals,
 * a place as a dot with its name on a paper halo, a scale bar, and a small overview with the
 * part of it the map shows.
 *
 * The outlines are the country shapes in atlas.js (Natural Earth, public domain, by way of
 * world-atlas, ISC; see there). Decoding, the names and the lookup follow this project's
 * comic-history preset (`kit/geo.js`); the map is equirectangular with its longitudes shortened
 * by the cosine of the view's middle latitude.
 */
import { Q, ARCS, COUNTRIES } from './atlas.js';
import { C, clamp, lerp, norm } from './kit.js';
import { letter, measure, METRICS } from './type.js';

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

/** German names (ISO 3166 numeric → name), where they differ from the English. */
const DE = {
  8: 'Albanien', 40: 'Österreich', 56: 'Belgien', 70: 'Bosnien', 100: 'Bulgarien', 112: 'Belarus', 191: 'Kroatien', 196: 'Zypern', 203: 'Tschechien',
  208: 'Dänemark', 233: 'Estland', 246: 'Finnland', 250: 'Frankreich', 276: 'Deutschland', 300: 'Griechenland', 304: 'Grönland',
  348: 'Ungarn', 352: 'Island', 372: 'Irland', 380: 'Italien', 428: 'Lettland', 440: 'Litauen', 442: 'Luxemburg', 498: 'Moldau', 528: 'Niederlande',
  578: 'Norwegen', 616: 'Polen', 642: 'Rumänien', 643: 'Russland', 688: 'Serbien', 703: 'Slowakei', 705: 'Slowenien', 724: 'Spanien', 752: 'Schweden',
  756: 'Schweiz', 804: 'Ukraine', 807: 'Nordmazedonien', 826: 'Großbritannien', 499: 'Montenegro', 620: 'Portugal',
  51: 'Armenien', 31: 'Aserbaidschan', 50: 'Bangladesch', 116: 'Kambodscha', 268: 'Georgien', 356: 'Indien', 360: 'Indonesien',
  364: 'Iran', 368: 'Irak', 392: 'Japan', 400: 'Jordanien', 398: 'Kasachstan', 408: 'Nordkorea', 410: 'Südkorea', 417: 'Kirgisistan', 422: 'Libanon',
  496: 'Mongolei', 608: 'Philippinen', 634: 'Katar', 682: 'Saudi-Arabien', 702: 'Singapur', 760: 'Syrien', 762: 'Tadschikistan',
  792: 'Türkei', 784: 'VAE', 860: 'Usbekistan', 887: 'Jemen', 156: 'China', 418: 'Laos',
  12: 'Algerien', 72: 'Botsuana', 120: 'Kamerun', 140: 'Zentralafrika', 148: 'Tschad', 178: 'Kongo', 180: 'DR Kongo', 384: 'Elfenbeinküste',
  818: 'Ägypten', 231: 'Äthiopien', 266: 'Gabun', 404: 'Kenia', 434: 'Libyen', 450: 'Madagaskar',
  478: 'Mauretanien', 504: 'Marokko', 508: 'Mosambik', 646: 'Ruanda', 706: 'Somalia', 710: 'Südafrika', 728: 'Südsudan', 729: 'Sudan',
  834: 'Tansania', 788: 'Tunesien', 732: 'Westsahara', 894: 'Sambia', 716: 'Simbabwe', 32: 'Argentinien', 68: 'Bolivien', 76: 'Brasilien',
  124: 'Kanada', 170: 'Kolumbien', 192: 'Kuba', 214: 'Dom. Republik', 484: 'Mexiko', 840: 'USA', 36: 'Australien', 554: 'Neuseeland', 598: 'Papua-Neuguinea',
};
/** Other names a country is found by (normalised, see norm()). */
const ALIAS = {
  826: ['uk', 'vereinigtes koenigreich', 'england', 'britain', 'great britain', 'grossbritannien'], 840: ['us', 'usa', 'vereinigte staaten', 'amerika', 'united states'],
  643: ['russia', 'russland', 'russian federation'], 203: ['czech republic', 'czechia', 'tschechien'], 70: ['bosnia', 'bosnien und herzegowina', 'bosnien-herzegowina'],
  807: ['north macedonia', 'macedonia', 'mazedonien'], 410: ['korea', 'south korea'], 784: ['uae', 'vereinigte arabische emirate', 'emirate'],
};

let LIST = null, INDEX = null;
function ringArea(r) { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return s / 2; }
/** Every country: { name, id, de, lab: [lon, lat], polys (rings of [lon, lat]), boxes, areas, area, big }. */
export function countries() {
  if (LIST) return LIST;
  const A = arcs();
  const ringOf = idx => {
    const r = [];
    idx.forEach((i, k) => { const p = i >= 0 ? A[i] : A[~i].slice().reverse(); for (let j = k ? 1 : 0; j < p.length; j++) r.push(p[j]); });
    // a ring over the date line is unwrapped, so it never spans the whole map
    let off = 0;
    for (let j = 1; j < r.length; j++) {
      const d = r[j][0] + off - r[j - 1][0];
      if (d > 180) off -= 360; else if (d < -180) off += 360;
      if (off) r[j] = [r[j][0] + off, r[j][1]];
    }
    return r;
  };
  LIST = COUNTRIES.map(([name, id, lx, ly, , polys]) => {
    const P = polys.map(p => p.map(ringOf));
    const boxes = P.map(rings => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of rings[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return [x0, y0, x1, y1];
    });
    const areas = P.map(rings => Math.abs(ringArea(rings[0])) * Math.cos((rings[0][0][1] || 0) * RAD));
    const big = areas.indexOf(Math.max(...areas));
    return { name, id, de: DE[id] || null, lab: [lx, ly], polys: P, boxes, areas, area: areas.reduce((a, b) => a + b, 0), big };
  });
  return LIST;
}
/** The country a name means (German, English, an alias or the ISO number), or null. */
export function find(q) {
  const list = countries();
  if (!INDEX) {
    INDEX = new Map();
    const add = (k, c) => { k = norm(k); if (!k) return; const o = INDEX.get(k); if (!o || o.area < c.area) INDEX.set(k, c); };
    for (const c of list) {
      add(c.name, c); if (c.de) add(c.de, c); if (c.id) add(String(c.id), c);
      for (const a of ALIAS[c.id] || []) add(a, c);
    }
  }
  const k = norm(q);
  if (!k) return null;
  if (INDEX.has(k)) return INDEX.get(k);
  let hit = null;
  for (const [name, c] of INDEX) if (name.startsWith(k) && (!hit || c.area > hit.area)) hit = c;
  return hit;
}
/** The name a country goes by in `lang` (German by default). */
export const nameOf = (c, lang = 'de') => (String(lang).startsWith('de') && c.de ? c.de : c.name.replace(/ Is\.$/, ' Islands'));
/** The box [lon0, lat0, lon1, lat1] of a country's main land: its largest polygon and the ones near it. */
export function mainBox(c) {
  const b = c.boxes[c.big];
  let [x0, y0, x1, y1] = b;
  c.boxes.forEach((o, i) => {
    if (i === c.big) return;
    const mx = (o[0] + o[2]) / 2, my = (o[1] + o[3]) / 2;
    if (c.areas[i] > c.areas[c.big] * 0.02 && mx > b[0] - 4 && mx < b[2] + 4 && my > b[1] - 3 && my < b[3] + 3) { x0 = Math.min(x0, o[0]); y0 = Math.min(y0, o[1]); x1 = Math.max(x1, o[2]); y1 = Math.max(y1, o[3]); }
  });
  return [x0, y0, x1, y1];
}

// ---------------------------------------------------------------- views

/**
 * A view that shows the box [lon0, lat0, lon1, lat1] inside the frame rectangle [x, y, w, h],
 * with `pad` of room round it. `k` (the shortening of the longitudes) can be fixed, so a camera
 * that moves keeps the map's proportions.
 */
export function viewOf([lon0, lat0, lon1, lat1], [x, y, w, h], { pad = 0.1, k = null } = {}) {
  const latC = (lat0 + lat1) / 2, kk = k ?? Math.cos(clamp(latC, -75, 75) * RAD);
  const bw = Math.max(0.5, (lon1 - lon0) * kk) * (1 + 2 * pad), bh = Math.max(0.5, lat1 - lat0) * (1 + 2 * pad);
  return { lonC: (lon0 + lon1) / 2, latC, k: kk, s: Math.min(w / bw, h / bh), cx: x + w / 2, cy: y + h / 2 };
}
/** Between two views: the centre moves, the scale changes on a log scale. */
export function between(a, b, t) {
  return { lonC: lerp(a.lonC, b.lonC, t), latC: lerp(a.latC, b.latC, t), k: lerp(a.k, b.k, t), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), t)), cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t) };
}
/** Where [lon, lat] lands in the frame. */
export const project = (V, lon, lat) => [V.cx + (lon - V.lonC) * V.k * V.s, V.cy - (lat - V.latC) * V.s];
/** The box [lon0, lat0, lon1, lat1] a view shows of a frame rectangle [x, y, w, h]. */
export function seen(V, [x, y, w, h]) {
  const lon = px => V.lonC + (px - V.cx) / (V.k * V.s), lat = py => V.latC - (py - V.cy) / V.s;
  return [lon(x), lat(y + h), lon(x + w), lat(y)];
}

let PATHS = null, PK = -1;
function paths(k) {
  if (PATHS && Math.abs(PK - k) < 1e-6) return PATHS;
  PATHS = countries().map(c => {
    const P = new Path2D();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    // each ring drawn as a smooth curve through the midpoints of its edges, so the simplified
    // coasts read as coasts, not as polygons (a shared border gives the same curve both ways)
    for (const poly of c.polys) for (const r of poly) {
      const n = r.length;
      if (n < 3) continue;
      const pt = i => { const [lon, lat] = r[(i + n) % n]; return [lon * k, -lat]; };
      const mid = i => { const a = pt(i), b = pt(i + 1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
      const m0 = mid(-1);
      P.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) {
        const [X, Y] = pt(i), m = mid(i);
        P.quadraticCurveTo(X, Y, m[0], m[1]);
        x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      }
      P.closePath();
    }
    return { c, P, box: [x0, y0, x1, y1] };
  });
  PK = k;
  return PATHS;
}

function visible(V, clip) {
  const [lonA, latA, lonB, latB] = seen(V, clip);
  const X0 = (lonA - 2) * V.k, X1 = (lonB + 2) * V.k, Y0 = -(latB + 2), Y1 = -(latA - 2);
  return paths(V.k).filter(p => p.box[2] > X0 && p.box[0] < X1 && p.box[3] > Y0 && p.box[1] < Y1);
}
/** The countries whose outlines reach into the rectangle `clip` [x, y, w, h] of view V. */
export const inView = (V, clip) => visible(V, clip).map(p => p.c);

/**
 * Draws the land of view V clipped to the rectangle `clip` [x, y, w, h]: each country filled
 * with fillOf(c) (or the land colour), the borders as paper lines `border` px wide, and the
 * outline of `edge` (a country) in ink. Returns the countries in view.
 */
export function drawLand(g, V, { u, clip, fillOf = () => null, border = 0.16 * u, edge = null, edgeW = 0.18 * u, alpha = 1 }) {
  const [bx, by, bw, bh] = clip, s = V.s;
  const vis = visible(V, clip);
  g.save(); const a0 = g.globalAlpha;
  g.globalAlpha = a0 * alpha;
  g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  g.setTransform(g.getTransform().multiply(new DOMMatrix([s, 0, 0, s, V.cx - V.lonC * V.k * s, V.cy + V.latC * s])));
  g.lineJoin = 'round';
  for (const v of vis) { g.fillStyle = fillOf(v.c) || C.land; g.fill(v.P, 'evenodd'); }
  g.strokeStyle = C.paper; g.lineWidth = border / s;
  for (const v of vis) g.stroke(v.P);
  if (edge) {
    const e = vis.find(v => v.c === edge);
    if (e) { g.strokeStyle = C.ink; g.lineWidth = edgeW / s; g.stroke(e.P); }
  }
  g.restore();
  return vis.map(v => v.c);
}

/** Whether [lon, lat] lies inside a country (any of its polygons, holes counted). */
export function inside(c, lon, lat) {
  let n = 0;
  for (const poly of c.polys) for (const r of poly) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi) n++;
    }
  }
  return n % 2 === 1;
}

/**
 * Where the names of the larger countries in view V go: each in small spaced capitals, clear of
 * `avoid` boxes and never over the country `skip` (the one in the highlight colour). A name
 * stands at its country's label point; where that is out of view or taken, it tries the points
 * of a grid over the country's main land, nearest the label point first, and takes the first
 * where the whole name lies on the country's own land. Returns [{ name, lon, lat }], so a moving
 * camera can carry the names it chose for its last view (see drawNames()).
 */
export function nameSpots(V, list, { u, clip, avoid = [], skip = null, lang = 'de', size = 1.45 * u, min = 0.004, most = 14 } = {}) {
  const [bx, by, bw, bh] = clip;
  const placed = [...avoid], out = [];
  const hit = b => placed.some(a => b[0] < a[0] + a[2] && b[0] + b[2] > a[0] && b[1] < a[1] + a[3] && b[1] + b[3] > a[1]);
  const ll = (px, py) => [V.lonC + (px - V.cx) / (V.k * V.s), V.latC - (py - V.cy) / V.s];
  const big = list.filter(c => c !== skip && c.area * V.s * V.s * V.k >= bw * bh * min).sort((a, b) => b.area - a.area);
  const fits = (c, x, y, w, own) => {
    const b = [x - w / 2 - 0.8 * u, y - size * 0.9, w + 1.6 * u, size * 1.5];
    if (b[0] < bx + u || b[0] + b[2] > bx + bw - u || b[1] < by + u || b[1] + b[3] > by + bh - u || hit(b)) return null;
    if (skip) {
      const pts = [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0], b[1] + b[3]], [b[0] + b[2], b[1] + b[3]], [x, b[1]], [x, b[1] + b[3]]];
      if (pts.some(([px, py]) => inside(skip, ...ll(px, py)))) return null;
    }
    if (own && ![[b[0], y - size * 0.3], [b[0] + b[2], y - size * 0.3], [x, b[1]], [x, b[1] + b[3]]].every(([px, py]) => inside(c, ...ll(px, py)))) return null;
    return b;
  };
  for (const c of big) {
    if (out.length >= most) break;
    const name = nameOf(c, lang).toUpperCase();
    const w = measure(name, size, { weight: 600, track: 0.14 });
    const [lx, ly] = project(V, c.lab[0], c.lab[1]);
    let at = null, b = fits(c, lx, ly, w, false);
    if (b) at = [lx, ly];
    else {
      const [x0, y0, x1, y1] = c.boxes[c.big], N = 10, spots = [];
      for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
        const lon = lerp(x0, x1, i / N), lat = lerp(y0, y1, j / N), [x, y] = project(V, lon, lat);
        if (x > bx && x < bx + bw && y > by && y < by + bh && inside(c, lon, lat)) spots.push([x, y]);
      }
      spots.sort((p, q) => Math.hypot(p[0] - lx, p[1] - ly) - Math.hypot(q[0] - lx, q[1] - ly));
      for (const [x, y] of spots) if ((b = fits(c, x, y, w, true))) { at = [x, y]; break; }
    }
    if (!at) continue;
    placed.push(b);
    const [lon, lat] = ll(at[0], at[1]);
    out.push({ name, lon, lat });
  }
  return out;
}
/**
 * Draws names from nameSpots() in view V, each fading out as it nears the edge of `clip`; a
 * name that would touch one already drawn (the camera still far off) waits.
 */
export function drawNames(g, V, spots, { u, clip, size = 1.45 * u, alpha = 1 } = {}) {
  if (alpha <= 0) return;
  const [bx, by, bw, bh] = clip, done = [];
  g.save(); const a0 = g.globalAlpha;
  for (const n of spots) {
    const [x, y] = project(V, n.lon, n.lat), w = measure(n.name, size, { weight: 600, track: 0.14 });
    const edge = Math.min(x - w / 2 - bx, bx + bw - x - w / 2, y - size - by, by + bh - y - size * 0.4);
    const a = alpha * clamp(edge / (2 * u));
    const b = [x - w / 2 - 0.8 * u, y - size * 0.9, w + 1.6 * u, size * 1.5];
    if (a <= 0.01 || done.some(o => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1])) continue;
    done.push(b);
    g.globalAlpha = a0 * a;
    letter(g, n.name, x, y, size, { weight: 600, fill: C.mute, align: 'center', track: 0.14 });
  }
  g.restore();
}
/** nameSpots() and drawNames() for one view. */
export function countryNames(g, V, list, opts) {
  drawNames(g, V, nameSpots(V, list, opts), opts);
}

/** A place: a dot with a paper ring, its name beside it on a paper halo. Returns the name's box. */
export function place(g, x, y, name, { u, size = 2.1 * u, side = 1, alpha = 1, r = 0.62 * u } = {}) {
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha;
  g.fillStyle = C.paper; g.beginPath(); g.arc(x, y, r + 0.38 * u, 0, Math.PI * 2); g.fill();
  g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  let box = null;
  if (name) {
    const w = measure(name, size, { weight: 600 });
    const tx = side > 0 ? x + r + 1.1 * u : x - r - 1.1 * u - w, ty = y + size * METRICS.sans.cap / 2;
    letter(g, name, tx, ty, size, { weight: 600, fill: C.ink, halo: C.paper, haloW: 0.7 * u });
    box = [tx, ty - size * METRICS.sans.cap, w, size * METRICS.sans.cap];
  }
  g.restore();
  return box;
}

/** A scale bar for view V, about `want` px long, at (x, y) (its left end, on the bar). */
export function scaleBar(g, V, x, y, { u, want = 12 * u, alpha = 1, lang = 'de' } = {}) {
  const kmPerPx = 111.32 / V.s;
  const raw = want * kmPerPx, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  const km = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p, len = km / kmPerPx;
  const lw = Math.max(1, 0.14 * u);
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha;
  g.fillStyle = C.axis;
  g.fillRect(x, Math.round(y), len, lw);
  g.fillRect(x, Math.round(y) - 0.6 * u, lw, 0.6 * u + lw);
  g.fillRect(x + len - lw, Math.round(y) - 0.6 * u, lw, 0.6 * u + lw);
  const t = `${km.toLocaleString(lang)} km`;
  letter(g, t, x + len + 1 * u, y + 1.45 * u * METRICS.sans.cap / 2, 1.45 * u, { fill: C.mute });
  g.restore();
  return len + 1 * u + measure(t, 1.45 * u);
}
