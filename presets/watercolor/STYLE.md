# watercolor: art direction

A film painted in watercolour while you watch. Every picture is transparent pigment on a sheet of cold-pressed paper: washes laid wet that run into each other, dry with a hard edge and a darker rim, settle into the paper's grain where the pigment is heavy, and leave the white of the paper as the only light. The painter works the way watercolourists do, from the back to the front and from light to dark: a sky laid wet with clouds lifted out of it, ranges of hills one behind the other, water with its glints left bare, meadows, trees dabbed in three greens, a path and someone walking it; words are written into the picture with the brush. For nature and travel, places, seasons and gardens, history, and any explainer that wants a calm, handmade voice.

Beside the other painted and printed looks this one is the transparent one. Nothing is outlined and nothing is opaque: a shape is only a wash with an edge of its own, a dark is a second glaze over the first, and a light is paper the brush went round or a tissue lifted back.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a scan of a watercolour painting: every colour is transparent and lies in the paper's grain, the lightest thing in the frame is bare paper, every shape is a wash with an edge of its own (hard with a darker rim where it dried, soft where it ran into wet paper), the colour changes inside a wash where pigments ran together, and somewhere a pigment granulates. A frame fails if a shape has a drawn outline, if a fill is flat and even, if a gradient is not a wash, if a light colour sits on a darker one (watercolour cannot cover: lights are paper left bare or lifted), if type is set as clean text over the picture, or if anything is darker than indigo.

## Palette

The paper is a warm white and the film's `background`. Colours are pigments, not RGB: `PIG` in `kit/paint.js` holds what each one takes out of red, green and blue light and how much it granulates, `mix()` mixes them on the palette (absorbances add), and washes laid over each other glaze, so blue over yellow turns green. The page tokens in `kit/theme.css` give each pigment as it looks in a middle wash, for HTML only.

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f6f1e6` | The sheet: the ground of every frame and the only white. |
| `--indigo` | `#2f3a5c` | Words, the darkest accents in the shade of trees; the darkest value allowed. |
| `--ultramarine` | `#4a5bb0` | Skies, far ranges (with sienna or rose), figures. Granulates more than any other. |
| `--cerulean` | `#4f9ac4` | Skies and water, the cool half of fields of colour. |
| `--sap` | `#6a9a3c` | Leaves and meadows, mixed with gamboge for light and olive or indigo for shade. |
| `--ochre` | `#d8a64a` | Paths, ripe fields, walls, a warm ground. |
| `--sienna` | `#b8613a` | Roofs, earth, warmth dropped into distant hills. |
| `--rose` | `#d2507e` | Glows low in the sky, evenings, flowers, one third of a field of colour. |
| `--sepia` | `#5a4632` | The running hand: kickers, sources, labels, rules. |

Further pigments in `PIG`: crimson and vermilion for marked words, flowers and the bar that matters; violet for dusk and mountains; gamboge for sunlight and the light side of leaves; olive, viridian, payne and umber for shade, firs, windows and trunks. One warm accent per frame (crimson, vermilion or rose); everything else stays in the blues, greens and earths. Densities run from 0.2 (a tint behind words) through 1 (a middle wash) to 2.6 (words and figures).

## The medium, and how the kit makes it

A scene paints into three canvases at the output size, all holding absorbance and all added together: `dry` holds washes that have dried, `wet` those still wet, `gran` the part of each that granulates. One WebGL2 pass (`P.end()`) turns them into the sheet:

- The paper's tooth is computed in the shader and lit from the upper left, so the grain shows in the bare paper and more in the washes.
- Wet washes are blurred over three levels and their edges feathered by noise; as a wash dries it moves from `wet` to `dry` and its edge hardens.
- Granulating pigment settles into the hollows of the grain and clumps.
- The light is the paper's colour seen through all the absorbance (Beer-Lambert), so glazes darken and mix as they do on paper, and a frame can never get lighter than its paper.

A wash (`wash()`) is painted once into a sprite and laid every frame (`lay()`): the brush covers it from a side, from a point or round a centre with a ragged front, it stays wet for a while and then dries. Each wash carries its own rim (pigment the drying water carried to the outline, heavier along the lower edge), laid only as it dries; mottle (the pigment lying unevenly); charges (other pigments dropped in while wet, in an area of the wash); dry brush (the grain breaking the wash into specks); grades; soft edges (a wash run into wet paper keeps no rim); and reserves (paper the brush went round, broken by the grain for glints). `lift()` takes pigment back toward the paper with a tissue (clouds, the sun, the place a tree or a house will go); `bloom()` lets water creep back into a drying wash and leaves a lighter patch with a cauliflower edge; `margin()` stops the picture short of the sheet with a ragged edge, so a landscape sits on the page as a painting does.

## Shapes, edges and light

