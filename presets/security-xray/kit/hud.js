/**
 * security-xray: the operator's instruments over the picture, drawn crisp in SVG (corner marks
 * and small print, the detector line with its ticks, the scale, the material key's axes,
 * selection brackets, the loupe's ring, the profile plot, item counts) and HTML (words from
 * props, so Studio can edit them). The picture is light, so the instruments are dark: ink
 * hairlines with a white keyline under them, readings in JetBrains Mono, labels in Jost
 * capitals, and one marker colour (the scene's `accent`, magenta by default) for what the
 * operator singles out.
 *
 *   const I = hud(svg, words, S);   // in once()
 *   I.begin(); I.frame({…}); I.bracket('laptop', {…}); …; I.end();   // in render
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
  ? { xray: 'RÖNTGEN', lane: 'SPUR', belt: 'BAND', image: 'BILD', energies: 'ZWEI ENERGIEN', organic: 'ORGANISCH', mixed: 'GEMISCHT', metal: 'METALL', opaque: 'UNDURCHDRINGLICH', thin: 'WENIG', thick: 'VIEL', material: 'MATERIAL', amount: 'MENGE', items: 'GEGENSTÄNDE', colour: 'FARBE', grey: 'GRAU', negative: 'NEGATIV', loupe: 'LUPE', profile: 'PROFIL', low: 'NIEDRIGE ENERGIE', high: 'HOHE ENERGIE', through: 'DURCHLASS', outside: 'AUSSEN', inside: 'INNEN', view: 'ANSICHT', turn: 'DREHUNG', stop: 'STOPP', run: 'LÄUFT', zeff: 'Z', found: 'ERKANNT', top: 'VON OBEN', side: 'VON DER SEITE', glass: 'GLAS', water: 'WASSER', zinc: 'ZINK', ct: 'CT · 3D', slices: 'SCHICHTEN' }
  : { xray: 'X-RAY', lane: 'LANE', belt: 'BELT', image: 'IMAGE', energies: 'DUAL ENERGY', organic: 'ORGANIC', mixed: 'MIXED', metal: 'METAL', opaque: 'OPAQUE', thin: 'LITTLE', thick: 'MUCH', material: 'MATERIAL', amount: 'AMOUNT', items: 'ITEMS', colour: 'COLOUR', grey: 'GREY', negative: 'NEGATIVE', loupe: 'LOUPE', profile: 'PROFILE', low: 'LOW ENERGY', high: 'HIGH ENERGY', through: 'TRANSMITTED', outside: 'OUTSIDE', inside: 'INSIDE', view: 'VIEW', turn: 'ROTATION', stop: 'STOP', run: 'RUNNING', zeff: 'Z', found: 'FOUND', top: 'TOP VIEW', side: 'SIDE VIEW', glass: 'GLASS', water: 'WATER', zinc: 'ZINC', ct: 'CT · 3D', slices: 'SLICES' });

/**
 * The instruments for one scene. `svg` is an <svg class="hud">, `words` the HTML layer, S the
 * stage (for its size and units).
 */
