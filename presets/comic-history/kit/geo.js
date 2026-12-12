/**
 * comic-history: the map. The country outlines of atlas.js (Natural Earth, simplified) decoded
 * once, found by their German or English name or ISO number, laid out for a view and drawn as a
 * printed paper map: the sea with water lines along every coast and a faint graticule, the
 * countries in pale paper colours and the players of the story in their side colours, thin
 * borders, the names in spaced capitals, the seas in small blue letters; a compass rose and a
 * scale bar that measures the view. Territories can be lifted out of it as torn pieces.
 *
 * Coordinates: a view is a box of longitude and latitude. The map is equirectangular, its
 * longitudes shortened by the cosine of the view's middle latitude, so the north looks right
 * at the latitude of the story. A camera `{ lon, lat, z }` puts a point of the map in the centre
 * of the view's frame rectangle, `z` times closer.
 */
import { Q, ARCS, COUNTRIES } from './atlas.js';
import { PAL, rgba, mix, shade, cached, clamp, lerp, RAD, TAU, jag, poly } from './craft.js';

// ---------------------------------------------------------------- the data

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

/** German names on the map (ISO 3166 numeric → name), where they differ from the English. */
const DE = {
  8: 'Albanien', 40: 'Österreich', 56: 'Belgien', 70: 'Bosnien', 100: 'Bulgarien', 112: 'Belarus', 191: 'Kroatien', 196: 'Zypern', 203: 'Tschechien',
  208: 'Dänemark', 233: 'Estland', 234: 'Färöer', 246: 'Finnland', 250: 'Frankreich', 276: 'Deutschland', 300: 'Griechenland', 304: 'Grönland',
  348: 'Ungarn', 352: 'Island', 372: 'Irland', 380: 'Italien', 428: 'Lettland', 440: 'Litauen', 442: 'Luxemburg', 498: 'Moldau', 528: 'Niederlande',
  578: 'Norwegen', 616: 'Polen', 642: 'Rumänien', 643: 'Russland', 688: 'Serbien', 703: 'Slowakei', 705: 'Slowenien', 724: 'Spanien', 752: 'Schweden',
  756: 'Schweiz', 804: 'Ukraine', 807: 'Nordmazedonien', 826: 'Großbritannien', 248: 'Åland', 499: 'Montenegro', 20: 'Andorra', 620: 'Portugal',
  51: 'Armenien', 31: 'Aserbaidschan', 50: 'Bangladesch', 104: 'Myanmar', 116: 'Kambodscha', 268: 'Georgien', 356: 'Indien', 360: 'Indonesien',
  364: 'Iran', 368: 'Irak', 392: 'Japan', 400: 'Jordanien', 398: 'Kasachstan', 408: 'Nordkorea', 410: 'Südkorea', 417: 'Kirgisistan', 422: 'Libanon',
  496: 'Mongolei', 512: 'Oman', 608: 'Philippinen', 634: 'Katar', 682: 'Saudi-Arabien', 702: 'Singapur', 760: 'Syrien', 762: 'Tadschikistan',
  626: 'Osttimor', 792: 'Türkei', 784: 'VAE', 860: 'Usbekistan', 887: 'Jemen', 275: 'Palästina', 156: 'China', 158: 'Taiwan', 418: 'Laos',
  12: 'Algerien', 72: 'Botsuana', 120: 'Kamerun', 140: 'Zentralafrika', 148: 'Tschad', 178: 'Kongo', 180: 'DR Kongo', 384: 'Elfenbeinküste',
  262: 'Dschibuti', 818: 'Ägypten', 226: 'Äquatorialguinea', 231: 'Äthiopien', 266: 'Gabun', 404: 'Kenia', 434: 'Libyen', 450: 'Madagaskar',
  478: 'Mauretanien', 504: 'Marokko', 508: 'Mosambik', 646: 'Ruanda', 706: 'Somalia', 710: 'Südafrika', 728: 'Südsudan', 729: 'Sudan',
  834: 'Tansania', 788: 'Tunesien', 732: 'Westsahara', 894: 'Sambia', 716: 'Simbabwe', 32: 'Argentinien', 68: 'Bolivien', 76: 'Brasilien',
  124: 'Kanada', 170: 'Kolumbien', 192: 'Kuba', 214: 'Dom. Republik', 238: 'Falklandinseln', 388: 'Jamaika', 484: 'Mexiko', 780: 'Trinidad',
  840: 'USA', 36: 'Australien', 242: 'Fidschi', 554: 'Neuseeland', 598: 'Papua-Neuguinea', 90: 'Salomonen', 540: 'Neukaledonien',
};
/** Other names a country is found by (normalised, see norm()). */
const ALIAS = {
  826: ['uk', 'vereinigtes koenigreich', 'england', 'britain', 'great britain', 'grossbritannien'], 840: ['us', 'usa', 'vereinigte staaten', 'amerika', 'united states'],
  643: ['russia', 'russland', 'russian federation'], 203: ['czech republic', 'czechia', 'tschechien'], 180: ['drc', 'kongo-kinshasa', 'demokratische republik kongo'],
  178: ['kongo-brazzaville'], 70: ['bosnia', 'bosnien und herzegowina', 'bosnien-herzegowina'], 784: ['uae', 'vereinigte arabische emirate', 'emirate'],
  807: ['north macedonia', 'macedonia', 'mazedonien'], 140: ['zentralafrikanische republik', 'central african republic'], 214: ['dominikanische republik'],
  780: ['trinidad und tobago', 'trinidad and tobago'], 410: ['korea', 'south korea'], 408: ['north korea'], 158: ['taiwan', 'republik china'],
};
/** Lower case, umlauts spelt out, accents and punctuation gone. */
export const norm = s => String(s ?? '').trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.]/g, '').replace(/\s+/g, ' ');

