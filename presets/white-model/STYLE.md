# white-model: art direction

An architectural model in a dark exhibition room, with a projector above it that turns it into a map. A base plate of white board, a metre square and two centimetres thick, stands on a dark walnut table; on it an invented city at 1:1000 in white plaster: a square kilometre with an old town of courtyard blocks round a square with a church, a river at a slant between embankments with thin bridges, an avenue cutting across, a cluster of towers on podiums, an estate of slabs, sheds and halls by the water, a park and rows of trees as small white balls. The model itself is all white. Every colour comes from the projector, which casts a picture on it: the plan on the ground, a colour on each building, a line of light that runs across the plate and leaves a new layer behind it. The water turns blue and the park green, the districts take the colour of their values, the buildings a figure counts rise out of the plate while it counts, and a walk from the square spreads along the streets minute by minute. Beside the model stand the words and figures in the type of an exhibition wall; on the plate's front edge its own legend, a scale bar and a north arrow, cast in dark light. For urban planning, housing, mobility, neighbourhoods, land use and city data, and with `place` for where a city lies: a country cut from board, rising out of a projected map.

This file is the look contract: palette, medium, light, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. The model must pass for a photograph of a real white model under a projector: plaster blocks with crisp edges and a faint unevenness, a plate whose thickness shows at its edge, the dark wood of the table round it, sharp shadows that all fall the same way. Colour must look cast, not painted: a wall that faces away from the projector stays the room's dim grey whatever colour its roof has, and a shadow takes the colour out of whatever it falls on. The words beside the model must pass for an exhibition's wall text: one geometric grotesk in a few sizes, a plain grotesk for notes, nothing decorative. Every colour on the model is named by the words, a list, a legend or a tag. A frame fails if the model has windows, facades, roofs, cars or people; if colour sits where the projector cannot reach; if the plate's edge is lost and the model looks like a game level or a web map; if anything recalls a real city, a map provider's look or a known landmark; if a district, building or figure carries a real company's name.

## Beside its neighbours

`data-sculpture` builds figures as handmade objects in wood and brass; here the object is a place, and figures are cast on it in light. `map-explainer` films the whole earth as a lit globe with raised countries; here the scale is one city, or one country cut from board, and its colours come from a projector, not from paint. `miniature-3d` photographs a detailed miniature world that tells stories; this model is abstract white massing, the way planners build it, and it carries data, not scenes. `lidar-survey` and `satellite-briefing` show how land is measured and seen from above; here a place is planned and explained. `memphis-diorama` builds a playful town in patterns; here everything is white until it means something. `paper-lightbox` lights paper from behind for a mood; here the light comes from above, and every colour is data. Take `white-model` when the subject is a city and what is in it: density, housing, green, uses, ages, distances, change.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--room` | `#0c0705` | The dark room round the table; the film's background and the colour every exit fades to |
| `--plaster` | `#f4f2ec` | The model's white |
| `--ink` | `#f3efe7` | What is said: titles, statements, figures |
| `--soft` | `#9a978f` | Sub lines, notes, labels, units, steps not reached yet |
| `--line` | `rgba(243, 239, 231, 0.24)` | Rules, the tracks of bars, the frames of step numbers |
| `--accent` | `#ff5a1f` | The projector's signal colour: the marked word, the buildings a figure counts, the highest value, the nearest band of a walk, a country |
| `--water` | `#3b78ff` | Water |
| `--green` | `#45c96e` | Parks and trees |
| `--amber` | `#ffd04a` | Streets |
| `--font` | Jost | What is said, figures, labels, the plate's legend |
| `--note` | Geist | Notes, sub lines, the lines of steps |

The projector's colours for layers (`LIGHT` and `LAYERS` in `kit/plan.js`): water `#3b78ff`, green `#45c96e`, streets `#ffd04a`, homes `#ff9a3c`, work `#9a6bff`, public `#ff4f7a`, old `#e9b949`, new `#ff5a1f`, towers `#35c6e0`; the ground of the plan `#e4dfd6`, a shade dimmer than the white on the buildings, so the plan reads between them; the legend in a dark light, `#3b3935`. Districts and the bands of a walk are ramps of the block's `color`: from a pale tint to the full colour by value, and from the colour through amber to cream by minutes. The set is the plaster and board in warm whites and the table in dark walnut (`#3b3632`), which fades into the room. At most four layer colours on the model at once besides water and green, and never a colour the words do not name.

## The medium, and how the kit makes it

