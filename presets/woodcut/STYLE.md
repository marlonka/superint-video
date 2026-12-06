# woodcut: art direction

A relief print, cut while you watch. Every picture starts as a plank inked solid black; the carver takes the light out of it with a V-tool for lines, a gouge for broad clearings and a knife for edges, and whatever wood is left standing prints. The sheet is warm laid paper, the key block is a deep brown-black that shows the plank's grain, the roller's bands and the paper's tooth where the ink runs thin, and one or two colour blocks (a vermilion red and an ochre) are printed under it, each a hair off register so a sliver of paper shows along their edges. Tone exists only as cuts: wide, close cuts make a light passage, thin far ones a dark one, and a mass with no cuts is solid black. Pictures are carved motifs with one light: a river at sundown with a ferryman, a village under a high sun with its church and red roofs, a night in a roundel, a burst of rays round a number. Words are part of the block: cut white into the black with a margin of wood left round each letter, or left standing as black letters on cleared ground, the marked word printed from the red block. For folk tales, craft brands, book trailers, history and anything made by hand.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of one impression from a carved plank, or of the plank itself on the bench: only paper, black ink and at most two flat colours; every light passage made of cuts with tapered, slightly torn ends; the cuts running along the form (round a sun, along a slope, across water, down a wall); the black solid where nothing is cut, with grain and a little starvation in it; colour in flat shapes, each a little off register; the letters cut, never set on top. The picture has one light, and its focus has the widest cuts and the hardest edges. A frame fails if anything is grey, a gradient, a soft shadow or a vector fill, if cuts are all one width and one direction, if a dark shape sits on a dark ground without a white line cut between them, if colour lies over black, if a figure is too small to read as a silhouette, or if the smallest words cannot be read at 1080p.

## Beside its neighbours

`ukiyoe` prints with a fine, even keyblock line and many transparent water colours brushed onto separate blocks, the paper glowing through them; here one heavy black block carries the picture and its light is carved out of the dark, with no more than two opaque colours under it. `risograph` is halftone dots and translucent spot inks that overprint into new colours; here there are no dots and no gradients, only cut wood. `silkscreen-poster` lays six flat inks through a screen in clean stepped bands, with no line at all; here the line is the whole language, and every edge shows the tool. Take `woodcut` for stories, crafts and old things told with weight; take `ukiyoe` for calm places and seasons, `silkscreen-poster` for bright posters of places and events, `risograph` for light everyday explainers.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#efe6d1` | Warm laid paper: the film's background, everything cut away, white type |
| `--ink` | `#16110e` | The key block's brown-black: the wood left standing, black type |
| `--red` | `#c8402b` | The first colour block (vermilion): suns, roofs, the marked word, the marked column |
| `--ochre` | `#dca33f` | The second colour block: glow, glitter, corn, thatch, lamplit windows, the moon |
| `--wood` | `#d6b88c` | Bare limewood: the plank's face in the signature block |
| `--accent` | `var(--red)` | The marked word |
| `--font` | Vollkorn | Every word, cut or standing |

`INK` in `kit/woodcut.js` holds the same inks plus `moss` (`#6e8a4c`) and `slate` (`#3f6b82`) for a film that wants a green or a blue block instead of the ochre: pass `inks: {c2: INK.moss}` to `pull`. Never more than two colour blocks in a picture, never a colour mixed in between: a colour is a shape cut out of the key block and printed from its own block. The signature block also uses the bench (`#3b2c21`), the brayer and the baren; nothing else is drawn in colours outside the palette.

## The medium, and how the kit makes it

