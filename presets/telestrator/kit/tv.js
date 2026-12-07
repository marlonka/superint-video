// The broadcast: the frame and its margins, the picture (stadium, ink, players) composed with the
// freeze, and the graphics that sit on it (score bug, camera tag, strap, tags and labels), with
// the house motion: a graphic wipes in from its coloured edge, holds still while the picture
// moves, and wipes back out. Pure functions of their arguments and time.
import { clamp01, splitWords, fitText, ease } from './kit.js';
import { Arena } from './arena.js';
import { Match, TEAMS, idOf, roleOf } from './match.js';
import { drawPitchLife, playerBox } from './figures.js';
import { Ink, INK } from './ink.js';
import { shot } from './cams.js';
import { clamp } from './m.js';

export { INK };

/** wide / tall / square, the vmin unit u (px) and the margins: 5 vmin (54 px at 1080p). */
export function frameOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 100;
  const wide = a > 1.2, tall = a < .8, square = !wide && !tall;
  const mx = Math.round(5 * u), my = Math.round(5 * u);
  return { W, H, u, wide, tall, square, mx, my };
}
export const pick = (F, Z) => (F.wide ? Z.wide : F.tall ? Z.tall : Z.square);

/** The exit (0..1) of a block whose `out` prop is set. */
export const exitOf = (props, time, dur = .3) => props.out > 0 ? clamp01((time - props.out) / dur) : 0;

/** Sizes the canvases to the frame and returns their 2D contexts, cleared. */
export function canvases(W, H, ...cs) {
  return cs.map(c => {
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    return g;
  });
}

/** Sets an element's text once per distinct value. */
export function text(el, value) {
  const v = String(value ?? '');
  if (el.dataset.t !== v) { el.textContent = v; el.dataset.t = v; }
}
/** Sets an element's HTML once per distinct value. */
export function html(el, value) {
  if (el.dataset.h !== value) { el.innerHTML = value; el.dataset.h = value; }
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Text with *emphasis* → HTML with <em>. */
export const markup = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** Places an element (px), with an optional font size in px. */
export function place(el, x, y, size) {
  el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
  if (size) el.style.fontSize = `${size}px`;
}

/** German number. */
export const num = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
/** A list from a prop: "a | b | c". */
export const list = value => String(value ?? '').split(/\||\n/).map(s => s.trim()).filter(Boolean);
/** A number from a German or English prop ("0,38" or "0.38"). */
export const numOf = s => parseFloat(String(s ?? '').trim().replace(',', '.'));

export function actor(id, el) { const r = el.getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }
export const boxActor = (id, r) => ({ id, x: r.x, y: r.y, w: Math.max(0, r.w), h: Math.max(0, r.h) });

// ---------------------------------------------------------------- motion

/**
 * A graphic's in and out: it wipes open from its left edge (the coloured bar first) in 0.3 s,
 * holds, and wipes shut on `out` (0..1). Returns the visible fraction.
 */
export function wipe(el, time, at, { dur = .3, out = 0, from = 'left' } = {}) {
  const p = ease.outCubic(clamp01((time - at) / dur)), v = p * (1 - ease.inOutCubic(clamp01(out)));
  const r = (1 - v) * 100;
  el.style.clipPath = from === 'left' ? `inset(-1% ${r}% -1% -1%)` : from === 'right' ? `inset(-1% -1% -1% ${r}%)` : from === 'top' ? `inset(-1% -1% ${r}% -1%)` : `inset(${r}% -1% -1% -1%)`;
  el.style.opacity = v > 0 ? 1 : 0;
  return v;
}

/**
 * Words that slide in from the left after a wipe, 0.04 s apart. On `out` they fade, unless they
 * sit in a panel that wipes shut over them (`panel`).
 */
export function slideWords(el, value, time, at, { gap = .04, out = 0, panel = false } = {}) {
  const words = splitWords(el, value);
  words.forEach((w, i) => {
    const p = ease.outCubic(clamp01((time - at - i * gap) / .28));
    w.style.opacity = p;
    w.style.transform = `translateX(${(1 - p) * -.5}em)`;
  });
  el.style.opacity = panel ? 1 : 1 - clamp01(out * 2);
  return words;
}

/**
 * Fits a sentence once per value and width: the largest size up to `size` (vmin) at which it
 * takes at most `lines` lines. Returns the size in px; the element keeps it.
 */
export function fit(el, value, { size, min, width, lines = 3 }) {
  const k = `${value}|${width}|${size}|${lines}`;
  if (el.dataset.fit !== k) {
    el.style.width = `${width}px`;
    el.style.fontSize = `${size}vmin`;
    const v = fitText(el, { max: size, min: min ?? size * .6, width, lines });
    el.dataset.fit = k; el.dataset.size = String(v);
  }
  el.style.fontSize = `${el.dataset.size}vmin`;
  return parseFloat(getComputedStyle(el).fontSize);
}

// ---------------------------------------------------------------- the picture

const sized = (c, W, H) => { if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); return g; };

