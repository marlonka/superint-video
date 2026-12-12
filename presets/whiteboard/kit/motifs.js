/**
 * whiteboard motifs: people, places and things the way a teacher draws them with a marker on
 * a board, quickly and legibly: outline first, a few details, colour as hatching. Every
 * function returns its strokes in drawing order (an array, with a few named points on it for
 * labels and arrows), in board px; the pen that draws them gives the colour. `s` is the
 * motif's size in px, (x, y) its foot or base centre unless said otherwise; `o.key` seeds the
 * hand's wobble so a motif drawn again in the same place looks the same.
 */
import { line, poly, curve, arc, circle, roundRect, hatch, wave, cloud, TAU, lerp } from './marker.js';

const K = (o, name) => ({ ...o, key: `${o.key ?? 'm'}-${name}` });
const yOn = (a, b, x) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1);

/**
 * A house: walls, a roof that overhangs, a door, windows, a chimney. `o.gutter` adds a gutter
 * and a downpipe on the right. Named points: roof (triangle for hatching), chimney (top),
 * pipe (foot of the downpipe), ridge.
 */
export function house(x, y, s, o = {}) {
  const w = s * (o.wide ?? 1.3), top = y - s, rh = s * (o.roof ?? 0.6), L = x - w / 2, R = x + w / 2, eave = 0.1 * w;
  const out = [];
  out.push(poly([[L, top + 0.02 * s], [L, y], [R, y], [R, top + 0.02 * s]], K(o, 'walls')));
  const A = [L - eave, top + 0.04 * s], P = [x + (o.ridge ?? 0) * w, top - rh], B = [R + eave, top + 0.04 * s];
  out.push(poly([A, P, B, [A[0] + 0.02 * w, A[1] + 0.01 * s]], K(o, 'roof')));
  out.roof = [[A[0] + 0.06 * w, A[1] - 0.03 * s], [P[0], P[1] + 0.08 * s], [B[0] - 0.06 * w, B[1] - 0.03 * s]];
  out.ridge = P;
  if (o.chimney !== false) {
    const cx0 = lerp(P[0], B[0], 0.45), cx1 = cx0 + 0.11 * w, ct = P[1] + 0.12 * s;
    out.push(poly([[cx0, yOn(P, B, cx0)], [cx0, ct], [cx1, ct], [cx1, yOn(P, B, cx1)]], K(o, 'chimney')));
    out.chimney = [(cx0 + cx1) / 2, ct];
  }
  const dw = 0.2 * w, dh = 0.52 * s, dx = x + (o.door ?? -0.18) * w;
  out.push(poly([[dx - dw / 2, y], [dx - dw / 2, y - dh], [dx + dw / 2, y - dh], [dx + dw / 2, y]], K(o, 'door')));
  out.push(line(dx + dw * 0.28, y - dh * 0.45, dx + dw * 0.3, y - dh * 0.42, K(o, 'knob')));
  for (const [i, wx] of (o.windows ?? [0.22]).entries()) {
    const cx = x + wx * w, ws = 0.24 * s, cy = top + 0.36 * s;
    out.push(roundRect(cx - ws / 2, cy - ws / 2, ws, ws, 0.04 * s, K(o, `win${i}`)));
    out.push(line(cx, cy - ws / 2 + 0.02 * s, cx, cy + ws / 2 - 0.02 * s, K(o, `wv${i}`)));
    out.push(line(cx - ws / 2 + 0.02 * s, cy, cx + ws / 2 - 0.02 * s, cy, K(o, `wh${i}`)));
  }
  if (o.gutter) {
    const gx = B[0] - 0.01 * w, gy = B[1] + 0.03 * s;
    out.push(poly([[A[0] + 0.3 * w, gy], [gx, gy], [gx, gy + 0.05 * s]], K(o, 'gutter')));
    out.push(poly([[gx - 0.01 * w, gy + 0.05 * s], [gx - 0.01 * w, y - 0.18 * s], [gx + 0.05 * w, y - 0.1 * s]], K(o, 'pipe')));
    out.pipe = [gx + 0.05 * w, y - 0.1 * s];
  }
  // Hatch the eave and show the brick courses turning the shaded corner.
  const pen = (key) => ({...K(o,key), w:Math.min(s*.015,o.w ?? Infinity)});
  for (let i=0;i<6;i++) {
    const x0=R-w*(.1+.024*(i%2)), y0=y-s*(.11+i*.116);
    out.push(poly([[x0,y0],[R-.02*w,y0],[R-.02*w,y0-s*.042]],pen('brick'+i)));
  }
  out.push(line(L,top+.083*s,R,top+.083*s,pen('eave')));
  out.push(poly([[dx-dw*.65,y],[dx-dw*.65,y-.066*s],[dx+dw*.65,y-.066*s],[dx+dw*.65,y]],pen('step')));
  out.top = top;
  return out;
}

