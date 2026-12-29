# Lernwerk: a lesson on a white page

The look of a crisp, distraction-free e-training on a white page: clean HTML interfaces, documents, forms, checklists or conceptual diagrams rebuilt in code, near-black Geist typography, hairline borders, soft shadows, and colour used strictly where it carries meaning. Every frame reads like a calm, exact slide with a smooth camera travelling across one workspace.

**Adapting to any topic:** While the starter example demonstrates an AI chat interface, `lernwerk` works for **any structured training, onboarding, software walkthrough, workflow guide, document review, compliance/process lesson or conceptual course**. Rebuild whatever real interface, form, table, diagram or workspace the lesson is about using the same monochrome chrome and semantic highlighter tokens. The workflow skill plans the lesson; this file is only the look.

## In the renderer

Keep the element that changes in view through the interaction. The camera can track through intermediate keys. Use an explicit ease at a stop and hold the final position while the result is read. In `composer` the input edge darkens when the send action becomes available. Align this change with the first visible input. Check accented characters and the longest line with the real font loaded.

Use `pointAt(pointer, x, y, scale)` with a square pointer containing `cursorSvg`. The tip then stays on the control as the button compresses. Use `typedSeconds` for the completion cue so that the last visible glyph lands before the action.

## Palette

Tokens live in `kit/theme.css`.

- **Ground:** `--page` #ffffff in every frame. No dark scenes, no coloured backgrounds, no gradients.
- **Neutrals:** `--wash` #f7f7f7 (quiet second surface), `--raised` #f1f1f1 (soft buttons, chips at rest), `--line` #e4e4e4 (hairlines), `--edge` #cfcfcf (borders that must be seen), `--ink` #0d0d0d (text and the lesson's one action colour), `--ink-2` #5d5d5d, `--ink-3` #9a9a9a.
- **The lesson's own controls are monochrome.** Numbers, buttons and tags of the lesson are ink on white: a black disc, a black pill.
- **The product looks like the product.** Its page, its input, its send button, its message bubble, its menus and its small icons take their colours, corners and shadows from the `--app-…` tokens. A film sets them from what it measured in the live product (see "Look at the product first"); the defaults in `kit/theme.css` are a neutral interface for a product that does not exist.
- **Colour means something.** `--blue`, `--green`, `--amber`, `--violet`, `--pink`, `--red`, each with a pale `-tint`. Never give a meaning the hue of the product's own buttons or bubbles: a mark in that hue disappears on them. A film assigns each hue one meaning in `direction.md` (a part of the prompt, a step, right, wrong) and keeps it to the last frame. A hue appears as a highlighter mark behind text, a tag that names it, a file's icon tile, a tick. Never as a background, a border around a card or a decoration.
- At most three of the lesson's hues in one frame, except where all parts stand together (a finished prompt, the recap). The product's own colour does not count. Red is only for what is wrong.

## Type

- Geist for everything, JetBrains Mono only for code and literal file names inside code. Both come from the tool's library; nothing is fetched.
- Weights 400 to 600. Nothing bolder, nothing italic, no capitals for emphasis, no letter-spacing on labels.
- Sizes at 1080p: display 120 px (the title, one per film), headline 84, statement 62, interface text 34, labels 28, the lesson counter 25. Nothing under 24 px is on screen while the viewer is meant to read it; the camera pushes in until interface text reads at 34 px or more.
- Tracking tightens with size: −0.04 em at display, −0.028 em at statement, about −0.008 em at text.
- Headlines and statements are left-aligned beside a thing, or centred when alone. At most two lines; `text-wrap: balance`.
- Sentence case everywhere. No full stop after a headline or a label.

## Shapes and depth

