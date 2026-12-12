/**
 * text-flash-cuts medium: a film cut out of type, card by card.
 *
 * A scene is one SVG the size of the frame (`film()`), redrawn from scratch for every frame. It
 * shows one card at a time: a white or a black ground and what is set on it. Cards follow each
 * other by hard cuts (`shot()`), never by a fade; a card may jump a size bigger on the beat
 * (`jump()`), and a frame may flash into its own negative for two frames (`flash()`). The
 * two inks are exact negatives of each other, so an inverted card is again a card of the style.
 *
 * Type is set by measure, not by the browser's layout: every word is measured (advance and ink)
 * with the same font the SVG draws, so a word can fill a box to the pixel (`fit()`), stand on
 * the margin with its ink, not its side bearing (`placeLeft()`), break into balanced lines
 * (`setLines()`), or stand letter over letter in a column (`column()`). The didone's optical
 * size follows the type size by itself: a word set huge gets finer hairlines.
 *
 * Motion is held: whatever moves inside a card moves in steps of a few drawings a second
 * (`held()`), the way a cheap animated title moves, never in smooth tweens.
 *
 * Every function is a pure function of its arguments and `time`: seeking backwards gives the
 * same frame.
 */
import { fontFamily, random } from '/runtime/scene.js';

// ---------------------------------------------------------------- time

/** 100 BPM: one beat is 0.6 s; cards change on halves and wholes. */
export const BEAT = 0.6;
export const FPS = 30;

/** Time snapped to the frame it falls in, so a cut never lands half a frame early. */
export const snap = time => Math.round(time * FPS) / FPS + 1e-6;

/** Time held in steps: `fps` drawings a second (8 = a drawing every fourth frame). */
export const held = (time, fps = 8) => Math.floor(time * fps + 1e-6) / fps;

/**
 * Which card is on screen. `lengths` are the cards' lengths in seconds; the last card holds to
 * the end. Returns { i, t, start }: the card, the time inside it and when it began.
 */
export function shot(time, lengths) {
  let start = 0;
  for (let i = 0; i < lengths.length; i++) {
    if (i === lengths.length - 1 || time < start + lengths[i]) return { i, t: time - start, start };
    start += lengths[i];
  }
  return { i: 0, t: time, start: 0 };
}

/** When card `i` begins, for the same `lengths`. */
export const cueOf = (lengths, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0);

/** True for `frames` frames from `at`: the two-frame negative that punctuates a cut. */
export const flash = (time, at, frames = 2) => at >= 0 && time >= at && time < at + frames / FPS;

/** A size that jumps, never glides: `steps` is [[at, scale], …] in time order. */
export function jump(time, steps) {
  let s = 1;
  for (const [at, scale] of steps) if (time >= at) s = scale;
  return s;
}

// ---------------------------------------------------------------- the frame

/** The two inks, read from theme.css. */
export function inks() {
  const css = getComputedStyle(document.documentElement);
  const v = (n, d) => css.getPropertyValue(`--${n}`).trim() || d;
  return { paper: v('paper', '#f3f3f1'), ink: v('ink', '#0c0c0e') };
}

/**
 * Sets up the scene's SVG for the frame size and returns the frame: W, H, u (1 vmin), m (the
 * margin), the format (wide, tall, square) and the inks. `draw(markup)` puts a frame's markup
 * in, and only touches the document when the frame differs from the last one.
 */
export function film(svg, { width: W, height: H }) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const u = Math.min(W, H) / 100, a = W / H;
  const wide = a > 1.3, tall = a < 0.77, square = !wide && !tall;
  const m = (wide ? 5.5 : 6.5) * u;
  let last = '';
  const draw = (markup, inverted = false) => {
    if (markup !== last) { svg.innerHTML = markup; last = markup; }
    svg.classList.toggle('inverted', inverted);
  };
  return { svg, W, H, u, m, wide, tall, square, C: inks(), draw };
}

// ---------------------------------------------------------------- measuring

const DIDONE = "'Bodoni Moda', Georgia, serif";
const MONO = "'DM Mono', 'Courier New', monospace";
const ctx = document.createElement('canvas').getContext('2d');

