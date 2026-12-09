# shadow-puppet: art direction

A shadow play, seen from the benches. A screen of thin cotton is stretched across a dark room and one oil lamp burns behind it: the cloth is warm white where the flame stands and falls away through gold, amber and orange to ember at its edges. Everything on it is cut from hide scraped so thin that the lamp shines through: the natural hide glows amber, the dyed parts glow red, green, teal, blue or ochre, hide dyed through stays almost black, and the patterns carved into every piece (dots, crescents, flowers, scales, lattices) let the bare flame through as bright as the cloth. The figures stand in profile, hung together at shoulder, elbow, hip and knee, and are worked from below on thin rods whose shadows run down out of the picture. A piece pressed to the cloth is sharp; one held back toward the lamp swells into a larger, softer, paler shadow. For warm, told films: folk tales and legends, crafts and trades, history, festivals and places.

It is coloured light coming through cut leather that hands are moving. A paper lamp (`paper-lightbox`) stacks white sheets in a box, so every tone is a number of sheets and every colour is the lamp's; spy titles (`spy-titles`) lay opaque cut paper on a flat coloured ground under a camera light, each piece with a drop shadow under it. Here there is one cloth and one flame: the pieces carry their own colours and let the light through, the light has a hot middle and dark corners, every figure hangs on its rods, and nothing throws a shadow onto anything, because everything you see is already a shadow.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph taken from the audience during a real performance: the weave of the cloth faintly over everything; one pool of lamplight, warm white at its heart, gold and amber around it and dying to ember and near dark in the corners; every piece a silhouette of translucent hide, coloured by its dye with the lamp coming through it, held by a near-black keyline round its outer edge and carved with small holes that glow; figures in profile, jointed, each with its rods running from neck and hand down out of the frame; scenery along the foot of the screen on the strip the figures walk on; a piece in front hiding most of what stands behind it. A frame fails if a piece is a flat, opaque black silhouette, if anything is lit from the front or has a highlight, a gloss or a drop shadow, if the screen is evenly lit, if there is a gradient inside a piece that the lamp did not make, if a figure moves without its rods, if a face is seen from the front, if two pieces show through each other like glass, or if the smallest word cannot be read at 1080p.

## Palette

The light and the dyes live in `LIGHT` and `DYE` (`kit/lamp.js`); the room and the type in `kit/theme.css`.

| Token | Value | Role |
| --- | --- | --- |
| `LIGHT` | `#fff8e6` → `#fde8bd` → `#f8d394` → `#efb76c` → `#e09a4d` → `#c47634` → `#9a5022` → `#663012` → `#34170a` → `#140805` | The lamp on the cloth, from the flame outwards: warm white, gold, amber, the orange of the falloff, ember, the dark room. Every colour in the frame is this light multiplied by what stands in its way. |
| `--room` | `#140805` | The dark room round the screen: the background in `video.json` and the corners of the cloth. |
| `DYE.hide` / `DYE.thin` | `#f3cd8e` / `#f9e6bf` | Natural hide and hide scraped thinner: faces, hands, walls, boards, the moon. |
| `DYE.red` / `DYE.crimson` | `#e04e2f` / `#b8302f` | The strong dyes: robes, pillars, roofs' trim, the figures of a number, the column that matters, blossom. |
| `DYE.green` / `DYE.teal` / `DYE.blue` | `#5aa65a` / `#35958c` / `#5276c0` | Leaves, hills, water, the weaver's and the fisher's dress. |
| `DYE.ochre` / `DYE.violet` | `#eaae45` / `#8a5aa0` | Bands in the hills, trims, autumn leaves; violet sparingly, for a robe or a lining. |
| `DYE.black` / `DYE.ink` | `#2b1d16` / `#1e130d` | Hide dyed through (hair, hats, roofs, trunks, the walking strip) and the painted keylines. |
| `--leather` / `--dye` | `#211510` / `#b3291d` | The type: letters of black hide, the marked word dyed red. |

