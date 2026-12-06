// The cursor: a rounded arrow of our own, ink with a white edge and a soft shadow, larger than a
// real one so it reads in a film. A weighted hand moves it along arcs that bow upwards, easing
// into each target; on a click it presses and a ring spreads from its tip. And the typing: words
// appear letter by letter at a hand's uneven pace.
import { clamp, weighted, hash, noise1, outCubic } from './m.js';

const travel = (a, b) => clamp(.38 + Math.hypot(b.x - a.x, b.y - a.y) / 1900, .42, 1.1);

/**
 * The cursor at `time` from keys [{ t, x, y, d, bend, click }] (window units): it rests at a key
 * and travels to the next over `d` seconds (default from the distance) ending at that key's t,
 * along an arc bowing upwards by `bend` of the distance (.16). `click`: a press `click` seconds
 * after arriving (true: .06). Returns { x, y, press }.
 */
export function pointer(keys, time) {
  let x = keys[0].x, y = keys[0].y;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i], d = b.d ?? travel(a, b), u = (time - (b.t - d)) / d;
    if (u <= 0) break;
    if (u >= 1) { x = b.x; y = b.y; continue; }
    const e = weighted(u), dist = Math.hypot(b.x - a.x, b.y - a.y);
    let nx = -(b.y - a.y), ny = b.x - a.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const bend = (b.bend ?? .16) * dist, cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
    x = (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * cx + e * e * b.x;
    y = (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * cy + e * e * b.y;
    break;
  }
  // the small unrest of a hand at rest
  x += noise1(time * .8 + 3) * 1.1; y += noise1(time * .7 + 11) * 1.1;
  return { x, y, press: pressAt(keys, time) };
}
/** The clicks of a path: [{ t, x, y }]. */
export const clicks = keys => keys.filter(k => k.click).map(k => ({ t: k.t + (k.click === true ? .06 : k.click), x: k.x, y: k.y }));
/** How far the button is pressed at `time` (0..1). */
export function pressAt(keys, time) {
  let p = 0;
  for (const c of clicks(keys)) { const u = (time - c.t) / .18; if (u > 0 && u < 1) p = Math.max(p, Math.sin(u * Math.PI)); }
  return p;
}
/** The time of the click at a key (seconds), for what the click sets off. */
export const clickTime = k => k.t + (k.click === true ? .06 : k.click);

/** The rings that spread from each click's point (window units). */
export function ripples(g, keys, time, color = '91,76,240') {
  for (const c of clicks(keys)) {
    for (const [lag, k] of [[0, 1], [.1, .6]]) {
      const age = time - c.t - lag;
      if (age <= 0 || age > .6) continue;
      const u = age / .6, r = 7 + 34 * outCubic(u);
      g.strokeStyle = `rgba(${color},${.55 * k * (1 - u)})`; g.lineWidth = 1.5 + 3 * (1 - u);
      g.beginPath(); g.arc(c.x, c.y, r, 0, 7); g.stroke();
      if (!lag) { g.fillStyle = `rgba(${color},${.16 * (1 - u)})`; g.beginPath(); g.arc(c.x, c.y, r * .8, 0, 7); g.fill(); }
    }
  }
}

function arrow(g, s) {
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, s * .88); g.lineTo(s * .22, s * .69); g.lineTo(s * .37, s * 1.0);
  g.lineTo(s * .53, s * .93); g.lineTo(s * .39, s * .63); g.lineTo(s * .66, s * .62); g.closePath();
}
/**
 * Draws the cursor with its tip at frame point (x, y), `s` px tall: pressed by `press`, with a
 * faint streak back along `trail` (earlier frame points) when it moves fast.
 */
export function drawCursor(g, x, y, s, { press = 0, alpha = 1, trail = [] } = {}) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
  const pts = [[x + s * .2, y + s * .45], ...trail.map(([tx, ty]) => [tx + s * .2, ty + s * .45])];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (Math.hypot(bx - ax, by - ay) < s * .15) break;
    g.strokeStyle = `rgba(29,27,46,${alpha * .07 * (1 - i / pts.length)})`; g.lineWidth = s * .5 * (1 - i / pts.length);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  g.globalAlpha = alpha;
  g.translate(x, y); const k = 1 - .14 * press; g.scale(k, k); g.rotate(-.04);
  g.shadowColor = 'rgba(30,20,70,.35)'; g.shadowBlur = s * .28; g.shadowOffsetX = s * .05; g.shadowOffsetY = s * .12;
  arrow(g, s); g.strokeStyle = '#fff'; g.lineWidth = s * .12; g.stroke();
  g.shadowColor = 'transparent'; g.fillStyle = '#1d1b2e'; g.fill();
  g.restore();
}

/**
 * Letters typed of `text` from t0 at about `cps` a second, at a hand's uneven pace (a little
 * longer after a space). Returns how many are shown.
 */
export function typed(text, t0, cps, time, seed = 1) {
  if (time < t0) return 0;
  let t = t0, n = 0;
  for (const ch of String(text)) {
    t += (.55 + .9 * hash(n * 3.1 + seed)) / cps + (ch === ' ' ? .35 / cps : 0);
    if (t > time) return n;
    n++;
  }
  return n;
}
/** When typing of `text` from t0 at `cps` is done (seconds). */
export function typedEnd(text, t0, cps, seed = 1) {
  let t = t0, n = 0;
  for (const ch of String(text)) { t += (.55 + .9 * hash(n * 3.1 + seed)) / cps + (ch === ' ' ? .35 / cps : 0); n++; }
  return t;
}
/** A text caret: steady while typing, then a slow blink. */
export const caretOn = (time, idleSince) => time < idleSince + .3 || ((time - idleSince) % 1.1) < .62;
