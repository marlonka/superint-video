# radar-documentary: art direction

A science documentary told from one night at a receiving station. Outside, a dish of our own stands on a concrete tower in a storm: three sodium floodlights throw beams up through the rain, the ground is wet and mirrors every lamp, red aviation lamps burn on the subreflector and on a mast, a town glows far off under the cloud deck, and now and then lightning stands on the horizon and lights the clouds from inside. Inside, the station keeps its records: a radar scope where a beam sweeps round and leaves echoes that glow blue-white and fade to amber, a teleprinter that types its reports on a paper roll through a black and red ribbon, a survey sheet with contours on which a route is pinned and drawn in red pencil. Every picture is one of those three places, filmed like a documentary at night: low light, warm lamps against blue-black, shallow focus, grain. Use it for the history of science and technology, astronomy and radio, weather, expeditions and measurement campaigns, archaeology and surveys, investigations with dates and places, and any story that turns on a signal, a record or a night when it mattered.

Its neighbours: `satellite-briefing` looks straight down on land from orbit and marks it like an analyst; here the camera is on the ground in the weather and the land is seen as a sheet on a desk. `lidar-survey` builds the world from measured points; here it is solid, lit and wet. `hologram-hud` floats light without surfaces over a table; here the scope is a tube in a console and its light has a past. `archive-lighttable` lays transparencies on a lit table from above; here the documents are paper being written now, typed and pencilled under a lamp. `found-footage` is a camcorder in an empty building; here the camera is steady and composed. `countdown` splits the frame into cells round one moment; here there is one picture at a time. Take `radar-documentary` when the story has a night, an instrument and a written record.

This file is the look contract: palette, the three places, light, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read it before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a well-shot night documentary, in one of three places.

- **The station.** Blue-black night (`#03060b` at the zenith, `#111d30` low on the horizon), a cloud deck with relief lit from below by the floodlights and the far town, rain as thin streaks that catch the lamps near them and vanish in the dark. The floodlights are orange sodium (`#ffa04a`), each a hot flare at its stand and a visible cone in the rain. The ground is wet: lamps stand in it as long vertical reflections. The dish is lit from below and reads as a white structure of panels, trusses and a feed on a tripod, with a red lamp at its top. The frame fails if the sky is lighter than the lit dish, if the night turns grey or brown, if a reflection hangs where no lamp is, or if lightning lights the frame more than once in a second.
- **The scope.** A round tube in a dark blue console, the bezel printed with degrees every ten and figures every thirty. The face is near black; echoes are what the beam last touched: blue-white `#cfe8ff` right behind the beam, cooling to amber `#ffae3d` and fading over a few turns; range rings in thin amber; the coast as clutter on one side, rain as soft speckled cells. The tube lights its own bezel a little. It fails if echoes glow equally all round (they must age with the sweep), if the face is lit flat, or if labels sit on top of each other.
- **The desk.** Paper under one warm lamp from the upper left, with the cold spill of the scopes from the right; the paper's top and edges fall into the dark. Teleprinter type in capitals, black with the odd word in red, slightly uneven in density as real ribbons print; the print head and the two-tone ribbon in front of the line being typed. A survey sheet with a blue-grey grid, brown contours, a blue river, a red pencil route, red map pins and typed labels glued on. Shallow focus: the line being typed or the station in view is sharp, the rest softens. It fails if the paper is evenly lit edge to edge, if type is perfectly black and even, or if text that matters is out of focus.

Everywhere: one warm accent (`--signal` amber for the scope and the titles, sodium orange outside, red ribbon and pencil on paper), never a second accent hue in the same frame, and no real place, institution, broadcaster or famous instrument.

## Palette

Tokens in `kit/theme.css`:

| Token | Hex | Use |
| --- | --- | --- |
| `--night` | `#03060b` | the ground of the film, the sky at the zenith |
| `--deep` | `#0a1320` | the scope's console, panels |
| `--ink` | `#e6ebf0` | titles and figures over the night |
| `--mist` | `#8fa1b5` | captions, second lines, readouts |
| `--signal` | `#ffb547` | the scope's afterglow, kickers, accent words, survey rings |
| `--sweep` | `#bfe2ff` | fresh echoes, lightning |
| `--sodium` | `#ffa04a` | the floodlights |
| `--warn` | `#ff3b24` | aviation lamps; on paper the red ribbon and pencil |
| `--paper` | `#e8e0cc` | teleprinter paper and the survey sheet |
| `--ribbon` | `#1b1a1c` | black type |

Lightning is a cold white with a little blue (`[.75, .82, 1]` in light units). The grade lifts blacks a hair towards blue (`lift [.006, .010, .022]`), keeps saturation just under one and adds fine grain that changes every frame.

## The three places, and how the kit makes them

