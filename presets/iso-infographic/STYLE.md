# iso-infographic: art direction

A world of small things drawn in true isometric projection and explained like an infographic. Farms, mills, depots, towns, harbours and production halls stand on square tiles that float over a pale page with a dot lattice, each tile cut open at its edge to show a band of soil. Every solid is three flat tones of one colour, lit from the upper left, without an outline. The world is busy the way a picture book is: people queue, walk, point and carry, trucks back up to docks, forklifts shuttle, smoke rises, a barge moves on the river. Through it runs one orange flow, from station to station, with goods that change their form at each one; labels rise on thin ink leaders, numbers stand on plinths as monuments, step numbers lie painted on the floor. For supply chains and logistics, processes and production, how a place or a system works, and everyday scenes told as a picture book.

It is not `memphis-diorama`, `brick-toy` or `lowpoly-island`, which build designed toy worlds: Memphis solids with patterns and an ink line round every form, studded plastic bricks, or faceted terrain under a sun that sets. Here nothing is a material and nothing is outlined; the palette is neutral with one signal colour, and the information (leaders, plinths, the flow, counts, floor numbers) is drawn into the world, not laid over it. It is not `white-model` either (a white massing model with data projected onto it as light) nor `pictogram` (flat signs on a grid): here everything is a solid in full colour, and the camera pans and zooms over it but never turns.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a well-made isometric infographic: every solid in exact 30° isometry (no perspective, no vanishing point, parallel edges stay parallel), three flat tones per solid with the top lightest and the right side darkest, no outline and no gradient; things stand on tiles with a soil cut, and the tiles float over the dotted page with a soft shadow; there are many small things and some of them move; orange appears only on the flow and on the one thing that matters; every label stands on a leader with a ring on what it names. A frame fails if anything has perspective, an outline, a gradient or a texture; if orange sits on a shirt, a car or a roof; if a thing stands beside its tile in the void; if a label covers the world without a card under it, or words collide; or if its smallest words cannot be read at 1080p.

## Palette

Tokens in `kit/theme.css` (for the page and the type) and `PAL` in `kit/motifs.js` (for the world).

| Token | Hex | Role |
| --- | --- | --- |
| `--ground` | `#e6ebee` | The page the world floats over |
| `--lattice` | `#cdd5db` | Its dot lattice, one dot every 4 m on the plane 8 m below the tiles |
| `--ink` | `#1d2836` | Type, leaders, rings, the north arrow and scale bar |
| `--muted` | `#5e6d7c` | Kickers, subtitles, units, grid values |
| `--signal` | `#ff5a2c` | The flow (route, chevrons, the head), the accent word, the one highlighted bar, value or step, the map marker |
| `--card` | `#f8fafb` | Plates under labels that stand over the world (at 94 %) |
| grass, meadow | `#a9c98c`, `#bcd69c` | Land; fields add wheat `#e9cf86` rows over furrow `#b99566` |
| water | `#7ab0dc` | Rivers, ponds, harbour basins, sunk below the tile top with a bank |
| concrete, asphalt | `#d6dbdf`, `#606b78` | Yards, halls' floors, roads with white lane marks |
| white, cream | `#f4f2ee`, `#ece3d2` | Walls, warehouses, the plinth of a number |
| slate, navy, teal | `#768aa0`, `#34445e`, `#3a8582` | Roofs, machines, containers, trucks |
| mustard, brick, rose, sage, lilac | `#e2b24e`, `#c0705a`, `#d98f86`, `#93b294`, `#a59cc9` | Accents of things: a crane, a barn, a shopfront, shirts |
| soil, earth | `#9a7656`, `#76604d` | The cut band under every tile, with stones |

