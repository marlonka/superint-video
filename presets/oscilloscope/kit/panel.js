/**
 * oscilloscope: the instrument around the tube. A front panel of blue-grey enamel with a moulded
 * black bezel round the screen, printed white legends, knurled knobs with aluminium caps that
 * turn to the scene's settings, push buttons with small lamps, input sockets with a cable
 * plugged in, and an amber pilot lamp. It is drawn in Canvas2D on top of the tube's canvas (the
 * screen shows through the bezel's opening), with the same camera as the tube but on the panel's
 * plane, so the bezel slides over the screen as the camera moves, and knob caps over their skirts.
 *
 * Light: one warm desk lamp from the upper left (soft shadows down and to the right), and the
 * screen itself, whose green light spills onto the bezel's inner bevel and the panel round it.
 * The legends are our own plain engineering words; no maker's name, model or layout.
 *
 *   const P = panel(canvas, S);           // once per size, with the tube S
 *   P.draw({ vdiv1, vdiv2, tdiv, mode, lamps, spill })
 */
import { PANEL, linear } from './scope.js';

const PAINT = { enamel: '#2c3742', enamelHi: '#3d4a57', enamelLo: '#1b232b', bezel: '#121518', bezelHi: '#2f353b', legend: '#e3e0d6', legendDim: '#9aa3ab', knob: '#17191c', knobHi: '#3a3e44', cap: '#aeb4ba', capLo: '#6c737a', pointer: '#f4f1e8', amber: '#ffb347', led: '#7dff9e' };
export { PAINT };

// switch positions printed round the big knobs
export const VDIV = ['5', '2', '1', '.5', '.2', '.1', '50', '20', '10', '5', '2'];
export const VDIV_VALUE = [5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002];
export const TDIV = ['X-Y', '.5', '.2', '.1', '50', '20', '10', '5', '2', '1', '.5', '.2'];
export const TDIV_VALUE = [0, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005, 0.0002];

/** The index of the switch position nearest to (and not below) a value in volts or seconds. */
export function nearest(values, v) {
  let best = 0, d = Infinity;
  values.forEach((x, i) => { if (x > 0) { const e = Math.abs(Math.log(x / v)); if (e < d) { d = e; best = i; } } });
  return best;
}

