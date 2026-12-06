# lidar-survey: art direction

The land as a laser measured it. An aircraft or a tripod sends out pulses of light and times their echoes, and what comes back is not a picture but a cloud: millions of small round beads in space, each one a place where light hit something and returned. There are no surfaces, no textures and no sun; a tree is the beads on its crown and a few on its trunk, a house is its roof and a thin rain of points down its walls, water is almost nothing because it swallows the beam. Colour is always a reading: height above the sea, the class a point was sorted into, the strength of its echo, which echo of a pulse it was, the bare ground in hillshade, the difference between two flights. Depth comes from eye-dome shading, a darkening wherever a bead lies behind its neighbours on screen, so ridges, roofs and banks stand out without any lamp. The film moves the way a survey does: points arrive as the flight passes over and glow for a moment; a cut sweeps through the cloud and changes what it shows (the trees fall away and the ground beneath appears, last year's flight gives way to this year's); a slab is lifted out and drawn side-on in a profile window. Over the picture lie the surveyor's instruments in thin warm-white lines: registration crosses, a line of small print in each corner, a scale bar and a north arrow that read the real camera, the legend of the colouring in use, markers with leaders and readings. The laser's orange is kept for what the instrument is pointing at. For geography and geology, archaeology under forest, landslides, floods and coasts, forests and their trees, towns and buildings measured from above: anything where the shape of the ground is the story.

Beside its neighbours: `blueprint` draws a machine with white lines on blue paper, flat, orthographic and by hand; here nothing is drawn, every dot is a measurement, and the camera flies through the land in perspective. `lowpoly-island` builds a little world of faceted solids lit by one sun at an hour of the day; a point cloud has no faces and no time of day, and its colours are data, never paint. The map presets explain with cartography (roads, borders, routes and names on a flat map); here there is no map and no tile, only the measured ground, and a label is a reading at one point of the cloud. The white-model presets show their subject as clean solid models in soft light; nothing here is solid, and nothing casts a shadow.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a point-cloud viewer on a surveyor's screen: the whole picture made of separate round beads, small enough that a roof or a crown reads as a shape but large enough that the gaps between scan lines do not; one colouring at a time (two only where a cut divides them), with its legend on screen; edges and steps shaded by eye-dome shading rather than lit; the dark of the viewer around the survey tile; a scale bar and a north arrow that agree with the camera; orange only on the laser, the cut, a marker or the one word that matters. A frame fails if anything looks like a surface (a mesh, a texture, a photo, a map tile), if colours appear that no colouring would give, if beads blur into a smooth gradient or scatter into dust, if the instruments outshine the cloud, if a marker points at empty air, or if any of it resembles the interface of a real scanner or viewer.

## Palette

The picture's colourings, in `kit/cloud.js`; every block uses one or two of them and shows its legend.

| Colouring | Stops | Use |
| --- | --- | --- |
| Height | `#1a3f66` `#1d6b8a` `#2f9e8a` `#9fcb8c` `#ecd9a6` `#fffaf1` | The default: low ground deep blue-teal, through sea green and sage to the warm white of the tops. The scene's `ramp.lo` and `ramp.hi` set the range. |
| Canopy | `#2a3b2c` `#2f6b45` `#4fa55c` `#a6d65b` `#f4f1a1` | Height above the ground, for forests: dark moss to lime, the tallest crowns pale. |
| Class | ground `#cfb68e`, low vegetation `#b5dd76`, high vegetation `#46a866`, building `#ec6f5a`, water `#4a9cf0`, wire `#fff07a`, road `#868b90`, other `#e9e4da` | Each point as it was sorted. The preset's own colours, soft enough to sit together. |
| Returns | single `#c9ccd0`, first `#ff9a4d`, intermediate `#ffd166`, last `#47b5ff` | Which echo of a pulse a point was: first on the crowns, last on the ground. |
| Intensity | `#2b2a27` to `#ece6da` | The strength of the echo, in warm greys. Every other colouring takes a little of it as its grain (`texture`). |
| Hillshade | `#1b2023` to `#f3eee4` | The bare ground lit from the north-west, for what lies under the trees. |
| Change | loss `#ff4d3d` `#f08a5d`, none `#9aa3a6`, gain `#5fa8e8` `#3d7bff` | Two flights subtracted. In the picture, ground that did not move shows its hillshade; the colour comes in with the change. |

The viewer and the instruments, tokens in `kit/theme.css`:

