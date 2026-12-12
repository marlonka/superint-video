/**
 * The painted world of rubber-hose. Backgrounds were painted once in soft washes of grey and
 * brown, without the cel's hard ink line, and the characters were laid over them; whatever lives
 * in a scene (a house, a tree, a curtain, a sign) is drawn like a character instead, with a line,
 * so it can bounce to the beat. Here: the vaudeville stage with its curtains and footlights, the
 * rubbery town, the farm and the city, the sunburst of a title card, and the boards, cards,
 * banners and plaques that carry the words.
 *
 * Plates are cached per size; the parts that move take `time` and the beat.
 */
import { fontFamily } from '/runtime/scene.js';
import { SEP, path, poly, oval, circle, ink, rgba, mix, rng, clamp, lerp, TAU, E, beat, held } from './film.js';

/** The canvas font of the lettering: the film's font if one is chosen, else Fraunces. */
export const face = (weight, px) => `${weight} ${px.toFixed(1)}px ${fontFamily("'Fraunces', Georgia, serif")}`;

const SHINE = '#fbf6ea';
/** The line of the scenery that dances behind the cast: a shade softer than the cast's ink, for depth. */
const BACK = SEP.deep;

// ---------------------------------------------------------------- paint

/** Fills a shape with a vertical wash from `a` (top) to `b` (bottom) and dry-brush streaks. */
export function wash(g, P, y0, y1, a, b, { R = null, streaks = 0, dir = 0, alpha = 0.16, lw = 3, rule = 'nonzero' } = {}) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fill(P, rule);
  if (streaks && R) {
    g.save(); g.clip(P, rule);
    g.lineCap = 'round';
    for (let i = 0; i < streaks; i++) {
      const y = lerp(y0, y1, R()), x = R() * 4000 - 400, l = 60 + R() * 260;
      g.strokeStyle = rgba(R() < 0.5 ? SEP.paper : SEP.dusk, alpha * (0.4 + R() * 0.6));
      g.lineWidth = lw * (0.5 + R());
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + dir * l + (R() - 0.5) * 6); g.stroke();
    }
    g.restore();
  }
}
/** A soft painted edge (no cel line): a thin darker stroke. */
export function edge(g, P, col = SEP.dusk, w = 2, a = 0.7) { g.strokeStyle = rgba(col, a); g.lineWidth = w; g.lineJoin = 'round'; g.stroke(P); }

/** A heaped cloud with a flat base: puffs along the top. */
export function cloud(g, x, y, w, h, { fill = SEP.paper, shade = SEP.cream, line = null, lw = 2 } = {}) {
  const P = new Path2D(), n = 4;
  P.moveTo(x - w / 2, y);
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (i + 0.5) * (w / n), r = (w / n) * (i === 1 || i === 2 ? 0.78 : 0.6);
    P.arc(cx, y - r * 0.55 - (i === 1 ? h * 0.25 : i === 2 ? h * 0.12 : 0), r, Math.PI, 0);
  }
  P.lineTo(x + w / 2, y); P.closePath();
  const gr = g.createLinearGradient(0, y - h, 0, y);
  gr.addColorStop(0, fill); gr.addColorStop(1, shade);
  g.fillStyle = gr; g.fill(P);
  if (line) edge(g, P, line, lw, 0.8);
}

// ---------------------------------------------------------------- the vaudeville stage

/** The stage's geometry for a stage of S's size: the opening, the floor line, the apron. */
export function stageOf(S) {
  const { W, H, F, u } = S;
  const side = F.tall ? 0.05 * W : 0.075 * W, top = F.tall ? 0.085 * H : 0.13 * H;
  const floor = F.tall ? 0.81 * H : F.square ? 0.8 * H : 0.79 * H;
  return { x0: side, x1: W - side, top, floor, apron: floor + (H - floor) * 0.46, u };
}

/**
 * The stage, painted once: a backdrop with soft folds, lit in the middle, the floorboards, the
 * proscenium arch with its moulding and the valance under it. The front curtain, the footlights
 * and the spot are drawn each frame.
 */