/** The controls of the instrument per format, in divisions. */
function controls(I) {
  const F = I.F;
  if (F.wide) {
    return {
      sections: [
        { label: 'VERTICAL', box: [7.0, -0.48, 11.85, 3.55] },
        { label: 'HORIZONTAL', box: [7.0, -3.42, 11.85, -0.72] },
      ],
      knobs: [
        { id: 'vdiv1', kind: 'switch', x: 8.05, y: 2.08, r: 0.44, label: 'CH 1  VOLTS/DIV', ring: VDIV, units: ['V', 'mV'] },
        { id: 'vdiv2', kind: 'switch', x: 10.7, y: 2.08, r: 0.44, label: 'CH 2  VOLTS/DIV', ring: VDIV, units: ['V', 'mV'] },
        { id: 'tdiv', kind: 'switch', x: 8.05, y: -2.02, r: 0.44, label: 'TIME/DIV', ring: TDIV, units: ['s', 'ms'] },
        { id: 'xpos', kind: 'pot', x: 9.85, y: -1.62, r: 0.2, label: 'X POS' },
        { id: 'level', kind: 'pot', x: 11.1, y: -1.62, r: 0.2, label: 'LEVEL' },
        { id: 'intens', kind: 'pot', x: 9.0, y: 4.58, r: 0.18, label: 'INTENS', side: 'right' },
        { id: 'focus', kind: 'pot', x: 10.62, y: 4.58, r: 0.18, label: 'FOCUS', side: 'right' },
      ],
      buttons: [
        { id: 'ch1', x: 7.65, y: 0.16, label: 'CH 1' }, { id: 'ch2', x: 8.82, y: 0.16, label: 'CH 2' },
        { id: 'add', x: 9.99, y: 0.16, label: 'ADD' }, { id: 'xy', x: 11.16, y: 0.16, label: 'X-Y' },
        { id: 'run', x: 10.47, y: -2.6, label: 'RUN/STOP' },
      ],
      bnc: [{ id: 'in1', x: 8.05, y: -4.3, label: 'CH 1', cable: [[8.05, -4.3], [8.25, -5.3], [7.4, -6.3], [6.2, -6.9]] }, { id: 'in2', x: 10.7, y: -4.3, label: 'CH 2', cable: [[10.7, -4.3], [10.85, -5.4], [11.6, -6.2], [12.6, -6.8]] }],
      lamp: { x: 7.45, y: 4.58, label: 'POWER' },
      spec: { x: -6.35, y: -5.08, text: '2 CH · 20 MHz', align: 0 },
      screws: [[-6.4, 4.4], [6.4, 4.4], [-6.4, -4.4], [6.4, -4.4]],
    };
  }
  if (F.tall) {
    return {
      sections: [],
      knobs: [
        { id: 'vdiv1', kind: 'switch', x: -2.85, y: -6.9, r: 0.48, label: 'CH 1  V/DIV', ring: VDIV, units: ['V', 'mV'] },
        { id: 'tdiv', kind: 'switch', x: 0, y: -6.9, r: 0.48, label: 'TIME/DIV', ring: TDIV, units: ['s', 'ms'] },
        { id: 'vdiv2', kind: 'switch', x: 2.85, y: -6.9, r: 0.48, label: 'CH 2  V/DIV', ring: VDIV, units: ['V', 'mV'] },
        { id: 'intens', kind: 'pot', x: -3.55, y: 6.12, r: 0.19, label: 'INTENS', side: 'right' },
        { id: 'focus', kind: 'pot', x: -1.4, y: 6.12, r: 0.19, label: 'FOCUS', side: 'right' },
        { id: 'illum', kind: 'pot', x: 0.75, y: 6.12, r: 0.19, label: 'ILLUM', side: 'right' },
      ],
      buttons: [
        { id: 'ch1', x: -1.65, y: -8.72, label: 'CH 1' }, { id: 'ch2', x: -0.55, y: -8.72, label: 'CH 2' },
        { id: 'add', x: 0.55, y: -8.72, label: 'ADD' }, { id: 'xy', x: 1.65, y: -8.72, label: 'X-Y' },
      ],
      bnc: [{ id: 'in1', x: -3.45, y: -8.75, cable: [[-3.45, -8.75], [-3.3, -9.8], [-3.9, -10.6], [-4.9, -11]] }, { id: 'in2', x: 3.45, y: -8.75, cable: [[3.45, -8.75], [3.6, -9.8], [4.1, -10.5], [5, -10.9]] }],
      lamp: { x: 3.7, y: 6.12, label: 'POWER', side: 'left' },
      spec: null,
      screws: [[-4.0, 5.4], [4.0, 5.4], [-4.0, -5.4], [4.0, -5.4]],
    };
  }
  return {
    sections: [],
    knobs: [
      { id: 'vdiv1', kind: 'switch', x: -2.55, y: -5.32, r: 0.3, label: 'CH 1  V/DIV', ring: VDIV, units: ['V', 'mV'], small: true, numbers: false },
      { id: 'tdiv', kind: 'switch', x: -0.55, y: -5.32, r: 0.3, label: 'TIME/DIV', ring: TDIV, units: ['s', 'ms'], small: true, numbers: false },
      { id: 'vdiv2', kind: 'switch', x: 1.45, y: -5.32, r: 0.3, label: 'CH 2  V/DIV', ring: VDIV, units: ['V', 'mV'], small: true, numbers: false },
      { id: 'intens', kind: 'pot', x: 3.15, y: -5.1, r: 0.15, label: 'INTENS', side: 'right' },
      { id: 'focus', kind: 'pot', x: 3.15, y: -5.68, r: 0.15, label: 'FOCUS', side: 'right' },
    ],
    buttons: [
      { id: 'add', x: -4.35, y: -5.1, label: 'ADD', small: true, side: true }, { id: 'xy', x: -4.35, y: -5.68, label: 'X-Y', small: true, side: true },
    ],
    bnc: [],
    lamp: { x: 4.95, y: -5.12, label: 'POWER', below: true },
    spec: null,
    screws: [[-5.0, 4.4], [5.0, 4.4], [-5.0, -4.4], [5.0, -4.4]],
  };
}

