// Collage pieces, drawn in code: pictures in greys with soft shading, light from the upper left.
// cutout() in paper.js prints each one in halftone and cuts it out. A piece is
//   {w, h, draw(ctx, w, h, look), halftone?: false, edge?: px}
// Draw opaque shapes only: whatever has alpha is paper, and the scissors follow its outline.
// A film draws its own pieces the same way; these are the tested ones to start from.

const g = v => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };
/** A linear gradient of greys: lin(ctx, x0, y0, x1, y1, [0, .8], [1, .3]). */
export function lin(ctx, x0, y0, x1, y1, ...stops) {
  const gr = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, v] of stops) gr.addColorStop(p, g(v));
  return gr;
}
/** A radial gradient of greys around (x, y). */
export function rad(ctx, x, y, r0, r1, ...stops) {
  const gr = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [p, v] of stops) gr.addColorStop(p, g(v));
  return gr;
}
/** A filled polygon. */
export function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
const rect = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };
const line = (ctx, pts, v, w = 2) => { ctx.strokeStyle = g(v); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
export { g as grey };

// ---------------------------------------------------------------- ships

export const sailingShip = {
  w: 300, h: 290,
  draw(ctx) {
    const sail = (x, y, w, h, belly) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w / 2, y + 6, x + w, y);
      ctx.quadraticCurveTo(x + w + belly, y + h / 2, x + w, y + h);
      ctx.quadraticCurveTo(x + w / 2, y + h - 9, x, y + h);
      ctx.quadraticCurveTo(x + belly * .7, y + h / 2, x, y);
      ctx.fillStyle = lin(ctx, x, y, x + w + belly, y + h, [0, .97], [.55, .86], [1, .6]);
      ctx.fill();
      // Seams of the cloth.
      for (let i = 1; i < 4; i++) line(ctx, [[x + (w * i) / 4 + belly * .5, y + 5], [x + (w * i) / 4 + belly * .8, y + h - 8]], .62, 1);
    };
    // Masts and yards behind the sails.
    for (const [x, top] of [[78, 44], [150, 14], [222, 50]]) rect(ctx, x - 3, top, 6, 222 - top, lin(ctx, x - 3, 0, x + 3, 0, [0, .5], [1, .18]));
    for (const [x, y, w] of [[78, 60, 76], [78, 130, 92], [150, 30, 84], [150, 96, 100], [150, 164, 112], [222, 66, 70], [222, 132, 84]]) rect(ctx, x - w / 2, y - 2, w, 4, g(.22));
    // Rigging.
    for (const [a, b] of [[[150, 16], [20, 206]], [[150, 16], [282, 200]], [[78, 46], [20, 206]], [[222, 52], [282, 200]]]) line(ctx, [a, b], .25, 1.2);
    // Jib.
    ctx.beginPath(); ctx.moveTo(70, 52); ctx.quadraticCurveTo(52, 140, 14, 204); ctx.lineTo(68, 196); ctx.closePath();
    ctx.fillStyle = lin(ctx, 14, 60, 74, 200, [0, .95], [1, .66]); ctx.fill();
    sail(44, 62, 68, 62, 9); sail(36, 132, 84, 60, 10);
    sail(112, 32, 76, 58, 10); sail(104, 98, 92, 60, 11); sail(98, 166, 104, 46, 11);
    sail(190, 68, 62, 58, 8); sail(184, 134, 76, 56, 9);
    // Pennant.
    poly(ctx, [[150, 14], [150, 2], [186, 6], [170, 10], [184, 16]], g(.2));
    // Hull.
    ctx.beginPath();
    ctx.moveTo(8, 204); ctx.lineTo(60, 214); ctx.lineTo(236, 214); ctx.lineTo(292, 190);
    ctx.quadraticCurveTo(288, 250, 244, 276); ctx.lineTo(66, 276); ctx.quadraticCurveTo(26, 258, 8, 204);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 196, 0, 280, [0, .42], [.3, .2], [1, .07]); ctx.fill();
    line(ctx, [[10, 206], [60, 216], [236, 216], [290, 193]], .78, 3);
    line(ctx, [[20, 228], [62, 236], [238, 236], [284, 216]], .5, 1.6);
    for (let i = 0; i < 9; i++) rect(ctx, 76 + i * 18, 242, 8, 8, g(.72));
    // Bowsprit.
    line(ctx, [[14, 206], [-2, 196]], .2, 4);
  },
};

