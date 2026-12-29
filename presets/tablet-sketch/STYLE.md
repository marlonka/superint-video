# tablet-sketch: art direction

An illustration drawn on a digital tablet while the viewer watches, layer by layer, on a warm cream canvas: a light blue pencil under-sketch first, warm black pressure-brush ink that swells and tapers, flat colour fills dropping in one by one just off the line, soft veil shadows and crisp white highlights; the blue sketch fades once the ink lands. Labels are lettered in Mali with a yellow highlighter band behind the key word, led by a slim stylus (never a hand), and each finished page drags off to reveal the next.

**Adapting to any topic:** This preset defines the *layered digital-tablet drawing medium* (blue under-sketch → pressure ink → flat fills → shadow veil → white highlights, Mali lettering, slim stylus) — not only food, baking or kitchen craft. The starter motifs in `kit/motifs.js` are craft examples; draw **any topic's real objects, diagrams, workflows, machines, biology, software concepts or scenes** through the same five drawing layers.

Its neighbours: `whiteboard` draws with dry-erase markers on a glossy board and hatches instead of filling; here colour drops in as flat fills under pressure ink on cream canvas. `flat-explainer` is finished cel-shaded vector art with a character rig; here the illustration is visibly built layer by layer. `sketchnote` fills one dot-grid poster page with icons and containers; here each scene is a fresh illustrated canvas.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

In `kit/motifs.js`, `window_()` places a second street behind the mullions and `loaf()` pairs toasted scoring with pale highlights. Use `paint()` on the page with a negative start time to pre-ink the construction before the first frame. Save the decisive layer for the spoken beat. Carry a pale cut on the crust into the rim of a pore in `slice()`.

## The frame test

Pause any frame. It must pass for a screen recording of an illustrator drawing on a tablet, with the app's interface cropped away: a cream canvas with a fine grain and a soft darkening towards the corners, blue construction lines faintly under the ink, ink lines that are thinner at their ends than in their middle, flat fills that sit a hair off their outlines, shadows that are a darker veil over the fills and highlights that are white strokes on them, lettering in one rounded hand, and a slim graphite stylus (never a hand) at the end of the line being drawn. A frame fails if it shows any app interface (toolbars, layer panels, colour wheels, a brand), if fills are gradients or textured, if lines have even width end to end, if the canvas is pure white or flat, if text is set in a typeface that is not the hand, or if the smallest lettering cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f4ede0` | The canvas: warm cream; the film's background. Never pure white. |
| `--paper-shade` | `#e6dccb` | The inside of bowls, saucers, the canvas's corners. |
| `--sketch` | `#6d9ccf` | The sketch layer: light blue pencil at 85 % while drawing, 20 % once inked. |
| `--ink` | `#2b2420` | The ink layer: outlines, details, lettering. Warm black, never `#000`. |
| `--accent` | `#d6553a` | Tomato: the one word, figure or thing that matters; number discs; a cup. |
| `--marker` | `#f3cf5f` | The highlighter band behind `_marked_` words, multiplied over the canvas; butter. |
| `--wheat` | `#e8bb62` | Grain, the chart's area, boards, warm light. |
| `--crust` | `#b9763f` | Crust, wood, a pot. |
| `--dough` | `#f2e0b8` | Dough, crumb, cream things. |
| `--leaf` | `#7fa55b` | Herbs and leaves, what is alive. |
| `--sky` | `#93c0cb` | Water, glass (at 32 %), sky, a bowl. |
| `--plum` | `#8b5c7d` | Lids, jam, a second bowl: the deep accent. |
| `--shade` | `#6a5040` | The shadow layer: veils over fills at 20–34 %. |
| `--light` | `#fffaf0` | The highlight layer: white strokes on fills, flour, a cloud. |

One tomato thing per idea. Fills are always flat and opaque except glass and bubbles. Shadows fall to the lower right, highlights sit on the upper left.

## The medium, and how the kit makes it

