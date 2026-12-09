# lowpoly-island: art direction

A small island world built from flat facets, the way a building game or an indie trailer draws it: terraced green land and sand beaches cut into triangles, a sea of moving facets that turns turquoise over the reefs and breaks into white foam along the shore, a village of little houses with coloured roofs, pine woods and palms, a lighthouse, a windmill, a dock with sailing boats, tiny walkers, gulls and chimney smoke. One sun lights it all and the hour is a prop: morning blue, noon, golden evening, and a starry night with lit windows, a moon path on the water and a turning beam. Things arrive by growing: the land rises facet by facet, trees sprout, houses pop onto their plots. For world building, game trailers and calm explainers about places, communities and how things grow.

It is not `miniature-3d` and not `faltwerk`. `miniature-3d` photographs a model town: real materials, tilt-shift blur, a photographer's light. `faltwerk` folds the world from paper and card. Here nothing is a material: every surface is one flat colour per facet, the whole frame is sharp from front to back, and the world is a game world in a clean, toy-like light.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a calm island game: every surface is made of flat facets you can count, land and water alike; the light comes from one sun (or the moon) and every facet has a lit side and a shaded side; the sea shows its depth in bands of faceted colour, deep blue, lagoon teal and turquoise, with a rim of foam where it meets the sand; something moves somewhere (a boat, smoke, a gull, the waves). Type stands in front of the world like a game's title and labels: heavy, white, with a navy side. A frame fails if it looks photographed (blur, grain, real textures), folded from paper, drawn with outlines, built from pixels, smooth and rounded like clay, or lit flat from the front; if the night goes black; or if its smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--deep` | `#165a99` | The open sea |
| `--lagoon` | `#3fd0c6` | Shallow water over reefs and sand |
| `--sand` | `#efd9a7` | Beaches, paths, the tops of reefs |
| `--grass` | `#86c35d` | Meadows and terraces (with `#78b852`, `#93cc66`, `#a3d36e` and the forest floor `#5f9e45`) |
| `--roof` | `#d6603f` | Terracotta roofs, the warm note of the village |
| `--night` | `#081131` | The sky at night and the film's ground colour |
| `--ink` | `#ffffff` | Titles, lines and kickers on sky and sea |
| `--side` | `#173a63` | The extruded side of title letters, text on cards |
| `--sun` | `#ffcf5a` | The one accent: `*word*`, the highlighted value, the waypoint, the pennant |
| `--card` | `#fffaf0` | Labels, step cards and the clock |
| `--muted` | `#5d6f86` | Secondary text on cards |

The 3D side keeps its own table in `kit/island.js` (`PAL`): pines `#2f7d50`/`#3c8f5b`, round trees `#7dbd55`/`#94cb5e`, rock `#b3a897`/`#a0968a`, earth on steep slopes `#c98f5e`, walls in five light creams, roofs in terracotta, red, blue, teal, ochre and violet, shirts from the same family. Each facet varies its colour by up to ±3.5 % so a field never looks like one sheet. The sky, fog and light come from the hour (`DAY` keys in `kit/island.js`); do not tint them by hand.

## The medium, and how the kit makes it

