# pixel-diorama: art direction

Pixel art standing in a lit 3D world: a village on terraces by a stream, built from blocks dressed in pixel tiles, with people, trees, lamps and flames as flat pixel sprites that stand upright in it, and real light over all of it. The sun swings its shadows round the houses, the evening goes gold, the lamps and windows come on, fires flicker on the walls, fireflies and embers drift, light falls in shafts through the wood, and a depth of field turns the near and the far soft as in a model under a lens. A traveller and her dog walk through it. Type is set like the menus of a story game: a book face in ivory and gold, thin gold rules with a diamond, dark panels with a double frame. For story films, fantasy and legends, game trailers, history told as a tale, and anything that should feel like the start of an adventure.

It is not `pixel-rpg`. `pixel-rpg` is one flat screen of a console game, blown up with hard edges in a fixed palette, without light or depth, and its words live in the game's windows in a pixel font. Here the pixels are only the skin of a real space: the camera moves through it, light and shadow and haze are smooth, the frame has depth of field and bloom, and the words are a book face over the picture. It is not `miniature-3d` either, which photographs a model town in real materials; here every surface is pixel art.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still of a story game in 2.5D: every surface is pixel art at one density (16 texels to a unit, drawn with hard texels, never smoothed), the people and plants are flat sprites with an ink outline standing upright in the space, and the light is real: one sun or the moon with soft shadows that fall across sprites and blocks alike, warm lamps that light what is near them, a haze that grows with distance, and a soft near and far. Something lives in it: smoke, flames, fireflies, embers, leaves, a walker. Words are ivory and gold in Alegreya on the sky, on a veil or in a dark panel with a gold frame. A frame fails if a texture is smooth or blurred at its own scale (the depth of field may soften it, the texture may not), if a sprite turns or lies flat, if the world ends in a void, if a lamp or tree fills the lens, if the light is flat and shadowless, or if its smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--night` | `#0d1222` | The film's ground colour, the darkest blue of the night sky |
| `--ivory` | `#f6eedb` | Titles, lines, figures and reading text |
| `--mist` | `#cfc6b2` | Sub lines, details, units in sub lines |
| `--gold` | `#efc46c` | Kickers, rules, frames, the units of figures and the `*accent*` word |
| `--ember` | `#ff9d55` | The light of lamps and fires (`LAMP` in `kit/world.js` is the same warmth) |
| `--panel` | `rgba(11, 15, 30, 0.78)` | The ground of panels and plates |
| `--rule` | `rgba(239, 196, 108, 0.8)` | The outer line of a frame |
| `--accent` | `var(--gold)` | `*word*`: one per text |

The world draws from ramps of five or six steps each, `RAMP` in `kit/pixels.js`, dark to light: grass `#1d3b2a`…`#a2cc66`, leaf, autumn, blossom `#4a2236`…`#fde0e6`, pine, dirt, path `#5d4a37`…`#e8d6ae`, sand, stone, cliff, brick, plaster `#6e6152`…`#f3ecd9`, wood, roof `#3a1416`…`#e88b5a`, slate `#151b29`…`#8099b5`, thatch, iron, skin and glass. Colour in the frame comes from the hour as much as from the ramps: five keyframes in `HOURS` (`kit/world.js`) set the sun, the sky, the haze, the ambient light, the lamps and the grade for dawn (0), noon (.3), the golden hour (.6), dusk (.8) and night (1), and every scene takes an `hour` between them.

## The medium, and how the kit makes it