The canvas is one picture plane that one camera moves (`camera()` in `kit/brush.js`): a translation, a zoom and a small turn (up to about 0.05 rad), as a canvas is turned under the hand. `page()` composes it every frame from bottom to top: the paper (a cream fill, a tiled grain of soft blotches, fibres and fine speckle, and a light vignette), the sketch layer (blue pencil strokes broken by the grain, at the sketch opacity), the paint layer (flat fills, then highlighter bands multiplied, then shadows and highlights laid only where there is paint), the ink layer (the pressure brush, with a faint grain), the HTML lettering in the same transform, and a top canvas for the selection frame and the stylus with its soft shadow.

A stroke (`Stroke`) is a ribbon whose width follows the pressure of its mode: `brush` (ink, shadows, lights) lands thin, swells to full width and tapers off; `pencil` (sketch) is thin and wavers; `band` (highlighter) has flat chisel ends. A fill (`fill()`) is a flat polygon with a slightly rough edge, offset a hair from its outline, that floods outwards from the point where the stylus taps it, in 0.08–0.22 s. `shade()` and `light()` make shadow fills and white strokes.

`lesson()` schedules the work of the one stylus: `T.pen()` makes a tool on it (all tools share the stylus, so jobs follow one another), `T.draw(tool, shapes, at)` draws strokes and taps fills in order (`by` fits a job into a time), `T.write(tools, el, at)` letters set text behind a soft mask at the stylus's tip. `tools()` gives the seven tools (sketch, ink, paint, shade, light, band, accent). `paint(T, K, drawings, at, { by })` draws one or more motif drawings the way an illustrator works: everything sketched, then everything inked, then the fills, the shadows and the highlights, so the whole page changes from stage to stage. The stylus lifts and hops between strokes, waits out of the way during long pauses, parks off the frame when idle and flies off when the scene leaves (`T.leave`).

Movement other than drawing is stop motion (`stopMotion()`): a few strokes redrawn eight times a second, each drawing replaced by the next. Steam, rising bubbles and anything that breathes move this way.

`B.sheets()` renders the drawing's layers as separate canvases (sketch, colour, shadows, lights, ink), so a scene can lift them apart; the signature block does.

## Shapes, line and light

- Ink outlines 0.62 vmin at full pressure, details 0.42, fine details 0.26–0.34. Sketch lines 0.26 vmin. Highlights 0.4–0.7 vmin.
- Every object is drawn in the order of the layers: a blue sketch of its construction (an ellipse, a box, a centre line), the outline and details in ink, two to five flat fills, one shadow on the lower right, one to three highlight strokes on the upper left.
- Fills are flat and sit 0.1–0.3 vmin off the line. No gradients, no textures, no outlines of a second colour.
- Outlines of what stands behind are cut where a thing in front covers them (`behind()`); fills need nothing, the front thing's fill drops in over them.
- Light comes from the upper left. Shadows are veils of `--shade` over the fills only; a cast shadow on a board is a shadow fill that reaches past the object.

## People, places and things

`kit/motifs.js` draws kitchen things as an illustrator does on a tablet: `loaf` (raw or baked, with scores, ears and flour), `slice` (with butter), `bowl` (with rising dough), `jar` and `jarFill` (dough with bubbles, jam, a rubber band at a mark), `wheat`, `yeast` (budding cells), `bubble`, `cup` and `steam`, `plant` (herbs in a clay pot), `window_` (sky, a cloud, the sill), `shelf`, `lamp`, `table` and `breadBoard`. Each returns its layers ({sketch, ink, flat, shade, light}) and named points (`at.top`, `at.level`, `at.butter` …) for labels and arrows. Places are one interior or still life: a wall with a window and a shelf, a table in front, things on it; three names with arrows.

People, when a film needs them, are drawn in the same layers: round faces with dot eyes, simple clothes in flat fills, no caricature and never a known character. Things are generic: no brands, logos, packaging or app screens.

## Type