/** The freeze as a canvas filter: colour drains, the picture darkens a little (k 0..1). */
export const freezeFilter = k => (k > 0 ? `saturate(${(1 - .88 * k).toFixed(3)}) brightness(${(1 - .3 * k).toFixed(3)}) contrast(${(1 + .08 * k).toFixed(3)})` : 'none');

/**
 * The picture: the stadium in WebGL, the ink on the grass, everything standing on it, and the
 * players in the spotlight lifted out in full colour. One Picture per scene.
 */
export class Picture {
  constructor() {
    this.ink = document.createElement('canvas');
    this.life = document.createElement('canvas');
    this.lift = document.createElement('canvas');
  }

  /** The stadium alone (no players), for boards and backdrops: returns the WebGL canvas. */
  ground(W, H, views, o = {}) {
    const arena = this.arena ??= new Arena();
    return arena.render(W, H, views, { time: o.time || 0, cheer: o.cheer || 0, board: o.board || 0 });
  }

  /**
   * views: [{cam, S (Match.at), spot: ['B11'], light (0..1 the spot's cone), under(ink, view),
   * over(ink, view), noBall}]; o: {time, cheer, board, freeze (0..1), filter (a canvas filter for
   * everything but the players in the spotlight, in place of the freeze's)}.
   */
  draw(g, W, H, views, o = {}) {
    const arena = this.arena ??= new Arena();
    const gl = arena.render(W, H, views, { time: o.time || 0, cheer: o.cheer || 0, board: o.board || 0 });
    const filter = o.filter || freezeFilter(clamp01(o.freeze || 0));
    g.save(); g.filter = filter; g.drawImage(gl, 0, 0); g.restore();
    // the ink lies on the grass: under the players, never drained
    const ig = sized(this.ink, W, H);
    for (const v of views) if (v.under) v.under(new Ink(ig, v.cam), v);
    g.drawImage(this.ink, 0, 0);
    const lg = sized(this.life, W, H);
    for (const v of views) drawPitchLife(lg, v.cam, v.S, { skip: new Set(v.spot || []), noBall: v.noBall });
    g.save(); g.filter = filter; g.drawImage(this.life, 0, 0); g.restore();
    // the players in the spotlight: the cone, then themselves in full colour with a faint halo
    const fg = sized(this.lift, W, H);
    let any = false;
    for (const v of views) {
      const ids = new Set(v.spot || []);
      if (!ids.size) continue;
      any = true;
      const ink = new Ink(g, v.cam);
      if (v.light > 0) for (const id of ids) { const p = v.S.players.find(q => q.id === id); if (p) ink.spot(p.x, p.z, { p: v.light, r: 1.5, top: 16 }); }
      drawPitchLife(fg, v.cam, v.S, { only: ids });
    }
    if (any) {
      const r = Math.max(3, Math.min(W, H) * .006), k = o.filter ? 1 : clamp01(o.freeze || 0);
      g.save(); g.filter = k > 0 ? `drop-shadow(0 0 ${r.toFixed(1)}px rgba(255,236,150,${(.85 * k).toFixed(2)}))` : 'none'; g.drawImage(this.lift, 0, 0); g.restore();
    }
    for (const v of views) if (v.over) v.over(new Ink(g, v.cam), v);
  }
}

/** The camera set-up for a format, unless a block names one: the main camera, behind the goal in 9:16. */
export const camOf = (F, name) => (name && name !== 'auto' ? name : pick(F, { wide: 'main', tall: 'end', square: 'main' }));
export const CAM_NAMES = { main: 'Hauptkamera', end: 'Hintertor', high: 'Taktikkamera', tight: 'Spielerkamera', top: 'Draufsicht' };

/** A broadcast camera following the ball (smoothed) at play time t. */
export function follow(match, F, name, t, o = {}) {
  const b = match.ballSmooth(t), target = [b[0] + (o.lead ?? 4), b[1]];
  const span = o.span ?? (name === 'main' ? pick(F, { wide: 46, tall: 30, square: 38 }) : name === 'end' ? pick(F, { wide: 40, tall: 26, square: 34 }) : undefined);
  return shot(name, o.rect || [0, 0, F.W, F.H], o.target || target, { ...o, span });
}

