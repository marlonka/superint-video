# brick-toy: art direction

A little world built from glossy plastic bricks: studded bricks, plates, tiles, slopes and round pieces in bright toy colours, standing on a green baseplate that lies on a pale table in soft daylight. Everything is built in front of the camera, brick by brick: each piece appears a little above its place, drops onto its studs and lands with a small hop, the click you can almost hear. Houses with sloped roofs, trees with stepped crowns, flowers, fences and roads, columns that stack up to their values, and a brick robot that comes alive when its last piece lands. For toys, product builds, explainers for children and anything that grows from small parts.

It is not `miniature-3d`. `miniature-3d` photographs a model town: real materials (wood, paper, glazed china, felt), a photographer's light and a tilt-shift blur that makes the world look small. Here everything is the same moulded plastic with studs, the whole frame is sharp from front to back, and the point is the building, not the smallness. There is no brand: the bricks are generic, there is no logo on a stud, no printed name and no figure that looks like a minifigure.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a toy-brick world: every built thing is made of bricks whose studs you can count, set on a grid; the plastic is glossy, with bright chamfered edges and the sky mirrored on its tops; one soft sun throws soft shadows; the colours are clean toy colours, never muddy; a pale seamless sweep stands behind the world. Type is bold, rounded and navy, with one red word, on the sky or on white cards, never on the build. A frame fails if anything is smooth that should be built from bricks, if a piece floats without studs under it once it has landed, if the frame is blurred, if a logo, a printed brand or a minifigure-like figure appears, or if its smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--sky` | `#e9f2f8` | The sky at the horizon and the film's ground colour |
| `--table` | `#d3dfe9` | The table under the baseplate; it fades into the horizon |
| `--red` | `#d6322a` | Roofs, the robot's body, the accent |
| `--yellow` | `#f7c41e` | Trims, arms, the highlighted column, the counter tile |
| `--blue` | `#1e63c8` | Columns, the second roof |
| `--green` | `#2f9b47` | The baseplate and crowns of trees |
| `--ink` | `#1d2d5c` | Titles, lines, numbers and card text: navy |
| `--soft` | `#44557f` | Sub lines and details |
| `--accent` | `#d6322a` | `*word*`, kickers, units: brick red; one per text |
| `--card` | `#ffffff` | Labels, step cards and the sign |

The bricks keep their own table, `PAL` in `kit/bricks.js`: red `#d6322a`, orange `#f08a1c`, yellow `#f7c41e`, lime `#a3cf3b`, green `#2f9b47`, dark green `#1e6a3b`, teal `#14a199`, azure `#43b4ea`, blue `#1e63c8`, navy `#1d2d5c`, purple `#7b51b6`, pink `#ef7db1`, white `#f3f1ea`, light grey `#b8bcc1`, dark grey `#5b6067`, black `#26282d`, tan `#dcc38f`, brown `#7b4b2a`, and `glass` `#a8dcf2` for windows. Pieces take these names or any hex; every piece varies by at most 1.5 % so a wall never looks like one sheet.

## The medium, and how the kit makes it

- **One world, one canvas.** `makeBricks(canvas, width, height, {build, plate})` in `kit/bricks.js` lays a baseplate (`plate: [studs across, studs deep, colour]`) on the table and drops the pieces of a `Build` onto it; `frame(t, {cam, sun, sunEl, light, groups})` renders a frame.
- **Writing a build.** `new Build()` and then `brick(x, y, z, w, d, colour)`, `plate`, `tile`, `slope(…, face)`, `round`, `wheel`: the corner of the footprint in studs, the level in plates (a brick is three plates), the size in studs. `b.at(t, gap)` sets when the next piece drops and the beat between pieces; pieces with `t` below zero are there from the start. `kit/models.js` writes whole things this way.
- **The pieces.** One stud is one unit, a brick 1.2 tall, a plate 0.4. Bodies are boxes with 0.028 chamfers on every edge; studs are smooth cylinders 0.6 across and 0.17 tall with a rounded top; slopes keep one row of studs at the back and run down to a low lip; round bricks are smooth cylinders with a stud. Pieces stand 0.024 apart, so every joint shows as a fine dark line.
- **The renderer.** `kit/engine.js` is a small WebGL2 forward renderer: a 4× multisampled HDR frame, one sun with a 2048 shadow map and a 16-tap soft filter, a sky dome, a hemisphere ambient and a fill, bloom, a neutral tone map and a grade. All pieces of one shape are drawn as instances, so a world of a thousand bricks stays fast.
- **Plastic.** Colour under a clear coat (`kit/shaders.js`): the sky and a big soft window behind the build are mirrored with Fresnel, the sun leaves a small sharp highlight, and the lower part of every side darkens a little where it meets the piece below.
- **The drop.** A piece appears 0.55 of its size, four units above its place, falls faster and faster for 0.34 s, lands and hops 0.28 units back up for 0.2 s. It is computed in the vertex shader from time, so any frame renders alone, shadows included.
- **Words over the world.** `E.project([x, y, z])` gives the pixel of a world point; values, cards and the sign stand over it. `fit(E, cam, points, rect)` moves the camera in or out and shifts its lens until the points fill a rectangle of the frame: every block lays out its words first and fits the world into the room they leave.

