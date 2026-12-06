/**
 * hologram-hud: the interface around the hologram, drawn crisp in SVG (frame, tapes, lock-ons,
 * leaders, panels, gauges) and HTML (words from props, so Studio can edit them). Thin lines in
 * the projection's colour, a faint wider line under each for glow, codes and readings in
 * JetBrains Mono, sentences in Geist. Amber only for the numbers the viewer should keep. The
 * instruments read the real 3D camera: the azimuth tape turns as the camera orbits, the height
 * spine follows the scan plane, lock-on brackets close on a part's projected box.
 *
 *   const I = hud(svg, words, S);   // in once()
 *   I.begin(); I.frame({…}); I.lock('a1', {…}); …; I.end();   // in render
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
/** The few words the interface prints itself. */
export const WORD = () => (lang() === 'de'
  ? { projection: 'PROJEKTION', ready: 'BEREIT', lock: 'ERFASST', scan: 'SCAN', height: 'HÖHE', build: 'AUFBAU', step: 'SCHRITT', part: 'TEIL', signal: 'SIGNAL', place: 'ORT', end: 'ENDE', data: 'DATEN', max: 'MAX', of: 'VON' }
  : { projection: 'PROJECTION', ready: 'READY', lock: 'LOCKED', scan: 'SCAN', height: 'HEIGHT', build: 'BUILD', step: 'STEP', part: 'PART', signal: 'SIGNAL', place: 'PLACE', end: 'END', data: 'DATA', max: 'MAX', of: 'OF' });
/** Degrees as the tape prints them: 007, 128. */
export const deg3 = a => String(Math.round(((a % 360) + 360) % 360) % 360).padStart(3, '0');
/** The clip's own clock: T+00:03.12 (minutes, seconds, hundredths in steps of the frame). */
export function stamp(time) {
  const t = Math.max(0, time), m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t % 1) * 100);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

/**
 * The interface for one scene. `svg` is an <svg class="hud">, `words` the HTML layer, S the
 * stage (for its size and units).
 */