- **One world, one canvas.** `makeIsland(canvas, width, height, options)` in `kit/world.js` builds the whole island once per frame size and returns `frame(t, {hour, cam, sunSide})`. Options choose what stands on it: `houses`, `villageSpread`, `lighthouse`, `mill`, `dock`, `lamps`, `trees`, `palms`, `rocks`, `walkers`, `boats`, `blobs` (the land's shape), `build(g, land)` for your own pieces, `onFrame(t, lights)` for your own lamps.
- **The engine.** `kit/engine.js` is a small WebGL2 forward renderer: 4× multisampled HDR frame, one sun shadow map (2048) with soft filtering, a procedural sky (gradient, sun disc and halo, moon, stars), height fog in the sky's colour, a hemisphere ambient and fill, up to 16 point lamps, additive glows and sprites, bloom, a neutral tone map and a grade. A 1080p frame takes about a third of a second in software GL.
- **Facets.** `Geo` (`kit/geo.js`) gives every triangle its own normal, so nothing is ever smooth. Land is a jittered triangle lattice 0.62 units across, terraced in steps of 0.85; sand below 0.3, earth and rock on slopes, meadow patches by noise.
- **Water.** A jittered lattice warped so its facets stay small near land and grow towards the horizon, moved by four waves. Each facet takes one colour from the depth under its centre, so the shallows come in faceted bands; foam runs up the beach in bands and back; the sky is reflected at grazing angles; the sun leaves glints, the moon a glittering path, lamps short streaks.
- **The hour.** `hour` (0–24) sets sun height and colour, sky, fog, exposure and the village lamps: from about 18:30 the windows light up, from about 19:45 the lighthouse beam turns. `sunSide` (blocks take `sun` in degrees) puts the sun relative to the camera: 0 is behind the camera, ±180 behind the island. The blocks use −60 to −125, a side light that models every facet and throws shadows across the frame.
- **Growing.** With `grow: {land, trees, houses, houseGap, landmarks, lights, people}` (clip seconds) every piece has its own start: land facets rise from below the sea outwards from the centre, the shallows spread with them, trees sprout on a spring in rings, houses pop onto their plots from the village centre outwards, mill, lighthouse and dock follow, lamp posts, then walkers. It is computed in the vertex shader from time, so any frame renders alone.
- **Labels in the world.** `E.project([x, y, z])` gives the pixel of a world point; HTML labels, values and cards stand over it. `fit(E, cam, points, rect)` moves a camera in or out and shifts its lens until the points fill a rectangle of the frame: the steps and chart blocks use it so the world never collides with the caption in any format.

## Shapes, line and light

- Everything is low-poly: cones of three tiers for pines, faceted balls for round trees and clouds, six- to ten-sided cylinders for towers and trunks, boxes and gables for houses. Count the sides: if a curve looks smooth, it has too many.
- No outlines, no textures, no gradients inside a facet. Detail is geometry: window frames, doors, chimneys, a dock's posts, a sail's seam.
- Light comes from the sun or the moon, the sky, and lamps that are really there (windows, lamp posts, the lighthouse lantern, the waypoint). Shadows are soft and coloured by the sky; nothing is lit from the front.
- The island is in the frame whole or cut by the frame with intent; there is always sea around it and usually a horizon. Leave the sky or the open sea for the words.

## People, places and things

- **People** are tiny walkers half a unit tall: a faceted head, a body and arms in a palette shirt, two legs; they bob along the village paths. They give scale and life and are never close-ups or characters; no faces.
- **Places** are spots on the film's island: the village on the slope, the mill on the hill, the lighthouse on its point, the dock and its boats (`place.html` takes `spot`: Mühle, Leuchtturm, Dorf, Hafen). A process is an archipelago, one islet per step, each with its own landmark. Values are sea stacks.
- **Things** come from `kit/island.js`: `house`, `pine`, `roundTree`, `palm`, `bush`, `rock`, `flowers`, `lighthouse`, `windmill` with `windSails`, `dock`, `boat`, `dinghy`, `person`, `cloud`, `lampPost`, `stack`, `flag`; moving: `floatM` (a boat riding the waves), `smokePuffs`, `birds`, `walkOn`. New things are built the same way: a few boxes, cones and prisms, one flat colour each.
- **Game devices** are original and generic: a yellow map pin over a ring of light and a beacon, a dotted route that pops up behind a boat, a pennant on the highest stack, a small clock card with a sun or a crescent. Never the interface, icon, character or logo of a real game.

## Type

- Rubik (bundled, OFL, variable 300–900): 800 for titles and values, 750 for captions, 700 for kickers and the clock, 600–650 for lines and cards.
- Titles are white with a solid navy side and a soft cast shadow (`.title`): they stand on sky and sea like a game's logo. Lines are white with a short shadow (`.line`). Labels and steps sit on warm white cards with navy text (`.card`), with a numbered badge (`.badge`). Kickers are capitals, tracked 0.22em.
- `*word*` turns one word sun yellow. One accent per text.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): titles 6–15, statements 4.2–9, the number 17–21, captions 4–8, values over stacks 4.5–6.3, lines and details 3.1–4.4, cards, labels and the clock 2.6–3.4, kickers 2.6–3. Nothing below 2.6.
- Words sit where the world leaves room, never on the island itself. Keep 6 vmin clear at every edge.

## Motion

