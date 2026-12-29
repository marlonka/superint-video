import { solidYuv420p } from './gpu-yuv.js';

const stage = document.querySelector('#stage');
const errorElement = document.querySelector('#error');
let manifest, layers = [], frame = 0, playing = false, generation = 0, requestSequence = 0;
let propDefinitions = {}, pendingSeek = null, draining = false, rafId = 0;
let audioContext = null, audioNodes = [], audioBuffers = new Map(), clockStart = 0, clockFrame = 0, playEpoch = 0;
let readyPromise, reloadWork = null;
const sceneRequests = new Map();
const errors = [];
const studioOrigin = window.SUPERINT_STUDIO_ORIGIN || null;
const captureMode = new URLSearchParams(location.search).get('capture') === '1';
const fps = () => manifest.fps.num / manifest.fps.den;
const seconds = value => value * manifest.fps.den / manifest.fps.num;
const assetUrl = src => '/asset/' + src.split('/').map(encodeURIComponent).join('/');
// A scene is closed in and cannot say who it is. It lives under a path only this player knows,
// so what it refers to beside itself is answered and the same request from a website is not.
const sceneUrl = src => (window.SUPERINT_SCENES || '') + assetUrl(src);
const timeout = (promise, label, ms = 20000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  Promise.resolve(promise).then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
});
const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const state = () => ({ frame, playing, durationFrames: manifest?.durationFrames || 0, propDefinitions, actors: placed('actors'), texts: placed('texts'), errors: [...errors] });
// Boxes in stage pixels: the clip transform turns about the stage centre, like the layer's CSS.
// `actors` are the scene's review boxes, `texts` where it shows its text props.
function placed(kind) {
  if (!manifest) return [];
  const cx = manifest.width / 2, cy = manifest.height / 2;
  return layers.flatMap(layer => (layer[kind] || []).map(box => {
    const t = layer.clip.transform || {}, s = t.scale ?? 1, r = (t.rotation || 0) * Math.PI / 180;
    const corners = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]
      .map(([x, y]) => [cx + (t.x || 0) + s * ((x - cx) * Math.cos(r) - (y - cy) * Math.sin(r)), cy + (t.y || 0) + s * ((x - cx) * Math.sin(r) + (y - cy) * Math.cos(r))]);
    const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { ...box, clipId: layer.clip.id, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }));
}
function post(type, extra = {}) {
  if (studioOrigin && parent !== window) parent.postMessage({ source: 'superint-player', type, ...state(), ...extra }, studioOrigin);
}
function report(error, clip) {
  // A scene's error carries the scene's name for whoever reads it alone; here the name stands apart.
  const named = clip ? `${clip.src} [${clip.id}]` : '', said = error?.message || String(error);
  const message = named && said.startsWith(`${named}: `) ? said.slice(named.length + 2) : said;
  const diagnostic = { severity: 'error', code: 'RUNTIME', message, ...(clip ? { clipId: clip.id, path: clip.src } : {}) };
  errors.push(diagnostic);
  if (errors.length > 100) errors.shift();
  errorElement.textContent = (clip ? `${named}\n` : '') + message;
  errorElement.style.display = 'block';
  post('error', diagnostic);
}
function fit() {
  if (!manifest) return;
  stage.style.width = manifest.width + 'px'; stage.style.height = manifest.height + 'px';
  stage.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / manifest.width, innerHeight / manifest.height)})`;
}
addEventListener('resize', fit);

function sceneRequest(layer, action, context) {
  const requestId = ++requestSequence;
  return timeout(new Promise((resolve, reject) => {
    sceneRequests.set(requestId, { resolve, reject, layer });
    layer.element.contentWindow.postMessage({ source: 'superint-player', nonce: layer.nonce, action, requestId, context }, '*');
  }), `Scene ${layer.clip.src}`, 20000).finally(() => sceneRequests.delete(requestId));
}
addEventListener('message', event => {
  const message = event.data;
  if (message?.source === 'superint-scene') {
    const layer = layers.find(value => value.element.contentWindow === event.source && value.nonce === message.nonce);
    if (!layer || event.origin !== 'null') return;
    const request = sceneRequests.get(message.requestId);
    if (message.type === 'error') {
      // What the scene threw, under the scene's name, without the "Error: " every stack starts with.
      // The scene's trace is part of these words; the player's own would only repeat them.
      const failure = new Error(`${layer.clip.src} [${layer.clip.id}]: ${String(message.message).replace(/^Error: /, '')}`);
      failure.stack = '';
      if (request) request.reject(failure); else report(failure, layer.clip);
    } else if (request && request.layer === layer) {
      if (message.type === 'initialized') propDefinitions[layer.clip.id] = message.propDefinitions || {};
      request.resolve(message);
    }
    return;
  }
  if (!studioOrigin || event.source !== parent || event.origin !== studioOrigin || message?.source !== 'superint-studio') return;
  const run = async () => {
    if (message.action === 'reload') { await reload(); return; }
    await readyPromise;
    switch (message.action) {
      case 'seek': pause(); await seek(message.frame); break;
      // Silent: the picture alone, while the user speaks over it into a microphone.
      case 'play': await play(message.silent === true); break;
      // Paused, the picture is drawn once more with the places of its texts (see evaluate).
      case 'pause': pause(); await seek(frame); break;
    }
  };
  run().catch(report);
});

function trackFor(clip) { return manifest.tracks.find(track => track.id === clip.track); }
function visible(clip, at) {
  return !clip.hidden && !trackFor(clip)?.hidden && at >= clip.startFrame && at < clip.startFrame + clip.durationFrames;
}
function opacity(clip, at) {
  const local = at - clip.startFrame;
  const fadeIn = clip.fadeInFrames ? Math.min(1, local / clip.fadeInFrames) : 1;
  const fadeOut = clip.fadeOutFrames ? Math.min(1, (clip.durationFrames - local) / clip.fadeOutFrames) : 1;
  return (clip.opacity ?? 1) * Math.max(0, fadeIn) * Math.max(0, fadeOut);
}
async function makeLayer(clip) {
  const wrapper = document.createElement('div'); wrapper.className = 'layer'; wrapper.dataset.clip = clip.id;
  const element = document.createElement(clip.type === 'scene' ? 'iframe' : 'img');
  const layer = { clip, wrapper, element, nonce: crypto.randomUUID(), loadedFrame: null };
  // Chrome pauses a hidden cross-origin frame: no animation frames and no bitmap decode, so a scene
  // waiting on either would time out. Keep it visible at opacity 0 until the first frame decides.
  wrapper.style.visibility = 'visible'; wrapper.style.opacity = '0';
  wrapper.append(element); stage.append(wrapper); layers.push(layer);
  if (clip.type === 'scene') {
    element.setAttribute('sandbox', 'allow-scripts'); element.title = clip.id;
    element.style.width = manifest.width + 'px'; element.style.height = manifest.height + 'px';
    await timeout(new Promise((resolve, reject) => {
      element.onload = resolve; element.onerror = () => reject(new Error(`Unable to load ${clip.src}`));
      element.src = sceneUrl(clip.src);
    }), `Scene ${clip.src} load`);
    await sceneRequest(layer, 'initialize');
  } else if (clip.type === 'image') {
    element.src = assetUrl(clip.src);
    await timeout(element.decode(), `Image ${clip.src}`);
  }
  return layer;
}
async function load() {
  const response = await fetch('/manifest', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Manifest loading failed: ${response.status}`);
  manifest = await response.json();
  stage.style.background = manifest.background || '#101113'; fit();
  const ordered = manifest.clips.filter(clip => clip.type !== 'audio').map((clip, index) => ({ clip, index }))
    .sort((a, b) => manifest.tracks.findIndex(track => track.id === a.clip.track) - manifest.tracks.findIndex(track => track.id === b.clip.track) || a.index - b.index);
  // Create in paint order; iframe readiness is independent. When several fail, as when one scene
  // is used by many clips, the first in paint order names the failure, not whichever came first.
  const settled = await Promise.allSettled(ordered.map(({ clip }) => makeLayer(clip).catch(error => { report(error, clip); throw error; })));
  const failed = settled.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
}
async function evaluate(at, expectedGeneration) {
  await Promise.all(layers.map(async layer => {
    const clip = layer.clip;
    if (!visible(clip, at)) { layer.actors = []; layer.texts = []; return; }
    const local = at - clip.startFrame + (clip.sourceOffsetFrames || 0);
    try {
      if (clip.type === 'scene') {
        if (captureMode) {
          const transform = clip.transform || {};
          layer.wrapper.style.visibility = 'visible';
          layer.wrapper.style.opacity = opacity(clip, at);
          layer.wrapper.style.transform = `translate(${transform.x || 0}px, ${transform.y || 0}px) scale(${transform.scale ?? 1}) rotate(${transform.rotation || 0}deg)`;
        } else if (layer.wrapper.style.visibility === 'hidden') {
          layer.wrapper.style.opacity = '0';
          layer.wrapper.style.visibility = 'visible';
        }
        const reply = await sceneRequest(layer, 'frame', { frame: local, time: seconds(local), fps: manifest.fps, width: manifest.width, height: manifest.height, props: clip.props || {}, font: manifest.font || null, preview: !captureMode, texts: !captureMode && !playing });
        layer.actors = reply.actors || [];
        layer.texts = reply.texts || [];
      } else if (clip.type === 'video' && layer.loadedFrame !== local) {
        const image = new Image();
        image.src = `/frame/${encodeURIComponent(clip.id)}/${local}.png`;
        await timeout(image.decode(), `Video ${clip.src} frame ${local}`);
        // Never let a stale decode overwrite a more recent requested frame.
        if (expectedGeneration !== generation) return;
        layer.element.src = image.src;
        await timeout(layer.element.decode(), `Video ${clip.src} display`);
        layer.loadedFrame = local;
      }
    } catch (error) { report(error, clip); throw error; }
  }));
  if (expectedGeneration !== generation) return false;
  for (const layer of layers) {
    const clip = layer.clip, transform = clip.transform || {};
    // visibility, not display: inactive scenes keep their layout, so render() can measure text.
    layer.wrapper.style.visibility = visible(clip, at) ? 'visible' : 'hidden';
    layer.wrapper.style.opacity = opacity(clip, at);
    layer.wrapper.style.transform = `translate(${transform.x || 0}px, ${transform.y || 0}px) scale(${transform.scale ?? 1}) rotate(${transform.rotation || 0}deg)`;
  }
  await paint();
  if (expectedGeneration !== generation) return false;
  frame = at; post('state'); return true;
}
// One evaluator; newest scrub request replaces queued work. All callers settle.
function seek(requestedFrame) {
  if (!Number.isFinite(requestedFrame)) return Promise.reject(new Error('seek(frame) requires a finite frame number'));
  const target = Math.max(0, Math.min(manifest.durationFrames - 1, Math.round(requestedFrame)));
  const currentGeneration = ++generation;
  return new Promise((resolve, reject) => {
    if (pendingSeek) pendingSeek.resolve({ superseded: true });
    pendingSeek = { target, generation: currentGeneration, resolve, reject };
    if (!draining) drain();
  });
}
async function drain() {
  draining = true;
  while (pendingSeek) {
    const current = pendingSeek; pendingSeek = null;
    try { const committed = await evaluate(current.target, current.generation); current.resolve({ frame, superseded: !committed }); }
    catch (error) { current.reject(error); }
  }
  draining = false;
}
function stopAudio() {
  for (const node of audioNodes) { try { node.source.stop(); } catch {} node.source.disconnect(); node.gain.disconnect(); node.fadeOut.disconnect(); }
  audioNodes = [];
}
function pause() {
  playing = false; playEpoch++; cancelAnimationFrame(rafId); stopAudio(); post('state');
}
async function audioBuffer(src) {
  if (!audioBuffers.has(src)) {
    audioBuffers.set(src, (async () => {
      const response = await fetch(assetUrl(src));
      if (!response.ok) throw new Error(`Audio loading failed: ${src}`);
      if (Number(response.headers.get('Content-Length')) > 134217728) throw new Error(`Preview audio exceeds 128 MiB: ${src}. Use a shorter local source.`);
      const data = await response.arrayBuffer();
      if (data.byteLength > 134217728) throw new Error(`Preview audio exceeds 128 MiB: ${src}`);
      return audioContext.decodeAudioData(data);
    })());
  }
  return audioBuffers.get(src);
}
function audibleClips() {
  return manifest.clips.filter(clip => (clip.type === 'audio' || clip.type === 'video' && clip.includeAudio) && !clip.muted && !clip.hidden && !trackFor(clip)?.muted && !trackFor(clip)?.hidden && clip.startFrame + clip.durationFrames > frame);
}
async function play(silent = false) {
  if (playing) return;
  if (captureMode) throw new Error('Playback is disabled during frame capture; use seek(frame).');
  const epoch = ++playEpoch;
  const clips = silent ? [] : audibleClips();
  if (!audioContext) audioContext = new AudioContext();
  await timeout(audioContext.resume(), 'Audio playback permission', 5000);
  const buffers = await Promise.all(clips.map(clip => timeout(audioBuffer(clip.src), `Audio ${clip.src}`, 30000)));
  if (epoch !== playEpoch) return;
  stopAudio(); clockFrame = frame; clockStart = audioContext.currentTime + 0.06; playing = true;
  clips.forEach((clip, index) => {
    const local = Math.max(0, frame - clip.startFrame), start = clockStart + seconds(Math.max(0, clip.startFrame - frame));
    const duration = seconds(clip.durationFrames - local), offset = seconds((clip.sourceOffsetFrames || 0) + local);
    const source = audioContext.createBufferSource(), gain = audioContext.createGain(), fadeOut = audioContext.createGain();
    source.buffer = buffers[index]; source.connect(gain); gain.connect(fadeOut); fadeOut.connect(audioContext.destination);
    const amplitude = clip.gain ?? 1;
    gain.gain.setValueAtTime(amplitude * (clip.fadeInFrames ? Math.min(1, local / clip.fadeInFrames) : 1), start);
    if (clip.fadeInFrames > local) gain.gain.linearRampToValueAtTime(amplitude, start + seconds(clip.fadeInFrames - local));
    fadeOut.gain.setValueAtTime(clip.fadeOutFrames ? Math.min(1, (clip.durationFrames - local) / clip.fadeOutFrames) : 1, start);
    if (clip.fadeOutFrames) {
      const fadeStart = clip.durationFrames - clip.fadeOutFrames;
      if (fadeStart > local) fadeOut.gain.setValueAtTime(1, start + seconds(fadeStart - local));
      fadeOut.gain.linearRampToValueAtTime(0, start + duration);
    }
    source.start(start, offset, duration); audioNodes.push({ source, gain, fadeOut });
  });
  post('state');
  async function tick() {
    if (!playing || epoch !== playEpoch) return;
    const target = clockFrame + Math.max(0, Math.floor((audioContext.currentTime - clockStart) * fps()));
    try {
      if (target >= manifest.durationFrames) { pause(); await seek(manifest.durationFrames - 1); return; }
      if (target !== frame) await seek(target);
    } catch (error) { pause(); report(error); return; }
    if (playing && epoch === playEpoch) rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);
}
async function reloadOnce() {
  pause(); generation++;
  if (pendingSeek) { pendingSeek.resolve({ superseded: true }); pendingSeek = null; }
  // Finish any scene bridge work before replacing iframe instances.
  while (draining) await new Promise(resolve => setTimeout(resolve, 10));
  layers = []; stage.replaceChildren(); propDefinitions = {}; errors.length = 0; errorElement.style.display = 'none';
  audioBuffers.clear();
  await load(); await seek(frame); post('ready'); return state();
}
function reload() {
  const previous = reloadWork || readyPromise;
  const task = previous.catch(() => {}).then(reloadOnce);
  reloadWork = task; readyPromise = task; window.__superint.ready = task;
  return task.finally(() => { if (reloadWork === task) reloadWork = null; });
}
function identityTransform(t) {
  return !t || (!(t.x || 0) && !(t.y || 0) && !(t.rotation || 0) && (t.scale ?? 1) === 1);
}

