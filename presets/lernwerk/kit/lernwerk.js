/**
 * Lernwerk kit: helpers for lessons that show an interface on a white page. Every function is a
 * pure function of its arguments, so seeking backwards or jumping gives the same picture as
 * playback.
 *
 * - span, keyed, cameraAt, applyCamera, toScreen: eased progress, keyframes, one camera with
 *   log-scale zoom over one workspace
 * - enter, leave, press: how things arrive, go and get pressed (short, no bounce)
 * - typist, streamer: text typed into a field with a caret, an answer that streams in word by word
 * - mark: the highlighter sweep; caretOn: the caret's blink
 * - h, icon, composer, message, fileChip, tag, hud: the parts of the interface as real HTML
 */
import { cameraPath, interpolate, ease, random } from '/runtime/scene.js';

export { interpolate, ease, random };

/** Await in defineScene({ready}) so no frame shows a fallback font. */
export const fontsReady = Promise.all(
  ['400 16px Geist', '500 16px Geist', '600 16px Geist', '400 16px "JetBrains Mono"']
    .map(font => document.fonts.load(font)),
).then(() => document.fonts.ready);

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const lerp = (a, b, p) => a + (b - a) * p;

/** Eases from 0 to 1: `out` for entrances, `inOut` for moves and cameras, `in` for exits. */
export const eases = {
  out: p => 1 - (1 - p) ** 4,
  soft: p => 1 - (1 - p) ** 3,
  inOut: p => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  travel: p => (p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2),
  in: p => p ** 3,
  snap: p => 1 - (1 - p) ** 6,
  linear: p => p,
};

/** Progress from 0 to 1 of `time` between `from` and `to`, eased. */
export function span(time, from, to, easing = eases.inOut) {
  if (to <= from) return time >= to ? 1 : 0;
  return easing(clamp01((time - from) / (to - from)));
}

/** In at `a` over `len`, out before `b` over `outLen`: 0..1..0. Omit b to stay. */
export function during(time, a, b = Infinity, len = 0.4, outLen = 0.28) {
  const i = span(time, a, a + len, eases.out);
  return b === Infinity ? i : Math.min(i, 1 - span(time, b - outLen, b, eases.in));
}

/** A value from keyframes `[[time, value], …]`, eased between neighbours, held outside. */
export function keyed(keys, time, easing = eases.inOut) {
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (time <= t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, span(time, t0, t1, easing));
    }
  }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- camera

/**
 * A camera from keyframes `[[time, {x, y, z}], …]`: the world point (x, y) sits in the frame's
 * centre at zoom z. Zoom moves on a log scale, so a push feels even from wide to close. A key may
 * carry its own ease as a third entry.
 */
export function cameraAt(keys, time, easing) {
  // Continuous tracking by default. Keep explicit easing and cut keys exact.
  if (!easing && keys.length > 2 && keys.every(([t, , ease], i) => !ease && (!i || keys[i - 1][0] < t))) {
    return cameraPath(keys, time);
  }
  easing ??= eases.travel;
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b, e] = keys[i];
    if (time <= t1) {
      const [t0, a] = keys[i - 1];
      const p = span(time, t0, t1, e || easing);
      return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), z: a.z * (b.z / a.z) ** p };
    }
  }
  return keys[keys.length - 1][1];
}

/** A hold that never stands still: creeps in by `rate` per second from `since`. */
export const creep = (cam, time, since, rate = 0.006) => ({ ...cam, z: cam.z * (1 + rate * Math.max(0, time - since)) });

/** Points a world element through the camera (its transform-origin must be 0 0). */
export function applyCamera(el, cam, width, height) {
  el.style.transform = `translate(${(width / 2 - cam.x * cam.z).toFixed(3)}px, ${(height / 2 - cam.y * cam.z).toFixed(3)}px) scale(${cam.z.toFixed(5)})`;
}

/** A world box as the camera shows it on screen. */
export const toScreen = (box, cam, width, height) => ({
  x: width / 2 + (box.x - cam.x) * cam.z,
  y: height / 2 + (box.y - cam.y) * cam.z,
  w: (box.w || 0) * cam.z,
  h: (box.h || 0) * cam.z,
});

/** The camera that frames a world box with `margin` screen pixels around it. */
export function frame(box, width, height, margin = 120) {
  const z = Math.min((width - 2 * margin) / box.w, (height - 2 * margin) / box.h);
  return { x: box.x + box.w / 2, y: box.y + box.h / 2, z };
}

