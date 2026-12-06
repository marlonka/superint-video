# data-sculpture: art direction

A film of data you could pick up. Every figure is built as an object by a careful hand and photographed in a quiet studio: a helix of oiled walnut and maple slats round a brass spindle, one slat per value; a column of turned counters in bands of ten; grooved base-ten blocks on a walnut tray; stacks of tiles laid in fives; a stair of slabs that a brass ball climbs; a hundred little turned figures on a felt mat; a country laser-cut from birch plywood, laid on cork on a felt board, with stacks of discs where the values are. Everything stands on a paper sweep under one big softbox: the shadow is sharp where a piece touches the table and grows soft as it falls further, the room's light pools under every overhang, the grain of each piece is its own. One painted colour, an earthy red, marks the piece that matters; everything else is wood, felt, cork and brass. Pieces are set down one after another while the figure beside them counts what lies there, so the number and the object are always the same thing. The type is an exhibition catalogue's: a narrow display serif for what is said, a quiet grotesk for labels and measures. For statistics, budgets, energy and climate figures, shares and comparisons that should feel weighty and real.

This file is the look contract: palette, medium, light, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a handmade object on a table: a warm grey paper sweep that curves up into the wall behind, lit from one side and above by a large soft light, darker toward the far corners; on it one sculpture, made of a few honest materials (oiled walnut, maple, birch plywood, cork, wool felt, brushed brass, one painted colour) with chamfered edges that catch a line of light, grain that runs the right way on every face and closes into rings on the end grain, and shadows that touch the pieces. The object is the chart: you can count its pieces, and the counting gives the figure printed beside it. The depth of field is shallow but kind: the near and far ends of a long piece soften, the middle is sharp. The type sits in clear paper beside the object, never on it, and reads across a room at 1080p, umlauts included. A frame fails if anything looks like plastic, a toy brick or a rendering default (grey shading, black shadows, hard point light, a horizon line), if the object only illustrates a number that it does not itself count, if more than one colour is painted, if the paper is white or the shadows are black, if a label sits on top of a piece, or if a real product, brand or famous object appears.

## Beside its neighbours

`glass-product` films an invented product in glass and metal in a dark studio, drawn by strip lights over a mirroring black floor; here the studio is light and matte, the materials are wood, felt and brass that drink the light, and the object is the data, not a product. `brick-toy` builds houses and robots from glossy studded plastic in toy colours on a green baseplate in daylight; here there are no studs and no toy colours, nothing is a toy, and every piece stands for a counted amount. Take `data-sculpture` when a figure should be felt as an amount (how much, how many, which share), `glass-product` for a launch or a product's beauty, `brick-toy` for building, play and step-by-step construction.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#d8d2c8` | The paper sweep (studio and film background); every block's `paper` prop |
| `--ink` | `#25201b` | What is said, figures, labels |
| `--soft` | `#6b6157` | Sub lines, captions, measures, details of steps not yet reached |
| `--accent` | `#b2472a` | The marked word (`*word*`), the value of the painted piece |
| `--brass` | `#a07a32` | Small marks: the rule before a kicker, dots at the ends of leaders |
| paint | `#8e4632` | The one painted piece in the studio (a slat, a counter, a stack, the figures of a share) |
| felt | `#3d4a57`, `#3f4448` | The map board (the sea) and the mat of the share |
| `--font` | Instrument Serif | Titles, statements, figures, numbers of steps |
| `--text` | Geist | Kickers, labels, captions, measures |

The materials carry the rest (`MATERIALS` in `kit/shaders.js`; base colours before light): walnut from `#725944` to `#554030`, maple from `#ddc7a4` to `#ceb693`, birch plywood `#e7d4b5` with a burnt cut edge `#7c5f45`, cork `#bc9c79`, brushed brass, felt, plaster and fired clay. Walnut is the main wood; maple is the counting wood (every fifth band, every tenth counter group, a different shelf); paint is for one piece only. Keep the paper warm grey: on white the wood looks cut out, on dark it turns into a product shot.

## The medium, and how the kit makes it

