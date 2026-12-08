# Lernwerk: a lesson on a white page

The look of a professional e-training about software: a white page, the interface the lesson is about rebuilt in code as real HTML, near-black type, and colour only where it carries meaning. It should feel like the product's own help film: calm, exact, nothing decorative, and every frame readable as a slide. The workflow skill plans the lesson; this file is only the look.

## Palette

Tokens live in `kit/theme.css`.

- **Ground:** `--page` #ffffff in every frame. No dark scenes, no coloured backgrounds, no gradients.
- **Neutrals:** `--wash` #f7f7f7 (quiet second surface), `--raised` #f1f1f1 (the user's bubble, soft buttons), `--line` #e4e4e4 (hairlines), `--edge` #cfcfcf (borders that must be seen), `--ink` #0d0d0d (text and the one action colour), `--ink-2` #5d5d5d, `--ink-3` #9a9a9a.
- **Controls are monochrome.** Primary actions are ink on white: a black pill, a black round send button with a white arrow.
- **Colour means something.** `--blue`, `--green`, `--amber`, `--violet`, `--red`, each with a pale `-tint`. A film assigns each hue one meaning in `direction.md` (a part of the prompt, a step, right, wrong) and keeps it to the last frame. A hue appears as a highlighter mark behind text, a tag that names it, a file's icon tile, a tick. Never as a background, a border around a card or a decoration.
- At most three hues in one frame. Red is only for what is wrong.

## Type

- Geist for everything, JetBrains Mono only for code and literal file names inside code. Both come from the tool's library; nothing is fetched.
- Weights 400 to 600. Nothing bolder, nothing italic, no capitals for emphasis, no letter-spacing on labels.
- Sizes at 1080p: display 120 px (the title, one per film), headline 84, statement 62, interface text 34, labels 28, the lesson counter 25. Nothing under 24 px is on screen while the viewer is meant to read it; the camera pushes in until interface text reads at 34 px or more.
- Tracking tightens with size: −0.04 em at display, −0.028 em at statement, about −0.008 em at text.
- Headlines and statements are left-aligned beside a thing, or centred when alone. At most two lines; `text-wrap: balance`.
- Sentence case everywhere. No full stop after a headline or a label.

## Shapes and depth

