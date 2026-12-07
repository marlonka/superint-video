# blueprint: art direction

An engineering drawing printed as a cyanotype. The line is the paper's own white, kept from the light while the sheet was exposed, on a coat of Prussian blue that was brushed on by hand, folded to file size, pinned to a board and handled for years. The drawing is made the way a draughtsman makes one, centre lines first, then outlines, hidden edges, hatching, dimensions and numbered balloons, and what it draws works: gears mesh, a shaft assembly comes apart along its axis and clicks back together, a truss is built bay by bay, a ship berths under a crane, a process runs through its pipes. Lettering in a narrow technical sans; one red, a rubber stamp at the end. For explainers about how things work: machines and mechanisms, structures and infrastructure, process plants and energy, inventions and the decisions behind a design.

It is the drafting room's own document. A line-art cutaway draws black on white with an accent colour, a teardown renders a device, a mechanism dyes its subsystems, a hologram glows: here nothing is rendered, coloured or lit. There are four pen weights on blue paper, and every mark on the sheet follows the conventions of an engineering drawing.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real blueprint on a drafting table, caught while its drawing is being made: white lines in four weights on a blue that varies like a hand-coated sheet, a crease crossing the picture with the blue worn along it, and nothing that is not drawn in line. Every line belongs to the drawing's conventions: a centre line has its long and short dashes, a hidden edge is left out or dashed, a cut face is hatched, a dimension has its extension lines, arrowheads and figure. Type is lettered on the sheet and moves with it. A frame fails if the blue is flat and even, if a line glows like neon, if anything is shaded, filled or seen in perspective, if one weight runs through everything, if a line shows through a solid part, if a crease is a dashed line, if a third of the frame is empty blue, or if the smallest figure cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--deep` | `#12306a` | The darkest coating, where the sheet took the most light: the shadows of the mottle, the shaded side of a crease. |
| `--blue` | `#1b4283` | The sheet's middle blue: the ground of every scene and the background in `video.json`. |
| `--light` | `#2b5ea6` | Thin and worn coating: along the folds, round the pin holes, the sun-bleached border. |
| `--line` | `#e4eef9` | The paper's white under the drawing: every line, figure and letter, with a soft bleed into the blue. |
| `--table` | `#0c1119` | The drafting table round the sheet, seen when the camera pulls back. |
| `--stamp` | `#c4412f` | The one red: a rubber stamp's verdict, once in a film, in the outro. |

The three blues are the paper, never paint: nothing is filled with them. Everything drawn is `--line`, weaker only where a far plane is drawn at a lower opacity. Weight and dash tell things apart, colour does not.

## The medium, and how the kit makes it

- **The sheet.** One WebGL2 print per scene (`sheet()` in `kit/cyanotype.js`). A scene is a sheet of paper measured in millimetres (A1 across by default; `size` sets another), seen through a camera: `S.begin(time, {x, y, zoom})` points it at a sheet point, and at zoom 1 a 16:9 frame shows about 317 × 178 mm. The shader prints the paper for every frame at the camera's scale, so it stays sharp at any zoom: the coating's mottle at three scales, fibre, white specks and dark spots, the creases of a sheet folded in eight with a fine crack and worn blue along each, a bleached border and a torn edge, pin holes in the corners, and the table outside the sheet. The paper never moves on its own.
- **The exposure.** Everything is drawn into a Canvas2D (`S.g`) in sheet millimetres: red is line, green is stamp ink, black is paper. The print turns red into the paper's white with a bleed into the blue and a faint breakup where the coating's grain shows through, and green into the stamp's red with voids where the rubber missed.
- **Pens.** Four weights (`PEN`: outline 3.1, detail 2.1, thin 1.45, hair 1.05 px at the standard view) and four dashes (`DASH`: centre, hidden, phantom, dotted) in `kit/drafting.js`. `S.lw()` thickens them less than the zoom, so a close-up keeps the look of a drawing and a pulled-back sheet does not lose its lines.
- **Drawing on.** Every stroke takes a progress `u` and is drawn by its length with the pen's head glowing at the front (`stroke()`). Figures too intricate to trace are wiped on from one side with the head along the edge (`reveal()`). Solids are filled with paper before their outline (`solid()`, `paperFill()`), so whatever lies behind them is left out the way a draughtsman leaves out hidden edges: draw back to front.
- **The camera** travels and zooms over the sheet: a lean in on the title, a pan over the harbour, a pull back from the title block to the whole sheet. `S.within()` draws a part in its own turned frame.
- **Lettering** that can be edited is HTML in the `.type` layer, which carries the camera's transform. It is placed in sheet millimetres (`S.place()`, `S.mm()`), bleeds like a line (`--halo`) and takes the coating's grain as a mask. `letterLines()` sets it in line masks and `letterOn()` letters it line by line from the left at a hand's pace, the pen's head at the front. Figures, field names and view labels nobody edits go into the exposure with `S.text()`.
- **The exit.** From `out` the light develops the drawing away: `S.end({fade})` dissolves the lines into the blue in a mottled front, and `exposeType()` sinks the lettering with them.