/** A tower with a pointed roof, a clock and a weather vane. Named point: tip. */
export function tower(x, y, s, o = {}) {
  const w = 0.32 * s, top = y - s, L = x - w / 2, R = x + w / 2;
  const out = [poly([[L, top], [L, y], [R, y], [R, top]], K(o, 'body'))];
  const tip = [x, top - 0.5 * s];
  out.push(poly([[L - 0.05 * w, top + 0.01 * s], tip, [R + 0.05 * w, top + 0.01 * s], [L, top + 0.01 * s]], K(o, 'roof')));
  out.roof = [[L + 0.05 * w, top - 0.01 * s], [x, tip[1] + 0.1 * s], [R - 0.05 * w, top - 0.01 * s]];
  out.push(circle(x, top + 0.2 * s, 0.11 * s, K(o, 'clock')));
  out.push(poly([[x, top + 0.2 * s], [x, top + 0.14 * s]], K(o, 'hand1')), poly([[x, top + 0.2 * s], [x + 0.05 * s, top + 0.2 * s]], K(o, 'hand2')));
  out.push(poly([[x - 0.05 * w, top + 0.62 * s], [x - 0.05 * w, top + 0.45 * s], [x + 0.05 * w + 0.03 * s, top + 0.45 * s], [x + 0.05 * w + 0.03 * s, top + 0.62 * s]], K(o, 'window')));
  out.push(line(tip[0], tip[1], tip[0], tip[1] - 0.12 * s, K(o, 'vane')), poly([[tip[0] - 0.06 * s, tip[1] - 0.09 * s], [tip[0] + 0.07 * s, tip[1] - 0.09 * s], [tip[0] + 0.04 * s, tip[1] - 0.11 * s]], K(o, 'arrow')));
  for (let i=0;i<12;i++) {
    const a=TAU*i/12;
    const hand=p=>[x+Math.cos(a)*p*s,top+(.2+Math.sin(a)*p)*s];
    out.push(poly([hand(.081),hand(.099)],{...K(o,'tick'+i),w:s*(i%3===0 ? .013 : .008)}));
  }
  out.push(line(L-.026*s,top+.365*s,R+.026*s,top+.365*s,K(o,'belt')));
  out.push(arc(x,y-.141*s,.068*s,Math.PI,TAU,K(o,'arch')));
  for (const sign of [-1,1]) out.push(line(x+sign*.068*s,y-.141*s,x+sign*.068*s,y,K(o,'gate'+sign)));
  out.tip = tip;
  return out;
}

