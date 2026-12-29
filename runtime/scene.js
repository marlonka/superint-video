import { encodeCanvasToYuv420p } from './gpu-yuv.js';
import { applyAutoCinema } from './cinema.js';

/** Superint Video scene API. Motion is evaluated from absolute project frames. */
export const ease = Object.freeze({
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
  outQuint: t => 1 - (1 - t) ** 5,
});

/** Piecewise numeric interpolation. Input is clamped unless options.clamp=false. */
export function interpolate(value, input, output, options = {}) {
  if (input.length !== output.length || input.length < 2 || input.some((v, i) => i && v <= input[i - 1])) {
    throw new Error('interpolate requires equal arrays and strictly increasing input values');
  }
  let i = 0;
  while (i < input.length - 2 && value > input[i + 1]) i++;
  let progress = (value - input[i]) / (input[i + 1] - input[i]);
  if (options.clamp !== false) progress = Math.max(0, Math.min(1, progress));
  return output[i] + (output[i + 1] - output[i]) * (options.ease || ease.linear)(progress);
}

/**
 * Shape-preserving motion through [time, {x, y, z}] keys. Position is the
 * world point at the centre of the frame, z is magnification. Smooth each
 * channel independently so a sideways pan can continue through a zoom hold.
 */
export function cameraPath(keys, time) {
  if (!keys.length || keys.some(([t, p], i) => !Number.isFinite(t) || (i && t <= keys[i - 1][0])
    || !Number.isFinite(p?.x) || !Number.isFinite(p?.y) || !Number.isFinite(p?.z) || p.z <= 0)) {
    throw new Error('cameraPath requires increasing times, finite positions and positive zoom');
  }
  if (time <= keys[0][0]) return { ...keys[0][1] };
  const last = keys.length - 1;
  if (time >= keys[last][0]) return { ...keys[last][1] };
  let i = 0;
  while (time > keys[i + 1][0]) i++;
  if (time === keys[i + 1][0]) return { ...keys[i + 1][1] };
  const duration = k => keys[k + 1][0] - keys[k][0];
  const dt = duration(i), t = (time - keys[i][0]) / dt;
  const channel = get => {
    const value = k => get(keys[k][1]);
    const slope = k => (value(k + 1) - value(k)) / duration(k);
    const tangent = k => {
      if (k === 0 || k === last) return 0;
      const a = slope(k - 1), b = slope(k);
      if (a * b <= 0) return 0; // a hold or a change of direction
      // Weighted harmonic mean for unequally spaced keys.
      const u = 2 * duration(k) + duration(k - 1);
      const v = duration(k) + 2 * duration(k - 1);
      return (u + v) / (u / a + v / b);
    };
    return value(i) + (value(i + 1) - value(i)) * t * t * (3 - 2 * t)
      + dt * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
  };
  return { x: channel(p => p.x), y: channel(p => p.y), z: Math.exp(channel(p => Math.log(p.z))) };
}

/** Analytic damped spring. time is seconds; result approaches 1 from 0. */
export function spring(time, { mass = 1, stiffness = 140, damping = 22 } = {}) {
  if (mass <= 0 || stiffness <= 0 || damping < 0) throw new Error('Invalid spring parameters');
  if (time <= 0) return 0;
  const w = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass));
  if (Math.abs(z - 1) < 1e-6) return 1 - Math.exp(-w * time) * (1 + w * time);
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * time) * (Math.cos(wd * time) + z * w / wd * Math.sin(wd * time));
  }
  const r1 = -w * (z - Math.sqrt(z * z - 1)), r2 = -w * (z + Math.sqrt(z * z - 1));
  return 1 - (r2 * Math.exp(r1 * time) - r1 * Math.exp(r2 * time)) / (r2 - r1);
}

/** Stable random value [0,1) from a string/number seed and optional integer index. */
export function random(seed, index = 0) {
  const value = `${seed}:${index}`;
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  h += h << 13; h ^= h >>> 7; h += h << 3; h ^= h >>> 17; h += h << 5;
  return (h >>> 0) / 4294967296;
}

/**
 * Review data a render may return: {actors: [{id, x, y, w, h, target?}]}, boxes in scene pixels.
 * `target` names an actor the box must enclose (a highlight and what it marks).
 */