export const cargoShip = {
  w: 380, h: 178,
  draw(ctx) {
    // Containers, stacked in three rows.
    const shades = [.82, .55, .68, .36, .9, .48, .74, .6, .42];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) {
      const x = 44 + i * 26 + row * 6, y = 92 - row * 22, v = shades[(i * 3 + row * 5) % shades.length];
      rect(ctx, x, y, 25, 21, lin(ctx, x, y, x, y + 21, [0, v + .08], [1, v - .1]));
      for (let k = 1; k < 5; k++) line(ctx, [[x + k * 5, y + 2], [x + k * 5, y + 19]], v - .16, 1);
    }
    // Bridge and funnel at the stern.
    rect(ctx, 292, 40, 46, 74, lin(ctx, 292, 0, 338, 0, [0, .98], [1, .72]));
    rect(ctx, 286, 34, 58, 9, g(.9));
    for (let r = 0; r < 3; r++) rect(ctx, 297, 50 + r * 17, 36, 6, g(.14));
    rect(ctx, 306, 8, 20, 28, lin(ctx, 306, 0, 326, 0, [0, .4], [1, .12]));
    rect(ctx, 306, 14, 20, 6, g(.88));
    line(ctx, [[274, 114], [274, 22]], .2, 2.4);
    // Hull.
    ctx.beginPath();
    ctx.moveTo(2, 108); ctx.lineTo(366, 108); ctx.lineTo(378, 114); ctx.lineTo(362, 172); ctx.lineTo(40, 172);
    ctx.quadraticCurveTo(14, 150, 2, 108); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 108, 0, 172, [0, .34], [.5, .16], [1, .06]); ctx.fill();
    rect(ctx, 6, 108, 364, 5, g(.86));
    ctx.beginPath(); ctx.moveTo(26, 150); ctx.lineTo(367, 150); ctx.lineTo(362, 172); ctx.lineTo(40, 172); ctx.quadraticCurveTo(30, 163, 26, 150); ctx.closePath();
    ctx.fillStyle = g(.5); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(60 + i * 12, 128, 2.6, 0, 7); ctx.fillStyle = g(.8); ctx.fill(); }
  },
};

// ---------------------------------------------------------------- things that fly and stand

export const plane = {
  w: 360, h: 150,
  draw(ctx) {
    // Far wing and tailplane.
    poly(ctx, [[176, 70], [236, 22], [254, 22], [222, 72]], g(.42));
    poly(ctx, [[300, 62], [334, 38], [346, 38], [326, 64]], g(.42));
    // Tail fin.
    ctx.beginPath(); ctx.moveTo(292, 62); ctx.lineTo(326, 4); ctx.lineTo(350, 4); ctx.lineTo(338, 66); ctx.closePath();
    ctx.fillStyle = lin(ctx, 292, 4, 350, 66, [0, .9], [1, .5]); ctx.fill();
    // Fuselage.
    ctx.beginPath();
    ctx.moveTo(6, 84); ctx.quadraticCurveTo(22, 58, 72, 54); ctx.lineTo(300, 54); ctx.quadraticCurveTo(340, 58, 356, 70);
    ctx.quadraticCurveTo(330, 96, 280, 100); ctx.lineTo(60, 102); ctx.quadraticCurveTo(18, 100, 6, 84); ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 52, 0, 104, [0, 1], [.45, .9], [.75, .6], [1, .34]); ctx.fill();
    // Cockpit and windows.
    poly(ctx, [[30, 68], [52, 60], [58, 68], [36, 74]], g(.1));
    for (let i = 0; i < 22; i++) rect(ctx, 76 + i * 9.6, 68, 5, 6, g(.14));
    line(ctx, [[22, 84], [338, 80]], .62, 1.4);
    // Near wing and engine.
    ctx.beginPath(); ctx.moveTo(140, 86); ctx.lineTo(214, 84); ctx.lineTo(262, 142); ctx.lineTo(236, 144); ctx.closePath();
    ctx.fillStyle = lin(ctx, 140, 84, 262, 144, [0, .84], [1, .46]); ctx.fill();
    ctx.beginPath(); ctx.ellipse(176, 112, 24, 11, 0, 0, 7); ctx.fillStyle = lin(ctx, 0, 100, 0, 124, [0, .8], [1, .28]); ctx.fill();
    ctx.beginPath(); ctx.ellipse(154, 112, 5, 10, 0, 0, 7); ctx.fillStyle = g(.08); ctx.fill();
    poly(ctx, [[300, 76], [344, 86], [350, 92], [306, 88]], g(.5));
  },
};

