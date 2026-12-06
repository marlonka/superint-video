/**
 * editorial-data page furniture: the head of a chart (a hairline rule, the kicker in the
 * highlight colour, the headline in the serif, the dek under it) and the source line under it.
 * Measured once per frame size by headOf(), drawn by drawHead(), found by Studio through
 * proxyHead().
 */
import { C } from './kit.js';
import { fit, block, letter, proxy, hide, METRICS } from './type.js';

/**
 * Lays out a head at x, from the rule at y down: `ts` the headline's size, `tw` its width and
 * `tl` its most lines; `ds`, `dw`, `dl` the dek's. Returns the parts and `bottom`, the lowest
 * baseline's descender.
 */
export function headOf({ kicker = '', title = '', dek = '' }, { x, y, u, ts, tw, tl = 2, ds, dw, dl = 2, ks = 1.8 * u, rule = true }) {
  const kick = String(kicker || '').trim(), dk = String(dek || '').trim(), tt = String(title || '').trim();
  const H = { x, rule: rule ? y : null, kick, ks };
  let b = y + (rule ? 2.4 * u : 0);
  if (kick) { H.kb = b + ks * METRICS.sans.cap; b = H.kb + 2.6 * u; }
  H.T = tt ? fit(tt, ts, tw, { face: 'serif', weight: 600, lines: tl, min: ts * 0.55 }) : null;
  if (H.T) {
    H.tp = H.T.size * 1.06;
    H.tb = b + H.T.size * METRICS.serif.cap;
    b = H.tb + (H.T.lines.length - 1) * H.tp + H.T.size * 0.3;
  }
  H.D = dk ? fit(dk, ds, dw, { face: 'serif', lines: dl, min: ds * 0.75 }) : null;
  if (H.D) {
    H.dp = H.D.size * 1.3;
    H.db = b + 1.2 * u + H.D.size * METRICS.serif.cap;
    b = H.db + (H.D.lines.length - 1) * H.dp + H.D.size * 0.3;
  }
  H.bottom = b;
  return H;
}

/** Draws a head: the rule across `w` (drawn in by `rule`), the kicker, the headline, the dek. */
export function drawHead(g, H, { w, mark = C.highlight, alpha = 1, rule = 1, u } = {}) {
  if (alpha <= 0) return null;
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha;
  if (H.rule !== null && rule > 0) { g.fillStyle = C.ink; g.fillRect(H.x, Math.round(H.rule), w * rule, Math.max(1, 0.14 * u)); }
  if (H.kick) letter(g, H.kick.toUpperCase(), H.x, H.kb, H.ks, { weight: 600, fill: mark, track: 0.1 });
  const box = H.T ? block(g, H.T.lines, H.x, H.tb, H.T.size, { face: 'serif', weight: 600, pitch: H.tp, fill: C.ink, mark }) : null;
  if (H.D) block(g, H.D.lines, H.x, H.db, H.D.size, { face: 'serif', pitch: H.dp, fill: C.text, mark });
  g.restore();
  return box;
}

/** The head's words for Studio (elements `kicker`, `title`, `dek`). */
export function proxyHead($, H) {
  if (H.kick) proxy($('kicker'), H.x, H.kb, [H.kick], { size: H.ks, weight: 600, track: 0.1, upper: true }); else hide($('kicker'));
  if (H.T) proxy($('title'), H.x, H.tb, H.T.lines, { size: H.T.size, pitch: H.tp, face: 'serif', weight: 600 }); else hide($('title'));
  if (H.D) proxy($('dek'), H.x, H.db, H.D.lines, { size: H.D.size, pitch: H.dp, face: 'serif' }); else hide($('dek'));
}

/** The source line at baseline y, in small grey letters. */
export function source(g, $el, text, x, y, u, { alpha = 1, size = 1.6 * u, align = 'left' } = {}) {
  const t = String(text || '').trim();
  if (!t) { hide($el); return; }
  g.save(); const a0 = g.globalAlpha; g.globalAlpha = a0 * alpha;
  letter(g, t, x, y, size, { fill: C.mute, align });
  g.restore();
  proxy($el, x, y, [t], { size, align });
}
