# sketchnote: art direction

An explainer taken down as visual notes in a dot-grid notebook while the viewer watches. A black fineliner letters the headings in capitals, writes the notes in a quick print and draws small pictures in a few strokes; two colour markers and a grey one go over them afterwards in streaky passes that leave white at the edges and come out darker where they cross. Every note sits in a container (a box, a ribbon, a speech bubble, a cloud, a ring), little people point and cheer, arrows and dotted trails join the notes up, and the page fills note by note until the camera steps back and the whole page reads as a poster you would pin to a wall. For summaries and takeaways, processes, how-things-work, lessons and talks retold.

Its neighbours: `whiteboard` is a teacher's board, glossy and white, with dry-erase markers, magnets, sticky notes and working wiped and redone, and its camera travels along a wall; here the ground is paper with a printed dot grid and a tooth, the ink is a fine black pen with pressure, the colour is marker that streaks and doubles where passes overlap, and the page is kept. `tablet-sketch` paints one illustration per scene in digital layers with flat fills and throws the page away; `chalkboard` is chalk dust on a dark slate that gets wiped; `colored-pencil` builds layered hatched illustrations on toothy paper; `sketch` draws on cream sketchbook paper with fountain pen and loose watercolour wash. Here a picture is a crisp topic-relevant icon drawn flat in a dozen strokes and readable at a glance (replace the starter icons in `kit/notes.js` with icons matching your topic), and what explains is the structure of the page: headings, containers, numbers, arrows and a takeaway at the foot.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Find a physical route from source to result. In `blocks/place.html`, set `things` in travel order and leave room around the stops. The map follows the route within its margins. In a close-up, pre-draw three poses with `icon("bee", x, y, s, { u, seed, lift })` in `kit/notes.js`. Cycle `lift` through −1, 0, 1, 0 with one shared seed. Only the wings should move.

## The frame test

Pause any frame. It must pass for a scan of somebody's visual notes: a warm white notebook page with a faint dot grid; lines from one black fineliner that wobble a little, swell where the pen pressed and thin where it lifted, and overlap their start where a shape closes; marker colour laid in visible back-and-forth passes, darker where two passes meet, missing the line by a hair and leaving paper at the edges; a grey marker shadow on the lower right of boxes, cards, outline letters and drawings; every word lettered by the same hand. A frame fails if a line is even and straight like a vector stroke, if a fill is flat and fits its outline exactly, if there is a gradient, a glow or a soft drop shadow, if a third marker colour appears, if a word is set in a typeface, or if a picture is rendered rather than drawn.

## Palette

Tokens in `kit/theme.css`; the page reads them through `tokens()` (`kit/page.js`), so a theme change recolours every mark.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#fbfaf5` | The notebook page: warm white, with a tooth multiplied over everything |
| `--dot` | `#cfcabe` | The printed dot grid, 3 vmin apart, anchored to the page (it moves with the camera) |
| `--ink` | `#17171a` | The black fineliner: every line and every word |
| `--note` | `#4a4843` | A softer pen for sources and small labels |
| `--grey` | `#8b919c` | The cool grey marker: shadows, volume, the crescent on round things, the rim of a map |
| `--accent` | `#ffb21c` | The first colour marker (marigold): the thread of the story, banners, fat arrows, bars |
| `--accent2` | `#14a29b` | The second colour marker (teal): the other side, a second series, water |

