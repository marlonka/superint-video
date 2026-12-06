# red-papercut: art direction

One sheet of thin red paper, folded, cut with small scissors and opened out on a pale card by a window. Everything red in the picture is that paper, and everything it shows is made of holes: a round window flower of fish and blossoms, a lace frame round a sentence, a village cut along a strip above its river, figures with crescents and dots cut through them. A folded sheet opens flap by flap into its symmetry; holes open one after another along the path the scissors take; a cut piece lifts out and drops away. The sheet lies a hair above the card, so it throws a small warm shadow down and to the right, and its cut edges catch the daylight on the side that faces the window. A warm white card, one red, daylight. For warm, made-by-hand films: crafts and how things are made, customs and seasons, folk tales, family and local history.

It is one colour of paper and the light of a room. Spy titles (`spy-titles`) lay pieces of several colours on a coloured ground and move them like a rostrum film; a paper lamp (`paper-lightbox`) stacks white sheets in a box with a lamp shining through them; the pop-up book (`faltwerk`) stands paper up in space under a desk lamp; the shadow play (`shadow-puppet`) is translucent hide on a lit cloth. Here one red sheet lies flat on card in front of you: its holes show the card, it is cut and unfolded while you watch, and its symmetry is the trace of its folds.

This file is the look contract: palette, medium, shapes, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of real paper-cuts lying on a card by a window: a warm white card with faint clouds of pulp and a few fibres; one red, the red of dyed thin paper, a little uneven and fibrous; every red shape joined to the rest of its sheet by bridges of paper, nothing floating that would fall out; holes with clean scissor curves, a lit rim on the edges that face the upper left and a dark rim on the edges that face away; a small warm shadow down and to the right of every sheet, longer and softer only while a sheet is lifted; symmetry that comes from folds, with faint creases across a sheet that was folded; type in the same red, laid on the card, a marked word cut out of a red tab. A frame fails if anything is a second colour (gold, black, blue, a pink), if a shape has an outline or a drawn line instead of a cut edge, if a hole floats free of its sheet, if there is a gradient, gloss, bevel or glow on the paper, if a shadow falls up or to the left, if the red is a flat screen red, if paper stands up in space or is lit from behind, or if the smallest word cannot be read at 1080p.

## Palette

The paper, the card and the light live in `PAPER` (`kit/papercut.js`); the type in `kit/theme.css`.

| Token | Value | Role |
| --- | --- | --- |
| `PAPER.card` / `--card` | `#f3ece0` | The card: the background in `video.json` and everything seen through a hole. |
| `PAPER.red` | `#c2161f` | The face of the sheet: every cut shape. |
| `--red` | `#b8131c` | The paper as type, a shade deeper so small words hold; also the tab a marked word is cut from. |
| `PAPER.back` | `#cc3530` | The back of the sheet, seen on a flap that is still folded over: a shade paler than the face. |
| `PAPER.shadow` / `--shadow` | `rgb(74, 22, 12)` | The shadow of paper on card: warm, never grey or black, always down and to the right. |
| `PAPER.light` / `PAPER.dark` | `#ff9c86` / `#4f080b` | The hairline rims of the cut edges: lit where an edge faces the window, dark where it faces away. |
| (tab letters) | `#f0e7d9` | The letters of a marked word, cut out of their red tab so the card shows through. |

There is no second colour: contrast comes from how much is cut away, from the shadow and from the rims. The red covers about a third of the frame at most; a paper-cut is mostly holes, and the open card round it is part of the picture.

## The medium, and how the kit makes it

