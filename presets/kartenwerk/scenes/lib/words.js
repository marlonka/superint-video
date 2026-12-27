// Cues: every event of the film hangs on a spoken word. Pure: no DOM.

const norm = s => String(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * cue('Lissabon')        the frame on which the word begins (its first occurrence)
 * cue('Lissabon', 2)     its second occurrence in the film
 * cue('Lissabon', 1, -6) six frames before it; cue.end('Lissabon') is the frame on which it ends
 * A word that is not in the voice throws, so a changed script breaks loudly instead of drifting.
 * WORDS rows are [word, start, end, paragraph] in seconds, as tools/voice.mjs writes them.
 */
export function cues(WORDS, fps = 30) {
  const find = (word, n) => {
    const w = norm(word);
    const hit = (strict) => { let k = 0; for (const row of WORDS) { const r = norm(row[0]); if (strict ? r === w : r.startsWith(w)) { k++; if (k === n) return row; } } return null; };
    const row = hit(true) || hit(false);
    if (!row) {
      const all = WORDS.map(r => r[0]).join(' ');
      throw new Error(`cue("${word}"${n > 1 ? `, ${n}` : ''}): the voice does not say it${n > 1 ? ` ${n} times` : ''}. It says: ${all.length > 400 ? all.slice(0, 400) + ' ...' : all}`);
    }
    return row;
  };
  const cue = (word, n = 1, offset = 0) => Math.round(find(word, n)[1] * fps) + offset;
  cue.end = (word, n = 1, offset = 0) => Math.round(find(word, n)[2] * fps) + offset;
  /** The frame on which the last word ends. */
  cue.last = () => (WORDS.length ? Math.round(WORDS[WORDS.length - 1][2] * fps) : 0);
  return cue;
}