let cachedSolidYuv = null;
function getSolidYuv() {
  if (!cachedSolidYuv) cachedSolidYuv = solidYuv420p(manifest.width, manifest.height, manifest.background || '#101113');
  return cachedSolidYuv;
}

/**
 * Evaluates frame `at` on the GPU YUV420p fast path (zero PNG, zero rAF).
 * Returns `{ ok: true, yuv: ArrayBuffer | Uint8Array }` or `{ ok: false }` if DOM compositing is required.
 */
async function evaluateDirectYuv(at) {
  if (!manifest || (manifest.width & 7) !== 0 || (manifest.height & 3) !== 0) return { ok: false };
  const active = layers.filter(layer => visible(layer.clip, at));
  if (active.length === 0) return { ok: true, yuv: getSolidYuv() };
  if (active.length !== 1) return { ok: false };
  const layer = active[0], clip = layer.clip;
  if (clip.type !== 'scene' || !identityTransform(clip.transform)) return { ok: false };
  const local = at - clip.startFrame + (clip.sourceOffsetFrames || 0);
  if (layer.wrapper.style.visibility === 'hidden') {
    layer.wrapper.style.opacity = '0';
    layer.wrapper.style.visibility = 'visible';
  }
  const reply = await sceneRequest(layer, 'frame', {
    frame: local,
    time: seconds(local),
    fps: manifest.fps,
    width: manifest.width,
    height: manifest.height,
    props: clip.props || {},
    font: manifest.font || null,
    preview: false,
    texts: false,
    directYuv: true,
    clipOpacity: opacity(clip, at),
    bg: manifest.background || '#101113',
  });
  if (reply.yuv instanceof ArrayBuffer) {
    frame = at;
    return { ok: true, yuv: reply.yuv };
  }
  return { ok: false };
}