- **One world, one canvas.** `makeDiorama(canvas, width, height, {...VILLAGE, build})` in `kit/world.js` makes the renderer, the pixel tiles and the sprite sheet, lets `build(D)` fill a `Diorama` and returns `{E, D, meshes, frame}`; `frame(t, {cam, hour, sprites, lights, glows, groups, see, near})` renders one moment. `village(D, {square, stall, campfire, extra})` in `kit/places.js` builds the village every block uses; `SPOTS` names its places.
- **The world.** A grid of cells, 80 by 60 units, each with a height and a top tile; `fill`, `path` and `pond` shape it, `box` and `gable` build on it, `decal` puts windows and doors on walls, `sprite` stands things on it, `light` hangs a lamp or a fire, `mote` fills a box with fireflies, embers, dust, leaves, butterflies or birds, `shaft` sets a beam of light. Beyond its south, east and west edges a plain meadow goes on, so no camera looks into a void.
- **Pixels.** Every texture is drawn in code at 16 texels to a unit: tiles of 64 by 64 texels cover 4 by 4 units and are sampled without smoothing; sprites come from one 1024 sheet (`atlas()`), each with an ink outline one texel wide. People are 18 by 30 texels with big heads, in five looks (`hero`, `elder`, `baker`, `merchant`, `scout`) and four poses (`-idle`, `-walk`, `-wave`, `-sit`); the dog walks and rests; trees, bushes, flowers, reeds, rocks, lamp posts, braziers, torches, a campfire, banners, sky lanterns, puffs of smoke and birds are sprites too.
- **Sprites in space.** A sprite is a quad that turns only round its upright axis toward the camera and leans back a little toward it (`tilt`), so it never lies flat; tops of plants sway. Alpha between 128 and 254 in a sprite or a tile marks a pixel that glows (a lamp's glass, a flame, a lit window): the lower, the brighter, and lamps glow only as much as the hour turns them on.
- **The renderer.** `kit/engine.js` is a WebGL2 forward renderer: a 4× multisampled HDR frame; one sun (by night the moon) with a 2048 shadow map that sprites cast into and receive; up to eight lamps and fires nearest the subject; a sky with stepped pixel mountain ranges, a sun disc, stars and a moon; water that mirrors the sky (held down to 60 %) with ripples on the texel grid and long broken streaks of lamplight; additive halos, embers and fireflies; beams of light when the sun is low; then depth of field (`blur` in px at 1080p for what lies far behind the focus), bloom, a filmic tone map, a grade and a fine dither (`kit/shaders.js`).
- **The camera.** `orbit(target, dist, elevation, azimuth, fov, {blur})` makes a camera; `fit(E, cam, points, [x0, y0, x1, y1])` moves it along its view and shifts its lens until the points fill that rectangle of the frame: a block lays out its words first and fits the world into the room they leave. `fit` sets the distance itself, so a camera move eases between two fitted poses.
- **A clear view.** What stands right in front of the lens (`near`, a share of the distance to the target) or between the lens and the subject (`see: {at, r}`) dissolves in an ordered dither of pixels, as a game clears its view, and a lamp that dissolves takes its halo along.
- **Words over the world.** `E.project([x, y, z])` gives the pixel of a world point: values over towers, plates at their feet and the traveller's box stand on it.

## Shapes, line and light

- Built things are blocks: walls on a stone plinth, gable roofs with eaves boards and chimneys, timber frames on plaster, cobbles and flags on the square, terraces that end in cliffs. Detail is pixel art on them, never extra geometry.
- Everything alive or small is a sprite with an ink outline: people, trees, flowers, lamps, flames, smoke.
- Light is the subject: a low sun throws long shadows and gold, dusk is blue with warm windows, night is the moon, lamps and fires. Every scene names its hour; noon is the plainest and least used.
- The haze starts behind the subject and grows with distance, warm by day and blue by night; the depth of field keeps the subject sharp and softens the near and the far.

## People, places and things

- **People** are the traveller (`hero`, green coat, orange scarf) and her dog, and villagers (`elder`, `baker`, `merchant`, `scout`). They walk with `walker(path, t, {speed, start, right})` at about 2 units a second, face their way with `rightOf(cam)`, and sit, wave or stand idle. They are invented; no character from a game appears.
- **Places** come from `SPOTS`: the square with its well and stall, the road east, the campfire clearing at the edge of the wood, the old footbridge in the wood, the bridge on the west path, the pond. A new place is built in `build` or `extra` with the same parts.
- **Things** are written with `house`, `lamp`, `fire` (campfire, brazier, torch), `well`, `stall`, `bridge`, `grove` and `scatter` in `kit/places.js`.
- **Figures** are things of the village: lanterns let go into the night sky while a number counts, stone towers that grind up out of the square for a chart, braziers lit along a road for steps.

## Type

- Alegreya (bundled, OFL, variable 400–900): 800 for titles, figures and values, 700 for lines, captions, panels, plates and kickers, 500 for sub lines.
- Titles, lines and figures are ivory with a dark close shadow and a wide soft one, and a faint warm glow on titles and figures. Kickers are tracked capitals in gold between two fading gold rules (`.kicker`, `.left` drops the left rule). A gold rule with a diamond in its middle (`.rule`) sits under titles and names.
- Panels (`.panel`) are dark with a gold outer line and a fainter inner one, like a story game's menu; steps carry a gold diamond with their number (`.n`), filled when done (`.done`).
- `*word*` turns one word gold. One accent per text.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): titles 10.5–11, place names 9.5–10, figures 17–19, statements 6.6–7.2, closing lines 7.4–8, captions 5.4–6.4, labels 4.4–5.2, values 5.6–6, sub lines 2.7–3.8, panels and plates 2.9–3.6, kickers 2.5–3.1. Nothing below 2.4.
- Words stand on the sky or on a veil (`.veil`, `.veil.low`: a dark gradient from the top or the bottom), or in a panel; keep 6 vmin clear at the edges.