export function hud(svg, words, S) {
  const { W, H, u, F } = S;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const items = new Map();
  let touched = new Set();
  const get = (id, build) => {
    let it = items.get(id);
    if (!it) { it = build(); items.set(id, it); }
    touched.add(id);
    it.g.style.display = '';
    return it;
  };
  // a line with a faint wide glow under it
  const glowPath = (parent, w, cls = 'ln') => {
    const g = mk('g', {}, parent);
    const a = mk('path', { class: 'glow', 'stroke-width': w * 4, fill: 'none' }, g);
    const b = mk('path', { class: cls, 'stroke-width': w, fill: 'none' }, g);
    return { g, a, b, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); } };
  };
  const text = (parent, size, { weight = 400, anchor = 'start', cls = 'tx' } = {}) => mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, class: cls }, parent);
  const word = (id, cls) => {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('p'); el.id = id; words.appendChild(el); }
    if (cls && !el.classList.contains(cls)) el.classList.add(cls);
    return el;
  };
  const lw = 0.17 * u;

  const I = {
    u, W, H, F, S,
    begin() { touched = new Set(); },
    end() { for (const [id, it] of items) if (!touched.has(id)) { it.g.style.display = 'none'; if (it.html) it.html.style.display = 'none'; } },

    /**
     * The frame: corner brackets and four lines of small print. `tl`, `tr`, `bl`, `br` are
     * strings (empty = none); `show` 0–1 draws the brackets in from the corners.
     */
    frame({ tl = '', tr = '', bl = '', br = '', show = 1, m = (F.tall ? 4.2 : 3.4) * u } = {}) {
      const it = get('frame', () => {
        const g = mk('g', {}, svg);
        const c = glowPath(g, lw * 1.2, 'lb');
        const ticks = mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g);
        return { g, c, ticks, tl: text(g, 1.55 * u), tr: text(g, 1.55 * u, { anchor: 'end' }), bl: text(g, 1.55 * u), br: text(g, 1.55 * u, { anchor: 'end' }) };
      });
      const p = out(clamp(show)), a = 3.6 * u * p;
      it.g.setAttribute('opacity', clamp(show * 2));
      it.c.d(`M${m},${m + a}V${m}H${m + a}M${W - m - a},${m}H${W - m}V${m + a}M${W - m},${H - m - a}V${H - m}H${W - m - a}M${m + a},${H - m}H${m}V${H - m - a}`);
      // a ruler of fine ticks along the left and right edges, between the brackets
      let t = '';
      const n = 24, y0 = m + 6 * u, y1 = H - m - 6 * u;
      for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n, l = (i % 6 === 0 ? 1.1 : 0.55) * u * p; t += `M${m},${y}h${l}M${W - m},${y}h${-l}`; }
      it.ticks.setAttribute('d', t);
      const ty = m + 0.55 * u, by = H - m - 0.45 * u, tx = m + 4.6 * u;
      it.tl.textContent = tl; set(it.tl, { x: tx, y: ty + 1.0 * u, opacity: clamp(show * 3 - 1.5) });
      it.tr.textContent = tr; set(it.tr, { x: W - tx, y: ty + 1.0 * u, opacity: clamp(show * 3 - 1.5) });
      it.bl.textContent = bl; set(it.bl, { x: tx, y: by, opacity: clamp(show * 3 - 1.5) });
      it.br.textContent = br; set(it.br, { x: W - tx, y: by, opacity: clamp(show * 3 - 1.5) });
      return { m };
    },

    /**
     * The usual instruments in one call: the frame with its four lines of print (the system
     * code and `title` top left, a signal reading top right, the camera's azimuth, elevation and
     * distance bottom left, the clip clock bottom right), the azimuth tape (`tape`: 'top',
     * 'bottom' or null) and, with `scan` (the scan plane's height in m, or null), the height
     * spine beside the hologram. Returns the frame margin.
     */
    instruments({ cam, time, show = 1, title = WORD().projection, code = 'HX-01', tape = 'top', scan = null, scanning = false, spineX = null }) {
      const Wd = WORD();
      const deg = a => ((a * 180 / Math.PI) % 360 + 360) % 360;
      const fr = this.frame({
        tl: `${code} · ${title}`, tr: `${Wd.signal} ${num(97.6 + 1.2 * Math.sin(time * 1.7))} %`,
        bl: `AZ ${num(deg(cam.az + Math.PI))}°  EL ${num(cam.el * 180 / Math.PI)}°  D ${num(cam.dist, 2)} m`, br: stamp(time), show,
      });
      if (tape) this.tape({ az: cam.az + Math.PI, y: tape === 'top' ? fr.m + (F.tall ? 4.2 : 3.2) * u : H - fr.m - (F.tall ? 7.5 : 6.2) * u, top: tape === 'top', show });
      if (scan != null) {
        // the spine spans the beam's height on screen, kept clear of the frame's print
        const s0 = S.project(cam, [0, 0, 0]), s1 = S.project(cam, [0, 2.2, 0]);
        const lo = Math.min(s0[1], H - fr.m - 5 * u), hi = Math.max(s1[1], fr.m + 6 * u);
        const v = clamp((s0[1] + (s1[1] - s0[1]) * scan / 2.2 - lo) / (hi - lo));
        this.spine({ x: spineX ?? W - fr.m - (F.wide ? 7 : 4.5) * u, y0: hi, y1: lo, v, side: 'left', text: `${scanning ? Wd.scan : 'Y'} ${num(scan, 2)} m`, show });
      }
      return fr;
    },

    /**
     * The azimuth tape: the camera's heading on a sliding scale, centred at (cx, y), `w` wide,
     * ticks every 5°, numbers every 30°, a caret and the value above it.
     */
    tape({ az, cx = W / 2, y = H - 7 * u, w = (F.tall ? 0.62 : F.square ? 0.5 : 0.34) * W, show = 1, span = 70, top = false } = {}) {
      const it = get('tape', () => {
        const g = mk('g', {}, svg);
        const base = mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g);
        const ticks = [], labels = [];
        for (let i = 0; i < 40; i++) ticks.push(mk('path', { class: 'ln', 'stroke-width': lw * 0.9, fill: 'none' }, g));
        for (let i = 0; i < 8; i++) labels.push(text(g, 1.3 * u, { anchor: 'middle', cls: 'tx dim' }));
        const caret = mk('path', { class: 'fillb' }, g);
        const box = mk('path', { class: 'lb', 'stroke-width': lw, fill: 'none' }, g);
        const val = text(g, 1.55 * u, { anchor: 'middle', weight: 700, cls: 'tx br' });
        return { g, base, ticks, labels, caret, box, val };
      });
      // at the top the ticks hang down and the value sits under them; at the bottom, the other way
      const s = top ? 1 : -1;
      const p = out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 1.5));
      const deg = az * 180 / Math.PI, half = w / 2 * p, pxPer = w / (2 * span);
      it.base.setAttribute('d', `M${cx - half},${y}H${cx + half}`);
      const first = Math.ceil((deg - span) / 5) * 5;
      let ti = 0, li = 0;
      for (let d = first; d <= deg + span && ti < it.ticks.length; d += 5, ti++) {
        const x = cx + (d - deg) * pxPer;
        const major = ((d % 30) + 30) % 30 === 0;
        const fade = clamp(1 - Math.abs(d - deg) / span) ** 0.7;
        it.ticks[ti].setAttribute('d', `M${x},${y}v${s * (major ? 1.3 : 0.6) * u}`);
        it.ticks[ti].setAttribute('opacity', Math.abs(x - cx) <= half ? fade : 0);
        if (major && li < it.labels.length) {
          const l = it.labels[li++];
          l.textContent = deg3(d);
          set(l, { x, y: top ? y - 0.8 * u : y + 2.0 * u, opacity: Math.abs(x - cx) <= half ? fade : 0 });
        }
      }
      for (; ti < it.ticks.length; ti++) it.ticks[ti].setAttribute('opacity', 0);
      for (; li < it.labels.length; li++) it.labels[li].setAttribute('opacity', 0);
      const bw = 7.4 * u, bh = 2.4 * u;
      const cy = y + s * 1.6 * u;
      it.caret.setAttribute('d', `M${cx},${cy}l${-0.55 * u},${s * 0.8 * u}h${1.1 * u}z`);
      const by = top ? cy + 0.8 * u + 0.5 * u : cy - 0.8 * u - 0.5 * u - bh;
      it.box.setAttribute('d', `M${cx - bw / 2},${by}h${bw}v${bh}h${-bw}z`);
      it.val.textContent = `AZ ${num(((deg % 360) + 360) % 360, 1)}°`;
      set(it.val, { x: cx, y: by + bh * 0.72 });
      const y0 = Math.min(by, y - 2.4 * u), y1 = Math.max(by + bh, y + 2.4 * u);
      return { x: cx - w / 2, y: y0, w, h: y1 - y0 };
    },

    /**
     * A vertical scale with a marker at `v` (0 at the bottom, 1 at the top): the height of the
     * scan plane, a level, a fill. `text` is printed beside the marker.
     */
    spine({ x, y0, y1, v = 0, text: label = '', side = 'right', show = 1, ticks = 20 } = {}) {
      const it = get('spine', () => {
        const g = mk('g', {}, svg);
        return { g, line: mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g), mark: glowPath(g, lw * 1.2, 'lb'), val: text(g, 1.45 * u, { weight: 700, cls: 'tx br' }) };
      });
      const p = out(clamp(show)), s = side === 'right' ? 1 : -1;
      it.g.setAttribute('opacity', clamp(show * 1.5));
      const ya = y1 + (y0 - y1) * p;
      let d = `M${x},${y1}V${ya}`;
      for (let i = 0; i <= ticks; i++) {
        const y = y1 + (y0 - y1) * i / ticks;
        if (y < ya - 0.5) continue;
        d += `M${x},${y}h${s * (i % 5 === 0 ? 1.2 : 0.55) * u}`;
      }
      it.line.setAttribute('d', d);
      const my = y1 + (y0 - y1) * clamp(v);
      it.mark.d(`M${x - s * 0.9 * u},${my}h${s * 3.2 * u}M${x - s * 0.9 * u},${my - 0.6 * u}l${s * 0.6 * u},${0.6 * u}l${-s * 0.6 * u},${0.6 * u}`);
      it.val.textContent = label;
      set(it.val, { x: x + s * 3.8 * u, y: my + 0.5 * u, 'text-anchor': s > 0 ? 'start' : 'end' });
      return { x, y: my };
    },

    /**
     * Lock-on brackets that close on `box` ({x, y, w, h}) from `at` seconds: they come from
     * farther out, blink while they acquire and settle; a tag ("A1") and a label sit at the top
     * left. Returns the settled box (for a leader).
     */
    lock(id, { box, tag = '', label = '', time = 0, at = 0, show = 1, pad = 1.2 * u, colour = 'lb' } = {}) {
      const it = get(`lock-${id}`, () => {
        const g = mk('g', {}, svg);
        const c = glowPath(g, lw * 1.25, colour);
        const cross = mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g);
        const tagBg = mk('rect', { class: 'fillb' }, g);
        const tagT = text(g, 1.35 * u, { weight: 700, cls: 'tx ink' });
        const lab = text(g, 1.45 * u, { weight: 700, cls: 'tx br' });
        return { g, c, cross, tagBg, tagT, lab };
      });
      const k = clamp((time - at) / 0.45);
      const p = out(k);
      const blink = k < 1 ? (Math.floor((time - at) * 14) % 2 === 0 ? 1 : 0.35) : 1;
      it.g.setAttribute('opacity', clamp(show) * (time < at ? 0 : blink));
      const grow = 1 + 0.9 * (1 - p);
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      const w = (box.w + 2 * pad) * grow, h = (box.h + 2 * pad) * grow;
      const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
      const a = clamp(Math.min(w, h) * 0.22, 1.2 * u, 3.4 * u);
      it.c.d(`M${x0},${y0 + a}V${y0}H${x0 + a}M${x1 - a},${y0}H${x1}V${y0 + a}M${x1},${y1 - a}V${y1}H${x1 - a}M${x0 + a},${y1}H${x0}V${y1 - a}`);
      const t = 0.7 * u;
      it.cross.setAttribute('d', `M${cx},${y0}v${t}M${cx},${y1}v${-t}M${x0},${cy}h${t}M${x1},${cy}h${-t}`);
      const show2 = clamp((time - at - 0.25) / 0.2);
      // the tag sits on the bracket's top edge, or inside it when that edge is near the frame's top
      const th = 2.0 * u, ty = y0 - th - 0.5 * u < 7 * u ? y0 + 0.6 * u : y0 - th - 0.5 * u;
      if (tag) {
        const tw = (tag.length * 0.62 + 1.0) * 1.35 * u;
        const tx = ty > y0 ? x0 + 0.6 * u : x0;
        set(it.tagBg, { x: tx, y: ty, width: tw, height: th, opacity: show2 });
        it.tagT.textContent = tag; set(it.tagT, { x: tx + 0.5 * 1.35 * u, y: ty + th * 0.73, opacity: show2 });
        it.lab.textContent = label; set(it.lab, { x: tx + tw + 0.8 * u, y: ty + th * 0.73, opacity: show2 });
        it.tagBg.style.display = ''; it.tagT.style.display = '';
      } else {
        it.tagBg.style.display = 'none'; it.tagT.style.display = 'none';
        it.lab.textContent = label; set(it.lab, { x: x0, y: y0 - 0.9 * u, opacity: show2 });
      }
      return { x: x0, y: y0, w, h, cx, cy, settled: k >= 1 };
    },

    /**
     * A leader from a point on the hologram to a panel: a dot, a run at 45° and a level run, drawn
     * on with `show` 0–1.
     */
    leader(id, { from, to, show = 1, elbow = 0.5 } = {}) {
      const it = get(`leader-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, p: glowPath(g, lw, 'lb'), dot: mk('circle', { class: 'fillb' }, g), ring: mk('circle', { class: 'lb', fill: 'none', 'stroke-width': lw * 0.8 }, g) };
      });
      const [x0, y0] = from, [x1, y1] = to;
      const dx = x1 - x0, dy = y1 - y0;
      const run = Math.min(Math.abs(dy), Math.abs(dx) * elbow);
      const ex = x0 + Math.sign(dx) * run, ey = y0 + Math.sign(dy) * run;
      const pts = [[x0, y0], [ex, ey], [x1, ey]];
      const len = Math.hypot(ex - x0, ey - y0) + Math.abs(x1 - ex);
      const p = clamp(show);
      it.p.d(`M${pts[0]}L${pts[1]}L${pts[2]}`);
      for (const el of [it.p.a, it.p.b]) { el.style.strokeDasharray = `${len} ${len}`; el.style.strokeDashoffset = `${len * (1 - p)}`; }
      set(it.dot, { cx: x0, cy: y0, r: 0.42 * u, opacity: clamp(p * 4) });
      set(it.ring, { cx: x0, cy: y0, r: 1.0 * u, opacity: clamp(p * 4) * 0.7 });
      it.g.setAttribute('opacity', p > 0 ? 1 : 0);
      return { x: x1, y: ey };
    },

    /**
     * A panel: a dark glass card with two corners cut, a bright tab on its top edge and a title
     * in small capitals. It opens downwards with `show` 0–1.
     */
    panel(id, { x, y, w, h, title = '', show = 1, accent = false } = {}) {
      const it = get(`panel-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, bg: mk('path', { class: 'panel' }, g), edge: mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g), tab: mk('path', { class: accent ? 'amb' : 'lb', 'stroke-width': lw * 2.2, fill: 'none' }, g), rule: mk('path', { class: 'ln dim', 'stroke-width': lw * 0.7, fill: 'none' }, g), title: text(g, 1.4 * u, { weight: 700, cls: 'tx' }) };
      });
      const p = out(clamp(show)), hh = Math.max(0.1, h * p), c = 1.4 * u;
      it.g.setAttribute('opacity', clamp(show * 2));
      const d = `M${x},${y}H${x + w - c}L${x + w},${y + c}V${y + hh}H${x + c}L${x},${y + hh - c}Z`;
      it.bg.setAttribute('d', d); it.edge.setAttribute('d', d);
      it.tab.setAttribute('d', `M${x},${y}h${Math.min(w * 0.3, 5 * u)}`);
      const ty = y + 2.5 * u;
      it.title.textContent = title;
      set(it.title, { x: x + 1.4 * u, y: ty - 0.55 * u, opacity: clamp(show * 3 - 1.2) });
      it.rule.setAttribute('d', title ? `M${x + 1.4 * u},${ty + 0.3 * u}H${x + w - 1.4 * u}` : '');
      it.rule.setAttribute('opacity', clamp(show * 3 - 1.2));
      return { x, y, w, h: hh, inner: { x: x + 1.4 * u, y: title ? ty + 1.6 * u : y + 1.4 * u, w: w - 2.8 * u } };
    },

    /**
     * A ring gauge: a dim ring of ticks over `sweep` radians from `start` and an amber arc to `p`
     * (0..1), with a bright end. Centre (cx, cy), radius r.
     */
    gauge(id, { cx, cy, r, p = 0, show = 1, start = Math.PI * 0.75, sweep = Math.PI * 1.5, ticks = 60 } = {}) {
      const it = get(`gauge-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, ticks: mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g), ring: mk('path', { class: 'ln dim', 'stroke-width': lw * 0.7, fill: 'none' }, g), glow: mk('path', { class: 'ambglow', 'stroke-width': lw * 9, fill: 'none', 'stroke-linecap': 'butt' }, g), arc: mk('path', { class: 'amb', 'stroke-width': lw * 3.2, fill: 'none', 'stroke-linecap': 'butt' }, g), end: mk('path', { class: 'lb', 'stroke-width': lw * 1.4, fill: 'none' }, g) };
      });
      const q = out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 2));
      const pt = (a, rr) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
      let d = '';
      const n = Math.round(ticks * q);
      for (let i = 0; i <= n; i++) {
        const a = start + sweep * i / ticks, major = i % 5 === 0;
        const [ax, ay] = pt(a, r + 1.1 * u), [bx, by] = pt(a, r + (major ? 2.4 : 1.7) * u);
        d += `M${ax},${ay}L${bx},${by}`;
      }
      it.ticks.setAttribute('d', d);
      const arc = (a0, a1, rr) => {
        if (a1 - a0 < 1e-4) return '';
        const [sx, sy] = pt(a0, rr), [ex, ey] = pt(a1, rr);
        return `M${sx},${sy}A${rr},${rr} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${ex},${ey}`;
      };
      it.ring.setAttribute('d', arc(start, start + sweep * q, r));
      const a1 = start + sweep * clamp(p);
      it.arc.setAttribute('d', arc(start, a1, r)); it.glow.setAttribute('d', arc(start, a1, r));
      const [e0x, e0y] = pt(a1, r - 1.6 * u), [e1x, e1y] = pt(a1, r + 2.8 * u);
      it.end.setAttribute('d', p > 0.002 ? `M${e0x},${e0y}L${e1x},${e1y}` : '');
      return { cx, cy, r };
    },

    /** A small mark in the picture: a ring with a dot, for points the HUD tracks. */
    pip(id, { x, y, show = 1, r = 0.9 * u } = {}) {
      const it = get(`pip-${id}`, () => { const g = mk('g', {}, svg); return { g, c: mk('circle', { class: 'lb', fill: 'none', 'stroke-width': lw }, g), d: mk('circle', { class: 'fillb' }, g) }; });
      it.g.setAttribute('opacity', clamp(show));
      set(it.c, { cx: x, cy: y, r }); set(it.d, { cx: x, cy: y, r: r * 0.32 });
    },

    /** A line of small print anywhere (codes, readings): returns the element's box guess. */
    note(id, { x, y, text: str = '', size = 1.45, anchor = 'start', show = 1, cls = 'tx', weight = 400 } = {}) {
      const it = get(`note-${id}`, () => { const g = mk('g', {}, svg); return { g, t: text(g, size * u, { anchor, weight, cls }) }; });
      it.t.textContent = str;
      set(it.t, { x, y, opacity: clamp(show), 'text-anchor': anchor, 'font-size': size * u, class: cls, 'font-weight': weight });
      const w = str.length * 0.6 * size * u;
      return { x: anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, y: y - size * u, w, h: size * u * 1.2 };
    },

    /**
     * Words from a prop in an HTML element that carries the data-prop (`.say` type): laid out in
     * a box `w` wide, shrunk until it fits `lines` lines, at (x, y); `anchor` says which edge of
     * the text y is. Words come in one after another from `at` (seconds), each in four steps, as
     * a projection builds; `leave` 0–1 fades them.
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
        const p = clamp((time - at - i * gap) / 0.24);
        wd.style.opacity = Math.floor(p * 4 + 1e-6) / 4;
        wd.style.transform = p < 1 ? `translateX(${(1 - out(p)) * -0.7 * u}px)` : '';
      });
      el.style.opacity = clamp(1 - leave);
      return { x, y: top, w, h, size: Number(el.dataset.fs) };
    },

    /** A one-line HTML label (a kicker chip, a name): text, place, size in vmin, opacity. */
    line(el, text, { x, y, size = 1.8, show = 1, anchor = 'start', maxW = null } = {}) {
      if (el.textContent !== text) el.textContent = text;
      el.style.display = text ? '' : 'none';
      el.style.fontSize = `${size * u}px`;
      if (maxW) { el.style.maxWidth = `${maxW}px`; }
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.transform = anchor === 'end' ? 'translateX(-100%)' : anchor === 'middle' ? 'translateX(-50%)' : '';
      el.style.opacity = clamp(show);
      return { x: anchor === 'end' ? x - el.offsetWidth : anchor === 'middle' ? x - el.offsetWidth / 2 : x, y, w: el.offsetWidth, h: el.offsetHeight };
    },

    word,
  };
  return I;
}

/**
 * Scrambles a reading while it is being acquired: before `p` reaches 1 the digits flicker
 * through others (stepped, from the time), then the real text stands. Letters and marks keep.
 */
export function acquire(str, p, time, seed = 1) {
  if (p >= 1) return str;
  const st = Math.floor(time * 20);
  let i = 0;
  return String(str).replace(/[0-9]/g, ch => {
    i++;
    if (p > 0.35 + 0.6 * (i / 8)) return ch;
    const h = Math.sin((st + i * 7.3 + seed * 13.1) * 91.7) * 43758.5453;
    return String(Math.floor((h - Math.floor(h)) * 10));
  });
}
