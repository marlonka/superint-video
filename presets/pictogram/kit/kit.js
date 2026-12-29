import { enableCinema } from '/runtime/cinema.js';
enableCinema("editorial-clean", {"bloom":0.08,"relief":0.2,"keyLight":0.16,"paper":0.04,"grain":0.01,"vignette":0.18,"contrast":1.08,"saturation":1.08,"agx":0.45});
/**
 * pictogram scene kit: the style-neutral helpers every scene shares (time, the beat, text, data).
 * The medium is in signs.js (the pictogram set), grid.js (the grid, plates and the ground colours),
 * rows.js (signs counted in rows) and stage.js (what every block does around them). Every function
 * is a pure function of time and its arguments, so seeking backwards or jumping gives the same
 * picture as playback. Adapted from the scene kit of an earlier style in this project.
 */
import { interpolate, ease, spring } from '/runtime/scene.js';

export { interpolate, ease, spring };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all(['850 1em "Overpass"', '600 1em "Overpass"', '900 1em "Overpass"', '600 1em "Overpass Mono"']
  .map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
/** Out-back easing: a short overshoot, the snap of a sign landing on the beat. */
export const snap = x => { x = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// ---------------------------------------------------------------- the beat

/**
 * Times on the beat. B(n) is the time of beat n (seconds) at `bpm`; `hit(t, n, len)` runs 0→1 from
 * beat n over `len` beats with the snap; `held(t)` counts beats and holds between them.
 */
export function beats(bpm = 120) {
  const b = 60 / Math.max(40, Math.min(240, bpm || 120));
  return {
    b,
    B: n => n * b,
    hit: (t, n, len = .5) => snap((t - n * b) / (len * b)),
    ease: (t, n, len = 1) => smooth((t - n * b) / (len * b)),
    held: (t, move = .3) => { const u = t / b, i = Math.floor(u); return i + smooth((u - i) / move); },
  };
}

/**
 * Rise out of a mask: the element moves up from below its own baseline, cut off where it will stand
 * (a word rising out of the line, a label out of its plate). p is 0→1 (a little over 1 snaps).
 */
export function lift(el, p) {
  const d = (1 - p) * 1.15;
  el.style.visibility = p <= 0 ? 'hidden' : '';
  el.style.transform = p >= 1 && p < 1.0001 ? '' : `translateY(${d}em)`;
  el.style.clipPath = d > 0 ? `inset(-0.4em -0.6em calc(${d}em - 0.35em) -0.6em)` : '';
}

// ---------------------------------------------------------------- text

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Text with *emphasis* → HTML with <em>. Everything else is escaped. */
export const markup = text => escapeHtml(String(text ?? '')).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/**
 * Renders text into `el` as per-word spans (once per distinct text) and returns them. Emphasised
 * words keep their <em>; punctuation glued to an emphasised word stays on its line.
 */
export function splitWords(el, text) {
  text = String(text ?? '');
  if (el.dataset.source === text) return [...el.querySelectorAll('.word')];
  el.dataset.source = text;
  const groups = [[]];
  for (const part of markup(text).split(/(<em>.*?<\/em>)/)) {
    const em = part.startsWith('<em>'), body = em ? part.slice(4, -5) : part;
    body.split(/([ \t\n\r]+)/).forEach(bit => {
      if (!bit) return;
      if (/^[ \t\n\r]+$/.test(bit)) { groups.push(bit, []); return; }
      groups[groups.length - 1].push(em ? `<em class="word">${bit}</em>` : `<span class="word">${bit}</span>`);
    });
  }
  el.innerHTML = groups.map(g => typeof g === 'string' ? g : g.length > 1 ? `<span class="glue">${g.join('')}</span>` : g.join('')).join('');
  return [...el.querySelectorAll('.word')];
}

/** The words of `el` grouped by the line they stand on (after layout). */
export function linesOf(words) {
  const lines = [];
  let top = null;
  for (const w of words) {
    const y = w.offsetTop;
    if (top === null || Math.abs(y - top) > 2) { lines.push([]); top = y; }
    lines[lines.length - 1].push(w);
  }
  return lines;
}

/** Each line of words rises out of its mask on its own beat (n0, then one line per `per` beats). */
export function liftLines(words, t, bt, n0, per = .5, len = .6) {
  const lines = linesOf(words);
  lines.forEach((ws, i) => { const p = bt.hit(t, n0 + i * per, len); ws.forEach(w => lift(w, p)); });
  return lines.length;
}

/** Sets a plain text once (only when it changes). */
export function setText(el, text) {
  text = String(text ?? '');
  if (el.dataset.t !== text) { el.textContent = text; el.dataset.t = text; }
  return text;
}

/** Shrinks font-size (in px) until `el` fits `width` px and `lines` lines (call after setting text). */
export function fitText(el, { max, min = max * .5, width, lines = 3 } = {}) {
  let size = max;
  el.style.fontSize = `${size}px`;
  const lh = () => parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
  while (size > min && (el.scrollWidth > width + 1 || el.offsetHeight > lh() * lines + 1)) { size -= 1; el.style.fontSize = `${size}px`; }
  return size;
}

/** The largest size of each kind of text, in cells (one cell = a ninth of the short side). */
export const SIZE = { title: 1, line: .72, lead: .56, head: .4, figure: 2, stat: 1.5 };
/** Fits el (its text set first) to its column at the size of its kind, once per text, cell and column. */
export function fit(el, kind, lines, cell, width = el.parentElement.clientWidth, key = el.dataset.source ?? el.textContent) {
  const k = `${key}|${cell}|${width}|${lines}`;
  if (el.dataset.fit === k) return;
  fitText(el, { max: SIZE[kind] * cell, width, lines });
  el.dataset.fit = k;
}

/**
 * A block's headline, as large as its frame allows: two lines at most, at lead size in 16:9 and line
 * size in 9:16; in 1:1 one line at up to lead size, or else two at head size. Once per text and column.
 */
export function fitHead(el, f, cell, width) {
  const k = `${el.dataset.source ?? el.textContent}|${f}|${cell}|${width}`;
  if (el.dataset.head === k) return;
  if (f === 'square') {
    fitText(el, { max: SIZE.lead * cell, min: SIZE.head * cell, width, lines: 1 });
    const lh = parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
    if (el.scrollWidth > width + 1 || el.offsetHeight > lh + 1) fitText(el, { max: SIZE.head * cell, width, lines: 2 });
  } else fitText(el, { max: SIZE[f === 'tall' ? 'line' : 'lead'] * cell, width, lines: 2 });
  el.dataset.head = k;
}

/**
 * "Name: value | Name: value" → [{name, value, rest}]: the data a block is given. A value may use a
 * decimal comma; an entry without a number gets NaN and keeps its text in `rest`.
 */
export const pairs = text => String(text ?? '').split('|').map(x => x.trim()).filter(Boolean).map(x => {
  const i = x.lastIndexOf(':'), name = (i < 0 ? x : x.slice(0, i)).trim(), v = i < 0 ? '' : x.slice(i + 1).trim();
  return { name, value: parseFloat(v.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')), rest: v };
});

/** "a, b; c" → ['a', 'b', 'c'] */
export const list = text => String(text ?? '').split(/[,;|]/).map(x => x.trim()).filter(Boolean);

/** German number formatting: 1.234,5 */
export const fmt = (v, decimals = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** The frame box of an element, as an actor {id, x, y, w, h}. */
export function actorOf(id, el) {
  const r = el.getBoundingClientRect();
  return { id, x: r.left, y: r.top, w: r.width, h: r.height };
}
