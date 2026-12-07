// The mission wall: frame and margins, the cells and how they open, split and merge, the slate on
// every cell (its number, its name and the same running clock, so the eye can see the cells are
// in sync), the mission clock (T minus, counting through zero to T plus, the last ten seconds as
// ten bars), telemetry numbers in a monospaced face, the checklist, the source line. Motion: a
// cell opens from a line through its middle like a monitor coming on and shuts the same way; text
// types on a letter at a time behind a block cursor and holds still. Pure functions of time.
import { clamp01, splitWords, fitText, ease } from './kit.js';
import { Cells, LOOKS } from './cells.js';
import { CAMS, CAM_NAMES, camOf, altitude, speed, thrust, VEHICLE } from './launch.js';
import { clamp, mix, hash, smooth } from './m.js';

export { Cells, LOOKS, CAMS, CAM_NAMES, camOf, altitude, speed, thrust, VEHICLE };
/** A camera's number on every slate and on the map: its place in CAMS, the same in every block. */
export const camNo = cam => CAM_NAMES.indexOf(cam) + 1;

export const PAL = { ground: '#05070b', panel: '#0a0e15', line: 'rgba(206,220,255,.13)', ink: '#eef1f5', dim: '#8c95a5', amber: '#ffb000', go: '#38d98a', hold: '#ff4d3d' };

/** wide / tall / square, the vmin unit u (px), margins and the gutter between cells. */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100;
  const wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  return { W, H, u, wide, tall, square, mx: Math.round(3.2 * u), my: Math.round((tall ? 5 : 3.2) * u), gap: Math.max(4, Math.round(.75 * u)) };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);
/** The exit (0..1) of a block whose `out` prop is set. */
export const exitOf = (props, time, dur = .45) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

export function canvases(W, H, ...cs) {
  return cs.map(c => {
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    return g;
  });
}
export function text(el, value) { const v = String(value ?? ''); if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; } }
export function html(el, value) { if (el.dataset.h !== value) { el.innerHTML = value; el.dataset.h = value; } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const markup = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
export const plain = s => String(s ?? '').replace(/\*/g, '');
export function place(el, x, y, size) { el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; if (size) el.style.fontSize = `${size}px`; }
export function box(el, r) { Object.assign(el.style, { left: `${Math.round(r.x)}px`, top: `${Math.round(r.y)}px`, width: `${Math.round(r.w)}px`, height: `${Math.round(r.h)}px` }); }
/** Monospaced text with B612 Mono's left-set : , . pulled into place (as HTML). */
export const mono = s => esc(s).replace(/[:,.]/g, m => `<s class="p">${m}</s>`);
/** The same for canvas text in B612 Mono: fillText glyph by glyph, : , . pulled in as `s.p` does. */
export function monoFill(g, s, x, y) {
  const em = parseFloat(/([\d.]+)px/.exec(g.font)?.[1] ?? 10), p = ch => /[:,.]/.test(ch);
  const chars = [...String(s)], adv = ch => g.measureText(ch).width - (p(ch) ? .37 * em : 0);
  const w = chars.reduce((a, ch) => a + adv(ch), 0), align = g.textAlign;
  let px = align === 'right' || align === 'end' ? x - w : align === 'center' ? x - w / 2 : x;
  g.textAlign = 'left';
  for (const ch of chars) { g.fillText(ch, p(ch) ? px - .03 * em : px, y); px += adv(ch); }
  g.textAlign = align;
}
/** German number with a real minus. */
export const num = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
export const list = value => String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);
export const numOf = s => parseFloat(String(s ?? '').trim().replace(/\s/g, '').replace('−', '-').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
export const decimalsOf = s => { const m = String(s ?? '').match(/,(\d+)/); return m ? m[1].length : 0; };
export function actor(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
export const boxActor = (id, r) => ({ id, x: r.x, y: r.y, w: Math.max(0, r.w), h: Math.max(0, r.h) });

// ---------------------------------------------------------------- time

/** T−/T+ and the clock's digits for t seconds from zero: {sign, hms, frac, minus}. */
export function clockParts(t, { hours = true } = {}) {
  const minus = t < 0, a = Math.abs(t) + 1e-6, s = Math.floor(a), f = Math.floor((a - s) * 10);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60, p = v => String(v).padStart(2, '0');
  return { sign: minus ? 'T−' : 'T+', hms: hours ? `${p(h)}:${p(m)}:${p(ss)}` : `${p(m + h * 60)}:${p(ss)}`, frac: `.${f}`, minus };
}
export const clockString = (t, o) => { const c = clockParts(t, o); return `${c.sign}${c.hms}${c.frac}`; };
/** Parses "T-10", "-0:45", "+12", "T+00:01:05" → seconds from zero. */
export function tOf(v, fallback = 0) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().replace(/^T/i, '').replace('−', '-');
  const m = s.match(/^([+-])?\s*(\d+(?::\d+){0,2})(?:[.,](\d+))?$/);
  if (!m) return fallback;
  const parts = m[2].split(':').map(Number), sec = parts.reduce((a, b) => a * 60 + b, 0) + (m[3] ? Number(`0.${m[3]}`) : 0);
  return m[1] === '+' ? sec : -sec;
}

// ---------------------------------------------------------------- cells

/** Rectangles of a cols × rows grid in area a = {x, y, w, h}, with the frame's gap. */
export function grid(F, a, cols, rows, gap = F.gap) {
  const w = (a.w - gap * (cols - 1)) / cols, h = (a.h - gap * (rows - 1)) / rows, out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: a.x + c * (w + gap), y: a.y + r * (h + gap), w, h });
  return out;
}
/** A cell opening from a line through its middle (p 0 → 1), shutting the same way. */
export function opened(r, p) {
  const q = ease.outCubic(clamp01(p)), h = r.h * q, line = Math.min(2, r.h);
  return { ...r, y: r.y + (r.h - Math.max(h, q > 0 ? line : 0)) / 2, h: q > 0 ? Math.max(h, line) : 0, open: q };
}
export const lerpRect = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });

