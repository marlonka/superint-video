/**
 * microgame medium: flat toon on one Canvas2D stage.
 *
 * Every shape goes through `shape()`: its path is stroked first in ink at twice the line width and
 * filled after, so each solid carries one even line on its outside whatever lies on top of it.
 * `dropped(S, draw)` draws a figure twice, once flat in the ground's shadow colour and pushed down
 * to the right, once in colour: the one hard shadow of the medium. Behind every game turns a
 * sunburst with a halftone that thickens toward the edges (`backdrop()`). The cast (the hero, fans,
 * the boss robot) and the things of the games (stars, crates, platforms, the strongman tower, a
 * lighthouse, houses, trees, clouds, the sea) are built here from the same few shapes.
 *
 * Every function is a pure function of its arguments and `t`: seeking backwards gives the same frame.
 */
import { random } from '/runtime/scene.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const outCubic = t => 1 - Math.pow(1 - clamp(t), 3);
export const inCubic = t => Math.pow(clamp(t), 3);
export const inOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const outBack = (t, k = 1.8) => { t = clamp(t) - 1; return 1 + t * t * ((k + 1) * t + k); };
/** A spring from 0 to 1 that overshoots and settles: the medium's arrival. */
export const boing = (t, f = 1.6, d = 6) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * f * t);
/** A stepped random number in 0..1 that changes `rate` times a second (flicker, sparks). */
export const stepRand = (seed, t, rate = 12, k = 0) => random(seed, Math.floor(t * rate) * 7 + k);

// ---------------------------------------------------------------- colour

export const C = {
  ink: '#1b1035', paper: '#fff8ec', white: '#ffffff', hot: '#ff2e7e', sun: '#ffd21f', orange: '#ff7a2f', cobalt: '#2b4dff',
  aqua: '#22d3ee', lime: '#8be04e', mint: '#2fe0b0', violet: '#5a26d9', red: '#ff3b3b', good: '#1fc46a', sky: '#2fa8ff',
  pink: '#ff9ac4', lilac: '#b79bff', tan: '#f2b36b', wood: '#c9783e', grey: '#c9c2d9', cream: '#ffe7b8', night: '#24104f',
};
/** The ground of each game: its colour, the sunburst's rays and the halftone's dots. */
export const LOOKS = {
  title: { ground: '#5a26d9', ray: '#6633e6', dot: '#7a4cf2' },
  catch: { ground: '#2fa8ff', ray: '#47b4ff', dot: '#6cc6ff' },
  smash: { ground: '#ff3d7f', ray: '#ff5590', dot: '#ff77a8' },
  jump: { ground: '#10bfa0', ray: '#22cbad', dot: '#45d9be' },
  stack: { ground: '#7fd23f', ray: '#8edb52', dot: '#a5e673' },
  find: { ground: '#8fd8ff', ray: '#9fdfff', dot: '#b6e8ff' },
  boss: { ground: '#24104f', ray: '#2f1866', dot: '#40227f' },
  outro: { ground: '#ffc21f', ray: '#ffcd45', dot: '#ffd96e' },
};

const rgb = hex => { const n = parseInt(String(hex).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mixes two hex colours (0 → a, 1 → b) into a hex colour. */
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- the stage

/**
 * One stage per scene: `S.u` is 1 vmin, `S.lw` the ink line (0.55 vmin, 6 px at 1080p), `S.drop`
 * the hard shadow's offset. `S.look` is set by `backdrop()`; its ground mixed with ink is the
 * shadow colour.
 */
export function stage(canvas, w, h) {
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  const u = Math.min(w, h) / 100, a = w / h;
  return { g, w, h, u, wide: a > 1.2, tall: a < .8, lw: .55 * u, drop: .85 * u, mono: null, shadow: mix(LOOKS.title.ground, C.ink, .45), look: LOOKS.title };
}

/** Strokes the path in ink (outside line), then fills it. o.lw scales the line; o.line false: no line. */
export function shape(S, path, fill, o = {}) {
  const g = S.g, lw = (o.lw ?? 1) * S.lw;
  g.beginPath(); path(g);
  if (o.line !== false && lw > 0) {
    g.lineWidth = lw * 2; g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = S.mono || o.ink || C.ink; g.stroke();
  }
  if (fill) { g.fillStyle = S.mono || fill; g.fill(o.rule || 'nonzero'); }
  // The moulded lip follows the actual contour, including a bent limb.
  // Clip first so neither pass fattens the silhouette or the cast shadow.
  if (!S.mono && fill && o.rim && lw > 0) {
    g.save();
    g.clip(o.rule || 'nonzero');
    g.lineWidth = lw * 3.2;
    g.strokeStyle = 'rgba(45,18,85,.26)';
    g.translate(-lw * .85, -lw);
    g.beginPath(); path(g); g.stroke();
    g.translate(lw * 1.8, lw * 2.45);
    g.lineWidth = lw * 1.4;
    g.strokeStyle = 'rgba(255,255,255,.62)';
    g.beginPath(); path(g); g.stroke();
    g.restore();
  }
}
/** An open ink line (arms, legs, ropes): o.w its width, o.c its colour. */
export function line(S, pts, o = {}) {
  const g = S.g;
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.lineWidth = o.w ?? S.lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = S.mono || o.c || C.ink; g.stroke();
}
/** A shape with an outline and an inner colour line (a rope, a pole): ink, then colour on top. */
export function tube(S, pts, w, fill, o = {}) {
  line(S, pts, { w: w + 2 * S.lw * (o.lw ?? 1) });
  if (!S.mono) line(S, pts, { w, c: fill });
}
/** A flat accent that has no line and no shadow (gloss, blush, pattern): skipped in the shadow pass. */
export function flat(S, path, fill, alpha = 1) {
  if (S.mono) return;
  const g = S.g; g.save(); g.globalAlpha *= alpha; g.beginPath(); path(g); g.fillStyle = fill; g.fill(); g.restore();
}
/** Draws a figure in its hard shadow, then in colour. k scales the offset (things in the air throw further). */
export function dropped(S, draw, k = 1) {
  const g = S.g;
  g.save(); g.translate(S.drop * k, S.drop * k); S.mono = S.shadow; draw(); S.mono = null; g.restore();
  draw();
}

// paths
export const P = {
  circle: (x, y, r) => g => g.arc(x, y, Math.max(0, r), 0, TAU),
  ellipse: (x, y, rx, ry, rot = 0) => g => g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU),
  rect: (x, y, w, h, r = 0) => g => r ? g.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)) : g.rect(x, y, w, h),
  poly: pts => g => { pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); },
  star: (x, y, r1, r2, n = 5, rot = -Math.PI / 2) => P.poly(Array.from({ length: n * 2 }, (_, i) => {
    const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1; return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  })),
  /** a smooth closed curve through the midpoints of pts (a blob) */
  blob: pts => g => {
    const n = pts.length, m = i => { const a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    g.moveTo(...m(0));
    for (let i = 1; i <= n; i++) { const p = pts[i % n], q = m(i); g.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
    g.closePath();
  },
  heart: (x, y, r) => g => {
    g.moveTo(x, y + r * .95);
    g.bezierCurveTo(x - r * 1.5, y - r * .05, x - r * .75, y - r * 1.15, x, y - r * .42);
    g.bezierCurveTo(x + r * .75, y - r * 1.15, x + r * 1.5, y - r * .05, x, y + r * .95);
    g.closePath();
  },
};

/** Several circles as one outlined shape (clouds, bushes, crowns): all lines first, then all fills. */
export function cluster(S, circles, fill, o = {}) {
  const g = S.g, lw = (o.lw ?? 1) * S.lw;
  g.beginPath(); for (const [x, y, r] of circles) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  g.lineWidth = lw * 2; g.strokeStyle = S.mono || C.ink; g.stroke();
  g.fillStyle = S.mono || fill; g.fill();
}

/** A white gloss on the upper left of a round thing. */
export const gloss = (S, x, y, rx, ry, rot = -.5, a = .75) => flat(S, P.ellipse(x, y, rx, ry, rot), '#ffffff', a);

// ---------------------------------------------------------------- the ground

/**
 * The game's ground: flat colour, rays turning slowly round (cx, cy), and a halftone of dots that
 * grow toward the edges. Sets S.look and the shadow colour.
 */
export function backdrop(S, look, t, { cx = S.w / 2, cy = S.h / 2, rays = 18, spin = .04, dots = true } = {}) {
  const g = S.g;
  S.look = look; S.shadow = mix(look.ground, C.ink, .42);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = look.ground; g.fillRect(0, 0, S.w, S.h);
  const R = Math.hypot(S.w, S.h), a0 = t * spin;
  g.fillStyle = look.ray; g.beginPath();
  for (let i = 0; i < rays; i++) {
    const a = a0 + i * TAU / rays, b = a + TAU / rays / 2;
    g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R); g.closePath();
  }
  g.fill();
  if (!dots) return;
  const sp = 3.4 * S.u, far = Math.hypot(Math.max(cx, S.w - cx), Math.max(cy, S.h - cy));
  g.fillStyle = look.dot; g.beginPath();
  for (let y = sp / 2; y < S.h; y += sp) for (let x = (Math.round(y / sp) % 2) * sp / 2; x < S.w + sp; x += sp) {
    const r = sp * .28 * smooth(.3, 1, Math.hypot(x - cx, y - cy) / far);
    if (r > .5) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  }
  g.fill();
}

