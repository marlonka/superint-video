// The hall round the line: a light wall of panels with a painted dado, steel columns, a pair of pipes
// over the line, high windows when the scene wants daylight, a wall clock that ticks the seconds, and
// the board that hangs over the line with the target and the actual count. All in world units except
// the board, which is drawn in frame pixels where the scene puts it.
import { clamp, TAU, fmt } from './kit.js';
import { C, LW, rr, ink, tone, block, bolt, seg, segWidth, text, measure, dial } from './draw.js';
import { GEO } from './line.js';

/**
 * The wall behind everything in the view. o: rows (count), cols (x of columns), dado (true), pipes
 * (true: over the first row), windows (false), lamps (0..1: how lit), t.
 */
export function drawHall(g, view, o = {}) {
  const { x0, y0, x1, y1 } = view, rows = o.rows || 1, RH = GEO.ROWH;
  g.fillStyle = C.wall; g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  // panel seams
  g.fillStyle = C.wallSeam;
  for (let y = Math.floor(y0 / 26) * 26 + 13; y < y1; y += 26) g.fillRect(x0, y, x1 - x0, .45);
  // the painted dado of each row: a cooler grey up to just under the machines' tops, a blue line on it
  if (o.dado !== false) for (let r = 0; r < rows; r++) {
    const top = r * RH - 34, bot = r * RH + GEO.BELT;
    g.fillStyle = C.dado; g.fillRect(x0, top, x1 - x0, bot - top);
    g.fillStyle = C.panel; g.fillRect(x0, top - 1.4, x1 - x0, 1.4);
  }
  // high windows with daylight
  if (o.windows) {
    const wy0 = o.windows.y0 ?? -GEO.TOP - 110, wy1 = o.windows.y1 ?? -GEO.TOP - 46;
    for (let x = Math.floor((x0 - 20) / 60) * 60 + 18; x < x1; x += 60) {
      rr(g, x, wy0, 36, wy1 - wy0, 1.2);
      const gr = g.createLinearGradient(0, wy0, 0, wy1); gr.addColorStop(0, '#bcdcf0'); gr.addColorStop(1, '#e6f2f8');
      g.fillStyle = gr; g.fill(); ink(g, LW.ink);
      g.fillStyle = '#ffffff55'; g.beginPath(); g.moveTo(x + 4, wy0); g.lineTo(x + 13, wy0); g.lineTo(x + 3, wy1); g.lineTo(x - 6 + 4, wy1); g.closePath();
      g.save(); g.beginPath(); g.rect(x, wy0, 36, wy1 - wy0); g.clip(); g.fill(); g.restore();
      for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 12, wy0); g.lineTo(x + i * 12, wy1); ink(g, LW.fine * 1.4); }
      g.beginPath(); g.moveTo(x, (wy0 + wy1) / 2); g.lineTo(x + 36, (wy0 + wy1) / 2); ink(g, LW.fine * 1.4);
      rr(g, x - 1.6, wy1, 39.2, 2, .5); g.fillStyle = C.bodyLight; g.fill(); ink(g, LW.fine);
    }
  }
  // the roof beam over the first row, and the columns that carry it, from the floor up
  const beam = -GEO.TOP - 30, bh = 7;
  for (const cx of o.cols || []) {
    const w = 7, top = beam + bh, bot = (rows - 1) * RH + GEO.BELT;
    if (cx < x0 - w || cx > x1 + w) continue;
    g.fillStyle = tone(C.steelLight, .25); g.fillRect(cx - w / 2, top, w, bot - top);
    g.fillStyle = tone(C.steelLight, -.04); g.fillRect(cx - w / 2 + 1.4, top, w - 2.8, bot - top);
    g.beginPath(); g.moveTo(cx - w / 2, top); g.lineTo(cx - w / 2, bot); g.moveTo(cx + w / 2, top); g.lineTo(cx + w / 2, bot); ink(g, LW.ink);
    g.beginPath(); g.moveTo(cx - w / 2 + 1.4, top); g.lineTo(cx - w / 2 + 1.4, bot); g.moveTo(cx + w / 2 - 1.4, top); g.lineTo(cx + w / 2 - 1.4, bot); ink(g, LW.fine * .6, tone(C.steelShade, .1));
    for (let r = 0; r < rows; r++) { const yb = r * RH + GEO.BELT; rr(g, cx - w / 2 - 1.6, yb - 2, w + 3.2, 2, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine); }
    // knee braces under the beam
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * w / 2, top + 9); g.lineTo(cx + s * (w / 2 + 9), top); ink(g, LW.ink * 1.6, C.ink); g.beginPath(); g.moveTo(cx + s * w / 2, top + 9); g.lineTo(cx + s * (w / 2 + 9), top); ink(g, LW.ink * .7, tone(C.steelLight, .1)); }
  }
  if (o.beam !== false && beam + bh > y0 - 2) {
    g.fillStyle = tone(C.steelLight, .2); g.fillRect(x0 - 2, beam, x1 - x0 + 4, bh);
    g.fillStyle = tone(C.steelLight, -.06); g.fillRect(x0 - 2, beam + 1.5, x1 - x0 + 4, bh - 3);
    g.beginPath(); g.moveTo(x0 - 2, beam); g.lineTo(x1 + 2, beam); g.moveTo(x0 - 2, beam + bh); g.lineTo(x1 + 2, beam + bh); ink(g, LW.ink);
    g.beginPath(); g.moveTo(x0 - 2, beam + 1.5); g.lineTo(x1 + 2, beam + 1.5); g.moveTo(x0 - 2, beam + bh - 1.5); g.lineTo(x1 + 2, beam + bh - 1.5); ink(g, LW.fine * .6, tone(C.steelShade, .1));
    for (let x = Math.floor(x0 / 24) * 24; x < x1; x += 24) bolt(g, x, beam + bh / 2, .55);
  }
  if (o.crane) drawCrane(g, o.crane, beam, view);
  // a water pipe over the first row
  if (o.pipes !== false) {
    const y = -GEO.TOP - 8, r = 1.8, col = C.panelLight;
    rr(g, x0 - 2, y - r, x1 - x0 + 4, r * 2, r); g.fillStyle = col; g.fill();
    g.fillStyle = tone(col, .35); g.fillRect(x0 - 2, y - r + .45, x1 - x0 + 4, r * .45);
    g.beginPath(); g.moveTo(x0 - 2, y - r); g.lineTo(x1 + 2, y - r); g.moveTo(x0 - 2, y + r); g.lineTo(x1 + 2, y + r); ink(g, LW.ink * .9);
    for (let x = Math.floor(x0 / 54) * 54 + 27; x < x1; x += 54) { rr(g, x - 1.1, y - r - .8, 2.2, r * 2 + 1.6, .5); g.fillStyle = tone(col, -.15); g.fill(); ink(g, LW.fine); }
  }
}