/** The frame for the cells: the ground and a hairline round each cell. */
export function ground(g, W, H) { g.fillStyle = PAL.ground; g.fillRect(0, 0, W, H); }
export function hairlines(g, cells, a = 1) {
  g.save(); g.strokeStyle = PAL.line; g.lineWidth = 1; g.globalAlpha = a;
  for (const c of cells) if (c.w > 2 && c.h > 2) g.strokeRect(Math.round(c.x) + .5, Math.round(c.y) + .5, Math.round(c.w) - 1, Math.round(c.h) - 1);
  g.restore();
}

/**
 * The slates: on each cell its camera's number in amber (camNo: fixed per camera), its name and the
 * running clock. host: a container; cells: [{cam, x, y, w, h, open}]. Keeps one element per cell index.
 */
export function slates(host, F, cells, { t, size, at = 0, time = 0, out = 0, clock = true } = {}) {
  while (host.children.length < cells.length) { const d = document.createElement('div'); d.className = 'slate'; d.innerHTML = '<b></b><span></span><i></i>'; host.appendChild(d); }
  [...host.children].forEach((d, i) => {
    const c = cells[i];
    if (!c || c.w < F.u * 8 || c.h < F.u * 5 || (c.open ?? 1) < .6) { d.style.display = 'none'; return; }
    d.style.display = '';
    const s = size ?? clamp(Math.min(c.w, c.h * 1.6) / 34, F.u * 1.15, F.u * 1.7);
    const [b, sp, it] = d.children, name = (CAMS[c.cam] || {}).label || c.label || '';
    text(b, String(camNo(c.cam) || c.n || i + 1).padStart(2, '0')); text(sp, name.toUpperCase()); html(it, clock ? mono(clockString(c.t ?? t)) : '');
    it.style.display = clock && c.w > F.u * 26 ? '' : 'none';
    d.style.fontSize = `${s}px`;
    place(d, c.x + s * .7, c.top ? c.y + s * .7 : c.y + c.h - s * 2.55);
    const p = ease.outCubic(clamp01((time - at - i * .06) / .3)) * (1 - ease.inCubic(clamp01(out * 1.6)));
    d.style.opacity = p; d.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
  });
}

// ---------------------------------------------------------------- the clock

/**
 * The mission clock in `el` (built once): T−/T+, hours:minutes:seconds, tenths, a caption, and
 * the last ten seconds as ten bars that light one by one. Returns its box.
 */
