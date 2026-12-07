// The studio, drawn in code on a 2D canvas through a perspective camera of its own (metres: x
// right, y up, z into the set). A back LED wall whose picture is a canvas the block paints, two
// LED columns, a glossy floor with a round stage ringed in light and the wall mirrored in it, a
// truss with moving heads whose beams cut through haze, podiums with LED fronts and buzzers,
// the contestants and the host behind them, confetti, and the audience in silhouette in front.
// Everything is a pure function of time, the beat and the arguments.
import { person, blinkAt, lookOf, HOST } from './people.js';
import { dots, bulb, ledGrid, hexA, mixHex, shadeHex } from './led.js';

export const C = {
  night: '#0a0618', stage: '#160e33', floor: '#0c0820', ink: '#fff7ec', mute: '#b8aedb',
  magenta: '#ff2d8a', cyan: '#1fd6ff', amber: '#ffb21e', violet: '#8a5cff',
  gold: '#ffd23f', right: '#39e07a', wrong: '#ff3b30',
};
export const PLAYERS = ['#ff4f81', '#22c7f0', '#ff8a2b', '#8f6bff'];
// the rig's four colours; the beams, the columns and the floor's ring move on by one each bar
const LIGHTS = [C.magenta, C.cyan, C.amber, C.violet];

export const SET = {
  wall: { x0: -8.5, x1: 8.5, y0: 1.4, y1: 6.4, z: 12.5 },
  cols: [-11.2, 11.2], colZ: 10, colW: 1.7, colH: 8,
  truss: { y: 8.2, z: 6.2, x0: -10.5, x1: 10.5 },
  heads: [-7.8, -4.7, -1.6, 1.6, 4.7, 7.8],
  disc: { cz: 5.6, r: 7.2 },
  pod: { z: 5.4, w: 1.55, h: 1.12, d: .8, gap: 3.1 },
};

// ---------------------------------------------------------------- small maths

export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = x => x * x * (3 - 2 * x);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** A camera: eye, at, vertical fov (rad). project(p) → [x, y, depth]; scale(p) → px per metre. */
export function camera(W, H, { eye, at, fov = .62, roll = 0 }) {
  const fwd = norm(sub(at, eye));
  let right = norm(cross([0, 1, 0], fwd));
  let up = cross(fwd, right);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); [right, up] = [right.map((v, i) => v * c + up[i] * s), up.map((v, i) => v * c - right[i] * s)]; }
  const f = H / 2 / Math.tan(fov / 2);
  const project = p => { const d = sub(p, eye), z = Math.max(.05, dot3(d, fwd)); return [W / 2 + f * dot3(d, right) / z, H / 2 - f * dot3(d, up) / z, z]; };
  return { W, H, eye, at, fwd, right, up, f, project, scale: p => f / Math.max(.05, dot3(sub(p, eye), fwd)), depth: p => dot3(sub(p, eye), fwd) };
}