/** Dots inside a path (the shaded side of a thing, a printed pattern). */
export function halftone(S, path, color, sp, r) {
  if (S.mono) return;
  const g = S.g; g.save(); g.beginPath(); path(g); g.clip();
  g.fillStyle = color; g.beginPath();
  for (let y = 0; y < S.h + sp; y += sp) for (let x = (Math.round(y / sp) % 2) * sp / 2; x < S.w + sp; x += sp) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  g.fill(); g.restore();
}

/** A spiky burst (behind a command word, a hit, a bell). */
export function burst(S, x, y, r, { n = 14, inner = .72, fill = C.sun, rot = 0, lw = 1 } = {}) {
  shape(S, P.star(x, y, r, r * inner, n, rot), fill, { lw });
}

/** Confetti thrown from (x, y) at t0: flat paper bits under gravity, deterministic per seed. */
export function confetti(S, t, t0, x, y, { n = 40, seed = 'c', speed = 1, spread = 1, colors = [C.sun, C.hot, C.aqua, C.lime, C.cobalt, C.white], life = 2.6 } = {}) {
  const dt = t - t0; if (dt <= 0 || dt > life) return;
  const g = S.g, u = S.u;
  for (let i = 0; i < n; i++) {
    const r = k => random(`${seed}`, i * 9 + k);
    const a = -Math.PI / 2 + (r(0) - .5) * 2.4 * spread, v = (38 + r(1) * 46) * u * speed;
    // Integrate drag from launch, then a lateral flutter as each piece falls.
    // The closed form also works when the editor seeks into the burst.
    const drag = .78 + r(8) * .68;
    const flight = (1 - Math.exp(-drag * dt)) / drag;
    const fall = (dt - flight) * 80 * u / drag;
    const flutter = Math.sin(dt * (6 + r(5) * 6) + r(6) * TAU);
    const px = x + Math.cos(a) * v * flight * .64 + 2 * u * flutter * smooth(.2, .75, dt);
    const py = y + Math.sin(a) * v * flight * .64 + fall;
    const s = (1 + r(2) * 1.2) * u, spin = (r(3) - .5) * 14;
    g.save(); g.translate(px, py); g.rotate(spin * dt + r(4) * TAU); g.scale(1, Math.cos(dt * (6 + r(5) * 6) + r(6) * TAU));
    g.globalAlpha = 1 - smooth(life - .5, life, dt);
    const paper = colors[Math.floor(r(7) * colors.length)];
    g.fillStyle = paper; g.fillRect(-s, -s * .55, 2 * s, 1.1 * s);
    g.fillStyle = flutter > 0 ? 'rgba(255,255,255,.48)' : 'rgba(43,14,92,.26)';
    g.fillRect(0, -s * .55, s, 1.1 * s);
    g.restore();
  }
}

/** A puff of smoke or dust at t0 that grows and fades. */
export function puff(S, t, t0, x, y, r, { n = 5, seed = 'p', fill = C.paper, life = .7 } = {}) {
  const dt = t - t0; if (dt <= 0 || dt > life) return;
  const k = dt / life, g = S.g;
  g.save(); g.globalAlpha = 1 - k * k;
  cluster(S, Array.from({ length: n }, (_, i) => {
    const a = i / n * TAU + random(seed, i) * .6, d = r * (.4 + .9 * outCubic(k));
    return [x + Math.cos(a) * d, y + Math.sin(a) * d * .7 - k * r * .6, r * (.45 + .25 * random(seed, i + 9)) * (1 - .5 * k)];
  }), fill, { lw: .7 });
  g.restore();
}

/** Speed lines across the frame (the speed-up banner, a dash). */
export function speedLines(S, t, { y0 = 0, y1 = S.h, n = 16, color = '#ffffff', alpha = .5, seed = 's' } = {}) {
  if (S.mono) return;
  const g = S.g; g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const r = k => random(seed, i * 5 + k), y = y0 + (y1 - y0) * r(0), len = (20 + r(1) * 40) * S.u, v = (220 + r(2) * 200) * S.u;
    const x = ((r(3) * 2 * S.w - t * v) % (2 * S.w) + 2 * S.w) % (2 * S.w) - len;
    g.fillRect(x, y, len, (.35 + r(4) * .5) * S.u);
  }
  g.restore();
}

// ---------------------------------------------------------------- the cast