let LIST = null, INDEX = null;
/** Every country: { i, name, id, de, lab: [lon, lat], col, polys (rings of [lon, lat]), boxes, area, main }. */
export function countries() {
  if (LIST) return LIST;
  const A = arcs();
  const ringOf = idx => {
    const r = [];
    idx.forEach((i, k) => { const p = i >= 0 ? A[i] : A[~i].slice().reverse(); for (let j = k ? 1 : 0; j < p.length; j++) r.push(p[j]); });
    // a ring that runs over the date line is unwrapped, so it never spans the whole map
    let off = 0;
    for (let j = 1; j < r.length; j++) {
      const d = r[j][0] + off - r[j - 1][0];
      if (d > 180) off -= 360; else if (d < -180) off += 360;
      if (off) r[j] = [r[j][0] + off, r[j][1]];
    }
    return r;
  };
  LIST = COUNTRIES.map(([name, id, lx, ly, col, polys], i) => {
    const P = polys.map(p => p.map(ringOf));
    const boxes = P.map(rings => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of rings[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return [x0, y0, x1, y1];
    });
    const areas = P.map(rings => Math.abs(ringArea(rings[0])) * Math.cos(((rings[0][0][1] || 0)) * RAD));
    const big = areas.indexOf(Math.max(...areas));
    return { i, name, id, de: DE[id] || null, lab: [lx, ly], col, polys: P, boxes, areas, area: areas.reduce((a, b) => a + b, 0), big };
  });
  return LIST;
}
function ringArea(r) { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return s / 2; }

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
/** The name a country goes by on the map in `lang` (German by default). */
export const nameOf = (c, lang = 'de') => (lang.startsWith('de') && c.de ? c.de : c.name.replace(/ Is\.$/, ' Islands'));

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

/** Named views [lon0, lat0, lon1, lat1], English and German. */
export const VIEWS = {
  world: [-168, -56, 190, 80], welt: [-168, -56, 190, 80],
  europe: [-11, 35, 40, 64], europa: [-11, 35, 40, 64],
  'central-europe': [2, 44, 25, 56], mitteleuropa: [2, 44, 25, 56],
  scandinavia: [3.5, 54, 31.5, 71.2], skandinavien: [3.5, 54, 31.5, 71.2], nordeuropa: [-25, 53, 32, 71.5], 'northern-europe': [-25, 53, 32, 71.5],
  baltic: [9, 53, 31, 61], ostsee: [9, 53, 31, 61],
  britain: [-11, 49.6, 2.4, 59.4], 'britische-inseln': [-11, 49.6, 2.4, 59.4],
  iberia: [-10, 35.6, 4, 44], iberien: [-10, 35.6, 4, 44],
  balkans: [13, 36, 30.5, 47.5], balkan: [13, 36, 30.5, 47.5],
  mediterranean: [-6, 29, 37, 47.5], mittelmeer: [-6, 29, 37, 47.5],
  'middle-east': [25, 12, 63, 42], nahost: [25, 12, 63, 42],
  africa: [-19, -36, 52, 38], afrika: [-19, -36, 52, 38],
  asia: [25, -10, 150, 62], asien: [25, -10, 150, 62],
  'east-asia': [95, 15, 150, 50], ostasien: [95, 15, 150, 50],
  americas: [-170, -56, -30, 72], amerika: [-170, -56, -30, 72],
  'north-america': [-170, 12, -50, 72], nordamerika: [-170, 12, -50, 72],
  'south-america': [-82, -56, -34, 13], suedamerika: [-82, -56, -34, 13],
};

/**
 * The box a view prop means: a named view, four numbers "lon0, lat0, lon1, lat1", or a list of
 * countries ("Dänemark, Schweden, Norwegen" or with +) framed with a margin. Falls back to Europe.
 */
export function viewBox(v) {
  const s = String(v ?? '').trim();
  const named = VIEWS[norm(s).replace(/ /g, '-')];
  if (named) return named.slice();
  const nums = s.split(/[\s,;]+/).map(Number);
  if (nums.length === 4 && nums.every(Number.isFinite) && nums[2] > nums[0] && nums[3] > nums[1]) return nums;
  const cs = s.split(/[,;+]/).map(find).filter(Boolean);
  if (cs.length) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of cs) { const b = mainBox(c); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
    const mx = Math.max(1.2, (x1 - x0) * 0.12), my = Math.max(0.8, (y1 - y0) * 0.12);
    return [x0 - mx, y0 - my, x1 + mx, y1 + my];
  }
  return VIEWS.europe.slice();
}

/**
 * Lays a view out in a frame `W` x `H`: the view's box fits inside `fit` ([x, y, w, h] px,
 * the whole frame by default) and the map fills the frame round it. Returns the map M.
 */