export const crate = {
  w: 210, h: 196,
  draw(ctx) {
    // Top, front and side of a wooden chest, seen from above left.
    poly(ctx, [[14, 50], [60, 8], [200, 8], [156, 50]], lin(ctx, 14, 8, 200, 50, [0, .96], [1, .78]));
    poly(ctx, [[156, 50], [200, 8], [200, 150], [156, 190]], lin(ctx, 156, 0, 200, 0, [0, .34], [1, .2]));
    rect(ctx, 14, 50, 142, 140, lin(ctx, 14, 50, 156, 190, [0, .74], [1, .5]));
    // Planks.
    for (let i = 1; i < 5; i++) line(ctx, [[14, 50 + i * 28], [156, 50 + i * 28]], .32, 1.6);
    for (let i = 1; i < 5; i++) line(ctx, [[156, 50 + i * 28], [200, 8 + i * 28.4]], .1, 1.4);
    for (let i = 1; i < 4; i++) line(ctx, [[14 + i * 11.5, 50 - i * 10.5], [156 + i * 11, 50 - i * 10.5]], .6, 1.2);
    // Battens and nails.
    rect(ctx, 14, 50, 16, 140, lin(ctx, 14, 0, 30, 0, [0, .88], [1, .7]));
    rect(ctx, 140, 50, 16, 140, lin(ctx, 140, 0, 156, 0, [0, .8], [1, .6]));
    for (const x of [22, 148]) for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x, 64 + i * 28, 2.4, 0, 7); ctx.fillStyle = g(.18); ctx.fill(); }
    // A stencilled band.
    rect(ctx, 44, 100, 84, 36, g(.16));
    rect(ctx, 50, 106, 72, 24, g(.66));
    for (let i = 0; i < 3; i++) rect(ctx, 58 + i * 22, 112, 12, 12, g(.16));
  },
};

export const hall = {
  w: 310, h: 236,
  draw(ctx) {
    // Steps.
    for (let i = 0; i < 3; i++) rect(ctx, 6 + i * 8, 212 - i * 12, 298 - i * 16, 13, lin(ctx, 0, 212 - i * 12, 0, 225 - i * 12, [0, .95 - i * .03], [1, .6]));
    // The wall behind the columns, with a door.
    rect(ctx, 36, 84, 238, 104, lin(ctx, 36, 84, 274, 188, [0, .5], [1, .3]));
    rect(ctx, 134, 116, 42, 72, g(.08));
    // Columns.
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 43;
      rect(ctx, x, 92, 20, 96, lin(ctx, x, 0, x + 20, 0, [0, .98], [.4, .9], [1, .44]));
      for (let k = 1; k < 4; k++) line(ctx, [[x + k * 5, 96], [x + k * 5, 184]], .6, 1);
      rect(ctx, x - 4, 84, 28, 9, g(.9)); rect(ctx, x - 4, 184, 28, 6, g(.8));
    }
    // Entablature and pediment.
    rect(ctx, 26, 66, 258, 20, lin(ctx, 0, 66, 0, 86, [0, .96], [1, .7]));
    line(ctx, [[26, 76], [284, 76]], .5, 1.4);
    poly(ctx, [[18, 66], [155, 6], [292, 66]], lin(ctx, 18, 6, 292, 66, [0, .98], [1, .7]));
    poly(ctx, [[52, 58], [155, 20], [258, 58]], lin(ctx, 52, 20, 258, 58, [0, .62], [1, .38]));
    ctx.beginPath(); ctx.arc(155, 44, 9, 0, 7); ctx.fillStyle = g(.9); ctx.fill();
  },
};