export function validateActors(result) {
  const actors = result?.actors;
  if (actors == null) return [];
  if (!Array.isArray(actors)) throw new Error('render() actors must be an array');
  return actors.map((actor, index) => {
    const { id, x, y, w, h, target } = actor || {};
    if (typeof id !== 'string' || !id) throw new Error(`Actor ${index} requires an id`);
    if (![x, y, w, h].every(Number.isFinite) || w < 0 || h < 0) throw new Error(`Actor ${id} requires finite x, y and non-negative w, h`);
    if (target === undefined) return { id, x, y, w, h };
    if (typeof target !== 'string' || !target) throw new Error(`Actor ${id} target must be an actor id`);
    return { id, x, y, w, h, target };
  });
}

/**
 * Where the scene shows its text props, so Studio can let the user click a text and retype it.
 * A text is the element marked data-prop="key", else the innermost element whose text is
 * exactly the prop's value. Hidden and fully transparent elements are left out; each element
 * counts once. HTML inside a canvas is drawn wherever the scene puts it, so it has no place to
 * click. Boxes are in scene pixels: [{prop, x, y, w, h}].
 */
export function textBoxes(root, definitions, props, styleOf = element => getComputedStyle(element)) {
  const keys = Object.entries(definitions || {}).filter(([, prop]) => prop.type === 'text').map(([key]) => key);
  if (!root || !keys.length) return [];
  const plain = text => String(text ?? '').replace(/\s+/g, ' ').trim();
  const elements = [];
  (function walk(element) {
    for (const child of element.children || []) {
      if (child.localName === 'canvas') continue;
      elements.push(child); walk(child);
    }
  })(root);
  // The words themselves, not the block around them: a paragraph is as wide as the page.
  const measure = element => {
    const range = element.ownerDocument?.createRange?.();
    if (range) {
      range.selectNodeContents(element);
      const box = range.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) return box;
    }
    return element.getBoundingClientRect();
  };
  const shown = element => {
    const box = measure(element);
    if (!(box.width > 0 && box.height > 0)) return null;
    let alpha = 1;
    for (let node = element; node; node = node.parentElement) {
      const style = styleOf(node);
      if (style.display === 'none' || style.visibility === 'hidden') return null;
      alpha *= Number(style.opacity ?? 1);
    }
    return alpha < 0.05 ? null : box;
  };
  const claimed = new Set();
  const boxes = [];
  for (const key of keys) {
    let element = elements.find(item => item.getAttribute?.('data-prop') === key);
    const value = plain(props?.[key]);
    if (!element && value) {
      const matches = elements.filter(item => !claimed.has(item) && plain(item.textContent) === value);
      element = matches.find(item => !matches.some(other => other !== item && item.contains(other)));
    }
    if (!element || claimed.has(element)) continue;
    const box = shown(element);
    if (!box) continue;
    claimed.add(element);
    boxes.push({ prop: key, x: box.left, y: box.top, w: box.width, h: box.height });
  }
  return boxes;
}

/** What this scene needs and this browser lacks, in words for the person who renders. */
const missing = [];
/**
 * Says that the browser cannot do what the scene is built on. The preview goes on with the
 * scene's fallback; a snapshot, check or render stops with the message, so no film is made
 * without its picture.
 */
export function reportMissing(message) {
  if (!missing.includes(message)) missing.push(message);
}

/** Whether the frame being drawn is for Studio's preview, where someone watches, or for a capture. */
let preview = false;
export const previewing = () => preview;

let definition = null;
function validateProp(key, prop, value) {
  const expectedType = prop.type === 'number' ? 'number' : prop.type === 'boolean' ? 'boolean' : 'string';
  if (typeof value !== expectedType || expectedType === 'number' && !Number.isFinite(value)) throw new Error(`Prop ${key} requires ${prop.type}`);
  if (prop.type === 'number' && (prop.min !== undefined && value < prop.min || prop.max !== undefined && value > prop.max)) throw new Error(`Prop ${key} is outside its min/max range`);
  if (prop.type === 'color' && typeof CSS !== 'undefined' && !CSS.supports('color', value)) throw new Error(`Prop ${key} requires a CSS color`);
}
export function defineScene(scene) {
  if (definition) throw new Error('Only one defineScene call is supported per document');
  if (!scene || typeof scene.render !== 'function') throw new Error('defineScene requires render(context)');
  for (const [key, prop] of Object.entries(scene.props || {})) {
    if (!['text', 'number', 'color', 'boolean'].includes(prop.type)) throw new Error(`Invalid prop type: ${key}`);
    validateProp(key, prop, prop.default);
  }
  definition = scene;
}