export function stagePlate(S) {
  const { W, H, u } = S, G = stageOf(S);
  return S.plate('stage', W, H, (g, R) => {
    // the backdrop: a wash curtain in soft folds, brighter in the middle
    const back = poly([[0, 0], [W, 0], [W, G.floor], [0, G.floor]]);
    wash(g, back, 0, G.floor, SEP.wash, SEP.cream, { R, streaks: 30, alpha: 0.08, lw: 2 * u / 10 });
    const fw = 5.5 * u;
    for (let x = -fw; x < W + fw; x += fw) {
      const gr = g.createLinearGradient(x, 0, x + fw, 0);
      gr.addColorStop(0, rgba(SEP.dusk, 0.0)); gr.addColorStop(0.5, rgba(SEP.dusk, 0.13)); gr.addColorStop(1, rgba(SEP.paper, 0.08));
      g.fillStyle = gr; g.fillRect(x, 0, fw, G.floor);
    }
    // light falls on the middle, the sides go dark
    const lg = g.createRadialGradient(W / 2, G.floor * 0.72, 0, W / 2, G.floor * 0.72, Math.max(W, H) * 0.6);
    lg.addColorStop(0, rgba(SHINE, 0.55)); lg.addColorStop(0.55, rgba(SHINE, 0)); lg.addColorStop(1, rgba(SEP.deep, 0.35));
    g.fillStyle = lg; g.fillRect(0, 0, W, G.floor);
    // the floor: boards running back, a little perspective
    const fl = poly([[0, G.floor], [W, G.floor], [W, H], [0, H]]);
    wash(g, fl, G.floor, H, SEP.mid, SEP.wash, { R, streaks: 40, alpha: 0.1, lw: 1.6 * u / 10 });
    g.strokeStyle = rgba(SEP.dusk, 0.55); g.lineWidth = 0.18 * u;
    for (let i = -14; i <= 14; i++) {
      const x0 = W / 2 + i * W * 0.055, x1 = W / 2 + i * W * 0.085;
      g.beginPath(); g.moveTo(x0, G.floor); g.lineTo(x1, H); g.stroke();
    }
    g.strokeStyle = rgba(SEP.dusk, 0.35);
    for (const t of [0.22, 0.5, 0.82]) { const y = lerp(G.floor, G.apron, t); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // the apron's edge and the footlight trough
    g.fillStyle = SEP.dusk; g.fillRect(0, G.apron, W, H - G.apron);
    g.fillStyle = rgba(SEP.ink, 0.35); g.fillRect(0, G.apron, W, 0.5 * u);
    g.fillStyle = rgba(SEP.cream, 0.4); g.fillRect(0, G.apron - 0.25 * u, W, 0.25 * u);
    // the proscenium: a moulded arch round the opening
    const ar = S.F.tall ? 0.16 * W : 0.08 * W;
    const frame = new Path2D();
    frame.rect(0, 0, W, H);
    frame.moveTo(G.x0, G.apron); frame.lineTo(G.x0, G.top + ar); frame.quadraticCurveTo(G.x0, G.top, G.x0 + ar, G.top);
    frame.lineTo(G.x1 - ar, G.top); frame.quadraticCurveTo(G.x1, G.top, G.x1, G.top + ar); frame.lineTo(G.x1, G.apron); frame.closePath();
    wash(g, frame, 0, H, SEP.dusk, SEP.deep, { R, streaks: 0, rule: 'evenodd' });
    g.save(); g.clip(frame, 'evenodd');
    const moulding = (d, col, w) => {
      g.strokeStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(G.x0 - d, G.apron); g.lineTo(G.x0 - d, G.top + ar); g.quadraticCurveTo(G.x0 - d, G.top - d, G.x0 + ar, G.top - d);
      g.lineTo(G.x1 - ar, G.top - d); g.quadraticCurveTo(G.x1 + d, G.top - d, G.x1 + d, G.top + ar); g.lineTo(G.x1 + d, G.apron); g.stroke();
    };
    moulding(0.6 * u, rgba(SEP.wash, 0.85), 0.7 * u);
    moulding(1.6 * u, rgba(SEP.ink, 0.6), 0.35 * u);
    moulding(2.6 * u, rgba(SEP.mid, 0.7), 0.5 * u);
    // a shell over the middle of the arch
    const sx = W / 2, sy = G.top - 0.2 * u, sr = Math.min(7 * u, G.top * 0.95);
    const shell = new Path2D(); shell.moveTo(sx - sr, sy); shell.arc(sx, sy, sr, Math.PI, 0); shell.closePath();
    wash(g, shell, sy - sr, sy, SEP.cream, SEP.mid, {});
    g.strokeStyle = rgba(SEP.deep, 0.8); g.lineWidth = 0.3 * u;
    for (let i = 1; i < 8; i++) { const a = Math.PI + (i / 8) * Math.PI; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr); g.stroke(); }
    g.stroke(shell);
    g.restore();
    // the valance: a swagged drape across the top of the opening, with a fringe
    const vh = (S.F.tall ? 0.045 : 0.07) * H, n = S.F.tall ? 3 : 5, sw = (G.x1 - G.x0) / n;
    for (let i = 0; i < n; i++) {
      const a = G.x0 + i * sw, b = a + sw;
      const P = new Path2D(); P.moveTo(a, G.top - 0.5 * u); P.lineTo(b, G.top - 0.5 * u); P.quadraticCurveTo((a + b) / 2, G.top + vh * 1.9, a, G.top - 0.5 * u); P.closePath();
      wash(g, P, G.top, G.top + vh, SEP.mid, SEP.dusk, {});
      g.strokeStyle = rgba(SEP.deep, 0.8); g.lineWidth = 0.25 * u;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(a + (k / 4) * sw * 0.2, G.top); g.quadraticCurveTo((a + b) / 2, G.top + vh * (0.5 + k * 0.32), b - (k / 4) * sw * 0.2, G.top); g.stroke(); }
      g.strokeStyle = SEP.deep; g.lineWidth = 0.35 * u; g.stroke(P);
      // tassel at the joint
      const t = [b, G.top + vh * 0.2];
      if (i < n - 1) { g.fillStyle = SEP.cream; g.fill(oval(t[0], t[1] + 1.4 * u, 0.7 * u, 1.4 * u)); g.strokeStyle = SEP.deep; g.lineWidth = 0.2 * u; g.stroke(oval(t[0], t[1] + 1.4 * u, 0.7 * u, 1.4 * u)); }
    }
  });
}

/**
 * The front curtain: two halves meeting in the middle at `open` 0, gathered to the sides at 1,
 * with folds that crowd together as it opens.
 */
export function curtain(g, S, open, { time = 0 } = {}) {
  const { W, H, u } = S, G = stageOf(S);
  const o = clamp(open);
  if (o >= 0.999) return;
  const half = (G.x1 - G.x0) / 2 + 2 * u;
  for (const side of [-1, 1]) {
    const w = half * (1 - 0.86 * E.inOutCubic(o)) , xo = side < 0 ? G.x0 - u : G.x1 + u, xi = xo - side * w;
    const P = new Path2D();
    const hem = G.apron + 0.5 * u, sw = 1.2 * u * o;
    P.moveTo(xo, G.top - u); P.lineTo(xi, G.top - u);
    P.quadraticCurveTo(xi + side * sw * 4, (G.top + hem) / 2, xi + side * sw * 2, hem);
    P.lineTo(xo, hem); P.closePath();
    wash(g, P, G.top, hem, SEP.dusk, SEP.deep, {});
    // folds: pleats that crowd as the curtain gathers
    g.save(); g.clip(P);
    const n = 9, pw = w / n;
    for (let i = 0; i < n; i++) {
      const x = xi + side * (i + 0.5) * pw;
      const gr = g.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
      gr.addColorStop(0, rgba(SEP.ink, 0.28)); gr.addColorStop(0.45, rgba(SEP.wash, 0.28)); gr.addColorStop(1, rgba(SEP.ink, 0.3));
      g.fillStyle = gr; g.fillRect(x - pw / 2, G.top - u, pw, hem - G.top + 2 * u);
    }
    // a fringe along the hem
    g.fillStyle = rgba(SEP.cream, 0.6); g.fillRect(Math.min(xo, xi) - 2 * u, hem - 1.1 * u, Math.abs(xo - xi) + 4 * u, 0.5 * u);
    g.restore();
    g.strokeStyle = SEP.ink; g.lineWidth = 0.3 * u; g.stroke(P);
  }
}

/** The footlights along the apron: little hoods with a glow that flickers on twos. */
export function footlights(g, S, time) {
  const { W, u } = S, G = stageOf(S);
  const n = Math.max(6, Math.round(W / (9 * u))), f = Math.floor(time * 12 + 1e-6);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (W / n), y = G.apron + 0.4 * u, R = rng(`fl:${i}:${f % 3}`);
    const gl = g.createRadialGradient(x, y - 1.5 * u, 0, x, y - 1.5 * u, 7 * u);
    gl.addColorStop(0, rgba(SHINE, 0.42 + 0.08 * R())); gl.addColorStop(1, rgba(SHINE, 0));
    g.fillStyle = gl; g.fillRect(x - 7 * u, y - 8.5 * u, 14 * u, 9 * u);
    const hood = new Path2D(); hood.moveTo(x - 2.2 * u, y + 0.6 * u); hood.quadraticCurveTo(x - 2 * u, y - 1.8 * u, x, y - 1.9 * u); hood.quadraticCurveTo(x + 2 * u, y - 1.8 * u, x + 2.2 * u, y + 0.6 * u); hood.closePath();
    ink(g, hood, { f: SEP.mid, l: SEP.ink, lw: 0.25 * u });
    g.fillStyle = SEP.cream; g.fill(oval(x - 0.6 * u, y - 1.1 * u, 0.6 * u, 0.35 * u));
  }
}

