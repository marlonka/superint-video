/**
 * microgame rules: the clock of a microgame and the HUD around it.
 *
 * A microgame has one command word, a short time to play and a fuse that burns down while it is
 * played. `timing(props)` gives its clock from the speed (1 to 4: 104 to 156 BPM, the command held
 * shorter, the fuse shorter): the iris opens, a "faster" banner crosses when the speed went up, the
 * command slams in over a burst, holds, and shrinks into a tag at the top; then the fuse burns and
 * the game is played; when it is won the fuse stops, a stamp slams down and pops away, and a tick
 * joins the tag. `hud(root)` builds the HTML layer (level badge, command, stamp, banner, tick) once;
 * `drawHud()` paints the canvas parts (burst, hearts, fuse) and places the HTML for one frame.
 *
 * Every function is a pure function of time and its arguments.
 */
import { C, P, TAU, shape, line, tube, burst, dropped, gloss, flat, puff, speedLines, clamp, lerp, smooth, boing, outCubic, inCubic, outBack, stepRand } from './toon.js';

const BPM = [104, 120, 138, 156];

/** The props every microgame shares. Spread into a block's props, after its own. */
export const gameProps = (o = {}) => ({
  command: { type: 'text', default: o.command ?? 'Los!', label: 'Command word (shouted, one or two words)' },
  stamp: { type: 'text', default: o.stamp ?? 'Geschafft!', label: 'Stamp when won' },
  faster: { type: 'text', default: o.faster ?? 'Schneller!', label: 'Banner when the speed goes up' },
  stage: { type: 'number', default: o.stage ?? 1, min: 0, max: 99, label: 'Level number (0 = no badge)' },
  lives: { type: 'number', default: o.lives ?? 3, min: 0, max: 4, label: 'Hearts left (of 4; 0 = none)' },
  speed: { type: 'number', default: o.speed ?? 1, min: 1, max: 4, label: 'Speed 1–4 (tempo, fuse, command)' },
  speedup: { type: 'boolean', default: o.speedup ?? false, label: 'Show the "faster" banner first' },
  out: { type: 'number', default: 0, min: 0, label: 'Exit at second (0 = hold to the cut)' },
});

/**
 * The clock: beat (s), when the command slams (c0), tags (c1), when play starts (p0) and how long
 * the fuse burns (fuse, in beats × beat). `beats` is how many beats the fuse has.
 */
export function timing(props, beats = 8) {
  const v = clamp(Math.round(props.speed), 1, 4), beat = 60 / BPM[v - 1];
  const lead = props.speedup ? 1.15 : 0;
  const c0 = .3 + lead, c1 = c0 + 1.15 - .12 * (v - 1), p0 = c1 + .25;
  return { v, beat, lead, c0, c1, p0, beats, fuse: beats * beat, end: p0 + beats * beat };
}
/** The beat's bounce: 1 on the beat, falling to 0 before the next. */
export const pulse = (time, T) => { const k = ((time - T.p0) / T.beat % 1 + 1) % 1; return Math.exp(-k * 7); };

// ---------------------------------------------------------------- the HTML layer

const SVGNS = 'http://www.w3.org/2000/svg';
const chevrons = n => `<svg viewBox="0 0 ${n * 12 + 4} 16" width="${(n * 12 + 4) / 16 * 2.8}vmin" height="2.8vmin">${Array.from({ length: n }, (_, i) =>
  `<path d="M${2 + i * 12} 2 L${12 + i * 12} 8 L${2 + i * 12} 14 Z" fill="#ff2e7e" stroke="#1b1035" stroke-width="2.4" stroke-linejoin="round"/>`).join('')}</svg>`;