- **The renderer.** `kit/engine.js` is this preset's own WebGL2 renderer (from brick-toy's engine, with glass-product's depth of field): meshes and instanced groups with a vertex layout that carries colour, occlusion, roughness, material, grain axis, groove spacing and flags; a 4× multisampled half-float frame; a shadow map for the key light whose penumbra widens with the distance from the receiver (a blocker search, then a filter of Vogel-spiral taps on the receiver's plane); a second depth map from straight above that gives the room's light its occlusion under every piece; depth of field (half-size circle of confusion, a 48-tap gather); a small bloom, a neutral tone curve, a grade with lift, gain and vignette, and a fade to the paper for exits. Every frame ends with a read of the pixels, so the capture always sees the finished picture.
- **The materials.** `kit/shaders.js`: wood grain as growth rings round a trunk far off to one side (soft curving bands on long faces, rings on end faces, which are a little darker and quieter), with pores and a slow figure; every instance moves the grain by its seed so no two pieces match. Walnut and maple are oiled (a soft sheen), painted wood still shows its grain, felt has a velvet rim, brass is brushed and reflects the softbox, the plywood's cut edge is burnt with its plies just showing, cork is speckled. Grooves (base-ten blocks) are cut every `cell` centimetres. The room (paper below, a dimmer ceiling, the softbox as a bright rectangle) is what glossy pieces reflect.
- **The pieces.** `kit/forms.js`: `Geo` (vertices and triangles that face the way they mean), `box` (a block with eased edges, darker toward its foot so a stack reads as pieces), `lathe` (anything turned, from a profile), `discProfile`, `ballProfile`, `figureProfile` (our own turned figure: round head, slim neck, sloping shoulders, a long body to a flat foot), `sweep`, `plinth`. Units are centimetres; a piece's origin is the middle of its foot on the floor.
- **The studio.** `kit/studio.js`: `makeStudio` sets the sweep, the room and the grade from the paper colour; `frame({ cam, keyAz, keyEl, center, radius, blur, fade })` places the softbox relative to the camera (from its left and above by default) and renders. `orbit` gives a camera on a sphere, `fit` pulls it so given points land in a rectangle of the frame (lay out the type first, then fit the object into what is left), `setDown` is a piece being put down by hand.
- **Whole sculptures.** `kit/sculptures.js` holds the helix (`helix(S, values, { hi })`: a mesh per slat so the chamfers stay true, `pose(open, turns, spin)`, `points()` for `fit`). `kit/relief.js` cuts a country and the land around it from the Natural Earth outlines in `kit/atlas.js` (decoded by `kit/land.js`): the outlines are drawn soft into a grid and each sheet is cut along the middle line (marching squares), giving a flat top, a straight wall and a smooth coast; the plywood sits on the cork, the cork on a felt board that stands on the paper.

## Light, shadow and lens

- One key light: a large softbox above and to one side (`keyAz` −50 to −60 degrees from the camera, `keyEl` 34–46). Shadows fall away from the type side when the object is on the right. There is no rim light, no coloured light, no light from below.
- Contact shadows are dark and sharp; the shadow softens with distance from what casts it. The room fills the shadows with warm grey, never black.
- The sweep shades itself: brighter near the softbox, falling off toward the far corners, with a gentle vignette.
- Depth of field: `blur` 4–8 for a three-quarter view, focus on the middle of the object. Never so much that a figure's label is beside a blur.
- The camera moves like a slow turntable or a photographer stepping half a pace: a drift of about a degree a second. No cuts within a block, no fast moves, no orbit all the way round.

## Places, objects and things

- Objects are made, not modelled: blocks, tiles, discs, slats, turned figures, a stair of slabs, a brass ball, a tray, a felt mat, a board. Proportions are those of real woodwork (a counter 4.6 cm across and half a centimetre thick, a tile 7 × 4.4 × 0.9 cm), and pieces sit a hair out of true, as a hand lays them.
- A place is a real country cut from plywood with its neighbours in cork, from public-domain Natural Earth outlines (country names in German or English, `place.html`), north away from the camera; values stand on it as stacks of discs at their coordinates, labelled on hairlines. No city maps, roads or terrain, no map provider's look.
- People are counted, never portrayed: little turned figures, all alike, the counted ones painted.
- Nothing is a real product, logo, brand or famous object; no toy bricks with studs, no game pieces of a known game, no figures of a known board game; no real company in the data.

## Type