export function clock(el, F, { t, size, caption = 'Countdown', bars = true, at = 0, time = 0, out = 0, align = 'left' }) {
  if (!el.dataset.built) {
    el.innerHTML = '<div class="cap"></div><div class="digits"><span class="sign"></span><span class="hms"></span><span class="frac"></span></div><div class="bars">' + '<i></i>'.repeat(10) + '</div>';
    el.dataset.built = '1';
  }
  const [cap, digits, barsEl] = el.children, c = clockParts(t);
  text(cap, caption); text(digits.children[0], c.sign); html(digits.children[1], mono(c.hms)); html(digits.children[2], mono(c.frac));
  el.style.fontSize = `${size}px`; el.style.textAlign = align;
  el.classList.toggle('plus', !c.minus);
  barsEl.style.display = bars ? '' : 'none';
  [...barsEl.children].forEach((b, i) => {
    const lit = c.minus ? -t <= 10 - i : true;
    b.classList.toggle('lit', lit);
    b.style.opacity = c.minus ? 1 : .35 + .65 * clamp01(1 - (t - i * .05) * 2);
  });
  const p = ease.outCubic(clamp01((time - at) / .35)) * (1 - ease.inCubic(clamp01(out)));
  el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * .4}em)`;
  return el;
}

/** Types text on, one letter at a time, with a block cursor while typing. Returns the element. */
export function typeOn(el, value, time, at, { cps = 38, out = 0, cursor = true } = {}) {
  const s = plain(value), n = Math.max(0, Math.min(s.length, Math.floor((time - at) * cps)));
  const typing = n < s.length && time >= at;
  const key = `${n}|${typing && cursor ? 1 : 0}`;
  if (el.dataset.k !== key) {
    // keep *emphasis* while typing: walk the marked-up source and cut after n visible letters
    let shown = 0, outHtml = '', em = false;
    for (const ch of String(value ?? '')) {
      if (ch === '*') { outHtml += em ? '</em>' : '<em>'; em = !em; continue; }
      if (shown >= n) break;
      outHtml += esc(ch); shown++;
    }
    if (em) outHtml += '</em>';
    el.innerHTML = outHtml + (typing && cursor ? '<span class="cur">&nbsp;</span>' : '');
    el.dataset.k = key;
  }
  el.style.opacity = 1 - ease.inCubic(clamp01(out));
  return el;
}

/** Fits a block of text once per value and width (vmin sizes). Returns px. */
export function fit(el, value, { size, min, width, lines = 3 }) {
  const k = `${value}|${width}|${size}|${lines}`;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`; el.style.fontSize = `${size}vmin`;
    const keep = el.innerHTML; el.innerHTML = markup(value);
    const v = fitText(el, { max: size, min: min ?? size * .55, width, lines });
    el.innerHTML = keep; el.dataset.fit = k; el.dataset.size = String(v);
  }
  el.style.fontSize = `${el.dataset.size}vmin`;
  return parseFloat(getComputedStyle(el).fontSize);
}

/** A number counting up to its value with the decimals it ends on. */
export const counting = (p, to, d) => num(to * ease.outCubic(clamp01(p)), d);

/** The source line: always says the data are examples. */
export function source(el, F, value, { x, y, size, at = 0, time = 0, out = 0 }) {
  text(el, value); place(el, x, y, size);
  el.style.opacity = clamp01((time - at) / .4) * (1 - clamp01(out * 2));
  return el;
}

// ---------------------------------------------------------------- overlays drawn into a cell