- **The table.** `table(canvas, {width, height, seed})` in `kit/papercut.js` holds the card, the light and the working layers of one scene. Every frame is `st.begin()` (the card), `st.sheet()` for each sheet from the back to the front, then `st.end()` (the daylight: a little brighter at the upper left, falling off softly to the far corners). `st.F` gives the format (`wide` is 16:9, `tall` 9:16, otherwise square), `st.u` is 1 vmin in px.
- **Designs.** A paper-cut is a list of operations in its own units, compiled once with `compile(D => …)`. `D.body(pts)` lays paper; `D.hole(pts)` cuts through all the paper laid so far; a later body covers earlier holes, so a bird can be laid inside a cut field and stay joined. `D.text(str, {...})` sets letters as paper or cuts them (`hole`, `stroke`). `D.radial(n, build)` repeats a part n times round a centre and mirrors each copy (what a sheet folded through its centre shows), `D.mirror(build)` mirrors a part across a vertical line, `D.place(build, {at, angle, scale, flip})` moves, turns and scales a motif, and `D.warp(fn, build)` bends a strip of motifs, for instance round a ring with `ringMap()`. `circle`, `ellipse`, `rect`, `lens`, `drop`, `crescent`, `star`, `scallop`, `spiral`, `band` and `sector` make the outlines.
- **Paper.** `st.sheet(P, {x, y, k, angle, time})` lays design P with `k` px per unit. The sheet gets the grain of red paper (uneven dye in soft clouds, fibres, specks), fixed to the sheet so it travels with it; a soft shadow and a tight one right at the cut edge, both warm and thrown down and to the right; and the rims, a hairline lit along every edge that faces the upper left and a dark one along every edge that faces away. The rims are what make a hole read as cut rather than printed.
- **Cutting.** `cut: {t0, t1, by, dur, fly}` opens the holes one after another between `t0` and `t1`, in the order `by` gives: `'radius'` (from the centre out), `'out'` (from the rim in), `'x'`, `'y'`, `'angle'` (round from `turn`), or each hole's own `order`. A kerf runs round each hole in `dur` seconds, then the hole is open and the piece lifts out with its own shadow, turns a little and is gone within `fly`; slits and hairlines simply drop away. Symmetric copies of a hole are cut together, as scissors go through every layer of a folded sheet at once.
- **Folding.** `fold: {spec, u}` shows a sheet folded and unfolding. `radialFolds(steps)` is a sheet folded through its centre (3 steps: a square folded on its middles and diagonals, eight layers); `mirrorFold({at})` is one fold down a vertical line. `u` runs from 0 (folded) to `spec.length` (flat): each step turns one flap over its fold line, foreshortened as it rises, its paler back up until it passes upright, its shadow thrown across the card while it is in the air. Faint creases stay on the sheet once it has been folded (`crease: false` leaves them off).
- **Lift and tuck.** `lift` (0–1) raises a sheet off the card: a little larger, its shadow longer, softer and paler. Every entrance and exit is a lift: a sheet comes down onto the card and is lifted off it again. `crop: [x0, y0, x1, y1]` tucks the part of a sheet outside a box away, behind a ribbon or under the card's edge, for a column pushed up from below.
- **Letters cut from the sheet.** `glyphs(text, {size, pattern})` turns figures or a short word into a design: a slit runs round inside each letter, and a lace pattern (`'moons'`, `'scales'`, `'dots'`, `'flowers'`) is cut through the thick strokes wherever there is room for a hole and a margin, so every letter stays in one piece.
- **Type** is HTML in the same red over the canvas. `setLines()` sets it in lines and `lay()` lays each line on the card the way a cut piece is laid: down from a little above and to the upper left, its shadow long and soft, settling with the tight shadow of paper on card, and lifted off again at `out`, the last line first.

## Shapes, line and light

- Every shape is a cut edge: smooth scissor curves, clean points, round holes. No stroke, no outline, no line drawn on the paper; a line is a slit cut through it.
- A paper-cut is lace: a solid rim or frame, and inside it fields of small repeated cuts (crescents in rows, dots, teeth, petals, scales) with a bridge of paper between every two holes. Everything red holds together; a shape that would fall out is laid back as a body on top of its hole.
- Symmetry comes from folds: a round window flower is 4- or 8-fold (`radial`), a frame, a tree or a pair of sprays is mirrored (`mirror`). A strip cut flat, like the village, is free, but keeps the same lace in its bands.
- Cut at a size that reads at 1080p: the smallest hole at least half a vmin across, no bridge thinner than the holes beside it, and a margin of solid paper along every outer edge.
- One light, the window at the upper left: rims lit on that side, shadows down and to the right, the card a touch brighter in that corner. Nothing glows and nothing is lit from behind.
- All of it is flat: paper lies on the card or is lifted a little above it. No perspective, no camera move; the only depth is the shadow of a lifted sheet.

