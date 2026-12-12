# manga-panels: art direction

A manga chapter that moves. Every frame is a printed page in one black ink on warm off-white paper: panels ruled with a pen and cut on the slant when the action hurries, white gutters between them, and inside them a small original cast drawn the way a weekly magazine draws its leads, big eyes with two catch lights, hair in hard black masses or in screentone, a few lines for a mouth. Greys do not exist: every half-tone is screentone, round dots on a 45° screen kept at their printed size however large the picture gets, or a dot gradation cut from a sheet for skies and shadows. The medium's own tricks carry the drama: speed lines and focus lines that boil from drawing to drawing, a burst of ink spikes for a shock, gloom lines hanging over worry and floating bubbles over joy, sound effects lettered by hand in fat capitals that shake on twos, balloons whose tails point at the speaker, black caption boxes, and the grid itself, which can split a single second into six panels. Two characters (Hana and Daichi) act in every block: they talk with their mouths moving, point, wonder, decide, cheer, gape and sweat, on threes, as limited animation of a manga would. For explainers with drive, launches, openings, music videos and anything that wants a cast and a punchline.

Beside its neighbours this one is a page and a story. `pop-art` blows a single comic panel up to a gallery canvas in flat primary colours and coarse coloured Ben-Day dots, with everyday objects as its heroes; here there is no colour at all, the dots are a fine printed screentone, the heroes are people, and the page is a sequence of panels read one after another. `halftone-dossier` reproduces a desk of documents and photographs through a newspaper screen in black, red and ochre; here nothing is photographic, everything is drawn with a pen, and the dots are a tone laid on a drawing, not the way a photograph is printed. `text-flash-cuts` is words alone, cut card to card in a didone, with drawings flashing between them; here the words live inside balloons, boxes and sound effects, and the pictures carry the film.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Direct the reader across the gutter

Establish the geography before the reaction. Put `place('street', w, h, { u, seed })` or a roof railing behind the lead. Draw it 15 percent wider than the panel with `drawPlace` and pan the background inside a saved transform. Stop the pan when the other face turns. Cut in close enough to read the pen strokes around the iris. Keep the nearer pupil off the gutter and all lettering out of the partner’s face.

## The frame test

Pause any frame. It must pass for a page of a printed manga: one ink on paper, no colour and no smooth grey anywhere; every grey a dot screen or a dot gradation; panels with ruled ink borders and paper gutters; at least one face large enough to read its expression on a phone in 9:16 and 1:1; an effect of the medium (speed lines, focus lines, a burst, gloom, bubbles, a sound effect) wherever a feeling or a hit happens; type in balloons and boxes, never floating free except the title and sound effects. A frame fails if anything is in colour, if a grey is a flat tint or a blur, if a figure looks like a known series' hero, if the dots grow when the picture scales, if a word sits loose on the art without a balloon or a box, or if the smallest word cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f6f2e9` | The page, warm and never pure white; the background in `video.json`; every white in the pictures, the balloons and the fill of the big letters. |
| `--ink` | `#17140f` | The one ink: lines, solid blacks, every dot of every tone, the caption boxes, the kicker. |
| screentone | `tone(d)` in `kit/ink.js` | Greys from 0 to 1 as dots on a 45° screen with a cell of 0.62 vmin (holes in ink past half), or `kind: 'line'` for ruled hatching. The only way a grey is made. |
| gradation | `gradTone()` | A dot gradation cut from a sheet: skies (0.4–0.5 at the top to paper at the horizon), the shadow at the top of a panel, the glow behind a close-up. |
| paper fibres | `S.end()` | The paper's fibres and a faint darkening at the page's edge, multiplied over everything. |
| `--tone` | `#8a857c` | What a 50 % tone reads as from afar: for HTML only, never painted as a flat grey. |
| `--accent` | `#17140f` | The `*word*`: it is set in Dela Gothic One, not in a colour. |

## The medium, and how the kit makes it

Everything is drawn into one canvas per scene by `kit/ink.js`: `stage()` gives the page (`S.begin`, `S.panel`, `S.draw`, `S.end`, `S.F` for the format, `S.u` for 1 vmin). A panel is a rectangle `[x, y, w, h]` or a polygon (a slanted cut); its picture is drawn with the origin at its centre and clipped to it, and its border is ruled after. A tone is a `CanvasPattern` whose transform is reset to the inverse of the context's scale each time it is used (`fit()`), so its dots stay the printed size when a figure is drawn at any scale or a panel lands 7 % large. Gradations are drawn dot by dot once into a cached plate. The cast (`kit/cast.js`) draws through a proxy that fits every tone it is given. Places (`kit/world.js`) are ruled in one-point perspective with a pinhole camera and painted once per panel size. The HTML layer over the canvas holds the words: balloons and boxes are drawn on the canvas round the measured text.

## Shapes, line and light

