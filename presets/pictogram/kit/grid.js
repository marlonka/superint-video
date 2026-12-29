/**
 * pictogram grid: the square grid every frame is built on, the plates signs stand on, and the
 * colours of the ground.
 *
 * One cell is a ninth of the frame's short side (120 px at 1080), so 16:9 is 16 x 9 cells, 9:16 is
 * 9 x 16 and 1:1 is 9 x 9. A cross marks every corner of the grid; signs, plates, rows and columns
 * of words stand on whole cells, or on halves and quarters of them.
 */

/** The grid of a frame W x H: cell size c (px), cols, rows, offsets and the frame shape f. */
export function gridOf(W, H) {
  const c = Math.round(Math.min(W, H) / 9);
  const cols = Math.floor(W / c + 1e-6), rows = Math.floor(H / c + 1e-6);
  const ox = Math.round((W - cols * c) / 2), oy = Math.round((H - rows * c) / 2);
  const f = W > H * 1.2 ? 'wide' : H > W * 1.2 ? 'tall' : 'square';
  return {
    c, cols, rows, ox, oy, W, H, f,
    /** x of column i, y of row j (px); fractions allowed. */
    x: i => ox + i * c,
    y: j => oy + j * c,
    /** A rectangle of cells → px {x, y, w, h}. */
    rect: (i, j, w, h) => ({ x: ox + i * c, y: oy + j * c, w: w * c, h: h * c }),
  };
}

/**
 * The crosses at the grid's corners. `p` (0→1) draws them in from the top-left corner along the
 * diagonal, one diagonal at a time, so the grid itself arrives on the beat.
 */
export function ticks(ctx, G, color, p = 1) {
  const a = Math.max(2, G.c * .055), w = Math.max(1.5, G.c * .017);
  const n = G.cols + G.rows;
  ctx.fillStyle = color;
  for (let j = 0; j <= G.rows; j++) for (let i = 0; i <= G.cols; i++) {
    if ((i + j) / n > p * 1.0001) continue;
    const x = G.x(i), y = G.y(j);
    ctx.fillRect(x - a, y - w / 2, a * 2, w);
    ctx.fillRect(x - w / 2, y - a, w, a * 2);
  }
}

/** A sign plate: embossed enamel rounded rectangle with soft physical contact shadow & top sheen. */
export function plate(ctx, x, y, w, h, color, r) {
  const rad = r ?? Math.min(w, h) * .12;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 10, 28, 0.34)';
  ctx.shadowBlur = Math.max(12, Math.min(w, h) * 0.06);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(6, Math.min(w, h) * 0.025);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
  ctx.fill();
  ctx.restore();
  // Crisp enamel top bevel gleam.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
  ctx.clip();
  const gleam = ctx.createLinearGradient(x, y, x, y + h);
  gleam.addColorStop(0, 'rgba(255,255,255,0.22)');
  gleam.addColorStop(0.18, 'rgba(255,255,255,0)');
  gleam.addColorStop(0.85, 'rgba(0,10,30,0)');
  gleam.addColorStop(1, 'rgba(0,10,30,0.08)');
  ctx.fillStyle = gleam;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

const GROUNDS = { blau: 'blau', blue: 'blau', weiss: 'weiss', 'weiß': 'weiss', white: 'weiss', gelb: 'gelb', yellow: 'gelb',
  gruen: 'gruen', 'grün': 'gruen', green: 'gruen', nacht: 'nacht', night: 'nacht', dunkel: 'nacht' };
/** The ground's key for body[data-ground] from a prop (German or English; unknown → blau). */
export const groundOf = name => GROUNDS[String(name || '').trim().toLowerCase()] || 'blau';