// ---------------------------------------------------------------- drawing helpers

function rrect(g, x0, y0, x1, y1, r) {
  g.beginPath();
  g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.arcTo(x1, y0, x1, y0 + r, r);
  g.lineTo(x1, y1 - r); g.arcTo(x1, y1, x1 - r, y1, r); g.lineTo(x0 + r, y1); g.arcTo(x0, y1, x0, y1 - r, r);
  g.lineTo(x0, y0 + r); g.arcTo(x0, y0, x0 + r, y0, r); g.closePath();
}
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

const FONT = (px, w = 500) => `${w} ${px}px 'Jost', sans-serif`;

/** Text in instrument space (y up), centred or aligned, at a size in divisions. */
function label(g, text, x, y, size, { align = 'center', colour = PAINT.legend, weight = 500, track = 0.12 } = {}) {
  g.save();
  g.translate(x, y); g.scale(1, -1);
  const k = 100; // draw at a large font size and scale down, so small legends stay crisp
  g.scale(size / k, size / k);
  g.font = FONT(k, weight);
  g.fillStyle = colour;
  g.textBaseline = 'middle';
  g.letterSpacing = `${track * k}px`;
  const w = g.measureText(text).width - track * k;
  const x0 = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  g.textAlign = 'left';
  g.fillText(text, x0, 0);
  g.restore();
  return w * size / k;
}

// ---------------------------------------------------------------- the panel

export function panel(canvas, S) {
  const { W, H, I } = S;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const C = controls(I);
  const [fx0, fy0, fx1, fy1] = I.face;
  const [ox0, oy0, ox1, oy1] = I.open;
  // the static face, in instrument space at R px per division (sharp up to a moderate zoom)
  const R = Math.ceil(I.px * 1.7);
  const face = document.createElement('canvas');
  face.width = Math.ceil((fx1 - fx0) * R); face.height = Math.ceil((fy1 - fy0) * R);
  const f = face.getContext('2d');
  f.setTransform(R, 0, 0, -R, -fx0 * R, fy1 * R);
  paintFace(f, I, C, R);
  // the opening: clear
  f.save();
  f.globalCompositeOperation = 'destination-out';
  rrect(f, ox0, oy0, ox1, oy1, I.r); f.fill();
  f.restore();

  const fresh = linear('#39ff8a');
  return {
    C,
    /** Instrument point → px on the panel plane (or `z`). */
    at: (x, y, z = PANEL) => S.toPx(x, y, z),
    /**
     * Draws the panel for this frame. `set`: switch indices {vdiv1, vdiv2, tdiv} (fractional
     * while turning), pots {intens, focus, …} 0…1, buttons {xy: true, add: …}, `power` 0…1,
     * `spill` the tube's energy() (green light on the bevel).
     */
    draw({ set = {}, power = 1, spill = null, time = 0 } = {}) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      const k = S.scale(PANEL), [cx, cy] = S.toPx(0, 0, PANEL);
      g.setTransform(k, 0, 0, -k, cx, cy);
      g.imageSmoothingQuality = 'high';
      g.save(); g.scale(1, -1);
      g.drawImage(face, fx0, -fy1, fx1 - fx0, fy1 - fy0);
      g.restore();
      // the lip of the bezel shades the top and left of the screen
      g.save();
      rrect(g, ox0, oy0, ox1, oy1, I.r); g.clip();
      let gr = g.createLinearGradient(0, oy1, 0, oy1 - 0.45);
      gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(ox0, oy1 - 0.45, ox1 - ox0, 0.45);
      gr = g.createLinearGradient(ox0, 0, ox0 + 0.32, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(ox0, oy0, 0.32, oy1 - oy0);
      g.restore();
      // the screen's light on the bevel and the panel near it
      if (spill && spill.e > 0 && power > 0) {
        const e = Math.min(1, spill.e / (W * 26)) * power;
        g.save();
        g.beginPath(); g.rect(fx0, fy0, fx1 - fx0, fy1 - fy0); rrect(g, ox0, oy0, ox1, oy1, I.r);
        g.clip('evenodd');
        const sx = (spill.x - cx) / k, sy = -(spill.y - cy) / k;
        const rad = Math.max(ox1 - ox0, oy1 - oy0) * 0.75;
        const glow = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
        const c = fresh.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
        glow.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${0.16 * e})`);
        glow.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = glow; g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
        // the inner bevel catches it strongest
        g.lineWidth = 0.09;
        g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.22 * e})`;
        rrect(g, ox0 - 0.05, oy0 - 0.05, ox1 + 0.05, oy1 + 0.05, I.r + 0.05); g.stroke();
        g.restore();
      }
      // knobs, buttons, the lamp
      for (const kb of C.knobs) knob(g, S, kb, set[kb.id] ?? (kb.kind === 'switch' ? 2 : 0.5), k, cx, cy);
      for (const b of C.buttons) button(g, b, !!set[b.id], power);
      lamp(g, C.lamp, power, time);
    },
  };
}