**The station** (`kit/night.js`, `kit/nightsh.js`, `kit/site.js`) is a WebGL2 forward renderer. `makeStation()` builds the site once: the dish (72 panels with gaps, radial trusses and hoops, the feed on a tripod with the subreflector housing), its head and counterweight, the concrete tower with windows and a door lamp, an operations house with roof dishes and a mast, three floodlights on stands, a fence arc, a power line, shrubs, the road, turf to 1.8 km and a ring of hills. `frame()` points the dish (`az`, `el`), switches the lamps (`power`), sets rain, cloud cover, stars and lightning and renders. Lamps are spot or point lights with glare; the floodlights also draw light shafts (cones marched through the rain with a forward-scattering phase); the wet ground reflects each lamp as a streak under it and the sky above it; the rain is 9000 streaks in the camera's view, lit by the lamps near them. Lightning (`strikes()`, `bolt()`) is a cold light with its own shadow map, the bolt as ribbons with branches and the cloud deck lit near it: one smooth pulse (rise 40 ms, fall about 0.2 s), and any strike less than 1.5 s after the last is dropped.

**The scope** (`kit/scope.js`) draws the tube in one full-screen pass. The brightness of a point is a function of how long ago the beam passed its bearing and what stood there at that moment: fresh light falls off in about 70 ms, the afterglow over `tau` seconds, so trails and fading are computed, never accumulated. Targets are blips that move with their own speed, weather cells are elongated and speckled, the land is a coast band with clutter, the centre has its own noise. The strobe (a marker running out along a bearing) and the cursor are drawn at the time the beam passed, so they leave a spiral. The console round it is Canvas2D: enamel, a degree scale, screws and short legends in our own words, lit by the tube's spill.

**The desk** (`kit/desk.js`, `kit/paper.js`, `kit/printer.js`) films paper drawn in Canvas2D as a mipmapped texture. On the teleprinter (`shape('platen')`) the roll rises from the platen and leans back, wraps the roller below the type line and disappears under the cover; in front of it run the black and red ribbon and the print head, which slides along the line as it types (`clock().carriage()`) and flies back on each feed. On the desk (`shape('flat')`) a survey sheet lies with a curled corner, with map pins and a pencil as small meshes. The lamp makes a pool with a soft rim; depth of field samples the page blurrier by its distance from the focus. `makeRoll()` types in Courier Prime capitals with per-letter density and position jitter, occasional double strikes and a ribbon speckle; earlier messages stand above in older, paler ink. `makeSurvey()` draws a grid, contours by marching squares, a river, a track and margin figures of an invented local grid.

## Light