Everything is lettered in Mali (bundled, SIL OFL 1.1), a rounded print hand: 700 for titles, headlines and figures, 500 for labels and notes (`inkWeight()` switches at 5.2 vmin). Titles 13–16 vmin, headlines 7–9.4, figures up to 27, text 4.2–5, labels 3.6–4.6, sources 2.9–3.2; nothing smaller. `_word_` gets a highlighter band (laid after the line is lettered), `*word*` is lettered in tomato. A number and its unit, a marked phrase and the groups of a long number never break apart; centred and short texts are balanced (`text-wrap: balance`), and a lone last word is joined to the one before only where that leaves no lone word on the line above. Text is placed by the top of its capitals (`atCap()`) and measured with `textBox()`; bands and arrows are laid from those measures.

## Motion

- Every scene arrives with the canvas turning into place under the stylus: from a 7 % zoom and a 0.05 rad turn to rest in one second.
- Lettering runs at a quick hand's pace (a sentence in about a second); the band follows in a quarter second.
- A drawing passes through its layers in about two to three seconds (`paint(..., { by })`): sketch 20 %, ink 44 %, fills 20 %, shadows and lights 8 % each. The sketch layer fades from 85 % to 20 % over 0.7 s once the drawing is done.
- While a picture is drawn the camera leans towards it (at most 3.5 % zoom, 0.02 rad) and settles back when it is done; a process zooms in on each stage (1.3–1.5×) and pulls back at the end.
- Stop motion runs at eight drawings a second, without ghosts.
- Every scene leaves the way a page leaves a canvas: at `out` the drawing is selected (a dashed frame with corner handles, marching), and 0.3 s later it is dragged off to the left in 0.55 s while the stylus flies away. With `out` at 0 the scene holds to the cut.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: kicker and title lettered, a band behind the marked word, a loaf on its board with two ears of wheat drawn through all five layers, the note lettered; the canvas leans towards the picture | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence to remember with the picture that explains it (budding yeast cells and gas), which then breathes in stop motion; the note last | `kicker`, `text`, `note`, `out` |
| `blocks/number.html` | One number grows in a jar: the dough rises stage by stage with a tick for each, the figure is lettered large on a band, then the unit (tomato), the label and the note | `value`, `decimals`, `unit`, `label`, `note`, `out` |
| `blocks/steps.html` | Two to four stages of a process, each a picture with a tomato number disc and its step; the camera zooms in on each stage while it is drawn and pulls back to the whole row (two rows in 9:16 and 1:1) | `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A line chart by hand: blue scale lines, inked axes, the line through the points, the area under it as one flat fill, dots, a highlight along the line, the highlighted point ringed in tomato | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `source`, `out` |
| `blocks/place.html` | A place: a kitchen corner (window with a plant, a shelf with jars, a lamp in 16:9, a table with a bowl of dough, a loaf and a steaming cup) drawn as one page through its layers; three names with arrows | `name`, `detail`, `label1`–`label3`, `out` |
| `blocks/layers.html` | Signature: how the picture is made. A still life is drawn, then it comes apart into five sheets lifted off one another (sketch, colour, shadows, lights, ink lines on top), each named at its corner; the sheets settle back into one picture and the note is lettered | `caption`, `note`, `sketch`, `colour`, `shadow`, `light`, `lines`, `out` |
| `blocks/outro.html` | The end card: the closing line with its band, the last picture (a loaf, a buttered slice, a steaming cup), what comes next, and the sign-off lettered in tomato under the picture with a swash, like a signature; the canvas eases back | `line`, `next`, `sign`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/brush.js` | The medium: `E`, `ramp`, `life`, `onSteps`, `lerp`, `clamp`, `frame`, `tokens`, `mix`, `rng`, `Stroke`; shapes `line`, `poly`, `curve`, `arc`, `circle`, `rect`, `roundRect`, `arrow`, `dashed`, `hatch`, `scribble`, `wave`, `tick`, `cross`, `underline`, `ring`, `cloud`; paint `fill`, `shade`, `band`, `light`, `sketch`; `camera`, `toScreen`, `toBoard`, `applyCamera`; type `metrics`, `baselineIn`, `capTopIn`, `inkWeight`, `at`, `atCap`, `setLines`, `markedWords`, `textBox`; `lesson`, `page` (with `render` and `sheets`), `tools`, `letters`, `bandsFor`, `arrive`, `sketchFade`, `leave`, `paint`, `stopMotion` |
| `kit/motifs.js` | `ell`, `behind`, `loaf`, `slice`, `bowl`, `jar`, `jarFill`, `wheat`, `yeast`, `bubble`, `cup`, `steam`, `plant`, `window_`, `shelf`, `lamp`, `table`, `breadBoard` |
| `kit/kit.js` | Scene helpers: `fontsReady` (waits for the hand), `splitWords`, `markup`, `fitText`, `count` and the other helpers of the blank preset |
| `kit/theme.css` | The colours as tokens, Mali, the planes `.canvas`, `.type`, `.top`, the sizes `.title`, `.headline`, `.text`, `.label`, `.small`, `.figure`, the line masks `.ln`, `.li`, `.set` |

