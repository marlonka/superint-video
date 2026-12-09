# ink-wash: art direction

An ink painting on raw xuan paper, made with one brush and one stick of sumi ground into water. Nothing is filled and nothing is drawn twice: a cliff is a few bold, broken strokes and some shade dragged beside its cracks, a far range is a wash that fades into the paper, a pine is a dark scaly trunk and wheels of needles. The paper is thin and drinks, so every wet stroke grows a soft fringe where the ink ran into the fibres, and a brush that runs dry breaks into streaks of bare paper. Most of the sheet stays empty: the empty paper is sky, water and mist all at once. The only colour is the cinnabar of the seal. For quiet, thoughtful films: nature and travel, ideas and history, things explained slowly.

It is painted, wet, in one ink. A watercolour (`watercolor`) lays transparent coloured pigments wet in wet on heavy cotton paper, with blooms, pooled edges and colour mixing on the sheet; a woodblock print (`ukiyoe`) prints flat transparent colours inside even black keylines, every one cut from a block. Here there is no outline round a wash and no colour in it, every line changes width as the brush presses and lifts, tone does the work of colour (dark is near, pale is far), and a third or more of every frame is bare paper.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real ink painting on xuan, flat on a table in soft daylight: warm, unbleached paper with its fibres and the faint clouds of the pulp in every bare patch; blacks and greys made of one ink, from the near black of a fresh stroke to washes so pale they are hardly there; every stroke with a direction, a heavy landing, a thinning or a dry, broken end, and a soft fringe where the wet ink ran; washes with soft edges that die out in the paper; at least a third of the sheet left empty as sky, water or mist; distance made by paleness and mist, so far things are paler and softer than near ones; and no colour but the cinnabar of a seal, a sun or one marked word. A frame fails if any shape is filled flat with a hard edge, if a line is even like a pen or a vector stroke, if a wash ends in a hard edge where it should fade, if anything else is coloured, if there is a glow, a shadow or a highlight, if something far is as dark as something near, if what is behind shows through what stands in front, or if the smallest word cannot be read at 1080p.

## Palette

The painting's inks live in `INK` (`kit/sumi.js`); the type's in `kit/theme.css`.

| Token | Value | Role |
| --- | --- | --- |
| `INK.paper` / `--paper` | `#ece5d3` | Xuan, raw and a little warm: the ground of every scene and the background in `video.json`. |
| `INK.sumi` / `--sumi` | `#1c1917` | The ink, a little warm: every stroke, dot and letter. |
| `INK.wash` | `#262a2f` | The same ink let down with water, a little cool: washes, far ranges, blots, the shade on a rock. |
| `INK.shu` / `--shu` | `#b33a2b` (`#a83226` in type) | Cinnabar seal paste: the seal, the marked word, a setting sun and its light on the water, plum blossom, a crane's crown. |

Tone is the palette. A stroke's `tone` and a wash's `tone` go from about 0.15 (a range three valleys away) to 0.95 (the contour of the near cliff); a scene uses the whole range, with the darkest ink in the near corner and the palest at the horizon. Cinnabar appears once or twice in a frame, never as a fill behind type and never mixed with the ink.

## The medium, and how the kit makes it

