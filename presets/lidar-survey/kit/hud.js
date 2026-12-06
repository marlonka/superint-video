/**
 * lidar-survey: the surveyor's instruments over the cloud, drawn crisp in SVG (registration
 * crosses, scale bar, north arrow, colour ramp, the laser fan, markers, measurements, the
 * profile window's axes) and HTML (words from props, so Studio can edit them). Hairlines in
 * warm white with a dark keyline under them instead of a glow, readings in JetBrains Mono,
 * labels in Jost capitals; the laser's orange only for what the instrument points at. The
 * instruments read the real camera: the scale bar measures metres at the point it sits over,
 * the north arrow turns as the camera orbits.
 *
 *   const I = hud(svg, words, S);   // in once()
 *   I.begin(); I.frame({…}); I.scale({…}); I.marker('p1', {…}); …; I.end();   // in render
 *
 * Every element is made once by its id and updated each frame; one a frame does not touch is
 * hidden, so a scene only names what it shows.
 */
import { splitWords } from './kit.js';
import { clamp } from './m.js';
import { RAMPS } from './cloud.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs = {}, parent = null) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const set = (n, attrs) => { for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); };
const out = t => 1 - (1 - t) ** 3;

export const lang = () => (document.documentElement.lang || 'de').slice(0, 2);
/** A number with `dec` decimals and the language's decimal mark, a real minus. */
export function num(v, dec = 1) {
  const s = Math.abs(v).toFixed(dec);
  const neg = v < 0 && Math.abs(v) >= 0.5 * 10 ** -dec;
  const body = lang() === 'en' ? s : s.replace('.', ',');
  return (neg ? '−' : '') + body;
}
/** A number with thousands grouped (1.250 / 1,250). */
export function grouped(v, dec = 0) {
  return Number(v).toLocaleString(lang() === 'en' ? 'en' : 'de', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
/** The few words the instruments print themselves. */
export const WORD = () => (lang() === 'de'
  ? { points: 'PUNKTE', per: 'PKT/M²', line: 'FLUGSTREIFEN', height: 'HÖHE', ground: 'BODEN', above: 'ÜBER GRUND', profile: 'PROFIL', station: 'STANDPUNKT', class: 'KLASSE', change: 'ÄNDERUNG', returns: 'ECHOS', intensity: 'INTENSITÄT', canopy: 'KRONENHÖHE', shade: 'SCHUMMERUNG', step: 'SCHRITT', sensor: 'SENSOR', place: 'ORT', north: 'N', of: 'VON', end: 'ENDE', loss: 'ABTRAG', gain: 'AUFTRAG', max: 'MAX', found: 'BEFUND', first: 'ERSTES ECHO', middle: 'ZWISCHENECHO', last: 'LETZTES ECHO', single: 'EINZELECHO', high: 'HOHE VEGETATION', low: 'NIEDRIGE VEGETATION', bare: 'BODEN', road: 'WEG', building: 'GEBÄUDE', water: 'WASSER', wire: 'LEITUNG', other: 'SONSTIGES' }
  : { points: 'POINTS', per: 'PTS/M²', line: 'FLIGHT LINE', height: 'HEIGHT', ground: 'GROUND', above: 'ABOVE GROUND', profile: 'PROFILE', station: 'STATION', class: 'CLASS', change: 'CHANGE', returns: 'RETURNS', intensity: 'INTENSITY', canopy: 'CANOPY HEIGHT', shade: 'HILLSHADE', step: 'STEP', sensor: 'SENSOR', place: 'PLACE', north: 'N', of: 'OF', end: 'END', loss: 'LOSS', gain: 'GAIN', max: 'MAX', found: 'FEATURE', first: 'FIRST RETURN', middle: 'INTERMEDIATE', last: 'LAST RETURN', single: 'SINGLE RETURN', high: 'HIGH VEGETATION', low: 'LOW VEGETATION', bare: 'GROUND', road: 'ROAD', building: 'BUILDING', water: 'WATER', wire: 'WIRE', other: 'OTHER' });

/**
 * The instruments for one scene. `svg` is an <svg class="hud">, `words` the HTML layer, S the
 * stage (for its size, units and camera maths).
 */
export function hud(svg, words, S) {
  const { W, H, u, F } = S;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const lw = Math.max(1, u * 0.13);
  const items = new Map();
  let touched = new Set();
  const defs = mk('defs', {}, svg);
  const get = (id, build) => {
    let it = items.get(id);
    if (!it) { it = build(); items.set(id, it); }
    touched.add(id);
    it.g.style.display = '';
    return it;
  };
  // a hairline with a dark keyline under it, so it reads over bright points
  const keyPath = (parent, w, cls = 'ln') => {
    const g = mk('g', {}, parent);
    const a = mk('path', { class: 'under', 'stroke-width': w * 3.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const b = mk('path', { class: cls, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    return { g, a, b, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); } };
  };
  const text = (parent, size, { weight = 400, anchor = 'start', cls = 'tx' } = {}) => mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, class: cls, 'stroke-width': size * 0.28 }, parent);

  const I = {
    W, H, u, lw,
    begin() { touched = new Set(); },
    end() { for (const [id, it] of items) if (!touched.has(id)) it.g.style.display = 'none'; },

    /**
     * The frame: registration crosses in the corners and four lines of small print. `tl`, `tr`,
     * `bl`, `br` are strings (empty = none).
     */
    frame({ tl = '', tr = '', bl = '', br = '', show = 1, m = (F.tall ? 4.4 : 3.6) * u } = {}) {
      const it = get('frame', () => {
        const g = mk('g', {}, svg);
        return { g, c: keyPath(g, lw), tl: text(g, 1.5 * u), tr: text(g, 1.5 * u, { anchor: 'end' }), bl: text(g, 1.5 * u), br: text(g, 1.5 * u, { anchor: 'end' }) };
      });
      const p = out(clamp(show)), a = 1.3 * u * p;
      it.g.setAttribute('opacity', clamp(show * 2));
      let d = '';
      for (const [x, y] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) d += `M${x - a},${y}H${x + a}M${x},${y - a}V${y + a}`;
      it.c.d(d);
      const tx = m + 2.4 * u, ty = m + 0.55 * u, by = H - m + 0.55 * u;
      it.tl.textContent = tl; set(it.tl, { x: tx, y: ty });
      it.tr.textContent = tr; set(it.tr, { x: W - tx, y: ty });
      it.bl.textContent = bl; set(it.bl, { x: tx, y: by });
      it.br.textContent = br; set(it.br, { x: W - tx, y: by });
      return { m };
    },

    /**
     * The survey's chrome in one call: the frame and its print, a scale bar and north arrow
     * bottom left, a colour ramp (vertical on the right in 16:9, along the bottom right
     * otherwise) or a legend of swatches. `ramp` { name, lo, hi, title, unit, dec } or null;
     * `swatches` [[colour, label], …] instead of a ramp. Returns { m, scale, ramp }.
     */
    instruments({ cam, show = 1, tl = '', tr = '', bl = '', br = '', ramp = null, swatches = null, scaleAt = null, legendShow = 1 } = {}) {
      const fr = I.frame({ tl, tr, bl, br, show });
      const m = fr.m;
      const sy = H - m - (F.tall ? 5.4 : 4.6) * u;
      const sc = I.scale('chrome', { x: m + 2.4 * u, y: sy, mpp: S.metresPerPx(cam, scaleAt || cam.at), maxW: (F.tall ? 22 : 14) * u, show });
      I.north('chrome', { x: sc.x + sc.w + 6.5 * u, y: sy, cam, show });
      let rb = null;
      if (ramp) {
        rb = F.wide
          ? I.ramp('chrome', { x: W - m - 10.5 * u, y: H * 0.4, h: 0.3 * H, ticks: 5, ...ramp, show: show * legendShow })
          : I.ramp('chrome', { x: W - m - 2.4 * u - 24 * u, y: H - m - 9.5 * u, h: 24 * u, horizontal: true, ticks: 3, ...ramp, show: show * legendShow });
      } else if (swatches) {
        rb = I.swatches('chrome', { x: F.wide ? W - m - 18 * u : W - m - 2.4 * u - 20 * u, y: F.wide ? H * 0.42 : H - m - 5.5 * u - swatches.length * 2.6 * u, items: swatches, show: show * legendShow });
      }
      return { m, scale: sc, ramp: rb };
    },

    /** A legend of colour swatches with labels, one a line. Returns its box. */
    swatches(id, { x, y, items = [], show = 1, title = '' } = {}) {
      const it = get(`sw-${id}`, () => { const g = mk('g', {}, svg); return { g, plate: mk('rect', { class: 'plate', stroke: 'none' }, g), rows: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      const rh = 2.6 * u, sz = 1.2 * u;
      while (it.rows.length < items.length) { const r = { sq: mk('rect', { stroke: 'var(--shadow)', 'stroke-width': lw }, it.g), t: text(it.g, 1.35 * u, { cls: 'tx br' }) }; it.rows.push(r); }
      let wmax = 0;
      it.rows.forEach((r, i) => {
        const on = i < items.length;
        r.sq.style.display = on ? '' : 'none'; r.t.style.display = on ? '' : 'none';
        if (!on) return;
        const [col, label, a = 1] = items[i];
        set(r.sq, { x, y: y + i * rh, width: sz, height: sz, fill: col, opacity: clamp(a) });
        r.t.textContent = label; set(r.t, { x: x + sz + 1.1 * u, y: y + i * rh + sz * 0.92, opacity: clamp(0.35 + a) });
        wmax = Math.max(wmax, label.length * 0.62 * 1.35 * u);
      });
      const w = sz + 1.1 * u + wmax, h = items.length * rh;
      set(it.plate, { x: x - 1.4 * u, y: y - 1.4 * u, width: w + 2.8 * u, height: h + 1.4 * u, rx: 0.4 * u });
      return { x: x - 1.4 * u, y: y - 1.4 * u, w: w + 2.8 * u, h: h + 1.4 * u };
    },

    /**
     * A scale bar: alternating dark and light segments of a round length that fits `maxW` px,
     * given metres per px where it stands. Returns its box.
     */
    scale(id, { x, y, mpp, maxW = 16 * u, show = 1, anchor = 'start' } = {}) {
      const it = get(`scale-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, bg: mk('path', { class: 'under', 'stroke-width': lw * 3.2, fill: 'none' }, g), segs: [0, 1, 2, 3].map(() => mk('rect', {}, g)), frame: mk('path', { class: 'ln br', 'stroke-width': lw, fill: 'none' }, g), t0: text(g, 1.35 * u, { anchor: 'middle' }), t1: text(g, 1.35 * u, { anchor: 'middle' }), t2: text(g, 1.35 * u, { anchor: 'middle' }) };
      });
      const maxM = maxW * mpp;
      const nice = [1, 2, 2.5, 5].flatMap(k => [-1, 0, 1, 2, 3, 4].map(e => k * 10 ** e)).sort((a, b) => a - b);
      let len = nice[0]; for (const n of nice) if (n <= maxM) len = n;
      const w = len / mpp, h = 0.55 * u, x0 = anchor === 'end' ? x - w : x;
      it.g.setAttribute('opacity', clamp(show));
      it.segs.forEach((r, i) => set(r, { x: x0 + w * i / 4, y, width: w / 4, height: h, class: i % 2 ? 'fill dark' : 'fill' }));
      it.frame.setAttribute('d', `M${x0},${y}h${w}v${h}h${-w}Z`);
      it.bg.setAttribute('d', `M${x0},${y}h${w}v${h}h${-w}Z`);
      const unit = len >= 1000 ? 'km' : 'm', v = len >= 1000 ? len / 1000 : len;
      it.t0.textContent = '0'; set(it.t0, { x: x0, y: y - 0.8 * u });
      const dec = h2 => (Math.abs(h2 - Math.round(h2)) < 1e-6 ? 0 : Math.abs(h2 * 10 - Math.round(h2 * 10)) < 1e-6 ? 1 : 2);
      it.t1.textContent = w > 11 * u ? num(v / 2, dec(v / 2)) : ''; set(it.t1, { x: x0 + w / 2, y: y - 0.8 * u });
      it.t2.textContent = `${num(v, dec(v))} ${unit}`; set(it.t2, { x: x0 + w, y: y - 0.8 * u });
      return { x: x0, y: y - 2.2 * u, w: w + 3 * u, h: 2.2 * u + h };
    },

    /** The north arrow: a needle that points where north lies on screen (from the camera). */
    north(id, { x, y, cam, r = 2.0 * u, show = 1 } = {}) {
      const it = get(`north-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, ring: keyPath(g, lw * 0.9, 'ln dim'), shaft: keyPath(g, lw * 1.1, 'ln br'), head: mk('path', { class: 'fill', stroke: 'var(--shadow)', 'stroke-width': lw }, g), t: text(g, 1.5 * u, { anchor: 'middle', weight: 700, cls: 'tx br' }) };
      });
      const a = S.project(cam, cam.at), b = S.project(cam, [cam.at[0], cam.at[1], cam.at[2] - Math.max(10, cam.dist * 0.05)]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c;
      const tip = [x + c * r, y + s * r], tail = [x - c * r, y - s * r], base = [x + c * r * 0.15, y + s * r * 0.15];
      it.g.setAttribute('opacity', clamp(show));
      const R = r * 1.45;
      it.ring.d(`M${x + R},${y}A${R},${R} 0 1 1 ${x - R},${y}A${R},${R} 0 1 1 ${x + R},${y}`);
      it.shaft.d(`M${tail}L${base}`);
      it.head.setAttribute('d', `M${tip}L${base[0] + px * r * 0.42},${base[1] + py * r * 0.42}L${base[0] - px * r * 0.42},${base[1] - py * r * 0.42}Z`);
      it.t.textContent = WORD().north; set(it.t, { x: x + c * r * 2.35, y: y + s * r * 2.35 + 0.55 * u });
      return { x: x - r * 2.9, y: y - r * 2.9, w: r * 5.8, h: r * 5.8 };
    },

    /**
     * A colour ramp with its values: `name` one of RAMPS, `lo`/`hi` the values at its ends,
     * `ticks` how many labels, `title` above it. Vertical unless `horizontal`.
     */
    ramp(id, { x, y, w = 1.1 * u, h = 22 * u, name = 'height', lo = 0, hi = 100, unit = 'm', ticks = 5, title = '', show = 1, horizontal = false, dec = 0, side = 'right' } = {}) {
      const it = get(`ramp-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `ramp-${id}` }, defs);
        return { g, grad, name: null, plate: mk('rect', { class: 'plate', stroke: 'none' }, g), bar: mk('rect', { stroke: 'none' }, g), edge: mk('path', { class: 'ln br', 'stroke-width': lw * 0.8, fill: 'none' }, g), under: mk('path', { class: 'under', 'stroke-width': lw * 3, fill: 'none' }, g), tick: mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g), labels: [], title: text(g, 1.4 * u, { cls: 'tx caps', weight: 500 }) };
      });
      if (it.name !== name + horizontal) {
        it.grad.innerHTML = '';
        set(it.grad, horizontal ? { x1: 0, y1: 0, x2: 1, y2: 0 } : { x1: 0, y1: 1, x2: 0, y2: 0 });
        for (const [p, c] of RAMPS[name]) mk('stop', { offset: p, 'stop-color': c }, it.grad);
        it.name = name + horizontal;
      }
      const bw = horizontal ? h : w, bh = horizontal ? w : h;
      it.g.setAttribute('opacity', clamp(show));
      set(it.bar, { x, y, width: bw, height: bh, fill: `url(#ramp-${id})` });
      if (horizontal) set(it.plate, { x: x - 1.4 * u, y: y - 3.4 * u, width: bw + 2.8 * u, height: bh + 7.4 * u, rx: 0.4 * u });
      else set(it.plate, { x: side === 'right' ? x - 1.4 * u : x - 7.6 * u, y: y - 3.6 * u, width: bw + 9 * u, height: bh + 5.2 * u, rx: 0.4 * u });
      const box = `M${x},${y}h${bw}v${bh}h${-bw}Z`;
      it.edge.setAttribute('d', box); it.under.setAttribute('d', box);
      while (it.labels.length < ticks) it.labels.push(text(it.g, 1.3 * u, { anchor: horizontal ? 'middle' : side === 'right' ? 'start' : 'end' }));
      let td = '';
      it.labels.forEach((t, i) => {
        if (i >= ticks) { t.textContent = ''; return; }
        const f = i / (ticks - 1), v = lo + (hi - lo) * f;
        t.textContent = `${num(v, dec)}${i === ticks - 1 ? ` ${unit}` : ''}`;
        if (horizontal) { const tx = x + bw * f; td += `M${tx},${y + bh}v${0.7 * u}`; set(t, { x: tx, y: y + bh + 2.3 * u }); }
        else { const ty = y + bh * (1 - f); td += side === 'right' ? `M${x + bw},${ty}h${0.7 * u}` : `M${x},${ty}h${-0.7 * u}`; set(t, { x: side === 'right' ? x + bw + 1.2 * u : x - 1.2 * u, y: ty + 0.45 * u }); }
      });
      it.tick.setAttribute('d', td);
      it.title.textContent = title;
      set(it.title, horizontal ? { x, y: y - 1.2 * u, 'text-anchor': 'start' } : { x: side === 'right' ? x : x + bw, y: y - 1.6 * u, 'text-anchor': side === 'right' ? 'start' : 'end' });
      return horizontal ? { x, y: y - 2.6 * u, w: bw, h: bh + 5.2 * u } : { x: side === 'right' ? x : x - 7 * u, y: y - 3 * u, w: bw + 7 * u, h: bh + 3.6 * u };
    },

    /**
     * A shade for words that have to stand on the cloud: clear at `from` [x, y], `amt` dark at
     * `to` and beyond. Call it first in a frame, so it lies under the other instruments.
     */
    scrim(id, { from, to, amt = 0.85, show = 1 } = {}) {
      const it = get(`scrim-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `scrim-${id}`, gradientUnits: 'userSpaceOnUse' }, defs);
        mk('stop', { offset: 0, 'stop-color': '#020506', 'stop-opacity': 0 }, grad);
        mk('stop', { offset: 0.5, 'stop-color': '#020506', 'stop-opacity': 0.5 }, grad);
        mk('stop', { offset: 1, 'stop-color': '#020506', 'stop-opacity': 1 }, grad);
        mk('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#scrim-${id})` }, g);
        return { g, grad };
      });
      it.g.setAttribute('opacity', clamp(show) * amt);
      set(it.grad, { x1: from[0], y1: from[1], x2: to[0], y2: to[1] });
    },

    /**
     * The laser: a thin sheet of light from the sensor down to the line it is measuring, a few
     * rays in it, the line itself bright. `from` [x, y] (may be off screen), `line` [[x, y], …].
     */
    fan(id, { from, line, show = 1, rays = 9 } = {}) {
      const it = get(`fan-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `fan-${id}`, gradientUnits: 'userSpaceOnUse' }, defs);
        mk('stop', { offset: 0, 'stop-color': 'var(--laser)', 'stop-opacity': 0.13 }, grad);
        mk('stop', { offset: 0.07, 'stop-color': 'var(--laser)', 'stop-opacity': 0.035 }, grad);
        mk('stop', { offset: 0.3, 'stop-color': 'var(--laser)', 'stop-opacity': 0 }, grad);
        return { g, grad, sheet: mk('path', { fill: `url(#fan-${id})`, stroke: 'none' }, g), rays: mk('path', { class: 'las', 'stroke-width': lw * 0.5, fill: 'none', opacity: 0.3 }, g), hit: mk('path', { class: 'las', 'stroke-width': lw * 1.6, fill: 'none' }, g), dot: mk('circle', { class: 'fill las' }, g) };
      });
      it.g.setAttribute('opacity', clamp(show));
      if (!line || line.length < 2) return;
      const mid = line[Math.floor(line.length / 2)];
      set(it.grad, { x1: mid[0], y1: mid[1], x2: from[0], y2: from[1] });
      it.sheet.setAttribute('d', `M${from}L${line.map(p => p.join(',')).join('L')}Z`);
      let rd = '';
      for (let i = 0; i < rays; i++) { const p = line[Math.round(i / (rays - 1) * (line.length - 1))]; rd += `M${from}L${p}`; }
      it.rays.setAttribute('d', rd);
      it.hit.setAttribute('d', `M${line.map(p => p.join(',')).join('L')}`);
      set(it.dot, { cx: from[0], cy: from[1], r: 0.5 * u });
    },

    /**
     * A marker on a point of the cloud: a ring with a cross, a leader rising at 60° and a level
     * run, a label in capitals over it and a reading under it. Returns the label's box.
     */
    marker(id, { x, y, label = '', sub = '', show = 1, side = 'right', up = 7 * u, run = 6 * u, colour = 'br', size = 1.6 } = {}) {
      const it = get(`marker-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, ring: keyPath(g, lw * 1.1, `ln ${colour}`), lead: keyPath(g, lw, 'ln'), lab: text(g, size * u, { weight: 500, cls: 'tx br caps' }), sub: text(g, 1.75 * u, { cls: 'tx br', weight: 700 }) };
      });
      const p = clamp(show), e = out(clamp(p * 1.6)), r = 0.95 * u;
      it.g.setAttribute('opacity', clamp(p * 3));
      it.ring.b.setAttribute('class', `ln ${colour}`);
      it.ring.d(`M${x + r},${y}A${r},${r} 0 1 1 ${x - r},${y}A${r},${r} 0 1 1 ${x + r},${y}M${x - r * 1.9},${y}h${r * 1.2}M${x + r * 0.7},${y}h${r * 1.2}M${x},${y - r * 1.9}v${r * 1.2}M${x},${y + r * 0.7}v${r * 1.2}`);
      const sg = side === 'right' ? 1 : -1;
      const ex = x + sg * up * 0.58 * e, ey = y - up * e, fx = ex + sg * run * e;
      it.lead.d(`M${x + sg * r * 0.6},${y - r * 0.8}L${ex},${ey}H${fx}`);
      const lx = side === 'right' ? ex : fx;
      it.lab.textContent = label; set(it.lab, { x: side === 'right' ? ex : ex, y: ey - 0.9 * u, 'text-anchor': side === 'right' ? 'start' : 'end', opacity: clamp(p * 2 - 0.6) });
      it.sub.textContent = sub; set(it.sub, { x: side === 'right' ? ex : ex, y: ey + 2.4 * u, 'text-anchor': side === 'right' ? 'start' : 'end', opacity: clamp(p * 2 - 0.9) });
      const tw = Math.max(label.length * size * 0.72, sub.length * 1.75 * 0.62) * u;
      void lx;
      return { x: side === 'right' ? ex : ex - tw, y: ey - (size + 1.2) * u, w: tw, h: (size + 4) * u, cx: x, cy: y };
    },

    /** A measurement between two screen points: end ticks, a line drawn as `show` grows, a reading. */
    measure(id, { a, b, label = '', show = 1, side = 'right', colour = 'las', tick = 1.4 * u } = {}) {
      const it = get(`measure-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, ln: keyPath(g, lw * 1.3, colour), t: text(g, 1.9 * u, { weight: 700, cls: `tx ${colour === 'las' ? 'las' : 'br'}` }) };
      });
      const p = clamp(show);
      it.g.setAttribute('opacity', clamp(p * 4));
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * tick, ny = dx / L * tick;
      const e = [a[0] + dx * p, a[1] + dy * p];
      it.ln.d(`M${a[0] - nx},${a[1] - ny}L${a[0] + nx},${a[1] + ny}M${a}L${e}M${e[0] - nx},${e[1] - ny}L${e[0] + nx},${e[1] + ny}`);
      it.t.textContent = label;
      const sg = side === 'right' ? 1 : -1;
      set(it.t, { x: e[0] + sg * 1.8 * u, y: e[1] + 0.7 * u, 'text-anchor': side === 'right' ? 'start' : 'end' });
      return { x: side === 'right' ? e[0] : e[0] - label.length * 1.2 * u, y: e[1] - 1.5 * u, w: label.length * 1.2 * u + 2 * u, h: 3 * u };
    },

    /** A polyline in screen px (e.g. a slab's outline on the ground). */
    poly(id, pts, { show = 1, cls = 'ln br', closed = true, dash = null, w = 1 } = {}) {
      const it = get(`poly-${id}`, () => { const g = mk('g', {}, svg); return { g, p: keyPath(g, lw * w, cls) }; });
      it.g.setAttribute('opacity', clamp(show));
      it.p.b.setAttribute('class', cls);
      if (dash) it.p.b.setAttribute('stroke-dasharray', dash); else it.p.b.removeAttribute('stroke-dasharray');
      it.p.d(pts.length ? `M${pts.map(p => `${p[0]},${p[1]}`).join('L')}${closed ? 'Z' : ''}` : '');
    },

    /**
     * The profile window's frame: a hairline box with a title tab, height ticks on the left and
     * metres along the bottom. `rect` [x, y, w, h] px; `y` [lo, hi] and `s` [from, to] metres.
     */
    profile(id, { rect, y: [y0, y1], s: [s0, s1], title = '', show = 1, unit = 'm' } = {}) {
      const it = get(`profile-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, box: keyPath(g, lw, 'ln'), ticks: mk('path', { class: 'ln dim', 'stroke-width': lw * 0.8, fill: 'none' }, g), grid: mk('path', { class: 'ln faint', 'stroke-width': lw * 0.6, fill: 'none', 'stroke-dasharray': `${0.3 * u} ${0.6 * u}` }, g), title: text(g, 1.35 * u, { weight: 500, cls: 'tx br caps' }), labels: [] };
      });
      const [x, y, w, h] = rect;
      it.g.setAttribute('opacity', clamp(show));
      it.box.d(`M${x},${y}h${w}v${h}h${-w}Z`);
      const step = (span, n) => { const raw = span / n, e = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map(k => k * e).find(v => v >= raw) || raw; };
      const hy = step(y1 - y0, 3), hs = step(s1 - s0, 5);
      let td = '', gd = '', li = 0;
      const label = (str, lx, ly, anchor) => {
        if (!it.labels[li]) it.labels[li] = text(it.g, 1.2 * u, { cls: 'tx dim' });
        const t = it.labels[li++]; t.textContent = str; set(t, { x: lx, y: ly, 'text-anchor': anchor });
      };
      for (let v = Math.ceil(y0 / hy) * hy; v <= y1; v += hy) {
        const ty = y + h - (v - y0) / (y1 - y0) * h;
        td += `M${x},${ty}h${0.8 * u}`; gd += `M${x + 0.8 * u},${ty}H${x + w}`;
        label(`${num(v, 0)}`, x - 0.8 * u, ty + 0.45 * u, 'end');
      }
      for (let v = Math.ceil(s0 / hs) * hs; v <= s1; v += hs) {
        const tx = x + (v - s0) / (s1 - s0) * w;
        td += `M${tx},${y + h}v${-0.8 * u}`;
        label(`${num(v, 0)}${v + hs > s1 ? ` ${unit}` : ''}`, tx, y + h + 2.0 * u, 'middle');
      }
      for (let k = li; k < it.labels.length; k++) it.labels[k].textContent = '';
      it.ticks.setAttribute('d', td); it.grid.setAttribute('d', gd);
      it.title.textContent = title; set(it.title, { x: x, y: y - 1.0 * u });
      return { x: x - 5 * u, y: y - 2.6 * u, w: w + 5 * u, h: h + 5.4 * u };
    },

    /** A small text in the SVG layer. */
    note(id, { x, y, text: str = '', size = 1.4, anchor = 'start', show = 1, cls = 'tx', weight = 400 } = {}) {
      const it = get(`note-${id}`, () => { const g = mk('g', {}, svg); return { g, t: text(g, size * u, { anchor, weight, cls }) }; });
      it.t.textContent = str;
      set(it.t, { x, y, opacity: clamp(show), 'text-anchor': anchor, 'font-size': size * u, class: cls, 'font-weight': weight, 'stroke-width': size * u * 0.28 });
      const w = str.length * 0.62 * size * u;
      return { x: anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, y: y - size * u, w, h: size * u * 1.3 };
    },

    /**
     * Words that fit: sets `text` (with *emphasis*) into `el` at most `w` px wide and `lines`
     * lines, shrinking from `size` (in u) down to `min`, then shows the words one by one from
     * `at` seconds. `anchor` 'top' | 'middle' | 'bottom' for `y`. Returns the box.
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
        const p = clamp((time - at - i * gap) / 0.3);
        wd.style.opacity = out(p);
        wd.style.filter = p < 1 ? `blur(${(1 - out(p)) * 0.5 * u}px)` : '';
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
