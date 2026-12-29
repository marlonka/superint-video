# stick-figure: art direction

An explainer acted out by stick people on warm cream paper. One round pen of even width draws everything: the people, the ground they stand on, the board they hold up, the houses behind them, the rows of a chart and the rings round a group. The people are simple (a ring for a head, straight bones, dot hands, short feet) but they behave like people: they carry their weight on one foot, walk without their feet sliding, turn their head a moment after their body, blink, look at what they point at, take a breath before they lift something heavy. A single cobalt marks the one person, number or word that matters, and it is the colour of the note-taker, who writes short lines by hand and draws arrows to what they mean. For social ideas, networks and behaviour, science told through people, comparisons and surveys.

Its neighbours: `whiteboard` is a teacher at a glossy board with dry-erase markers, magnets and working that gets wiped and redone; `sketchnote` is a page of visual notes in fineliner and streaky marker, with lettered capitals, containers and icons, filling note by note into a poster; `tablet-sketch` paints one illustration per scene in flat digital layers; `sketch` draws on cream sketchbook paper with fountain pen and watercolour wash; `colored-pencil` builds layered illustrations from coloured pencil strokes. Here the line never changes its width, there is no texture beyond the paper and no colour beyond one cobalt and its pale wash, the type is set rather than lettered (a clean sans for what is said, a handwriting for what is noted), and the subject is always people acting an idea out — adapt the props, charts and settings to whatever topic the film explains.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

In `kit/world.js`, `building(seed, x, y, w, h)` returns a `body` and separate `strokes`. Fill the body with paper and lay its `shadow` polygon over it before inking, keeping distant roofs behind it. The dormer and split panes appear on broad facades. Let a walker pass behind a lamp and in front of those windows. Plant the feet and hold the gaze on the next destination before an arm points.

## The frame test

Pause any frame. It must pass for a page from a thoughtful illustrator's explainer: cream paper with a barely visible mottle; every line from one pen with a round nib, the same width from end to end, a little thinner for small people and things in the distance, pencil grey for what is far away or not yet important; people with paper-filled ring heads, two dot eyes (one in profile), straight limbs bending softly at knee and elbow, a dot for each hand, a short tick for each foot and a faint shadow where they stand; one cobalt; headlines in a clean geometric sans, notes in a quick handwriting. A frame fails if a line swells or tapers like a brush, if a person has fingers, clothes, hair, a nose or a mouth, if two people stand in the same pose side by side, if somebody floats with no ground under their feet, if there is a gradient, a glow, a drop shadow or a texture on a shape, or if a second accent colour appears.

## Palette

Tokens in `kit/theme.css`; the canvas reads them through `colours()` (`kit/pen.js`), so a theme change recolours every line.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f4efe6` | The page and the film background; also the inside of every head, house, crown and cloud, so lines behind them stop |
| `--ink` | `#25211e` | The pen: people, ground, boards, houses, headlines |
| `--accent` | `#2f5fd0` | Cobalt: the person, number, step, column or word that matters, a ring the news has reached, and every handwritten note and its arrow |
| `--wash` | `#dbe3f5` | Cobalt let down with paper: behind what is marked (a reached step, the highlighted column, the heads of people who have heard the news) |
| `--pencil` | `#8f877b` | Kickers and labels, the far hills and roofs, fields, clouds, rings and links before they matter |
| `--shade` | `#e4dccd` | Contact shadows (laid with multiply, so the ground line stays dark), the bars of the other columns |

- **One accent, used sparingly.** In any frame the cobalt sits on one figure (or one group), one number or a few words, plus the note. Everything else is ink, pencil and paper.
- **Wash and shade are fills, never shading.** They fill a whole shape flatly; nothing gets a gradient or a light side.

## The medium, and how the kit makes it