/** A spotlight: a soft cone from above and a pool of light on the floor round (x, y). */
export function spot(g, S, x, y, r, a = 1) {
  const { H } = S;
  const top = -0.05 * H;
  g.save();
  const cone = new Path2D(); cone.moveTo(x - r * 0.2, top); cone.lineTo(x + r * 0.2, top); cone.lineTo(x + r, y); cone.lineTo(x - r, y); cone.closePath();
  const cg = g.createLinearGradient(0, top, 0, y);
  cg.addColorStop(0, rgba(SHINE, 0.04 * a)); cg.addColorStop(1, rgba(SHINE, 0.2 * a));
  g.fillStyle = cg; g.fill(cone);
  const pg = g.createRadialGradient(x, y, 0, x, y, r);
  pg.addColorStop(0, rgba(SHINE, 0.6 * a)); pg.addColorStop(0.7, rgba(SHINE, 0.32 * a)); pg.addColorStop(1, rgba(SHINE, 0));
  g.fillStyle = pg; g.fill(oval(x, y, r, r * 0.24));
  g.restore();
}

// ---------------------------------------------------------------- title cards

/** A sunburst of rays round (cx, cy) filling (x, y, w, h), the dark rays in `b`. */
export function sunburst(g, cx, cy, x, y, w, h, { n = 28, a = SEP.cream, b = SEP.wash, turn = 0 } = {}) {
  const r = Math.hypot(w, h) * 1.3;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = a; g.fillRect(x, y, w, h);
  g.fillStyle = b;
  for (let i = 0; i < n; i += 2) {
    const a0 = turn + (i / n) * TAU, a1 = turn + ((i + 1) / n) * TAU;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); g.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r); g.fill();
  }
  const hl = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.5);
  hl.addColorStop(0, rgba(SHINE, 0.55)); hl.addColorStop(1, rgba(SHINE, 0));
  g.fillStyle = hl; g.fillRect(x, y, w, h);
  g.restore();
}

/**
 * A plaque for a title: a rounded shield with a scalloped rim, a double ink line and a drop
 * shadow, `w` x `h` px round (cx, cy). Returns its inner box [x, y, w, h].
 */
export function plaque(g, cx, cy, w, h, { u, fill = SEP.paper, rim = SEP.dusk, sc = 1 } = {}) {
  g.save(); g.translate(cx, cy); g.scale(1 / Math.sqrt(sc), sc); g.translate(-cx, -cy);
  const P = new Path2D(), r = Math.min(w, h) * 0.22;
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  // scallops round the rim
  const scal = (ax, ay, bx, by, n, out) => {
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, mx = lerp(ax, bx, (t0 + t1) / 2), my = lerp(ay, by, (t0 + t1) / 2);
      P.quadraticCurveTo(mx + out[0], my + out[1], lerp(ax, bx, t1), lerp(ay, by, t1));
    }
  };
  const s = 1.2 * u;
  P.moveTo(x0 + r, y0);
  scal(x0 + r, y0, x1 - r, y0, Math.max(4, Math.round((w - 2 * r) / (7 * u))), [0, -s]);
  P.quadraticCurveTo(x1, y0, x1, y0 + r);
  scal(x1, y0 + r, x1, y1 - r, Math.max(2, Math.round((h - 2 * r) / (7 * u))), [s, 0]);
  P.quadraticCurveTo(x1, y1, x1 - r, y1);
  scal(x1 - r, y1, x0 + r, y1, Math.max(4, Math.round((w - 2 * r) / (7 * u))), [0, s]);
  P.quadraticCurveTo(x0, y1, x0, y1 - r);
  scal(x0, y1 - r, x0, y0 + r, Math.max(2, Math.round((h - 2 * r) / (7 * u))), [-s, 0]);
  P.quadraticCurveTo(x0, y0, x0 + r, y0);
  P.closePath();
  g.save(); g.translate(0.9 * u, 1.1 * u); g.fillStyle = rgba(SEP.ink, 0.85); g.fill(P); g.restore();
  ink(g, P, { f: rim, l: SEP.ink, lw: 0.45 * u });
  const d = 2.2 * u, inner = new Path2D();
  const ir = Math.max(0, r - d * 0.6);
  inner.roundRect(x0 + d, y0 + d, w - 2 * d, h - 2 * d, ir);
  const gr = g.createRadialGradient(cx, cy - h * 0.2, 0, cx, cy, Math.max(w, h) * 0.7);
  gr.addColorStop(0, SHINE); gr.addColorStop(1, fill === SEP.paper ? SEP.cream : fill);
  ink(g, inner, { f: gr, l: SEP.ink, lw: 0.3 * u });
  const inner2 = new Path2D(); inner2.roundRect(x0 + d + 0.9 * u, y0 + d + 0.9 * u, w - 2 * d - 1.8 * u, h - 2 * d - 1.8 * u, Math.max(0, ir - 0.9 * u));
  g.strokeStyle = rgba(SEP.ink, 0.7); g.lineWidth = 0.15 * u; g.stroke(inner2);
  g.restore();
  return [x0 + d, y0 + d, w - 2 * d, h - 2 * d];
}

/** A ribbon banner across (cx, cy), `w` wide, its two tails folded back behind it. */
export function banner(g, cx, cy, w, h, { u, fill = SEP.cream, sag = 0.12 } = {}) {
  const x0 = cx - w / 2, x1 = cx + w / 2, dy = h * sag * 3;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? x0 : x1, tail = new Path2D();
    tail.moveTo(xe - s * h * 0.6, cy - h * 0.15 + dy); tail.lineTo(xe + s * h * 1.3, cy - h * 0.15 + dy * 1.3); tail.lineTo(xe + s * h * 0.85, cy + h * 0.45 + dy * 1.3); tail.lineTo(xe + s * h * 1.3, cy + h * 1.05 + dy * 1.3); tail.lineTo(xe - s * h * 0.6, cy + h * 1.05 + dy); tail.closePath();
    ink(g, tail, { f: mix(fill, SEP.mid, 0.45), l: SEP.ink, lw: 0.35 * u });
  }
  const P = new Path2D();
  P.moveTo(x0, cy - h / 2 + dy); P.quadraticCurveTo(cx, cy - h / 2 - dy, x1, cy - h / 2 + dy);
  P.lineTo(x1, cy + h / 2 + dy); P.quadraticCurveTo(cx, cy + h / 2 - dy, x0, cy + h / 2 + dy); P.closePath();
  ink(g, P, { f: fill, l: SEP.ink, lw: 0.4 * u });
  g.strokeStyle = rgba(SEP.ink, 0.55); g.lineWidth = 0.14 * u;
  const inset = h * 0.16;
  g.beginPath(); g.moveTo(x0 + inset, cy - h / 2 + dy + inset); g.quadraticCurveTo(cx, cy - h / 2 - dy + inset, x1 - inset, cy - h / 2 + dy + inset); g.stroke();
  g.beginPath(); g.moveTo(x0 + inset, cy + h / 2 + dy - inset); g.quadraticCurveTo(cx, cy + h / 2 - dy - inset, x1 - inset, cy + h / 2 + dy - inset); g.stroke();
  return { dy };
}

