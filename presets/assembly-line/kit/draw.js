// The medium: a factory drawn flat in side elevation, every solid a rounded shape with one even ink
// line round it, a lighter band along its top and a darker one along its foot. Machines are painted
// the way plants paint them: light grey bodies, signal-blue doors and panels, signal yellow on every
// part that moves, a red stop button, a stack light, an amber segment display. Everything is drawn in
// world units (a row of the line is 100 units high) on a Canvas 2D context that already carries the
// camera; `px` is one screen pixel in world units, for hairlines.
import { clamp, TAU } from './kit.js';

/** The palette, named for what it paints (theme.css carries the same values as tokens). */
export const C = {
  wall: '#e8ebe8', wallSeam: '#dbe0dd', dado: '#dce2df', stripe: '#c6d5e2', floor: '#c9cecb', floorLine: '#b3bab6',
  ink: '#1d2428', paper: '#fbfcfa',
  body: '#dde1de', bodyLight: '#eef1ee', bodyShade: '#bcc3bf',
  panel: '#2f6fbf', panelLight: '#4f8bd6', panelShade: '#265b9e',
  move: '#f5b50e', moveLight: '#ffd35c', moveShade: '#d39500',
  stop: '#d9392b', go: '#2ea65a', wait: '#f39a1e',
  belt: '#2a2f34', cleat: '#475057', steel: '#a6aeb3', steelLight: '#c9d0d4', steelShade: '#7c868c',
  screen: '#142026', digit: '#ffb03a', digitOff: '#253338',
  glass: '#cfe4ef', glassLight: '#eaf4f9', card: '#c9a26b', cardShade: '#a9824f', cardLight: '#dfbf8f',
};

/** Line widths in world units: the ink round every solid, the finer ink of details. */
export const LW = { ink: .55, fine: .32 };

