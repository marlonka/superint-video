/**
 * briefing-board medium: an engineering wall seen in office light.
 *
 * The wall is a world in millimetres. On it hangs a gridded enamel board (a fine grid every 25 mm,
 * a stronger one every 100 mm) in an anodised aluminium frame with a tray under it. Sheets of
 * printer paper, photographic prints and index cards are put up on the board and held by round
 * magnets, push-pin magnets and strips of masking tape. A camera on a rostrum looks at the wall
 * square on and moves over it (`look`, `cameraAt`): x, y the wall point in the middle of the frame,
 * z the pixels per millimetre.
 *
 * Light makes it a physical place: a soft window light falls from the left across the board, a cool
 * ceiling light fills the rest and fades towards the floor (`light`, drawn as a map the whole frame
 * is multiplied by); the enamel and the photo prints carry a soft gloss that slides with the camera;
 * every sheet, card, magnet and pin casts a soft shadow away from the window, deeper where a sheet's
 * free corners curl off the board. Shadows are made from a blurred sprite drawn in nine pieces (never
 * canvas shadowBlur, which is not deterministic).
 *
 * Three canvases and one layer of type: `base` (wall, board, paper and prints), the DOM `#world`
 * (printed type that Studio can edit, moved with the camera), `top` (magnets, pins, tape, the
 * marker), `light` (the light map, multiplied over everything). `dip` fades the frame to the ground
 * colour at the entrance and the exit.
 */
import { clamp, lerp, E } from './kit.js';

export const TAU = Math.PI * 2;

// ---------------------------------------------------------------- colours and sizes

export const COL = {
  ground: '#e3e5e2', wall: '#d7d2c9', board: '#f2f4f2',
  grid: [92, 124, 152], frame: '#c9ced3', frameLo: '#9aa1a8', frameHi: '#eef1f3', cap: '#3b3f45',
  paper: '#fcfbf8', card: '#ffffff', ink: '#1e2227', soft: '#5c636b',
  tape: [236, 225, 192], tapeEdge: [210, 196, 158],
  magnet: { red: '#d63b2d', blue: '#2b62b8', yellow: '#f0c030', black: '#2b2d31', white: '#f1f1ee', green: '#2f9a5e', orange: '#ea7d1f' },
};

/** Paper and print sizes in millimetres, [w, h]. */
export const SIZE = {
  A3L: [420, 297], A3P: [297, 420], A4L: [297, 210], A4P: [210, 297], A5L: [210, 148], A5P: [148, 210],
  A6L: [148, 105], card: [127, 76], photo: [150, 100], photoL: [180, 120], photoXL: [240, 160],
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const shadeHex = (h, k) => { const c = hexRGB(h).map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)); return `rgb(${c[0]},${c[1]},${c[2]})`; };

// ---------------------------------------------------------------- the stage and the camera

/**
 * The stage of one scene: its canvases (`base`, `top`, `light`), the type layer (`world`), the dip
 * (`dip`), the frame size and the board's size in mm.
 */
export function stage(els, W, H, { board = [2400, 1200] } = {}) {
  for (const c of [els.base, els.top, els.light]) { c.width = W; c.height = H; }
  const S = {
    ...els, W, H, board: { w: board[0], h: board[1] },
    gb: els.base.getContext('2d'), gt: els.top.getContext('2d'), gl: els.light.getContext('2d'),
    cam: { x: board[0] / 2, y: board[1] / 2, z: 1 }, t: 0,
  };
  S.map = lightMap(S.board);
  return S;
}

/** Points the camera: {x, y} of the wall in the middle of the frame, z px per mm. Clears the canvases. */
export function look(S, cam) {
  S.cam = cam;
  const { W, H } = S, z = cam.z, ox = W / 2 - cam.x * z, oy = H / 2 - cam.y * z;
  S.m = [z, 0, 0, z, ox, oy];
  for (const g of [S.gb, S.gt]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); }
  S.world.style.transform = `matrix(${z.toFixed(6)}, 0, 0, ${z.toFixed(6)}, ${ox.toFixed(3)}, ${oy.toFixed(3)})`;
  return S;
}

/** The camera's transform on a canvas (world mm → frame px). */
export const onWall = (S, g) => g.setTransform(...S.m);