- **The sheet.** `sheet(canvas, {width, height, seed})` in `kit/sumi.js` sets up one scene. `S.begin(time, {zoom, pan})` lays the paper (xuan with a few thousand fibres, some bark specks, the pale clouds of the pulp and an aged edge) under a camera that drifts by a per cent or two; the zoom is never below 1, so the sheet always fills the frame. `S.F` gives the format: `u` is 1 vmin, `wide` is 16:9 (a handscroll's view), `tall` 9:16 (a hanging scroll), otherwise square (an album leaf).
- **Marks.** Everything on the sheet is one of four marks, added to a pass: `stroke(q, pts, {w, tone, wet, dry, hair, spent, belly, side, taper, blunt, rough, wobble})` is a brush stroke along points that carry the pressure (it swells and thins, lands blunt, ends pointed, wanders a little with the hand, bleeds by `wet`, breaks into flying white after `dry`, and pales by `spent` as the brush runs out); `wash(q, shape, {tone, fade, round, soft, mottle, rim})` is diluted ink soaked in with a soft edge, flat or fading along a line or round a point; `dots(q, list)` are moss, buds and leaves, each a ragged blot; `bloom(q, x, y, r, {outline, fade})` is a blot of wet ink that spreads while it is painted, for splashed ink. The fringe is the mark's outline drawn with the paper's fibres in the ink's colour, so it runs along the fibres.
- **Passes and time.** `S.pass()` collects marks; `pass.paint(at, dur, build)` times the marks `build` adds one after another across the span, each in proportion to its length, the way a hand moves, or all at once with `{together: true}`. `S.draw(pass, time, {alpha, blur})` puts down what is painted by `time`: finished marks come from a cache that depends only on how many are finished, the marks still under the brush are drawn as far as the brush has got. Things that move (boats, cranes, geese, willows, the sinking sun) are painted on `S.live()` passes, rebuilt every frame. Passes are multiplied onto the paper, so ink over ink darkens as it does on paper.
- **In front and behind.** `S.cover(path)` lays paper back inside a shape: a cliff hides the ranges behind it, a mountain hides the lower half of the sun. `pass.within(path, build)` keeps what `build` adds inside a shape; `rock()` keeps its cracks and shade inside its outline this way.
- **Mist** is bare paper. `S.mist(blobs)` lays paper back over the ink through soft drifting ellipses (`mistBand()` makes a band of them), so ranges and feet of cliffs disappear into it.
- **The seal.** `S.seal(x, y, size, {kind, k})` stamps cinnabar seal paste with the white lines carved out of it: `square` is the house seal (a sun and two peaks over a curl of cloud), `oval` a small one (a wave and a moon), `num` a figure for a numbered step. `k` is how far it has come down: it lands from a little larger, as a hand presses it.
- **Type** is HTML over the canvas, fixed to the sheet with `S.attach()`, which also masks it with the paper's fibres so they show through the letters. It is multiplied like the ink, with a faint soft edge where it bled, and written in with `write()`: each line comes from the left behind a soft edge, one after another, and at `out` sinks back into the paper, the last line first.

## Shapes, line and light

- Every line is a brush stroke with a beginning, a middle and an end: heavy where the brush lands, thinner as it travels, pointed or dry where it lifts. A contour is drawn in a few pieces with gaps where the hand lifted, never as one closed outline.
- Strokes come in a few brushes (`BRUSH` in `kit/motifs.js`): `bold` for cliffs and near ridges (about 1.4 vmin), `line` for trunks, roofs and boats, `hair` for ripples, willows and petals, `needle` for pine needles, `cun` for the dry texture strokes on slopes, `axe` for broad shade dragged on its side, `leaf` for bamboo and orchid leaves that swell and thin in one stroke.
- Forms are built the painter's way: a near rock is a pale wash, a darker shade inside its edge on the side away from the light, a bold broken contour, angular cracks with shade dragged beside them, and moss dots on its top; a range is a wash darkest at the crest that fades to nothing at its foot, with a broken crest line and texture strokes only when it is near.
- Distance is tone and mist: three or four planes, each paler and softer than the one in front, with a band of mist between them. Nothing is blurred to show distance; only an exit blurs.
- There is no light source: no glow, no cast shadow, no highlight. A sun is a soft cinnabar disc behind the far range, a moon is paper left bare inside a pale wash of cloud.
- Leave space. A third to half of every frame is paper; the type lives in the empty sky or water and never needs a panel.

## People, places and things

- **People** are small and anonymous (`figure()`, the boatman in `boat()`): a traveller under a wide hat with a staff, a fisherman poling or sitting; never more than a twelfth of the frame high, never with a face.
- **Places** are mountains and water: ranges fading into mist (`peaks()`, `ridgeLine()`), near cliffs and promontories (`rock()`), granite spires in a sea of cloud (`spire()`), banks and level ground (`ground()`), footpaths (`trail()`), still water with a few ripples (`ripples()`), reeds at the edge (`reeds()`), a pavilion on a height (`pavilion()`), thatched huts (`hut()`), a humped footbridge (`bridge()`). Landmarks are generic, never a real place's.
- **Things** are those a painter of this kind returns to: pines (`pine()`), trees in leaf and bare trees (`leafTree()`, `bareTree()`), willows (`willow()`), bamboo (`bamboo()`, and `culm()` when a height must be exact), plum branches with cinnabar blossom (`plum()`), orchids (`orchid()`), boats (`boat()`), geese and cranes (`geese()`, `crane()`), the circle (`enso()`), the sun and the moon (`sun()`, `moon()`).
- A scene has one subject, one near thing in a corner or at a side, and room for the words.

## Type

- Yuji Syuku (bundled in `kit/fonts/`, SIL OFL 1.1): a roman written with a brush, its strokes swelling and ending in soft points, so the words look written in the same ink as the picture.
- `.title` at 9 vmin: titles, a place's name, the closing line. `.headline` at 6.2 vmin: a sentence or a caption. `.text` at 3.5 vmin: what a number means, details, step names. `.caps` in widely spaced capitals at 2.3 vmin: kickers and labels. `.figure` with tabular lining figures: the number, sized to fill its circle.
- Type is sumi, multiplied, with the paper's fibres showing through it; `*word*` is cinnabar. Never white type, never a box behind the words: they go where the sheet is empty.
- Three sizes in a frame at most, set ragged and left aligned, except where the words stand between two sides of a picture (the statement) or on a thing (a number in its circle, a value over its culm). A count is padded to its final width, so it does not move.

## Motion

- Painted, then still. The picture comes stroke by stroke in the first two to three seconds, far to near, washes before the strokes that sit on them: far ranges as one breath of wash, then the middle range, then the near cliff (wash, contour, cracks, moss), then its pines and buildings, then the things on the water. After that only what really moves moves: mist drifts across the ranges, a boat rocks and slides, willows sway, geese and cranes cross slowly, the sun sinks a little, and the camera drifts in by one or two per cent over the scene.
- The words are written after the picture has its main forms: the kicker, then the title or sentence, then the small line, then the seal comes down beside it.
- Exits take about two thirds of a second: each pass and the words fade and soften back into the paper, what moves first, then from near to far, the seal last. `out` is the second at which it starts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames (the caches depend only on how much is finished, and no canvas setting is left behind for the next frame). The paper and its fibres are fixed to the sheet; nothing shimmers.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a river valley painted in one sitting, far ranges fading into mist, a cliff at the side with two pines leaning out and a pavilion on its shoulder, a boat on the water, reeds, geese; the title written into the sky and the house seal beside the small line | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence between granite spires standing in a sea of cloud, pines on their tops, paler spires far off, two cranes crossing under the words | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number inside a circle brushed in one breath while it counts; what it means beside it (16:9) or under it, a pale range and a boat below, the seal when the count stops | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps as one walk, painted station by station: huts under trees, a footbridge, a slope of pines, a pavilion on a peak, a footpath linking them and a traveller on it; each step's words by a seal carved with its number (left to right in 16:9, up the scroll in 9:16) | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as culms of bamboo, each painted from the ground up as tall as its value, the figure above it and the label at its foot; one culm in dark ink with its figure in cinnabar | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place by a lake: far ranges, a low far shore with a humped bridge and small trees, a promontory with willows and a pavilion, boats; the name written into the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/outro.html` | The last leaf: a cinnabar sun going down behind the ranges, its light broken on the water, geese, a boat coming home past the reeds; the closing line and the house seal under it | `kicker`, `line`, `sign`, `out` |
| `blocks/splash.html` | Signature: from chaos to form. Wet blots spread on the sheet, and the brush finds a landscape in them (a ridge, gullies, moss, trees, a rock with pines, a hut); mist comes in over their feet, a boat waits, the caption is written beside it | `kicker`, `caption`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.7 s before the clip ends. Give the statement, number, chart and place 5–6 s, the title 6 s, the steps 6–7 s (the fourth station and its words are done at about 4 s), the outro and the splash 6–7 s (the splash's last strokes land at about 3.2 s). Copy a block into `scenes/` and change it freely: its pictures are examples of the medium, not a template. A new scene starts from its one subject, where its near thing stands and where the empty paper for the words is.

## Kit

| File | What it holds |
| --- | --- |
| `kit/sumi.js` | The medium: `sheet()` (`S.begin`, `S.pass`, `S.live`, `S.draw`, `S.cover`, `S.mist`, `S.seal`, `S.matrix`, `S.toScreen`, `S.boxToScreen`, `S.attach`; passes have `paint`, `within`, `add`, `end`), the marks `stroke`, `wash`, `dots`, `bloom`, and `INK`, `frame`, `spline`, `shape`, `E`, `ramp`, `lerp`, `clamp`, `sway`, `hash`, `seedOf`, `noise1`, `fbm1`, `lcg`, `hexRgb`, `rgba`, `TAU`; type `metrics`, `baselineIn`, `capTopIn`, `at`, `setLines`, `write` |
| `kit/motifs.js` | What the brush paints: `BRUSH`, `brush`; land and water `ridgeLine`, `yAt`, `peaks`, `rock`, `spire`, `ground`, `trail`, `ripples`, `reeds`, `mistBand`; trees and plants `pine`, `leafTree`, `bareTree`, `willow`, `bamboo`, `culm`, `plum`, `orchid`; people and things `boat`, `figure`, `pavilion`, `hut`, `bridge`, `geese`, `crane`; `enso`, `sun`, `moon` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The paper and the type's colours as tokens, Yuji Syuku, `.sheet`, `.type`, the type classes and the line masks `.ln`, `.li`, `.set`, `.word`, `.glue`, `.run` |
| `kit/fonts/` | Yuji Syuku, latin and latin-ext, with its licence |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed})`, read `S.F` for the format, make the passes and paint the still picture onto them with `pass.paint()` from far to near, and keep the paths of whatever stands in front for `S.cover()`. Every frame: `S.begin(time, {zoom})`, then `S.draw()` each pass from the back to the front with `S.cover()` and `S.mist()` between them, then a `S.live()` pass for what moves; then `S.attach()` the type layer, set it with `setLines()` and `at()`, write it with `write()`, and stamp the seal. Return the subject and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No colour but the one cinnabar: no blue water, no green pines, no tinted washes, no sepia. Colour in washes is watercolour, not this.
- No flat fill with a hard edge, no even line, no outline drawn round a wash, no gradient that no wash could make, no glow, shadow, highlight, gloss or lens effect.
- No full-frame CSS or SVG filter on the type or on the canvas (see the pitfalls): the bleed is painted, the type is masked.
- No recreation of a known painting: no lone fisherman in the middle of an empty river, no single monumental mountain filling the centre with a thread of waterfall down it, no galloping horses, no shrimps, no screen of pines in fog, no famous scroll's view, no real mountain or temple.
- No Chinese or Japanese characters, no imitation calligraphy, no seal with characters: the seals carve the house's own pictures and figures, and the words are in the film's language.
- No swordsmen, no martial-arts heroes, no dragons or tigers, no monks in poses: people are small travellers and fishermen without faces.
- No camera shake, no parallax between planes (it is one sheet), no particles, no flicker. Do not fill the sheet: a frame with no empty paper fails.

## Pitfalls actually hit

- A full-frame SVG filter on the type layer, meant to bleed the letters into the paper, made every captured frame show the type of the frame before. The bleed is now a faint soft edge and the paper's fibres as a mask; no filter goes on a full-frame HTML layer.
- Blurring every stroke for its bleed pushed a scene past the 20-second limit for a frame. The fringe is now the stroke's outline drawn twice with the fibre texture in the ink's colour, which costs almost nothing.
- A darker rim along both edges of every stroke turned the cliffs into contour maps, and fine noise on the edges made them scalloped. The rim went; the edges wander on two slow octaves.
- Cracks drawn as small pointed shapes hung off the cliff like vines; shade dragged as broad dry strokes beside each crack reads as rock. On narrow spires that shade spilled out past the outline like grey feathers until the rock's texture was kept inside it with `pass.within()`.
- The far ranges showed through the cliff in front of them; `S.cover()` lays paper back inside the cliff's outline before it is painted.
- A range's crest line ran on along its foot as a tail, and the texture strokes on its slopes were so many and short that they read as a comb. The crest line now stops where the ridge is less than an eighth of the range's height; the texture is fewer, longer strokes.
- Pines drawn as two pale lines with tick marks read as birches. A trunk is now a narrow wash darker on its shaded side, dry side-brush strokes up it, scale rings and two knots, with kinks instead of a smooth curve; a small, far pine's trunk is a single dark stroke.
- The pulp's mottle was made of round soft blobs and showed in big washes as polka dots. It is value noise at three scales now.
- A blot that thins towards its foot came out a third as dark as it should: the alpha left set by the mottle step multiplied into the fade. Canvas state on the shared scratch sheet is set before every use.
- A smoothing setting left on that scratch sheet by the mist made the same second render a level or two differently depending on what had been rendered before it. It is reset; rendering a second in two different orders now gives identical frames.
- The number measured its own width while its box still had the width set on the frame before and came out a fifth of the size it should have; the width is cleared before measuring.

## Lineage

Inspired by the Chinese Ink Wash style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
