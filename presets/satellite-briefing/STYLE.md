# satellite-briefing: art direction

Pictures taken from orbit, pinned to an analyst's briefing board. Every scene shows one flat plate, a view straight down onto the land as a sensor recorded it, and around it the things an analyst adds: crop marks, a graticule of latitude and longitude, a scale bar and a north arrow, the pass's line of data, and marks in signal yellow that box, count, trace and measure. The land is invented and grown in code. It is one valley, 64 km across: a glacier under the peaks in the north-west, the lake that fills where the ice has gone, a gorge, a village in a green valley, forested hills, a plain of fields with a market town, a port town at the river's mouth and a delta with marshes, a lagoon and a plume of silt in the sea. Every scene looks at the same valley, so a film can come back to one place at another scale, in another year or in another band. Nothing in the picture is painted: the renderer grows height, cover, water and towns from the valley's skeleton, then computes what each place reflects in six bands, from blue to shortwave infrared, for the year and the time of year asked, under one sun, with cumulus and their shadows, haze and a sensor's fixed grain. The same picture can then be shown the ways analysts show it: true colour, colour infrared, shortwave infrared, a vegetation index, surface temperature, the lights at night or one band alone. For climate and glaciers, water and rivers, farming and land use, towns that grow, geography, and anything that is easiest to understand from above.

Beside its neighbours: `map-explainer` flies over a globe and dives onto maps; here there is no globe and no map, only a sensor's flat picture with its resolution, its date and its bands, and the camera never tilts except when the band stack comes apart. `radar-documentary` sweeps a round scope with echoes on the dark; the scan here is a straight line that writes a picture of reflected sunlight, and the frame is a rectangle on a board. `lidar-survey` also looks down on land made in code, as a cloud of measured points shaded by their neighbours; here the land is a continuous picture in true and false colour. `thermal-camera` shows heat in false colour through a hand-held camera; the temperature here is one of seven ways to show the same picture from orbit.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a briefing: one picture straight down, in a rectangle with crop marks on the board's blue-black; one resolution, one date and one way of showing the bands, named in the data line over the plate; a scale bar and a north arrow that agree with the picture, graticule lines at round minutes of arc; marks in yellow with solid tags and dark type, change in red, every line with a dark keyline; the words beside the plate (16:9) or under it (9:16, 1:1), never over the picture; and the small print under the plate saying that the picture is simulated and the land generated in code. A frame fails if the picture reads as a map (flat colours, outlines, names written into the land), if the view leans except in the band stack, if a globe or the curve of the Earth appears, if a scale bar disagrees with the picture, if a colour appears that the mode cannot give (green plants in colour infrared, blue water in the lights at night), if words lie over the picture, if the small print is gone, or if anything resembles a real satellite's product, a mission's band numbers, a map service or a real place's photograph.

## Palette

The mode is the palette (`look.mode` in `kit/earth.js`):

| Mode | What shows | Used in |
| --- | --- | --- |
| `true`, true colour | The red, green and blue bands as an eye would see them: forest dark green, fields in strips from green to straw, rock grey and warm in the light, snow white, glacier ice blue-grey with crevasses and debris, the lake turquoise with milky silt, roofs red and grey | title, statement, number, steps, compare, place, outro |
| `infrared`, colour infrared | Near infrared as red, red as green, green as blue: healthy plants bright red, water black, towns and rock cyan-grey, bare fields brown | bands (default) |
| `swir`, shortwave infrared | Shortwave 1, near infrared and red: plants green, dry soil orange, rock and towns lilac, water black, snow and ice cyan | bands (`combo: swir`) |
| `ndvi`, vegetation index | Water dark blue, rock and bare soil brown, sparse growth straw, dense growth deep green | any new scene |
| `thermal`, surface temperature | Cold violet through magenta and orange to warm white: snow, ice and the lake cold, sunlit slopes and towns warm | any new scene |
| `night`, lights at night | Towns in sodium amber with white-hot cores, roads as strings of dots between them, the ground faintly moonlit | outro (behind the terminator) |
| `band`, one band | One band in grey, tinted with its own colour on a band plate | bands |
| `grey`, panchromatic | One broad band in grey | any new scene |