export const factory = {
  w: 330, h: 236,
  draw(ctx) {
    // Chimney.
    poly(ctx, [[250, 232], [258, 6], [286, 6], [296, 232]], lin(ctx, 250, 0, 296, 0, [0, .9], [.5, .66], [1, .3]));
    rect(ctx, 254, 6, 36, 10, g(.2)); rect(ctx, 256, 40, 32, 6, g(.3));
    // Shed with a saw-tooth roof.
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 58;
      poly(ctx, [[x, 110], [x + 58, 70], [x + 58, 110]], lin(ctx, x, 70, x + 58, 110, [0, .9], [1, .62]));
      poly(ctx, [[x, 110], [x, 76], [x + 14, 66], [x + 58, 70]], g(.2));
      for (let k = 0; k < 3; k++) rect(ctx, x + 2, 82 + k * 9, 9, 5, g(.86));
    }
    rect(ctx, 8, 110, 232, 122, lin(ctx, 8, 110, 240, 232, [0, .78], [1, .5]));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
      const x = 22 + i * 36, y = 126 + r * 44;
      rect(ctx, x, y, 24, 30, g(.14));
      line(ctx, [[x + 12, y], [x + 12, y + 30]], .6, 1.4); line(ctx, [[x, y + 15], [x + 24, y + 15]], .6, 1.4);
    }
    rect(ctx, 100, 196, 40, 36, g(.1));
    // A tank beside it.
    rect(ctx, 300, 150, 26, 82, lin(ctx, 300, 0, 326, 0, [0, .94], [.5, .7], [1, .36]));
    ctx.beginPath(); ctx.ellipse(313, 150, 13, 6, 0, 0, 7); ctx.fillStyle = g(.96); ctx.fill();
  },
};

export const skyline = {
  w: 300, h: 280,
  draw(ctx) {
    const tower = (x, top, w, v, cols, gap = 11) => {
      rect(ctx, x, top, w, 276 - top, lin(ctx, x, 0, x + w, 0, [0, v + .16], [.6, v], [1, v - .22]));
      const cw = (w - 8) / cols;
      for (let y = top + 10; y < 266; y += gap) for (let c = 0; c < cols; c++) rect(ctx, x + 5 + c * cw, y, cw - 3, gap - 5, g((c * 7 + y * 3) % 5 ? .16 : .92));
    };
    tower(4, 150, 50, .6, 4); tower(236, 120, 58, .5, 5); tower(96, 96, 46, .7, 4, 12);
    tower(52, 60, 52, .82, 4);
    // The tall one, stepped, with a spire.
    tower(140, 78, 70, .74, 6, 10);
    rect(ctx, 152, 50, 46, 30, lin(ctx, 152, 0, 198, 0, [0, .92], [1, .5]));
    rect(ctx, 162, 30, 26, 22, lin(ctx, 162, 0, 188, 0, [0, .9], [1, .46]));
    poly(ctx, [[170, 30], [175, 0], [180, 30]], g(.3));
    rect(ctx, 196, 168, 48, 108, lin(ctx, 196, 0, 244, 0, [0, .94], [1, .6]));
    for (let y = 178; y < 268; y += 12) for (let c = 0; c < 4; c++) rect(ctx, 201 + c * 10.5, y, 7, 7, g(.2));
    rect(ctx, 0, 268, 300, 10, g(.14));
  },
};

// ---------------------------------------------------------------- machines

export const chip = {
  w: 230, h: 230,
  draw(ctx) {
    // Pins on all four sides.
    for (let i = 0; i < 12; i++) {
      const p = 34 + i * 14.6;
      rect(ctx, p, 4, 7, 26, lin(ctx, 0, 4, 0, 30, [0, .98], [1, .6])); rect(ctx, p, 200, 7, 26, lin(ctx, 0, 200, 0, 226, [0, .7], [1, .4]));
      rect(ctx, 4, p, 26, 7, lin(ctx, 4, 0, 30, 0, [0, .98], [1, .6])); rect(ctx, 200, p, 26, 7, lin(ctx, 200, 0, 226, 0, [0, .7], [1, .4]));
    }
    // Package and lid.
    rect(ctx, 24, 24, 182, 182, lin(ctx, 24, 24, 206, 206, [0, .34], [1, .08]));
    rect(ctx, 28, 28, 174, 174, lin(ctx, 28, 28, 202, 202, [0, .22], [1, .12]));
    rect(ctx, 58, 58, 114, 114, lin(ctx, 58, 58, 172, 172, [0, 1], [.5, .8], [1, .52]));
    line(ctx, [[58, 58], [172, 58]], 1, 2);
    for (let i = 0; i < 4; i++) rect(ctx, 76, 80 + i * 20, 78 - (i % 2) * 22, 5, g(.34));
    ctx.beginPath(); ctx.arc(44, 44, 5, 0, 7); ctx.fillStyle = g(.72); ctx.fill();
  },
};

