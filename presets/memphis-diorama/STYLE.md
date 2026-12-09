# memphis-diorama: art direction

A small town built in the language of Memphis design and set on a floating plinth: drums, cones, balls, gables, a ziggurat and a round tower in pink, yellow, mint, cobalt, coral and lilac, every surface painted with dots, stripes, checks, squiggles, zigzags or terrazzo, an even ink line round every form, light in two tones with soft lilac shadows. The plinth hangs over a pastel backdrop with a fine grid of dots, and loose shapes of the same family drift round it: a squiggle, a striped ball, a checkered cube, a half disc, a zigzag, a ring with sprinkles. The seasons turn the town: pink blossom and flowers, green and parasols, orange leaves and haystacks, snow, ice and snowmen, with petals, butterflies, leaves or flakes in the air while peg people walk the paths. Type is set like a bold web hero: a heavy grotesque in ink, one word in cobalt with a coral squiggle drawn under it, yellow stickers, white cards with an ink edge and a hard shadow. For web heroes and loops, the year in review, anything seasonal, and brands and places that should feel designed and cheerful.

It is not `bauhaus-shapes`. `bauhaus-shapes` is flat: circles, squares and triangles printed on cream card in pure primaries and black, without tints, light or depth, sliding and locking into place like a workshop toy. Here the shapes are solids in a lit space, the palette is pastel with primaries as accents, every surface carries a pattern, an ink line draws every edge, and the camera turns round a whole town while the seasons change. It is not `brick-toy` either (moulded plastic bricks with studs, built brick by brick) nor `miniature-3d` (a model town in real materials under a photographer's lens): here nothing imitates a material; it is a designed picture, graphic and sharp from front to back.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still of a designed 3D illustration in the Memphis manner: simple solids with an ink line of one weight round every outline and crease, two-tone light (the colour in the light, a lilac shade on the side away from it, no grey or black shadow), a pattern on every larger surface at its own scale, a plinth with a terrazzo base and a squiggled band of soil, a pastel backdrop with dots, and one season you can name at a glance. Something lives: people walk, things fall or flutter, flags and trees sway, shapes drift, the camera turns. Words are ink on the backdrop, in a sticker or in a card. A frame fails if a large surface is plain where its neighbours are patterned, if a line is missing, doubled or heavy, if a shadow is grey, if a colour comes from outside the palette, if a floating shape covers the words or the town, if the whole plinth is meant to show (title, signature, outro) and an edge of the frame cuts it, or if its smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#fde3ec` | The film's ground colour: the spring backdrop |
| `--ink` | `#231d2e` | Type, the ink line, the edges of cards and stickers and their hard shadows |
| `--white` | `#fffaf2` | Cards, value boxes |
| `--yellow` | `#ffd23f` | Stickers, the highlighted value |
| `--cobalt` | `#3d5afe` | The `*accent*` word |
| `--coral` | `#ff6b5b` | The squiggle under the accent, the hard shadow of figures |
| `--pink`, `--mint`, `--lilac` | `#ff8fb1`, `#5fd3b3`, `#b8a1ff` | Pattern strips on cards (`.dots`, `.grid`, `.lilacdots`) |
| `--line`, `--drop` | `.42vmin`, `.8vmin` | The ink edge of cards and stickers, and their hard shadow |

The world takes its colours from `C` in `kit/world.js`: ink, white, cream, pink, coral, red `#ef3e36`, yellow, orange `#ff9f40`, mint, teal `#2ec4b6`, cobalt, lilac, sky `#7cc8f0`, green `#27b376` and five skins. The season sets the rest: `SEASONS` holds, for spring, summer, autumn and winter, the backdrop (`#fde3ec`, `#fff0b8`, `#ffdcc2`, `#e3e4fb`), the ground, the fields, the water, three leaf colours with their pattern colours, the light, the shade, the colour of the dark at the feet of things, and the height of the sun. `seasonAt(s)` mixes neighbours in the middle of each step, so a season holds before it turns.

## The medium, and how the kit makes it

- **One world, one canvas.** `makeWorld(canvas, width, height, {town, extra, decor})` in `kit/world.js` makes the renderer, builds the town (`town(g, {totem, skip, bare})`), lets `extra(g, group)` add to it or make moving groups, and adds the floating shapes; `frame(t, {cam, season, sun, people, air, groups, base, decorAt, room, decor, fade})` renders one moment. `SPOTS` names the places, `totem()` builds the stack on the plaza.
- **Solids and patterns.** `kit/shapes.js` builds `box`, `cyl` (drums, cones, half discs), `sphere`, `torus`, `roof`, `tube` (squiggles, zigzags, rails), `prism`, `disc`, `panel` and `flat`. Each takes a material `{c, p, pc, s}`: colour, pattern, pattern colour and the pattern's size in world units. The patterns (`PAT`) are dots, stripes, bands, grid, checker, squiggle, terrazzo, zigzag, sprinkles and waves; they are drawn in the shader from the surface's own coordinates, so a pattern keeps its size on every solid and runs on round curves.
- **The renderer.** `kit/engine.js` is a WebGL2 forward renderer: a 4× multisampled frame that also keeps each pixel's normal and depth; the light in two tones, `light` and `shade`, with a 2048 shadow map read softly; a darker tint at the foot of every solid; the backdrop with its dots; then the ink line, found where depth or normal jump between neighbouring pixels (1.3 px at 1080p, thicker or thinner with the frame), a light grade and a fine dither (`kit/shaders.js`). Falling petals, leaves, flakes and butterflies are drawn after the outlined pass and carry no line, so the air stays light.
- **Growing in.** Every vertex knows when and how its solid appears: `t0` and a `mode` in the material: 0 pops up about its anchor on a spring, 1 rises from below, 3 grows upward (columns), 4 drops from above with a hop (totem pieces, pins, flags), 5 belongs to a season and grows in and out with it.
- **The seasons.** `season` runs from 0 (spring) through 1, 2 and 3 (winter) to 4 (spring again). It sets the backdrop, the ground, the fields, the water, the leaves, the light, the shade and the sun; in winter snow settles on the tops of things and the river and pond freeze. Flowers, parasols, haystacks with pumpkins and snowmen belong to their season; petals, butterflies, leaves and flakes fill the air with it (`air` 0–1).
- **The floating shapes.** Eight shapes take fixed places in the rectangle the plinth was fitted into (`room`), at the depth of the plinth's centre, so they frame the town from every side the camera takes and stay off the words; they bob, turn slowly, pop in at `decorAt` and keep clear of snow. Close shots leave them out (`decor: false`).
- **The camera.** `orbit(target, dist, elevation, azimuth, fov)` makes a camera; `fit(E, cam, points, [x0, y0, x1, y1])` moves it along its view and shifts its lens until the points fill that rectangle of the frame: a block lays out its words first and fits the town into the room they leave. `fit` sets the distance itself, so a move eases between two fitted poses (`mixCam`). `WHOLE` is the plinth's box, `corners(lo, hi)` makes another.
- **Words over the world.** `E.project([x, y, z])` gives the pixel of a world point: values over columns, labels at their feet and pin numbers stand on it.

## Shapes, line and light

- Build from a few simple solids: drums and discs, cones, balls, half discs, boxes, gables, ziggurats, rings, squiggles. Every larger surface gets a pattern in a contrasting colour; small parts (lamps, rails, benches) stay plain.
- Pastel bodies, primary accents, ink for small things. Neighbours differ in colour and pattern; the same pattern appears at most twice in a group.
- One ink line for everything, from the renderer; never draw lines into the geometry.
- Light in two tones: the season's light and its lilac shade, a soft shadow and the darker foot. The sun stands to the camera's left (`sun` −48°) and sinks with the season, high in summer, low in winter.
- The plinth is the stage: terrazzo below, an ink band, a coral squiggled soil, the ground on top. Show it whole in openings, loops and closings; go close (statement, number, place) only when the words need the room.

## People, places and things

- **People** are peg people: a rounded body and a ball head in the palette's colours, walking loops round the plaza, along the south path, over the bridge and across the town (`LOOPS`). No faces, no characters, nobody known.
- **Places** come from `SPOTS`: the plaza with its totem, the lilac tower with its discs and ball, the house with the striped roof, the portico of banded columns, the ziggurat, the round tower with a dotted cone roof by the pond, the kiosk, the bridge over the river, the fields beyond it. A new place is built in `extra` with the same solids.
- **Things** belong to the seasons and to the design: trees as lollipops, cones and clouds of balls, lamps, benches, parasols, flowers, haystacks, pumpkins and snowmen.
- **Figures** are things of the town: a totem that grows piece by piece while a number counts, patterned columns that rise out of a bare plinth for a chart, pins and a dotted line across the town for steps, a pennant on a banded pole for a place.

## Type

- Bricolage Grotesque (bundled, OFL, variable 200–800): 800 for titles, statements, closing lines, names, figures, values and stickers, 700 for captions, step labels and tags, 500–600 for sub lines, details, units and labels.
- Words stand in ink on the backdrop, or on white in a card (`.card` with a patterned `.strip`), and kickers are yellow stickers (`.sticker`: a pill with an ink edge and a hard shadow, turned a few degrees). Figures are ink with a hard coral shadow (`.figure`); values sit in small white boxes, the highlight in yellow; labels on ink pills.
- `*word*` turns one word cobalt and the scene draws a coral squiggle under it (`squiggles()`, `draw()`). One accent per text; join an accent of two words with a no-break space.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): titles 11–12.5, place names 9–11, figures 13.5–19 (they shrink to fit their card), closing lines 8–9.5, statements 7.2–8, season names 7–8, captions 6–7.4, values 4.6, labels 4–4.6, sub lines and details 3.3–4, step labels 3.4, units 3.2–3.8 (beside a figure 0.3 of it), kickers 2.8–3.3, tags 2.6–3. Nothing below 2.6.
- Keep 6–7 vmin clear at the edges; the town is fitted into the room the words leave, never under them.

