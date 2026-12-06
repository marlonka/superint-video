/**
 * thermal-camera: the camera's own interface, drawn crisp over the picture in SVG (readings,
 * crosshairs, brackets, the scale bar) and HTML (words that come from props, so Studio can edit
 * them). White with a dark halo, readings in JetBrains Mono, one decimal, the language's decimal
 * mark. Every element is made once by its id and updated each frame; an element a frame does not
 * touch is hidden, so a block only names what it shows.
 *
 *   const I = hud(svg, words, C);   // in once()
 *   I.begin(); I.scale({…}); I.spot('sp1', {…}); …; I.end();   // in render
 */
import { paletteStops, paletteCss, flicker, clamp, ease } from './thermal.js';
import { splitWords } from './kit.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs = {}, parent = null) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const set = (n, attrs) => { for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); };

const lang = () => (document.documentElement.lang || 'de').slice(0, 2);
/** A number with one decimal (or `dec`), the language's decimal mark and a real minus. */
export function num(v, dec = 1) {
  const s = Math.abs(v).toFixed(dec);
  const neg = v < 0 && Math.abs(v) >= 0.5 * 10 ** -dec;
  return (neg ? '−' : '') + (lang() === 'en' ? s : s.replace('.', ','));
}
/** A temperature as the camera prints it: "36,4 °C". */
export const degC = (v, dec = 1) => `${num(v, dec)} °C`;
const WORD = () => (lang() === 'de' ? { avg: 'Ø', max: 'max', min: 'min' } : { avg: 'avg', max: 'max', min: 'min' });

/**
 * The interface for one scene. `svg` is an <svg class="hud">, `words` the HTML layer for words
 * from props, C the camera (for its size and units).
 */
