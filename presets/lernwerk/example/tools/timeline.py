"""Puts the voice's timing on the timeline: the film's length, one clip per chapter (all of them
the same scene, each starting where the one before stopped) and the voice clip.
Run after tools/cues.py. Clips it did not make (music, sound effects) stay as they are.
"""
import json
import pathlib
import re
import wave

ROOT = pathlib.Path(__file__).resolve().parent.parent
FPS = 30
cues = (ROOT / 'scenes' / 'cues.js').read_text(encoding='utf-8')
T = {k: float(v) for k, v in re.findall(r'^\s+(\w+): ([\d.]+),', cues, re.M)}
LEAD = float(re.search(r'LEAD = ([\d.]+)', cues).group(1))

video = json.loads((ROOT / 'video.json').read_text(encoding='utf-8'))
total = round(T['end'] * FPS)
video['durationFrames'] = total

chapters = [('hook', 0), ('goal', T['l1']), ('context', T['l2']), ('output', T['l3']), ('boundaries', T['l4']),
            ('followups', T['l5']), ('recap', T['recap']), ('message', T['message'])]
starts = [0] + [round(t * FPS) - 14 for _, t in chapters[1:]]     # a chapter clip starts as its lesson card comes in
ids = {name for name, _ in chapters} | {'film', 'voice'}
keep = [c for c in video['clips'] if c['id'] not in ids]
scenes = []
for i, (name, _) in enumerate(chapters):
    stop = starts[i + 1] if i + 1 < len(starts) else total
    scenes.append({'id': name, 'type': 'scene', 'src': 'scenes/film.html', 'track': 'scenes', 'startFrame': starts[i],
                   'durationFrames': stop - starts[i], 'sourceOffsetFrames': starts[i], 'props': {}})
with wave.open(str(ROOT / 'audio' / 'voice.wav')) as w:
    voice_frames = int(w.getnframes() / w.getframerate() * FPS)
voice = {'id': 'voice', 'type': 'audio', 'src': 'audio/voice.wav', 'track': 'voice', 'startFrame': round(LEAD * FPS),
         'durationFrames': min(voice_frames, total - round(LEAD * FPS)), 'sourceOffsetFrames': 0, 'gain': 1}
video['clips'] = scenes + [voice] + keep
(ROOT / 'video.json').write_bytes((json.dumps(video, indent=2, ensure_ascii=False) + '\n').encode('utf-8'))
print(json.dumps({'durationFrames': total, 'seconds': round(total / FPS, 2), 'chapters': dict(zip([n for n, _ in chapters], starts)), 'voiceFrames': voice_frames}))