export function mapOf(view, W, H, { fit = null } = {}) {
  const [lon0, lat0, lon1, lat1] = viewBox(view);
  const [fx, fy, fw, fh] = fit || [0, 0, W, H];
  const latC = (lat0 + lat1) / 2, lonC = (lon0 + lon1) / 2, k = Math.cos(clamp(latC, -70, 70) * RAD);
  const s = Math.min(fw / ((lon1 - lon0) * k), fh / (lat1 - lat0));
  const M = { box: [lon0, lat0, lon1, lat1], k, lonC, latC, s, cx: fx + fw / 2, cy: fy + fh / 2, W, H };
  M.key = `${k.toFixed(4)}:${Math.round(lonC)}`;
  return M;
}
/** The camera at rest: the view's centre, no zoom. */
export const home = M => ({ lon: M.lonC, lat: M.latC, z: 1 });
/** A camera between two cameras (zoom in log space, so a zoom feels even). */
export function tween(a, b, t) {
  const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), t));
  // keep the point under the centre moving in step with the zoom
  // A zoom out has a negative reciprocal span. Preserve its sign so
  // the map pans all the way back to its starting point.
  const span = 1 / a.z - 1 / b.z;
  const f = Math.abs(span) < 1e-8 ? t : clamp((1 / a.z - 1 / z) / span);
  return { lon: lerp(a.lon, b.lon, f), lat: lerp(a.lat, b.lat, f), z };
}
/** Pixels per map unit for a camera. */
export const scaleOf = (M, cam) => M.s * cam.z;
/** Where a longitude and latitude land in the frame (px). */
export function project(M, cam, lon, lat) {
  const sz = scaleOf(M, cam);
  return [M.cx + (wrapLon(lon, M.lonC) - cam.lon) * M.k * sz, M.cy - (lat - cam.lat) * sz];
}
/** Back from the frame (px) to longitude and latitude. */
export function unproject(M, cam, x, y) {
  const sz = scaleOf(M, cam);
  return [cam.lon + (x - M.cx) / (M.k * sz), cam.lat - (y - M.cy) / sz];
}
const wrapLon = (lon, c) => (lon - c > 180 ? lon - 360 : lon - c < -180 ? lon + 360 : lon);
/** Sets the context so that map units (x = lon·k, y = -lat) draw in place for the camera. */
function toMap(g, M, cam) {
  const sz = scaleOf(M, cam);
  g.setTransform(sz, 0, 0, sz, M.cx - cam.lon * M.k * sz, M.cy + cam.lat * sz);
}

/** The paths of a country in map units, one per polygon, for this view (cached). */
function pathsOf(M, c) {
  return cached(`geo:${M.key}:${c.i}`, () => c.polys.map((rings, pi) => {
    const b = c.boxes[pi], mid = (b[0] + b[2]) / 2, sh = wrapLon(mid, M.lonC) - mid;
    const P = new Path2D();
    for (const r of rings) {
      r.forEach(([x, y], j) => (j ? P.lineTo((x + sh) * M.k, -y) : P.moveTo((x + sh) * M.k, -y)));
      P.closePath();
    }
    return { P, box: [(b[0] + sh) * M.k, -b[3], (b[2] + sh) * M.k, -b[1]] };
  }));
}
/** The polygons of the map that show in the frame for a camera. */
function visible(M, cam, margin = 0.05) {
  const sz = scaleOf(M, cam), tx = M.cx - cam.lon * M.k * sz, ty = M.cy + cam.lat * sz;
  const mx = M.W * margin, my = M.H * margin, out = [];
  for (const c of countries()) {
    const ps = pathsOf(M, c);
    for (let i = 0; i < ps.length; i++) {
      const b = ps[i].box;
      if (b[2] * sz + tx < -mx || b[0] * sz + tx > M.W + mx || b[3] * sz + ty < -my || b[1] * sz + ty > M.H + my) continue;
      out.push({ c, pi: i, P: ps[i].P });
    }
  }
  return out;
}

// ---------------------------------------------------------------- seas

const SEAS = [
  ['Nordsee', 'North Sea', 3.4, 56.4], ['Ostsee', 'Baltic Sea', 18.6, 55.7], ['Nordmeer', 'Norwegian Sea', 3, 66.5],
  ['Atlantischer Ozean', 'Atlantic Ocean', -24, 47], ['Mittelmeer', 'Mediterranean Sea', 18, 34.6], ['Schwarzes Meer', 'Black Sea', 34.6, 43.4],
  ['Barentssee', 'Barents Sea', 40, 73], ['Kaspisches Meer', 'Caspian Sea', 50.6, 42.4], ['Golf von Biskaya', 'Bay of Biscay', -5.5, 45.4],
  ['Pazifischer Ozean', 'Pacific Ocean', -140, 12], ['Atlantik', 'Atlantic', -38, 28], ['Indischer Ozean', 'Indian Ocean', 78, -18],
  ['Karibik', 'Caribbean Sea', -74, 14.6], ['Arabisches Meer', 'Arabian Sea', 63, 15], ['Rotes Meer', 'Red Sea', 38.4, 20.2],
  ['Bottnischer Meerbusen', 'Gulf of Bothnia', 20.4, 62.6], ['Japanisches Meer', 'Sea of Japan', 135, 40.5], ['Südchinesisches Meer', 'South China Sea', 114, 13],
];

// ---------------------------------------------------------------- drawing the map

/**
 * Draws the map for a camera: the graticule, water lines along the coasts, the land laid on the
 * sea with a shadow, every country in its colour (`colourOf(c)` gives a side's colour or null
 * for its paper colour), the borders, then the names (see labels()). `skip(c)` leaves a country
 * out (a piece lifted from it is drawn by piece()).
 */