## People, places and things

- **People** are not cut as figures: these films are about work, seasons and places, and their people live in the words. If a scene must show one, cut a small villager in profile as a solid shape with lace in the clothes; never a face from the front, never anyone with a name.
- **Animals**: fish whose scales are crescents cut in rows, with a curling tail (`fish()`); birds with a crest, slit feathers and a tail of dots (`bird()`, and `birdHole()` for a bird cut out of a field instead of laid on it).
- **Plants**: blossoms and rosettes (`blossom()`, `rosette()`), leaves with veins slit through (`leaf()`), stems and curls (`stem()`, `curl()`), a flowering spray with a bird on it (`spray()`), round trees with a blossom in the crown (`tree()`).
- **Places**: gabled houses with a chimney, a lattice window and an arched door (`house()`), hills in bands of teeth, crescents and dots (`hills()`), rows of crescent waves (`waves()`), clouds with curls cut inside (`cloud()`), a sun with flame rays round a rosette (`sun()`), a small sailing boat (`boat()`).
- **Frames and ornament**: lace borders (`border()`), notched ribbons (`ribbon()`), corner fans (`cornerFan()`), rings of teeth, crescents, dots and petals (`teethRing()`, `moonRing()`, `dotRing()`, `petalRing()`) and the same along a line (`teethAlong()`, `moonsAlong()`, `dotsAlong()`, `slitAlong()`), scales filling a shape (`scalesIn()`), numbered square window flowers (`squareFlower()`), lace columns for a chart (`laceColumn()`).
- A scene has one sheet that matters, one window flower, one strip or one frame, and two or three small pieces round it at most.

## Type

- Rakkas (bundled in `kit/fonts/`, SIL OFL 1.1) in 400: heavy letters with soft corners, as if cut from paper with scissors, for titles, sentences and captions. Alegreya (bundled, SIL OFL 1.1) in 500 and 700: a calligraphic book face for text, labels and spaced capitals.
- `.title` at 10 vmin, Rakkas: titles, a place's name, the closing line. `.headline` at 6.4 vmin, Rakkas: a sentence or a caption. `.text` at 3.4 vmin, Alegreya 500: what a number means, the words of a step, details. `.caps` in widely spaced capitals at 2.3 vmin, Alegreya 700: kickers, sources, labels. A big number is cut from the sheet with `glyphs()`; the chart sets its values in Rakkas.
- All type is the paper's red, laid on the card with its own small shadow; `*word*` is cut out of a red tab with notched ends, its letters showing the card. Never white type on a panel and never type over a lace field: words sit on open card beside, under or inside the paper-cut.
- Three sizes in a frame at most; the words of the four steps share one size.

## Motion