function paintFace(f, I, C, R) {
  const [fx0, fy0, fx1, fy1] = I.face;
  const [ox0, oy0, ox1, oy1] = I.open;
  // enamel, lit from the upper left
  const gr = f.createLinearGradient(fx0, fy1, fx0 + (fx1 - fx0) * 0.8, fy0);
  gr.addColorStop(0, PAINT.enamelHi); gr.addColorStop(0.45, PAINT.enamel); gr.addColorStop(1, PAINT.enamelLo);
  f.fillStyle = gr; f.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  // orange peel: a fine, low mottle from a seeded tile
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const tg = tile.getContext('2d'), id = tg.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    const h = hash(i % 128, Math.floor(i / 128));
    const v = h > 0.6 ? 255 : 0, a = h > 0.6 ? (h - 0.6) * 30 : h < 0.32 ? (0.32 - h) * 46 : 0;
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = Math.round(a);
  }
  tg.putImageData(id, 0, 0);
  const pat = f.createPattern(tile, 'repeat');
  pat.setTransform(new DOMMatrix().scale(2.2 / R, -2.2 / R));
  f.fillStyle = pat; f.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  // the bezel: a moulded black frame round the opening
  const b = 0.36;
  f.save();
  f.shadowColor = 'rgba(0,0,0,0.55)'; f.shadowBlur = 0.25 * R; f.shadowOffsetX = 0.06 * R; f.shadowOffsetY = 0.08 * R;
  rrect(f, ox0 - b, oy0 - b, ox1 + b, oy1 + b, I.r + b);
  f.fillStyle = PAINT.bezel; f.fill();
  f.restore();
  const bg = f.createLinearGradient(ox0 - b, oy1 + b, ox1 + b, oy0 - b);
  bg.addColorStop(0, '#2a2f35'); bg.addColorStop(0.35, '#16191d'); bg.addColorStop(1, '#0c0e10');
  f.fillStyle = bg;
  rrect(f, ox0 - b, oy0 - b, ox1 + b, oy1 + b, I.r + b); f.fill();
  // its outer edge catches the lamp
  f.lineWidth = 0.025; f.strokeStyle = 'rgba(255,240,220,0.16)';
  rrect(f, ox0 - b + 0.012, oy0 - b + 0.012, ox1 + b - 0.012, oy1 + b - 0.012, I.r + b); f.stroke();
  // the inner bevel falls into the screen
  const ib = 0.11;
  f.lineWidth = ib;
  const bev = f.createLinearGradient(ox0, oy1, ox1, oy0);
  bev.addColorStop(0, '#05070a'); bev.addColorStop(0.5, '#0e1114'); bev.addColorStop(1, '#262b31');
  f.strokeStyle = bev;
  rrect(f, ox0 - ib / 2, oy0 - ib / 2, ox1 + ib / 2, oy1 + ib / 2, I.r + ib / 2); f.stroke();
  // screws in the bezel's corners
  for (const [x, y] of C.screws) screw(f, x, y);
  // sections: a thin printed frame with its name in a gap
  for (const s of C.sections) {
    const [x0, y0, x1, y1] = s.box;
    f.lineWidth = 0.018; f.strokeStyle = 'rgba(227,224,214,0.55)';
    const w = label(f, s.label, 0, -100, 0.15, {}) + 0.2;
    const mx = (x0 + x1) / 2;
    f.beginPath();
    f.moveTo(mx - w / 2, y1); f.lineTo(x0 + 0.12, y1); f.arcTo(x0, y1, x0, y1 - 0.12, 0.12);
    f.lineTo(x0, y0 + 0.12); f.arcTo(x0, y0, x0 + 0.12, y0, 0.12); f.lineTo(x1 - 0.12, y0); f.arcTo(x1, y0, x1, y0 + 0.12, 0.12);
    f.lineTo(x1, y1 - 0.12); f.arcTo(x1, y1, x1 - 0.12, y1, 0.12); f.lineTo(mx + w / 2, y1);
    f.stroke();
    label(f, s.label, mx, y1, 0.15, { weight: 700 });
  }
  // printed rings and legends of the knobs
  for (const kb of C.knobs) ring(f, kb);
  for (const b of C.buttons) {
    if (b.side) label(f, b.label, b.x + 0.32, b.y, 0.11, { align: 'left' });
    else label(f, b.label, b.x, b.y - (b.small ? 0.26 : 0.3), b.small ? 0.11 : 0.13, {});
  }
  for (const s of C.bnc) socket(f, s);
  const L = C.lamp;
  if (L) {
    const side = L.side === 'left' ? -1 : 1;
    if (L.below) label(f, L.label, L.x, L.y - 0.3, 0.12, {});
    else label(f, L.label, L.x + side * 0.26, L.y, 0.13, { align: side > 0 ? 'left' : 'right' });
    // the lamp's chrome bezel
    f.beginPath(); f.arc(L.x, L.y, 0.12, 0, Math.PI * 2);
    const cg = f.createLinearGradient(L.x - 0.12, L.y + 0.12, L.x + 0.12, L.y - 0.12);
    cg.addColorStop(0, '#d8dde2'); cg.addColorStop(1, '#4a5058');
    f.fillStyle = cg; f.fill();
  }
  if (C.spec) label(f, C.spec.text, C.spec.x, C.spec.y, 0.15, { align: C.spec.align ? 'right' : 'left', colour: PAINT.legendDim, weight: 500, track: 0.16 });
}