export function drawMap(g, S, M, cam, { colourOf = () => null, skip = null } = {}) {
  const { u, W, H } = S, sz = scaleOf(M, cam), px = 1 / sz;
  g.save();
  // the graticule: every 10 degrees, every 5 when the view is close
  const step = sz > 40 ? 2 : sz > 14 ? 5 : 10;
  const [lonA, latB] = unproject(M, cam, 0, 0), [lonB, latA] = unproject(M, cam, W, H);
  g.strokeStyle = rgba(PAL.seaLine, 0.28); g.lineWidth = Math.max(1, 0.12 * u); g.setLineDash([0.5 * u, 0.7 * u]);
  g.beginPath();
  for (let lo = Math.ceil(lonA / step) * step; lo <= lonB; lo += step) { const x = project(M, cam, lo, 0)[0]; g.moveTo(x, 0); g.lineTo(x, H); }
  for (let la = Math.ceil(latA / step) * step; la <= latB; la += step) { const y = project(M, cam, 0, la)[1]; g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke(); g.setLineDash([]);
  const vis = visible(M, cam);
  toMap(g, M, cam);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // Engraved swell is fixed to the map. Draw it under the land so
  // coastlines naturally interrupt the rows during the camera move.
  const spacing = 7.5 * u / M.s;
  g.lineWidth = .16 * u * px; g.strokeStyle = rgba(PAL.seaLine,.44);
  g.beginPath();
  const bounds = [lonA * M.k, -latB, lonB * M.k, -latA];
  for (let j = Math.floor(bounds[1]/spacing); j <= Math.ceil(bounds[3]/spacing); j++) {
    for (let i = Math.floor(bounds[0]/spacing); i <= Math.ceil(bounds[2]/spacing); i++) {
      const t = Math.sin(i*3.1+j*11.7);
      if (t < .25) continue;
      const x = (i + t * .45)*spacing, y = (j + Math.cos(i*309+j*7)*.4)*spacing;
      const r = spacing * (.06 + .047*t);
      for (let l=0;l<2;l++) {
        const a = x + l*r*.83, b = y + l*r*.78;
        g.moveTo(a-r*2,b);
        for(let d=-1;d<=1;d+=2) g.quadraticCurveTo(a+d*r,b+r*.78,a+(d+1)*r,b);
      }
    }
  }
  g.stroke();
  // water lines: rings along every coast, fainter further out
  const land = new Path2D();
  for (const v of vis) land.addPath(v.P);
  [1.9, 1.2, 0.6].forEach((d, i) => {
    g.lineWidth = 2 * d * u * px; g.strokeStyle = mix(PAL.sea, PAL.seaLine, 0.2 + 0.17 * i); g.stroke(land);
    g.lineWidth = (2 * d - 0.3) * u * px; g.strokeStyle = PAL.sea; g.stroke(land);
  });
  // the land is a sheet laid on the sea: its shadow, then the countries
  g.save();
  g.translate(0.28 * u * px * 0.8, 0.28 * u * px);
  g.fillStyle = rgba('#2a2a2a', 0.22); g.fill(land);
  g.restore();
  for (const v of vis) {
    if (skip && skip(v.c)) continue;
    g.fillStyle = colourOf(v.c) || landOf(v.c);
    g.fill(v.P, 'evenodd');
  }
  // A narrow bevel catches the light on the upper edge of the paper.
  g.save();
  g.clip(land);
  g.translate(.05*u*px,.19*u*px);
  g.lineWidth = .36*u*px; g.strokeStyle = rgba('#fff4d5',.7);
  g.stroke(land);
  g.restore();
  // borders and coasts: a thin warm line
  g.lineWidth = Math.max(0.9, 0.13 * u) * px; g.strokeStyle = rgba('#4a3524', 0.5);
  for (const v of vis) if (!(skip && skip(v.c))) g.stroke(v.P);
  g.restore();
}

/**
 * Where a country's name goes and how: the label point, the angle of the land round it (names of
 * long countries run along them, as on an atlas) and the room along that angle, in map units.
 */
function spotOf(M, c) {
  return cached(`spot:${M.key}:${c.i}`, () => {
    const ring = c.polys[c.big][0], b = c.boxes[c.big];
    const L = [wrapLon(c.lab[0], M.lonC) * M.k, -c.lab[1]], sh = wrapLon((b[0] + b[2]) / 2, M.lonC) - (b[0] + b[2]) / 2;
    const r = 0.3 * Math.hypot((b[2] - b[0]) * M.k, b[3] - b[1]);
    let n = 0, mx = 0, my = 0;
    const pts = [];
    for (const [x, y] of ring) { const X = (x + sh) * M.k, Y = -y; if (Math.hypot(X - L[0], Y - L[1]) <= r) { pts.push([X, Y]); mx += X; my += Y; n++; } }
    if (n < 6) return { L, a: 0, len: (b[2] - b[0]) * M.k, wid: b[3] - b[1] };
    mx /= n; my /= n;
    let xx = 0, yy = 0, xy = 0;
    for (const [X, Y] of pts) { xx += (X - mx) ** 2; yy += (Y - my) ** 2; xy += (X - mx) * (Y - my); }
    let a = 0.5 * Math.atan2(2 * xy, xx - yy);
    const l1 = (xx + yy) / 2 + Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy), l2 = (xx + yy) / 2 - Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    if (Math.sqrt(l1 / Math.max(1e-9, l2)) < 1.7) a = 0;
    if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
    a = clamp(a, -1.35, 1.35);
    const ca = Math.cos(a), sa = Math.sin(a);
    let lo = 1e9, hi = -1e9, wlo = 1e9, whi = -1e9;
    for (const [X, Y] of pts) { const t = (X - L[0]) * ca + (Y - L[1]) * sa, w = -(X - L[0]) * sa + (Y - L[1]) * ca; lo = Math.min(lo, t); hi = Math.max(hi, t); wlo = Math.min(wlo, w); whi = Math.max(whi, w); }
    return { L, a, len: 2 * Math.min(-lo, hi), wid: 2 * Math.min(-wlo, whi) };
  });
}

/** A coarse mask of the land for a camera (a quarter of the frame's size), to keep sea names on the sea. */
function maskOf(S, M, cam) {
  const key = `mask:${M.key}:${S.W}x${S.H}:${cam.lon.toFixed(3)}:${cam.lat.toFixed(3)}:${cam.z.toFixed(3)}`;
  return cached(key, () => {
    const q = 4, w = Math.ceil(S.W / q), h = Math.ceil(S.H / q);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const p = c.getContext('2d');
    p.fillStyle = '#000'; p.fillRect(0, 0, w, h);
    const sz = scaleOf(M, cam);
    p.setTransform(sz / q, 0, 0, sz / q, (M.cx - cam.lon * M.k * sz) / q, (M.cy + cam.lat * sz) / q);
    p.fillStyle = '#fff';
    for (const v of visible(M, cam)) p.fill(v.P);
    const d = p.getImageData(0, 0, w, h).data;
    return { land: (x, y) => { const i = (Math.floor(clamp(y / q, 0, h - 1)) * w + Math.floor(clamp(x / q, 0, w - 1))) * 4; return d[i] > 100; } };
  });
}