/** Builds the HUD's HTML once inside `ui` and returns its elements. */
export function hud(ui) {
  if (ui._hud) return ui._hud;
  const mk = (tag, cls, attrs = {}) => { const e = document.createElement(tag); e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); ui.appendChild(e); return e; };
  const badge = mk('div', 'badge');
  badge.innerHTML = '<span class="k">LEVEL</span><span class="n"></span><span class="v"></span>';
  const speedup = mk('p', 'speedup', { 'data-prop': 'faster' });
  const cmd = mk('p', 'cmd', { 'data-prop': 'command' });
  const tick = mk('div', 'tick');
  tick.innerHTML = `<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="17" fill="#1fc46a" stroke="#1b1035" stroke-width="4"/><path d="M11 20.5 L17.5 27 L29 13.5" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const stamp = mk('p', 'stamp', { 'data-prop': 'stamp' });
  return (ui._hud = { badge, speedup, cmd, tick, stamp, n: badge.querySelector('.n'), v: badge.querySelector('.v') });
}

const setText = (el, text) => { if (el.dataset.t !== text) { el.textContent = text; el.dataset.text = text; el.dataset.t = text; } };

/**
 * One frame of the HUD. S: the stage; H: hud(); T: timing(); o: {won (s, when the game was won,
 * or Infinity), at: [x, y] where the command slams (default: the frame's centre), stampAt: [x, y],
 * fuse: false to hide it, top: false to hide badge and hearts}. Draws the burst, the hearts and
 * the fuse on the canvas, places the HTML, and returns the actors' boxes.
 */
export function drawHud(S, H, T, time, props, o = {}) {
  const { u, w: W, h: Hh } = S, won = o.won ?? Infinity, out = exitOf(time, props);
  const top = o.top !== false, square = !S.wide && !S.tall;
  // in 1:1 the top row holds badge, tag and hearts side by side: all three a size smaller
  // level badge, top left; hearts, top right
  const bIn = boing(time - .2, 1.4, 6);
  H.badge.style.display = top && props.stage > 0 ? '' : 'none';
  setText(H.n, String(props.stage)); if (H.v.dataset.n !== String(T.v)) { H.v.innerHTML = chevrons(T.v); H.v.dataset.n = String(T.v); }
  const bp = 1 + .05 * pulse(time, T) * (time > T.p0 && time < Math.min(won, T.end) ? 1 : 0);
  H.badge.style.left = `${5.5 * u}px`; H.badge.style.top = `${5 * u}px`;
  H.badge.style.transform = `translateY(${(1 - bIn) * -14 * u}px) scale(${bp * (square ? .84 : 1)})`; H.badge.style.transformOrigin = '0 0';
  const hr = (square ? 2.2 : 2.6) * u, hearts = [];
  if (top && props.lives > 0) for (let i = 0; i < 4; i++) {
    const x = W - 5.5 * u - hr - i * (square ? 2.75 : 2.9) * hr, y = 5 * u + hr * 1.1, k = boing(time - .25 - i * .06, 1.4, 6);
    const full = 4 - i <= props.lives, s = (full ? 1 + .12 * pulse(time, T) * (time > T.p0 && time < Math.min(won, T.end) ? 1 : 0) : .86) * k;
    if (k <= 0) continue;
    dropped(S, () => shape(S, P.heart(x, y + (1 - k) * -10 * u, hr * s), full ? C.red : '#ffffff55', { lw: .85 }), .6);
    if (full) gloss(S, x - hr * .45 * s, y - hr * .35 * s, hr * .22 * s, hr * .12 * s, -.6, .8);
    hearts.push({ x: x - hr * 1.5, y: y - hr * 1.2, w: hr * 3, h: hr * 2.4 });
  }

  // the "faster" banner: speed lines and the word crossing the frame
  H.speedup.style.display = props.speedup ? '' : 'none';
  if (props.speedup) {
    setText(H.speedup, props.faster);
    const k = clamp((time - .1) / 1.05), x = W * (1.25 - 2.5 * (k < .3 ? outCubic(k / .3) * .5 : k > .75 ? .5 + inCubic((k - .75) / .25) * .5 : .5));
    if (k > 0 && k < 1) speedLines(S, time, { y0: Hh * .3, y1: Hh * .7, n: 22, alpha: .55 });
    H.speedup.style.fontSize = `${S.tall ? 13 : 12}vmin`;
    H.speedup.style.left = `${x - H.speedup.offsetWidth / 2}px`; H.speedup.style.top = `${Hh * .5 - H.speedup.offsetHeight / 2}px`;
    H.speedup.style.transform = `skewX(-12deg)`;
    H.speedup.style.opacity = k > 0 && k < 1 ? 1 : 0;
  }

  // the command: slams in over a burst, holds, then shrinks into a tag at the top
  setText(H.cmd, props.command);
  const at = o.at || [W / 2, Hh * .46];
  if (H.cmd.dataset.fit !== props.command + W) {
    const f0 = S.tall ? 17 : 16; H.cmd.style.fontSize = `${f0}vmin`;
    const room = (S.wide ? .7 : .86) * W;
    if (H.cmd.offsetWidth > room) H.cmd.style.fontSize = `${f0 * room / H.cmd.offsetWidth}vmin`;
    H.cmd.dataset.fit = props.command + W;
  }
  const cw = H.cmd.offsetWidth, ch = H.cmd.offsetHeight;
  const slam = boing(time - T.c0, 1.5, 7), tagK = outBack(clamp((time - T.c1) / .32), 1.4);
  const tagScale = Math.min(.42, 7 * u / ch, (S.wide ? 52 : S.tall ? 40 : 30) * u / cw), tagY = (S.tall ? 15 : 5.2) * u + ch * tagScale / 2;
  // in 1:1 the tag and its tick are centred together, clear of the hearts
  const ts = 5.4 * u, tagX = W / 2 - (square ? (1.6 * u + ts) / 2 : 0);
  const cx = lerp(at[0], tagX, tagK), cy = lerp(at[1], tagY, tagK);
  const sc = (time < T.c0 ? 0 : lerp(lerp(2.4, 1, slam), tagScale, tagK)) * (1 - out * .2);
  H.cmd.style.left = `${cx - cw / 2}px`; H.cmd.style.top = `${cy - ch / 2}px`;
  H.cmd.style.transform = `scale(${Math.max(0, sc)}) rotate(${lerp(-7, -3, tagK)}deg)`;
  H.cmd.style.opacity = time < T.c0 ? 0 : clamp(slam * 3);
  // its burst grows with the slam and shrinks away into the tag
  const br = Math.max(cw, ch * 2.2) * .62 * clamp(slam) * (1 - tagK);
  if (br > 1) dropped(S, () => burst(S, at[0], at[1], br, { n: 16, inner: .76, fill: C.sun, rot: time * .5 }));
  if (br > 1) burst(S, at[0], at[1], br * .74, { n: 16, inner: .8, fill: '#ffffff', rot: -time * .4 + .2, lw: .7 });

  // won: the stamp slams down and pops away; a tick joins the tag
  setText(H.stamp, props.stamp);
  const sa = o.stampAt || [W / 2, Hh * .5], sk = boing(time - won, 1.6, 7), sOut = clamp((time - won - 1.15) / .3);
  if (H.stamp.dataset.fit !== props.stamp + W) {
    const f0 = square ? 8.5 : 10; H.stamp.style.fontSize = `${f0}vmin`;
    if (H.stamp.offsetWidth > .8 * W) H.stamp.style.fontSize = `${f0 * .8 * W / H.stamp.offsetWidth}vmin`;
    H.stamp.dataset.fit = props.stamp + W;
  }
  H.stamp.style.left = `${sa[0] - H.stamp.offsetWidth / 2}px`; H.stamp.style.top = `${sa[1] - H.stamp.offsetHeight / 2}px`;
  H.stamp.style.transform = `scale(${lerp(2.2, 1, sk) * (1 + sOut * .5)}) rotate(-8deg)`;
  H.stamp.style.opacity = time < won ? 0 : clamp(sk * 3) * (1 - sOut);
  const tk = boing(time - won - .2, 1.6, 7);
  H.tick.style.width = H.tick.style.height = `${ts}px`;
  H.tick.style.left = `${tagX + cw * tagScale / 2 + 1.6 * u}px`; H.tick.style.top = `${tagY - ts / 2}px`;
  H.tick.style.transform = `scale(${Math.max(0, tk)})`; H.tick.style.opacity = time < won + .2 || tagK < 1 ? 0 : 1;

  // the fuse along the foot: it burns from the left toward the bomb on the beat, stops when won
  let fuseBox = null;
  if (o.fuse !== false) fuseBox = fuse(S, time, T, won, out);
  return { hearts, fuse: fuseBox, cmd: { x: cx - cw * sc / 2, y: cy - ch * sc / 2, w: cw * sc, h: ch * sc } };
}

/** How far the exit has gone (0..1) at time, from props.out. */
export const exitOf = (time, props) => props.out > 0 ? clamp((time - (props.out - .7)) / .8) : 0;

/**
 * The fuse: a rope with a knot on every beat from the left to a bomb at the right; the spark burns
 * along it while the game is played and dies in a puff when it is won.
 */
export function fuse(S, time, T, won, out) {
  const { u, w: W, h: Hh } = S, y = Hh - 5.2 * u, x0 = 6 * u, br = 3.1 * u, x1 = W - 6 * u - br * 2.2;
  const fin = boing(time - T.c1, 1.2, 6), fade = clamp((time - won - 1.6) / .5);
  if (fin <= 0 || fade >= 1) return null;
  const g = S.g; g.save(); g.globalAlpha = 1 - fade; g.translate(0, (1 - fin) * 12 * u);
  const p = clamp((Math.min(time, won) - T.p0) / T.fuse), sx = lerp(x0, x1, p);
  // the rope that is left, with its knots
  const pts = []; for (let x = sx; x <= x1 + .1; x += (x1 - x0) / 60) pts.push([x, y + Math.sin(x / (6 * u)) * .5 * u]);
  pts.push([x1, y], [x1 + br * .6, y - br * .7]);
  dropped(S, () => tube(S, pts, 1.2 * u, '#e9c28a', { lw: .8 }), .5);
  if (!S.mono) for (let i = 1; i < T.beats; i++) {
    const kx = lerp(x0, x1, i / T.beats); if (kx < sx + u) continue;
    shape(S, P.ellipse(kx, y + Math.sin(kx / (6 * u)) * .5 * u, .9 * u, 1.25 * u), '#d39a52', { lw: .7 });
  }
  // ash behind the spark
  if (!S.mono) { g.save(); g.globalAlpha *= .35; line(S, [[x0, y], [sx, y]], { w: .5 * u, c: C.ink }); g.restore(); }
  // the bomb
  const bx = x1 + br * 1.35, by = y - br * .2, shake = time < won && p > .75 ? Math.sin(time * 60) * .25 * u * (p - .75) * 4 : 0;
  dropped(S, () => { shape(S, P.circle(bx + shake, by, br), '#2a2140'); shape(S, P.rect(bx + shake - br * .35, by - br * 1.22, br * .7, br * .42, br * .1), '#8a94b8', { lw: .8 }); }, .6);
  gloss(S, bx + shake - br * .38, by - br * .38, br * .32, br * .18, -.7, .65);
  // the spark
  if (time >= T.p0 && time < won && p < 1) {
    const f = stepRand('spark', time, 14), r = (1.5 + .7 * f) * u;
    burst(S, sx, y, r * 1.6, { n: 9, inner: .45, fill: C.sun, rot: f * TAU, lw: .6 });
    flat(S, P.circle(sx, y, r * .55), '#ffffff');
    for (let i = 0; i < 4; i++) { const a = stepRand('sp', time, 14, i) * TAU, d = r * (1.6 + stepRand('sd', time, 14, i)); flat(S, P.circle(sx + Math.cos(a) * d, y + Math.sin(a) * d - u, .35 * u), C.sun); }
  }
  if (won < Infinity) puff(S, time, won, sx, y - u, 2.6 * u, { seed: 'fz', life: .8 });
  g.restore();
  return { x: x0, y: y - 2 * u, w: bx + br - x0, h: 4 * u };
}

/** The iris: the scene opens out of ink at the start and closes on (cx, cy) at the exit. */
export function iris(root, time, props, W, Hh, [cx, cy] = [W / 2, Hh / 2]) {
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, Hh - cy)) + 4;
  const open = outCubic(clamp(time / .42));
  let r = R * open;
  if (props.out > 0) {
    const k = time - (props.out - .75), u = Math.min(W, Hh) / 100;
    if (k > 0) r = k < .35 ? lerp(R, 13 * u, inCubic(k / .35)) : k < .6 ? 13 * u : lerp(13 * u, 0, clamp((k - .6) / .2));
  }
  root.style.clipPath = r >= R ? '' : `circle(${Math.max(0, r).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
}
