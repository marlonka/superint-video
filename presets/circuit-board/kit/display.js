// Seven-segment digits for the display module's face, drawn each frame into the board's display
// canvas: slanted segments with a little gap between them, unlit segments a faint dark red behind
// the smoked glass, lit ones in the warm red of a real LED display.

// segments of each character: a b c d e f g
const SEG = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  '-': 'g', ' ': '', 'E': 'afged', 'r': 'eg', 'o': 'cdeg', 'h': 'fecg', 'A': 'abcefg', 'b': 'fecdg', 'C': 'afed', 'd': 'bcdeg', 'F': 'afge', 'P': 'abfge', 'U': 'bcdef', 'L': 'fed', 'n': 'ceg', 'H': 'bcefg', 'u': 'cde', 't': 'fged', 'y': 'bcdfg',
};

/** Parses a German-style number: "1.234,5" → { value: 1234.5, decimals: 1 }; null when it is not one. */
export function parseNumber(text) {
  const t = String(text ?? '').trim().replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(t)) return null;
  const [int, dec = ''] = t.split(',');
  const v = parseFloat(int.replace(/\./g, '') + (dec ? '.' + dec : ''));
  return Number.isFinite(v) ? { value: v, decimals: dec.length } : null;
}

/** The characters a display shows for `v` with `decimals`, right-aligned in `n` cells; dots apart. */
export function cells(v, decimals, n) {
  const s = Math.abs(v).toFixed(decimals), neg = v < 0;
  const chars = [], dots = [];
  for (const ch of (neg ? '-' : '') + s) {
    if (ch === '.') { dots[chars.length - 1] = true; continue; }
    chars.push(ch);
  }
  while (chars.length < n) { chars.unshift(' '); dots.unshift(false); }
  return { chars: chars.slice(-n), dots: dots.slice(-n) };
}

/**
 * Draws a row of digits in the rectangle (x, y, w, h) of g: `chars` and `dots` from cells(), `on`
 * (0..1) the power of the segments. Colours: lit and unlit (CSS).
 */
export function digits(g, { chars, dots }, x, y, w, h, on = 1, lit = '#ff3d1c', dim = '#2a0b07') {
  const n = chars.length, cw = w / n, sk = .1;   // a slant of about 6°
  const dh = h * .8, dw = Math.min(cw * .66, dh * .52), t = dw * .17, gap = t * .2;
  g.lineJoin = 'miter';
  for (let i = 0; i < n; i++) {
    const cx = x + cw * (i + .5), top = y + (h - dh) / 2, mid = top + dh / 2, bot = top + dh;
    const L = cx - dw / 2, R = cx + dw / 2;
    const segs = SEG[chars[i]] ?? '';
    const skew = (px, py) => [px + (mid - py) * sk, py];
    const bar = (x0, y0, x1, y1) => {   // a horizontal or vertical bar with pointed ends
      const hz = Math.abs(y1 - y0) < 1e-6, pts = [];
      if (hz) { pts.push([x0 + gap, y0], [x0 + gap + t / 2, y0 - t / 2], [x1 - gap - t / 2, y0 - t / 2], [x1 - gap, y0], [x1 - gap - t / 2, y0 + t / 2], [x0 + gap + t / 2, y0 + t / 2]); }
      else { pts.push([x0, y0 + gap], [x0 + t / 2, y0 + gap + t / 2], [x0 + t / 2, y1 - gap - t / 2], [x0, y1 - gap], [x0 - t / 2, y1 - gap - t / 2], [x0 - t / 2, y0 + gap + t / 2]); }
      g.beginPath(); pts.map(p => skew(...p)).forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    };
    const all = { a: [L, top, R, top], b: [R, top, R, mid], c: [R, mid, R, bot], d: [L, bot, R, bot], e: [L, mid, L, bot], f: [L, top, L, mid], g: [L, mid, R, mid] };
    for (const [k, s] of Object.entries(all)) {
      const lit1 = segs.includes(k) && on > 0;
      g.fillStyle = dim; bar(...s);
      if (lit1) { g.globalAlpha = on; g.fillStyle = lit; bar(...s); g.globalAlpha = 1; }
    }
    // the decimal point
    const [dx, dy] = skew(R + t * 1.1, bot);
    g.fillStyle = dim; g.beginPath(); g.arc(dx, dy, t * .62, 0, Math.PI * 2); g.fill();
    if (dots[i] && on > 0) { g.globalAlpha = on; g.fillStyle = lit; g.beginPath(); g.arc(dx, dy, t * .62, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  }
}