const ROLES = ['ground', 'deep', 'tick', 'sign', 'soft', 'signal', 'muted', 'plate', 'on', 'ink', 'red', 'pole', 'c1', 'c2', 'c3', 'c4', 'c5'];
const cache = {};
/** The colours of the ground body[data-ground] has now (read from theme.css), by role. */
export function colors() {
  const g = document.body.dataset.ground || 'blau';
  if (cache[g]) return cache[g];
  const css = getComputedStyle(document.body), out = {};
  for (const r of ROLES) out[r] = css.getPropertyValue(`--${r}`).trim();
  out.groups = [out.c1, out.c2, out.c3, out.c4, out.c5];
  return (cache[g] = out);
}

/** A colour from a prop: a hex value, or a role of the ground ("signal", "muted", "c3" …). */
export function colorOf(value, C, fallback = C.signal) {
  const v = String(value || '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return v;
  return C[v] || fallback;
}

const SHAPES = { rund: 'rund', round: 'rund', gebot: 'rund', eckig: 'eckig', square: 'eckig', info: 'eckig', warn: 'warn',
  warnung: 'warn', achtung: 'warn', verbot: 'verbot', no: 'verbot', ban: 'verbot' };
/** A road sign's shape from a prop: rund, eckig, warn or verbot (German or English). */
export const shapeOf = name => SHAPES[String(name || '').trim().toLowerCase()] || 'rund';

/**
 * The face of a road sign, drawn on ctx around (cx, cy) with outer radius R: 'rund' a blue disc
 * with a white rim (what is asked for, or allowed), 'eckig' a white plate (information), 'warn' a
 * white triangle with a red rim, 'verbot' a white disc with a red rim (its bar is drawn over the
 * pictogram by bar()). Returns where the middle of the pictogram goes (x, y) and its box size (for
 * drawIn() of kit/signs.js), its colours, and clip(ctx), the face as a clip path.
 */
export function face(ctx, shape, cx, cy, R, C) {
  const blue = C.ground === '#0e4a86' ? C.deep : '#0e4a86', white = '#f5f3ec', ink = '#15181d';
  const tri = [[cx, cy - R], [cx + R * .97, cy + R * .7], [cx - R * .97, cy + R * .7]];
  const path = (c, inset = 0) => {
    c.beginPath();
    if (shape === 'eckig') c.roundRect(cx - R * .9 + inset, cy - R * .9 + inset, R * 1.8 - 2 * inset, R * 1.8 - 2 * inset, R * .16);
    else if (shape === 'warn') {
      const k = 1 - inset / R * 1.9, m = [cx, cy + R * .17];
      const p = tri.map(([x, y]) => [m[0] + (x - m[0]) * k, m[1] + (y - m[1]) * k]);
      c.moveTo((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2);
      for (let i = 0; i < 3; i++) c.arcTo(p[i][0], p[i][1], (p[i][0] + p[(i + 1) % 3][0]) / 2, (p[i][1] + p[(i + 1) % 3][1]) / 2, R * .16 * k);
      c.closePath();
    } else c.arc(cx, cy, R - inset, 0, Math.PI * 2);
  };
  const rim = shape === 'warn' ? R * .15 : R * .1;
  ctx.fillStyle = shape === 'rund' ? white : shape === 'eckig' ? white : C.red;
  path(ctx); ctx.fill();
  ctx.fillStyle = shape === 'rund' ? blue : white;
  path(ctx, shape === 'eckig' ? 0 : rim); ctx.fill();
  // where the middle of the pictogram goes, and its box size
  const out = shape === 'warn' ? { x: cx, y: cy + R * .2, size: R * .78 }
    : shape === 'eckig' ? { x: cx, y: cy, size: R * 1.24 } : { x: cx, y: cy, size: R * 1.1 };
  const fg = shape === 'rund' ? white : shape === 'eckig' ? '#0e4a86' : ink;
  return { ...out, color: fg, tone: fg, accent: shape === 'rund' ? C.signal : fg, clip: c => { path(c, rim * .5); c.clip(); } };
}

/** The red bar of a prohibition sign, over its pictogram (on the canvas the pictogram is on). */
export function bar(ctx, cx, cy, R, C) {
  const a = Math.PI / 4, r = R * .9;
  ctx.strokeStyle = C.red; ctx.lineWidth = R * .14; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
}
