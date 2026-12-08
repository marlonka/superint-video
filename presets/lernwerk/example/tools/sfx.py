"""Writes sfx.json from scenes/cues.js: which frame gets which sound. Run after tools/cues.py,
then `superint-video sfx place .` and `superint-video mix .`.

Sounds sit on events (a window lands, a button is pressed, a mark is drawn, the camera travels),
never on every letter or word. Levels are dB under the voice.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FPS = 30
CPS = 34

T = {k: float(v) for k, v in re.findall(r'^\s+(\w+): ([\d.]+),', (ROOT / 'scenes' / 'cues.js').read_text(encoding='utf-8'), re.M)}
content = (ROOT / 'scenes' / 'film' / 'content.js').read_text(encoding='utf-8')
parts = re.findall(r"\{ id: '\w+', colour: '[\w-]+', tag: '\w+', text: '([^']+)' \}", content)
follow = re.findall(r"prompt: '([^']+)'", content)[1:3]
assert len(parts) == 4 and len(follow) == 2, (parts, follow)


def typed_seconds(text, cps=CPS):
    return sum((0.6 if c == ' ' else 1) / cps + (0.12 if c == ',' else 0.2 if c in '.:\n' else 0) for c in text)


cues = []


def add(t, role, under, note, **more):
    cues.append({'frame': round(t * FPS), 'role': role, 'under': under, 'note': note, **more})


def typing(start, seconds, note):
    """A soft run of keys under a typing passage: one take per 1.6 s, the last one may ring out."""
    n = max(1, round(seconds / 1.65))
    for i in range(n):
        add(start + 0.05 + i * 1.6, 'typing', 31, note if i == 0 else note + ' (goes on)')


# ---- the opening
add(T['weak'] + 0.0, 'whoosh.short', 31, 'the second window slides in')
add(T['weak'] + 0.28, 'land', 25, 'it settles')
add(T['wall'] + 0.15, 'land.light', 27, 'the verdict beside the window')
add(T['same'], 'tick', 29, 'ring: the same name')
add(T['report'], 'tick', 29, 'ring: the same file')
add(T['difference'], 'tick', 29, 'ring: the two-word prompt')
add(T['briefing'], 'tick', 29, 'ring: the good prompt')
add(T['bigger'] + 0.35, 'land.light', 27, 'a good briefing: the promise lands')
add(T['parts'] + 0.35, 'whoosh.short', 33, 'the four colours sweep into the prompt')
add(T['habit'], 'tick', 29, 'ring: the input')
add(T['build'], 'press', 24, 'new chat')

# ---- the lessons
for i, key in enumerate(['l1', 'l2', 'l3', 'l4', 'l5']):
    add(T[key] + 0.12, 'land.light', 27, f'lesson {i + 1} lands')
typing(T['l1type'] - 2.27, 1.4, 'the two words are typed into the input')
type_at = [T['l1type'], T['l2type'], T['l3type'], T['l4type']]
for i, at in enumerate(type_at):
    text = parts[i] + (' ' if i < 3 else '')
    secs = typed_seconds(text)
    typing(at, secs, f'part {i + 1} is typed')
    add(at + secs + 0.45, 'whoosh.short', 33, f'part {i + 1} is marked')
for i in range(3):
    add(T['l1plain'] + 0.5 + i * 0.22, 'tick', 30, 'syntax crossed out')
add(T['l2attach'] - 1.0, 'press', 26, 'plus')
add(T['l2attach'], 'click', 25, 'Add photos & files')
add(T['l2attach'] + 0.32, 'land.light', 26, 'the file lands in the input')
add(T['l2web'] - 0.7, 'press', 26, 'plus')
add(T['l2web'] + 0.02, 'tick', 29, 'Web search')
add(T['l3five'] - 0.1, 'land.light', 27, 'the outline appears')
add(T['l3short'] + 0.2, 'whoosh.short', 34, 'the outline shortens')
add(T['l3rec'] + 0.05, 'land.light', 28, 'the last bar: one recommendation')
add(T['send'], 'press', 21, 'send')
add(T['send'] + 0.45, 'land', 26, 'the prompt lands in the thread')
add(T['gap'] + 0.12, 'whoosh.short', 33, 'the flagged gap is marked')
add(T['mistakes'] + 0.05, 'tick', 29, 'the line under the input')
for i, key in enumerate(['f1', 'f2']):
    start = T[key] - 0.15
    send = T[key] + (1.35 if i == 0 else 1.75)
    typing(start, min(typed_seconds(follow[i], 30), send - start - 0.3), f'follow-up {i + 1} is typed')
    add(send - 0.08, 'press', 23, f'follow-up {i + 1} sent')

# ---- recap and ending
for i, key in enumerate(['r1', 'r2', 'r3', 'r4', 'r5']):
    add(T[key] + 0.18, 'tock', 25, f'tick {i + 1}')
add(T['message'] + 0.0, 'whoosh.short', 31, 'the two-word window returns')
add(T['message'] + 0.3, 'land', 26, 'it settles')
add(T['report2'], 'tick', 29, 'ring: the same file')
add(T['tricks'] + 0.05, 'land', 24, 'the statement lands')
add(T['last'] + 1.0, 'whoosh.long', 30, 'the end card')

# ---- air on the camera's long moves (mirrors the route in scenes/film/main.js: arrive, kind, travel)
stations = [
    (0, 'ov', 0), (T['sum'] + 0.2, 'weak', 1.6), (T['same'] - 0.1, 'ov', 1.1), (T['l1'] + 0.3, 'ov', 1.3), (T['l1type'] - 0.4, 'in', 3.2),
    (T['l2'] + 0.5, 'ov', 1.5), (T['l2attach'] - 1.6, 'in', 1.7), (T['l3'] + 0.8, 'ov', 1.3), (T['l3type'] - 0.1, 'in', 1.5),
    (T['l3five'] - 0.3, 'thread', 1.2), (T['l3use'] + 0.2, 'ov', 1.5), (T['l4'] + 0.4, 'ov', 1.3), (T['l4type'] - 0.3, 'in', 1.5), (T['answer'] - 0.1, 'thread', 1.1),
    (T['gap'] - 0.3, 'gap', 1.3), (T['read'] + 0.1, 'line', 1.2), (T['l5'] + 0.6, 'ov', 1.2), (T['f1'] - 0.8, 'in', 1.6), (T['recap'] + 0.5, 'ov', 1.5),
]
for (_, before, _), (arrive, kind, travel) in zip(stations, stations[1:]):
    if 'ov' in (kind, before) and kind != before:
        add(arrive - travel * 0.55, 'whoosh.long', 34, f'camera: {before} to {kind}')

cues.sort(key=lambda c: c['frame'])
for before, cue in zip(cues, cues[1:]):          # two sounds on one frame smear: the later one waits a moment
    if cue['frame'] - before['frame'] < 4:
        cue['frame'] = before['frame'] + 4
(ROOT / 'sfx.json').write_bytes((json.dumps({'under': 28, 'cues': cues}, indent=1, ensure_ascii=False) + '\n').encode('utf-8'))
print(json.dumps({'cues': len(cues), 'perMinute': round(len(cues) / (T['end'] / 60), 1)}))