The dyes are what the hide lets through, never a paint on top: a piece is multiplied over the light, so the same red is scarlet under the flame and a dull brown in the corner. A scene uses two or three dyes besides the hide and the black, and no dye fills more than about a fifth of the frame.

## The medium, and how the kit makes it

- **The screen.** `stage(canvas, {width, height, seed, lamp})` in `kit/lamp.js` sets up one scene. Every frame starts with `st.begin(time, {lamp: {x, y, rx, ry, power}})`, puts the pieces on with `st.puppet()` and their rods with `st.rods()`, and ends with `st.end({dim})`, which lights the cloth, multiplies everything that was put on over it and lays the weave of the cloth (fine threads, a few slubs, faint stains) on top. The lamp's pool is an ellipse whose brightness falls off smoothly from the flame (`rx`, `ry` set its reach; the default is wide and a little above the middle); it breathes by two or three per cent, slowly, and never flickers. `st.F` gives the format: `u` is 1 vmin, `wide` is 16:9, `tall` 9:16, otherwise square.
- **Pieces.** `leather(build, {scale, seed, keyline})` cuts one piece and caches it: `P.body(shape, {dye})` is the hide, `P.dye(shape, colour)` colours part of it, `P.line(pts)` paints a fold or a brow, `P.cut.hole()`, `P.cut.groove()`, `P.cut.dots()`, `P.cut.crescents()`, `P.cut.slits()`, `P.cut.stamps()`, `P.cut.at()` and `P.cut.field(shape, {pattern})` carve it (dots, crescents, scales, lattice, diamonds, flowers, petals, stars, waves), `P.cut.text()` cuts a figure or a letter clean through, and `P.joint(x, y)` sets a rivet. The hide gets its fibres and a slightly uneven thickness; the keyline runs round the outer edge of the whole piece only, and a part that needs its own edge (a cap, a beard, a shoe) asks for it with `edge`. `glyphs(text, {size, dye, pattern})` cuts words or figures as pieces of their own.
- **Figures.** `rig(nodes)` hangs pieces on one another at their rivets; `pose(R, {x, y, k, flip, angles})` places a rig and returns where each piece is, the grips for the rods (`neck`, `hand`, `hand2`, a bird's or a fish's `rod`) and the box round it; `place(piece, {...})` does the same for a single piece. A puppet moves only at its joints: angles per node, never a bent limb.
- **In front and behind.** What is put on later stands in front. A piece first lays the light back inside its outline, all but a trace of what is behind it, then multiplies its own colour: a figure hides the hill behind her the way a second layer of hide does, and where two thin pieces overlap you still see a hint of both. Give every piece its place in this order: hills, trees and houses, the walking strip, then the figures and what they hold.
- **Lift.** `st.puppet(posed, {lift})`, with `lift` from 0 (pressed to the cloth) to 1 (held back toward the lamp), grows the shadow by up to a third, about a point between the piece and the flame, softens it and pales it. Every entrance and exit is a lift: a piece comes as a large, soft shadow and sharpens as it lands. `clip` keeps a piece inside a box, for a column rising from behind the walking strip.
- **Rods.** `st.rods([[x, y, lean], ...])` draws a rod from each grip down past the foot of the screen, `lean` its slope toward the player. A rod is sharp and dark where it touches the puppet and softens and pales as it falls away from the cloth. Figures have a rod at the neck and one at the leading hand; scenery that stands needs none, a board or a column has one each, a bird or a fish one.
- **Type** is HTML over the canvas, multiplied like every piece, so it takes the lamp's falloff. `setLines()` sets it in lines and `press()` brings each line to the screen the way a piece is brought: out of a soft, slightly larger shadow, sharpening as it lands, and lifted off again at `out`, the last line first.

## Shapes, line and light