const deadline = (promise, label, ms = 15000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  Promise.resolve(promise).then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
});
/** Resolves once the document has gone through two animation frames: what was set before is painted. */
const painted = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/** The film's main font while the user has chosen one this scene has, else null. */
let filmFont = null;
/** The scene's own `--font`, read before the film's choice replaces it. */
let styleFont = null;
const loadedFamilies = new Map();
const familyOf = face => face.family.replace(/^['"]|['"]$/g, '');

/**
 * The font list for text a scene sets itself (canvas, WebGL, SVG attributes): the film's main
 * font when the user chose one, ahead of `fallback`. CSS takes the same choice through
 * `var(--font)`.
 */
export function fontFamily(fallback = 'system-ui, sans-serif') {
  return filmFont ? `"${filmFont}", ${fallback}` : fallback;
}

/**
 * Puts the film's font into `--font` before a frame, with every face of it loaded, so no frame
 * shows a stand-in. A family this scene does not have leaves the scene's own font.
 */
async function useFilmFont(family) {
  const root = document.documentElement;
  if (styleFont === null) styleFont = getComputedStyle(root).getPropertyValue('--font').trim();
  const faces = typeof family === 'string' ? [...document.fonts].filter(face => familyOf(face) === family) : [];
  filmFont = faces.length ? family : null;
  if (!filmFont) return root.style.removeProperty('--font');
  root.style.setProperty('--font', `"${filmFont}", ${styleFont || 'system-ui, sans-serif'}`);
  if (!loadedFamilies.has(filmFont)) loadedFamilies.set(filmFont, Promise.all(faces.map(face => face.load())));
  await deadline(loadedFamilies.get(filmFont), `Font ${filmFont}`);
}

async function assetReadiness(checkAll = true) {
  if (checkAll || document.fonts.status === 'loading') {
    await deadline(document.fonts.ready, 'Font loading');
    const failedFonts = [...document.fonts].filter(font => font.status === 'error');
    if (failedFonts.length) throw new Error(`Font failed: ${failedFonts.map(font => font.family).join(', ')}`);
  }
  if (!checkAll) return;
  await Promise.all([...document.images].map(async img => {
    try { await deadline(img.decode(), `Image ${img.getAttribute('src') || ''}`); }
    catch (error) { throw new Error(`Image failed: ${img.getAttribute('src') || ''}: ${error.message}`); }
  }));
  if (document.querySelector('video, audio')) throw new Error('Scene video/audio elements are unsupported. Add media as manifest clips.');
  for (const animation of document.getAnimations()) {
    if (animation.playState === 'running') throw new Error('Uncontrolled animation. Pause animation and set its currentTime inside render(context).');
  }
}

function isTransparentCss(color) {
  if (!color || color === 'transparent') return true;
  const m = color.match(/^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)$/);
  return m ? Number(m[1]) <= 0.001 : false;
}

/**
 * Returns the single full-stage `<canvas>` if this scene can be captured directly on the GPU
 * without missing any visible DOM/SVG overlays, CSS transforms, or filters.
 */
function findDirectCanvas(width, height) {
  if (!document.body || (width & 7) !== 0 || (height & 3) !== 0) return null;
  const rootStyle = getComputedStyle(document.documentElement);
  const bodyStyle = getComputedStyle(document.body);
  if (rootStyle.transform !== 'none' || bodyStyle.transform !== 'none'
    || rootStyle.filter !== 'none' || bodyStyle.filter !== 'none') return null;

  const canvases = [...document.body.querySelectorAll('canvas')].filter(c => {
    const s = getComputedStyle(c);
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.001;
  });
  let target = window.__superintDirectCanvas;
  if (target && (!document.body.contains(target) || !canvases.includes(target))) target = null;
  if (!target) {
    if (canvases.length !== 1) return null;
    target = canvases[0];
  }
  const cStyle = getComputedStyle(target);
  if (cStyle.transform !== 'none' || cStyle.filter !== 'none' || Math.abs(Number(cStyle.opacity) - 1) > 0.001) return null;
  const rect = target.getBoundingClientRect();
  if (Math.abs(rect.left) > 1 || Math.abs(rect.top) > 1
    || Math.abs(rect.width - width) > 1.5 || Math.abs(rect.height - height) > 1.5) return null;

  const ancestors = new Set();
  for (let p = target.parentElement; p; p = p.parentElement) ancestors.add(p);

  const SKIP = new Set(['script', 'style', 'link', 'meta', 'title', 'noscript', 'template']);
  const stack = [...document.body.children];
  while (stack.length) {
    const node = stack.pop();
    if (node === target || target.contains(node)) continue;
    const tag = node.localName;
    if (SKIP.has(tag)) continue;
    const s = getComputedStyle(node);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) <= 0.001) continue;
    if (ancestors.has(node)) {
      if (s.transform !== 'none' || s.filter !== 'none' || Math.abs(Number(s.opacity) - 1) > 0.001) return null;
      for (const ch of node.children) stack.push(ch);
      continue;
    }
    // Any visible element outside the canvas that draws pixels or text disqualifies direct capture.
    const r = node.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'iframe') return null;
    if (!isTransparentCss(s.backgroundColor) || s.backgroundImage !== 'none'
      || (parseFloat(s.borderTopWidth) > 0 && !isTransparentCss(s.borderTopColor))
      || (parseFloat(s.borderBottomWidth) > 0 && !isTransparentCss(s.borderBottomColor))) return null;
    const textVisible = !isTransparentCss(s.color) || (s.textShadow && s.textShadow !== 'none')
      || (parseFloat(s.webkitTextStrokeWidth) > 0 && !isTransparentCss(s.webkitTextStrokeColor));
    if (textVisible) {
      for (const child of node.childNodes) {
        if (child.nodeType === 3 && child.nodeValue && child.nodeValue.trim().length > 0) return null;
      }
    }
    for (const ch of node.children) stack.push(ch);
  }
  const bg = !isTransparentCss(bodyStyle.backgroundColor) ? bodyStyle.backgroundColor : null;
  return { canvas: target, bg };
}