/** A tree: a trunk and a round, bumpy crown (or a pine's zig-zag with `o.pine`). Named: crown (polygon). */
export function tree(x, y, s, o = {}) {
  if (o.pine) {
    const w = 0.42 * s, out = [line(x, y, x, y - 0.18 * s, K(o, 'trunk'))], pts = [];
    const tiers = 4;
    pts.push([x - w / 2, y - 0.16 * s]);
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers, hw = w / 2 * (1 - t * 0.85);
      pts.push([x - hw * 0.4, y - 0.16 * s - t * 0.8 * s + 0.08 * s], [x - hw, y - 0.16 * s - t * 0.8 * s + 0.08 * s]);
    }
    const peak = [x, y - s];
    const right = pts.map(([px, py]) => [2 * x - px, py]).reverse();
    out.push(poly([...pts, peak, ...right, [x - w / 2, y - 0.16 * s]], K(o, 'crown')));
    out.crown = [[x - w / 2.4, y - 0.2 * s], [x, y - 0.92 * s], [x + w / 2.4, y - 0.2 * s]];
    return out;
  }
  const r = 0.32 * s, cy = y - s + r, out = [];
  out.push(poly([[x - 0.05 * s, y], [x - 0.04 * s, cy + r * 0.62]], K(o, 't1')), poly([[x + 0.05 * s, y], [x + 0.045 * s, cy + r * 0.62]], K(o, 't2')));
  const n = 7, p = [];
  for (let i = 0; i <= n * 6; i++) {
    const a = 1.95 + i / (n * 6) * (TAU + 0.15), bump = 1 + 0.12 * Math.abs(Math.sin(i / 6 * Math.PI));
    p.push([x + Math.cos(a) * r * 1.08 * bump, cy + Math.sin(a) * r * bump]);
  }
  out.push(curve(p, { ...K(o, 'crown'), smooth: 1 }));
  out.crown = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [x + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.82]; });
  return out;
}

/** A line of hills from x0 to x1 around y (`n` humps, `amp` px high). */
export function hills(x0, x1, y, o = {}) {
  const n = o.n ?? 3, amp = o.amp ?? 40, p = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, ph = o.phase ?? 0.6;
    p.push([lerp(x0, x1, t), y - amp * (0.55 + 0.45 * Math.sin(t * n * Math.PI + ph)) * (0.7 + 0.3 * Math.sin(t * 2.3 + ph))]);
  }
  return [curve(p, { ...K(o, 'hills'), smooth: 1, wave: 50 })];
}

/** A river between y0 (far bank) and y1 (near bank), from x0 to x1: two banks. Named: water (polygon). */
export function river(x0, x1, y0, y1, o = {}) {
  const bank = (y, k, ph) => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push([lerp(x0, x1, t), y + Math.sin(t * 5.1 + ph) * k]); } return p; };
  const far = bank(y0, (y1 - y0) * 0.06, 0.4), near = bank(y1, (y1 - y0) * 0.08, 2.2);
  const out = [curve(far, { ...K(o, 'far'), smooth: 1, wave: 60 }), curve(near, { ...K(o, 'near'), smooth: 1, wave: 60 })];
  out.water = [...far, ...near.slice().reverse()];
  return out;
}

/** Ripples on water: short waves spread over a band, `phase` moving them (for stop motion). */
export function ripples(x0, x1, y0, y1, o = {}) {
  const out = [], rows = o.rows ?? 3, len = (x1 - x0) / (o.per ?? 6), ph = o.phase ?? 0;
  for (let r = 0; r < rows; r++) {
    const y = lerp(y0, y1, (r + 0.5) / rows);
    for (let i = 0; i < (o.per ?? 6); i++) {
      const x = x0 + ((i + (r % 2) * 0.5 + ph) % (o.per ?? 6)) * len;
      if (x + len * 0.45 > x1) continue;
      out.push(wave(x, y, x + len * 0.45, { amp: (y1 - y0) * 0.035, len: len * 0.22, key: `${o.key ?? 'rip'}-${r}-${i}` }));
    }
  }
  return out;
}

