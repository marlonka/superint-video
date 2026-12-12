# bauhaus-shapes: art direction

A film put together like a toy from a workshop. Circles, squares and triangles in blue, red and yellow, black bars and half discs, printed flat on cream card: they drop, roll, slide along a bar and swing about a corner, and lock into place on the beat with a small click of overshoot. Seven pieces become a person, a house and a ship; gears mesh; a crane sets the last storey on a house while a train crosses a viaduct. Heavy geometric type, lower case on the tags. For explainers about how things are made and fitted together: building, design, engineering, school subjects, any process with parts.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

In `kit/motifs.js`, use `train(S, x, y, s, { distance, dir, cars })` on the viaduct. Drive both `x` and `distance` with the same eased travel in pixels. The wheel spokes and crank stop together, even on a long brake. Keep the four window bays wide enough to see the printed passengers. Match the yellow hub to the next rotating gear on the cut.

## The frame test

Pause any frame. It must pass for a sheet from a primer of form and colour, printed by hand: a few big flat shapes in the three primaries and black, each one whole and clean at the edge, locked against each other and against the edges of the sheet, with type as heavy as the shapes. Every coloured thing is a circle, a square, a triangle, a bar or a part of one, and every picture is put together from them. The colours stay pure. Empty cream is held by a shape or an edge beside it, never left over in the middle. A frame fails if it looks like a slide, an infographic or a vector illustration (outlines, shadows, rounded icon shapes, gradients), if anything is drawn in hairlines, or if its smallest type cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#eee5cf` | The sheet: cream, uncoated card. Type reversed out of black is paper too. |
| `--ink` | `#1c1a17` | Black: bars, rules, half discs, limbs, the box, the type. |
| `--red` | `#d23a26` | The square and what is square: a block, a carriage, a highlighted column; the one marked word on paper. |
| `--yellow` | `#f1b51c` | The triangle and what is sharp or bright: a roof, the sun, a cab; the marked word on black. |
| `--blue` | `#1f4f9c` | The circle and what is round or calm: a wheel, a drum, the moon, the viaduct. |
| `--grey` | `#8e877b` | Sources and notes. Never a shape. |

Where a shape stands for itself it keeps the pairing Kandinsky asked about at the Bauhaus in 1923: yellow triangle, red square, blue circle. In pictures the colours are shared out so that no two touching things have the same one. There are no tints, no mixes and no fourth colour: a lighter blue, a teal or an orange breaks the set.

## The medium, and how the kit makes it

- **The sheet.** One Canvas2D per scene (`sheet()`). Its unit `u` is 1 vmin and the margin is 6 u; `S.F` tells the format (`wide`, `tall`, or neither for 1:1). Each format gets its own composition.
- **Ink.** Every shape is filled through `ink()`: the flat colour, then, clipped to the shape, a faint mottle where the ink lay thick and thin (multiplied) and a salt of paper specks where it missed. Both are drawn in the shape's own transform, so the print travels and turns with the piece instead of sliding under it. Paper-coloured shapes get no texture.
- **Paper.** `paper()` draws fibres and specks once into a canvas over the whole frame in multiply. It is still: the paper does not move, only what is printed on it.
- **Pieces.** `circle`, `box` (centred), `rect` (top left), `triangle` (on its centroid), `semi`, `quarter`, `wedge`, `ring`, `bar`, `arc` and `line`, each with its own rotation. `poly()` adds a subpath with a fixed winding, so overlapping parts of a thing fill as one shape with one texture.
- **Things.** `motifs.js` builds people and machines out of the pieces: `figure()`, `gear()` and `mesh()`, `truss()`, `crane()`, `house()`, `viaduct()`, `train()`, `smoke()`, `barrier()`, `blocks()`, and `site()`, the whole building site.
- **Type in masks.** Text is HTML over the sheet. `setLines()` fits it to its measure and puts each line in a mask; `slideLines()` pushes the lines in from the left out of their masks a quarter beat apart and sends them on to the right at the exit. `tag()` wipes a kicker's black tag in. `capTopIn()`, `baselineIn()` and `lastBaselineAt()` use the font's metrics to put a cap height or a baseline exactly on a bar or a lid.

## Shapes, line and light

- Three shapes and the bar. Half and quarter discs, rings, wedges and right triangles are parts. Everything is flat, opaque and sharp at the edge; there are no outlines. A line is a bar at least 1.1 u thick, with square or round ends.
- Big pieces: the main shape of a frame spans at least a third of its short side, and most frames have one shape running off the sheet.
- Pieces touch, stand on, hang from, lock into and overlap each other. They never float apart in a tidy row. Type stands on a bar or a lid, or hangs under it, flush left.
- No light: no shadows, gradients or highlights. Depth comes from overlap and, in pictures, from parallax. The only texture is the print: mottle and salt in the pieces, fibre over everything.