## Shapes, line and light

- Only line. The weight says what a line is: visible outlines in the heaviest pen, details and smaller edges in the next, thin lines for leaders and secondary edges, hair lines for centre lines, hatching, dimension and extension lines, and for everything far away. One kind of edge keeps one weight throughout a drawing.
- Drafting order, always: centre and construction lines, outlines, details and hatching, dimensions and balloons, lettering. A drawing is never faded in.
- The conventions hold. A half section is cut above the axis and seen below it; shafts, keys, bolts and nuts are not hatched when the cut runs along their axis; neighbouring cut faces are hatched in opposite directions; extension lines stop short of the part; figures stand above the dimension line and read from below or from the right; a cutting plane has thick ends, arrows and letters; a part broken off ends in a break line; a level has its triangle.
- No light and no shading. What moves on the sheet is the pen's head while it draws, the swell of the water and whatever the drawing shows at work.
- Fill the sheet like a drawing office would: the main view large, a section or a detail beside it, dimensions round them, the title or title block where a drawing keeps it. A large empty field of blue is a layout that is not finished.

## People, places and things

- **People** are scale figures (`person()`): an outline of round-ended limbs in thin line, standing, walking, pointing or carrying, without faces. They stand on the ground line of an elevation to give it its size, a person about 7 mm tall beside a 23 m ship.
- **Places** are elevations. A quay or ground line, buildings with their windows, floors and roofs (`building()`: flat, gabled, a works hall's saw-tooth), trees as outlines (`tree()`), the far town in thin line at a third of the strength behind the near buildings, water with its swell (`water()`), ground hatched under its line (`ground()`). Under the water the quay wall goes on as hidden lines to the harbour floor; levels are figured from the drawing (▽ ±0,00), and a scale bar gives the metres.
- **Things** are machines and structures that work. Spur gears that mesh tooth in tooth (`gear()`, `meshAngle()`) and their section (`gearSection()`); a shaft with bearing, key, pulley, washer and nut in half section (`parts`, `shaftSection()`); a bolted joint (`boltJoint()`); a Warren truss on its bearings (`truss()`, `support()`); a portal crane that luffs its jib and lowers its hook (`crane()`); a steamer with smoke (`ship()`, `puff()`) and a car (`car()`); a process plant in flow-sheet symbols (`vessel()`, `pump()`, `exchanger()`, `valve()`, `pipe()`, `tagBubble()`).
- **The sheet's furniture**: the frame with its zones (`border()`), the title block (`titleBlock()`), scale bar and north arrow, revision clouds with their triangle (`cloud()`, `revTag()`), the stamp (`stamp()`).

## Type

- Barlow Semi Condensed (bundled, OFL) in 500 and 600: narrow, open and plain, like lettering made with a template.
- `.title` 600 in capitals, tracked 0.045 em: titles, the place's name, the sign-off. `.label` 500 capitals tracked 0.09 em: kickers. `.caps` 600 capitals: units. `.field` 500 capitals: sources. `.note` 500 in capitals and lower case: sentences, notes, captions. `.figure` 600 with tabular lining figures: the number. Blocks add their own (`.statement`, `.step`, `.takeaway`).
- A title or a name is underlined twice, an outline over a hair line, the way a drawing's title is. Sentences keep capitals and lower case, since German nouns need them; the statement is lettered in capitals between ruled guide lines, as a note on a sheet is.
- `*word*` is never coloured, because the one red belongs to the stamp. In the statement the word gets a revision cloud with its triangle; in the steps' caption and the outro's takeaway it is underlined.
- Sizes in sheet millimetres at the standard view: titles 10–16, the number 24–31, the statement 9.6–14, notes and captions 4.4–6.6, kickers 3.8–4, figures on the drawing 3.2–3.6, field names 2.1–2.4. Three sizes in a frame, plus the drawing's figures.
- Words on the sheet that a viewer reads are props, the drawing's own labels are letters, figures and symbols: the title block's field names (`fields`) and the parts list's heads (`columns`) are props, views are A–A, B–B, X, Z. Figures on the drawing use the decimal comma of the drawing standard.

## Motion

- 100 BPM (`BEAT` = 0.6 s); a drawing's layers start on beats.
- The pen keeps a hand's pace: a gear in about 2.5 s, lettering at 30–40 characters a second, a dimension in under a second.
- Things move as what they are. Parts slide along their axis with `E.inOutCubic` and land with `E.click`, a short hard settle and a jolt; gears turn at a steady rate once drawn; a crane luffs and hoists with `E.inOutSine`; a ship coasts in with `E.outCubic`; a truss closes bay by bay.
- The camera leans, pans and pulls back slowly (`E.inOutSine`, `E.inOutCubic`). It never shakes, except for the small bump when the stamp comes down.
- Exits develop away in half a second (`E.inCubic`).
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. The paper is fixed to the sheet and nothing in it flickers.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening sheet: frame and zones ruled on, the title lettered top left with its double rule, two spur gears drawn up line by line, centre lines first, with their centre distance and balloons and (16:9, 1:1) a section A–A; the gears start to turn as the camera leans in; the title block in the corner (16:9, 9:16) | `kicker`, `title`, `note`, `fields`, `out` |
| `blocks/statement.html` | One sentence lettered between ruled guide lines, its key word in a revision cloud with the revision's triangle repeated on the note; beside it a bolted joint is drawn as detail Z | `kicker`, `text`, `note`, `rev`, `out` |
| `blocks/number.html` | One number as a span: a truss bridge is built out bay by bay while the dimension over it grows and its figure counts; a car drives across, the meaning is lettered underneath | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Four steps as a flow sheet: tank, pump, heat exchanger and reactor drawn one after another, tagged and numbered, the lines run between them and the flow moves along them | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A characteristic curve on graph paper: axes and ticks, the curve drawn through the values, the area under it hatched, one point projected onto both axes with its value | `kicker`, `caption`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A harbour in elevation: far town, warehouses, trees, a portal crane, the quay wall, water and harbour floor; a ship berths and the crane sets a crate into its hatch; the ship measured, levels and a scale bar, a slow pan | `kicker`, `name`, `detail`, `out` |
| `blocks/exploded.html` | Signature: a shaft assembly in half section comes apart along its axis with balloons, a parts list, dimensions and a section B–B, then goes back together part by part, each landing with a jolt, and is measured overall with an end view X | `kicker`, `title`, `part1`–`part6`, `columns`, `out` |
| `blocks/outro.html` | The last sheet: the takeaway lettered into the title block, the drawing signed, the red stamp coming down; the camera pulls back over the whole sheet on the table with the film's drawings, and the sign-off is lettered large | `text`, `sign`, `stamp`, `fields`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Give the exploded view and the outro about 9 s, the place 10 s, the steps four times `stepSeconds` plus 3 s. Copy a block into `scenes/` and change it freely: its drawings are examples of the medium, not a template. A new scene starts from the one drawing it is about, where on the sheet it lies and what is lettered beside it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/cyanotype.js` | The medium: `sheet()` (camera, exposure, print, `S.text`, `S.within`, `S.place`, `S.mm`, `S.lw`, `S.screen`, `S.nib`), `BEAT`, `E`, `ramp`, `lerp`, `clamp`, `stagger`, `tokens`, `frame`, `lcg`; lettering `letterLines`, `letterOn`, `exposeType`, `at`, `metrics`, `baselineIn`, `capTopIn` |
| `kit/drafting.js` | The conventions: `PEN`, `DASH`, `TAU`, `arcPts`, `ellipsePts`, `rectPts`, `xform`, `polyLength`, `trace`, `stroke`, `strokes`, `paperFill`, `solid`, `ink`, `dot`, `hatch`, `arrowHead`, `dim`, `leader`, `balloon`, `centreMark`, `cloud`, `revTag`, `breakLine`, `cuttingPlane` |
| `kit/motifs.js` | `gearOutline`, `gear`, `meshAngle`, `gearSection`, `parts`, `shaftSection`, `boltJoint`, `truss`, `support`, `building`, `tree`, `person`, `car`, `ship`, `puff`, `crane`, `vessel`, `pump`, `exchanger`, `valve`, `pipe`, `tagBubble`, `ground`, `water`, `border`, `titleBlock`, `scaleBar`, `northArrow`, `stamp`, `reveal`, `union` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The paper as tokens, `--halo`, Barlow Semi Condensed, `.print`, `.type`, the lettering classes, the line masks `.ln`, `.li` and `.set` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed, type: typeLayer})` and read `S.F` for the format. Every frame call `S.begin(time, {x, y, zoom})`, draw back to front in sheet millimetres with each piece's `u` from `ramp()`, set the HTML type's size and width, `letterLines()` it, `S.place()` it and `letterOn()` it with its start and `out`, then `S.end({fade})`. Return the drawing and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No flat or gradient blue, no glow, bloom or scan lines, no neon or HUD look; no colour but the stamp's red, and that once.
- Nothing shaded, rendered, photographic or in perspective: orthographic views, sections and details only.
- No fold marks drawn as dashed lines, no stains, tape or torn corners drawn on top: the paper's wear is in the print.
- No single weight for everything, no hidden edges showing through solids, no hatching on a shaft, key or bolt cut along its axis, no arrowheads like a slide's.
- No typed slide over the drawing, no handwriting or comic lettering, and no text a user may need to change baked into the canvas.
- No real company's title block, logo, drawing number or patent, and no copy of a known drawing (a famous ship's lines, an aircraft's three-view, a patent sheet).
- No camera shake but the stamp's bump, and no drawing faded in instead of drawn.

## Pitfalls

- Parts drawn as outlines let the edges behind them show through and the assembly read as glass. Solids are filled with paper first and drawn back to front.
- The exploded view first drew the cut profile in both halves of every part, so they read as rings. A half section is cut above the axis only; the lower half is a view with its own edges.
- Groove lines run across the pulley made the keyway look like a slot through the shaft. The keyway is a notch in the shaft's outline, the key a chamfered bar seen from the side.
- Figures on upright dimension lines read from the top. They are turned to read from the right, bottom to top.
- The revision cloud's scallops bulged inwards and cut into the word. They bulge outwards now, and the cloud stands a fifth of an em clear of the cap height and the baseline.
- Setting `textContent` on lettered text threw its line masks away; `letterLines()` sets the text, and measuring comes after it.
- The parts list ran out of the frame when the camera went back to where it started. The camera only moves on, and the list lies inside its last view.
- Annotations still fading out were cut off when the parts started going back; reassembly waits for the fade.
- In 9:16 the bridge's abutments fell outside the frame and the frame emptied; each format has its own span, a river and a larger figure.
- A tag bubble covered a pipe in 9:16 and another was cut at the edge in 1:1: tags are placed per format.
- The chart's paper-filled callout box erased the curve under it. The callout goes below a point in the upper half of the plot and above one in the lower half.
- A crate lowered into the ship would have passed through its stays. The stay to the bridge is gone and the ship stops with its hatch under the hook.
- The far town drawn at nearly full strength merged with the near buildings into one plane. It is drawn in thin line at 30 % with fewer windows.
- Smoke drawn as dashed circles read as bubbles; it is small clouds in outline now (`puff()`).
- A slow pan carried the place's name off the left edge, and the title's lean pushed the frame out of 9:16 and 1:1. Every layout is checked at both ends of its camera move.
- A Greek eta on an axis fell back to a system font: the bundled subsets are Latin only. Axis labels are Latin letters and symbols.

## Lineage

Inspired by the Blueprint style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