- One radius family for the lesson's own parts: 14 px for small controls and marks, 24 for cards, 36 for windows, and full pills for chips, tags and buttons. The product's input, bubble and menu take their corners from the product (`--app-r-input`, `--app-r-bubble`, `--app-r-menu`). The input is a pill that grows upward with its text: on one line its buttons stand beside the text, with more lines or a file in a row under it (`composer().fit()`); check in the live product which it does.
- Depth is a hairline plus a soft, wide shadow (`--shadow-input` under the input, `--shadow-float` under windows and menus, `--shadow-card` under cards). Shadows are neutral black at 3–9 %; nothing glows and nothing is tinted.
- The white workspace carries a faint dot grid (`.dots`, 64 px, #dcdcdc) so a camera move reads as travel. It is the only texture.
- Icons: one family in `kit/lernwerk.js` (`icon(name)`), a 24-unit box, round joins, one stroke of about 1.9. Draw a new icon in the same way; never mix in filled or two-tone icons.

## The interface on screen

- Build the lesson's interface from the kit's parts as real HTML: `composer`, `message`, `fileChip`, `tag`, `.lw-window`, `.lw-menu`, `.lw-chip`, `.lw-table`, `.lw-check`. Real strings only: a real prompt, a real answer, real file names. Nothing that stands in for content (grey bars, lorem).
- The product is named in plain text (its name in the window's title row). No logo, mark or mascot of the product or of anyone else, and no copy of its icon drawings.
- Text arrives the way it does in the product: a prompt is typed with a caret (`typist`, `typedCount`), an answer streams in word by word (`streamer`), a working line shimmers (`.lw-thinking`) before the answer.
- What the voice names gets marked at that word: a highlighter sweep (`.lw-mark`) or an underline (`.lw-under`) in the meaning's hue, and a tag that names it. A mark stays while the idea is on the table and leaves with it.
- A thing is shown once and then grows: the same prompt gains a part per lesson, the same thread gains a message. Do not rebuild a similar screen from scratch in the next scene.
- A page rebuilt from a live product stands in the product's own pixels: one element of the captured window's size, scaled by the film's factor, so every measured position goes into the CSS unchanged. Rings, the pointer and everything else the lesson adds lie outside it in film pixels.
- Small print the voice refers to (a notice, a legal line) is ringed where it stands and quoted in reading size beside the page, in the product's exact words.
- The pointer makes every click of the visit, and a ring opens where it clicks. Its way to a control never crosses another one.

## Look at the product first

A lesson about a real product shows that product as it is today. Before the style frames, open it and measure it; the superint-video skill's `references/live-interface.md` has the whole pass. In short:

- Open the product with the Chrome DevTools MCP server (or the browser tool the host has) in an isolated context, in the film's colour scheme and language, at twice the pixels. Ask the user before signing in, sending a message or accepting terms, and say what each would show.
- Walk every state the film shows: empty, typing on one line and on several, each menu, a sent message, an answer while it is written and when it is finished, what stands under it, the end of a conversation. Save a capture of each in the film's `process/live/` and read sizes, colours and the exact strings from the page.
- Decide one factor from the product's pixels to film pixels (16 px text at 34 px is 2.125) and use it for every size.
- Set the `--app-…` tokens in the film's own CSS and write the other measured values (type sizes, line heights, paddings) as rules there, each with its source value in a comment. `example/scenes/film/film.css` shows the form.
- Write `process/live/notes.md`: what was measured, what was not seen and what stood in for it, and where the film departs from the product on purpose. The report repeats the last two.
- Leave out what the lesson does not need (navigation, sign-in buttons) rather than inventing it. The captures never appear in the film.

## Lesson furniture

- The lesson counter (`hud`) sits at the bottom from the first lesson to the last: the course name, the lesson's name, "2 / 5" and one bar per lesson. It hides on the title and the end card.
- A lesson opens with its number in a black disc (`.lw-num`) and its name as a headline, beside the interface, never on an empty card of its own.
- A comparison is two columns on the same baseline, weak on the left, strong on the right, labelled with a red and a green tag. Only what differs is marked.
- The recap is a checklist (`.lw-check`): one row per lesson, ticked in the lesson's hue as the voice names it.
- The end card is the message as a statement, the course name under it, on white.

## Motion

- Short and calm. Things arrive in 0.35–0.5 s (`enter`: a fade and a settle of about 22 px), leave in 0.25 s (`leave`), and never bounce, overshoot, spin or scale up from nothing.
- Eases from the kit: `out` for arrivals, `inOut` for moves, `travel` for the camera, `in` for exits.
- A press is 0.1 s down to 94 % and back (`press`). The send button goes from its pale state (`off`) to its full colour when there is text, and shows a stop sign while an answer is written (`busy`).
- One camera over one workspace (`cameraAt`, log-scale zoom). A move takes 1.2–2.5 s and starts as the sentence before ends; a hold creeps by about 0.6 % a second (`creep`) so no frame stands still.
- Typing runs at about 30–40 characters a second with a breath at commas and full stops; an answer streams at 12–20 words a second. Neither is ever faster than a viewer can follow, and long text may be cut short by a camera move once its point is made.
- A highlighter sweep takes 0.35–0.5 s from left to right, on the word.
- An interface needs time to act. Where a page loads, an answer is read or the camera changes lessons, the voice waits: `example/tools/pauses.py` puts those silences into the assembled voice and shifts the word times, so the picture never has to rush.

## Frames

- The edges of a close frame lie on lines of the page, never through its parts: in the gap between two parts, in an empty margin or outside the window. `framed(zoom, { left | right | x, top | bottom | y })` makes such a camera and keeps those edges while it creeps; `stations` turns a list of them into the camera's keys.
- The counter covers the lower 88 px, so a frame's lower edge is the counter's upper edge. It lies under the input, between an answer and the signs under it, or under the window.
- The camera goes with the content. When a message is sent and the page scrolls, the next frame holds the message, the waiting sign and the answer together; a frame that shows an empty page with one dot is a mistake.
- What lies over the whole page (a sign-in window, a question before something is deleted) is shown with the whole window, so it stands where the product puts it.
- The teaching column is in the picture only when all of it fits. When the camera goes in on the page it steps back; beside a close-up of a side panel, the lesson's statement stands in the free white next to it.

## Don'ts

- No gradients, glows, glass, blobs, sparkles, confetti, emoji, stock illustration or 3D.
- No coloured or dark backgrounds, no tinted cards, no accent bar beside a card, no drop shadows on text.
- No people, mascots or robot faces. The interface, the prompt and the answer are the cast.
- No logos or brand marks. No screenshots: the interface is built, so it stays sharp at every zoom.
- No decorative labels, version strings or fake metrics. Every word on screen is an action, a name, a fact or a value from the lesson.
- No two scenes cross-faded. One white world; the camera or one carried element makes the change.

## Pitfalls

- **An interface from memory.** What you remember of a product is a version or two old and looks right to you. The first film in this style had a black send button, a grey bubble and a notice under the input; the product had none of the three. Measure the live product, and put each style frame beside its capture.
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
| `kit/lernwerk.js` | `fontsReady`, `eases`, `span`, `during`, `keyed`, `cameraAt`, `creep`, `framed`, `stations`, `applyCamera`, `toScreen`, `frame`, `enter`, `leave`, `show`, `press`, `mark`, `caretOn`, `typist`, `typedCount`, `typedSeconds`, `streamer`, `h`, `place`, `icon`, `cursorSvg`, `composer` (with `fit()`), `message`, `fileChip`, `tag`, `hud`, `checkCameraProps` |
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
| `example/scenes/film/film.css` | At the top the product's look as measured live (the `--app-…` tokens and the rules for message, answer, table and menu, each with its source value), then the film's own layout on top of the kit |
| `example/scenes/cues.js`, `example/tools/cues.py` | The time table and the script that writes it from `audio/words.json` (cue name → scene, word, occurrence) |
| `example/tools/timeline.py`, `example/tools/sfx.py`, `example/tools/beats.py` | Chapter clips and the voice clip, the sound-effect cues and the beat sheet, all from the same table |
| `example/tools/pauses.py` | Silences in the assembled voice where the interface acts (a page loads, an answer is read, the camera changes lessons); run it between `voice assemble` and `tools/cues.py` |
| `example/kit.json` | The sound kit: unpitched knocks, clicks, keys and air for an interface on a white page |

To start from it, copy `example/scenes/` over `scenes/` and `example/tools/` into the project, then replace `content.js`, the cue list in `tools/cues.py` and the beats in `main.js` with the new film's.