## People, places and things

- **People** are constructed (`figure()`): a torso of one shape (square, triangle, circle or half disc) in a primary, a black disc for the head, limbs of black bars with round joints at the shoulder, elbow, hip and knee. They walk with a stride that matches their speed (`stride()`), carry a panel or push a barrow, point, hop and cheer. No faces, hands, hair or clothes.
- **Places** are built the same way. `site()` is a building site at the edge of town: a yellow sun, a blue viaduct with a black train under rings of smoke, a black ground band, a house going up (a yellow tower of three storeys, a red main block with ribbon windows, a black wing with a yellow door, black roof slabs), a crane of trusses hoisting the last storey into place, three workers, a barrier, and building blocks cut by the bottom edge. Three planes move at different speeds while the camera pans.
- **Things** are a few pieces each and work as they would: gears with real tooth counts that mesh (`mesh()` gives the angle), a crane with counterweights and a hook on a cable, a locomotive whose coupling rod turns its wheels, a house of storeys.

## Type

- Outfit (bundled, OFL, variable) is the one typeface: a constructed sans with round bowls and flat ends. Display 800 (`.display`, line height 0.9, tracking −0.035 em), headline 700 (`.headline`), lead 500 (`.lead`), text 450 (`.text`), tag 600 (`.tag`), figures 800 with tabular numerals.
- Flush left, never centred or justified. Sentences keep their capitals, since German nouns need them; only the tags are lower case. That is the house's nod to the Bauhaus habit of setting everything small, without making German hard to read.
- Display and headlines balance their lines (`text-wrap: balance`), leads and texts avoid short last lines (`pretty`), and `setLines()` brings the last word down with the one before it only when that does not add a line.
- Sizes: titles up to 15–16 u, the number 26–34 u, statements 9.5–12 u, a word in the signature block up to 24 u, captions 6.2–8.5 u, leads 4.4 u, step texts 2.6–5.6 u, text and tags 2.6–2.9 u. Three sizes per frame at most, plus the tag.
- `*word*` sets a word in red on paper and in yellow on black: one per sentence.

## Motion