/** An arched bridge from x0 to x1 with its deck at y: deck, arch, railing. Named: deck (y). */
export function bridge(x0, x1, y, o = {}) {
  const w = x1 - x0, h = o.h ?? w * 0.22, out = [];
  out.push(line(x0, y, x1, y, K(o, 'deck')));
  out.push(line(x0 + 0.03 * w, y + 0.05 * h, x1 - 0.03 * w, y + 0.05 * h, K(o, 'deck2')));
  out.push(arc((x0 + x1) / 2, y + h, w * 0.36, Math.PI, TAU, { ...K(o, 'arch'), ry: h * 0.85 }));
  out.push(line(x0 + 0.02 * w, y - 0.28 * h, x1 - 0.02 * w, y - 0.28 * h, K(o, 'rail')));
  for (let i = 0; i <= 6; i++) { const px = lerp(x0 + 0.04 * w, x1 - 0.04 * w, i / 6); out.push(line(px, y, px, y - 0.28 * h, { ...K(o, `post${i}`), jitter: 0.3 })); }
  out.deck = y;
  return out;
}

/** A small boat with a sail; (x, y) the waterline's centre. */
export function boat(x, y, s, o = {}) {
  const w = s, out = [];
  out.push(poly([[x - w / 2, y - 0.12 * s], [x - w * 0.36, y + 0.06 * s], [x + w * 0.36, y + 0.06 * s], [x + w / 2, y - 0.12 * s], [x - w / 2, y - 0.12 * s]], K(o, 'hull')));
  out.push(line(x, y - 0.12 * s, x, y - 0.9 * s, K(o, 'mast')));
  out.push(poly([[x + 0.03 * s, y - 0.86 * s], [x + 0.34 * s, y - 0.2 * s], [x + 0.03 * s, y - 0.2 * s]], K(o, 'sail')));
  return out;
}

/** A small car in profile; (x, y) where its wheels meet the road. `dir` 1 = facing right. */
export function car(x, y, s, o = {}) {
  const d = o.dir ?? 1, X = v => x + d * v * s, out = [];
  out.push(poly([[X(-0.5), y - 0.14 * s], [X(-0.5), y - 0.32 * s], [X(-0.32), y - 0.34 * s], [X(-0.2), y - 0.56 * s], [X(0.18), y - 0.56 * s], [X(0.32), y - 0.36 * s], [X(0.5), y - 0.32 * s], [X(0.52), y - 0.14 * s], [X(0.37), y - 0.14 * s]], K(o, 'body')));
  out.push(line(X(-0.22), y - 0.14 * s, X(0.17), y - 0.14 * s, K(o, 'sill')));
  out.push(circle(X(-0.3), y - 0.11 * s, 0.11 * s, K(o, 'w1')), circle(X(0.27), y - 0.11 * s, 0.11 * s, K(o, 'w2')));
  out.push(poly([[X(-0.16), y - 0.36 * s], [X(-0.12), y - 0.5 * s], [X(0.14), y - 0.5 * s], [X(0.24), y - 0.36 * s], [X(-0.16), y - 0.36 * s]], K(o, 'window')));
  return out;
}

/** A person as a teacher draws one: round head, a coat or dress, arms and legs; `o.umbrella` holds one up. `phase` swings the stride. */
export function person(x, y, s, o = {}) {
  const ph = o.phase ?? 0, sw = Math.sin(ph) * 0.09 * s, d = o.dir ?? 1, out = [];
  const head = [x, y - 0.88 * s], neck = y - 0.76 * s, hip = y - 0.36 * s;
  out.push(circle(head[0], head[1], 0.1 * s, { ...K(o, 'head'), lap: 0.2 }));
  out.push(poly([[x - 0.06 * s, neck], [x - 0.15 * s + sw * 0.2, hip + 0.04 * s], [x + 0.15 * s + sw * 0.2, hip + 0.04 * s], [x + 0.06 * s, neck], [x - 0.06 * s, neck]], K(o, 'coat')));
  out.push(line(x - 0.05 * s, hip + 0.04 * s, x - 0.05 * s - sw, y, K(o, 'leg1')), line(x + 0.05 * s, hip + 0.04 * s, x + 0.05 * s + sw, y, K(o, 'leg2')));
  out.push(line(x - 0.05 * s - sw, y, x - 0.05 * s - sw + d * 0.07 * s, y, { ...K(o, 'f1'), jitter: 0.2 }), line(x + 0.05 * s + sw, y, x + 0.05 * s + sw + d * 0.07 * s, y, { ...K(o, 'f2'), jitter: 0.2 }));
  if (o.umbrella) {
    const hx = x + d * 0.16 * s, hy = neck + 0.1 * s;
    out.push(line(x + d * 0.06 * s, neck + 0.05 * s, hx, hy, K(o, 'arm')));
    out.push(line(hx, hy + 0.04 * s, hx, y - 1.18 * s, K(o, 'shaft')));
    const cx = hx, cy = y - 1.12 * s, r = 0.36 * s;
    out.push(arc(cx, cy, r, Math.PI, TAU, { ...K(o, 'canopy'), ry: r * 0.62 }));
    const scal = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, bx = lerp(cx - r, cx + r, t); scal.push([bx, cy - Math.abs(Math.sin(t * 3 * Math.PI)) * 0.07 * s]); }
    out.push(curve(scal, { ...K(o, 'edge'), smooth: 1 }));
    out.canopy = [[cx - r, cy], [cx, cy - r * 0.62], [cx + r, cy]];
  } else {
    out.push(line(x - 0.06 * s, neck + 0.05 * s, x - 0.17 * s - sw * 0.4, hip, K(o, 'arm1')), line(x + 0.06 * s, neck + 0.05 * s, x + 0.17 * s + sw * 0.4, hip, K(o, 'arm2')));
  }
  out.head = head;
  return out;
}