/** A wall point in frame pixels. */
export const toScreen = (S, x, y) => [S.m[4] + x * S.cam.z, S.m[5] + y * S.cam.z];

/** A wall rectangle [x, y, w, h] in frame pixels, as an actor box. */
export function screenBox(S, id, [x, y, w, h]) {
  const [a, b] = toScreen(S, x, y);
  return { id, x: a, y: b, w: w * S.cam.z, h: h * S.cam.z };
}

/**
 * The camera along keys [{t, x, y, z} | {t, rect, into}] at time t: eased from key to key (a rostrum
 * camera that moves, then dwells), z on a log scale, with a slow drift in so a hold never stands
 * still. `rect` keys frame a wall rectangle into a frame rectangle (px) of a W×H frame.
 */
export function cameraAt(keys, t, W, H, { drift = 0.006 } = {}) {
  const K = keys.map(k => {
    if (!k.rect) return k;
    const [x, y, w, h] = k.rect, [fx, fy, fw, fh] = k.into || [0, 0, W, H];
    const z = Math.min(fw / w, fh / h);
    // the wall point under the frame's middle, so the rectangle's middle lands in the frame rectangle's middle
    return { t: k.t, z, x: x + w / 2 + (W / 2 - (fx + fw / 2)) / z, y: y + h / 2 + (H / 2 - (fy + fh / 2)) / z };
  });
  let a = K[0], b = K[0], u = 0;
  if (t >= K[K.length - 1].t) a = b = K[K.length - 1];
  else for (let i = 0; i < K.length - 1; i++) {
    if (t >= K[i].t && t < K[i + 1].t) { a = K[i]; b = K[i + 1]; u = (t - a.t) / Math.max(1e-6, b.t - a.t); break; }
  }
  const e = E.inOut(clamp(u));
  const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) * (1 + drift * t);
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z };
}

// ---------------------------------------------------------------- soft shadows (nine-slice sprite)

let SPRITE = null;
const SPR = 96, CORE = 32;
function sprite() {
  if (SPRITE) return SPRITE;
  // a square of CORE px blurred by three box passes into a sprite of SPR px: the edge falls off over CORE px
  const n = SPR, a = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = x >= CORE && x < n - CORE && y >= CORE && y < n - CORE ? 1 : 0;
  const blur = (src, r) => {
    const out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) { const xx = Math.min(n - 1, Math.max(0, x + k)); s += src[y * n + xx]; }
      out[y * n + x] = s / (2 * r + 1);
    }
    const out2 = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) { const yy = Math.min(n - 1, Math.max(0, y + k)); s += out[yy * n + x]; }
      out2[y * n + x] = s / (2 * r + 1);
    }
    return out2;
  };
  let b = a;
  for (let i = 0; i < 3; i++) b = blur(b, 9);
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { img.data[i * 4] = 18; img.data[i * 4 + 1] = 20; img.data[i * 4 + 2] = 26; img.data[i * 4 + 3] = Math.round(255 * Math.min(1, b[i])); }
  g.putImageData(img, 0, 0);
  SPRITE = c;
  return c;
}

/**
 * A soft shadow of the rectangle [x, y, w, h] (in the canvas's current units) whose edge fades over
 * 2·b: the sprite drawn in nine pieces, so corners stay round at any size.
 */
export function softRect(g, x, y, w, h, b, alpha = 0.3) {
  if (alpha <= 0.002) return;
  b = Math.max(0.01, Math.min(b, w / 2, h / 2));
  const s = sprite(), C = CORE, M = SPR - 2 * C;
  const X = [x - b, x + b, x + w - b, x + w + b], Y = [y - b, y + b, y + h - b, y + h + b];
  const SX = [0, C, C + M, SPR], SY = SX;
  const ga = g.globalAlpha;
  g.globalAlpha = ga * alpha;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const dw = X[i + 1] - X[i], dh = Y[j + 1] - Y[j];
    if (dw <= 0 || dh <= 0) continue;
    g.drawImage(s, SX[i], SY[j], SX[i + 1] - SX[i], SY[j + 1] - SY[j], X[i], Y[j], dw, dh);
  }
  g.globalAlpha = ga;
}

