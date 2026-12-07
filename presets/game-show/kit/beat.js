// The beat: everything in the show is locked to it. A block's `bpm` prop sets the tempo; the
// first beat falls on `offset` seconds. Entrances land on beats, lights chase by half beats,
// moving heads re-aim every two beats, bars grow a step per beat. Pure functions of time.

/**
 * The beat at clip time t: {beat (float, beats since the first), n (whole beats), frac (0..1 in
 * the beat), pulse (1 on the beat, decaying), bar (whole bars of 4), barFrac, spb (seconds per
 * beat), at(k) (the time of beat k)}.
 */
export function beatOf(t, bpm = 120, offset = 0) {
  const spb = 60 / Math.max(40, Math.min(220, bpm || 120));
  const beat = (t - offset) / spb, n = Math.floor(beat + 1e-6), frac = beat - n;
  return {
    beat, n, frac, spb,
    pulse: beat < 0 ? 0 : Math.exp(-frac * 5.5),
    bar: Math.floor(n / 4), barFrac: ((beat % 4) + 4) % 4 / 4,
    at: k => offset + k * spb,
  };
}

/** A pop on landing: 0 before, overshoots a little, settles to 1 (scale factor around 1). */
export function pop(t, at, dur = .22) {
  if (t <= at) return 0;
  const x = Math.min(1, (t - at) / dur);
  return x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 5.2);
}

/** 0..1 between two beats of a beat clock B, eased (out cubic). */
export function onBeats(B, from, to) {
  const x = Math.max(0, Math.min(1, (B.beat - from) / Math.max(1e-6, to - from)));
  return 1 - Math.pow(1 - x, 3);
}