/**
 * The longest run of a country's land along a row of the frame (rows a tenth of the frame apart,
 * the middle ones first): where to name a country whose label point the camera has left behind.
 */
function runOf(g, M, cam, S, c) {
  const { W, H } = S, ps = pathsOf(M, c);
  g.save();
  toMap(g, M, cam);
  const runs = [];
  const cols = 32;
  for (const r of [5, 4, 6, 3, 7, 2, 8]) {
    const y = (H * r) / 10;
    let start = -1, best = null;
    for (let i = 0; i <= cols; i++) {
      const x = (W * (i + 0.5)) / (cols + 1);
      const inside = i < cols && ps.some(p => g.isPointInPath(p.P, x, y, 'evenodd'));
      if (inside && start < 0) start = x;
      if (!inside && start >= 0) {
        const len = x - start - W / (cols + 1);
        if (!best || len > best.len) best = { len, at: [start + len / 2, y] };
        start = -1;
      }
    }
    if (best) runs.push(best);
  }
  g.restore();
  return runs;
}

/**
 * The names: countries in spaced capitals at a size that suits their size in the frame, along
 * the land when it is long (`big` lists those of the story: set larger and always named, in
 * cream on their side colour, or in ink with a cream halo where the land is too small), then the
 * seas in small blue letters where they fall on open water. Names that would touch a box in
 * `avoid` ([x, y, w, h] px), another name or the frame's edge are left out. `rename(c)` may give
 * a country another name, or '' for none; `skip(c)` leaves it out; `keep(c)` places its name but
 * does not print it (a piece torn out prints it itself, where the map had it). Returns every name
 * placed: { c, name, x, y, a, size, spill, box }.
 */
export function labels(g, S, M, cam, { big = [], avoid = [], rename = null, colourOf = () => null, lang = 'de', seas = true, skip = null, keep = null } = {}) {
  const { u, W, H } = S, sz = scaleOf(M, cam);
  const hit = (b, list) => list.some(([ax, ay, aw, ah]) => b[0] < ax + aw && b[0] + b[2] > ax && b[1] < ay + ah && b[1] + b[3] > ay);
  const inFrame = b => b[0] > u && b[1] > u && b[0] + b[2] < W - u && b[1] + b[3] < H - u;
  const taken = [], placed = [];
  const font = s => `600 ${s.toFixed(1)}px Fraunces, Georgia, serif`;
  // how much of the frame a country's main land covers (its box, cut to the frame)
  const shown = c => {
    const b = c.boxes[c.big], [x0, y0] = project(M, cam, b[0], b[3]), [x1, y1] = project(M, cam, b[2], b[1]);
    return Math.max(0, Math.min(W, x1) - Math.max(0, x0)) * Math.max(0, Math.min(H, y1) - Math.max(0, y0));
  };
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const vis = new Set(visible(M, cam).map(v => v.c));
  const order = [...vis].sort((a, b) => (big.includes(b) - big.includes(a)) || b.area - a.area);
  for (const c of order) {
    if (skip && skip(c)) continue;
    let name = rename ? rename(c) : null;
    if (name === '') continue;
    name = (name || nameOf(c, lang)).toUpperCase();
    const star = big.includes(c);
    const sp = spotOf(M, c), len = sp.len * sz, wid = sp.wid * sz;
    if (!star && (len < 6 * u || wid < 2 * u)) continue;
    let size = clamp(Math.sqrt(c.areas[c.big] * M.k) * sz * 0.085, 1.3 * u, star ? 3.4 * u : 2.4 * u);
    if (star) size = Math.max(size, 2.1 * u);
    g.font = font(size); g.letterSpacing = `${(size * 0.3).toFixed(1)}px`;
    let w = g.measureText(name).width;
    // shrink to the room along the land; a name of the story that still does not fit spills, in ink
    if (w > len * 0.86) { const s2 = Math.max(star ? 1.55 * u : 1.2 * u, size * (len * 0.86) / w); size = s2; g.font = font(size); g.letterSpacing = `${(size * 0.3).toFixed(1)}px`; w = g.measureText(name).width; }
    const spill = w > len * 0.95 || size * 1.1 > wid;
    if (spill && !star) continue;
    // where the name may go: its label point, else the longest runs of its land in the frame
    const spots = [[M.cx + (sp.L[0] - cam.lon * M.k) * sz, M.cy + (sp.L[1] + cam.lat) * sz, spill ? 0 : sp.a]];
    let x, y, a, box = null;
    for (let i = 0; i < 8 && !box; i++) {
      if (i === 1 && shown(c) > 0.05 * W * H) for (const r of runOf(g, M, cam, S, c)) if (r.len >= w * 1.15 && r.len >= 12 * u) spots.push([r.at[0], r.at[1], 0]);
      if (i >= spots.length) break;
      [x, y, a] = spots[i];
      const ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), bw = w * ca + size * 1.2 * sa, bh = w * sa + size * 1.2 * ca;
      const b = [x - bw / 2, y - bh / 2, bw, bh];
      if (inFrame(b) && !hit(b, avoid) && !hit(b, taken)) box = b;
    }
    if (!box) continue;
    taken.push(box);
    const L = { c, name, x, y, a, size, spill, box };
    placed.push(L);
    if (!(keep && keep(c))) printName(g, L, !!colourOf(c));
  }
  if (seas) {
    const mask = maskOf(S, M, cam);
    const size = 1.7 * u;
    g.font = font(size); g.letterSpacing = `${(0.28 * u).toFixed(1)}px`;
    g.fillStyle = rgba(shade(PAL.seaLine, 0.3), 0.85);
    for (const [de, en, lo, la] of SEAS) {
      const [x, y] = project(M, cam, lo, la), name = lang.startsWith('de') ? de : en;
      const w = g.measureText(name).width, h = size * 1.3;
      const box = [x - w / 2, y - h / 2, w, h];
      if (!inFrame(box) || hit(box, avoid) || hit(box, taken)) continue;
      let wet = true;
      for (let i = 0; i <= 8 && wet; i++) for (const yy of [y - h / 2, y, y + h / 2]) if (mask.land(x - w / 2 - u + (i / 8) * (w + 2 * u), yy)) { wet = false; break; }
      if (!wet) continue;
      taken.push(box);
      g.fillText(name, x + 0.14 * u, y);
    }
  }
  g.restore();
  return placed;
}