/** A soft round shadow: a disc of radius r whose edge fades over 2·b. */
export function softDisc(g, x, y, r, b, alpha = 0.3) {
  if (alpha <= 0.002) return;
  const r0 = Math.max(0, r - b), r1 = r + b;
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  gr.addColorStop(0, `rgba(18,20,26,${alpha})`);
  gr.addColorStop(0.5, `rgba(18,20,26,${alpha * 0.5})`);
  gr.addColorStop(1, 'rgba(18,20,26,0)');
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y, r1, 0, TAU); g.fill();
  if (r0 > 0) { g.fillStyle = `rgba(18,20,26,${alpha})`; g.beginPath(); g.arc(x, y, r0, 0, TAU); g.fill(); }
}

// ---------------------------------------------------------------- the office light

/** The light from where it falls: a direction (x, y per mm of height) for every cast shadow. */
export const SUN = [0.34, 0.5];

/**
 * The light map of the wall in a canvas at 0.2 px/mm: a cool ceiling light that fades towards the
 * floor and away from the window, and the soft warm light of a tall window on the left, falling in
 * a slanted band crossed by the shadows of its two mullions. Built once per board size.
 */
export function lightMap(board, o = {}) {
  const pad = 1400, sc = 0.2;
  const R = [-pad, -pad, board.w + 2 * pad, board.h + 2 * pad];
  const w = Math.round(R[2] * sc), h = Math.round(R[3] * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.setTransform(sc, 0, 0, sc, pad * sc, pad * sc);
  // ambient: brighter high up and towards the window side, falling off away from both
  const amb = g.createLinearGradient(0, -pad, 0, board.h + pad);
  amb.addColorStop(0, 'rgb(230,233,236)'); amb.addColorStop(0.42, 'rgb(215,218,222)'); amb.addColorStop(1, 'rgb(184,186,191)');
  g.fillStyle = amb; g.fillRect(-pad, -pad, R[2], R[3]);
  const side = g.createLinearGradient(-pad, 0, board.w + pad, 0);
  side.addColorStop(0, 'rgba(255,250,240,0.4)'); side.addColorStop(0.45, 'rgba(255,250,240,0.05)'); side.addColorStop(0.75, 'rgba(60,64,72,0)'); side.addColorStop(1, 'rgba(60,64,72,0.1)');
  g.fillStyle = side; g.fillRect(-pad, -pad, R[2], R[3]);
  // the window's light on its own layer, blurred soft: a broad slanted band, brightest at its middle
  const band = document.createElement('canvas'); band.width = w; band.height = h;
  const b = band.getContext('2d');
  b.setTransform(sc, 0, 0, sc, pad * sc, pad * sc);
  const x0 = o.x ?? board.w * 0.1, bw = o.width ?? board.w * 0.42, slope = o.slope ?? 0.5;
  const top = -pad, bot = board.h + pad, mid = board.h / 2;
  b.save();
  b.transform(1, 0, slope, 1, -slope * mid, 0);
  const across = b.createLinearGradient(x0, 0, x0 + bw, 0);
  across.addColorStop(0, 'rgba(255,249,238,0)'); across.addColorStop(0.28, 'rgba(255,249,238,0.9)');
  across.addColorStop(0.55, 'rgba(255,249,238,1)'); across.addColorStop(1, 'rgba(255,249,238,0)');
  b.fillStyle = across; b.fillRect(x0, top, bw, bot - top);
  b.restore();
  boxBlur(band, 14);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = o.strength ?? 0.9;
  g.drawImage(band, 0, 0);
  g.globalAlpha = 1;
  // a ceiling light over the middle of the board, a soft pool high up
  g.setTransform(sc, 0, 0, sc, pad * sc, pad * sc);
  g.save(); g.translate(board.w * 0.62, -board.h * 0.05); g.scale(board.w * 0.5, board.h * 0.55);
  const pool = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  pool.addColorStop(0, 'rgba(250,252,255,0.35)'); pool.addColorStop(1, 'rgba(250,252,255,0)');
  g.fillStyle = pool; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
  g.restore();
  return { c, R };
}

function boxBlur(canvas, r) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const img = g.getImageData(0, 0, w, h), d = img.data, n = w * h;
  const ch = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) ch[k][i] = d[i * 4 + k];
  const pass = (a, horiz) => {
    const out = new Float32Array(n);
    const L = horiz ? w : h, M2 = horiz ? h : w;
    for (let j = 0; j < M2; j++) {
      let s = 0;
      const at = i => (horiz ? j * w + i : i * w + j);
      for (let i = -r; i <= r; i++) s += a[at(Math.min(L - 1, Math.max(0, i)))];
      for (let i = 0; i < L; i++) {
        out[at(i)] = s / (2 * r + 1);
        s += a[at(Math.min(L - 1, i + r + 1))] - a[at(Math.max(0, i - r))];
      }
    }
    return out;
  };
  for (let k = 0; k < 4; k++) { let a = ch[k]; for (let p = 0; p < 2; p++) { a = pass(a, true); a = pass(a, false); } ch[k] = a; }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.round(ch[k][i]);
  g.putImageData(img, 0, 0);
}