## Shapes, line and light

- Everything built is made of whole pieces on the stud grid: no smooth sculpted shapes, no cones, no bent parts. Curves are steps of bricks or round pieces.
- Detail comes from pieces: windows are glass-coloured bricks, a door is a brown brick, a lintel is a course in another colour, a road is grey plates with white tiles.
- One sun from the side and above (45–60° from the camera, 48–52° high), soft shadows, a pale sky. Never a coloured light or night.
- The baseplate runs out of the frame or sits whole on the table with room around it; the build is large in the frame and never under the type.

## People, places and things

- **People** are not shown: no minifigures and no figure that looks like one. A character, when a film needs one, is built from bricks like the robot in `models.js`: a body of bricks, arms that hang from a plate, a head with round eyes.
- **Places** are small worlds on one plate: a garden with a house, a street of two houses with a road (`garden`, `street`). A place is marked by a flag on a pole of round bricks and a sign card.
- **Things** come from `kit/models.js`: `house`, `tree`, `flower`, `path`, `column`, `robot`, `garden`, `street`. New things are written the same way, bottom up, in the order a child would build them.
- **Figures** are bricks too: a tower that stacks one brick per beat while the number counts, columns of 2×2 bricks as high as their values.

## Type

- Fredoka (bundled, OFL, variable 300–700): 700 for titles, numbers and values, 600 for lines, captions, cards and kickers, 500 for sub lines.
- Titles are navy with a thin bright edge under the letters and a soft shadow (`.title`), like a moulded part. Kickers are capitals in brick red, tracked 0.14em. Labels and steps sit on white cards with a moulded edge and a round dot or a yellow number tile (`.card`).
- `*word*` turns one word brick red. One accent per text.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): titles 10–12, the place name 8–9.5, statements 3.6–7.6, the number 15–18, captions 3.6–7.5, sub lines 3–3.8, cards 3–3.4, values over columns 4.4–4.8, labels 2.6–3, kickers 2.6–3, the counter 5.5–6.5. Nothing below 2.6.
- Words stand in the sky beside or above the build, never on it, and keep 6 vmin clear at the edges (7 vmin at the left).

## Motion

- Pieces arrive by dropping onto their studs, bottom up, one every 0.06–0.3 s; a whole stage of a build comes in under a second and a half. Nothing slides, fades or grows into place.
- The camera orbits slowly (at most 0.07 rad a second) and may rise and pull back over a scene; it never cuts, shakes or rolls inside a scene.
- Words drop in on a spring one after another (from 0.28 em above); cards spring up when their stage starts and turn their number tile green when it is done; numbers count while their bricks land, with a small bump on each landing.
- A finished model may come alive: the robot looks around and waves (`groups` in `frame()` turn named groups of pieces).
- `out` fades the words and dims the light a little.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a garden builds itself on its plate brick by brick, the title drops in beside it | `kicker`, `title`, `subtitle`, `wall`, `roof`, `plate`, `start`, `beat`, `out` |
| `blocks/statement.html` | One sentence above a low drift along a brick street; the chimneys click on last | `kicker`, `text`, `plate`, `out` |
| `blocks/number.html` | A number that counts while a tower of 2×2 bricks stacks up beside it | `kicker`, `value`, `decimals`, `unit`, `label`, `bricks`, `start`, `beat`, `plate`, `out` |
| `blocks/steps.html` | Up to four steps as the stages of a house going up, a numbered card for each | `kicker`, `caption`, `s1`–`s4`, `start`, `gap`, `wall`, `roof`, `plate`, `out` |
| `blocks/chart.html` | Up to six values as columns of bricks stacking one after the other, values on top, labels on cards | `kicker`, `caption`, `unit`, `values`, `labels`, `suffix`, `decimals`, `highlight`, `color`, `accent`, `plate`, `start`, `beat`, `out` |
| `blocks/place.html` | A place: the camera circles a garden while a flag goes up on a pole, a sign over it, the name beside | `kicker`, `name`, `detail`, `sign`, `flag`, `wall`, `roof`, `plate`, `out` |
| `blocks/build.html` | Signature: a robot builds itself piece by piece while a counter ticks, then looks around and waves | `kicker`, `caption`, `of`, `body`, `limbs`, `plate`, `start`, `beat`, `out` |
| `blocks/outro.html` | The end: the street with the robot waving on the road, the camera rising over the whole plate, the closing line above | `line`, `sub`, `plate`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. `build` needs `start + 26 × beat + 2` seconds to show its robot alive (about 7 s at the default beat). Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with what is built, in which order, and where the words go.