/** Draws image `img` into the projected quad of a vertical rect (x0..x1 × y0..y1 at depth z) in strips. */
function wallImage(g, cam, img, x0, x1, y0, y1, z, { mirror = false, alpha = 1, strips = 28 } = {}) {
  const iw = img.width, ih = img.height;
  g.save(); g.globalAlpha = alpha;
  for (let i = 0; i < strips; i++) {
    const xa = lerp(x0, x1, i / strips), xb = lerp(x0, x1, (i + 1) / strips);
    const ya = mirror ? -y1 : y1, yb = mirror ? -y0 : y0;
    const A = cam.project([xa, ya, z]), B = cam.project([xb, ya, z]), D = cam.project([xa, yb, z]);
    const sx = iw * i / strips, sw = iw / strips;
    // affine: texture (0,0)→A, (sw,0)→B, (0,ih)→D
    g.save();
    g.beginPath();
    const Cc = cam.project([xb, yb, z]);
    g.moveTo(A[0] - .5, A[1]); g.lineTo(B[0] + .6, B[1]); g.lineTo(Cc[0] + .6, Cc[1]); g.lineTo(D[0] - .5, D[1]); g.closePath(); g.clip();
    g.transform((B[0] - A[0]) / sw, (B[1] - A[1]) / sw, (D[0] - A[0]) / ih, (D[1] - A[1]) / ih, A[0], A[1]);
    g.drawImage(img, sx, 0, sw + .5, ih, 0, 0, sw + .5, ih);
    g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------- the stage

/**
 * One studio per canvas size. draw(g, cam, o) paints a frame. o: {time, B (beat), wall
 * (g, w, h) → paints the wall's picture, players [{name, color, score, mood, arms, lift, lit,
 * buzz, look}], host {mood, arms, talk} | null, beams ('sweep' | 'focus' | 'fan' | 'still'),
 * focus [x, y, z] (where beams meet), flash (0..1), confetti {at, n}, crowd (0..1 cheering),
 * gap (metres between podiums), dim (0..1)}.
 */
export class Stage {
  constructor() {
    this.wallC = document.createElement('canvas'); this.wallC.width = 1360; this.wallC.height = 400;
    this.light = document.createElement('canvas');
    this.small = document.createElement('canvas');
    this.haze = null; this.hazeKey = '';
    this.podC = [];
  }

  /** The haze: a soft field of noise twice as wide as the frame, built once per size. */
  hazeOf(W, H) {
    const key = `${W}x${H}`;
    if (this.hazeKey === key) return this.haze;
    const w = Math.ceil(W / 8) * 2, h = Math.ceil(H / 8), c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), im = g.createImageData(w, h);
    const vn = (x, y, s) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
      const v = (a, b) => hash(((a % s) + s) % s, b);
      return lerp(lerp(v(xi, yi), v(xi + 1, yi), xf), lerp(v(xi, yi + 1), v(xi + 1, yi + 1), xf), yf);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = vn(x / 22, y / 22, Math.ceil(w / 22)) * .55 + vn(x / 9, y / 9 + 40, Math.ceil(w / 9)) * .3 + vn(x / 4, y / 4 + 90, Math.ceil(w / 4)) * .15;
      const i = (y * w + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * (.3 + .7 * clamp((n - .25) / .55)));
    }
    g.putImageData(im, 0, 0);
    this.haze = c; this.hazeKey = key;
    return c;
  }

  draw(g, cam, o) {
    const { W, H } = cam, t = o.time, B = o.B;
    const players = o.players || [];
    g.save();
    // the dark of the studio, lighter where the wall glows
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#05030d'); bg.addColorStop(.45, C.night); bg.addColorStop(1, '#07040f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    // the wall's picture
    const wc = this.wallC, wg = wc.getContext('2d');
    wg.setTransform(1, 0, 0, 1, 0, 0); wg.clearRect(0, 0, wc.width, wc.height);
    wg.fillStyle = '#120a2a'; wg.fillRect(0, 0, wc.width, wc.height);
    if (o.wall) { wg.save(); o.wall(wg, wc.width, wc.height); wg.restore(); }
    ledGrid(wg, 0, 0, wc.width, wc.height, 4, .32);
    const Wl = SET.wall;

    // the set behind: a frame of dark panels round the wall, with a row of bulbs
    this.setBehind(g, cam, B, o);
    wallImage(g, cam, wc, Wl.x0, Wl.x1, Wl.y0, Wl.y1, Wl.z);
    this.wallFrame(g, cam, B);
    this.columns(g, cam, B, t);

    // the floor: glossy, the round stage, the wall mirrored, the ring of light
    this.floor(g, cam, B, t, wc);

    // the truss and the moving heads (bodies)
    const heads = this.heads(cam, o);
    this.truss(g, cam, heads, B);

    // podiums back to front, people behind them
    const gap = o.gap ?? SET.pod.gap, pods = podiums(players.length, gap);
    const order = pods.map((p, i) => i).sort((a, b) => cam.depth([pods[b].x, 0, pods[b].z]) - cam.depth([pods[a].x, 0, pods[a].z]));
    if (o.host) this.host(g, cam, t, o.host, B, players.length, gap);
    for (const i of order) this.podium(g, cam, pods[i], players[i], i, t, B, o);

    // light: beams through haze, pools on the floor, the wall's glow
    this.lightPass(g, cam, heads, o, wc);

    // confetti, the audience, the flash, the vignette
    if (o.confetti) confetti(g, cam, t - o.confetti.at, o.confetti.n ?? 240);
    if (o.crowd != null) this.crowd(g, cam, t, B, o.crowd);
    if (o.flash > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,244,230,${.55 * o.flash})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    const vg = g.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .5, Math.hypot(W, H) * .62);
    vg.addColorStop(0, 'rgba(5,3,13,0)'); vg.addColorStop(1, 'rgba(5,3,13,.6)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    if (o.dim) { g.fillStyle = `rgba(6,4,14,${o.dim})`; g.fillRect(0, 0, W, H); }
    g.restore();
    return { pods: pods.map((p, i) => this.podBox(cam, p, i)) };
  }

  setBehind(g, cam, B) {
    const Wl = SET.wall, z = Wl.z + .4;
    // panels left and right of the wall, slanted ribs of light
    for (const side of [-1, 1]) {
      const xa = side * (Wl.x1 + .2), xb = side * (Wl.x1 + 6);
      const q = [[xa, 0, z], [xb, 0, z], [xb, 8.6, z], [xa, 8.6, z]].map(cam.project);
      g.fillStyle = '#0d0820'; poly(g, q); g.fill();
      for (let k = 0; k < 5; k++) {
        const x = lerp(xa, xb, (k + .5) / 5), pulse = .25 + .75 * (B.n % 5 === k ? B.pulse : 0);
        const a = cam.project([x, .3, z - .05]), b = cam.project([x + side * .8, 8.2, z - .05]);
        const w = Math.max(1.5, .07 * cam.scale([x, 4, z]));
        g.strokeStyle = hexA(k % 2 ? C.violet : C.magenta, .25 + .4 * pulse); g.lineWidth = w;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
    }
    // the header band above the wall
    const top = [[Wl.x0 - .2, Wl.y1 + .25, Wl.z], [Wl.x1 + .2, Wl.y1 + .25, Wl.z], [Wl.x1 + .2, Wl.y1 + 1.6, Wl.z], [Wl.x0 - .2, Wl.y1 + 1.6, Wl.z]].map(cam.project);
    g.fillStyle = '#110a26'; poly(g, top); g.fill();
  }

  wallFrame(g, cam, B) {
    const Wl = SET.wall, z = Wl.z - .02, pad = .22;
    const pts = [[Wl.x0 - pad, Wl.y0 - pad], [Wl.x1 + pad, Wl.y0 - pad], [Wl.x1 + pad, Wl.y1 + pad], [Wl.x0 - pad, Wl.y1 + pad], [Wl.x0 - pad, Wl.y0 - pad]].map(([x, y]) => cam.project([x, y, z]));
    g.strokeStyle = '#1c1238'; g.lineWidth = Math.max(2, .3 * cam.scale([0, 3, z])); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    // bulbs round the wall, chasing by half beats
    const r = Math.max(1.4, .075 * cam.scale([0, 3, z])), per = 2 * ((Wl.x1 - Wl.x0) + (Wl.y1 - Wl.y0) + 4 * pad);
    const n = Math.round(per / .55), step = Math.floor(B.beat * 2);
    for (let k = 0; k < n; k++) {
      let s = per * k / n, x, y;
      const w = Wl.x1 - Wl.x0 + 2 * pad, h = Wl.y1 - Wl.y0 + 2 * pad;
      if (s < w) { x = Wl.x0 - pad + s; y = Wl.y1 + pad; } else if ((s -= w) < h) { x = Wl.x1 + pad; y = Wl.y1 + pad - s; } else if ((s -= h) < w) { x = Wl.x1 + pad - s; y = Wl.y0 - pad; } else { s -= w; x = Wl.x0 - pad; y = Wl.y0 - pad + s; }
      const p = cam.project([x, y, z]), on = (k + step) % 3 === 0 ? 1 : .12;
      bulb(g, p[0], p[1], r, on, '#ffd8a0');
    }
  }

  columns(g, cam, B, t) {
    for (const x of SET.cols) {
      const z = SET.colZ, w = SET.colW / 2, h = SET.colH;
      const q = [[x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z]].map(cam.project);
      if (q.every(p => p[0] < -50) || q.every(p => p[0] > cam.W + 50)) continue;
      const gr = g.createLinearGradient(0, q[2][1], 0, q[0][1]);
      const hue = LIGHTS[(B.bar + (x > 0 ? 1 : 0)) % 4];
      gr.addColorStop(0, hexA(hue, .9)); gr.addColorStop(.5, hexA(mixHex(hue, C.violet, .5), .55)); gr.addColorStop(1, hexA(C.violet, .25));
      g.fillStyle = '#0b0618'; poly(g, q); g.fill();
      g.save(); poly(g, q); g.clip();
      g.fillStyle = gr; g.globalAlpha = .55 + .45 * B.pulse; poly(g, q); g.fill();
      // bars of light running up the column
      g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.55)';
      for (let k = 0; k < 16; k++) {
        const y = ((k / 16 + t * .12) % 1) * h, a = cam.project([x - w, y, z]), b = cam.project([x + w, y + .18, z]);
        g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.max(1, Math.abs(b[1] - a[1])));
      }
      g.restore();
    }
  }

  floor(g, cam, B, t, wc) {
    const zn = cam.eye[2] + .8, F = [[-30, 0, zn], [30, 0, zn], [30, 0, 15], [-30, 0, 15]].map(cam.project);
    g.fillStyle = C.floor; poly(g, F); g.fill();
    // the wall mirrored in the gloss, fading towards us
    const Wl = SET.wall;
    g.save(); poly(g, F); g.clip();
    wallImage(g, cam, wc, Wl.x0, Wl.x1, Wl.y0, Wl.y1, Wl.z, { mirror: true, alpha: .3, strips: 14 });
    const a = cam.project([0, 0, Wl.z]), b = cam.project([0, 0, SET.disc.cz - 2]);
    const fade = g.createLinearGradient(0, a[1], 0, Math.max(a[1] + 2, b[1]));
    fade.addColorStop(0, hexA(C.floor, .15)); fade.addColorStop(1, hexA(C.floor, 1));
    g.fillStyle = fade; g.fillRect(0, a[1], cam.W, cam.H);
    g.restore();
    // the round stage: a disc, rays, a ring of light that pulses on the beat
    const D = SET.disc, ring = (r, y = .02) => Array.from({ length: 72 }, (_, i) => cam.project([Math.cos(i / 72 * Math.PI * 2) * r, y, D.cz + Math.sin(i / 72 * Math.PI * 2) * r]));
    const disc = ring(D.r);
    const c = cam.project([0, 0, D.cz]);
    const dg = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], Math.abs(disc[0][0] - c[0]) * 1.1);
    dg.addColorStop(0, '#2a1a55'); dg.addColorStop(.7, '#1a1038'); dg.addColorStop(1, '#130b2a');
    g.fillStyle = dg; poly(g, disc); g.fill();
    g.save(); poly(g, disc); g.clip();
    g.globalAlpha = .16;
    for (let k = 0; k < 24; k++) {
      const an = k / 24 * Math.PI * 2 + t * .05, p = cam.project([Math.cos(an) * D.r * 1.2, .02, D.cz + Math.sin(an) * D.r * 1.2]);
      g.strokeStyle = k % 2 ? C.violet : C.magenta; g.lineWidth = Math.max(1, .05 * cam.scale([0, 0, D.cz]));
      g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(p[0], p[1]); g.stroke();
    }
    g.restore();
    const col = LIGHTS[B.bar % 4], inner = ring(D.r - .25, .03);
    for (const [w, a] of [[.32, .18], [.12, .55], [.045, 1]]) {
      g.strokeStyle = hexA(mixHex(col, '#ffffff', a > .9 ? .5 : 0), a * (.6 + .4 * B.pulse)); g.lineWidth = Math.max(1, w * cam.scale([0, 0, D.cz]));
      poly(g, inner); g.stroke();
    }
  }

  /** The moving heads: position and where each beam goes now. */
  heads(cam, o) {
    const { B } = o, T = SET.truss, mode = o.beams || 'sweep';
    return SET.heads.map((x, i) => {
      const pos = [x, T.y - .55, T.z];
      // targets change every two beats; the head swings to the next in the first two thirds of a beat
      const step = Math.floor(B.beat / 2), f = smooth(clamp((B.beat / 2 - step) * 3));
      const tgt = k => {
        if (mode === 'focus' && o.focus) return [o.focus[0] + Math.sin(i * 2.1) * .35, o.focus[1], o.focus[2] + Math.cos(i * 1.7) * .3];
        // fan: out over the audience, crossing each other in the air
        if (mode === 'fan') return [x * 1.5 + Math.sin(k * 1.3 + i) * 2.5, 1.6 + Math.cos(k + i) * 1.2, -3 + Math.sin(k * .7 + i * 2) * 2];
        if (mode === 'still') return [x * .6, 0, SET.disc.cz + 1];
        const a = k * 1.7 + i * 1.1;
        return [Math.sin(a) * 6.5, 0, SET.disc.cz + Math.cos(a * 1.3) * 4.5 - 1];
      };
      const A = tgt(step), Bt = tgt(step + 1);
      let aim = [lerp(A[0], Bt[0], f), lerp(A[1], Bt[1], f), lerp(A[2], Bt[2], f)];
      // focusMix (0..1) swings the beams from their pattern onto the focus point
      if (o.focus && o.focusMix > 0) { const m = smooth(clamp(o.focusMix)), q = [o.focus[0] + Math.sin(i * 2.1) * .35, o.focus[1] + Math.cos(i * 1.3) * .2, o.focus[2]]; aim = aim.map((v, j) => lerp(v, q[j], m)); }
      const col = o.beamCol ? o.beamCol(i) : LIGHTS[(i + B.bar) % 4];
      return { pos, aim, col, on: o.beamsOn ?? 1 };
    });
  }

  truss(g, cam, heads) {
    const T = SET.truss;
    for (const dy of [0, -.45]) {
      const a = cam.project([T.x0, T.y + dy, T.z]), b = cam.project([T.x1, T.y + dy, T.z]);
      g.strokeStyle = '#3a3350'; g.lineWidth = Math.max(1.5, .06 * cam.scale([0, T.y, T.z])); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    g.strokeStyle = '#2a2440'; g.lineWidth = Math.max(1, .03 * cam.scale([0, T.y, T.z])); g.beginPath();
    for (let x = T.x0; x < T.x1; x += .45) { const a = cam.project([x, T.y, T.z]), b = cam.project([x + .45, T.y - .45, T.z]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    g.stroke();
    // the heads: a yoke and a round lens that glows in its colour
    for (const h of heads) {
      const p = cam.project(h.pos), s = cam.scale(h.pos), d = norm(sub(h.aim, h.pos)), l = cam.project([h.pos[0] + d[0] * .3, h.pos[1] + d[1] * .3, h.pos[2] + d[2] * .3]);
      g.fillStyle = '#1f1a2e'; g.beginPath(); g.roundRect(p[0] - .22 * s, p[1] - .18 * s, .44 * s, .32 * s, .06 * s); g.fill();
      g.fillStyle = '#2c2540'; g.beginPath(); g.arc(l[0], l[1], .17 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = mixHex(h.col, '#ffffff', .55); g.globalAlpha = h.on; g.beginPath(); g.arc(l[0], l[1], .1 * s, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }
  }

  lightPass(g, cam, heads, o, wc) {
    const { W, H } = cam, t = o.time;
    const L = this.light; if (L.width !== W || L.height !== H) { L.width = W; L.height = H; }
    const lg = L.getContext('2d');
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, W, H);
    lg.globalCompositeOperation = 'lighter';
    for (const h of heads) if (h.on > 0) beam(lg, cam, h);
    // haze: the beams only show where there is haze, which drifts slowly (12 steps a second)
    const hz = this.hazeOf(W, H), step = Math.floor(t * 12) / 12;
    lg.globalCompositeOperation = 'destination-in';
    const ph = step * .018 % 1, off = (ph < .5 ? ph : 1 - ph) * hz.width;
    lg.imageSmoothingEnabled = true;
    lg.drawImage(hz, off, 0, hz.width / 2, hz.height, 0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(L, 0, 0);
    // pools of light where beams reach the floor
    for (const h of heads) if (h.on > 0 && h.aim[1] < .1) pool(g, cam, h);
    // a soft glow round everything bright: the wall and the beams, small and blurred
    const S = this.small, sw = Math.ceil(W / 10), sh = Math.ceil(H / 10);
    if (S.width !== sw || S.height !== sh) { S.width = sw; S.height = sh; }
    const sg = S.getContext('2d'); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, sw, sh);
    sg.drawImage(L, 0, 0, sw, sh);
    const Wl = SET.wall, a = cam.project([Wl.x0, Wl.y1, Wl.z]), b = cam.project([Wl.x1, Wl.y0, Wl.z]);
    sg.globalAlpha = .8; sg.drawImage(wc, a[0] / 10, a[1] / 10, (b[0] - a[0]) / 10, (b[1] - a[1]) / 10); sg.globalAlpha = 1;
    g.globalAlpha = .55; g.filter = 'blur(6px)'; g.drawImage(S, 0, 0, W, H); g.filter = 'none';
    g.restore();
  }

  /** The podium of player i: box, LED front with name and score, buzzer; the person behind. */
  podium(g, cam, p, pl, i, t, B, o) {
    if (!pl) return;
    const P = SET.pod, col = pl.color || PLAYERS[i % 4], x = p.x, z = p.z, w = P.w / 2, d = P.d / 2, h = P.h;
    // the person first, waist at 1.0 m, behind the podium
    const base = cam.project([x, 1.0, z + .35]), s = cam.scale([x, 1.0, z + .35]);
    const rim = pl.lit ? col : LIGHTS[(i + 1) % 4];
    person(g, base[0], base[1], s, { look: pl.look || lookOf(i, col), mood: pl.mood, arms: pl.arms, lift: pl.lift, lean: pl.lean, turn: pl.turn ?? (x < 0 ? .4 : x > 0 ? -.4 : 0), blink: blinkAt(i * 7 + 3, t), rim, rimSide: x <= 0 ? 1 : -1, talk: pl.talk });
    // the box: top, side, front
    const V = (xx, yy, zz) => cam.project([x + xx, yy, z + zz]);
    const top = [V(-w, h, -d), V(w, h, -d), V(w, h, d), V(-w, h, d)];
    const front = [V(-w, 0, -d), V(w, 0, -d), V(w, h, -d), V(-w, h, -d)];
    const sideX = cam.eye[0] > x + w ? w : cam.eye[0] < x - w ? -w : 0;
    if (sideX) { const sd = [V(sideX, 0, -d), V(sideX, 0, d), V(sideX, h, d), V(sideX, h, -d)]; g.fillStyle = shadeHex(col, -.72); poly(g, sd); g.fill(); }
    g.fillStyle = '#e9e4f5'; poly(g, top); g.fill();
    g.fillStyle = hexA(col, .35); poly(g, top); g.fill();
    // the buzzer: a dome on the top, lit when pressed
    const bz = cam.project([x, h + .02, z - .05]), bs = cam.scale([x, h, z - .05]), on = pl.buzz ?? 0;
    g.fillStyle = mixHex(shadeHex(col, -.3), '#ffffff', on * .6);
    g.beginPath(); g.ellipse(bz[0], bz[1] - .05 * bs, .16 * bs, .1 * bs, 0, Math.PI, 0); g.fill();
    if (on > 0) { const hg = g.createRadialGradient(bz[0], bz[1] - .06 * bs, 0, bz[0], bz[1] - .06 * bs, .9 * bs); hg.addColorStop(0, hexA(col, .7 * on)); hg.addColorStop(1, hexA(col, 0)); g.fillStyle = hg; g.beginPath(); g.arc(bz[0], bz[1] - .06 * bs, .9 * bs, 0, Math.PI * 2); g.fill(); }
    // the LED front: drawn on its own canvas, then into the face
    const fc = this.podCanvas(i);
    paintPodium(fc, pl, col, t, B, o);
    const fq = [V(-w + .05, h - .07, -d - .005), V(w - .05, h - .07, -d - .005), V(w - .05, .12, -d - .005), V(-w + .05, .12, -d - .005)];
    g.fillStyle = '#120b26'; poly(g, front); g.fill();
    quadImage(g, fc, fq);
    // the light strip at the foot and its glow on the floor
    const s0 = V(-w, .04, -d - .01), s1 = V(w, .04, -d - .01), lw = Math.max(1.5, .05 * cam.scale([x, 0, z]));
    g.strokeStyle = mixHex(col, '#ffffff', .4); g.lineWidth = lw; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter';
    const fl = g.createRadialGradient((s0[0] + s1[0]) / 2, s0[1], 0, (s0[0] + s1[0]) / 2, s0[1], Math.abs(s1[0] - s0[0]) * .75);
    fl.addColorStop(0, hexA(col, .35 + .35 * (pl.lit ? 1 : 0))); fl.addColorStop(1, hexA(col, 0));
    g.fillStyle = fl; g.beginPath(); g.ellipse((s0[0] + s1[0]) / 2, s0[1], Math.abs(s1[0] - s0[0]) * .75, Math.abs(s1[0] - s0[0]) * .16, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  podCanvas(i) {
    if (!this.podC[i]) { const c = document.createElement('canvas'); c.width = 300; c.height = 200; this.podC[i] = c; }
    return this.podC[i];
  }

  podBox(cam, p) {
    const P = SET.pod, a = cam.project([p.x - P.w / 2, P.h + .9, p.z]), b = cam.project([p.x + P.w / 2, 0, p.z - P.d / 2]);
    return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1], top: cam.project([p.x, P.h, p.z - P.d / 2]), head: cam.project([p.x, 1.75, p.z + .35]) };
  }

  host(g, cam, t, h, B, n = 3, gap = SET.pod.gap) {
    const { x, z } = hostAt(n, gap);
    const base = cam.project([x, 1.0, z + .3]), s = cam.scale([x, 1.0, z + .3]);
    person(g, base[0], base[1], s, { look: HOST, mood: h.mood || 'talk', arms: h.arms || 'card', lift: 1, turn: .5, blink: blinkAt(29, t), rim: C.cyan, rimSide: 1, talk: h.talk ?? (.5 + .5 * Math.sin(t * 13)) * (Math.sin(t * 2.3) > -.2 ? 1 : 0) });
    // the lectern: a narrow column with a light seam
    const V = (xx, yy, zz) => cam.project([x + xx, yy, z + zz]);
    const front = [V(-.38, 0, -.25), V(.38, 0, -.25), V(.45, 1.15, -.3), V(-.45, 1.15, -.3)];
    g.fillStyle = '#1a1236'; poly(g, front); g.fill();
    const top = [V(-.45, 1.15, -.3), V(.45, 1.15, -.3), V(.45, 1.15, .2), V(-.45, 1.15, .2)];
    g.fillStyle = '#d9d2ee'; poly(g, top); g.fill();
    const a = V(0, .1, -.27), b = V(0, 1.08, -.31);
    g.strokeStyle = hexA(C.gold, .6 + .4 * B.pulse); g.lineWidth = Math.max(1.5, .05 * s); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }

  crowd(g, cam, t, B, cheer) {
    // three tiers of seated people between us and the stage, rising towards the camera, dark
    // against the light and rimmed by it; drawn from the stage outwards
    for (const [row, z, y] of [[0, -.8, 1.05], [1, -1.9, 1.3], [2, -3.0, 1.55]]) {
      for (let k = -24; k <= 24; k++) {
        const seed = k * 7 + row * 131, x = k * .62 + (row % 2 ? .31 : 0) + (hash(seed) - .5) * .2;
        const p = cam.project([x, y + (hash(seed, 2) - .5) * .12, z]), s = cam.scale([x, y, z]);
        if (p[0] < -s || p[0] > cam.W + s || p[2] < .3) continue;
        const up = cheer * (hash(seed, 5) < .7 ? 1 : 0) * (.6 + .4 * Math.sin(t * 9 + seed));
        const clap = B.pulse * (hash(seed, 9) < .5 ? 1 : 0) * (1 - cheer);
        g.fillStyle = '#05030c';
        // shoulders, head, hair
        g.beginPath(); g.ellipse(p[0], p[1] + .32 * s, .27 * s, .2 * s, 0, Math.PI, 0); g.fill();
        g.fillRect(p[0] - .27 * s, p[1] + .32 * s, .54 * s, cam.H);
        g.beginPath(); g.ellipse(p[0], p[1], .1 * s, .125 * s, 0, 0, Math.PI * 2); g.fill();
        if (hash(seed, 3) < .4) { g.beginPath(); g.arc(p[0], p[1] - .05 * s, .12 * s, Math.PI, 0); g.fill(); }
        // arms up when cheering, hands together on the beat when clapping
        if (up > .05) for (const sg of [-1, 1]) { g.strokeStyle = '#05030c'; g.lineWidth = .08 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0] + sg * .2 * s, p[1] + .3 * s); g.lineTo(p[0] + sg * (.25 + .05 * up) * s, p[1] + (.3 - .75 * up) * s); g.stroke(); }
        else if (clap > .3) { g.fillStyle = '#05030c'; g.beginPath(); g.ellipse(p[0], p[1] + .3 * s, .07 * s, .09 * s, 0, 0, Math.PI * 2); g.fill(); }
        // the rim of stage light on the top of the head, in the light of the bar
        g.strokeStyle = hexA(LIGHTS[(B.bar + (k > 0 ? 1 : 0)) % 4], .32); g.lineWidth = Math.max(1, .012 * s);
        g.beginPath(); g.ellipse(p[0], p[1] + .004 * s, .096 * s, .121 * s, 0, Math.PI * 1.25, Math.PI * 1.75); g.stroke();
      }
    }
  }
}

/** Where the host stands: left of the podium row, a little in front of it. */
export const hostAt = (n, gap = SET.pod.gap) => ({ x: -((Math.max(1, n) - 1) / 2 * gap + SET.pod.w / 2 + 1.15), z: 4.4 });

/** Podium positions for n players, centred, on an arc that opens towards us. */
export function podiums(n, gap = SET.pod.gap) {
  const P = SET.pod;
  return Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * gap; return { x, z: P.z + Math.abs(x) * .12 }; });
}