/**
 * The light over the whole frame: the map under the camera, then the lens's falloff to the corners.
 * `dim` (0–1) lowers the room light (the outro's evening), `warm` shifts it towards the window's.
 */
export function light(S, { dim = 0, vignette = 0.2 } = {}) {
  const g = S.gl, { W, H } = S;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  onWall(S, g);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const [x, y, w, h] = S.map.R;
  g.drawImage(S.map.c, x, y, w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (dim > 0) { g.fillStyle = `rgba(40,44,60,${0.22 * dim})`; g.fillRect(0, 0, W, H); }
  const r = Math.hypot(W, H) / 2;
  const v = g.createRadialGradient(W / 2, H / 2, r * 0.45, W / 2, H / 2, r);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${vignette})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- the wall and the board

/** The visible part of the wall, in mm: [x0, y0, x1, y1]. */
export function viewOf(S) {
  const { W, H, cam } = S, z = cam.z;
  return [cam.x - W / 2 / z, cam.y - H / 2 / z, cam.x + W / 2 / z, cam.y + H / 2 / z];
}

const FR = 26; // the frame's width

/** The wall, the board in its frame with the tray under it, the grid and the enamel's gloss. */
export function drawBoard(S, { gloss = 1 } = {}) {
  const g = S.gb, { w, h } = S.board, z = S.cam.z, px = 1 / z;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = COL.wall; g.fillRect(0, 0, S.W, S.H);
  onWall(S, g);
  const [vx0, vy0, vx1, vy1] = viewOf(S);
  const seen = vx0 < -2 || vy0 < -2 || vx1 > w + 2 || vy1 > h + 2;
  if (seen) {
    // the board stands 18 mm off the wall: its shadow, then the frame
    softRect(g, -FR + 10, -FR + 16, w + 2 * FR, h + 2 * FR, 22, 0.32);
    softRect(g, -FR + 3, -FR + 5, w + 2 * FR, h + 2 * FR, 5, 0.25);
    frame(g, w, h, px);
    tray(g, w, h, px);
  }
  // the enamel
  g.fillStyle = COL.board; g.fillRect(0, 0, w, h);
  // the frame stands proud of the enamel: its shadow under the top bar and beside the left bar
  if (seen || vy0 < 40 || vx0 < 40) {
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    softRect(g, -40, -40, w + 80, 46, 7, 0.16);
    softRect(g, -40, -40, 44, h + 80, 6, 0.12);
    g.restore();
  }
  // the printed grid: lines too thin for a pixel are drawn one pixel wide and fainter
  const x0 = Math.max(0, Math.floor(vx0 / 25) * 25), x1 = Math.min(w, vx1), y0 = Math.max(0, Math.floor(vy0 / 25) * 25), y1 = Math.min(h, vy1);
  for (const [step, width, alpha] of [[25, 0.45, 0.17], [100, 0.8, 0.3]]) {
    const lw = Math.max(width, px), a = alpha * Math.min(1, width / px);
    g.strokeStyle = rgba(COL.grid, a.toFixed(3)); g.lineWidth = lw;
    g.beginPath();
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) { if (step === 25 && x % 100 === 0) continue; g.moveTo(x, Math.max(0, vy0)); g.lineTo(x, Math.min(h, vy1)); }
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { if (step === 25 && y % 100 === 0) continue; g.moveTo(Math.max(0, vx0), y); g.lineTo(Math.min(w, vx1), y); }
    g.stroke();
  }
  // the gloss: the reflection of a ceiling panel, sliding a little with the camera
  if (gloss > 0) {
    const sx = w * 0.64 + 0.3 * (S.cam.x - w / 2), sy = h * 0.16 + 0.22 * (S.cam.y - h / 2);
    g.save();
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.globalCompositeOperation = 'screen';
    g.translate(sx, sy); g.rotate(-0.05); g.scale(w * 0.42, h * 0.2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(255,255,255,${0.42 * gloss})`); gr.addColorStop(0.55, `rgba(255,255,255,${0.14 * gloss})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
    g.restore();
  }
}

function frame(g, w, h, px) {
  // four bars of an anodised profile: lit from above left, a dark seam where they meet the enamel
  const bar = (x, y, bw, bh, vertical, lit) => {
    const gr = vertical ? g.createLinearGradient(x, 0, x + bw, 0) : g.createLinearGradient(0, y, 0, y + bh);
    gr.addColorStop(0, lit ? COL.frameHi : COL.frame); gr.addColorStop(0.35, COL.frame); gr.addColorStop(0.8, COL.frame); gr.addColorStop(1, COL.frameLo);
    g.fillStyle = gr; g.fillRect(x, y, bw, bh);
  };
  bar(-FR, -FR, w + 2 * FR, FR, false, true);
  bar(-FR, h, w + 2 * FR, FR, false, false);
  bar(-FR, 0, FR, h, true, true);
  bar(w, 0, FR, h, true, false);
  g.strokeStyle = 'rgba(40,44,50,0.55)'; g.lineWidth = Math.max(1.2, px);
  g.strokeRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = Math.max(1, px);
  g.strokeRect(-FR + 1, -FR + 1, w + 2 * FR - 2, h + 2 * FR - 2);
  // corner caps
  g.fillStyle = COL.cap;
  for (const [x, y] of [[-FR - 2, -FR - 2], [w - 4, -FR - 2], [-FR - 2, h - 4], [w - 4, h - 4]]) {
    g.beginPath(); g.roundRect(x, y, FR + 6, FR + 6, 7); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (const [x, y] of [[-FR - 2, -FR - 2], [w - 4, -FR - 2], [-FR - 2, h - 4], [w - 4, h - 4]]) { g.beginPath(); g.roundRect(x + 2, y + 2, FR + 2, 6, 3); g.fill(); }
}

function tray(g, w, h, px) {
  // a shelf under the board: its front lip, three markers and two spare magnets lying in it
  const x0 = w * 0.18, x1 = w * 0.82, y = h + FR - 4, th = 34;
  softRect(g, x0 + 4, y + 10, x1 - x0, th, 10, 0.3);
  // markers behind the lip: only their tops show
  const markers = [[x0 + 60, '#d3261e'], [x0 + 230, '#1f4fb8'], [x0 + 400, '#24262a'], [x0 + 570, '#2f9a5e']];
  for (const [mx, cap] of markers) {
    g.fillStyle = '#f4f4f2'; g.beginPath(); g.roundRect(mx, y - 8, 130, 16, 8); g.fill();
    g.fillStyle = cap; g.beginPath(); g.roundRect(mx + 96, y - 9, 42, 18, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(mx + 8, y - 6, 80, 2.5);
  }
  const gr = g.createLinearGradient(0, y, 0, y + th);
  gr.addColorStop(0, COL.frameHi); gr.addColorStop(0.25, COL.frame); gr.addColorStop(1, COL.frameLo);
  g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y, x1 - x0, th, 4); g.fill();
  g.strokeStyle = 'rgba(40,44,50,0.35)'; g.lineWidth = Math.max(1, px); g.stroke();
  g.fillStyle = COL.cap;
  g.beginPath(); g.roundRect(x0 - 8, y - 2, 12, th + 4, 3); g.fill();
  g.beginPath(); g.roundRect(x1 - 4, y - 2, 12, th + 4, 3); g.fill();
}

// ---------------------------------------------------------------- things on the board

/**
 * Where an item is while it is being put up: k 0→1 (eased), from the side `from` ([dx, dy] in mm,
 * the hand's way in), held off the board (`lift` 1 → 0), turned a little more and a little larger
 * (nearer the camera). Returns {x, y, rot, s, lift, a} for the item's middle.
 */
export function poseOf(it, k = 1) {
  const e = E.out(clamp(k)), lift = 1 - e, f = it.from || [0, 60];
  return {
    x: it.x + it.w / 2 + f[0] * lift, y: it.y + it.h / 2 + f[1] * lift,
    rot: (it.rot || 0) + (it.spin ?? 0.06) * lift, s: 1 + 0.045 * lift, lift, a: clamp(k * 4),
  };
}

/** The item's transform on a canvas (on the wall, at its pose), with its top-left corner at 0, 0. */
export function itemSpace(S, g, it, P) {
  onWall(S, g);
  g.translate(P.x, P.y); g.rotate(P.rot); g.scale(P.s, P.s); g.translate(-it.w / 2, -it.h / 2);
}

/** The CSS transform that puts an item's type layer on its pose (inside #world). */
export const cssPose = (it, P) => `translate(${P.x.toFixed(3)}px, ${P.y.toFixed(3)}px) rotate(${P.rot.toFixed(5)}rad) scale(${P.s.toFixed(5)}) translate(${(-it.w / 2).toFixed(3)}px, ${(-it.h / 2).toFixed(3)}px)`;

/**
 * Draws an item on the base canvas: its shadows (a tight one where it touches, a soft one that
 * grows while it is held off the board and where its free corners curl), the paper or print, what
 * is printed on it (`it.paint(g, it, S)` in the item's mm), and the curl's shading.
 * Item: {x, y, w, h, rot, kind: 'sheet' | 'card' | 'photo', paper, paint, curl (0–1), from, k}.
 */
export function drawItem(S, it, k = 1) {
  if (k <= 0) return null;
  const g = S.gb, P = poseOf(it, k), { w, h } = it, curl = it.curl ?? (it.kind === 'photo' ? 0.4 : 1);
  g.save();
  onWall(S, g);
  g.globalAlpha = P.a;
  // shadows, in wall directions: they fall away from the window whatever the item's turn
  const hgt = 1.2 + P.lift * 70;
  g.save();
  g.translate(P.x, P.y); g.rotate(P.rot); g.scale(P.s, P.s);
  softRect(g, -w / 2 + SUN[0] * hgt * 0.6, -h / 2 + SUN[1] * hgt * 0.6, w, h, 0.9 + hgt * 0.25, 0.26 * (1 - P.lift * 0.4));
  softRect(g, -w / 2 + SUN[0] * (hgt + 4), -h / 2 + SUN[1] * (hgt + 4), w, h, 4 + hgt * 0.45, 0.13);
  if (curl > 0) softRect(g, -w / 2 + SUN[0] * 9, h * 0.12 + SUN[1] * 9, w, h * 0.38, 7, 0.12 * curl);
  g.restore();
  itemSpace(S, g, it, P);
  // the sheet
  const paper = it.paper || (it.kind === 'card' ? COL.card : COL.paper);
  g.fillStyle = paper;
  if (it.kind === 'card' && it.round !== 0) { g.beginPath(); g.roundRect(0, 0, w, h, it.round ?? 2.5); g.fill(); } else g.fillRect(0, 0, w, h);
  if (it.paint) { g.save(); it.paint(g, it, S, P); g.restore(); }
  // the curl: the lower part turns a little away from the light
  if (curl > 0) {
    const gr = g.createLinearGradient(0, h * 0.55, 0, h);
    gr.addColorStop(0, 'rgba(30,34,40,0)'); gr.addColorStop(1, `rgba(30,34,40,${0.05 * curl})`);
    g.fillStyle = gr; g.fillRect(0, h * 0.55, w, h * 0.45);
    const side = g.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, 'rgba(255,255,255,0)'); side.addColorStop(0.85, 'rgba(255,255,255,0)'); side.addColorStop(1, `rgba(30,34,40,${0.03 * curl})`);
    g.fillStyle = side; g.fillRect(0, 0, w, h);
  }
  // the paper's edge, a hair darker than its face
  g.strokeStyle = 'rgba(40,44,50,0.16)'; g.lineWidth = Math.max(0.25, 0.8 / S.cam.z);
  g.strokeRect(0, 0, w, h);
  g.restore();
  return P;
}

/**
 * A photograph on photo paper: the picture (a canvas) inside a white border, with the print's gloss,
 * which moves with the camera. For drawItem's `paint`.
 */
export function paintPhoto(img, { border = 4, gloss = 1, caption = null } = {}) {
  return (g, it, S) => {
    const iw = it.w - 2 * border, ih = it.h - 2 * border - (caption ? 9 : 0);
    g.drawImage(img, border, border, iw, ih);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 0.3; g.strokeRect(border, border, iw, ih);
    if (caption) {
      g.fillStyle = 'rgba(30,34,40,0.75)'; g.font = `600 4.2px ${"'Geist', sans-serif"}`; g.textBaseline = 'middle';
      g.fillText(caption, border + 1, it.h - border - 4.2);
    }
    if (gloss > 0) {
      const d = (S.cam.x - it.x) * 0.25;
      const gr = g.createLinearGradient(-it.w * 0.2 + d, 0, it.w * 0.9 + d, it.h);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, `rgba(255,255,255,${0.16 * gloss})`); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.fillRect(0, 0, it.w, it.h); g.restore();
    }
  };
}