## Motion

- The camera drifts, never cuts: it eases between two fitted poses over the whole clip, turns slowly round its subject (at most 0.05 rad a second), walks beside a walker or rises and pulls back over the village. No shake, no roll.
- Life never stops: smoke rises, flames run four frames, plants sway, fireflies blink, embers climb, walkers step on their frames (four, at 9–10 fps; 14 when a day passes in seconds).
- Things appear as things of the world do: a brazier catches with a spray of sparks, a tower grinds up a texel at a time with a tremor and dust, lanterns are let go one after another, lamps come on with the hour.
- Words rise softly out of the dark (0.9–1.4 s, out-cubic), word after word in statements; a name tracks in from wide letter spacing; rules open from their diamond; panels slide in from the left.
- `out` fades the words and dims the world to 30–40 %.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the village at dusk from above the meadow, the camera sinking toward the square, the title over the sky | `kicker`, `title`, `subtitle`, `hour`, `out` |
| `blocks/statement.html` | One sentence over a campfire at the edge of the wood by night: the traveller, an old man and the dog at the fire, embers and fireflies | `kicker`, `text`, `hour`, `out` |
| `blocks/number.html` | A number counted in sky lanterns let go over the square at night | `kicker`, `value`, `decimals`, `unit`, `label`, `lanterns`, `start`, `beat`, `hour`, `out` |
| `blocks/steps.html` | Up to four steps as a road at dusk: the traveller walks it with her dog, a brazier catches at every stage, the steps in panels | `kicker`, `caption`, `s1`–`s4`, `start`, `gap`, `hour`, `out` |
| `blocks/chart.html` | Up to six values as stone towers rising out of the square at the golden hour, fires on top, values over them, labels on plates | `kicker`, `caption`, `unit`, `values`, `labels`, `suffix`, `decimals`, `highlight`, `start`, `beat`, `hour`, `out` |
| `blocks/place.html` | A place named as a game names an area: the footbridge in the wood at the golden hour, the name tracking in under a kicker | `kicker`, `name`, `detail`, `hour`, `out` |
| `blocks/day.html` | Signature: one day over the village in one take, dawn to night, with a story game's clock (sun and moon on an arc) and a line for each part of the day | `kicker`, `times`, `c1`–`c4`, `from`, `to`, `start`, `length`, `out` |
| `blocks/outro.html` | The end: the traveller and her dog take the road east while the camera rises over the lit village, the closing line over the sky | `line`, `sub`, `hour`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. `day` needs `start + length + 1` seconds (about 12 s at the defaults); `steps` needs about `start + 4 × gap + 2`. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the hour, the place and who is in it, then where the words go.

## Kit