function screw(f, x, y) {
  const r = 0.075;
  f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2);
  const gr = f.createLinearGradient(x - r, y + r, x + r, y - r);
  gr.addColorStop(0, '#8d949b'); gr.addColorStop(1, '#2a2f34');
  f.fillStyle = gr; f.fill();
  f.lineWidth = 0.02; f.strokeStyle = '#121416';
  f.beginPath(); f.moveTo(x - r * 0.7, y - r * 0.25); f.lineTo(x + r * 0.7, y + r * 0.25); f.stroke();
}

function ring(f, kb) {
  const { x, y, r } = kb;
  f.save();
  if (kb.kind === 'switch') {
    const n = kb.ring.length, a0 = 225, span = 270;
    const numbers = kb.numbers !== false;
    const ang = i => (a0 - span * i / (n - 1)) * Math.PI / 180;
    f.lineWidth = 0.016; f.strokeStyle = PAINT.legend;
    const lr = r + 0.13, tr = r + (kb.small ? 0.27 : 0.31);
    for (let i = 0; i < n; i++) {
      const a = ang(i);
      f.beginPath(); f.moveTo(x + Math.cos(a) * (r + 0.05), y + Math.sin(a) * (r + 0.05)); f.lineTo(x + Math.cos(a) * lr, y + Math.sin(a) * lr); f.stroke();
      if (numbers) label(f, kb.ring[i], x + Math.cos(a) * tr, y + Math.sin(a) * tr, kb.small ? 0.1 : 0.115, { track: 0.02, weight: 500 });
    }
    // the unit sectors: a printed bracket outside the numbers, the unit in a gap at its middle
    if (kb.units && numbers) {
      const split = kb.ring.findIndex((v, i) => i > 0 && parseFloat(v) > parseFloat(kb.ring[i - 1]) && kb.ring[i - 1] !== 'X-Y');
      const br = r + 0.5, ur = r + 0.5;
      f.lineWidth = 0.016; f.strokeStyle = 'rgba(227,224,214,0.6)';
      const sector = (i0, i1, unit) => {
        const A = ang(i0) + 0.06, B = ang(i1) - 0.06, M = (A + B) / 2;
        const gap = 0.17 / br;
        f.beginPath(); f.arc(x, y, br, A, M + gap, true); f.stroke();
        f.beginPath(); f.arc(x, y, br, M - gap, B, true); f.stroke();
        label(f, unit, x + Math.cos(M) * ur, y + Math.sin(M) * ur, 0.105, { weight: 700, colour: PAINT.legendDim, track: 0.04 });
      };
      if (split > 0) { sector(kb.ring[0] === 'X-Y' ? 1 : 0, split - 1, kb.units[0]); sector(split, n - 1, kb.units[1]); }
    }
    label(f, kb.label, x, y - r - (numbers ? 0.72 : 0.3), kb.small ? 0.11 : 0.14, { weight: 700 });
  } else {
    // a pot: eleven dots round it
    for (let i = 0; i < 11; i++) {
      const a = (225 - 270 * i / 10) * Math.PI / 180;
      f.beginPath(); f.arc(x + Math.cos(a) * (r + 0.09), y + Math.sin(a) * (r + 0.09), i % 5 === 0 ? 0.018 : 0.011, 0, Math.PI * 2);
      f.fillStyle = PAINT.legend; f.fill();
    }
    if (kb.side === 'right') label(f, kb.label, x + r + 0.2, y, 0.12, { align: 'left' });
    else label(f, kb.label, x, y - r - 0.24, 0.12, {});
  }
  f.restore();
}