/** A card with a double border and rounded corners (an act card, a sign face). */
export function card(g, x, y, w, h, { u, fill = SEP.paper, line = SEP.ink, shadow = true, r = 1.4 } = {}) {
  const P = new Path2D(); P.roundRect(x, y, w, h, r * u);
  if (shadow) { g.save(); g.translate(0.7 * u, 0.9 * u); g.fillStyle = rgba(SEP.ink, 0.55); g.fill(P); g.restore(); }
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, fill === SEP.paper ? SHINE : fill); gr.addColorStop(1, fill === SEP.paper ? SEP.paper : mix(fill, SEP.wash, 0.3));
  ink(g, P, { f: gr, l: line, lw: 0.42 * u });
  const Q = new Path2D(); Q.roundRect(x + 1.1 * u, y + 1.1 * u, w - 2.2 * u, h - 2.2 * u, Math.max(0, r - 0.8) * u);
  g.strokeStyle = rgba(line, 0.75); g.lineWidth = 0.16 * u; g.stroke(Q);
  // corner flourishes
  g.lineWidth = 0.18 * u; g.strokeStyle = rgba(line, 0.85);
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    const ax = cx + sx * 2.1 * u, ay = cy + sy * 2.1 * u;
    g.beginPath(); g.arc(ax, ay, 0.55 * u, 0, TAU); g.stroke();
  }
  return P;
}

/** A wooden board: planks with a dark edge and nails, `w` x `h` px at (x, y). */
export function board(g, x, y, w, h, { u, R = null, arrow = 0, fill = SEP.wash } = {}) {
  const P = new Path2D(), tip = arrow ? Math.min(h * 0.6, 4 * u) : 0;
  if (arrow > 0) { P.moveTo(x, y); P.lineTo(x + w - tip, y); P.lineTo(x + w, y + h / 2); P.lineTo(x + w - tip, y + h); P.lineTo(x, y + h); P.closePath(); }
  else if (arrow < 0) { P.moveTo(x + tip, y); P.lineTo(x + w, y); P.lineTo(x + w, y + h); P.lineTo(x + tip, y + h); P.lineTo(x, y + h / 2); P.closePath(); }
  else P.roundRect(x, y, w, h, 0.6 * u);
  g.save(); g.translate(0.6 * u, 0.8 * u); g.fillStyle = rgba(SEP.ink, 0.5); g.fill(P); g.restore();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, mix(fill, SHINE, 0.45)); gr.addColorStop(1, fill);
  ink(g, P, { f: gr, l: SEP.ink, lw: 0.4 * u });
  g.save(); g.clip(P);
  const planks = Math.max(1, Math.round(h / (5.5 * u)));
  g.strokeStyle = rgba(SEP.dusk, 0.7); g.lineWidth = 0.18 * u;
  for (let i = 1; i < planks; i++) { const yy = y + (i / planks) * h; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
  g.strokeStyle = rgba(SEP.mid, 0.45); g.lineWidth = 0.12 * u;
  const r = R || rng(`board:${Math.round(x)}:${Math.round(y)}`);
  for (let i = 0; i < planks * 3; i++) { const yy = y + (r() * planks | 0) * (h / planks) + r() * (h / planks), xx = x + r() * w; g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + 3 * u, yy - 0.4 * u, xx + (4 + r() * 6) * u, yy + 0.2 * u); g.stroke(); }
  g.restore();
  g.fillStyle = SEP.ink;
  for (const [nx, ny] of [[x + 1.3 * u + (arrow < 0 ? tip : 0), y + 1.2 * u], [x + w - 1.3 * u - (arrow > 0 ? tip : 0), y + 1.2 * u], [x + 1.3 * u + (arrow < 0 ? tip : 0), y + h - 1.2 * u], [x + w - 1.3 * u - (arrow > 0 ? tip : 0), y + h - 1.2 * u]]) g.fill(circle(nx, ny, 0.3 * u));
  return P;
}

/** A wooden post from (x, y0) down to (x, y1). */
export function post(g, x, y0, y1, { u, w = 1.6 } = {}) {
  const P = new Path2D(); P.rect(x - w * u / 2, y0, w * u, y1 - y0);
  const gr = g.createLinearGradient(x - w * u / 2, 0, x + w * u / 2, 0);
  gr.addColorStop(0, SEP.mid); gr.addColorStop(0.35, SEP.wash); gr.addColorStop(1, SEP.dusk);
  ink(g, P, { f: gr, l: SEP.ink, lw: 0.35 * u });
}

/** An easel of three legs with a ledge at `ledge` px, for a card of width `w` round x. */
export function easel(g, x, top, ledge, floor, w, { u } = {}) {
  const leg = (x0, x1, col) => { const P = poly([[x0 - 0.7 * u, top], [x0 + 0.7 * u, top], [x1 + 0.8 * u, floor], [x1 - 0.8 * u, floor]]); ink(g, P, { f: col, l: SEP.ink, lw: 0.3 * u }); };
  leg(x, x, SEP.dusk);
  leg(x - w * 0.18, x - w * 0.36, SEP.mid);
  leg(x + w * 0.18, x + w * 0.36, SEP.mid);
  ink(g, poly([[x - w * 0.42, ledge], [x + w * 0.42, ledge], [x + w * 0.42, ledge + 1.4 * u], [x - w * 0.42, ledge + 1.4 * u]]), { f: SEP.mid, l: SEP.ink, lw: 0.3 * u });
}

// ---------------------------------------------------------------- outdoors

/** The sky and the far ground, painted once: day or night, with clouds or stars and a moon. */
export function skyPlate(S, { horizon, night = false, key = 'sky' } = {}) {
  const { W, H, u } = S;
  return S.plate(`${key}:${night ? 'n' : 'd'}:${Math.round(horizon)}`, W, H, (g, R) => {
    const sky = poly([[0, 0], [W, 0], [W, horizon], [0, horizon]]);
    wash(g, sky, 0, horizon, night ? SEP.deep : SEP.wash, night ? SEP.dusk : SEP.paper, { R, streaks: 26, alpha: 0.07, lw: 2 * u / 10 });
    if (night) {
      for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * horizon * 0.8, s = (0.2 + R() * 0.4) * u; g.fillStyle = rgba(SEP.cream, 0.5 + R() * 0.5); g.fill(circle(x, y, s)); }
    } else {
      const n = S.F.tall ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const w = (14 + R() * 10) * u, x = (i + 0.3 + R() * 0.4) * (W / n), y = (0.12 + R() * 0.22) * horizon + 6 * u;
        cloud(g, x, y, w, w * 0.45, { fill: SHINE, shade: SEP.cream, line: SEP.mid, lw: 0.2 * u });
      }
    }
    // far hills
    const far = new Path2D(); far.moveTo(0, horizon);
    for (let i = 0; i <= 8; i++) far.quadraticCurveTo((i - 0.5) * W / 8, horizon - (4 + R() * 7) * u, i * W / 8, horizon - (1 + R() * 3) * u);
    far.lineTo(W, horizon); far.closePath();
    wash(g, far, horizon - 10 * u, horizon, night ? SEP.dusk : SEP.cream, night ? SEP.deep : SEP.wash, {});
    edge(g, far, SEP.mid, 0.2 * u, 0.6);
  });
}