export const rack = {
  w: 176, h: 280,
  draw(ctx) {
    poly(ctx, [[140, 16], [170, 4], [170, 262], [140, 276]], lin(ctx, 140, 0, 170, 0, [0, .26], [1, .1]));
    poly(ctx, [[8, 16], [38, 4], [170, 4], [140, 16]], g(.86));
    rect(ctx, 8, 16, 132, 260, lin(ctx, 8, 16, 140, 276, [0, .5], [1, .28]));
    for (let i = 0; i < 11; i++) {
      const y = 24 + i * 22.6;
      rect(ctx, 16, y, 116, 18, lin(ctx, 0, y, 0, y + 18, [0, .22], [1, .1]));
      for (let k = 0; k < 9; k++) rect(ctx, 22 + k * 8, y + 5, 4, 8, g(.42));
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(104 + k * 9, y + 9, 2.4, 0, 7); ctx.fillStyle = g((i + k) % 3 ? .98 : .5); ctx.fill(); }
    }
  },
};

// ---------------------------------------------------------------- a figure that is no one

/** A stone bust in profile on a plinth: a person without a likeness. `crown` adds one. */
export const bust = (crown = false) => ({
  w: 220, h: 300,
  draw(ctx) {
    // Plinth.
    rect(ctx, 46, 250, 128, 46, lin(ctx, 46, 0, 174, 0, [0, .95], [.6, .74], [1, .4]));
    rect(ctx, 36, 240, 148, 14, lin(ctx, 36, 0, 184, 0, [0, 1], [1, .5]));
    // Shoulders in a draped cloth.
    ctx.beginPath();
    ctx.moveTo(40, 242); ctx.quadraticCurveTo(44, 190, 92, 176); ctx.lineTo(132, 172); ctx.quadraticCurveTo(178, 190, 182, 242); ctx.closePath();
    ctx.fillStyle = lin(ctx, 40, 172, 182, 242, [0, .96], [.5, .78], [1, .42]); ctx.fill();
    for (const [a, b, c] of [[[70, 190], [96, 214], [100, 242]], [[128, 180], [132, 210], [150, 242]], [[98, 180], [116, 206], [124, 242]]]) { ctx.strokeStyle = g(.46); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); ctx.stroke(); }
    // Neck.
    poly(ctx, [[94, 150], [136, 146], [140, 184], [96, 186]], lin(ctx, 94, 0, 140, 0, [0, .9], [1, .5]));
    // Head in profile, looking left.
    ctx.beginPath();
    ctx.moveTo(84, 60);
    ctx.quadraticCurveTo(108, 24, 148, 40); ctx.quadraticCurveTo(178, 60, 170, 108); ctx.quadraticCurveTo(164, 142, 138, 160);
    ctx.lineTo(108, 164); ctx.quadraticCurveTo(88, 164, 84, 148); ctx.lineTo(80, 136); ctx.lineTo(86, 130); ctx.lineTo(78, 124); ctx.lineTo(84, 116);
    ctx.lineTo(64, 108); ctx.quadraticCurveTo(76, 92, 80, 80); ctx.quadraticCurveTo(78, 68, 84, 60);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 64, 30, 176, 164, [0, 1], [.5, .82], [1, .44]); ctx.fill();
    // Hair, eye, ear: only as much as stone shows.
    ctx.beginPath(); ctx.moveTo(84, 62); ctx.quadraticCurveTo(108, 20, 150, 38); ctx.quadraticCurveTo(184, 62, 170, 116); ctx.quadraticCurveTo(160, 84, 132, 78); ctx.quadraticCurveTo(108, 54, 84, 62); ctx.closePath();
    ctx.fillStyle = lin(ctx, 84, 24, 180, 116, [0, .7], [1, .3]); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = g(.24); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(96 + i * 13, 50 - i * 2); ctx.quadraticCurveTo(128 + i * 9, 50 + i * 4, 150 + i * 4, 80 + i * 6); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(140, 104, 9, 14, .2, 0, 7); ctx.fillStyle = lin(ctx, 130, 90, 150, 118, [0, .9], [1, .5]); ctx.fill();
    line(ctx, [[138, 96], [144, 104], [138, 112]], .34, 2);
    line(ctx, [[88, 92], [102, 90]], .26, 3); line(ctx, [[84, 82], [106, 80]], .4, 2.4);
    line(ctx, [[82, 140], [96, 142]], .34, 2.4);
    if (crown) {
      poly(ctx, [[82, 54], [78, 14], [100, 34], [118, 4], [136, 32], [160, 8], [162, 50], [122, 40]], lin(ctx, 78, 4, 162, 54, [0, 1], [.5, .86], [1, .5]));
      poly(ctx, [[82, 54], [122, 40], [162, 50], [162, 60], [122, 50], [84, 64]], g(.34));
      for (const [x, y] of [[100, 46], [122, 40], [144, 44]]) { ctx.beginPath(); ctx.arc(x, y + 6, 3.4, 0, 7); ctx.fillStyle = g(.96); ctx.fill(); }
    }
  },
});