- The world is never still: waves and foam move, boats rock and sail, smoke rises, gulls circle, sails turn, walkers walk, trees sway a little.
- Things arrive by growing on springs (frequency 11, damping 0.5): facets rise, trees sprout, houses pop and settle from a short drop. Values rise as pillars on a softer spring. The route of a journey pops up dot by dot behind the boat.
- Type moves like a game's titles: words drop in one after another on a spring, labels rise and scale in when their thing arrives, numbers count as the village fills.
- The camera orbits slowly (at most 0.05 rad a second) and comes in or pulls back by at most a third over a scene; it never cuts, shakes or rolls inside a scene.
- The hour may run within a scene (`grow`, `outro`); otherwise give neighbouring scenes hours that move forward through the film.
- `out` fades the words and, in `chart`, lowers the stacks back into the sea.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the whole island at golden hour on a slow orbit, the title dropping into the sky word by word | `kicker`, `title`, `subtitle`, `hour`, `sun`, `out` |
| `blocks/statement.html` | One sentence over a close, low drift along the village in morning light | `kicker`, `text`, `hour`, `sun`, `out` |
| `blocks/number.html` | A number that counts while houses pop onto the island at dusk, windows lit | `kicker`, `value`, `decimals`, `unit`, `label`, `hour`, `sun`, `out` |
| `blocks/steps.html` | Up to four steps as an archipelago: a boat sails islet to islet, a dotted route behind it, a card rises over each islet as it arrives | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `hour`, `sun`, `out` |
| `blocks/chart.html` | Up to six values as sea stacks rising from their reefs, values on top, labels on cards, a pennant on the highlighted one | `caption`, `values`, `labels`, `unit`, `suffix`, `highlight`, `decimals`, `hour`, `sun`, `out` |
| `blocks/place.html` | A place on the island announced like a new area: the camera circles it, a map pin, ring and beacon mark it, the name comes in at the top | `kicker`, `name`, `detail`, `spot`, `hour`, `sun`, `out` |
| `blocks/grow.html` | Signature: the island builds itself, land, shallows, forest, village, landmarks, people, then the day runs on into a starry night with every window lit; a clock keeps the hour | `kicker`, `caption`, `hourFrom`, `hourTo`, `dayStart`, `daySeconds`, `clock`, `sun`, `out` |
| `blocks/outro.html` | The end: nightfall over the island, the moon and its path on the sea, fireflies, the beam turning, the closing line among the stars | `line`, `sub`, `hour`, `sun`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. `grow` needs about 10 s to show its whole day. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with where the camera stands, what grows, and where the words go, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/world.js` | `makeIsland` (the dressed island, its moving parts and `frame()`), `orbit`, `camPath`, `fit`, `WAVE` |
| `kit/island.js` | `PAL`, the hours (`lightAt`, `applyHour`), the land (`makeLand`, `sites`, `buildLand`), the things (`house` … `flag`) and the moving helpers (`waveAt`, `floatM`, `smokePuffs`, `birds`, `walkOn`) |
| `kit/engine.js` | `Engine`: meshes, instances, water, sprites, lamps, camera, `render(t)`, `project()` |
| `kit/shaders.js` | The GLSL: lit facets with growth and sway, shadows, sky, water, glows, sprites, bloom and grade |
| `kit/geo.js` | `Geo` (flat-faceted geometry with colour, material, lamp flags and grow timing), `F`, `GROW`, shapes, `earcut` |
| `kit/m.js` | Vectors, matrices, `spring`, easing, hashing, noise, key sampling |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `markup`, `splitWords`, `fitText`, `enter`, `between`, `ease` |
| `kit/theme.css` | Tokens, Rubik, `.world`, `.ui`, `.title`, `.kicker`, `.line`, `.card`, `.badge` |

A new scene: `const world = bySize(ctx => makeIsland(canvas, ctx.width, ctx.height, {...}))`; every frame `const W = world(ctx)`, choose a camera with `orbit()` (or `fit()`), call `W.frame(time, {hour, cam, sunSide})`, then place the HTML words, with `W.E.project()` for anything that stands over the world. Return the words and the main subject as `{ actors: [...] }`.

## Don't

- No blur, depth of field, film grain or photographic texture: that is `miniature-3d`.
- No paper, folds, creases or card edges: that is `faltwerk`.
- No smooth shading, bevels or subdivided rounded shapes; no outlines; no pixel art.
- No black night: night is deep blue, lit by the moon, the stars and the village.
- No interface, icon, character, logo or map pin of a real game or app; no real island or real town.
- No words on the island itself, no text in a colour outside the tokens, no second accent colour.
- No camera cuts or shakes inside a scene.

## Pitfalls

- The first engine, adapted from `miniature-3d`, failed in headless software GL (framebuffer incomplete, too much memory). The kit's engine is lean: one multisampled target in a packed float format, a 2048 shadow map, bloom at half size and below.
- The sea was shallow green to the horizon: the sea floor must fall away beyond the coast (`makeLand` clamps it below the reef), or the lagoon becomes a lake.
- Turquoise shallows as a smooth gradient looked blurred, like a glow round each islet. Colour the water by the depth under each facet's centre.
- A lens shift with the wrong sign moved the island the wrong way. In `engine.js` a positive shift moves the picture right and up.
- Lit from behind the camera, the island looked flat. The sun is placed relative to the camera, from the side.
- Big grey clouds sat behind the title. Clouds are a low bank far out over the horizon, and blocks choose with `cloudsFrom` where it stands.
- A house falling from high up read as a house floating in the sky in a still. Houses pop from their plot with a short drop.
- The windmill's sails hung in the air before the mill had grown, and moored boats lay at a dock not built yet. Sails and moorings follow the mill's and the dock's start.
- The rising island drew a white ring of foam on the sea before any land was there. The water ignores land that has not risen (two radii in `front()`).
- At night the moon turned half the sea white and the lighthouse left a blot on the water. The moon's glint is very tight, the lamps' streaks short and dim.
- In 9:16 a step label sat on the caption. `fit()` frames the islets and their labels below the caption in every format.
- Kickers at 2.3 vmin were too small for 16:9; 2.6 is the floor.
- The first still taken after the player opens a project can show frame 0 when the scene builds a heavy world there: in lab plans, ask for a throwaway early time first.

## Lineage

Inspired by the Low-poly Isometric Island style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