- **The press.** `press(canvas, {width, height, u})` (WebGL2) holds three 2D layers the size of the frame: the key block's mask (black = wood standing, white = cut away) and two colour blocks (their alpha is the colour's density). Every frame the scene draws the block onto them and `P.render()` prints it: laid paper with chain lines, cloud and tooth; each colour block with its own plank grain, mottle and starved patches, offset by `reg` so it misses its cut by a little; then the key block, its edge torn by noise, its ink full of the plank's growth rings and knots (the grain runs upright), the roller's bands and the tooth showing through where the ink is thin, a dense rim and a faint squash halo along every edge, and under a raking light the bite: the cuts sit higher than the inked ground. The ink's texture changes with each impression, twelve times a second (`impression(time)`); the cuts themselves never move.
- **The block's face.** `mode: 'block'` shows the plank instead of the print: mirror-wise, the standing wood darkened by the carver's stain or, left of the brayer (`inkX`), glossy with fresh ink, the cuts in pale limewood with lit and shaded walls, the bench round it (`tableBox`). A sheet can be laid on it from the top (`sheet`, `sheetBox`), rubbed so the image ghosts through (`ghost`, `rubX`) and turned over to show the print (`turn`).
- **Cuts.** `kit/gouge.js` makes a cut from a centre line, a width along it and a tool: `v` (the V-tool: blunt entry, long pointed exit), `u` (the gouge: round at both ends), `k` (the knife: a fine, even sliver) and `stab` (a short dig). Each cut can be carved live from `t0` over `dur`, its tip running along the line; the wood tears a little differently on each side. `hatch()` lays cuts along the streamlines of a direction field, evenly apart, their width following a tone (light = wide); `scoops()` clears ground with overlapping gouge strokes; `Region` is a distance field for any shape.
- **The block.** `Block` in `kit/woodcut.js` keeps the carving as operations in order, each timed: `ink` (wood standing), `open` (cut away at once), `hatch`, `clear` (gouge scoops, then the last islands go in a ragged sweep behind them, and a few ridges stay near the wood that stands round the clearing), `halo` (a white line cut round a shape), `outline`, `lines` (single cuts, or kept lines of wood with `keep`), `stabs`, `plate` (a shape on a colour block), `clip`, `draw`. `print(P, t)` draws it as it is at `t`, clipped to the plank's edge. `B.avoid` lists boxes no ridge may touch (set it to the type's boxes).
- **Motifs.** `kit/motifs.js` builds the pictures: `sky` (lines ringing a sun and flowing round it like water round a stone), `sun`, `ridge` (hills cut along their crest), `river`, `waterLines` and `water`, `bank`, `tufts`, `reeds`, `tree`, `pine`, `grass`, `field` (furrows to a vanishing point), `house`, `cottage` (whitewashed, its roof printed red or ochre), `church`, `path`, `ribbon` (a banderole for a name), `roundel` (a small picture in a disc, by day or by night); and, drawn every frame, `boat`, `birds`, `smoke`.
- **Type.** `setType()` fits a text to a box (balancing its lines) and lays it out; `printType()` cuts it into the block (`cut`: white letters with a margin of wood) or leaves it standing (`ink`: black letters on cleared ground), the marked word cut away and printed from a colour block from `emAt`; `ghost()` puts the transparent HTML stand-in on the printed words so Studio can select them.
- **The exit.** `pull(P, B, time, {out})` prints the frame; with `out` a roller floods the plank with ink from the left in the last 0.75 s, so the next block starts, like this one did, from a solid black plank.

## Shapes, cuts and light

- Think in black first. The plank starts black, and every white is a decision: plan which masses stay solid (near banks, tree crowns, hills in shadow), which are cut to a middle tone and which are cleared.
- Cuts follow the form: rings round a sun, then long lines that bend round it; along the crest of a hill and flattening lower down; horizontal across water, closer far off and wider near; along a road; down a wall; across a column from its lit side. Never one direction for a whole picture.
- Width is tone. Near the light, cuts swell until they nearly merge; in shadow they thin to hairlines and stop. Cut ends taper; a V-tool line is widest just after it enters.
- Part a dark shape from a dark ground with a white line cut round it (`halo`): a tree on dark hills, a boat on dark water, letters in a dark sky. Shapes against light ground are simply left standing.
- Clearings are honest gouge work: a few ridges and chips stay near the edges of a cleared area, never in its middle and never touching a letter.
- One light per picture, and it is cut, not drawn: the sun's disc is a hole printed red or ochre, the glow round it is wider cuts, the lit side of a tree has flecks of light cut along its leaves.
- Colour is flat and printed under the key: in shapes the carver cut away (sun, roofs, the marked word), or under fine cuts so the cuts print in colour (glow, glitter, a field of corn).

## People, places and things

- Places are carved motifs with depth: a far ridge cut finely, a middle ground (a river, a village, fields), a near edge left dark (a bank with tufts and reeds, a knoll with a broad tree). Rivers with glitter under a low sun, villages of whitewashed cottages with red and ochre roofs round a church tower, poplars on a crest, furrowed fields running to the village, nights with a crescent moon and stars stabbed into the black.
- People are silhouettes in a few shapes, big enough to read: a ferryman poling, never with a face. Animals are birds in two strokes, flapping twelve times a second.
- Things are carved from life as bold silhouettes: a boat, a cottage, a tree, tools of the trade (the brayer, the baren, curls of wood at the gouge). Build a new thing as an inked shape, its lit side cut, a white line round it where it meets dark.
- Figures of a topic become wood: a count is cut out of a burst of rays; values are columns of wood left standing on a carved baseline, the marked one cut away and printed red; steps are black roundels with their numerals printed red, joined by carved arrows; a stage of a process is a stage of cutting and printing.