const HERO = { body: '#ff7a2f', belly: '#ffe7b8', band: '#2b4dff', shoe: '#2b4dff', glove: '#ffffff', star: '#ffd21f', blush: '#ff4f6d' };

/**
 * The hero: an orange bean with a cobalt headband whose two tails fly behind, a cream belly with a
 * yellow star, white gloves and cobalt shoes. (x, y) is between the feet, s the height of the body.
 * o: {t, dir (1 right, -1 left), lean, squash, run (cycle phase in turns, or null), air (0..1 tuck),
 *     arms: 'idle'|'up'|'cheer'|'swing'|'throw'|'point'|'catch', swing (0..1 for swing/throw),
 *     face: 'happy'|'focus'|'wow'|'grin'|'ouch', look: [x, y], blink (0..1), hold: draw(handL, handR)}
 */
export function hero(S, x, y, s, o = {}) {
  const g = S.g, t = o.t ?? 0, dir = o.dir ?? 1, sq = o.squash ?? 0;
  g.save(); g.translate(x, y); g.rotate(o.lean ?? 0); g.scale(dir * (1 + sq * .45), 1 - sq * .45);
  const lw = S.lw, limb = .07 * s;
  // legs and shoes
  const feet = [0, 1].map(k => {
    if (o.air) { const a = o.air; return [lerp(k ? .13 : -.13, k ? .12 : -.06, a) * s, -lerp(0, k ? .13 : .07, a) * s]; }
    if (o.run != null) { const ph = (o.run + k * .5) * TAU; return [.17 * s * Math.sin(ph), -.1 * s * Math.max(0, -Math.cos(ph))]; }
    return [(k ? .13 : -.13) * s, 0];
  });
  const hips = [[-.1 * s, -.2 * s], [.1 * s, -.2 * s]];
  const leg = k => { tube(S, [hips[k], [feet[k][0], feet[k][1] - .05 * s]], limb, C.ink, { lw: 0 }); shape(S, P.ellipse(feet[k][0] + .045 * s, feet[k][1] - .045 * s, .105 * s, .062 * s), HERO.shoe, { rim: true }); };
  // arms: shoulders on the body's edge, hands from the pose
  const sh = [[-.24 * s, -.5 * s], [.24 * s, -.5 * s]];
  const sw = o.swing ?? 0, bob = Math.sin(t * 6) * .02 * s;
  const hands = (() => {
    switch (o.arms) {
      case 'up': return [[-.2 * s, -1.02 * s], [.2 * s, -1.02 * s]];
      case 'catch': return [[-.27 * s, -.98 * s], [.27 * s, -.98 * s]];
      case 'cheer': { const w = Math.sin(t * 10) * .05 * s; return [[-.44 * s, -.98 * s + w], [.44 * s, -.98 * s - w]]; }
      case 'point': return [[-.36 * s, -.3 * s], [.52 * s, -.72 * s]];
      case 'swing': { const a = lerp(-2.5, .55, sw); return [[.12 * s + Math.cos(a) * .38 * s, -.48 * s + Math.sin(a) * .38 * s], [.18 * s + Math.cos(a) * .34 * s, -.5 * s + Math.sin(a) * .34 * s]]; }
      case 'throw': { const a = lerp(-2.6, .2, sw); return [[-.34 * s, -.36 * s], [.1 * s + Math.cos(a) * .44 * s, -.6 * s + Math.sin(a) * .44 * s]]; }
      default: { const r = o.run != null ? Math.sin(o.run * TAU) * .12 * s : 0; return [[-.36 * s - r * .3, -.3 * s + bob + r], [.36 * s + r * .3, -.3 * s + bob - r]]; }
    }
  })();
  const arm = k => {
    const [a, b] = [sh[k], hands[k]], m = [(a[0] + b[0]) / 2 + (k ? .06 : -.06) * s, (a[1] + b[1]) / 2 + .04 * s];
    g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], b[0], b[1]);
    g.lineWidth = limb; g.lineCap = 'round'; g.strokeStyle = S.mono || C.ink; g.stroke();
    shape(S, P.circle(b[0], b[1], .078 * s), HERO.glove, { lw: .8 });
  };
  // the headband's tails, behind the body
  const by = -.77 * s, kx = -.26 * s, wave = t * 10 + (o.run ?? 0) * 6, fly = o.run != null || o.air ? 1 : .45;
  for (let k = 0; k < 2; k++) {
    const pts = [], len = (.4 + k * .08) * s, droop = (k ? .26 : .14) * (1.2 - fly);
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      pts.push([kx - f * len * (.55 + .45 * fly), by + f * droop * s + (k ? .03 : -.02) * s + Math.sin(wave - f * 4.5 + k * 1.3) * .06 * s * f]);
    }
    const w = i => (.04 - .02 * i / 8) * s;
    const poly = pts.map(([px, py], i) => [px, py - w(i)]).concat(pts.slice().reverse().map(([px, py], j) => [px, py + w(8 - j)]));
    shape(S, P.poly(poly), HERO.band, { lw: .7 });
  }
  leg(0); arm(0);
  // body
  shape(S, P.ellipse(0, -.52 * s, .3 * s, .36 * s), HERO.body);
  if (!S.mono) {
    g.save(); g.beginPath(); P.ellipse(0, -.52 * s, .3 * s, .36 * s)(g); g.clip();
    g.fillStyle = mix(HERO.body, '#c43c18', .45); g.beginPath(); P.ellipse(-.1 * s, -.42 * s, .34 * s, .42 * s)(g); g.rect(-s, -s, 2 * s, 2 * s); g.fill('evenodd');
    g.fillStyle = HERO.belly; g.beginPath(); P.ellipse(.05 * s, -.33 * s, .17 * s, .15 * s)(g); g.fill();
    g.fillStyle = HERO.band; g.fillRect(-s, by - .045 * s, 2 * s, .09 * s);
    g.lineWidth = lw * .8; g.strokeStyle = C.ink; g.beginPath(); g.moveTo(-s, by - .045 * s); g.lineTo(s, by - .045 * s); g.moveTo(-s, by + .045 * s); g.lineTo(s, by + .045 * s); g.stroke();
    g.restore();
    shape(S, P.star(.05 * s, -.33 * s, .075 * s, .034 * s), HERO.star, { lw: .5 });
    shape(S, P.circle(kx, by, .05 * s), HERO.band, { lw: .7 });
    gloss(S, -.12 * s, -.72 * s, .07 * s, .035 * s, -.7, .55);
  }
  // face
  if (!S.mono) face(S, o.face || 'happy', s, o.look || [1, 0], o.blink || 0);
  leg(1);
  if (o.hold) o.hold(hands[0], hands[1]);
  arm(1);
  g.restore();
}

