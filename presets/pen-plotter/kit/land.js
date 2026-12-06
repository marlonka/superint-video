// The land: country outlines from the packed Natural Earth data in atlas.js (public domain, by way of
// world-atlas, ISC; see its head), decoded once and found by their German or English name or ISO
// number. Polygons are rings of [lon, lat]. From this project's comic-history map
// (presets/comic-history/kit/geo.js), the decoding and the names only.
import { Q, ARCS, COUNTRIES } from './atlas.js';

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

