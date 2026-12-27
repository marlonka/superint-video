// What happens when: the plan's beats as a list of timed events, for the sound effects and for a
// look at the film's rhythm. Pure: no DOM, so tools/events.mjs can run it.
import { km } from './geo.js';

const letters = s => String(s ?? '').replace(/\s+/g, '').length;
/** Frames between two ransom letters: 3, 4, 3, 4 ... */
export const ransomAt = (at, n, every = 3.5) => at + Math.round(n * every);
/** Frames a text needs to be typed (1 letter per frame) or written with the marker (1.3 per frame). */
export const typeFrames = (text, perFrame = 1) => Math.ceil(letters(text) / perFrame);

/** Each camera move with its length, how far it travels and how much it zooms. */
export function cameraMoves(camera) {
  const out = [];
  for (let i = 1; i < camera.length; i++) {
    const a = camera[i - 1], b = camera[i];
    out.push({ at: b.at, frames: b.move ?? 22, km: Math.round(km([a.lon, a.lat], [b.lon, b.lat])), zoom: [a.zoom, b.zoom] });
  }
  return out;
}

/**
 * Events in film order: {frame, kind, id, frames?, count?}.
 *   slap    a paper piece lands           marker  a marker stroke is drawn (frames long)
 *   type    typewriter letters (count)    write   a marker note is written (frames long)
 *   paint   yellow is swept on (frames)   whoosh  a fast camera move (frames long)
 */
export function events(plan) {
  const out = [];
  const add = (frame, kind, id, more = {}) => out.push({ frame: Math.round(frame), kind, id, ...more });
  plan.beats.forEach((b, i) => {
    const id = b.id || `${b.kind}${i}`;
    switch (b.kind) {
      case 'piece': add(b.at, 'slap', id); if (b.along) add(b.along.start, 'slide', id, { frames: b.along.frames ?? 30 }); break;
      case 'tag': add(b.at, 'slap', id); break;
      case 'ransom': [...String(b.text).replace(/\s+/g, '')].forEach((_, n) => add(ransomAt(b.at, n, b.every), 'slap', `${id}/${n}`, { small: true })); break;
      case 'note': add(b.at, 'write', id, { frames: typeFrames(b.text, 1.3) }); break;
      case 'arrow': case 'ring': case 'cross': case 'splash': add(b.at, 'marker', id, { frames: b.draw ?? (b.kind === 'cross' ? 6 : b.kind === 'splash' ? 4 : 12) }); break;
      case 'paint': add(b.at, 'paint', id, { frames: b.sweep ?? 16 }); break;
      case 'title': add(b.at, 'slap', id); add(b.at + 4, 'type', id, { count: letters(b.text ?? (b.lines || []).join('')) }); break;
      case 'sheet': {
        add(b.at, 'slap', id);
        const wordAt = b.wordAt ?? b.at + 10;
        [...String(b.word || '').replace(/\s+/g, '')].forEach((_, n) => add(ransomAt(wordAt, n), 'slap', `${id}/${n}`, { small: true }));
        if (b.word) add(b.markAt ?? ransomAt(wordAt, letters(b.word)) + 4, 'marker', `${id}/mark`, { frames: 8 });
        break;
      }
    }
  });
  for (const m of cameraMoves(plan.camera)) {
    const ratio = Math.max(m.zoom[0], m.zoom[1]) / Math.min(m.zoom[0], m.zoom[1]);
    add(m.at, 'whoosh', 'camera', { frames: m.frames, soft: ratio < 1.25 && m.km < 400 });
  }
  return out.sort((a, b) => a.frame - b.frame);
}