async function evaluateDirectBitmap(at) {
  if (!manifest) return { ok: false };
  const active = layers.filter(layer => visible(layer.clip, at));
  if (active.length === 0) return { ok: true, solid: true, opacity: 1 };
  if (active.length !== 1) return { ok: false };
  const layer = active[0], clip = layer.clip;
  if (clip.type !== 'scene' || !identityTransform(clip.transform)) return { ok: false };
  const op = opacity(clip, at);
  const local = at - clip.startFrame + (clip.sourceOffsetFrames || 0);
  if (layer.wrapper.style.visibility === 'hidden') {
    layer.wrapper.style.opacity = '0';
    layer.wrapper.style.visibility = 'visible';
  }
  const reply = await sceneRequest(layer, 'frame', {
    frame: local,
    time: seconds(local),
    fps: manifest.fps,
    width: manifest.width,
    height: manifest.height,
    props: clip.props || {},
    font: manifest.font || null,
    preview: false,
    texts: false,
    directBitmap: true,
    clipOpacity: op,
    bg: manifest.background || '#101113',
  });
  if (reply.bitmap) {
    frame = at;
    return { ok: true, bitmap: reply.bitmap, opacity: op, bg: reply.bg || manifest.background || '#101113' };
  }
  return { ok: false };
}