/**
 * A camera whose frame edges lie on chosen lines of the world: `left` or `right` (world x) or a
 * centre `x`, and `top` or `bottom` (world y) or a centre `y`. `foot` is the height the lesson
 * counter covers at the lower edge, in screen pixels: `bottom` is the line its upper edge lies on,
 * and a centre `y` is the middle of what stays visible above it (`foot: 0` for a frame without
 * the counter). `at(zoom)` is the same frame at another zoom, so a creep keeps the chosen edges
 * where they are and never drags a line of the page across the frame's border.
 */
export function framed(z, edges, { width = 1920, height = 1080, foot = 88 } = {}) {
  const at = zoom => ({
    x: edges.left != null ? edges.left + width / 2 / zoom : edges.right != null ? edges.right - width / 2 / zoom : edges.x,
    y: edges.bottom != null ? edges.bottom - (height / 2 - foot) / zoom : edges.top != null ? edges.top + height / 2 / zoom : edges.y + foot / 2 / zoom,
    z: zoom,
    at,
  });
  return at(z);
}

/**
 * Camera keys for `cameraAt` from stations `[arrive, camera, travel, cap]`: the camera is there at
 * `arrive` after `travel` seconds on the way, and creeps in by `rate` a second (at most by the
 * factor `cap`) until it leaves for the next station, or until `end` after the last one. A camera
 * made by `framed` keeps its edges while it creeps.
 */
export function stations(route, end, rate = 0.005) {
  const keys = [];
  route.forEach(([at, cam, , cap = 1.03], i) => {
    const next = route[i + 1];
    const leave = next ? Math.max(at + 0.05, next[0] - next[2]) : end;
    const z = cam.z * Math.min(cap, 1 + rate * (leave - at));
    keys.push([at, cam, eases.travel], [leave, cam.at ? cam.at(z) : { ...cam, z }, eases.linear]);
  });
  return keys;
}

/** Check camera for `review --camera x,y,zoom`: spread into the scene's props. */
export const checkCameraProps = {
  camX: { type: 'number', default: 0, label: 'Check camera x' },
  camY: { type: 'number', default: 0, label: 'Check camera y' },
  camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
};
export const checkCamera = props => (props.camZ > 0 ? { x: props.camX, y: props.camY, z: props.camZ } : null);

// ---------------------------------------------------------------- arrive, leave, press

/** Arrive: fade in and settle from `y` pixels below (p from 0 to 1). No overshoot. */
export function enter(el, p, { y = 22, scale = 1, x = 0 } = {}) {
  el.style.opacity = clamp01(p * 1.25).toFixed(4);
  const s = lerp(scale, 1, p);
  el.style.transform = `translate(${((1 - p) * x).toFixed(2)}px, ${((1 - p) * y).toFixed(2)}px)${scale !== 1 ? ` scale(${s.toFixed(4)})` : ''}`;
}

/** Leave: fade out and lift a little (p from 0 on screen to 1 gone). */
export function leave(el, p, { y = -14 } = {}) {
  el.style.opacity = (1 - p).toFixed(4);
  el.style.transform = `translateY(${(p * y).toFixed(2)}px)`;
}

/** Arrive at `a`, leave before `b`, in one call. Returns the visibility 0..1. */
export function show(el, time, a, b = Infinity, { y = 22, len = 0.42, outLen = 0.26, outY = -12 } = {}) {
  const pin = span(time, a, a + len, eases.out);
  const pout = b === Infinity ? 0 : span(time, b - outLen, b, eases.in);
  el.style.opacity = (clamp01(pin * 1.25) * (1 - pout)).toFixed(4);
  el.style.transform = `translateY(${((1 - pin) * y + pout * outY).toFixed(2)}px)`;
  el.style.visibility = pin <= 0 || pout >= 1 ? 'hidden' : '';
  return Math.min(pin, 1 - pout);
}

/** A press at `at`: 0.1 s down to `depth`, then back. Returns the scale to apply. */
export function press(time, at, depth = 0.94) {
  const down = span(time, at, at + 0.1, eases.out);
  const up = span(time, at + 0.1, at + 0.34, eases.out);
  return lerp(1, depth, down - up);
}

/** The highlighter: sets --p on a .lw-mark, .lw-under or .lw-strike. */
export function mark(el, p) { el.style.setProperty('--p', clamp01(p).toFixed(4)); }

/** The caret blinks once a second and stays solid for `solid` seconds after the last key. */
export const caretOn = (time, lastKey = -9, solid = 0.5) => (time - lastKey < solid || (time % 1.06) < 0.56 ? 1 : 0);