- The night has one dominant warm source per shot: the floodlights outside, the lamp on the desk, the afterglow on the scope. Cold light (sky, lightning, the scopes' spill) only fills.
- Lamps are always somewhere: as a flare, a reflection, a pool or a beam. A lit thing without a visible lamp reads as false.
- Lightning: at most one strike in a scene of five seconds, never two within 1.5 s, never a flicker, and the bolt far off on the horizon or in a gap of the frame, never across the words.
- Exposure stays low: the brightest surfaces are flares and fresh echoes; paper peaks at a warm cream, never white.

## Type

- Titles and big figures: Geist at weight 200–250 in `--ink`, the accent word (`*word*`) in `--signal` at 300. Titles 7–9.5 vmin in 16:9, captions 4–5.5, statements live on paper (see below).
- Kickers: JetBrains Mono capitals, tracked 0.24 em, in `--signal`, after a short rule. Readouts and notes: JetBrains Mono capitals in `--mist`, tracked 0.08–0.12 em, with live values (`AZ 295,8°   EL 31,6°`, `RINGE 20 KM`, `PEIL 062°`).
- On paper: Courier Prime only. The teleprinter prints capitals, 10 characters to the inch, 6 lines to the inch, its header (`ZCZC …`) and end mark (`NNNN`) included, a red word from `*stars*`. Labels on the survey sheet are typed in mixed case on glued strips, the number in red.
- Words fade up from a slight blur, about 0.09 s apart; typed text appears at the machine's pace (26–60 characters a second, spaces a third of that).
- Numbers and dates in German style (`384.400`, `2,6`), units in their own case.
- Studio edits words drawn on paper through transparent HTML stand-ins (`.proxy`) over them.

## Motion

- The camera is a documentary camera: slow drifts and creeps (0.3–0.6 m a second outside, a few millimetres on the desk), a slow orbit for the place, a tilt up for the outro. No shakes, no whip pans.
- Things act: the dish tracks its source and turns up to the zenith at the end; the beam sweeps every four seconds and finds each echo; the number counts while the strobe runs out to its range; the teleprinter types and feeds; pins drop into the map and the pencil route grows from station to station.
- Exits (`out`): the station's lamps die over 0.7 s, the scope fades, the paper shot fades to black; words go with a short fade.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | The station in the storm, rain in the floodlights, lightning far off; title, subtitle and a lower third with live pointing | `kicker`, `title`, `subtitle`, `station`, `strikes`, `rain`, `out` |
| `blocks/sweep.html` | The signature: the scope with named echoes (`Name: bearing, range; …`), each tagged when the beam first finds it, rain cells for weather names, a log table in 16:9 | `kicker`, `caption`, `echoes`, `unit`, `range`, `period`, `out` |
| `blocks/number.html` | A figure counts up beside the scope while a strobe runs out to its range on a bearing; readout of rings, bearing and range | `kicker`, `value`, `decimals`, `unit`, `caption`, `bearing`, `out` |
| `blocks/statement.html` | One sentence typed on the teleprinter roll under the lamp, red ribbon for the accent | `kicker`, `header`, `text`, `cps`, `out` |
| `blocks/chart.html` | A bar chart printed by the teleprinter: a row of X per value, the largest in red, an axis with a tidy scale | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `cps`, `out` |
| `blocks/steps.html` | The survey sheet: a typed heading, then per step a pin drops, a red circle and the route reach it and its label is typed; the camera follows and steps back | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/place.html` | The station from a rise, slowly circling, survey rings drawn on the ground with ranges and bearings | `kicker`, `caption`, `note`, `strikes`, `rain`, `out` |
| `blocks/outro.html` | The storm moves off: rain thins, the clouds break, stars come out, the dish turns to the zenith | `kicker`, `title`, `note`, `clear`, `out` |

Every block lays itself out for 16:9, 9:16 and 1:1, returns actors for its words and its main thing, and leaves through `out`.

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/site.js` | `makeStation()` the station (`frame({ time, az, el, power, rain, cam, strikes, bolts, stars, cover, beams, grade })`), `pointing()`, `bolt()`, `strikes()`, `DISH` |
| `kit/night.js`, `kit/nightsh.js` | the night renderer: `mesh()`, `rayAt()`, `project()`, lamps, beams, rain, ribbons, sprites, sky |
| `kit/scope.js` | `Scope` (`layout`, `render`, `toPx`, `sweepAt`, `ageAt`), `parseEchoes()`, `niceRange()` |
| `kit/desk.js` | `Desk` (`shape`, `page`, `project`, `render`), `pinMesh()`, `pencilMesh()` |
| `kit/paper.js` | `makeRoll()`, `clock()`, `wrap()`, `makeSurvey()`, `PITCH`, `LINE` |
| `kit/printer.js` | the teleprinter shot: `roll()`, `shoot()`, `printedBox()` |
| `kit/doc.js` | layout per format, `headline()`, `fade()`, `num()`, `deg()`, `actor()`, `times()` |
| `kit/gl.js`, `kit/geo.js`, `kit/m.js`, `kit/kit.js` | the post chain (bloom, grade, grain), geometry, maths, shared helpers and `fontsReady` |
| `kit/theme.css` | tokens, the canvas and the proxies |

A new station shot: `const st = bySize(ctx => makeStation(canvas, ctx.width, ctx.height))`, then each frame `st(ctx).frame({ time, az, el, cam: { eye, at, fov, shift }, … })` and words over it. A new paper shot: a `Desk`, a page canvas, `shape()`, `page()`, a camera and a lamp, `render()`.

## Don't

- Don't name or draw a real observatory, agency, broadcaster or a famous dish; invent the station, its number and its messages.
- Don't use real coordinates for the station; give heights, distances and the time of night instead.
- Don't light the whole frame: no daylight, no grey sky, no flat light on paper.
- Don't let lightning flicker, repeat within 1.5 s or cross the words.
- Don't fill the scope with glow: echoes are few and age with the sweep.
- Don't set paper text in another typeface or in perfect black.
- Don't put more than four labelled echoes on the scope, or more than five steps on the map.

## Pitfalls

- The wet ground's reflection streaks are made for a low eye. From above (the place block) turn the wetness down (`N.wet ≈ .2`) or they read as a lake.
- The scope's strobe and cursor must be evaluated at the time the beam passed, not the current time, or they jump instead of leaving a spiral.
- A bolt placed in world space ends up behind the dish or under the ground in another format. Place it by screen position with `rayAt()` at the cloud base.
- Mesh winding decides which way a face's normal points; the desk shaders turn normals towards the eye instead.
- Canvas text drawn per character needs the fonts loaded first (`fontsReady`), or the first frames type in a fallback face.
- A page texture coarser than the frame's pixels softens the type: the survey sheet is drawn at 9 texels a millimetre, the roll at 8.

## Lineage

Inspired by the Radar Sweep Documentary style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