/** A wall clock; its second hand jumps each second with a small settle. */
export function drawClock(g, x, y, r, t, start = 9 * 3600 + 41 * 60 + 12) {
  const now = start + t, sec = Math.floor(now), frac = now - sec;
  const settle = frac < .12 ? Math.sin(frac / .12 * Math.PI) * .05 : 0;
  rr(g, x - .8, y - r - 5, 1.6, 5, .4); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine);
  g.beginPath(); g.arc(x, y, r + 1.2, 0, TAU); g.fillStyle = C.ink; g.fill();
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = C.paper; g.fill();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, big = i % 5 === 0, r0 = r * (big ? .78 : .87);
    g.beginPath(); g.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0); g.lineTo(x + Math.sin(a) * r * .94, y - Math.cos(a) * r * .94); ink(g, big ? r * .07 : r * .025);
  }
  const h = (now / 3600) % 12, m = (now / 60) % 60, s = sec % 60 + settle;
  const hand = (a, len, w, col = C.ink, back = .12) => { g.beginPath(); g.moveTo(x - Math.sin(a) * r * back, y + Math.cos(a) * r * back); g.lineTo(x + Math.sin(a) * len, y - Math.cos(a) * len); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.stroke(); };
  hand(h / 12 * TAU, r * .5, r * .11);
  hand(m / 60 * TAU, r * .74, r * .075);
  hand(s / 60 * TAU, r * .8, r * .035, C.stop, .22);
  g.beginPath(); g.arc(x, y, r * .07, 0, TAU); g.fillStyle = C.stop; g.fill();
}

/** A board's height for its width, layout and number of rows, as drawBoard draws it. */
export function boardHeight(w, layout = 'stack', n = 3) {
  const row = layout === 'row', pad = row ? w * .035 : w * .06, headH = row ? w * .065 : w * .13, rowH = row ? w * .2 : w * .17;
  return row ? headH + rowH + pad * .4 : headH + pad * 1.2 + n * rowH + pad * .6;
}