- One radius family: 14 px for small controls and marks, 24 for cards, bubbles and menus, 36 for windows, and full pills for inputs, chips, tags and buttons. The input is a pill that grows with its text (52 px corners).
- Depth is a hairline plus a soft, wide shadow (`--shadow-input` under the input, `--shadow-float` under windows and menus, `--shadow-card` under cards). Shadows are neutral black at 3–9 %; nothing glows and nothing is tinted.
- The white workspace carries a faint dot grid (`.dots`, 64 px, #dcdcdc) so a camera move reads as travel. It is the only texture.
- Icons: one family in `kit/lernwerk.js` (`icon(name)`), a 24-unit box, round joins, one stroke of about 1.9. Draw a new icon in the same way; never mix in filled or two-tone icons.

## The interface on screen

- Build the lesson's interface from the kit's parts as real HTML: `composer`, `message`, `fileChip`, `tag`, `.lw-window`, `.lw-menu`, `.lw-chip`, `.lw-table`, `.lw-check`. Real strings only: a real prompt, a real answer, real file names. Nothing that stands in for content (grey bars, lorem).
- The product is named in plain text (its name in the window's title row). No logo, mark or mascot of the product or of anyone else, and no copy of its icon drawings.
- Text arrives the way it does in the product: a prompt is typed with a caret (`typist`, `typedCount`), an answer streams in word by word (`streamer`), a working line shimmers (`.lw-thinking`) before the answer.
- What the voice names gets marked at that word: a highlighter sweep (`.lw-mark`) or an underline (`.lw-under`) in the meaning's hue, and a tag that names it. A mark stays while the idea is on the table and leaves with it.
- A thing is shown once and then grows: the same prompt gains a part per lesson, the same thread gains a message. Do not rebuild a similar screen from scratch in the next scene.

## Lesson furniture

- The lesson counter (`hud`) sits at the bottom from the first lesson to the last: the course name, the lesson's name, "2 / 5" and one bar per lesson. It hides on the title and the end card.
- A lesson opens with its number in a black disc (`.lw-num`) and its name as a headline, beside the interface, never on an empty card of its own.
- A comparison is two columns on the same baseline, weak on the left, strong on the right, labelled with a red and a green tag. Only what differs is marked.
- The recap is a checklist (`.lw-check`): one row per lesson, ticked in the lesson's hue as the voice names it.
- The end card is the message as a statement, the course name under it, on white.

## Motion

- Short and calm. Things arrive in 0.35–0.5 s (`enter`: a fade and a settle of about 22 px), leave in 0.25 s (`leave`), and never bounce, overshoot, spin or scale up from nothing.
- Eases from the kit: `out` for arrivals, `inOut` for moves, `travel` for the camera, `in` for exits.
- A press is 0.1 s down to 94 % and back (`press`). The send button turns from grey to black when there is text.
- One camera over one workspace (`cameraAt`, log-scale zoom). A move takes 1.2–2.5 s and starts as the sentence before ends; a hold creeps by about 0.6 % a second (`creep`) so no frame stands still.
- Typing runs at about 30–40 characters a second with a breath at commas and full stops; an answer streams at 12–20 words a second. Neither is ever faster than a viewer can follow, and long text may be cut short by a camera move once its point is made.
- A highlighter sweep takes 0.35–0.5 s from left to right, on the word.

## Don'ts

- No gradients, glows, glass, blobs, sparkles, confetti, emoji, stock illustration or 3D.
- No coloured or dark backgrounds, no tinted cards, no accent bar beside a card, no drop shadows on text.
- No people, mascots or robot faces. The interface, the prompt and the answer are the cast.
- No logos or brand marks. No screenshots: the interface is built, so it stays sharp at every zoom.
- No decorative labels, version strings or fake metrics. Every word on screen is an action, a name, a fact or a value from the lesson.
- No two scenes cross-faded. One white world; the camera or one carried element makes the change.

## Pitfalls

- **Small type.** Interface text at its browser size is unreadable on a phone. Build at the kit's sizes and check a 320 px wide copy of each frame.
- **Empty white.** A frame with one small thing in the middle looks unfinished. Fill the frame with the interface at reading size, and let the workspace show what came before at the edges.
- **Grey soup.** Too many surfaces in `--raised` and `--wash` flatten the page. White on white with a hairline and a shadow is the default; grey is the exception.
- **Rainbow.** More than three hues in a frame, or a hue used for two meanings, turns colour back into decoration.
- **Dead holds.** While text is read, something still moves: the caret, the stream, the camera's creep, the counter's bar.

## Kit

| File | Holds |
| --- | --- |
| `kit/theme.css` | Tokens, the base page, type roles (`.t-display` … `.t-small`) |
| `kit/lernwerk.css` | The interface parts (`.lw-…`), marks, the counter, layers (`.screen`, `.world`, `.dots`) |
| `kit/lernwerk.js` | `fontsReady`, `eases`, `span`, `during`, `keyed`, `cameraAt`, `creep`, `applyCamera`, `toScreen`, `frame`, `enter`, `leave`, `show`, `press`, `mark`, `caretOn`, `typist`, `typedCount`, `typedSeconds`, `streamer`, `h`, `place`, `icon`, `cursorSvg`, `composer`, `message`, `fileChip`, `tag`, `hud`, `checkCameraProps` |
| `scenes/title.html` | A starter title: the course name and the input typing its first line |

## Blocks

Copy a block from `blocks/` into `scenes/` under a meaningful name and change its texts, timing and layout for the film. Their texts are props, so they can be edited in Studio.

| Block | Shows |
| --- | --- |
| `blocks/lesson.html` | A lesson opens: number, part name and headline beside the window, then one sentence is typed into the input and marked in the lesson's colour; the counter runs along the bottom |
| `blocks/chat.html` | A chat: a prompt is typed, sent and answered; the answer streams in ("- " lines become bullets, "# " a heading) while the camera pulls back from the input to the window |
| `blocks/checklist.html` | The recap: a headline and up to six rows, ticked one by one in the parts' colours |
| `blocks/end.html` | The end card: the message, the parts' names as tags, the course name |

A lesson that follows one thing through several steps (one prompt that grows, one document that is edited) is better built as one scene with one workspace and one camera than as a row of blocks: lay the interface out once in world pixels, keep every time in one table that comes from the voice, and let each part of the picture be a function of the film's time.

## Example

`example/` is a whole film built that way (a three-minute lesson, one scene). Read it before a film of that kind and take its structure, never its texts.

| File | Shows |
| --- | --- |
| `example/scenes/film.html`, `example/scenes/film/main.js` | The workspace in world pixels, two windows, the prompt that grows by a part per lesson, the outline of the answer, the plus menu, the pointer, rings, the camera's stations with their creep, the counter and the end card |
| `example/scenes/film/content.js` | Every word on screen in one place |
| `example/scenes/film/film.css` | The film's own layout on top of the kit |
| `example/scenes/cues.js`, `example/tools/cues.py` | The time table and the script that writes it from `audio/words.json` (cue name → scene, word, occurrence) |
| `example/tools/timeline.py`, `example/tools/sfx.py`, `example/tools/beats.py` | Chapter clips and the voice clip, the sound-effect cues and the beat sheet, all from the same table |
| `example/kit.json` | The sound kit: unpitched knocks, clicks, keys and air for an interface on a white page |

To start from it, copy `example/scenes/` over `scenes/` and `example/tools/` into the project, then replace `content.js`, the cue list in `tools/cues.py` and the beats in `main.js` with the new film's.