## Motion

- Everything arrives on a spring with a small overshoot: the plinth jumps up into its place, shapes pop, pieces drop and hop, columns grow, words land one after another with a little turn.
- The camera turns slowly round the plinth (0.01 to 0.07 rad a second) or eases between two fitted poses with a sine (`glide`); only the signature goes faster, exactly once round while the year passes, so the take loops. No cuts, shakes or rolls.
- Life never stops: people walk, petals, leaves and flakes fall and turn, butterflies flutter, trees and pennants sway, the floating shapes bob and turn.
- The squiggle under the accent draws itself in after its word has landed.
- `out` fades the words and the world toward the backdrop.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the plinth springs up with its whole town, the floating shapes pop in, the camera turns slowly, the title lands word by word beside or above it | `kicker`, `title`, `subtitle`, `season`, `turn`, `out` |
| `blocks/statement.html` | One sentence over the town on a summer afternoon: the camera low over the plaza, parasols, people, butterflies | `kicker`, `text`, `season`, `out` |
| `blocks/number.html` | A number counted in a totem: piece after piece drops onto the stack on the plaza and the figure climbs with each, in a white card | `kicker`, `value`, `decimals`, `unit`, `label`, `start`, `beat`, `season`, `out` |
| `blocks/steps.html` | Up to four steps as a route across the winter town: a pin drops at each stop, a dotted line runs on to the next, the steps tick off in cards | `kicker`, `caption`, `s1`–`s4`, `start`, `gap`, `season`, `out` |
| `blocks/chart.html` | Up to six values as patterned columns rising out of a bare plinth, a ball on each, the highlight cobalt under a yellow cone; values in boxes, labels on pills | `kicker`, `caption`, `unit`, `values`, `labels`, `suffix`, `decimals`, `highlight`, `start`, `beat`, `season`, `out` |
| `blocks/place.html` | A place named like a stop on a map: the camera comes round the round tower by the pond, a pennant drops in beside it, a card with a striped band names it | `kicker`, `name`, `detail`, `pin`, `season`, `out` |
| `blocks/seasons.html` | Signature: a whole year in one take that loops. The camera goes once round the plinth while spring turns to summer, autumn, winter and spring again; a dial of four patterned quarters points at the season, its name and a line for it change as it comes | `kicker`, `caption`, `names`, `c1`–`c4`, `from`, `to`, `start`, `length`, `out` |
| `blocks/outro.html` | The end: the camera rises and draws back until the town is a small plinth among its floating shapes while the snow melts into spring, the closing line above | `line`, `sub`, `from`, `to`, `length`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. `seasons` needs `start + length + 1.4` seconds (14 s at the defaults); `steps` needs about `start + 3 × gap + 2.5`; `number` about `start + 8 × beat + 2`. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the season, the place and what grows in, then where the words go.