function socket(f, s) {
  const { x, y } = s;
  if (s.label) label(f, s.label, x, y + 0.52, 0.13, { weight: 700 });
  // the hex nut and the shell
  f.save();
  f.beginPath();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; f[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.34); }
  f.closePath();
  const ng = f.createLinearGradient(x - 0.34, y + 0.34, x + 0.34, y - 0.34);
  ng.addColorStop(0, '#c9ced3'); ng.addColorStop(0.5, '#7e858c'); ng.addColorStop(1, '#3b4147');
  f.fillStyle = ng; f.fill();
  // the plug: a knurled sleeve
  f.shadowColor = 'rgba(0,0,0,0.5)'; f.shadowBlur = 8; f.shadowOffsetX = 3; f.shadowOffsetY = 4;
  f.beginPath(); f.arc(x, y, 0.25, 0, Math.PI * 2);
  const sg = f.createRadialGradient(x - 0.08, y + 0.08, 0.02, x, y, 0.25);
  sg.addColorStop(0, '#e2e6ea'); sg.addColorStop(0.6, '#8a9198'); sg.addColorStop(1, '#3d4349');
  f.fillStyle = sg; f.fill();
  f.restore();
  f.lineWidth = 0.008; f.strokeStyle = 'rgba(30,34,38,0.6)';
  for (let i = 0; i < 28; i++) { const a = i * Math.PI * 2 / 28; f.beginPath(); f.moveTo(x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17); f.lineTo(x + Math.cos(a) * 0.245, y + Math.sin(a) * 0.245); f.stroke(); }
  // the cable leaves the plug's back towards the bench
  if (s.cable) {
    const c = s.cable;
    f.save();
    f.lineCap = 'round';
    f.shadowColor = 'rgba(0,0,0,0.55)'; f.shadowBlur = 12; f.shadowOffsetX = 5; f.shadowOffsetY = 7;
    f.strokeStyle = '#0d0f11'; f.lineWidth = 0.2;
    f.beginPath(); f.moveTo(c[0][0], c[0][1]); f.bezierCurveTo(c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1]); f.stroke();
    f.restore();
    f.strokeStyle = 'rgba(255,240,220,0.14)'; f.lineWidth = 0.035;
    f.beginPath(); f.moveTo(c[0][0] - 0.05, c[0][1] + 0.02); f.bezierCurveTo(c[1][0] - 0.06, c[1][1], c[2][0] - 0.04, c[2][1] + 0.05, c[3][0] - 0.04, c[3][1] + 0.06); f.stroke();
    // the boot
    f.beginPath(); f.arc(x, y, 0.13, 0, Math.PI * 2); f.fillStyle = '#16181b'; f.fill();
  }
}