- The paper does the work. A sheet comes down onto the card (from lifted to flat in about half a second), is cut hole by hole along a path a hand would take (from the centre out, across the strip from the left, round the frame from a corner), or opens from its folds flap by flap into its symmetry. The words are laid once the paper has landed, line by line.
- A whole sheet is cut in 1.5 to 2.5 s, a fold opens in 1 to 1.8 s, each flap turning over its own fold line. Cut pieces lift out and drop away in under half a second; nothing else flies.
- Once the paper lies, the life is small: a boat drifts along its river and rocks a hair, two birds cross on their own little sheets. No wobble, no breathing, no shimmer of the paper.
- Exits take about two thirds of a second: each sheet is lifted off the card (larger, its shadow longer and softer, then gone), the words last line first. The outro folds its sheet shut along its crease before lifting it away. `out` is the second at which it starts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames (the caches hold compiled designs, textures and set lines, which depend only on the props and the size). The card, its fibres and the light stay where they are; a sheet's grain moves only with its sheet. A second rendered after any other second, in either order, gives the identical frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a round window flower of eight fish, blossoms and a rosette comes down folded in quarters and opens flap by flap, turning straight as it settles; the title laid beside it (under it in 9:16 and 1:1) | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence in a lace frame of notched ribbons, corner fans and two rosettes, cut round from the top left once the frame has landed; the sentence and its source laid inside (sprays hang from it in 9:16) | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number cut from the sheet, every figure with a slit round it and crescents through it, between two flowering sprays with a bird on each; the unit and what it counts under it | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps as four numbered square window flowers, each opening from its folds in turn, the words of each step laid under it (beside it in 9:16, two by two in 1:1) | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as lace columns pushed up out of a ribbon base as tall as their values; the one that matters crowned with a blossom, its value in a red tab; labels under the base | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A village on a river bank, cut along a strip from left to right: hills in lace bands, gabled houses, round trees, a sun and clouds, rows of crescent waves; a boat is set on the river and drifts, two birds cross; the name above | `kicker`, `name`, `detail`, `out` |
| `blocks/outro.html` | A round lace ring with a tree of life inside (a pot, branches, leaves, blossoms, two birds, a crowning rosette) that opens from its middle fold; the closing line under it; at `out` it folds shut and is lifted away | `kicker`, `line`, `sign`, `out` |
| `blocks/foldcut.html` | Signature: one cut, seen eight times. A plain square comes down and is folded three times into a wedge, the view closing in as it shrinks; it is cut from the point outward, the pieces lifting out, then opened again flap by flap into a square of birds, leaves and a sunburst with its creases still in it; the caption beside it, the note once it is open | `kicker`, `caption`, `note`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.7 s before the clip ends, 1 s for the outro, which folds shut first. Give the title 5 s (the flower is open at 1.8 s and settled by 2.5 s), the statement, the number and the chart 5–6 s (the frame is cut by 2.3 s, the figures by 2.4 s, the last of four columns is up by about 2.7 s), the steps 6–7 s (the fourth flower is open at 3.9 s and its words are on by 4.3 s), the place 6–7 s (cut by 3 s; the boat is set down at 2.2 s and the birds cross from 2.6 s), the outro 5–6 s (the ring is open at 1.65 s and the line laid by about 2.5 s), and the signature 8–9 s (folded by 2 s, cut from 2.35 to 4.55 s, open at 6.3 s, the note laid by 6.5 s). Copy a block into `scenes/` and change it freely: its designs are examples of the medium, not a template. A new scene starts from its one sheet: what it shows, how it was folded, where the scissors start, and where the open card is left for the words.

## Kit

| File | What it holds |
| --- | --- |
| `kit/papercut.js` | The medium: `table()` (`st.begin`, `st.sheet`, `st.end`, `st.matrix`, `st.F`, `st.u`), `compile()` with its writer (`body`, `hole`, `text`, `radial`, `mirror`, `place`, `warp`), `radialFolds`, `mirrorFold`, `glyphs`, `PAPER`; shapes `circle`, `ellipse`, `rect`, `crescent`, `lens`, `drop`, `band`, `star`, `scallop`, `spiral`, `sector`, `inside`, `spline`, `along`, `lengthOf`; time and chance `E`, `ramp`, `lerp`, `clamp`, `TAU`, `hash`, `seedOf`, `noise1`, `lcg`, `frame`; type `metrics`, `capTopIn`, `at`, `setLines`, `lay` |
| `kit/cuts.js` | What is cut: rings and rows (`polar`, `ringMap`, `teethRing`, `moonRing`, `dotRing`, `petalRing`, `teethAlong`, `moonsAlong`, `dotsAlong`, `scalesIn`, `slitAlong`); plants (`blossom`, `rosette`, `leaf`, `stem`, `curl`, `spray`, `tree`); animals (`fish`, `bird`, `birdHole`); places (`house`, `hills`, `waves`, `cloud`, `sun`, `boat`); frames (`border`, `cornerFan`, `ribbon`); the blocks' own pieces (`squareFlower`, `foldFlower`, `laceColumn`) |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The card and the type's red as tokens, Rakkas and Alegreya, `.card`, `.type`, the type classes, the marked word's notched tab, the lines `.ln` and runs `.run` that `lay()` moves |
| `kit/fonts/` | Rakkas 400 and Alegreya 500 and 700, latin and latin-ext, with their licences |

