// Names on the map: countries and seas in spaced capitals, towns with a dot, straits and capes, placed
// where their point lands in the frame and kept apart. Each frame is placed from scratch (no state
// carried between frames): the most important name first, then each next one where it fits, on the
// right of its point or else on the left; a name that fits nowhere is left out.
import { xyz, facing, R } from './globe.js';
import { v3 } from './m.js';

/**
 * A set of names in a layer (a div over the canvas). item: { key, kind ('country' | 'sea' | 'town' |
 * 'way' | 'flow' | 'prism' | 'stop'), text (or html), lon, lat, h (units above the sea) or p (a point),
 * prio (higher first), size (em multiplier), cap, hot, num (a stop's number), at (a second when it
 * fades in) }.
 */
export class Names {
  constructor(layer) { this.layer = layer; this.els = new Map(); }
  _el(it) {
    let e = this.els.get(it.key);
    if (!e) {
      e = document.createElement('div');
      e.className = 'name ' + it.kind + (it.cap ? ' cap' : '') + (it.hot ? ' hot' : '');
      if (it.kind === 'town' || it.kind === 'flow' || it.kind === 'stop') { e.innerHTML = '<i class="dot"></i><span></span>'; if (it.kind === 'stop') e.firstChild.textContent = it.num ?? ''; }
      else e.innerHTML = '<span></span>';
      e.style.position = 'absolute';
      this.layer.appendChild(e);
      this.els.set(it.key, e);
    }
    const s = e.lastChild, t = it.html ?? it.text;
    if (e.dataset.t !== t) { if (it.html != null) s.innerHTML = it.html; else s.textContent = it.text; e.dataset.t = t; }
    return e;
  }
  /**
   * Place the names for this frame. E: the engine (its camera set); u: 1 % of the short side in px;
   * avoid: rectangles {x, y, w, h} kept clear (headings); time: the clip's second; fade: 0..1 for all.
   * Returns the rectangles used (actors for the check).
   */
  place(E, items, { u, avoid = [], time = 99, fade = 1, pad = .9 } = {}) {
    const W = E.w, H = E.h, eye = E.camera.eye, used = avoid.map(r => ({ ...r })), out = [];
    const seen = new Set();
    const order = items.slice().sort((a, b) => (b.prio || 0) - (a.prio || 0));
    const hit = r => used.some(o => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
    for (const it of order) {
      const e = this._el(it);
      seen.add(it.key);
      const p = it.p || xyz(it.lon, it.lat, it.h || 0), q = E.project(p);
      const vis = (it.p ? true : facing(p, eye)) && q[2] < 1;
      const a = Math.min(1, Math.max(0, (time - (it.at || 0)) / .5)) * fade;
      if (!vis || a <= 0) { e.style.opacity = 0; continue; }
      const fs = { country: 1.75, sea: 1.45, town: 1.55, way: 1.35, flow: 1.7, prism: 1.6, stop: 1.75 }[it.kind] * (it.size || 1) * u;
      e.style.fontSize = `${fs}px`;
      const w = e.offsetWidth, h = e.offsetHeight, P = pad * u;
      // where the name may go: centred on its point (countries, seas), or beside the dot (towns, ways)
      // (the dot's half width: a town's dot is small, a stop's number sits in a disc)
      const dw = (it.kind === 'stop' ? .51 : .21) * fs;
      const tries = it.kind === 'town' || it.kind === 'flow' || it.kind === 'stop'
        ? [[q[0] - dw, q[1] - h / 2], [q[0] - w + dw, q[1] - h / 2, true], [q[0] - dw, q[1] - h * 1.2], [q[0] - w + dw, q[1] + h * .2, true]]
        : it.kind === 'prism' ? [[q[0] - w / 2, q[1] - h - .6 * fs], [q[0] - w / 2, q[1] - h * 1.6 - .6 * fs], [q[0] - w / 2, q[1] + .4 * fs]]
        : [[q[0] - w / 2, q[1] - h / 2], [q[0] - w / 2, q[1] - h * 1.3], [q[0] - w / 2, q[1] + h * .3]];
      let spot = null;
      for (const [x, y, flip] of tries) {
        const r = { x: x - P, y: y - P, w: w + 2 * P, h: h + 2 * P };
        if (x < 2.5 * u || y < 2.5 * u || x + w > W - 2.5 * u || y + h > H - 2.5 * u) continue;
        if (hit(r)) continue;
        spot = { x, y, flip, r };
        break;
      }
      if (!spot) { e.style.opacity = 0; continue; }
      used.push(spot.r);
      e.classList.toggle('flip', !!spot.flip);
      e.style.left = `${spot.x}px`; e.style.top = `${spot.y}px`;
      // names far off in the haze fade a little
      const far = v3.len(v3.sub(p, eye)) / Math.max(1e-3, v3.len(v3.sub(E.camera.at, eye)));
      e.style.opacity = a * (far > 1.6 ? Math.max(.35, 1 - (far - 1.6) * .6) : 1);
      out.push({ id: 'name-' + it.key, x: spot.x, y: spot.y, w, h });
    }
    for (const [k, e] of this.els) if (!seen.has(k)) e.style.opacity = 0;
    return out;
  }
}

/**
 * Names in and around a box [lon0, lat0, lon1, lat1]: its countries, seas, straits and largest towns.
 * fit: a smaller box in view; a country whose own label point lies outside it but which covers part
 * of it is named in the middle of that part instead.
 */
export function namesIn(G, box, lang, { towns = 8, seas = true, ways = true, countries = true, skip = [], fit = null } = {}) {
  const inBox = (lon, lat, m = 0) => lon > box[0] - m && lon < box[2] + m && lat > box[1] - m && lat < box[3] + m;
  const out = [], de = lang.startsWith('de');
  if (countries) for (const c of G.countries()) {
    let [lon, lat] = c.lab;
    const outside = fit && !(lon > fit[0] && lon < fit[2] && lat > fit[1] && lat < fit[3]);
    if (outside && c.boxes.some(b => b[2] > fit[0] && b[0] < fit[2] && b[3] > fit[1] && b[1] < fit[3])) {
      let n = 0, sx = 0, sy = 0;
      for (let j = 0; j <= 24; j++) for (let i = 0; i <= 32; i++) {
        const x = fit[0] + (fit[2] - fit[0]) * i / 32, y = fit[1] + (fit[3] - fit[1]) * j / 24;
        if (G.inCountry(c, x, y)) { n++; sx += x; sy += y; }
      }
      if (n > 40) { lon = sx / n; lat = sy / n; }
    }
    if (!inBox(lon, lat, 1.5) || c.area < .3) continue;
    out.push({ key: 'c' + c.i, kind: 'country', text: G.nameOf(c, lang), lon, lat, prio: 50 + Math.min(40, Math.log(1 + c.area) * 6), country: c });
  }
  if (seas) for (const [d, e, lon, lat, size] of G.SEAS) if (inBox(lon, lat, .5)) out.push({ key: 's' + d, kind: 'sea', text: de ? d : e, lon, lat, prio: 60 - size * 4 });
  if (ways) for (const [d, e, lon, lat] of G.WAYS) if (inBox(lon, lat)) out.push({ key: 'w' + d, kind: 'way', text: de ? d : e, lon, lat, prio: 70 });
  let n = 0;
  for (const p of G.places()) {
    if (n >= towns) break;
    if (!inBox(p.lon, p.lat) || skip.includes(p.name)) continue;
    out.push({ key: 't' + p.name, kind: 'town', text: G.placeName(p, lang), lon: p.lon, lat: p.lat, prio: 40 - p.size * 6 + (p.cap ? 5 : 0), cap: p.cap });
    n++;
  }
  return out;
}