/** Type specs: the roman, the italic, the heavy roman and the monospace small print. */
export const ROMAN = { weight: 560 };
export const ITALIC = { italic: true, weight: 480 };
export const HEAVY = { weight: 760 };
export const SMALL = { mono: true, track: 0.16 };

const cssFont = (spec, size) => spec.mono
  ? `400 ${size}px ${MONO}`
  : `${spec.italic ? 'italic ' : ''}${spec.weight ?? 560} ${size}px ${fontFamily(DIDONE)}`;

/**
 * Bodoni Moda kerns V, T and Y against lowercase but leaves W open, which at display sizes
 * reads as two words ("W arum"). These pairs close it, in ems, applied before the second
 * letter; measure() and T() both use them.
 */
const EXTRA = { W: [/[aäàáâãåæcçdeéèêëgoöòóôõøœqsß]/, -0.12, /[ijmnprsuüùúûvwxyz]/, -0.095] };
function extraKern(text, spec) {
  if (spec.mono) return null;
  let dx = null, sum = 0;
  for (let i = 1; i < text.length; i++) {
    const k = EXTRA[text[i - 1]];
    if (!k) continue;
    const v = k[0].test(text[i]) ? k[1] : k[2].test(text[i]) ? k[3] : 0;
    if (!v) continue;
    (dx ??= new Array(text.length).fill(0))[i] = v;
    sum += v;
  }
  return dx ? { dx, sum } : null;
}

const cache = new Map();
/**
 * A text's advance `w` and its ink: `l` how far the ink reaches left of the origin (negative:
 * it starts to the right), `r` where it ends, `a` and `d` how far it rises above and falls
 * below the baseline. Measured with the font the SVG draws, at the size it is drawn.
 */
export function measure(text, spec, size) {
  const key = `${cssFont(spec, size)}|${spec.track || 0}|${text}`;
  let m = cache.get(key);
  if (!m) {
    ctx.font = cssFont(spec, size);
    ctx.letterSpacing = `${(spec.track || 0) * size}px`;
    const t = ctx.measureText(text);
    const k = extraKern(text, spec), shift = k ? k.sum * size : 0;
    m = { w: t.width + shift, l: t.actualBoundingBoxLeft, r: t.actualBoundingBoxRight + shift, a: t.actualBoundingBoxAscent, d: t.actualBoundingBoxDescent };
    if (cache.size > 4000) cache.clear();
    cache.set(key, m);
  }
  return m;
}

/** The height of the capitals, as a share of the size. */
export const capOf = spec => measure('H', spec, 100).a / 100;
/** The x-height, as a share of the size. */
export const xOf = spec => measure('x', spec, 100).a / 100;

/**
 * The largest size at which `text` fits a box `w` × `h` with its ink (capitals only for the
 * height with `caps`, so a descender may hang below). Optical sizes change the widths a
 * little, so the size is measured again at the size found.
 */
export function fit(text, spec, w, h = Infinity, { caps = false, max = Infinity } = {}) {
  let size = 100;
  for (let i = 0; i < 4; i++) {
    const k = measure(text, spec, size);
    const iw = Math.max(1, k.l + k.r), ih = Math.max(1, caps ? capOf(spec) * size : k.a + k.d);
    const next = Math.min(w / iw, h / ih) * size;
    const done = Math.abs(next - size) < 0.25;
    size = next;
    if (done) break;
  }
  return Math.min(size, max);
}

/** The x of a text's origin so that its ink starts at `x`. */
export const placeLeft = (text, spec, size, x) => x + measure(text, spec, size).l;
/** The x of a text's origin so that its ink ends at `x`. */
export const placeRight = (text, spec, size, x) => x - measure(text, spec, size).r;
/** The x of a text's origin so that its ink is centred on `x`. */
export function placeCenter(text, spec, size, x) {
  const k = measure(text, spec, size);
  return x - (k.r - k.l) / 2;
}

// ---------------------------------------------------------------- words and lines

/**
 * Words of a text with *emphasis*. Each word is a list of pieces [{t, em}]: punctuation that
 * follows an emphasized word without a space stays on it, in roman.
 */
