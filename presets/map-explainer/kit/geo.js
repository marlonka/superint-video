// The geography the maps are made of, and how to find things in it. Countries come from land.js (Natural
// Earth outlines, public domain); places, rivers and lakes from earth.js (Natural Earth, public domain).
// Seas, straits, canals and capes are a small table of our own: names and rough label points, plain
// geographic facts. where() turns what a user types ("Rotterdam", "Straße von Hormus", "56.4 26.6",
// "Iran") into a point; the great-circle helpers measure and draw between points. Points are [lon, lat]
// in degrees.
import { countries, find, nameOf, norm, mainBox } from './land.js';
import { ARCS, COUNTRIES } from './atlas.js';
import { PLACES, RIVERS, LAKES, REGIONS } from './earth.js';

export { countries, find, nameOf, norm, mainBox };
export const RAD = Math.PI / 180, EARTH_KM = 6371;

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VAL = (() => { const v = new Int16Array(128).fill(-1); for (let i = 0; i < 64; i++) v[A64.charCodeAt(i)] = i; return v; })();
// A run of zigzag base-64 varints (x, y deltas in units of 0.02 degrees) as [lon, lat] points.
function decode(s) {
  const out = []; let z = 0, sh = 0, x = 0, y = 0, half = null;
  for (let i = 0; i < s.length; i++) {
    const v = VAL[s.charCodeAt(i)];
    z |= (v & 31) << sh;
    if (v & 32) { sh += 5; continue; }
    const d = z & 1 ? -((z + 1) >> 1) : z >> 1;
    z = 0; sh = 0;
    if (half === null) half = d; else { x += half; y += d; out.push([x * .02, y * .02]); half = null; }
  }
  return out;
}

// ------------------------------------------------------------------ borders and coasts

let LINES = null;
/** Land borders between two countries: [{ a, b (country indices), pts }]; and coasts: [{ a, pts }]. */
export function lines() {
  if (LINES) return LINES;
  const list = countries(), uses = new Map();
  COUNTRIES.forEach(([, , , , , polys], ci) => polys.forEach(p => p.forEach(ring => ring.forEach(i => {
    const k = i >= 0 ? i : ~i;
    if (!uses.has(k)) uses.set(k, new Set());
    uses.get(k).add(ci);
  }))));
  const arcs = ARCS.split('|');
  const borders = [], coasts = [];
  // the arcs decoded once more (land.js keeps its own copy inside the rings), the date line unwrapped
  const arcPts = k => {
    const p = decode(arcs[k]);
    let off = 0;
    for (let j = 1; j < p.length; j++) { const d = p[j][0] + off - p[j - 1][0]; if (d > 180) off -= 360; else if (d < -180) off += 360; if (off) p[j] = [p[j][0] + off, p[j][1]]; }
    return p;
  };
  for (const [k, set] of uses) {
    const who = [...set];
    if (who.length >= 2) borders.push({ a: who[0], b: who[1], pts: arcPts(k) });
    else coasts.push({ a: who[0], pts: arcPts(k) });
  }
  LINES = { borders, coasts, list };
  return LINES;
}
// ------------------------------------------------------------------ rivers and lakes

let RIV = null, LAK = null;
/** Rivers: [{ de, name, rank (1 the largest), lines: [[lon, lat] ...] }]. */
export function rivers() {
  if (!RIV) RIV = RIVERS.map(([de, name, rank, s]) => ({ de, name, rank, lines: s.split(' ').map(decode).filter(l => l.length > 1) }));
  return RIV;
}
/** Lakes: [{ de, name, ring }]. */
export function lakes() {
  if (!LAK) LAK = LAKES.map(([de, name, s]) => ({ de, name, ring: decode(s) }));
  return LAK;
}

let REG = null;
/** Mountain ranges and deserts: [{ kind ('m' | 'd'), de, name, lon, lat (label point), rank, rings }]. */
export function regions() {
  if (!REG) REG = REGIONS.map(([kind, de, name, lon, lat, rank, s]) => ({ kind, de: de || null, name, lon, lat, rank, rings: s.split(' ').map(decode).filter(r => r.length > 2) }));
  return REG;
}

// ------------------------------------------------------------------ places

