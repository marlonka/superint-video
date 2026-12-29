/**
 * Canonical shared scene kit for Superint Video presets and custom scenes.
 * Every function is a pure function of time/frame and its arguments so seeking backwards or
 * jumping gives the exact same picture as playback.
 */
import { interpolate, ease, spring, random, cameraPath } from './scene.js';

export { interpolate, ease, spring, random, cameraPath };

const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
/** Theme colors from theme.css, e.g. color('accent'). */
export const color = name => (css ? css.getPropertyValue(`--${name}`).trim() : '') || name;

export const clamp01 = v => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- review

/**
 * Check camera for close-ups with `superint-video review --camera x,y,zoom`. Spread into the
 * scene's props; `checkCamera(props)` is null for the film camera, else {x, y, z}: the scene
 * point that lands in the frame centre, and the magnification.
 */
export const checkCameraProps = {
  camX: { type: 'number', default: 0, label: 'Check camera x' },
  camY: { type: 'number', default: 0, label: 'Check camera y' },
  camZ: { type: 'number', default: 0, min: 0, label: 'Check camera zoom (0 = film camera)' },
};
export const checkCamera = props => (props.camZ > 0 ? { x: props.camX, y: props.camY, z: props.camZ } : null);

/** The check camera for DOM and SVG scenes: moves the whole body. Call last in render. */
export function frameCheckCamera(props, width, height) {
  const cam = checkCamera(props);
  document.body.style.transformOrigin = '0 0';
  document.body.style.transform = cam
    ? `translate(${width / 2 - cam.x * cam.z}px, ${height / 2 - cam.y * cam.z}px) scale(${cam.z})`
    : '';
}

// ---------------------------------------------------------------- motion

/** Spring progress 0→1 starting `at` seconds. Overshoots slightly; use clamp01 for opacity. */
export const enter = (time, at = 0, { stiffness = 120, damping = 16 } = {}) =>
  spring(time - at, { stiffness, damping });

/** Smooth 0→1 between two times (seconds), eased. */
export const between = (time, from, to, easing = ease.inOutCubic) =>
  interpolate(time, [from, to], [0, 1], { ease: easing });

/** Fade in after `inAt`, out before `outAt` (seconds). Omit outAt to stay visible. */
export const visible = (time, inAt, outAt = Infinity, length = 0.35) =>
  Math.min(
    between(time, inAt, inAt + length, ease.outCubic),
    outAt === Infinity ? 1 : 1 - between(time, outAt - length, outAt, ease.inCubic),
  );

/** Anticipation curve: slight wind-up dip before accelerating smoothly into 1. */
export function anticipate(t, dip = 0.14) {
  const u = clamp01(t);
  return u * u * ((1 + dip * 3.5) * u - dip * 3.5) + (u > 0.25 ? (1 - u) * 0 : 0);
}

/** Controlled overshoot-and-settle curve (0 -> ~1+amount -> 1) without ringing. */
export function overshoot(t, amount = 0.12) {
  const u = clamp01(t);
  const k = 1 - u;
  return 1 - k * k * k * Math.cos(u * Math.PI * 1.5) + Math.sin(u * Math.PI) * amount * k;
}

/** Rhythmic stagger helper: returns eased 0..1 progress for item `index`. */
export const stagger = (time, index, { at = 0, gap = 0.06, duration = 0.45, easing = ease.outCubic } = {}) =>
  between(time, at + index * gap, at + index * gap + duration, easing);

/** Punchy cue envelope synchronized to a narration/music beat at `at` seconds. */
export function beat(time, at, { attack = 0.05, release = 0.35 } = {}) {
  const dt = time - at;
  if (dt <= 0) return 0;
  if (dt < attack) return ease.outCubic(dt / attack);
  return Math.max(0, 1 - ease.outCubic((dt - attack) / Math.max(1e-4, release)));
}

/** Multi-keyframe camera rig with optional organic breathing drift and subtle handheld inertia. */
export function cameraRig(keys, time, { driftX = 0, driftY = 0, hand = 0, seed = 'cam' } = {}) {
  const p = cameraPath(keys, time);
  const p1 = random(seed, 1) * Math.PI * 2, p2 = random(seed, 2) * Math.PI * 2;
  const hx = hand ? (Math.sin(time * 0.9 + p1) * 0.65 + Math.sin(time * 2.1 + p2) * 0.35) * hand : 0;
  const hy = hand ? (Math.cos(time * 0.75 + p2) * 0.65 + Math.sin(time * 1.85 + p1) * 0.35) * hand : 0;
  return { x: p.x + driftX * time + hx, y: p.y + driftY * time + hy, z: p.z };
}

