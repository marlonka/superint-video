/**
 * white-model scene kit: the style-neutral helpers every scene shares (time, motion, text, data,
 * the sizes a world is built for). The medium is in city.js (the invented city), model.js (the
 * table, the model, the projector and the camera), engine.js with shaders.js (the renderer), plan.js
 * (what the projector casts) and stage.js (what every block does around its model). Every function
 * is a pure function of time and its arguments, so seeking backwards or jumping gives the same
 * picture as playback. From this project's simulation kit (presets/simulation/kit/kit.js).
 */
import { interpolate, ease, spring } from '/runtime/scene.js';

export { interpolate, ease, spring };

/** Await in defineScene({ready}) so the first frame never shows a fallback font. */
export const fontsReady = Promise.all(['500 1em "Jost"', '700 1em "Jost"', '400 1em "Geist"', '500 1em "Geist"']
  .map(f => document.fonts.load(f, 'Aa Ää Öß 0123'))).then(() => document.fonts.ready);

export const clamp01 = v => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- motion

/** Spring progress 0→1 starting `at` seconds. Overshoots slightly; use clamp01 for opacity. */
export const enter = (time, at = 0, { stiffness = 120, damping = 16 } = {}) => spring(time - at, { stiffness, damping });

/** Smooth 0→1 between two times (seconds), eased. */
export const between = (time, from, to, easing = ease.inOutCubic) => interpolate(time, [from, to], [0, 1], { ease: easing });

/** Rise into place: sets opacity and a vertical offset (in vmin) from a 0→1 progress. */
export function rise(el, p, distance = 3) {
  el.style.opacity = clamp01(p);
  el.style.transform = `translateY(${(1 - p) * distance}vmin)`;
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

/** Staggered word reveal starting at `at` seconds, `gap` seconds apart. */
export function revealWords(words, time, at = 0, gap = .06, distance = 2) {
  words.forEach((word, i) => rise(word, enter(time, at + i * gap, { stiffness: 170, damping: 19 }), distance));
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

/** Shrinks font-size (vmin) until `el` fits `width` px and `lines` lines (call after setting text). */
export function fitText(el, { max, min = max * .5, width, lines = 3 } = {}) {
  let size = max;
  el.style.fontSize = `${size}vmin`;
  const lh = () => parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
  while (size > min && (el.scrollWidth > width + 1 || el.offsetHeight > lh() * lines + 1)) { size -= .25; el.style.fontSize = `${size}vmin`; }
  return size;
}

/** The largest size (vmin) of each kind of text, per frame shape (body[data-f]). */
export const SIZE = {
  title: { wide: 8.6, tall: 10.4, square: 5.8 },
  line: { wide: 6.4, tall: 7.8, square: 4.6 },
  head: { wide: 5, tall: 6.2, square: 4.1 },
  figure: { wide: 13, tall: 17, square: 9.5 },
};
/** Fits el (its text set first) to its column at the size of its kind, once per text and frame shape. */
export function fit(el, kind, lines, key = el.dataset.source ?? el.textContent) {
  const f = document.body.dataset.f || 'wide';
  if (el.dataset.fit === key + f) return;
  fitText(el, { max: SIZE[kind][f], width: el.parentElement.clientWidth, lines });
  el.dataset.fit = key + f;
}

/**
 * "Name: value | Name: value" → [{name, value}]: the data a block is given. A value may use a decimal
 * comma; an entry without a number gets NaN.
 */
export const pairs = text => String(text ?? '').split('|').map(x => x.trim()).filter(Boolean).map(x => {
  const i = x.lastIndexOf(':'), name = (i < 0 ? x : x.slice(0, i)).trim(), v = i < 0 ? '' : x.slice(i + 1).trim();
  return { name, value: parseFloat(v.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) };
});

/** German number formatting: 1.234,5 */
export const fmt = (v, decimals = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** The frame box of an element, as an actor {id, x, y, w, h}. */
export function actorOf(id, el) {
  const r = el.getBoundingClientRect();
  return { id, x: r.left, y: r.top, w: r.width, h: r.height };
}

/**
 * Like a memo, but builds again when the frame size or the key changes (Studio switching formats or
 * props): a WebGL world made at one size is wrong at another.
 */
export function bySize(build, extra = () => '') {
  let built = null, key = '';
  return context => {
    const k = `${context.width}x${context.height}/${extra(context)}`;
    if (k !== key) { built = build(context); key = k; }
    return built;
  };
}