function face(S, mood, s, [lx, ly], blink) {
  const g = S.g, ey = -.6 * s;
  // blush
  flat(S, P.ellipse(-.06 * s, -.47 * s, .05 * s, .028 * s), HERO.blush, .55);
  flat(S, P.ellipse(.25 * s, -.47 * s, .04 * s, .028 * s), HERO.blush, .55);
  for (const ex of [.04 * s, .18 * s]) {
    const open = mood === 'ouch' ? 0 : clamp(1 - blink);
    if (open < .15) { line(S, [[ex - .05 * s, ey], [ex + .05 * s, ey]], { w: .028 * s }); continue; }
    shape(S, P.ellipse(ex, ey, .058 * s, .085 * s * open), C.white, { lw: .55 });
    const pr = mood === 'wow' ? .028 : .036;
    // Keep the eye light and iris behind the lid, including mid-blink.
    const px = ex + clamp(lx, -1, 1) * .019 * s;
    const py = ey + (clamp(ly, -1, 1) * .026 + .008) * s;
    g.save();
    g.beginPath(); g.ellipse(ex, ey, .058 * s, .085 * s * open, 0, 0, TAU); g.clip();
    flat(S, P.ellipse(px, py, pr * s, pr * 1.35 * s), '#3a295c');
    flat(S, P.ellipse(px, py - .008 * s, pr * s * .79, pr * s * 1.14), C.ink);
    flat(S, P.ellipse(px - .011 * s, py - .022 * s, .013 * s, .016 * s), C.white);
    flat(S, P.circle(px + .015 * s, py + .017 * s, .006 * s), C.white, .75);
    g.restore();
  }
  // brows
  const bt = { focus: [.06, -.06], ouch: [-.04, .05], wow: [-.03, -.03], grin: [0, 0], happy: [-.015, .015] }[mood] || [0, 0];
  line(S, [[-.0 * s, ey - .12 * s + bt[1] * s], [.08 * s, ey - .12 * s + bt[0] * s]], { w: .03 * s });
  line(S, [[.14 * s, ey - .12 * s + bt[0] * s], [.22 * s, ey - .12 * s + bt[1] * s]], { w: .03 * s });
  // mouth
  const mx = .11 * s, my = -.43 * s;
  if (mood === 'wow') shape(S, P.ellipse(mx, my, .035 * s, .045 * s), '#5a1430', { lw: .5 });
  else if (mood === 'focus') { shape(S, P.rect(mx - .07 * s, my - .025 * s, .14 * s, .05 * s, .02 * s), C.white, { lw: .5 }); line(S, [[mx, my - .025 * s], [mx, my + .025 * s]], { w: .012 * s }); }
  else if (mood === 'ouch') line(S, [[mx - .07 * s, my], [mx - .035 * s, my - .02 * s], [mx, my], [mx + .035 * s, my - .02 * s], [mx + .07 * s, my]], { w: .022 * s });
  else {
    const w = mood === 'grin' ? .1 : .075;
    shape(S, g2 => { g2.moveTo(mx - w * s, my - .02 * s); g2.quadraticCurveTo(mx, my - .03 * s, mx + w * s, my - .02 * s); g2.quadraticCurveTo(mx, my + .12 * s, mx - w * s, my - .02 * s); g2.closePath(); }, '#5a1430', { lw: .5 });
    flat(S, P.ellipse(mx, my + .045 * s, .04 * s, .022 * s), '#ff6b8a');
  }
}

/**
 * A fan: a bean in a colour with a cap or a bobble hat, waving. (x, y) between the feet, s height.
 * o: {t, body, hat: 'cap'|'bobble'|null, hatC, wave (0..1), dir, seed}
 */
export function fan(S, x, y, s, o = {}) {
  const g = S.g, t = o.t ?? 0, dir = o.dir ?? 1, ph = random(o.seed ?? 'fan', 1) * TAU, hop = Math.max(0, Math.sin(t * 7 + ph)) * .08 * s * (o.hop ?? 1);
  g.save(); g.translate(x, y - hop); g.scale(dir, 1);
  shape(S, P.ellipse(-.1 * s, -.03 * s, .1 * s, .06 * s), C.ink, { lw: .6 });
  shape(S, P.ellipse(.1 * s, -.03 * s, .1 * s, .06 * s), C.ink, { lw: .6 });
  const wv = Math.sin(t * 9 + ph) * .1 * s * (o.wave ?? 1);
  line(S, [[-.22 * s, -.5 * s], [-.34 * s, -.32 * s]], { w: .055 * s });
  line(S, [[.22 * s, -.5 * s], [.38 * s + wv * .3, -.9 * s + wv]], { w: .055 * s });
  shape(S, P.circle(-.34 * s, -.32 * s, .07 * s), C.white, { lw: .7 });
  shape(S, P.ellipse(0, -.44 * s, .25 * s, .36 * s), o.body || C.aqua);
  if (!S.mono) {
    shape(S, P.circle(.38 * s + wv * .3, -.9 * s + wv, .07 * s), C.white, { lw: .7 });
    for (const ex of [-.02 * s, .1 * s]) { flat(S, P.ellipse(ex, -.55 * s, .03 * s, .045 * s), C.ink); flat(S, P.circle(ex - .008 * s, -.565 * s, .01 * s), C.white); }
    shape(S, g2 => { g2.moveTo(-.02 * s, -.45 * s); g2.quadraticCurveTo(.05 * s, -.36 * s, .13 * s, -.45 * s); g2.closePath(); }, '#5a1430', { lw: .45 });
    gloss(S, -.12 * s, -.66 * s, .05 * s, .03 * s, -.7, .5);
  }
  if (o.hat === 'cap') { shape(S, g2 => { g2.moveTo(-.22 * s, -.66 * s); g2.quadraticCurveTo(0, -.95 * s, .22 * s, -.66 * s); g2.closePath(); }, o.hatC || C.hot); shape(S, P.rect(.08 * s, -.7 * s, .26 * s, .06 * s, .03 * s), o.hatC || C.hot); }
  if (o.hat === 'bobble') { shape(S, g2 => { g2.moveTo(-.21 * s, -.68 * s); g2.quadraticCurveTo(0, -1.02 * s, .21 * s, -.68 * s); g2.closePath(); }, o.hatC || C.sun); shape(S, P.circle(0, -.88 * s, .06 * s), C.white); }
  g.restore();
}

/**
 * The boss: a robot as tall as s, a square head with a screen face, a round red weak spot on its
 * chest, claws, and treads. o: {t, hit (seconds since the last hit, or null), hp (0..1), mood:
 * 'angry'|'dizzy'|'scared', cracks (0..3), arm (0..1 raise)}
 */