- The beat is 100 BPM (`BEAT` = 0.6 s). Pieces arrive on quarter beats; the main move of a scene lands on a beat.
- Pieces arrive with `E.settle`: fast, past their place by about six per cent and back, the click of a piece going home. Things that fall use `inCubic` and land with a short squash (12 %, 0.22 s). Exits use `inCubic`.
- Paths are straight; turns are about a centre or a corner. A circle rolls as it travels, a quarter disc swings about its corner, a bar shoots out from one end, a piece rises from behind an edge or drops onto one. No curved paths, no bounce after landing, no wobble, no spin for its own sake.
- Gears turn by their tooth ratio, the train runs at a steady speed with its rods, smoke rings rise and open, walkers' feet do not slide.
- Lines slide in from the left a quarter beat apart over 0.55 s and leave to the right an eighth of a beat apart; tags wipe in from the left and out to the right.
- The camera moves only in the place: a slow pan (1.2 % of the width a second) with the far plane at 0.12, the middle at 0.45 and the near plane at full speed.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. Textures and paper are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening sheet: a black bar shoots in, a blue circle rolls along it, a yellow triangle drops onto it, a red square comes up; the title stands on the bar (16:9) or hangs under it, the note at the foot | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence with the primer as its counterpoint: a black bar at its left edge, a blue quarter disc swinging down into the corner, a red circle and a yellow triangle rising out of the foot | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One big number counting up beside a train of three meshing gears (red, blue, yellow) that turn as it counts; unit, label and source beside or under it | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | A sequence as a staircase: four slabs (black, red, blue, yellow) rise in turn with their number and words in the face, a figure hops up step by step and cheers on top | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Up to eight values as columns of unit squares dropping onto a baseline, two or three abreast; one square is so much (legend), the last cut to the remainder; one column red, the values counting on top | `kicker`, `caption`, `values`, `labels`, `highlight`, `unit`, `unitLabel`, `decimals`, `out` |
| `blocks/place.html` | A place, fully dressed: the building site with crane, train, smoke, workers and a house going up, panning slowly; the name and detail in the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/bauspiel.html` | Signature: seven pieces on a shelf become a person, a house with a ladder and a tree, and a ship under a blue moon, each piece travelling straight and turning about itself on the beat; each thing's name stands on or hangs from the shelf | `kicker`, `word1`–`word3`, `note`, `each`, `out` |
| `blocks/outro.html` | The closing sheet: a black box rises at the foot, a great blue circle comes up behind its lid and slowly sets, a red square and a yellow triangle drop onto the lid as a house; the closing line on the lid (16:9) or in the box | `kicker`, `line`, `sign`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions and its site are examples of the medium, not a template to repeat. A new composition starts on paper: decide which shape carries the frame, what it locks against and where the type stands before writing code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/bauhaus.js` | The sheet and the print: `BEAT`, `E` (easings), `ramp`, `life`, `lerp`, `clamp`, `tokens`, `mix`, `frame`, `sheet`, `ink`, `paper`, `wipe`; pieces `circle`, `box`, `rect`, `triangle`, `wedge`, `semi`, `quarter`, `ring`, `bar`, `arc`, `line`, `label`, `at2`; type `metrics`, `baselineIn`, `capTopIn`, `lastBaselineAt`, `setLines`, `slideLines`, `tag`, `at` |
| `kit/motifs.js` | `poly`, `barPts`, `disc`, `figure`, `stride`, `gear`, `mesh`, `truss`, `crane`, `house`, `viaduct`, `train`, `smoke`, `barrier`, `blocks`, `site` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `clamp01`, `between`, `ease`, `interpolate`, `splitWords`, `markup`, `fitText`, `count` |
| `kit/theme.css` | Paper, ink and the primaries as tokens, Outfit, `.sheet`, `.type`, `.grain`, `.ink`, `.rev`, `.display`, `.headline`, `.lead`, `.text`, `.tag`, `.figure`, `.grey`, `.red`, the line masks `.ln`, `.li` and `.set` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed})` and `paper(grainCanvas, {width, height, seed})`; read `S.F` for the format and its unit. Every frame call `S.begin()` and draw back to front with the pieces and motifs, each through `ink()`. For each text set its size and measure, `setLines()` it, place it with `at()` so a cap height or a baseline falls on a bar or an edge, then `slideLines()` (or `tag()`) it with its entrance time and `out`. Return the main pieces and texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No outlines, hairlines, gradients, shadows, glows, blur or 3D.
- No tints, no mixes, no fourth colour; no white, only the paper.
- No icons, clip art, emoji or letters built from shapes (no circle for an O). No copies of real Bauhaus posters, toys, buildings or typefaces, and no logos.
- No centred type, text set all in capitals, type on a curve or at an angle.
- No shapes floating apart in a row, no confetti, no scatter: every piece leans on something.
- No curved paths, bouncing, wobbling or spinning; no fades or zooms of whole frames.

## Pitfalls

- A strong, busy texture inside the pieces made the yellow sun look like a sponge. The mottle is faint and soft now, with a fine tooth and a few specks: at 1080p it must read as ink on card, not as a pattern.
- A storey hanging from the crane hook brought its house's plinth along, a black line floating in the air. Parts lifted on their own are drawn without it (`plinth: false`).
- A blue tower in front of the blue viaduct merged into one shape. Touching things never share a colour; the tower is yellow and the wing black.
- Line masks next to each other share negative margins, and margins that touch collapse: every line got a sixth of an em of extra leading, titles sat too low on their bar and the note ran into the title in 1:1. A set text is a grid now (`.set`), whose items keep their margins apart.
- Lines leaving to the right moved by their own width only, so a short line in a wide mask stayed in view. They leave by the width of the mask. Tight figures overhang their advance, and a numeral waiting outside its mask showed as a hairline; lines wait a quarter of their height further out.
- A number counting up from zero grew a figure at a time and pushed its unit about. The figures are padded with figure spaces to the final width.
- Chart columns one square wide read as thin lines in 16:9, and in 9:16 the stacks stopped halfway up the frame. Columns are two or three squares abreast where the measure allows, and the amount per square is the largest round one whose tallest stack still fills nine tenths of the room.
- In 1:1 a three-line title under the bar ran into the note at the foot. The bar sits higher there and the title is a size smaller.
- Bringing a widow's word down sometimes added a line to a fitted text. It happens only when the number of lines stays.
- The crane's jib ran into the place's name in 16:9, and a step's words ran off the right edge. The crane top sits lower in wide frames, and step words are fitted to their slab in at most two lines.

## Lineage

Inspired by the Bauhaus Shapes style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
