// Kladde, the app the films are recorded in: a bright workspace of our own for pages, lists,
// numbers and maps. Its own mark (a page with a folded corner on an iris tile, a yellow spark),
// its own glyphs drawn from strokes and circles, rounded cards with soft shadows, colour tags,
// avatars of the team, and Nunito for every word. No real app, system or icon. Canvas2D in
// window units (wu).
import { clamp01 } from './kit.js';
import { rng } from './m.js';
import { FONT, font, rr, line } from './type.js';
import { face } from './pim.js';

export const C = {
  ink: '#1d1b2e', ink2: '#5d5a73', ink3: '#9a97ad', line: '#ebe8f2', line2: '#dedaea',
  paper: '#ffffff', side: '#f7f5fc', well: '#f2f0f9',
  iris: '#5b4cf0', iris2: '#ecebff', irisDeep: '#3f31c9',
  sun: '#ffc53d', sun2: '#fff4d1', mint: '#1fb487', mint2: '#dcf6ec',
  sky: '#2f8cff', sky2: '#e1eeff', berry: '#e5488c', berry2: '#fde3ee', coral: '#ff6b57', coral2: '#ffe7e2',
};
/** The tag colours: [strong, soft]. */
export const TAGS = { iris: [C.iris, C.iris2], sun: ['#b9820a', C.sun2], mint: [C.mint, C.mint2], sky: [C.sky, C.sky2], berry: [C.berry, C.berry2], coral: [C.coral, C.coral2] };

export function shadowed(g, k, { blur = 18, dy = 6, alpha = .12, color = '52,38,120' } = {}, draw) {
  g.save(); g.shadowColor = `rgba(${color},${alpha})`; g.shadowBlur = blur * k; g.shadowOffsetY = dy * k; draw(); g.restore();
}
/** A card: white, rounded, a soft shadow (k: frame px per wu, for the blur) and a hairline. */
export function card(g, k, x, y, w, h, { r = 16, fill = C.paper, lift = 1, line: ln = true } = {}) {
  shadowed(g, k, { blur: 26 * lift, dy: 10 * lift, alpha: .10 + .05 * lift }, () => { g.fillStyle = fill; rr(g, x, y, w, h, r); g.fill(); });
  if (ln) { g.strokeStyle = 'rgba(46,34,110,.08)'; g.lineWidth = 1.2; rr(g, x, y, w, h, r); g.stroke(); }
}

/** Kladde's mark: a page with a folded corner on an iris tile, and a yellow spark. */
export function logo(g, x, y, s) {
  const gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, '#7a6bff'); gr.addColorStop(1, '#4a3ad8');
  g.fillStyle = gr; rr(g, x, y, s, s, s * .3); g.fill();
  const px = x + s * .27, py = y + s * .22, pw = s * .46, ph = s * .56, f = s * .16;
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw - f, py); g.lineTo(px + pw, py + f); g.lineTo(px + pw, py + ph); g.lineTo(px, py + ph); g.closePath(); g.fill();
  g.fillStyle = '#c9c2ff'; g.beginPath(); g.moveTo(px + pw - f, py); g.lineTo(px + pw - f, py + f); g.lineTo(px + pw, py + f); g.closePath(); g.fill();
  g.fillStyle = C.sun; g.beginPath(); g.arc(x + s * .8, y + s * .2, s * .12, 0, 7); g.fill();
}