The line is a pen line: closed shapes outlined in ink of about 0.35 vmin for figures and 0.42 vmin for panel borders, effects drawn as tapered strokes (`taper()`) that swell in the middle and end in points. There is no light source in the painterly sense: a shape is paper, ink or a tone, its shadow a crescent of a darker tone on the side away from the top-left, hair carries a paper shine band. Black areas are large and flat (coats, long hair, night skies); a night scene inverts the page, lines and windows in paper on ink. Skies are gradations with outlined cumulus heaped on a flat base; buildings are ruled facades with toned windows, sign boards with blank marks, power poles and sagging wires.

## People, places and things

Hana (long black hair, black bomber jacket over a white tee, toned trousers) and Daichi (spiky hair in screentone, black long coat, white shirt and black tie) are original designs of no existing series. Their faces have large eyes with two catch lights, small noses, mouths that change shape with the vowels, blush as hatching and sweat as a drop with a highlight. They act through `perform()` in `kit/rig.js`: stand, walk, point, wave, cheer, shrug, think, gesture, nod, surprise, shock, laugh, slump, resolve, look, face. Places: `street` (a narrow shopping street with awnings, blank signs, poles and wires), `roof` (a school roof with a chain-link fence, a water tank and the city beyond), `room` (a classroom with windows down the left, desks and a board), `sky`; each by day or by night. Moods as backgrounds (`paintMood()`): bubbles for joy, speed lines for resolve, gloom lines for worry, focus lines for a shock, a light tone for calm; plus `sunburst()` for triumph.

## Type

Two faces, both shipped under the SIL OFL: Dela Gothic One for the title, numbers, time stamps, kickers, the arrow box and every sound effect; Shantell Sans Bold, a hand-lettering face, for what is said in balloons and boxes. Balloon text is centred, broken into balanced lines (`kit/letter.js`), and the `*word*` jumps to Dela Gothic One at the same size, the way a letterer bolds a stressed word. The title is paper capitals inside a heavy ink outline with a hard ink shadow, the accent in ink inside a paper outline. Sound effects are drawn on the canvas letter by letter, each turned and sized on its own, paper inside a heavy ink line inside a paper halo. Sizes are in vmin: balloons 5–6.4, captions 3.4–5.2, titles up to 16, numbers up to 46. German umlauts and ß are in both faces.

## Motion

The page is printed; what moves is drawn. Timing is limited animation:

