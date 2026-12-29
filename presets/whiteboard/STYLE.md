# whiteboard: art direction

A lesson drawn on a glossy whiteboard while the viewer watches. Dry-erase markers write and draw stroke by stroke: black for main drawings, blue for givens, red for what matters, green for secondary highlights. Sticky notes and magnets go up, a task sheet is held by magnets, worked steps build line by line, a mistake is wiped with the felt eraser and rewritten, and the camera travels along one continuous board from idea to idea. Works for any topic explained visually — lessons, architecture, product flows, maths, science, business processes or how-things-work (replace the starter house/rainwater motifs in `kit/motifs.js` with diagrams for your topic).

Its neighbours: `chalkboard` is chalk on a dark slate, dusty and soft, and its signature is a claim struck out and the truth written over the smudge; here the board is white and glossy, the marker line is clean, translucent and even, and the eraser fixes a step inside a sum. `sketchnote` is pen and marker on a notebook page that fills up into a poster; here nothing is a page: the board is a wall in a room, with a frame, a tray and gloss, and the camera moves along it.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

In `kit/motifs.js`, `house(x, y, s, { gutter: true })` gives you a roof polygon and a `pipe` endpoint. Match the gutter to the tank with those anchors. The tank should fill only after the first drops reach it. Use the clock on `tower()` for elapsed time. In `blocks/place.html`, keep the shortest label for the pipe at the right edge.

## The frame test

Pause any frame. It must pass for a frame filmed at a real whiteboard: a cool, very light grey board with a faint window gloss and the ghosts of earlier lessons, lines of even width that darken where they cross, writing in one print hand, a floating marker (never a hand) at the end of the line being drawn, and on the board only what a teacher would put there: words, sums, arrows, boxes, rings, plain drawings, sticky notes, magnets, a sheet of paper. A frame fails if the lines look like vector art (perfectly smooth, varying in width, shaded), if the board is pure white or empty of ghosts, if two things that are not a sum and its answer compete for the eye, if text is set in a typeface that is not the hand, or if the smallest writing cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--board` | `#e3e7e6` | The board under room light; the film's background. Never pure white. |
| `--board-light` / `--board-shade` | `#f0f3f2` / `#d2d7d6` | Where the window light falls on the board, and its corners away from it. |
| `--wall` / `--frame` | `#d6d0c6` / `#c3c8cd` | The room's wall and the aluminium of frame and tray: seen only in a wide shot. |
| `--ink` | `#23262b` | Black marker: structure, outlines, writing, axes. |
| `--blue` | `#1f56b3` | Blue marker: the givens of a problem, water, a second voice, notes under titles. |
| `--red` | `#d0322c` | Red marker: the one word or figure that matters, rings, underlines, the answer. |
| `--green` | `#1a8048` | Green marker: plants and hills, and what went right. Use it least. |
| `--ghost` | `#8f99a3` | Old, wiped lessons in the board's surface. |
| `--note` / `--paper` | `#f4dc6a` / `#fbfaf6` | Sticky notes; a sheet of paper held by magnets. |

One red thing per idea. Blue never replaces black for structure; it marks what is given or what is water. Magnets are red or blue.

## The medium, and how the kit makes it

