"""Writes beats.md from scenes/cues.js: what the picture does on which word, with its frame."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
T = {k: float(v) for k, v in re.findall(r'^\s+(\w+): ([\d.]+),', (ROOT / 'scenes' / 'cues.js').read_text(encoding='utf-8'), re.M)}
B = [
    ('hook', [
        ('this', '"This prompt"', 'Poster frame from frame 0: title beside the finished chat. A ring on the colour-marked prompt'),
        ('summary', '"a summary"', 'The ring moves to the five-bullet answer'),
        ('weak', '"This one"', 'The title leaves; a second ChatGPT window slides in on the left with the same PDF'),
        ('sum', '"Summarize this"', 'Camera pushes in on it; red tag "Two words"; four grey paragraphs stream in'),
        ('same', '"Same ChatGPT"', 'Camera back to both windows; rings on both window names'),
        ('report', '"Same report"', 'Rings on both file chips'),
        ('briefing', '"briefed"', 'A ring on the good prompt'),
        ('bigger', '"a bigger task"', 'The prompt loses its colours'),
        ('parts', '"four parts"', 'Blue, green, amber, violet sweep back in, one by one'),
        ('habit', '"one habit"', 'A ring on the input'),
        ('build', '"build"', 'The pointer presses "new chat"; the thread clears; the weak window leaves'),
    ]),
    ('goal', [
        ('l1', '"Part one"', 'Lesson card 1 "Describe the result"; the counter rises along the bottom; greeting in the empty window'),
        ('l1type', '"summarize our"', 'Camera on the input, where "Summarize this." was typed under a red tag: "this." is deleted and the goal is typed on from "Summarize", then marked blue with its tag'),
        ('l1plain', '"No special syntax"', 'Three chips of prompt syntax appear above the input and are crossed out'),
    ]),
    ('context', [
        ('l2', '"Part two"', 'Overview; lesson card 2 "Add useful context"'),
        ('l2attach', '"Attach"', 'Pointer: plus, "Add photos & files"; the PDF lands in the input'),
        ('l2type', '"Here"', 'The context is typed and marked green'),
        ('l2web', '"search the web"', 'Pointer opens the menu again and rests on "Web search"'),
    ]),
    ('output', [
        ('l3', '"Part three"', 'Overview; lesson card 3 "Describe the finished answer"'),
        ('l3type', '"finished answer"', 'Camera on the input; the output line is typed and marked amber'),
        ('l3five', '"five bullets"', 'Camera rises into the empty thread: the outline of the answer, a heading bar and five bullets'),
        ('l3short', '"under a hundred and twenty"', 'The bars shorten; note "Under 120 words"'),
        ('l3rec', '"one recommendation"', 'A last bar under the bullets; note "1 recommendation"'),
        ('l3use', '"Don\'t know the format"', 'Overview; a chip under the lesson card: say how you will use it'),
    ]),
    ('boundaries', [
        ('l4', '"Part four"', 'Lesson card 4 "Set one or two boundaries"'),
        ('l4type', '"use only"', 'Camera on the input; the boundary is typed and marked violet; four tags stand over the prompt'),
        ('send', '"send"', 'The pointer presses send; the prompt becomes a bubble; "Thinking"; the answer streams into its outline'),
        ('gap', '"regional"', 'Camera on the fifth bullet: "Not in the report: results by region", marked violet'),
        ('read', '"check it"', 'Camera down to the line under the input'),
        ('mistakes', '"mistakes"', 'The line "ChatGPT can make mistakes" is underlined'),
    ]),
    ('followups', [
        ('l5', '"the one habit"', 'Overview; lesson card 5 "Improve it with follow-ups"'),
        ('f1', '"put the numbers"', 'Camera on the thread; the first follow-up is typed and sent; a table streams in'),
        ('f2', '"make the recommendation"', 'The second follow-up; a sharper recommendation arrives; the thread scrolls'),
    ]),
    ('recap', [
        ('recap', '"before you hit send"', 'Overview; "Before you send" over four empty boxes; the thread scrolls back to the prompt'),
        ('r1', '"The goal"', 'Row 1 ticks blue; the goal in the prompt is marked again'),
        ('r2', '"The context"', 'Row 2 ticks green'),
        ('r3', '"The output"', 'Row 3 ticks amber'),
        ('r4', '"The boundaries"', 'Row 4 ticks violet'),
        ('r5', '"And then"', 'Row 5 ticks: follow up'),
    ]),
    ('message', [
        ('message', '"Same ChatGPT"', 'The two-word window returns beside the finished chat; rings on both names, then both files'),
        ('told', '"told it"', 'A ring on the good prompt'),
        ('tricks', '"Good prompting"', 'The weak window leaves; the statement "No tricks. A good briefing." with the five tags'),
        ('last', '(last word)', 'End card on white from 0.7 s after it: "Good prompting is a good briefing", held to the end'),
    ]),
]
out = ['# Beats', '', 'One scene, one workspace, one camera; every moment comes from `scenes/cues.js` (the voice). Frames at 30 fps.', '']
for scene, rows in B:
    out += [f'## {scene}', '', '| Frame | Time | On the word | The picture |', '| --- | --- | --- | --- |']
    for key, word, what in rows:
        out.append(f'| {round(T[key] * 30)} | {T[key]:.1f} s | {word} | {what} |')
    out.append('')
out += [f'End: frame {round(T["end"] * 30)} ({T["end"]:.1f} s). Between the beats the camera creeps, the caret blinks, text types or streams, and the counter\'s bar fills, so no frame stands still.', '']
(ROOT / 'beats.md').write_bytes('\n'.join(out).encode('utf-8'))
print('beats', sum(len(r) for _, r in B))