/** A bird in flight: two arcs; `flap` (0–1) lifts the wings. (x, y) its body. */
export function bird(x, y, s, o = {}) {
  const f = o.flap ?? 0.5, up = lerp(0.1, -0.35, f) * s;
  return [curve([[x - 0.5 * s, y + up], [x - 0.25 * s, y - 0.18 * s + up * 0.4], [x, y]], K(o, 'l')), curve([[x, y], [x + 0.25 * s, y - 0.18 * s + up * 0.4], [x + 0.5 * s, y + up]], K(o, 'r'))];
}

/** A sun: a circle and short rays. */
export function sun(x, y, r, o = {}) {
  const out = [circle(x, y, r, K(o, 'disc'))];
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3; out.push(line(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35, x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75, { ...K(o, `ray${i}`), jitter: 0.3 })); }
  return out;
}

/** A rain cloud (x, y = bottom left, w × h). Named: base (y), x0, x1. */
export function rainCloud(x, y, w, h, o = {}) {
  const out = [cloud(x, y, w, h, K(o, 'cloud'))];
  out.base = y; out.x0 = x; out.x1 = x + w;
  return out;
}

/**
 * Rain falling from y0 to y1 between x0 and x1 at step k (stop motion): short slanted dashes
 * that move down a little each step.
 */
export function rain(x0, x1, y0, y1, k, o = {}) {
  const n = o.n ?? Math.max(4, Math.round((x1 - x0) / (o.gap ?? 40))), len = o.len ?? (y1 - y0) * 0.12, out = [];
  const lean = o.lean ?? 0.25, span = y1 - y0 - len;
  for (let i = 0; i < n; i++) {
    const seed = Math.sin(i * 91.7) * 0.5 + 0.5;
    const off = ((seed + k * (o.fall ?? 0.23)) % 1);
    const x = lerp(x0, x1, (i + 0.5) / n) - lean * span * off, y = y0 + span * off;
    out.push(line(x, y, x - lean * len, y + len, { key: `${o.key ?? 'rain'}-${i}`, jitter: 0, kind: 'dash' }));
  }
  return out;
}

/** Smoke from a chimney at (x, y): a curl that rises and drifts, step k. */
export function smoke(x, y, s, k, o = {}) {
  const p = [], ph = k * 0.9;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    p.push([x + Math.sin(t * 7 + ph) * 0.12 * s * (0.4 + t) + t * 0.35 * s, y - t * s]);
  }
  return [curve(p, { ...K(o, `smoke${k % 4}`), smooth: 1, jitter: 0.4 })];
}