/**
 * Prints a name placed by labels() (`L`): cream on a side colour (`own`), ink on plain land, or
 * ink with a cream halo where it spills over the edge of a small country.
 */
export function printName(g, { name, x, y, a, size, spill }, own) {
  g.save();
  g.font = `600 ${size.toFixed(1)}px Fraunces, Georgia, serif`; g.letterSpacing = `${(size * 0.3).toFixed(1)}px`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.translate(x, y); g.rotate(a);
  if (spill || !own) {
    if (spill) { g.lineWidth = size * 0.32; g.strokeStyle = rgba(PAL.cream, 0.9); g.strokeText(name, size * 0.15, 0); }
    g.fillStyle = rgba(PAL.ink, spill ? 0.9 : 0.62);
  } else g.fillStyle = rgba(PAL.paper, 0.94);
  // the tracking runs on after the last letter: shift by half of it to centre the letters
  g.fillText(name, size * 0.15, 0);
  g.restore();
}

/** A compass rose (`r` px) at (x, y): an eight-pointed star in ink and cream, N above it. */
export function compass(g, x, y, r, { col = PAL.ink } = {}) {
  g.save();
  g.translate(x, y);
  const star = (n, R, w, rot) => {
    for (let i = 0; i < n; i++) {
      const a = rot + (i * TAU) / n;
      const tip = [Math.sin(a) * R, -Math.cos(a) * R], l = [Math.sin(a - Math.PI / 2) * w, -Math.cos(a - Math.PI / 2) * w], rr = [-l[0], -l[1]];
      g.fillStyle = col; g.fill(poly([[0, 0], tip, l]));
      g.fillStyle = PAL.cream; g.fill(poly([[0, 0], tip, rr]));
      g.strokeStyle = col; g.lineWidth = r * 0.03; g.stroke(poly([[0, 0], l, tip, rr]));
    }
  };
  g.strokeStyle = rgba(col, 0.8); g.lineWidth = r * 0.035;
  g.beginPath(); g.arc(0, 0, r * 0.62, 0, TAU); g.stroke();
  star(4, r * 0.62, r * 0.1, Math.PI / 4);
  star(4, r, r * 0.16, 0);
  g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * 0.07, 0, TAU); g.fill();
  g.font = `900 ${(r * 0.42).toFixed(1)}px Fraunces, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText('N', 0, -r * 1.08);
  g.restore();
}

/** The room the compass rose of compass(g, x, y, r) takes, its N included: [x, y, w, h] px, for the names to keep clear of. */
export const roseBox = (x, y, r) => [x - r * 1.05, y - r * 1.5, r * 2.1, r * 2.55];
/** The room a scale bar of scaleBar() at (x, y), up to `maxW` long, may take with its figures: [x, y, w, h] px. */
export const barBox = (S, x, y, maxW, align = 'left') => [(align === 'right' ? x - maxW : x) - 1.6 * S.u, y - 2.4 * S.u, maxW + 5.2 * S.u, 3.4 * S.u];
/**
 * A scale bar at (x, y) px no longer than `maxW`: the longest round distance that fits, in
 * alternate ink and cream segments, the distances above it.
 */
export function scaleBar(g, S, M, cam, x, y, maxW, { align = 'left' } = {}) {
  const { u } = S, kmPx = 111.2 / scaleOf(M, cam);
  const nice = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000];
  let L = nice[0];
  for (const n of nice) if (n / kmPx <= maxW) L = n;
  const w = L / kmPx, h = 0.7 * u, x0 = align === 'right' ? x - w : x;
  g.save();
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? PAL.cream : PAL.ink; g.fillRect(x0 + (w * i) / 4, y, w / 4, h); }
  g.strokeStyle = PAL.ink; g.lineWidth = Math.max(1, 0.14 * u); g.strokeRect(x0, y, w, h);
  g.fillStyle = PAL.ink; g.font = `600 ${(1.5 * u).toFixed(1)}px Fraunces, Georgia, serif`; g.textBaseline = 'bottom';
  g.textAlign = 'center';
  g.fillText('0', x0, y - 0.35 * u); g.fillText(String(L / 2), x0 + w / 2, y - 0.35 * u);
  g.fillText(`${L} km`, x0 + w, y - 0.35 * u);
  g.restore();
  return w;
}

// ---------------------------------------------------------------- torn pieces

/** The printed colour of a country that plays no part. */
export const landOf = c => PAL.land[c.col % 5];

/**
 * A territory as a piece of paper: the polygons of the countries `cs` that lie in the view (the
 * smallest islands, under 0.2% of the largest, are left on the map), their rings in map units,
 * the centre and the box.
 */
export function pieceOf(M, cs) {
  const key = `piece:${M.key}:${M.box.join(',')}:${cs.map(c => c.i).join('+')}`;
  return cached(key, () => {
    const rings = [];
    const [v0, w0, v1, w1] = M.box, mx = (v1 - v0) * 0.15, my = (w1 - w0) * 0.15;
    const inView = (c, pi) => { const b = c.boxes[pi], sh = wrapLon((b[0] + b[2]) / 2, M.lonC) - (b[0] + b[2]) / 2; return b[2] + sh > v0 - mx && b[0] + sh < v1 + mx && b[3] > w0 - my && b[1] < w1 + my; };
    let big = 0;
    for (const c of cs) c.areas.forEach((a, pi) => { if (inView(c, pi)) big = Math.max(big, a); });
    for (const c of cs) c.polys.forEach((rs, pi) => {
      if (!inView(c, pi) || c.areas[pi] < big * 0.002) return;
      const b = c.boxes[pi], mid = (b[0] + b[2]) / 2, sh = wrapLon(mid, M.lonC) - mid;
      rings.push({ c, pi, outer: rs[0].map(([x, y]) => [(x + sh) * M.k, -y]), holes: rs.slice(1).map(r => r.map(([x, y]) => [(x + sh) * M.k, -y])) });
    });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ax = 0, ay = 0, aw = 0;
    for (const r of rings) {
      for (const [x, y] of r.outer) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const a = Math.abs(ringArea(r.outer));
      const cx = r.outer.reduce((s, p) => s + p[0], 0) / r.outer.length, cy = r.outer.reduce((s, p) => s + p[1], 0) / r.outer.length;
      ax += cx * a; ay += cy * a; aw += a;
    }
    const main = cs[0];
    const lab = main ? [wrapLon(main.lab[0], M.lonC) * M.k, -main.lab[1]] : [(x0 + x1) / 2, (y0 + y1) / 2];
    return { cs, rings, box: [x0, y0, x1, y1], c: aw ? [ax / aw, ay / aw] : [(x0 + x1) / 2, (y0 + y1) / 2], lab };
  });
}
/**
 * The torn outline of a piece in map units, torn `0.42 u` px deep when drawn at `sz` px a unit:
 * { P (every ring), rings: [{ P, len }] } (len in map units, for the tear that runs round it).
 */
function tornOf(M, pc, sz, u) {
  const k = Math.round(sz * 4) / 4;
  return cached(`torn:${M.key}:${pc.cs.map(c => c.i).join('+')}:${k}`, () => {
    const step = (0.45 * u) / k, amp = (0.42 * u) / k;
    const P = new Path2D(), rings = [];
    for (const r of pc.rings) {
      const pts = jag(r.outer, { seed: `tear:${r.c.i}:${r.pi}`, amp, step, fine: 0.55 });
      const R = new Path2D();
      let len = 0;
      pts.forEach(([x, y], j) => { if (j) { R.lineTo(x, y); len += Math.hypot(x - pts[j - 1][0], y - pts[j - 1][1]); } else R.moveTo(x, y); });
      R.closePath();
      rings.push({ P: R, len });
      P.addPath(R);
      for (const h of r.holes) { const H = new Path2D(); h.forEach(([x, y], j) => (j ? H.lineTo(x, y) : H.moveTo(x, y))); H.closePath(); P.addPath(H); }
    }
    return { P, rings };
  });
}
/** The plain outline of a piece in map units. */
function outlineOf(M, pc) {
  return cached(`outline:${M.key}:${pc.cs.map(c => c.i).join('+')}`, () => {
    const P = new Path2D();
    for (const r of pc.rings) for (const ring of [r.outer, ...r.holes]) { ring.forEach(([x, y], j) => (j ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); }
    return P;
  });
}

/**
 * The hole a lifted piece leaves: the board shows through, the map's torn edge is white round
 * it, and the edge throws a little shadow into the hole. `open` 0..1 fades it in as the tear runs.
 */
export function hole(g, S, M, cam, pc, open = 1) {
  if (open <= 0) return;
  const { u } = S, sz = scaleOf(M, cam), px = 1 / sz;
  const T = tornOf(M, pc, sz, u).P;
  g.save();
  toMap(g, M, cam);
  g.globalAlpha = clamp(open);
  g.fillStyle = PAL.kraft; g.fill(T, 'evenodd');
  g.save(); g.clip(T, 'evenodd');
  g.lineWidth = 1.4 * u * px; g.strokeStyle = rgba('#2a1a10', 0.38);
  g.translate(0.45 * u * px, 0.6 * u * px); g.stroke(T);
  g.restore();
  g.lineWidth = 0.55 * u * px; g.strokeStyle = PAL.paper; g.stroke(T);
  g.restore();
}

/**
 * Draws a piece of the map torn out: with `tear` < 1 only the white of the tear running round its
 * edge (on the map, the piece not yet loose); then lifted by `lift` (0..1: the shadow grows and
 * it grows a little toward the camera), moved by `dx`, `dy` px and turned by `rot`. `front` is
 * its colour; `label` is its name as labels() placed it on the map (frame px where the piece
 * lies; `own` false prints it in ink, as on plain land), printed on it and carried along. It is never turned over: the back of a territory is its
 * mirror image, which no longer fits its hole.
 */
export function piece(g, S, M, cam, pc, { tear = 1, lift = 0, dx = 0, dy = 0, rot = 0, front = PAL.land[0], label = null } = {}) {
  const { u } = S, sz = scaleOf(M, cam), px = 1 / sz;
  const TT = tornOf(M, pc, sz, u), T = TT.P, O = outlineOf(M, pc);
  const [cx, cy] = pc.c;
  const grow = 1 + 0.06 * lift;
  g.save();
  toMap(g, M, cam);
  g.translate(cx + dx * px, cy + dy * px); g.rotate(rot); g.scale(grow, grow); g.translate(-cx, -cy);
  g.lineJoin = 'round';
  if (tear >= 1) {
    // lifted: a soft shadow on the map below, further off the higher it is
    g.save();
    g.shadowColor = `rgba(40, 24, 14, ${0.34 - 0.1 * lift})`; g.shadowBlur = (0.5 + 2.2 * lift) * u;
    g.shadowOffsetX = (0.35 + 2.4 * lift) * u; g.shadowOffsetY = (0.45 + 3.2 * lift) * u;
    g.fillStyle = PAL.paper; g.fill(T, 'evenodd');
    g.restore();
    g.fillStyle = PAL.paper; g.fill(T, 'evenodd');
    g.fillStyle = front; g.fill(O, 'evenodd');
    g.lineWidth = Math.max(0.9, 0.13 * u) * px; g.strokeStyle = rgba('#4a3524', 0.4); g.stroke(O);
  } else if (tear > 0) {
    // the tear runs round every ring of the edge at once: white fibres where it has gone
    g.lineWidth = 0.5 * u * px; g.strokeStyle = PAL.paper;
    for (const r of TT.rings) { g.setLineDash([r.len * tear, r.len * 2]); g.stroke(r.P); }
    g.setLineDash([]);
  }
  g.restore();
  if (label && tear >= 1) {
    // the name rides with the piece, about its centre
    const ccx = M.cx + (cx - cam.lon * M.k) * sz, ccy = M.cy + (cy + cam.lat) * sz;
    const ox = (label.x - ccx) * grow, oy = (label.y - ccy) * grow;
    const c = Math.cos(rot), s = Math.sin(rot);
    printName(g, { ...label, x: ccx + dx + ox * c - oy * s, y: ccy + dy + ox * s + oy * c, a: label.a + rot, size: label.size * grow }, label.own ?? true);
  }
}
/**
 * Where to print a piece's name `w` px wide (frame px): its label point, or the nearest point on
 * the piece, in steps out from it, where the name keeps clear of the boxes in `avoid`.
 */
export function nameSpot(g, S, M, cam, pc, w, avoid = []) {
  const { u, W, H } = S, at = pieceAt(M, cam, pc), O = outlineOf(M, pc), h = 3.4 * u;
  const hit = b => avoid.some(([x, y, bw, bh]) => b[0] < x + bw && b[0] + b[2] > x && b[1] < y + bh && b[1] + b[3] > y);
  g.save();
  toMap(g, M, cam);
  let spot = at.lab;
  search: for (const r of [0, 3, 6, 9, 12, 16, 20]) {
    for (let a = 0; a < (r ? 8 : 1); a++) {
      const x = at.lab[0] + Math.cos((a * Math.PI) / 4) * r * u, y = at.lab[1] + Math.sin((a * Math.PI) / 4) * r * u;
      const b = [x - w / 2, y - h / 2, w, h];
      if (b[0] < u || b[1] < u || b[0] + w > W - u || b[1] + h > H - u || hit(b) || !g.isPointInPath(O, x, y, 'evenodd')) continue;
      spot = [x, y];
      break search;
    }
  }
  g.restore();
  return spot;
}
/** Whether a piece lying in its place covers any of a grid of points over the box [x, y, w, h] px. */
export function covers(g, M, cam, pc, [x, y, w, h], n = 8) {
  const O = outlineOf(M, pc);
  g.save();
  toMap(g, M, cam);
  let hit = false;
  for (let i = 0; i <= n && !hit; i++) for (let j = 0; j <= n / 2 && !hit; j++) hit = g.isPointInPath(O, x + (w * i) / n, y + (h * j) / (n / 2), 'evenodd');
  g.restore();
  return hit;
}
/** Where a piece's centre and label are in the frame (px) for a camera. */
export function pieceAt(M, cam, pc) {
  const sz = scaleOf(M, cam);
  const f = ([x, y]) => [M.cx + (x - cam.lon * M.k) * sz, M.cy + (y + cam.lat) * sz];
  const [x0, y0] = f([pc.box[0], pc.box[1]]), [x1, y1] = f([pc.box[2], pc.box[3]]);
  return { c: f(pc.c), lab: f(pc.lab), box: [x0, y0, x1 - x0, y1 - y0] };
}
/**
 * The seam of a piece (frame px): the points of its largest ring that it shares with the
 * countries `others`. Neighbours are cut from the same arcs, so a shared point is the same point.
 */
export function seamOf(M, cam, pc, others) {
  if (!others.length) return [];
  const sz = scaleOf(M, cam), best = largest(pc);
  const keys = cached(`seam:${others.map(c => c.i).join('+')}`, () => {
    const s = new Set();
    for (const c of others) for (const rs of c.polys) for (const ring of rs) for (const [x, y] of ring) s.add(`${x},${y}`);
    return s;
  });
  const src = best.c.polys[best.pi][0], out = [];
  best.outer.forEach(([x, y], i) => { if (keys.has(`${src[i][0]},${src[i][1]}`)) out.push([M.cx + (x - cam.lon * M.k) * sz, M.cy + (y + cam.lat) * sz]); });
  return out;
}
const largest = pc => pc.rings.reduce((a, r) => (Math.abs(ringArea(r.outer)) > Math.abs(ringArea(a.outer)) ? r : a));
/** The outline of a piece in frame px (for tape and pins along its edge): its largest ring. */
export function edgeOf(M, cam, pc) {
  const sz = scaleOf(M, cam);
  return largest(pc).outer.map(([x, y]) => [M.cx + (x - cam.lon * M.k) * sz, M.cy + (y + cam.lat) * sz]);
}