## Don't

- Don't show any app's interface: no toolbars, layer panels, brush pickers, colour wheels, menus or brand marks. The stylus is a plain graphite body without logo or buttons.
- Don't draw a hand.
- Don't use gradients, textures or soft airbrush in fills; shadows are flat veils, highlights are strokes.
- Don't skip a layer: a drawing without its sketch, its shadow or its highlights looks like clip art.
- Don't letter in any other typeface, and don't set text that is not lettered by the stylus.
- Don't let two tomato things compete in one idea, and don't use the highlighter on more than one phrase per line.
- Don't copy a real recipe card, packaging, logo, cookbook page or a known illustrator's character.

## Pitfalls

- The paper grain first read like sandpaper; it is now a fine speckle at low opacity over soft blotches, tiled at 0.075 vmin per texel.
- The first loaf was a half ellipse and read as a helmet; a loaf needs round shoulders that tuck in at its foot.
- Ears of wheat behind the loaf showed through it, because the ink layer lies over every fill; `behind()` cuts the lines of what stands behind along the outline of what is in front.
- Highlighter bands measured from the line box sat too high, and round caps overshot the word; bands are laid from the glyphs' baseline with flat chisel ends.
- A mark followed by punctuation (`_backen_!`) lost its band; marks are matched on letters and figures only.
- Labels set with `width: auto` inside the zero-width lettering layer wrapped after every word (shrink-to-fit); one-line labels use `width: max-content`.
- The rule that joins a lone last word to the one before left `und` alone on the line above; it now checks for that, and step texts are balanced.
- Labels created inside a nested container landed in the frame's top left corner; every lettered element is positioned absolutely in the layer.
- Clamping the stage zoom to the canvas's edges left the first stage at the frame's edge and two thirds of the frame empty; the camera centres each stage, and the paper continues past the frame.
- A window's frame fill was pushed after its sky and covered it; fills drop in the order they are pushed, so a motif pushes its fills from the back to the front.
- Shadows lie over all paint below them, so a loaf's cast shadow darkened a slice standing beside it; put things on the lit side of their neighbours, or apart.
- White highlights vanished on cream sheets when the layers came apart; the lights' sheet is tinted with the shadow colour.
- In 9:16 and 1:1 the title's wheat ran through the note, and in 1:1 the rising bubbles ran into it; the title is smaller there, the wheat shorter, and the bubbles stop under the text.
- The title's note was still being lettered at the default five-second cut; the title is done in four and a half seconds.
- Pushing the camera towards the picture moved the title's left edge out of the frame; the push stops where the text keeps its margin.

## Lineage

Inspired by the Tablet Sketch Explainer style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/brush.js` adapt its MIT code (the stroke engine of its Whiteboard demo).