- **The renderer.** `kit/engine.js` and `kit/shaders.js` are this preset's own WebGL2 renderer, grown from simulation's. The projector is a light far above that carries a picture: on a building, the colour given to that building (a 64 x 64 float texture read by the building's number); on everything else, the plan at that point (a canvas of 2048 px for the metre plate, with mipmaps and anisotropic filtering). A sweep adds a narrow band of bright light across the plate; a reveal limits the projector to the part a line has passed. The projector reaches only what faces it and what nothing shades (a sharp shadow map of 4096 px with a twelve-tap filter). A building's colour also says how far it stands out of the plate (its alpha, from sunk to whole), so buildings can rise; a colour below zero takes the plan instead (the country in `place`, so the map is cast on its top). The room adds a dim light from above and one side, taken away where things stand close (a height map seen from the ceiling). Plaster has a faint unevenness, the board the faintest cloud, the table a grain and a soft sheen and fades into the room far off. A 4x multisampled half-float frame, a focus blur, a little bloom, a neutral tone curve and a warm grade.
- **The city.** `kit/city.js`. `makeCity(seed)` invents a city from a seed (mulberry32): a street grid turned by up to 13 degrees, a river at a slant with banks and streets along them, an avenue across, blocks between them, and quarters round given centres: an old town of perimeter blocks with courtyards round a square with a church, towers on podiums (some round) across the river, an estate of slabs and point blocks, sheds and halls by the water, mixed blocks elsewhere, one or two parks. Each building has its footprint, parts, height, volume, use (home, work, public) and age (five eras). The streets form a graph; `districts(city, n)` cuts the city into n districts of nearby buildings, and `walk(city, from, speed)` gives the minutes along the streets to every corner and every building. One centimetre of the model is ten metres.
- **The studio.** `kit/model.js`: `makeStudio` builds the table, the plate and the projector for a frame size; `city(c)` and `slabs(list)` put a model on the plate; `paint`, `paintIds` and `clear` set the buildings' colours and rise, `showPlan` hands the plan to the projector, `sweep` and `reveal` set the line of light, `layer()` makes another canvas like the plan's. `fit` frames the plate in its part of the frame (`formatOf`: right in 16:9 and 1:1, below in 9:16), `close` looks at a point, `mixCam` blends two cameras.
- **The plan.** `kit/plan.js` draws what the projector casts: `base` (the ground, the streets a little brighter, water and park), `ground`, `streets`, `swept` (only what a line has passed), `words` (letters of light on the ground) and `legend` (the model's name, a scale bar of a round length from the metres a centimetre stands for, a north arrow). `LAYERS` names the layers and `layerOf` reads English or German names.
- **The stage.** `kit/stage.js` is what every block does round its model: it builds the studio per frame size and the block's world per props, lets the block set the light every frame, films the plate with a slow turn, fades at `out`, and lays the words over it. In 9:16 it looks from the front and higher, so the plate fills the width. `ascend` is the opening move: low and close among the houses, then up and back to the plate.
- **The words.** HTML over the canvas: `kit/theme.css` sets the column per frame shape and the styles of figures, readouts, bars, tags, steps and bands; `kit/kit.js` the springs, word reveals, fitting, data and number helpers.
- **The map.** `kit/land.js` and `kit/atlas.js` hold country outlines from Natural Earth (1:50m) and their decoder; `place` projects a country with the cosine of its middle latitude, scales it to the plate and cuts it from board.

## Light, plaster and lens

The projector hangs high over the front right of the plate, 52 degrees up; its light is a slightly warm white and casts sharp shadows that all fall to the back left. The model reads in three tones: lit roofs, lit walls, and walls in the room's dim grey. The room is dark; its faint light comes from above, a little cool, and dies in courtyards and between close buildings. The plaster is never pure white in shade, the plate's edge shows its thickness, the table round it is dark wood that disappears into the room. A line of light is a band about eight millimetres wide, brighter than the white, running straight across everything it meets. The reading shot uses a long lens (24 degrees across the height of the frame) and looks down 31 to 40 degrees (25 where buildings rise, 44 on a country), turning slowly; the near and far edges of the plate go a little soft, as in a photograph of a model. The title starts low among the houses with a shallow focus. No flares, no fog, a little bloom only where the line of light passes.

## What stands on the plate

- **The city.** About 550 to 600 buildings from 10 to 110 metres high (1 to 11 cm): blocks of three to eight storeys with courtyards, towers, slabs, halls, a church with its tower on the square; trees as balls on stems in the park, along the avenue and the embankments; the river sunk half a centimetre into the plate under thin bridges; the park on a low plinth. It is invented and never a real city. The same `seed` in every block keeps one city through a film; change it in all of them for another.
- **A country.** In `place`, a country cut from board 1.6 cm thick stands on the plate; the sea, a grid of degrees, the neighbours and their names exist only as light. A plaster pin with a ball marks a place.
- **The plan.** The ground in white light, the streets brighter, water and park in their colours; the plate's legend along its front edge. Layers, districts and walks are cast on it, never drawn over it.
- **The figures.** Values come from the data, never from the model's look, except where the block says it counts on the model (`reach`: the houses reached and the people living in them, from the homes' volume). Mark example data as such in the note. Names of districts are the data's own; no real company, product or brand in the data.

## Type

Two faces from the tool's library and nothing else. Titles, statements and figures are Jost 500, set tight with balanced lines; a word marked `*like this*` takes the projector's colour. Kickers and labels are Jost 700 in spaced capitals, the kicker after a small square of the colour with a faint glow, as if it were light. Notes, sub lines and the lines of steps are Geist 400 in the soft grey. Figures use tabular numerals, so a count that changes every frame does not jitter; a figure's unit stands beside it, smaller, in the colour. Tags over the model are Jost 700 capitals on a dark plate with the value in the district's colour, on a thin line down to a dot on a roof. The plate's legend is set in Jost too, cast in dark light. Sizes are in vmin per frame shape (`SIZE` in `kit/kit.js`: a title up to 8.6 in 16:9, 10.4 in 9:16 and 5.8 in 1:1) and shrink to fit the column rather than run onto the model. Both faces cover Latin scripts; others fall back to the system's faces.

## Motion

The light moves; the model stands. A line of light crosses the plate in one to four seconds and leaves its layer behind; colours come up in a third of a second as it passes; buildings rise out of the plate in nine tenths of a second each, eased at both ends; a walk spreads along the streets at a steady pace with a thin white front. Counts follow what the model shows frame by frame. Every block's camera turns slowly round the plate (about half a degree a second) and comes a little closer; the title starts low among the houses of the square while the projector comes on and rises to the whole plate between 0.4 and 3.2 s; the outro climbs until it looks down from nearly above. Words come in one by one with a short spring rise, lists and readouts a beat later; nothing bounces, spins or slides in from the side. `out` fades the projector and the words in 0.8 s and leaves the model in the dark room. No cuts inside a block, no shake, no zoom bursts.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: low among the houses of the old square while a line of light switches the projector on and runs across the plate; the camera rises to the whole plate; title word by word, kicker, sub line | `title`, `kicker`, `sub`, `legend`, `color`, `seed`, `out` |
| `blocks/statement.html` | One sentence beside the model in white light; a line of light crosses every 5 s, and the first one lights one kind of building in the colour | `text`, `kicker`, `note`, `mark`, `legend`, `color`, `seed`, `out` |
| `blocks/number.html` | A figure the model builds: a line of light crosses, the buildings it counts rise out of the plate behind it in the colour, and the figure counts with their volume | `value`, `decimals`, `unit`, `label`, `kicker`, `note`, `layer`, `rise`, `grow`, `legend`, `color`, `seed`, `out` |
| `blocks/chart.html` | Districts compared: the city cut into as many districts as there are values, each lit on its ground and its houses from pale to the full colour by its value; tags on the model, bars beside it | `title`, `kicker`, `data`, `unit`, `decimals`, `note`, `legend`, `color`, `seed`, `out` |
| `blocks/steps.html` | Up to six layers cast one after another, each by its own line of light (water, green, streets, homes, work, public, old, new, towers) and kept; the list beside the model lights each step in its layer's colour | `title`, `kicker`, `steps`, `layers`, `step`, `legend`, `color`, `seed`, `out` |
| `blocks/place.html` | Where: a country cut from board rises out of the plate while the map is cast round it (sea, grid of degrees, neighbours named); then a pin comes up at a place, with its name on a tag | `title`, `kicker`, `country`, `marker`, `at`, `note`, `legend`, `color`, `out` |
| `blocks/reach.html` | Signature: how far you get in a few minutes from one place. The walk spreads along the streets as light, the blocks and houses it reaches take the colour of their band, the rest of the city dims; the time, the houses reached and the people living in them beside it, and the bands | `title`, `kicker`, `from`, `minutes`, `speed`, `people`, `labels`, `unit`, `band`, `time`, `note`, `legend`, `color`, `seed`, `out` |
| `blocks/outro.html` | The end: the model in white light, the river and the park in colour, while the camera climbs; with `off`, a last line of light switches the projector off and the model stays in the dark room | `text`, `kicker`, `note`, `off`, `legend`, `color`, `seed`, `out` |

Give the title 6 s, a statement 6 to 8 s and the outro 8 s (with `off`, set it 2 to 3 s before the end). `number` reaches its figure at `grow` seconds (5 by default); give it 7. `chart` lights the districts between 0.6 and 2.6 s and the tags follow the line; give it 7 to 8 s. `steps` casts a layer every `step` seconds from 0.9 s (2.6 by default: four layers need 12 s). `place` has the country standing by 2 s and the pin and its tag by 3.3 s; give it 7 to 8 s. `reach` starts walking at 0.8 s and takes `time` seconds for its `minutes` (6 and 6 by default); give it 9 to 10 s. Chart data is `Name: value | Name: value` with two to seven entries in the order of the districts on the model (from the back left to the front right); steps are `Name: line | …`, and a step's layer is its name (Wasser, Grün, Straßen, Wohnen, Arbeit, Öffentlich, Alt, Neu, Hochhäuser, or the English words) unless `layers` lists them. A place is a country's German or English name and `at` its "lon lat". A walk starts at `Platz` (the old town's square), `Park`, `Brücke` or "x z" in centimetres on the plate. To make a scene of your own, copy a block into `scenes/` and change what its `light(t)` casts.

## Kit

| File | What it holds |
| --- | --- |
| `kit/stage.js` | `stage(canvas, build)`: the studio per frame size, the world per props, the slow turn, the fade and the actors; `ascend` |
| `kit/model.js` | `makeStudio` (`city`, `slabs`, `paint`, `paintIds`, `clear`, `showPlan`, `sweep`, `reveal`, `layer`, `render`, `project`, `fit`, `close`, `camOf`), `formatOf`, `mixCam`, `toHex`, `BASE` |
| `kit/city.js` | `makeCity`, `districts`, `walk`, `rng`, `PLATE`, `CITY`, `ERAS` |
| `kit/plan.js` | `LIGHT`, `LAYERS`, `layerOf`, `fill`, `base`, `ground`, `streets`, `swept`, `words`, `legend` |
| `kit/engine.js`, `kit/shaders.js` | The renderer (`Engine`, `STRIDE`, `SIDE`) and its materials: plaster, board, walnut |
| `kit/forms.js`, `kit/geom.js`, `kit/m.js` | Meshes (`Geo`, `prism`, `ball`); plane geometry (areas, clipping, insets, ear cutting); vectors, matrices, colour |
| `kit/land.js`, `kit/atlas.js` | Country outlines (Natural Earth 1:50m by way of world-atlas, ISC; licence in the head of `atlas.js`) and their decoder: `countries`, `find`, `nameOf`, `mainBox` |
| `kit/kit.js` | `fontsReady`, `clamp01`, `enter`, `between`, `rise`, `markup`, `splitWords`, `revealWords`, `setText`, `setMarked`, `fitText`, `fit`, `SIZE`, `pairs` (data), `fmt` (German number format), `actorOf`, `bySize`; `interpolate`, `ease`, `spring` from the runtime |
| `kit/theme.css` | Tokens, the column per frame shape, kicker, figure, readout, bars, tags, steps and bands |

## Don't

- No windows, facades, roof shapes, cars, people or textures on the model: it is white massing, and only light gives it colour.
- No colour where the projector cannot reach: not on walls facing away from it, not inside a shadow; no gradients across the model but the line of light.
- No real city, street name, landmark or skyline; no map tiles, satellite pictures or the look of a web map; countries only from the kit's Natural Earth outlines.
- No label on every building; tags only for districts and places, at most seven at once.
- No colour the words, a list, a legend or a tag does not name; no more than four layer colours at once besides water and green.
- No real company, product or brand in the data or on the model.
- No glows round buildings, particles, arrows or flying cameras, no cuts or fast motion inside a block: the light moves, the model stands.

## Pitfalls

- Footprints moved outwards instead of inwards when a courtyard or a set-back storey was made, and walls stood outside their blocks; insets now run along the inward normal.
- The plate's legend in white light vanished on the white plate; it is cast in a dark light.
- The room's occlusion, sampled with a dither, showed as noise on the plate's sides and on the table; they take no occlusion from the height map.
- A projector straight overhead left the model flat and without shadows; it hangs 52 degrees up over the front right.
- A new city built over the old one when a prop changed; the old model is dropped first.
- In 9:16 the far edge of the table showed as a horizon above the plate; the table fades into the room.
- The text column ran into the plate's left corner in 16:9 and 1:1; the column is narrower and the plate's part of the frame starts further right.
- A walk that opened close among the houses put its words over the model; `reach` frames the whole plate from the start.
- In 9:16 the plate seen from the corner left the middle of the frame empty; it is seen from the front and higher there.
- Tags at the frame's edge ran out of the picture; they are held inside, and their line still points at the place.
- The first title frames were the model in the room's grey before any light reached it; the line of light now enters the close view at once.

## Lineage

Inspired by the Projection-Mapped Model style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
