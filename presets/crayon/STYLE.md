# crayon: art direction

A film drawn in wax crayon on drawing paper, page by page, like a picture book made at the kitchen table by a child with a good eye. Every shape is gone round in dark crayon and coloured in with strokes back and forth, a little over the line, and wherever the hand pressed lightly the paper's tooth shows through as white specks between the wax. The colours are the bright, honest colours of a box of crayons: red, orange, yellow, two greens, sky blue, a deep blue, violet, pink and brown. Titles, figures and the closing line are fat bubble letters, each letter outlined and coloured in its own colour; smaller words are coloured in letter by letter in the same wax. Things that move are cut out of paper and move over the page with a white margin and a soft shadow: a hedgehog walks in, a sailing boat drifts. At night a blue watercolour is brushed over the drawing and the wax resists it, so the moon, the stars and the words shine through. In the depth mode the landscapes stand one behind the other like the flats of a toy theatre, each cut out along its hills, and the camera flies through them. The pictures are the world of a picture book: meadows and rolling hills, trees with apples, firs, flowers, a sun with rays, clouds, a rainbow, moon and stars, a lake under snowy peaks, paths, signposts and fences, and one small animal that comes back from page to page. For picture books, kids' learning, bedtime stories and any film that should feel warm, simple and made by hand.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page coloured in with wax crayons and photographed flat: warm drawing paper with a visible tooth, every coloured area made of strokes you can follow, their direction changing from area to area, the paper showing through in fine specks where the pressure was light and nearly closed where it was heavy. Every shape has a dark crayon outline that wobbles a little and overshoots where it meets itself, and its colour goes a little over the line here and there. Big areas (the sky, a meadow) are coloured in arm-length strokes whose ends do not line up, a little lighter toward the horizon. Cut-out pieces have a narrow white paper margin and a soft shadow on the page under them. Words are wax too: bubble letters with open counters, an `e` that reads as an `e`, outlined in dark crayon and coloured in, or heavy rounded letters coloured in letter by letter; small kickers in blue capitals (yellow at night). Everything is legible across a room at 1080p, umlauts included. A frame fails if any area is a flat digital fill or a smooth gradient, if strokes are all parallel and even like a screen, if a shape has no outline, if a colour from under a shape shows through it (a hill's line through a tree, the meadow through the lake), if letters run into each other or close up, if type is a plain font laid on top, or if the picture copies a known book, character or illustration.

## Beside its neighbours

`tablet-sketch` is drawn digitally with a stylus: a blue construction sketch, clean pressure-brush ink and flat fills that drop in just off the line, soft shadows and highlights; here there is no layer and no undo, the colour is wax on a real tooth, and the fills are strokes a child made. `whiteboard` writes with dry-erase markers on a glossy white board, a teacher's diagrams and worked problems, sticky notes and an eraser; here the paper is warm and matte, everything is coloured in, and the subject is a story rather than a lesson on a board. `colored-pencil` lays fine hatching with sharp pencils in many layers, delicate and naturalistic; here the crayon is blunt and waxy, the colours are few and bright, the shapes are simple and the letters are bubbles, as in a book for small children. Take `crayon` for picture books, children's learning and bedtime; `tablet-sketch` for polished explainers; `whiteboard` for step-by-step lessons; `colored-pencil` for nature, botany and gentle realism.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f6efe0` | Warm drawing paper: the film's background, the specks between the strokes, the margins of cut-outs |
| `--line` | `#2b2832` | The dark crayon every shape is gone round with, and the words of captions |
| `--red` | `#e0412e` | Apples, the flag, the marked word in captions and labels, the ring round a marked bar |
| `--orange` | `#f28a26` | The sun's rays, crops, a crayon in the box |
| `--yellow` | `#f6c62e` | The sun, the moon, stars, the marked word at night |
| `--green` | `#4aa547` | Meadows, crowns, firs (with lime `#a3cd48`, olive `#86b23a` and teal `#2a9d94` in `CRAYON`) |
| `--sky` | `#58ace4` | The sky, water |
| `--blue` | `#2e62b6` | Kickers, far hills, a mountain, the marked word in bubble titles |
| `--navy` | `#233073` | The night wash brushed over the page |
| `--violet` | `#8156b4` | Mountains, flowers, a band of the rainbow |
| `--pink` | `#ee7ca6` | Flowers, a cheek, bubble letters |
| `--brown` | `#87532e` | Trunks, the hedgehog's spines, paths' edges, posts and wrappers' bands (with tan `#c99a60` for sand and the table) |
| `--accent` | `var(--red)` | The marked word |
| `--font` | Nunito | Every word: bubble letters, captions, labels, kickers |

`CRAYON` in `kit/crayon.js` holds the same colours for the canvas, plus lime, teal, peach, olive, tan, grey and a creamy white wax. Bubble titles take the whole box, one colour per letter in a fixed order, and the marked word takes its own colours (`em`). A page uses the box and nothing else, one sky blue and two or three greens for the land; the night page is navy, yellow, white and two dark greens.

## The medium, and how the kit makes it

- **The page.** `paper(canvas, {width, height, u})` in `kit/paper.js` gives 2D canvases and one WebGL2 pass. `P.wax` takes the crayon: colour with alpha as pressure. The shader lays it on the paper's tooth, a fine relief of hills and pits fixed to the sheet: wax catches on the hills first, so light strokes break up into specks and pressure, or strokes laid over each other, fill the pits until the colour is solid; the wax has a faint sheen and varies a little within a stroke. `P.useWash()` gives a sheet for watercolour under the wax: it pools at its edges, darkens where it dries, and the wax sheds it. `P.cut(i, T, alpha)` gives up to three cut-out sheets, each with its own transform: the shader cuts them round their drawing with a white margin, gives the cut edge a hair of shade, casts a soft shadow on what lies under them, and gives each its own paper, so its tooth moves and grows with it. `P.render(look)` makes the frame, with the film's grain stepping twelve times a second, a soft falloff toward the corners, and at the exit the page turned from its lower right corner to a fresh sheet.
- **The hand.** `kit/crayon.js` builds strokes as geometry, once per layout. A stroke (`mkStroke`) is a line with a hand's wobble, a half-width and a pressure, drawn as three passes of the crayon's tip so the wax builds up where strokes cross. `colour(rings)` colours a shape in with zigzag strokes back and forth at a slant, each pass a little curved and now and then over the line; `colourArea()` colours big areas in arm-length strokes, each with its own slant, their ends staggered row to row; `outline(ring)` goes round a shape in one or two strokes that overshoot where they meet; `line(points)` is one stroke. `knock(rings)` keeps the place of a shape free of what was coloured under it, as a child colours the hill round the tree.
- **The order.** `Sheet` keeps strokes in drawing order: `add(name, strokes)` stacks a group (later groups lie on top), `when(name, t0, t1, {order, conc})` gives every stroke its moment (in the order added, by x or y, a few at once), and `paint(g, t)` draws everything drawn by `t`, a stroke being drawn growing from its start. Scenery is timed before 0 so the first frame is a finished page; what the viewer should see being made is timed in the clip.
- **Making a frame.** `print(P, layers, time, {cam, out, wash, cuts, extra})` draws the layers' sheets under the camera, the wash (`brushRows` and `drawWash` lay a watercolour in rows), the cut-outs (`{T, sheet | draw, alpha}`), then `extra(P, t)` for type written live, and renders the page.
- **Motifs.** `kit/motifs.js` builds the picture book from geometry and a seed: `shape` (a shape gone round and coloured in), `sun`, `cloud`, `hill`, `tree` (trunk, bumpy crown, apples), `fir`, `flower`, `star`, `starRing`, `twinkle`, `crescent`, `rainbow`, `path`, `hedgehog` (awake or asleep, either way round), `crayonStick` (a wax crayon with its wrapper and worn point), `mountain`, `grass`, `land`, `apple`, and the helpers `skyline` and `along`.
- **Type.** `setText()` fits a text to a box in rows (Nunito, or the film's font when one is chosen); `heading()` sets a kicker in spaced capitals over a title; `crayonType(T)` traces every letter, outlines it in its colour and colours it in; `bubble(T)` fattens each letter, keeps its counters and openings clear, tilts and lifts the letters by turns, outlines them in dark crayon and colours each in the next colour of the box (`halo` returns the shape to colour the sky round); `textHole(T, pad)` gives the outline of a text grown by `pad`, for colouring round it; `writeText()` writes a kicker letter by letter; `ghost()` places the transparent HTML stand-ins for Studio and `typeActor()` gives the actor box.

## Shapes, line and light

- Every shape is outlined in `--line` (water in a darker blue) and coloured in; nothing is a filled vector. Outlines wobble a little, overshoot where they close and stay about 0.25 vmin wide; fills go up to the line and a little over it in places.
- Fill strokes run at a slant that changes from shape to shape: a sky nearly level, a hill along its slope, a trunk up and down, a petal outward. Big areas never show seams: their strokes are arm-length, overlapping, their ends staggered.
- Pressure is the only light: the sky lighter toward the horizon, hills and meadows lighter than the things on them, small things (apples, petals, letters) pressed hard and nearly solid. There are no cast shadows inside the drawing except a scribbled shadow under a crayon on the table; cut-outs cast the paper's own soft shadow.
- Things in front are coloured round, not over: the sky stops at the hills, the meadow at the lake and the path, the hill at the tree. A shape's colour never shows a line from underneath.
- The world is seen flat and frontal, as a child draws it: a horizon, hills behind hills, things standing on their ground line, a path narrowing as it goes up the page, the sun in a corner with its rays.

## People, places and things

The countryside of a picture book: rolling hills, meadows with grass and flowers, round trees with red apples, firs, bushes, a sandy path, a fence, a striped field, a pond with reeds, a lake with a sailing boat under snow-capped mountains, a rainbow over the hills, the sun with its rays, clouds, and at night a crescent moon, stars and twinkles. One small animal can come back from page to page as the film's companion: the default is a hedgehog drawn from simple geometry, cut out of paper when it moves. People, if a brief needs them, are drawn as a child draws them: round heads, dot eyes, a smile, simple clothes in two colours, never a known character. Charts are crayons standing on a table, steps are stones on a path, places are pages of an atlas. Nothing copies a known book, character, logo or illustration; every motif is built from its geometry and its seed, so no two trees or hills are alike.

## Type

- Nunito from the tool's font library (SIL OFL), weights 800 and 900, for every word; nothing is bundled.
- Bubble letters (`bubble`, weight 800, tracking about 0.05 em) for titles (10–18 vmin), the place's name, a number's figure (26–34 vmin) and the closing line. Each letter has its own colour from the box; the marked word (`*word*`) takes the colours given as `em`. The sky is coloured round the letters with a small halo.
- Crayon type (`crayonType`, weight 900) for statements (6–8 vmin), captions (4–7 vmin), step texts, labels and signposts (3–6 vmin): every letter outlined and coloured in, `--line` with the marked word in red, or white wax with the marked word in yellow at night.
- Kickers in spaced blue capitals (2.6–3.6 vmin), written letter by letter; nothing smaller than 2.4 vmin.
- Umlauts and ß come with the font; German numbers go through `fmt()`.

## Motion

- A page is already drawn when its clip starts: scenery is timed before 0 so the first frame reads as a finished picture, and what matters is drawn while the viewer watches: titles are outlined, then coloured in letter by letter (about 2 s), a figure digit by digit, the rainbow band by band, a trail dash by dash, a signpost's words as it comes near.
- Cut-outs move as paper would be moved by a hand: the hedgehog walks in with small hops and stops, a boat drifts and bobs on the water, the depth mode's flats glide past. Nothing in the drawing itself moves except by being drawn.
- At night the wash is brushed over the page in rows, wet, from the top down, and the wax comes out of it; twinkles are added when it has dried.
- The depth mode flies forward through up to six flats: each stop holds about `pace` seconds, the glide between stops takes about 60 % of it, eased; the near flat sweeps under the camera and fades, a new one rises at the back.
- The exit: with `out` set, the page is turned from its lower right corner and a fresh sheet lies under it (1.1 s). With `out` 0 the picture holds to the cut.
- The film's grain steps twelve times a second; the paper's tooth is fixed to the page (and to each cut-out). No CSS animation, no randomness at render time, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a sunny page with hills, a meadow, a path, firs and an apple tree; the title in bubble letters with the sky coloured round it, coloured in letter by letter; the sun gets its rays and a hedgehog cut out of paper walks in | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence at bedtime: moon, stars and a sleeping hedgehog drawn lightly, the sentence in white wax; a navy wash is brushed over and the wax shines through, then twinkles and snores | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure in huge bubble digits with the unit in red crayon beside it and its meaning under it; a meadow, a tree and the hedgehog looking up; up to 12 the tree grows one apple per unit | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as stones on a winding path, each numbered in bubble digits with its text written beside it; the hedgehog walks the path and stops at each stone | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as wax crayons standing on a wooden table, each as tall as its value, the figure over it and the name under it; the marked one ringed in red with a star | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as an atlas page: snowy mountains, a lake with a drifting paper boat, firs, a meadow; a dotted trail drawn to a red flag on the near hill; the name in bubble letters, a detail in crayon | `kicker`, `name`, `detail`, `out` |
| `blocks/flight.html` | Signature, the depth mode: crayon landscapes cut out like toy-theatre flats (a striped field, a meadow with a path and the hedgehog, a forest edge, an orchard behind a fence, a pond with reeds) and the camera flying through them; the title stands in the first, a signpost in each of the next tells a stage | `kicker`, `title`, `stage1`–`stage3`, `pace`, `out` |
| `blocks/outro.html` | The last page: a rainbow coloured band by band between two hills with a cloud at each foot, the closing line in bubble letters, the thanks in crayon, the hedgehog comes to look; the page is turned at the exit | `kicker`, `line`, `sign`, `out` |

Give a block 6–7 s; the signature needs 1.7 s plus `pace` per stage and a second to read the last sign (with three stages and the default 3.4 s, 13–14 s). Set `out` to the moment the page should turn, the clip's end or a little before it. Copy a block into `scenes/` and change it freely: build the page once in `once()`, add groups to a `Sheet` in the order they lie, give each a window with `when`, and make the frame with `print`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/paper.js` | `paper()`: the page, one WebGL2 pass for tooth and wax, the wash and its resist, three cut-outs with margins and shadows, grain, vignette and the page turn |
| `kit/crayon.js` | `CRAYON`, `PAPER`, easings `E` and `ramp`, `frame`, `camera`, `toScreen`, geometry (`curveOf`, `ellipse`, `blob`, `resample`, `bbox`, `inside`), seeded noise (`rng`, `vn`), strokes (`mkStroke`, `drawStroke`, `line`, `colour`, `colourArea`, `outline`, `knock`), `Sheet`, type (`setText`, `moveText`, `heading`, `writeText`, `crayonType`, `bubble`, `textHole`, `letters`, `ghost`, `typeActor`, `FACE`), the wash (`washStroke`, `brushRows`, `drawWash`), `print`, `memo`, `fmt` |
| `kit/motifs.js` | The picture book: `shape`, `sun`, `cloud`, `hill`, `tree`, `fir`, `flower`, `star`, `starRing`, `twinkle`, `crescent`, `rainbow`, `path`, `hedgehog`, `crayonStick`, `mountain`, `grass`, `land`, `apple`, `skyline`, `along` |
| `kit/kit.js` | Scene helpers: `fontsReady` (Nunito 800 and 900), `once`, `markup` and the shared motion helpers |
| `kit/theme.css` | Tokens, sizes in vmin, `.canvas`, `.ghost` stand-ins |

A new scene: `const layout = once(({ width: W, height: H }) => { const F = frame(W, H), { u } = F; const P = paper(canvas, { width: W, height: H, u }); const S = new Sheet(); const h = hill(…); S.add('hill', h.fill).add('hilll', h.line); const t = tree(…); S.add('knock', [knock(t.crown.ring, t.trunk.ring)]).add('tree', t.fill).add('treel', t.line); S.when('knock', -10, -9.9).when('hilll', -3, -2.5).when('hill', -2.5, -1.5) …; return { F, P, S }; })`; every frame `print(P, [{ sheet: S }, { sheet: TS }], time, { cam, out: props.out, cuts: [{ T, sheet: hog }], extra: (P, t) => writeText(P, Hd.K, t, { at: 0.05, col: CRAYON.blue }) })` with the type from a memoised `heading(…)` turned into `bubble()` or `crayonType()` strokes, then `ghost()` the stand-ins and return `{ actors }`.

## Don't

- No flat fills, smooth gradients, glows or drop shadows in the drawing: every colour is strokes on the tooth; the only soft things are the wash at night and the shadows of cut-outs.
- No shapes without an outline, no outlines without colour inside, no strokes all parallel and even over a whole area, no visible seams or bands in a big area.
- No colour showing through from under a shape: colour round things, or knock them out.
- No plain type laid over the picture, no thin or light weights, no letters touching or closing up, no more than one marked word.
- No camera moves on a drawn page except the depth mode's flight and the page turn; no shake, no bounce, no spinning.
- No known characters, mascots, logos, products or famous picture-book scenes; the companion animal is drawn from simple geometry for this film.

## Pitfalls

- The sky was coloured in long strips that left wedge-shaped gaps at their ends, then in a jittered grid of patches whose seams showed as a lattice. Big areas are now coloured in arm-length strokes with their own slants and staggered ends (`colourArea`).
- Bubble letters ran into each other and the fattened `e` closed into an `a`. They are set at weight 800 with a little tracking, and the counters and openings that fattening would close are cut back out of each letter (gaps wider than the growth are found by closing the bare letter); slivers in inside corners are left alone so no specks appear.
- A tree's trunk showed through its crown, a hill's outline crossed the crown, the meadow showed through the lake, the path and the firs, and the hills' feet through the meadow. Shapes in front now knock out what lies under them (`knock`), timed before everything so nothing pops.
- The meadow's outline was closed along the frame's edges and drew a box round the page. Only its top edge is outlined.
- In the number block the hedgehog walked backwards; it now walks from the side it faces away from.
- In the steps block the labels sat on the path and under the tree, and the hedgehog stood on the numbered stones. Labels are placed by a cost over the frame, the path, other labels and the hedgehog's stops; the hedgehog stops just before each stone; the tree went.
- The chart's crayons first had a long pencil tip and a minimum length that broke the proportions between values; a narrow ring squeezed the figure. The crayon now has a short worn point, a paper wrapper with dark bands and a shadow on the table, the minimum length is small, and a ring that cannot hold the figure goes round the crayon alone, with the star beside the figure.
- In the place block a rectangle of bare paper round the detail looked cut out; it now follows the letters (`textHole`). In 9:16 the sun overlapped the text and in 1:1 a mountain stood behind it: the sun went to the corner and the range moved right.
- The outro's rainbow showed through the hills and the clouds at its feet; it is clipped to the sky.
- The depth mode's flats were first all the same green field. Each is now a different landscape, the detail lives in the strip below each crest that is actually seen, things are sized by the format so trees stay small in 9:16, and each flat's ground reaches far below the frame so the one in front never shows its lower edge while it sweeps away.

## Lineage

Inspired by the Crayon Book and Crayon World styles of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