## Kit

| File | What it holds |
| --- | --- |
| `kit/world.js` | `C`, `SEASONS`, `seasonAt`, `PLINTH`, `RIVER`, `PLAZA`, `SPOTS`, `town`, `totem`, the floating shapes, the walkers, `orbit`, `fit`, `mixCam`, `corners`, `WHOLE`, `makeWorld` |
| `kit/shapes.js` | `Geo`, `PAT`, `F` (flags: leaf, ground, water, nosnow, field, unlit), `box`, `cyl`, `sphere`, `torus`, `roof`, `tube`, `prism`, `disc`, `flat`, `panel` |
| `kit/engine.js` | `Engine`: meshes, instances, the look and the grade, the shadow pass, the outlined pass, the late pass, `render(t)`, `project()` |
| `kit/shaders.js` | The GLSL: growing in, the patterns, the soft shadow, the two-tone light with snow, ice and water, the backdrop, the ink line and the grade |
| `kit/m.js` | Vectors, matrices, colour to linear, easing, springs, hashing, noise |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `markup`, `splitWords`, `fitText`, `count`, `between`, `ease`, `spring`, `glide`, `squiggles`, `draw` |
| `kit/theme.css` | Tokens, Bricolage Grotesque, `.world`, `.ui`, `.title`, `.statement`, `.line`, `.name`, `.caption`, `.sub`, `.label`, `.sticker`, `.card`, the pattern strips, `.badge`, `.figure`, `.unit` |