// Static HTML also receives this module from the project server.
if (typeof window !== 'undefined' && window.parent !== window) {
  let nonce = null;
  const startupErrors = [];
  const parentOrigin = new URL(document.URL).origin;
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
  const post = (message, transfer) => parent.postMessage({ source: 'superint-scene', nonce, ...message }, parentOrigin, transfer);
  // The preview server's address says nothing to the reader: a project file reads as its path.
  // The player loads a scene from under a path of its own, in front of `/asset/`.
  const projectRoot = document.URL.split('/asset/')[0] + '/asset/';
  const plain = text => String(text).replaceAll(projectRoot, '').replaceAll(`${parentOrigin}/asset/`, '').replaceAll(parentOrigin, '');
  let serial = Promise.resolve();
  let domDirty = true;
  let lastFont = undefined;
  let cachedDirect = undefined;
  let directCheckedFrame = -1;
  const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === 'childList') {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1) { domDirty = true; cachedDirect = undefined; return; }
        }
        if (m.removedNodes.length) { cachedDirect = undefined; }
      } else if (m.attributeName === 'src' || m.attributeName === 'href') {
        domDirty = true;
        return;
      } else if (m.attributeName === 'class' || m.attributeName === 'hidden') {
        cachedDirect = undefined;
      }
    }
  }) : null;
  loaded.then(() => {
    if (observer && document.documentElement) {
      observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'href', 'class', 'hidden'] });
    }
  });
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== parentOrigin || event.data?.source !== 'superint-player') return;
    const message = event.data;
    if (message.action === 'initialize' && nonce === null && typeof message.nonce === 'string') nonce = message.nonce;
    if (message.nonce !== nonce || nonce === null) return;
    if (!['initialize', 'frame'].includes(message.action)) return;
    serial = serial.then(async () => {
      try {
        await deadline(loaded, 'Document loading');
        // What went wrong before the player asked, as it was recorded: wrapped in a new Error, it
        // would read "Error: Error: …".
        if (startupErrors.length) {
          const recorded = startupErrors.join('\n');
          throw Object.assign(new Error(recorded), { stack: recorded });
        }
        await deadline(definition?.ready, 'Scene initialization');
        if (message.action === 'initialize') {
          await assetReadiness(true);
          domDirty = true;
          post({ type: 'initialized', requestId: message.requestId, propDefinitions: definition?.props || {} });
          return;
        }
        const context = message.context;
        if (!context || !Number.isInteger(context.frame) || !Number.isFinite(context.time)) throw new Error('Invalid frame context');
        preview = context.preview === true;
        if (!preview && missing.length) throw new Error(missing.join(' '));
        const props = Object.fromEntries(Object.entries(definition?.props || {}).map(([key, value]) => [key, value.default]));
        Object.assign(props, context.props || {});
        for (const [key, prop] of Object.entries(definition?.props || {})) validateProp(key, prop, props[key]);
        if (context.font !== lastFont) {
          await useFilmFont(context.font);
          lastFont = context.font;
          domDirty = true;
        }
        const actors = validateActors(await deadline(definition?.render({ ...context, props }), 'render(context)'));
        if (window.__superintCinemaConfig) {
          applyAutoCinema(context.width, context.height, context.time);
        }
        const needFullCheck = domDirty;
        if (needFullCheck) {
          // A layout read applies the author's style changes and so starts any font they need;
          // the frame waits for it, and a second read flushes the result before the capture.
          document.documentElement.getBoundingClientRect();
          await assetReadiness(true);
          document.documentElement.getBoundingClientRect();
          domDirty = false;
        } else {
          await assetReadiness(false);
        }
        // Zero-copy GPU ImageBitmap fast path for WebCodecs hardware encoding (zero readPixels!).
        if (context.directBitmap) {
          if (cachedDirect === undefined || needFullCheck) {
            cachedDirect = findDirectCanvas(context.width, context.height);
          }
          if (cachedDirect && typeof createImageBitmap === 'function') {
            const bitmap = await createImageBitmap(cachedDirect.canvas);
            post({
              type: 'frame',
              requestId: message.requestId,
              frame: context.frame,
              actors,
              texts: [],
              bitmap,
              bg: cachedDirect.bg || context.bg || '#101113',
            }, [bitmap]);
            return;
          }
        }
        // Zero-PNG GPU YUV420p fast path fallback when WebCodecs hardware encoder is unavailable.
        if (context.directYuv) {
          if (cachedDirect === undefined || needFullCheck) {
            cachedDirect = findDirectCanvas(context.width, context.height);
          }
          if (cachedDirect) {
            const yuv = encodeCanvasToYuv420p(
              cachedDirect.canvas,
              context.width,
              context.height,
              cachedDirect.bg || context.bg || '#101113',
              context.clipOpacity ?? 1
            );
            if (yuv) {
              post({ type: 'frame', requestId: message.requestId, frame: context.frame, actors, texts: [], yuv: yuv.buffer }, [yuv.buffer]);
              return;
            }
          }
        }
        // The scene paints in a process of its own, and the capture photographs the page as soon
        // as the frame is reported: a heavy frame (3D, filters, many layers) was then sometimes not
        // there yet, and the shot came out empty. Two of the scene's own animation frames mean it
        // has painted this one. The preview shows whatever arrives, so it does not wait.
        if (!preview) await deadline(painted(), 'Painting the frame');
        // Only the paused preview asks where the texts are, to let the user retype them.
        const texts = context.texts ? textBoxes(document.body, definition?.props, props) : [];
        post({ type: 'frame', requestId: message.requestId, frame: context.frame, actors, texts });
      } catch (error) {
        post({ type: 'error', requestId: message.requestId, message: plain(error?.stack || error) });
      }
    });
  });
  const recordError = text => { const message = plain(text); if (!nonce) startupErrors.push(message); else post({ type: 'error', message }); };
  window.addEventListener('error', event => recordError(`${event.message} (${event.filename}:${event.lineno})`));
  window.addEventListener('unhandledrejection', event => recordError(String(event.reason?.stack || event.reason)));
}
