"""Align the film, motion cues and German captions to Superint's assembled narration."""

import json
import re
import textwrap
import wave
from collections import defaultdict
from pathlib import Path
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
ANCHORS = {
    'hook': {
        'prompt': 'Entwurf', 'moment': 'Moment', 'rule': 'nur fürs Team', 'history': 'Dazwischen',
    },
    'context': {
        'new': 'neuer Satz', 'before': 'frühere Nachrichten', 'file': 'Dateien',
        'instructions': 'Anweisungen', 'frame': 'Kontextfenster', 'limited': 'begrenzt',
        'token': 'Token', 'pieces': 'kleine Stücke',
    },
    'rot': {
        'agenda': 'Agenda', 'draft': 'alte Entwürfe', 'question': 'neue Frage', 'start': 'Anfang',
        'last': 'Ende', 'middle': 'Mitte', 'term': 'Lost in the Middle',
        'tangle': 'Ablenkung', 'name': 'Context Rot', 'current': 'Relevante Unterlagen',
    },
    'cost': {
        'bill': 'Schnittstelle', 'input': 'ganze Eingabe', 'compare': 'Zehntausend', 'output': 'Ausgabe',
        'cache': 'Caching', 'fewer': 'Weniger',
    },
    'harness': {
        'tools': 'Werkzeuge', 'model': 'Modell', 'search': 'Dateisuche', 'gate': 'Berechtigung',
        'result': 'Ergebnis', 'name': 'Agent Harness', 'test': 'Tests', 'files': 'Dateiauszüge',
    },
    'compact': {
        'name': 'Kompaktierung', 'brief': 'Übergabe', 'vague': 'Zielgruppe geklärt',
        'save': 'Sichere', 'decision': 'Entscheidungen', 'source': 'Quellen', 'open': 'offene Schritte', 'rule': ('Nur intern', 2),
    },
    'fresh': {
        'chat': 'neuen Chat', 'goal': 'Ziel', 'source': 'aktuelle Quelle', 'rule': 'Regeln',
        'example': 'Entwirf', 'check': 'Prüfe',
    },
    'skill': {
        'repeat': 'Einladungen', 'guide': 'Anleitung zu machen', 'steps': 'Schritte', 'rules': 'Qualitätsregeln', 'example': 'Muster',
        'name': 'als Skill', 'data': 'aktuellen Daten', 'public': 'öffentlich', 'permission': 'Freigabe',
        'message': 'Gib der KI für jede Aufgabe',
    },
}


def read_json(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8-sig'))


def write_text(path, content):
    target = ROOT / path
    with NamedTemporaryFile('w', encoding='utf-8', newline='\n', dir=target.parent, delete=False) as handle:
        temporary = Path(handle.name)
        handle.write(content)
    try:
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)


def write_json(path, content):
    write_text(path, json.dumps(content, ensure_ascii=False, indent=2) + '\n')


def tokens(text):
    return re.findall(r'[^\W_]+', text.casefold(), flags=re.UNICODE)


def locate(words, phrase, occurrence=1):
    pattern = tokens(phrase)
    # One timestamp can own a hyphenated word or several normalized terms.
    indexed = [(part, i) for i, word in enumerate(words) for part in tokens(word['word'])]
    for i, (_, index) in enumerate(indexed):
        if [part for part, _ in indexed[i:i + len(pattern)]] == pattern:
            occurrence -= 1
            if occurrence == 0:
                word = words[index]
                if word['timing'] == 'interpolated':
                    raise ValueError(f'Interpolierter Auslöser {phrase!r} in {word["scene"]}')
                return word['startFrame']
    raise ValueError(f'Auslöser fehlt in {words[0]["scene"]}: {phrase!r}')


def timestamp(seconds):
    milliseconds = round(seconds * 1000)
    minutes, rest = divmod(milliseconds, 60_000)
    hours, minutes = divmod(minutes, 60)
    seconds, milliseconds = divmod(rest, 1000)
    return f'{hours:02}:{minutes:02}:{seconds:02},{milliseconds:03}'


def caption_words(words, copy):
    indexed = [(part, word) for word in words for part in tokens(word['word'])]
    cursor = 0
    result = []
    for surface in copy.split():
        parts = tokens(surface)
        if not parts:
            if result:
                result[-1][0] += surface
            continue
        match = indexed[cursor:cursor + len(parts)]
        if [part for part, _ in match] != parts:
            raise ValueError(f'Untertitel und Sprecherfassung unterscheiden sich bei {surface!r}')
        result.append([surface, match[0][1]['start'], match[-1][1]['end']])
        cursor += len(parts)
    if cursor != len(indexed):
        raise ValueError('Die Sprecherfassung enthält weitere Wörter.')
    return result