/** A rain barrel (x, y = base centre; w, h): rim, sides, hoops, tap. Named: inside (polygon), rim. */
export function barrel(x, y, w, h, o = {}) {
  const r = w / 2, ry = 0.14 * w, top = y - h, out = [];
  out.push(circle(x, top, r, { ...K(o, 'rim'), ry, a0: -2.9, lap: 0.15 }));
  out.push(curve([[x - r, top], [x - r * 1.06, top + h * 0.5], [x - r, y]], K(o, 'side1')));
  out.push(curve([[x + r, top], [x + r * 1.06, top + h * 0.5], [x + r, y]], K(o, 'side2')));
  out.push(arc(x, y, r, Math.PI, 0, { ...K(o, 'base'), ry, rot: 0 }));
  out.push(arc(x, top + h * 0.33, r * 1.04, 0.1, Math.PI - 0.1, { ...K(o, 'hoop1'), ry }), arc(x, top + h * 0.72, r * 1.05, 0.1, Math.PI - 0.1, { ...K(o, 'hoop2'), ry }));
  out.push(poly([[x + r * 0.55, y - h * 0.2], [x + r * 0.85, y - h * 0.2], [x + r * 0.85, y - h * 0.13]], K(o, 'tap')));
  out.inside = (level) => {
    const wy = lerp(y - 0.04 * h, top + 0.06 * h, level);
    return [[x - r * 0.95, wy], [x + r * 0.95, wy], [x + r * 0.92, y - 0.02 * h], [x - r * 0.92, y - 0.02 * h]];
  };
  out.rim = [x, top];
  return out;
}

/** A drop of water, point up; (x, y) its round bottom's centre, s its height. */
export function drop(x, y, s, o = {}) {
  const r = 0.32 * s;
  return [curve([[x, y - s * 0.7], [x - r * 0.75, y - r * 0.6], [x - r, y], [x - r * 0.7, y + r * 0.75], [x, y + r], [x + r * 0.7, y + r * 0.75], [x + r, y], [x + r * 0.75, y - r * 0.6], [x, y - s * 0.7]], { ...K(o, 'drop'), smooth: 2 })];
}

/** A measuring jug's outline (x, y = base centre; w, h) with tick marks on its side. Named: inside(level). */
export function jug(x, y, w, h, o = {}) {
  const L = x - w / 2, R = x + w / 2, top = y - h, out = [];
  out.push(poly([[L - 0.06 * w, top - 0.03 * h], [L, top + 0.04 * h], [L, y], [R, y], [R, top]], K(o, 'body')));
  out.push(curve([[R, top + 0.12 * h], [R + 0.28 * w, top + 0.16 * h], [R + 0.28 * w, top + 0.45 * h], [R, top + 0.55 * h]], K(o, 'handle')));
  for (let i = 1; i <= 4; i++) { const ty = lerp(y, top + 0.1 * h, i / 4); out.push(line(L, ty, L + (i % 2 ? 0.14 : 0.24) * w, ty, { ...K(o, `tick${i}`), jitter: 0.2 })); }
  out.inside = level => {
    const wy = lerp(y - 0.02 * h, top + 0.1 * h, level);
    return [[L + 0.02 * w, wy], [R - 0.02 * w, wy], [R - 0.02 * w, y - 0.02 * h], [L + 0.02 * w, y - 0.02 * h]];
  };
  return out;
}

/** The roof of a house seen from above at a slant: a parallelogram with its ridge. Named: corners. */
export function roofPlan(x, y, w, h, o = {}) {
  const sk = o.skew ?? 0.32 * h, a = [x + sk, y], b = [x + w + sk, y], c = [x + w, y + h], d = [x, y + h];
  const out = [poly([a, b, c, d, [a[0] - 0.01 * w, a[1] - 0.01 * h]], K(o, 'outline'))];
  out.push(line(lerp(a[0], d[0], 0.5), lerp(a[1], d[1], 0.5), lerp(b[0], c[0], 0.5), lerp(b[1], c[1], 0.5), K(o, 'ridge')));
  out.corners = [a, b, c, d];
  return out;
}