export function words(text) {
  const out = [];
  let glue = false;
  for (const part of String(text ?? '').split(/(\*[^*]+\*)/)) {
    if (!part) continue;
    const em = /^\*[^*]+\*$/.test(part);
    const body = em ? part.slice(1, -1) : part;
    const bits = body.split(/(\s+)/);
    bits.forEach((bit, i) => {
      if (!bit) return;
      if (/^\s+$/.test(bit)) { glue = false; return; }
      if (glue && out.length && (i === 0)) out[out.length - 1].push({ t: bit, em });
      else out.push([{ t: bit, em }]);
      glue = true;
    });
    glue = !/\s$/.test(body);
  }
  return out;
}

/** The plain text of a marked-up text (no asterisks). */
export const plain = text => String(text ?? '').replace(/\*/g, '');

/** The emphasized words of a text, or its longest word when nothing is marked. */
export function keyWords(text) {
  const ws = words(text);
  const marked = ws.filter(w => w.some(p => p.em)).map(w => w.filter(p => p.em).map(p => p.t).join(''));
  if (marked.length) return marked;
  const longest = ws.map(w => w.map(p => p.t).join('')).sort((a, b) => b.length - a.length)[0];
  return longest ? [longest] : [];
}

const specOf = (piece, roman, italic) => (piece.em ? italic : roman);

/** Width of one word (its pieces) at a size. */
function wordWidth(word, size, roman, italic) {
  return word.reduce((s, p) => s + measure(p.t, specOf(p, roman, italic), size).w, 0);
}

/**
 * Extra air where a roman word meets an italic one: the italic leans over the space (an S's
 * top serif, a g's tail), so most of that overhang is given back.
 */
function seam(a, b, size, roman, italic) {
  const pa = a[a.length - 1], pb = b[0];
  if (pa.em === pb.em) return 0;
  const ka = measure(pa.t, specOf(pa, roman, italic), size), kb = measure(pb.t, specOf(pb, roman, italic), size);
  return 0.7 * (Math.max(0, ka.r - ka.w) + Math.max(0, kb.l));
}

/**
 * Breaks words into lines no wider than `width`, as even as possible (the least squared
 * slack), in at most `maxLines` lines. Null when a word alone is too wide or there are too
 * many lines.
 */
function breakLines(ws, size, width, maxLines, roman, italic) {
  const n = ws.length;
  const ww = ws.map(w => wordWidth(w, size, roman, italic));
  const space = measure(' ', roman, size).w;
  // Include italic overhangs in the fit. Negative bearings are whitespace
  // and may hang outside the measure without touching its neighbours.
  const edges = ws.map(word => {
    const first = word[0], last = word[word.length - 1];
    const a = measure(first.t, specOf(first, roman, italic), size);
    const b = measure(last.t, specOf(last, roman, italic), size);
    return { left: a.l, right: b.r - b.w };
  });
  // best[i] = [cost, lines] for the words from i on
  const best = new Array(n + 1).fill(null);
  best[n] = [0, 0, []];
  for (let i = n - 1; i >= 0; i--) {
    let line = 0;
    for (let j = i; j < n; j++) {
      line += (j > i ? space + seam(ws[j - 1], ws[j], size, roman, italic) : 0) + ww[j];
      const ink = line + edges[i].left + edges[j].right;
      if (ink > width) break;
      const rest = best[j + 1];
      if (!rest || rest[1] + 1 > maxLines) continue;
      const slack = width - ink;
      const final = j + 1 === n && i > 0;
      const orphan = final && i === j && ink < width * .4 ? width * width * .25 : 0;
      const cost = slack * slack * (final ? .35 : 1) + rest[0] + orphan;
      if (!best[i] || cost < best[i][0]) best[i] = [cost, rest[1] + 1, [j + 1, ...rest[2]]];
    }
  }
  if (!best[0]) return null;
  const lines = [];
  let from = 0;
  for (const to of best[0][2]) { lines.push(ws.slice(from, to)); from = to; }
  return lines;
}