## Kit

| File | What it holds |
| --- | --- |
| `kit/bricks.js` | `PAL`, `PLATE`, `BRICK`, the piece shapes (`shapeGeo`), `Build`, `pieceAt`, `makeBricks`, `orbit`, `fit`, `bounds` |
| `kit/models.js` | `house`, `tree`, `flower`, `path`, `column`, `robot` with `robotPivots`, `garden`, `street` |
| `kit/engine.js` | `Engine`: meshes, instances, sprites, sun and shadow, camera, `render(t)`, `project()` |
| `kit/shaders.js` | The GLSL: the drop, plastic with its clear coat, soft shadows, sky, glows, bloom and grade |
| `kit/m.js` | Vectors, matrices, colour to linear, easing, hashing |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `splitWords`, `fitText`, `count`, `between`, `ease`, `spring` |
| `kit/theme.css` | Tokens, Fredoka, `.world`, `.ui`, `.title`, `.line`, `.sub`, `.kicker`, `.figure`, `.card`, `.value` |

A new scene: `const world = bySize(ctx => { const b = new Build(); …; return makeBricks(canvas, ctx.width, ctx.height, {build: b, plate: [w, d, colour]}); })`; every frame `const W = world(ctx)`, lay out the words, choose a camera with `orbit()` and `fit()` it to `bounds(W.B.list)` in the room the words leave, then `W.frame(time, {cam, sun})`. Return the words and the main build as `{ actors: [...] }`.

## Don't

- No logo, brand name or printed mark on any piece; no name of a real toy brand in the film.
- No minifigures and nothing that looks like one (cylinder head on a stud, clip hands, printed face).
- No smooth or sculpted shapes, no pieces off the stud grid, no piece that hangs in the air after landing.
- No blur, tilt-shift or depth of field: that is `miniature-3d`. No real materials (wood, paper, metal) on the build.
- No coloured light, dusk or night; no dark backgrounds.
- No words on the build, no text in a colour outside the tokens, no second accent colour.
- No camera cuts or shakes inside a scene.

## Pitfalls

- The first frames were washed out and pastel: too much ambient light and exposure. Ambient 0.55 from the sky and 0.28 from the table, exposure 0.92, saturation 1.12.
- A cream table under a white sky made an empty void around the world. The table fades from `--table` near the build into the horizon's colour, a seamless sweep.
- The plastic looked matte: a sun highlight scaled by Fresnel vanished on the tops, and the sky alone is too dim a mirror. The coat mirrors a soft window behind the build (`window` in `makeBricks`, 8 by default).
- Bricks falling from seven units with a slow drop filled the air with half a house. They appear four units up and fall in 0.34 s.
- Words dropping from 0.7 em above crossed the line above them mid-motion. They drop from 0.28 em.
- In 9:16 the wide plates came out small under the type. Tall frames look down more steeply (elevation 0.5–0.62) and the statement frames one house.
- A round piece written without its size took the colour for its width and broke the robot: every piece is (kind, x, y, z, w, d, colour).
- The first still taken after the player opens a project can show frame 0 when the scene builds a heavy world there: in lab plans, ask for a throwaway early time first.

## Lineage

Inspired by the Brick Toy style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