export function bot(S, x, y, s, o = {}) {
  const g = S.g, t = o.t ?? 0, flash = o.hit != null && o.hit < .1;
  const shake = o.hit != null && o.hit < .5 ? Math.sin(o.hit * 70) * .015 * s * (1 - o.hit / .5) : 0;
  const body = '#8a94b8', dark = '#5b6488', panel = '#c4cbe6';
  g.save(); g.translate(x + shake, y + Math.sin(t * 3) * .006 * s);
  const mono0 = S.mono; if (flash && !mono0) S.mono = C.white;
  // treads
  shape(S, P.rect(-.42 * s, -.16 * s, .84 * s, .16 * s, .08 * s), '#3a3550');
  for (let i = 0; i < 6; i++) { const wx = -.33 * s + i * .132 * s; shape(S, P.circle(wx, -.08 * s, .045 * s), dark, { lw: .6 }); }
  // arms
  const raise = o.arm ?? (.5 + .5 * Math.sin(t * 2.2));
  for (const k of [-1, 1]) {
    const sx = k * .38 * s, sy = -.52 * s, hx = k * (.56 + .06 * raise) * s, hy = (-.3 - .3 * raise * (k > 0 ? 1 : .4)) * s;
    tube(S, [[sx, sy], [k * .5 * s, (-.5 + .05) * s], [hx, hy]], .07 * s, dark);
    shape(S, g2 => { g2.arc(hx, hy, .09 * s, k > 0 ? -2.4 : -.7, k > 0 ? .9 : 3.8); g2.closePath(); }, body);
  }
  // body
  shape(S, P.rect(-.38 * s, -.7 * s, .76 * s, .56 * s, .1 * s), body, { rim: true });
  // Two enamel plates meet on a folded seam. The cooling fins catch a rim
  // of reflected light, and the status lights follow the clock of the bot.
  flat(S, P.rect(-.378 * s, -.44 * s, .756 * s, .30 * s, .096 * s), dark, .75);
  flat(S, P.rect(-.32 * s, -.64 * s, .64 * s, .12 * s, .05 * s), panel, .7);
  for (let i = 0; i < 4; i++) {
    const y = (-.49 + .045 * i) * s;
    flat(S, P.rect(-.29 * s, y, .17 * s, .031 * s, .015 * s), panel);
    flat(S, P.rect(-.29 * s, y, .17 * s, .023 * s, .011 * s), C.ink);
    flat(S, P.circle(.302 * s, y, .013 * s), Math.floor(t * 5) % 4 === i ? C.sun : dark);
  }
  for (let i = 0; i < 4; i++) shape(S, P.circle(-.24 * s + i * .07 * s, -.24 * s, .022 * s), [C.sun, C.lime, C.aqua, C.hot][i], { lw: .4 });
  // the weak spot
  const pulse = 1 + .06 * Math.sin(t * 8);
  shape(S, P.circle(.1 * s, -.42 * s, .13 * s), '#e8e3f5');
  shape(S, P.circle(.1 * s, -.42 * s, .09 * s * pulse), flash ? C.white : C.red);
  gloss(S, .07 * s, -.46 * s, .035 * s, .02 * s, -.7, .8);
  // head
  const hy = -.72 * s;
  shape(S, P.rect(-.04 * s, hy - .1 * s, .08 * s, .12 * s), dark);
  shape(S, P.rect(-.34 * s, hy - .5 * s, .68 * s, .42 * s, .1 * s), body, { rim: true });
  line(S, [[0, hy - .5 * s], [0, hy - .62 * s]], { w: .03 * s });
  shape(S, P.circle(0, hy - .65 * s, .045 * s), Math.sin(t * 6) > 0 ? C.red : C.sun, { lw: .7 });
  shape(S, P.rect(-.27 * s, hy - .44 * s, .54 * s, .3 * s, .06 * s), '#14102a', { lw: .7 });
  if (!S.mono) {
    // the screen face
    const ey = hy - .3 * s, mood = o.mood || 'angry';
    g.save(); g.beginPath(); P.rect(-.27 * s, hy - .44 * s, .54 * s, .3 * s, .06 * s)(g); g.clip();
    g.fillStyle = 'rgba(80, 255, 200, .07)'; for (let i = 0; i < 9; i++) g.fillRect(-.27 * s, hy - .44 * s + i * .035 * s, .54 * s, .012 * s);
    g.restore();
    const eye = mood === 'dizzy' ? '#ffd21f' : mood === 'scared' ? '#9fe8ff' : '#ff4d5e';
    for (const k of [-1, 1]) {
      const ex = k * .12 * s;
      if (mood === 'dizzy') { g.save(); g.translate(ex, ey); g.rotate(t * 8 * k); line(S, [[-.05 * s, -.05 * s], [.05 * s, .05 * s]], { w: .025 * s, c: eye }); line(S, [[-.05 * s, .05 * s], [.05 * s, -.05 * s]], { w: .025 * s, c: eye }); g.restore(); }
      else if (mood === 'scared') flat(S, P.circle(ex, ey, .045 * s), eye);
      else flat(S, P.poly([[ex + k * .075 * s, ey - .065 * s], [ex - k * .07 * s, ey - .015 * s], [ex - k * .06 * s, ey + .045 * s], [ex + k * .06 * s, ey + .045 * s]]), eye);
    }
    const my = hy - .2 * s;
    if (mood === 'angry') line(S, [[-.1 * s, my], [-.05 * s, my - .02 * s], [0, my], [.05 * s, my - .02 * s], [.1 * s, my]], { w: .018 * s, c: eye });
    else flat(S, P.ellipse(0, my, .04 * s, .025 * s), eye);
    // cracks
    const cr = o.cracks ?? 0;
    const crack = pts => line(S, pts.map(([a, b]) => [a * s, b * s]), { w: .016 * s });
    if (cr >= 1) crack([[-.38, -.58], [-.3, -.55], [-.27, -.47], [-.2, -.45]]);
    if (cr >= 2) crack([[.34, hy / s - .44], [.27, hy / s - .4], [.25, hy / s - .33]]);
    if (cr >= 3) crack([[-.1, -.7], [-.13, -.62], [-.06, -.58], [-.1, -.5]]);
  }
  S.mono = mono0;
  g.restore();
}

// ---------------------------------------------------------------- things