export function hud(svg, words, S) {
  const { W, H, u, F } = S;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const lw = Math.max(1, u * 0.12);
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
  // a hairline with a light keyline under it, so it reads over dark and coloured parts
  const keyPath = (parent, w, cls = 'ln') => {
    const g = mk('g', {}, parent);
    const a = mk('path', { class: 'under', 'stroke-width': w * 3.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const b = mk('path', { class: cls, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    return { g, a, b, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); } };
  };
  const text = (parent, size, { weight = 400, anchor = 'start', cls = 'tx' } = {}) => mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, class: cls, 'stroke-width': size * 0.3 }, parent);

  const I = {
    W, H, u, lw,
    begin() { touched = new Set(); },
    end() { for (const [id, it] of items) if (!touched.has(id)) it.g.style.display = 'none'; },

    /**
     * The monitor's frame: corner angles and a line of small print in each corner. `tl`, `tr`,
     * `bl`, `br` strings; `m` the margin in px. Returns the margin.
     */
    frame({ tl = '', tr = '', bl = '', br = '', show = 1, m = (F.tall ? 4.6 : 3.4) * u, dark = {} } = {}) {
      const it = get('frame', () => {
        const g = mk('g', {}, svg);
        const c = {};
        for (const k of ['tl', 'tr', 'bl', 'br']) c[k] = keyPath(g, lw);
        return { g, c, tl: text(g, 1.45 * u), tr: text(g, 1.45 * u, { anchor: 'end' }), bl: text(g, 1.45 * u), br: text(g, 1.45 * u, { anchor: 'end' }) };
      });
      const p = out(clamp(show)), a = 2.0 * u * p;
      it.g.setAttribute('opacity', clamp(show * 2));
      const d = {
        tl: `M${m},${m + a}V${m}H${m + a}`, tr: `M${W - m - a},${m}H${W - m}V${m + a}`,
        bl: `M${m},${H - m - a}V${H - m}H${m + a}`, br: `M${W - m - a},${H - m}H${W - m}V${H - m - a}`,
      };
      const ty = m + 0.5 * u, by = H - m - 0.1 * u, tx = m + 3.0 * u;
      const at = { tl: [tx, ty + 1.0 * u], tr: [W - tx, ty + 1.0 * u], bl: [tx, by], br: [W - tx, by] };
      const str = { tl, tr, bl, br };
      for (const k of ['tl', 'tr', 'bl', 'br']) {
        const dk = !!dark[k];
        it.c[k].d(d[k]);
        it.c[k].a.setAttribute('class', dk ? 'under dk' : 'under');
        it.c[k].b.setAttribute('class', dk ? 'ln lt' : 'ln');
        it[k].textContent = str[k];
        set(it[k], { x: at[k][0], y: at[k][1], class: dk ? 'tx lt' : 'tx' });
      }
      return m;
    },

    /**
     * The detector line where the beam crosses the belt: the edge of the picture, with a tick
     * every `step` cm along it. `a`, `b` the line's ends in px, `pxPerCm`.
     */
    detector(id, { a, b, pxPerCm, step = 5, show = 1, side = 1 } = {}) {
      const it = get(`det-${id}`, () => { const g = mk('g', {}, svg); return { g, t: mk('path', { class: 'ln lt', 'stroke-width': lw, fill: 'none' }, g), labels: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy * side, ny = ux * side;
      // the frame's corner rows of small print stay clear of ticks
      const m = (F.tall ? 4.6 : 3.4) * u, lo = m + 2.6 * u, hi = H - m - 2.6 * u;
      let d = '', k = 0;
      for (let s = 0; s <= L; s += step * pxPerCm) {
        const big = k % 2 === 0, len = (big ? 1.4 : 0.8) * u;
        const x = a[0] + ux * s, y = a[1] + uy * s, free = y > lo && y < hi;
        if (free) d += `M${x + nx * 0.4 * u},${y + ny * 0.4 * u}l${nx * len},${ny * len}`;
        if (big) {
          if (!it.labels[k / 2]) it.labels[k / 2] = text(it.g, 1.15 * u, { cls: 'tx lt', anchor: 'middle' });
          const t = it.labels[k / 2]; t.textContent = free ? `${k * step}` : '';
          set(t, { x: x + nx * 3.0 * u, y: y + ny * 3.0 * u + 0.4 * u });
        }
        k++;
      }
      for (let i = Math.ceil(k / 2); i < it.labels.length; i++) it.labels[i].textContent = '';
      it.t.setAttribute('d', d);
    },

    /** A scale bar: `cm` long at `pxPerCm`, with its length written over it. */
    scale(id, { x, y, pxPerCm, cm = 10, show = 1 } = {}) {
      const it = get(`scale-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, p: keyPath(g, lw * 1.2, 'ln br'), fill: mk('rect', { class: 'fill' }, g), t: text(g, 1.35 * u) };
      });
      const w = cm * pxPerCm;
      it.g.setAttribute('opacity', clamp(show));
      it.p.d(`M${x},${y - 0.7 * u}V${y}H${x + w}V${y - 0.7 * u}M${x + w / 2},${y}v${-0.45 * u}`);
      set(it.fill, { x, y: y - 0.3 * u, width: w / 2, height: 0.3 * u });
      it.t.textContent = `${cm} cm`; set(it.t, { x, y: y - 1.3 * u });
      return { x, y: y - 2.6 * u, w, h: 2.6 * u };
    },

    /**
     * The axes of the material key (the shader paints the key itself in `rect`): what the two
     * energies say across, how much there is down. Returns its box.
     */
    key(id, { rect, show = 1, words: Wd } = {}) {
      const it = get(`key-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, box: keyPath(g, lw * 0.9, 'ln br'), ticks: mk('path', { class: 'ln', 'stroke-width': lw * 0.8, fill: 'none' }, g), title: text(g, 1.3 * u, { cls: 'tx br caps', weight: 500 }), a: text(g, 0.95 * u, { anchor: 'middle' }), b: text(g, 0.95 * u, { anchor: 'middle' }), c: text(g, 0.95 * u, { anchor: 'middle' }), lo: text(g, 0.95 * u, { anchor: 'end' }), hi: text(g, 0.95 * u, { anchor: 'end' }) };
      });
      const [x, y, w, h] = rect;
      it.g.setAttribute('opacity', clamp(show));
      it.box.d(`M${x},${y}h${w}v${h}h${-w}Z`);
      const q = R => x + (R - 1.2) / 3.0 * w;
      it.ticks.setAttribute('d', `M${q(1.81)},${y + h}v${0.7 * u}M${q(3.2)},${y + h}v${0.7 * u}`);
      it.title.textContent = `${Wd.material} × ${Wd.amount}`; set(it.title, { x, y: y - 1.0 * u });
      const ly = y + h + 2.0 * u;
      it.a.textContent = Wd.organic; set(it.a, { x: (x + q(1.81)) / 2, y: ly });
      it.b.textContent = Wd.mixed; set(it.b, { x: (q(1.81) + q(3.2)) / 2, y: ly });
      it.c.textContent = Wd.metal; set(it.c, { x: (q(3.2) + x + w) / 2, y: ly });
      it.lo.textContent = Wd.thin; set(it.lo, { x: x - 0.7 * u, y: y + 1.0 * u });
      it.hi.textContent = Wd.thick; set(it.hi, { x: x - 0.7 * u, y: y + h });
      return { x: x - 6 * u, y: y - 2.4 * u, w: w + 6 * u, h: h + 4.8 * u };
    },

    /**
     * Brackets around a box on screen (an item), closing in as `show` grows, with a tag: a
     * label in capitals and a reading. `colour` 'mark' or 'br'. Returns the tag's box.
     */
    bracket(id, { box, label = '', sub = '', show = 1, colour = 'mark', pad = 1.0 * u, tag = 'top', size = 1.5 } = {}) {
      const it = get(`br-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, c: keyPath(g, lw * 1.5, `ln ${colour}`), lab: text(g, size * u, { weight: 500, cls: 'tx br caps' }), sub: text(g, 1.4 * u, { cls: 'tx', weight: 700 }), chip: mk('rect', { class: `fill ${colour}` }, g) };
      });
      const p = clamp(show), e = out(clamp(p * 1.5));
      it.g.setAttribute('opacity', clamp(p * 3));
      it.c.b.setAttribute('class', `ln ${colour}`);
      const g = (1 - e) * 3 * u;
      const x0 = box.x - pad - g, y0 = box.y - pad - g, x1 = box.x + box.w + pad + g, y1 = box.y + box.h + pad + g;
      const a = Math.min(2.2 * u, (x1 - x0) * 0.3, (y1 - y0) * 0.3);
      it.c.d(`M${x0},${y0 + a}V${y0}H${x0 + a}M${x1 - a},${y0}H${x1}V${y0 + a}M${x0},${y1 - a}V${y1}H${x0 + a}M${x1 - a},${y1}H${x1}V${y1 - a}`);
      const below = tag === 'bottom' || y0 < 6 * u;
      const tx = x0, ty = below ? y1 + 2.4 * u : y0 - (sub ? 3.0 : 1.0) * u;
      set(it.chip, { x: tx, y: ty - 1.15 * u, width: 0.9 * u, height: 0.9 * u, opacity: clamp(p * 2 - 0.4) });
      it.lab.textContent = label; set(it.lab, { x: tx + 1.6 * u, y: ty, opacity: clamp(p * 2 - 0.6) });
      it.sub.textContent = sub; set(it.sub, { x: tx + 1.6 * u, y: ty + 2.0 * u, opacity: clamp(p * 2 - 0.9) });
      const tw = Math.max(label.length * size * 0.74, sub.length * 1.4 * 0.62) * u + 1.6 * u;
      return { x: tx, y: ty - 1.6 * u, w: tw, h: (sub ? 4.0 : 2.0) * u, bx: x0, by: y0, bw: x1 - x0, bh: y1 - y0 };
    },

    /**
     * The loupe's ring: a circle with ticks and its zoom. With `from` (the point it magnifies,
     * in px) a small ring marks that spot and a line joins the two, so the loupe can sit beside
     * what it shows.
     */
    loupe(id, { x, y, r, zoom = 3, show = 1, from = null } = {}) {
      const it = get(`loupe-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, c: keyPath(g, lw * 1.6, 'ln br'), s: keyPath(g, lw * 1.3, 'ln mark'), t: text(g, 1.35 * u, { weight: 700, cls: 'tx br' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      let d = `M${x + r},${y}A${r},${r} 0 1 1 ${x - r},${y}A${r},${r} 0 1 1 ${x + r},${y}`;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); d += `M${x + c * r},${y + s * r}l${-c * 1.1 * u},${-s * 1.1 * u}`; }
      it.c.d(d);
      let e = '';
      if (from) {
        const rs = r / zoom, dx = x - from[0], dy = y - from[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        e = `M${from[0] + rs},${from[1]}A${rs},${rs} 0 1 1 ${from[0] - rs},${from[1]}A${rs},${rs} 0 1 1 ${from[0] + rs},${from[1]}`;
        if (L > r + rs + u) e += `M${from[0] + ux * rs},${from[1] + uy * rs}L${x - ux * r},${y - uy * r}`;
      }
      it.s.d(e);
      it.t.textContent = `×${zoom}`; set(it.t, { x: x + r * 0.72 + 0.6 * u, y: y + r * 0.72 + 1.6 * u });
    },

    /** A line on the picture, dashed (where a profile is taken), with its ends. */
    cut(id, { a, b, show = 1, colour = 'mark', label = '' } = {}) {
      const it = get(`cut-${id}`, () => {
        const g = mk('g', {}, svg);
        const k = keyPath(g, lw * 1.3, `ln ${colour}`);
        k.b.setAttribute('stroke-dasharray', `${1.0 * u} ${0.6 * u}`);
        return { g, k, ends: mk('path', { class: `ln ${colour}`, 'stroke-width': lw * 1.5, fill: 'none' }, g), t: text(g, 1.3 * u, { weight: 700, cls: 'tx br' }) };
      });
      const p = clamp(show);
      it.g.setAttribute('opacity', clamp(p * 3));
      const e = [a[0] + (b[0] - a[0]) * out(p), a[1] + (b[1] - a[1]) * out(p)];
      it.k.d(`M${a}L${e}`);
      it.ends.setAttribute('d', `M${a[0]},${a[1] - 0.9 * u}v${1.8 * u}M${e[0]},${e[1] - 0.9 * u}v${1.8 * u}`);
      it.t.textContent = label; set(it.t, { x: a[0], y: a[1] - 1.5 * u });
    },

    /**
     * A plot of what came through along a line: two curves, low and high energy (0–1), in a
     * framed box. `data` [[low, high], …] as attenuation sums; `rect` [x, y, w, h].
     */
    profile(id, { rect, data = [], show = 1, title = '', words: Wd, reveal = 1 } = {}) {
      const it = get(`prof-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, plate: mk('rect', { class: 'plate' }, g), box: mk('path', { class: 'ln br', 'stroke-width': lw * 0.9, fill: 'none' }, g), grid: mk('path', { class: 'ln faint', 'stroke-width': lw * 0.7, fill: 'none' }, g), lo: mk('path', { class: 'ln mark', 'stroke-width': lw * 1.5, fill: 'none', 'stroke-linejoin': 'round' }, g), hi: mk('path', { class: 'ln br', 'stroke-width': lw * 1.5, fill: 'none', 'stroke-linejoin': 'round' }, g), title: text(g, 1.3 * u, { cls: 'tx br caps', weight: 500 }), la: text(g, 1.1 * u, { cls: 'tx mk', weight: 700 }), lb: text(g, 1.1 * u, { cls: 'tx br', weight: 700 }), y1: text(g, 1.05 * u, { anchor: 'end' }), y0: text(g, 1.05 * u, { anchor: 'end' }) };
      });
      const [x, y, w, h] = rect;
      it.g.setAttribute('opacity', clamp(show));
      set(it.plate, { x: x - 1.2 * u, y: y - 3.2 * u, width: w + 2.4 * u, height: h + 6.6 * u, rx: 0.3 * u });
      it.box.setAttribute('d', `M${x},${y}V${y + h}H${x + w}`);
      it.grid.setAttribute('d', `M${x},${y}H${x + w}M${x},${y + h / 2}H${x + w}`);
      const n = Math.max(2, Math.round(data.length * clamp(reveal)));
      const path = (k, gain) => data.slice(0, n).map((d, i) => `${i ? 'L' : 'M'}${(x + i / (data.length - 1) * w).toFixed(1)},${(y + h - Math.exp(-d[k] * gain) * h).toFixed(1)}`).join('');
      it.lo.setAttribute('d', data.length ? path(0, 0.55) : '');
      it.hi.setAttribute('d', data.length ? path(1, 0.9) : '');
      it.title.textContent = title || `${Wd.profile} · ${Wd.through}`; set(it.title, { x, y: y - 1.0 * u });
      it.la.textContent = Wd.low; set(it.la, { x, y: y + h + 2.2 * u });
      it.lb.textContent = Wd.high; set(it.lb, { x: x + w, y: y + h + 2.2 * u, 'text-anchor': 'end' });
      it.y1.textContent = '100 %'; set(it.y1, { x: x - 0.6 * u, y: y + 0.4 * u });
      it.y0.textContent = '0'; set(it.y0, { x: x - 0.6 * u, y: y + h });
      return { x: x - 6 * u, y: y - 3.2 * u, w: w + 7.2 * u, h: h + 6.6 * u };
    },

    /** A numbered tag on an item (for counting): a small disc with its number. */
    count(id, { x, y, n, show = 1, colour = 'mark' } = {}) {
      const it = get(`cnt-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, c: mk('circle', { class: `fill ${colour}` }, g), r: mk('circle', { class: 'under', fill: 'none', 'stroke-width': lw * 2.2 }, g), t: text(g, 1.4 * u, { weight: 700, anchor: 'middle', cls: 'tx on' }) };
      });
      const p = clamp(show), e = out(clamp(p * 1.4)), r = 1.55 * u * (0.6 + 0.4 * e);
      it.g.setAttribute('opacity', clamp(p * 3));
      set(it.c, { cx: x, cy: y, r }); set(it.r, { cx: x, cy: y, r: r + lw });
      it.t.textContent = `${n}`; set(it.t, { x, y: y + 0.5 * u });
    },

    /** The operator's sweep: a marker line from `a` to `b` with a soft band beside it, moving across. */
    sweep(id, { a, b, show = 1, band = 3 } = {}) {
      const it = get(`sweep-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, w: mk('path', { class: 'ln mark', 'stroke-width': band * u, fill: 'none', opacity: 0.14 }, g), l: mk('path', { class: 'ln mark', 'stroke-width': lw * 2.2, fill: 'none' }, g), e: mk('path', { class: 'fill mark' }, g) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const d = `M${a[0]},${a[1]}L${b[0]},${b[1]}`;
      it.w.setAttribute('d', d); it.l.setAttribute('d', d);
      const k = 0.9 * u;
      it.e.setAttribute('d', `M${a[0] - k},${a[1] - k * 1.4}h${2 * k}l${-k},${k * 1.4}ZM${b[0] - k},${b[1] + k * 1.4}h${2 * k}l${-k},${-k * 1.4}Z`);
    },

    /** Any path (`d` in px), e.g. the wire box of a turning bag; `cls` its line class. */
    path(id, d, { show = 1, cls = 'ln faint', width = 1, dash = null } = {}) {
      const it = get(`path-${id}`, () => { const g = mk('g', {}, svg); return { g, p: mk('path', { fill: 'none' }, g) }; });
      it.g.setAttribute('opacity', clamp(show));
      set(it.p, { d, class: cls, 'stroke-width': lw * width });
      if (dash) it.p.setAttribute('stroke-dasharray', dash); else it.p.removeAttribute('stroke-dasharray');
    },

    /** A plain hairline from `a` to `b` (the edge between two views), with a label over its start. */
    rule(id, { a, b, show = 1, label = '', cls = 'ln faint' } = {}) {
      const it = get(`rule-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, l: mk('path', { class: cls, 'stroke-width': lw, fill: 'none' }, g), t: text(g, 1.3 * u, { cls: 'tx br caps', weight: 500 }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      it.l.setAttribute('d', `M${a[0]},${a[1]}L${b[0]},${b[1]}`);
      it.t.textContent = label; set(it.t, { x: a[0], y: a[1] - 1.0 * u });
      return { x: a[0], y: a[1] - 2.4 * u, w: label.length * 1.05 * u, h: 2.4 * u };
    },

    /** A soft light veil under words that must stand on the picture: clear at `from`, `amt` at `to`. */
    scrim(id, { from, to, amt = 0.8, show = 1 } = {}) {
      const it = get(`scrim-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `scrim-${id}`, gradientUnits: 'userSpaceOnUse' }, defs);
        mk('stop', { offset: 0, 'stop-color': '#f4f4f1', 'stop-opacity': 0 }, grad);
        mk('stop', { offset: 0.55, 'stop-color': '#f4f4f1', 'stop-opacity': 0.6 }, grad);
        mk('stop', { offset: 1, 'stop-color': '#f4f4f1', 'stop-opacity': 1 }, grad);
        mk('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#scrim-${id})` }, g);
        return { g, grad };
      });
      it.g.setAttribute('opacity', clamp(show) * amt);
      set(it.grad, { x1: from[0], y1: from[1], x2: to[0], y2: to[1] });
    },

    /** A small text in the SVG layer. */
    note(id, { x, y, text: str = '', size = 1.4, anchor = 'start', show = 1, cls = 'tx', weight = 400 } = {}) {
      const it = get(`note-${id}`, () => { const g = mk('g', {}, svg); return { g, t: text(g, size * u, { anchor, weight, cls }) }; });
      it.t.textContent = str;
      set(it.t, { x, y, opacity: clamp(show), 'text-anchor': anchor, 'font-size': size * u, class: cls, 'font-weight': weight, 'stroke-width': size * u * 0.3 });
      const w = str.length * 0.62 * size * u;
      return { x: anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, y: y - size * u, w, h: size * u * 1.3 };
    },

    /**
     * Words that fit: sets `text` (with *emphasis*) into `el` at most `w` px wide and `lines`
     * lines, shrinking from `size` (in u) down to `min`, then types the words in one by one from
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
        const p = clamp((time - at - i * gap) / 0.16);
        wd.style.opacity = p > 0 ? 1 : 0;
        wd.style.clipPath = p < 1 ? `inset(0 ${(1 - p) * 100}% 0 0)` : '';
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
