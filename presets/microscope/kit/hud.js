/**
 * microscope: the instruments around and over the round field, drawn crisp in SVG (corner print,
 * the field's bezel with the stage's degree ring, the eyepiece graticule and pointer, the scale
 * bar, the objectives, the focus gauge, marks with leaders, count ticks, legends) and HTML (words
 * from props, so Studio can edit them). The surround is the eyepiece's dark, so the instruments
 * are warm light ink there; the graticule and the pointer lie in the eyepiece itself and are
 * dark, so they show against the light and vanish on black, as real ones do. One marker colour
 * (the scene's `accent`, amber by default) for what is singled out.
 *
 *   const I = hud(svg, words, S);   // in once()
 *   I.begin(); I.bezel('f', view); I.mark('n', {…}); …; I.end();   // in render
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
  ? { bright: 'HELLFELD', dark: 'DUNKELFELD', phase: 'PHASENKONTRAST', dic: 'INTERFERENZKONTRAST', fluo: 'FLUORESZENZ', pol: 'POLARISATION', focus: 'FOKUS', stage: 'TISCH', field: 'SEHFELD', objective: 'OBJEKTIV', lamp: 'LAMPE', iris: 'LEUCHTFELDBLENDE', count: 'GEZÄHLT', square: 'GRUPPENQUADRAT', channel: 'KANAL', dna: 'DNA', tubulin: 'MIKROTUBULI', actin: 'AKTIN', ret: 'GANGUNTERSCHIED', polars: 'POLARISATOR ⟂ ANALYSATOR', slide: 'PRÄPARAT', turn: 'DREHUNG', water: 'TEICHWASSER', stain: 'FÄRBUNG', iodine: 'JOD', none: 'UNGEFÄRBT' }
  : { bright: 'BRIGHTFIELD', dark: 'DARKFIELD', phase: 'PHASE CONTRAST', dic: 'INTERFERENCE CONTRAST', fluo: 'FLUORESCENCE', pol: 'POLARISED', focus: 'FOCUS', stage: 'STAGE', field: 'FIELD', objective: 'OBJECTIVE', lamp: 'LAMP', iris: 'FIELD IRIS', count: 'COUNTED', square: 'GROUP SQUARE', channel: 'CHANNEL', dna: 'DNA', tubulin: 'MICROTUBULES', actin: 'ACTIN', ret: 'RETARDATION', polars: 'POLARISER ⟂ ANALYSER', slide: 'SLIDE', turn: 'TURN', water: 'POND WATER', stain: 'STAIN', iodine: 'IODINE', none: 'UNSTAINED' });

/** The interference colours of crossed polars, for a legend: CSS colour at retardation D (nm). */
export function interferenceCss(D) {
  const L = [420, 460, 500, 540, 580, 620, 660];
  const C = [[0.14, 0, 0.75], [0.04, 0.12, 1], [0, 0.55, 0.55], [0.12, 1, 0.1], [0.75, 0.85, 0], [1, 0.35, 0], [0.6, 0.04, 0]];
  const s = [0, 0, 0], n = [0, 0, 0];
  L.forEach((l, i) => { const t = Math.sin(Math.PI * D / l) ** 2; for (let k = 0; k < 3; k++) { s[k] += C[i][k] * t; n[k] += C[i][k]; } });
  const enc = c => { c = Math.max(0, Math.min(1, c)); return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255); };
  const c = s.map((v, k) => v / n[k] * 2), l = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
  return `rgb(${c.map(v => enc(l + (v - l) * 1.3)).join(' ')})`;
}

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
  // a line with a dark keyline under it, so it reads over the light field too
  const keyPath = (parent, w, cls = 'ln') => {
    const g = mk('g', {}, parent);
    const a = mk('path', { class: 'under', 'stroke-width': w * 3.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const b = mk('path', { class: cls, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    return { g, a, b, d: d => { a.setAttribute('d', d); b.setAttribute('d', d); } };
  };
  const text = (parent, size, { weight = 400, anchor = 'start', cls = 'tx' } = {}) => mk('text', { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, class: cls, 'stroke-width': size * 0.28 }, parent);
  // a clip to a view's field
  const clipOf = (id, v) => {
    const it = get(`clip-${id}`, () => {
      const cp = mk('clipPath', { id: `clip-${id}` }, defs);
      return { g: cp, c: mk('circle', {}, cp), r: mk('rect', {}, cp) };
    });
    if (v.rect) { set(it.r, { x: v.rect[0], y: v.rect[1], width: v.rect[2], height: v.rect[3] }); set(it.c, { r: 0 }); }
    else { set(it.c, { cx: v.circle[0], cy: v.circle[1], r: v.circle[2] }); set(it.r, { width: 0, height: 0 }); }
    return `url(#clip-${id})`;
  };

  const I = {
    W, H, u, lw,
    begin() { touched = new Set(); },
    end() { for (const [id, it] of items) if (!touched.has(id)) it.g.style.display = 'none'; },

    /** Corner angles and a line of small print in each corner. Returns the margin. */
    frame({ tl = '', tr = '', bl = '', br = '', show = 1, m = (F.tall ? 4.6 : 3.4) * u } = {}) {
      const it = get('frame', () => {
        const g = mk('g', {}, svg);
        return { g, p: mk('path', { class: 'ln', 'stroke-width': lw, fill: 'none' }, g), tl: text(g, 1.4 * u), tr: text(g, 1.4 * u, { anchor: 'end' }), bl: text(g, 1.4 * u), br: text(g, 1.4 * u, { anchor: 'end' }) };
      });
      const a = 2.0 * u * out(clamp(show));
      it.g.setAttribute('opacity', clamp(show * 2));
      it.p.setAttribute('d', `M${m},${m + a}V${m}H${m + a}M${W - m - a},${m}H${W - m}V${m + a}M${m},${H - m - a}V${H - m}H${m + a}M${W - m - a},${H - m}H${W - m}V${H - m - a}`);
      const tx = m + 3.0 * u, ty = m + 1.5 * u, by = H - m - 0.1 * u;
      for (const [k, s, x, y] of [['tl', tl, tx, ty], ['tr', tr, W - tx, ty], ['bl', bl, tx, by], ['br', br, W - tx, by]]) { it[k].textContent = s; set(it[k], { x, y }); }
      return m;
    },

    /**
     * The ring round the field. With `degrees` the stage's degree scale turning with `turn`
     * (radians), labelled every 90°.
     */
    bezel(id, v, { show = 1, degrees = false, turn = 0 } = {}) {
      const it = get(`bez-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, c: mk('path', { class: 'ln faint', 'stroke-width': lw, fill: 'none' }, g), t: mk('path', { class: 'ln dim', 'stroke-width': lw, fill: 'none' }, g), labels: [0, 1, 2, 3].map(() => text(g, 1.15 * u, { anchor: 'middle', cls: 'tx dim' })) };
      });
      it.g.setAttribute('opacity', clamp(show));
      if (v.rect) {
        const [x, y, w, h] = v.rect, m = 0.9 * u;
        it.c.setAttribute('d', `M${x - m},${y - m}h${w + 2 * m}v${h + 2 * m}h${-w - 2 * m}Z`); it.t.setAttribute('d', ''); it.labels.forEach(l => { l.textContent = ''; });
        return;
      }
      const [cx, cy, r] = v.circle, R = r + 1.0 * u;
      it.c.setAttribute('d', `M${cx + R},${cy}A${R},${R} 0 1 1 ${cx - R},${cy}A${R},${R} 0 1 1 ${cx + R},${cy}`);
      let d = '';
      if (degrees) {
        for (let k = 0; k < 72; k++) {
          const a = turn + k * Math.PI / 36, l = (k % 18 === 0 ? 1.6 : k % 2 === 0 ? 0.9 : 0.5) * u, c = Math.cos(a), s = Math.sin(a);
          d += `M${cx + c * (R + 0.4 * u)},${cy + s * (R + 0.4 * u)}l${c * l},${s * l}`;
        }
        it.labels.forEach((l, k) => {
          const a = turn + k * Math.PI / 2 - Math.PI / 2, rr = R + 3.4 * u;
          l.textContent = `${k * 90}°`; set(l, { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr + 0.45 * u });
        });
      } else it.labels.forEach(l => { l.textContent = ''; });
      it.t.setAttribute('d', d);
    },

    /**
     * The eyepiece graticule: a scale of `div` divisions across the middle of the field,
     * numbered every ten, turned by `turn`. Dark, because it lies in the eyepiece.
     */
    graticule(id, v, { show = 1, turn = 0, div = 100, span = 0.72, offset = 0 } = {}) {
      const it = get(`grat-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, p: mk('path', { class: 'ret', 'stroke-width': lw * 0.9, fill: 'none' }, g), labels: Array.from({ length: 11 }, () => text(g, 1.15 * u, { anchor: 'middle', cls: 'tx ret' })) };
      });
      it.g.setAttribute('opacity', clamp(show));
      it.g.setAttribute('clip-path', clipOf(`g${id}`, v));
      const [cx, cy, r] = v.circle, L = 2 * r * span, c = Math.cos(turn), s = Math.sin(turn);
      const P = (x, y) => [cx + c * x - s * (y + offset), cy + s * x + c * (y + offset)];
      const a = P(-L / 2, 0), b = P(L / 2, 0);
      let d = `M${a[0]},${a[1]}L${b[0]},${b[1]}`;
      for (let k = 0; k <= div; k++) {
        const x = -L / 2 + k * L / div, l = (k % 10 === 0 ? 1.7 : k % 5 === 0 ? 1.15 : 0.65) * u;
        const p0 = P(x, 0), p1 = P(x, -l);
        d += `M${p0[0]},${p0[1]}L${p1[0]},${p1[1]}`;
      }
      it.p.setAttribute('d', d);
      it.labels.forEach((t, k) => {
        const p = P(-L / 2 + k * L / 10, -2.6 * u);
        t.textContent = `${k}`; set(t, { x: p[0], y: p[1] + 0.4 * u, transform: `rotate(${turn * 180 / Math.PI} ${p[0]} ${p[1]})` });
      });
    },

    /** The eyepiece pointer: a dark needle from the field's edge at `angle`, its tip at `tip` (px). */
    pointer(id, v, { tip, angle = -2.4, show = 1 } = {}) {
      const it = get(`ptr-${id}`, () => { const g = mk('g', {}, svg); return { g, p: mk('path', { class: 'needle' }, g) }; });
      it.g.setAttribute('opacity', clamp(show));
      it.g.setAttribute('clip-path', clipOf(`p${id}`, v));
      const [cx, cy, r] = v.circle, e = [cx + Math.cos(angle) * r * 1.05, cy + Math.sin(angle) * r * 1.05];
      const k = clamp(show * 1.4);
      const tp = [e[0] + (tip[0] - e[0]) * out(k), e[1] + (tip[1] - e[1]) * out(k)];
      const dx = tp[0] - e[0], dy = tp[1] - e[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = 0.55 * u;
      it.p.setAttribute('d', `M${e[0] + nx * w},${e[1] + ny * w}L${tp[0]},${tp[1]}L${e[0] - nx * w},${e[1] - ny * w}Z`);
    },

    /** A scale bar `um` long at `px` per µm, its length over it. Returns its box. */
    scale(id, { x, y, px, um = 50, show = 1, anchor = 'start' } = {}) {
      const it = get(`scale-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, p: mk('path', { class: 'ln br', 'stroke-width': lw * 1.2, fill: 'none' }, g), f: mk('rect', { class: 'fill' }, g), t: text(g, 1.35 * u, { cls: 'tx br' }) };
      });
      const w = um * px, x0 = anchor === 'end' ? x - w : x;
      it.g.setAttribute('opacity', clamp(show));
      it.p.setAttribute('d', `M${x0},${y - 0.7 * u}V${y}H${x0 + w}V${y - 0.7 * u}`);
      set(it.f, { x: x0, y: y - 0.32 * u, width: w / 2, height: 0.32 * u });
      it.t.textContent = `${um} µm`; set(it.t, { x: x0, y: y - 1.3 * u });
      return { x: x0, y: y - 2.6 * u, w: Math.max(w, 5 * u), h: 2.6 * u };
    },

    /**
     * The objectives on their turret: `mags` [4, 10, 40, 100], the one in use `active` (a
     * fraction while the turret turns), in a row from (x, y). Returns its box.
     */
    turret(id, { x, y, mags = [4, 10, 40, 100], active = 2, show = 1, anchor = 'start' } = {}) {
      const it = get(`tur-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, rings: mags.map(() => mk('circle', { class: 'ln dim', 'stroke-width': lw, fill: 'none' }, g)), t: mags.map(() => text(g, 1.15 * u, { anchor: 'middle', cls: 'tx dim' })), cur: mk('circle', { class: 'ln mark', 'stroke-width': lw * 1.8, fill: 'none' }, g) };
      });
      it.g.setAttribute('opacity', clamp(show));
      const r = 1.9 * u, gap = 4.8 * u, w = (mags.length - 1) * gap + 2 * r, x0 = (anchor === 'end' ? x - w : x) + r;
      mags.forEach((m, i) => {
        const cx = x0 + i * gap, on = 1 - clamp(Math.abs(active - i));
        set(it.rings[i], { cx, cy: y, r, class: on > 0.5 ? 'ln br' : 'ln dim' });
        it.t[i].textContent = `${m}×`; set(it.t[i], { x: cx, y: y + 0.42 * u, class: on > 0.5 ? 'tx br' : 'tx dim' });
      });
      set(it.cur, { cx: x0 + active * gap, cy: y, r: r + 0.55 * u });
      return { x: x0 - r, y: y - r, w, h: 2 * r };
    },

    /** The fine focus: a vertical gauge from (x, y) `h` px long over `range` µm, its pointer at `z`. */
    focus(id, { x, y, h, z = 0, range = [-20, 20], show = 1, label = '' } = {}) {
      const it = get(`foc-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, p: mk('path', { class: 'ln dim', 'stroke-width': lw, fill: 'none' }, g), m: mk('path', { class: 'fill mark' }, g), t: text(g, 1.3 * u, { cls: 'tx br' }), l: text(g, 1.15 * u, { cls: 'tx dim' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      let d = `M${x},${y}V${y + h}`;
      const n = 20;
      for (let k = 0; k <= n; k++) { const yy = y + k * h / n, l = (k % 5 === 0 ? 1.1 : 0.55) * u; d += `M${x},${yy}h${-l}`; }
      it.p.setAttribute('d', d);
      const f = clamp((z - range[0]) / (range[1] - range[0])), yy = y + h - f * h;
      it.m.setAttribute('d', `M${x + 0.4 * u},${yy}l${1.2 * u},${-0.7 * u}v${1.4 * u}Z`);
      it.t.textContent = `${num(z, 1)} µm`; set(it.t, { x: x + 2.2 * u, y: yy + 0.45 * u });
      it.l.textContent = label; set(it.l, { x: x - 1.1 * u, y: y - 1.2 * u });
    },

    /**
     * A mark on the specimen: a ring round (x, y) of radius `r`, a leader to `to` and a label
     * there (`label` in capitals, `sub` under it). `side` 'left' | 'right' sets the text's side;
   * `leader` false when something else (the pointer) already leads there.
     */
    mark(id, { x, y, r, to, label = '', sub = '', show = 1, side = 'right', leader = true } = {}) {
      const it = get(`mk-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, c: keyPath(g, lw * 1.5, 'ln mark'), l: keyPath(g, lw * 1.2, 'ln mark'), dot: mk('circle', { class: 'fill mark' }, g), t: text(g, 1.55 * u, { weight: 700, cls: 'tx br caps' }), s: text(g, 1.3 * u, { cls: 'tx mk' }) };
      });
      const p = clamp(show), e = out(clamp(p * 1.6));
      it.g.setAttribute('opacity', clamp(p * 3));
      const rr = r * (1.25 - 0.25 * e);
      it.c.d(`M${x + rr},${y}A${rr},${rr} 0 1 1 ${x - rr},${y}A${rr},${rr} 0 1 1 ${x + rr},${y}`);
      const dx = to[0] - x, dy = to[1] - y, L = Math.hypot(dx, dy) || 1, s0 = [x + dx / L * rr, y + dy / L * rr];
      const k = clamp(p * 2 - 0.4), end = [s0[0] + (to[0] - s0[0]) * out(k), s0[1] + (to[1] - s0[1]) * out(k)];
      it.l.d(leader && L > rr + u ? `M${s0[0]},${s0[1]}L${end[0]},${end[1]}` : '');
      set(it.dot, { cx: end[0], cy: end[1], r: leader ? 0.45 * u * clamp(k * 3) : 0 });
      const right = side !== 'left', tx = to[0] + (right ? 1.4 : -1.4) * u, a = right ? 'start' : 'end';
      it.t.textContent = label; set(it.t, { x: tx, y: to[1] + 0.5 * u, 'text-anchor': a, opacity: clamp(p * 2 - 0.9) });
      it.s.textContent = sub; set(it.s, { x: tx, y: to[1] + 2.5 * u, 'text-anchor': a, opacity: clamp(p * 2 - 1.1) });
      const tw = Math.max(label.length * 1.55 * 0.68, sub.length * 1.3 * 0.62) * u;
      return { x: right ? tx : tx - tw, y: to[1] - 1.2 * u, w: tw, h: (sub ? 4.2 : 2.0) * u };
    },

    /** A counted thing: a small marker dot with a dark ring. */
    tick(id, { x, y, show = 1, r = 0.55 } = {}) {
      const it = get(`tk-${id}`, () => {
        const g = mk('g', {}, svg);
        return { g, o: mk('circle', { class: 'under', fill: 'none', 'stroke-width': lw * 2 }, g), c: mk('circle', { class: 'fill mark' }, g) };
      });
      const p = clamp(show), rr = r * u * (0.4 + 0.6 * out(clamp(p * 2)));
      it.g.setAttribute('opacity', clamp(p * 3));
      set(it.o, { cx: x, cy: y, r: rr + lw }); set(it.c, { cx: x, cy: y, r: rr });
    },

    /** Any path (`d` in px), optionally kept to a view's field. */
    path(id, d, { show = 1, cls = 'ln mark', width = 1.2, dash = null, keyline = true, clip = null } = {}) {
      const it = get(`path-${id}`, () => { const g = mk('g', {}, svg); return { g, k: keyPath(g, lw * width, cls) }; });
      it.g.setAttribute('opacity', clamp(show));
      it.k.d(d);
      set(it.k.b, { class: cls, 'stroke-width': lw * width });
      it.k.a.style.display = keyline ? '' : 'none';
      if (dash) it.k.b.setAttribute('stroke-dasharray', dash); else it.k.b.removeAttribute('stroke-dasharray');
      if (clip) it.g.setAttribute('clip-path', clipOf(`x${id}`, clip)); else it.g.removeAttribute('clip-path');
    },

    /** Swatches with names, one under another from (x, y): `items` [[css colour, name], …]. Returns its box. */
    legend(id, { x, y, items: list = [], show = 1, title = '', anchor = 'start' } = {}) {
      const it = get(`leg-${id}`, () => { const g = mk('g', {}, svg); return { g, title: text(g, 1.2 * u, { cls: 'tx dim' }), rows: [] }; });
      it.g.setAttribute('opacity', clamp(show));
      const right = anchor === 'end';
      it.title.textContent = title; set(it.title, { x, y, 'text-anchor': right ? 'end' : 'start' });
      list.forEach(([c, name], i) => {
        if (!it.rows[i]) it.rows[i] = { s: mk('rect', { rx: 0.25 * u }, it.g), t: text(it.g, 1.35 * u, { cls: 'tx br' }) };
        const yy = y + (title ? 2.4 : 0) * u + i * 2.4 * u, row = it.rows[i];
        set(row.s, { x: right ? x - 1.4 * u : x, y: yy - 1.1 * u, width: 1.4 * u, height: 1.4 * u, fill: c });
        row.t.textContent = name; set(row.t, { x: right ? x - 2.3 * u : x + 2.3 * u, y: yy, 'text-anchor': right ? 'end' : 'start' });
        row.s.style.display = row.t.style.display = '';
      });
      for (let i = list.length; i < it.rows.length; i++) it.rows[i].s.style.display = it.rows[i].t.style.display = 'none';
      return { x: right ? x - 14 * u : x, y: y - 1.4 * u, w: 14 * u, h: ((title ? 2.4 : 0) + list.length * 2.4) * u };
    },

    /** The interference colours from 0 to `max` nm as a bar (x, y, w, h), ticked every `step` nm. */
    chart(id, { x, y, w, h, max = 1700, step = 500, show = 1, title = '' } = {}) {
      const it = get(`chart-${id}`, () => {
        const g = mk('g', {}, svg);
        const grad = mk('linearGradient', { id: `ml-${id}` }, defs);
        for (let k = 0; k <= 48; k++) mk('stop', { offset: k / 48, 'stop-color': interferenceCss(k / 48 * max) }, grad);
        return { g, r: mk('rect', { fill: `url(#ml-${id})` }, g), p: mk('path', { class: 'ln dim', 'stroke-width': lw, fill: 'none' }, g), labels: [], title: text(g, 1.2 * u, { cls: 'tx dim' }) };
      });
      it.g.setAttribute('opacity', clamp(show));
      set(it.r, { x, y, width: w, height: h });
      let d = '';
      const n = Math.floor(max / step);
      for (let k = 0; k <= n; k++) {
        const xx = x + k * step / max * w;
        d += `M${xx},${y + h}v${0.8 * u}`;
        if (!it.labels[k]) it.labels[k] = text(it.g, 1.1 * u, { anchor: 'middle', cls: 'tx dim' });
        it.labels[k].textContent = `${k * step}`; set(it.labels[k], { x: xx, y: y + h + 2.3 * u });
      }
      it.p.setAttribute('d', d);
      it.title.textContent = title; set(it.title, { x, y: y - 1.0 * u });
      return { x, y: y - 2.2 * u, w, h: h + 4.8 * u };
    },

    /** A small text in the SVG layer. */
    note(id, { x, y, text: str = '', size = 1.35, anchor = 'start', show = 1, cls = 'tx', weight = 400 } = {}) {
      const it = get(`note-${id}`, () => { const g = mk('g', {}, svg); return { g, t: text(g, size * u, { anchor, weight, cls }) }; });
      it.t.textContent = str;
      set(it.t, { x, y, opacity: clamp(show), 'text-anchor': anchor, 'font-size': size * u, class: cls, 'font-weight': weight, 'stroke-width': size * u * 0.28 });
      const w = str.length * 0.62 * size * u;
      return { x: anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, y: y - size * u, w, h: size * u * 1.3 };
    },

    /**
     * Words that fit: sets `text` (with *emphasis*) into `el` at most `w` px wide and `lines`
     * lines, shrinking from `size` (in u) down to `min`, then brings the words in one by one from
     * `at` seconds, out of a slight blur. `anchor` 'top' | 'middle' | 'bottom' for `y`.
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
        wd.style.opacity = p;
        wd.style.filter = p < 1 ? `blur(${((1 - p) * 0.5 * u).toFixed(2)}px)` : '';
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