let PL = null;
/** Cities: [{ name, de, en, lon, lat, size (0 over 5 million … 3), cap }], largest first. */
export function places() {
  if (PL) return PL;
  PL = PLACES.split('\n').map(l => {
    const [name, de, en, x, y, k] = l.split('|');
    const n = parseInt(k, 10);
    return { name, de: de || null, en: en || null, lon: parseInt(x, 36) / 100, lat: parseInt(y, 36) / 100, size: n & 3, cap: n >= 4 };
  });
  return PL;
}
/** The name a place goes by in `lang`. */
export const placeName = (p, lang = 'de') => (lang.startsWith('de') ? p.de || p.name : p.en || p.name);

// Seas and oceans: German name, English name, label point, size (0 an ocean … 3 a small sea).
export const SEAS = [
  ['Atlantischer Ozean', 'Atlantic Ocean', -38, 30, 0], ['Südatlantik', 'South Atlantic', -18, -28, 0],
  ['Pazifischer Ozean', 'Pacific Ocean', -145, 12, 0], ['Westpazifik', 'Western Pacific', 160, 20, 0],
  ['Indischer Ozean', 'Indian Ocean', 78, -18, 0], ['Arktischer Ozean', 'Arctic Ocean', 20, 85, 0], ['Südlicher Ozean', 'Southern Ocean', 60, -60, 0],
  ['Nordsee', 'North Sea', 3.5, 56, 2], ['Ostsee', 'Baltic Sea', 19.4, 57.2, 2], ['Mittelmeer', 'Mediterranean Sea', 18, 34.3, 1],
  ['Schwarzes Meer', 'Black Sea', 34, 43.3, 2], ['Kaspisches Meer', 'Caspian Sea', 50.6, 42, 2], ['Rotes Meer', 'Red Sea', 38.4, 20.2, 2],
  ['Persischer Golf', 'Persian Gulf', 51.4, 27, 2], ['Golf von Oman', 'Gulf of Oman', 58.6, 24.6, 3], ['Arabisches Meer', 'Arabian Sea', 64, 15, 1],
  ['Golf von Aden', 'Gulf of Aden', 48, 12.6, 3], ['Golf von Bengalen', 'Bay of Bengal', 88, 15, 1], ['Andamanensee', 'Andaman Sea', 96, 10, 2],
  ['Südchinesisches Meer', 'South China Sea', 114, 13, 1], ['Ostchinesisches Meer', 'East China Sea', 125.5, 29, 2], ['Gelbes Meer', 'Yellow Sea', 123, 36, 2],
  ['Japanisches Meer', 'Sea of Japan', 134.5, 40.5, 2], ['Philippinensee', 'Philippine Sea', 133, 18, 1], ['Korallenmeer', 'Coral Sea', 155, -17, 1],
  ['Tasmansee', 'Tasman Sea', 160, -38, 1], ['Beringmeer', 'Bering Sea', -178, 58, 1], ['Ochotskisches Meer', 'Sea of Okhotsk', 150, 53, 2],
  ['Golf von Mexiko', 'Gulf of Mexico', -90, 25, 1], ['Karibisches Meer', 'Caribbean Sea', -75, 15, 1], ['Hudsonbucht', 'Hudson Bay', -85, 60, 2],
  ['Golf von Biskaya', 'Bay of Biscay', -5, 45.6, 3], ['Ärmelkanal', 'English Channel', -2.2, 50.1, 3], ['Barentssee', 'Barents Sea', 40, 73, 2],
  ['Europäisches Nordmeer', 'Norwegian Sea', 3, 68, 2], ['Adria', 'Adriatic Sea', 15.6, 42.8, 3], ['Ägäis', 'Aegean Sea', 25, 38.6, 3],
  ['Tyrrhenisches Meer', 'Tyrrhenian Sea', 12, 40, 3], ['Ionisches Meer', 'Ionian Sea', 19, 37.4, 3], ['Labradorsee', 'Labrador Sea', -55, 58, 2],
  ['Grönlandsee', 'Greenland Sea', -5, 76, 2], ['Javasee', 'Java Sea', 111, -5, 2], ['Arafurasee', 'Arafura Sea', 135, -9.5, 2],
  ['Timorsee', 'Timor Sea', 127, -11.6, 2], ['Golf von Guinea', 'Gulf of Guinea', 3, 2, 2], ['Straße von Mosambik', 'Mozambique Channel', 41, -18, 3],
  ['Golf von Kalifornien', 'Gulf of California', -110.5, 26.5, 3], ['Weißes Meer', 'White Sea', 38, 65.6, 3], ['Asowsches Meer', 'Sea of Azov', 36.6, 46.1, 3],
  ['Marmarameer', 'Sea of Marmara', 28, 40.75, 3], ['Golf von Thailand', 'Gulf of Thailand', 101.5, 10, 3], ['Celebessee', 'Celebes Sea', 122, 3.6, 3],
  ['Golf von Alaska', 'Gulf of Alaska', -145, 57, 2], ['Bottnischer Meerbusen', 'Gulf of Bothnia', 20.4, 62.4, 3], ['Irische See', 'Irish Sea', -5, 53.8, 3],
  ['Keltische See', 'Celtic Sea', -8, 50.2, 3],
];
// Straits, canals and capes a route passes (on the water): German name, English name, point.
export const WAYS = [
  ['Straße von Hormus', 'Strait of Hormuz', 56.45, 26.45], ['Bab al-Mandab', 'Bab-el-Mandeb', 43.35, 12.55], ['Sueskanal', 'Suez Canal', 32.35, 30.6],
  ['Port Said', 'Port Said', 32.32, 31.35], ['Golf von Suez', 'Gulf of Suez', 32.75, 29.2], ['Straße von Gibraltar', 'Strait of Gibraltar', -5.6, 35.95],
  ['Straße von Malakka', 'Strait of Malacca', 100.4, 3.1], ['Singapurstraße', 'Singapore Strait', 104.1, 1.2], ['Panamakanal', 'Panama Canal', -79.7, 9.1],
  ['Bosporus', 'Bosphorus', 29.05, 41.12], ['Dardanellen', 'Dardanelles', 26.4, 40.2], ['Straße von Dover', 'Strait of Dover', 1.45, 51],
  ['Kap der Guten Hoffnung', 'Cape of Good Hope', 18.4, -35.1], ['Kap Hoorn', 'Cape Horn', -67.3, -56.6], ['Öresund', 'Øresund', 12.7, 55.9],
  ['Straße von Taiwan', 'Taiwan Strait', 119.6, 24.1], ['Lombokstraße', 'Lombok Strait', 115.7, -8.8], ['Sundastraße', 'Sunda Strait', 105.8, -6.1],
  ['Beringstraße', 'Bering Strait', -169, 65.8], ['Straße von Otranto', 'Strait of Otranto', 18.9, 40.2], ['Kap Comorin', 'Cape Comorin', 77.5, 7.4],
  ['Dondra Head', 'Dondra Head', 80.6, 5.5], ['Kap Agulhas', 'Cape Agulhas', 20, -35.4], ['Skagerrak', 'Skagerrak', 9.5, 57.9],
  ['Kattegat', 'Kattegat', 11.4, 56.9], ['Straße von Sizilien', 'Strait of Sicily', 11.8, 37.3], ['Straße von Messina', 'Strait of Messina', 15.63, 38.2],
  ['Kap Finisterre', 'Cape Finisterre', -9.9, 42.9], ['Straße von Florida', 'Straits of Florida', -80.4, 24.3], ['Tsugaru-Straße', 'Tsugaru Strait', 140.6, 41.5],
  ['Koreastraße', 'Korea Strait', 129.3, 34.6], ['Straße von Makassar', 'Makassar Strait', 118, -2], ['Kerch-Straße', 'Kerch Strait', 36.6, 45.3],
];