| Token | Value | Role |
| --- | --- | --- |
| `--void` | `#05090b` | The viewer's dark; the film's `background`. The picture runs from `#020405` at the top to `#0a1114` at the foot. |
| `--ink` | `#f2efe8` | Warm white: hairlines, bright readings, sentences. |
| `--soft`, `--dim`, `--faint` | ink at 78, 52 and 26 % | Small print, ticks and rules that step back. |
| `--laser` | `#ff6b3d` (the scene's `accent`) | The laser's sheet of light, the cut, markers that matter, the marked word, a unit. Never decoration. |
| `--plate` | `rgb(4 8 10 / 62%)` | The plates behind legends and the profile window. |

Freshly measured points glow `#ffd2a8` for a moment, and so does the cut.

## The medium, and how the kit makes it

`stage(canvas, {width, height, seed})` in `kit/cloud.js` is the viewer, one WebGL2 renderer.

- The land is made in code (`kit/land.js`): a `World` with a ground function, water, trees (conifers and broadleaves with ragged crowns), buildings (gable, hip, spire and flat roofs), roads with their paint, power lines on pylons. Then `W.fly({along, across, pen, ...})` flies the survey over it: lines of pulses across the swath in a zigzag, each pulse returning one to four echoes (the first on a crown, intermediate ones in it, the last on the ground when the canopy lets it through), every echo with its class, intensity, return number, scan time, hillshade, height above the ground and change. Walls, pylons and wires, which pulses from above barely see, get a thin rain of points. Places ready to use: `valley` (a river valley with a village, a church, a bridge, woods and a power line), `tree` (one tree scanned from a tripod), `forest` (a stand with a champion tree), `relic` (a wooded hill over a ring fort, hollow ways, field banks and charcoal platforms), `slope` (a hillside between two flights, with a slide), `town` (an old town by its river).
- `S.cloud(pc)` uploads a place once. A frame draws it as round beads of a fixed size in metres (`size`, usually the place's `spacing`), held between a minimum and maximum in pixels, rendered at four samples per pixel so they stay round.
- The colourings blend by weights (`mode: {class: 0.85, height: 0.15}`), so one can turn into another.
- `scan: {t, glow, reverse}` shows only what the flight has measured by `t` (0 to 1 along the flight); the newest points glow and swell. Reversed, the flight takes them back.
- A cut divides the cloud into two states, `a` and `b`, each with its own colouring, visible classes and bead size: `cut: {normal, d, band, glow}`. Hiding `high` and `low` in one state takes the trees away. `morph` shows the earlier flight in state `a` (each point lowered by its change).
- A slab (`slab: {a, b, half}`) lifts a band of the cloud out; `profile: {rect, s, y}` draws that band again side-on in a window on the frame, scaled to fit.
- Eye-dome shading over the depth buffer, a glow from the hot points, a dark ground with a faint glow, fog with distance where asked, a vignette, grain. `S.camera({at, az, el, dist, fov, shift})` orbits a point; `shift` moves the picture in the frame so the land can stand beside the words. `S.project`, `S.metresPerPx` and `S.bounds` give the instruments what they read.

The instruments (`kit/hud.js`) are SVG and HTML over the canvas, crisp at any size, every hairline with a dark keyline under it so it reads over bright points.

## Shapes, light and depth

- Beads, never surfaces. Their size follows the place's point spacing: big enough to close the scan lines, small enough that a ridge tile or a branch can be counted. Where a cut takes the trees away, the ground behind it gets larger beads, because the canopy left gaps.
- The scan lines may show; that is how the instrument works. Holes where the canopy stopped the beam, sparse water, the thin walls of houses are kept: they are the medium.
- Depth comes from eye-dome shading and perspective. No lamp, no shadow, no ambient occlusion; the hillshade is a colouring of the ground, computed from the measured terrain.
- One survey tile per frame, seen from a camera that moves slowly and never cuts inside a block. Around the tile is the viewer's dark.
- The laser is a thin sheet of orange from the sensor to the line it is measuring, fading towards the sensor, with a few rays in it and the hit line bright. It appears while the instrument is measuring and nowhere else.
- Instruments are hairlines in warm white: registration crosses in the corners, scale bar with alternating segments, a north arrow with shaft and head, legends on dark plates, markers as a ring with a cross and a leader rising at sixty degrees to a label and a reading. Lines and plates stay at the edges or point at something.

## People, places and things

Ground and what stands on it: river valleys, hills and slides, coasts and floodplains, forests and single trees, towns and villages, churches, bridges, power lines, roads, earthworks and ruins under the trees. All of it is generated in code; no real survey data, no map tiles, no satellite or aerial photographs, and a real place's name is a label on a generated town, not its true plan. People are not scanned and not shown; a survey records a world without them. A new place starts from its ground function (where it is high and low, what has moved), then what stands on it, then how the flight crosses it.

## Type

Three faces that come with the tool: Geist for words, JetBrains Mono for readings, Jost for capitals.

- Readings and small print: JetBrains Mono 400 and 700 in `--soft` or `--ink`, tracked 0.04 em, with the language's decimal mark and digit grouping (`num()`, `grouped()`); units in the same face.
- Kickers and labels (`.kicker`, `.label`): Jost 500 capitals, tracked 0.14 to 0.2 em; the kicker with a small laser-orange square in front.
- Sentences (`.say`): Geist 500 in `--ink`, the marked word in `--laser`. They arrive word by word out of a slight blur.
- Titles (`.title`): Geist 250, large and close-set, the marked word in `--laser`.
- Numbers to keep (`.big`): Geist 200 with tabular figures, the unit small in mono and laser orange.
- Names of places (`.name`): Geist 250, fitted to their line.
- Sizes in vmin: titles 7.6 to 9.2, statements and captions 4.4 to 6, numbers 15 to 20, lists 2.6 to 3.4, labels on markers 1.5 to 1.9, small print 1.35 to 1.5.

## Motion

- Measure, hold, change, take back. A block opens with its points arriving as the flight (or the tripod's sweep) passes, the newest glowing; it holds while the camera turns a degree or two a second; a cut sweeps across to change the colouring or take the trees away; at `out` the flight runs back and the points go with it.
- Everything starts already under way: the scan is past a third of its run at the first frame, and words start a moment before the clip, so the first frame is a picture.
- The instruments arrive with the points: the corner crosses open, the small print, scale bar and legend fade in, markers draw their ring, then their leader, then their words, only after the scan or the cut has reached what they point at.
- Readings count with the scene: the point counter with the scan, a measured height with its measure line, the legend's title with the colouring.
- Everything is a function of the clip's time; nothing is random or carried from frame to frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title over a valley that the flight is measuring: the camera rides behind the flight, the laser's sheet sweeps the land, the points arrive coloured by height | `kicker`, `title`, `accent`, `out` |
| `blocks/statement.html` | One sentence beside a single tree scanned from a tripod: the sweep goes round the station and the tree fills in branch by branch, a counter runs | `kicker`, `text`, `source`, `accent`, `out` |
| `blocks/number.html` | One measured number: a stand of forest in canopy height, a slab through its tallest tree drawn side-on in a profile window, a measure line from ground to top as the number counts up | `kicker`, `value`, `decimals`, `unit`, `label`, `note`, `accent`, `out` |
| `blocks/steps.html` | Two to four steps as the survey's own colourings: intensity, return number, class, then the bare ground, each change sweeping across as a cut while the list and the legend follow | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `accent`, `out` |
| `blocks/compare.html` | Before and after: two flights of a hillside, a cut sweeping from the earlier to the later one; behind it the change over the hillshade, loss in red and gain in blue, each with a marker | `kicker`, `caption`, `before`, `after`, `loss`, `lossLabel`, `gain`, `gainLabel`, `accent`, `out` |
| `blocks/place.html` | A town by its river in class colours: the camera comes down out of the map view, a marker finds the tallest building, the name stands beside it like a survey's title block | `kicker`, `name`, `detail`, `coords`, `mark`, `markValue`, `accent`, `out` |
| `blocks/canopy.html` | Signature: the forest taken away. A cut sweeps across a wooded hill and leaves the bare ground in hillshade: a ring fort, hollow ways to its gate, field banks, a charcoal platform, each marked as the cut passes, and a profile across the ring | `kicker`, `title`, `f1`–`f4`, `f1v`–`f4v`, `accent`, `out` |
| `blocks/outro.html` | The last line beside the valley seen from above; at `off` the flight runs back over it and takes the points with it | `kicker`, `line`, `sign`, `off`, `accent`, `out` |

`*word*` marks the laser-orange word. Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from the place and from what a surveyor would want to see in it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/cloud.js` | The viewer: `stage()` with `cloud`, `camera`, `render`, `project`, `metresPerPx`, `bounds`, `box`; the colourings `mode`, `classes`, `RAMPS`, `rampCss`, `CLASS`, `CLASS_HEX`, `RETURN_HEX` |
| `kit/land.js` | Land in code and the flight over it: `World` (`tree`, `building`, `road`, `powerline`, `top`, `fly`), `Field`, `noise`, `fbm`, `rng`; the places `valley`, `tree`, `forest`, `relic`, `slope`, `town` |
| `kit/hud.js` | The instruments: `hud()` with `instruments`, `frame`, `scale`, `north`, `ramp`, `swatches`, `scrim`, `fan`, `marker`, `measure`, `poly`, `profile`, `note`, `say`, `line`; `num`, `grouped`, `WORD`, `lang` |
| `kit/m.js` | Small maths: `M` (matrices), `v3`, `clamp`, `mix`, `smooth`, easing, `lin` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `splitWords` and more |
| `kit/theme.css` | The tokens, the canvas `.cloud`, the instruments `.hud`, the words `.say`, `.title`, `.kicker`, `.label`, `.code`, `.sub`, `.big`, `.name` |

A new scene: in `once()`, `const S = stage(canvas, {width, height, seed})`, `const I = hud(svg, words, S)`, a place from `land.js` (or a new `World` and its `fly()`), `const C = S.cloud(pc)`, and a layout per format from `S.F` with a camera and a place for the words. Every frame: the scan's progress, `S.camera({...})`, `S.render(cam, {clouds: [{cloud: C, scan, mode (or a, b and cut), size: pc.spacing, ramp: pc.ramp}], profile, look, time})`, then `I.begin()`, a `scrim` where words must stand on the cloud, `I.instruments({cam, tl, tr, ramp or swatches})`, markers at `S.project(cam, point)`, `I.end()`, the words with `I.say()` and `I.line()`, and `{ actors: [...] }` through `S.box()`. Set `--laser` from the `accent` prop so the instruments follow.

## Don't

- No meshes, textures, photographs, map tiles or real survey data; every point comes from `land.js`.
- No interface, logo, colour scheme or typeface of a real scanner, viewer or GIS program.
- No colours outside the colourings; no rainbow ramp; orange is the laser's and nothing else's.
- No lamp, shadow or reflection; depth is eye-dome shading and the hillshade is a colouring.
- No scale bar, north arrow or reading that the camera and the place do not produce.
- No people in the cloud.
- No randomness at render time: every point is generated once from a seed.

## Pitfalls

- `Math.exp(-(x) ** 2)` is a syntax error in JavaScript; the land uses a small `gs()` helper.
- The title's first camera looked across the tile's cut edge with a rainbow of height and hard scan stripes: the camera now rides behind the flight looking down the valley, the height ramp is calm, and the flight lines carry jitter.
- The laser's sheet drawn solid read as a brown curtain: it is a gradient from the hit line that is gone a third of the way to the sensor, with faint rays.
- Words that started at the clip's start left the first frame empty: they start a quarter of a second before it.
- A north arrow drawn as a lone triangle read as a cursor: it has a shaft, a head and an N.
- The tripod's sweep began behind the tree, so the first second showed bare ground: the sweep starts at the tree.
- Short scale bars ran their labels into each other: the middle label goes when the bar is short.
- Orange readings with an orange outline melted into blobs: every text in the instruments has the same dark keyline.
- A cut sweeping the wrong way left the previous colouring visible behind it: the new state always grows behind the cut.
- With the trees taken away, the ground had holes and stripes: the flights penetrate more, the lines are denser, and the beads behind the cut are larger.
- The change between two flights as flat grey looked like a dirty carpet: unchanged ground shows its hillshade, and the slide has a ragged scarp, a chute and a lobe, not boxes.
- Hollow ways that led nowhere did not read as tracks: they start at the fort's gate. A marker under the legend and a profile window over a find were moved.
- A town on a straight grid with every house in place looked like a game board: blocks are skewed, a few plots are empty, trees fill the gaps, class colours are softened.
- In 9:16 and 1:1 the place name stood on bright points and the step list on tree tops: a `scrim` fades the cloud under them.
- In 9:16 the outro's valley ran across the frame and was cut on both sides: in the tall frame the valley runs up the picture.
- Pylons and wires continued past the survey tile into the dark: they are clipped to the tile like everything measured.

## Lineage

Inspired by the LiDAR Survey style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