// ---------------------------------------------------------------- text that arrives

/**
 * Typing into rich text. Prepare once with the finished HTML in `el`; then `type(n)` shows the
 * first n characters, with the caret after them, and hides parts that are still empty. Returns
 * `{length, type}`. Words wrap as they would in a real field.
 */
export function typist(el, { caret = true } = {}) {
  const nodes = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let total = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    // Keep the existing UTF-16 cue offsets, but hold a joined character
    // until the entire grapheme can be painted.
    const stops = Array.from(graphemes.segment(node.data), g => g.index);
    stops.push(node.data.length);
    nodes.push({ node, text: node.data, start: total, stops });
    total += node.data.length;
  }
  const mark = caret ? h('span', 'lw-caret') : null;
  let shown = -1;
  return {
    length: total,
    caret: mark,
    type(n, caretOpacity = 1) {
      n = Math.max(0, Math.min(total, Math.floor(n)));
      if (n !== shown) {
        shown = n;
        let last = nodes[0];
        for (const item of nodes) {
          const count = Math.max(0, Math.min(item.text.length, n - item.start));
          const end = item.stops.findLast(stop => stop <= count);
          item.node.data = item.text.slice(0, end);
          const parent = item.node.parentElement;
          if (parent !== el) parent.style.display = count === 0 && n <= item.start ? 'none' : '';
          if (count > 0 || item.start === 0) last = item;
        }
        if (mark && last) last.node.after(mark);
      }
      if (mark) mark.style.opacity = caretOpacity;
    },
  };
}

// Type complete graphemes. Both the caret and the camera's departure use
// this schedule, even for combining marks and emoji with multiple code points.
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
let schedule;
function typingSchedule(text, cps) {
  if (schedule?.text === text && schedule.cps === cps) return schedule;
  const keys = [];
  let duration = 0;
  for (const { index, segment } of graphemes.segment(text)) {
    const pause = /[,，]/u.test(segment) ? .12 : /[.:!?。！？\n]/u.test(segment) ? .2 : 0;
    // A little more finger travel at a word boundary. Fixed for every seek.
    const spacing = segment === ' ' ? .6 : 1 + .14 * Math.sin(index * 2.37);
    duration += spacing / cps + pause;
    keys.push({ time: duration, end: index + segment.length });
  }
  schedule = { text, cps, keys, duration };
  return schedule;
}

/** UTF-16 offset through the last fully typed glyph. */
export function typedCount(text, time, at, cps = 34) {
  const { keys } = typingSchedule(text, cps);
  let lo = 0, hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (at + keys[mid].time <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo ? keys[lo - 1].end : 0;
}

export function typedSeconds(text, cps = 34) {
  return typingSchedule(text, cps).duration;
}

/**
 * An answer that streams in. Prepare once with the finished HTML in `el`; `show(n)` reveals the
 * first n words (a fraction fades the newest ones in) and keeps blocks (list items, table rows,
 * headings, paragraphs) hidden until their first word arrives. Returns `{length, show}`.
 */
export function streamer(el, { fade = 4 } = {}) {
  const words = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node);
  for (const node of texts) {
    if (!node.data.trim()) continue;
    const frag = document.createDocumentFragment();
    for (const part of node.data.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(part); continue; }
      const w = h('span', 'w');
      w.textContent = part;
      frag.append(w);
      words.push(w);
    }
    node.replaceWith(frag);
  }
  const blocks = [...el.querySelectorAll('p, li, tr, h4, h3, table, .blk')].map(block => {
    const first = block.querySelector('.w');
    return { block, index: first ? words.indexOf(first) : 0 };
  });
  let shown = -1;
  return {
    length: words.length,
    show(n) {
      n = Math.max(0, Math.min(words.length + fade, n));
      if (Math.abs(n - shown) < 1e-4) return;
      shown = n;
      for (let i = 0; i < words.length; i++) words[i].style.opacity = clamp01((n - i) / fade).toFixed(3);
      for (const { block, index } of blocks) block.style.visibility = n > index ? '' : 'hidden';
    },
  };
}

// ---------------------------------------------------------------- HTML parts

/** A DOM element: h('div', 'lw-card', '<b>…</b>', parent). */
export function h(tag, cls = '', html = '', parent = null) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html) node.innerHTML = html;
  if (parent) parent.appendChild(node);
  return node;
}