/** A label for something typed: a place's, sea's, strait's or country's own name in `lang`. */
const pick = (de, en, lang) => (lang.startsWith('de') ? de : en) || de || en;

/**
 * What a user typed as a point: "lon lat" (or "lat, lon" is not guessed: always lon first), a city, a
 * strait or canal, a sea, or a country (its label point). Returns { lon, lat, name, kind } or null.
 */
export function where(q, lang = 'de') {
  const s = String(q ?? '').trim();
  if (!s) return null;
  // a name, then numbers: "Name 12.3 45.6" names a point; plain numbers are a point without a name
  const m = s.match(/^(.*?)[\s,]*(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)\s*$/);
  if (m) return { lon: +m[2], lat: +m[3], name: m[1].trim() || null, kind: 'point' };
  const k = norm(s);
  for (const [de, en, lon, lat] of WAYS) if (norm(de) === k || norm(en) === k) return { lon, lat, name: pick(de, en, lang), kind: 'way' };
  for (const p of places()) if (norm(p.name) === k || (p.de && norm(p.de) === k) || (p.en && norm(p.en) === k)) return { lon: p.lon, lat: p.lat, name: placeName(p, lang), kind: 'city', size: p.size, cap: p.cap };
  for (const [de, en, lon, lat] of SEAS) if (norm(de) === k || norm(en) === k) return { lon, lat, name: pick(de, en, lang), kind: 'sea' };
  const c = find(s);
  if (c) return { lon: c.lab[0], lat: c.lab[1], name: nameOf(c, lang), kind: 'country', country: c };
  // a city by the start of its name, the largest first
  for (const p of places()) if (norm(p.name).startsWith(k) || (p.de && norm(p.de).startsWith(k))) return { lon: p.lon, lat: p.lat, name: placeName(p, lang), kind: 'city', size: p.size, cap: p.cap };
  return null;
}
/** A list typed with ; between items (or line breaks), resolved; unknown items are left out. */
export const whereList = (s, lang) => String(s ?? '').split(/[;\n]/).map(x => where(x, lang)).filter(Boolean);