/** The ground of a street or a field from the horizon down, painted once. */
export function groundPlate(S, { horizon, kind = 'town', night = false } = {}) {
  const { W, H, u } = S;
  return S.plate(`ground:${kind}:${night ? 'n' : 'd'}:${Math.round(horizon)}`, W, H, (g, R) => {
    const P = poly([[0, horizon], [W, horizon], [W, H], [0, H]]);
    if (kind === 'country') {
      wash(g, P, horizon, H, night ? SEP.dusk : SEP.wash, night ? SEP.deep : SEP.mid, { R, streaks: 60, alpha: 0.12, lw: 2.4 * u / 10, dir: -0.05 });
      // a path winding to the front
      const pth = new Path2D(); pth.moveTo(W * 0.5, horizon); pth.quadraticCurveTo(W * 0.62, lerp(horizon, H, 0.4), W * 0.35, H); pth.lineTo(W * 0.85, H); pth.quadraticCurveTo(W * 0.7, lerp(horizon, H, 0.4), W * 0.54, horizon); pth.closePath();
      wash(g, pth, horizon, H, night ? SEP.mid : SEP.cream, night ? SEP.dusk : SEP.wash, {});
    } else {
      wash(g, P, horizon, H, night ? SEP.dusk : SEP.mid, night ? SEP.deep : SEP.wash, { R, streaks: 30, alpha: 0.1, lw: 2 * u / 10 });
      // a pavement along the houses, cobbles on the road
      const kerb = horizon + (H - horizon) * 0.2;
      g.fillStyle = night ? SEP.mid : SEP.cream; g.fillRect(0, horizon, W, kerb - horizon);
      g.fillStyle = rgba(SEP.dusk, 0.8); g.fillRect(0, kerb, W, 0.5 * u);
      g.strokeStyle = rgba(SEP.dusk, 0.35); g.lineWidth = 0.15 * u;
      for (let y = kerb + 2.5 * u, row = 0; y < H; y += 2.6 * u + row * 0.3 * u, row++) {
        for (let x = (row % 2) * 2 * u; x < W; x += 4.2 * u + row * 0.4 * u) { g.beginPath(); g.ellipse(x, y, 1.8 * u + row * 0.15 * u, 0.8 * u + row * 0.08 * u, 0, 0, TAU); g.stroke(); }
      }
    }
  });
}

/**
 * A house that bounces to the beat: walls, a roof, a chimney with a puff of smoke, windows and a
 * door, drawn like a character (with a line) so it can squash. (x, y) is the middle of its
 * base; `ph` shifts its beat so a street does not move as one.
 */
export function house(g, x, y, w, h, { u, time = 0, bpm = 120, ph = 0, roof = 'gable', night = false, tall = false, seed = 'h' } = {}) {
  const b = beat(held(time, 12) + ph * 60 / bpm, bpm);
  const sq = 1 - 0.07 * Math.max(0, 1 - b.ph * 4) + 0.03 * b.hop, lean = (b.n % 2 ? 1 : -1) * 0.05 * b.hop;
  g.save(); g.translate(x, y); g.transform(1, 0, lean, 1, 0, 0); g.scale(1 / Math.sqrt(sq), sq);
  const R = rng(seed), wall = mix(SEP.cream, SEP.wash, R() * 0.7), lw = 0.35 * u;
  const bw = w / 2;
  const body = path([[-bw, 0, 1], [-bw * 1.04, -h * 0.5], [-bw * 0.98, -h, 1], [bw * 0.98, -h, 1], [bw * 1.04, -h * 0.5], [bw, 0, 1]], true, 0.6);
  // chimney behind the roof
  const cx = bw * (0.35 + R() * 0.3) * (R() < 0.5 ? -1 : 1), ch = h * 0.42;
  ink(g, poly([[cx - 0.06 * w, -h - ch * 0.2], [cx + 0.06 * w, -h - ch * 0.2], [cx + 0.06 * w, -h - ch], [cx - 0.06 * w, -h - ch]]), { f: SEP.mid, l: BACK, lw });
  // a puff of smoke rising on the beat
  const pf = b.ph, py = -h - ch - (1 + pf * 3) * u * 1.6;
  g.fillStyle = rgba(night ? SEP.wash : SHINE, 0.9 * (1 - pf)); g.strokeStyle = rgba(SEP.mid, 0.8 * (1 - pf)); g.lineWidth = 0.2 * u;
  const pr = (1.2 + pf * 1.6) * u; g.beginPath(); g.arc(cx + pf * 2 * u, py, pr, 0, TAU); g.fill(); g.stroke();
  ink(g, body, { f: wall, l: BACK, lw });
  g.save(); g.clip(body);
  // Scalloped shadows under the eaves and loose patches of clapboard.
  g.fillStyle = rgba(BACK,.21);
  for (let i=-3;i<=3;i++) g.fill(circle(i*w/7,-h,w*.094));
  g.strokeStyle = rgba(BACK,.45); g.lineWidth = lw*.44;
  for (const side of [-1,1]) for (let i=0;i<5;i++) {
    const xx = side*bw*(.76+.08*(i%2)), yy=-h*(.1+.17*i);
    g.beginPath(); g.moveTo(xx,yy); g.lineTo(xx+side*w*.11,yy-.08*u); g.stroke();
  }
  g.restore();
  // roof
  let rf;
  if (roof === 'flat') rf = path([[-bw * 1.1, -h, 1], [bw * 1.1, -h, 1], [bw * 1.04, -h - h * 0.1, 1], [-bw * 1.04, -h - h * 0.1, 1]], true, 0.5);
  else if (roof === 'round') rf = path([[-bw * 1.12, -h + 0.3 * u, 1], [-bw * 0.8, -h - h * 0.34], [0, -h - h * 0.48], [bw * 0.8, -h - h * 0.34], [bw * 1.12, -h + 0.3 * u, 1]], true, 0.8);
  else rf = path([[-bw * 1.16, -h + 0.4 * u, 1], [0, -h - h * 0.52, 1], [bw * 1.16, -h + 0.4 * u, 1]], true, 0.4);
  ink(g, rf, { f: night ? SEP.deep : SEP.dusk, l: BACK, lw });
  g.save(); g.clip(rf); g.strokeStyle = rgba(BACK, 0.45); g.lineWidth = 0.14 * u;
  for (let k = 1; k < 5; k++) { const yy = -h - h * 0.52 * (k / 5); g.beginPath(); g.moveTo(-bw * 1.2, yy); g.lineTo(bw * 1.2, yy); g.stroke(); }
  g.restore();
  // windows: lit at night
  const rows = tall ? 3 : 1, win = (wx, wy, ww, wh) => {
    ink(g, path([[wx - ww / 2, wy, 1], [wx + ww / 2, wy, 1], [wx + ww / 2, wy - wh, 1], [wx - ww / 2, wy - wh, 1]], true, 0.4), { f: night ? SEP.cream : SEP.deep, l: BACK, lw: lw * 0.8 });
    g.strokeStyle = BACK; g.lineWidth = lw * 0.6;
    g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx, wy - wh); g.moveTo(wx - ww / 2, wy - wh / 2); g.lineTo(wx + ww / 2, wy - wh / 2); g.stroke();
    // The shutters hinge to the beat. A ledge catches the light.
    for (const side of [-1,1]) {
      const x = wx + side * ww * .55, dx = side * ww * (.14 + .14 * b.hop);
      ink(g,poly([[x,wy],[x,wy-wh],[x+dx,wy-wh*.92],[x+dx,wy-wh*.05]]),{f:SEP.mid,l:BACK,lw:lw*.57});
    }
    ink(g,poly([[wx-ww*.66,wy],[wx+ww*.66,wy],[wx+ww*.57,wy+.31*u],[wx-ww*.57,wy+.31*u]]),{f:SEP.cream,l:BACK,lw:lw*.53});
    if (!night) { g.fillStyle = rgba(SHINE, 0.5); g.fill(poly([[wx - ww * 0.4, wy - wh * 0.9], [wx - ww * 0.15, wy - wh * 0.9], [wx - ww * 0.4, wy - wh * 0.6]])); }
  };
  for (let r = 0; r < rows; r++) {
    const wy = -h * (0.5 + r * 0.26) + (tall ? h * 0.1 : 0);
    win(-bw * 0.5, wy, w * 0.2, h * (tall ? 0.15 : 0.24));
    if (!tall || r > 0) win(bw * 0.5, wy, w * 0.2, h * (tall ? 0.15 : 0.24));
  }
  // the door
  {
    const dw = w * 0.2, dh = h * (tall ? 0.24 : 0.4), dx = tall ? bw * 0.5 : 0;
    ink(g, path([[dx - dw / 2, 0, 1], [dx - dw / 2, -dh * 0.75], [dx, -dh, 1], [dx + dw / 2, -dh * 0.75], [dx + dw / 2, 0, 1]], true, 0.8), { f: SEP.mid, l: BACK, lw: lw * 0.9 });
    g.fillStyle = BACK; g.fill(circle(dx + dw * 0.25, -dh * 0.4, 0.25 * u));
  }
  g.restore();
}