The six bands, `BANDS` in `kit/earth.js`, each with the tint of its plate in the stack: blue 0.49 µm `#7fa6ff`, green 0.56 µm `#7dffa1`, red 0.665 µm `#ff7d6e`, near infrared 0.84 µm `#ffb7d8`, shortwave 1 at 1.61 µm `#ffd27a`, shortwave 2 at 2.19 µm `#ffe8b3`. They are named by name and wavelength, never by a mission's band numbers.

The board and the marks, tokens in `kit/theme.css`:

| Token | Value | Role |
| --- | --- | --- |
| `--void` | `#06090c` | The board's blue-black; the film's `background`. |
| `--ink` | `#eef1ec` | Words, readings, the plate's edge and instrument lines. |
| `--soft`, `--dim`, `--faint` | ink at 78, 52 and 24 % | Small print, graticule labels, ticks and tracks that step back. |
| `--mark` | `#ffd23f` (the scene's `accent`) | The analyst's marks: boxes, pins, traced outlines, measured lines, tags, the scan's front, the kicker, the marked word. Never inside the picture's colours. |
| `--change` | `#ff5a45` | What was lost or changed: the hatched ring between two outlines, a change tag. |
| `--keyline` | `rgb(4 7 10 / 66%)` | The dark edge under every line and small text, so it holds over snow and over water. |
| `--tagink` | `#0b0f12` | The type inside solid tags and on the active step. |

## The medium, and how the kit makes it

`stage(canvas, {width, height})` in `kit/earth.js` is the sensor, one WebGL2 renderer.

- `kit/land.js` holds the valley's skeleton in kilometres (x east, y north): the river as a spline with its valley width and the distance along it, side streams and delta arms, roads, towns with their founding year, the lake's basin and the glacier's snout through the years (1850 to 2025, and on to 2100 as an invented projection). `VALLEY.at` names the places (`head`, `glacier`, `lake`, `gorge`, `village`, `mouth`, `market`, `port`, `apex`, `delta`, `lagoon`, `fields`, `hills`, `peaks`), `VALLEY.alongRiver(s)` gives the point `s` km down the river, `VALLEY.snoutAt(year)` the snout, `VALLEY.glacierOutline(year)` the tongue's outline as an analyst would trace it and `VALLEY.area(points)` its area in km².
- `S.earth(VALLEY, {rect, size})` grows the land once per scene, on the graphics card, over the ground rectangle the scene will show (`S.groundOf(view, screenPoints, pad)` finds it), up to `size` texels (2048) along its longer side. The fields: height from eroded, warped noise that drains into branching valleys, carved by the river into a U in the mountains and a floodplain below, the lake's basin, the year each place came out from under the ice, forest, fields with their crop and their year, marsh, sediment in the sea, the distance to every river, road and town. Because the land is defined in world kilometres, any rectangle agrees with every other, so scenes cut together.
- A second pass lights it: the slope of every texel and its shadow under a high and a low sun (`SUN`: from 296°, 33° and 15° high).
- Every frame reads those fields and makes the picture: what every material (snow, ice, debris, rock, scree, forest, meadow, each crop by its stage, marsh, water with its silt, roofs, streets, sand) reflects in the six bands for the `year` and the `season`, the glacier's crevasses, ogives and moraines, clouds and their shadows, haze, the day and night line, then the mode, the tone curve and a grain tied to the ground. Detail below a texel is drawn in the frame itself (field strips, tree crowns, town blocks with their houses, courtyards, streets, churches and a market square, an old core and a green ring where the wall stood), so the picture stays sharp from 30 m down to half a metre a pixel, and `pixel` coarsens it to a named resolution.
- `S.view({at, km, turn, rect})` is the camera: `km` across the plate, `turn` in radians, `px` pixels per km for scale bars. `S.render(view, {earth, look, quads})` draws it; `quads` draw parts of the land into other screen quadrilaterals, each with its own look (`S.quadOf` for a part of the plate, `S.stripOf` for a swath along a line, `S.plateOf` for a plate in 3D). `S.project` and `S.unproject` turn km into pixels and back; `S.box` makes actors.
- The look: `year`, `season` (the time of year, 0 to 1 from January), `mode` (a name or weights such as `{true: 0.5, infrared: 0.5}`), `band` and `tint`, `sunAz`, `sunEl`, `lowSun`, `clouds` (cover 0 to 1), `drift` (km), `cloudHeight`, `haze`, `exposure`, `saturation`, `grain`, `scan` (`front`, `spread`, `glow`, `over`), `day` (`at`, `dir`, `width` of the terminator), `pixel` (metres), `mark` (dims everything outside a circle) and `background`.

The board and the instruments (`kit/hud.js`) are SVG and HTML over the canvas, crisp at any size. `board(S)` places the plate and the words for each format; `furniture()` adds the plate's edge, crop marks, graticule, scale bar, north arrow, data line and small print in one call.

## Land, light and scale

- The view is always straight down. Only the band stack turns plates in space, and it lies flat on the board before it ends.
- One sun, from the west-north-west, 33° high in summer and 15° in winter, so shadows fall to the east-south-east and relief reads the same in every scene.
- Resolution belongs to the picture: about 30 m a pixel for the whole valley, 10 m for the lake, 3 m for a town, half a metre for its streets. A zoom passes through those products step by step, each named in a tag, rather than enlarging one picture.
- Time is a property of the picture: `year` moves the glacier's snout along its history and lets the lake follow it, towns have only the streets built by then, crops ripen with `season`, snow comes down the slopes in winter.
- Clouds are fair-weather cumulus at most, their shadows offset from them; haze is light. No storms, no smoke, no disaster staged.
- One plate per scene, set beside the words in 16:9 and above them in 9:16 and 1:1; a comparison splits the same plate between two years along a swipe. The plate is never a circle, never a window with rounded corners and never full bleed.
- Marks belong to the analyst and sit over the picture: a box round an area of interest with corner brackets, numbered pins with leaders, a traced outline with its vertices, a hatched ring of what was lost, a measured line with end ticks, a ground track dashed ahead of the scan, the terminator dashed across the plate. Every mark has a solid tag in yellow (red for change) with dark mono type.

## People, places and things

The valley and what grows on it: ice, rock, forest, fields, water, towns, roads. No people, vehicles, boats or aircraft (at these resolutions they would be a few pixels), no satellites drawn in space, nothing military, no flags. The valley and its towns are invented, and their names are too (`Talmünde`); the default coordinates only anchor the graticule in the Alps. If a brief is about a real place, its name and coordinates may stand in the words and the data line, but the picture stays a simulation of a similar landscape and the small print stays under it; never present the generated land as a photograph of a real place. A new scene starts from a place in the valley (`VALLEY.at`, a distance along the river, a town), then the scale and the year that show it, then the mode, then the one thing the analyst will mark.

## Type

Three faces that come with the tool: Fraunces for what is said, Geist for small words, JetBrains Mono for everything the instrument reads.

- Titles (`.title`), statements and closing words (`.say`), place names (`.name`) and numbers (`.big`): Fraunces 600, set close, like a printed briefing book. The marked word (`*word*`) in `--mark`. Numbers with tabular figures, the unit small in mono and yellow.
- Subtitles, notes and list rows (`.sub`, `.steps`): Geist 400.
- Kickers (`.kicker`): JetBrains Mono 700 capitals in `--mark`, tracked 0.16 em, after a small square. Labels (`.label`): mono 700 capitals. Readings, the data line, graticule labels and small print: mono 400 in `--soft` or `--dim` with a keyline; tags mono 700 in `--tagink` on yellow. Numbers use the language's decimal mark (`num()`, `grouped()`), units in the same face.
- Sizes in vmin: titles 6.4 to 8.4, place names 5.8 to 8.6, numbers 12 to 18, statements and closing words 3.9 to 6.2, list rows 2.4 to 3.4, subtitles 2.2 to 3.1, kickers 1.6 to 1.7, labels 1.5 to 1.7, tags 1.15 to 1.2, small print 1.0 to 1.15.
- Every word on the board comes from a prop and is marked with `data-prop`, so it can be edited in Studio; words in the instruments come from `WORD()` in German or English by the page's language.

## Motion

- The title opens with the scan already writing: the swath runs along the valley, its front a yellow line with the line number and the time, the colours of the three visible bands a moment apart at the front, the ground track dashed ahead, and the land appears behind it line by line.
- Inside a plate the camera only drifts, slowly, as on a pass, and clouds drift a little faster; nothing shakes, and nothing in the land moves except what time changes.
- A zoom is a change of product: the steps of `place` pass 30, 10, 3 and 0.5 m, the picture coarsening to each until the next one is reached; the steps of `steps` fly from place to place with a small lift between.
- Marks arrive after what they point at: an outline traces itself, its vertices follow, the hatching fills, and the tag shows when the line is complete; a number counts while its outline is drawn.
- Change is shown by time, never by morphing the land: the swipe between two years, two outlines, the terminator crossing the plate.
- The signature: the six bands come apart into a stack of tinted plates, each named with its wavelength, three of them take their places as red, green and blue, the stack closes, the scan writes the combination over the top plate and the plate tips flat onto the board as false colour.
- At `out` the picture dims to the board and the words leave. The outro lets evening cross the plate: the terminator comes in from the east and settles, the towns behind it light up, and the next pass is announced.
- Everything is a function of the clip's time; nothing is random or carried from frame to frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title beside a swath being scanned along the valley from the glacier down, with the pass's data and the honest small print | `kicker`, `title`, `sub`, `pass`, `date`, `coords`, `accent`, `out` |
| `blocks/statement.html` | One sentence beside the glacier's snout and the lake, an area of interest boxed with its tag | `kicker`, `text`, `source`, `detail`, `accent`, `out` |
| `blocks/number.html` | One number from a measurement: two outlines of the glacier traced, the ring between them hatched as lost, the number counting with the tracing, a legend | `kicker`, `value`, `decimals`, `unit`, `label`, `before`, `after`, `accent`, `out` |
| `blocks/steps.html` | Up to four steps as places down the river (glacier, lake, market town, delta), the camera flying from one to the next, the river traced, numbered pins, the list beside | `kicker`, `title`, `step1`–`step4`, `per`, `accent`, `out` |
| `blocks/compare.html` | Before and after as one plate split between two years by a swipe that moves, the distance between the two snouts measured | `kicker`, `text`, `source`, `before`, `after`, `accent`, `out` |
| `blocks/place.html` | Where something is: from the whole valley down to the streets of the port town through four resolutions, a reticle, the old core boxed, the name and coordinates | `kicker`, `name`, `coords`, `note`, `detail`, `accent`, `out` |
| `blocks/bands.html` | Signature: the six bands as a stack of plates, three of them assigned to red, green and blue, closed and scanned into one false-colour picture that lies down on the board with its key | `kicker`, `text`, `combo` (`infrared`, `swir` or `true`), `accent`, `out` |
| `blocks/outro.html` | The last words while evening crosses the plate and the towns light up; the next pass | `kicker`, `text`, `next`, `accent`, `out` |

`*word*` marks the word in the marker colour. Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from a place in the valley, a scale, a year and a mode.

## Kit

| File | What it holds |
| --- | --- |
| `kit/earth.js` | The sensor: `stage()` with `earth`, `groundOf`, `view`, `render`, `quadOf`, `stripOf`, `plateOf`, `project`, `unproject`, `box`; `modes`, `BANDS`, `SUN` |
| `kit/land.js` | The invented valley: `VALLEY` with `at`, `main`, `towns`, `roads`, `lake`, `snout`, `alongRiver`, `snoutAt`, `glacierOutline`, `area` |
| `kit/hud.js` | The board and the instruments: `board`, `furniture`, `hud()` with `frame`, `plate`, `graticule`, `scale`, `niceKm`, `north`, `meta`, `box`, `pin`, `measure`, `area`, `ring`, `swipe`, `legend`, `ramp`, `track`, `timeline`, `tag`, `path`, `note`, `say`, `line`; `num`, `grouped`, `WORD`, `anchor`, `dms`, `lang` |
| `kit/m.js` | Small maths: `clamp`, `mix`, `smoother`, easing, the matrices `M` for the band stack, `lin` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `splitWords` and more |
| `kit/theme.css` | The tokens, the canvas `.view`, the instruments `.hud`, the words `.say`, `.title`, `.kicker`, `.code`, `.label`, `.sub`, `.big`, `.name` and the list `.steps` |

A new scene: in `once()`, `const S = stage(canvas, {width, height})`, `const I = hud(svg, words, S)`, `const B = board(S)` for the plate and the words' column, the camera over the plate (`S.view({at, km, turn, rect: B.plate})`) and the land grown under the widest view the scene will show (`S.earth(VALLEY, {rect: S.groundOf(v, plateCorners, 0.5)})`). Every frame: `S.render(v, {earth: E, look: {year, season, mode, clouds, drift, haze, exposure: 1 - leave}})`, then `I.begin()`, `furniture(I, S, v, {plate: B.plate, geo: anchor(props.coords), data})` with the mode and the resolution in the data line (`WORD()` has the words), marks at `S.project(v, place)` for places from `VALLEY`, `I.end()`, the words with `I.say()` and `I.line()` in `B.col`, and `{ actors: [...] }` through `S.box()`. Set `--mark` from the `accent` prop so the marks follow. Grow the land once in `once()`, never per frame; a scene that zooms grows it for its widest view, and its finest detail is drawn in the frame anyway.

## Don't

- No real satellite picture, map tile, elevation model or photograph; no mission, agency or company name, no logo, no band numbers of a real instrument, no interface of real mapping or analysis software.
- No globe, no horizon, no tilted view of the land (the band stack is the one exception).
- No map in place of a picture: no flat colour areas, no borders, no place names written into the land. Names stand in tags and in the words.
- No words over the picture; tags only, short, in mono.
- No colour the mode cannot give, and no yellow or red inside the picture except the marks.
- No scale bar, resolution, date or reading that the view does not produce. The small print stays under every plate.
- No people, vehicles, weapons or disasters staged; no real place presented as this picture.
- No randomness at render time: the land comes from its skeleton and the clip's time.

## Pitfalls

- Every district of a town came out the same grey: the distance from the town's cell pattern came back in cell units and was read as metres.
- Half-transparent blocks hung at the town's edge like ghosts: a block is built or it is not, from one test at its centre.
- Streams crossed the towns as lines of stair steps: narrow streams are hidden where a town covers them.
- The title's swath ran off the grown land and its top was cut: each scene grows its own rectangle under what it shows (`S.groundOf`), and the land is defined in world kilometres, so it goes on past the map's edge.
- The scan's colour fringe was a thick rainbow with a dark gap: the bands are now a few lines apart, red at the front.
- The glacier looked like a plastic pipe: the ice is darker and flatter, with crevasses across the flow, ogives down it, moraines at its sides and debris on its lower tongue.
- The lake's shore had straight cuts where its basin met the valley: the basin now fades out smoothly.
- A comparison along a diagonal valley was hard to follow: the view turns so the valley runs from left to right and the swipe moves along it.
- Zooming into the town ended on the 3 m product, which showed no streets: the last step is forced to half a metre.
- Crossfading from the band plates to the combination made a purple mush: the scan writes the combination over the top plate, and the canvas keeps its alpha while it does.
- The names of the bands ran off the frame in 16:9 and 1:1, and the edges of lower plates crossed them: while the stack is open it sits up and to the left by an offset per format, all edges are drawn before any name, and each name hangs off the middle of its plate's right edge.
- The outro ended on a black plate, and the towns were solid yellow blobs: the terminator settles two fifths of the way across, the ground behind it keeps a faint moonlight and a blue hour, and the lights have grain, levels by district, halos and dotted roads.
- The scale bar's middle label said 3 on a 5 km bar: labels keep the decimals the number has.
- Square clearings in the forest read as artificial diamonds: they are gone; meadows only lie on valley floors.

## Lineage

Inspired by the Satellite Briefing style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