async function resolveWebCodecsConfig(codec, quality) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const w = manifest.width, h = manifest.height, rate = fps();
  const scale = (w * h * rate) / (1920 * 1080 * 30);
  const baseMbps = codec === 'x264' ? (quality === 'draft' ? 7 : 18) : (quality === 'draft' ? 5 : 12);
  const bitrate = Math.round(Math.max(2_500_000, Math.min(55_000_000, baseMbps * 1_000_000 * scale)));
  const candidates = codec === 'x264'
    ? ['avc1.640033', 'avc1.640032', 'avc1.64002a', 'avc1.4d002a']
    : ['hev1.1.6.L150.B0', 'hev1.1.6.L123.B0', 'hvc1.1.6.L123.B0'];
  for (const id of candidates) {
    const cfg = {
      codec: id,
      width: w,
      height: h,
      bitrate,
      framerate: rate,
      hardwareAcceleration: 'prefer-hardware',
      latencyMode: 'quality',
    };
    if (codec === 'x264') cfg.avc = { format: 'annexb' };
    else cfg.hevc = { format: 'annexb' };
    try {
      const sup = await VideoEncoder.isConfigSupported(cfg);
      if (sup?.supported) return cfg;
    } catch {}
  }
  return null;
}

/**
 * Checks whether every visual clip in the manifest can run on the zero-copy WebCodecs GPU path
 * (preferred) or zero-PNG GPU YUV420p path.
 */