// ---------------------------------------------------------------- documents: line art on cream paper, no halftone

/** A document: a title in small capitals, lines of writing, a signature and a seal. `title` is real text, keep it to one or two words. */
export const document_ = (title = '') => ({
  w: 214, h: 284, halftone: false, edge: 0,
  draw(ctx, w, h, look) {
    ctx.fillStyle = look.sheet;
    ctx.beginPath(); ctx.moveTo(3, 2); ctx.lineTo(w - 4, 4); ctx.lineTo(w - 2, h - 30); ctx.lineTo(w - 30, h - 3); ctx.lineTo(4, h - 5); ctx.closePath(); ctx.fill();
    // The turned corner.
    ctx.fillStyle = '#d9d3c5'; ctx.beginPath(); ctx.moveTo(w - 2, h - 30); ctx.lineTo(w - 30, h - 3); ctx.lineTo(w - 26, h - 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = look.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.strokeRect(14, 14, w - 28, h - 34);
    ctx.lineWidth = .8; ctx.strokeRect(18, 18, w - 36, h - 42);
    ctx.fillStyle = look.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (title) {
      let size = 25;
      ctx.letterSpacing = '2px';
      do { ctx.font = `900 ${size}px ${look.serif}`; size -= 1; } while (ctx.measureText(title.toUpperCase()).width > w - 52 && size > 9);
      ctx.fillText(title.toUpperCase(), w / 2 + 1, 56);
      ctx.letterSpacing = '0px';
    }
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(60, 68); ctx.lineTo(w - 60, 68); ctx.stroke();
    // Writing: thin lines of words.
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const y = 88 + i * 14;
      let x = 32;
      for (let k = 0; x < w - 40; k++) {
        const len = 10 + ((i * 7 + k * 13) % 5) * 7;
        if (i === 8 && x > w * .55) break;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(Math.min(x + len, w - 32), y); ctx.stroke();
        x += len + 6;
      }
    }
    // Signature and seal.
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(34, 242);
    ctx.bezierCurveTo(46, 216, 54, 258, 66, 232); ctx.bezierCurveTo(74, 218, 80, 252, 94, 234); ctx.bezierCurveTo(100, 228, 108, 240, 122, 236); ctx.stroke();
    ctx.fillStyle = look.ink; ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, r = 17 + (i % 2) * 3; ctx.lineTo(160 + Math.cos(a) * r, 232 + Math.sin(a) * r); }
    ctx.fill();
    ctx.strokeStyle = look.sheet; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(160, 232, 10, 0, 7); ctx.stroke();
  },
});