- Instrument Serif (SIL OFL, bundled in `kit/fonts/` with its licence), roman and italic, weight 400, for titles (up to 13.5 vmin), statements (up to 9 vmin), figures (16–19 vmin) and the numbers of steps. The marked word (`*word*`) is italic in the accent. Set tight (line height 0.98) and balanced.
- Geist (from the tool's font library) for kickers (spaced capitals with a brass rule before them, 1.7–2.1 vmin), labels on objects (capitals for names, 1.9–2.4 vmin), sub lines and captions (1.6–2.6 vmin). The caption at the foot of a block says what one piece is worth, with a small swatch of the piece ("Ein Plättchen = 2 %").
- Labels stand beside or above their pieces on a hairline with a dot where it touches, in a halo of paper where they cross the object; they never cover a piece and keep off each other.
- Type is laid out first and the object fitted into the room that is left: on the right in 16:9, below the type in 9:16 and 1:1.
- German numbers with `toLocaleString`, units after a thin space.

## Motion

- The first frame is already a photograph: the object is there (the helix half open, the stair built, the board laid), and the type comes in over the first second, word by word.
- Pieces are set down one after another (`setDown`: from a little above, slowing, with the faintest rock as they settle), fast enough to feel like counting, never so fast that they blur: a counter every 0.06 s or less, a row of tiles every 0.06–0.16 s, a base-ten block every 0.11–0.34 s, a disc every 0.07–0.18 s, the whole build in two or three seconds.
- The figure counts what lies there: a number, a stack's value or a share's count rises with the pieces as they land, not on its own clock, and stops exactly at the value.
- One thing moves at a time on purpose: the fan opens while the title comes, the ball hops one step per beat and the step's text comes forward as it lands, the share's figures hop up front row first and come down painted.
- With `out` set, the type fades and the studio fades to the paper over 0.7 s (the outro dims the softbox first); with `out` 0 everything holds to the cut.
- Every frame is computed from `time` alone: no CSS animation, no randomness at render time (hashes of indices), no state carried from one frame to the next beyond caches of meshes that do not change.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a helix of slats round a brass spindle on a walnut base, one slat per value, its length the value, the largest (or the chosen one) painted; the fan opens its last part while the title comes in | `title`, `kicker`, `caption`, `values`, `highlight`, `turns`, `paper`, `out` |
| `blocks/statement.html` | One sentence beside a column of turned counters, piled by hand in bands of ten (walnut, maple) with one painted counter and a few loose ones | `text`, `kicker`, `source`, `pieces`, `accent`, `paper`, `out` |
| `blocks/number.html` | A figure laid out in grooved maple base-ten blocks on a walnut tray (thousands as cubes, then flats, rods, little cubes), largest first, while the figure counts what lies there; one little cube is worth a power of ten that fits | `kicker`, `value`, `decimals`, `unit`, `label`, `piece`, `per`, `start`, `paper`, `out` |
| `blocks/steps.html` | Two to six steps as a stair of slabs, each as many slabs high as its value; a brass ball climbs one hop per step and that step comes forward in the list | `kicker`, `title`, `steps`, `details`, `heights`, `start`, `beat`, `paper`, `out` |
| `blocks/chart.html` | Up to eight values as stacks of tiles laid in bands of five (maple, walnut), growing row by row; the painted stack is the one that matters; each value comes when its stack is done | `kicker`, `title`, `values`, `labels`, `unit`, `decimals`, `highlight`, `piece`, `per`, `start`, `paper`, `out` |
| `blocks/place.html` | A real country laser-cut from birch plywood with the land around it in cork on a felt board; stacks of discs at up to six places, as high as their values, set down disc by disc and labelled on hairlines | `kicker`, `title`, `country`, `places`, `coords`, `values`, `unit`, `decimals`, `piece`, `per`, `felt`, `paper`, `out` |
| `blocks/share.html` | Signature: a share as people you can count, up to a hundred little turned figures on a felt mat in rows of ten; the share hops up front row first and comes down painted while the count rises | `kicker`, `value`, `total`, `of`, `label`, `start`, `felt`, `paper`, `out` |
| `blocks/outro.html` | The end card: the title's helix seen from above, its fan closing slowly, the closing line, a sub line and the sources; the softbox goes down at the exit | `line`, `sub`, `credit`, `values`, `paper`, `out` |

Give a block 5–7 s (steps: `start` plus `beat` per step and a second to read). Keep one paper for the whole film. Pass the title's `values` to the outro too, so the film closes on the object it opened with. Copy a block into `scenes/` and change it freely: a new scene builds its meshes once per format in `bySize`, sets their transforms every frame, lays out the type, fits the camera and calls `S.frame`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/engine.js` | `Engine` (meshes, instanced groups, camera, key light, room, top occlusion, grade, `render`, `project`), `STRIDE` |
| `kit/shaders.js` | The vertex and fragment shaders (shadows, room occlusion, wood grain, materials, reflections), the post passes (depth of field, bloom, final grade), `MATERIALS`, `AXIS` |
| `kit/forms.js` | `Geo`, `box`, `lathe`, `discProfile`, `ballProfile`, `figureProfile`, `sweep`, `plinth`, `geoBox`, `geoLathe` |
| `kit/studio.js` | `makeStudio` (sweep, room, grade, `frame`), `LIGHT`, `orbit`, `fit`, `corners`, `WOOD`, `rgb`, `tint`, `setDown` |
| `kit/sculptures.js` | `parseValues`, `helix` |
| `kit/relief.js` | `relief` (a country cut from plywood on cork on felt; `at(lon, lat)` gives a point on it), `BOARD` |
| `kit/land.js`, `kit/atlas.js` | Country outlines from Natural Earth 1:50m (public domain, by way of world-atlas, ISC; licence in the head of `atlas.js`): `countries`, `find`, `nameOf`, `mainBox` |
| `kit/m.js` | Vectors and matrices (`v3`, `M`), easing, hashes and noise, colour (`lin`, `hex`) |
| `kit/kit.js` | `fontsReady` (Instrument Serif, Geist), `bySize`, `between`, `ease`, `markup`, `splitWords`, `revealWords`, `fitText`, `count`, `el` |
| `kit/theme.css` | Instrument Serif faces, tokens, `.title`, `.line`, `.sub`, `.kicker`, `.figure`, `.unit`, `.label`, `.caption` |

## Don't

- No plastic, no gloss on everything, no toy colours, no studs, no grey default shading, no black shadows, no hard point light, no coloured light.
- No object that does not count: every piece stands for an amount and the caption says how much; no decorative piles.
- No second painted colour and no painted piece without a reason; the accent in the type and the painted piece mean the same thing.
- No labels on the pieces, no floating 3D text, no axes or grid lines in the studio; the type lives on the paper.
- No fast camera, no spin all the way round, no cut inside a block, no motion blur.
- No real product, brand, logo or famous object, no pieces of a known game, no map provider's look, tiles or imagery; no real company in the data.

## Pitfalls

- The first sculptures were tiny in the frame: the camera was fitted to the helix's axis. `fit` now takes the ends of the slats as they will be when fully open (`points()`), so the camera never jumps.
- Slats of different lengths were made by scaling one box, which stretched the chamfers and the grain; every slat is its own mesh.
- Brass came out olive grey: it reflected a dull room. It now has its own base colour and a brighter room toward the softbox.
- The soft shadow was grainy at its edge; the blocker search and the filter now use Vogel-spiral taps on a 1024 map. Stripes of shadow acne on faces that graze the light went when the receiver's slope came from the light's view of the normal instead of screen derivatives.
- The wood grain looked painted on (wavy cartoon rings); less warp, a slow figure and quieter end grain made it oak-like then walnut-like.
- The sweep's edge showed in wide frames; the sweep is now far bigger than any camera sees.
- The chart's values sat at the stacks' final heights while the stacks were still growing; they now ride on the top of each stack.
- Cork rendered almost white; it has its own base colour.
- The map's cut edges came out stepped and hairy when the sheets were one height field: the plies aliased into combs. The sheets are now cut along the outline with marching squares (flat top, straight wall), the plies fade where they are finer than a pixel, and the laser-burnt edge draws the coast crisply.
- Stripes of paper showed through the felt board's corner: the board stood with its top in the paper's plane. It now stands on the paper.
- The place's labels covered each other and the stacks; they are now set after their text is known, kept off every stack, label and hairline, and flip to the left when the right is taken.
- The counter column first had a single maple counter every ninth: brown with a cream layer read as a stack of sandwich biscuits. The counters now come in bands of ten.
- The brass ball rolled about its foot instead of its centre and seemed to sink into the step; it now turns about its centre.
- The outro was the title again; it now looks down on the helix from high up, where the fan reads as a rosette.

## Lineage

Inspired by the Data Physicalization style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