A new scene: `const world = bySize(ctx => makeWorld(canvas, ctx.width, ctx.height, { extra: g => { … } }))`; every frame `const W = world(ctx)`, lay out the words, make one or two cameras with `orbit()`, `fit()` each to the points that matter in the room the words leave and ease between them, then `W.frame(time, {cam, season, room})`. Return the words and the subject as `{ actors: [{ id, x, y, w, h }] }`.

## Don't

- No plain large surfaces, no pattern at a size of its own on one solid, no textures or materials (wood, plastic, metal), no photographic blur.
- No grey or black shadows, no dark night: the darkest thing in the picture is the ink.
- No line drawn into the geometry and no line on falling things.
- No floating shape over the words or the town, and no plinth cut by the frame where it is meant to be seen whole.
- No colour for words outside the tokens, no second accent, no words on the town except values, labels and pin numbers fixed to their things.
- No furniture, objects or patterns copied from named designers or products; the shapes are the family's vocabulary, not anybody's pieces.
- No cuts, shakes or rolls inside a scene; no fast orbits.

## Pitfalls

- The runtime's `ease` has no sine curve (`ease.inOutSine` threw) and the render context has no duration: `glide` in `kit/kit.js` is the sine ease, and the outro takes its length as a prop.
- The ink line was scaled with the frame height and came out heavy in 9:16; it scales with the shorter side.
- Floating shapes placed in world space hung over the town or behind the type as the camera moved. They take their places in the room the plinth is fitted into, at the plinth's depth.
- A floating triangle built from an open roof showed as a black sliver while it turned; floating shapes are closed solids (`prism`). Snow settled on them; they carry the `nosnow` flag.
- In the number block the words were lost over the busy town (a white card holds them now), and the totem read as clutter: its pieces are half as large again, the camera is low and the floating shapes stay out. In 1:1 the figure ran out of its card: it shrinks to fit.
- The pins of steps three and four covered each other from the camera; the last stop sits further west, out in the field.
- The first place pin, a cone with a ball, read as an ice cream; it is a pennant on a banded pole.
- In 1:1 the chart's floating shapes crowded the columns and the labels touched: the shapes show only in 16:9, and outside it the labels are smaller.
- An accent of two words broke over two lines; join them with a no-break space.
- The statement camera turned the town off to one side in 16:9: its azimuth starts near zero and the fitted points are symmetric.
- In 9:16 the title first cut the plinth at both sides; it is fitted whole now.
- Heavy frames: in the lab a still can show the frame before it. Ask for pairs of times (5.46 and 5.5).

## Lineage

Inspired by the Memphis Diorama style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
