/**
 * satellite-briefing: the analyst's marks and the instruments over the picture, drawn crisp in
 * SVG (the frame's corner print, the graticule of latitude and longitude, the scale bar, the
 * north arrow, the pass's data, boxes round an area of interest, numbered pins with leaders,
 * measured distances, traced areas with their hatching, the swipe between two dates, band and
 * colour-ramp legends, the ground track, a timeline of passes) and HTML (words from props, so
 * Studio can edit them). Marks are signal yellow, labels sit in solid yellow tags with dark type,
 * so they read over any ground; change is red. Every line has a dark keyline under it.
 *
 *   const I = hud(svg, words, S);   // in once()
 *   I.begin(); I.box('a', {…}); I.pin('p', {…}); …; I.end();   // in render
 *
 * Every element is made once by its id and updated each frame; one a frame does not touch is
 * hidden, so a scene only names what it shows.
 */
import { splitWords } from './kit.js';
import { clamp } from './m.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs = {}, parent = null) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const set = (n, attrs) => { for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); };
const out = t => 1 - (1 - t) ** 3;
const f1 = v => Math.round(v * 10) / 10;

export const lang = () => (document.documentElement.lang || 'de').slice(0, 2);
/** A number with `dec` decimals and the language's decimal mark. */
export function num(v, dec = 1) {
  const s = Math.abs(v).toFixed(dec);
  const neg = v < 0 && Math.abs(v) >= 0.5 * 10 ** -dec;
  return (neg ? '−' : '') + (lang() === 'en' ? s : s.replace('.', ','));
}
/** A number with thousands grouped. */
export function grouped(v, dec = 0) {
  return Number(v).toLocaleString(lang() === 'en' ? 'en' : 'de', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
/** The few words the instruments print themselves. */
export const WORD = () => (lang() === 'de'
  ? { pass: 'ÜBERFLUG', sim: 'SIMULIERTE AUFNAHME', made: 'GELÄNDE IM CODE ERZEUGT', true: 'ECHTFARBEN', infrared: 'FALSCHFARBEN INFRAROT', swir: 'KURZWELLIGES INFRAROT', ndvi: 'VEGETATIONSINDEX', thermal: 'OBERFLÄCHENTEMPERATUR', night: 'NACHTLICHTER', bands: 'KANÄLE', line: 'ZEILE', sun: 'SONNE', cloud: 'WOLKEN', res: 'AUFLÖSUNG', area: 'FLÄCHE', length: 'LÄNGE', north: 'N', east: 'O', west: 'W', south: 'S', blue: 'BLAU', green: 'GRÜN', red: 'ROT', nir: 'NAHES INFRAROT', swir1: 'KURZWELLIG 1', swir2: 'KURZWELLIG 2', aoi: 'ZIELGEBIET', track: 'BODENSPUR', scan: 'ABTASTUNG', before: 'VORHER', after: 'NACHHER', target: 'ZIEL', km2: 'km²', ice: 'EIS', water: 'WASSER', town: 'STADT', change: 'VERÄNDERUNG', lost: 'VERLOREN', utc: 'UTC', dusk: 'TAG-NACHT-GRENZE' }
  : { pass: 'PASS', sim: 'SIMULATED IMAGE', made: 'TERRAIN GENERATED IN CODE', true: 'TRUE COLOUR', infrared: 'COLOUR INFRARED', swir: 'SHORTWAVE INFRARED', ndvi: 'VEGETATION INDEX', thermal: 'SURFACE TEMPERATURE', night: 'NIGHT LIGHTS', bands: 'BANDS', line: 'LINE', sun: 'SUN', cloud: 'CLOUD', res: 'RESOLUTION', area: 'AREA', length: 'LENGTH', north: 'N', east: 'E', west: 'W', south: 'S', blue: 'BLUE', green: 'GREEN', red: 'RED', nir: 'NEAR INFRARED', swir1: 'SHORTWAVE 1', swir2: 'SHORTWAVE 2', aoi: 'AREA OF INTEREST', track: 'GROUND TRACK', scan: 'SCAN', before: 'BEFORE', after: 'AFTER', target: 'TARGET', km2: 'km²', ice: 'ICE', water: 'WATER', town: 'TOWN', change: 'CHANGE', lost: 'LOST', utc: 'UTC', dusk: 'TERMINATOR' });

/** Where the map's middle lies on Earth (degrees); `coords` like "47,65° N · 9,18° O" moves it. */
export function anchor(coords = '') {
  const m = String(coords).replace(/,/g, '.').match(/(-?\d+(?:\.\d+)?)\s*°\s*([NS])\D+?(-?\d+(?:\.\d+)?)\s*°\s*([EOW])/i);
  if (!m) return { lat: 46.52, lon: 8.21 };
  return { lat: Number(m[1]) * (/s/i.test(m[2]) ? -1 : 1), lon: Number(m[3]) * (/w/i.test(m[4]) ? -1 : 1) };
}
/** Degrees as 46°31′ N (or E/O, W). */
export function dms(v, lat) {
  const W = WORD();
  const h = lat ? (v < 0 ? W.south : W.north) : (v < 0 ? W.west : W.east);
  const a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60);
  return `${m === 60 ? d + 1 : d}°${String(m === 60 ? 0 : m).padStart(2, '0')}′ ${h}`;
}

/**
 * The board: where the plate (the picture) and the words go in each format. In a wide frame the
 * words take the left `side` of it; in tall and square frames they go under the plate, which
 * keeps `1 - under` of the height. Returns { m (margin), plate [x, y, w, h], col { x, y, w, h } }.
 */
export function board(S, { side = 0.36, under = 0.34 } = {}) {
  const { W, H, u, F } = S;
  const m = Math.round((F.tall ? 4.4 : 3.4) * u);
  if (F.wide) {
    const px = Math.round(W * side);
    return { m, plate: [px, m, W - m - px, H - 2 * m], col: { x: m + 2 * u, y: m + 2 * u, w: px - m - 7 * u, h: H - 2 * m - 4 * u } };
  }
  const ph = Math.round((H - 2 * m) * (1 - under));
  return { m, plate: [m, m, W - 2 * m, ph], col: { x: m + u, y: m + ph + 4.5 * u, w: W - 2 * m - 2 * u, h: H - 2 * m - ph - 5.5 * u } };
}

/**
 * The board's furniture round a plate: its edge, the graticule (lines every 1, 2, 5, 10, 15 or 30
 * minutes of arc, whichever falls a fair way apart), a scale bar and north at the bottom right, a
 * line of data over the plate and the honest small print under it.
 */
export function furniture(I, S, v, { plate, geo, show = 1, data = '', scale = true, north = true, grid = 0.8 }) {
  const { u } = S;
  const [x, y, w, h] = plate;
  const Wd = WORD();
  I.plate('p', plate, { show });
  const perMin = 1.8532 * v.px;
  const step = [1, 2, 5, 10, 15, 30, 60].find(m => m * perMin >= 0.2 * Math.min(w, h)) || 60;
  I.graticule('g', v, { geo, step, show: grid * show, clip: plate });
  const sc = scale ? I.scale('s', v, { x: x + w - 2.6 * u, y: y + h - 2.8 * u, km: I.niceKm(v, Math.min(w, h) * 0.24), show, anchor: 'end' }) : null;
  const nb = north ? I.north('n', v, { x: x + w - 4.2 * u, y: y + h - (scale ? 10.4 : 4.6) * u, size: 1.7, show }) : null;
  const top = I.note('top', { x, y: y - 1.1 * u, text: data, size: 1.1, cls: 'tx', show });
  const bot = I.note('bot', { x: x + w, y: y + h + 2.0 * u, text: `${Wd.sim} · ${Wd.made}`, size: 1.0, anchor: 'end', cls: 'tx dim', show });
  return { sc, nb, top, bot };
}

/**
 * The instruments for one scene. `svg` is an <svg class="hud">, `words` the HTML layer, S the
 * stage (for its size, units and projection).
 */
export function hud(svg, words, S) {
  const { W, H, u, F } = S;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const lw = Math.max(1, u * 0.13);
  const items = new Map();
  let touched = new Set();
  const defs = mk('defs', {}, svg);
  const hatchId = `hatch-${Math.round(u * 100)}`;
  const pat = mk('pattern', { id: hatchId, width: 0.9 * u, height: 0.9 * u, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  mk('rect', { width: 0.22 * u, height: 0.9 * u, class: 'hatch' }, pat);
  const pat2 = mk('pattern', { id: `${hatchId}-c`, width: 0.9 * u, height: 0.9 * u, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-45)' }, defs);
  mk('rect', { width: 0.26 * u, height: 0.9 * u, class: 'fill change' }, pat2);
  const get = (id, build) => {
    let it = items.get(id);
    if (!it) { it = build(); items.set(id, it); }
    touched.add(id);
    it.g.style.display = '';
    return it;
  };
  // a line with a dark keyline under it, so it reads over light ground too
  const keyPath = (parent, w, cls = 'ln') => {
    const g = mk('g', {}, parent);
    const a = mk('path', { class: 'under', 'stroke-width': w * 3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const b = mk('path', { class: cls, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    return { g, a, b, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); }, cls: c => b.setAttribute('class', c) };
  };
  const text = (parent, size, { weight = 400, anchor = 'start', cls = 'tx' } = {}) => mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, class: cls, 'stroke-width': size * 0.3 }, parent);
  // a solid tag: a filled box with dark type in it
  const tagOf = (parent, size) => {
    const g = mk('g', {}, parent);
    return { g, r: mk('rect', { class: 'tagbox', rx: 0.12 * u }, g), t: mk('text', { class: 'tagtx', 'font-size': size, 'font-weight': 700 }, g), size };
  };
  const placeTag = (tg, str, x, y, anchor = 'start', cls = 'tagbox') => {
    tg.t.textContent = str;
    const pad = 0.55 * tg.size, wd = str.length * 0.66 * tg.size + 2 * pad, ht = tg.size * 1.55;
    const x0 = anchor === 'end' ? x - wd : anchor === 'middle' ? x - wd / 2 : x;
    set(tg.r, { x: x0, y: y - ht / 2, width: wd, height: ht, class: cls });
    set(tg.t, { x: x0 + pad, y: y + tg.size * 0.36 });
    tg.g.style.display = str ? '' : 'none';
    return { x: x0, y: y - ht / 2, w: wd, h: ht };
  };

  const I = {
    W, H, u, lw,
    begin() { touched = new Set(); },
    end() { for (const [id, it] of items) if (!touched.has(id)) it.g.style.display = 'none'; },

    /** Corner angles and a line of small print in each corner. Returns the margin. */
    frame({ tl = '', tr = '', bl = '', br = '', show = 1, m = (F.tall ? 4.4 : 3.2) * u } = {}) {
      const it = get('frame', () => {
        const g = mk('g', {}, svg);
        return { g, p: keyPath(g, lw), tl: text(g, 1.3 * u), tr: text(g, 1.3 * u, { anchor: 'end' }), bl: text(g, 1.3 * u), br: text(g, 1.3 * u, { anchor: 'end' }) };
      });
      const a = 1.8 * u * out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 2));
      it.p.d(`M${m},${m + a}V${m}H${m + a}M${W - m - a},${m}H${W - m}V${m + a}M${m},${H - m - a}V${H - m}H${m + a}M${W - m - a},${H - m}H${W - m}V${H - m - a}`);
      const tx = m + 2.6 * u, ty = m + 1.3 * u, by = H - m - 0.2 * u;
      for (const [k, s, x, y] of [['tl', tl, tx, ty], ['tr', tr, W - tx, ty], ['bl', bl, tx, by], ['br', br, W - tx, by]]) { it[k].textContent = s; set(it[k], { x, y }); }
      return m;
    },

    /** The plate's edge: a thin line round `rect` and crop marks at its corners. */
    plate(id, rect, { show = 1, draw = 1 } = {}) {
      const it = get(`pl-${id}`, () => { const g = mk('g', {}, svg); return { g, r: mk('rect', { class: 'plate', 'stroke-width': lw }, g), c: keyPath(g, lw * 1.4, 'ln br') }; });
      it.g.setAttribute('opacity', clamp(show));
      const [x, y, w, h] = rect, a = 1.6 * u * out(clamp(draw)), o = 0.7 * u;
      set(it.r, { x, y, width: w, height: h });
      it.c.d(`M${x - o - a},${y - o}H${x - o}V${y - o - a}M${x + w + o + a},${y - o}H${x + w + o}V${y - o - a}M${x - o - a},${y + h + o}H${x - o}V${y + h + o + a}M${x + w + o + a},${y + h + o}H${x + w + o}V${y + h + o + a}`);
      return { x, y, w, h };
    },

    /**
     * Lines of latitude and longitude over view `v` every `step` minutes of arc, with their
     * values where they leave the frame (or the `clip` rect [x, y, w, h]).
     */
    graticule(id, v, { geo, step = 5, show = 1, clip = [0, 0, W, H], labels = true } = {}) {
      const it = get(`gr-${id}`, () => { const g = mk('g', {}, svg); return { g, p: mk('path', { class: 'ln grat', 'stroke-width': lw * 0.8, fill: 'none' }, g), t: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      const [cx, cy, cw, ch] = clip;
      const kmLat = 111.32, kmLon = 111.32 * Math.cos(geo.lat * Math.PI / 180);
      const corners = [[cx, cy], [cx + cw, cy], [cx, cy + ch], [cx + cw, cy + ch]].map(q => S.unproject(v, q));
      const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
      const st = step / 60;
      let d = '', n = 0;
      const lab = (s, x, y, anchor, rot = 0) => {
        if (!labels) return;
        if (!it.t[n]) it.t[n] = text(it.g, 1.1 * u, { cls: 'tx dim' });
        const t = it.t[n++];
        t.textContent = s; set(t, { x, y, 'text-anchor': anchor, transform: rot ? `rotate(${rot} ${x} ${y})` : '' });
        t.style.display = '';
      };
      // a line of constant x or y in km, cut to the clip rect
      const seg = (p0, p1) => {
        const a = S.project(v, p0), b = S.project(v, p1);
        // Liang-Barsky
        let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
        for (const [p, q] of [[-dx, a[0] - cx], [dx, cx + cw - a[0]], [-dy, a[1] - cy], [dy, cy + ch - a[1]]]) {
          if (p === 0) { if (q < 0) return null; continue; }
          const r = q / p;
          if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
        }
        return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
      };
      const lat0 = geo.lat + Math.min(...ys) / kmLat, lat1 = geo.lat + Math.max(...ys) / kmLat;
      for (let la = Math.ceil(lat0 / st) * st; la <= lat1; la += st) {
        const y = (la - geo.lat) * kmLat;
        const s = seg([Math.min(...xs) - 1, y], [Math.max(...xs) + 1, y]);
        if (!s) continue;
        d += `M${f1(s[0][0])},${f1(s[0][1])}L${f1(s[1][0])},${f1(s[1][1])}`;
        const e = s[0][0] < s[1][0] ? s[0] : s[1];
        if (e[0] <= cx + 1 && e[1] > cy + 3.5 * u) lab(dms(la, true), e[0] + 0.8 * u, e[1] - 0.6 * u, 'start');
      }
      const lon0 = geo.lon + Math.min(...xs) / kmLon, lon1 = geo.lon + Math.max(...xs) / kmLon;
      for (let lo = Math.ceil(lon0 / st) * st; lo <= lon1; lo += st) {
        const x = (lo - geo.lon) * kmLon;
        const s = seg([x, Math.min(...ys) - 1], [x, Math.max(...ys) + 1]);
        if (!s) continue;
        d += `M${f1(s[0][0])},${f1(s[0][1])}L${f1(s[1][0])},${f1(s[1][1])}`;
        const e = s[0][1] < s[1][1] ? s[0] : s[1];
        if (e[1] <= cy + 1 && e[0] < cx + cw - 12 * u) lab(dms(lo, false), e[0] + 0.6 * u, e[1] + 1.8 * u, 'start');
      }
      it.p.setAttribute('d', d);
      for (let k = n; k < it.t.length; k++) it.t[k].style.display = 'none';
    },

    /** A scale bar of `km` from (x, y), in four alternating parts; `anchor` 'start' | 'end'. */
    scale(id, v, { x, y, km = 5, show = 1, anchor = 'start' } = {}) {
      const it = get(`sc-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, segs: [0, 1, 2, 3].map(() => mk('rect', {}, g)), frame: mk('rect', { class: 'ln', fill: 'none', 'stroke-width': lw * 0.8 }, g), a: text(g, 1.15 * u, { anchor: 'middle' }), b: text(g, 1.15 * u, { anchor: 'middle' }), c: text(g, 1.15 * u, { anchor: 'middle' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const len = km * v.px, h = 0.55 * u;
      const x0 = anchor === 'end' ? x - len : x;
      it.segs.forEach((r, i) => set(r, { x: x0 + i * len / 4, y, width: len / 4, height: h, class: i % 2 ? 'fill dark' : 'fill' }));
      set(it.frame, { x: x0, y, width: len, height: h });
      // as many decimals as the number has: 2,5 never rounds to 3
      const dec = k => [0, 1, 2].find(d => Math.abs(Math.round(k * 10 ** d) - k * 10 ** d) < 1e-6) ?? 3;
      it.a.textContent = '0'; set(it.a, { x: x0, y: y - 0.7 * u });
      it.b.textContent = num(km / 2, dec(km / 2)); set(it.b, { x: x0 + len / 2, y: y - 0.7 * u });
      it.c.textContent = `${num(km, dec(km))} km`; set(it.c, { x: x0 + len, y: y - 0.7 * u });
      return { x: x0, y: y - 2 * u, w: len, h: 3 * u };
    },
    /** The scale bar's length: a round number of km near `px` pixels in view `v`. */
    niceKm(v, px) {
      const k = px / v.px, e = 10 ** Math.floor(Math.log10(k)), m = k / e;
      return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e;
    },

    /** A north arrow at (x, y), turned with the view. */
    north(id, v, { x, y, size = 2.6, show = 1 } = {}) {
      const it = get(`no-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, k: keyPath(g, lw), f: mk('path', { class: 'fill' }, g), t: text(g, 1.3 * u, { anchor: 'middle', weight: 700, cls: 'tx br' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const s = size * u, a = -v.turn;
      it.g.setAttribute('transform', `translate(${f1(x)},${f1(y)}) rotate(${(-a * 180 / Math.PI).toFixed(2)})`);
      it.k.d(`M0,${-s}L${0.38 * s},${0.55 * s}L0,${0.3 * s}L${-0.38 * s},${0.55 * s}Z`);
      it.f.setAttribute('d', `M0,${-s}L0,${0.3 * s}L${-0.38 * s},${0.55 * s}Z`);
      it.t.textContent = WORD().north; set(it.t, { x: 0, y: -s - 0.6 * u });
      return { x: x - s, y: y - s - 2 * u, w: 2 * s, h: 2 * s + 2 * u };
    },

    /** Lines of small print, one under another; `anchor` 'start' | 'end'. Returns the box. */
    meta(id, { x, y, lines = [], show = 1, anchor = 'start', size = 1.15, gap = 1.75, cls = 'tx' } = {}) {
      const it = get(`me-${id}`, () => ({ g: mk('g', {}, svg), t: [] }));
      it.g.setAttribute('opacity', clamp(show));
      lines.forEach((s, i) => {
        if (!it.t[i]) it.t[i] = text(it.g, size * u, { cls });
        const t = it.t[i];
        t.textContent = s; set(t, { x, y: y + i * gap * u, 'text-anchor': anchor, 'font-size': size * u, class: Array.isArray(s) ? cls : i === 0 ? `${cls} br` : cls });
        t.style.display = '';
      });
      for (let k = lines.length; k < it.t.length; k++) it.t[k].style.display = 'none';
      const w = Math.max(0, ...lines.map(s => s.length)) * 0.6 * size * u;
      return { x: anchor === 'end' ? x - w : x, y: y - size * u, w, h: lines.length * gap * u };
    },

    /**
     * A box round an area of interest: `rect` [x, y, w, h] in px, corner ticks, a tag with
     * `label` above its top left. `draw` 0..1 draws it in.
     */
    box(id, { rect, label = '', show = 1, draw = 1, cls = 'mark' } = {}) {
      const it = get(`bx-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw * 1.2, `ln ${cls}`), c: keyPath(g, lw * 2.6, `ln ${cls}`), tag: tagOf(g, 1.2 * u) }; });
      it.g.setAttribute('opacity', clamp(show));
      const [x, y, w, h] = rect, p = out(clamp(draw));
      const k = Math.min(w, h) * 0.18;
      // the outline grows from the top-left corner
      const L = 2 * (w + h) * p;
      const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
      let d = `M${f1(x)},${f1(y)}`, left = L;
      for (let i = 1; i < pts.length && left > 0; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], sl = Math.hypot(bx - ax, by - ay), t = Math.min(1, left / sl);
        d += `L${f1(ax + (bx - ax) * t)},${f1(ay + (by - ay) * t)}`; left -= sl;
      }
      it.k.d(d);
      it.k.g.setAttribute('opacity', 0.7);
      it.c.d(p > 0.98 ? `M${x},${y + k}V${y}H${x + k}M${x + w - k},${y}H${x + w}V${y + k}M${x + w},${y + h - k}V${y + h}H${x + w - k}M${x + k},${y + h}H${x}V${y + h - k}` : '');
      const tb = placeTag(it.tag, label, x, y - 1.5 * u, 'start', cls === 'mark' ? 'tagbox' : `tagbox ${cls}`);
      it.tag.g.setAttribute('opacity', clamp((draw - 0.6) * 3));
      return { x, y: tb.y, w, h: h + (y - tb.y) };
    },

    /**
     * A numbered pin at screen point `at` with a leader to a tag: `n` the number (or ''),
     * `label` the tag's words, `side` 'right' | 'left' | 'up' | 'down', `len` the leader (u).
     */
    pin(id, { at, n = '', label = '', show = 1, side = 'right', len = 6, active = 1, cls = 'mark' } = {}) {
      const it = get(`pn-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, ring: mk('circle', { class: `ln ${cls}`, fill: 'none', 'stroke-width': lw * 1.4 }, g), under: mk('circle', { class: 'under', fill: 'none', 'stroke-width': lw * 3.6 }, g), dot: mk('circle', { class: `fill ${cls}` }, g), lead: keyPath(g, lw * 1.1, `ln ${cls}`), num: text(g, 1.2 * u, { anchor: 'middle', weight: 700, cls: 'tx num' }), tag: tagOf(g, 1.2 * u) };
      });
      const s = clamp(show), p = out(s);
      it.g.setAttribute('opacity', clamp(s * 2.5));
      const [x, y] = at, r = (n !== '' ? 1.25 : 0.7) * u * (0.6 + 0.4 * p);
      set(it.ring, { cx: x, cy: y, r: r + 0.7 * u * active }); set(it.under, { cx: x, cy: y, r: r + 0.7 * u * active });
      it.ring.style.display = it.under.style.display = active > 0.05 ? '' : 'none';
      set(it.dot, { cx: x, cy: y, r });
      it.num.textContent = String(n); set(it.num, { x, y: y + 0.42 * u });
      const dir = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[side] || [1, 0];
      const l = len * u * p, ex = x + dir[0] * (r + 0.8 * u + l), ey = y + dir[1] * (r + 0.8 * u + l);
      it.lead.d(label ? `M${f1(x + dir[0] * (r + 0.8 * u))},${f1(y + dir[1] * (r + 0.8 * u))}L${f1(ex)},${f1(ey)}` : '');
      const anchorT = side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle';
      const tb = placeTag(it.tag, label, ex + (side === 'right' ? 0.4 * u : side === 'left' ? -0.4 * u : 0), ey + (side === 'up' ? -1.0 * u : side === 'down' ? 1.0 * u : 0), anchorT, cls === 'mark' ? 'tagbox' : `tagbox ${cls}`);
      it.tag.g.setAttribute('opacity', clamp(s * 1.5 - 0.4));
      const x0 = Math.min(x - r, tb.x), y0 = Math.min(y - r, tb.y), x1 = Math.max(x + r, tb.x + tb.w), y1 = Math.max(y + r, tb.y + tb.h);
      return label ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
    },

    /** A measured line from screen point a to b with end ticks and its `label`; `draw` 0..1. */
    measure(id, { a, b, label = '', show = 1, draw = 1, cls = 'mark' } = {}) {
      const it = get(`ms-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw * 1.3, `ln ${cls}`), tag: tagOf(g, 1.15 * u) }; });
      it.g.setAttribute('opacity', clamp(show));
      const p = out(clamp(draw));
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, t = 0.9 * u;
      const ex = a[0] + dx * p, ey = a[1] + dy * p;
      it.k.d(`M${f1(a[0] + nx * t)},${f1(a[1] + ny * t)}L${f1(a[0] - nx * t)},${f1(a[1] - ny * t)}M${f1(a[0])},${f1(a[1])}L${f1(ex)},${f1(ey)}` + (p > 0.98 ? `M${f1(b[0] + nx * t)},${f1(b[1] + ny * t)}L${f1(b[0] - nx * t)},${f1(b[1] - ny * t)}` : ''));
      const mx = (a[0] + b[0]) / 2 + nx * 2.2 * u, my = (a[1] + b[1]) / 2 + ny * 2.2 * u;
      const tb = placeTag(it.tag, label, mx, my, 'middle', cls === 'mark' ? 'tagbox' : `tagbox ${cls}`);
      it.tag.g.setAttribute('opacity', clamp((draw - 0.7) * 4));
      return tb;
    },

    /**
     * A traced area: `pts` screen points of a closed outline, drawn in with `draw` 0..1, its
     * corners marked, hatched when `fill` > 0, with a `label` tag at `tagAt`.
     */
    area(id, { pts = [], label = '', tagAt = null, show = 1, draw = 1, fill = 0, dashed = false, cls = 'mark', vertices = true } = {}) {
      const it = get(`ar-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, h: mk('path', { fill: `url(#${hatchId})`, class: `hfill ${cls}` }, g), k: keyPath(g, lw * 1.3, `ln ${cls}`), v: mk('path', { class: `fill ${cls}` }, g), tag: tagOf(g, 1.2 * u) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const p = clamp(draw), n = pts.length;
      if (n < 2) { it.g.style.display = 'none'; return null; }
      let L = 0; const segs = [];
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push(l); L += l; }
      let left = L * out(p), d = `M${f1(pts[0][0])},${f1(pts[0][1])}`, vd = '';
      const vs = 0.45 * u;
      for (let i = 0; i < n && left > 0; i++) {
        const a = pts[i], b = pts[(i + 1) % n], t = Math.min(1, left / (segs[i] || 1));
        d += `L${f1(a[0] + (b[0] - a[0]) * t)},${f1(a[1] + (b[1] - a[1]) * t)}`; left -= segs[i];
        if (vertices && i % Math.max(1, Math.round(n / 14)) === 0) vd += `M${f1(a[0] - vs)},${f1(a[1] - vs)}h${f1(2 * vs)}v${f1(2 * vs)}h${f1(-2 * vs)}Z`;
      }
      it.k.d(d);
      it.k.b.setAttribute('stroke-dasharray', dashed ? `${f1(1.1 * u)} ${f1(0.8 * u)}` : '');
      it.v.setAttribute('d', vd);
      it.h.setAttribute('d', p > 0.99 ? `M${pts.map(q => `${f1(q[0])},${f1(q[1])}`).join('L')}Z` : '');
      it.h.setAttribute('opacity', clamp(fill));
      const at = tagAt || pts.reduce((m, q) => [m[0] + q[0] / n, m[1] + q[1] / n], [0, 0]);
      const tb = placeTag(it.tag, label, at[0], at[1], 'middle', cls === 'mark' ? 'tagbox' : `tagbox ${cls}`);
      it.tag.g.setAttribute('opacity', clamp((draw - 0.8) * 5));
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), tag: tb };
    },

    /** What lies inside `outer` but outside `inner` (screen points), hatched in the change colour. */
    ring(id, { outer = [], inner = [], show = 1 } = {}) {
      const it = get(`rg-${id}`, () => { const g = mk('g', {}, svg); return { g, p: mk('path', { fill: `url(#${hatchId}-c)`, 'fill-rule': 'evenodd' }, g) }; });
      it.g.setAttribute('opacity', clamp(show));
      const poly = pts => pts.length ? `M${pts.map(q => `${f1(q[0])},${f1(q[1])}`).join('L')}Z` : '';
      it.p.setAttribute('d', poly(outer) + poly(inner));
    },

    /** The swipe between two pictures at x (from y0 to y1), a tag each side. */
    swipe(id, { x, y0 = 0, y1 = H, left = '', right = '', show = 1 } = {}) {
      const it = get(`sw-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, k: keyPath(g, lw * 1.6, 'ln br'), h: mk('circle', { class: 'fill knob' }, g), hk: keyPath(g, lw * 1.2, 'ln dark'), l: tagOf(g, 1.3 * u), r: tagOf(g, 1.3 * u) };
      });
      it.g.setAttribute('opacity', clamp(show));
      it.k.d(`M${f1(x)},${f1(y0)}V${f1(y1)}`);
      const ym = (y0 + y1) / 2, r = 1.7 * u;
      set(it.h, { cx: x, cy: ym, r });
      it.hk.d(`M${f1(x - 0.5 * u)},${f1(ym - 0.6 * u)}l${f1(-0.6 * u)},${f1(0.6 * u)}l${f1(0.6 * u)},${f1(0.6 * u)}M${f1(x + 0.5 * u)},${f1(ym - 0.6 * u)}l${f1(0.6 * u)},${f1(0.6 * u)}l${f1(-0.6 * u)},${f1(0.6 * u)}`);
      const ty = y0 + 2.6 * u;
      const a = placeTag(it.l, left, x - 1.2 * u, ty, 'end', 'tagbox ink');
      const b = placeTag(it.r, right, x + 1.2 * u, ty, 'start', 'tagbox');
      return { a, b };
    },

    /** Colour chips with names, one under another from (x, y): `items` [[css, name], …]. */
    legend(id, { x, y, items: list = [], show = 1, title = '', anchor = 'start' } = {}) {
      const it = get(`lg-${id}`, () => { const g = mk('g', {}, svg); return { g, title: text(g, 1.1 * u, { cls: 'tx dim' }), rows: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      const right = anchor === 'end';
      it.title.textContent = title; set(it.title, { x, y, 'text-anchor': right ? 'end' : 'start' });
      list.forEach(([c, name], i) => {
        if (!it.rows[i]) it.rows[i] = { s: mk('rect', { rx: 0.15 * u, class: 'chip' }, it.g), t: text(it.g, 1.2 * u, { cls: 'tx br' }) };
        const yy = y + (title ? 2.2 : 0) * u + i * 2.2 * u, row = it.rows[i];
        set(row.s, { x: right ? x - 1.3 * u : x, y: yy - 1.0 * u, width: 1.3 * u, height: 1.3 * u, fill: c });
        row.t.textContent = name; set(row.t, { x: right ? x - 2.1 * u : x + 2.1 * u, y: yy, 'text-anchor': right ? 'end' : 'start' });
        row.s.style.display = row.t.style.display = '';
      });
      for (let i = list.length; i < it.rows.length; i++) it.rows[i].s.style.display = it.rows[i].t.style.display = 'none';
      const w = 2.1 * u + Math.max(0, ...list.map(r => r[1].length)) * 0.62 * 1.2 * u;
      return { x: right ? x - w : x, y: y - 1.3 * u, w, h: ((title ? 2.2 : 0) + list.length * 2.2) * u };
    },

    /** A colour ramp (x, y, w, h) from `stops` [[offset, css], …] with `labels` [[offset, text], …]. */
    ramp(id, { x, y, w, h = 0.8 * u, stops = [], labels = [], title = '', show = 1 } = {}) {
      const it = get(`rp-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `rg-${id}` }, defs);
        return { g, grad, r: mk('rect', { fill: `url(#rg-${id})` }, g), f: mk('rect', { class: 'ln', fill: 'none', 'stroke-width': lw * 0.7 }, g), t: [], title: text(g, 1.1 * u, { cls: 'tx dim' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      if (it.grad.dataset.k !== JSON.stringify(stops)) {
        it.grad.innerHTML = '';
        stops.forEach(([o, c]) => mk('stop', { offset: o, 'stop-color': c }, it.grad));
        it.grad.dataset.k = JSON.stringify(stops);
      }
      set(it.r, { x, y, width: w, height: h }); set(it.f, { x, y, width: w, height: h });
      labels.forEach(([o, s], i) => {
        if (!it.t[i]) it.t[i] = text(it.g, 1.1 * u, { anchor: 'middle' });
        it.t[i].textContent = s; set(it.t[i], { x: x + o * w, y: y + h + 1.9 * u });
      });
      it.title.textContent = title; set(it.title, { x, y: y - 0.8 * u });
      return { x, y: y - 2 * u, w, h: h + 4.2 * u };
    },

    /** A dashed path through screen points with an arrowhead at its end. */
    track(id, { pts = [], show = 1, cls = 'ln br', dash = true } = {}) {
      const it = get(`tr-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw, cls), a: keyPath(g, lw, cls) }; });
      it.g.setAttribute('opacity', clamp(show));
      if (pts.length < 2) { it.k.d(''); it.a.d(''); return; }
      it.k.d(`M${pts.map(q => `${f1(q[0])},${f1(q[1])}`).join('L')}`);
      it.k.b.setAttribute('stroke-dasharray', dash ? `${f1(1.4 * u)} ${f1(0.9 * u)}` : '');
      const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2];
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L, dy = (y1 - y0) / L, s = 1.1 * u;
      it.a.d(`M${f1(x1 - dx * s - dy * s * 0.6)},${f1(y1 - dy * s + dx * s * 0.6)}L${f1(x1)},${f1(y1)}L${f1(x1 - dx * s + dy * s * 0.6)},${f1(y1 - dy * s - dx * s * 0.6)}`);
    },

    /** Passes on a line: `marks` [[0..1, text], …] from (x, y) over w; `at` 0..1 the cursor. */
    timeline(id, { x, y, w, marks = [], at = 0, show = 1 } = {}) {
      const it = get(`tl-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw, 'ln dim'), c: mk('path', { class: 'fill mark' }, g), t: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      let d = `M${f1(x)},${f1(y)}H${f1(x + w)}`;
      marks.forEach(([o, s], i) => {
        const xx = x + o * w; d += `M${f1(xx)},${f1(y - 0.6 * u)}V${f1(y + 0.6 * u)}`;
        if (!it.t[i]) it.t[i] = text(it.g, 1.1 * u, { anchor: 'middle' });
        it.t[i].textContent = s; set(it.t[i], { x: xx, y: y + 2.2 * u, class: Math.abs(o - at) < 0.02 ? 'tx mk' : 'tx dim' });
      });
      it.k.d(d);
      const cx = x + at * w, s = 0.8 * u;
      it.c.setAttribute('d', `M${f1(cx)},${f1(y - 0.3 * u)}l${f1(-s)},${f1(-1.4 * s)}h${f1(2 * s)}Z`);
      return { x, y: y - 2 * u, w, h: 4.6 * u };
    },

    /** A solid tag on its own at (x, y). */
    tag(id, { x, y, text: str = '', anchor = 'start', show = 1, cls = 'tagbox', size = 1.2 } = {}) {
      const it = get(`tg-${id}`, () => { const g = mk('g', {}, svg); return { g, t: tagOf(g, size * u) }; });
      it.g.setAttribute('opacity', clamp(show));
      return placeTag(it.t, str, x, y, anchor, cls);
    },

    /** A path of the caller's own (`d`), keylined; `cls` its stroke class. */
    path(id, { d = '', show = 1, cls = 'ln br', width = 1, dash = '' } = {}) {
      const it = get(`pa-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw * width, cls) }; });
      it.g.setAttribute('opacity', clamp(show));
      it.k.d(d); it.k.cls(cls); it.k.b.setAttribute('stroke-dasharray', dash);
      it.k.a.setAttribute('stroke-width', lw * width * 3); it.k.b.setAttribute('stroke-width', lw * width);
    },

    /** A small text in the SVG layer. */
    note(id, { x, y, text: str = '', size = 1.2, anchor = 'start', show = 1, cls = 'tx', weight = 400 } = {}) {
      const it = get(`nt-${id}`, () => { const g = mk('g', {}, svg); return { g, t: text(g, size * u, { anchor, weight, cls }) }; });
      it.t.textContent = str;
      set(it.t, { x, y, opacity: clamp(show), 'text-anchor': anchor, 'font-size': size * u, class: cls, 'font-weight': weight, 'stroke-width': size * u * 0.3 });
      const w = str.length * 0.6 * size * u;
      return { x: anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, y: y - size * u, w, h: size * u * 1.3 };
    },

    /**
     * Words that fit: sets `text` (with *emphasis*) into `el` at most `w` px wide and `lines`
     * lines, shrinking from `size` (in u) down to `min`, then brings the words in one by one from
     * `at` seconds. `anchor` 'top' | 'middle' | 'bottom' for `y`.
     */
    say(el, text, { x, y, w, size, min = size * 0.55, lines = 3, align = 'left', anchor = 'top', at = 0, gap = 0.06, time = 0, leave = 0 } = {}) {
      const key = `${text}|${w}|${size}|${lines}`;
      if (el.dataset.fit !== key) {
        splitWords(el, text);
        el.style.width = `${w}px`;
        el.style.textAlign = align;
        let fs = size;
        el.style.fontSize = `${fs * u}px`;
        const lh = () => parseFloat(getComputedStyle(el).lineHeight) || fs * u * 1.1;
        while (fs > min && (el.scrollWidth > w + 1 || el.offsetHeight > lh() * lines + 2)) { fs -= 0.25; el.style.fontSize = `${fs * u}px`; }
        el.dataset.fit = key;
        el.dataset.h = el.offsetHeight;
        el.dataset.fs = fs;
      }
      const h = Number(el.dataset.h);
      const top = anchor === 'bottom' ? y - h : anchor === 'middle' ? y - h / 2 : y;
      el.style.left = `${x}px`; el.style.top = `${top}px`;
      el.style.display = text ? '' : 'none';
      el.querySelectorAll('.word').forEach((wd, i) => {
        const p = clamp((time - at - i * gap) / 0.32);
        wd.style.opacity = p;
        wd.style.transform = p < 1 ? `translateY(${((1 - out(p)) * 0.5 * u).toFixed(2)}px)` : '';
      });
      el.style.opacity = clamp(1 - leave);
      return { x, y: top, w, h, size: Number(el.dataset.fs) };
    },
    /** One line of words at (x, y); `anchor` 'start' | 'middle' | 'end'. Returns the box. */
    line(el, text, { x, y, size = 1.8, show = 1, anchor = 'start', maxW = null } = {}) {
      if (el.textContent !== text) el.textContent = text;
      el.style.display = text ? '' : 'none';
      el.style.fontSize = `${size * u}px`;
      if (maxW) el.style.maxWidth = `${maxW}px`;
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.transform = anchor === 'end' ? 'translateX(-100%)' : anchor === 'middle' ? 'translateX(-50%)' : '';
      el.style.opacity = clamp(show);
      return { x: anchor === 'end' ? x - el.offsetWidth : anchor === 'middle' ? x - el.offsetWidth / 2 : x, y, w: el.offsetWidth, h: el.offsetHeight };
    },
  };
  return I;
}