## Type

- Vollkorn (bundled, OFL; 700 and 900, its lining figures the default in the bundled cut) is the only face. Cut and standing words follow the film's font when the user picks another one in Studio.
- Words are cut into the block, never laid on it. `cut`: white letters in black, a margin of wood (about 0.11 of the size) left round them so cuts never run into them. `ink`: black letters standing in cleared ground. The marked word (`*word*`) is cut away and printed from the red block, off register like every colour.
- Sizes in vmin: titles 11.5–13, the proof's words 13–15, statements up to 8, the closing line 6.6–8.6, captions 6–6.4, place names 6.4–6.6, figures up to 29–34; kickers, sources, details and labels 3–3.6, never under 2.4.
- Small words stand on quiet ground: cleared paper, a band of solid black, or a panel of wood left behind them over a busy sky. Keep 5 vmin clear at the edges of the plank.

## Motion

- A picture is carved while you watch: the lights first (the sky round the sun), then the hills, the water, the near masses; each pass with a ragged front, cuts running at the tool's speed. Clearings sweep in one direction with the islands going behind them.
- Words are cut after the picture is under way, line by line from the left in 0.5 s each; standing words come out of the ground as the gouge clears it.
- The colour blocks print when their shapes are cut: the sun with the first cuts, the marked word a beat after its letters.
- The camera barely moves: a push of 2–3 % over a scene; the signature block draws back to show the bench and closes in on the finished print. No shakes, no cuts inside a scene.
- Things live without changing the cuts: the ferryman's boat drifts and rocks, birds flap, the brayer rolls, the baren rubs. The ink's texture steps twelve times a second.
- The exit is the roller: `out` floods the plank with ink from the left in 0.75 s; the next block is carved out of the black again.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a river at sundown carved out of the black (a sun on the ridge ringed by the sky, ochre glow, glitter down the river, a ferryman, poplars, a broad tree on a knoll), the title cut white into the sky | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence standing in black letters on ground the gouge clears from the left, inside a border of wood with a row of nicks; beside or above it a roundel with a sun over hills | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | A count cut out of the black inside a burst of V-tool rays, the figures printed red off register, the unit, the line above and the words under it cut white | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps on cleared ground: black roundels whose numerals are printed red as the gouge reaches them, carved arrows between, the steps in black letters | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Values as columns of wood left standing on a carved baseline, cut across their lit side, the marked one cut away and printed red | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as a village print: a high sun, the village on its hill, a road between furrowed fields, one of them corn; the name on a banderole in the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/proof.html` | Signature: a proof pulled while you watch, seen on the bench: the words carved mirror-wise into the stained plank with curls of wood at the gouge, inked with the brayer, a sheet laid and rubbed with the baren till the image ghosts through, turned over, then the marked word printed red from the colour block; the five stages named under the plank | `kicker`, `word`, `note`, `stage1`–`stage5`, `out` |
| `blocks/outro.html` | The end: the ground cleared outward from a night roundel (crescent moon, stars, hills, a lit window), the closing line in black letters, the marked words red | `kicker`, `line`, `sign`, `out` |

A picture needs about 2 s to be carved and 0.5–1 s to be lettered; give a block 6–7 s (the proof 9 s: it takes 8.2 s to the red impression). Set `out` to the clip's end minus 0.75 s for the roller, or 0 to hold to the cut. Copy a block into `scenes/` and change it freely: a new picture starts as a plan of black, cut and cleared masses with one light.

## Kit

| File | What it holds |
| --- | --- |
| `kit/press.js` | `press()`: the three layers and the WebGL2 print (paper, colour blocks off register, the key block's ink, grain, squash and bite), the block's face mode with stain, brayer ink, bench, sheet, ghost and turn, and the exit roller |
| `kit/gouge.js` | Cuts and tools: `mkCut`, `spline`, `cutPath`, `progOf`, `drawCuts`, `chip`, `xform`, `Region`, the direction fields (`dirAngle`, `dirRadial`, `dirRing`, `dirContour`, `dirSwell`), `hatch`, `scoops`, `rng`, `vn`, `clamp`, `lerp`, `smooth(a, b, x)` |
| `kit/woodcut.js` | `INK`, easings and `ramp`, `frame`, `camera`, shapes (`Shape`, `poly`, `ellipse`, `rect`, `wobbly`, `ridgeLine`), `Block`, `plank`, `border`, `borderRule`, type (`setType`, `printType`, `ghost`, `typeActor`, `typeBox`, `avoidOf`, `FACE`), `pull`, `memo`, `fmt` |
| `kit/motifs.js` | Builders (`sky`, `sun`, `ridge`, `river`, `water`, `waterLines`, `bank`, `tufts`, `reeds`, `tree`, `pine`, `grass`, `field`, `house`, `cottage`, `church`, `path`, `ribbon`/`ribbonOf`, `roundel`) and movers (`boat`, `birds`, `smoke`), `yAt`, `xAt`, `nearest` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup` and the shared motion helpers (`ease`, `count`, `fitText`, …) |
| `kit/theme.css` | Tokens, Vollkorn, `.canvas`, `.ghost` stand-ins |
| `kit/fonts/` | Vollkorn 700 and 900 (latin, latin-ext, lining figures by default) and its OFL |