/** A tree on a bendy trunk whose crown sways to the beat. */
export function tree(g, x, y, h, { u, time = 0, bpm = 120, ph = 0, night = false } = {}) {
  const b = beat(held(time, 12) + ph * 60 / bpm, bpm);
  const sway = (b.n % 2 ? 1 : -1) * Math.sin(Math.PI * b.ph) * 0.12 * h, sq = 1 - 0.06 * Math.max(0, 1 - b.ph * 4);
  const top = [x + sway, y - h * 0.62 * sq];
  g.strokeStyle = BACK; g.lineWidth = 0.32 * u;
  const trunk = new Path2D();
  trunk.moveTo(x - 1.2 * u, y); trunk.quadraticCurveTo(x - 0.8 * u + sway * 0.2, y - h * 0.35, top[0] - 0.7 * u, top[1]);
  trunk.lineTo(top[0] + 0.7 * u, top[1]); trunk.quadraticCurveTo(x + 0.8 * u + sway * 0.2, y - h * 0.35, x + 1.2 * u, y); trunk.closePath();
  ink(g, trunk, { f: night ? SEP.deep : SEP.dusk, l: BACK, lw: 0.3 * u });
  const r = h * 0.3, cr = new Path2D();
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i / 7) * TAU, rr = r * (0.55 + 0.12 * (i % 2)); cr.moveTo(top[0] + Math.cos(a) * r * 0.55 + rr, top[1] - r * 0.4 + Math.sin(a) * r * 0.5); cr.arc(top[0] + Math.cos(a) * r * 0.55, top[1] - r * 0.4 + Math.sin(a) * r * 0.5, rr, 0, TAU); }
  g.save(); g.fillStyle = BACK; g.translate(0, 0);
  g.strokeStyle = BACK; g.lineWidth = 0.7 * u; g.stroke(cr);
  const gr = g.createRadialGradient(top[0] - r * 0.3, top[1] - r * 0.8, 0, top[0], top[1] - r * 0.4, r * 1.3);
  gr.addColorStop(0, night ? SEP.mid : SEP.cream); gr.addColorStop(1, night ? SEP.dusk : SEP.mid);
  g.fillStyle = gr; g.fill(cr);
  g.restore();
}

/** A tall city block with rows of windows, bouncing with the street. */
export function tower(g, x, y, w, h, { u, time = 0, bpm = 120, ph = 0, night = false, seed = 't' } = {}) {
  const b = beat(held(time, 12) + ph * 60 / bpm, bpm);
  const sq = 1 - 0.05 * Math.max(0, 1 - b.ph * 4) + 0.02 * b.hop;
  const R = rng(seed);
  g.save(); g.translate(x, y); g.scale(1 / Math.sqrt(sq), sq);
  const bw = w / 2, lw = 0.32 * u;
  const body = path([[-bw, 0, 1], [-bw * 1.03, -h * 0.5], [-bw, -h, 1], [bw, -h, 1], [bw * 1.03, -h * 0.5], [bw, 0, 1]], true, 0.6);
  ink(g, body, { f: mix(SEP.cream, SEP.wash, 0.3 + R() * 0.6), l: BACK, lw });
  ink(g, poly([[-bw * 1.08, -h], [bw * 1.08, -h], [bw * 1.08, -h - 1.4 * u], [-bw * 1.08, -h - 1.4 * u]]), { f: SEP.dusk, l: BACK, lw });
  const cols = Math.max(2, Math.round(w / (4.2 * u))), rows = Math.max(3, Math.round(h / (5.5 * u)));
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) {
    const wx = -bw + (c + 0.5) * (w / cols), wy = -h + (r + 0.8) * (h / rows), ww = w / cols * 0.5, wh = h / rows * 0.5;
    const lit = night ? R() < 0.55 : R() < 0.12;
    g.fillStyle = lit ? SEP.cream : SEP.deep; g.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    g.strokeStyle = BACK; g.lineWidth = lw * 0.5; g.strokeRect(wx - ww / 2, wy - wh / 2, ww, wh);
  }
  // a water tank on the roof of some
  if (R() < 0.5) {
    const tx = (R() - 0.5) * bw;
    ink(g, poly([[tx - 1.6 * u, -h - 1.4 * u], [tx - 1.2 * u, -h - 4 * u], [tx + 1.2 * u, -h - 4 * u], [tx + 1.6 * u, -h - 1.4 * u]]), { f: SEP.dusk, l: BACK, lw: lw * 0.8 });
    ink(g, path([[tx - 2.2 * u, -h - 4 * u, 1], [tx, -h - 5.6 * u], [tx + 2.2 * u, -h - 4 * u, 1]], true, 0.6), { f: SEP.mid, l: BACK, lw: lw * 0.8 });
  }
  g.restore();
}