A new scene: in `once()`, `const st = table(canvas, {width, height, seed})`, read `st.F` for the format, and compile the designs it needs with `compile()` and the motifs of `kit/cuts.js`, in units of your choosing (the title's window flower is 200 units across, a house 100 wide); `k` is the size wanted in px divided by the design's units. Every frame: `st.begin()`, `st.sheet()` every sheet from the back to the front with its `cut`, `fold` and `lift`, `st.end()`; then set the type with `setLines()` and `at()` and lay it with `lay()`. Return the sheets and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No second colour: no gold, black, blue or green paper, no coloured card, no tinted light. One red on one card.
- No pieces of several colours laid on a coloured ground (that is `spy-titles`), no stacked white sheets lit from behind (that is `paper-lightbox`), no paper standing up in space (that is `faltwerk`).
- No outline, drawn line, gradient, gloss, bevel or glow on the paper; no shadow that falls up or to the left; no second light.
- No camera move, zoom or parallax, except the signature closing in on the folded wedge and back out: the card fills the frame.
- No hole that would let a piece fall out of the sheet, no lace cut so fine that it turns to texture at 1080p.
- No zodiac animal, mythical beast, door god or New Year's story, no lanterns, no lucky characters, no Chinese or imitation script cut into the paper; no copy of a known paper-cut, of a museum piece or of a folk-art pattern with a name. The motifs are plain fish, birds, blossoms, houses and waves, and the words are in the film's language.
- No full-frame filter on the type layer: the shadow of type being laid sits on each line.

## Pitfalls actually hit

- With `out` at 0 the sheets faded out at once, because the exit ramp started at second 0. Every exit is now guarded with `out > 0`.
- The marked word is an inline block with a tab, and its top is not the line's top, so grouping words into lines by their tops split lines apart. Words are grouped by their middles.
- A lace pattern laid over the figures of a number at fixed steps cut the strokes into pieces. Each letter now gets a slit round its inside, and the pattern is cut only where a probe finds solid paper with a margin round the hole.
- Long thin slits lifted out like strips of tape. Only pieces with some body lift out; slits and hairlines just drop away.
- Cut pieces faded out evenly while they lifted and read as ghosts lying over the sheet. They now stay solid for most of the lift and fade only at its end.
- The steps in a row in 1:1 left the words three to a line and crushed the flowers. The square format sets the four flowers two by two.
- Rosettes at the sides of the statement's frame ran into the sentence. The frame keeps its ornament in the corners and at the middle of the top and bottom.
- The village had the houses' outlines cut out of the hills, so the houses stood in notches. They are now laid as paper over the hills.
- Waves and clouds made of spirals looked like snails. The river is rows of crescent ripples; a cloud is a solid shape with curls cut inside it.
- The signature's close-up was set for 16:9 and pushed the wedge and the note out of the frame in 9:16 and 1:1. The zoom is capped, centred on the wedge's box, and each format has its own layout.
- Creases showed on the plain square before it had ever been folded. They appear only once the sheet has been folded.
- The back of the paper first came out orange and the dye's clouds were so strong the sheet looked stained. The back is a paler shade of the same red, and the clouds are faint.
- The working layers were cleared only inside each sheet's box, but the half-size shadow reads a pixel past it, so paper left there by the frame before leaked into the shadow and a frame changed with the order of rendering. Every working layer is now cleared with a margin round the box.

## Lineage

Inspired by the Red Paper-cut style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