- **One canvas, one unit** (`pageOf()`, `canvasFor()`, `paper()` in `kit/pen.js`): a canvas the size of the frame, `u` = 1 vmin, so 16:9, 9:16 and 1:1 share one scale. The paper is laid once per size (a faint mottle and a few fibres) and copied each frame.
- **The pen** (`ink()`, `drawn()`): everything is a list of points stroked with round caps and joins, drawn up to the length that time allows, so a house goes up in pen order. `drawn()` eases the pen like a hand (careful at both ends) and, from the `out` prop, takes lines away again last-drawn first. Widths come from `pageOf()`: `line` (0.56 u) for the near ground and boards, `thin` (0.3 u) for houses and rings, `hair` (0.18 u) for the far distance; people take theirs from `lineFor()`, thinner when small.
- **The people** (`kit/rig.js`): a skeleton in figure units (1 = standing height) with joints solved every frame. Legs reach the feet by two-bone IK, with the hips over the foot that carries the weight; arms swing by angle or reach a target by IK (a hip, a chin, a mouth, a neighbour's hand, a board). `figure()` draws a person in pen order (head ring from the neck, spine, legs, arms, hands, eyes) with an optional paper halo, so lines behind a person break around them.
- **Performance** (`perform()`, `idle()`): a person is a list of poses in time; each channel (weight, lean, hips, head tilt, eyes, each arm) follows its own damped spring, so a move overshoots and settles, and the head lags the body. `idle()` adds breathing, a slow weight shift with the upper body countering it, glances and blinks, all from a seed. `walk()` plants each foot where it lands and moves the body over it; `footsteps()` plans steps up a staircase.
- **Gestures and groups** (`kit/cast.js`): `GESTURE` (present, shrug, cheer, wave, hands on hips, think, slump, sit), `pointAt()`, `lookAt()`, `hands()` for walking hand in hand; `cast()` gives every member of a group their own height, stance, rest pose and rhythm.
- **Places** (`kit/world.js`): hills, houses, a barn, fields that run to a vanishing point, trees, lamps, a bench, a fence, clouds, birds and the sun, all as point lists for the same pen.
- **Words** (`kit/type.js`): real text over the canvas, measured so people can point at a word. `fit()` sizes and breaks lines evenly, `place()` sets them, `rise()` brings words in one by one, `write()` uncovers a handwritten line from left to right.

## Shapes, line and light

- **Even line, round ends.** No taper, no pressure, no texture inside a line. Corners of boards and boxes are slightly rounded; a ring is drawn as a loop that runs a little past its start.
- **No light.** Nothing is shaded. Depth comes from line weight (far things thinner and in pencil), overlap (paper fills and halos) and size; a person on the ground gets a soft shade ellipse, smaller when the feet leave the ground.
- **Flat fills only where they mean something:** paper inside shapes, wash behind what is marked, shade behind what is not.
- **Arrows** are a single bowed stroke with two short barbs, in cobalt, from a note to its subject, ending just short of it.

## People, places and things

- **Proportions.** Head radius about a tenth of the height; legs a little under half; arms reach the middle of the thigh. Children are 0.6–0.75 of an adult, and a group's members vary by a few per cent.
- **Weight and balance.** Somebody standing has their hips over one foot and a slight counter-lean; knees are never locked straight in a stance that carries a load; lifting bends the knees first. Feet stay where they are put: a step lifts one foot and plants it, the body follows.
- **Gestures read from the arms and the head.** Pointing comes after a short wind-up and the person looks at what they point at; a reaction starts with a small dip; a cheer lifts both arms and the body; waving swings the forearm, each person at their own rate. Somebody listening turns their eyes to the speaker.
- **Eyes** are two dots when the person faces us and one in profile; they close to a short line for a blink. No other features.
- **Nobody is repeated.** In a group, people differ in height, stance and habit (arms loose, hands on hips, hands behind the back), and they never move in lockstep: every entrance, reaction and wave is staggered.
- **The accent person** is the protagonist of a block: the one who walks in, tells the others, lifts the number, waves the most.
- **Places** are drawn in the same pen as the people: an invented street of houses, a farm with a barn and fields, a stretch of ground, a staircase. Far things in pencil, near things in ink. No real landmark, shop sign, brand or recognisable building.
- **Things** are plain: a board is a rounded box, a plank is a line, a step is a box. Nothing has a logo or an interface.
- **Original figures only.** The people here are anonymous and have no costume, hat or catchphrase. Do not imitate the figures, lettering or panel layout of any known comic or webcomic, and never give a figure a real person's likeness.

## Type

- **Headlines:** Jost 700 from the tool's library (`fontFamily()` puts the film's font first), tracking −0.01 em, line height about 1.05. Words marked `*like this*` in a prop are cobalt.
- **Kickers and labels:** Jost 500 in capitals, tracking 0.14 em, in pencil, small (about 2.3 u).
- **Notes:** Caveat 700 in cobalt, written line by line from left to right, short (two to six words), each with an arrow to what it is about. A note is a remark, not a caption.
- **Numbers:** Jost 700 with tabular figures; counting up uses the locale's separators.
- Sizes are in `u` and fitted with `fit()`: lines balanced, never one short word alone on a line, never smaller than half the set size.

## Motion

- **Everything is drawn on.** Lines appear in pen order (`drawn()`), people in body order, words rise in one by one, notes are written. Nothing pops, fades in as a whole or slides in from off-frame, except people who walk in.
- **Springs, not tweens.** Every pose change goes through the rig's springs: a wind-up before a point, a dip before a lift, an overshoot and a settle after. The head arrives a moment after the body.
- **Life never stops,** but it stays small: breath, a weight shift every few seconds, a glance, a blink. A person holding a pose still breathes.
- **Walking and climbing** follow the feet: steps of a fixed length, the body rising and falling twice a stride, the arms swinging against the legs.
- **The camera mostly stands still.** The place block pans slowly with near things moving faster than far ones; the ring block starts close on the first group and steps back as the news crosses each link.
- **Exits** reverse the drawing: from `out`, lines are taken back last-drawn first and words sink away, within about 0.6 s.
- **No flashes, no strobes,** no shaking, no speed lines.