/** Our own glyphs, drawn from strokes in a box of half-size r round (cx, cy). */
export function glyph(g, kind, cx, cy, r, color = C.ink2, { stroke = r * .17, fill = null } = {}) {
  g.save(); g.translate(cx, cy); g.strokeStyle = color; g.fillStyle = fill ?? color; g.lineWidth = stroke; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = () => g.beginPath(), S = () => g.stroke(), F = () => g.fill();
  switch (kind) {
    case 'home': P(); g.moveTo(-r * .8, -r * .05); g.lineTo(0, -r * .8); g.lineTo(r * .8, -r * .05); S(); P(); g.roundRect(-r * .58, -r * .25, r * 1.16, r * 1.02, r * .14); S(); break;
    case 'inbox': P(); g.roundRect(-r * .8, -r * .65, r * 1.6, r * 1.3, r * .25); S(); P(); g.moveTo(-r * .8, r * .1); g.lineTo(-r * .3, r * .1); g.lineTo(-r * .18, r * .32); g.lineTo(r * .18, r * .32); g.lineTo(r * .3, r * .1); g.lineTo(r * .8, r * .1); S(); break;
    case 'page': P(); g.moveTo(-r * .6, -r * .8); g.lineTo(r * .2, -r * .8); g.lineTo(r * .6, -r * .4); g.lineTo(r * .6, r * .8); g.lineTo(-r * .6, r * .8); g.closePath(); S(); P(); g.moveTo(-r * .3, r * .05); g.lineTo(r * .3, r * .05); g.moveTo(-r * .3, r * .4); g.lineTo(r * .15, r * .4); S(); break;
    case 'check': P(); g.roundRect(-r * .75, -r * .75, r * 1.5, r * 1.5, r * .35); S(); P(); g.moveTo(-r * .35, 0); g.lineTo(-r * .08, r * .28); g.lineTo(r * .4, -r * .28); S(); break;
    case 'map': P(); g.moveTo(-r * .85, -r * .55); g.lineTo(-r * .3, -r * .8); g.lineTo(r * .3, -r * .55); g.lineTo(r * .85, -r * .8); g.lineTo(r * .85, r * .55); g.lineTo(r * .3, r * .8); g.lineTo(-r * .3, r * .55); g.lineTo(-r * .85, r * .8); g.closePath(); S(); P(); g.moveTo(-r * .3, -r * .8); g.lineTo(-r * .3, r * .55); g.moveTo(r * .3, -r * .55); g.lineTo(r * .3, r * .8); S(); break;
    case 'chart': P(); g.moveTo(-r * .55, r * .7); g.lineTo(-r * .55, r * .05); g.moveTo(0, r * .7); g.lineTo(0, -r * .7); g.moveTo(r * .55, r * .7); g.lineTo(r * .55, -r * .25); S(); break;
    case 'search': P(); g.arc(-r * .12, -r * .12, r * .55, 0, 7); S(); P(); g.moveTo(r * .28, r * .28); g.lineTo(r * .75, r * .75); S(); break;
    case 'plus': P(); g.moveTo(-r * .6, 0); g.lineTo(r * .6, 0); g.moveTo(0, -r * .6); g.lineTo(0, r * .6); S(); break;
    case 'bell': P(); g.moveTo(-r * .62, r * .45); g.quadraticCurveTo(-r * .5, r * .2, -r * .5, -r * .1); g.arc(0, -r * .1, r * .5, Math.PI, 0); g.quadraticCurveTo(r * .5, r * .2, r * .62, r * .45); g.closePath(); S(); P(); g.arc(0, r * .66, r * .14, 0, 7); F(); break;
    case 'spark': P(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; g.lineTo(Math.cos(a) * r * .85, Math.sin(a) * r * .85); g.lineTo(Math.cos(b) * r * .26, Math.sin(b) * r * .26); } g.closePath(); F(); break;
    case 'star': P(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .38 : r * .82; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); S(); break;
    case 'pin': P(); g.moveTo(0, r * .85); g.bezierCurveTo(-r * .2, r * .45, -r * .65, r * .05, -r * .65, -r * .25); g.arc(0, -r * .25, r * .65, Math.PI, 0); g.bezierCurveTo(r * .65, r * .05, r * .2, r * .45, 0, r * .85); g.closePath(); S(); P(); g.arc(0, -r * .25, r * .22, 0, 7); S(); break;
    case 'calendar': P(); g.roundRect(-r * .78, -r * .62, r * 1.56, r * 1.4, r * .25); S(); P(); g.moveTo(-r * .78, -r * .15); g.lineTo(r * .78, -r * .15); g.moveTo(-r * .35, -r * .85); g.lineTo(-r * .35, -r * .45); g.moveTo(r * .35, -r * .85); g.lineTo(r * .35, -r * .45); S(); break;
    case 'users': P(); g.arc(-r * .25, -r * .3, r * .3, 0, 7); S(); P(); g.arc(-r * .25, r * .75, r * .55, Math.PI * 1.15, Math.PI * 1.85); S(); P(); g.arc(r * .45, -r * .2, r * .24, -1.9, 2.4); S(); break;
    case 'chev': P(); g.moveTo(-r * .45, -r * .2); g.lineTo(0, r * .25); g.lineTo(r * .45, -r * .2); S(); break;
    case 'next': P(); g.moveTo(-r * .2, -r * .5); g.lineTo(r * .3, 0); g.lineTo(-r * .2, r * .5); S(); break;
    case 'dots': for (let i = -1; i <= 1; i++) { P(); g.arc(i * r * .55, 0, r * .14, 0, 7); F(); } break;
    case 'menu': P(); for (let i = -1; i <= 1; i++) { g.moveTo(-r * .7, i * r * .5); g.lineTo(r * .7, i * r * .5); } S(); break;
    case 'share': P(); g.moveTo(0, r * .3); g.lineTo(0, -r * .75); g.moveTo(-r * .38, -r * .4); g.lineTo(0, -r * .78); g.lineTo(r * .38, -r * .4); S(); P(); g.moveTo(-r * .45, -r * .05); g.lineTo(-r * .7, -r * .05); g.lineTo(-r * .7, r * .78); g.lineTo(r * .7, r * .78); g.lineTo(r * .7, -r * .05); g.lineTo(r * .45, -r * .05); S(); break;
    case 'marker': g.rotate(-.65); P(); g.roundRect(-r * .28, -r * .85, r * .56, r * 1.1, r * .12); S(); P(); g.moveTo(-r * .28, r * .25); g.lineTo(-r * .12, r * .7); g.lineTo(r * .12, r * .7); g.lineTo(r * .28, r * .25); S(); break;
    case 'comment': P(); g.roundRect(-r * .8, -r * .7, r * 1.6, r * 1.15, r * .35); S(); P(); g.moveTo(-r * .35, r * .45); g.lineTo(-r * .45, r * .85); g.lineTo(r * .05, r * .45); S(); break;
    case 'link': g.rotate(-.78); P(); g.roundRect(-r * .95, -r * .3, r * 1.05, r * .6, r * .3); g.roundRect(-r * .1, -r * .3, r * 1.05, r * .6, r * .3); S(); break;
    case 'image': P(); g.roundRect(-r * .8, -r * .65, r * 1.6, r * 1.3, r * .25); S(); P(); g.moveTo(-r * .62, r * .45); g.lineTo(-r * .15, -r * .05); g.lineTo(r * .2, r * .3); g.lineTo(r * .38, r * .12); g.lineTo(r * .62, r * .45); S(); P(); g.arc(r * .3, -r * .28, r * .13, 0, 7); F(); break;
    case 'list': for (let i = -1; i <= 1; i++) { P(); g.arc(-r * .62, i * r * .55, r * .1, 0, 7); F(); P(); g.moveTo(-r * .3, i * r * .55); g.lineTo(r * .75, i * r * .55); S(); } break;
    case 'table': P(); g.roundRect(-r * .8, -r * .7, r * 1.6, r * 1.4, r * .2); g.moveTo(-r * .8, -r * .22); g.lineTo(r * .8, -r * .22); g.moveTo(-r * .8, r * .25); g.lineTo(r * .8, r * .25); g.moveTo(-r * .2, -r * .7); g.lineTo(-r * .2, r * .7); S(); break;
    case 'bold': g.font = font(r * 1.5, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B', 0, r * .08); break;
    case 'italic': g.font = `italic 800 ${r * 1.5}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('I', 0, r * .08); break;
    case 'flag': P(); g.moveTo(-r * .55, r * .85); g.lineTo(-r * .55, -r * .8); S(); P(); g.moveTo(-r * .55, -r * .75); g.lineTo(r * .65, -r * .45); g.lineTo(-r * .55, -r * .1); g.closePath(); F(); break;
    case 'clock': P(); g.arc(0, 0, r * .78, 0, 7); S(); P(); g.moveTo(0, -r * .45); g.lineTo(0, 0); g.lineTo(r * .32, r * .2); S(); break;
    case 'heart': P(); g.moveTo(0, r * .7); g.bezierCurveTo(-r * 1.1, -r * .1, -r * .5, -r * .95, 0, -r * .35); g.bezierCurveTo(r * .5, -r * .95, r * 1.1, -r * .1, 0, r * .7); F(); break;
    default: P(); g.arc(0, 0, r * .4, 0, 7); F();
  }
  g.restore();
}

/** A round avatar of the team: a soft colour, a head and shoulders, a white ring. */
export function avatar(g, cx, cy, r, seed = 1, { ring = true, online = false } = {}) {
  const R = rng(seed), i = Math.floor(R() * 6);
  const bg = ['#ffd9c9', '#d7e6ff', '#d3f2e3', '#ffeab0', '#e7dcff', '#ffd6e6'][i], fg = ['#e0603f', '#3c74d6', '#21946c', '#c08a12', '#7a55d8', '#d4467f'][i];
  if (ring) { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r * 1.14, 0, 7); g.fill(); }
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  g.fillStyle = bg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.fillStyle = fg; g.globalAlpha *= .82;
  g.beginPath(); g.arc(cx, cy - r * .14, r * .36, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx, cy + r * .84, r * .72, r * .52, 0, 0, 7); g.fill();
  g.restore();
  if (online) { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + r * .72, cy + r * .72, r * .34, 0, 7); g.fill(); g.fillStyle = C.mint; g.beginPath(); g.arc(cx + r * .72, cy + r * .72, r * .22, 0, 7); g.fill(); }
}

/** A tag: a pill with a dot or a glyph. Returns its box. */
export function chip(g, x, y, text, { tag = 'iris', size = 14, glyph: gl = null, h = size * 2 } = {}) {
  const [fg, bg] = TAGS[tag] ?? TAGS.iris;
  g.font = font(size, 800);
  const tw = g.measureText(text).width, lead = gl ? size * 1.7 : size * 1.3, w = tw + lead + size * .95;
  g.fillStyle = bg; rr(g, x, y, w, h, h / 2); g.fill();
  if (gl) glyph(g, gl, x + size * 1.05, y + h / 2, size * .5, fg, { stroke: size * .13 });
  else { g.fillStyle = fg; g.beginPath(); g.arc(x + size * .85, y + h / 2, size * .26, 0, 7); g.fill(); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, x + lead, y + h / 2 + size * .06); g.textBaseline = 'alphabetic';
  return { x, y, w, h };
}

/**
 * A button: 'primary' (iris), 'soft' (iris tint), 'ghost' (outline) or 'done' (mint); `press`
 * (0..1) pushes it in, `hover` lightens it. Returns its box.
 */
export function button(g, k, x, y, w, h, text, { kind = 'primary', press = 0, hover = 0, glyph: gl = null, size = h * .4 } = {}) {
  const s = 1 - .05 * press, cx = x + w / 2, cy = y + h / 2;
  g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
  const fill = { primary: C.iris, soft: C.iris2, ghost: '#fff', done: C.mint }[kind], fg = kind === 'soft' ? C.iris : kind === 'ghost' ? C.ink2 : '#fff';
  if (kind === 'primary' || kind === 'done') shadowed(g, k, { blur: 10, dy: 4, alpha: .18 * (1 - press), color: kind === 'done' ? '20,120,90' : '60,40,200' }, () => { g.fillStyle = fill; rr(g, x, y, w, h, h * .3); g.fill(); });
  else { g.fillStyle = fill; rr(g, x, y, w, h, h * .3); g.fill(); }
  if (kind === 'ghost') { g.strokeStyle = C.line2; g.lineWidth = 1.5; rr(g, x, y, w, h, h * .3); g.stroke(); }
  if (hover > 0) { g.fillStyle = `rgba(255,255,255,${.14 * hover})`; rr(g, x, y, w, h, h * .3); g.fill(); }
  if (press > 0) { g.fillStyle = `rgba(20,10,60,${.12 * press})`; rr(g, x, y, w, h, h * .3); g.fill(); }
  g.font = font(size, 800);
  const tw = g.measureText(text).width, gw = gl ? size * 1.5 : 0, x0 = cx - (tw + gw) / 2;
  if (gl) glyph(g, gl, x0 + size * .55, cy, size * .55, fg, { stroke: size * .15 });
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, x0 + gw, cy + size * .06); g.textBaseline = 'alphabetic';
  g.restore();
  return { x, y, w, h };
}

/** A check box: empty, then filled and ticked as p goes 0..1 (a pop, the stroke drawn). */
export function checkbox(g, cx, cy, r, p, color = C.mint) {
  const k = clamp01(p), pop = k > 0 ? 1 + Math.sin(Math.min(1, k * 1.7) * Math.PI) * .2 : 1;
  g.save(); g.translate(cx, cy); g.scale(pop, pop);
  g.strokeStyle = C.line2; g.lineWidth = r * .16; rr(g, -r, -r, r * 2, r * 2, r * .45); g.stroke();
  if (k > 0) {
    g.fillStyle = color; g.globalAlpha = Math.min(1, k * 3); rr(g, -r, -r, r * 2, r * 2, r * .45); g.fill(); g.globalAlpha = 1;
    const d = clamp01((k - .1) / .6), pts = [[-r * .45, 0], [-r * .12, r * .34], [r * .5, -r * .34]], l1 = .38;
    g.strokeStyle = '#fff'; g.lineWidth = r * .26; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(...pts[0]);
    if (d < l1) g.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * d / l1, pts[0][1] + (pts[1][1] - pts[0][1]) * d / l1);
    else { g.lineTo(...pts[1]); const e = (d - l1) / (1 - l1); g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * e, pts[1][1] + (pts[2][1] - pts[1][1]) * e); }
    g.stroke();
  }
  g.restore();
}

/** Greeked lines: rounded bars where the app would have text nobody needs to read. */
export function greek(g, x, y, w, n, { h = 9, gap = 2.1, color = C.line, seed = 1, last = .55 } = {}) {
  const r = rng(seed); g.fillStyle = color;
  for (let i = 0; i < n; i++) { const lw = w * (i === n - 1 ? last + r() * .2 : .74 + r() * .26); rr(g, x, y + i * h * gap, lw, h, h / 2); g.fill(); }
  return y + n * h * gap;
}

/** A text field: a well with a glyph, the typed value or a placeholder, a caret, a focus ring. */
export function field(g, x, y, w, h, { value = '', chars = Infinity, placeholder = '', glyph: gl = 'search', focus = 0, caret = false, size = h * .42 } = {}) {
  g.fillStyle = focus > 0 ? '#fff' : C.well; rr(g, x, y, w, h, h * .32); g.fill();
  if (focus > 0) { g.strokeStyle = `rgba(91,76,240,${.9 * focus})`; g.lineWidth = 2.2; rr(g, x, y, w, h, h * .32); g.stroke(); g.strokeStyle = `rgba(91,76,240,${.16 * focus})`; g.lineWidth = 7; rr(g, x - 2, y - 2, w + 4, h + 4, h * .36); g.stroke(); }
  if (gl) glyph(g, gl, x + h * .5, y + h / 2, h * .22, C.ink3, { stroke: h * .055 });
  const tx = x + (gl ? h * .9 : h * .4), shown = value.slice(0, Math.max(0, Math.floor(chars)));
  let end = tx;
  if (shown) { const b = line(g, shown, tx, y + h / 2 - size * .55, { size, weight: 700, color: C.ink, w: w - (tx - x) - h * .3 }); end = b.x + b.w; }
  else if (placeholder) line(g, placeholder, tx, y + h / 2 - size * .55, { size, weight: 600, color: C.ink3, w: w - (tx - x) - h * .3 });
  if (caret) { g.fillStyle = C.iris; rr(g, end + 2, y + h * .24, 2.6, h * .52, 1.3); g.fill(); }
  return { x, y, w, h, tx };
}

/**
 * A tooltip: a dark rounded label whose little point touches (x, y); it sits above that point
 * ('up', the default) or beside it ('right' / 'left'). Returns its box.
 */
export function tooltip(g, k, x, y, text, { size = 15, alpha = 1, side = 'up' } = {}) {
  g.save(); g.globalAlpha *= alpha; g.font = font(size, 800);
  const w = g.measureText(text).width + size * 1.4, h = size * 2, a = size * .5;
  // the pill sits above the anchor ('up') or beside it ('right' / 'left'), its arrow touching the anchor
  const bx = side === 'right' ? x + a : side === 'left' ? x - a - w : x - w / 2, by = side === 'up' ? y - h - a : y - h / 2;
  shadowed(g, k, { blur: 12, dy: 5, alpha: .2 }, () => {
    g.fillStyle = C.ink; rr(g, bx, by, w, h, h * .32); g.fill(); g.beginPath();
    if (side === 'up') { g.moveTo(x - size * .45, y - a - 1); g.lineTo(x, y); g.lineTo(x + size * .45, y - a - 1); }
    else { const e = side === 'right' ? x + a + 1 : x - a - 1; g.moveTo(e, y - size * .45); g.lineTo(x, y); g.lineTo(e, y + size * .45); }
    g.fill();
  });
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, bx + w / 2, by + h / 2 + size * .05); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.restore();
  return { x: bx, y: by, w, h };
}

/**
 * The app's own labels in German and English: a scene whose <html lang> starts with "en" gets the
 * English ones. tr('share') → 'Teilen' | 'Share'.
 */
const UI = {
  de: { home: 'Start', inbox: 'Posteingang', pages: 'Seiten', tasks: 'Aufgaben', maps: 'Karten', numbers: 'Zahlen', team: 'Team Nord', favs: 'FAVORITEN',
    fav1: 'Wochenplan', fav2: 'Reiseplan', fav3: 'Ideen', ask: 'Pim fragen', help: 'Hilfe und Touren', newPage: 'Neue Seite', search: 'Suchen', share: 'Teilen',
    untitled: 'Ohne Titel', draft: 'Entwurf', today: 'Heute', guides: 'Anleitungen', notes: 'Notizen', of: 'von', done: 'erledigt', next: 'Weiter', back: 'Zurück',
    finish: 'Fertig', skip: 'Überspringen', chart: 'Diagramm', sort: 'Sortieren', filter: 'Filter', name: 'Eintrag', value: 'Wert', shared: 'Geteilt', copied: 'Link kopiert',
    hello: 'Guten Morgen!', recent: 'Zuletzt geöffnet', place: 'Ort suchen', open: 'Öffnen', week: ['Mo', 'Di', 'Mi', 'Do', 'Fr'] },
  en: { home: 'Home', inbox: 'Inbox', pages: 'Pages', tasks: 'Tasks', maps: 'Maps', numbers: 'Numbers', team: 'Team North', favs: 'FAVOURITES',
    fav1: 'Week plan', fav2: 'Trip plan', fav3: 'Ideas', ask: 'Ask Pim', help: 'Help and tours', newPage: 'New page', search: 'Search', share: 'Share',
    untitled: 'Untitled', draft: 'Draft', today: 'Today', guides: 'Guides', notes: 'Notes', of: 'of', done: 'done', next: 'Next', back: 'Back',
    finish: 'Done', skip: 'Skip', chart: 'Chart', sort: 'Sort', filter: 'Filter', name: 'Item', value: 'Value', shared: 'Shared', copied: 'Link copied',
    hello: 'Good morning!', recent: 'Recently opened', place: 'Find a place', open: 'Open', week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
};
export const tr = key => (UI[(document.documentElement.lang || 'de').startsWith('en') ? 'en' : 'de'][key] ?? key);

const NAV = [['home', 'home'], ['inbox', 'inbox'], ['pages', 'page'], ['tasks', 'check'], ['maps', 'map'], ['numbers', 'chart']];

/**
 * Where everything of the app's frame is, per format (window units): the top bar, the side bar
 * (wide: names; square: glyphs; tall: none) with its pages, Neue Seite and the help, the search,
 * Share, and the content rect. Measures only; chrome() draws it.
 */
export function layoutOf(S) {
  const { F, ww, wh } = S, top = F.tall ? 76 : 66, side = F.wide ? 256 : F.square ? 78 : 0, my = top / 2, L = { nav: {}, top, side, my };
  if (side) {
    let y = top + 22 + (F.wide ? 54 : 0);
    const h = F.wide ? 42 : 52;
    for (const [id] of NAV) { L.nav[id] = { x: 12, y, w: side - 24, h }; y += h + (F.wide ? 4 : 8); }
    L.favs = y + 18;
    L.help = F.wide ? { x: 16, y: wh - 150, w: side - 32, h: 66 } : { x: 12, y: wh - 82, w: side - 24, h: 60 };
    if (F.wide) L.newPage = { x: 16, y: wh - 70, w: side - 32, h: 46 };
  }
  const bh = F.tall ? 44 : 40;
  if (F.tall) { L.share = { x: ww - 74, y: my - bh / 2, w: 52, h: bh }; L.search = { x: ww - 182, y: my - 22, w: 44, h: 44 }; L.me = [ww - 110, my]; }
  else {
    const sw = F.wide ? 112 : 104;
    L.share = { x: ww - 22 - sw, y: my - bh / 2, w: sw, h: bh };
    L.team = [0, 1, 2].map(i => [L.share.x - 30 - i * 24, my]);
    if (F.wide) L.search = { x: L.share.x - 30 - 72 - 290, y: my - 20, w: 270, h: 40 };
  }
  L.content = { x: side, y: top, w: ww - side, h: wh - top };
  return L;
}

/**
 * Draws the app's frame: the white ground, the side bar with its pages (`active` lit; `hover`
 * and `press` by id), the top bar with Kladde's mark and name, where we are (`crumb` / `page`),
 * the search, the team and Share. k: frame px per wu (for shadows). Returns layoutOf(S).
 */
export function chrome(g, S, { active = 'pages', crumb = tr('guides'), page = tr('newPage'), hover = {}, press = {}, time = 0, k = S.k0, search = null } = {}) {
  const { F, ww, wh } = S, L = layoutOf(S), { top, side, my } = L;
  g.fillStyle = C.paper; g.fillRect(0, 0, ww, wh);
  if (side) {
    g.fillStyle = C.side; g.fillRect(0, top, side, wh - top); g.fillStyle = C.line; g.fillRect(side - 1.2, top, 1.2, wh - top);
    if (F.wide) {
      const y = top + 22, wg = g.createLinearGradient(22, y, 54, y + 32); wg.addColorStop(0, '#ffb347'); wg.addColorStop(1, '#ff7a6b');
      g.fillStyle = wg; rr(g, 22, y, 32, 32, 10); g.fill();
      g.fillStyle = '#fff'; g.font = font(17, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 38, y + 17); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      line(g, tr('team'), 66, y + 6, { size: 17, weight: 900, color: C.ink });
      glyph(g, 'chev', side - 30, y + 16, 8, C.ink3, { stroke: 2.2 });
    }
    for (const [id, gl] of NAV) {
      const name = tr(id);
      const b = L.nav[id], on = id === active, cy = b.y + b.h / 2;
      if (on) shadowed(g, k, { blur: 8, dy: 2, alpha: .08 }, () => { g.fillStyle = '#fff'; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); });
      else if (hover[id]) { g.fillStyle = `rgba(91,76,240,${.08 * hover[id]})`; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); }
      const gx = F.wide ? 38 : side / 2;
      glyph(g, gl, gx, cy, F.wide ? 10 : 12, on ? C.iris : C.ink2, { stroke: F.wide ? 2.3 : 2.6 });
      if (F.wide) {
        line(g, name, 62, cy - 9, { size: 16.5, weight: on ? 900 : 700, color: on ? C.ink : C.ink2 });
        if (id === 'inbox') { g.fillStyle = C.coral; rr(g, side - 50, cy - 11, 26, 22, 11); g.fill(); g.fillStyle = '#fff'; g.font = font(13, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3', side - 37, cy + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
      } else if (id === 'inbox') { g.fillStyle = C.coral; g.beginPath(); g.arc(gx + 11, cy - 11, 5.5, 0, 7); g.fill(); }
    }
    const H = L.help;
    g.fillStyle = C.iris2; rr(g, H.x, H.y, H.w, H.h, 16); g.fill();
    if (F.wide) {
      let y = L.favs; line(g, tr('favs'), 26, y, { size: 12.5, weight: 900, color: C.ink3, track: .12 }); y += 30;
      for (const [n, t] of [[tr('fav1'), 'mint'], [tr('fav2'), 'sky'], [tr('fav3'), 'berry']]) {
        g.fillStyle = TAGS[t][0]; rr(g, 30, y + 5, 14, 14, 5); g.fill();
        line(g, n, 58, y + 1, { size: 15.5, weight: 700, color: C.ink2 }); y += 36;
      }
      face(g, H.x + 34, H.y + 35, 21, { time });
      line(g, tr('ask'), H.x + 66, H.y + 13, { size: 16, weight: 900, color: C.irisDeep });
      line(g, tr('help'), H.x + 66, H.y + 35, { size: 13, weight: 700, color: C.ink2 });
      const b = L.newPage;
      button(g, k, b.x, b.y, b.w, b.h, tr('newPage'), { kind: 'soft', glyph: 'plus', size: 16, press: press.newPage ?? 0, hover: hover.newPage ?? 0 });
    } else face(g, side / 2, H.y + H.h / 2 + 2, 19, { time });
  }
  // the top bar
  g.fillStyle = C.paper; g.fillRect(0, 0, ww, top); g.fillStyle = C.line; g.fillRect(0, top - 1.2, ww, 1.2);
  let x = 22;
  if (F.tall) { glyph(g, 'menu', 40, my, 13, C.ink2, { stroke: 2.8 }); x = 70; }
  logo(g, x, my - 17, 34);
  const nb = line(g, 'Kladde', x + 46, my - 12, { size: 21, weight: 900, color: C.ink });
  if (!F.tall) {
    let cx = nb.x + nb.w + 22;
    for (const [i, part] of (F.square ? [crumb] : [crumb, page]).entries()) {
      g.fillStyle = C.line2; g.font = font(17, 700); g.fillText('/', cx, my + 6); cx += 18;
      const b = line(g, part, cx, my - 10, { size: 16, weight: i ? 900 : 700, color: i ? C.ink : C.ink2, w: F.wide ? 260 : 150 });
      cx = b.x + b.w + 14;
    }
  }
  const sb = L.share;
  if (F.tall) {
    button(g, k, sb.x, sb.y, sb.w, sb.h, '', { kind: 'primary', glyph: 'share', size: 17, press: press.share ?? 0 });
    avatar(g, L.me[0], L.me[1], 18, 3, { online: true });
    g.fillStyle = C.well; rr(g, L.search.x, L.search.y, 44, 44, 14); g.fill(); glyph(g, 'search', L.search.x + 22, my, 10, C.ink2, { stroke: 2.4 });
  } else {
    button(g, k, sb.x, sb.y, sb.w, sb.h, tr('share'), { kind: 'primary', size: 16, press: press.share ?? 0, hover: hover.share ?? 0 });
    L.team.forEach(([ax, ay], i) => avatar(g, ax, ay, 16, [5, 9, 3][i], { online: i === 2 }));
    if (L.search) {
      const f = L.search;
      field(g, f.x, f.y, f.w, f.h, { placeholder: tr('search'), glyph: 'search', size: 15.5, ...(search ?? {}) });
      if (!search) {
        g.strokeStyle = C.line2; g.lineWidth = 1.4; rr(g, f.x + f.w - 40, my - 11, 24, 22, 6); g.stroke();
        g.fillStyle = C.ink3; g.font = font(13, 800); g.textAlign = 'center'; g.fillText('/', f.x + f.w - 28, my + 5); g.textAlign = 'left';
      }
    }
  }
  return L;
}

/** The column a page is set in, inside the content rect. */
export function column(S, L, { max = 980, pad } = {}) {
  const c = L.content, p = pad ?? (S.F.wide ? 70 : S.F.tall ? 46 : 52), w = Math.min(max, c.w - p * 2);
  return { x: c.x + (c.w - w) / 2, y: c.y, w, h: c.h };
}