async function probeFastPath(codec = 'x265', quality = 'final') {
  await readyPromise;
  if (!manifest || !window.SUPERINT_CAPTURE_TOKEN) return { fast: false, mode: 'png' };
  const visual = layers.map(l => l.clip);
  for (let i = 0; i < visual.length; i++) {
    const a = visual[i];
    if (a.hidden || trackFor(a)?.hidden) continue;
    if (a.type !== 'scene' || !identityTransform(a.transform)) return { fast: false, mode: 'png' };
    for (let j = i + 1; j < visual.length; j++) {
      const b = visual[j];
      if (b.hidden || trackFor(b)?.hidden) continue;
      if (a.startFrame < b.startFrame + b.durationFrames && b.startFrame < a.startFrame + a.durationFrames) {
        return { fast: false, mode: 'png' };
      }
    }
  }
  const sampleFrames = new Set([0]);
  if (manifest.durationFrames > 1) {
    sampleFrames.add(Math.floor(manifest.durationFrames / 2));
    sampleFrames.add(manifest.durationFrames - 1);
  }
  for (const clip of visual) {
    if (clip.hidden || trackFor(clip)?.hidden) continue;
    if (clip.startFrame < manifest.durationFrames) sampleFrames.add(clip.startFrame);
    const mid = clip.startFrame + Math.floor(clip.durationFrames / 2);
    if (mid < manifest.durationFrames) sampleFrames.add(mid);
  }
  // Prefer zero-copy WebCodecs hardware encoding when supported (zero readPixels, ~150-500+ fps).
  const wcCfg = await resolveWebCodecsConfig(codec, quality);
  if (wcCfg) {
    let ok = true;
    for (const f of sampleFrames) {
      const res = await evaluateDirectBitmap(f);
      if (res.bitmap) res.bitmap.close();
      if (!res.ok) { ok = false; break; }
    }
    if (ok && !errors.length) return { fast: true, mode: 'webcodecs', codec: wcCfg.codec };
    // Both WebCodecs and GPU-YUV require the same full-stage direct canvas; skip redundant YUV probe.
    return { fast: false, mode: 'png', ...(errors.length ? { errors: [...errors] } : {}) };
  }
  if ((manifest.width & 7) !== 0 || (manifest.height & 3) !== 0) return { fast: false, mode: 'png' };
  for (const f of sampleFrames) {
    const res = await evaluateDirectYuv(f);
    if (!res.ok) return { fast: false, mode: 'png' };
  }
  if (errors.length) return { fast: false, mode: 'png', errors: [...errors] };
  return { fast: true, mode: 'gpu-yuv' };
}