/**
 * Where a board goes in a tall frame: under the type (whose bottom is at `below`), clear of the roof
 * beam at `above`, centred and as wide as fits up to `max`; null when there is no room for it.
 */
export function tallBoard(width, height, u, below, above, max = 80 * u) {
  const y = Math.max(height * .168, below + 2.6 * u);
  const w = Math.min(max, (above - 1.4 * u - y) / boardHeight(1, 'row'));
  return w < 46 * u ? null : { x: width / 2 - w / 2, y, w };
}

/**
 * The board over the line (frame pixels): a dark panel with segment figures, hung on two chains
 * (mount 'chains', up out of the frame) or on wall brackets ('wall'). data: {head, rows: [{label,
 * value, color?, unit?}]}. Rows stacked (layout 'stack') or side by side ('row'). (x, y) top left,
 * w wide; returns its height.
 */
export function drawBoard(g, x, y, w, data, o = {}) {
  const row = o.layout === 'row', n = data.rows.length;
  const pad = row ? w * .035 : w * .06, headH = row ? w * .065 : w * .13;
  const rowH = row ? w * .2 : w * .17;
  const h = boardHeight(w, o.layout, n);
  const lw = Math.max(2, (row ? w * .55 : w) * .012), rad = (row ? w * .55 : w) * .045;
  if (o.mount === 'wall') for (const dx of [w * .2, w * .8]) {
    rr(g, x + dx - lw * 2.2, y - lw * 2.6, lw * 4.4, lw * 3.6, lw * .8); g.fillStyle = C.steel; g.fill(); g.lineWidth = lw * .8; g.strokeStyle = C.ink; g.stroke();
  } else if (o.mount !== 'none') for (const dx of [w * .18, w * .82]) {
    g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx, y - (o.chain ?? w)); g.lineWidth = lw * .9; g.strokeStyle = C.steelShade; g.setLineDash([lw * 1.6, lw * .9]); g.stroke(); g.setLineDash([]);
  }
  rr(g, x, y, w, h, rad); g.fillStyle = C.screen; g.fill();
  g.save(); rr(g, x, y, w, h, rad); g.clip();
  g.fillStyle = C.panel; g.fillRect(x, y, w, headH);
  g.fillStyle = '#ffffff10'; g.fillRect(x, y + headH, w, h * .3);
  g.restore();
  rr(g, x, y, w, h, rad); g.lineWidth = lw * 1.4; g.strokeStyle = C.ink; g.stroke();
  g.beginPath(); g.moveTo(x, y + headH); g.lineTo(x + w, y + headH); g.lineWidth = lw; g.stroke();
  const hs = headH * .46;
  const spaced = (sz, sp) => { try { g.letterSpacing = `${sz * sp}px`; } catch (e) { /* older canvases */ } };
  g.font = `900 ${hs}px 'Nunito', sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#fff';
  spaced(hs, .14); g.fillText(String(data.head || '').toUpperCase(), x + pad, y + headH * .53); spaced(hs, 0);
  const on = o.live == null ? 1 : o.live;
  g.beginPath(); g.arc(x + w - pad - hs * .3, y + headH * .5, hs * .32, 0, TAU); g.fillStyle = on > .5 ? '#7dffa8' : '#2b4a36'; g.fill();
  // side by side: one figure size for every cell, the largest at which each figure and its unit fit
  const cw = (w - pad * 2) / n, rls = rowH * .17;
  const rowDh = row ? Math.min(rowH * .46, ...data.rows.map(r => {
    const room = cw - pad * 1.2 - (r.unit ? measure(g, r.unit, rls * 1.1, { weight: 800 }) + rls * .5 : 0);
    return room / Math.max(1e-6, segWidth(String(r.value), 1));
  })) : 0;
  // stacked: one figure size for every row, the largest that leaves room for the labels and units
  const sls = rowH * .3;
  const stackDh = row ? 0 : Math.min(rowH * .62, ...data.rows.map(r => {
    const label = measure(g, String(r.label).toUpperCase(), sls, { weight: 900, track: .12 }) + sls * 1.2;
    const room = w - pad * 2 - label - (r.unit ? measure(g, r.unit, sls, { weight: 800 }) + sls * .5 : 0);
    return room / Math.max(1e-6, segWidth(String(r.value), 1));
  }));
  data.rows.forEach((r, i) => {
    const val = String(r.value);
    if (row) {
      // the label over the figure, cells parted by thin rules
      const cx = x + pad + i * cw, dh = rowDh, fy = y + headH + rowH * .36 + (rowH * .46 - dh) / 2;
      g.font = `900 ${rls}px 'Nunito', sans-serif`; g.fillStyle = '#9fb3bd'; g.textAlign = 'left';
      spaced(rls, .12); g.fillText(String(r.label).toUpperCase(), cx + pad * .6, y + headH + rowH * .2); spaced(rls, 0);
      seg(g, val, cx + pad * .6, fy, dh, { on: r.color || C.digit });
      if (r.unit) { g.font = `800 ${rls * 1.1}px 'Nunito', sans-serif`; g.fillStyle = '#9fb3bd'; g.textAlign = 'left'; g.fillText(r.unit, cx + pad * .6 + segWidth(val, dh) + rls * .1, fy + dh * .82); }
      if (i) { g.fillStyle = '#ffffff1c'; g.fillRect(cx - 1, y + headH + rowH * .1, Math.max(1, lw * .5), rowH * .78); }
      return;
    }
    const ry = y + headH + pad * .9 + i * rowH, ls = rowH * .3;
    g.font = `900 ${ls}px 'Nunito', sans-serif`; g.fillStyle = '#9fb3bd'; g.textAlign = 'left';
    spaced(ls, .12); g.fillText(String(r.label).toUpperCase(), x + pad, ry + rowH * .46); spaced(ls, 0);
    const dh = stackDh;
    const unitW = r.unit ? measure(g, r.unit, ls, { weight: 800 }) + ls * .5 : 0;
    const vw = segWidth(val, dh);
    seg(g, val, x + w - pad - unitW - vw, ry + rowH * .46 - dh / 2, dh, { on: r.color || C.digit });
    if (r.unit) { g.font = `800 ${ls}px 'Nunito', sans-serif`; g.fillStyle = '#9fb3bd'; g.textAlign = 'right'; g.fillText(r.unit, x + w - pad, ry + rowH * .5); }
    if (i < n - 1) { g.fillStyle = '#ffffff14'; g.fillRect(x + pad, ry + rowH - 1, w - pad * 2, Math.max(1, lw * .4)); }
  });
  return h;
}

/** Numbers for the board, in the page's locale. */
export const boardNum = (v, d = 0) => fmt(v, d);
export { clamp, block, bolt, text, dial };

/**
 * An empty board for a scene to fill (frame pixels): dark face, blue head strip of headH, the live
 * lamp, chains up out of the frame or wall brackets. Returns nothing; the scene draws inside.
 */
export function drawPanel(g, x, y, w, h, headH, o = {}) {
  const lw = Math.max(2, Math.min(w, 900) * .007), rad = Math.min(w, h) * .06;
  if (o.mount === 'wall') for (const dx of [w * .2, w * .8]) {
    rr(g, x + dx - lw * 3, y - lw * 3.4, lw * 6, lw * 4.4, lw); g.fillStyle = C.steel; g.fill(); g.lineWidth = lw; g.strokeStyle = C.ink; g.stroke();
  } else if (o.mount !== 'none') for (const dx of [w * .14, w * .86]) {
    g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx, y - (o.chain ?? y + 10)); g.lineWidth = lw * 1.3; g.strokeStyle = C.steelShade; g.setLineDash([lw * 2.4, lw * 1.3]); g.stroke(); g.setLineDash([]);
  }
  rr(g, x, y, w, h, rad); g.fillStyle = C.screen; g.fill();
  g.save(); rr(g, x, y, w, h, rad); g.clip();
  g.fillStyle = C.panel; g.fillRect(x, y, w, headH);
  g.fillStyle = '#ffffff0c'; g.beginPath(); g.moveTo(x, y + headH); g.lineTo(x + w * .42, y + headH); g.lineTo(x + w * .3, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
  g.restore();
  rr(g, x, y, w, h, rad); g.lineWidth = lw * 2; g.strokeStyle = C.ink; g.stroke();
  g.beginPath(); g.moveTo(x, y + headH); g.lineTo(x + w, y + headH); g.lineWidth = lw * 1.4; g.stroke();
  const on = o.live == null ? 1 : o.live, r = headH * .16;
  g.beginPath(); g.arc(x + w - headH * .5, y + headH * .5, r, 0, TAU); g.fillStyle = on > .5 ? '#7dffa8' : '#2b4a36'; g.fill();
  if (on > .5) { g.beginPath(); g.arc(x + w - headH * .5, y + headH * .5, r * 2.2, 0, TAU); g.fillStyle = '#7dffa833'; g.fill(); }
}

/**
 * A crane on the roof beam: its yellow end truck rolls along the beam, the hoist hangs on two ropes
 * and carries a load (a pallet of boxes) that sways a little. c: {x, drop (rope length), sway, t}.
 */
export function drawCrane(g, c, beam, view) {
  beam = c.y ?? beam;
  if (c.y != null && view) {
    // its own runway: a deep steel girder across the hall
    g.fillStyle = tone(C.steelLight, .15); g.fillRect(view.x0 - 2, beam, view.x1 - view.x0 + 4, 9);
    g.fillStyle = tone(C.steelLight, -.08); g.fillRect(view.x0 - 2, beam + 2, view.x1 - view.x0 + 4, 5);
    g.beginPath(); g.moveTo(view.x0 - 2, beam); g.lineTo(view.x1 + 2, beam); g.moveTo(view.x0 - 2, beam + 9); g.lineTo(view.x1 + 2, beam + 9); ink(g, LW.ink);
    for (let x = Math.floor(view.x0 / 30) * 30; x < view.x1; x += 30) bolt(g, x, beam + 4.5, .6);
  }
  const x = c.x, top = beam - 1, drop = c.drop ?? 60, a = (c.sway ?? 0);
  // the end truck on the beam, its wheels
  block(g, x - 16, top - 10, 32, 10, { fill: C.move, r: 1.6, shade: C.moveShade, light: C.moveLight });
  for (const dx of [-10, 10]) { g.beginPath(); g.arc(x + dx, top + .2, 2.6, 0, TAU); g.fillStyle = C.steelShade; g.fill(); ink(g, LW.fine); }
  g.save(); g.beginPath(); g.rect(x - 16, top - 10, 32, 3); g.clip(); g.fillStyle = C.ink;
  for (let u = x - 20; u < x + 18; u += 4) { g.beginPath(); g.moveTo(u, top - 7); g.lineTo(u + 2, top - 7); g.lineTo(u + 5, top - 10); g.lineTo(u + 3, top - 10); g.closePath(); g.fill(); }
  g.restore(); rr(g, x - 16, top - 10, 32, 10, 1.6); ink(g);
  // the hoist under the beam, the ropes, the hook block and the load
  const hy = beam + (c.y != null ? 12 : 8);
  block(g, x - 7, hy - 1, 14, 7, { fill: C.panel, r: 1.4 });
  const bx = x + Math.sin(a) * drop, by = hy + 6 + Math.cos(a) * drop;
  for (const dx of [-2.2, 2.2]) { g.beginPath(); g.moveTo(x + dx, hy + 6); g.lineTo(bx + dx, by); ink(g, LW.fine * 1.1, C.ink); }
  block(g, bx - 4, by, 8, 5, { fill: C.move, r: 1.2, shade: C.moveShade, light: C.moveLight });
  g.beginPath(); g.arc(bx, by + 7.2, 1.8, -.2, Math.PI + .9); ink(g, LW.ink * 1.2, C.steelShade);
  // slings to a pallet with boxes
  const py = by + 22;
  for (const dx of [-13, 13]) { g.beginPath(); g.moveTo(bx, by + 8.6); g.lineTo(bx + dx, py - 11.6); ink(g, LW.fine, C.ink); }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const xx = bx - 12 + i * 8, yy = py - 4.2 - (j + 1) * 6.2;
    block(g, xx - 4, yy, 8, 6.2, { fill: j ? C.cardLight : C.card, r: .7, top: .8, foot: .9, lw: LW.fine * 1.2 });
    g.fillStyle = c.accent || '#6c3fe0'; g.fillRect(xx - .9, yy + .2, 1.8, 2.4);
  }
  block(g, bx - 14, py - 4.2, 28, 4.2, { fill: '#c8a676', r: .5, top: .6, foot: .8, lw: LW.fine * 1.2 });
}