/** A knob, turned to `v` (a switch: index; a pot: 0…1), with its skirt, knurl, cap and pointer. */
function knob(g, S, kb, v, k, cx, cy) {
  const { x, y, r } = kb;
  const h = kb.kind === 'switch' ? 0.2 : 0.14;
  // the cap is nearer the lens than the panel: its own projection, expressed in panel space
  const [bx, by] = S.toPx(x, y, PANEL), [tx, ty] = S.toPx(x, y, PANEL - h);
  const kt = S.scale(PANEL - h) / k;
  const dx = (tx - bx) / k, dy = -(ty - by) / k;
  const a = kb.kind === 'switch'
    ? (225 - 270 * v / (kb.ring.length - 1)) * Math.PI / 180
    : (225 - 270 * v) * Math.PI / 180;
  g.save();
  // the shadow on the panel, down-right, soft
  for (let i = 3; i >= 1; i--) {
    g.beginPath(); g.arc(x + 0.06 * i + 0.04, y - 0.08 * i - 0.04, r * (1 + 0.06 * i), 0, Math.PI * 2);
    g.fillStyle = `rgba(0,0,0,${0.16})`; g.fill();
  }
  // the skirt: the hull between the base circle and the cap's circle
  const rt = r * kt;
  g.beginPath(); g.arc(x, y, r * 1.04, 0, Math.PI * 2); g.fillStyle = '#0a0b0d'; g.fill();
  g.beginPath(); g.arc(x + dx * 0.5, y + dy * 0.5, (r * 1.04 + rt) / 2, 0, Math.PI * 2); g.fillStyle = '#0d0e10'; g.fill();
  // the knurled body
  const ux = x + dx, uy = y + dy;
  const body = g.createLinearGradient(ux - rt, uy + rt, ux + rt, uy - rt);
  body.addColorStop(0, PAINT.knobHi); body.addColorStop(0.5, PAINT.knob); body.addColorStop(1, '#08090a');
  g.beginPath(); g.arc(ux, uy, rt, 0, Math.PI * 2); g.fillStyle = body; g.fill();
  const ridges = kb.kind === 'switch' ? 36 : 24;
  g.lineWidth = rt * 0.05;
  for (let i = 0; i < ridges; i++) {
    const t = a + i * Math.PI * 2 / ridges;
    const lit = 0.5 + 0.5 * Math.cos(t - 2.4);
    g.strokeStyle = `rgba(255,245,230,${0.04 + lit * 0.12})`;
    g.beginPath(); g.moveTo(ux + Math.cos(t) * rt * 0.86, uy + Math.sin(t) * rt * 0.86); g.lineTo(ux + Math.cos(t) * rt * 0.99, uy + Math.sin(t) * rt * 0.99); g.stroke();
  }
  // the cap: brushed aluminium (switches) or black with a white line (pots)
  const cr = rt * (kb.kind === 'switch' ? 0.72 : 0.8);
  if (kb.kind === 'switch') {
    const cap = g.createConicGradient(-a, ux, uy);
    cap.addColorStop(0, '#c9ced3'); cap.addColorStop(0.15, '#8d949a'); cap.addColorStop(0.3, '#d9dde1'); cap.addColorStop(0.5, '#7d848b');
    cap.addColorStop(0.65, '#c4c9ce'); cap.addColorStop(0.82, '#8a9197'); cap.addColorStop(1, '#c9ced3');
    g.beginPath(); g.arc(ux, uy, cr, 0, Math.PI * 2); g.fillStyle = cap; g.fill();
    g.lineWidth = rt * 0.04; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    // the pointer: a black line across the cap
    g.lineWidth = rt * 0.1; g.lineCap = 'round'; g.strokeStyle = '#121416';
    g.beginPath(); g.moveTo(ux + Math.cos(a) * cr * 0.95, uy + Math.sin(a) * cr * 0.95); g.lineTo(ux + Math.cos(a) * cr * 0.25, uy + Math.sin(a) * cr * 0.25); g.stroke();
    // and a white index on the skirt
    g.lineWidth = rt * 0.07; g.strokeStyle = PAINT.pointer;
    g.beginPath(); g.moveTo(ux + Math.cos(a) * rt * 1.0, uy + Math.sin(a) * rt * 1.0); g.lineTo(ux + Math.cos(a) * rt * 0.84, uy + Math.sin(a) * rt * 0.84); g.stroke();
  } else {
    const cap = g.createRadialGradient(ux - cr * 0.35, uy + cr * 0.35, cr * 0.1, ux, uy, cr);
    cap.addColorStop(0, '#3b4047'); cap.addColorStop(1, '#101215');
    g.beginPath(); g.arc(ux, uy, cr, 0, Math.PI * 2); g.fillStyle = cap; g.fill();
    g.lineWidth = rt * 0.16; g.lineCap = 'round'; g.strokeStyle = PAINT.pointer;
    g.beginPath(); g.moveTo(ux + Math.cos(a) * cr * 0.9, uy + Math.sin(a) * cr * 0.9); g.lineTo(ux + Math.cos(a) * cr * 0.3, uy + Math.sin(a) * cr * 0.3); g.stroke();
  }
  g.restore();
}