// ---------------------------------------------------------------- holders: magnets, pins, tape

/**
 * A round magnet of radius r (mm) at (x, y) in the canvas's current space, colour c. k 0→1 puts it
 * on: it comes in nearer the camera (larger, its shadow far and soft) and snaps to the board.
 */
export function magnet(g, x, y, r, c, k = 1) {
  if (k <= 0) return;
  const e = E.out(clamp(k)), lift = 1 - e, s = 1 + 0.35 * lift, R = r * s;
  const a0 = g.globalAlpha;
  g.globalAlpha = a0 * clamp(k * 5);
  const hgt = 7 + lift * 60;
  softDisc(g, x + SUN[0] * hgt, y + SUN[1] * hgt, R * 0.98, R * 0.3 + lift * 12, 0.36 * (1 - lift * 0.5));
  softDisc(g, x + 0.8, y + 1.3, R * 1.0, R * 0.08, 0.38 * (1 - lift));
  const lit = shadeHex(c, 0.42), dark = shadeHex(c, -0.32);
  const gr = g.createRadialGradient(x - R * 0.32, y - R * 0.36, R * 0.05, x, y, R);
  gr.addColorStop(0, lit); gr.addColorStop(0.45, c); gr.addColorStop(0.86, c); gr.addColorStop(1, dark);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
  // the dome's rim catches a thin line of light on the window side
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = R * 0.06;
  g.beginPath(); g.arc(x, y, R * 0.9, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = R * 0.05;
  g.beginPath(); g.arc(x, y, R * 0.97, 0, TAU); g.stroke();
  // the highlight of the window on the dome
  const hl = g.createRadialGradient(x - R * 0.36, y - R * 0.4, 0, x - R * 0.36, y - R * 0.4, R * 0.36);
  hl.addColorStop(0, 'rgba(255,255,255,0.85)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.beginPath(); g.arc(x - R * 0.36, y - R * 0.4, R * 0.36, 0, TAU); g.fill();
  g.globalAlpha = a0;
}

/** A push-pin magnet: a small foot on the board, a knob standing 16 mm off it with its long shadow. */
export function pin(g, x, y, c, k = 1, { r = 5.5 } = {}) {
  if (k <= 0) return;
  const e = E.out(clamp(k)), lift = 1 - e, s = 1 + 0.3 * lift;
  const a0 = g.globalAlpha;
  g.globalAlpha = a0 * clamp(k * 5);
  const hgt = 16 + lift * 60;
  // the shadow: the foot's, and the knob's long one on its stem
  softDisc(g, x + 1, y + 1.6, 7.6, 1.6, 0.3 * (1 - lift));
  g.save();
  g.lineCap = 'round'; g.strokeStyle = 'rgba(18,20,26,0.16)'; g.lineWidth = 3.4;
  g.beginPath(); g.moveTo(x + 1, y + 1.5); g.lineTo(x + SUN[0] * hgt, y + SUN[1] * hgt); g.stroke();
  g.restore();
  softDisc(g, x + SUN[0] * hgt, y + SUN[1] * hgt, r * s, 2.2 + lift * 8, 0.3);
  // the foot (a steel cup round the magnet)
  const ft = g.createRadialGradient(x - 2, y - 2, 1, x, y, 7.8);
  ft.addColorStop(0, '#eef0f2'); ft.addColorStop(0.7, '#b9bec4'); ft.addColorStop(1, '#7d838a');
  g.fillStyle = ft; g.beginPath(); g.arc(x, y, 7.8 * s, 0, TAU); g.fill();
  // the knob
  const R = r * s, lit = shadeHex(c, 0.5), dark = shadeHex(c, -0.35);
  const gr = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R);
  gr.addColorStop(0, lit); gr.addColorStop(0.5, c); gr.addColorStop(1, dark);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(x - R * 0.35, y - R * 0.42, R * 0.26, R * 0.18, -0.6, 0, TAU); g.fill();
  g.globalAlpha = a0;
}

/**
 * A strip of masking tape, len × 24 mm, centred at (x, y) and turned by rot: torn ends, a faint
 * grain along it, translucent enough to show what is under it. k 0→1 lays it on from one end.
 */
export function tape(g, x, y, len, rot = 0, k = 1, { w = 24, seed = 1 } = {}) {
  if (k <= 0) return;
  const L = len * E.out(clamp(k));
  const a0 = g.globalAlpha;
  g.save();
  g.translate(x, y); g.rotate(rot); g.translate(-len / 2, -w / 2);
  const tear = (x0, dir) => { const pts = []; for (let i = 0; i <= 8; i++) { const v = (i / 8) * w; pts.push([x0 + dir * (Math.sin(seed * 9.1 + i * 2.3) * 0.9 + (i % 2 ? 0.8 : -0.4)), v]); } return pts; };
  const left = tear(0, 1), right = tear(L, -1);
  const path = () => {
    g.beginPath(); g.moveTo(left[0][0], 0);
    for (const p of right) g.lineTo(p[0], p[1]);
    for (const p of left.slice().reverse()) g.lineTo(p[0], p[1]);
    g.closePath();
  };
  // its shadow, faint: tape lies flat
  g.save(); g.translate(0.4, 0.7); path(); g.fillStyle = 'rgba(18,20,26,0.1)'; g.fill(); g.restore();
  path();
  g.fillStyle = rgba(COL.tape, 0.8); g.fill();
  g.save(); path(); g.clip();
  g.strokeStyle = rgba(COL.tapeEdge, 0.18); g.lineWidth = 0.35;
  for (let i = 1; i < 9; i++) { const v = (i / 9) * w + Math.sin(seed + i) * 0.6; g.beginPath(); g.moveTo(0, v); g.lineTo(L, v + Math.sin(seed * 3 + i) * 0.4); g.stroke(); }
  const sh = g.createLinearGradient(0, 0, 0, w);
  sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(120,100,60,0.08)');
  g.fillStyle = sh; g.fillRect(0, 0, L, w);
  g.restore();
  g.restore();
  g.globalAlpha = a0;
}

/**
 * Draws an item's holders on the top canvas, in the item's space: {type: 'magnet' | 'pin' | 'tape',
 * u, v (mm from its top-left), r, c, len, rot, at (seconds after the item lands)}. kOf(h) gives a
 * holder's progress.
 */
export function drawHolders(S, it, P, kOf) {
  if (!it.hold || !P) return;
  const g = S.gt;
  g.save();
  itemSpace(S, g, it, P);
  g.globalAlpha = P.a;
  for (const h of it.hold) {
    const k = kOf(h);
    if (k <= 0) continue;
    if (h.type === 'tape') tape(g, h.u, h.v, h.len || 70, h.rot || 0, k, { seed: h.seed || 1 });
  }
  for (const h of it.hold) {
    const k = kOf(h);
    if (k <= 0) continue;
    if (h.type === 'magnet') magnet(g, h.u, h.v, h.r || 15, COL.magnet[h.c] || h.c || COL.magnet.red, k);
    else if (h.type === 'pin') pin(g, h.u, h.v, COL.magnet[h.c] || h.c || COL.magnet.red, k);
  }
  g.restore();
}

/** Clears everything to the ground colour (the frame after the exit). */
export function bare(S) {
  for (const g of [S.gb, S.gt]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S.W, S.H); }
  S.gb.fillStyle = COL.ground; S.gb.fillRect(0, 0, S.W, S.H);
  const g = S.gl; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.fillRect(0, 0, S.W, S.H);
}