/** A barn with a big door and a hay loft, bouncing like the houses. */
export function barn(g, x, y, w, h, { u, time = 0, bpm = 120, ph = 0, night = false } = {}) {
  const b = beat(held(time, 12) + ph * 60 / bpm, bpm);
  const sq = 1 - 0.06 * Math.max(0, 1 - b.ph * 4) + 0.025 * b.hop;
  g.save(); g.translate(x, y); g.scale(1 / Math.sqrt(sq), sq);
  const bw = w / 2, lw = 0.35 * u;
  const body = path([[-bw, 0, 1], [-bw, -h * 0.62, 1], [-bw * 0.62, -h * 0.9, 1], [0, -h, 1], [bw * 0.62, -h * 0.9, 1], [bw, -h * 0.62, 1], [bw, 0, 1]], true, 0.3);
  ink(g, body, { f: night ? SEP.dusk : SEP.mid, l: BACK, lw });
  g.save(); g.clip(body); g.strokeStyle = rgba(BACK, 0.4); g.lineWidth = 0.14 * u;
  for (let xx = -bw; xx < bw; xx += 1.8 * u) { g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, -h); g.stroke(); }
  g.restore();
  ink(g, path([[-bw * 1.08, -h * 0.6, 1], [-bw * 0.64, -h * 0.94, 1], [0, -h * 1.05, 1], [bw * 0.64, -h * 0.94, 1], [bw * 1.08, -h * 0.6, 1], [bw * 0.64, -h * 0.86, 1], [0, -h * 0.95, 1], [-bw * 0.64, -h * 0.86, 1]], true, 0.3), { f: SEP.deep, l: BACK, lw });
  const dw = w * 0.38, dh = h * 0.45;
  ink(g, poly([[-dw / 2, 0], [-dw / 2, -dh], [dw / 2, -dh], [dw / 2, 0]]), { f: SEP.cream, l: BACK, lw });
  g.strokeStyle = BACK; g.lineWidth = lw * 0.8;
  g.beginPath(); g.moveTo(-dw / 2, 0); g.lineTo(dw / 2, -dh); g.moveTo(dw / 2, 0); g.lineTo(-dw / 2, -dh); g.moveTo(0, 0); g.lineTo(0, -dh); g.stroke();
  ink(g, poly([[-w * 0.1, -h * 0.62], [w * 0.1, -h * 0.62], [w * 0.1, -h * 0.76], [-w * 0.1, -h * 0.76]]), { f: SEP.deep, l: BACK, lw: lw * 0.8 });
  g.restore();
}

/** A picket fence along y from x0 to x1. */
export function fence(g, x0, x1, y, h, { u } = {}) {
  const n = Math.max(2, Math.round((x1 - x0) / (2.4 * u)));
  g.fillStyle = SEP.paper; g.strokeStyle = BACK; g.lineWidth = 0.22 * u;
  for (const t of [0.35, 0.72]) { const P = poly([[x0, y - h * t], [x1, y - h * t], [x1, y - h * t + 0.7 * u], [x0, y - h * t + 0.7 * u]]); ink(g, P, { f: SEP.cream, l: BACK, lw: 0.2 * u }); }
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n), P = poly([[x - 0.6 * u, y], [x - 0.6 * u, y - h + 0.6 * u], [x, y - h], [x + 0.6 * u, y - h + 0.6 * u], [x + 0.6 * u, y]]);
    ink(g, P, { f: SEP.paper, l: BACK, lw: 0.2 * u });
  }
}

/** The sun with its rays, or the moon at night; both rock to the beat. */
export function sun(g, x, y, r, { u, time = 0, bpm = 120, night = false } = {}) {
  const b = beat(held(time, 12), bpm), rock = Math.sin(Math.PI * (b.n + b.ph)) * 0.12;
  g.save(); g.translate(x, y); g.rotate(rock);
  if (night) {
    const P = new Path2D(); P.arc(0, 0, r, -Math.PI * 0.6, Math.PI * 0.6, true); P.arc(r * 0.5, 0, r * 0.8, Math.PI * 0.62, -Math.PI * 0.62, false); P.closePath();
    ink(g, P, { f: SEP.cream, l: SEP.ink, lw: 0.3 * u });
  } else {
    g.strokeStyle = rgba(SEP.mid, 0.9); g.lineWidth = 0.5 * u; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r1 = r * (i % 2 ? 1.35 : 1.55); g.beginPath(); g.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); }
    ink(g, circle(0, 0, r), { f: SHINE, l: SEP.mid, lw: 0.3 * u });
  }
  g.restore();
}

/**
 * A wooden crate standing on `base`, centred on `cx`: a lighter top we can stand on, a front of
 * boards inside a frame, a paper label tacked on it (at most `labelH` px tall, at the top) and a
 * painted number badge. `sq` squashes it about its base. Returns the label's box [x, y, w, h] for
 * the lettering.
 */
