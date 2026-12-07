/**
 * briefing-board scene kit: the style-neutral helpers every scene shares (time, motion, text, data,
 * the sizes a frame is built for). The medium is in board.js (the wall, the gridded board, the
 * office light, paper, prints, magnets, pins and tape), marker.js (what is written and drawn by hand),
 * print.js (what is printed on the sheets: drawings, plots, tables), photos.js with studio.js,
 * engine.js, shaders.js and forms.js (the photographs, taken in a small studio in code), and
 * study.js (the options, the tests and the scores the board is about). Every function is a pure
 * function of time and its arguments. From this project's instruction-manual preset.
 */
import { interpolate, ease, spring, random } from '/runtime/scene.js';

export { interpolate, ease, spring, random };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all([
  "400 1em 'Geist'", "600 1em 'Geist'", "800 1em 'Geist'", "400 1em 'JetBrains Mono'", "700 1em 'JetBrains Mono'", "700 1em 'Caveat'",
].map(f => document.fonts.load(f, 'Aa Ää Öß 0123 ×→✓'))).then(() => document.fonts.ready);

/** The faces: print (Geist), figures in tables and plots (JetBrains Mono), the marker hand (Caveat). */
export const FONT = { print: "'Geist', system-ui, sans-serif", mono: "'JetBrains Mono', ui-monospace, monospace", hand: "'Caveat', 'Geist', cursive" };

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const clamp01 = v => clamp(v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Easings: in/out cubic, sine, a settle with a small overshoot. */
export const E = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
  back: t => { const c = 1.5; t = clamp(t); return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
/** 0→1 from `at` over `dur` seconds, eased. */
export const ramp = (t, at, dur, e = E.inOut) => e(clamp((t - at) / Math.max(1e-6, dur)));

/** Spring progress 0→1 starting `at` seconds. Overshoots slightly; use clamp01 for opacity. */
export const enter = (time, at = 0, { stiffness = 140, damping = 19 } = {}) => spring(time - at, { stiffness, damping });

/** Rise into place: sets opacity and a vertical offset (in vmin) from a 0→1 progress. */
export function rise(el, p, distance = 2.4) {
  el.style.opacity = clamp01(p);
  el.style.transform = `translateY(${(1 - p) * distance}vmin)`;
}

// ---------------------------------------------------------------- text

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Text with *emphasis* → HTML with <em>. Everything else is escaped. */
export const markup = text => escapeHtml(String(text ?? '')).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/**
 * Renders text into `el` as per-word spans (once per distinct text) and returns them. Emphasised
 * words keep their <em>; punctuation glued to an emphasised word stays on its line, and so does a
 * number with the word before or after it ("Linie 1", "35 Minuten").
 */
export function splitWords(el, text) {
  text = String(text ?? '');
  if (el.dataset.source === text) return [...el.querySelectorAll('.word')];
  el.dataset.source = text;
  const groups = [[]], figure = w => /^[-+]?\d[\d.,:]*%?$/.test(w ?? '');
  for (const part of markup(text).split(/(<em>.*?<\/em>)/)) {
    const em = part.startsWith('<em>'), body = em ? part.slice(4, -5) : part;
    const bits = body.split(/([ \t\n\r]+)/).filter(Boolean);
    bits.forEach((bit, i) => {
      if (/^[ \t\n\r]+$/.test(bit)) {
        if (i > 0 && i < bits.length - 1 && (figure(bits[i - 1]) || figure(bits[i + 1]))) groups[groups.length - 1].push(' ');
        else groups.push(bit, []);
        return;
      }
      groups[groups.length - 1].push(em ? `<em class="word">${bit}</em>` : `<span class="word">${bit}</span>`);
    });
  }
  el.innerHTML = groups.map(g => typeof g === 'string' ? g : g.length > 1 ? `<span class="glue">${g.join('')}</span>` : g.join('')).join('');
  return [...el.querySelectorAll('.word')];
}

/** Staggered word reveal starting at `at` seconds, `gap` seconds apart. */
export function revealWords(words, time, at = 0, gap = 0.055, distance = 1.8) {
  words.forEach((word, i) => rise(word, enter(time, at + i * gap, { stiffness: 170, damping: 20 }), distance));
}

/** Sets a plain text once (only when it changes). */
export function setText(el, text) {
  text = String(text ?? '');
  if (el.dataset.t !== text) { el.textContent = text; el.dataset.t = text; }
  return text;
}

/** Sets a text with *emphasis* once (only when it changes). */
export function setMarked(el, text) {
  text = String(text ?? '');
  if (el.dataset.t !== text) { el.innerHTML = markup(text); el.dataset.t = text; }
  return text;
}

/** A spec line: the template's {keys} replaced by their values, set in <b> (mono figures); once per text. */
export function setSpec(el, template, values = {}) {
  const text = String(template ?? ''), key = `${text}|${JSON.stringify(values)}`;
  if (el.dataset.t === key) return text;
  el.dataset.t = key;
  el.innerHTML = escapeHtml(text).replace(/\{(\w+)\}/g, (m, k) => (k in values ? `<b>${escapeHtml(String(values[k]))}</b>` : m));
  return text;
}

/** Shrinks font-size (vmin) until `el` fits `width` px and `lines` lines (call after setting text). */
export function fitText(el, { max, min = max * 0.5, width, lines = 3 } = {}) {
  let size = max;
  el.style.fontSize = `${size}vmin`;
  const lh = () => parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
  while (size > min && (el.scrollWidth > width + 1 || el.offsetHeight > lh() * lines + 1)) { size -= 0.25; el.style.fontSize = `${size}vmin`; }
  return size;
}

/** Fits once per text, size and width. */
export function fitOnce(el, opts) {
  const key = `${el.dataset.source ?? el.textContent}|${opts.max}|${Math.round(opts.width)}|${opts.lines}`;
  if (el.dataset.fit === key) return;
  fitText(el, opts);
  el.dataset.fit = key;
}

/**
 * Like fitText, in px, for type on the board (where the world's 1 px is 1 mm): shrinks font-size
 * from `max` until `el` fits `width` and `lines` lines (and `height`, when given).
 */
export function fitPx(el, { max, min = max * 0.5, width, lines = 3, height = Infinity, step = 0.5 } = {}) {
  let size = max;
  el.style.fontSize = `${size}px`;
  const lh = () => parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
  while (size > min && (el.scrollWidth > width + 0.5 || el.offsetHeight > lh() * lines + 0.5 || el.offsetHeight > height)) { size -= step; el.style.fontSize = `${size}px`; }
  return size;
}

/** fitPx once per text, size and width. */
export function fitPxOnce(el, opts) {
  const key = `${el.dataset.source ?? el.textContent}|${opts.max}|${Math.round(opts.width)}|${opts.lines}|${opts.height ?? ''}`;
  if (el.dataset.fit === key) return parseFloat(el.style.fontSize);
  const size = fitPx(el, opts);
  el.dataset.fit = key;
  return size;
}

/** A list prop: items split on '|' (or new lines), trimmed, empty ones dropped. */
export const list = v => String(v ?? '').split(/[|\n]/).map(s => s.trim()).filter(Boolean);

/** German-style number: 1.234,5 (the locale of the page). */
export const fmt = (v, decimals = 0, locale = document.documentElement.lang || 'de') =>
  Number(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** A number counting from `from` to `to` by p, padded with figure spaces to its final width. */
export function countTo(p, to, { decimals = 0, from = 0 } = {}) {
  const end = fmt(to, decimals), now = fmt(from + (to - from) * clamp01(p), decimals);
  return now.length < end.length ? ' '.repeat(end.length - now.length) + now : now;
}

/** Parses a number prop that may use a decimal comma. */
export const num = (v, def = 0) => { const n = parseFloat(String(v ?? '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(n) ? n : def; };

/** The frame box of an element, as an actor {id, x, y, w, h}. */
export function actorOf(id, el) {
  const r = el.getBoundingClientRect();
  return { id, x: r.left, y: r.top, w: r.width, h: r.height };
}

/** The format of a frame: wide (16:9), tall (9:16) or square, and `u` = 1 vmin in px. */
export function formatOf(W, H) {
  const a = W / H;
  return { wide: a > 1.2, tall: a < 0.8, square: a >= 0.8 && a <= 1.2, u: Math.min(W, H) / 100, W, H, name: a > 1.2 ? 'wide' : a < 0.8 ? 'tall' : 'square' };
}

/** Picks a value per format: pick(F, {wide, tall, square}). */
export const pick = (F, o) => o[F.name] ?? o.wide;

/**
 * Like a memo, but builds again when the frame size or the key changes (Studio switching formats or
 * props): a drawing set up at one size is wrong at another.
 */
export function bySize(build, extra = () => '') {
  let built = null, key = '';
  return context => {
    const k = `${context.width}x${context.height}/${extra(context)}`;
    if (k !== key) { built = build(context); key = k; }
    return built;
  };
}

/** A '#rrggbb' colour prop, or the default. */
export const hex = (v, def) => (/^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : def);
