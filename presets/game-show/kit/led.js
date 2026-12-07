// LED light, drawn in code: dot-matrix figures (a 5 × 7 grid of LEDs, the unlit ones faintly
// visible), marquee bulbs with a hot core and a halo, and the pixel grid of an LED wall.
// Pure functions of their arguments.

const G = {
  '0': [' ### ', '#   #', '#  ##', '# # #', '##  #', '#   #', ' ### '],
  '1': ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': ['#####', '   # ', '  #  ', '   # ', '    #', '#   #', ' ### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  '6': ['  ## ', ' #   ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '   # ', ' ##  '],
  '+': ['     ', '  #  ', '  #  ', '#####', '  #  ', '  #  ', '     '],
  '-': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '−': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '%': ['##   ', '##  #', '   # ', '  #  ', ' #   ', '#  ##', '   ##'],
  ':': ['   ', ' # ', ' # ', '   ', ' # ', ' # ', '   '],
  '.': ['   ', '   ', '   ', '   ', '   ', '## ', '## '],
  ',': ['   ', '   ', '   ', '   ', '## ', ' # ', '#  '],
  ' ': ['   ', '   ', '   ', '   ', '   ', '   ', '   '],
  '?': [' ### ', '#   #', '    #', '   # ', '  #  ', '     ', '  #  '],
  '!': [' # ', ' # ', ' # ', ' # ', ' # ', '   ', ' # '],
  '×': ['     ', '#   #', ' # # ', '  #  ', ' # # ', '#   #', '     '],
};

/** Width in dots of a text in the dot-matrix face (glyphs plus one dot between them). */
export function dotWidth(t) {
  let w = 0;
  for (const ch of String(t)) w += (G[ch] || G[' '])[0].length + 1;
  return Math.max(0, w - 1);
}

/**
 * Dot-matrix text at (x, y) (top left; align 'center' or 'right' moves x), `d` px per dot. Lit
 * dots in `on` with a halo; the unlit dots of every glyph cell in `off` (null: none). `p` (0..1)
 * lights the dots column by column from the left (a wipe-on).
 */
export function dots(g, t, x, y, d, { on = '#ffd23f', off = 'rgba(255,255,255,.07)', align = 'left', glow = .3, p = 1 } = {}) {
  const s = String(t), w = dotWidth(s) * d;
  let X = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const r = d * .36, cols = dotWidth(s), lit = Math.floor(cols * Math.max(0, Math.min(1, p)) + 1e-6);
  let col0 = 0;
  g.save();
  for (const ch of s) {
    const gl = G[ch] || G[' '], cw = gl[0].length;
    for (let row = 0; row < 7; row++) for (let c = 0; c < cw; c++) {
      const cx = X + (c + .5) * d, cy = y + (row + .5) * d, isOn = gl[row][c] === '#' && col0 + c < lit;
      if (isOn) {
        if (glow > 0) { g.globalAlpha = glow; g.fillStyle = on; g.beginPath(); g.arc(cx, cy, d * .72, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
        g.fillStyle = on; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(cx - r * .25, cy - r * .25, r * .38, 0, Math.PI * 2); g.fill();
      } else if (off) { g.fillStyle = off; g.beginPath(); g.arc(cx, cy, r * .85, 0, Math.PI * 2); g.fill(); }
    }
    X += (cw + 1) * d; col0 += cw + 1;
  }
  g.restore();
  return w;
}

/**
 * A marquee bulb at (x, y), radius r. `on` (0..1) is how lit it is: a warm core, a coloured glass
 * ring and a halo when lit; dark glass with a small highlight when off.
 */
export function bulb(g, x, y, r, on, col = '#ffd8a0') {
  g.save();
  if (on > .02) {
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 3.4);
    halo.addColorStop(0, hexA(col, .55 * on)); halo.addColorStop(.35, hexA(col, .18 * on)); halo.addColorStop(1, hexA(col, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 3.4, 0, Math.PI * 2); g.fill();
  }
  const body = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
  body.addColorStop(0, mixHex('#3a2c25', '#fffaf0', on)); body.addColorStop(.55, mixHex('#2a1f1c', col, on)); body.addColorStop(1, mixHex('#140e10', shadeHex(col, -.35), on));
  g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = `rgba(255,255,255,${.25 + .5 * on})`; g.beginPath(); g.arc(x - r * .35, y - r * .35, r * .28, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** Bulbs along a polyline `pts` every `step` px; bulb k is lit by `lit(k)` (0..1). */
export function bulbLine(g, pts, step, r, lit, col) {
  let k = 0, carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay);
    for (let s = carry; s <= L; s += step) { const f = s / L; bulb(g, ax + (bx - ax) * f, ay + (by - ay) * f, r, lit(k), col); k++; }
    carry = (carry - L) % step; if (carry < 0) carry += step;
  }
  return k;
}

/** The LED wall's pixel grid over a rect: dark lines every `pitch` px, so it reads as LEDs. */
export function ledGrid(g, x, y, w, h, pitch, a = .38) {
  if (pitch < 2.5) return;
  g.save(); g.globalAlpha = a; g.fillStyle = '#000';
  for (let X = x; X < x + w; X += pitch) g.fillRect(Math.round(X), y, Math.max(1, pitch * .22), h);
  for (let Y = y; Y < y + h; Y += pitch) g.fillRect(x, Math.round(Y), w, Math.max(1, pitch * .22));
  g.restore();
}

// ---------------------------------------------------------------- colour helpers

export const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const hexA = (h, a) => { if (!h.startsWith('#')) return h; const [r, g, b] = hexRGB(h); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
export function mixHex(a, b, t) {
  const A = hexRGB(a), B = hexRGB(b), k = Math.max(0, Math.min(1, t));
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
/** Lighter (amount > 0, towards white) or darker (towards black). */
export const shadeHex = (h, amount) => (amount >= 0 ? mixHex(h, '#ffffff', amount) : mixHex(h, '#000000', -amount));