/** A five-pointed star with rounded corners, a gloss and a little turn. */
export function star(S, x, y, r, { rot = 0, fill = C.sun } = {}) {
  shape(S, P.star(x, y, r, r * .5, 5, -Math.PI / 2 + rot), fill, { lw: .9 });
  gloss(S, x - r * .18, y - r * .25, r * .2, r * .1, -.6, .7);
}
/** A coin seen turning (spin in turns). */
export function coin(S, x, y, r, spin = 0) {
  const k = Math.cos(spin * TAU);
  shape(S, P.ellipse(x, y, r * Math.max(.12, Math.abs(k)), r), C.sun, { lw: .9 });
  if (Math.abs(k) > .35) flat(S, P.rect(x - r * .12 * Math.abs(k), y - r * .5, r * .24 * Math.abs(k), r, r * .1), '#e0a800');
}
/** A wooden crate s wide and h tall (default square), its top-left at (x, y). */
export function crate(S, x, y, s, fill = C.tan, h = s) {
  shape(S, P.rect(x, y, s, h, Math.min(s, h) * .1), fill);
  if (S.mono) return;
  const g = S.g, d = mix(fill, C.ink, .3), b = Math.min(s, h) * .14;
  g.save(); g.beginPath(); P.rect(x, y, s, h, Math.min(s, h) * .1)(g); g.clip();
  g.fillStyle = d; g.fillRect(x, y + h - b * .6, s, b * .6);
  g.restore();
  if (h > s * .3) {
    shape(S, P.rect(x + b, y + b, s - 2 * b, h - 2 * b, Math.min(s, h) * .05), mix(fill, '#ffffff', .18), { lw: .55 });
    line(S, [[x + b * 1.3, y + h - b * 1.3], [x + s - b * 1.3, y + b * 1.3]], { w: S.lw * 1.1 });
  }
  gloss(S, x + s * .2, y + Math.min(h * .25, s * .2), s * .08, Math.min(s, h) * .04, -.6, .5);
}
/** A floating island platform: a candy top w wide at (x, y) (centre of the top), striped soil under it. */
export function platform(S, x, y, w, { top = C.lime, soil = '#9b5a3c', stripe = '#b8714d', depth = .5 } = {}) {
  const h = w * depth;
  shape(S, P.blob([[x - w / 2, y], [x + w / 2, y], [x + w * .38, y + h * .55], [x + w * .1, y + h], [x - w * .12, y + h * .95], [x - w * .4, y + h * .5]]), soil);
  if (!S.mono) {
    const g = S.g; g.save(); g.beginPath(); P.blob([[x - w / 2, y], [x + w / 2, y], [x + w * .38, y + h * .55], [x + w * .1, y + h], [x - w * .12, y + h * .95], [x - w * .4, y + h * .5]])(g); g.clip();
    g.strokeStyle = stripe; g.lineWidth = w * .05;
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(x - w / 2 + i * w * .14, y); g.lineTo(x - w / 2 + i * w * .14 - h, y + h); g.stroke(); }
    g.restore();
  }
  shape(S, P.rect(x - w / 2 - w * .02, y - w * .075, w * 1.04, w * .14, w * .07), top);
  if (!S.mono) for (let i = 0; i < 5; i++) flat(S, P.ellipse(x - w * .4 + i * w * .2, y + w * .065, w * .045, w * .04), top);
  gloss(S, x - w * .3, y - w * .035, w * .1, w * .018, 0, .6);
}
/** A puffy cloud of s width centred at (x, y). */
export function cloud(S, x, y, s, fill = C.white) {
  cluster(S, [[x - .3 * s, y, .2 * s], [x - .05 * s, y - .12 * s, .26 * s], [x + .25 * s, y - .02 * s, .2 * s], [x + .02 * s, y + .06 * s, .2 * s]], fill, { lw: .9 });
}
/** A tree: a trunk and a crown of three balls. */
export function tree(S, x, y, s, fill = C.lime) {
  tube(S, [[x, y], [x, y - .45 * s]], .1 * s, C.wood, { lw: .8 });
  cluster(S, [[x - .2 * s, y - .55 * s, .22 * s], [x + .2 * s, y - .58 * s, .22 * s], [x, y - .8 * s, .26 * s]], fill, { lw: .9 });
  gloss(S, x - .08 * s, y - .92 * s, .08 * s, .04 * s, -.6, .5);
}
/** A house: walls w by h with its feet at (x, y) (centre), a gable roof, a door and windows. */
export function house(S, x, y, w, h, { wall = C.paper, roof = C.hot, door = C.cobalt, lit = false } = {}) {
  shape(S, P.rect(x - w / 2, y - h, w, h, w * .04), wall);
  shape(S, P.poly([[x - w * .62, y - h + w * .04], [x, y - h - w * .5], [x + w * .62, y - h + w * .04]]), roof);
  shape(S, P.rect(x - w * .12, y - h * .5, w * .24, h * .5, w * .1), door, { lw: .7 });
  for (const k of [-1, 1]) shape(S, P.rect(x + k * w * .3 - w * .1, y - h * .78, w * .2, w * .2, w * .03), lit ? C.sun : '#9fe0ff', { lw: .7 });
}
/** The sea: bands of waves along y, moving. */
export function sea(S, y, t, { fill = '#2f7fff', crest = '#ffffff', h = S.h - y } = {}) {
  const g = S.g, wl = 9 * S.u, a = 1 * S.u;
  shape(S, g2 => { g2.moveTo(-10, S.h + 10); g2.lineTo(-10, y); for (let x = -10; x <= S.w + wl; x += wl / 8) g2.lineTo(x, y + Math.sin(x / wl * TAU + t * 2) * a); g2.lineTo(S.w + 10, S.h + 10); g2.closePath(); }, fill);
  if (S.mono) return;
  g.save(); g.strokeStyle = crest; g.lineWidth = .5 * S.u; g.lineCap = 'round'; g.globalAlpha = .8;
  for (let r = 0; r < 5; r++) {
    const yy = y + (r + .7) * h / 5.5, off = (r % 2) * wl * .5 + t * (r % 2 ? 6 : -5) * S.u;
    for (let x = ((off % (wl * 2)) - wl * 2); x < S.w; x += wl * 2) { g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + wl * .25, yy - a * 1.2, x + wl * .5, yy); g.stroke(); }
  }
  g.restore();
}
/** A lighthouse s tall, its foot at (x, y), the lamp turning with t. Returns the lamp's position. */
export function lighthouse(S, x, y, s, t) {
  const w0 = .2 * s, w1 = .13 * s, top = y - .78 * s;
  shape(S, P.poly([[x - w0, y], [x - w1, top], [x + w1, top], [x + w0, y]]), C.white);
  if (!S.mono) {
    const g = S.g; g.save(); g.beginPath(); P.poly([[x - w0, y], [x - w1, top], [x + w1, top], [x + w0, y]])(g); g.clip();
    g.fillStyle = C.red; for (let i = 0; i < 4; i++) { const yy = y - (i * 2 + 1) * .78 * s / 8; g.fillRect(x - s, yy - .78 * s / 16, 2 * s, .78 * s / 8); }
    g.restore();
    shape(S, P.rect(x - .035 * s, y - .16 * s, .07 * s, .16 * s, .03 * s), C.cobalt, { lw: .6 });
  }
  shape(S, P.rect(x - .19 * s, top - .02 * s, .38 * s, .05 * s, .02 * s), C.ink);
  shape(S, P.rect(x - .1 * s, top - .17 * s, .2 * s, .15 * s, .03 * s), C.sun);
  shape(S, P.poly([[x - .15 * s, top - .16 * s], [x, top - .3 * s], [x + .15 * s, top - .16 * s]]), C.red);
  return [x, top - .1 * s];
}
/** A beam of light from (x, y) at angle a, spread w (radians), reach r. */
export function beam(S, x, y, a, w, r, alpha = .35) {
  if (S.mono) return;
  const g = S.g; g.save(); g.globalAlpha = alpha; g.fillStyle = '#fff6c4';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - w) * r, y + Math.sin(a - w) * r); g.lineTo(x + Math.cos(a + w) * r, y + Math.sin(a + w) * r); g.closePath(); g.fill();
  g.restore();
}
/** A sailing boat s long on the water line at (x, y). */
export function boat(S, x, y, s, t) {
  const rock = Math.sin(t * 2.4) * .06;
  const g = S.g; g.save(); g.translate(x, y); g.rotate(rock);
  shape(S, P.poly([[0, -.62 * s], [0, -.12 * s], [.36 * s, -.12 * s]]), C.white);
  shape(S, P.poly([[-.03 * s, -.55 * s], [-.03 * s, -.12 * s], [-.28 * s, -.12 * s]]), C.sun);
  line(S, [[0, -.66 * s], [0, -.08 * s]], { w: .035 * s });
  shape(S, P.poly([[-.5 * s, -.12 * s], [.5 * s, -.12 * s], [.36 * s, .08 * s], [-.38 * s, .08 * s]]), C.hot);
  g.restore();
}
/** A gull: two arcs. */
export function gull(S, x, y, s, t) {
  const f = Math.sin(t * 8) * .25 * s;
  line(S, [[x - s, y - f], [x - s * .45, y - s * .35 - f * .3], [x, y]], { w: .16 * s });
  line(S, [[x, y], [x + s * .45, y - s * .35 - f * .3], [x + s, y - f]], { w: .16 * s });
}
/** A big wooden mallet: the handle from (x0, y0) along angle a, length l; the head across it. */
export function mallet(S, x0, y0, a, l) {
  const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l, hw = .26 * l, hh = .16 * l;
  tube(S, [[x0, y0], [x1, y1]], .07 * l, C.wood, { lw: .8 });
  const g = S.g; g.save(); g.translate(x1, y1); g.rotate(a);
  shape(S, P.rect(-hh, -hw, 2 * hh, 2 * hw, .05 * l), C.red);
  if (!S.mono) { flat(S, P.rect(-hh, -hw * .62, 2 * hh, hw * .2), C.white); flat(S, P.rect(-hh, hw * .42, 2 * hh, hw * .2), C.white); }
  g.restore();
}
/** A woven basket held over the head: its rim centred at (x, y), w wide. n stars inside. */
export function basket(S, x, y, w, n = 0) {
  for (let i = 0; i < Math.min(n, 5); i++) star(S, x + (i - (Math.min(n, 5) - 1) / 2) * w * .16, y - w * .05 - (i % 2) * w * .06, w * .12, { rot: i * .7 });
  shape(S, P.poly([[x - w / 2, y], [x + w / 2, y], [x + w * .38, y + w * .42], [x - w * .38, y + w * .42]]), C.tan);
  if (!S.mono) {
    const g = S.g; g.save(); g.beginPath(); P.poly([[x - w / 2, y], [x + w / 2, y], [x + w * .38, y + w * .42], [x - w * .38, y + w * .42]])(g); g.clip();
    g.strokeStyle = '#c47f3a'; g.lineWidth = w * .035;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x - w, y + i * w * .105); g.lineTo(x + w, y + i * w * .105); g.stroke(); }
    for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(x + i * w * .12, y); g.lineTo(x + i * w * .1, y + w * .42); g.stroke(); }
    g.restore();
  }
  shape(S, P.rect(x - w * .54, y - w * .05, w * 1.08, w * .1, w * .05), '#e09a4f');
}
/** A trophy cup s tall on its foot at (x, y). */
export function trophy(S, x, y, s) {
  for (const k of [-1, 1]) { const g = S.g; g.beginPath(); g.arc(x + k * .3 * s, y - .72 * s, .12 * s, 0, TAU); g.lineWidth = .06 * s + 2 * S.lw; g.strokeStyle = S.mono || C.ink; g.stroke(); g.lineWidth = .06 * s; g.strokeStyle = S.mono || C.sun; g.stroke(); }
  shape(S, P.rect(x - .26 * s, y - .12 * s, .52 * s, .12 * s, .03 * s), C.wood);
  shape(S, P.poly([[x - .08 * s, y - .12 * s], [x - .05 * s, y - .38 * s], [x + .05 * s, y - .38 * s], [x + .08 * s, y - .12 * s]]), C.sun);
  shape(S, g2 => { g2.moveTo(x - .36 * s, y - .98 * s); g2.lineTo(x + .36 * s, y - .98 * s); g2.quadraticCurveTo(x + .34 * s, y - .38 * s, x, y - .38 * s); g2.quadraticCurveTo(x - .34 * s, y - .38 * s, x - .36 * s, y - .98 * s); g2.closePath(); }, C.sun);
  star(S, x, y - .7 * s, .12 * s, { fill: C.white });
  gloss(S, x - .2 * s, y - .82 * s, .05 * s, .12 * s, .2, .6);
}
/** A pennant flag on a pole: pole foot at (x, y), s tall. */
export function flag(S, x, y, s, t, fill = C.hot) {
  tube(S, [[x, y], [x, y - s]], .045 * s, C.white, { lw: .8 });
  const w = Math.sin(t * 6) * .04 * s;
  shape(S, P.poly([[x, y - s], [x + .5 * s, y - .88 * s + w], [x, y - .74 * s]]), fill);
  shape(S, P.circle(x, y - s, .05 * s), C.sun, { lw: .7 });
}