/** Rise into place: sets opacity and a vertical offset (in vmin) from a 0→1 progress. */
export function rise(el, p, distance = 4) {
  el.style.opacity = clamp01(p);
  el.style.transform = `translateY(${(1 - p) * distance}vmin)`;
}

/** Pop in from a point: scale with spring overshoot. */
export function pop(el, p, origin = '50% 50%') {
  el.style.opacity = clamp01(p * 3);
  el.style.transformOrigin = origin;
  el.style.transform = `scale(${Math.max(0, p)})`;
}

/** Slow, continuous camera drift for a .stage element. Keeps still frames alive. */
export function drift(el, time, { zoom = 0.012, x = 0, y = -0.15, start = 1 } = {}) {
  el.style.transform = `translate(${x * time}vmin, ${y * time}vmin) scale(${start + zoom * time})`;
}

/**
 * Project a stack of painted planes with a single camera. Each element covers
 * the viewport at rest, depth = 1 is the subject, larger depths recede.
 * Camera x/y are relative to the frame centre in pixels, z is magnification.
 * Leave a bleed margin on travelling backgrounds.
 */
export function parallax(layers, { x, y, z }, { focus = 1, aperture = 0 } = {}) {
  const travel = 1 - 1 / z;
  for (const { el, depth } of layers) {
    if (!(depth > travel && depth > 0 && z > 0 && focus > travel)) {
      throw new Error('Keep the camera in front of every layer and its focus plane');
    }
    const distance = depth - travel;
    const blur = Math.max(0, aperture) * Math.abs(1 / distance - 1 / (focus - travel));
    el.style.transformOrigin = '50% 50%';
    el.style.transform = `translate(${-x / distance}px, ${-y / distance}px) scale(${depth / distance})`;
    el.style.filter = blur > 0.1 ? `blur(${blur * distance / depth}px)` : 'none';
  }
}

/** Gentle deterministic floating offset in vmin; each seed has its own phase. */
export function bob(seed, time, amplitude = 0.8, period = 4) {
  const phase = random(seed, 1) * Math.PI * 2;
  const w = (Math.PI * 2) / period;
  return [Math.sin(time * w * 0.7 + phase) * amplitude * 0.6, Math.sin(time * w + phase) * amplitude];
}

// ---------------------------------------------------------------- text

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Text with *emphasis* → HTML with <em>. Everything else is escaped. */
export const markup = text => escapeHtml(text).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/**
 * Renders text into `el` as per-word spans (once per distinct text) and returns them.
 * Emphasized words keep their <em>. Punctuation glued to an emphasized word ("*Tanz*,") stays
 * on its line: the pieces share a non-breaking `.glue` span.
 */
export function splitWords(el, text) {
  if (el.dataset.source === text) return [...el.querySelectorAll('.word')];
  el.dataset.source = text;
  const groups = [[]];
  for (const part of markup(text).split(/(<em>.*?<\/em>)/)) {
    const em = part.startsWith('<em>');
    const body = em ? part.slice(4, -5) : part;
    body.split(/(\s+)/).forEach(bit => {
      if (!bit) return;
      if (/^\s+$/.test(bit)) { groups.push(bit, []); return; }
      groups[groups.length - 1].push(em ? `<em class="word">${bit}</em>` : `<span class="word">${bit}</span>`);
    });
  }
  el.innerHTML = groups
    .map(g => (typeof g === 'string' ? g : g.length > 1 ? `<span class="glue">${g.join('')}</span>` : g.join('')))
    .join('');
  return [...el.querySelectorAll('.word')];
}

/** Staggered word reveal starting at `at` seconds, `gap` seconds apart. */
export function revealWords(words, time, at = 0, gap = 0.07, distance = 2.4) {
  words.forEach((word, i) => rise(word, enter(time, at + i * gap, { stiffness: 160, damping: 18 }), distance));
}

/** Shrinks font-size until `el` fits its box (call after setting text). */
export function fitText(el, { max, min = max * 0.5, width = el.parentElement.clientWidth * 0.92, lines = 3 } = {}) {
  el.style.textWrap = 'balance';
  const padding = () => {
    const cs = getComputedStyle(el);
    return (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  };
  const fits = size => {
    el.style.fontSize = `${size}vmin`;
    const leading = parseFloat(getComputedStyle(el).lineHeight) || el.offsetHeight;
    return el.scrollWidth <= Math.ceil(width) + 1 && el.offsetHeight - padding() <= leading * lines + 1;
  };
  if (fits(max)) return max;
  let lo = 0, hi = Math.ceil((max - min) * 4);
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(min + mid / 4)) lo = mid;
    else hi = mid;
  }
  const fitted = min + lo / 4;
  el.style.fontSize = `${fitted}vmin`;
  return fitted;
}