// ------------------------------------------------------------------ the sphere

/** Unit vector of a point: lon 0 looks down +z, lon 90 down +x, north is +y. */
export const unit = (lon, lat) => { const a = lon * RAD, b = lat * RAD, c = Math.cos(b); return [c * Math.sin(a), Math.sin(b), c * Math.cos(a)]; };
export const lonLat = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [Math.atan2(v[0], v[2]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[1] / l))) / RAD]; };
/** Great-circle distance in km. */
export function km(a, b) {
  const p = unit(a[0], a[1]), q = unit(b[0], b[1]);
  const d = Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  return Math.acos(d) * EARTH_KM;
}
/** The great circle from a to b as n+1 points [lon, lat]. */
export function arc(a, b, n = 32) {
  const p = unit(a[0], a[1]), q = unit(b[0], b[1]);
  const w = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (w < 1e-6) { out.push([a[0], a[1]]); continue; }
    const s0 = Math.sin((1 - t) * w) / Math.sin(w), s1 = Math.sin(t * w) / Math.sin(w);
    out.push(lonLat([p[0] * s0 + q[0] * s1, p[1] * s0 + q[1] * s1, p[2] * s0 + q[2] * s1]));
  }
  // keep longitudes continuous
  for (let i = 1; i < out.length; i++) { while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360; while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360; }
  return out;
}
/** A route through points along great circles, about `step` km between its points. */
export function route(pts, step = 40) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const n = Math.max(2, Math.ceil(km(pts[i], pts[i + 1]) / step));
    const seg = arc(pts[i], pts[i + 1], n);
    if (out.length) { const last = out[out.length - 1]; let off = 0; while (seg[0][0] + off - last[0] > 180) off -= 360; while (seg[0][0] + off - last[0] < -180) off += 360; seg.forEach(p => { p[0] += off; }); seg.shift(); }
    out.push(...seg);
  }
  return out;
}
/** The circle of radius r km round a point, as n+1 points. */
export function circle(c, r, n = 96) {
  const d = r / EARTH_KM, lat1 = c[1] * RAD, lon1 = c[0] * RAD, out = [];
  for (let i = 0; i <= n; i++) {
    const b = i / n * Math.PI * 2;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
    const lon2 = lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
    out.push([lon2 / RAD, lat2 / RAD]);
  }
  for (let i = 1; i < out.length; i++) { while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360; while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360; }
  return out;
}
/** Total length of a polyline in km, and the length up to each point. */
export function lengths(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + km(pts[i - 1], pts[i])); return L; }
/** The point at fraction t (0..1) of a polyline's length, and its heading (degrees from north). */
export function along(pts, L, t) {
  const total = L[L.length - 1], d = Math.max(0, Math.min(1, t)) * total;
  let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const u = L[i] > L[i - 1] ? (d - L[i - 1]) / (L[i] - L[i - 1]) : 0;
  const a = pts[i - 1], b = pts[i];
  const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const dx = (b[0] - a[0]) * Math.cos(p[1] * RAD), dy = b[1] - a[1];
  return { p, i, heading: Math.atan2(dx, dy) / RAD };
}
/** Whether a point lies in a country. */
export function inCountry(c, lon, lat) {
  for (const poly of c.polys) {
    let inside = false;
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) return true;
  }
  return false;
}