/** The floor of a game from y down: a band of grass (or any colour) with stripes and a few flowers. */
export function meadow(S, y, t, { top = '#8be04e', stripe = '#7ad13a', flowers = true, seed = 'm' } = {}) {
  const g = S.g;
  shape(S, P.rect(-20, y, S.w + 40, S.h - y + 20), top);
  if (S.mono) return;
  g.save(); g.beginPath(); g.rect(0, y, S.w, S.h - y); g.clip();
  g.fillStyle = stripe; const sw = 6 * S.u;
  for (let x = -S.h; x < S.w + S.h; x += sw * 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y); g.lineTo(x + sw - (S.h - y), S.h); g.lineTo(x - (S.h - y), S.h); g.closePath(); g.fill(); }
  g.restore();
  if (flowers) for (let i = 0; i < 9; i++) {
    const x = (random(seed, i) * .96 + .02) * S.w, yy = y + (1.2 + random(seed, i + 20) * 2) * S.u, r = (.8 + random(seed, i + 40) * .4) * S.u;
    const c = [C.white, C.sun, C.hot][i % 3];
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + Math.sin(t * 2 + i) * .2; shape(S, P.circle(x + Math.cos(a) * r, yy + Math.sin(a) * r, r * .62), c, { lw: .45 }); }
    shape(S, P.circle(x, yy, r * .55), C.orange, { lw: .45 });
  }
}