/**
 * Sets a text in lines that fill `w` × `h` at the largest size that fits (up to `max`, down to
 * `min`), in at most `maxLines` lines with a leading of `lead` (baseline to baseline, in
 * sizes). Returns { size, lead, lines: [{ pieces: [{t, em, x, w}], w }], height }, where x is
 * each piece's offset from the line's start and height runs from the first line's cap top to
 * the last baseline.
 */
export function setLines(text, { w, h = Infinity, max = 400, min = 8, maxLines = 4, lead = 1.0, roman = ROMAN, italic = ITALIC } = {}) {
  const ws = words(text);
  if (!ws.length) return { size: min, lead, lines: [], height: 0 };
  const cap = capOf(roman);
  const tryAt = size => {
    const lines = breakLines(ws, size, w, maxLines, roman, italic);
    if (!lines) return null;
    const height = cap * size + (lines.length - 1) * lead * size;
    return height <= h ? lines : null;
  };
  let lo = min, hi = max, found = tryAt(min) ? min : null;
  if (found !== null) {
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (tryAt(mid)) { lo = mid; found = mid; } else hi = mid;
    }
  }
  const size = found ?? min;
  const raw = tryAt(size) || breakLines(ws, size, Infinity, Infinity, roman, italic) || [ws];
  const space = measure(' ', roman, size).w;
  const lines = raw.map(line => {
    const pieces = [];
    let x = 0;
    line.forEach((word, wi) => {
      if (wi > 0) x += space + seam(line[wi - 1], word, size, roman, italic);
      word.forEach(p => {
        const pw = measure(p.t, specOf(p, roman, italic), size).w;
        // glue a piece onto the one before it when both are of one kind and of one word
        const prev = pieces[pieces.length - 1];
        if (prev && prev.em === p.em && prev.word === wi) { prev.t += p.t; prev.w += pw; }
        else pieces.push({ t: p.t, em: p.em, x, w: pw, word: wi });
        x += pw;
      });
    });
    // spaces between roman words go into one piece, so the line is one run of text
    const merged = [];
    for (const p of pieces) {
      const prev = merged[merged.length - 1];
      if (prev && !prev.em && !p.em) { prev.t += ' ' + p.t; prev.w = p.x + p.w - prev.x; }
      else merged.push({ ...p });
    }
    const first = merged[0], last = merged[merged.length - 1];
    const left = measure(first.t, specOf(first, roman, italic), size).l;
    const right = measure(last.t, specOf(last, roman, italic), size).r;
    return { pieces: merged, w: left + last.x + right };
  });
  return { size, lead, lines, height: cap * size + (lines.length - 1) * lead * size };
}

// ---------------------------------------------------------------- markup

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r1 = v => Math.round(v * 10) / 10;

/** The style attribute for a spec at a size. */
function styleOf(spec, size) {
  if (spec.mono) return `font-size:${r1(size)}px;letter-spacing:${r1((spec.track || 0) * size)}px`;
  return `font-size:${r1(size)}px;font-weight:${spec.weight ?? 560}${spec.italic ? ';font-style:italic' : ''}`;
}
const classOf = spec => (spec.mono ? 'mono' : 'serif');

/** One run of text with its origin at x, y (the baseline). */
export function T(text, x, y, spec, size, fill, extra = '') {
  const k = extraKern(String(text), spec);
  const dx = k ? ` dx="${k.dx.map(v => r1(v * size)).join(' ')}"` : '';
  return `<text x="${r1(x)}" y="${r1(y)}"${dx} class="${classOf(spec)}" style="${styleOf(spec, size)}" fill="${fill}"${extra ? ' ' + extra : ''}>${esc(text)}</text>`;
}

/**
 * Type that crosses a cut into a black panel: `make(fill)` returns the markup in one ink; it
 * is drawn in ink on the white and again in paper, clipped to the panel (a rect), on the
 * black. Returns markup.
 */
export function acrossCut(F, make, panel, id = 'cut') {
  return make(F.C.ink) + `<clipPath id="${id}">${R(panel.x, panel.y, panel.w, panel.h, '#000')}</clipPath><g clip-path="url(#${id})">${make(F.C.paper)}</g>`;
}