- Every shape is a cut edge: clean, firm curves and straight cuts, no brush texture, no sketchy line. A piece has one near-black keyline round the outside and painted lines only where a fold, a brow or a seam needs them.
- Carving is how a piece shows its surface: rows of dots along an edge, crescents along a lip, a field of flowers on a robe, scales on a fish, a lattice in a window, swirls in a rock. Cut it two or three times larger than a real puppet's, so it reads at 1080p, and leave a margin of solid hide inside every outline.
- Colour comes in bands and fields with hard edges where one dye stops and the next begins, and only from the dyes; tone comes only from the lamp.
- There is one light, the lamp behind the screen. It may be carried, dimmed or turned down; it never comes from the front, and there is no shadow on the cloth but the pieces themselves.
- There is no depth but lift: pieces are flat against the cloth, a far hill is as sharp as a near tree, and nothing is blurred to show that it is far away. A soft shadow means a piece held back toward the lamp, coming or going.
- Leave the bright middle of the cloth for the words and the action. Scenery stands low, along the foot of the screen, at the sides or as a frame (a valance and two pillars); the corners stay dark.

## People, places and things

- **People** are generic villagers in profile, made by `person({kind, dress})`: an `elder` with a long robe and a beard, a `weaver` in a long robe, a `farmer` and a `fisher` in jackets and trousers under a hide hat, a `child`. Their colours come from `DRESS`. Faces are cut hollow, so the light comes through them and leaves a thin profile, an eye and a brow standing. They walk (`walk()` gives the place, the stride's phase and how much of a stride; `gait()` swings the legs and arms, `bobAt()` the lift of each step), point, nod, talk with a lifting hand and bow.
- **Places** are the stage's own: rocky hills climbing in ledges with carved bands, swirls and pines (`hills()`), the strip the figures walk on (`groundStrip()`), a house with upturned eaves and lattice windows (`house()`), the bank and two strips of carved waves sliding against each other (`water()`), a hall made of a fringed valance with tassels and two carved pillars (`valance()`, `pillar()`), a moon of thin hide with a blossom branch across it (`moon()`), clouds with carved curls (`cloud()`).
- **Things** are cut like the rest: trees in round, blossom and autumn leaf (`tree()`), a boat (`boat()`), a bird that flaps on its rod (`bird()` with `flap()`), a carp (`fish()`), a scrolled board with a numbered medallion (`placard()`), a carved column for a chart (`column()`), and figures and words cut through red hide (`glyphs()`).
- A scene has one place, two or three figures at most, and one thing that happens: a walk, a talk, a gesture, a leap, a lamp carried.

## Type

- Eczar (bundled in `kit/fonts/`, SIL OFL 1.1) in 500 and 800: a robust serif whose wedge-cut strokes look cut with a knife, so the words look like one more piece of hide on the screen.
- `.title` at 9 vmin, 800: titles, a place's name, the closing line. `.headline` at 6 vmin, 800: a sentence or a caption. `.text` at 3.4 vmin, 500: what a number means, details, the words on a board. `.caps` in widely spaced capitals at 2.3 vmin, 800: kickers and sources. A number is cut as hide with `glyphs()`, each figure on its own rod; the chart sets its values in its own `.value`, 800.
- Type is black hide, multiplied, so it is dark and sharp under the flame and a little warmer at the edge of the pool; `*word*` is dyed red. Never white type, never a panel behind the words: they go where the light is brightest, above or between the pieces, and a board carries words only when they belong to it.
- Three sizes in a frame at most. Titles and captions left or centred over the action; the four steps of a board share one size.

## Motion

- The play begins with the light: the lamp is lit (a dull glow, a catch, the full flame) or carried in, and the scenery is pressed to the cloth as it comes, back to front, each piece out of a large soft shadow. Then the figures walk in on their strip and stop at their marks, and the words are pressed on line by line once the picture stands.
- Figures move the way rod puppets move: a walk swings legs and arms from the hips and shoulders with a small rise on each step, a hand lifts on the stressed words, a head nods, two figures bow twice as deep as a nod. Birds flap and cross on a rod, a carp leaps once, water slides, trees lean a hair in a draught. Nothing moves that a player could not move with two rods.
- Exits take about two thirds of a second: what moves leaves first, every piece is lifted off the cloth (bigger, softer, paler, gone), the words last line first. The outro turns the lamp down instead, until the screen is ember. `out` is the second at which it starts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames (the caches hold cut pieces and set lines, which depend only on the props and the size). The cloth and its weave are fixed to the screen; nothing shimmers, and the lamp's breath is slow. A second rendered after any other second, in either order, gives the identical frame, blurs included.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the lamp is lit and the cloth glows up from the dark, rocky hills, a tree in carved leaf and the walking strip are pressed on, a weaver walks in to her mark and lifts a hand, a bird crosses on its rod; the title pressed on in black hide | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence spoken in a hall: a fringed valance with tassels across the top, carved pillars at the sides, an elder who tells it with a lifting hand and a weaver who answers with a nod; the sentence between them | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number cut from red hide, every figure on its own rod, counting up as the pieces are changed; what it counts under it, a farmer who points at it, a tree in autumn leaf | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps on four scrolled boards with numbered medallions, pressed on one after another, each held by a rod at its outer end; a traveller walks past below | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as carved columns pushed up from behind the walking strip as tall as their values, figures over the capitals and labels under the strip; the one that matters dyed red, an elder beside them in 16:9 | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place by the water: a house with lattice windows on the bank, a blossoming tree, rocky hills, two strips of waves sliding, a fisher poling his boat, a carp that leaps once; the name above | `kicker`, `name`, `detail`, `out` |
| `blocks/outro.html` | The end of the play: a moon of thin hide rises over the hills with a blossom branch across it, a cloud drifts, the elder and the weaver bow; at `out` the lamp is turned down until the screen is dark | `kicker`, `line`, `sign`, `out` |
| `blocks/lamplight.html` | Signature: the lamp and the shadow. The screen is dark; a lamp is carried in from the side and its pool travels along a village, every piece flaring into colour as the flame passes; a bird is brought from the lamp to the cloth, huge and soft, until it is pressed on and flies; the lamp is set down, its light opens to the whole screen, the caption is pressed on | `kicker`, `caption`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.7 s before the clip ends. Give the title, the statement, the number, the chart and the place 5–6 s (the weaver is at her mark at 3 s, the count is done at 2.4 s, the carp leaps between 2.4 and 3.7 s), the steps 5–6 s (the fourth board and its words are on at about 3.5 s), the outro and the lamplight 6–7 s (the bow ends at 4.1 s; the lamp is set down at 2.7 s and the caption is on at about 4 s). Copy a block into `scenes/` and change it freely: its pictures are examples of the medium, not a template. A new scene starts from its place, where the lamp stands, who is on the strip and where the bright cloth is left for the words.

## Kit

| File | What it holds |
| --- | --- |
| `kit/lamp.js` | The medium: `stage()` (`st.begin`, `st.puppet`, `st.rods`, `st.end`, `st.lampAt`, `st.lamp`, `st.F`, `st.u`), `leather()` with its cuts and joints, `glyphs()`, `rig`, `pose`, `place`; `LIGHT`, `light`, `DYE`; `E`, `ramp`, `lerp`, `clamp`, `sway`, `hash`, `seedOf`, `noise1`, `lcg`, `frame`, `spline`, `along`, `circle`, `ellipse`, `poly`, `hexRgb`, `rgba`, `TAU`; type `metrics`, `baselineIn`, `capTopIn`, `at`, `setLines`, `press` |
| `kit/puppets.js` | What is cut: `person`, `DRESS`, `gait`, `walk`, `bobAt`; `tree`, `house`, `hills`, `water`, `groundStrip`, `valance`, `pillar`, `moon`, `cloud`; `boat`, `bird`, `flap`, `fish`, `placard`, `column`; shape helpers `band`, `chaikin`, `shift`, `mirror`, `lobes` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The room and the type's colours as tokens, Eczar, `.screen`, `.type`, the type classes, the lines `.ln` and runs `.run` that `press()` moves |
| `kit/fonts/` | Eczar 500 and 800, latin and latin-ext, with its licence |

A new scene: in `once()`, `const st = stage(canvas, {width, height, seed})`, read `st.F` for the format, and cut the pieces it needs (`person()`, `hills()`, `leather()`, …) with `k` = the size you want in px divided by the piece's own units (a person is about 101 units tall, a tree about 92, a house's roof 126 wide, a hills strip as wide as its `w`). Every frame: `st.begin(time, {lamp})`, `st.puppet()` every piece from the back to the front with its `lift`, `st.rods()` for what is held, `st.end()`; then set the type with `setLines()` and `at()` and bring it on with `press()`. Return the figures and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No opaque black silhouettes on a coloured ground (that is `spy-titles`), no stacked white paper (that is `paper-lightbox`), no cut paper or card: every piece is translucent, dyed hide.
- No front light, drop shadow, highlight, gloss, bevel, glow round a piece or gradient inside one; no evenly lit screen, no second light, no flicker.
- No camera move: the screen is fixed and fills the frame, as it does for the audience. Depth is lift, never a zoom or a parallax.
- No puppet without rods, no face from the front, no limb that bends where it has no joint, no figure larger than about half the screen's height.
- No character, costume, mask or story of a real puppet tradition: no monkey king, no clown or hero from the Turkish, Greek, Javanese, Indian or Chinese repertoire, no gods or demons of the plays, no famous legend retold. The people are villagers without names.
- No Chinese characters or imitation script on boards, banners or seals; the words are in the film's language. No real temple, palace or landmark.
- No full-frame filter on the type layer: the softness of type being pressed sits on each line, and the lamp's light is the canvas's.