/** A crown s wide sitting on (x, y). */
export function crown(S, x, y, s) {
  shape(S, P.poly([[x - s / 2, y], [x - s / 2, y - s * .5], [x - s * .25, y - s * .25], [x, y - s * .62], [x + s * .25, y - s * .25], [x + s / 2, y - s * .5], [x + s / 2, y]]), C.sun);
  for (const k of [-.5, 0, .5]) shape(S, P.circle(x + k * s, y - s * (k ? .54 : .66), s * .07), C.hot, { lw: .5 });
  gloss(S, x - s * .22, y - s * .18, s * .1, s * .05, 0, .6);
}

/** A map pin, its point at (x, y), r the head's radius. */
export function pin(S, x, y, r, fill = C.hot) {
  shape(S, g2 => { g2.moveTo(x, y); g2.bezierCurveTo(x - r * .5, y - r * 1.1, x - r * 1.05, y - r * 1.45, x - r, y - r * 2.1); g2.arc(x, y - r * 2.1, r, Math.PI, 0); g2.bezierCurveTo(x + r * 1.05, y - r * 1.45, x + r * .5, y - r * 1.1, x, y); g2.closePath(); }, fill);
  shape(S, P.circle(x, y - r * 2.1, r * .42), C.white, { lw: .6 });
  gloss(S, x - r * .5, y - r * 2.5, r * .22, r * .12, -.6, .6);
}
/** A magnifying glass: the lens centred at (x, y), radius r, the handle toward angle a. */
export function magnifier(S, x, y, r, a = 2.3) {
  tube(S, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * r * 2.3, y + Math.sin(a) * r * 2.3]], r * .38, C.wood);
  shape(S, P.circle(x, y, r), '#bfeaff');
  if (!S.mono) { const g = S.g; g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = r * .22; g.strokeStyle = C.ink; g.stroke(); g.lineWidth = r * .12; g.strokeStyle = '#8a94b8'; g.stroke(); }
  gloss(S, x - r * .35, y - r * .35, r * .3, r * .14, -.7, .8);
}
/** A letter in its envelope, w wide, centred at (x, y), turned by rot. */
export function envelope(S, x, y, w, rot = 0) {
  const g = S.g, h = w * .64; g.save(); g.translate(x, y); g.rotate(rot);
  shape(S, P.rect(-w / 2, -h / 2, w, h, w * .06), C.white);
  line(S, [[-w / 2 + w * .06, -h / 2 + h * .1], [0, h * .08], [w / 2 - w * .06, -h / 2 + h * .1]], { w: S.lw * .9 });
  shape(S, P.rect(w * .22, -h * .36, w * .16, w * .16, w * .02), C.red, { lw: .5 });
  g.restore();
}
/** The podium: a pink drum r wide (half-width) with its top centred at (x, y) and stars round it. */
export function podium(S, x, y, r) {
  const h = r * .36;
  dropped(S, () => {
    shape(S, g2 => { g2.ellipse(x, y + h, r, r * .26, 0, 0, Math.PI); g2.lineTo(x - r, y); g2.ellipse(x, y, r, r * .26, 0, Math.PI, TAU, true); g2.closePath(); }, C.hot);
    shape(S, P.ellipse(x, y, r, r * .26), '#ff6aa0');
  });
  if (!S.mono) for (let i = 0; i < 5; i++) { const a = Math.PI * (.12 + i * .19); star(S, x - Math.cos(a) * r * .9, y + h * .55 + Math.sin(a) * r * .18, r * .085, { fill: C.sun }); }
  gloss(S, x - r * .5, y - r * .05, r * .2, r * .04, 0, .5);
}
/** A laptop w wide standing on (x, y), the middle of its front edge; `screen`: 'bars', 'smile' or 'blank'. open 0..1 lifts the lid. */
export function laptop(S, x, y, w, t = 0, { screen = 'bars', open = 1 } = {}) {
  const d = w * .12, sh = w * .6 * open;
  if (open > 0) {
    shape(S, P.rect(x - w * .42, y - d - sh, w * .84, sh + d * .2, w * .045), '#2a2140');
    const ix = x - w * .37, iy = y - d - sh + w * .045, iw = w * .74, ih = sh - w * .08;
    if (!S.mono && ih > 0) {
      flat(S, P.rect(ix, iy, iw, ih, w * .02), '#8fe3ff');
      if (screen === 'bars') for (let i = 0; i < 3; i++) { const k = .5 + .5 * Math.sin(t * 2.2 + i * 1.7); flat(S, P.rect(ix + iw * .1, iy + ih * (.18 + i * .26), iw * (.25 + .55 * k), ih * .14, ih * .07), [C.hot, C.sun, C.lime][i]); }
      if (screen === 'smile') {
        for (const k of [-1, 1]) flat(S, P.ellipse(x + k * iw * .14, iy + ih * .4, iw * .05, ih * .1), C.ink);
        line(S, [[x - iw * .14, iy + ih * .66], [x, iy + ih * .76], [x + iw * .14, iy + ih * .66]], { w: ih * .06 });
      }
      gloss(S, ix + iw * .2, iy + ih * .2, iw * .12, ih * .05, -.5, .5);
    }
  }
  shape(S, P.poly([[x - w / 2, y], [x + w / 2, y], [x + w * .42, y - d], [x - w * .42, y - d]]), C.grey);
  if (!S.mono) flat(S, P.poly([[x - w * .3, y - d * .3], [x + w * .3, y - d * .3], [x + w * .27, y - d * .8], [x - w * .27, y - d * .8]]), mix(C.grey, C.ink, .22));
}
/** A phone h tall centred at (x, y), turned by rot; `ping` (seconds since a message arrived, or null) pops a bubble onto its screen. */
export function phone(S, x, y, h, t = 0, { rot = 0, ping = null } = {}) {
  const g = S.g, w = h * .52; g.save(); g.translate(x, y); g.rotate(rot);
  shape(S, P.rect(-w / 2, -h / 2, w, h, w * .2), '#2a2140');
  if (!S.mono) {
    flat(S, P.rect(-w * .4, -h * .43, w * .8, h * .86, w * .12), '#8fe3ff');
    flat(S, P.rect(-w * .14, -h * .455, w * .28, h * .035, h * .017), '#2a2140');
    for (let i = 0; i < 3; i++) flat(S, P.rect((i % 2 ? -w * .02 : -w * .32), h * (.02 + i * .12), w * .34, h * .08, h * .04), i % 2 ? C.white : '#c9f3ff');
    const k = ping == null ? 0 : boing(ping, 1.5, 7);
    if (k > 0) { shape(S, P.rect(-w * .34, -h * .3, w * .68 * k, h * .17, h * .05), C.white, { lw: .55 }); flat(S, P.circle(-w * .2, -h * .215, h * .035 * k), C.hot); }
  }
  gloss(S, -w * .22, -h * .32, w * .08, h * .1, .2, .45);
  g.restore();
}