function paintPodium(c, pl, col, t, B) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // a dark LED panel tinted by the player's colour, brighter while they are lit
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, shadeHex(col, -.72)); gr.addColorStop(1, shadeHex(col, -.86));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (pl.lit) { g.fillStyle = hexA(col, .16 + .14 * B.pulse); g.fillRect(0, 0, w, h); }
  // the name on a band of the player's colour, the score in bright dot-matrix figures
  g.fillStyle = col; g.fillRect(0, 0, w, h * .32);
  g.fillStyle = shadeHex(col, -.82); g.font = `400 ${Math.round(h * .19)}px Bungee, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(pl.name || '').toUpperCase().slice(0, 12), w / 2, h * .17, w * .9);
  const sc = pl.score != null ? (typeof pl.score === 'string' ? pl.score : String(Math.round(pl.score))) : '';
  const d = Math.min(h * .5 / 7, w * .86 / Math.max(5, sc.length * 6));
  dots(g, sc, w / 2, h * .41, d, { on: mixHex(col, '#ffffff', .7), off: 'rgba(255,255,255,.07)', align: 'center', glow: .4 });
  ledGrid(g, 0, 0, w, h, 5, .22);
}

/** Draws image c into a screen quad [tl, tr, br, bl] (affine strips). */
export function quadImage(g, c, q, strips = 10) {
  const [A, B, Cc, D] = q, iw = c.width, ih = c.height;
  for (let i = 0; i < strips; i++) {
    const f0 = i / strips, f1 = (i + 1) / strips;
    const a = lp(A, B, f0), b = lp(A, B, f1), d = lp(D, Cc, f0), e = lp(D, Cc, f1);
    g.save(); g.beginPath(); g.moveTo(a[0] - .4, a[1]); g.lineTo(b[0] + .4, b[1]); g.lineTo(e[0] + .4, e[1]); g.lineTo(d[0] - .4, d[1]); g.closePath(); g.clip();
    const sw = iw / strips;
    g.transform((b[0] - a[0]) / sw, (b[1] - a[1]) / sw, (d[0] - a[0]) / ih, (d[1] - a[1]) / ih, a[0], a[1]);
    g.drawImage(c, iw * f0, 0, sw + .5, ih, 0, 0, sw + .5, ih);
    g.restore();
  }
}
const lp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

export function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }

/** A beam from a moving head to where it aims (a cone of light seen from the side). */
function beam(g, cam, h) {
  const d = norm(sub(h.aim, h.pos)), len = Math.hypot(...sub(h.aim, h.pos)), half = .085;
  let L = len;
  // keep the beam in front of the camera
  for (let k = 0; k < 8 && cam.depth([h.pos[0] + d[0] * L, h.pos[1] + d[1] * L, h.pos[2] + d[2] * L]) < .6; k++) L *= .7;
  const E = [h.pos[0] + d[0] * L, h.pos[1] + d[1] * L, h.pos[2] + d[2] * L];
  const a = cam.project(h.pos), b = cam.project(E);
  const vx = b[0] - a[0], vy = b[1] - a[1], vl = Math.hypot(vx, vy) || 1, nx = -vy / vl, ny = vx / vl;
  const w0 = Math.max(1.5, .14 * cam.scale(h.pos)), w1 = Math.max(w0 * 2, L * Math.tan(half) * cam.scale(E));
  const air = h.aim[1] > .1;
  for (const [k, al] of [[1, .26], [.42, .4], [.14, .5]]) {
    const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    gr.addColorStop(0, hexA(mixHex(h.col, '#ffffff', .35), al * h.on));
    gr.addColorStop(.6, hexA(h.col, al * .55 * h.on));
    gr.addColorStop(1, hexA(h.col, (air ? 0 : al * .3) * h.on));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(a[0] + nx * w0 * k, a[1] + ny * w0 * k); g.lineTo(b[0] + nx * w1 * k, b[1] + ny * w1 * k); g.lineTo(b[0] - nx * w1 * k, b[1] - ny * w1 * k); g.lineTo(a[0] - nx * w0 * k, a[1] - ny * w0 * k); g.closePath(); g.fill();
  }
}

function pool(g, cam, h) {
  const r = Math.hypot(...sub(h.aim, h.pos)) * Math.tan(.085) * 1.1;
  const pts = Array.from({ length: 28 }, (_, i) => cam.project([h.aim[0] + Math.cos(i / 28 * Math.PI * 2) * r, .01, h.aim[2] + Math.sin(i / 28 * Math.PI * 2) * r]));
  const c = cam.project([h.aim[0], .01, h.aim[2]]), rx = Math.max(...pts.map(p => Math.abs(p[0] - c[0]))) || 1, ry = Math.max(...pts.map(p => Math.abs(p[1] - c[1]))) || 1;
  g.save(); g.translate(c[0], c[1]); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, hexA(mixHex(h.col, '#ffffff', .4), .5 * h.on)); gr.addColorStop(.6, hexA(h.col, .22 * h.on)); gr.addColorStop(1, hexA(h.col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** Confetti shot from two cannons at the stage's front corners, `dt` seconds after the shot. */
export function confetti(g, cam, dt, n = 240) {
  if (dt <= 0 || dt > 9) return;
  const cols = [C.gold, C.magenta, C.cyan, '#ffffff', C.violet, '#ff7a3d'];
  const k = 1.4, grav = 9.8;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, h1 = hash(i, 1), h2 = hash(i, 2), h3 = hash(i, 3), h4 = hash(i, 4);
    const o = [side * 6.2, .6, 3.6];
    const v = [-side * (2 + 4 * h1), 9 + 7 * h2, (h3 - .5) * 4];
    const e = 1 - Math.exp(-k * dt);
    const vt = 1.1 + .6 * h4; // terminal fall speed of a paper flake
    const x = o[0] + v[0] / k * e + Math.sin(dt * (2 + 3 * h3) + i) * .35 * Math.min(1, dt);
    const y = o[1] + (v[1] + vt) / k * e - vt * dt;
    const z = o[2] + v[2] / k * e + Math.cos(dt * (1.5 + 2 * h1) + i) * .3 * Math.min(1, dt);
    if (y < 0) continue;
    const p = cam.project([x, y, z]); if (p[2] < .4) continue;
    const s = cam.scale([x, y, z]) * (.05 + .04 * h2), spin = dt * (6 + 8 * h1) + i;
    g.save(); g.translate(p[0], p[1]); g.rotate(spin * .7);
    g.fillStyle = cols[i % cols.length]; g.globalAlpha = .95;
    g.fillRect(-s, -s * .55 * Math.abs(Math.cos(spin)), s * 2, s * 1.1 * Math.abs(Math.cos(spin)) + .5);
    g.restore();
  }
}