/**
 * Encodes contiguous frames [start, end) directly on the GPU via WebCodecs VideoEncoder into an
 * Annex-B HEVC/H.264 segment (starting with an IDR keyframe) and uploads the single compressed
 * segment to the local server. Zero readPixels, zero PNG, zero per-frame IPC.
 */
async function encodeWebCodecsSegment(workerId, start, end, codec, quality) {
  await readyPromise;
  const token = window.SUPERINT_CAPTURE_TOKEN;
  if (!token) throw new Error('Capture token missing');
  const cfg = await resolveWebCodecsConfig(codec, quality);
  if (!cfg) return { ok: false, fallbackAt: start };

  const w = manifest.width, h = manifest.height;
  const frameUs = 1_000_000 * manifest.fps.den / manifest.fps.num;
  const gop = Math.max(30, Math.round(fps() * 2));
  const chunks = [];
  let encoderError = null;
  const enc = new VideoEncoder({
    output: chunk => {
      const buf = new Uint8Array(chunk.byteLength);
      chunk.copyTo(buf);
      chunks.push(buf);
    },
    error: err => { encoderError = err; },
  });
  enc.configure(cfg);

  let comp = null, compCtx = null;
  const compositeFrame = (bm, op, bg) => {
    if (!comp) {
      comp = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
      compCtx = comp.getContext('2d');
    }
    compCtx.globalAlpha = 1;
    compCtx.fillStyle = bg || manifest.background || '#101113';
    compCtx.fillRect(0, 0, w, h);
    if (bm && op > 0.001) {
      compCtx.globalAlpha = Math.max(0, Math.min(1, op));
      compCtx.drawImage(bm, 0, 0, w, h);
    }
    return comp;
  };

  let lastProgress = performance.now();
  let count = 0;
  try {
    for (let f = start; f < end; f++) {
      if (encoderError) throw encoderError;
      const res = await evaluateDirectBitmap(f);
      if (errors.length) {
        if (res.bitmap) res.bitmap.close();
        throw new Error(`Runtime frame ${f}: ${JSON.stringify(errors)}`);
      }
      if (!res.ok) {
        if (res.bitmap) res.bitmap.close();
        try { enc.close(); } catch {}
        return { ok: false, fallbackAt: f, count };
      }
      const idx = f - start;
      const ts = Math.round(idx * frameUs);
      const dur = Math.round(frameUs);
      let source = res.bitmap;
      if (res.solid || res.opacity < 0.999 || (res.bitmap && (res.bitmap.width !== w || res.bitmap.height !== h))) {
        source = compositeFrame(res.bitmap, res.opacity, res.bg);
      }
      const vf = new VideoFrame(source, { timestamp: ts, duration: dur });
      if (res.bitmap) res.bitmap.close();
      enc.encode(vf, { keyFrame: idx === 0 || idx % gop === 0 });
      vf.close();
      count++;
      if (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 0));
      const now = performance.now();
      if (now - lastProgress >= 120 || f + 1 === end) {
        lastProgress = now;
        fetch(`/_progress/${token}/${workerId}/${count}`, { method: 'POST' }).catch(() => {});
      }
    }
    await enc.flush();
    if (encoderError) throw encoderError;
  } finally {
    try { enc.close(); } catch {}
  }

  const blob = new Blob(chunks, { type: 'application/octet-stream' });
  const upload = await fetch(`/_segment/${token}/${workerId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: blob,
  });
  if (!upload.ok) throw new Error(`Segment upload failed: ${upload.status}`);
  return { ok: true, count, bytes: blob.size, codec: cfg.codec };
}

/**
 * Renders frames [start, end) stepping by `step` directly on the GPU and streams raw BT.709
 * YUV420p frames over HTTP keep-alive to the local capture server, pipelining up to 2 uploads.
 */
async function captureRange(start, end, step) {
  await readyPromise;
  const token = window.SUPERINT_CAPTURE_TOKEN;
  if (!token) throw new Error('Capture token missing');
  const inflight = [];
  const flushOne = async () => {
    const res = await inflight.shift();
    if (!res.ok) throw new Error(`Capture upload failed: ${res.status}`);
  };
  let count = 0;
  for (let f = start; f < end; f += step) {
    const res = await evaluateDirectYuv(f);
    if (errors.length) throw new Error(`Runtime frame ${f}: ${JSON.stringify(errors)}`);
    if (!res.ok) {
      while (inflight.length) await flushOne();
      return { ok: false, fallbackAt: f, count };
    }
    inflight.push(fetch(`/_capture/${token}/${f}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: res.yuv,
    }));
    count++;
    if (inflight.length >= 2) await flushOne();
  }
  while (inflight.length) await flushOne();
  return { ok: true, count };
}

readyPromise = load().then(() => (captureMode ? state() : seek(0).then(() => state()))).then(s => { post('ready'); return s; });
readyPromise.catch(report);
window.__superint = {
  ready: readyPromise,
  seek: at => { pause(); return readyPromise.then(() => seek(at)); },
  play,
  pause,
  getState: state,
  reload,
  probeFastPath,
  encodeWebCodecsSegment,
  captureRange,
};