export function crate(g, cx, base, w, h, { u, num = '', sq = 1, label = true, badge = true, labelH = Infinity } = {}) {
  const x = cx - w / 2, y = base - h, top = Math.min(2.6 * u, h * 0.16);
  g.save(); g.translate(cx, base); g.scale(1 / Math.sqrt(sq), sq); g.translate(-cx, -base);
  // the top, seen a little from above
  const T = poly([[x + 0.8 * u, y - top], [x + w - 0.8 * u, y - top], [x + w, y], [x, y]]);
  ink(g, T, { f: SEP.cream, l: SEP.ink, lw: 0.32 * u });
  // the front: boards in a frame
  const Fr = poly([[x, y], [x + w, y], [x + w, base], [x, base]]);
  const gr = g.createLinearGradient(0, y, 0, base);
  gr.addColorStop(0, mix(SEP.wash, SHINE, 0.25)); gr.addColorStop(1, SEP.mid);
  ink(g, Fr, { f: gr, l: SEP.ink, lw: 0.38 * u });
  g.save(); g.clip(Fr);
  const fw = Math.min(2 * u, w * 0.08);
  g.fillStyle = rgba(SEP.dusk, 0.55);
  g.fillRect(x, y, w, fw * 0.8); g.fillRect(x, base - fw * 0.8, w, fw * 0.8); g.fillRect(x, y, fw, h); g.fillRect(x + w - fw, y, fw, h);
  g.strokeStyle = rgba(SEP.dusk, 0.6); g.lineWidth = 0.15 * u;
  const boards = Math.max(2, Math.round(h / (5 * u)));
  for (let i = 1; i < boards; i++) { const yy = y + (i / boards) * h; g.beginPath(); g.moveTo(x + fw, yy); g.lineTo(x + w - fw, yy); g.stroke(); }
  g.restore();
  g.strokeStyle = SEP.ink; g.lineWidth = 0.2 * u;
  g.strokeRect(x + fw, y + fw * 0.8, w - 2 * fw, h - 1.6 * fw * 0.8);
  // the label tacked on the front
  const bd = badge && num !== '' ? Math.min(5.2 * u, h * 0.42, w * 0.3) : 0;
  const lx = x + fw + 1.1 * u, ly = y + fw * 0.8 + 1.1 * u, lw = w - 2 * fw - 2.2 * u, lh = Math.min(labelH, h - 1.6 * fw * 0.8 - 2.2 * u);
  let box = [lx, ly, lw, lh];
  if (label && lh > 2 * u) {
    const P = path([[lx, ly, 1], [lx + lw, ly + 0.2 * u, 1], [lx + lw - 0.2 * u, ly + lh, 1], [lx + 0.2 * u, ly + lh - 0.1 * u, 1]], true, 0.2);
    ink(g, P, { f: SHINE, l: SEP.ink, lw: 0.2 * u });
    g.fillStyle = SEP.ink;
    for (const [tx, ty] of [[lx + 0.8 * u, ly + 0.8 * u], [lx + lw - 0.8 * u, ly + 0.9 * u], [lx + 0.9 * u, ly + lh - 0.8 * u], [lx + lw - 0.9 * u, ly + lh - 0.8 * u]]) g.fill(circle(tx, ty, 0.25 * u));
    box = [lx + 1.4 * u + (bd ? bd * 0.95 : 0), ly + 0.9 * u, lw - 2.8 * u - (bd ? bd * 0.95 : 0), lh - 1.8 * u];
  }
  // the number badge, painted at the upper left
  if (bd) {
    const bx = x + fw + bd * 0.62, byy = y + fw * 0.8 + bd * 0.62;
    ink(g, circle(bx, byy, bd * 0.5), { f: SEP.ink, l: SEP.ink, lw: 0.2 * u });
    g.strokeStyle = SEP.cream; g.lineWidth = 0.18 * u; g.beginPath(); g.arc(bx, byy, bd * 0.42, 0, TAU); g.stroke();
    g.fillStyle = SEP.cream; g.font = face(900, bd * 0.62); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num), bx, byy + bd * 0.03);
  }
  g.restore();
  return box;
}

/**
 * A column rising out of a trap in the stage floor: a fluted shaft, a capital to stand on and a
 * round plaque near the top for its value (radius `pr`, or one to suit the column). `h` is its full
 * height over `floor`, `rise` 0-1 how far it is up; everything below the floor is hidden. Returns
 * { pc, pr } the plaque, { onTop } whether it stands on the capital, { top } the capital's top and
 * { stand } where a rider's feet go.
 */
export function column(g, cx, floor, w, h, { u, rise = 1, sq = 1, hl = false, pr = null } = {}) {
  const up = h * rise, top = floor - up, cap = Math.min(3.2 * u, h * 0.12);
  g.save();
  g.beginPath(); g.rect(cx - w, -1e4, 2 * w, floor + 0.2 * u + 1e4); g.clip();
  g.translate(cx, floor); g.scale(1 / Math.sqrt(sq), sq); g.translate(-cx, -floor);
  const sw = w * 0.4;
  const shaft = poly([[cx - sw, top + cap], [cx + sw, top + cap], [cx + sw * 1.06, floor + 2 * u], [cx - sw * 1.06, floor + 2 * u]]);
  const gr = g.createLinearGradient(cx - sw, 0, cx + sw, 0);
  const fillA = hl ? SHINE : SEP.cream, fillB = hl ? SEP.wash : SEP.mid;
  gr.addColorStop(0, fillB); gr.addColorStop(0.3, fillA); gr.addColorStop(0.55, fillA); gr.addColorStop(1, mix(fillB, SEP.dusk, 0.4));
  ink(g, shaft, { f: gr, l: SEP.ink, lw: 0.35 * u });
  g.save(); g.clip(shaft);
  g.strokeStyle = rgba(SEP.dusk, 0.55); g.lineWidth = 0.18 * u;
  for (const k of [-0.6, -0.2, 0.2, 0.6]) { g.beginPath(); g.moveTo(cx + k * sw, top + cap); g.lineTo(cx + k * sw * 1.06, floor + 2 * u); g.stroke(); }
  g.restore();
  // the capital
  ink(g, path([[cx - w / 2, top + cap, 1], [cx - w / 2 + 0.6 * u, top, 1], [cx + w / 2 - 0.6 * u, top, 1], [cx + w / 2, top + cap, 1]], true, 0.4), { f: hl ? SEP.cream : SEP.wash, l: SEP.ink, lw: 0.35 * u });
  g.strokeStyle = rgba(SEP.ink, 0.6); g.lineWidth = 0.15 * u;
  g.beginPath(); g.moveTo(cx - w / 2 + 0.4 * u, top + cap * 0.55); g.lineTo(cx + w / 2 - 0.4 * u, top + cap * 0.55); g.stroke();
  // the plaque for the value: on the front when the column is tall enough for it, else standing
  // on the capital like a ball on a pedestal
  const r = pr ?? Math.min(sw * 1.25, Math.max(2.6 * u, h * 0.3)), onTop = h < cap + 2 * r + 1.6 * u;
  const pc = onTop ? [cx, top - r - 0.1 * u] : [cx, top + cap + r + 0.8 * u];
  if (up > 0) {
    if (onTop) { g.fillStyle = rgba(SEP.ink, 0.35); g.fill(oval(cx, top + 0.2 * u, r * 0.7, 0.5 * u)); }
    ink(g, circle(pc[0], pc[1], r), { f: hl ? SEP.ink : SHINE, l: SEP.ink, lw: 0.32 * u });
    g.strokeStyle = hl ? SEP.cream : rgba(SEP.ink, 0.7); g.lineWidth = 0.14 * u; g.beginPath(); g.arc(pc[0], pc[1], r * 0.84, 0, TAU); g.stroke();
  }
  g.restore();
  // the trap's dark slot
  g.fillStyle = rgba(SEP.ink, 0.75); g.fill(oval(cx, floor + 0.3 * u, w * 0.58, 0.9 * u));
  // where the plaque and the top are once squashed about the floor
  const s = y => floor - (floor - y) * sq;
  return { pc: [pc[0], s(pc[1])], pr: r, onTop, top: s(top), stand: s(onTop ? pc[1] - r : top) };
}