| File | What it holds |
| --- | --- |
| `kit/world.js` | `Diorama` (ground, boxes, gables, decals, sprites, lights, motes, shafts), `HOURS`, `LAMP`, `makeDiorama`, `walker`, `pathAt`, `pathLength`, `rightOf`, `orbit`, `fit`, `corners` |
| `kit/places.js` | `house`, `lamp`, `fire`, `well`, `stall`, `bridge`, `grove`, `scatter`, `SPOTS`, `VILLAGE`, `village` |
| `kit/pixels.js` | `RAMP`, the tiles (`tiles`, `layer`, `TILE`), the sprite sheet (`atlas`, `SPR`, `SHEET`, `frameOf`) and the drawing helpers |
| `kit/engine.js` | `Engine`: meshes, sprite instances, glows, beams, sun and moon shadow, lights, `render(t)`, `project()` |
| `kit/shaders.js` | The GLSL: tiles, sprites, water, sky, glows, beams, depth of field, bloom, tone map and grade |
| `kit/m.js` | Vectors, matrices, colour to linear, easing, hashing, noise |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `markup`, `splitWords`, `fitText`, `count`, `between`, `ease`, `actorOf`, `actorAt` |
| `kit/theme.css` | Tokens, Alegreya, `.world`, `.ui`, `.veil`, `.title`, `.line`, `.sub`, `.kicker`, `.figure`, `.rule`, `.panel`, `.label`, `.value` |

A new scene: `const world = bySize(ctx => makeDiorama(canvas, ctx.width, ctx.height, { ...VILLAGE, build: D => village(D, { extra: D => { … } }) }))`; every frame `const W = world(ctx)`, lay out the words, make two cameras with `orbit()`, `fit()` each to the points that matter in the room the words leave and ease between them, add the frame's sprites and lights, then `W.frame(time, {cam, hour, sprites, lights, see})`. Return the words and the subject as `{ actors: [...] }` (boxes from `actorOf` and `actorAt`, never elements).

## Don't

- No smooth or painted textures, no textures at another density, no sprite without its outline, no sprite that turns or lies flat.
- No flat light: every scene has a sun or the moon with shadows, or lamps and fires that light what is near them.
- No frame where the world ends in a void, and no lamp, tree or roof filling the lens.
- No figures, places or interfaces from existing games, and no game's name for the look.
- No words on the world itself except values and plates fixed to their things; no colour for words outside the tokens; no second accent.
- No cuts, shakes or rolls inside a scene; no fast orbits.

## Pitfalls

- Render returned DOM elements as actors and the check rejected them: actors are boxes, `actorOf(id, el)` and `actorAt(id, x, y, w, h)`.
- Haze from the camera on washed the far village pink. The haze starts at three quarters of the distance to the target and grows gently; dusk's haze is blue-violet.
- The world first ended in a void past the meadow and under the sky. It is 80 by 60 units now, with two ridges, a ring of forest and mountain ranges in the sky, and a plain meadow beyond the south, east and west edges. In 9:16, fitting the whole village put the camera far outside the world: tall frames fit the middle of the village (`X` in title, day and outro).
- A camera fitted at two moments did not move: `fit` sets the distance. Moves ease between two fitted poses.
- Flames and lamp glass vanished under the alpha test. Glow lives in alpha 128–254, everything below 128 is empty.
- Lamp halos hung beside their leaning posts: a light's `up` follows the sprite's lean.
- Shafts of light came down as white columns. They run along the sun's direction and only while the sun is low.
- Trees, lamps and a house filled the lens in close shots. Sprites near the lens or in the line of sight dissolve in pixels, over a short band: half-dissolved pixels under the depth of field and the bloom read as whole again. The house beside the west bridge filled every view of it, so `place` uses the footbridge in the wood.
- At the golden hour the grass fringe on the stream's banks lit up as a glowing line; banks down to water are wet earth. The stream mirrored the sky at full strength and read as a pale strip; the mirror is held to 60 %.
- A walk of 1.5 units a second looked like a stroll and put the braziers too close together; she walks 2.3 and each brazier stands two units ahead of her when it catches, or she hides it.
- Noon was candy-coloured: its saturation is 1.03.
- A sack at the stall read as a small creature and went.
- Heavy frames: in the lab a still can show the frame before it. Ask for pairs of times (3.96 and 4.0). On a software GPU a frame takes about a second: sprites are sorted near to far, the sky is drawn after the world at the far plane, the shadow takes four taps and only the eight nearest lights count.

## Lineage

Inspired by the 2.5D Pixel Art style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
