"""Puts silence into the assembled voice where the interface needs time to act, and shifts the
word times with it. Run right after `voice assemble`, before tools/cues.py and tools/timeline.py.

`voice assemble` gives every pause the length of `sentencePause` or `paragraphPause`. A film that
works an interface needs more in some places: a page loads, an answer is read, the camera travels
to the next lesson. Name those places here instead of stretching every pause in voice.md.

    python tools/pauses.py --fresh   # after a new `voice assemble`: keeps a copy of it, then adds the pauses
    python tools/pauses.py           # after changing the tables: starts again from that copy
"""
import json
import pathlib
import re
import shutil
import sys
import wave

ROOT = pathlib.Path(__file__).resolve().parent.parent
FPS = 30

# Silence after paragraph N (counted from 1, as in voice.md) up to the next paragraph's first word,
# in seconds. Paragraphs not named keep what `voice assemble` gave them.
GAPS = {
    # 1: 2.8,   # the title leaves, the camera pulls back, lesson 1 lands
    # 6: 3.2,   # the first answer is read, then lesson 3
}
# (paragraph, the last words before the pause, seconds to add)
PAUSES = [
    # (2, 'your browser', 0.8),   # the page loads
    # (11, 'on copy', 0.5),       # the click and the check mark
]


def norm(text):
    return re.sub(r"[^\w']", '', text.lower().replace('’', "'"))


def main():
    voice, table = ROOT / 'audio' / 'voice.wav', ROOT / 'audio' / 'words.json'
    raw_voice, raw_table = ROOT / 'audio' / 'voice.assembled.wav', ROOT / 'audio' / 'words.assembled.json'
    if '--fresh' in sys.argv or not raw_voice.exists():
        shutil.copy2(voice, raw_voice)
        shutil.copy2(table, raw_table)
    words = json.loads(raw_table.read_text(encoding='utf-8'))
    with wave.open(str(raw_voice), 'rb') as w:
        params = w.getparams()
        data = w.readframes(w.getnframes())
    rate, block = params.framerate, params.sampwidth * params.nchannels

    inserts = []                                   # (second in the assembled voice, seconds to add, index of the next word)
    for para, phrase, extra in PAUSES:
        seq = [norm(p) for p in phrase.split()]
        hit = next((i + len(seq) - 1 for i, w in enumerate(words)
                    if w['paragraph'] == para and [norm(x['word']) for x in words[i:i + len(seq)]] == seq), None)
        if hit is None or hit + 1 >= len(words):
            sys.exit(f'pause after "{phrase}" not found in paragraph {para}')
        inserts.append(((words[hit]['end'] + words[hit + 1]['start']) / 2, extra, hit + 1))
    for para, gap in GAPS.items():
        last = max((i for i, w in enumerate(words) if w['paragraph'] == para), default=None)
        if last is None or last + 1 >= len(words):
            sys.exit(f'no paragraph {para} with a paragraph after it')
        end, start = words[last]['end'], words[last + 1]['start']
        inserts.append(((end + start) / 2, round(gap - (start - end), 3), last + 1))
    inserts.sort()

    out, pos = bytearray(), 0
    for at, seconds, _ in inserts:
        if seconds < 0:                            # a gap shorter than the assembled one: cut from its middle
            cut, pos_after = int((at + seconds / 2) * rate) * block, int((at - seconds / 2) * rate) * block
            out += data[pos:cut]
            pos = pos_after
            continue
        cut = int(at * rate) * block
        out += data[pos:cut] + b'\0' * (int(seconds * rate) * block)
        pos = cut
    out += data[pos:]
    with wave.open(str(voice), 'wb') as w:
        w.setparams(params)
        w.writeframes(bytes(out))

    shifted = []
    for i, word in enumerate(words):
        add = sum(seconds for _, seconds, nxt in inserts if nxt <= i)
        start, end = round(word['start'] + add, 3), round(word['end'] + add, 3)
        shifted.append({**word, 'start': start, 'end': end, 'startFrame': round(start * FPS), 'endFrame': round(end * FPS)})
    table.write_bytes(json.dumps(shifted, ensure_ascii=False, indent=1).encode('utf-8'))
    print(json.dumps({'voiceSeconds': round(len(out) / block / rate, 2), 'lastWordEnd': shifted[-1]['end'],
                      'added': round(sum(s for _, s, _ in inserts), 2), 'pauses': len(inserts)}))


if __name__ == '__main__':
    main()