Three layers move with one camera (`camera()` in `kit/marker.js`). The board canvas holds the wall, the frame and the tray (seen only where the camera reaches the board's edge), the surface with a light falloff, fine scuffs and the ghosts of earlier lessons (wiped, in bands), sticky notes and paper (`under`), and the ink. Over it the HTML writing (`.type`) sits in the same transform with `mix-blend-mode: multiply`, and on top a canvas carries what stands off the board: the gloss of a window and two ceiling lights (sliding slower than the board, so the board reads as glossy when the camera moves), magnets, the eraser and the floating markers with their shadows.

A stroke (`Stroke`) is a ribbon of translucent ink at the nib's width: a little pooled ink where the nib lands, a slight lift at its end, streaks where the felt runs dry, specks where it skipped (locked to the board, so they never crawl), and a hand's wobble along its length. Overlaps darken. A stroke is drawn at a hand's pace (slow to land, fast in the middle, slow to lift) and never moves again. Writing is HTML in the hand, revealed letter by letter behind a soft mask at the pen's front, the marker's tip bobbing through each letter; `inkWeight()` picks the weight that keeps the marker's line the same at every size, so big titles are drawn with relatively finer letters, as one marker would.

`lesson()` schedules the pens: `T.pen()` makes a marker (black, red, blue, green; bullet or chisel nib), `T.draw(pen, shapes, at)` draws strokes in order (with `by` to fit a time-lapse window), `T.write(pens, el, at)` writes set text (with `{ ink, red, blue }` the red and blue words are written by their own markers, taking turns), `T.wipe(path, at, dur)` runs the felt eraser along a zig-zag and leaves a ghost, and `wipeText()` wipes written HTML with it. A pen hops between strokes, waits up and out of the way while another writes, parks off the frame when it has nothing to do, flies off when the scene leaves (`T.leave`) and can be put away into the tray (`pen.home`).

Movement other than drawing is stop motion on the board (`stopMotion()`): the drawing is wiped and drawn again a little further on, six times a second, each earlier position leaving a fading ghost. Rain, smoke, ripples, a boat, a car, a walker and a count all move this way.

## Shapes, line and light

- One line weight per marker: 0.62 vmin for the bullet nib (black, red, blue), 0.5 for the finer green, 0.42 for rain and ripples. Never vary width inside a stroke beyond the landing and the lift.
- Lines are drawn, not set: a straight line bows a little, boxes cross at the corners, circles start at an angle and run past their start, arrows are a shaft then a head in one stroke. Colour is hatching in one zig-zag stroke (`hatch()`), never a flat fill.
- Drawings are a teacher's: outline first, then a few details, then colour. Three to six strokes make a thing; nothing is shaded.
- Light is the room's: a cool board, a soft window gloss sliding with the camera, magnets and markers lit from the top left with soft shadows down and to the right. Nothing glows.

## People, places and things

`kit/motifs.js` draws them the way a teacher would: `house` (with chimney, windows, and a gutter and downpipe), `tower`, `tree` (round or pine), `hills`, `river` and `ripples`, `bridge`, `boat`, `car`, `person` (round head, a coat, legs that stride, an umbrella), `bird`, `sun`, `rainCloud` and `rain`, `smoke`, `barrel`, `drop`, `jug` and `roofPlan`. Each returns its strokes in drawing order with named points for labels and arrows (`roof`, `pipe`, `chimney`, `inside(level)`). Places get three planes by marker: green hills behind in the finer line, black buildings with red hatched roofs in the middle, the blue river in front; labels in the hand with short bent arrows.

People are simple and friendly, never caricatures, never a known character. Things are generic: no logos, brands or interfaces.

## Type

Everything is written in Shantell Sans (bundled, SIL OFL 1.1), a marker print hand, at weights from about 400 to 700 chosen by `inkWeight()`. Titles 15–23 vmin, sentences 7–10, figures up to 22, labels 3.5–5; nothing below 2.9 vmin (sources). `*word*` is written in red, `_word_` in blue (givens); a number and its unit, a given and the groups of a long number never break apart. Text is placed by the top of its capitals (`atCap()`), measured with `textBox()`, and boxes, rings and underlines are drawn from those measures.

## Motion

- Every scene arrives along the board: the camera comes in from the left and settles in three quarters of a second, then creeps on (about 0.8 vmin a second). Every scene leaves along the board: at `out` the camera travels on to the right and the markers fly off. Cut to the next scene and the film reads as one long board.
- Writing runs at a quick hand's pace (big letters faster than small); a sentence of sixty letters takes about two seconds. Drawings are time-lapse where they must be (`by`), never so fast that strokes pop.
- One marker draws at a time where it can; two at once only when they work in different places (the blue one hatching a jug while the black one writes the label).
- Rings, boxes and underlines are flicks: a quarter to half a second.
- Stop motion runs at six (counts eight) exposures a second with ghosts; the camera, the pens and the eraser move smoothly.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a wide shot of the board's end in the room, the camera pushes in, a sticky note with the kicker is pressed on with a magnet, the title is written (its red word with the red marker), a double red underline flicks under it and the blue note is written | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence to remember: a red kicker underlined, the sentence written large, boxed in black, a red ring with an exclamation mark at the corner, a blue note under the box | `kicker`, `text`, `note`, `out` |
| `blocks/number.html` | One number: a measuring jug is drawn, the number is written again and again as it grows (eight times a second, each earlier figure wiped to a ghost) while the jug is hatched full, then ringed red; the unit in blue, the label and the working in black | `value`, `decimals`, `unit`, `label`, `source`, `out` |
| `blocks/steps.html` | Two to four steps on sticky notes, pressed on one after another with a red ringed number, written and joined by blue arrows; the camera follows along the board and pulls back to show the whole way | `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A bar chart drawn by hand: axes with arrowheads, bars outlined and hatched (the highlighted one in red, its figure ringed), figures on top, categories under, unit at the axis, source in the corner; in 9:16 the chart lies on its side, bars running right | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `source`, `out` |
| `blocks/place.html` | A place, fully dressed: a town by a river in the rain, drawn in time-lapse while the camera pans, then alive in stop motion (rain, smoke, ripples, a boat, a car, a walker with an umbrella, birds); three labels with arrows | `name`, `detail`, `label1`–`label3`, `out` |
| `blocks/problem.html` | Signature: a worked problem. The task on a sheet of paper held by magnets with a plan of the roof and its measures; the working goes down the board line by line, a step in the wrong unit is wiped with the eraser and written again, the answer is ringed and underlined twice; the camera tilts after the working and pulls back to the whole board | `kicker`, `question`, `a`, `b`, `line1`, `line2`, `wrong`, `right`, `line3`, `out` |
| `blocks/outro.html` | The end card: the closing line written and ticked off in red, what comes next in blue, a sticky note with the sign-off; the markers are put away into the tray while the view sinks to the board's edge, the tray and the wall | `line`, `next`, `sign`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/marker.js` | The medium: `E`, `ramp`, `life`, `onSteps`, `lerp`, `clamp`, `frame`, `tokens`, `mix`, `rng`, `Stroke`; shapes `line`, `poly`, `curve`, `arc`, `circle`, `rect`, `roundRect`, `arrow`, `dashed`, `hatch`, `scribble`, `wave`, `tick`, `cross`, `underline`, `ring`, `cloud`; `camera`, `toScreen`, `toBoard`; type `metrics`, `baselineIn`, `capTopIn`, `inkWeight`, `at`, `atCap`, `setLines`, `textBox`; `lesson`, `zigzag`, `board`, `wipeText`, `eraser`, `eraserPose`, `magnet`, `note`, `paperSheet`, `stopMotion` |
| `kit/motifs.js` | `house`, `tower`, `tree`, `hills`, `river`, `ripples`, `bridge`, `boat`, `car`, `person`, `bird`, `sun`, `rainCloud`, `rain`, `smoke`, `barrel`, `drop`, `jug`, `roofPlan` |
| `kit/kit.js` | Scene helpers: `fontsReady` (waits for the hand), `splitWords`, `markup`, `fitText`, `count` and the other helpers of the blank preset |
| `kit/theme.css` | The colours as tokens, Shantell Sans, the layers `.board`, `.type`, `.top`, the sizes `.title`, `.headline`, `.text`, `.label`, `.small`, `.figure`, the line masks `.ln`, `.li`, `.set` |

## Don't

- Don't draw a hand. The markers float, lean up and to the right, and lift between strokes.
- Don't fill shapes flat or use gradients on the board; colour is hatching.
- Don't write in any other typeface, and don't set text that is not written on (labels, figures and notes are all written by a marker).
- Don't let two red things compete in one idea, and don't use red for decoration.
- Don't wipe the whole board between scenes: the camera travels on to fresh board instead. The eraser is for one wrong step.
- Don't leave the board pure white or empty of ghosts, and don't let ghosts become legible.
- Don't copy a real classroom poster, textbook page, logo or interface onto the board.

## Pitfalls

- Waiting pens hovered over the writing of the pen at work; a pen with a longer wait now rises up and to the right of its path, and parks off the frame when the wait is long.
- Writing first ran at a careful hand's pace and a five-second card was still being written at its cut; long sentences need about two seconds, and long labels can be written by a second marker while the first one draws.
- Rings, boxes and underlines at drawing speed took over a second each; draw them at 250–700 vmin a second.
- Stop-motion strokes made without a nib width vanished; `stopMotion()` now falls back to the bullet nib.
- A given such as `10 m` broke between the number and its unit, and `60 000` broke between its groups because `splitWords()` also split at no-break spaces; `setLines()` now glues givens, numbers and units and the groups of long numbers, and words split only at breaking spaces.
- The worked problem zoomed in on one column and cut the question at the frame's edge; it now runs top to bottom, so the camera tilts and every cut falls between lines.
- The tray's markers were drawn at a third of the size of the floating ones; they share one size now, so put-away markers lie among them.
- The kicker on a sticky note wrapped onto two lines; give it the note's width and a size that fits.
- In 9:16 the chart's category names ran into each other under narrow bars; the chart now lies on its side there, and elsewhere the names shrink to the bars' pitch.
- On a narrow board the corrected step wrapped onto a line of its own; the working now shrinks until every line fits on one row.
- The wiped step stayed readable beside its correction (`0,75 m m`); what the eraser leaves is now blurred into a smudge.
- Step texts on the small 1:1 notes ran into the notes' bottom edge; their size now fits the room under the number as well as the width.

## Lineage

Inspired by the Whiteboard and Marker paper styles of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of them is reused. Parts of `kit/marker.js` adapt its MIT code.