- Shapes come from the brush, not from geometry: edges wander (`rough()`), blots have lobes, strokes swell and taper (`strokePts()`), nothing is a clean circle or rectangle.
- Edges are lost and found: the sky's lower edge and every wash laid into wet paper are soft; washes laid on dry paper are hard with a rim. A frame needs both.
- Lights are kept, never painted: the sun, clouds and glints are lifted or reserved, daisies are paper with a yellow eye, a flower head gets its place lifted out of the grass before its colour goes on, so red never lies on green and turns to mud.
- Values go back to front: far things pale and cool (violet, blue), near things stronger and warmer; the darkest darks are dabs low in the trees and a few accents, never areas.
- Granulation where it belongs: skies, distant ranges and figures in ultramarine; earths in roofs and paths; never in dye colours (rose, crimson, gamboge).
- Landscapes are framed by the margin; diagrams and words sit on bare paper with one field of colour or one plant beside them.

## People, places and things

The world is a walk through painted country: valleys with a lake under ranges of hills, villages on a hill with a church in the middle, patchwork fields with hedges, rivers that wind toward the viewer, paths with someone walking them, meadows with wild flowers, round trees, poplars and firs, birds as two flicks of the brush, a sunset over water. People are small walkers in a crimson coat, painted in four dabs; they never show a face. Plants are painted as botanical studies (`kit/botany.js`): leaves in a light and a shaded half with the vein left as paper, sprigs, and flowers petal by petal. New things are washes built the same way: a light wash first, the shaded side glazed over it, a few darks last.

## Type

Fraunces (SIL Open Font License, in `kit/fonts/`), painted as washes by `letters()`, so every word has mottle and a rim: the 600 roman for titles, statements, names and figures; the 400 italic as the running hand for kickers, sources, labels, units and second names. Words are indigo and the marked word (`*word*`) crimson or the flower's colour; kickers, sources and chart labels are sepia; figures are ultramarine so they granulate, their units crimson. Sizes in vmin: the title 10 to 12, names and closing lines 7 to 10, statements about 7 to 8.5, figures up to 30, kickers, labels and notes 3.4 to 5, sources a little smaller. No handwriting face and no lettering drawn in ink: the brush writes with the book face.

## Motion

- The film paints itself: every scene starts on bare paper (or a wash just laid) and builds back to front, light to dark, big to small: sky, distance, middle ground, foreground, trees, flowers, words between them.
- A wash is laid in 0.3 to 1.2 s by its ragged front, stays wet for 0.5 to 3 s (soft and feathered) and dries: the edge hardens, the rim appears, the grain settles. Back-runs bloom one to three seconds after their wash was laid.
- Words are written left to right at about 30 letters a second (a line takes 0.35 to 1.6 s), a little wet, and dry with their rim; the marked word follows close behind its line.
- Living things after the painting: a walker goes along the path, the view travels along a panorama in the place block. Nothing pops, bounces, slides in or zooms.
- Ending (`out`): the picture washes back to paper in about a second.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title painted into the sky of a valley that paints itself: a sky with clouds lifted out and a back-run, far ranges in granulating blue, hills, a lake with glints and the far bank mirrored, meadows with wild flowers, trees, a path with a walker, a ragged margin of paper | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence over a field of three pale pigments run together wet in wet, drying with a rim and a back-run; sprigs of leaves grow in from a corner, a few drops flicked off the brush | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | A figure painted big in granulating ultramarine over a warm field, the unit in crimson in the running hand, a brushed rule, what it means and the source | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Two to four steps as a walk: a path laid across a meadow (down the sheet in tall and square frames), the stops pools of colour with their numbers, a walker going from one to the next, a crimson ring brushed round each stop as it is reached | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Bars laid from a brushed baseline upward, pooling at the foot, ultramarine with cerulean dropped in, the marked bar in vermilion; values painted over the bars, labels under them | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A panorama wider than the frame that the view travels along while it is painted: a village on its hill, patchwork fields, a river and a path with a walker; the name in the sky, the detail under it | `kicker`, `name`, `detail`, `panSeconds`, `out` |
| `blocks/flower.html` | Signature: a page from a field book. One flower painted wet in wet petal by petal (every other one first), its deeper colour dropped into each petal's heart, back-runs in two petals, the dark centre and stamens, the stem; beside it the name, a second name in the running hand and a note | `kicker`, `title`, `name`, `text`, `colour`, `out` |
| `blocks/outro.html` | Sundown at the end of the walk: a sky run from violet through rose to gamboge, the sun lifted to paper, hills in deepening violet, its path on the water, firs as silhouettes; the closing line in the sky, the sign-off under it; at `out` it washes out to paper | `kicker`, `line`, `sign`, `out` |

`values` and `labels` are lists separated by commas; `highlight` is the number of the bar to mark (1 for the first, 0 for the largest). `colour` is the flower's pigment: `vermilion` (a poppy), `crimson`, `rose`, `violet`, `ultramarine` or `gamboge`. `*word*` marks a word for the warm colour. Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from what a painter would put on a page for that moment (a view, a study of one thing, a map of a walk) and the order it would be painted in.

## Kit