function button(g, b, on, power) {
  const w = b.small ? 0.42 : 0.5, h = b.small ? 0.24 : 0.28;
  const x0 = b.x - w / 2, y0 = b.y - h / 2;
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  rrect(g, x0 + 0.04, y0 - 0.05, x0 + w + 0.04, y0 + h - 0.05, 0.05); g.fill();
  const gr = g.createLinearGradient(x0, y0 + h, x0, y0);
  gr.addColorStop(0, on ? '#9ea4a9' : '#c3c8cc'); gr.addColorStop(1, on ? '#7b8187' : '#8c9298');
  g.fillStyle = gr;
  const press = on ? 0.012 : 0;
  rrect(g, x0 + press, y0 - press, x0 + w + press, y0 + h - press, 0.05); g.fill();
  g.lineWidth = 0.012; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.stroke();
  // a small lamp above it
  const lx = b.side ? x0 - 0.13 : b.x, ly = b.side ? b.y : y0 + h + 0.13;
  g.beginPath(); g.arc(lx, ly, 0.045, 0, Math.PI * 2);
  g.fillStyle = on && power > 0 ? PAINT.led : '#26302a'; g.fill();
  if (on && power > 0) {
    const glow = g.createRadialGradient(lx, ly, 0, lx, ly, 0.22);
    glow.addColorStop(0, 'rgba(125,255,158,0.45)'); glow.addColorStop(1, 'rgba(125,255,158,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = glow; g.fillRect(lx - 0.22, ly - 0.22, 0.44, 0.44);
  }
  g.restore();
}

function lamp(g, L, power) {
  if (!L) return;
  const { x, y } = L;
  g.save();
  const on = Math.max(0, Math.min(1, power));
  const jewel = g.createRadialGradient(x - 0.03, y + 0.03, 0.005, x, y, 0.085);
  jewel.addColorStop(0, on ? '#fff2cc' : '#5a4a33'); jewel.addColorStop(0.5, on ? '#ffb347' : '#3c3022'); jewel.addColorStop(1, on ? '#b35a12' : '#1d1712');
  g.beginPath(); g.arc(x, y, 0.085, 0, Math.PI * 2); g.fillStyle = jewel; g.fill();
  if (on > 0) {
    const glow = g.createRadialGradient(x, y, 0, x, y, 0.5);
    glow.addColorStop(0, `rgba(255,179,71,${0.35 * on})`); glow.addColorStop(1, 'rgba(255,179,71,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = glow; g.fillRect(x - 0.5, y - 0.5, 1, 1);
  }
  g.restore();
}