/** Small print: the monospace in capitals, its ink starting at x (or ending there with `right`). */
export function small(text, x, y, size, fill, { right = false, extra = '' } = {}) {
  const t = String(text ?? '').toLocaleUpperCase(document.documentElement.lang || 'de');
  if (!t.trim()) return '';
  const ox = right ? placeRight(t, SMALL, size, x) : placeLeft(t, SMALL, size, x);
  return T(t, ox, y, SMALL, size, fill, extra);
}

/** The ink width of small print, for laying out around it. */
export function smallWidth(text, size) {
  const t = String(text ?? '').toLocaleUpperCase(document.documentElement.lang || 'de');
  const k = measure(t, SMALL, size);
  return k.l + k.r;
}

/**
 * Lines from setLines() as markup: their ink starts at x, the first line's capitals stand at
 * `top`. Emphasized pieces are italic; with `slug` they are reversed out of a block of `slug`
 * colour (in `slugText`), the block reaching from cap height to just under the baseline.
 * `align` 'left' | 'right' | 'center' within `width`; `show` sets only the first lines. Returns
 * { markup, boxes, slugs }: the lines' boxes (cap top to baseline) and the slugs' rects.
 */
export function lines(set, x, top, fill, { slug = null, slugText = null, align = 'left', width = 0, roman = ROMAN, italic = ITALIC, show = Infinity } = {}) {
  const { size, lead } = set;
  const cap = capOf(roman) * size;
  let out = '', under = '';
  const boxes = [], slugs = [];
  set.lines.forEach((line, i) => {
    if (i >= show) return;
    const y = top + cap + i * lead * size;
    const first = line.pieces[0];
    const inkL = first ? measure(first.t, specOf(first, roman, italic), size).l : 0;
    let x0 = x + inkL;
    if (align === 'right') x0 += width - line.w;
    if (align === 'center') x0 += (width - line.w) / 2;
    for (const p of line.pieces) {
      const spec = specOf(p, roman, italic);
      if (p.em && slug) {
        const k = measure(p.t, spec, size);
        const padX = size * 0.12, x1 = x0 + p.x - k.l - padX, x2 = x0 + p.x + k.r + padX;
        const y1 = y - cap - size * 0.16, y2 = y + Math.max(size * 0.22, k.d + size * 0.08);
        under += `<rect x="${r1(x1)}" y="${r1(y1)}" width="${r1(x2 - x1)}" height="${r1(y2 - y1)}" fill="${slug}"/>`;
        slugs.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
        out += T(p.t, x0 + p.x, y, spec, size, slugText ?? fill);
      } else {
        out += T(p.t, x0 + p.x, y, spec, size, fill);
      }
    }
    boxes.push({ x: x0 - inkL, y: y - cap, w: line.w, h: cap, baseline: y });
  });
  return { markup: under + out, boxes, slugs };
}

/**
 * A word stood letter over letter in a column centred on x, from `top` to `bottom`: capitals,
 * each centred, the pitch even. Returns { markup, size, pitch }.
 */
export function column(text, x, top, bottom, spec, fill, { maxSize = Infinity, gap = 0.32, width = Infinity, anchor = 'center' } = {}) {
  // letters in capitals; a space between words is half a letter's pitch of air
  const upper = String(text ?? '').toLocaleUpperCase(document.documentElement.lang || 'de').trim().replace(/\s+/g, ' ');
  const glyphs = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const letters = Array.from(glyphs.segment(upper), item => item.segment);
  const drawn = letters.filter(c => c !== ' ');
  if (!drawn.length) return { markup: '', size: 0, pitch: 0 };
  // Use one pitch, allowing room for umlauts, tails and joined glyphs.
  const ink = drawn.map(c => measure(c, spec, 100));
  const ascent = Math.max(...ink.map(m => m.a)) / 100;
  const cap = Math.max(capOf(spec), ascent + Math.max(0, ...ink.map(m => m.d)) / 100);
  const slots = drawn.length + (letters.length - drawn.length) * 0.5;
  // the letters and the gaps between them fill the height
  let size = (bottom - top) / (cap * (slots + (slots - 1) * gap));
  const widest = Math.max(...ink.map(m => (m.l + m.r) / 100));
  size = Math.min(size, maxSize, width / widest);
  const pitch = cap * size * (1 + gap);
  const used = cap * size * (slots + (slots - 1) * gap);
  const y0 = anchor === 'top' ? top : anchor === 'bottom' ? bottom - used : top + ((bottom - top) - used) / 2;
  let markup = '', y = y0 + ascent * size;
  for (const c of letters) {
    if (c === ' ') { y += pitch * 0.5; continue; }
    markup += T(c, placeCenter(c, spec, size, x), y, spec, size, fill);
    y += pitch;
  }
  return { markup, size, pitch, top: y0, bottom: y0 + used };
}