| File | What it holds |
| --- | --- |
| `kit/paint.js` | The medium: `sheet` (layers, `begin`, `end`, `box`, `camera`), `PIG`, `mix`, `AMAX`; washes `wash`, `lay`, `lift`, `bloom`, `margin`; shapes `rough`, `blot`, `fillPts`, `strokePts`, `wave`, `fbm1`; time and chance `clamp`, `prog`, `ease`, `R`; lettering `FACE`, `measure`, `runs`, `plain`, `wrap`, `wrapEven`, `letters`; Studio `proxy` |
| `kit/land.js` | The walk: `sky`, `lake`, `ridge`, `hill`, `patches`, `field`, `tree` (round, poplar, fir, bush), `house`, `path`, `smooth`, `grass`, `flowers`, `birds`, `walker` |
| `kit/marks.js` | Marks for diagrams and words: `disc`, `ring`, `bar`, `rule`, `spatter`, `wetField` |
| `kit/botany.js` | Plants as studies: `leafShape`, `sprig`, `flower`, `stem` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `count` and more |
| `kit/theme.css` | Fraunces, the page tokens, the canvas `.sheet` and the transparent words `.words` |

A new scene: in `once()`, `const P = sheet(canvas, {width, height, seed})` and a layout per format from `P.F` (x as a share of the width, y of the height, sizes in vmin through `P.u`). Every frame: `P.begin()`, then paint in the order a painter would, each mark with its own `key` and its time, then `margin(P)` for a landscape, the words with `letters()`, and `P.end(time, {fade})`. Lay every text prop's element over its words with `proxy()` and return the main things as `{ actors: [...] }` through `P.box()`. A wash is cached by its key, its box and its colours: give two different shapes two keys. For a panorama call `P.camera(x, y)` before the land and `margin()` (which resets it) before the words.

## Beside its neighbours

`urban-sketch` draws a place on the spot in ink and adds a few washes, with handwritten notes; here there is no line at all, only washes, and the words are painted in a book face. `risograph` and `silkscreen-poster` print flat inks on paper (dots and grain, or opaque stepped bands); watercolour is transparent, its colours run and glaze, its edges are soft or rimmed. `faltwerk` builds its pictures from cut paper that stands up. Take `watercolor` when the film should feel calm, warm and made by hand, when it walks through landscapes, gardens and seasons, or when the subject is a plant, a place or a journey.

## Don't

- No outlines, ink lines or pencil under the colour; no handwriting font.
- No opaque or white paint: lights are paper, kept or lifted.
- No black, no grey made from black: the darkest mix is indigo with a little violet or sienna.
- No flat fills and no CSS or canvas gradients standing in for a wash.
- No more than one warm accent per frame; no saturated colour in the distance.
- No moving graphics on top of the painting: things appear by being painted, and only walkers and the view move.
- No real brand, logo, map or building copied, no famous painting re-created.

## Pitfalls

- Lifting with `destination-out` changed nothing: the layers hold absorbance as colour on an opaque ground and the paper pass never reads alpha. `lift()` multiplies the colour down instead.
- Clouds lifted out of the sky vanished while it was wet: blurring the wet layer at a sixteenth of the size wiped out small shapes. The wet mix uses the halves, quarters and eighths.
- The first paper looked like stucco: the tooth stood twice as high as it should and the washes darkened too much in its hollows. Half the relief and about half the pooling read as cold-pressed paper.
- A rim taken from the whole dry layer (the layer minus its blur) was too faint to see. Each wash now carries its own rim, laid only as it dries.
- Petals painted as overlapping fans made a pinwheel of dark wedges where two glazed over each other. Each petal is now cut by every petal painted before it, so they meet edge to edge.
- A petal's heart clipped with `fillPts()` filled the whole petal and its soft edge blurred into a red halo round the flower: build the clip path without filling it.
- Words laid fully wet blurred into smudges while they dried: `letters()` lays them at most half wet, small ones drier.
- Red flowers painted on the meadow glazed to brown: the grass is lifted where the heads go before their colour is laid.
- Trees painted as one blot each looked like flat stickers, and a nearer crown let the one behind show through: a crown is now three washes of dabs (light, shade on the lower right, darks low in it), and its place is lifted out of what lies behind before they go on.
- Houses on the hill were see-through, the green glazing their walls: a house lifts its own outline first, as a painter works round it.
- In tall frames the flower's stem ran down through the words under it: in tall and square frames it now stops above them and fades out (`stem()` with `fade`).
- A wash cached only by name kept its old shape when a prop moved it: the cache key holds the box and the colours, and paths add their points.
- The panorama's sky stopped at the frame's width: `sky()` takes `x1` for a sheet wider than the frame.
- `*Tag*.` wrapped as two words, painting a space before the full stop: `wrap()` keeps a mark inside its word.
- A church spire grew into the detail line under the place name: the village sits lower and the words higher in the place block.

## Lineage

Inspired by the Watercolor Brush style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