/** Monospaced readouts over a camera picture (onboard: altitude and speed; tracker: reticle). */
export function overlay(g, c, F, t, { kind, alpha = 1 } = {}) {
  if (!c || c.w < 20 || c.h < 20) return;
  const s = clamp(Math.min(c.w, c.h) / 24, F.u * .9, F.u * 1.5);
  g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.globalAlpha = alpha;
  if (kind === 'tracker') {
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, r = Math.min(c.w, c.h) * .16;
    g.strokeStyle = 'rgba(240,244,248,.85)'; g.lineWidth = Math.max(1, s * .09);
    g.beginPath();
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.moveTo(cx + dx * r * .35, cy + dy * r * .35); g.lineTo(cx + dx * r * 1.1, cy + dy * r * 1.1); }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(cx + sx * r * 1.9, cy + sy * r * 1.3 - sy * r * .4); g.lineTo(cx + sx * r * 1.9, cy + sy * r * 1.3); g.lineTo(cx + sx * r * 1.9 - sx * r * .4, cy + sy * r * 1.3); }
    g.stroke();
    g.font = `400 ${s * .85}px 'B612 Mono'`; g.fillStyle = 'rgba(240,244,248,.9)'; g.textBaseline = 'top';
    const C = CAMS.track.cam(t, 1), dx = C.at[0] - C.eye[0], dy = C.at[1] - C.eye[1], dz = C.at[2] - C.eye[2];
    const az = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, el = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
    monoFill(g, `AZ ${num(az, 2)}°  EL ${num(el, 2)}°`, c.x + s * .8, c.y + s * .7);
    g.textAlign = 'right'; g.fillText(t > 1 ? 'TRACK' : 'STBY', c.x + c.w - s * .8, c.y + s * .7);
  } else if (kind === 'onboard' && t > 0) {
    g.font = `700 ${s}px 'B612 Mono'`; g.fillStyle = 'rgba(240,244,248,.95)'; g.textBaseline = 'top'; g.textAlign = 'right';
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = s * .4;
    monoFill(g, `${num(altitude(t) / 1000, 2)} km`, c.x + c.w - s * .8, c.y + s * .7);
    monoFill(g, `${num(speed(t), 0)} km/h`, c.x + c.w - s * .8, c.y + s * 1.95);
  }
  g.restore();
}

/**
 * The wall at moment t: stages [{at, cols, rows}] add cells (they switch on where they will sit
 * while the others slide over), and at merge.at every cell moves into the hero's place, which
 * grows to merge.rect; the others fade as they go. Returns cells to draw, hero last.
 */
export function wall(F, area, cams, t, { stages, merge, hero = cams[0], open = 1, dur = .55 }) {
  let si = 0; while (si + 1 < stages.length && t >= stages[si + 1].at) si++;
  const S = stages[si], P = stages[Math.max(0, si - 1)];
  const L1 = grid(F, area, S.cols, S.rows), L0 = grid(F, area, P.cols, P.rows);
  const n1 = Math.min(cams.length, S.n ?? S.cols * S.rows), n0 = si > 0 ? Math.min(cams.length, P.n ?? P.cols * P.rows) : n1;
  const p = si > 0 ? clamp01((t - S.at) / dur) : 1;
  let cells = [];
  for (let i = 0; i < n1; i++) {
    let r;
    if (i < n0) r = lerpRect(L0[i], L1[i], ease.inOutCubic(p));
    else r = opened(L1[i], clamp01((t - S.at - (i - n0) * .07) / (dur * .8)));
    cells.push({ cam: cams[i], ...r, n: i + 1, open: r.open ?? 1 });
  }
  cells = cells.map(c => ({ ...opened(c, open), cam: c.cam, n: c.n, open: Math.min(c.open, open) }));
  if (merge) {
    const m = clamp01((t - merge.at) / merge.dur);
    if (m > 0) {
      // the gaps close as the wall grows to the frame; then the tiles go out one by one, from
      // the hero's tile outward, and leave the hero's whole picture they were lying on
      const tight = grid(F, merge.rect, S.cols, S.rows, 0), g = ease.inOutCubic(clamp01(m / .35));
      const hi = Math.max(0, cells.findIndex(c => c.cam === hero)), hc = cells[hi];
      const far = Math.max(...cells.map(c => Math.hypot(c.x - hc.x, c.y - hc.y))) || 1;
      cells = cells.map((c, i) => {
        const r = lerpRect(c, tight[i] || c, g), d = Math.hypot(c.x - hc.x, c.y - hc.y) / far;
        const f = clamp01((m - .3 - d * .32) / .3);
        return { ...c, ...r, alpha: 1 - ease.inOutCubic(f) };
      }).filter(c => c.alpha > .01);
      const ht = cells.find(c => c.cam === hero);
      cells.unshift({ cam: hero, ...merge.rect, n: hi + 1, merged: m, open: ht ? 1 - ht.alpha : 1, top: true });
    }
  }
  return cells;
}