## Blocks

| File | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The topic on a board that two people hold over their heads; a third (cobalt) walks in underneath, looks up and points; the pen then draws one or two more who look up too; a note with an arrow to the board. The whole picture is there from the first frame | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence beside a person who means it: they point at the key words (or present, shrug, think, cheer, wave), which the pen underlines in cobalt; a note under it | `kicker`, `text`, `note`, `gesture`, `out` |
| `blocks/number.html` | Somebody lifts a plank over their head with the number standing on it; the number counts up while their knees give and then drive; label and note | `kicker`, `value`, `decimals`, `prefix`, `suffix`, `label`, `note`, `out` |
| `blocks/steps.html` | A staircase with one step per item; a person climbs it step by step, reached steps fill with wash, a cheer on top | `kicker`, `title`, `items`, `note`, `per`, `out` |
| `blocks/chart.html` | A crowd that becomes a chart: people stand mixed, then walk to the column of their answer and take a place in its rows; bars are drawn round the columns, the one that matters in cobalt | `kicker`, `title`, `labels`, `values`, `suffix`, `decimals`, `per`, `unit`, `highlight`, `source`, `out` |
| `blocks/place.html` | A place in three depths with a slow parallax pan: a street of houses (or a farm with a barn, fields and a fence), people walking past, a parent and child hand in hand, somebody on a bench who waves; clouds and birds | `kicker`, `place`, `note`, `kind`, `out` |
| `blocks/ring.html` | Signature: two to four groups, each inside a ring; one person tells the others, the news goes round each ring from neighbour to neighbour and crosses to the next ring along a link, carried by the one who knows both; reached rings turn cobalt | `kicker`, `title`, `groups`, `sizes`, `note`, `out` |
| `blocks/outro.html` | The closing line and the cast on a short stretch of ground: drawn on one by one, a wave of raised arms runs through them, then they wave goodbye and settle | `kicker`, `title`, `note`, `people`, `out` |

Every block reports its people and drawings as actors, renders the same picture for the same time however it is reached, and has the `out` prop "Exit at (s, 0 = hold to the cut)".

## Kit

| File | What it holds |
| --- | --- |
| `kit/theme.css` | Tokens, the canvas and the text layer |
| `kit/kit.js` | Font loading, the per-props plan cache (`keyed()`), lists and numbers from props |
| `kit/pen.js` | Colours, page units, paper, the pen (`ink`, `drawn`, `leaving`), arrows, splines, waver |
| `kit/rig.js` | Skeleton, IK, springs and performances, idle life, walking and stair steps, `figure()` |
| `kit/cast.js` | Gestures and their German names, groups, pointing and looking, hand in hand |
| `kit/world.js` | Hills, houses, barn, fields, trees, lamps, bench, fence, clouds, birds, sun |
| `kit/type.js` | Fitting, placing and animating the sans and the handwriting |

## Don't

- Don't give people faces beyond the dot eyes, or clothes, hair, hats, hands with fingers or shoes.
- Don't line people up in identical poses, or move a group in lockstep.
- Don't let feet slide: a walking person plants each foot.
- Don't fill shapes with colour or add shading, gradients, glows or drop shadows.
- Don't use a second accent colour, or the cobalt on more than one thing at a time besides the notes.
- Don't letter words by hand in the headline voice; set them in the sans. Handwriting is only for notes.
- Don't draw real landmarks, brands, logos, interfaces or recognisable people, and don't borrow the look of a known comic.
- Don't make a block that only shows text: somebody is always doing something.

## Pitfalls

- **Arms behind the head.** A point steeper than about 130° from straight down hides the forearm behind the head ring; `pointAt()` clamps it. Keep targets below and in front of the shoulder line.
- **Halos eat lines.** A person drawn with a halo cuts whatever was drawn before them; draw what should pass in front after them, and keep the feet out of the halo so the ground stays whole (the kit does).
- **Small people need thinner lines.** Always take the width from `lineFor()`, or a crowd turns into a black mass.
- **Text and people collide in tall frames.** Lay out tall and square separately (each block has its own layout per format) and check labels against figures at the moment both are on screen.
- **Determinism.** No `Math.random`, clocks or state between frames; everything comes from props, time and seeds (`random(seed, i)`), so seeking gives the same frame.

## Lineage

Inspired by the Stick-figure Explainer style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