A new scene: `const layout = once(ctx => { const F = frame(W, H); const P = press(canvas, {width, height, u: F.u}); const B = new Block(F); plank(B, F.blk); …sky, ridge, tree…; return {P, B}; })`; every frame `pull(P, B, time, {cam, out, extra: (g, t) => { …movers…; printType(P, T, t, {mode: 'cut'}); }})`, then place the HTML stand-ins with `ghost()` and return `{ actors }`.

## Don't

- No grey, no gradient, no soft shadow, no anti-aliased vector shape: tone is cut width and spacing, and everything is black, paper or a flat colour.
- No outline drawn round shapes with a pen: a dark shape is parted from a dark ground by a white line cut, a light shape needs nothing.
- No more than two colour blocks, no colour over black, no colour under small words.
- No cuts that all run one way, no hatching that ignores the form, no ridges or chips touching a letter.
- No tiny figures: a person, boat or animal is a bold silhouette or it is left out.
- No type laid over the picture: words are cut into the block or stand on cleared ground. No weight under 700.
- No boiling: the cuts never move once made; only the ink's texture changes between impressions.
- No recreation of a known woodcut or of a master's motif: no armoured rhinoceros, no great wave, no apocalyptic horsemen, no famous self-portrait or saint in his study, no copy of a known print. No real brand, logo, character or building.

## Pitfalls

- The black first read as scanlines: the fibre of the plank was fine and horizontal. The grain runs upright, coarse, with growth rings and knots, and it is faint.
- A sky that blended rings with level lines made chevrons where the two met. Outside the rings the lines follow the flow round a cylinder, so they bend smoothly over the light.
- The river read as a road with bright kerbs. Water is horizontal cuts in perspective, broken, with a glitter column under the sun and no bright banks.
- The ochre block showed inside the cut letters of the title. Cut letters erase the other colour block under them.
- A tree's outline cut round every lobe of its crown looked like a spirograph, and the crown ran off the plank. Trees take a single white line round the whole silhouette, and every operation is clipped to the plank's edge.
- A boat on dark water and a tree on dark hills vanished. Both get a white halo; the boat's comes in only after the water round it is cut.
- Leaf flecks cut in every direction looked like fireworks. Flecks are short parallel cuts at one angle, on the lit side.
- The gouge's clearing left a field of star-shaped islands that then vanished in one frame. Scoops are long and overlap; the last islands go in a ragged sweep behind them.
- Ridges left by the clearing looked like rain and crossed the letters. They come in small groups near the wood standing round the clearing, and `B.avoid` keeps them off the type.
- The nicks along the border never showed: a cut with only two points has no width at either end. Short straight cuts get points along them.
- The exit flood also covered the paper margin, and the red block glowed through it. The roller floods only the plank and erases the colour blocks under it.
- The number's rays ran through its small lines. The wood behind them is left standing.
- Black-roofed cottages disappeared against the dark hill. Every roof is printed red or ochre over whitewashed walls.
- Small lines over the cut sky were hard to read. A panel of wood is left standing behind them.
- `smooth()` in `kit/gouge.js` is a smoothstep with edges (`smooth(0, 1, k)`); called with one argument it returned NaN and a banderole never appeared.
- The brayer's handle, drawn level, read as an underline under a word. It runs off diagonally to the lower right.

## Lineage

Inspired by the Woodcut style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. `kit/gouge.js` adapts its MIT code for knife cuts and streamline hatching, and `kit/press.js` follows its print pass and adapts its noise helpers.