- **Three tones per colour** (`tones()` in `kit/iso.js`): the top is lifted 36 % toward warm white `#fffaf0`, the left face is the colour itself, the right face is dropped 30 % toward cool navy `#1c2638`. Faces that are neither (a roof slope, a cylinder's facets) take a tone between them by their normal (`toneOf`).
- **One signal.** `#ff5a2c` is never a building, a shirt or a car. A frame shows at most one orange idea: the flow, or one bar, or one number, or one marker.
- **Focus and context.** What the story has not reached yet is pulled toward `#e3e8eb` (82 %) and comes into colour when it is its turn.

## The medium, and how the kit makes it

- **Projection** (`kit/iso.js`): world units are metres, x runs to the lower right, y to the lower left, z up. A point lands at `anchor + ((x − y)·cos 30°·k, ((x + y)/2 − z)·k)`, `k` pixels to the metre. The camera is `{x, y, z, k}` plus an anchor in the frame; it pans and zooms (zoom interpolated in log space, `blendViews`), never rotates and never adds perspective.
- **Solids** are queued with their world boxes (`iso.add`) and drawn back to front by a depth sort on the boxes; layer 0 is ground paint, layer 1 the sorted world, layer 2 what floats (clouds). `Parts` builds a thing from boxes, prisms, cylinders, cones, tubes and balls that rise and drop together.
- **Light**: one sun at the upper left (direction `(-0.45, 0.45, 0.85)`), so tops are lightest, left faces mid, right faces darkest. Flat shadows fall to the lower right on the ground, navy at 13 %. A box may carry a thin light edge along the front of its top and down its near corner; that is the only line a solid has.
- **Tiles** (`tile()` in `kit/motifs.js`): a square of ground with a lip in its surface colour and a cut of soil and earth below, with stones; it floats over the page with a soft shadow 0.6 times its depth below it. Ground paint (fields, water, roads, crossings, rails, paving, footpaths) is drawn onto a tile as decals, clipped to it.
- **The page** (`page()` in `kit/graphic.js`): `--ground` and the dot lattice, which moves with the camera, so the page reads as a plane the world floats over.
- **Words on the world** are HTML set onto the world's planes by a CSS matrix (`onPlane`: lying on the ground, standing on a left or right wall), with depth faked by a stack of text shadows in the side tone. Numbers on plinths, floor numbers and inscriptions are made this way, so Studio can edit them.

## Shapes, line and light

- Everything is rectilinear on the 30° grid, plus cylinders, cones and balls for silos, tanks, trees and heads. No curve that is not a circle in plan.
- No outlines, no gradients, no textures, no photographs, no blur on things. The only soft things are the tiles' shadows on the page and the veil that fades the world under a heading (`veil`).
- Detail at the scale of the thing: a hall has window bands, docks, a stack with smoke; a farm has a barn, silos with a fill gauge, a greenhouse, rows in its fields; a town has a tower with mullions, blocks with shopfronts, houses with gables. A plain box is a defect unless it is a container or a plinth.
- Scale is consistent within a frame: a person is 2.3 m (drawn a little large to read), a car 4.4 m, a truck 9 m, a house 8 m, a station tile 44 m square. Tiles of one frame share the same depth.

## People, places and things

- **People** (`person`, `walker`, `queue`): small figures with a head, hair, a two-tone shirt, legs that swing when they walk and arms that point, carry or wave; shirts from `PAL.shirts`, five skin tones, six hair colours, picked by seed. Below 10 px they become a simple body with a round head. They walk on paths (1.3 m/s), queue at a door and step forward every 2.8 s, point at the machine of their step, carry parcels. They are never stock icons and never famous people.
- **Places** (`kit/stations.js`): a station is a whole tile of one kind with its road through it: `farm`, `factory` (a mill), `depot`, `town`, `harbour`, `energy`, `data`, `homes`, `shop`, `park`. `chain` lays them along one axis with bridges, `snake` zigzags them in a row (wide frames) or a column (tall frames) with small corner islands at the turns. The place block shows how to build a whole town on one big tile: river, rail, fields, a market square.
- **Things**: vehicles (`truck`, `car`, `bus`, `train`, `forklift`, `ship`) only drive where there is road or rail and only on their tile; machines (`machine` kinds `hopper`, `press`, `oven`, `packer`, a `conveyor`, a `robotArm`, `rack`s for data halls), energy (`windTurbine`, `solar`), logistics (`gantryCrane`, `containers`, `pipe`), nature and furniture (`tree`, `bush`, `lamp`, `bench`, `fence`, `stall`, `cloud`, `puffs`).
- **Goods** travel the flow as `token`s and `parcel`s and change form and colour at each station (`STAGES`: green produce, then sand, teal, orange, mustard and navy parcels); the change is the explanation.
- Nothing carries a real brand, logo, company name or real map. Signs say what a place is ("Bäckerei"), never who owns it.

## Type

Plus Jakarta Sans (OFL, shipped in `kit/fonts/`, latin and latin-ext): a geometric grotesk with open counters that stays crisp small and sets heavy headings without shouting.

| Role | Weight | Size (vmin) | Notes |
| --- | --- | --- | --- |
| Title | 800 | 9 to 11.5, fitted | Tracking −0.035em, line height 0.98, accent line in `--signal` |
| Heading of a block | 800 | 6 to 7.4, fitted | Tracking −0.03em |
| Statement | 750 | 6 | One sentence, accent words in `--signal` |
| Kicker | 700 caps | 2.1 to 2.6 | Tracking 0.2em, `--muted` |
| Subtitle, small print | 500 | 2.9 to 3.6 | `--muted` |
| Pin caption | 750 caps | 1.75 | Tracking 0.16em, over the rule |
| Pin number | 500 | 4.2 | Unit at half size, 600, `--muted`; in `--signal` for the one that matters |
| Pin word (a step's name) | 750 | 3.6 | |
| Words on planes | 800 / 750 caps | by world size | Numbers on plinths, floor numbers, inscriptions tracked 0.18em |
| Chart values, grid | 600 | 3.6 / 1.8 | Highlight value 750 in `--signal` |

- Text goes in three places only: the heading in the free corner the world leaves (top left), labels on leaders, and words set on the world's planes. Nothing is printed over the world without a card.
- A label is a caption of at most two words over a number with its unit, or one to three words for a step. Numbers in the film's locale ("70.000", "1.600 t"), with real umlauts and ß.
- Accent words are marked `*word*` in props.

## Motion

- **Arrivals**: tiles rise from 6 to 8 m below with a small overshoot (0.5 s); buildings and machines grow from the tile, staggered by 0.08 s; trees pop; heading words rise out of a mask line by line.
- **Pins** draw on in about 1.1 s: the ring springs, the leader climbs, the rule runs out, the words rise out of the rule. They sink in reverse.
- **The flow**: the route draws itself behind a pulsing head; dashes march along it and chevrons point the way at 2.4 m/s; goods follow at the flow's pace and change at each station; each station comes into colour as the head arrives, and its pin rises.
- **Numbers count** (2.4 s, ease out) and their plinth or bar grows with them.
- **The camera** drifts slowly on a title (0.45 to 0.9 m/s along the diagonal), dives to the start of a flow, rides its head and pulls back to show the whole way; in tall and square frames it rides a line station by station. Zooms are in log space. It never rotates.
- **Ambient**: smoke puffs, turbines turn, water ripples, people walk and queue, cars and trams move along their roads, forklifts shuttle, clouds drift with their shadows on the tiles. No frame is frozen.
- **Exits** (`out` prop on every block): the type slides up out of its mask, last line first, while the world sinks tile by tile over 0.7 s.
- Every value comes from `time`; no CSS animation, no `Math.random()`, no state between frames.

## Blocks

Copy a block into `scenes/` under a meaningful name, then change its props or its code. Every block works at 16:9, 9:16 and 1:1, takes `out` (the second it leaves, 0 to hold to the cut) and reports its main things as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Title: the stations of a chain on the diagonal (a zigzag column in tall frames), the flow already running, two pins; frame 0 is the full picture | `kicker`, `title`, `subtitle`, `stations`, `pin1`, `pin1At`, `pin2`, `pin2At` |
| `blocks/statement.html` | One sentence over a picture-book street: houses and a shop with its sign, people queueing at its door, a crossing, a tram, trees | `kicker`, `statement`, `sign` |
| `blocks/number.html` | One number standing as a monument on a plinth in a square, counting up, its unit cut into the plinth, people around it | `kicker`, `value`, `decimals`, `unit`, `caption`, `countFor` |
| `blocks/steps.html` | A process as a production line in a hall cut open: one machine per step, step numbers painted on the floor, the step's name on a pin; the camera rides along in tall and square frames | `kicker`, `title`, `steps`, `label`, `machines`, `per` |
| `blocks/chart.html` | Bars as solids on an isometric plinth with a back wall of grid lines; values count, one bar in `--signal` | `kicker`, `title`, `labels`, `values`, `unit`, `decimals`, `highlight` |
| `blocks/place.html` | A place as an island map: town, river, rail, fields, a market square, a marker that drops onto it, north arrow and scale bar | `kicker`, `name`, `note` |
| `blocks/flow.html` | The signature: a flow runs through the world station by station, the camera riding its head, each station coming into colour with its pin; then the whole way at once | `kicker`, `title`, `stations`, `stops`, `travel` |
| `blocks/outro.html` | End card: the stations float in and the whole way lies under the closing line | `line`, `sub`, `stations` |

Pins take `Caption | number unit` (for example `Lager | 48 h`). Times in a block are seconds from the clip's start, so retiming a clip in Studio keeps its choreography.

## Kit

| File | What it holds |
| --- | --- |
| `kit/iso.js` | The medium: `Iso` (camera, `P`/`unP`, `add`/`flush` with the depth sort, layers, focus dimming, `box`, `prism`, `cyl`, `cone`, `tube`, `ball`, `line`, `disc`), `Parts`, `tones`/`toneOf`, path helpers `pathLength`, `along`, `subpath`, easing `smooth`, `outCubic`, `inOut`, `back`, seeded `hash` |
| `kit/motifs.js` | `PAL` and the things: `tile` and ground paint (`flat`, `water`, `road`, `crossing`, `rail`, `field`, `paving`, `footpath`), buildings (`house`, `block`, `tower`, `factory`, `warehouse`, `barn`, `silo`, `greenhouse`), energy, logistics and machines, vehicles, nature and furniture, people (`person`, `walker`, `queue`), goods (`parcel`, `token`) |
| `kit/stations.js` | Whole stations on one tile (`station`, `HEIGHT`), `chain`, `snake`, `layoutBoxes` (a layout's boxes before it is drawn, to fit the camera), `bridge`, `corner`, `STAGES` |
| `kit/graphic.js` | The infographic layer: `page`, `veil`, `pin`, `placePin` (picks a leader that keeps the words in the frame and clear of type, other pins and the world), `pinText`, `parsePin`, `onPlane`, `plinth`, `route`, `airRoute`, `tokens`, `arrived`, `isotype`; the camera's helpers `extent`, `view`, `viewOn`, `blendViews`, `look`, `fit`, `clear` (slides the world off the type), `wordsBox`, `inside` |
| `kit/kit.js` | blank's helpers (`splitWords`, `fitText`, `between`, `count` …), `fontsReady` for Plus Jakarta Sans, `bySize` (rebuilds the canvas when the format changes), `glide` |
| `kit/theme.css` | Tokens, the font, type classes (`.title`, `.head`, `.statement`, `.kicker`, `.sub`, `.pin`, `.plane`, `.tick`, `.val`, `.mapnote`) |

## Don't

- Perspective, a turning camera, the 2:1 pixel-art angle or any angle but 30°.
- Outlines round solids, gradients on faces, textures, photographs, glow.
- Orange on anything but the flow and the one thing that matters; two orange ideas in one frame.
- Things off their tile: a car driving into the void, a person standing on the page, a cloud's shadow on the page.
- Labels without a leader, labels over the world without a card, more than four pins at once.
- A heading over the world: the world leaves the corner free (`clear`), or fades under it (`veil`).
- Real brands, logos, company names, real maps or real people; signs say what a place is, not who owns it.

## Pitfalls

- **Pins that jump.** A leader chosen on a moving camera flips side from one frame to the next. Choose it on a camera at rest (the title keeps a still copy of its camera), or on the view the camera will have when the pin stands, with `shifts` for where the camera carries it while it stands (the flow does this).
- **Pins cut by the frame.** Check only the label's box against the frame; the leader may start anywhere. While the camera rides, let a pin sink before its words reach the edge (`inside`), and let one ride pin go before the next one rises.
- **Labels hanging beside their thing.** A label below its anchor needs a leader longer than the label is tall, or it ends up next to the ring; `placePin` skips those.
- **Stacked labels.** `.pin` and `.plane` must be absolutely positioned (they are in `theme.css`); in a plain `div` they pile up in the top-left corner.
- **A world under the heading.** A camera riding a long hall carries its far end under the heading in square frames: the steps block lays the page back over it with `veil`, which repaints the lattice too, so no hole shows.
- **Signal leaks.** An orange shirt in a crowd or an orange car reads as the highlight. `PAL.shirts` has no orange; keep it so.
- **Things before their ground.** A lamp or a bench drawn while its tile is still rising stands in the air; gate everything on a tile by the tile's rise.
- **Vehicles off the tile.** A looping car leaves the tile and drives through the void; draw vehicles only while they are on their road (`on`).
- **Shadows on the page.** A cloud's shadow is clipped to the tile it falls on; on the page it reads as a stain.
- **Too dense a grid.** A chart's grid step comes from a short list of round steps (1, 2, 2.5, 5, 10 times a power of ten) for about five lines; more reads as a pattern.
- **Small worlds in tall frames.** Fitting every station of a long chain into 9:16 makes them tiny: fit the stations that carry pins and let the rest run on out of the frame; in steps and flow, ride along instead.
- **Map furniture on the map.** Where the island reaches the corner, the north arrow and scale bar sit on a card, inside the safe margin.

## Lineage

Inspired by the Isometric Infographic and Isometric People Scene styles of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of them is reused.