/** Places an absolutely positioned element (left/top 0) on a box of world pixels. */
export function place(el, { x, y, w, h: height }) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (w != null) el.style.width = `${w}px`;
  if (height != null) el.style.height = `${height}px`;
}

const PATHS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrowUp: '<path d="M12 19V5.5M6 11.5l6-6 6 6"/>',
  arrowRight: '<path d="M5 12h13.5M12.5 6l6 6-6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  clip: '<path d="M20.2 11.3l-8 8a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>',
  doc: '<path d="M7 3h7.5L19 7.5V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3.2V8h4.8M9.5 12.5h6M9.5 16h6"/>',
  sheet: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.5h16M4 14.5h16M10 4v16"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>',
  check: '<path d="M5 12.6l4.4 4.4L19 7.4"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  chevronDown: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>',
  chevronRight: '<path d="M9.5 6.5l5.5 5.5-5.5 5.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  edit: '<path d="M11.5 4.5H7a2.5 2.5 0 0 0-2.5 2.5v10A2.5 2.5 0 0 0 7 19.5h10a2.5 2.5 0 0 0 2.5-2.5v-4.5"/><path d="M17.8 3.7a1.9 1.9 0 0 1 2.7 2.7l-8.3 8.3-3.6.9.9-3.6z"/>',
  sidebar: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/>',
  refresh: '<path d="M19.5 11a7.6 7.6 0 0 0-13.6-3.6L4.5 9M4.5 4.5V9H9M4.5 13a7.6 7.6 0 0 0 13.6 3.6l1.4-1.6M19.5 19.5V15H15"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.9 10.6c.9.8 1.4 1.4 1.4 2.4h5c0-1 .5-1.6 1.4-2.4A6 6 0 0 0 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
  book: '<path d="M12 6.5c-1.800-1.300-4.300-2-7.500-2v13c3.200 0 5.700.700 7.500 2 1.800-1.300 4.300-2 7.500-2v-13c-3.200 0-5.700.700-7.500 2zM12 6.500v13"/>',
  user: '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.5 20c1.2-3.6 4.2-5 7.5-5s6.3 1.4 7.5 5"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M2.8 19.5c1-3.1 3.4-4.4 6.2-4.4s5.2 1.3 6.2 4.4M15.5 5.6a3.3 3.3 0 0 1 0 5.8M17.6 15.4c1.8.5 3 1.8 3.6 4.1"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  layers: '<path d="M12 3.5l9 4.8-9 4.8-9-4.8zM3 12.6l9 4.8 9-4.8M3 16.8l9 4.8 9-4.8"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1" fill="currentColor"/><circle cx="4.6" cy="12" r="1" fill="currentColor"/><circle cx="4.6" cy="17.5" r="1" fill="currentColor"/>',
  chat: '<path d="M5 4.5h14A1.5 1.5 0 0 1 20.500 6v9.500A1.500 1.500 0 0 1 19 17h-7.500L7 20.500V17H5A1.500 1.500 0 0 1 3.500 15.500V6A1.500 1.500 0 0 1 5 4.500z"/>',
  shield: '<path d="M12 3l8 3v6c0 4.500-3.200 8-8 9-4.800-1-8-4.500-8-9V6z"/><path d="M8.600 12.200l2.400 2.400 4.400-4.800"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  dots: '<circle cx="5.500" cy="12" r="1.300" fill="currentColor"/><circle cx="12" cy="12" r="1.300" fill="currentColor"/><circle cx="18.500" cy="12" r="1.300" fill="currentColor"/>',
  thumb: '<path d="M7.500 11l3.300-6.500c1.600 0 2.700 1.300 2.400 2.900L12.700 10h5.100a2 2 0 0 1 2 2.400l-1.100 5.500a2 2 0 0 1-2 1.600H7.500zM7.500 11H4.500v8.500h3"/>',
  thumbDown: '<path d="M7.500 13l3.300 6.500c1.600 0 2.700-1.300 2.400-2.900L12.700 14h5.100a2 2 0 0 0 2-2.400l-1.100-5.500a2 2 0 0 0-2-1.600H7.500zM7.500 13H4.500V4.500h3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  flag: '<path d="M5.500 21V4M5.500 4.500h11l-2 4 2 4h-11"/>',
  share: '<path d="M12 14.500V4M8 7.500l4-4 4 4M5 12v6a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 18v-6"/>',
  wave: '<path d="M5.500 10.500v3M9.800 7v10M14.200 9.200v5.600M18.500 10.500v3"/>',
};

/** One icon family: 24-unit box, round joins, one stroke. `icon('plus', 34)` returns SVG markup. */
export function icon(name, size = 32, stroke = 1.9) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