## Pitfalls actually hit

- Scenery was first placed with a scale taken from the screen and a multiplier, and came out several times too large. Pieces are cut in their own units; `k` is the size wanted in px divided by those units.
- A lifted piece was scaled about the flame, and when the lamp stood to one side the shadow slid out of the frame. It now grows about a point between the piece and the flame, by a third at most.
- Pieces multiplied over one another turned the hills behind a figure into mud and let them show through her robe. Each piece now lays the light back inside its outline before it multiplies, so it hides what is behind it as a second layer of hide does.
- The keyline traced every part of a piece, so the branches inside a crown and the seams of a robe got black outlines. It is now found by shrinking the whole silhouette and keeping the rim; parts that need an edge ask for it.
- Rivets drawn as dark discs looked like buttons sewn on; a ring with a small dot reads as a rivet.
- Carving cut at a real puppet's scale disappeared at 1080p, and the cloth's slubs, drawn too strong, ran across the words as stripes. The carving is cut larger; the slubs are a few per cent.
- Round hills in even stripes looked like a cake. The hills are now craggy ridges that climb in ledges, each lip carved with crescents, with swirls and cracks in the rock; a strip that ended on screen in a vertical cut now comes down to its foot.
- A board's medallion was dyed before the face of the board and was washed out by it, and the board read as a strip of film. The medallion is dyed last, in a scrolled crimson frame.
- The rods of the upper boards ran straight through the words on the lower ones; boards are now held at their outer scrolled ends, the rods leaning out.
- The words on a board were fitted inside a box of fixed height and measured wrong; they are now fitted without a height and centred on the board by their own height. A transform or filter on a single run of words did nothing until the run was made an inline block (`.run`).
- A boat's canopy was drawn over the fisher standing in it; a boat with someone standing in it has no canopy.

## Lineage

Inspired by the Shadow Puppetry style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