/** A filled rectangle. */
export const R = (x, y, w, h, fill, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;

/** A hairline or rule from x1, y1 to x2, y2. */
export const rule = (x1, y1, x2, y2, stroke, width = 1.5) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${stroke}" stroke-width="${r1(width)}"/>`;

/** A card: the whole frame in one ink. */
export const ground = (F, fill) => R(0, 0, F.W, F.H, fill);

/** A group around markup: transforms, a data-prop for Studio, and so on. */
export const group = (markup, attrs = '') => `<g${attrs ? ' ' + attrs : ''}>${markup}</g>`;

/** A group scaled by s about the point cx, cy: the scale jump. */
export const scaled = (markup, s, cx, cy, attrs = '') => (s === 1 ? group(markup, attrs)
  : group(markup, `transform="translate(${r1(cx)} ${r1(cy)}) scale(${s}) translate(${r1(-cx)} ${r1(-cy)})"${attrs ? ' ' + attrs : ''}`));

/** A data-prop attribute, so Studio finds the text to retype. */
export const prop = key => `data-prop="${key}"`;

// ---------------------------------------------------------------- flash cards

/**
 * A text cut into flash cards: every word on a card of its own, an emphasized run of words on
 * one card, and when there are more than `most` cards the two shortest neighbouring plain
 * cards share one. Returns [{ text, em }].
 */
export function cards(text, most = 4) {
  const out = [];
  for (const w of words(text)) {
    const t = w.map(p => p.t).join('');
    const em = w.some(p => p.em);
    const prev = out[out.length - 1];
    if (em && prev?.em && prev.joined) { prev.text += ` ${t}`; continue; }
    out.push({ text: t, em, joined: em && w.every(p => p.em) });
  }
  while (out.length > most) {
    let best = -1, len = Infinity;
    for (let i = 0; i + 1 < out.length; i++) {
      if (out[i].em || out[i + 1].em) continue;
      const l = out[i].text.length + out[i + 1].text.length;
      if (l < len) { len = l; best = i; }
    }
    if (best < 0) { out.splice(most); break; }
    out.splice(best, 2, { text: `${out[best].text} ${out[best + 1].text}`, em: false });
  }
  return out.map(({ text, em }) => ({ text, em }));
}

/** The small print size for a frame. */
export const smallSize = F => (F.wide ? 1.75 : 1.95) * F.u;

/**
 * One flash card: a word (or a few) as large as the frame allows, black on white or, `dark`,
 * white on black, with small print in the corners. `layout`:
 *   'center'  on one line across the frame
 *   'left'    on one line, flush left on the foot margin
 *   'crop'    larger than the frame, so only its middle shows
 *   'stack'   word over word, flush left
 *   'turn'    turned a quarter, reading upwards: the tall frame's way to set a word huge
 *   'auto'    (default) the largest of these for the frame and the text, varied by `k`
 * `scale` is the card's scale jump. Returns { markup, box } with the word's ink box.
 */
export function flashCard(F, text, { em = false, dark = false, layout = 'auto', k = 0, scale = 1, corner = '', index = '', fill = 1 } = {}) {
  const { W, H, m, C } = F;
  const bg = dark ? C.ink : C.paper, fg = dark ? C.paper : C.ink;
  const spec = em ? ITALIC : ROMAN;
  const sp = smallSize(F), capS = capOf(SMALL) * sp;
  const boxW = (W - 2 * m) * fill, boxH = H - 2 * m - 7 * sp;
  const t = String(text ?? '').trim();
  const many = /\s/.test(t);
  const stackSet = () => setLines(em ? `*${t}*` : t, { w: boxW, h: boxH * 0.84, max: 90 * F.u, min: 4 * F.u, maxLines: 3, lead: 0.84 });
  if (layout === 'auto') {
    const flat = fit(t, spec, boxW, boxH);
    if (many) layout = stackSet().size > flat * 1.25 ? 'stack' : (k % 2 ? 'left' : 'center');
    else if (F.tall) layout = fit(t, spec, boxH, boxW) > flat * 1.35 ? 'turn' : 'center';
    else layout = k % 3 === 2 && !em ? 'crop' : k % 2 ? 'left' : 'center';
  }
  let markup = ground(F, bg), box;
  if (layout === 'stack') {
    const set = stackSet();
    const last = set.lines[set.lines.length - 1];
    const desc = Math.max(0, ...last.pieces.map(p => measure(p.t, p.em ? ITALIC : ROMAN, set.size).d));
    const top = (H - set.height - desc) / 2 + sp;
    markup += scaled(lines(set, m, top, fg).markup, scale, W / 2, H / 2);
    box = { x: m, y: top, w: boxW, h: set.height + desc };
  } else if (layout === 'turn') {
    const size = fit(t, spec, boxH, boxW);
    const kk = measure(t, spec, size);
    const x = W / 2 - (kk.r - kk.l) / 2, y = H / 2 + (kk.a - kk.d) / 2;
    const s = scale === 1 ? '' : ` translate(${r1(W / 2)} ${r1(H / 2)}) scale(${scale}) translate(${r1(-W / 2)} ${r1(-H / 2)})`;
    markup += group(T(t, x, y, spec, size, fg), `transform="rotate(-90 ${r1(W / 2)} ${r1(H / 2)})${s}"`);
    const iw = (kk.l + kk.r) * scale, ih = (kk.a + kk.d) * scale;
    box = { x: W / 2 - ih / 2, y: H / 2 - iw / 2, w: ih, h: iw };
  } else {
    let size = fit(t, spec, boxW, boxH);
    if (layout === 'crop') size *= 1.55;
    const kk = measure(t, spec, size);
    let x, y;
    if (layout === 'left') { x = m + kk.l; y = H - m - 3.4 * sp - kk.d; }
    else { x = W / 2 - (kk.r - kk.l) / 2; y = H * 0.5 + (kk.a - kk.d) / 2; }
    const cx = layout === 'left' ? m : W / 2, cy = layout === 'left' ? y - kk.a / 2 : H / 2;
    markup += scaled(T(t, x, y, spec, size, fg), scale, cx, cy);
    box = { x: cx + (x - kk.l - cx) * scale, y: cy + (y - kk.a - cy) * scale, w: (kk.l + kk.r) * scale, h: (kk.a + kk.d) * scale };
  }
  if (corner) markup += small(corner, m, m + capS, sp, fg);
  if (index) markup += small(index, W - m, m + capS, sp, fg, { right: true });
  return { markup, box };
}

/** A deterministic choice from a seed: an index below n. */
export const pick = (seed, n) => Math.floor(random(seed) * n) % n;

/** The running head: small print at the top left, a hairline under it to `right`. Returns { markup, y } (y: the hairline's). */
export function head(F, text, fill, right = F.W - F.m, key = 'kicker') {
  const sp = smallSize(F), ky = F.m + capOf(SMALL) * sp, ly = ky + 1.7 * sp;
  return { markup: group(small(text, F.m, ky, sp, fill), prop(key)) + rule(F.m, ly, right, ly, fill, Math.max(1.2, 0.14 * F.u)), y: ly };
}

/** A number in the film's language, with `decimals` places. */
export const fmt = (value, decimals = 0) => Number(value).toLocaleString(document.documentElement.lang || 'de', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