- **Two colours and a grey.** Everything else is ink and paper. The `pale` marker in `MARKERS` is the grey laid thin (a road, the rim of a field), not a fourth colour.
- **Marker strength, not opacity.** Each marker lays a fixed share of its colour per pass (`MARKERS`) and the passes multiply, so two passes are darker than one and a crossing of teal over marigold turns green-brown, as real alcohol markers do.
- **The accent leads.** Marigold carries the main line of a block (the title's ribbon, the arrows from note to note, the biggest bar); teal answers it. Alternate them from note to note rather than colouring everything both.

## The medium, and how the kit makes it

- **One page, one camera** (`page()` and `pageFor()`, `kit/page.js`): a canvas the size of the frame, with page units equal to frame pixels at zoom 1 and `u` = 1 vmin. `begin(time, cam)` lays the paper and the dot grid under the camera, `end()` multiplies the paper's tooth over everything and darkens the corners a touch, as on a desk under a lamp. The paper runs on past the frame in every direction, so the camera can go anywhere.
- **The fineliner** (`line()`, `ribbon()`): each stroke is a filled ribbon, not a stroked path. Its width follows a pressure curve (fuller in the middle, tapering where the pen lifts), its course wobbles with a seeded hand noise scaled to `u`, a closed shape runs a little past its start (`lap`), and a road can be dashed. Strokes are drawn up to the length that time allows, so a drawing grows in pen order.
- **The markers** (`marker()`, `swash()`, `drawFill()`): a fill is a run of parallel passes at a slant, laid back and forth without lifting, each pass stopping a little short of the outline or running a little over it (`loose`), with a turn at each end. Passes are laid with multiply, so turns and overlaps come out darker and the paper shows through at the edges. `clip` keeps a fill inside one outline and outside others (crescents, the shadow under a band); `swash()` is one broad stroke (under a word, along a road).
- **The hand** (`kit/hand.js`): the note-taker's own letters, drawn as single strokes in writing order on a small grid; no font is involved. `fit()` picks the size and breaks the lines (balanced, never a short word alone on a line), `setText()` turns and lifts each letter a little, the same on every frame. `letter()` (`kit/notes.js`) writes in four styles: `caps`, `note`, `label` and `outline` (hollow capitals filled with marker over a grey shadow).
- **The sequence** (`seq()`): every mark gets a start and an end in clip time: `pen()` for strokes, `fill()` for markers, `write()` for words, `put()` for a whole drawing (ink, then fills, then shade), `wait()` and `at()` to place them. One `pace` (0.62 by default) sets the speed of the hand for everything; `spread` lets many small marks overlap (a hundred circles). `drawItems()` draws each item as far as its progress at `time`.
- **The camera** (`cam(keys, time)`): eased keys of centre and zoom, with the centre moving in step with the zoom so a pull-back does not swing. `whip()` is the exit; `actorsOf()` reports what is in view.

## Shapes, line and light

- **Three pens**: `pens(u)` gives `fine` (drawings, small notes), `pen` (words, outlines of icons) and `bold` (containers, arrows, the road). A drawing uses one or two of them, never a fourth weight.
- **Few strokes.** A bee is a body, two wings, three stripes and a sting; a jar is a lid, a body and a label. If a drawing needs more than about fifteen strokes it is too detailed for a note.
- **Colour after the line.** Fills always come after the ink, slanted the same way across a block, a little off the line. Never colour a shape exactly to its outline, never colour every shape.
- **The grey shadow** falls to the lower right: a band under a box or card, a crescent on the shaded side of a round thing, a copy of outline letters set down and right. Light is only ever implied by these shadows; there are no highlights and no gradients.
- **Containers** (`box`, `banner`, `bubble`, `cloud`, `ring`, `badge`, `tag`, `bracket`, `divider`): drawn with the bold pen, corners slightly overshooting, the box's shadow in grey. A note has one container or none; the page block mixes them so the page does not look like a form.
- **Connectors**: `arrow()` (a fine line with a hand-drawn head), `fatArrow()` (a marker arrow between notes), `dotted()` (a dotted trail, with a loop when there is room), `sparks()` (little strokes round something that matters).
- **Layout**: a loose grid with air around each note, the title at the top, notes in reading order (along the rows, then back along the next in a snake) and a takeaway at the foot. One big thing per block.

## People, places and things

- **People** (`person()`): a round head with dot eyes and a mouth for the mood (`happy`, `wow`, `sad`, `neutral`), a pear-shaped body in one marker colour, stick arms and legs. Poses: `stand`, `wave`, `point`, `cheer`, `think`, `present`, `shrug`, `sign`, `walk`, `carry`; `flip` turns them round; `hair` is a few strokes (`spiky`, `bob`, `bun`, `cap`, `none`). They present, point at the next note and cheer at the end. Never a portrait, never a real person, never a known character or mascot.
- **Icons** (`icon()`, 66 drawings in a unit square, from `bulb`, `clock`, `heart` and `globe` to `bee`, `jar`, `hive`, `wheat` and `factory`): one or two markers each, with a grey crescent. `iconName()` finds a drawing for a word in German or English, also inside compounds (`Blumenwiese` gives `flower`, `Honigglas` gives `jar`); a word it does not know gets the fallback (a star, a bulb, a target).
- **Places** (`blocks/place.html`): a hand-drawn piece of land (a rounded shape with a grey rim), a stream, a few tufts of grass, a dotted way from stop to stop, each stop a white card with its drawing knocked out of the land, a pin on the first and a compass. An invented place drawn from words, never a real map.
- **Charts** (`bars()`): bars drawn with the pen and filled with marker, values lettered at their ends, names under or beside them, a baseline; the biggest bar in the accent. Never the look of a charting library: no gridlines, no axis ticks, no legend box.
- No brand, logo, product, interface or trademark on the page, no real conference, school, talk or lecture series as the subject of the notes, and no real person's name in a heading.

## Type

The hand in `kit/hand.js` is the only lettering; there are no font files. Sizes are cap heights in vmin.

| Role | Size (vmin) | Style |
| --- | --- | --- |
| Title (title scene) | 8.6 to 10.5, fitted | `outline`: hollow capitals filled with marigold, the `*word*` in teal, a grey shadow |
| Title of a block | 4.6 to 6.6 | `caps` or `outline`, one or two lines |
| Statement | 4.8 to 6, fitted | `caps`, up to five lines, in a box |
| Number | 18 to 25 | `outline`, the unit beside it at about half the size |
| Note heading | 2.6 to 4.4 | `caps`, on a ribbon or over a box |
| Note text, speech bubble | 2.6 to 3.8 | `note`, two or three lines, balanced |
| Kicker, label, source | 2.4 to 3.4 | `label` (small capitals), sources in `--note` |

- A word between asterisks in a prop (`*Honig*`) gets the accent: a marker swash under it in `caps` and `note`, the second colour in `outline`.
- Numbers in the film's locale (German by default: "1.200", "80 %" with a narrow space).
- Real umlauts and ß; other accents are built from the base letter and the mark. A character the hand does not know is drawn as a small box, never dropped.
- Every text prop also stands in transparent HTML over its written words (`P.proxy()`), so Studio can find and retype it.

## Motion

- **Drawing order**: container, then its heading, then the drawing (ink, fill, shadow), then the note; an arrow is drawn once both of its ends are on the page. Ink before marker, marker before grey, always.
- **Writing** runs at the speed of a hand: letters per second with a ceiling per line (`lps`, `most`), pauses between words and longer ones between lines, scaled by `pace`.
- **The camera** sits close on the note being made (zoom about 1.1 to 1.45), rides to the next one and steps back when a block is complete. In `blocks/page.html` the step back is the signature: the last note done, the camera pulls back to the whole page in about 1.7 s and holds the poster.
- **The title** is the exception to drawing order: its frame 0 is the finished page, the camera drifting in by 3.5 % over seven seconds and a few sparks round the drawing.
- **Life**: drawings do not move once drawn; what moves is the hand (new strokes) and the camera. People are drawn in a pose, not animated.
- **Exits** (`out` on every block and the title): from `out` the camera whips sideways onto clean paper in 0.6 s, with a motion blur along the pan; 0 holds to the cut.
- Every value comes from `time` and the props: the plan of a block (positions, timings) is built once per props and frame size and kept, never advanced from frame to frame.

## Blocks

Copy a block into `scenes/` under a meaningful name, then change its props or its code. Every block works at 16:9, 9:16 and 1:1, takes `out` and reports its main things as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | The cover of the notes: the title in outline capitals, the series on a teal ribbon, a line under it, a big drawing with a looping dotted trail, a presenter and corner marks; frame 0 is the full picture | `kicker`, `title`, `note`, `icon` |
| `blocks/statement.html` | One sentence in capitals in a box, with a "!" badge and a kicker, a drawing in a ring and a smaller note with an arrow to it | `kicker`, `text`, `note`, `icon` |
| `blocks/number.html` | A figure in outline numerals with its unit; a percentage counts itself out in 100 circles, a small count in drawings, any other figure gets one drawing in a ring | `kicker`, `value`, `unit`, `label`, `note`, `icon` |
| `blocks/steps.html` | Steps along a dashed road with a numbered badge, a drawing, the step word in capitals and its note; a flag at the end of the road | `kicker`, `title`, `steps` (`Word: rest`, 2 to 6), `icons` |
| `blocks/chart.html` | Hand-drawn bars (upright, or lying for long names), the biggest in the accent, a person explaining in a speech bubble with an arrow to the bar it means, the source at the foot | `kicker`, `title`, `items` (`Name: value`), `unit`, `note`, `source` |
| `blocks/place.html` | A place drawn from words: land, a stream and a dotted way past a card for each thing there, a pin, a compass, a note at the foot | `kicker`, `place`, `things` (up to 7), `note` |
| `blocks/page.html` | The signature: a whole page of notes filled one by one in mixed containers, fat arrows from note to note, a takeaway at the foot with a person pointing, then the pull-back to the poster | `title`, `notes` (`Heading \| icon \| text`, up to 6), `footer`, `containers`, `pace` |
| `blocks/outro.html` | The takeaway card under a ribbon, a tick for every point, a person cheering beside it and a line to sign off with | `kicker`, `title`, `points` (up to 5), `sign` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/page.js` | The medium: `page`, `pageFor` (paper, dot grid, tooth, camera, `box`, `proxy`, `knock`), the fineliner (`line`, `ribbon`), markers (`MARKERS`, `marker`, `swash`, `drawFill`), the sequence (`seq`, `progressOf`, `drawItems`), the camera (`cam`, `whip`, `actorsOf`), geometry (`resample`, `length`, `bbox`, `shift`, `inside`, `pathOf`, `pointAt`, `sub`), `noise1`, `E`, `ramp`, `frame`, `tokens` |
| `kit/hand.js` | The hand: the letterforms, `glyph`, `parseStrokes`, `measure`, `fit` (sizes and balanced lines), `setText`, `words`, `upper`, `hash` |
| `kit/notes.js` | Things on the page: `letter`, `swashUnder`, `textSize`, containers (`box`, `banner`, `bubble`, `cloud`, `ring`, `badge`, `tag`, `bracket`, `divider`, `note`, `noteKinds`), connectors (`arrow`, `fatArrow`, `dotted`, `sparks`), `icon`, `iconName`, `iconNames`, `person`, `bars`, `valueText`, `doodle`, `put`, `pens`, shapes (`arc`, `oval`, `rrect`, `bez`, `curve`, `loopCurve`, `starPts`, `cloudPts`, `join`) |
| `kit/kit.js` | `fontsReady`, `keyed` (a plan kept per props and size), `items` (lists split at `;` or new lines), `numbers`, `formatNumber`, the check-camera props (`checkCameraProps`, `checkCamera`) |
| `kit/theme.css` | Tokens, the page canvas and the transparent word layer (`.proxy`) |

## Don't

- Even vector lines, flat fills that fit their outlines, colour in every shape, a third marker colour.
- Gradients, glows, soft drop shadows, highlights, photographs or rendered pictures.
- A typeface anywhere in the picture; a word that is not written by the hand.
- Detailed illustrations: a note's drawing is an icon, not a scene.
- Notes without containers or order, crowded edge to edge; a page that never steps back.
- A real person's face or name, a brand, logo, product or app interface, a real conference, school or speaker as the subject of the page, a known character or mascot.
- Figures presented as real data: a chart's source line says when the values are examples.
- A camera that spins or shakes, more than one whip per block, flashing.

## Pitfalls

- **Slow hands.** Durations add up: a ribbon, a heading, a drawing and a note take three seconds at the default pace, six notes eighteen. Keep notes short, lower `pace` in `seq` for a dense block, or use `spread` for many small marks; `blocks/page.html` fits its notes into its `pace` prop on its own.
- **Drawing off camera.** A drawing put while the camera is still close on something else is drawn where nobody sees it. Start the step back before the next thing begins, or `q.at()` the next thing to after the camera move (the outro waits for its pull-back before the person is drawn).
- **Outline letters are wider than their strokes.** The hollow capitals and their shadow stand out beyond the skeleton the hand measures; leave a gap of about a sixth of the cap height before a unit, an arrow or the next word.
- **Arrows across words.** Start an arrow beside its note, not at the note's centre, and end it short of the target; a dashed road stops short of the badges on it.
- **Lone words.** A narrow bubble breaks "Im / Honigmagen geht es …"; `fit()` avoids a short word alone on a line and balances the lines, but only if you pass a realistic `width`.
- **Words the drawings do not know.** `iconName()` falls back to a star; pass `icon`/`icons` explicitly when the subject matters, and add an alias in `ALIASES` (`kit/notes.js`) rather than a second drawing for the same thing.
- **A tall page of thin strips.** Four notes in a column on 9:16 become slivers; the page block puts four notes in two by two and five or six in two columns.
- **The pull-back that shows too little.** The camera ends at zoom 1 on the page's centre; anything placed beyond the frame at zoom 1 is never seen whole. Lay out every block for the full frame first, then choose the close-ups.

## Lineage

Inspired by the Sketchnote style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