export function hud(svg, words, C) {
  const { W, H, u, F } = C;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const defs = mk('defs', {}, svg);
  const items = new Map();
  let touched = new Set();

  const get = (id, build) => {
    let it = items.get(id);
    if (!it) { it = build(); items.set(id, it); }
    touched.add(id);
    it.g.style.display = '';
    return it;
  };
  // text with a halo: the stroke is painted under the fill (theme.css)
  const text = (parent, size, { weight = 700, anchor = 'start', sans = false, fill = null } = {}) => {
    const t = mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, 'stroke-width': size * 0.22 }, parent);
    if (sans) t.classList.add('sans');
    if (fill) t.setAttribute('fill', fill);
    return t;
  };
  // a line with a dark under-stroke
  const rule = (parent, w) => {
    const g = mk('g', {}, parent);
    const a = mk('path', { fill: 'none', stroke: 'rgb(0 0 0 / 55%)', 'stroke-width': w * 2.6, 'stroke-linecap': 'square' }, g);
    const b = mk('path', { fill: 'none', stroke: '#fff', 'stroke-width': w, 'stroke-linecap': 'square' }, g);
    return { g, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); }, colour: c => b.setAttribute('stroke', c) };
  };
  const word = (id, cls = 'chip') => {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('p'); el.id = id; words.appendChild(el); }
    el.className = cls;
    return el;
  };

  const I = {
    u, W, H, F,
    begin() { touched = new Set(); },
    end() {
      for (const [id, it] of items) if (!touched.has(id)) { it.g.style.display = 'none'; if (it.html) it.html.style.display = 'none'; }
    },

    /**
     * The scale bar at the right edge: the palette between lo and hi with both ends printed.
     * `mark` (°C) puts a small pointer on the bar; `show` 0–1 brings it in.
     */
    scale({ lo, hi, palette = 'iron', show = 1, mark = null, label = '°C' } = {}) {
      const it = get('scale', () => {
        const g = mk('g', {}, svg);
        const id = `pal-${palette}`;
        const lg = mk('linearGradient', { id, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
        for (const s of paletteStops(palette)) mk('stop', { offset: s.offset, 'stop-color': s.color }, lg);
        const back = mk('rect', { fill: 'rgb(0 0 0 / 55%)' }, g);
        const bar = mk('rect', { fill: `url(#${id})` }, g);
        const frame = mk('rect', { fill: 'none', stroke: '#fff', 'stroke-width': 0.16 * u }, g);
        const ticks = mk('path', { stroke: '#fff', 'stroke-width': 0.14 * u }, g);
        const top = text(g, 2.3 * u, { anchor: 'end' }), bot = text(g, 2.3 * u, { anchor: 'end' }), unit = text(g, 1.7 * u, { anchor: 'end', weight: 400 });
        const ptr = mk('path', { fill: '#fff', stroke: 'rgb(0 0 0 / 60%)', 'stroke-width': 0.2 * u }, g);
        return { g, lg, id, palette, back, bar, frame, ticks, top, bot, unit, ptr };
      });
      if (it.palette !== palette) {
        while (it.lg.firstChild) it.lg.removeChild(it.lg.firstChild);
        for (const s of paletteStops(palette)) mk('stop', { offset: s.offset, 'stop-color': s.color }, it.lg);
        it.palette = palette;
      }
      const bw = 1.25 * u, bh = (F.wide ? 0.46 : F.tall ? 0.3 : 0.42) * H;
      const x = W - (F.tall ? 4.6 : 4.2) * u - bw, y = H * (F.tall ? 0.36 : 0.5) - bh / 2;
      const p = ease.out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 1.6));
      const grow = bh * p;
      set(it.back, { x: x - 0.3 * u, y: y + bh - grow - 0.3 * u, width: bw + 0.6 * u, height: grow + 0.6 * u });
      set(it.bar, { x, y: y + bh - grow, width: bw, height: grow });
      set(it.frame, { x, y: y + bh - grow, width: bw, height: grow });
      let t = '';
      for (let i = 1; i < 4; i++) { const ty = y + bh - grow * i / 4; t += `M${x - 0.7 * u},${ty}h${0.7 * u}`; }
      it.ticks.setAttribute('d', t);
      it.top.textContent = num(hi); it.bot.textContent = num(lo); it.unit.textContent = label;
      set(it.top, { x: x + bw, y: y + bh - grow - 1.1 * u });
      set(it.bot, { x: x + bw, y: y + bh + 2.9 * u });
      set(it.unit, { x: x + bw, y: y + bh - grow - 3.9 * u });
      if (mark != null && show > 0.6) {
        const v = clamp((mark - lo) / Math.max(0.01, hi - lo));
        const py = y + bh - grow * v, s = 0.9 * u;
        it.ptr.setAttribute('d', `M${x - 0.35 * u},${py}l${-s * 1.2},${-s * 0.75}v${s * 1.5}z`);
        it.ptr.style.display = '';
      } else it.ptr.style.display = 'none';
      return { x, y, w: bw, h: bh };
    },

    /** The status line at the top: emissivity, reflected temperature, distance … and the palette. */
    status({ items = [], right = '', show = 1 } = {}) {
      const it = get('status', () => {
        const g = mk('g', {}, svg);
        return { g, l: text(g, 1.85 * u, { weight: 400 }), r: text(g, 1.85 * u, { weight: 700, anchor: 'end' }), dot: mk('circle', { fill: '#ff3b30' }, g) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const m = 4.2 * u, y = (F.tall ? 5.2 : 4.6) * u;
      it.l.textContent = items.join('   ');
      set(it.l, { x: m, y });
      it.r.textContent = right;
      set(it.r, { x: W - m, y });
      it.dot.style.display = 'none';
    },

    /**
     * The measurement list in the top left corner, as cameras keep it: rows of [name, °C] (or
     * [name, text]); each row's `show` comes in turn. Values flicker at the meter's rate.
     */
    readout({ rows = [], show = 1, time = 0 } = {}) {
      const it = get('readout', () => {
        const g = mk('g', {}, svg);
        const bg = mk('rect', { fill: 'rgb(5 3 14 / 58%)', rx: 0.5 * u }, g);
        return { g, bg, rows: [] };
      });
      const fs = 2.15 * u, lh = fs * 1.5, x = 4.2 * u, y0 = (F.tall ? 9.4 : 8.6) * u;
      while (it.rows.length < rows.length) it.rows.push({ n: text(it.g, fs, { weight: 400 }), v: text(it.g, fs, { weight: 700, anchor: 'end' }) });
      // the value column: the longest name, a gap, and room for '−00,0 °C' (the face is monospaced)
      const names = Math.max(0, ...rows.map(r => String(r[0]).length));
      const col = Math.max(15.5 * u, 1.1 * u + (names + 1.5) * 0.6 * fs + 8 * 0.6 * fs);
      let shown = 0;
      it.rows.forEach((r, i) => {
        const row = rows[i];
        if (!row) { r.n.style.display = 'none'; r.v.style.display = 'none'; return; }
        const [name, val, rs = 1] = row;
        const a = clamp(Math.min(show, rs) * 2);
        r.n.style.display = ''; r.v.style.display = '';
        r.n.textContent = name;
        r.v.textContent = typeof val === 'number' ? degC(flicker(val, time, `ro${i}`)) : val;
        set(r.n, { x: x + 1.1 * u, y: y0 + i * lh + fs, opacity: a });
        set(r.v, { x: x + col, y: y0 + i * lh + fs, opacity: a });
        if (a > 0) shown = i + 1;
      });
      set(it.bg, { x, y: y0 - 0.45 * fs, width: col + 1.1 * u, height: shown * lh + 0.55 * fs, opacity: clamp(show * 2) });
      return { x, y: y0, w: col + 1.1 * u, h: rows.length * lh };
    },

    /** The time stamp at the bottom left. */
    stamp({ text: s = '', show = 1 } = {}) {
      const it = get('stamp', () => { const g = mk('g', {}, svg); return { g, t: text(g, 1.95 * u, { weight: 400 }) }; });
      it.g.setAttribute('opacity', clamp(show));
      it.t.textContent = s;
      set(it.t, { x: 4.2 * u, y: H - (F.tall ? 5.2 : 4.2) * u });
    },

    /**
     * A spot meter: crosshair at (x, y), the reading beside it (`side`: 'right', 'left', 'up',
     * 'down'). T is the measured value (°C); the shown digits flicker at the meter's rate.
     * `show` 0–1: the crosshair collapses onto the point and the reading rolls up from `from`.
     */
    spot(id, { x, y, T, label = '', show = 1, side = 'right', time = 0, from = null, size = 1 } = {}) {
      const it = get(`spot-${id}`, () => {
        const g = mk('g', {}, svg);
        const ring = rule(g, 0.2 * u * size);
        const tag = text(g, 1.6 * u * size, { weight: 400 });
        const val = text(g, 2.7 * u * size, { weight: 700 });
        return { g, ring, tag, val };
      });
      const p = ease.out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 2));
      const r = 1.5 * u * size * (1 + 1.6 * (1 - p)), tl = 1.1 * u * size, gap = 0.5 * u * size;
      const c = `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
      const ticks = `M${x - r - gap - tl},${y}h${tl}M${x + r + gap},${y}h${tl}M${x},${y - r - gap - tl}v${tl}M${x},${y + r + gap}v${tl}M${x - 0.01},${y}h0.02`;
      it.ring.d(c + ticks);
      const shownT = from == null ? T : from + (T - from) * ease.outQuart(clamp((show - 0.25) / 0.75));
      it.val.textContent = degC(show >= 1 ? flicker(T, time, id) : shownT);
      it.tag.textContent = label;
      const off = r + gap + tl + 0.9 * u * size;
      const vs = 2.7 * u * size;
      let vx = x + off, vy = y + vs * 0.36, anchor = 'start';
      if (side === 'left') { vx = x - off; anchor = 'end'; }
      if (side === 'up') { vx = x; vy = y - off - 0.2 * vs; anchor = 'middle'; }
      if (side === 'down') { vx = x; vy = y + off + vs * 0.85; anchor = 'middle'; }
      if (side === 'none') {
        // the value goes to the readout panel; only the meter's name sits by the crosshair
        it.val.textContent = '';
        set(it.tag, { x: x + r * 0.75 + gap, y: y - r * 0.75 - gap, 'text-anchor': 'start', opacity: clamp((show - 0.3) / 0.4) * 0.9 });
      } else {
        set(it.val, { x: vx, y: vy, 'text-anchor': anchor, opacity: clamp((show - 0.3) / 0.4) });
        set(it.tag, { x: vx, y: vy - vs * 0.95, 'text-anchor': anchor, opacity: clamp((show - 0.3) / 0.4) * 0.85 });
      }
      return { x: x - off, y: y - off, w: 2 * off, h: 2 * off };
    },

    /**
     * A measuring box with corner brackets and its statistics in a chip above it: `stats` from
     * C.stats() ({max, min, avg}); `show` 0–1 brings the brackets in from outside.
     */
    box(id, { x, y, w, h, stats = null, label = '', show = 1, time = 0, keys = ['max', 'avg'], colour = '#fff', below = false } = {}) {
      const it = get(`box-${id}`, () => {
        const g = mk('g', {}, svg);
        const br = rule(g, 0.24 * u);
        const chipBg = mk('rect', { fill: 'rgb(5 3 14 / 66%)' }, g);
        const t = text(g, 1.9 * u, { weight: 700 });
        return { g, br, chipBg, t };
      });
      const p = ease.out(clamp(show));
      const grow = (1 - p) * 4 * u;
      const bx = x - grow, by = y - grow, bw = w + 2 * grow, bh = h + 2 * grow;
      const l = Math.min(bw, bh) * 0.2;
      it.br.d(`M${bx},${by + l}V${by}H${bx + l}M${bx + bw - l},${by}H${bx + bw}V${by + l}M${bx + bw},${by + bh - l}V${by + bh}H${bx + bw - l}M${bx + l},${by + bh}H${bx}V${by + bh - l}`);
      it.br.colour(colour);
      it.g.setAttribute('opacity', clamp(show * 2));
      const Wd = WORD();
      const parts = [label];
      if (stats) for (const k of keys) parts.push(`${Wd[k]} ${num(flicker(stats[k], time, `${id}${k}`))}`);
      it.t.textContent = parts.filter(Boolean).join('  ');
      const fs = 1.9 * u, cy = below ? y + h + 1.2 * u + fs : y - 1.25 * u;
      set(it.t, { x: x + 0.9 * u, y: cy, opacity: clamp((show - 0.4) / 0.4) });
      let tw = 0;
      try { tw = it.t.getComputedTextLength(); } catch { tw = parts.join('  ').length * fs * 0.6; }
      set(it.chipBg, { x, y: cy - fs * 1.05, width: tw + 1.8 * u, height: fs * 1.45, opacity: clamp((show - 0.4) / 0.4) });
      return { x: bx, y: by, w: bw, h: bh };
    },

    /** A hot-spot (kind 'max') or cold-spot ('min') marker: a triangle on the point and its value. */
    marker(id, { x, y, kind = 'max', T = null, show = 1, time = 0, side = 'right' } = {}) {
      const it = get(`mk-${id}`, () => {
        const g = mk('g', {}, svg);
        const tri = mk('path', { stroke: 'rgb(0 0 0 / 60%)', 'stroke-width': 0.25 * u, 'stroke-linejoin': 'round' }, g);
        const t = text(g, 1.9 * u, { weight: 700 });
        return { g, tri, t };
      });
      const p = ease.out(clamp(show));
      const s = 1.25 * u, up = kind === 'min';
      const dy = (1 - p) * -3 * u;
      it.tri.setAttribute('fill', up ? 'var(--cold)' : 'var(--max)');
      it.tri.setAttribute('d', up ? `M${x},${y + dy}l${s * 0.75},${s * 1.3}h${-s * 1.5}z` : `M${x},${y + dy}l${s * 0.75},${-s * 1.3}h${-s * 1.5}z`);
      it.g.setAttribute('opacity', clamp(show * 2));
      it.t.textContent = T == null ? WORD()[kind] : `${WORD()[kind]} ${num(flicker(T, time, id))}`;
      const tx = side === 'left' ? x - 1.4 * u : x + 1.4 * u;
      set(it.t, { x: tx, y: up ? y + s * 1.5 : y - s * 0.45, 'text-anchor': side === 'left' ? 'end' : 'start', opacity: clamp((show - 0.4) / 0.4) });
      return { x: x - s, y: y - 2 * s, w: 2 * s, h: 2 * s };
    },

    /**
     * A name on a leader line: a chip of HTML (Studio can edit it; give `prop`) at (x, y) whose
     * leader runs to `to` [x, y] with a dot. align: 'left' (chip starts at x) or 'right' (ends
     * at x).
     */
    tag(id, { x, y, text: s = '', to = null, show = 1, align = 'left', prop = null, size = 2.2 } = {}) {
      const it = get(`tag-${id}`, () => {
        const g = mk('g', {}, svg);
        const lead = rule(g, 0.16 * u);
        const dot = mk('circle', { fill: '#fff', stroke: 'rgb(0 0 0 / 60%)', 'stroke-width': 0.25 * u }, g);
        return { g, lead, dot };
      });
      const el = word(`tag-${id}`, 'chip tagchip');
      it.html = el;
      el.style.display = show > 0.02 ? '' : 'none';
      if (prop) el.dataset.prop = prop;
      if (el.textContent !== s) el.textContent = s;
      el.style.fontSize = `${size * u}px`;
      el.style.fontFamily = 'var(--font)';
      el.style.fontWeight = '650';
      const p = ease.out(clamp(show));
      el.style.opacity = clamp((show - 0.25) / 0.5);
      el.style.top = `${y}px`;
      el.style.transform = `translate(${align === 'right' ? '-100%' : '0'}, -50%) translateX(${(1 - p) * (align === 'right' ? 2 : -2) * u}px)`;
      el.style.left = `${x}px`;
      if (to) {
        const ex = x + (align === 'right' ? 0.4 * u : -0.4 * u);
        const mx = to[0] + (ex - to[0]) * p, my = to[1] + (y - to[1]) * p;
        it.lead.d(`M${to[0]},${to[1]}L${mx},${my}`);
        set(it.dot, { cx: to[0], cy: to[1], r: 0.55 * u });
        it.lead.g.style.display = ''; it.dot.style.display = '';
      } else { it.lead.g.style.display = 'none'; it.dot.style.display = 'none'; }
      it.g.setAttribute('opacity', clamp(show * 2));
      return el;
    },

    /** The isotherm's legend: a green chip with its threshold, under the scale bar. */
    iso({ T, show = 1, at = null } = {}) {
      const it = get('iso', () => {
        const g = mk('g', {}, svg);
        const sw = mk('rect', { fill: 'var(--iso)', stroke: 'rgb(0 0 0 / 60%)', 'stroke-width': 0.2 * u }, g);
        const t = text(g, 1.9 * u, { weight: 700, anchor: 'end' });
        return { g, sw, t };
      });
      const x = at ? at.x : W - 4.2 * u, y = at ? at.y : H * 0.86;
      it.g.setAttribute('opacity', clamp(show * 1.5));
      set(it.sw, { x: x - 1.4 * u, y: y - 1.4 * u, width: 1.4 * u, height: 1.4 * u });
      it.t.textContent = `> ${degC(T)}`;
      set(it.t, { x: x - 2.2 * u, y: y - 0.15 * u });
    },

    /** The centre crosshair of the camera. */
    centre({ show = 1, x = W / 2, y = H / 2 } = {}) {
      const it = get('centre', () => { const g = mk('g', {}, svg); return { g, r: rule(g, 0.16 * u) }; });
      it.g.setAttribute('opacity', clamp(show) * 0.8);
      const s = 1.8 * u, gp = 0.7 * u;
      it.r.d(`M${x - s - gp},${y}h${s}M${x + gp},${y}h${s}M${x},${y - s - gp}v${s}M${x},${y + gp}v${s}`);
    },

    /** A word chip of HTML anywhere (a caption, a file name); returns the element. */
    chip(id, { x, y, text: s = '', show = 1, align = 'left', prop = null, size = 2.1, mono = true } = {}) {
      const el = word(`chip-${id}`, 'chip');
      const it = get(`chipg-${id}`, () => ({ g: mk('g', {}, svg) }));
      it.html = el;
      el.style.display = show > 0.02 ? '' : 'none';
      if (prop) el.dataset.prop = prop;
      if (el.textContent !== s) el.textContent = s;
      el.style.fontSize = `${size * u}px`;
      el.style.fontFamily = mono ? 'var(--mono)' : 'var(--font)';
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.opacity = clamp(show * 1.5);
      el.style.transform = `translate(${align === 'right' ? '-100%' : align === 'center' ? '-50%' : '0'}, -50%)`;
      return el;
    },

    /**
     * Words from a prop in an HTML element that carries the data-prop (`.say` type): laid out in
     * a box from (x, y), `w` wide, at `size` u, shrunk until it fits `lines` lines. `anchor`
     * 'top', 'middle' or 'bottom' says which edge of the text y is. Words come in the way a
     * display updates, in steps, from `at`, `gap` apart; `leave` 0…1 takes them away.
     * Returns the text's box.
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
      }
      const h = Number(el.dataset.h);
      const top = anchor === 'bottom' ? y - h : anchor === 'middle' ? y - h / 2 : y;
      el.style.left = `${x}px`; el.style.top = `${top}px`;
      el.style.display = text ? '' : 'none';
      const words = el.querySelectorAll('.word');
      words.forEach((wd, i) => {
        const p = clamp((time - at - i * gap) / 0.25);
        const q = Math.floor(p * 4 + 1e-6) / 4;
        wd.style.opacity = q;
        wd.style.transform = `translateX(${(1 - ease.out(p)) * -0.8 * u}px)`;
      });
      el.style.opacity = clamp(1 - leave);
      return { x, y: top, w, h };
    },

    /** The palette's colour at v as CSS (for words that match the picture). */
    colour: (palette, v) => paletteCss(palette, v),
  };
  return I;
}

/** A date and time stamp that runs with the clip: base 'YYYY-MM-DD HH:MM:SS' plus `time` s. */
export function clock(base, time) {
  const [d, t] = base.split(' ');
  const [Y, M, Dd] = d.split('-').map(Number);
  const [h, m, s] = t.split(':').map(Number);
  const tot = h * 3600 + m * 60 + s + Math.floor(time);
  const hh = Math.floor(tot / 3600) % 24, mm = Math.floor(tot / 60) % 60, ss = tot % 60;
  const p = v => String(v).padStart(2, '0');
  const date = lang() === 'de' ? `${p(Dd)}.${p(M)}.${Y}` : `${Y}-${p(M)}-${p(Dd)}`;
  return `${date}  ${p(hh)}:${p(mm)}:${p(ss)}`;
}