def captions(groups):
    body = (ROOT / 'voice.md').read_text(encoding='utf-8').split('---', 2)[2]
    passages = re.split(r'^\[\[scene:([a-z-]+)\]\]\s*$', body, flags=re.MULTILINE)
    cues = []
    for scene, copy in zip(passages[1::2], passages[2::2], strict=True):
        buffer = []
        for word in caption_words(groups[scene], copy):
            candidate = ' '.join(item[0] for item in [*buffer, word])
            sentence_end = buffer and re.search(r'[.!?][“”»]?$', buffer[-1][0])
            if buffer and (
                len(textwrap.wrap(candidate, 41)) > 2
                or word[2] - buffer[0][1] > 5.3
                or (sentence_end and buffer[-1][2] - buffer[0][1] >= 1.15)
            ):
                cues.append(buffer)
                buffer = []
            buffer.append(word)
        if buffer:
            cues.append(buffer)
    blocks = []
    for i, group in enumerate(cues):
        start = max(0, group[0][1] - 0.045)
        end = group[-1][2] + 0.16
        if i + 1 < len(cues):
            end = min(end, cues[i + 1][0][1] - 0.06)
        copy = '\n'.join(textwrap.wrap(' '.join(word[0] for word in group), 41, break_long_words=False))
        blocks.append(f'{i + 1}\n{timestamp(start)} --> {timestamp(end)}\n{copy}')
    return '\n\n'.join(blocks) + '\n'


def main():
    groups = defaultdict(list)
    for word in read_json('audio/words.json'):
        groups[word['scene']].append(word)
    if set(groups) != set(ANCHORS):
        raise ValueError('Sprecherabschnitte stimmen mit dem Schnittplan nicht überein.')

    cue = {}
    for scene, spec in ANCHORS.items():
        for label, choice in spec.items():
            phrase, occurrence = (choice, 1) if isinstance(choice, str) else choice
            cue[f'{scene}-{label}'] = locate(groups[scene], phrase, occurrence)
    cue['cache-match'] = locate(groups['cost'], 'identischen Anfang')

    with wave.open(str(ROOT / 'audio/voice.wav')) as narration:
        voice_frames = FPS * narration.getnframes() // narration.getframerate()
    length = voice_frames + 5 * FPS
    seconds = {scene: round(groups[scene][0]['startFrame'] / FPS, 4) for scene in ANCHORS}
    seconds['end'] = length / FPS
    caption_text = captions(groups)
    cue_text = (
        '// Generated by tools/retime.py from Superint’s word timing.\n'
        f'export const cue = {json.dumps(cue, indent=2)};\n'
        f'export const seconds = {json.dumps(seconds, indent=2)};\n'
    )

    video = read_json('video.json')
    video['durationFrames'] = length
    saved = {clip['id']: clip for clip in video['clips']}
    kept = [clip for clip in video['clips'] if clip['id'] not in ('title', 'stickbild', 'narration')]
    video['clips'] = [
        {**saved.get('stickbild', {}), 'id': 'stickbild', 'type': 'scene', 'track': 'scenes', 'src': 'scenes/film.html',
         'startFrame': 0, 'durationFrames': length},
        {'gain': 1, **saved.get('narration', {}), 'id': 'narration', 'type': 'audio', 'track': 'voice',
         'src': 'audio/voice.wav', 'startFrame': 0, 'durationFrames': voice_frames},
        *kept,
    ]
    sounds = [
        ('hook-moment', 'clasp', 0, 27), ('hook-rule', 'paper.slide', 0, 30),
        ('hook-history', 'paper.slide', 0, 32), ('context-new', 'paper.land', 13, 30),
        ('context-pieces', 'paper.land', 13, 27), ('rot-agenda', 'paper.slide', 0, 29),
        ('rot-question', 'paper.land', 14, 28), ('cost-compare', 'clasp', 14, 29),
        ('harness-gate', 'clasp', 0, 27), ('harness-result', 'paper.slide', 0, 30),
        ('compact-brief', 'paper.slide', -10, 25), ('compact-rule', 'clasp', 27, 24),
        ('fresh-check', 'paper.land', 14, 28), ('skill-public', 'paper.slide', 6, 30),
    ]
    write_json('sfx.json', {'under': 29, 'cues': [
        {'frame': cue[anchor] + advance, 'role': role, 'under': level, 'note': anchor}
        for anchor, role, advance, level in sounds
    ]})
    write_text('context-rot.de.srt', caption_text)
    write_text('scenes/cues.js', cue_text)
    write_json('video.json', video)
    print(f'{len(cue)} Wortauslöser, {voice_frames} Sprecherframes, {length} Filmframes')


if __name__ == '__main__':
    main()