// ---------------------------------------------------------------- graphics

/** Team names from a prop "Blau | Weiß" (the kits stay blue and white). */
export function teamsOf(value) {
  const [a, b] = list(value);
  return { B: a || TEAMS.B.name, W: b || TEAMS.W.name };
}

/** The score bug: two team chips round the score, the match clock beside them. */
export function bug(el, { teams, score, clock }) {
  html(el, `<div class="team"><i style="background:${TEAMS.B.color}"></i><span>${esc(teams.B)}</span></div>`
    + `<div class="score">${score[0]}:${score[1]}</div>`
    + `<div class="team"><span>${esc(teams.W)}</span><i style="background:${TEAMS.W.color}"></i></div>`
    + `<div class="clock">${esc(clock)}</div>`);
}

/** The camera tag: the camera's name live, STANDBILD when frozen, ZEITLUPE in slow motion. */
export function camtag(el, label, mode = 'live') {
  el.className = `camtag ${mode === 'live' ? '' : mode}`.trim();
  html(el, `<i></i><span>${esc(label)}</span>`);
}

/** Bug top left, camera tag top right, both at the frame's margins (size in px). */
export function corner(F, bugEl, tagEl) {
  const s = pick(F, { wide: 2.1, tall: 2.5, square: 2.4 }) * F.u;
  place(bugEl, F.mx, F.my, s);
  place(tagEl, 0, F.my, s * .86);
  tagEl.style.left = `${Math.round(F.W - F.mx - tagEl.offsetWidth)}px`;
  return s;
}

/** A player's tag: the number on the ink colour, the role beside it ("11 · Linksaußen"). */
export function tag(el, id, { col = INK.run, role } = {}) {
  el.className = 'tag';
  el.style.setProperty('--c', col);
  html(el, `<span class="no">${+id.slice(1)}</span><span class="role">${esc(role ?? roleOf(id))}</span>`);
}

/** Places an element centred above a screen point (x, y) with a gap, kept inside the frame. */
export function above(el, F, x, y, gap = 1.2) {
  const w = el.offsetWidth, h = el.offsetHeight;
  const L = clamp(x - w / 2, F.mx * .6, F.W - F.mx * .6 - w), T = clamp(y - gap * F.u - h, F.my * .6 + F.u * 6, F.H - h - F.my);
  el.style.left = `${Math.round(L)}px`; el.style.top = `${Math.round(T)}px`;
  return { x: L, y: T, w, h };
}

/** A label chip for a mark: "Lücke 14 m" in the mark's colour. */
export function label(el, value, col, figure) {
  el.className = 'label';
  el.style.setProperty('--c', col);
  html(el, `${esc(value)}${figure ? `<b>${esc(figure)}</b>` : ''}`);
}

/** A player's screen box through a camera. */
export const boxOf = (cam, S, id) => { const p = S.players.find(q => q.id === id); return p ? playerBox(cam, p) : null; };

export { Match, TEAMS, idOf, roleOf, Ink, shot };

/**
 * Aims set-up `name` so that ground points [[x, z]] fill `fill` of the rect's width (or `fillH`
 * of its height) round the point (cx, cy) of the rect. Returns {target, span} for shot().
 */
export function frameOn(F, name, pts, o = {}) {
  const rect = o.rect || [0, 0, F.W, F.H];
  let tx = pts.reduce((s, p) => s + p[0], 0) / pts.length, tz = pts.reduce((s, p) => s + p[1], 0) / pts.length, span = o.span0 ?? 40;
  for (let i = 0; i < 6; i++) {
    const cam = shot(name, rect, [tx, tz], { ...o.shot, span });
    const P = pts.map(p => cam.project([p[0], 0, p[1]]));
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - (o.headroom ?? 0) * cam.f / 40, y1 = Math.max(...ys);
    const k = Math.max((x1 - x0) / (rect[2] * (o.fill ?? .6)), (y1 - y0) / (rect[3] * (o.fillH ?? .5)), .25);
    const want = [rect[0] + rect[2] * (o.cx ?? .5), rect[1] + rect[3] * (o.cy ?? .45)];
    const a = cam.unproject(want[0], want[1]), b = cam.unproject((x0 + x1) / 2, (y0 + y1) / 2);
    if (a && b) { tx += (b[0] - a[0]) * .9; tz += (b[2] - a[2]) * .9; }
    span = clamp(span * Math.pow(k, .8), o.min ?? 12, o.max ?? 90);
  }
  return { target: [tx, tz], span };
}