/** Lighter or darker version of a '#rrggbb' colour (k > 0 toward white, k < 0 toward black). */
export function tone(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
  const m = c.map(v => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return `#${m.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

/** A rounded rectangle path. */
export function rr(g, x, y, w, h, r = 2) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
}

/** Stroke the current path in ink. */
export function ink(g, w = LW.ink, color = C.ink) { g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }

/**
 * A solid block: filled, a light band along its top and a shade band along its foot (inside the
 * outline), then the ink line. o: fill, light, shade, r, top, foot (band heights), lw.
 */
export function block(g, x, y, w, h, o = {}) {
  const fill = o.fill || C.body, r = o.r ?? 2.2;
  rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill();
  if (o.bands !== false) {
    g.save(); rr(g, x, y, w, h, r); g.clip();
    const top = o.top ?? Math.min(1.6, h * .18), foot = o.foot ?? Math.min(2.6, h * .22);
    g.fillStyle = o.light || tone(fill, .38); g.fillRect(x, y, w, top);
    g.fillStyle = o.shade || tone(fill, -.16); g.fillRect(x, y + h - foot, w, foot);
    g.restore();
  }
  rr(g, x, y, w, h, r); ink(g, o.lw ?? LW.ink);
}

/** A disc with a light crescent on its upper left and the ink line. */
export function disc(g, x, y, r, o = {}) {
  const fill = o.fill || C.steel;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill();
  if (o.bands !== false && r > 1.2) {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    g.beginPath(); g.arc(x - r * .28, y - r * .28, r * .95, 0, TAU); g.arc(x, y, r * 1.2, 0, TAU, true);
    g.fillStyle = o.shade || tone(fill, -.18); g.fill('evenodd');
    g.restore();
  }
  g.beginPath(); g.arc(x, y, r, 0, TAU); ink(g, o.lw ?? LW.ink);
}

/** A screw head: a small steel dot with a slot. */
export function bolt(g, x, y, r = .75) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = C.steelLight; g.fill(); ink(g, LW.fine * .8);
  g.beginPath(); g.moveTo(x - r * .55, y + r * .2); g.lineTo(x + r * .55, y - r * .2); ink(g, LW.fine * .7);
}

/** Vent slots: n rounded bars in a row from (x, y), each w × h. */
export function vents(g, x, y, n = 3, w = 1, h = 5, gap = 1.1) {
  for (let i = 0; i < n; i++) { rr(g, x + i * (w + gap), y, w, h, w / 2); g.fillStyle = tone(C.ink, .25); g.fill(); }
}

/** A lamp lens: lit (with a soft glow) or dark. */
export function lamp(g, x, y, r, color, on = 1) {
  if (on > 0) {
    const gr = g.createRadialGradient(x, y, r * .3, x, y, r * 3.2);
    gr.addColorStop(0, color + 'aa'); gr.addColorStop(1, color + '00');
    g.globalAlpha *= clamp(on); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 3.2, 0, TAU); g.fill(); g.globalAlpha /= clamp(on) || 1;
  }
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = on > .5 ? tone(color, .25) : tone(color, -.55); g.fill();
  if (on > .5) { g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .38, 0, TAU); g.fillStyle = '#ffffffb0'; g.fill(); }
  g.beginPath(); g.arc(x, y, r, 0, TAU); ink(g, LW.fine);
}

/** A stack light on a short pole, its foot at (x, y): red, amber, green from the top; `state` lights one. */
export function stackLight(g, x, y, state, h = 11) {
  const w = 3.2, seg = (h - 3) / 3;
  rr(g, x - .5, y - 3, 1, 3, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine);
  const cols = { stop: C.stop, wait: C.wait, go: C.go };
  ['stop', 'wait', 'go'].forEach((k, i) => {
    const yy = y - 3 - (3 - i) * seg, on = state === k;
    rr(g, x - w / 2, yy, w, seg, .8);
    g.fillStyle = on ? tone(cols[k], .2) : tone(cols[k], -.5); g.fill();
    if (on) {
      const gr = g.createRadialGradient(x, yy + seg / 2, .5, x, yy + seg / 2, 7);
      gr.addColorStop(0, cols[k] + '70'); gr.addColorStop(1, cols[k] + '00');
      g.fillStyle = gr; g.fillRect(x - 7, yy + seg / 2 - 7, 14, 14);
      rr(g, x - w / 2 + .5, yy + .5, .9, seg - 1, .4); g.fillStyle = '#ffffff90'; g.fill();
    }
    rr(g, x - w / 2, yy, w, seg, .8); ink(g, LW.fine);
  });
  rr(g, x - w / 2 - .3, y - h - .9, w + .6, 1.2, .5); g.fillStyle = C.ink; g.fill();
}

/** A red mushroom stop button on a yellow plate. */
export function stopButton(g, x, y, r = 1.7) {
  rr(g, x - r * 1.55, y - r * 1.55, r * 3.1, r * 3.1, .7); g.fillStyle = C.move; g.fill(); ink(g, LW.fine);
  disc(g, x, y, r, { fill: C.stop, lw: LW.fine });
}

/** Yellow and black stripes at 45 degrees inside a rectangle (guards, edges); phase shifts them. */
export function hazard(g, x, y, w, h, phase = 0, band = 2.2) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = C.move; g.fillRect(x, y, w, h);
  g.fillStyle = C.ink;
  const s = band * 2, start = Math.floor((x - h - phase) / s) * s + phase;
  for (let u = start; u < x + w + h; u += s) {
    g.beginPath(); g.moveTo(u, y + h); g.lineTo(u + band, y + h); g.lineTo(u + band + h, y); g.lineTo(u + h, y); g.closePath(); g.fill();
  }
  g.restore();
}

// segment layout: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '' };

/** Width of a segment string at digit height h (dots and commas are narrow). */
export const segWidth = (s, h) => [...String(s)].reduce((a, ch) => a + (ch === '.' || ch === ',' || ch === ':' ? h * .28 : h * .76), 0);

// the bloom round a lit segment: stroke widths (in segment thicknesses) and their opacities
const GLOW = [[3.2, .035], [2.3, .05], [1.5, .07], [.8, .1]];

/**
 * Seven-segment digits, the way a plant's displays show counts: unlit segments faintly visible,
 * lit ones in amber with a little bloom. (x, y) is the top left; dots, commas and colons are narrow.
 */
export function seg(g, str, x, y, h, o = {}) {
  const on = o.on || C.digit, off = o.off || C.digitOff, w = h * .46, t = h * .12, sk = h * .08, a0 = g.globalAlpha;
  let cx = x;
  const bar = (x0, y0, x1, y1, glow) => {
    const horiz = Math.abs(y1 - y0) < 1e-6, half = t / 2;
    g.beginPath();
    if (horiz) { g.moveTo(x0 + half, y0); g.lineTo(x0 + t, y0 - half); g.lineTo(x1 - t, y0 - half); g.lineTo(x1 - half, y0); g.lineTo(x1 - t, y0 + half); g.lineTo(x0 + t, y0 + half); }
    else { g.moveTo(x0, y0 + half); g.lineTo(x0 + half, y0 + t); g.lineTo(x1 + half, y1 - t); g.lineTo(x1, y1 - half); g.lineTo(x1 - half, y1 - t); g.lineTo(x0 - half, y0 + t); }
    g.closePath();
    // the glow is a few wide, faint strokes (GLOW), not shadowBlur, so every frame comes out the same
    if (glow) {
      g.lineJoin = 'round'; g.strokeStyle = on;
      for (const [wd, al] of GLOW) { g.globalAlpha = a0 * al; g.lineWidth = t * wd; g.stroke(); }
      g.globalAlpha = a0;
    }
    g.fill();
  };
  for (const ch of String(str)) {
    if (ch === '.' || ch === ',') {
      g.fillStyle = on; g.beginPath(); g.arc(cx + h * .1, y + h - t * .5, t * .6, 0, TAU); g.fill();
      if (ch === ',') { g.beginPath(); g.moveTo(cx + h * .1 + t * .4, y + h); g.lineTo(cx + h * .02, y + h + t * 1.3); g.lineWidth = t * .6; g.strokeStyle = on; g.stroke(); }
      cx += h * .28; continue;
    }
    if (ch === ':') { g.fillStyle = on; for (const yy of [.3, .72]) { g.beginPath(); g.arc(cx + h * .12, y + h * yy, t * .55, 0, TAU); g.fill(); } cx += h * .28; continue; }
    const lit = SEG[ch] ?? '';
    // corner points, skewed a little to the right as segment displays are
    const P = (u, v) => [cx + u * w + (1 - v) * sk, y + v * h];
    const segs = { a: [P(0, 0), P(1, 0)], b: [P(1, 0), P(1, .5)], c: [P(1, .5), P(1, 1)], d: [P(0, 1), P(1, 1)], e: [P(0, .5), P(0, 1)], f: [P(0, 0), P(0, .5)], g: [P(0, .5), P(1, .5)] };
    for (const k of 'abcdefg') {
      const [[x0, y0], [x1, y1]] = segs[k], isOn = lit.includes(k);
      g.fillStyle = isOn ? on : off;
      bar(x0, y0, x1, y1, isOn && o.glow !== false);
    }
    cx += h * .76;
  }
  return cx - x;
}

/** A dark display with an ink frame, a faint glass sheen. */
export function screen(g, x, y, w, h, r = 1) {
  rr(g, x, y, w, h, r); g.fillStyle = C.screen; g.fill();
  g.save(); rr(g, x, y, w, h, r); g.clip();
  g.fillStyle = '#ffffff0d'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * .55, y); g.lineTo(x + w * .3, y + h); g.lineTo(x, y + h); g.fill();
  g.restore();
  rr(g, x, y, w, h, r); ink(g, LW.fine);
}

/** A round dial with twelve ticks and one hand at angle a (0 = up, clockwise), a coloured sweep behind it. */
export function dial(g, x, y, r, a, o = {}) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = o.face || C.paper; g.fill();
  if (o.sweep) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * .86, -Math.PI / 2, -Math.PI / 2 + a); g.closePath(); g.fillStyle = o.sweep; g.fill(); }
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * TAU, r0 = r * (i % 3 ? .8 : .7);
    g.beginPath(); g.moveTo(x + Math.sin(t) * r0, y - Math.cos(t) * r0); g.lineTo(x + Math.sin(t) * r * .9, y - Math.cos(t) * r * .9); ink(g, i % 3 ? LW.fine * .6 : LW.fine * .9);
  }
  g.beginPath(); g.moveTo(x - Math.sin(a) * r * .15, y + Math.cos(a) * r * .15); g.lineTo(x + Math.sin(a) * r * .78, y - Math.cos(a) * r * .78);
  ink(g, LW.fine * 1.4, o.hand || C.stop);
  g.beginPath(); g.arc(x, y, r * .1, 0, TAU); g.fillStyle = C.ink; g.fill();
  g.beginPath(); g.arc(x, y, r, 0, TAU); ink(g, LW.fine * 1.2);
}

/** A cable hanging between two points with a little sag. */
export function cable(g, x0, y0, x1, y1, sag = 4, w = .8) {
  g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0, y0 + sag, x1, y1 + sag, x1, y1);
  g.lineWidth = w; g.strokeStyle = C.ink; g.lineCap = 'round'; g.stroke();
}

/** Text in the canvas, in the film's faces: Nunito for words, JetBrains Mono for figures. */
export function text(g, s, x, y, o = {}) {
  const size = o.size || 4, weight = o.weight || 800, face = o.mono ? "'JetBrains Mono', monospace" : "'Nunito', sans-serif";
  g.font = `${weight} ${size}px ${face}`; g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle';
  g.fillStyle = o.color || C.ink;
  if (o.track) { try { g.letterSpacing = `${o.track * size}px`; } catch (e) { /* older canvases */ } }
  g.fillText(String(s), x, y);
  const w = g.measureText(String(s)).width;
  if (o.track) { try { g.letterSpacing = '0px'; } catch (e) { /* older canvases */ } }
  return w;
}
export function measure(g, s, size, o = {}) {
  g.font = `${o.weight || 800} ${size}px ${o.mono ? "'JetBrains Mono', monospace" : "'Nunito', sans-serif"}`;
  if (o.track) { try { g.letterSpacing = `${o.track * size}px`; } catch (e) { /* older canvases */ } }
  const w = g.measureText(String(s)).width;
  if (o.track) { try { g.letterSpacing = '0px'; } catch (e) { /* older canvases */ } }
  return w;
}