- Characters act on threes: `perform(script, time, build, { fps: 8 })`; mouths and blinks follow on threes; a reaction switches on the drawing, without an in-between.
- A panel lands on a drawing: its picture 7 % large for the first twelfth of a second, 2.5 % for the next, then it sits (`landing()`). Panels arrive one after another in reading order, left to right and top to bottom.
- Effects boil: speed lines, focus lines and bursts cycle through three drawings on twos; sound effects shake on twos and grow in with a little overshoot; sweat drops jump on twos.
- A number rattles up on twos, slams down 14 % large and settles in two drawings while the page shakes for 0.3 s.
- A balloon lands with its first word, a reaction comes 0.2 s after the line is done.
- The exit (`out`): the page swings away from its left edge in 0.5 s, darkening as it turns, and leaves clean paper for the next block, whose first panel lands on its first frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening page, whole from the first frame: the lead in a big slanted panel with her hair in the wind and focus lines boiling, a fist coming up at 0.9 s; the partner gaping in a small panel with `!?` at 0.6 s; her eyes in a strip, a glint at 1.5 s; the title lettered across the page under a black kicker | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence, said in a close-up: the speaker's mood as the background, the balloon at 0.3 s, the mouth moving on threes, a hand on the stress; when the line is done the listener in the side panel reacts (surprise, shock, laugh, nod, resolve, think, slump). Without a listener the speaker takes the page | `text`, `who`, `face`, `listener`, `react`, `out` |
| `blocks/number.html` | A number as an impact: it rattles up through speed lines and slams down at 0.9 s in a burst of ink spikes, the page shakes, the caption box lands, the partner takes the shock with sweat flying | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `who`, `out` |
| `blocks/steps.html` | Two to four steps as a four-panel strip (yonkoma), one panel every `gap` seconds with its number on the border and the step in a box; the character explains, wonders, decides and cheers. Upright panels in a row at 16:9, a vertical strip at 9:16, a grid at 1:1 | `title`, `step1`–`step4`, `who`, `gap`, `out` |
| `blocks/place.html` | A place, established: a whole street, roof, classroom or sky ruled to one vanishing point, by day or night; the caption box with the name and the detail at 0.35 s; at 1.0 s an inset lands over the corner with the character taking it in | `place`, `detail`, `kind`, `night`, `who`, `out` |
| `blocks/chart.html` | Up to eight values as inked columns that shoot up on twos with a jolt where they stop; the highest (or `highlight`) solid ink with speed lines rising behind it; the character points at it and lights up | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `who`, `out` |
| `blocks/outro.html` | The chapter's last panel: the cast on a ledge against a low sun and its rays, waving and cheering; at 0.8 s the black arrow box slides in on three drawings with the sign-off, the next chapter's line under it at 1.25 s | `title`, `sub`, `who`, `out` |
| `blocks/split.html` | Signature: one second cut into three to six panels, each a slice of the same second with its time stamp (0,00 s to 1,00 s) and its caption, each framed tighter or wider than the last: the eyes, the face, the hand, the run, the hit, the result. A fast process told as a moment | `kicker`, `beat1`–`beat6`, `who`, `gap`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/ink.js` | The medium: `stage()` (`S.begin`, `S.panel`, `S.draw`, `S.end`, `S.F`, `S.u`), `tone`, `fit`, `fillTone`, `gradTone`, `setCell`, `cel`, `stroke`, `taper`, `path`, `poly`, `circle`, `oval`, `ribbon`, `flutter`, `crescent`; effects `speedLines`, `focusLines`, `flash`, `shockLines`, `sweat`, `sparkle`; lettering `sfx`, `balloon`; `arrive`, `metrics`, `at`, `bbox`, `rng`, `canvas`, `cached`, `INK`, `PAPER`; re-exports `clamp`, `lerp`, `hash`, `TAU`, `E`, `held`, `drawingAt` |
| `kit/page.js` | The page: `pageOf` (margin and gutter), `quad` (slanted panels), `landing`, `speak` (a balloon with its lettering and a tail that stops short of the face), `turnPage` (the exit) |
| `kit/rig.js` | The cast's skeleton and acting: `perform`, `ACTIONS`, `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`; `E`, `ramp`, `held`, `drawingAt`, `hash` |
| `kit/cast.js` | The characters in ink: `CAST` (hana, daichi), `castOf`, `buildOf`, `LIGHTS`, `colours`, `drawFigure`, `faceOf` (where a face is, for close-ups and balloon tails) |
| `kit/world.js` | The places and moods: `PLACES`, `place`, `drawPlace`, `paintSky`, `cloud`, `sunburst`, `bubbles`, `moodOf`, `paintMood` |
| `kit/letter.js` | The lettering: `setLines` (balloons and boxes), `setDisplay` (titles), `words`, `balance`, `breakLines`, `wordTimes`, `setText`, `capOf` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `count`, `markup` and the rest of the shared set |
| `kit/theme.css` | The tokens, the two faces, `.page`, `.type`, `.say`, `.title`, `.kicker`, `.cap`, `.label`, `.num` |
| `kit/fonts/` | Dela Gothic One and Shantell Sans Bold, latin and latin-ext, with their licences |

## Don't

- No colour, not even a spot colour; no flat grey, no blur, no gradient fill: greys are dots.
- Don't scale a tone with the picture: always fill through `fit()` (or `fillTone`, `cel`, the cast's proxy).
- Don't let words float on the art: dialogue goes in balloons, narration in boxes, names in the caption box; only the title and sound effects are lettered free.
- Don't animate on ones inside a panel: characters on threes, effects on twos, landings on the drawing. Nothing eases in and out like a slide deck.
- Don't draw a known series' hero, uniform, symbol or catchphrase, and don't letter Japanese you cannot read; sound effects are German words (WUSCH, ZACK!, !?).
- Don't put more than six panels on a page or a balloon over a face; keep a face visible in every page.
- Don't fill the page edge to edge: the margin and the gutters are part of the look.

## Pitfalls actually hit

- A light or white garment on a paper figure reads as bare skin or as an unfinished drawing; a white crown of spiky hair read as a crown: light hair is screentone with a paper shine band and strands.
- Tones drawn into a scaled context grow their dots; every `fillStyle` assignment in the figure code goes through a proxy that calls `fit()`.
- Gradations drawn dot by dot each frame are slow: they are cached as plates per size.
- An eye close-up framed by the panel's height put both eyes outside a narrow panel: frame by width (`k = min(w / 8.5, h / 3.2)`).
- `faceOf()` must add the head's own offset (the eye line is 0.255 head heights above the neck pivot, not 0.385).
- A balloon's tail aimed at the mouth crossed the face: it stops 0.62 head heights short (`speak(..., { short })`).
- Accented words are set in the wider display face: lines must be measured with it, or the text spills out of its box.
- An ellipse round a block of text needs about √2 of the text's half-size on each axis; 1.2 let the corners out.
- The first page turn hinged toward the viewer and read as a zoom; it swings away now.
- A big number's outline and shadow add a quarter of its size to its width; leave room or it touches the panel edge.
- In 1:1 the title covered the eye close-up; the panels are arranged per format so the title lies over the lead, never over a face it would cut.

## Lineage

Inspired by the Manga Panels style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