/** Locale-formatted count from `from` to `to` driven by progress p. */
export function count(p, from, to, { decimals = 0, locale = document.documentElement.lang || 'de' } = {}) {
  const value = from + (to - from) * clamp01(p);
  return value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// ---------------------------------------------------------------- SVG & utilities

const NS = 'http://www.w3.org/2000/svg';
/** Creates an SVG element: el('circle', {r: 10}, parent). */
export function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

/**
 * Sets viewBox to the composition size so SVG units equal output pixels. Pass the render
 * context's width/height: the document may not be laid out when the module first runs.
 * `u` is 1vmin in pixels.
 */
export function fitSvg(svg, w, h) {
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  return { w, h, u: Math.min(w, h) / 100, portrait: h > w };
}

/**
 * Builds a scene's resources once per composition size (`bySize(ctx => ...)`), rebuilding cleanly
 * if Studio switches aspect ratio, or chooses a layout table entry when called as
 * `bySize(width, height, { wide, tall, square })`.
 */
export function bySize(build, height, table) {
  if (typeof build === 'function') {
    const extraKey = typeof height === 'function' ? height : null;
    let key = '', built = null;
    return context => {
      const k = extraKey ? `${context.width}x${context.height}|${extraKey(context)}` : `${context.width}x${context.height}`;
      if (k !== key) { key = k; built = build(context); }
      return built;
    };
  }
  const aspect = build / Math.max(1, height);
  return aspect > 1.2 ? table.wide : aspect < 0.8 ? table.tall : (table.square ?? table.wide);
}

/** Smooth continuous camera glide between two values with gentle ease-in-out. */
export const glide = (time, from, to, start = 0, duration = 6) =>
  from + (to - from) * between(time, start, start + duration, ease.inOutCubic);

/**
 * Builds a scene's layout once, on the first frame, from the composition size:
 * `const layout = once(ctx => {...})` then `const L = layout(context)` in render.
 */
export function once(build) {
  let built = null;
  return context => (built ??= build(context));
}

/** Mixes a hex color toward black (amount<0) or white (amount>0). */
export function shade(hex, amount) {
  const digits = hex.replace('#', '');
  const n = parseInt(digits.length === 3 ? digits.replace(/./g, c => c + c) : digits, 16);
  const target = amount < 0 ? 0 : 255, t = Math.abs(amount);
  const ch = s => Math.round(((n >> s) & 255) * (1 - t) + target * t);
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Ink along a sampled SVG path, in its local coordinate system. The broad
 * middle tapers at lift-off. The profile belongs to the whole mark, so
 * earlier segments don't change width while the tip advances.
 */
export function pressureStroke(ctx, path, progress, { width = 4, spacing = 1.5, pressure } = {}) {
  const length = path.getTotalLength(), end = length * clamp01(progress);
  if (!(end > 0) || !(width > 0)) return;
  const left = [], right = [];
  const step = Math.max(0.25, spacing);
  const reach = Math.min(step, length / 2);
  for (let d = 0; ; d = Math.min(end, d + step)) {
    const p = path.getPointAtLength(d);
    const a = path.getPointAtLength(Math.max(0, d - reach));
    const b = path.getPointAtLength(Math.min(length, d + reach));
    const u = d / length, angle = Math.atan2(b.y - a.y, b.x - a.x);
    const load = pressure ? pressure(u, angle) : 0.16 + 0.84 * Math.sin(Math.PI * u ** 0.8) ** 0.55;
    const r = 0.5 * width * Math.max(0, load);
    const dx = Math.sin(angle) * r, dy = Math.cos(angle) * r;
    left.push([p.x - dx, p.y + dy]);
    right.push([p.x + dx, p.y - dy]);
    if (d === end) break;
  }
  const ink = new Path2D();
  ink.moveTo(...left[0]);
  for (const pt of left) ink.lineTo(...pt);
  for (const pt of right.reverse()) ink.lineTo(...pt);
  ink.closePath();
  ctx.fill(ink);
}

/** Prepares a path for draw(): dash length = path length. */
export function drawable(path) {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length} ${length}`;
  path.dataset.length = length;
  return path;
}
export function draw(path, p) {
  path.style.strokeDashoffset = Number(path.dataset.length) * (1 - clamp01(p));
}