/** Align the SVG tip with the world point even while pressing or zooming. */
export function pointAt(el, x, y, scale = 1) {
  el.style.transformOrigin = '12.5% 10.416667%';
  el.style.transform = `translate(${x}px, ${y}px) translate(-12.5%, -10.416667%) scale(${scale})`;
}

/** 24-unit pointer with its hotspot at (3, 2.5). */
export const cursorSvg = '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M3 2.500 19.500 13l-7.400 1.300 4.300 7.600-2.900 1.600-4.300-7.600L3.600 21Z" fill="#0d0d0d" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/></svg>';

/**
 * The input: a pill that grows with its text. Returns its parts:
 * `{el, field, files, send, plus, fit}`. Put the prompt's HTML into `field` and type it with typist().
 * The send button carries three signs: the arrow; a stop square shown while it has the class
 * `busy` (an answer is being written); a voice sign shown with the class `voice`. Give it the
 * class `off` while there is nothing to send.
 * Call `fit()` in every frame after the text is set: one line keeps the buttons beside the text;
 * several lines or a file put them in a row under it. Check in the live product which of the two
 * it does, and at what point.
 */
export function composer(parent, { placeholder = 'Type a message', mic = true } = {}) {
  const el = h('div', 'lw-composer', `
    <div class="files"></div>
    <div class="lw-round plus">${icon('plus', 36)}</div>
    <div class="field"><span class="ph">${placeholder}</span></div>
    <div class="tools">${mic ? `<div class="lw-round mic">${icon('mic', 34)}</div>` : ''}<div class="lw-round lw-send off">${icon('arrowUp', 36, 2.3)}${icon('stop', 34)}${icon('wave', 36, 2.5)}</div></div>`, parent);
  const field = el.querySelector('.field');
  const files = el.querySelector('.files');
  let oneLine = 0;
  return {
    el,
    field,
    files,
    send: el.querySelector('.lw-send'),
    plus: el.querySelector('.plus'),
    /** Decided in the one-row layout, so it cannot flip back and forth: does the text run past one line? */
    fit() {
      el.classList.remove('tall');
      if (!oneLine) oneLine = parseFloat(getComputedStyle(field).minHeight) || 68;
      const tall = files.offsetHeight > 0 || field.offsetHeight > oneLine + 14;
      el.classList.toggle('tall', tall);
      return tall;
    },
  };
}

/** A message in the thread: 'user' is a soft bubble on the right, 'ai' plain text on the left. */
export const message = (parent, kind, html) => h('div', `lw-msg ${kind}`, html, parent);

/** An attached file: `fileChip(parent, 'survey.pdf', 'PDF', 'doc', 'c-red')`. */
export const fileChip = (parent, name, kind, glyph = 'doc', colour = 'c-red') =>
  h('div', `lw-file ${colour}`, `<span class="ico">${icon(glyph, 36, 1.8)}</span><span><b>${name}</b><small>${kind}</small></span>`, parent);

/** A label that names what a colour means: `tag(parent, 'Goal', 'c-blue')`. */
export const tag = (parent, label, colour = 'c-ink') => h('span', `lw-tag ${colour}`, label, parent);

/**
 * The lesson counter along the bottom. `hud(parent, {course, steps})` returns
 * `set(index, progress, label)`: steps before `index` are full, step `index` is filled to
 * `progress`, and `label` names the lesson.
 */
export function hud(parent, { course = '', steps = 5 } = {}) {
  const el = h('div', 'lw-hud', `<span class="course">${course}</span><span class="sep">${icon('chevronRight', 22, 2.2)}</span><span class="now"></span><span class="grow"></span><span class="count"></span><span class="steps">${'<i></i>'.repeat(steps)}</span>`, parent);
  const bars = [...el.querySelectorAll('.steps i')];
  const now = el.querySelector('.now');
  const sep = el.querySelector('.sep');
  const count = el.querySelector('.count');
  return {
    el,
    set(index, progress, label = '') {
      // the running step never shows less than a round dot (the bar's own height), so a lesson
      // that has just begun reads as begun and not as a speck on the track
      bars.forEach((bar, i) => bar.style.setProperty('--p', i < index ? 1 : i === index ? Math.max(0.11, clamp01(progress)) : 0));
      now.textContent = label;
      sep.style.visibility = label ? '' : 'hidden';
      count.textContent = index >= 0 && index < steps ? `${index + 1} / ${steps}` : '';
    },
  };
}
